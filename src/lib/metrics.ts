import { prisma } from "./prisma";
import { balanceCents } from "./money";
import { monthRange, startOfTodayUtc } from "./parse";

export async function ledgerSnapshot(userId: string | null) {
  const now = new Date();
  const { start, end } = monthRange(now.getUTCFullYear(), now.getUTCMonth() + 1);
  const today = startOfTodayUtc(now);
  const userFilter = userId ? { userId } : {};

  const [invoices, expenses, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: { ...userFilter, status: { in: ["sent", "partial", "paid"] } },
      include: { payments: true },
    }),
    prisma.expense.findMany({
      where: { ...userFilter, status: "recorded", date: { gte: start, lt: end } },
    }),
    prisma.payment.findMany({
      where: {
        paidAt: { gte: start, lt: end },
        invoice: { ...userFilter, status: { not: "void" } },
      },
    }),
  ]);

  let outstandingCents = 0;
  let overdueCount = 0;
  for (const invoice of invoices) {
    const remaining = balanceCents(invoice.totalCents, invoice.payments);
    if (invoice.status === "paid" || remaining === 0) continue;
    outstandingCents += remaining;
    if (invoice.dueDate < today) overdueCount += 1;
  }

  return {
    outstandingCents,
    expensesThisMonthCents: expenses.reduce((sum, expense) => sum + expense.amountCents, 0),
    paidThisMonthCents: payments.reduce((sum, payment) => sum + payment.amountCents, 0),
    overdueCount,
    monthStart: start,
  };
}

export async function profitAndLoss(userId: string, year: number, month: number) {
  const { start, end } = monthRange(year, month);
  const [invoices, expenses, payments] = await Promise.all([
    prisma.invoice.findMany({
      where: {
        userId,
        status: { notIn: ["draft", "void"] },
        issueDate: { gte: start, lt: end },
      },
      include: { client: true },
      orderBy: { issueDate: "desc" },
    }),
    prisma.expense.findMany({
      where: { userId, status: "recorded", date: { gte: start, lt: end } },
      include: { category: true },
      orderBy: { date: "desc" },
    }),
    prisma.payment.findMany({
      where: {
        paidAt: { gte: start, lt: end },
        invoice: { userId, status: { not: "void" } },
      },
      include: { invoice: { include: { client: true } } },
      orderBy: { paidAt: "desc" },
    }),
  ]);

  const invoicedCents = invoices.reduce((sum, invoice) => sum + invoice.totalCents, 0);
  const incomeCents = payments.reduce((sum, payment) => sum + payment.amountCents, 0);
  const expenseCents = expenses.reduce((sum, expense) => sum + expense.amountCents, 0);
  const byCategory = new Map<string, number>();
  for (const expense of expenses) {
    byCategory.set(expense.category.name, (byCategory.get(expense.category.name) ?? 0) + expense.amountCents);
  }

  return {
    invoicedCents,
    incomeCents,
    expenseCents,
    profitCents: incomeCents - expenseCents,
    invoices,
    expenses,
    payments,
    categories: [...byCategory.entries()]
      .map(([name, amountCents]) => ({ name, amountCents }))
      .sort((a, b) => b.amountCents - a.amountCents),
  };
}

export async function adminOverview() {
  const [userCount, invoiceCount, expenseCount, pendingJobs, newMessages, snapshot, statusGroups, expenseRows] =
    await Promise.all([
      prisma.user.count(),
      prisma.invoice.count(),
      prisma.expense.count({ where: { status: "recorded" } }),
      prisma.job.count({ where: { status: "pending" } }),
      prisma.contactMessage.count({ where: { status: "new" } }),
      ledgerSnapshot(null),
      prisma.invoice.groupBy({ by: ["status"], _count: { _all: true } }),
      prisma.expense.findMany({
        where: { status: "recorded" },
        include: { category: true },
      }),
    ]);

  const statusOrder = ["draft", "sent", "partial", "paid", "void"];
  const invoiceStatus = statusOrder.map((status) => ({
    label: status,
    value: statusGroups.find((group) => group.status === status)?._count._all ?? 0,
  }));

  const categoryMap = new Map<string, number>();
  for (const expense of expenseRows) {
    categoryMap.set(expense.category.name, (categoryMap.get(expense.category.name) ?? 0) + expense.amountCents);
  }
  const expenseByCategory = [...categoryMap.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value);

  return {
    userCount,
    invoiceCount,
    expenseCount,
    pendingJobs,
    newMessages,
    snapshot,
    invoiceStatus,
    expenseByCategory,
  };
}
