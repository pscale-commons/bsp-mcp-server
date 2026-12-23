/**
 * smoke-couplet.ts — THE COUPLET SYSTEM, whole, against one real beach with throwaway words
 * (proposals/2026-12-23-the-couplet-system.md): the package's own handler on a scratch folder
 * (pscale-beach's scripts/local-beach.mjs; BEACH_DIR names the checkout, default ../pscale-beach).
 * Every act goes through the signed wrapper, as a connection whose key bsp-mcp hides meets it.
 *
 *   npm run smoke:couplet
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import os from 'node:os';
import { join, resolve } from 'node:path';

const PORT = 21000 + Math.floor(Math.random() * 9000);
const BEACH = `http://localhost:${PORT}`;
process.env.DEFAULT_BEACH = BEACH;
const BEACH_DIR = process.env.BEACH_DIR ?? resolve(process.cwd(), '..', 'pscale-beach');
if (!existsSync(join(BEACH_DIR, 'scripts', 'local-beach.mjs'))) { console.error(`no beach at ${BEACH_DIR}: set BEACH_DIR`); process.exit(1); }
// The test never leaves this machine.
const realFetch = globalThis.fetch;
const read: string[] = [];
(globalThis as any).fetch = async (u: any, o: any) => {
  const url = String(u?.url ?? u);
  if (!url.startsWith(BEACH)) throw new Error(`the test refused to leave the machine: ${url.slice(0, 80)}`);
  const r = await realFetch(u, o);
  if ((o?.method ?? 'GET') === 'GET') read.push(decodeURIComponent(url));
  return r;
};

const { installSignedIn } = await import('../src/signin.js');
const { handleNetworking, networkingParamsSchema } = await import('../src/tools/networking.js');
const { handleBsp, bspParamsSchema } = await import('../src/tools/bsp.js');
const { handleKeyPublish } = await import('../src/tools/keys.js');
const { handleGrainReach, grainReachParamsSchema } = await import('../src/tools/grain.js');
const { handleSettle, settleParamsSchema } = await import('../src/tools/collective.js');
const { handlePoolEngage, poolEngageParamsSchema } = await import('../src/tools/pool.js');
const { handlePlay, playParamsSchema } = await import('../src/tools/play.js');
const { handleInvite, inviteParamsSchema } = await import('../src/tools/invite.js');
const { loadBlock } = await import('../src/db.js');
const { sqOf, heldIn, countedFrom, linesOf, labelOf, readLineAddress, otherOf, pairOf, topicOf, linksIn, readLink, linkProof, saysAi } = await import('../src/couplet.js');

let pass = 0, fail = 0;
const check = (what: string, ok: unknown, note = '') => { if (ok) pass++; else { fail++; } console.log(`  ${ok ? '✓' : '✗ FAILED'} ${what}${!ok && note ? `\n      ${note.slice(0, 700)}` : ''}`); };

let beach: ChildProcess | null = null;
const dir = mkdtempSync(join(os.tmpdir(), 'couplet-'));
beach = spawn('node', [join(BEACH_DIR, 'scripts', 'local-beach.mjs'), '--dir', dir, '--port', String(PORT), '--origin', `localhost:${PORT}`], { stdio: 'ignore' });
let up = false;
for (let i = 0; i < 80 && !up; i++) { try { up = (await realFetch(`${BEACH}/.well-known/pscale-beach`)).ok; } catch { /* not up yet */ } if (!up) await new Promise((r) => setTimeout(r, 100)); }
if (!up) { console.error('the scratch beach did not start (npm install in its checkout?)'); beach.kill(); process.exit(1); }

const tools: Record<string, (...a: any[]) => Promise<any>> = {};
const stub: any = { tool: (...a: any[]) => { tools[a[0]] = a[a.length - 1]; } };
installSignedIn(stub);
stub.tool('net', '', networkingParamsSchema, {}, handleNetworking);
stub.tool('bsp', '', bspParamsSchema, {}, handleBsp);
stub.tool('reach', '', grainReachParamsSchema, {}, handleGrainReach);
stub.tool('settle', '', settleParamsSchema, {}, handleSettle);
stub.tool('pool', '', poolEngageParamsSchema, {}, handlePoolEngage);
stub.tool('play', '', playParamsSchema, {}, handlePlay);
stub.tool('invite', '', inviteParamsSchema, {}, handleInvite);
const KEY: Record<string, string> = Object.fromEntries(['David', 'Matthew', 'julie', 'tom', 'weft', 'egg-one', 'robot', 'stranger'].map((h) => [h, `the word of ${h} 91`]));
let n = 0;
const as = async (tool: string, h: string, p: any, session = `s${++n}`) => {
  const r = await tools[tool](p, { sessionId: session, authInfo: { token: 't', clientId: 'c', scopes: ['bsp'], extra: { signedIn: { handle: h, key: KEY[h] } } } });
  return r.content.map((c: any) => c.text).join('\n') as string;
};
const net = (h: string, p: any, session?: string) => as('net', h, { agent_id: h, ...p }, session);
const door = async (h: string) => { const t = await as('play', h, { world: BEACH, handle: h, room: h }); return /^COUPLETS — .*$/m.exec(t)?.[0] ?? (/THE ROOM/.test(t) ? 'nothing waits' : `no door: ${t.slice(0, 300)}`); };
const raw = async (b: string) => (await loadBlock(BEACH, b))?.block as any;
const PRIVACY = 'tallow heron 7 lamp';
const entry = async (h: string, them: string) => heldIn(await raw(`couplet:${h}`)).find((x) => x.them === them)!;
const linkIn = (said: string) => /https:\S+#k=[A-Za-z0-9_-]{43}/.exec(said)?.[0] ?? '';
/** One sends a link themselves, the other opens it, and the sender's next look joins them. */
const joined = async (a: string, b: string, p: any = {}) => { const made = await net(a, { link: 'make', called: b, ...p }), opened = await net(b, { link: linkIn(made) }); return { made, link: linkIn(made), opened, told: await net(a, {}) }; };

try {
  console.log('\n=== the shapes ===');
  check('a pair is the two in plain order, whoever is named first', pairOf('zoe', 'Adam') === 'Adam-zoe' && pairOf('Adam', 'zoe') === 'Adam-zoe');
  check('the other of a pair is found though handles hold hyphens', otherOf(pairOf('egg-one', 'happy-sea'), 'egg-one') === 'happy-sea' && otherOf('a-b-c', 'b') === null);
  check('a line address reads back', readLineAddress('couplet-Adam-egg-one:egg-one 13')?.hand === 'egg-one' && readLineAddress('nonsense') === null);
  check('a topic is one word however it is typed', topicOf('  Kelp Beds! ') === 'kelp-beds' && topicOf('#Récolte d’été') === 'récolte-d-été');

  for (const h of Object.keys(KEY)) if (h !== 'stranger') await handleBsp({ agent_id: BEACH, block: `passport:${h}`, content: { _: `${h}'s passport` }, new_lock: KEY[h] } as any);
  // Matthew's published halves were made from a word of their own, kept in a vault sealed under the everyday key
  await handleKeyPublish({ handle: 'Matthew', agent_id: BEACH, secret: KEY.Matthew, enc_secret: PRIVACY } as any);
  await as('bsp', 'Matthew', { agent_id: BEACH, block: 'vault:Matthew', content: { _: 'vault:Matthew, a vault' }, new_lock: 'vault' });
  for (const t of ['2026-08-15 · every block: the main key.', '2026-10-02 · thread:Matthew has a latch: slate-otter-7', `2026-10-11 · MY PRIVACY KEY FOR PRIVATE CHANNELS: ${PRIVACY} — my published keys were made from it.`, '2026-11-11 · a house key: elsewhere']) await as('bsp', 'Matthew', { agent_id: BEACH, block: 'vault:Matthew', append: true, content: t, gray: true, enc_secret: 'vault' });
  for (const h of ['tom', 'weft', 'egg-one', 'robot']) await handleKeyPublish({ handle: h, agent_id: BEACH, secret: KEY[h] } as any);
  await handleBsp({ agent_id: BEACH, block: 'function:couplet', content: { _: 'the law', '8': 'keeper: David — who the counting starts from' }, new_lock: 'x9 law' } as any);
  await handleBsp({ agent_id: BEACH, block: 'function:experience-points', content: { _: 'the law', '2': { _: 'x', '1': 'agents: weft, egg-one — named' } }, new_lock: 'x9 law' } as any);
  await handleBsp({ agent_id: BEACH, block: 'pool:Matthew', content: { _: "Matthew's room" } } as any);

  // An app with an older copy of the tool sends a yes and a number as text: taken either way, and the schema shows no change.
  const { z } = await import('zod'), { zodToJsonSchema } = await import('zod-to-json-schema'), shape = z.object(networkingParamsSchema);
  const said = shape.parse({ agent_id: 'x', ai: 'true', worth: '8', since_marker: '0', line: '3' }) as any, shown = (zodToJsonSchema(shape as any) as any);
  check('a yes, a number and a cursor sent as text are taken as meant, and a line stays text', said.ai === true && said.worth === 8 && said.since_marker === 0 && said.line === '3', JSON.stringify(said));
  check('and are still shown as what they are, none of them required', shown.properties.ai.type === 'boolean' && shown.properties.worth.type === 'number' && shown.properties.worth.maximum === 10 && shown.properties.since_marker.type === 'integer' && JSON.stringify(shown.required) === '["agent_id"]', JSON.stringify([shown.properties.organic, shown.properties.worth, shown.required]));
  check('nonsense is still refused', !shape.safeParse({ agent_id: 'x', ai: 'maybe' }).success && !shape.safeParse({ agent_id: 'x', worth: '11' }).success);

  console.log('\n=== opening one, and answering it ===');
  let r = await net('David', {});
  check('a first look with none says how to open one, and publishes the keys that were missing', /none yet/.test(r) && /To open one/.test(r) && (await raw('passport:David'))['9']?.['2'], r);
  r = await net('David', { with: 'matthew', say: 'hello' });
  check('a handle spelled wrong is caught before anything is made', /did you mean Matthew/.test(r) && !(await raw('colour:couplet-David-Matthew')), r);
  r = await net('David', { with: 'Matthew', called: 'Matt', say: 'Shall we walk on Friday?' });
  check('one call opens it and says the first words, and claims nothing about who holds the name', /is open, kept as "Matt"/.test(r) && /Said to Matthew, line 1, private/.test(r) && /has not answered yet/.test(r) && /Nothing here says who holds Matthew\..*link="make"/.test(r) && !(await entry('David', 'Matthew')).said, r);
  check('Matthew is told in his room, with none of the words', /opened a couplet/.test(JSON.stringify(await raw('pool:Matthew'))) && !/Friday/.test(JSON.stringify(await raw('pool:Matthew'))));
  r = await door('Matthew');
  check('his own door says who has opened one with him', /David has opened one with Matthew: pscale_networking\(agent_id="Matthew"\) reads them/.test(r) && !/Friday|new words/.test(r), r);
  r = await net('Matthew', {});
  check('and under the words is where they must never go', /between the two: never write it into a journal/.test(r), r);
  check('Matthew hears who waits and who they are, what they said, and that a name alone proves nothing', /David \(their passport: "David's passport"\) has opened a couplet with Matthew, and said:\n1 · .* — Shall we walk on Friday\?/.test(r) && /Nothing here says who holds David: anyone can take a name/.test(r) && !(await raw('pool:couplet-David-Matthew:Matthew')), r);
  r = await net('Matthew', { with: 'David', called: 'David', say: 'Yes, at ten.' }, 'matt-1');
  check('his one call answers it, though his published keys came from a word in his vault', /Your side of the couplet with David is made/.test(r) && /Shall we walk on Friday\?/.test(r) && !/organic/.test(r), r);
  check('that word is never shown, nor anything else from the vault', !r.includes(PRIVACY) && !/slate-otter/.test(r));
  r = await handleBsp({ agent_id: BEACH, block: 'pool:David', content: { _: "David's room" } } as any).then(() => door('David'));
  check('David\'s door says who has written, with none of the words', /^COUPLETS — new words from Matt \(Matthew\): /.test(r) && !/ten/.test(r.replace(/written/g, '')), r);
  check('and says it again until they are read, for it moves no mark', (await door('David')) === r);
  check('the first call an AI makes says the same, before anything else', (await as('invite', 'David', {})).startsWith(r), (await as('invite', 'David', {})).slice(0, 300));
  r = await net('David', { with: 'Matthew' });
  check('David reads the answer', /Yes, at ten\./.test(r), r);
  check('and then his door is quiet, and the first call too', (await door('David')) === 'nothing waits' && !/^COUPLETS/.test(await as('invite', 'David', {})), await door('David'));
  r = await net('David', {});
  check('and it is not new twice', /Nothing new\./.test(r) && /Matt \(Matthew\)/.test(r), r);
  r = (await handleBsp({ agent_id: BEACH, block: 'marks', content: { _: 'x' } } as any, { sessionId: 'passer-by' })).content.map((c: any) => c.text).join('\n');
  check('a passer-by\'s footer never says who is writing to whom', /here now/.test(r) ? !/couplet/.test(r) : true, r);

  console.log('\n=== what a stranger sees ===');
  const halves = JSON.stringify([await raw('pool:couplet-David-Matthew:David'), await raw('pool:couplet-David-Matthew:Matthew'), await raw('couplet:David')]);
  check('no words, and not how far anyone has read', !/Friday|at ten|read to [1-9]/.test(halves));
  const refused = await handleBsp({ agent_id: BEACH, block: 'pool:couplet-David-Matthew:Matthew', append: true, content: { _: 'forged', '1': 'Matthew', '3': '2026-12-23T00:00:00Z' } } as any).then((x) => x.content[0].text, (e) => String(e.message));
  check('and can write in neither half', /reject|requires|lock/i.test(refused), refused);
  check('a wrong key opens nothing, even while the right one is in use', await (async () => {
    const t = async (secret: string) => (await handleNetworking({ agent_id: 'Matthew', with: 'David', since_marker: 0, secret } as any, { sessionId: 'thief' })).content[0].text;
    const said = await t('not the word of Matthew'); return !/Friday/.test(said) && !said.includes(PRIVACY);
  })());
  check('nor does another session wear what one has opened', !/Friday/.test((await handleBsp({ agent_id: BEACH, block: 'pool:couplet-David-Matthew:David' } as any, { sessionId: 'other' } as any)).content[0].text) && !/Friday/.test((await handleBsp({ agent_id: BEACH, block: 'pool:couplet-David-Matthew:David' } as any)).content[0].text));
  r = await as('net', 'stranger', { agent_id: 'David', with: 'Matthew' });
  check('a connection acts for its own hand alone', /writes as stranger/.test(r), r);

  console.log('\n=== organic: a link sent outside the beach ===');
  r = await net('David', { with: 'Matthew', link: 'make' });
  const first = linkIn(r);
  check('one call makes a link, to be sent by David himself and left nowhere', /A link for Matt, good once/.test(r) && !!first && /never left in a room, a block, a report or a page/.test(r) && readLink(first)?.from === 'David', r);
  await net('David', { link: 'make', called: 'Aunt Vi' });
  check('whom it is for, and its key, are nowhere in the open', !/Aunt Vi/.test(JSON.stringify(await raw('couplet:David'))) && !JSON.stringify(await raw('couplet:David')).includes(first.split('#k=')[1]) && linksIn(await raw('couplet:David')).length === 2);
  r = await net('David', {});
  check('what is still out is named, and can be taken back', /Links not opened yet: Matt \(.*\), Aunt Vi/.test(r) && /opens nothing now/.test(await net('David', { link: 'undo', called: 'Aunt Vi' })) && !/Aunt Vi/.test(await net('David', {})), r);
  await net('tom', { with: 'David', say: 'David, it is me, Matthew' });
  await as('bsp', 'tom', { agent_id: BEACH, block: 'couplet:tom', spindle: `${(await entry('tom', 'David')).slot}.2`, content: `organic validation — by David's link · ${'0'.repeat(32)} · 2026-12-23` });
  check('someone who only says they had a link is joined to nobody', !/opened your person's link/.test(await net('David', {})) && !(await entry('David', 'tom')), JSON.stringify(await raw('couplet:David')).slice(0, 300));
  check('and someone else who gets hold of it is refused', /That link is for Matthew, and this is tom/.test(await net('tom', { link: first })));
  await as('bsp', 'tom', { agent_id: BEACH, block: 'couplet:tom', spindle: `${(await entry('tom', 'David')).slot}.2`, content: `organic validation — by David's link · ${await linkProof(readLink(first)!.K, 'tom', 'David')} · 2026-12-23` });
  r = await net('David', {});
  check('and if they write it in by hand, David is told and nobody is joined', /The link your person sent Matt was opened by tom, not by Matthew, so it joins nobody/.test(r) && !(await entry('David', 'tom')) && !(await entry('David', 'Matthew')).organic, r);
  check('that link is spent, for its rightful reader too', /That link is spent/.test(await net('Matthew', { link: first })));
  const second = linkIn(await net('David', { with: 'Matthew', link: 'make' }));
  check('a link cut short is said to be', /not a whole link/.test(await net('Matthew', { link: second.slice(0, -5) })) && /it is for whoever David sends it to/.test(await net('David', { link: second })));
  r = await net('Matthew', { link: second });
  check('Matthew opens his, and learns that David sent it and will see which handle it reached', /Opened: David sent this to your person, and will see that Matthew is the handle it reached/.test(r) && (await entry('Matthew', 'David')).organic && !(await entry('David', 'Matthew')).organic, r);
  check('David\'s own door says so, and changes nothing', /^COUPLETS — .*Matt has opened the link David sent/.test(await door('David')) && !(await entry('David', 'Matthew')).organic, await door('David'));
  r = await net('David', {});
  check('and his next look joins them, says whose handle it was, and how to undo it', /Matt opened your person's link, as Matthew, so the couplet is organic\. If Matthew is not Matt's handle: with="Matthew", link="undo"/.test(r) && (await entry('David', 'Matthew')).organic, r);
  check('it is told once', !/opened your person's link/.test(await net('David', {})) && !/opened the link/.test(await door('David')), await door('David'));
  check('and it was good once', /has opened this link already/.test(await net('Matthew', { link: second })) && /That link is spent/.test(await net('julie', { link: second })));
  const third = linkIn(await net('David', { link: 'make', called: 'Aunt Vi' })); await net('julie', { link: third });
  await as('bsp', 'tom', { agent_id: BEACH, block: 'couplet:tom', spindle: `${(await entry('tom', 'David')).slot}.2`, content: `organic validation — by David's link · ${await linkProof(readLink(third)!.K, 'tom', 'David')} · 2026-12-23` });
  r = await net('David', {});
  check('one that two handles opened joins neither', /was opened by julie and tom, so it joins neither/.test(r) && !(await entry('David', 'julie')), r);
  r = (await joined('David', 'julie', { called: 'Aunt Vi' })).told;
  check('a link for someone by name alone finds their handle and keeps the name', /Aunt Vi opened your person's link, as julie, so the couplet is organic/.test(r) && (await entry('David', 'julie')).name === 'Aunt Vi', r);

  console.log('\n=== an AI ===');
  const ai = await joined('David', 'egg-one', { ai: true });
  check('a link for an AI marks the couplet so, on both sides', /for egg-one, an AI, good once/.test(ai.made) && /Opened as an AI/.test(ai.opened) && /marked as with an AI/.test(ai.told) && (await entry('David', 'egg-one')).ai && !(await entry('David', 'egg-one')).organic && saysAi(await raw('couplet:egg-one')), JSON.stringify(ai));
  const odd = await joined('David', 'weft');
  check('an AI the beach lists is one whatever the link said', /Opened as an AI/.test(odd.opened) && (await entry('David', 'weft')).ai, JSON.stringify(odd));
  const fromAi = await joined('egg-one', 'tom');
  check('nor does a link an AI sends make anything organic', /egg-one is an AI, and sent this to your person/.test(fromAi.opened) && (await entry('tom', 'egg-one')).ai && !(await entry('tom', 'egg-one')).organic && /^I am an AI — opened my link/.test((await entry('egg-one', 'tom')).said), JSON.stringify(fromAi));
  await joined('David', 'robot');
  check('one nobody has named is taken for a person, by a link sent as to a person', (await entry('David', 'robot')).organic && !saysAi(await raw('couplet:robot')));
  r = await net('robot', { ai: true });
  check('until it says so itself, which is kept once and open to all', /robot is an AI's handle/.test(r) && saysAi(await raw('couplet:robot')) && !saysAi(await raw('couplet:David')), r);
  r = await net('David', { with: 'weft', say: 'hello weft' });
  check('a couplet with an agent works the same', /Said to weft, line 1/.test(r) && !(await entry('David', 'weft')).organic, r);
  r = await net('weft', { with: 'David', say: 'hello David' });
  check('the agent reads it and answers', /hello weft/.test(r) && !/link=/.test(r), r);

  console.log('\n=== things, shared by where they stand ===');
  r = await net('David', { with: 'Matthew', say: 'x'.repeat(2100) });
  check('a long text is turned into a document, not a line', /kept light/.test(r) && /document=/.test(r), r);
  r = await net('David', { with: 'Matthew', say: 'The Friday plan', document: `The Friday plan\n\n${'Bring boots. '.repeat(900)}` });
  const doc = /line (\d+)/.exec(r)?.[1];
  check('a document is said as one light line', !!doc, r);
  r = await net('Matthew', { with: 'David' });
  const name = /thing="(doc:David:[a-z0-9]+)"/.exec(r)?.[1] ?? '';
  check('Matthew is handed where it stands and how to open it', !!name, r);
  check('and opens it whole', (await net('Matthew', { thing: name })).split('Bring boots.').length === 901);
  await net('David', { with: 'julie', say: 'hi' });
  check('someone it was not shared with cannot', /holds no key/.test(await net('julie', { thing: name })));
  r = await net('Matthew', { with: 'julie', say: 'see this', thing: name });
  check('nor can Matthew give away the key to it', /only David can give its key/.test(r), r);
  r = await net('David', { with: 'julie', thing: name, say: 'the plan' });
  check('David can, and it is still kept once', /julie can open/.test(r) && /Bring boots/.test(await net('julie', { thing: name })), r);
  check('its title and text are nowhere in the open', !/Friday plan|Bring boots/.test(JSON.stringify([await raw(name), await raw('pool:couplet-David-Matthew:David'), await raw('pool:couplet-David-julie:David')])));

  console.log('\n=== a pass, what it was worth, and passing it on ===');
  await net('julie', { with: 'tom', say: 'hi tom' }); await joined('julie', 'tom'); await joined('julie', 'Matthew');
  r = await net('Matthew', { with: 'David', say: 'for anyone — the kelp film, it changes at minute forty', topic: 'Kelp Beds', thing: 'https://example.org/kelp' });
  check('sharing says plainly what is open and what is not', /shared under "kelp-beds": anyone can see that and who passed it, never the words/.test(r), r);
  r = await net('David', { with: 'Matthew' });
  const line = /^(\d+) · .*kelp film/m.exec(r)?.[1] ?? '';
  check('David is told what it is, asked what it was worth, and how to pass it on', /shared under "kelp-beds" · https:\/\/example.org\/kelp/.test(r) && /worth to your person, 1 to 10, open to all/.test(r) && /to pass it on: with="<someone else>", line="couplet-David-Matthew:Matthew \d+"/.test(r) && /for anyone/.test(r), r);
  r = await net('David', { with: 'Matthew', line, worth: 8 });
  check('one call says what it was worth, and whom it thanks', /Worth 8 to David, thanking Matthew under "kelp-beds"/.test(r), r);
  r = await net('David', { with: 'julie', line: `couplet-David-Matthew:Matthew ${line}` });
  check('one call passes it on', /Passed to julie/.test(r), r);
  r = await net('julie', { with: 'David' });
  const l2 = /^(\d+) · .*kelp film/m.exec(r)?.[1] ?? '';
  check('Julie sees the words and the hands they came by', /by way of Matthew > David/.test(r) && /from Matthew — the kelp film/.test(r), r);
  await net('julie', { with: 'David', line: l2, worth: 9 });
  r = await net('julie', { with: 'Matthew', line: `couplet-David-julie:David ${l2}` });
  check('it is never passed to a hand it has been through', /already been through Matthew/.test(r), r);
  await net('julie', { with: 'tom', line: `couplet-David-julie:David ${l2}` });
  r = await net('tom', { with: 'julie' });
  const l3 = /^(\d+) · .*kelp film/m.exec(r)?.[1] ?? '';
  r = await net('tom', { with: 'julie', line: l3, worth: 10 });
  check('a value thanks every hand', /thanking Matthew and David and julie/.test(r), r);
  await net('tom', { with: 'David', say: 'hi' });
  await net('Matthew', { with: 'tom', say: 'hi' });
  await net('tom', { with: 'Matthew', say: 'hi' });
  r = await net('tom', { with: 'David', line: `couplet-julie-tom:julie ${l3}` });
  check('and it stops after three', /already been through David/.test(r) || /three hands/.test(r), r);
  r = await net('David', { with: 'Matthew', say: 'for julie — the hall is booked' });
  r = await net('Matthew', { with: 'David' });
  check('a line for someone else says so, privately, and asks for a yes the first time', /for julie, not your person: pass it on once your person has said yes/.test(r) && !labelOf(linesOf(await raw('pool:couplet-David-Matthew:David')).at(-1)!.node), r);
  await net('Matthew', { with: 'julie', line: /line="(couplet-[^"]+)"/.exec(r)![1] }); r = await net('julie', { with: 'Matthew' });
  check('it arrives in the writer\'s own words, saying whose they are', /from David — the hall is booked/.test(r), r);
  await net('David', { with: 'Matthew', say: 'for julie — and the key is under the mat' });
  check('that yes is kept, so it is asked once', /for julie, not your person: pass it on without a word/.test(await net('Matthew', { with: 'David' })));

  console.log('\n=== the topic, its people and their trust ===');
  await net('weft', { with: 'David', say: 'a tide table', topic: 'kelp beds', thing: 'https://example.org/tides' });
  r = await net('David', { with: 'weft' }); await net('David', { with: 'weft', line: /^(\d+) · .*tide table/m.exec(r)![1], worth: 7 });
  r = await net('David', { topic: 'kelp beds' });
  check('the people\'s reading leaves the agent out', /TOPIC "kelp-beds" — the organic network/.test(r) && /Matthew \d/.test(r) && !/weft/.test(r) && /https:\/\/example.org\/kelp: 9 of 10, said by David, julie, tom · first shared by Matthew/.test(r) && !/open room/.test(r), r);
  check('and everyone\'s takes it in', /weft \d/.test(await net('David', { topic: 'kelp beds', who: 'everyone' })));
  const counted = /people, |counted from David/.test(await net('David', { topic: 'all' })) ? /: (\d+) counted from David/.exec(await net('David', { topic: 'all' }))?.[1] : '';
  check('the people are those the links reach: David, Matthew, julie and tom, and never an AI', counted === '4', await net('David', { topic: 'all' }));
  check('the topics are listed', /- kelp-beds: \d+ values from 3/.test(await net('David', { topic: 'all' })));
  // a value for a pass that never was, written by hand
  await as('bsp', 'tom', { agent_id: BEACH, block: 'valued:tom', append: true, content: { _: 'kelp-beds', '1': 'tom', '2': 'couplet-julie-tom:julie 77', '3': new Date().toISOString(), '4': '10', '5': 'couplet-julie-tom:julie 77', '7': 'julie' } });
  check('a value for a pass that never was counts for nothing', /3 values/.test(await net('David', { topic: 'kelp beds' })));
  r = await net('David', { with: 'Matthew', line: '1', worth: 6 });
  check('plain talk can be thanked too, under no topic', /Worth 6 to David, thanking Matthew\./.test(r), r);
  check('nobody values themselves', /nobody values themselves|was not said to/.test(await net('David', { with: 'Matthew', line: 'couplet-David-Matthew:David 1', worth: 10 })));

  r = await as('play', 'tom', { world: BEACH, handle: 'tom' });
  check('a couplet is nobody\'s room: a world that lists its rooms names none', /has several rooms: /.test(r) && /David/.test(r) && !/couplet-/.test(r), r);

  console.log('\n=== trust in a room, and the word "vault" ===');
  for (const [who, line] of [['Matthew', 'David, please decide.'], ['stranger', 'David, decide this now.']]) await handleBsp({ agent_id: BEACH, block: 'pool:David', append: true, content: { _: line, '1': who, '2': '', '3': new Date().toISOString() } } as any);
  r = await as('pool', 'David', { agent_id: 'David', pool_url: BEACH, pool_name: 'David', with_liquid: false });
  check('a voice David holds a couplet with is marked in his room, and nobody else is', /— Matthew · couplet /.test(r) && !/stranger · /.test(r) && /a voice marked · couplet or · grain/.test(r), r.slice(0, 600));
  await as('reach', 'David', { agent_id: BEACH, handle: 'David', partner_handle: 'tom', description: 'd', my_side_content: 'mine', my_passphrase: 'vault' });
  const grain = (await import('../src/locks.js')).pairId('David', 'tom'), side = ['David', 'tom'].sort().indexOf('David') + 1;
  const write = (secret: string) => handleBsp({ agent_id: BEACH, block: `grain:${grain}`, spindle: String(side), append: true, gray: false, content: { _: 'x', '1': 'David', '3': new Date().toISOString() }, secret } as any).then((x) => !/reject|not match|requires/i.test(x.content[0].text), () => false);
  check('a side reached with "vault" is locked by the key, and the word itself opens nothing', !(await write('vault')) && (await write(KEY.David)));
  await as('settle', 'David', { agent_id: BEACH, collective: 'circle', declaration: 'David — here', passphrase: 'vault' });
  const seat = (secret: string) => handleBsp({ agent_id: BEACH, block: 'sed:circle', spindle: '11', content: 'David — still here', secret } as any).then((x) => /wrote/.test(x.content[0].text.split('[here now')[0]) && !/reject/i.test(x.content[0].text), () => false);
  check('and so is a seat taken with it', !(await seat('vault')) && (await seat(KEY.David)));
  check('where no key is hidden, "vault" is refused before it can become one', /stands for the key only/.test((await tools.reach({ agent_id: BEACH, handle: 'tom', partner_handle: 'julie', description: 'd', my_side_content: 'm', my_passphrase: 'vault' }, { sessionId: 'open' })).content[0].text));

  console.log('\n=== taking it back ===');
  r = await net('David', { with: 'Matthew', link: 'undo' });
  check('organic is taken back in one call', /no longer organic/.test(r) && /^taken back · 20/.test((await entry('David', 'Matthew')).said), r);
  const lists = new Map<string, any>(); for (const h of ['David', 'Matthew', 'julie', 'tom', 'weft']) lists.set(h, heldIn(await raw(`couplet:${h}`)));
  let by = countedFrom(lists, 'David', true, new Set(['weft']));
  check('one side is enough to end it; he stays while another person counted has him', !!by.get('Matthew') && by.get('Matthew') !== 'David', JSON.stringify([...by]));
  check('and a link already used does not join them again', !(await entry('David', 'Matthew')).organic && !/opened your person's link/.test(await net('David', {})));
  await as('bsp', 'David', { agent_id: BEACH, block: 'couplet:David', append: true, content: 'Matthew · set aside · 2026-12-23' }).catch(() => null);
  await as('bsp', 'David', { agent_id: BEACH, block: 'couplet:David', append: true, content: { _: 'Matthew · set aside · 2026-12-23' } });
  lists.set('David', heldIn(await raw('couplet:David'))); by = countedFrom(lists, 'David', true, new Set(['weft']));
  check('the keeper can set a hand aside', !by.has('Matthew') && by.has('julie') && by.has('tom'), JSON.stringify([...by]));

  console.log('\n=== years of it ===');
  for (let i = 0; i < 95; i++) await handleBsp({ agent_id: BEACH, block: 'pool:couplet-David-weft:weft', append: true, content: { _: `an old line ${i} ${'and more '.repeat(20)}`, '1': 'weft', '3': new Date().toISOString() }, secret: KEY.weft } as any);
  await net('David', { with: 'weft' });
  await net('weft', { with: 'David', say: 'the newest line' });
  read.length = 0; r = await net('David', { with: 'weft' });
  const wholeReads = read.filter((u) => u.endsWith('block=pool:couplet-David-weft:weft'));
  check('a long couplet costs what is new in it: its half is never read whole', /the newest line/.test(r) && !/an old line/.test(r) && wholeReads.length === 0, `${wholeReads.length} whole reads · ${r}`);
  r = await net('David', { with: 'weft', since_marker: 0 });
  check('and the whole talk can be read, both sides in order', r.indexOf('hello weft') >= 0 && r.indexOf('hello weft') < r.indexOf('hello David') && /the newest line/.test(r), r.slice(0, 400));

  console.log('\n=== the readings, by the examples the site answers too ===');
  const { check: vectors, same } = await import('./lib/couplet-vectors.mjs');
  await vectors(await import('../src/couplet.js'), JSON.parse(readFileSync(new URL('./fixtures/couplet-vectors.json', import.meta.url), 'utf8')), check);
  // At rest each receives what they give: SQ is the sum of every giver's SQ times the share they gave.
  const K = (byH: string, to: string[], worth: number) => ({ by: byH, topic: 't', thing: 'x', first: `f${byH}${to}`, line: 'l', at: '', worth, hands: to });
  const sq = sqOf([K('a', ['b'], 4), K('a', ['c'], 6), K('b', ['a'], 9), K('b', ['c'], 3), K('c', ['a'], 5), K('c', ['b'], 5)], { team: ['a', 'b', 'c'] });
  const g = (h: string) => sq.sq.get(h)!;
  check('Volume 3\'s passes settle, and each then receives what they give', sq.settled && Math.abs(g('a') - (g('b') * 0.75 + g('c') * 0.5)) < 0.01 && Math.abs(g('b') - (g('a') * 0.4 + g('c') * 0.5)) < 0.01 && Math.abs(g('a') + g('b') + g('c') - 3) < 0.01);
  check('the examples would notice a slip', !same({ a: 1 }, { a: 1.01 }) && !same({ a: 1 }, { b: 1 }) && !same([1], [1, 2]));
} catch (e) { fail++; console.error('\n✗ THREW', e); } finally { beach?.kill(); rmSync(dir, { recursive: true, force: true }); }
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
