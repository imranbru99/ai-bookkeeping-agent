import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getClient } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { updateClientAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Edit client" };

export default async function EditClientPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  requirePermission(user, "clients.write");
  const { id } = await params;
  try {
    const client = await getClient(user, id, "own");
    return (
      <div className="max-w-xl">
        <PageHeader title={`Edit ${client.name}`} />
        <StatefulForm action={updateClientAction} className="card grid gap-4">
          <input type="hidden" name="id" value={client.id} />
          <input type="hidden" name="scope" value="own" />
          <label className="label">Name<input className="input" name="name" defaultValue={client.name} required /></label>
          <label className="label">Email<input className="input" name="email" type="email" defaultValue={client.email} required /></label>
          <label className="label">Company<input className="input" name="company" defaultValue={client.company} /></label>
          <label className="label">Address<textarea className="textarea" name="address" defaultValue={client.address} /></label>
          <SubmitButton>Save changes</SubmitButton>
        </StatefulForm>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
