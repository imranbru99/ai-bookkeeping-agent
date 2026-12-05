import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { csvDownload, toCsv } from "@/lib/csv";
import { formatMoneyPlain } from "@/lib/money";
import { paidCents, balanceCents } from "@/lib/money";
import { toDateInput } from "@/lib/parse";

export async function GET() {
  const user = await getCurrentUser();
  if (!user || !user.permissions.includes("export.csv")) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  const invoices = await prisma.invoice.findMany({
    include: { client: true, payments: true, user: { select: { email: true } } },
    orderBy: { issueDate: "desc" },
    take: 5000,
  });
  const body = toCsv(
    ["number", "owner", "client", "company", "issueDate", "dueDate", "status", "subtotal", "tax", "total", "paid", "balance", "duplicateWarning"],
    invoices.map((invoice) => [
      invoice.number,
      invoice.user.email,
      invoice.client.name,
      invoice.client.company,
      toDateInput(invoice.issueDate),
      toDateInput(invoice.dueDate),
      invoice.status,
      formatMoneyPlain(invoice.subtotalCents),
      formatMoneyPlain(invoice.taxCents),
      formatMoneyPlain(invoice.totalCents),
      formatMoneyPlain(paidCents(invoice.payments)),
      formatMoneyPlain(balanceCents(invoice.totalCents, invoice.payments)),
      invoice.duplicateWarning ? "yes" : "no",
    ]),
  );
  return csvDownload("invoices.csv", body);
}
