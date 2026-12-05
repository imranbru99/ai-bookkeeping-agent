import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { siteUrl } from "@/lib/site";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl().origin;
  const staticRoutes = ["", "/about", "/features", "/pricing", "/blog", "/contact", "/privacy", "/terms", "/login", "/register"].map(
    (path) => ({ url: `${base}${path || "/"}`, lastModified: new Date() }),
  );
  try {
    const posts = await prisma.blogPost.findMany({ where: { published: true }, select: { slug: true, updatedAt: true } });
    return [
      ...staticRoutes,
      ...posts.map((post) => ({ url: `${base}/blog/${post.slug}`, lastModified: post.updatedAt })),
    ];
  } catch {
    return staticRoutes;
  }
}
