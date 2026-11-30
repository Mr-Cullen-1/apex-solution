/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript modules with an isolated database boundary. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const createLoader = require('./load-ts.cjs');

const base = createLoader({});
const { resources } = base('src/content/resources/articles.ts');
const record = base('src/content/resources/blog-record.ts');
const { validateResources } = base('src/content/resources/index.ts');
const { siteUrl } = base('src/content/site-url.ts');

const text = value => [{ type: 'text', text: value }];
const customRow = (slug, over = {}) => ({
  slug, status: 'published', published_at: '2026-11-29', category: 'heating',
  data: {
    title: `Custom ${slug}`, excerpt: 'A custom article written in the admin editor for testing.', tags: ['custom'],
    featuredImage: { src: '/resources/client-articles/furnace.webp', width: 1600, height: 900 }, featuredImageAlt: 'A furnace illustration',
    primaryKeyword: 'custom keyword', secondaryKeywords: [], seoTitle: 'Custom search title for tests', metaDescription: 'A custom search description that is comfortably long enough to pass the publication checks.',
    author: null, updatedAt: null, readingTime: 1,
    content: [{ type: 'paragraph', children: text('Body text of the custom article.') }],
    faqs: [], relatedArticles: [], relatedServices: [], ...over,
  },
});

function storeWith(rows, { configured = true, error = null, throws = false } = {}) {
  const client = { from: () => ({ select: () => ({ abortSignal: async () => { if (throws) throw new Error('boom'); return { data: error ? null : rows, error }; } }) }) };
  const load = createLoader({ '@/lib/supabase/server': { isSupabaseConfigured: () => configured, getSupabaseServerClient: () => client } });
  return { load, store: load('src/content/resources/store.ts') };
}

test('rows convert to articles and back without losing or inventing fields', () => {
  const original = resources.find(item => item.slug === 'furnace-not-heating');
  const row = { slug: original.slug, status: original.status, published_at: original.publishedAt, category: original.category, data: record.resourceToData(original) };
  const back = record.rowToResource(JSON.parse(JSON.stringify(row)));
  assert.deepEqual(back, original);
  assert.equal(record.rowToResource({ slug: 'x-y', status: 'weird', published_at: null, category: 'nope', data: 'not an object' }).status, 'draft');
  assert.equal(record.rowToResource(customRow('abc')).canonicalUrl, new URL('/blog/abc', siteUrl).toString());
});

test('merge: a post overrides the built-in with the same slug, new slugs are custom, invalid ones are rejected', () => {
  const edited = record.rowToResource({ ...customRow('furnace-not-heating'), data: { ...customRow('x').data, title: 'Edited furnace title' } });
  const custom = record.rowToResource(customRow('brand-new-guide'));
  const broken = record.rowToResource(customRow('broken-guide', { relatedServices: ['/services/does-not-exist'] }));
  const merged = record.mergeResources(resources, [edited, custom, broken], validateResources);
  assert.equal(merged.entries.find(item => item.slug === 'furnace-not-heating').title, 'Edited furnace title');
  assert.equal(merged.entries.filter(item => item.slug === 'furnace-not-heating').length, 1);
  assert.equal(merged.origin.get('furnace-not-heating'), 'edited');
  assert.equal(merged.origin.get('brand-new-guide'), 'custom');
  assert.equal(merged.origin.get('refrigerator-not-cooling'), 'built-in');
  assert.ok(!merged.entries.some(item => item.slug === 'broken-guide'));
  assert.deepEqual(merged.rejected.map(item => item.slug), ['broken-guide']);
  assert.match(merged.rejected[0].message, /Unknown related service/);
});

test('merge: an invalid edit leaves the built-in version live, and posts that reference each other are accepted in any order', () => {
  const badEdit = record.rowToResource({ ...customRow('oven-not-heating'), data: { ...customRow('x').data, content: [] } });
  const merged = record.mergeResources(resources, [badEdit], validateResources);
  assert.equal(merged.origin.get('oven-not-heating'), 'built-in');
  assert.equal(merged.rejected.length, 1);
  const a = record.rowToResource(customRow('guide-a', { relatedArticles: ['guide-b'] }));
  const b = record.rowToResource(customRow('guide-b', { relatedArticles: ['guide-a'] }));
  for (const order of [[a, b], [b, a]]) {
    const result = record.mergeResources(resources, order, validateResources);
    assert.deepEqual(result.rejected, []); assert.ok(result.origin.has('guide-a') && result.origin.has('guide-b'));
  }
});

test('store: no database, a failing database or a throwing client all fall back to the 13 built-in articles', async () => {
  const saved = console.error; const logs = []; console.error = (...args) => logs.push(args);
  try {
    for (const options of [{ configured: false }, { error: { code: '42P01' } }, { throws: true }]) {
      const { store } = storeWith([], options);
      const loaded = await store.loadResourceStore();
      assert.equal(loaded.databaseAvailable, false);
      assert.equal((await store.listPublishedResources()).length, 13);
    }
    assert.ok(!JSON.stringify(logs).includes('Custom'), 'no article content in logs');
  } finally { console.error = saved; }
});

test('store: published custom and edited posts appear; drafts and future dates do not; broken rows are logged by slug only', async () => {
  const saved = console.error; const logs = []; console.error = (...args) => logs.push(args);
  try {
    const rows = [
      customRow('live-guide'),
      customRow('draft-guide', { }), customRow('future-guide'),
      { ...customRow('furnace-not-heating'), data: { ...customRow('x').data, title: 'Edited furnace title' } },
      customRow('bad-guide', { content: [] }),
    ];
    rows[1].status = 'draft'; rows[2].published_at = '2999-01-01';
    const { store } = storeWith(rows);
    const published = await store.listPublishedResources();
    const slugs = published.map(item => item.slug);
    assert.ok(slugs.includes('live-guide')); assert.ok(!slugs.includes('draft-guide')); assert.ok(!slugs.includes('future-guide')); assert.ok(!slugs.includes('bad-guide'));
    assert.equal(published.find(item => item.slug === 'furnace-not-heating').title, 'Edited furnace title');
    assert.equal(slugs.length, 14);
    assert.ok(logs.some(args => args[0] === '[blog_post_rejected]' && args[1] === 'bad-guide'));
    assert.ok(!JSON.stringify(logs).includes('Body text'));
  } finally { console.error = saved; }
});

test('public routes serve admin posts: page, metadata, sitemap, category and legacy redirect; hidden posts are 404', async () => {
  const { load } = storeWith([customRow('live-guide'), Object.assign(customRow('draft-guide'), { status: 'draft' })]);
  const withNav = createLoader({
    '@/lib/supabase/server': { isSupabaseConfigured: () => true, getSupabaseServerClient: () => ({ from: () => ({ select: () => ({ abortSignal: async () => ({ data: [customRow('live-guide'), Object.assign(customRow('draft-guide'), { status: 'draft' })], error: null }) }) }) }) },
    'next/navigation': { notFound: () => { throw new Error('NOT_FOUND'); }, permanentRedirect: url => { throw new Error('REDIRECT ' + url); } },
    '@/components/ui/booking-link': { BookingLink: () => React.createElement('button', null, 'Book') },
    '@/features/booking/book-now-context': { useBookNow: () => ({ open() {}, isOpen: false }) },
  });
  void load;
  const page = withNav('src/app/(marketing)/blog/[slug]/page.tsx');
  assert.equal(page.dynamicParams, true); assert.equal(page.revalidate, 300);
  const params = await page.generateStaticParams();
  assert.equal(params.length, 14); assert.ok(params.some(item => item.slug === 'live-guide')); assert.ok(!params.some(item => item.slug === 'draft-guide'));
  const props = slug => ({ params: Promise.resolve({ slug }) });
  assert.equal((await page.generateMetadata(props('live-guide'))).alternates.canonical, new URL('/blog/live-guide', siteUrl).toString());
  assert.ok(renderToStaticMarkup(await page.default(props('live-guide'))).includes('Body text of the custom article.'));
  await assert.rejects(page.default(props('draft-guide')), /NOT_FOUND/);
  await assert.rejects(page.generateMetadata(props('draft-guide')), /NOT_FOUND/);
  const sitemap = await withNav('src/app/sitemap.ts').default();
  assert.ok(sitemap.some(item => item.url === new URL('/blog/live-guide', siteUrl).toString()));
  assert.ok(!sitemap.some(item => item.url.includes('draft-guide')));
  await assert.rejects(withNav('src/app/(marketing)/resources/[slug]/page.tsx').default(props('live-guide')), /REDIRECT \/blog\/live-guide/);
  const listing = withNav('src/app/(marketing)/blog/page.tsx');
  assert.ok(renderToStaticMarkup(await listing.default()).includes('Custom live-guide'));
});

test('homepage picks, service-page guides and related lists', async () => {
  const { store } = storeWith([]);
  const published = await store.listPublishedResources();
  const picks = store.homepageGuides(published);
  assert.equal(picks.length, 3);
  assert.equal(new Set(picks.map(item => item.category)).size, 3, 'one per category');
  assert.deepEqual(picks.map(item => item.category), ['heating', 'refrigerators', 'washers-dryers'], 'homeowner topics first when dates tie');
  const newest = { ...published[0], slug: 'newest-guide', id: 'newest-guide', publishedAt: '2026-12-01', category: 'ovens' };
  assert.equal(store.homepageGuides([newest, ...published])[0].slug, 'newest-guide', 'a newer post appears first with no extra step');
  const forFurnace = store.guidesForService(['/services/heating/furnace-repair'], published);
  assert.ok(forFurnace.length > 0 && forFurnace.every(item => item.relatedServices.includes('/services/heating/furnace-repair')));
  assert.deepEqual(store.guidesForService(['/services/none'], published), []);
  const furnace = published.find(item => item.slug === 'furnace-not-heating');
  assert.ok(store.relatedPublished(furnace, published).every(item => furnace.relatedArticles.includes(item.slug) && item.slug !== furnace.slug));
});

test('service pages and the homepage render the new guide sections', async () => {
  const { load } = storeWith([]);
  const withNav = createLoader({ '@/lib/supabase/server': { isSupabaseConfigured: () => false, getSupabaseServerClient: () => { throw new Error('offline'); } }, 'next/navigation': { notFound: () => { throw new Error('NOT_FOUND'); } } });
  void load;
  const { LatestGuides } = withNav('src/components/resources/latest-guides.tsx');
  const { RelatedGuides } = withNav('src/components/resources/related-guides.tsx');
  const store = withNav('src/content/resources/store.ts');
  const published = await store.listPublishedResources();
  const home = renderToStaticMarkup(React.createElement(LatestGuides, { articles: store.homepageGuides(published) }));
  assert.match(home, /href="\/blog"/); assert.equal((home.match(/<article/g) || []).length, 3);
  assert.equal(renderToStaticMarkup(React.createElement(LatestGuides, { articles: [] })), '');
  const guides = renderToStaticMarkup(React.createElement(RelatedGuides, { articles: store.guidesForService(['/services/heating/furnace-repair'], published) }));
  assert.match(guides, /Read before you book/); assert.match(guides, /href="\/blog\/furnace-not-heating"/);
  assert.equal(renderToStaticMarkup(React.createElement(RelatedGuides, { articles: [] })), '');
});
