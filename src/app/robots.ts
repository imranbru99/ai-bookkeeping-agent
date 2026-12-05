import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl().origin;
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/dashboard", "/clients", "/invoices", "/expenses", "/reports", "/notifications", "/settings", "/admin", "/api/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
