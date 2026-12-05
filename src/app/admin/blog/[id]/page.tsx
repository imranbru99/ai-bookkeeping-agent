import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteBlogAction, saveBlogAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Edit post" };

export default async function EditBlogPage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const { id } = await params;
  const post = await prisma.blogPost.findUnique({ where: { id } });
  if (!post) notFound();
  const canWrite = actor.permissions.includes("blog.write");
  return (
    <div>
      <PageHeader title={post.title} />
      {canWrite ? (
        <>
          <StatefulForm action={saveBlogAction} className="card grid gap-3">
            <input type="hidden" name="id" value={post.id} />
            <label className="label">Title<input className="input" name="title" defaultValue={post.title} required /></label>
            <label className="label">Slug<input className="input" name="slug" defaultValue={post.slug} required /></label>
            <label className="label">Excerpt<textarea className="textarea" name="excerpt" defaultValue={post.excerpt} required /></label>
            <label className="label">Content<textarea className="textarea" name="content" defaultValue={post.content} required /></label>
            <label className="flex items-center gap-2"><input type="checkbox" name="published" defaultChecked={post.published} /> Published</label>
            <SubmitButton>Save post</SubmitButton>
          </StatefulForm>
          <form action={deleteBlogAction} className="mt-4">
            <input type="hidden" name="id" value={post.id} />
            <ConfirmSubmit label="Delete post" message="Delete this post?" />
          </form>
        </>
      ) : <p>{post.excerpt}</p>}
    </div>
  );
}
