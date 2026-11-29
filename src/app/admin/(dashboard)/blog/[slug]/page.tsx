import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { BlogPostForm } from "@/components/admin/blog/blog-post-form";
import { getBlogPostForEdit } from "@/features/admin/blog/repository";
import { blogFormInitial, blogFormOptions } from "@/features/admin/blog/form-data";

export const metadata: Metadata = { title: "Edit article" };
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminEditBlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) notFound();
  const { article, entries, origin, databaseAvailable } = await getBlogPostForEdit(slug);
  if (!article) notFound();
  const { values, bodyLocked } = blogFormInitial(article, new Date().toISOString().slice(0, 10));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        eyebrow={origin === "built-in" ? "Blog · built-in article" : origin === "edited" ? "Blog · built-in article, edited" : "Blog · custom article"}
        title={article.title || article.slug}
        description={origin === "built-in" ? "Saving creates an edited copy that replaces the built-in text on the site. You can restore the built-in version later." : undefined}
      />
      {!databaseAvailable && (
        <p role="alert" className="rounded-control border-l-2 border-copper bg-surface px-4 py-3 text-sm font-semibold text-navy">
          The article database could not be reached, so saving is disabled until it is available.
        </p>
      )}
      <BlogPostForm existingSlug={article.slug} initial={values} options={blogFormOptions(entries)} bodyLocked={bodyLocked} origin={origin as "built-in" | "edited" | "custom"} />
    </div>
  );
}
