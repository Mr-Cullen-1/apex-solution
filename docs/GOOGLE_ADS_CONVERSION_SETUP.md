# Google Ads conversion setup

Status: **code is ready; GTM, Google Ads and GA4 are NOT configured by this repository and nothing here has been verified against a live account.** Every ID below is a placeholder. Do not paste real IDs into this file or into code; they belong only in the GTM/Ads accounts and in the build environment.

Related: [ANALYTICS_RELEASE_CHECKLIST.md](ANALYTICS_RELEASE_CHECKLIST.md) (container hygiene, enhanced measurement), [BOOKING_PROTECTION.md](BOOKING_PROTECTION.md) (attribution storage, spam guard), [LEGAL_APPROVAL_REQUIRED.md](LEGAL_APPROVAL_REQUIRED.md) (owner decisions this depends on).

## What the site does now

| Piece | Behavior |
|---|---|
| Landing URL | Ads auto-tagging appends `gclid` (or `gbraid` / `wbraid`). Final URLs must be real pages such as `/services/cooling`, never `/l/<token>`: that route drops the query by design. |
| Ad touch capture | `AttributionCapture` stores the eight allowlisted parameters, the landing pathname and the referrer **host** in `sessionStorage` (first touch; a stored click ID is never replaced by a later utm-only visit). Only when `NEXT_PUBLIC_ANALYTICS_READY=true`. Nothing is stored for visits without an ad parameter. |
| Booking | The modal sends that touch as `attribution`; the server re-validates it, stores it in `service_requests.attribution`, and shows it in the admin request page and one Telegram line. |
| GA4 page context | `page_location` is `origin + pathname` plus **only** the allowlisted ad parameters, re-validated (fixed order: `gclid, gbraid, wbraid, utm_source, utm_medium, utm_campaign, utm_term, utm_content`). Other query data and the hash are dropped. `page_referrer` stays blank. `allow_google_signals`, `allow_ad_personalization_signals` and `send_page_view` are unchanged (`false`). |
| URL sync | When a link opens the booking modal (`?book=`, `?service=`, `?category=`, `?campaign=`) the app removes those parameters but **keeps the ad parameters**, so the Conversion Linker can still read the click ID. |
| `form_submit` | Pushed to the dataLayer only after `POST /api/book-now` returns HTTP 201 with `{ ok: true, status: "received" }` (`isReceivedSubmission`), once per open form. Validation errors, 429, 503, 500, network errors never fire it. |
| `event_id` | `form_submit` carries `event_id`: the form's random UUID (the same value the server stores as the idempotency key). A retry after a lost response reuses it. All other events send `event_id: null`. |

Known limitation: the spam guard answers bots with a success-looking 201 (it must not reveal itself), so a bot that runs the site's JavaScript still triggers `form_submit` in the browser. See BOOKING_PROTECTION.md. Review conversion counts against real `service_requests` rows.

## GTM steps (the container is not changed by this repo)

Work in a new GTM workspace; keep the existing triggers `analytics_allowed = true`. Do not add URL, referrer, DOM, form-field or user-data variables.

### 1. Data layer variable

Variables > New > **Data Layer Variable**: name `Apex - event_id`, Data Layer Variable Name `event_id`, version 2. (The GA4 event tag in `analytics/gtm-workspace-draft.json` does not forward `event_id`; adding it as an event parameter there is optional and not needed for Ads.)

### 2. Google Ads Conversion Linker (all pages)

Tags > New > **Conversion Linker**.

- Trigger: **All Pages** is the usual choice, but add the same condition the Google tag uses (`Apex - analytics_allowed` equals `true`) so it never runs on admin, review or `/l/` pages. If you use a Custom Event trigger for this, use `apex_analytics_init`.
- Leave "Enable linking across domains" off.
- Name: `Apex - Google Ads - Conversion Linker`.

The linker reads `gclid` from the page URL and stores it in a first-party cookie. The click ID is therefore still processed even though `page_referrer` is blank. Storing it needs the owner approvals in LEGAL_APPROVAL_REQUIRED.md.

### 3. Google Ads conversion action for leads (new)

In Google Ads: Goals > Conversions > New conversion action > **Website** > add manually (do not scan the URL).

- Goal/category: **Submit lead form** (or Book appointment if you prefer).
- Conversion name: `Booking request received`.
- Value: **Don't use a value** (or a fixed value if the owner decides one; none is established here).
- Count: **One** (a person submitting twice is one lead).
- Click-through window / attribution model: owner's choice; no value is assumed here.
- Primary action: **Yes** once verified (see step 7).

Google shows the Conversion ID and Label on the tag setup screen: `AW-XXXXXXXXX` and `LABEL`. Use them only inside GTM.

### 4. Google Ads Conversion Tracking tag

Tags > New > **Google Ads Conversion Tracking**.

- Conversion ID: `AW-XXXXXXXXX` (placeholder, copy from Ads).
- Conversion Label: `LABEL` (placeholder, copy from Ads).
- Conversion Value: leave empty (or per the decision above). Currency code only if a value is set.
- **Transaction ID: `{{Apex - event_id}}`**. This is the dedupe id: a repeated conversion with the same id is ignored.
- Trigger: new **Custom Event** trigger, Event name `form_submit` (exact match, no regex), with extra conditions `Apex - analytics_allowed` equals `true` and `Apex - form_id` equals `book_now`.
- Leave "Enhanced Conversions" off (see below).
- Name: `Apex - Google Ads - Conversion - Booking request received`.

### 5. Secondary conversion for phone clicks

In Ads create a second website conversion: category **Phone call lead** (or Contact), name `Phone click (secondary)`, value none, count **One**, and set **Include in "Conversions": No** so it is a **Secondary** action. A tap on a `tel:` link is call intent, not an answered or qualified call; do not use it for bidding.

In GTM, a second Google Ads Conversion Tracking tag with its own placeholder `AW-XXXXXXXXX` / `LABEL`, trigger Custom Event `phone_click` plus `Apex - analytics_allowed` equals `true`. No transaction id is needed (`event_id` is null for this event).

### 6. GA4 key event

GA4 Admin > Events: after `form_submit` appears, switch **Mark as key event** on. Keep it restricted to this form: if other forms ever share the property, use a filtered derived event as described in ANALYTICS_RELEASE_CHECKLIST.md instead. Keep `phone_click` unmarked or as a separate, clearly secondary key event.

### 7. The old `/contact` page-load conversion

`Отправка формы для потенциальных клиентов` (conversion id `7923611452`) fires on a URL page-load rule for `/contact`. The booking form is a modal, so that action counts page views, not leads.

1. Leave it running while the new action collects data (it keeps the campaign's history comparable).
2. After the new `Booking request received` action shows recorded conversions in Google Ads (Goals > Conversions > the action's status, and the Diagnostics tab), set the old action to **Secondary** (Include in "Conversions": No), or remove it.
3. Do not leave both Primary: bidding would count one lead twice, and the old one counts non-leads.

Until step 2, campaign "Conversions" columns overstate leads. This repository cannot make that change.

### Enhanced Conversions (option, off)

Enhanced Conversions would send hashed customer data (such as email or phone) with the conversion. It is **not enabled and the code does not expose any customer data to the dataLayer** (an existing test asserts no email address reaches it). Turning it on needs: explicit owner approval and privacy-policy wording, a new, deliberately scoped data layer field, and review of the hashing/consent flow. Do not enable it from the Ads UI "automatic collection" either; the checklist requires automatic user-provided data collection to stay off.

## Build environment (Vercel)

These are build-time variables; changing them requires a redeploy.

- `NEXT_PUBLIC_ANALYTICS_READY=true`
- `NEXT_PUBLIC_GTM_ID=GTM-XXXXXXX` (the repo's GTM container; keep the real value out of the repo)
- `NEXT_PUBLIC_GA4_ID=G-XXXXXXXXXX`
- `ATTRIBUTION_CONTEXT_STORAGE_READY=true` (server runtime variable) **only after** migration 2 is applied; see below

If `NEXT_PUBLIC_ANALYTICS_READY` is not exactly `true`, GTM does not load **and ad-touch capture is off**, so leads carry no attribution.

## Database rollout (must happen before the app deploy)

Two additive migrations carry attribution (plus `20261130120000_attribution_retention.sql`, which clears `attribution` after 180 days and does not conflict with them):

1. `20261128100000_service_request_attribution.sql`: `service_requests.attribution jsonb`, check constraint, and a new optional `p_attribution` argument on `book_now_create_request`.
2. `20261204100000_attribution_landing_context.sql`: widens the check constraint to allow `landing_path` and `referrer_host`.

Neither has been applied by this change, and this repository cannot tell which are already applied to your database.

1. Check what is applied: `npx supabase migration list --db-url "<postgres url>"` (or, in the SQL editor, `select version from supabase_migrations.schema_migrations order by 1;`). Both versions above should appear.
2. If either is missing, apply the pending ones in order from the project root: `npx supabase db push --db-url "<postgres url>"`. URL-encode special characters in the password and keep the URL out of the repository and shell history (for example in a gitignored file you delete afterwards).
3. Verify: `select pg_get_constraintdef(oid) from pg_constraint where conname = 'service_requests_attribution_shape';` should list `landing_path` and `referrer_host`.
4. The application can be deployed before or after migration 2: it writes `landing_path` / `referrer_host` to the database **only** when the server environment variable `ATTRIBUTION_CONTEXT_STORAGE_READY` is exactly `true` (default off, so a deploy cannot fail a paid-click lead). Set that variable in Vercel (runtime variable, no rebuild needed beyond a redeploy to pick it up) **only after** step 3 shows the widened constraint. Migration 1 (`p_attribution`) is still required before any deploy of this code line; it is already required by the code on `main`. Old code against the new database keeps working. Until the variable is set, the admin page and Telegram show the campaign, UTM and click-ID kind but no landing page / referring site (the browser still captures them).

Rollback: the migrations are additive. To undo only the context keys, re-create `service_requests_attribution_shape` without them (existing rows containing them would then violate the constraint; clear those keys first). Prefer rolling the application back instead.

## Manual verification checklist (NOT yet performed)

Use a test GTM workspace/Preview first; use a real ad click only after Preview passes.

- [ ] Open `https://<site>/services/cooling?gclid=TEST123&utm_source=google&utm_medium=cpc&utm_campaign=test&email=a@b.test` with the readiness flag on. In the browser console `sessionStorage.apex_attribution` holds `gclid`, `utm_*`, `landing_path`, and **no** `email`.
- [ ] **GTM Preview / Tag Assistant:** Conversion Linker fires on page load; the Google tag and GA4 page_view fire once; the dataLayer `page_location` contains `gclid=TEST123&utm_source=...` and not `email`. The `_gcl_aw` cookie is set.
- [ ] **Booking from a `?service=...&gclid=...` URL:** after the modal opens the address bar still has `gclid` and the booking parameters are gone.
- [ ] Submit a test booking (use an approved test phone number): the dataLayer gets exactly one `form_submit` after the success screen, with `event_id` equal to a UUID; the Ads Conversion Tracking tag fires once with that value as Transaction ID.
- [ ] Failure paths fire nothing: invalid ZIP, forced 429 (sixth attempt), offline network error.
- [ ] Press Send again after a simulated lost response: still one conversion.
- [ ] The request page in the admin shows the Campaign attribution card including landing page and referring site; Telegram shows one `📣 Campaign:` line with no click ID value; an organic booking shows neither.
- [ ] `phone_click`: tapping a `tel:` link fires only the secondary tag.
- [ ] No tags or collection requests on `/admin/*`, `/review/*`, `/l/*`, the admin hostname.
- [ ] **GA4 DebugView / Realtime:** the session shows the campaign source/medium and `form_submit` appears; mark it as a key event only after it does.
- [ ] **Google Ads > Goals > Conversions:** the new action's status moves from "No recent conversions"/"Unverified" to recording after a real or test conversion; open **Diagnostics** and resolve any tag or linker warning.
- [ ] Only after the new action records: set the old `/contact` page-load conversion to Secondary or remove it (step 7).
- [ ] Consent behavior, if the owner chooses a consent mechanism, tested before launch.

Anything in this list that is unchecked is unverified. Repository tests cover the code paths (`tests/analytics.test.cjs`, `tests/booking-attribution.test.cjs`, `tests/ads-conversion.test.cjs`), not GTM, GA4 or Google Ads.

## What counts as a lead (decision of 2026-12-05)

A lead is a submitted booking form or a real phone call. Visiting a page or tapping a phone link is not a lead.

| Conversion action | Role | Why |
| --- | --- | --- |
| Booking form submit (GTM `form_submit`) | Primary | Fires only on a successful submission |
| Calls from ads, 60 s or longer | Primary | Real conversation; needs the "Interactive phone numbers" terms accepted so Google forwarding numbers and call reporting work |
| Phone click (GTM `phone_click`) | Secondary | A tap on a `tel:` link on the site; observation only |
| Page load of `/contact` (old rule, ctId 7923611452) | Secondary | Counted every visitor to /contact as a lead |

Notes: a tap on the phone number inside the ad itself is billed as a click but is not a conversion unless the call lasts 60 s or more. The business number rings the real phone; the Quo webhook (see `QUO_CALL_TRACKING.md`) is the system of record for calls.
