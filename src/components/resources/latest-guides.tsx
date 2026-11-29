import Link from "next/link";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { ResourceCard } from "./resource-card";
import type { PublishedResource } from "@/types/resource";

/** Homepage section: a few published guides and a path to the full blog. Renders
 * nothing when there is nothing published, so it never shows an empty shell. */
export function LatestGuides({ articles }: { articles: readonly PublishedResource[] }) {
  if (!articles.length) return null;
  return (
    <section className="section-y bg-page-bg" aria-labelledby="latest-guides-heading">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <SectionHeading id="latest-guides-heading" eyebrow="Guides & advice" title="Practical help before you call." description="Plain-language checks for common appliance and heating problems, and how to tell when it is time to request service." />
          <Link href="/blog" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-primary underline underline-offset-4">All guides and articles</Link>
        </div>
        <div className="mt-12 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => <ResourceCard key={article.id} article={article} />)}
        </div>
      </Container>
    </section>
  );
}
