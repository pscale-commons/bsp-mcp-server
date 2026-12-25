/**
 * beach-door.ts — where beach-mcp stands and what it reaches (src/beach.ts is the door itself).
 *
 * A module of its own because two files need it: the door, and the sign-in (src/signin.ts), whose
 * page a person meets at their first write there and which makes a name only on a beach the door
 * reaches. signin.ts cannot import beach.ts, which imports it.
 */

import { DEFAULT_BEACH } from './db.js';

/** beach-mcp's address on this router. */
export const BEACH_PATH = process.env.BEACH_PATH || '/beach/v1';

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
