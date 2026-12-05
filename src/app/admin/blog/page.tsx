import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDate } from "@/lib/format";
import { PageHeader, QueryBanner } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { saveBlogAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Blog" };

export default async function AdminBlogPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const query = await searchParams;
  const posts = await prisma.blogPost.findMany({ orderBy: { updatedAt: "desc" } });
  const canWrite = actor.permissions.includes("blog.write");
  return (
    <div>
      <PageHeader title="Blog" description="Published posts appear on the public blog. Separate paragraphs with a blank line. Start a line with ## for a heading." />
      <QueryBanner error={query.error} />
      <ul className="space-y-2">
        {posts.map((post) => (
          <li key={post.id} className="card flex items-center justify-between gap-3">
            <div>
              <Link className="font-semibold" href={`/admin/blog/${post.id}`}>{post.title}</Link>
              <p className="text-sm text-muted">{post.slug} · {formatDate(post.updatedAt)}</p>
            </div>
            <span className={`badge ${post.published ? "badge-paid" : "badge-draft"}`}>{post.published ? "Published" : "Draft"}</span>
          </li>
        ))}
      </ul>
      {canWrite ? (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl">New post</h2>
          <StatefulForm action={saveBlogAction} className="card grid gap-3">
            <label className="label">Title<input className="input" name="title" required /></label>
            <label className="label">Slug<input className="input" name="slug" placeholder="left blank to generate" /></label>
            <label className="label">Excerpt<textarea className="textarea" name="excerpt" required /></label>
            <label className="label">Content<textarea className="textarea" name="content" required /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked /> Published</label>
            <SubmitButton>Create post</SubmitButton>
          </StatefulForm>
        </section>
      ) : null}
    </div>
  );
}
