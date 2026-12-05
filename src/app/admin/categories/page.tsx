import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader, QueryBanner } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteCategoryAction, saveCategoryAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Categories" };

export default async function CategoriesPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const query = await searchParams;
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { expenses: true } } } });
  const canWrite = actor.permissions.includes("catalog.write");
  return (
    <div>
      <PageHeader title="Categories" description="Keywords are comma-separated and matched inside the vendor name. The longest keyword wins. Uncategorized is the queue trigger." />
      <QueryBanner error={query.error} />
      <div className="grid gap-4">
        {categories.map((category) => (
          <div key={category.id}>
            <StatefulForm action={saveCategoryAction} className="card grid gap-3">
              <input type="hidden" name="id" value={category.id} />
              <p className="text-sm text-muted">{category._count.expenses} expenses</p>
              <label className="label">Name<input className="input" name="name" defaultValue={category.name} disabled={!canWrite} /></label>
              <label className="label">Keywords<input className="input" name="keywords" defaultValue={category.keywords} disabled={!canWrite} /></label>
              {canWrite ? <SubmitButton>Save</SubmitButton> : null}
            </StatefulForm>
            {canWrite ? (
              <form action={deleteCategoryAction} className="mt-2">
                <input type="hidden" name="id" value={category.id} />
                <ConfirmSubmit label="Delete" message="Delete this category?" />
              </form>
            ) : null}
          </div>
        ))}
      </div>
      {canWrite ? (
        <section className="mt-8 max-w-xl">
          <h2 className="mb-3 text-2xl">New category</h2>
          <StatefulForm action={saveCategoryAction} className="card grid gap-3">
            <label className="label">Name<input className="input" name="name" required /></label>
            <label className="label">Keywords<input className="input" name="keywords" /></label>
            <SubmitButton>Create category</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
