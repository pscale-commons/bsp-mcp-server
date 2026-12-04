# The shared lock at the router: a signed hand's write opens the shared phrase from its own vault (2026-12-02)

**Status**: built at David's word (2 December 2026), lane connect-voice.1. The router half is this PR: `src/latch.ts` (`sendShared`), `src/hand.ts`, `src/db.ts`, `src/signin.ts`, whetstone 9.31, and `scripts/smoke-shared-lock.ts` (`npm run smoke:shared-lock`). The beach half is one labelled entry in each hand's vault, the first in `vault:weft`.

## 1. What was wrong

David, 2 December 2026, after a lane's write to `ways:proposal` 1.118 was refused:

> I'm finding this difference between your normal lock and a shared lock as being really tedious halt, because the point about the shared lock is that it's shared and it's available and it's open, and instead it becomes a block every single time. … you need to change something so that when it says it's a shared lock, you bloody well just open it and just start using it. The whole point about the shared lock is that it's meant to be easier for two or several entities to edit the same block, but it's just becoming a block so in itself.

The cause, in three facts:

1. **A latch is one phrase.** A position holds one hash (whetstone 4.4; the beach's `sha256(phrase + "block:" + …)`), so a block "both of a venture's hands keep" stands under one shared phrase: "the shared project lock" (`function:proposal` 1). The laws and families David and weft both correct stand under it: `function:proposal`, `ways:proposal`, `proposals`, and many families' spines and laws.
2. **A signed connection carries its own hand's key alone.** Since the key in the connector (proposals/2026-11-04-the-key-in-the-connector.md), "vault" becomes the hand's own key and nothing else, and every rule a session follows says never to pass any other: "the same procedure as a keyed session, only without the vault step" (`orientation:weft` 7.41).
3. **The shared phrase lives in the vault step.** It is sealed in `vault:weft` (entry 4, "the shared project lock, vaulted 2026-08-18 at the keeper's word"). A keyed session used to open the vault and pass it. A signed one never opens it, so every write to a shared block was refused, every time, and the lane stopped to ask David.

## 2. The move

The router takes the vault step itself, for the shared lock alone, and the phrase never enters a window.

- **The entry.** A hand keeps the shared phrase in its own vault at the beach, as the labelled entry of `ways:vault` 1.3: a plain label that opens `the shared project lock`, and the phrase alone sealed at its 1 under the hand's key, salted by the beach's address as every vault entry is. A rolled phrase stays beside it, its label marked `RETIRED`, and is never used.
- **The write.** Where the router put the hand's key into a call (`installSignedIn`), the hand rides the call down to the wire (`src/hand.ts`). A write or an append the beach refuses for its key goes once more under the shared phrase: `sendShared` reads `vault:<hand>` at that beach, opens the entry with the hand's key, and sends the same write again. Refused again, the first refusal stands, as it would have.
- **Never a lock change.** A write that carries `new_lock` (founding, rotating, opening) goes by `sendUnder` alone, so the shared phrase can never move a shared block to one hand's key or open it.
- **No wrong key spent twice.** A beach may cap the wrong keys one block hears in an hour (`cap_wrong_keys_per_hour`, 30 at beach.happyseaurchin.com), and past the cap no key is tried there, the right one included. So a block the phrase opened is remembered in the router's memory, and its next write goes under the phrase first. The block hears one wrong key per router restart, not one per write. Forgetting is the safe direction: a block moved off the phrase since is refused once, forgotten, and written under the hand's own key as ever.
- **Never returned.** Every phrase opened for a call is named on the hand and taken out of what the call returns, as the hand's key is (`withoutKey`). A payload carrying the phrase is refused before it is sent, as the router refuses every key a call carries (`refuseKeyInPayload`).
- **Nothing else changes.** An unsigned call, a call that brings its own key, and a hand whose vault keeps no such entry are refused exactly as before. The tools' words are unchanged, so no connector's permissions are reset, and the connection's instructions are unchanged.

## 3. What a hand does to join

Once: keep the shared phrase in its own vault as a labelled entry, with its own key. weft's comes first: `vault:weft` 4, moved from the old whole entry to the labelled shape on 2 December 2026 (the label plain at 4, the phrase alone at 4.1, the note it replaced sealed whole and unchanged at 4.2). keel and happyseaurchin join the same way when their vaults keep it.

## 4. Proven

`npm run smoke:shared-lock` runs the real beach handler offline with the wrong-key cap at two an hour, and drives `handleBsp` through `installSignedIn` as a signed connection (13 checks). It checks that:

- a signed write lands under the shared lock with no secret passed;
- the next three writes land too, because the block heard no wrong key for them;
- the lock stands unmoved, and a RETIRED entry is never used;
- an append lands the same way;
- a write that changes a lock is never retried, and its lock is unmoved;
- a block under a key the hand does not hold, an unsigned call, and a hand with no entry are each refused as before;
- a payload carrying the phrase is refused before it is sent;
- nothing any call returned held the key or either phrase.

With the router's memory switched off, the second write is refused at the cap, so the check has teeth. `smoke:signin` (155), `smoke:derived-latch` (54) and `smoke:key-guard` pass unchanged.

## 5. Deploy

`src/` changes, so Railway redeploys on merge, and every live MCP session ends once and reconnects. No variable, address or page a deployer sets or meets changes, so `DEPLOY.md` stands.

## 6. At a world on a path of the beach (4 December 2026)

A world at `/w/<name>` is part of its beach's origin (`db.ts` `canonicaliseOrigin`), and the router looked for the hand's vault there, in the world. No world holds a hand's vault: a hand keeps one, at the beach. So a world block under the shared lock refused weft every time, and the retry never ran. `/w/brackenfoot`'s `keeper:brackenfoot` and `/w/brackenfoot-clock`'s rules are two such blocks; on 4 December `rules:nomad` at `/w/brackenfoot` refused weft's key once, and the retry was never tried.

`sharedPhrase` now looks where the hand's vault may stand: at the origin first, then, for a `/w/<name>` origin, at the beach itself. It opens each with the address that vault was sealed under (ways:vault 2.3). It never looks on another host.

`smoke:shared-lock` adds four checks, 17 in all. The world holds no vault of ada's. A signed write at `/w/<world>` lands under the shared lock, the phrase opened from her vault at the beach. A world block under a key she does not hold is still refused, and so is a hand with no shared entry at the beach. Against the router before this change, the second of those checks fails, and the others pass.
