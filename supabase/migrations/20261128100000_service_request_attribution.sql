-- Apex Home Services -- Google Ads attribution on service requests
--
-- Stores the ad click IDs (gclid, gbraid, wbraid) and UTM parameters that a
-- visitor arrived with, on the request they later submit. One nullable jsonb
-- column; no existing row is touched.
--
--   public.service_requests.attribution jsonb  -- null = nothing captured
--
-- The application whitelists and bounds the values before they get here (see
-- src/features/booking/attribution.ts). The constraints below are the last
-- line of defense and do not rely on the application: object-only, known keys
-- only, bounded total size.
--
-- Also re-issues public.book_now_create_request(...) with one new trailing
-- optional parameter, p_attribution jsonb default null. Same DROP + CREATE
-- pattern and single transaction as 20260918120000_campaign_links.sql, so no
-- other session ever sees the function missing. The body is the previous
-- version unchanged except for the new column; grants are re-applied.
--
-- ROLLOUT ORDER: apply this migration BEFORE deploying the application change
-- that sends p_attribution and selects the attribution column. New code
-- against the old schema fails booking inserts and the admin request queries.
-- Old code against this schema keeps working (the parameter is optional).
--
-- Not applied to any hosted database by this change.

begin;

alter table public.service_requests
  add column if not exists attribution jsonb;

alter table public.service_requests
  drop constraint if exists service_requests_attribution_shape;

alter table public.service_requests
  add constraint service_requests_attribution_shape check (
    attribution is null
    or (
      jsonb_typeof(attribution) = 'object'
      and attribution <> '{}'::jsonb
      and (attribution - array['gclid', 'gbraid', 'wbraid', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content']) = '{}'::jsonb
      and octet_length(attribution::text) <= 4000
    )
  );

comment on column public.service_requests.attribution is
  'Ad click IDs (gclid/gbraid/wbraid) and utm_* parameters captured from the visitor''s landing URL, whitelisted and length-bounded by the application. Null when none were present. Admin/Telegram display and future offline-conversion upload only; never copied into analytics.';

drop function if exists public.book_now_create_request(
  text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid
);

create function public.book_now_create_request(
  p_full_name text,
  p_phone text,
  p_normalized_phone text,
  p_email text,
  p_normalized_email text,
  p_zip_code text,
  p_service_id text,
  p_service_label text,
  p_category_id text,
  p_category_label text,
  p_issue text,
  p_message text,
  p_sms_consent boolean,
  p_source_path text,
  p_offer_code text,
  p_offer_label text,
  p_discount_percent smallint,
  p_source text default 'book_now',
  p_campaign_link_id uuid default null,
  p_attribution jsonb default null
)
returns public.service_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_row public.service_requests;
  -- Anything that is not a non-empty object is stored as null rather than
  -- failing an otherwise valid lead; the check constraint still rejects an
  -- object carrying unknown keys or oversized values.
  v_attribution jsonb := case
    when p_attribution is not null and jsonb_typeof(p_attribution) = 'object' and p_attribution <> '{}'::jsonb then p_attribution
    else null
  end;
begin
  v_customer_id := public.resolve_or_create_customer(p_full_name, p_phone, p_normalized_phone, p_email, p_normalized_email, p_zip_code);

  insert into public.service_requests (
    full_name, phone, email, zip_code, service_id, service_label, category_id, category_label,
    issue, message, sms_consent, source_path, email_status, customer_id, offer_code, offer_label, discount_percent,
    source, campaign_link_id, attribution
  ) values (
    p_full_name, p_phone, p_email, p_zip_code, p_service_id, p_service_label, p_category_id, p_category_label,
    p_issue, p_message, p_sms_consent, p_source_path,
    (case when p_email is not null then 'pending' else 'not_requested' end)::public.email_delivery_status,
    v_customer_id, p_offer_code, p_offer_label, p_discount_percent,
    coalesce(nullif(trim(p_source), ''), 'book_now'), p_campaign_link_id, v_attribution
  )
  returning * into v_row;

  insert into public.customer_activity_events (customer_id, service_request_id, event_type, metadata)
  values (v_customer_id, v_row.id, 'request_created', jsonb_build_object('service_label', p_service_label, 'category_label', p_category_label, 'source', v_row.source));

  return v_row;
end;
$$;

revoke all on function public.book_now_create_request(text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid, jsonb) from public, anon, authenticated;
grant execute on function public.book_now_create_request(text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid, jsonb) to service_role;

commit;
