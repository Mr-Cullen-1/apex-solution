# Owner information and approval required

The old Privacy Policy and Terms URLs returned 404 because no corresponding App Router pages existed. New `/privacy-policy` and `/terms` are explicit draft structures, noindex and excluded from the sitemap. They are not operative policies and do not make the site legally ready. No effective date, jurisdiction, contractual guarantees or retention promises have been invented.

Obtain written owner-approved copy and facts for:

- Legal operator name, DBA relationship, business address where applicable, support contact and monitored privacy contact.
- Apex's exact role versus independent service providers; recipient identities/categories, responsibility and sharing arrangements.
- Confirmed fields/purposes, cookies and analytics/advertising vendors, consent choices, user-provided-data use, rights handling, deletion and retention schedules.
- Call/SMS practices, recording and consent wording if applicable; whether Quo records any calls; marketing versus operational communications.
- Diagnostic fees and offer conditions, estimates, cancellations/refunds, payment recipient, warranties, liability and dispute terms approved by the owner's legal reviewer.
- Applicable service jurisdictions, licenses/insurance/credentials and permission for public claims/reviews. Verify public phone, hours and availability promises.

Approval must identify the approver, exact content/version and approval date. Then replace the draft content, remove pending labels and reconsider indexing. Do not simply remove the warning or noindex from these empty structures. Independent legal/compliance review and production deployment are outside this remediation.

## Advertising, analytics and conversion decisions (added December 5, 2026)

This file lists choices the code makes a **technical default** for, but which are the business owner's (and, where applicable, counsel's) to approve. The repository does not decide them and nothing here is legal advice. Resolve each, then record the decision and date next to it.

Related: [LEGAL.md](LEGAL.md) (current privacy/terms drafts, not lawyer-reviewed), [GOOGLE_ADS_CONVERSION_SETUP.md](GOOGLE_ADS_CONVERSION_SETUP.md), [ANALYTICS_RELEASE_CHECKLIST.md](ANALYTICS_RELEASE_CHECKLIST.md).

### Storing Google Ads click IDs and campaign parameters

**Needs approval wording before it is relied on.** With `NEXT_PUBLIC_ANALYTICS_READY=true`, a visit that arrives with an ad parameter (`gclid`, `gbraid`, `wbraid`, `utm_*`) causes the site to:

1. keep those values, the landing pathname and the referring host in the visitor's browser `sessionStorage` (cleared when the tab closes);
2. attach them to a booking request, which stores them in `service_requests.attribution` (Supabase), shows them in the admin request page and sends a one-line summary (never the click ID value) to the internal Telegram chat;
3. put the allowlisted parameters in the `page_location` sent to GA4;
4. (after GTM setup) let the Google Ads Conversion Linker store the click ID in a first-party cookie.

Open questions for the owner/counsel:

- Is storing click IDs/UTMs, in the browser and in the database, acceptable **before or without** a consent choice? The code has no consent gate other than the readiness flag; it embeds no consent policy.
- Retention for `service_requests.attribution`: none is implemented, so values stay as long as the request row.
- Privacy-policy wording. The current draft says analytics run with Google signals and ad personalization disabled and does not mention ad click IDs, the Google Ads conversion tag, the conversion cookie, or storing campaign data with a request. Wording must be added and approved before the campaign relies on this; the draft copy was **not** changed by the attribution work.
- Whether click IDs may later be used for offline conversion upload (not built).

### Sending ad parameters to GA4 (`page_location`)

Previously `page_location` was origin + pathname only. It now includes the eight allowlisted ad parameters so GA4 can attribute sessions to ad clicks. Confirm this is acceptable, including how it interacts with `allow_google_signals` and `allow_ad_personalization_signals`, which remain `false`. Changing those two settings is a separate approval and was not done.

### Conversion measurement

- Whether Google Ads conversion measurement runs without a consent mechanism, and how Google's consent requirements for your audience apply. No consent behavior is implemented.
- **Enhanced Conversions with hashed customer data: not approved, not enabled.** Needs explicit approval, wording and a separately scoped implementation.
- `form_submit`'s `event_id` is the form's random idempotency UUID; it also exists in the database. It is not personal data on its own but links an ad conversion to a stored request for anyone with database access. Confirm that is acceptable.

### Bot protection

The spam guard drops suspected bot submissions silently and replies with a success-looking response; those requests are not stored. Confirm that a rare false positive (a person who submits within 2.5 s, or a form left open across a deployment) being told "received" without a record is acceptable, or ask for a server-issued signed timestamp instead. See [BOOKING_PROTECTION.md](BOOKING_PROTECTION.md).
