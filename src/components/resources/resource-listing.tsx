import Link from "next/link";
import { Container } from "@/components/ui/container";
import { ArrowRightIcon } from "@/components/ui/icons";
import { ResourceBreadcrumbs } from "./resource-navigation";
import { ResourceCTA } from "./resource-cta";
import { ResourceCard, ResourceDate } from "./resource-card";
import { ResourceSearch } from "./resource-search";
import { BlogHelpPrompt } from "./blog-help-prompt";
import { resourceCategories, resourceCategoryPath } from "@/content/resources/categories";
import type { PublishedResource, ResourceCategoryId } from "@/types/resource";

type Category = { id: ResourceCategoryId; name: string; description: string };

/**
 * `articles` is what this page lists (everything on /blog, one topic on a category
 * page). `allArticles` is the whole published library; the topic directory always
 * reflects it, so a category page still links onward to every other topic.
 */
export function ResourceListing({ articles, category, allArticles = articles }: { articles: readonly PublishedResource[]; category?: Category; allArticles?: readonly PublishedResource[] }) {
  // A single-topic page is already a short list, so it shows every article as a card; only /blog features one.
  const featured = category ? undefined : articles.find((article) => article.slug === "furnace-not-heating") || articles[0];
  const topics = resourceCategories.filter((item) => allArticles.some((article) => article.category === item.id));
  const pageTopics = resourceCategories.filter((item) => articles.some((article) => article.category === item.id));
  const topicGroups = [...new Set(topics.map((item) => item.group))];
  const latest = articles.reduce<string | null>((max, article) => (!max || article.publishedAt > max ? article.publishedAt : max), null);
  const countIn = (id: string) => allArticles.filter((article) => article.category === id).length;

  return <main id="main-content" className="flex-1 bg-page-bg">
    <section className="section-y-top pb-6 sm:pb-8"><Container>
      <ResourceBreadcrumbs items={[{ name: "Home", href: "/" }, { name: "Blog", href: "/blog" }, ...(category ? [{ name: category.name, href: resourceCategoryPath(category.id) }] : [])]} className="mb-5 sm:mb-6" />
      <div className="grid gap-8 rounded-panel border border-steel bg-surface p-6 shadow-soft sm:rounded-hero sm:p-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-end lg:gap-14 lg:p-14">
        <div>
          <p className="eyebrow">{category ? "Topic" : "The Apex resource library"}</p>
          <h1 className="mt-5 max-w-3xl text-balance text-[clamp(2.25rem,5.2vw,4.25rem)] font-semibold leading-[1.04] tracking-[-0.04em] text-navy">{category?.name || "Practical advice for your home & business."}</h1>
          <p className="mt-6 max-w-2xl text-base leading-7 text-slate sm:text-lg sm:leading-8">{category?.description || "Explore the Apex Home Services blog for appliance troubleshooting, heating advice, and commercial equipment care. Know what to check, when to stop, and how to get professional help."}</p>
          {category && <Link href="/blog" className="mt-6 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-navy underline-offset-4 hover:underline"><ArrowRightIcon className="size-4 rotate-180" />All guides</Link>}
        </div>
        <dl className={`grid gap-px overflow-hidden rounded-panel bg-white/15 text-white lg:grid-cols-1 ${category ? "grid-cols-2" : "grid-cols-3"}`}>
          <div className="bg-brand-dark p-5 lg:flex lg:items-baseline lg:justify-between lg:gap-4 lg:px-7"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-white/75">{articles.length === 1 ? "Guide" : "Guides"}</dt><dd className="mt-2 text-3xl font-semibold tracking-[-0.03em] lg:mt-0 lg:text-4xl">{articles.length}</dd></div>
          {!category && <div className="bg-brand-dark p-5 lg:flex lg:items-baseline lg:justify-between lg:gap-4 lg:px-7"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-white/75">{pageTopics.length === 1 ? "Topic" : "Topics"}</dt><dd className="mt-2 text-3xl font-semibold tracking-[-0.03em] lg:mt-0 lg:text-4xl">{pageTopics.length}</dd></div>}
          {latest && <div className="bg-brand-dark p-5 lg:flex lg:items-baseline lg:justify-between lg:gap-4 lg:px-7"><dt className="text-xs font-bold uppercase tracking-[0.12em] text-white/75">Latest</dt><dd className="mt-2 text-sm font-semibold leading-5 lg:mt-0 lg:text-right"><ResourceDate value={latest} short /></dd></div>}
        </dl>
      </div>
    </Container></section>

    <section className="section-y-bottom"><Container>
      <ResourceSearch showTopics={!category} showSearch={!category} items={articles.map((article) => ({ slug: article.slug, title: article.title, keywords: article.tags, category: article.category, card: <ResourceCard article={article} /> }))} categories={pageTopics} featuredSlug={featured?.slug} featured={featured ? <ResourceCard article={featured} featured /> : undefined} />
    </Container></section>

    <section className="bg-brand-dark section-y text-white" aria-labelledby="blog-topics-heading"><Container>
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/75">Browse by topic</p>
      <h2 id="blog-topics-heading" className="mt-5 max-w-3xl text-balance text-[clamp(2rem,4.4vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.03em]">Find the equipment you are dealing with.</h2>
      <nav aria-label="Browse blog categories" className="mt-12 space-y-10">
        <Link href="/blog" aria-current={!category ? "page" : undefined} className="group inline-flex min-h-11 items-center gap-3 rounded-control border border-white/25 px-5 text-sm font-semibold transition-colors hover:border-white hover:bg-white/10">All articles<span className="text-white/75">{allArticles.length}</span><ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" /></Link>
        {topicGroups.map((group) => <div key={group}><h3 className="text-xs font-bold uppercase tracking-[0.14em] text-white/75">{group}</h3><ul className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{topics.filter((item) => item.group === group).map((item) => <li key={item.id}><Link href={resourceCategoryPath(item.id)} aria-current={category?.id === item.id ? "page" : undefined} className="group flex min-h-20 items-center justify-between gap-4 rounded-panel border border-white/15 bg-white/[0.04] px-6 py-4 transition-colors hover:bg-white/[0.09] aria-[current=page]:border-white/60 aria-[current=page]:bg-white/[0.1]"><span><span className="block text-lg font-semibold tracking-[-0.02em]">{item.name}</span><span className="mt-1 block text-sm text-white/75">{countIn(item.id)} {countIn(item.id) === 1 ? "guide" : "guides"}</span></span><ArrowRightIcon className="size-5 shrink-0 text-white/80 transition-transform duration-300 group-hover:translate-x-1" /></Link></li>)}</ul></div>)}
      </nav>
    </Container></section>

    <section className="section-y-top section-y-bottom"><Container><ResourceCTA /></Container></section>
    <BlogHelpPrompt issue={category ? `Blog: ${category.name}` : "From the Apex blog"} />
  </main>;
}
