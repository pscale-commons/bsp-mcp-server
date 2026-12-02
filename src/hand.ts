/**
 * hand.ts — THE SIGNED HAND OF THE CALL IN FLIGHT. Where a connection signed in and the router put the
 * hand's key into a call (src/signin.ts installSignedIn), the handle and that key ride the call down to
 * the wire, so the latch can reach the hand's own vault for the shared lock (src/latch.ts sendShared),
 * and every phrase opened there for the call is named here, so nothing the call returns carries it.
 * A module of its own because signin.ts imports db.ts, which imports latch.ts.
 */
import { AsyncLocalStorage } from 'node:async_hooks';

export interface SignedHand {
  handle: string;
  key: string;
  /** Phrases the router opened from the hand's vault for this call, taken out of what it returns. */
  opened?: string[];
}

export const signedHand = new AsyncLocalStorage<SignedHand>();
