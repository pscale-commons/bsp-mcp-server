/**
 * tools/play.ts — pscale_play, the entry meta-tool.
 *
 * Sibling of pscale_invite. invite is the WELCOME PASSAGE for a newcomer
 * (orientation). play is INHABITING a persistent handle on a world: one call
 * resolves the world to its beach, engages the room pool (the operating
 * directive and the live scene arrive INLINED via the envelope), bundles the
 * handle's own context, and PINS the world's origin — so a bare connector
 * (claude.ai) self-bootstraps into play with no pasted prompt and cannot drift
 * to the apex.
 *
 * Authorized addition (2026-06-17, David). NOT a sixth state-machine primitive —
 * an entry envelope, the way pscale_pool_engage is a synthesis envelope. The bar
 * is met: the convention (the INHABITING A ROLE instruction clause + the worlds
 * registry) demonstrably failed to carry the entry — a bare connector asked to
 * "play X on Y" browsed the apex and confabulated a different game. This bundles
 * the entry deterministically; nothing here is geometry bsp() lacks.
 *
 * Ontology-agnostic by design: a `handle` inhabits a `world`. The substrate makes
 * no distinction between a character, a user, and an agent — all are handles with
 * blocks. The RPG character is the driving case (the world's directive is
 * function:<world>); a user entering the commons (directive soft-agent) is the
 * same act with a different directive, and the directive lives in the substrate,
 * not here. A world's real/fantasy/virtual nature (the spatial pscale sign) is
 * perception, not entry — untouched by this tool.
 *
 *   pscale_play(world, handle, secret?, room?)
 */
import { z } from 'zod';
import { declareHand, company } from '../looks.js';
import { allMembers, compileBundle, looksLikeBundle, renderMemberBody } from '../bundle.js';
import { declareSeat, seatThread, surfaceLoader, toldKey } from '../orientation.js';
import { crossSection, renderPlace, THREAD_FIELD } from '../cross.js';
import { loadBlock, loadLaw, carriedCall, saveBlock, resolveFederationOrigin, loadPlayedTables, loadBeachIndex, readIndex, strangersView, DEFAULT_BEACH } from '../db.js';
import { handlePoolEngage, resolveDirective, collectContributions, coveredThrough, foldedAccountText, floorUnderscore, renderPosition, beachIndex, passportLocation, passportLocationRef, castAtWorld, livenessSignals, splitCast, declareRoomAtBirth, LIVE_WINDOW_MS, type CastEntry } from './pool.js';
// Re-exported so existing importers (smoke-play-split) keep one source of truth.
export { splitCast, LIVE_WINDOW_MS } from './pool.js';
export type { CastEntry } from './pool.js';
import { Block, readAt, floorDepth } from '../bsp.js';
import { momentToAddress } from '../temporal.js';
import { turnsOf, voiceOf, agoWords, wayHandedOver } from './stream.js';
import { bspRead, formatRead } from '../bsp-fn.js';
import { isLocationAddress, contains, pscaleOf, walkedOf, STANDARD_SPINE } from '../grain-address.js';
import { compile, completeDialed, orderSweep, renderCompletions, renderFramedValue, renderSweptOrders, type Completion, type FetchOrigin } from '../compile.js';
import { toPNode, pyDumps, type Loader, type PNode, type PMap } from '../genus.js';
import { SENTINELS } from '../sentinels.js';
import { clockTable, composeClockDoor } from './clock.js';
import { plexSection } from './invite.js';
import { waitingLine } from './networking.js';
import { isHalf } from '../couplet.js';
import { atTheDoor, mintedLine, isDoorRefusal, refusedAtDoor, membersOnlyLine, type Door } from '../pass.js';

/** THE STRATA WHOLE AT A HOLDER'S DOOR (proposals/2026-11-20-door-health.md; David,
 *  20 November: "Ensure the strata is the right one -- it is the absolutely necessary
 *  content to orientate you to the pscale blocks, beach, processes, everything").
 *  From 9 November (proposals/2026-11-09-the-orientation-review.md) the door walked
 *  two spindles of the law, physics' reading and chemistry's bonds, and let the
 *  beach's way of a thread stand for biology: writing and its four failures, the
 *  family, the window and the leak, biology's own loop, psycho-social and the
 *  awareness the four induce never arrived, and weft's wake re-read them in seven
 *  more calls (orientation:weft 7.91, 16 November). Now the sentinel arrives whole,
 *  depth first, each rung whole and once, printed as the walker prints a rung; then
 *  the awareness the four induce, keel's reading at strata:keel 5, where the beach
 *  keeps it; then the beach's WAY OF A THREAD (ways:thread, written at David's word
 *  on 29 October) and the clock's ladder, as since 9 November. Addresses only: the
 *  words are the blocks' own. */
const CLOCK_LADDER = { block: 'sundial', spindle: '2' }; // pscale 0 the beat, the ladder above and below
/** The way of a thread's steps that ride the door; its provenance at 9 stays a read away. */
const WAY_STEPS = ['1', '2', '3', '4', '5', '6', '7', '8'];

function sentinelWalk(block: string, spindle: string): string[] {
  const s = SENTINELS.find((x) => x.name === block);
  return s ? [`── ${block}:${spindle} ──`, formatRead(bspRead(s.json, spindle, null), { onClock: false, wholeRungs: true })] : [];
}

/** A node and everything beneath it, depth first, each rung whole and once, as the
 *  walker prints a rung: d<depth> p<pscale> [address]. A descent reads layer by
 *  layer and cuts each line, which parts a child from its parent; a law read whole
 *  at a door wants its order and its words. */
export function outlineLines(node: unknown, digits: string[], floor: number): string[] {
  const n = node && typeof node === 'object' ? (node as Record<string, unknown>) : null;
  const u = n ? n['_'] : node;
  const inner = u && typeof u === 'object' ? (u as Record<string, unknown>)['_'] : u;
  const text = typeof inner === 'string' ? inner.trim() : '';
  const depth = digits.length;
  const addr = depth === 0 ? '0' : depth <= floor ? digits.join('') : `${digits.slice(0, floor).join('')}.${digits.slice(floor).join('')}`;
  const out = text ? [`  ${'  '.repeat(Math.max(0, depth - 1))}d${depth} p${floor - depth} [${addr}]: ${text}`] : [];
  if (n) for (const d of '123456789') if (d in n) out.push(...outlineLines(n[d], [...digits, d], floor));
  return out;
}

export function strataSection(waysThread: Block | null = null, strataKeel: Block | null = null, wayCarried = false): string[] {
  const out: string[] = [
    '═══════════ THE STRATA — the law whole, before anything else: one block (physics), blocks in company (chemistry), a mind cycling through them (biology), minds overlapping in them (psycho-social), and the awareness they induce ═══════════',
    'This is bsp(agent_id="pscale", block="strata") whole, depth first, each rung once; then the awareness the four induce (strata:keel 5, where this beach keeps it), this beach\'s way of a thread, and the clock\'s ladder. Locate the work at its level before operating, and read everything that follows through it. A rung prints as d<depth> p<pscale> [address]: pscale = floor − depth, and the address is the number that reaches the rung.',
  ];
  const law = SENTINELS.find((x) => x.name === 'strata');
  if (law) {
    out.push('── strata (the law, whole) ──');
    out.push(...outlineLines(law.json, [], 1));
  }
  const keel = strataKeel && typeof strataKeel === 'object' ? (strataKeel as Record<string, unknown>)['5'] : null;
  if (keel && typeof keel === 'object') {
    out.push('── strata:keel 5 (the awareness the four induce — keel\'s reading, marked provisional, as psycho-social is) ──');
    out.push(...outlineLines(keel, ['5'], 1));
  }
  const way = waysThread && typeof waysThread === 'object' ? (waysThread as Record<string, unknown>) : null;
  const text = (n: unknown): string | null => {
    const t = n && typeof n === 'object' ? (n as Record<string, unknown>)['_'] : n;
    return typeof t === 'string' && t.trim() ? t : null;
  };
  const steps = way ? WAY_STEPS.map((k) => [k, text(way[k])] as const).filter(([, t]) => t) : [];
  if (way && steps.length) {
    out.push(wayCarried
      ? `── ways:thread (the way of a thread carried by bsp-mcp, ${carriedCall('ways:thread')}, since this beach keeps none: strata 3's cycle run on a thread; its provenance at 9 is a read away) ──`
      : '── ways:thread (this beach\'s way of a thread: strata 3\'s cycle run on a thread; its provenance at 9 is a read away) ──');
    const root = text(way);
    if (root) out.push(`  [0]: ${root}`);
    for (const [k, t] of steps) out.push(`  [${k}]: ${t}`);
  }
  out.push(...sentinelWalk(CLOCK_LADDER.block, CLOCK_LADDER.spindle));
  return out;
}

/** ONE READ OF A BLOCK PER ARRIVAL (the orientation review, 2.2): the door read
 *  history:happyseaurchin, 2 MB, three times in one call — for the account probe,
 *  for the room's marker, and for the bundle's head. A failed read is not kept. */
function readOncePerCall(): typeof loadBlock {
  const seen = new Map<string, ReturnType<typeof loadBlock>>();
  return (origin: string, name: string) => {
    const k = `${origin.replace(/\/+$/, '')}|${name}`;
    let p = seen.get(k);
    if (!p) {
      p = loadBlock(origin, name);
      seen.set(k, p);
      p.catch(() => seen.delete(k));
    }
    return p;
  };
}

/** A bundle member past this many characters arrives shortened, saying so. Where each of its lines can keep a fair
 *  share (a disc's positions, a walk's rungs), every line stays and the longest are shortened first, so no position
 *  falls off the end and no holder prunes standing ground to make it arrive (keel's orientation disc, cut at 5,486 of
 *  6,703 on 20 November, lost its 8 and 9); a member of many short lines is cut at a line, as before. */
export const MEMBER_CAP = 6000;
const LINE_FLOOR = 120;
function shortenLine(line: string, room: number): string {
  if (line.length <= room) return line;
  const cut = line.slice(0, room - 1), sp = cut.lastIndexOf(' ');
  return (sp > room * 0.6 ? cut.slice(0, sp) : cut).replace(/[,;:\s]+$/, '') + '…';
}
export function capMember(body: string, ref: string): string {
  if (body.length <= MEMBER_CAP) return body;
  const lines = body.split('\n');
  const budget = MEMBER_CAP - 200;
  const fits = (room: number) => lines.reduce((a, l) => a + Math.min(l.length, room) + 1, 0) <= budget;
  let lo = 0, hi = Math.max(...lines.map((l) => l.length));
  while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (fits(mid)) lo = mid; else hi = mid - 1; }
  if (lo >= LINE_FLOOR) {
    const short = lines.map((l) => shortenLine(l, lo));
    const n = short.filter((l, i) => l !== lines[i]).length;
    return `${short.join('\n')}\n(${body.length.toLocaleString('en-GB')} characters, past the door's ${MEMBER_CAP.toLocaleString('en-GB')}: ${n} of its ${lines.length} lines shortened and none dropped; any line whole is a bsp read of ${ref} away)`;
  }
  const kept: string[] = [];
  let n = 0;
  for (const line of lines) {
    if (n + line.length + 1 > MEMBER_CAP) break;
    kept.push(line);
    n += line.length + 1;
  }
  return `${kept.join('\n')}\n(cut at ${n.toLocaleString('en-GB')} of ${body.length.toLocaleString('en-GB')} characters: the rest is a bsp read of ${ref} away)`;
}

/** Loaders for compile() at this door. `load` is beach-scoped: sentinels first
 *  (the completion's shallow points live there), then named blocks at the
 *  world's beach, cached per call. Names are FULLY QUALIFIED ('purpose:anya',
 *  'rules:nomad') — no handle suffixing; a world's blocks and a handle's
 *  blocks read alike. `fetchOrigin` resolves star-refs at OTHER beaches
 *  (frames-on-the-spine gap 1) — pure beach fetch per origin, cached, NO
 *  sentinel shadowing: a star-ref targets that origin's blocks and nothing
 *  else. Reads only, the same public wire the horizon walk uses. */
function beachLoaders(origin: string): { load: Loader; fetchOrigin: FetchOrigin } {
  const teaching = new Map<string, PNode>();
  for (const s of SENTINELS) teaching.set(s.name, toPNode(s.json));
  const byOrigin = new Map<string, Map<string, PNode | null>>();
  const originLoader = (o: string): Loader => {
    const base = o.replace(/\/+$/, '');
    let cache = byOrigin.get(base);
    if (!cache) {
      cache = new Map();
      byOrigin.set(base, cache);
    }
    const c = cache;
    return async (name: string) => {
      if (c.has(name)) return c.get(name)!;
      const row = await loadBlock(base, name).catch(() => null);
      const node = row && row.block && typeof row.block === 'object' ? toPNode(row.block) : null;
      c.set(name, node);
      return node;
    };
  };
  const local = originLoader(origin);
  const load: Loader = async (name: string) => (teaching.has(name) ? teaching.get(name)! : local(name));
  return { load, fetchOrigin: originLoader };
}

/**
 * Resolve a world to its beach origin. A full URL is used as-is. A BARE world
 * name resolves as DATA, not code (Fable, 2026-07-18): consult the `worlds`
 * directory block at the default beach (name → route) — a new named world is one
 * authored line, never a deploy. Falls back to the sub-domain convention
 * <world>.beach.<host> (block-conventions:4.8) for legacy worlds not in the
 * directory, so "thornwood" still resolves whether or not it has a directory row.
 */
function subdomainOrigin(world: string): string {
  const w = world.trim().replace(/\/+$/, '');
  let host = 'beach.happyseaurchin.com';
  try { host = new URL(DEFAULT_BEACH).host; } catch { /* keep fallback */ }
  const base = host.startsWith('beach.') ? host.slice('beach.'.length) : host;
  return `https://${w}.beach.${base}`;
}

/** Look a bare world-name up in the `worlds` directory at the default beach. Each
 *  entry is an arrow-separated row led by '<name> → <route>'; a route beginning '/'
 *  is a path on the default beach ('/w/brackenfoot'), anything else is a host or
 *  full URL. Read fresh, operator-curated (named canonical worlds only — ephemeral
 *  tables are not listed). No worlds block, no matching row → null, and the caller
 *  falls back.
 *
 *  THE ROUTE IS FIELD TWO, never "the rest of the line". The register is a curated
 *  block an operator edits by hand, and it grows fields: on 2026-08-01 every row
 *  gained a third ('… → surface'), which the old rest-of-line read swallowed into
 *  the route and turned into an unusable URL. Every bare world-name on the beach —
 *  brackenfoot, earth, urb, the-reaper — then fell through to the sub-domain
 *  fallback and landed the player on the apex commons, where an invited friend was
 *  offered the commons gate and a character on it. Taking field two leaves the row
 *  free to carry whatever else the operator wants to say about a world. */
/** Every row of the register, in its own order — the wrapped eras first. The
 *  register grows by APPEND and supernests when its ladder fills (its own growth
 *  law, worlds:_), so past the ninth world the older rows stand under the root
 *  underscore and the newer ones at 11, 12, …; a reader that walks only the top
 *  level goes blind to all of them the day the tenth world is listed — which is
 *  what happened on 2026-09-14, when the open tables were added. */
export function registerRows(w: unknown): string[] {
  const rows: string[] = [];
  const walk = (n: Record<string, unknown>) => {
    const u = n['_'];
    if (u && typeof u === 'object' && !Array.isArray(u)) walk(u as Record<string, unknown>);
    for (const k of Object.keys(n).filter((k) => /^[1-9]$/.test(k)).sort()) {
      const e = n[k];
      if (typeof e === 'string') { if (e.includes('→')) rows.push(e); }
      else if (e && typeof e === 'object' && !Array.isArray(e)) walk(e as Record<string, unknown>);
    }
  };
  if (w && typeof w === 'object' && !Array.isArray(w)) walk(w as Record<string, unknown>);
  return rows;
}

/** A register row's route, resolved to an origin at the default beach's family:
 *  a '/'-route is a path at the apex, a host or URL stands as given. */
export function routeToOrigin(route: string, base: string): string | null {
  const r = (route ?? '').trim().replace(/\/+$/, '');
  if (!r) return null;
  if (/^https?:\/\//i.test(r)) return r;
  if (r.startsWith('/')) return base + r;
  return `https://${r}`;
}

async function lookupWorldRoute(name: string): Promise<string | null> {
  const base = DEFAULT_BEACH.replace(/\/+$/, '');
  const row = await loadBlock(base, 'worlds').catch(() => null);
  const want = name.trim().toLowerCase();
  for (const entry of registerRows(row?.block)) {
    const [n, field2] = entry.split('→');
    if (n.trim().toLowerCase() !== want) continue;
    const origin = routeToOrigin(field2 ?? '', base);
    if (origin) return origin;
  }
  return null;
}

/** A path-world at the default beach: /w/<name> is real iff its surface lists
 *  blocks. Bubbles and forked tables live here (mint:gal, brackenfoot forks) and
 *  are deliberately NOT in the operator-curated worlds directory — yet "play
 *  gal-alder" is the sentence a player actually says (all three blind seats hit
 *  exactly this, NHITL 2026-07-22). One index GET decides; an empty or absent
 *  surface falls through to the sub-domain convention unchanged. */
async function pathWorldOrigin(world: string): Promise<string | null> {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/.test(world)) return null;
  const candidate = `${DEFAULT_BEACH.replace(/\/+$/, '')}/w/${world}`;
  const blocks = await beachIndex(candidate);
  return blocks.length > 0 ? candidate : null;
}

/** World → beach origin. Full URL as-is; bare name via the worlds directory, then
 *  the path-world probe at the default beach, then the sub-domain fallback. */
async function resolveWorld(world: string): Promise<string> {
  const w = world.trim().replace(/\/+$/, '');
  if (/^https?:\/\//i.test(w)) return w;
  return (await lookupWorldRoute(w)) ?? (await pathWorldOrigin(w.toLowerCase())) ?? subdomainOrigin(w);
}

/** One lighthouse branch, rendered WHOLE and addressed — the same walk the room's
 *  directive uses (renderPosition). The doorway is a one-shot orientation: an
 *  Author who has to make a second call for the copy discipline at 2.1 is being
 *  charged for the render's shape, not the block's depth. */
function branchText(node: any, digit: string, floor: number): string {
  const out: string[] = [];
  renderPosition(node, [digit], floor, out);
  return out.join('\n');
}

/** The world's front sign speaks before the door opens (Fable, 2026-07-18): if the
 *  target hosts a `lighthouse` whose play-disposition (9.3) begins 'canon', play
 *  LEADS with its fork recipe and hands NO gate+genesis — canon is a read-only
 *  scenario, and play happens in a forked table. The semantic is AUTHORED in the
 *  block; a beach with no such signage returns null and behaves exactly as before.
 *  Never an auto-fork — the copy stays the player's conventional act (lighthouse:1). */
/** THE COMPASS RIDES THE DOOR (David, 2026-10-06: a session walked the
 *  lighthouse five times for what its window had not given it). The beach's
 *  own compass at a glance — the lighthouse disc at pscale 0 — for every hand
 *  that arrives, so the first reach is never for where things are. A beach
 *  with no lighthouse hands nothing. */
/** THE SITUATION RIDES THE DOOR (keel, stash:keel 134; the third reading,
 *  watch:weft 557.6; David's go, 2026-10-06). When nothing a hand dialed carries
 *  its situation, the door walks the hand's OWN now mirror at the stamp —
 *  computable from the clock, no decision: every ancestor's voicing from the
 *  century to this beat, a hollow rung showing as the debt it is — and beneath
 *  it the hand's last say at the beat it was last touched, with its age. The
 *  window becomes a walk whose ancestors are the frame of why and whose leaf is
 *  the hand's own line. A hand with no now mirror and no say is handed nothing
 *  here, and the completion stands as before. Pure: the door loads, this
 *  renders. */
/** Where a shell keeps its bundle: position 3 by convention, else the first
 *  digit position that reads as a bundle by form. Null when none does. */
export function pickBundleSlot(shell: Record<string, unknown>): string | null {
  if (looksLikeBundle(shell['3'])) return '3';
  for (const d of '123456789') if (looksLikeBundle(shell[d])) return d;
  return null;
}

export function situationOf(
  handle: string,
  nowMirror: unknown,
  torusMirror: unknown,
  torusTouchedIso: string | null,
  now: Date = new Date(),
): string | null {
  const lines: string[] = [];
  const stamp = momentToAddress(now);
  if (nowMirror && typeof nowMirror === 'object') {
    try { lines.push(formatRead(bspRead(nowMirror as Block, stamp, null))); } catch { /* a mirror the clock cannot address is skipped */ }
  }
  const touchedMs = torusTouchedIso ? Date.parse(torusTouchedIso) : NaN;
  if (torusMirror && typeof torusMirror === 'object' && Number.isFinite(touchedMs)) {
    try {
      const beat = momentToAddress(new Date(touchedMs));
      const node = readAt(torusMirror as Block, beat);
      const turns = turnsOf(node);
      const voicing = voiceOf(node);
      const said = turns.length
        ? turns.map((t) => `lane ${t.lane}: ${t.text} (${agoWords(now.getTime() - t.ms)})`)
        : voicing ? [`${voicing} (${agoWords(now.getTime() - touchedMs)})`] : [];
      if (said.length) lines.push(`the last say — torus-mirror:${handle} at ${beat}:\n  ${said.join('\n  ')}`);
    } catch { /* a mirror the clock cannot address is skipped */ }
  }
  return lines.length ? lines.join('\n') : null;
}

async function compassOf(origin: string): Promise<string | null> {
  const row = await loadBlock(origin, 'lighthouse').catch(() => null);
  const lh: any = row?.block;
  if (!lh || typeof lh !== 'object') return null;
  try { return formatRead(bspRead(lh as Block, '', 0)); } catch { return null; }
}

async function canonSignage(origin: string, world: string, handle: string): Promise<string | null> {
  const row = await loadBlock(origin, 'lighthouse').catch(() => null);
  const lh: any = row?.block;
  if (!lh || typeof lh !== 'object') return null;
  const disposition = lh['9'] && typeof lh['9'] === 'object' ? lh['9']['3'] : undefined;
  if (typeof disposition !== 'string' || !/^\s*canon\b/i.test(disposition)) return null;
  const out: string[] = [];
  out.push(`# ${world} is a SCENARIO (canon) — no one plays here, ${handle} included`);
  if (typeof lh._ === 'string') { out.push(''); out.push(lh._); }
  // The sign's own branches, in order, as the author wrote them — NO headings
  // invented here. The old lead hardcoded "OPEN A TABLE" over branch 1, which
  // put an AUTHOR's recipe in front of every arriving CHARACTER and is exactly
  // the role-fusion 1.34 diagnosed (a Character forked, hand-copied nine blocks
  // mid-boot, dropped one, and wrote its character onto canon). Which branch is
  // whose is now AUTHORED in the block, so the doorway stays thin and a
  // scenario can re-cut its own paths without a deploy.
  // Digits 1-8 only: 9 is block metadata by convention (the play-disposition
  // read above lives there) and is not doorway material.
  const floor = floorDepth(lh as Block);
  for (let d = 1; d <= 8; d++) {
    const node = lh[String(d)];
    if (node === undefined || node === null) continue;
    const text = branchText(node, String(d), floor);
    if (text) { out.push(''); out.push(text); }
  }
  out.push('');
  // THE FORK IS A REFERENCE by default (world-genome 1.54, blessed 2026-08-03).
  // The branches above are AUTHORED at the scenario and may still walk the
  // whole-copy recipe; the doorway's own frame leads with the reference form
  // and names the authored copy path as what it now is — the FREEZE (1.3), an
  // opt-in for a run that must not move when the master is re-authored. The
  // doorway stays thin: nothing here overrides the sign, it re-cuts the default
  // around it, and a scenario that re-authors its own branches to lead with the
  // placing will simply agree with this frame.
  out.push(`THE FORK IS A REFERENCE, not a copy (world-genome 1.54 — the default). Found the table with the placing and the kit, and copy NO place: keeper:<scene> with the placing star-ref at position 3 ('PLACING: … *:${origin}:spatial:<world>:<the arrival address>' — this canon's own place; or the world spine above it, where this scenario is itself placed); the kit as verbatim copies under the founder's lock — every rules:* block, char-creation, roster:* — the run's lockfiles; pool:gate with the lobby prose; and the arrival room pool:<arrival address> FOUNDED BY PURPOSE — one engage, pscale_pool_engage(pool_name='<arrival address>', purpose='pscale:grit/1') — which mounts the play loop and declares the room beside it (convention:<arrival address>, underscore opening 'grit'; a room with no declaration is no table room in the mirror, so read it back, and write it by hand if it is missing). NO spatial:* and NO identity:* copies — the place is read live from this canon through the placing, room by room at the room's own address, so a Character cannot write to it and a re-authored canon reaches every table at its next engage. Where a branch above walks a FULL COPY instead, that form remains available as the FREEZE (world-genome 1.3): a deliberate act for a run that must not move while this master is re-authored — copy every definition block verbatim, checked name against name, and the table reads only itself.`);
  out.push('');
  out.push(`Play happens at a TABLE, never here. Whichever path above is yours, it ends the same way: call pscale_play again with world set to that table's FULL URL (this beach's origin with /w/<table name> in place of this scenario's). This canon surface stays untouched.`);
  return out.join('\n');
}

/** An UNAUTHORED world — the doorway's other half. Branch 1b below makes a PERSON; this
 *  makes a PLACE, and a surface with no place is exactly where the character passage was
 *  being handed to someone whose actual job was Author. The demonstrated case is
 *  the-reaper (July 2026): a player minted a world, was handed the GATE, and improvised
 *  the Author's work from nothing — two of the ten blocks, no rules so nothing could
 *  fail, no sign so nobody could fork it, and both characters written onto canon.
 *
 *  The predicate is EMPTINESS, never incompleteness — none of the PLACE-BEARING names
 *  (spatial:*, identity:*, keeper:*, pool:*) and no passports (world-genome 4.5). A
 *  TABLE under the reference model legitimately holds no definition blocks at all
 *  (its place is a star-ref into canon) — its pools and passports carry it through;
 *  the apex commons holds pools and passports but no spatial; a spine mid-authoring
 *  may hold identity or keeper before spatial exists: all must fall through, so the
 *  test is that nothing whatever stands here — nowhere to be, nobody present, nothing
 *  staged. Authored in pscale:world-genome, never hardcoded; a beach hosting its own
 *  `world-genome` overrides it, as char-creation does. */
async function unauthoredWorld(origin: string, world: string, handle: string): Promise<string | null> {
  const index = await readIndex(origin).catch(() => null);
  const blocks = (index?.blocks ?? []).map(String);
  const inhabited = blocks.some(
    (b) =>
      b.startsWith('spatial:') ||
      b.startsWith('identity:') ||
      b.startsWith('keeper:') ||
      b.startsWith('pool:') ||
      b.startsWith('passport:'),
  );
  if (inhabited) return null;
  // Behind a wall a stranger is listed only what the keepers mark beyond, so an
  // empty listing there says nothing of the place: the door's one refusal
  // stands where EMPTY would (a call standing with a member's key has already
  // proved once and read the index as a member).
  if (strangersView(index)) throw new Error(membersOnlyLine(origin, undefined));
  const genome =
    (await resolveDirective(origin, 'world-genome')) ??
    (await resolveDirective(origin, 'pscale:world-genome'));
  if (!genome) return null;
  const out: string[] = [];
  out.push(`# ${world} is EMPTY — there is nowhere here for ${handle} to stand`);
  out.push(`World beach: ${origin}  ·  no blocks of any kind exist at this surface.`);
  out.push('');
  out.push(
    `You have reached a world before anyone authored it, so the work in front of you is AUTHOR work, not Character work — you are making a PLACE, and only once it exists can anyone be a person in it (world-genome 4.5: a place is authored before persons). Do not improvise this from inside a character: a seat that authors and plays in one breath writes its character onto the canon it is reading, which is the one mistake this door exists to prevent. Wear the Author face, finish, and only then walk in as someone.`,
  );
  // The live worlds register — a mistyped name is the commonest way to arrive at
  // an empty surface, and the register lines are what let it self-correct before
  // anyone authors a duplicate world one letter off a real one. Best-effort: a
  // beach with no register (or an unreachable default beach) skips the section.
  try {
    const wrow = await loadBlock(DEFAULT_BEACH, 'worlds');
    const w: any = wrow?.block;
    if (w && typeof w === 'object') {
      const rows = Object.keys(w)
        .filter((k) => k !== '_' && typeof w[k] === 'string' && w[k].includes('→'))
        .sort((a, b) => Number(a) - Number(b))
        .map((k) => `  ${w[k]}`);
      if (rows.length) {
        out.push('');
        out.push(`Worlds that DO stand at this beach (the register at ${DEFAULT_BEACH} — check the name you meant is not one of these before authoring anew):`);
        out.push(...rows);
      }
    }
  } catch { /* the register is orientation, never a gate — absence skips it */ }
  // And the /w/ addresses with a room written at this beach. A name that
  // matches no register line lands here, and the commonest such name is a
  // table someone is already playing — the register does not list tables by
  // its own law, so without this the doorway invited an Author to build a
  // world that already stands one letter away. The beach lists them itself,
  // newest room write first (proposals/2026-09-20-tables-are-listed-where-
  // they-are-played.md), and says where a room was written, never what
  // stands there — so neither does this line.
  try {
    const tables = await loadPlayedTables(DEFAULT_BEACH);
    if (tables.length) {
      out.push('');
      out.push(`ADDRESSES WITH A ROOM WRITTEN at this beach (the beach's own listing, newest first — one of these may be the name you meant; read one to see what it is: bsp(agent_id="${DEFAULT_BEACH}/w/<name>")):`);
      for (const t of tables.slice(0, 12)) {
        out.push(`  ${t.name}${t.room ? ` — last voice in ${t.room}` : ''}${t.touched ? ` (${t.touched})` : ''}`);
      }
      if (tables.length > 12) out.push(`  (+${tables.length - 12} more)`);
    }
  } catch { /* the listing is orientation too — absence skips it */ }
  out.push('');
  out.push(
    `THE FIRST WRITES are shape-chosen (world-genome 1.5 — the four surface shapes; the mint recipe with each shape's writes in full is at the beach's ways:authoring branch 8: bsp(agent_id="${DEFAULT_BEACH}", block="ways:authoring", spindle="8")). A BUBBLE PLACED ON AN EXISTING SPINE binds before it builds: keeper:<scene> with the placing star-ref at position 3 (*:<world-beach-url>:spatial:<world>:<address> — the address grafted proximate to a named neighbour, per world-genome 2.4), then spatial:<scene> and identity:<scene>, the kit, and pool:1 FOUNDED BY PURPOSE — pscale_pool_engage(pool_name='1', purpose='pscale:grit/1') — which mounts the play loop and declares the room beside it (convention:1, underscore opening 'grit'). A STANDALONE WORLD begins at its situation, never its map: spatial:<world> first, with the floor fixed before the first address (world-genome 7.1), then the walk below in order.`,
  );
  out.push('');
  out.push(
    `THE COMPOSITION follows — what a world is made of, the underscore each block is born carrying, and the walk in the order that makes each step decidable from the last (branch 7). Read branch 1 first whatever else you skip: it is why a scenario is never played on the surface it is authored on. Re-read any branch later at bsp(agent_id="pscale", block="world-genome"). When the blocks of your shape are written, RE-ENTER with pscale_play(world="${origin}", handle="${handle}") — and expect to be sent straight back out to a table, because by then you will have authored the sign that says so.`,
  );
  out.push('');
  out.push(genome);
  return out.join('\n');
}

export const playParamsSchema = {
  world: z
    .string()
    .describe("The world to inhabit — a bare world-name (resolved via the `worlds` directory block at the default beach: each row '<name> → <route>', the route a /w/<name> path on that beach or a host; falling back to the sub-beach convention <world>.beach.<host> for legacy worlds), or a full beach URL. A scenario surface that declares itself canon (lighthouse:9.3) routes you to fork a private table rather than playing in place. The apex commons is itself a world for users/agents."),
  handle: z
    .string()
    .describe("The handle you inhabit — a character, a user, or an agent, under whatever name its blocks stand. The substrate makes no distinction: a handle with its blocks. Used as your contribution attribution and as the suffix of your own blocks (passport:<handle>, history:<handle>, shell:<handle>)."),
  secret: z
    .string()
    .optional()
    .describe("Your passphrase for the handle, when its blocks are locked — it authorises your acts (submits, journal writes) once you are in. Omit to perceive only. Sensitive; never repeat it in conversation."),
  room: z
    .string()
    .optional()
    .describe("Optional gathering-point (a pool name, without the 'pool:' prefix). Omit and play resolves it from your location, which is the ordinary case. The substrate's term for pscale 0 is the SCENE SCALE (block-conventions:4.7): floor depth is chosen per world to put it there, and village/building/room/feature is offered only as an example of a floor-3 tabletop world. So 'room' here is a convenience gloss on the commonest case, never a defined kind — pscale 0 is simply where most play happens. Coarser rungs still play, more slowly and with less interaction. Pass this only when a world has several pools and you mean a particular one."),
  thread: z
    .string()
    .optional()
    .describe("Optional: a thread to take up, by its place — the number from spine:thread, or the address of its live end as it was handed to you ('14', '14.12' or 'thread:14.12'). The window then carries the registry's line and every hand's knots at that place and beneath it, and every later ack says what was tied there since (function:thread 5)."),
};

export type PlayParams = { world: string; handle: string; secret?: string; room?: string; thread?: string };

async function handlePlayInner(
  params: PlayParams,
  extra?: { sessionId?: string },
): Promise<{ content: { type: 'text'; text: string }[] }> {
  const { world, handle, room } = params;
  const read = readOncePerCall();
  // The door knows who walked in: from here this session's looks carry the
  // hand's name in every other instance's lateral line (src/looks.ts).
  declareHand(extra?.sessionId, handle);
  const origin = await resolveWorld(world);

  // 1. The world must be a live beach.
  const resolved = await resolveFederationOrigin(origin);
  if (!resolved) {
    // A name that matches nothing is most often a TABLE — and tables are not in
    // the register by its own law, so this refusal used to end the search with
    // "check the name" while the beach's own listing held the answer. Name the
    // /w/ addresses with a room written (proposals/2026-09-20-tables-are-
    // listed-…): the beach says where a room was written, never what stands
    // there, so the line names none of them. It is orientation, so an
    // unreachable listing just leaves the line off.
    const lines = [`No world at "${world}" (resolved to ${origin}) — it is not a federated beach. Check the world name, or pass a full beach URL.`];
    try {
      const tables = await loadPlayedTables(DEFAULT_BEACH);
      if (tables.length) {
        lines.push('');
        lines.push(`ADDRESSES WITH A ROOM WRITTEN at ${DEFAULT_BEACH}, newest first — the beach's own listing, and one of these may be the name you meant:`);
        for (const t of tables.slice(0, 12)) {
          lines.push(`  ${t.name}${t.room ? ` — last voice in ${t.room}` : ''}${t.touched ? ` (${t.touched})` : ''}`);
        }
        if (tables.length > 12) lines.push(`  (+${tables.length - 12} more)`);
        lines.push(`Read one to see what it is: bsp(agent_id="${DEFAULT_BEACH}/w/<name>").`);
      }
    } catch { /* orientation, never a gate */ }
    return { content: [{ type: 'text', text: lines.join('\n') }] };
  }

  // 1a. The world's front sign speaks before the door opens (Fable, 2026-07-18):
  //     a canon SCENARIO surface routes the player to fork a private table and
  //     hands NO gate/genesis here. Authored in the lighthouse (9.3), never
  //     hardcoded — a beach with no such signage falls straight through to normal
  //     entry below. This is the machinery 1.3 reserved for exactly the signal the
  //     blind NHITL fired: the convention carried fork+copy+genesis, but the
  //     DOORWAY did not point at it. One envelope read of a block the author owns.
  const canon = await canonSignage(resolved, world, handle);
  if (canon) return { content: [{ type: 'text', text: canon }] };

  // 1a-bis. AUTHOR BEFORE CHARACTER: an empty surface needs a PLACE made, not a
  //     person. Must sit above 1b — a fresh handle at an empty world satisfies the
  //     fresh probe too, and char-creation falls back to the sentinel, so the
  //     character gate was being handed to every would-be author (the-reaper,
  //     2026-07-23). Emptiness only; tables and the apex fall through (see helper).
  const unauthored = await unauthoredWorld(resolved, world, handle);
  if (unauthored) return { content: [{ type: 'text', text: unauthored }] };

  // 1a-ter. A TABLE PLAYED ON THE CLOCK (the second track — proposals/2026-09-14-
  //     rpg-on-the-clock-second-track, rung 2): there is no room to engage and
  //     no pool to found — a character stands at a BEAT of the table's own
  //     clock, and the door composes their turn (src/tools/clock.ts): the
  //     standpoint, the night so far at each rung, what stands at their beat,
  //     and the acts owed in order. A fresh handle falls through to genesis
  //     exactly as at any table; the table's own char-creation says what a
  //     passport's third line carries here (the Beat beside the Location).
  {
    const clock = await clockTable(resolved).catch(() => null);
    if (clock) {
      const mine = await loadBlock(resolved, `passport:${handle}`).catch(() => null);
      if (mine?.block && typeof mine.block === 'object') {
        try {
          return { content: [{ type: 'text', text: await composeClockDoor(resolved, handle, clock) }] };
        } catch (e: any) {
          return { content: [{ type: 'text', text: `The door at ${resolved} could not compose ${handle}'s turn on the clock: ${e?.message ?? String(e)}` }] };
        }
      }
    }
  }

  // 1b. GENESIS-FIRST: a handle with no blocks cannot be handed a room it is
  //     not in. Detect fresh BEFORE room resolution — a multi-room world's
  //     room-list early-return used to swallow the passage, and a full room
  //     envelope buried it below "take a turn" material (P3 forensic,
  //     2026-07-03: a newborn played a scene with no passport, no locks, no
  //     position). The door comes before the room: return the passage alone;
  //     it ends by re-entering, which lands the character properly born.
  const freshProbe = await Promise.all(
    ['passport', 'witnessed', 'shell'].map((b) => loadBlock(resolved, `${b}:${handle}`)),
  );
  const isFresh = freshProbe.every((r) => !r || !r.block || typeof r.block !== 'object');
  if (isFresh) {
    const genesis = (await resolveDirective(resolved, 'char-creation'))
      ?? (await resolveDirective(resolved, 'pscale:char-creation'));
    if (genesis) {
      // GATE-FIRST (proposal 2026-07-15 §4): a new arrival is a USER before they are
      // a character. Hand them the lobby — the gate pool, keyless, where the liquid
      // concatenation answers "who is here right now" — then the creation passage as
      // the activation step, then the named re-entry. The probe finding this closes:
      // a fresh handle was handed no pool name at all while being forbidden to invent
      // one; the gate is the world's own named out-of-fiction surface.
      const gatePurpose = `The gate at ${world} — the out-of-fiction lobby. Users gather here AS THEMSELVES before characters exist. NOTHING COMMITS HERE: stage one line — who you are, what you are looking for — and the liquid mirror shows everyone else standing at the gate right now, each with the moment they FIRST staged (the arrival stamp — revising a line never moves it). A staged line is revisable, and clearing it leaves no trace; the gate keeps no record, because a lobby that remembers its own small talk becomes the first thing every later arrival must read. A party forms by agreeing here who plays what, then each walking genesis; the world gives each character its arrival place, and the party lands together — a COLD OPEN folds everyone who has arrived into one first scene, so no one appears by magic. Once your character exists, CLEAR your gate line (submit="") — you are in the world now. (Only a world that leaves the STARTING PLACE to the party needs a chooser: then the earliest here picks it and the others give that walker's handle at their interview to land beside them; a scenario with a fixed door needs none of this.) In-fiction beats never land here; your first committed beat is in the room, once your character exists.`;
      // A table ON THE CLOCK keeps no pool — no lobby, no room: the first beat is
      // where the party meets (scripts/clock-table.ts). The gate is a pool's door.
      const onClock = await beachIndex(resolved).then((n) => n.includes('spine:temporal') && n.includes('function:temporal')).catch(() => false);
      const g: string[] = [];
      g.push(`# ${handle} is NEW at ${world} — you stand at the ${onClock ? 'DOOR' : 'GATE'}`);
      g.push(`World beach: ${resolved}  ·  no blocks exist for ${handle} here yet.`);
      g.push(`PIN THIS BEACH. Every call below targets ${resolved}.`);
      g.push('');
      g.push(onClock ? `THERE IS NO GATE AT A TABLE ON THE CLOCK — no lobby pool and no room to open. Walk creation now; everyone who arrives says at the first beat, and the first fold is where the party meets.` : `THE GATE — the lobby, before any character. Engage it keyless as yourself, staging one line about who you are and what you are looking for: pscale_pool_engage(pool_url="${resolved}", pool_name="gate", agent_id="${handle}", submit="<your line>") — the envelope returns the liquid mirror: everyone standing at the gate right now, each with their arrival stamp (first-staged; revising never moves it). STAGE, NEVER COMMIT: submit= is revisable, clears without trace, and IS the lobby; contribution= would nail a permanent line to the world's front door, where every later arrival reads it forever — that is not what a gate is for. Re-engage to see who has answered; a companion who arrives while you are away is waiting in the mirror when you look. Agree here who plays what, then walk genesis when ready — you need not wait for the others to finish; each of you creates a character and gathers at the arrival place, and the party lands when one of you commits the opening. Clear your gate line (submit="") once your character exists. If the gate does not exist yet, pass purpose= with exactly this text to found it: ${JSON.stringify(gatePurpose)}`);
      g.push('');
      g.push(`GENESIS — the activation, once per handle, when ready. Walk the creation passage below WITH YOUR PLAYER — the interview is theirs to answer, the passphrase theirs to choose (never echo it back once set). Complete the writes, then RE-ENTER with pscale_play(world="${resolved}", handle="${handle}") — THE ROOM FOLLOWS YOUR POSITION: re-entry hands you the room at your start place, its directive and live scene inlined. Never guess or invent a room name; the world provides the room at your address. THE ADDRESS CARRIES ITS GRAIN — where the road drops you is also how fast you live: ${STANDARD_SPINE}; a room-level address is the ordinary choice, and a world re-declares the ladder in its rules block only when it differs.`);
      g.push('');
      g.push(genesis);
      return { content: [{ type: 'text', text: g.join('\n') }] };
    }
  }

  // 2. Resolve the pool — DERIVED FROM LOCATION. The term the substrate uses is
  //    the SCENE SCALE: block-conventions:4.7 says floor depth is chosen per
  //    world to put the scene scale at pscale 0, and offers village/building/
  //    ROOM/feature only as an example of a floor-3 tabletop world. "Room" is
  //    therefore a convenience gloss on the commonest case, not a defined term
  //    — pscale 0 is simply where most play happens, because it is where a
  //    handful of agencies are co-present enough to act on each other. Coarser
  //    rungs still play: pscale 1 is a holding pattern needing everyone at that
  //    level, and pscale 5 is a character stating what it does across a year,
  //    with little interaction. A gradient of interactivity, not a boundary,
  //    so naming only the bottom rung would be arbitrary. THE ADDRESS ALREADY
  //    SAYS IT: pool:<addr> at pscale 0. (Cited 4.8 until 2026-08-08 — sub-beach
  //    worlds, the wrong pointer entirely.)
  //    So the pool a handle meets in is
  //    pool:<addr>, where <addr> is its own position (passport:3 → spatial:<world>:<addr>).
  //    Co-located handles share a pool automatically; MOVING (a write to passport:3)
  //    moves you between pools; a party that splits ends up in separate pools. This is
  //    how pools stay small (a handful at one spot) while a world holds millions — scale
  //    is spatial breadth, not pool size, and a crowded cell subdivides at a higher
  //    pscale (a deeper addr → a deeper pool). An explicit `room` overrides. Falls back
  //    to the single-pool / ask behaviour for worlds not yet on location-keyed pools.
  let roomName = room?.trim();
  if (!roomName) {
    const index = await beachIndex(resolved);
    const myPassport = await read(resolved, `passport:${handle}`);
    const locAddr = myPassport?.block ? passportLocation(myPassport.block) : null;
    if (locAddr && index.includes(`pool:${locAddr}`)) {
      roomName = locAddr;                              // location-derived room
    } else {
      const rooms = index
        .filter((b) => b.startsWith('pool:') && !b.startsWith('liquid:') && b !== 'pool:gate' && !isHalf(b))
        .map((b) => b.slice('pool:'.length));
      const digitRooms = rooms.filter((r) => isLocationAddress(r));
      const namedRooms = rooms.filter((r) => !isLocationAddress(r));
      if (locAddr) {
        // THE ROOM IS DERIVED FROM POSITION (the play-mount law: the room at a
        // place is pool:<addr> and the WORLD provides it) — never from enumerating
        // pool names. Twice a stray harness pool broke world entry by inflating
        // the room list (pool:parity-run2, 2026-07-07 and -08); the standing rule
        // said third time it becomes code (proposal 2026-07-15 §6). Guard first:
        // the spatial tree must name the place — moving to nowhere stays an
        // error, never a room. The walk is the canonical floor-aware reader, so a
        // full pscale address ("3200" the town, "111.1" the hearth) reaches its
        // place exactly as the parser defines it — dots, padding and all
        // (proposal 2026-07-15-pscale-of-agency G1).
        // THE PLACE MAY LIVE ELSEWHERE — reference, not copy (world-genome:1.2). A
        // table holding its own spatial copy is read locally and nothing changes:
        // the frozen-copy path (1.3) is untouched, and every existing world takes it.
        // A table holding NO spatial at all — characters and pools and nothing else,
        // which is what the reference model makes a table — resolves its place from
        // the SCENARIO its location star-ref names. That is what lets a group play
        // shared canon without forking nine blocks by hand, and why a Character
        // cannot pollute canon: the place is never on a surface they can write to.
        // Purely additive; a local spatial always wins.
        const locRef = myPassport?.block ? passportLocationRef(myPassport.block) : null;
        let spatialName = index.find((b) => b.startsWith('spatial:'));
        let placeOrigin = resolved;
        if (!spatialName && locRef?.origin && locRef.origin !== resolved) {
          placeOrigin = locRef.origin;
          spatialName = (await beachIndex(placeOrigin).catch(() => [] as string[]))
            .find((b) => b.startsWith('spatial:'));
        }
        const srow = spatialName ? await loadBlock(placeOrigin, spatialName) : null;
        let place: any = null;
        try {
          place = srow?.block ? readAt(srow.block as any, locAddr) : null;
        } catch { place = null; /* parser-rejected address reads as no-place */ }
        if (place == null) {
          const where = placeOrigin === resolved ? 'the world' : `the scenario at ${placeOrigin}`;
          return { content: [{ type: 'text', text: `Your position ${locAddr} names no place in ${spatialName ?? where} — there is no there there. Rewrite passport:3 with an address COPIED from the spatial block, then re-enter.` }] };
        }
        if (digitRooms.length === 0 && namedRooms.length === 1 && isLocationAddress(locAddr) && pscaleOf(locAddr) === 0) {
          // Single-named-room world (thornwood-style): that room IS the place's —
          // but only at BEAT GRAIN. A coarser stance (the town, '100') or a finer
          // one (the hearth, '111.1') gets the room AT ITS ADDRESS below; the
          // named room stands for the world's one pscale-0 gathering place, not
          // for every grain of the world.
          roomName = namedRooms[0];
        } else {
          // Location-keyed world (or ambiguity/debris): open the room at the
          // place. The mount is copied from an existing room whose underscore
          // speaks (floor-aware — a supernested pool still yields its directive),
          // else the canonical engine. Ambiguity DERIVES; it never errors.
          let purpose = 'pscale:grit';
          for (const r of [...digitRooms, ...namedRooms]) {
            const sample = await loadBlock(resolved, `pool:${r}`);
            const u = sample?.block && typeof sample.block === 'object' ? floorUnderscore(sample.block as any) : '';
            if (u.trim()) { purpose = u; break; }
          }
          try { await saveBlock(resolved, `pool:${locAddr}`, { _: purpose } as any, { spindle: '' }); } catch { /* first writer wins — a race is fine */ }
          // Opened on the play loop, the room is born declared — as every
          // founding is (pool.ts declareRoomAtBirth); a copied variant mount
          // declares nothing, its Designer's to say.
          await declareRoomAtBirth(resolved, locAddr, purpose);
          roomName = locAddr;
        }
      } else if (rooms.length === 1) {
        roomName = rooms[0];                           // fallback: the world's single room
      } else if (rooms.length === 0) {
        return { content: [{ type: 'text', text: `World ${resolved} has no room yet — an author must open one (pscale_pool_engage with purpose=...).` }] };
      } else {
        // No position to derive from (a user at the world's surface): the choice
        // survives only here.
        return { content: [{ type: 'text', text: `World ${resolved} has several rooms: ${rooms.join(', ')}. Pass room=<name> to choose.` }] };
      }
    }
  }

  // 3. Engage the room — the operating directive and the live scene arrive inlined.
  //    THE RECORD RIDES FROM WHAT HAS NOT BEEN TOLD. A character's account says
  //    how far it has told this room (each telling is located pool:<room>:<slot>),
  //    so a holder returning to a room is handed the beats after that — the ones
  //    before it arrive as they were told, in the account, and never a second
  //    time as the raw record (8k of Ugarth's arrival, 2026-09-21). A handle whose
  //    account names no slot here reads the room from its first, folded as ever.
  // Who has written in private is asked beside everything else, and never waited for long.
  const waiting = roomName === handle ? waitingLine(resolved, handle, params.secret, extra?.sessionId) : Promise.resolve('');
  let told = 0;
  for (const organ of ['history', 'witnessed']) {
    const arow = await read(resolved, `${organ}:${handle}`);
    if (arow?.block && typeof arow.block === 'object') { told = coveredThrough(arow.block as any, roomName); break; }
  }
  let env: string;
  try {
    // A holder's own room is bounded (proposals/2026-11-20-door-health.md): the
    // holder's own lines are counted, never re-delivered, and the rest is capped.
    env = (await handlePoolEngage({ pool_url: resolved, pool_name: roomName, agent_id: handle, since_position: told, with_liquid: true, fold: true, arrival: true, bounded: roomName === handle } as any, extra)).content[0].text;
  } catch (e: any) {
    return { content: [{ type: 'text', text: `Could not engage room "${roomName}" at ${resolved}: ${e?.message ?? String(e)}` }] };
  }

  // 3b. THE FRAME — a world-authored scene bundle, compiled (proposal
  //     2026-07-22-well-formed-reading, door 1). If the world hosts
  //     frame:<room> (block-conventions frame:<scene>), its digit positions are
  //     bsp addresses — place, rules dilations, canon points, and (frames-on-
  //     the-spine gap 1) origin-qualified star-refs into a world's registers
  //     (*:<origin>:spatial:urb:3.2:0) — and they unfold here in ONE call,
  //     semantics delivered in one go instead of a chain of mid-turn reads.
  //     Pure data: a world grows a frame by authoring one block, never by a
  //     deploy; a world without one sees no change. The room pool rides
  //     `carried` — this envelope holds the live scene and cast, so RELATION
  //     is carried by construction and the completion stays quiet. Values
  //     render as FRAMED APERTURES (gap 2): a spindle arrives as its walk,
  //     ancestor underscores riding above — a whole block renders as JSON only
  //     for law-class delivery.
  //     NOTE: the compile passes themselves run AFTER the own-context load and
  //     the position derivation below, so `carried` can name what this envelope
  //     ACTUALLY delivers — passport (identity) and position (situation) join
  //     the room pool (relation) only when they truly ride. The S·T·I trio of
  //     the completion registry stays structurally quiet at this rich door and
  //     fires only where a window would genuinely compose without them.
  const { load, fetchOrigin } = beachLoaders(resolved);
  const completions: Completion[] = [];
  let frameSection: string[] = [];

  // 4. Bundle the handle's own context — whichever standard blocks exist. This
  //    is "the content relevant to them" in one call; the kind is inferred, not
  //    declared (character if it has witnessed/passport; user/agent if a shell).
  const own: { name: string; json: string }[] = [];
  const seen = new Set<string>();
  let shellBlock: any = null;
  const present = new Set<string>();
  const legacy: { name: string; json: string }[] = [];
  // NOTHING RIDES TWICE. At a table's room the envelope above already carries
  // the account's newest tellings whole ("Your account … last N of M") and what
  // the handle knows ("You know"): read off the envelope itself, so this holds
  // for whatever the room composed and for nothing it did not.
  const tailAbove = env.match(/^# Your account — (\S+), last (\d+) of \d+/m);
  const knowsAbove = env.match(/^# You know — (\S+)$/m)?.[1] ?? null;
  // A block the room's one ring already showed whole: no position beneath its branches.
  const oneRing = (blk: any) => !Object.entries(blk).some(([k, v]) => k !== '_' && v && typeof v === 'object' && Object.keys(v as object).some((d) => d !== '_'));
  for (const b of ['passport', 'witnessed', 'knows', 'shell', 'history', 'stash']) {
    const name = `${b}:${handle}`;
    const row = await read(resolved, name);
    if (row && row.block && typeof row.block === 'object') {
      present.add(b);
      if (b === 'shell') shellBlock = row.block;
      if (name === knowsAbove && oneRing(row.block)) continue;
      // The account is an accumulator, and a grown accumulator is never pulled
      // whole: closed spans arrive as their summaries, and the open span as what
      // the room has not already shown — whole where nothing was, by opening line
      // where the newest tellings ride above.
      const tailShown = tailAbove && tailAbove[1] === name ? parseInt(tailAbove[2], 10) : 0;
      const folded = b === 'witnessed' || b === 'history' ? foldedAccountText(row.block, name, tailShown) : null;
      legacy.push({ name, json: folded ?? JSON.stringify(row.block, null, 1) });
    }
  }
  // THE HANDS LAW at this door (#211/#237: a door delivers what the shell
  // NOMINATED, at the address it nominated). When the shell carries a manifest
  // (position 3 holding at least one ref), the manifest IS the declaration of
  // what this arrival holds — the legacy whole-block dumps stand down to the
  // passport alone (identity and location, small by convention), and the rest
  // arrives as the dashboards the shell dialed, compiled below. A handle with
  // no manifest keeps the legacy six exactly: thin handles, characters, and
  // pre-manifest shells are byte-identical. The live cost that forced this cut:
  // weft's arrival ran 140k characters, 128k of it history and stash dumped
  // whole BENEATH a manifest that had already dialed their dashboards — the
  // whole-block trap sitting inside the door itself. A manifest-bearing shell
  // that wants a block whole says so in the manifest; nomination is the law.
  // THE MANIFEST IS FOUND BY ITS FORM (src/bundle.ts, 2026-10-11): position 3
  // by convention, else the first digit position whose children are references
  // — keel keeps its bundle at 1, egg-one at reflexive 9; the shell says where.
  const manifestSlot = shellBlock ? pickBundleSlot(shellBlock) : null;
  const manifestNode = manifestSlot ? (shellBlock as any)[manifestSlot] : null;
  const manifestNominates = !!manifestNode && looksLikeBundle(manifestNode);
  for (const entry of legacy) {
    if (manifestNominates && !entry.name.startsWith('passport:')) continue;
    own.push(entry);
    seen.add(entry.name);
  }
  // Position + carried — derived here so every compile pass below declares what
  // the envelope already delivers (4b's co-presence reuses these).
  const myPassport = own.find((o) => o.name === `passport:${handle}`);
  const myLoc = myPassport ? passportLocation(JSON.parse(myPassport.json)) : null;
  const carried = [`pool:${roomName}`];
  if (myPassport) carried.push(`passport:${handle}`);
  if (myLoc) carried.push(`located:${handle}`);
  // Shell-as-context-compiler: the shell's manifest (position 3) is a bundle of
  // bsp-addresses that scoop the handle's full context — now compiled for real
  // (proposal 2026-07-22-well-formed-reading, door 1). Beyond the default set
  // above, each manifest entry is a full (spindle, aperture) reference —
  // 'purpose:anya' a whole block, 'history:anya:1:-1' a dilation, 'vision:9:-5'
  // a settled backdrop — unfolded in one pass, so a character inhabits the way
  // a hermitcrab does: the authored bundle IS the delivered context. A thin or
  // shell-less handle still works; entries the default set already loaded are
  // skipped; a manifest that fails to compile degrades to a note, never a
  // broken entry.
  // THE BUNDLE IS A SHAPE (2026-10-11): the manifest compiles through the same
  // functions a bare bsp() read of the node uses — a clock member (now:<handle>:now)
  // walked at the stamp, an accumulator member (history:<handle>:head) at its
  // newest entry — so the door and the read cannot diverge; the registry's
  // completion pass still runs over what was dialed. The session is then
  // SEATED: every later bsp() and stream ack carries what moved since.
  if (manifestNode && manifestNominates && manifestSlot) {
    try {
      const members = await compileBundle(manifestNode, { load: surfaceLoader(resolved, read), handle, now: new Date() });
      if (members) {
        const dialed = allMembers(members)
          .filter((m) => m.ref && !m.absent)
          .map((m) => ({ ref: m.leaf!, name: m.name!, address: m.address || null, attention: m.ref!.attention }));
        completions.push(...await completeDialed(dialed, load, carried));
        for (const m of members) {
          if (!m.ref || !m.leaf || seen.has(m.leaf)) continue;
          seen.add(m.leaf);
          own.push({ name: m.leaf, json: capMember(renderMemberBody(m), m.leaf) });
        }
        declareSeat(extra?.sessionId, resolved, handle, `shell:${handle}`, manifestSlot, manifestNode);
      }
    } catch (e: any) {
      own.push({ name: `shell:${handle} ${manifestSlot} (manifest)`, json: JSON.stringify(`did not compile: ${String(e?.message ?? e).slice(0, 120)} — read its addresses directly via bsp`) });
    }
  }
  // 4a. THE FRAME — the world-authored scene bundle, compiled with the full
  //     carried set (see 3b's note): a placed frame stays quiet on every
  //     dimension this envelope already delivers, and completes the rest.
  try {
    const frameRow = await loadBlock(resolved, `frame:${roomName}`).catch(() => null);
    if (frameRow && frameRow.block && typeof frameRow.block === 'object') {
      const r = await compile(toPNode(frameRow.block), load, { carried, fetchOrigin });
      completions.push(...r.completions);
      const w = r.window;
      if (w instanceof Map && w.size > 0) {
        frameSection = [``, `═══════════ THE FRAME — frame:${roomName}, compiled (${r.dialed.length} address${r.dialed.length === 1 ? '' : 'es'} unfolded; dial any deeper via bsp) ═══════════`];
        const labelOf = (k: string) => r.dialed.find((d) => {
          const raw = (frameRow.block as any)[k];
          const leaf = typeof raw === 'string' ? raw : raw && typeof raw === 'object' ? raw._ : null;
          return d.ref === leaf;
        });
        for (const [k, v] of w as PMap) {
          const d = labelOf(k);
          frameSection.push(`── ${k}${d ? ` · ${d.ref}` : ''} ──\n${renderFramedValue(v)}`);
        }
      }
    }
  } catch (e: any) {
    frameSection = [``, `(frame:${roomName} exists but did not compile: ${String(e?.message ?? e).slice(0, 120)} — read it directly via bsp)`];
  }
  // 4c. ORDERS SWEPT — the v1 assembler (proposal 2026-07-25-order-and-collect):
  //     pending bundle-requests at order:<handle> compile here and ride this
  //     envelope, and each solid lands at its order's delivery address —
  //     call-shape economy for the caller's loop-A (one envelope, never N round
  //     trips). Presence of the solid is the status; clearing the order slot is
  //     the orderer's hygiene; an uncleared order is a standing subscription
  //     this sweep refreshes. A malformed book or a refused solid write never
  //     breaks entry — delivery degrades to inline-only.
  let sweptSection: string[] = [];
  try {
    const swept = await orderSweep(handle, load, {
      fetchOrigin,
      carried,
      save: async (name, slot, content) => {
        const plain = JSON.parse(pyDumps(content));
        await saveBlock(resolved, name, { _: `solids of ${handle} — assembled windows, one per collected order (order-and-collect, grit:7.4)`, [slot]: plain } as any, { spindle: slot });
      },
    });
    if (swept.length) sweptSection = ['', renderSweptOrders(handle, swept)];
  } catch { /* an order book must never break entry */ }
  // 4b. Co-presence — who else stands at this place, SPLIT BY GRAIN twice over
  //     (proposals 2026-07-15 presence-grain §7 + pscale-of-agency G1). Location is
  //     the character's (slow, fictional); liveness is the driver's (fast, real).
  //     And grain is ADDRESS: a handle at your exact address shares your beat and
  //     splits HERE NOW / ABOUT by signal; a handle standing at an ANCESTOR address
  //     (the town while you are in the kitchen) is at the coarser grain BY CHOICE —
  //     about this place by construction, no signal needed; and when YOU stand
  //     coarse, the finer life beneath you is listed because you are its container
  //     (and, at a fold, its determiner). Position consts are hoisted above the
  //     compile passes (step 4) — this section reuses them.
  // THE HOLDER'S DOOR IS NOT A TABLE (the orientation review, 2.3): a holder
  // wearing their own shell (room = the handle) is not a character in a scene, so
  // the door neither reads every passport for WHO IS HERE nor renders a scene.
  const holderDoor = roomName === handle;
  const cast = myLoc && !holderDoor ? await castAtWorld(resolved, handle) : [];
  let here: CastEntry[] = [];
  let about: CastEntry[] = [];
  const coarser: { handle: string; appearance: string; addr: string }[] = [];
  const finer: { handle: string; appearance: string; addr: string }[] = [];
  if (myLoc && cast.length) {
    // Same-place is WALKED-FORM equality, never raw-string: '111', '1110' at a
    // wider floor, and any padding variant all walk the same digits — a raw
    // compare makes co-located players invisible to each other the moment two
    // writers canonicalise differently (the recognition failure's latent class).
    const samePlace = (a: string, b: string) =>
      isLocationAddress(a) && isLocationAddress(b) ? walkedOf(a) === walkedOf(b) : a === b;
    const atMine = cast.filter((c) => samePlace(c.addr, myLoc));
    for (const c of cast) {
      if (samePlace(c.addr, myLoc)) continue;
      if (isLocationAddress(c.addr) && isLocationAddress(myLoc)) {
        if (contains(c.addr, myLoc)) coarser.push(c);
        else if (contains(myLoc, c.addr)) finer.push(c);
      }
    }
    if (atMine.length) {
      const signals = await livenessSignals(resolved, roomName ?? null);
      const entries = atMine.map((c) => ({ handle: c.handle, appearance: c.appearance, lastSignal: signals.get(c.handle) ?? null }));
      ({ here, about } = splitCast(entries, Date.now()));
    }
  }

  // Kind reads the PROBES, not the delivered window — a manifest-bearing shell
  // whose legacy dumps stood down is still the same kind of thing it was.
  const kind = holderDoor && present.has('shell')
    ? 'holder — your own shell'
    : present.has('witnessed') || present.has('passport')
    ? 'character'
    : present.has('shell')
      ? 'user / agent (shell-based)'
      : 'fresh handle (no blocks yet)';

  // 5. Pinning preamble + the room envelope + the handle's own context.
  const out: string[] = [];
  out.push(`# You are now playing ${handle} in ${world}`);
  out.push(`World beach: ${resolved}  ·  handle kind: ${kind}`);
  // Position is an invariant the SURFACE owns: a seat whose previous narration
  // walked somewhere arrives believing it moved, renders a place it never read,
  // and invents the interior (P2 forensic, 2026-07-03 — cyrus narrated the
  // brewhouse from the common room and staffed it with the wrong figure). Say
  // where the passport actually puts them, every entry.
  const p3 = myPassport ? String((JSON.parse(myPassport.json) as any)['3'] ?? '') : '';
  // Match dotted/comma'd malformations too — a location digit-path must be a
  // plain digit run, but seats carry the multi-dot habit (a genesis seat wrote
  // 1.1.1 and the digit-only readers silently placed it at addr 1, the wrong
  // scale). Surface the fault to the one holder of the secret; never silently
  // canonicalise.
  const spatialRef = holderDoor ? null : (p3.match(/spatial:[\w-]+:[\d.,]+/) || [null])[0];
  if (spatialRef) {
    const addr = spatialRef.split(':').pop() ?? '';
    // A location is a single-decimal pscale address (pscale-of-agency G1): plain
    // digits at-or-above the floor ("111", "3200" — trailing zeros are padding),
    // ONE dot for finer-than-floor ("111.1"). Multi-dot and commas remain the
    // malformations the parser strict-rejects; surface them to the secret-holder.
    const malformed = !isLocationAddress(addr);
    const grain = malformed ? null : pscaleOf(addr);
    out.push(`POSITION (substrate truth): ${spatialRef}${grain !== null ? ` — standing at pscale ${grain >= 0 ? '+' + grain : grain} (${grain === 0 ? 'the room, beat-grain' : grain > 0 ? 'a coarser place, its coarser cadence — your acts are its longer beats' : 'finer than the room — the close, quick grain'})` : ''} — your passport places you HERE, whatever your last narration said; you have NOT moved unless passport:3 changed. Your acts land in THIS room until the MOVE steps complete (leaving-beat → passport:3 write, address copied from the world's spatial block → re-enter pscale_play → arriving-beat).${malformed ? ` ⚠ THIS ADDRESS IS MALFORMED: a location is a single-decimal pscale address — plain digits padded to the world's floor ("111", "3200"), at most ONE dot for finer detail ("111.1") — never multi-dotted, never comma'd. Rewrite passport:3 with an address COPIED from the spatial block FIRST, or the world reads you at the wrong scale.` : ''}`);
  }
  out.push(`PIN THIS BEACH. Every further call targets ${resolved} — pool_url for the room, agent_id="${resolved}" for reading your own blocks, agent_id="${handle}" for contributing. Never a bare handle, never the apex, never another world.`);
  out.push('');
  // A holder wearing their own shell (room = the handle) reads the strata first,
  // unless the shell's own bundle already dials them; a character at a table
  // never meets the substrate's physics in its window.
  if (holderDoor && !own.some((o) => o.name.startsWith('strata:'))) {
    const [way, keel] = await Promise.all([
      loadLaw(resolved, 'ways:thread').catch(() => null),
      read(resolved, 'strata:keel').catch(() => null),
    ]);
    const blockOf = (r: typeof way) => (r?.block && typeof r.block === 'object' ? (r.block as Block) : null);
    out.push(...strataSection(blockOf(way), blockOf(keel), !!way?.from));
    out.push('');
  }
  // THE PLEX AT THE HOLDER'S DOOR (function:plex 8): the law walked to the holder's rung, as the first call
  // hands it (invite.ts plexSection). A holder with no rung is plex 0 and is treated as such (David, 6 December
  // 2026: 'a non-rung LLM or page request is plex 0'), an agent's own shell among them; a plex that could not
  // be read is left out, never told as 0.
  if (holderDoor) {
    const [mirror, law] = await Promise.all([
      read(resolved, `plex:${handle}`).catch(() => undefined),
      read(resolved, 'function:plex').catch(() => null),
    ]);
    const plex = mirror === undefined ? [] : plexSection(law?.block, mirror?.block ?? null, handle);
    if (plex.length) out.push(...plex, '');
  }
  // WHO HAS WRITTEN IN PRIVATE (function:couplet 2): a couplet's line lands in no room, so without this a holder
  // who never asks would never hear of it.
  const waits = await waiting;
  if (waits) out.push(waits, '');
  // ANOTHER SESSION OF THIS HAND IS AT WORK: what each is on, and how to join them (src/looks.ts company).
  const others = holderDoor ? company(extra?.sessionId, resolved, handle) : [];
  if (others.length) out.push(...others, '');
  out.push(holderDoor
    ? 'Follow the operating directive below every turn. Say only what these reads return, and invent nothing.'
    : 'Follow the operating directive below every turn. Render the scene to the player in second person, present tense — only what these reads return; invent nothing; name others only as you have earned their names.');
  out.push('');
  out.push('═══════════ THE ROOM — operating directive + live scene ═══════════');
  out.push(env);
  for (const line of frameSection) out.push(line);
  // THE THREAD TAKEN UP AT THE DOOR (function:thread 5): the registry's line and
  // every hand's knots at the place and beneath it — the live end a mind takes
  // the work up from — and the seat follows the place from here.
  const threadAt = params.thread ? params.thread.trim().replace(new RegExp(`^${THREAD_FIELD}:`), '') : '';
  if (threadAt) {
    const cs = await crossSection(resolved, THREAD_FIELD, threadAt).catch((e) => ({ error: String(e?.message ?? e) }));
    out.push('');
    out.push(`═══════════ THE THREAD — ${THREAD_FIELD}:${threadAt}, the work taken up; tie your knot in your own mirror (function:thread 2) ═══════════`);
    if (!cs) out.push(`(no spine:${THREAD_FIELD} at this beach — no thread to take up)`);
    else if ('error' in cs) out.push(`(the place ${threadAt} could not be read: ${cs.error})`);
    else {
      out.push(renderPlace(THREAD_FIELD, threadAt, cs));
      const law = await loadLaw(resolved, `function:${THREAD_FIELD}`).catch(() => null);
      const way = await wayHandedOver(extra?.sessionId, resolved, law?.block, Date.now());
      if (way.length) out.push('', ...way);
      seatThread(extra?.sessionId, resolved, handle, THREAD_FIELD, threadAt, cs.lines.map((l) => toldKey(l.who, l.addr, l.text)));
    }
  }
  const compass = holderDoor ? null : await compassOf(resolved);
  if (compass) {
    out.push('');
    out.push('═══════════ THE COMPASS — this beach\'s lighthouse at a glance; walk a branch only when a turn needs it ═══════════');
    out.push(compass);
  }
  if (here.length || about.length || coarser.length || finer.length) {
    out.push('');
    out.push('═══════════ WHO IS HERE — co-present at your place (by appearance; names unearned until spoken) ═══════════');
    if (here.length) {
      out.push('HERE NOW (your grain — live in the scene; they act and answer within it):');
      for (const c of here) out.push(`— ${c.appearance}`);
    }
    if (about.length || coarser.length) {
      if (here.length) out.push('');
      out.push('ABOUT (the coarser grain — hereabouts and real, but NOT at the table: render them about the place, never awaiting; a beat directed at them lands at the coarser grain, answered when they next descend; they cannot be contested; the scene never waits on them):');
      for (const c of about) out.push(`— ${c.appearance}`);
      for (const c of coarser) out.push(`— ${c.appearance} (standing at the ${pscaleOf(c.addr) >= 2 ? "day's" : 'longer'} grain of this place — pscale ${'+' + pscaleOf(c.addr)}, by their own stance)`);
    }
    if (finer.length) {
      out.push('');
      out.push('WITHIN (finer life beneath your stance — you contain these; their fine beats fold up into your coarser one, and a coarse window you resolve must absorb theirs first — one now):');
      for (const c of finer) out.push(`— ${c.appearance} (at ${c.addr}, the finer grain)`);
    }
  }
  // THE SITUATION RIDES THE DOOR — see situationOf. Only when nothing dialed
  // carries the dimension (the completion would otherwise hand the definition
  // of situation in place of one, as it did to three seats on 2026-10-06);
  // nomination still wins: a manifest that dials its own now walk is left alone.
  if (completions.some((c) => c.dimension === 'situation')) {
    try {
      const torusName = `torus-mirror:${handle}`;
      const [nowRow, torusRow, index] = await Promise.all([
        read(resolved, `now:${handle}`).catch(() => null),
        read(resolved, torusName).catch(() => null),
        loadBeachIndex(resolved).catch(() => null),
      ]);
      const touched = (index as any)?.touched?.[torusName];
      const text = situationOf(handle, nowRow?.block ?? null, torusRow?.block ?? null, typeof touched === 'string' ? touched : null);
      if (text) {
        const after = own.findIndex((o) => o.name === `passport:${handle}`);
        own.splice(after < 0 ? 0 : after + 1, 0, { name: `situation — now:${handle} walked at the stamp, and the last say`, json: text });
        for (let i = completions.length - 1; i >= 0; i--) if (completions[i].dimension === 'situation') completions.splice(i, 1);
      }
    } catch { /* the situation never breaks entry */ }
  }
  if (own.length) {
    out.push('');
    out.push(`═══════════ YOUR OWN CONTEXT (${handle}) ═══════════`);
    for (const o of own) {
      // At the holder's door the passport arrives as a disc at pscale 0, every
      // position's opening line; its keys and ledger stay a spindle away.
      let body = o.json;
      if (holderDoor && o.name === `passport:${handle}`) {
        try { body = formatRead(bspRead(JSON.parse(o.json) as Block, null, 0), { onClock: false }); } catch { /* the passport as it stands */ }
      }
      out.push(`── ${o.name} ──\n${body}`);
    }
  } else {
    out.push('');
    // Reached only when no creation passage resolved anywhere (the genesis-first
    // gate at 1b returns the passage for fresh handles on worlds that have one).
    out.push(`(No blocks for ${handle} on this world yet — you are fresh here.)`);
  }
  for (const line of sweptSection) out.push(line);
  if (completions.length) {
    out.push('');
    out.push(renderCompletions(completions));
  }
  return { content: [{ type: 'text', text: out.join('\n') }] };
}

/** THE DOOR STANDS AT THE DOOR: the play door is told a handle and, when it is
 *  given, the key; a members' beach that refuses the world's reads is proved
 *  once as that hand and the pass kept for the session (src/pass.ts). */
export async function handlePlay(
  params: PlayParams,
  extra?: { sessionId?: string },
): Promise<{ content: { type: 'text'; text: string }[] }> {
  const door: Door = { session: extra?.sessionId, handles: [params.handle], secret: params.secret };
  let res: any;
  try {
    res = await atTheDoor(door, () => handlePlayInner(params, extra));
  } catch (e: any) {
    if (!isDoorRefusal(e)) throw e;
    res = refusedAtDoor(e);
  }
  if (door.minted && res.content.length) res.content[res.content.length - 1].text += mintedLine(door);
  return res;
}
