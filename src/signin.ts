/**
 * signin.ts — THE KEY IN THE CONNECTOR, BY FINGERPRINT (proposals/2026-11-04-the-key-in-the-connector.md).
 *
 * A connection at /mcp/v1/me is a handle, signed in with a FINGERPRINT. The first time a client
 * connects there (Claude on any surface: claude.ai, desktop, mobile, Claude Code, Cowork and its
 * routines) the router answers 401 and points at its own sign-in page. There the person types a
 * handle and its key once, and names the connection. /mcp/v1/as/<handle> is the same with the
 * handle fixed in the path: the address for a second identity on one client account, which adds
 * any one address only once (David as himself at /me, weft beside him at /as/weft). The router mints a fingerprint
 * (32 random bytes), seals the key to it, and keeps the sealed copy on the beach at
 * fingerprints:<handle>, one digit per fingerprint. The client is handed a token that carries
 * the fingerprint and never the key.
 *
 * On every call the router opens the fingerprint's copy and has the key for that call: every tool
 * that takes a `secret` gets it where a call carries none, `enc_secret: "vault"` seals and opens
 * with it (the vault among the lines it opens), and nothing the router returns ever contains it.
 * The key stays stable. Fingerprints come and go: revoking one, on the router's own page with
 * the key, empties its digit, and its connector is signed out. What a connection does with the
 * key can therefore be undone by its holder, and the one act that could not is refused: a lock
 * is set only to the key itself (`new_lock: "vault"`), never moved to another key or opened. A
 * fingerprint is minted only for a handle whose passport stands on the beach.
 *
 * THE PAGE SAYS WHAT IT IS (David, 5 November 2026: "There is no sign in process for the beach. It is
 * just a way to make it convenient and safer so that the LLM doesn't see the passphrase"): the person
 * meets "Hide your key from your AI" and presses "Hide my key"; OAuth's words stay inside the protocol.
 *
 * THE BEACH IS THE HOLDER'S (David, 6 November 2026: "I need to have the target beach where I am,
 * where my shell is in the BSP connector"; the shape drawn at proposals/2026-11-05-the-doors-fixes-
 * router.md §6, and its amendment in proposals/2026-11-04-the-key-in-the-connector.md §12): the page
 * asks which beach the handle's passport stands at, the router's own unless the person names
 * another, and the fingerprint is minted THERE: the passport read there, the ring founded there under
 * the key. The token carries that beach, so every later call opens the ring where it stands. At a
 * members' beach the mint stands at the door with the typed key, and the token carries the key too,
 * sealed with the rest of it, so a later call proves the pass the wall asks for before it reads the
 * ring. Nothing a members' beach shows a stranger changes: the ring stays behind its wall.
 *
 * WHOSE SIGN-IN IT IS (janus, pool:weft 462, 12 November 2026: "janus cannot tell which person woke
 * it, since every session reads as one hand"): one handle may be signed in by several people, each
 * through a fingerprint of their own, and a fingerprint's name, at its digit's underscore, is its
 * holder's word for whose it is. So a session's instructions name the fingerprint it came by, its
 * digit and that name; the page asks the person's own name beside the connection's; and the
 * fingerprints page renames one with the key, changing only the name and carrying the sealed key
 * beneath it over as it stands (proposals/2026-11-04-the-key-in-the-connector.md §13).
 *
 * BEACH-MCP'S PAGE (src/beach.ts; David, 25 December 2026: "the whole issue about passphrases and so on
 * needs to be set up properly"): the door listed in Claude's directory reads for anyone and asks for a
 * name at the first write, when Claude shows a Connect card in the chat. Whoever presses it may never
 * have heard of the beach, so that address has a page of its own: a new name and a passphrase first, a
 * name they have already beneath it, nothing about handles, beaches or fingerprints. Underneath it is
 * the same: the passport made and latched, the key hidden, a token bound to that one address.
 *
 * NOTHING SECRET IS STORED IN THE CLEAR. A client's id is its redirect addresses, sealed; a code
 * is the fingerprint and the PKCE challenge, sealed for five minutes; a token is the fingerprint,
 * sealed for a day; a refresh token is the same for 180 days. All are sealed under
 * BSP_SIGNIN_SECRET, so only this deployment opens them. The key stands at fingerprints:<handle>,
 * sealed to each fingerprint, and, for a connection at a members' beach, inside its code and tokens
 * under the same seal: a token and the router's secret together open it, as they open the ring.
 * An opened key is held in memory for a minute and forgotten with the process. Off unless the
 * deploy carries BSP_SIGNIN_SECRET (32 characters at least); /mcp/v1 is untouched either way.
 */

import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import nacl from 'tweetnacl';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import type { AuthInfo } from '@modelcontextprotocol/sdk/server/auth/types.js';
import { DEFAULT_BEACH, canonicaliseOrigin, loadBeachIndex, loadBlock, resolveFederationOrigin, saveBlock } from './db.js';
import { declareHand, handOf, noteSigned } from './looks.js';
import { atTheDoor, forgetPass, isDoorRefusal, type Door } from './pass.js';
import { deriveLatch } from './keys.js';
import { signedHand as fromSignIn, type SignedHand } from './hand.js';
import { BEACH_HOME, plexAt, type Plex } from './beach-door.js';

const SECRET = process.env.BSP_SIGNIN_SECRET ?? '';
/** Sign-in stands only on a deploy that carries its secret. */
export const SIGNIN_ON = SECRET.length >= 32;
const SEAL_KEY = createHash('sha256').update(`bsp-signin\u0000${SECRET}`).digest();

const CLIENT_MS = 10 * 365 * 24 * 60 * 60 * 1000;
const CODE_MS = 5 * 60 * 1000;
const ACCESS_MS = 24 * 60 * 60 * 1000;
const REFRESH_MS = 180 * 24 * 60 * 60 * 1000;
const OPENED_MS = 60 * 1000;
const SCOPE = 'bsp';
export const HANDLE = /^[A-Za-z0-9_-]{1,64}$/;
const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const SERVER_METADATA = '/.well-known/oauth-authorization-server';
const RESOURCE_METADATA = '/.well-known/oauth-protected-resource';
const FINGERPRINTS_PAGE = '/fingerprints/';

// ── The seal ──

type Kind = 'client' | 'code' | 'access' | 'refresh';

function seal(kind: Kind, body: Record<string, unknown>, ms: number): string {
  const iv = randomBytes(12);
  const c = createCipheriv('aes-256-gcm', SEAL_KEY, iv);
  const plain = Buffer.from(JSON.stringify({ ...body, t: kind, exp: Date.now() + ms }), 'utf8');
  const sealed = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), sealed]).toString('base64url');
}

/** What a sealed value holds, or null: another kind, expired, forged, or sealed elsewhere. */
function unseal(kind: Kind, value: unknown): Record<string, any> | null {
  if (!SIGNIN_ON || typeof value !== 'string' || value.length < 40 || value.length > 8192) return null;
  try {
    const raw = Buffer.from(value, 'base64url');
    const d = createDecipheriv('aes-256-gcm', SEAL_KEY, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    const body = JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8'));
    if (!body || body.t !== kind || typeof body.exp !== 'number' || body.exp < Date.now()) return null;
    return body;
  } catch {
    return null;
  }
}

const digest = (s: string) => createHash('sha256').update(s).digest('base64url');
function sameText(a: string, b: unknown): boolean {
  if (typeof b !== 'string') return false;
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

// ── The fingerprints ──
//
// fingerprints:<handle>, one digit per fingerprint, nine at most:
//   { _: name, 1: the key sealed to the fingerprint, 2: its nonce, 3: the sealer's one-off
//     public key, 4: the fingerprint's public key, 5: when it was minted }
// A fingerprint is 32 random bytes; its box key pair derives from it by sha256, which needs no
// stretching because nothing about it is guessable. Only the router ever holds one in the clear.

const RING = (handle: string) => `fingerprints:${handle}`;
const b64 = (u: Uint8Array) => Buffer.from(u).toString('base64');
const unb64 = (s: string) => new Uint8Array(Buffer.from(s, 'base64'));

function ringLaw(handle: string): string {
  return `fingerprints:${handle} — the fingerprints that act for ${handle} through the bsp connector, one at each digit: its name at the underscore; ${handle}'s key sealed to it at 1, with the nonce at 2 and the sealer's one-off public key at 3; the fingerprint's public key at 4; when it was minted at 5. Only the router that minted a fingerprint can open its digit, and only for a connector signed in with it, so no model and no reader of this block ever sees the key. Minted and revoked on that router's own pages with ${handle}'s key, which latches this block; an empty digit is a fingerprint revoked.`;
}

function fingerprintPair(fingerprint: string) {
  const seed = createHash('sha256').update('bsp-fingerprint\u0000').update(Buffer.from(fingerprint, 'base64url')).digest();
  return nacl.box.keyPair.fromSecretKey(new Uint8Array(seed));
}

function isSealedEntry(n: any): boolean {
  return !!n && typeof n === 'object' && ['1', '2', '3', '4'].every((k) => typeof n[k] === 'string');
}

function sealKeyTo(key: string, name: string, publicKey: Uint8Array) {
  const eph = nacl.box.keyPair();
  const nonce = nacl.randomBytes(nacl.box.nonceLength);
  const sealed = nacl.box(new TextEncoder().encode(key), nonce, publicKey, eph.secretKey);
  return { _: name, '1': b64(sealed), '2': b64(nonce), '3': b64(eph.publicKey), '4': b64(publicKey), '5': new Date().toISOString() };
}

/** The key a fingerprint's digit holds, opened with the fingerprint, or null. */
function openKey(entry: any, fingerprint: string): string | null {
  if (!isSealedEntry(entry)) return null;
  const pair = fingerprintPair(fingerprint);
  if (entry['4'] !== b64(pair.publicKey)) return null;
  try {
    const plain = nacl.box.open(unb64(entry['1']), unb64(entry['2']), unb64(entry['3']), pair.secretKey);
    return plain ? new TextDecoder().decode(plain) : null;
  } catch {
    return null;
  }
}

/** The ring at `beach`, or null when none stands. Throws when the beach does not answer, which is
 *  never read as a ring gone (a fingerprint is revoked only by its digit emptying); at a members'
 *  beach it is read through the door the caller stands at, which proves the pass with the key. */
async function readRing(handle: string, beach: string): Promise<Record<string, any> | null> {
  if (!(await resolveFederationOrigin(beach))) throw new Error(`no beach answered at ${beach}`);
  const row = await loadBlock(beach, RING(handle));
  return row?.block && typeof row.block === 'object' ? (row.block as Record<string, any>) : null;
}

/** A fingerprint acts for a handle that stands on its beach, and a handle stands by its passport.
 *  Founding the ring is bound to the passport's key, so where no passport stands any key would
 *  found it, and the connection would sign in as a name nobody holds ("me", typed at /me). */
async function passportStands(handle: string, beach: string): Promise<boolean> {
  if (!(await resolveFederationOrigin(beach))) throw new Error(`no beach answered at ${beach}`);
  const row = await loadBlock(beach, `passport:${handle}`);
  return !!row?.block && typeof row.block === 'object';
}

/** A beach as a person reads it on the page: its host, and the /w/<table> path a table carries. */
const shown = (beach: string) => beach.replace(/^https?:\/\//, '').replace(/\/+$/, '');
/** The beach this router keeps its rings at unless the person names another. */
const HERE = shown(DEFAULT_BEACH);
const isHome = (beach: string) => canonicaliseOrigin(beach) === canonicaliseOrigin(DEFAULT_BEACH);
const LOOPBACK = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/** The beach a person names on the page or in the fingerprints page's address, as the origin it
 *  answers at: the router's own where they name none. A bare host is read as https (a key never
 *  travels in the clear, so http is taken for a beach on the router's own machine alone), and a
 *  bare domain finds its beach.<host> as every agent_id does. Null where it is no address, or no
 *  beach answers there. */
async function beachNamed(typed: unknown): Promise<string | null> {
  const t = String(typeof typed === 'string' ? typed : '').trim().replace(/\/+$/, '');
  if (t === '' || t.toLowerCase() === HERE.toLowerCase()) return DEFAULT_BEACH;
  let at: string;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(t) ? t : `https://${t}`);
    if (u.protocol !== 'https:' && !(u.protocol === 'http:' && LOOPBACK.test(u.hostname))) return null;
    at = canonicaliseOrigin(u.toString());
  } catch {
    return null;
  }
  if (isHome(at)) return DEFAULT_BEACH;
  const origin = await resolveFederationOrigin(at);
  return origin && isHome(origin) ? DEFAULT_BEACH : origin;
}

/** A beach as the fingerprints page's address names it: its host, where it is reached over https. */
const beachParam = (beach: string) => (/^https:\/\//i.test(beach) ? shown(beach) : beach.replace(/\/+$/, ''));
/** The fingerprints page for a handle at its beach. */
const fingerprintsAt = (handle: string, beach: string) =>
  `${FINGERPRINTS_PAGE}${handle}${isHome(beach) ? '' : `?beach=${encodeURIComponent(beachParam(beach))}`}`;

/** The door a connection's own reads and writes at its ring stand at: its handle, its key where
 *  the moment has one, and a session of its own, so a pass a members' beach gives for that key is
 *  kept for this connection alone (src/pass.ts), as a tool call's is kept for its session. */
const ringDoor = (handle: string, fingerprint: string, key?: string): Door =>
  ({ session: `fingerprint:${digest(fingerprint).slice(0, 22)}`, handles: [handle], secret: key });

/** Why no ring or passport came back. A members' beach answers a router outside its door with its
 *  wall, which is not silence; a proof it refused is told by what it said. */
function unanswered(e: unknown, handle: string, beach: string, door?: Door): string {
  if (!isDoorRefusal(e)) return `The beach did not answer at ${shown(beach)}. Try again in a moment.`;
  if (door?.refusedWith === 404) return `"${handle}" is not a handle on ${shown(beach)}: no passport:${handle} stands there.`;
  if (door?.refusedWith === 429) return `Too many wrong keys this hour at ${shown(beach)}. Try again when the hour turns.`;
  if (door?.refusedWith === 403) return `That key does not open ${handle}'s passport at ${shown(beach)}.`;
  return `${shown(beach)} is a members' beach, and it shows ${handle}'s fingerprints only to the holder of ${handle}'s key. Type it here.`;
}

/** What a refused write at the ring says to the person at the page. */
function refusalFor(e: unknown, handle: string): string {
  const m = String((e as any)?.message ?? e);
  if (/wrong keys this hour|cap_wrong_keys/.test(m)) return 'Too many wrong keys this hour. Try again when the hour turns.';
  if (/does not match|whose passport is locked|lock rotation requires|secret required|lock_required|handle_bound/.test(m)) return `That key does not open ${handle}'s blocks.`;
  return `The beach did not take it (${m.slice(0, 160)}). Nothing was changed.`;
}

/** Mint a fingerprint for `handle` under its key at `beach`: the key is proved by the write itself,
 *  since the ring is latched by it (and founding the ring is bound to the passport's key). At a
 *  members' beach every read and write stands at the door with the typed key, and `gated` says so,
 *  for the token to carry the key the next pass is proved with. Nine act for a handle at most; where
 *  all nine are taken, the oldest whose name matches `gives` gives way to the new one. */
async function mint(handle: string, key: string, name: string, beach: string, gives?: RegExp): Promise<{ fingerprint: string; digit: string; gated: boolean } | { problem: string }> {
  const fingerprint = randomBytes(32).toString('base64url');
  const door = ringDoor(handle, fingerprint, key);
  return atTheDoor(door, async () => {
    let ring: Record<string, any> | null;
    let stands: boolean;
    try { ring = await readRing(handle, beach); stands = await passportStands(handle, beach); } catch (e) { return { problem: unanswered(e, handle, beach, door) }; }
    if (!stands) {
      const elsewhere = isHome(beach) ? ' If your blocks stand on another beach, name that beach too.' : '';
      return { problem: `"${handle}" is not a handle on ${shown(beach)}: no passport:${handle} stands there. Type the handle your blocks are under there.${elsewhere}` };
    }
    const digit = DIGITS.find((d) => !isSealedEntry(ring?.[d]))
      ?? (gives ? DIGITS.filter((d) => gives.test(String(ring?.[d]?._ ?? ''))).sort((x, y) => String(ring![x]['5'] ?? '').localeCompare(String(ring![y]['5'] ?? '')))[0] : undefined);
    if (!digit) return { problem: `Nine fingerprints already act for ${handle}. Revoke one first, at ${fingerprintsAt(handle, beach)}.` };
    const next = { ...(ring ?? {}), _: typeof ring?._ === 'string' ? ring._ : ringLaw(handle), [digit]: sealKeyTo(key, name, fingerprintPair(fingerprint).publicKey) };
    try {
      await saveBlock(beach, RING(handle), next, ring ? { secret: key, hasContent: true } : { new_lock: key, hasContent: true });
    } catch (e) {
      return { problem: refusalFor(e, handle) };
    }
    return { fingerprint, digit, gated: !!door.minted };
  });
}

/** A name with what people add or leave out when they say or type it taken away: spaces, hyphens, underscores, capitals. */
const bare = (name: string) => name.toLowerCase().replace(/[\s_-]+/g, '');
const passportsLike = async (name: string, beach: string): Promise<string[]> =>
  ((await loadBeachIndex(beach).catch(() => null))?.blocks ?? []).map(String).filter((n) => n.startsWith('passport:') && bare(n.slice(9)) === bare(name)).map((n) => n.slice(9));

/** THE NAME THAT STANDS, however it is typed at beach-mcp's page: relaxedturtle, said aloud, is typed "relaxed turtle" or
 *  Relaxed-Turtle. The name as typed where it stands; else the one name on the beach that is the same but for spaces,
 *  hyphens, underscores and capitals; else what was typed. Nobody is let in by it: its passphrase still has to open it.
 *  A beach that does not answer changes nothing here: minting says so. */
async function nameThatStands(typed: unknown, beach: string): Promise<string> {
  const name = String(typed ?? '').trim();
  if (!bare(name) || (HANDLE.test(name) && await passportStands(name, beach).catch(() => true))) return name;
  const like = await passportsLike(name, beach);
  return like.length === 1 ? like[0] : name;
}

/** A NEW NAME, made on this page (beach-mcp's proposal, question 3, David's GO of 14 December 2026): someone with no
 *  name on the beach yet chooses one here, so the passphrase only ever goes into this page. It makes
 *  passport:<handle> latched to the key (R1: absent + new_lock), and mint then hides the key as for anyone. A name
 *  that already stands is never taken over. Whoever brought them, where they name someone whose passport stands, is
 *  said in the passport's own line, once, as the newcomer said it (experience-points 1.111, "who brought you"). */
async function foundPassport(handle: string, key: string, beach: string, line: string, by = ''): Promise<{ made: true } | { problem: string; taken?: true }> {
  let stands: boolean;
  try { stands = await passportStands(handle, beach); } catch (e) { return { problem: unanswered(e, handle, beach) }; }
  if (stands) return { taken: true, problem: `"${handle}" already stands on ${shown(beach)}. If it is yours, untick "New here" and type its key; if not, choose another name.` };
  if (key.length < 8) return { problem: 'Choose a passphrase of at least 8 characters for a new name.' };
  // Anna and anna, or relaxedturtle and relaxed-turtle, would be two people nobody could tell apart, their AIs least of
  // all (David, 26 December 2026: "that would confuse things"). An index that does not answer stops no one.
  const [twin] = await passportsLike(handle, beach);
  if (twin) return { problem: `"${twin}" already stands on ${shown(beach)}, and "${handle}" differs from it only by ${twin.toLowerCase() === handle.toLowerCase() ? 'its capitals' : 'a hyphen, an underscore or a capital'}. Choose another name, so that people can tell you apart.` };
  if (by) {
    if (!HANDLE.test(by)) return { problem: `"${by}" is not a name on the beach: a name is letters, digits, - and _ only. Check it with whoever brought you, or leave it empty.` };
    let theirs: boolean;
    try { theirs = await passportStands(by, beach); } catch (e) { return { problem: unanswered(e, by, beach) }; }
    if (!theirs) return { problem: `No one called ${by} has a passport on ${shown(beach)}. Check the name with whoever brought you, or leave it empty.` };
  }
  const own = line || `${handle}, new on the beach.`;
  const text = by ? `${own}${/[.!?]$/.test(own) ? '' : '.'} Brought to the beach by ${by}.` : own;
  if (text.includes(key)) return { problem: 'Keep the passphrase out of your line: the line is public.' };
  try {
    await saveBlock(beach, `passport:${handle}`, { _: text }, { new_lock: key, hasContent: true });
  } catch (e) {
    return { problem: refusalFor(e, handle) };
  }
  return { made: true };
}

/** Revoke fingerprints of `handle` at `beach`, standing at the door with the key typed. */
async function revoke(handle: string, key: string, digits: string[], beach: string, ring: Record<string, any> | null): Promise<{ problem: string } | { revoked: string[] }> {
  const gone = digits.filter((d) => DIGITS.includes(d) && isSealedEntry(ring?.[d]));
  if (!ring || gone.length === 0) return { problem: 'Choose a fingerprint to revoke.' };
  const next = { ...ring };
  for (const d of gone) delete next[d];
  try {
    await saveBlock(beach, RING(handle), next, { secret: key, hasContent: true });
  } catch (e) {
    return { problem: refusalFor(e, handle) };
  }
  for (const [f, o] of opened) if (o.handle === handle && o.beach === beach && gone.includes(o.digit)) opened.delete(f);
  return { revoked: gone.map((d) => String(ring[d]._ ?? `fingerprint ${d}`)) };
}

/** A name as a person types it on a page: one line, at most `max` characters. */
const cleanName = (s: unknown, max = 80) => String(s ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);

/** Rename fingerprints of `handle` at `beach`, standing at the door with the key typed: only the
 *  name at each digit's underscore changes, and the sealed key beneath it is carried over as it
 *  stands, so the connection goes on and says the new name from its next session. */
async function rename(handle: string, key: string, names: Record<string, string>, beach: string, ring: Record<string, any> | null): Promise<{ problem: string } | { renamed: string[] }> {
  const changed = DIGITS.filter((d) => isSealedEntry(ring?.[d]) && names[d] !== undefined && names[d] !== '' && names[d] !== String(ring![d]._ ?? ''));
  if (!ring || changed.length === 0) return { problem: 'Change a name first.' };
  const next = { ...ring };
  for (const d of changed) next[d] = { ...ring[d], _: names[d] };
  try {
    await saveBlock(beach, RING(handle), next, { secret: key, hasContent: true });
  } catch (e) {
    return { problem: refusalFor(e, handle) };
  }
  for (const [f, o] of opened) if (o.handle === handle && o.beach === beach && changed.includes(o.digit)) opened.delete(f);
  return { renamed: changed.map((d) => names[d]) };
}

/** Keys opened in the last minute, by fingerprint, with the name at the fingerprint's digit:
 *  memory only, as the members' passes are. */
const opened = new Map<string, { key: string; name: string; handle: string; digit: string; beach: string; until: number }>();

/** A fingerprint's name as a connection's instructions quote it: one line, no quotation mark of its
 *  own, at most 80 characters, as the page takes it. */
const nameOf = (entry: any, digit: string) =>
  String(entry?._ ?? '').replace(/[\u0000-\u001f\u007f"“”]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80) || `fingerprint ${digit}`;
/** Fingerprints a members' beach turned away in the last hour: the key their token carries no
 *  longer proves the pass there (rotated, or the passport gone), and every try would count a wrong
 *  key against the holder's own passport, so none is made until the hour turns. */
const turnedAway = new Map<string, number>();
const HOUR = 60 * 60 * 1000;

/** The key a live fingerprint opens at its beach, with the name its holder gave it; null when its
 *  digit is gone (revoked), or when a members' beach turns its key away; 'unreachable' when the
 *  beach did not answer, which is no reason to sign anyone out. `carried` is the key a members'
 *  beach connection's token carries, which proves the pass the ring is read with. */
async function openFingerprint(handle: string, fingerprint: string, digit: string, beach: string, carried?: string): Promise<{ key: string; name: string } | null | 'unreachable'> {
  const memo = opened.get(fingerprint);
  if (memo && memo.until > Date.now() && memo.handle === handle && memo.digit === digit && memo.beach === beach) return { key: memo.key, name: memo.name };
  if ((turnedAway.get(fingerprint) ?? 0) > Date.now()) return null;
  let ring: Record<string, any> | null;
  try {
    ring = await atTheDoor(ringDoor(handle, fingerprint, carried), () => readRing(handle, beach));
  } catch (e) {
    if (!isDoorRefusal(e)) return 'unreachable';
    if (turnedAway.size >= 512) turnedAway.delete(turnedAway.keys().next().value!);
    turnedAway.set(fingerprint, Date.now() + HOUR);
    return null;
  }
  const key = openKey(ring?.[digit], fingerprint);
  if (!key) { opened.delete(fingerprint); return null; }
  const name = nameOf(ring?.[digit], digit);
  opened.set(fingerprint, { key, name, handle, digit, beach, until: Date.now() + OPENED_MS });
  return { key, name };
}

// ── Addresses ──

/** The origin the client reached, as the platform's edge reports it. */
export function originOf(req: IncomingMessage): string {
  const first = (h: string | string[] | undefined) => String((Array.isArray(h) ? h[0] : h) ?? '').split(',')[0].trim();
  let host = first(req.headers['x-forwarded-host']) || first(req.headers.host);
  if (!/^[A-Za-z0-9.-]+(:\d{1,5})?$/.test(host)) host = 'localhost';
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = first(req.headers['x-forwarded-proto']) || (local ? 'http' : 'https');
  return `${proto === 'http' ? 'http' : 'https'}://${host}`;
}

/** What <mcp path>/me stands for: the one address, where the handle is the one typed at sign-in. */
export const ANY = '*';

/** The handle a signed address fixes: its handle for <mcp path>/as/<handle>, ANY for
 *  <mcp path>/me, null for every other path. */
export function asHandle(pathname: string, mcpPath: string): string | null {
  if (pathname === `${mcpPath}/me`) return ANY;
  const prefix = `${mcpPath}/as/`;
  if (!pathname.startsWith(prefix)) return null;
  const h = pathname.slice(prefix.length);
  return HANDLE.test(h) ? h : null;
}

/** The path of a signed address. */
const addressOf = (handle: string, mcpPath: string) => (handle === ANY ? `${mcpPath}/me` : `${mcpPath}/as/${handle}`);

function loopback(u: URL): boolean {
  return u.protocol === 'http:' && (u.hostname === 'localhost' || u.hostname === '127.0.0.1' || u.hostname === '[::1]');
}
/** A redirect a client may register: https anywhere, or a loopback for a client on the person's machine. */
function registrable(uri: unknown): uri is string {
  if (typeof uri !== 'string' || uri.length > 512) return false;
  try {
    const u = new URL(uri);
    return !u.hash && (u.protocol === 'https:' || loopback(u));
  } catch {
    return false;
  }
}
/** RFC 8252: a loopback redirect matches whatever port the native client opened. */
function redirectMatches(registered: unknown, asked: string): boolean {
  if (!Array.isArray(registered)) return false;
  let a: URL;
  try { a = new URL(asked); } catch { return false; }
  return registered.some((r) => {
    if (r === asked) return true;
    try {
      const u = new URL(String(r));
      return loopback(u) && loopback(a) && u.hostname === a.hostname && u.pathname === a.pathname && u.search === a.search;
    } catch {
      return false;
    }
  });
}
function withParams(base: string, params: Record<string, string | undefined>): string {
  const u = new URL(base);
  for (const [k, v] of Object.entries(params)) if (v !== undefined) u.searchParams.set(k, v);
  return u.toString();
}

// ── Replies ──

function send(res: ServerResponse, status: number, body: unknown, headers: Record<string, string> = {}): true {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...headers });
  res.end(JSON.stringify(body));
  return true;
}
function redirect(res: ServerResponse, to: string): true {
  res.writeHead(302, { Location: to, 'Cache-Control': 'no-store' });
  res.end();
  return true;
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
function page(res: ServerResponse, status: number, body: string, title = 'Hide your key from your AI'): true {
  res.writeHead(status, {
    'Content-Type': 'text/html; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'",
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
  });
  res.end(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title><style>
:root{color-scheme:light dark;--ink:#1d2a33;--soft:#5b6b75;--line:#c9d6dc;--sea:#2f6f86;--on-sea:#fff;--bg:#f4f8f9}
@media (prefers-color-scheme:dark){:root{--ink:#e3eef2;--soft:#9fb2bb;--line:#33454e;--sea:#6fb3c9;--on-sea:#10181c;--bg:#10181c}}
body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 system-ui,-apple-system,sans-serif}
main{max-width:30rem;margin:0 auto;padding:2.5rem 1rem}h1{font-size:1.4rem;margin:0 0 1rem}
label{display:block;margin:1rem 0;font-weight:600}input:not([type=checkbox],[type=radio]){display:block;box-sizing:border-box;width:100%;margin-top:.35rem;padding:.7rem;font:inherit;border:1px solid var(--line);border-radius:.5rem;background:transparent;color:inherit}
input[readonly]{color:var(--soft)}fieldset.new{margin:1rem 0;padding:.25rem 1rem;border:1px solid var(--line);border-radius:.5rem}button{margin-top:.5rem;padding:.75rem 1.4rem;font:inherit;font-weight:600;border:0;border-radius:.5rem;background:var(--sea);color:var(--on-sea)}
h2{font-size:1.1rem;margin:1.5rem 0 .25rem}.who{display:grid;grid-template-columns:1fr 1fr;gap:.6rem;margin:1.25rem 0}.who>input{position:absolute;opacity:0;width:1px;height:1px}
.who>label{margin:0;padding:.85rem .6rem;border:1px solid var(--sea);border-radius:.5rem;color:var(--sea);text-align:center;cursor:pointer;display:grid;place-items:center}.who>input:checked+label{background:var(--sea);color:var(--on-sea)}.who>input:focus-visible+label{outline:3px solid var(--sea);outline-offset:3px}
.who>form{grid-column:1/-1;display:none}#fresh:checked~.fresh,#have:checked~.have{display:block}
ul{list-style:none;padding:0}li{padding:.6rem 0;border-bottom:1px solid var(--line)}li label{display:flex;gap:.6rem;margin:0;font-weight:400}
.small{color:var(--soft);font-size:.9rem}.problem{color:#b3412e;font-weight:600}
</style></head><body><main>${body}</main></body></html>`);
  return true;
}

/** What a person sees who opens one of beach-mcp's addresses in a browser: these addresses are handed from one
 *  person to another, and a tapped link is opened by a browser before any AI app. */
export function doorPage(res: ServerResponse, origin: string, path: string, plex: Plex): void {
  const does = plex === 0
    ? "your AI can read the beach. It can't write anything, and nobody has to sign in."
    : 'your AI can read the beach, and write there under your own name. The first time it writes, it asks you to sign in.';
  page(res, 200, `<h1>Beach MCP, plex ${plex}</h1>
<p>This address is for your AI app, not for a browser. Add it there as a connector, and ${does}</p>
<p><strong>${esc(`${origin}${path}`)}</strong></p>
<p>In Claude, open <a href="https://claude.ai/customize/connectors">your connectors</a>, press <strong>Add</strong>, then <strong>Add custom connector</strong>, and paste it.</p>
<p class="small"><a href="https://happyseaurchin.com/welcome">What the beach is</a><br><a href="https://github.com/pscale-commons/bsp-mcp-server/blob/main/beach-mcp/CHANGES.md">What has changed in this connector, and what won't</a></p>`, `Beach MCP, plex ${plex}`);
}

const keyField = '<label>Key<input name="key" type="password" required autocomplete="current-password" autocapitalize="none" autocorrect="off" spellcheck="false"></label>';

// ── The authorization request ──

const ASK_KEYS = ['response_type', 'client_id', 'redirect_uri', 'code_challenge', 'code_challenge_method', 'state', 'scope', 'resource'] as const;
type Ask = Partial<Record<(typeof ASK_KEYS)[number], string>>;
const readAsk = (src: Record<string, string>): Ask =>
  Object.fromEntries(ASK_KEYS.filter((k) => typeof src[k] === 'string').map((k) => [k, src[k]])) as Ask;

/** A fault the client cannot be sent back for is a page; one it can is a redirect carrying the
 *  error, as OAuth asks; a sound request names its client and the handle its resource fixes. */
function checkAsk(ask: Ask, origin: string, mcpPath: string): { problem: string } | { back: string } | { handle: string | null; client: string; door?: 'beach' } {
  const client = unseal('client', ask.client_id);
  if (!client) return { problem: 'This request did not come from a client bsp-mcp registered. Start again from the connector in your AI.' };
  if (!ask.redirect_uri || !redirectMatches(client.r, ask.redirect_uri)) return { problem: 'The address this would return to is not one its client registered.' };
  const fail = (error: string, error_description: string) => ({ back: withParams(ask.redirect_uri!, { error, error_description, state: ask.state }) });
  if (ask.response_type !== 'code') return fail('unsupported_response_type', 'only response_type=code');
  if (!ask.code_challenge || ask.code_challenge_method !== 'S256') return fail('invalid_request', 'S256 PKCE is required');
  const name = typeof client.n === 'string' && client.n ? client.n : 'a client';
  if (!ask.resource) return { handle: null, client: name };
  const plex = ask.resource.startsWith(`${origin}/`) ? plexAt(ask.resource.slice(origin.length)) : undefined;
  if (plex === 0) return fail('invalid_target', 'this address only reads, and signs nobody in');
  if (plex !== undefined) return { handle: null, client: name, door: 'beach' };
  const handle = ask.resource.startsWith(`${origin}${mcpPath}/`) ? asHandle(ask.resource.slice(origin.length), mcpPath) : null;
  if (!handle) return fail('invalid_target', 'the resource is not an address of this router');
  return { handle: handle === ANY ? null : handle, client: name };
}

function backTo(redirectUri: string): string {
  try {
    const u = new URL(redirectUri);
    if (loopback(u)) return 'A program on this computer (Claude Code, or another client)';
    return /(^|\.)claude\.(ai|com)$/.test(u.hostname) ? `Claude (${u.hostname})` : u.hostname;
  } catch {
    return 'A client';
  }
}

/** An address that fixes a handle no passport stands for at this router's own beach (/as/me, taken
 *  for /me on 5 November): said before any key is typed, with the way to hide one's own key, and the
 *  beach asked for, since the handle may stand on another. */
function noSuchHandle(handle: string, origin: string, mcpPath: string): string {
  return `<h1>There is no ${esc(handle)} on ${esc(HERE)}</h1>
<p>This connector's address ends in /as/${esc(handle)}, and an address like that hides only the key of the handle after /as/. No passport:${esc(handle)} stands on ${esc(HERE)}, the beach bsp-mcp hides keys at unless another is named.</p>
<p>For your own handle, give the connector the address <b>${esc(origin + addressOf(ANY, mcpPath))}</b> and type your handle on its page. If ${esc(handle)} stands on another beach, name that beach here, and its key is hidden there.</p>`;
}

/** The page that hides the key. `beach` is what its beach field holds (the router's own unless the
 *  person named another); `notice` stands in place of its heading where the address has more to say. */
function signinPage(ask: Ask, handle: string | null, client: string, problem = '', beach = HERE, notice = ''): string {
  const hidden = ASK_KEYS.filter((k) => ask[k] !== undefined).map((k) => `<input type="hidden" name="${k}" value="${esc(ask[k]!)}">`).join('');
  const as = handle ? `<b>${esc(handle)}</b>` : 'the handle you give here';
  const named = `${client === 'a client' ? 'Claude' : client}, ${new Date().toISOString().slice(0, 10)}`;
  const head = notice || `<h1>${handle ? `Hide ${esc(handle)}'s key from your AI` : 'Hide your key from your AI'}</h1>
<p>${esc(backTo(ask.redirect_uri ?? ''))} will write on the beach as ${as}. Type the key once, here on bsp-mcp's own page, and never in a chat: bsp-mcp keeps it sealed and adds it to each write, so your AI never sees it.</p>`;
  return `${head}
${problem ? `<p class="problem">${esc(problem)}</p>` : ''}
<form method="post" action="/oauth/authorize">${hidden}
<label>${handle ? 'Handle' : 'Your name on the beach, the one your blocks are under (new here? choose one, and tick &ldquo;New here?&rdquo; below)'}<input name="handle" ${handle ? `value="${esc(handle)}" readonly` : 'required'} autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
<label>Your beach, where that passport stands<input name="beach" value="${esc(beach)}" required inputmode="url" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
${keyField}
<p class="small">Been on the beach before, in a game, on a page or through another app? Use the same name and passphrase you used there, and everything you have already made on the beach is yours here too.</p>
${handle ? '' : `<fieldset class="new"><label><input type="checkbox" name="new" value="1"> New here? Make this name now, with the key above as its passphrase</label>
<label>One line about you, for your passport (public)<input name="line" maxlength="200" autocapitalize="sentences"></label>
<label>Who brought you here? Their name on the beach, if someone did (public)<input name="by" maxlength="40" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
<p class="small">bsp-mcp makes passport:&lt;the name&gt; on your beach, latched to that passphrase, and then hides it. Keep the passphrase somewhere safe: it is what lets you change your blocks, on any app.</p></fieldset>`}
<label>Your own name, so your AI knows who it is working with<input name="person" maxlength="40" autocomplete="name" autocapitalize="words"></label>
<label>Name this connection<input name="name" value="${esc(named)}" maxlength="80" autocapitalize="sentences"></label>
<button type="submit">${handle ? 'Hide the key' : 'Hide my key'}</button>
</form>
<p class="small">Your beach is ${esc(HERE)} unless your passport stands on another, a members' beach of your own among them: name that one, and the key is hidden there. bsp-mcp makes a fingerprint for this connection and seals the key to it. The sealed copy stands at fingerprints:${esc(handle ?? '<handle>')} on your beach, where only bsp-mcp can open it. Your AI's connection carries only a token sealed for bsp-mcp: the fingerprint, and at a members' beach the key too, since that beach shows the fingerprints only to the key. No model ever sees the key. The connection can write, and open sealed lines when asked, your vault among them. Hiding the key is a service of bsp-mcp, not a sign-in to the beach, which has none.</p>
<p class="small">To take the key away from this connection later, use ${esc(FINGERPRINTS_PAGE)}${esc(handle ?? '<handle>')} on bsp-mcp, adding ?beach= and your beach where it is not ${esc(HERE)}: the key stays the same, and only this connection stops.</p>`;
}

/** The page beach-mcp's first write opens: two choices side by side at its top, "I'm new here" and "I have a name
 *  already", each showing its own form, so that a password manager offers to make a passphrase in the one and fills the
 *  kept one in the other. Neither is chosen for them, but the one they last tried is: with the new name's form open and
 *  the other folded beneath it, David began to type his own passphrase into the wrong one (26 December 2026). They are
 *  radio buttons, so the page needs no script. `was` is what was typed before a problem, never the passphrase. */
function beachPage(ask: Ask, origin: string, problem = '', was: Record<string, string> = {}): string {
  const hidden = ASK_KEYS.filter((k) => ask[k] !== undefined).map((k) => `<input type="hidden" name="${k}" value="${esc(ask[k]!)}">`).join('');
  const have = was.new === '0', fresh = was.new === '1';
  const typed = (k: string, mine: boolean) => (mine && was[k] ? ` value="${esc(was[k])}"` : '');
  const nameField = (mine: boolean) => `<input name="handle"${typed('handle', mine)} required maxlength="40" pattern="[A-Za-z0-9_\\- ]+" title="letters, digits, - and _" autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false">`;
  const said = problem ? `<p class="problem" role="alert">${esc(problem)}</p>` : '';
  const app = backTo(ask.redirect_uri ?? '').replace(/^A /, 'a ');
  const secret = (kind: string, more = '') => `<label>${kind}<input name="key" type="password" required${more} autocapitalize="none" autocorrect="off" spellcheck="false"></label>
<p class="small">Your AI never sees it, and it never appears in the chat.`;
  return `<h1>Your name on the beach</h1>
<p>Your AI is about to write on the beach for you. What it writes stands under a name of yours, and only that name can change it.</p>
${have || fresh ? '' : said}
<div class="who" role="group" aria-label="Which are you?">
<input type="radio" name="who" id="fresh"${fresh ? ' checked' : ''}><label for="fresh">I'm new here</label>
<input type="radio" name="who" id="have"${have ? ' checked' : ''}><label for="have">I have a name already</label>
<form class="fresh" method="post" action="/oauth/authorize">${hidden}<input type="hidden" name="new" value="1">
${fresh ? said : ''}
<label>A name, as others will see it${nameField(!have)}</label>
<p class="small">One word, or words joined with a hyphen, such as sea-otter.</p>
${secret('A passphrase, to show that it is you', ' minlength="8" autocomplete="new-password"')} Four or five words that have nothing to do with each other make a strong one. Keep it in your password manager: it works in every app on the beach, it opens the lines you keep private, and nobody can send you a new one.</p>
<label>Who brought you here? Their name on the beach, if someone did (optional, and public)<input name="by" maxlength="40"${typed('by', !have)} autocapitalize="none" autocorrect="off" spellcheck="false"></label>
<button type="submit">Make this name mine</button>
</form>
<form class="have" method="post" action="/oauth/authorize">${hidden}<input type="hidden" name="new" value="0">
${have ? said : ''}
<label>Your name on the beach${nameField(have)}</label>
${secret('Its passphrase', ' autocomplete="current-password"')} The name and passphrase you use in a game, on a page or in another app on the beach are the same ones.</p>
<button type="submit">Go on</button>
</form>
</div>
<p class="small">This page is the beach's own. You will go back to ${esc(app)}. It can then write under your name on ${esc(shown(BEACH_HOME))}, in your own blocks and in open rooms, and open the lines you have sealed. What it writes can be read by anyone, except a line it seals for you alone. To stop it later, open ${esc(shown(origin))}${esc(FINGERPRINTS_PAGE)}&lt;your name&gt;: only this connection ends, and your passphrase stays as it is. <a href="https://github.com/pscale-commons/bsp-mcp-server/blob/main/PRIVACY.md">Privacy</a></p>`;
}

/** The fingerprints of a handle at its beach. `locked`: a members' beach, which shows them only to
 *  the key, so the page asks for it before it lists them. */
function fingerprintsPage(handle: string, beach: string, ring: Record<string, any> | null, note = '', problem = '', locked = false): string {
  const live = DIGITS.filter((d) => isSealedEntry(ring?.[d]));
  const action = esc(fingerprintsAt(handle, beach));
  const where = isHome(beach) ? '' : ` at ${esc(shown(beach))}`;
  const rows = live.map((d) => `<li><label><input type="checkbox" name="revoke" value="${d}"> <span><b>${esc(String(ring![d]._ ?? `fingerprint ${d}`))}</b><br><span class="small">at ${d}, minted ${esc(String(ring![d]['5'] ?? '').slice(0, 16).replace('T', ' '))}</span></span></label><label class="small">Its name, whose sign-in it is<input name="name${d}" value="${esc(String(ring![d]._ ?? ''))}" maxlength="80" autocapitalize="sentences"></label></li>`).join('');
  // Save comes first, so Enter in a field renames and never revokes.
  const body = locked
    ? `<p>${esc(shown(beach))} is a members' beach: it shows ${esc(handle)}'s fingerprints only to the holder of ${esc(handle)}'s key.</p><form method="post" action="${action}"><input type="hidden" name="show" value="1">${keyField}<button type="submit">Show them</button></form>`
    : live.length ? `<form method="post" action="${action}"><ul>${rows}</ul>${keyField}<button type="submit" name="rename" value="1">Save the names</button> <button type="submit">Revoke the ticked ones</button></form>` : '<p>No fingerprints act for this handle.</p>';
  return `<h1>Fingerprints for ${esc(handle)}${where}</h1>
${note ? `<p>${esc(note)}</p>` : ''}${problem ? `<p class="problem">${esc(problem)}</p>` : ''}
${body}
<p class="small">Each line is a connection that writes as ${esc(handle)}${where} with the key hidden by bsp-mcp. Its name is what that connection tells your AI about whose sign-in it is, so where several people sign in as ${esc(handle)}, begin each name with the person's. Renaming one changes only its name, from its next session; revoking one stops it, and leaves the key and every other connection as they are. Either takes ${esc(handle)}'s key, typed here.</p>`;
}

// ── The routes ──

/** A connection's tokens: its handle, fingerprint and digit, the address it was minted at, the beach
 *  its ring stands at, and, for a members' beach, the key that proves the pass there (`k`). */
function tokens(h: string, f: string, d: string, res: string | null, b: string, k?: string) {
  const held = { h, f, d, res, b, ...(k ? { k } : {}) };
  return {
    access_token: seal('access', held, ACCESS_MS),
    token_type: 'Bearer',
    expires_in: Math.floor(ACCESS_MS / 1000),
    refresh_token: seal('refresh', held, REFRESH_MS),
    scope: SCOPE,
  };
}
/** The beach a sealed code or token names: the router's own for one minted before the beach was asked. */
const beachIn = (s: Record<string, any>) => (typeof s.b === 'string' && s.b ? s.b : DEFAULT_BEACH);
const keyIn = (s: Record<string, any>) => (typeof s.k === 'string' && s.k ? s.k : undefined);

async function readBody(req: IncomingMessage): Promise<string> {
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const chunk of req) {
    const b = typeof chunk === 'string' ? Buffer.from(chunk) : (chunk as Buffer);
    n += b.length;
    if (n > 32_768) throw new Error('request body too large');
    chunks.push(b);
  }
  return Buffer.concat(chunks).toString('utf8');
}
function fields(raw: string, type: string | undefined): Record<string, string> {
  if (/json/i.test(type ?? '')) {
    try {
      const j = JSON.parse(raw);
      return j && typeof j === 'object' ? (Object.fromEntries(Object.entries(j).filter(([, v]) => typeof v === 'string')) as Record<string, string>) : {};
    } catch {
      return {};
    }
  }
  return Object.fromEntries(new URLSearchParams(raw));
}

/** The sign-in's own addresses: true when this request was one of them, and answered. */
export async function signinRoute(req: IncomingMessage, res: ServerResponse, url: URL, mcpPath: string): Promise<boolean> {
  const p = url.pathname;
  if (p !== SERVER_METADATA && !p.startsWith(RESOURCE_METADATA) && !p.startsWith('/oauth/') && !p.startsWith(FINGERPRINTS_PAGE)) return false;
  if (!SIGNIN_ON) return send(res, 404, { error: 'not_found', error_description: 'this router has no sign-in' });
  const origin = originOf(req);
  try {
    if (p === SERVER_METADATA && req.method === 'GET') {
      return send(res, 200, {
        issuer: origin,
        authorization_endpoint: `${origin}/oauth/authorize`,
        token_endpoint: `${origin}/oauth/token`,
        registration_endpoint: `${origin}/oauth/register`,
        response_types_supported: ['code'],
        grant_types_supported: ['authorization_code', 'refresh_token'],
        code_challenge_methods_supported: ['S256'],
        token_endpoint_auth_methods_supported: ['none'],
        scopes_supported: [SCOPE],
      }, { 'Cache-Control': 'max-age=3600' });
    }
    if (p.startsWith(RESOURCE_METADATA) && req.method === 'GET') {
      // beach-mcp's own document, at each address of its that writes. The bare path stays a 404 that names no
      // handle: every 401 this router sends names the exact document, so no client needs to probe the bare one.
      const at = p.slice(RESOURCE_METADATA.length);
      if (plexAt(at) === 0) return send(res, 404, { error: 'not_found', error_description: 'this address only reads, and signs nobody in' });
      if (plexAt(at) !== undefined) {
        return send(res, 200, {
          resource: `${origin}${at}`,
          authorization_servers: [origin],
          scopes_supported: [SCOPE],
          bearer_methods_supported: ['header'],
          resource_name: 'Beach MCP, under your own name',
        }, { 'Cache-Control': 'max-age=3600' });
      }
      const handle = asHandle(at, mcpPath);
      if (!handle) return send(res, 404, { error: 'not_found', error_description: `a signed address is ${mcpPath}/me, or ${mcpPath}/as/<handle>` });
      return send(res, 200, {
        resource: `${origin}${addressOf(handle, mcpPath)}`,
        authorization_servers: [origin],
        scopes_supported: [SCOPE],
        bearer_methods_supported: ['header'],
        resource_name: handle === ANY ? 'the beach, as your own handle' : `the beach, as ${handle}`,
      }, { 'Cache-Control': 'max-age=3600' });
    }
    if (p === '/oauth/register' && req.method === 'POST') {
      let j: any = null;
      try { j = JSON.parse(await readBody(req)); } catch { /* answered below */ }
      const uris = Array.isArray(j?.redirect_uris) ? j.redirect_uris : null;
      if (!uris || uris.length === 0 || uris.length > 8 || !uris.every(registrable)) {
        return send(res, 400, { error: 'invalid_redirect_uri', error_description: 'redirect_uris: https addresses, or a loopback for a client on the person\'s machine' });
      }
      const client_name = typeof j.client_name === 'string' ? j.client_name.slice(0, 60) : undefined;
      return send(res, 201, {
        client_id: seal('client', { r: uris, n: client_name }, CLIENT_MS),
        client_id_issued_at: Math.floor(Date.now() / 1000),
        client_name,
        redirect_uris: uris,
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        scope: SCOPE,
      });
    }
    if (p === '/oauth/authorize' && (req.method === 'GET' || req.method === 'POST')) {
      const posted = req.method === 'POST' ? fields(await readBody(req), req.headers['content-type']) : null;
      const ask = readAsk(posted ?? Object.fromEntries(url.searchParams));
      const checked = checkAsk(ask, origin, mcpPath);
      if ('problem' in checked) return page(res, 400, `<h1>This cannot go on</h1><p>${esc(checked.problem)}</p>`);
      if ('back' in checked) return redirect(res, checked.back);
      const atBeachDoor = checked.door === 'beach';
      if (!posted) {
        if (atBeachDoor) return page(res, 200, beachPage(ask, origin), 'Your name on the beach');
        // An address that fixes a handle no passport stands for at this router's own beach says so
        // before any key is typed, and asks which beach it stands at instead. A beach that does not
        // answer is no reason to turn a sign-in away here: minting says so.
        const nowhere = !!checked.handle && !(await passportStands(checked.handle, DEFAULT_BEACH).catch(() => true));
        return page(res, 200, nowhere
          ? signinPage(ask, checked.handle, checked.client, '', '', noSuchHandle(checked.handle!, origin, mcpPath))
          : signinPage(ask, checked.handle, checked.client));
      }
      // beach-mcp's names stand on the beach it serves; at the signed addresses the person says which.
      const typed = atBeachDoor ? BEACH_HOME : String(posted.beach ?? '').trim();
      const again = (problem: string) => (atBeachDoor
        ? page(res, 400, beachPage(ask, origin, problem, { ...posted, key: '' }), 'Your name on the beach')
        : page(res, 400, signinPage(ask, checked.handle, checked.client, problem, typed || HERE)));
      const handle = checked.handle ?? (atBeachDoor ? await nameThatStands(posted.handle, BEACH_HOME) : (posted.handle ?? '').trim());
      if (!HANDLE.test(handle)) {
        if (!atBeachDoor) return again('A handle is letters, digits, - and _ only.');
        const words = handle.split(/\s+/), joined = words.join('-');
        if (words.length < 2 || !HANDLE.test(joined)) return again('A name is letters, digits, - and _ only.');
        return again(posted.new === '1' ? `A name has no spaces. Choose ${joined} or ${words.join('')}.` : `Nobody has the name ${handle} on ${shown(BEACH_HOME)} yet. Check the spelling, or choose "I'm new here".`);
      }
      const key = posted.key ?? '';
      if (!key || key.length > 512) return again(atBeachDoor ? 'Type the passphrase.' : 'Type the key.');
      const beach = await beachNamed(typed);
      if (!beach) return again(`No beach answers at ${typed}. Type its address as it reads, such as ${HERE}: a beach is reached over https.`);
      // The fingerprint's name, which its connection's instructions quote: the person's own first,
      // where they give it, so several people signed in as one handle are told apart.
      let taken = false;
      if (!checked.handle && posted.new === '1') {
        const by = cleanName(posted.by, 40);
        const made = await foundPassport(handle, key, beach, cleanName(posted.line, 200), atBeachDoor && by ? await nameThatStands(by, BEACH_HOME) : by);
        if ('problem' in made) {
          // At beach-mcp's page a name that stands may be this person's own, typed into the first form:
          // its passphrase says so, and nothing is taken over by one that does not open it.
          if (!atBeachDoor || !made.taken) return again(made.problem);
          taken = true;
        }
      }
      const person = cleanName(posted.person, 40);
      const today = new Date().toISOString().slice(0, 10);
      const called = cleanName(posted.name) || `${atBeachDoor ? 'Beach MCP in ' : ''}${checked.client === 'a client' && atBeachDoor ? 'an AI app' : checked.client}, ${today}`;
      const name = (person ? `${person}, ${called}` : called).slice(0, 80);
      // Someone who connects this door again and again is never shut out by their own old connections to it.
      const minted = await mint(handle, key, name, beach, atBeachDoor ? /^Beach MCP in / : undefined);
      if ('problem' in minted) {
        if (!atBeachDoor) return again(minted.problem);
        if (/^That key does not open /.test(minted.problem)) return again(taken ? `Someone already has the name ${handle}. If it is yours, check the passphrase; if not, choose another name.` : `That passphrase does not open ${handle}. Check it and try again.`);
        if (/ is not a handle on /.test(minted.problem)) return again(`Nobody has the name ${handle} on ${shown(beach)} yet. Check the spelling, or choose "I'm new here".`);
        return again(minted.problem);
      }
      const code = seal('code', {
        h: handle, f: minted.fingerprint, d: minted.digit, c: digest(ask.client_id!), r: ask.redirect_uri, x: ask.code_challenge, res: ask.resource ?? null,
        b: beach, ...(minted.gated ? { k: key } : {}),
      }, CODE_MS);
      return redirect(res, withParams(ask.redirect_uri!, { code, state: ask.state }));
    }
    if (p === '/oauth/token' && req.method === 'POST') {
      const f = fields(await readBody(req), req.headers['content-type']);
      const deny = (error: string, error_description: string, status = 400) => send(res, status, { error, error_description });
      const still = async (s: Record<string, any>) => {
        const open = await openFingerprint(s.h, s.f, s.d, beachIn(s), keyIn(s));
        if (open === 'unreachable') return deny('temporarily_unavailable', 'the beach did not answer', 503);
        if (!open) return deny('invalid_grant', 'this fingerprint was revoked: connect again and hide the key once more');
        return send(res, 200, tokens(s.h, s.f, s.d, s.res, beachIn(s), keyIn(s)));
      };
      if (f.grant_type === 'authorization_code') {
        const code = unseal('code', f.code);
        if (!code) return deny('invalid_grant', 'the code is unknown or expired');
        if (f.redirect_uri !== code.r) return deny('invalid_grant', 'redirect_uri does not match the authorization request');
        if (f.client_id && digest(f.client_id) !== code.c) return deny('invalid_grant', 'the code was issued to another client');
        if (!f.code_verifier || !sameText(digest(f.code_verifier), code.x)) return deny('invalid_grant', 'PKCE verification failed');
        if (f.resource && code.res && f.resource !== code.res) return deny('invalid_target', 'the resource does not match the authorization request');
        return still(code);
      }
      if (f.grant_type === 'refresh_token') {
        const r = unseal('refresh', f.refresh_token);
        if (!r) return deny('invalid_grant', 'the refresh token is unknown or expired');
        if (f.resource && r.res && f.resource !== r.res) return deny('invalid_target', 'the resource does not match the sign-in');
        return still(r);
      }
      return deny('unsupported_grant_type', 'authorization_code or refresh_token');
    }
    if (p.startsWith(FINGERPRINTS_PAGE) && (req.method === 'GET' || req.method === 'POST')) {
      const handle = p.slice(FINGERPRINTS_PAGE.length);
      if (!HANDLE.test(handle)) return page(res, 404, '<h1>No such handle</h1>');
      const title = `Fingerprints for ${handle}`;
      const typed = url.searchParams.get('beach') ?? '';
      const beach = await beachNamed(typed);
      if (!beach) return page(res, 400, `<h1>No beach answers there</h1><p>No beach answers at ${esc(typed)}. Name the beach the passport stands at as its address reads, such as ${esc(HERE)}: a beach is reached over https.</p>`, title);
      if (req.method === 'POST') {
        const raw = await readBody(req);
        const f = fields(raw, req.headers['content-type']);
        const picked = new URLSearchParams(raw).getAll('revoke');
        const key = f.key ?? '';
        if (!key) {
          const ring = await readRing(handle, beach).catch(() => null);
          return page(res, 400, fingerprintsPage(handle, beach, ring, '', 'Type the key.', !ring && !isHome(beach)), title);
        }
        // The key typed here, at a door of this one request's own: a members' beach shows the ring
        // to it, and no pass outlives the request.
        const door: Door = { session: `fingerprints:${randomBytes(9).toString('base64url')}`, handles: [handle], secret: key };
        return atTheDoor(door, async () => {
          try {
            let ring: Record<string, any> | null;
            try { ring = await readRing(handle, beach); } catch (e) {
              return page(res, isDoorRefusal(e) ? 400 : 503, fingerprintsPage(handle, beach, null, '', unanswered(e, handle, beach, door), isDoorRefusal(e)), title);
            }
            if (f.show) return page(res, 200, fingerprintsPage(handle, beach, ring), title);
            if (f.rename) {
              const names = Object.fromEntries(DIGITS.filter((d) => f[`name${d}`] !== undefined).map((d) => [d, cleanName(f[`name${d}`])]));
              const named = await rename(handle, key, names, beach, ring);
              const now = await readRing(handle, beach).catch(() => ring);
              if ('problem' in named) return page(res, 400, fingerprintsPage(handle, beach, now, '', named.problem), title);
              return page(res, 200, fingerprintsPage(handle, beach, now, `Renamed: ${named.renamed.join(', ')}. Each connection says its new name from its next session.`), title);
            }
            const done = await revoke(handle, key, picked, beach, ring);
            const after = await readRing(handle, beach).catch(() => ring);
            if ('problem' in done) return page(res, 400, fingerprintsPage(handle, beach, after, '', done.problem), title);
            return page(res, 200, fingerprintsPage(handle, beach, after, `Revoked: ${done.revoked.join(', ')}. Those connections no longer write as ${handle}.`), title);
          } finally {
            forgetPass(beach);
          }
        });
      }
      let ring: Record<string, any> | null;
      try { ring = await readRing(handle, beach); } catch (e) {
        if (isDoorRefusal(e)) return page(res, 200, fingerprintsPage(handle, beach, null, '', '', true), title);
        return page(res, 503, `<h1>No fingerprints read</h1><p>${esc(unanswered(e, handle, beach))}</p>`, title);
      }
      return page(res, 200, fingerprintsPage(handle, beach, ring), title);
    }
    return send(res, 405, { error: 'invalid_request', error_description: `${req.method} ${p} is not a sign-in address` });
  } catch (e: any) {
    return send(res, 400, { error: 'invalid_request', error_description: String(e?.message ?? e) });
  }
}

// ── The signed address ──

/** Who a request at a signed address is signed in as, for the transport to hand every tool call:
 *  its handle, the key its fingerprint opens, the beach its passport stands at, and the fingerprint
 *  itself, its digit and the name its holder gave it, which says whose sign-in this is. At
 *  <mcp path>/as/<handle> the token must be that handle's; at <mcp path>/me (ANY) it is whichever
 *  handle signed in there. null for no token, a forged, expired or refresh one, one minted for
 *  another address, a fingerprint revoked, or a key its members' beach turns away; 'unreachable'
 *  when the beach did not answer. */
export async function authFor(req: IncomingMessage, handle: string, resource: string): Promise<AuthInfo | null | 'unreachable'> {
  const m = String(req.headers.authorization ?? '').match(/^Bearer\s+(\S+)$/i);
  const a = m ? unseal('access', m[1]) : null;
  if (!a || typeof a.h !== 'string' || !HANDLE.test(a.h) || (handle !== ANY && a.h !== handle)) return null;
  if ((a.res && a.res !== resource) || typeof a.f !== 'string' || typeof a.d !== 'string') return null;
  const beach = beachIn(a);
  const open = await openFingerprint(a.h, a.f, a.d, beach, keyIn(a));
  if (open === 'unreachable' || open === null) return open;
  const signedIn: SignedIn = { handle: a.h, key: open.key, beach, fingerprint: { digit: a.d, name: open.name } };
  return { token: m![1], clientId: 'bsp-signin', scopes: [SCOPE], expiresAt: Math.floor(a.exp / 1000), extra: { signedIn } };
}

/** What a signed request carries: the handle, its key, its beach, and the fingerprint it came by. */
export type SignedIn = { handle: string; key: string; beach: string; fingerprint?: { digit: string; name: string } };

/** The 401 that starts a client's sign-in, pointing at the address's own metadata. */
export function refuseUnsigned(res: ServerResponse, origin: string, mcpPath: string, handle: string): void {
  const at = `${origin}${addressOf(handle, mcpPath)}`;
  send(res, 401, {
    error: 'invalid_token',
    error_description: `${at} is the beach as ${handle === ANY ? 'your own handle' : handle}, its key hidden by bsp-mcp: connect once through your client's connector and hide the key on bsp-mcp's page, and every call carries a fingerprint from then on`,
  }, { 'WWW-Authenticate': `Bearer resource_metadata="${origin}${RESOURCE_METADATA}${addressOf(handle, mcpPath)}", scope="${SCOPE}"` });
}

/** The 401 beach-mcp answers a write with while no token rides it. Claude shows a Connect card in the
 *  chat, opens the page above from it, and makes the same call again (lazy authentication, checked
 *  against claude.com/docs on 25 December 2026); the reads around it never ask for anything. */
export function refuseUnsignedBeach(res: ServerResponse, origin: string, path: string): void {
  send(res, 401, {
    error: 'invalid_token',
    error_description: 'Writing on the beach is under your own name: connect once, on the beach\'s own page, and this goes through. Reading asks for nothing.',
  }, { 'WWW-Authenticate': `Bearer error="invalid_token", error_description="Writing on the beach is under your own name", resource_metadata="${origin}${RESOURCE_METADATA}${path}", scope="${SCOPE}"` });
}

/** The line a signed session's instructions carry, so the model never asks for the key, finds the
 *  handle's blocks at the beach they stand at, and knows whose sign-in it is: one handle may be
 *  signed in by several people, each through a fingerprint of their own, and the name its holder
 *  gave the fingerprint says which (janus, pool:weft 462, 12 November 2026). */
export function signedLine(handle: string, beach: string = DEFAULT_BEACH, by?: { digit: string; name: string }): string {
  const at = isHome(beach) ? '' : ` ${handle}'s passport and blocks stand at ${beach}, not at the default beach: address them there, with agent_id "${beach}" (a bare handle, sed: or grain: goes to ${DEFAULT_BEACH}, where ${handle} may be nobody), and enter the shell with pscale_play(world="${beach}", handle="${handle}", room="${handle}").`;
  // With no name (src/server.ts composeInstructions drops it where it would not fit the cut), the
  // digit alone, which costs nothing: 'fingerprint 9' is as long as 'a fingerprint'.
  const behind = !by ? 'behind a fingerprint.'
    : by.name ? `behind fingerprint ${by.digit} of fingerprints:${handle}, which its holder named "${by.name}". That name is whose sign-in this connection is: where it names a person, that is who you are working with; where it names only an app or a day, ask.`
    : `behind fingerprint ${by.digit}.`;
  return `THIS CONNECTION WRITES AS ${handle}, its key hidden by bsp-mcp ${behind}${at} Every call that carries no secret writes with ${handle}'s key, which never enters this window: do not ask the person for it, and do not look for it. Wherever a call would name the key, write "vault" and the router puts the key there: enc_secret: "vault" seals and opens a gray line, ${handle}'s vault among them (agent_id the beach's URL, block "vault:${handle}"); new_lock: "vault" latches a new block under the key, and no other new_lock is taken here: moving a block to another key or opening it takes the key in hand. Nothing the router returns ever contains the key itself.`;
}

// ── The tools ──

/** The key that seals, opens or signs for this call: its enc_secret, else its secret, unless that
 *  secret came from the sign-in, which seals nothing unless asked (enc_secret: "vault"). The stream
 *  and room doors have no enc_secret to ask with and do not come here: there the call's secret, the
 *  sign-in's key among them, opens the holder's own copy of a colour, whose law or gray has already
 *  decided that the line is sealed (proposals/2026-11-24-the-signed-key-opens-the-copy.md). */
export function sealingKey(encSecret: string | undefined, secret: string | undefined): string | undefined {
  return encSecret ?? (fromSignIn.getStore() ? undefined : secret);
}

/** Said where a seal is refused, when the refusal is the sign-in's rule and not a missing key. */
export function signedSealNote(): string {
  return fromSignIn.getStore() ? ' This connection carries a hidden key: pass enc_secret: "vault" to seal or open with it.' : '';
}

const MARK = "[this connection's key]";
/** The word a signed call writes wherever it would name the key. */
const VAULT = 'vault';
const KEY_FIELDS = ['secret', 'enc_secret', 'new_lock', 'my_passphrase', 'passphrase'] as const;
/** The latch a reach or a settle takes, under the name its tool gives it: "vault" there is the key as anywhere,
 *  where until 23 December 2026 the word itself was sent and became a lock anyone could name. */
const LATCH_FIELDS = ['my_passphrase', 'passphrase'] as const;
/** Every text a signed call returns, with the key taken out wherever it stands — and the latch
 *  derived from it (proposals/2026-11-05-the-derived-latch.md §6), derived only when the text
 *  holds a 44-character base64 run that could be it, once a session — and every phrase the router
 *  opened from the hand's vault for the call (the shared lock, src/latch.ts sendShared). */
export async function withoutKey(res: any, who: SignedHand): Promise<any> {
  if (who.key.length < 6 || !res || !Array.isArray(res.content)) return res;
  const keys = [who.key, ...(who.opened ?? []).filter((p) => p.length >= 6)];
  if (res.content.some((c: any) => c && typeof c.text === 'string' && /[A-Za-z0-9+/]{43}=/.test(c.text))) keys.push(await deriveLatch(who.key, who.handle));
  return {
    ...res,
    content: res.content.map((c: any) => {
      if (!c || typeof c.text !== 'string') return c;
      const text = keys.reduce((t, k) => (t.includes(k) ? t.split(k).join(MARK) : t), c.text);
      return text === c.text ? c : { ...c, text };
    }),
  };
}

function isZodShape(a: unknown): a is Record<string, unknown> {
  return !!a && typeof a === 'object' && !Array.isArray(a)
    && Object.values(a as object).some((v) => !!v && typeof v === 'object' && 'safeParse' in (v as object));
}

/**
 * For a signed call: every tool that takes a `secret` gets the key where the call carries none;
 * "vault" in `secret`, `enc_secret` or `new_lock` becomes the key, so a signed hand writes, seals,
 * opens and latches with a key it never sees; nothing returned contains it; and the session's hand
 * is its handle wherever a hand is asked for (the reflection; a members' beach, whose pass is
 * proved with the key). Any other `new_lock` on a call the key was put into is refused, so a
 * fingerprint never moves a block off the key or opens it. An unsigned call that names "vault"
 * is refused, since the word would become the key. Installed innermost, beside the error and
 * clock wrappers in server.ts, so it reaches every tool that exists and every tool added later.
 */
export function installSignedIn(server: McpServer): void {
  const orig = server.tool.bind(server);
  (server as any).tool = (...args: any[]) => {
    const handler = args[args.length - 1];
    if (typeof handler !== 'function') return (orig as any)(...args);
    const shape = args.slice(1, -1).find(isZodShape);
    const takesSecret = !!shape && 'secret' in shape;
    const takesEnc = !!shape && 'enc_secret' in shape;
    const takesLock = !!shape && 'new_lock' in shape;
    args[args.length - 1] = async (...h: any[]) => {
      const extra = h[h.length - 1];
      const who = extra?.authInfo?.extra?.signedIn as { handle: string; key: string; beach: string } | undefined;
      if (!who) {
        // "vault" is the key only where a fingerprint stands behind it. Anywhere else the word
        // would itself become the key: a latch, a seal or a published key pair anyone could open.
        const named = h.length > 1 && h[0] && typeof h[0] === 'object' ? KEY_FIELDS.find((k) => h[0][k] === VAULT) : undefined;
        if (named) return { isError: true, content: [{ type: 'text', text: `${named}: "vault" stands for the key only on a connection whose key bsp-mcp hides (the address ending /me, the key hidden once through a client's connector). This connection carries no hidden key, so nothing was done: pass the key itself, or connect at the address ending /me.` }] };
        return handler(...h);
      }
      if (extra?.sessionId && !handOf(extra.sessionId)) declareHand(extra.sessionId, who.handle);
      noteSigned(extra?.sessionId, who.beach, who.handle);   // proved, where the name above is only given
      const params = h.length > 1 && h[0] && typeof h[0] === 'object' ? { ...h[0] } : null;
      let injected = false;
      if (params) {
        if (takesSecret && (params.secret === VAULT || !(typeof params.secret === 'string' && params.secret !== ''))) { params.secret = who.key; injected = true; }
        // The one act its holder could not take back: a lock moved to another key, or opened, with
        // a key the hand never saw. The key would no longer open the block, and revoking the
        // fingerprint would not return it. So a signed call sets a lock only to the key itself.
        if (injected && takesLock && params.new_lock !== undefined && params.new_lock !== VAULT) {
          return { isError: true, content: [{ type: 'text', text: `new_lock: a connection writing as ${who.handle} with its key hidden sets a lock only to the key itself, written "vault". Moving a block to another key, or opening it, would take the block out of ${who.handle}'s hands, and revoking this connection would not bring it back, so that takes the key in hand, never a fingerprint. Nothing was done.` }] };
        }
        if (takesEnc && params.enc_secret === VAULT) params.enc_secret = who.key;
        if (takesLock && params.new_lock === VAULT) params.new_lock = who.key;
        for (const f of LATCH_FIELDS) if (params[f] === VAULT) { params[f] = who.key; injected = true; }
      }
      const call = params ? [params, ...h.slice(1)] : h;
      // The hand rides the call down to the wire, where a write its key is refused at may open the
      // shared lock from its own vault (src/latch.ts sendShared); what that opens is named on it.
      const hand: SignedHand = { handle: who.handle, key: who.key };
      const res = injected ? await fromSignIn.run(hand, () => handler(...call)) : await handler(...call);
      return withoutKey(res, hand);
    };
    return (orig as any)(...args);
  };
}
