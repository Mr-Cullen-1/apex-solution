import { BookingLink } from "@/components/ui/booking-link";
import { ButtonLink } from "@/components/ui/button-link";
import { contact, serviceCallTerms } from "@/content/company";

/** Closing conversion panel; mirrors the dark hero CTA used on About and Services. */
export function ResourceCTA({ title = "Ready for the next step?", description = "Tell Apex Home Services about your equipment and your ZIP code. We connect you with independent local professionals." }: { title?: string; description?: string }) {
  return <aside aria-label="Find service through Apex" className="resource-cta rounded-panel bg-brand-dark p-7 text-white sm:rounded-hero sm:p-12">
    <div className="flex flex-col items-start justify-between gap-8 lg:flex-row lg:items-end lg:gap-12">
      <div className="max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/75">Apex Home Services</p>
        <h2 className="mt-4 text-balance text-2xl font-semibold leading-[1.1] tracking-[-0.03em] text-white sm:text-4xl">{title}</h2>
        <p className="mt-4 leading-7 text-white/75 sm:text-lg sm:leading-8">{description}</p>
        <p className="mt-4 text-sm leading-6 text-white/70">{contact.hours}. Service calls start at {serviceCallTerms.startingPrice}, {serviceCallTerms.locationNote}. {serviceCallTerms.credit}</p>
      </div>
      <div className="flex flex-wrap gap-3"><BookingLink placement="public_content" variant="invert">Book a Service</BookingLink>{contact.phoneHref && <ButtonLink href={contact.phoneHref} variant="outline-invert">Call Now</ButtonLink>}<ButtonLink href="/service-areas" variant="outline-invert">Check your ZIP</ButtonLink></div>
    </div>
  </aside>;
}
