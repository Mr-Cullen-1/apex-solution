-- Apex Home Services -- landing page and referring site on ad attribution
--
-- Extends the whitelist enforced by public.service_requests.attribution with two
-- keys, so a paid-click lead also records where the visit started:
--
--   landing_path   site pathname of the landing page, e.g. /services/cooling
--   referrer_host  host of the referring site, e.g. www.google.com (never a path)
--
-- Purely additive and backwards compatible:
--   * No column, function or grant changes. book_now_create_request already
--     passes p_attribution through, so its signature is untouched.
--   * Every existing row and every old caller satisfies the new, wider check.
--   * The application keeps the strict per-key patterns (see
--     src/features/booking/attribution.ts); this constraint only has to allow
--     the keys and bound the size.
--
-- ROLLOUT ORDER: apply this migration BEFORE setting the server environment
-- variable ATTRIBUTION_CONTEXT_STORAGE_READY=true. The application only writes
-- landing_path / referrer_host to the database when that variable is exactly
-- "true"; until then it stores the eight ad parameters as before, so deploying
-- the code first is safe. Setting the variable against the old constraint would
-- reject paid-click leads (the old check allows only the eight ad parameters).
-- Old code against this migration keeps working.
--
-- Not applied to any database by the change that added this file.

begin;

alter table public.service_requests
  drop constraint if exists service_requests_attribution_shape;

alter table public.service_requests
  add constraint service_requests_attribution_shape check (
    attribution is null
    or (
      jsonb_typeof(attribution) = 'object'
      and attribution <> '{}'::jsonb
      and (attribution - array[
        'gclid', 'gbraid', 'wbraid',
        'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content',
        'landing_path', 'referrer_host'
      ]) = '{}'::jsonb
      and octet_length(attribution::text) <= 4000
    )
  );

comment on column public.service_requests.attribution is
  'Ad click IDs (gclid/gbraid/wbraid), utm_* parameters, and the landing_path / referrer_host of the visit that carried them, whitelisted and length-bounded by the application. Null when no ad parameter was present. Admin/Telegram display and future offline-conversion upload only; never copied into analytics.';

commit;
