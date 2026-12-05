import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { createOwnClientAction } from "@/server/book-actions";
import { requirePermission, requireUser } from "@/lib/guards";

export const metadata: Metadata = { title: "New client" };

export default async function NewClientPage() {
  const user = await requireUser();
  requirePermission(user, "clients.write");
  return (
    <div className="max-w-xl">
      <PageHeader title="New client" description="The client email is where you would send the invoice. This app stores it and does not send mail." />
      <StatefulForm action={createOwnClientAction} className="card grid gap-4">
        <label className="label">Name<input className="input" name="name" required /></label>
        <label className="label">Email<input className="input" name="email" type="email" required /></label>
        <label className="label">Company<input className="input" name="company" /></label>
        <label className="label">Address<textarea className="textarea" name="address" /></label>
        <SubmitButton>Save client</SubmitButton>
      </StatefulForm>
    </div>
  );
}
