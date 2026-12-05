import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getClient } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { balanceCents, formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { PageHeader, StatusBadge } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteClientAction, updateClientAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Client" };

export default async function AdminClientPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "clients.read");
  const { id } = await params;
  try {
    const client = await getClient(actor, id, "all");
    return (
      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <PageHeader title={client.name} description={`${client.user.email} · ${client.email}`} />
          {actor.permissions.includes("clients.write") ? (
            <StatefulForm action={updateClientAction} className="card grid gap-3">
              <input type="hidden" name="id" value={client.id} />
              <input type="hidden" name="scope" value="all" />
              <label className="label">Name<input className="input" name="name" defaultValue={client.name} required /></label>
              <label className="label">Email<input className="input" name="email" type="email" defaultValue={client.email} required /></label>
              <label className="label">Company<input className="input" name="company" defaultValue={client.company} /></label>
              <label className="label">Address<textarea className="textarea" name="address" defaultValue={client.address} /></label>
              <SubmitButton>Save client</SubmitButton>
            </StatefulForm>
          ) : null}
          {actor.permissions.includes("clients.write") ? (
            <form action={deleteClientAction} className="mt-4">
              <input type="hidden" name="id" value={client.id} />
              <input type="hidden" name="scope" value="all" />
              <input type="hidden" name="returnTo" value="/admin/clients" />
              <ConfirmSubmit label="Delete client" message="Delete this client if they have no invoices?" />
            </form>
          ) : null}
        </div>
        <div className="table-wrap">
          <table>
            <thead><tr><th>Invoice</th><th>Issued</th><th>Status</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {client.invoices.map((invoice) => (
                <tr key={invoice.id}>
                  <td><Link href={`/admin/invoices/${invoice.id}`}>{invoice.number}</Link></td>
                  <td>{formatDate(invoice.issueDate)}</td>
                  <td><StatusBadge status={invoice.status} /></td>
                  <td className="num">{formatMoney(balanceCents(invoice.totalCents, invoice.payments))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
