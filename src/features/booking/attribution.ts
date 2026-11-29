/** Paid-click and campaign attribution for booking requests.
 *
 * Isomorphic on purpose (no "server-only"): the browser uses the same
 * whitelist to decide what to keep, and the server uses it again to decide
 * what to trust. The server never relies on the client having filtered.
 *
 * Privacy boundary: this data goes ONLY to the booking API -> service_requests
 * (admin + Telegram). It must never be copied into the analytics dataLayer,
 * page_location, page_referrer or any URL. See docs/BOOKING_PROTECTION.md.
 */

export const clickIdKeys = ["gclid", "gbraid", "wbraid"] as const;
export const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;
export const attributionKeys = [...clickIdKeys, ...utmKeys] as const;

export type AttributionKey = typeof attributionKeys[number];
export type Attribution = Partial<Record<AttributionKey, string>>;

export const ATTRIBUTION_MAX_VALUE_LENGTH = 200;
// Google click IDs are URL-safe base64-like tokens.
const clickIdPattern = /^[A-Za-z0-9_-]+$/;
// UTM values are free text chosen by whoever built the ad URL. Letters, digits,
// space and common URL punctuation only; no markup, quotes, control or
// non-ASCII characters. A value with anything else is dropped, never "cleaned",
// so stored data is either exactly what the URL carried or absent.
const utmPattern = /^[A-Za-z0-9 _\-.~+:/|,()]+$/;

const keySet: ReadonlySet<string> = new Set(attributionKeys);
const clickIdSet: ReadonlySet<string> = new Set(clickIdKeys);

function cleanValue(key: AttributionKey, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > ATTRIBUTION_MAX_VALUE_LENGTH) return null;
  return (clickIdSet.has(key) ? clickIdPattern : utmPattern).test(trimmed) ? trimmed : null;
}

/** Strict whitelist: known keys only, own properties only, string values only,
 * bounded length and charset. Anything else is silently ignored; an invalid
 * attribution never blocks an otherwise-valid lead. Accepts any value (a
 * parsed JSON body, a jsonb column, sessionStorage content). */
export function normalizeAttribution(value: unknown): Attribution {
  const result: Attribution = {};
  if (!value || typeof value !== "object" || Array.isArray(value)) return result;
  for (const key of Object.keys(value)) {
    if (!keySet.has(key)) continue;
    const cleaned = cleanValue(key as AttributionKey, (value as Record<string, unknown>)[key]);
    if (cleaned) result[key as AttributionKey] = cleaned;
  }
  return result;
}

export function hasAttribution(attribution: Attribution): boolean {
  return Object.keys(attribution).length > 0;
}

function hasClickId(attribution: Attribution): boolean {
  return clickIdKeys.some((key) => Boolean(attribution[key]));
}

/** Reads only whitelisted parameters from a query string. */
export function attributionFromSearch(search: string): Attribution {
  let params: URLSearchParams;
  try { params = new URLSearchParams(search); } catch { return {}; }
  const raw: Record<string, string> = {};
  for (const key of attributionKeys) {
    const value = params.get(key);
    if (value !== null) raw[key] = value;
  }
  return normalizeAttribution(raw);
}

/** Decides what the session keeps after a page load. A landing URL that carries
 * any attribution parameter starts a new touch and replaces the stored one,
 * EXCEPT that a stored paid click ID is never displaced by a touch that has no
 * click ID of its own (e.g. a later utm-only link in the same session). A URL
 * with no parameters never changes the stored value. Pure, for testing. */
export function mergeAttribution(stored: Attribution, incoming: Attribution): Attribution {
  if (!hasAttribution(incoming)) return stored;
  if (hasClickId(stored) && !hasClickId(incoming)) return stored;
  return incoming;
}

const STORAGE_KEY = "apex_attribution";

/** Browser only. Every storage access is guarded: private windows and blocked
 * site data throw, and attribution must never break a page or a booking. */
export function captureAttributionFromLocation(): void {
  try {
    const incoming = attributionFromSearch(window.location.search);
    if (!hasAttribution(incoming)) return;
    const next = mergeAttribution(readStoredAttribution(), incoming);
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage unavailable: the booking proceeds without attribution.
  }
}

export function readStoredAttribution(): Attribution {
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    return raw ? normalizeAttribution(JSON.parse(raw)) : {};
  } catch {
    return {};
  }
}

/** One short human line for Telegram and admin, e.g.
 * "google / cpc · campaign: spring-hvac · gclid". Click-ID VALUES are never
 * included, only which kind was captured. Returns null when nothing is stored. */
export function formatAttributionSummary(value: unknown): string | null {
  const attribution = normalizeAttribution(value);
  if (!hasAttribution(attribution)) return null;
  const origin = [attribution.utm_source, attribution.utm_medium].filter(Boolean).join(" / ");
  const clickIds = clickIdKeys.filter((key) => attribution[key]).join(", ");
  const parts = [
    origin,
    attribution.utm_campaign ? `campaign: ${attribution.utm_campaign}` : "",
    clickIds,
  ].filter(Boolean);
  return parts.join(" · ").slice(0, 300);
}
