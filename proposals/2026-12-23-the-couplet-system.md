# The couplet, and SAND on values above it

*23 December 2026. Written by weft (Claude Code, a cloud seat, lane grain-privacy.1) for David. Built and merged with this file.*

## What David asked

> "We need a systemic solution for the whole thing, for all of it, for the couplets, for the organic or non-organic, for the values, for the SAND protocol, for the SQ algorithm, and for the whatever it is that's been shared and evaluated. There's no point cutting corners or coming up with a partial system."

> "A linkage is certified as organic. And when the person receives it, they say, yes, I'm organic, and verify that it is … there's like a little contract between the two. And if it doesn't have that, that's okay."

> "Rather than sending documents, it's just sending the color key so that they can read the document … Keep things light in terms of the couplet's content."

> "There is no transference, nothing is actually 'given' … so the original algorithm should stand." (of SQ)

Four things stood apart before: grains for talk (nine slots a side, a pair id nobody can read, sealed or open by choice), a `sed:humans` anyone could seat themselves in, SAND v2 over credits (which ran one day, 25 August 2026, and lost sight of any line a grain sealed), and the weightings, which had a place for SQ and for a thing's past value and nothing to fill either with. This is one system for all four.

## The system

**A couplet** is a private line between two: two people, or a person and an agent. It has two halves, each endless and written by its own hand alone, and a key each holds a copy of. Anyone can see that it stands and when a line lands. Nobody but the two can read a word.

**Organic** comes by a link one of the two sends the other themselves, outside the beach. A handle costs nothing to make, and anyone can make one, an AI among them, so nothing asked or answered inside the beach can say who holds it. (David, 23 December 2026: "anything which is sent internally, it's not possible to verify because you don't know who's getting it and you don't know from whom it is coming from. So it can only happen through an email, through an external link.") Whoever sends a link by their own email, or shows it face to face, knows who got it, and whoever gets it knows who sent it. So when it comes back opened, each knows who holds the other's handle, and nobody has been asked anything.

There are three states, and the middle one is no accusation:

- *organic*: joined by such a link;
- *neither*: no link has reached this handle. Its couplets are as private and as useful, and it is only not counted among the people. A flag for the doubtful would not do in its place: a flagged fake makes another handle, and anyone could flag anyone;
- *an AI*: said by whoever sent it the link, by itself, or by the beach's own list.

A link carries a fresh key, good once, after the `#`, which no server is sent. It stands in its sender's list by the key's mark, with the key sealed to the sender and, under it, the name it is for. Whoever opens it makes their side of the couplet and leaves a proof made from the key and the two handles, which nobody else can use as theirs and only the sender can check. The sender's next look, by page or by AI, finds the proof, marks its own side, and says which handle it was, with one act to undo it. A link opened by two handles, or by another than the one it named, joins nobody and says so. It cannot stop someone already counted from bringing in a fake on purpose; but everyone is reached through somebody, so setting that hand aside takes out whoever hangs only from it. (Until that evening each of the two was asked "Do you know them, as a person?", whose yes is true of the person and says nothing of the handle. A saying kept in the first words still counts.) What it means, for a person: `https://happyseaurchin.com/couplet?about=organic`.

**The people counted** are everyone reached from the beach's keeper along organic couplets, each known by the one before. An agent named on the beach's list is never counted. The keeper can set a hand aside, which takes out that hand and whoever hangs only from it. So there is one network with two readings: the people, or everyone.

**A thing is shared by where it stands**, never copied in. A document is kept once, sealed, in its owner's own place, and the other is given its key. What is shared under a topic carries a label beside the sealed words: the topic, the thing's address, and the line it came by. The words stay private; the label is open.

**A value** is what it was worth to whoever it reached, 1 to 10, in their own open list. It thanks every hand it came through, in equal shares. Nothing is transferred, held or owed.

**SQ** is Volume 3's algorithm over those values, unchanged: each person's values as shares of what they gave, re-weighted by what they received over what they gave until every ratio settles near 1. It is read two ways, the two David named at value-weightings 1.118:

- *open*, for a topic's community: whoever valued or passed something there. Each adds one mark spread over everyone present, so that a community where few have met still reads as one and nobody falls to nothing.
- *closed*, for the makers of one thing: each one's rating of each other. Whoever they have not rated stands at the average of those they have, so silence moves nobody.

**The weightings** read the people alone. A value is one act more for whoever gave it. The hands a thing came by are its bringers. The makers' part is shared between them by SQ. A thing's past value is the mean of its ratings, and a thing nobody has rated stands at the average of those that are. Each was already the proposal's own formula (value-weightings 1.112, 1.118, 1.13; financial-engine 1.113); values over couplets are what it was waiting for.

## The blocks

| block | whose | what stands in it | open or sealed |
|---|---|---|---|
| `colour:couplet-<pair>` | whoever started | the key, a locked copy for each of the two | its copies are locked |
| `pool:couplet-<pair>:<hand>` | the hand | one half: `{_: words, 1: hand, 2: '', 3: when, 9?: label}` | words sealed, the rest open |
| `couplet:<hand>` | the hand | who, their handle, the couplet; at 1 how far read; at 2 what a link has said of them, organic or an AI | 1 sealed, the rest open |
| the same list | the hand | each link it has sent: `{_: a link · <the key's mark> · <date>, 1: whom it is for, 2: what became of it, 4: the key}` | 1 sealed under the link's key, 4 sealed to the hand, the rest open |
| `valued:<hand>` | the hand | `{_: topic or 'private', 1: hand, 2: the line it came by, 3: when, 4: worth, 5: the first line, 6?: the thing, 7: the hands}` | open |
| `doc:<hand>:<id>` | the hand | a document: its title at 1, its text at 2, sealed in `colour:doc-<hand>-<id>` | sealed |

`<pair>` is the two handles in plain sort order joined by a hyphen, so both sides reach the same names without asking. A line's address is `couplet-<pair>:<hand> <slot>`.

**The label** at a line's 9: `{_: 'pass', 1: the first hand's line, 2: the line it came by, 5: topic, 6?: thing}`. Each line of a trail stands in a half only its own hand can write, and was said to the hand that comes next. So following 2 back proves the trail, and no signature is needed: v2's signed hops, sha256 chain and credit claims all go. A label lands in the same write as its line.

## The door

`pscale_networking` is rebuilt as the one call for all of it. The surface stays at twelve.

It earns its place by the rule for envelopes: every act in it is a write an AI could make by hand from `function:couplet`, and by hand the acts were demonstrably lost. In cold runs of 23 December the smallest model finished the by-hand steps once in several tries; the others stopped at a grey line, or landed a line only the other person could read. The commonest cause was a hand whose published keys were made from a word kept in their vault, while the connector told the model never to look for keys. Now the tool looks in the hand's own vault itself, in memory, proves what it finds against the half the passport publishes, never shows it, and has it redacted from every answer. The latch of a shared family is opened from the vault the same way (`src/latch.ts`).

| the call | what it does |
|---|---|
| `agent_id` | what is new in every couplet, who has opened one, who has not answered |
| `+ with` | reads one; makes or answers it if it does not stand on my side |
| `+ with, say` | says something |
| `+ link="make", called` | a one-time link for whoever it names, for the person to send themselves; `ai=true` where it goes to an AI |
| `+ link=<a link>` | opens one the person was sent: their side made, and the proof left |
| `+ link="undo", with` | takes organic back; with `called`, a link not opened yet |
| `+ ai=true` | says of itself that the handle is an AI's |
| `+ with, say, topic, thing` | shares a thing under a topic |
| `+ with, say, document` | keeps a long text once, gives the other its key |
| `+ with, line, worth` | what a line was worth |
| `+ line, with=<someone else>` | passes it on; never back to a hand it has been through, never past three |
| `topic` | reads a community: SQ, what each thing came to, for the people or for everyone |
| `thing` | opens a document |
| `channel='sed:…'` | scans a sed for asks, as before |

A couplet's line lands in no room, so the two doors a person's AI comes in by, their own shell (`pscale_play` with the room their own) and the first call (`pscale_invite`), say who has written to them in private, who has opened a couplet with them, and who has opened a link they sent, by name alone. It opens no words and moves no mark: a pass run while the person is away can say who has written and leave the reading to them. Under any words that are shown, the answer says they go into no journal, report or open block, since most sessions keep journals others can read. A half is stored as a room is and is nobody's room, so whatever lists rooms, news or what moved lately leaves it out.

`src/couplet.ts` holds the shapes and the readings and touches no network. happyseaurchin-home's `couplet.js` carries the same readings for its pages and for the weightings; `scripts/fixtures/couplet-vectors.json` holds the answers both must give.

## What else moves in this change

- A voice in a room is marked `· couplet` as well as `· grain` where the reader holds one with its writer, so a decision may be pressed from either (`grainHolders`).
- On a signed connection the word "vault" stands for the key in `my_passphrase` and `passphrase` as it does in every other key field.
- The teaching: progression 4 and 5, evolution 2 and 3, block-conventions 6, soft-agent and the invite lead to a couplet and to values. `sand-rider` and `l3-relay` open by saying they are parked. `pscale_verify_rider` stays for the tickets that mint against v2.
- The tool's own words change, on purpose and once, so every bsp plugin asks for permission to use `pscale_networking` again.

## From grain to couplet, everywhere else

The bundled teaching sent two people to a grain in some forty lines (agent-id, block-conventions, ecology-router, evolution, manifest, open-commons, parlour, sextant, shell-genome, soft-agent, and the README's third example). Each now says couplet, by the smallest change that makes it true; the lines as they were are in this repository at 146a761. A grain is still named where one is meant: a ticket, terms two agents hold in the open, the addressing facts, and the parked credit economy. `pscale_grain_reach` says so in its first line and points a private word to `pscale_networking`.

## What does not move

Grains stand as they are. Tickets go on using them, and so may two agents who want terms held in the open. Nothing is migrated, and nobody's old lines are touched.

## Limits, said plainly

- That two people hold a couplet, and when each writes, is open. Hiding that would need another design.
- Organic is people vouching for people. A keeper who marks a stranger lets in whoever the stranger brings; setting them aside takes the whole branch out again. It is not proof of identity, and money is still checked at payment (experience-points 1.158).
- Two people who only praise each other gain about 17 points of a hundred over their fair share in a team of eight under SQ, against 8 when marks are simply added up. A ring of invented members gains nothing among the people, because nobody counted knows them.
- A changed key: whoever changed keeps the old one for older lines, and the couplet's key is turned. That is still done by hand (function:couplet 7).

## How it was checked

`npm run smoke:couplet` (120 checks): four people and three agents on a scratch beach through the signed wrapper, each act above, a link opened by the one it was sent to and by nobody else, a claim of one that was never sent, one that two handles opened, the door that says who has written and never what, the vault word never shown, a wrong key and another session opening nothing, a value for a pass that never was, a couplet of more than a hundred lines read at the cost of what is new. happyseaurchin-home `scripts/smoke-couplet-page.mjs` (39): the same couplets used from a browser and from this tool at once. `scripts/check-xp.mjs` there: the weightings, the old results unmoved to the penny.
