import Link from "next/link";
import { BreadcrumbStructuredData, type BreadcrumbItem } from "@/components/public/breadcrumb-structured-data";
import { ChevronRightIcon } from "@/components/ui/icons";
import { resourceCategories, resourceCategoryPath } from "@/content/resources/categories";
import type { ResourceCategoryId } from "@/types/resource";

export function ResourceBreadcrumbs({ items, className = "mb-8" }: { items: readonly BreadcrumbItem[]; className?: string }) {
  return <><nav aria-label="Breadcrumb" className={`text-sm text-slate ${className}`}><ol className="flex flex-wrap items-center gap-x-1.5 gap-y-1">{items.map((item, index) => <li key={item.href} className="inline-flex min-w-0 items-center gap-1.5">{index > 0 && <ChevronRightIcon className="size-3.5 shrink-0 text-slate/70" />}{index === items.length - 1 ? <span aria-current="page" className="max-w-[16rem] truncate font-medium text-navy sm:max-w-md">{item.name}</span> : <Link href={item.href} className="inline-flex min-h-8 items-center rounded-control px-1 hover:text-navy hover:underline hover:underline-offset-4">{item.name}</Link>}</li>)}</ol></nav><BreadcrumbStructuredData items={items} /></>;
}

export function ResourceCategories({ current }: { current?: ResourceCategoryId }) {
  return <nav aria-label="Resource categories" className="border-y border-steel py-4"><ul className="flex flex-wrap gap-2"><li><Link href="/blog" aria-current={!current ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium ${!current ? "bg-navy text-white" : "text-slate hover:bg-surface"}`}>All topics</Link></li>{resourceCategories.map((category) => <li key={category.id}><Link href={resourceCategoryPath(category.id)} aria-current={current === category.id ? "page" : undefined} className={`inline-flex min-h-11 items-center rounded-control px-4 text-sm font-medium ${current === category.id ? "bg-navy text-white" : "text-slate hover:bg-surface"}`}>{category.name}</Link></li>)}</ul></nav>;
}
