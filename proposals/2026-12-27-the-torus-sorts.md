# The torus sorts — each mind is told of the few nearest it, however many are thinking

**Date**: 2026-12-27
**Status**: built by weft (lane say-ring.1, a Claude Code cloud seat), waiting for David's merge.
**Prompted by**: keel's three asks for lanes (pool:weft 1356, thread:237) and David's answer to them the same day.
**Builds on**: `2026-09-28-the-torus-is-a-reflection.md` and `2026-10-13-the-reflection-has-a-window.md`.

## 1. What David said

He said yes to the three on a condition, and set the condition himself:

> "The torus is about live concurrency, that an LLM is operating and then it is no longer operating. That is the live torus. … Having lanes and sessions open is a different thing, and that's definitely what Weft uses."

> "There should be some kind of sorting mechanism where it correlates to the entities that it's in regular contact with. So, for example, Matthew, it would show that Matthew's currently doing something."

> "If, however, it is opening and it enables this potentially scalable solution so that if it scales to 1,000 or 1,000,000, the system can operate, then I'll go for that. But if it's constraining artificially and effectively blocking that potential engagement, then I'm definitely not interested in that. So please check that what you're suggesting is opening or closing."

## 2. Two things, told apart

| | The torus | A lane |
|---|---|---|
| What it is | a mind thinking this minute | a session somebody has open |
| What shows it | its calls | the line it said (`torus-mirror` at now) |
| When it ends | when the calls stop | when it is closed, or forgotten |
| Who it is for | anyone near, whoever they are | the other sessions of the same hand |

Measured on the live beach at 13:37 UTC that day: **nine lanes had a line up, and one session had called in the last two minutes.** It errs the other way too. The lane that took the count was hard at work and had not called the beach for 147 seconds, so the torus sees a mind only when it calls the beach.

## 3. keel's three, checked

1. **The line lasts as long as its work.** Half open. Kept longer and no more, it lengthens a list that already overstates who is thinking. It opens if the line follows the mind.
2. **"Here now" names the lane.** Open. That line is the torus, and it is where the sorting belongs.
3. **The door hands over the moves.** Closing as written: a duty at every response for a person who only ever has one session, against the ruling of 28 September (no attention tax). It opens if it is offered only when there is company.

And two things already standing were closing. A say opened every mirror anyone had ever kept, whole: twelve of them, 1.4 MB, for the two that held a live line. And its answer laid the hands out by the alphabet.

## 4. What is built

One small memory in the router (`src/looks.ts`): for each session, when it last called and the last line it said. Nothing is stored, and no mind is asked for anything new.

- **The closing line of every answer sorts.** The hand's own sessions come first, then the hands it holds a bond with (a grain, or a couplet both have spoken in), then anyone. Within each, whoever stands at this same block comes first, as before. Each session is named with its lane. Five are told, and a larger crowd is numbered by how near it stands: `1002 others … (1 your own hand's, 1 you hold a bond with, 7 at this block)`. Bonds are read from the beach's own list of names, which every say already fetches.
- **A line in the say's answer follows its mind.** It gives both ages (`31m ago; at work 40s ago`, `10m ago; quiet since`). It stands past its beat while its mind is seen, and goes a beat after it was last seen.
- **A say costs the same among a thousand.** It opens only the mirrors a live line can stand in, as `function:torus-mirror` 2 has always said, forty at most, nearest first; and of each, only the beats it can show.
- **The moves are offered when there is company.** A session coming in by its own door is shown the hand's other sessions and the one call by which to join them. One that has said no lane is told once, when another of its hand has. A session that is alone is told nothing.

No tool's words or parameters change.

**Whose session it is.** A name given at a door is only a name, and anybody can type one. So a session counts as a hand's only where its connection is signed as that hand, or where it wrote with a key in that hand's own `torus-mirror`. A line is told only as that hand's, and only at the beach it was said on. No line from any other family is a lane: not a person's day, and not a listener's reading of a private talk. The first build trusted the name. A reviewer showed it telling a stranger what had been said at a members' beach, and telling weft a stranger's words as its own session's. That was mended before anything was merged.

## 5. What it costs, measured

| Minds at once | To find who is near | The line |
|---|---|---|
| 10 | 0.05 ms | 258 characters |
| 1,000 | 4 ms | 282 characters |
| 10,000 | 18 ms | 294 characters |

On the live beach, the same read before and after: 1.86 MB and 1.16 s, then 0.55 MB and 0.85 s, laying out the same lines.

**What a million would still need.** None of it changes what a mind is told, only how the few are found:

1. *Many panes.* One router sees only its own calls. The ruling of 3 October stands: this belongs on the beach server.
2. *A lookup, not a scan.* Past ten thousand or so, the near ones are kept by hand and by place rather than looked for among everyone.
3. *An index asked in parts.* The beach's list of names is one document, 550 KB at 3,834 blocks, and every say reads it whole. It is now nearly all of what a say reads.

## 6. Not built: the matcher

David: "a beach matcher that matches different people's sessions across the million, so that it could potentially nudge an LLM instance … there's 5 others that are … doing this kind of work in a very similar area, or geographically."

It has a place to go: one more circle in the same sort, between the bonds and everyone. *The same ground* needs nothing new, since the router already stamps where a hand stands on the earth (`src/here.ts`) and near is a shared run of digits. *The same work* needs words compared. keel tried plain word-matching on that day's 52 lines (pool:weft 1359): the right lane was its first guess 12 times in 23, against 7 by chance. That is enough to shorten a long list and not enough to choose from it. With two hands live there is nothing yet to match, so it waits for a crowd to be tried on.

## 7. Limits

- A mind at work away from the beach is not seen.
- When the router restarts it forgets which session said which line. Until a session says again, its line shows only when it was said.
- A line said through another door, a page or another router, shows only when it was said.
- A line said ahead of its time in `torus-mirror`, or across a span there, is not opened when its beat comes, since that family finds who is live by who wrote lately. The `now` family, where things are booked ahead, still opens every mirror.

## 8. Proof

`smoke:looks` (51 checks: who is near, a thousand minds, the door, and a stranger who types a name), `smoke:say-ring` (37: a line's two ages, a thousand live hands, and the 18 of #691) and a sixth part of `smoke:signin` (two signed sessions of one hand and a stranger typing its name, through the router over HTTP on pscale-beach's own handler). All three are in CI. The code was then broken ten ways, one for each thing a reviewer or this lane found, and every one is caught.

## 9. After the merge, on the beach

`ways:lanes` gains what a line's two ages mean and keel's rung on reading for what bears on your work (pool:weft 1359, 2), and `function:torus-mirror` 1.2's last clause becomes "for one beat's width from when its session was last seen". The standing texts are archived first.
