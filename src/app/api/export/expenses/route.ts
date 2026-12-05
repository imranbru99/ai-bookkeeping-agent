import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvDownload, toCsv } from "@/lib/csv";
import { formatMoneyPlain } from "@/lib/money";
import { toDateInput } from "@/lib/parse";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.permissions.includes("export.csv")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const expenses = await prisma.expense.findMany({
    include: { category: true, user: { select: { email: true } } },
    orderBy: { date: "desc" },
    take: 5000,
  });
  const body = toCsv(
    ["date", "owner", "vendor", "category", "source", "status", "amount", "receiptNote"],
    expenses.map((expense) => [
      toDateInput(expense.date),
      expense.user.email,
      expense.vendor,
      expense.category.name,
      expense.categorySource,
      expense.status,
      formatMoneyPlain(expense.amountCents),
      expense.receiptNote,
    ]),
  );
  return csvDownload("expenses.csv", body);
}
