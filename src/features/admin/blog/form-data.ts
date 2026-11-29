import { primaryServices } from "@/content/services";
import { resourceCategories } from "@/content/resources/categories";
import { canEditBody, serializeBlocks } from "@/features/blog/markdown";
import { buildImageLibrary, type BlogFormInput } from "./build-post";
import type { Resource } from "@/types/resource";

export type BlogFormOptionsData = {
  categories: { id: string; name: string }[];
  services: { href: string; label: string }[];
  articles: { slug: string; title: string }[];
  images: { src: string; label: string }[];
};

export function blogFormOptions(entries: readonly Resource[]): BlogFormOptionsData {
  return {
    categories: resourceCategories.map((category) => ({ id: category.id, name: category.name })),
    services: primaryServices.flatMap((category) => [{ href: category.href, label: category.name }, ...category.children.map((service) => ({ href: service.href, label: `${category.name}: ${service.name}` }))]),
    articles: entries.map((entry) => ({ slug: entry.slug, title: entry.title || entry.slug })).sort((a, b) => a.title.localeCompare(b.title)),
    images: [...buildImageLibrary(entries).values()].map((image) => ({ src: image.src, label: image.src.split("/").pop() ?? image.src })).sort((a, b) => a.label.localeCompare(b.label)),
  };
}

export function blogFormInitial(article: Resource | undefined, today: string): { values: BlogFormInput; bodyLocked: boolean } {
  if (!article) {
    return { bodyLocked: false, values: { slug: "", isNew: true, title: "", excerpt: "", categoryId: "", status: "draft", publishedAt: "", seoTitle: "", metaDescription: "", primaryKeyword: "", secondaryKeywords: "", tags: "", featuredImageSrc: "", featuredImageAlt: "", featuredImageCaption: "", relatedServices: [], relatedArticles: [], body: "" } };
  }
  const bodyLocked = !canEditBody(article.content);
  return {
    bodyLocked,
    values: {
      slug: article.slug, isNew: false, title: article.title, excerpt: article.excerpt, categoryId: article.category, status: article.status,
      publishedAt: article.publishedAt ?? (article.status === "published" ? today : ""),
      seoTitle: article.seoTitle, metaDescription: article.metaDescription, primaryKeyword: article.primaryKeyword,
      secondaryKeywords: article.secondaryKeywords.join(", "), tags: article.tags.join(", "),
      featuredImageSrc: article.featuredImage?.src ?? "", featuredImageAlt: article.featuredImageAlt, featuredImageCaption: article.featuredImageCaption ?? "",
      relatedServices: [...article.relatedServices], relatedArticles: [...article.relatedArticles],
      body: bodyLocked ? "" : serializeBlocks(article.content),
    },
  };
}
