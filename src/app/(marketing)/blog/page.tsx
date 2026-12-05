import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";

export const metadata: Metadata = {
  title: "Blog",
  description: "Notes on cash basis profit and duplicate invoices from the BooksAgent ledger.",
};

export default async function BlogPage() {
  const posts = await prisma.blogPost.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" } });
  return (
    <div className="mx-auto max-w-3xl px-4 py-14">
      <h1 className="text-4xl">Ledger notes</h1>
      <p className="mt-3 text-muted">Practical writing about the reports and checks inside BooksAgent.</p>
      <div className="mt-8 space-y-6">
        {posts.map((post) => (
          <article key={post.id} className="card">
            <p className="text-sm text-muted">{formatDate(post.publishedAt)}</p>
            <h2 className="mt-1 text-2xl"><Link href={`/blog/${post.slug}`}>{post.title}</Link></h2>
            <p className="mt-2 text-muted">{post.excerpt}</p>
          </article>
        ))}
        {posts.length === 0 ? <p>No published posts yet.</p> : null}
      </div>
    </div>
  );
}
