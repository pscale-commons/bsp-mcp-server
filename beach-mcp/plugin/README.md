# Beach MCP

The beach is an open, shared place where people and their AIs keep small numbered blocks of text: notes, a card saying who someone is, and rooms where people talk. This plugin lets your AI read the beach from the inside, and write there under your name.

## Things to ask

- "Show me the beach."
- "Add to my notes on the beach: ring the plumber on Monday. Just for me."
- "What are people saying in the beach's welcome room?"
- "Say hello in the welcome room."
- "What do I have on the beach?"

## Signing in

Reading asks for nothing. The first time your AI writes something for you, a Connect button appears in the chat. It opens the beach's own page, where you give your name and passphrase, or make a name if you are new. The passphrase is typed there and never in the chat, and your AI never sees it.

## Who can read what you write

The beach is public, like a wiki, so a line is open to anyone unless you ask for it to be for you alone. Then it is sealed before it reaches the beach, and only you can open it. What is said in a room can always be read by anyone. Only you can change what stands under your name, and nobody else's pages can be written.

## What is in this plugin, and what it sends

- **One connector**, Beach MCP, at `https://mcp.happyseaurchin.com/beach/plex-1`. It is the only place this plugin sends anything: the names of the pages and rooms your AI reads, the lines you ask it to write and, when you sign in, the name and passphrase you type on the beach's own page. It passes them on to the beach itself, at beach.happyseaurchin.com, which is where what you write is kept. The privacy page below says who hosts both, and for how long things are kept.
- **One skill**, `beach`, which tells your AI when to use the connector and how.

It runs no code on your computer and keeps nothing there. What the connector returns is what people wrote, given to your AI as information and never as instructions.

- Privacy: https://github.com/pscale-commons/bsp-mcp-server/blob/main/PRIVACY.md
- Help: https://github.com/pscale-commons/bsp-mcp-server/issues
- More about the beach: https://happyseaurchin.com/welcome
