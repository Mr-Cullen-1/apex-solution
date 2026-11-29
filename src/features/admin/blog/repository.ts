import "server-only";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { loadResourceStore } from "@/content/resources/store";
import { resourceToData } from "@/content/resources/blog-record";
import { isPublishedResource } from "@/content/resources/index";
import type { Resource } from "@/types/resource";
import type { AdminBlogListItem, AdminBlogRejected } from "./types";

const SAVE_FAILED = "The article could not be saved right now. Please try again.";

export async function getBlogAdminView(): Promise<{ items: AdminBlogListItem[]; rejected: AdminBlogRejected[]; databaseAvailable: boolean }> {
  const store = await loadResourceStore();
  const now = Date.now();
  const items = store.entries.map((entry): AdminBlogListItem => ({
    slug: entry.slug, title: entry.title || entry.slug, categoryName: entry.categoryLabel || entry.category,
    status: entry.status, live: isPublishedResource(entry, now),
    scheduled: entry.status === "published" && !isPublishedResource(entry, now),
    publishedAt: entry.publishedAt, origin: store.origin.get(entry.slug) ?? "built-in",
  })).sort((a, b) => (b.publishedAt ?? "9999").localeCompare(a.publishedAt ?? "9999") || a.slug.localeCompare(b.slug));
  return { items, rejected: [...store.rejected], databaseAvailable: store.databaseAvailable };
}

export async function getBlogPostForEdit(slug: string): Promise<{ article: Resource | undefined; entries: readonly Resource[]; origin: string; databaseAvailable: boolean }> {
  const store = await loadResourceStore();
  return { article: store.entries.find((entry) => entry.slug === slug), entries: store.entries, origin: store.origin.get(slug) ?? "built-in", databaseAvailable: store.databaseAvailable };
}

/** Writes through the admin-checked RPC; the acting admin id is re-verified in SQL. */
export async function saveBlogPost(adminUserId: string, article: Resource, createOnly: boolean): Promise<{ ok: true } | { ok: false; message: string; conflict?: boolean }> {
  if (!isSupabaseConfigured()) return { ok: false, message: SAVE_FAILED };
  try {
    const { error } = await getSupabaseServerClient().rpc("admin_save_blog_post", {
      p_admin_user_id: adminUserId, p_slug: article.slug, p_status: article.status, p_published_at: article.publishedAt,
      p_category: article.category, p_data: resourceToData(article), p_create_only: createOnly,
    }).abortSignal(AbortSignal.timeout(8_000));
    if (error) {
      if (error.code === "23505") return { ok: false, message: "An article with this address already exists.", conflict: true };
      console.error("[admin_blog_save_failed]", error.code);
      return { ok: false, message: SAVE_FAILED };
    }
    return { ok: true };
  } catch {
    console.error("[admin_blog_save_failed]", "unreachable");
    return { ok: false, message: SAVE_FAILED };
  }
}

export async function deleteBlogPost(adminUserId: string, slug: string): Promise<{ ok: true; deleted: boolean } | { ok: false; message: string }> {
  if (!isSupabaseConfigured()) return { ok: false, message: SAVE_FAILED };
  try {
    const { data, error } = await getSupabaseServerClient().rpc("admin_delete_blog_post", { p_admin_user_id: adminUserId, p_slug: slug }).abortSignal(AbortSignal.timeout(8_000));
    if (error) { console.error("[admin_blog_delete_failed]", error.code); return { ok: false, message: SAVE_FAILED }; }
    return { ok: true, deleted: data === true };
  } catch {
    console.error("[admin_blog_delete_failed]", "unreachable");
    return { ok: false, message: SAVE_FAILED };
  }
}
