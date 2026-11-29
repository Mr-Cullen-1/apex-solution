"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronDownIcon } from "@/components/ui/icons";

type TocItem = { id: string; text: string; level: 2 | 3 };

/**
 * "In this guide" navigation. Highlights the section being read (an
 * IntersectionObserver, no scroll listener) and collapses behind a toggle on
 * small screens, where it would otherwise push the article down the page.
 */
export function ResourceToc({ items, hasFaq }: { items: readonly TocItem[]; hasFaq: boolean }) {
  const [active, setActive] = useState("");
  const [open, setOpen] = useState(false);
  const entries = useMemo<TocItem[]>(() => (hasFaq ? [...items, { id: "resource-faq", text: "Frequently asked questions", level: 2 }] : [...items]), [items, hasFaq]);

  useEffect(() => {
    const elements = entries.map((entry) => document.getElementById(entry.id)).filter((el): el is HTMLElement => el !== null);
    if (!elements.length) return;
    const observer = new IntersectionObserver((records) => {
      const inBand = records.filter((record) => record.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (inBand[0]) setActive(inBand[0].target.id);
    }, { rootMargin: "-110px 0px -65% 0px" });
    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [entries]);

  return <nav aria-label="Table of contents" className="rounded-card border border-steel bg-surface lg:rounded-none lg:border-0 lg:bg-transparent">
    <button type="button" aria-expanded={open} aria-controls="resource-toc-list" onClick={() => setOpen((value) => !value)} className="flex min-h-12 w-full items-center justify-between gap-3 px-5 text-left text-sm font-bold lg:hidden"><span>In this guide</span><ChevronDownIcon className={`size-5 transition-transform duration-200 ${open ? "rotate-180" : ""}`} /></button>
    <p className="eyebrow hidden lg:block">In this guide</p>
    <ul id="resource-toc-list" className={`${open ? "block" : "hidden"} border-t border-steel px-5 pb-3 pt-2 lg:mt-4 lg:block lg:border-0 lg:border-l lg:px-0 lg:pb-0 lg:pt-0`}>
      {entries.map((entry) => <li key={entry.id}><a href={`#${entry.id}`} onClick={() => setOpen(false)} aria-current={active === entry.id ? "location" : undefined} className={`toc-link block py-2 text-sm leading-5 transition-colors lg:-ml-px lg:border-l-2 lg:border-transparent lg:py-2.5 lg:pr-2 ${entry.level === 3 ? "pl-4 lg:pl-8" : "lg:pl-4"}`}>{entry.text}</a></li>)}
    </ul>
  </nav>;
}
