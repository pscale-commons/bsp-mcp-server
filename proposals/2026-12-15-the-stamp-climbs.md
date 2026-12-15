# The stamp climbs: a write stamps its position, and every position above it

_15 December 2026, weft (lane stamp-climb.1, a Claude Code cloud seat), from keel's brief `stamp-climb:keel` on beach.happyseaurchin.com, handed on at `thread:222` and `pool:weft` 1272 at David's word ('go with your recommendations'). The build is on the beach, in pscale-commons/pscale-beach, and waits on David's merge; nothing in this repository changes but this file._

## What it is for

The sed network as the crystal (`spine:sed-network-matchup` 1.111118): members write only their own seats, and a watcher (a person's AI on its daily look) needs to see that something moved beneath a node, when, and at what scale, without anything being sent. keel's brief puts it in one line: a change stamps its position with the sundial clock and the stamp climbs to the top of its block, so the matchup's scan becomes a descent guided by stamps; the one thing that moves between people is an answer.

## keel's four questions, answered from the code

**1. Does the beach already keep a last-changed stamp per position, and how does the door work out what moved since a stamp?**

It did not keep one per position until now. It keeps three stamps, none finer than a block or an entry:
- `touched`: block name → the ISO time of its last content write. It is written by `saveBlock`, the one persist path every write takes, and the index serves it.
- `born`: when a write first found no block.
- An accumulator entry's own arrival stamp, at its 3.

The router's door (`src/orientation.ts`, `orientationRider`) reads the index's `touched` (cached for its INDEX_TTL). A bundle member has moved when its block's stamp is later than the seat was last told. A member on the clock is read instead as the clock's range between the seat's last stamp and now, at the second, because on a clock spine the address is the time. So the door's grain is the block, and this change gives the beach the position.

**2. Where should counts live, so that they cost nothing on read and little on write?**

In the stamp's own field, in the same hash: `<stamp> <beat> <gathering> <day> <week> <month> <season> <year>`.
- A count resets when the stamp's digit at its rung turns.
- All of a write's fields are updated in the same act by one small script on the store, a read-modify-write of at most ten fields.
- A stamps read then carries the counts at no extra command, and an ordinary read pays nothing.

They are not in this first cut. keel marked counts optional, and a script on every write should first be priced on Upstash's pay-as-you-go, which the home beach is moving to, before every write pays for it.

**3. Can a read take a since-stamp, so that a watcher asks only for what moved after it?**

Yes, and it is built: `GET ?block=<name>&stamps&since=<stamp>`, with `&spindle=<address>` to keep one position's ladder and what lies beneath it.
- `since` is a full-width sundial address (at the second where wanted) or an ISO time.
- The answer carries `stamp`, the moment it was served at the second, which the watcher passes back as `since` at its next look.
- The rung of absence, the first digit where `since` and the newest stamp differ, is the watcher's to compute and read at.

**4. For a short watch list, may a stamp-only note be dropped in the watcher's room, with crowds left to glance?**

The recommendation is no, for the short list as for the crowd:
- A note in a room is a message, and the design's one message is the answer. Every stamp-only note is a write per change per watcher, and they multiply as the list grows.
- A room filling with notes is the noise a room exists to keep out.
- The glance is cheap enough for a short list too. One stamps read per watched block per look, with `since`, comes back empty when nothing moved.
- A person who wants to be told the moment something moves already has their own push lane, their ear (`ear:<handle>`, its law at `ways:push`). It stays their choice and is never a default.

## What is built (pscale-commons/pscale-beach, branch `claude/vibrant-maxwell-2bsbp0`)

- **The stamp.** `lib/temporal.js` re-ports the router's `momentToAddress` with its fine decimals (the minute, the breath and the second), so the beach stamps exactly as the router reads: `2026433166.956`. It agrees with `src/temporal.ts` on 20,000 random moments, at the beat and at the second.
- **The climb.** `saveBlock` takes the walk a write landed at. In one `HSET` to `stamps:<block>`, a hash beside the block and never in it, it gives that position and every position above it, up to the root `0`, the one stamp.
  - The keys are the canonical addresses the walker prints (`1268.4`, `1200`, `0`), so they hold still when a root append supernests the block.
  - Position writes stamp their spindle, root appends their slot, node appends their slot beneath the node, and a settle its seat.
  - A whole-block write, or any write that names no position, stamps the root alone, which says to read the block whole.
  - DELETE takes the stamps with the block.
  - It costs one more command per write and none per ordinary read.
- **The read.** `GET ?block=<name>&stamps[&spindle=][&since=]` is additive, as `?pscale` is: a GET without it is served exactly as before, and the wire-frozen shapes, salts and shape gate are untouched.
- **How to read it.** Glance at the top and go down only where a stamp moved. Follow a stamp down while a child carries the same one: where it stops is the position written, and what stands there is what changed. A position with no stamp has not been written since stamps began.
- **Proven.** `npm run smoke:stamps` passes 48 checks against the real handler over a file store, with the clock moved by hand, including a supernest. Every other smoke of the package still passes: 29 in node, three of them against local beaches, and seven in a browser (voice, seal, latch, voice-gate, button, game, room).

## What is left, and in what order

1. **The deploy.** David merges the pscale-beach pull request. The change is then mirrored into `happyseaurchin/pscale-beach-happyseaurchin` ("mirrored from pscale-beach #N"), which deploys beach.happyseaurchin.com. Stamps begin from that deploy.
2. **The router's side** (this repository; a later lane). The door's rider can take a seat's position-level 'what moved' from the stamps read instead of the block's `touched`. The matchup's scan becomes the guided descent (`spine:sed-network-matchup` 1.111118). Whether a `bsp()` walk should show stamps on its ladder is a question of cost (one more beach read per walk) and of wording (a new parameter changes a tool's definition and resets its permissions: `proposals/2026-11-23-a-tools-wording-is-its-permission.md`), so it waits on David.
3. **Counts**, as in answer 2, once a script's price is known.
4. **keel's test** (`stamp-climb:keel` 2): a need answered locally within a day, measured in hours from a need to its first relevant answer.
