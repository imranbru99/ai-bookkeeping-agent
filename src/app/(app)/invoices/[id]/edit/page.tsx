import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getInvoice } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { InvoiceForm, linesToDraft, taxInputFromBps } from "@/components/invoice-form";
import { updateInvoiceAction } from "@/server/book-actions";
import { toDateInput } from "@/lib/parse";

export const metadata: Metadata = { title: "Edit invoice" };

export default async function EditInvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  requirePermission(user, "invoices.write");
  const { id } = await params;
  try {
    const invoice = await getInvoice(user, id, "own");
    if (invoice.status === "void") redirect(`/invoices/${invoice.id}?error=${encodeURIComponent("A void invoice cannot be edited.")}`);
    const clients = await prisma.client.findMany({ where: { userId: user.id }, orderBy: { name: "asc" } });
    const locked = invoice.status === "paid" || invoice.status === "partial" || invoice.payments.length > 0;
    return (
      <div>
        <PageHeader title={`Edit ${invoice.number}`} description={locked ? "Payments lock the amounts. The note can still change." : "Saving queues invoice processing again."} />
        <InvoiceForm
          action={updateInvoiceAction}
          scope="own"
          lockAmounts={locked}
          submitLabel="Save invoice"
          clients={clients.map((client) => ({ id: client.id, name: client.name, company: client.company, userId: client.userId }))}
          initial={{
            id: invoice.id,
            userId: invoice.userId,
            clientId: invoice.clientId,
            issueDate: toDateInput(invoice.issueDate),
            dueDate: toDateInput(invoice.dueDate),
            taxPercent: taxInputFromBps(invoice.taxRateBps),
            notes: invoice.notes,
            lines: linesToDraft(invoice.lines),
          }}
        />
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
