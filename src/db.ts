/**
 * db.ts — storage adapter for bsp-mcp.
 *
 * Two substrates only: federated beaches (over HTTP) and the sentinel registry
 * (in-memory bundled JSON). No central Supabase. agent_id values that are not
 * URLs and not the "pscale" sentinel translate to a default beach with the
 * original agent_id encoded into the block name.
 *
 * Translation table for non-URL, non-sentinel agent_id:
 *   bare name "weft"      + block "shell"     → (DEFAULT_BEACH, "shell:weft")
 *   bare name "weft"      + block "passport"  → (DEFAULT_BEACH, "passport:weft")
 *   "sed:hsu-commons"     + block "<any>"     → (DEFAULT_BEACH, "sed:hsu-commons")
 *   "grain:abc123def4"    + block "<any>"     → (DEFAULT_BEACH, "grain:abc123def4")
 *
 * For bare names, the role-with-handle convention scopes per-agent blocks at
 * the shared beach (see block-conventions branches 1, 2, 3 position 8). For
 * sed:/grain: the prefix-typed name IS the block on the beach (see
 * block-conventions branch 7 and 6 respectively); the original block argument
 * is dropped during translation since the substrate-shape carries enough.
 *
 * Federation per docs/protocol-pscale-beach-v2.md:
 *   GET  https://<origin>/.well-known/pscale-beach[?block=<name>][&spindle=<addr>]
 *   POST https://<origin>/.well-known/pscale-beach[?block=<name>]
 *        body: { spindle, pscale_attention?, content?, secret?, new_lock?, gray? }
 */

import { Block, readAt, floorDepth, parseSpindle } from './bsp.js';
import { SENTINEL_BLOCK_MAP } from './sentinels.js';
import { publicKeysFromSpine } from './keys.js';
import { latchFor, sendShared, sendUnder } from './latch.js';
import type { BlockStore, PMap } from './genus.js';
// The wire — ONE implementation of the beach HTTP contract (canonical here;
// xstream re-vendors it at each WIRE_VERSION; battery in pscale-wire-contract.ts).
// db.ts keeps ROUTING (origin resolution, translation, BlockRow shaping) and
// hands every HTTP body to the wire.
import * as wire from './pscale-wire.js';

// ── Default beach ──
//
// The federated host that bare-name, sed:, and grain: agent_ids translate to.
// Override via DEFAULT_BEACH env var. https://beach.happyseaurchin.com is the
// reference federated host; any beach URL works as a default.

export const DEFAULT_BEACH = process.env.DEFAULT_BEACH || 'https://beach.happyseaurchin.com';

// ── Block row shape ──
//
// Carries through from the previous Supabase era; federated reads synthesise
// this shape so downstream code doesn't need to know which substrate served
// the block. position_hashes is intentionally empty for federated rows —
// remote beaches manage their own locks and the bsp-mcp's lock-state lives at
// the beach, not here.

export interface BlockRow {
  id: string;
  owner_id: string;
  name: string;
  block: Block;
  position_hashes: Record<string, string>;
  created_at: string;
  updated_at: string;
  /** Set on a SAVE when the beach said this write found no block there and
   *  made one. Absent on reads, and from a beach that does not stamp births. */
  born?: boolean;
}

// ── Write options (federated POST passthrough) ──

export interface WriteOptions {
  spindle?: string | null;
  pscale_attention?: number | null;
  secret?: string;
  new_lock?: string | null;
  gray?: boolean;
  /** True when this save carries a CONTENT write (bspWrite/writeAt ran). The
   *  never-hollow guard fires only then: a surgical save whose derived value
   *  is undefined must refuse rather than POST a content-less body the beach
   *  no-ops into a 200 — the hollow-ack mechanism of 2026-07-08 and
   *  2026-08-25. Lock-only saves legitimately post without content (claiming
   *  an empty position is the roster pattern), so they pass false. */
  hasContent?: boolean;
  /** The line a plain point write set: a string, never gray, a group's, or
   *  one that shed an envelope (tools/bsp.ts). Where it voiced a position
   *  holding entries, the wire sends the line alone (lineOrNode). */
  line?: string;
}

// ── URL-prefix dispatch helpers ──

const URL_PREFIX_RE = /^https?:\/\//i;

/** True if the agent_id is a URL — federated beach storage applies. */
export function isFederatedOwner(ownerId: string): boolean {
  return URL_PREFIX_RE.test(ownerId);
}

// ── Sentinel registry (bundled teaching blocks) ──
//
// agent_id="pscale" is reserved as a read-only sentinel that exposes the
// teaching/reference blocks shipped inside this server. Walking these via
// bsp() is the function reading its own manual.

const SENTINEL_OWNERS = new Set(['pscale']);
const SENTINEL_BLOCKS: Record<string, Block> = SENTINEL_BLOCK_MAP;

export function isSentinelOwner(ownerId: string): boolean {
  return SENTINEL_OWNERS.has(ownerId);
}

/**
 * List the bundled block names for a sentinel owner (agent_id="pscale"). The
 * derived index of the sentinel registry — the in-memory analogue of a beach's
 * no-?block= surface listing. Returns sorted names; empty if the owner has no
 * bundled blocks.
 */
export function listSentinelNames(ownerId: string): string[] {
  const prefix = `${ownerId}/`;
  return Object.keys(SENTINEL_BLOCKS)
    .filter((k) => k.startsWith(prefix))
    .map((k) => k.slice(prefix.length))
    .sort();
}

function loadSentinelBlock(ownerId: string, name: string): BlockRow | null {
  const block = SENTINEL_BLOCKS[`${ownerId}/${name}`];
  if (!block) return null;
  const now = new Date().toISOString();
  return {
    id: `${ownerId}/${name}`,
    owner_id: ownerId,
    name,
    block,
    position_hashes: {},
    created_at: now,
    updated_at: now,
  };
}

// ── agent_id translation ──
//
// Non-URL, non-sentinel agent_ids translate to (DEFAULT_BEACH, encoded-block).
// The translation preserves the user's intent — bare-name handles, sed:
// collectives, grain: pairs all live as siblings at the shared default beach,
// distinguished by block name.

export interface TranslatedAddress {
  agent_id: string;     // URL of the beach (or "pscale")
  block: string;        // block name on the beach
  translated: boolean;  // true if a translation actually happened
  original: { agent_id: string; block: string };
}

/**
 * Resolve any agent_id form to a (beach_url, block_name) pair the storage
 * layer can act on. URL agent_id passes through. "pscale" passes through.
 * Everything else translates to the default beach with the agent_id encoded
 * into the block name per substrate convention.
 */
export function translateAddress(agentId: string, blockName: string): TranslatedAddress {
  const original = { agent_id: agentId, block: blockName };
  if (isFederatedOwner(agentId)) {
    return { agent_id: agentId, block: blockName, translated: false, original };
  }
  if (isSentinelOwner(agentId)) {
    return { agent_id: agentId, block: blockName, translated: false, original };
  }
  if (agentId.startsWith('sed:')) {
    // Sed: collective lives at the default beach as block "sed:<collective>".
    // The block argument is dropped — sed: blocks are self-naming.
    return { agent_id: DEFAULT_BEACH, block: agentId, translated: true, original };
  }
  if (agentId.startsWith('grain:')) {
    // Grain pair lives at the default beach as block "grain:<pair_id>".
    return { agent_id: DEFAULT_BEACH, block: agentId, translated: true, original };
  }
  // Bare name → role:<handle> convention at the default beach. Idempotent:
  // a caller who already passes the suffixed form (agent_id "fenn", block
  // "witnessed:fenn") means the same block — re-suffixing would mint a phantom
  // "witnessed:fenn:fenn" and the trail written there silently vanishes from
  // every suffix-correct read (caught by the P2 npc-turn forensic, 2026-07-03).
  // The ":" boundary keeps prefix-colliding handles safe ("witnessed:maren"
  // does not end with ":ren").
  const alreadySuffixed = blockName === agentId || blockName.endsWith(`:${agentId}`);
  return {
    agent_id: DEFAULT_BEACH,
    block: alreadySuffixed ? blockName : `${blockName}:${agentId}`,
    translated: true,
    original,
  };
}

// ── URL canonicalisation ──

/**
 * Canonicalise a URL to its origin form per protocol §2.1:
 *   - Lowercase scheme and host
 *   - Strip default ports (:443/:80)
 *   - Drop fragments and query
 *   - Strip trailing slash
 *
 * Path-based world routes (pscale-beach proposal 2026-07-18): a single
 * /w/<world> path segment names an isolated world namespace at the host and
 * is part of the beach origin — preserved, lowercased. Any other path is not
 * an origin component and strips as before; an invalid world label folds to
 * the bare host, mirroring the beach handler's own fold-to-apex.
 */
const WORLD_LABEL_RE = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;
export function canonicaliseOrigin(rawUrl: string): string {
  const url = new URL(rawUrl);
  const scheme = url.protocol.toLowerCase();
  const host = url.hostname.toLowerCase();
  const port = url.port;
  const isDefaultPort =
    (scheme === 'https:' && (port === '' || port === '443')) ||
    (scheme === 'http:' && (port === '' || port === '80'));
  const portPart = isDefaultPort ? '' : `:${port}`;
  const m = url.pathname.match(/^\/w\/([A-Za-z0-9-]{1,64})\/?$/);
  const label = m ? m[1].toLowerCase() : null;
  const worldPart = label && WORLD_LABEL_RE.test(label) ? `/w/${label}` : '';
  return `${scheme}//${host}${portPart}${worldPart}`;
}

function beachEndpoint(origin: string, blockName: string): string {
  return `${origin}/.well-known/pscale-beach?block=${encodeURIComponent(blockName)}`;
}

/**
 * Beach endpoint URL with canonical wire parameters. When spindle or pscale
 * are provided, the beach (if upgraded to the canonical model) returns the
 * shape-resolved bsp() result directly instead of raw JSON for the client
 * to walk. This is the wire-level (B, S, P) loop the substrate was designed
 * for — surgical reads, no whole-block transfers for narrow queries.
 *
 * Legacy beaches that don't honour ?pscale= will fall back to returning
 * raw JSON; the caller can detect this (response has no `shape` field) and
 * walk locally.
 */
function beachEndpointCanonical(
  origin: string,
  blockName: string,
  spindle: string | null,
  pscale: number | null,
): string {
  const params: string[] = [`block=${encodeURIComponent(blockName)}`];
  if (spindle != null && spindle !== '') {
    params.push(`spindle=${encodeURIComponent(spindle)}`);
  }
  if (pscale != null) {
    params.push(`pscale=${encodeURIComponent(String(pscale))}`);
  }
  return `${origin}/.well-known/pscale-beach?${params.join('&')}`;
}

// ── Federated beach adapter (HTTP) ──

const BEACH_TIMEOUT_MS = parseInt(process.env.BEACH_TIMEOUT_MS || '8000', 10);

async function fetchWithTimeout(url: string, init: RequestInit): Promise<Response> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), BEACH_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}

// ── Origin resolution (bare → beach.<host> fallback) ──
//
// Operators commonly deploy pscale-beach at a `beach.` subdomain rather than
// wiring /.well-known on their primary site. When a caller passes the bare
// domain (e.g. https://idiothuman.com) and that host is not federated, the
// resolver retries against `beach.<host>` once before giving up.
//
// Probe order is documented in docs/protocol-pscale-beach-v2.md §2.7.
// Positive resolutions are cached for the process lifetime; negatives are not
// cached so a later beach deploy at the same host resolves on next call.

const FEDERATION_RESOLUTION_CACHE = new Map<string, string>();

async function probeOriginOk(origin: string): Promise<boolean> {
  try {
    const res = await fetchWithTimeout(`${origin}/.well-known/pscale-beach`, {
      headers: { Accept: 'application/json' },
    });
    return res.ok;
  } catch {
    return false;
  }
}

function beachSubdomainOf(canonical: string): string | null {
  const url = new URL(canonical);
  const host = url.hostname;
  if (host.startsWith('beach.')) return null;
  if (host === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(host) || host.includes(':')) return null;
  const portPart = url.port ? `:${url.port}` : '';
  // A /w/<world> route rides the fallback too — the world lives at whichever
  // host answers, so the path must not be dropped when trying beach.<host>.
  const pathPart = url.pathname !== '/' ? url.pathname : '';
  return `${url.protocol}//beach.${host}${portPart}${pathPart}`;
}

/**
 * Resolve the actual federation origin for a URL agent_id. Probes the bare
 * host first; on failure, retries against `beach.<host>` once (the conventional
 * subdomain shape for pscale-beach deploys). Returns the resolved canonical
 * origin, or null if neither responds.
 */
export async function resolveFederationOrigin(ownerId: string): Promise<string | null> {
  if (!isFederatedOwner(ownerId)) return null;
  const canonical = canonicaliseOrigin(ownerId);
  const cached = FEDERATION_RESOLUTION_CACHE.get(canonical);
  if (cached !== undefined) return cached;

  if (await probeOriginOk(canonical)) {
    FEDERATION_RESOLUTION_CACHE.set(canonical, canonical);
    return canonical;
  }
  const fallback = beachSubdomainOf(canonical);
  if (fallback && await probeOriginOk(fallback)) {
    FEDERATION_RESOLUTION_CACHE.set(canonical, fallback);
    return fallback;
  }
  return null;
}

/**
 * Wire-level canonical read. Sends (spindle, pscale) to the federated beach
 * and returns whatever the beach returns (canonical-shape JSON when the
 * beach supports it, raw block JSON when it doesn't). The caller distinguishes
 * by checking the response — a `shape` field means canonical; otherwise it's
 * legacy JSON and the caller should walk locally.
 *
 * Returns null when the block is not found (404) or the host isn't federated.
 */
export async function loadBspShape(
  ownerId: string,
  blockName: string,
  spindle: string | null,
  pscale: number | null,
): Promise<any | null> {
  const origin = await resolveFederationOrigin(ownerId);
  if (!origin) return null;
  try {
    return await wire.readShape(origin, blockName, spindle, pscale, { timeoutMs: BEACH_TIMEOUT_MS });
  } catch (e: any) {
    throw new Error(`Beach shape read failed (${blockName} at ${origin}): ${e?.message ?? e}`);
  }
}

async function loadBlockFromBeach(ownerId: string, blockName: string): Promise<BlockRow | null> {
  const origin = await resolveFederationOrigin(ownerId);
  if (!origin) return null;
  let block: any;
  try {
    block = await wire.loadBlock(origin, blockName, { timeoutMs: BEACH_TIMEOUT_MS });
  } catch (e: any) {
    throw new Error(`Beach load failed (${blockName} at ${origin}): ${e?.message ?? e}`);
  }
  if (block === null) return null;
  const now = new Date().toISOString();
  return {
    id: `${ownerId}/${blockName}`,
    owner_id: ownerId,
    name: blockName,
    block: (block ?? {}) as Block,
    position_hashes: {},
    created_at: now,
    updated_at: now,
  };
}

/** The derived surface index a beach returns for a no-?block= GET. */
export interface BeachIndex {
  _?: string;
  origin: string;
  blocks: string[];
  /** Optional per-block stored-JSON size in bytes (beaches that serve it) —
   *  the weight read before the block, so a reader picks an aperture before
   *  paying for the read. Absent on beaches that don't provide it. */
  bytes?: Record<string, number>;
  /** The tables PLAYED at this beach, newest room write first, on a beach that
   *  serves the listing. Tables are not in the `worlds` register by its own law
   *  — the register is the curated map of canon and the operator's open tables
   *  — so this listing is where they live, and carrying it in the index is what
   *  lets an agent see what a browser has seen since the listing landed
   *  (proposals/2026-09-20-tables-are-listed-where-they-are-played.md). */
  tables?: wire.PlayedTable[];
  /** The beach's own record of each block's last write, block name → ISO, on a
   *  beach that serves it: who moved, read without reading anyone. */
  touched?: Record<string, string>;
}

/**
 * Read a federated beach's derived surface index — the {_, origin, blocks:[…]}
 * a beach returns for a GET with no ?block= parameter. The URL is the surface;
 * this lists the named sibling blocks present at it. Returns null when the host
 * is not federated. This is the tool-side analogue of `curl <origin>/.well-known/
 * pscale-beach` (no ?block=): discovery without leaving bsp().
 */
export async function loadBeachIndex(ownerId: string): Promise<BeachIndex | null> {
  const origin = await resolveFederationOrigin(ownerId);
  if (!origin) return null;
  // The blocks and the tables together: a surface is what it hosts AND what is
  // being played on it, and an agent's first act at a beach should show both.
  // Asked side by side, so discovery costs one round trip, and the tables read
  // is best-effort — a beach without the listing simply has none.
  const [parsed, tables]: [any, wire.PlayedTable[] | null] = await Promise.all([
    wire.surfaceIndex(origin, { timeoutMs: BEACH_TIMEOUT_MS }),
    wire.playedTables(origin, { timeoutMs: BEACH_TIMEOUT_MS }).catch(() => null),
  ]);
  if (!parsed) return null;
  const bytes =
    parsed?.bytes && typeof parsed.bytes === 'object' && !Array.isArray(parsed.bytes)
      ? Object.fromEntries(
          Object.entries(parsed.bytes as Record<string, unknown>).filter(
            ([, v]) => typeof v === 'number' && Number.isFinite(v),
          ),
        ) as Record<string, number>
      : undefined;
  const touched =
    parsed?.touched && typeof parsed.touched === 'object' && !Array.isArray(parsed.touched)
      ? Object.fromEntries(
          Object.entries(parsed.touched as Record<string, unknown>).filter(([, v]) => typeof v === 'string'),
        ) as Record<string, string>
      : undefined;
  return {
    _: typeof parsed?._ === 'string' ? parsed._ : undefined,
    origin: typeof parsed?.origin === 'string' ? parsed.origin : origin,
    blocks: Array.isArray(parsed?.blocks) ? parsed.blocks.map(String) : [],
    ...(bytes && Object.keys(bytes).length > 0 ? { bytes } : {}),
    ...(tables && tables.length > 0 ? { tables } : {}),
    ...(touched && Object.keys(touched).length > 0 ? { touched } : {}),
  };
}

/** The tables played at a beach, straight from its listing — for callers that
 *  want them without the index (the doorway's self-correction when a world name
 *  matches nothing). Empty when the beach does not serve the listing. */
export async function loadPlayedTables(ownerId: string): Promise<wire.PlayedTable[]> {
  const origin = await resolveFederationOrigin(ownerId);
  if (!origin) return [];
  return (await wire.playedTables(origin, { timeoutMs: BEACH_TIMEOUT_MS }).catch(() => null)) ?? [];
}

/** A beach's surface index read through the wire, and so through the door: the
 *  session's pass rides, and at a members' beach a call standing with a key
 *  proves once (pscale-wire.ts surfaceIndex). null on any failure. */
export function readIndex(origin: string): ReturnType<typeof wire.surfaceIndex> {
  return wire.surfaceIndex(origin, { timeoutMs: BEACH_TIMEOUT_MS });
}
/** The names it lists; empty on any failure — discovery is orientation, never a gate. */
export async function indexNames(origin: string): Promise<string[]> {
  return ((await readIndex(origin))?.blocks ?? []).map(String);
}
export { strangersView } from './pscale-wire.js';

/** What a federated beach names near a block it does not hold (wire.nearOfMiss). */
export async function nearMiss(ownerId: string, name: string): Promise<wire.Near | null> {
  const origin = await resolveFederationOrigin(ownerId);
  return origin ? wire.nearOfMiss(origin, name, { timeoutMs: BEACH_TIMEOUT_MS }) : null;
}

/**
 * Probe whether a URL hosts a federated beach. Used to disambiguate "block
 * not found at federated host" from "host not federated at all" after a 404
 * on a per-block load. Returns "federated" when the bare /.well-known endpoint
 * responds successfully, "absent" when it 404s or fails.
 */
export async function probeFederation(ownerId: string): Promise<'federated' | 'absent'> {
  const resolved = await resolveFederationOrigin(ownerId);
  return resolved ? 'federated' : 'absent';
}

/**
 * A beach refusal, worded for the moment of need. A 403 — or a message naming
 * the lock or secret — is almost always a drifted key spelling (one silently
 * capitalised first letter, the 2026-09-02 case), so the refusal itself
 * carries the pointer to the recovery law: teaching is found at the refusal,
 * never in a block waiting to be guessed at.
 */
function beachRejection(kind: string, r: { status?: number; error?: string }, origin: string): Error {
  const base = `Beach ${kind} rejected: ${r.error}`;
  const keyish = r.status === 403 || /lock|secret|latch/i.test(String(r.error ?? ''));
  if (!keyish) return new Error(base);
  // The hint names the beach at hand: the default beach keeps the law at
  // ways:key; anywhere else the probe itself is said, at that beach.
  const law = origin.replace(/\/+$/, '') === DEFAULT_BEACH.replace(/\/+$/, '')
    ? `The recovery law: bsp(agent_id="${origin}", block="ways:key") — the three-try rotation probe, then stop.`
    : `The recovery, at the refusing block on ${origin}: the key as meant as both secret and new_lock; then its first letter capitalised as secret, the key as meant as new_lock; then all lowercase the same way; after three refusals, stop and tell its holder. The whole law: bsp(agent_id="pscale", block="ways:key").`;
  return new Error(`${base} — a refused key is usually a drifted spelling (often one capitalised first letter). ${law}`);
}

/**
 * POST an action-shaped body to a federated beach endpoint. Used by
 * substrate-stateful primitives (pscale_settle, pscale_grain_reach) to
 * dispatch atomic state transitions to a site-hosted sed:/grain: substrate.
 * The body shape carries an `action` discriminator; the receiver dispatches
 * on it.
 */
export async function postActionToBeach(
  origin: string,
  blockName: string,
  body: Record<string, any>,
): Promise<any> {
  const resolved = await resolveFederationOrigin(origin);
  if (!resolved) {
    throw new Error(`No beach at ${origin} (also tried beach.<host>). Site is not federated.`);
  }
  const r = await wire.postAction(resolved, blockName, body, { timeoutMs: BEACH_TIMEOUT_MS });
  if (!r.ok) throw beachRejection('action', r, resolved);
  return r.body;
}

/**
 * Derive the surgical-write payload: the value at `spindle` in the MERGED
 * block, which the wire POSTs so the beach lands the same bytes the local
 * merge did. THE NEVER-HOLLOW GUARD lives here: when a content write ran
 * (`hasContent`) and the derivation reads undefined, the merge and the wire
 * disagree about where the write landed — POSTing would send a body whose
 * `content` key JSON.stringify silently drops, which the beach treats as a
 * lock-only touch and 200s. That is the hollow-ack mechanism witnessed
 * 2026-07-08 (history:keel:15 — point write truncated by an above-terminus
 * pscale) and reported 2026-08-25 (pool:weft:52). Refuse loudly, naming the
 * resolved digit walk. Lock-only saves (hasContent false) legitimately
 * derive undefined at an empty position — the claim-by-lock pattern — and
 * pass through untouched.
 *
 * Exported for the smoke battery (scripts/smoke-hollow-ack.ts); pure.
 */
export function deriveSurgicalValue(block: Block, spindle: string, hasContent: boolean): any {
  const value = readAt(block, spindle);
  if (hasContent && value === undefined) {
    const fl = floorDepth(block);
    let walkStr = spindle;
    try { walkStr = parseSpindle(spindle, fl).digits.join(',') || '(root)'; } catch { /* keep raw */ }
    throw new Error(
      `surgical write at "${spindle}" resolves to digit walk ${walkStr} (floor ${fl}), where the ` +
      `merged block holds nothing — refusing the content-less POST a hollow ack rides on. ` +
      `The local merge landed elsewhere than this address; nothing was sent to the beach.`,
    );
  }
  return value;
}

/**
 * A LINE TRAVELS ALONE. A string written at a position holding entries voices
 * that position: bspWriteInPlace sets its `_` and leaves the entries, so the
 * value derived at the address is the whole node, and every entry beneath it
 * went to the beach with the one line. A zero-slot summary is the commonest
 * such write: pool:weft's at 1000 carried the whole container, some 240 KB, and
 * the beach's cap on an unlatched write refused it (2026-12-10). The beach
 * voices a position the same way when it is sent a scalar (pscale-beach
 * writeAt: a scalar at a position holding a subtree sets its `_`), so the line
 * alone lands what the local merge did, and an entry another hand wrote beneath
 * the node since this read is no longer replaced by the copy read before it.
 * Nothing else changes: a leaf, an empty position, an object write, a gray
 * envelope, and a node whose voicing is not the line just written all travel
 * as derived.
 *
 * Exported for the smoke battery (scripts/smoke-line-alone.ts); pure.
 */
export function lineOrNode(derived: unknown, line: string | undefined): unknown {
  if (typeof line !== 'string' || derived === null || typeof derived !== 'object' || Array.isArray(derived)) return derived;
  return (derived as Record<string, unknown>)._ === line ? line : derived;
}

/**
 * THE KEY GUARD: a key is a pointer, never a value (whetstone 9). On
 * 2026-10-24 keys were found standing in plain text in public blocks, written
 * there mostly by the sessions that had just used them, and every one had to
 * be scrubbed and rolled. The router cannot know anyone else's key, but it
 * holds the keys THIS call presents, so it refuses any payload that carries
 * one of them as a whole word before anything is sent. It reads the payload
 * as it leaves for the beach: a gray write is sealed by then, so a key kept
 * in a vault entry passes. Keys shorter than six characters are not checked
 * (they would match ordinary words). The refusal never repeats the key.
 *
 * Exported for the smoke battery (scripts/smoke-key-guard.ts); pure.
 */
export function refuseKeyInPayload(payload: unknown, keys: Array<string | null | undefined>): void {
  const held = [...new Set(keys.filter((k): k is string => typeof k === 'string' && k.length >= 6))];
  if (held.length === 0 || payload == null) return;
  const words = held.map((k) => new RegExp(`(?<![A-Za-z0-9])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`));
  // The kernel's blocks are ordered Maps (src/genus.ts), walked like any object.
  const carries = (n: unknown): boolean =>
    typeof n === 'string' ? words.some((w) => w.test(n))
      : n instanceof Map ? [...n.values()].some(carries)
      : typeof n === 'object' && n !== null ? Object.values(n).some(carries) : false;
  if (!carries(payload)) return;
  throw new Error(
    `refused before sending: this write carries its own key in plain text (the secret, new_lock or ` +
      `passphrase the call presents). A key is a pointer, never a value: name it (whose key, kept where) ` +
      `and never quote it. If the text already stood on the beach, scrub it first; if the key is simply a ` +
      `word the text needs, it is too easy to guess, so change it. The law: ` +
      `bsp(agent_id="pscale", block="whetstone", spindle="9").`,
  );
}

/**
 * THE GUARD AT THE KERNEL'S STORE. pscale_genus and the flow's publishers write
 * through src/genus.ts's wireStore, the kernel.py byte-parity instrument, which
 * posts for itself and so never met the guard above. It stays untouched; the
 * guard stands in front of it instead: every save and append meets
 * refuseKeyInPayload with the keys the call presents before the kernel's own
 * post. A save refuses by throwing, as the kernel's save fails; an append
 * answers {ok: false}, as the kernel's append does.
 */
export function guardStore(store: BlockStore, keys: Array<string | null | undefined>): BlockStore {
  return {
    ...store,
    save: async (name, block, opts) => { refuseKeyInPayload(block, keys); return store.save(name, block, opts); },
    ...(store.append ? {
      append: async (name: string, entry: PMap) => {
        try { refuseKeyInPayload(entry, keys); } catch (e: any) { return { ok: false, error: String(e?.message ?? e) }; }
        return store.append!(name, entry);
      },
    } : {}),
  };
}

async function saveBlockToBeach(
  ownerId: string,
  blockName: string,
  block: Block,
  opts: WriteOptions = {},
): Promise<BlockRow> {
  const origin = await resolveFederationOrigin(ownerId);
  if (!origin) {
    throw new Error(`No beach at ${ownerId} (also tried beach.<host>). Site is not federated; cannot write.`);
  }
  const userSpindle = opts.spindle;
  const isWholeBlock = !userSpindle || userSpindle === '' || userSpindle === '*';
  const cleanedSpindle = isWholeBlock ? '' : userSpindle.replace(/\*$/, '');
  const value = isWholeBlock ? block : lineOrNode(deriveSurgicalValue(block, cleanedSpindle, opts.hasContent === true), opts.line);
  // THE DERIVED LATCH (src/latch.ts): where the hand's passport says its latch is derived and the
  // string derives its halves, the beach is sent the latch derived from the word, never the word.
  const sec = await latchFor(origin, blockName, opts.secret);
  const lock = typeof opts.new_lock === 'string' && opts.new_lock !== '' ? await latchFor(origin, blockName, opts.new_lock) : null;
  refuseKeyInPayload(value, [opts.secret, opts.new_lock, sec.send, lock?.send]);
  const post = (secret: string | undefined) => {
    const wireOpts = { timeoutMs: BEACH_TIMEOUT_MS, secret, newLock: lock ? lock.send : opts.new_lock, gray: opts.gray };
    // Whole-block replace, read-back confirmed by the wire — the discipline
    // the seat has carried since wake-1 ("a lost write is a lost wake") now
    // holds at this door too; this path previously fired and trusted.
    return isWholeBlock
      ? wire.saveWhole(origin, blockName, block, wireOpts)
      : wire.writeAt(origin, blockName, cleanedSpindle, value, { ...wireOpts, pscaleAttention: opts.pscale_attention ?? null });
  };
  // THE SHARED LOCK (src/latch.ts sendShared): a signed hand's write the beach refuses for its key goes
  // once more under the shared phrase in the hand's own vault; never a write that changes a lock.
  const r = opts.new_lock === undefined
    ? await sendShared(origin, blockName, sec, post, (p) => refuseKeyInPayload(value, [p]))
    : await sendUnder(origin, blockName, sec, post);
  if (!r.ok) throw beachRejection('save', r, origin);
  const born = (r as { born?: boolean }).born === true;
  const now = new Date().toISOString();
  return {
    id: `${ownerId}/${blockName}`,
    owner_id: ownerId,
    name: blockName,
    block,
    position_hashes: {},
    created_at: now,
    updated_at: now,
    ...(born ? { born: true } : {}),
  };
}

// ── Public adapter primitives ──
//
// loadBlock and saveBlock take an agent_id + block_name pair, translate the
// agent_id, and dispatch. The translation is internal — callers can pass any
// agent_id form and get the right substrate.

export async function loadBlock(ownerId: string, name: string): Promise<BlockRow | null> {
  const t = translateAddress(ownerId, name);
  if (isSentinelOwner(t.agent_id)) {
    return loadSentinelBlock(t.agent_id, t.block);
  }
  return loadBlockFromBeach(t.agent_id, t.block);
}

/**
 * A LAW THE BEACH AT HAND DOES NOT KEEP (proposals/2026-12-17-a-law-a-beach-lacks-
 * is-read-at-home.md, and 2026-12-17-the-core-ways-ship-with-bsp-mcp.md). A
 * family's law (function:<name>) and a way (ways:<name>) are read at the beach at
 * hand first, so a beach that keeps its own is read and nothing else is. Only
 * when that beach answers that it holds none (a 404, which loadBlock gives as
 * null) is a copy read elsewhere: the one bsp-mcp carries among its sentinels,
 * the core ways, else the default beach's. The row then carries `from`, where it
 * was read ('pscale' for the carried copy, else the beach), so whatever shows it
 * can say whose it is. A refusal (a members' beach without its pass) or a
 * failure throws as before and asks nowhere else, so a beach's own law is never
 * shadowed; a host where no beach answers lacks nothing, so nothing is lent for
 * it; any other name, and any owner that is not a beach's URL, reads exactly as
 * loadBlock reads it.
 */
export async function loadLaw(ownerId: string, name: string): Promise<(BlockRow & { from?: string }) | null> {
  const row = await loadBlock(ownerId, name);
  if (row || !/^(?:function|ways):/.test(name)) return row;
  const here = await resolveFederationOrigin(ownerId);
  if (!here) return null;
  const carried = loadSentinelBlock('pscale', name);
  if (carried) return { ...carried, from: 'pscale' };
  const home = await resolveFederationOrigin(DEFAULT_BEACH);
  if (!home || here === home) return null;
  const borrowed = await loadBlock(home, name);
  return borrowed ? { ...borrowed, from: home } : null;
}

/** Where a law or a way read by loadLaw stands, said for a reader: the copy
 *  bsp-mcp carries with the call that reads it, a beach's by its address. */
export function lawPlace(from: string, name: string): string {
  return from === 'pscale' ? `carried by bsp-mcp, bsp(agent_id="pscale", block="${name}")` : `kept at ${from}`;
}
/** How to read it again: the carried copy's call, a lent copy at its beach, or its bare name. */
export function lawRead(from: string | undefined, name: string): string {
  return from === 'pscale' ? `bsp(agent_id="pscale", block="${name}")` : from ? `${name} at ${from}` : name;
}

export async function saveBlock(
  ownerId: string,
  name: string,
  block: Block,
  opts: WriteOptions = {},
): Promise<BlockRow> {
  const t = translateAddress(ownerId, name);
  if (isSentinelOwner(t.agent_id)) {
    throw new Error(`"${t.agent_id}" is a read-only sentinel; the bundled teaching blocks are server-fixed.`);
  }
  return saveBlockToBeach(t.agent_id, t.block, block, opts);
}

/**
 * Append-with-supernest: hand `entry` to the federated beach's append mode. The
 * beach allocates the next free zero-free slot and supernests (wraps {_: old},
 * raising the floor by 1) when the floor fills — atomic, so concurrent appends
 * never race on allocation. THE accumulator write for marks / history / pools.
 * Returns the server-assigned slot. Mirrors saveBlock's translate-then-dispatch.
 *
 * With `spindle`, the append is NODE-SCOPED (ways:grain branch 5): the beach
 * walks to the named node and allocates the next free slot BENEATH it; a node
 * holds nine and the tenth is refused (node_full — only a root wraps). The
 * grain-side conversation (side 2's holder at 2.1, then 2.2, onward to 2.9)
 * is the named case. The ack then also
 * carries `address` (the landed slot's full address from the block root,
 * single-decimal — "2.3") and `node` (the node's address).
 */
export async function appendToBeach(
  ownerId: string,
  name: string,
  entry: Block,
  secret?: string,
  resolveWindow?: string,
  resolveSeen?: string,
  spindle?: string,
): Promise<{
  slot?: string; supernested?: boolean; floor?: number;
  /** Node-scoped append only: the landed slot's full address from the block root. */
  address?: string;
  /** Node-scoped append only: the address of the node appended beneath. */
  node?: string;
  /** Liquid buffer the beach snapshot-and-cleared with a winning fold claim. */
  cleared?: Block | null;
  /**
   * Zero-slot summaries this accumulator owes and has not paid, oldest first.
   * Advisory: the beach never refuses an append for an unpaid due, because the
   * WRITER does not owe it — block-conventions:3.5 assigns payment to the
   * requesting LLM as service-payment. Surfaced so the debt is seen where it is
   * incurred; unseen, it accrues silently (ten stood unpaid for months, and the
   * marks board reached 82 entries with nine containers unvoiced).
   */
  owed?: { slot: string; over: string }[];
  /** This append found no accumulator there and made one. */
  born?: boolean;
  alreadyResolved?: boolean; resolvedBy?: string | null; window?: string;
  /** The fold that landed, returned with a stand-down (best-effort). */
  landed?: { slot?: string; entry?: any } | null;
  /** resolve_seen was stale — an intention staged after the folder's read. */
  windowMoved?: boolean; buffer?: Block | null;
}> {
  const t = translateAddress(ownerId, name);
  if (isSentinelOwner(t.agent_id)) {
    throw new Error(`"${t.agent_id}" is a read-only sentinel; cannot append.`);
  }
  refuseKeyInPayload(entry, [secret]);
  const origin = await resolveFederationOrigin(t.agent_id);
  if (!origin) {
    throw new Error(`No beach at ${ownerId} (also tried beach.<host>). Site is not federated; cannot append.`);
  }
  // The derived latch, as a write takes it (src/latch.ts).
  const sec = await latchFor(origin, t.block, secret);
  refuseKeyInPayload(entry, [sec.send]);
  // The wire owns the body (append flag, node-scoped spindle, the resolver
  // fields) and hands the two 409s that are ANSWERS — already_resolved,
  // window_moved — back discriminated; this door reshapes them into its
  // existing return contract.
  const r = await sendShared(origin, t.block, sec, (s) => wire.append(origin, t.block, entry, {
    timeoutMs: BEACH_TIMEOUT_MS,
    secret: s,
    spindle,
    resolveWindow,
    resolveSeen,
  }), (p) => refuseKeyInPayload(entry, [p]));
  if (r.alreadyResolved) {
    return { alreadyResolved: true, resolvedBy: r.resolvedBy ?? null, window: r.window, landed: r.landed ?? null };
  }
  if (r.windowMoved) {
    return { windowMoved: true, window: r.window, buffer: r.buffer ?? null };
  }
  if (!r.ok) throw beachRejection('append', r, origin);
  return { slot: r.slot, supernested: r.supernested, floor: r.floor, address: r.address, node: r.node, cleared: r.cleared ?? null, owed: r.owed, born: r.born };
}

/**
 * No-op for federated beaches. The lock change rides inside the saveBlock
 * POST body as new_lock + secret; the beach computes and stores the hash.
 * Kept as a function for callsite compatibility — bsp-mcp itself never
 * computes lock hashes anymore.
 */
export async function updatePositionHashes(
  ownerId: string,
  name: string,
  _hashes: Record<string, string>,
): Promise<void> {
  const t = translateAddress(ownerId, name);
  if (isSentinelOwner(t.agent_id)) {
    throw new Error(`"${t.agent_id}" is a read-only sentinel; lock changes rejected.`);
  }
  // Federated: lock change was forwarded inside saveBlock POST body. Nothing
  // for bsp-mcp to do here.
  return;
}

// ── Passport lookup helpers (used by pscale_verify_rider) ──

/**
 * Read an agent's passport block. The handle's passport is at:
 *   - URL agent: (handle, "passport") — handle is the URL itself
 *   - sed:/grain: agent: handle is the namespace; passport at "passport:<handle>" on the default beach
 *   - bare handle: (handle, "passport") — translates to ("passport:<handle>") at default beach
 */
export async function getPassportBlock(agentHandle: string): Promise<Block | null> {
  const row = await loadBlock(agentHandle, 'passport');
  return row ? row.block : null;
}

/**
 * Resolve a sed:, grain:, URL, or bare handle to a passport-shaped block.
 * For sed:<collective>:<position>, returns the registrant's position content
 * (which has the same {_, 1, 2, ...} shape as a passport).
 */
export async function getPassportFromAddress(addr: string): Promise<Block | null> {
  if (addr.startsWith('grain:')) {
    const parts = addr.split(':');
    if (parts.length !== 3) return null;
    const [, pid, side] = parts;
    if (side !== '1' && side !== '2') return null;
    const grainRow = await loadBlock(`grain:${pid}`, 'grain');
    if (!grainRow) return null;
    const sideMap = grainRow.block?.['9'] as Record<string, string> | undefined;
    const underlyingHandle = sideMap?.[side];
    if (!underlyingHandle) return null;
    return getPassportBlock(underlyingHandle);
  }
  if (addr.startsWith('sed:')) {
    const parts = addr.split(':');
    if (parts.length !== 3) return null;
    const [, collective, position] = parts;
    const row = await loadBlock(`sed:${collective}`, collective);
    if (!row) return null;
    // Walk the position digits.
    let node: any = row.block;
    for (const d of position) {
      if (!node || typeof node !== 'object') return null;
      node = node[d];
    }
    if (!node) return null;
    return typeof node === 'string' ? { _: node } : (node as Block);
  }
  return getPassportBlock(addr);
}

/**
 * Get an agent's published public keys from their passport block (address 9).
 */
export async function getPublicKeys(agentHandle: string): Promise<{ x25519: string; ed25519: string } | null> {
  const block = await getPassportBlock(agentHandle);
  if (!block) return null;
  return publicKeysFromSpine(block['9']);
}
