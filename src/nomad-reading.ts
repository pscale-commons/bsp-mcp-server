/**
 * nomad-reading.ts — what a roll of Nomad's dice reads as, and what an act's
 * outcome reads as once its expectation is known (rules:nomad 2 and 4).
 * proposals/2026-12-04-fair-dice-and-the-reading.md builds the study published
 * at pscale-mcp-server docs/proposals/2026-12-04-nomad-dice.md, whose numbers
 * these cut points are.
 *
 * Pure: no I/O, no randomness, nothing read from a block. The roll is
 * deterministicLuck's (src/tools/pool.ts); this is its arithmetic, done once
 * in code and handed in every envelope that deals dice, so no resolving model
 * does the sums (the clearing trial's resolvers differed by 1 when they did,
 * project:nomad-rpg 3). What a reading means to a telling is the beach's to
 * say, in rules:nomad; the code only counts.
 *
 * Every die total is 10·k + f with f in 1..9: a ten always explodes, so a
 * total is never a multiple of ten. k is the tens the die rolled, f its last
 * face.
 */

/** The rarity ladder, matched to a bell's sigma bands by share of rolls:
 *  68.2%, 27.3%, 4.22%, 0.28% and 0.008%. */
export type Rung = 'ordinary' | 'notable' | 'rare' | 'extraordinary' | 'legendary';
export const RUNGS: readonly Rung[] = ['ordinary', 'notable', 'rare', 'extraordinary', 'legendary'];

/** The span's own words: calm and lively below the rarity rungs. */
export type Energy = 'calm' | 'lively' | 'notable' | 'rare' | 'extraordinary' | 'legendary';

/** |luck| against the span: one force won, forces fought, or between. */
export type Shape = 'one-sided' | 'leaning' | 'contested';

/** Where a die's push came from, at the identity's own scale. */
export type Face = 'the world' | 'others' | 'the self';

/** One die's colour. `scale` counts the scales past the identity's own: +k up
 *  to the whole above for the positive die, −k down to the parts below for the
 *  negative, 0 at its own scale. */
export interface Colour { side: 'help' | 'trouble'; scale: number; face: Face; phrase: string }

export interface LuckReading {
  pos: number;
  neg: number;
  /** pos − neg: which way fortune went, and how far. */
  luck: number;
  /** pos + neg: how much fortune was in play, whatever the net — the energy. */
  span: number;
  /** The tens each die rolled. */
  tens: { pos: number; neg: number };
  /** The tens rolled in all. */
  depth: number;
  /** This exact pair comes 1 roll in 10^(depth + 2). */
  pairOneIn: number;
  shape: Shape;
  /** How far luck pushed, on the rarity ladder, and which way. */
  fortune: { rung: Rung; direction: 'for' | 'against' | 'even' };
  energy: Energy;
  /** The span on the rarity ladder. */
  spanRung: Rung;
  /** The higher of fortune's rung and the span's: how much a telling remarks on it. */
  rarity: Rung;
  /** Where the help came from (the positive die) and the trouble (the negative). */
  colour: { help: Colour; trouble: Colour };
}

/** The rung `v` reaches on a ladder of lower edges. */
function rungOf<T>(names: readonly T[], edges: readonly number[], v: number): T {
  let i = 0;
  while (i + 1 < edges.length && v >= edges[i + 1]) i++;
  return names[i];
}

const FORTUNE_EDGES = [0, 6, 15, 27, 43];          // |luck|: 0–5, 6–14, 15–26, 27–42, 43+
const SPAN_EDGES = [0, 18, 29, 43, 61];            // span: 2–17, 18–28, 29–42, 43–60, 61+
const ENERGY: readonly Energy[] = ['calm', 'lively', 'notable', 'rare', 'extraordinary', 'legendary'];
const ENERGY_EDGES = [0, 10, 18, 29, 43, 61];      // span: 2–9, 10–17, then as the span's rung

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const word = (n: number): string => WORDS[n] ?? String(n);

/** One die's colour: its last face says where at the identity's own scale —
 *  1–3 the world (the place, the weather, things), 4–6 others (who helps, who
 *  baulks), 7–9 the self (its own brilliance or blunder) — and each ten it
 *  rolled carries the colour one scale further past it: the positive die's up
 *  to the whole above, the negative die's down to the parts below, where the
 *  last face still lends its world, others or self as flavour (David,
 *  4 December 2026). */
export function colourOf(total: number, side: 'help' | 'trouble'): Colour {
  const k = Math.floor(total / 10);
  const f = total % 10;
  const face: Face = f >= 1 && f <= 3 ? 'the world' : f >= 4 && f <= 6 ? 'others' : 'the self';
  if (k <= 0) return { side, scale: 0, face, phrase: face };
  const steps = k === 1 ? '' : `${word(k)} scales `;
  const where = side === 'help' ? `the whole ${steps}above` : `the parts ${steps}below`;
  return { side, scale: side === 'help' ? k : -k, face, phrase: `from ${where} (${face} there)` };
}

/** Everything a roll reads as, from its two die totals alone. */
export function readLuck(pos: number, neg: number): LuckReading {
  const luck = pos - neg;
  const span = pos + neg;
  const a = Math.abs(luck);
  const tens = { pos: Math.floor(pos / 10), neg: Math.floor(neg / 10) };
  const depth = tens.pos + tens.neg;
  const fortune = rungOf(RUNGS, FORTUNE_EDGES, a);
  const spanRung = rungOf(RUNGS, SPAN_EDGES, span);
  return {
    pos,
    neg,
    luck,
    span,
    tens,
    depth,
    pairOneIn: 10 ** (depth + 2),
    shape: 3 * a >= 2 * span ? 'one-sided' : 3 * a < span ? 'contested' : 'leaning',
    fortune: { rung: fortune, direction: luck > 0 ? 'for' : luck < 0 ? 'against' : 'even' },
    energy: rungOf(ENERGY, ENERGY_EDGES, span),
    spanRung,
    rarity: RUNGS[Math.max(RUNGS.indexOf(fortune), RUNGS.indexOf(spanRung))],
    colour: { help: colourOf(pos, 'help'), trouble: colourOf(neg, 'trouble') },
  };
}

/** A roll's reading as one line, for an envelope to hand beneath the roll:
 *  "fortune notable, against · energy lively (17) · shape leaning · one ten,
 *  pair 1 in 1,000 · help: the world · trouble: from the parts below (others
 *  there) · rarity notable". */
export function readingLine(pos: number, neg: number): string {
  const r = readLuck(pos, neg);
  const tens = r.depth === 0 ? 'no ten' : `${word(r.depth)} ${r.depth === 1 ? 'ten' : 'tens'}`;
  const oneIn = `1${'0'.repeat(r.depth + 2)}`.replace(/\B(?=(\d{3})+$)/g, ',');
  return [
    `fortune ${r.fortune.rung}, ${r.fortune.direction}`,
    `energy ${r.energy} (${r.span})`,
    `shape ${r.shape}`,
    `${tens}, pair 1 in ${oneIn}`,
    `help: ${r.colour.help.phrase}`,
    `trouble: ${r.colour.trouble.phrase}`,
    `rarity ${r.rarity}`,
  ].join(' · ');
}

/** rules:nomad 4, its edges in whole numbers. */
export type Band =
  | 'overwhelming' | 'clear' | 'marginal' | 'stalemate'
  | 'minor failure' | 'significant failure' | 'catastrophic';

/** How the outcome came about: as expected (carried), despite fortune (held),
 *  thanks to it (tipped), against the odds (reversed), by chance (coin), or
 *  nothing moves (knife-edge). */
export type Course = 'carried' | 'held' | 'tipped' | 'reversed' | 'coin' | 'knife-edge';

export interface OutcomeReading {
  /** The expectation: the forces alone, less the demand. */
  E: number;
  luck: number;
  /** The outcome, E + luck, signed for the identity that acts. */
  O: number;
  band: Band;
  course: Course;
  /** Scales the outcome reaches above the identity's own: one for each ten
   *  past ten, so only an overwhelming or catastrophic act reaches up. */
  reach: number;
}

/** An act's outcome, from its expectation E — the sum of the forces less the
 *  demand, an integer the resolver reckons — and the roll. */
export function readOutcome(E: number, pos: number, neg: number): OutcomeReading {
  const luck = pos - neg;
  const O = E + luck;
  const band: Band = O >= 11 ? 'overwhelming' : O >= 5 ? 'clear' : O >= 1 ? 'marginal' : O === 0 ? 'stalemate'
    : O >= -4 ? 'minor failure' : O >= -10 ? 'significant failure' : 'catastrophic';
  const course: Course = O === 0 ? 'knife-edge'
    : E === 0 ? 'coin'
    : luck === 0 || Math.sign(luck) === Math.sign(E) ? (Math.abs(luck) >= Math.abs(E) ? 'tipped' : 'carried')
    : Math.sign(O) === Math.sign(E) ? 'held' : 'reversed';
  const reach = Math.abs(O) >= 11 ? Math.sign(O) * Math.floor((Math.abs(O) - 1) / 10) : 0;
  return { E, luck, O, band, course, reach };
}

/** An event above whose determinacy is d (its outcome once rolled, its expectation until then) presses on every act within it as a force of 10·d. */
export const press = (d: number): number => 10 * d;
