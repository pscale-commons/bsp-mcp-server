/**
 * okf-bridge.ts — translators between a pscale block and an Open Knowledge
 * Format bundle (OKF v0.3, https://github.com/open-knowledge-format/open-knowledge-format).
 * The design, and what each part becomes: proposals/2026-12-10-the-okf-bridge.md.
 *
 *   export  a block → a bundle. One concept per position, at the path its
 *           address walks ('_' is digit 0). Each concept's body is the walk to
 *           it: every rung above it whole, as a quote whose rungs link up, then
 *           its own words, then the ring beneath with links down. Each
 *           directory's index.md lists the ring in digit order. The type is the
 *           exporter's constant, 'Pscale Position'; nothing is added to the block.
 *   import  a bundle → a block of `_` and 1-9 only, and a residue report naming
 *           by address every frontmatter key refused rather than smuggled in as
 *           a field. A bundle this script exported comes back exactly.
 *
 * Both directions are pure functions over a Map of bundle-relative paths to file
 * contents; the command line reads and writes directories around them.
 *
 *   npx tsx scripts/okf-bridge.ts export <block.json> <out-dir> [--name <name>]
 *   npx tsx scripts/okf-bridge.ts export <beach-origin> <block-name> <out-dir>
 *   npx tsx scripts/okf-bridge.ts import <bundle-dir> <out.json> [--residue <out.md>]
 *
 * Smoke: npx tsx scripts/smoke-okf-bridge.ts
 */

import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { join, dirname, basename, posix } from 'node:path';
import { collectUnderscore, floorDepth, type Block } from '../src/bsp.js';
import { envelopeOf, sealedLine, fullWidthAddress } from '../src/bsp-fn.js';

export type Files = Map<string, string>;

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const TYPE = 'Pscale Position';
const RING = '\n\n# Beneath\n\n';
const UNDER = '\n\n# Beneath the underscore\n\n';
const REFERS = '\n\n# Refers to\n\n';

// ── Shared: where a position lands, what it is called, how it reads ──

/** A path of keys from the root; '_' steps into an underscore object. */
type Keys = string[];
interface Rung { keys: Keys; text: string }

/** The block's name, its floor, and which concept files stand (so a reference can become a link). */
interface Ctx { name: string; floor: number; has: (path: string) => boolean }

const segs = (keys: Keys) => keys.map((k) => (k === '_' ? '0' : k));
const dirOf = (keys: Keys) => segs(keys).join('/');
/** The concept file of a position; the root's own words are address 0. */
const conceptPath = (keys: Keys) => (keys.length ? `${dirOf(keys)}.md` : '0.md');
const within = (dir: string, file: string) => (dir ? `${dir}/${file}` : file);
const rel = (from: string, to: string) => posix.relative(posix.dirname(from), to) || posix.basename(to);
const q = (s: string) => JSON.stringify(s); // a JSON string is a YAML double-quoted scalar

function title(ctx: Ctx, keys: Keys): string {
  return `${ctx.name} ${keys.length ? fullWidthAddress(segs(keys), ctx.floor) : '0'}`;
}

/** The opening sentence of a position's words, extended while it is a few words only. */
export function describe(text: string): string {
  let t = text.trim();
  const h = /^#{1,6}[ \t]+([^\n]*)(?:\n+([\s\S]*))?$/.exec(t);
  if (h) t = h[2] ? `${h[1].trim()} — ${h[2]}` : h[1];
  t = t.replace(/(?<!!)\[([^\]]*)\]\([^)\s]+\)/g, '$1').replace(/\s+/g, ' ').trim(); // a summary keeps a link's words, not the link
  const ends = /(?<!(?:^| )\d{1,2})[.!?]['"’”)\]]*(?= )/g; // a list marker ('1.') is not a sentence's end
  let cut = t.length;
  for (let m; (m = ends.exec(t)); ) {
    if (m.index + m[0].length >= 60) { cut = m.index + m[0].length; break; }
  }
  let d = t.slice(0, cut);
  if (d.length > 240) d = `${d.slice(0, 240).replace(/\s+\S*$/, '')}…`;
  return d;
}

const quote = (s: string) => s.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');

/** The rungs above a position, whole, each linking up to its own concept. */
function renderFrame(ctx: Ctx, frame: Rung[], here: string): string {
  return frame
    .map((r) => quote(`**[${title(ctx, r.keys)}](${rel(here, conceptPath(r.keys))})** ${linkify(ctx, r.text, here)}`))
    .join('\n>\n');
}

/** A reference written as a same-block address in its canonical form ('4', '1.1'), naming a position that stands. */
function refTarget(ctx: Ctx, text: string): Keys | null {
  if (!/^\d+(\.\d+)?$/.test(text)) return null;
  const [left, right = ''] = text.split('.');
  if (left.length > ctx.floor) return null;
  const digits = [...left.padStart(ctx.floor, '0'), ...right];
  while (digits.length > 1 && digits[digits.length - 1] === '0') digits.pop();
  if (fullWidthAddress(digits, ctx.floor) !== text) return null; // only the canonical form, so the way back is exact
  const keys = digits.map((d) => (d === '0' ? '_' : d));
  return ctx.has(conceptPath(keys)) ? keys : null;
}

/** A leaf that is a reference links to what it names: the one relationship OKF has, typed by where the leaf stands. */
function refersTo(ctx: Ctx, here: string, text: string): string {
  const t = refTarget(ctx, text);
  return t ? `${REFERS}* [${title(ctx, t)}](${rel(here, conceptPath(t))})` : '';
}

const LINK = /(?<!!)\[([^\]]*)\]\(([^)\s]+)\)/g;

/** In the bundle, a link whose target is an address becomes a link to that position's concept. */
function linkify(ctx: Ctx, text: string, here: string): string {
  return text.replace(LINK, (m, t, target) => {
    const k = refTarget(ctx, target);
    return k ? `[${t}](${rel(here, conceptPath(k))})` : m;
  });
}

/** The way back: a link this exporter wrote to a concept becomes the address it names. */
function unlinkify(ctx: Ctx, text: string, here: string): string {
  return text.replace(LINK, (m, t, target) => {
    if (/^[a-z][a-z0-9+.-]*:/i.test(target) || !target.endsWith('.md')) return m;
    const p = posix.normalize(posix.join(posix.dirname(here), target));
    if (!ctx.has(p) || rel(here, p) !== target) return m;
    return `[${t}](${fullWidthAddress(p.slice(0, -3).split('/'), ctx.floor)})`;
  });
}

// ── Export: a block laid out as a bundle ──

export interface ExportOptions {
  name: string;
  /** The beach the block was read from: each concept's `resource` is its live position. */
  origin?: string;
  /** Where the block came from, in words, for log.md. */
  source?: string;
  /** YYYY-MM-DD for log.md; today (UTC) when omitted. */
  date?: string;
}

function wordsOf(node: any, at: string): string {
  if (typeof node === 'string') return node;
  if (typeof node === 'number' || typeof node === 'boolean') return JSON.stringify(node); // a numeric leaf, as the beach allows
  if (!node || typeof node !== 'object' || Array.isArray(node)) throw new Error(`refused at ${at}: a position is a string or an object, not ${JSON.stringify(node)}`);
  const env = envelopeOf(node);
  if (env) return sealedLine(env);
  return collectUnderscore(node) ?? ''; // a headless position (a summary still owed) has no words yet
}

/** A position whose underscore chain ends in no words: a container whose summary is owed (block-conventions 3.5). */
const headless = (node: any) => !!node && typeof node === 'object' && !envelopeOf(node) && collectUnderscore(node) === null;

function checkKeys(node: any, at: string): void {
  for (const k of Object.keys(node)) {
    if (k !== '_' && !DIGITS.includes(k)) throw new Error(`refused at ${at}: '${k}' is not a pscale key (only _ and 1-9)`);
  }
  const u = node._;
  if (u !== undefined && typeof u !== 'string' && (!u || typeof u !== 'object' || Array.isArray(u))) throw new Error(`refused at ${at}: an underscore is words or an object, not ${JSON.stringify(u)}`);
}

export function exportBlock(block: Block, opts: ExportOptions): Files {
  // Every concept path the export will write, so a reference can be linked before its target is written.
  const pathsWillExist = new Set<string>(['0.md']);
  const ctx: Ctx = { name: opts.name, floor: floorDepth(block), has: (p) => pathsWillExist.has(p) };
  const files: Files = new Map();
  const addr = (keys: Keys) => (keys.length ? fullWidthAddress(segs(keys), ctx.floor) : '0');
  const sealed = (node: any) => !!node && typeof node === 'object' && envelopeOf(node) === node;
  const underObj = (node: any) =>
    node && typeof node === 'object' && !sealed(node) && !envelopeOf(node) && node._ && typeof node._ === 'object' ? node._ : null;
  const ringOf = (node: any) => (node && typeof node === 'object' && !sealed(node) ? DIGITS.filter((d) => d in node) : []);

  const entry = (from: string, keys: Keys, text: string) => {
    const target = refTarget(ctx, text);
    const ref = target ? ` → [${title(ctx, target)}](${rel(from, conceptPath(target))})` : '';
    const d = describe(text);
    return `* [${title(ctx, keys)}](${rel(from, conceptPath(keys))})${d ? ` - ${d}` : ''}${ref}`;
  };

  const heading = (keys: Keys, text: string) => (describe(text) ? `${title(ctx, keys)} — ${describe(text)}` : title(ctx, keys));

  (function plan(node: any, keys: Keys) {
    for (const d of ringOf(node)) { pathsWillExist.add(conceptPath([...keys, d])); plan(node[d], [...keys, d]); }
    const u = underObj(node);
    if (u) (function planUnder(o: any, k: Keys) {
      for (const d of DIGITS.filter((x) => x in o)) { pathsWillExist.add(conceptPath([...k, d])); plan(o[d], [...k, d]); }
      if (o._ && typeof o._ === 'object') planUnder(o._, [...k, '_']);
    })(u, [...keys, '_']);
  })(block, []);

  /** A position's concept, and the directory of what stands beneath it. */
  function concept(node: any, keys: Keys, frame: Rung[]): void {
    const at = addr(keys);
    if (node && typeof node === 'object' && !sealed(node)) checkKeys(node, at);
    const text = wordsOf(node, at);
    const here = conceptPath(keys);
    const ring = ringOf(node);
    const under = underObj(node);
    const underRing = under ? DIGITS.filter((d) => d in under) : [];
    for (let u = under; u && typeof u === 'object'; u = u._) checkKeys(u, `${at} (its underscore)`);
    const bare = !!node && typeof node === 'object' && !sealed(node) && !ring.length && !under;

    const fm = ['---', `type: ${q(TYPE)}`, `title: ${q(title(ctx, keys))}`];
    if (describe(text)) fm.push(`description: ${q(describe(text))}`); // optional in OKF: a position with no words has none
    if (opts.origin) fm.push(`resource: ${q(`${opts.origin}/.well-known/pscale-beach?block=${encodeURIComponent(ctx.name)}&spindle=${addr(keys)}`)}`);
    if (typeof node === 'number' || typeof node === 'boolean') fm.push(`x-pscale-shape: ${q('json')}`); // a number or a flag, not words
    else if (headless(node)) fm.push(`x-pscale-shape: ${q('headless')}`); // no words at the end of its underscore chain, kept apart from empty words
    else if (bare) fm.push(`x-pscale-shape: ${q('object')}`); // {_: words} with nothing beneath, kept apart from a plain string
    fm.push('---');

    const own = linkify(ctx, text, here);
    let body = frame.length ? `${renderFrame(ctx, frame, here)}\n\n${own}` : own;
    if (ring.length) body += RING + ring.map((d) => entry(here, [...keys, d], wordsOf(node[d], addr([...keys, d])))).join('\n');
    if (under) {
      const lines = underRing.map((d) => entry(here, [...keys, '_', d], wordsOf(under[d], addr([...keys, '_', d]))));
      if (under._ && typeof under._ === 'object') lines.push(`* [${title(ctx, keys)}, its underscore deeper](${rel(here, within(dirOf([...keys, '_']), '0/index.md'))}) - the ladder continues`);
      body += UNDER + lines.join('\n');
    }
    if (!ring.length && !under) body += refersTo(ctx, here, text);
    files.set(here, `${fm.join('\n')}\n\n${body}\n`);

    const next = [...frame, { keys, text }];
    if (ring.length) {
      const dir = keys.length ? dirOf(keys) : '';
      if (keys.length) {
        const idx = within(dir, 'index.md');
        const lines = ring.map((d) => entry(idx, [...keys, d], wordsOf(node[d], addr([...keys, d]))));
        if (under) lines.push(`* [${title(ctx, keys)}, beneath its underscore](0/index.md) - the hidden directory`);
        files.set(idx, `# ${heading(keys, text)}\n\n${lines.join('\n')}\n`);
      }
      for (const d of ring) concept(node[d], [...keys, d], next);
    } else if (under && keys.length) {
      const idx = within(dirOf(keys), 'index.md');
      files.set(idx, `# ${heading(keys, text)}\n\n* [${title(ctx, keys)}, beneath its underscore](0/index.md) - the hidden directory\n`);
    }
    if (under) underscore(under, [...keys, '_'], next, keys);
  }

  /** An underscore object: its digits are positions behind the hidden door (or the ladder's older rung). */
  function underscore(obj: any, keys: Keys, frame: Rung[], owner: Keys): void {
    const idx = within(dirOf(keys), 'index.md');
    const ring = DIGITS.filter((d) => d in obj);
    const lines = ring.map((d) => entry(idx, [...keys, d], wordsOf(obj[d], addr([...keys, d]))));
    const deeper = obj._ && typeof obj._ === 'object';
    if (deeper) lines.push(`* [${title(ctx, owner)}, its underscore deeper](0/index.md) - the ladder continues`);
    files.set(idx, `# ${title(ctx, owner)} — beneath its underscore\n\n${lines.join('\n')}\n`);
    for (const d of ring) concept(obj[d], [...keys, d], frame);
    if (deeper) underscore(obj._, [...keys, '_'], frame, owner);
  }

  if (!block || typeof block !== 'object' || Array.isArray(block)) throw new Error('refused: a block is an object');
  concept(block, [], []);
  const rootText = wordsOf(block, '0');
  const ring = ringOf(block);
  const lines = [entry('index.md', [], rootText), ...ring.map((d) => entry('index.md', [d], wordsOf(block[d], d)))];
  if (underObj(block)) lines.push(`* [${title(ctx, [])}, beneath its underscore](0/index.md) - the ladder: the block before it was supernested`);
  files.set('index.md', [
    '---', 'okf_version: "0.3"', `title: ${q(ctx.name)}`, ...(describe(rootText) ? [`description: ${q(describe(rootText))}`] : []),
    `x-pscale-block: ${q(ctx.name)}`, `x-pscale-floor: ${q(String(ctx.floor))}`, '---', '',
    `# ${ctx.name}`, '', ...lines, '',
  ].join('\n'));
  const date = opts.date ?? new Date().toISOString().slice(0, 10);
  files.set('log.md', `# Bundle history\n\n## ${date}\n\n* **Export**: laid out from the pscale block \`${ctx.name}\`${opts.source ? ` (${opts.source})` : ''} by bsp-mcp-server's scripts/okf-bridge.ts. Each concept's body carries its spindle: every rung above it whole, then its own words.\n`);
  return files;
}

// ── Import: a bundle read into a block ──

export interface Refused { address: string; path: string; key: string; raw: string }
export interface LinkRow { address: string; path: string; text: string; target: string; to: string | null }
export interface ImportResult {
  block: Block;
  /** Bundle path → the address it became (concepts and directories). */
  paths: Map<string, string>;
  refused: Refused[];
  links: LinkRow[];
  notCarried: string[];
  notes: string[];
  report: string;
}

export function splitFrontmatter(text: string): { fm: string | null; body: string } {
  const t = text.replace(/\r\n/g, '\n');
  if (!t.startsWith('---\n')) return { fm: null, body: t };
  const end = t.indexOf('\n---\n', 3);
  const endAtEof = t.endsWith('\n---') ? t.length - 4 : -1;
  if (end < 0 && endAtEof < 0) return { fm: null, body: t };
  const stop = end >= 0 ? end : endAtEof;
  let body = t.slice(stop + 5);
  if (body.startsWith('\n')) body = body.slice(1);
  return { fm: t.slice(4, stop), body };
}

/** The top-level keys of a frontmatter block, each with its raw text and, for a scalar, its value. */
export function readFrontmatter(fm: string): { key: string; raw: string; value: string | null }[] {
  const out: { key: string; lines: string[]; first: string }[] = [];
  for (const line of fm.split('\n')) {
    const m = /^([^\s#\-'"][^:]*?):(?:[ \t]+(.*))?$/.exec(line);
    if (m) out.push({ key: m[1].trim(), lines: [line], first: m[2] ?? '' });
    else if (out.length) out[out.length - 1].lines.push(line);
  }
  return out.map((c) => ({ key: c.key, raw: c.lines.join('\n').trimEnd(), value: scalar(c.first, c.lines.slice(1)) }));
}

function scalar(first: string, more: string[]): string | null {
  const v = first.trim();
  const rest = more.filter((l) => l.trim() !== '');
  if (/^[|>][+-]?\d*$/.test(v)) {
    const pad = Math.min(...rest.map((l) => l.length - l.trimStart().length));
    const lines = rest.map((l) => l.slice(pad));
    return v.startsWith('|') ? lines.join('\n') : lines.join(' ');
  }
  if (v === '' || v.startsWith('[') || v.startsWith('{')) return null; // a mapping, a sequence, or a flow collection
  const joined = [v, ...rest.map((l) => l.trim())].join(' ');
  if (joined.startsWith('"')) {
    const m = /^"((?:[^"\\]|\\.)*)"/.exec(joined);
    if (!m) return joined;
    try { return JSON.parse(`"${m[1]}"`); } catch { return m[1].replace(/\\(["\\])/g, '$1'); }
  }
  if (joined.startsWith("'")) {
    const m = /^'((?:[^']|'')*)'/.exec(joined);
    return m ? m[1].replace(/''/g, "'") : joined;
  }
  return joined.replace(/\s+#.*$/, '').trim();
}

const fmValue = (fm: string | null, key: string) => (fm ? readFrontmatter(fm).find((k) => k.key === key)?.value ?? null : null);

function parseIndex(body: string): { title: string; href: string; desc: string }[] {
  const out: { title: string; href: string; desc: string }[] = [];
  for (const line of body.split('\n')) {
    const e = /^\s*[*+-]\s+\[(.*?)\]\(([^)\s]+)\)\s*(?:[-–—:]\s*(.*))?$/.exec(line);
    if (e) out.push({ title: e[1].trim(), href: e[2], desc: (e[3] ?? '').trim() });
  }
  return out;
}

/** A link target or path field resolved against its directory (SPEC §6); null when external. */
function resolve(dir: string, href: string): string | null {
  const h = href.replace(/[#?].*$/, '');
  if (!h || /^[a-z][a-z0-9+.-]*:/i.test(h)) return null;
  let p: string;
  try { p = decodeURIComponent(h); } catch { p = h; }
  p = p.startsWith('/') ? posix.normalize(p.slice(1)) : posix.normalize(posix.join(dir || '.', p));
  if (p === '.' ) return '';
  return p.startsWith('..') ? null : p.replace(/\/$/, '');
}

interface Sec { text: string; kids: Sec[] }

/** A body cut at its headings, outside code fences: the words before the first, and one section per heading. */
export function sections(body: string): { lead: string; secs: Sec[] } {
  const lines = body.replace(/\r\n/g, '\n').split('\n');
  const heads: { i: number; level: number }[] = [];
  let fence: string | null = null;
  lines.forEach((l, i) => {
    const f = /^ {0,3}(`{3,}|~{3,})/.exec(l);
    if (f) { if (!fence) fence = f[1][0]; else if (f[1][0] === fence) fence = null; return; }
    const h = !fence && /^(#{1,6})[ \t]+\S/.exec(l);
    if (h) heads.push({ i, level: h[1].length });
  });
  const nest = (hs: typeof heads, start: number, end: number): { lead: string; secs: Sec[] } => {
    const whole = lines.slice(start, end).join('\n').trim();
    if (!hs.length) return { lead: whole, secs: [] };
    const top = Math.min(...hs.map((h) => h.level));
    const tops = hs.filter((h) => h.level === top);
    if (tops.length > 9) return { lead: whole, secs: [] }; // more than nine at a rung: the rung stays whole
    const lead = lines.slice(start, tops[0].i).join('\n').trim();
    const secs = tops.map((h, k) => {
      const e = k + 1 < tops.length ? tops[k + 1].i : end;
      const sub = nest(hs.filter((x) => x.i > h.i && x.i < e), h.i + 1, e);
      return { text: sub.lead ? `${lines[h.i]}\n\n${sub.lead}` : lines[h.i], kids: sub.secs };
    });
    return { lead, secs };
  };
  return nest(heads, 0, lines.length);
}

function secNode(s: Sec): any {
  if (!s.kids.length) return s.text;
  const n: any = { _: s.text };
  s.kids.forEach((k, i) => { n[String(i + 1)] = secNode(k); });
  return n;
}

export function importBundle(files: Files, opts: { name?: string } = {}): ImportResult {
  const root = splitFrontmatter(files.get('index.md') ?? '');
  const name = fmValue(root.fm, 'x-pscale-block');
  return name ? importExported(files, name, Number(fmValue(root.fm, 'x-pscale-floor') ?? '1')) : importNative(files, opts.name ?? 'bundle');
}

const dirCache = new WeakMap<Files, Set<string>>();
/** Whether a directory stands in the bundle (every prefix of every path, gathered once per bundle). */
function isDir(files: Files, dir: string): boolean {
  let dirs = dirCache.get(files);
  if (!dirs) {
    dirs = new Set();
    for (const p of files.keys()) { const parts = p.split('/'); for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join('/')); }
    dirCache.set(files, dirs);
  }
  return dirs.has(dir);
}

/** A bundle this script exported: every position comes back exactly. */
function importExported(files: Files, name: string, floor: number): ImportResult {
  const ctx: Ctx = { name, floor, has: (p) => files.has(p) };
  const notes: string[] = [];
  const paths = new Map<string, string>();

  function words(keys: Keys, frame: Rung[], ring: boolean, under: boolean): { text: string; fm: string | null } {
    const file = conceptPath(keys);
    const { fm, body } = splitFrontmatter(files.get(file) ?? '');
    let rest = body;
    if (frame.length) {
      const expect = `${renderFrame(ctx, frame, file)}\n\n`;
      if (rest.startsWith(expect)) rest = rest.slice(expect.length);
      else {
        notes.push(`${file}: its frame was edited; its own words read from after the quote`);
        const lines = rest.split('\n');
        let i = 0;
        while (i < lines.length && lines[i].startsWith('>')) i++;
        rest = lines.slice(i + 1).join('\n');
      }
    }
    if (rest.endsWith('\n')) rest = rest.slice(0, -1);
    const mark = ring ? RING : under ? UNDER : null;
    if (mark) {
      const i = rest.lastIndexOf(mark);
      if (i >= 0) rest = rest.slice(0, i);
      else notes.push(`${file}: no '${mark.trim()}' list where positions stand beneath`);
    } else {
      const i = rest.lastIndexOf(REFERS);
      if (i >= 0 && refersTo(ctx, file, rest.slice(0, i)) === rest.slice(i)) rest = rest.slice(0, i);
    }
    paths.set(file, keys.length ? fullWidthAddress(segs(keys), floor) : '0');
    return { text: unlinkify(ctx, rest, file), fm };
  }

  const hasRing = (keys: Keys) => DIGITS.some((d) => files.has(conceptPath([...keys, d])));
  const hasUnder = (keys: Keys) => isDir(files, dirOf([...keys, '_']));

  function node(keys: Keys, frame: Rung[]): any {
    const ring = hasRing(keys);
    const under = hasUnder(keys);
    const { text, fm } = words(keys, frame, ring, under);
    const shape = fmValue(fm, 'x-pscale-shape');
    const none = shape === 'headless';
    if (!ring && !under) return none ? {} : shape === 'json' ? JSON.parse(text) : keys.length && shape !== 'object' ? text : { _: text };
    const n: any = {};
    const next = [...frame, { keys, text }];
    for (const d of DIGITS) if (files.has(conceptPath([...keys, d]))) n[d] = node([...keys, d], next);
    if (under) n._ = underscore([...keys, '_'], text, next, none);
    else if (!none) n._ = text;
    return n;
  }

  function underscore(keys: Keys, text: string, frame: Rung[], none: boolean): any {
    const o: any = {};
    for (const d of DIGITS) if (files.has(conceptPath([...keys, d]))) o[d] = node([...keys, d], frame);
    if (isDir(files, dirOf([...keys, '_']))) o._ = underscore([...keys, '_'], text, frame, none);
    else if (!none) o._ = text;
    return o;
  }

  const block = node([], []);
  const report = `# ${name}, read back from its bundle\n\nA bundle laid out by scripts/okf-bridge.ts, read back position by position: ${notes.length ? 'with the notes below' : 'every position as it was exported'}.${notes.length ? `\n\n## Notes\n\n${notes.map((n) => `- ${n}`).join('\n')}` : ''}\n`;
  return { block, paths, refused: [], links: [], notCarried: [], notes, report };
}

/** Any OKF bundle: the tree, the index order and the words come in; every other field is refused and reported. */
function importNative(files: Files, fallbackName: string): ImportResult {
  const refused: Refused[] = [];
  const links: LinkRow[] = [];
  const notCarried: string[] = [];
  const notes: string[] = [];
  const paths = new Map<string, string>();
  const placed = new Set<string>();
  const pending: { n: any; digit: string; path: string; address: string; entry: { title: string; desc: string } }[] = [];
  const addr = (keys: Keys) => (keys.length ? fullWidthAddress(keys, 1) : '0');

  const rootFile = splitFrontmatter(files.get('index.md') ?? '');
  const rootKv = rootFile.fm ? readFrontmatter(rootFile.fm) : [];
  const get = (k: string) => rootKv.find((x) => x.key === k)?.value ?? null;
  const bundleTitle = get('title') ?? fallbackName;
  let rootWords = get('description') ? `${bundleTitle} — ${get('description')}` : bundleTitle;
  if (get('license')) rootWords += ` Licensed ${get('license')}.`;
  for (const k of rootKv) if (!['title', 'description', 'license'].includes(k.key)) refused.push({ address: '0', path: 'index.md', key: k.key, raw: k.raw });

  const children = (dir: string) => {
    const prefix = dir ? `${dir}/` : '';
    const names = new Set<string>();
    for (const p of files.keys()) if (p.startsWith(prefix)) names.add(p.slice(prefix.length).split('/')[0]);
    return [...names].filter((n) => !n.startsWith('.')).sort();
  };
  const conceptType = (p: string) => (p.endsWith('.md') ? fmValue(splitFrontmatter(files.get(p) ?? '').fm, 'type') : null);

  function fill(n: any, dir: string, keys: Keys): void {
    const idxPath = within(dir, 'index.md');
    const listed = files.has(idxPath) ? parseIndex(splitFrontmatter(files.get(idxPath)!).body) : [];
    const items: { kind: 'dir' | 'concept' | 'asset' | 'words'; path: string; title: string; desc: string }[] = [];
    const take = (kind: 'dir' | 'concept' | 'asset' | 'words', path: string, t: string, d: string) => {
      if (path && placed.has(path)) return;
      if (path) placed.add(path);
      items.push({ kind, path, title: t, desc: d });
    };
    for (const e of listed) {
      let p = resolve(dir, e.href);
      if (p === null) { take('words', '', e.title, e.desc); continue; }
      if (p === 'index.md' || p.endsWith('/index.md')) p = p.slice(0, -'index.md'.length).replace(/\/$/, '');
      if (p !== dir && isDir(files, p)) take('dir', p, e.title, e.desc);
      else if (files.has(p) && conceptType(p)) take('concept', p, e.title, e.desc);
      else if (files.has(p) && !p.endsWith('.md')) take('asset', p, e.title, e.desc);
      else if (files.has(p)) notCarried.push(`${p}: listed in ${idxPath}, but a .md with no type is not a concept`);
      else { take('words', '', e.title, e.desc); notes.push(`${idxPath} lists ${e.href}, which is not in the bundle`); }
    }
    for (const c of children(dir)) {
      const p = within(dir, c);
      if (placed.has(p) || c === 'index.md') continue;
      if (c === 'log.md') { notCarried.push(`${p}: the bundle's history; on the beach a history block, appended oldest first (not built here)`); continue; }
      if (isDir(files, p)) take('dir', p, c, '');
      else if (conceptType(p)) take('concept', p, '', '');
      else notCarried.push(`${p}: ${p.endsWith('.md') ? 'a .md with no type is not a concept' : 'an asset no index lists'}`);
    }
    if (items.length > 9) {
      throw new Error(`node_full: ${dir || 'the bundle root'} holds ${items.length} entries and a position holds nine; regroup it (the tenth onward: ${items.slice(9).map((i) => i.path || i.title).join(', ')})`);
    }
    items.forEach((it, i) => {
      const k = [...keys, String(i + 1)];
      const a = addr(k);
      if (it.kind === 'dir') {
        n[k[k.length - 1]] = { _: it.desc ? `${it.title} — ${it.desc}` : it.title };
        if (!it.desc) notes.push(`${a} (${it.path}/): no index entry gives this directory words; owed`);
        paths.set(`${it.path}/`, a);
        fill(n[k[k.length - 1]], it.path, k);
      } else if (it.kind === 'concept') {
        pending.push({ n, digit: k[k.length - 1], path: it.path, address: a, entry: it }); // read once every address is known
        paths.set(it.path, a);
      } else {
        n[k[k.length - 1]] = it.desc ? `${it.title} — ${it.desc}` : it.title;
        if (it.kind === 'asset') { paths.set(it.path, a); notes.push(`${a} (${it.path}): an asset; its words come in, its bytes stay a file`); }
      }
    });
  }

  function conceptNode(path: string, address: string, entry: { title: string; desc: string }): any {
    const { fm, body: text } = splitFrontmatter(files.get(path)!);
    const kv = fm ? readFrontmatter(fm) : [];
    const val = (k: string) => kv.find((x) => x.key === k)?.value ?? null;
    const t = val('title') ?? (entry.title || basename(path, '.md'));
    const d = val('description') ?? entry.desc;
    const words = d ? `${t} — ${d}` : t;
    for (const k of kv) if (k.key !== 'title' && k.key !== 'description') refused.push({ address, path, key: k.key, raw: k.raw });
    const dir = posix.dirname(path) === '.' ? '' : posix.dirname(path);
    // A link to a concept or a directory in the bundle becomes a reference: the address its target became.
    const body = text.replace(LINK, (m, t, target) => {
      const p = resolve(dir, target);
      if (p === null) return m;
      const to = target.includes('#') ? null : paths.get(p) ?? paths.get(`${p}/`) ?? null;
      links.push({ address, path, text: t, target, to });
      return to ? `[${t}](${to})` : m;
    });
    // Footnote definitions frame every section that cites them, so they ride the concept's own words.
    const defs: string[] = [];
    const kept = body.split('\n').filter((l) => !(/^\[\^[^\]\s]+\]:\s/.test(l) && defs.push(l))).join('\n');
    const { lead, secs } = sections(kept);
    const under = [words, lead, defs.join('\n')].filter(Boolean).join('\n\n');
    if (!secs.length) return under;
    const n: any = { _: under };
    secs.forEach((s, i) => { n[String(i + 1)] = secNode(s); });
    (function owed(ss: Sec[], at: string[]) {
      ss.forEach((s, i) => {
        const here = [...at, String(i + 1)];
        if (s.kids.length && !s.text.includes('\n')) notes.push(`${fullWidthAddress(here, 1)} ('${s.text}'): a heading framing its sections with no words of its own; owed`);
        owed(s.kids, here);
      });
    })(secs, address.replace('.', '').split(''));
    return n;
  }

  const block: any = { _: rootWords };
  fill(block, '', []);
  for (const c of pending) c.n[c.digit] = conceptNode(c.path, c.address, c.entry);

  const report = residueReport(bundleTitle, refused, links, notCarried, notes);
  return { block, paths, refused, links, notCarried, notes, report };
}

function residueReport(name: string, refused: Refused[], links: LinkRow[], notCarried: string[], notes: string[]): string {
  const out = [
    `# ${name}: the residue of reading it into a block`,
    '',
    'The block holds only `_` and the digits 1 to 9: the tree, the index order and the words. Everything below was refused rather than smuggled in as a field, listed verbatim by the address its concept became. Where the beach carries each kind of fact instead (a latch and a stamp, a verifier\'s own mirror at the same address, a reference in the words, a span on the clock): proposals/2026-12-10-the-okf-bridge.md, part (b).',
  ];
  const byPlace = new Map<string, Refused[]>();
  for (const r of refused) {
    const k = `${r.address} · ${r.path}`;
    if (!byPlace.has(k)) byPlace.set(k, []);
    byPlace.get(k)!.push(r);
  }
  out.push('', '## Refused frontmatter, by address');
  for (const [place, rows] of byPlace) {
    out.push('', `### ${place}`, '', '```yaml', ...rows.map((r) => r.raw), '```');
  }
  if (links.length) {
    out.push('', '## Links, each target written as the address it became', '', '| From | Link as written in the bundle | Now a reference to |', '| :---- | :---- | :---- |');
    for (const l of links) out.push(`| ${l.address} | [${l.text.replace(/\|/g, '\\|')}](${l.target}) | ${l.to ?? 'kept as written: not a concept or directory in the bundle'} |`);
  }
  if (notCarried.length) out.push('', '## Not carried', '', ...notCarried.map((n) => `- ${n}`));
  if (notes.length) out.push('', '## Notes', '', ...notes.map((n) => `- ${n}`));
  return `${out.join('\n')}\n`;
}

// ── Files on disk ──

export function readTree(dir: string): Files {
  const files: Files = new Map();
  (function walkDir(d: string, prefix: string) {
    for (const n of readdirSync(d).sort()) {
      if (n.startsWith('.')) continue;
      const full = join(d, n);
      if (statSync(full).isDirectory()) walkDir(full, `${prefix}${n}/`);
      else files.set(`${prefix}${n}`, n.endsWith('.md') ? readFileSync(full, 'utf8') : '');
    }
  })(dir, '');
  return files;
}

export function writeTree(dir: string, files: Files): void {
  for (const [p, content] of files) {
    const full = join(dir, ...p.split('/'));
    mkdirSync(dirname(full), { recursive: true });
    writeFileSync(full, content);
  }
}

// ── Command line ──

async function main(argv: string[]): Promise<void> {
  const flag = (f: string) => { const i = argv.indexOf(f); return i >= 0 ? argv[i + 1] : undefined; };
  const args = argv.filter((a, i) => !a.startsWith('--') && !(i > 0 && argv[i - 1].startsWith('--')));
  const [cmd, ...rest] = args;
  if (cmd === 'export' && rest[0] && /^https?:\/\//.test(rest[0]) && rest[2]) {
    const origin = rest[0].replace(/\/$/, '');
    const res = await fetch(`${origin}/.well-known/pscale-beach?block=${encodeURIComponent(rest[1])}`);
    if (!res.ok) throw new Error(`${origin} answered ${res.status} for block ${rest[1]}`);
    const block = await res.json();
    writeTree(rest[2], exportBlock(block, { name: rest[1], origin, source: `${origin}, read ${new Date().toISOString()}` }));
    console.log(`exported ${rest[1]} from ${origin} to ${rest[2]}`);
  } else if (cmd === 'export' && rest[1]) {
    const name = flag('--name') ?? basename(rest[0], '.json');
    writeTree(rest[1], exportBlock(JSON.parse(readFileSync(rest[0], 'utf8')), { name, source: rest[0] }));
    console.log(`exported ${name} to ${rest[1]}`);
  } else if (cmd === 'import' && rest[1]) {
    const r = importBundle(readTree(rest[0]), { name: basename(rest[0]) });
    writeFileSync(rest[1], `${JSON.stringify(r.block, null, 2)}\n`);
    const residue = flag('--residue');
    if (residue) writeFileSync(residue, r.report);
    console.log(`imported ${rest[0]} to ${rest[1]}: ${r.refused.length} frontmatter keys refused${residue ? `, listed in ${residue}` : ''}`);
  } else {
    console.log('usage:\n  okf-bridge.ts export <block.json> <out-dir> [--name <name>]\n  okf-bridge.ts export <beach-origin> <block-name> <out-dir>\n  okf-bridge.ts import <bundle-dir> <out.json> [--residue <out.md>]');
    process.exitCode = 1;
  }
}

if (process.argv[1] && /(^|[\\/])okf-bridge\.ts$/.test(process.argv[1])) {
  main(process.argv.slice(2)).catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); });
}
