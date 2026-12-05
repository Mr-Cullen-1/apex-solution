# Staging setup runbook

Status (November 29, 2026): the Supabase project **`apex-staging`** (ref `bywhnjmbkqzomoakatzr`, separate account from production) exists and all 26 migrations were applied to it with the Supabase CLI (`supabase db push`; 26/26 recorded, RLS enabled on every table, `book_now_create_request` returns jsonb with `p_attribution` and `p_idempotency_key`, anon key denied on tables and admin RPCs, private `review-media` bucket present). The `staging` branch deploys to Vercel as a Preview. Vercel Preview variables are set for the `staging` branch only (the old unbranched Preview rows with production values were removed or moved to Production; `NEXT_PUBLIC_*` analytics variables are Production-only, so analytics stays off on staging), a test admin signs in, and on this deployment the following were verified on November 29, 2026: `scripts/staging-smoke.cjs` passed 9/9; the database held exactly one row for the human booking with its campaign attribution, no row for the replay, the honeypot post or the too-fast post; the admin Requests screen showed the attribution card; one Telegram message arrived for the booking; one booking with an email address produced a confirmation email in the owner's inbox (`email_status = sent`); the admin blog editor worked on the owner's manual pass. The two test rows (`APEX001`, `APEX002`) were left in the staging database on purpose. Rate limits were exercised on November 29 (evidence in [BOOKING_STAGING_ACCEPTANCE.md](BOOKING_STAGING_ACCEPTANCE.md)) and a separate test GTM container and GA4 stream were verified on November 30 (evidence in [ANALYTICS_RELEASE_CHECKLIST.md](ANALYTICS_RELEASE_CHECKLIST.md)); the staging database now holds five synthetic test rows (`APEX001` to `APEX005`). **Not done yet:** notification-failure checks, mobile performance measurement, the owner's consent and retention decisions, and everything in production (production still lacks the four newest migrations, the production Google tag container is unpublished and production analytics stays off).

## Staging evidence, December 5, 2026: Google Ads attribution and conversion code

Code under test: `staging` at `0686fcc` (ported from `main`: allowlisted ad parameters in `page_location`, `event_id` on `form_submit`, ad-touch capture gated by `NEXT_PUBLIC_ANALYTICS_READY`, `landing_path` / `referrer_host` stored only when `ATTRIBUTION_CONTEXT_STORAGE_READY=true`). The Vercel Preview for the `staging` branch was reported Ready by the owner. Details of the feature: [GOOGLE_ADS_CONVERSION_SETUP.md](GOOGLE_ADS_CONVERSION_SETUP.md).

**Verified**

- `scripts/staging-smoke.cjs --confirm-not-production` against `https://apex-solution-git-staging-jacobs-projects-eb80be6c.vercel.app` with the project's Protection Bypass secret: **9/9 passed** (`/`, `/services/cooling`, `/blog`, `/robots.txt`, `/sitemap.xml` return 200; the human booking returns 201 `received`; a replay of the same idempotency key returns the same request id; the honeypot post and the too-fast post get a success-looking reply). A first run with the placeholder text instead of the secret returned 302/401 on every check and wrote nothing.
- Test booking: `APEX007`, phone `5165550140`, request id `1b53597e-2239-4ff6-8f6c-4051e4d8c3bf`, synthetic data only.
- The owner checked the test Telegram group and reported it correct: one message for the booking carrying `📣 Campaign: staging / smoke · campaign: smoke-test · gclid`, the click ID value itself not printed, and the request id matching the script output.
- `typecheck` and `lint` clean and `node --test` 185/190 on the `staging` tree. The 5 failures are the SEO audit tests that need a running server (`QA_BASE_URL`); they passed (5/5) against a local production build of `main`, whose source for these files is identical.

**Not verified**

- The admin **Campaign attribution** card on staging (the owner has no staging admin sign-in), and the hand checks that no row exists for the honeypot and too-fast posts and none duplicated by the replay. The script cannot see the database; only the HTTP responses and the Telegram message are evidence.
- Landing page and referring site (`landing: ...`, `via: ...`): the staging database does not have `20261204100000_attribution_landing_context.sql` and `ATTRIBUTION_CONTEXT_STORAGE_READY` is unset on staging, so this run exercised the deliberate safe default (eight ad parameters only, which is why the Telegram line has no `landing:` or `via:` part). Storing the two context keys is not tested on staging.
- Browser capture and the analytics events: staging keeps `NEXT_PUBLIC_ANALYTICS_READY` off, so `sessionStorage` capture, `page_location` with ad parameters, `event_id` on `form_submit`, the Conversion Linker and any Google Ads tag were not exercised here. The capture check (`sessionStorage.apex_attribution`) was done by the owner on production only.
- A local `next build` of the `staging` tree (Turbopack rejected a linked `node_modules` outside the worktree); the Vercel build of the push is the build evidence.
- Email delivery, GTM Preview, GA4 DebugView, Google Ads diagnostics.

**Left in the staging database:** the test row `APEX007` (and the earlier `APEX001` to `APEX005`), the owner's decision whether to remove them. Two migrations on `main` are not recorded as applied to `apex-staging` (this run did not query its migration history; the landing-context one is known to be absent because the context keys were not stored): `20261130120000_attribution_retention.sql` and `20261204100000_attribution_landing_context.sql`.

## Why staging

Booking writes to a database, sends Telegram and email, and (once enabled) feeds Google Ads conversions. Verifying that end to end needs real submissions, which must never touch production data or notify real people. Staging is a separate deployment with its own database, notification targets and analytics container.

## Isolation rules

- No staging value may equal a production value: not the Supabase project, keys, Telegram chat, Resend recipient, GTM container or GA4 stream. Production keys in staging make the isolation meaningless.
- Staging must not be indexed. Vercel adds `X-Robots-Tag: noindex` to preview deployments, and the code now also sends `X-Robots-Tag: noindex, nofollow` and a `Disallow: /` robots.txt whenever `VERCEL_ENV` is `preview`; confirm both on the actual URL (`curl -I`, `/robots.txt`). Never attach the production domain to the staging branch.
- Secrets go in Vercel Preview environment variables or the git-ignored `.env.staging.local`, never in chat, commits or screenshots.

## Steps

1. **Supabase.** Create a new empty project (for example `apex-staging`). Note the project URL, the secret key and the publishable key.
2. **Apply all 26 migrations in `supabase/migrations/` in filename order** to the new project only. With the Supabase CLI (v3; the repo already contains `supabase/config.jsonc`, do not run `supabase config push`): `supabase login`, `supabase link --project-ref bywhnjmbkqzomoakatzr`, `supabase db push --remote --dry-run`, then `supabase db push --remote`. Check the printed project name is `apex-staging` before confirming; the CLI labels every project's "environment" as production, which is only its default label. Read-only checks: `supabase db query --remote --read-only "<sql>"`. The newest four, which no hosted database has yet, are `20261124064321_booking_rate_limit.sql`, `20261128100000_service_request_attribution.sql`, `20261128110000_booking_idempotency.sql` and `20261129100000_blog_posts.sql`; apply them in that order, the attribution and idempotency ones **before** the matching code is deployed. The blog migration may follow the code (the site falls back to built-in articles until it exists).
3. **Admin user.** Create one test admin through Supabase Auth and insert it into `admin_users` as documented in [ADMIN_ARCHITECTURE.md](ADMIN_ARCHITECTURE.md).
4. **Vercel.** The GitHub integration already exists: `vercel[bot]` builds every pushed branch as a **Preview** deployment and `main` as **Production** (team `jacobs-projects-eb80be6c`, project `apex-solution`). Branch model: `main` = production, `staging` = the long-lived branch that carries unreleased work; all other branches are deleted after merging into `staging`. A branch created on GitHub without a new commit gets **no deployment of its own** (it is the same commit as `main`); it appears in Vercel > Deployments only after something is pushed to it. Its stable address is `https://apex-solution-git-staging-jacobs-projects-eb80be6c.vercel.app`; each push also gets a unique `apex-solution-<id>-...vercel.app` address. In Vercel > Settings > Environment Variables, add the variables from `.env.staging.example` **for Preview only, restricted to Git branch `staging`** (paste the contents of `.env.staging.local` into the key field to import them, and remove the empty lines first). **Leave `NEXT_PUBLIC_SITE_URL` unset**: the code falls back to the deployment's own address, and setting it to the production domain would make staging canonicals point at production. Changing a variable needs a redeploy (Deployments > ... > Redeploy). Check that no Preview-scoped variable that is not branch-restricted holds a production value: those apply to every preview, including this one.
5. **Notifications.** A test Telegram group with the bot added, a test inbox, and a verified Resend sender.
6. **Analytics.** A separate GTM container and GA4 test stream. Import `docs/analytics/gtm-workspace-draft.json` there, disable enhanced measurement and automatic user-provided data, and keep `NEXT_PUBLIC_ANALYTICS_READY=false` until the evidence in [ANALYTICS_RELEASE_CHECKLIST.md](ANALYTICS_RELEASE_CHECKLIST.md) is collected.
7. **Deploy** the branch and open the preview URL.

## Acceptance

Vercel previews, including staging, are protected by Vercel Authentication: open them while signed in to Vercel. For the smoke script, create a "Protection Bypass for Automation" secret in the Vercel project (Settings > Deployment Protection) and pass it as `VERCEL_AUTOMATION_BYPASS_SECRET`; without it the script gets the Vercel login page instead of the site.

Run the smoke script against the preview URL (it refuses the production hostname and without the confirm flag):

```
STAGING_URL=https://<staging-preview-host> node scripts/staging-smoke.cjs --confirm-not-production
```

It checks pages, one human booking with `gclid=STAGING_SMOKE_TEST` and UTMs, a replay of the same idempotency key, a honeypot post and a too-fast post, then prints what to verify by hand: exactly one request row with its Campaign attribution card, one Telegram message with a `Campaign:` line, no row for the bot posts, no duplicate for the replay. Then follow [BOOKING_STAGING_ACCEPTANCE.md](BOOKING_STAGING_ACCEPTANCE.md) for email, Telegram failure handling and the rate-limit boundaries, the blog editor checklist in [BLOG_ADMIN.md](BLOG_ADMIN.md), and the analytics checklist for GTM Preview and DebugView, including a booking from a `/blog/*` page.

## Rollback

Staging is disposable: delete the Supabase project, the Preview variables and the branch. Production is not affected by any step above.
