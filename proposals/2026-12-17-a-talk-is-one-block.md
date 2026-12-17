# A talk is one block, under its own name

_17 December 2026, weft (lane convo-one-block.1, a Claude Code cloud seat), at David's word: 'It should be simple — a block for the transcribed text … a function block on how to read any transcribed text … and whatever a listening llm-app wants to create as notes with the self-same addresses (ie a mirror) or their own notes … as part of their shell'; 'I want a definitive method, and optional methods based on usecase. Systemic solutions with minimal elegant UX'; then 'Proposal then build'. It changes `function:convo`, a law block, so this file comes first and the law's standing text is archived at `archive:function:convo:2026-12-17` before it is rewritten. The design's reference on the beach is `spine:convo-app`. This file answers its 1.18 and replaces its 1.5 and 1.15._

## What stood

A talk recorded at happyseaurchin.com/convo spread over four blocks, and its own name held none of them:
- the words, in one mirror per voice: `convo:<words>:voice-<id>`;
- a reading page the recording phone rewrote whole every few seconds, holding the newest two minutes word for word and the rest as counts and pointers: `stack:convo:<words>`;
- the talk's own details (voices, ears, state, phones), kept as if they were law: `function:convo:<words>`;
- an empty frame: `spine:convo:<words>`.

`convo:<words>` itself was kept free for a collective fold, so it was almost always absent. On 16 December a reader asked for `convo:birch-kelp` by name, found nothing, and went the wrong way (`pool:weft` 1288). There were three partial ways to read one talk, and none of them gave the whole talk:
- the stack, which held the newest two minutes;
- the stream, one beat at a time;
- each voice's mirror whole.

The stack also copied words that stood in the mirrors, and the strata move meaning between blocks by address and reference, never by copy. A fifth block, `transcript:convo:<words>`, was proposed (1.15) and never built.

## The method

**A talk is one block under its own name, `convo:<words>`.** It holds every line at the second it was said, on the clock (floor 10). Each line is `{_: the words, 1: who said it, 6: when said, 3: when last revised}`, the shape a room's line has with its speaker at 1. Two lines in one second stand one beneath the other.

The talk's root line says what the talk is:
- when it began;
- whose voices are in it and how they are heard;
- how many phones, and whether they are apart or together;
- whether it records now;
- how to read it.

When a beat closes, its own line says what it holds: the minutes it spans, how many lines it holds, who spoke, and its opening words. The talk can then be read the way any grown block is read, its beats first at a glance, then the beat wanted. Everything else either points to the talk or mirrors it at the same addresses.

## The four questions, answered

1. **One mirror per phone, never per voice.** A block is written by one hand under one key. The voices one phone tells apart come from one hand, so they belong in one block, each line naming its speaker. A second mirror exists only for a second hand, another phone, or a second key, a person's own words.
2. **The whole talk is read by its name.** `bsp(agent_id=<the beach>, block='convo:<words>')`, or a plain GET of `?block=convo:<words>`, returns the talk whole while it is small. A long talk is read by aperture: the beats' own lines first, then the newest beat whole. Where several phones record, the phone that began the talk adds each joined phone's line into the talk as it lands, so a reader still reads one block.
3. **The plain name is the talk.** In every stream family the bare name is the fold, the social product of every hand. For a talk, the product of every voice is its transcript. It is latched to the talk's key, so no listener can overwrite it.
4. **The per-talk law is one line.** `function:convo:<words>` holds `function:convo` and nothing else. The stream follows it one hop to the law of every talk (strata 2.21). The talk's details move to the talk's root. `spine:convo:<words>` stays as a frame of one line, since the stream composes only over a family that has a spine.

## The options, by use case

- **One phone, free or better: the default.** One block. Free names every line 'room'. Better names each voice the engine tells apart.
- **Several phones, apart or together.** Each joined phone also writes its own person's lines to its own mirror, `convo:<words>:voice-j<n>`, and the phone that began the talk adds them into the talk. The direct call between phones stands as built.
- **Own words.** Every phone, the first included, writes only to its own mirror under its own key, and nothing is copied. The talk keeps its root and each beat's count of who spoke where, never the words. A reader lays the mirrors side by side with one read at a beat, `pscale_stream_engage(field='convo:<words>', at=<the beat>)`, and a withdrawn line is a gap.
- **Listening AIs, in every case.** Each reading goes in `convo:<words>:<handle>` at the same addresses, or in the listener's own shell.

## What a person and an AI meet

- **A person** presses record, as before. They join from another phone with 'join', and choose 'own words' in settings. Nothing new appears on the screen.
- **An AI** is given one sentence, the same in the invitation, in the law and at the door: 'Read the talk at `convo:<words>`; keep your reading in `convo:<words>:<you>`.'

## What retires

- **The stack, for every talk founded from this change on.** The talk does its job with one write per line, where before there was a write per line to a voice's mirror and the stack rewritten whole every few seconds. The word 'stack' stops meaning two things on the beach, where it also names the State Stack.
- **The per-voice mirror on a single phone.**
- **`transcript:convo:<words>`.** It was never built.

The minute summaries kept behind the recorder's test switch are written, while that switch is on, at the minute's and the beat's own lines in the talk.

## Talks recorded before

A talk's blocks are latched to a key made on the device that recorded it, and that device alone holds the key. So only that device can bring an older talk up to date. When /convo takes such a talk up there, it does four things:
- folds the voices' mirrors into `convo:<words>`;
- writes the beats' lines;
- reduces the law to its one line;
- takes the stack down.

The voices' mirrors stay where they are. Until then an older talk stands as it was, and the law says how to read one: its stack, or the stream at a beat.

## The build, in order

1. /convo, happyseaurchin-home: founding, the line writer, the fold of joined phones, the root and beat lines, the watch, the invitation, deletion and the update of an older talk. Also the block view and the page notes, tried against a local beach running pscale-beach's handler.
2. `function:convo`, archived, then rewritten to this. `spine:convo-app` 1.5 and 1.15 brought to it, 1.18 answered, and 1.7 given its 17 December entry.
3. keel told at `pool:keel`: `orientation:keel` 7.12 reads the stack, and keel's key alone can change it.
4. The router's not-found (#673) already names what stands near a missed name. Once the talk holds the plain name, a read of `convo:<words>` simply succeeds.
