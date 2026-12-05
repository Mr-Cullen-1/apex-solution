"use client";

import { useEffect } from "react";
import { captureAttributionFromLocation, isAttributionCaptureEnabled } from "./attribution";

/** Stores ad click IDs / UTM parameters from the landing URL for the session so
 * the booking request can carry them. Renders nothing and never touches the
 * analytics dataLayer.
 *
 * Off unless NEXT_PUBLIC_ANALYTICS_READY=true (the same build-time switch that
 * gates the GTM/GA4 loader), so nothing about an ad click is kept before the
 * owner has declared advertising measurement ready. The variable is referenced
 * literally so Next inlines it into the client bundle.
 *
 * Mounted in the public marketing layout (not the root layout) so admin pages
 * never capture. It runs before BookNowUrlSync strips ?book=/?campaign= params.
 *
 * Google Ads final URLs must point at the real page (for example
 * /services/cooling?gclid=...), never at /l/<token>: that route redirects and
 * deliberately drops the query string, which would discard the click ID. */
export function AttributionCapture() {
  useEffect(() => {
    if (!isAttributionCaptureEnabled(process.env.NEXT_PUBLIC_ANALYTICS_READY)) return;
    captureAttributionFromLocation();
  }, []);
  return null;
}
