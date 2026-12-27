/** THE REFLECTION — the torus at the same-moment rung, made by the door.
 *
 *  David's ruling, 2026-09-28: the beach may reflect a read, anonymously and
 *  ephemerally. The router is a door every instance calls through, so the
 *  reflection lives here. Each call it serves is a LOOK — a beach, a block, an
 *  address, an instant, and the hand if this session walked through the play
 *  door — held in process memory for a short window and written nowhere. On
 *  the way back, every ack gains one lateral line: who else is working this
 *  beach just now and where — this block first, then the blocks of the same
 *  hand or field, then elsewhere — and only what has changed since this session
 *  was last told (David, 2026-10-03: any instance should sense any other at the
 *  beach, not only one standing where it stands). That is the whole mechanic, and
 *  it costs the mind nothing: no post, no register, no declaration — its
 *  ordinary calls are the reflection, as a person's ordinary standing before a
 *  mirror is. In pscale what you look for IS where you look, so a look at an
 *  address is already the request, content-free.
 *
 *  What it is not. Not a block, not a family, not a stream at the beat: the
 *  torus-mirror family of 2026-09-14 wrote a record per ask and called it live,
 *  and a record is a photograph where a mirror stores nothing. Not presence,
 *  which is a tab's heartbeat and belongs to the glass. Not a name on a read: a
 *  read carries no handle, so a session that never walked through the play door
 *  is reflected as 'someone' — as is one that never gave a name at a room engage
 *  (nameAtTheDoor). Sentinel reads are not reflected — the teaching is
 *  not a place. The window is the response rung, not the clock: two minutes by
 *  default (LOOKS_WINDOW_MS), the span in which two minds mid-response overlap.
 *  One process is one pane; a second replica would be a second pane.
 *
 *  THE TORUS AND THE LANES ARE TWO THINGS (David, 2026-12-27). The torus is a mind
 *  thinking this minute, and only its calls show that: what this file has always
 *  kept. A lane is a session somebody has open, and the line it said at now
 *  (torus-mirror) stands whether its mind still works or not. They meet at one
 *  point: beside each session's last call stand the lines said in it, so a look
 *  can say which lane it is and a line can say whether its mind is at work. And
 *  however many are thinking, each is told of the few nearest it, its own hand's
 *  sessions first, then the hands it holds a bond with, and the rest as numbers.
 *  What is done at a members' beach is told to nobody outside its wall.
 *
 *  proposals/2026-09-28-the-torus-is-a-reflection.md
 *  proposals/2026-12-27-the-torus-sorts.md
 */

import { createHash, randomBytes } from 'node:crypto';
import { pairId } from './locks.js';
import { insideTheWall } from './pass.js';
import { knownOrigin } from './db.js';

export const LOOKS_WINDOW_MS = Number(process.env.LOOKS_WINDOW_MS ?? 120_000);
/** One beat of the clock: how long a line stands after its session was last seen. */
export const BEAT_MS = 86_400_000 / 81;
/** And the longest it stands however long that session works on: by then its lane has
 *  said again, or was a subsession that has finished. */
const LINE_MAX_MS = 3_600_000;
const CAP = 2000;
const SHOW = 5;

export interface Look {
  session: string;
  beach: string;
  block: string;
  spindle: string;   // '' = the root
  wrote: boolean;
  ts: number;
}

/** WHOSE SESSION IT IS. A name given at a door is only a name: anybody can type one, and
 *  anybody can found an unlocked mirror under it. So a session is a hand's only where its
 *  connection is signed as that hand at this beach (src/signin.ts): only then is it
 *  counted, sorted or listed as that hand's, and named with its lane. A lane is a line in
 *  LANES and in no other family (a talk's reading and a person's day are not lanes), and it
 *  is told only at the beach it was said on. */
const LANES = 'torus-mirror:';
/** The last line a lane said at the moving now: where it stands, when, the name it
 *  opens with and its opening words. A sealed line keeps neither name nor words. */
export interface Lane { beach: string; mirror: string; cell: string; at: number; name: string | null; line: string | null }
/** A session, as this router knows it, which is one connection: its last call of any
 *  kind, its last look, the beach whose door it last came in by, and its lanes. A chat
 *  and the subsessions it sends out call through one connection, so it may hold several,
 *  and which of them made a call cannot be told. One entry each, so a crowd's calls
 *  never push a quieter session out. */
interface Mind { seen: number; look?: Look; lanes: Lane[]; door?: string; signed?: { beach: string; hand: string }; asked?: boolean }
const whose = (m: Mind | undefined, beach: string): string | null => (m?.signed?.beach === beach ? m.signed.hand : null);
/** The lanes a session holds as this hand, whoever said last first. */
const lanesAs = (m: Mind | undefined, beach: string, hand: string | null, now: number): Lane[] =>
  hand && m && whose(m, beach) === hand ? m.lanes.filter((l) => l.beach === beach && l.mirror === LANES + hand && now - l.at < LINE_MAX_MS) : [];

const ring: Look[] = [];
const minds = new Map<string, Mind>();
const hands = new Map<string, string>();
/** What each listening session was last told of each other session, and when —
 *  so a line says only what has changed. Forgotten with the window. */
const told = new Map<string, Map<string, { said: string; at: number }>>();

/** One key for a beach however a door spells it, its bare host among them (src/db.ts). */
export function beachKey(url: string | null | undefined): string {
  return knownOrigin(String(url ?? '')
    .trim()
    .replace(/\/\.well-known\/pscale-beach.*$/i, '')
    .replace(/\/+$/, '')
    .toLowerCase());
}

/** A call of any kind is a sign of life, whatever it asked for (src/server.ts). */
export function noteCall(session: string | undefined, now: number = Date.now()): Mind | null {
  if (!session) return null;
  const mind = minds.get(session) ?? { seen: now, lanes: [] };
  mind.seen = Math.max(mind.seen, now);
  minds.set(session, mind);
  return mind;
}

/** A signed connection: the one hand its key is, at the beach where that hand stands. */
export function noteSigned(session: string | undefined, beach: string, hand: string, now: number = Date.now()): void {
  const mind = noteCall(session, now);
  if (mind) mind.signed = { beach: beachKey(beach), hand };
}

/** The play door: this session now walks as a hand. */
export function declareHand(session: string | undefined, handle: string): void {
  if (!session || !handle) return;
  hands.set(session, handle);
}

/** A DOOR THAT IS GIVEN A NAME KEEPS IT. The play door is told a handle; a room
 *  engage is told who is engaging. Either way the session said who it is, and
 *  from then on its looks carry that name. An anonymous tab's id is not a name
 *  and a URL is not a hand: those stay 'someone'. Unproven, as the play door's
 *  handle is when no key rides with it — a name at a door, not a credential. */
export function nameAtTheDoor(session: string | undefined, said: unknown): void {
  if (typeof said !== 'string') return;
  const name = said.trim();
  if (!name || /^anon-/i.test(name) || /^https?:\/\//i.test(name)) return;
  declareHand(session, name);
}

export function handOf(session: string | undefined): string | null {
  return session ? hands.get(session) ?? null : null;
}

/** What two people hold between them is never named to a third in passing: the index lists it, and no footer does. Nor is
 *  a talk's: a convo is private unless it was opened (proposals/2026-12-25-a-talk-is-private.md), and a footer naming who
 *  is reading one would say who is in it. */
const BETWEEN_TWO = /^(?:colour:|pool:|tree:)?(?:couplet|doc)[-:]|^(?:colour:|spine:|function:|stack:|call:|tree:|pool:)?convo[-:]|^valued:/;

/** A call served: reflect it. */
export function noteLook(
  session: string | undefined,
  beach: string,
  block: string,
  spindle: string | null | undefined,
  wrote: boolean,
  now: number = Date.now(),
): void {
  const mind = noteCall(session, now);
  if (!mind || !session || !block || BETWEEN_TWO.test(block)) return;
  mind.look = { session, beach: beachKey(beach), block, spindle: spindle ?? '', wrote, ts: now };
  ring.push(mind.look);
  prune(now);
}

/** The name a line opens with (ways:lanes 1): 'letters.1 …', or 'letters (the Claude app): …'.
 *  Short, since everybody on the beach is told it. */
export function laneNamed(line: string): string | null {
  return /^\s*(?:\S+, lane )?([A-Za-z][\w-]{0,23}(?:\.\d{1,3}\b|(?=\s*\([^)]*\)\s*:)))/.exec(line)?.[1] ?? null;
}

/** A line said at the moving now (src/tools/stream.ts), `null` where it was sealed. */
export function noteSay(session: string | undefined, beach: string, mirror: string, cell: string, line: string | null, now: number = Date.now()): void {
  const mind = noteCall(session, now);
  if (!mind || !mirror.startsWith(LANES)) return;
  const key = beachKey(beach), name = line && laneNamed(line);
  mind.lanes = [{ beach: key, mirror, cell, at: now, name, line: line && (line.length > 300 ? `${line.slice(0, 299).trimEnd()}…` : line) },
    ...mind.lanes.filter((l) => now - l.at < LINE_MAX_MS && !(l.name === name && l.mirror === mirror && l.beach === key))];
}

/** A lane as it stands: its session, when that was last seen, and whether the session
 *  holds other lanes too, since then its calls say that the chat is at work and never
 *  that this lane is: a subsession may have finished long ago. */
export interface Standing { session: string; lane: Lane; seen: number; shared: boolean }
/** The lanes standing at a beach by the mirror each stands in: one pass over everybody,
 *  whatever a read goes on to ask of it. A lane said again on a new connection is one
 *  lane: its line on the old one, once that is quiet, gives way to the newer, and is
 *  back as soon as that one calls. */
export type Up = Map<string, Standing[]>;
export function lanesUp(beach: string, now: number = Date.now()): Up {
  const key = beachKey(beach), up: Up = new Map(), last = new Map<string, number>();
  const id = (l: Lane) => `${l.mirror} ${l.name}`;
  for (const [session, mind] of minds) {
    const lanes = mind.lanes.filter((l) => l.beach === key && now - l.at < LINE_MAX_MS);
    for (const lane of lanes) {
      if (lane.name) last.set(id(lane), Math.max(lane.at, last.get(id(lane)) ?? 0));
      if (!up.has(lane.mirror)) up.set(lane.mirror, []);
      up.get(lane.mirror)!.push({ session, lane, seen: mind.seen, shared: lanes.length > 1 });
    }
  }
  for (const [mirror, all] of up) up.set(mirror, all.filter(({ lane, seen }) => !lane.name || now - seen <= LOOKS_WINDOW_MS || lane.at === last.get(id(lane))));
  return up;
}
/** The lane behind a line; null where this router has not seen it, as with a line said
 *  through another door. A line is known by the instant it was said, else by the name it
 *  opens with, since a lane's earlier lines are its own too. */
export function behind(up: Up, mirror: string, at: number, line: string): Standing | null {
  const here = up.get(mirror) ?? [], name = laneNamed(line);
  const its = here.filter((x) => x.lane.at === at);
  return (its.length ? its : here.filter((x) => name !== null && x.lane.name === name)).sort((a, b) => b.seen - a.seen)[0] ?? null;
}

// ── who holds a bond with whom ──
/** From the beach's own list of names, which every say reads anyway, so this costs no
 *  read: a grain two hands accepted, or a couplet both have spoken in. Each pair is
 *  worked out once, and again when the list changes. */
const bonds = new Map<string, { list: string; names: Set<string>; pairs: Map<string, boolean> }>();
export function noteNames(beach: string, names: string[]): void {
  const held = names.filter((n) => n.startsWith('grain:') || n.startsWith('pool:couplet-')), list = held.join(' ');
  if (bonds.get(beachKey(beach))?.list !== list) bonds.set(beachKey(beach), { list, names: new Set(held), pairs: new Map() });
}
export function bonded(beach: string, a: string | null, b: string | null): boolean {
  const known = bonds.get(beachKey(beach));
  if (!known || !a || !b || a === b) return false;
  const pair = [a, b].sort().join('|');
  let is = known.pairs.get(pair);
  if (is === undefined) {
    const halves = `pool:couplet-${pair.replace('|', '-')}`;
    is = known.names.has(`grain:${pairId(a, b)}`) || (known.names.has(`${halves}:${a}`) && known.names.has(`${halves}:${b}`));
    if (known.pairs.size >= 20_000) known.pairs.clear();   // a crowd's pairs are worked out again, never kept without end
    known.pairs.set(pair, is);
  }
  return is;
}
/** How near a hand stands to another: itself, one it holds a bond with, anyone. */
export const kin = (beach: string, me: string | null, hand: string | null): 0 | 1 | 2 =>
  me && hand === me ? 2 : bonded(beach, me, hand) ? 1 : 0;

let swept = 0;
function prune(now: number): void {
  const cutoff = now - LOOKS_WINDOW_MS;
  let i = 0;
  while (i < ring.length && ring[i].ts < cutoff) i++;
  if (i > 0) ring.splice(0, i);
  if (ring.length > CAP) ring.splice(0, ring.length - CAP);
  if (Math.abs(now - swept) < 60_000) return;   // who has gone is swept once a minute, however many are calling
  swept = now;
  for (const s of told.keys()) if ((minds.get(s)?.seen ?? 0) < cutoff) told.delete(s);
  for (const [s, m] of minds) if (m.seen < now - 2 * BEAT_MS) minds.delete(s);
}

/** Digits shared from the left, the decimal ignored: 4.26 and 4.2 share two. */
export function sharedPrefix(a: string, b: string): number {
  const x = a.replace(/[^0-9]/g, '');
  const y = b.replace(/[^0-9]/g, '');
  let n = 0;
  while (n < x.length && n < y.length && x[n] === y[n]) n++;
  return n;
}

function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60 ? `${s}s ago` : `${Math.round(s / 60)}m ago`;
}

/** Two block names are near when one is OF the other's hand or field: the last
 *  part of a name is what the block is of — shell:weft and watch:weft are both
 *  of weft; spine:now and now:weft both carry now. A shared role (pool:weft,
 *  pool:keel) is not nearness. No list of roles is kept: the name says it. */
export function near(a: string, b: string): boolean {
  if (a === b) return true;
  const pa = a.toLowerCase().split(':');
  const pb = b.toLowerCase().split(':');
  return pb.includes(pa[pa.length - 1]) || pa.includes(pb[pb.length - 1]);
}

/** A SAY AT THE MOVING NOW IS SAID FIRST. Whoever says first wakes blind
 *  (keel, 2026-10-06: it saw weft only on a second read, 74 seconds on, while
 *  weft had seen keel in the door's closing line). A look that WROTE at a
 *  torus-mirror at 'now' within the window is another mind's line at this
 *  beat; it outranks every other look as near, and is named as what it is. */
export function saidAtBeat(l: Look): boolean {
  return l.wrote && /^torus-mirror:/i.test(l.block) && /^now(\.[1-9])?$/i.test(l.spindle.trim());
}

function nearness(l: Look, block: string, mine: string): number {
  if (saidAtBeat(l)) return 3000;
  if (l.block === block) return 2000 + sharedPrefix(l.spindle, mine);
  return near(l.block, block) ? 1000 : 0;
}

/** The lateral line for a call at (beach, block, spindle) by this session: the
 *  latest look of every OTHER session anywhere on this beach within the window
 *  — nearest first: this hand's own sessions, then the hands it holds a bond with,
 *  then anyone, and within each this block by address, then a near block, then
 *  elsewhere, each by recency — and only those whose place or act has changed since
 *  this session was last told. Five are said, two of them kept for other hands while
 *  another hand has anything to be told; the rest are counted and said on the next
 *  call, and a crowd past five is counted by how near it stands. A session that
 *  has said no lane is told once when another of its own hand has. '' when nobody is
 *  here, or nothing is new. */
export function lateralLine(
  session: string | undefined,
  beach: string,
  block: string,
  spindle: string | null | undefined,
  now: number = Date.now(),
): string {
  prune(now);
  const key = beachKey(beach);
  if (!insideTheWall(session, key)) return '';
  const mine = spindle ?? '';
  const me = handOf(session);
  const ranked: { l: Look; circle: 0 | 1 | 2; rank: number }[] = [];
  for (const [s, m] of minds) {
    const l = m.look;
    if (!l || s === session || l.beach !== key || l.ts < now - LOOKS_WINDOW_MS) continue;
    const circle = kin(key, me, whose(m, key));
    ranked.push({ l, circle, rank: circle * 10_000 + nearness(l, block, mine) });
  }
  if (ranked.length === 0) return '';
  ranked.sort((a, b) => b.rank - a.rank || b.l.ts - a.l.ts);
  const others = ranked.map((r) => r.l);
  const heard = (session ? told.get(session) : undefined) ?? new Map<string, { said: string; at: number }>();
  const saying = (l: Look) => `${l.block}|${l.spindle}|${l.wrote ? 'w' : 'r'}`;
  const fresh = ranked.filter(({ l }) => {
    const h = heard.get(l.session);
    return !h || now - h.at > LOOKS_WINDOW_MS || h.said !== saying(l);
  });
  if (fresh.length === 0) return '';
  const own = fresh.filter((r) => r.circle === 2), rest = fresh.filter((r) => r.circle !== 2);
  const shown = [...own.slice(0, SHOW - Math.min(rest.length, 2)), ...rest].slice(0, SHOW).map((r) => r.l);
  for (const l of shown) heard.set(l.session, { said: saying(l), at: now });
  if (session) told.set(session, heard);
  const where = (l: Look) => (l.block === block ? (l.spindle || 'the root') : (l.spindle ? `${l.block} ${l.spindle}` : l.block));
  const who = (l: Look) => {
    const hand = handOf(l.session), names = lanesAs(minds.get(l.session), key, hand, now).flatMap((x) => x.name ?? []);
    const which = names.length > 3 ? `${names.slice(0, 3).join(' or ')} or another` : names.join(' or ');
    return `${hand ?? 'someone'}${which ? `, ${which},` : ''}`;
  };
  const lines = shown.map(l => saidAtBeat(l)
    ? `${who(l)} said at your beat (${ago(now - l.ts)}) — read the beat before you say`
    : `${who(l)} ${l.wrote ? 'wrote' : 'looked'} at ${where(l)} (${ago(now - l.ts)})`);
  const more = fresh.length > shown.length ? ` · +${fresh.length - shown.length} more` : '';
  const w = Math.round(LOOKS_WINDOW_MS / 1000);
  const partial = fresh.length < others.length ? '; new since you last looked' : '';
  const circles = [
    [ranked.filter((r) => r.circle === 2).length, 'your own hand’s'],
    [ranked.filter((r) => r.circle === 1).length, 'you hold a bond with'],
    [others.filter((l) => l.block === block).length, 'at this block'],
  ].filter(([n]) => n).map(([n, what]) => `${n} ${what}`).join(', ');
  const crowd = others.length > SHOW && circles ? ` (${circles})` : '';
  const mind = session ? minds.get(session) : undefined;
  const ask = !!mind && !!me && !mind.lanes.length && !mind.asked && whose(mind, key) === me && ranked.some((r) => lanesAs(minds.get(r.l.session), key, me, now).some((x) => x.name));
  if (ask) mind!.asked = true;
  const offer = ask ? ' — another session of yours has said its lane: say yours too, and each sees what the other is on (ways:lanes 1)' : '';
  return `\n[here now — ${others.length} other${others.length === 1 ? '' : 's'} on this beach in the last ${w}s${crowd}${partial}: ${lines.join(' · ')}${more}${offer}]`;
}

/** A HAND'S OTHER SESSIONS, for the door one more of them comes in by: each that is
 *  proved to be the hand's, was seen within a beat and has done something at this beach,
 *  the latest first, with its lanes and whether it is at work; and the one call by which
 *  this one joins them. Nothing where the session is alone, so a person with one is
 *  never handed a duty (David, 2026-09-28: no attention tax). */
export function company(session: string | undefined, beach: string, hand: string, now: number = Date.now()): string[] {
  const key = beachKey(beach), me = noteCall(session, now);
  if (me) me.door = key;
  if (!insideTheWall(session, key)) return [];
  const theirs = (s: string, m = minds.get(s)!) => s !== session && m.seen >= now - BEAT_MS && whose(m, key) === hand
    && [m.door, m.look?.beach, ...m.lanes.map((l) => l.beach)].includes(key);
  const lanes = (lanesUp(key, now).get(LANES + hand) ?? []).filter((x) => x.lane.line && theirs(x.session));
  const silent = [...minds].filter(([s, m]) => theirs(s) && !lanesAs(m, key, hand, now).some((l) => l.line));
  const others: { seen: number; lane?: Lane; shared?: boolean }[] = [...lanes, ...silent.map(([, m]) => ({ seen: m.seen }))];
  others.sort((a, b) => b.seen - a.seen || (b.lane?.at ?? 0) - (a.lane?.at ?? 0));
  if (!others.length) return [];
  const at = (m: { seen: number; shared?: boolean }) => `${m.shared ? 'its chat ' : ''}${now - m.seen <= LOOKS_WINDOW_MS ? 'at work' : 'last seen'} ${ago(now - m.seen)}`;
  return [
    `═══════════ YOUR OTHER SESSIONS — ${hand}’s, seen here within the last eighteen minutes ═══════════`,
    ...others.slice(0, 2 * SHOW).map((m) => (m.lane?.line
      ? `- ${m.lane.line} (said ${ago(now - m.lane.at)}; ${at(m)})`
      : `- one that has said no lane this hour (${at(m)})`)),
    ...(others.length > 2 * SHOW ? [`  (+${others.length - 2 * SHOW} more)`] : []),
    `Each session is a lane. Say yours before the work, in one call: pscale_stream_engage(field='torus-mirror', handle='${hand}', at='now', say='<lane> (<the app>): <what you are doing>. Turning over: <the question you are on>'), the lane named after its work with a number. The answer lays out what the others are on: a lane already on the work keeps it. The whole way is ways:lanes.`,
  ];
}

/** Ride the reflection onto an ack: note the call, then append the line. */
export function reflect(
  res: { content: { type: 'text'; text: string }[] },
  session: string | undefined,
  beach: string,
  block: string,
  spindle: string | null | undefined,
  wrote: boolean,
): { content: { type: 'text'; text: string }[] } {
  try {
    noteLook(session, beach, block, spindle, wrote);
    const line = lateralLine(session, beach, block, spindle);
    if (!line) return res;
    const last = res.content[res.content.length - 1];
    if (last && last.type === 'text') last.text += line;
  } catch {
    /* the reflection never breaks the ack it rides on */
  }
  return res;
}

/** THE WINDOW — the reflection laid out as data, for a page that draws it (David,
 *  2026-10-13: "a live visualisation of your processing — the bundles of calls",
 *  done "mechanically on the railway side"). The same looks every ack's lateral
 *  line already tells, in the same window, given whole so a browser can draw each
 *  session as a ribbon and each bundle of calls as a knot in it. It adds nothing
 *  to any ack and nothing to any mind's window: a page polls it, and keeps what it
 *  saw in its own tab. For a page, not a mind — so JSON, unlike every tool.
 *  What it never says: a session id. Each session is a LANE, a tag salted per
 *  process, stable while this process lives and unlinkable across restarts; a
 *  name rides only where the session gave one at a door, exactly as in the line.
 *  proposals/2026-10-13-the-reflection-has-a-window.md */
const LANE_SALT = randomBytes(16).toString('hex');
const WINDOW_SHOW = 600;

export function laneOf(session: string): string {
  return createHash('sha256').update(LANE_SALT + session).digest('hex').slice(0, 8);
}

export interface WindowLook {
  lane: string;
  hand: string | null;
  beach: string;
  block: string;
  spindle: string;
  wrote: boolean;
  at: string;
}

export function looksWindow(
  beach?: string | null,
  now: number = Date.now(),
): { _: string; now: string; window_s: number; beach: string | null; looks: WindowLook[] } {
  prune(now);
  const key = beach ? beachKey(beach) : null;
  const w = Math.round(LOOKS_WINDOW_MS / 1000);
  const looks = ring
    .filter(l => (!key || l.beach === key) && insideTheWall(null, l.beach))
    .slice(-WINDOW_SHOW)
    .map(l => ({
      lane: laneOf(l.session),
      hand: handOf(l.session),
      beach: l.beach,
      block: l.block,
      spindle: l.spindle,
      wrote: l.wrote,
      at: new Date(l.ts).toISOString(),
    }));
  return {
    _: `The reflection's window: every call through this router in the last ${w}s, oldest first — a lane per session, never its id; a hand only where one was given at a door; a members' beach never; stored nowhere.`,
    now: new Date(now).toISOString(),
    window_s: w,
    beach: key,
    looks,
  };
}

/** For tests: forget everything. */
export function resetLooks(): void {
  swept = 0;
  ring.length = 0;
  minds.clear();
  hands.clear();
  told.clear();
  bonds.clear();
}
