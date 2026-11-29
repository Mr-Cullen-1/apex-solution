# Staging setup runbook

Status: **prepared, not executed.** No staging environment exists yet and nothing here was applied to any hosted service. This file turns the access list in [STAGING_ACCESS_REQUIREMENTS.md](STAGING_ACCESS_REQUIREMENTS.md) into ordered steps.

## Why staging

Booking writes to a database, sends Telegram and email, and (once enabled) feeds Google Ads conversions. Verifying that end to end needs real submissions, which must never touch production data or notify real people. Staging is a separate deployment with its own database, notification targets and analytics container.

## Isolation rules

- No staging value may equal a production value: not the Supabase project, keys, Telegram chat, Resend recipient, GTM container or GA4 stream. Production keys in staging make the isolation meaningless.
- Staging must not be indexed. Vercel adds `X-Robots-Tag: noindex` to preview deployment URLs; confirm it on the actual URL (`curl -I`). Never attach the production domain to the staging branch.
- Secrets go in Vercel Preview environment variables or the git-ignored `.env.staging.local`, never in chat, commits or screenshots.

## Steps

1. **Supabase.** Create a new empty project (for example `apex-staging`). Note the project URL, the secret key and the publishable key.
2. **Apply all 25 migrations in `supabase/migrations/` in filename order** to the new project only. With the Supabase CLI: `supabase init` (creates `config.toml`, harmless), `supabase link --project-ref <staging-ref>`, `supabase db push`. Check the printed project ref is the staging one before confirming. The newest three, which no hosted database has yet, are `20261124064321_booking_rate_limit.sql`, `20261128100000_service_request_attribution.sql` and `20261128110000_booking_idempotency.sql`; the last two must be applied in that order and **before** the matching code is deployed.
3. **Admin user.** Create one test admin through Supabase Auth and insert it into `admin_users` as documented in [ADMIN_ARCHITECTURE.md](ADMIN_ARCHITECTURE.md).
4. **Vercel.** Create a long-lived `staging` branch. In the project's Environment Variables, set every value from `.env.staging.example` for the **Preview** environment (scoped to the `staging` branch). Confirm no Production-scoped secret is exposed to Preview.
5. **Notifications.** A test Telegram group with the bot added, a test inbox, and a verified Resend sender.
6. **Analytics.** A separate GTM container and GA4 test stream. Import `docs/analytics/gtm-workspace-draft.json` there, disable enhanced measurement and automatic user-provided data, and keep `NEXT_PUBLIC_ANALYTICS_READY=false` until the evidence in [ANALYTICS_RELEASE_CHECKLIST.md](ANALYTICS_RELEASE_CHECKLIST.md) is collected.
7. **Deploy** the branch and open the preview URL.

## Acceptance

Run the smoke script against the preview URL (it refuses the production hostname and without the confirm flag):

```
STAGING_URL=https://<staging-preview-host> node scripts/staging-smoke.cjs --confirm-not-production
```

It checks pages, one human booking with `gclid=STAGING_SMOKE_TEST` and UTMs, a replay of the same idempotency key, a honeypot post and a too-fast post, then prints what to verify by hand: exactly one request row with its Campaign attribution card, one Telegram message with a `Campaign:` line, no row for the bot posts, no duplicate for the replay. Then follow [BOOKING_STAGING_ACCEPTANCE.md](BOOKING_STAGING_ACCEPTANCE.md) for email, Telegram failure handling and the rate-limit boundaries, and the analytics checklist for GTM Preview and DebugView, including a booking from a `/blog/*` page.

## Rollback

Staging is disposable: delete the Supabase project, the Preview variables and the branch. Production is not affected by any step above.
