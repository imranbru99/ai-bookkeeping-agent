import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { InvoiceForm } from "@/components/invoice-form";
import { createOwnInvoiceAction } from "@/server/book-actions";
import { getSetting } from "@/lib/settings";
import { bpsToPercentInput } from "@/lib/money";
import { toDateInput } from "@/lib/parse";

export const metadata: Metadata = { title: "New invoice" };

export default async function NewInvoicePage() {
  const user = await requireUser();
  requirePermission(user, "invoices.write");
  const [clients, tax] = await Promise.all([
    prisma.client.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } }),
    getSetting("defaultTaxRateBps", "0"),
  ]);
  const today = toDateInput(new Date());
  const bps = Number(tax);
  return (
    <div>
      <PageHeader title="New invoice" description="The invoice is saved as a draft. Mark it sent when you are ready to record payments." />
      {clients.length === 0 ? <p className="alert alert-warn">Add a client before creating an invoice.</p> : (
        <InvoiceForm
          action={createOwnInvoiceAction}
          scope="own"
          submitLabel="Save draft"
          clients={clients.map((client) => ({ id: client.id, name: client.name, company: client.company, userId: client.userId }))}
          initial={{ userId: user.id, clientId: clients[0]?.id || "", issueDate: today, dueDate: today, taxPercent: bpsToPercentInput(Number.isInteger(bps) ? bps : 0), notes: "", lines: [{ description: "", qty: "1", unit: "" }] }}
        />
      )}
    </div>
  );
}
