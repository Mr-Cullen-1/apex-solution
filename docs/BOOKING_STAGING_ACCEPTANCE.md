# Booking delivery acceptance — staging required

No new request, email, Telegram message or call was created against production during remediation. Current connector discovery does not expose the Apex Supabase/Vercel project; existing local credentials are not evidence of staging isolation.

Code changes preserve persistence as the source of truth. Notification exceptions are settled independently; logs record channel and internal request ID, never raw provider exceptions or request contents. Email/Telegram transport errors return fixed categories. Resend retains request-ID idempotency and now passes an eight-second abort signal; Telegram already had an eight-second timeout. Campaign lookup/insert are bounded to five seconds each and delivery status updates to three seconds. An ambiguous persistence response advises calling before retrying.

`sent` means provider accepted the send, not mailbox delivery or staff reading. There is no new outbox or automatic resend worker. An interrupted process may leave pending/unknown status; reconcile using provider records before any retry, especially Telegram which has no send idempotency key. Exactly-once booking across repeated HTTP submissions is NOT claimed; backend request idempotency remains a follow-up.

## Isolated acceptance protocol

1. Owner supplies staging deployment and separate database identifiers, confirms no production customer data, separate notification destinations and approved synthetic test identities. Verify environment scope without exporting secrets.
2. Apply existing schema plus booking limiter migration to staging; configure server-only salt and provider credentials. Verify hosted RLS/grants and read only the staged test rows.
3. Submit one uniquely marked approved request with email and one without. Record request ID, customer linkage, activity row, returned status and timestamp. Check atomic persistence and no orphan records under simulated RPC failure.
4. Confirm Resend sender-domain verification, accepted message ID and actual inbox delivery; test bounce/failure without including customer data in logs.
5. Confirm Telegram destination and message ID, actual appearance, plain-text formatting, timeout/rate-limit behavior and status updates.
6. Simulate notification outage/status-write failure. The request must still return received after successful storage. Confirm unknown/pending states are visible to operators and not automatically resent.
7. Exercise double-click/reload/ambiguous network response; distinguish frontend suppression from backend idempotency. Reconcile possible duplicates before retry.
8. Record exact test IDs and owner-approved cleanup process. Do not clean unrelated data. Attach evidence before calling delivery FIXED.

## Staging evidence, November 29, 2026: rate limits

Limits in `reserve_booking_attempt` are fixed 15-minute windows aligned to :00, :15, :30 and :45 UTC: 3 attempts per phone and 5 per IP (valid payloads only; validation runs first, bot-filtered posts never reach the limiter). Exercised against the staging deployment with synthetic data: the 4th attempt for one phone returned 429 with `Retry-After: 900`; attempts with the same idempotency key and different phones created no extra rows; the IP bucket stopped at 5 (one slot had already been used earlier in that window) and the next attempt was rejected; the bucket counters read 5, 3, 1, 1; and in the following window the same phone was accepted again. Rejected attempts created no rows or messages. Two things to keep in mind when testing: compare against the **server** clock (the tester's machine was about 50 seconds ahead, which first produced a false failure), and every accepted request in the same window counts toward the shared IP limit. The fixed-window boundary burst (up to twice the limit across a boundary) and shared-NAT users reaching the IP cap are the known trade-offs documented in BOOKING_PROTECTION.md.
