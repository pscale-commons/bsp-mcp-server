/** Smoke — a law a beach lacks is read at home (proposals/2026-12-17-a-law-a-beach-lacks-is-read-at-home.md).
 *
 *  A beach made from pscale-beach is born without the home beach's ways: and function:
 *  blocks, and the tools read a family's law and its way at the beach at hand, so at a
 *  new beach the door carried no way of a thread and a thread could not begin (lane
 *  rc-beach-setup.1, watch:weft 1338). This proves the rule, offline, against four
 *  small in-memory beaches (home, a new beach, a beach keeping its own law, a members'
 *  beach) and a host where no beach answers:
 *    - a law or a way the beach at hand lacks is read at home, and says so;
 *    - a beach's own law is read and home is never asked;
 *    - a refusal (a members' beach without its pass) borrows nothing;
 *    - nothing but a law or a way is borrowed (a spine never), nor for a host where no
 *      beach answers, nor at home itself;
 *    - a family not begun at a beach, whose law stands at home, is handed its way where
 *      the general framing would have latched its spine;
 *    - a borrowed law is shown as home keeps it, and seals nothing (a colour is a beach's
 *      own keys);
 *    - the door's way of a thread, and the way an opening hands over, come from home
 *      at a new beach and from the beach itself where it keeps one. */
const HOME = 'https://smoke-home.test';
const FAR = 'https://smoke-far.test';
const OWN = 'https://smoke-own.test';
const GATED = 'https://smoke-gated.test';
const NOWHERE = 'https://smoke-nowhere.test';
process.env.DEFAULT_BEACH = HOME;

const homeWay = { _: 'THE WAY OF A THREAD — as home keeps it.', '1': 'FIND IT, OR OPEN IT: one append to spine:thread.', '2': 'TAKE IT UP with one read at its place.', '9': 'PROVENANCE — never taught.' };
const ownWay = { _: 'THE WAY OF A THREAD — as own keeps it.', '1': 'OWN STEP ONE.', '9': 'PROVENANCE — never taught.' };
const stores: Record<string, Record<string, any>> = {
  [HOME]: {
    'function:thread': { _: 'THE THREAD — the law of this smoke, kept at home. How a mind carries one, step by step, is ways:thread.' },
    'ways:thread': homeWay,
    'function:beta': { _: 'Operator for beta, kept at home only.' },
    'function:sealed': { _: 'Operator for sealed, kept at home only.', '7': 'SEALED IN colour:leaders' },
  },
  [FAR]: {
    'spine:beta': { _: 'beta, a family begun at far', '1': 'the first step' },
    'spine:sealed': { _: 'sealed, a family begun at far', '1': 'the first step' },
    'passport:cy': { _: 'cy, a member at far' },
    'pool:cy': { _: 'cy\'s own room at far' },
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

console.log('\nTHE RULE — loadLaw');
{
  gets.length = 0;
  const far = await loadLaw(FAR, 'function:thread');
  ok(String((far?.block as any)?._).includes('kept at home') && far?.from === HOME, 'a law the beach at hand lacks is read at home, and says it was', JSON.stringify(far?.from));
  ok(asked(FAR, 'function:thread') && asked(HOME, 'function:thread'), 'asked at the beach at hand first, then at home');

  gets.length = 0;
  const own = await loadLaw(OWN, 'function:thread');
  ok(String((own?.block as any)?._).includes('as own keeps it') && own?.from === undefined, 'a beach\'s own law is read, and carries no `from`');
  ok(!asked(HOME, 'function:thread'), 'and home is never asked');

  gets.length = 0;
  const refused = await loadLaw(GATED, 'function:thread').then(() => 'read', () => 'refused');
  ok(refused === 'refused' && !asked(HOME, 'function:thread'), 'a refusal at a members\' beach borrows nothing: it throws as a plain read does');

  gets.length = 0;
  ok((await loadLaw(FAR, 'spine:thread')) === null && !asked(HOME, 'spine:thread'), 'a spine is never borrowed: only a law or a way');
  ok((await loadLaw(NOWHERE, 'function:thread')) === null && !asked(HOME, 'function:thread'), 'a host where no beach answers lacks nothing, so nothing is borrowed');
  gets.length = 0;
  ok((await loadLaw(HOME, 'function:nothing')) === null && gets.filter((g) => g === `${HOME}|function:nothing`).length === 1, 'at home itself a missing law is one read, never two');
}

console.log('\nTHE STREAM — a family whose law stands only at home');
{
  resetStanding();
  let r = await engage('s1', FAR, { field: 'thread' });
  ok(r.includes(`No spine at spine:thread — the family has not begun at ${FAR}`), 'a family not begun at the beach says so', r.slice(0, 160));
  ok(r.includes(`Its law, function:thread, stands at ${HOME}, read there since ${FAR} keeps none`), 'and names where its law stands');
  ok(r.includes(`# The way — ways:thread, how a mind carries this family's work; given once in a session, as ${HOME} keeps it`) && r.includes('1 FIND IT, OR OPEN IT: one append to spine:thread.'), 'its way is handed over whole, as home keeps it');
  ok(!r.includes('PROVENANCE') && !r.includes('new_lock="<your key>"'), 'without the way\'s provenance, and without the framing that would latch the spine');
  r = await engage('s1', FAR, { field: 'thread' });
  ok(r.includes(`standing as it was given to you earlier in this session (read ways:thread at ${HOME} to have it whole again)`) && !r.includes('1 FIND IT'), 'a second engage in the session only names it');

  r = await engage('s2', FAR, { field: 'nothing' });
  ok(r.includes('Framing it is one write') && r.includes('new_lock="<your key>"'), 'a family with no law anywhere meets the general framing, as before');

  r = await engage('s3', FAR, { field: 'beta' });
  ok(r.includes(`# The law — function:beta, this family’s operator as ${HOME} keeps it, since ${FAR} keeps none: its root line stands here, and its branches at function:beta at ${HOME}`), 'a begun family\'s law read at home is shown as home keeps it', r.split('\n').find((l) => l.startsWith('# The law')) ?? '(no law heading)');
  ok(r.includes('Operator for beta, kept at home only.'), 'with its root line');

  gets.length = 0;
  r = await engage('s4', OWN, { field: 'beta' });
  ok(r.includes('# The law — function:beta, this family’s operator: its root line stands here') && r.includes('Operator for beta, as own keeps it.'), 'a beach keeping its own law shows its own, as before');
  ok(!asked(HOME, 'function:beta'), 'and home is never asked for it');

  gets.length = 0;
  posts.length = 0;
  r = await engage('s5', FAR, { field: 'sealed', say: 'a line said at far', secret: 'cy-key' });
  const said = posts.filter((p) => p.origin === FAR && p.block === 'sealed:cy');
  ok(said.some((p) => JSON.stringify(p.content).includes('a line said at far')), 'a say under a borrowed law that names a colour lands open', JSON.stringify(said).slice(0, 300));
  ok(!r.includes('as this family\'s colour') && !gets.some((g) => g.endsWith('|colour:leaders')), 'and no colour is looked for: a colour is a beach\'s own keys');
}

console.log('\nTHE DOOR — the way of a thread');
{
  const way: any = homeWay;
  ok(strataSection(way, null, HOME).join('\n').includes(`── ways:thread (the way of a thread as ${HOME} keeps it, since this beach keeps none:`), 'a borrowed way is headed as home keeps it');
  ok(strataSection(way, null).join('\n').includes('── ways:thread (this beach\'s way of a thread:'), 'a beach\'s own keeps its heading');

  resetStanding();
  let d = text(await handlePlay({ world: FAR, handle: 'cy', room: 'cy' } as any, { sessionId: 'd1' }));
  ok(d.includes(`── ways:thread (the way of a thread as ${HOME} keeps it`) && d.includes('[1]: FIND IT, OR OPEN IT'), 'a holder\'s door at a new beach carries home\'s way of a thread', d.slice(0, 200));
  d = text(await handlePlay({ world: OWN, handle: 'cy', room: 'cy' } as any, { sessionId: 'd2' }));
  ok(d.includes('── ways:thread (this beach\'s way of a thread:') && d.includes('[1]: OWN STEP ONE.') && !d.includes('as home keeps it'), 'and at a beach keeping its own, its own');
}

console.log('\nTHE OPENING — an append at a spine\'s root hands the way over');
{
  resetStanding();
  const r = text(await handleBsp({ agent_id: FAR, block: 'spine:thread', append: true, content: 'a first thread at far · opened by cy' } as any, { sessionId: 'o1' }));
  ok(r.includes('→ slot 1') && r.includes(`# The way — ways:thread, how a mind carries this family's work; given once in a session, as ${HOME} keeps it`) && r.includes('1 FIND IT, OR OPEN IT'), 'opening the first thread at a new beach hands over home\'s way', r.slice(0, 240));
}

console.log(`\nlaw at home: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
