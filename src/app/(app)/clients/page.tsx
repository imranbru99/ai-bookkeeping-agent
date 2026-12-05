import Link from "next/link";
import type { Metadata } from "next";
import { requirePermission, requireUser } from "@/lib/guards";
import { listClients } from "@/lib/books";
import { parsePage } from "@/lib/parse";
import { EmptyState, PageHeader, Pager, QueryBanner } from "@/components/ui";

export const metadata: Metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "clients.read");
  const query = await searchParams;
  const page = parsePage(query.page);
  const result = await listClients(user, "own", query.q || "", page);
  return (
    <div>
      <PageHeader title="Clients" description="People and companies you invoice." action={<Link className="btn" href="/clients/new">New client</Link>} />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label min-w-0 flex-1">Search<input className="input" name="q" defaultValue={query.q || ""} /></label>
        <button className="btn self-end" type="submit">Search</button>
      </form>
      {result.rows.length === 0 ? (
        <EmptyState title="No clients yet" body="Add the first client before you create an invoice." href="/clients/new" label="New client" />
      ) : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Company</th><th>Email</th><th className="num">Invoices</th></tr></thead>
            <tbody>
              {result.rows.map((client) => (
                <tr key={client.id}>
                  <td><Link href={`/clients/${client.id}`}>{client.name}</Link></td>
                  <td>{client.company || "—"}</td>
                  <td>{client.email}</td>
                  <td className="num">{client._count.invoices}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={result.page} pages={result.pages} path="/clients" params={{ q: query.q }} />
    </div>
  );
}
