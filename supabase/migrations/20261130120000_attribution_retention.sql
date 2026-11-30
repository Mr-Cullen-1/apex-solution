-- Apex Home Services -- 180-day retention for ad attribution on service requests
--
-- Owner decision (November 30, 2026): ad click IDs and campaign tags saved with a
-- request (service_requests.attribution) are deleted 180 days after the request was
-- created. The Privacy Policy states this, so it must actually run.
--
-- What this adds (additive, safe to re-run):
--   1. public.purge_expired_attribution(p_retention interval default '180 days')
--      sets attribution = null on requests older than the retention period and
--      returns how many rows it cleared. The request itself is kept.
--      service_role only; anon and authenticated cannot call it.
--   2. A daily pg_cron job (03:17 UTC) that calls it. If pg_cron cannot be enabled the
--      function still exists and a WARNING is raised: schedule
--      `select public.purge_expired_attribution();` with another scheduler.
--
-- Side effect: clearing attribution fires the existing updated_at trigger on that
-- row. The admin list is ordered by created_at, so ordering is unaffected.

create or replace function public.purge_expired_attribution(p_retention interval default interval '180 days')
returns integer
language plpgsql
security invoker
set search_path = public, pg_temp
as $$
declare
  v_count integer;
begin
  if p_retention < interval '1 day' then
    raise exception 'attribution retention must be at least one day';
  end if;

  update public.service_requests
     set attribution = null
   where attribution is not null
     and created_at < now() - p_retention;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

comment on function public.purge_expired_attribution(interval) is
  'Clears service_requests.attribution (ad click IDs and campaign tags) for requests older than the retention period (default 180 days). Returns the number of rows cleared. Run daily.';

revoke all on function public.purge_expired_attribution(interval) from public, anon, authenticated;
grant execute on function public.purge_expired_attribution(interval) to service_role;

do $cron$
begin
  create extension if not exists pg_cron with schema pg_catalog;
  perform cron.schedule('purge-expired-attribution', '17 3 * * *', 'select public.purge_expired_attribution()');
  raise notice 'pg_cron job purge-expired-attribution scheduled daily at 03:17 UTC';
exception when others then
  raise warning 'pg_cron could not be set up (%). Schedule select public.purge_expired_attribution(); daily with another scheduler.', sqlerrm;
end
$cron$;
