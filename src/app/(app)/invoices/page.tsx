import Link from "next/link";
import type { Metadata } from "next";
import { listInvoices } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { balanceCents, formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { EmptyState, PageHeader, Pager, QueryBanner, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Invoices" };

const statuses = ["all", "draft", "sent", "partial", "paid", "void"];

export default async function InvoicesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "invoices.read");
  const query = await searchParams;
  const result = await listInvoices(user, "own", { q: query.q, status: query.status, page: parsePage(query.page) });
  return (
    <div>
      <PageHeader title="Invoices" description="Totals are stored in cents after the server multiplies quantity by unit amount and adds tax." action={<Link className="btn" href="/invoices/new">New invoice</Link>} />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex flex-wrap gap-2" method="get">
        <label className="label min-w-48 flex-1">Search<input className="input" name="q" defaultValue={query.q || ""} /></label>
        <label className="label">Status
          <select className="select" name="status" defaultValue={query.status || "all"}>
            {statuses.map((status) => <option key={status} value={status}>{status}</option>)}
          </select>
        </label>
        <button className="btn self-end" type="submit">Filter</button>
      </form>
      {result.rows.length === 0 ? <EmptyState title="No invoices" body="Create a client, then add an invoice with at least one line." href="/invoices/new" label="New invoice" /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Number</th><th>Client</th><th>Issued</th><th>Status</th><th className="num">Total</th><th className="num">Balance</th></tr></thead>
            <tbody>
              {result.rows.map((invoice) => (
                <tr key={invoice.id}>
                  <td><Link href={`/invoices/${invoice.id}`}>{invoice.number}</Link>{invoice.duplicateWarning ? " · duplicate?" : ""}</td>
                  <td>{invoice.client.name}</td>
                  <td>{formatDate(invoice.issueDate)}</td>
                  <td><StatusBadge status={invoice.status} /></td>
                  <td className="num">{formatMoney(invoice.totalCents)}</td>
                  <td className="num">{formatMoney(balanceCents(invoice.totalCents, invoice.payments))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={result.page} pages={result.pages} path="/invoices" params={{ q: query.q, status: query.status }} />
    </div>
  );
}
