import Image from "next/image";
import type { ResourceImage as ImageData } from "@/types/resource";

// Frame variants are self-contained class strings (never merged with a caller's
// className) so the cascade never depends on Tailwind's generated rule order.
const frames = {
  /** In-article figure: rounded, 16:9. */
  inline: "aspect-[16/9] rounded-card",
  /** Card / featured media: flush to the card edge, the card clips the corners. */
  bleed: "aspect-[16/10]",
  /** Featured card media: 16:10 stacked, fills the row height beside the text on md+. */
  feature: "aspect-[16/10] md:aspect-auto md:h-full md:min-h-[24rem]",
  /** Article hero: wide and rounded to match the site's hero panels. */
  hero: "aspect-[16/9] rounded-panel sm:rounded-hero sm:aspect-[2/1]",
} as const;

export function ResourceImage({ image, alt, priority = false, sizes = "(max-width: 767px) 100vw, (max-width: 1023px) 50vw, 33vw", variant = "inline" }: { image: ImageData | null; alt: string; priority?: boolean; sizes?: string; variant?: keyof typeof frames }) {
  return (
    <div className={`resource-image relative overflow-hidden bg-surface-soft ${frames[variant]}`}>
      {image ? <Image src={image.src} alt={alt} fill sizes={sizes} preload={priority} className={`object-cover ${variant === "bleed" || variant === "feature" ? "resource-image-zoom" : ""}`} /> : (
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-brand-primary">
          <svg viewBox="0 0 80 80" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-16" aria-hidden="true"><path d="M10 36 40 12l30 24M18 30v38h44V30M31 68V46h18v22M34 32h12" /><path d="M5 74h70" /></svg>
          <span className="text-xs font-semibold tracking-widest uppercase">Homeowner resources</span>
        </div>
      )}
    </div>
  );
}
