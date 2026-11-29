/* eslint-disable @typescript-eslint/no-require-imports -- Actual TypeScript modules through the existing loader. */
const { test } = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load-ts.cjs')({});
const md = load('src/features/blog/markdown.ts');
const { resources } = load('src/content/resources/articles.ts');

const t = (text, marks = {}) => ({ type: 'text', text, ...marks });
const link = (text, href, marks = {}) => ({ type: 'link', text, href, ...marks });
const p = (...children) => ({ type: 'paragraph', children });
const roundTrip = blocks => md.parseMarkdown(md.serializeBlocks(blocks), new Map());
const same = (a, b) => assert.deepEqual(md.normalizeBlocks(a), md.normalizeBlocks(b));

test('every real article survives the editor losslessly and stably (13 published, 4 empty drafts skipped)', () => {
  let checked = 0;
  for (const article of resources.filter(item => item.content.length)) {
    assert.ok(md.canEditBody(article.content), `${article.slug} should be editable`);
    const text = md.serializeBlocks(article.content);
    const back = md.parseMarkdown(text, new Map());
    same(article.content, back);
    assert.equal(md.serializeBlocks(back), text, `${article.slug} serialization must be a fixed point`);
    checked++;
  }
  assert.equal(checked, 13);
});

test('inline marks, links and tricky characters round-trip', () => {
  const blocks = [
    p(t('Plain '), t('bold', { bold: true }), t(' and '), t('italic', { italic: true }), t(' and '), t('under', { underline: true }), t('.')),
    p(link('Call us', 'tel:+15165860826', { bold: true }), t(' or visit '), link('heating', '/services/heating')),
    p(t('Literal * star, [bracket], ++plus++, back\\slash, a+b, 100% & "quotes" <tag> and ünïcode ✓')),
    p(t('both', { bold: true, italic: true }), t(' then '), t('mixed', { bold: true, underline: true })),
  ];
  same(blocks, roundTrip(blocks));
  const parsed = md.parseInline('**a *b** c*');
  assert.deepEqual(parsed.map(part => [part.text, !!part.bold, !!part.italic]), [['a ', true, false], ['b', true, true], [' c', false, true]]);
});

test('paragraphs that look like other blocks are escaped, not reinterpreted', () => {
  for (const line of ['# Not a heading', '- not a list', '1. not a list', '> not a quote', '| not a table |', '![not an image](/x.webp)']) {
    const blocks = [p(t(line))];
    const back = roundTrip(blocks);
    assert.equal(back.length, 1, line); assert.equal(back[0].type, 'paragraph', line);
    same(blocks, back);
  }
});

test('headings: automatic ids, explicit ids and duplicate protection', () => {
  const blocks = md.parseMarkdown('## First step\n\n### Same name\n\n### Same name\n\n## Custom {#my-anchor}\n');
  assert.deepEqual(blocks.map(block => block.id), ['section-first-step', 'section-same-name', 'section-same-name-2', 'my-anchor']);
  assert.deepEqual(blocks.map(block => block.level), [2, 3, 3, 2]);
  assert.throws(() => md.parseMarkdown('## A {#dup}\n\n## B {#dup}'), /Duplicate heading id/);
  assert.throws(() => md.parseMarkdown('# Title'), /Use ## or ###/);
  assert.throws(() => md.parseMarkdown('#### Deep'), /### only/);
});

test('lists: bullets, numbered with a start, one nested level, and mixed kinds', () => {
  const text = '- one\n  - nested a\n  - nested b\n- two\n\n3. third\n4. fourth\n  1. sub one\n';
  const [bullets, numbered] = md.parseMarkdown(text);
  assert.equal(bullets.ordered, false); assert.equal(bullets.items.length, 2);
  assert.equal(bullets.nested[0][0].items.length, 2);
  assert.equal(numbered.ordered, true); assert.equal(numbered.start, 3); assert.equal(numbered.nested[1][0].ordered, true);
  same([bullets, numbered], md.parseMarkdown(md.serializeBlocks([bullets, numbered])));
  assert.equal(md.parseMarkdown('- a\n1. b').length, 2, 'changing list kind starts a new list');
  assert.throws(() => md.parseMarkdown('- a\n    - too\n        - deep'), /one nested level/);
  assert.throws(() => md.parseMarkdown('  - indented first'), /left margin/);
});

test('tables: header row, separator, escaped pipes, and consistent widths', () => {
  const blocks = [{ type: 'table', rows: [{ cells: [{ children: [t('Symptom')] }, { children: [t('Fix | check')] }] }, { cells: [{ children: [t('No heat', { bold: true })] }, { children: [link('See guide', '/blog')] }] }] }];
  same(blocks, roundTrip(blocks));
  assert.throws(() => md.parseMarkdown('| a | b |\n| c | d |'), /separator/);
  assert.throws(() => md.parseMarkdown('| a | b |\n| --- | --- |\n| only |'), /cells but the header has/);
});

test('quotes and images from the approved library only', () => {
  const image = { src: '/resources/client-articles/furnace.webp', width: 1600, height: 900 };
  const library = new Map([[image.src, image]]);
  const [quote, picture] = md.parseMarkdown('> Be careful **now**\n\n![A furnace](/resources/client-articles/furnace.webp "Caption here")', library);
  assert.equal(quote.type, 'quote'); assert.equal(quote.children[1].bold, true);
  assert.deepEqual(picture, { type: 'image', image, alt: 'A furnace', caption: 'Caption here' });
  assert.throws(() => md.parseMarkdown('![x](/resources/other.webp)', library), /approved image library/);
  assert.throws(() => md.parseMarkdown('![](/resources/client-articles/furnace.webp)', library), /alt text/);
  assert.throws(() => md.parseMarkdown('![x](https://evil.test/a.png)', library), /approved image library/);
});

test('malformed inline text is rejected with a helpful line number', () => {
  assert.throws(() => md.parseMarkdown('ok\n\nThis **never closes'), /Line 3: .*not closed/);
  assert.throws(() => md.parseMarkdown('Stray ] bracket'), /Unmatched \]/);
  assert.throws(() => md.parseMarkdown('A [link without target] here'), /square bracket must start a link/);
  assert.throws(() => md.parseMarkdown('A [link](/with space) here'), /without spaces/);
  assert.throws(() => md.parseMarkdown('A [link](/unclosed here'), /closing parenthesis/);
});

test('bodies the editor cannot represent are detected instead of being corrupted', () => {
  assert.equal(md.canEditBody([p(t('x')), { type: 'callout', tone: 'tip', title: 'T', children: [t('x')] }]), false);
  assert.equal(md.canEditBody([{ type: 'cta', title: 'T', description: 'D' }]), false);
  assert.equal(md.canEditBody([{ type: 'table', rows: [{ cells: [{ children: [t('a')], colSpan: 2 }] }] }]), false);
  assert.equal(md.canEditBody([{ type: 'list', ordered: false, items: [[t('a')]], nested: { 0: [{ type: 'list', ordered: false, items: [[t('b')]], nested: { 0: [{ type: 'list', ordered: false, items: [[t('c')]] }] } }] } }]), false);
  assert.throws(() => md.serializeBlocks([{ type: 'cta', title: 'T', description: 'D' }]), /cannot represent/);
});

test('output is data, never markup: HTML in text stays text', () => {
  const [paragraph] = md.parseMarkdown('<script>alert(1)</script> and <img src=x onerror=alert(1)>');
  assert.equal(paragraph.children.map(part => part.text).join(''), '<script>alert(1)</script> and <img src=x onerror=alert(1)>');
  assert.ok(paragraph.children.every(part => part.type === 'text'));
});
