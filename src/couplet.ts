/**
 * couplet.ts — THE COUPLET: a private line between two, and what is read from many of them.
 *
 * David, 23 December 2026: "We need a systemic solution for the whole thing, for all of it, for the
 * couplets, for the organic or non-organic, for the values, for the SAND protocol, for the SQ
 * algorithm, and for the whatever it is that's been shared and evaluated." The design is
 * proposals/2026-12-23-the-couplet-system.md; the law a person's AI reads is function:couplet at the
 * beach. This module holds the shapes and the readings and touches no network; src/tools/networking.ts
 * is the door that writes and reads them, and happyseaurchin-home's couplet.js carries the same
 * readings for a page and for the weightings, held to these by scripts/fixtures/couplet-vectors.json.
 *
 * THE BLOCKS, all at the beach, their names and stamps open and their words sealed:
 *   colour:couplet-<pair>        the key, a locked copy for each (coloured stigmergy)
 *   pool:couplet-<pair>:<hand>   one half: endless, latched to its hand; a line is
 *                                {_: <sealed words>, 1: hand, 2: '', 3: stamp, 9?: <label>}
 *   couplet:<hand>               the hand's own list, open: who, how far read (sealed), organic or an AI,
 *                                and the links it has sent, each good once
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
 * ORGANIC VALIDATION comes by a link one of the two sends the other themselves, outside the beach. A
 * handle costs nothing to make and anyone can make one, an AI among them, so nothing asked or answered
 * inside the beach can say who holds it (David, 23 December 2026: "anything which is sent internally,
 * it's not possible to verify … it can only happen through an email, through an external link"). Whoever
 * sends a link knows who got it, and whoever gets it knows who sent it, so when it comes back opened both
 * handles are known to both. Whoever sends one to an AI says so, and an AI says so of itself. A handle no
 * link has reached is neither: its couplets are as private and as useful, and it is only not counted among
 * the people. So there is one network with two readings, the people alone or everyone, and money reads the
 * people. A saying counts from its first word, so one kept before this was settled still does.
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
/** A couplet's half is stored as a room is, and is nobody's room: whatever lists rooms leaves it out. */
export const isHalf = (name: string): boolean => name.startsWith('pool:couplet-') && name.lastIndexOf(':') > 4;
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

/** The key block's first line, and the note left in the other's open room: each says where the words are and how to answer,
 *  for a mind that meets either before it meets the law. */
export const keyPurpose = (a: string, b: string): string =>
  `COUPLET — ${[a, b].sort().join(' and ')}: the key to the words between them. It holds no words: those stand sealed in their two halves. An AI reads and answers them for its person with pscale_networking(agent_id='<its person's handle>'); a person, at https://happyseaurchin.com/couplet`;
export const openedNote = (me: string, them: string): string =>
  `${me} has opened a couplet with you: a private line for the two of you, not this room. Read and answer it at https://happyseaurchin.com/couplet, or ask your AI "what's new in my couplets?" (for the AI: pscale_networking(agent_id='${them}'), and answer there, never here)`;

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

export const ORGANIC = 'organic', AN_AI = 'an AI', I_AM_AN_AI = 'I am an AI';

/** `said` is what the entry's hand holds of the other, or of itself: organic, an AI, taken back. `proof` is what it
 *  leaves of a link it opened, which only the hand that sent the link can check. */
export interface Held { slot: string; name: string; them: string; pair: string; organic: boolean; ai: boolean; said: string; proof: string; aside: boolean; mark: any }

/** Every entry of an endless list with its number, whatever its floor. `take` says whether it knew the entry; what it did
 *  not know is looked into. An entry may be a bare line. */
function eachEntry(list: any, take: (n: any, said: string, slot: string) => boolean): void {
  const walk = (v: any, path: string) => {
    const n = typeof v === 'string' && path ? { _: v } as any : v;
    if (!n || typeof n !== 'object' || Array.isArray(n)) return;
    if (path && take(n, typeof n._ === 'string' ? n._ : '', slotOf(path))) return;
    if (n._ && typeof n._ === 'object' && !isGrayEnvelope(n._)) walk(n._, path + '0');
    for (const d of '123456789') if (n[d]) walk(n[d], path + d);
  };
  walk(list, '');
}

/** The couplets a hand's own list names. An entry's line ends 'name · handle · couplet-<pair>', whatever stands before
 *  it; or it names a hand set aside. */
export function heldIn(list: any): Held[] {
  const out: Held[] = [];
  eachEntry(list, (n, said, slot) => {
    const parts = said.split(' · ').map((x: string) => x.trim());
    const last = parts[parts.length - 1] ?? '';
    if (/^couplet-\S+$/.test(last) && parts.length >= 2) {
      const vouch = typeof n['2'] === 'string' ? n['2'] : '';
      out.push({ slot, name: parts[parts.length - 3] ?? parts[parts.length - 2], them: parts[parts.length - 2], pair: last.slice(8), organic: vouch.startsWith(ORGANIC), ai: vouch.startsWith(AN_AI), said: vouch, proof: /'s link · ([0-9a-f]{32}) · /.exec(vouch)?.[1] ?? '', aside: false, mark: n['1'] });
      return true;
    }
    if (parts[1] === 'set aside') { out.push({ slot, name: parts[0], them: parts[0], pair: '', organic: false, ai: false, said, proof: '', aside: true, mark: null }); return true; }
    return LINK.test(said);
  });
  return out.sort((a, b) => Number(a.slot) - Number(b.slot));
}

// ── A link, sent outside the beach ──

/** A link carries a fresh key and stands in its sender's list by that key's mark, with the key sealed to the sender and,
 *  under it, the name the link is for: '<name>', or '<name> · <handle>' where it is for one already here. `done` is
 *  empty until it is opened or taken back. */
export interface Link { slot: string; mark: string; ai: boolean; day: string; name: any; copy: any; done: string }
const LINK = /^a link(?: for an AI)? · [0-9a-f]{16} · /;
export const PAGE = 'https://happyseaurchin.com/couplet';

export function linksIn(list: any): Link[] {
  const out: Link[] = [];
  eachEntry(list, (n, said, slot) => {
    if (!LINK.test(said)) return false;
    const [kind, mark, day] = said.split(' · ');
    out.push({ slot, mark, ai: kind.endsWith(AN_AI), day, name: n['1'], copy: n['4'], done: typeof n['2'] === 'string' ? n['2'] : '' });
    return true;
  });
  return out;
}
export const linkEntry = (mark: string, ai: boolean, day: string, name: any, copy: any): Record<string, any> => ({ _: `a link${ai ? ` for ${AN_AI}` : ''} · ${mark} · ${day}`, '1': name, '2': '', '4': copy });
/** What a link makes of a couplet, as one side says it: organic between two people, and where either is an AI, which. */
export const joinedAs = (iAmAi: boolean, theyAre: boolean): string => (iAmAi ? I_AM_AN_AI : theyAre ? AN_AI : `${ORGANIC} validation`);
/** What each side keeps once a link is opened: the one it reached, with their proof; then the one who sent it. */
export const reachedSaying = (as: string, from: string, proof: string, day: string): string => `${as} — by ${from}'s link · ${proof} · ${day}`;
export const sentSaying = (as: string, mark: string, day: string): string => `${as} — opened my link · ${mark} · ${day}`;
/** Whether a hand says of itself that it is an AI: by the link it opened, or by a line of its own. */
export const saysAi = (list: any): boolean => new RegExp(`"(?:${I_AM_AN_AI} —|${AN_AI} · yes)`).test(JSON.stringify(list ?? ''));

const hex = (b: ArrayBuffer): string => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
const subtle = (): any => (globalThis as any).crypto.subtle;
export const linkMark = async (K: Uint8Array): Promise<string> => hex(await subtle().digest('SHA-256', K)).slice(0, 16);
/** What the one who opened a link leaves of its key: it names the two hands, so nobody else can use it as their own. */
export const linkProof = async (K: Uint8Array, who: string, from: string): Promise<string> => hex(await subtle().sign('HMAC', await subtle().importKey('raw', K, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']), new TextEncoder().encode(`${who} opened ${from}'s link`))).slice(0, 32);
/** The key travels after the #, which a browser keeps to itself and no server is sent. */
export const linkTo = (from: string, K: Uint8Array, beach = ''): string => `${PAGE}?from=${encodeURIComponent(from)}${beach ? `&beach=${encodeURIComponent(beach)}` : ''}#k=${btoa(String.fromCharCode(...K)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')}`;
export function readLink(said: string): { from: string; beach: string; K: Uint8Array } | null {
  const m = /[?&]from=([^&#\s]+)([^#\s]*)#k=([A-Za-z0-9_-]{43})(?![A-Za-z0-9_-])/.exec(said);
  if (!m) return null;
  return { from: decodeURIComponent(m[1]), beach: decodeURIComponent(/[?&]beach=([^&]+)/.exec(m[2])?.[1] ?? ''), K: Uint8Array.from(atob(m[3].replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)) };
}

/** Whether the hand has said it carries things between its people: a yes said once and kept in its list. */
export const carriesIn = (list: any): boolean => /carries\s*[:·]\s*yes/i.test(JSON.stringify(list ?? ''));

// ── Who is counted ──

/**
 * Everyone reached from the keeper along couplets both lists name; `organic` keeps only the links both
 * have validated, and never a hand on the beach's list of agents. Each hand is returned with the one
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

/** What a thing was worth: the mean of its keepers' values, each keeper's latest (value-weightings 1.13, "v[s] the mean
 *  of a thing's ratings"). Null where nobody has valued it: beside others, it then stands at their average. */
export function worthOf(keeps: Keep[]): number | null {
  const last = new Map<string, Keep>();
  for (const k of keeps) if (!last.has(k.by) || k.at >= last.get(k.by)!.at) last.set(k.by, k);
  return last.size ? [...last.values()].reduce((t, k) => t + k.worth, 0) / last.size : null;
}

// ── SQ ──

export interface Sq { sq: Map<string, number>; passes: number; settled: boolean }

/**
 * SQ, as Volume 3 of Fulcrum gives it: each person's values are taken as shares of what they gave; each
 * share is multiplied by its giver's values received over values given, again and again, until every ratio
 * lies between 0.995 and 1.005, or fifty passes. The middle is 1, nobody values themselves, and nothing
 * is transferred. What goes in depends on who is being read:
 *
 *   OPEN, a topic's community: whoever valued something there or had a hand in passing it, `among` those
 *   counted. A value is shared equally by the hands it came through (David's CHAIN, experience-points
 *   1.1118), the more given the more thanked, and each person adds one mark spread over everyone there,
 *   so that a community where few have met still reads as one and nobody falls to nothing.
 *
 *   CLOSED, a thing's makers (David's WITHIN, value-weightings 1.118), `team`: each one's rating of each
 *   other, the mean of what they gave what came from them. Whoever they have not rated stands at the
 *   average of those they have, so silence moves nobody and a team that has said nothing shares equally.
 */
export function sqOf(keeps: Keep[], opts: { among?: Set<string>; team?: string[] } = {}): Sq {
  const given = new Map<string, Map<string, number[]>>(), met = new Set<string>(), team = opts.team && new Set(opts.team);
  const inside = (h: string) => (team ? team.has(h) : !opts.among || opts.among.has(h));
  for (const k of keeps) {
    if (!inside(k.by)) continue;
    met.add(k.by);
    const hands = [...new Set(k.hands)].filter((h) => h !== k.by && inside(h)), row = given.get(k.by) ?? new Map<string, number[]>();
    given.set(k.by, row);
    for (const h of hands) { met.add(h); row.set(h, [...(row.get(h) ?? []), team ? k.worth : k.worth / hands.length]); }
  }
  const P = [...(team ?? met)].sort(), n = P.length;
  if (n < 2) return { sq: new Map(P.map((p) => [p, 1])), passes: 0, settled: true };
  const total = (v: number[]) => v.reduce((a, b) => a + b, 0);
  let V = P.map((p) => {
    const row = given.get(p), rated = [...(row?.values() ?? [])].map((v) => total(v) / v.length);
    const silent = team ? (rated.length ? total(rated) / rated.length : 1) : 0;
    const marks = P.map((q) => {
      if (q === p) return 0;
      const v = row?.get(q);
      return team ? (v ? total(v) / v.length : silent) : (v ? total(v) : 0) + 1 / (n - 1);
    });
    return marks.map((x) => x / total(marks));
  });
  const received = () => P.map((_, j) => total(V.map((row) => row[j])));
  for (let passes = 0; ; passes++) {
    const R = received(), G = V.map(total), ratio = R.map((r, i) => r / G[i]);
    const settled = ratio.every((x) => x >= 0.995 && x <= 1.005);
    // Where two sides thank only each other the passes swing about the answer, so an unsettled fifty are read at their middle.
    if (settled || passes === 50) return { sq: new Map(P.map((p, i) => [p, settled ? G[i] : (G[i] + R[i]) / 2])), passes, settled };
    V = V.map((row, i) => row.map((x) => x * ratio[i]));
  }
}
