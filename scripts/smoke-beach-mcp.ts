/**
 * smoke-beach-mcp.ts — offline unit smoke for beach-mcp, the minimal door (src/beach.ts;
 * proposals/2026-12-14-beach-mcp-the-minimal-version.md). No beach, no side effects.
 *
 * What it holds the door to:
 *   - it reaches only its home beach and the sub-beaches beneath it;
 *   - beach_write writes only blocks named for the signer, never a key's block, a room or a shared one;
 *   - a call to a writing tool is recognised, in one message or a batch, so index.ts can answer it 401;
 *   - what the full surface's handlers return reaches the model without the reflection or the
 *     full surface's hints, and capped;
 *   - the welcome reads as its block says, to the depth asked, its 9 never shown, and what stands
 *     under a name leaves out the blocks that hold keys.
 *
 * Run: npx tsx scripts/smoke-beach-mcp.ts
 */

import { BEACH_CAP, BEACH_HOME, beachOf, callsAWrite, kindsOf, namedFor, ownBlock, tidy, waysIn } from '../src/beach.js';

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

console.log('\n=== the blocks beach_write writes ===');
check("a block named for the signer", ownBlock('notes:anna', 'anna'));
check("the signer's passport", ownBlock('passport:anna', 'anna'));
check("another person's block is refused", !ownBlock('notes:bob', 'anna'));
check('a block that only ends in the name is refused', !ownBlock('notes:hanna', 'anna'));
check('the bare handle is not a block', !ownBlock(':anna', 'anna'));
check("the signer's vault is kept apart", !ownBlock('vault:anna', 'anna'));
check("the signer's fingerprint ring is kept apart", !ownBlock('fingerprints:anna', 'anna'));
check("the signer's room is said into, never written whole", !ownBlock('pool:anna', 'anna'));
check('a colour is kept apart', !ownBlock('colour:anna', 'anna'));
check('a handle with a space is no handle', !ownBlock('notes:an na', 'an na'));

console.log('\n=== the gate: a call to a writing tool ===');
check('beach_write is a write', callsAWrite({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'beach_write', arguments: {} } }));
check('room_say is a write', callsAWrite({ jsonrpc: '2.0', id: 2, method: 'tools/call', params: { name: 'room_say', arguments: {} } }));
check('beach_read is not', !callsAWrite({ jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'beach_read' } }));
check('tools/list is not', !callsAWrite({ jsonrpc: '2.0', id: 4, method: 'tools/list' }));
check('initialize is not', !callsAWrite({ jsonrpc: '2.0', id: 5, method: 'initialize', params: {} }));
check('a write inside a batch is found', callsAWrite([{ jsonrpc: '2.0', id: 6, method: 'tools/list' }, { jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'room_say' } }]));
check('no body is not', !callsAWrite(undefined));

console.log('\n=== what reaches the model ===');
const reflected = 'd1 p0 [1]: a line\n[here now — 2 others on this beach in the last 120s: keel looked at x (5s ago)]';
check('the reflection is dropped', tidy(reflected) === 'd1 p0 [1]: a line', JSON.stringify(tidy(reflected)));
check("the full surface's hints are dropped", tidy('a line\n[hint] Substrate-wide conventions at bsp(agent_id="pscale")') === 'a line');
const long = Array.from({ length: 400 }, (_, i) => `line ${i} ${'x'.repeat(40)}`).join('\n');
const capped = tidy(long);
check('a long result is capped', capped.length <= BEACH_CAP + 120, String(capped.length));
check('and says where it was cut', /cut at 8,000 characters/.test(capped));

console.log('\n=== the welcome, and what stands under a name ===');
const welcome = { _: 'Welcome.', 1: { _: 'Play', 1: { _: 'The arcade', 1: 'its hall of fame' }, 2: 'Games' }, 2: 'Talk', 9: { _: "the keeper's note", 1: 'more of it' } };
check('depth 0: the opening line and each way in', waysIn(welcome, 0).join('|') === 'Welcome.|- Play|- Talk', waysIn(welcome, 0).join('|'));
check('depth 1: what lies beneath each, indented', waysIn(welcome, 1).join('|') === 'Welcome.|- Play|  - The arcade|  - Games|- Talk', waysIn(welcome, 1).join('|'));
check('depth 2: all of it', waysIn(welcome, 2).join('|') === "Welcome.|- Play|  - The arcade|    - its hall of fame|  - Games|- Talk", waysIn(welcome, 2).join('|'));
check("the keeper's 9 is never shown", !waysIn(welcome, 2).join('|').includes('keeper'));
check('a way in given as a node voices its underscore', waysIn({ _: { _: 'Deep welcome.' }, 1: { _: { _: 'Deep way' } } }, 0).join('|') === 'Deep welcome.|- Deep way');
const names = ['passport:anna', 'notes:anna', 'pool:anna', 'vault:anna', 'fingerprints:anna', 'notes:hanna', 'passport:bob', 'anna', 'grain:anna-bob'];
check('the blocks named for a name, sorted, keys left out', namedFor('anna', names).join(' ') === 'notes:anna passport:anna pool:anna', namedFor('anna', names).join(' '));
check('a name nothing stands under has none', namedFor('cara', names).length === 0);

console.log('\n=== the beach by kind, when no block is named ===');
const kinds = kindsOf(['archive:a:1', 'archive:b:2', 'archive:c:3', 'pool:anna', 'pool:bob', 'passport:anna', 'lighthouse', 'entrance']);
check('kinds by count, the most first, a tie by name', kinds.map(([k, n]) => `${k} ${n}`).join(' · ') === 'archive 3 · (no colon) 2 · pool 2 · passport 1', kinds.map(([k, n]) => `${k} ${n}`).join(' · '));
check('a kind is the part before the first colon', kindsOf(['archive:function:meeting:2026']).map(([k]) => k).join() === 'archive');

console.log(`\n=== ${pass} passed, ${fail} failed ===\n`);
process.exit(fail === 0 ? 0 : 1);
