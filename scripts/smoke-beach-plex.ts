/**
 * smoke-beach-plex.ts — WHAT IS PROMISED OF BEACH-MCP'S ADDRESSES (beach-mcp/CHANGES.md; David, 1 January
 * 2027; proposals/2027-01-01-beach-mcp-by-plex.md).
 *
 * Plex 0 only reads. Plex 0 and plex 1 keep the tools they have: nothing is added, taken away, or made to
 * do something else, so that an AI let in to read is never handed a tool that writes, as happened at
 * /beach/v1 on 25 December 2026. What is new goes to a higher plex, or to a version beside the one it
 * remakes.
 *
 * beach-mcp/tools/plex-<n>.json holds each plex's tools word for word. This fails when the code and that
 * file differ, or when beach-mcp/CHANGES.md has no entry for the day the file names. If a word must be
 * mended: mend it, run `npm run smoke:beach-plex -- --write "3 February 2027"`, and say what changed in
 * CHANGES.md under that day. Anything more than a word is David's to decide, and belongs at another plex.
 *
 * In-process, no beach and no network. Run: npm run smoke:beach-plex
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { BEACH_WRITES, createBeachServer, plexAt } from '../src/beach.js';

const HERE = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'beach-mcp');
const FILE = (plex: number) => join(HERE, 'tools', `plex-${plex}.json`);
const READS = ['beach_welcome', 'beach_read', 'room_read'];
const WRITES = ['beach_add', 'beach_write', 'room_say'];

let pass = 0, fail = 0;
function check(name: string, cond: boolean, detail = '') {
  if (cond) { pass++; console.log(`  ✓ ${name}`); } else { fail++; console.log(`  ✗ ${name}${detail ? `\n      ${detail.slice(0, 600)}` : ''}`); }
}

type Tool = { name: string; description?: string; inputSchema: any; annotations?: any };
async function open(plex: 0 | 1) {
  const server = createBeachServer(null, plex);
  const client = new Client({ name: 'smoke-beach-plex', version: '0' });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const tools = (await client.listTools()).tools.map(({ name, description, inputSchema, annotations }) => ({ name, description, inputSchema, annotations })) as Tool[];
  return { tools, client, instructions: client.getInstructions() ?? '', version: client.getServerVersion() as any };
}

/** The first place two values differ, in words: what a failing run shows. */
function difference(was: any, is: any, at = ''): string {
  if (was && is && typeof was === 'object' && typeof is === 'object') {
    for (const k of new Set([...Object.keys(was), ...Object.keys(is)])) {
      const d = difference(was[k], is[k], `${at}/${Array.isArray(was) ? was[k]?.name ?? k : k}`);
      if (d) return d;
    }
    return '';
  }
  return was === is ? '' : `${at || '/'}\n      was: ${JSON.stringify(was)}\n      is:  ${JSON.stringify(is)}`;
}

const doors = { 0: await open(0), 1: await open(1) } as const;

const write = process.argv.indexOf('--write');
if (write > 0) {
  const day = process.argv[write + 1];
  if (!/^\d{1,2} [A-Z][a-z]+ 20\d\d$/.test(day ?? '')) { console.error('say the day as CHANGES.md will: --write "3 February 2027"'); process.exit(1); }
  for (const plex of [0, 1] as const) {
    const old = existsSync(FILE(plex)) ? JSON.parse(readFileSync(FILE(plex), 'utf8')) : null;
    if (old && !difference(old.tools, doors[plex].tools)) { console.log(`plex ${plex}: unchanged since ${old.since}`); continue; }
    writeFileSync(FILE(plex), `${JSON.stringify({ plex, since: day, tools: doors[plex].tools }, null, 2)}\n`);
    console.log(`plex ${plex}: written, since ${day}`);
  }
  process.exit(0);
}

console.log('PLEX 0 — it reads, and has nothing that writes');
const names = (t: Tool[]) => t.map((x) => x.name);
check('its tools are the three that read', names(doors[0].tools).join() === READS.join(), names(doors[0].tools).join());
check('each says that it only reads', doors[0].tools.every((t) => t.annotations?.readOnlyHint === true));
check('no word it hands an AI names a tool that writes', !WRITES.some((w) => JSON.stringify([doors[0].tools, doors[0].instructions]).includes(w)));
check('its instructions say that it only reads and signs nobody in', /plex 0, which only reads/.test(doors[0].instructions) && /never asks anyone to sign in/.test(doors[0].instructions));
for (const w of WRITES) {
  const r: any = await doors[0].client.callTool({ name: w, arguments: { block: 'notes', content: 'x', who_can_read: 'anyone', room: 'hello', line: 'x', address: '1' } }).catch((e) => ({ isError: true, content: [{ text: String(e?.message ?? e) }] }));
  check(`a call to ${w} finds no such tool`, r.isError === true && /not found/i.test(r.content?.[0]?.text ?? ''), JSON.stringify(r));
}

console.log('PLEX 1 — the same three, and three that write');
check('its tools are those six', names(doors[1].tools).join() === [...READS, ...WRITES].join(), names(doors[1].tools).join());
check('the three that write are the ones the router asks a sign-in for', [...BEACH_WRITES].sort().join() === [...WRITES].sort().join());
for (const n of READS) {
  const [zero, one] = [doors[0].tools.find((t) => t.name === n)!, doors[1].tools.find((t) => t.name === n)!];
  const same = { ...one, description: n === 'room_read' ? one.description?.replace(', and how a line is said there.', '.') : one.description };
  check(`${n} is the same tool at both`, !difference(zero, same), difference(zero, same));
}

console.log('THE ADDRESSES — by plex, and the first one answering on');
check('/beach/plex-0 and /beach/plex-1', plexAt('/beach/plex-0') === 0 && plexAt('/beach/plex-1') === 1);
check('/beach/v1, from before, is plex 1', plexAt('/beach/v1') === 1);
check('nothing else is', ['/beach', '/beach/', '/beach/plex-2', '/beach/v2', '/mcp/v1'].every((p) => plexAt(p) === undefined));
check('each says its plex by name', doors[0].version?.title === 'Beach MCP, plex 0' && doors[1].version?.title === 'Beach MCP, plex 1', JSON.stringify([doors[0].version, doors[1].version]));

console.log('THE PROMISE — each plex keeps its tools, word for word');
const changes = readFileSync(join(HERE, 'CHANGES.md'), 'utf8');
for (const plex of [0, 1] as const) {
  const kept = JSON.parse(readFileSync(FILE(plex), 'utf8'));
  const d = difference(kept.tools, doors[plex].tools);
  check(`plex ${plex}'s tools are as they have been since ${kept.since}`, !d, `${d}\n      People were promised that this would not change (beach-mcp/CHANGES.md). Is it a mended word, or something for another plex?`);
  check(`…and CHANGES.md has an entry for that day`, new RegExp(`^## ${kept.since}\\b`, 'm').test(changes), kept.since);
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
