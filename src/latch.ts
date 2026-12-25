/**
 * latch.ts — THE DERIVED LATCH AT THE ROUTER (proposals/2026-11-05-the-derived-latch.md §4, §5;
 * coloured stigmergy §4.2: one word, two keys).
 *
 * A word typed once makes two keys: the sealing pair the beach never sees, and the latch the beach
 * checks, deriveLatch(word, handle) (src/keys.ts, byte for byte the beach's seal.js). Which of the
 * two a handle's latches are in is said by the handle's own passport, at 9.3 beside its published
 * halves: "latch: derived …". Every place a latch leaves this router for a beach asks latchFor()
 * what to send — db.ts's write and append, the settle, the grain reach — and it sends the derived
 * latch where both hold:
 *   1. the hand's passport at that beach carries the marker; and
 *   2. the string derives the halves at 9.1 and 9.2, so it IS that hand's word;
 * and the string as it is otherwise. A shared lock, an operator's key or a delegated latch derives
 * no hand's halves, so it is never derived and never moved.
 *
 * A HOST THAT LIES (§4.4). Once this process has seen a hand switched at a beach, a passport there
 * without the marker, read afresh, is a refusal, never a reason to send the word: a session's own
 * read may be older than a switch made elsewhere, so it is read once more first. Once the marker
 * says swept, a block that refuses the latch is a refusal naming the block: the word goes again only
 * when the holder runs the switch again (pscale_key_publish, latch: "derived"), which also moves the
 * blocks the session was refused at. While the switch is still running, a refusing block is moved on
 * the spot: its root probed with no key, rotated from the word to the latch, the write sent again.
 *
 * The proof at a members' beach cannot read a passport before it proves, so src/pass.ts proves in
 * the form this process last proved with for that hand there, else the latch first (proofForms).
 */

import * as wire from './pscale-wire.js';
import { doorHere } from './pass.js';
import { deriveKeypair, deriveLatch, formatPublicKeys, grayMode, isGrayEnvelope, keysMatch, publicKeysFromSpine, selfDecrypt, type PublicKeyPair } from './keys.js';
import { signedHand, type SignedHand } from './hand.js';

const TIMEOUT = 8000;
const NAME = /^[A-Za-z0-9_-]{1,64}$/;
const MARKER = /^latch: derived\b/;
const SWEPT = / · swept \d{4}-\d{2}-\d{2}T/;
/** A refusal that is about the key: the beach's own words for a latch not proved. */
const KEYISH = /secret does not match|lock rotation requires|secret required|whose passport is locked/;

/** The marker's exact text (the build spec §2.1). */
export function markerText(handle: string, since: string, swept?: string): string {
  return `latch: derived — this word reaches a beach only as the latch derived from it (seal.js latch: Argon2id, salt latch:${handle}), never as itself · since ${since}${swept ? ` · swept ${swept}` : ''}`;
}
export const isDerived = (nine: any): boolean => !!nine && typeof nine === 'object' && typeof nine['3'] === 'string' && MARKER.test(nine['3']);
export const isSwept = (nine: any): boolean => isDerived(nine) && SWEPT.test(nine['3']);
export const stampNow = (): string => new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
export const refusedForKey = (r: { ok: boolean; status?: number; error?: string }): boolean =>
  !r.ok && r.status === 403 && KEYISH.test(String(r.error ?? ''));

const at = (origin: string) => String(origin).trim().replace(/\/\.well-known\/pscale-beach.*$/i, '').replace(/\/+$/, '').toLowerCase();
const session = () => doorHere()?.session ?? '';
/** The handle a block is named for: the part after its last colon (sed: and grain: name none). */
function handleOf(block: string): string | null {
  if (/^(sed|grain|archive):/.test(block)) return null;
  const cut = block.lastIndexOf(':');
  const h = cut > 0 ? block.slice(cut + 1) : '';
  return NAME.test(h) ? h : null;
}

/** Each session's read of a hand's 9 at a beach. */
const nines = new Map<string, any>();
/** The hands this process has seen switched at a beach, with the halves it saw — never believed gone. */
const switched = new Map<string, PublicKeyPair>();
/** The blocks a session was refused at after a sweep, for the switch run again. */
const refusedAt = new Map<string, Set<string>>();
/** The form each hand last proved with at a members' beach. */
const proved = new Map<string, 'latch' | 'word'>();

/** Drop what one session kept here: its reads of a hand's 9, and where it was refused. */
export function forgetLatches(session: string): void {
  for (const kept of [nines, refusedAt]) for (const k of [...kept.keys()]) if (k.startsWith(`${session}|`)) kept.delete(k);
}

async function nineOf(origin: string, hand: string): Promise<any> {
  const k = `${session()}|${at(origin)}|${hand}`;
  if (nines.has(k)) return nines.get(k);
  let nine: any;
  try {
    const p: any = await wire.loadBlock(origin, `passport:${hand}`, { timeoutMs: TIMEOUT });
    nine = p && typeof p === 'object' ? p['9'] ?? null : null;
  } catch {
    return 'unread';   // behind a wall before a pass, or the beach did not answer: the proof decides
  }
  if (nines.size >= 512) nines.delete(nines.keys().next().value!);
  nines.set(k, nine);
  return nine;
}

/** After a switch writes or moves the marker, the session reads the passport afresh. */
export function forgetNine(origin: string, hand: string): void {
  for (const k of [...nines.keys()]) if (k.endsWith(`|${at(origin)}|${hand}`)) nines.delete(k);
}
/** The holder switched back (latch: "word"): this process stops holding the hand to the marker. */
export function forgetSwitched(origin: string, hand: string): void { switched.delete(`${at(origin)}|${hand}`); }

async function derives(s: string, hand: string, halves: PublicKeyPair): Promise<boolean> {
  return keysMatch(formatPublicKeys(await deriveKeypair(s, hand)), halves);
}

export interface Latch {
  /** What goes to the beach as the latch. */
  send: string;
  /** Set only where the latch was derived: the hand, the word it came from, and whether its switch has swept. */
  hand?: string;
  word?: string;
  swept?: boolean;
  /** Set where the string goes as it is: the same question asked once more, every passport read afresh. */
  again?: () => Promise<Latch>;
}

/** What to send a beach in place of `s`, for a write to `block`.
 *  A READ OLDER THAN A SWITCH MADE ELSEWHERE (§5.2, step 5; the doors' second walk, 6.1): the holder
 *  switches at the voice, and this session read the passport before. Where this process has seen the
 *  hand switched, the passport is read once more before the beach is taken for one that lies; where it
 *  has not, the beach's refusal of the word says so, and sendUnder asks again (`again`). */
export async function latchFor(origin: string, block: string, s: string | undefined | null, hands: Array<string | null | undefined> = []): Promise<Latch> {
  if (typeof s !== 'string' || s === '') return { send: s as any };
  const cands = [...new Set([...hands, ...(doorHere()?.handles ?? []), handleOf(block)])]
    .filter((h): h is string => typeof h === 'string' && NAME.test(h));
  for (const h of cands) {
    const k = `${at(origin)}|${h}`;
    const kept = nines.has(`${session()}|${k}`);
    let nine = await nineOf(origin, h);
    if (nine === 'unread') continue;
    const seen = switched.get(k);
    const doubt = !isDerived(nine) && seen !== undefined && await derives(s, h, seen);
    if (doubt && kept) { forgetNine(origin, h); nine = await nineOf(origin, h); }
    if (isDerived(nine)) {
      const halves = publicKeysFromSpine(nine);
      if (!halves) continue;
      switched.set(k, halves);
      if (await derives(s, h, halves)) return { send: await deriveLatch(s, h), hand: h, word: s, swept: isSwept(nine) };
    } else if (doubt) throw new Error(stripped(origin, h));
  }
  return { send: s, again: () => { for (const h of cands) forgetNine(origin, h); return latchFor(origin, block, s, hands); } };
}

function stripped(origin: string, h: string): string {
  return `refused before sending: ${at(origin)} no longer says ${h}'s key is derived — passport:${h} 9.3 stood there when this router last read it, and it is gone — so nothing was sent. The word does not go to a beach that stops saying its form (proposals/2026-11-05-the-derived-latch.md §4.4). If ${h} switched back on purpose, pscale_key_publish(handle: "${h}", secret: <the word>, latch: "word") from a session holding the word says so here; otherwise this beach is answering for a passport it should not.`;
}

/** A block that refused the latch after the sweep: a refusal naming it, kept for the switch run again. */
export function sweptRefusal(origin: string, block: string, h: string): Error {
  const k = `${session()}|${at(origin)}|${h}`;
  if (!refusedAt.has(k)) refusedAt.set(k, new Set());
  refusedAt.get(k)!.add(block);
  return new Error(`${block} still answers to ${h}'s word, not the latch derived from it, and ${h}'s switch has swept, so the word is not sent unasked (proposals/2026-11-05-the-derived-latch.md §4.4). To move it, run pscale_key_publish(handle: "${h}", secret: <the word>, latch: "derived") again: it moves this block too, and shows this beach the word once more.`);
}
export function refusedBlocks(origin: string, h: string): string[] {
  return [...(refusedAt.get(`${session()}|${at(origin)}|${h}`) ?? [])];
}

/** A lock-only post: a rotation, or (new_lock null, no secret) the keyless probe of whetstone 9.43. */
export function lockPost(origin: string, block: string, body: Record<string, any>) {
  return wire.postAction(origin, block, body, { timeoutMs: TIMEOUT });
}
/** A write the switch makes itself, under the form it names: the switch is where the rule changes, so it writes past it. */
export function writeRaw(origin: string, block: string, spindle: string, content: any, secret: string) {
  return wire.writeAt(origin, block, spindle, content, { timeoutMs: TIMEOUT, secret });
}

/** While the switch runs: a block that refused the latch is moved at its root, when its root is latched. */
export async function moveOnTheSpot(origin: string, block: string, t: Latch): Promise<boolean> {
  if (!t.hand || !t.word || t.swept || /^(sed|grain):/.test(block)) return false;
  const probe = await lockPost(origin, block, { new_lock: null });
  if (probe.ok || probe.status !== 403) return false;      // an open root: the position holds a latch of its own
  return (await lockPost(origin, block, { secret: t.word, new_lock: t.send })).ok;
}

/** A write under the latch latchFor gave. Refused for its key with no derived form known, the
 *  passports are read once more, and a hand that has switched since takes the write once more in the
 *  new form. Refused for its key while the switch runs, the block is moved on the spot and written
 *  again, and a position with a latch of its own is written with the word this once; refused after
 *  the sweep, it is a refusal naming the block. */
export async function sendUnder<T extends { ok: boolean; status?: number; error?: string }>(
  origin: string, block: string, t: Latch, post: (secret: string | undefined) => Promise<T>,
): Promise<T> {
  let r = await post(t.send);
  if (!t.hand && t.again && refusedForKey(r)) { t = await t.again(); if (t.hand) r = await post(t.send); }
  if (!t.hand || !refusedForKey(r)) return r;
  if (t.swept) throw sweptRefusal(origin, block, t.hand);
  if (await moveOnTheSpot(origin, block, t)) r = await post(t.send);
  return refusedForKey(r) ? post(t.word) : r;
}

/** THE SHARED LOCK (proposals/2026-12-02-the-shared-lock-at-the-router.md; David, 2 December 2026: "when it
 *  says it's a shared lock, you bloody well just open it and just start using it"). The blocks both of a
 *  venture's hands keep stand under one phrase (function:proposal 1), and a signed connection carries its own
 *  hand's key alone, so the hand keeps that phrase in its own vault at the beach: a labelled entry whose label
 *  opens "the shared project lock", the phrase alone sealed at its 1 under the hand's key (ways:vault 1.3). A
 *  write the router put the hand's key into, refused there for its key, goes once more under that phrase,
 *  opened here and named on the hand so nothing the call returns carries it; never with a lock change, which
 *  the caller decides (db.ts sends a write with new_lock by sendUnder alone). A block the phrase opened is
 *  remembered, so its next write goes under the phrase first and hears no wrong key for it: past a beach's
 *  cap_wrong_keys_per_hour no key is tried, the right one included. */
const SHARED = /^the shared project lock\b/i;
const sharedAt = new Set<string>();
/** Refused for its key, a write or an append (the beach words an accumulator's refusal its own way). */
const refusedHere = (r: { ok: boolean; status?: number; error?: string }): boolean =>
  refusedForKey(r) || (!r.ok && r.status === 403 && /requires the accumulator secret/.test(String(r.error ?? '')));

/** The hand's shared-lock entry: the first labelled one, its key sealed to the hand alone, never one marked
 *  RETIRED (ways:vault, the archive); a vault supernested past nine keeps its older entries beneath its _. */
function sharedEntry(n: any, depth = 0): any {
  if (!n || typeof n !== 'object' || depth > 4) return null;
  for (const d of ['1', '2', '3', '4', '5', '6', '7', '8', '9']) {
    const e = n[d];
    if (!e || typeof e !== 'object') continue;
    if (typeof e._ === 'string' && SHARED.test(e._) && !/\bRETIRED\b/.test(e._) && grayMode(e['1']) === 'self') return e;
    if (!isGrayEnvelope(e)) { const inner = sharedEntry(e, depth + 1); if (inner) return inner; }
  }
  return n._ && typeof n._ === 'object' ? sharedEntry(n._, depth + 1) : null;
}

/** Where the hand's vault may stand for a write at `origin`: there first, and for a world on a path of its
 *  beach (/w/<world>, db.ts canonicaliseOrigin), the beach itself, where a hand keeps one vault for every
 *  world beneath it. Never another host. (4 December 2026: a world block under the shared lock refused weft,
 *  because the phrase was looked for in a vault the world does not hold.) */
function vaultHomes(origin: string): string[] {
  const here = String(origin).trim().replace(/\/+$/, '');
  const beach = here.replace(/\/w\/[a-z0-9-]{1,64}$/i, '');
  return beach === here ? [here] : [here, beach];
}

/** The phrase, opened from vault:<hand> with the hand's key, salted as that vault was sealed: by the address
 *  it stands at (ways:vault 2.3). Null where no such entry stands or it does not open. */
async function sharedPhrase(origin: string, hand: SignedHand): Promise<string | null> {
  if (!NAME.test(hand.handle)) return null;
  for (const home of vaultHomes(origin)) {
    try {
      const e = sharedEntry(await wire.loadBlock(home, `vault:${hand.handle}`, { timeoutMs: TIMEOUT }));
      const phrase = e ? await selfDecrypt(e['1'], hand.key, home) : null;
      if (phrase && phrase !== hand.key) return phrase;
    } catch { /* no vault here: the next home */ }
  }
  return null;
}

/** sendUnder, with the shared lock behind it for a signed hand (above). `guard` refuses the phrase in the
 *  payload before it is sent, as the router refuses every key a call carries (db.ts refuseKeyInPayload). */
export async function sendShared<T extends { ok: boolean; status?: number; error?: string }>(
  origin: string, block: string, t: Latch, post: (secret: string | undefined) => Promise<T>, guard: (phrase: string) => void,
): Promise<T> {
  const hand = signedHand.getStore();
  const k = `${at(origin)}|${block}`;
  const under = async (phrase: string) => { guard(phrase); (hand!.opened ??= []).push(phrase); return post(phrase); };
  if (hand && sharedAt.has(k)) {
    const phrase = await sharedPhrase(origin, hand);
    if (phrase) {
      const r = await under(phrase);
      if (!refusedHere(r)) return r;
      sharedAt.delete(k);   // moved off the shared phrase since: the hand's own key goes next, as ever
    }
  }
  const r = await sendUnder(origin, block, t, post);
  if (!hand || !refusedHere(r)) return r;
  const phrase = await sharedPhrase(origin, hand);
  if (!phrase) return r;
  const again = await under(phrase);
  if (refusedHere(again)) return r;   // not the shared lock either: the first refusal stands
  sharedAt.add(k);
  return again;
}

/** The sweep: every candidate probed with no key, then its root rotated from one form to the other.
 *  Run again (`movedFirst`), a block is first tried in the new form rotated to itself, so what the
 *  first run moved costs no wrong key. */
export type Swept = { moved: string[]; already: string[]; open: string[]; refused: string[]; skipped: string[] };
export async function sweep(origin: string, blocks: string[], from: string, to: string, movedFirst = false): Promise<Swept> {
  const out: Swept = { moved: [], already: [], open: [], refused: [], skipped: [] };
  const queue = [...new Set(blocks)];
  async function one(b: string) {
    if (/^(sed|grain):/.test(b)) { out.skipped.push(b); return; }
    const probe = await lockPost(origin, b, { new_lock: null });
    if (probe.ok) { out.open.push(b); return; }
    if (probe.status !== 403) { out.skipped.push(b); return; }
    if (movedFirst && (await lockPost(origin, b, { secret: to, new_lock: to })).ok) { out.already.push(b); return; }
    ((await lockPost(origin, b, { secret: from, new_lock: to })).ok ? out.moved : out.refused).push(b);
  }
  await Promise.all(Array.from({ length: 4 }, async () => { while (queue.length) await one(queue.shift()!); }));
  return out;
}

/** The forms to prove with at a members' beach, in order (§4.2, behind a wall). */
export async function proofForms(origin: string, hand: string, s: string): Promise<Array<{ form: 'latch' | 'word'; key: string }>> {
  const was = proved.get(`${at(origin)}|${hand}`);
  if (was === 'word') return [{ form: 'word', key: s }];
  const latch = { form: 'latch' as const, key: await deriveLatch(s, hand) };
  return was === 'latch' ? [latch] : [latch, { form: 'word', key: s }];
}
export function provedWith(origin: string, hand: string, form: 'latch' | 'word'): void { proved.set(`${at(origin)}|${hand}`, form); }
