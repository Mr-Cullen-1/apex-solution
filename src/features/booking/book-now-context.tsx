"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { findServiceContext, getCategoryById } from "./model";
import { BookNowModal } from "./book-now-modal";
import { primaryServices } from "@/content/services";
import { trackEvent, type BookingOrigin } from "@/features/analytics/events";
import { attributionQueryString } from "./attribution";

type OpenOptions = { categoryId?: string; serviceId?: string; offer?: boolean; issue?: string; campaignToken?: string } & BookingOrigin;
type BookNowContextValue = {
  open: (options: OpenOptions) => void;
  isOpen: boolean;
  homeCategoryId: string;
  setHomeCategoryId: (categoryId: string) => void;
};

const BookNowContext = createContext<BookNowContextValue | null>(null);

export function useBookNow() {
  const context = useContext(BookNowContext);
  if (!context) throw new Error("useBookNow must be used within BookNowProvider");
  return context;
}

export function BookNowProvider({ children }: { children: React.ReactNode }) {
  // `nonce` is bumped on every open() call and used as the modal's React key,
  // so each open mounts a fresh instance with a clean form — no reset-on-open
  // effect required.
  const [state, setState] = useState<{ isOpen: boolean; nonce: number } & OpenOptions>({ isOpen: false, nonce: 0, placement: "query", initiator: "query" });
  const [homeCategoryId, setHomeCategoryId] = useState(primaryServices[0].id);

  const open = useCallback((options: OpenOptions) => {
    if (options.initiator !== "query") {
      trackEvent("booking_click", { placement: options.placement, initiator: options.initiator, category_id: options.categoryId, service_id: options.serviceId });
    }
    setState((current) => ({ isOpen: true, nonce: current.nonce + 1, ...options }));
  }, []);
  const close = useCallback(() => setState((current) => ({ ...current, isOpen: false })), []);

  const value = useMemo(() => ({ open, isOpen: state.isOpen, homeCategoryId, setHomeCategoryId }), [open, state.isOpen, homeCategoryId]);

  return (
    <BookNowContext.Provider value={value}>
      {children}
      <BookNowModal
        key={state.nonce}
        isOpen={state.isOpen}
        categoryId={state.categoryId}
        serviceId={state.serviceId}
        offer={state.offer}
        issue={state.issue}
        campaignToken={state.campaignToken}
        analyticsOrigin={{ placement: state.placement, initiator: state.initiator }}
        onClose={close}
      />
      <Suspense fallback={null}>
        <BookNowUrlSync open={open} />
      </Suspense>
    </BookNowContext.Provider>
  );
}

/** Makes old /book?service=... links (and any ?book=1 link) open the modal
 * automatically, then strips the booking query so back/refresh doesn't reopen
 * it (allowlisted ad parameters are kept). */
function BookNowUrlSync({ open }: { open: (options: OpenOptions) => void }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    const shouldOpen = searchParams.has("book") || searchParams.has("service") || searchParams.has("category") || searchParams.has("campaign");
    if (!shouldOpen) return;

    const serviceId = searchParams.get("service") ?? "";
    const categoryId = searchParams.get("category") ?? "";
    const offer = searchParams.get("offer") === "1";
    const campaignToken = searchParams.get("campaign") ?? undefined;
    const serviceContext = serviceId ? findServiceContext(serviceId) : undefined;
    const category = !serviceContext && categoryId ? getCategoryById(categoryId) : undefined;

    open({
      placement: "query",
      initiator: "query",
      serviceId: serviceContext?.service.id,
      categoryId: serviceContext?.category.id ?? category?.id,
      offer,
      campaignToken,
    });

    // Drop the booking parameters but keep the allowlisted ad parameters, so the
    // click ID is still in the URL when the Google Ads Conversion Linker loads.
    router.replace(pathname + attributionQueryString(searchParams.toString()), { scroll: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}
