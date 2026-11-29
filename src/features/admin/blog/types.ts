import type { ResourceOrigin } from "@/content/resources/blog-record";

export type AdminBlogListItem = {
  slug: string;
  title: string;
  categoryName: string;
  status: "draft" | "published";
  /** True when the article is published and its date has arrived. */
  live: boolean;
  scheduled: boolean;
  publishedAt: string | null;
  origin: ResourceOrigin;
};
export type AdminBlogRejected = { slug: string; message: string };

export type SaveBlogPostResult =
  | { ok: true; slug: string }
  | { ok: false; errors: Record<string, string> };
export type DeleteBlogPostResult = { ok: true } | { ok: false; message: string };
