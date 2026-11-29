/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript modules, isolated boundaries, disposable PGlite. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { PGlite } = require('@electric-sql/pglite');
const createLoader = require('./load-ts.cjs');

const base = createLoader({});
const { resources } = base('src/content/resources/articles.ts');
const { buildBlogPost, buildImageLibrary, readingMinutes } = base('src/features/admin/blog/build-post.ts');
const { blogFormInitial, blogFormOptions } = base('src/features/admin/blog/form-data.ts');
const md = base('src/features/blog/markdown.ts');
const images = buildImageLibrary(resources);
const ctx = (over = {}) => ({ existing: resources, base: undefined, images, today: '2026-11-29', ...over });
const goodInput = (over = {}) => ({
  slug: 'how-to-bleed-a-radiator', title: 'How to bleed a radiator', excerpt: 'A short, practical guide to bleeding a radiator safely at home.', categoryId: 'heating', status: 'published', publishedAt: '2026-11-29',
  seoTitle: 'How to bleed a radiator | Apex', metaDescription: 'Step by step radiator bleeding guide with safety checks and when to call a professional for hydronic heating.', primaryKeyword: 'bleed a radiator',
  secondaryKeywords: 'radiator, boiler', tags: 'radiator, heating', featuredImageSrc: '/resources/client-articles/furnace.webp', featuredImageAlt: 'A closed residential furnace and ductwork',
  featuredImageCaption: '', relatedServices: ['/services/heating/boiler-repair'], relatedArticles: ['furnace-not-heating'],
  body: '## Before you start\n\nTurn the heating **off** and let the radiators cool.\n\n1. Find the valve\n2. Open it slowly\n\nSee the [boiler repair page](/services/heating/boiler-repair).\n', ...over,
});

test('a complete article is built, with reading time, dates and the canonical address computed server-side', () => {
  const result = buildBlogPost(goodInput(), ctx());
  assert.equal(result.ok, true, JSON.stringify(result.errors));
  const a = result.article;
  assert.equal(a.slug, 'how-to-bleed-a-radiator'); assert.equal(a.status, 'published'); assert.equal(a.id, a.slug);
  assert.equal(a.categoryLabel, 'Heating'); assert.equal(a.readingTime, 1); assert.equal(a.updatedAt, null, 'published today: not yet an update');
  assert.deepEqual(a.secondaryKeywords, ['radiator', 'boiler']); assert.deepEqual(a.tags, ['radiator', 'heating']);
  assert.deepEqual(a.featuredImage, { src: '/resources/client-articles/furnace.webp', width: 1600, height: 900 }, 'dimensions come from the library, never the client');
  assert.match(a.canonicalUrl, /\/blog\/how-to-bleed-a-radiator$/);
  assert.equal(a.author.name, 'Apex Home Services'); assert.equal(a.editorialNote, null);
  assert.deepEqual(a.content.map(block => block.type), ['heading', 'paragraph', 'list', 'paragraph']);
  assert.equal(buildBlogPost(goodInput({ publishedAt: '2026-11-01' }), ctx()).article.updatedAt, '2026-11-29', 'edited after publication');
  assert.equal(readingMinutes([{ type: 'paragraph', children: [{ type: 'text', text: 'word '.repeat(450) }] }]), 3);
});

test('a bare draft can be saved, but nothing incomplete can be published', () => {
  const draft = buildBlogPost({ slug: 'work-in-progress', title: 'Work in progress', categoryId: 'ovens', status: 'draft', body: '' }, ctx());
  assert.equal(draft.ok, true, JSON.stringify(draft.errors));
  assert.equal(draft.article.status, 'draft'); assert.equal(draft.article.readingTime, null); assert.equal(draft.article.publishedAt, null);
  const incomplete = buildBlogPost({ slug: 'half-done', title: 'Half done', categoryId: 'ovens', status: 'published', body: '' }, ctx());
  assert.equal(incomplete.ok, false);
  for (const field of ['publishedAt', 'seoTitle', 'metaDescription', 'primaryKeyword', 'featuredImageSrc', 'excerpt']) assert.ok(incomplete.errors[field], field);
});

test('every field is validated on the server', () => {
  const cases = [
    [{ slug: 'Bad Slug' }, 'slug'], [{ slug: 'ab' }, 'slug'], [{ slug: 'category' }, 'slug'], [{ slug: 'new' }, 'slug'], [{ slug: 'furnace-not-heating' }, 'slug'],
    [{ slug: 'a'.repeat(101) }, 'slug'], [{ title: '' }, 'title'], [{ title: 'x'.repeat(121) }, 'title'], [{ categoryId: 'nope' }, 'categoryId'], [{ status: 'archived' }, 'status'],
    [{ publishedAt: '2026-13-45' }, 'publishedAt'], [{ publishedAt: '' }, 'publishedAt'], [{ metaDescription: 'x'.repeat(201) }, 'metaDescription'], [{ seoTitle: 'x'.repeat(121) }, 'seoTitle'],
    [{ tags: Array.from({ length: 13 }, (_, i) => `t${i}`).join(',') }, 'tags'], [{ featuredImageSrc: '/resources/evil.webp' }, 'featuredImageSrc'], [{ featuredImageSrc: 'https://evil.test/a.png' }, 'featuredImageSrc'],
    [{ featuredImageAlt: '' }, 'featuredImageAlt'], [{ relatedServices: ['/services/none'] }, 'relatedServices'], [{ relatedArticles: ['no-such-article'] }, 'relatedArticles'],
    [{ body: 'x'.repeat(60_001) }, 'body'], [{ body: '# One\n\ntext' }, 'body'], [{ body: 'This **never closes' }, 'body'],
  ];
  for (const [over, field] of cases) {
    const result = buildBlogPost(goodInput(over), ctx());
    assert.equal(result.ok, false, JSON.stringify(over)); assert.ok(result.errors[field], `${field} for ${JSON.stringify(over).slice(0, 60)}`);
  }
  for (const junk of [null, undefined, 'x', 42, []]) assert.equal(buildBlogPost(junk, ctx()).ok, false);
});

test('the site publication rules still apply: unapproved external links and unknown pages are rejected', () => {
  const external = buildBlogPost(goodInput({ body: 'A paragraph with [a link](https://evil.example/phish) in it.' }), ctx());
  assert.equal(external.ok, false); assert.match(external.errors.form, /publication rules.*Invalid internal resource link/);
  assert.equal(buildBlogPost(goodInput({ body: 'See [a page](/not-a-page) now.' }), ctx()).ok, false);
  assert.equal(buildBlogPost(goodInput({ body: 'Call [us](tel:+15165860826) or see [guide](/blog/furnace-not-heating).' }), ctx()).ok, true);
  assert.equal(buildBlogPost(goodInput({ body: '## A\n\n### B\n\ntext\n\n### C {#section-b}\n\ntext' }), ctx()).ok, false, 'duplicate heading id');
  assert.equal(buildBlogPost(goodInput({ body: '### Starts at H3\n\ntext' }), ctx()).ok, false, 'H3 needs a preceding H2');
});

test('HTML typed into any field is stored as plain text and can never execute', () => {
  const attack = '<script>alert(1)</script><img src=x onerror=alert(1)>';
  const result = buildBlogPost(goodInput({ title: attack, body: `## ${attack}\n\n${attack}\n` }), ctx());
  assert.equal(result.ok, true);
  assert.equal(result.article.title, attack);
  assert.ok(result.article.content.every(block => block.type !== 'heading' ? block.children.every(part => part.type === 'text') : true));
});

test('editing a built-in article through the form changes nothing it did not touch', () => {
  for (const original of resources.filter(item => item.status === 'published')) {
    const { values } = blogFormInitial(original, '2026-11-29');
    const result = buildBlogPost(values, ctx({ base: original }));
    assert.equal(result.ok, true, `${original.slug}: ${JSON.stringify(result.errors)}`);
    const a = result.article;
    assert.deepEqual(md.normalizeBlocks(a.content), md.normalizeBlocks(original.content), `${original.slug} body`);
    for (const key of ['slug', 'title', 'excerpt', 'seoTitle', 'metaDescription', 'primaryKeyword', 'category', 'publishedAt', 'canonicalUrl', 'featuredImage', 'featuredImageAlt', 'featuredImageCaption', 'author', 'sourceDocument', 'faqs', 'relatedArticles', 'relatedServices', 'tags', 'secondaryKeywords']) {
      assert.deepEqual(a[key], original[key], `${original.slug}.${key}`);
    }
  }
});

test('an article whose body the editor cannot represent keeps its body untouched', () => {
  const locked = { ...resources[0], content: [...resources[0].content, { type: 'callout', tone: 'tip', title: 'Tip', children: [{ type: 'text', text: 'Keep this' }] }] };
  const { values, bodyLocked } = blogFormInitial(locked, '2026-11-29');
  assert.equal(bodyLocked, true); assert.equal(values.body, '');
  const result = buildBlogPost({ ...values, title: 'Retitled but body kept', body: 'Attempt to overwrite the body' }, ctx({ base: locked, existing: [locked, ...resources.slice(1)] }));
  assert.equal(result.ok, true);
  assert.deepEqual(result.article.content, locked.content);
  assert.equal(result.article.title, 'Retitled but body kept');
});

test('form options expose only approved images, real services and the existing articles', () => {
  const options = blogFormOptions(resources);
  assert.ok(options.images.length >= 10 && options.images.every(image => /^\/(resources|brand)\//.test(image.src)));
  assert.ok(options.services.some(service => service.href === '/services/heating/boiler-repair'));
  assert.equal(options.articles.length, 17); assert.ok(options.categories.some(category => category.id === 'heating'));
});

// ------------------------------------------------------------------ actions ----
function actionHarness({ authorized = true, databaseAvailable = true, saveResult = { ok: true }, deleteResult = { ok: true, deleted: true } } = {}) {
  const calls = { revalidate: [], saved: [], deleted: [] };
  const load = createLoader({
    'next/cache': { revalidatePath: (...args) => calls.revalidate.push(args) },
    '@/features/admin/auth/require-admin': { requireAdmin: async () => { if (!authorized) throw new Error('REDIRECT_TO_LOGIN'); return { userId: 'admin-1', role: 'ADMIN', email: 'a@example.test', mustChangePassword: false }; } },
    './repository': {
      getBlogPostForEdit: async slug => ({ article: resources.find(item => item.slug === slug), entries: resources, origin: 'built-in', databaseAvailable }),
      saveBlogPost: async (adminId, article, createOnly) => { calls.saved.push({ adminId, article, createOnly }); return saveResult; },
      deleteBlogPost: async (adminId, slug) => { calls.deleted.push({ adminId, slug }); return deleteResult; },
    },
  });
  return { actions: load('src/features/admin/blog/actions.ts'), calls };
}

test('save action: requires an admin, refuses when the database is down, and writes nothing for invalid input', async () => {
  let h = actionHarness({ authorized: false });
  await assert.rejects(h.actions.saveBlogPostAction(null, goodInput()), /REDIRECT_TO_LOGIN/);
  assert.equal(h.calls.saved.length, 0); assert.equal(h.calls.revalidate.length, 0);
  h = actionHarness({ databaseAvailable: false });
  const down = await h.actions.saveBlogPostAction(null, goodInput());
  assert.equal(down.ok, false); assert.match(down.errors.form, /not reachable/); assert.equal(h.calls.saved.length, 0);
  h = actionHarness();
  const invalid = await h.actions.saveBlogPostAction(null, goodInput({ title: '' }));
  assert.equal(invalid.ok, false); assert.ok(invalid.errors.title); assert.equal(h.calls.saved.length, 0); assert.equal(h.calls.revalidate.length, 0);
  assert.equal((await h.actions.saveBlogPostAction('../etc/passwd', goodInput())).ok, false);
  assert.equal((await h.actions.saveBlogPostAction('no-such-article', goodInput())).ok, false);
});

test('save action: new article is create-only, passes the admin id, and refreshes every public page that shows it', async () => {
  const h = actionHarness();
  const result = await h.actions.saveBlogPostAction(null, goodInput());
  assert.deepEqual(result, { ok: true, slug: 'how-to-bleed-a-radiator' });
  assert.equal(h.calls.saved.length, 1); assert.equal(h.calls.saved[0].adminId, 'admin-1'); assert.equal(h.calls.saved[0].createOnly, true);
  const paths = h.calls.revalidate.map(args => args.join('|'));
  for (const expected of ['/blog', '/blog/how-to-bleed-a-radiator', '/blog/category/heating', '/', '/sitemap.xml', '/services/[category]|page', '/services/[category]/[service]|page', '/admin/blog']) assert.ok(paths.includes(expected), expected);
});

test('save action: editing a built-in is an upsert, a category change refreshes old and new category, a slug clash is reported on the slug', async () => {
  const original = resources.find(item => item.slug === 'furnace-not-heating');
  const { values } = blogFormInitial(original, '2026-11-29');
  const h = actionHarness();
  const result = await h.actions.saveBlogPostAction(original.slug, { ...values, categoryId: 'ovens', title: 'Furnace not heating? Start here' });
  assert.equal(result.ok, true); assert.equal(h.calls.saved[0].createOnly, false);
  const paths = h.calls.revalidate.map(args => args[0]);
  assert.ok(paths.includes('/blog/category/ovens') && paths.includes('/blog/category/heating'));
  const clash = actionHarness({ saveResult: { ok: false, message: 'An article with this address already exists.', conflict: true } });
  const conflict = await clash.actions.saveBlogPostAction(null, goodInput());
  assert.equal(conflict.ok, false); assert.ok(conflict.errors.slug); assert.equal(clash.calls.revalidate.length, 0, 'nothing refreshed after a failed save');
  const failed = await actionHarness({ saveResult: { ok: false, message: 'The article could not be saved right now. Please try again.' } }).actions.saveBlogPostAction(null, goodInput());
  assert.ok(failed.errors.form);
});

test('delete action: requires an admin, validates the slug and refreshes the public pages', async () => {
  await assert.rejects(actionHarness({ authorized: false }).actions.deleteBlogPostAction('furnace-not-heating'), /REDIRECT_TO_LOGIN/);
  const h = actionHarness();
  assert.equal((await h.actions.deleteBlogPostAction('Bad Slug!')).ok, false); assert.equal(h.calls.deleted.length, 0);
  assert.deepEqual(await h.actions.deleteBlogPostAction('furnace-not-heating'), { ok: true });
  assert.deepEqual(h.calls.deleted, [{ adminId: 'admin-1', slug: 'furnace-not-heating' }]);
  assert.ok(h.calls.revalidate.some(args => args[0] === '/blog/furnace-not-heating'));
  const failed = actionHarness({ deleteResult: { ok: false, message: 'nope' } });
  assert.equal((await failed.actions.deleteBlogPostAction('furnace-not-heating')).ok, false); assert.equal(failed.calls.revalidate.length, 0);
});

// --------------------------------------------------------------- repository ----
test('repository writes through the admin RPC, maps errors and never logs article content', async () => {
  const saved = console.error; const logs = []; console.error = (...args) => logs.push(args);
  try {
    const rpcCalls = []; let outcome = { error: null, data: true };
    const client = { rpc(name, args) { rpcCalls.push({ name, args }); return { abortSignal: async () => { if (outcome.throws) throw new Error('boom'); return outcome; } }; } };
    const load = createLoader({ '@/lib/supabase/server': { isSupabaseConfigured: () => true, getSupabaseServerClient: () => client } });
    const repo = load('src/features/admin/blog/repository.ts');
    const article = buildBlogPost(goodInput(), ctx()).article;
    assert.deepEqual(await repo.saveBlogPost('admin-1', article, true), { ok: true });
    const call = rpcCalls[0];
    assert.equal(call.name, 'admin_save_blog_post'); assert.equal(call.args.p_admin_user_id, 'admin-1'); assert.equal(call.args.p_create_only, true);
    assert.equal(call.args.p_slug, article.slug); assert.equal(call.args.p_category, 'heating'); assert.equal(call.args.p_status, 'published'); assert.equal(call.args.p_published_at, '2026-11-29');
    assert.ok(!('canonicalUrl' in call.args.p_data) && !('id' in call.args.p_data) && !('slug' in call.args.p_data), 'columns and derived values are not duplicated in data');
    outcome = { error: { code: '23505' } }; assert.equal((await repo.saveBlogPost('a', article, true)).conflict, true);
    outcome = { error: { code: 'XX000', message: 'Body text leaked?' } }; assert.equal((await repo.saveBlogPost('a', article, false)).ok, false);
    outcome = { throws: true }; assert.equal((await repo.saveBlogPost('a', article, false)).ok, false);
    outcome = { error: null, data: false }; assert.deepEqual(await repo.deleteBlogPost('a', 'x'), { ok: true, deleted: false });
    outcome = { error: { code: 'XX000' } }; assert.equal((await repo.deleteBlogPost('a', 'x')).ok, false);
    assert.ok(!JSON.stringify(logs).includes('Body text'));
    const off = createLoader({ '@/lib/supabase/server': { isSupabaseConfigured: () => false, getSupabaseServerClient: () => { throw new Error('offline'); } } })('src/features/admin/blog/repository.ts');
    assert.equal((await off.saveBlogPost('a', article, true)).ok, false);
    const view = await off.getBlogAdminView();
    assert.equal(view.databaseAvailable, false); assert.equal(view.items.length, 17);
    assert.ok(view.items.filter(item => item.live).length === 13 && view.items.filter(item => item.status === 'draft').length === 4);
  } finally { console.error = saved; }
});

// ---------------------------------------------------------------- migration ----
test('blog_posts migration: admin-only writes, constraints and no access for public roles (PGlite, local only)', async () => {
  const db = new PGlite();
  try {
    await db.exec('create role anon; create role authenticated; create role service_role bypassrls; create schema auth; create table auth.users(id uuid primary key default gen_random_uuid(), email text);');
    for (const name of ['20260911140000_create_reviews', '20260913110000_create_admin_users', '20261129100000_blog_posts']) {
      await db.exec(fs.readFileSync(`supabase/migrations/${name}.sql`, 'utf8').replace(/create extension if not exists pgcrypto;/g, ''));
    }
    const admin = (await db.query("insert into auth.users (email) values ('a@example.test') returning id")).rows[0].id;
    const inactive = (await db.query("insert into auth.users (email) values ('b@example.test') returning id")).rows[0].id;
    await db.query("insert into public.admin_users (user_id, role, is_active) values ($1, 'ADMIN', true), ($2, 'ADMIN', false)", [admin, inactive]);
    const data = JSON.stringify({ title: 'T', content: [] });
    await db.exec('set role service_role');
    const save = (who, slug, over = {}) => db.query('select to_jsonb(public.admin_save_blog_post($1, $2, $3, $4, $5, $6::jsonb, $7)) as row',
      [who, slug, over.status ?? 'published', over.date === undefined ? '2026-11-29' : over.date, over.category ?? 'heating', over.data ?? data, over.createOnly ?? false]);

    const created = (await save(admin, 'first-post')).rows[0].row;
    assert.equal(created.slug, 'first-post'); assert.equal(created.updated_by, admin);
    const updated = (await save(admin, 'first-post', { status: 'draft', date: null, data: JSON.stringify({ title: 'T2', content: [] }) })).rows[0].row;
    assert.equal(updated.status, 'draft'); assert.equal(updated.data.title, 'T2');
    assert.equal((await db.query('select count(*)::int as n from public.blog_posts')).rows[0].n, 1, 'upsert, not a second row');
    await assert.rejects(save(admin, 'first-post', { createOnly: true }), /already exists/);

    await assert.rejects(save(inactive, 'x-post'), /not an active admin/);
    await assert.rejects(save('00000000-0000-0000-0000-000000000000', 'x-post'), /not an active admin/);
    await assert.rejects(db.query('select public.admin_delete_blog_post($1, $2)', [inactive, 'first-post']), /not an active admin/);

    for (const [over, slug, pattern] of [
      [{}, 'Bad_Slug', /blog_posts_slug_shape/], [{}, 'a'.repeat(101), /blog_posts_slug_shape/], [{ status: 'archived' }, 'ok-slug', /blog_posts_status_allowed/],
      [{ date: null }, 'ok-slug', /blog_posts_published_has_date/], [{ data: '[]' }, 'ok-slug', /blog_posts_data_shape/], [{ data: JSON.stringify({ content: 'not-array' }) }, 'ok-slug', /blog_posts_data_shape/],
      [{ data: JSON.stringify({ content: [], pad: 'x'.repeat(400_100) }) }, 'ok-slug', /blog_posts_data_shape/],
    ]) await assert.rejects(save(admin, slug, over), pattern, `${slug} ${JSON.stringify(over).slice(0, 40)}`);

    assert.equal((await db.query('select public.admin_delete_blog_post($1, $2) as ok', [admin, 'first-post'])).rows[0].ok, true);
    assert.equal((await db.query('select public.admin_delete_blog_post($1, $2) as ok', [admin, 'first-post'])).rows[0].ok, false);

    await assert.rejects(db.query("insert into public.blog_posts (slug, status, category, data) values ('direct', 'draft', 'heating', '{\"content\":[]}')"), /permission denied/, 'service_role can read but only write through the checked RPCs');
    await db.exec('reset role');
    for (const role of ['anon', 'authenticated']) {
      await db.exec('set role ' + role);
      await assert.rejects(db.query('select * from public.blog_posts'), /permission denied/);
      await assert.rejects(save(admin, 'sneaky'), /permission denied/);
      await db.exec('reset role');
    }
    assert.equal((await db.query("select relrowsecurity from pg_class where relname = 'blog_posts'")).rows[0].relrowsecurity, true);
  } finally { await db.close(); }
});

// -------------------------------------------------------------------- form ----
test('editor form renders labelled fields, hides nothing from assistive tech, and keeps risky actions explicit', () => {
  const React = require('react');
  const { renderToStaticMarkup } = require('react-dom/server');
  const load = createLoader({
    'next/navigation': { useRouter: () => ({ push() {}, refresh() {} }) },
    '@/features/admin/blog/actions': { saveBlogPostAction: async () => ({ ok: true, slug: 'x' }), deleteBlogPostAction: async () => ({ ok: true }) },
  });
  const { BlogPostForm } = load('src/components/admin/blog/blog-post-form.tsx');
  const options = blogFormOptions(resources);
  const original = resources.find(item => item.slug === 'furnace-not-heating');
  const render = props => renderToStaticMarkup(React.createElement(BlogPostForm, { options, ...props }));
  const html = render({ existingSlug: original.slug, initial: blogFormInitial(original, '2026-11-29').values, bodyLocked: false, origin: 'built-in' });

  const ids = [...html.matchAll(/<(?:input|textarea|select)\b[^>]*\bid="([^"]+)"/g)].map(match => match[1]);
  assert.ok(ids.length >= 12);
  for (const id of ids) assert.ok(html.includes(`for="${id}"`), `${id} needs a label`);
  assert.match(html, /id="bp-slug"[^>]*disabled/, 'the address of a saved article is locked');
  assert.ok(!html.includes('Restore built-in version') && !html.includes('Delete article'), 'a never-edited built-in has nothing to delete');
  assert.match(html, /Save changes/); assert.match(html, /Formatting guide/);

  assert.match(render({ existingSlug: original.slug, initial: blogFormInitial(original, '2026-11-29').values, bodyLocked: false, origin: 'edited' }), /Restore built-in version/);
  assert.match(render({ existingSlug: original.slug, initial: blogFormInitial(original, '2026-11-29').values, bodyLocked: false, origin: 'custom' }), /Delete article/);
  const create = render({ existingSlug: null, initial: blogFormInitial(undefined, '2026-11-29').values, bodyLocked: false, origin: null });
  assert.match(create, /Create article/); assert.ok(!/id="bp-slug"[^>]*disabled/.test(create));
  const locked = render({ existingSlug: original.slug, initial: blogFormInitial(original, '2026-11-29').values, bodyLocked: true, origin: 'built-in' });
  assert.match(locked, /text editor cannot represent/); assert.ok(!locked.includes('id="bp-body"'));
});
