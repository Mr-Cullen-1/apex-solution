import Link from "next/link";
import { Container } from "@/components/ui/container";
import { resourcePath } from "@/content/resources/index";
import type { PublishedResource } from "@/types/resource";

/** Service-page section linking to the guides that list this service as related. */
export function RelatedGuides({ articles }: { articles: readonly PublishedResource[] }) {
  if (!articles.length) return null;
  return (
    <section className="bg-page-bg section-y-bottom" aria-labelledby="related-guides-heading">
      <Container>
        <div className="rounded-panel border border-steel bg-surface p-7 sm:p-10">
          <p className="eyebrow">Helpful guides</p>
          <h2 id="related-guides-heading" className="mt-3 text-2xl font-semibold tracking-tight text-navy">Read before you book</h2>
          <ul className="mt-6 grid gap-x-10 gap-y-3 md:grid-cols-2">
            {articles.map((article) => (
              <li key={article.id}><Link href={resourcePath(article.slug)} className="inline-block py-1 font-medium text-brand-primary underline underline-offset-4">{article.title}</Link></li>
            ))}
          </ul>
          <Link href="/blog" className="mt-6 inline-flex min-h-11 items-center text-sm font-semibold text-navy underline underline-offset-4">Browse all guides</Link>
        </div>
      </Container>
    </section>
  );
}
