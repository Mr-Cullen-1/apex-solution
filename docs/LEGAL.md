# Privacy Policy and Terms of Service

Routes: `/privacy-policy`, `/terms` (indexable, in the sitemap through `completedPublicPaths`). Copy lives in `src/content/legal.ts`; rendering in `src/components/public/legal-document.tsx`. Links: footer legal row and the booking modal's disclaimer line.

## Status

Draft prepared 2026-11-30 from owner-supplied facts and from what the code does. **Not reviewed by a lawyer.** Update `legalFacts.lastUpdated` whenever the text changes.

## Facts the copy relies on (keep true, or change the copy)

- Operator: Kamronbek Ergashov Zohir Ogli, trading as Apex Home Services. Contact is the public phone number only; no email or address is published.
- Apex routes requests to independent professionals and also sends its own technicians.
- Telephone calls are recorded (Quo). The copy says callers are told at the start of the call; enable Quo's recording announcement so this is true.
- Booking form data is stored in Supabase; internal notices go to Telegram and email (Resend); the chat assistant sends typed messages to Google's model; analytics are GTM + GA4 with Google signals and ad personalization disabled; only hashed IP/phone keys are stored for rate limiting.
- The optional text-message checkbox is service-related, not marketing.

## Not stated on purpose (no facts supplied)

Retention periods, governing law and dispute venue, arbitration, warranty and refund terms, a privacy email or postal address, and any "we do not sell data" claim. Add them only from owner/legal input.

## Coverage note

The ZIP workbook lists NJ, NY and CT ZIPs only; MA and RI have county lists but no ZIPs. The documents say New York, New Jersey and Connecticut to match the site's coverage data (`legalFacts.regions`).
