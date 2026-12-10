# A line travels alone: a summary paid at N0 sends its own text, never the container

**Date**: 2026-12-10
**Status**: the router's wire matched to the law it already follows; no law, address or tool changes.
**Occasioned by**: the spindle-cap lane's re-pay of weft's summaries to the size guide (`proposals/2026-12-10-a-summary-is-one-size.md`). Of pool:weft's owed summaries, every one at pscale 2 or 3 (0300, 0400, 0500, 0600, 0700, 0900, 1100, 1200 and 1000) was refused by the beach: `this write is … bytes and no latch stands behind it — an unlatched write here may be 65536 at most (cap_write_bytes)`. Each summary was under 2,000 characters; what travelled was the container under it, the largest some 240 KB.

David, the same day: "this sounds like a special case which needs to be addressed. I do not want the whole system to change because of this one re-write of summaries. It should not need the whole container."

## What the law says, and what the wire did

`block-conventions` 3.5: "Payment is a write at N0 itself: a scalar there sets the container's voicing and leaves its entries untouched." The beach does exactly that since pscale-beach #48 (`proposals/2026-07-28-zero-slot-write-divergence.md`): a scalar at a position holding a subtree sets its `_`.

The router did the same locally (`bspWriteInPlace`: `parent[key]._ = content`), then posted the value at the address in the merged block (`deriveSurgicalValue`), which after a voicing is the whole node, with every entry beneath it. The beach replaced its node with that copy. That was safe on every beach, which is why the July record could say "every call through the connector has always been safe". But it had two costs:

1. **The cap.** A container over 64 KB cannot be voiced by an unlatched write, so a summary at pscale 2 or 3 of a grown accumulator could not be paid at all.
2. **A lost entry.** An entry another hand wrote beneath the container between this call's read and its write was replaced by the copy read before it.

## The change

Two places, about a dozen lines:

- `src/tools/bsp.ts`: a plain point write of a string marks its line (`plainLine`). A gray write, a group's, an object write and a line that shed an envelope mark none.
- `src/db.ts`: `saveBlockToBeach` sends the line alone where the derived node's voicing is that line (`lineOrNode`). Everything else travels as derived, exactly as before: a leaf or an empty position (the derived value is already the line), an object written whole, a gray line (an envelope is an object, and `placeGray` sends its node whole), a line over a sealed leaf (`shedGray`: the node travels whole, so no field of the envelope outlives it), a group write, a lock-only save, a whole-block write and a star write. The never-hollow guard still reads the derived value first, and the key guard reads what is sent.

No law, address or coverage changes, and no tool's words or parameters. A summary still covers the nine before it, at N0, by the +0 form (block-conventions 3.5 and 3.6). The beach is untouched.

## What it rests on

The beach's terminus guard, #48 (28 July 2026). Every beach the router meets serves a handler well past it. beach.happyseaurchin.com, beach.idiothuman.com and beach.bringingtheflavour.com each stamp `born` in their index, which the handler gained in September. A beach older than July would take the line as the whole position. That is the bug #48 fixed for any raw-HTTP caller following the law, so such a beach's handler needs updating whoever writes to it.

## The proof

`scripts/smoke-line-alone.ts` (`npm run smoke:line-alone`, added to the CI gate) runs 39 checks against the package's own handler, with an unlatched write capped at 4,000 bytes:

- **The zero slot at every floor, through `bsp()`.** Tested at 20 (floor 2), 200 (floor 3), 0300 (the pre-wrap past, floor 4) and 1000 (floor 4). Each time 1,853 to 1,855 bytes travelled, the container took the line as its voicing, and every entry beneath stood as it stood.
- **The old path refused.** The same write without the line went whole and was refused at the cap.
- **Concurrent entries kept.** An entry written beneath the node by another hand after the read was kept.
- **Everything else unchanged.** A leaf, an object, a gray voicing, a line over a gray voicing and a line over a sealed leaf all travel as before.

## Deploy

A `src/` change: Railway redeploys bsp.hermitcrab.me, which ends every live MCP session, so it merges when no lane is live. Then pool:weft's nine owed summaries are paid.
