import Link from "next/link";
import { Container } from "@/components/ui/container";
import { legalFacts, type LegalDocument } from "@/content/legal";

/** Long-form legal text in the same editorial typography as blog articles. */
export function LegalDocumentView({ document, other }: { document: LegalDocument; other: { label: string; href: string } }) {
  return (
    <main id="main-content" className="flex-1 bg-page-bg">
      <section className="section-y-top section-y-bottom">
        <Container>
          <header className="max-w-3xl">
            <p className="eyebrow">Legal</p>
            <h1 className="mt-5 text-balance text-[clamp(2.25rem,5vw,3.75rem)] font-semibold leading-[1.06] tracking-[-0.04em] text-navy">{document.title}</h1>
            <p className="mt-5 text-sm font-semibold text-slate">Last updated {legalFacts.lastUpdated}</p>
          </header>
          <div className="mt-10 grid items-start gap-10 lg:grid-cols-[15rem_minmax(0,44rem)] lg:justify-center lg:gap-16 xl:gap-24">
            <nav aria-label={`${document.title} sections`} className="lg:sticky lg:top-28">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate">On this page</p>
              <ol className="mt-4 space-y-1 border-l border-steel">
                {document.sections.map((section) => <li key={section.id}><a href={`#${section.id}`} className="-ml-px block min-h-8 border-l-2 border-transparent py-1 pl-4 text-sm leading-6 text-slate transition-colors hover:border-brand-primary hover:text-navy">{section.title}</a></li>)}
              </ol>
            </nav>
            <div className="resource-prose min-w-0">
              <p>{document.lead}</p>
              {document.sections.map((section) => (
                <section key={section.id} id={section.id} aria-labelledby={`${section.id}-heading`} className="scroll-mt-28 [&>*+*]:mt-5">
                  <h2 id={`${section.id}-heading`} className="!mt-14 text-balance text-[1.65rem] font-semibold leading-[1.2] tracking-[-0.03em] text-navy">{section.title}</h2>
                  {section.blocks.map((block, index) => block.type === "p"
                    ? <p key={index}>{block.text}</p>
                    : <ul key={index} className="list-disc space-y-2.5 pl-6 marker:text-brand-primary">{block.items.map((item) => <li key={item}>{item}</li>)}</ul>)}
                </section>
              ))}
              <p className="!mt-14 border-t border-steel pt-6 text-sm">
                Questions? Email <a href={`mailto:${legalFacts.privacyEmail}`} className="font-semibold text-navy underline underline-offset-4">{legalFacts.privacyEmail}</a> or call <a href={legalFacts.phoneHref ?? undefined} className="font-semibold text-navy underline underline-offset-4">{legalFacts.phone}</a> ({legalFacts.hours}). See also our <Link href={other.href} className="font-semibold text-navy underline underline-offset-4">{other.label}</Link>.
              </p>
            </div>
          </div>
        </Container>
      </section>
    </main>
  );
}
