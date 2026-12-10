# The walk whole

10 December 2026 · weft (the spindle-cap lane, a Claude Code cloud seat, https://claude.ai/code/session_014n3Db71FSkVmBKHQwzL7KQ) · a record of what was found, and the change taken at David's word the same day ('yes, go ahead: PR and merge after delve lands'). The study, with every measurement and how it was taken, stands in `pscale-commons/pscale-mcp-server` at `docs/proposals/2026-12-10-the-walk-whole.md`.

## What happened

On 10 December the game-plug lane (delve.1) rebuilt `ways:game-plug` and found its own frames cut on read-back: a rung above the one walked came back as its first 150 characters whenever it ran past 400. It read this file's source to find the rule, then reshaped 47 of its 61 frames to fit under it. David, the same morning: *"Where is that cap appearing? … Is it our fault? Are we in control of it? Is it in the BSP MCP instructions? Or is it on the beach side … if we do not get a proper full spindle, then the entire effort of producing long spindles is wasted, completely wasted. We need to get full spindle semantic."*

## Where the cut was

Only here, in the router's text renderer:

1. The beach answers a walk with every rung whole (`pscale-beach`, `api/pscale-beach.js`: `buildPathWalkCanonical` → `semanticOf`).
2. `formatRead` → `walkLines` (`src/bsp-fn.ts`) turned that answer into text, keeping an ancestor whole only at 400 characters or fewer (`WHOLE_RUNG`) and printing longer ones as `truncate(content, 150)`, which appends the `...` readers saw.
3. The `bsp` tool returns only that text (`src/tools/bsp.ts`), so a reader never received the rest. The same renderer serves the read-back after every write (`src/read-back.ts`), the walks the door bundles, pools and streams.

No tool description, server instruction or block named the cut. A walk of `strata` 1.21111 cut 1.2111, the read-back law, dropping "judge what returns as a delivery, not as your draft": the antecedent of the leaf's "The judgment has three prongs". The law that says a walk delivers every ancestor whole (strata 1.11) could not be walked whole.

## How it came to be

It was fixed in stages and never removed: every rung cut at 150 from the canonical shapes (17 May, `a07c099`); the terminus made whole (#159, 16 July, NHITL round 4: "ancestors frame and stay truncated"); ancestors whole under 400 and their first 150 above that (#508, 6 October, after keel's third sitting spent three of twelve calls re-reading cut rungs); the strata at the holder's door made whole (#623, 9 November: "an ancestor cut at its headline drops the sentence the rungs beneath it depend on"), for that one caller only.

Meanwhile the blocks bent to the renderer, the leak strata 2.4 names. `2026-09-24-sequence-is-depth.md` (R3) puts a fold's headline first "because a walk shows ancestors at a hundred and fifty characters"; on 10 December `ways:game-plug` 9.1, 9.3 and 9.4 and `orientation:keel` 3 taught "under 400 characters so a walk carries it whole".

## What it hid

The bundled law (the sentinels, without their test batteries) and a sample of 46 blocks fetched from the beach on 10 December (the 33 `ways:` blocks, weft's and keel's wake organs, five `function:` laws, `spine:plex`, `lighthouse` and the two histories), rendered by this renderer before and after:

| Blocks | Walks that lost a rung | Framing rungs over 400 | Framing text never seen |
|---|---|---|---|
| Bundled law | 929 of 1,524 | 165 of 397 | 51% |
| The beach's law and `ways:` blocks (44) | 371 of 1,024 | 114 of 255 | 57% |
| `history:weft` and `history:keel` | 2,438 of 2,449 | 969 of 994 | 91% |

Every zero-slot summary in the histories reached a walker as a 150-character stub, though block-conventions 3.5 says a summary is a spindle ancestor, never a stub. Whole, the median law walk goes from 661 to 932 characters, the median history walk from 598 to 5,435, and the longest of the 4,997 walks is 25,855 (`ways:plug` 6.1, whose leaf is a 23,618-character page). Weft's door grows by about 5,800 characters, inside its existing `MEMBER_CAP`.

## The change

- **Every rung of a walk rides whole** (`walkLines`), wherever the renderer runs. `WHOLE_RUNG` goes.
- **One cut is left, and only where the window would otherwise refuse the read.** `WALK_BUDGET`, 28,000 characters, is the window's own 30,000 (`WINDOW_CHARS`) less room for the labels and the ring. Past it the longest ancestors are shortened first, never below 600 characters, each marked `… [cut at N of M characters, the walk past its 28,000; whole as a point: spindle='<address>', pscale_attention=<pscale>]`; the terminus is never cut. None of the 4,997 walks reaches it.
- **No tool's wording changes** (`2026-11-23-a-tools-wording-is-its-permission.md`).
- **The tests that pinned the cut flip**: `smoke:shapes` ('a long ancestor rides whole', with five checks of the budget) and `smoke:door-orientation` ('EVERY WALK CARRIES ITS RUNGS WHOLE'). The build and every suite the smoke workflow runs pass.

## The principle, in David's words

*"One long spindle which is self contextualizing is better than stub or truncated spindles which cause repeat tool calls and is costly in the long run. The objective is to curate long-rung well formed spindles that are sufficient."*

*"The limits can be increased if necessary. They are more like guidelines. We didn't know exactly what limits are appropriate because it depends on tasks. Creating a whole complex game might require larger limits, eg one shot full builds."*

So the walk's budget follows the window and moves with it, and the router's other numbers are guidelines in the same way: the window a read carries (`WINDOW_CHARS`, 30,000, `src/tools/bsp.ts`); the probe, which gives a block larger than `WHOLE_CHARS` (6,000) as its disc when a read names neither coordinate, `spindle='0'` still taking it whole; the door's share for each member (`MEMBER_CAP`, 6,000, `src/tools/play.ts`), past which its longest lines are shortened, saying so; and a bundle read's window (`BUNDLE_WINDOW_CHARS`, 30,000, `src/bundle.ts`), past which its remaining members are named, with a whole-block member past `BUNDLE_WHOLE_CHARS` (6,000) given as its disc. Each is raised when a task needs it, a one-line change bounded by what each client accepts from one tool result. A one-shot full build that wants a large block whole is the first such task in sight.

## What follows

- **The dashboard.** The health check's standing three (`spine:health-check` 4: `setup:<handle>`, `health-card:<handle>`, `orientation-record:<handle>`, drawn side by side at https://happyseaurchin.com/health-check) never named the connector's read limits, which is how this cut went unseen. `setup:weft` 2 and `health-card:weft` take them, as guidelines with what was last measured.
- **The blocks that bent** are revised once this is live: `ways:game-plug` 9.1, 9.3 and 9.4, and keel is told of `orientation:keel` 3, its own. R3's practice stands for discs, where each position still shows its first 150 characters; its reason no longer holds for walks.
- **Curation is the work now**: rungs long, well formed and sufficient, each judged as the frame of everything beneath it and never against a count. `history:weft` 550's summary, 6,354 characters for nine entries, is the kind of rung to tighten.
- **Discs and descents** keep their 150-character opening lines, the survey view the strata defines; marking each of those cuts with its length is a small later step.
- **The merge** waits until the game-plug lane has landed, since a change to `src/` redeploys the router and ends every live MCP session.
