import "server-only";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { resources as builtInResources } from "./articles";
import { getPublishedResources, validateResources } from "./index";
import { resourceCategories } from "./categories";
import { mergeResources, rowToResource, type BlogPostRow, type RejectedPost, type ResourceOrigin } from "./blog-record";
import type { PublishedResource, Resource } from "@/types/resource";

// The blog is built-in articles (code) overlaid with admin posts (database).
// Everything the public site shows goes through here. A missing, unconfigured or
// failing database means "built-in articles only" -- the blog never goes down
// because the editor's storage did.

export type ResourceStore = {
  entries: readonly Resource[];
  origin: ReadonlyMap<string, ResourceOrigin>;
  rejected: readonly RejectedPost[];
  databaseAvailable: boolean;
};

async function readRows(): Promise<BlogPostRow[] | null> {
  if (!isSupabaseConfigured()) return null;
  try {
    const { data, error } = await getSupabaseServerClient()
      .from("blog_posts").select("slug, status, published_at, category, data")
      .abortSignal(AbortSignal.timeout(4_000));
    if (error) { console.error("[blog_posts_read_failed]", error.code); return null; }
    return (data ?? []) as BlogPostRow[];
  } catch {
    console.error("[blog_posts_read_failed]", "unreachable");
    return null;
  }
}

export async function loadResourceStore(): Promise<ResourceStore> {
  const rows = await readRows();
  if (!rows) return { entries: builtInResources, origin: new Map(builtInResources.map((entry) => [entry.slug, "built-in" as const])), rejected: [], databaseAvailable: false };
  const merged = mergeResources(builtInResources, rows.map(rowToResource), validateResources);
  for (const post of merged.rejected) console.error("[blog_post_rejected]", post.slug);
  return { ...merged, databaseAvailable: true };
}

export async function listPublishedResources(): Promise<PublishedResource[]> {
  return getPublishedResources((await loadResourceStore()).entries);
}

export async function findPublishedResource(slug: string): Promise<{ article: PublishedResource | undefined; all: PublishedResource[] }> {
  const all = await listPublishedResources();
  return { article: all.find((entry) => entry.slug === slug), all };
}

export function relatedPublished(article: Resource, published: readonly PublishedResource[]): PublishedResource[] {
  return published.filter((entry) => entry.slug !== article.slug && article.relatedArticles.includes(entry.slug));
}

/** Published guides that list any of `servicePaths` among their related services. */
export function guidesForService(servicePaths: readonly string[], published: readonly PublishedResource[], limit = 3): PublishedResource[] {
  return published.filter((entry) => entry.relatedServices.some((path) => servicePaths.includes(path))).slice(0, limit);
}

/** Homepage picks: newest first, at most one per category, residential topics
 * before commercial ones when dates tie (category order in categories.ts). A
 * newly published post therefore appears on the homepage with no extra step. */
export function homepageGuides(published: readonly PublishedResource[], limit = 3): PublishedResource[] {
  const rank = (article: PublishedResource) => resourceCategories.findIndex((category) => category.id === article.category);
  const sorted = [...published].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || rank(a) - rank(b) || a.slug.localeCompare(b.slug));
  const seen = new Set<string>();
  const picks: PublishedResource[] = [];
  for (const article of sorted) {
    if (seen.has(article.category)) continue;
    seen.add(article.category); picks.push(article);
    if (picks.length === limit) break;
  }
  return picks;
}
