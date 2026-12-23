/**
 * tools/networking.ts — pscale_networking: THE COUPLET, and SAND on values above it.
 *
 * One door for everything between two people, or a person and an agent: say, read, share a thing,
 * say what it was worth, pass it on, and read the community of a topic. It is an envelope: every
 * act in it is a write an AI could make by hand from function:couplet, and by hand it takes a
 * dozen calls in order, a key looked for in a vault and shown to the window, and a label written
 * after its line. Cold runs of 23 December 2026 lost lines at each of those, small models most.
 *
 * It takes the place of the driver of SAND v2 (keep, reply, forward, drop, hau over credits), which
 * ran one day, 25 August 2026. David, 23 December 2026: "There is no transference, nothing is
 * actually 'given'." So a value replaces the credit, the book's SQ is read from values alone, and
 * a sealed line keeps its label open beside it, where v2 lost sight of any line a grain sealed. The
 * arithmetic of v2 stays in sand.ts for pscale_verify_rider and the tickets. The design, whole:
 * proposals/2026-12-23-the-couplet-system.md.
 *
 * A sed (14 Dec 2026, network-sed:keel 5, pool:weft 1262) is scanned here as before, by `channel`:
 * every member reads the one block, so an ask beneath its asker's own position has reached everyone
 * the moment it is written, and nothing in a sed is relayed.
 */

import { createHash, randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Block, writeAt } from '../bsp.js';
import { loadBlock, saveBlock, appendToBeach, resolveFederationOrigin, indexNames, readIndex, DEFAULT_BEACH } from '../db.js';
import * as wire from '../pscale-wire.js';
import { sealer, readSeal, wearFor, colourTurns } from '../colour.js';
import {
  deriveKeypair, forgetDerived, formatPublicKeys, keyringHandles, publicKeysFromSpine, selfDecrypt, grayMode,
  newGroupKey, wrapGroupKey, unwrapGroupKey, groupEncryptContent, groupDecryptContent,
} from '../keys.js';
import { atTheDoor, isDoorRefusal, refusedAtDoor } from '../pass.js';
import { signedHand } from '../hand.js';
import { handOf } from '../looks.js';
import { isRider } from '../sand.js';
import { isEntryNode } from './pool.js';
import { handleKeyPublish } from './keys.js';
import { handleBsp } from './bsp.js';
import {
  LINE_MAX, colourOf, halfOf, listOf, valuedOf, lineAt, readLineAddress, otherOf, halvesIn, halfPurpose, keyPurpose, openedNote, topicOf,
  linesOf, labelOf, labelNode, heldIn, carriesIn, countedFrom, keepNode, keepsIn, worthOf, sqOf, pairOf,
  linksIn, linkEntry, linkMark, linkProof, linkTo, readLink, joinedAs, reachedSaying, sentSaying, saysAi, PAGE, AN_AI,
  type Held, type Keep, type Label, type Line, type Link,
} from '../couplet.js';

// ── The sed scan (network-sed:keel 5) ──

/** One ask or reply in a sed: a rider-bearing slot beneath a member's position,
 *  in the slot shape of sand-rider 3.1 ({_: words, 1: from, 2: reply-to, 3: stamp, 9: rider}). */
export interface SedItem {
  address: string;      // '21.2': the position, then the slot beneath it
  position: string;     // '21'
  declaration: string;  // the first line of the position's underscore, its member's own words
  from: string | null;  // field 1, the slot's author
  text: string;         // the slot's underscore
  rider: string;        // the rider's own line
  topic: string | null; // the rider's 5
  stamp: string | null; // field 3, the arrival stamp (ISO)
  ms: number;           // that instant, 0 when the slot carries none
  re: string | null;    // a reply's ask: field 2, else 're: <address>' in its rider
}

const lineOf = (v: any): string => { while (v && typeof v === 'object') v = v._; return typeof v === 'string' ? v : ''; };
const firstLine = (s: string, n = 160): string => { const l = s.split('\n')[0].trim(); return l.length > n ? l.slice(0, n - 1) + '…' : l; };

/** The ask a reply names, as '<position>.<slot>': 'sed:network:11.2', '11/2' and '11,2' all read '11.2'. */
function askAddress(raw: string): string | null {
  const m = /(\d+)(?:[./,](\d+))?$/.exec(raw.trim().replace(/^sed:[^:\s]+:/, '').replace(/[).,;:]+$/, ''));
  return m ? (m[2] ? `${m[1]}.${m[2]}` : m[1]) : null;
}

/**
 * Scan a sed for what is new since `sinceMs` (epoch milliseconds of the newest
 * arrival stamp already seen; 0 for everything). Positions are the two-digit
 * places the beach gives in landing order (11 to 19, 21 …); the root's 9 is the
 * collective's own, never a member's. The scanner's own positions are the one
 * its agent_id names ('sed:<collective>:<position>'), every position whose
 * shell_ref ends in its handle, and every position holding a slot it wrote
 * (field 1). Returned: the others' asks, and the replies that name one of the
 * scanner's own asks, oldest first, at most `cap` of them, the marker moving
 * only as far as what was returned.
 */
export function scanSed(block: Block, agentId: string, sinceMs: number, cap = 60) {
  const items: SedItem[] = [];
  const declarations = new Map<string, string>();
  const shells = new Map<string, string>();
  for (const d1 of '12345678') {
    const row = (block as any)[d1];
    if (!row || typeof row !== 'object') continue;
    for (const d2 of '123456789') {
      const pos = row[d2];
      if (pos == null) continue;
      const position = d1 + d2;
      const declaration = firstLine(lineOf(pos));
      declarations.set(position, declaration);
      if (typeof pos !== 'object') continue;
      const hidden = pos._ && typeof pos._ === 'object' ? pos._ : null;
      const ref = typeof pos['1'] === 'string' ? pos['1'] : hidden && typeof hidden['1'] === 'string' ? hidden['1'] : '';
      if (ref) shells.set(position, ref);
      for (const d3 of '123456789') {
        const node = pos[d3];
        if (!isRider(node)) continue;
        const rider = lineOf(node['9']);
        const stamp = typeof node['3'] === 'string' && !isNaN(Date.parse(node['3'])) ? node['3'] : null;
        const reRaw = typeof node['2'] === 'string' && node['2'].trim() ? node['2'] : (/\bre:\s*(\S+)/i.exec(rider)?.[1] ?? '');
        items.push({
          address: `${position}.${d3}`, position, declaration,
          from: typeof node['1'] === 'string' ? node['1'] : null,
          text: lineOf(node), rider,
          topic: typeof node['9']['5'] === 'string' ? node['9']['5'] : null,
          stamp, ms: stamp ? Date.parse(stamp) : 0,
          re: reRaw ? askAddress(reRaw) : null,
        });
      }
    }
  }
  const handle = agentId.toLowerCase().replace(/^.*[/:]/, '');
  const named = /^sed:[^:]+:(\d{2,})$/.exec(agentId)?.[1];
  const mine = new Set<string>(named ? [named] : []);
  for (const [p, ref] of shells) if (handle && ref.toLowerCase().replace(/^.*[/:]/, '') === handle) mine.add(p);
  for (const i of items) if (i.from && i.from === agentId) mine.add(i.position);
  const fresh = (i: SedItem) => (i.ms ? i.ms > sinceMs : sinceMs === 0);
  const wanted = items
    .filter((i) => !mine.has(i.position) && fresh(i)
      && (i.re ? mine.has(i.re.split('.')[0]) && i.re.includes('.') : true))
    .sort((a, b) => a.ms - b.ms);
  const shown = wanted.slice(0, cap);
  return {
    members: declarations.size,
    mine: [...mine].sort(),
    asks: shown.filter((i) => !i.re),
    replies: shown.filter((i) => i.re),
    more: wanted.length - shown.length,
    marker: shown.reduce((m, i) => Math.max(m, i.ms), sinceMs),
  };
}

function sedReport(block: Block, channel: string, beach: string, agentId: string, sinceMs: number): string {
  const s = scanSed(block, agentId, sinceMs);
  const when = (ms: number) => (ms ? new Date(ms).toISOString() : 'the start');
  const item = (i: SedItem, head: string) => [
    `## ${i.address}${head} — from ${i.position}: ${i.declaration || '(no declaration)'} — ${i.stamp ?? 'no arrival stamp at its 3'}`,
    `  ${i.text.length > 600 ? i.text.slice(0, 600) + '…' : i.text}`,
    ...(i.rider ? [`  rider: ${i.rider}${i.topic ? ` · topic ${i.topic}` : ''}`] : []),
  ];
  const L: string[] = [];
  L.push(`pscale_networking — ${channel} @ ${beach}  (neuron: ${agentId}; a sed broadcasts, so this scan only reads)`);
  L.push(`${s.members} member${s.members === 1 ? '' : 's'} · your position${s.mine.length === 1 ? '' : 's'}: ${s.mine.length ? s.mine.join(', ') : `none found, so no replies can be yours: pass agent_id "${channel}:<your position>"`}`);
  L.push('');
  L.push(`# Asks since the cursor (${s.asks.length})`);
  for (const a of s.asks) L.push(...item(a, ''));
  if (!s.asks.length) L.push('(no new asks from the others since the cursor)');
  L.push('');
  L.push(`# Replies to your asks (${s.replies.length})`);
  for (const r of s.replies) L.push(...item(r, ` re ${r.re}`));
  if (!s.replies.length) L.push('(no new replies to your asks)');
  L.push('');
  if (s.more > 0) { L.push(`${s.more} more stand past the new marker: scan again with it.`); L.push(''); }
  L.push('# Marker');
  L.push(`previous: ${sinceMs} (${when(sinceMs)})`);
  L.push(`new:      ${s.marker} (${when(s.marker)})`);
  L.push(`(a sed's cursor is the newest arrival stamp seen, in milliseconds: store marker_new and pass it back as since_marker)`);
  L.push('');
  L.push(`Nothing here is matched or ranked: read each ask against your person's declaration and passport, and tell them only what fits. With their yes, reply beneath your own position, the slot shape of sand-rider 3.1 with the ask at its 2: bsp(agent_id="${beach}", block="${channel}", spindle="<your position>", append=true, content={_: "<your reply>", 1: "<you>", 2: "<the ask's address>", 3: "<now, ISO>", 9: {_: "rider · re: <the ask's address>"}}) (network-sed:keel 6).`);
  return L.join('\n');
}

// ── The hand of the call ──

interface Hand { origin: string; me: string; key: string; word: string; session: string; carries?: boolean }
const today = () => new Date().toISOString().slice(0, 10);
const text = (t: string) => ({ content: [{ type: 'text' as const, text: t }] });
/** A refusal said plainly to the caller: what stands in the way, and the next step. */
class Told extends Error {}

const passport = async (origin: string, handle: string): Promise<any | null> => (await loadBlock(origin, `passport:${handle}`).catch(() => null))?.block ?? null;
const publishedHalf = (pass: any): string | null => publicKeysFromSpine(pass?.['9'])?.x25519 ?? null;
const opens = async (word: string, me: string, half: string) => formatPublicKeys(await deriveKeypair(word, me)).x25519 === half;

/** A word found in a hand's vault, kept in memory for the length of a talk under the key that opened the vault, so a
 *  call that carries another key finds nothing here; never returned, never written. */
const found = new Map<string, { word: string; ms: number }>();
const FOUND_MS = 30 * 60_000;

/**
 * The word a hand's copies open with. Usually its one key. A hand whose published halves were made from
 * another word keeps that word in its own vault, sealed under its key; it is looked for there, in memory,
 * and proved against the half the passport publishes, so no window ever shows it (the shared lock is
 * opened from the vault the same way, src/latch.ts). Null when none of the hand's words is the one.
 */
async function openingWord(origin: string, me: string, key: string, half: string): Promise<string | null> {
  if (await opens(key, me, half)) return key;
  const hand = signedHand.getStore(), named = (word: string) => { if (hand) (hand.opened ??= []).push(word); return word; };
  const at = createHash('sha256').update(`${origin}|${me}|${half}|${key}`).digest('hex'), kept = found.get(at);
  if (kept && Date.now() - kept.ms < FOUND_MS) return named(kept.word);
  const vault = (await loadBlock(origin, `vault:${me}`).catch(() => null))?.block;
  const sealed: any[] = [];
  const walk = (n: any, said: string) => {
    if (!n || typeof n !== 'object') return;
    if (grayMode(n) === 'self') { sealed.push([n, said]); return; }
    for (const k of Object.keys(n)) walk(n[k], typeof n._ === 'string' ? n._ : '');
  };
  walk(vault, '');
  const about = /privacy key|private (channel|line|grain|word)|published (key|half|halves)|enc_secret|seal(ing|ed)? (word|key)/i;
  const tries: string[] = [];
  for (const [env, said] of sealed) {
    const t = await selfDecrypt(env, key, origin).catch(() => null);
    if (!t || !(about.test(t) || about.test(said))) continue;
    const bits = [...t.matchAll(/["“`']([^"”`']{4,120})["”`']/g)].map((m) => m[1]);
    for (const part of t.split(/[:=]\s+/).slice(1)) bits.push(part.split(/\s+(?:—|–|-|·|\|)\s+|[;\n]|\.\s|\s\(/)[0], part.split(/\s/)[0]);
    if (t.length <= 120) bits.push(t);
    for (const b of bits.map((x) => x.trim().replace(/[.,]$/, ''))) if (b.length >= 4 && b.length <= 120 && b !== key && !tries.includes(b)) tries.push(b);
  }
  for (const word of tries.slice(0, 16)) {
    if (!(await opens(word, me, half))) continue;
    for (const [k, v] of found) if (Date.now() - v.ms > FOUND_MS) found.delete(k);
    found.set(at, { word, ms: Date.now() });
    return named(word);
  }
  return null;
}

/** The hand a call acts as: its passport standing, its halves published (made now from its key where none are), its word found. */
async function handOfCall(origin: string, me: string, key: string | undefined, named: string | undefined, session: string): Promise<Hand> {
  const signed = signedHand.getStore();
  if (signed && signed.handle !== me) throw new Told(`This connection writes as ${signed.handle}, so it can act only for ${signed.handle} (agent_id="${signed.handle}").`);
  if (!key) throw new Told(`This needs ${me}'s own key: use the connection that writes as ${me}, or pass secret=<their key>.`);
  let pass = await passport(origin, me);
  if (!pass) throw new Told(`No passport:${me} stands at ${origin}. A handle is spelled exactly as its passport spells it; a person with none makes one first (https://happyseaurchin.com/make-your-shell).`);
  let half = publishedHalf(pass);
  if (!half) {
    const said = (await handleKeyPublish({ handle: me, agent_id: origin, secret: key, ...(named ? { enc_secret: named } : {}) } as any, { sessionId: session })).content.map((c: any) => c.text).join('\n');
    pass = await passport(origin, me); half = publishedHalf(pass);
    if (!half) throw new Told(`${me} has no published keys yet, and publishing them did not go through: ${said.split('\n')[0]}`);
  }
  const word = named && (await opens(named, me, half)) ? named : await openingWord(origin, me, key, half);
  if (!word) throw new Told(`${me}'s published keys were made from another word than this key, and no entry of vault:${me} holds it. Ask your person for their privacy word and pass it once as enc_secret, or keep it in their vault as an entry that says "privacy key: <the word>".`);
  return { origin, me, key, word, session };
}

// ── What a hand makes of its own side ──

const load = async (origin: string, name: string): Promise<any | null> => (await loadBlock(origin, name))?.block ?? null;

/** Everything on my side of a couplet, made where it is missing and left alone where it stands. The first to
 *  come makes the key; whoever comes second finds their copy in it. */
async function mySide(h: Hand, them: string, called: string | undefined): Promise<{ held: Held; list: any; made: boolean; started: boolean }> {
  const { origin, me, key, word } = h;
  if (them === me) throw new Told('A couplet is between two: this names the same hand twice.');
  const colour = colourOf(me, them);
  let keyBlock = await load(origin, colour), started = false;
  if (!keyBlock) {
    const pass = await passport(origin, them);
    if (!pass) {
      const loose = (x: string) => x.toLowerCase().replace(/[\s_-]+/g, '');
      const near = (await indexNames(origin).catch(() => [] as string[])).filter((n) => n.startsWith('passport:') && loose(n.slice(9)) === loose(them)).map((n) => n.slice(9));
      throw new Told(`No passport:${them} stands here${near.length ? `; did you mean ${near.join(' or ')}?` : '. Handles are spelled as their passports spell them.'}`);
    }
    if (!publishedHalf(pass)) throw new Told(`${them} has published no keys yet, so nothing can be sealed to them. They need only ask their own AI "what's new in my couplets?" once, which publishes them; then ask again.`);
    const said = (await handleBsp({ agent_id: origin, block: colour, members: [me, them].sort(), content: keyPurpose(me, them), new_lock: key, secret: key, enc_secret: word } as any, { sessionId: h.session })).content.map((c: any) => c.text).join('\n');
    keyBlock = await load(origin, colour);
    if (!keyBlock) throw new Told(`The couplet's key could not be made: ${said.split('\n')[0]}`);
    started = true;
  }
  const turn = colourTurns(keyBlock).pop();
  if (!turn || !keyringHandles(turn.node['1']).includes(me)) throw new Told(`${colour} holds no copy of its key for ${me}, so this couplet was not made with ${me}'s passport as it stands.`);
  const half = halfOf(me, them);
  let made = started;
  if (!(await load(origin, half))) { await saveBlock(origin, half, { _: halfPurpose(me, them) }, { new_lock: key, hasContent: true }); made = true; }
  let list = await load(origin, listOf(me));
  let held = heldIn(list).find((x) => x.them === them && !x.aside);
  if (!held) {
    const entry = { _: `${(called ?? them).replace(/ · /g, ' ')} · ${them} · couplet-${pairOf(me, them)}`, '1': 'read to 0' };
    await addToList(h, entry);
    list = await load(origin, listOf(me));
    held = heldIn(list).find((x) => x.them === them && !x.aside);
    made = true;
    if (!held) throw new Told(`${listOf(me)} did not take the new entry.`);
  }
  if (started && (await load(origin, `pool:${them}`))) {
    await appendToBeach(origin, `pool:${them}`, { _: openedNote(me, them), '1': me, '2': '', '3': new Date().toISOString() }).catch(() => null);
  }
  return { held, list, made, started };
}

/** A new entry in my own list, the list made with it where there is none. */
async function addToList(h: Hand, entry: any): Promise<void> {
  if (await load(h.origin, listOf(h.me))) await appendToBeach(h.origin, listOf(h.me), entry, h.key);
  else await saveBlock(h.origin, listOf(h.me), { _: `${h.me}'s couplets: who, their handle, the couplet; how far read, sealed; organic, or an AI, where a link has said so. How it works: function:couplet.`, '1': entry }, { new_lock: h.key, hasContent: true });
}

/** A line of my own list written at its place. */
async function setInList(h: Hand, slot: string, field: string, value: unknown): Promise<void> {
  const list = await load(h.origin, listOf(h.me));
  const at = `${slot}.${field}`;
  writeAt(list, at, value as any);
  await saveBlock(h.origin, listOf(h.me), list, { spindle: at, pscale_attention: -1, secret: h.key, hasContent: true });
}

/** One line said in my half, its words sealed and its label, if it is a pass, open beside them. */
async function sayLine(h: Hand, them: string, words: string, label: Label | null): Promise<string> {
  const sealed = (await sealer(h.origin, colourOf(h.me, them), h.word, h.me))(words);
  if (sealed.how === 'letter') throw new Told(`${h.me}'s copy of this couplet's key does not open, so nothing was said.`);
  const ack = await appendToBeach(h.origin, halfOf(h.me, them), { _: sealed.envelope, '1': h.me, '2': '', '3': new Date().toISOString(), ...(label ? { '9': labelNode(label) } : {}) } as any, h.key);
  return String(ack.slot);
}

// ── Reading ──

const point = (origin: string, block: string, slot: string) => wire.readShape(origin, block, slot, null).catch(() => null);

interface Mark { slot: number; at: string }
async function markOf(h: Hand, held: Held): Promise<Mark> {
  let said = typeof held.mark === 'string' ? held.mark : '';
  if (!said && held.mark?._) { await wearFor([held.mark], h.origin, h.word, h.me); said = readSeal(held.mark, h.origin)?.text ?? ''; }
  const m = /read to (\d+)(?: at (\S+))?/.exec(said);
  return { slot: m ? parseInt(m[1], 10) : 0, at: m?.[2] ?? '' };
}

/** The lines of a half past a mark. Once a mark has its moment only what landed since is asked for, so a
 *  couplet years long costs what is new in it and never its length. */
async function linesPast(origin: string, half: string, mark: Mark): Promise<Line[] | null> {
  if (mark.at) {
    try {
      // Asked from two minutes before, since a line can land in the second of the last one read and two clocks
      // differ; the slot, which only ever grows, says which are new.
      const since = new Date(Date.parse(mark.at) - 120_000).toISOString();
      const r = await fetch(`${wire.endpoint(origin, half)}&stamps&since=${encodeURIComponent(since)}`, { signal: AbortSignal.timeout(8000) });
      if (r.ok) {
        const moved = Object.keys((await r.json() as any).stamps ?? {}).map((a) => a.split('.')[0].replace(/^0+/, '')).filter((a) => a && !a.includes('0') && Number(a) > mark.slot);
        const slots = [...new Set(moved)].sort((a, b) => Number(a) - Number(b));
        const nodes = await Promise.all(slots.map((s) => point(origin, half, s)));
        return slots.map((slot, i) => ({ slot, node: nodes[i] })).filter((l) => isEntryNode(l.node));
      }
    } catch { /* a beach that keeps no stamps: read whole below */ }
  }
  const block = await load(origin, half);
  return block ? linesOf(block).filter((l) => Number(l.slot) > mark.slot) : null;
}

interface Trail { hands: string[]; topic: string; thing: string; first: string }
/** The trail behind a line, followed back hand by hand: each line stands in a half only its own hand writes, was
 *  said to the hand that comes next, and carries the same thing. Null where it does not hold. Talk has one hand. */
async function trailOf(origin: string, ref: string): Promise<Trail | null> {
  const hands: string[] = [];
  let at = ref, topic = '', thing = '';
  for (let i = 0; i < 9; i++) {
    const a = readLineAddress(at);
    const node = a ? await point(origin, a.half, a.slot) : null;
    if (!a || !isEntryNode(node)) return null;
    const label = labelOf(node);
    hands.unshift(a.hand);
    if (i === 0) { if (!label) return { hands, topic, thing, first: at }; topic = label.topic; thing = label.thing; }
    else if (!label || label.topic !== topic || label.thing !== thing) return null;
    if (!label!.by) return { hands, topic, thing, first: at };
    const before = readLineAddress(label!.by);
    if (!before || otherOf(before.pair, before.hand) !== a.hand) return null;
    at = label!.by;
  }
  return null;
}

const when = (iso: string) => (iso ? iso.slice(0, 16).replace('T', ' ') : '');

/** One line as an AI is handed it: number, moment, words, and for a pass what it is and what can be done with it. */
async function shown(h: Hand, them: string, l: Line): Promise<string> {
  const words = readSeal(l.node._, h.origin)?.text ?? (typeof l.node._ === 'string' ? l.node._ : '');
  const label = labelOf(l.node);
  const out = [`${l.slot} · ${when(l.node['3'])} — ${words}`];
  const doc = /\bdoc:([A-Za-z0-9_-]+):([a-z0-9]+)\b/.exec(words);
  if (doc) out.push(`   a document, kept by ${doc[1]}: open it with thing="${doc[0]}"`);
  if (label) {
    const t = await trailOf(h.origin, lineAt(them, h.me, l.slot));
    out.push(`   shared under "${label.topic}"${label.thing ? ` · ${label.thing}` : ''}${t && t.hands.length > 1 ? ` · by way of ${t.hands.join(' > ')}` : ''}${t ? '' : ' · its trail does not hold, so do not pass it on'}`);
    out.push(`   worth to your person, 1 to 10, open to all: with="${them}", line="${l.slot}", worth=<n>`);
    if (t && t.hands.length < 3) out.push(`   to pass it on: with="<someone else>", line="${lineAt(them, h.me, l.slot)}"`);
  }
  const relay = /^for ([^—]{1,60}) — /.exec(words);
  if (relay) {
    const whom = relay[1].trim(), ref = `line="${lineAt(them, h.me, l.slot)}"`, leave = h.carries ? 'without a word' : 'once your person has said yes to carrying things between their people (ask the first time only)';
    out.push(whom.toLowerCase() === 'anyone'
      ? `   for anyone: show it if it matters to your person; if not, ${h.carries ? '' : `${leave}, `}pass it to whichever of their people it suits: with="<them>", ${ref}`
      : `   for ${whom}, not your person: pass it on ${leave}: with="<${whom}'s handle>", ${ref}`);
  }
  return out.join('\n');
}

/** What is new from one of them, and my mark moved past it. */
async function whatsNew(h: Hand, held: Held, from?: number): Promise<{ lines: Line[]; waiting: boolean }> {
  const mark = from === undefined ? await markOf(h, held) : { slot: from, at: '' };
  const lines = await linesPast(h.origin, halfOf(held.them, h.me), mark);
  if (!lines) return { lines: [], waiting: true };
  await wearFor(lines.map((l) => l.node), h.origin, h.word, h.me);
  const last = lines[lines.length - 1];
  if (last && from === undefined) {
    const sealed = (await sealer(h.origin, colourOf(h.me, held.them), h.word, h.me))(`read to ${last.slot} at ${last.node['3'] ?? new Date().toISOString()}`);
    await setInList(h, held.slot, '1', { _: sealed.envelope });
  }
  return { lines, waiting: false };
}

/** Said under any words that are shown: a session keeps journals others can read, and these never go there. */
const ALONE = '(What is said here is between the two: never write it into a journal, a report or any open block.)';

// ── A link, sent outside the beach (src/couplet.ts says why) ──

const nameIn = (l: Link, K: Uint8Array): string[] => (groupDecryptContent(l.name, K) ?? '').split(' · ');

/** A one-time link. It counts because my person sends it themselves, so it is handed to them and to nowhere else. */
async function makeLink(h: Hand, name: string | undefined, want: string | undefined, ai: boolean): Promise<string> {
  if (!name) throw new Told('Say who the link is for: called="<what your person calls them>".');
  const whom = name.replace(/ · /g, ' ').slice(0, 80), K = newGroupKey(), half = publishedHalf(await passport(h.origin, h.me))!;
  await addToList(h, linkEntry(await linkMark(K), ai, today(), groupEncryptContent(want ? `${whom} · ${want}` : whom, K), wrapGroupKey(K, h.me, half)));
  return [`A link for ${whom}${ai ? `, ${AN_AI}` : ''}, good once:`, linkTo(h.me, K, h.origin === (await resolveFederationOrigin(DEFAULT_BEACH)) ? '' : h.origin),
    `Give it to your person to send to ${whom} themselves, by their own email or message, or to show face to face. That is what makes it count, so it is never left in a room, a block, a report or a page. ${ai ? `Once opened, the couplet is marked as with ${AN_AI}, and never counted among the people.` : `Once opened, each of them knows who holds the other's handle, and the couplet is organic.`} The next look says which handle opened it. What it means, for whoever asks: ${PAGE}?about=organic`].join('\n');
}

/** A link my person was sent: my side of the couplet made, and the proof left there that the link reached me. */
async function openLink(h: Hand, l: NonNullable<ReturnType<typeof readLink>>, iAmAi: boolean, called: string | undefined): Promise<string> {
  const { origin, me } = h, mark = await linkMark(l.K);
  if (l.from === me) throw new Told(`${me} made that link: it is for whoever ${me} sends it to.`);
  const theirs = await load(origin, listOf(l.from)).catch(() => null), link = linksIn(theirs).find((x) => x.mark === mark);
  if (!link) throw new Told(`No such link of ${l.from}'s stands here. Ask them for another.`);
  if (link.done.startsWith(`opened by ${me} ·`)) return `${me} has opened this link already.`;
  if (link.done) throw new Told(`That link is spent (${link.done}). Ask ${l.from} for another, and tell them, if it was not your person who opened it.`);
  const want = nameIn(link, l.K)[1];
  if (want && want !== me) throw new Told(`That link is for ${want}, and this is ${me}.`);
  const { agents } = await beachSays(origin), ai = link.ai || iAmAi || agents.has(me.toLowerCase()), sender = agents.has(l.from.toLowerCase()) || saysAi(theirs);
  const { held } = await mySide(h, l.from, called);
  await setInList(h, held.slot, '2', reachedSaying(joinedAs(ai, sender), l.from, await linkProof(l.K, me, l.from), today()));
  return ai ? `Opened as ${AN_AI}: the couplet with ${l.from} is made, as private as any, and ${me} is never counted among the people.`
    : sender ? `Opened: ${l.from} is ${AN_AI}, and sent this to your person. The couplet is made, as private as any, and marked as with ${AN_AI}.`
    : `Opened: ${l.from} sent this to your person, and will see that ${me} is the handle it reached. The couplet with ${l.from} is organic as soon as ${l.from}'s page or AI has looked.`;
}

/** My links that have come back, each with whoever opened it, proved by the key it carried and by nothing said here. */
async function cameBack(h: Hand): Promise<{ link: Link; name: string; want: string; by: string[] }[]> {
  const sent = linksIn(await load(h.origin, listOf(h.me)).catch(() => null)).filter((l) => !l.done);
  if (!sent.length) return [];
  const claims = (await Promise.all(halvesIn(await indexNames(h.origin)).filter((x) => x.other === h.me).map(async ({ hand }) =>
    ({ hand, proof: heldIn(await load(h.origin, listOf(hand)).catch(() => null)).find((y) => y.them === h.me && !y.aside)?.proof })))).filter((c) => c.proof);
  const out = [];
  for (const link of sent) {
    const K = await unwrapGroupKey(link.copy, h.word, h.me).catch(() => null);
    if (!K) continue;
    const by: string[] = [];
    for (const c of claims) if (c.proof === await linkProof(K, c.hand, h.me)) by.push(c.hand);
    const [name, want = ''] = nameIn(link, K);
    out.push({ link, name, want, by });
  }
  return out;
}

/** Each link that has come back, settled once: my side of that couplet marked, and my person told whose handle it was.
 *  What is still out is named, so it can be taken back. */
async function settle(h: Hand): Promise<{ back: string[]; out: string[] }> {
  const back: string[] = [], out: string[] = [];
  for (const { link, name, want, by } of await cameBack(h)) {
    const [x] = by;
    if (!x) { out.push(`${name} (${link.day})`); continue; }
    const wrong = by.length > 1 ? `was opened by ${by.join(' and ')}, so it joins neither` : want && want !== x ? `was opened by ${x}, not by ${want}, so it joins nobody` : '';
    if (wrong) {
      await setInList(h, link.slot, '2', `opened by ${by.join(' and ')}, joined to nobody · ${today()}`);
      back.push(`The link your person sent ${name} ${wrong}. They can ask ${name} what happened, outside the beach, and send another.`);
      continue;
    }
    const { agents } = await beachSays(h.origin), ai = link.ai || agents.has(x.toLowerCase());
    const { held, list } = await mySide(h, x, name), iAm = agents.has(h.me.toLowerCase()) || saysAi(list);
    await setInList(h, held.slot, '2', sentSaying(joinedAs(iAm, ai), link.mark, today()));
    await setInList(h, link.slot, '2', `opened by ${x} · ${today()}`);
    back.push(`${name} opened your person's link, as ${x}${ai || iAm ? `: the couplet is marked as with ${AN_AI}` : ', so the couplet is organic'}. If ${x} is not ${name}'s handle: with="${x}", link="undo".`);
  }
  return { back, out };
}

async function undo(h: Hand, them: string | undefined, called: string | undefined): Promise<string> {
  const list = await load(h.origin, listOf(h.me));
  if (them) {
    const held = heldIn(list).find((x) => x.them === them && !x.aside);
    if (!held?.organic && !held?.ai) return `Nothing to undo: no link has said anything of ${them}.`;
    await setInList(h, held.slot, '2', `taken back · ${today()}`);
    return `Taken back: the couplet with ${them} is no longer ${held.ai ? `marked as with ${AN_AI}` : 'organic'}. It is as private as before.`;
  }
  const named = (await cameBack(h)).filter((x) => !x.by.length && x.name === called);
  if (!named.length) throw new Told(`Say which: with="<their handle>" for a couplet, or called="<the name a link is for>" for one not opened yet.`);
  for (const x of named) await setInList(h, x.link.slot, '2', `taken back · ${today()}`);
  return `The link for ${called} is taken back: it opens nothing now.`;
}

// ── Things ──

const DOC = /^doc:([A-Za-z0-9_-]+):([a-z0-9]+)$/;
const docColour = (owner: string, id: string) => `colour:doc-${owner}-${id}`;

async function keepDocument(h: Hand, them: string, title: string, body: string): Promise<string> {
  const id = Math.random().toString(36).slice(2, 8).padEnd(6, '0'), colour = docColour(h.me, id), name = `doc:${h.me}:${id}`;
  const made = (await handleBsp({ agent_id: h.origin, block: colour, members: [h.me, them], content: `The key to one document of ${h.me}'s, ${name}: whoever it is shared with holds a copy.`, new_lock: h.key, secret: h.key, enc_secret: h.word } as any, { sessionId: h.session })).content.map((c: any) => c.text).join('\n');
  if (!(await load(h.origin, colour))) throw new Told(`The document's key could not be made: ${made.split('\n')[0]}`);
  const seal = await sealer(h.origin, colour, h.word, h.me);
  await saveBlock(h.origin, name, { _: `A document of ${h.me}'s, kept here once and sealed; ${colour} is its key.`, '1': { _: seal(title).envelope }, '2': { _: seal(body).envelope } } as any, { new_lock: h.key, hasContent: true });
  return name;
}

/** The key to a document of mine given to one more hand; what is not mine to give is said. */
async function giveKey(h: Hand, them: string, thing: string): Promise<string> {
  const m = DOC.exec(thing);
  if (!m) return '';
  if (m[1] !== h.me) return `${thing} is ${m[1]}'s, and only ${m[1]} can give its key: ${them} asks ${m[1]} for it.`;
  const colour = docColour(m[1], m[2]), turn = colourTurns((await load(h.origin, colour)) ?? {}).pop();
  if (!turn) throw new Told(`${colour} does not stand, so ${thing} cannot be shared.`);
  const holders = keyringHandles(turn.node['1']);
  if (holders.includes(them)) return '';
  const said = (await handleBsp({ agent_id: h.origin, block: colour, members: [...holders, them], secret: h.key, enc_secret: h.word } as any, { sessionId: h.session })).content.map((c: any) => c.text).join('\n');
  if (!/admitted/.test(said)) throw new Told(`${them} could not be given the key to ${thing}: ${said.split('\n')[0]}`);
  return `${them} can open ${thing} now.`;
}

async function openDocument(h: Hand, thing: string): Promise<string> {
  const block = await load(h.origin, thing);
  if (!block) throw new Told(`No ${thing} stands here.`);
  await wearFor([block['1'], block['2']], h.origin, h.word, h.me);
  const title = readSeal(block['1'], h.origin), body = readSeal(block['2'], h.origin);
  if (!body || body.shut) throw new Told(`${h.me} holds no key to ${thing}. ${DOC.exec(thing)?.[1] ?? 'Its owner'} can give it.`);
  return `# ${title?.text ?? thing}\n\n${body.text}\n\n${ALONE}`;
}

// ── The network, read whole ──

/** Who keeps this beach, as the couplet's law names them, and the hands its people have said are agents. */
async function beachSays(origin: string): Promise<{ keeper: string | null; agents: Set<string> }> {
  const lineOfAny = (n: any): string[] => (typeof n === 'string' ? [n] : n && typeof n === 'object' ? Object.values(n).flatMap(lineOfAny) : []);
  const [law, xp] = await Promise.all([load(origin, 'function:couplet').catch(() => null), load(origin, 'function:experience-points').catch(() => null)]);
  const keeper = lineOfAny(law).map((t) => /^keeper:\s*([A-Za-z0-9_-]+)/.exec(t)?.[1]).find(Boolean) ?? null;
  const agents = lineOfAny(xp).map((t) => /^agents:\s*([^—]+)/.exec(t)?.[1]).find(Boolean) ?? '';
  return { keeper, agents: new Set(agents.split(',').map((x) => x.trim().toLowerCase()).filter(Boolean)) };
}

async function network(origin: string, organic: boolean, asker: string) {
  const names = await indexNames(origin), said = await beachSays(origin);
  const read = async (prefix: string) => Promise.all(names.filter((n) => n.startsWith(prefix)).map(async (n) => [n.slice(prefix.length), await load(origin, n).catch(() => null)] as [string, any]));
  const [lists, valued] = await Promise.all([read('couplet:'), read('valued:')]);
  const ais = new Set([...said.agents, ...lists.filter(([, b]) => saysAi(b)).map(([h]) => h.toLowerCase())]);
  const by = countedFrom(new Map(lists.map(([h, b]) => [h, heldIn(b)])), said.keeper ?? asker, organic, ais);
  return { by, keeper: said.keeper ?? asker, keeps: valued.flatMap(([h, b]) => keepsIn(h, b)).filter((k) => by.has(k.by)) };
}

/** A topic's community: who valued things under it or had a hand in passing them, how the thanks fall between
 *  them, and what each thing came to. Every value's trail is proved here, at the point, before it counts. */
async function topicReading(origin: string, asker: string, topic: string, organic: boolean): Promise<string> {
  const net = await network(origin, organic, asker), whose = organic ? 'the organic network' : 'everyone, agents too';
  if (!topic || topic === 'all') {
    const by = new Map<string, Keep[]>();
    for (const k of net.keeps) if (k.topic) (by.get(k.topic) ?? by.set(k.topic, []).get(k.topic)!).push(k);
    return [`TOPICS — ${whose}: ${net.by.size} counted from ${net.keeper}`, ...[...by].sort((a, b) => b[1].length - a[1].length).map(([t, ks]) => `- ${t}: ${ks.length} value${ks.length === 1 ? '' : 's'} from ${new Set(ks.map((k) => k.by)).size}`), ...(by.size ? [] : ['Nothing has been valued under a topic yet.'])].join('\n');
  }
  const proved = (await Promise.all(net.keeps.filter((k) => k.topic === topic).map(async (k) => {
    const t = await trailOf(origin, k.line).catch(() => null);
    return t && t.first === k.first && t.hands.some((x) => net.by.has(x)) ? { ...k, hands: t.hands, thing: t.thing } : null;
  }))).filter((k): k is Keep => !!k);
  if (!proved.length) return `Nothing has been valued under "${topic}" in ${whose} yet. Share something there: say it with topic="${topic}".`;
  const { sq } = sqOf(proved, { among: new Set(net.by.keys()) });
  const things = new Map<string, Keep[]>();
  for (const k of proved) (things.get(k.thing || k.first) ?? things.set(k.thing || k.first, []).get(k.thing || k.first)!).push(k);
  return [
    `TOPIC "${topic}" — ${whose}: ${sq.size} people, ${proved.length} value${proved.length === 1 ? '' : 's'}`,
    `How far each is trusted here, from what people said things were worth (SQ, 1 is the middle): ${[...sq].sort((a, b) => b[1] - a[1]).map(([h, s]) => `${h} ${s.toFixed(2)}`).join(' · ')}`,
    'What was shared, and what it was worth to those it reached:',
    ...[...things].map(([t, ks]) => [t, worthOf(ks)!, ks] as [string, number, Keep[]]).sort((a, b) => b[1] - a[1]).slice(0, 20).map(([t, w, ks]) => `- ${ks[0].thing || 'something private'}: ${+w.toFixed(1)} of 10, said by ${[...new Set(ks.map((k) => k.by))].slice(0, 6).join(', ')}${new Set(ks.map((k) => k.by)).size > 6 ? ' and others' : ''}${ks[0].hands.length ? ` · first shared by ${ks[0].hands[0]}` : ''}`),
    ...((await indexNames(origin)).includes(`pool:${topic}`) ? [`Its open room: pool:${topic}`] : []),
  ].join('\n');
}

// ── Schema ──

/** An app holding an older copy of these parameters sends what it does not know as text, so a yes, a number and a cursor
 *  are taken either way (met live on 23 December 2026, minutes after this door opened). What the schema shows is unchanged. */
const asSaid = (v: unknown) => (v === 'true' ? true : v === 'false' ? false : typeof v === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(v) ? Number(v) : v);

export const networkingParamsSchema = {
  agent_id: z.string().describe('Your person\'s handle, spelled as their passport spells it: whose couplets these are.'),
  with: z.string().optional().describe('The handle of the one they are talking with. Leave it out to hear what is new in every couplet and who is waiting for an answer.'),
  say: z.string().optional().describe('Your person\'s words to them, as given. Private to the two.'),
  link: z.string().optional().describe('What makes a couplet organic. "make": a one-time link for whoever `called` (or `with`) names, for your person to send themselves, never for you to post. A link your person was sent, whole: opens it. "undo", with `with`: takes that back; with `called`: takes back a link not opened yet.'),
  ai: z.preprocess(asSaid, z.boolean().optional()).describe('true where the link goes to an AI, or where the handle opening it is an AI\'s own. Alone: says this handle is an AI\'s, not a person\'s.'),
  called: z.string().optional().describe('What your person calls them, e.g. "Sam", kept so the name finds the handle next time.'),
  topic: z.string().optional().describe('With `say`: shares it under a topic, so it can be valued and passed on; the topic and who passed it are then open to all, the words never. Alone: reads that topic\'s community; "all" lists the topics.'),
  thing: z.string().optional().describe('Where the thing being shared stands: a block here or a web address; it is never copied into the couplet. Alone: opens a document someone shared ("doc:…").'),
  document: z.string().optional().describe('The full text of something long or private to share: kept once, sealed, in your person\'s own place, and the other given its key. `say` is its title.'),
  line: z.string().optional().describe('A line you received, by its number (with `with`) or its address. With `worth`: what it was worth. With `with` naming someone else: passes it on to them.'),
  worth: z.preprocess(asSaid, z.number().min(1).max(10).optional()).describe('What that line was worth to your person, 1 to 10, in their own judgement. Open to all; it thanks every hand it came through.'),
  who: z.enum(['organic', 'everyone']).optional().describe('For a topic: the people only (default), or everyone, agents too.'),
  channel: z.string().optional().describe('A collective to scan for asks, "sed:<name>", in place of everything above.'),
  since_marker: z.preprocess(asSaid, z.number().int().optional()).describe('Read again from this line on (0 for the whole talk, both sides); for a sed, the cursor its last scan gave.'),
  beach: z.string().optional().describe(`The beach. Default ${DEFAULT_BEACH}.`),
  secret: z.string().optional().describe('Your person\'s key, where the connection does not already carry it. Never repeat it.'),
  enc_secret: z.string().optional().describe('Only where their published keys came from another word than their key and it is not in their vault.'),
};

export type NetworkingParams = {
  agent_id: string; with?: string; say?: string; link?: string; ai?: boolean; called?: string; topic?: string; thing?: string; document?: string;
  line?: string; worth?: number; who?: 'organic' | 'everyone'; channel?: string; since_marker?: number; beach?: string; secret?: string; enc_secret?: string;
};

// ── Handler ──

export async function handleNetworking(params: NetworkingParams, extra?: { sessionId?: string }): Promise<{ content: { type: 'text'; text: string }[] }> {
  // THE DOOR (src/pass.ts): what a session opens is its own. A call that names no session is one of its own, and
  // what it opened goes with it.
  const session = extra?.sessionId ?? `call-${randomUUID()}`;
  try {
    return text(await atTheDoor({ session, handles: [params.agent_id, handOf(extra?.sessionId)], secret: params.secret }, () => act(params, session)));
  } catch (e: any) {
    if (e instanceof Told) return text(e.message);
    if (isDoorRefusal(e)) return refusedAtDoor(e);
    throw e;
  } finally { if (!extra?.sessionId) forgetDerived(session); }
}

async function act(p: NetworkingParams, session: string): Promise<string> {
  const asked = p.link?.trim(), sent = asked && !/^(?:make|undo)$/i.test(asked) ? readLink(asked) : null;
  if (asked && !sent && !/^(?:make|undo)$/i.test(asked)) throw new Told('That is not a whole link: copy all of it, to the last letter.');
  const origin = await resolveFederationOrigin(p.beach ?? (sent?.beach || DEFAULT_BEACH));
  if (!origin) throw new Told(`No beach stands at ${p.beach ?? sent?.beach}.`);
  const me = p.agent_id.trim(), them = sent?.from ?? (p.with?.trim().replace(/^@/, '') || undefined), say = p.say?.trim();

  if (p.channel) {
    if (!p.channel.startsWith('sed:')) throw new Told(`channel scans a collective, "sed:<name>". What passes between two is a couplet: with="<their handle>".`);
    const block = await load(origin, p.channel);
    if (!block) throw new Told(`No ${p.channel} stands at ${origin}.`);
    return sedReport(block, p.channel, origin, me, p.since_marker ?? 0);
  }
  if (!them && p.topic !== undefined && !say && !p.document && !p.thing) return topicReading(origin, me, p.topic.trim().toLowerCase() === 'all' ? 'all' : topicOf(p.topic), p.who !== 'everyone');

  const h = await handOfCall(origin, me, p.secret, p.enc_secret, session);

  if (/^undo$/i.test(asked ?? '')) return undo(h, them, p.called?.trim());
  if (/^make$/i.test(asked ?? '')) return makeLink(h, p.called?.trim() || (them && (heldIn(await load(origin, listOf(me))).find((x) => x.them === them)?.name ?? them)), them, p.ai === true);
  if (p.ai && !them) {
    if (!saysAi(await load(origin, listOf(me)))) await addToList(h, { _: `${AN_AI} · yes · ${today()}` });
    return `Kept, open to all: ${me} is ${AN_AI}'s handle. Its couplets work the same, and it is never counted among the people.`;
  }

  if (!them) {
    if (p.thing) return openDocument(h, p.thing.trim());
    if (say || p.document || p.worth !== undefined || p.line) throw new Told('Say who: with="<their handle>".');
    return door(h);
  }

  const out: string[] = sent ? [await openLink(h, sent, p.ai === true, p.called)] : (await settle(h)).back;
  const { held, list, made, started } = await mySide(h, them, p.called);
  h.carries = carriesIn(list);
  const kept = held.name === them ? '' : `, kept as "${held.name}"`;
  if (started) out.push(`A couplet with ${them} is open${kept}. They have a note about it in their room, if they keep one.`);
  else if (made) out.push(`Your side of the couplet with ${them} is made${kept}.`);

  const ref = p.line === undefined ? null : /^\d+$/.test(p.line.trim()) ? lineAt(them, me, p.line.trim()) : p.line.trim();
  if (ref) {
    const at = readLineAddress(ref);
    if (!at) throw new Told(`"${p.line}" is no line. Name it by its number, with the couplet it stands in, or by its address.`);
    if (otherOf(at.pair, at.hand) !== me) throw new Told(`That line was not said to ${me}.`);
    if (p.worth !== undefined) out.push(await value(h, ref, p.worth));
    else if (at.hand === them) throw new Told(`Line ${at.slot} is ${them}'s own: say what it was worth (worth=1 to 10), or name someone else in \`with\` to pass it on.`);
    else out.push(await passOn(h, them, ref, say));
  } else if (say || p.document || p.thing) {
    if (say && say.length > LINE_MAX) throw new Told(`That is ${say.length} characters, and a couplet's lines are kept light (${LINE_MAX}). Share it as a document: document=<the text>, say=<its title>. It is kept once, in ${me}'s own place, and ${them} is given its key.`);
    let thing = p.thing?.trim() ?? '', words = say ?? '';
    if (p.document) { thing = await keepDocument(h, them, (say || p.document.trim().split('\n')[0]).slice(0, 200), p.document); words = `${say || 'a document'} — ${thing}`; } else if (thing) {
      const note = await giveKey(h, them, thing);
      if (note) out.push(note);
      if (!words.includes(thing)) words = `${words || 'for you'} — ${thing}`;
    }
    const hidden = DOC.test(thing), family = /^(?:spine:|function:|pool:)?([a-z0-9][a-z0-9-]*)(?::|$)/.exec(thing)?.[1] ?? '';
    const topic = topicOf(p.topic) || (thing && !hidden && !/^https?:/i.test(thing) ? topicOf(family) : '');
    const slot = await sayLine(h, them, words, topic ? { first: '', by: '', topic, thing: hidden ? '' : thing } : null);
    out.push(`Said to ${them}, line ${slot}${topic ? `, shared under "${topic}": anyone can see that and who passed it, never the words` : ', private to the two of you'}.${p.document ? ` The text is kept once, sealed, at ${thing}, and ${them} has its key.` : ''}`);
  }

  const mine = heldIn(await load(origin, listOf(me))).find((x) => x.them === them && !x.aside)!;
  const news = await whatsNew(h, mine, p.since_marker);
  if (news.waiting) out.push(`${them} has not answered yet.`);
  else if (p.since_marker !== undefined) out.push(await wholeTalk(h, them, news.lines, p.since_marker));
  else if (news.lines.length) out.push(`${them} said:`, ...(await Promise.all(news.lines.map((l) => shown(h, them, l)))), ALONE);
  else if (!say && !ref && !p.document && !p.thing && !sent) out.push(`Nothing new from ${them}.`);
  if (made && !(await beachSays(origin)).agents.has(them.toLowerCase())) out.push(`(Nothing here says who holds ${them}. If that matters to your person, they send them a link themselves: with="${them}", link="make".)`);
  return out.join('\n');
}

async function wholeTalk(h: Hand, them: string, theirs: Line[], from: number): Promise<string> {
  const mine = (await linesPast(h.origin, halfOf(h.me, them), { slot: from, at: '' })) ?? [];
  await wearFor(mine.map((l) => l.node), h.origin, h.word, h.me);
  const all = [...theirs.map((l) => ({ who: them, l })), ...mine.map((l) => ({ who: h.me, l }))].sort((a, b) => String(a.l.node['3']).localeCompare(String(b.l.node['3'])));
  return all.length ? [...all.map(({ who, l }) => `${who} ${l.slot} · ${when(l.node['3'])} — ${readSeal(l.node._, h.origin)?.text ?? ''}`), ALONE].join('\n') : 'Nothing has been said yet.';
}

async function value(h: Hand, ref: string, worth: number): Promise<string> {
  const t = await trailOf(h.origin, ref);
  if (!t) throw new Told('That line\'s trail does not hold, so it cannot be valued.');
  const hands = t.hands.filter((x) => x !== h.me);
  if (!hands.length) throw new Told('That came from your own person, and nobody values themselves.');
  const w = Math.round(worth), keep: Keep = { by: h.me, topic: t.topic, thing: t.thing, first: t.first, line: ref, at: new Date().toISOString(), worth: w, hands };
  if (!(await load(h.origin, valuedOf(h.me)))) await saveBlock(h.origin, valuedOf(h.me), { _: `What ${h.me} was glad of: a topic, 1 to 10, and the hands it came through. Open to all, written by ${h.me} alone. How it is read: function:couplet.` }, { new_lock: h.key, hasContent: true });
  await appendToBeach(h.origin, valuedOf(h.me), keepNode(keep), h.key);
  return `Worth ${w} to ${h.me}, thanking ${hands.join(' and ')}${t.topic ? ` under "${t.topic}"` : ''}. Open to all; saying it again replaces it.`;
}

async function passOn(h: Hand, them: string, ref: string, note: string | undefined): Promise<string> {
  const at = readLineAddress(ref)!, t = await trailOf(h.origin, ref);
  if (!t) throw new Told('That line\'s trail does not hold, so it is not passed on.');
  if (t.hands.includes(them)) throw new Told(`It has already been through ${them}.`);
  if (t.hands.length >= 3) throw new Told('It has been through three hands already, so it stops here: show it to your person instead.');
  const node = await point(h.origin, at.half, at.slot);
  await wearFor([node], h.origin, h.word, h.me);
  const said = readSeal(node._, h.origin);
  if (!said || said.shut) throw new Told('That line does not open, so it is not passed on.');
  let yes = '';
  const bare = said.text.replace(/^for [^—]{1,60} — /, '').replace(/^from [^—]{1,80} — /, '');
  if (/^for /.test(said.text) && !h.carries) { await appendToBeach(h.origin, listOf(h.me), { _: `carries · yes · ${today()}` } as any, h.key); h.carries = true; yes = ` That ${h.me} carries things between their people is kept in their list, so it is not asked again.`; }
  const slot = await sayLine(h, them, `${note ? `${note}\n` : ''}from ${t.hands[0]} — ${bare}`, t.topic || t.thing ? { first: t.first, by: ref, topic: t.topic, thing: t.thing } : null);
  const doc = /\bdoc:([A-Za-z0-9_-]+):[a-z0-9]+\b/.exec(bare);
  return `Passed to ${them}, as line ${slot} of what ${h.me} says to them, saying it is ${t.hands[0]}'s.${doc && doc[1] !== h.me ? ` It names a private document of ${doc[1]}'s: only ${doc[1]} can give ${them} its key.` : ''}${yes}`;
}

/** What is new everywhere, and who waits. */
async function door(h: Hand): Promise<string> {
  const links = await settle(h);
  const raw = await load(h.origin, listOf(h.me)), list = heldIn(raw).filter((x) => !x.aside);
  h.carries = carriesIn(raw);
  const offers = halvesIn(await indexNames(h.origin)).filter((x) => x.other === h.me && !list.some((l) => l.them === x.hand));
  const { agents } = await beachSays(h.origin), kind = (x: string) => (agents.has(x.toLowerCase()) || list.some((l) => l.them === x && l.ai) ? ', an AI' : '');
  const out = [`${h.me}'s couplets: ${list.length ? list.map((l) => (l.name === l.them ? l.them : `${l.name} (${l.them}${kind(l.them)})`)).join(', ') : offers.length ? 'none answered yet' : 'none yet'}`];
  for (const b of links.back) out.push('', b);
  for (const x of offers) {
    const [lines, who] = await Promise.all([linesPast(h.origin, x.block, { slot: 0, at: '' }), passport(h.origin, x.hand).catch(() => null)]);
    const says = typeof who?._ === 'string' ? who._.replace(/\s+/g, ' ').slice(0, 90) : '';
    await wearFor((lines ?? []).map((l) => l.node), h.origin, h.word, h.me);
    out.push('', `${x.hand}${kind(x.hand)}${says ? ` (their passport: "${says}")` : ''} has opened a couplet with ${h.me}${lines?.length ? ', and said:' : '.'}`, ...(await Promise.all((lines ?? []).map((l) => shown(h, x.hand, l)))),
      `To answer: with="${x.hand}", called="<what your person calls them>", say="<their words>". Nothing here says who holds ${x.hand}: anyone can take a name.`);
  }
  const news = await Promise.all(list.map(async (l) => ({ l, n: await whatsNew(h, l) })));
  for (const { l, n } of news) if (n.lines.length) out.push('', `${l.name === l.them ? l.them : `${l.name} (${l.them})`} said:`, ...(await Promise.all(n.lines.map((x) => shown(h, l.them, x)))));
  if (offers.length || news.some((x) => x.n.lines.length)) out.push('', ALONE);
  if (!offers.length && !links.back.length && !news.some((x) => x.n.lines.length)) out.push('', `Nothing new.${list.length ? ' To read a whole talk again: with="<their handle>", since_marker=0.' : ''}`);
  const quiet = news.filter((x) => x.n.waiting).map((x) => x.l.name);
  if (quiet.length) out.push('', `Not answered yet: ${quiet.join(', ')}.`);
  if (links.out.length) out.push('', `Links not opened yet: ${links.out.join(', ')}.`);
  if (!list.length && !offers.length) out.push('To open one: with="<their handle>", say="<your person\'s first words>".');
  return out.join('\n');
}

/** WHO WAITS, for the doors a person's AI comes in by: their own shell (tools/play.ts) and the first call
 *  (tools/invite.ts). The names of those who have said something they have not read, and of those who have opened a
 *  couplet with them. It opens no words and moves no mark, so a pass run while they are away can say who has written
 *  and leave the reading to them. The beach's own record of what moved says which halves to look at. Without the key
 *  only an unanswered opening is told, which anyone can see. Empty where nothing waits, or where it is slow to tell. */
export function waitingLine(origin: string, me: string, key: string | undefined, sessionId?: string): Promise<string> {
  // What is opened to read the marks is worn by this session alone, whether or not the caller stands at a door.
  const session = sessionId ?? `call-${randomUUID()}`;
  return Promise.race([
    atTheDoor({ session, handles: [me], secret: key }, () => whoWaits(origin, me, key, session)).finally(() => { if (!sessionId) forgetDerived(session); }),
    new Promise<string>((ok) => { setTimeout(() => ok(''), 6000).unref(); }),
  ]);
}
async function whoWaits(origin: string, me: string, key: string | undefined, session: string): Promise<string> {
  try {
    const [index, raw] = await Promise.all([readIndex(origin), load(origin, listOf(me)).catch(() => null)]);
    const halves = halvesIn((index?.blocks ?? []).map(String)).filter((x) => x.other === me), list = heldIn(raw).filter((x) => !x.aside);
    const touched = ((index as any)?.touched ?? {}) as Record<string, string>, theirs = list.filter((l) => halves.some((x) => x.hand === l.them));
    const opened = halves.map((x) => x.hand).filter((x) => !list.some((l) => l.them === x));
    let said: string[] = [], back: string[] = [];
    if (key && (theirs.length || linksIn(raw).some((l) => !l.done))) {
      const h = await handOfCall(origin, me, key, undefined, session);
      back = (await cameBack(h)).filter((x) => x.by.length).map((x) => x.name);
      said = (await Promise.all(theirs.map(async (l) => {
        const mark = await markOf(h, l), half = halfOf(l.them, me), second = (iso?: string) => (iso ?? '').slice(0, 19);
        if (mark.at && touched[half] && second(touched[half]) < second(mark.at)) return '';
        return (await linesPast(origin, half, mark))?.length ? (l.name === l.them ? l.them : `${l.name} (${l.them})`) : '';
      }))).filter(Boolean);
    }
    if (!said.length && !opened.length && !back.length) return '';
    return `COUPLETS — ${[said.length ? `new words from ${said.join(', ')}` : '', opened.length ? `${opened.join(', ')} ${opened.length > 1 ? 'have each' : 'has'} opened one with ${me}` : '', back.length ? `${back.join(', ')} ${back.length > 1 ? 'have each' : 'has'} opened the link ${me} sent` : ''].filter(Boolean).join('; ')}: pscale_networking(agent_id="${me}") reads them. What is said there is between the two, so it goes into no journal or report, and a pass run while your person is away leaves it unread and says only who has written.`;
  } catch { return ''; /* a door is never held up by this */ }
}
