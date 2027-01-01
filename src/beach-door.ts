/**
 * beach-door.ts — where beach-mcp stands and what it reaches (src/beach.ts is the door itself).
 *
 * ITS ADDRESSES GO BY PLEX (David, 1 January 2027; proposals/2027-01-01-beach-mcp-by-plex.md): the number
 * says how much an AI can do there, never how new the code is. They are rungs of the beach's one ladder
 * (spine:plex): plex 0 a visitor, who reads; plex 1 a person with a name of their own, who writes under
 * it. Each keeps the tools it has, which smoke:beach-plex holds it to and beach-mcp/CHANGES.md promises.
 * What is new goes to a higher plex, and one that is ever remade stands beside itself as a version
 * (/beach/plex-1/v2), the one before it answering on.
 *
 * A module of its own because two files need it: the door, and the sign-in (src/signin.ts), whose
 * page a person meets at their first write there and which makes a name only on a beach the door
 * reaches. signin.ts cannot import beach.ts, which imports it.
 */

import { DEFAULT_BEACH } from './db.js';

/** How much an AI can do at one of beach-mcp's addresses: 0 only reads, 1 also writes under the person's own name. */
export type Plex = 0 | 1;

/** Plex 1's first address, from before they went by plex: the same door, kept for everyone who holds it. */
export const BEACH_PATH = process.env.BEACH_PATH || '/beach/v1';

/** Every address of beach-mcp on this router, and the plex that answers there. */
const DOORS = new Map<string, Plex>([[BEACH_PATH, 1], ['/beach/plex-0', 0], ['/beach/plex-1', 1]]);

/** The plex that answers at a path of this router, or undefined where beach-mcp does not stand. */
export const plexAt = (path: string): Plex | undefined => DOORS.get(path);

/** The beach this door serves, and its sub-beaches (earth.beach.happyseaurchin.com and the like). */
export const BEACH_HOME = (process.env.BEACH_MCP_HOME || DEFAULT_BEACH).replace(/\/+$/, '');

/** A beach this door reaches, as its origin, or null: BEACH_HOME, or a host beneath it. */
export function beachOf(input?: string | null): string | null {
  const raw = (input ?? '').trim() || BEACH_HOME;
  let u: URL;
  let home: URL;
  try {
    u = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    home = new URL(BEACH_HOME);
  } catch {
    return null;
  }
  const near = u.hostname === home.hostname || u.hostname.endsWith(`.${home.hostname}`);
  return near && u.protocol === home.protocol ? `${u.protocol}//${u.host}` : null;
}
