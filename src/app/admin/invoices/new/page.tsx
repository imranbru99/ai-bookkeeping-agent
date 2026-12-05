import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { InvoiceForm } from "@/components/invoice-form";
import { createAdminInvoiceAction } from "@/server/book-actions";
import { toDateInput } from "@/lib/parse";

export const metadata: Metadata = { title: "New invoice" };

export default async function AdminNewInvoicePage() {
  const actor = await requireUser();
  requirePermission(actor, "invoices.write");
  const [users, clients] = await Promise.all([
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
    prisma.client.findMany({ orderBy: { name: "asc" } }),
  ]);
  const today = toDateInput(new Date());
  const preferred = users.find((user) => user.email === "user@booksagent.test") ?? users[0];
  return (
    <div>
      <PageHeader title="New invoice" description="Choose the ledger owner, then a client that belongs to that owner." />
      <InvoiceForm
        action={createAdminInvoiceAction}
        scope="all"
        submitLabel="Save draft"
        users={users}
        clients={clients.map((client) => ({ id: client.id, name: client.name, company: client.company, userId: client.userId }))}
        initial={{ userId: preferred?.id || "", clientId: "", issueDate: today, dueDate: today, taxPercent: "0", notes: "", lines: [{ description: "", qty: "1", unit: "" }] }}
      />
    </div>
  );
}
