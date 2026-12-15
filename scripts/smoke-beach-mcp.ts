/**
 * smoke-beach-mcp.ts — offline unit smoke for beach-mcp, the minimal door (src/beach.ts;
 * proposals/2026-12-14-beach-mcp-the-minimal-version.md). No beach, no side effects.
 *
 * What it holds the door to:
 *   - it reaches only its home beach and the sub-beaches beneath it;
 *   - what the full surface's handlers return reaches the model without the reflection or the
 *     full surface's hints, and capped;
 *   - the welcome opens a step at a time: with no way, each way in as one numbered line; with a
 *     way, what lies beneath it; its 9 never shown at the top, and each line numbered with the
 *     address that opens it;
 *   - what stands under a name leaves out the blocks that hold keys, and the beach's blocks are
 *     shown by kind.
 *
 * Run: npx tsx scripts/smoke-beach-mcp.ts
 */

import { BEACH_CAP, BEACH_HOME, beachOf, kindsOf, namedFor, tidy, waysIn } from '../src/beach.js';

let pass = 0;
let fail = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) { pass++; console.log(`  ok   ${name}`); }
  else { fail++; console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ''}`); }
}

const home = new URL(BEACH_HOME);

console.log(`\n=== the beaches it reaches (home ${BEACH_HOME}) ===`);
check('no beach named is the home beach', beachOf(undefined) === home.origin, String(beachOf(undefined)));
check('the home beach by its host alone', beachOf(home.host) === home.origin);
check('a sub-beach beneath it', beachOf(`https://earth.${home.host}`) === `https://earth.${home.host}`);
check('another beach is refused', beachOf('https://beach.example.com') === null);
check('a host that only ends in the same letters is refused', beachOf(`https://evil${home.host}`) === null);
check('plain http is refused for an https home', home.protocol !== 'https:' || beachOf(`http://${home.host}`) === null);
check('nonsense is refused', beachOf('::not a url::') === null);

console.log('\n=== what reaches the model ===');
const reflected = 'd1 p0 [1]: a line\n[here now — 2 others on this beach in the last 120s: keel looked at x (5s ago)]';
check('the reflection is dropped', tidy(reflected) === 'd1 p0 [1]: a line', JSON.stringify(tidy(reflected)));
check("the full surface's hints are dropped", tidy('a line\n[hint] Substrate-wide conventions at bsp(agent_id="pscale")') === 'a line');
const long = Array.from({ length: 400 }, (_, i) => `line ${i} ${'x'.repeat(40)}`).join('\n');
const capped = tidy(long);
check('a long result is capped', capped.length <= BEACH_CAP + 120, String(capped.length));
check('and says where it was cut', /cut at 8,000 characters/.test(capped));

console.log('\n=== the welcome, a step at a time ===');
const welcome = { _: 'Welcome.', 1: { _: 'Play', 1: { _: 'The arcade', 1: 'its hall of fame' }, 2: 'Games' }, 2: 'Talk', 9: { _: "the keeper's note", 1: 'more of it' } };
const first = waysIn(welcome, 0);
check('the first step: the opening line and each way in, numbered', first.lines.join('|') === 'Welcome.|[1] Play|[2] Talk', first.lines.join('|'));
check("the keeper's 9 is never shown at the top", !waysIn(welcome, 2).lines.join('|').includes('keeper'));
const play = waysIn(welcome, 0, '1');
check('a way opens what lies beneath it, each line numbered with the address that opens it', play.lines.join('|') === '[1] Play|  [1.1] The arcade|  [1.2] Games', play.lines.join('|'));
check('…and says when more lies beneath what it shows', play.deeper === true);
const arcade = waysIn(welcome, 0, '1.1');
check('a way beneath a way opens the same way', arcade.lines.join('|') === '[1.1] The arcade|  [1.11] its hall of fame' && arcade.deeper === false, arcade.lines.join('|'));
check('depth opens more at once', waysIn(welcome, 1).lines.join('|') === 'Welcome.|[1] Play|  [1.1] The arcade|  [1.2] Games|[2] Talk', waysIn(welcome, 1).lines.join('|'));
check('a way that does not stand opens nothing', waysIn(welcome, 0, '7').lines.length === 0);
check('a way given as a node voices its underscore', waysIn({ _: { _: 'Deep welcome.' }, 1: { _: { _: 'Deep way' } } }, 0).lines.join('|').startsWith('Deep welcome.'));

console.log('\n=== what stands under a name, and the beach by kind ===');
const names = ['passport:anna', 'notes:anna', 'pool:anna', 'vault:anna', 'fingerprints:anna', 'notes:hanna', 'passport:bob', 'anna', 'grain:anna-bob'];
check('the blocks named for a name, sorted, keys left out', namedFor('anna', names).join(' ') === 'notes:anna passport:anna pool:anna', namedFor('anna', names).join(' '));
check('a name nothing stands under has none', namedFor('cara', names).length === 0);
const kinds = kindsOf(['archive:a:1', 'archive:b:2', 'archive:c:3', 'pool:anna', 'pool:bob', 'passport:anna', 'lighthouse', 'entrance']);
check('kinds by count, the most first, a tie by name', kinds.map(([k, n]) => `${k} ${n}`).join(' · ') === 'archive 3 · (no colon) 2 · pool 2 · passport 1', kinds.map(([k, n]) => `${k} ${n}`).join(' · '));
check('a kind is the part before the first colon', kindsOf(['archive:function:meeting:2026']).map(([k]) => k).join() === 'archive');

console.log(`\n=== ${pass} passed, ${fail} failed ===\n`);
process.exit(fail === 0 ? 0 : 1);
