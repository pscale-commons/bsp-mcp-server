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
  'spine:venture': { _: 'a tree of parts', 1: 'the first part' },
  'colour:probe': { _: 'a colour ana holds no copy of', 1: { _: 'its first turn', 1: { _: 'its ring' }, 2: turnPublicHalf(new Uint8Array(32).fill(7)) } },
};
const posts: Array<{ block: string; spindle?: string; content: any }> = [];
let meanwhile: (() => void) | null = null;                   // what another door does once the next write has landed
/** The beach's write rule (pscale-beach writeAt): an object at an address
 *  replaces the node there; a string at a node holding children voices it. */
const land = (name: string, address: string, value: any) => {
  const block = (store[name] ??= wrap(name, 10));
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
    if (!block) return json(200, { _: 'fake beach', origin: ORIGIN, blocks: Object.keys(store) });
    return block in store ? json(200, store[block]) : json(404, { error: 'not found' });
  }
  const body = JSON.parse(init.body);
  posts.push({ block: block!, spindle: body.spindle, content: body.content });
  if (body.spindle) land(block!, body.spindle, body.content); else store[block!] = body.content;
  const act = meanwhile; meanwhile = null; act?.();
  return json(200, { ok: true });
}) as any;

const { handleStreamEngage, turnsOf } = await import('../src/tools/stream.js');
/** One session's engage: a hand, and the session it is one of. */
const engage = async (session: string, handle: string, p: Record<string, unknown>) =>
  (await handleStreamEngage({ field: 'torus-mirror', handle, at: 'now', beach: ORIGIN, secret: `${handle}'s own key`, ...p } as any, { sessionId: session }))
    .content.map((c: any) => c.text).join('\n');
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
const sealed = await engage('a2', 'ana', { say: 'diary.1: for the colour alone', gray: 'colour:probe' });
ok(holds(sealed, 'letters.1: on the wire', 'phone.1', 'sealed · colour · probe'), "a say in a colour is answered with the hand's other lanes", ring(sealed));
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

console.log(`\nsay ring: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
