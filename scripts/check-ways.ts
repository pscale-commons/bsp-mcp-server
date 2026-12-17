/** check:ways — the core ways bsp-mcp carries, laid beside the beach they were copied from
 *  (proposals/2026-12-17-the-core-ways-ship-with-bsp-mcp.md).
 *
 *  A core way is worked on at beach.happyseaurchin.com by proposal, as it always was; the
 *  copy in src/ is what every other beach is handed. This reads each carried way's live
 *  block by public GET and says, for each: SAME, CHANGED (and which top positions moved)
 *  or GONE. With --refresh it rewrites the carried copies that changed, byte for byte from
 *  the beach, for a pull request; without it, it writes nothing. Live, so never in CI.
 *
 *    npm run check:ways                 # a report
 *    npm run check:ways -- --refresh    # bring the carried copies up to the beach
 *    WAYS_BEACH=<url> npm run check:ways   # another beach to compare against
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { SENTINELS } from '../src/sentinels.js';

const beach = (process.env.WAYS_BEACH || 'https://beach.happyseaurchin.com').replace(/\/+$/, '');
const refresh = process.argv.includes('--refresh');
const carried = SENTINELS.filter((s) => /^(?:function|ways):/.test(s.name));
let changed = 0;

for (const s of carried) {
  const file = new URL(`../src/${s.name.replace(':', '-')}.json`, import.meta.url);
  const res = await fetch(`${beach}/.well-known/pscale-beach?block=${encodeURIComponent(s.name)}`, { headers: { Accept: 'application/json' } });
  if (res.status === 404) { console.log(`GONE     ${s.name} — the beach holds none; the carried copy stands as it is`); continue; }
  if (!res.ok) { console.log(`UNREAD   ${s.name} — the beach answered ${res.status}`); continue; }
  const body = await res.json() as any;
  const live = body && typeof body === 'object' && 'block' in body && !('_' in body) ? body.block : body;
  const mine = JSON.parse(readFileSync(file, 'utf8'));
  if (JSON.stringify(live) === JSON.stringify(mine)) { console.log(`SAME     ${s.name}`); continue; }
  changed++;
  const keys = [...new Set([...Object.keys(live ?? {}), ...Object.keys(mine ?? {})])];
  const moved = keys.filter((k) => JSON.stringify(live?.[k]) !== JSON.stringify(mine?.[k]));
  console.log(`CHANGED  ${s.name} — at ${moved.map((k) => (k === '_' ? 'its root' : k)).join(', ')}${refresh ? '; refreshed' : ''}`);
  if (refresh) writeFileSync(file, JSON.stringify(live, null, 2) + '\n');
}
console.log(`\n${carried.length} carried, ${changed} changed at ${beach}${changed && !refresh ? ' (run with --refresh to copy them, then open a pull request)' : ''}`);
