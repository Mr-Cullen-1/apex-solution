/* eslint-disable @typescript-eslint/no-require-imports -- Actual modules plus disposable PGlite; no hosted database is touched. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const createLoader = require('./load-ts.cjs');

const { normalizeBookNowPayload } = createLoader({})('src/features/booking/model.ts');
const valid = { fullName: 'Idempotency Test', phone: '5165550199', zipCode: '10001', message: 'Test request' };
const KEY = '123e4567-e89b-42d3-a456-426614174000';

test('payload keeps only a well-formed UUID as idempotency key', () => {
  assert.equal(normalizeBookNowPayload({ ...valid, idempotencyKey: KEY.toUpperCase() }).idempotencyKey, KEY);
  for (const bad of [undefined, '', 'not-a-uuid', KEY + 'x', 123, null, ['a'], "'; drop table service_requests; --"]) assert.equal(normalizeBookNowPayload({ ...valid, idempotencyKey: bad }).idempotencyKey, '');
});

test('repository sends the key and reports duplicate replays', async () => {
  const calls = []; let duplicate = false;
  const client = { rpc(name, args) { calls.push(args); return { abortSignal: async () => ({ data: { duplicate, row: { id: 'row-1' } }, error: null }) }; } };
  const repo = createLoader({ '@/lib/supabase/server': { getSupabaseServerClient: () => client } })('src/features/booking/repository.ts');
  const payload = normalizeBookNowPayload({ ...valid, idempotencyKey: KEY });
  assert.deepEqual(await repo.createServiceRequest(payload), { ok: true, row: { id: 'row-1' }, duplicate: false });
  duplicate = true;
  assert.equal((await repo.createServiceRequest(payload)).duplicate, true);
  assert.equal(calls[0].p_idempotency_key, KEY);
  await repo.createServiceRequest(normalizeBookNowPayload(valid));
  assert.equal(calls[2].p_idempotency_key, null, 'no key -> null, behaves as before');
  const broken = createLoader({ '@/lib/supabase/server': { getSupabaseServerClient: () => ({ rpc: () => ({ abortSignal: async () => ({ data: { id: 'old-shape' }, error: null }) }) }) } })('src/features/booking/repository.ts');
  assert.equal((await broken.createServiceRequest(payload)).ok, false, 'an unmigrated/old result shape fails closed');
});

function adapter(row, duplicate) {
  const calls = [];
  const load = createLoader({
    '@/lib/supabase/server': { isSupabaseConfigured: () => true },
    './repository': { createServiceRequest: async () => ({ ok: true, row, duplicate }), markTelegramSent: async () => {}, markTelegramFailed: async () => {}, markEmailSent: async () => {}, markEmailFailed: async () => {} },
    './telegram': { isTelegramConfigured: () => true, formatLeadMessage: () => 'x', sendTelegramMessage: async () => { calls.push('telegram'); return { status: 'sent', messageId: 1 }; } },
    './email': { isResendConfigured: () => true, sendConfirmationEmail: async () => { calls.push('email'); return { status: 'sent', messageId: 'e' }; } },
  });
  return { submit: load('src/features/booking/submission-adapter.ts').submitBookNowRequest, calls };
}
test('a replay notifies only channels that never recorded an outcome', async () => {
  const base = { id: 'r1', email: 'a@example.test', source: 'book_now' };
  const cases = [
    [{ ...base, telegram_status: 'sent', email_status: 'sent' }, true, []],
    [{ ...base, telegram_status: 'failed', email_status: 'failed' }, true, []],
    [{ ...base, telegram_status: 'pending', email_status: 'sent' }, true, ['telegram']],
    [{ ...base, telegram_status: 'sent', email_status: 'pending' }, true, ['email']],
    [{ ...base, telegram_status: 'pending', email_status: 'pending' }, true, ['telegram', 'email']],
    [{ ...base, telegram_status: 'pending', email_status: 'pending' }, false, ['telegram', 'email']],
    [{ ...base, telegram_status: 'sent', email_status: 'sent' }, false, ['telegram', 'email']],
  ];
  for (const [row, duplicate, expected] of cases) {
    const a = adapter(row, duplicate); const result = await a.submit({});
    assert.deepEqual(result, { ok: true, status: 'received', requestId: 'r1' });
    assert.deepEqual([...a.calls].sort(), [...expected].sort(), JSON.stringify({ duplicate, t: row.telegram_status, e: row.email_status }));
  }
});

test('database enforces one request per key; keyless and different keys are separate (PGlite, local only)', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);');
    const chain = ['20260911140000_create_reviews', '20260912100000_create_service_requests', '20260913100000_add_service_request_email_delivery', '20260913110000_create_admin_users', '20260914100000_admin_management', '20260914110000_customers', '20260914120000_customer_activity_events', '20260914130000_service_requests_crm_fields', '20260916100000_fix_book_now_email_status_cast', '20260918100000_service_request_number_and_source', '20260918120000_campaign_links', '20261128100000_service_request_attribution', '20261128110000_booking_idempotency'];
    for (const name of chain) await db.exec(fs.readFileSync(`supabase/migrations/${name}.sql`, 'utf8').replace(/create extension if not exists pgcrypto;/g, ''));
    await db.exec('set role service_role');
    const create = async (phone, key) => (await db.query(
      `select public.book_now_create_request(p_full_name => 'Idem Test', p_phone => $1, p_normalized_phone => $1, p_email => null, p_normalized_email => null,
        p_zip_code => '10001', p_service_id => null, p_service_label => null, p_category_id => null, p_category_label => null, p_issue => null,
        p_message => 'Test', p_sms_consent => false, p_source_path => '/', p_offer_code => null, p_offer_label => null, p_discount_percent => null,
        p_idempotency_key => $2::uuid) as result`, [phone, key])).rows[0].result;
    const count = async () => (await db.query('select count(*)::int as n from public.service_requests')).rows[0].n;
    const events = async () => (await db.query("select count(*)::int as n from public.customer_activity_events where event_type = 'request_created'")).rows[0].n;

    const first = await create('5165550101', KEY);
    assert.equal(first.duplicate, false); assert.equal(first.row.idempotency_key, KEY);
    const replay = await create('5165550101', KEY);
    assert.equal(replay.duplicate, true); assert.equal(replay.row.id, first.row.id); assert.equal(replay.row.request_code, first.row.request_code);
    const replayOtherPhone = await create('5165550102', KEY);
    assert.equal(replayOtherPhone.duplicate, true); assert.equal(replayOtherPhone.row.id, first.row.id, 'the key, not the content, identifies the request');
    assert.equal(await count(), 1); assert.equal(await events(), 1, 'a replay writes no second activity event');

    const other = await create('5165550101', '123e4567-e89b-42d3-a456-426614174001');
    assert.equal(other.duplicate, false); assert.notEqual(other.row.id, first.row.id);
    const keyless1 = await create('5165550103', null); const keyless2 = await create('5165550103', null);
    assert.equal(keyless1.duplicate, false); assert.equal(keyless2.duplicate, false); assert.notEqual(keyless1.row.id, keyless2.row.id);
    assert.equal(await count(), 4);

    await assert.rejects(db.query(`insert into public.service_requests (full_name, phone, zip_code, message, customer_id, idempotency_key) select 'x','1','10001','m', customer_id, $1::uuid from public.service_requests limit 1`, [KEY]), /service_requests_idempotency_key_uidx|duplicate key/, 'unique index backs the function');
    for (const role of ['anon', 'authenticated']) { await db.exec('reset role; set role ' + role); await assert.rejects(create('5165550199', null), /permission denied/); }
  } finally { await db.close(); }
});

test('modal generates one key per open form and retry copy matches', () => {
  const source = fs.readFileSync('src/features/booking/book-now-modal.tsx', 'utf8');
  assert.match(source, /const \[idempotencyKey\] = useState\(createIdempotencyKey\)/);
  assert.match(source, /idempotencyKey \}\);/);
  assert.match(source, /repeating it will not create a duplicate/);
});
