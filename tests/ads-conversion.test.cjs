/* eslint-disable @typescript-eslint/no-require-imports -- Node CommonJS harness for the actual TypeScript domain modules. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const createLoader = require('./load-ts.cjs');

const load = createLoader({});
const { isReceivedSubmission, createIdempotencyKey } = load('src/features/booking/model.ts');
const modal = fs.readFileSync('src/features/booking/book-now-modal.tsx', 'utf8');
const context = fs.readFileSync('src/features/booking/book-now-context.tsx', 'utf8');

test('a booking counts as a conversion only for HTTP 201 plus the server\'s own received status', () => {
  assert.equal(isReceivedSubmission(201, { ok: true, status: 'received', requestId: 'x' }), true);
  const failures = [
    [200, { ok: true, status: 'received' }],
    [202, { ok: true, status: 'received' }],
    [201, { ok: false, status: 'received' }],
    [201, { ok: true, status: 'error' }],
    [201, { ok: true }],
    [201, { status: 'received' }],
    [400, { ok: false, status: 'invalid', errors: { phone: 'x' } }],
    [429, { ok: false, status: 'error', message: 'Too many requests' }],
    [503, { ok: false, status: 'not_configured', message: 'x' }],
    [500, { ok: false, status: 'error', message: 'x' }],
    [201, null], [201, undefined], [201, 'received'], [201, []], [201, 42],
  ];
  for (const [status, body] of failures) assert.equal(isReceivedSubmission(status, body), false, `${status} ${JSON.stringify(body)}`);
});

test('modal fires form_submit only through the success predicate, once per open form, with the form\'s event_id', () => {
  const calls = [...modal.matchAll(/trackEvent\("form_submit"/g)];
  assert.equal(calls.length, 1, 'exactly one form_submit call site');
  const block = modal.match(/if \(isReceivedSubmission\(response\.status, data\) && !looksAutomated && !analyticsSubmittedRef\.current\) \{([\s\S]*?)\n      \}/);
  assert.ok(block, 'form_submit is guarded by isReceivedSubmission, the bot signals and the once-only ref');
  assert.match(modal, /const looksAutomated = evaluateSpamSignals\(spamFields\)\.bot;/);
  assert.match(block[1], /analyticsSubmittedRef\.current = true;/);
  assert.match(block[1], /trackEvent\("form_submit", \{[^}]*event_id: idempotencyKey/);
  // Same key the server stores, generated once per open form (retries reuse it).
  assert.match(modal, /const \[idempotencyKey\] = useState\(createIdempotencyKey\)/);
  assert.match(modal, /body: JSON\.stringify\(\{ \.\.\.payload,/);
  assert.ok(modal.indexOf('await fetch("/api/book-now"') < modal.indexOf('trackEvent("form_submit"'), 'only after the response');
  // Nothing before the response, in the failure path or the catch block can fire it.
  const afterCatch = modal.slice(modal.indexOf('} catch {'));
  assert.ok(!afterCatch.includes('form_submit'), 'network failure path never reports a conversion');
});

test('submissions the server bot filter swallows (success-shaped 201, nothing stored) are flagged client-side', () => {
  const { evaluateSpamSignals, HONEYPOT_FIELD, ELAPSED_FIELD } = load('src/features/booking/spam-guard.ts');
  assert.equal(evaluateSpamSignals({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: 9000 }).bot, false);
  assert.equal(evaluateSpamSignals({ [HONEYPOT_FIELD]: 'x', [ELAPSED_FIELD]: 9000 }).bot, true);
  assert.equal(evaluateSpamSignals({ [HONEYPOT_FIELD]: '', [ELAPSED_FIELD]: 800 }).bot, true);
});

test('idempotency key used as event_id is a UUID the analytics layer accepts', () => {
  global.crypto ??= require('node:crypto').webcrypto;
  const key = createIdempotencyKey();
  assert.match(key, /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
});

test('Book Now URL sync removes booking parameters but keeps only the allowlisted ad parameters', () => {
  assert.match(context, /router\.replace\(pathname \+ attributionQueryString\(searchParams\.toString\(\)\), \{ scroll: false \}\)/);
  assert.ok(!/router\.replace\(pathname, /.test(context), 'no replace that drops the click ID');
  const { attributionQueryString } = load('src/features/booking/attribution.ts');
  const search = new URLSearchParams('book=1&service=ac-repair&campaign=tok&gclid=G1&utm_source=google&email=a%40b.test').toString();
  assert.equal(attributionQueryString(search), '?gclid=G1&utm_source=google');
});

test('campaign-link route is untouched and attribution capture mounts before the URL sync can run', () => {
  const route = fs.readFileSync('src/app/l/[token]/route.ts', 'utf8');
  assert.match(route, /destination\.search = ""/);
  const layout = fs.readFileSync('src/app/(marketing)/layout.tsx', 'utf8');
  assert.ok(layout.indexOf('<AttributionCapture />') > layout.indexOf('<BookNowProvider>'));
  assert.ok(!/AttributionCapture/.test(fs.readFileSync('src/app/layout.tsx', 'utf8')), 'not mounted for admin');
});
