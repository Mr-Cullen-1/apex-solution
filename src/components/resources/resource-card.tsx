import Link from "next/link";
import { ResourceImage } from "./resource-image";
import { ArrowRightIcon } from "@/components/ui/icons";
import { getResourceCategory, resourceCategoryPath } from "@/content/resources/categories";
import { resourcePath } from "@/content/resources/index";
import type { PublishedResource } from "@/types/resource";

const longDate = { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" } as const;
const shortDate = { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" } as const;

export function ResourceDate({ value, short = false }: { value: string; short?: boolean }) {
  return <time dateTime={value}>{new Intl.DateTimeFormat("en-US", short ? shortDate : longDate).format(new Date(value))}</time>;
}

export function ResourceMeta({ article }: { article: PublishedResource }) {
  return <p className="flex flex-wrap items-center gap-x-2 text-sm text-slate"><ResourceDate value={article.publishedAt} short /><span aria-hidden="true">·</span><span>{article.readingTime} min read</span></p>;
}

const pill = "relative z-10 inline-flex min-h-8 items-center rounded-control bg-brand-soft px-3 text-xs font-bold uppercase tracking-[0.12em] text-brand-primary transition-colors hover:bg-brand-primary hover:text-white";

/**
 * Card whole-surface navigation uses one stretched link on the title, so there is a
 * single link to the article per card (no duplicate "Read more" link for assistive
 * tech). The category pill sits above it (z-10) and stays independently clickable.
 */
export function ResourceCard({ article, featured = false }: { article: PublishedResource; featured?: boolean }) {
  const category = getResourceCategory(article.category)!;
  const href = resourcePath(article.slug);
  const lift = "transition-[transform,box-shadow,border-color] duration-300 hover:border-brand-primary/35 hover:shadow-card motion-safe:hover:-translate-y-0.5 focus-within:border-brand-primary/35";

  if (featured) {
    return <article className={`group relative grid overflow-hidden rounded-hero border border-steel bg-surface shadow-soft md:grid-cols-[1.1fr_1fr] ${lift}`}>
      <ResourceImage variant="feature" image={article.featuredImage} alt={article.featuredImageAlt} priority sizes="(max-width: 767px) 100vw, 55vw" />
      <div className="flex flex-col justify-center p-6 sm:p-10 lg:p-12">
        <div className="flex flex-wrap items-center gap-3"><span className="inline-flex min-h-8 items-center rounded-control bg-navy px-3 text-xs font-bold uppercase tracking-[0.12em] text-white">Featured guide</span><Link href={resourceCategoryPath(category.id)} className={pill}>{category.name}</Link></div>
        <h3 className="mt-5 text-balance text-2xl font-semibold leading-[1.12] tracking-[-0.03em] text-navy sm:text-3xl lg:text-4xl"><Link href={href} className="after:absolute after:inset-0 after:content-['']">{article.title}</Link></h3>
        <p className="mt-4 line-clamp-4 leading-7 text-slate sm:text-lg sm:leading-8">{article.excerpt}</p>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-steel pt-5"><ResourceMeta article={article} /><span aria-hidden="true" className="inline-flex items-center gap-2 text-sm font-semibold text-navy">Read the guide<ArrowRightIcon className="size-4 transition-transform duration-300 group-hover:translate-x-1" /></span></div>
      </div>
    </article>;
  }

  return <article className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-panel border border-steel bg-surface ${lift}`}>
    <ResourceImage variant="bleed" image={article.featuredImage} alt={article.featuredImageAlt} />
    <div className="flex flex-1 flex-col p-6">
      <div><Link href={resourceCategoryPath(category.id)} className={pill}>{category.name}</Link></div>
      <h3 className="mt-4 text-balance text-xl font-semibold leading-[1.2] tracking-[-0.025em] text-navy"><Link href={href} className="after:absolute after:inset-0 after:content-['']">{article.title}</Link></h3>
      <p className="mt-3 line-clamp-3 leading-7 text-slate">{article.excerpt}</p>
      <div className="mt-auto pt-6"><div className="flex items-center justify-between gap-3 border-t border-steel pt-4"><ResourceMeta article={article} /><ArrowRightIcon aria-hidden="true" className="size-5 shrink-0 text-navy transition-transform duration-300 group-hover:translate-x-1" /></div></div>
    </div>
  </article>;
}
