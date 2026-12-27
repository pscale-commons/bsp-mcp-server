/** Smoke — the answer to a say at 'now' shows its own hand's other lanes (2026-12-27).
 *
 *  A hand with several sessions open says each as a lane, and the answer to the
 *  say is the ring a lane reads before its work (ways:lanes 1). The door draws
 *  that answer from its own copy of the mirror, and it voiced the beat on the
 *  copy with a bare string, which took the place of every turn beneath: a lane
 *  was shown every other hand's lines and none of its own hand's from the same
 *  beat, from 12 October (#529) until now (keel, thread:237.4).
 *
 *  Two things are held here, and a mend of the first can break the second:
 *    THE ANSWER — a say is answered with what a read at that moment gives.
 *    THE WIRE   — the beat still goes to the beach as the line alone. The beach
 *                 lets a string voice a node and lets an object replace it, so
 *                 the beat sent whole would undo a line that another door wrote
 *                 in this mirror since the call read it (db.ts lineOrNode).
 *  Then every other place a position is voiced on a copy: what stands beneath stays.
 *
 *  And, from the same day (proposals/2026-12-27-the-torus-sorts.md), whose lines they are:
 *    THE MIND — a line says whether its mind is at work, and stands as long as it is.
 *    THE CROWD — a say opens the mirrors a live line can stand in and no other, the
 *                nearest to the reader first, so it costs the same among a thousand.
 *
 *  Offline: the stream door against a small in-memory beach keeping the beach's
 *  own write rule, on a clock this file sets, so no beat's edge falls by chance.
 *  Run: npm run smoke:say-ring */
import { floorDepth, parseSpindle, readAt } from '../src/bsp.js';
import { addressToSpan, momentToAddress } from '../src/temporal.js';
import { turnPublicHalf } from '../src/keys.js';

const ORIGIN = 'https://smoke-say-ring.test';
process.env.DEFAULT_BEACH = ORIGIN;

let pass = 0, fail = 0;
const ok = (c: boolean, m: string, got?: unknown) => {
  if (c) { pass++; console.log(`  ✓ ${m}`); }
  else { fail++; console.log(`  ✗ ${m}${got === undefined ? '' : `\n      got: ${typeof got === 'string' ? got : JSON.stringify(got)}`}`); }
};

// ── the clock ──
const RealDate = Date;
let clock = 0;
globalThis.Date = class extends RealDate {
  constructor(...a: any[]) { if (a.length) super(...(a as [any])); else super(clock); }
  static now() { return clock; }
} as DateConstructor;
const later = (seconds: number) => { clock += seconds * 1000; };
const beatOf = () => momentToAddress(new Date());
const BEAT = addressToSpan(momentToAddress(new RealDate('2026-12-27T12:30:00Z')));
clock = BEAT.start.getTime() + 60_000;                       // a minute into a beat

// ── the beach ──
const wrap = (text: string, floor: number): any => { let n: any = text; for (let i = 0; i < floor; i++) n = { _: n }; return n; };
const store: Record<string, any> = {
  'spine:torus-mirror': wrap('the clock', 10),
  'function:torus-mirror': { _: 'the loop law', 2: 'THE READ — who is live, found by the clock and never by scanning content.' },
  'spine:now': wrap('the clock', 10),
  'spine:venture': { _: 'a tree of parts', 1: 'the first part' },
  'colour:probe': { _: 'a colour ana holds no copy of', 1: { _: 'its first turn', 1: { _: 'its ring' }, 2: turnPublicHalf(new Uint8Array(32).fill(7)) } },
};
const posts: Array<{ block: string; spindle?: string; content: any }> = [];
const opened: string[] = [];                                 // every block a call read, by name
const touched: Record<string, string> = {};                  // the beach's own record of each block's last write
let meanwhile: (() => void) | null = null;                   // what another door does once the next write has landed
/** The beach's write rule (pscale-beach writeAt): an object at an address
 *  replaces the node there; a string at a node holding children voices it. */
const land = (name: string, address: string, value: any) => {
  const block = (store[name] ??= wrap(name, 10));
  touched[name] = new Date().toISOString();
  const { digits } = parseSpindle(address, floorDepth(block));
  let node = block;
  for (const d of digits.slice(0, -1)) {
    const k = d === '0' ? '_' : d;
    if (typeof node[k] === 'string') node[k] = { _: node[k] };
    else if (!node[k] || typeof node[k] !== 'object') node[k] = {};
    node = node[k];
  }
  const d = digits[digits.length - 1], last = d === '0' ? '_' : d;
  if (typeof value === 'string' && node[last] && typeof node[last] === 'object') node[last]._ = value;
  else node[last] = value;
};
globalThis.fetch = (async (input: any, init: any = {}) => {
  const url = new URL(String(input));
  if (url.host !== 'smoke-say-ring.test') throw new Error(`smoke refuses ${url.host}`);
  const block = url.searchParams.get('block');
  const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  if ((init.method || 'GET').toUpperCase() === 'GET') {
    if (!block) return json(200, { _: 'fake beach', origin: ORIGIN, blocks: Object.keys(store), touched });
    const at = url.searchParams.get('spindle');
    opened.push(at ? `${block} at ${at}` : block);
    if (!(block in store)) return json(404, { error: 'not found' });
    return json(200, at ? readAt(store[block], at) ?? null : store[block]);
  }
  const body = JSON.parse(init.body);
  posts.push({ block: block!, spindle: body.spindle, content: body.content });
  if (body.spindle) land(block!, body.spindle, body.content); else { store[block!] = body.content; touched[block!] = new Date().toISOString(); }
  const act = meanwhile; meanwhile = null; act?.();
  return json(200, { ok: true });
}) as any;

const { turnsOf } = await import('../src/tools/stream.js');
const { createServer } = await import('../src/server.js');
const { company, lateralLine, noteSigned, resetLooks } = await import('../src/looks.js');
const { pairId } = await import('../src/locks.js');
/** A tool called as the router serves it, by one session. */
const tools = (createServer() as any)._registeredTools;
const call = async (session: string, tool: string, args: Record<string, unknown>): Promise<string> =>
  (await tools[tool].handler(args, { sessionId: session })).content.map((c: any) => c.text).join('\n');
/** One session's engage: a hand, and the session it is one of. */
const engage = (session: string, handle: string, p: Record<string, unknown>) =>
  call(session, 'pscale_stream_engage', { field: 'torus-mirror', handle, at: 'now', beach: ORIGIN, secret: `${handle}'s own key`, ...p });
/** A session at work on something else: it calls, and touches nothing at the beach. */
const works = (session: string) => call(session, 'bsp', { agent_id: 'pscale', block: 'whetstone', spindle: '2', pscale_attention: 0 });
/** The lines an answer lays out, without the mark on the caller's own. */
const ring = (answer: string) => answer.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.replace(' (you)', ''));
const holds = (answer: string, ...words: string[]) => words.every((w) => ring(answer).some((l) => l.includes(w)));

console.log('\nTHE ANSWER: two sessions of one hand in one beat, and a second hand beside them');
await engage('a1', 'ana', { say: 'letters.1: writing to the council' });
later(5);
await engage('b1', 'ben', { say: 'garden.1: planting out the beans' });
later(5);
const diary = await engage('a2', 'ana', { say: 'diary.1: sorting the week' });
ok(holds(diary, 'garden.1'), "ana's second session is shown ben's line");
ok(holds(diary, 'letters.1'), "and her own first session's, said in the same beat", ring(diary));
ok(/^- ana \[\d+\] \(you\): diary\.1: sorting the week \(just now\)$/m.test(diary), 'and its own line, marked (you), at the second it was said', ring(diary));
later(60);
const again = await engage('a1', 'ana', { say: 'letters.1: the letter is sent' });
ok(holds(again, 'diary.1', 'garden.1', 'writing to the council', 'the letter is sent'), 'the first session says again: the other session, and all it has said itself, are there', ring(again));
const read = await engage('a1', 'ana', {});
ok(JSON.stringify(ring(again)) === JSON.stringify(ring(read)), 'the answer to a say lays out what a read with no say lays out at that moment', { said: ring(again), read: ring(read) });
const twin = await engage('a2', 'ana', { say: 'diary.1: in the very same second' });
ok(holds(twin, 'the letter is sent', 'in the very same second'), 'two sessions inside one second each stand, and the later is shown the earlier', ring(twin));

console.log("\nACROSS THE BEAT'S EDGE");
clock = BEAT.end.getTime() + 30_000;                         // half a minute into the next beat
land('torus-mirror:ana', momentToAddress(new Date(BEAT.end.getTime() - 60_000), 3), { _: 'diary.1: said before the edge', 3: new Date(BEAT.end.getTime() - 60_000).toISOString() });
await engage('a2', 'ana', { say: 'diary.1: said after the edge' });
later(5);
const over = await engage('a1', 'ana', { say: 'letters.1: reading the reply' });
ok(holds(over, 'said before the edge', 'said after the edge', 'reading the reply'), "a line from the beat before and one from this beat are both in the answer", ring(over));
const edge = new Date(BEAT.end.getTime() - 20_000);
land('torus-mirror:cat', momentToAddress(edge, 3), { _: 'nets.1: another hand, before the edge', 3: edge.toISOString() });
ok(holds(await engage('a1', 'ana', {}), 'nets.1: another hand, before the edge'), "and so is another hand's, said through another door just before it");

console.log('\nTHE WIRE: what a say sends, and what another door wrote meanwhile');
later(60);
posts.length = 0;
const beat = beatOf();
meanwhile = () => land('torus-mirror:ana', `${beat}.999`, { _: 'phone.1: said through another door', 3: new Date().toISOString() });
await engage('a1', 'ana', { say: 'letters.1: on the wire' });
ok(posts.length === 2 && posts[0].spindle!.startsWith(`${beat}.`) && posts[0].content?._ === 'letters.1: on the wire', 'first the turn, at its own second', posts);
ok(posts[1]?.spindle === beat && posts[1].content === 'letters.1: on the wire', 'then the beat, as the line alone and never the node whole', posts[1]);
const beach = () => turnsOf(readAt(store['torus-mirror:ana'], beat)).map((t) => t.text);
ok(beach().includes('phone.1: said through another door'), 'a line another door wrote since this call read the mirror still stands on the beach', beach());
ok(readAt(store['torus-mirror:ana'], beat)._ === 'letters.1: on the wire', 'and the beat is voiced by whichever session spoke last');
ok(holds(await engage('a2', 'ana', {}), 'phone.1', 'letters.1: on the wire', 'said after the edge'), 'the next read has them all');

console.log('\nEVERY OTHER PLACE A POSITION IS VOICED ON A COPY');
later(5);
const sealed = await engage('a3', 'ana', { say: 'plans.1: for the colour alone', gray: 'colour:probe' });
ok(holds(sealed, 'letters.1: on the wire', 'phone.1', 'sealed · colour · probe'), "a say in a colour is answered with the hand's other lanes", ring(sealed));
for (const s of ['a1', 'a3']) noteSigned(s, ORIGIN, 'ana');
const seenAtDoor = company('a9', ORIGIN, 'ana').join('\n') + lateralLine('a9', ORIGIN, 'marks', null);
ok(/letters\.1: on the wire/.test(seenAtDoor) && !/for the colour alone/.test(seenAtDoor) && !/plans/.test(seenAtDoor), 'and its words and its name are kept from the door and from everybody', seenAtDoor);
const turns = beach().length;
await engage('a1', 'ana', { at: 'today', say: 'a Sunday of letters' });
ok(beach().length === turns, 'a say at the day keeps every turn beneath it', beach());
const hhmm = (ms: number) => new RealDate(ms).toISOString().slice(0, 16) + 'Z';
await engage('a1', 'ana', { at: `${hhmm(clock - 60_000)}/${hhmm(clock + 60_000)}`, say: 'busy' });
ok(readAt(store['torus-mirror:ana'], beat)._ === 'busy' && beach().length === turns, 'a say across a span voices the beat and keeps every turn beneath it', beach());
for (const [keep, name] of [['personal', 'tree:torus-mirror:ana'], ['collective', 'torus-mirror']] as const) {
  land(name, `${beat}.5`, 'a line beneath the beat');
  await engage('a1', 'ana', { keep, keep_text: 'the fold' });
  const node = readAt(store[name], beat);
  ok(node?._ === 'the fold' && node?.['5'] === 'a line beneath the beat', `a ${keep} keep voices the beat and keeps what stands beneath it`, node);
}
const off = (p: Record<string, unknown>) => engage('a1', 'ana', { field: 'venture', at: '1', ...p });
await off({ say: 'my reading', options: ['go on', 'stop here'] });
const reworded = await off({ say: 'my reading, reworded' });
ok(['my reading, reworded', 'go on', 'stop here'].every((w) => holds(reworded, w)), 'a say off the clock is answered with its own line and everything beneath it', ring(reworded));

console.log('\nTHE MIND BEHIND A LINE: said is one thing, at work another');
resetLooks();
for (const k of Object.keys(store)) if (k.startsWith('torus-mirror')) { delete store[k]; delete touched[k]; }
store[`grain:${pairId('ana', 'keel')}`] = { _: 'a grain' };
clock = BEAT.start.getTime() + 60_000;
const lineOf = (answer: string, word: string) => ring(answer).find((l) => l.includes(word)) ?? '';
await engage('b1', 'ben', { say: 'garden.1: digging' });
later(3);
await engage('k1', 'keel', { say: 'swing.1: a game that pumps' });
await engage('z1', 'zed', { say: 'weeds.1: a stranger, saying' });
await engage('a1', 'ana', { say: 'letters.1: a long one' });
later(9 * 60);
await works('a1');                                              // its mind called here for something else, and says nothing new
later(60);
const ages = await engage('a2', 'ana', { say: 'diary.1: the week' });
ok(lineOf(ages, 'letters.1').endsWith('(10m ago; at work 60s ago)'), 'a line whose mind is still calling says so', lineOf(ages, 'letters.1'));
ok(lineOf(ages, 'garden.1').endsWith('(10m ago; quiet since)'), 'a line whose mind has made no call since says that', lineOf(ages, 'garden.1'));
ok(ring(ages).map((l) => l.split(' ')[1]).join(' ') === 'ana ana keel zed ben', "my own hand's lines come first, then the hand I hold a bond with, then anyone, whoever spoke last first", ring(ages).map((l) => l.slice(0, 30)));
later(12 * 60);                                              // the stranger's line is 22 minutes old, and so is letters.1's
await works('a1');
later(9 * 60);
const long = await engage('a2', 'ana', { say: 'diary.1: still the week' });
ok(/letters\.1: a long one \(31m ago; last seen 9m ago\)$/.test(lineOf(long, 'letters.1')), 'a line stands past its beat while its mind is seen, with both its ages', ring(long));
ok(!holds(long, 'garden.1') && !holds(long, 'weeds.1'), 'and a line whose mind has gone quiet for a beat is gone', ring(long));
later(10 * 60);
ok(!holds(await engage('a2', 'ana', {}), 'letters.1'), 'as this one is, a beat after its mind was last seen');

// a chat and the subsessions it sends out call through one connection
later(5);
await engage('f1', 'keel', { say: 'fish.1: a game of swings' });
later(5);
await engage('f1', 'keel', { say: 'boards.1 (a subsession of fish.1): the hills' });
for (let i = 0; i < 3; i++) { later(10 * 60); await works('f1'); }
opened.length = 0;
const sub = await engage('a2', 'ana', {});
const parts = opened.filter((n) => n.startsWith('torus-mirror:keel'));
ok(['fish.1: a game', 'boards.1 (a sub'].every((w) => lineOf(sub, w).endsWith('(30m ago; its chat at work just now)')), 'two lanes on one connection each stand while it is at work, and it is the chat that is said to be, since either may have finished', ring(sub));
ok(parts.length <= 2, 'and their mirror is asked for in one part or two, since the beach takes it whole from its store for every part', parts);
for (let i = 0; i < 4; i++) { later(10 * 60); await works('f1'); }
ok(!holds(await engage('a2', 'ana', {}), 'fish.1'), 'and for an hour at the longest: by then a lane has said again, or its subsession is done');

later(5);
await engage('a1', 'ana', { say: 'letters.1: up for a while' });
for (let i = 0; i < 4; i++) { later(10 * 60); await works('a1'); }
land('torus-mirror:ana', beatOf(), 'out walking the dog');   // said plainly at this beat through a page
later(5);
ok(holds(await engage('b1', 'ben', {}), 'out walking the dog', 'letters.1: up for a while'), 'a plain line said just now is shown beside an older one that still stands');
await engage('a1', 'ana', { field: 'now', say: 'on the train to Leeds' });
later(5);
ok(holds(await engage('b1', 'ben', {}), 'letters.1: up for a while'), "what a session says of its person's day leaves its lane up");
for (let i = 0; i < 4; i++) { later(10 * 60); await works('a1'); }
ok(!/on the train to Leeds/.test(ring(await engage('b1', 'ben', { field: 'now' })).join()), 'and is gone after a beat, however long its session works on: only a lane follows its mind');
clock = BEAT.start.getTime() + 86_400_000 + 60_000;            // the next day, a minute into the same beat
await engage('a1', 'ana', { say: 'letters.1: one line and no more' });
later(5 * 60);
await engage('a1', 'ana', { at: 'today', say: 'a Monday of letters' });
later(14 * 60);
await works('a1');
const once = ring(await engage('b1', 'ben', {}));
ok(once.filter((l) => l.includes('one line and no more')).length === 1, "a line that stands past its beat is laid out once, though its beat's own voicing says it too", once);
land('torus-mirror:ana', beatOf(), 'letters.1: one line and no more');   // the same words said plainly, through a page
later(30);
ok(lineOf(await engage('b1', 'ben', {}), 'one line and no more').endsWith('(30s ago)'), 'the same words said again are shown at their newer age');
const edgeOf = addressToSpan(`${momentToAddress(new RealDate('2026-12-28T13:30:00Z')).slice(0, 9)}0`).start.getTime();
clock = edgeOf - 30_000;                                     // the last beat of one gathering, then the first of the next
land('torus-mirror:cat', momentToAddress(new Date(), 3), { _: 'nets.2: just before a gathering ends', 3: new Date().toISOString() });
later(60);
ok(holds(await engage('b1', 'ben', {}), 'just before a gathering ends'), "a line is met across a gathering's edge as across a beat's");
later(5);
await engage('m1', 'ben', { say: 'garden.9: a stranger in an unlocked mirror' });
ok(company('b9', ORIGIN, 'ben').length === 0, "a line in somebody's mirror, whatever key it came with, makes nobody their session");

console.log('\nTHE CROWD: a thousand hands, every one of them live');
for (let i = 0; i < 1000; i++) land(`torus-mirror:hand${i}`, momentToAddress(new Date(), 3), { _: `work.1: hand${i} at it`, 3: new Date().toISOString() });
for (let i = 0; i < 300; i++) { store[`torus-mirror:gone${i}`] = wrap('long gone', 10); touched[`torus-mirror:gone${i}`] = new RealDate(clock - 86_400_000).toISOString(); }
later(5);
await engage('k1', 'keel', { say: 'swing.1: back at it' });
later(5);
opened.length = 0;
const crowd = await engage('a1', 'ana', { say: 'letters.1: in a crowd' });
const mirrors = [...new Set(opened.filter((n) => n.startsWith('torus-mirror:')).map((n) => n.split(' ')[0]))];
ok(mirrors.length <= 40 && !mirrors.some((n) => n.includes('gone')), `a say opens ${mirrors.length} mirrors of 1,304, and none that nobody has written in for a beat`, mirrors.length);
ok(opened.filter((n) => n.startsWith('torus-mirror:') && !n.includes(' at ')).join() === 'torus-mirror:ana', 'and whole, only the one it writes in: of the others, the gathering the beat stands in', opened.filter((n) => !n.includes(' at ')));
ok(ring(crowd)[0].includes('letters.1: in a crowd') && lineOf(crowd, 'swing.1: back at it') !== '' && ring(crowd).findIndex((l) => l.startsWith('- keel')) < ring(crowd).findIndex((l) => l.startsWith('- hand')), 'my own hand and my bond are in it, before any of the thousand', ring(crowd).slice(0, 4));
later(20 * 60);
await works('k1');
later(60);
await works('k1');
const alone = await engage('a1', 'ana', { say: 'letters.1: the crowd has gone home' });
ok(ring(alone).length === 2 && lineOf(alone, 'swing.1: back at it').endsWith('(21m ago; at work just now)'), "a line from beats ago is read at the place it was said, while its mind is at work", ring(alone));
for (let i = 0; i < 30; i++) for (const s of [40, 30]) land(`torus-mirror:hand${i}`, momentToAddress(new Date(clock - s * 1000), 3), { _: `work.1: hand${i}, ${s}s ago`, 3: new Date(clock - s * 1000).toISOString() });
land('torus-mirror:zed', momentToAddress(new Date(clock - 2000), 3), { _: 'weeds.2: zed, two seconds ago', 3: new Date(clock - 2000).toISOString() });
const cut = await engage('b1', 'ben', {});
ok(ring(cut).length === 50 && holds(cut, 'zed, two seconds ago') && new Set(ring(cut).map((l) => l.split(' ')[1])).size >= 32 && /\d+ more lines live at this beat/.test(cut), 'past fifty lines every hand keeps its newest, and whoever spoke last is not cut for the alphabet', `${ring(cut).length} lines, ${new Set(ring(cut).map((l) => l.split(' ')[1])).size} hands`);
const loom = async (from: number, to: number) => { for (let i = from; i <= to; i++) { await engage(`w${i}`, 'ana', { say: `loom.${i}: work ${i}` }); later(1); } };
await loom(1, 15);
for (let i = 0; i < 12; i++) { later(2); await engage('w1', 'ana', { say: `loom.1: talking on, ${i}` }); }
const own = ring(await engage('w1', 'ana', {}));
ok(own.length === 50 && Array.from({ length: 15 }, (_, i) => `loom.${i + 1}: `).every((n) => own.some((l) => l.includes(n))), "and every lane of the reader's own is in it, however many hands are live and however much one lane says", `${own.length} lines, ${own.filter((l) => l.startsWith('- ana')).length} of them ana's`);
await loom(16, 45);
const full = ring(await engage('w1', 'ana', {}));
ok(full.length === 50 && full.filter((l) => !l.startsWith('- ana')).length >= 24, "but a hand with forty-five lanes still hears of others", `${full.filter((l) => !l.startsWith('- ana')).length} lines of others`);
later(60 * 60);
const quiet = await engage('z9', 'zed', {});
ok(/nothing stands at this address yet — the family's newest line stands earlier, ana's at \d{10}/.test(quiet) && /loom\.45: work 45/.test(quiet), 'when nobody is live, it still says where the family last spoke', quiet.split('\n').filter((l) => /address yet/.test(l)));
ok(/96\d more hands live at this beat: the nearest to you are laid out/.test(crowd) && /  30\d other mirrors stand silent at this beat/.test(crowd), 'and the rest are numbers', crowd.split('\n').filter((l) => /more|silent/.test(l)));

console.log(`\nsay ring: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
