# Production status and remaining steps (November 30, 2026)

Written after discovering that the release work had already reached `main`. Nothing in this document was executed against production by this session: only plain `GET` requests to public pages were made, and the owner ran one read-only SQL query in the production Supabase SQL editor. Advertising remains **NO-GO** until the gates below are closed.

## What happened

`main` and `staging` diverged. `main` (`4570da8`, equal to `origin/main`) received three commits after the shared base `3849927`:

- `f8a46a8`: the blog redesign plus the staging work brought over: booking protection, ad attribution, the public blog and admin blog editor, ZIP coverage, analytics wiring, the Next 16.4.6 dependency update and the four newest Supabase migrations. Deliberately left out: draft legal pages, staging-only assets, the preview noindex header.
- `d981028`: a "Need help?" prompt on blog pages and blog layout polish.
- `4570da8`: Privacy Policy and Terms of Service pages built from owner-supplied facts (`docs/LEGAL.md`). The commit itself states the copy is a draft not yet reviewed by a lawyer.

`staging` (`83b5473`) has 24 commits that `main` does not have and lacks those three commits. The old plan of one `staging` to `main` pull request is obsolete.

## Verified

| Item | Evidence |
|---|---|
| Production serves the new code | `GET` on the production site: `/`, `/privacy-policy`, `/terms`, `/blog`, `/services/cooling` all 200; sitemap lists 47 URLs including `/privacy-policy` and blog articles; `Permissions-Policy` header present. The exact deployed commit was inferred from the content, not read from Vercel. |
| Production is indexable | No `X-Robots-Tag`; `robots.txt` says `Allow: /`, `Disallow: /admin`, and names the sitemap. |
| Analytics is off in production | No Google Tag Manager script in the home page HTML (`NEXT_PUBLIC_ANALYTICS_READY` is not set in Production). |
| Production database matches the code | Read-only SQL run by the owner in the production project: tables `booking_rate_buckets` and `blog_posts` exist; `service_requests` has both `attribution` and `idempotency_key`; `book_now_create_request` has exactly one variant with `p_attribution` and `p_idempotency_key` and returns `jsonb`; `reserve_booking_attempt`, `admin_save_blog_post` and `admin_delete_blog_post` exist. |
| Production GTM workspace | The exported workspace of `GTM-5JLZPN4Q` has zero differences from the container verified on staging (three tags, three triggers, eleven variables, no automatic-event or user-provided-data settings). It is **not published**. |

## Not verified

- A real booking on production: database row, Telegram message, email. Not attempted. A test booking writes a real row and notifies the real destinations, so it needs the owner's explicit approval and an agreed cleanup (see step 2).
- `BOOKING_RATE_LIMIT_SALT` in Production: that it is at least 32 characters and differs from the staging salt. A short or missing salt makes `/api/book-now` answer 503 for every valid request.
- Vercel Production deployment status and the commit it is built from; Production runtime logs.
- Production admin sign-in, `/admin/blog` and Supabase Auth URL settings (the owner reports the production password reset works).
- Hosted production row-level security, grants and storage state beyond the functions above.
- Real email delivery from the production sender, Quo call tracking state, and every item in the owner and legal list.

## Steps, in order

1. **Close the environment questions.** In Vercel, check that the Production `BOOKING_RATE_LIMIT_SALT` has at least 32 characters and differs from the staging value (replacing it loses nothing; old counters simply expire), and read the Production runtime logs for `/api/book-now` looking for `book_now_protection_unconfigured` or `book_now_protection_unavailable`. Owner action.
2. **Decide on one controlled production booking.** Only with explicit owner approval: a single request with an unmistakable marker name and a fictional `555-01xx` number, no email unless the owner wants the email path proven, a note to whoever reads the Telegram group, and a cleanup the owner runs (a `DELETE` by request code in the SQL editor). It is the only way to prove the live write, Telegram and attribution path. Skipping it leaves production booking behavior unproven.
3. **Re-align the branches.** A trial merge of `main` into `staging` has 22 conflicts: the blog components (`resource-*`), `globals.css`, `footer.tsx`, `legal.ts` and the two legal pages, `blog/category/[category]/page.tsx`, `next.config.ts`, two docs and six tests. Recommended resolution: take `main` for all product code (the blog and legal work belong to the other lane), keep the staging-only additions (preview noindex header in `next.config.ts` and `robots.ts`, runbooks, smoke script, staging config), then run lint, typecheck, build and the test suite before pushing to `staging`. Do this when the other lane has stopped changing the blog, so it is not repeated. From then on: `main` is the production line, `staging` is `main` plus staging-only files, and changes are tested on `staging` before reaching `main`.
4. **Production analytics, in this order and not before consent is decided.** Owner decides consent, retention and use of advertising data. Then: confirm the production GA4 stream has enhanced measurement and user-provided data collection off; run GTM Preview against the production domain; publish the `GTM-5JLZPN4Q` workspace as a named version; set `NEXT_PUBLIC_GTM_ID`, `NEXT_PUBLIC_GA4_ID=G-50J6LW5JET` and `NEXT_PUBLIC_ANALYTICS_READY=true` in Production only (public variables, not sensitive); redeploy; confirm events in GA4 DebugView; repeat the staging checks (one `page_view` per path, no query or referrer, nothing on `/admin*`, `/review*`, `/l/*`).
5. **Search Console.** The domain is verified. Submit `https://apexhomesupport.com/sitemap.xml`.
6. **Real-world speed.** Run PageSpeed Insights on the production URLs for the home page, a service page and a blog article; staging lab numbers in `PERFORMANCE_STAGING_2026-11-30.md` are only indicative.
7. **Legal and claims.** A lawyer reviews the live Privacy Policy and Terms. The owner supplies operator name, contact addresses, hours, service area and evidence for credential, price and offer claims (`docs/LEGAL_APPROVAL_REQUIRED.md`).
8. **Google Ads.** Only after steps 1 to 7: link the production GA4 property, enable auto-tagging, define one primary conversion (booking submitted) and keep phone and contact clicks secondary, and decide how click IDs reach Ads. The site deliberately strips query strings from analytics, so a GA4-to-Ads import may not attribute to clicks; the click ID stored with each lead (`service_requests.attribution`) supports an offline conversion upload. Start with the budget and bidding plan from the market analysis.

## Rollback boundary

- The code and the database are coupled: the idempotency migration changed `book_now_create_request` to return `jsonb`. Do **not** roll Production back to a deployment older than `f8a46a8` (for example `3849927`), because that code expects the old return type and bookings would fail. Roll back only to a deployment that contains `f8a46a8` or later, or fix forward.
- No database rollback script has been written or tested. The migrations are additive apart from that function. If a database rollback is ever needed it must be prepared and rehearsed on staging first.

## First 48 hours after any production change

Watch Vercel Production runtime logs and Supabase logs; check that new requests appear in the admin Requests list with `telegram_status` and `email_status` not failing; keep the Telegram group readable by a person; and keep the support phone line the fallback shown by the form when submission is unavailable.

## Update, November 30, 2026 (before the first ad day)

Done today on `main` (`f105326`, built and tested before the push): 180-day retention for ad attribution (migration `20261130120000_attribution_retention.sql`, **applied to the production database by the owner in the SQL editor; owner-reported, not seen by this session**), the Privacy Policy with the owner's retention periods, privacy email and analytics statements, business hours Monday to Saturday 8 AM to 8 PM Eastern in one place, and removal of the "awaiting approval" placeholder branches from the homepage results section.

**Production analytics is on.** Vercel Production has `NEXT_PUBLIC_ANALYTICS_READY=true` with the production GTM and GA4 IDs. Verified from the public bundle after the redeploy: the readiness flag is compiled in and only `GTM-5JLZPN4Q` and `G-50J6LW5JET` appear. The production container carries the three `Apex -` tags. Google Ads added a `Google Ads AW-18603757791` tag to the container (it sets Google Ads cookies, which contradicts the owner's decision and the policy); the owner removed it and published again. Verified by reading the live `gtm.js`: it contains no `AW-` ID and no staging IDs. GTM Preview on the production domain showed `apex_analytics_init` and `apex_page_view` with the page view tag and the Google tag each firing once (owner screenshot).

**Google Ads campaign** "Search - Appliance and HVAC - Nassau Suffolk", approved with limitations: Search network only, Maximize clicks with a $8 maximum CPC, $5 a day, Nassau and Suffolk counties (presence), 8 keywords in exact and phrase match plus 6 phrase-match keywords, 31 campaign-level negative keywords, AI Max off, a call asset (owner-reported), tracking template with utm parameters, auto-tagging expected on. The ad account time zone is **GMT+05:00 (Uzbekistan) and cannot be changed**: the schedule 19:00 to 00:00 is 9 AM to 2 PM Eastern in winter, the campaign end date is today, and the schedule must be moved when daylight saving time starts in March. Open a new Google Ads account with the New York time zone before scaling. Billing mode and the first charge were not verified by this session.

**Still open:** deletion automation for requests, reviews, call records and notices before about March 11, 2027, and the call recording retention setting in Quo; the "EPA 608 Certified Technicians" and "10+ Years" claims (the owner has said technician licensing is not confirmed); the business name ("Apex Home Service" in the owner's note, "Apex Home Services" on the site); counsel's review of the Privacy Policy and Terms.
