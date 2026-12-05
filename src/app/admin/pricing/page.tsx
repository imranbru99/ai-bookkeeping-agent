import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { dollarsToInput } from "@/lib/money";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deletePlanAction, savePlanAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Pricing plans" };

export default async function AdminPricingPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const plans = await prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
  const canWrite = actor.permissions.includes("settings.write");
  return (
    <div>
      <PageHeader title="Pricing plans" description="These records power the public pricing page. They do not bill a card." />
      <div className="grid gap-4">
        {plans.map((plan) => (
          <div key={plan.id}>
            <StatefulForm action={savePlanAction} className="card grid gap-3">
              <input type="hidden" name="id" value={plan.id} />
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="label">Name<input className="input" name="name" defaultValue={plan.name} disabled={!canWrite} /></label>
                <label className="label">Key<input className="input" name="key" defaultValue={plan.key} disabled={!canWrite} /></label>
                <label className="label">Monthly price<input className="input" name="price" defaultValue={dollarsToInput(plan.priceCents)} disabled={!canWrite} /></label>
                <label className="label">Sort<input className="input" name="sortOrder" type="number" defaultValue={plan.sortOrder} disabled={!canWrite} /></label>
              </div>
              <label className="label">Description<textarea className="textarea" name="description" defaultValue={plan.description} disabled={!canWrite} /></label>
              <label className="label">Features, one per line<textarea className="textarea" name="features" defaultValue={plan.features} disabled={!canWrite} /></label>
              <label className="flex items-center gap-2"><input type="checkbox" name="highlighted" defaultChecked={plan.highlighted} disabled={!canWrite} /> Highlighted</label>
              {canWrite ? <SubmitButton>Save plan</SubmitButton> : null}
            </StatefulForm>
            {canWrite ? (
              <form action={deletePlanAction} className="mt-2">
                <input type="hidden" name="id" value={plan.id} />
                <ConfirmSubmit label="Delete plan" message="Delete this plan?" />
              </form>
            ) : null}
          </div>
        ))}
      </div>
      {canWrite ? (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl">New plan</h2>
          <StatefulForm action={savePlanAction} className="card grid gap-3">
            <label className="label">Name<input className="input" name="name" required /></label>
            <label className="label">Key<input className="input" name="key" required /></label>
            <label className="label">Monthly price<input className="input" name="price" required /></label>
            <label className="label">Sort<input className="input" name="sortOrder" type="number" defaultValue={plans.length} /></label>
            <label className="label">Description<textarea className="textarea" name="description" required /></label>
            <label className="label">Features<textarea className="textarea" name="features" required /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="highlighted" /> Highlighted</label>
            <SubmitButton>Create plan</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
