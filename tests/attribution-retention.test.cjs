/* eslint-disable @typescript-eslint/no-require-imports -- Real migration SQL plus disposable PGlite; no hosted database is touched. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');

const MIGRATION = '20261130120000_attribution_retention';
const chain = ['20260911140000_create_reviews', '20260912100000_create_service_requests', '20260913100000_add_service_request_email_delivery', '20260913110000_create_admin_users', '20260914100000_admin_management', '20260914110000_customers', '20260914120000_customer_activity_events', '20260914130000_service_requests_crm_fields', '20260916100000_fix_book_now_email_status_cast', '20260918100000_service_request_number_and_source', '20260918120000_campaign_links', '20261128100000_service_request_attribution', '20261128110000_booking_idempotency'];
const sql = (name) => fs.readFileSync(`supabase/migrations/${name}.sql`, 'utf8').replace(/create extension if not exists pgcrypto;/g, '');

test('the migration is additive, schedules a daily job and never fails when pg_cron is missing', () => {
  const text = fs.readFileSync(`supabase/migrations/${MIGRATION}.sql`, 'utf8');
  assert.match(text, /create or replace function public\.purge_expired_attribution/);
  assert.match(text, /cron\.schedule\('purge-expired-attribution', '17 3 \* \* \*'/);
  assert.match(text, /exception when others then/, 'a missing pg_cron must not abort the migration');
  assert.doesNotMatch(text, /drop table|drop column|delete from|truncate/i, 'the request rows themselves are never deleted');
  assert.match(text, /revoke all on function public\.purge_expired_attribution\(interval\) from public, anon, authenticated/);
});

test('purge clears attribution older than 180 days only, keeps the requests, and is locked down (PGlite, local only)', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);');
    for (const name of chain) await db.exec(sql(name));
    // Apply the real migration. pg_cron does not exist in PGlite, so this also proves the fallback path does not throw.
    await db.exec(sql(MIGRATION));
    await db.exec('set role service_role');

    const create = async (phone, attribution) => (await db.query(
      `select public.book_now_create_request(p_full_name => 'Retention Test', p_phone => $1, p_normalized_phone => $1, p_email => null, p_normalized_email => null,
        p_zip_code => '10001', p_service_id => null, p_service_label => null, p_category_id => null, p_category_label => null, p_issue => null,
        p_message => 'Test', p_sms_consent => false, p_source_path => '/', p_offer_code => null, p_offer_label => null, p_discount_percent => null,
        p_attribution => $2::jsonb, p_idempotency_key => null) as result`, [phone, attribution ? JSON.stringify(attribution) : null])).rows[0].result.row;
    const age = (id, days) => db.query(`update public.service_requests set created_at = now() - make_interval(days => $2) where id = $1`, [id, days]);
    const read = async (id) => (await db.query('select full_name, attribution from public.service_requests where id = $1', [id])).rows[0];

    const fresh = await create('5165550101', { gclid: 'FRESH', utm_source: 'google' });
    const nearLimit = await create('5165550102', { gclid: 'DAY179' });
    const expired = await create('5165550103', { gclid: 'DAY181', utm_campaign: 'old' });
    const veryOld = await create('5165550104', { gbraid: 'DAY400' });
    const noAttribution = await create('5165550105', null);
    await age(nearLimit.id, 179); await age(expired.id, 181); await age(veryOld.id, 400); await age(noAttribution.id, 400);

    const cleared = (await db.query('select public.purge_expired_attribution() as n')).rows[0].n;
    assert.equal(cleared, 2, 'only the two attributed requests older than 180 days are cleared');
    assert.equal((await read(expired.id)).attribution, null);
    assert.equal((await read(veryOld.id)).attribution, null);
    assert.deepEqual((await read(fresh.id)).attribution, { gclid: 'FRESH', utm_source: 'google' });
    assert.deepEqual((await read(nearLimit.id)).attribution, { gclid: 'DAY179' }, 'day 179 is inside the retention period');
    assert.equal((await read(expired.id)).full_name, 'Retention Test', 'the request stays; only the ad identifiers go');
    assert.equal((await db.query('select count(*)::int as n from public.service_requests')).rows[0].n, 5, 'no request row is deleted');

    assert.equal((await db.query('select public.purge_expired_attribution() as n')).rows[0].n, 0, 'running it again changes nothing');
    assert.equal((await db.query(`select public.purge_expired_attribution(interval '30 days') as n`)).rows[0].n, 1, 'a shorter period is honored');
    await assert.rejects(db.query(`select public.purge_expired_attribution(interval '1 hour')`), /at least one day/, 'a typo cannot wipe recent attribution');

    for (const role of ['anon', 'authenticated']) {
      await db.exec('reset role; set role ' + role);
      await assert.rejects(db.query('select public.purge_expired_attribution()'), /permission denied/);
    }
  } finally { await db.close(); }
});
