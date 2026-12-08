/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript content modules; no network or database. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const createLoader = require('./load-ts.cjs');

const load = createLoader({});
const { legalDocuments, legalFacts } = load('src/content/legal.ts');
const { contact } = load('src/content/company.ts');

const allText = (doc) => [doc.title, doc.description, doc.lead, ...doc.sections.flatMap((s) => [s.title, ...s.blocks.flatMap((b) => (b.type === 'p' ? [b.text] : b.items))])].join('\n');
const banned = /draft|under review|being reviewed|awaiting|pending approval|not (yet )?(approved|reviewed)|coming soon|to be confirmed|\bTBD\b/i;

test('published legal pages carry no draft or under-review wording and state the real conditions', () => {
  for (const [name, doc] of Object.entries(legalDocuments)) assert.doesNotMatch(allText(doc), banned, `${name} must not say it is a draft or under review`);
  const privacy = allText(legalDocuments.privacy);
  assert.match(privacy, /admin@apexhomesupport\.com/, 'privacy contact email is published');
  assert.equal(legalFacts.privacyEmail, 'admin@apexhomesupport.com');
  for (const phrase of ['180 days', '14 months', 'Service requests: 180 days', 'Call records and call recordings: 180 days', 'Customer reviews: 180 days', 'deleted automatically']) assert.ok(privacy.includes(phrase), `retention statement missing: ${phrase}`);
  assert.match(privacy, /do not use remarketing or personalized advertising/);
  assert.match(privacy, /do not receive your name, phone number, email address or what you type into forms/);
  assert.match(privacy, /told at the start of a call that it is being recorded/);
});

test('business hours are stated once and match the owner-supplied hours everywhere they appear', () => {
  assert.equal(contact.hours, 'Monday-Friday, 9 AM-6 PM Eastern Time');
  const trust = fs.readFileSync('src/content/trust.ts', 'utf8');
  assert.doesNotMatch(trust, /Midnight|Mon–Sat|8 AM/, 'no stale or conflicting phone-hours claim');
  assert.match(trust, /Mon–Fri, 9 AM – 6 PM ET/);
});

test('the homepage results section never renders stand-in photos or waiting labels', () => {
  const source = fs.readFileSync('src/components/home/apex-results.tsx', 'utf8');
  assert.doesNotMatch(source, banned);
  assert.doesNotMatch(source, /Sample layout|PlaceholderFrame|sampleMediaId/);
  assert.match(source, /filter\(\(result\) => result\.beforeMediaId && result\.afterMediaId\)/, 'only real before/after pairs are shown');
});
