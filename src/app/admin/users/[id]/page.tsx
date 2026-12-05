import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getManagedUser } from "@/lib/admin";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteUserAction, updateUserAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Edit user" };

export default async function EditUserPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; success?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "users.read");
  const { id } = await params;
  const query = await searchParams;
  try {
    const [user, roles, plans] = await Promise.all([
      getManagedUser(actor, id),
      prisma.role.findMany({ orderBy: { name: "asc" } }),
      prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
    ]);
    const canWrite = actor.permissions.includes("users.write");
    const canRoles = actor.role === "ADMIN" && actor.permissions.includes("users.roles");
    const canDelete = actor.role === "ADMIN" && actor.permissions.includes("users.delete") && actor.id !== user.id;
    return (
      <div className="max-w-xl">
        <PageHeader title={user.name} description={user.email} />
        <QueryBanner error={query.error} success={query.success} />
        {canWrite ? (
          <StatefulForm action={updateUserAction} className="card grid gap-3">
            <input type="hidden" name="id" value={user.id} />
            <label className="label">Name<input className="input" name="name" defaultValue={user.name} required /></label>
            <label className="label">Business<input className="input" name="businessName" defaultValue={user.businessName} /></label>
            <label className="label">Role
              <select className="select" name="roleId" defaultValue={user.roleId} disabled={!canRoles}>
                {roles.map((role) => <option key={role.id} value={role.id}>{role.name}</option>)}
              </select>
              {!canRoles ? <input type="hidden" name="roleId" value={user.roleId} /> : null}
            </label>
            <label className="label">Plan
              <select className="select" name="planKey" defaultValue={user.planKey}>
                {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
              </select>
            </label>
            <p className="text-sm text-muted">Role changes apply to server checks immediately. The person should sign in again so navigation matches.</p>
            <SubmitButton>Save user</SubmitButton>
          </StatefulForm>
        ) : <p>{user.role.name}</p>}
        {canDelete ? (
          <form action={deleteUserAction} className="mt-4">
            <input type="hidden" name="id" value={user.id} />
            <ConfirmSubmit label="Delete user and ledger" message="Delete this user, their clients, invoices, expenses, and files?" />
          </form>
        ) : null}
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
