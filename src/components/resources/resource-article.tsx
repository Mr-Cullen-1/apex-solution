import Link from "next/link";
import { Container } from "@/components/ui/container";
import { ArrowRightIcon, ChevronDownIcon, ClockIcon } from "@/components/ui/icons";
import { OrganizationStructuredData } from "@/components/public/organization-structured-data";
import { ResourceBreadcrumbs } from "./resource-navigation";
import { ResourceCTA } from "./resource-cta";
import { ResourceCard, ResourceDate } from "./resource-card";
import { ResourceAuthor } from "./resource-author";
import { ResourceImage } from "./resource-image";
import { ResourceContent, ResourceText } from "./resource-content";
import { ResourceToc } from "./resource-toc";
import { BlogHelpPrompt } from "./blog-help-prompt";
import { primaryServices } from "@/content/services";
import { getResourceCategory, resourceCategoryPath } from "@/content/resources/categories";
import { getRelatedServices, resourcePath } from "@/content/resources/index";
import { resourceStructuredData } from "@/lib/resource-seo";
import type { PublishedResource } from "@/types/resource";

/** The booking-modal service an article points to, taken from its first related service that exists. */
function bookingContextFor(article: PublishedResource): { categoryId?: string; serviceId?: string } {
  for (const path of article.relatedServices) {
    for (const category of primaryServices) {
      if (category.href === path) return { categoryId: category.id };
      const service = category.children.find((item) => item.href === path);
      if (service) return { categoryId: category.id, serviceId: service.id };
    }
  }
  return {};
}

export function ResourceArticle({ article, related = [] }: { article: PublishedResource; related?: readonly PublishedResource[] }) {
  const category = getResourceCategory(article.category)!;
  const services = getRelatedServices(article);
  const headings = article.content.flatMap((block) => (block.type === "heading" ? [{ id: block.id, text: block.text, level: block.level }] : []));
  const schema = resourceStructuredData(article);
  const hasToc = headings.length > 0;
  return <main id="main-content" className="flex-1 bg-page-bg">
    <div className="reading-progress" aria-hidden="true" />
    <Container className="section-y-tight">
      <ResourceBreadcrumbs items={[{ name: "Home", href: "/" }, { name: "Blog", href: "/blog" }, { name: category.name, href: resourceCategoryPath(category.id) }, { name: article.title, href: resourcePath(article.slug) }]} className="mb-6 sm:mb-8" />
      <article>
        <header className="max-w-4xl">
          <Link href={resourceCategoryPath(category.id)} className="inline-flex min-h-8 items-center rounded-control bg-brand-soft px-3 text-xs font-bold uppercase tracking-[0.12em] text-brand-primary transition-colors hover:bg-brand-primary hover:text-white">{category.name}</Link>
          <h1 className="mt-5 text-balance text-[clamp(2rem,5vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-navy">{article.title}</h1>
          <p className="mt-6 max-w-3xl text-lg leading-8 text-slate sm:text-xl sm:leading-9">{article.excerpt}</p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-steel py-4 text-sm text-slate">
            <span className="font-semibold text-navy"><ResourceAuthor author={article.author} /></span>
            <span>Published <ResourceDate value={article.publishedAt} /></span>
            {article.updatedAt && <span>Updated <ResourceDate value={article.updatedAt} /></span>}
            <span className="inline-flex items-center gap-1.5"><ClockIcon className="size-4" />{article.readingTime} min read</span>
          </div>
        </header>

        <figure className="mt-8 sm:mt-10">
          <ResourceImage variant="hero" image={article.featuredImage} alt={article.featuredImageAlt} priority sizes="(max-width: 1023px) 100vw, 1280px" />
          {article.featuredImageCaption && <figcaption className="mt-3 max-w-3xl text-sm leading-6 text-slate">{article.featuredImageCaption}</figcaption>}
        </figure>

        <div className={`mt-10 grid items-start gap-8 sm:mt-14 ${hasToc ? "lg:grid-cols-[15rem_minmax(0,44rem)] lg:justify-center lg:gap-16 xl:gap-24" : ""}`}>
          {hasToc && <div className="lg:sticky lg:top-28"><ResourceToc items={headings} hasFaq={article.faqs.length > 0} /></div>}
          <div className={`min-w-0 ${hasToc ? "" : "mx-auto w-full max-w-[44rem]"}`}>
            <ResourceContent blocks={article.content} />

            {article.faqs.length > 0 && <section id="resource-faq" className="mt-16" aria-labelledby="resource-faq-heading">
              <p className="eyebrow">Quick answers</p>
              <h2 id="resource-faq-heading" className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-navy">Frequently asked questions</h2>
              <div className="mt-7 divide-y divide-steel overflow-hidden rounded-panel border border-steel bg-surface">{article.faqs.map((faq) => <details key={faq.question} className="group">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-left font-semibold text-navy transition-colors hover:bg-surface-soft sm:px-6 [&::-webkit-details-marker]:hidden"><span>{faq.question}</span><ChevronDownIcon className="size-5 shrink-0 text-brand-primary transition-transform duration-200 group-open:rotate-180" /></summary>
                <p className="px-5 pb-6 leading-7 text-slate sm:px-6"><ResourceText parts={faq.answer} /></p>
              </details>)}</div>
            </section>}

            {services.length > 0 && <nav aria-label="Related Apex services" className="mt-16 rounded-panel border border-steel bg-surface p-6 sm:p-8">
              <p className="eyebrow">Apex services</p>
              <h2 className="mt-3 text-2xl font-semibold tracking-[-0.025em] text-navy">Explore related services</h2>
              <ul className="mt-5 flex flex-wrap gap-2">{services.map((service) => <li key={service.href}><Link href={service.href} className="group inline-flex min-h-11 items-center gap-2 rounded-control border border-steel bg-page-bg px-4 text-sm font-semibold text-navy transition-colors hover:border-navy">{service.name}<ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" /></Link></li>)}</ul>
            </nav>}

            <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-steel pt-6">
              <p className="text-sm text-slate">Written by <span className="font-semibold text-navy">{article.author.name}</span>{article.updatedAt ? <>, last updated <ResourceDate value={article.updatedAt} /></> : <>, published <ResourceDate value={article.publishedAt} /></>}.</p>
              <Link href="/blog" className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-navy underline-offset-4 hover:underline"><ArrowRightIcon className="size-4 rotate-180" />Back to all guides</Link>
            </footer>
          </div>
        </div>
      </article>
    </Container>

    {related.length > 0 && <section id="resource-related" className="section-y-tight" aria-labelledby="resource-related-heading"><Container>
      <p className="eyebrow">Keep reading</p>
      <h2 id="resource-related-heading" className="mt-3 mb-8 text-balance text-3xl font-semibold tracking-[-0.03em] text-navy sm:text-4xl">Related articles</h2>
      <div className={`grid gap-6 md:grid-cols-2 ${related.length > 2 ? "lg:grid-cols-3" : "max-w-4xl"}`}>{related.map((entry) => <ResourceCard key={entry.id} article={entry} />)}</div>
    </Container></section>}

    <section className="section-y-top section-y-bottom"><Container><ResourceCTA /></Container></section>
    <BlogHelpPrompt {...bookingContextFor(article)} issue={`Blog: ${article.title}`.slice(0, 60)} />
    <OrganizationStructuredData />{schema && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />}
  </main>;
}
