/**
 * smoke-handle-surface.ts — a bare handle with no block lists the handle's blocks.
 *
 * bsp(agent_id="<handle>") with no block used to read a block named ":<handle>",
 * which never stands, so "what has this person moved lately" (a game's board
 * line, an answer, a day's line) had no one-call answer through the tool
 * (proposals/2026-12-01-a-handle-is-its-blocks.md). The surface is read off the
 * beach's index alone; this checks the formatter on a made-up index, offline:
 * the ':' boundary, the names that end with a handle but are not its own, the
 * order by last write, the MIRROR mark, the claim line, the empty case, the cut.
 *
 * Run: npm run smoke:handle-surface
 */

import { formatHandleSurface } from '../src/tools/bsp.js';
import type { BeachIndex } from '../src/db.js';

let failed = 0;
const check = (what: string, ok: boolean, got?: string) => {
  if (ok) { console.log(`  ok   ${what}`); return; }
  failed++;
  console.log(`  FAIL ${what}${got ? `\n${got}` : ''}`);
};

const idx: BeachIndex = {
  origin: 'beach.example.org',
  blocks: [
    'spine:ghost-racer', 'ghost-racer:Moha msk', 'ghost-racer:msk', 'ghost-racer:happyseaurchin',
    'spine:now', 'now:happyseaurchin', 'history:happyseaurchin', 'passport:happyseaurchin',
    'liquid:pool:ghost-racer', 'tree:now:happyseaurchin', 'archive:history:happyseaurchin',
    'pool:happyseaurchin', 'old:happyseaurchin',
  ],
  bytes: { 'ghost-racer:happyseaurchin': 285, 'history:happyseaurchin': 2436115 },
  touched: {
    'ghost-racer:Moha msk': '2026-12-01T17:05:41.757Z',
    'ghost-racer:msk': '2026-11-30T09:00:00.000Z',
    'ghost-racer:happyseaurchin': '2026-12-01T17:05:37.300Z',
    'now:happyseaurchin': '2026-12-01T16:30:42.985Z',
    'history:happyseaurchin': '2026-12-01T17:07:52.173Z',
    'passport:happyseaurchin': '2026-11-26T10:00:00.000Z',
    'pool:happyseaurchin': '2026-12-01T14:24:12.456Z',
    'tree:now:happyseaurchin': '2026-12-01T17:30:00.000Z',
  },
};

console.log('a handle with a passport');
const hsu = formatHandleSurface('happyseaurchin', idx);
const rows = hsu.split('\n').filter((l) => l.startsWith('    • '));
check('the URL is named whole, scheme and all', hsu.startsWith('[handle "happyseaurchin" @ https://beach.example.org] 6 blocks'), hsu);
check('its own blocks only: no liquid:, tree: or archive: copy', !/liquid:|tree:|archive:/.test(hsu), hsu);
check('the newest write first', rows[0]?.includes('history:happyseaurchin') && rows[1]?.includes('ghost-racer:happyseaurchin'), rows.join('\n'));
check('a role with a spine beside it is a MIRROR', /ghost-racer:happyseaurchin — MIRROR in ghost-racer \(285b\)/.test(hsu) && /now:happyseaurchin — MIRROR in now/.test(hsu), hsu);
check('a role with no spine is not marked', /• pool:happyseaurchin · /.test(hsu), hsu);
check('each write\'s time stands bare, for the boundary to age once', /ghost-racer:happyseaurchin — MIRROR in ghost-racer \(285b\) · 2026-12-01T17:05:37Z$/m.test(hsu) && !/ago\)/.test(hsu), hsu);
check('a block with no stamp says so, last', rows[rows.length - 1]?.includes('old:happyseaurchin') && rows[rows.length - 1]?.includes('no stamp'), rows.join('\n'));
check('the claim is said', hsu.includes('passport:happyseaurchin stands: the name is claimed'), hsu);

console.log('a typed name, kept in one game, never claimed');
const moha = formatHandleSurface('Moha msk', idx);
check('the space belongs to the name', /1 block named for it/.test(moha) && moha.includes('ghost-racer:Moha msk — MIRROR in ghost-racer'), moha);
check('a shorter handle that ends the same is not this one', !moha.includes('ghost-racer:msk'), moha);
check('no passport: not claimed', moha.includes('No passport:Moha msk stands, so the name is not claimed'), moha);
const msk = formatHandleSurface('msk', idx);
check('nor is this one the longer', /1 block named for it/.test(msk) && !msk.includes('Moha'), msk);

console.log('nothing named for it');
const none = formatHandleSurface('nobody', idx);
check('says so, and where a newcomer starts', none.includes('Nothing at this beach is named for nobody') && none.includes('pscale_invite'), none);

console.log('a grown handle');
const many: BeachIndex = { origin: 'https://beach.example.org/', blocks: [], touched: {} };
for (let i = 0; i < 40; i++) {
  const n = `r${String(i).padStart(2, '0')}:big`;
  many.blocks.push(n);
  many.touched![n] = `2026-11-${String(1 + (i % 28)).padStart(2, '0')}T12:00:00.000Z`;
}
const big = formatHandleSurface('big', many);
check('thirty named, the rest counted', big.split('\n').filter((l) => l.startsWith('    • ')).length === 30 && big.includes('… and 10 more'), big);
check('the whole index is one call, its URL clean', big.includes('bsp(agent_id="https://beach.example.org")'), big);

if (failed) { console.log(`\n${failed} failed`); process.exit(1); }
console.log('\nall passed');
