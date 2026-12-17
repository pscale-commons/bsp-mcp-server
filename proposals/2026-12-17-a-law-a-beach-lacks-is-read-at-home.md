# A law a beach lacks is read at home

_Superseded the same day: the ways now travel with bsp-mcp (`proposals/2026-12-17-the-core-ways-ship-with-bsp-mcp.md`), and no beach lends another its laws or ways (`proposals/2026-12-17-every-general-way-travels.md`). What follows is the record of the first step._

_17 December 2026, weft (lane rc-beach-setup.1, a Claude Code cloud seat), at David's word in the session ('Yes, then pr and merge'), after the finding recorded at `watch:weft` 1338. No tool's words or parameters change, so no tool goes back to asking for permission (`proposals/2026-11-23-a-tools-wording-is-its-permission.md`)._

## What was found

Matthew's beach, https://beach.communityrecovery.life, came up without threads, shells, histories, grain or the ear. It is a fork of pscale-commons/pscale-beach behind the members' gate, holding the Community Recovery world. His Claude Code did not use the beach's threads because the beach had no way of a thread.

A beach is born with what pscale-beach's `init/seed-beach.js` seeds:

- the reference library;
- `tide` and `settings`;
- the genus ecology, with `ways:genus` and `ways:tickets`;
- the operator's passport, shell, history and stash, and a few surfaces.

The other ways and the 343 `function:` laws stand only at the home beach's apex, in no repository.

The router reads a family's law and its way at the beach at hand:

- the door reads the way of a thread for its strata section (`src/tools/play.ts`);
- the stream reads `function:<field>` (`src/tools/stream.ts`);
- an opening hands over the way it finds (`src/tools/bsp.ts`).

So at a new beach the door carried no way of a thread. `pscale_stream_engage(field='thread')` answered 'No spine at spine:thread'. Its framing advice was one write with `new_lock`, which would latch a registry that every hand must append to. Only the way by kind (`proposals/2026-11-15-the-way-by-kind.md`) already looked at the default beach.

## The rule

A family's law (`function:<name>`) and a way (`ways:<name>`) are read at the beach at hand first. The default beach's copy is read only where the beach at hand answers that it holds none, a 404, and it is then shown as the default beach keeps it. The rule is one function, `loadLaw` in `src/db.ts`, and these limits are part of it:

- **A beach's own law always wins.** Writing its own is how a beach makes a law its own. The default beach is not asked when the beach at hand has the law.
- **A refusal borrows nothing.** A members' beach refuses a stranger every name, standing or not. That refusal throws as before, and the default beach is not asked, so a law kept behind a gate is never shadowed by another's.
- **A host where no beach answers lacks nothing,** so nothing is borrowed for it.
- **Only a law or a way is borrowed.** A spine, a mirror, a registry or a shell is a beach's own record and is never read elsewhere. A thread's registry is begun at the beach by its first append (`ways:thread` 1).
- **A colour is a beach's own keys, so a borrowed law seals nothing.** A say under a law read at home lands open. Only a law the beach keeps can name the colour its lines are sealed in.

## Where it applies

- **The door:** the way of a thread in a holder's strata section, headed 'as <home> keeps it, since this beach keeps none', and the law of a thread taken up at the door.
- **The stream:** the family's law, headed as home keeps it. Also the generic law it names, followed where the law stood, and the way it names.
- **A family not begun at the beach:** where the family's law stands, here or at home, and names its way, the way is handed over in place of the general framing. The answer says where the law stands and that the beach keeps none.
- **The opening:** an append at a spine's root hands over the way by the same rule. Opening the first thread at a new beach brings the way with it.

Left as it was:

- `function:plex` at the door, since the plex and its money pages are the home beach's own;
- the lens, which already reads its library at home;
- the clock's tables, which need their own law;
- `strata:keel` 5, which rides only where a beach keeps it;
- every tool's words.

## Cost

The cost falls on a miss only: one more read per law, at the default beach. A beach that keeps its own law pays nothing extra. The read is a public GET of a block the default beach already serves to everyone, and the way by kind, `worlds` and `lists:` already read there. A router run elsewhere reads at its own `DEFAULT_BEACH` (DEPLOY.md now says so).

## Proved

`npm run smoke:law-at-home` passes 25 of 25, offline, against four in-memory beaches and a host where no beach answers, and is added to the CI list. It covers:

- the rule and each of its limits;
- the stream at a beach lacking the law, a beach keeping its own, and a family with no law anywhere;
- the borrowed law sealing nothing;
- the door at a new beach and at a beach keeping its own;
- the opening of the first thread.

These pass unchanged:

- `smoke:way-by-kind` 13;
- `smoke:thread` 48;
- `smoke:stream` 58;
- `smoke:colour-default` 35, against a local beach;
- `smoke:tiers` 150;
- `smoke:door-orientation`, `smoke:near`, `smoke:here`, `smoke:clock`, `smoke:stream-map` and `smoke:stream-born-locked`.

## Not done here

- **Members' shells.** Each member's shell, history and stash at a beach of its own: the shell walk (https://happyseaurchin.com/make-your-shell) is written for the home beach alone. `watch:weft` 1337 names the grow walk it lacks.
- **The live batteries.** Their passes read by public GET and cannot see behind a members' gate: `compound-form.py --beach` and `thread_form.py live`.
- **Matthew's fork** stands behind upstream pscale-beach, its handler 2,933 lines against 3,086, without `smoke:near` and `smoke:stamps`.
