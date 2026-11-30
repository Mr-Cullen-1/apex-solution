"use client";

import { useState, type ReactNode } from "react";
import { CloseIcon, SearchIcon } from "@/components/ui/icons";

type Item = { slug: string; title: string; keywords: readonly string[]; category: string; card: ReactNode };
type Category = { id: string; name: string; group: string };

const chip = "inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control border px-4 text-sm font-semibold transition-colors";
const chipOff = "border-steel bg-surface text-navy hover:border-navy";
const chipOn = "border-navy bg-navy text-white";

export function ResourceSearch({ items, categories, featuredSlug, featured, showTopics = true, showSearch = true }: { items: readonly Item[]; categories: readonly Category[]; featuredSlug?: string; featured?: ReactNode; showTopics?: boolean; showSearch?: boolean }) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const filtering = terms.length > 0 || category !== "";
  const matching = items.filter((item) => (!category || item.category === category) && terms.every((term) => `${item.title} ${item.keywords.join(" ")}`.toLowerCase().includes(term)));
  const visible = filtering ? matching : matching.filter((item) => item.slug !== featuredSlug);
  const groups = [...new Set(categories.map((item) => item.group))];
  const countOf = (id: string) => items.filter((item) => item.category === id).length;
  const activeCategory = categories.find((item) => item.id === category);

  return <div>
    {showSearch && <div className="rounded-panel border border-steel bg-surface p-4 shadow-soft sm:p-6">
      <form role="search" aria-label="Search blog articles" onSubmit={(event) => event.preventDefault()}>
        <label htmlFor="blog-search" className="sr-only">Search articles</label>
        <div className="relative">
          <SearchIcon className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-slate" />
          <input id="blog-search" type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search guides: refrigerator, heating, ice machine…" autoComplete="off" enterKeyHint="search" className="blog-search-input min-h-14 w-full rounded-control border border-steel bg-page-bg pl-12 pr-12 text-base text-navy placeholder:text-slate/80 focus:border-brand-primary" />
          {query && <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-1.5 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-control text-slate hover:bg-surface-soft hover:text-navy"><CloseIcon className="size-5" /></button>}
        </div>
      </form>
      {showTopics && groups.length > 0 && <div role="group" aria-label="Filter by topic" className="mt-5 space-y-4 border-t border-steel pt-5">
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"><button type="button" aria-pressed={category === ""} onClick={() => setCategory("")} className={`${chip} ${category === "" ? chipOn : chipOff}`}>All guides<span className={`text-xs ${category === "" ? "text-white/75" : "text-slate"}`}>{items.length}</span></button></div>
        {groups.map((group) => <div key={group} className="grid gap-2 lg:grid-cols-[11rem_minmax(0,1fr)] lg:items-start lg:gap-4">
          <p className="pt-2.5 text-xs font-bold uppercase tracking-[0.12em] text-slate">{group}</p>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0">{categories.filter((item) => item.group === group).map((item) => <button key={item.id} type="button" aria-pressed={category === item.id} onClick={() => setCategory(category === item.id ? "" : item.id)} className={`${chip} ${category === item.id ? chipOn : chipOff}`}>{item.name}<span className={`text-xs ${category === item.id ? "text-white/75" : "text-slate"}`}>{countOf(item.id)}</span></button>)}</div>
        </div>)}
      </div>}
    </div>}

    {showSearch && <p role="status" aria-live="polite" className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate"><span>{matching.length} {matching.length === 1 ? "article" : "articles"}{filtering ? " found" : " to explore"}{activeCategory ? ` in ${activeCategory.name}` : ""}</span>{filtering && <button type="button" onClick={() => { setQuery(""); setCategory(""); }} className="inline-flex min-h-11 items-center font-semibold text-brand-primary underline underline-offset-4">Clear filters</button>}</p>}

    {!filtering && featured && <section aria-labelledby="resource-featured" className="mt-4"><h2 id="resource-featured" className="sr-only">Featured article</h2>{featured}</section>}
    {(filtering || visible.length > 0) && <section aria-labelledby="resource-latest" className={filtering ? "mt-4" : "mt-12"}>
      <div className="mb-7 flex items-end justify-between gap-4"><div><p className="eyebrow">{filtering ? "Matching guides" : "The library"}</p><h2 id="resource-latest" className="mt-3 text-balance text-3xl font-semibold tracking-[-0.03em] text-navy sm:text-4xl">{filtering ? "Search results" : featured ? "More guides" : "All guides"}</h2></div></div>
      {visible.length ? <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">{visible.map((item) => <div key={item.slug} data-blog-card={item.slug} className="min-w-0">{item.card}</div>)}</div> : <div className="rounded-panel border border-steel bg-surface p-8 sm:p-10"><h3 className="text-xl font-semibold text-navy">No articles found</h3><p className="mt-3 max-w-xl leading-7 text-slate">Try another appliance name, or clear your filters to browse every guide.</p><button type="button" onClick={() => { setQuery(""); setCategory(""); }} className="mt-5 inline-flex min-h-12 items-center rounded-control bg-navy px-6 text-sm font-semibold text-white transition-colors hover:bg-brand-primary">Clear filters</button></div>}
    </section>}
  </div>;
}
