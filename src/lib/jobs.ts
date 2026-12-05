import { prisma } from "./prisma";
import { invoiceTotals, paidCents, reconcileStatus } from "./money";
import { flagEnabled } from "./settings";
import { matchCategory } from "./categorize";
import { notifyUser, writeAudit } from "./audit";

const THREE_DAYS_MS = 3 * 24 * 60 * 60 * 1000;

export async function enqueueJob(type: string, payload: Record<string, string>) {
  return prisma.job.create({
    data: {
      type,
      payload: JSON.stringify(payload),
      status: "pending",
    },
  });
}

export async function processPendingJobs(limit = 25) {
  const pending = await prisma.job.findMany({
    where: { status: "pending" },
    orderBy: { createdAt: "asc" },
    take: limit,
  });
  const results: { id: string; type: string; status: string; detail: string }[] = [];

  for (const job of pending) {
    const claimed = await prisma.job.updateMany({
      where: { id: job.id, status: "pending" },
      data: {
        status: "running",
        startedAt: new Date(),
        attempts: { increment: 1 },
      },
    });
    if (claimed.count !== 1) continue;

    try {
      const detail = await runJob(job.type, job.payload);
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "completed", result: detail, error: "", finishedAt: new Date() },
      });
      results.push({ id: job.id, type: job.type, status: "completed", detail });
    } catch (error) {
      const message = error instanceof Error ? error.message : "Job failed.";
      await prisma.job.update({
        where: { id: job.id },
        data: { status: "failed", error: message, finishedAt: new Date() },
      });
      results.push({ id: job.id, type: job.type, status: "failed", detail: message });
    }
  }

  return results;
}

async function runJob(type: string, payload: string) {
  const data = JSON.parse(payload) as Record<string, unknown>;
  if (type === "INVOICE_PROCESS") {
    const invoiceId = typeof data.invoiceId === "string" ? data.invoiceId : "";
    if (!invoiceId) throw new Error("INVOICE_PROCESS is missing invoiceId.");
    return processInvoice(invoiceId);
  }
  if (type === "EXPENSE_CATEGORIZE") {
    const expenseId = typeof data.expenseId === "string" ? data.expenseId : "";
    if (!expenseId) throw new Error("EXPENSE_CATEGORIZE is missing expenseId.");
    return processExpense(expenseId);
  }
  throw new Error(`Unknown job type ${type}.`);
}

async function processInvoice(invoiceId: string) {
  const invoice = await prisma.invoice.findUnique({
    where: { id: invoiceId },
    include: { lines: { orderBy: { sortOrder: "asc" } }, payments: true },
  });
  if (!invoice) return "Invoice no longer exists.";

  const totals = invoiceTotals(
    invoice.lines.map((line) => ({
      qtyHundredths: line.qtyHundredths,
      unitAmountCents: line.unitAmountCents,
    })),
    invoice.taxRateBps,
  );
  const paid = paidCents(invoice.payments);
  const status = reconcileStatus(invoice.status, totals.totalCents, paid);
  const detect = await flagEnabled("duplicateDetectEnabled");

  let duplicateWarning = false;
  let duplicateOfId: string | null = null;
  const notes: string[] = [];

  if (status === "void" || !detect) {
    notes.push(status === "void" ? "Void invoice. Duplicate flag cleared." : "Duplicate detection is off.");
  } else {
    const matches = await prisma.invoice.findMany({
      where: {
        id: { not: invoice.id },
        clientId: invoice.clientId,
        totalCents: totals.totalCents,
        status: { not: "void" },
        issueDate: {
          gte: new Date(invoice.issueDate.getTime() - THREE_DAYS_MS),
          lte: new Date(invoice.issueDate.getTime() + THREE_DAYS_MS),
        },
      },
    });
    if (matches.length === 0) {
      notes.push("No duplicate found.");
    } else {
      duplicateWarning = true;
      const cluster = [invoice, ...matches].sort(
        (a, b) => a.issueDate.getTime() - b.issueDate.getTime() || a.number.localeCompare(b.number),
      );
      const original = cluster[0];
      duplicateOfId = original.id === invoice.id ? null : original.id;
      notes.push(`Possible duplicate of ${matches.map((match) => match.number).join(", ")}.`);
      for (const match of matches) {
        const matchPointsTo = original.id === match.id ? null : original.id;
        const changed = !match.duplicateWarning || match.duplicateOfId !== matchPointsTo;
        if (!changed) continue;
        await prisma.invoice.update({
          where: { id: match.id },
          data: { duplicateWarning: true, duplicateOfId: matchPointsTo },
        });
        if (!match.duplicateWarning) {
          await notifyUser(
            match.userId,
            "Possible duplicate invoice",
            `${match.number} matches ${invoice.number} for the same client and total, with issue dates within 3 days.`,
            `/invoices/${match.id}`,
          );
        }
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.invoice.update({
      where: { id: invoice.id },
      data: {
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        status,
        duplicateWarning,
        duplicateOfId,
      },
    });
    for (let index = 0; index < invoice.lines.length; index += 1) {
      const line = invoice.lines[index];
      const computed = totals.lines[index];
      if (line.lineTotalCents !== computed.lineTotalCents) {
        await tx.invoiceLine.update({
          where: { id: line.id },
          data: { lineTotalCents: computed.lineTotalCents },
        });
      }
    }
  });

  if (duplicateWarning && !invoice.duplicateWarning) {
    const related = notes.find((note) => note.startsWith("Possible duplicate")) ?? "A similar invoice exists.";
    await notifyUser(
      invoice.userId,
      "Possible duplicate invoice",
      `${invoice.number}: ${related}`,
      `/invoices/${invoice.id}`,
    );
  }

  const summary = `Totals ${totals.totalCents} cents. Status ${status}. ${notes.join(" ")}`;
  await writeAudit(null, "invoice.process", "Invoice", invoice.id, summary);
  return summary;
}

async function processExpense(expenseId: string) {
  const expense = await prisma.expense.findUnique({
    where: { id: expenseId },
    include: { category: true },
  });
  if (!expense) return "Expense no longer exists.";
  if (expense.category.name !== "Uncategorized") {
    return "Category already set. No change.";
  }
  if (!(await flagEnabled("autoCategorizeEnabled"))) {
    return "Auto-categorize is off. Left as Uncategorized.";
  }
  const categories = await prisma.category.findMany();
  const match = matchCategory(expense.vendor, categories);
  if (!match) return `No keyword match for vendor "${expense.vendor}".`;

  await prisma.expense.update({
    where: { id: expense.id },
    data: { categoryId: match.id, categorySource: "rules" },
  });
  await writeAudit(
    null,
    "expense.categorize",
    "Expense",
    expense.id,
    `Rules assigned ${match.name} from vendor "${expense.vendor}" using keyword "${match.keyword}".`,
  );
  await notifyUser(
    expense.userId,
    "Expense categorized",
    `${expense.vendor} was filed under ${match.name}.`,
    `/expenses/${expense.id}`,
  );
  return `Categorized as ${match.name}.`;
}
