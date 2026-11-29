"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { deleteBlogPostAction, saveBlogPostAction } from "@/features/admin/blog/actions";
import type { BlogFormInput } from "@/features/admin/blog/build-post";
import { SectionCard } from "@/components/admin/ui/section-card";

export type BlogFormOptions = {
  categories: { id: string; name: string }[];
  services: { href: string; label: string }[];
  articles: { slug: string; title: string }[];
  images: { src: string; label: string }[];
};

type Props = {
  /** null for a new article. */
  existingSlug: string | null;
  initial: BlogFormInput;
  options: BlogFormOptions;
  bodyLocked: boolean;
  /** "built-in" (never edited), "edited" (overrides a built-in) or "custom". */
  origin: "built-in" | "edited" | "custom" | null;
};

const fieldClass = "min-h-10 w-full rounded-control border border-steel bg-surface px-3.5 text-sm text-navy outline-none transition-colors focus-visible:border-brand-primary aria-[invalid=true]:border-status-critical";
const labelClass = "mb-1 block text-xs font-bold uppercase tracking-[0.06em] text-slate";
const hintClass = "mt-1 text-xs text-slate";

function Field({ id, label, error, hint, children }: { id: string; label: string; error?: string; hint?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className={hintClass}>{hint}</p>}
      {error && <p id={`${id}-error`} role="alert" className="mt-1.5 border-l-2 border-copper pl-3 text-xs font-semibold text-navy">{error}</p>}
    </div>
  );
}

export function BlogPostForm({ existingSlug, initial, options, bodyLocked, origin }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<BlogFormInput>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isNew = existingSlug === null;

  function set<K extends keyof BlogFormInput>(key: K, value: BlogFormInput[K]) {
    setValues((current) => ({ ...current, [key]: value }));
    setErrors((current) => { if (!(key in current)) return current; const next = { ...current }; delete next[key]; return next; });
  }
  function toggle(key: "relatedServices" | "relatedArticles", value: string) {
    set(key, values[key].includes(value) ? values[key].filter((item) => item !== value) : [...values[key], value]);
  }
  const invalid = (key: string) => (errors[key] ? true : undefined);
  const describedBy = (key: string) => (errors[key] ? `bp-${key}-error` : undefined);

  function submit(event: React.FormEvent) {
    event.preventDefault();
    setNotice(null);
    startTransition(async () => {
      const result = await saveBlogPostAction(existingSlug, values);
      if (!result.ok) {
        setErrors(result.errors);
        requestAnimationFrame(() => document.querySelector<HTMLElement>('[role="alert"]')?.scrollIntoView({ block: "center" }));
        return;
      }
      setErrors({});
      if (isNew) { router.push(`/admin/blog/${result.slug}`); return; }
      setNotice(values.status === "published" ? "Saved. The public pages were refreshed." : "Saved as a draft. It is not visible on the site.");
      router.refresh();
    });
  }

  function remove() {
    const message = origin === "edited" ? "Restore the built-in version of this article? Your edits will be discarded." : "Delete this article permanently?";
    if (!existingSlug || !window.confirm(message)) return;
    startTransition(async () => {
      const result = await deleteBlogPostAction(existingSlug);
      if (!result.ok) { setErrors({ form: result.message }); return; }
      router.push("/admin/blog");
      router.refresh();
    });
  }

  const seoTitleLength = values.seoTitle.length;
  const descriptionLength = values.metaDescription.length;

  return (
    <form onSubmit={submit} noValidate aria-busy={pending} className="flex flex-col gap-6">
      {errors.form && <p role="alert" className="rounded-control border-l-2 border-copper bg-surface px-4 py-3 text-sm font-semibold text-navy">{errors.form}</p>}
      {notice && <p role="status" className="rounded-control border-l-2 border-status-live bg-surface px-4 py-3 text-sm font-semibold text-navy">{notice}</p>}

      <SectionCard title="Article">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="bp-title" label="Title" error={errors.title}>
              <input id="bp-title" className={fieldClass} value={values.title} maxLength={200} aria-invalid={invalid("title")} aria-describedby={describedBy("title")} onChange={(e) => set("title", e.target.value)} />
            </Field>
          </div>
          <Field id="bp-slug" label="Web address" error={errors.slug} hint={isNew ? "Lowercase words separated by hyphens. It cannot be changed after saving." : "The address of a saved article cannot be changed."}>
            <div className="flex items-center gap-1.5 text-sm text-slate"><span aria-hidden="true">/blog/</span>
              <input id="bp-slug" className={fieldClass} value={values.slug} disabled={!isNew} maxLength={100} aria-invalid={invalid("slug")} aria-describedby={describedBy("slug") ?? "bp-slug-hint"} onChange={(e) => set("slug", e.target.value.toLowerCase())} />
            </div>
          </Field>
          <Field id="bp-category" label="Category" error={errors.categoryId}>
            <select id="bp-category" className={fieldClass} value={values.categoryId} aria-invalid={invalid("categoryId")} onChange={(e) => set("categoryId", e.target.value)}>
              <option value="">Choose a category</option>
              {options.categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </Field>
          <Field id="bp-status" label="Status" error={errors.status}>
            <select id="bp-status" className={fieldClass} value={values.status} onChange={(e) => set("status", e.target.value)}>
              <option value="draft">Draft (hidden)</option>
              <option value="published">Published</option>
            </select>
          </Field>
          <Field id="bp-date" label="Publication date" error={errors.publishedAt} hint="A date in the future schedules the article; it appears on that day.">
            <input id="bp-date" type="date" className={fieldClass} value={values.publishedAt} aria-invalid={invalid("publishedAt")} aria-describedby={describedBy("publishedAt") ?? "bp-date-hint"} onChange={(e) => set("publishedAt", e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="bp-excerpt" label="Summary" error={errors.excerpt} hint="Shown on article cards and as the introduction under the title.">
              <textarea id="bp-excerpt" rows={3} className={`${fieldClass} py-2.5`} value={values.excerpt} maxLength={400} aria-invalid={invalid("excerpt")} aria-describedby={describedBy("excerpt") ?? "bp-excerpt-hint"} onChange={(e) => set("excerpt", e.target.value)} />
            </Field>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Article text">
        {bodyLocked ? (
          <p className="rounded-control bg-page-bg p-4 text-sm leading-6 text-navy">
            This article uses content blocks that the text editor cannot represent without losing them (a callout, call-to-action or merged table cells), so its text is kept as it is.
            Everything else on this page can still be edited.
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <Field id="bp-body" label="Text" error={errors.body}>
              <textarea id="bp-body" rows={26} spellCheck className={`${fieldClass} min-h-[26rem] py-3 font-mono leading-6`} value={values.body} maxLength={60000} aria-invalid={invalid("body")} aria-describedby={describedBy("body")} onChange={(e) => set("body", e.target.value)} />
            </Field>
            <details className="rounded-control border border-steel bg-page-bg p-4 text-sm text-navy">
              <summary className="cursor-pointer font-semibold">Formatting guide</summary>
              <div className="mt-3 space-y-2 leading-6 text-slate">
                <p><code>## Heading</code> and <code>### Subheading</code> (the title above is the page heading, so do not use a single #).</p>
                <p>A blank line starts a new paragraph. <code>**bold**</code>, <code>*italic*</code>, <code>++underline++</code>, <code>[link text](/services/heating)</code>.</p>
                <p>Lists: start lines with <code>- </code> or <code>1. </code>; indent a nested item by 2 spaces. Quote: start the line with <code>&gt; </code>.</p>
                <p>Table: <code>| Problem | Fix |</code> then <code>| --- | --- |</code> then more rows.</p>
                <p>Image from the library: <code>![Describe the image](/resources/client-articles/furnace.webp)</code>.</p>
                <p>Links may point to Apex pages or the approved sources only. Anything else is rejected when you save.</p>
              </div>
            </details>
          </div>
        )}
      </SectionCard>

      <SectionCard title="Search and social">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field id="bp-seo-title" label="Search title" error={errors.seoTitle} hint={`${seoTitleLength} characters. About 60 or fewer display fully in search results.`}>
              <input id="bp-seo-title" className={fieldClass} value={values.seoTitle} maxLength={200} aria-invalid={invalid("seoTitle")} aria-describedby={describedBy("seoTitle") ?? "bp-seo-title-hint"} onChange={(e) => set("seoTitle", e.target.value)} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field id="bp-meta" label="Search description" error={errors.metaDescription} hint={`${descriptionLength} characters. Aim for 70 to 160.`}>
              <textarea id="bp-meta" rows={3} className={`${fieldClass} py-2.5`} value={values.metaDescription} maxLength={300} aria-invalid={invalid("metaDescription")} aria-describedby={describedBy("metaDescription") ?? "bp-meta-hint"} onChange={(e) => set("metaDescription", e.target.value)} />
            </Field>
          </div>
          <Field id="bp-keyword" label="Main keyword" error={errors.primaryKeyword}>
            <input id="bp-keyword" className={fieldClass} value={values.primaryKeyword} maxLength={120} aria-invalid={invalid("primaryKeyword")} aria-describedby={describedBy("primaryKeyword")} onChange={(e) => set("primaryKeyword", e.target.value)} />
          </Field>
          <Field id="bp-secondary" label="Other keywords" error={errors.secondaryKeywords} hint="Separate with commas.">
            <input id="bp-secondary" className={fieldClass} value={values.secondaryKeywords} aria-invalid={invalid("secondaryKeywords")} aria-describedby={describedBy("secondaryKeywords") ?? "bp-secondary-hint"} onChange={(e) => set("secondaryKeywords", e.target.value)} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="bp-tags" label="Search tags" error={errors.tags} hint="Used by the blog search box. Separate with commas.">
              <input id="bp-tags" className={fieldClass} value={values.tags} aria-invalid={invalid("tags")} aria-describedby={describedBy("tags") ?? "bp-tags-hint"} onChange={(e) => set("tags", e.target.value)} />
            </Field>
          </div>
        </div>
      </SectionCard>

      <SectionCard title="Featured image">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="bp-image" label="Image" error={errors.featuredImageSrc} hint="Choose from the approved library. New photos are added by the site developer.">
            <select id="bp-image" className={fieldClass} value={values.featuredImageSrc} aria-invalid={invalid("featuredImageSrc")} aria-describedby={describedBy("featuredImageSrc") ?? "bp-image-hint"} onChange={(e) => set("featuredImageSrc", e.target.value)}>
              <option value="">No image</option>
              {options.images.map((image) => <option key={image.src} value={image.src}>{image.label}</option>)}
            </select>
          </Field>
          <div className="flex items-center justify-center rounded-control border border-steel bg-page-bg p-2">
            {values.featuredImageSrc
              // eslint-disable-next-line @next/next/no-img-element -- Admin preview of a static library image.
              ? <img src={values.featuredImageSrc} alt="" className="max-h-32 w-auto rounded-control" />
              : <span className="text-xs text-slate">No image selected</span>}
          </div>
          <Field id="bp-alt" label="Image description (alt text)" error={errors.featuredImageAlt} hint="Describe what the image shows.">
            <input id="bp-alt" className={fieldClass} value={values.featuredImageAlt} aria-invalid={invalid("featuredImageAlt")} aria-describedby={describedBy("featuredImageAlt") ?? "bp-alt-hint"} onChange={(e) => set("featuredImageAlt", e.target.value)} />
          </Field>
          <Field id="bp-caption" label="Caption (optional)" error={errors.featuredImageCaption}>
            <input id="bp-caption" className={fieldClass} value={values.featuredImageCaption} aria-invalid={invalid("featuredImageCaption")} aria-describedby={describedBy("featuredImageCaption")} onChange={(e) => set("featuredImageCaption", e.target.value)} />
          </Field>
        </div>
      </SectionCard>

      <SectionCard title="Related links">
        <div className="grid gap-6 md:grid-cols-2">
          <fieldset>
            <legend className={labelClass}>Related services</legend>
            <div className="mt-1 flex flex-col gap-1">
              {options.services.map((service) => (
                <label key={service.href} className="flex min-h-9 items-center gap-2.5 text-sm text-navy">
                  <input type="checkbox" className="size-4 accent-navy" checked={values.relatedServices.includes(service.href)} onChange={() => toggle("relatedServices", service.href)} />{service.label}
                </label>
              ))}
            </div>
            {errors.relatedServices && <p role="alert" className="mt-1.5 text-xs font-semibold text-navy">{errors.relatedServices}</p>}
            <p className={hintClass}>The article also appears under these services as a helpful guide.</p>
          </fieldset>
          <fieldset>
            <legend className={labelClass}>Related articles</legend>
            <div className="mt-1 flex max-h-72 flex-col gap-1 overflow-y-auto">
              {options.articles.filter((article) => article.slug !== existingSlug).map((article) => (
                <label key={article.slug} className="flex min-h-9 items-center gap-2.5 text-sm text-navy">
                  <input type="checkbox" className="size-4 accent-navy" checked={values.relatedArticles.includes(article.slug)} onChange={() => toggle("relatedArticles", article.slug)} />{article.title}
                </label>
              ))}
            </div>
            {errors.relatedArticles && <p role="alert" className="mt-1.5 text-xs font-semibold text-navy">{errors.relatedArticles}</p>}
          </fieldset>
        </div>
      </SectionCard>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" disabled={pending} className="inline-flex min-h-11 items-center rounded-control bg-brand-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-navy disabled:cursor-wait disabled:opacity-60">
          {pending ? "Saving…" : isNew ? "Create article" : "Save changes"}
        </button>
        <Link href="/admin/blog" className="inline-flex min-h-11 items-center rounded-control border border-steel px-5 text-sm font-semibold text-navy hover:border-navy">Back to articles</Link>
        {existingSlug && values.status === "published" && origin !== null && (
          <Link href={`/blog/${existingSlug}`} target="_blank" rel="noopener" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-primary underline underline-offset-4">View on site<span className="sr-only"> (opens in a new tab)</span></Link>
        )}
        {existingSlug && (origin === "edited" || origin === "custom") && (
          <button type="button" onClick={remove} disabled={pending} className="ml-auto inline-flex min-h-11 items-center rounded-control border border-status-critical/40 px-5 text-sm font-semibold text-status-critical hover:bg-status-critical/10 disabled:opacity-60">
            {origin === "edited" ? "Restore built-in version" : "Delete article"}
          </button>
        )}
      </div>
    </form>
  );
}
