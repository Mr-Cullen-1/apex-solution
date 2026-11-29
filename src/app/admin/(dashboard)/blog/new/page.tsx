import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { BlogPostForm } from "@/components/admin/blog/blog-post-form";
import { getBlogAdminView, getBlogPostForEdit } from "@/features/admin/blog/repository";
import { blogFormInitial, blogFormOptions } from "@/features/admin/blog/form-data";

export const metadata: Metadata = { title: "New article" };
export const dynamic = "force-dynamic";
export const revalidate = 0;

export default async function AdminNewBlogPostPage() {
  const { databaseAvailable } = await getBlogAdminView();
  if (!databaseAvailable) redirect("/admin/blog");
  const { entries } = await getBlogPostForEdit("");
  const { values, bodyLocked } = blogFormInitial(undefined, new Date().toISOString().slice(0, 10));

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader eyebrow="Blog" title="New article" description="Save it as a draft first. Nothing is shown on the site until you set the status to Published." />
      <BlogPostForm existingSlug={null} initial={values} options={blogFormOptions(entries)} bodyLocked={bodyLocked} origin={null} />
    </div>
  );
}
