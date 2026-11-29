"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/features/admin/auth/require-admin";
import { buildBlogPost, buildImageLibrary } from "./build-post";
import { deleteBlogPost, getBlogPostForEdit, saveBlogPost } from "./repository";
import type { DeleteBlogPostResult, SaveBlogPostResult } from "./types";

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Public pages that show articles. Admin edits must be visible immediately, not
 * after the next scheduled refresh. */
function revalidatePublicBlog(slug: string, categories: readonly string[]) {
  revalidatePath("/blog");
  revalidatePath(`/blog/${slug}`);
  for (const category of new Set(categories)) revalidatePath(`/blog/category/${category}`);
  revalidatePath("/");
  revalidatePath("/sitemap.xml");
  revalidatePath("/services/[category]", "page");
  revalidatePath("/services/[category]/[service]", "page");
  revalidatePath("/admin/blog");
}

/** `existingSlug` is set when editing; null for "New article". Authorization
 * (ADMIN or SUPER_ADMIN), validation and the publication rules all run here. */
export async function saveBlogPostAction(existingSlug: string | null, input: unknown): Promise<SaveBlogPostResult> {
  if (existingSlug !== null && !SLUG_PATTERN.test(existingSlug)) return { ok: false, errors: { form: "Article not found." } };
  const admin = await requireAdmin();

  const { article: base, entries, databaseAvailable } = await getBlogPostForEdit(existingSlug ?? "");
  if (!databaseAvailable) return { ok: false, errors: { form: "The article database is not reachable right now, so changes cannot be saved. Nothing was changed." } };
  if (existingSlug !== null && !base) return { ok: false, errors: { form: "Article not found." } };

  const built = buildBlogPost(input, { existing: entries, base, images: buildImageLibrary(entries), today: new Date().toISOString().slice(0, 10) });
  if (!built.ok) return { ok: false, errors: built.errors as Record<string, string> };

  const saved = await saveBlogPost(admin.userId, built.article, existingSlug === null);
  if (!saved.ok) return { ok: false, errors: { [saved.conflict ? "slug" : "form"]: saved.message } };

  revalidatePublicBlog(built.article.slug, [built.article.category, ...(base ? [base.category] : [])]);
  return { ok: true, slug: built.article.slug };
}

/** Deletes the database record. For a built-in article that restores the built-in
 * version; for a custom article it removes it. */
export async function deleteBlogPostAction(slug: string): Promise<DeleteBlogPostResult> {
  if (!SLUG_PATTERN.test(slug)) return { ok: false, message: "Article not found." };
  const admin = await requireAdmin();
  const { article } = await getBlogPostForEdit(slug);
  const result = await deleteBlogPost(admin.userId, slug);
  if (!result.ok) return result;
  revalidatePublicBlog(slug, article ? [article.category] : []);
  return { ok: true };
}
