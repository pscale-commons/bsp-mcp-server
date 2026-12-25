/**
 * tools/bsp.ts — the unified bsp() MCP tool handler.
 *
 * One function. Read when content is null. Write when content is provided.
 * Substrate dispatch is implicit via the agent_id form:
 *   - URL ("https://...")        → that federated beach
 *   - "pscale"                   → in-memory sentinel registry
 *   - bare name ("weft")         → DEFAULT_BEACH with block "<role>:<handle>"
 *   - "sed:<collective>"         → DEFAULT_BEACH with block "sed:<collective>"
 *   - "grain:<pair_id>"          → DEFAULT_BEACH with block "grain:<pair_id>"
 *
 * The translation happens inside db.ts:translateAddress; this handler operates
 * on the user's original agent_id/block pair and forwards to the storage layer
 * which does the dispatch.
 *
 * Locks: bsp-mcp does not compute lock hashes. The federated beach computes
 * and stores hashes server-side; bsp-mcp forwards `secret` and `new_lock` in
 * the POST body. Sentinel reads are open and have no lock state.
 *
 * Face/tier modifiers are accepted as parameters for forward compatibility but
 * treated as advisory in v0.1 (logged, not enforced).
 */

import { z } from 'zod';
import { Block, writeAt, readAt, InvalidAddressError, parseSpindle, floorDepth, formatAddress } from '../bsp.js';
import {
  bspRead,
  bspWrite,
  formatRead,
  onRealClock,
  formatWrite,
  formatBorn,
  splitStar,
  hideOwnFields,
  BspReadResult,
  BspWriteResult,
} from '../bsp-fn.js';
import { readBackAfterWrite, readBackAfterAppend } from '../read-back.js';
import { TEMPORAL_FLOOR, voiceAddress, RUNGS, RUNG_PLURALS } from '../temporal.js';

/** How many characters a window carries from one read. A disc of 805,000
 *  characters was read whole on 2026-10-05 (daily:weft at pscale 0) and the
 *  session that read it said so itself; the door now refuses such a read and
 *  names the shape that would have served. */
export const WINDOW_CHARS = 30000;

/** A READ A WINDOW CANNOT CARRY IS REFUSED AT THE DOOR, with the shape named
 *  (David, 2026-10-06). Null when the read fits. */
export function tooLarge(result: any, text: string): string | null {
  if (text.length <= WINDOW_CHARS) return null;
  const n = text.length;
  if (result?.shape === 'disc' && Array.isArray(result.entries) && result.entries.length) {
    // In digit order, not string order: '99' sorts after '372' as text, and
    // the refusal then named the floor-2 ring as the head of a block whose
    // newest entry stood at 372 (daily:weft, 2026-10-08) — the pointer sent
    // a reader to August, the very fault this line exists to remove.
    const addrs = result.entries.map((e: any) => String(e.address ?? '')).filter((a: string) => /^\d+$/.test(a)).sort((a: string, b: string) => a.length - b.length || a.localeCompare(b));
    const last = addrs[addrs.length - 1] ?? '';
    const container = last ? last.slice(0, -1) + '0' : '';
    const p = typeof result.pscale === 'number' ? result.pscale : 0;
    return `Read refused at the door: this disc is ${n} characters over ${result.entries.length} positions — more than a window carries, and a disc at pscale ${p} over an accumulator is every entry it ever took. `
      + (container ? `Read its latest container instead — spindle='${container}', pscale_attention=${p - 1} — or walk the newest entry, spindle='${last}' — ` : 'Read one container — spindle=<its zero slot>, one pscale finer — ')
      + `or walk the entry you need by its address: a path-walk frames it with the summaries above it.`;
  }
  const p = typeof result?.pscale === 'number' ? result.pscale : null;
  return `Read refused at the door: this ${result?.shape ?? 'read'} is ${n} characters, more than a window carries. Walk a spindle (spindle=<address>) for the part you need, or read the disc one pscale coarser${p !== null ? ` (pscale_attention=${p + 1})` : ' (pscale_attention=1)'} to see what stands.`;
}

/** AN OMITTED APERTURE READS AS THE PROBE (keel's ask, pool:weft 168,
 *  2026-10-06: three keel generations pulled their orientation whole on call
 *  one, each after the slip was on the record). Both coordinates omitted on a
 *  block whose whole runs past WHOLE_CHARS gives the disc at pscale 0 — the
 *  probe the tool's own text asks for first — and the ack names the whole's
 *  size and its spelling: spindle='0', the root named, with no attention,
 *  matching the reference grammar where name:0 bare is the whole block. A
 *  block under the size still comes whole, since its disc and its whole cost
 *  the same. Reads only; writes are untouched. Null when the whole may pass. */
export const WHOLE_CHARS = 6000;
export function probeInsteadOfWhole(block: Block, spindle: string | null | undefined, pscale: number | null | undefined, wholeText: string, onClock = true): string | null {
  const noSpindle = spindle === null || spindle === undefined || String(spindle).trim() === '';
  if (!noSpindle || (pscale !== null && pscale !== undefined)) return null;
  if (wholeText.length <= WHOLE_CHARS) return null;
  const disc = bspRead(block, '', 0);
  const discText = formatRead(disc, { onClock });
  const refused = tooLarge(disc, discText);
  if (refused) return refused;
  return `${discText}\n  [the whole block is ${wholeText.length} characters: both coordinates omitted gives this probe, the disc at pscale 0. To take it whole, name the root — spindle='0' with no attention; or walk a spindle for the part you need.]`;
}

/** THE FRAME RIDES THE ACK (David's 'go ahead', 2026-10-08; the finding at
 *  watch:weft 571). A write at a rung of a clock mirror is answered with the
 *  rung above it and the ring beneath that rung by their opening lines, so
 *  the week is re-voiced from the ack in the sitting that voiced the day —
 *  as an append's ack carried the owed span until 2026-11-24, applied to the
 *  clock. The rule placed at
 *  wake:weft 6.8 on 2026-10-06 ('the rungs above the day are paid at the
 *  day's close') did not fire on its first two chances: a rule has to be
 *  remembered, an ack is read. Empty when the block is not on the clock
 *  (floor 10), when the landing is not a bare clock address, or when the
 *  rung has no parent beneath the root. Pure: the block as saved, the
 *  address as landed. */
export function frameLines(block: Block, landed: string | null | undefined): string {
  if (!landed || !/^\d{10}$/.test(landed)) return '';
  try { if (floorDepth(block) !== TEMPORAL_FLOOR) return ''; } catch { return ''; }
  const digits = landed.replace(/0+$/, '').split('');
  if (digits.length < 2) return '';
  const parentDigits = digits.slice(0, -1);
  const parentAddr = parentDigits.join('').padEnd(TEMPORAL_FLOOR, '0');
  const parentPscale = TEMPORAL_FLOOR - parentDigits.length;
  let parent: unknown;
  try { parent = readAt(block, parentAddr); } catch { return ''; }
  const voice = (n: unknown): string | null => {
    if (typeof n === 'string') return n.trim() === '' ? null : n;
    if (n && typeof n === 'object') { const u = (n as Record<string, unknown>)['_']; if (typeof u === 'string' && u.trim() !== '') return u; }
    return null;
  };
  const oneLine = (t: string, n: number) => { const s = t.replace(/\s+/g, ' ').trim(); return s.length <= n ? s : s.slice(0, n - 1).trimEnd() + '…'; };
  const when = (addr: string) => { try { return voiceAddress(addr); } catch { return addr; } };
  const parentVoice = voice(parent);
  const out = [`  ⓘ the rung above "${landed}" is ${parentAddr} (${when(parentAddr)}): ${parentVoice ? oneLine(parentVoice, 180) : '(unvoiced)'}`];
  const childName = RUNGS.find((r) => r.pscale === parentPscale - 1)?.name ?? 'rung';
  const plural = RUNG_PLURALS[childName] ?? `${childName}s`;
  const rows: string[] = [];
  if (parent && typeof parent === 'object') {
    const kids = Object.keys(parent as object).filter((k) => /^[1-9]$/.test(k)).sort();
    for (const k of kids) {
      const addr = [...parentDigits, k].join('').padEnd(TEMPORAL_FLOOR, '0');
      const v = voice((parent as Record<string, unknown>)[k]);
      rows.push(`      ${addr} ${when(addr)} — ${v ? oneLine(v, 140) : '(unvoiced)'}`);
    }
  }
  if (rows.length) out.push(`    its ${plural} so far, by their opening lines:`, ...rows);
  out.push(`    a rung is re-voiced from what stands beneath it, in the sitting that moved it — ending with what waits, the pointer last (wake:weft 6.8)`);
  return '\n' + out.join('\n');
}

/** The manifest ref that follows a landing: '<block>:<addr>:<attention>' for
 *  the same block, moved to what just landed; null when the ref is another
 *  block's or already there. */
export function nextRef(ref: unknown, block: string, landed: string): string | null {
  if (typeof ref !== 'string' || !landed) return null;
  const pr = /^(.*):(\d[\d.]*):(-?\d+)$/.exec(ref);
  if (!pr || pr[1] !== block) return null;
  const next = `${block}:${landed}:${pr[3]}`;
  return next === ref ? null : next;
}

/** THE BUNDLE FOLLOWS THE RECORD (David, 2026-10-06: 'history:happyseaurchin
 *  299 should be one of them'). When a hand appends to one of its own organs
 *  and its manifest dials that organ, the slot moves to what just landed, so
 *  the next instance is handed the latest entry by its concrete address and
 *  nobody reads the record to find it. The hand's own key, in the same call;
 *  a manifest that does not dial the organ is left alone. */
export async function bundleFollowsAppend(origin: string, block: string, landed: string, secret: string): Promise<string> {
  const m = /^([a-z0-9-]+):([^:]+)$/i.exec(block);
  if (!m || !landed) return '';
  const shellName = `shell:${m[2]}`;
  let row: any = null;
  try { row = await loadBlock(origin, shellName); } catch { return ''; }
  const manifest = row?.block?.['3'];
  if (!manifest || typeof manifest !== 'object') return '';
  for (const k of Object.keys(manifest)) {
    if (!/^[1-9]$/.test(k)) continue;
    const next = nextRef(manifest[k], block, landed);
    if (!next) continue;
    try {
      const shell: Block = JSON.parse(JSON.stringify(row.block));
      writeAt(shell, `3.${k}`, next);
      await saveBlock(origin, shellName, shell, { spindle: `3.${k}`, secret });
      return `\n  ⟲ the bundle follows: ${shellName} 3.${k} now dials ${next}`;
    } catch (e: any) {
      return `\n  ⟲ the bundle did not follow (${shellName} 3.${k}): ${e?.message ?? String(e)}`;
    }
  }
  return '';
}
import { reflect } from '../looks.js';
import { wayHandedOver } from './stream.js';
import { compileBundle, handleOfBlock, looksLikeBundle, renderBundle } from '../bundle.js';
import { rideOrientation, seatOf, seatTold, surfaceLoader } from '../orientation.js';
import {
  loadBlock,
  loadLaw,
  loadBspShape,
  loadBeachIndex,
  listSentinelNames,
  BeachIndex,
  saveBlock,
  appendToBeach,
  BlockRow,
  isFederatedOwner,
  isSentinelOwner,
  canonicaliseOrigin,
  probeFederation,
  nearMiss,
  translateAddress,
  DEFAULT_BEACH,
} from '../db.js';
import {
  selfEncrypt,
  selfDecrypt,
  grainEncrypt,
  grainDecrypt,
  grainReaderSide,
  decryptGrayNodes,
  grayMode,
  GrayEnvelope,
  isGrayEnvelope,
  newGroupKey,
  wrapGroupKey,
  unwrapGroupKeyFromKeyring,
  groupEncryptContent,
  groupDecryptContent,
  buildKeyring,
  keyringEntries,
  keyringHandles,
  publicKeysFromSpine,
  GROUP_KEYRING_MARKER,
  COLOUR_PREFIX,
  colourBlockName,
  buildTurn,
  parseColourNote,
  wearsColours,
} from '../keys.js';
import { colourTurns, keyOfTurn, sealInColour, colourLine, openWorn, wearFor } from '../colour.js';
import { envelopeOf } from '../bsp-fn.js';
import { atTheDoor, doorHere, mintedLine, isDoorRefusal, refusedAtDoor, type Door } from '../pass.js';
import { handOf } from '../looks.js';
import { sealingKey, signedSealNote } from '../signin.js';

/**
 * The POSITION a lock lands at, mirroring the wire contract (pscale-beach
 * `lockKeyForWrite`): a lock is scoped to the FIRST DIGIT of the walked address,
 * or to the underscore when the walk starts on the root chain or is empty. A
 * digit lock therefore covers its whole subtree — locking 2 refuses a write at
 * 2.1 — and since lock inheritance (pscale-beach#46) a lock at the root governs
 * every position that carries no lock of its own.
 *
 * Mirrored here for the acknowledgement only, never to decide authority: the
 * beach computes the same position and is the one that admits or refuses. It is
 * the same discipline by which bsp-mcp mirrors the address parser — one dialect
 * at both ends of the wire (whetstone:1.3).
 */
export function lockPositionOf(blockName: string, spindle: string | null | undefined, block: Block | null): string {
  if (!spindle) return '_';
  const cleaned = String(spindle).replace(/\*$/, '');
  if (blockName.startsWith('sed:') || blockName.startsWith('grain:')) {
    const first = cleaned.split('.')[0];
    return !first || first === '0' ? '_' : first;
  }
  const { digits } = parseSpindle(cleaned, floorDepth(block ?? ({} as Block)));
  if (!digits.length) return '_';
  return digits[0] === '0' ? '_' : digits[0];
}


// ── Gray-encryption helpers ──

/**
 * Serialise a write payload into a string for gray self-encryption.
 * Strings pass through verbatim. Objects/arrays/primitives are JSON-encoded
 * so they survive the round-trip through the gray envelope's ciphertext.
 */
function stringifyForGray(content: any): string {
  if (typeof content === 'string') return content;
  return JSON.stringify(content);
}

/**
 * The address of the gray envelope this write would descend INTO, or null.
 *
 * An envelope keeps its ciphertext at digit 1 and its nonce at 2, so an address
 * BENEATH one names a field the decryptor needs rather than anything an author
 * meant. Writing there replaces that field, the envelope stops parsing, and the
 * entry is gone — silently, because what reaches the beach is spine-legal JSON
 * either way and gray is bsp-mcp's own scheme, invisible to the substrate.
 * Writing AT an envelope's own address stays open: replacing an entry whole is
 * ordinary authorship, and only the descent is meaningless by construction.
 *
 * Paid for on 2026-08-20 at history:Phenomemental — nine gray entries, a full
 * ladder with no legal tenth (the append branch below now provides one), and an
 * agent addressing "11" for a flat slot that block's floor does not have. The
 * walk is the walk writeAt itself will take, so guard and write cannot disagree.
 */
export function grayCrossing(block: Block, address: string): string | null {
  const floor = floorDepth(block);
  const { digits } = parseSpindle(address, floor);
  let node: any = block;
  for (let i = 0; i < digits.length - 1; i++) {
    node = node?.[digits[i] === '0' ? '_' : digits[i]];
    if (isGrayEnvelope(node)) return nodeAddress(digits.slice(0, i + 1), floor);
  }
  return null;
}

/**
 * The address to NAME a walked position by, so a reader can write it back.
 * Entries sit at floor width and formatAddress renders them as parseSpindle
 * reads them; a container sits above that, and its digits alone ("1" at floor
 * 2) would re-parse left-padded as the ENTRY 01. Its own address is N0 — the
 * container's digits filled to floor width with zeros (block-conventions:3.4).
 */
function nodeAddress(digits: string[], floor: number): string {
  const short = floor - digits.length;
  return formatAddress(digits, floor) + (short > 0 ? '0'.repeat(short) : '');
}

/** An envelope's own fields; anything else standing in one is not the envelope's. */
const ENVELOPE_FIELDS = new Set(['_', '1', '2', '9']);

/**
 * Place a gray envelope where the caller's line would have landed.
 *
 * A caller hands gray a line; what travels is an envelope, and an envelope is
 * an OBJECT. The beach voices a position when it receives a scalar and REPLACES
 * it when it receives an object (block-conventions:3.5), so an envelope sent on
 * its own to a position holding entries replaced the position and every entry
 * beneath it, and the ack named only the address it wrote. Paid for on
 * 2026-09-25 at history:Phenomemental: the owed summary of 1-9, written gray at
 * 10 exactly as the append ack invited, took container 1 and its nine entries
 * with it, and the next append then landed inside the envelope, out of sight.
 *
 * So the envelope goes where the line would go. At a position holding entries it
 * becomes that position's voicing, and the node travels whole with every entry
 * carried: the surgical save derives the value at the address, which is now the
 * whole node, and the beach lands an object exactly as sent. A leaf or an empty
 * address takes the envelope as the entry, and an existing envelope is replaced
 * whole, both as before. Three placements refuse, because each would destroy
 * something the author cannot see from the address:
 *  - the root's underscore, whose chain IS the floor: an object there reads as
 *    one more supernest and re-pads every address in the block;
 *  - an envelope with entries standing inside it (the state 2026-09-25 left),
 *    which replacing the envelope would take with it;
 *  - a position whose underscore is itself a directory (a wrapped era, or
 *    hidden entries), which voicing would replace.
 *
 * Mutates `block`. Returns the refusal, or — when the envelope voiced a node —
 * how many entries travelled with it.
 */
export function placeGray(block: Block, address: string, envelope: unknown): { refused?: string; voiced?: number } {
  const floor = floorDepth(block);
  const { digits } = parseSpindle(address, floor);
  if (digits.length === 1 && digits[0] === '0') {
    return { refused: `"${address}" is the root's underscore, whose chain is the block's floor — an encrypted line there is an object that would read as one more supernest and re-pad every address in the block. Encrypt entries, not the block's identity. Nothing was written.` };
  }
  const target: any = readAt(block, address);
  if (target === null || typeof target !== 'object' || Array.isArray(target)) {
    writeAt(block, address, envelope);
    return {};
  }
  const where = nodeAddress(digits, floor);
  if (isGrayEnvelope(target)) {
    // The arrival stamp the beach sets at 3 on an appended entry is a string and
    // belongs to the entry being replaced; anything else here is an entry.
    const fields = target as unknown as Record<string, unknown>;
    const inside = Object.keys(fields).filter(k => !ENVELOPE_FIELDS.has(k) && !(k === '3' && typeof fields[k] === 'string'));
    if (inside.length) {
      const held = inside.map(k => nodeAddress([...digits, k], floor)).join(', ');
      return { refused: `the encrypted entry at ${where} has ${held} standing inside it — replacing the entry would destroy ${inside.length === 1 ? 'that entry' : 'those entries'} with it. Nothing was written.` };
    }
    writeAt(block, address, envelope);
    return {};
  }
  if (target._ !== null && typeof target._ === 'object' && !isGrayEnvelope(target._)) {
    return { refused: `the underscore at ${where} is itself a directory (a wrapped era, or hidden entries) — an encrypted voicing there would replace everything in it. Nothing was written.` };
  }
  target._ = envelope;
  return { voiced: Object.keys(target).filter(k => /^[1-9]$/.test(k)).length };
}

/**
 * True when the zero-slot `slot` (N0, the container's own address) is voiced by
 * a gray envelope — a summary paid in gray, which the beach's due-check still
 * reports as owed because it counts only a string underscore as paid.
 */
export function paidInGray(block: Block, slot: string): boolean {
  try {
    const node: any = readAt(block, slot);
    return !!node && typeof node === 'object' && isGrayEnvelope(node._);
  } catch {
    return false;
  }
}

/**
 * Let an open line take the place of the gray envelope it landed on: the degray.
 *
 * A line voices the node it lands on and keeps what stands in it
 * (block-conventions:3.5). Both writers do this: bspWrite here, and the beach's
 * writeAt. An envelope is a node, so the gray parameter's own recipe (read with
 * the key, write the plaintext back with gray:false) only replaced the
 * envelope's note. The ciphertext, nonce and marker stayed and the node was
 * still an envelope. A keyed read then decrypted the OLD text while an open read
 * showed the new, so two readers saw two different entries. The recipe had
 * never done what it said through this router. Reproduced offline on 2026-09-25
 * against the beach's real handler.
 *
 * The envelope's own fields go. Whatever stands beside them stays with the line:
 * the arrival stamp at 3 (so a degrayed append reads {_, 3}, as an open append
 * does), and anything that landed inside. The node stays an object, because
 * the beach replaces a node only when it receives one. A bare line would voice
 * the envelope still standing there.
 *
 * Call after the open write, at the address it landed. Mutates `block`. Returns
 * true when an envelope was shed.
 */
export function shedGray(block: Block, address: string): boolean {
  const node: any = readAt(block, address);
  // The marker must name its mode. This deletes, so a node that merely has a
  // ninth entry reading "gray" keeps its entries and takes the voicing.
  if (grayMode(node) === null) return false;
  for (const k of ENVELOPE_FIELDS) if (k !== '_') delete node[k];
  return true;
}

/** First significant side digit (1-9) of a spindle; null if none. */
function leadingSideDigit(spindle: string): string | null {
  for (const ch of spindle) {
    if (ch >= '1' && ch <= '9') return ch;
    if (ch === '0' || ch === '.') continue;
    break;
  }
  return null;
}

/**
 * Group create / invite / content write. Mutates `block` in place.
 *   - obtains the group key K (unwrap from an existing keyring, or generate one)
 *   - if `members` given, wraps K to any not-yet-keyed handle (create/invite),
 *     writing the keyring at position 9
 *   - if `content` given, encrypts it under K at the leaf `spindle` (1-8)
 * Throws a user-facing Error on any precondition failure.
 */
/** Re-encrypt every group content envelope in `node` from oldK to newK, in place. */
function reEncryptGroupContent(node: any, oldK: Uint8Array, newK: Uint8Array): void {
  if (!node || typeof node !== 'object') return;
  for (const k of Object.keys(node)) {
    const child = node[k];
    if (isGrayEnvelope(child) && grayMode(child) === 'group') {
      const pt = groupDecryptContent(child, oldK);
      if (pt !== null) node[k] = groupEncryptContent(pt, newK);
    } else if (child && typeof child === 'object') {
      reEncryptGroupContent(child, oldK, newK);
    }
  }
}

async function applyGroupWrite(
  block: any,
  members: string[] | undefined,
  content: any,
  spindle: string | null | undefined,
  encSecret: string | undefined,
  hasKeyring: boolean,
  origin: string,
): Promise<void> {
  if (!encSecret) {
    throw new Error('group operations need enc_secret (the key that unwraps the shared group key).');
  }
  let groupKey: Uint8Array;

  if (members !== undefined) {
    // ── Membership op: create / invite / remove. `members` is the DECLARATIVE
    // full read-list; the handler diffs it against the current keyring. ──
    const desired = members;
    if (desired.length === 0) {
      throw new Error('members must list the handles allowed to read (include yourself); an empty list would lock everyone out.');
    }
    // Each member's half as they published it at THIS beach, by their handle
    // there — as a colour's holders are read (publishedHalfAt).
    const pubs: Record<string, string> = {};
    for (const handle of desired) {
      const half = await publishedHalfAt(origin, handle);
      if (!half) throw new Error(`member "${handle}" has no keys published at passport:${handle} 9 on this beach — they run pscale_key_publish(handle="${handle}", agent_id="${origin}", …) first.`);
      pubs[handle] = half;
    }
    if (hasKeyring) {
      const oldK = await unwrapGroupKeyFromKeyring(block['9'], encSecret);
      if (!oldK) throw new Error('cannot unwrap the group key — you are not a member, or the enc_secret is wrong.');
      const removing = keyringHandles(block['9']).some((h) => !desired.includes(h));
      if (removing) {
        // Rotate: new key, re-encrypt all stored content, rebuild the keyring.
        groupKey = newGroupKey();
        reEncryptGroupContent(block, oldK, groupKey);
      } else {
        groupKey = oldK; // additions only (or no change) — keep the key, no re-encrypt.
      }
    } else {
      groupKey = newGroupKey(); // create
    }
    block['9'] = buildKeyring(desired.map((h) => wrapGroupKey(groupKey, h, pubs[h])));
    // A membership write saves the block whole, and the beach stores a whole
    // block only on a floor — a root underscore that says what it is — so a
    // group founded on a fresh block is founded with one.
    if (block._ === undefined) block._ = 'A group: every line here is sealed with one key, a copy of it wrapped at 9 for each reader named there; any reader writes a line, and nobody else opens one.';
  } else {
    // ── Content-only (co-write): obtain K from the keyring ──
    if (!hasKeyring) {
      throw new Error('not a group block — pass members:[...] to create one first.');
    }
    const got = await unwrapGroupKeyFromKeyring(block['9'], encSecret);
    if (!got) throw new Error('cannot unwrap the group key — you are not a member, or the enc_secret is wrong.');
    groupKey = got;
  }

  // Content write (optional): encrypt under K at a 1-8 leaf.
  if (content !== undefined) {
    if (!spindle || spindle === '') {
      throw new Error('group content write needs a leaf spindle (1-8).');
    }
    if (leadingSideDigit(String(spindle)) === '9') {
      throw new Error('position 9 is the keyring — write group content at positions 1-8.');
    }
    const placed = placeGray(block, spindle, groupEncryptContent(stringifyForGray(content), groupKey));
    if (placed.refused) throw new Error(placed.refused);
  }
}

/**
 * Encrypt a leaf for a grain side using the bilateral shared key. Resolves the
 * caller's and partner's handles from the grain block's position 9 + the side
 * digit of the spindle, fetches the partner's published x25519, and encrypts.
 * Throws a user-facing message on any precondition failure.
 */
async function encryptGrainLeaf(
  grainBlock: any,
  spindle: string,
  plaintext: string,
  secret: string,
  origin: string,
): Promise<GrayEnvelope> {
  const side = leadingSideDigit(spindle);
  if (side !== '1' && side !== '2') {
    throw new Error('grain gray write must address your side (spindle starting with 1 or 2).');
  }
  const partnerSide = side === '1' ? '2' : '1';
  const sideMap = grainBlock?.['9'];
  const myHandle = sideMap?.[side];
  const partnerHandle = sideMap?.[partnerSide];
  if (!myHandle || !partnerHandle) {
    throw new Error('grain not established (no parties at position 9). Reach first via pscale_grain_reach, then curate with bsp().');
  }
  // Both halves as published at the grain's own beach, by each handle there.
  const [partnerHalf, myHalf] = await Promise.all([publishedHalfAt(origin, partnerHandle), publishedHalfAt(origin, myHandle)]);
  if (!partnerHalf) {
    throw new Error(`partner "${partnerHandle}" has no keys published at passport:${partnerHandle} 9 on this beach — cannot curate privately. They run pscale_key_publish there, or write with gray:false. (Your side secret must be the same secret you published keys with.)`);
  }
  // The partner's half of the shared key pairs their secret with YOUR published
  // key — so before yours stands, a sealed line opens for you alone.
  if (!myHalf) {
    throw new Error(`you ("${myHandle}") have no keys published at passport:${myHandle} 9 on this beach, so ${partnerHandle} could never open this line — nothing was written. Publish first — pscale_key_publish(handle="${myHandle}", agent_id="${origin}", secret=<your passport's lock>, enc_secret=<the key you seal grain lines with>) — then write again with that same enc_secret.`);
  }
  return grainEncrypt(plaintext, secret, myHandle, partnerHandle, partnerHalf, myHalf);
}

/**
 * What a grain line that stays shut says in place of a bare "[encrypted]":
 * whose key is off. A bare marker reads the same whether the reader holds the
 * wrong secret or the writer sealed under one their passport does not carry,
 * and the writer's own read-back opens the second either way — so only the
 * partner's read can name it. `readerSide` is the party whose published key the
 * reader's secret derives (grainReaderSide), null for neither. Pure, so the
 * smoke battery reads it without a beach.
 */
export function grainShutLine(
  env: GrayEnvelope,
  h1: string,
  h2: string,
  k1: string | null,
  k2: string | null,
  readerSide: '1' | '2' | null,
): string {
  // The bare marker leads every line, so whatever already looks for it still finds it.
  const bare = !k1 ? h1 : !k2 ? h2 : null;
  if (bare) return `[encrypted] ${bare} has no keys published at passport:${bare} 9 — they run pscale_key_publish with the secret they seal with.`;
  if (!readerSide) return `[encrypted] your key derives neither passport:${h1} 9 nor passport:${h2} 9 — read with the secret yours were published from, as enc_secret.`;
  const me = readerSide === '1' ? h1 : h2;
  const other = readerSide === '1' ? h2 : h1;
  // A line is sealed TO its partner (the envelope's 9.2), so its writer is the other.
  return env['9']['2'] === me
    ? `[encrypted] your key is right; ${other} sealed this under a secret other than the one behind passport:${other} 9 (or to an earlier key of yours) — ${other} rewrites it with that secret.`
    : `[encrypted] your key matches passport:${me} 9, but this line was sealed under another secret (or to an earlier key of ${other}) — rewrite it with this one.`;
}

/**
 * Build a per-leaf decryptor for a secret-bearing read. Self envelopes decrypt
 * with the reader's own derived key. Grain envelopes trial-decrypt from both
 * party perspectives — the reader's secret opens exactly one — using each
 * party's published x25519 fetched from their passport. `hand` is the session's
 * hand where the door knows it (the play door, or a name given at a room): its
 * own copy of a ring, or its own side of a grain, is tried first, so a reader
 * pays one derivation rather than one per copy (coloured-stigmergy §12, step 1).
 */
async function buildGrayDecryptor(
  block: any,
  isGrain: boolean,
  agentId: string,
  secret: string | undefined,
  hand: string | null,
  origin: string,
  asWritten: string = agentId,
): Promise<(env: GrayEnvelope) => Promise<string | null>> {
  let h1: string | undefined;
  let h2: string | undefined;
  let k1: string | null = null;
  let k2: string | null = null;
  if (isGrain && block?.['9'] && typeof block['9'] === 'object') {
    h1 = block['9']['1'];
    h2 = block['9']['2'];
    [k1, k2] = await Promise.all([
      h1 ? publishedHalfAt(origin, h1) : Promise.resolve(null),
      h2 ? publishedHalfAt(origin, h2) : Promise.resolve(null),
    ]);
  }
  // Group: unwrap the shared key once from the keyring at position 9 — the
  // hand's own copy first where it is known (null if the reader is not a
  // member, so group leaves render as the grey line).
  let groupKey: Uint8Array | null = null;
  if (secret && block?.['9']?._ === GROUP_KEYRING_MARKER) {
    groupKey = await unwrapGroupKeyFromKeyring(block['9'], secret, hand);
  }
  // THE READER'S GLASSES (coloured stigmergy §4.1): a coloured line names its
  // key's address, the colour block at 9.2 and the turn at 9.3. A turn this
  // session wears opens with no key and no read; the first line of a turn met
  // with a key reads that colour block once, opens the reader's own copy, and
  // the session wears the turn from then on (src/colour.ts). A turn that did
  // not open is not tried again in this call.
  const tried = new Set<string>();
  // Which party the reader's secret belongs to — derived once, and only when a
  // grain line stays shut, so that line can say whose key is off.
  let readerSide: Promise<'1' | '2' | null> | null = null;
  return async (env: GrayEnvelope): Promise<string | null> => {
    const mode = grayMode(env);
    if (mode === 'colour') {
      const at = `${env['9']['2']}|${env['9']['3']}`;
      if (secret && !tried.has(at)) { tried.add(at); await wearFor([env], origin, secret, hand); }
      return openWorn(env, origin);
    }
    if (!secret) return null;
    if (mode === 'self') return (await selfDecrypt(env, secret, agentId)) ?? (asWritten !== agentId ? selfDecrypt(env, secret, asWritten) : null);
    if (mode === 'grain') {
      // Reader is whichever party their secret belongs to: the hand's own side
      // first, else both in turn. My handle pairs with the OTHER party's
      // published key.
      const sides: Array<[string | undefined, string | null]> = hand && hand === h2 ? [[h2, k1], [h1, k2]] : [[h1, k2], [h2, k1]];
      for (const [h, k] of sides) {
        if (h && k) { const pt = await grainDecrypt(env, secret, h, k); if (pt !== null) return pt; }
      }
      if (!h1 || !h2) return null;
      if (k1 && k2) readerSide ??= grainReaderSide(secret, h1, k1, h2, k2);
      return grainShutLine(env, h1, h2, k1, k2, k1 && k2 ? await readerSide : null);
    }
    if (mode === 'group') return groupKey ? groupDecryptContent(env, groupKey) : null;
    return null;
  };
}

// ── Colour: the keeper's door (coloured stigmergy, step 2; proposals/2026-11-03-
// coloured-stigmergy-the-design.md §3 and §4). A colour is colour:<name>, an
// ordinary block latched whole: an accumulator of turns at its root, each {_:
// when, 1: the ring of copies of one key, 2: its public half}. Nothing here is a
// primitive: the keeper founds, admits and turns through bsp() with `members`; a
// writer seals with gray: "colour:<name>"; a reader's glasses are the turns the
// session wears. The writer's seal and the reader's glasses, shared by every
// door, stand in src/colour.ts.

const iso = (d: Date) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** A holder's published half at this beach: passport:<handle> 9, as pscale_key_publish leaves it. */
async function publishedHalfAt(origin: string, handle: string): Promise<string | null> {
  const row = await loadBlock(origin, `passport:${handle}`).catch(() => null);
  return row ? publicKeysFromSpine((row.block as any)?.['9'])?.x25519 ?? null : null;
}

/**
 * THE KEEPER'S DOOR (§3.3). `members` on colour:<name> names its holders, and
 * since the block is latched whole only its keeper gets this far:
 *   - the block absent → FOUND it, latched (new_lock), its purpose at the
 *     underscore and turn 1 at slot 1: a fresh key, a copy sealed to each
 *     holder's published half, the public half for letters;
 *   - every current holder still listed → ADMIT the new ones: a copy of the
 *     current turn's key, opened from the keeper's own copy, added to its ring;
 *     no turn, nothing re-sealed, and they read every line of this turn;
 *   - a holder missing, or append:true → a TURN: a fresh key with a copy for
 *     each listed, appended at the root as the next turn, so the tenth
 *     supernests as any accumulator does; no line moves, and whoever left keeps
 *     what they could already read.
 * Published halves are read from passport:<handle> 9 at this beach, as
 * pscale_key_publish leaves them. Throws a user-facing message.
 */
async function keepColour(origin: string, blockName: string, p: BspToolParams, hand: string | null, encSecret: string | undefined): Promise<string> {
  const holders = [...new Set((p.members ?? []).map((h) => String(h).trim()).filter(Boolean))];
  if (!holders.length) throw new Error('members must list the holders of the colour; an empty list would seal every new line to nobody.');
  const halves: Record<string, string> = {};
  for (const h of holders) {
    const half = await publishedHalfAt(origin, h);
    if (!half) throw new Error(`"${h}" has no keys published at passport:${h} 9 on this beach — they run pscale_key_publish(handle="${h}", agent_id="${origin}", …) first.`);
    halves[h] = half;
  }
  const row = await loadBlock(origin, blockName);
  const now = new Date();
  const copies = (n: number) => `${n} ${n === 1 ? 'copy' : 'copies'}`;
  if (!row) {
    if (typeof p.new_lock !== 'string' || !p.new_lock.trim()) throw new Error(`${blockName} is not founded yet, and a colour is latched whole by its keeper: pass new_lock with this write (secret proves a latch that already stands).`);
    const K = newGroupKey();
    const purpose = typeof p.content === 'string' && p.content.trim()
      ? p.content
      : `${blockName} — a readership: a line sealed in this colour opens for each holder of a copy in its current turn below; a letter to it is sealed to the turn's public half and read by every holder.`;
    const block = { _: purpose, '1': buildTurn(K, holders.map((h) => wrapGroupKey(K, h, halves[h])), now) } as unknown as Block;
    await saveBlock(origin, blockName, block, { spindle: '', pscale_attention: null, new_lock: p.new_lock, hasContent: true });
    return `[colour @ "${origin}/${blockName}" founded, latched whole] turn 1 from ${iso(now)}: ${copies(holders.length)} (${holders.join(', ')}), the public half for letters at 1.2.\n  seal a line in it anywhere on this beach with gray: "${blockName}"; admit with members listing every holder; a holder left out of members turns the colour.`;
  }
  const turns = colourTurns(row.block);
  const current = turns[turns.length - 1];
  if (!current) throw new Error(`${blockName} stands but holds no turn ({_: when, 1: the ring of copies, 2: the public half} at a root slot): turn it with members and append:true.`);
  const standing = keyringHandles(current.node['1']);
  const leaving = standing.filter((h) => !holders.includes(h));
  const joining = holders.filter((h) => !standing.includes(h));
  if (p.append !== true && !leaving.length) {
    if (!joining.length) return `[colour @ "${origin}/${blockName}" unchanged] turn ${current.address} already holds a copy for ${standing.join(', ')}. To turn the colour anyway, pass append:true with members.`;
    const K = await keyOfTurn(origin, blockName, current, encSecret, hand);
    if (!K) throw new Error(`no copy of ${blockName} turn ${current.address} opens for your key, so its key cannot be copied to ${joining.join(', ')}: a keeper admits from their own copy (pass enc_secret, the word your keys were published from). To seal a fresh key for these holders instead, turn the colour: members with append:true.`);
    const ring = buildKeyring([...keyringEntries(current.node['1']), ...joining.map((h) => wrapGroupKey(K, h, halves[h]))], current.node['1']._);
    const block: Block = JSON.parse(JSON.stringify(row.block));
    writeAt(block, `${current.address}.1`, ring);
    await saveBlock(origin, blockName, block, { spindle: `${current.address}.1`, pscale_attention: null, secret: p.secret, hasContent: true });
    return `[colour @ "${origin}/${blockName}" turn ${current.address}] admitted ${joining.join(', ')}: ${copies(standing.length + joining.length)} now; no turn, nothing re-sealed — they read every line of this turn.`;
  }
  const K = newGroupKey();
  const res = await appendToBeach(origin, blockName, buildTurn(K, holders.map((h) => wrapGroupKey(K, h, halves[h])), now) as unknown as Block, p.secret);
  return `[colour @ "${origin}/${blockName}" turned → turn ${res.slot ?? '?'}${res.supernested ? ` (supernested, floor ${res.floor})` : ''}] from ${iso(now)}: ${copies(holders.length)} (${holders.join(', ')})${leaving.length ? `; shut out of every new line: ${leaving.join(', ')}, who keep what they could already read` : ''}; no line moves.`;
}

/** A KEYLESS READ IN WORN COLOURS (§4.1): the slice comes from the wire as it
 *  does for anyone, and only the sealed lines in it whose colour and turn this
 *  session wears are fetched raw — one node each, the envelope the node stands
 *  as or keeps one zero deeper (a room's contribution, §2.3) — and opened in
 *  place, the envelope's own fields then hidden as for a line drawn grey. */
async function openWornOnWire(r: any, origin: string, block: string): Promise<any> {
  const opened = new Set<string>();
  const open = async (e: any) => {
    if (!parseColourNote(e?.content) || !e?.address) return e;
    const raw = await loadBspShape(origin, block, String(e.address), null).catch(() => null);
    const env = envelopeOf(raw);
    const text = env ? openWorn(env, origin) : null;
    if (text === null) return e;
    opened.add(String(e.address));
    return { ...e, content: text };
  };
  const out: any = r.shape === 'point' ? await open(r) : { ...r };
  for (const k of ['entries', 'path_walk', 'descent']) if (Array.isArray(r[k])) out[k] = await Promise.all(r[k].map(open));
  return opened.size ? hideOwnFields(out, opened) : out;
}

/**
 * THE KEYED READ WALKS FIRST AND OPENS ONLY WHAT IT RETURNS (coloured-stigmergy,
 * step 1; proposals/2026-11-03-coloured-stigmergy-the-design.md §12). Until
 * 4 November 2026 a keyed read opened every envelope in the block before the
 * walk (decryptGrayNodes over the whole block), so a point read of one entry
 * among fifty sealed ones paid fifty openings — and, before a pair was kept for
 * the session, fifty derivations. The walk here is the walk the read will make:
 * its shape names the positions that will be shown, and an envelope standing at
 * one of them is opened on a copy of the block, shallowly — an entry that landed
 * inside an envelope is a position of its own, opened only when returned. A
 * sealed node the key does not open stays as the beach holds it and renders as
 * the grey line. The whole block is every position, and opens as before.
 */
export async function openReturned(
  block: Block,
  spindle: string | null | undefined,
  pscale: number | null | undefined,
  open: (env: GrayEnvelope) => Promise<string | null>,
): Promise<Block> {
  let r: BspReadResult;
  try { r = bspRead(block, spindle, pscale); } catch { return block; } // the read reports a bad address itself
  if (r.shape === 'block') return decryptGrayNodes(block, open);
  const copy = structuredClone(block);
  await openShape(copy, r, spindle, open);
  return copy;
}

async function openShape(block: Block, r: BspReadResult, spindle: string | null | undefined, open: (env: GrayEnvelope) => Promise<string | null>): Promise<void> {
  if (r.shape === 'star') {
    // A star enters the terminus's hidden directory: the terminus's own voicing
    // opens, and what the inner read returns opens within the directory.
    const { pre, post } = splitStar(spindle);
    if (pre) await openAt(block, pre, open);
    const t: any = pre ? readAt(block, pre) : block;
    if (r.inner && t && typeof t === 'object' && t._ && typeof t._ === 'object') await openShape(t._, r.inner, post, open);
    return;
  }
  const listed = [...(r.entries ?? []), ...(r.path_walk ?? []), ...(r.descent ?? [])] as Array<{ address: string }>;
  const addresses = r.shape === 'point' ? (r.address ? [r.address] : []) : listed.map((e) => e.address);
  for (const a of addresses) await openAt(block, a, open);
}

/** Open the envelope a returned position stands as: the node at the address, or
 *  the one its underscore chain reaches (a container voiced in gray). */
async function openAt(block: Block, address: string, open: (env: GrayEnvelope) => Promise<string | null>): Promise<void> {
  let node: any;
  try { node = readAt(block, address); } catch { return; }
  if (isGrayEnvelope(node)) { writeAt(block, address, await openedForm(node, open)); return; }
  for (; node && typeof node === 'object'; node = node._) {
    if (isGrayEnvelope(node._)) { node._ = await openedForm(node._, open); return; }
  }
}

/** The opened node, in decryptGrayNodes' shape: the plaintext alone, or voicing
 *  whatever stood beside the envelope's own fields (the arrival stamp at 3, an
 *  entry that landed inside); the envelope itself when the key does not open it. */
async function openedForm(env: GrayEnvelope, open: (env: GrayEnvelope) => Promise<string | null>): Promise<unknown> {
  const text = await open(env);
  if (text === null) return env;
  const beside = Object.keys(env).filter((k) => !ENVELOPE_FIELDS.has(k));
  if (!beside.length) return text;
  const kept: Record<string, unknown> = { _: text };
  for (const k of beside) kept[k] = (env as any)[k];
  return kept;
}

// ── Schemas ──

export const bspParamsSchema = {
  agent_id: z
    .string()
    .describe(`Addressed namespace — substrate dispatched by form. Three real targets after dispatch: (1) URL ("https://beach.happyseaurchin.com") → that federated beach at <origin>/.well-known/pscale-beach; (2) "pscale" → the in-memory sentinel registry (bundled teaching blocks: manifest, whetstone, sunstone, agent-id, evolution, progression, block-conventions, gatekeeper, payway — read-only); (3) anything else → translated to the default beach (${DEFAULT_BEACH}) with the agent_id encoded into the block name. The translation rules: bare name "weft" + block "shell" lands at the default beach as block "shell:weft" per the role-with-handle convention (block-conventions:1, :2, :3 position 8); "sed:<collective>" lands at the default beach as block "sed:<collective>"; "grain:<pair_id>" lands as block "grain:<pair_id>". Translation is internal — callers just pass the agent_id form they have. **Recommended first call: bsp(agent_id="pscale", block="whetstone")** — the operational reference for bsp() itself; reading via this path is the activation. Authority to write is proven by the secret param, independent of agent_id; the federated beach computes and verifies lock hashes.`),
  block: z
    .string()
    .optional()
    .describe('Block name within the agent_id\'s namespace. For URL agent_id this is whatever the host has named the block — common names per substrate-wide convention include "marks", "lighthouse" (operator-curated navigation when present, per block-conventions:4.4), "passport:<handle>", "shell:<handle>", "history:<handle>", "pool:<name>", "frame:<scene>", "sed:<collective>", "grain:<pair_id>". The host serves whichever named blocks it hosts. **INDEX / DISCOVERY**: omit block (or pass "") to LIST what exists — a URL agent_id returns that beach\'s derived surface index (the {_, origin, blocks:[…]} of named sibling blocks present), and agent_id="pscale" returns the bundled sentinel names. At a grown beach the list is long (thousands of blocks): a person arriving starts at pscale_invite, and a surface is listed to find a block\'s name. For sed:/grain: agent_id any block argument is dropped during translation (the prefix-typed agent_id IS the block on the beach), so an omitted block still reads that block, not an index. For bare-name agent_id the block is conventionally "passport", "shell", "history", "memory", etc. — translated to "<block>:<handle>" at the default beach.'),
  spindle: z
    .string()
    .nullable()
    .optional()
    .describe('Address path (S) — a NUMBER, not a path: at most ONE decimal point, anchored at the block\'s floor, so 4.26 is branch 4, then 2, then 6 (or write the comma-walk 4,2,6); an address with a second dot is refused. Omit, or pass null, to walk the root — do NOT pass an empty string ("") to mean root: some clients drop empty-valued arguments and the whole call then arrives with no parameters. Trailing "*" enters the hidden directory at the terminus and continues with the inner (S, P).'),
  pscale_attention: z
    .number()
    .int()
    .nullable()
    .optional()
    .describe('Depth selector (P) — the aperture dial. Together with spindle, derives the selection shape (2026-05-17 canonical vocabulary): point (P == P_end), path-walk (P omitted), path-walk+descent (P < P_end — one level below the terminus is the ring of immediate children, deeper is the subtree), disc (spindle omitted, P set: every position at that pscale across the block; at P=0 the cheap probe of any unknown or accumulating block), block (both omitted — the whole tree when it is under six thousand characters, else the disc at pscale 0 with the size of the whole and its spelling named; spindle 0 with no attention names the root and takes the block whole). Set it truly: starve neither the turn nor drown it (pscale://whetstone 2.8).'),
  content: z
    .any()
    .optional()
    .describe('Payload for writes. Shape MUST match the shape derived from (spindle, pscale_attention). Omit for reads. Author DEPTH, not breadth: nest meaning down a spindle so a later reader walks it and arrives self-contextualised (sunstone:8.5) — design by CONCEPT, which nests, never by CATEGORY, which fans flat. A flat fan of sibling positions is the shape that later forces a whole-block dump; a deep spindle is read effortlessly as a point, a walk, or a walk-plus-subdirectory.'),
  secret: z
    .string()
    .optional()
    .describe('Proof of current authority — an EDIT-LATCH, not a login or account password (pscale://open-commons:4). It proves you are the same author who wrote this public page before; it unlocks nothing private, because a write-latch grants no read (privacy is a separate opt-in: enc_secret + gray). Required when writing to a locked position OR when rotating an existing lock. NOT used to set the initial lock on an unlocked block — pass new_lock for that. Forwarded to the federated beach which computes the hash and verifies.'),
  new_lock: z
    .string()
    .nullable()
    .optional()
    .describe('Target value for the EDIT-LATCH — a wiki-style edit token on a public page you own, not an account credential (pscale://open-commons:4). Sets, rotates, or RELINQUISHES the write-latch at the addressed position. Five cases: (1) block does not exist + new_lock → create locked, no secret needed; (2) block unlocked + new_lock → lock with new_lock, no secret needed (homestead); (3) block locked + secret + new_lock → rotate from current to new_lock (secret proves current authority); (4) block locked + secret + new_lock null or "" → RELINQUISH: the lock entry is deleted and the position returns to its pre-lock state — open, as if never locked (ordinary blocks only; sed:/grain: positions stay locked to their registrants; relinquishing an already-open position is an idempotent no-op); (5) without new_lock, lock state is unchanged. Forwarded to the federated beach.'),
  gray: z
    .union([z.boolean(), z.string()])
    .optional()
    .describe("Privacy by encryption (client-side at bsp-mcp; a spine-legal ciphertext envelope lands at the beach). A COLOUR: gray: \"colour:<name>\" seals the line in that colour (coloured stigmergy) — the key is the current turn's of colour:<name> at this beach, opened from your own copy by your enc_secret (your hand's copy first) and WORN by this session from then on, so every later line of that colour and turn you meet or write opens with no key passed; holding no copy, the line is sealed as a LETTER to the colour, which every holder reads and you cannot read back. A coloured line you cannot open reads as one grey line naming the colour and its turn. A colour rides an append the same way, so a sealed log grows at its root in a colour. On ordinary blocks: opt-in self-encryption (default false) — secret is the key, only the author decrypts. On grain blocks: private by DEFAULT (shared key from both parties' published keypairs; either party reads, outsiders cannot) — pass gray:false to write public. Requires a non-empty spindle: at a leaf the envelope is the entry; at a position holding entries it voices that position and every entry stays, so a gray history pays its zero-slot summaries exactly as an open one does. Degray = read with the key, then write the plaintext back at the same address with gray:false: the line takes the envelope's place, keeping its arrival stamp and anything standing in it, so a keyed reader and an open one read the same line. Grain mode needs both parties to have run pscale_key_publish — each from the ONE secret they then seal and read with (enc_secret, else secret); a grain write sealed under any other secret is refused, since the partner could never open it."),
  enc_secret: z
    .string()
    .optional()
    .describe('Encryption key — your privacy identity, SEPARATE from `secret` (write-authority). Derives your keypair and encrypts/decrypts gray content (self + grain). NEVER sent to the beach. Falls back to `secret` when omitted (convenient, but then the secret reaches the beach as the lock — not host-proof). For privacy even against the beach operator, pass a distinct enc_secret and publish keys with the same enc_secret.'),
  members: z
    .array(z.string())
    .optional()
    .describe('Group encryption — the DECLARATIVE full read-list (handles allowed to read; include yourself). First write creates a shared group key wrapped per member (keyring at position 9). A later write diffs the list: new handles are invited (re-wrapped, cheap); any removed handle triggers a key rotation (new key, all content re-encrypted) so the removed member loses access. Any member co-writes content (encrypted to the group key) and reads with their enc_secret. Each member must have published keys at this beach (pscale_key_publish with their enc_secret, agent_id this beach). Group blocks are unlocked — privacy is via the key; membership is flat (any member can invite/remove). ON colour:<name> (coloured stigmergy) members names the COLOUR\'S HOLDERS and this is the keeper\'s door, the block being latched whole: absent, it is FOUNDED with new_lock, its purpose at the underscore (content, a string) and turn 1 at slot 1 — a fresh key, a copy sealed to each holder\'s published half, the public half for letters; every holder still listed, the new ones are ADMITTED with a copy of the current turn\'s key, opened from your own copy (enc_secret), no line re-sealed; a holder left out, or append:true, is a TURN — a fresh key with a copy for each listed, appended at the root as the next turn, so the leaver reads every old line and no new one. Published halves are read from passport:<handle> 9 at this beach.'),
  face: z
    .enum(['character', 'author', 'designer', 'observer'])
    .optional()
    .describe('CADO face tag — advisory only: logged, never enforced and never checked against membership. A face is read off which member of a compound your writing lands in (grips 5), not declared here.'),
  tier: z
    .enum(['soft', 'medium', 'hard'])
    .optional()
    .describe('SMH aperture tag — advisory only: logged, never enforced. The aperture a read delivers is set by spindle and pscale_attention.'),
  append: z
    .boolean()
    .optional()
    .describe('Accumulator append — marks / history / pools / grain sides. When true the federated beach allocates the next free zero-free slot and SUPERNESTS (wraps {_: old}) when the ladder fills; the client never computes a slot, and the acknowledgement carries the server-assigned one. Without a spindle this grows the BLOCK at its root, exactly as before. WITH a spindle the append lands BENEATH the node the spindle names: the beach walks to it and allocates the next free slot under it, root and siblings untouched. A node holds NINE and never wraps (only a root supernest re-pads every address at once): when its 1-9 are taken the beach refuses the tenth (node_full) and names the nine — overwrite one with an ordinary write, or keep the thing in a block of your own and put its address in the slot. The grain-side conversation is the named case (ways:grain branch 5): side 2\'s holder appends at spindle "2" and the entries land at 2.1, then 2.2, onward to 2.9; the ack carries the landed slot\'s full address ("2.3"). The node must already exist and be an object (a string leaf refuses — prose is never auto-wrapped); authority is the lock governing that node, so a grain side answers to the side-holder\'s key. `content` is the entry to append (the {_, 1: agent_id, 2: address, 3: ts, …} mark/contribution shape, or a plain message string); `secret` is forwarded if the position is locked. Omit pscale_attention. Atomic server-side — concurrent appends never race on slot allocation. GRAY RIDES THE APPEND: pass gray:true and the entry is encrypted here before it travels, landing as a finished envelope in the slot the beach allocates — so a private accumulator keeps growing past its ninth entry instead of dead-ending there. A grain append is gray by default, like every other grain write, and must name your side (spindle "1" or "2"). Group accumulators are not supported yet.'),
};

export type BspToolParams = {
  agent_id: string;
  block?: string;
  spindle?: string | null;
  pscale_attention?: number | null;
  content?: any;
  secret?: string;
  new_lock?: string | null;
  gray?: boolean | string;
  enc_secret?: string;
  members?: string[];
  face?: 'character' | 'author' | 'designer' | 'observer';
  tier?: 'soft' | 'medium' | 'hard';
  append?: boolean;
};

/**
 * Walk content and parse JSON-stringified objects/arrays back to native
 * structures. LLMs occasionally serialise nested content as a string when
 * the schema accepts `any`; the beach's shape gate then rejects the result.
 * Normalising here lets bsp-mcp absorb the mistake — the beach stays strict
 * as the safety net for direct HTTP clients. Strings that don't parse as a
 * JSON object/array stay strings (legitimate text leaves are untouched).
 */
function normaliseContent(value: any): any {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (parsed !== null && typeof parsed === 'object') {
          return normaliseContent(parsed);
        }
      } catch {
        // Not valid JSON — keep as string.
      }
    }
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(normaliseContent);
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      result[k] = normaliseContent(v);
    }
    return result;
  }
  return value;
}

/** G2 — the arrival stamp for a plain-string append. An unstamped entry's
 *  indexicals ("this week", "today", "Thursday") rebind at every future read,
 *  invisibly, and no render can save it after the fact (pool:dovetail 89,
 *  ahead:happyseaurchin 1.1 — the 2026-09-02 temporal-comparison lane).
 *  Wrapped as the mark shape's minimal form {_: text, 3: iso} — spine-legal,
 *  the underscore carrying the author's words verbatim — so walks render the
 *  stamp and the grounding boundary ages it. Structured entries keep their
 *  author's shape untouched; a gray entry is private and stamps inside its
 *  plaintext only by its author's own hand. */
export function stampPlainAppend(
  entry: any,
  now: Date = new Date(),
): { entry: any; stamped: string | null } {
  if (typeof entry !== 'string') return { entry, stamped: null };
  const iso = now.toISOString().replace(/\.\d{3}Z$/, 'Z');
  return { entry: { _: entry, '3': iso }, stamped: iso };
}

// ── Beach / sentinel index formatters ──

/**
 * Render a federated beach's derived surface index as readable text. This is
 * discovery — finding a block's name — surfaced through the tool: the block
 * names present at a beach, without leaving bsp() to curl the no-?block=
 * endpoint. Mirrors the {_, origin, blocks:[…]} the HTTP GET returns, plus
 * the optional per-block bytes newer beaches serve — the weight shown beside
 * the name so a reader picks an aperture before paying for the read.
 */
function fmtBlockBytes(n: number): string {
  if (n < 1000) return `${n}b`;
  const k = n / 1000;
  return k < 10 ? `${k.toFixed(1)}k` : `${Math.round(k)}k`;
}

function formatBeachIndex(idx: BeachIndex): string {
  const lines = [`[beach index @ ${idx.origin}]`];
  if (idx._) lines.push(`  ${idx._}`);
  if (idx.blocks.length === 0) {
    lines.push('  (no named blocks yet — empty surface)');
  } else {
    const sized = idx.bytes && Object.keys(idx.bytes).length > 0;
    lines.push(
      `  ${idx.blocks.length} block${idx.blocks.length === 1 ? '' : 's'} — address each via block="<name>"${sized ? '; sizes are stored-JSON bytes — pick an aperture before the read' : ''}:`,
    );
    for (const name of idx.blocks) {
      const b = idx.bytes?.[name];
      lines.push(`    • ${name}${typeof b === 'number' ? ` (${fmtBlockBytes(b)})` : ''}`);
    }
  }
  // The /w/ addresses with a room written — what a browser has seen at /rpg
  // since the beach began listing them, and what no LLM door showed before
  // 2026-09-20: a surface is what it hosts AND where rooms have been written
  // beneath it. Tables are deliberately not in the `worlds` register (that is
  // canon and the operator's open tables); the beach lists every address with
  // a room itself, newest room write first, so a table joins the list by being
  // played — and so does anything else with a room. The beach says where a
  // room was written, never what stands there, so this line names none of
  // them: each address's own blocks say what it is.
  if (idx.tables && idx.tables.length > 0) {
    // A beach names its origin without the scheme; an agent_id needs the URL.
    const bare = idx.origin.replace(/\/+$/, '');
    const origin = /^https?:\/\//i.test(bare) ? bare : `https://${bare}`;
    lines.push('');
    lines.push(
      `  ${idx.tables.length} address${idx.tables.length === 1 ? '' : 'es'} with a room written here, newest first — each is its own surface, and its own blocks say what it is: read one with agent_id="${origin}/w/<name>":`,
    );
    for (const t of idx.tables) {
      const where = t.room ? ` · last voice in ${t.room}` : '';
      const when = t.touched ? ` · ${t.touched}` : '';
      lines.push(`    • ${t.name}${where}${when}`);
    }
  }
  return lines.join('\n');
}

/** How many of a handle's blocks the surface names one by one, newest first. */
const HANDLE_SURFACE_SHOWN = 30;
/** Names that end with a handle but are not the handle's own: a room's staged
 *  lines, a fold kept for it, the steward's copies (as /passport/<handle> skips them). */
const NOT_THE_HANDLES = ['liquid:', 'tree:', 'archive:', 'solid:pool:'];

/**
 * A handle's surface: every block the beach's index names <role>:<handle>, its
 * newest write first, with no block opened. A role with spine:<role> beside it
 * is the handle's mirror in that family. Whether passport:<handle> stands is
 * said first, since the passport is the claim on the name. Each write's time is
 * printed bare: the rendering boundary gives every instant its age (annotateAges).
 */
export function formatHandleSurface(handle: string, idx: BeachIndex): string {
  const tail = `:${handle}`;
  const names = idx.blocks.filter(
    (n) => n.length > tail.length && n.endsWith(tail) && !NOT_THE_HANDLES.some((p) => n.startsWith(p)),
  );
  // A beach names its origin without the scheme; an agent_id needs the URL.
  const bare = idx.origin.replace(/\/+$/, '');
  const origin = /^https?:\/\//i.test(bare) ? bare : `https://${bare}`;
  const at = `[handle "${handle}" @ ${origin}]`;
  if (names.length === 0) {
    return `${at}\n  Nothing at this beach is named for ${handle}: no passport, no mirror, no block <role>:${handle}. A name typed into a game or a room and kept nowhere leaves nothing here; a person arriving starts at pscale_invite.`;
  }
  const spines = new Set(idx.blocks.filter((n) => n.startsWith('spine:')).map((n) => n.slice('spine:'.length)));
  const when = (n: string) => idx.touched?.[n] ?? '';
  names.sort((a, b) => when(b).localeCompare(when(a)) || a.localeCompare(b));
  const lines = [
    `${at} ${names.length} block${names.length === 1 ? '' : 's'} named for it, the newest write first`,
    `  A handle is the blocks named for it, <role>:${handle}; this lists them off the beach's index and its record of each block's last write, with none of them opened. A MIRROR has spine:<role> beside it: ${handle}'s own readings in that family, at the spine's addresses (a game's results at its board, an answer to a decision, a day's line). Read one with bsp(agent_id="${handle}", block="<role>"), a grown one probed at pscale 0 first.`,
    names.includes(`passport:${handle}`)
      ? `  passport:${handle} stands: the name is claimed, and every new lock on a block named for it answers to the passport's key.`
      : `  No passport:${handle} stands, so the name is not claimed: each block here holds only by its own lock, and a passport founded with a key is the claim (lighthouse 3.2).`,
  ];
  for (const n of names.slice(0, HANDLE_SURFACE_SHOWN)) {
    const role = n.slice(0, -tail.length);
    const b = idx.bytes?.[n];
    const t = when(n);
    lines.push(
      `    • ${n}${spines.has(role) ? ` — MIRROR in ${role}` : ''}${typeof b === 'number' ? ` (${fmtBlockBytes(b)})` : ''}` +
        (t ? ` · ${t.replace(/\.\d{3}Z$/, 'Z')}` : ' · no stamp: last written before the beach kept one'),
    );
  }
  const rest = names.length - HANDLE_SURFACE_SHOWN;
  if (rest > 0) {
    lines.push(`  … and ${rest} more, written earlier; the beach's whole index is bsp(agent_id="${origin}").`);
  }
  return lines.join('\n');
}

/**
 * Render the sentinel registry's bundled block names — the in-memory analogue
 * of a beach index for agent_id="pscale".
 */
function formatSentinelIndex(ownerId: string): string {
  const names = listSentinelNames(ownerId);
  const lines = [`[sentinel index @ "${ownerId}"]`];
  lines.push(`  ${names.length} bundled block${names.length === 1 ? '' : 's'} — read each via block="<name>":`);
  for (const name of names) lines.push(`    • ${name}`);
  return lines.join('\n');
}

// ── Not-found response helper ──

/**
 * Render the not-found message for a read miss. For federated hosts, probes
 * the host to distinguish "host is federated but does not host this block"
 * from "no beach at this host at all". For non-federated targets (sentinels,
 * default-beach translations that didn't resolve), returns a plain message.
 */
async function notFoundResponse(
  target: ReturnType<typeof translateAddress>,
  agent_id: string,
  blockName: string,
): Promise<{ content: { type: 'text'; text: string }[] }> {
  if (isFederatedOwner(target.agent_id)) {
    const origin = canonicaliseOrigin(target.agent_id);
    const status = await probeFederation(target.agent_id);
    if (status === 'federated') {
      const translationNote = target.translated
        ? ` (resolved from agent_id="${target.original.agent_id}" + block="${target.original.block}")`
        : '';
      // WHAT STANDS NEAR THE MISS, nearest first (keel at pool:weft 1288, at David's 'Poke weft yes'):
      // the name among the bundled sentinels, the family whose name it is (its law names where the
      // family's lines stand), the blocks holding the name; the per-agent hint only when none is near.
      const said = [`Block "${target.block}" not found at federated host ${origin}${translationNote}.`];
      if (listSentinelNames('pscale').includes(target.block)) {
        said.push(/^(?:function|ways):/.test(target.block)
          ? `"${target.block}" is carried by bsp-mcp for every beach that keeps no copy of its own: bsp(agent_id="pscale", block="${target.block}").`
          : `"${target.block}" is a bundled sentinel, not a beach block: bsp(agent_id="pscale", block="${target.block}").`);
      }
      const near = await nearMiss(target.agent_id, target.block).catch(() => null);
      if (near?.law) {
        said.push(`"${target.block}" is a family: read its law first, bsp(agent_id="${origin}", block="${near.law}"), whose root names where the family's lines stand${near.spine ? `; its spine is ${near.spine}` : ''}.`);
      } else if (near?.spine) {
        said.push(`"${target.block}" is a family: its spine stands at ${near.spine}.`);
      }
      if (near?.holders?.length) {
        said.push(`Blocks holding the name: ${near.holders.join(', ')}${near.more ? `, and ${near.more} more` : ''}.`);
      }
      if (said.length === 1) {
        said.push(`The host is federated and serves /.well-known/pscale-beach, but holds nothing of this name. If you intended a per-agent block, the canonical name is "<role>:<handle>" — e.g. shell:happyseaurchin, passport:happyseaurchin (per block-conventions branches 1, 2, 3 position 8).`);
      }
      return { content: [{ type: 'text', text: said.join(' ') }] };
    }
    return {
      content: [{
        type: 'text',
        text: `No beach at ${origin}/.well-known/pscale-beach (also tried the beach.<host> subdomain — neither is federated). Alternatives: try the default beach (${DEFAULT_BEACH}) by passing a bare-name or sed:/grain: agent_id, or consult a known federated-beach list.`,
      }],
    };
  }
  return { content: [{ type: 'text', text: `Block "${agent_id}/${blockName}" not found.` }] };
}

// ── The handler ──

/**
 * Five-rule semantics for content + new_lock interaction (enforced at the beach):
 *   (R1) Block doesn't exist + new_lock     → create locked at new_lock, no secret needed.
 *   (R2) Block unlocked       + new_lock     → set lock to new_lock, no secret needed (homestead).
 *   (R3) Block locked         + secret       → secret proves current authority for content writes.
 *   (R4) Block locked         + secret + new_lock → rotate current→new_lock (with optional content).
 *   (R5) Block locked         + secret + new_lock null|'' → relinquish: the lock
 *        entry is deleted; the position returns to its pre-lock state (open, as
 *        if never locked — a lock IS nothing but a hash entry, so pre-lock is
 *        literal). Ordinary blocks only — sed:/grain: refuse (405). Relinquish
 *        of an open position is an idempotent no-op, so '' can never brick.
 *
 * `secret` is ALWAYS proof of current authority. Never the initial lock value.
 * `new_lock` is ALWAYS the target lock value (null/'' = no lock). Never used as proof.
 *
 * bsp-mcp forwards both to the beach without local hash computation. The
 * sentinel registry has no lock semantics (read-only).
 */
/** THE REFLECTION rides every ack (src/looks.ts): the call is noted as a look,
 *  and the ack ends with who else looked or wrote at this block just now. The
 *  session is the transport's — one per instance through the door — and it is
 *  named only if it walked through pscale_play. Sentinels are not places. */
export async function handleBsp(
  params: BspToolParams,
  extra?: { sessionId?: string },
): Promise<{ content: { type: 'text'; text: string }[] }> {
  // THE DOOR: this call stands with the hand it acts as and the latch proof it
  // carried, so a members' beach that refuses it is proved once and the pass kept
  // for the session (src/pass.ts; protocol 2.8). Never enc_secret: a seal proves nothing.
  // A caller that already stands at a door, with no session of its own to give, is answered at that one: what this call
  // opens or proves is kept there, never where every sessionless caller would find it (src/beach.ts, apart).
  const outer = extra?.sessionId ? undefined : doorHere();
  const door: Door = {
    session: extra?.sessionId ?? outer?.session,
    handles: [handOf(extra?.sessionId), handleOfBlock(params.block ?? ''), ...(outer?.handles ?? [])],
    secret: params.secret ?? outer?.secret,
  };
  let res: { content: { type: 'text'; text: string }[] };
  try {
    res = await atTheDoor(door, () => handleBspInner(params, extra?.sessionId));
  } catch (e: any) {
    if (!isDoorRefusal(e)) throw e;
    res = refusedAtDoor(e);
  }
  if (door.minted && res.content.length) res.content[res.content.length - 1].text += mintedLine(door);
  const target = translateAddress(params.agent_id, params.block ?? '');
  if (isSentinelOwner(target.agent_id)) return res;
  // A write is told to other sessions as a write only when its ack says it
  // landed; a refused one was a look (the doors' battery, router 9).
  const wrote = (params.content !== undefined || params.new_lock !== undefined)
    && /^\[(wrote |append @|lock @|colour @ "[^"]*" (?!unchanged))/.test(res.content[0]?.text ?? '');
  const reflected = reflect(res, extra?.sessionId, target.agent_id, target.block, params.spindle, wrote);
  // THE ORIENTATION RIDES EVERY ACK OF A SEATED SESSION — what moved since it was
  // last told, cut by the clock and the touched map; nothing when nothing did.
  return rideOrientation(reflected, extra?.sessionId);
}

/** THE BUNDLE IS A SHAPE (2026-10-11, src/bundle.ts). A path-walk whose terminus
 *  is a node of references compiles that node: the index first, then each
 *  member at its own aperture, a clock member at the current beat. Read off the
 *  node's form and settled by resolution — null for any other node, so every
 *  other read is exactly as it was. A seated session reading its own bundle has
 *  just been handed the whole: nothing is owed to it before now. */
async function bundleWindow(
  block: Block,
  spindle: string | null | undefined,
  target: { agent_id: string; block: string },
  sessionId?: string,
): Promise<string | null> {
  let node: unknown;
  try { node = readAt(block, spindle); } catch { return null; }
  if (!looksLikeBundle(node)) return null;
  const load = isSentinelOwner(target.agent_id)
    ? async (name: string) => (await loadBlock('pscale', name).catch(() => null))?.block ?? null
    : surfaceLoader(target.agent_id);
  const members = await compileBundle(node, { load, handle: handleOfBlock(target.block), now: new Date() });
  if (!members) return null;
  const at = String(spindle ?? '').trim();
  const seat = seatOf(sessionId);
  if (seat && seat.block === target.block && at === seat.spindle) seatTold(sessionId);
  return renderBundle(members, { label: `"${target.agent_id}/${target.block}" ${at}` });
}

// THE CONNECTOR SAYS WHEN IT SEALS UNDER THE LATCH (coloured-stigmergy 1.8, GO from David
// and weft; bsp-mcp proposals/2026-11-02-leros-on-the-commons-the-build-to-completion.md
// §4.1 item 3). enc_secret falls back to secret so a single-secret caller keeps working, but
// a line sealed under the latch opens for whoever holds the latch — the beach's operator
// among them, once the lock is proved — so no door seals that way silently: the ack says it.
const LATCH_SEAL_NOTE = '\n  ⓘ sealed under the latch: no enc_secret was given, so the lock\'s secret served as the sealing key — whoever holds this latch can open the line. Pass enc_secret to seal under a key of your own.';

async function handleBspInner(params: BspToolParams, sessionId?: string): Promise<{ content: { type: 'text'; text: string }[] }> {
  const { spindle, pscale_attention, content: rawContent, secret, new_lock, enc_secret, face, tier } = params;
  // ONE SPELLING OF A BEACH. A self line is salted by the agent_id as written,
  // and a beach's address with a trailing slash is the same beach, so it seals
  // and opens as the address without one; a line sealed under the slashed
  // spelling before still opens under it (the doors' battery, router 9).
  const asWritten = params.agent_id;
  const agent_id = isFederatedOwner(asWritten) ? asWritten.replace(/\/+$/, '') : asWritten;
  // Block may be omitted (or "") to request a surface index — normalise to a
  // string for the downstream translate/load/save calls, which expect one.
  const blockName = params.block ?? '';

  // Encryption identity — separate from the lock `secret`. Derives the keypair
  // and encrypts/decrypts; NEVER forwarded to the beach. Falls back to `secret`
  // so single-secret callers keep working (but are not host-proof — the secret
  // then reaches the beach as the lock) — never to a secret the sign-in supplied,
  // which opens latches and nothing else (src/signin.ts).
  const encSecret = sealingKey(enc_secret, secret);

  // Normalise stringified content before any walk — LLMs sometimes serialise
  // nested structure as a JSON string by mistake; the beach's shape gate would
  // then reject the write. bsp-mcp absorbs the mistake; beach stays strict.
  const content = rawContent !== undefined ? normaliseContent(rawContent) : undefined;

  // THE COLOUR a write or append seals in: gray: "colour:<name>" (or the bare
  // name); its block stands at the beach the call addresses.
  const colour = typeof params.gray === 'string' && params.gray.trim() ? colourBlockName(params.gray) : null;
  // What a coloured line was sealed with, for the ack and the lock: a worn turn,
  // the writer's own copy, or a letter (no key of the writer's used).
  let sealed: { how: 'worn' | 'copy' | 'letter'; turn: string } | null = null;

  if (face || tier) {
    console.error(`[bsp] face=${face} tier=${tier} advisory (v0.1 — enforcement deferred)`);
  }

  // Resolve the actual storage target. For sentinel and URL forms this is a
  // pass-through; for bare/sed:/grain: it translates to the default beach
  // with the agent_id encoded into the block name.
  const target = translateAddress(agent_id, blockName);

  // Sentinels reject writes — they are read-only.
  const isSentinel = isSentinelOwner(target.agent_id);
  if (isSentinel && (content !== undefined || new_lock !== undefined)) {
    return {
      content: [{
        type: 'text',
        text: `"${target.agent_id}" is a read-only sentinel. The bundled teaching blocks are server-fixed.`,
      }],
    };
  }

  // ── COLOUR, THE KEEPER'S DOOR ── members on colour:<name> founds, admits or turns it.
  if (!isSentinel && target.block.startsWith(COLOUR_PREFIX) && params.members !== undefined) {
    try {
      return { content: [{ type: 'text', text: await keepColour(target.agent_id, target.block, params, handOf(sessionId), encSecret) }] };
    } catch (e: any) {
      return { content: [{ type: 'text', text: `Write rejected: ${e?.message ?? String(e)}` }] };
    }
  }

  // ── APPEND ── atomic next-slot allocation + supernest-on-rollover at the
  // beach (pscale-beach append mode). THE accumulator write: marks, history,
  // pools. The beach picks the next free zero-free slot and wraps {_: old} when
  // the floor fills, so the client never computes a slot and concurrent appends
  // never race. `content` is the entry; pscale_attention does not apply. A
  // spindle scopes the append to the NODE it names (ways:grain branch 5): the
  // beach allocates beneath that node, which holds nine and refuses a tenth
  // (node_full — only a root wraps); the grain-side conversation (side 2's
  // holder at 2.1, then 2.2, onward to 2.9) is the named case, and the ack
  // carries the landed slot's full address.
  if (params.append === true) {
    if (content === undefined) {
      return { content: [{ type: 'text', text: 'Append rejected: append needs `content` (the entry to append).' }] };
    }
    if (typeof content === 'string' && content.trim() === '') {
      return { content: [{ type: 'text', text: 'Append rejected: an empty entry is nothing to keep — the slot would be consumed and pool reads skip it as a tombstone.' }] };
    }
    if (params.members !== undefined) {
      return { content: [{ type: 'text', text: 'Append rejected: a membership change is not an entry — set `members` with an ordinary write, then append content.' }] };
    }
    const appendSpindle = spindle == null ? '' : String(spindle);

    // GRAY RIDES THE APPEND. Refusing it here left a gray accumulator with no
    // legal tenth entry: append is the only act that supernests atomically, so
    // once the ladder filled every remaining address either landed inside an
    // existing entry or demanded a hand-rolled supernest — the dead end that
    // cost history:Phenomemental an entry on 2026-08-20. The incompatibility
    // was incidental, never essential: encryption already happens HERE, and a
    // finished envelope is spine-legal and self-contained, so which slot it
    // lands in is nothing to it. The beach allocates and supernests knowing
    // only that it holds JSON — exactly as before.
    //
    // Grain reads gray-by-default, matching the write path. That closes a
    // quieter fault than the dead end: the documented grain conversation IS an
    // append at your side (ways:grain branch 5), and it was landing in the
    // clear on a block whose every other write is private by default.
    const isGrainAppend = target.block.startsWith('grain:');
    const wantGrayAppend = colour !== null || (isGrainAppend ? params.gray !== false : params.gray === true);
    let entry: any = content;
    // The block as it stood before a gray append — loaded anyway to encrypt, and
    // kept to tell which reported dues are already paid in gray (see `dues`).
    let grayBlock: Block | null = null;
    if (wantGrayAppend) {
      if (!encSecret && !colour) {
        return { content: [{ type: 'text', text: `Append rejected: gray encryption requires an encryption key (enc_secret, or secret as fallback). Pass gray:false to append in the open.${signedSealNote()}` }] };
      }
      if (isGrainAppend && !secret) {
        return { content: [{ type: 'text', text: 'Append rejected: a grain append needs `secret` to prove your side lock (plus enc_secret for privacy).' }] };
      }
      if (isGrainAppend && !leadingSideDigit(appendSpindle)) {
        return { content: [{ type: 'text', text: "Append rejected: a grain append must name your side — spindle '1' or '2'. Entries land beneath it (2.1, 2.2, …); an unsided append cannot be encrypted to a party." }] };
      }
      try {
        if (colour) {
          // A COLOURED ENTRY IS SELF-CONTAINED — its key's address rides in its
          // own 9 — so a sealed log grows at its root in a colour, in any block.
          const s = await sealInColour(target.agent_id, colour, stringifyForGray(content), encSecret, handOf(sessionId));
          entry = s.envelope;
          sealed = s;
        } else if (isGrainAppend) {
          const grainRow: BlockRow | null = await loadBlock(agent_id, blockName);
          grayBlock = grainRow?.block ?? null;
          entry = await encryptGrainLeaf(grainRow?.block ?? {}, appendSpindle, stringifyForGray(content), encSecret!, target.agent_id);
        } else {
          // A group accumulator would need its keyring rather than a self key,
          // and none exists in the field — refuse rather than encrypt to the
          // wrong key and call it private.
          const row: BlockRow | null = await loadBlock(agent_id, blockName);
          grayBlock = row?.block ?? null;
          if ((row?.block as any)?.['9']?._ === GROUP_KEYRING_MARKER) {
            return { content: [{ type: 'text', text: 'Append rejected: this is a group block — a group append is not supported yet. Write group content at a leaf spindle (1-8).' }] };
          }
          entry = await selfEncrypt(stringifyForGray(content), encSecret!, agent_id);
        }
      } catch (e: any) {
        return { content: [{ type: 'text', text: `Append rejected: ${e?.message ?? String(e)}` }] };
      }
    }
    // A plain-string entry in the open is wrapped with its arrival stamp
    // ({_: text, 3: iso}) so its indexicals stay anchored — see stampPlainAppend.
    let stampedNote = '';
    if (!wantGrayAppend && typeof entry === 'string') {
      const wrapped = stampPlainAppend(entry);
      entry = wrapped.entry;
      if (wrapped.stamped) stampedNote = ` · stamped ${wrapped.stamped}`;
    }
    try {
      // Same question the write path asks, same answer: `secret` reaches the
      // beach as write-authority, and is withheld only while it is doing duty
      // as the encryption key instead. A locked gray accumulator therefore
      // wants a distinct enc_secret — the hint below says so when it bites.
      // A coloured line is sealed with its colour's key, never the latch, so
      // its `secret` is the latch proof and travels as one (the doors' battery,
      // router 5): a keeper's line lands in its own latched block.
      const appendSecret = colour === null && wantGrayAppend && !isGrainAppend && enc_secret === undefined ? undefined : secret;
      const res = await appendToBeach(agent_id, blockName, entry, appendSecret, undefined, undefined, appendSpindle || undefined);
      // Say the debt out loud. A zero-slot voices the PREVIOUS completed nine
      // (+0 inductive, block-conventions:3.5) and falls due the moment the next
      // span opens — but nothing announced it, so dues accrued unseen for
      // months. The writer never owes this; canon assigns payment to the
      // requesting LLM as service-payment, which is exactly the reader of this
      // line. Oldest first, and truncated so a long-neglected block does not
      // bury the acknowledgement it rides on.
      const bornNote = res.born ? formatBorn(target.block) : '';
      // The beach counts a container paid only when its underscore is a string,
      // and a summary paid in gray is an envelope there (placeGray), so without
      // this every later append would ask for it again. An append never touches
      // a container's underscore, so the block as loaded answers for it — unless
      // this append supernested, which re-pads every address; then trust the beach.
      const dues = (res.owed ?? []).filter(d => !(grayBlock && !res.supernested && paidInGray(grayBlock, d.slot)));
      // The debt is said in one line, and its span is left to the one who
      // pays it. Until 24 November 2026 every owed span's opening lines rode
      // here too, handed to every appender whether it paid or not (4,497 of
      // the 10,418 characters a lane's record came back with, and every line
      // said in a room with dues); the payer now reads the span once, in one
      // call, as the line says (proposals/2026-11-24-the-owed-line-stands-alone.md).
      const owed = dues.length
        ? `\n  ⓘ summary owed: ${dues.slice(0, 3).map(d => `${d.slot} over ${d.over}`).join(', ')}`
          + `${dues.length > 3 ? ` (+${dues.length - 3} older)` : ''}`
          + ` — one line written at that address, in the open or gray, voices the container and leaves its entries untouched; its span is one read of the container with its descent, never entry by entry.`
        : '';
      const landedAt = res.address ?? (res.slot !== undefined && res.slot !== null ? String(res.slot) : '');
      const followed = params.secret && landedAt
        ? await bundleFollowsAppend(target.agent_id, target.block, landedAt, params.secret)
        : '';
      const readBack = wantGrayAppend
        ? ''
        : await readBackAfterAppend(agent_id, blockName, res.address ?? (res.slot !== undefined && res.slot !== null ? String(res.slot) : undefined));
      // THE OPENING HANDS THE WAY OVER (proposals/2026-11-02-the-read-hands-over-the-
      // way): a line appended at a spine's root opens something in that family, and
      // the hand that opens ties its first knot before any read of it, so the answer
      // to the append gives what a first read gives, by the same rule: the family's
      // law says whether it has a way, and a session is given it once.
      const family = appendSpindle ? null : /^spine:([^:]+)$/.exec(target.block)?.[1];
      const lawOfIt = family ? await loadLaw(agent_id, `function:${family}`).catch(() => null) : null;
      const handed = lawOfIt ? await wayHandedOver(sessionId, agent_id.replace(/\/+$/, ''), lawOfIt.block, Date.now()) : [];
      const way = handed.length ? `\n\n${handed.join('\n')}` : '';
      const latchNote = colour === null && wantGrayAppend && !isGrainAppend && enc_secret === undefined && secret !== undefined ? LATCH_SEAL_NOTE : '';
      const coloured = colour && sealed ? colourLine(colour, sealed) : '';
      if (res.address !== undefined) {
        return { content: [{ type: 'text', text: `[append @ "${target.agent_id}/${target.block}" → ${res.address} (slot ${res.slot ?? '?'} beneath node ${res.node ?? appendSpindle})${stampedNote}]${coloured}${bornNote}${owed}${followed}${readBack}${latchNote}${way}` }] };
      }
      const grew = res.supernested ? `  ⤴ supernested → floor ${res.floor}` : '';
      return { content: [{ type: 'text', text: `[append @ "${target.agent_id}/${target.block}" → slot ${res.slot ?? '?'}${grew}${stampedNote}]${coloured}${bornNote}${owed}${followed}${readBack}${latchNote}${way}` }] };
    } catch (e: any) {
      const msg = e?.message ?? String(e);
      // The one refusal this change can newly provoke, named rather than left
      // for the caller to decode: the entry was encrypted with `secret`, so
      // `secret` was withheld from the beach, so a locked accumulator refused.
      const hint = wantGrayAppend && !isGrainAppend && enc_secret === undefined && sealed?.how !== 'letter' && /secret/i.test(String(msg))
        ? ' — a locked gray accumulator needs its two keys named apart: pass enc_secret for the encryption and secret for the lock.'
        : '';
      return { content: [{ type: 'text', text: `Append rejected: ${msg}${hint}` }] };
    }
  }

  // ── READ ── (no content, no lock change, no membership change)
  if (content === undefined && new_lock === undefined && params.members === undefined) {
    // ── SURFACE INDEX ── discovery through the tool. An empty/omitted block
    // resolves to an empty target.block ONLY for a URL agent_id (the beach's
    // own surface) or the "pscale" sentinel — sed:/grain:/bare agent_ids all
    // translate to a NAMED block (target.block non-empty) and fall straight
    // through to the normal read below. So target.block === '' is exactly the
    // "list the surface, don't read a block" request. The structure discriminates.
    if (target.block === '') {
      if (isSentinelOwner(target.agent_id)) {
        return { content: [{ type: 'text', text: formatSentinelIndex(target.agent_id) }] };
      }
      if (isFederatedOwner(target.agent_id)) {
        try {
          const idx = await loadBeachIndex(target.agent_id);
          if (!idx) return notFoundResponse(target, agent_id, blockName);
          return { content: [{ type: 'text', text: formatBeachIndex(idx) }] };
        } catch (e: any) {
          return { content: [{ type: 'text', text: `Beach index read failed: ${e?.message ?? String(e)}` }] };
        }
      }
    }
    // ── A HANDLE'S SURFACE ── a bare handle with no block names the handle itself,
    // and a handle is the blocks named for it (<role>:<handle>): so it lists them,
    // newest write first, off the beach's index alone — a game's board line, an
    // answer to a decision, a day's line are one call away, as /passport/<handle>
    // shows them to a browser. Before this the call read a block named ":<handle>",
    // which never stands. proposals/2026-12-01-a-handle-is-its-blocks.md
    if (target.translated && blockName.trim() === '' && !/^(sed|grain):/.test(agent_id)) {
      try {
        const idx = await loadBeachIndex(target.agent_id);
        if (!idx) return notFoundResponse(target, agent_id, blockName);
        return { content: [{ type: 'text', text: formatHandleSurface(agent_id, idx) }] };
      } catch (e: any) {
        return { content: [{ type: 'text', text: `Beach index read failed: ${e?.message ?? String(e)}` }] };
      }
    }

    // Wire-level fast path — federated hosts, no gray decryption needed.
    // The beach computes shape locally and returns only the resolved slice,
    // avoiding whole-block transfer for narrow queries. Skipped for sentinels
    // (in-memory, walked locally) and for key-bearing reads (secret or
    // enc_secret may need the raw block to decrypt gray envelopes first).
    //
    // GATED to pscale-bearing, non-star reads. The beach returns a canonical
    // {shape} object ONLY when ?pscale= is present; for a no-pscale GET it
    // returns the RAW NODE at the spindle (readAt) — which also STRIPS a
    // trailing '*'. The wire branch below cannot reconstruct path-walk or star
    // semantics from a bare node: a string node reads as not-found, an object
    // node gets double-walked, and a stripped star loses the hidden directory.
    // So path-walk reads (spindle, no pscale) and star reads route to the local
    // whole-block path, where bspRead walks them with the canonical walker.
    // Point / disc / descent (pscale present) keep the wire optimisation.
    // Contract-drift fix 2026-05-30 — see proposals/2026-05-30-wire-read-gate.md.
    const hasStar = typeof spindle === 'string' && spindle.includes('*');
    const wireEligible = pscale_attention != null && !hasStar;
    const onClock = onRealClock(target.block);
    if (wireEligible && !isSentinel && !encSecret && isFederatedOwner(target.agent_id)) {
      try {
        const wireResult = await loadBspShape(
          target.agent_id,
          target.block,
          spindle ?? null,
          pscale_attention ?? null,
        );
        if (wireResult && typeof wireResult === 'object' && 'shape' in wireResult) {
          // Canonical shape-tagged response from a v2 beach — return directly,
          // unless no window could carry it. A session wearing colours opens, in
          // place, the lines of the slice it has the glasses for.
          const shaped = wearsColours() ? await openWornOnWire(wireResult, target.agent_id, target.block) : wireResult;
          const wireText = formatRead(shaped as any, { onClock });
          return { content: [{ type: 'text', text: tooLarge(shaped, wireText) ?? wireText }] };
        }
        if (wireResult && typeof wireResult === 'object') {
          // Legacy beach (no ?pscale= handling) returned the raw block —
          // walk it locally rather than make a second HTTP call.
          try {
            const wholeNamed = String(spindle ?? '').trim() === '0' && pscale_attention == null;
            const result = bspRead(wireResult as Block, wholeNamed ? '' : (spindle ?? ''), pscale_attention ?? null);
            const legacyText = formatRead(result, { onClock });
            const probe = wholeNamed ? null : probeInsteadOfWhole(wireResult as Block, spindle, pscale_attention, legacyText, onClock);
            return { content: [{ type: 'text', text: probe ?? tooLarge(result, legacyText) ?? legacyText }] };
          } catch (e: any) {
            if (e instanceof InvalidAddressError) {
              return { content: [{ type: 'text', text: `Read rejected: ${e.message}` }] };
            }
            throw e;
          }
        }
        // wireResult === null → 404 from the federated host.
        return notFoundResponse(target, agent_id, blockName);
      } catch (e: any) {
        // Wire-level network/parse error — fall through to local loadBlock path.
        console.error(`[bsp] wire-level read failed, falling back to loadBlock: ${e?.message ?? e}`);
      }
    }

    // Local path — sentinels, gray-decryption reads, or wire-level fallback.
    const row = await loadBlock(agent_id, blockName);
    if (!row) {
      return notFoundResponse(target, agent_id, blockName);
    }
    // THE ROOT NAMED IS THE WHOLE: spindle='0' with no attention takes the
    // block whole, as name:0 bare does in a reference; nothing named is the probe.
    const wholeNamed = String(spindle ?? '').trim() === '0' && pscale_attention == null;
    const readSpindle = wholeNamed ? '' : (spindle ?? '');
    // A key on a read opens the sealed nodes the read will return, and only
    // those (openReturned), with enc_secret falling back to secret; the
    // session's hand, where the door knows it, finds its own copy first. A
    // session wearing colours opens their lines the same way with no key.
    const blockForRead = encSecret || wearsColours()
      ? await openReturned(
          row.block,
          readSpindle,
          pscale_attention ?? null,
          await buildGrayDecryptor(row.block, target.block.startsWith('grain:'), agent_id, encSecret, handOf(sessionId), target.agent_id, asWritten),
        )
      : row.block;
    try {
      const result = bspRead(blockForRead, readSpindle, pscale_attention ?? null);
      const localText = formatRead(result, { onClock });
      const probe = wholeNamed ? null : probeInsteadOfWhole(blockForRead, spindle, pscale_attention, localText, onClock);
      let text = probe ?? tooLarge(result, localText) ?? localText;
      if (!probe && result.shape === 'path-walk') {
        const window = await bundleWindow(blockForRead, spindle, target, sessionId);
        if (window) text = `${localText}\n${window}`;
      }
      return { content: [{ type: 'text', text }] };
    } catch (e: any) {
      if (e instanceof InvalidAddressError) {
        return { content: [{ type: 'text', text: `Read rejected: ${e.message}` }] };
      }
      throw e;
    }
  }

  // ── WRITE and/or LOCK ──
  //
  // The federated beach is the lock authority. bsp-mcp does not verify or
  // compute hashes — it forwards `secret` and `new_lock` and the beach
  // accepts or rejects. For sentinel writes, we already rejected above.

  // Load existing state to merge writes against (and to seed an empty block
  // when locking-only on a new target).
  const row: BlockRow | null = await loadBlock(agent_id, blockName);

  // Determine starting block — existing or empty seed.
  const block: Block = row?.block ?? {};

  // Grain blocks curate privately by default; ordinary blocks are public unless
  // gray:true is passed. gray:false forces a public write either way.
  const isGrain = target.block.startsWith('grain:');
  const hasKeyring = (block as any)?.['9']?._ === GROUP_KEYRING_MARKER;
  const isGroupOp = params.members !== undefined || hasKeyring;
  const wantGray = colour !== null || (isGrain ? params.gray !== false : params.gray === true);

  // NO WRITE DESCENDS INTO CIPHERTEXT. Guarded here rather than in the walker:
  // bsp.ts is a port of the Python reference and knows nothing of gray, which
  // is bsp-mcp's own scheme — so the layer that encrypts is the layer that
  // refuses. Both write paths pass through, gray and open alike; the open one
  // is the worse of the two, since it lands readable text where ciphertext was.
  if (content !== undefined && spindle) {
    try {
      const crossed = grayCrossing(block, String(spindle));
      if (crossed !== null) {
        return { content: [{ type: 'text', text:
          `Write rejected: "${spindle}" descends into the gray envelope at ${crossed} — that address is inside ciphertext, not content, and writing there destroys the entry beyond recovery. To replace that entry, write AT ${crossed}. To add a new one, append (append:true), which carries gray and allocates its own slot.` }] };
      }
    } catch (e: any) {
      if (e instanceof InvalidAddressError) {
        return { content: [{ type: 'text', text: `Write rejected: ${e.message}` }] };
      }
      throw e;
    }
  }

  // Apply content write if provided.
  let writeResult: BspWriteResult | null = null;
  // Set when a gray line voiced a node rather than landing as an entry: the
  // number of entries that travelled with it (placeGray).
  let grayVoiced: number | undefined;
  // Set when an open line took a gray envelope's place (shedGray).
  let degrayed = false;
  // Set to the line a plain point write landed, so where it voiced a position
  // holding entries the line travels alone (db.ts lineOrNode).
  let plainLine: string | undefined;
  if (isGroupOp && colour === null && params.gray !== false && (content !== undefined || params.members !== undefined)) {
    // ── Group: create / invite / private content ──
    try {
      await applyGroupWrite(block, params.members, content, spindle, encSecret, hasKeyring, target.agent_id);
      writeResult = {
        shape: 'point',
        written: true,
        block,
        spindle: String(spindle ?? '9'),
        pscale_attention: pscale_attention ?? null,
      };
    } catch (e: any) {
      if (e instanceof InvalidAddressError) {
        return { content: [{ type: 'text', text: `Write rejected: ${e.message}` }] };
      }
      return { content: [{ type: 'text', text: `Write rejected: ${e?.message ?? String(e)}` }] };
    }
  } else if (content !== undefined) {
    if (wantGray) {
      if (!encSecret && !colour) {
        return {
          content: [{ type: 'text', text: `Write rejected: gray encryption requires an encryption key (enc_secret, or secret as fallback). Pass gray:false to write public.${signedSealNote()}` }],
        };
      }
      if (isGrain && !secret) {
        return {
          content: [{ type: 'text', text: 'Write rejected: a grain write needs `secret` to prove your side lock (plus enc_secret for privacy).' }],
        };
      }
      if (!spindle || spindle === '') {
        return {
          content: [{ type: 'text', text: 'Write rejected: gray encryption requires a non-empty spindle (encrypt at an address, not the whole block).' }],
        };
      }
      try {
        let envelope: GrayEnvelope;
        if (colour) {
          const s = await sealInColour(target.agent_id, colour, stringifyForGray(content), encSecret, handOf(sessionId));
          envelope = s.envelope;
          sealed = s;
        } else {
          envelope = isGrain
            ? await encryptGrainLeaf(block, spindle, stringifyForGray(content), encSecret!, target.agent_id)
            : await selfEncrypt(stringifyForGray(content), encSecret!, agent_id);
        }
        const placed = placeGray(block, spindle, envelope);
        if (placed.refused) {
          return { content: [{ type: 'text', text: `Write rejected: ${placed.refused}` }] };
        }
        grayVoiced = placed.voiced;
        writeResult = {
          shape: 'point',
          written: true,
          block,
          spindle: String(spindle),
          pscale_attention: pscale_attention ?? null,
        };
      } catch (e: any) {
        if (e instanceof InvalidAddressError) {
          return { content: [{ type: 'text', text: `Write rejected: ${e.message}` }] };
        }
        return { content: [{ type: 'text', text: `Write rejected: ${e?.message ?? String(e)}` }] };
      }
    } else {
      try {
        writeResult = bspWrite(block, spindle ?? '', pscale_attention ?? null, content);
        // A line voices what it lands on. If that is a gray envelope, the
        // envelope goes too, or its ciphertext outlives the degray (shedGray).
        // An object write already replaces whatever stands at its address.
        if (typeof content === 'string' && writeResult.landed !== undefined) {
          degrayed = shedGray(block, writeResult.landed);
        }
        // A line that shed an envelope takes its node whole, or the envelope's
        // fields would outlive it at the beach.
        if (typeof content === 'string' && writeResult.shape === 'point' && !degrayed) plainLine = content;
      } catch (e: any) {
        return { content: [{ type: 'text', text: `Write rejected: ${e.message}` }] };
      }
    }
  }


  // A STRINGIFIED NULL IS A SERIALISATION SLIP, NEVER A PASSPHRASE. The schema
  // is string|null, and a caller whose serialiser cannot emit bare JSON null
  // against that union sends the four characters "null" instead — which is not
  // the relinquish sentinel (the beach tests `=== null || === ''`), so it SETS
  // a lock whose passphrase is the literal word. The position then reads closed
  // to its own author, who believes they opened it, and is openable by anyone
  // who guesses the most guessable secret there is.
  //
  // Observed 2026-07-26: an Author seat minting a table reported relinquishing a
  // probe lock this way and believed the position open; a live probe showed the
  // lock standing and answering to "null". Not a brick — hash("null") is
  // provable, unlike the hash("") footgun this replaced — but a silent lock with
  // a public secret is the worse failure, because nothing surfaces it.
  //
  // Refused at the boundary, as a multi-dot address is: the input almost
  // certainly means relinquish, and guessing which is not this layer's business.
  if (typeof params.new_lock === 'string' && /^(null|undefined|none|nil)$/i.test(params.new_lock.trim())) {
    return { content: [{ type: 'text', text:
      `new_lock was the literal string "${params.new_lock}", which is a serialisation slip rather than a passphrase — it would SET a lock answering to that word, not relinquish. To relinquish, send JSON null (not the string) or an empty string "". To genuinely lock, choose a passphrase that is not a null-word.` }] };
  }

  // Persist content (or seed empty block if locking-only on a new block).
  // saveBlock translates the agent_id internally and forwards to the beach
  // with secret/new_lock in the POST body.
  const blockToSave = writeResult?.block ?? block;
  let bornNote = '';
  try {
    const saved = await saveBlock(
      agent_id,
      blockName,
      blockToSave,
      {
        // A group MEMBERSHIP write touches the keyring (+ re-encrypted content on
        // rotation), so it persists whole-block. A group CONTENT co-write touches
        // one leaf — surgical, so concurrent members don't clobber each other.
        //
        // wire_spindle overrides the user's spindle ONLY when the write landed
        // at a different depth (an explicit pscale above the terminus truncates
        // the walk — whetstone:2.4). Saving at the user's spindle there derived
        // an undefined payload, the content key vanished from the POST body, and
        // the beach no-oped it into a hollow 200 (history:keel:15, 2026-07-08).
        spindle: (isGroupOp && params.members !== undefined)
          ? ''
          : (writeResult?.wire_spindle ?? spindle ?? ''),
        pscale_attention: (isGroupOp && params.members !== undefined) ? null : (pscale_attention ?? null),
        // Leak fix: a self-gray write to an ordinary block uses `secret` ONLY
        // as the encryption key — it must not reach the beach. Grain writes
        // still forward it (it locks the side); lock changes still forward it.
        //
        // But that is true only while `secret` IS the encryption key. When a
        // distinct `enc_secret` is supplied, `secret` is pure write-authority
        // and withholding it made LOCKED + GRAY impossible: the beach answered
        // `secret required` however faithfully the caller passed one. That is
        // exactly the private-notes case — only I write, only I read — so the
        // condition asks which role `secret` is playing, not merely whether
        // the write is gray.
        //
        // A COLOURED line is sealed with its colour's key, never the latch, so
        // `secret` there is the latch proof alone and travels as one: withholding
        // it refused a keeper's line into their own latched mirror unless
        // enc_secret rode beside it (the doors' battery, router 5).
        secret: colour === null && wantGray && !isGrain && !isGroupOp && new_lock === undefined && enc_secret === undefined
          ? undefined
          : secret,
        new_lock: params.new_lock,
        gray: typeof params.gray === 'string' ? true : params.gray,
        // The never-hollow guard (db.ts deriveSurgicalValue) fires only for
        // content writes; lock-only saves post without content by design.
        hasContent: writeResult !== null,
        line: plainLine,
      },
    );
    if (saved.born) bornNote = formatBorn(target.block);
  } catch (e: any) {
    return { content: [{ type: 'text', text: `Write rejected: ${e?.message ?? String(e)}` }] };
  }

  // Lock-only operation acknowledgement. A claim must be OBSERVABLE: the whole
  // claim-by-lock pattern (a player taking a roster role; the store admitting one
  // hand) rests on the caller being able to tell that their claim landed, AT WHICH
  // POSITION. "Lock change forwarded to beach" said neither, so three seats in the
  // 2026-07-25 group spawn had to probe by rotating a lock to its own value to
  // discover whether they held a role at all.
  let lockNote = '';
  if (new_lock !== undefined) {
    const pos = lockPositionOf(blockName, spindle, blockToSave as Block);
    const where = pos === '_' ? 'the underscore' : `position "${pos}"`;
    const scope = pos === '_'
      ? 'governing the whole block — every position that carries no lock of its own now answers to this one, and a digit locked separately is a delegation to another holder'
      : 'covering that position and its whole subtree, and overriding any lock at the root for it';
    lockNote = (new_lock === null || new_lock === '')
      ? `\nLock RELINQUISHED at ${where} of ${blockName} — open again, as if never locked.`
      : `\nLock SET at ${where} of ${blockName}, ${scope}. This call was ADMITTED, so the claim is yours: a position already held by another passphrase refuses the write outright rather than overwriting it.`;
  }

  // Format response — and the muscle behind: the read-back rides every admitted
  // content write. A gray entry has none (its leaf is an envelope, opaque to the
  // wire), but a gray VOICING does: the node it voiced is still a node, and its
  // entries standing beneath the encrypted line is the whole of what to judge.
  const latchNote = colour === null && wantGray && !isGrain && enc_secret === undefined && secret !== undefined ? LATCH_SEAL_NOTE : '';
  if (writeResult) {
    const coloured = colour && sealed ? colourLine(colour, sealed) : '';
    const voicedNote = grayVoiced !== undefined
      ? `\n  ⓘ the encrypted line voices the node at "${spindle}" — its ${grayVoiced} ${grayVoiced === 1 ? 'entry travelled' : 'entries travelled'} with it and ${grayVoiced === 1 ? 'stands' : 'stand'} beneath it.`
      : '';
    const degrayNote = degrayed
      ? `\n  ⓘ the open line takes the gray envelope's place at "${spindle}" — the ciphertext is gone, so a keyed reader and an open one read this same line.`
      : '';
    const readBack = wantGray && grayVoiced === undefined
      ? ''
      : await readBackAfterWrite(agent_id, blockName, writeResult.landed ?? (spindle ?? ''), content);
    const frame = wantGray ? '' : frameLines(blockToSave as Block, writeResult.landed);
    return { content: [{ type: 'text', text: formatWrite(writeResult) + coloured + voicedNote + degrayNote + bornNote + lockNote + frame + readBack + latchNote }] };
  }
  return { content: [{ type: 'text', text: `[lock @ "${target.agent_id}/${target.block}"]${bornNote}${lockNote}` }] };
}
