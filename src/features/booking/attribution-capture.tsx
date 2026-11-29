"use client";

import { useEffect } from "react";
import { captureAttributionFromLocation } from "./attribution";

/** Stores ad click IDs / UTM parameters from the landing URL for the session so
 * the booking request can carry them. Renders nothing and never touches the
 * analytics dataLayer: analytics sees origin + pathname only.
 *
 * Mounted in the public marketing layout (not the root layout) so admin pages
 * never capture. It runs before BookNowUrlSync strips ?book=/?campaign= params.
 *
 * Google Ads final URLs must point at the real page (for example
 * /services/cooling?gclid=...), never at /l/<token>: that route redirects and
 * deliberately drops the query string, which would discard the click ID. */
export function AttributionCapture() {
  useEffect(() => { captureAttributionFromLocation(); }, []);
  return null;
}
