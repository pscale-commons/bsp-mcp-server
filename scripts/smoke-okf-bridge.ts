/**
 * smoke-okf-bridge.ts — the translators between a pscale block and an OKF
 * bundle (scripts/okf-bridge.ts; proposals/2026-12-10-the-okf-bridge.md),
 * proved from the repo alone.
 *
 *   1. Every bundled block comes back exactly from its bundle (block → bundle → block).
 *   2. The frame is the walk: every concept file carries, whole and in order, the
 *      rungs the walker delivers for that position (src/bsp.ts walk), so one file
 *      opened alone arrives in context.
 *   3. The shapes a law block rarely holds (a supernested root, a hidden directory
 *      of references, an underscore-only position, a headless one whose summary is
 *      owed, numeric leaves, words that open as a quote or hold the exporter's own
 *      heading) come back exactly too.
 *      A sealed line leaves as its grey line, never its ciphertext.
 *   4. The bundle is OKF v0.3: frontmatter with a type on every concept, an index
 *      in every directory, every link resolving.
 *   5. OKF's worked bundle, acme_retail (scripts/fixtures/okf, Apache-2.0), reads
 *      into a block of `_` and 1-9 only, in index order, with every refused
 *      frontmatter key listed by address and every in-bundle link written as the
 *      address its target became; a walk to the attester's notes arrives framed;
 *      and one more round trip changes nothing (the fixed point).
 *   6. What the beach refuses, the importer refuses: a tenth entry at one rung.
 *
 * Run: npx tsx scripts/smoke-okf-bridge.ts
 */

import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, posix } from 'node:path';
import { walk } from '../src/bsp.js';
import { exportBlock, importBundle, readTree, splitFrontmatter, readFrontmatter, type Files } from './okf-bridge.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const SRC = join(HERE, '..', 'src');
const ACME = join(HERE, 'fixtures', 'okf', 'acme_retail');

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail = ''): void {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? `\n      ${detail}` : ''}`); }
}
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const load = (name: string) => JSON.parse(readFileSync(join(SRC, `${name}.json`), 'utf8'));

/** OKF v0.3 conformance as this bundle needs it (SPEC §3.2, §4, §8, §6.1). */
function conformance(files: Files): string[] {
  const faults: string[] = [];
  const root = splitFrontmatter(files.get('index.md') ?? '');
  if (!root.fm || !/^okf_version: "0\.3"$/m.test(root.fm)) faults.push('index.md: no okf_version "0.3"');
  const dirs = new Set<string>();
  for (const [p, text] of files) {
    if (!p.endsWith('.md')) continue;
    if (p.includes('/')) dirs.add(posix.dirname(p));
    const base = posix.basename(p);
    if (base !== 'index.md' && base !== 'log.md') {
      const { fm } = splitFrontmatter(text);
      const kv = fm ? readFrontmatter(fm) : [];
      if (!kv.find((k) => k.key === 'type')?.value) faults.push(`${p}: no type`);
      if (!kv.find((k) => k.key === 'title')?.value) faults.push(`${p}: no title`);
    } else if (base === 'index.md' && p !== 'index.md' && splitFrontmatter(text).fm !== null) faults.push(`${p}: a subdirectory index has frontmatter`);
    for (const m of text.matchAll(/(?<!!)\[[^\]]*\]\(([^)\s]+)\)/g)) {
      const t = m[1];
      if (/^[a-z][a-z0-9+.-]*:/i.test(t)) continue;
      const target = posix.normalize(t.startsWith('/') ? t.slice(1) : posix.join(posix.dirname(p), t)).replace(/#.*$/, '');
      if (!files.has(target)) faults.push(`${p}: link ${t} resolves to nothing`);
    }
  }
  for (const d of dirs) if (!files.has(`${d}/index.md`)) faults.push(`${d}/: no index.md`);
  return faults;
}

/** Every position of a block, as walk digits ('0' steps into an underscore object). */
function positions(node: any, digits: string[] = [], out: string[][] = []): string[][] {
  if (!node || typeof node !== 'object') return out;
  for (const d of '123456789') if (d in node) { out.push([...digits, d]); positions(node[d], [...digits, d], out); }
  if (node._ && typeof node._ === 'object') {
    const u = node._;
    for (const d of '123456789') if (d in u) { out.push([...digits, '0', d]); positions(u[d], [...digits, '0', d], out); }
  }
  return out;
}

// ── 1. Every bundled block comes back exactly ──
console.log('\n1. block → bundle → block, for every bundled block');
const REFUSED: Record<string, string> = {
  'bsp-test': 'a test battery whose cases are JSON arrays, which are not positions',
  'compound-test': 'a test battery whose cases are JSON arrays, which are not positions',
};
for (const f of readdirSync(SRC).filter((f) => f.endsWith('.json')).sort()) {
  const name = f.slice(0, -5);
  const block = load(name);
  if (REFUSED[name]) {
    let msg = '';
    try { exportBlock(block, { name }); } catch (e) { msg = (e as Error).message; }
    check(`${name} is refused at export, naming the address (${REFUSED[name]})`, /^refused at \d/.test(msg), msg || 'it exported');
    continue;
  }
  const back = importBundle(exportBlock(block, { name, date: '2026-12-10' })).block;
  check(`${name} comes back exactly`, same(back, block));
}

// ── 2. The frame is the walk ──
console.log('\n2. every concept carries its walk, whole and in order');
for (const name of ['sunstone', 'whetstone', 'strata']) {
  const block = load(name);
  const files = exportBlock(block, { name, date: '2026-12-10' });
  const misses: string[] = [];
  for (const digits of positions(block)) {
    const body = splitFrontmatter(files.get(`${digits.join('/')}.md`) ?? '').body;
    const rungs = walk(block, digits).chain.map((c) => c.text).filter((t, i, a) => i === 0 || t !== a[i - 1]);
    let at = 0;
    for (const t of rungs) {
      const quoted = t.split('\n').map((l) => (l ? `> ${l}` : '>')).join('\n');
      const i = Math.min(...[body.indexOf(t, at), body.indexOf(quoted.slice(2), at)].filter((x) => x >= 0).concat([Infinity]));
      if (!Number.isFinite(i)) { misses.push(digits.join(',')); break; }
      at = i + 1;
    }
  }
  check(`${name}: all ${positions(block).length} positions carry their walk`, misses.length === 0, `missing at ${misses.slice(0, 5).join('; ')}`);
}
const sun = exportBlock(load('sunstone'), { name: 'sunstone', date: '2026-12-10' });
const leaf = sun.get('1/4/1.md') ?? '';
check('sunstone 1.41 opens on sunstone 0, then 1, then 1.4, then its own words',
  /> \*\*\[sunstone 0\]\(\.\.\/\.\.\/0\.md\)\*\* Sunstone — a teaching block[\s\S]*> \*\*\[sunstone 1\]\(\.\.\/\.\.\/1\.md\)\*\* As geometry\.[\s\S]*> \*\*\[sunstone 1\.4\]\(\.\.\/4\.md\)\*\* A hidden directory is[\s\S]*\n\nAuthoring discipline — hidden directories belong/.test(leaf));
check('a reference in a hidden directory links to what it names (sunstone 7.03 → 5.3)', (sun.get('7/0/3.md') ?? '').includes('# Refers to\n\n* [sunstone 5.3](../../5/3.md)'));
check('every concept carries type "Pscale Position", and nothing in the block chose it', [...sun].filter(([p]) => !/(^|\/)(index|log)\.md$/.test(p)).every(([, t]) => t.includes('\ntype: "Pscale Position"\n')));

// ── 3. The rare shapes come back exactly ──
console.log('\n3. a supernested root, a hidden directory, an underscore-only position, a headless one, numeric leaves, awkward words');
const odd = {
  _: {
    _: 'odd — a block supernested once, so its root is a ladder of two rungs.',
    1: 'An entry from before the supernest, now at 01.',
    2: { _: { _: '> Words that open as a quote, at a position with a hidden directory.', 1: '20', 2: 'sunstone:1.41' }, 1: 'beneath the quote' },
  },
  1: { _: 'A position with only its underscore.' },
  2: { _: 'Words holding the exporter\'s own heading:\n\n# Beneath\n\nand a link to [the old entry](01), and [the second branch](20).', 1: 'its one child' },
  3: 'A leaf with a trailing newline.\n',
  4: '',
  5: { 1: 'A container whose summary is owed: no underscore at all.', 2: 0.5, 3: true },
  6: { _: { 1: 'A hidden directory under a position with no words.' }, 1: 'its child' },
};
const oddFiles = exportBlock(odd, { name: 'odd', date: '2026-12-10' });
check('odd comes back exactly', same(importBundle(oddFiles).block, odd), JSON.stringify(importBundle(oddFiles).block).slice(0, 300));
check('odd: an address link becomes a link to its concept in the bundle', (oddFiles.get('2.md') ?? '').includes('[the old entry](0/1.md)') && (oddFiles.get('2.md') ?? '').includes('[the second branch](2.md)'));
check('odd: its bundle is conformant', conformance(oddFiles).length === 0, conformance(oddFiles).slice(0, 3).join('; '));

const SEALED = 'c2VhbGVkIHdvcmRzIG5vYm9keSBoZXJlIGNhbiByZWFk'; // stands in for ciphertext
const withSealed = { _: 'A room with one sealed line.', 1: { 1: SEALED, 2: 'bm9uY2U=', 3: '2026-12-10T17:00:00Z', 9: { _: 'gray', 1: 'self' } }, 2: 'an open line' };
const sealedFiles = exportBlock(withSealed, { name: 'sealed', date: '2026-12-10' });
const grey = `sealed · self · ${Buffer.from(SEALED, 'base64').length} bytes`;
check('a sealed line leaves only as the grey line a keyless reader sees, never its ciphertext',
  (sealedFiles.get('1.md') ?? '').includes(grey) && ![...sealedFiles.values()].some((t) => t.includes(SEALED)) && importBundle(sealedFiles).block[1] === grey);

// ── 4. The bundle is OKF v0.3 ──
console.log('\n4. the exported bundle is OKF v0.3');
for (const name of ['sunstone', 'whetstone', 'block-conventions']) {
  const faults = conformance(exportBlock(load(name), { name, date: '2026-12-10' }));
  check(`${name}: conformant, every link resolving`, faults.length === 0, faults.slice(0, 3).join('; '));
}

// ── 5. OKF's worked bundle, read into a block and back ──
console.log('\n5. acme_retail: bundle → block → bundle → block');
const acmeFiles = readTree(ACME);
const r = importBundle(acmeFiles, { name: 'acme_retail' });
const b: any = r.block;
check('the root holds the bundle\'s title and description', b._ === 'Acme Retail — Tables, metrics, policies, and sanctioned computations for Acme Retail finance. Use it for revenue and gross-margin questions.');
check('the branches stand in index order', ['tables', 'metrics', 'computations', 'policies', 'skills', 'attesters'].every((w, i) => String(b[i + 1]?._ ?? b[i + 1]).startsWith(`${w} — `)));
const strings: string[] = [];
let keysOk = true;
(function scan(n: any) {
  if (typeof n === 'string') { strings.push(n); return; }
  if (!n || typeof n !== 'object' || Array.isArray(n)) { keysOk = false; return; }
  for (const k of Object.keys(n)) { if (!/^[_1-9]$/.test(k)) keysOk = false; scan(n[k]); }
})(b);
check('the block holds only `_` and 1-9, every leaf words', keysOk);
const FIELD = /^(type|title|description|generated|verified|sources|status|stale_after|superseded_by|tags|runtime|parameters|executor|attester|resource|usage_window|okf_version|license|x-[\w-]+):/m;
check('no frontmatter line is smuggled into any position\'s words', strings.every((s) => !FIELD.test(s)), strings.find((s) => FIELD.test(s))?.slice(0, 120));
const missing: string[] = [];
for (const [p, text] of acmeFiles) {
  if (!p.endsWith('.md') || /(^|\/)(index|log)\.md$/.test(p)) continue;
  const { fm } = splitFrontmatter(text);
  for (const k of fm ? readFrontmatter(fm) : []) {
    if (k.key === 'title' || k.key === 'description') continue;
    if (!r.refused.some((x) => x.path === p && x.key === k.key && x.raw === k.raw)) missing.push(`${p} ${k.key}`);
  }
}
check('every refused key is in the residue, verbatim, at its concept\'s address', missing.length === 0, missing.slice(0, 5).join('; '));
check('an extension key is refused and reported (x-acme-not, metrics/gross-margin.md at 2.2)', r.refused.some((x) => x.key === 'x-acme-not' && x.address === '2.2'));
check('log.md is reported not carried', r.notCarried.some((n) => n.startsWith('log.md')));
check('a link becomes the address its target became (2.11 → 3.1)', typeof b[2][1][1] === 'string' && b[2][1][1].includes('[`computations/revenue-ytd.md`](3.1)'));
check('the residue maps every in-bundle link', r.links.length > 0 && r.links.every((l) => l.to !== null), r.links.filter((l) => !l.to).map((l) => l.target).join(', '));
const chain = walk(b, ['3', '1', '2']).chain.map((c) => c.text);
check('a walk to the attester\'s notes (3.12) arrives framed by the bundle, computations and its computation',
  chain.length === 4 && chain[1].startsWith('computations — ') && chain[2].startsWith('Revenue for a fiscal year — ') && chain[3].startsWith('# What the attester checks'));
check('a footnote\'s definition frames the section that cites it (2.1 carries [^revenue-policy])', String(b[2][1]._).includes('[^revenue-policy]: Revenue Recognition Policy (FY2026)') && String(b[2][1][1]).includes('[^revenue-policy]'));
const flat = (n: any): string[] => (typeof n === 'string' ? [n] : [n._, ...'123456789'.split('').filter((d) => d in n).flatMap((d) => flat(n[d]))]);
const lines = (s: string) => s.replace(/\]\([^)\s]*\)/g, ']()').split('\n').map((l) => l.trimEnd()).filter(Boolean).sort();
const lost: string[] = [];
for (const [p, addr] of r.paths) {
  if (!p.endsWith('.md')) continue;
  const { fm, body } = splitFrontmatter(acmeFiles.get(p)!);
  const kv = readFrontmatter(fm ?? '');
  const words = `${kv.find((k) => k.key === 'title')?.value} — ${kv.find((k) => k.key === 'description')?.value}`;
  let n: any = b;
  for (const d of addr.replace('.', '')) n = n[d];
  const parts = flat(n);
  parts[0] = parts[0].slice(words.length);
  if (!same(lines(parts.join('\n')), lines(body))) lost.push(p);
}
check('every concept\'s body survives in its positions, line for line', lost.length === 0, lost.join(', '));
const again = exportBlock(b, { name: 'acme_retail', date: '2026-12-10' });
check('its bundle is conformant, every link resolving', conformance(again).length === 0, conformance(again).slice(0, 3).join('; '));
check('one more round trip changes nothing (the fixed point)', same(importBundle(again).block, b));

// ── 6. What the beach refuses, the importer refuses ──
console.log('\n6. refusals');
const ten: Files = new Map([['index.md', '---\nokf_version: "0.3"\ntitle: Ten\n---\n']]);
for (let i = 0; i < 10; i++) ten.set(`c${i}.md`, `---\ntype: Note\ntitle: C${i}\n---\n\nNote ${i}.\n`);
ten.set('readme.md', 'No frontmatter: not a concept.\n');
let tenth = '';
try { importBundle(ten); } catch (e) { tenth = (e as Error).message; }
check('a tenth entry at one rung is refused (node_full), naming it', tenth.startsWith('node_full') && tenth.includes('c9.md'), tenth);

console.log('\n── read-back: the walk to acme_retail 3.12, as its reader receives it ──');
for (const [i, t] of chain.entries()) console.log(`  d${i}: ${t.length > 220 ? `${t.slice(0, 220).replace(/\n/g, ' ')} …` : t.replace(/\n/g, ' ')}`);

console.log(`\nokf-bridge: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
