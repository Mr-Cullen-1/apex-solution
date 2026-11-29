import type { MetadataRoute } from "next";
import { completedServicePaths } from "@/content/services";
import { completedPublicPaths } from "@/content/routes";
import { siteUrl as baseUrl } from "@/content/site-url";
import { resourceSitemapEntries } from "@/lib/resource-seo";
import { loadResourceStore } from "@/content/resources/store";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { entries } = await loadResourceStore();
  // Omit lastModified until real editorial update dates are maintained.
  // A build timestamp is not evidence that every page's content changed.
  return [
    ...resourceSitemapEntries(entries),
    { url: baseUrl, changeFrequency: "weekly", priority: 1 },
    ...completedPublicPaths.map((path) => ({ url: new URL(path, baseUrl).toString(), changeFrequency: "monthly" as const, priority: 0.7 })),
    ...completedServicePaths.map((path) => ({
      url: new URL(path, baseUrl).toString(),
      changeFrequency: "monthly" as const,
      priority: path === "/services" ? 0.9 : 0.8,
    })),
  ];
}
