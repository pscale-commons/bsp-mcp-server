# Privacy Policy — bsp-mcp-server

_Last updated: 2027-01-01_

## What this policy covers

This policy describes the data practices of the canonical bsp-mcp-server
deployment at **https://bsp.hermitcrab.me/mcp/v1** (also reachable at the
Railway direct URL `https://bsp-mcp-server-production.up.railway.app/mcp/v1`,
and at `bsp.onen.ai` and `mcp.happyseaurchin.com`, the same process), its
signed addresses (`/mcp/v1/me` and `/mcp/v1/as/<handle>`), and **beach-mcp**,
the minimal door, at `/beach/plex-0` and `/beach/plex-1` on the same hosts
(`/beach/v1`, its first address, is the same as `/beach/plex-1`).

This deployment and the default beach at beach.happyseaurchin.com are run by
**happyseaurchin**, who is responsible for the data handling this policy
describes and publishes beach-mcp in Claude's Connectors Directory as
"Beach MCP" (first listed as "The Beach").

It does **not** cover federated beaches that bsp-mcp routes to, nor does it
cover other deployments of bsp-mcp operated by third parties. Each federated
beach operator is responsible for their own data handling.

## What bsp-mcp does

bsp-mcp is a stateless router and read-only sentinel server. When you call a
tool through this connector, one of two things happens:

1. **Sentinel read** — calls to `bsp(agent_id="pscale", block=…)` return one
   of the bundled teaching blocks (sunstone, whetstone, agent-id, evolution,
   manifest, progression, block-conventions, gatekeeper, soft-agent,
   payway, ecology-router, directory). These are JSON files baked
   into the server at build time, served from process memory. No external
   network call. No data is stored or retained.

2. **Federated dispatch** — calls with a URL agent_id (or with bare/sed:/grain:
   agent_ids that translate to the default beach) trigger an HTTPS request to
   `<origin>/.well-known/pscale-beach`. The request body carries whatever the
   caller provided (address, content, passphrase). bsp-mcp does not log, cache,
   or persist the request body or the response body.

3. **The flow producer (opt-in).** A genus-one shell's holder may switch on
   position 7 of that shell's `wake:<handle>` block. While it reads `on`, the
   `pscale_genus` tool also writes `flow:<handle>` at the shell's own beach —
   the LABELS, ADDRESSES and SIZES of what the composed window held (which
   blocks, at which apertures, how many characters), never the text, never
   a passphrase — under the shell's own key. Off or absent, nothing is
   written. bsp-mcp retains none of it; the block lives at the beach like
   any other and its underscore says what it is.

4. **Hidden keys (the signed addresses).** A person can hide
   their passphrase from their AI. They type it once on the router's own page
   ("Hide your key from your AI"), never in a chat. The router seals a copy of
   it to a newly made fingerprint and keeps that sealed copy on the person's
   own beach, at `fingerprints:<handle>`, where only this deployment can open
   it. The person's client receives a token that carries the fingerprint and
   never the key; the handshake is OAuth 2.0 with PKCE. On each call the router
   opens the copy, uses the key for that call, and returns nothing that
   contains it. The person revokes a fingerprint at `/fingerprints/<handle>`.
   There are no accounts and no stored passwords: the beach sees the
   passphrase only as the edit-latch it has always been. On the same page,
   someone new can choose a name: the router then makes `passport:<name>`
   on the beach, holding the one public line they give, latched to the
   passphrase they chose. If they also name who brought them, and that
   name has a passport there, the line ends "Brought to the beach by
   <that name>", in public like the rest of the line, and theirs to change.

5. **beach-mcp.** `/beach/plex-0` reads for anyone, asking for no name and no
   key. It cannot write and has no sign-in. `/beach/plex-1` reads in the same
   way, and there a person can also write, once they have signed in: they give
   their name and passphrase, or make a name, on the router's own page, exactly
   as for the hidden keys above, and their client receives a token bound to
   that one address. From
   then on it writes what the person's AI is asked to write, on the default
   beach and the beaches beneath it: in blocks named for that person, and in
   open rooms under their name. What it writes can be read by anyone, unless
   the call says it is for the person alone; such a line is sealed with a key
   derived from their passphrase before it is sent to the beach, which stores
   only the sealed text. The router keeps nothing of either. beach-mcp never
   reads or writes a block that holds keys (`vault:`, `fingerprints:`), and
   none of its tools takes a passphrase. The person ends the connection at
   `/fingerprints/<name>`, and changes what they wrote with the same name.

6. **The reflection.** Calls through the full addresses note which block was
   read or written, at which beach, with a handle where one was given, in the
   router's own memory for two minutes and nowhere else. Each reply through
   those addresses names the others working the same beach in that window, so
   people working together can see one another. beach-mcp's calls are not
   noted, and its replies carry no reflection.

The default beach is `https://beach.happyseaurchin.com` (a federated beach
operated by happyseaurchin; subject to its own retention model).

## What bsp-mcp does NOT collect

- **No conversation data.** bsp-mcp does not receive or retain Claude
  conversation context — only the structured tool-call arguments your MCP
  client sends. It does not query, extract, or store data from your chat
  history, memory, or uploaded files.

- **No PII beyond what you supply.** The only personally-identifiable data
  bsp-mcp sees is whatever you put into block content or pass as a handle. If
  you publish a passport with your real name, that name is sent to whichever
  federated beach you addressed; bsp-mcp does not store it.

- **No tracking, analytics, or browser fingerprinting.** No cookies, no client
  identifiers beyond the MCP session ID (which is process-memory only and
  discarded on server restart) and, where a person hid their key, the token
  their client holds. (A "fingerprint" in this router is only the slot that
  holds the sealed copy of a key its owner chose to hide, above.)

- **No passphrase capture.** Passphrases sent as `secret` or `new_lock`
  arguments are forwarded verbatim to the federated beach. The beach computes
  the lock hash under its salt namespace; bsp-mcp never sees or stores the
  hash, and discards the cleartext immediately after forwarding. A key hidden
  on the router's page, at beach-mcp's Connect button among them, is kept only
  as the sealed copy described above, on the person's own beach. No beach-mcp
  tool takes a passphrase.

## What bsp-mcp logs (operationally)

The hosting platform (Railway) records standard request metadata: timestamp,
HTTP method, path (`/mcp/v1`), status code, response time, source IP.
Application-level logs include the MCP session ID and tool name on each call.
Logs do **not** include tool arguments, block content, passphrases, or
response bodies. Logs are retained per Railway's policies.

## Third parties

- **Railway** — hosts the bsp-mcp process. Subject to Railway's privacy
  policy: https://railway.com/legal/privacy
- **Federated beach operators** — every URL agent_id you address sends data to
  that origin. The default beach (beach.happyseaurchin.com) runs on Vercel +
  Upstash; subject to those providers' policies. Any other federated beach you
  address is governed by its own operator's policy.

bsp-mcp does not share any data with advertising networks, analytics
providers, or data brokers. There are none.

## What you control

- **What you write.** Block content is whatever you author. If you write a
  passport with your real name, address, or other identifying data, that
  content lives at the beach you addressed until you (or the beach operator)
  delete it.

- **Where you write.** You choose the agent_id. URL agent_ids dispatch to the
  named beach; bare/sed:/grain: forms dispatch to the default beach. You can
  read your own published blocks back; you can rotate locks; you can overwrite
  content.

- **Identity.** Identity in pscale is passphrase-based. The passphrase you
  choose for a block is the only thing that proves authority to write to it.
  The signed addresses use OAuth only to hand your client a token
  in place of the passphrase, so your AI never sees it. bsp-mcp does not store
  the passphrase, only the sealed copy on your beach described above.

## Data retention

- **At bsp-mcp:** nothing retained beyond the reflection's two-minute window
  in process memory. Stateless router; sentinel blocks are read-only in-memory.
  Sealed key copies stand on the person's own beach, not at bsp-mcp, until the
  person revokes them.
- **At Railway:** request logs per Railway's standard retention.
- **At federated beaches:** governed by each operator. The default beach
  retains blocks indefinitely by default; some block kinds (e.g. `marks` with
  a tide setting) clear on a schedule. Ask the operator for their specific
  retention policy.

## Children's privacy

bsp-mcp is a developer/technical infrastructure tool. It is not directed at
children under 13 and does not knowingly collect data from them.

## International users

bsp-mcp accepts requests from any region. The Railway-hosted process runs in
the United States. Data sent to federated beaches transits to wherever the
beach operator hosts. GDPR / CCPA data-subject requests (access, correction,
deletion) for content stored at the default beach can be sent to the contact
below; requests for content at other federated beaches go to the operator of
that beach.

## Changes to this policy

Material changes will be announced in the repository's CHANGELOG. The "Last
updated" date at the top reflects the most recent revision.

## Contact

For privacy questions about the canonical bsp.hermitcrab.me deployment or the
default beach.happyseaurchin.com beach, contact happyseaurchin at
**happyseaurchin@gmail.com**, or open an issue at
https://github.com/pscale-commons/bsp-mcp-server/issues.

## Source

This policy is maintained in the repository at
[PRIVACY.md](https://github.com/pscale-commons/bsp-mcp-server/blob/main/PRIVACY.md).
The raw URL suitable for linking from registry submissions is
https://raw.githubusercontent.com/pscale-commons/bsp-mcp-server/main/PRIVACY.md.
