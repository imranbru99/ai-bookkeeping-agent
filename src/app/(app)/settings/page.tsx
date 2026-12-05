import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { changePasswordAction, updateProfileAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const user = await requireUser();
  requirePermission(user, "profile.write");
  const plans = await prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="grid max-w-3xl gap-6">
      <PageHeader title="Settings" description="Your profile and password. Plan choice is stored on the account and is not billed." />
      <section>
        <h2 className="mb-3 text-2xl">Profile</h2>
        <StatefulForm action={updateProfileAction} className="card grid gap-4">
          <p className="text-sm text-muted">Email {user.email} · role {user.role}</p>
          <label className="label">Name<input className="input" name="name" defaultValue={user.name} required /></label>
          <label className="label">Business name<input className="input" name="businessName" defaultValue={user.businessName} /></label>
          <label className="label">Plan
            <select className="select" name="planKey" defaultValue={user.planKey}>
              {plans.map((plan) => <option key={plan.id} value={plan.key}>{plan.name}</option>)}
            </select>
          </label>
          <SubmitButton>Save profile</SubmitButton>
        </StatefulForm>
      </section>
      <section>
        <h2 className="mb-3 text-2xl">Password</h2>
        <StatefulForm action={changePasswordAction} className="card grid gap-4">
          <label className="label">Current password<input className="input" type="password" name="currentPassword" autoComplete="current-password" required /></label>
          <label className="label">New password<input className="input" type="password" name="nextPassword" autoComplete="new-password" required /></label>
          <label className="label">Confirm new password<input className="input" type="password" name="confirmPassword" autoComplete="new-password" required /></label>
          <SubmitButton>Change password</SubmitButton>
        </StatefulForm>
      </section>
    </div>
  );
}
