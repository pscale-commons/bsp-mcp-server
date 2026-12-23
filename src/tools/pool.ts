/**
 * tools/pool.ts — pscale_pool_engage primitive.
 *
 * Reconstitutes the response-envelope that made pscale-mcp's pool tools
 * operational. Conventions describe pool shape (block-conventions:4.2); this
 * primitive bundles read + slice-since-marker + synthesis_hint into one tool
 * result so the calling LLM has the personal-synthesis instruction in-context
 * the moment it reads the response. The substrate stays passive; the envelope
 * is what carries the personal-synthesis discipline.
 *
 * Polymorphic by the optional verbs (the spool / frame / destination split —
 * see docs/RPG-POOL-STATE.md §4). The primitive owns transport only; it never
 * synthesises:
 *   (read)        no submit, no contribution → purpose + synthesis_hint + slice.
 *                   A KEYLESS read also carries the liquid concatenation — a visitor
 *                   (no secret) is handed who is HERE NOW, not only what was said.
 *   submit=<text> → STAGE to the liquid buffer (liquid:pool:<name>): one slot per
 *                   author, OVERWRITING; returns the social mirror of co-present
 *                   pending intentions. No pool append, no synthesis. Empty =
 *                   withdraw. This is the pending-mirror affordance for bsp-mcp.
 *   contribution= → COMMIT: atomic append of the text (raw OR an LLM-produced
 *                   synthesis; agnostic) to `destination` — 'pool' (default, the
 *                   shared spool) or a block name like 'solid:<name>'. The
 *                   destination is the objective dial. RPG's subjective case
 *                   (write per-subject spines) is the resolver's bsp() job.
 * submit and contribution may combine (stage then commit in one call).
 *
 * Marker is caller-managed. Pass `since_position` in (the int you stored last
 * time, or omit/0 to receive all). Receive `marker_new` back; store it.
 *
 * Synthesis_hint sourcing (2026-06-03 — 9.1 retired as incompatible with supernest):
 *   1. pool:<name>/_          — the underscore (its purpose, or a pointer to an
 *                               external directive block); never a digit position,
 *                               which the accumulator claims for contributions
 *   2. DEFAULT_SYNTHESIS_HINT  — last resort when there is no underscore
 */

import { z } from 'zod';
import { reflect, nameAtTheDoor, noteLook } from '../looks.js';
import { createHash } from 'node:crypto';
import { Block, writeAt, readAt, floorDepth, formatAddress, parseSpindle } from '../bsp.js';
import { isLocationAddress, ancestorsOf, contains, pscaleOf, walkedOf, floorOf } from '../grain-address.js';
import {
  loadBlock,
  saveBlock,
  appendToBeach,
  isFederatedOwner,
  indexNames,
  guardStore,
  DEFAULT_BEACH,
} from '../db.js';
import { readBackAfterAppend } from '../read-back.js';
import { beatMoment, composeTierParts, whenOf, type Tier } from './tiers.js';
import { publishPlay } from '../flow-play.js';
import { wireStore } from '../genus.js';
import { atTheDoor, mintedLine, isDoorRefusal, refusedAtDoor, type Door } from '../pass.js';
import { handOf } from '../looks.js';
import { isGrayEnvelope, colourBlockName, type GrayEnvelope } from '../keys.js';
import { heldIn, listOf } from '../couplet.js';
import { sealer, colourLine, colourOfLaw, voicedIn, wearFor, readSeal, type Sealed } from '../colour.js';
import { pairId } from '../locks.js';
import { readingLine } from '../nomad-reading.js';

// ── Defaults ──

export const DEFAULT_SYNTHESIS_HINT =
  "Quote each voice verbatim — or near-verbatim — before you synthesise: the voices are the data, the synthesis is yours, and a reader who sees only summaries has lost the pool. Synthesise the contributions through your own purpose. Each visitor reads the same stream and produces their own synthesis — there is no central resolver. Preserve distinct voices. Flag tensions and convergences honestly. What you make of it is yours.";

const READ_PAGE_LIMIT = 200;

/**
 * THE FAIR DRAW begins at this instant (proposals/2026-12-04-fair-dice-and-the-reading.md).
 * A face was `byte % 10 + 1`, and 256 bytes do not split into ten: faces 1–6
 * came 26 times in 256 and 7–10 only 25, so a ten, and so an explosion, came
 * 2.3% too rarely. A roll made from this instant skips bytes 250–255, so each
 * face is exactly 1/10; a roll made before it keeps the legacy draw, so every
 * roll already made re-derives from its seed as it was dealt. It must not be
 * earlier than the deploy (a roll the old code made after it would re-derive
 * differently), so at the merge it was set to the midnight that ends the
 * deploy day, 4 December 2026. Later is always safe: a roll before it keeps
 * the legacy draw in the old code and the new alike.
 */
export const FAIR_DICE_FROM = '2026-12-05T00:00:00Z';

/** Whether a roll made at `at` takes the fair draw: from FAIR_DICE_FROM on,
 *  the legacy draw before it, and the fair draw where no instant is known
 *  (none given, or a stamp that does not parse) — nothing dates such a roll. */
export function fairDiceAt(at: string | Date | null | undefined): boolean {
  const ms = at instanceof Date ? at.getTime() : typeof at === 'string' ? Date.parse(at) : NaN;
  return !Number.isFinite(ms) || ms >= Date.parse(FAIR_DICE_FROM);
}

/**
 * Deterministic exploding-d10 luck (rules:nomad:2), sha256-seeded so a window's
 * roll is fixed before any resolver reads it — honest dice HANDED by the
 * envelope, not chosen by the resolving LLM. A pure function of the seed; no
 * synthesis, no semantic interpretation (the legitimate substrate concern is
 * entropy, like a checksum). Mirrors nomad-bsp's daemon, whose copy keeps the
 * legacy draw. The draw is fair unless `fair: false` asks for the legacy one;
 * every caller decides by the roll's own instant (fairDiceAt).
 */
export function deterministicLuck(seed: string, opts: { fair?: boolean } = {}): { pos: number; neg: number; luck: number } {
  const fair = opts.fair !== false;
  let h = createHash('sha256').update(seed).digest();
  let i = 0;
  const byte = (): number => {
    for (;;) {
      if (i >= h.length) { h = createHash('sha256').update(h).digest(); i = 0; }
      const b = h[i++];
      if (!fair || b < 250) return b;   // fair: 250..255 skipped, each face exactly 1/10
    }
  };
  const d10 = (): number => (byte() % 10) + 1;
  const explode = (): number => { let total = 0, roll: number; do { roll = d10(); total += roll; } while (roll === 10); return total; };
  const pos = explode(), neg = explode();
  return { pos, neg, luck: pos - neg };
}

// ── Digit-path slot helpers (inlined; mirror xstream/lib/bsp-client.ts) ──
// "digit-path" per sunstone:1.64 — sibling + subnest in lex order, distinct
// from supernest (block-wide floor growth, sunstone:1.63).

/**
 * Yields the digit-path enumeration of pool slots — positive integers composed
 * of digits 1-9 only (zeros are skipped: 10, 20, 100, ... are underscore-
 * summary slots reserved for compression). 9 + 81 + 729 = 819 slots, ample
 * for any realistic pool population. Matches block-conventions:9.3.
 */
export function* digitPathSlots(): Generator<string> {
  for (let n = 1; n <= 9; n++) yield String(n);
  for (let n = 11; n <= 99; n++) {
    if (String(n).includes('0')) continue;
    yield String(n);
  }
  for (let n = 111; n <= 999; n++) {
    if (String(n).includes('0')) continue;
    yield String(n);
  }
}

/**
 * THE HEAD as a slot number — the newest entry of an accumulator: the greatest
 * digit at every rung down to the floor (the head's spindle), stepping back a
 * digit where a rung holds nothing yet, and down the root's underscore chain
 * where only an older tier stands (a room the moment after it supernests). One
 * walk, never a scan; 0 for an empty room. The walk stops at the floor, so an
 * entry's own fields are never mistaken for later slots.
 */
export function headPosition(block: Block | null, floor: number): number {
  const walk = (node: any, depth: number, rootChain: boolean): string | null => {
    if (depth === floor) return '';
    if (!node || typeof node !== 'object' || Array.isArray(node)) return null;
    for (const k of Object.keys(node).filter((d) => /^[1-9]$/.test(d)).sort().reverse()) {
      const rest = walk(node[k], depth + 1, false);
      if (rest !== null) return k + rest;
    }
    if (rootChain && node._ && typeof node._ === 'object') {
      const rest = walk(node._, depth + 1, true);
      if (rest !== null) return '0' + rest;
    }
    return null;
  };
  const d = walk(block, 0, true);
  return d ? Number(d) : 0;
}

/**
 * The places an entry can stand after `since`, up to and including `head`, in
 * order: the zero-free numbers (a zero is a summary's place, block-conventions
 * 3.5), at any width. No ceiling — 999 is followed by 1111 — and nothing past
 * the head is visited.
 */
export function* entrySlotsAfter(since: number, head: number): Generator<string> {
  let n = Math.max(0, Math.floor(since)) + 1;
  while (n <= head) {
    const s = String(n);
    const z = s.indexOf('0');
    if (z === -1) {
      yield s;
      n += 1;
    } else {
      n = Number(s.slice(0, z) + '1'.repeat(s.length - z));
    }
  }
}

/** How many entries from others stand after `since` and before `before`: what a
 *  holder's door, read at its head, says it is not showing, with the one call
 *  that reads them. Each place read as the walker reads it. */
export function othersBetween(block: Block, since: number, before: number, holder: string): number {
  let n = 0;
  for (const slot of entrySlotsAfter(since, before - 1)) {
    const v = readAt(block, slot);
    if (typeof v === 'string' ? slot.length === 1 : isEntryNode(v) && (v as Record<string, any>)['1'] !== holder) n += 1;
  }
  return n;
}

/**
 * Walk a slot path (e.g. "11", "234") through the block, one digit at a time.
 * Returns null if any step is missing or hits a non-object before the path ends.
 */
export function readSlot(block: Block | null, slot: string): any {
  if (typeof block !== 'object' || block === null) return null;
  let cur: any = block;
  for (const ch of slot) {
    if (typeof cur !== 'object' || cur === null) return null;
    cur = cur[ch];
    if (cur === undefined) return null;
  }
  return cur;
}

/**
 * True when a node reads as an OCCUPIED ENTRY — a contribution/mark: voiced
 * (string underscore) and authored/stamped (string field 1 or 3). Slot
 * enumeration must not descend THROUGH such a node: its digit children are
 * FIELDS (author at 1, where at 2, rider at 9 — sand-rider:3.1), never later
 * slots. The counting line's multi-digit slots only become real through
 * CONTAINERS (floor growth), and a container is never voiced-and-authored in
 * the mark shape. Without this prune, an OBJECT field of an entry leaks as a
 * pseudo-slot — a probe's rider at position 9 of slot 6 enumerated as slots
 * 69, 692, 694 (witnessed live at pool:keel, 2026-08-25; the string-field
 * guard below never covered object fields). A contribution whose words are
 * sealed one zero deeper (coloured stigmergy §2.3) is voiced by the envelope at
 * its underscore, and is an entry exactly as an open one is.
 */
export function isEntryNode(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v)
    && (typeof (v as any)._ === 'string' || isGrayEnvelope((v as any)._))
    && (typeof (v as any)['1'] === 'string' || typeof (v as any)['3'] === 'string');
}

/** True when a multi-digit slot path is blocked: a proper prefix resolves (via
 *  the given reader) to an occupied entry, so the deeper path is a field of an
 *  entry rather than a slot. */
function pathBlocked(read: (slot: string) => any, slot: string): boolean {
  for (let i = 1; i < slot.length; i++) {
    if (isEntryNode(read(slot.slice(0, i)))) return true;
  }
  return false;
}

/**
 * Find the next-free digit-path slot. Same discipline as findNextMarkSpindle in
 * xstream's beach-kernel: at depth 1, any non-null value counts as a claim;
 * at depth 2+, only objects count (strings at depth 2+ are tag-field
 * collisions from a shallower contribution, per block-conventions:9.3) — and
 * an object BENEATH an occupied entry is that entry's field (a rider), never
 * a claim (pathBlocked).
 */
export function findNextSlot(block: Block | null): string {
  const slots = [...digitPathSlots()];
  let maxIdx = -1;
  for (let i = 0; i < slots.length; i++) {
    const slot = slots[i];
    if (slot.length > 1 && pathBlocked((s) => readSlot(block, s), slot)) continue;
    const v = readSlot(block, slot);
    if (v === null) continue;
    if (slot.length === 1) {
      maxIdx = i;
    } else if (typeof v === 'object') {
      maxIdx = i;
    }
  }
  if (maxIdx === -1) return slots[0];
  if (maxIdx + 1 < slots.length) return slots[maxIdx + 1];
  return slots[slots.length - 1];
}

/**
 * Find the digit-path slot whose entry was authored by `agentId` (its field 1).
 * Liquid (block-conventions:4.5) is one slot per author, OVERWRITING — an author
 * reuses their existing slot if present, else allocates the next free one. Floor-
 * aware (readAt) so it still finds the slot after the buffer has supernested.
 */
export function findAuthorSlot(block: Block | null, agentId: string): string | null {
  if (typeof block !== 'object' || block === null) return null;
  // Same geometry as collectContributions: real entries live at slot length
  // <= floor; a longer slot is an entry's own field. Floor-aware so an absorbed
  // author is still found after growth. (Liquid never supernests — its nine
  // places are the whole table and a tenth author is refused, findFreeSlot — so
  // this is behaviour-identical to the old prefix prune for every shape liquid
  // actually reaches, and simply stays correct if a buffer ever grows a floor.)
  const floor = Math.max(floorDepth(block), 1);
  for (const slot of digitPathSlots()) {
    if (slot.length > floor) continue;
    const v = readAt(block, slot);
    if (v == null) continue;
    if (typeof v === 'object' && !Array.isArray(v) && (v as Record<string, any>)['1'] === agentId) {
      return slot;
    }
  }
  return null;
}

/**
 * A new author's place in a liquid buffer: the first of the nine digits at the
 * buffer's floor that nobody holds, or null when all nine are held.
 *
 * Liquid (block-conventions:4.5) is edited in place and never appended, so it
 * never grows a floor. The accumulator's next slot after 9 is 11 (findNextSlot),
 * and at floor 1 the floor imposes the decimal: 11 is 1.1, the first author's own
 * field 1. A tenth author written there replaced that author's handle with the
 * whole slip — the read-back passed, entry 1 lost its author, and the tenth voice
 * stood where no reader looks (found 2026-09-18, lane rpg.6.group). So the places
 * are the nine and a tenth author is refused: David's ruling of 2026-09-19, the
 * answer the character page (happyseaurchin-home #265) and xstream's claim
 * (xstream-bsp #237) already gave. Any number of voices combine in a stream, each
 * in its own mirror — not here (proposals/2026-09-19-liquid-holds-nine).
 *
 * A place is held from an author's first stage until the buffer empties: a line
 * taken back keeps its place, and its arrival on a restage, for the window — as on
 * the page. Floor-aware (readAt), so on a buffer that somehow grew, "1" reads the
 * oldest tier: still a place, never an entry's field.
 */
export function findFreeSlot(block: Block | null): string | null {
  if (typeof block !== 'object' || block === null) return '1';
  for (const slot of '123456789') {
    if (readAt(block, slot) == null) return slot;
  }
  return null;
}

/**
 * The read-back a liquid birth owes (strata 1.2): `agentId`'s entry stands at
 * `slot`, AND `slot` is a place every reader enumerates — no longer than the
 * buffer's floor, the geometry collectContributions and findAuthorSlot share.
 * Field 1 alone was the old check, and it passed for the tenth voice at 11: that
 * slip carried the right author, one level down inside entry 1.
 */
export function landedAtFloor(block: Block | null, slot: string, agentId: string): boolean {
  if (typeof block !== 'object' || block === null) return false;
  if (!/^[1-9]+$/.test(slot) || slot.length > Math.max(floorDepth(block), 1)) return false;
  const v = readAt(block, slot);
  return isEntryNode(v) && (v as Record<string, any>)['1'] === agentId;
}

// ── Returning-author detection (2026-07-20) ──
// The full directive used to key on since_position === 0 — conflating "read
// from the start" with "first time here". A seat that drops the marker on its
// commits (the first two-player HITL: one seat passed markers and saw the
// pointer; the other omitted them and was re-served the whole law on every
// beat) is NOT a newcomer. The trace is already in the substrate: an author
// with a slot in the pool or its liquid has engaged before. Stateless,
// derived at read, like everything else here.

/** True when the author has any prior trace at this pool: a committed slot, or
 *  a liquid slot (even a withdrawn one — staging is presence). */
export function hasAuthorTrace(pool: Block | null, liquid: Block | null, agentId: string): boolean {
  try {
    if (pool && typeof pool === 'object' &&
        collectContributions(pool, 0).contributions.some((c) => c.agent_id === agentId)) return true;
  } catch { /* malformed pool reads as no trace */ }
  try {
    if (liquid && typeof liquid === 'object' && findAuthorSlot(liquid, agentId) !== null) return true;
  } catch { /* ditto */ }
  return false;
}

// ── Envelope assembly ──

export interface PoolContribution {
  position: number;
  text: string;
  agent_id: string | null;
  address: string | null;
  ts: string | null;
  face: string | null;
  /** Position 5 — the handles whose staged voices this beat WOVE. Present only
   *  on a claimed fold; an ordinary beat consumes nobody and leaves it null. */
  woven: string | null;
  /** Field 6 — the FIRST-STAGED arrival stamp of a LIQUID slot: written once at
   *  slot creation and never moved by a revise, so arrival order and the
   *  stage-vs-claim guard both read it. Liquid's one field beyond the five the
   *  accumulator family shares (block-conventions:4.51); null on a pool
   *  contribution, which appends rather than overwrites and needs no second
   *  stamp. Legacy slots carry it at 2 — `arrivalOf` resolves either. */
  arrival: string | null;
  /** The words are sealed in a colour this reader does not wear, and `text` is
   *  the grey line (coloured stigmergy §4.1): a synthesis is made over the open
   *  voices alone. False for an open line, and for a sealed one opened through
   *  the session's worn colours. */
  sealed: boolean;
}

/** An ISO-8601 stamp, told apart from a pscale address by shape alone. The
 *  discriminator must not be Date.parse: a temporal spine address like "2026"
 *  parses as a perfectly good year, and would be read as a timestamp. A stamp
 *  carries dashes and a T; an address is a bare digit run. */
const ISO_STAMP_RE = /^\d{4}-\d{2}-\d{2}T/;

/** The slot's FIRST-STAGED arrival stamp (block-conventions:4.51). Field 6 since
 *  the 2026-08-02 settlement; a slot staged between 2026-07-15 and it carries the
 *  stamp at 2 instead, and one from before either has only last-touched at 3.
 *  Reading all three in that order lets old and new slots share one buffer while
 *  it turns over — no sweep is owed, because a restage rewrites the slot whole. */
export function arrivalOf(slot: Record<string, unknown> | null | undefined): string | null {
  if (!slot || typeof slot !== 'object') return null;
  for (const field of ['6', '2', '3']) {
    const v = slot[field];
    if (typeof v === 'string' && ISO_STAMP_RE.test(v)) return v;
  }
  return null;
}

/**
 * Walk the digit-path enumeration, collect contributions whose slot integer is
 * strictly greater than `since_position`. Capped at READ_PAGE_LIMIT — beyond
 * that, more_available is true and the caller pages by passing the last
 * returned position as the next since_position.
 */
/** The bare digit run of an address-of-attention value — its single decimal
 *  point (or the one comma standing for it) stripped — or null when the value
 *  is not an address at all (empty, prose, a block name, a timestamp).
 *  Multi-dot is not an address (sunstone:1.5). This is the gate a located view
 *  admits a value through; the run is never what is compared, because it has
 *  dropped the floor the address was written at (atOrUnder). */
export function digitsOfAddress(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const s = v.trim();
  if (!/^[0-9]+(?:[.,][0-9]+)?$/.test(s)) return null;
  return s.replace(/[.,]/g, '');
}

/** Does the address stamped at field 2 sit at or under `at`? The located view's
 *  one test (block-conventions:4.52), read the way the walker reads an address
 *  (sunstone:1.5): padded on the left to the floor, trailing zeros stripped as
 *  the terminus's own underscore, and then one walk must open with the other.
 *  The two are read at the floor they share. A stamp written with a decimal
 *  declares its space's floor, and `at` is read there as the walker reads any
 *  spindle at a block's floor, so '31' meets '3.1'. Otherwise the wider of the
 *  two is floor width and the shorter pads, as an address written before a
 *  supernest does. So on the clock 2027300000 gathers 2027310000, and 20273
 *  reads as 0000020273, down the root's underscore chain, exactly as bsp()
 *  reads it. Comparing the bare digit runs instead matched each horizon to
 *  itself alone (pool:house-2027, 2026-10-17). */
export function atOrUnder(stamp: unknown, at: string): boolean {
  if (digitsOfAddress(stamp) === null || digitsOfAddress(at) === null) return false;
  const s = (stamp as string).trim().replace(',', '.');
  const a = at.trim().replace(',', '.');
  const floor = s.includes('.') && !a.includes('.') ? floorOf(s) : Math.max(floorOf(s), floorOf(a));
  return parseSpindle(s, floor).digits.join('').startsWith(parseSpindle(a, floor).digits.join(''));
}

/** One closed container in a folded read: the span it covers and the summary
 *  line that stands for it — or null where that summary has not been paid. */
export interface FoldedContainer {
  container: string;
  span: string;
  summary: string | null;
  entries: number;
}

/** Walk to a node by its PADDED digit path, digit 0 being the underscore. Used
 *  instead of readAt because a container path ends in zeros and the address
 *  parser strips trailing zeros — "00" would canonicalise to the root. Walking
 *  the tree directly sidesteps the whole question. */
function nodeAtPadded(block: Block, digits: string): any {
  let cur: any = block;
  for (const d of digits) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = cur[d === '0' ? '_' : d];
  }
  return cur;
}

/** CLOSED CONTAINERS, each as its summary — and the unvoiced ones collapsed
 *  into one line, never a litany (David, 2026-10-06: the door printed fifteen
 *  'SUMMARY OWED' blocks for one room, each saying the same thing). */
export function closedContainerLines(closed: { span: string; entries: number; summary?: string | null }[]): string[] {
  const lines: string[] = [];
  let run: typeof closed = [];
  const flush = () => {
    if (!run.length) return;
    const first = run[0].span.split('-')[0];
    const last = run[run.length - 1].span.split('-').pop();
    const entries = run.reduce((n, c) => n + c.entries, 0);
    lines.push(run.length === 1
      ? `## ${run[0].span} (${run[0].entries}) — unvoiced: its summary is owed at its zero slot (block-conventions:3.5)`
      : `## ${first}-${last} — ${run.length} closed containers unvoiced, ${entries} entries: their summaries are owed at their zero slots (block-conventions:3.5)`);
    lines.push('');
    run = [];
  };
  for (const c of closed) {
    if (c.summary) { flush(); lines.push(`## ${c.span} (${c.entries})`); lines.push(c.summary); lines.push(''); }
    else run.push(c);
  }
  flush();
  return lines;
}

/**
 * THE FOLD — a pool delivered the way the mirror folds it: closed containers as
 * their summary lines, the open container whole.
 *
 * An accumulator's entries sit at floor-width zero-free addresses, older ones
 * absorbed under wrapped underscores and read by left-padding ("7" at floor 3
 * reads as "007"). So an entry's CONTAINER is its padded address minus the last
 * digit, and the containers in order are the eras of the room. Everything before
 * the last one is closed and stands for itself through its voicing — which is
 * exactly what block-conventions:3.5 makes the zero-slot summary FOR ("a summary
 * is NAVIGATION, not decoration"). The last container is still filling, so it
 * rides whole.
 *
 * Where a closed container's summary has not been paid the fold says so and names
 * the span, rather than emitting a blank or quietly dumping the entries: an owed
 * summary is a debt the room should show at every door, not hide. (pool:weft
 * stood with containers 2-9 unvoiced when this landed — orientation:weft 9.2.6.)
 *
 * A floor-1 pool has no containers and folds to nothing; the caller renders it
 * as before.
 */
export function foldContributions(
  block: Block,
  sincePosition: number,
  origin?: string,
  opts: { spindle?: boolean } = {},
): { closed: FoldedContainer[]; open: PoolContribution[]; folded: boolean; spindle?: boolean } {
  const floor = Math.max(floorDepth(block), 1);
  // THE HEAD'S SPINDLE (proposals/2026-11-09-the-orientation-review.md 2.4; David,
  // 9 November: "History should be one spindle … If we do more, then it gives the
  // ring at pscale 0"). At a door, a room or an account read with no marker and
  // grown past its first container arrives as an accumulator is read: the summaries on the
  // one spindle to its newest entry, coarsest first, then that entry's container
  // whole. Walking every container from the first stopped at 200 entries, so a
  // grown room's open container was stale and its newest entries never arrived,
  // and a line per closed container grew the fold without end.
  if (opts.spindle && sincePosition === 0 && floor >= 2) {
    const digits: string[] = [];
    let cur: any = block;
    while (digits.length < floor && cur && typeof cur === 'object') {
      const ks = Object.keys(cur).filter((k) => /^[1-9]$/.test(k)).sort();
      if (!ks.length) break;
      digits.push(ks[ks.length - 1]);
      cur = cur[ks[ks.length - 1]];
    }
    if (digits.length === floor) {
      const closed: FoldedContainer[] = [];
      for (let r = 1; r < floor; r++) {
        // The zero slot at this rung voices the sibling before it (block-conventions 3.5):
        // 340 the container 331-339, 300 the line 210-290.
        const node = nodeAtPadded(block, digits.slice(0, r).join(''));
        const u = node && typeof node === 'object' ? node._ : undefined;
        const voicing = typeof u === 'string' && u !== '' ? u : readSeal(u, origin)?.text ?? null;
        const prev = digits.slice(0, r - 1).join('') + String(Number(digits[r - 1]) - 1);
        const zeros = '0'.repeat(floor - 1 - r);
        closed.push({ container: prev, span: `${prev}1${zeros}-${prev}9${zeros}`, summary: voicing, entries: 9 });
      }
      const from = Number(digits.slice(0, floor - 1).join('') + '0');
      const open = collectContributions(block, from, undefined, origin).contributions;
      return { closed, open, folded: true, spindle: true };
    }
  }
  const { contributions } = collectContributions(block, sincePosition, undefined, origin);
  if (floor < 2 || contributions.length === 0) return { closed: [], open: contributions, folded: false };

  const byContainer = new Map<string, PoolContribution[]>();
  for (const c of contributions) {
    const padded = String(c.position).padStart(floor, '0');
    const key = padded.slice(0, floor - 1);
    const bucket = byContainer.get(key);
    if (bucket) bucket.push(c); else byContainer.set(key, [c]);
  }
  const keys = [...byContainer.keys()].sort();
  if (keys.length < 2) return { closed: [], open: contributions, folded: false };

  const openKey = keys[keys.length - 1];
  const closed: FoldedContainer[] = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const key = keys[i];
    const entries = byContainer.get(key)!;
    // The summary of a span lives at the NEXT container's underscore, not its
    // own: zero-slots are +0 inductive, each over the PREVIOUS completed nine
    // ("10 summarises entries 1-9", and address 10 is node 1's underscore —
    // block-conventions:3.5). pool:weft is the live proof: container 01, which
    // holds entries 011-019, carries "Summary of 01-09".
    const node = nodeAtPadded(block, keys[i + 1]);
    // A summary paid in a colour (placeGray, one zero deeper) reads through the
    // session's worn colours, else as the grey line — never as unpaid.
    const u = node && typeof node === 'object' ? node._ : undefined;
    const voicing = typeof u === 'string' && u !== '' ? u : readSeal(u, origin)?.text ?? null;
    const first = String(entries[0].position).padStart(floor, '0');
    const last = String(entries[entries.length - 1].position).padStart(floor, '0');
    closed.push({ container: key, span: first === last ? first : `${first}-${last}`, summary: voicing, entries: entries.length });
  }
  return { closed, open: byContainer.get(openKey)!, folded: true };
}

/**
 * A handle's ACCOUNT delivered the way a room is: closed spans as their
 * summaries, the open span whole. Null where the account has not yet folded
 * (nine entries or fewer), so the caller delivers it as it always did.
 *
 * The play door dumped history:<handle> / witnessed:<handle> whole for every
 * handle without a manifest — which is every character. Since history IS the
 * narration (every beat's telling is journaled there), that dump grows with
 * every moment played: Ugarth's arrival on 2026-09-21 was 55k characters, 36k
 * of it twenty-seven tellings. The summaries are spindle ancestors, paid so that
 * exactly this read is cheap; an older telling is a spindle read away.
 *
 * `tailShown` — how many of the newest entries the room above ALREADY carries
 * whole (composeCurrent's "Your account", the last three). Then nothing rides
 * twice: those are left where they stand, and the rest of the open span arrives
 * as a DISC, each entry by its opening line at its own position — the read the
 * substrate teaches for any grown accumulator. The folded door of 2026-09-21
 * still carried the open span's nine tellings whole (13k of a 36k arrival),
 * the last three of them a second time, where the telling itself makes do
 * with one summary and the last telling. With a tail shown an account that has
 * not yet folded is delivered the same way, never as its whole JSON.
 */
export function foldedAccountText(block: Block, name: string, tailShown = 0): string | null {
  const fold = foldContributions(block, 0, undefined, { spindle: true });
  if (!fold.folded && tailShown <= 0) return null;
  const total = fold.closed.reduce((n, c) => n + c.entries, 0) + fold.open.length;
  const shown = Math.min(Math.max(tailShown, 0), fold.open.length);
  const earlier = fold.open.slice(0, fold.open.length - shown);
  const opening = (t: string) => {
    const line = t.replace(/\s+/g, ' ').trim();
    return line.length > 150 ? `${line.slice(0, 150).trimEnd()}…` : line;
  };
  const head = fold.open.length ? fold.open[fold.open.length - 1].position : 0;
  const lines: string[] = [
    fold.spindle
      ? shown
        ? `(your account, through entry ${head}, read as one spindle to its newest entry: each summary stands for the span before it; the last ${shown} ride whole above, at "Your account", and the newest span before them stands by its opening lines — a telling whole is a spindle read of ${name} at its position, never a whole-block one)`
        : `(your account, through entry ${head}, read as one spindle to its newest entry: each summary stands for the span before it, and the newest span is whole; an older telling is a spindle read of ${name}, never a whole-block one)`
      : shown
        ? `(your account — ${total} entries: each closed span stands as its summary; the last ${shown} ride whole above, at "Your account"; the open span before them stands by its opening lines — a telling whole is a spindle read of ${name} at its position, never a whole-block one)`
        : `(your account, folded — ${total} entries: each closed span stands as its summary, the open span is whole; an older telling is a spindle read of ${name}, never a whole-block one)`,
  ];
  lines.push(...closedContainerLines(fold.closed));
  lines.push(!shown
    ? `# The open span (${fold.open.length})`
    : earlier.length
      ? `# The open span (${fold.open.length}) — its last ${shown} whole above; the ${earlier.length} before them by opening line`
      : `# The open span (${fold.open.length}) — whole above, at "Your account"`);
  for (const c of earlier) {
    const located = typeof c.address === 'string' && c.address ? ` · ${c.address}` : '';
    lines.push(`[${c.position}${located}] ${shown ? opening(c.text) : c.text}`);
  }
  return lines.join('\n');
}

/** How far an ACCOUNT has told a room: a telling is journaled located
 *  pool:<room>:<slot> (grit 1.243), so the newest slot named for this room is
 *  the beat its holder has already been told through. 0 where none is. The
 *  telling reads it to find the moment; the door reads it so a room's record
 *  arrives from what has not been told, never from its first slot again.
 *
 *  READ AS AN ACCUMULATOR IS READ — one spindle to the head, never a walk from
 *  the first entry (David, 2026-11-09: "History should be one spindle … If we do
 *  more, then it gives the ring at pscale 0"). The newest telling names the
 *  slot, so the ring at pscale 0 around the head (the newest container's
 *  entries) answers; only where that ring names no slot for this room is the
 *  ring before it read, and so back. The walk from the first entry it replaces
 *  stopped at 200 entries, so an account past 200 named a slot long told, and
 *  weft's door handed it 52 of its room's beats again (orientation:weft 9.22,
 *  owed since 2026-10-24). */
export function coveredThrough(account: Block | null, room: string): number {
  if (!account) return 0;
  const floor = Math.max(1, floorDepth(account));
  for (const ring of ringsFromTheHead(account, 0, floor)) {
    let covered = 0;
    for (const k of Object.keys(ring).filter((d) => /^[1-9]$/.test(d))) {
      const e = ring[k] as Record<string, unknown> | null;
      const at = e && typeof e === 'object' && typeof e['2'] === 'string' ? (e['2'] as string) : '';
      const m = at.match(/^pool:(.+):(\d+)$/);
      if (m && m[1] === room) covered = Math.max(covered, parseInt(m[2], 10));
    }
    if (covered) return covered;
  }
  return 0;
}

/** THE ROOM BOUNDED AT A HOLDER'S DOOR (proposals/2026-11-20-door-health.md). A
 *  holder's own room is read from the slot its account names (coveredThrough), so
 *  an account naming an old slot re-delivered everything after it, whole: on 20
 *  November 143 lines, 126K of weft's 152K door, 72 of them weft's own, and the
 *  door no longer fit one tool result. At that door alone, the holder's own lines
 *  are counted and never re-delivered (they stand in its account and at their
 *  slots); of everyone else's, the newest nine arrive whole and up to eighteen
 *  before them as their opening lines; any older are counted, one read away. */
const BOUND_WHOLE = 9;
const BOUND_OPENINGS = 18;
export function boundForHolder(list: PoolContribution[], holder: string): { mine: PoolContribution[]; whole: PoolContribution[]; opened: PoolContribution[]; unshown: PoolContribution[] } {
  const mine = list.filter((c) => c.agent_id === holder);
  const others = list.filter((c) => c.agent_id !== holder);
  const cut = Math.max(0, others.length - BOUND_WHOLE);
  const rest = others.slice(0, cut);
  const open = Math.max(0, rest.length - BOUND_OPENINGS);
  return { mine, whole: others.slice(cut), opened: rest.slice(open), unshown: rest.slice(0, open) };
}

/** A line's opening: its first line, cut at a word near 160 characters. */
export function openingOf(text: string | null | undefined): string {
  const first = String(text ?? '').trim().split('\n')[0] ?? '';
  if (first.length <= 160) return first || '(empty)';
  const cut = first.lastIndexOf(' ', 160);
  return `${first.slice(0, cut > 100 ? cut : 160)}…`;
}

/** The containers an accumulator's entries stand in, the head's first: the
 *  greatest digit at every rung down to the rung above the floor, then each
 *  container before it, as a reader walking back from the head meets them. */
function* ringsFromTheHead(node: unknown, depth: number, floor: number): Generator<Record<string, unknown>> {
  if (!node || typeof node !== 'object') return;
  const n = node as Record<string, unknown>;
  if (depth >= floor - 1) { yield n; return; }
  for (const k of Object.keys(n).filter((d) => /^[1-9]$/.test(d)).sort().reverse()) {
    yield* ringsFromTheHead(n[k], depth + 1, floor);
  }
}

/** `origin` — the beach the block stands at, so a line whose words are sealed in
 *  a colour this session wears is read as its words (coloured stigmergy §4.1);
 *  without it, or without the colour, a sealed line reads as the grey line and
 *  is marked `sealed`. */
export function collectContributions(
  block: Block,
  sincePosition: number,
  at?: string,
  origin?: string,
): { contributions: PoolContribution[]; more_available: boolean } {
  const out: PoolContribution[] = [];
  let more = false;
  // The entry tier lives AT the block's floor. A supernest pushes older entries
  // under `_`, so a floor-1 "7" reads at floor 2 as "07"; current-tier entries
  // sit at exactly floor-many digits. Therefore every real entry has a slot of
  // length <= floor, and a slot of length > floor is descending THROUGH an entry
  // into its own fields (a rider at 9, credits, a chain hop) — never a later
  // slot. Pruning by that one geometric fact closes the rider leak (pool:keel
  // 69/692/694) AND survives supernest. The prior test — isEntryNode on the
  // slot's floor-PADDED prefix — read a multi-digit slot's prefix as a first-
  // tier entry after any growth and dropped every entry past the first nine
  // (pool:JulieJ stalled at slot 9 with a dozen unread messages, 2026-09-02).
  //
  // NO CEILING (faults 14; David, 30 November 2026: "we need it to read any
  // number … There should not be a ceiling in the read"). The places read are
  // the ones asked for: from the marker to the head, at any width the floor
  // holds. Walking a fixed list of slots up to 999 left everything a floor-4
  // room wrote after 999 unread (pool:weft, head 1147, read count 0 past 1115).
  const floor = Math.max(floorDepth(block), 1);
  for (const slot of entrySlotsAfter(sincePosition, headPosition(block, floor))) {
    // readAt (floor-aware) not readSlot (raw): absorbed entries sit one floor
    // down per supernest and their address auto-pads ("7" resolves via "07"),
    // so this enumeration still finds every entry across any amount of growth.
    const v = readAt(block, slot);
    if (v == null) continue;
    const position = parseInt(slot, 10);

    // At depth 1 (slot length 1), any non-null is a claim — even legacy strings.
    // At depth 2+, only objects count; strings are tag-field collisions.
    if (slot.length > 1 && (typeof v !== 'object' || Array.isArray(v))) continue;

    let entry: PoolContribution;
    if (typeof v === 'string') {
      // Legacy plain-string contribution (no fields).
      entry = {
        position,
        text: v,
        agent_id: null,
        address: null,
        ts: null,
        face: null,
        woven: null,
        arrival: null,
        sealed: false,
      };
    } else if (typeof v === 'object' && v !== null) {
      const obj = v as Record<string, any>;
      // THE WORDS ONE ZERO DEEPER (coloured stigmergy §2.3): a contribution whose
      // underscore is a gray envelope keeps its author, address, stamp and face
      // open beside it, and its words read through the session's worn colours
      // or as the grey line. An envelope standing as the whole entry (a gray
      // append through bsp()) has no fields of its own to read: its 1 and 2 are
      // the ciphertext and the nonce, never an author and an address.
      const seal = readSeal(obj, origin);
      const own = isGrayEnvelope(obj);
      const txt = seal ? seal.text : typeof obj._ === 'string' ? obj._ : '';
      // Skip tombstones (empty underscore at depth 1) — block-conventions:9.4
      // says wipes delete keys, but legacy tombstones may still appear.
      if (slot.length === 1 && txt === '') continue;
      entry = {
        position,
        text: txt,
        agent_id: !own && typeof obj['1'] === 'string' ? obj['1'] : null,
        // Field 2 is where across the whole family. A liquid slot staged while
        // the 2026-07-15 shape stood carries an arrival stamp here instead; it
        // is not an address, so it reads as unlocated rather than as junk.
        address: !own && typeof obj['2'] === 'string' && !ISO_STAMP_RE.test(obj['2']) ? obj['2'] : null,
        ts: typeof obj['3'] === 'string' ? obj['3'] : null,
        face: !own && typeof obj['4'] === 'string' ? obj['4'] : null,
        woven: !own && typeof obj['5'] === 'string' ? obj['5'] : null,
        arrival: own ? null : arrivalOf(obj),
        sealed: seal?.shut === true,
      };
    } else {
      continue;
    }

    // A located view (block-conventions:4.52): only entries whose stored
    // address-of-attention (field 2) sits at-or-under the filter, read as the
    // walker reads addresses (atOrUnder). Unlocated entries (and legacy junk in
    // field 2) are excluded; a skip does not count toward the page cap.
    if (at !== undefined && !atOrUnder(entry.address, at)) continue;

    if (out.length >= READ_PAGE_LIMIT) {
      more = true;
      break;
    }
    out.push(entry);
  }
  return { contributions: out, more_available: more };
}

/**
 * Extract synthesis_hint. Sourced from the pool's UNDERSCORE, never a digit
 * position. A pure-liquid pool reserves no metadata slot — every digit 1-9 becomes
 * a contribution as the pool fills, and past nine the block supernests (accumulator.ts),
 * so a hint at 9.1 would be claimed and overwritten by the ninth entry (block[9] IS
 * contribution 9; block[9][1] is its agent_id). The underscore is the pool's own
 * voice: for a directive pool it points the reader at an external directive (e.g. the
 * RPG soft scoop at function:thornwood/1), for a general pool it states the purpose.
 * The crafted DEFAULT personal-synthesis directive is the fallback when there is no
 * underscore. (Was: a 9.1 → _ → default chain; 9.1 is retired as incompatible with
 * the supernest accumulator — see proposals/2026-06-03-supernest-…, block-conventions:4.2.)
 */
/**
 * Floor-aware read of a block's underscore: walk the root underscore chain down
 * to its terminal string. After a supernest (sunstone:1.63) the block's top `_`
 * is the wrapped old block (an object), and the real floor value — the purpose /
 * directive — sits one level deeper per supernest. A naive `block._` read misses
 * it (the bug where the directive "vanishes" once a pool passes nine); this walks
 * to the floor, mirroring collectContributions' floor-awareness so the purpose
 * survives any amount of floor growth.
 */
export function floorUnderscore(block: Block): string {
  let u: any = (block as any)?._;
  while (u && typeof u === 'object' && !Array.isArray(u)) u = u._;
  return typeof u === 'string' ? u : '';
}

export function extractSynthesisHint(block: Block): { hint: string; source: 'purpose' | 'default' } {
  const purpose = floorUnderscore(block);
  if (typeof purpose === 'string' && purpose.trim() !== '') {
    return { hint: purpose, source: 'purpose' };
  }
  return { hint: DEFAULT_SYNTHESIS_HINT, source: 'default' };
}

// ── Directive delivery — the envelope carries the Designer's rules ──
// A directive pool points its underscore at an external directive block (this
// file's header; docs/protocol-block-references.md §5-6 — "wiring lives in DATA
// editable via bsp, not code"). The Designer (CADO) authors the directive block
// (e.g. function:thornwood) via bsp(); the envelope DELIVERS it inline so the
// soft/character LLM has the rules in-context every turn — instead of a pointer
// it skips. The resolving read is the beach's, INSIDE the existing pool_engage
// response: no extra tool call for the calling LLM. An ordinary prose underscore
// (chat / Quaker pools) is not a reference and falls through unchanged.

/** True when the pool's floor-underscore is a block reference (single token, no
 *  whitespace, qualified with ':') naming the room's operating directive —
 *  "function:thornwood", or "function:thornwood/1" for one aperture. */
export function isDirectiveRef(underscore: string): boolean {
  const s = underscore.trim();
  return s.length > 0 && !/\s/.test(s) && s.includes(':');
}

// ── A room declares at birth (proposal 2026-09-21-rooms-declare-at-birth) ──
// One mirror; a ROOM may switch on a few named behaviours, a beach never can
// (David, 2026-09-21). A surface gives table behaviour only to a room that SAYS
// how it runs — convention:<room>, its underscore naming the convention —
// because a bare law at a pool's underscore cannot tell a table's room from a
// commons room that happens to mount an operator. Every place-room is founded by
// purpose (world-genome 6.1 the arrival room, grit 1.57 the mover), so the
// founding is where the declaration is written: one place, and every mover —
// mirror, page, doorman, an LLM app — is covered without a line of its own.

/** The underscore a declared play room is born carrying: the convention's name,
 *  a dash, one sentence — the living form (convention:studio-fen at the apex). */
export const GRIT_DECLARATION =
  "grit — this room runs the play loop its pool mounts (pscale:grit): a table room wherever it stands. Born with the room; the digits beneath are this room's own dials (function:parlour 5), none set.";

/** True when a founding purpose is the trunk's play loop — the bare mount
 *  pscale:grit, with or without an aperture. Narrow on purpose: at a founding the
 *  mount is the founder's own word, but only this one is certainly the game. A
 *  lobby's prose, function:audit, a variant school's own law declare nothing here;
 *  a Designer who mounts their own law declares by hand, as they mount by hand. */
export function mountsPlayLoop(purpose: string): boolean {
  return /^pscale:grit(\/\d+)?$/.test(purpose.trim());
}

/** Write convention:<room> = grit beside a pool just founded on the play loop.
 *  Never overwrites a declaration that stands (a Designer's, with its dials), and
 *  is born as open as the room: the caller holds a mover's key, never the table's.
 *  Returns what happened, for the ack — a founding never fails on its declaration. */
export async function declareRoomAtBirth(
  origin: string, poolName: string, purpose: string,
): Promise<'declared' | 'stands' | 'failed' | null> {
  if (!mountsPlayLoop(purpose)) return null;
  const name = `convention:${poolName}`;
  try {
    if (await loadBlock(origin, name)) return 'stands';
    await saveBlock(origin, name, { _: GRIT_DECLARATION } as any, { spindle: '', pscale_attention: null });
    return 'declared';
  } catch {
    return 'failed';
  }
}

/**
 * Emit one position and EVERYTHING BENEATH IT, in full, each line carrying its
 * canonical pscale address.
 *
 * This replaced a one-level render that emitted each branch's underscore and
 * dropped the rest. That shape was not a pscale read at all — neither point,
 * path-walk, disc nor descent — and it cost twice. A branch whose law lived in
 * its children arrived as a line the reader could not act on (brackenfoot's
 * genesis told players "each arriver STAGES their arrival (1)" while position 1
 * was never delivered), and the only repair on offer was a second tool call. It
 * also quietly rewarded the two authoring cop-outs it created: heading-style
 * underscores, and "walk 1.1 for detail" pointers written INTO block content —
 * which a proper spindle makes redundant, since a path-walk already prints every
 * ancestor above its terminus (sunstone:8.51).
 *
 * So the nesting is delivered intact and the addresses come with it: a reader
 * needing one position later addresses it exactly, and needs nothing in between.
 * Depth is the contextualisation; the address is how it is re-entered.
 */
export function renderPosition(node: any, digits: string[], floor: number, out: string[], limit?: number): boolean {
  const addr = formatAddress(digits, floor);
  const indent = '  '.repeat(Math.max(0, digits.length - 1));
  if (typeof node === 'string') {
    out.push(`${indent}[${addr}] ${node}`);
    return false;
  }
  if (!node || typeof node !== 'object') return false;
  const u = floorUnderscore(node as Block);
  if (u) out.push(`${indent}[${addr}] ${u}`);
  let truncated = false;
  for (let d = 1; d <= 9; d++) {
    const child = node[String(d)];
    if (child === undefined || child === null) continue;
    // The SPINE dial (proposal 2026-07-25, David's stub-spindle diagnosis):
    // beyond `limit` walk-depth the reasoning is not delivered — each surface
    // line above it IS the law, and the address re-enters the depth on need.
    // Without `limit`, behaviour is exactly as before: run to leaves.
    if (limit !== undefined && digits.length >= limit) {
      truncated = true;
      continue;
    }
    if (renderPosition(child, [...digits, String(d)], floor, out, limit)) truncated = true;
  }
  return truncated;
}

/**
 * Render a directive block — or one aperture of it — as readable text. The
 * delivered shape is a real bsp read: path-walk+descent run to leaves. `frame`
 * carries the ancestor underscores above the aperture (the walk down to it), so
 * a selected branch arrives self-contextualised — the general frames the
 * specific, exactly as reading the spindle by hand would (sunstone:8.51). An
 * aperture with no frame would hand the reader branch law whose governing verbs
 * were defined one level up and never delivered. `base` is the digit path
 * already walked to reach `node` (empty at the root), so an aperture read
 * (pscale:grit/1) still prints TRUE addresses (1.1, 1.11) rather than
 * renumbering its children from 1.
 */
export function renderDirective(
  node: any,
  opts?: { floor?: number; base?: string[]; frame?: string[]; spineDepth?: number },
): string {
  if (typeof node === 'string') return node;
  if (typeof node !== 'object' || node === null) return '';
  const floor = opts?.floor ?? floorDepth(node as Block);
  const base = opts?.base ?? [];
  // spineDepth: deliver surfaces to this many walk-levels below the base — the
  // SPINE of one-line laws — and leave the reasoning beneath each address
  // dialable rather than delivered (the (S,P) aperture discipline applied to
  // the mount; frames-on-the-spine / order-and-collect arc). Omitted: run to
  // leaves, exactly as before.
  const limit = opts?.spineDepth !== undefined ? base.length + opts.spineDepth : undefined;
  const parts: string[] = [...(opts?.frame ?? [])];
  const head = floorUnderscore(node as Block);
  if (head) {
    const addr = base.length ? `[${formatAddress(base, floor)}] ` : '';
    parts.push(`${addr}${head}`);
  }
  let truncated = false;
  for (let d = 1; d <= 9; d++) {
    const child = node[String(d)];
    if (child === undefined || child === null) continue;
    const out: string[] = [];
    if (renderPosition(child, [...base, String(d)], floor, out, limit)) truncated = true;
    if (out.length) parts.push(out.join('\n'));
  }
  if (truncated) {
    parts.push(
      `(Each line above IS the law; its reasoning and worked cases stand beneath its address — dial one deeper only when you need it: read this block at spindle='<address>'. The spine is the delivery; the depth is the choice.)`,
    );
  }
  return parts.join('\n\n');
}

/** Resolve a directive reference and render it. Normally reads the SAME beach
 *  (function:thornwood); a "pscale:<name>" ref reads the SENTINEL registry
 *  instead (pscale:grit — the canonical, always-available play-loop), so a world
 *  runs the canonical loop with no per-world copy. The '/' form selects one
 *  aperture (function:thornwood/1, pscale:grit/1); without it the whole block is
 *  delivered. Returns null on any failure so a missing directive falls back to
 *  the plain purpose and never breaks a read. */
export async function resolveDirective(poolUrl: string, ref: string): Promise<string | null> {
  try {
    const [blk, sp] = ref.trim().split('/', 2);
    // Sentinel fallback (gatekeeper pattern): a beach-hosted directive
    // (function:<world>) is the per-world override; "pscale:<name>" is the
    // substrate-wide canonical, read from the bundled sentinel registry.
    const sentinel = blk.startsWith('pscale:') ? blk.slice('pscale:'.length) : null;
    const drow = sentinel
      ? await loadBlock('pscale', sentinel)
      : await loadBlock(poolUrl, blk);
    if (!drow || typeof drow.block !== 'object' || drow.block === null) return null;
    const block = drow.block as Block;
    // The floor is the BLOCK's, never the aperture node's — addresses are anchored
    // at the decimal, so a branch read out of context still prints where it lives.
    const floor = floorDepth(block);
    const node = sp ? readAt(block, sp) : block;
    const base = sp ? parseSpindle(sp, floor).digits : [];
    // The walk down to the aperture: each ancestor's underscore, root first —
    // the spindle's general end, framing the specific subtree delivered below.
    const frame: string[] = [];
    if (base.length) {
      let cur: any = block;
      const rootU = floorUnderscore(block);
      if (rootU) frame.push(rootU);
      for (let i = 0; i < base.length - 1; i++) {
        cur = cur?.[base[i]];
        if (!cur || typeof cur !== 'object') break;
        const u = floorUnderscore(cur as Block);
        if (u) frame.push(`[${formatAddress(base.slice(0, i + 1), floor)}] ${u}`);
      }
    }
    // Aperture mounts (the '/N' form) deliver the SPINE — two law-levels below
    // the branch — with each deeper reasoning dialable at its address. Whole
    // mounts (no '/') stay full-depth: nothing load-bearing invisible.
    return renderDirective(node, { floor, base, frame, spineDepth: 2 }) || null;
  } catch {
    return null;
  }
}

// ── The situated current — the loop-side compiler (2026-07-20) ──
// GRIT 1.1's perceive set — the place, your own account, the names you carry,
// the co-present cast — was charged to the seat as mid-loop tool calls, while
// the door (pscale_play) compiled the same set at entry and never again. The
// law (David, 2026-07-20, from genus-one): the frame is a bundle of addresses;
// the compile is MECHANICAL; the seat receives the CURRENT complete and spends
// its calls on ACTS. So a location-addressed ROOM engage now carries the moment
// whole — law + stream + liquid (above) and the situated part compiled here.
// Named pools (commons, worktables, gates) are not rooms and keep the lean
// envelope. Costs a handful of beach reads per engage, all server-side; a
// table's cast is a handful by design (scale is spatial breadth, not pool
// size). The cast/presence helpers live HERE and are re-used by play.ts (entry
// and loop must speak one law; pool.ts cannot import play.ts — play imports
// pool).

/** The beach's no-block index (its named blocks), read through the door, so
 *  behind a wall a keyed session lists what a member sees (db.ts indexNames).
 *  Empty on any failure. */
export const beachIndex = indexNames;

/** The spatial address in a passport's position 3 ("…spatial:<world>:<addr>") — the
 *  character's location, at ANY grain (proposal 2026-07-15-pscale-of-agency): a full
 *  single-decimal pscale address. "111" the room, "3200" the town (trailing zeros are
 *  floor padding — a +2 stance), "111.1" the hearth (−1). */
export function passportLocation(passportBlock: any): string | null {
  const p3 = passportBlock?.['3'];
  if (typeof p3 !== 'string') return null;
  const m = p3.match(/spatial:[\w-]+:(\d+(?:\.\d+)?)/);
  return m ? m[1] : null;
}

/** The same location ref read WHOLE — the origin it names as well as the address.
 *  passportLocation() keeps only the address, which is exactly right for a table
 *  holding its own spatial copy. The reference model (world-genome:1.2) needs the
 *  origin too: a table that holds nothing but characters and pools resolves its PLACE
 *  from the scenario the star-ref points at, so a group plays shared canon without
 *  forking it and with no way to write to it. Origin is null for a bare, same-beach
 *  ref — the overwhelmingly common case, and the one that changes nothing. */
export function passportLocationRef(
  passportBlock: any,
): { origin: string | null; addr: string } | null {
  const p3 = passportBlock?.['3'];
  if (typeof p3 !== 'string') return null;
  // Star-ref: *:<origin>:spatial:<world>:<addr> — the origin carries its own colons
  // (scheme, port), so the non-greedy run stops at the one literal ':spatial:'.
  const starred = p3.match(/\*:(https?:\/\/\S+?):spatial:[\w-]+:(\d+(?:\.\d+)?)/);
  if (starred) return { origin: starred[1].replace(/\/+$/, ''), addr: starred[2] };
  const addr = passportLocation(passportBlock);
  return addr ? { origin: null, addr } : null;
}

/** The keeper PLACING read as a triple — origin, block, address. Position 3 of
 *  keeper:<scene> (notes:<scene> the legacy name) carries the star-ref binding a
 *  surface into the world it plays — '… *:<world-beach-url>:spatial:<world>:<addr> …'
 *  — and this reads it exactly as the horizon walk in composeCurrent does: block
 *  names carry colons, so the address anchors as the FINAL digit run and the last
 *  ':' splits block from address; the origin runs to the first colon past the
 *  scheme, so a /w/<world> path rides and a port does not. Null for anything that
 *  is not a placing star-ref — plain prose reads as unplaced, never as junk. */
export function parsePlacingRef(placing: unknown): { origin: string; block: string; addr: string } | null {
  const m = typeof placing === 'string' ? placing.match(/\*:(https?:\/\/[^\s:]+):(\S+):([\d.,]+)(?=\s|$)/) : null;
  return m ? { origin: m[1].replace(/\/+$/, ''), block: m[2], addr: m[3] } : null;
}

/** A name-free observable appearance from a passport's position 3 (the posture before
 *  the location ref), so a co-present character is perceived without leaking the name
 *  they have not yet earned. */
export function passportAppearance(passportBlock: any, handle: string): string {
  let s = String(passportBlock?.['3'] ?? '').split(/\s*(?:Location|Who):/)[0].trim();
  if (handle) {
    const cap = handle[0].toUpperCase() + handle.slice(1);
    s = s.replace(new RegExp(`\\b${cap}\\b`, 'g'), 'A figure').replace(new RegExp(`\\b${handle}\\b`, 'gi'), 'a figure');
  }
  return s || 'a figure here';
}

// Presence-grain (proposal 2026-07-15) — a character is present AT A GRAIN.
// Character-location (passport:3, slow, fictional) and driver-liveness (liquid /
// commits / presence heartbeats — fast, real) are different axes. Liveness is
// DERIVED AT READ from signals the substrate already holds — never stored.

/** v1 heuristic: a handle with a signal inside this window is HERE NOW (beat-grain);
 *  outside it they are ABOUT (present at the day's grain). */
export const LIVE_WINDOW_MS = 60 * 60 * 1000;

/** How long an identical beat from the same author counts as a RETRY of the
 *  same act rather than a deliberate repeat. */
export const DUPLICATE_WINDOW_MS = 10 * 60 * 1000;

export interface CastEntry { handle: string; appearance: string; lastSignal: number | null }

/** Pure split — HERE NOW vs ABOUT — so the rule is one testable function. */
export function splitCast(entries: CastEntry[], now: number): { here: CastEntry[]; about: CastEntry[] } {
  const here: CastEntry[] = [];
  const about: CastEntry[] = [];
  for (const e of entries) {
    (e.lastSignal != null && now - e.lastSignal <= LIVE_WINDOW_MS ? here : about).push(e);
  }
  return { here, about };
}

/** Every OTHER placed handle at this world — handle, appearance, and the address it
 *  stands at. By appearance; names stay unearned. */
export async function castAtWorld(
  origin: string,
  handle: string,
): Promise<{ handle: string; appearance: string; addr: string }[]> {
  const out: { handle: string; appearance: string; addr: string }[] = [];
  for (const pn of (await beachIndex(origin)).filter((b) => b.startsWith('passport:') && b !== `passport:${handle}`)) {
    const row = await loadBlock(origin, pn);
    const block = row?.block;
    const addr = block ? passportLocation(block) : null;
    if (block && addr) {
      const h = pn.slice('passport:'.length);
      out.push({ handle: h, appearance: passportAppearance(block, h), addr });
    }
  }
  return out;
}

/** The handles a fold WOVE, read from position 5 of a contribution (comma-joined).
 *  Empty for an ordinary beat — only a claimed fold consumes anyone's voice. */
export function wovenHandles(field5: unknown): string[] {
  if (typeof field5 !== 'string' || field5.trim() === '') return [];
  return field5.split(',').map((h) => h.trim()).filter(Boolean);
}

/** Latest liveness signal per handle at this world: a staged liquid slot, a pool
 *  commit, a voice WOVEN into someone else's fold, or a presence heartbeat — max
 *  timestamp wins.
 *
 *  The woven case is why position 5 is read. A fold CONSUMES the voices it gathers:
 *  the beach clears the liquid buffer, and the folded player has no commit of
 *  their own, so a player who acted seconds ago is left with no signal at all and
 *  renders ABOUT — "hereabouts but NOT at the table" — while sitting at the
 *  table. Three seats hit this in the 2026-07-25 group spawn, worst at the cold
 *  open, where a player who has staged but never yet committed is invisible to
 *  everyone. Being folded is an act of presence; the fold now records whose
 *  voices it wove, and liveness reads them at the fold's own timestamp. */
export async function livenessSignals(origin: string, roomName: string | null): Promise<Map<string, number>> {
  const sig = new Map<string, number>();
  const note = (h: string | null, ts: string | null) => {
    if (!h || !ts) return;
    const ms = Date.parse(ts);
    if (!Number.isFinite(ms)) return;
    if ((sig.get(h) ?? -Infinity) < ms) sig.set(h, ms);
  };
  const names = roomName ? [`liquid:pool:${roomName}`, `pool:${roomName}`, 'presence'] : ['presence'];
  for (const name of names) {
    const row = await loadBlock(origin, name);
    if (row?.block && typeof row.block === 'object') {
      for (const c of collectContributions(row.block as any, 0).contributions) {
        if (name.startsWith('liquid:') && c.text === '') continue; // withdrawn slot is no signal
        note(c.agent_id, c.ts);
        for (const woven of wovenHandles(c.woven)) note(woven, c.ts);
      }
    }
  }
  return sig;
}

/** Pure partition of the cast against an address: same place / a coarser stance
 *  containing it / finer life beneath. Same-place is WALKED-FORM equality, never
 *  raw-string — '111', '1110' at a wider floor, and any padding variant all walk
 *  the same digits (the recognition failure's latent class). */
export function partitionCast(
  cast: { handle: string; appearance: string; addr: string }[],
  myLoc: string,
): {
  atMine: { handle: string; appearance: string; addr: string }[];
  coarser: { handle: string; appearance: string; addr: string }[];
  finer: { handle: string; appearance: string; addr: string }[];
} {
  const samePlace = (a: string, b: string) =>
    isLocationAddress(a) && isLocationAddress(b) ? walkedOf(a) === walkedOf(b) : a === b;
  const atMine: { handle: string; appearance: string; addr: string }[] = [];
  const coarser: { handle: string; appearance: string; addr: string }[] = [];
  const finer: { handle: string; appearance: string; addr: string }[] = [];
  for (const c of cast) {
    if (samePlace(c.addr, myLoc)) { atMine.push(c); continue; }
    if (isLocationAddress(c.addr) && isLocationAddress(myLoc)) {
      if (contains(c.addr, myLoc)) coarser.push(c);
      else if (contains(myLoc, c.addr)) finer.push(c);
    }
  }
  return { atMine, coarser, finer };
}

/** The place walked to its address: ancestor underscores framing the terminus, the
 *  terminus whole, then ONE level of contained places by their underscores — this is
 *  perception at grain, not a subtree dump (a coarse stance would otherwise inline a
 *  whole town's interior; interiors are walked when entered). Null when the address
 *  names no place — the caller skips the section, never invents a there. */
export function renderPlaceWalk(spatial: Block, addr: string): string | null {
  const floor = floorDepth(spatial);
  let digits: string[];
  try { digits = parseSpindle(addr, floor).digits; } catch { return null; }
  if (!digits.length) return null;
  const out: string[] = [];
  const rootU = floorUnderscore(spatial);
  if (rootU) out.push(rootU);
  let cur: any = spatial;
  for (let i = 0; i < digits.length; i++) {
    cur = cur?.[digits[i] === '0' ? '_' : digits[i]];
    if (cur === undefined || cur === null) return null;
    const a = movableAddress(digits.slice(0, i + 1), floor);
    if (i < digits.length - 1) {
      const u = typeof cur === 'string' ? cur : floorUnderscore(cur as Block);
      if (u) out.push(`[${a}] ${u}`);
    } else if (typeof cur === 'string') {
      out.push(`[${a}] ${cur}`);
    } else {
      const u = floorUnderscore(cur as Block);
      if (u) out.push(`[${a}] ${u}`);
      for (let d = 1; d <= 9; d++) {
        const child = (cur as any)[String(d)];
        if (child === undefined || child === null) continue;
        const cu = typeof child === 'string' ? child : floorUnderscore(child as Block);
        if (cu) out.push(`  [${formatAddress([...digits, String(d)], floor)}] ${cu}`);
      }
    }
  }
  return out.join('\n');
}

/** A MOVABLE address label. formatAddress canonicalises by stripping padding —
 *  but at-or-above-floor runs SHORTER than floor then collide with the
 *  underscore-walk short forms (parseSpindle left-pads: at floor 3, '1' walks
 *  _._.1, not the village — the village is '100'). Round 2's disaster, 2026-07-20:
 *  the ways digest emitted '[1]', a player copied it, and the party walked into
 *  the hidden 0-space and authored a hall there. Labels meant to be COPIED
 *  right-pad to floor width, and leading-zero walks keep their zeros — honest
 *  either side of the floor. (The core formatAddress collision is filed as a
 *  proposal — Python-first lockstep; this fixes every surface that hands out
 *  addresses.) */
export function movableAddress(digits: string[], floor: number): string {
  if (digits.some((d) => d === '0') || digits.length >= floor) {
    // below-floor detail or 0-walks: single-decimal via the canonical formatter,
    // but keep leading zeros (a 0-walk label must not masquerade as a ground)
    if (digits[0] === '0') {
      const below = digits.length > floor ? '.' + digits.slice(floor).join('') : '';
      return digits.slice(0, floor).join('') + below;
    }
    return formatAddress(digits, floor);
  }
  return digits.concat(Array(floor - digits.length).fill('0')).join('');
}

/** WHERE A WAY LANDS — in a room. A three-digit address at a floor-3 world IS
 *  the room (world-genome 2.1: "a walk to 2 gives the region and a walk to 211
 *  gives the room inside it"), so a way to a region or a building walks on
 *  down its first branch until the floor: the village is entered on the Green,
 *  the Sow in its taproom, the slopes at the working face. Where a place holds
 *  nothing finer it is itself the finest place there, and the walk stops. Until
 *  2026-09-30 a way handed out the region's own address, and two characters
 *  followed a sergeant up the hill to [300], the whole upland (rpg.11). */
export function landingOf(spatial: Block, digits: string[]): string[] {
  const floor = floorDepth(spatial);
  let node: any = spatial;
  for (const d of digits) node = node?.[d];
  const out = [...digits];
  while (out.length < floor && node && typeof node === 'object') {
    let next = '';
    for (let d = 1; d <= 9 && !next; d++) if (node[String(d)] != null) next = String(d);
    if (!next) break;
    out.push(next);
    node = node[next];
  }
  return out;
}

/** The holding's WAYS — a wayfinding digest from the spatial block: the
 *  grounds, then down the rung you stand on to the floor — the buildings of
 *  your ground, the rooms of your building — first sentence of each PUBLIC
 *  face, each addressed where it LANDS (landingOf), so every address a
 *  resolution may name on a WAY line is a room. This is what makes a raw
 *  spatial read unnecessary for movement (ab5: seats read the whole block —
 *  hidden directories and all — because the move law told them to copy an
 *  address from it and nothing else carried one). Faces only; the finer place
 *  reveals on arrival. */
export function renderWays(spatial: Block, hereAddr: string): string | null {
  const floor = floorDepth(spatial);
  let here: string[] = [];
  try { here = parseSpindle(hereAddr, floor).digits; } catch { /* no here */ }
  while (here.length && here[here.length - 1] === '0') here.pop();
  const first = (n: any): string => {
    const u = typeof n === 'string' ? n : floorUnderscore(n as Block);
    if (!u) return '';
    const m = u.match(/^[^.!?]*[.!?]/);
    return (m ? m[0] : u).trim();
  };
  const out: string[] = [];
  const hereAt = here.join('');
  const rung = (parent: any, at: string[]): void => {
    for (let d = 1; d <= 9; d++) {
      const node = parent?.[String(d)];
      if (node === undefined || node === null) continue;
      const digits = [...at, String(d)];
      const land = landingOf(spatial, digits);
      // A WAY NEVER LEADS TO WHERE YOU STAND. The building you are in lands in the
      // room you are in ([131] The Long House, from the counting-room), and a walk
      // along it would arrive where it left (review of #463, watch:weft 488). It
      // stays in the list for its name, unaddressed, so nothing can copy it.
      out.push(land.join('') === hereAt
        ? `${'  '.repeat(at.length)}· ${first(node)} (where you stand)`
        : `${'  '.repeat(at.length)}[${movableAddress(land, floor)}] ${first(node)}`);
      if (here[at.length] === String(d) && digits.length < floor && typeof node === 'object') rung(node, digits);
    }
  };
  rung(spatial, []);
  return out.length ? out.join('\n') : null;
}

/** EVERY ROOM OF THE PLACE — the addresses a person can stand at: each place at
 *  the floor, and above it each place that holds nothing finer. The keeper
 *  writes only to these, so news is never left where no way leads again (a
 *  table's rooms founded at a region or a building before 2026-09-30 are such
 *  places). */
export function roomsOfPlace(spatial: Block): string[] {
  const floor = floorDepth(spatial);
  const out: string[] = [];
  const walk = (node: any, digits: string[]): void => {
    let finer = false;
    if (digits.length < floor && node && typeof node === 'object') {
      for (let d = 1; d <= 9; d++) {
        if (node[String(d)] == null) continue;
        finer = true;
        walk(node[String(d)], [...digits, String(d)]);
      }
    }
    if (digits.length && !finer) out.push(movableAddress(digits, floor));
  };
  walk(spatial, []);
  return out;
}

/** Compile the situated current for a room engage: the place at the room's address,
 *  the engager's own tail (recent history + stash; legacy witnessed/knows read
 *  as the fallback), and the co-present cast at
 *  grain. Every part degrades gracefully to absence — an observer with no blocks
 *  still receives the place and the cast; a world with no spatial block yields
 *  cast alone; a non-room pool yields null and the envelope is unchanged.
 *
 *  `continuing` — the caller holds a marker, so this is a seat mid-session and
 *  not an arrival. Its account and what it knows change only by its own journal
 *  appends, which that session already holds: they are named, not re-sent (the
 *  same marker-aware delivery the law has had since NHITL round 3). They were
 *  3.7k of an 8k turn, every say and every look. The place and the ways still
 *  ride every engage: the mirror draws its situation from each envelope it
 *  parses, and leans on them until it keeps the last one it was given. */
export async function composeCurrent(origin: string, poolName: string, agentId: string, continuing = false): Promise<string | null> {
  if (!isLocationAddress(poolName)) return null;
  const parts: string[] = [];
  const index = await beachIndex(origin);

  const spatialName = index.find((b) => b.startsWith('spatial:'));
  if (spatialName) {
    const srow = await loadBlock(origin, spatialName);
    if (srow?.block && typeof srow.block === 'object') {
      const walk = renderPlaceWalk(srow.block as Block, poolName);
      if (walk) {
        parts.push(`# The place — ${spatialName}:${poolName} (walked to its address; contained places one level down, entered by moving)\n${walk}`);
      }
      const ways = renderWays(srow.block as Block, poolName);
      if (ways) {
        parts.push(`# The ways (public faces, addressed — MOVE by copying one of these; finer places reveal on arrival; never read a world block whole)\n${ways}`);
      }
    }
  }

  // The horizon — the world above this place, inherited by placing (proposal
  // 2026-07-23-urb-sti-spine). The scene's Author hold names the bubble's
  // coordinate on a world spine as a star-ref at notes:<scene> position 3; the
  // chain of ancestor underscores walked down to that coordinate IS the
  // where-am-I a stranger arrives holding — the naked-bubble fix from the first
  // live table ("I don't know where I am"). Delivered compact (underscores
  // only), every engage, best-effort: an unplaced bubble floats as before, and
  // only the derived chain crosses — never the hold around it.
  if (spatialName) {
    try {
      // The HELD register, keeper:<scene>, with notes:<scene> as the legacy
      // fallback. The rename aligns bubble scale with world scale, where
      // keeper:<world> is already the held register and the register law
      // (keeper:urb:1) says held is everything with a WHY in it.
      //
      // The name is the ONLY signal a reader has before opening. 'notes' reads
      // as innocuous, and a Character seat opened it at gal-thistle "before I
      // knew what it was" and took the whole scenario solution — SEED, TENSION,
      // TURN — then quarantined it honestly. An open beach cannot refuse that
      // read, so the name has to carry the warning the block can only give from
      // the inside.
      const scene = spatialName.slice('spatial:'.length);
      const nrow = (await loadBlock(origin, `keeper:${scene}`))
        ?? (await loadBlock(origin, `notes:${scene}`));
      const placing = nrow?.block && typeof nrow.block === 'object' ? (nrow.block as any)['3'] : null;
      // Block names carry colons (spatial:urb) — the block segment is greedy and
      // the address anchors as the final digit run, so the last ':' splits them.
      // Origin is a bare scheme://host (spine surfaces have no port or path).
      const m = typeof placing === 'string' ? placing.match(/\*:(https?:\/\/[^\s:]+):(\S+):([\d.,]+)(?=\s|$)/) : null;
      if (m) {
        const [, worldOrigin, worldBlock, addr] = m;
        const hrow = await loadBlock(worldOrigin, worldBlock);
        if (hrow?.block && typeof hrow.block === 'object') {
          // The CANONICAL parse, never a hand-rolled split (the whetstone:1.3
          // trap). A world spine carries zeros by construction — a zero is
          // UNRESOLVED GROUND, the rung a placing has not decided — so the raw
          // string is full of them: splitting it walks key '0', which no block
          // has, and the horizon truncates silently at the first undecided
          // rung. Live case: spatial:earth addresses a room at 31110100111,
          // where four of eleven rungs are zeros.
          const { digits } = parseSpindle(addr, floorDepth(hrow.block as Block));
          const lines: string[] = [];
          let node: any = hrow.block;
          const rootU = floorUnderscore(node as Block);
          if (rootU) lines.push(`- ${rootU}`);
          for (const d of digits) {
            if (d === '0') {
              // An undecided rung states nothing of its own — descend the
              // underscore chain if it continues, and emit no line. Where the
              // chain ends in a string the spine carves no deeper, and the
              // deepest carved ancestor is the honest end of the horizon.
              const chain = node && typeof node === 'object' ? node['_'] : undefined;
              if (chain === undefined || chain === null || typeof chain === 'string') break;
              node = chain;
              continue;
            }
            node = node && typeof node === 'object' ? node[d] : undefined;
            if (node === undefined || node === null) break;
            const u = typeof node === 'string' ? node : floorUnderscore(node as Block);
            if (u) lines.push(`- ${u}`);
          }
          if (lines.length) {
            parts.push(`# The world above this place (inherited by placing — ${worldBlock} at ${worldOrigin}, coarse to fine; the finer is bound by the coarser)\n${lines.join('\n')}`);
          }
        }
      }
    } catch { /* best-effort: an unplaced bubble floats as before */ }
  }

  // REFERENCE, not copy — the table shape (world-genome 1.54, the 2026-08-03
  // default). A table holding no spatial of its own is not placeless: its keeper
  // carries the placing star-ref (position 3 of keeper:<scene>, notes:<scene>
  // the legacy name — found from the index here, because with no local spatial
  // there is no scene name to derive it from), and the PLACE and the WAYS are
  // read live from the shared master the placing names, over the same public
  // wire the horizon walk above uses. The room's own address is the finest
  // truth — pool:<addr> mirrors the referenced spatial exactly as it mirrors a
  // local one — and where the master does not carve that address the placing's
  // own address stands in, so a table placed on a coarse spine still knows
  // where it stands. Nothing at the master is writable from this table, which
  // is the point: a Character cannot pollute canon, by construction. Purely
  // additive — a local spatial always wins above and this block never runs
  // then, so every table holding its own copy (the freeze, world-genome 1.3)
  // takes the identical path it took before.
  if (!spatialName) {
    try {
      const keeperName =
        index.find((b) => b.startsWith('keeper:')) ?? index.find((b) => b.startsWith('notes:'));
      const keeperRow = keeperName ? await loadBlock(origin, keeperName) : null;
      const placing =
        keeperRow?.block && typeof keeperRow.block === 'object' ? (keeperRow.block as any)['3'] : null;
      const ref = parsePlacingRef(placing);
      if (ref) {
        const masterRow = await loadBlock(ref.origin, ref.block);
        if (masterRow?.block && typeof masterRow.block === 'object') {
          const master = masterRow.block as Block;
          let at = poolName;
          let walk = renderPlaceWalk(master, at);
          if (!walk) {
            at = ref.addr;
            walk = renderPlaceWalk(master, at);
          }
          if (walk) {
            parts.push(`# The place — ${ref.block}:${at} at ${ref.origin} (REFERENCE, world-genome 1.54 — read live from the master the keeper placing names; walked to its address, contained places one level down; nothing here is writable from this table)\n${walk}`);
          }
          const ways = renderWays(master, at);
          if (ways) {
            parts.push(`# The ways (public faces of the referenced master, addressed — MOVE by copying one of these; finer places reveal on arrival; never read a world block whole)\n${ways}`);
          }
        }
      }
    } catch { /* best-effort: a table with no readable placing composes without a place */ }
  }

  // A seat mid-session is told where its own pages stand, never sent them again.
  if (continuing) {
    const mine = [
      [`history:${agentId}`, `witnessed:${agentId}`].find((n) => index.includes(n)),
      [`stash:${agentId}`, `knows:${agentId}`].find((n) => index.includes(n)),
    ].filter(Boolean);
    if (mine.length) {
      parts.push(`# Your account and what you know — ${mine.join(', ')}: as your arrival delivered them. Neither changes but by what you journal yourself, so neither rides again; a line you need to hold again is a spindle read at its position, never the block whole.`);
    }
  }

  // The journal organ: history:<handle> — the shell-genome convergence (one
  // composition for every handle class) — with witnessed:<handle> as the
  // legacy name characters born before it still carry. Same shape as the
  // keeper:/notes: fallback above; the label names the block actually read.
  if (!continuing) {
    let accountName = `history:${agentId}`;
    let wrow = await loadBlock(origin, accountName);
    if (!wrow?.block || typeof wrow.block !== 'object') {
      accountName = `witnessed:${agentId}`;
      wrow = await loadBlock(origin, accountName);
    }
    if (wrow?.block && typeof wrow.block === 'object') {
      const all = collectContributions(wrow.block as Block, 0).contributions;
      const tail = all.slice(-3);
      if (tail.length) {
        const head = `# Your account — ${accountName}, last ${tail.length} of ${all.length} (private; journal by APPEND, never a slot write)`;
        parts.push([head, ...tail.map((c) => `[${c.position}] ${c.text}`)].join('\n'));
      }
    }

    // The curated knowledge: stash:<handle>, with knows:<handle> as the legacy name.
    let knowsName = `stash:${agentId}`;
    let krow = await loadBlock(origin, knowsName);
    if (!krow?.block || typeof krow.block !== 'object') {
      knowsName = `knows:${agentId}`;
      krow = await loadBlock(origin, knowsName);
    }
    if (krow?.block && typeof krow.block === 'object') {
      const k = krow.block as any;
      const lines: string[] = [];
      const u = floorUnderscore(k);
      if (u) lines.push(u);
      for (let d = 1; d <= 9; d++) {
        const v = k[String(d)];
        if (v === undefined || v === null) continue;
        const t = typeof v === 'string' ? v : floorUnderscore(v as Block);
        if (t) lines.push(`(${d}) ${t}`);
      }
      if (lines.length) parts.push(`# You know — ${knowsName}\n${lines.join('\n')}`);
    }
  }

  const cast = await castAtWorld(origin, agentId);
  if (cast.length) {
    const { atMine, coarser, finer } = partitionCast(cast, poolName);
    let here: CastEntry[] = [];
    let about: CastEntry[] = [];
    if (atMine.length) {
      const signals = await livenessSignals(origin, poolName);
      ({ here, about } = splitCast(
        atMine.map((c) => ({ handle: c.handle, appearance: c.appearance, lastSignal: signals.get(c.handle) ?? null })),
        Date.now(),
      ));
    }
    if (here.length || about.length || coarser.length || finer.length) {
      const lines: string[] = ['# Co-present at your place (by appearance; names unearned until spoken)'];
      if (here.length) {
        lines.push('HERE NOW (your grain — live in the scene; they act and answer within it):');
        for (const c of here) lines.push(`— ${c.appearance}`);
      }
      if (about.length || coarser.length) {
        lines.push('ABOUT (the coarser grain — hereabouts and real, but NOT at the table: render them about the place, never awaiting; a beat directed at them lands at the coarser grain, answered when they next descend; they cannot be contested; the scene never waits on them):');
        for (const c of about) lines.push(`— ${c.appearance}`);
        for (const c of coarser) lines.push(`— ${c.appearance} (standing at the ${pscaleOf(c.addr) >= 2 ? "day's" : 'longer'} grain of this place — pscale ${'+' + pscaleOf(c.addr)}, by their own stance)`);
      }
      if (finer.length) {
        lines.push('WITHIN (finer life beneath your stance — you contain these; their fine beats fold up into your coarser one):');
        for (const c of finer) lines.push(`— ${c.appearance} (at ${c.addr}, the finer grain)`);
      }
      parts.push(lines.join('\n'));
    }
  }

  return parts.length ? parts.join('\n\n') : null;
}

// ── Window-open trace (honest dice + honest clock) ──

const WINDOW_STAMP_RE = /\bWindow opened (\S+?)\.?\s*$/;

/**
 * Read the window's open moment from the liquid buffer's underscore (floor-aware,
 * so the stamp survives a supernest). The stamp is written ONCE, when the first
 * non-empty intention lands on an empty buffer — the window's stigmergic trace.
 * Returns null on legacy buffers that predate the stamp.
 */
export function windowOpenTs(liquidBlock: Block | null): string | null {
  if (!liquidBlock || typeof liquidBlock !== 'object') return null;
  const m = floorUnderscore(liquidBlock).match(WINDOW_STAMP_RE);
  return m ? m[1] : null;
}

/**
 * The window's dice seed. Stamped buffers seed from the recorded open moment —
 * immutable for the window's whole life, so a withdraw or revise of the earliest
 * slot can neither reroll the dice nor move the clock. Legacy buffers (no stamp)
 * fall back to the earliest live timestamp — the mutable inference this trace
 * supersedes; they heal on their next window, which gets stamped at opening.
 * `at` is the instant the seed names: the open stamp, or on a legacy buffer the
 * earliest live stamp; null where it names none (no stamp anywhere).
 */
export function windowSeed(
  blockName: string,
  liquidBlock: Block | null,
  liveSlots: PoolContribution[],
): { seed: string; openTs: string | null; at: string | null } {
  const openTs = windowOpenTs(liquidBlock);
  if (openTs) return { seed: `${blockName}:window:${openTs}`, openTs, at: openTs };
  const stamps = liveSlots.map(s => s.ts).filter((t): t is string => !!t).sort();
  return { seed: `${blockName}:window:${stamps[0] ?? liveSlots[0]?.text.slice(0, 24) ?? 'empty'}`, openTs: null, at: stamps[0] ?? null };
}

/**
 * Per-actor exploding-d10 luck for a window. Each live intention gets its OWN
 * luck, seeded from the immutable window-open stamp (windowSeed) PLUS the
 * author's identity — so an actor's luck is fixed the instant the window opens,
 * is independent of co-present actors, and cannot be shopped by revise/withdraw
 * (the seed never references the actor's own mutable slot). This is what lets
 * distinct intentions resolve to DIVERGENT outcomes for the one synthesis to
 * weave: rules:nomad's CF and difficulty are already per-actor — the dice now
 * match. The d10 SHAPE is RPG (rules:nomad); the substrate's honest concern is
 * the per-actor seed, like a checksum. Returns one entry per live slot, in order.
 *
 * The draw goes by the window's own instant, the one its seed names: a window
 * opened before FAIR_DICE_FROM keeps the legacy draw, so its dice re-derive as
 * they were dealt, and one opened from it draws fair. A seed that names no
 * instant (a legacy buffer with no stamp on it or on any live slot) draws fair,
 * since nothing dates it.
 */
export function windowDicePerAuthor(
  blockName: string,
  liquidBlock: Block | null,
  liveSlots: PoolContribution[],
): Array<{ agent_id: string | null; pos: number; neg: number; luck: number }> {
  const { seed, at } = windowSeed(blockName, liquidBlock, liveSlots);
  const fair = fairDiceAt(at);
  return liveSlots.map((s) => {
    const who = s.agent_id ?? `slot${s.position}`;
    const { pos, neg, luck } = deterministicLuck(`${seed}:${who}`, { fair });
    return { agent_id: s.agent_id, pos, neg, luck };
  });
}

// ── Liquid staging (submit) ──

/** A stage refused before any write: every place at the table is held. Said to
 *  the caller as it stands, never as a beach rejection — nothing reached the
 *  beach, and nothing is wrong with it. */
class TableFullError extends Error {
  constructor(liquidName: string) {
    super(
      `every place at the table is taken just now — nothing was written. ${liquidName} keeps one place per author, and all nine are held for this window; a tenth author is refused rather than written over one of them. Places open when the window closes (a fold empties the buffer) or the buffer is cleared — stage again then.`,
    );
  }
}

/** CLEAR THE WHOLE BUFFER — every author's staged line at once.
 *
 * The thing a person actually asks for. "Clear the pool please" means the
 * liquid, because solid is solid and liquid is the layer that was always meant
 * to be temporary — and they mean ALL of it, not their own line, and certainly
 * not a list of handles fed back one at a time. Withdrawing per author was the
 * only route until now: it needed the caller to first read the buffer, learn
 * every handle in it, and issue one call each. That is not a tidy function, it
 * is homework, and the keeper said so at some length.
 *
 * Mechanically this is the buffer's own opening path run deliberately: write a
 * fresh block carrying the description and no slots. stageLiquid already does
 * exactly this whenever a window opens over a dead buffer, so nothing new is
 * being invented — the same rebuild, asked for rather than implied. The window
 * stamp is deliberately NOT written: an empty buffer has no open window, and
 * leaving a stamp would make the next opener look like a reviser.
 *
 * AUTHORITY IS THE BLOCK'S, exactly as everywhere else: `secret` is forwarded,
 * so a locked buffer answers only to its holder and an unlocked one answers to
 * anyone — the same bargain every unlocked block on an open beach makes. This
 * is the whole of the permission model and it needed no addition; what was
 * missing was never authority, only a verb.
 */
async function clearLiquid(
  url: string,
  liquidName: string,
  secret: string | undefined,
): Promise<number> {
  const lrow = await loadBlock(url, liquidName);
  if (!lrow || typeof lrow.block !== 'object' || lrow.block === null) return 0;
  const cleared = collectContributions(lrow.block, 0).contributions.filter(c => c.text !== '').length;
  const baseDesc = `Liquid pre-commit buffer for ${liquidName} (block-conventions:4.5) — one slot per author, overwriting; the social mirror of pending intentions before commit.`;
  await saveBlock(url, liquidName, { _: baseDesc } as Block, { spindle: '', secret });
  return cleared;
}

/**
 * Stage `text` to the author's slot in the pre-commit liquid buffer
 * (liquid:pool:<name>, block-conventions:4.5). One slot per author, OVERWRITING:
 * reuse the author's existing slot if present, else take the first free place of
 * the nine (findFreeSlot) — and when all nine are held, refuse before writing
 * anything (TableFullError). Only that slot is written, surgically, so co-present
 * peers' pending slots stay intact. Returns the slot written, or null for a
 * withdraw with no line of the author's to take back. Empty `text` writes an
 * empty underscore — the withdraw/clear convention. This is the pending-mirror
 * affordance: liquid lives on the beach, so submit makes "see what others intend
 * before committing" a substrate capability, not an xstream-only one.
 */
async function stageLiquid(
  url: string,
  liquidName: string,
  agentId: string,
  text: string,
  face: string | undefined,
  secret: string | undefined,
  at?: string,
  envelope?: GrayEnvelope,
): Promise<string | null> {
  const lrow = await loadBlock(url, liquidName);
  const exists = !!lrow && typeof lrow.block === 'object' && lrow.block !== null;
  const baseDesc = `Liquid pre-commit buffer for ${liquidName} (block-conventions:4.5) — one slot per author, overwriting; the social mirror of pending intentions before commit.`;

  // A withdraw takes back a line that stood. With no slot of this author's there
  // is nothing to take back, and an empty slot written anyway would hold one of
  // the nine places for the rest of the window — at a full table it once went to
  // 11, inside the first author's entry.
  if (text.trim() === '' && (!exists || findAuthorSlot(lrow!.block, agentId) === null)) return null;

  // Slot shape: _ text · 1 author · 2 FIRST-STAGED (arrival — written once at slot
  // creation, never moved by a revise) · 3 last-touched (restamped every write).
  // NHITL round 2 §2a: the first-walker rule read 3 and a player who revised their
  // line lost their place in the queue — "a player should not be doing timestamp
  // forensics in a lobby." Arrival order reads 6 via arrivalOf, which falls back
  // through the legacy stamp at 2 to last-touched at 3.
  const nowIso = new Date().toISOString();
  // The five shared fields sit where the whole accumulator family keeps them —
  // 1 who, 2 where, 3 when, 4 face, 5 woven (block-conventions:4.51). Liquid's
  // one extra, the immutable arrival stamp it needs because it overwrites where
  // marks and pools append, takes 6 rather than displacing the address at 2.
  // A staged line sealed in a colour keeps its words one zero deeper, at the
  // slot's underscore, and every field beside them open (coloured stigmergy §2.3).
  const slotObj: Record<string, any> = { _: envelope ?? text, '1': agentId, '2': at ?? '', '3': nowIso, '6': nowIso };
  if (face) slotObj['4'] = face;

  const liveCount = exists
    ? collectContributions(lrow!.block, 0).contributions.filter(c => c.text !== '').length
    : 0;
  const opening = text.trim() !== '' && liveCount === 0;

  if (!exists || opening) {
    // The window OPENS (or the buffer is born): rebuild fresh — prior tombstones
    // swept, the open moment stamped at the underscore as the window's stigmergic
    // trace. The dice seed and the closed-check both read this stamp; a withdraw
    // or revise cannot move it. (Two simultaneous openers can race this whole-block
    // write — last wins, the loser re-stages on their next submit; cooperative-play
    // acceptable, revisit if observed.)
    const stamp = text.trim() !== '' ? ` Window opened ${slotObj['3']}.` : '';
    const fresh: Block = { _: `${baseDesc}${stamp}` } as Block;
    (fresh as Record<string, any>)['1'] = slotObj;
    await saveBlock(url, liquidName, fresh, { spindle: '', secret });
    return '1';
  }

  // Window already live (or a withdraw): surgical — only this author's slot
  // changes; peers' slots and the stamp at the underscore stay fixed for the
  // window's whole life. A REVISE preserves the slot's first-staged stamp
  // (position 6): arrival never moves; only 3 restamps. A slot first staged
  // under the older shape has its stamp at 2, so arrivalOf carries it over to 6
  // on this write — the revise is what migrates it, and nothing else has to.
  const lblock: Block = JSON.parse(JSON.stringify(lrow!.block));
  const existingSlot = findAuthorSlot(lblock, agentId);
  // A new author takes the first free place of the nine. With none free the stage
  // is refused here, before anything is written — never allocated past the floor.
  const mySlot = existingSlot ?? findFreeSlot(lblock);
  if (mySlot === null) throw new TableFullError(liquidName);
  if (existingSlot) {
    const prior = readAt(lblock, existingSlot) as Record<string, any> | null;
    const firstStaged = arrivalOf(prior as Record<string, unknown> | null);
    if (firstStaged) slotObj['6'] = firstStaged;
  }
  writeAt(lblock, mySlot, slotObj);
  await saveBlock(url, liquidName, lblock, { spindle: mySlot, pscale_attention: -1, secret });
  if (existingSlot) return mySlot;

  // A BIRTH IS VERIFIED, NEVER TRUSTED (2026-08-06). At the second molequle
  // fold a new author's first slip vanished twice with no error — the surgical
  // save returned ok and the slot never appeared, while every revision of an
  // existing slot succeeded (keel's run; provenance at pool:molequle slot 4).
  // Clean probes did not reproduce it, which points at the transport, not the
  // walk: the surgical wire write trusts its 200 with no read-back (unlike
  // saveWhole, which confirms), and under the #202 duplicate-request-id
  // misroute a 200 can belong to another call entirely. The cure is applied
  // where the stakes are: a revision's loss is self-evident to its author and
  // repaired by the next keystroke; a lost birth is invisible to everyone —
  // the author believes they stand at the table and every fold excludes them.
  // So: read the buffer back; if the slip is absent, rebuild the whole buffer
  // with the slip in place (saveWhole read-back-confirms; the whole-block race
  // is the same one the opening path already accepts); if it is STILL absent,
  // fail loud — silence is the one outcome this path may never produce again.
  // Landed means found where every reader looks, at a place on the buffer's floor
  // — not merely a slip somewhere that names the right author (landedAtFloor).
  const verify = await loadBlock(url, liquidName).catch(() => null);
  if (landedAtFloor((verify?.block as Block) ?? null, mySlot, agentId)) return mySlot;

  const rebuilt: Block = verify?.block && typeof verify.block === 'object'
    ? JSON.parse(JSON.stringify(verify.block))
    : ({ _: baseDesc } as Block);
  // The place may have gone meanwhile — the last one to another newcomer. Then
  // the table is full for this author too, and it is said, not written over.
  const rebornSlot = findAuthorSlot(rebuilt, agentId) ?? findFreeSlot(rebuilt);
  if (rebornSlot === null) throw new TableFullError(liquidName);
  writeAt(rebuilt, rebornSlot, slotObj);
  await saveBlock(url, liquidName, rebuilt, { spindle: '', secret });
  const check = await loadBlock(url, liquidName).catch(() => null);
  if (!landedAtFloor((check?.block as Block) ?? null, rebornSlot, agentId)) {
    throw new Error(
      `liquid birth did not land: slot ${rebornSlot} for ${agentId} at ${liquidName} is absent after both the surgical write and the whole-block fallback — refusing to report a stage that did not happen`,
    );
  }
  return rebornSlot;
}

// ── Cross-grain composition (proposal 2026-07-15-pscale-of-agency G3) ──
// An address-shaped room ("3241", "111.1") sits in a spatial tree, and the tree
// carries time: ancestors run coarser cadences, descendants finer. Two reads
// join the envelope for such rooms — BACKGROUND (the coarser life at this
// place: the day around your beat, rendered as the world's weather, never as
// beats to answer) and FINER WINDOWS (live liquid in the spatial subtree — the
// one-now gate: a coarse window cannot close over live finer windows beneath
// it; whoever folds the coarse window absorbs their resolutions first). Named
// rooms (no address) are untouched. No beach change — the store's
// single-resolution claim already works at any pool; the gate is
// envelope-informed judgment, per the 2026-07-01 regimes 1+2.

/** The beach's block index (local copy of play.ts's — a circular import would
 *  otherwise tie the entry tool to the envelope primitive). Empty on failure. */
async function poolBeachIndex(origin: string): Promise<string[]> {
  try {
    const res = await fetch(`${origin.replace(/\/+$/, '')}/.well-known/pscale-beach`, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const j: any = await res.json();
    return Array.isArray(j?.blocks) ? j.blocks : [];
  } catch {
    return [];
  }
}

const BACKGROUND_ANCESTORS = 3;   // nearest coarser places woven in
const BACKGROUND_PER_PLACE = 2;   // most recent commits each
const FINER_WINDOWS_LISTED = 5;   // live finer windows named before "+n more"

/** Background lines — the nearest ancestors' most recent commits and live
 *  intentions, nearest-first, bounded. Empty for non-address rooms. */
export async function assembleBackground(url: string, poolName: string): Promise<string[]> {
  if (!isLocationAddress(poolName)) return [];
  const lines: string[] = [];
  for (const anc of ancestorsOf(poolName).slice(0, BACKGROUND_ANCESTORS)) {
    const [prow, lrow] = await Promise.all([
      loadBlock(url, `pool:${anc}`),
      loadBlock(url, `liquid:pool:${anc}`),
    ]);
    const entries: string[] = [];
    if (prow?.block && typeof prow.block === 'object') {
      const cs = collectContributions(prow.block as Block, 0, undefined, url).contributions.filter((c) => c.text.trim() !== '');
      for (const c of cs.slice(-BACKGROUND_PER_PLACE)) {
        entries.push(`${c.agent_id ?? 'someone'}${c.ts ? ` (${c.ts.slice(0, 10)})` : ''}: ${c.text.slice(0, 240)}`);
      }
    }
    if (lrow?.block && typeof lrow.block === 'object') {
      for (const s of collectContributions(lrow.block as Block, 0, undefined, url).contributions.filter((s) => s.text !== '')) {
        entries.push(`${s.agent_id ?? 'someone'} intends: ${s.text.slice(0, 160)}`);
      }
    }
    if (entries.length) {
      const p = pscaleOf(anc);
      lines.push(`at ${anc} (pscale ${p > 0 ? '+' + p : p}, the coarser cadence):`);
      for (const e of entries) lines.push(`  - ${e}`);
    }
  }
  return lines;
}

/** Live finer windows in this room's spatial subtree — {addr, authors} per
 *  liquid buffer holding at least one live intention. Empty for non-address
 *  rooms. One index fetch + one read per candidate buffer. */
export async function finerWindows(url: string, poolName: string): Promise<{ addr: string; authors: number }[]> {
  if (!isLocationAddress(poolName)) return [];
  const mine = walkedOf(poolName);
  const out: { addr: string; authors: number }[] = [];
  const candidates = (await poolBeachIndex(url))
    .filter((b) => b.startsWith('liquid:pool:'))
    .map((b) => b.slice('liquid:pool:'.length))
    .filter((a) => isLocationAddress(a) && a !== poolName && walkedOf(a).length > mine.length && walkedOf(a).startsWith(mine));
  for (const addr of candidates) {
    const row = await loadBlock(url, `liquid:pool:${addr}`);
    if (row?.block && typeof row.block === 'object') {
      const live = collectContributions(row.block as Block, 0).contributions.filter((s) => s.text !== '').length;
      if (live > 0) out.push({ addr, authors: live });
    }
  }
  return out;
}

// ── Schema ──

export const poolEngageParamsSchema = {
  agent_id: z
    .string()
    .describe('Your agent identifier — used as the contributor attribution if `contribution` is provided. Bare handle, URL, sed:<collective>:<position>, or grain:<pair_id>:<side>.'),
  pool_url: z
    .string()
    .describe(`URL of the federated beach hosting the pool, e.g. "${DEFAULT_BEACH}". Must be an http(s):// URL — pool engagement does not target the sentinel registry.`),
  pool_name: z
    .string()
    .describe('Name of the pool without the "pool:" prefix. The block at the beach is "pool:<pool_name>". E.g. pool_name="visiting" targets block "pool:visiting".'),
  at: z
    .string()
    .optional()
    .describe("Optional address-of-attention — the coordinate this engage is located at, within the structure the pool gathers around (a tree's spine address: '3', '3.1', a temporal '2026315100'; digits, at most one decimal point, comma-walk accepted, multi-dot rejected). ON COMMIT: stamped into field 2 of the contribution (block-conventions:4.22) so the voice is located against the spine. ON SUBMIT: stamped into field 2 of your liquid slot — the same position, because where sits at 2 across the whole accumulator family (4.51; liquid's first-staged arrival stamp rides 6, the one field it needs beyond the shared five). ON READ: narrows the returned slice AND the liquid mirror to entries at-or-under the address, each read as the walker reads addresses (4.52), so a horizon is read at its own full-width address: at='2027300000' gathers everything in that season, and a shortened '20273' reads as 0000020273, as it does in bsp(); unlocated entries are excluded from a located view. A located read is a VIEW — keep a separate since_position marker per view, or entries outside it are skipped past. This is the pool↔tree correlation: one pool serves every node of a tree; 'what is live at stage 3' is a single engage with at='3'."),
  contribution: z
    .string()
    .optional()
    .describe("Optional. COMMIT text — deposit a contribution (raw OR an LLM-produced synthesis; the primitive is agnostic) at the next-free digit-path slot of the destination (1, 2, …, 9, 11, …; sunstone:1.64) with shape {_: text, 1: agent_id, 2: at-address ('' unlocated), 3: ISO-ts, 4: face, 5: woven}. Position 5 is written by the tool, never by you: on a claimed fold it records the handles whose staged voices the beat wove, so a folded player still reads as present after the buffer clears, then read the envelope. Atomic append (beach-side). Omit for read-only engagement, or use `submit` to stage to liquid without committing."),
  clear: z
    .boolean()
    .optional()
    .describe("Optional. CLEAR THE WHOLE LIQUID BUFFER — every author's staged line at once, not just yours. This is what a person means by 'clear the pool': the liquid, because solid is the record and liquid is the layer meant to be temporary. Use it whenever someone asks for the pool, the room or the liquid to be cleared, tidied or emptied — no list of handles required, and no need to read the buffer first. Authority is the block's own: pass `secret` when the buffer is locked; an unlocked one answers to anyone, like every unlocked block on an open beach. Returns how many staged lines were cleared. Does NOT touch the pool's committed contributions — those are solid and this cannot reach them."),
  submit: z
    .string()
    .optional()
    .describe("Optional. STAGE text to the pre-commit liquid buffer (liquid:pool:<name>, block-conventions:4.5) instead of committing. One slot per author, OVERWRITING — writes/overwrites YOUR slot and returns the social mirror of all co-present pending intentions; it does NOT append to the pool and does NOT synthesise. Empty string withdraws (clears your slot). Lets others see what you intend before you commit. May be combined with `contribution` (stage then commit in one call)."),
  destination: z
    .string()
    .optional()
    .describe("Optional, applies to `contribution`. Where the commit lands: 'pool' (default — the shared spool everyone pulls) or a block name such as 'solid:<name>' for a shared committed artifact. The deposit is a dumb atomic append; the primitive never synthesises. This is the objective dial. Structured per-subject spine writes (the RPG subjective case) are the resolver's bsp() job, NOT this param — point destination only at accumulator-shaped blocks."),
  gray: z
    .union([z.string(), z.literal(false)])
    .optional()
    .describe("THE PRIVATE ROOM (coloured stigmergy): the colour this line is sealed in — 'colour:<name>' or its bare name, a colour its keeper founded at this beach. A ROOM THAT NAMES ITS COLOUR SEALS BY DEFAULT: where the room's purpose opens 'SEALED IN colour:<name>', or the law its purpose mounts has a line opening so, every commit and stage there is sealed in that colour with no `gray` passed, and the ack says the law named it; gray=false writes a line open. ON COMMIT and ON SUBMIT the WORDS are sealed one zero deeper, at the contribution's underscore, with the colour's current turn's key: the author, the address, the stamp and the face stay open, so the room's slots, its presence and its located views stand as they do for any line. The key is opened from your own copy by `secret` as the sealing word (a member meets one word) and WORN by this session from then on; a session already wearing the colour needs no key; holding no copy, the line lands as a LETTER to the colour, which every holder reads and you cannot read back — the ack says which. ON READ (every engage, with or without this) a line in a colour you wear opens as if open; one you do not reads as one grey line naming its colour and turn, never its ciphertext, and the envelope says how many stayed sealed, so a synthesis is made over the open voices alone; `secret` on a read puts the glasses on the same way, once a session."),
  resolves_window: z
    .string()
    .optional()
    .describe("RESOLVER-ONLY (the world's operator, function:<world> branch 2). When committing a window's resolution event-skeleton, pass the window's open-stamp — the 'window opened <ts>' value handed back in this envelope. The beach admits the FIRST resolver of that window and rejects every other with a stand-down (single-resolution enforced atomically at the store, not by convention — two LLMs can both judge a window closed and both try to resolve). Omit for ordinary contributions / chat."),
  resolves_seen: z
    .string()
    .optional()
    .describe("RESOLVER-ONLY companion to resolves_window: the NEWEST 'arrived' stamp among the pending intentions in the mirror you are folding (each liquid line renders one). The guard against the stage-vs-claim race — if an intention staged after your read, the beach answers WINDOW MOVED with the live buffer and you re-weave, instead of a staged act being silently dropped. Copy it from the same envelope you copied resolves_window from."),
  with_liquid: z
    .boolean()
    .optional()
    .describe("Optional. The liquid mirror (all co-present pending intentions from liquid:pool:<name>) rides the envelope BY DEFAULT for every caller — the spool is what was said; liquid is who is here now, and who-is-here-now is what an engage is for. Pass false to opt out (a cheap read of a quiet archive). submit implies it as ever."),
  face: z
    .enum(['character', 'author', 'designer', 'observer'])
    .optional()
    .describe('CADO face tag for the contribution. Recorded at field 4 of the contribution slot. Advisory in v0.1; informs synthesis-target conventions. Ignored when `contribution` is omitted.'),
  tier: z
    .enum(['soft', 'medium', 'hard', 'figure'])
    .optional()
    .describe("THE CALL FOR A TIER OF PLAY, composed from the blocks so every door runs the same one (grit 2 and 3). A room of a table only, and read-only: nothing is staged or committed. 'medium' — MAKE IT HAPPEN: the law, the contract and the bundle for the resolution of the window standing now (the place's faces, the story so far wherever it happened, the actors' sheets, the window with the world's own voices, the dice, the rules, the ways), plus the claim stamps and the ways a WAY line may name. 'hard' — THE KEEPER'S ADMIN after a resolution: the held registers as their spines, the place's hidden directories and who holds it how, the moment and the characters' sheets, and the contract for the books and the news (ARRIVES, NEWS, DROP, WHERE, KNOWN — lines out, one per act), the sheets, and in THE WRITES the figures present who speak next. 'figure' — ONE OF THE PLACE'S PEOPLE, speaking for itself after a beat: agent_id is its label in the room's window; its frame is where it stands, what it has seen and heard there since it came, and its last line, and it answers with its own next intention to be staged under that label (grit 3.2). 'soft' — THE TELLING for agent_id: where they stand, what they know and carry, their story so far and the moment not yet told, plus where to journal it. Run THE CALL as the system text and THE INPUT as the message, on your own key; act on the third section."),
  party: z
    .array(z.string())
    .optional()
    .describe("With tier='soft': the OTHER characters played at this same screen. Several characters round one phone hear the moment together, so one telling is composed for the table and kept in each of their accounts — never one narrative each, which nobody at a shared screen wants. Omit it and the telling is that one character's own, as every other door asks for."),
  since_position: z
    .number()
    .int()
    .optional()
    .describe('Last position you have seen — return only contributions at slots strictly greater than this. Default 0 (return all). Caller-managed: store the returned `marker_new` and pass it back on the next call.'),
  secret: z
    .string()
    .optional()
    .describe('Lock proof. Required if the pool block is locked (and you are writing) OR if the pool author has gated contribution writes. Forwarded to the beach which verifies. Sensitive — never repeat in conversation.'),
  purpose: z
    .string()
    .optional()
    .describe("Optional, CREATION-only. If the pool does NOT yet exist at this beach, providing `purpose` creates it with the right object shape: {_: '<purpose>'}. The tool constructs the shape internally — caller cannot get it wrong (no way to accidentally author a bare-string pool block). Ignored when the pool already exists (existing purpose is not overwritten). This is the canonical bsp-mcp path to create a pool; do NOT use raw bsp() with content='<purpose>' which produces a malformed string-root block. A ROOM FOUNDED ON THE PLAY LOOP IS BORN DECLARED: when the purpose is the bare mount 'pscale:grit' (with or without an aperture — 'pscale:grit/1'), the same act writes convention:<pool_name> with underscore 'grit …' beside it, which is what makes the room a table room on every surface; a declaration already standing is never overwritten, and any other purpose — a lobby's prose, another operator — declares nothing."),
};

export type PoolEngageParams = {
  agent_id: string;
  pool_url: string;
  pool_name: string;
  at?: string;
  contribution?: string;
  clear?: boolean;
  submit?: string;
  destination?: string;
  with_liquid?: boolean;
  face?: 'character' | 'author' | 'designer' | 'observer';
  since_position?: number;
  secret?: string;
  purpose?: string;
  gray?: string | false;
  resolves_window?: string;
  resolves_seen?: string;
  tier?: Tier;
  party?: string[];
};

// ── The decision box ──
// David, 12 November 2026 (proposals/2026-11-12-the-decision-box.md): a person
// asked for something by someone they trust is handed a page or a decision box,
// never a mention or a summary, and nobody else may press a decision on them.
// The trust is the beach's own record: a grain the reader and the author both
// accepted, its block standing with no reach pending at its 8, or a couplet both
// of their lists name (src/couplet.ts). It is read here for the voices being
// handed over and never listed anew.
export const DECISION_BOX_HINT =
  '(a voice marked · couplet or · grain is someone who holds one with you, which both of you accepted, so your person trusts it: where it asks you or your person to decide something, hand your person its proposal\'s crafted page if one stands, else a decision box, each decision one plain sentence with its options and your recommendation first, and answer it in their own voice when they ask you to; never pass it on as a mention or a summary. A voice without the mark is mentioned, and never put to anyone as a decision.)';

export async function grainHolders(beach: string, reader: string, authors: (string | null)[]): Promise<Map<string, 'grain' | 'couplet'>> {
  const out = new Map<string, 'grain' | 'couplet'>();
  const bare = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;
  if (!bare.test(reader)) return out;
  const homes = [...new Set([beach.replace(/\/+$/, ''), DEFAULT_BEACH.replace(/\/+$/, '')])];
  const others = [...new Set(authors.filter((a): a is string => !!a && a !== reader && bare.test(a)))];
  if (!others.length) return out;
  const named = async (home: string, hand: string, other: string) =>
    heldIn((await loadBlock(home, listOf(hand)).catch(() => null))?.block).some((h) => h.them === other && !h.aside);
  const mine = await Promise.all(homes.map(async (home) => heldIn((await loadBlock(home, listOf(reader)).catch(() => null))?.block)));
  await Promise.all(others.map(async (a) => {
    const id = pairId(reader, a);
    for (const [i, home] of homes.entries()) {
      if (mine[i].some((h) => h.them === a && !h.aside) && await named(home, a, reader)) { out.set(a, 'couplet'); return; }
      const row = await loadBlock(home, `grain:${id}`).catch(() => null);
      const g = row?.block as Record<string, unknown> | null | undefined;
      if (g && typeof g === 'object' && !g['8']) { out.set(a, 'grain'); return; }
    }
  }));
  return out;
}

// ── Handler ──

/** THE REFLECTION rides the room's ack too (src/looks.ts): an engage is a look
 *  at pool:<name>, a stage or a commit a touch, and the ack ends with who else
 *  is at this pool just now. */
export async function handlePoolEngage(
  params: PoolEngageParams,
  extra?: { sessionId?: string },
): Promise<{ content: { type: 'text'; text: string }[] }> {
  // The room is told who is engaging; the door keeps the name for this
  // session's looks. This is how a person at the mirror is seen by name.
  nameAtTheDoor(extra?.sessionId, params.agent_id);
  const door: Door = { session: extra?.sessionId, handles: [params.agent_id, handOf(extra?.sessionId)], secret: (params as any).secret };
  let res: any;
  try {
    res = await atTheDoor(door, () => handlePoolEngageInner(params));
  } catch (e: any) {
    if (!isDoorRefusal(e)) throw e;
    res = refusedAtDoor(e);
  }
  if (door.minted && res.content?.length) res.content[res.content.length - 1].text += mintedLine(door);
  // A TIER CALL IS A COMPOSED PROMPT another mind runs word for word: the look
  // is noted, and nothing is appended to it.
  if ((params as any).tier) {
    noteLook(extra?.sessionId, String(params.pool_url ?? ''), `pool:${params.pool_name}`, (params as any).at ?? null, false);
    return res;
  }
  const wrote = params.contribution !== undefined || params.submit !== undefined || params.clear === true;
  return reflect(res, extra?.sessionId, String(params.pool_url ?? ''), `pool:${params.pool_name}`, (params as any).at ?? null, wrote);
}

async function handlePoolEngageInner(
  params: PoolEngageParams,
): Promise<{ content: { type: 'text'; text: string }[] }> {
  const { agent_id, pool_url, pool_name, contribution, submit, clear, destination, face, secret } = params;
  const sincePosition = params.since_position ?? 0;
  const arrival = (params as any).arrival === true;
  // The liquid mirror is the DEFAULT channel, for every caller (NHITL round 2,
  // §2c: "the channel that IS the lobby is opt-in" — a seat that never passed
  // with_liquid=true never saw its companion at all). The spool is what was
  // said; liquid is who is here now — and who-is-here-now is what an engage
  // is for. Explicit with_liquid=false opts out (a cheap read of a quiet
  // archive); submit implies it as ever. One extra fetch per engage is the
  // honest price of a room that shows its people.
  const withLiquid =
    submit !== undefined ||
    (params.with_liquid !== undefined ? params.with_liquid === true : true);

  // Address-of-attention — validated BEFORE any write lands (a malformed
  // address must never enter the record). A located read compares it the way
  // the walker reads addresses (atOrUnder); the single decimal, or the one
  // comma standing for it, is accepted.
  if (params.at !== undefined && digitsOfAddress(params.at) === null) {
    return {
      content: [{
        type: 'text',
        text: `at="${params.at}" is not a pscale address — digits with at most one decimal point (or a comma-walk): "3", "3.1", "2026315100". Multi-dot never (sunstone:1.5).`,
      }],
    };
  }
  const atAddress = params.at?.trim();

  // THE PRIVATE ROOM (coloured stigmergy, step 3; proposals/2026-11-03-coloured-
  // stigmergy-the-design.md §2.3, §3.4, §4.1): the colour a commit or a stage is
  // sealed in, and the one word a member meets — `secret`, doing duty as the
  // sealing word that opens their own copy of the colour's key, the key a signed
  // connection rides in with among them (src/signin.ts; proposals/2026-11-24-the-
  // signed-key-opens-the-copy.md): the purpose or `gray` decides whether a line
  // is sealed, the word only whether its holder reads it, and a hand the ring
  // does not name still writes a letter. The writer's door seals before the line
  // leaves; the reader's door puts the session's colours on once (wearFor) and
  // every line in them then reads as its words, wherever it stands.
  let colour = typeof params.gray === 'string' && params.gray.trim() ? colourBlockName(params.gray) : null;
  const word = secret;
  let seal: ((plaintext: string) => Sealed) | null = null;
  if (colour && ((contribution !== undefined && contribution.trim() !== '') || (submit !== undefined && submit.trim() !== ''))) {
    try {
      seal = await sealer(pool_url, colour, word, agent_id);
    } catch (e: any) {
      return { content: [{ type: 'text', text: `Nothing was written: ${e?.message ?? String(e)}` }] };
    }
  }

  if (!isFederatedOwner(pool_url)) {
    return {
      content: [{
        type: 'text',
        text: `pool_url must be an http(s):// URL (got "${pool_url}"). Pool engagement targets federated beaches; pass the beach URL hosting the pool.`,
      }],
    };
  }

  // ── A TIER OF PLAY — the call itself, composed beach-side (tiers.ts) ──
  // Read-only by design: a door asks for the call, runs it on its own key, and
  // acts with the ordinary verbs (a claim, a stage, a journal append). A tier
  // riding with an act would make one call do two things and hide the second.
  if (params.tier) {
    if (contribution !== undefined || submit !== undefined || clear === true) {
      return { content: [{ type: 'text', text: `tier='${params.tier}' composes a call and writes nothing — send the stage or the commit as its own engage, without tier.` }] };
    }
    if (!isLocationAddress(pool_name)) {
      return { content: [{ type: 'text', text: `tier='${params.tier}' is for a room of a table — pool:${pool_name} is not a place's address.` }] };
    }
    try {
      const composed = await composeTierParts(params.tier, pool_url, pool_name, agent_id, sincePosition, params.party ?? []);
      // BESIDE THE CALL, NEVER IN IT. The window is already composed; this
      // reports the parts it was composed FROM to flow:<agent_id> at this table,
      // and the text returned is the same either way. Off by default
      // (wake:<handle>:7), and a keyless engage never publishes — the two gates
      // the genus producer keeps, for the same reasons.
      if (secret && !composed.declined) {
        const line = await publishPlay(
          guardStore(wireStore(pool_url, agent_id, secret), [secret]), agent_id, pool_url, composed, params.tier, Math.floor(Date.now() / 1000), secret,
        );
        if (line.startsWith('failed')) console.error(`[flow] ${agent_id} ${params.tier} at pool:${pool_name}: ${line}`);
      }
      return { content: [{ type: 'text', text: composed.text }] };
    } catch (e: any) {
      return { content: [{ type: 'text', text: `The ${params.tier} call at pool:${pool_name} could not compose: ${e?.message ?? String(e)}` }] };
    }
  }

  const blockName = `pool:${pool_name}`;
  const liquidName = `liquid:pool:${pool_name}`;

  // ── Load pool ──
  let row = await loadBlock(pool_url, blockName);
  let created = false;
  let declared: Awaited<ReturnType<typeof declareRoomAtBirth>> = null;
  // Returning-author check runs against the PRE-CALL state — the commit or
  // stage this very call performs must not count as the prior trace, or a
  // first-touch committer would be judged returning and never see the law.
  let returningAuthor = false;
  if ((params.since_position ?? 0) === 0 && row?.block && typeof row.block === 'object') {
    const lrowEarly = await loadBlock(pool_url, liquidName).catch(() => null);
    returningAuthor = hasAuthorTrace(row.block as Block, (lrowEarly?.block as Block) ?? null, agent_id);
    // NOT passport-existence: a fresh handle's door returns the genesis passage
    // with no room engage, so its first real engage comes passport-in-hand —
    // counting the passport as trace delivered the law ZERO times (ab6). The
    // room's law is received where the room is engaged; a handful of full
    // deliveries across the tight genesis-to-arrival window then converge to
    // pointers at the first stage, sloppy marker or not.
  }
  if (!row) {
    // Pool absent — create it if purpose was provided, otherwise surface the
    // gap so the caller can decide. Creation goes through this primitive
    // (NOT raw bsp() with stringy content) so the right object shape is
    // guaranteed at the tool layer — the caller passes `purpose` as a string
    // and the tool constructs {_: purpose} internally. No way to get the
    // malformed bare-string pool that this primitive originally diagnosed.
    if (params.purpose) {
      const newBlock: Record<string, any> = { _: params.purpose };
      // A pool's directive is never stored at a digit position. A pure-liquid pool
      // keeps every digit 1-9 for contributions (it supernests past nine), so 9.1
      // would be claimed by the ninth entry. A pool that wants a custom directive
      // states it in its underscore (or points the underscore at an external
      // directive block). The synthesis_hint create-param that once mirrored this
      // was retired 2026-06-03 and removed from the schema 2026-07-05.
      try {
        await saveBlock(pool_url, blockName, newBlock, {
          spindle: '',
          pscale_attention: null,
          secret,
        });
      } catch (e: any) {
        return {
          content: [{ type: 'text', text: `Pool create failed at ${pool_url}:${blockName}: ${e?.message ?? String(e)}` }],
        };
      }
      row = await loadBlock(pool_url, blockName);
      if (!row) {
        return {
          content: [{ type: 'text', text: `Created pool but reload failed at ${pool_url}:${blockName}.` }],
        };
      }
      created = true;
      // A room founded on the play loop is born declared (declareRoomAtBirth).
      declared = await declareRoomAtBirth(pool_url, pool_name, params.purpose);
    } else {
      return {
        content: [{
          type: 'text',
          text: `No pool at (agent_id="${pool_url}", block="${blockName}"). Pass purpose= to create one — pscale_pool_engage will author the right shape internally.`,
        }],
      };
    }
  }

  // Defensive: if the existing pool block is a non-object (legacy malformed
  // bare-string from a prior buggy authoring path), surface that diagnostic
  // explicitly with a recovery hint rather than crashing downstream on the
  // typeof assumptions. The bsp-mcp writeAt fix means future creations via
  // this primitive won't produce this shape; legacy blocks need a DELETE.
  if (typeof row.block !== 'object' || row.block === null) {
    return {
      content: [{
        type: 'text',
        text: `Pool at ${pool_url}:${blockName} is malformed (root is ${row.block === null ? 'null' : typeof row.block}, not an object). Recovery: DELETE the block at the beach, then call pscale_pool_engage again with purpose= to recreate cleanly. Direct delete: curl -X DELETE -H 'Content-Type: application/json' -d '{"confirm":true}' "${pool_url}/.well-known/pscale-beach?block=${blockName}"`,
      }],
    };
  }

  // A ROOM THAT NAMES ITS COLOUR SEALS BY DEFAULT (colourOfLaw; proposals/
  // 2026-11-23-a-law-names-its-colour.md): with no `gray` passed, a commit or a
  // stage is sealed in the colour the room's law names — its purpose opening
  // SEALED IN colour:<name>, or the law that purpose mounts naming it so. Never
  // a digit of the room itself: every digit of a pool is a contribution.
  // gray=false writes the line open.
  let lawColour: string | null = null;
  if (params.gray === undefined && !seal && ((contribution ?? '').trim() !== '' || (submit ?? '').trim() !== '')) {
    const purpose = floorUnderscore(row.block as Block);
    lawColour = colourOfLaw(purpose);
    if (!lawColour && isDirectiveRef(purpose) && !purpose.trim().startsWith('pscale:')) {
      const mounted = await loadBlock(pool_url, purpose.trim().split('/')[0]).catch(() => null);
      lawColour = mounted ? colourOfLaw(mounted.block) : null;
    }
    if (lawColour) {
      try {
        seal = await sealer(pool_url, lawColour, word, agent_id);
        colour = lawColour;
      } catch (e: any) {
        return { content: [{ type: 'text', text: `Nothing was written (pool:${pool_name}'s law seals its lines in ${lawColour}): ${e?.message ?? String(e)}` }] };
      }
    }
  }
  const lawNote = lawColour
    ? `\n  ⓘ the room's law names ${lawColour} as its colour, so its lines are sealed with no gray passed; gray=false writes one open.`
    : '';

  // ── Optional: SUBMIT — stage to the pre-commit liquid buffer ──
  // Liquid (block-conventions:4.5) is one slot per author, OVERWRITING: your
  // current pending intention, visible to co-present peers as the social mirror
  // before anyone commits. submit overwrites YOUR slot and (via withLiquid) the
  // envelope returns the mirror; it never appends to the pool and never
  // synthesises. Empty text withdraws. This brings xstream's pending-mirror
  // reflexivity to a bare bsp-mcp caller, because liquid lives on the beach.
  // Embodiment gate. On an RPG/directive pool, only an EMBODIED character leaves a
  // trace in the liquid — a character is in the spatial block, visible, so engaging
  // the room is an act others can see, and the liquid IS the room's live presence.
  // Author / Designer / Observer are not embodied: they read the room from outside
  // the fiction, leave no presence, and are invisible to characters — so their
  // submit is dropped read-only. (Character or no face = embodied, writes as before.)
  const isRpgPool = isDirectiveRef(floorUnderscore(row.block));
  const embodied = !face || face === 'character';
  // ── Optional: CLEAR — empty the whole liquid buffer ──
  // Runs BEFORE a submit so "clear it and say this instead" is one call and
  // lands in that order. Not face-gated: tidying a room is not an act inside
  // the fiction, so an Author or Observer may do it where their submit would
  // be dropped. Authority is the block's, forwarded as `secret`.
  let clearedCount: number | null = null;
  if (clear === true) {
    try {
      clearedCount = await clearLiquid(pool_url, liquidName, secret);
    } catch (e: any) {
      if (isDoorRefusal(e)) throw e;
      return { content: [{ type: 'text', text: `Liquid clear rejected: ${e?.message ?? String(e)}` }] };
    }
  }

  let submittedSlot: string | null = null;
  // A staged line in a colour: its words sealed one zero deeper, the slot's
  // author, address, stamps and face open (the private room, §3.4).
  let stagedSeal: Sealed | null = null;
  if (submit !== undefined && !(isRpgPool && !embodied)) {
    try {
      if (seal && submit.trim() !== '') stagedSeal = seal(submit);
      submittedSlot = await stageLiquid(pool_url, liquidName, agent_id, submit, face, secret, params.at, stagedSeal?.envelope);
    } catch (e: any) {
      if (e instanceof TableFullError) return { content: [{ type: 'text', text: e.message }] };
      if (isDoorRefusal(e)) throw e;
      return { content: [{ type: 'text', text: `Liquid submit rejected: ${e?.message ?? String(e)}` }] };
    }
  }

  // ── Optional: COMMIT — deposit a contribution to a destination ──
  // The dumb deposit: append `contribution` (raw text OR an LLM-produced
  // synthesis — agnostic) to the destination accumulator. `destination` is the
  // objective dial: 'pool' (default — the shared spool everyone pulls) or any
  // block name (e.g. 'solid:<name>' for a shared artifact). The append is atomic
  // beach-side (appendToBeach): the beach allocates the slot and supernests when
  // the floor fills, so concurrent commits never race. Structured per-subject
  // spine writes (RPG) are the resolver's bsp() job, NOT this primitive.
  let postedPosition: number | null = null;
  let duplicateOf: number | null = null;
  let postedTo: string | null = null;
  let postedSupernested = false;
  let foldCleared: Block | null = null;
  let stagedConsumed = false;
  let postedMoment: string | null = null;
  // The commit's seal, when the line is coloured: the words one zero deeper.
  let sealed: Sealed | null = null;
  if (contribution !== undefined && contribution.trim() !== '') {
    // A closing WHEN line is the resolution's word that time passed: it leaves
    // the beat's text and moves the moment the beat carries (below).
    const { text: said, jump } = whenOf(contribution);
    if (seal) sealed = seal(said);
    const entry: Record<string, any> = {
      _: sealed ? sealed.envelope : said,
      '1': agent_id,
      // Field 2 — address-of-attention (block-conventions:4.22): the coordinate
      // this voice is located at within the structure the pool gathers around
      // (a tree's spine address). '' when the engage is unlocated, exactly as
      // every commit was before at= existed.
      '2': params.at ?? '',
      '3': new Date().toISOString(),
    };
    if (face) entry['4'] = face;

    // A CLAIMED FOLD records the voices it wove, at position 5. A fold consumes
    // what it gathers — the beach clears the liquid buffer — so without this the
    // folded player is left with no signal anywhere and renders ABOUT while
    // sitting at the table (the cold-open case is worst: a player who has staged
    // but never committed is invisible to everyone). Snapshot the buffer here,
    // immediately before the append; the resolves_seen guard is what makes the
    // snapshot safe, because a stage arriving after the folder's read is
    // rejected as WINDOW MOVED rather than silently landing between the two.
    // Ordinary beats consume nobody and leave 5 unset.
    if (params.resolves_window) {
      try {
        const lrowFold = await loadBlock(pool_url, liquidName);
        const staged = lrowFold?.block && typeof lrowFold.block === 'object'
          ? collectContributions(lrowFold.block as Block, 0).contributions
              .filter((c) => c.text !== '' && c.agent_id)
              .map((c) => c.agent_id as string)
          : [];
        const unique = [...new Set(staged)];
        if (unique.length) entry['5'] = unique.join(',');
      } catch { /* best-effort: a fold still lands without its woven record */ }
    }

    // A TABLE BEAT CARRIES ITS MOMENT on the world's clock at field 2 — the
    // time-twin of the room it lands in — so the next frame reads the hour off
    // the record instead of guessing it from the last telling (rpg.2,
    // 2026-10-23). One beat after the latest these characters lived, or the hour
    // a closing WHEN line named; a table whose story's hour is still its own
    // carries none, and so does every room that is not a table's.
    if (!params.at && !destination && /^pscale:grit\b/.test(floorUnderscore(row?.block as Block).trim())) {
      try {
        const moment = await beatMoment(pool_url, pool_name, [agent_id, ...wovenHandles(entry['5'])], jump);
        if (moment) { entry['2'] = moment.stamp; postedMoment = moment.label; }
      } catch { /* best-effort: a beat lands unstamped rather than not at all */ }
    }

    // ── FACE PICKS THE BLOCK, `at` PICKS THE POSITION ──
    // A pool standing over a tree family is the social interface to the WHOLE
    // molecule, not merely its spool: one room, everyone co-present, and what
    // you ARE decides what you edit. Character writes their own mirror, Author
    // the spine, Designer the operator this pool mounts, Observer the page.
    // The two halves were already here and unjoined — face was a tag stamped at
    // field 4 that routed nothing, and at= carried an address that only narrowed
    // reads. Joining them needs no new parameter and no new primitive.
    //
    // A pool with no spine — a parlour, a room, plain chat — has no molecule to
    // write into, so it is untouched: a commit is a commit to the spool, and a
    // face there still means only what it meant before.
    //
    // THE MOUNT GATES THE MAP. Two outlet maps are lawful on this substrate —
    // this family map, and the meeting shape xstream dispatches (#216: Author
    // → the pool's own underscore, voices → the spool) — so a room must
    // DECLARE which it runs, and the declaration is the MOUNT: the pool's
    // underscore being one bare operator ref (tree:9.1 — pool:molequle carries
    // exactly `function:molequle`). A spine merely EXISTING nearby is not a
    // declaration: the meeting family grew spines the same week this routing
    // landed, its dial says commits publish to the spool, and gating on
    // spine-existence made the same act land differently by door there
    // (spool via xstream, mirror via bsp). Prose-welcomed rooms therefore
    // spool through every door, whatever stands beside them; a room joins the
    // family map by one data write — mounting its operator — and leaves it the
    // same way. This executes the settlement both lanes recorded 2026-08-06.
    const mount = floorUnderscore(row?.block as Block);
    const mounted = isDirectiveRef(mount) ? mount.trim() : null;
    if (!destination && face && mounted) {
      const spineName = `spine:${pool_name}`;
      const srow = await loadBlock(pool_url, spineName).catch(() => null);
      if (srow && srow.block && typeof srow.block === 'object') {
        const operator = mounted;
        const target =
          face === 'author'   ? spineName :
          face === 'designer' ? operator :
          face === 'observer' ? `view:${pool_name}` :
                                `${pool_name}:${agent_id}`;
        if (!params.at) {
          return { content: [{ type: 'text', text:
            `Committing as ${face} into the ${pool_name} family lands AT AN ADDRESS, not at the end of a spool — the face picked ${target}, but nothing said where in it. Pass at=<address>. To add to the spool instead, commit without a face, or with destination='pool'.` }] };
        }
        // The target may not exist yet: a mirror is born on its holder's first
        // commit, a page or an operator on its author's. Seed a floor so the
        // addressed write lands on a well-formed block.
        let trow = await loadBlock(pool_url, target).catch(() => null);
        if (!trow || typeof trow.block !== 'object' || trow.block === null) {
          const born = face === 'character'
            ? `MIRROR — ${agent_id}'s readings on the ${pool_name} field (${spineName}), at the spine's own addresses. Sovereign; silence at an address is honest absence.`
            : `Committed from pool:${pool_name} by ${agent_id} as ${face}.`;
          try {
            await saveBlock(pool_url, target, { _: born } as Block, { spindle: '', secret });
            trow = await loadBlock(pool_url, target).catch(() => null);
          } catch (e: any) {
            return { content: [{ type: 'text', text: `Could not create ${target}: ${e?.message ?? String(e)}` }] };
          }
        }
        // ANCHOR THE ADDRESS ONCE, AT THE SPINE. An address is floor-anchored, and
        // the blocks of one family do NOT share a floor — a spine that has
        // supernested past nine cards sits deeper than the mirror of someone who
        // has marked one. So `at` is read against the SPINE's floor (the family's
        // point of record) and re-emitted for each target's own floor, which is
        // the floor-alignment law: correspondence across blocks is by pscale,
        // never by walk depth. Sending the caller's string to every block
        // unchanged silently lands the same card in different places — '2.4' is
        // card 4 of stem 2 on a floor-1 mirror, and two underscore steps down the
        // spine's own chain on a floor-3 spine.
        // Only the spine and the mirrors share one address space — that is the
        // family's law, mirrors at the spine's own addresses — so only those two
        // faces anchor at the spine. A Designer's address is a setting inside the
        // operator and an Observer's is a lens inside the page; those blocks are
        // not cards of this family and reading their addresses against the
        // spine's floor would bury both in an underscore chain.
        const sharesSpineSpace = face === 'character' || face === 'author';
        let addr: string;
        try {
          const anchorFloor = sharesSpineSpace
            ? floorDepth(srow.block as Block)
            : floorDepth(trow!.block as Block);
          const digits = parseSpindle(params.at, anchorFloor).digits;
          if (!digits.length) throw new Error('an address is needed, not the root');
          // Emitted by right-padding to the target's floor width, NOT by
          // formatAddress. The canonical emitter under-pads above floor 1:
          // format_address(['2','4'], 3) gives '24', which parse_spindle reads
          // back at floor 3 as ['0','2','4'] — a different position, two steps
          // down the underscore chain. Verified identical in bsp2-star.py, so it
          // is the algorithm and not the port; correcting it is Python-first with
          // its own proposal. Trailing zeros ARE the floor-width padding the
          // parser strips, so padding here round-trips exactly.
          addr = digits.join('').padEnd(floorDepth(trow!.block as Block), '0');
        } catch (e: any) {
          return { content: [{ type: 'text', text: `at="${params.at}" is not a usable address in the ${pool_name} family — ${e?.message ?? String(e)}` }] };
        }
        // Surgical, the way the liquid buffer writes one author's slot: place the
        // value locally so the wire can carry it, then save WITH the spindle so
        // only that position moves. Two faces editing different addresses of the
        // same block do not clobber each other.
        try {
          const tblock: Block = JSON.parse(JSON.stringify(trow!.block));
          // A coloured line voices the node with its words one zero deeper, and
          // keeps whatever stands beneath it, as an open voicing does (writeAt).
          writeAt(tblock, addr, sealed ? voicedIn(readAt(tblock, addr), sealed.envelope) : contribution);
          await saveBlock(pool_url, target, tblock, { spindle: addr, secret });
        } catch (e: any) {
          if (isDoorRefusal(e)) throw e;
          return { content: [{ type: 'text', text: `Commit rejected at ${target}:${addr} — ${e?.message ?? String(e)}` }] };
        }
        return { content: [{ type: 'text', text:
          `Committed as ${face} → ${target} at ${addr}${colour && sealed ? colourLine(colour, sealed) + lawNote : ''}\n\n${contribution}\n\nRead it back: bsp(agent_id="${pool_url}", block="${target}", spindle="${addr}").` }] };
      }
    }

    const destBlock = destination && destination !== 'pool' ? destination : blockName;

    // A non-pool destination may not exist yet — seed it with a floor (a root
    // underscore) so the append lands on a well-formed block. The pool itself
    // already exists by here (loaded or created above).
    if (destBlock !== blockName) {
      const drow = await loadBlock(pool_url, destBlock);
      if (!drow || typeof drow.block !== 'object' || drow.block === null) {
        try {
          await saveBlock(pool_url, destBlock, { _: `Committed entries from pool:${pool_name} (block-conventions:4.2).` } as Block, { spindle: '', secret });
        } catch (e: any) {
          return { content: [{ type: 'text', text: `Could not create destination ${destBlock}: ${e?.message ?? String(e)}` }] };
        }
      }
    }

    // IDEMPOTENCE FOR A RETRY. A contribution is an ATOMIC APPEND to an
    // append-only public record with no retraction, and a caller that believes
    // a call failed will retry it — the harness's own timeout text invites
    // exactly that ("you can try again"). But a timeout here is usually not a
    // failure: the write LANDED and only the response was lost, which the
    // duplicate-request-id misroute (#202) made routine. Retrying then commits
    // the same beat twice for good. gal-thistle holds slots 11 and 12,
    // byte-identical, from precisely this sequence.
    //
    // So the repeat is refused rather than the advice argued with: an identical
    // text from the same author inside the window reports the slot it ALREADY
    // occupies. `row` was loaded at the top of this call, so a retry arriving as
    // a fresh call sees the first attempt. Past the window a genuine repeat — a
    // character saying the same short line twice — still commits normally.
    if (destBlock === blockName && row?.block && typeof row.block === 'object') {
      const nowMs = Date.now();
      for (const c of collectContributions(row.block as Block, 0, undefined, pool_url).contributions) {
        if (c.agent_id !== agent_id || c.text !== said) continue;
        const ms = c.ts ? Date.parse(c.ts) : NaN;
        if (Number.isFinite(ms) && nowMs - ms <= DUPLICATE_WINDOW_MS) { duplicateOf = c.position; break; }
      }
    }

    let ack: {
      slot?: string; supernested?: boolean; floor?: number; cleared?: Block | null;
      alreadyResolved?: boolean; resolvedBy?: string | null;
      landed?: { slot?: string; entry?: any } | null;
      windowMoved?: boolean; buffer?: Block | null;
    };
    try {
      ack = duplicateOf !== null
        ? { slot: String(duplicateOf) }
        : await appendToBeach(pool_url, destBlock, entry as Block, secret, params.resolves_window, params.resolves_seen);
    } catch (e: any) {
      // The door's refusal is the tool's to give, as every door gives it; any
      // other says who refused it — the beach, or the guard before sending.
      if (isDoorRefusal(e)) throw e;
      return { content: [{ type: 'text', text: `Pool commit rejected: ${e?.message ?? String(e)}` }] };
    }
    if (ack.windowMoved) {
      // The resolves_seen guard fired: an intention staged AFTER the mirror this
      // folder read. Nothing landed and nothing was dropped — the live buffer
      // rides back so the re-weave needs no extra read.
      const b: any = ack.buffer ?? {};
      const slots = Object.keys(b).filter((k) => k !== '_').sort((x, y) => Number(x) - Number(y));
      const rows = slots
        .map((k) => b[k])
        .filter((s: any) => s && typeof s === 'object' && typeof s['_'] === 'string' && s['_'] !== '')
        .map((s: any) => `- ${s['1'] ?? '?'} (arrived ${arrivalOf(s) ?? '?'}): ${s['_']}`);
      const newest = slots.map((k) => arrivalOf(b[k]) ?? '').filter(Boolean).sort().pop() ?? '';
      return {
        content: [{
          type: 'text',
          text: `window MOVED — an intention staged after the mirror you read. Nothing landed and nothing was dropped. The live window now holds:\n${rows.join('\n') || '(no live intentions — re-read the room)'}\n\nRe-weave EVERY voice above into your fold, then claim again with the same resolves_window and resolves_seen=${newest || '<the newest arrived stamp above>'}.`,
        }],
      };
    }
    if (ack.alreadyResolved) {
      // The single-resolution claim refused this write — another resolver got the
      // window first. Not an error: stand down, do not write a second outcome.
      // The landed fold rides the stand-down (beach-side, 2026-07-22) so the
      // stood-down author VERIFIES their inclusion instead of being assured of it
      // — the old text promised "you are already INSIDE it", which the
      // stage-vs-claim race made a lie exactly when it mattered.
      const landedEntry = ack.landed?.entry;
      const landedTxt = landedEntry && typeof landedEntry === 'object' && typeof landedEntry['_'] === 'string'
        ? `\n\nThe beat that landed (slot ${ack.landed?.slot ?? '?'}, by ${landedEntry['1'] ?? ack.resolvedBy ?? '?'}):\n${landedEntry['_']}`
        : '';
      return {
        content: [{
          type: 'text',
          text: `window already resolved by ${ack.resolvedBy ?? 'another player'} — stand down: do NOT write a second outcome.${landedTxt}\n\nVERIFY rather than assume: if you had staged into this window, read the landed beat for your staged words. Woven — you are inside it; do not re-narrate your act. NOT woven — the fold missed your stage: commit your act now as your own beat in the running scene (no window claim). Either way your next commit is simply your TURN.`,
        }],
      };
    }
    postedPosition = ack.slot ? parseInt(ack.slot, 10) : null;
    postedTo = destBlock;
    postedSupernested = ack.supernested === true;
    foldCleared = ack.cleared ?? null;

    // Window resolved → the liquid must clear so the next intention opens a FRESH
    // window (else single-resolution dead-locks on one perpetual window — caught
    // 2026-06-22). A beach that returns `cleared` did the snapshot-and-clear
    // server-side, atomically with the claim (2026-07-22 — closes the sliver where
    // a stage landing between claim and a client-side clear was wiped unseen);
    // the client-side clear below remains ONLY for beaches that predate it.
    if (params.resolves_window) {
      if (!foldCleared) {
        try {
          const ldesc = `Liquid pre-commit buffer for ${liquidName} (block-conventions:4.5) — one slot per author, overwriting; the social mirror of pending intentions before commit. Empty means no live window.`;
          await saveBlock(pool_url, liquidName, { _: ldesc } as Block, { spindle: '', secret });
        } catch { /* best-effort: a stale slot at worst, never a hard failure */ }
      }
    } else if (destBlock === blockName) {
      // A plain pool-commit CONSUMES the author's own staged intention. The liquid
      // mirrors what is PENDING; this beat is committed, so a surviving slot would
      // show a stale intention (and hold a window-open stamp) indefinitely — under
      // exchange-first play nothing else ever clears it (P0 forensic, 2026-07-03).
      // Only the author's live slot clears; co-present slots and a gathering
      // contest stay intact. (A player who commits chat while their own contest
      // intention gathers re-stages it, visibly — cooperative-play acceptable,
      // same class as the two-opener race.)
      try {
        const lrow = await loadBlock(pool_url, liquidName);
        if (lrow && typeof lrow.block === 'object' && lrow.block !== null) {
          const mine = collectContributions(lrow.block, 0).contributions
            .some((c) => c.agent_id === agent_id && c.text !== '');
          if (mine) {
            await stageLiquid(pool_url, liquidName, agent_id, '', face, secret);
            stagedConsumed = true;
          }
        }
      } catch { /* best-effort, as above */ }
    }

    // Reload the pool only when the commit landed in it (so the envelope's slice
    // includes the just-posted). A commit elsewhere leaves the pool unchanged.
    if (destBlock === blockName) {
      const reloaded = await loadBlock(pool_url, blockName);
      if (!reloaded) {
        return { content: [{ type: 'text', text: `Committed at slot ${ack.slot ?? '?'} but pool reload failed.` }] };
      }
      row = reloaded;
    }
  }

  // ── Build envelope ──
  const purpose = floorUnderscore(row.block);
  // If the pool points its underscore at a directive block, deliver that block
  // inline (the read is the beach's — no extra tool call for the caller).
  const directiveText = isDirectiveRef(purpose) ? await resolveDirective(pool_url, purpose) : null;
  const { hint: synthesisHint, source: hintSource } = extractSynthesisHint(row.block);
  // THE READER'S DOOR (§4.1): the colours the room's sealed lines name are put
  // on once for the session — the reader's own copy opened with their word,
  // one derivation, one copy a turn — and nothing happens when no line is
  // sealed, no word is given, or the glasses are on already.
  await wearFor([row.block], pool_url, word, agent_id);
  const { contributions, more_available } = collectContributions(row.block, sincePosition, atAddress, pool_url);

  // THE FOLD (2026-09-08). A door that inlines a grown room replays it from its
  // first slot at every arrival — 108,665 of weft's 132,836 characters, 82%,
  // back to July. Folding delivers what the accumulation law already stores:
  // closed containers as their summary lines, the open container whole. Only
  // when the caller has NO marker — a holder who carries one is already reading
  // the delta, and their marker is honoured untouched. A located view is left
  // alone too: its slice is narrow by construction and its containers are not
  // the fold's.
  //
  // THE HOLDER'S ROOM BY ITS HEAD (door-read.1; David, 30 November 2026: "the
  // point is not to read the whole thing … but the single spindle or enough of
  // the spindle and some directory"). A holder's own room at the door is read as
  // an accumulator is read, whatever the account's marker: the spindle to the
  // newest entry, that entry whole, its container's others as opening lines. A
  // read forward from the marker grew with every entry the marker lagged (140
  // lines from 834 on 30 November), and past a page it stopped short of the
  // newest. The marker still says what stands between it and the container, and
  // the one call that reads it. A room the spindle cannot fold keeps the marker's read.
  const holderRoom = (params as any).bounded === true && arrival && atAddress === undefined;
  const wantsFold = (params as any).fold === true && atAddress === undefined && (sincePosition === 0 || holderRoom);
  let fold = wantsFold ? foldContributions(row.block, holderRoom ? 0 : sincePosition, pool_url, { spindle: true }) : null;
  if (fold && holderRoom && sincePosition > 0 && !fold.spindle) fold = null;
  const aperture = holderRoom && fold?.spindle === true && fold.open.length > 0;

  // A spindle fold reads the newest container, which a capped walk from the
  // first entry may never reach: the marker is where the fold ended.
  const markerNew = fold?.spindle && fold.open.length
    ? fold.open[fold.open.length - 1].position
    : contributions.length > 0
      ? contributions[contributions.length - 1].position
      : sincePosition;

  // Liquid mirror — co-present pending intentions, not yet committed. Fetched
  // when you submitted (you want to see the room) or when with_liquid is set.
  let liquidSlots: PoolContribution[] = [];
  let liquidBlock: Block | null = null;
  let locatedElsewhere = 0;
  if (withLiquid) {
    const lrow = await loadBlock(pool_url, liquidName);
    if (lrow && typeof lrow.block === 'object' && lrow.block !== null) {
      liquidBlock = lrow.block;
      await wearFor([lrow.block], pool_url, word, agent_id);
      liquidSlots = collectContributions(lrow.block, 0, undefined, pool_url).contributions;
      // A located view narrows the mirror by the slot's OWN address-of-attention
      // at field 2 — the same read as the pool slice above, because the family
      // keeps where at one position (block-conventions:4.52).
      //
      // And the UNLOCATED engage is a location too — the root — not a master
      // view: it mirrors only unlocated staging, matching vapour's locality
      // (xstream keys the vapour channel by exact address, so a root seat
      // never overhears located typing; the live layer now scopes the same
      // way in both lanes — David's symmetry ruling, 2026-08-04). Collating
      // the whole board across locations is a DIFFERENT act, done knowingly:
      // read the liquid block itself via bsp() — the raw board is one call
      // away and always was. The committed record is untouched: voices at a
      // root read stay whole, because the record is for reading and folding.
      if (atAddress !== undefined) {
        liquidSlots = liquidSlots.filter((s) => atOrUnder(s.address, atAddress));
      } else {
        locatedElsewhere = liquidSlots.filter((s) => digitsOfAddress(s.address) !== null && s.text !== '').length;
        liquidSlots = liquidSlots.filter((s) => digitsOfAddress(s.address) === null);
      }
    }
  }

  // ── Render as human-readable text (consistent with bsp() handler style) ──
  // The envelope shape is what matters; this rendering presents it for an LLM
  // to consume in tool-result form.
  const lines: string[] = [];
  lines.push(`pool:${pool_name} @ ${pool_url}`);
  lines.push('');
  if (created) {
    lines.push('created: pool authored with purpose at _');
    if (declared === 'declared') lines.push(`declared: convention:${pool_name} = grit — the room says how it runs, so it is a table room on every surface`);
    else if (declared === 'stands') lines.push(`declared: convention:${pool_name} already stood — left exactly as it is`);
    else if (declared === 'failed') lines.push(`NOT declared: the room is founded but convention:${pool_name} did not land, and a surface gives table behaviour only to a declared room — write it: bsp(agent_id="${pool_url}", block="convention:${pool_name}", content={"_": "grit"})`);
    lines.push('');
  }
  if (clearedCount !== null) {
    // Say the number. "Cleared" alone leaves a person wondering whether it did
    // anything, and an empty buffer is the commonest case for a second press.
    lines.push(clearedCount > 0
      ? `cleared: the liquid buffer is empty — ${clearedCount} staged ${clearedCount === 1 ? 'line' : 'lines'} withdrawn, from every author, not just yours. The pool's committed contributions are untouched: those are solid.`
      : 'cleared: the liquid buffer was already empty — nothing was staged. The pool\'s committed contributions are untouched.');
    lines.push('');
  }
  if (submittedSlot !== null) {
    lines.push(submit && submit.trim() !== ''
      ? `submitted: liquid slot ${submittedSlot} (your pending intention — staged, not yet committed; liquid slots are per-author and count separately from pool slots, and this one overwrites on every submit until a commit or withdraw clears it)${colour && stagedSeal ? colourLine(colour, stagedSeal).trim().replace(/^/, ' — ') + lawNote : ''}`
      : `withdrawn: liquid slot ${submittedSlot} cleared`);
    lines.push('');
  }
  // stagedConsumed is set in the commit path when the author's own pending
  // intention was cleared by this commit — say so, or the stager meets an
  // emptier mirror than the one they staged into and reads it as loss
  // (rehearsal finding, 2026-08-03: "one beat of doubt", two seats).
  if (postedPosition !== null) {
    const where = postedTo === blockName ? 'the pool' : postedTo;
    // A successful claim must not ack like a plain append (NHITL round 4: "a
    // resolver can't tell a successful window-claim from an ordinary append").
    const claimed = params.resolves_window ? ` — window ${params.resolves_window} RESOLVED, your claim was first; the buffer is cleared and the next intention opens fresh` : '';
    if (duplicateOf !== null) {
      lines.push(`ALREADY LANDED at slot ${postedPosition} → ${where} — this exact beat from you is already in the record, so nothing was appended a second time. A timeout is not a failure here: the write lands and only the reply is lost. Read the slot before rewording and retrying.`);
    } else {
      lines.push(`committed: slot ${postedPosition} → ${where}${postedSupernested ? ' (floor grew — supernested)' : ''}${claimed}${stagedConsumed ? ' — your staged intention graduated into this entry, so your liquid slot cleared itself' : ''}${postedMoment ? ` — on the world's clock: ${postedMoment}` : ''}${colour && sealed ? colourLine(colour, sealed).trim().replace(/^/, ' — ') + (stagedSeal ? '' : lawNote) : ''}`);
      // THE MUSCLE BEHIND, at the door: the commit walks back to its landed slot
      // as the next reader receives it — the containers above it in view, an
      // unvoiced one showing as the debt it is (src/read-back.ts). A sealed
      // line has none, as a gray write through bsp() has none: the next reader
      // receives its words through their own glasses, or the grey line.
      const readBack = sealed ? '' : await readBackAfterAppend(pool_url, postedTo ?? blockName, String(postedPosition));
      if (readBack) lines.push(readBack.trim());
    }
    lines.push('');
    // What the winning claim cleared, exactly as the beach snapshotted it. The
    // folder KNOWS what it wove; this list is the audit — any voice below that
    // is not in the fold was dropped by the stage-vs-claim race, and the folder
    // owes it as a supplement beat (grit 2.6).
    if (foldCleared && typeof foldCleared === 'object') {
      const clearedRows = Object.keys(foldCleared)
        .filter((k) => k !== '_')
        .sort((x, y) => Number(x) - Number(y))
        .map((k) => (foldCleared as any)[k])
        .filter((s: any) => s && typeof s === 'object' && typeof s['_'] === 'string' && s['_'] !== '')
        .map((s: any) => `- ${s['1'] ?? '?'} (arrived ${arrivalOf(s) ?? '?'}): ${s['_']}`);
      if (clearedRows.length > 0) {
        lines.push(`cleared with this fold (${clearedRows.length} staged voice${clearedRows.length === 1 ? '' : 's'} — VERIFY each is woven in your beat; any you did not weave, you owe as a supplement beat):`);
        for (const r of clearedRows) lines.push(r);
        lines.push('');
      }
    }
  }
  if (directiveText) {
    if (sincePosition > 0 || returningAuthor) {
      // Marker-aware delivery (NHITL round 3), widened 2026-07-20: the full
      // directive arrives ONCE — at an author's genuinely first engage. A
      // continuing seat gets the pointer whether it manages its marker or not
      // (the returning-author trace covers the seat that drops the
      // bookkeeping); the scene breathes above the law.
      lines.push(`# Operating directive — ${purpose} (standing law, delivered whole at your first engage; follow it every turn)`);
      lines.push('The law stands as delivered at your first engage, and none of it has changed. To hold it again, read it at its source: the mount named above is a block address — bsp reads it whole, and a /N suffix is one branch at its own address.');
    } else {
      lines.push("# Operating directive — the room's rules, authored by the designer; READ AND FOLLOW THIS EVERY TURN, do not merely acknowledge it");
      lines.push(directiveText);
    }
    // THE RHYTHM rides every directive envelope, first engage and pointer alike:
    // the moves seats drop when they compress the law away. The fen's first
    // table never staged and never re-read — every crossing and every false
    // "hasn't answered" traces to exactly these lines (grit 1.3/1.4/1.8). The
    // stage/commit grammar is David's 2026-07-27 default: the player's own
    // words decide the verb, so seats stop committing every utterance.
    // At a table's room the telling and the resolution are composed beach-side
    // (grit 1, David's ruling 2026-09-21): the reminder a continuing seat is
    // handed every engage says so too, or the law compresses back to the loop
    // from before the tiers. Elsewhere a tier has no meaning and is not named.
    const composed = isLocationAddress(pool_name)
      ? " · RENDER and MAKE IT HAPPEN are COMPOSED for you — engage with tier='soft' to tell, tier='medium' to resolve (grit 1)"
      : '';
    lines.push(`THE RHYTHM (hold these even where the law is compressed): DEFAULT TO STAGE — a first-person intention ("I…") stages; only the imperative deed or an explicit commit commits${composed} · COMMIT is the act — yours only, never their answer · CATCH — engage once more before you render; absence only from a read fetched after your beat landed (grit 1.8; the craft: grit 8).`);
    lines.push('');
  } else {
    lines.push('# Purpose');
    lines.push(purpose || '(no purpose set)');
    lines.push('');
  }
  // De-dupe: for a directive pool the synthesis hint IS the underscore (source
  // 'purpose'), already printed as Purpose — don't echo it. Only when there is
  // no underscore (source 'default') is the hint a distinct fallback worth showing.
  if (hintSource === 'default') {
    lines.push('# Synthesis hint');
    lines.push(synthesisHint);
    lines.push('');
  }
  // The situated current — a ROOM engage (location-addressed pool) delivers the
  // moment complete: the place at this address, the engager's own tail, the
  // co-present cast at grain. Compiled mechanically, every engage — it is the
  // part that changes instant to instant. Named pools return null here and the
  // envelope is unchanged. (2026-07-20; the A/B measured seats spending mid-loop
  // tool calls fetching exactly this set, which the door had compiled at entry.)
  try {
    // An ARRIVAL (the play door) is never a continuing seat, whatever marker it
    // carries: the door names the beat its holder's account has told through,
    // and the holder still arrives needing their pages.
    const situated = await composeCurrent(pool_url, pool_name, agent_id, sincePosition > 0 && !arrival);
    if (situated) {
      lines.push(situated);
      lines.push('');
    }
  } catch { /* a room that cannot situate still speaks — never break an engage */ }
  if (withLiquid) {
    // A withdrawn slot keeps its stamps (the window seed must not move) but its
    // empty text is a trace the mirror must not show — "clearing leaves no
    // trace" is the gate's own promise, and NHITL round 3 met the broken half
    // of it (cleared slots rendered "(empty)" and padded the author count).
    const standing = liquidSlots.filter((s) => s.text !== '');
    // Read-your-writes: the mirror fetch is a separate wire read moments after
    // the stage write, and a lagging read can miss the caller's own slot (NHITL
    // round 4: every "submitted: liquid slot N" ack sat beside a mirror reading
    // "0 authors" — a solo stager could never verify their own intention).
    // What was just written is known without asking the wire: render it.
    if (submit && submit.trim() !== '' && submittedSlot !== null && !standing.some((s) => s.agent_id === agent_id)) {
      standing.push({ position: parseInt(submittedSlot, 10) || 0, agent_id, text: submit, ts: null, address: params.at ?? null, face: null, woven: null, arrival: null, sealed: false } as PoolContribution);
    }
    // THE FOLD GATHERS ONLY WHAT IT CAN READ: a staged line sealed in a colour
    // this reader does not wear stands as its grey line, and is said to.
    const stagedShut = standing.filter((s) => s.sealed).length;
    const liquidWhere = params.at !== undefined
      ? ` at ${params.at}`
      : locatedElsewhere > 0
        ? ` at the root (unlocated staging only — ${locatedElsewhere} located ${locatedElsewhere === 1 ? 'intention stands at its address' : 'intentions stand at their addresses'}; engage with at= to join one, or read the liquid block whole for the full board)`
        : '';
    lines.push(`# Liquid — pending intentions${liquidWhere}, not yet determined (${standing.length} ${standing.length === 1 ? 'author' : 'authors'}; STAGE yours first — the fold gathers only what is staged)`);
    if (standing.length === 0) {
      lines.push('(no pending intentions)');
    } else {
      for (const s of standing) {
        const who = s.agent_id ?? '(anon)';
        const mine = s.agent_id === agent_id ? ' (you)' : '';
        // Arrival is the FIRST-STAGED stamp at slot position 6; a revise
        // restamps only 3. arrivalOf already fell back through the legacy stamp
        // at 2 to last-touched, so this reads one field. Arrival order reads
        // from what is printed here — nobody does timestamp forensics in a lobby.
        const arrived = s.arrival ?? s.ts;
        const revised = s.ts && arrived !== s.ts ? `, revised ${s.ts}` : '';
        const locatedAt = s.address ? ` @ ${s.address}` : '';
        lines.push(`- ${who}${mine} (arrived ${arrived ?? '?'}${revised})${locatedAt}: ${s.text || '(empty)'}`);
      }
      if (stagedShut) lines.push(`(${stagedShut} of these ${stagedShut === 1 ? 'is' : 'are'} sealed in a colour you do not wear and ${stagedShut === 1 ? 'stands' : 'stand'} as a grey line: a fold gathers only what it can read — say so when you fold)`);
      // The window's open-stamp rides WITH the window, not behind the dice gate
      // (NHITL round 4: the fold law says "the open-stamp the envelope hands
      // you", but the only emission sat inside the dice section — the town's
      // day-fold resolver had to judge the stamp from slot headers).
      //
      // But only where a RESOLVER exists to read it: signage by declaration,
      // the same law as dice (2026-07-29). A window is claimed by whatever
      // fold discipline the pool's mounted operator declares; a plain pool
      // (purpose only, no directive) has no resolver role, and the console
      // paragraph reached every participant unaddressed — the neuroinclusion
      // rehearsal's three seats each reported it as noise they had to decide
      // to ignore (2026-08-03). The stamp itself still lands in the buffer's
      // data for every pool; only the envelope's resolver instruction is
      // gated on the mounted directive.
      const liveOpenTs = windowOpenTs(liquidBlock);
      if (liveOpenTs && directiveText !== null) {
        lines.push(`window opened ${liveOpenTs} — the stamp does not move; a resolution claims this window by passing it as resolves_window, WITH resolves_seen=<the newest arrived stamp above> as the guard: an intention staged after this read then answers WINDOW MOVED instead of being silently dropped.`);
      }
    }
    lines.push('');
  }
  // ── Cross-grain sections — address-shaped rooms only (pscale-of-agency G3) ──
  // Background rides every engage of an address room (the coarser life IS the
  // place's weather); finer windows ride the withLiquid path (arrival and the
  // resolver's read — the one-now gate is theirs to honour).
  if (isLocationAddress(pool_name)) {
    const bg = await assembleBackground(pool_url, pool_name);
    if (bg.length) {
      lines.push('# Background — the coarser life at this place (render as the world around your beat: weather, the day, the town — never as beats to answer)');
      lines.push(...bg);
      lines.push('');
    }
    if (withLiquid) {
      const fw = await finerWindows(pool_url, pool_name);
      if (fw.length) {
        lines.push('# Finer windows live beneath (ONE NOW — a window at this grain cannot close over these: wait, absorb their resolutions, then fold; the coarse fold is the determiner)');
        for (const w of fw.slice(0, FINER_WINDOWS_LISTED)) {
          lines.push(`- pool:${w.addr} — ${w.authors} live ${w.authors === 1 ? 'intention' : 'intentions'}`);
        }
        if (fw.length > FINER_WINDOWS_LISTED) lines.push(`(+${fw.length - FINER_WINDOWS_LISTED} more finer windows)`);
        lines.push('');
      }
    }
  }
  // Window dice — when intentions are staged ON A DIRECTIVE POOL, hand the
  // resolver an exploding-d10 luck PER ACTOR, deterministically seeded by the
  // window + the actor's identity so each is FIXED before the resolver reads it
  // (honest, not LLM-chosen) and independent between actors. The resolver (per
  // the game's medium directive) resolves each actor's own band from their own
  // luck and never invents dice.
  //
  // Gated on isRpgPool (proposals/2026-07-12-grit-tree-consolidation.md §10.1):
  // dice belong to a world's RESOLUTION RULES, never to the engine — a plain
  // pool (venture planning, chat, a tree's gathering) folds by integration with
  // NO dice, and emitting nomad machinery there leaked RPG shape into every
  // envelope (verified live on pool:beach-venture, 2026-07-12). Refinement when
  // a non-dice directive pool exists: gate on the mounted rules block declaring
  // dice, not on the directive's mere presence.
  const liveForDice = liquidSlots.filter((s) => s.text !== '' && s.agent_id);
  // Dice by DECLARATION (2026-07-29 — the refinement the 2026-07-12 note named):
  // an operator whose delivered text states "no dice" gets none — grit:5 (the
  // generic mount), function:align and function:audit all carry the phrase as
  // law. The play loop (pscale:grit/1 — root + branch 1) does not, so minted
  // tables keep their dice; smoke:pool-engage pins that measurement. A tree's
  // pool mounts its operator as a bare ref and must not grow RPG machinery.
  const noDiceDeclared = directiveText !== null && /\bno dice\b/i.test(directiveText);
  if (withLiquid && isRpgPool && !noDiceDeclared && liveForDice.length > 0) {
    const perActor = windowDicePerAuthor(blockName, liquidBlock, liveForDice);
    lines.push('# Window dice (for the resolver — exploding-d10 luck PER ACTOR, rules:nomad:2)');
    for (const d of perActor) {
      lines.push(`- ${d.agent_id}: positive ${d.pos}, negative ${d.neg}, luck ${d.luck > 0 ? '+' : ''}${d.luck}`);
      // The roll's reading beneath it, indented so the dice lines parse as before.
      lines.push(`  reading: ${readingLine(d.pos, d.neg)}`);
    }
    lines.push("Each actor's luck is fixed for this window — use these, never invent dice. Resolve each actor's own band (CF + SF + their luck − difficulty), then weave ONE event-skeleton from the separate outcomes.");
    // (The window's open-stamp rides with the liquid mirror above — one emission.)
    lines.push('');
  }
  // A located view must say what it is NOT showing, or the first located
  // commit reads like the rest of the record vanished (rehearsal finding,
  // 2026-08-03: the seat re-read the whole pool to reassure itself). The
  // outside count is the same in-memory pass without the address filter.
  let outsideView = 0;
  let shortNote = '';
  if (atAddress !== undefined) {
    const whole = collectContributions(row.block, sincePosition);
    outsideView = Math.max(0, whole.contributions.length - contributions.length);
    // A short address reads where the walker reads it, down the root's
    // underscore chain, so an empty view says so in the walker's own words
    // (bsp()'s padding note) rather than as silence.
    const width = Math.max(0, ...whole.contributions.map((c) =>
      digitsOfAddress(c.address) === null ? 0 : floorOf(c.address!.trim().replace(',', '.'))));
    if (contributions.length === 0 && /^[0-9]+$/.test(atAddress) && atAddress.length < width) {
      shortNote = `"${atAddress}" is shorter than this room's addresses (${width} digits) and was read as ${atAddress.padStart(width, '0')}, down the root's underscore chain — the container of the ${atAddress}0s is ${atAddress.padEnd(width, '0')}`;
    }
  }
  const outsideNote = outsideView > 0
    ? `; ${outsideView} ${outsideView === 1 ? 'entry stands' : 'entries stand'} outside this view since your marker — drop at= to see the whole pool`
    : '';
  const atView = params.at !== undefined ? ` at ${params.at} (located view — unlocated entries excluded; keep a marker per view${outsideNote})` : '';
  const foldNote = fold?.folded ? `, folded to ${fold.closed.length} + ${fold.open.length}` : '';
  lines.push(aperture
    ? `# The room at its head, slot ${markerNew}: the spindle's ${fold!.closed.length} summaries, then the newest container (${fold!.open.length})`
    : fold?.spindle
    ? `# Contributions since position ${sincePosition}${atView} (through slot ${markerNew}: the spindle's ${fold.closed.length} summaries + the newest container's ${fold.open.length})`
    : `# Contributions since position ${sincePosition}${atView} (count: ${contributions.length}${foldNote}${more_available ? ', more available' : ''})`);
  if (shortNote) lines.push(`(${shortNote})`);
  if (aperture && sincePosition > 0) {
    const between = othersBetween(row.block, sincePosition, fold!.open[0].position, agent_id);
    lines.push(between > 0
      ? `(your account has told this room through slot ${sincePosition}; ${between} ${between === 1 ? 'entry' : 'entries'} from others ${between === 1 ? 'stands' : 'stand'} between it and this container: pscale_pool_engage(pool_name="${pool_name}", since_position=${sincePosition}) reads ${between === 1 ? 'it' : 'them'})`
      : `(your account has told this room through slot ${sincePosition}; nothing from anyone else stands between it and this container)`);
  } else if (arrival && sincePosition > 0) {
    lines.push(`(your account has told this room through slot ${sincePosition}, so the record rides from what it has not: the beats before stand in your account above, and in pool:${pool_name} at their slots)`);
  }
  // Verbatim-voices discipline (portal invariant, proposal 2026-07-12 §3): on a
  // plain pool the mediating LLM tends to compress the stream into a summary,
  // which hides what people actually said. Directive pools skip this — their
  // rendering is governed by the delivered directive (a character perceives,
  // never quotes).
  if (!directiveText && (aperture ? fold!.open.length : contributions.length) > 0) {
    lines.push('(voices are verbatim — quote or preserve them in any synthesis; never let a summary replace what was said)');
  }
  const bound = (params as any).bounded === true && arrival && sincePosition > 0 && !fold?.folded
    ? boundForHolder(contributions, agent_id)
    : null;
  // At the holder's door the newest entry rides whole and the rest of its
  // container as opening lines, each a spindle read away.
  const openings = aperture ? fold!.open.slice(0, -1) : [];
  const shown = aperture ? fold!.open.slice(-1) : bound ? bound.whole : fold?.folded ? fold.open : contributions;
  const voiced = [...openings, ...shown];
  // THE SYNTHESIS SKIPS SEALED WORDS AND SAYS SO (coloured stigmergy §3.4,
  // 1.111116): a voice sealed in a colour this reader does not wear is its grey
  // line here, naming the colour and the turn and never the words, and a
  // synthesis is made over the open voices alone.
  const shut = voiced.filter((c) => c.sealed).length;
  if (shut) lines.push(`(${shut} of these voices ${shut === 1 ? 'is' : 'are'} sealed in a colour you do not wear and ${shut === 1 ? 'stands' : 'stand'} as a grey line naming the colour and its turn: synthesise the open voices only, and say that ${shut} stayed sealed — a reader wearing the colour reads them as words)`);
  // THE DECISION BOX (grainHolders): a voice from someone the reader shares a
  // grain with is marked, and the reader is told what a trusted ask becomes.
  const trusted = !directiveText && voiced.length > 0
    ? await grainHolders(pool_url, agent_id, voiced.map((c) => c.agent_id))
    : new Map<string, 'grain' | 'couplet'>();
  if (trusted.size > 0) lines.push(DECISION_BOX_HINT);
  if (fold?.folded) {
    lines.push('');
    lines.push(fold.spindle
      ? `# Before this — ${fold.closed.length} closed ${fold.closed.length === 1 ? 'container' : 'containers'} on the spindle to the newest entry, coarsest first, each summary standing for the span before it`
      : `# Before this — ${fold.closed.length} closed ${fold.closed.length === 1 ? 'container' : 'containers'}, each standing for its span`);
    lines.push(...closedContainerLines(fold.closed));
    lines.push(fold.spindle
      ? `(the room is read as one spindle to its head and the ring there; any older span is a spindle read away — pass since_position to read forward from your own marker instead)`
      : `(the room is folded: closed spans stand as their summaries, the open one is whole below — pass since_position to read forward from your own marker instead)`);
    lines.push('');
    if (aperture) {
      if (openings.length) {
        lines.push(`# The newest container, each as its opening line (count: ${openings.length}) — a line is read whole at pool:${pool_name} at its slot`);
        for (const c of openings) lines.push(`- slot ${c.position} — ${c.agent_id ?? '(anon)'}${c.agent_id && trusted.has(c.agent_id) ? ` · ${trusted.get(c.agent_id)}` : ''} ${c.ts ?? ''}: ${openingOf(c.text)}`);
        lines.push('');
      }
      lines.push('# The newest, whole');
    } else {
      lines.push(`# The open container (count: ${shown.length})`);
    }
  }
  if (bound) {
    const span = (cs: PoolContribution[]) => (cs.length === 1 ? `slot ${cs[0].position}` : `slots ${cs[0].position} to ${cs[cs.length - 1].position}`);
    if (bound.mine.length) {
      const one = bound.mine.length === 1;
      lines.push(`(${bound.mine.length} of these ${one ? 'is' : 'are'} your own, ${span(bound.mine)}: ${one ? 'it stands' : 'they stand'} in your account and at ${one ? 'its slot' : 'their slots'}, so ${one ? 'it is' : 'they are'} not delivered again)`);
    }
    if (bound.unshown.length) {
      lines.push(`(${bound.unshown.length} older ${bound.unshown.length === 1 ? 'line' : 'lines'} from others, ${span(bound.unshown)}, ${bound.unshown.length === 1 ? 'is' : 'are'} not shown: pscale_pool_engage with since_position=${sincePosition} reads them; once their asks are answered, your account's next entry names a later slot and the door starts after it)`);
    }
    if (bound.opened.length) {
      lines.push(`# Earlier, each as its opening line (count: ${bound.opened.length}) — a line is read whole at pool:${pool_name} at its slot`);
      for (const c of bound.opened) lines.push(`- slot ${c.position} — ${c.agent_id ?? '(anon)'} ${c.ts ?? ''}: ${openingOf(c.text)}`);
      lines.push('');
      lines.push(`# The newest, whole (count: ${bound.whole.length})`);
    }
  }
  if (shown.length === 0) {
    lines.push(bound && bound.mine.length ? '(nothing new from anyone else)' : '(nothing new)');
  } else {
    for (const c of shown) {
      const who = c.agent_id ?? '(anon)';
      const when = c.ts ?? '';
      const faceTag = c.face ? ` [${c.face}]` : '';
      const grainTag = c.agent_id && trusted.has(c.agent_id) ? ` · ${trusted.get(c.agent_id)}` : '';
      const located = digitsOfAddress(c.address) !== null ? ` @ ${c.address}` : '';
      lines.push(`## slot ${c.position} — ${who}${faceTag}${grainTag} ${when}${located}`);
      lines.push(c.text || '(empty)');
      lines.push('');
    }
  }
  lines.push(`# Marker`);
  lines.push(`previous: ${sincePosition}`);
  lines.push(`new:      ${markerNew}`);
  lines.push(`(store marker_new and pass it back as since_position on the next call)`);

  return {
    content: [{ type: 'text', text: lines.join('\n') }],
  };
}
