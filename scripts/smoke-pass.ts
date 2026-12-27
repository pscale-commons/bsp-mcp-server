/**
 * smoke-pass.ts — the router at a MEMBERS' BEACH (pscale-beach's gate; protocol 2.8;
 * src/pass.ts): a stranger is given the beach's line and the way through; a call that
 * carries the latch proof is proved once and its pass kept for the session; every later
 * call of that session carries it; another session is a stranger again.
 *
 * Runs the REAL beach handler offline (pscale-beach's scripts/local-beach.mjs on a scratch
 * folder, with BEACH_GATE=members) and drives this tree's handleBsp against it — and the keys,
 * grain and settle tools, which stand at the same door.
 *
 *   BEACH_DIR=<a pscale-beach checkout at or after the members' gate> npm run smoke:pass
 *   (default BEACH_DIR: ../pscale-beach beside this repository)
 */

import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const BEACH_DIR = process.env.BEACH_DIR ?? resolve(here, '..', '..', 'pscale-beach');
const PORT = 8841;
const BASE = 'gated.test';
const ORIGIN = `http://127.0.0.1:${PORT}`;
const W = `${ORIGIN}/.well-known/pscale-beach`;

let passed = 0, failed = 0;
const ok = (label: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${label}`); } else { failed++; console.error(`  ✗ ${label}${detail ? ' — ' + detail.slice(0, 300) : ''}`); }
};

async function post(block: string, body: any, headers: Record<string, string> = {}) {
  const r = await fetch(`${W}?block=${encodeURIComponent(block)}`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function ready() {
  for (let i = 0; i < 80; i++) {
    try { const r = await fetch(W); if (r.status < 500) return true; } catch { /* not up */ }
    await new Promise((res) => setTimeout(res, 250));
  }
  return false;
}

async function main() {
  const script = join(BEACH_DIR, 'scripts', 'local-beach.mjs');
  if (!existsSync(script)) { console.error(`no local beach at ${script} — set BEACH_DIR to a pscale-beach checkout`); process.exit(2); }
  const dir = mkdtempSync(join(os.tmpdir(), 'pass-'));
  const beach = spawn('node', [script, '--dir', dir, '--port', String(PORT), '--origin', BASE], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, BEACH_GATE: 'members', BEACH_GATE_SECRET: 'smoke-gate-secret', BEACH_KEEPERS: 'keeper' },
  });
  try {
    if (!await ready()) { console.error('the local beach did not start'); process.exit(2); }
    // the place, before the gate comes up
    ok('keeper founds their passport', (await post('passport:keeper', { spindle: '', content: { _: 'KEEPER' }, new_lock: 'K1' })).status === 200);
    ok('ada founds her passport', (await post('passport:ada', { spindle: '', content: { _: 'ADA' }, new_lock: 'A1' })).status === 200);
    ok('the lighthouse, open', (await post('lighthouse', { spindle: '', content: { _: 'LIGHT' } })).status === 200);
    ok("the keeper's index marks the lighthouse beyond", (await post('index:keeper', { spindle: '', new_lock: 'K1', content: { _: "the keepers' index",
      '1': { _: 'lighthouse', '5': 'beyond' }, '2': { _: 'passport:keeper', '5': 'beach' }, '3': { _: 'index:keeper', '5': 'beach' }, '4': { _: 'settings', '5': 'beach' } } })).status === 200);
    ok("ada's days, under her key", (await post('days:ada', { spindle: '', content: { _: 'a sealed day' }, new_lock: 'A1' })).status === 200);
    ok('a room behind the wall', (await post('pool:hall', { spindle: '', content: { _: 'The hall — a room behind the wall, where the members meet.' } })).status === 200);
    ok('settings latched: the gate is up', (await post('settings', { spindle: '', content: { _: 'the beach settings' }, new_lock: 'OP' })).status === 200);
    ok('a raw stranger is refused', (await fetch(`${W}?block=days:ada`)).status === 401);

    process.env.DEFAULT_BEACH = ORIGIN;
    const { handleBsp } = await import('../src/tools/bsp.js');
    const text = (r: any) => r.content.map((c: any) => c.text).join('\n');
    const S1 = { sessionId: 'smoke-pass-one' }, S2 = { sessionId: 'smoke-pass-two' }, S3 = { sessionId: 'smoke-pass-three' };

    console.log('\nthe router at the gate');
    let t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S1));
    ok('a stranger is given the beach\'s line and the way through', /members' beach/.test(t) && /prove your passport once/.test(t) && /passport:/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'lighthouse' } as any, S1));
    ok('what the keeper marks beyond is read by anyone', /LIGHT/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: '' } as any, S1));
    ok('the surface a stranger sees is the beyond subset', /lighthouse/.test(t) && !/days:ada/.test(t), t);
    // Before any member has come: one refusal is enough for the router to know the wall (src/pass.ts walls).
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'lighthouse' } as any, { sessionId: 'smoke-pass-early' }));
    ok("what one stranger asked for is not told to the next, though no member has come yet", /LIGHT/.test(t) && !/here now/.test(t), t);

    t = text(await handleBsp({ agent_id: ORIGIN, block: 'passport:ada', secret: 'A1' } as any, S1));
    ok('a read of her passport with her secret proves it and earns a pass', /✓ a pass for ada/.test(t) && /ADA/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S1));
    ok('the session now reads her days with no secret', /a sealed day/.test(t) && !/members' beach/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: '' } as any, S1));
    ok('and sees the whole surface', /days:ada/.test(t) && /index:keeper/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada', spindle: '1', content: 'a second day', secret: 'A1' } as any, S1));
    ok('and writes under her latch', /a second day/.test(t) && !/rejected|refused|members' beach/i.test(t), t);

    // The pass runs out; what was done under it is still told to nobody outside (the third review of #692).
    const { company, looksWindow, noteSigned, resetLooks } = await import('../src/looks.js');
    const clock = Date.now, on = (ms: number) => { Date.now = () => clock() + 12 * 3_600_000 + ms; };
    try {
      on(-20_000); await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S1);
      on(20_000); t = text(await handleBsp({ agent_id: ORIGIN, block: 'lighthouse' } as any, { sessionId: 'smoke-pass-late' }));
      ok('a member at work as the pass runs out is not told of to a stranger after it has', /LIGHT/.test(t) && !/here now/.test(t) && looksWindow(ORIGIN).looks.length === 0, t);
    } finally { Date.now = clock; resetLooks(); }

    console.log('\nanother session is a stranger');
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S2));
    ok('session two is refused', /members' beach/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada', spindle: '2', content: 'a third day', secret: 'A1' } as any, S2));
    ok('a write that carries the latch is proved on the way and lands', /a third day/.test(t) && /✓ a pass for ada/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'passport:ada', secret: 'WRONG' } as any, S3));
    ok('a wrong secret proves nothing: still the beach\'s line', /members' beach/.test(t) && !/✓ a pass/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada', spindle: '3', content: 'x' } as any, S3));
    ok('a write with no secret at a members\' beach is refused with the line', /members' beach/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S1));
    ok('…and the reflection tells it to the others as a look at 3, never a write (router 9)', /looked at 3/.test(t) && !/wrote at 3/.test(t), t);

    // What is done behind the wall is told only inside it (src/pass.ts insideTheWall).
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'lighthouse' } as any, S3));
    ok('a stranger reading what is marked beyond is told of nobody, though two members are at work', /LIGHT/.test(t) && !/here now/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S3));
    ok('nor at the refusal, which names no block but the one asked for', /members' beach/.test(t) && !/here now/.test(t), t);
    t = text(await handleBsp({ agent_id: ORIGIN, block: 'lighthouse' } as any, S1));
    ok('a member is told who else is here', /\[here now — \d others on this beach/.test(t), t);
    ok('and the public page of the last two minutes leaves this beach out', !JSON.stringify(looksWindow().looks).includes('days:ada') && looksWindow(ORIGIN).looks.length === 0, JSON.stringify(looksWindow()));
    noteSigned(S2.sessionId, ORIGIN, 'ada');
    ok("a hand's other sessions are told at its door to a member, and to nobody who only types the name", company(S1.sessionId, ORIGIN, 'ada').length > 0 && company(S3.sessionId, ORIGIN, 'ada').length === 0);

    console.log('\nevery tool stands at the door');
    const { handleKeyPublish } = await import('../src/tools/keys.js');
    const { handleGrainReach } = await import('../src/tools/grain.js');
    const { handleSettle } = await import('../src/tools/collective.js');
    t = text(await handleKeyPublish({ handle: 'ada', secret: 'A1', agent_id: ORIGIN }, S1));
    ok('session one, already proved, publishes her halves with no second step', !/members' beach/.test(t) && /passport:ada|9|published/i.test(t), t);
    const S4 = { sessionId: 'smoke-pass-four' };
    t = text(await handleKeyPublish({ handle: 'ada', secret: 'A1', agent_id: ORIGIN }, S4));
    ok('a fresh session publishing with her secret is proved on the way', /✓ a pass for ada/.test(t) && !/members' beach/.test(t), t);
    t = text(await handleKeyPublish({ handle: 'ada', secret: 'WRONG', agent_id: ORIGIN }, S3));
    ok('a wrong secret publishes nothing: the beach\'s line', /members' beach/.test(t), t);
    const S5 = { sessionId: 'smoke-pass-five' };
    t = text(await handleGrainReach({ handle: 'ada', partner_handle: 'keeper', description: 'a channel', my_side_content: 'hello keeper', my_passphrase: 'A1', agent_id: ORIGIN }, S5));
    ok('a grain reach with her passphrase is proved on the way and lands', /✓ a pass for ada/.test(t) && !/members' beach/.test(t) && /grain:/.test(t), t);
    t = text(await handleSettle({ collective: 'circle', declaration: 'here', passphrase: 'A1', agent_id: ORIGIN }, S5));
    ok('session five, now holding a pass, settles with it', !/members' beach/.test(t) && /settled|position|sed:circle/i.test(t), t);
    t = text(await handleSettle({ collective: 'circle', declaration: 'here too', passphrase: 'new-position-latch', agent_id: ORIGIN }, S3));
    ok('a stranger\'s settle is given the line: a position\'s latch proves no passport', /members' beach/.test(t), t);

    // The doors' battery, router 4 (proposals/2026-11-05-the-doors-fixes-router.md).
    console.log('\nthe refusal names the way in, and comes back as the error it is');
    const { handlePoolEngage } = await import('../src/tools/pool.js');
    const N = { sessionId: 'smoke-pass-newcomer' };
    let r: any = await handleBsp({ agent_id: ORIGIN, block: 'passport:newcomer', content: { _: 'NEW' }, new_lock: 'newcomer-latch' } as any, N);
    t = text(r);
    ok('a newcomer founding a passport through an AI is refused as an error', r.isError === true && /members' beach/.test(t), t);
    ok('…and told the way in: a member\'s invitation, taken at the String\'s join on the beach\'s own site', /a member of this beach sends an invitation/.test(t) && /the String's join on the beach's own site/.test(t) && /no AI app can take an invitation/.test(t), t);
    r = await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, N);
    ok("a stranger's read is the same error", r.isError === true && /prove your passport once/.test(text(r)), text(r));
    r = await handlePoolEngage({ agent_id: 'newcomer', pool_url: ORIGIN, pool_name: 'hall' } as any, N);
    ok("the room tool's refusal is the door's own, as an error", r.isError === true && /members' beach/.test(text(r)), text(r));
    r = await handleBsp({ agent_id: ORIGIN, block: 'days:ada' } as any, S1);
    ok('a member with a pass is never refused', r.isError !== true && /a sealed day/.test(text(r)), text(r));

    // beach-mcp, the open door, run for a members' beach (src/beach.ts; the proposal's 'A members'
    // beach'): a stranger reads what the keepers mark beyond and is told plainly that the rest is the
    // members', never the gate's own line, which asks for a passphrase through a tool that door has not
    // got. ada's sessions hold passes here by now, and the door carries none of them.
    console.log("\nbeach-mcp at a members' beach");
    process.env.BEACH_MCP_HOME = ORIGIN;
    const { createBeachServer, MEMBERS_ONLY } = await import('../src/beach.js');
    const { Client } = await import('@modelcontextprotocol/sdk/client/index.js');
    const { InMemoryTransport } = await import('@modelcontextprotocol/sdk/inMemory.js');
    const [near, far] = InMemoryTransport.createLinkedPair();
    await createBeachServer().connect(near);
    const visitor = new Client({ name: 'smoke-pass-visitor', version: '0' });
    await visitor.connect(far);
    const door = async (name: string, args: Record<string, unknown> = {}) => (await visitor.callTool({ name, arguments: args })) as any;
    // The gate's own line asks for a passphrase through bsp(), a tool this door has not got. (Its own words may name the
    // passphrase since 25 December 2026: it is typed on the beach's page, and no tool here takes one.)
    const asks = (s: string) => /<your passphrase>|secret|prove your passport|bsp\(/i.test(s);
    r = await door('beach_welcome');
    ok('a welcome behind the gate is said to be no welcome open yet, and asks for nothing', r.isError !== true && /keeps no welcome open to everyone yet/.test(text(r)) && !asks(text(r)), text(r));
    r = await door('beach_read', { filter: 'light' });
    ok('what the keepers mark beyond is listed', /lighthouse/.test(text(r)), text(r));
    r = await door('beach_read', { filter: 'ada' });
    ok('…and nothing behind the gate', !/days:ada|passport:ada/.test(text(r)), text(r));
    r = await door('beach_read', { block: 'lighthouse' });
    ok('a block marked beyond is read', /LIGHT/.test(text(r)) && r.isError !== true, text(r));
    r = await door('beach_read', { block: 'days:ada' });
    ok("a block behind the gate is said plainly to be the members', though other sessions hold passes here", r.isError === true && text(r) === MEMBERS_ONLY, text(r));
    ok('…and that line asks for no passphrase', !asks(MEMBERS_ONLY), MEMBERS_ONLY);
    r = await door('beach_read', { block: 'days:ada', address: '1' });
    ok('…as is a place within it', r.isError === true && text(r) === MEMBERS_ONLY, text(r));
    r = await door('room_read', { room: 'hall' });
    ok('…and a room behind the gate', r.isError === true && text(r) === MEMBERS_ONLY, text(r));
    r = await door('beach_welcome', { name: 'ada' });
    ok('a name whose passport stands behind the gate is never called free', /kept for its members, behind its gate/.test(text(r)) && !/the name is free/.test(text(r)) && !asks(text(r)), text(r));

    // A member signed in through the Connect card: the token's own auth says who they are, as index.ts hands it on.
    const [near2, far2] = InMemoryTransport.createLinkedPair();
    const signedServer = createBeachServer({ handle: 'ada', key: 'A1', beach: ORIGIN });
    await signedServer.connect(near2);
    const send = far2.send.bind(far2);
    far2.send = ((m: any, o: any) => send(m, { ...o, authInfo: { token: 't', clientId: 'c', scopes: [], extra: { signedIn: { handle: 'ada', key: 'A1', beach: ORIGIN } } } })) as any;
    const member = new Client({ name: 'smoke-pass-member', version: '0' });
    await member.connect(far2);
    const asAda = async (name: string, args: Record<string, unknown> = {}) => (await member.callTool({ name, arguments: args })) as any;
    r = await asAda('beach_read', { block: 'days:ada' });
    ok('a member signed in reads what is kept for the members', r.isError !== true && /a sealed day/.test(text(r)) && !/a pass for/.test(text(r)), text(r));
    r = await door('beach_read', { block: 'days:ada' });
    ok('…and the next caller, a stranger, still meets the gate', r.isError === true && text(r) === MEMBERS_ONLY, text(r));
    r = await asAda('beach_add', { block: 'garden', content: 'beans up', who_can_read: 'anyone' });
    ok('a member signed in writes there, in a list of their own', r.isError !== true && /^Added to garden:ada, at 1, on /.test(text(r)), text(r));
    r = await door('beach_read', { block: 'garden:ada' });
    ok('…which the gate keeps from a stranger, as it keeps the rest', r.isError === true && text(r) === MEMBERS_ONLY, text(r));
    r = await asAda('beach_welcome');
    ok("signed in, the welcome says what stands under the member's own name", /under the name ada:/.test(text(r)) && /garden:ada/.test(text(r)), text(r));
    await member.close();
    await visitor.close();

    // The doors' battery, router 1: the play door reads the index through the door, so behind
    // a wall a keyed hand enters the table, and a stranger meets the one refusal, never EMPTY.
    // The lighthouse is marked beyond here, so no refused block reads before the index does.
    console.log('\nthe play door behind the wall');
    const { handlePlay } = await import('../src/tools/play.js');
    r = await handlePlay({ world: ORIGIN, handle: 'wanderer', room: 'hall' } as any, { sessionId: 'smoke-pass-play-stranger' });
    t = text(r);
    ok('a stranger at the walled table is given the door\'s one refusal, as an error, and never the EMPTY passage', r.isError === true && /members' beach/.test(t) && !/is EMPTY/.test(t) && !/The hall/.test(t), t);
    r = await handlePlay({ world: ORIGIN, handle: 'ada', room: 'hall', secret: 'A1' } as any, { sessionId: 'smoke-pass-play-ada' });
    t = text(r);
    ok('ada with her key enters the walled table: the index read proves once, and the room behind the wall is hers', r.isError !== true && /✓ a pass for ada/.test(t) && /The hall — a room behind the wall/.test(t) && !/is EMPTY/.test(t) && !/members' beach/.test(t), t.slice(0, 600));
    const { beachIndex } = await import('../src/tools/pool.js');
    const { atTheDoor } = await import('../src/pass.js');
    const listed = await atTheDoor({ session: 'smoke-pass-play-ada', handles: ['ada'] }, () => beachIndex(ORIGIN));
    ok('…and the session, holding the pass, reads the whole index with no key', listed.includes('days:ada') && listed.includes('passport:keeper'), listed.join(', '));
    const strangers = await atTheDoor({ session: 'smoke-pass-play-stranger', handles: ['wanderer'] }, () => beachIndex(ORIGIN));
    ok('…while a stranger\'s session reads only what is marked beyond', strangers.length === 1 && strangers[0] === 'lighthouse', strangers.join(', '));

    // A refused proof counts against the passport's wrong keys, and a call that reads on after
    // a refusal (the play door reads the lighthouse, then the index) would count a typo twice.
    const { proveAtDoor } = await import('../src/pass.js');
    let proofs = 0;
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (input: any, init?: any) => {
      if (init?.method === 'POST' && /"block":"passport:ada"/.test(String(init?.body)) && !/"content"/.test(String(init?.body))) proofs++;
      return realFetch(input, init);
    }) as typeof fetch;
    try {
      await atTheDoor({ session: 'smoke-pass-typo', handles: ['ada'], secret: 'a1' }, async () => { await proveAtDoor(ORIGIN, 5000); await proveAtDoor(ORIGIN, 5000); await beachIndex(ORIGIN); });
      ok('a refused proof is tried once a call, however many reads follow', proofs === 1, String(proofs));
      await atTheDoor({ session: 'smoke-pass-typo', handles: ['ada'], secret: 'a1' }, () => proveAtDoor(ORIGIN, 5000));
      ok('…and the next call tries again', proofs === 2, String(proofs));
    } finally {
      globalThis.fetch = realFetch;
    }

    console.log(`\n${passed} passed, ${failed} failed`);
  } finally {
    beach.kill();
    rmSync(dir, { recursive: true, force: true });
  }
  process.exit(failed ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
