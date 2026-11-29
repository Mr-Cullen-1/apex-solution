// Conversion between an article (the shape the site renders) and a blog_posts row
// (supabase/migrations/20261129100000_blog_posts.sql). Pure and dependency-light so
// the admin and the tests share one definition. Nothing here trusts its input:
// rows are rebuilt field by field and the result still has to pass
// validateResources before it is saved or served.
import { siteUrl } from "@/content/site-url";
import { getResourceCategory } from "./categories";
import { resourceAuthor } from "./author";
import type { Resource, ResourceBlock, ResourceCategoryId, ResourceImage } from "@/types/resource";

export type BlogPostRow = { slug: string; status: string; published_at: string | null; category: string; data: unknown };
/** Everything that lives in `data`; slug, status, publish date and category are columns. */
export type BlogPostData = Pick<Resource, "title" | "excerpt" | "tags" | "featuredImage" | "featuredImageAlt" | "primaryKeyword" | "secondaryKeywords" | "seoTitle" | "metaDescription" | "author" | "updatedAt" | "readingTime" | "content" | "faqs" | "relatedArticles" | "relatedServices"> & { featuredImageCaption?: string; sourceDocument?: Resource["sourceDocument"] };

const str = (value: unknown) => (typeof value === "string" ? value : "");
const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : []);
const date = (value: unknown) => (typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null);

export function articlePath(slug: string) { return `/blog/${slug}`; }

export function rowToResource(row: BlogPostRow): Resource {
  const data = (row.data && typeof row.data === "object" ? row.data : {}) as Record<string, unknown>;
  const author = data.author && typeof data.author === "object" && typeof (data.author as { name?: unknown }).name === "string" ? data.author as Resource["author"] : resourceAuthor;
  const image = data.featuredImage && typeof data.featuredImage === "object" ? data.featuredImage as ResourceImage : null;
  return {
    id: row.slug, slug: row.slug,
    title: str(data.title), excerpt: str(data.excerpt),
    category: row.category as ResourceCategoryId, categoryLabel: getResourceCategory(row.category)?.name ?? "",
    tags: strings(data.tags),
    featuredImage: image, featuredImageAlt: str(data.featuredImageAlt),
    ...(str(data.featuredImageCaption) ? { featuredImageCaption: str(data.featuredImageCaption) } : {}),
    primaryKeyword: str(data.primaryKeyword), secondaryKeywords: strings(data.secondaryKeywords),
    seoTitle: str(data.seoTitle), metaDescription: str(data.metaDescription),
    canonicalUrl: new URL(articlePath(row.slug), siteUrl).toString(),
    author,
    publishedAt: date(row.published_at), updatedAt: date(data.updatedAt),
    readingTime: typeof data.readingTime === "number" ? data.readingTime : null,
    status: row.status === "published" ? "published" : "draft",
    editorialNote: null,
    ...(data.sourceDocument && typeof data.sourceDocument === "object" ? { sourceDocument: data.sourceDocument as Resource["sourceDocument"] } : {}),
    content: Array.isArray(data.content) ? data.content as ResourceBlock[] : [],
    faqs: Array.isArray(data.faqs) ? data.faqs as Resource["faqs"] : [],
    relatedArticles: strings(data.relatedArticles), relatedServices: strings(data.relatedServices),
  };
}

export function resourceToData(article: Resource): BlogPostData {
  return {
    title: article.title, excerpt: article.excerpt, tags: [...article.tags],
    featuredImage: article.featuredImage, featuredImageAlt: article.featuredImageAlt,
    ...(article.featuredImageCaption ? { featuredImageCaption: article.featuredImageCaption } : {}),
    primaryKeyword: article.primaryKeyword, secondaryKeywords: [...article.secondaryKeywords],
    seoTitle: article.seoTitle, metaDescription: article.metaDescription,
    author: article.author, updatedAt: article.updatedAt, readingTime: article.readingTime,
    ...(article.sourceDocument ? { sourceDocument: article.sourceDocument } : {}),
    content: article.content, faqs: article.faqs,
    relatedArticles: [...article.relatedArticles], relatedServices: [...article.relatedServices],
  };
}

export type ResourceOrigin = "built-in" | "edited" | "custom";
export type RejectedPost = { slug: string; message: string };

/** Overlay admin posts on the built-in articles. A post replaces the built-in one
 * with the same slug. Each post must pass `validate` together with everything
 * else; a failing post is rejected (and reported) instead of being served, and
 * the built-in version, if any, stays live. Repeats until stable so posts that
 * reference each other are accepted in any order. */
export function mergeResources(base: readonly Resource[], overrides: readonly Resource[], validate: (entries: readonly Resource[]) => void) {
  let pending = [...overrides];
  const accepted: Resource[] = [];
  let progress = true;
  let errors = new Map<string, string>();
  while (pending.length && progress) {
    progress = false;
    errors = new Map();
    const stillPending: Resource[] = [];
    for (const candidate of pending) {
      const entries = [...base.filter((entry) => entry.slug !== candidate.slug && !accepted.some((a) => a.slug === entry.slug)), ...accepted.filter((a) => a.slug !== candidate.slug), candidate];
      try { validate(entries); accepted.push(candidate); progress = true; }
      catch (error) { errors.set(candidate.slug, error instanceof Error ? error.message : "Invalid article."); stillPending.push(candidate); }
    }
    pending = stillPending;
    if (pending.length > 1 && !progress) {
      // Posts that only make sense together (they reference each other) fail one
      // by one; try the whole remaining set at once before giving up on them.
      const group = [...base.filter((entry) => !accepted.some((a) => a.slug === entry.slug) && !pending.some((p) => p.slug === entry.slug)), ...accepted, ...pending];
      try { validate(group); accepted.push(...pending); pending = []; progress = true; } catch { /* keep the per-post errors */ }
    }
  }
  const baseSlugs = new Set(base.map((entry) => entry.slug));
  const acceptedSlugs = new Set(accepted.map((entry) => entry.slug));
  const entries = [...base.filter((entry) => !acceptedSlugs.has(entry.slug)), ...accepted];
  const origin = new Map<string, ResourceOrigin>(entries.map((entry) => [entry.slug, acceptedSlugs.has(entry.slug) ? (baseSlugs.has(entry.slug) ? "edited" : "custom") : "built-in"]));
  const rejected: RejectedPost[] = pending.map((entry) => ({ slug: entry.slug, message: errors.get(entry.slug) ?? "Invalid article." }));
  return { entries, origin, rejected };
}
