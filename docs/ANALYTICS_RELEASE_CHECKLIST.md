# Analytics staging release checklist

Status: **BLOCKED on GTM/GA4 account access and owner privacy decisions. Do not publish this container or enable Ads during remediation.**

The application no longer loads GTM by default. Set `NEXT_PUBLIC_ANALYTICS_READY=true`, `NEXT_PUBLIC_GTM_ID`, and `NEXT_PUBLIC_GA4_ID` only in isolated staging after the following configuration is prepared. These are build-time variables. Keep production unchanged.

## Workspace configuration

`analytics/gtm-workspace-draft.json` is a review/import candidate, not a verified GTM export. Import into a new staging workspace/container and resolve import validation there. Replace the draft measurement ID with an isolated test stream. Do not merge alongside the old initialization tag: replace/disable that tag and any duplicate GA4 event, history, form-submit, or click tags in the workspace.

The draft has one Google tag on `apex_analytics_init`, one GA4 event tag forwarding the six existing custom events, and one manual `page_view` tag on `apex_page_view`. All triggers require `analytics_allowed=true`. All tags explicitly set sanitized `page_location`, blank `page_referrer`, allowlisted `page_path`, and fixed non-personal page title. No URL, referrer, DOM text, form field, user ID or customer-data variables may be added.

In GA4 stream settings disable **all enhanced measurement** for this implementation, especially automatic history page views, form interactions and site search. Disable automatic user-provided data collection in the Google tag. `send_page_view=false` alone does not disable enhanced history events. The old published container is unsafe to re-enable without these steps.

## Conversion definitions

| Frontend event | GA4 event | Intended use |
|---|---|---|
| booking_click | booking_click | Funnel diagnostic, not a conversion |
| form_start | form_start | Funnel diagnostic; custom owner only |
| form_submit | form_submit | Primary booking key event, only `form_id=book_now`, after HTTP 201 + received. Use a filtered GA4 derived `booking_request_received` key event if other forms share the property; import only one booking action into Ads. |
| phone_click | phone_click | Secondary call-intent action; never represent it as an answered/qualified call |
| contact_click | contact_click | Secondary contact intent; segment email/SMS/contact-page, do not count contact-page navigation as a lead |
| service_select | service_select | Funnel diagnostic, not a conversion |

Actual answered/missed calls belong to Quo operational tracking. A primary qualified-call conversion requires an approved qualification rule, deduplication and attributable click/call IDs; that is not established by a telephone-link click. Do not import both a raw event and its derived booking key event as primary conversions. Owner must decide consent, retention and advertising-data use before activation. No assumed consent policy is embedded here.

## Required evidence before activation

- GTM Preview: exactly one tag per intended event; zero automatic `form_start`/`form_submit`; exactly one `page_view` per public pathname, none for query-only changes.
- GA4 DebugView: all six names/allowlisted parameters; booking success once; invalid/network-error responses zero submission events. Enable debug only in the isolated workspace, not in production code.
- Network inspection with synthetic query/hash/referrer/customer markers: none in any collection request, including automatic session/engagement events.
- Direct and client navigation to `/admin/login`, `/review`, `/l/<test-token>`, unknown URLs and the admin hostname: no collection. Test navigation back to public pages too. Private routes set the GA disable flag; the stream's enhanced measurement must remain disabled.
- Consent behavior approved by owner and tested with the chosen consent implementation before setting the readiness flag.
- Compare event counts to approved staging records, then retain screenshots/export version and tester/date. Account configuration and DebugView remain NOT VERIFIED until this evidence exists.

Removing query/referrer values intentionally sacrifices automatic campaign/referrer attribution. No GCLID/UTM persistence or offline-conversion attribution is claimed; design that separately with owner privacy approval before paid bidding relies on it.

References: [Google manual pageviews](https://developers.google.com/analytics/devguides/collection/ga4/views), [enhanced measurement](https://support.google.com/analytics/answer/9216061), [configuration fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config).

## Addendum, November 28, 2026: blog routes and ad click IDs

**Blog pages are now analytics-eligible.** `src/features/analytics/events.ts` allows `/blog`, `/blog/category/<id>` and `/blog/<slug>` by pattern (lowercase letters, digits and single hyphens per segment, at most 120 characters; `/blog/category` alone is excluded because it is not a page). New articles need no analytics change. Booking events from the article call-to-action (`placement=public_content`) are no longer dropped. Still excluded: `/privacy-policy`, `/terms`, `/book`, `/resources*` (these redirect), `/admin*`, the admin hostname, `/review*`, `/l/*`, every other unknown path, and any path with a trailing slash, an extra segment, uppercase or encoded characters. The query string and hash are never read, so `page_location` stays origin + pathname.

Added evidence to collect for blog pages before activation: in GTM Preview, one `apex_page_view` per blog navigation (including `/blog` to an article and back), `booking_click` / `form_start` / `form_submit` from an article CTA with `form_id=book_now`, and no `gclid`, `utm_*` or other query values in any collection request when the article is opened from an ad URL. The GTM draft sends the sanitized `page_path` variable and has no path regular expression of its own, so no draft change is needed; confirm that in the imported workspace.

> **Superseded in part on December 4, 2026.** `page_location` now carries the allowlisted ad parameters (`gclid`, `gbraid`, `wbraid`, `utm_*`), re-validated, and nothing else from the query or hash; `page_referrer` stays blank and the signal settings are unchanged. Statements below that say ad parameters are "deliberately not added to ... `page_location`", that GA4 "will not see ad click IDs", or that automatic campaign attribution is sacrificed describe the earlier state. The evidence item "no `gclid`, `utm_*` or other query values in any collection request" now reads: only the allowlisted parameters may appear in `dl`/`page_location`; everything else must be absent. The Ads conversion tags, linker and key-event steps are in [GOOGLE_ADS_CONVERSION_SETUP.md](GOOGLE_ADS_CONVERSION_SETUP.md).

**Click IDs and UTM parameters are stored with the booking, not in analytics.** `gclid`, `gbraid`, `wbraid` and `utm_*` are kept in `sessionStorage` and sent only to `POST /api/book-now`, then stored on `service_requests.attribution` (see [BOOKING_PROTECTION.md](BOOKING_PROTECTION.md)). They are deliberately not added to the dataLayer, `page_location` or `page_referrer`, so the earlier statement that automatic campaign/referrer attribution in GA4 is sacrificed still holds, and GA4 will not see ad click IDs through this site's tags. Google Ads conversion counting through GA4 import is therefore still unverified, and Google may not be able to match GA4 sessions to ad clicks. What this change does enable is capturing the click ID per lead so an offline-conversion upload can be built later.

Not done and not claimed: no offline-conversion upload, no GCLID retention policy, no consent gate in front of the `sessionStorage` write. Owner decisions still required: whether storing click IDs/UTMs before or without consent is acceptable, retention for `service_requests.attribution`, and the privacy-policy wording. Auto-tagging must be on in Google Ads and final URLs must point at real pages, never `/l/<token>`.

## Addendum, November 30, 2026: staging test container evidence

**Setup (isolated from production).** A separate GTM container "Apex staging" (`GTM-WG7Z7WMC`) and a separate GA4 property "Apex Staging" with one web stream (`G-BT6FENJP8D`, enhanced measurement off). `gtm-workspace-draft.json` was imported into that container after replacing the measurement ID: **the draft in this repository still names the production stream `G-50J6LW5JET`; always replace it before importing anywhere**. The three public build variables (`NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_ANALYTICS_READY=true`) exist only for Preview on the `staging` branch; Production has no `NEXT_PUBLIC_ANALYTICS_READY`, so production analytics stays off. The production container and the production GA4 stream were not touched or published.

**Evidence observed by the assistant.** The staging JavaScript bundle contains the two staging IDs and none of the production or auto-created Google tag IDs, and the readiness condition is compiled in as true. In GTM Preview (Tag Assistant screenshots) the sequence `apex_analytics_init`, `apex_page_view`, `booking_click`, `form_start`, `service_select`, `form_submit`, `phone_click`, `contact_click` appeared, the Google tag fired once per full page load, the manual page view tag fired once per `apex_page_view` (6 of 6), the custom events tag fired once per functional event (10 of 10), and no tag was left unfired. One real booking from the browser produced exactly one new request row (`APEX005`) and exactly one `form_submit`.

**Evidence reported by the owner and not independently seen by the assistant.** Outgoing request parameters (`page_location` without query or hash, blank `page_referrer`, fixed title); no extra `page_view` for a query-only change; no `apex_page_view` and no collection request on `/admin/login`, `/review`, `/l/<test-token>` and an unknown URL; no `form_submit` for an invalid form; events visible in GA4 DebugView. Screenshots were not retained in the repository; store them with the release record before relying on this.

**Still open.** Owner decisions on consent, retention and use of advertising data (the loader has no consent gate); the production container import and publish; Google Ads conversion import and the click-ID limitation described above. Production analytics, tracking and Ads remain NOT activated and the Ads decision remains NO-GO.
