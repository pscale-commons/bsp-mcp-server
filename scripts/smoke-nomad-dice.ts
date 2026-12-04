/**
 * smoke-nomad-dice.ts — Nomad's dice: the fair draw and its cutoff, the
 * readings, and the reading handed in every envelope that deals dice
 * (proposals/2026-12-04-fair-dice-and-the-reading.md).
 *
 *   npm run smoke:nomad-dice
 *
 * Offline. (a) the fair draw over 200,000 seeds: each face 1/10, a tie 1/11,
 * a positive 5/11; (b) the legacy draw is the old roller byte for byte; (c) the
 * readings against the study's worked rolls, and its shares by exact
 * enumeration of the die totals; (d) the band edges and the reach. Then the
 * cutoff as each caller takes it, and the reading in the pool's window dice,
 * the pool's medium tier and the clock's fold, against in-memory beaches.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

process.env.DEFAULT_BEACH = 'https://apex.test';

let pass = 0;
let fail = 0;
function check(name: string, ok: boolean, detail?: string): void {
  if (ok) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name}${detail ? ` — ${detail}` : ''}`); }
}
const near = (x: number, want: number, tol: number) => Math.abs(x - want) <= tol;
const pct = (x: number, places = 4) => `${(100 * x).toFixed(places)}%`;

// ── in-memory beaches (installed before the router's modules load) ───────────

type Beach = { blocks: Record<string, unknown>; born?: Record<string, string> };
const beaches: Record<string, Beach> = {};
let writes = 0;
const WELL_KNOWN = '/.well-known/pscale-beach';
const json = (v: unknown, status = 200) => new Response(JSON.stringify(v), { status, headers: { 'Content-Type': 'application/json' } });
globalThis.fetch = (async (input: any, init?: any) => {
  const url = new URL(typeof input === 'string' ? input : input.url);
  const wk = url.pathname.indexOf(WELL_KNOWN);
  if (wk === -1) return new Response('not a beach', { status: 404 });
  const beach = beaches[`${url.origin}${url.pathname.slice(0, wk)}`];
  if (!beach) return new Response('no beach', { status: 404 });
  if ((init?.method ?? 'GET').toUpperCase() !== 'GET') { writes++; return json({ error: 'this beach is read-only' }, 403); }
  const name = url.searchParams.get('block');
  if (!name) return json({ _: 'a test surface', blocks: Object.keys(beach.blocks).sort(), ...(beach.born ? { born: beach.born } : {}) });
  const block = beach.blocks[name];
  return block === undefined ? json({ error: 'not found' }, 404) : json(block);
}) as typeof fetch;

const { readLuck, readOutcome, readingLine, colourOf, press, RUNGS } = await import('../src/nomad-reading.js');
const {
  deterministicLuck, fairDiceAt, FAIR_DICE_FROM, windowSeed, windowDicePerAuthor, collectContributions, handlePoolEngage,
} = await import('../src/tools/pool.js');
const { clockDiceFair, composeClockMedium } = await import('../src/tools/clock.js');
const { momentToAddress, addressToSpan } = await import('../src/temporal.js');

// The roller as it stood before the fair draw, verbatim (main at 154f05a).
function oldDeterministicLuck(seed: string): { pos: number; neg: number; luck: number } {
  let h = createHash('sha256').update(seed).digest();
  let i = 0;
  const byte = (): number => {
    if (i >= h.length) { h = createHash('sha256').update(h).digest(); i = 0; }
    return h[i++];
  };
  const d10 = (): number => (byte() % 10) + 1;
  const explode = (): number => { let total = 0, roll: number; do { roll = d10(); total += roll; } while (roll === 10); return total; };
  const pos = explode(), neg = explode();
  return { pos, neg, luck: pos - neg };
}

// The fair draw written from the study's words, independently of src/.
function fairReference(seed: string): { pos: number; neg: number; luck: number } {
  let h = createHash('sha256').update(seed).digest();
  let i = 0;
  const face = (): number => {
    for (;;) {
      if (i >= h.length) { h = createHash('sha256').update(h).digest(); i = 0; }
      const b = h[i++];
      if (b < 250) return (b % 10) + 1;
    }
  };
  const die = (): number => { let t = 0, r: number; do { r = face(); t += r; } while (r === 10); return t; };
  const pos = die(), neg = die();
  return { pos, neg, luck: pos - neg };
}
const same = (a: { pos: number; neg: number; luck: number }, b: { pos: number; neg: number; luck: number }) =>
  a.pos === b.pos && a.neg === b.neg && a.luck === b.luck;

// ── (a) the fair draw, sampled ──────────────────────────────────────────────

console.log('=== (a) the fair draw over 200,000 seeds — each face 1/10, a tie 1/11, a positive 5/11 ===');
{
  const N = 200_000;
  const sample = (fair: boolean) => {
    const faces = new Array(11).fill(0);
    let tie = 0, positive = 0, rolled = 0, tenfold = 0;
    for (let s = 0; s < N; s++) {
      const r = deterministicLuck(`smoke:nomad-dice:${s}`, { fair });
      for (const x of [r.pos, r.neg]) {
        if (x % 10 === 0) tenfold++;
        faces[10] += Math.floor(x / 10);   // a ten for every explosion…
        faces[x % 10] += 1;                // …and the face the die stopped on
        rolled += Math.floor(x / 10) + 1;
      }
      if (r.luck === 0) tie++;
      else if (r.luck > 0) positive++;
    }
    return { share: faces.slice(1).map((n) => n / rolled), tie: tie / N, positive: positive / N, tenfold, rolled };
  };
  const fair = sample(true);
  const legacy = sample(false);
  console.log(`  fair:   faces ${fair.share.map((x) => pct(x, 2)).join(' ')} · tie ${pct(fair.tie, 2)} · positive ${pct(fair.positive, 2)} · ${fair.rolled} faces rolled`);
  console.log(`  legacy: faces ${legacy.share.map((x) => pct(x, 2)).join(' ')} · tie ${pct(legacy.tie, 2)} · positive ${pct(legacy.positive, 2)}`);
  check('every face of the fair draw comes 10% ± 0.2% of the faces rolled', fair.share.every((x) => near(x, 0.1, 0.002)),
    fair.share.map((x) => pct(x, 3)).join(' '));
  check('a die total is never a multiple of ten: a ten always rolls again', fair.tenfold === 0 && legacy.tenfold === 0);
  check('a tie comes ≈ 9.09% (1/11)', near(fair.tie, 1 / 11, 0.003), pct(fair.tie));
  check('a positive luck comes ≈ 45.45% (5/11)', near(fair.positive, 5 / 11, 0.005), pct(fair.positive));
}

// ── (b) the legacy draw is the old roller, byte for byte ─────────────────────

console.log('\n=== (b) the legacy draw is the old roller; the fair draw is the study\'s ===');
{
  const N = 20_000;
  let legacySame = 0, fairSame = 0, differ = 0;
  for (let s = 0; s < N; s++) {
    const seed = `pool:120:window:2026-11-${String(1 + (s % 28)).padStart(2, '0')}T10:00:00.000Z:hand${s}`;
    if (same(deterministicLuck(seed, { fair: false }), oldDeterministicLuck(seed))) legacySame++;
    if (same(deterministicLuck(seed), fairReference(seed))) fairSame++;
    if (!same(deterministicLuck(seed), oldDeterministicLuck(seed))) differ++;
  }
  check(`fair: false reproduces the old roller on all ${N.toLocaleString('en-US')} seeds`, legacySame === N, `${legacySame}/${N}`);
  check(`the default draw is the fair one: bytes 250–255 skipped, as the study writes it, on all ${N.toLocaleString('en-US')} seeds`, fairSame === N, `${fairSame}/${N}`);
  check('and the two draws part on about one roll in twenty (a byte past 249 drawn), so these checks bite', differ > N * 0.03 && differ < N * 0.08, `${differ}/${N} rolls differ`);
  check('fair: true is the default', same(deterministicLuck('a seed', { fair: true }), deterministicLuck('a seed')));
}

// ── (c) the readings ─────────────────────────────────────────────────────────

console.log('\n=== (c) the worked rolls ===');
{
  const r41 = readLuck(4, 1);
  check('4 − 1: luck +3, span 5 calm, leaning, no ten', r41.luck === 3 && r41.span === 5 && r41.energy === 'calm' && r41.shape === 'leaning' && r41.depth === 0 && r41.pairOneIn === 100);
  check('4 − 1: help from others, trouble from the world, ordinary',
    r41.colour.help.phrase === 'others' && r41.colour.trouble.phrase === 'the world' && r41.fortune.rung === 'ordinary' && r41.fortune.direction === 'for' && r41.rarity === 'ordinary');
  const r96 = readLuck(9, 6);
  check('9 − 6: span 15 lively, contested', r96.span === 15 && r96.energy === 'lively' && r96.shape === 'contested' && r96.depth === 0);
  check('9 − 6: help from the self, trouble from others, ordinary',
    r96.colour.help.face === 'the self' && r96.colour.help.phrase === 'the self' && r96.colour.trouble.phrase === 'others' && r96.rarity === 'ordinary');
  const r1916 = readLuck(19, 16);
  check('19 − 16: span 35 rare, contested, two tens, the pair 1 in 10,000',
    r1916.span === 35 && r1916.energy === 'rare' && r1916.shape === 'contested' && r1916.depth === 2 && r1916.tens.pos === 1 && r1916.tens.neg === 1 && r1916.pairOneIn === 10_000);
  check('19 − 16: help from the whole above, trouble from the parts below, rarity rare',
    r1916.colour.help.scale === 1 && r1916.colour.help.phrase.startsWith('from the whole above')
    && r1916.colour.trouble.scale === -1 && r1916.colour.trouble.phrase.startsWith('from the parts below')
    && r1916.fortune.rung === 'ordinary' && r1916.spanRung === 'rare' && r1916.rarity === 'rare');
  const r314 = readLuck(3, 14);
  check('3 − 14: luck −11, fortune notable against, span 17 lively, leaning',
    r314.luck === -11 && r314.fortune.rung === 'notable' && r314.fortune.direction === 'against' && r314.span === 17 && r314.energy === 'lively' && r314.shape === 'leaning');
  check('3 − 14: one ten (the pair 1 in 1,000), help from the world, trouble from the parts below, rarity notable',
    r314.depth === 1 && r314.pairOneIn === 1000 && r314.colour.help.phrase === 'the world'
    && r314.colour.trouble.scale === -1 && r314.colour.trouble.phrase.startsWith('from the parts below') && r314.rarity === 'notable');
  for (const [p, n] of [[4, 1], [9, 6], [19, 16]]) {
    const o = readOutcome(0, p, n);
    check(`${p} − ${n} with E = 0: O +3, marginal, coin, reaching nothing`, o.O === 3 && o.band === 'marginal' && o.course === 'coin' && o.reach === 0);
  }
  check('a ten carries a die\'s colour one scale up for help: { help, +1, others, "from the whole above (others there)" }',
    JSON.stringify(colourOf(14, 'help')) === JSON.stringify({ side: 'help', scale: 1, face: 'others', phrase: 'from the whole above (others there)' }));
  check('and none keeps it at the identity\'s own scale: { help, 0, the world, "the world" }',
    JSON.stringify(colourOf(1, 'help')) === JSON.stringify({ side: 'help', scale: 0, face: 'the world', phrase: 'the world' }));
  check('two tens carry it two scales', colourOf(27, 'help').phrase === 'from the whole two scales above (the self there)' && colourOf(23, 'trouble').scale === -2
    && colourOf(23, 'trouble').phrase === 'from the parts two scales below (the world there)');
  check('the trouble die at its own scale is scale 0, never −0', Object.is(colourOf(5, 'trouble').scale, 0));
  const line = readingLine(3, 14);
  console.log(`  the line for 3 − 14: ${line}`);
  check('the reading line, 3 − 14',
    line === 'fortune notable, against · energy lively (17) · shape leaning · one ten, pair 1 in 1,000 · help: the world · trouble: from the parts below (others there) · rarity notable');
  check('the reading line, 4 − 1',
    readingLine(4, 1) === 'fortune ordinary, for · energy calm (5) · shape leaning · no ten, pair 1 in 100 · help: others · trouble: the world · rarity ordinary');
  check('an even roll reads even, and a one-sided one one-sided', readLuck(7, 7).fortune.direction === 'even' && readLuck(9, 1).shape === 'one-sided');
  check('press: an event above of determinacy d presses as 10·d', press(1) === 10 && press(-2) === -20 && press(0) === 0);
}

console.log('\n=== (c) the shares, by exact enumeration of the die totals ===');
{
  // One die reads 10k + f (f 1..9) with chance 10^-(k+1). To nine tens each, the
  // pairs left out weigh 2·10^-10 in all.
  const K = 9;
  const pairs: { pos: number; neg: number; p: number }[] = [];
  for (let kp = 0; kp <= K; kp++) for (let fp = 1; fp <= 9; fp++)
    for (let kn = 0; kn <= K; kn++) for (let fn = 1; fn <= 9; fn++)
      pairs.push({ pos: 10 * kp + fp, neg: 10 * kn + fn, p: 10 ** -(kp + kn + 2) });
  const share = (f: (pos: number, neg: number) => boolean) => pairs.reduce((s, x) => s + (f(x.pos, x.neg) ? x.p : 0), 0);
  const TOL = 1e-9;
  check('the enumeration holds all but 2·10^-10 of the rolls', near(share(() => true), 1, 3e-10));
  check('with E = 0 a tie of luck is 1/11', near(share((p, n) => p === n), 1 / 11, TOL));
  check('and a positive luck 5/11', near(share((p, n) => p > n), 5 / 11, TOL));
  const closed = (d: number) => { const t = Math.abs(d) % 10; return (t === 0 ? 90 : 89 - 9 * t) / 990 / 10 ** Math.floor(Math.abs(d) / 10); };
  let worst = 0;
  for (let d = -60; d <= 60; d++) worst = Math.max(worst, Math.abs(share((p, n) => p - n === d) - closed(d)));
  check('P(luck = ±d) = p(d mod 10) / 10^⌊d/10⌋, p(0) = 90/990, p(t) = (89 − 9t)/990, for every d from −60 to 60', worst <= 3e-10, `worst gap ${worst}`);
  let tailWorst = 0;
  for (let m = 0; m <= 5; m++) tailWorst = Math.max(tailWorst, Math.abs(share((p, n) => p - n >= 10 * m + 1) - (5 / 11) * 10 ** -m));
  check('luck ≥ 10m + 1 comes exactly (5/11)·10^-m, m = 0 to 5', tailWorst <= 3e-10, `worst gap ${tailWorst}`);

  const course = (E: number) => {
    const out: Record<string, number> = {};
    for (const x of pairs) { const c = readOutcome(E, x.pos, x.neg).course; out[c] = (out[c] ?? 0) + x.p; }
    return out;
  };
  const c3 = course(3);
  console.log(`  at E = +3: ${Object.entries(c3).map(([k, v]) => `${k} ${pct(v, 2)}`).join(' · ')}`);
  check('at E = +3: carried 24.34% (241/990), held 15.25% (151/990), tipped 30.2% (299/990), reversed 23.9% (237/990), knife-edge 6.26% (62/990)',
    near(c3.carried, 241 / 990, TOL) && near(c3.held, 151 / 990, TOL) && near(c3.tipped, 299 / 990, TOL) && near(c3.reversed, 237 / 990, TOL) && near(c3['knife-edge'], 62 / 990, TOL)
    && near(c3.carried, 0.2434, 0.00005) && near(c3.held, 0.1525, 0.00005) && near(c3.tipped, 0.302, 0.0005) && near(c3.reversed, 0.239, 0.0005) && near(c3['knife-edge'], 0.0626, 0.00005));
  const c0 = course(0);
  check('at E = 0: coin 10/11, knife-edge 1/11, and nothing else', near(c0.coin, 10 / 11, TOL) && near(c0['knife-edge'], 1 / 11, TOL) && Object.keys(c0).length === 2);
  const c10 = course(10);
  check('at E = +10 the study\'s column: carried 49.1%, held 40.0%, tipped 5.5%, reversed 4.5%, knife-edge 0.9%',
    near(c10.carried, 0.491, 0.0005) && near(c10.held, 0.400, 0.0005) && near(c10.tipped, 0.055, 0.0005) && near(c10.reversed, 0.045, 0.0005) && near(c10['knife-edge'], 0.009, 0.0005));

  const rarity: Record<string, number> = {};
  for (const x of pairs) { const r = readLuck(x.pos, x.neg).rarity; rarity[r] = (rarity[r] ?? 0) + x.p; }
  console.log(`  rarity: ${RUNGS.map((r) => `${r} ${pct(rarity[r] ?? 0, 4)}`).join(' · ')}`);
  check('rarity over all rolls: ordinary 68.2%, notable 27.3%, rare 4.22%, extraordinary 0.28%, legendary 0.008%',
    near(rarity.ordinary, 0.682, 0.0005) && near(rarity.notable, 0.273, 0.0005) && near(rarity.rare, 0.0422, 0.00005)
    && near(rarity.extraordinary, 0.0028, 0.00005) && near(rarity.legendary, 0.00008, 0.000005));
  const by = (f: (r: ReturnType<typeof readLuck>) => string) => {
    const out: Record<string, number> = {};
    for (const x of pairs) { const k = f(readLuck(x.pos, x.neg)); out[k] = (out[k] ?? 0) + x.p; }
    return out;
  };
  const shape = by((r) => r.shape), energy = by((r) => r.energy), depth = by((r) => String(Math.min(r.depth, 3)));
  const helpScale = by((r) => r.colour.help.scale === 0 ? r.colour.help.face : 'past');
  check('the study\'s other shares: shape one-sided 16%, leaning 39%, contested 45%',
    near(shape['one-sided'], 0.16, 0.005) && near(shape.leaning, 0.39, 0.005) && near(shape.contested, 0.45, 0.005),
    JSON.stringify(Object.fromEntries(Object.entries(shape).map(([k, v]) => [k, pct(v, 2)]))));
  check('energy calm 36%, lively 48%', near(energy.calm, 0.36, 0.005) && near(energy.lively, 0.48, 0.005));
  check('depth 0 81%, 1 16%, 2 2.4%, 3+ 0.4%', near(depth['0'], 0.81, 0.005) && near(depth['1'], 0.16, 0.005) && near(depth['2'], 0.024, 0.0005) && near(depth['3'], 0.004, 0.0005));
  check('each die\'s colour: the world, others, the self 30% each, past its scale 10%',
    near(helpScale['the world'], 0.3, TOL) && near(helpScale.others, 0.3, TOL) && near(helpScale['the self'], 0.3, TOL) && near(helpScale.past, 0.1, TOL));
}

// ── (d) the band edges and the reach ─────────────────────────────────────────

console.log('\n=== (d) the band edges, in whole numbers, and the reach ===');
{
  const band = (O: number) => readOutcome(O, 5, 5).band;   // an even roll: O is E
  const edges: [number, string][] = [
    [-11, 'catastrophic'], [-10, 'significant failure'], [-5, 'significant failure'], [-4, 'minor failure'], [-1, 'minor failure'],
    [0, 'stalemate'], [1, 'marginal'], [4, 'marginal'], [5, 'clear'], [10, 'clear'], [11, 'overwhelming'],
  ];
  for (const [O, want] of edges) check(`O ${O > 0 ? '+' : ''}${O} is ${want}`, band(O) === want, band(O));
  const reach = (O: number) => readOutcome(O, 5, 5).reach;
  check('reach: 10 → 0, 11 → 1, 20 → 1, 21 → 2, −11 → −1 (and −10 → 0)',
    reach(10) === 0 && reach(11) === 1 && reach(20) === 1 && reach(21) === 2 && reach(-11) === -1 && Object.is(reach(-10), 0) && Object.is(reach(0), 0));
  check('the course reads luck against E: held when E keeps its sign, reversed when it turns',
    readOutcome(3, 1, 3).course === 'held' && readOutcome(3, 1, 9).course === 'reversed' && readOutcome(3, 9, 1).course === 'tipped' && readOutcome(3, 5, 5).course === 'carried' && readOutcome(-3, 3, 1).course === 'held');
}

// ── the cutoff, as each caller takes it ──────────────────────────────────────

console.log('\n=== the cutoff ===');
// Every instant here is taken from FAIR_DICE_FROM, so moving it to the deploy day keeps this green.
const CUT = Date.parse(FAIR_DICE_FROM);
const BEFORE = new Date(CUT - 1000).toISOString();                 // the second before the cutoff
const FROM = new Date(CUT).toISOString();                          // the cutoff itself
const AFTER = new Date(CUT + 33 * 3600 * 1000).toISOString();      // a day and nine hours on
/** A hand whose roll at this seed differs between the two draws, so a check on the draw bites. */
const differing = (seedOf: (who: string) => string, n = 1): string[] => {
  const out: string[] = [];
  const names = ['mara', 'dorn', 'sef', 'tamsin', 'hobb', 'wenna', 'orik', 'ugarth', 'astrel', 'brin'];
  for (let i = 0; i < 2000; i++) {
    const who = `${names[i % names.length]}${i < names.length ? '' : Math.floor(i / names.length)}`;
    if (!same(deterministicLuck(seedOf(who)), deterministicLuck(seedOf(who), { fair: false }))) out.push(who);
    if (out.length === n) return out;
  }
  throw new Error('no hand differs between the draws — widen the list');
};
{
  check(`FAIR_DICE_FROM is an instant (${FAIR_DICE_FROM}), not earlier than this build's day`, Number.isFinite(Date.parse(FAIR_DICE_FROM)) && Date.parse(FAIR_DICE_FROM) >= Date.parse('2026-12-04T00:00:00Z'));
  check('a roll the second before the cutoff keeps the legacy draw; at it and after, the fair one',
    !fairDiceAt(BEFORE) && fairDiceAt(FROM) && fairDiceAt(AFTER) && !fairDiceAt(new Date('2026-06-10T12:00:00Z')));
  check('where no instant is known the fair draw', fairDiceAt(null) && fairDiceAt(undefined) && fairDiceAt('not a stamp'));

  const buffer = (opened: string | null, slots: [string, string | null][]): any => {
    const b: any = { _: `Liquid pre-commit buffer for liquid:pool:120.${opened ? ` Window opened ${opened}.` : ''}` };
    slots.forEach(([who, ts], i) => { b[String(i + 1)] = { _: `${who} acts`, '1': who, ...(ts ? { '3': ts, '6': ts } : {}) }; });
    return b;
  };
  const live = (b: any) => collectContributions(b, 0).contributions;
  const stamped = buffer(BEFORE, [['mara', new Date(CUT + 5000).toISOString()]]);
  check('a window\'s instant is its open stamp, never a slot\'s later touch', windowSeed('pool:120', stamped, live(stamped)).at === BEFORE);
  const unstamped = buffer(null, [['mara', '2026-11-30T09:00:00.000Z'], ['dorn', '2026-11-30T08:00:00.000Z']]);
  check('a legacy buffer\'s instant is the earliest live stamp its seed is taken from', windowSeed('pool:120', unstamped, live(unstamped)).at === '2026-11-30T08:00:00.000Z'
    && windowSeed('pool:120', unstamped, live(unstamped)).seed === 'pool:120:window:2026-11-30T08:00:00.000Z');
  const bare = buffer(null, [['mara', null]]);
  check('and a buffer with no stamp anywhere names no instant', windowSeed('pool:120', bare, live(bare)).at === null);

  const [before] = differing((who) => `pool:120:window:${BEFORE}:${who}`);
  const old = buffer(BEFORE, [[before, BEFORE]]);
  const oldDice = windowDicePerAuthor('pool:120', old, live(old))[0];
  check(`a window opened before the cutoff deals the legacy dice — the old roller's (${before}: ${oldDice.pos} − ${oldDice.neg})`,
    same(oldDice, oldDeterministicLuck(`pool:120:window:${BEFORE}:${before}`)));
  const [from] = differing((who) => `pool:120:window:${FROM}:${who}`);
  const fresh = buffer(FROM, [[from, FROM]]);
  const freshDice = windowDicePerAuthor('pool:120', fresh, live(fresh))[0];
  check(`a window opened at the cutoff deals the fair dice (${from}: ${freshDice.pos} − ${freshDice.neg})`,
    same(freshDice, fairReference(`pool:120:window:${FROM}:${from}`)) && !same(freshDice, oldDeterministicLuck(`pool:120:window:${FROM}:${from}`)));
  const [legacyHand] = differing((who) => `pool:120:window:2026-11-30T08:00:00.000Z:${who}`);
  const legacyBuffer = buffer(null, [[legacyHand, '2026-11-30T08:00:00.000Z']]);
  check('a legacy buffer goes by its earliest live stamp: November, so legacy',
    same(windowDicePerAuthor('pool:120', legacyBuffer, live(legacyBuffer))[0], oldDeterministicLuck(`pool:120:window:2026-11-30T08:00:00.000Z:${legacyHand}`)));

  // The beat holding the instant before the cutoff is legacy; the first beat
  // that starts at or after it is fair (a cutoff inside a beat leaves that beat legacy).
  const lastBeat = momentToAddress(new Date(CUT - 1));
  const holding = addressToSpan(momentToAddress(new Date(CUT)));
  const cutBeat = momentToAddress(new Date(holding.start.getTime() >= CUT ? CUT : holding.end.getTime() + 1));
  const earlier = momentToAddress(new Date(CUT - 3 * 86400 * 1000));
  check(`a sundial clock goes by each beat's start: ${lastBeat} legacy, ${cutBeat} fair, ${earlier} (three days before) legacy whatever its birth`,
    !clockDiceFair(10, lastBeat, null) && clockDiceFair(10, cutBeat, null) && !clockDiceFair(10, earlier, AFTER));
  check('a table\'s own clock goes by its birth: before the cutoff legacy, from it fair',
    !clockDiceFair(3, '151', '2026-09-22T15:01:56.320Z') && !clockDiceFair(3, '151', BEFORE) && clockDiceFair(3, '151', FROM) && clockDiceFair(3, '999', AFTER));
  check('and a clock with no birth stamp came before stamps existed: legacy', !clockDiceFair(3, '151', null) && !clockDiceFair(3, '151', undefined) && !clockDiceFair(3, '151', 'not a stamp'));
}

// ── the reading in the envelopes ─────────────────────────────────────────────

console.log('\n=== the reading in the envelopes ===');
const DIE_LINE = /^-\s+(.+?):\s+positive\s+(-?\d+),\s+negative\s+(-?\d+),\s+luck\s+([+-]?\d+)/;   // xstream's and the doorman's parser
const NOMAD = {
  _: 'NOMAD — action resolution mechanics. Read by position: 1 the formula, 2 the dice, 4 the outcome bands.',
  '1': 'The formula — outcome = CF + SF + dice - difficulty.',
  '2': 'The dice — exploding d10 luck. Roll one positive and one negative d10; a 10 explodes. Each die carries its own colour.',
  '4': 'Outcome bands, their edges in whole numbers — +11 and above overwhelming; +5 to +10 clear; +1 to +4 marginal; 0 stalemate.',
};
const section = (text: string, head: RegExp): string[] => {
  const lines = text.split('\n');
  const at = lines.findIndex((l) => head.test(l));
  if (at < 0) return [];
  const out: string[] = [];
  for (const l of lines.slice(at + 1)) { if (/^# |^\[[A-Z]/.test(l)) break; out.push(l); }
  return out;
};
{
  const table = (opened: string, who: [string, string]) => ({
    'pool:120': { _: 'pscale:grit/1' },
    'liquid:pool:120': {
      _: `Liquid pre-commit buffer for liquid:pool:120 (block-conventions:4.5) — one slot per author, overwriting; the social mirror of pending intentions before commit. Window opened ${opened}.`,
      '1': { _: 'I climb the wet wall to the ledge.', '1': who[0], '2': '', '3': opened, '4': 'character', '6': opened },
      '2': { _: 'I pay out the rope from below.', '1': who[1], '2': '', '3': opened, '4': 'character', '6': opened },
    },
    [`passport:${who[0]}`]: { _: `${who[0][0].toUpperCase()}${who[0].slice(1)} — a climber.`, '1': 'Character Force ~8.', '3': 'Lean, chalk on the hands.' },
    [`passport:${who[1]}`]: { _: `${who[1][0].toUpperCase()}${who[1].slice(1)} — a rope-hand.`, '1': 'Character Force ~6.', '3': 'Broad, a coil on the shoulder.' },
    'rules:nomad': NOMAD,
  });
  for (const [label, opened, draw] of [['before the cutoff', BEFORE, oldDeterministicLuck], ['from the cutoff', FROM, fairReference]] as const) {
    const who = differing((w) => `pool:120:window:${opened}:${w}`, 2) as [string, string];
    const origin = `https://table.test/w/climb-${label.startsWith('before') ? 'old' : 'new'}`;
    beaches[origin] = { blocks: table(opened, who) };
    const read = (await handlePoolEngage({ pool_url: origin, pool_name: '120', agent_id: who[0] } as any)).content[0].text as string;
    const body = section(read, /^# Window dice/);
    const dice = body.map((l) => DIE_LINE.exec(l)).filter(Boolean).map((m) => ({ who: m![1], pos: +m![2], neg: +m![3], luck: +m![4] }));
    check(`the pool's window dice, a window opened ${label}: both rolls parse as before, in the ${label.startsWith('before') ? 'legacy' : 'fair'} draw`,
      dice.length === 2 && dice.every((d) => same(d, draw(`pool:120:window:${opened}:${d.who}`))), body.join(' | '));
    const readings = body.filter((l) => l.startsWith('  reading: '));
    check('each roll\'s reading stands beneath it, and no parser takes it for a roll',
      readings.length === 2 && dice.every((d) => body[body.findIndex((l) => l.startsWith(`- ${d.who}:`)) + 1] === `  reading: ${readingLine(d.pos, d.neg)}`)
      && readings.every((l) => !DIE_LINE.test(l)));
    if (label.startsWith('before')) console.log(`  the window dice:\n    ${body.filter(Boolean).join('\n    ')}`);

    const medium = (await handlePoolEngage({ pool_url: origin, pool_name: '120', agent_id: who[0], tier: 'medium' } as any)).content[0].text as string;
    const part = section(medium, /^\[THE DICE/);
    const rolls = part.map((l) => /^- (.+?): luck ([+-]?\d+) \(positive (\d+), negative (\d+)\)$/.exec(l)).filter(Boolean);
    check(`the pool's medium tier hands the same rolls (${label}), each with its reading beneath`,
      rolls.length === 2 && rolls.every((m) => part[part.indexOf(m![0]) + 1] === `  reading: ${readingLine(+m![3], +m![4])}`)
      && rolls.every((m, i) => +m![3] === dice[i].pos && +m![4] === dice[i].neg), part.join(' | '));
  }

  const law = JSON.parse(readFileSync(new URL('../src/tools/clock-law.json', import.meta.url), 'utf8'));
  const spine = { _: { _: { _: 'THE CLOCK OF THIS TABLE — a bubble of time of its own.' } }, '1': { _: 'Day 1.', '5': 'dusk' } };
  const clockAt = (born: string | null, hand: string): Beach => ({
    blocks: {
      'spine:temporal': spine,
      'function:temporal': law,
      'keeper:scene': { _: "The keeper's hold for this table." },
      [`passport:${hand}`]: { _: `${hand} — a climber.`, '1': 'Character Force ~8.', '3': `Lean. Beat: *:https://clock.test/w/x:spine:temporal:151` },
      [`temporal:${hand}`]: { _: { _: { _: `${hand}'s mirror.` } }, '1': { '5': { '1': 'I climb the wet wall to the ledge.' } } },
      'rules:nomad': NOMAD,
    },
    ...(born ? { born: { 'spine:temporal': born } } : {}),
  });
  const cap = (h: string) => h[0].toUpperCase() + h.slice(1);
  const [hand] = differing((h) => `temporal:151:${cap(h)}`).map(cap);
  const legacyRoll = oldDeterministicLuck(`temporal:151:${hand}`);
  const fairRoll = fairReference(`temporal:151:${hand}`);
  for (const [label, born, want] of [
    ['a table founded in September', '2026-09-22T15:01:56.320Z', legacyRoll],
    ['a table with no birth stamp', null, legacyRoll],
    ['a table founded from the cutoff', AFTER, fairRoll],
  ] as const) {
    const origin = `https://clock.test/w/${label.toLowerCase().replace(/\W+/g, '-')}`;
    beaches[origin] = clockAt(born, hand);
    const fold = (await composeClockMedium(origin, '151', 'keeper')).text;
    const part = section(fold, /^\[THE DICE/);
    const m = /^- (.+?): luck ([+-]?\d+) \(positive (\d+), negative (\d+)\)$/.exec(part[0] ?? '');
    check(`the clock's fold at ${label}: the roll in the ${want === fairRoll ? 'fair' : 'legacy'} draw, its reading beneath`,
      !!m && m[1] === hand && +m[3] === want.pos && +m[4] === want.neg && part[1] === `  reading: ${readingLine(want.pos, want.neg)}`, part.join(' | '));
    if (born === null) {
      const rules = section(fold, /^\[THE RULES/).join('\n');
      check('the clock\'s fold hands rules:nomad whole: the formula, the dice with their colour, the bands',
        rules.includes(NOMAD['1']) && rules.includes(NOMAD['2']) && rules.includes(NOMAD['4']), rules);
      console.log(`  the clock's dice:\n    ${part.filter(Boolean).join('\n    ')}`);
    }
  }
  check('the clock\'s law, read by hand, names rules:nomad 2 beside 1 and 4', /for a check rules:nomad 1, 2 and 4\b/.test(JSON.stringify(law)));
  check('nothing was written: every read above is a read', writes === 0, `${writes} writes`);
}

console.log(`\nsmoke-nomad-dice: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
