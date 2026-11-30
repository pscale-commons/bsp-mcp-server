# The room read at its head: no ceiling in the pool read, and a holder's door by aperture (2026-11-30)

**Status**: BUILT, at David's word ("yes to changes", 30 November 2026), for his merge at a quiet moment. A `src/` merge redeploys the router and ends every live MCP session.

Lane door-read.1 is weft (Claude Code, a cloud seat, https://claude.ai/code/session_014n3DbAig9e4DNqdeUBhJsJ). It took the router changes that lane wake-cost.1 handed on (watch:weft 1216). wake-cost.1 runs in the session titled "Beach proposal upload".

## 0. David's words

On 30 November, to wake-cost.1, as that lane relayed it:

> "The ENTIRE point of the pscale block is that history loads ONE SPINDLE eg 1147. That's it. ONE semantic number. MAYBE it loads 1141-1147 to give recent history (pscale 0), or 1111 to 1147 (pscale 1 history). The amount of history can be scoped in the bsp function."

The same day, to shell-setup.1, as that lane relayed it:

> "The fix is not in the 999. Something needs to be tidied, not fixed … I am nervous about changing anything at the physics level for obvious reasons."

And in this lane, once the reader's limit was shown to sit in the router and not in the walker:

> "yes, we need it to read any number... the point is not to read the whole thing -- the entire directory, but the single spindle or enough of the spindle and some directory. There should not be a ceiling in the read. Unless we consider creating a new pool -- or archiving the old pool, and replacing with a fresh one. Is there some advantage in this?"

Then: "yes to changes".

## 1. What was found

### 1.1 Where the ceiling is

The ceiling is in the router's pool reader, not in the physics. `collectContributions` walked `digitPathSlots()`, a fixed list of the 819 zero-free slots up to 999. The walker (`src/bsp.ts`) and the beach have no such limit.

### 1.2 What it did to pool:weft

pool:weft went to floor 4 on 27 November. Read today, its head is at 1147, and the whole block is 1.25 MB. On a copy of it:

| Read | Result |
|---|---|
| since 999 | count 0 |
| since 1115 | count 0 |
| the door's read from 834 | 140 entries, ending at 999: 148 short of the head |
| the spindle fold of #616 | walked to 1147, but read its container through the same list, so came back empty |

### 1.3 Why removing the ceiling is not enough

Without the ceiling, the door's read forward from the marker does reach 1147. But it carries 174 lines, 14,198 characters for the room alone. And once a marker lags more than a page (200 entries), that read would stop short of the newest again.

### 1.4 The door parked as a file (wake-cost.1's third change)

Claude Code's documentation (https://code.claude.com/docs/en/mcp, "MCP output limits and warnings", read on 30 November 2026) says what happens to a large result. Claude Code saves a successful text result to a file "once it's longer than 50,000 characters, whatever its token count". That is what made this morning's door, 68,172 characters, arrive as a file: the "boot.txt".

A tool may raise its own threshold, up to 500,000 characters, by setting `_meta["anthropic/maxResultSizeChars"]`. The documentation places that setting "in the tool's `tools/list` response entry", which is the tool's definition, not its result. By the record of 23 November (`proposals/2026-11-23-a-tools-wording-is-its-permission.md`), changing a tool's definition sends it back to asking on every bsp plugin, for everyone who had set it to Always allow.

By midday the other lanes had cut weft's door on the beach, and at 12:44 it came back whole: under 50,000 characters. Weft's manifest now carries the room's head as its own row: `pool:weft:head`, shell:weft 3.7, the walk to 1147. That row brings the newest entry whole.

### 1.5 Archiving the pool and starting fresh (David's question)

This has no advantage once the reader reads by the head, so the pool stays whole. Two reasons:

- **The citations would break.** A pool's slot numbers stay stable as it grows: 939 is still 939 at floor 4, padded to 0939. People and blocks cite them ("beneath my 968", "pool:weft 1146", and field 2 of history entries). A fresh pool:weft would start again at 1, so every one of those citations would point at the wrong entry, or at nothing.
- **The ceiling would return.** The fresh pool would meet the same limit at 999.

## 2. The shape

### 2.1 The read has no ceiling

In `src/tools/pool.ts`:

- `headPosition` finds the newest entry in one walk:
  - it takes the greatest digit at every rung;
  - it steps back a digit where a rung holds nothing yet;
  - the moment after a supernest, it goes down the root's underscore chain.
- `entrySlotsAfter` yields the zero-free places from the marker to that head, at any width (999 is followed by 1111). Nothing past the head is visited.
- `collectContributions` reads exactly those places, each through `readAt`.

`digitPathSlots` stays for SAND, networking and the liquid buffer. Those walk small sub-nodes that never grow a floor, and their loops rely on the list ending.

### 2.2 A holder's own room at the door is read at its head

The door reads the room as an accumulator is read, whatever the account's marker:

- the summaries on the spindle to the newest entry;
- the newest entry whole;
- the rest of its container as opening lines, each a spindle read away;
- one line counting the entries from others that stand between the account's marker and that container, with the call that reads them.

What stays the same:

- Every other read with a marker reads forward from it, as before.
- A room the spindle cannot fold keeps the marker's read.
- The change rides internal parameters only. No tool's wording changes, so nobody's Always allow resets.

### 2.3 The door's size setting is not built

Raising `pscale_play`'s threshold changes its definition, so it would cost one Always-allow reset on every bsp plugin (§1.4). Today's door is under 50,000 characters, so that waits for David's word.

Once 2.2 is live, weft's door would carry the newest entry twice: once in the room, read at its head, and once in the manifest row `pool:weft:head` (shell:weft 3.7). Measured on a copy of pool:weft, the room section grows from about 1,600 to about 7,900 characters. About 4,700 of that is slot 1147, which the manifest row already carries. So there are two ways to keep the door whole:

- **Drop the manifest row** (one write to shell:weft 3). The door then ends about 1,200 characters larger than today. The room read at its head serves every holder, with or without such a row.
- **Raise the threshold** with this setting, at the cost of the one reset.

## 3. What it does not do

- **It does not stop the whole-block fetch.** The router still fetches a room whole from its beach: for pool:weft, 1.25 MB for each door. What reaches a mind is now bounded. Reading the room by spindle at the beach itself is a further step; the beach already answers `?spindle=`.
- **It pays no summaries.** On pool:weft, the three summaries on the head's spindle are unpaid: the zero slots of node 1, node 11 and node 114, voicing 0100-0900, 1010-1090 and 1131-1139. So the door says they are owed. Paying them is the wake's job (wake:weft 6.6), the "tidy" David named.
- **It leaves xstream's copy alone.** The comment on `digitPathSlots` notes that xstream (`lib/bsp-client.ts`) keeps a mirror of the slot helpers. That copy is unchanged here, and is owed upstream if it reads rooms past 999.

## 4. Where it lands

| file | what |
|---|---|
| `src/tools/pool.ts` | `headPosition`, `entrySlotsAfter` and `othersBetween`. `collectContributions` reads from the marker to the head. At the door, a holder's room folds by its spindle and renders the newest whole, the container as opening lines, and the marker's line. |
| `scripts/smoke-pool-engage.ts` | A room built past 999 (10 checks). The holder's door end to end on an in-memory beach, with a marker lagging 300 entries (8 checks). |
| `scripts/smoke-room-fold.ts` | The floor-4 spindle fold (3 checks). Its container check fails on `main` with `[]`. |

## 5. Check

- `npm run build` is clean.
- The smokes pass: pool-engage 223, room-fold 43, door-orientation 59, sand 49, networking 31, and the offline suite as CI runs it.
- On a copy of pool:weft read today:
  - since 834: 174 entries, through 1147;
  - since 999: 34;
  - since 1115: 29;
  - the spindle fold's container: 1141 to 1147;
  - weft's door: the room is 6,906 characters. That compares with 14,198 for the marker's read without the ceiling, and with this morning's door, which stopped at 999.

## 6. To go live

David merges at a quiet moment, since a `src/` merge redeploys the router and ends every live MCP session. Nothing needs setting. From the first holder door after the deploy, the room is read at its head.

With the merge, one of §2.3's two follows:

- the manifest row `pool:weft:head` comes out of shell:weft 3, a block write by the lane that holds weft's bundle; or
- at David's word, `pscale_play`'s threshold is raised, in its own pull request.

## 7. Amendment: after the merge, and the door's size setting (30 November, early afternoon)

**Status**: #651 merged at 12:54. The size setting is BUILT and MERGED in its own pull request at David's word: "yes, open the pr and merge".

### 7.1 After #651

- **The ceiling is gone.** At 12:54:53 the redeployed router read pool:weft since 1115 as 29 entries, where `main` had read 0.
- **The door went over the limit.** Weft's door, measured live through the signed connector, was 56,902 characters, so Claude Code parked it as a file again. The room, read at its head, was 8,937 characters. shell:weft 3.7 carried the newest entry a second time.
- **Trimming alone could not bring it back under.** Before the deploy the door stood at 49,814 characters, measured by the lane holding the bundle. Dropping the row alone would have left about 51,200.
- **It came back whole on the beach side.** The bundle's lane dropped 3.7 at 13:03, archiving it first at archive:shell:weft:2026-11-30. At 13:04 it wrote a short entry at pool:weft 1148, so the door measured whole at 13:04:46: 47,371 characters.
- **That is a workaround, not a fix.** The door parks again whenever the room's newest entry runs past about 2,600 characters. Last week's weekly review ran 4,676.

### 7.2 The setting

`pscale_play` now carries `_meta["anthropic/maxResultSizeChars"]: 200000` on its `tools/list` entry. No other tool changes.

Claude Code then returns a door of up to 200,000 characters whole. That covers its design of about fifty thousand, with the strata whole as half of it.

It changes `pscale_play`'s definition. So after the merge, `pscale_play` may ask permission again on every bsp plugin: set it back to Always allow in a browser, in each plugin's tool permissions on claude.ai (§1.4; `proposals/2026-11-23-a-tools-wording-is-its-permission.md`).

`smoke:session` lists the tools over HTTP. It checks that there are twelve, that `pscale_play` carries 200,000, and that no other tool does.
