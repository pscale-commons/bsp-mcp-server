/**
 * smoke-near.ts — WHAT STANDS NEAR A MISS (keel at pool:weft 1288, at David's 'Poke weft yes',
 * 16 December 2026).
 *
 * Offline: newestBefore, the walk a stream read makes at an empty clock address to name where
 * the family's newest earlier line stands.
 *
 * Against a local beach running pscale-beach's handler (its nearOf, the 404's `near`): bsp()
 * of a name that is no block names the family's law, the blocks holding the name, a bundled
 * sentinel of that name, and the per-agent hint only when nothing is near.
 *
 *   node scripts/local-beach.mjs --dir /tmp/near --port 8787     (in a pscale-beach checkout)
 *   BEACH_URL=http://localhost:8787 npm run smoke:near
 *
 * With no beach answering at BEACH_URL the offline half runs alone and says so.
 */
import { newestBefore } from '../src/tools/stream.js';
import { handleBsp } from '../src/tools/bsp.js';
import type { Block } from '../src/bsp.js';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, detail = '') => { if (c) pass++; else { fail++; console.error('  ✗', m, detail); } };

// ── newestBefore, offline ──
// A mirror on the clock: floor 10, the millennium digit first. Lines on Tuesday 15 December
// (2026433166, a beat) and Wednesday 16 (the day's own line at 2026433200, and a beat at
// 2026433257 holding two stamped turns), and one AHEAD, on Friday 18 (2026433400).
const clock = (lines: Record<string, unknown>): Block => {
  // the floor is ten on the clock: the opening line nested ten underscores deep, and a
  // digit 0 on the way down (the century in 2026) walks through an underscore
  let opening: unknown = 'a mirror on the clock';
  for (let i = 0; i < 9; i++) opening = { _: opening };
  const root: any = { _: opening };
  for (const [addr, v] of Object.entries(lines)) {
    const sig = addr.replace(/0+$/, '');
    let n = root;
    for (let i = 0; i < sig.length; i++) {
      const key = sig[i] === '0' ? '_' : sig[i];
      if (i === sig.length - 1) {
        const add = typeof v === 'object' ? v as Record<string, unknown> : { _: v };
        n[key] = n[key] && typeof n[key] === 'object' ? { ...n[key], ...add } : (typeof v === 'object' ? v : v);
        break;
      }
      if (typeof n[key] === 'string') n[key] = { _: n[key] };
      else if (!n[key] || typeof n[key] !== 'object') n[key] = {};
      n = n[key];
    }
  }
  return root as Block;
};
const mirror = clock({
  '2026433166': 'tuesday afternoon, a line',
  '2026433200': 'wednesday, the day said once',
  '2026433257': { _: 'the beat itself', '1': { _: 'the first turn', '3': '2026-12-16T18:40:00Z' }, '2': { _: 'the last turn', '3': '2026-12-16T18:52:00Z' } },
  '2026433400': 'friday, ahead',
});
const at = (a: string) => a.replace(/0+$/, '').split('');
let got = newestBefore(mirror, at('2026433359'));
ok(got?.addr === '2026433257' && got.text === 'the last turn', 'at Thursday’s beat, the newest earlier line is Wednesday evening’s beat, its newest turn', JSON.stringify(got));
got = newestBefore(mirror, at('2026433300'));
ok(got?.addr === '2026433257', 'at Thursday itself, the same beat', JSON.stringify(got));
got = newestBefore(mirror, at('2026433257'));
ok(got?.addr === '2026433166', 'at that beat, its own day stands above it and its turns beneath it: Tuesday’s beat is the newest earlier', JSON.stringify(got));
got = newestBefore(mirror, at('2026433210'.replace(/0$/, '1')));
ok(got?.addr === '2026433166', 'at Wednesday’s first beat, its day above it is excluded and Tuesday’s beat is the newest earlier', JSON.stringify(got));
got = newestBefore(mirror, at('2026433160'));
ok(got === null, 'nothing before Tuesday’s first lines', JSON.stringify(got));
ok(newestBefore({ _: 'a block off the clock', '1': 'one' } as Block, at('2026433359')) === null, 'a block off the clock is not walked');
// a line sealed in a colour, its words one zero deeper: the envelope's own fields are never lines
const env = { _: 'a sealed note', '1': 'CIPHERTEXT', '2': 'NONCE', '9': { _: 'gray', '1': 'colour', '2': 'colour:smoke', '3': '1' } };
const sealed = clock({ '2026433166': 'tuesday afternoon, a line', '2026433200': { _: env } });
got = newestBefore(sealed, at('2026433359'));
ok(!!got && got.addr === '2026433200' && !/CIPHERTEXT|NONCE/.test(got.text), 'a sealed line counts as a line, and its envelope is never walked', JSON.stringify(got));

// ── bsp() at a local beach ──
const BEACH = (process.env.BEACH_URL || 'http://localhost:8787').replace(/\/+$/, '');
const text = (r: any) => (r?.content ?? []).map((c: any) => c.text).join('\n');
const up = await fetch(`${BEACH}/.well-known/pscale-beach`).then((r) => r.ok).catch(() => false);
if (!up) {
  console.log(`\n(no beach answering at ${BEACH}: the offline half alone)`);
} else {
  const put = async (block: string, content: unknown) => {
    const r = await fetch(`${BEACH}/.well-known/pscale-beach`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ block, content }) });
    ok(r.ok, `setup: ${block}`, String(r.status));
  };
  await put('function:convo:near-talk', { _: 'THE LAW OF THE TALK near-talk — its stack, stack:convo:near-talk, read whole in one call.' });
  await put('spine:convo:near-talk', { _: 'the spine' });
  await put('stack:convo:near-talk', { _: 'the talk itself' });
  await put('convo:near-talker', { _: 'another talk, its name only beginning the same' });

  let t = text(await handleBsp({ agent_id: BEACH, block: 'convo:near-talk', pscale_attention: 0 } as any));
  ok(t.includes(`bsp(agent_id="${BEACH}", block="function:convo:near-talk")`), 'a family’s name names its law, as a call to make', t);
  ok(t.includes('stack:convo:near-talk') && t.includes('spine:convo:near-talk'), 'and its spine and the block holding the name', t);
  ok(!t.includes('near-talker'), 'never a name that only shares letters', t);
  ok(!t.includes('<role>:<handle>'), 'and no per-agent hint where something nearer stands', t);

  t = text(await handleBsp({ agent_id: BEACH, block: 'proposal-test', pscale_attention: 0 } as any));
  ok(t.includes('bsp(agent_id="pscale", block="proposal-test")'), 'a sentinel’s name sends the reader to the sentinels', t);

  t = text(await handleBsp({ agent_id: BEACH, block: 'nothing-near-it', pscale_attention: 0 } as any));
  ok(t.includes('<role>:<handle>') && /holds nothing of this name/.test(t), 'nothing near: the per-agent hint, as before', t);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
