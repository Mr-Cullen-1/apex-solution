/* eslint-disable @typescript-eslint/no-require-imports -- Route tests isolate remote side effects. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const createLoader = require('./load-ts.cjs');

const human = { fullName: 'Spam Guard Test', phone: '5165550199', zipCode: '10001', message: 'Test request', elapsedMs: 9000, website: '' };
function route(limit = { status: 'allowed' }) {
  const seen = { submitted: [], limiter: 0 };
  const load = createLoader({
    '@/features/booking/submission-adapter': { submitBookNowRequest: async payload => { seen.submitted.push(payload); return { ok: true, status: 'received', requestId: 'real-request' }; } },
    '@/features/booking/rate-limit': { checkBookingRateLimit: async () => { seen.limiter++; return limit; } },
  });
  return { post: load('src/app/api/book-now/route.ts').POST, seen };
}
const request = (body, headers = {}) => new Request('https://example.test/api/book-now', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://example.test', ...headers }, body: JSON.stringify(body) });

test('honeypot, too-fast and missing-timing submissions get a success-looking reply and touch nothing', async () => {
  const warnings = []; const saved = console.warn; console.warn = (...args) => warnings.push(args);
  try {
    const cases = [
      ['honeypot filled', { ...human, website: 'https://spam.example' }],
      ['faster than a person', { ...human, elapsedMs: 800 }],
      ['no timing field (direct API post)', { fullName: human.fullName, phone: human.phone, zipCode: human.zipCode, message: human.message }],
      ['timing is not a number', { ...human, elapsedMs: '9000' }],
      ['timing is not finite', { ...human, elapsedMs: null }],
      ['invalid fields do not reveal the filter', { elapsedMs: 100 }],
    ];
    for (const [name, body] of cases) {
      const r = route(); const response = await r.post(request(body)); const json = await response.json();
      assert.equal(response.status, 201, name); assert.equal(response.headers.get('cache-control'), 'no-store', name);
      assert.equal(json.ok, true, name); assert.equal(json.status, 'received', name); assert.match(json.requestId, /^[0-9a-f-]{36}$/, name);
      assert.notEqual(json.requestId, 'real-request', name);
      assert.equal(r.seen.submitted.length, 0, `${name}: nothing persisted`);
      assert.equal(r.seen.limiter, 0, `${name}: no rate-limit quota consumed`);
    }
    assert.equal(warnings.length, cases.length); assert.ok(warnings.every(w => ['honeypot', 'too_fast'].includes(w[1])), 'only a reason category is logged');
  } finally { console.warn = saved; }
});

test('a plausible human submission still reaches the limiter and persistence', async () => {
  for (const body of [human, { ...human, website: undefined }, { ...human, elapsedMs: 2500 }]) {
    const r = route(); const response = await r.post(request(body));
    assert.equal(response.status, 201); assert.equal((await response.json()).requestId, 'real-request');
    assert.equal(r.seen.limiter, 1); assert.equal(r.seen.submitted.length, 1);
  }
});

test('existing protections still apply to non-bots: origin, content type, validation, quota, fail-closed', async () => {
  for (const [req, status] of [
    [request(human, { origin: 'https://evil.test' }), 403],
    [request(human, { 'content-type': 'text/plain' }), 415],
    [request({ elapsedMs: 9000 }), 400],
    [request({ ...human, phone: '123' }), 400],
  ]) { const r = route(); assert.equal((await r.post(req)).status, status); assert.equal(r.seen.submitted.length, 0); assert.equal(r.seen.limiter, 0); }
  for (const [limit, status] of [[{ status: 'limited', retryAfter: 900 }, 429], [{ status: 'unavailable' }, 503]]) {
    const r = route(limit); assert.equal((await r.post(request(human))).status, status); assert.equal(r.seen.submitted.length, 0);
  }
});

test('attribution and campaign token pass the route, honeypot/timing fields are not stored', async () => {
  const r = route();
  await r.post(request({ ...human, campaignToken: 'tok-1', attribution: { gclid: 'TEST', utm_campaign: 'x', evil: 'y' } }));
  const payload = r.seen.submitted[0];
  assert.deepEqual(payload.attribution, { gclid: 'TEST', utm_campaign: 'x' });
  assert.equal(payload.campaignToken, 'tok-1');
  assert.ok(!('website' in payload) && !('elapsedMs' in payload));
});

test('modal honeypot is hidden from assistive tech and the keyboard', () => {
  const source = fs.readFileSync('src/features/booking/book-now-modal.tsx', 'utf8');
  const honeypot = source.match(/<div aria-hidden="true" inert[^>]*>\s*<input[^>]*name=\{HONEYPOT_FIELD\}[^>]*\/>/);
  assert.ok(honeypot, 'honeypot wrapper must be aria-hidden and inert');
  assert.match(honeypot[0], /tabIndex=\{-1\}/); assert.match(honeypot[0], /autoComplete="off"/);
  assert.ok(!/<label[^>]*bn-website/.test(source), 'honeypot has no visible/associated label');
  assert.match(source, /\[ELAPSED_FIELD\]: Date\.now\(\) - openedAt/);
});
