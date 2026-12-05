import Image from "next/image";
import { Carousel, CarouselItem } from "@/components/ui/carousel";
import { Container } from "@/components/ui/container";
import { SectionHeading } from "@/components/ui/section-heading";
import { apexResults } from "@/content/results";
import { media, type MediaId } from "@/content/media";

const MEDIA_HEIGHT = "h-60 sm:h-64 lg:h-72";
// Below this count, a carousel (with autoplay/arrows scrolling through empty space) reads
// as broken rather than helpful — a plain balanced grid presents a small number of
// genuine results better than forcing carousel behavior meant for a fuller set.
const CAROUSEL_MIN_ITEMS = 3;

export function ApexResults() {
  // Only jobs with real, approved before/after photography are shown. A job without both
  // photos is never rendered (no stand-in image, no placeholder), and the whole section is
  // omitted when there are none.
  const results = apexResults.filter((result) => result.beforeMediaId && result.afterMediaId);
  if (results.length === 0) return null;
  const useCarousel = results.length >= CAROUSEL_MIN_ITEMS;
  const cards = results.map((result) => <ResultCard key={result.id} result={result} />);

  return (
    <section className="section-y bg-page-bg" aria-labelledby="results-heading">
      <Container>
        <SectionHeading id="results-heading" eyebrow="Apex Results" title="See the work in detail." description="Before-and-after examples from service professionals connected through Apex." />
        <div className="mt-10">
          {useCarousel ? (
            <Carousel
              ariaLabel="Apex results"
              arrowVariant="overlay"
              overlayArrowTopClassName="top-[7.5rem] sm:top-[8rem] lg:top-[9rem] -translate-y-1/2"
            >
              {results.map((result) => (
                <CarouselItem key={result.id} className="w-full basis-full sm:basis-[calc((100%-1.25rem)/2)] lg:basis-[calc((100%-2.5rem)/3)]">
                  <ResultCard result={result} />
                </CarouselItem>
              ))}
            </Carousel>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 sm:[&:has(>:only-child)]:max-w-xl sm:[&:has(>:only-child)]:mx-auto">{cards}</div>
          )}
        </div>
      </Container>
    </section>
  );
}

function ResultCard({ result }: { result: (typeof apexResults)[number] }) {
  const before = result.beforeMediaId ? media[result.beforeMediaId as MediaId] : null;
  const after = result.afterMediaId ? media[result.afterMediaId as MediaId] : null;
  return (
    <div className="flex h-full flex-col overflow-hidden rounded-panel border border-steel bg-surface shadow-soft">
      <div className={`grid grid-cols-2 ${MEDIA_HEIGHT}`}>
        <ResultFrame label="Before" asset={before} />
        <ResultFrame label="After" asset={after} />
      </div>
      <div className="flex flex-1 flex-col justify-center p-6">
        <p className="text-[0.65rem] font-bold uppercase tracking-[0.1em] text-copper">{result.category}</p>
        <h3 className="mt-1.5 text-lg font-semibold text-navy">{result.label}</h3>
        <p className="mt-2 text-sm leading-6 text-slate">{result.caption}</p>
      </div>
    </div>
  );
}

function ResultFrame({ label, asset }: { label: string; asset: { src: string; alt: string; focalPoint: string } | null }) {
  return (
    <div className="relative bg-surface-muted/25">
      {asset && <Image src={asset.src} alt={asset.alt} fill sizes="20rem" className="object-cover" style={{ objectPosition: asset.focalPoint }} />}
      <span className="absolute bottom-2 left-2 rounded-control bg-ink/80 px-2 py-0.5 text-[0.6rem] font-bold uppercase tracking-[0.08em] text-white">{label}</span>
    </div>
  );
}
