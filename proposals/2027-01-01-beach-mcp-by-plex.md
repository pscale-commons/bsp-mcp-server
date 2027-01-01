# Beach MCP's addresses go by plex (1 January 2027)

A friend of David's asked three things of Beach MCP: an address that will only ever have the tools that read, "this would help most"; the address they have kept as it is once it is settled, with new or changed tools at a new one; and a short note when the tools change.

David: "P stands for plex, how complicated it is … instead of V, version, as if each is an upgrade, it's to do with levels of complexity." And at his go-ahead: "I would prefer to do plex 0, plex 1, plex 2, and so on … and then we could have V1, V2, or V2 afterwards once it's upgraded"; and "I don't want to do plex 0 and then V1. That's just going to confuse the hell out of me and every other human being and machine on the planet."

## Why it was needed

On 25 December three tools that write joined the three that read, at the same address, `/beach/v1`. Anyone who had connected it only to read was given them too, and nothing told them. Nothing could be written until someone signed in, but an app that lists what it lets in had let in something it hadn't been shown.

## What a plex is here

The rung of the beach's one ladder (`spine:plex`, `function:plex` 8) that the address stands at:

| Plex | On the ladder | At beach-mcp | The tools' words, as an AI is handed them |
|---|---|---|---|
| 0 | a visitor: "nothing to sign up for" | `/beach/plex-0`: three tools that read, no sign-in | 3.4 thousand characters |
| 1 | a handle and a passphrase of your own | `/beach/plex-1`: those, and three that write under that name | 7.1 thousand |
| 2 | with others | nothing yet: where tools for doing things with others would go | |
| 3 | the workings may be shown | not built: `bsp` alone | 13.5 thousand |
| 4 | everything named | not built here: the full twelve, at `/mcp/v1` today | 66 thousand |

David first numbered them from 1. They begin at 0 because reading with nothing to sign up for is already plex 0 everywhere else on the beach. They are spelled out, `plex-0` and never `p0`, because `p0` is pscale 0 in every walk.

## The promise, and what holds it

- Plex 0 only reads.
- A plex keeps the tools it has. What is new goes to a higher plex.
- One that is ever remade stands beside itself as a version, `/beach/plex-1/v2`, and the one before it answers on.
- Every change to a tool is noted in `beach-mcp/CHANGES.md`.

`beach-mcp/tools/plex-0.json` and `plex-1.json` hold each plex's tools word for word. `smoke:beach-plex` fails when the code differs from them, or when `CHANGES.md` has no entry for the day they name, and it says to whoever changed the tool what people were promised. The cost is that someone already connected gets a new tool only by adding the plex it stands at.

## What was built

- **`src/beach-door.ts`** says which path is which plex. `/beach/v1` is plex 1's first address and answers on, its sign-in its own.
- **Plex 0** has no sign-in at all: no metadata, a token sent to it is never looked at, and a call to a tool that writes finds no such tool. Its instructions, its welcome and its `room_read` don't name what it hasn't got. A person's own sealed lines stay sealed there, since it never knows who they are.
- **Plex 1** is `/beach/v1` word for word, so nobody's Always allow is reset. Its token is bound to its own address, as `/beach/v1`'s is.
- **A person who opens either address in a browser** gets a short page saying what it is for and how to add it, where there was a raw error: these addresses are handed from one person to another.
- The plugin, the registry entry, the connector's page, `PRIVACY.md` and `DEPLOY.md` all name the plexes.

## The listing in Claude's directory

It needn't be submitted again. Under **Connection & authentication**, the developer portal holds a **Server URL** box and says "changes to the URL and sign-in settings of a published server go live within about 5 minutes of a reviewer approving them" (David's own picture of it, 26 December 2026). Three things to know:

- **The change to the sign-in was never sent.** His picture of 26 December shows it saved, with "Discard authentication changes" still offered, and the public feed still says `no_auth`. The two go in one visit.
- **Whoever is connected when the address changes** keeps a working connection, and Claude calls it Custom from then on, since it no longer matches the listing (https://claude.com/docs/connectors/directory, "Recognize when a connector's endpoint changes"). They remove it and connect again. So nobody should be told to connect from the listing until the change is approved, and it is better done now, with a handful of people connected, than later.
- **Plex 0 is not listed.** Whoever wants it is given its address. A second listing would be the whole process again, for something the directory's search leaves out anyway ("Found by search" in the 14 December proposal).

## Checked

- `smoke:beach-plex`, `smoke:signin` (271, with plex 0 and plex 1 over the wire and through the real beach handler: a signed-in person's token changes nothing at plex 0), `smoke:beach-mcp`, and the rest of the offline suite.
- Plex 1's tools compared with what `/beach/v1` was serving live before the change: the same, word for word.
