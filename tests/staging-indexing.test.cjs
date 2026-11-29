/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript modules through the existing loader. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs')({});

async function withEnv(value, run) {
  const saved = process.env.VERCEL_ENV;
  if (value === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = value;
  try { return await run(); } finally { if (saved === undefined) delete process.env.VERCEL_ENV; else process.env.VERCEL_ENV = saved; }
}
const robotsFor = value => withEnv(value, () => load('src/app/robots.ts').default());
const headersFor = value => withEnv(value, async () => {
  const load2 = require('./load-ts.cjs')({});
  const config = load2('next.config.ts').default;
  return (await config.headers())[0].headers;
});

test('robots.txt disallows everything on Vercel previews (staging) and keeps the normal rules elsewhere', async () => {
  assert.deepEqual((await robotsFor('preview')).rules, { userAgent: '*', disallow: '/' });
  assert.equal((await robotsFor('preview')).sitemap, undefined);
  for (const env of ['production', undefined, 'development']) {
    const robots = await robotsFor(env);
    assert.equal(robots.rules.allow, '/'); assert.equal(robots.rules.disallow, '/admin'); assert.match(robots.sitemap, /\/sitemap\.xml$/);
  }
});

test('X-Robots-Tag noindex is sent only for previews; the security headers are always sent', async () => {
  const preview = await headersFor('preview');
  assert.deepEqual(preview.find(item => item.key === 'X-Robots-Tag'), { key: 'X-Robots-Tag', value: 'noindex, nofollow' });
  for (const env of ['production', undefined]) assert.equal((await headersFor(env)).some(item => item.key === 'X-Robots-Tag'), false, String(env));
  for (const env of ['preview', 'production']) {
    const keys = (await headersFor(env)).map(item => item.key);
    for (const required of ['X-Content-Type-Options', 'Referrer-Policy', 'X-Frame-Options', 'Permissions-Policy']) assert.ok(keys.includes(required), `${env} ${required}`);
  }
});
