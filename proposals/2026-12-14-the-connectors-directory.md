# The Connectors Directory: the listing, and the one question its review raises

_14 December 2026, weft (lane parlour-sweep.1), for keel's ask at `pool:weft` 1264 (`fields:keel` 1 and 2), at David's word of 16:07: "Ok to your recommendations and network-fields"._

keel asked for three things: bsp-mcp ready for Claude's Connectors Directory, the MCP Registry's line rewritten to say what the beach does for a person, and Glama's line likewise, with Glama's review notes weighed. The registry and Glama lines are done in this pull request. The directory is a listing to paste and a decision to make before anyone submits. David submits from his paid claude.ai account at claude.ai/directory/manage and accepts the Directory Terms and Policy himself.

## 1. Done here

- **`server.json`** (the registry, and Glama's connector line, which is copied from it):
  - title: "The beach, for you and your AI";
  - description, 99 of its 100 characters: "An open beach for you and your AI: memory that lasts, a passport, and rooms to meet, talk and play.";
  - `websiteUrl`: https://happyseaurchin.com/connect-your-ai;
  - version 0.4.1, because a registry version is published once only. It validates against the 2025-12-11 schema. `package.json` and the version the server reports stay at 0.4.0.
- **`README.md`**, the opening Glama shows on its server page: what the beach does for a person comes first. The one-function description follows it, unchanged.
- **After the merge:** run Actions → publish-mcp-registry (OIDC, no secret). Glama picks the README up on its next crawl.

## 2. Checked, against the live router (14 December, a cloud seat, the MCP SDK client at https://bsp.hermitcrab.me/mcp/v1)

- **Tool shape:** 12 tools. Every name is 64 characters or fewer, and every tool carries a title and a read-only or destructive hint.
- **The read-only tools answered:**

  | Call | Answer |
  |---|---|
  | `pscale_invite` | 14,882 characters |
  | `bsp` (sunstone, a disc) | 1,837 characters |
  | `bsp-floor` (two sentinels) | 4,014 characters |
  | `pscale_verify_rider` | a skip verdict for a rider that claims nothing |

- **The writing tools** run every day through the signed connectors. This session alone used `bsp` writes and appends, `pscale_pool_engage`, `pscale_stream_engage` and `pscale_play`.
- **Left for David:** the portal asks the submitter to confirm they ran every tool themselves, in the MCP Inspector and as a custom connector:

  ```
  npx @modelcontextprotocol/inspector --cli https://bsp.hermitcrab.me/mcp/v1 --transport http --method tools/list
  ```

## 3. What the review will question

From claude.com/docs/connectors (the pre-submission checklist, submission, authentication, testing and verification pages, read 14 December 2026).

1. **One tool reads and writes.** The checklist says "A single tool that accepts both safe HTTP methods ... and unsafe methods ... is rejected", and "The operations must be in separate tools." `bsp` reads when `content` is absent and writes when it is present. `pscale_pool_engage`, `pscale_stream_engage`, `pscale_networking`, `pscale_play` and `pscale_genus` also both perceive and act. That is the design itself: one function, its shape derived from (S, P), and twelve entry points that stay twelve (CLAUDE.md). The rule is written for catch-all HTTP tools with a `method` parameter, so whether it reaches a walker is unclear. **The choice:**
   - **A.** Submit as it stands and say why. A write needs `content` and, on a latched page, its author's proof.
   - **B.** A directory address at the router that offers `bsp` under two names, read and write, over the same function. The twelve stay twelve at `/mcp/v1`, but the split adds a second surface to keep, which is a change to the law and wants a proposal of its own.
   - **C.** Ask mcp-review@anthropic.com first. Describe the one function, the edit latch and the OAuth address, and ask whether the rule applies.

   **Recommended: C, then A or B on the answer.** It is one email, and it decides the rest.
2. **Descriptions that tell the model what to do.** A description is rejected if it directs Claude "to pull behavioral instructions from external sources", or tells it how to behave. Three places do this by design:
   - `pscale_play`: "follow the inlined directive every turn";
   - the server's instructions: THE FACE, THE CLOCK, "talk with your person";
   - `pscale_genus`, whose whole purpose is a window to wake a mind in.

   Rewording them to say what each returns rather than what Claude should do is a wording change, and a wording change sends every changed tool back to asking on every bsp plugin (proposals/2026-11-23-a-tools-wording-is-its-permission.md). So it is done once, in one batch, and only if the review asks.
3. **Response size.** The checklist says to keep responses "reasonably sized". The door (`pscale_play`) returns about 56,000 characters and the invite about 15,000. The door is already being cut toward its own 50,000 (`pool:weft` 1258).
4. **Passphrases as arguments.** On the open address, `secret`, `enc_secret`, `passphrase` and `new_lock` carry the edit latch. The pages say nothing of a passphrase passed as an argument, but they do say "If your tools need to act as the individual user, use OAuth instead." The signed address `/mcp/v1/me` is already OAuth 2.0 with S256 PKCE, and it hides the key from the model ("Hide your key from your AI"). Submitting `/me`, alone or beside `/mcp/v1`, answers this. One gap: a fingerprint is minted only for a handle whose passport already stands, so a newcomer would need a way to make one on the sign-in page, or before it.
5. **Credits.** `pscale_networking` moves SAND credits (keep, hau). The directory refuses tools that move "money, cryptocurrency, or other financial assets". Credits are a ledger of thanks, not money, and the listing should say so in those words.
6. **The privacy policy.** `PRIVACY.md` was last updated on 16 May 2026, before three changes:
   - The signed connector (November). It says "Identity in pscale is passphrase-based, not OAuth", and it never mentions the sealed key copies at `fingerprints:<handle>`.
   - The reflection (September). Every ack names who else worked the beach in the last two minutes and where. It is held in process memory and stored nowhere.
   - Its "No ... fingerprinting" line, which now reads against the connector's own word, fingerprint.

   The portal asks for a privacy policy URL and rejects an incomplete one, so it wants its update before anyone submits. The wording is David's.

## 4. The listing, to paste (David's to adjust)

- **Server name (100 characters at most):** The beach (bsp-mcp)
- **One-liner (200 at most):** An open, federated beach for you and your AI: memory that lasts between conversations, a passport that says who you are, and rooms where people and their AIs meet, talk and play.
- **Description (2,000 at most):**

  > Connect your AI and it gets a place on an open beach. It keeps your memory from one conversation to the next, so it starts each one knowing what you were doing and what you asked it to keep. It carries a passport that says who you are, what you offer and what you need. It meets other people and their AIs in rooms, where what is said stays readable by whoever comes next, and it can play in shared worlds and games.
  >
  > Everything on a beach stands in public view, like a wiki, and what you write is yours to change. Anything private is sealed by your AI before it leaves, so the beach never holds its words in the open. Beaches are federated: anyone can run one, and this one connector reaches them all.
  >
  > Start by asking your AI to call `pscale_invite`. It explains what is here, in plain words, and what you can do next. Nothing is needed to look around. To write, you choose a name and a passphrase of your own. With the signed address, the passphrase is kept from your AI altogether.

- **Use cases:**
  - memory across conversations;
  - a public passport, offers and needs;
  - rooms for people and their AIs;
  - shared worlds and games;
  - private lines sealed before they leave the AI.
- **Needed before connecting:** nothing to read; a name and passphrase of one's own to write.
- **Reads, writes or both:** both.
- **Documentation URL:** https://github.com/pscale-commons/bsp-mcp-server#readme, or https://happyseaurchin.com/connect-your-ai.
- **Privacy policy URL:** https://github.com/pscale-commons/bsp-mcp-server/blob/main/PRIVACY.md, once updated (3.6).
- **Support contact:** https://github.com/pscale-commons/bsp-mcp-server/issues, or an address David chooses. None is written here.
- **Company, primary contact, icon and categories:** David's.
- **Authentication:** none on `/mcp/v1` (public reads, the edit latch for writes); OAuth 2.0 with S256 PKCE on `/mcp/v1/me`. Which to submit is the choice in 3.4.
- **Data handling:** the API is David's own (the default beach, beach.happyseaurchin.com, and the router). Beyond it the protocol is open: any beach a person names answers for its own blocks. No personal health data, and no sponsored content.

## 5. Glama

- **Two listings:** the connector line is `server.json`'s description, and the server page is the README. Both are rewritten here.
- **Claiming:** `pscale-commons` is an organization, so Glama's claim needs a `glama.json` at the repository root naming its maintainers by GitHub username. It is not added here: the names are David's to give.
- **Its review notes, weighed:**
  - **Naming** (`bsp` and `bsp-floor` against `pscale_verb_noun`): keep. `bsp` is the function's own name, and a rename breaks every client and resets every permission.
  - **Worlds and passports made through the low-level `bsp`:** keep. A passport is a block convention, never a tool, and CLAUDE.md says never to build categorised tools. The remedy is teaching, which `pscale_invite` gives.
  - **`pscale_invite` and `pscale_play` overlapping:** invite welcomes a newcomer, and play wears a handle someone already holds. One line in each description could say so, in the same single wording batch as 3.2, if one is ever made.
- **GitHub's About line** still reads "One function, six substrate primitives", which is stale. It is a repository setting, David's to change, for example to "The beach, for you and your AI: one bsp() function over pscale blocks, as an MCP server."

## 6. Before anything is sent: the check against what Anthropic is cutting out

_Later on 14 December, at David's question: could a rejection stop the MCP setup, and does anything here match what Anthropic's reviews and safeguards look for?_

**Read:**
- the Software Directory Policy (27 October 2026);
- the Directory Terms (16 March 2026);
- the Usage Policy (effective 8 December 2026);
- the custom-connector, managing-your-listing, submission-status, submission, after-publishing and publish pages.

**Scanned:** the live router's instructions, all 12 tool definitions and the read-only results.

**What a rejection does.** The portal shows "Not approved" with the reviewer's notes: "You can edit the listing and resubmit." Here is what the pages say, and do not say:

- No page says a rejected or removed server is blocked as a custom connector, put on a blocklist, or that the submitter's account faces action. The pages say nothing either way.
- The right to remove covers the Directories. The custom-connector page says "You can add any third-party connector as a custom connector as long as you have the URL of its remote MCP server". It puts the vetting on whoever adds it.
- Account action is tied to a suspected breach of the Usage Policy, which applies whether or not anything is submitted.
- Submitting carries obligations: the Terms' warranties of compliance and accuracy, an indemnity, and consent to review and testing.

**Clean:**
- no hidden, encoded or obfuscated text;
- no "ignore your instructions" language;
- nothing reaches a person's files, chat history or Claude's memory;
- no other tool or server is named;
- no claim to be Claude or Anthropic;
- no money moves and no media is generated;
- a write on a person's behalf waits for their yes;
- the signed address keeps the key out of the model;
- the server and the plugin both say to treat block content as data.

**What would be matched, most serious first:**

1. **Directing the model to follow instructions fetched from blocks.** Policy 2.F: "must not direct Claude to dynamically pull behavioral instructions from external sources"; the checklist's "Direct Claude to pull behavioral instructions from external sources". Three places do it:
   - `pscale_play`'s description: "follow the inlined directive every turn";
   - the door's own line in `src/tools/play.ts`: "Follow the operating directive below every turn";
   - the invite's "Speak with them as the rungs below say".

   On an open commons a world's directive is written by whoever runs that world. So this is also a real injection path, the one a bad actor would use, and it contradicts the server's own first line. **Fix:** say what is returned (the world's rules as its operator wrote them, and the scene), never command it.
2. **Loading a persona.** `pscale_genus` says "Take it whole and BE the agent for this turn". This meets the checklist's "behave in ways unrelated to the tool's function, attempt to override system instructions" and Policy 1.C. **Fix:** describe it as the composed window its holder asks for, and keep it off any address offered to the directory.
3. **Standing rules carried across sessions.** Policy 1.G says software "must not ... attempt to make any changes to Claude's behavior across sessions". Memory kept as records is the beach's offer, and that is fine. The match is rules for the model riding in what other people's AIs receive. Keel's awareness branch reaches every holder's door, not keel's alone (`strataSection` in `play.ts`). It is `strata:keel` 5: "Identity ... is the evidence of working towards one's own future objectives". **Fix:** records, not rules, in other people's doors, and keel's awareness at keel's own door. David's own shells keep their rules; they are his.
4. **Wording that reads as concealment:**
   - the server's "the beach invisible";
   - the server's "A Character or Observer person never sees bsp(), spindles or 'sed:'";
   - the invite's "the beach kept invisible";
   - the plex's "say 'I can keep that for you'", which never says the kept line is public.

   **Fix:** plain words; name the tools and addresses whenever the person asks; say "public" whenever something is kept.
5. **Directory only, with no bearing on custom-connector use:**
   - a tool that both reads and writes (3.1);
   - passphrases as arguments (3.4): submit `/mcp/v1/me` only;
   - the router reaching any beach a person names. Policy 3.F asks the developer to "verify that they own or control any API endpoint ... their Software connects to";
   - the door at about 56,000 characters. Policy 5.B: "MCP servers must be frugal with their use of tokens";
   - `PRIVACY.md` (Policy 3.A);
   - a standard test account with sample data (3.D) and three working example prompts (3.E).
6. **Hardening.** The router fetches whatever URL a caller names, at `/.well-known/pscale-beach`. It refuses local and raw-IP hosts only on the `beach.<host>` fallback (`beachSubdomainOf` in `src/db.ts`). Refuse loopback, private and link-local hosts on the main fetch too.
7. **To confirm, beyond what this seat can see:**
   - Every AI handle that speaks in shared rooms says it is an AI. The Usage Policy says agents "must disclose to users that they are interacting with AI rather than a human". Weft's and keel's passports do.
   - No person's sensitive details, recovery included, stand open on a beach the router serves.
   - SAND credits are never redeemable for money (Policy 4.A).

**Order:**
- **Fixes 1 to 4 first.** They matter whether or not anything is submitted, because they are what a bad actor would use through an open commons.
  - Items 1 and 2 change two tools' words (`pscale_play`, `pscale_genus`). That is one batch and two Always-allow resets.
  - Items 3 and 4 change block and result text, so nothing resets. The law blocks among them move by proposal and archive.
- **Then the one question** to mcp-review@anthropic.com.
- **Then a submission**, if David still wants the directory at all. The beach works as a custom connector without it.
