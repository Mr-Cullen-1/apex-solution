import type { Metadata } from "next";
import Link from "next/link";
import { AdminPageHeader } from "@/components/admin/ui/page-header";
import { Badge } from "@/components/admin/ui/badge";
import { EmptyState } from "@/components/admin/ui/empty-state";
import { getBlogAdminView } from "@/features/admin/blog/repository";

export const metadata: Metadata = { title: "Blog" };
export const dynamic = "force-dynamic";
export const revalidate = 0;

const ORIGIN_LABEL = { "built-in": "Built-in", edited: "Edited", custom: "Custom" } as const;

// ADMIN or SUPER_ADMIN, the same tier as Requests and Campaign Links. The dashboard
// layout already calls requireAdmin(); every mutation re-checks in its own action.
export default async function AdminBlogPage() {
  const { items, rejected, databaseAvailable } = await getBlogAdminView();

  return (
    <div className="flex flex-col gap-6">
      <AdminPageHeader
        eyebrow="Content"
        title="Blog"
        description="Edit the guides shown on the site, or write a new one. Changes to published articles appear on the site as soon as you save."
        actions={databaseAvailable ? <Link href="/admin/blog/new" className="inline-flex min-h-10 items-center rounded-control bg-brand-primary px-5 text-sm font-semibold text-white hover:bg-navy">New article</Link> : undefined}
      />

      {!databaseAvailable && (
        <p role="alert" className="rounded-control border-l-2 border-copper bg-surface px-4 py-3 text-sm font-semibold text-navy">
          Editing is unavailable: the article database could not be reached (or its migration has not been applied). The site is still showing the built-in articles below.
        </p>
      )}
      {rejected.length > 0 && (
        <div role="alert" className="rounded-control border-l-2 border-copper bg-surface px-4 py-3 text-sm text-navy">
          <p className="font-semibold">{rejected.length} saved {rejected.length === 1 ? "article is" : "articles are"} not shown on the site because {rejected.length === 1 ? "it" : "they"} no longer meet the publication rules:</p>
          <ul className="mt-1.5 list-disc pl-5">{rejected.map((item) => <li key={item.slug}><span className="font-semibold">{item.slug}</span>: {item.message}</li>)}</ul>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState title="No articles yet" description="Create the first article." />
      ) : (
        <div className="overflow-x-auto rounded-panel border border-steel bg-surface">
          <table className="w-full min-w-[40rem] text-left text-sm">
            <caption className="sr-only">Blog articles</caption>
            <thead>
              <tr className="border-b border-steel text-xs font-bold uppercase tracking-[0.06em] text-slate">
                <th scope="col" className="px-4 py-3">Article</th>
                <th scope="col" className="px-4 py-3">Category</th>
                <th scope="col" className="px-4 py-3">Status</th>
                <th scope="col" className="px-4 py-3">Date</th>
                <th scope="col" className="px-4 py-3">Source</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.slug} className="border-b border-steel last:border-0">
                  <td className="px-4 py-3">
                    <Link href={`/admin/blog/${item.slug}`} className="font-semibold text-brand-primary hover:underline">{item.title}</Link>
                    <p className="mt-0.5 text-xs text-slate">/blog/{item.slug}</p>
                  </td>
                  <td className="px-4 py-3 text-navy">{item.categoryName}</td>
                  <td className="px-4 py-3">
                    {item.live ? <Badge tone="success">Live</Badge> : item.scheduled ? <Badge tone="info">Scheduled</Badge> : <Badge tone="neutral">Draft</Badge>}
                  </td>
                  <td className="px-4 py-3 text-navy">{item.publishedAt ?? "—"}</td>
                  <td className="px-4 py-3"><Badge tone={item.origin === "built-in" ? "neutral" : "accent"}>{ORIGIN_LABEL[item.origin]}</Badge></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
