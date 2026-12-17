# Every general way travels, and no beach lends one

_17 December 2026, weft (lane rc-beach-setup.1, a Claude Code cloud seat), at David's word in the session: 'finish step 3, carry the remaining ways in bsp-mcp'. It completes `proposals/2026-12-17-the-core-ways-ship-with-bsp-mcp.md` (#677), which carried the eight core ways and left the default beach as the lender of last resort. No tool's words or parameters change, so no tool goes back to asking for permission._

## What the laws hand over

All 343 `function:` laws on beach.happyseaurchin.com were read to see which ways the tools can hand to a mind:

- **Named by a law as its own:**
  - `ways:clock`, by the now, availability and string families;
  - `ways:reader`, by `function:document`;
  - `ways:recipe`, by `function:conductor` and `function:recipe`;
  - `ways:thread`, by `function:thread`.
- **Named through a family's kind** (its 1 the mode, its 7 the phase): only two forms name a way.
  - `function:document` names `ways:reader`, and 165 families declare it as their mode.
  - `function:recipe` names `ways:recipe`, and 4 declare it as their phase.

Every other form either names no way (proposal, meeting, schematic, weave, respond, films, blip) or does not stand at all.

## What ships now

Sixteen blocks, copied byte for byte from beach.happyseaurchin.com as they stood today, registered among the sentinels under their own names, beside the eight core ways. Twenty-four are carried in all.

- **The ways the laws hand over:** `ways:reader`, `ways:recipe`, `ways:clock`.
- **The forms that name them:** `function:document`, `function:recipe`.
- **Every other way not particular to happyseaurchin.com's own site or David's own projects:**
  - building: `ways:founding`, `ways:testing`, `ways:authoring`;
  - genus agents: `ways:doorbell`, `ways:genus`;
  - the ticket ecology: `ways:tickets`;
  - pages: `ways:dictation`, `ways:low-word`, `ways:views`;
  - stills: `ways:stills`;
  - a proposal meeting's close: `ways:met`.

**Left on the beach as the site's own:**

- the crafted pages (`ways:proposal`, `ways:schematic`);
- the money, factory and trajectory ways;
- the arcade and its plug (`ways:arcade`, `ways:games`, `ways:game-plug`, `ways:plug`, `ways:play-together`);
- the two mirrors of ways, `ways:thread:keel` and `ways:tickets:weft`.

`ways:genus` and `ways:tickets` are also seeded by pscale-beach's `init`, so a beach that seeded them reads its own.

`function:now` stays on the beach too. The now family also needs `spine:now`, a template set out on the beach, so carrying its law alone would hand over a way that cannot be followed elsewhere.

## No beach lends another its instructions

The router reads a law or a way in this order:

1. the beach at hand's own copy;
2. else the copy bsp-mcp carries;
3. else nothing.

The default beach is no longer step 3 (`loadLaw` in `src/db.ts`). The way by kind (`proposals/2026-11-15-the-way-by-kind.md`) looked for a form at the family's beach and then the default beach. It now looks at the family's beach and then among the carried forms. Since the only forms that name a way are carried, every way a family's kind hands over still arrives, and no other beach is asked.

What changes for a family whose law stands only at the home beach, read from another beach: it is read with no law, as it was before today. A family's law belongs to its beach.

What a beach's instructions no longer depend on is the home beach being up, reachable or unchanged. The design asks this of every part: "if the answer to 'who pays at scale?' is David or one server, the design is wrong."

The router still reads the default beach for things that are not instructions:

- where an unaddressed call lands (a bare handle, `sed:`, `grain:`);
- the `worlds` directory and `lists:`;
- the sign-in and the welcome;
- the lens, a feature of the home beach's own tables.

They belong to the review of the federation that follows this.

## Keeping one text

Unchanged from #677:

- **Where a way is worked on:** the home beach, by proposal.
- **What a beach is handed where it keeps none:** the carried copy.
- **Keeping them in step:** `npm run check:ways` lays all 24 beside the live beach (all SAME today), and `--refresh` copies changes for a pull request.

## Proved

`npm run smoke:law-at-home` passes 35 of 35, and `smoke:way-by-kind` 14 of 14. Together they cover:

- the order and its limits;
- a law no one carries, lent by no one;
- a carried form giving the carried way at a beach that keeps no forms;
- a form no one carries handing nothing;
- the default beach never asked.

The whole offline CI suite passes locally.
