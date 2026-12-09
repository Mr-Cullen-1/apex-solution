"use client";

import { useEffect, useId, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import { primaryServices } from "@/content/services";
import { contact } from "@/content/company";
import { createBookNowDraft, createIdempotencyKey, isReceivedSubmission, normalizeBookNowPayload, resolveBookingContext, validateBookNowPayload } from "./model";
import type { BookNowDraft, BookNowErrors, SubmissionResult } from "./types";
import { trackEvent, type BookingOrigin } from "@/features/analytics/events";
import { readStoredAttribution } from "./attribution";
import { ELAPSED_FIELD, evaluateSpamSignals, HONEYPOT_FIELD } from "./spam-guard";

// Every terminal outcome except the field-level "invalid" case, which is
// handled separately via the `errors` state instead of ever being stored here.
type CompletedResult = Exclude<SubmissionResult, { status: "invalid" }>;

const fieldClass = "min-h-12 w-full rounded-card border border-steel bg-surface px-4 py-3 text-base text-navy transition-colors placeholder:text-slate/90 focus:border-brand-primary";

type BookNowModalProps = {
  analyticsOrigin: BookingOrigin;
  isOpen: boolean;
  categoryId?: string;
  serviceId?: string;
  offer?: boolean;
  issue?: string;
  campaignToken?: string;
  onClose: () => void;
};

export function BookNowModal({ isOpen, categoryId, serviceId, offer, issue, campaignToken, analyticsOrigin, onClose }: BookNowModalProps) {
  const [draft, setDraft] = useState<BookNowDraft>(createBookNowDraft);
  const [errors, setErrors] = useState<BookNowErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<CompletedResult | null>(null);
  const headingId = useId();
  const [selection, setSelection] = useState(serviceId ?? categoryId ?? "");
  const selectedCategory = primaryServices.find((category) => category.id === selection || category.children.some((service) => service.id === selection));
  const selectedService = selectedCategory?.children.find((service) => service.id === selection);
  const selectedContext = { categoryId: selectedCategory?.id, serviceId: selectedService?.id, offer };
  const resultHeadingRef = useRef<HTMLHeadingElement>(null);
  // The modal remounts per open (keyed), so this is "time since this form appeared".
  const [openedAt] = useState(() => Date.now());
  // Same key for every send from this open form, so pressing Send again after a
  // lost response cannot create a second request. A reopened form gets a new key.
  const [idempotencyKey] = useState(createIdempotencyKey);
  const honeypotRef = useRef<HTMLInputElement>(null);

  const dialogRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const focusErrorsRef = useRef(false);
  const analyticsStartedRef = useRef(false);
  const analyticsSubmittedRef = useRef(false);

  const contextLabel = resolveBookingContext(selectedContext);

  useEffect(() => {
    if (!isOpen) return;
    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const panel = dialogRef.current;
      if (!panel) return;
      const focusable = panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])');
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (document.activeElement === first || document.activeElement === resultHeadingRef.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    if (focusErrorsRef.current) {
      dialogRef.current?.querySelector<HTMLElement>('[aria-invalid="true"], [role="alert"]')?.focus();
      focusErrorsRef.current = false;
    }
  }, [errors]);

  useEffect(() => {
    if (result) resultHeadingRef.current?.focus();
  }, [result]);

  if (!isOpen) return null;

  function update<K extends keyof BookNowDraft>(key: K, value: BookNowDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
    setErrors((current) => {
      if (!(key in current) && !("form" in current)) return current;
      const next = { ...current };
      delete next[key];
      delete next.form;
      return next;
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const payload = normalizeBookNowPayload({ ...draft, ...selectedContext, issue, sourcePath: window.location.pathname, campaignToken, attribution: readStoredAttribution(), idempotencyKey });
    const validationErrors = validateBookNowPayload(payload);
    if (Object.keys(validationErrors).length) {
      focusErrorsRef.current = true;
      setErrors(validationErrors);
      return;
    }
    setSubmitting(true);
    try {
      const spamFields = { [HONEYPOT_FIELD]: honeypotRef.current?.value ?? "", [ELAPSED_FIELD]: Date.now() - openedAt };
      const response = await fetch("/api/book-now", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...payload, ...spamFields }) });
      const data = await response.json() as SubmissionResult;
      // The server answers a bot with a success-shaped 201 that stores nothing, so
      // a 201 alone is not proof of a saved request. Apply the same bot signals
      // here so a rejected submission never reports a conversion to Ads/GA4.
      const looksAutomated = evaluateSpamSignals(spamFields).bot;
      // Conversion fires only for a confirmed server success, once per open form.
      // event_id is that form's idempotency key: a retry reuses it, so Ads/GA4 can
      // dedupe even if the event were ever sent twice.
      if (isReceivedSubmission(response.status, data) && !looksAutomated && !analyticsSubmittedRef.current) {
        analyticsSubmittedRef.current = true;
        trackEvent("form_submit", { ...analyticsOrigin, category_id: selectedCategory?.id, service_id: selectedService?.id, event_id: idempotencyKey });
      }
      if (data.status === "invalid") {
        focusErrorsRef.current = true;
        setErrors(data.errors);
        setSubmitting(false);
        return;
      }
      setResult(data);
    } catch {
      focusErrorsRef.current = true;
      setErrors({ form: "We couldn't confirm whether your request arrived. You can press Send Request again; repeating it will not create a duplicate. If it keeps failing, please call us." });
      setSubmitting(false);
    }
  }

  const firstName = draft.fullName.trim().split(/\s+/)[0] || "there";

  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/55 backdrop-blur-md motion-safe:animate-[fade-slide_200ms_ease-out] sm:items-center sm:p-4"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={headingId}
        className="booking-dialog flex max-h-[96dvh] w-full flex-col overflow-hidden rounded-t-hero border border-steel bg-surface shadow-hero motion-safe:animate-[fade-slide_240ms_ease-out] sm:max-h-[92dvh] sm:w-[600px] sm:rounded-hero"
      >
        <div className="booking-dialog-header flex shrink-0 items-start justify-between gap-4 border-b border-steel bg-brand-soft px-5 py-4 sm:px-7 sm:py-5">
          <div>
            <p className="eyebrow">{result ? (result.ok ? "Request sent" : "Request not sent") : "Book Now"}</p>
            <h2 ref={resultHeadingRef} tabIndex={-1} id={headingId} className="mt-1.5 text-xl font-semibold tracking-[-0.02em] text-navy sm:mt-2 sm:text-2xl">
              {result ? (result.ok ? "Request received." : "We couldn't send this.") : "Let’s get your request started."}
            </h2>
            {!result && contextLabel && <p className="mt-1.5 text-xs font-semibold text-brand-primary sm:text-sm">Regarding: {contextLabel}</p>}
          </div>
          <button ref={closeButtonRef} type="button" onClick={onClose} aria-label="Close" className="grid size-12 shrink-0 place-items-center rounded-control bg-surface/70 text-navy transition-colors hover:bg-surface">
            <CloseIcon className="size-5" />
          </button>
        </div>

        <div className="booking-fields min-h-0 overflow-y-auto overscroll-contain px-5 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-7">
          {result ? (
            <div>
              <p className="rounded-panel border border-steel bg-page-bg p-4 text-sm leading-6 text-slate sm:p-5">
                {result.ok
                  ? `Thanks, ${firstName}. We received your service request and someone from our team will reach out shortly.`
                  : result.message}
              </p>
              {contact.phoneHref && (
                <a data-analytics-placement="booking_form" href={contact.phoneHref} className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-control bg-copper px-6 text-sm font-semibold text-white sm:mt-5 sm:min-h-12">
                  Call {contact.phone} now
                </a>
              )}
              <button type="button" onClick={onClose} className="mt-3 inline-flex min-h-12 w-full items-center justify-center rounded-control border border-steel px-6 text-sm font-semibold text-navy hover:border-navy sm:min-h-12">
                Close
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate aria-busy={submitting} onChangeCapture={(event) => {
              if (!event.nativeEvent.isTrusted || analyticsStartedRef.current) return;
              analyticsStartedRef.current = true;
              trackEvent("form_start", { ...analyticsOrigin, category_id: selectedCategory?.id, service_id: selectedService?.id });
            }}>
              {errors.form && <p role="alert" tabIndex={-1} className="mb-3 rounded-control border-l-2 border-copper bg-page-bg px-4 py-2.5 text-sm font-semibold text-navy">{errors.form}</p>}
              <div className="mb-5">
                <label htmlFor="bn-service" className="mb-2 block text-sm font-bold text-navy">Service needed <span className="font-normal text-slate">Optional</span></label>
                <select id="bn-service" className={fieldClass} value={selection} onChange={(event) => {
                  const value = event.target.value;
                  if (event.nativeEvent.isTrusted && value !== selection) {
                    const category = primaryServices.find(item => item.id === value || item.children.some(service => service.id === value));
                    const service = category?.children.find(item => item.id === value);
                    trackEvent("service_select", { placement: "booking_form", initiator: "picker", category_id: category?.id, service_id: service?.id });
                  }
                  setSelection(value);
                }}>
                  <option value="">Help me choose</option>
                  {primaryServices.map((category) => <optgroup key={category.id} label={category.name}><option value={category.id}>{category.name} — general request</option>{category.children.map((service) => <option key={service.id} value={service.id}>{service.name}</option>)}</optgroup>)}
                </select>
              </div>
              {/* Honeypot: off-screen, `inert` (not focusable, not in the accessibility
                  tree) and aria-hidden, so people and assistive tech never reach it. Real
                  users leave it empty; form-filling bots populate it. Do not give it a
                  visible label or remove `inert`. Outside the grid so layout is unaffected. */}
              <div aria-hidden="true" inert style={{ position: "absolute", left: "-10000px", width: "1px", height: "1px", overflow: "hidden" }}>
                <input ref={honeypotRef} type="text" name={HONEYPOT_FIELD} defaultValue="" tabIndex={-1} autoComplete="off" />
              </div>
              <div className="grid grid-cols-2 gap-x-4 gap-y-4">
                <div className="col-span-2">
                  <Field label="Full Name" htmlFor="bn-fullName" error={errors.fullName}>
                    <input id="bn-fullName" aria-invalid={Boolean(errors.fullName)} aria-describedby={errors.fullName ? "bn-fullName-error" : undefined} required autoComplete="name" className={fieldClass} value={draft.fullName} onChange={(event) => update("fullName", event.target.value)} />
                  </Field>
                </div>
                <Field label="Phone number" htmlFor="bn-phone" error={errors.phone}>
                  <input id="bn-phone" aria-invalid={Boolean(errors.phone)} aria-describedby={errors.phone ? "bn-phone-error" : undefined} required type="tel" inputMode="tel" autoComplete="tel" className={fieldClass} value={draft.phone} onChange={(event) => update("phone", event.target.value)} />
                </Field>
                <Field label="ZIP code" htmlFor="bn-zip" error={errors.zipCode}>
                  <input id="bn-zip" aria-invalid={Boolean(errors.zipCode)} aria-describedby={errors.zipCode ? "bn-zip-error" : undefined} required inputMode="numeric" autoComplete="postal-code" maxLength={5} className={fieldClass} value={draft.zipCode} onChange={(event) => update("zipCode", event.target.value.replace(/\D/g, ""))} />
                </Field>
                <div className="col-span-2">
                  <Field label="Email address" htmlFor="bn-email" optional error={errors.email}>
                    <input id="bn-email" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "bn-email-error" : undefined} type="email" autoComplete="email" className={fieldClass} value={draft.email} onChange={(event) => update("email", event.target.value)} />
                  </Field>
                </div>
                <div className="col-span-2">
                  <Field label="Tell us what's going on" htmlFor="bn-message" error={errors.message}>
                    <textarea id="bn-message" aria-invalid={Boolean(errors.message)} aria-describedby={errors.message ? "bn-message-error" : undefined} required rows={2} maxLength={1200} className={`${fieldClass} min-h-28 resize-y py-3`} value={draft.message} onChange={(event) => update("message", event.target.value)} placeholder="What's happening, and with what system or appliance?" />
                  </Field>
                </div>
              </div>

              {/* Consent wording must stay optional (never required to submit) and must not
                  claim marketing consent. Do not replace it with language copied from a
                  reference site; change it only with the business owner's approval. */}
              <label className="mt-3 flex cursor-pointer items-start gap-2.5 min-h-11 text-sm leading-6 text-slate sm:mt-4">
                <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-navy" checked={draft.serviceTextConsent} onChange={(event) => update("serviceTextConsent", event.target.checked)} />
                I agree that my phone number may be used for service-request text communication. This is not marketing consent.
              </label>

              <div className="booking-submit-bar">
              <button type="submit" disabled={submitting} className="inline-flex min-h-12 w-full items-center justify-center rounded-control bg-brand-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-navy disabled:cursor-wait disabled:opacity-60">
                {submitting ? "Sending…" : "Send Request"}
              </button>
              <p className="mt-2 text-xs leading-5 text-slate">Apex coordinates requests with independent service professionals. Sending this does not confirm an appointment. Availability is confirmed when Apex follows up. See our <a href="/privacy-policy" target="_blank" rel="noopener" className="font-semibold text-navy underline underline-offset-2">Privacy Policy</a> and <a href="/terms" target="_blank" rel="noopener" className="font-semibold text-navy underline underline-offset-2">Terms</a>.</p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, optional, error, children }: { label: string; htmlFor: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  const errorId = `${htmlFor}-error`;
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-bold text-navy sm:text-sm">
        {label}
        {optional && <span className="ml-2 font-normal text-slate">Optional</span>}
      </label>
      {children}
      {error && <p role="alert" id={errorId} className="mt-1.5 border-l-2 border-copper pl-3 text-xs font-semibold text-navy sm:text-sm">{error}</p>}
    </div>
  );
}
