"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { ArrowRightIcon, CloseIcon } from "@/components/ui/icons";
import { useBookNow } from "@/features/booking/book-now-context";

// One quiet offer of help per browsing session, shown a few seconds after a blog
// page opens rather than over the first paint (so the reader sees the page first,
// and it is not a landing-page interstitial). Declining or accepting both end it
// for the session. "Yes" hands off to the shared booking modal.
const SHOW_AFTER_MS = 4000;
const SESSION_KEY = "apex.blogHelpPrompt.v1";

function alreadyHandled() {
  try { return window.sessionStorage.getItem(SESSION_KEY) === "1"; } catch { return false; }
}
function markHandled() {
  try { window.sessionStorage.setItem(SESSION_KEY, "1"); } catch { /* storage unavailable: the prompt may show again on the next page */ }
}

type Props = { categoryId?: string; serviceId?: string; issue?: string };

export function BlogHelpPrompt({ categoryId, serviceId, issue }: Props) {
  const { open, isOpen: bookingOpen } = useBookNow();
  const [visible, setVisible] = useState(false);
  const headingId = useId();
  const descriptionId = useId();
  const panelRef = useRef<HTMLDivElement>(null);
  const primaryRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (alreadyHandled()) return;
    const timer = window.setTimeout(() => {
      // Never stack on top of another dialog (booking, chat) the reader already opened.
      if (alreadyHandled() || document.querySelector('[role="dialog"]')) return;
      setVisible(true);
    }, SHOW_AFTER_MS);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = useCallback(() => { markHandled(); setVisible(false); }, []);

  const accept = useCallback(() => {
    markHandled();
    setVisible(false);
    open({ placement: "public_content", initiator: "booking_cta", categoryId, serviceId, issue });
  }, [open, categoryId, serviceId, issue]);

  useEffect(() => {
    if (!visible) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    primaryRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") { dismiss(); return; }
      if (event.key !== "Tab") return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>("button:not([disabled]), a[href]");
      if (!focusable?.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
      previouslyFocused?.focus?.();
    };
  }, [visible, dismiss]);

  if (!visible || bookingOpen) return null;

  return (
    <div className="fixed inset-0 z-[55] flex items-end justify-center bg-ink/55 backdrop-blur-md motion-safe:animate-[fade-slide_200ms_ease-out] sm:items-center sm:p-4" onMouseDown={(event) => event.target === event.currentTarget && dismiss()}>
      <div ref={panelRef} role="dialog" aria-modal="true" aria-labelledby={headingId} aria-describedby={descriptionId} className="relative w-full overflow-hidden rounded-t-hero border border-steel bg-surface shadow-hero motion-safe:animate-[fade-slide_240ms_ease-out] sm:max-w-md sm:rounded-hero">
        <button type="button" onClick={dismiss} aria-label="Close" className="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-control text-navy transition-colors hover:bg-surface-soft"><CloseIcon className="size-5" /></button>
        <div className="bg-brand-soft px-6 pb-5 pt-6 sm:px-8 sm:pt-8">
          <p className="eyebrow">Need help?</p>
          <h2 id={headingId} className="mt-3 max-w-[16rem] text-balance text-2xl font-semibold leading-[1.15] tracking-[-0.03em] text-navy sm:max-w-none sm:text-[1.75rem]">Is something at home not working?</h2>
        </div>
        <div className="px-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 sm:px-8 sm:pb-8">
          <p id={descriptionId} className="leading-7 text-slate">Tell us what is going on and we will connect you with an independent local professional. It takes about a minute.</p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row-reverse">
            <button ref={primaryRef} type="button" onClick={accept} className="group inline-flex min-h-12 flex-1 items-center justify-center gap-2.5 rounded-control bg-navy px-6 text-sm font-semibold text-white transition-colors duration-300 hover:bg-brand-primary">Yes, I need help<ArrowRightIcon className="size-4 shrink-0 transition-transform duration-300 group-hover:translate-x-1" /></button>
            <button type="button" onClick={dismiss} className="inline-flex min-h-12 flex-1 items-center justify-center rounded-control border border-steel px-6 text-sm font-semibold text-navy transition-colors hover:border-navy hover:bg-page-bg">No, just reading</button>
          </div>
        </div>
      </div>
    </div>
  );
}
