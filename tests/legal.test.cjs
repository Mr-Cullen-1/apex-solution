/* eslint-disable @typescript-eslint/no-require-imports -- Server-render the actual legal pages. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { renderToStaticMarkup } = require('react-dom/server');
const load = require('./load-ts.cjs')();

const pages = [
  { slug: 'privacy-policy', heading: 'Privacy Policy', mustMention: [/call.*recorded|recorded/i, /Quo/, /Google Tag Manager/, /Kamronbek Ergashov Zohir Ogli/] },
  { slug: 'terms', heading: 'Terms of Service', mustMention: [/\$89/, /independent/i, /Kamronbek Ergashov Zohir Ogli/] },
];

test('legal pages are real, indexable documents with own canonicals', () => {
  for (const { slug, heading, mustMention } of pages) {
    const page = load(`src/app/(marketing)/${slug}/page.tsx`);
    assert.deepEqual(page.metadata.robots, { index: true, follow: true });
    assert.equal(page.metadata.alternates.canonical, '/' + slug);
    const html = renderToStaticMarkup(page.default());
    assert.match(html, new RegExp(`<h1[^>]*>${heading}</h1>`));
    for (const pattern of mustMention) assert.match(html, pattern, `${slug} should mention ${pattern}`);
    assert.doesNotMatch(html, /awaiting|draft page structure|lorem|TODO/i);
  }
});

test('legal copy does not invent business facts that were not supplied', () => {
  const { privacyPolicy, termsOfService } = load('src/content/legal.ts');
  // The owner supplied exactly one address (the privacy contact). Any other address would be invented.
  const text = JSON.stringify([privacyPolicy, termsOfService]).split('admin@apexhomesupport.com').join('');
  assert.doesNotMatch(text, /binding arbitration|we never sell|we do not sell|governing law|@[a-z0-9-]+\.(com|net)/i);
  for (const doc of [privacyPolicy, termsOfService]) {
    const ids = doc.sections.map((section) => section.id);
    assert.equal(new Set(ids).size, ids.length, 'section ids must be unique for anchors');
  }
});

test('legal routes are in the public path list (sitemap and article links)', () => {
  const { completedPublicPaths } = load('src/content/routes.ts');
  assert.ok(completedPublicPaths.includes('/privacy-policy'));
  assert.ok(completedPublicPaths.includes('/terms'));
});
