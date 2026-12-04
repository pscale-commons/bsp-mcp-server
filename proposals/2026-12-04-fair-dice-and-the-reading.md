# Fair dice from a cutoff, and each roll's reading beneath it (2026-12-04)

**Status**: BUILT on branch `claude/nomad-dice-evaluation-9ll1e1`, at David's word (4 December 2026), as items 4 and 5 of the study published on pscale-mcp-server's branch of the same name at `docs/proposals/2026-12-04-nomad-dice.md` ("A tie is 1 roll in 11, a win 5 in 11, and the tails are no bell's"), with each die's colour as David decided it that day. MERGED at David's word the same day ('Pr and merge'), with `FAIR_DICE_FROM` set to `2026-12-05T00:00:00Z`, the midnight that ends the deploy day (section 6). The merge redeployed the router, which ended every live MCP session once.

## 1. What was wrong

The study found two faults in the router's dice. The dice are rules:nomad 2: one positive d10 and one negative, a ten rolls again and adds, and luck is the positive less the negative.

1. **The dice were a hair off fair.** `deterministicLuck` (src/tools/pool.ts) took each face as `byte % 10 + 1`. Ten does not divide 256, so faces 1 to 6 came 26 times in 256 and faces 7 to 10 only 25. A ten, and so an explosion, came 2.3% too rarely, and the tails were thin: a luck of +20 or more came 0.520% of the time, where fair dice give 0.545%.
2. **Every resolver did the sums.** The envelopes handed over the two die totals and the luck. The resolving model had to work out the rest: how far fortune pushed, how much fortune was in play, whether it was one push or forces that fought, where the help and the trouble came from, how rare the moment was, and the band. In the clearing trial (project:nomad-rpg 3, 17 July), the resolvers who did the sums themselves came out 1 apart.

## 2. The move

### 2.1 The fair draw, from a cutoff

`deterministicLuck(seed, { fair })` skips bytes 250 to 255 and draws the next byte, hashing again when a digest's 32 bytes run out, so every face comes exactly 1 time in 10. `fair: false` gives the legacy draw, byte for byte. The default is fair.

A roll is worked out again from its seed every time it is read, so the draw cannot simply change: a roll dealt yesterday has to read the same tomorrow. `FAIR_DICE_FROM` (exported from pool.ts; `2026-12-05T00:00:00Z`, set at the merge) is the cutoff. `fairDiceAt(at)` says which draw a roll made at `at` takes: the legacy draw before the cutoff, the fair draw from it. Every caller decides by the roll's own instant, never by the time it is read.

### 2.2 Which instant a roll has

- **A pool window** goes by the instant its seed names, which `windowSeed` now returns as `at`. That is the window's open stamp (`Window opened <ISO>` at the liquid buffer's underscore). On a legacy buffer with no open stamp, it is the earliest live slot's stamp, which is what the seed is taken from. A window opened before the cutoff deals the legacy dice for as long as it is read, and a window opened from the cutoff deals fair dice. A buffer with no stamp anywhere names no instant, and it draws fair: nothing dates such a buffer, and it heals at its next window, which is stamped when it opens.
- **A clock** goes by the kind of clock it is (`clockDiceFair`, src/tools/clock.ts).
  - A clock with the sundial's ten rungs names real time, so each beat goes by its own start (`addressToSpan`). If the cutoff falls inside a beat, that beat stays legacy.
  - A table's own clock is the bubble of time `scripts/clock-table.ts` founds at floor 3: day, gathering, beat, as in 151. It names no instant at all, so the table goes by its clock's birth, the `born` stamp the beach's index gives for `spine:temporal`. If the table was founded before the cutoff, every roll at it keeps the legacy draw, and every fold already kept there works out as it was. If it was founded from the cutoff, every roll at it is fair. If the index gives the clock no birth stamp, the clock is read as founded before the cutoff, because the index's own law says a missing stamp means the block came before stamps existed.

The brief asked for the clock to compare each beat to the cutoff with the sundial helpers. That holds for a sundial clock, but every live table runs a bubble clock, and its addresses are not instants. Reading those as "no instant, so fair" would have changed the dice of every fold already kept at every live table. The birth rule keeps them, and it is the only thing about such a table that is dated. The one table checked, `beach.happyseaurchin.com/w/rpg9-clock3`, was born on 22 September 2026, so it keeps the legacy draw.

### 2.3 The reading: `src/nomad-reading.ts`

The new module is pure: no I/O, no randomness, and nothing read from a block. It does the study's arithmetic once, in code.

- **`readLuck(pos, neg)`** gives:
  - **luck**: pos − neg.
  - **span**: pos + neg.
  - **tens**: the tens each die rolled, and the **depth** (all the tens rolled). The exact pair comes 1 roll in 10^(depth + 2).
  - **shape**: one-sided when |luck| is at least ⅔ of the span, contested when it is under ⅓, leaning between.
  - **fortune**: the rung |luck| reaches (0–5 ordinary, 6–14 notable, 15–26 rare, 27–42 extraordinary, 43 and up legendary) and its direction (for, against or even).
  - **energy**: the span's own words (2–9 calm, 10–17 lively, 18–28 notable, 29–42 rare, 43–60 extraordinary, 61 and up legendary).
  - **the span's rung**: the same ladder, with 2–17 ordinary.
  - **rarity**: the higher of fortune's rung and the span's.
  - **colour**: one per die. A die's last face says where the push came from, at the identity's own scale: 1–3 the world, 4–6 others, 7–9 the self. Each ten the die rolled carries the colour one scale further: the positive die's up to the whole above, the negative die's down to the parts below. There, the last face still lends its world, others or self as flavour (David, 4 December 2026).
- **`readOutcome(E, pos, neg)`** gives:
  - **O**: E + luck.
  - **band**: rules:nomad 4 with whole-number edges. +11 and above is overwhelming, +5 to +10 clear, +1 to +4 marginal, 0 stalemate, −1 to −4 minor failure, −5 to −10 significant failure, and −11 and below catastrophic.
  - **course**: carried, held, tipped, reversed, coin or knife-edge.
  - **reach**: the scales above the identity's own that the outcome reaches, one for each ten past ten, signed.
- **`press(d) = 10·d`**: an event above whose determinacy is d presses on every act within it as a force of 10·d.

`readingLine(pos, neg)` is the one compact line an envelope hands. For the roll in the clearing trial, 3 against 14:

```
fortune notable, against · energy lively (17) · shape leaning · one ten, pair 1 in 1,000 · help: the world · trouble: from the parts below (others there) · rarity notable
```

### 2.4 The reading in every envelope that deals dice

Each roll's reading now stands on the line beneath it, indented, and every existing line is unchanged:

- the pool's plain read, `# Window dice` (`- <agent>: positive P, negative N, luck L`, then `  reading: …`);
- the pool's medium tier, `[THE DICE]` (src/tools/tiers.ts: `- <name>: luck L (positive P, negative N)`, then `  reading: …`);
- the clock's fold, `[THE DICE]` (src/tools/clock.ts, the same two lines).

Two parsers read dice lines: the doorman's `DIE_RE` (genus-one/doorman_table.py) and xstream-bsp's `parseDice` (src/kernel/envelope.ts). Both read the plain read's `# Window dice` section. They walk every line and take only those that open with `-` and carry positive, negative and luck. The indented reading line does neither, so both parsers take the same rolls as before. The smoke test runs their pattern over the window dice it composes. In every envelope, it checks that each reading line stands beneath its roll.

`readOutcome` and `press` are not rendered anywhere. E is the sum of the forces less the demand, and only the resolver reckons it, after the envelope is handed. The functions stand ready for whatever does the resolution in code.

### 2.5 rules:nomad 2 at the clock

The clock's fold already handed rules:nomad whole under `[THE RULES]`, branch 2 included, and the smoke test now pins that. What said "rules:nomad 1 and 4" was the clock law's own text at 2, the instruction for reading by hand. In the law that `scripts/clock-table.ts` writes whole to `function:temporal` when it founds a table (src/tools/clock-law.json), that line now reads "rules:nomad 1, 2 and 4 (the formula, the dice with their colour, the bands)". The law's own record at 9 notes the change and points here.

## 3. What it does not do

- **No tool's definition changes.** No permission is reset on any bsp plugin. The contracts the envelopes carry are unchanged, and no seed changes.
- **No live block is written.** The live tables' `function:temporal` still reads "1 and 4" at 2 (section 5).
- **nomad-bsp's daemon** (happyseaurchin, `nomad-bsp/daemon/synthesis-daemon.js`) keeps its own copy of the legacy roller, and pool.ts's comment on `deterministicLuck` now says so.
- **A table founded before the cutoff never draws fair.** To move a live table to the fair draw would take a stamp naming the address from which it changes. That is not built.

## 4. Where it lands

- `src/tools/pool.ts`: `FAIR_DICE_FROM`, `fairDiceAt`, `deterministicLuck(seed, { fair })`, `windowSeed(...).at`, `windowDicePerAuthor` deciding by it, and the reading line beneath each window die.
- `src/nomad-reading.ts` (new): `readLuck`, `readOutcome`, `press`, `colourOf`, `readingLine`.
- `src/tools/tiers.ts`: the reading line beneath each roll in `[THE DICE]`.
- `src/tools/clock.ts`: `ClockTable.born` from the index, `clockDiceFair`, the draw it chooses, and the reading line beneath each roll.
- `src/tools/clock-law.json`: the phrase at 2 and the note at 9.
- `scripts/smoke-nomad-dice.ts` (new) and `npm run smoke:nomad-dice`.

## 5. Owed on the beach

This is beach work. It is not done here, because this lane writes nothing to the beach.

- **The live clock laws.** Each live table's `function:temporal` 2 should name rules:nomad 2 beside 1 and 4. That is law, so it moves by proposal and version: copy the standing text to `archive:function:temporal:<date>` first.
- **The study's beach items.** One rules:nomad with whole-number edges at 4 (item 1). The colour said per die at 2, as decided (item 2). The reading written as law at rules:nomad 7, or as a family of its own (item 3). The answer to spine:determinacy 1.8 (item 6). A ways:testing run of seeded windows against the study's tables (item 8).

## 6. Proven, and to go live

`npm run smoke:nomad-dice` makes 77 checks offline: an in-memory beach under a mocked fetch, and any write refused and counted.

- **(a) The fair draw over 200,000 seeds.** Every face comes 10% ± 0.2%, a tie ≈ 1/11 and a positive luck ≈ 5/11, and a die total is never a multiple of ten.
- **(b) The two draws.** Over 20,000 seeds, `fair: false` is the old roller byte for byte and the default is the study's fair draw. The two part on about one roll in twenty, so the checks bite.
- **(c) The worked rolls and the shares.**
  - The worked rolls 4 − 1, 9 − 6, 19 − 16 and 3 − 14 read as the study reads them, and the reading line comes out exactly.
  - The shares are checked by exact enumeration: a tie 1/11, a positive luck 5/11, and the closed form P(luck = ±d) = p(d mod 10) ÷ 10^⌊d/10⌋ for every d from −60 to 60.
  - The tails come exactly (5/11)·10^−m. The course at E = +3 comes as 241, 151, 299, 237 and 62 in 990, and the columns at E = 0 and E = +10 match the study.
  - Rarity comes out 68.2%, 27.3%, 4.22%, 0.28% and 0.008%, and shape, energy, depth and colour have the study's shares.
- **(d) The band edges and the reach.** Every band edge from −11 to +11, and the reach.
- **The cutoff.**
  - **Pool windows:** windows opened before and from the cutoff, a legacy buffer, and a buffer with no stamp.
  - **Sundial clocks:** beats on either side of the cutoff.
  - **Bubble clocks:** born before, born after and never stamped.
- **The envelopes.** The pool's plain read and medium tier at two mocked tables, and the clock's fold at three. Each shows a roll that parses as before in the draw its instant calls for, with the reading beneath it, and rules:nomad whole.

Every instant the checks place near the cutoff is taken from `FAIR_DICE_FROM`. The suite passes with the cutoff on 5 December, at 14:30 on 9 December (inside a beat) and on 15 January 2027, so moving the cutoff needs no change to the test.

`npx tsc --noEmit` is clean. Of the other offline smokes, everything that runs here passes except two, and those two fail identically on main at 154f05a:

- `smoke:temporal-address` fails one check: "matching ancestor tags at its own grain".
- `smoke:gray-vectors` fails one check because an external vendor URL answers 404.

Six smokes need a pscale-beach checkout this seat does not have: `smoke:colour`, `smoke:private-room`, `smoke:colour-default`, `smoke:pass`, `smoke:derived-latch` and `smoke:shared-lock`. `genus-one/test_doorman.py` and `test_temporal.py` pass.

**To go live**, move `FAIR_DICE_FROM` to the deploy day: the midnight that ends it, or any instant after the deploy. It was set to `2026-12-05T00:00:00Z` at the merge on 4 December, and `smoke:nomad-dice` joined the offline gate in `.github/workflows/smoke.yml`. Never set it earlier than the deploy, because a roll the old code dealt after the cutoff would then work out differently. A later cutoff is always safe, because before it the old code and the new draw alike. Then merge. `src/` changes, so Railway redeploys and every live MCP session ends once. No variable, address or page that a deployer sets or meets changes, so `DEPLOY.md` stands.
