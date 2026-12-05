/** Paid-click and campaign attribution for booking requests.
 *
 * Isomorphic on purpose (no "server-only"): the browser uses the same
 * whitelist to decide what to keep, and the server uses it again to decide
 * what to trust. The server never relies on the client having filtered.
 *
 * Privacy boundary: the stored touch (including landing_path / referrer_host)
 * goes ONLY to the booking API -> service_requests (admin + Telegram). The one
 * deliberate exception is `attributionQueryString`: the eight ad parameters
 * themselves (never the stored touch, never any other query data) may be
 * appended to the analytics `page_location` so GA4 can attribute the session.
 * See docs/GOOGLE_ADS_CONVERSION_SETUP.md and docs/BOOKING_PROTECTION.md.
 */

export const clickIdKeys = ["gclid", "gbraid", "wbraid"] as const;
export const utmKeys = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"] as const;
export const attributionKeys = [...clickIdKeys, ...utmKeys] as const;

/** Where the visit started. Only ever stored together with an ad touch, never
 * on its own: they say which page and which site sent the paid click. */
export const contextKeys = ["landing_path", "referrer_host"] as const;
export const storedAttributionKeys = [...attributionKeys, ...contextKeys] as const;

export type AttributionKey = typeof attributionKeys[number];
export type AttributionContextKey = typeof contextKeys[number];
export type StoredAttributionKey = AttributionKey | AttributionContextKey;
export type Attribution = Partial<Record<StoredAttributionKey, string>>;

export const ATTRIBUTION_MAX_VALUE_LENGTH = 200;
// Google click IDs are URL-safe base64-like tokens.
const clickIdPattern = /^[A-Za-z0-9_-]+$/;
// UTM values are free text chosen by whoever built the ad URL. Letters, digits,
// space and common URL punctuation only; no markup, quotes, control or
// non-ASCII characters. A value with anything else is dropped, never "cleaned",
// so stored data is either exactly what the URL carried or absent.
const utmPattern = /^[A-Za-z0-9 _\-.~+:/|,()]+$/;

// A site pathname only: starts with "/", no query, hash, encoding or spaces.
const landingPathPattern = /^\/(?!\/)[A-Za-z0-9/_.~-]{0,119}$/;
// A lowercase DNS hostname as URL.hostname returns it. No port, no path.
const referrerHostPattern = /^[a-z0-9](?:[a-z0-9.-]{0,98}[a-z0-9])?$/;

const keySet: ReadonlySet<string> = new Set(storedAttributionKeys);
const adKeySet: ReadonlySet<string> = new Set(attributionKeys);
const clickIdSet: ReadonlySet<string> = new Set(clickIdKeys);

function patternFor(key: StoredAttributionKey): RegExp {
  if (key === "landing_path") return landingPathPattern;
  if (key === "referrer_host") return referrerHostPattern;
  return clickIdSet.has(key) ? clickIdPattern : utmPattern;
}

function cleanValue(key: StoredAttributionKey, value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > ATTRIBUTION_MAX_VALUE_LENGTH) return null;
  return patternFor(key).test(trimmed) ? trimmed : null;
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
    const cleaned = cleanValue(key as StoredAttributionKey, (value as Record<string, unknown>)[key]);
    if (cleaned) result[key as StoredAttributionKey] = cleaned;
  }
  // Landing page / referrer describe an ad touch; without a click ID or UTM they
  // are just browsing data, which this feature does not collect.
  if (!Object.keys(result).some((key) => adKeySet.has(key))) return {};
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

/** "?gclid=...&utm_source=..." built ONLY from the eight validated ad parameters
 * of a query string, or "" when there are none. Every other parameter (email,
 * tokens, ?book=, ?campaign=, anything) is dropped. Used for the analytics
 * `page_location` and to keep the click ID in the address bar when the Book Now
 * URL sync removes its own parameters, so the Google Ads Conversion Linker can
 * still read it. */
export function attributionQueryString(search: string | undefined | null): string {
  const attribution = attributionFromSearch(search ?? "");
  const params = new URLSearchParams();
  for (const key of attributionKeys) {
    const value = attribution[key];
    if (value) params.set(key, value);
  }
  const query = params.toString();
  return query ? `?${query}` : "";
}

/** The ad-touch context stored next to the parameters: the landing pathname and
 * the referring site's HOST only (never its path or query). A referrer on the
 * site's own host is not a referral. Pure; pass the browser values in. */
export function touchContext(pathname: string, referrer: string, ownHostname: string): Attribution {
  const context: Attribution = {};
  if (landingPathPattern.test(pathname)) context.landing_path = pathname;
  try {
    const url = new URL(referrer);
    const host = url.hostname.toLowerCase();
    if ((url.protocol === "https:" || url.protocol === "http:") && host !== ownHostname.toLowerCase() && referrerHostPattern.test(host)) context.referrer_host = host;
  } catch {
    // Empty or malformed referrer: none recorded.
  }
  return context;
}

/** What may be written to the database. `landing_path` / `referrer_host` are
 * stored only when `contextStorageReady` is true, i.e. once migration
 * 20261204100000_attribution_landing_context.sql is confirmed applied: before
 * that, the database check constraint allows only the eight ad parameters and
 * would reject the whole booking. Off by default so deploying the code can
 * never fail a paid-click lead. Always re-normalizes. */
export function attributionForStorage(value: unknown, contextStorageReady: boolean): Attribution {
  const attribution = normalizeAttribution(value);
  if (contextStorageReady) return attribution;
  const result: Attribution = {};
  for (const key of attributionKeys) {
    const kept = attribution[key];
    if (kept) result[key] = kept;
  }
  return result;
}

/** Ad-touch capture is part of advertising measurement, so it follows the same
 * readiness switch as the analytics loader (NEXT_PUBLIC_ANALYTICS_READY). */
export function isAttributionCaptureEnabled(flag: string | undefined): boolean {
  return flag === "true";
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
    const params = attributionFromSearch(window.location.search);
    if (!hasAttribution(params)) return;
    const incoming = normalizeAttribution({ ...params, ...touchContext(window.location.pathname, document.referrer, window.location.hostname) });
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
 * "google / cpc · campaign: spring-hvac · gclid · landing: /services/cooling ·
 * via: www.google.com". Click-ID VALUES are never included, only which kind was
 * captured. Returns null when nothing is stored. */
export function formatAttributionSummary(value: unknown): string | null {
  const attribution = normalizeAttribution(value);
  if (!hasAttribution(attribution)) return null;
  const origin = [attribution.utm_source, attribution.utm_medium].filter(Boolean).join(" / ");
  const clickIds = clickIdKeys.filter((key) => attribution[key]).join(", ");
  const parts = [
    origin,
    attribution.utm_campaign ? `campaign: ${attribution.utm_campaign}` : "",
    clickIds,
    attribution.landing_path ? `landing: ${attribution.landing_path}` : "",
    attribution.referrer_host ? `via: ${attribution.referrer_host}` : "",
  ].filter(Boolean);
  return parts.join(" · ").slice(0, 300);
}
