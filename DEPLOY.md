# Deploy your own bsp-mcp router

This is the router's counterpart to [pscale-beach's Deploy section](https://github.com/pscale-commons/pscale-beach#deploy). A beach hosts your blocks. The router is what Claude connects to: it walks the blocks, reading and writing them at any beach.

**You do not need your own router to use pscale.** The hosted router at `https://bsp.hermitcrab.me/mcp/v1` reads and writes every federated beach ([README, Connect](README.md#connect)). Run your own when you want the traffic it carries, and the keys its sign-in hides, to stay on accounts you hold.

## What a router of your own changes

The router holds no data. Every block, lock and latch lives at a beach, so your router reads and writes the same beaches as the hosted one. A lock set through one router verifies through any other, and nothing has to move.

What changes is whose machine the traffic crosses:

- **Writes cross the router before they land.** A line written gray (encrypted) is sealed by the router, so the router's host sees it unsealed on the way. Your own router keeps that on your own account.
- **Sign-ins are the router's own.** The signed addresses (`/mcp/v1/me`, `/mcp/v1/as/<handle>`) seal every sign-in under your router's own secret. A fingerprint your router mints opens through your router and no other.
- **Some things belong to the router you connect through:**
  - its MCP sessions;
  - its reflection, the "here now" line on each reply, which shows only who used that router in the last two minutes;
  - the bundled teaching blocks, as of your fork's last sync.

## What you need

- A GitHub account, to fork this repository.
- A [Railway](https://railway.com) account. Sign up with GitHub. An account without GitHub verification starts on a Limited Trial with restricted outbound network access, and the router has to reach beaches (see [Cost](#cost)).
- For the signed addresses: a handle whose passport stands on a beach, and its key. Nothing needs setting up on the beach: the first sign-in creates `fingerprints:<handle>` there.
- Optional: a domain, for an address such as `bsp.<your-domain>`. A custom domain needs Railway's Hobby plan.

## If you are an AI walking someone through this

Take the person through one step at a time, and check each step's result before the next.

- **They do the clicks.** The fork on GitHub, and the Railway project, variables and domain, are theirs to do on their own accounts. Say exactly what to press, and ask what they see.
- **Keys and secrets never enter the chat.** Have them make `BSP_SIGNIN_SECRET` themselves, in their own terminal or password manager, and paste it straight into Railway. Don't run the command for them: its output would enter your context. Their handle's key is typed only on their router's own sign-in page.
- **Settle three choices with them before Step 3:**
  - Railway's Free plan or Hobby (see [Cost](#cost));
  - whether their own beach should be the router's home (`DEFAULT_BEACH`);
  - which address they will connect at: `/me` for their own handle, or `/as/<handle>` for another.
- **Use [Verify](#verify) as the test of each stage.** If you can run commands, run the three checks yourself; they need nothing secret. Otherwise give the person the commands and read what comes back.
- **When something goes wrong,** start at [When something is wrong](#when-something-is-wrong).

## Deploy on Railway

### Step 1: Fork the repository

On GitHub, open [pscale-commons/bsp-mcp-server](https://github.com/pscale-commons/bsp-mcp-server) and press **Fork**. Railway deploys your fork, and you decide when it takes the original's updates (see [Keeping it up to date](#keeping-it-up-to-date)).

### Step 2: Create the service

In Railway, choose **New Project → Deploy from GitHub repo**, then pick your fork. If Railway's GitHub app cannot see the fork yet, allow it.

Railway reads `package.json` and does the rest:

- it installs with `npm ci`;
- it builds with `npm run build`, a TypeScript check;
- it starts the router with `npm start`.

There is no Dockerfile or start command to write, and no port to set. Railway gives the service a `PORT`, and the router listens on it.

The first deploy works with no variables at all. You get an open router that reads and writes as the hosted one does. Steps 3 and 4 add the signed addresses and a public address.

### Step 3: Set the variables

In the service, open **Variables**.

**`BSP_SIGNIN_SECRET`** turns on `/mcp/v1/me` and `/mcp/v1/as/<handle>`. Make it once, as a random string of 32 characters or more:

```bash
openssl rand -base64 48
```

- Keep it only in Railway's variables: never in the repository, a block or a chat.
- Keep it stable. Every sign-in token is sealed under it, so changing it signs every connection out. Each one then signs in again, which mints a new fingerprint, and the old ones should be revoked ([below](#revoking-a-connection)).

**`DEFAULT_BEACH`** is optional. It is the beach where three things land:

- a bare handle, a `sed:` name and a `grain:` name;
- the sign-in page's first suggestion;
- the welcome that `pscale_invite` composes.

No beach's instructions are read from it. Where a beach keeps no law or way of its own, the tools hand the copy your router carries in `src/` (the ways and the forms that name them), and no other beach is asked ([proposals/2026-12-17-every-general-way-travels.md](proposals/2026-12-17-every-general-way-travels.md)).

Left unset, it is `https://beach.happyseaurchin.com`, the commons. Set it to your own beach (`https://beach.<your-domain>`) to make that your router's home.

If your home beach is a members' beach, an open connection meets its wall, as any stranger does. A signed connection gets through, because the router proves the members' pass with the key it hides.

Variables take effect at the next deploy. Railway offers to deploy when you change them.

### Step 4: Give it an address

In the service, open **Settings → Networking → Generate Domain**. If Railway asks for a port, take the one it detected. Your router now answers at `https://<name>.up.railway.app/mcp/v1`.

On the Hobby plan you can add a **Custom Domain** in the same place, such as `bsp.<your-domain>`. Railway then shows a DNS record to add at your DNS provider.

A router's address is in no lock and no stored key, unlike a beach's origin, so it can change later. Every connection is added by its address, though, so each one would have to be added again. Choose the address before you connect anyone.

### Verify

Put your router's address in `R`:

```bash
R=https://<name>.up.railway.app
```

1. **The open endpoint answers.**

   ```bash
   curl -s -X POST $R/mcp/v1 -H 'Content-Type: application/json' -H 'Accept: application/json, text/event-stream' \
     -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"check","version":"0"}}}'
   ```

   You should get JSON with `"serverInfo":{"name":"bsp-mcp-server",…}`, and instructions that end `Default beach: <your default beach>`.

2. **The sign-in is on.**

   ```bash
   curl -s $R/.well-known/oauth-authorization-server
   ```

   You should get JSON whose `issuer` is your router's https address. A 404 means `BSP_SIGNIN_SECRET` is missing, shorter than 32 characters, or not yet deployed.

3. **A signed address asks for a sign-in.**

   ```bash
   curl -si -X POST $R/mcp/v1/me -H 'Content-Type: application/json' -d '{}' | grep -i '^HTTP\|^www-authenticate'
   ```

   You should get a `401`, and a `WWW-Authenticate: Bearer resource_metadata="https://…/.well-known/oauth-protected-resource/mcp/v1/me"` header naming your router. With no secret set, the same call answers 404 with `this router has no sign-in`.

The bare address (`$R/`) answers 404 with `bsp-mcp endpoint at /mcp/v1`. That is expected: a beach's root answers 404 the same way.

## Connect Claude to it

Your router has five addresses:

| Address | Writes as | Needs |
|---|---|---|
| `https://<router>/mcp/v1` | nobody: reads are free, and each write carries its own `secret` | nothing |
| `https://<router>/mcp/v1/me` | the handle typed on your router's page at first connection | `BSP_SIGNIN_SECRET` |
| `https://<router>/mcp/v1/as/<handle>` | that handle, fixed in the address | `BSP_SIGNIN_SECRET` |
| `https://<router>/beach/plex-0` | nobody: beach-mcp, the minimal door, with three tools that only read | nothing |
| `https://<router>/beach/plex-1` | the name given on your router's page at the first write: beach-mcp with those three and three that write | nothing to read; `BSP_SIGNIN_SECRET` to write |

beach-mcp (`src/beach.ts`, [proposals/2026-12-14-beach-mcp-the-minimal-version.md](proposals/2026-12-14-beach-mcp-the-minimal-version.md)) reaches only `BEACH_MCP_HOME` and the beaches beneath its host. It writes only in blocks named for the person signed in, and in open rooms; with no `BSP_SIGNIN_SECRET` it reads and does not write, and says so. A name made on its page stands on `BEACH_MCP_HOME`. Its welcome, opened a step at a time, is the block `welcome:beach-mcp` on `BEACH_MCP_HOME`, in your own words:
- its underscore says what your beach is;
- 1 to 8 are the ways in, each one line, with what lies beneath each a level down (links, for instance), each opened by its number;
- 9 is your own note, never shown.

Write one on your beach. Until you do, `beach_welcome` says the beach keeps no welcome open to everyone yet and points at what it does show everyone (`beach_read` with no block).

At a members' beach (pscale-beach's gate, `BEACH_GATE=members`) the door reads only what your keepers' index marks `beyond`, so mark `welcome:beach-mcp` beyond there, as you would the lighthouse. Of every other block and room it says plainly that it is kept for the beach's members, and how a member and a newcomer come in; it never passes on the gate's own answer, which asks for a passphrase. A member who has signed in through it reads and writes there as they would anywhere else on your beach. Its words for the step up still name this beach's pages: https://happyseaurchin.com/connect-your-ai and https://happyseaurchin.com/make-your-shell, and the mirror at mirror.onen.ai for a room's lines.

A Claude account can add any one address only once. So `/me` is for your own handle, and `/as/<handle>` is for each further identity on the same account. For example, David connects as himself at `/me` and as weft at `/as/weft`.

### Adding it to Claude

**On claude.ai** (web and the desktop app), as [Anthropic's steps](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) read on 30 November 2026:

1. Open [claude.ai/customize/connectors](https://claude.ai/customize/connectors). In the sidebar it sits under **Plugins**, or **Customize** on the older layout.
2. Choose **Add**, then **Add custom connector**.
3. Enter a name and your router's address, such as `https://<router>/mcp/v1/me`. Then choose **Continue**.
4. Set **Authentication** to **Sign in now**, and **OAuth client** to **Register automatically**.
5. Choose **Add**, then **Connect**. Your router's page opens (see [Signing in](#signing-in)).

About step 4: your router registers each client itself and accepts no other. A sign-in started with "Use Claude's published identity" stops at "This request did not come from a client bsp-mcp registered".

Things to know before you add one:

- **A free claude.ai account can add one custom connector.**
- **On Team and Enterprise plans, an Owner adds it**, under Organization settings → Connectors. Each member then connects and signs in for themselves. At `/me`, each types their own handle.
- **Nothing can be changed afterwards.** The address and the authentication settings are fixed once the connector is added. To change either, remove the connector and add it again.

**In Claude Code**: a connector added on claude.ai also appears in Claude Code when you are signed in with the same Claude account, so there is nothing more to do. For a Claude Code signed in some other way:

```bash
claude mcp add --transport http bsp https://<router>/mcp/v1/me
```

Then, in a session, run `/mcp`, choose `bsp` and **Authenticate**. The same page opens in your browser. Adding the same address both ways makes a duplicate, so choose one.

**The plugin** ([README, Connect](README.md#connect)) carries the hosted router's open address. In your fork, put your router's address in `skills/.mcp.json`, `gemini-extension.json` and `mcp_config.json`, and whoever installs the plugin from your fork connects through your router.

### Signing in

When you connect a signed address, your router's own page opens: **Hide your key from your AI**. Fill in:

- **the handle**: typed at `/me`; at `/as/<handle>` it is already set;
- **your beach**, where that handle's passport stands. Your router's default beach is filled in. Name another one, a members' beach included, and the fingerprint is minted there;
- **the key**, once, on this page and never in a chat;
- **your own name**, so the AI knows who it is working with;
- **a name for this connection.**

Then press **Hide my key**.

From then on, the connection writes as that handle. Wherever a call would need the key, the AI writes `"vault"` and the router puts the key in its place. Nothing the router returns ever contains the key.

### Revoking a connection

Revoke or rename a connection at `https://<router>/fingerprints/<handle>`. If the passport stands somewhere other than your router's default beach, add `?beach=<that beach>` to the address.

Tick the connection, type the key, and press **Revoke the ticked**. Its fingerprint is emptied and it is signed out: at once through the router that revokes it, and within a minute through any other. The key stays the same, and every other connection carries on.

A handle's fingerprints are kept at `fingerprints:<handle>`, on the beach where its passport stands. There is room for nine, counting every router that has minted one for that handle. A tenth sign-in is refused until one is revoked.

## Cost

This is how Railway's own documentation reads on 30 November 2026: [plans](https://docs.railway.com/pricing/plans), [the free plan](https://docs.railway.com/pricing/free-plan), [serverless](https://docs.railway.com/reference/app-sleeping). Check those pages before you choose.

**A new account starts on a 30-day trial.** You get $5 of usage once, custom domains are allowed, and services stay on. When the trial ends (after 30 days, or when the $5 is spent), the service stops. To bring it back, choose **Free** or **Hobby** on your account's Plans page and redeploy.

**Free costs $0 and needs no card.** It includes $1 of usage a month, which Railway puts at about 100 MB of memory around the clock. The catches:

- **It sleeps.** Free services run serverless: the router sleeps 5 to 10 minutes after it last sent anything, and wakes at the next request. That first request may get a 502 while the router wakes, and the next call goes through.
- **The $1 only lasts while it sleeps.** Awake, the router holds about 140 MB, more than the $1 covers. It stays inside the $1 because it sleeps whenever no one is calling it: it runs no background timers.
- **When the $1 runs out, it stops.** Railway stops the service until the next month.
- **No custom domain.** Free gives a `*.up.railway.app` address only.

**Hobby costs $5 a month, with $5 of usage included.** The router stays on, and you get custom domains and a choice of region. This is the plan for a router that a group relies on.

A sleep or a redeploy ends the router's MCP sessions. Clients start a new session on their next call. Signed connections stay signed in, because their tokens are sealed rather than stored.

## Keeping it up to date

Your fork does not follow the original by itself. On your fork's GitHub page, **Sync fork → Update branch** takes in the original's changes.

Railway deploys each push to the branch it watches. It rebuilds only when a file in `railway.json`'s watch list changes (`src/`, `docs/`, the package and build files), so a sync that touches only `proposals/` or `scripts/` leaves the router running. A redeploy ends every live MCP session, so sync at a quiet moment.

When a sync changes a tool's wording, Claude has been seen to ask permission for that tool again, even for people who had set it to Always allow ([the record of 23 November 2026](proposals/2026-11-23-a-tools-wording-is-its-permission.md)). The desktop app may not show this. To fix it, open [claude.ai/customize/connectors/yours](https://claude.ai/customize/connectors/yours) in a browser, and set the tool back to **Always allow** under each bsp connector's **Tool permissions**.

Leave the `publish-mcp-registry` workflow alone. It publishes the original's entry in the MCP Registry, and it runs only when someone starts it by hand.

## Other hosts

Any host that runs one long-lived Node process works. You need Node 20 or later (CI tests on 22). Then:

```bash
npm ci
npm run build
npm start
```

The host sets `PORT`.

The router works out the address it gives Claude from the request's `X-Forwarded-Host` and `X-Forwarded-Proto` headers, which hosting platforms set at their edge. Without them it uses `Host`, and https for anything but localhost.

Serverless functions, such as Vercel's, do not fit. The router keeps each MCP session in its own memory, so a call that lands on another instance finds no session.

To try the router on your own machine:

```bash
npm install
npm run dev
```

It serves `http://localhost:3001/mcp/v1`. To turn on the signed addresses for that run, start it with `BSP_SIGNIN_SECRET="$(openssl rand -base64 48)" npm run dev`. That secret is new each run, so a restart signs everyone out.

## Variables

| Variable | Default | What it does |
|---|---|---|
| `PORT` | `3001` | The port to listen on. Railway and most hosts set it. |
| `BSP_SIGNIN_SECRET` | unset, so sign-in is off | 32 random characters or more. It turns on `/mcp/v1/me`, `/mcp/v1/as/<handle>`, the sign-in page and `/fingerprints/<handle>`, and it seals every sign-in token. Changing it signs every connection out. Keep it secret. |
| `DEFAULT_BEACH` | `https://beach.happyseaurchin.com` | Where bare handles, `sed:` and `grain:` land; the sign-in page's first suggestion; the beach `pscale_invite` welcomes from; never where a beach's laws or ways are read. |
| `MCP_PATH` | `/mcp/v1` | The open endpoint's path. The signed addresses sit beneath it. |
| `BEACH_PATH` | `/beach/v1` | One more address for beach-mcp's plex 1: its first, kept for everyone who has it. `/beach/plex-0` and `/beach/plex-1` always stand. |
| `BEACH_MCP_HOME` | `DEFAULT_BEACH` | The beach beach-mcp serves; it also reaches the beaches whose host sits beneath this one's (`earth.beach.happyseaurchin.com` under `beach.happyseaurchin.com`). |
| `BEACH_TIMEOUT_MS` | `8000` | How long a call waits for a beach to answer. |
| `HOME_BEACH`, `REAL_BEACH` | `DEFAULT_BEACH`; `https://earth.beach.happyseaurchin.com` | Where a person's location line and the shared map are read, for the location that rides each reply. Leave them unset. |
| `LOOKS_WINDOW_MS`, `ORIENTATION_INDEX_TTL_MS` | `120000`; `5000` | Tuning for the reflection and the welcome. Leave them unset. |

## When something is wrong

- **The deploy log says `bad option: --import`.** The host's Node is older than 20. Choose Node 22 in the host's settings.
- **Verify step 2 answers 404.** `BSP_SIGNIN_SECRET` is missing, shorter than 32 characters, or set but not yet deployed.
- **The sign-in page says "There is no `<handle>` on `<beach>`".** No `passport:<handle>` stands at that beach. Name the beach the passport stands at, or connect at `/me` and type the handle there.
- **"Nine fingerprints already act for `<handle>`".** Revoke one at `/fingerprints/<handle>`.
- **A 503: "the beach did not answer while opening this fingerprint".** The beach was slow. The next call usually goes through.
- **Calls hang after a redeploy, through `mcp-remote`.** The bridge is holding a dead session. Connect natively, with the router's address as a remote server, or restart the client.
