import type { MetadataRoute } from "next";
import { siteUrl } from "@/content/site-url";

/** Vercel sets VERCEL_ENV to "production", "preview" or "development". Only the
 * production deployment may be crawled; staging and every other preview must never
 * be indexed (see also the X-Robots-Tag header in next.config.ts). Hosting outside
 * Vercel leaves VERCEL_ENV unset and behaves as before. */
export const isNonProductionDeployment = () => process.env.VERCEL_ENV === "preview";

export default function robots(): MetadataRoute.Robots {
  if (isNonProductionDeployment()) return { rules: { userAgent: "*", disallow: "/" } };
  // Defense in depth alongside each /admin page's own `robots: { index:
  // false, follow: false }` metadata (instruction #58) — Admin is an
  // operational area, never indexed and never linked from sitemap.ts.
  return { rules: { userAgent: "*", allow: "/", disallow: "/admin" }, sitemap: `${siteUrl}/sitemap.xml` };
}
