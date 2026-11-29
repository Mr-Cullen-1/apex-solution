/* eslint-disable @typescript-eslint/no-require-imports -- Standalone operator script, not part of the app bundle. */
// Staging smoke test for the booking flow. Sends a FEW clearly-marked test requests to an
// isolated staging deployment and prints what to verify by hand (admin row, Telegram, email).
//
//   STAGING_URL=https://your-staging-preview.vercel.app node scripts/staging-smoke.cjs --confirm-not-production
//
// Vercel previews sit behind Vercel Authentication. If you created a "Protection Bypass for
// Automation" secret for the project, pass it as VERCEL_AUTOMATION_BYPASS_SECRET and it is sent
// only as the x-vercel-protection-bypass header. Never commit it or paste it into chat.
// It never runs without the confirm flag and refuses the production hostname. It creates real
// rows in whatever database the target deployment uses, so point it ONLY at staging.
// It does not read .env files and sends no secrets.
const crypto = require('node:crypto');

const PRODUCTION_HOSTS = ['apexhomesupport.com', 'www.apexhomesupport.com'];
const raw = process.env.STAGING_URL;
if (!raw || !process.argv.includes('--confirm-not-production')) {
  console.error('Usage: STAGING_URL=https://<staging-host> node scripts/staging-smoke.cjs --confirm-not-production');
  process.exit(2);
}
const base = new URL(raw);
if (PRODUCTION_HOSTS.includes(base.hostname)) {
  console.error('Refusing to run against the production hostname.');
  process.exit(2);
}

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const authHeaders = bypass ? { 'x-vercel-protection-bypass': bypass } : {};
const results = [];
function check(name, ok, detail = '') { results.push({ name, ok }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); }
async function post(body) {
  const response = await fetch(new URL('/api/book-now', base), { method: 'POST', headers: { 'content-type': 'application/json', ...authHeaders }, body: JSON.stringify(body) });
  let json = null; try { json = await response.json(); } catch { /* not JSON */ }
  return { status: response.status, json };
}

(async () => {
  console.log(`Target: ${base.origin}\n`);
  for (const path of ['/', '/services/cooling', '/blog', '/robots.txt', '/sitemap.xml']) {
    const response = await fetch(new URL(path, base), { redirect: 'manual', headers: authHeaders });
    check(`GET ${path} is 200`, response.status === 200, String(response.status));
  }

  // Fictional 555-01xx range so no real subscriber is ever contacted.
  const phone = `516555${String(100 + crypto.randomInt(100)).padStart(4, '0')}`;
  const key = crypto.randomUUID();
  const human = {
    fullName: 'STAGING SMOKE TEST', phone, zipCode: '10001', message: 'Automated staging smoke test. Safe to delete.',
    serviceTextConsent: false, categoryId: 'cooling', serviceId: 'ac-repair', offer: false, issue: '', sourcePath: '/services/cooling/ac-repair',
    campaignToken: '', attribution: { gclid: 'STAGING_SMOKE_TEST', utm_source: 'staging', utm_medium: 'smoke', utm_campaign: 'smoke-test' },
    idempotencyKey: key, website: '', elapsedMs: 9000,
  };

  const first = await post(human);
  check('human booking returns 201 received', first.status === 201 && first.json?.ok === true && first.json?.status === 'received', `status=${first.status}`);
  const replay = await post(human);
  check('replay of the same idempotency key returns the same request id', replay.status === 201 && replay.json?.requestId === first.json?.requestId, `ids ${first.json?.requestId} / ${replay.json?.requestId}`);

  const honeypot = await post({ ...human, idempotencyKey: crypto.randomUUID(), website: 'https://spam.example' });
  check('honeypot submission gets a success-looking reply', honeypot.status === 201 && honeypot.json?.status === 'received');
  const fast = await post({ ...human, idempotencyKey: crypto.randomUUID(), elapsedMs: 300 });
  check('too-fast submission gets a success-looking reply', fast.status === 201 && fast.json?.status === 'received');

  console.log('\nVERIFY BY HAND (the script cannot see the database or inboxes):');
  console.log(` 1. Admin > Requests shows exactly ONE "STAGING SMOKE TEST" row for phone ${phone}, request id ${first.json?.requestId}.`);
  console.log('    Its "Campaign attribution" card shows gclid STAGING_SMOKE_TEST, source staging, campaign smoke-test.');
  console.log(' 2. The test Telegram group received ONE message for it, with a "Campaign:" line, and no message for the replay.');
  console.log(` 3. NO rows exist for the honeypot id ${honeypot.json?.requestId} or the too-fast id ${fast.json?.requestId}.`);
  console.log(' 4. Delete the test rows after verification, using only your approved cleanup process.');
  const failed = results.filter(r => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} automated checks passed.`);
  process.exit(failed ? 1 : 0);
})().catch(error => { console.error('Smoke test crashed:', error.message); process.exit(1); });
