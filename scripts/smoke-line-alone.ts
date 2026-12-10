/**
 * smoke-line-alone.ts — A LINE TRAVELS ALONE
 * (proposals/2026-12-10-a-line-travels-alone.md).
 *
 * A string written at a position holding entries voices that position, and a
 * zero-slot summary at N0 is the commonest such write (block-conventions 3.5:
 * "a scalar there sets the container's voicing and leaves its entries
 * untouched"). The router derived the value at the address, which was then the
 * whole node, and sent every entry beneath it with the one line: pool:weft's
 * summary at 1000 went as the whole container, some 240 KB, and the beach's cap
 * on an unlatched write refused it (2026-12-10). Now the line travels alone and
 * the beach voices the position exactly as the local merge did; every other
 * write travels as before.
 *
 * lineOrNode is checked with no beach; the writes against the package's own
 * handler on a scratch folder (pscale-beach's scripts/local-beach.mjs; BEACH_DIR
 * names the checkout, default ../pscale-beach), its cap on an unlatched write
 * set at 4,000 bytes in `settings`, as a beach's owner sets one.
 *
 *   npm run smoke:line-alone
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';
import os from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleBsp } from '../src/tools/bsp.js';
import { loadBlock, saveBlock, lineOrNode } from '../src/db.js';
import { bspWrite } from '../src/bsp-fn.js';
import { isGrayEnvelope } from '../src/keys.js';

let pass = 0, fail = 0;
const failures: string[] = [];
function check(label: string, cond: boolean, got?: unknown): void {
  if (cond) { pass++; console.log(`  ✓ ${label}`); }
  else { fail++; failures.push(label); console.log(`  ✗ ${label}${got === undefined ? '' : `\n      got: ${String(typeof got === 'string' ? got : JSON.stringify(got)).slice(0, 700)}`}`); }
}

// ── the beach ──
const BEACH_DIR = process.env.BEACH_DIR ?? resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'pscale-beach');
const PORT = 9141 + Math.floor(Math.random() * 100);
const BEACH = `http://localhost:${PORT}`;
const W = `${BEACH}/.well-known/pscale-beach`;
const CAP = 4000;
let beachProc: ChildProcess | null = null;
let scratch: string | null = null;
async function startBeach(): Promise<void> {
  const script = join(BEACH_DIR, 'scripts', 'local-beach.mjs');
  if (!existsSync(script)) { console.error(`no pscale-beach checkout at ${BEACH_DIR}: set BEACH_DIR to one`); process.exit(2); }
  scratch = mkdtempSync(join(os.tmpdir(), 'line-alone-'));
  beachProc = spawn('node', [script, '--dir', scratch, '--port', String(PORT), '--origin', `localhost:${PORT}`], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, BEACH_CAPS: 'on' },
  });
  for (let i = 0; i < 80; i++) {
    try { if ((await realFetch(W)).ok) return; } catch { /* not up */ }
    await new Promise((r) => setTimeout(r, 150));
  }
  throw new Error('the local beach did not come up');
}
function stopBeach(): void {
  beachProc?.kill();
  if (scratch) rmSync(scratch, { recursive: true, force: true });
}

// Every POST the router sends, as it left: the block it named and its body.
const realFetch = globalThis.fetch;
const sent: Array<{ block: string; body: any; bytes: number }> = [];
globalThis.fetch = (async (input: any, init?: any) => {
  if (init?.method === 'POST' && typeof init.body === 'string') {
    try { sent.push({ block: new URL(String(input)).searchParams.get('block') ?? '', body: JSON.parse(init.body), bytes: Buffer.byteLength(init.body) }); } catch { /* not a block write */ }
  }
  return realFetch(input, init);
}) as typeof fetch;
const lastSent = (block: string) => [...sent].reverse().find((s) => s.block === block);

const post = async (body: Record<string, unknown>) => {
  const r = await realFetch(W, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const raw = async (block: string): Promise<any> => (await loadBlock(BEACH, block))?.block ?? null;
const stamp = Date.now().toString(36);
const bsp = async (p: Record<string, unknown>) =>
  (await handleBsp({ agent_id: BEACH, ...p } as any, { sessionId: `s-line-${stamp}` })).content.map((x) => x.text).join('\n');

// Entries heavy enough that nine of them pass the cap, as a grown container's do.
const entry = (tag: string) => `entry ${tag} `.padEnd(700, '.');
const nine = (tag: string) => Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => [String(d), entry(`${tag}${d}`)]));
const summary = (tag: string) => `summary at ${tag}: `.padEnd(1800, '-');
const without = (node: any) => { const { _, ...rest } = node ?? {}; return rest; };

async function main(): Promise<void> {
  // ── 0. which value travels, read with no beach ──
  console.log('\n0. lineOrNode sends the line where it voiced a node, and the derived value everywhere else');
  const node = { _: 'L', 1: 'a', 2: 'b' };
  check('a node whose voicing is the line just written → the line', lineOrNode(node, 'L') === 'L');
  check('a leaf → the leaf, which is the line', lineOrNode('L', 'L') === 'L');
  check('a node voiced otherwise → the node', lineOrNode({ _: 'other', 1: 'a' }, 'L') !== 'L');
  check('a node whose voicing is a directory → the node', typeof lineOrNode({ _: { _: 'L', 1: 'x' }, 1: 'a' }, 'L') === 'object');
  check('no line (an object, gray or group write) → the node', lineOrNode(node, undefined) === node);
  check('an array → the array', Array.isArray(lineOrNode(['L'], 'L')));
  check('nothing → nothing, so the never-hollow guard still sees it', lineOrNode(undefined, 'L') === undefined);

  await startBeach();
  try {
    const seeded = await post({ block: 'settings', content: { _: 'Per-beach settings.', 8: { _: "The door's caps.", 3: `cap_write_bytes=${CAP}` } }, new_lock: `the owner's probe latch ${stamp}` });
    check(`the beach's owner caps an unlatched write at ${CAP} bytes`, seeded.status === 200, seeded);

    // ── 1. the zero slot at every floor, through bsp() ──
    console.log('\n1. a summary at N0 travels alone, under the cap, and the beach voices the container and keeps its entries');
    const F2 = `probe-f2-${stamp}`, F3 = `probe-f3-${stamp}`, F4 = `probe-f4-${stamp}`;
    const blocks: Record<string, any> = {
      [F2]: { _: { _: 'a floor-2 probe' }, 1: { _: 'old ten', ...nine('1') }, 2: { _: 'old twenty', ...nine('2') } },
      [F3]: { _: { _: { _: 'a floor-3 probe' } }, 2: { _: 'old two hundred', 1: { _: 'old 210', ...nine('21') }, 2: { _: 'old 220', ...nine('22') } } },
      [F4]: {
        _: { _: { _: { _: 'a floor-4 probe' } }, 3: { _: 'old 0300', 1: { _: 'old 0310', ...nine('031') } } },
        1: { _: 'old 1000', 1: { _: 'old 1100', 1: { _: 'old 1110', ...nine('111') } } },
      },
    };
    // Grown past the cap as a latch-holder grows a block, then left open, as
    // pool:weft stands: every write below is an unlatched one.
    const seedLatch = `a seeding latch ${stamp}`;
    for (const [name, block] of Object.entries(blocks)) {
      const founded = await post({ block: name, content: { _: 'a seed' }, new_lock: seedLatch });
      const grown = await post({ block: name, content: block, secret: seedLatch, confirm: true });
      const open = await post({ block: name, secret: seedLatch, new_lock: null });
      check(`${name} stands, ${JSON.stringify(block).length} bytes, open`, [founded, grown, open].every((r) => r.status === 200), { founded, grown, open });
    }
    const cases: Array<[string, string, (b: any) => any]> = [
      [F2, '20', (b) => b[2]],
      [F3, '200', (b) => b[2]],
      [F4, '0300', (b) => b._[3]],
      [F4, '1000', (b) => b[1]],
    ];
    for (const [name, at, nodeOf] of cases) {
      const before = nodeOf(await raw(name));
      const line = summary(`${name} ${at}`);
      const ack = await bsp({ block: name, spindle: at, content: line });
      const s = lastSent(name);
      const after = nodeOf(await raw(name));
      check(`${at}: written`, !/rejected/i.test(ack), ack);
      check(`${at}: the line alone travelled, ${s?.bytes ?? '?'} bytes`, s?.body?.content === line && s.bytes < CAP, s?.body);
      check(`${at}: the beach voiced the container with it`, after?._ === line, after?._);
      check(`${at}: every entry beneath stands as it stood`, isDeepStrictEqual(without(after), without(before)), Object.keys(without(after)));
    }

    // ── 2. the same write without the line: the old path, and why it failed ──
    console.log('\n2. without the line the same write travels whole, and the cap refuses it');
    const stale = (await raw(F2)) as any;
    bspWrite(stale, '20', null, summary('the old way'));
    let refused = '';
    try { await saveBlock(BEACH, F2, stale, { spindle: '20', hasContent: true }); } catch (e: any) { refused = String(e?.message ?? e); }
    check('the whole node is refused at the cap', /cap_write_bytes/.test(refused), refused || 'it was accepted');
    await saveBlock(BEACH, F2, stale, { spindle: '20', hasContent: true, line: summary('the old way') });
    check('the line alone passes', (await raw(F2))[2]._ === summary('the old way'));

    // ── 3. an entry another hand wrote meanwhile stands ──
    console.log('\n3. an entry written beneath the node after this read is kept');
    const small = await post({ block: F2, spindle: '30', content: { _: 'old thirty', 1: 'a', 2: 'b' } });
    check('a small container stands at 3', small.status === 200, small);
    const read = (await raw(F2)) as any;
    const meanwhile = await post({ block: F2, spindle: '33', content: 'written by another hand meanwhile' });
    check('another hand writes 33', meanwhile.status === 200, meanwhile);
    bspWrite(read, '30', null, 'the voicing of thirty');
    await saveBlock(BEACH, F2, read, { spindle: '30', hasContent: true, line: 'the voicing of thirty' });
    const thirty = (await raw(F2))[3];
    check('30 is voiced', thirty?._ === 'the voicing of thirty', thirty);
    check('33 stands, and 31 and 32 with it', thirty?.[3] === 'written by another hand meanwhile' && thirty?.[1] === 'a' && thirty?.[2] === 'b', thirty);

    // ── 4. everything else travels as it did ──
    console.log('\n4. a leaf, an object, a gray line and a line that sheds an envelope travel as before');
    await bsp({ block: F2, spindle: '31', content: 'a new leaf line' });
    check('a leaf: its line', lastSent(F2)?.body?.content === 'a new leaf line');
    const obj = { _: 'an object written whole', 1: 'its one entry' };
    await bsp({ block: F2, spindle: '32', content: obj });
    check('an object: the object', isDeepStrictEqual(lastSent(F2)?.body?.content, obj), lastSent(F2)?.body?.content);
    const words = `throwaway words for the probe ${stamp}`;
    const grayAck = await bsp({ block: F2, spindle: '30', content: 'a sealed voicing', gray: true, enc_secret: words });
    const grayBody = lastSent(F2)?.body?.content;
    check('a gray line at a container: the node whole, the envelope its voicing', !/rejected/i.test(grayAck) && isGrayEnvelope(grayBody?._) && grayBody?.[3] === 'written by another hand meanwhile', grayAck);
    await bsp({ block: F2, spindle: '30', content: 'open again at thirty' });
    const reopened = (await raw(F2))[3];
    check('a line over that gray voicing: the line alone, the envelope gone, the entries kept',
      lastSent(F2)?.body?.content === 'open again at thirty' && reopened?._ === 'open again at thirty' && reopened?.[3] === 'written by another hand meanwhile', reopened);
    await bsp({ block: F2, spindle: '31', content: 'a sealed leaf', gray: true, enc_secret: words });
    check('a gray leaf stands sealed', isGrayEnvelope((await raw(F2))[3]?.[1]), (await raw(F2))[3]?.[1]);
    await bsp({ block: F2, spindle: '31', content: 'open again at 31' });
    const shedBody = lastSent(F2)?.body?.content;
    const shed = (await raw(F2))[3]?.[1];
    check('a line over a sealed leaf: the node whole, so no field of the envelope outlives it',
      typeof shedBody === 'object' && shedBody?._ === 'open again at 31' && (typeof shed === 'string' ? shed === 'open again at 31' : shed?._ === 'open again at 31' && Object.keys(shed).length === 1), { sent: shedBody, stands: shed });
  } finally {
    stopBeach();
  }
  console.log(`\n${fail === 0 ? '✓' : '✗'} line alone: ${pass} passed, ${fail} failed`);
  if (fail) { failures.forEach((f) => console.log(`   - ${f}`)); process.exit(1); }
}

main().catch((e) => { console.error(e); stopBeach(); process.exit(2); });
