import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { formatDate } from "@/lib/format";
import { JsonLd } from "@/components/json-ld";
import { siteUrl } from "@/lib/site";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({ where: { slug } });
  if (!post || !post.published) return { title: "Post" };
  return { title: post.title, description: post.excerpt };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await prisma.blogPost.findUnique({ where: { slug } });
  if (!post || !post.published) notFound();
  const blocks = post.content.split(/\n\n+/);
  return (
    <article className="mx-auto max-w-3xl px-4 py-14">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BlogPosting",
          headline: post.title,
          datePublished: post.publishedAt.toISOString(),
          dateModified: post.updatedAt.toISOString(),
          description: post.excerpt,
          mainEntityOfPage: `${siteUrl().origin}/blog/${post.slug}`,
          author: { "@type": "Organization", name: "BooksAgent" },
        }}
      />
      <p className="text-sm text-muted">{formatDate(post.publishedAt)}</p>
      <h1 className="mt-2 text-4xl">{post.title}</h1>
      <p className="mt-4 text-lg text-muted">{post.excerpt}</p>
      <div className="mt-8 space-y-4 text-lg">
        {blocks.map((block, index) =>
          block.startsWith("## ") ? (
            <h2 key={index} className="pt-2 text-2xl">{block.slice(3)}</h2>
          ) : (
            <p key={index}>{block}</p>
          ),
        )}
      </div>
    </article>
  );
}
