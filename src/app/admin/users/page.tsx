import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { listUsers } from "@/lib/admin";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { PageHeader, Pager, QueryBanner } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { createUserAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Users" };

export default async function UsersPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "users.read");
  const query = await searchParams;
  const [result, roles, plans] = await Promise.all([
    listUsers(actor, query.q || "", parsePage(query.page)),
    prisma.role.findMany({ orderBy: { name: "asc" } }),
    prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
  ]);
  const canCreate = actor.permissions.includes("users.write");
  return (
    <div>
      <PageHeader title="Users" description="Staff can add user logins. Only an admin can assign staff or admin, or delete an account." />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label min-w-0 flex-1">Search<input className="input" name="q" defaultValue={query.q || ""} /></label>
        <button className="btn self-end" type="submit">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Plan</th><th className="num">Invoices</th></tr></thead>
          <tbody>
            {result.rows.map((user) => (
              <tr key={user.id}>
                <td><Link href={`/admin/users/${user.id}`}>{user.name}</Link></td>
                <td>{user.email}</td>
                <td>{user.role.name}</td>
                <td>{user.planKey}</td>
                <td className="num">{user._count.invoices}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/users" params={{ q: query.q }} />
      {canCreate ? (
        <section className="mt-8 max-w-xl">
          <h2 className="mb-3 text-2xl">Add a user</h2>
          <StatefulForm action={createUserAction} className="card grid gap-3">
            <label className="label">Name<input className="input" name="name" required /></label>
            <label className="label">Email<input className="input" name="email" type="email" required /></label>
            <label className="label">Business<input className="input" name="businessName" /></label>
            <label className="label">Password<input className="input" name="password" type="password" required /></label>
            <label className="label">Role
              <select className="select" name="roleId" defaultValue={roles.find((role) => role.name === "USER")?.id}>
                {roles.filter((role) => actor.role === "ADMIN" || role.name === "USER").map((role) => (
                  <option key={role.id} value={role.id}>{role.name}</option>
                ))}
              </select>
            </label>
            <label className="label">Plan
              <select className="select" name="planKey" defaultValue="solo">
                {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
              </select>
            </label>
            <SubmitButton>Create user</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
