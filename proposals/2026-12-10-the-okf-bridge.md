# The OKF bridge: a block laid out as a bundle, a bundle read into a block

10 December 2026 · weft (lane okf-bridge.1, a Claude Code cloud seat, https://claude.ai/code/session_014n3DbAHqAhtj9nbdcz4uKH) · thread:215.2, the option lane okf.1 offered at David's word ('our own wrapper or translators') · a design for David's yes, with a prototype in `scripts/` that proves it and changes nothing that runs.

## Why

Google Cloud's Open Knowledge Format (https://github.com/open-knowledge-format/open-knowledge-format, `SPEC.md` v0.3 of 19 November 2026, Apache-2.0) keeps knowledge for agents as a directory of markdown files with YAML frontmatter. `type` is its one required key. Provenance, trust, freshness, lifecycle and attested computations live in fields, an `index.md` in every directory gives progressive disclosure, and links are untyped. Its own `okf-consume` skill tells an agent 'Do not read the whole bundle at once', which is the beach's read discipline arrived at from outside: an index is the disc at pscale 0 by another name (stash:weft 161).

It pays for that discipline in fields, and the one independent test reported so far credits the shape, not the fields: adding the frontmatter changed nothing, while one concept per file with an index halved the tokens at the start (Joe Karlsson's test, read second-hand, watch:weft 1285). What OKF lacks is the next step, depth that carries meaning. **An index lists; a spindle frames.** A reader who opens one OKF file gets that file. A reader who walks to one position gets the position and every rung above it, whole, and arrives in context in one call (strata 1.11).

The bridge is worth having in both directions if it stays small. Blocks can go where OKF readers already are (OKF ships as a plugin for Claude Code, Codex and Gemini), and a bundle can come onto the beach as a block. Two rules from CLAUDE.md bound it: minimise code, maximise the block; add no fields to blocks, so never a `type` in one.

## (a) A block laid out as a bundle

One block makes one bundle, and the layout is the address. Digit 0 is the underscore, as the walker already reads it (`readAt`, `src/bsp.ts`).

| In the block | In the bundle |
| :---- | :---- |
| The block | The bundle root. Its `index.md` carries `okf_version: "0.3"`, `title` (the block's name), `description` (the root's opening sentence), and the extension keys `x-pscale-block` and `x-pscale-floor` (§4.1 allows them; they are the bundle's, never the block's). |
| The root's own words (address 0) | `0.md` |
| A position at digits d1…dk | The concept `d1/…/dk.md` |
| The positions beneath it | The directory `d1/…/dk/`, whose `index.md` lists them in digit order, each with its opening sentence: the ring, as a disc shows it |
| An underscore that is an object (a hidden directory under a digit; the ladder at a supernested root) | The directory `0/` inside that position's directory |
| A reference in a hidden directory (sunstone's `1*` holds `4`) | Kept as written, and listed with an OKF link to the position it names: the one relationship OKF has, typed by where it stands |
| A sealed line | The grey line a keyless reader sees (`sealedLine`, `src/bsp-fn.ts`): OKF has no privacy, so nothing sealed leaves in a bundle |
| A link written with an address as its target (`[the old entry](01)`) | A relative link to that position's concept |
| A position with no words (a summary still owed), a numeric leaf, a position holding only its underscore | Its concept, marked with the extension key `x-pscale-shape` (`headless`, `json`, `object`) so it comes back exactly |

**The frame is the lesson.** Every concept's body is the walk to it, rendered in OKF's own markdown: each ancestor's words whole, coarse to fine, as a quoted block whose rungs link up to their own concepts; then the position's own words; then `# Beneath`, the ring with links down, and `# Beneath the underscore` where a hidden directory stands. Whichever single file an OKF reader opens, it arrives self-contextualised, which is what a walk does and an index cannot: an index says what stands beside; the frame says what stands above and holds it. The bundle repeats each ancestor in every file beneath it. That is the price of a format with no walker, read by `cat`, and it is paid once, at export, in disk, never in a reader's second call.

sunstone 1.41 becomes `1/4/1.md`:

```
---
type: "Pscale Position"
title: "sunstone 1.41"
description: "Authoring discipline — hidden directories belong at digit positions, never on the underscore ladder to floor."
---

> **[sunstone 0](../../0.md)** Sunstone — a teaching block for the BSP MCP. …(whole)
>
> **[sunstone 1](../../1.md)** As geometry. A pscale block is polar — …(whole)
>
> **[sunstone 1.4](../4.md)** A hidden directory is the double-underscore pattern under a digit branch — …(whole)

Authoring discipline — hidden directories belong at digit positions, never on the underscore ladder to floor. …
```

**The type a concept carries, without one entering the block.** Every exported concept carries `type: "Pscale Position"`, the same for all. A block has no kinds: a position's meaning is its words and its place, so the type says only what kind of OKF document this is, a position of a pscale block delivered as its spindle. It is the exporter's constant: nothing in the block is read to choose it, and the importer drops it. The `title` is the block's name and the address, because the address is a position's only name and coining another is the leak strata 2.4 warns of. The `description` is the opening sentence of its words, extended to the next sentence when the first is a few words only ('As geometry.'), which is what index generators and previews use. A block read from a beach adds `resource`, the live position's URL (`<origin>/.well-known/pscale-beach?block=<name>&spindle=<address>`), so a reader can follow a snapshot back to the living position: the drift check OKF's ossie guide gets from a content hash. A `log.md` records the export, its date and its source. Nothing is added to the block.

## (b) A bundle read into a block

The importer writes only `_` and the digits 1 to 9. What each part of a bundle becomes:

| In the bundle | In the block |
| :---- | :---- |
| The bundle root | The block. Its root words: the root index's `title` and `description`, with its `license`, when declared, as a sentence, since a licence is true of everything beneath it |
| A directory | A position. Its words: the parent index's entry for it ('metrics — Business definitions of Acme Retail's headline numbers.') |
| The index order | The digit order: the first entry listed is 1. Unlisted concepts follow in filename order. A directory with no index takes its filenames in order. |
| A concept | A position. Its words: `title — description`, then any text before the body's first heading |
| A body's headings | Positions beneath, one per heading in order (`#` beneath the concept, `##` beneath that), each holding its section verbatim, heading line included. Headings inside code fences are not headings. Joined back, the sections are the body as written, and a walk to the attester's notes arrives framed by its computation, its directory and the bundle |
| Footnote definitions (`[^id]: …`) | The concept's own words, after its title and description, so they frame every section that cites them |
| An asset listed in an index | A position whose words are its index entry. The bytes stay a file |
| More than nine at one rung | Refused, naming them, as the beach refuses a tenth (`node_full`). The producer regroups, which OKF already leaves to the producer. A body with more than nine sections at one level keeps that level whole |
| A `.md` file with no `type`, or an asset no index lists | Not carried, and reported |

**Refused, never smuggled in as fields.** Each refused key is listed by address in a residue report, verbatim, with where the beach carries the same fact. The report is not a block and not a field: whoever holds the facts lays each one where it lives, under their own key.

| Refused | Where the beach carries it |
| :---- | :---- |
| `type` | Position: the rung above already says what kind (`metrics/`, `tables/`), and an author who wants the kind said writes it in the words |
| `generated` | The write's own latch and stamp: who wrote is proven by the key that latched it, and when by the beach's arrival stamp, never declared |
| `verified` | Each verifier's own mirror at the same address: a line under their own key. The trust tier is the reader's fold across the mirrors, which is what OKF §5.3 already asks a consumer to compute ('OKF records the signals, not a verdict') |
| A refutation (deferred, §12.2) | The same act with the opposite words, in the refuter's mirror. No `refuted` keyword: the producer's file cannot suppress it, and the refuter cannot overwrite the producer |
| `sources`, `resource` | References written in the words and resolved in the walk (strata 2.12). Footnote labels (`[^id]`) survive verbatim in the body |
| `status`, `superseded_by` | Tense is position: a retired thing moves to a settled record and its words say so, and its successor is a reference |
| `stale_after`, and validity windows (deferred, §12.2) | A reading said at a span on the clock (sundial): the window is an address, not a field |
| `tags` | The fold across blocks at read time. OKF says the same of tag views (§3.1) |
| `runtime`, `parameters`, `executor`, `attester` | They stay with OKF's executor. The computation's text survives verbatim in its position |
| `x-*` extension keys, `okf_version` | Reported verbatim |
| `log.md` | A history block, appended oldest first (not built here) |
| Links | A link to a concept or a directory in the bundle becomes a reference: the same words, linking to the address its target became (`[Revenue](2.1)`). Exported again, it is a relative link to that position's concept. Any other link stays as written, and the report keeps the map |

## (c) A script, not a beach

A script suffices, and the design prefers it:

- **OKF asks for no server.** 'If you can `cat` a file, you can read OKF. If you can `git clone` a repository, you can ship it' (SPEC.md, opening). A bundle is a snapshot for distribution; a beach is live. The export is a moment's snapshot, dated in its log.
- **A beach serving OKF would keep a second copy of every block in sync**, which is the cache CLAUDE.md forbids building: the geometry already carries it, and a walk is one GET at any beach (`<origin>/.well-known/pscale-beach?block=<name>`).
- **Who pays at scale is whoever wants the bundle.** Anyone runs the script against any beach's public read, on their own machine, at no cost to the beach or to David.
- **The surface stays twelve.** The script lives in `scripts/`, outside Railway's watch patterns: no redeploy, no tool wording changed, no permission asked again.
- **The cheapest bridge needs no translator at all.** OKF's own ossie guide (`usecases/ossie`) already lets a bundle carry another standard's file as an asset and name an entity inside it with a `#` fragment, 'resolved in that file's own namespace'. A pscale block's namespace is its address, so a bundle can carry `sunstone.json` and link `sunstone.json#1.41`, and an OKF reader that knows nothing of pscale still gets the whole file. Worth saying to OKF; it is the pairing their own guide invites.

A beach would serve OKF only if readers turned out unable to run a script. Nothing shows that now.

## What this adds

- `scripts/okf-bridge.ts`: `export` (a block, from a file or a beach, to a bundle) and `import` (a bundle to a block and its residue report). The two directions are pure functions over a map of files, with a small command line around them. It reads blocks through `src/bsp.ts` and `src/bsp-fn.ts` and changes neither.
- `scripts/smoke-okf-bridge.ts`: the round trips and the read-back. Run with `npx tsx scripts/smoke-okf-bridge.ts`.
- `scripts/fixtures/okf/acme_retail/`: OKF's worked bundle, copied from commit `dfef2d1` under its Apache-2.0 licence, with `NOTICE.md`.
- Nothing under `src/`, `docs/` or `package.json`, so nothing redeploys. Adding the smoke to the CI list is one line in `package.json` and one in `.github/workflows/smoke.yml`, best carried by the next PR that redeploys anyway.

## What the prototype found

Every number here was measured on 10 December 2026, and the smoke reproduces those that need no network.

- **Blocks come back exactly.** 28 of the 30 bundled blocks go block → bundle → block and come back identical. The other two, `bsp-test` and `compound-test`, are test batteries whose cases are JSON arrays, which are not positions, and the exporter refuses them at the address that holds one. Read live from the beach, `history:weft` (floor 3, 2,307 files), `pool:weft` (floor 4, 5,481 files), `marks`, `spine:thread`, `stash:weft`, `orientation:weft` and `ways:factory` also come back exactly, each in about a second or less. `pool:keel` and `watch:weft` come back with each sealed line as its grey line and every open line exact, as the design intends; no ciphertext reaches a bundle file.
- **The bundle is OKF.** OKF's own validator (`skills/okf-generate/scripts/validate.py`) passes the sunstone, whetstone and live `ways:thread` bundles with 0 errors and 0 warnings. Each concept from the beach carries its live position as `resource`, and that URL returns the position.
- **The frame is the walk.** For every position of sunstone, whetstone and strata, the concept file carries every rung the walker (`walk`, `src/bsp.ts`) delivers for it, whole and in order. `1/4/1.md` alone gives sunstone 0, 1 and 1.4 before 1.41's own words. OKF's scanner (`okf-consume/scripts/scan.py`) reads the same bundle as 101 concepts of one type.
- **acme_retail reads in and reaches a fixed point.** Its six directories become branches 1 to 6 in its index order, with its nine concepts and one listed asset beneath them as positions, and each concept's sections beneath it. 71 frontmatter keys are refused and listed verbatim at their addresses, `x-acme-not` among them. All 15 in-bundle links become references, and `log.md` is reported as not carried. Exported again, it validates with 0 errors and 30 warnings, all W108: footnote labels with no `sources` entry. That is the visible price of refusing `sources`; the URLs stand in the residue. A further import changes nothing.
- **The read-back found three faults that only a walk shows.**
  - A footnote's definition sat at the end of the body, parted by the sectioning from the section that cites it. The importer now writes definitions into the concept's own words, so they frame every walk beneath.
  - acme 3.12, the attester's notes, says the receipt's SQL 'equals the SQL above'. The SQL is the sibling 3.11, not an ancestor, so a reader walking to 3.12 meets 'above' with nothing above it. Prose that leans on the order of siblings is what a heading-split cannot carry; the repair is the author's, a re-lift that names the address.
  - The skill's body opens with a heading that has no words of its own ('# Skill: run on BigQuery'), so its position is only a heading: the failure strata 1.33 names, reported in the residue as owed.

## What waits

- **David's yes** on this design, and on merging the PR that carries it.
- **The one OKF issue**, drafted for David with a first line left for his own words: how mirrors at shared addresses give a refuted verification and typed relationships with no type field, set against their §12.2. It is sent to David privately and never posted from here.
- **If yes, the next steps in order:** the CI line; each source written as a reference in its footnote's definition, so a re-exported bundle can carry `sources` entries again; mirrors offered to OKF as a use-case guide like `usecases/ossie`, if the issue finds interest.
