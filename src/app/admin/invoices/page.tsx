import Link from "next/link";
import type { Metadata } from "next";
import { listInvoices } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { balanceCents, formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { PageHeader, Pager, QueryBanner, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "All invoices" };

export default async function AdminInvoicesPage({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string; error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "invoices.read");
  const query = await searchParams;
  const result = await listInvoices(actor, "all", { q: query.q, status: query.status, page: parsePage(query.page) });
  return (
    <div>
      <PageHeader title="All invoices" action={<Link className="btn" href="/admin/invoices/new">New invoice</Link>} />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex flex-wrap gap-2" method="get">
        <input className="input max-w-xs" name="q" defaultValue={query.q || ""} aria-label="Search invoices" />
        <select className="select max-w-40" name="status" defaultValue={query.status || "all"} aria-label="Status">
          {["all", "draft", "sent", "partial", "paid", "void"].map((status) => <option key={status}>{status}</option>)}
        </select>
        <button className="btn" type="submit">Filter</button>
        {actor.permissions.includes("export.csv") ? <Link className="btn-ghost" href="/api/export/invoices">CSV</Link> : null}
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Number</th><th>Owner</th><th>Client</th><th>Issued</th><th>Status</th><th className="num">Balance</th></tr></thead>
          <tbody>
            {result.rows.map((invoice) => (
              <tr key={invoice.id}>
                <td><Link href={`/admin/invoices/${invoice.id}`}>{invoice.number}</Link></td>
                <td>{invoice.user.email}</td>
                <td>{invoice.client.name}</td>
                <td>{formatDate(invoice.issueDate)}</td>
                <td><StatusBadge status={invoice.status} /></td>
                <td className="num">{formatMoney(balanceCents(invoice.totalCents, invoice.payments))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/invoices" params={{ q: query.q, status: query.status }} />
    </div>
  );
}
