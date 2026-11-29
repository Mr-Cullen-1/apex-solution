// Turns what the admin editor submits into a validated article. Pure (no database,
// no network): the server action and the tests share it. The browser is never
// trusted -- every field is re-checked, the body is parsed from text here, and the
// result must pass the same publication rules the public site enforces at build
// time (validateResources) before anything is stored.
import { completedServicePaths } from "@/content/services";
import { articlePath } from "@/content/resources/blog-record";
import { resourceAuthor } from "@/content/resources/author";
import { getResourceCategory } from "@/content/resources/categories";
import { validateResources } from "@/content/resources/index";
import { siteUrl } from "@/content/site-url";
import { canEditBody, MarkdownError, parseMarkdown, type ImageLibrary } from "@/features/blog/markdown";
import type { Resource, ResourceBlock, ResourceImage, ResourceInline } from "@/types/resource";

export type BlogFormInput = {
  slug: string; isNew: boolean;
  title: string; excerpt: string; categoryId: string; status: string; publishedAt: string;
  seoTitle: string; metaDescription: string; primaryKeyword: string; secondaryKeywords: string; tags: string;
  featuredImageSrc: string; featuredImageAlt: string; featuredImageCaption: string;
  relatedServices: string[]; relatedArticles: string[];
  body: string;
};
export type BlogFormErrors = Partial<Record<keyof BlogFormInput | "form", string>>;
export type BuildResult = { ok: true; article: Resource } | { ok: false; errors: BlogFormErrors };

/** "category" would shadow the /blog/category/<id> routes; "new" the admin "New article" page. */
export const RESERVED_SLUGS = ["category", "new"];
export const LIMITS = { title: 120, excerpt: 300, seoTitle: 120, metaDescription: 200, keyword: 80, tag: 60, tags: 12, caption: 200, alt: 200, body: 60_000 } as const;

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const textList = (value: unknown) => (Array.isArray(value) ? value.filter((item): item is string => typeof item === "string").map((item) => item.trim()).filter(Boolean) : []);
const splitList = (value: string) => [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
// Date.parse first: toISOString() throws a RangeError on an impossible date such as 2026-13-45.
const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;

export function buildImageLibrary(entries: readonly Resource[]): Map<string, ResourceImage> {
  const library = new Map<string, ResourceImage>();
  for (const entry of entries) {
    if (entry.featuredImage) library.set(entry.featuredImage.src, entry.featuredImage);
    for (const block of entry.content) if (block.type === "image") library.set(block.image.src, block.image);
  }
  return library;
}

export function blocksPlainText(blocks: readonly ResourceBlock[]): string {
  const inline = (parts: readonly ResourceInline[]) => parts.map((part) => part.text).join("");
  return blocks.map((block) => {
    switch (block.type) {
      case "heading": return block.text;
      case "paragraph": case "quote": return inline(block.children);
      case "list": return block.items.map(inline).join(" ");
      case "table": return block.rows.flatMap((row) => row.cells.map((cell) => inline(cell.children))).join(" ");
      case "image": return block.alt;
      case "callout": return `${block.title} ${inline(block.children)}`;
      case "cta": return `${block.title} ${block.description}`;
    }
  }).join(" ");
}

export function readingMinutes(blocks: readonly ResourceBlock[]): number {
  const words = blocksPlainText(blocks).trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
}

export function buildBlogPost(raw: unknown, context: { existing: readonly Resource[]; base: Resource | undefined; images: ImageLibrary; today: string }): BuildResult {
  const input = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const errors: BlogFormErrors = {};
  const { base } = context;
  const isNew = !base;

  const slug = isNew ? text(input.slug).toLowerCase() : base.slug;
  if (isNew) {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length < 3 || slug.length > 100) errors.slug = "Use 3 to 100 lowercase letters, numbers and single hyphens, for example how-to-bleed-a-radiator.";
    else if (RESERVED_SLUGS.includes(slug)) errors.slug = `"${slug}" is reserved. Choose another address.`;
    else if (context.existing.some((entry) => entry.slug === slug)) errors.slug = "An article with this address already exists.";
  }

  const status = text(input.status);
  if (status !== "draft" && status !== "published") errors.status = "Choose draft or published.";
  const published = status === "published";

  const title = text(input.title);
  if (title.length < 3) errors.title = "Enter a title.";
  else if (title.length > LIMITS.title) errors.title = `Keep the title under ${LIMITS.title} characters.`;

  const excerpt = text(input.excerpt);
  if (excerpt.length > LIMITS.excerpt) errors.excerpt = `Keep the summary under ${LIMITS.excerpt} characters.`;
  else if (published && excerpt.length < 20) errors.excerpt = "Write a summary of at least 20 characters before publishing.";

  const categoryId = text(input.categoryId);
  const category = getResourceCategory(categoryId);
  if (!category) errors.categoryId = "Choose a category.";

  const publishedAt = text(input.publishedAt);
  if (publishedAt && !isDate(publishedAt)) errors.publishedAt = "Use a valid date.";
  else if (published && !publishedAt) errors.publishedAt = "Pick the publication date. A future date schedules the article.";

  const seoTitle = text(input.seoTitle);
  if (seoTitle.length > LIMITS.seoTitle) errors.seoTitle = `Keep the search title under ${LIMITS.seoTitle} characters.`;
  else if (published && seoTitle.length < 10) errors.seoTitle = "Write the search title before publishing.";

  const metaDescription = text(input.metaDescription);
  if (metaDescription.length > LIMITS.metaDescription) errors.metaDescription = `Keep the search description under ${LIMITS.metaDescription} characters.`;
  else if (published && metaDescription.length < 50) errors.metaDescription = "Write a search description of at least 50 characters before publishing.";

  const primaryKeyword = text(input.primaryKeyword);
  if (primaryKeyword.length > LIMITS.keyword) errors.primaryKeyword = `Keep the main keyword under ${LIMITS.keyword} characters.`;
  else if (published && !primaryKeyword) errors.primaryKeyword = "Enter the main keyword before publishing.";

  const secondaryKeywords = splitList(text(input.secondaryKeywords));
  const tags = splitList(text(input.tags));
  for (const [field, list] of [["secondaryKeywords", secondaryKeywords], ["tags", tags]] as const) {
    if (list.length > LIMITS.tags || list.some((item) => item.length > LIMITS.tag)) errors[field] = `Use at most ${LIMITS.tags} items of ${LIMITS.tag} characters, separated by commas.`;
  }

  const imageSrc = text(input.featuredImageSrc);
  const imageAlt = text(input.featuredImageAlt);
  const imageCaption = text(input.featuredImageCaption);
  const image = imageSrc ? context.images.get(imageSrc) ?? null : null;
  if (imageSrc && !image) errors.featuredImageSrc = "Choose an image from the library.";
  if (published && !imageSrc) errors.featuredImageSrc = "Choose a featured image before publishing.";
  if (imageSrc && (imageAlt.length < 5 || imageAlt.length > LIMITS.alt)) errors.featuredImageAlt = `Describe the image in 5 to ${LIMITS.alt} characters for people using screen readers.`;
  if (imageCaption.length > LIMITS.caption) errors.featuredImageCaption = `Keep the caption under ${LIMITS.caption} characters.`;

  const relatedServices = [...new Set(textList(input.relatedServices))];
  if (relatedServices.some((href) => !completedServicePaths.some((path) => path === href))) errors.relatedServices = "Choose services from the list.";
  const relatedArticles = [...new Set(textList(input.relatedArticles))].filter((related) => related !== slug);
  if (relatedArticles.some((related) => !context.existing.some((entry) => entry.slug === related))) errors.relatedArticles = "Choose articles from the list.";

  let content: ResourceBlock[] = base ? [...base.content] : [];
  const bodyLocked = !!base && !canEditBody(base.content);
  if (!bodyLocked) {
    const body = typeof input.body === "string" ? input.body : "";
    if (body.length > LIMITS.body) errors.body = `Keep the article under ${LIMITS.body.toLocaleString("en-US")} characters.`;
    else {
      try { content = parseMarkdown(body, context.images); }
      catch (error) { errors.body = error instanceof MarkdownError ? error.message : "The article text could not be read."; }
    }
  }

  if (Object.keys(errors).length || !category) return { ok: false, errors };

  const today = context.today;
  const article: Resource = {
    id: slug, slug, title, excerpt, category: category.id, categoryLabel: category.name,
    tags, featuredImage: image, featuredImageAlt: imageAlt,
    ...(imageCaption ? { featuredImageCaption: imageCaption } : {}),
    primaryKeyword, secondaryKeywords, seoTitle, metaDescription,
    canonicalUrl: new URL(articlePath(slug), siteUrl).toString(),
    author: base?.author ?? resourceAuthor,
    publishedAt: publishedAt || null,
    updatedAt: published && publishedAt && today > publishedAt ? today : null,
    readingTime: content.length ? readingMinutes(content) : null,
    status: published ? "published" : "draft",
    editorialNote: null,
    ...(base?.sourceDocument ? { sourceDocument: base.sourceDocument } : {}),
    content, faqs: base?.faqs ?? [], relatedArticles, relatedServices,
  };

  // The same rules the site applies when it builds and serves articles.
  try { validateResources([...context.existing.filter((entry) => entry.slug !== slug), article]); }
  catch (error) { return { ok: false, errors: { form: `This article does not meet the publication rules: ${error instanceof Error ? error.message : "unknown problem"}.` } }; }

  return { ok: true, article };
}
