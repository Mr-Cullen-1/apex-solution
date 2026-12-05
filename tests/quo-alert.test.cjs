/* eslint-disable @typescript-eslint/no-require-imports -- Execute real server TypeScript with a server-only test shim. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const ts = require('typescript');

const cache = new Map();
function load(file) {
  file = path.resolve(file);
  if (cache.has(file)) return cache.get(file).exports;
  const loaded = { exports: {} }; cache.set(file, loaded);
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const requireLocal = name => name === 'server-only' ? {} : name.startsWith('@/') ? load('src/' + name.slice(2) + '.ts') : name.startsWith('.') ? load(path.join(path.dirname(file), name + '.ts')) : require(name);
  new Function('require', 'module', 'exports', code)(requireLocal, loaded, loaded.exports);
  return loaded.exports;
}
const scope = { orgId: 'ORtest', phoneNumberId: 'PNtest' };
const key = 'whsec_' + Buffer.alloc(32, 5).toString('base64');
function fixture(type, changes = {}) {
  return { id: 'EVtest', apiVersion: '2026-03-30', createdAt: '2026-11-20T01:01:00Z', type, data: {
    context: { orgId: scope.orgId, phoneNumberId: scope.phoneNumberId, participants: { resolution: 'available', external: ['+15555550123'], workspace: ['+15165860826'] } },
    resource: { id: 'ACtest', direction: 'incoming', status: 'answered', createdAt: '2026-11-20T01:00:00Z', updatedAt: '2026-11-20T01:01:00Z', answeredAt: '2026-11-20T01:00:05Z', completedAt: '2026-11-20T01:01:00Z', duration: 55, hasVoicemail: false, ...changes },
  } };
}
function signedRequest(body) {
  const raw = Buffer.from(JSON.stringify(body));
  const ts_ = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac('sha256', Buffer.alloc(32, 5)).update(`msg_test.${ts_}.`).update(raw).digest('base64');
  return new Request('https://example.test/api/webhooks/quo', { method: 'POST', body: raw, headers: { 'webhook-id': 'msg_test', 'webhook-timestamp': String(ts_), 'webhook-signature': 'v1,' + signature } });
}
function eventOf(type, changes) { return load('src/features/quo/model.ts').parseWebhook(fixture(type, changes), scope); }

test('answered call produces one alert with duration; no ad attribution is claimed', () => {
  const { formatCallAlert } = load('src/features/quo/alert.ts');
  const text = formatCallAlert(eventOf('call.completed'));
  assert.match(text, /INCOMING CALL/);
  assert.match(text, /Result: ANSWERED/);
  assert.match(text, /Duration: 55s/);
  assert.match(text, /cannot be tied to an ad click/);
  assert.doesNotMatch(text, /Call the customer back/);
});

test('missed call is flagged for call-back; intermediate call.answered sends nothing', () => {
  const { formatCallAlert } = load('src/features/quo/alert.ts');
  const missed = formatCallAlert(eventOf('call.missed', { status: 'missed', answeredAt: null, completedAt: '2026-11-20T01:00:30Z', duration: 0 }));
  assert.match(missed, /MISSED/);
  assert.match(missed, /Call the customer back/);
  assert.equal(formatCallAlert(eventOf('call.answered')), null);
});

test('only the first stored observation alerts; a failing sender cannot throw', async () => {
  const { notifyCall } = load('src/features/quo/alert.ts');
  const sent = [];
  await notifyCall(eventOf('call.completed'), 'duplicate', async t => { sent.push(t); });
  await notifyCall(eventOf('call.completed'), 'stale', async t => { sent.push(t); });
  assert.equal(sent.length, 0);
  await notifyCall(eventOf('call.completed'), 'processed', async t => { sent.push(t); });
  assert.equal(sent.length, 1);
  await assert.doesNotReject(notifyCall(eventOf('call.completed'), 'processed', async () => { throw new Error('telegram down'); }));
});

test('webhook still ACKs 200 when the alert hook throws, and notifies after persisting', async () => {
  const { handleWebhook } = load('src/features/quo/webhook.ts');
  const order = [];
  const ok = await handleWebhook(signedRequest(fixture('call.completed')), {
    scope, key, log: () => {},
    persist: async () => { order.push('persist'); return 'processed'; },
    notify: async () => { order.push('notify'); throw new Error('boom'); },
  });
  assert.equal(ok.status, 200);
  assert.deepEqual(order, ['persist', 'notify']);
  const failed = await handleWebhook(signedRequest(fixture('call.completed')), {
    scope, key, log: () => {},
    persist: async () => { throw new Error('db'); },
    notify: async () => { order.push('should-not-run'); },
  });
  assert.equal(failed.status, 503);
  assert.ok(!order.includes('should-not-run'));
});
