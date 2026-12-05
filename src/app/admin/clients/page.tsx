import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { listClients } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { PageHeader, Pager, QueryBanner } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { createAdminClientAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "All clients" };

export default async function AdminClientsPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "clients.read");
  const query = await searchParams;
  const [result, users] = await Promise.all([
    listClients(actor, "all", query.q || "", parsePage(query.page)),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
  ]);
  return (
    <div>
      <PageHeader title="All clients" description="Every ledger. Search matches name, email, and company." />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex gap-2" method="get">
        <input className="input" name="q" defaultValue={query.q || ""} aria-label="Search clients" />
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Owner</th><th>Email</th><th className="num">Invoices</th></tr></thead>
          <tbody>
            {result.rows.map((client) => (
              <tr key={client.id}>
                <td><Link href={`/admin/clients/${client.id}`}>{client.name}</Link></td>
                <td>{client.user.email}</td>
                <td>{client.email}</td>
                <td className="num">{client._count.invoices}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/clients" params={{ q: query.q }} />
      {actor.permissions.includes("clients.write") ? (
        <section className="mt-8 max-w-xl">
          <h2 className="mb-3 text-2xl">Add a client</h2>
          <StatefulForm action={createAdminClientAction} className="card grid gap-3">
            <label className="label">Owner
              <select className="select" name="userId">{users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}</select>
            </label>
            <label className="label">Name<input className="input" name="name" required /></label>
            <label className="label">Email<input className="input" name="email" type="email" required /></label>
            <label className="label">Company<input className="input" name="company" /></label>
            <label className="label">Address<textarea className="textarea" name="address" /></label>
            <SubmitButton>Save client</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
