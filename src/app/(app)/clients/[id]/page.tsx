import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getClient } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { balanceCents, formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { ConfirmSubmit } from "@/components/forms";
import { PageHeader, QueryBanner, StatusBadge } from "@/components/ui";
import { deleteClientAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Client" };

export default async function ClientPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "clients.read");
  const { id } = await params;
  const query = await searchParams;
  try {
    const client = await getClient(user, id, "own");
    return (
      <div>
        <PageHeader
          title={client.name}
          description={client.company || client.email}
          action={user.permissions.includes("clients.write") ? <Link className="btn-ghost" href={`/clients/${client.id}/edit`}>Edit</Link> : null}
        />
        <QueryBanner error={query.error} />
        <div className="grid gap-4 lg:grid-cols-[0.8fr_1.2fr]">
          <section className="card">
            <p>{client.email}</p>
            {client.address ? <p className="mt-2 whitespace-pre-wrap text-muted">{client.address}</p> : null}
            {user.permissions.includes("clients.write") ? (
              <form action={deleteClientAction} className="mt-4">
                <input type="hidden" name="id" value={client.id} />
                <input type="hidden" name="scope" value="own" />
                <input type="hidden" name="returnTo" value="/clients" />
                <ConfirmSubmit label="Delete client" message="Delete this client? Invoices must be removed first." />
              </form>
            ) : null}
          </section>
          <section>
            <h2 className="mb-3 text-2xl">Invoices</h2>
            {client.invoices.length === 0 ? <p className="text-muted">No invoices for this client.</p> : (
              <div className="table-wrap">
                <table>
                  <thead><tr><th>Number</th><th>Issued</th><th>Status</th><th className="num">Balance</th></tr></thead>
                  <tbody>
                    {client.invoices.map((invoice) => (
                      <tr key={invoice.id}>
                        <td><Link href={`/invoices/${invoice.id}`}>{invoice.number}</Link></td>
                        <td>{formatDate(invoice.issueDate)}</td>
                        <td><StatusBadge status={invoice.status} /></td>
                        <td className="num">{formatMoney(balanceCents(invoice.totalCents, invoice.payments))}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
