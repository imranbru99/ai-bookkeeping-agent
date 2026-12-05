import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteTestimonialAction, saveTestimonialAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Testimonials" };

export default async function TestimonialsPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const rows = await prisma.testimonial.findMany({ orderBy: { sortOrder: "asc" } });
  const canWrite = actor.permissions.includes("catalog.write");
  return (
    <div>
      <PageHeader title="Testimonials" description="Published quotes appear on the home page." />
      <div className="grid gap-4">
        {rows.map((row) => (
          <div key={row.id}>
            <StatefulForm action={saveTestimonialAction} className="card grid gap-3">
              <input type="hidden" name="id" value={row.id} />
              <label className="label">Quote<textarea className="textarea" name="quote" defaultValue={row.quote} disabled={!canWrite} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="label">Author<input className="input" name="author" defaultValue={row.author} disabled={!canWrite} /></label>
                <label className="label">Role<input className="input" name="role" defaultValue={row.role} disabled={!canWrite} /></label>
                <label className="label">Company<input className="input" name="company" defaultValue={row.company} disabled={!canWrite} /></label>
                <label className="label">Sort<input className="input" name="sortOrder" type="number" defaultValue={row.sortOrder} disabled={!canWrite} /></label>
              </div>
              <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked={row.published} disabled={!canWrite} /> Published</label>
              {canWrite ? <SubmitButton>Save</SubmitButton> : null}
            </StatefulForm>
            {canWrite ? (
              <form action={deleteTestimonialAction} className="mt-2">
                <input type="hidden" name="id" value={row.id} />
                <ConfirmSubmit label="Delete" message="Delete this testimonial?" />
              </form>
            ) : null}
          </div>
        ))}
      </div>
      {canWrite ? (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl">New testimonial</h2>
          <StatefulForm action={saveTestimonialAction} className="card grid gap-3">
            <label className="label">Quote<textarea className="textarea" name="quote" required /></label>
            <label className="label">Author<input className="input" name="author" required /></label>
            <label className="label">Role<input className="input" name="role" required /></label>
            <label className="label">Company<input className="input" name="company" required /></label>
            <label className="label">Sort<input className="input" name="sortOrder" type="number" defaultValue={rows.length} /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked /> Published</label>
            <SubmitButton>Create</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
