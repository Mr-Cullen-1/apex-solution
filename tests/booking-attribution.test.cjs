/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript modules plus disposable PGlite; no hosted database is touched. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const createLoader = require('./load-ts.cjs');

const load = createLoader({});
const attribution = load('src/features/booking/attribution.ts');
const { normalizeBookNowPayload } = load('src/features/booking/model.ts');
const { formatLeadMessage } = load('src/features/booking/telegram.ts');

const valid = { fullName: 'Attribution Test', phone: '5165550199', zipCode: '10001', message: 'Test request' };

test('server whitelist keeps known keys only and drops unsafe or oversized values', () => {
  const result = attribution.normalizeAttribution({
    gclid: 'TEST_gclid-123', gbraid: 'abc', wbraid: 'def',
    utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'spring hvac (brand)', utm_term: 'ac repair near me', utm_content: 'ad_1',
    unknown: 'x', email: 'private@example.test', __proto__: { polluted: 'yes' },
  });
  assert.deepEqual(Object.keys(result).sort(), ['gbraid', 'gclid', 'utm_campaign', 'utm_content', 'utm_medium', 'utm_source', 'utm_term', 'wbraid']);
  assert.equal(result.utm_campaign, 'spring hvac (brand)');
  assert.equal({}.polluted, undefined);

  const dropped = attribution.normalizeAttribution({
    gclid: 'has space', gbraid: 'a'.repeat(201), wbraid: 'ok_token',
    utm_source: '<script>alert(1)</script>', utm_medium: 'cpc"; drop table', utm_campaign: 'ünïcode', utm_term: 12345, utm_content: ['x'],
  });
  assert.deepEqual(dropped, { wbraid: 'ok_token' });
  assert.equal(attribution.normalizeAttribution({ gclid: 'a'.repeat(200) }).gclid.length, 200);
  for (const junk of [null, undefined, 'gclid=x', 42, ['gclid'], true]) assert.deepEqual(attribution.normalizeAttribution(junk), {});
});

test('booking payload normalization carries attribution and never trusts the client', () => {
  const payload = normalizeBookNowPayload({ ...valid, attribution: { gclid: 'TEST', utm_campaign: 'x', evil: 'y', utm_source: '<b>' } });
  assert.deepEqual(payload.attribution, { gclid: 'TEST', utm_campaign: 'x' });
  assert.deepEqual(normalizeBookNowPayload(valid).attribution, {});
  assert.equal(normalizeBookNowPayload({ ...valid, campaignToken: 'tok-1' }).campaignToken, 'tok-1', 'campaign token flow is unchanged');
});

test('landing URL parsing reads only whitelisted parameters', () => {
  assert.deepEqual(
    attribution.attributionFromSearch('?gclid=TEST&utm_campaign=x&utm_source=google&email=a%40b.test&book=1&campaign=tok&q=secret'),
    { gclid: 'TEST', utm_campaign: 'x', utm_source: 'google' },
  );
  assert.deepEqual(attribution.attributionFromSearch(''), {});
  assert.deepEqual(attribution.attributionFromSearch('?utm_source=%3Cscript%3E'), {});
});

test('a new touch replaces the stored one, but never drops a stored paid click ID', () => {
  const paid = { gclid: 'G1', utm_source: 'google' };
  assert.deepEqual(attribution.mergeAttribution({}, paid), paid);
  assert.deepEqual(attribution.mergeAttribution(paid, {}), paid, 'plain page load keeps stored');
  assert.deepEqual(attribution.mergeAttribution(paid, { utm_source: 'newsletter' }), paid, 'utm-only touch cannot displace a click ID');
  assert.deepEqual(attribution.mergeAttribution(paid, { gclid: 'G2' }), { gclid: 'G2' }, 'newer click ID wins');
  assert.deepEqual(attribution.mergeAttribution({ utm_source: 'a' }, { utm_source: 'b' }), { utm_source: 'b' });
});

function fakeWindow(search, { throwing = false } = {}) {
  const store = new Map();
  const sessionStorage = throwing
    ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }
    : { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) };
  global.window = { location: { search }, sessionStorage };
  return store;
}

test('sessionStorage capture persists across page loads and survives blocked storage', () => {
  try {
    const store = fakeWindow('?gclid=TEST&utm_campaign=x&private=1');
    attribution.captureAttributionFromLocation();
    assert.deepEqual(JSON.parse(store.get('apex_attribution')), { gclid: 'TEST', utm_campaign: 'x' });
    global.window.location.search = '';
    attribution.captureAttributionFromLocation();
    assert.deepEqual(attribution.readStoredAttribution(), { gclid: 'TEST', utm_campaign: 'x' });
    store.set('apex_attribution', JSON.stringify({ gclid: 'TEST', evil: '<x>', utm_term: '<x>' }));
    assert.deepEqual(attribution.readStoredAttribution(), { gclid: 'TEST' }, 'tampered storage is re-filtered');
    store.set('apex_attribution', '{not json');
    assert.deepEqual(attribution.readStoredAttribution(), {});

    fakeWindow('?gclid=TEST', { throwing: true });
    assert.doesNotThrow(() => attribution.captureAttributionFromLocation());
    assert.deepEqual(attribution.readStoredAttribution(), {});
  } finally { delete global.window; }
});

test('summary line names the source but never prints click ID values', () => {
  const line = attribution.formatAttributionSummary({ gclid: 'SECRET_CLICK_ID', utm_source: 'google', utm_medium: 'cpc', utm_campaign: 'spring' });
  assert.equal(line, 'google / cpc · campaign: spring · gclid');
  assert.ok(!line.includes('SECRET'));
  assert.equal(attribution.formatAttributionSummary({ gbraid: 'x', wbraid: 'y' }), 'gbraid, wbraid');
  assert.equal(attribution.formatAttributionSummary(null), null);
  assert.equal(attribution.formatAttributionSummary({ unknown: 'x' }), null);
});

const lead = { requestId: 'req-1', requestCode: 'APEX001', sourceLabel: 'Book Now', fullName: 'Test', phone: '5165550199', email: null, zipCode: '10001', categoryLabel: null, serviceLabel: null, issue: null, message: 'Hello', smsConsent: false, createdAt: '2026-11-28T15:00:00Z' };
test('Telegram message gets one campaign line only when attribution exists', () => {
  const withLine = formatLeadMessage({ ...lead, attributionLine: 'google / cpc · campaign: x · gclid' });
  assert.match(withLine, /🌐 Source:\nBook Now\n\n📣 Campaign:\ngoogle \/ cpc · campaign: x · gclid\n\n🆔 Request ID:/);
  for (const attributionLine of [undefined, null, '']) assert.ok(!formatLeadMessage({ ...lead, attributionLine }).includes('Campaign'));
  const long = formatLeadMessage({ ...lead, attributionLine: 'google', message: 'm'.repeat(6000) });
  assert.ok(long.length <= 4096 && long.includes('📣 Campaign:\ngoogle'), 'long message is shortened, campaign line is kept');
});

test('repository sends a re-normalized attribution object, or null, to the RPC', async () => {
  const calls = [];
  const client = { rpc(name, args) { calls.push({ name, args }); return { abortSignal: async () => ({ data: { duplicate: false, row: { id: 'row' } }, error: null }) }; } };
  const repo = createLoader({ '@/lib/supabase/server': { getSupabaseServerClient: () => client } })('src/features/booking/repository.ts');
  const base = normalizeBookNowPayload(valid);
  await repo.createServiceRequest({ ...base, attribution: { gclid: 'TEST', utm_campaign: 'x', evil: 'y', utm_source: '<b>' } });
  await repo.createServiceRequest(base);
  const [paid, organic] = calls.filter(call => call.name === 'book_now_create_request');
  assert.deepEqual(paid.args.p_attribution, { gclid: 'TEST', utm_campaign: 'x' }, 'repository enforces the whitelist even for a hand-built payload');
  assert.equal(organic.args.p_attribution, null);
  assert.ok('p_attribution' in organic.args, 'parameter is always sent so a missing migration fails loudly');
});

test('admin DTO exposes whitelisted attribution or null', async () => {
  const rows = [{ id: 'a', attribution: { gclid: 'TEST', junk: 'x' } }, { id: 'b', attribution: null }, { id: 'c', attribution: { junk: 'x' } }];
  const query = { select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: rows.shift(), error: null }) };
  const repo = createLoader({ '@/lib/supabase/server': { isSupabaseConfigured: () => true, getSupabaseServerClient: () => ({ from: () => query }) } })('src/features/admin/requests/repository.ts');
  assert.deepEqual((await repo.getAdminRequest('a')).request.attribution, { gclid: 'TEST' });
  assert.equal((await repo.getAdminRequest('b')).request.attribution, null);
  assert.equal((await repo.getAdminRequest('c')).request.attribution, null);
});

test('migration persists attribution in the request row, locally (PGlite, no hosted database)', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);');
    // PGlite ships without pgcrypto; gen_random_uuid() is built in to PostgreSQL 13+.
    const chain = ['20260911140000_create_reviews', '20260912100000_create_service_requests', '20260913100000_add_service_request_email_delivery', '20260913110000_create_admin_users', '20260914100000_admin_management', '20260914110000_customers', '20260914120000_customer_activity_events', '20260914130000_service_requests_crm_fields', '20260916100000_fix_book_now_email_status_cast', '20260918100000_service_request_number_and_source', '20260918120000_campaign_links'];
    const later = ['_service_request_attribution.sql', '_booking_idempotency.sql'].map(suffix => fs.readdirSync('supabase/migrations').find(file => file.endsWith(suffix)));
    assert.ok(later.every(Boolean), 'attribution or idempotency migration missing');
    for (const file of [...chain.map(name => name + '.sql'), ...later]) {
      await db.exec(fs.readFileSync('supabase/migrations/' + file, 'utf8').replace(/create extension if not exists pgcrypto;/g, ''));
    }
    await db.exec('set role service_role');
    const create = async (phone, attr, { withAttributionArg = true } = {}) => (await db.query(
      `select public.book_now_create_request(
        p_full_name => 'Attribution Test', p_phone => $1, p_normalized_phone => $1, p_email => null, p_normalized_email => null,
        p_zip_code => '10001', p_service_id => null, p_service_label => null, p_category_id => null, p_category_label => null,
        p_issue => null, p_message => 'Test', p_sms_consent => false, p_source_path => '/services/cooling', p_offer_code => null,
        p_offer_label => null, p_discount_percent => null${withAttributionArg ? ', p_attribution => $2::jsonb' : ''}) as result`,
      withAttributionArg ? [phone, attr] : [phone])).rows[0].result.row;

    const paid = await create('5165550101', JSON.stringify({ gclid: 'TEST', utm_campaign: 'x' }));
    assert.deepEqual(paid.attribution, { gclid: 'TEST', utm_campaign: 'x' });
    assert.deepEqual((await db.query('select attribution from public.service_requests where id = $1', [paid.id])).rows[0].attribution, { gclid: 'TEST', utm_campaign: 'x' });

    assert.equal((await create('5165550102', null)).attribution, null);
    assert.equal((await create('5165550103', '{}')).attribution, null, 'empty object stored as null');
    assert.equal((await create('5165550104', '[1,2]')).attribution, null, 'non-object stored as null');
    assert.equal((await create('5165550105', null, { withAttributionArg: false })).attribution, null, 'existing callers without the argument still work');

    await assert.rejects(create('5165550106', JSON.stringify({ gclid: 'TEST', unknown_key: 'x' })), /service_requests_attribution_shape/);
    await assert.rejects(create('5165550107', JSON.stringify({ utm_term: 'x'.repeat(4100) })), /service_requests_attribution_shape/);
    assert.equal((await db.query("select count(*)::int as n from public.service_requests where phone in ('5165550106','5165550107')")).rows[0].n, 0, 'rejected attribution leaves no row');

    for (const role of ['anon', 'authenticated']) {
      await db.exec('reset role; set role ' + role);
      await assert.rejects(create('5165550199', null), /permission denied/);
    }
  } finally { await db.close(); }
});

test('Google Ads final URLs must not use /l/: the redirect route drops the query by design', () => {
  const route = fs.readFileSync('src/app/l/[token]/route.ts', 'utf8');
  assert.match(route, /destination\.search = ""/);
  assert.ok(!/gclid|utm_/.test(route), 'campaign-link route was not modified to carry ad parameters');
  assert.match(fs.readFileSync('src/features/booking/attribution-capture.tsx', 'utf8'), /must point at the real page[\s\S]*never at \/l\/<token>/);
});
