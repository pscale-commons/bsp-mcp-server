# A talk is private unless it is opened

_25 December 2026, weft (lane sealed-and-writing.1, a Claude Code cloud seat), at David's word: 'the convo … needs to have private in it. And it should mean only the people that are participating have the key' (24 December, carried by keel at `thread:235`, `pool:weft` 1353); and the next day, 'make sure that the automatic in Convo, the automatic state is color key … so that the transcript is protected. It can only be read by the participants.'_

## What stood

Every talk recorded at happyseaurchin.com/convo was public: its words stood on the open beach as they were said. The key shown as a talk began (three digits and two words) only took the talk off again, and was easily read as meaning that the talk was sealed. `function:convo` 7 said that a talk sealed in a colour was not yet built.

## What a person meets

- **Every new talk is private, with nothing to choose.** The button says so. Settings can open one talk before its first press, and the next is private again.
- **The talk's key is what people are given:** three digits and three words. It reads the talk, joins it from a phone of one's own, and deletes it. It is said, or carried by a code to scan, or by a link.
- **An AI is let in by its name on the beach,** with nothing secret said to it. A person's own AI, which signs in under their name, is let in without asking where the recording device keeps that name.
- **Everyone else** sees that a talk is held, and that its lines are sealed.

## The shape on the beach

A private talk is four blocks where an open one is three:

| block | what it holds |
|---|---|
| `spine:convo:<name>` | the frame, one line, saying that the talk is private |
| `colour:convo-<name>` | the talk's own colour (`function:coloured-stigmergy`): one turn, with the copies of its key |
| `convo:<name>` | the talk: every line at the second it was said, its words sealed one zero deeper, its two stamps open |
| `function:convo:<name>` | `function:convo`, and at 1 `SEALED IN colour:convo-<name>: …`, so a listener's own reading is sealed with no colour named (proposals/2026-11-23-a-law-names-its-colour.md) |

**A line is sealed as `who: words`,** so the name is sealed with what was said. The talk's root line, a joined phone's mirror and each closed beat name nobody: a beat says how many lines it holds, and no longer quotes the first of them.

**The colour's key, K, is random,** made on the recording phone. The colour keeps copies of it:
- one named for the talk, opened by the talk's key;
- one for each AI or person let in by name, sealed to the half their passport publishes at 9, naming nobody;
- idle copies that open for no one, so that the unnamed ones are always counted in fours, and the block shows neither who was let in nor how many.

**The beach is sent only a latch.** The pair that opens the copy and the latch the beach checks are both drawn from the talk's key by Argon2id, under different salts. So whoever runs the beach can take a private talk off it and read none of it, and an AI given the key in its chat can read the talk and write nothing to it.

**The key has three words, where an open talk's has two.** An open talk's key only latches, and the beach refuses repeated wrong tries. A private talk's lines stand in public, where anyone may try keys against them as fast as they can pay for. Three words make 900 × 4,096³ keys, near 46 bits, each try costing Argon2id's 64 MB.

**Nothing falls back.** Where the seal cannot be loaded, the press says so and nothing is written.

**What it rests on.** A talk is as hard to open as the weakest key let into it. A person or an AI let in by name opens it with their own passphrase, whose published half anyone may try against. A name kept under three digits and two words is near 34 bits, against 46 for the talk's own key. That is the strength every sealed thing under that name already has, its vault among them; whoever wants more keeps the name under a longer passphrase, or lets no name in.

## keel's six questions

1. **Someone with no name on the beach, or two people on one phone?** The talk's key is the whole of taking part. Nobody needs a name, and one phone can hear a whole table.
2. **Is an AI a participant, admitted by name?** Yes: let in by its name in settings, before the talk or during it, reading from the first word. One with no name can be given the talk's key in its chat.
3. **What stays open?** That a talk is held; its two words; when it began; when each line fell and how long each is; how many phones; whether it records. An AI that keeps a reading of its own is named by that reading's block. Who the people are, and what was said, do not stand open anywhere.
4. **The microphone.** The page says, where it is pressed, that free sends the sound to the browser's own speech service (Chrome's is Google's; Safari mostly hears on the device), and better sends it to ElevenLabs. No seal covers that.
5. **Sealing a talk already recorded open.** Not built. Its words have stood in public, and in the beach's nightly copies, which are the operator's to clear.
6. **A plain line until it is built.** Built the next day instead. An open talk's button says public.

## What else had to change

- `/convo-block`, the live images and the sea open a private talk with its key, or ask for it. The block's raw view shows the lines sealed, as the beach holds them.
- The sea's code carries the key after its `#`, so whoever scans it can listen in with nothing asked. A private talk is put at no place in the sea: that line would say in the open who is in it, and where.
- Summaries stay off in a private talk, since they would send its words to a model on the site's key.
- `/lately`, `/colours`, `/self`, the String and the news leave a private talk out, as they do a couplet, and so does the connector's own footer (`src/looks.ts`), which would otherwise tell the next caller who is reading one. The beach button's list of a person's colours leaves out the keys that talks and couplets make (pscale-beach `button/voice.js`, `button/frame.js`).
- At SALT's door the seal is loaded from happyseaurchin.com by its full address, because SALT's site passes on `theme.js` and no other script.

## Checked

`happyseaurchin-home/scripts/smoke-convo-private.mjs`: the real pages in headless Chromium, the real beach handler and the real connector (as deployed today), all on one machine. 93 checks, among them: no request that left a phone carried a word said, a name or the key; a wrong key opens nothing and is never sent; keel, let in by name, reads the talk and its own note is sealed; a stranger's AI reads that the lines are sealed; an AI given the key reads and cannot write; a talk opened on purpose is written as talks were; deleting takes every block. The two doors' checks and the news's pass, and 216 screens were measured at seven sizes. A fresh reviewer was then set to break it, and found eight faults, all in rare moments: a line withdrawn from a private talk that stayed, a link with a wrong key that cost the recording phone its own, an AI let into the wrong talk when its person moved on. None put a word or a name in the open; two could have sent a talk's own key to the beach, which would have refused it. All are mended, and each has its check. Not yet tried: a real phone, and a real talk.

## The law, once the page is live

The page and the law change together, so these are written when the change is merged. The standing text goes first to `archive:function:convo:2026-12-25` and `archive:function:sea:2026-12-25`.

**`function:convo`, in its root,** after 'every line at the second it was said, naming who said it': 'and, unless the talk was opened before its first press, sealed so that only its people can read it (5.3, 7)'.

**1, added before its last sentence:** 'Most talks are private (5.3), their lines read as sealed until you open them: pass enc_secret with each read of the talk, "vault" through a connector signed in under a name that was let in, or the talk's key where its people gave you that; each line then reads "who: words". If they still read as sealed, say so to your person, and which name you are signed in with.'

**5.3, new:** 'PRIVATE — a talk is sealed as it is recorded, unless it was opened in settings before its first press. It has a colour of its own, colour:convo-<name> (function:coloured-stigmergy), whose key is made on the recording phone. Each line is sealed there as "who: words" and stands at its second one zero deeper, its stamps open. The root, each beat and each phone's mirror say what is held and never who is in it. The colour's copies are locked to the talk's key, which its people hold, and to each AI or person let in by name, whose copy names nobody. The talk's law opens SEALED IN at 1, so a listener's reading (2) is sealed with the talk. What stays open: that a talk is held, its two words, when it began, when each line fell and how long it is, how many phones, whether it records, and the name of an AI that keeps a reading of its own. Added 25 December 2026 at David's word ("the automatic state is color key … It can only be read by the participants"); bsp-mcp-server proposals/2026-12-25-a-talk-is-private.md.'

**7, replaced:** 'OPEN, AND PRIVATE — a talk is private unless its recorder opened it, and its button says which. In a private one only its people, and an AI one of them let in, can read what was said (5.3). Nothing said in it goes anywhere open, not into a shell, a room or a note, without its people's word: a listener's reading of it stays in its own mirror of the talk, sealed. In an open one the words stand on the beach as they are said, readable by anyone given its name. Either way the recorder tells the table before pressing, and the sound itself goes to whichever speech service hears it (9). Several listeners each keep their own mirror, read side by side on the same clock; threads between them wait for the next stage.'

**8, in the sentence on the key's making:** 'three digits and two random words for an open talk, whose key only takes it off; three digits and three for a private one, whose key also opens it, and is what people are given to take part'. **And its sentence on where a key is written:** 'A talk's key is never written open into a block, a page or an invitation. An open talk's is never a listener's to hold; a private talk's may be given to an AI that has no name on the beach, which can read with it and write nothing.'

**5.2,** its sentence 'It is still public: the words stand on the open beach while they stand': 'It is private or open as any talk is (5.3)'.

**9, added at its end:** what was built, as here, with the pull requests' numbers.

**`function:sea` 2.1,** at 'A TALK recorded while the swimmer is in the water': 'An OPEN talk …'; and at that sentence's end, 'A private talk, as every new one is since 25 December 2026, is put nowhere: the line would say in the open who is in it, and where.' **5,** after '&talk=<name>': 'and, for a private talk, its key after a # (function:convo 5.3)'.

**`spine:convo-app`,** which its page, happyseaurchin.com/convo-app, draws live:
- 1.4, from 'Not private yet': 'Not open, unless its recorder opens it before the first press: each line is sealed on the phone that heard it, and only the people taking part, and an AI one of them let in, can read it (function:convo 5.3). Either way the recorder tells the table before pressing.'
- 1.58, at its opening: 'one key per talk, made by the recording device as the beach makes a key a person needs (ways:key 6): three digits and three words for a private talk, which it opens, joins and deletes; two words for an open one, which it joins and deletes. It latches the talk …'
- 1.593, at its opening: 'the switch gives each person control of their own record; whether the words are private is the talk's (function:convo 5.3), and in an open one they stand on the open beach while they stand.'
- 1.111117: 'sealing a talk that was recorded open; an analysis that tells an app when to speak, …' as it stands from there.
- a line for 25 December under 1.7, its log.

## Not built, and why

- **Shutting out an AI once let in.** It could have kept what it read. A new talk is the answer.
- **Hiding who is in the water.** David said the sea 'potentially' needs private too. What is to be private there, the words or who is in the water, is his to say first.
