/** Markdown-subset codec between an editor's text and the ResourceBlock model
 * the public blog renders. Isomorphic and dependency-free.
 *
 * Supported: ## / ### headings (optional "{#id}"), paragraphs, bullet and
 * numbered lists (one nested level), > quotes, pipe tables (first row is the
 * header), images from the approved library, and inline **bold**, *italic*,
 * ++underline++ and [text](href).
 *
 * Not representable (callout, cta, table colSpan, deeper nesting): an article
 * that contains them is reported by `canEditBody` and the admin keeps its body
 * read-only instead of risking silent data loss. Never trust the output:
 * validateResources (src/content/resources/index.ts) is the publication gate.
 */
import type { ResourceBlock, ResourceImage, ResourceInline, ResourceListBlock } from "@/types/resource";

export type ImageLibraryEntry = { image: ResourceImage };
export type ImageLibrary = ReadonlyMap<string, ResourceImage>;

export class MarkdownError extends Error {
  constructor(message: string, readonly line?: number) { super(line ? `Line ${line}: ${message}` : message); }
}

// ---------------------------------------------------------------- inline ----

type Flags = { bold: boolean; italic: boolean; underline: boolean };
const SPECIALS = new Set(["\\", "*", "+", "[", "]"]);

function escapeText(text: string, extra = ""): string {
  let out = "";
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (SPECIALS.has(ch) && !(ch === "+" && text[i + 1] !== "+" && text[i - 1] !== "+") || extra.includes(ch)) out += "\\" + ch;
    else out += ch;
  }
  return out;
}

export function serializeInline(parts: readonly ResourceInline[], extraEscape = ""): string {
  const current: Flags = { bold: false, italic: false, underline: false };
  let out = "";
  const sync = (next: Flags) => {
    // Close first, then open, so adjacent runs never produce "****".
    if (current.bold && !next.bold) { out += "**"; current.bold = false; }
    if (current.italic && !next.italic) { out += "*"; current.italic = false; }
    if (current.underline && !next.underline) { out += "++"; current.underline = false; }
    if (!current.bold && next.bold) { out += "**"; current.bold = true; }
    if (!current.italic && next.italic) { out += "*"; current.italic = true; }
    if (!current.underline && next.underline) { out += "++"; current.underline = true; }
  };
  for (const part of parts) {
    sync({ bold: !!part.bold, italic: !!part.italic, underline: !!part.underline });
    out += part.type === "link"
      ? `[${escapeText(part.text, extraEscape)}](${part.href.replace(/[()\s\\]/g, (c) => encodeURIComponent(c) === c ? "\\" + c : encodeURIComponent(c))})`
      : escapeText(part.text, extraEscape);
  }
  sync({ bold: false, italic: false, underline: false });
  return out;
}

export function parseInline(source: string, line?: number): ResourceInline[] {
  const result: ResourceInline[] = [];
  const flags: Flags = { bold: false, italic: false, underline: false };
  const push = (text: string, href?: string) => {
    if (!text) return;
    const marks = { ...(flags.bold ? { bold: true } : {}), ...(flags.italic ? { italic: true } : {}), ...(flags.underline ? { underline: true } : {}) };
    result.push(href === undefined ? { type: "text", text, ...marks } : { type: "link", text, href, ...marks });
  };
  const run = (text: string, href?: string) => {
    let buffer = "";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch === "\\" && i + 1 < text.length) { buffer += text[++i]; continue; }
      if (ch === "*" && text[i + 1] === "*") { push(buffer, href); buffer = ""; flags.bold = !flags.bold; i++; continue; }
      if (ch === "*") { push(buffer, href); buffer = ""; flags.italic = !flags.italic; continue; }
      if (ch === "+" && text[i + 1] === "+") { push(buffer, href); buffer = ""; flags.underline = !flags.underline; i++; continue; }
      if (ch === "[" && href === undefined) {
        const close = findClosingBracket(text, i);
        if (close > 0 && text[close + 1] === "(") {
          const end = findLinkEnd(text, close + 2);
          if (end < 0) throw new MarkdownError("Link is missing its closing parenthesis.", line);
          push(buffer, href); buffer = "";
          const target = unescapeHref(text.slice(close + 2, end).trim());
          if (!target || /\s/.test(target)) throw new MarkdownError("A link needs an address without spaces.", line);
          run(text.slice(i + 1, close), target);
          i = end;
          continue;
        }
        throw new MarkdownError("A square bracket must start a link like [text](/address); write \\[ for a literal bracket.", line);
      }
      if (ch === "]") throw new MarkdownError("Unmatched ]; write \\] for a literal bracket.", line);
      buffer += ch;
    }
    push(buffer, href);
  };
  run(source);
  if (flags.bold || flags.italic || flags.underline) throw new MarkdownError("Bold, italic or underline markers are not closed.", line);
  return mergeInline(result);
}

function findClosingBracket(text: string, open: number): number {
  for (let i = open + 1; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === "]") return i;
  }
  return -1;
}
function findLinkEnd(text: string, from: number): number {
  for (let i = from; i < text.length; i++) {
    if (text[i] === "\\") { i++; continue; }
    if (text[i] === ")") return i;
  }
  return -1;
}
function unescapeHref(value: string): string {
  return value.replace(/\\(.)/g, "$1").replace(/%([0-9A-Fa-f]{2})/g, (m, hex) => { const c = String.fromCharCode(parseInt(hex, 16)); return /[()\s\\]/.test(c) ? c : m; });
}

/** Merge adjacent runs that differ in nothing, drop empty text. */
export function mergeInline(parts: readonly ResourceInline[]): ResourceInline[] {
  const out: ResourceInline[] = [];
  for (const part of parts) {
    if (!part.text) continue;
    const prev = out[out.length - 1];
    const same = prev && prev.type === part.type && !!prev.bold === !!part.bold && !!prev.italic === !!part.italic && !!prev.underline === !!part.underline && (prev.type !== "link" || (part.type === "link" && prev.href === part.href));
    if (same) out[out.length - 1] = { ...prev, text: prev.text + part.text } as ResourceInline;
    else out.push({ ...part });
  }
  return out;
}

// ---------------------------------------------------------------- blocks ----

export function headingAutoId(text: string, used: ReadonlySet<string> = new Set()): string {
  const base = `section-${text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`.replace(/-$/, "");
  let id = base; let suffix = 2;
  while (used.has(id)) id = `${base}-${suffix++}`;
  return id;
}

function startsBlock(line: string): boolean {
  return /^#{1,6}\s/.test(line) || /^>/.test(line) || /^\s*([-*]|\d+\.)\s+\S/.test(line) || /^\|/.test(line) || /^!\[/.test(line);
}
function escapeLineStart(text: string): string {
  if (/^(#{1,6}\s|>|\|)/.test(text) || /^\s*([-*]|\d+\.)\s/.test(text)) return "\\" + text;
  if (/^!\[/.test(text)) return "\\" + text;
  return text;
}

export function canEditBody(blocks: readonly ResourceBlock[]): boolean {
  return blocks.every((block) => {
    if (block.type === "callout" || block.type === "cta") return false;
    if (block.type === "table") return block.rows.every((row) => row.cells.every((cell) => !cell.colSpan || cell.colSpan === 1));
    if (block.type === "list") return block.items.every((_, i) => (block.nested?.[i] ?? []).every((nested) => !nested.nested || !Object.keys(nested.nested).length));
    return true;
  });
}

function serializeList(block: ResourceListBlock, indent: string): string[] {
  const lines: string[] = [];
  block.items.forEach((item, index) => {
    const marker = block.ordered ? `${(block.start ?? 1) + index}.` : "-";
    lines.push(`${indent}${marker} ${serializeInline(item)}`);
    for (const nested of block.nested?.[index] ?? []) lines.push(...serializeList(nested, indent + "  "));
  });
  return lines;
}

export function serializeBlocks(blocks: readonly ResourceBlock[]): string {
  if (!canEditBody(blocks)) throw new MarkdownError("This article contains blocks the editor cannot represent.");
  const out: string[] = [];
  const used = new Set<string>();
  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const auto = headingAutoId(block.text, used);
        used.add(block.id);
        out.push(`${"#".repeat(block.level)} ${escapeText(block.text)}${block.id === auto ? "" : ` {#${block.id}}`}`);
        break;
      }
      case "paragraph": out.push(escapeLineStart(serializeInline(block.children))); break;
      case "quote": out.push(`> ${serializeInline(block.children)}`); break;
      case "list": out.push(serializeList(block, "").join("\n")); break;
      case "table": {
        const rows = block.rows.map((row) => `| ${row.cells.map((cell) => serializeInline(cell.children, "|").replace(/\n/g, " ")).join(" | ")} |`);
        const width = block.rows[0]?.cells.length ?? 1;
        rows.splice(1, 0, `| ${Array.from({ length: width }, () => "---").join(" | ")} |`);
        out.push(rows.join("\n"));
        break;
      }
      case "image": out.push(`![${escapeText(block.alt)}](${block.image.src}${block.caption ? ` "${block.caption.replace(/"/g, "'")}"` : ""})`); break;
      default: throw new MarkdownError("Unsupported block.");
    }
  }
  return out.join("\n\n") + (out.length ? "\n" : "");
}

function splitCells(line: string, lineNo: number): string[] {
  const trimmed = line.trim();
  if (!trimmed.startsWith("|") || !trimmed.endsWith("|") || trimmed.length < 2) throw new MarkdownError("Table rows must start and end with |.", lineNo);
  const cells: string[] = []; let buffer = "";
  const body = trimmed.slice(1, -1);
  for (let i = 0; i < body.length; i++) {
    if (body[i] === "\\" && body[i + 1] === "|") { buffer += "\\|"; i++; continue; }
    if (body[i] === "\\" && i + 1 < body.length) { buffer += body[i] + body[++i]; continue; }
    if (body[i] === "|") { cells.push(buffer.trim()); buffer = ""; continue; }
    buffer += body[i];
  }
  cells.push(buffer.trim());
  return cells.map((cell) => cell.replace(/\\\|/g, "|"));
}

export function parseMarkdown(text: string, images: ImageLibrary = new Map()): ResourceBlock[] {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: ResourceBlock[] = [];
  const usedIds = new Set<string>();
  let i = 0;
  while (i < lines.length) {
    const raw = lines[i]; const lineNo = i + 1;
    if (!raw.trim()) { i++; continue; }

    const heading = /^(#{1,6})\s+(.*?)(?:\s+\{#([a-z][a-z0-9-]*)\})?\s*$/.exec(raw);
    if (heading) {
      if (heading[1].length === 1) throw new MarkdownError("Use ## or ### for headings; the title is the page heading.", lineNo);
      if (heading[1].length > 3) throw new MarkdownError("Headings go down to ### only.", lineNo);
      const headingText = parseInline(heading[2], lineNo).map((part) => part.text).join("").trim();
      if (!headingText) throw new MarkdownError("A heading needs text.", lineNo);
      const id = heading[3] ?? headingAutoId(headingText, usedIds);
      if (usedIds.has(id)) throw new MarkdownError(`Duplicate heading id "${id}".`, lineNo);
      usedIds.add(id);
      blocks.push({ type: "heading", level: heading[1].length === 2 ? 2 : 3, id, text: headingText });
      i++; continue;
    }

    if (/^\|/.test(raw)) {
      const sep = lines[i + 1] ?? "";
      if (!/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(sep)) throw new MarkdownError("A table needs a header row followed by a --- separator row.", lineNo);
      const header = splitCells(raw, lineNo);
      const rows = [header.map((cell) => parseInline(cell, lineNo))];
      i += 2;
      while (i < lines.length && /^\|/.test(lines[i])) {
        const cells = splitCells(lines[i], i + 1);
        if (cells.length !== header.length) throw new MarkdownError(`This row has ${cells.length} cells but the header has ${header.length}.`, i + 1);
        rows.push(cells.map((cell) => parseInline(cell, i + 1)));
        i++;
      }
      blocks.push({ type: "table", rows: rows.map((cells) => ({ cells: cells.map((children) => ({ children })) })) });
      continue;
    }

    if (/^>/.test(raw)) {
      const parts: string[] = [];
      while (i < lines.length && /^>/.test(lines[i])) { parts.push(lines[i].replace(/^>\s?/, "")); i++; }
      blocks.push({ type: "quote", children: parseInline(parts.join(" ").trim(), lineNo) });
      continue;
    }

    const image = /^!\[(.*?)\]\((\S+?)(?:\s+"(.*)")?\)\s*$/.exec(raw);
    if (image) {
      const known = images.get(image[2]);
      if (!known) throw new MarkdownError(`Image "${image[2]}" is not in the approved image library.`, lineNo);
      const alt = image[1].replace(/\\(.)/g, "$1").trim();
      if (!alt) throw new MarkdownError("Every image needs alt text between the square brackets.", lineNo);
      blocks.push({ type: "image", image: known, alt, ...(image[3] ? { caption: image[3] } : {}) });
      i++; continue;
    }

    if (/^\s*([-*]|\d+\.)\s+\S/.test(raw)) {
      const parsed = parseList(lines, i);
      blocks.push(...parsed.blocks);
      i = parsed.next; continue;
    }

    const paragraph: string[] = [];
    const start = i;
    while (i < lines.length && lines[i].trim() && (i === start || !startsBlock(lines[i]))) { paragraph.push(lines[i].trim()); i++; }
    blocks.push({ type: "paragraph", children: parseInline(paragraph.join(" "), lineNo) });
  }
  return blocks;
}

type ListLine = { indent: number; ordered: boolean; number: number; text: string; lineNo: number };

function parseList(lines: string[], from: number): { blocks: ResourceListBlock[]; next: number } {
  const items: ListLine[] = [];
  let i = from;
  while (i < lines.length) {
    const match = /^(\s*)([-*]|(\d+)\.)\s+(\S.*)$/.exec(lines[i]);
    if (!match) break;
    items.push({ indent: match[1].replace(/\t/g, "  ").length, ordered: !!match[3], number: match[3] ? Number(match[3]) : 1, text: match[4], lineNo: i + 1 });
    i++;
  }
  const top = items.filter((item) => item.indent === 0);
  if (!top.length || items[0].indent !== 0) throw new MarkdownError("A list must start at the left margin.", items[0]?.lineNo ?? from + 1);
  if (items.some((item) => item.indent > 0 && item.indent < 2) || items.some((item) => item.indent > 4)) throw new MarkdownError("Indent a nested list item by 2 spaces; only one nested level is supported.", items.find((item) => item.indent > 4 || (item.indent > 0 && item.indent < 2))!.lineNo);

  const blocks: ResourceListBlock[] = [];
  let current: { block: ResourceListBlock; nested: Record<number, ResourceListBlock[]> } | null = null;
  let nestedGroup: ListLine[] = [];
  const flushNested = () => {
    if (!nestedGroup.length || !current) { nestedGroup = []; return; }
    const parentIndex = current.block.items.length - 1;
    const lists: ResourceListBlock[] = [];
    for (const item of nestedGroup) {
      const last = lists[lists.length - 1];
      if (last && last.ordered === item.ordered) (last.items as ResourceInline[][]).push(parseInline(item.text, item.lineNo));
      else lists.push({ type: "list", ordered: item.ordered, ...(item.ordered && item.number !== 1 ? { start: item.number } : {}), items: [parseInline(item.text, item.lineNo)] });
    }
    (current.nested[parentIndex] ||= []).push(...lists);
    nestedGroup = [];
  };
  const finish = () => {
    flushNested();
    if (current) {
      const { block, nested } = current;
      blocks.push({ ...block, ...(Object.keys(nested).length ? { nested } : {}) });
      current = null;
    }
  };
  for (const item of items) {
    if (item.indent > 0) {
      if (!current) throw new MarkdownError("A nested item needs a parent item above it.", item.lineNo);
      nestedGroup.push(item);
      continue;
    }
    flushNested();
    if (!current || current.block.ordered !== item.ordered) {
      finish();
      current = { block: { type: "list", ordered: item.ordered, ...(item.ordered ? { start: item.number } : {}), items: [] }, nested: {} };
    }
    (current.block.items as ResourceInline[][]).push(parseInline(item.text, item.lineNo));
  }
  finish();
  return { blocks, next: i };
}

/** Structural normalization used to compare an article body before and after a
 * round trip through the editor (merges equivalent inline runs, drops empty
 * ones and default-valued optional fields). */
export function normalizeBlocks(blocks: readonly ResourceBlock[]): unknown {
  const inline = (parts: readonly ResourceInline[]) => mergeInline(parts).map((p) => ({ type: p.type, text: p.text, ...(p.type === "link" ? { href: p.href } : {}), ...(p.bold ? { bold: true } : {}), ...(p.italic ? { italic: true } : {}), ...(p.underline ? { underline: true } : {}) }));
  const list = (block: ResourceListBlock): unknown => ({ type: "list", ordered: block.ordered, start: block.ordered ? (block.start ?? 1) : undefined, items: block.items.map((item) => inline(item)), nested: Object.fromEntries(Object.entries(block.nested ?? {}).map(([k, v]) => [k, v.map(list)])) });
  return blocks.map((block) => {
    switch (block.type) {
      case "heading": return { type: "heading", level: block.level, id: block.id, text: block.text };
      case "paragraph": case "quote": return { type: block.type, children: inline(block.children) };
      case "list": return list(block);
      case "table": return { type: "table", rows: block.rows.map((row) => row.cells.map((cell) => inline(cell.children))) };
      case "image": return { type: "image", image: block.image, alt: block.alt, caption: block.caption };
      default: return block;
    }
  });
}
