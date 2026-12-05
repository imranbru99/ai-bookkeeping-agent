import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";
import { AppError } from "./errors";
import { assertPerm, type CurrentUser } from "./permissions";
import { notifyUser, writeAudit } from "./audit";
import { enqueueJob } from "./jobs";
import { balanceCents, formatMoney, invoiceTotals, paidCents, reconcileStatus } from "./money";
import { PAGE_SIZE, PAYMENT_METHODS } from "./site";
import { storeMediaAsset } from "./files";

export type DataScope = "own" | "all";

export type LineInput = {
  description: string;
  qtyHundredths: number;
  unitAmountCents: number;
};

export type InvoiceWriteInput = {
  userId: string;
  clientId: string;
  issueDate: Date;
  dueDate: Date;
  taxRateBps: number;
  notes: string;
  lines: LineInput[];
};

const invoiceInclude = {
  client: true,
  lines: { orderBy: { sortOrder: "asc" as const } },
  payments: { orderBy: { paidAt: "asc" as const } },
  user: { select: { id: true, name: true, email: true, businessName: true } },
} satisfies Prisma.InvoiceInclude;

function scopedUser(actor: CurrentUser, scope: DataScope) {
  if (scope === "own" || (actor.role !== "ADMIN" && actor.role !== "STAFF")) {
    return { userId: actor.id };
  }
  return {};
}

function assertLedgerOwner(actor: CurrentUser, userId: string) {
  if (actor.role === "ADMIN" || actor.role === "STAFF") return;
  if (actor.id !== userId) throw new AppError("That record is on another ledger.", "FORBIDDEN");
}

async function nextInvoiceNumber(tx: Prisma.TransactionClient, userId: string) {
  const existing = await tx.invoice.findMany({ where: { userId }, select: { number: true } });
  let max = 1000;
  for (const row of existing) {
    const match = /^INV-(\d+)$/.exec(row.number);
    if (!match) continue;
    const value = Number(match[1]);
    if (Number.isInteger(value) && value > max) max = value;
  }
  return `INV-${max + 1}`;
}

function cleanNotes(notes: string) {
  const value = notes.trim();
  if (value.length > 2000) throw new AppError("Notes must be 2000 characters or fewer.");
  return value;
}

function validateLines(lines: LineInput[]) {
  if (lines.length === 0) throw new AppError("Add at least one line item.");
  if (lines.length > 50) throw new AppError("An invoice can hold at most 50 lines.");
  return lines.map((line) => {
    const description = line.description.trim();
    if (!description || description.length > 200) {
      throw new AppError("Each line needs a description of 200 characters or fewer.");
    }
    if (!Number.isInteger(line.qtyHundredths) || line.qtyHundredths <= 0 || line.qtyHundredths > 100_000) {
      throw new AppError("Quantity must be between 0.01 and 1000.00.");
    }
    if (!Number.isInteger(line.unitAmountCents) || line.unitAmountCents < 0 || line.unitAmountCents > 100_000_000) {
      throw new AppError("Unit amount must be between $0.00 and $1,000,000.00.");
    }
    return { ...line, description };
  });
}

export async function listClients(actor: CurrentUser, scope: DataScope, query: string, page: number) {
  assertPerm(actor, "clients.read");
  const q = query.trim();
  const where: Prisma.ClientWhereInput = {
    ...scopedUser(actor, scope),
    ...(q
      ? {
          OR: [
            { name: { contains: q } },
            { email: { contains: q } },
            { company: { contains: q } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.client.count({ where }),
    prisma.client.findMany({
      where,
      include: { _count: { select: { invoices: true } }, user: { select: { name: true, email: true } } },
      orderBy: { name: "asc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { rows, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getClient(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "clients.read");
  const client = await prisma.client.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: {
      user: { select: { id: true, name: true, email: true } },
      invoices: { orderBy: { issueDate: "desc" }, include: { payments: true } },
    },
  });
  if (!client) throw new AppError("Client not found.", "NOT_FOUND");
  return client;
}

export async function createClient(
  actor: CurrentUser,
  input: { userId: string; name: string; email: string; company: string; address: string },
) {
  assertPerm(actor, "clients.write");
  assertLedgerOwner(actor, input.userId);
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const company = input.company.trim();
  const address = input.address.trim();
  if (name.length < 1 || name.length > 120) throw new AppError("Enter the client name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new AppError("Enter a valid client email.");
  }
  if (company.length > 160) throw new AppError("Company must be 160 characters or fewer.");
  if (address.length > 400) throw new AppError("Address must be 400 characters or fewer.");
  const owner = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!owner) throw new AppError("Choose a ledger owner.");
  const client = await prisma.client.create({
    data: { userId: input.userId, name, email, company, address },
  });
  await writeAudit(actor.id, "client.create", "Client", client.id, `Created client ${name}.`);
  return client;
}

export async function updateClient(
  actor: CurrentUser,
  id: string,
  scope: DataScope,
  input: { name: string; email: string; company: string; address: string },
) {
  assertPerm(actor, "clients.write");
  const existing = await prisma.client.findFirst({ where: { id, ...scopedUser(actor, scope) } });
  if (!existing) throw new AppError("Client not found.", "NOT_FOUND");
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const company = input.company.trim();
  const address = input.address.trim();
  if (name.length < 1 || name.length > 120) throw new AppError("Enter the client name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    throw new AppError("Enter a valid client email.");
  }
  if (company.length > 160) throw new AppError("Company must be 160 characters or fewer.");
  if (address.length > 400) throw new AppError("Address must be 400 characters or fewer.");
  const client = await prisma.client.update({
    where: { id },
    data: { name, email, company, address },
  });
  await writeAudit(actor.id, "client.update", "Client", client.id, `Updated client ${name}.`);
  return client;
}

export async function deleteClient(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "clients.write");
  const existing = await prisma.client.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: { _count: { select: { invoices: true } } },
  });
  if (!existing) throw new AppError("Client not found.", "NOT_FOUND");
  if (existing._count.invoices > 0) {
    throw new AppError("This client has invoices. Void or delete those invoices first.");
  }
  await prisma.client.delete({ where: { id } });
  await writeAudit(actor.id, "client.delete", "Client", id, `Deleted client ${existing.name}.`);
}

export async function listInvoices(
  actor: CurrentUser,
  scope: DataScope,
  filters: { q?: string; status?: string; page: number },
) {
  assertPerm(actor, "invoices.read");
  const q = filters.q?.trim() ?? "";
  const status = filters.status && filters.status !== "all" ? filters.status : "";
  const where: Prisma.InvoiceWhereInput = {
    ...scopedUser(actor, scope),
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { number: { contains: q } },
            { client: { name: { contains: q } } },
            { client: { company: { contains: q } } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.invoice.count({ where }),
    prisma.invoice.findMany({
      where,
      include: { client: true, payments: true, user: { select: { name: true, email: true } } },
      orderBy: { issueDate: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { rows, total, page: filters.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getInvoice(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "invoices.read");
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: invoiceInclude,
  });
  if (!invoice) throw new AppError("Invoice not found.", "NOT_FOUND");
  return invoice;
}

export async function createInvoice(actor: CurrentUser, input: InvoiceWriteInput) {
  assertPerm(actor, "invoices.write");
  assertLedgerOwner(actor, input.userId);
  if (input.dueDate < input.issueDate) throw new AppError("Due date cannot be earlier than the issue date.");
  if (!Number.isInteger(input.taxRateBps) || input.taxRateBps < 0 || input.taxRateBps > 10000) {
    throw new AppError("Tax rate must be between 0 and 100.");
  }
  const lines = validateLines(input.lines);
  const notes = cleanNotes(input.notes);
  const client = await prisma.client.findFirst({ where: { id: input.clientId, userId: input.userId } });
  if (!client) throw new AppError("Choose a client from this ledger.");
  const totals = invoiceTotals(lines, input.taxRateBps);

  const invoice = await prisma.$transaction(async (tx) => {
    const number = await nextInvoiceNumber(tx, input.userId);
    return tx.invoice.create({
      data: {
        userId: input.userId,
        clientId: client.id,
        number,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        status: "draft",
        taxRateBps: input.taxRateBps,
        notes,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        lines: {
          create: totals.lines.map((line, index) => ({
            description: lines[index].description,
            qtyHundredths: line.qtyHundredths,
            unitAmountCents: line.unitAmountCents,
            lineTotalCents: line.lineTotalCents,
            sortOrder: index,
          })),
        },
      },
    });
  });

  await enqueueJob("INVOICE_PROCESS", { invoiceId: invoice.id });
  await writeAudit(
    actor.id,
    "invoice.create",
    "Invoice",
    invoice.id,
    `Created ${invoice.number} for ${formatMoney(invoice.totalCents)}.`,
  );
  return invoice;
}

export async function updateInvoice(actor: CurrentUser, id: string, scope: DataScope, input: InvoiceWriteInput) {
  assertPerm(actor, "invoices.write");
  const existing = await prisma.invoice.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: { lines: { orderBy: { sortOrder: "asc" } }, payments: true },
  });
  if (!existing) throw new AppError("Invoice not found.", "NOT_FOUND");
  if (existing.status === "void") throw new AppError("A void invoice cannot be edited.");
  const notes = cleanNotes(input.notes);
  const locked = existing.status === "paid" || existing.status === "partial" || existing.payments.length > 0;
  if (locked) {
    const lines = validateLines(input.lines);
    const changed =
      input.clientId !== existing.clientId ||
      input.issueDate.getTime() !== existing.issueDate.getTime() ||
      input.dueDate.getTime() !== existing.dueDate.getTime() ||
      input.taxRateBps !== existing.taxRateBps ||
      input.userId !== existing.userId ||
      lines.length !== existing.lines.length ||
      lines.some((line, index) => {
        const current = existing.lines[index];
        return (
          line.description !== current.description ||
          line.qtyHundredths !== current.qtyHundredths ||
          line.unitAmountCents !== current.unitAmountCents
        );
      });
    if (changed) {
      throw new AppError("Payments are recorded, so amounts, dates, and the client stay locked. You can still edit the note.");
    }
    await prisma.invoice.update({ where: { id }, data: { notes } });
    await writeAudit(actor.id, "invoice.update", "Invoice", id, `Updated the note on ${existing.number}.`);
    return existing;
  }

  assertLedgerOwner(actor, input.userId);
  if (input.dueDate < input.issueDate) throw new AppError("Due date cannot be earlier than the issue date.");
  const lines = validateLines(input.lines);
  const client = await prisma.client.findFirst({ where: { id: input.clientId, userId: input.userId } });
  if (!client) throw new AppError("Choose a client from this ledger.");
  if (input.userId !== existing.userId && existing.payments.length > 0) {
    throw new AppError("Move is not available after payments are recorded.");
  }
  const totals = invoiceTotals(lines, input.taxRateBps);
  await prisma.$transaction(async (tx) => {
    await tx.invoiceLine.deleteMany({ where: { invoiceId: id } });
    await tx.invoice.update({
      where: { id },
      data: {
        userId: input.userId,
        clientId: client.id,
        issueDate: input.issueDate,
        dueDate: input.dueDate,
        taxRateBps: input.taxRateBps,
        notes,
        subtotalCents: totals.subtotalCents,
        taxCents: totals.taxCents,
        totalCents: totals.totalCents,
        duplicateWarning: false,
        duplicateOfId: null,
        lines: {
          create: totals.lines.map((line, index) => ({
            description: lines[index].description,
            qtyHundredths: line.qtyHundredths,
            unitAmountCents: line.unitAmountCents,
            lineTotalCents: line.lineTotalCents,
            sortOrder: index,
          })),
        },
      },
    });
  });
  await enqueueJob("INVOICE_PROCESS", { invoiceId: id });
  await writeAudit(actor.id, "invoice.update", "Invoice", id, `Updated ${existing.number}.`);
  return existing;
}

export async function setInvoiceStatus(
  actor: CurrentUser,
  id: string,
  scope: DataScope,
  nextStatus: "draft" | "sent" | "void",
) {
  assertPerm(actor, "invoices.write");
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: { payments: true },
  });
  if (!invoice) throw new AppError("Invoice not found.", "NOT_FOUND");
  const paid = paidCents(invoice.payments);
  if (nextStatus === "void") {
    if (paid > 0) throw new AppError("Void is available only when no payments are recorded.");
    if (invoice.status === "paid" || invoice.status === "partial") {
      throw new AppError("Paid and partial invoices cannot be voided.");
    }
  } else if (nextStatus === "sent") {
    if (invoice.status !== "draft" && invoice.status !== "sent") {
      throw new AppError("Only a draft can be marked sent.");
    }
  } else if (paid > 0 || (invoice.status !== "sent" && invoice.status !== "draft")) {
    throw new AppError("Only a sent invoice with no payments can return to draft.");
  }
  const status = reconcileStatus(nextStatus, invoice.totalCents, paid);
  await prisma.invoice.update({
    where: { id },
    data: {
      status,
      ...(status === "void" ? { duplicateWarning: false, duplicateOfId: null } : {}),
    },
  });
  await enqueueJob("INVOICE_PROCESS", { invoiceId: id });
  await writeAudit(actor.id, "invoice.status", "Invoice", id, `${invoice.number} is now ${status}.`);
}

export async function deleteInvoice(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "invoices.write");
  const invoice = await prisma.invoice.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: { payments: true },
  });
  if (!invoice) throw new AppError("Invoice not found.", "NOT_FOUND");
  if (invoice.payments.length > 0) throw new AppError("Remove payments before deleting this invoice.");
  const staff = actor.role === "ADMIN" || actor.role === "STAFF";
  if (!staff && invoice.status !== "draft") {
    throw new AppError("You can delete drafts. Void an unpaid sent invoice before deleting it.");
  }
  if (staff && !["draft", "sent", "void"].includes(invoice.status)) {
    throw new AppError("Paid and partial invoices stay in the ledger.");
  }
  await prisma.invoice.updateMany({ where: { duplicateOfId: id }, data: { duplicateOfId: null } });
  await prisma.invoice.delete({ where: { id } });
  await writeAudit(actor.id, "invoice.delete", "Invoice", id, `Deleted ${invoice.number}.`);
}

export async function recordPayment(
  actor: CurrentUser,
  invoiceId: string,
  scope: DataScope,
  input: { amountCents: number; paidAt: Date; method: string; note: string },
) {
  assertPerm(actor, "payments.write");
  const invoice = await prisma.invoice.findFirst({
    where: { id: invoiceId, ...scopedUser(actor, scope) },
    include: { payments: true },
  });
  if (!invoice) throw new AppError("Invoice not found.", "NOT_FOUND");
  if (invoice.status === "draft" || invoice.status === "void") {
    throw new AppError("Mark the invoice sent before recording a payment.");
  }
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0) {
    throw new AppError("Enter a payment greater than zero.");
  }
  if (!(PAYMENT_METHODS as readonly string[]).includes(input.method)) {
    throw new AppError("Choose a payment method.");
  }
  const note = input.note.trim();
  if (note.length > 500) throw new AppError("Payment note must be 500 characters or fewer.");
  const remaining = balanceCents(invoice.totalCents, invoice.payments);
  if (input.amountCents > remaining) {
    throw new AppError(`The open balance is ${formatMoney(remaining)}.`);
  }
  const paid = paidCents(invoice.payments) + input.amountCents;
  const status = reconcileStatus(invoice.status, invoice.totalCents, paid);
  const payment = await prisma.$transaction(async (tx) => {
    const created = await tx.payment.create({
      data: {
        invoiceId: invoice.id,
        amountCents: input.amountCents,
        paidAt: input.paidAt,
        method: input.method,
        note,
      },
    });
    await tx.invoice.update({ where: { id: invoice.id }, data: { status } });
    return created;
  });
  await enqueueJob("INVOICE_PROCESS", { invoiceId: invoice.id });
  await notifyUser(
    invoice.userId,
    "Payment recorded",
    `${formatMoney(input.amountCents)} on ${invoice.number} via ${input.method}.`,
    `/invoices/${invoice.id}`,
  );
  await writeAudit(
    actor.id,
    "payment.create",
    "Payment",
    payment.id,
    `${formatMoney(input.amountCents)} on ${invoice.number}.`,
  );
  return payment;
}

export async function deletePayment(actor: CurrentUser, paymentId: string, scope: DataScope) {
  assertPerm(actor, "payments.write");
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: { invoice: { include: { payments: true } } },
  });
  if (!payment) throw new AppError("Payment not found.", "NOT_FOUND");
  if (scope === "own" && payment.invoice.userId !== actor.id) {
    throw new AppError("That payment is on another ledger.", "FORBIDDEN");
  }
  if (scope === "all" && actor.role !== "ADMIN" && actor.role !== "STAFF") {
    throw new AppError("You do not have permission to do that.", "FORBIDDEN");
  }
  const remainingPayments = payment.invoice.payments.filter((row) => row.id !== payment.id);
  const status = reconcileStatus(payment.invoice.status, payment.invoice.totalCents, paidCents(remainingPayments));
  await prisma.$transaction(async (tx) => {
    await tx.payment.delete({ where: { id: payment.id } });
    await tx.invoice.update({ where: { id: payment.invoiceId }, data: { status } });
  });
  await enqueueJob("INVOICE_PROCESS", { invoiceId: payment.invoiceId });
  await writeAudit(actor.id, "payment.delete", "Payment", payment.id, `Removed a payment from ${payment.invoice.number}.`);
}

export async function listExpenses(
  actor: CurrentUser,
  scope: DataScope,
  filters: { q?: string; page: number },
) {
  assertPerm(actor, "expenses.read");
  const q = filters.q?.trim() ?? "";
  const where: Prisma.ExpenseWhereInput = {
    ...scopedUser(actor, scope),
    ...(q
      ? {
          OR: [{ vendor: { contains: q } }, { category: { name: { contains: q } } }, { receiptNote: { contains: q } }],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.expense.count({ where }),
    prisma.expense.findMany({
      where,
      include: { category: true, user: { select: { name: true, email: true } }, mediaAsset: true },
      orderBy: { date: "desc" },
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  return { rows, total, page: filters.page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)) };
}

export async function getExpense(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "expenses.read");
  const expense = await prisma.expense.findFirst({
    where: { id, ...scopedUser(actor, scope) },
    include: { category: true, mediaAsset: true, user: { select: { id: true, name: true, email: true } } },
  });
  if (!expense) throw new AppError("Expense not found.", "NOT_FOUND");
  return expense;
}

async function categoryOrThrow(categoryId: string) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw new AppError("Choose a category.");
  return category;
}

export async function createExpense(
  actor: CurrentUser,
  input: {
    userId: string;
    vendor: string;
    amountCents: number;
    categoryId: string;
    date: Date;
    receiptNote: string;
    status: string;
    receipt?: { fileName: string; mimeType: string; bytes: Buffer } | null;
  },
) {
  assertPerm(actor, "expenses.write");
  assertLedgerOwner(actor, input.userId);
  const vendor = input.vendor.trim();
  if (vendor.length < 1 || vendor.length > 160) throw new AppError("Enter the vendor name.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 100_000_000) {
    throw new AppError("Amount must be between $0.01 and $1,000,000.00.");
  }
  const receiptNote = input.receiptNote.trim();
  if (receiptNote.length > 2000) throw new AppError("Receipt note must be 2000 characters or fewer.");
  if (input.status !== "recorded" && input.status !== "void") throw new AppError("Choose recorded or void.");
  const category = await categoryOrThrow(input.categoryId);
  const owner = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!owner) throw new AppError("Choose a ledger owner.");
  const media = input.receipt ? await storeMediaAsset({ userId: input.userId, ...input.receipt }) : null;
  const expense = await prisma.expense.create({
    data: {
      userId: input.userId,
      vendor,
      amountCents: input.amountCents,
      categoryId: category.id,
      date: input.date,
      receiptNote,
      status: input.status,
      categorySource: "manual",
      mediaAssetId: media?.id,
    },
  });
  if (category.name === "Uncategorized" && input.status === "recorded") {
    await enqueueJob("EXPENSE_CATEGORIZE", { expenseId: expense.id });
  }
  await writeAudit(actor.id, "expense.create", "Expense", expense.id, `Recorded ${vendor} for ${formatMoney(input.amountCents)}.`);
  return expense;
}

export async function updateExpense(
  actor: CurrentUser,
  id: string,
  scope: DataScope,
  input: {
    vendor: string;
    amountCents: number;
    categoryId: string;
    date: Date;
    receiptNote: string;
    status: string;
    receipt?: { fileName: string; mimeType: string; bytes: Buffer } | null;
  },
) {
  assertPerm(actor, "expenses.write");
  const existing = await prisma.expense.findFirst({ where: { id, ...scopedUser(actor, scope) } });
  if (!existing) throw new AppError("Expense not found.", "NOT_FOUND");
  const vendor = input.vendor.trim();
  if (vendor.length < 1 || vendor.length > 160) throw new AppError("Enter the vendor name.");
  if (!Number.isInteger(input.amountCents) || input.amountCents <= 0 || input.amountCents > 100_000_000) {
    throw new AppError("Amount must be between $0.01 and $1,000,000.00.");
  }
  const receiptNote = input.receiptNote.trim();
  if (receiptNote.length > 2000) throw new AppError("Receipt note must be 2000 characters or fewer.");
  if (input.status !== "recorded" && input.status !== "void") throw new AppError("Choose recorded or void.");
  const category = await categoryOrThrow(input.categoryId);
  const media = input.receipt ? await storeMediaAsset({ userId: existing.userId, ...input.receipt }) : null;
  const categoryChanged = category.id !== existing.categoryId;
  await prisma.expense.update({
    where: { id },
    data: {
      vendor,
      amountCents: input.amountCents,
      categoryId: category.id,
      date: input.date,
      receiptNote,
      status: input.status,
      categorySource: categoryChanged ? "manual" : existing.categorySource,
      ...(media ? { mediaAssetId: media.id } : {}),
    },
  });
  if (category.name === "Uncategorized" && input.status === "recorded") {
    await enqueueJob("EXPENSE_CATEGORIZE", { expenseId: id });
  }
  await writeAudit(actor.id, "expense.update", "Expense", id, `Updated ${vendor}.`);
}

export async function deleteExpense(actor: CurrentUser, id: string, scope: DataScope) {
  assertPerm(actor, "expenses.write");
  const existing = await prisma.expense.findFirst({ where: { id, ...scopedUser(actor, scope) } });
  if (!existing) throw new AppError("Expense not found.", "NOT_FOUND");
  await prisma.expense.delete({ where: { id } });
  await writeAudit(actor.id, "expense.delete", "Expense", id, `Deleted expense ${existing.vendor}.`);
}

export async function listOwnNotifications(actor: CurrentUser) {
  assertPerm(actor, "notifications.read");
  return prisma.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function markOwnNotification(actor: CurrentUser, id: string) {
  assertPerm(actor, "notifications.read");
  const row = await prisma.notification.findFirst({ where: { id, userId: actor.id } });
  if (!row) throw new AppError("Notification not found.", "NOT_FOUND");
  await prisma.notification.update({ where: { id }, data: { read: true } });
}

export async function markAllOwnNotifications(actor: CurrentUser) {
  assertPerm(actor, "notifications.read");
  await prisma.notification.updateMany({ where: { userId: actor.id, read: false }, data: { read: true } });
}

export async function updateProfile(
  actor: CurrentUser,
  input: { name: string; businessName: string; planKey: string },
) {
  assertPerm(actor, "profile.write");
  const name = input.name.trim();
  const businessName = input.businessName.trim();
  if (name.length < 1 || name.length > 80) throw new AppError("Enter your name.");
  if (businessName.length > 120) throw new AppError("Business name must be 120 characters or fewer.");
  const plan = await prisma.pricingPlan.findUnique({ where: { key: input.planKey } });
  if (!plan) throw new AppError("Choose a plan.");
  await prisma.user.update({
    where: { id: actor.id },
    data: { name, businessName, planKey: plan.key },
  });
  await writeAudit(actor.id, "profile.update", "User", actor.id, "Updated profile.");
}

export async function changePassword(actor: CurrentUser, currentPassword: string, nextPassword: string) {
  assertPerm(actor, "profile.write");
  const user = await prisma.user.findUnique({ where: { id: actor.id } });
  if (!user) throw new AppError("Account not found.", "NOT_FOUND");
  const { verifyPassword, hashPassword } = await import("./auth");
  const { validatePassword } = await import("./parse");
  const matches = await verifyPassword(currentPassword, user.passwordHash);
  if (!matches) throw new AppError("Current password is incorrect.");
  const problem = validatePassword(nextPassword);
  if (problem) throw new AppError(problem);
  await prisma.user.update({ where: { id: actor.id }, data: { passwordHash: await hashPassword(nextPassword) } });
  await writeAudit(actor.id, "profile.password", "User", actor.id, "Changed password.");
}
