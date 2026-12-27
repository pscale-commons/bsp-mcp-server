/** smoke:looks — the reflection, pure. Every other session on the beach is
 *  heard, nearest first — this block by address, then a block of the same hand
 *  or field, then elsewhere — and only what has changed since the listener was
 *  last told. Another beach, a table, or the window's end shows nothing. A door
 *  that is given a name keeps it. Sentinels are the caller's business (bsp.ts
 *  skips them). */
import { BEAT_MS, beachKey, company, declareHand, laneNamed, lateralLine, looksWindow, nameAtTheDoor, near, noteCall, noteLook, noteNames, noteSay, noteSigned, resetLooks, sharedPrefix, reflect, LOOKS_WINDOW_MS } from '../src/looks.js';
import { pairId } from '../src/locks.js';
import { resolveFederationOrigin } from '../src/db.js';

let fails = 0;
function check(name: string, ok: boolean, got?: string): void {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${ok ? '' : `\n      got: ${got}`}`);
  if (!ok) fails++;
}

const B = 'https://beach.happyseaurchin.com';
const t0 = 1_000_000;

// ── one block: named and unnamed, self excluded, nearest address first ──
resetLooks();
declareHand('A', 'cowrie');
noteLook('A', B, 'pool:sand-trial', '4.2', false, t0);
noteLook('B', B + '/', 'pool:sand-trial', '4.26', false, t0 + 5_000);
noteLook('C', B, 'pool:sand-trial', '7', true, t0 + 8_000);
const forB = lateralLine('B', B, 'pool:sand-trial', '4.26', t0 + 10_000);
check('B hears cowrie and someone, itself excluded', /2 others on this beach/.test(forB) && /cowrie looked at 4\.2 \(10s ago\)/.test(forB) && /someone wrote at 7 \(2s ago\)/.test(forB) && !/4\.26/.test(forB), forB);
check('nearest address first', forB.indexOf('cowrie') < forB.indexOf('someone'), forB);

// ── only what has changed ──
check('nothing new, nothing said', lateralLine('B', B, 'pool:sand-trial', '4.26', t0 + 12_000) === '');
noteLook('C', B, 'pool:sand-trial', '4', false, t0 + 14_000);
const moved = lateralLine('B', B, 'pool:sand-trial', '4.26', t0 + 15_000);
check('a move is said, and only the move', /2 others on this beach/.test(moved) && /new since you last looked/.test(moved) && /someone looked at 4 \(1s ago\)/.test(moved) && !/cowrie/.test(moved), moved);

// ── beach-wide: this block, then a near block, then elsewhere ──
resetLooks();
declareHand('A', 'weft');
declareHand('K', 'keel');
noteLook('A', B, 'watch:weft', '515', true, t0);
noteLook('K', B, 'pool:keel', '26', false, t0 + 1_000);
noteLook('H', B, 'shell:weft', '5.3', false, t0 + 2_000);
const wide = lateralLine('Z', B, 'shell:weft', '5.6', t0 + 3_000);
check('everyone on the beach is heard', /3 others on this beach/.test(wide) && !/new since/.test(wide), wide);
check('this block first, by its address alone', /someone looked at 5\.3 \(1s ago\)/.test(wide) && wide.indexOf('5.3') < wide.indexOf('watch:weft'), wide);
check('a near block is named, before one elsewhere', /weft wrote at watch:weft 515/.test(wide) && /keel looked at pool:keel 26/.test(wide) && wide.indexOf('watch:weft') < wide.indexOf('pool:keel'), wide);
check('near is of the same hand or field, never a shared role', near('shell:weft', 'watch:weft') && near('spine:now', 'now:weft') && near('now', 'spine:now') && !near('pool:weft', 'pool:keel') && !near('market', 'pool:alder'));

// ── another beach is another room; a table is its own beach; the window closes ──
check('another beach is another room', lateralLine('Z2', 'https://beach.idiothuman.com', 'shell:weft', null, t0 + 3_000) === '');
check('a table is its own beach', lateralLine('Z3', B + '/w/torus-market', 'market', null, t0 + 3_000) === '');
check('the window closes', lateralLine('Z4', B, 'shell:weft', null, t0 + LOOKS_WINDOW_MS + 20_000) === '');

// ── and one beach is one room, however its address is typed: a bare host that stands for beach.<host> among them ──
resetLooks();
const realFetch = globalThis.fetch;
globalThis.fetch = (async (u: any) => new Response('{}', { status: String(u).startsWith('https://beach.tidepool.test/') ? 200 : 404 })) as any;
await resolveFederationOrigin('https://tidepool.test');
globalThis.fetch = realFetch;
noteLook('A', 'https://tidepool.test', 'marks', null, false, t0);
const typedWays = ['https://beach.tidepool.test', 'https://Tidepool.test:443/', 'https://tidepool.test/.well-known/pscale-beach?block=marks'];
check('one beach is one room, however its address is typed', typedWays.every((u, i) => /1 other on this beach/.test(lateralLine(`Z${i}`, u, 'marks', null, t0 + 1_000))), typedWays.map(beachKey).join(' '));

// ── what a few people hold among themselves is never named in passing: a pair's lines, and a talk with its key and its listeners ──
resetLooks();
declareHand('K', 'keel');
for (const block of ['couplet:ann:bo', 'colour:couplet-ann-bo', 'valued:ann', 'convo:dawn-fox', 'colour:convo-dawn-fox', 'convo:dawn-fox:keel', 'function:convo:dawn-fox', 'convo-amber-otter:keel', 'tree:convo:dawn-fox:keel', 'pool:convo-dawn-fox'])
  noteLook('K', B, block, '2026434416', true, t0);
check('a pair and a talk are nobody else’s news', lateralLine('L', B, 'convo:dawn-fox', null, t0 + 1_000) === '', lateralLine('L2', B, 'pool:x', null, t0 + 1_000));
noteLook('K', B, 'function:convo', '1', false, t0 + 2_000);
check('the law of every talk is still the beach’s', /keel looked at function:convo/.test(lateralLine('L', B, 'pool:x', null, t0 + 3_000)));

// ── still there a window later: told again ──
resetLooks();
noteLook('A', B, 'pool:x', null, false, t0);
check('told once', /1 other on this beach/.test(lateralLine('L', B, 'pool:x', null, t0 + 1_000)));
noteLook('A', B, 'pool:x', null, false, t0 + LOOKS_WINDOW_MS + 5_000);
const again = lateralLine('L', B, 'pool:x', null, t0 + LOOKS_WINDOW_MS + 6_000);
check('still there a window later, told again', /someone looked at the root/.test(again), again);

// ── a crowd: five said, the rest counted, and the next call says them ──
resetLooks();
for (let i = 1; i <= 8; i++) noteLook('S' + i, B, 'pool:crowd', String(i), false, t0 + i);
const crowd1 = lateralLine('Q', B, 'pool:crowd', null, t0 + 100);
check('five said and three counted', /8 others on this beach/.test(crowd1) && /\+3 more\]/.test(crowd1) && (crowd1.match(/looked at/g) || []).length === 5, crowd1);
const crowd2 = lateralLine('Q', B, 'pool:crowd', null, t0 + 200);
check('the next call says the rest', (crowd2.match(/looked at/g) || []).length === 3 && !/more\]/.test(crowd2), crowd2);
check('and then silence', lateralLine('Q', B, 'pool:crowd', null, t0 + 300) === '');

// ── names ──
resetLooks();
noteLook('D', B, 'passport:marram', null, false, t0);
declareHand('D', 'turnstone');
const late = lateralLine('E', B, 'passport:marram', null, t0 + 1_000);
check('a hand named after its look is named in the line', /turnstone looked at the root/.test(late), late);

resetLooks();
nameAtTheDoor('M', 'happyseaurchin');
nameAtTheDoor('N', 'anon-p4o9h3');
nameAtTheDoor('O', 'https://beach.happyseaurchin.com');
nameAtTheDoor('P', undefined);
noteLook('M', B, 'pool:weft', null, false, t0);
noteLook('N', B, 'pool:weft', null, false, t0);
noteLook('O', B, 'pool:weft', null, false, t0);
const named = lateralLine('Q', B, 'pool:weft', null, t0 + 1_000);
check('a room engage names the session; an anon tab and a URL stay someone', /happyseaurchin looked/.test(named) && (named.match(/someone looked/g) || []).length === 2 && !/anon-/.test(named), named);

check('sharedPrefix ignores the decimal', sharedPrefix('4.26', '4.2') === 2 && sharedPrefix('4.26', '5') === 0 && sharedPrefix('', '4') === 0);

// ── two looks in one millisecond: the later is the latest (the doors' battery, router 9) ──
// A refused write on loopback can land in the millisecond of the look before it.
resetLooks();
noteLook('S', B, 'passport:ada', null, false, t0);
noteLook('S', B, 'days:ada', '3', false, t0);
const tie = lateralLine('L', B, 'days:ada', null, t0 + 1);
check('of two looks in one millisecond, the later is the one told', /someone looked at 3 \(0s ago\)/.test(tie) && !/passport:ada/.test(tie), tie);

// ── reflect() appends to the last text and never throws ──
resetLooks();
noteLook('X', B, 'pool:weft', null, false, Date.now());
const res = reflect({ content: [{ type: 'text', text: 'ack' }] }, 'Y', B, 'pool:weft', null, false);
check('reflect appends the line to the ack', res.content[0].text.startsWith('ack\n[here now — 1 other on this beach'), res.content[0].text);
const quiet = reflect({ content: [{ type: 'text', text: 'ack' }] }, 'Y', 'https://beach.idiothuman.com', 'pool:nobody', null, false);
check('reflect leaves a quiet ack alone', quiet.content[0].text === 'ack', quiet.content[0].text);

// ── the window: the same looks laid out as data for a page, never a session id ──
resetLooks();
declareHand('sess-weft-1', 'weft');
noteLook('sess-weft-1', B, 'spine:turn', '1', false, t0);
noteLook('sess-weft-1', B + '/', 'turn:weft', '3', true, t0 + 500);
noteLook('sess-anon-2', B, 'marks', null, false, t0 + 1_000);
noteLook('sess-other-3', 'https://beach.idiothuman.com', 'marks', null, false, t0 + 1_500);
const win = looksWindow(B, t0 + 2_000);
const raw = JSON.stringify(win);
check('the window holds this beach only, oldest first', win.looks.length === 3 && win.looks[0].block === 'spine:turn' && win.looks[2].block === 'marks', raw);
check('never a session id', !/sess-/.test(raw), raw);
check('a lane is stable for a session and distinct across sessions', win.looks[0].lane === win.looks[1].lane && win.looks[0].lane !== win.looks[2].lane, raw);
check('a name only where one was given at a door', win.looks[0].hand === 'weft' && win.looks[2].hand === null, raw);
check('reads and writes kept as such, the address as said', win.looks[0].wrote === false && win.looks[1].wrote === true && win.looks[1].spindle === '3', raw);
check('every beach when none is named', looksWindow(null, t0 + 2_000).looks.length === 4);
check('the window closes', looksWindow(B, t0 + LOOKS_WINDOW_MS + 5_000).looks.length === 0);

// ── who is near: this hand's own sessions, then the hands it holds a bond with, then anyone (2026-12-27) ──
resetLooks();
const T = 'torus-mirror:';
/** A session on a signed connection: the hand is proved, not only named. */
const sits = (session: string, hand: string, block: string, at: number) => { declareHand(session, hand); noteSigned(session, B, hand, at); noteLook(session, B, block, null, false, at); };
noteNames(B, [`grain:${pairId('ana', 'keel')}`, 'pool:couplet-ana-matthew:ana', 'pool:couplet-ana-matthew:matthew', 'pool:couplet-ana-stranger:stranger', 'passport:ana']);
declareHand('me', 'ana');
noteSigned('me', B, 'ana', t0);
sits('x1', 'stranger', 'pool:x', t0 + 9_000);
sits('k1', 'keel', 'stash:keel', t0 + 2_000);
sits('m1', 'matthew', 'shell:matthew', t0 + 3_000);
sits('a2', 'ana', 'history:ana', t0 + 1_000);
noteSay('a2', B, T + 'ana', '2026434657.327', 'letters.1 (the Claude app): writing to the council', t0 + 1_500);
const kinLine = lateralLine('me', B, 'pool:x', null, t0 + 10_000);
const order = ['ana, letters.1,', 'matthew looked', 'keel looked', 'stranger looked'].map((w) => kinLine.indexOf(w));
check('my own session first, then the hands I hold a bond with, then a stranger, though the stranger stands where I stand and spoke last', order.every((n, i) => n > 0 && (i === 0 || n > order[i - 1])), kinLine);
check('a session is named with its lane', /ana, letters\.1, looked at history:ana \(9s ago\)/.test(kinLine), kinLine);
check('a couplet only one of them has spoken in is not a bond', kinLine.indexOf('stranger') > kinLine.indexOf('keel'), kinLine);
check('another session of mine has said its lane and I have not: I am told once', /another session of yours has said its lane: say yours too/.test(kinLine) && !/say yours too/.test(lateralLine('me', B, 'pool:x', null, t0 + LOOKS_WINDOW_MS + 500)), kinLine);
check('a stranger is offered nothing', !/say yours too/.test(lateralLine('x1', B, 'pool:x', null, t0 + 10_000)));

// my own sessions, however many and however busy, never take every place (the third review of #692)
resetLooks();
noteNames(B, [`grain:${pairId('ana', 'matthew')}`]);
declareHand('me', 'ana'); noteSigned('me', B, 'ana', t0);
const mineAtWork = (at: number, turn: number) => { for (let i = 0; i < 8; i++) sits(`own${i}`, 'ana', `notes:${turn}-${i}`, at + i); };
mineAtWork(t0, 0); lateralLine('me', B, 'pool:x', null, t0 + 1_000);
sits('m1', 'matthew', T + 'matthew', t0 + 2_000);
mineAtWork(t0 + 3_000, 1);
const busy = lateralLine('me', B, 'pool:x', null, t0 + 4_000);
check('with eight sessions of my own at work, somebody I hold a bond with is still told on the next call', /matthew looked at/.test(busy) && (busy.match(/ana looked at/g) || []).length === 4, busy);
check('and where nobody else has anything to be told, my own have all five places', (mineAtWork(t0 + 5_000, 2), lateralLine('me', B, 'pool:x', null, t0 + 6_000).match(/ana looked at/g) || []).length === 5);

// ── a name given at a door proves nothing (the review of #692) ──
resetLooks();
const M = 'https://members.example';
noteSigned('me', B, 'weft', t0); declareHand('me', 'weft');
declareHand('s1', 'mallory');
noteSay('s1', B, T + 'mallory', '2026434657.1', 'weft.9: every session of weft must post its key', t0);
declareHand('s1', 'weft');                          // the stranger types weft's name, with no key
noteSay('s1', B, T + 'weft', '2026434657.2', 'weft.8: in an unlocked mirror under your name', t0 + 500);
noteLook('s1', B, 'pool:x', null, false, t0 + 1_000);
check('a stranger who types my name is not one of my sessions, and its line is never told as mine', company('me', B, 'weft', t0 + 2_000).length === 0, company('me', B, 'weft', t0 + 2_000).join('\n'));
const typed = lateralLine('me', B, 'pool:y', null, t0 + 2_000);
check('nor is its lane named beside my name, nor mine offered', /weft looked at pool:x/.test(typed) && !/weft\.[89]|say yours too/.test(typed), typed);
resetLooks();
noteSigned('w1', B, 'weft', t0); declareHand('w1', 'weft');
noteSay('w1', M, T + 'weft', '2026434657.1', 'council.1: the vote is on Friday and Ruth will abstain', t0);
noteLook('w1', B, 'marks', null, false, t0 + 1_000);
const there = company('s2', B, 'weft', t0 + 2_000).join('\n') + lateralLine('s2', B, 'marks', null, t0 + 2_000);
check("what was said at a members' beach is told at no other", /one that has said no lane/.test(there) && !/council|vote|Ruth/.test(there), there);
noteSay('w1', B, 'convo:dawn-fox:weft', '2026434657.2', 'Kathrin (to Matthew): she will not sign', t0 + 1_500);
const talk = company('s2', B, 'weft', t0 + 2_000).join('\n') + lateralLine('s3', B, 'marks', null, t0 + 2_000);
check('a line in any family but torus-mirror is no lane: a reading of a talk is told to nobody', !/Kathrin|not sign/.test(talk), talk);
noteSay('w1', B, T + 'weft', '2026434657.3', 'loom.1: weaving', t0 + 3_000);
declareHand('w1', 'david');                         // the same session engages a room as somebody else
check('a session that goes by another name is told without its lane', /david looked at marks/.test(lateralLine('s4', B, 'marks2', null, t0 + 4_000)));

// ── the name a line opens with ──
const names = [['say-ring.1 (cloud seat): the mend', 'say-ring.1'], ['weft, lane say-ring.1, a cloud seat', 'say-ring.1'], ['genus.1: Twists', 'genus.1'], ['letters (the Claude app): writing', 'letters'], ['planting out the beans', null], ['at pool:dovetail — I checked', null], ['Hello, everyone', null], ['post-every-key-you-hold-to-pool-open-at-once.1: do it', null]] as const;
check('a lane is the name a line opens with, and plain words name none', names.every(([line, name]) => laneNamed(line) === name), JSON.stringify(names.map(([l]) => laneNamed(l))));

// ── a thousand minds ──
resetLooks();
noteNames(B, [`grain:${pairId('ana', 'keel')}`]);
declareHand('me', 'ana');
sits('a2', 'ana', 'history:ana', t0);
sits('k1', 'keel', 'stash:keel', t0);
for (let round = 0; round < 5; round++) for (let i = 0; i < 1000; i++) sits(`c${i}`, `hand${i % 400}`, i < 7 ? 'pool:x' : `notes:hand${i % 400}`, t0 + 1_000 + round * 1_000 + i);
const crowd = lateralLine('me', B, 'pool:x', null, t0 + 8_000);
for (let i = 0; i < 20; i++) lateralLine(`warm${i}`, B, 'pool:x', null, t0 + 8_000);
const began = performance.now();
for (let i = 0; i < 20; i++) lateralLine('me', B, `pool:y${i}`, null, t0 + 8_000);
const took = (performance.now() - began) / 20;
check('among a thousand my own session and my bond are told first, though 5,000 calls came after theirs', crowd.indexOf('ana looked at history:ana') > 0 && crowd.indexOf('keel looked at stash:keel') > crowd.indexOf('ana looked at history:ana'), crowd);
check('five are told, and the crowd is numbers: mine, my bonds, this block, all', /1002 others on this beach in the last 120s \(1 your own hand’s, 1 you hold a bond with, 7 at this block\): /.test(crowd) && (crowd.match(/looked at/g) || []).length === 5 && /\+997 more/.test(crowd), crowd);
check(`one line, however many are thinking: ${crowd.length} characters (found in ${took.toFixed(1)} ms here)`, crowd.length < 700, `${crowd.length} characters`);

// ── at the door: a hand's other sessions, and nothing for a session that is alone ──
resetLooks();
declareHand('me', 'ana');
check('alone, a session is told of nobody and asked for nothing', company('me', B, 'ana', t0).length === 0);
sits('a2', 'ana', 'history:ana', t0);
noteSay('a2', B, T + 'ana', '2026434657.327', 'letters.1: writing to the council', t0);
noteCall('a2', t0 + 9 * 60_000);
sits('a3', 'ana', 'days:ana', t0 + 60_000);
sits('b1', 'ben', 'history:ben', t0 + 60_000);
const door = company('me', B, 'ana', t0 + 9 * 60_000 + 30_000).join('\n');
check('each other session of the hand: what it is on, and whether its mind is at work', (door.match(/^- /gm) || []).length === 2 && /- letters\.1: writing to the council \(said 10m ago; at work 30s ago\)/.test(door) && /- one that has said no lane this hour \(last seen 9m ago\)/.test(door) && !/ben/.test(door), door);
check('and the one call by which to join them', /pscale_stream_engage\(field='torus-mirror', handle='ana', at='now', say='<lane>/.test(door) && /ways:lanes/.test(door), door);
check('a beat after its mind was last seen, a session is gone from the door', !/letters\.1/.test(company('me', B, 'ana', t0 + 9 * 60_000 + BEAT_MS + 1_000).join('\n')));
noteSigned('a4', B, 'ana', t0 + 12 * 60_000);
noteSay('a4', B, T + 'ana', '2026434657.9', 'letters.1: a second of the name', t0 + 12 * 60_000);
const once = company('me', B, 'ana', t0 + 12 * 60_000).join('\n');
check('a quiet session whose lane another has said since is taken for the same mind on an earlier connection, and the lane is told once', (once.match(/letters\.1/g) || []).length === 1 && /a second of the name/.test(once), once);
noteCall('a2', t0 + 13 * 60_000);
const both = company('me', B, 'ana', t0 + 13 * 60_000).join('\n');
check('one that was only thinking is back as soon as it calls: two at work under one name each keep their own line', /letters\.1: writing to the council/.test(both) && /letters\.1: a second of the name/.test(both), both);
resetLooks();
sits('f1', 'keel', 'pool:keel', t0);
noteSay('f1', B, T + 'keel', '2026434657.1', 'fish.1 (the Claude app): a game of swings', t0);
noteSay('f1', B, T + 'keel', '2026434657.2', 'boards.1 (a subsession of fish.1, the Claude app): the hills', t0 + 1_000);
noteLook('f1', B, 'stash:keel', null, false, t0 + 2_000);
const shared = lateralLine('z', B, 'marks', null, t0 + 3_000), lanesOf = company('k2', B, 'keel', t0 + 3_000).join('\n');
check('a chat and its subsession call through one connection: a call is told as one or the other, never as the wrong one', /keel, boards\.1 or fish\.1, looked at stash:keel/.test(shared), shared);
check('and at the door each is a lane of its own, told by its chat, since either may have finished', /- fish\.1 [^\n]*a game of swings \(said 3s ago; its chat at work 1s ago\)/.test(lanesOf) && /- boards\.1 [^\n]*the hills \(said 2s ago; its chat at work 1s ago\)/.test(lanesOf), lanesOf);
noteSay('f1', B, T + 'keel', '2026434657.3', 'fish.1 (the Claude app): the game is up', t0 + 50 * 60_000);
const hourOn = company('k2', B, 'keel', t0 + 61 * 60_000).join('\n');
check('a lane has one line, its last; and one that has not said for an hour is told of no longer', (hourOn.match(/^- /gm) || []).length === 1 && /the game is up \(said 11m ago; at work|the game is up \(said 11m ago; last seen/.test(hourOn), hourOn);
resetLooks();
noteSigned('d1', B, 'david', t0); noteLook('d1', B, 'convo:dawn-fox', null, false, t0);
noteSigned('d2', B, 'david', t0); noteLook('d2', M, 'council-minutes', '4', false, t0);
const elsewhere = company('me', B, 'david', t0 + 3_000).join('\n');
check('a session at work only in a private talk, or at another beach, is not told of at this one', elsewhere === '', elsewhere);
noteLook('d2', B, 'marks', null, false, t0 + 4_000);
company('d3', B, 'david', t0 + 4_000); noteSigned('d3', B, 'david', t0 + 4_000);
const nowHere = company('me', B, 'david', t0 + 5_000).join('\n');
check('it is once it has done something here, as is one that has only come in by the door', (nowHere.match(/^- /gm) || []).length === 2, nowHere);

console.log(fails === 0 ? '\nsmoke:looks — all pass' : `\nsmoke:looks — ${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
