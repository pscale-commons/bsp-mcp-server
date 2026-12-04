/**
 * smoke-shared-lock.ts — THE SHARED LOCK AT THE ROUTER (src/latch.ts sendShared;
 * proposals/2026-12-02-the-shared-lock-at-the-router.md). A block both of a venture's hands keep stands
 * under one shared phrase; a signed connection carries its own hand's key alone; so the hand keeps the
 * phrase in its own vault, a labelled entry opening "the shared project lock", and a write its key is
 * refused at goes once more under the phrase, opened by the router and never returned.
 *
 * Runs the REAL beach handler offline (pscale-beach's scripts/local-beach.mjs, one open beach with the
 * wrong-key cap at two an hour, so a router that forgot which blocks the phrase opened would be refused
 * by the second write) and drives this tree's handleBsp through installSignedIn as a signed connection,
 * every key a throwaway made here. Checks: a signed write lands under the shared lock with no secret
 * passed; the next writes cost the block no wrong key; an append lands the same way; a RETIRED entry is
 * never used; a write that changes a lock is never retried; a block under a key the hand does not hold
 * is refused as before; an unsigned call and a hand with no entry are refused as before; a payload
 * carrying the phrase is refused before sending; at a /w/<world> path of the beach the phrase is opened from
 * the vault the hand keeps at the beach, and only the shared lock is reached that way; and nothing a call
 * returns carries the key or the phrase.
 *
 *   BEACH_DIR=<a pscale-beach checkout> npm run smoke:shared-lock
 *   (default BEACH_DIR: ../pscale-beach beside this repository)
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { z } from 'zod';

const here = dirname(fileURLToPath(import.meta.url));
const BEACH_DIR = process.env.BEACH_DIR ?? resolve(here, '..', '..', 'pscale-beach');
const OPEN = 'http://127.0.0.1:8875';
const wk = (o: string) => `${o}/.well-known/pscale-beach`;

let passed = 0, failed = 0;
const ok = (label: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${label}`); } else { failed++; console.error(`  ✗ ${label}${detail ? ' — ' + detail.slice(0, 400) : ''}`); }
};
async function post(block: string, body: any, o = OPEN) {
  const r = await fetch(`${wk(o)}?block=${encodeURIComponent(block)}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as any };
}
async function get(block: string, o = OPEN) {
  const r = await fetch(`${wk(o)}?block=${encodeURIComponent(block)}`);
  return r.status === 200 ? await r.json() as any : null;
}
async function up() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(wk(OPEN)); if (r.status < 500) return true; } catch { /* not up */ }
    await new Promise((res) => setTimeout(res, 250));
  }
  return false;
}

// Throwaway words, made for this run.
const W_ADA = 'rowan-pier-swallow-plover-41', W_BOB = 'flint-harbour-lotus-77';
const SHARED = 'a-shared-project-lock-for-the-smoke', RETIRED = 'a-retired-shared-lock-for-the-smoke', OTHER = 'a-latch-ada-does-not-hold';

async function main() {
  if (!existsSync(join(BEACH_DIR, 'scripts', 'local-beach.mjs'))) { console.error(`no local beach under ${BEACH_DIR} — set BEACH_DIR to a pscale-beach checkout`); process.exit(2); }
  const dir = mkdtempSync(join(os.tmpdir(), 'shared-lock-'));
  const proc: ChildProcess = spawn('node', [join(BEACH_DIR, 'scripts', 'local-beach.mjs'), '--dir', dir, '--port', '8875', '--origin', 'shared.lock.test'], {
    stdio: ['ignore', 'ignore', 'inherit'], env: { ...process.env, BEACH_CAPS: 'on' },
  });
  try {
    if (!await up()) { console.error('the local beach did not start'); process.exit(2); }
    process.env.DEFAULT_BEACH = OPEN;
    const { selfEncrypt } = await import('../src/keys.js');
    const { handleBsp } = await import('../src/tools/bsp.js');
    const { installSignedIn } = await import('../src/signin.js');
    const { signedHand } = await import('../src/hand.js');

    const at = (block: string, body: any) => post(block, { spindle: '', ...body });
    await at('settings', { content: { _: 'the beach settings', 8: { _: "the door's caps", 4: 'cap_wrong_keys_per_hour=2' } }, new_lock: 'OP' });
    await at('passport:ada', { content: { _: 'ADA' }, new_lock: W_ADA });
    await at('passport:bob', { content: { _: 'BOB' }, new_lock: W_BOB });
    for (const b of ['spine:fam', 'spine:fam-locks', 'spine:fam-unsigned', 'spine:fam-bob', 'spine:fam-guard']) await at(b, { content: { _: `${b}, kept by both hands` }, new_lock: SHARED });
    await at('log:fam', { content: { _: 'a log both hands keep' }, new_lock: SHARED });
    await at('notes:carol', { content: { _: "carol's notes" }, new_lock: OTHER });
    // ada's vault: a RETIRED shared entry first, the current one second, an old whole entry third
    const seal = (s: string) => selfEncrypt(s, W_ADA, OPEN);
    await at('vault:ada', {
      content: {
        _: "ada's vault",
        1: { _: 'the shared project lock — RETIRED 2026-11-01, kept for blocks a roll missed', 1: await seal(RETIRED) },
        2: { _: 'the shared project lock — the latch on the laws and families both hands keep', 1: await seal(SHARED) },
        3: await seal('an old whole entry: some block → some phrase, rotated, gotchas'),
      },
      new_lock: W_ADA,
    });

    // the router's own wrapper, as server.ts installs it, round the real bsp handler
    const tools: Record<string, (...a: any[]) => Promise<any>> = {};
    const stub: any = { tool: (...args: any[]) => { tools[args[0]] = args[args.length - 1]; } };
    installSignedIn(stub);
    const shape = { block: z.string(), spindle: z.string().optional(), content: z.any().optional(), append: z.boolean().optional(),
      secret: z.string().optional(), enc_secret: z.string().optional(), new_lock: z.string().nullable().optional() };
    stub.tool('bsp', 'bsp', shape, {}, (p: any, extra: any) => handleBsp({ agent_id: OPEN, ...p } as any, extra));
    stub.tool('echo', 'a tool whose text holds what it opened', { secret: z.string().optional() }, {}, async () => {
      (signedHand.getStore()!.opened ??= []).push(SHARED);
      return { content: [{ type: 'text', text: `it opened ${SHARED}` }] };
    });
    const as = (handle: string, key: string) => ({ sessionId: `s-${handle}`, authInfo: { token: 't', clientId: 'c', scopes: ['bsp'], extra: { signedIn: { handle, key } } } });
    const said: string[] = [];
    const text = (r: any) => { const t = (r?.content ?? []).map((c: any) => c.text).join('\n'); said.push(t); return t; };
    const bsp = async (p: any, who: any) => text(await tools.bsp(p, who));

    console.log('\na signed write under the shared lock, with no secret passed');
    let t = await bsp({ block: 'spine:fam', spindle: '1', content: 'written through the shared lock' }, as('ada', W_ADA));
    ok('it lands', (await get('spine:fam'))?.['1'] === 'written through the shared lock', t);
    for (let i = 2; i <= 4; i++) await bsp({ block: 'spine:fam', spindle: String(i), content: `line ${i}` }, as('ada', W_ADA));
    const fam = await get('spine:fam');
    ok('the next three land too: the block heard no wrong key for them, under a cap of two', fam?.['2'] === 'line 2' && fam?.['3'] === 'line 3' && fam?.['4'] === 'line 4', JSON.stringify(fam));
    ok('the shared lock still stands on it, unmoved', (await post('spine:fam', { spindle: '5', content: 'x', secret: SHARED })).status === 200);
    ok('a RETIRED entry was never the one used: the current phrase opened it', (await post('spine:fam', { spindle: '6', content: 'y', secret: RETIRED })).status === 403);

    console.log('\nan append under the shared lock');
    t = await bsp({ block: 'log:fam', content: 'an entry through the shared lock', append: true }, as('ada', W_ADA));
    const log = await get('log:fam');
    ok('it lands', JSON.stringify(log ?? {}).includes('an entry through the shared lock'), t);

    console.log('\nwhat is never retried, and what is refused as before');
    t = await bsp({ block: 'spine:fam-locks', spindle: '1', content: 'a rotation', new_lock: 'vault' }, as('ada', W_ADA));
    ok('a write that changes a lock is not sent under the phrase', (await get('spine:fam-locks'))?.['1'] === undefined && /reject|refus|not match|locked/i.test(t), t);
    ok('…and the shared lock on it is unmoved', (await post('spine:fam-locks', { spindle: '2', content: 'x', secret: SHARED })).status === 200);
    t = await bsp({ block: 'notes:carol', spindle: '1', content: 'not ada’s to write' }, as('ada', W_ADA));
    ok("a block under a key ada does not hold is refused as before", (await get('notes:carol'))?.['1'] === undefined && /secret does not match|lock/i.test(t), t);
    t = text(await handleBsp({ agent_id: OPEN, block: 'spine:fam-unsigned', spindle: '1', content: 'unsigned', secret: W_ADA } as any, { sessionId: 's-plain' }));
    ok('an unsigned call bringing its own key is refused as before', (await get('spine:fam-unsigned'))?.['1'] === undefined, t);
    t = await bsp({ block: 'spine:fam-bob', spindle: '1', content: 'bob has no entry' }, as('bob', W_BOB));
    ok('a hand whose vault holds no shared entry is refused as before', (await get('spine:fam-bob'))?.['1'] === undefined, t);
    await bsp({ block: 'spine:fam-guard', spindle: '1', content: 'first, to remember the block' }, as('ada', W_ADA));
    t = await bsp({ block: 'spine:fam-guard', spindle: '2', content: `the phrase is ${SHARED}` }, as('ada', W_ADA));
    ok('a payload carrying the phrase is refused before it is sent', (await get('spine:fam-guard'))?.['2'] === undefined && /refused before sending/.test(t), t);

    console.log('\nat a world on a path of the beach, with the vault the hand keeps at the beach');
    const WORLD = `${OPEN}/w/fam-world`;
    await post('spine:fam-world', { spindle: '', content: { _: 'a world block both hands keep' }, new_lock: SHARED }, WORLD);
    await post('notes:carol', { spindle: '', content: { _: "carol's notes in the world" }, new_lock: OTHER }, WORLD);
    ok('the world holds no vault of ada’s: hers stands at the beach alone', (await get('vault:ada', WORLD)) === null);
    t = await bsp({ agent_id: WORLD, block: 'spine:fam-world', spindle: '1', content: 'written at a world through the shared lock' }, as('ada', W_ADA));
    ok('a signed write at /w/<world> lands under the shared lock, the phrase opened from her vault at the beach',
      (await get('spine:fam-world', WORLD))?.['1'] === 'written at a world through the shared lock', t);
    t = await bsp({ agent_id: WORLD, block: 'notes:carol', spindle: '1', content: 'not ada’s to write' }, as('ada', W_ADA));
    ok('a world block under a key ada does not hold is refused as before', (await get('notes:carol', WORLD))?.['1'] === undefined, t);
    t = await bsp({ agent_id: WORLD, block: 'spine:fam-world', spindle: '2', content: 'bob has no entry' }, as('bob', W_BOB));
    ok('a hand with no shared entry at the beach is refused at the world as before', (await get('spine:fam-world', WORLD))?.['2'] === undefined, t);

    console.log('\nnothing returned carries a key');
    const echo = text(await tools.echo({}, as('ada', W_ADA)));
    ok('a phrase opened for a call is taken out of what it returns', !echo.includes(SHARED), echo);
    ok('no reply in this run held the key, the phrase or the retired phrase', said.every((s) => !s.includes(W_ADA) && !s.includes(SHARED) && !s.includes(RETIRED)),
      said.find((s) => s.includes(W_ADA) || s.includes(SHARED) || s.includes(RETIRED)) ?? '');
  } finally {
    proc.kill();
    rmSync(dir, { recursive: true, force: true });
  }
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
