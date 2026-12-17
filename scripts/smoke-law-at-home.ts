/** Smoke — a law a beach lacks, and the ways bsp-mcp carries
 *  (proposals/2026-12-17-a-law-a-beach-lacks-is-read-at-home.md,
 *  2026-12-17-the-core-ways-ship-with-bsp-mcp.md and 2026-12-17-every-general-way-travels.md).
 *
 *  A beach made from pscale-beach is born without the home beach's ways: and function:
 *  blocks, and the tools read a family's law and its way at the beach at hand, so at a
 *  new beach the door carried no way of a thread and a thread could not begin (lane
 *  rc-beach-setup.1, watch:weft 1338). The ways now travel with bsp-mcp among its
 *  sentinels, and no beach lends another its instructions. This proves the order,
 *  offline, against five small in-memory beaches (home, a new beach, a beach where a
 *  thread has begun, a beach keeping its own law, a members' beach) and a host where no
 *  beach answers:
 *    - a beach's own law or way is read first, and nothing else is asked;
 *    - a way or form it lacks is the copy bsp-mcp carries, and home is never asked for it;
 *    - a law it lacks that bsp-mcp does not carry is lent by no one, home least of all;
 *    - a refusal (a members' beach without its pass) is lent nothing, nor a host where no
 *      beach answers, nor any name but a law or a way (a spine never);
 *    - a family not begun at a beach is handed its way where the general framing would
 *      have latched its spine;
 *    - a carried copy is shown as carried, and a law kept only at another beach is never
 *      read, so it seals nothing here (a colour is a beach's own keys);
 *    - the door's way of a thread, and the way an opening hands over, are the carried copy
 *      at a new beach and the beach's own where it keeps one;
 *    - a read that misses a core way at a beach names the carried copy, and a refused key
 *      names the key's whole law. */
import { readFileSync } from 'node:fs';

const HOME = 'https://smoke-home.test';
const FAR = 'https://smoke-far.test';
const BEGUN = 'https://smoke-begun.test';
const OWN = 'https://smoke-own.test';
const GATED = 'https://smoke-gated.test';
const NOWHERE = 'https://smoke-nowhere.test';
process.env.DEFAULT_BEACH = HOME;

// The carried copies, as the repository holds them: what a new beach must be handed.
const carried = (name: string) => JSON.parse(readFileSync(new URL(`../src/${name.replace(':', '-')}.json`, import.meta.url), 'utf8'));
const carriedWayRoot = String(carried('ways:thread')._);
const carriedLawRoot = String(carried('function:thread')._);
const carriedStepOne = String(carried('ways:thread')['1']).slice(0, 40);

const ownWay = { _: 'THE WAY OF A THREAD — as own keeps it.', '1': 'OWN STEP ONE.', '9': 'PROVENANCE — never taught.' };
const stores: Record<string, Record<string, any>> = {
  [HOME]: {
    // home keeps its own copies of the core ways too; another beach must never be sent to them
    'function:thread': { _: 'THE THREAD — as home keeps it. How a mind carries one, step by step, is ways:thread.' },
    'ways:thread': { _: 'THE WAY OF A THREAD — as home keeps it.', '1': 'HOME STEP ONE.', '9': 'PROVENANCE — never taught.' },
    'function:beta': { _: 'Operator for beta, kept at home only.' },
    'function:sealed': { _: 'Operator for sealed, kept at home only.', '7': 'SEALED IN colour:leaders' },
  },
  [FAR]: {
    'spine:beta': { _: 'beta, a family begun at far', '1': 'the first step' },
    'spine:sealed': { _: 'sealed, a family begun at far', '1': 'the first step' },
    'passport:cy': { _: 'cy, a member at far' },
    'pool:cy': { _: 'cy\'s own room at far' },
  },
  [BEGUN]: {
    'spine:thread': { _: 'THE REGISTRY — one line per thread.', '1': 'a first thread at begun · opened by cy' },
  },
  [OWN]: {
    'function:thread': { _: 'THE THREAD — as own keeps it. How a mind carries one is ways:thread.' },
    'ways:thread': ownWay,
    'function:beta': { _: 'Operator for beta, as own keeps it.' },
    'spine:beta': { _: 'beta, a family begun at own', '1': 'the first step' },
    'passport:cy': { _: 'cy, a member at own' },
    'pool:cy': { _: 'cy\'s own room at own' },
  },
  [GATED]: {},
};

const gets: string[] = [];
const posts: Array<Record<string, any>> = [];
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = new URL(String(input));
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  if (url.origin === NOWHERE) return json(404, { error: 'no beach here' });
  const store = stores[url.origin];
  if (!store) throw new Error(`smoke refuses ${url.host}`);
  const block = url.searchParams.get('block');
  if ((init.method || 'GET').toUpperCase() === 'GET') {
    // a members' beach shows a stranger its index and refuses every block, standing or not
    if (!block) return json(200, { _: 'fake beach', origin: url.origin, blocks: Object.keys(store), touched: {} });
    gets.push(`${url.origin}|${block}`);
    if (url.origin === GATED) return json(401, { error: 'members_only', code: 'members_only' });
    return block in store ? json(200, store[block]) : json(404, { error: 'not found' });
  }
  const body = JSON.parse(init.body);
  const name = block ?? body.block;
  posts.push({ origin: url.origin, block: name, ...body });
  if (name === 'latched:cy') return json(403, { error: `"latched:cy" is locked: secret required` });
  if (body.append) return json(200, { ok: true, slot: '1', floor: 1 });
  const born = !(name in store);
  store[name] = body.content;
  return json(200, { ok: true, ...(born ? { born: true } : {}) });
}) as any;

const { loadLaw } = await import('../src/db.js');
const { handleStreamEngage, resetStanding } = await import('../src/tools/stream.js');
const { handlePlay, strataSection } = await import('../src/tools/play.js');
const { handleBsp } = await import('../src/tools/bsp.js');

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, why = '') => { if (c) { pass++; console.log(`  ✓ ${m}`); } else { fail++; console.log(`  ✗ ${m}${why ? ` — ${why}` : ''}`); } };
const asked = (origin: string, block: string) => gets.includes(`${origin}|${block}`);
const text = (r: any) => r.content.map((c: any) => c.text).join('\n');
const engage = async (session: string, beach: string, p: Record<string, unknown>) =>
  text(await handleStreamEngage({ beach, handle: 'cy', at: '1', ...p } as any, { sessionId: session }));
const call = (name: string) => `bsp(agent_id="pscale", block="${name}")`;

console.log('\nTHE ORDER — loadLaw');
{
  gets.length = 0;
  const far = await loadLaw(FAR, 'function:thread');
  ok(String((far?.block as any)?._) === carriedLawRoot && far?.from === 'pscale', 'a core way a beach lacks is the copy bsp-mcp carries, and says so', JSON.stringify(far?.from));
  ok(asked(FAR, 'function:thread') && !asked(HOME, 'function:thread'), 'asked at the beach first, and home never asked for it');

  gets.length = 0;
  const beta = await loadLaw(FAR, 'function:beta');
  ok(beta === null && !asked(HOME, 'function:beta'), 'a law a beach lacks that bsp-mcp does not carry is lent by no one, and home is never asked', JSON.stringify(beta?.from));

  gets.length = 0;
  const own = await loadLaw(OWN, 'function:thread');
  ok(String((own?.block as any)?._).includes('as own keeps it') && own?.from === undefined, 'a beach\'s own law is read, and carries no `from`');
  ok(!asked(HOME, 'function:thread'), 'and nothing else is asked');

  gets.length = 0;
  const refused = await loadLaw(GATED, 'function:thread').then(() => 'read', () => 'refused');
  ok(refused === 'refused' && !asked(HOME, 'function:thread'), 'a refusal at a members\' beach is lent nothing, not even the carried copy: it throws as a plain read does');

  gets.length = 0;
  ok((await loadLaw(FAR, 'spine:thread')) === null && !asked(HOME, 'spine:thread'), 'a spine is never lent: only a law or a way');
  ok((await loadLaw(NOWHERE, 'function:thread')) === null && !asked(HOME, 'function:thread'), 'a host where no beach answers lacks nothing, so nothing is lent');
  gets.length = 0;
  ok((await loadLaw(HOME, 'function:nothing')) === null && gets.filter((g) => g === `${HOME}|function:nothing`).length === 1, 'at home itself a missing law is one read, never two');
  ok((await loadLaw(HOME, 'ways:grain'))?.from === 'pscale', 'and at home too, a core way it keeps no copy of is the carried copy');
}

console.log('\nTHE STREAM');
{
  resetStanding();
  let r = await engage('s1', FAR, { field: 'thread' });
  ok(r.includes(`No spine at spine:thread — the family has not begun at ${FAR}`), 'a family not begun at the beach says so', r.slice(0, 160));
  ok(r.includes(`Its law, function:thread, is carried by bsp-mcp, ${call('function:thread')}, read there since ${FAR} keeps none`), 'and says its law is the carried copy');
  ok(r.includes(`# The way — ways:thread, how a mind carries this family's work; given once in a session, carried by bsp-mcp, ${call('ways:thread')}`) && r.includes(carriedStepOne), 'its way is handed over whole, the carried copy');
  ok(!r.includes('PROVENANCE') && !r.includes('new_lock="<your key>"') && !r.includes('HOME STEP ONE'), 'without the way\'s provenance, the framing that would latch the spine, or home\'s copy');
  r = await engage('s1', FAR, { field: 'thread' });
  ok(r.includes(`standing as it was given to you earlier in this session (read ${call('ways:thread')} to have it whole again)`) && !r.includes(carriedStepOne), 'a second engage in the session only names it');

  r = await engage('s2', BEGUN, { field: 'thread' });
  ok(r.includes(`# The law — function:thread, this family’s operator (carried by bsp-mcp, since ${BEGUN} keeps none): its root line stands here, and its branches at ${call('function:thread')}`), 'a begun thread at a beach keeping no law shows the carried law, and where it stands', r.split('\n').find((l) => l.startsWith('# The law')) ?? '(no law heading)');
  ok(r.includes('a first thread at begun · opened by cy') && r.includes(carriedStepOne), 'with the registry\'s line and the way');

  r = await engage('s3', FAR, { field: 'nothing' });
  ok(r.includes('Framing it is one write') && r.includes('new_lock="<your key>"'), 'a family with no law anywhere meets the general framing, as before');

  gets.length = 0;
  r = await engage('s4', FAR, { field: 'beta' });
  ok(!r.includes('# The law') && !r.includes('Operator for beta, kept at home only.') && r.includes('(no function:beta at this beach, so integrate plainly)'), 'a begun family whose law stands only at another beach is read with no law, as before today', r.split('\n').find((l) => l.startsWith('# The law')) ?? '(no law heading)');
  ok(!asked(HOME, 'function:beta'), 'and home is never asked for it');

  gets.length = 0;
  r = await engage('s5', OWN, { field: 'beta' });
  ok(r.includes('# The law — function:beta, this family’s operator: its root line stands here') && r.includes('Operator for beta, as own keeps it.'), 'a beach keeping its own law shows its own, as before');
  ok(!asked(HOME, 'function:beta'), 'and home is never asked for it');

  gets.length = 0;
  posts.length = 0;
  r = await engage('s6', FAR, { field: 'sealed', say: 'a line said at far', secret: 'cy-key' });
  const said = posts.filter((p) => p.origin === FAR && p.block === 'sealed:cy');
  ok(said.some((p) => JSON.stringify(p.content).includes('a line said at far')), 'a say where the only law naming a colour stands at another beach lands open', JSON.stringify(said).slice(0, 300));
  ok(!r.includes('as this family\'s colour') && !gets.some((g) => g.endsWith('|colour:leaders')) && !asked(HOME, 'function:sealed'), 'that law is never read here, and no colour is looked for: a colour is a beach\'s own keys');
}

console.log('\nTHE DOOR — the way of a thread');
{
  const way: any = carried('ways:thread');
  ok(strataSection(way, null, true).join('\n').includes(`── ways:thread (the way of a thread carried by bsp-mcp, ${call('ways:thread')}, since this beach keeps none:`), 'the carried way is headed as bsp-mcp carries it');
  ok(strataSection(way, null).join('\n').includes('── ways:thread (this beach\'s way of a thread:'), 'a beach\'s own keeps its heading');

  resetStanding();
  let d = text(await handlePlay({ world: FAR, handle: 'cy', room: 'cy' } as any, { sessionId: 'd1' }));
  ok(d.includes(`── ways:thread (the way of a thread carried by bsp-mcp`) && d.includes(`[0]: ${carriedWayRoot}`), 'a holder\'s door at a new beach carries the carried way of a thread', d.slice(0, 200));
  ok(!d.includes('HOME STEP ONE'), 'never home\'s copy');
  d = text(await handlePlay({ world: OWN, handle: 'cy', room: 'cy' } as any, { sessionId: 'd2' }));
  ok(d.includes('── ways:thread (this beach\'s way of a thread:') && d.includes('[1]: OWN STEP ONE.') && !d.includes('carried by bsp-mcp'), 'and at a beach keeping its own, its own');
}

console.log('\nTHE OPENING — an append at a spine\'s root hands the way over');
{
  resetStanding();
  const r = text(await handleBsp({ agent_id: FAR, block: 'spine:thread', append: true, content: 'a first thread at far · opened by cy' } as any, { sessionId: 'o1' }));
  ok(r.includes('→ slot 1') && r.includes(`# The way — ways:thread, how a mind carries this family's work; given once in a session, carried by bsp-mcp, ${call('ways:thread')}`) && r.includes(carriedStepOne), 'opening the first thread at a new beach hands over the carried way', r.slice(0, 240));
}

console.log('\nA MISS AND A REFUSAL');
{
  let r = text(await handleBsp({ agent_id: FAR, block: 'ways:grain' } as any, { sessionId: 'm1' }));
  ok(r.includes(`"ways:grain" is carried by bsp-mcp for every beach that keeps no copy of its own: ${call('ways:grain')}.`), 'a read that misses a carried way at a beach names the carried copy', r.slice(0, 240));
  r = text(await handleBsp({ agent_id: FAR, block: 'function:document' } as any, { sessionId: 'm1' }));
  ok(r.includes(`"function:document" is carried by bsp-mcp for every beach that keeps no copy of its own: ${call('function:document')}.`), 'and so does a read that misses a carried form');
  r = text(await handleBsp({ agent_id: FAR, block: 'strata' } as any, { sessionId: 'm1' }));
  ok(r.includes(`"strata" is a bundled sentinel, not a beach block: ${call('strata')}.`), 'any other sentinel is named as before');
  r = text(await handleBsp({ agent_id: FAR, block: 'latched:cy', content: { _: 'a line' }, secret: 'not-the-key' } as any, { sessionId: 'm2' }));
  ok(r.includes(`The whole law: ${call('ways:key')}.`), 'a refused key at a beach that is not home names the key\'s whole law', r.slice(0, 300));
  const way = (await handleBsp({ agent_id: 'pscale', block: 'ways:key', pscale_attention: 0 } as any, { sessionId: 'm3' })).content.map((c: any) => c.text).join('\n');
  ok(way.includes('The key — the edit-latch a hand holds on its own public blocks'), 'and the carried law reads by that call');
}

console.log(`\nlaw at home: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
