# Privacy Policy and Terms of Service

Routes: `/privacy-policy`, `/terms` (indexable, in the sitemap through `completedPublicPaths`). Copy lives in `src/content/legal.ts`; rendering in `src/components/public/legal-document.tsx`. Links: footer legal row and the booking modal's disclaimer line.

## Status

Draft prepared 2026-11-30 from owner-supplied facts and from what the code does. **Not reviewed by a lawyer.** Update `legalFacts.lastUpdated` whenever the text changes.

## Facts the copy relies on (keep true, or change the copy)

- Retention: ad click IDs and campaign tags saved with a request (`service_requests.attribution`) are deleted automatically 180 days after the request is created (owner decision, November 30, 2026; `purge_expired_attribution()` run daily by pg_cron, migration `20261130120000_attribution_retention.sql`; the policy states it). Verify the job exists after every database restore or project move: `select jobname, schedule, active from cron.job`.
- Analytics and ads: GA4 through GTM sends only the sanitized page address (origin and path, plus the allowlisted ad parameters `gclid`, `gbraid`, `wbraid` and `utm_*` when the visitor arrived from an ad; nothing else from the query or hash; the policy says so, updated December 5, 2026), a fixed title and six interaction events; Google signals and ad personalization are off; no remarketing; the policy says so. Keep it true.
- Owner facts supplied November 30, 2026: the business is not a separate legal entity (no registration, EIN or business insurance); Apex coordinates and dispatches **independent technicians**, with written agreements, takes the customer payment and keeps a commission; privacy contact `admin@apexhomesupport.com`, no office or mailing address; hours Monday-Saturday 8 AM-8 PM Eastern, Sunday closed (superseded December 8, 2026 by the owner: Monday-Friday 9 AM-6 PM Eastern, no Saturday or Sunday); Quo records calls with an automated notice at the start and call tracking is active; GA4 property `G-50J6LW5JET` with 14-month retention; vendors are used under standard terms with no signed DPAs; technician licensing and insurance are not yet confirmed.
- Retention policy (owner, 180 days): service requests, call records and recordings, reviews, customer emails and correspondence, internal notices. Published in the policy. **Enforcement obligation:** nothing in production is older than 180 days before about 2027-03-11 (the first service requests date from 2026-09-12), so the statement is true today, but automated or documented deletion for each category must exist before then. Done: ad attribution (`purge_expired_attribution()`). Open: service requests and their customer records, reviews and review photos, call records, Quo recording retention setting, Telegram and email notices (Telegram bots cannot delete messages older than 48 hours; use a group auto-delete timer or manual cleanup).
- Operator: Kamronbek Ergashov Zohir Ogli, trading as Apex Home Services. Contact is the public phone number only; no email or address is published.
- Apex routes requests to independent professionals and also sends its own technicians.
- Telephone calls are recorded (Quo). The copy says callers are told at the start of the call; enable Quo's recording announcement so this is true.
- Booking form data is stored in Supabase; internal notices go to Telegram and email (Resend); the chat assistant sends typed messages to Google's model; analytics are GTM + GA4 with Google signals and ad personalization disabled; only hashed IP/phone keys are stored for rate limiting.
- The optional text-message checkbox is service-related, not marketing.

## Not stated on purpose (no facts supplied)

Other retention periods, governing law and dispute venue, arbitration, warranty and refund terms, a privacy email or postal address, and any "we do not sell data" claim. Add them only from owner/legal input.

## Coverage note

The ZIP workbook lists NJ, NY and CT ZIPs only; MA and RI have county lists but no ZIPs. The documents say New York, New Jersey and Connecticut to match the site's coverage data (`legalFacts.regions`).
