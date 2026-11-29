-- Apex Home Services -- booking idempotency (finding B06)
--
-- A customer whose response was lost (network drop, timeout) can press Send
-- again. Without a stable key that creates a second request and a second
-- Telegram/email notification. The browser now sends one random UUID per open
-- booking form; this migration makes the database enforce "one request per key".
--
--   public.service_requests.idempotency_key uuid  -- null = no key supplied
--   unique partial index on idempotency_key where not null
--
-- book_now_create_request is re-issued (DROP + CREATE in one transaction, same
-- pattern as 20260918120000 and 20261128100000) with one new trailing optional
-- parameter, p_idempotency_key uuid default null, and a CHANGED RETURN TYPE:
-- it now returns jsonb { "duplicate": boolean, "row": <service_requests row> }
-- so the caller can tell a replay from a new request and skip notifications.
-- Only src/features/booking/repository.ts calls it.
--
-- Behavior: a replayed key returns the original row with duplicate = true and
-- changes nothing (no customer touch, no activity event). A concurrent replay is
-- resolved by the unique index (insert ... on conflict do nothing, then read the
-- winner). A null key behaves exactly as before. A different key is a
-- legitimately separate request.
--
-- ROLLOUT ORDER: apply AFTER 20261128100000_service_request_attribution.sql and
-- BEFORE deploying the application change that reads the jsonb result. Old code
-- cannot call this function (return type differs), so deploy code and migration
-- together in a maintenance-safe order; there is no mixed-version window that
-- keeps bookings working. Not applied to any hosted database by this change.

begin;

alter table public.service_requests
  add column if not exists idempotency_key uuid;

create unique index if not exists service_requests_idempotency_key_uidx
  on public.service_requests (idempotency_key) where idempotency_key is not null;

comment on column public.service_requests.idempotency_key is
  'Client-generated random UUID, one per open booking form. A replay of the same key returns the original request instead of creating another. Null for admin-created and legacy requests.';

drop function if exists public.book_now_create_request(
  text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid, jsonb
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
  p_attribution jsonb default null,
  p_idempotency_key uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_customer_id uuid;
  v_row public.service_requests;
  v_existing public.service_requests;
  v_attribution jsonb := case
    when p_attribution is not null and jsonb_typeof(p_attribution) = 'object' and p_attribution <> '{}'::jsonb then p_attribution
    else null
  end;
begin
  if p_idempotency_key is not null then
    select * into v_existing from public.service_requests where idempotency_key = p_idempotency_key;
    if found then
      return jsonb_build_object('duplicate', true, 'row', to_jsonb(v_existing));
    end if;
  end if;

  v_customer_id := public.resolve_or_create_customer(p_full_name, p_phone, p_normalized_phone, p_email, p_normalized_email, p_zip_code);

  insert into public.service_requests (
    full_name, phone, email, zip_code, service_id, service_label, category_id, category_label,
    issue, message, sms_consent, source_path, email_status, customer_id, offer_code, offer_label, discount_percent,
    source, campaign_link_id, attribution, idempotency_key
  ) values (
    p_full_name, p_phone, p_email, p_zip_code, p_service_id, p_service_label, p_category_id, p_category_label,
    p_issue, p_message, p_sms_consent, p_source_path,
    (case when p_email is not null then 'pending' else 'not_requested' end)::public.email_delivery_status,
    v_customer_id, p_offer_code, p_offer_label, p_discount_percent,
    coalesce(nullif(trim(p_source), ''), 'book_now'), p_campaign_link_id, v_attribution, p_idempotency_key
  )
  on conflict (idempotency_key) where idempotency_key is not null do nothing
  returning * into v_row;

  if v_row.id is null then
    -- A concurrent request with the same key committed first: return it.
    select * into v_row from public.service_requests where idempotency_key = p_idempotency_key;
    return jsonb_build_object('duplicate', true, 'row', to_jsonb(v_row));
  end if;

  insert into public.customer_activity_events (customer_id, service_request_id, event_type, metadata)
  values (v_customer_id, v_row.id, 'request_created', jsonb_build_object('service_label', p_service_label, 'category_label', p_category_label, 'source', v_row.source));

  return jsonb_build_object('duplicate', false, 'row', to_jsonb(v_row));
end;
$$;

revoke all on function public.book_now_create_request(text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid, jsonb, uuid) from public, anon, authenticated;
grant execute on function public.book_now_create_request(text, text, text, text, text, text, text, text, text, text, text, text, boolean, text, text, text, smallint, text, uuid, jsonb, uuid) to service_role;

commit;
