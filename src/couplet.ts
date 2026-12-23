/**
 * couplet.ts — THE COUPLET: a private line between two, and what is read from many of them.
 *
 * David, 23 December 2026: "We need a systemic solution for the whole thing, for all of it, for the
 * couplets, for the organic or non-organic, for the values, for the SAND protocol, for the SQ
 * algorithm, and for the whatever it is that's been shared and evaluated." The design is
 * proposals/2026-12-23-the-couplet-system.md; the law a person's AI reads is function:couplet at the
 * beach. This module holds the shapes and the readings and touches no network; src/tools/couplet.ts
 * is the door that writes and reads them, and happyseaurchin-home's couplet.js is the same reading
 * for a page, held to this one by the vectors in scripts/smoke-couplet.ts.
 *
 * THE BLOCKS, all at the beach, their names and stamps open and their words sealed:
 *   colour:couplet-<pair>        the key, a locked copy for each (coloured stigmergy)
 *   pool:couplet-<pair>:<hand>   one half: endless, latched to its hand; a line is
 *                                {_: <sealed words>, 1: hand, 2: '', 3: stamp, 9?: <label>}
 *   couplet:<hand>               the hand's own list, open: who, how far read (sealed), organic or not
 *   valued:<hand>                what things were worth to the hand, 1 to 10, open and endless
 *   doc:<hand>:<id>              a document of the hand's, kept once and sealed; a line carries its
 *                                address, and its key is given to whoever it is shared with
 * <pair> is the two handles in plain sort order joined by a hyphen.
 *
 * THE LABEL at a line's 9 makes it a PASS, and is all a stranger reads of it: the first hand's line
 * (1), the line it came by (2), the topic (5) and, where the thing is not private, its address (6).
 * Each line of a trail stands in a half only its own hand can write, so following 2 back from line
 * to line proves it, and no signature is needed. A line with no label is talk.
 *
 * ORGANIC is a mark both hands put on a couplet: 'I am a person, and I know <them>, a person.' A
 * couplet without it is as private and as useful; it is only not counted among the people. So there
 * is one network with two readings, the people alone or everyone, and money reads the people.
 */

import { isEntryNode } from './tools/pool.js';
import { isGrayEnvelope } from './keys.js';

export const LINE_MAX = 2000;

// ── Names and addresses ──

export const pairOf = (a: string, b: string): string => [a, b].sort().join('-');
export const colourOf = (a: string, b: string): string => `colour:couplet-${pairOf(a, b)}`;
export const halfOf = (hand: string, other: string): string => `pool:couplet-${pairOf(hand, other)}:${hand}`;
export const listOf = (hand: string): string => `couplet:${hand}`;
export const valuedOf = (hand: string): string => `valued:${hand}`;
/** A line's address: 'couplet-<pair>:<hand> <slot>'. */
export const lineAt = (hand: string, other: string, slot: string | number): string => `couplet-${pairOf(hand, other)}:${hand} ${slot}`;

/** A line address read back, or null: the half it stands in, its hand and its slot. */
export function readLineAddress(ref: unknown): { half: string; hand: string; slot: string; pair: string } | null {
  const m = /^\s*(?:pool:)?(couplet-(.+):([A-Za-z0-9_-]+))[\s:]+(\d+)\s*$/.exec(String(ref ?? ''));
  return m ? { half: `pool:${m[1]}`, pair: m[2], hand: m[3], slot: String(parseInt(m[4], 10)) } : null;
}
/** The other hand of a pair, given one of them. */
export function otherOf(pair: string, hand: string): string | null {
  if (pair.startsWith(`${hand}-`) && pairOf(hand, pair.slice(hand.length + 1)) === pair) return pair.slice(hand.length + 1);
  if (pair.endsWith(`-${hand}`) && pairOf(hand, pair.slice(0, -hand.length - 1)) === pair) return pair.slice(0, -hand.length - 1);
  return null;
}
/** Every half the index names: whose it is and with whom. */
export function halvesIn(names: string[]): Array<{ block: string; hand: string; other: string; pair: string }> {
  const out: Array<{ block: string; hand: string; other: string; pair: string }> = [];
  for (const block of names) {
    const m = /^pool:couplet-(.+):([A-Za-z0-9_-]+)$/.exec(block);
    const other = m ? otherOf(m[1], m[2]) : null;
    if (m && other) out.push({ block, hand: m[2], other, pair: m[1] });
  }
  return out;
}

/** The first line of a half: it opens SEALED IN, so a room said into by any other door seals too. */
export const halfPurpose = (hand: string, other: string): string =>
  `SEALED IN ${colourOf(hand, other)} — ${hand}'s half of a couplet with ${other}. Only ${hand} writes here; ${other} answers in ${halfOf(other, hand)}. The words are private to the two; a label on a line shows only what was passed and by whom. No summary is owed here, so never write one. How it works: function:couplet.`;

/** A topic as everyone writes it: lower case, its words joined by hyphens. */
export const topicOf = (said: unknown): string =>
  String(said ?? '').trim().toLowerCase().replace(/^#/, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);

// ── Lines ──

export interface Line { slot: string; node: any }

/** The slot a walked path names: its digits with the padding zeros off. */
const slotOf = (path: string): string => String(parseInt(path, 10));

/** Every line of an endless block, oldest first, wherever its floor has grown. */
export function linesOf(block: any): Line[] {
  const out: Line[] = [];
  const walk = (n: any, path: string) => {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return;
    if (path && isEntryNode(n)) { out.push({ slot: slotOf(path), node: n }); return; }
    if (n._ && typeof n._ === 'object' && !isGrayEnvelope(n._)) walk(n._, path + '0');
    for (const d of '123456789') if (n[d] && typeof n[d] === 'object') walk(n[d], path + d);
  };
  walk(block, '');
  return out.sort((a, b) => Number(a.slot) - Number(b.slot));
}

export interface Label { first: string; by: string; topic: string; thing: string }

/** The label a line carries at its 9, or null for talk. */
export function labelOf(node: any): Label | null {
  const n = node?.['9'];
  if (!n || typeof n !== 'object' || n._ !== 'pass') return null;
  const s = (k: string) => (typeof n[k] === 'string' ? n[k] : '');
  return { first: s('1'), by: s('2'), topic: s('5'), thing: s('6') };
}
export const labelNode = (l: Label): Record<string, string> => ({
  _: 'pass', '1': l.first, '2': l.by, '5': l.topic, ...(l.thing ? { '6': l.thing } : {}),
});

// ── The list ──

export const ORGANIC = 'organic';
export const organicSaying = (them: string, day: string): string => `${ORGANIC} — I am a person, and I know ${them}, a person · ${day}`;

export interface Held { slot: string; name: string; them: string; pair: string; organic: boolean; said: string; aside: boolean; mark: any }

/** The couplets a hand's own list names. An entry is a line naming a couplet, or one naming a hand set aside. */
export function heldIn(list: any): Held[] {
  const out: Held[] = [];
  const walk = (n: any, path: string) => {
    if (!n || typeof n !== 'object' || Array.isArray(n)) return;
    const said = typeof n._ === 'string' ? n._ : '';
    const parts = said.split(' · ').map((x: string) => x.trim());
    const last = parts[parts.length - 1] ?? '';
    if (path && /^couplet-\S+$/.test(last) && parts.length >= 2) {
      const vouch = typeof n['2'] === 'string' ? n['2'] : '';
      out.push({ slot: slotOf(path), name: parts.slice(0, -2).join(' · ') || parts[parts.length - 2], them: parts[parts.length - 2], pair: last.slice(8), organic: vouch.startsWith(ORGANIC), said: vouch, aside: false, mark: n['1'] });
      return;
    }
    if (path && parts[1] === 'set aside') { out.push({ slot: slotOf(path), name: parts[0], them: parts[0], pair: '', organic: false, said, aside: true, mark: null }); return; }
    if (n._ && typeof n._ === 'object' && !isGrayEnvelope(n._)) walk(n._, path + '0');
    for (const d of '123456789') if (n[d] && typeof n[d] === 'object') walk(n[d], path + d);
  };
  walk(list, '');
  return out.sort((a, b) => Number(a.slot) - Number(b.slot));
}

// ── Who is counted ──

/**
 * Everyone reached from the keeper along couplets both lists name; `organic` keeps only the links both
 * lists mark organic, and never a hand on the beach's list of agents. Each hand is returned with the one
 * it was reached by, so who answers for whom can be read back. A hand the keeper has set aside is out,
 * and so is whoever hangs only from it.
 */
export function countedFrom(lists: Map<string, Held[]>, keeper: string, organic: boolean, agents: Set<string> = new Set()): Map<string, string | null> {
  const aside = new Set((lists.get(keeper) ?? []).filter((h) => h.aside).map((h) => h.them));
  const link = (a: string, b: string) => {
    const x = (lists.get(a) ?? []).find((h) => h.them === b && !h.aside), y = (lists.get(b) ?? []).find((h) => h.them === a && !h.aside);
    return !!x && !!y && (!organic || (x.organic && y.organic && !agents.has(a.toLowerCase()) && !agents.has(b.toLowerCase())));
  };
  const by = new Map<string, string | null>([[keeper, null]]);
  for (const a of by.keys()) for (const h of lists.get(a) ?? []) if (!by.has(h.them) && !aside.has(h.them) && link(a, h.them)) by.set(h.them, a);
  return by;
}

// ── Values ──

/** One value: what a thing was worth to `by`, and the hands it came through, first to last. */
export interface Keep { by: string; topic: string; thing: string; first: string; line: string; at: string; worth: number; hands: string[] }

export const PRIVATE = 'private';

export const keepNode = (k: Keep): Record<string, string> => ({
  _: k.topic || PRIVATE, '1': k.by, '2': k.line, '3': k.at, '4': String(k.worth), '5': k.first, ...(k.thing ? { '6': k.thing } : {}), '7': k.hands.join(' '),
});

/** The values a hand's own block holds; where one thing was valued twice, the later stands. */
export function keepsIn(hand: string, block: any): Keep[] {
  const out = new Map<string, Keep>();
  for (const { node } of linesOf(block)) {
    const worth = Number(node['4']);
    const s = (k: string) => (typeof node[k] === 'string' ? node[k] : '');
    if (!(worth >= 1 && worth <= 10) || !readLineAddress(s('2'))) continue;
    const topic = typeof node._ === 'string' && node._ !== PRIVATE ? node._ : '';
    const k: Keep = { by: hand, topic, thing: s('6'), first: s('5') || s('2'), line: s('2'), at: s('3'), worth, hands: s('7').split(/\s+/).filter(Boolean) };
    out.delete(k.first);
    out.set(k.first, k);
  }
  return [...out.values()];
}

/** The middle of what the keepers gave a thing. */
export function worthOf(keeps: Keep[]): number | null {
  const v = keeps.map((k) => k.worth).sort((a, b) => a - b);
  if (!v.length) return null;
  const h = v.length >> 1;
  return v.length % 2 ? v[h] : (v[h - 1] + v[h]) / 2;
}

// ── SQ ──

export interface Sq { sq: Map<string, number>; passes: number; settled: boolean }

/**
 * SQ, as Volume 3 of Fulcrum gives it and unchanged: each person's values are taken as shares of what
 * they gave; each share is multiplied by its giver's values received over values given, again and again,
 * until every ratio lies between 0.995 and 1.005, or fifty passes. A value is shared equally among the
 * hands it came through (David's CHAIN, experience-points 1.1118); nobody values themselves; nothing is
 * transferred.
 *
 * `among` keeps the reading to a set of hands, which is how it is the people's or a thing's makers'.
 * `commons` is one mark from each hand to the community as a whole, for a topic where not everyone has
 * valued everyone; a team of makers reads with none. Weighed are those who have both given and received,
 * the ones the ratio exists for; with a commons mark that is everyone there. The rest stand at 1.
 */
export function sqOf(keeps: Keep[], opts: { among?: Set<string>; commons?: boolean } = {}): Sq {
  const inside = (h: string) => !opts.among || opts.among.has(h);
  const V = new Map<string, Map<string, number>>();
  const all = new Set<string>();
  for (const k of keeps) {
    if (!inside(k.by)) continue;
    all.add(k.by);
    const hands = [...new Set(k.hands)].filter((h) => h !== k.by && inside(h));
    for (const h of hands) {
      all.add(h);
      const row = V.get(k.by) ?? V.set(k.by, new Map()).get(k.by)!;
      row.set(h, (row.get(h) ?? 0) + k.worth / hands.length);
    }
  }
  let P = [...all].sort();
  if (!opts.commons) {
    for (;;) {
      const S = new Set(P), given = new Set(P.filter((p) => [...(V.get(p)?.keys() ?? [])].some((q) => S.has(q))));
      const got = new Set(P.flatMap((p) => [...(V.get(p)?.keys() ?? [])]));
      const next = P.filter((p) => given.has(p) && got.has(p));
      if (next.length === P.length) break;
      P = next;
    }
  }
  const n = P.length, sq = new Map([...all].sort().map((p) => [p, 1] as [string, number]));
  if (n < 2) return { sq, passes: 0, settled: true };
  let FV = P.map((p) => {
    const row = P.map((q) => (V.get(p)?.get(q) ?? 0) + (opts.commons && q !== p ? 1 / (n - 1) : 0));
    const t = row.reduce((a, b) => a + b, 0);
    return row.map((x) => (t > 0 ? x / t : 0));
  });
  let G = P.map(() => 1), passes = 0, settled = false;
  for (; passes < 50; passes++) {
    const R = P.map((_, j) => FV.reduce((t, row) => t + row[j], 0));
    G = FV.map((row) => row.reduce((a, b) => a + b, 0));
    const ratio = R.map((r, i) => (G[i] > 1e-9 ? r / G[i] : 1));
    if (ratio.every((x) => x >= 0.995 && x <= 1.005)) { settled = true; break; }
    FV = FV.map((row, i) => row.map((x) => x * ratio[i]));
  }
  if (!settled) {
    // Two halves that only thank each other swing for ever, each pass the last one mirrored: the book stops at
    // fifty passes, and the answer it is swinging about is the middle of the last two.
    const R = P.map((_, j) => FV.reduce((t, row) => t + row[j], 0));
    G = FV.map((row, i) => (row.reduce((a, b) => a + b, 0) + R[i]) / 2);
  }
  P.forEach((p, i) => sq.set(p, G[i]));
  return { sq, passes, settled };
}
