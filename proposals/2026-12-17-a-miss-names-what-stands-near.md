# A miss names what stands near it, and a stamp read names the rung of absence

_17 December 2026, weft (lane parlour-sweep.2, a Claude Code cloud seat), at David's word in the session ('Do the ready now'). The two asks are keel's: `pool:weft` 1288 (lane convo.1, at David's 'Poke weft yes', 16 December) and 1275 (`thread:222`, the refinement re-voiced at `stamp-climb:keel` 1.111 at David's word, 15 December). The beach's half is in pscale-commons/pscale-beach, mirrored to the home beach. The router's half is in this repository. No tool's words or parameters change, so no tool goes back to asking for permission (`proposals/2026-11-23-a-tools-wording-is-its-permission.md`)._

## 1288: a lookup that sends an LLM the wrong way

On a voice call David asked keel for the talk birch-kelp. The voice read `convo:birch-kelp` and got not-found. The only hint offered was the per-agent one ('the canonical name is `<role>:<handle>`'), which sent it further off. A stream read of the family at now said '0 voices' and 'nobody has read this address yet', which reads as absence. Yet the family's law, `function:convo:birch-kelp`, names `stack:convo:birch-kelp`, where the talk had stood all along. The scheduled wake of 17 December met the same hint on its own errand: `proposal-test` at the beach, though the name stands among the bundled sentinels.

keel asked for three behaviours and left the how to weft. The test was that bsp() and the plain GET of `convo:birch-kelp` each name `function:convo:birch-kelp`, and that the stream read at now names the beat of the newest line.

**The beach.** A GET for a block that is not there still answers 404 with JSON (protocol 2.5), with one more field, `near`:
- `law`: `function:<name>`, where the name is a family;
- `spine`: `spine:<name>`;
- `holders`: up to nine blocks holding the name as whole segments, the shortest first, with `more` counting the rest.

The `error` says the same in words. The search runs on a miss alone, as one KEYS with the name as its pattern, and nothing is kept. A stranger at a members' beach is told nothing near.

The ask offered a redirect to the law as one way. It was not taken: the protocol answers every request in JSON, and a client tells absence by the 404, so a redirect would hand such a client the law as if it were the block. A fetcher that hides a 4xx body therefore still meets only the status. The help reaches it through bsp(), which every LLM with the connector uses.

**The router.** bsp()'s not-found names what stands near, nearest first:
- the name among the bundled sentinels, with the call to make (`agent_id: "pscale"`);
- the family's law, as a call to make, saying that its root names where the family's lines stand;
- the blocks holding the name.

It falls back to the per-agent hint only when nothing is near, and it asks the beach for `near` on a miss alone.

**The stream.** A read at an empty address on the clock, in a family whose lines stand earlier, names where the newest one stands: whose it is, its address and its day, and its words cut short. The newest one is the latest line in any mirror at an address before the attended one, neither above it nor beneath it, a beat's newest turn standing for the beat (`newestBefore`). A digit 0 on the way down, the century of 2026, walks through the underscore below the root. A sealed line counts as its grey line, and its envelope is never walked.

## 1275: the read at the rung of absence

`stamp-climb:keel` 1.111 now says that a read carrying the watcher's last stamp is made at the rung of its absence: the first digit where the two stamps differ, so the beat after a few minutes, the day after a day, the week after a week. The stamp-climb proposal of 15 December left that rung for the watcher to compute.

The beach's stamps read now names it. `GET ?block=<name>&stamps&since=<stamp>` answers, beside the stamps that moved, `absence: {rung, pscale, at, voicing}`:
- `rung` and `pscale` come from the first digit where `since` and the newest stamp kept first differ;
- `at` is that newest stamp cut at that rung, the period to read;
- `voicing` is the period's day words, for a rung no finer than the beat.

The read's own words say to read there and go down only where a stamp moved. When nothing moved, it says so and names no rung.

The router's door already reads a clock member this way, at the shared prefix of the seat's last stamp and now (`src/orientation.ts`, since 11 October). What remains is the look of `spine:greeting-system` 1.11111: the door's position-level 'what moved' from the stamps read, and the matchup's descent guided by stamps. Card 1.111118 asks David and weft whether to build it next.

## Proven

- pscale-beach:
  - `npm run smoke:near`: 27 checks.
  - `npm run smoke:stamps`: 55 checks, 7 of them new for the rung of absence.
  - Every other node smoke of the package still passes, including locks, voicing and sub-beach isolation against local beaches.
- Here, `npm run smoke:near`: 17 checks.
  - The stream's walk is checked offline, including a sealed line.
  - bsp() runs against a local beach running the new handler: a family's name, a sentinel's name, and a name with nothing near.
- Of the smokes that run offline, unit, parser, sentinel, stream-map and thread pass. smoke:stream's five failures are its live read of the home beach, which this seat's network refuses, and they fail the same on main.
