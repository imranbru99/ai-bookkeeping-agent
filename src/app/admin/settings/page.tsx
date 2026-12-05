import type { Metadata } from "next";
import { requirePermission, requireUser } from "@/lib/guards";
import { getSettingsMap } from "@/lib/settings";
import { bpsToPercentInput } from "@/lib/money";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { saveSettingsAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Workspace settings" };

export default async function AdminSettingsPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const settings = await getSettingsMap(["companyName", "supportEmail", "autoCategorizeEnabled", "duplicateDetectEnabled", "defaultTaxRateBps"]);
  const canWrite = actor.permissions.includes("settings.write");
  const tax = bpsToPercentInput(Number(settings.get("defaultTaxRateBps") || "0"));
  return (
    <div className="max-w-xl">
      <PageHeader title="Workspace settings" description="autoCategorizeEnabled and duplicateDetectEnabled control the job processors. Turning a flag off does not rewrite history until the next job runs." />
      <StatefulForm action={saveSettingsAction} className="card grid gap-3">
        <label className="label">Company name<input className="input" name="companyName" defaultValue={settings.get("companyName") || "BooksAgent"} disabled={!canWrite} /></label>
        <label className="label">Support email<input className="input" name="supportEmail" type="email" defaultValue={settings.get("supportEmail") || ""} disabled={!canWrite} /></label>
        <label className="label">Default tax percent<input className="input" name="defaultTax" defaultValue={tax} disabled={!canWrite} /></label>
        <label className="flex items-center gap-2"><input type="checkbox" name="autoCategorizeEnabled" defaultChecked={settings.get("autoCategorizeEnabled") === "true"} disabled={!canWrite} /> autoCategorizeEnabled</label>
        <label className="flex items-center gap-2"><input type="checkbox" name="duplicateDetectEnabled" defaultChecked={settings.get("duplicateDetectEnabled") === "true"} disabled={!canWrite} /> duplicateDetectEnabled</label>
        {canWrite ? <SubmitButton>Save settings</SubmitButton> : <p className="text-sm text-muted">You can view these flags. Saving is limited to settings.write.</p>}
      </StatefulForm>
    </div>
  );
}
