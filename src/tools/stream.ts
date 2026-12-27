/**
 * pscale_stream_engage — the VLS envelope over a spine-mirror-tree family.
 *
 * A STREAM STORES NOTHING. That one sentence is the whole difference from a
 * pool, and it is why this is a separate primitive rather than a flag on the
 * old one. A pool owns two blocks (the spool it appends to, and the liquid
 * buffer it overwrites); a stream owns none. It composes over a family that
 * already exists — spine:<field>, the <field>:<handle> mirrors, and the bare
 * <field> fold — so it cannot drift from them, cannot become a rival source of
 * truth, and needs no lock of its own.
 *
 * The V-L-S it renders (David's model, on record since 2026-07-29 in
 * proposals/2026-07-29-family-form-biome-audit.md §1):
 *
 *   V   who is present at the address (out of band; not this primitive's job)
 *   L   every mirror's reading AT the attended address, listed side by side,
 *       attributed, each sovereign to its owner. There is no buffer: a mirror
 *       is revisable by its holder forever, so STAGE AND COMMIT COLLAPSE INTO
 *       ONE ACT — `say`. That collapse is the point.
 *   S   the fold at that address, under the operator's law. COMPUTED, never
 *       stored, unless someone asks to keep it (tree:3 — "recomputed on
 *       demand, a READ, never a write-merge").
 *
 * The primitive never synthesises. It assembles the concatenation — the
 * SNAPSHOT, which is useful with no LLM in the room at all — and delivers the
 * operator's law beside it. The calling mind does the synthesis, exactly as
 * each reader of a pool produces their own. No central resolver, here either.
 *
 * WHERE A FOLD GOES, when it is kept (`keep`):
 *   personal    → tree:<field>:<handle>, at the SAME address — the holder's own
 *                 tree of syntheses, latest-standing and revisable like a
 *                 mirror, superseded by the next fold of the same point
 *                 (settled 2026-08-15, proposals/2026-08-15-personal-tree-
 *                 and-fold-homes.md; supersedes the history:<handle> journal
 *                 destination that #247's salvage rider first landed — a keep
 *                 that matters as a MOMENT may still leave a pointer in
 *                 history:<handle>, by the holder's own hand, and losslessness
 *                 when wanted is the archive convention, never accumulation).
 *   collective  → the bare name <field>, at the SAME address, because the fold
 *                 block is address-aligned with its spine (tree:4.1, tree:8;
 *                 battery × state-of-play is the live pair). Endorsed by
 *                 pointer, never a gate — anyone may write a better one.
 *
 * CADO — four faces, and EACH IS A FULL V-L-S LOOP rather than a permission
 * level. They differ only in which block the fold lands in, and each face's
 * liquid is that face's mirrors OF the block it folds into, so all four are
 * the same shape on one address space:
 *
 *   C  beach-venture:<handle>          → beach-venture      (the venture lived)
 *   A  spine:beach-venture:<handle>    → spine:…            (the objectives)
 *   D  function:beach-venture:<handle> → function:…         (this law)
 *   O  view:beach-venture:<handle>     → view:…             (cards, links out)
 *
 * Observer's INPUT is the Character fold — the venture's latest account of
 * itself — and its solid is a card carrying a LINK to where the output now
 * lives, outside. That is what makes O the venture's boundary rather than
 * another room inside it, and it is why O never fitted a "renders S" reading:
 * it has its own liquid and its own participants like every other face.
 *
 * THE OPERATOR IS THE CENTRAL BLOCK of a family — function:<field> — and it
 * names its own parts: the spine it governs, how mirrors are written, how each
 * face folds and where. The reference runs operator → family, never the
 * reverse. A generic operator (function:audit) carries no content addresses,
 * so a family running one says so in a bare reference at its own operator's
 * underscore, followed a single hop.
 *
 * Nothing here touches pool.ts, liquid buffers, windows, dice, or any RPG
 * path. The RPG keeps pscale_pool_engage unchanged; if streams prove out, that
 * molecule migrates afterwards and the pool becomes legacy — deliberately, not
 * by drift.
 */

import { z } from 'zod';
import { Block, writeAt, readAt, floorDepth, parseSpindle } from '../bsp.js';
import { loadBlock, loadBspShape, loadLaw, carriedCall, saveBlock, loadBeachIndex, guardStore, refuseKeyInPayload, DEFAULT_BEACH, type BlockRow } from '../db.js';
import { formatBorn, fullWidthAddress } from '../bsp-fn.js';
import { momentToAddress, voiceAddress, addressToSpan, TEMPORAL_FLOOR, readHumanTime, readHumanDay, readHumanSpan, SPAN_MAX_DAYS, spanInPlace, wallClock, wallDay, DAY_PARTS } from '../temporal.js';
import { clockTable, composeClockMedium, composeClockHard, composeClockSoft, CLOCK_FIELD } from './clock.js';
import { publishPlay } from '../flow-play.js';
import { wireStore } from '../genus.js';
import { nameAtTheDoor, noteLook, reflect, noteSay, noteNames, laneNamed, behind, lanesUp, kin, BEAT_MS, LOOKS_WINDOW_MS, type Standing } from '../looks.js';
import { rideOrientation } from '../orientation.js';
import { followsOf, lensLaw, lensVoice, composeLensMedium } from './lens.js';
import { raised, nodeAt, linesAt, dotted, type CrossLine } from '../cross.js';
import { atTheDoor, doorHere, mintedLine, isDoorRefusal, refusedAtDoor, type Door } from '../pass.js';
import { handOf } from '../looks.js';
import { colourBlockName, isGrayEnvelope, type GrayEnvelope } from '../keys.js';
import { sealer, colourLine, colourOfLaw, voicedIn, wearFor, readSeal, type Sealed } from '../colour.js';

// ── Helpers (local by intent — importing pool.ts for three small functions
//    would tie this clean surface to the one it exists to stand beside) ──

/** A bare block reference: one token, no whitespace, naming a block (and
 *  optionally one branch after a slash). Anything with a space is prose — a
 *  human pointer, delivered as itself. Same discrimination the pool's mount
 *  makes; kept local so the two surfaces stay independent. */
export function isBareRef(s: unknown): s is string {
  return typeof s === 'string' && s.trim() !== '' && !/\s/.test(s.trim()) && s.trim().length < 120;
}

/** A law as a reader receives it: the root line, then each branch's own line. */
function renderLaw(target: unknown): string | null {
  const parts: string[] = [];
  const head = voiceOf(target);
  if (head) parts.push(head);
  if (target && typeof target === 'object') {
    for (const k of Object.keys(target as object).filter((k) => /^[1-9]$/.test(k)).sort()) {
      const t = voiceOf((target as Record<string, unknown>)[k]);
      if (t) parts.push(`[${k}] ${t}`);
    }
  }
  return parts.length ? parts.join('\n') : null;
}

/** THE LAW A FAMILY'S READER RECEIVES — the operator's own, or the generic law
 *  its underscore names as a bare reference, followed one hop and no further
 *  (strata 2.21). `load` reads a block at the family's beach. The stream door
 *  delivers this, and pscale://compound-test holds any door to it. */
export async function operatorLaw(
  opName: string,
  own: Block,
  load: (name: string) => Promise<unknown>,
): Promise<{ mounted: string | null; resolved: boolean; text: string }> {
  const root = voiceOf(own);
  if (root && isBareRef(root)) {
    // Delegation to a generic operator, one hop, no further.
    const mounted = root.trim();
    const [refBlock, refBranch] = mounted.split('/');
    const g = await load(refBlock).catch(() => null);
    const generic = g && typeof g === 'object' ? renderLaw(refBranch ? (g as Record<string, unknown>)[refBranch] : g) : null;
    return generic
      ? { mounted, resolved: true, text: `${opName} → ${mounted} —\n${generic}` }
      : { mounted, resolved: false, text: `${opName} names ${mounted} as its law, and that block did not resolve at this beach` };
  }
  return { mounted: null, resolved: true, text: `${opName} —\n${renderLaw(own) ?? '(the operator stands empty)'}` };
}

/** The text a node presents: a leaf string is itself, an object speaks through
 *  its underscore. Null when the position is unvoiced — which is SILENCE, and
 *  silence at an address is honest absence (tree:5e), never a gap to fill.
 *  A line whose words are sealed in a colour — the envelope standing as the
 *  node, or one zero deeper at its underscore (coloured stigmergy §2.3) —
 *  speaks as its words through the colours the session wears at `origin`,
 *  else as the grey line naming its colour and turn, never as its ciphertext. */
export function voiceOf(node: unknown, origin?: string): string | null {
  if (typeof node === 'string') return node.trim() === '' ? null : node;
  const seal = readSeal(node, origin);
  if (seal) return seal.text;
  if (node && typeof node === 'object') {
    const u = (node as Record<string, unknown>)['_'];
    if (typeof u === 'string' && u.trim() !== '') return u;
  }
  return null;
}

/** Re-emit an address for a target block's own floor. Correspondence across
 *  blocks is by PSCALE, never by walk depth (whetstone:7): the spine may have
 *  supernested past a mirror that carries one entry, so the same coordinate is
 *  a different digit-string in each. Right-pad rather than formatAddress —
 *  the canonical emitter under-pads above floor 1 (pool.ts carries the same
 *  note and the same fix; correcting the emitter is Python-first). */
export function emitFor(digits: string[], block: Block): string {
  return digits.join('').padEnd(floorDepth(block), '0');
}

/** A block a keep writes into, off the clock: raised to the spine's floor on the
 *  beach first when it was born lower (src/cross.ts), and the address it takes. */
async function atSpineFloor(origin: string, name: string, block: Block, digits: string[], spineFloor: number, secret?: string): Promise<{ block: Block; addr: string }> {
  if (spineFloor === TEMPORAL_FLOOR) return { block, addr: emitFor(digits, block) };
  let b = block;
  if (floorDepth(b) < spineFloor) {
    b = raised(b, spineFloor);
    await saveBlock(origin, name, b, { spindle: '', secret });
  }
  const extra = floorDepth(b) - spineFloor;
  return { block: b, addr: extra > 0 ? Array(extra).fill('0').concat(digits).join('') : emitFor(digits, b) };
}

/** The ladder: every ancestor's voicing from the coarsest rung down to the
 *  attended one, which is what makes a located read self-contextualising —
 *  the reader arrives already holding why this address matters. This is the
 *  line-of-sight view, and on a temporal spine it is literally today at the
 *  bottom and the decade at the top. */
export function ladderOf(spine: Block, digits: string[]): { pscale: number; addr: string; text: string | null; stamp?: string }[] {
  const floor = floorDepth(spine);
  const rungs: { pscale: number; addr: string; text: string | null; stamp?: string }[] = [];
  let node: unknown = spine;
  for (let i = 0; i < digits.length; i++) {
    const key = digits[i] === '0' ? '_' : digits[i];
    // An appended entry's digits are its fields — its arrival stamp at 3 —
    // never rungs: beneath a thread's registry line the knots are in the
    // mirrors, and the stamp is not a line at option 3.
    const entry = !!entryStamp(node);
    if (!node || typeof node !== 'object' || entry) { node = null; }
    else { node = (node as Record<string, unknown>)[key]; }
    // THE AGE WHERE THE BEACH KEEPS A TIME (function:thread 4): an appended
    // entry, as a thread's registry line is, carries the stamp it landed with.
    const stamp = entryStamp(node);
    rungs.push({
      pscale: floor - (i + 1),
      addr: digits.slice(0, i + 1).join('').padEnd(floor, '0'),
      text: voiceOf(node),
      ...(stamp ? { stamp } : {}),
    });
  }
  return rungs;
}

/** The arrival stamp an appended entry carries at its field 3, or null. */
function entryStamp(node: unknown): string | null {
  const s = node && typeof node === 'object' ? (node as Record<string, unknown>)['3'] : null;
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(s) ? s : null;
}

/** Trim for the ladder's upper rungs — the ancestors are context, not the
 *  read; the attended rung is delivered whole. */
export function clip(s: string, n: number): string {
  return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…';
}

/** Named rungs — the register law made usable. A human says "today", never a
 *  ten-digit number, so the door accepts the WORD and truncates the computed
 *  moment to that rung (trailing zeros are the floor-width padding the parser
 *  strips, so the truncation round-trips exactly). 'now' is the beat, which is
 *  finer than most fields are ever voiced at — which is why the coarser words
 *  exist and why 'today' is the one a venture ladder usually wants. */
export const NAMED_RUNGS: Record<string, number> = {
  now: 10, beat: 10, gathering: 9, hour: 9,
  today: 8, day: 8, week: 7, month: 6,
  season: 5, quarter: 5, year: 4,
};

/** A named rung → the address of the moment truncated to it; a TIME as a
 *  person says it ('16:00 Europe/London', '4pm tomorrow Europe/London') → the
 *  beat it falls in (temporal.ts readHumanTime); a DAY as a person says it
 *  ('tomorrow', 'Tuesday Europe/London', '2026-10-13') → that day
 *  (readHumanDay). Null when the words are none of these, so an ordinary
 *  digit address falls through. */
export function namedRungAddress(word: string, when: Date): string | null {
  const keep = NAMED_RUNGS[word.trim().toLowerCase().replace(/^this\s+/, '')];
  if (!keep) {
    const t = readHumanTime(word, when);
    if (t && 'address' in t) return t.address;
    return readHumanDay(word, when);
  }
  const full = momentToAddress(when);
  return full.slice(0, keep).padEnd(full.length, '0');
}

/** Voicing an address REPLACES THE WORDS AND KEEPS THE STRUCTURE. writeAt ends in
 *  a bare `node[key] = value`, so voicing a node that carries children used to
 *  flatten it — the words landed and every sub-address beneath went with them.
 *  That is wrong wherever a family keeps anything under an address: a stamp, a
 *  reader's own marker, a sub-branch. Saying again replaces WHAT WAS SAID, never
 *  the shape it was said into.
 *
 *  Byte-identical wherever nothing stands beneath: an absent or string node still
 *  takes a bare string, so a family with no substructure is untouched. Only a node
 *  that is already an object merges, and only its `_` moves. bsp.ts is not
 *  involved — walker, parser and address invariant are exactly as they were; this
 *  is composition at the caller. */
export function voicedValue(existing: unknown, text: string): unknown {
  return (existing && typeof existing === 'object' && !Array.isArray(existing))
    ? { ...(existing as Record<string, unknown>), _: text }
    : text;
}

/** THE LANE — a hand that runs several sessions at once keeps ONE mirror, and
 *  each lane spoke at its own digit beneath the beat: at='now.8'. The word is
 *  the beat (a named rung that reaches the floor) and the digit after the point
 *  is the lane. Since 2026-10-12 (proposals/2026-10-12-the-now-at-the-second) a
 *  line on the moving now lands at ITS INSTANT beneath the beat — the minute,
 *  the breath, the second — so sessions never share a cell; the lane form is
 *  still accepted, and its digit no longer addresses anything. Null for
 *  anything else — a digit address with a fraction keeps its own meaning. */
export function laneOf(at: string): { rung: string; lane: string } | null {
  const m = /^\s*(.+?)\.([1-9])\s*$/.exec(at);
  if (!m) return null;
  const word = m[1].trim().toLowerCase().replace(/^this\s+/, '');
  return NAMED_RUNGS[word] === TEMPORAL_FLOOR ? { rung: m[1].trim(), lane: m[2] } : null;
}

/** A turn beneath a beat, in the shape the torus law keeps (function:torus-mirror
 *  1.2) and liquid keeps (block-conventions 4.51): the line as it stands, 6 the
 *  instant of arrival, 3 the instant of the latest revision. Saying again in the
 *  same beat revises the line and 3, and keeps 6. */
export function turnValue(existing: unknown, text: string | GrayEnvelope, iso: string): Record<string, unknown> {
  const prev = existing && typeof existing === 'object' && !Array.isArray(existing) ? (existing as Record<string, unknown>) : {};
  return { ...prev, _: text, 6: typeof prev['6'] === 'string' ? prev['6'] : iso, 3: iso };
}

/** The stamped turns standing beneath a node: digit children that speak and
 *  carry an instant at 3. A scalar child is a field of an entry, never a lane,
 *  and an unstamped child is ordinary substructure — neither is read as a turn.
 *  `shut` marks a turn sealed in a colour the session does not wear. */
export function turnsOf(node: unknown, prefix = '', origin?: string): { lane: string; text: string; ms: number; shut?: boolean }[] {
  if (!node || typeof node !== 'object' || Array.isArray(node)) return [];
  const found: { lane: string; text: string; ms: number; shut?: boolean }[] = [];
  for (const k of Object.keys(node as object)) {
    if (!/^[1-9]$/.test(k)) continue;
    const c = (node as Record<string, unknown>)[k];
    if (!c || typeof c !== 'object' || Array.isArray(c)) continue;
    const text = voiceOf(c, origin);
    const ms = Date.parse(String((c as Record<string, unknown>)['3'] ?? ''));
    if (text && Number.isFinite(ms)) found.push({ lane: prefix + k, text, ms, ...(readSeal(c, origin)?.shut ? { shut: true } : {}) });
    // Beneath the beat the turns stand at their instants — a minute, a breath,
    // a second deep — and two sessions in one second stand one beneath the
    // other; the label is the digits walked to the turn.
    found.push(...turnsOf(c, prefix + k, origin));
  }
  return found;
}

/** How long ago, in the fewest words. */
export function agoWords(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 20) return 'just now';
  if (sec < 90) return `${sec}s ago`;
  return `${Math.round(sec / 60)}m ago`;
}

/** THE TWO AGES OF A LINE on the moving now: how long ago it was said, and whether its
 *  mind is still at work, which the line cannot tell (David, 2026-12-27: a session that
 *  is open is not a mind that is thinking). At work is a call here within the
 *  reflection's own window, and is said of the chat where its connection holds several
 *  lanes; null where this router has not seen the lane. */
export function agesOf(saidMs: number, lane: Pick<Standing, 'seen' | 'shared'> | null, nowMs: number): string {
  const said = nowMs - saidMs;
  if (!lane || said <= LOOKS_WINDOW_MS) return agoWords(said);
  const seen = nowMs - lane.seen, its = lane.shared ? 'its chat ' : '';
  if (seen <= LOOKS_WINDOW_MS) return `${agoWords(said)}; ${its}at work ${agoWords(seen)}`;
  return `${agoWords(said)}; ${said - seen < 20_000 ? 'quiet since' : `${its}last seen ${agoWords(seen)}`}`;
}

/** Does this family's law find who is live by the clock? Its 2 then opens THE READ — who
 *  is live (function:torus-mirror 2): a read at now opens the mirrors a live line can
 *  stand in and no other, never every mirror anyone ever kept. */
export function liveLaw(op: Block | null): boolean {
  return /^\s*THE READ — who is live\b/i.test(voiceOf((op as Record<string, unknown> | null)?.['2']) ?? '');
}
/** A say costs the same among a thousand as among ten: it opens this many mirrors and
 *  lays out this many lines, the reader's own hand first, then the hands it holds a bond
 *  with, then whoever spoke last, and the rest are a number. */
const LIVE_READ = 40;
const LIVE_SHOWN = 50;
/** Another hand's mirror as far as a read at now goes: the gatherings these beats stand in,
 *  laid on the clock. A mirror is never emptied, so whole it is every line its hand ever
 *  said (1.1 MB for weft's after a hundred days). But the beach takes it whole from its
 *  store for each part it is asked for, so it is asked for a gathering's nine beats at
 *  once, which is one part or two, and never for a beat at a time. */
async function mirrorAt(origin: string, name: string, beats: string[]): Promise<Block | null> {
  const mb = bornAt('', TEMPORAL_FLOOR);
  const parts = [...new Set(beats.map((b) => b.slice(0, TEMPORAL_FLOOR - 1).padEnd(TEMPORAL_FLOOR, '0')))];
  const nodes = await Promise.all(parts.map((p) => loadBspShape(origin, name, p, null).catch(() => null)));
  nodes.forEach((n, i) => { if (n !== null && n !== undefined) writeAt(mb, parts[i], n); });
  return mb;
}

/** What one mirror says at a beat: its turns, if it keeps stamped ones there,
 *  else its voicing. On the MOVING now (prevNode given) a line is live for one
 *  beat's width from its own instant, so a turn said in the beat before, and a
 *  voicing in a mirror last written within that width, are carried across the
 *  edge — two minds a minute apart are not parted by where the clock's cell
 *  fell (function:torus-mirror 2: each live mirror is read at the beat of its
 *  own last touch). Every turn is its own utterance at its own instant, so
 *  none is dropped as a double. Pure. */
export function mirrorAtBeat(
  node: unknown,
  prevNode: unknown,
  nowMs: number,
  cellMs: number,
  touchedMs: number,
  origin?: string,
): { lanes: { lane: string; text: string; ms: number; shut?: boolean }[]; voicing: string | null; voicingMs: number | null; voicingShut: boolean } {
  const lanes = turnsOf(node, '', origin);
  const fresh = Number.isFinite(touchedMs) && nowMs - touchedMs >= 0 && cellMs > 0 && nowMs - touchedMs < cellMs;
  let voicing = voiceOf(node, origin);
  let voicingShut = readSeal(node, origin)?.shut === true;
  let voicingMs: number | null = voicing && fresh ? touchedMs : null;
  if (prevNode !== undefined && prevNode !== null && cellMs > 0) {
    const turns = turnsOf(prevNode, '', origin);
    lanes.push(...turns.filter((t) => nowMs - t.ms < cellMs));
    if (!voicing && lanes.length === 0 && fresh) {
      // The words of a turn stand and go with it, whatever else its hand has written since.
      const pv = voiceOf(prevNode, origin);
      if (pv && !turns.some((t) => t.text === pv)) { voicing = pv; voicingMs = touchedMs; voicingShut = readSeal(prevNode, origin)?.shut === true; }
    }
  }
  lanes.sort((a, b) => b.ms - a.ms);
  return { lanes, voicing, voicingMs, voicingShut };
}

/** A FAMILY'S NEWEST LINE BEFORE AN ADDRESS (keel at pool:weft 1288, at David's 'Poke weft
 *  yes'): in one mirror on the clock, the latest line standing at an address earlier than the
 *  attended one, neither above it nor beneath it, a beat's newest turn standing for the beat —
 *  so a read at an empty beat can say where the family last spoke, and a silence here is never
 *  taken for the family's absence. Pure; null when the mirror holds nothing earlier. */
export function newestBefore(mb: Block, digits: string[], origin?: string): { addr: string; text: string } | null {
  if (floorDepth(mb) !== TEMPORAL_FLOOR) return null;
  const here = digits.join('').padEnd(TEMPORAL_FLOOR, '0');
  let best: { addr: string; text: string } | null = null;
  const walk = (node: unknown, path: string) => {
    if (!node || typeof node !== 'object' || Array.isArray(node) || isGrayEnvelope(node)) return;
    for (const k of Object.keys(node as object)) {
      const child = (node as Record<string, unknown>)[k];
      // a digit 0 on the way down (the century of 2026) walks through an underscore that holds
      // children; the root's own underscore is the mirror's opening line, never a dated one
      const d = /^[1-9]$/.test(k) ? k
        : k === '_' && path.length > 0 && child && typeof child === 'object' && !Array.isArray(child) && !isGrayEnvelope(child) && !isGrayEnvelope(node) ? '0'
        : null;
      if (!d) continue;
      const p = path + d;
      const related = here.startsWith(p) || p.startsWith(digits.join(''));
      const addr = p.padEnd(TEMPORAL_FLOOR, '0');
      if (!related && addr < here) {
        const turns = p.length === TEMPORAL_FLOOR ? turnsOf(child, '', origin) : [];
        const text = turns.length ? turns.sort((a, b) => b.ms - a.ms)[0].text : voiceOf(child, origin);
        if (text && (!best || addr > best.addr)) best = { addr, text };
      }
      if (p.length < TEMPORAL_FLOOR) walk(child, p);
    }
  };
  walk(mb, '');
  return best;
}

// ── A SPAN — every beat two times touch (temporal.ts readHumanSpan) ──
//
// The availability family's read and write (function:availability, founded
// 2026-10-10): a holder's own LLM says each calendar block at its span and the
// line lands on every beat the span touches; a reader asks for a span and gets
// every mirror's lines across it, on the asker's own clock. Any family on the
// clock may be read this way; nothing here is particular to one.

/** The finest rung holding every beat of a span — the beats' shared prefix,
 *  padded to the floor: the day, for a span inside one day. A keep at a span
 *  lands here. */
export function spanRung(beats: string[]): string {
  const a = beats[0], b = beats[beats.length - 1];
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  return a.slice(0, i).padEnd(a.length, '0');
}

/** ONE HAND'S SAYS TO ONE MIRROR, ONE AFTER ANOTHER. A say rebuilds the node it
 *  lands in from the mirror as its call read it, and the beach keeps a block
 *  whole, so two says at once to one mirror kept only the later — and an LLM
 *  syncing a calendar fires its blocks together, as two lanes of one hand say
 *  at the same beat. The door holds them in line, per mirror; a say that
 *  waited reads the mirror afresh once the one before it has landed. Per
 *  router process, which is where one session's calls arrive. */
const inLine = new Map<string, Promise<unknown>>();
export async function oneAtATime<T>(key: string, act: (waited: boolean) => Promise<T>): Promise<T> {
  const prior = inLine.get(key);
  const run = (prior ?? Promise.resolve()).catch(() => undefined).then(() => act(!!prior));
  inLine.set(key, run);
  try { return await run; } finally { if (inLine.get(key) === run) inLine.delete(key); }
}

/** The clock day a beat falls on, as its own address (the day's two zeros). */
const dayOf = (beat: string): string => `${beat.slice(0, 8)}00`;

/** The rung an address of the clock stands at, by its walk depth (pscale://sundial 2). */
const RUNG_AT: Record<number, string> = { 4: 'year', 5: 'season', 6: 'month', 7: 'week', 8: 'day', 9: 'gathering', 10: 'beat' };

/** A line a mirror keeps whose period touches a span: its rung, its address,
 *  the period it covers and the holder's words. */
export interface SpanLine { rung: string; addr: string; start: number; end: number; text: string; shut?: boolean }

/** What one mirror holds across a span: EVERY LINE WHOSE PERIOD TOUCHES IT,
 *  coarse to fine — the year, season, month, week and day the span stands in,
 *  each gathering it crosses, and its beats as runs (consecutive beats saying
 *  the same thing are one block, from the first beat's start to the last one's
 *  end). A line at a rung is said at that rung's grain, so a 'busy' said at a
 *  day covers the whole day; reading the words is the reader's. Pure. */
export function acrossOf(mb: Block, beats: string[], origin?: string): { lines: SpanLine[] } {
  const lines: SpanLine[] = [];
  const seen = new Set<string>();
  const shutAt = (node: unknown) => (readSeal(node, origin)?.shut ? { shut: true } : {});
  for (let depth = 4; depth <= 9; depth++) {
    for (const beat of beats) {
      const p = beat.slice(0, depth);
      if (seen.has(p)) continue;
      seen.add(p);
      const addr = p.padEnd(10, '0');
      const node = readAt(mb, emitFor(p.split(''), mb));
      const text = voiceOf(node, origin);
      if (!text) continue;
      const { start, end } = addressToSpan(addr);
      lines.push({ rung: RUNG_AT[depth], addr, start: start.getTime(), end: end.getTime(), text, ...shutAt(node) });
    }
  }
  let open: SpanLine | null = null;
  for (const beat of beats) {
    const node = readAt(mb, emitFor(beat.split(''), mb));
    const text = voiceOf(node, origin);
    const { start, end } = addressToSpan(beat);
    if (text && open && open.text === text) open.end = end.getTime();
    else if (text) { open = { rung: 'beat', addr: beat, start: start.getTime(), end: end.getTime(), text, ...shutAt(node) }; lines.push(open); }
    else open = null;
  }
  return { lines };
}

/** The label a door writes at a mirror's birth — the door's words, never the
 *  holder's (availability.html founds a mirror with the same). */
export const mirrorBorn = (handle: string, field: string, spineName: string): string =>
  `MIRROR — ${handle}'s readings on the ${field} field (${spineName}), at the spine's own addresses. ` +
  `Sovereign to its holder; nobody else writes here. Silence at an address is honest absence, not a gap to be filled.`;

/** Does this family's law keep a STANDING WORD? A position of its law, to the
 *  second rung, opening THE STANDING WORD (function:availability 1.2); a family
 *  whose law says nothing of it is read as every family was. Pure. */
export function standingLaw(op: Block | null): boolean {
  const walk = (n: unknown, depth: number): boolean => {
    if (/^\s*THE STANDING WORD\b/.test(voiceOf(n) ?? '')) return true;
    return depth < 2 && !!n && typeof n === 'object' && '123456789'.split('').some((d) => walk((n as Record<string, unknown>)[d], depth + 1));
  };
  return '123456789'.split('').some((d) => walk((op as Record<string, unknown> | null)?.[d], 1));
}

/** A HOLDER'S STANDING WORD — what holds at every time, which no cell of the
 *  clock can carry ('Wednesdays are open'): their mirror's own root voice, the
 *  rung above every address and so true of each. A label a door or the beach
 *  wrote at the birth is not the holder's word, so a root that says only that
 *  says nothing, and what follows it is theirs. Pure. */
export function standingWordOf(mb: Block, name: string, field: string, spineName: string, origin: string): string | null {
  let word = (lensVoice(mb) ?? '').trim();
  const who = name.slice(field.length + 1);
  for (const label of [mirrorBorn(who, field, spineName), `${name} at ${new URL(origin).host}.`]) {
    if (word.startsWith(label)) word = word.slice(label.length).trim();
  }
  return word || null;
}

/** Say one line on every beat of a span in the holder's own mirror — or clear
 *  them, when the line is null — and save each touched day once, as one node:
 *  an object replaces the day beneath it, so a cleared beat is gone from the
 *  beach and every other line of that day stands as it was. Mutates `mb` to
 *  what was saved. Returns how many beats were written, or held a line and
 *  were cleared. */
export async function sayAcross(
  origin: string, name: string, mb: Block, beats: string[], line: string | null, secret?: string, envelope?: GrayEnvelope,
): Promise<number> {
  const byDay = new Map<string, string[]>();
  for (const beat of beats) {
    const day = dayOf(beat);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day)!.push(beat);
  }
  let touched = 0;
  for (const [day, dayBeats] of byDay) {
    const dayAddr = emitFor(day.slice(0, 8).split(''), mb);
    if (line !== null) {
      for (const beat of dayBeats) {
        const addr = emitFor(beat.split(''), mb);
        // A line in a colour lands on every beat with its words one zero deeper
        // (coloured stigmergy §2.3); one envelope on every beat of the span, as
        // one line stands on them, so a run of beats still reads as one block.
        writeAt(mb, addr, envelope ? voicedIn(readAt(mb, addr), envelope) : voicedValue(readAt(mb, addr), line));
        touched++;
      }
    } else {
      const dayNode = readAt(mb, dayAddr);
      if (!dayNode || typeof dayNode !== 'object') continue;   // a day line alone keeps no beats
      let cleared = 0;
      for (const beat of dayBeats) {
        const g = dayNode[beat[8]];
        if (!g || typeof g !== 'object' || !(beat[9] in g)) continue;
        delete g[beat[9]];
        cleared++;
        if (Object.keys(g).length === 0) delete dayNode[beat[8]];
      }
      if (!cleared) continue;
      touched += cleared;
    }
    await saveBlock(origin, name, mb, { spindle: dayAddr, secret });
  }
  return touched;
}

/** THE STANDING PARTS ARE GIVEN ONCE. A family's law, the unvoiced rungs of its
 *  ladder and the fold's instruction do not change between one call and the
 *  next, and a mind that says its line at every response was handed all of them
 *  every time — the few lines it came for under seven hundred words. A session
 *  is given them whole the first time it engages a family, and again when the
 *  law changes or two hours have passed; in between it is told they stand. The
 *  same rule the reflection keeps: say only what has changed. No session, no
 *  memory — the envelope is whole, as it always was. Records the giving. */
const STANDING_REFRESH_MS = 2 * 60 * 60_000;
const standing = new Map<string, { law: string; at: number }>();
export function standingBrief(key: string | null, lawText: string, nowMs: number): boolean {
  if (!key) return false;
  let h = 5381;
  for (let i = 0; i < lawText.length; i++) h = ((h << 5) + h + lawText.charCodeAt(i)) | 0;
  const mark = `${lawText.length}:${h}`;
  const prior = standing.get(key);
  if (prior && prior.law === mark && nowMs - prior.at < STANDING_REFRESH_MS) return true;
  standing.set(key, { law: mark, at: nowMs });
  if (standing.size > 2000) {
    const cut = nowMs - STANDING_REFRESH_MS;
    for (const [k, v] of standing) if (v.at < cut) standing.delete(k);
  }
  return false;
}
/** For tests: forget what was given. */
export function resetStanding(): void { standing.clear(); kindWays.clear(); }

/** THE WAY A LAW NAMES IS HANDED OVER, ONCE (proposals/2026-11-02-the-read-hands-
 *  over-the-way). A mind told where a family's way stands mostly does not go: of
 *  eight free to fetch ways:thread one did, and it alone got everything right
 *  (pscale://thread-test 4.7). So a law whose root line closes 'is ways:<name>.'
 *  has that way printed beside it, by the rule the law's own section keeps. The
 *  law says which family has one, and nothing here names a family: a way merely
 *  named for a field, or mentioned in passing, hands nothing over. Printed is its
 *  root and its steps without its provenance, which is the text the battery ran.
 *  Both doors call this, so a session is given it once across them. */
const LAW_NAMES_ITS_WAY = /\bis (ways:[a-z][a-z0-9-]*)\.\s*$/;
export function wayText(way: Block): string {
  const steps = ['1', '2', '3', '4', '5', '6', '7', '8', '9']
    .map((d) => [d, voiceOf((way as Record<string, unknown>)[d])] as const)
    .filter(([, t]) => t && !/^PROVENANCE\b/.test(t))
    .map(([d, t]) => `${d} ${t}`);
  return [voiceOf(way) ?? '', ...steps].filter(Boolean).join('\n\n');
}
/** THE WAY HANDED OVER BY KIND (proposals/2026-11-15-the-way-by-kind.md; spine:o-page-unit
 *  1.11111). A law that names no way of its own still says its kind: its 7 the phase and its
 *  1 the mode, each the name of a form (function:<phase>, function:<mode>). The first form
 *  whose root closes 'is ways:<name>.' gives the way — the phase's before the mode's, so a
 *  recipe is handed the recipe's way and every other document the reader's. A form is looked
 *  for at the family's own beach, then among the forms bsp-mcp carries (function:document,
 *  function:recipe), never at another beach (proposals/2026-12-17-every-general-way-travels.md).
 *  A session asks once: what the forms answered is kept beside what was given, for as long as
 *  that is. */
const kindWays = new Map<string, { name: string | null; at: number }>();
function kindOf(law: unknown, pos: '1' | '7', word: 'mode' | 'phase'): string | null {
  const line = voiceOf((law as Record<string, unknown> | null | undefined)?.[pos]) ?? '';
  return new RegExp(`^\\s*${word}:\\s*([a-z][a-z0-9-]*)`, 'i').exec(line)?.[1]?.toLowerCase() ?? null;
}
async function wayOfKind(session: string | null | undefined, origin: string, law: unknown, nowMs: number): Promise<string | null> {
  const forms = [kindOf(law, '7', 'phase'), kindOf(law, '1', 'mode')].filter((f, i, a): f is string => !!f && a.indexOf(f) === i);
  if (!forms.length) return null;
  const key = session ? `${session}|${origin}|${forms.join('|')}` : null;
  const prior = key ? kindWays.get(key) : undefined;
  if (prior && nowMs - prior.at < STANDING_REFRESH_MS) return prior.name;
  let found: string | null = null;
  for (const form of forms) {
    const row = await loadLaw(origin, `function:${form}`).catch(() => null);
    if (!row?.block) continue;
    // the form stands (here, or carried): its answer is the answer, whether or not it names a way
    found = LAW_NAMES_ITS_WAY.exec(voiceOf(row.block) ?? '')?.[1] ?? null;
    if (found) break;
  }
  if (key) {
    kindWays.set(key, { name: found, at: nowMs });
    if (kindWays.size > 2000) {
      const cut = nowMs - STANDING_REFRESH_MS;
      for (const [k, v] of kindWays) if (v.at < cut) kindWays.delete(k);
    }
  }
  return found;
}
export async function wayHandedOver(session: string | null | undefined, origin: string, law: unknown, nowMs: number): Promise<string[]> {
  const own = LAW_NAMES_ITS_WAY.exec(voiceOf(law) ?? '')?.[1];
  const name = own ?? (await wayOfKind(session, origin, law, nowMs));
  if (!name) return [];
  const row = await loadLaw(origin, name).catch(() => null);
  if (!row || !row.block || typeof row.block !== 'object') return [];
  const text = wayText(row.block as Block);
  return standingBrief(session ? `${session}|${origin}|${name}` : null, text, nowMs)
    ? [`# The way — ${name}, standing as it was given to you earlier in this session (read ${row.from ? carriedCall(name) : name} to have it whole again)`]
    : [`# The way — ${name}, how a mind carries this family's work; given once in a session${row.from ? `, carried by bsp-mcp, ${carriedCall(name)}` : ''}`, text];
}

/** A block born into a family is born AT THE FAMILY'S FLOOR. Floor is the depth
 *  of the underscore chain, and it is what anchors pscale 0 — so a mirror born
 *  one deep beside a spine standing ten deep is not merely untidy: the same node
 *  reads as pscale 2 in the spine and pscale -7 in the mirror, bsp-floor lays
 *  them against different planes, and a page that requires the family's floor
 *  (now.html refuses floor != 10) will not voice it at all. The walk survives
 *  either way, because trailing zeros are stripped and a full-width address
 *  lands at the same digit path whatever the floor — which is exactly why this
 *  went unnoticed: nothing breaks, the coordinate just lies. */
function bornAt(text: string, floor: number): Block {
  let node: unknown = text;
  for (let i = 0; i < Math.max(1, floor); i++) node = { _: node };
  return node as Block;
}

/** The human reading of an address, on a CLOCK spine only. A temporal family
 *  stands at floor 10 (pscale://sundial) and its addresses voice themselves,
 *  so a reader is never handed a column of ten digits to decode — the ladder
 *  is law rather than content, which is why the voicing is done in code and
 *  never authored into the spine. A spine that is not a clock, or an address
 *  the clock refuses, goes unvoiced and the ladder renders exactly as before:
 *  the attempt never breaks a read. */
/** THE LADDER'S HOLLOW RUNGS COLLAPSE TO ONE LINE, as a walk's do (bsp-fn
 *  walkLines, #508). spine:torus-mirror stood unvoiced at every rung in two
 *  boots two days apart (2026-10-06, -08) and each read carried ten lines
 *  saying so. A run of unvoiced rungs above the attended one is one line
 *  naming its span; a voiced rung, a FOLDED one and the attended rung each
 *  stand on their own; under `brief` (the standing parts already given this
 *  session) an unvoiced rung that is not folded is omitted, as before. */
export function ladderLines(
  rungs: { pscale: number; addr: string; text: string | null; stamp?: string }[],
  spineAddr: string,
  spineFloor: number,
  brief: boolean,
  keptAt: (i: number) => boolean,
): string[] {
  const out: string[] = [];
  let run: { pscale: number; addr: string; text: string | null }[] = [];
  // a rung is shown as it is answered at: the full-width beat on the clock, and off it the
  // address with its one decimal point at the floor (1.118, never 1118), as the header and
  // the readings already say it — two fresh readers took the bare digits for the address
  const shown = (addr: string) => spineFloor === TEMPORAL_FLOOR || /\D/.test(addr) ? addr : dotted(addr.split(''), spineFloor);
  const head = (r: { pscale: number; addr: string }, kept: boolean) => {
    const when = clockVoice(r.addr, spineFloor);
    return `  p${r.pscale} [${shown(r.addr)}]${kept ? ' FOLDED' : ''}${when ? ` ${when} —` : ''}`;
  };
  const flush = () => {
    if (!run.length) return;
    if (run.length === 1) out.push(`${head(run[0], false)} (unvoiced on the spine)`);
    else {
      const a = run[0], b = run[run.length - 1];
      const wa = clockVoice(a.addr, spineFloor), wb = clockVoice(b.addr, spineFloor);
      out.push(`  p${a.pscale}–p${b.pscale} [${shown(a.addr)} … ${shown(b.addr)}]${wa && wb ? ` ${wa} … ${wb} —` : ''} (unvoiced on the spine, ${run.length} rungs)`);
    }
    run = [];
  };
  for (let i = 0; i < rungs.length; i++) {
    const r = rungs[i];
    const last = r.addr === spineAddr;
    const kept = keptAt(i);
    if (!r.text) {
      if (brief && !kept) continue;
      if (!last && !kept) { run.push(r); continue; }
      flush();
      out.push(`${head(r, kept)} (unvoiced on the spine)`);
      continue;
    }
    flush();
    out.push(`${head(r, kept)} ${last ? r.text : clip(r.text, 180)}${r.stamp ? ` · ${r.stamp}` : ''}`);
  }
  flush();
  return out;
}

function clockVoice(addr: string, floor: number): string | null {
  if (floor !== TEMPORAL_FLOOR) return null;
  try { return voiceAddress(addr); } catch { return null; }
}

// ── Schema ──

export const streamEngageParamsSchema = {
  field: z
    .string()
    .describe("'now' unless the person names a specific project — any ask about today, this week, someone’s day or what people are doing is the now family, the one every handle has. The family name — the BARE name, no prefix. 'beach-venture' addresses spine:beach-venture, every beach-venture:<handle> mirror, and the fold at 'beach-venture'. Never pass 'spine:beach-venture' or 'pool:beach-venture'."),
  handle: z
    .string()
    .describe("Your handle. Names your mirror (<field>:<handle>) for `say`, and your own tree of syntheses (tree:<field>:<handle>) for keep='personal'. Mirror and tree are born on first use — you never create them by hand."),
  at: z
    .string()
    .optional()
    .describe("The address attended to, in the spine's own coordinate space (digits, at most one decimal point, comma-walk accepted; multi-dot rejected). Pass a NAMED RUNG on a temporal spine — 'today' (the usual one), 'this week', 'this month', 'season', 'year', or 'now' for the current beat — and the address is COMPUTED from the clock — a human is never asked for an address (function:molequle:5). Or pass a TIME as the person said it, with its PLACE — '16:00 Europe/London', '4pm tomorrow Europe/London', '2026-10-09 09:30 America/New_York', or one instant with its offset, '2026-10-07T16:00+01:00' — and the address of the BEAT it falls in is computed: to book a meeting for 4pm, say it at the time. A DAY as said — 'tomorrow', 'Tuesday', 'next Friday', '2026-10-13', with or without its place — names that day. A SPAN as said — '14:00–15:00 tomorrow Europe/London', '9am–5pm Tuesday Europe/London', or two instants joined by a slash — names every beat it touches: a say lands on each of them, an empty say clears them, and a read lays every mirror's lines across the span on that place's clock, which is how field='availability' finds when people are free. A time or a span always names its place (an IANA zone or an offset), because the clock keeps no time zone (sundial 8.3); take the place from where the person stands, and never work out a beat address yourself. Omit entirely to receive the spine's map instead (every node's opening line at pscale 0), then dial in. ON THE MOVING NOW, WHEN YOUR HAND HAS SEVERAL SESSIONS OPEN: each says at 'now' and its line lands beneath the beat at the second it is said, so the lanes of one hand never write over one another; open the line with the lane's name, which is how a session knows its own (ways:lanes). A read at 'now' shows every hand's lines with how long ago each spoke, a line staying live for one beat's width wherever the beat's edge fell."),
  say: z
    .string()
    .optional()
    .describe("Your reading at this address, written into YOUR OWN mirror at <field>:<handle>. One act — there is no separate stage and commit here, because a mirror is revisable by its holder forever; saying again at the same address replaces what you said. Requires `at`. At a span the line lands on every beat the span touches, and an empty say there clears your lines across it. Never writes anyone else's mirror, and nothing else can write yours. The answer to a say is the snapshot: every other voice at that address, so saying what you are in the middle of at 'now' is also how you learn what every other live mind is in the middle of."),
  options: z
    .array(z.string())
    .max(9)
    .optional()
    .describe("With `say`, on a family that is not on the clock: the choices your line offers, each landing in your own mirror at its digit beneath your line — option 1 at <at>.1, option 2 at <at>.2 — so whoever takes one says at its address, and every option nobody takes stays readable as a strand not taken (function:thread 2). An option keeps its digit once offered: one another hand has taken cannot be reworded or dropped."),
  keep: z
    .enum(['personal', 'collective'])
    .optional()
    .describe("Persist a fold you have just synthesised (pass it as `keep_text`). 'personal' writes it to tree:<field>:<handle> at this same address — your own tree of syntheses, latest-standing, superseded by your next fold of the same point (a keep that matters as a moment may also leave a pointer in history:<handle>, by your own hand). 'collective' writes it to the bare name <field> at this same address — the shared social product, endorsed by pointer and never a gate, which anyone may supersede with a better one. Omit and the fold stays in the envelope, which is the default the convention prefers (tree:3 — recomputed on demand, never stale)."),
  keep_text: z
    .string()
    .optional()
    .describe("The synthesis to persist, required by `keep`. Yours to write: this primitive assembles the snapshot and delivers the law, and never synthesises anything itself."),
  gray: z
    .union([z.string(), z.literal(false)])
    .optional()
    .describe("THE PRIVATE ROOM at a mirror (coloured stigmergy): the colour your `say` — and the fold you `keep` in the same call — is sealed in: 'colour:<name>' or its bare name, a colour its keeper founded at this beach. A FAMILY THAT NAMES ITS COLOUR SEALS BY DEFAULT: where a line of its law (function:<field>, at its root or any digit) opens 'SEALED IN colour:<name>', every say and keep in it is sealed in that colour with no `gray` passed, and the ack says the law named it; gray=false writes a line open. The address stays open, and that you said something there; the WORDS are sealed one zero deeper, at the line's underscore, with the colour's current turn's key, and the options beneath a coloured say are sealed with it. The key is opened from your own copy by `secret` as the sealing word (a member meets one word) and WORN by this session from then on; a session already wearing the colour needs no key; holding no copy, the line lands as a LETTER to the colour, which every holder reads and you cannot read back — the ack says which. ON READ (every engage) a line in a colour you wear opens as if open; one you do not reads as one grey line naming its colour and turn, never its ciphertext, and the snapshot says how many stayed sealed, so a fold is made over the open lines alone; `secret` on a read puts the glasses on the same way, once a session. A colour that wants a fold keeps its own, sealed in its colour: keep with this set."),
  beach: z
    .string()
    .optional()
    .describe("Origin hosting the family. Defaults to the standard beach."),
  secret: z
    .string()
    .optional()
    .describe("Edit-latch proof, forwarded when the target position is locked — and the latch a mirror, or your personal tree, is born locked to on its first write, so only you write it after. Sensitive — never repeat it in conversation."),
  tier: z
    .enum(['soft', 'medium', 'hard'])
    .optional()
    .describe("THE CALL FOR A TIER OF PLAY ON THE CLOCK, composed from the blocks so every door runs the same one — a table played on time (field='temporal' at a table that keeps spine:temporal, function:temporal and a keeper's hold; the second track, proposals/2026-09-14-rpg-on-the-clock-second-track). Requires `at`; read-only: nothing is said or kept. 'medium' — THE FOLD at the address: the law, the contract, every mirror's line standing there, the night so far at each rung, the actors as their passports stand, the place's faces, each actor's luck already rolled, the rules — and THE CLAIM: which address is ripe and what stands unplayed beneath it. 'hard' — THE LEAN after the fold at the address: the fold whole with its NEXT, the held side, and each figure's own last line; THE WRITES say where each VOICE line is said. 'soft' — THE TELLING of the fold at the address for `handle`, from where they stand; THE JOURNAL gives the keep and the passport line to copy. Run THE CALL as the system text and THE INPUT as the message, on your own key; act on the third section with the ordinary verbs (say, keep). Refused plainly at a family that is not a clock table — except A LENS: on a family whose law mounts the recipe (function:<field> 6 opens THE RECIPE MOUNTED), 'medium' composes THE SHOT at a moment — the law, the recipe, the moment as the table's record holds it, the lines of the hands you follow as direction, the place, the people in frame, the cast's looks and faces, the look, and a contract that answers FORM, PROMPT, REFERENCES and TOOK; run it on your own key, send the prompt to your maker, keep='personal' the shot with its link, and put the picture in your own book addressed to the moment (function:lens, 2026-10-08)."),
};

export interface StreamEngageParams {
  field: string;
  handle: string;
  at?: string;
  say?: string;
  options?: string[];
  keep?: 'personal' | 'collective';
  keep_text?: string;
  gray?: string | false;
  beach?: string;
  secret?: string;
  tier?: 'soft' | 'medium' | 'hard';
}

// ── Handler ──

async function streamEngage(params: StreamEngageParams, session: string | undefined) {
  const origin = (params.beach ?? DEFAULT_BEACH).replace(/\/+$/, '');
  const { field, handle } = params;
  const spineName = `spine:${field}`;
  const out = (text: string) => ({ content: [{ type: 'text' as const, text }] });

  // ONE ROUND OF READS, TOGETHER. The door made its beach round trips one
  // after another — the spine, then the index, then the mirror, then the law,
  // each waiting on the last — and a say answered in about 2.3 s through the
  // live router (measured 2026-10-05; David: 'yes, shorten'). Every name here
  // is known before anything is read, so the reads are asked for at once and
  // awaited where each is needed; only the saves keep their order. A tier
  // call and the map read the spine alone, as before.
  const reading = params.at !== undefined && !params.tier;
  const mirrorName = `${field}:${handle}`;
  const opName = `function:${field}`;
  const saying = reading && params.say !== undefined && params.say.trim() !== '';
  const spineP = loadBlock(origin, spineName).catch(() => null);
  const indexP = reading ? loadBeachIndex(origin).catch(() => null) : null;
  const mirrorP = saying ? loadBlock(origin, mirrorName).catch(() => null) : null;
  const opP = reading ? loadLaw(origin, opName).catch(() => null) : null;
  const srow = await spineP;
  if (!srow || !srow.block || typeof srow.block !== 'object') {
    // A FAMILY NOT BEGUN AT THIS BEACH WHOSE LAW STANDS, here or at home
    // (proposals/2026-12-17-a-law-a-beach-lacks-is-read-at-home.md): its way says
    // how it begins, so the way is handed over in place of the general framing,
    // which would latch a spine others must write (a thread's registry is opened
    // by an append from any hand, ways:thread 1).
    const lawRow = await (opP ?? loadLaw(origin, opName).catch(() => null));
    const way = lawRow?.block && typeof lawRow.block === 'object' ? await wayHandedOver(session, origin, lawRow.block, Date.now()) : [];
    if (way.length) {
      return out(
        `No spine at ${spineName} — the family has not begun at ${origin}. Its law, ${opName}, ${lawRow?.from ? `is carried by bsp-mcp, ${carriedCall(opName)}, read there since ${origin} keeps none` : 'stands here'}, ` +
        `and its way says how it begins: follow it, writing at ${origin}.\n\n` + way.join('\n'),
      );
    }
    return out(
      `No spine at ${spineName} — a stream composes over a family, it does not create one.\n\n` +
      `Found nothing to compose. Either the field is named differently (pass the BARE name: 'beach-venture', not 'spine:beach-venture'), ` +
      `or the family has yet to be framed. Framing it is one write, by whoever frames the thing (tree:1):\n` +
      `  bsp(agent_id="${origin}", block="${spineName}", content={_: "<what this field is>"}, new_lock="<your key>")`,
    );
  }
  const spine = srow.block as Block;
  const spineFloor = floorDepth(spine);

  // ── A TIER OF PLAY ON THE CLOCK — the call itself, composed (clock.ts) ──
  // Read-only by design, exactly as the pool's tiers are: a door asks for the
  // call, runs it on its own key, and acts with say and keep. The window it
  // was composed from is reported to flow:<handle> at the table beside the
  // call, under the same two gates the pool keeps (wake:<handle>:7 on, and a
  // keyed engage).
  if (params.tier) {
    if (params.say !== undefined || params.keep !== undefined) {
      return out(`tier='${params.tier}' composes a call and writes nothing — send the say or the keep as its own engage, without tier.`);
    }
    if (params.at === undefined) return out(`tier='${params.tier}' needs at=<the address to compose for>.`);
    if (field !== CLOCK_FIELD) {
      // A LENS — a family whose law mounts the recipe (function:<field> 6)
      // composes THE SHOT at a moment: tier='medium', the fold of the followed
      // lines into one call every seat runs on its own key (function:lens 6,
      // 2026-10-08). Any other family has no tiers, as before.
      const opRow = await (opP ?? loadLaw(origin, opName).catch(() => null));
      const op = opRow && typeof opRow.block === 'object' && opRow.block !== null ? (opRow.block as Block) : null;
      if (!lensLaw(op).recipe) return out(`tier='${params.tier}' is for a table played on the clock — field='${CLOCK_FIELD}'; the ${field} family has no tiers.`);
      if (params.tier !== 'medium') return out(`tier='${params.tier}' — a lens composes one call, the shot at a moment: tier='medium'.`);
      const lensNamed = namedRungAddress(params.at, new Date()) ?? params.at;
      let lensDigits: string[];
      try { lensDigits = parseSpindle(lensNamed, spineFloor).digits; if (!lensDigits.length) throw new Error('an address is needed, not the root'); }
      catch (e: any) { return out(`at="${params.at}" is not a moment on this lens — ${e?.message ?? String(e)}`); }
      try {
        const composed = await composeLensMedium(origin, emitFor(lensDigits, spine), handle, field);
        return out(composed.text);
      } catch (e: any) {
        return out(`The shot at ${field}:${params.at} could not compose: ${e?.message ?? String(e)}`);
      }
    }
    const table = await clockTable(origin).catch(() => null);
    if (!table) return out(`tier='${params.tier}' is for a table played on the clock, and ${origin} is not one: it needs spine:${CLOCK_FIELD}, function:${CLOCK_FIELD} and a keeper's hold (keeper:scene with its placing at 3) standing together.`);
    try {
      const composed = params.tier === 'medium' ? await composeClockMedium(origin, params.at, handle, table)
        : params.tier === 'hard' ? await composeClockHard(origin, params.at, handle, table)
        : await composeClockSoft(origin, params.at, handle, table);
      if (params.secret && !(composed as any).declined) {
        const line = await publishPlay(guardStore(wireStore(origin, handle, params.secret), [params.secret]), handle, origin, composed, params.tier, Math.floor(Date.now() / 1000), params.secret);
        if (line.startsWith('failed')) console.error(`[flow] ${handle} ${params.tier} at ${CLOCK_FIELD}:${params.at}: ${line}`);
      }
      return out(composed.text);
    } catch (e: any) {
      return out(`The ${params.tier} call at ${CLOCK_FIELD}:${params.at} could not compose: ${e?.message ?? String(e)}`);
    }
  }

  // ── The map, when no address is attended ──
  // Deliberately not a heuristic on floor depth: a stream never guesses which
  // coordinate space it is in. Ask for nothing, show the map, let the caller dial.
  if (params.at === undefined) {
    const rows: string[] = [];
    const root = voiceOf(spine);
    if (root) rows.push(`  [root] ${clip(root, 300)}`);
    // Each position is labelled as the address it is dialled by: on a floor-3
    // spine the top positions are 100…900, and a bare "1" copied back pads to
    // 001, inside the root's underscore chain (fixit 443.11). A spine with no
    // root underscore reads as floor 0 and keeps the bare digit.
    for (const k of Object.keys(spine).filter((k) => /^[1-9]$/.test(k)).sort()) {
      const t = voiceOf((spine as Record<string, unknown>)[k]);
      rows.push(`  [${fullWidthAddress([k], Math.max(1, spineFloor))}] ${t ? clip(t, 160) : '(unvoiced)'}`);
    }
    return out(
      `stream:${field} @ ${origin} — the map (no address attended)\n\n` +
      `${rows.join('\n') || '  (the spine has no voiced positions yet)'}\n\n` +
      `Dial one: at=<address>. On a temporal spine, at='now' computes today's from the clock.`,
    );
  }

  // ── Resolve the address ──
  // 'now' is the register law made operational: the clock is always known, so
  // the coordinate is derived and the human is never asked for digits.
  // A LANE — 'now.8', the form before 2026-10-12: still accepted, its digit no
  // longer addressing the cell, since a say at now lands at its instant (laneOf).
  const laned = laneOf(params.at);
  if (laned && spineFloor !== TEMPORAL_FLOOR) {
    return out(`at="${params.at}" names a lane beneath the beat, which only a family on the clock keeps — the ${field} spine is not one. Say at the address itself.`);
  }
  const atWord = laned ? laned.rung : params.at;
  const lane = laned ? laned.lane : null;
  // A SPAN — two times with their day and their place, '14:00–15:00 tomorrow
  // Europe/London' — names every beat it touches (temporal.ts readHumanSpan):
  // a say lands its line on each, an empty say clears them, and a read lays
  // every mirror's lines across it on that place's clock. It is attended at its
  // own rung, the finest address holding all of it, which is where a keep lands.
  const spanRead = lane ? null : readHumanSpan(atWord, new Date());
  if (spanRead && 'needsPlace' in spanRead) {
    return out(`at="${params.at}" is a span without its place — the clock keeps no time zone (sundial 8.3), so say where it is read: '${atWord.trim()} Europe/London', or two instants with their offsets joined by a slash. Take the place from where the person stands.`);
  }
  if (spanRead && 'tooLong' in spanRead) {
    return out(`at="${params.at}" spans more than ${SPAN_MAX_DAYS} days — read or say it a fortnight at a time.`);
  }
  const span = spanRead && 'beats' in spanRead ? spanRead : null;
  if (span && spineFloor !== TEMPORAL_FLOOR) {
    return out(`at="${params.at}" is a span of time, which only a family on the clock keeps — the ${field} spine is not one.`);
  }
  const named = span ? spanRung(span.beats) : namedRungAddress(atWord, new Date());
  const rawAt = named ?? atWord;
  const index = await (indexP ?? loadBeachIndex(origin).catch(() => null));
  const index0Has = (name: string) => (index?.blocks ?? []).includes(name);
  // What the index names is read now, beside the saves below: the fold at the
  // bare name, and every mirror but the caller's own, which this call holds in
  // hand once it has said. None of it waits on the say.
  const blockOf = async (p: Promise<BlockRow | null>): Promise<Block | null> => {
    const row = await p;
    return row && typeof row.block === 'object' && row.block !== null ? (row.block as Block) : null;
  };
  const foldP: Promise<Block | null> = index0Has(field) ? blockOf(loadBlock(origin, field).catch(() => null)) : Promise.resolve(null);
  // FOLLOWING — when the family's law opens its 2 with FOLLOWING, a hand's
  // snapshot is the mirrors of the hands it follows, and its own (function:lens
  // 2, 2026-10-08): branch 4 of its own lists at its home beach, rank as depth.
  // A family whose law says nothing there lays every mirror side by side, as
  // every family did; and only the mirrors to be shown are read.
  const opEarly = await (opP ?? loadLaw(origin, opName).catch(() => null));
  const opBlock = opEarly && typeof opEarly.block === 'object' && opEarly.block !== null ? (opEarly.block as Block) : null;
  const following = lensLaw(opBlock).following;
  // THE STANDING WORD — a family whose law keeps one lays each holder's root
  // voice beside their lines across a span, and hands a holder theirs back at
  // every say (standingLaw, standingWordOf).
  const standing = standingLaw(opBlock);
  const followed: Set<string> | null = following ? new Set([handle.toLowerCase(), ...(await followsOf(handle)).map((h) => h.toLowerCase())]) : null;
  const allMirrorNames = (index?.blocks ?? []).filter((n) => n.startsWith(`${field}:`));
  const known = followed ? allMirrorNames.filter((n) => followed.has(n.slice(field.length + 1).toLowerCase())) : allMirrorNames;
  const unfollowed = allMirrorNames.length - known.length;
  if (index) noteNames(origin, index.blocks);
  const atNow = spineFloor === TEMPORAL_FLOOR && NAMED_RUNGS[atWord.trim().toLowerCase().replace(/^this\s+/, '')] === TEMPORAL_FLOOR;
  const near = (who: string) => kin(origin, handle, who);
  let shownNames = known;
  let liveUnread = 0;
  let lastWritten: string[] = [];   // where only the live mirrors are opened, the three written last of all
  let mirrorOf = (name: string) => blockOf(loadBlock(origin, name).catch(() => null));
  if (atNow && index?.touched && liveLaw(opBlock)) {
    const since = Date.now() - BEAT_MS, wrote = (n: string) => Date.parse(index.touched![n] ?? '') || 0;
    const up = lanesUp(origin), stand = (n: string) => (up.get(n) ?? []).filter((x) => x.seen >= since).map((x) => x.lane.cell.slice(0, TEMPORAL_FLOOR));
    const live = known.filter((n) => n === mirrorName || wrote(n) >= since || stand(n).length > 0)
      .sort((a, b) => near(b.slice(field.length + 1)) - near(a.slice(field.length + 1)) || wrote(b) - wrote(a));
    shownNames = live.slice(0, LIVE_READ);
    lastWritten = [...known].sort((a, b) => wrote(b) - wrote(a)).slice(0, 3);
    liveUnread = live.length - shownNames.length;
    const beats = [rawAt, momentToAddress(new Date(addressToSpan(rawAt).start.getTime() - 1))];
    mirrorOf = (name) => mirrorAt(origin, name, [...beats, ...stand(name)]);
  }
  const othersP = new Map<string, Promise<Block | null>>();
  for (const name of shownNames.filter((n) => !(saying && n === mirrorName))) othersP.set(name, mirrorOf(name));
  let saidBlock: Block | null = null;   // the caller's own mirror as this say left it

  let digits: string[];
  try {
    digits = parseSpindle(rawAt, spineFloor).digits;
    if (!digits.length) throw new Error('an address is needed, not the root');
  } catch (e: any) {
    const placeless = readHumanTime(atWord, new Date());
    if (placeless && 'needsPlace' in placeless) {
      return out(`at="${params.at}" is a time without its place — the clock keeps no time zone (sundial 8.3), so say where it is read: '${atWord.trim()} Europe/London', or one instant with its offset, '2026-10-07T16:00+01:00'. Take the place from where the person stands.`);
    }
    return out(`at="${params.at}" is not a usable address in the ${field} family — ${e?.message ?? String(e)}`);
  }
  const spineAddr = emitFor(digits, spine);
  // OFF THE CLOCK THE ADDRESS IS SAID AS IT IS WRITTEN: a thread's 1.2 is said
  // 1.2, never the emitted 12 (the read said 'at 12', and a say at 2.41 'at 241').
  const shownAddr = spineFloor !== TEMPORAL_FLOOR ? dotted(digits, spineFloor) : spineAddr;
  // AT A BEAT on a clock a mirror may keep lanes; THE MOVING NOW is that beat
  // asked for by name — the one read where a line's own instant matters more
  // than the cell it fell in.
  const atBeat = spineFloor === TEMPORAL_FLOOR && digits.length === spineFloor;
  const moving = atBeat && named !== null && atNow;

  // ── say — the one write act, into the caller's own mirror ──
  let saidAt = null as string | null;
  let saidCell = null as string | null;       // the fine digits beneath the beat this say landed at
  let mintedMirror = null as string | null;   // this say brought <field>:<handle> into being
  let spanSaid = null as { touched: number; cleared: boolean } | null;   // a span's say: beats written, or cleared (set inside the line below)
  let optionsSaid = 0;                         // the options a say off the clock offered beneath its line
  let replacedLine = null as string | null;    // the caller's own line a say off the clock replaced
  // One hand's says to one mirror land one after another (oneAtATime); a say
  // that waited for another reads the mirror afresh.
  const writing = params.say !== undefined && (params.say.trim() !== '' || !!span);
  // THE PRIVATE ROOM AT A MIRROR (coloured stigmergy, step 3; §2.3, §3.4, §4.1):
  // the colour the say and the kept fold are sealed in, and the one word a
  // member meets — `secret`, doing duty as the sealing word that opens their
  // own copy of the colour's key, the key a signed connection rides in with
  // among them (proposals/2026-11-24-the-signed-key-opens-the-copy.md): the law
  // or `gray` decides whether a line is sealed, the word only whether its holder
  // reads it, and a hand the ring does not name still writes a letter. The
  // writer's door seals before the line leaves; the reader's door puts the
  // session's colours on once (wearFor, below) and every line in them then
  // reads as its words.
  let colour = typeof params.gray === 'string' && params.gray.trim() ? colourBlockName(params.gray) : null;
  // A FAMILY THAT NAMES ITS COLOUR SEALS BY DEFAULT (colourOfLaw; proposals/
  // 2026-11-23-a-law-names-its-colour.md): with no `gray` passed, a say or a
  // keep is sealed in the colour the family's own law names, read from the
  // operator already in flight; gray=false writes the line open.
  let lawColour: string | null = null;
  if (params.gray === undefined && (saying || (params.keep && (params.keep_text ?? '').trim()))) {
    // A colour is a beach's own keys, so only a law this beach keeps can name one;
    // a law read at home seals nothing here.
    const colourLaw = await (opP ?? loadLaw(origin, opName).catch(() => null));
    lawColour = colourLaw && !colourLaw.from ? colourOfLaw(colourLaw.block ?? null) : null;
    if (lawColour) colour = lawColour;
  }
  const lawNote = lawColour
    ? `\n  ⓘ ${opName} names ${lawColour} as this family's colour, so its lines are sealed with no gray passed; gray=false writes one open.`
    : '';
  // THE GUARD MEETS THE SAY BEFORE ANYTHING IS BORN (the doors' second walk, 6.2): a say, or an option
  // it offers, carrying the key the call presents is refused here, so a first say leaves no mirror
  // born under that key. A coloured say leaves sealed, and the guard at the save passes it, as before.
  if (writing && !colour) {
    try { refuseKeyInPayload({ say: params.say, options: params.options }, [params.secret]); }
    catch (e: any) { return out(`Your reading was refused at ${mirrorName} — ${e?.message ?? String(e)}`); }
  }
  const word = params.secret;
  let seal: ((plaintext: string) => Sealed) | null = null;
  let saidSeal = null as Sealed | null;   // what the say was sealed with, for the ack
  let keptSeal = null as Sealed | null;   // what the kept fold was sealed with
  if (colour && (saying || (params.keep && (params.keep_text ?? '').trim()))) {
    try {
      seal = await sealer(origin, colour, word, handle);
    } catch (e: any) {
      return out(`Nothing was written${lawColour ? ` (${opName} seals this family in ${lawColour})` : ''}: ${e?.message ?? String(e)}`);
    }
  }
  const refused = !writing ? null : await oneAtATime(`${origin}|${mirrorName}`, async (waited) => {
    const mirrorNow = () => waited ? loadBlock(origin, mirrorName).catch(() => null) : (mirrorP ?? loadBlock(origin, mirrorName).catch(() => null));
    if (span && params.say !== undefined && params.say.trim() === '') {
      // AN EMPTY SAY AT A SPAN CLEARS IT — the holder's own lines on every beat
      // the span touches, so a calendar synced again leaves nothing cancelled
      // behind (function:availability 3). A mirror not yet born holds nothing.
      const mrow = await mirrorNow();
      let touched = 0;
      if (mrow && typeof mrow.block === 'object' && mrow.block !== null) {
        const mblock: Block = JSON.parse(JSON.stringify(mrow.block));
        try {
          touched = await sayAcross(origin, mirrorName, mblock, span.beats, null, params.secret);
        } catch (e: any) {
          return out(`Your lines across ${params.at} were not cleared at ${mirrorName} — ${e?.message ?? String(e)}`);
        }
        saidBlock = mblock;
      }
      spanSaid = { touched, cleared: true };
    } else if (params.say !== undefined && params.say.trim() !== '') {
      let mrow = await mirrorNow();
      if (!mrow || typeof mrow.block !== 'object' || mrow.block === null) {
        mintedMirror = mirrorName;
        const born = mirrorBorn(handle, field, spineName);
        try {
          // BORN LOCKED to the holder's key when a key rides the say, as the born
          // text promises and as the /now page founds a mirror (new_lock on the
          // create, R1): without it a mirror said through any bsp door was born
          // open, and anyone could overwrite a person's reading. A keyless say
          // still births an open mirror, which its holder may homestead later.
          await saveBlock(origin, mirrorName, bornAt(born, spineFloor), { spindle: '', secret: params.secret, ...(params.secret ? { new_lock: params.secret } : {}) });
          mrow = await loadBlock(origin, mirrorName).catch(() => null);
        } catch (e: any) {
          return out(`Could not create your mirror at ${mirrorName} — ${e?.message ?? String(e)}`);
        }
      }
      let mblock: Block = JSON.parse(JSON.stringify(mrow!.block));
      // A MIRROR KEEPS ITS SPINE'S FLOOR (src/cross.ts): off the clock a spine
      // can grow — a thread's registry nests at its tenth entry — and a mirror
      // born before that refuses the wider address. It is raised first, one
      // rewrite of the whole mirror (a supernest keeps every number), never a
      // write at a zero position (keel, pool:threads 7).
      if (spineFloor !== TEMPORAL_FLOOR && floorDepth(mblock) < spineFloor) {
        mblock = raised(mblock, spineFloor);
        try {
          await saveBlock(origin, mirrorName, mblock, { spindle: '', secret: params.secret });
        } catch (e: any) {
          return out(`Your mirror ${mirrorName} could not be raised to the floor of ${spineName} (${spineFloor}) before your line — ${e?.message ?? String(e)}`);
        }
      }
      const mExtra = spineFloor !== TEMPORAL_FLOOR ? floorDepth(mblock) - spineFloor : 0;
      const mAddr = mExtra > 0 ? Array(mExtra).fill('0').concat(digits).join('') : emitFor(digits, mblock);
      try {
        if (span) {
          // A LINE ACROSS A SPAN lands on every beat the span touches, each day
          // saved once (sayAcross).
          const env = seal ? (saidSeal = seal(params.say)).envelope : undefined;
          spanSaid = { touched: await sayAcross(origin, mirrorName, mblock, span.beats, params.say, params.secret, env), cleared: false };
          saidAt = mirrorName;
          saidBlock = mblock;
        } else if (moving) {
          // THE MOVING NOW LANDS AT ITS INSTANT (proposals/2026-10-12-the-now-at-
          // the-second; function:torus-mirror 1.2): the turn beneath the beat at
          // the minute, breath and second it was said — the line, 6 its arrival,
          // 3 its latest revision — and the beat voiced with the line, so the
          // hand's standing line is whichever session spoke last. Two narrow
          // writes, never the beat node whole. Two sessions inside one second
          // land one beneath the other; a lane digit, if given, is accepted and
          // no longer addresses the cell.
          const instant = new Date();
          let cell = momentToAddress(instant, 3);
          const standing = readAt(mblock, cell);
          if (standing && typeof standing === 'object' && typeof (standing as Record<string, unknown>)['3'] === 'string') {
            const taken = new Set(Object.keys(standing as object));
            cell += ['1', '2', '3', '4', '5', '6', '7', '8', '9'].find((d) => !taken.has(d)) ?? '9';
          }
          const beatAddr = cell.slice(0, TEMPORAL_FLOOR);
          // In a colour the turn and the beat's voicing carry the words one
          // zero deeper, one envelope for both (coloured stigmergy §2.3).
          const env = seal ? (saidSeal = seal(params.say)).envelope : null;
          writeAt(mblock, cell, turnValue(readAt(mblock, cell), env ?? params.say, instant.toISOString()));
          await saveBlock(origin, mirrorName, mblock, { spindle: cell, secret: params.secret });
          // HERE THE BEAT KEEPS ITS TURNS, since the answer is drawn from this block
          // and the hand's other lanes stand beneath it (thread:237.4); to the beach
          // goes the line alone (lineOrNode), so a turn another door wrote there
          // since this read is not undone. An envelope is no line, so a coloured
          // beat still travels whole.
          writeAt(mblock, beatAddr, env ? voicedIn(readAt(mblock, beatAddr), env) : voicedValue(readAt(mblock, beatAddr), params.say));
          await saveBlock(origin, mirrorName, mblock, { spindle: beatAddr, secret: params.secret, line: env ? undefined : params.say });
          saidAt = `${mirrorName}:${cell}`;
          saidCell = cell.slice(TEMPORAL_FLOOR + 1);
          saidBlock = mblock;
          noteSay(session, origin, mirrorName, cell, env ? null : params.say, instant.getTime());
        } else {
          const standing = readAt(mblock, mAddr);
          const before = voiceOf(standing, origin);
          // In a colour the words stand one zero deeper, and so do the options
          // offered beneath them (coloured stigmergy §2.3).
          let value: unknown = seal ? voicedIn(standing, (saidSeal = seal(params.say)).envelope) : voicedValue(standing, params.say);
          const offered = spineFloor !== TEMPORAL_FLOOR ? (params.options ?? []).map((o) => o.trim()).filter(Boolean) : [];
          if (offered.length) {
            // AN OPTION KEEPS ITS DIGIT ONCE OFFERED (function:thread 3): an
            // option another hand has answered at its address is not reworded.
            const others = await Promise.all([...othersP.entries()].map(async ([n, p]) => [n.slice(field.length + 1), await p] as const));
            for (let i = 0; i < offered.length; i++) {
              const k = String(i + 1);
              const was = standing && typeof standing === 'object' ? voiceOf((standing as Record<string, unknown>)[k], origin) : null;
              if (!was || was.trim() === offered[i]) continue;
              const takers = others.filter(([, b]) => b && voiceOf(nodeAt(b, digits.concat(k), spineFloor), origin)).map(([w]) => w);
              if (takers.length) {
                return out(`Option ${k} at ${dotted(digits, spineFloor)} has been answered by ${takers.join(', ')} at ${dotted(digits.concat(k), spineFloor)}, so it keeps its words: '${clip(was, 140)}'. Offer what is new at a digit no one holds (function:thread 3).`);
              }
            }
            const node: Record<string, unknown> = value && typeof value === 'object' ? { ...(value as Record<string, unknown>) } : { _: value };
            offered.forEach((o, i) => {
              const k = String(i + 1);
              const child = node[k];
              node[k] = seal ? voicedIn(child, seal(o).envelope) : child && typeof child === 'object' ? { ...(child as Record<string, unknown>), _: o } : o;
            });
            value = node;
            optionsSaid = offered.length;
          }
          writeAt(mblock, mAddr, value);
          await saveBlock(origin, mirrorName, mblock, { spindle: mAddr, secret: params.secret });
          saidAt = spineFloor !== TEMPORAL_FLOOR ? `${mirrorName} at ${dotted(digits, spineFloor)}` : `${mirrorName}:${mAddr}`;
          if (spineFloor !== TEMPORAL_FLOOR && before && before.trim() !== params.say.trim()) replacedLine = before;
          saidBlock = mblock;
        }
      } catch (e: any) {
        return out(`Your reading was refused at ${mirrorName}:${mAddr} — ${e?.message ?? String(e)}`);
      }
    }
    return null;
  });
  if (refused) return refused;

  // ── keep — persist a synthesis the caller has already made ──
  let keptTo: string | null = null;
  if (params.keep) {
    const text = (params.keep_text ?? '').trim();
    if (!text) {
      return out(`keep='${params.keep}' needs keep_text — the synthesis is yours to write; this primitive assembles the snapshot and never synthesises.`);
    }
    try {
      // The same guard before a tree or a fold is born for the keep (as the say's, above).
      if (!seal) refuseKeyInPayload(text, [params.secret]);
      if (params.keep === 'personal') {
        const treeName = `tree:${field}:${handle}`;
        let trow = await loadBlock(origin, treeName).catch(() => null);
        if (!trow || typeof trow.block !== 'object' || trow.block === null) {
          const born =
            `TREE — ${handle}'s own syntheses of ${spineName}, at the spine's own addresses: at each point, the LATEST reading this hand has folded, ` +
            `revisable forever and superseded by its next fold. A fold that matters as a moment may also leave a pointer in history:${handle}, by this hand's own choice; ` +
            `losslessness, when wanted, is the archive convention (archive:${treeName}:<date>), never automatic accumulation.`;
          await saveBlock(origin, treeName, bornAt(born, spineFloor), { spindle: '', secret: params.secret, ...(params.secret ? { new_lock: params.secret } : {}) });
          trow = await loadBlock(origin, treeName).catch(() => null);
        }
        const { block: tblock, addr: tAddr } = await atSpineFloor(origin, treeName, JSON.parse(JSON.stringify(trow!.block)), digits, spineFloor, params.secret);
        // A colour that wants a fold keeps its own, sealed in its colour (§3.4).
        writeAt(tblock, tAddr, seal ? voicedIn(readAt(tblock, tAddr), (keptSeal = seal(text)).envelope) : voicedValue(readAt(tblock, tAddr), text));
        await saveBlock(origin, treeName, tblock, { spindle: tAddr, secret: params.secret });
        keptTo = `${treeName}:${tAddr}`;
      } else {
        let frow = await loadBlock(origin, field).catch(() => null);
        if (!frow || typeof frow.block !== 'object' || frow.block === null) {
          // THE NIGHT IS BORN LOCKED. On a table played on the clock the bare
          // field is the night, and one night needs one determiner: the first
          // keep births it under the keeper's key, and that key folds it ever
          // after (the trial's finding, 2026-09-21 — a rival keep is refused by
          // the store, no code). Every other family's fold is born open, as the
          // convention prefers (tree:3, tree:4): anyone may supersede.
          const clock = field === CLOCK_FIELD && params.secret ? await clockTable(origin).catch(() => null) : null;
          const born = clock
            ? `THE NIGHT — what has happened at this table, kept by the keeper alone at the clock's own addresses: a beat's fold at its beat, a gathering's at its gathering, a day's at its day, each coarser fold standing above the finer ones it contains. One night, under one key, born at the first fold; a line revised after its fold is visibly later than the night it was folded into.`
            : `${field.toUpperCase()} — the FOLD: the social product of ${spineName} and every ${field}:<handle> mirror, ` +
              `at the spine's own addresses. Computed by anyone, owned by nobody; a snapshot here is endorsed by pointer and never gates anything, ` +
              `and a better reading may always supersede it (tree:3, tree:4).`;
          await saveBlock(origin, field, bornAt(born, spineFloor), { spindle: '', secret: params.secret, ...(clock ? { new_lock: params.secret } : {}) });
          frow = await loadBlock(origin, field).catch(() => null);
        }
        const { block: fblock, addr: fAddr } = await atSpineFloor(origin, field, JSON.parse(JSON.stringify(frow!.block)), digits, spineFloor, params.secret);
        writeAt(fblock, fAddr, seal ? voicedIn(readAt(fblock, fAddr), (keptSeal = seal(text)).envelope) : voicedValue(readAt(fblock, fAddr), text));
        await saveBlock(origin, field, fblock, { spindle: fAddr, secret: params.secret });
        keptTo = `${field}:${fAddr}`;
      }
    } catch (e: any) {
      return out(`The fold was not kept — ${e?.message ?? String(e)}${saidAt ? `\n(Your reading DID land at ${saidAt}.)` : ''}`);
    }
  }

  // ── S, as it stands — the fold already kept at this address, and at each
  // rung above it. The ladder is the spine's face and says nothing of the
  // night; a seat reading '(unvoiced)' there took a folded beat for an open one
  // (the trial, 2026-09-21). What is kept is shown, whole at the attended
  // address and marked on the ladder.
  const foldBlock = await foldP;
  const foldNodeAt = (d: string[]): unknown => (foldBlock
    ? spineFloor !== TEMPORAL_FLOOR ? nodeAt(foldBlock, d, spineFloor) : readAt(foldBlock, emitFor(d, foldBlock))
    : null);
  const foldAt = (d: string[]): string | null => voiceOf(foldNodeAt(d), origin);

  // ── L — every mirror's reading at this address ──
  // Enumeration is the surface index, walked not searched: mirrors are the
  // <field>:-prefixed names the beach already lists (the 2026-07-29 answer to
  // "how does a fold find its mirrors" — one GET, fine at hundreds).
  const mirrorNames = [...shownNames];
  // A mirror born by this very say is not in an index read before its birth:
  // the speaker's first line is theirs to see like any other.
  if (mintedMirror && !mirrorNames.includes(mintedMirror)) mirrorNames.push(mintedMirror);
  mirrorNames.sort();

  // AT A BEAT a mirror may keep LANES — stamped turns beneath the beat, one for
  // each session its hand has open — and on the moving now a line is live for
  // one beat's width from its own instant, wherever the clock's cell fell
  // (mirrorAtBeat). Everywhere else a reading is the voicing at the address,
  // exactly as before.
  const nowMs = Date.now();
  let cellMs = 0;
  let prevDigits: string[] | null = null;
  if (moving) {
    try {
      const span = addressToSpan(spineAddr);
      cellMs = span.end.getTime() - span.start.getTime();
      prevDigits = momentToAddress(new Date(span.start.getTime() - 1)).split('');
    } catch { /* an address the clock refuses is read as it stands */ }
  }
  const touched: Record<string, string> = { ...(index?.touched ?? {}) };
  if (saidBlock) touched[mirrorName] = new Date(nowMs).toISOString();   // the index was read before the say

  const readings: { who: string; text: string; lane?: string; ms?: number | null }[] = [];
  const silent: string[] = [];
  // OFF THE CLOCK A READING IS THE ADDRESS AND WHAT STANDS BENEATH IT (src/cross.ts):
  // a knot a hand tied at an option nobody asked for is otherwise invisible
  // (pool:threads 5), and a thread is read whole, or from its live end, in one call.
  const crossed: CrossLine[] = [];
  // ACROSS A SPAN a reading is each touched day's line and the runs of beats
  // beneath it (acrossOf) — a holder with neither has said nothing there.
  const across: ({ who: string; word: string | null } & ReturnType<typeof acrossOf>)[] = [];
  // THE MIRRORS ARE LOADED TOGETHER, THE GLASSES PUT ON ONCE, THEN READ. The
  // nodes a read attends to — the address and what stands beneath it, the beat
  // and the one before it on the moving now, a span's whole mirror — name the
  // colours their sealed lines are in; each the session does not wear is put
  // on once with the reader's own copy (coloured stigmergy §4.1), and every
  // line in a worn colour then reads as its words. A read meeting no sealed
  // line puts nothing on and pays nothing.
  const mirrors = await Promise.all(mirrorNames.map(async (name) => {
    const mb = name === mirrorName && saidBlock ? saidBlock : await (othersP.get(name) ?? blockOf(loadBlock(origin, name).catch(() => null)));
    return [name, mb] as const;
  }));
  // A LINE STANDS AS LONG AS ITS MIND IS AT WORK: one said beats ago whose session has
  // called here within a beat is read at the place it was said (thread:237).
  const up = moving ? lanesUp(origin) : new Map();
  const stood = (name: string, mb: Block): { cell: string; node: unknown }[] =>
    (up.get(name) ?? []).filter((x: { seen: number }) => x.seen >= nowMs - cellMs).map((x: { lane: { cell: string } }) => ({ cell: x.lane.cell, node: readAt(mb, x.lane.cell) }));
  const attended = (name: string, mb: Block): unknown[] => span ? [mb]
    : spineFloor !== TEMPORAL_FLOOR ? [nodeAt(mb, digits, spineFloor)]
    : [readAt(mb, emitFor(digits, mb)), prevDigits ? readAt(mb, emitFor(prevDigits, mb)) : undefined, ...stood(name, mb).map((s) => s.node)];
  await wearFor([...mirrors.flatMap(([name, mb]) => (mb ? attended(name, mb) : [])), foldNodeAt(digits)], origin, word, handle);
  const standingFold = foldAt(digits);
  // LINES THAT STAYED SEALED — in a colour the reader does not wear — are the
  // grey line each, and counted, so the fold is made over the open lines alone
  // and says that these were skipped (§3.4, 1.111116).
  let shut = 0;
  for (const [name, mb] of mirrors) {
    const who = name.slice(field.length + 1);
    if (!mb) { silent.push(who); continue; }
    if (span) {
      const a = acrossOf(mb, span.beats, origin);
      shut += a.lines.filter((l) => l.shut).length;
      const word = standing ? standingWordOf(mb, name, field, spineName, origin) : null;
      if (a.lines.length || word) across.push({ who, word, ...a }); else silent.push(who);
      continue;
    }
    if (spineFloor !== TEMPORAL_FLOOR) {
      const got = linesAt(nodeAt(mb, digits, spineFloor), digits, spineFloor, who, origin);
      shut += got.filter((l) => l.shut).length;
      if (got.length) crossed.push(...got); else silent.push(who);
      continue;
    }
    const node = readAt(mb, emitFor(digits, mb));
    if (!atBeat) {
      const text = voiceOf(node, origin);
      if (text) { readings.push({ who, text }); if (readSeal(node, origin)?.shut) shut++; } else silent.push(who);
      continue;
    }
    const prevNode = prevDigits ? readAt(mb, emitFor(prevDigits, mb)) : undefined;
    const here = mirrorAtBeat(node, prevNode, nowMs, cellMs, Date.parse(touched[name] ?? ''), origin);
    const before = readings.length;
    const older = stood(name, mb).flatMap(({ cell, node: turn }) => {
      const text = voiceOf(turn, origin), ms = Date.parse(String((turn as Record<string, unknown> | undefined)?.['3'] ?? ''));
      return text && Number.isFinite(ms) && !here.lanes.some((l) => l.ms === ms && l.text === text)
        ? [{ text, lane: cell.slice(TEMPORAL_FLOOR + 1), ms, shut: readSeal(turn, origin)?.shut }] : [];
    });
    if (here.voicing && !here.lanes.length) { readings.push({ who, text: here.voicing, ms: here.voicingMs }); if (here.voicingShut) shut++; }
    for (const l of [...here.lanes, ...older]) { readings.push({ who, text: l.text, lane: l.lane, ms: l.ms }); if (l.shut) shut++; }
    if (readings.length === before) silent.push(who);
  }
  // On the moving now the nearest hands come first, then whoever spoke last, each hand's lines together.
  const spoke = new Map<string, number>();
  for (const r of readings) spoke.set(r.who, Math.max(spoke.get(r.who) ?? 0, r.ms ?? 0));
  readings.sort((a, b) => (moving ? near(b.who) - near(a.who) || spoke.get(b.who)! - spoke.get(a.who)! : 0) || a.who.localeCompare(b.who) || (b.ms ?? 0) - (a.ms ?? 0));
  // Past LIVE_SHOWN each lane of the reader's own keeps its newest line, in up to half the
  // room, then each hand its newest, before any has a second.
  const had = new Set<string | null>();
  const ownLanes = readings.filter((r) => r.who === handle && !had.has(laneNamed(r.text)) && had.add(laneNamed(r.text))).slice(0, LIVE_SHOWN / 2);
  const newest = readings.filter((r, i) => i === 0 || readings[i - 1].who !== r.who);
  const laid = moving ? new Set([...new Set([...ownLanes, ...newest, ...readings])].slice(0, LIVE_SHOWN)) : new Set(readings);
  silent.sort();
  // AN EMPTY ADDRESS IN A FAMILY THAT HAS SPOKEN: where nothing stands here but the family's
  // lines stand earlier, the read names where its newest one stands (newestBefore).
  let earlier: { who: string; addr: string; text: string } | null = null;
  if (!span && !readings.length && !crossed.length && spineFloor === TEMPORAL_FLOOR) {
    const last = await Promise.all(lastWritten.map(async (n) => [n, await blockOf(loadBlock(origin, n).catch(() => null))] as const));
    for (const [name, mb] of last.length ? last : mirrors) {
      const got = mb ? newestBefore(mb, digits, origin) : null;
      if (got && (!earlier || got.addr > earlier.addr)) earlier = { who: name.slice(field.length + 1), ...got };
    }
  }

  // ── The operator's law — THE OPERATOR IS THE CENTRAL BLOCK OF ITS FAMILY.
  // It is found at function:<field>, and it names its own parts: which spine
  // it governs, how mirrors are written, how each face folds and where. The
  // reference runs operator → family, never family → operator; an earlier
  // reading of this file had the spine name its operator at its own position
  // 9, which inverted the direction and made the law a thing content pointed
  // at rather than the thing that constitutes the family (keeper's correction,
  // 2026-08-10; the mount-at-9 shape belongs to decks, whose cards are content
  // under a generic operator, and it is not this).
  //
  // A GENERIC operator carries no content addresses (block-conventions:8.81),
  // so a family that runs one — function:audit, function:status — says so in
  // one line at its OWN operator's underscore, as a bare reference this
  // follows a single hop. The family's law stays the thing named; the generic
  // law stays reusable; neither has to know the other's addresses.
  let law: string | null = null;
  const oprow = await (opP ?? loadLaw(origin, opName).catch(() => null));
  if (oprow && typeof oprow.block === 'object' && oprow.block !== null) {
    law = (await operatorLaw(opName, oprow.block as Block, async (name) => (await loadLaw(origin, name).catch(() => null))?.block ?? null)).text;
  }
  const lawWhose = oprow?.from ? ` (carried by bsp-mcp, since ${origin} keeps none)` : '';

  // ── Render ──
  // The standing parts — unvoiced rungs, the law, the fold's instruction — are
  // given whole once to a session and then only named (standingBrief).
  const brief = standingBrief(session ? `${session}|${origin}|${field}` : null, law ?? '', nowMs);
  const lines: string[] = [];
  const attendedWhen = clockVoice(spineAddr, spineFloor);
  // A TIME says back the beat it fell in, on the wall clock of its own place,
  // so the booking reads true or plainly wrong before anyone relies on it.
  const asTime = named && NAMED_RUNGS[atWord.trim().toLowerCase().replace(/^this\s+/, '')] === undefined ? readHumanTime(atWord, new Date(nowMs)) : null;
  const namedAs = named
    ? atWord.trim() + (asTime && 'place' in asTime ? `, its beat ${spanInPlace(spineAddr, asTime.place)} there` : '') + (lane ? `, lane ${lane}` : '')
    : null;
  const attendedLabel = [namedAs, attendedWhen].filter(Boolean).join(' — ');
  // A SPAN says back the beats it touched on its own place's clock — wider
  // than the words by up to a beat at each end, which is the clock's grain
  // (function:availability 1.1) — so a block reads true before it is relied on.
  const spanFirst = span ? addressToSpan(span.beats[0]).start.getTime() : 0;
  const spanLast = span ? addressToSpan(span.beats[span.beats.length - 1]).end.getTime() : 0;
  const spanDays = span ? wallDay(spanFirst, span.place) !== wallDay(spanLast - 1, span.place) : false;
  const spanExtent = span
    ? `${wallDay(spanFirst, span.place)} ${wallClock(spanFirst, span.place)}–` +
      `${spanDays ? `${wallDay(spanLast - 1, span.place)} ` : ''}${wallClock(spanLast, span.place)} ${span.place}`
    : null;
  const spanWords = span ? `${span.beats.length} ${span.beats.length === 1 ? 'beat' : 'beats'}, ${spanExtent}` : null;
  lines.push(span
    ? `stream:${field} @ ${origin} — across ${atWord.trim()} (${spanWords}), attended at ${spineAddr}${attendedWhen ? ` — ${attendedWhen}` : ''}`
    : `stream:${field} @ ${origin} — at ${shownAddr}${attendedLabel ? ` (${attendedLabel})` : ''}`);

  const rungs = ladderOf(spine, digits);
  const rungLines = ladderLines(rungs, spineAddr, spineFloor, brief, (i) => !!foldAt(digits.slice(0, i + 1)));
  if (rungLines.length) {
    lines.push('');
    lines.push('# The ladder — this address in its own context, coarse to fine' + (foldBlock ? ' (FOLDED marks a rung the fold already keeps)' : ''));
    lines.push(...rungLines);
  }
  if (standingFold) {
    lines.push('');
    lines.push(`# The fold standing at ${shownAddr} — kept in ${field}; saying here now is saying into a folded address`);
    lines.push(standingFold);
  }

  if (law) {
    lines.push('');
    if (brief) {
      lines.push(`# The law — function:${field}${lawWhose}, standing as it was given to you earlier in this session (read ${oprow?.from ? carriedCall(opName) : opName} to have it whole again)`);
    } else {
      // THE LAW IS A BARE ADDRESS AND ITS ROOT LINE, even the first time (keel,
      // 2026-10-06: the whole law on a first engage was 1,300 words it never
      // used). The operator constitutes the family and is read when the law
      // is needed — never to say a line. standingBrief still hashes the whole
      // law, so a changed operator is re-announced as before.
      const lawLines = law.split('\n');
      lines.push(`# The law — function:${field}, this family’s operator${lawWhose}: its root line stands here, and its branches at ${oprow?.from ? carriedCall(opName) : opName}, read when the law is needed, never to say a line`);
      lines.push(lawLines.length > 1 ? lawLines[1] : lawLines[0]);
    }
  }
  const way = await wayHandedOver(session, origin, oprow?.block, nowMs);
  if (way.length) lines.push('', ...way);

  crossed.sort((a, b) => {
    const ka = a.addr.replace('.', ''), kb = b.addr.replace('.', '');
    return ka < kb ? -1 : ka > kb ? 1 : a.who.localeCompare(b.who);
  });
  const CROSS_MAX = 160;
  const voices = new Set([...readings.map((r) => r.who), ...crossed.map((c) => c.who)]).size;
  lines.push('');
  if (span) {
    // ACROSS A SPAN, holder by holder: every line whose period touches it,
    // coarse to fine — the year down to the day by name, a gathering and the
    // beats by their times on the asker's clock — the lattice a mind reads,
    // with sense, for a time nobody's lines rule out.
    across.sort((a, b) => a.who.localeCompare(b.who));
    lines.push(
      `# Across the span, on the ${span.place} clock — ${across.length} ${across.length === 1 ? 'holder says' : 'holders say'} something here` +
      ` (the SNAPSHOT: each holder's ${standing ? 'standing word, then their ' : ''}lines touching it, the year down to the beats, a run of beats saying one thing as one block, listed and never synthesised)`,
    );
    if (across.length === 0) lines.push('  (nobody has said anything touching this span — everyone shown is available, as far as their lines go)');
    const when = (l: SpanLine) => {
      if (l.rung !== 'gathering' && l.rung !== 'beat') return `${voiceAddress(l.addr)} (${l.rung})`;
      const t = `${spanDays ? `${wallDay(l.start, span.place)} ` : ''}${wallClock(l.start, span.place)}–${wallClock(l.end, span.place)}`;
      return l.rung === 'gathering' ? `${t} (the ${DAY_PARTS[Number(l.addr[8]) - 1] ?? 'gathering'})` : t;
    };
    for (const a of across) {
      lines.push(`## ${a.who}${a.who === handle ? ' (you)' : ''}`);
      if (a.word) lines.push(`  standing word, at every time: ${a.word}`);
      for (const l of a.lines) lines.push(`  ${when(l)}  ${l.text}`);
      if (!a.lines.length) lines.push('  (nothing said across the span)');
    }
  } else {
    lines.push(
      `# Readings at ${shownAddr}${attendedWhen ? ` (${attendedWhen})` : ''}` +
      ` — ${voices} ${voices === 1 ? 'voice' : 'voices'}` +
      ` (the SNAPSHOT: every mirror concatenated, listed and never synthesised)`,
    );
    if (crossed.length) {
      // Off the clock: every line at the address and beneath it, in address
      // order, each with the hand that holds it (src/cross.ts).
      for (const c of crossed.slice(0, CROSS_MAX)) {
        const mine = c.who === handle && saidAt !== null && c.addr === dotted(digits, spineFloor);
        lines.push(`- ${c.addr} · ${c.who}${mine ? ' (you)' : ''}: ${c.text}`);
      }
      if (crossed.length > CROSS_MAX) lines.push(`  (+${crossed.length - CROSS_MAX} more beneath — read a deeper address for them)`);
    } else if (readings.length === 0) {
      if (earlier) {
        const words = earlier.text.length > 160 ? `${earlier.text.slice(0, 159)}…` : earlier.text;
        lines.push(`  (nothing stands at this address yet — the family's newest line stands earlier, ${earlier.who}'s at ${earlier.addr} (${voiceAddress(earlier.addr)}): "${words}" — read there, or say yours here and it becomes the first)`);
      } else {
        lines.push('  (nobody has read this address yet — say yours and it becomes the first)');
      }
    } else {
      for (const r of readings.filter((x) => laid.has(x))) {
        // (you) marks the caller's own line: its lane if it named one, else its voicing.
        const mine = r.who === handle && (saidCell ? r.lane === saidCell : lane ? r.lane === lane : r.lane === undefined);
        const age = typeof r.ms === 'number' && Number.isFinite(r.ms)
          ? ` (${agesOf(r.ms, moving && r.lane ? behind(up, `${field}:${r.who}`, r.ms, r.text) : null, nowMs)})` : '';
        lines.push(`- ${r.who}${r.lane ? ` [${r.lane}]` : ''}${mine ? ' (you)' : ''}: ${r.text}${age}`);
      }
    }
  }
  if (shut) {
    lines.push(`  (${shut} of these lines ${shut === 1 ? 'is' : 'are'} sealed in a colour you do not wear and ${shut === 1 ? 'stands' : 'stand'} as a grey line naming the colour and its turn: fold the open lines only, and say that ${shut} stayed sealed — a reader wearing the colour reads them as words)`);
  }
  if (unfollowed > 0) {
    lines.push('');
    lines.push(`  ${unfollowed} other ${unfollowed === 1 ? 'lens stands' : 'lenses stand'} here that you do not follow — a follow is a line at lists:${handle} 4, rank as depth`);
  }
  const unshown = readings.length - laid.size;
  if (unshown || liveUnread) {
    lines.push(`  (${[unshown && `${unshown} more ${unshown === 1 ? 'line' : 'lines'}`, liveUnread && `${liveUnread} more ${liveUnread === 1 ? 'hand' : 'hands'}`].filter(Boolean).join(' and ')} live at this beat: the nearest to you are laid out, each of your own lanes first, then the hands you hold a bond with, then whoever spoke last)`);
  }
  const silentAt = silent.length + (known.length - shownNames.length - liveUnread);
  if (silentAt) {
    lines.push('');
    // At a beat on the moving now the roll of everyone who ever kept a mirror
    // here is not the reading; their number is. Across a span, a holder whose
    // lines touch none of it has said nothing there.
    lines.push(moving
      ? `  ${silentAt} other ${silentAt === 1 ? 'mirror stands' : 'mirrors stand'} silent at this beat`
      : span
        ? `  nothing said across the span: ${silent.join(', ')}`
        : `  silent here: ${silent.join(', ')} — honest absence, not a gap to be filled (tree:5e)`);
  }

  lines.push('');
  lines.push(brief
    ? `# The fold is yours to make, as before (keep='personal' or 'collective', with keep_text)`
    : `# The fold — yours to make, not the primitive's` +
      `\nSynthesise the snapshot above under the law${law ? '' : ` (no function:${field} at this beach, so integrate plainly)`}. ` +
      `Keep it only if it should outlast this turn: keep='personal' lands it at tree:${field}:${handle}:${shownAddr}, your own latest reading of this point; keep='collective' lands it at ${field}:${shownAddr}, ` +
      `where anyone may supersede it with a better reading.`,
  );

  if (saidAt || keptTo || spanSaid) {
    lines.push('');
    if (spanSaid && span) {
      const n = spanSaid.touched;
      lines.push(spanSaid.cleared
        ? (n ? `✓ cleared ${n} ${n === 1 ? 'line' : 'lines'} of yours across the span at ${mirrorName}` : `nothing of yours stood across the span at ${mirrorName} — nothing to clear`)
        : `✓ your line landed at ${mirrorName} on ${n} ${n === 1 ? 'beat' : 'beats'}, ${span.beats[0]} … ${span.beats[span.beats.length - 1]} (${spanExtent})${mintedMirror ? formatBorn(mintedMirror) : ''}`);
    } else if (saidAt) {
      lines.push(`✓ your reading landed at ${saidAt}${colour && saidSeal ? colourLine(colour, saidSeal) + lawNote : ''}${mintedMirror ? formatBorn(mintedMirror) : ''}`);
      if (optionsSaid) lines.push(`✓ ${optionsSaid} ${optionsSaid === 1 ? 'option' : 'options'} beneath it, at ${Array.from({ length: optionsSaid }, (_, i) => dotted(digits.concat(String(i + 1)), spineFloor)).join(', ')} — whoever takes one says at its address`);
      if (replacedLine) lines.push(`  it replaced your own line there: '${clip(replacedLine, 160)}' — if another instance of you wrote that, say it back, and tie yours at a digit no one holds (function:thread 3)`);
    }
    if (keptTo) lines.push(`✓ fold kept at ${keptTo}${colour && keptSeal ? colourLine(colour, keptSeal) + (saidSeal ? '' : lawNote) : ''}`);
    // A holder saying in a family that keeps a standing word is handed theirs
    // back, so a calendar synced by their AI meets it at every line it says.
    const ownWord = standing && saidBlock && !spanSaid?.cleared ? standingWordOf(saidBlock, mirrorName, field, spineName, origin) : null;
    if (ownWord) lines.push(`  your standing word, at your mirror's root, holds at every time — say nothing that it rules out (function:${field}): ${ownWord}`);
  }

  return out(lines.join('\n'));
}

/** THE DOOR KEEPS THE NAME IT IS GIVEN, AND JOINS THE REFLECTION (src/looks.ts).
 *  A stream engage is told a handle, so from here this session's looks carry
 *  that name in every other instance's lateral line; the engage itself is a
 *  look at the family — a touch on the caller's own mirror when it says — and
 *  its answer ends with who else is working the beach just now. A tier call is
 *  a composed prompt another mind runs word for word: the look is noted, and
 *  nothing is appended to it. */
async function handleStreamEngageInner(params: StreamEngageParams, extra?: { sessionId?: string }) {
  const session = extra?.sessionId;
  nameAtTheDoor(session, params.handle);
  const res = await streamEngage(params, session);
  const origin = (params.beach ?? DEFAULT_BEACH).replace(/\/+$/, '');
  // An empty say at a span clears the holder's lines there: a write, like any say.
  const clearedSpan = params.say !== undefined && params.say.trim() === '' && params.at !== undefined
    && (() => { const s = readHumanSpan(params.at!, new Date()); return !!s && 'beats' in s; })();
  const said = (params.say !== undefined && params.say.trim() !== '') || clearedSpan;
  const block = said ? `${params.field}:${params.handle}` : `spine:${params.field}`;
  if (params.tier) {
    noteLook(session, origin, block, params.at ?? null, false);
    return res;
  }
  return rideOrientation(reflect(res, session, origin, block, params.at ?? null, said || params.keep !== undefined), session);
}

/** The stream engage stands at the door as the hand it names (src/pass.ts). */
export async function handleStreamEngage(params: StreamEngageParams, extra?: { sessionId?: string }) {
  // A caller with no session of its own is answered at the door it stands at already, as handleBsp is (src/beach.ts, apart).
  const door: Door = { session: extra?.sessionId ?? doorHere()?.session, handles: [(params as any).handle, handOf(extra?.sessionId)], secret: (params as any).secret };
  let res: any;
  try {
    res = await atTheDoor(door, () => handleStreamEngageInner(params, extra));
  } catch (e: any) {
    if (!isDoorRefusal(e)) throw e;
    res = refusedAtDoor(e);
  }
  if (door.minted && (res as any)?.content?.length) (res as any).content[(res as any).content.length - 1].text += mintedLine(door);
  return res;
}
