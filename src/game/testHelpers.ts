import type { Card, Rank } from './cards';
import type { SeatKind } from './engine';

/** Builds cards of the given ranks, all spades. Test use only. */
export function h(...ranks: Rank[]): Card[] {
  return ranks.map((rank) => ({ rank, suit: 'S' }));
}

/** Seats 1 to 5 from a code such as '-ama-': m is his, a is the app's, - is empty. Test use only. */
export function seatKinds(code: string): SeatKind[] {
  return [...code].map((c) => (c === 'm' ? 'mine' : c === 'a' ? 'app' : 'empty'));
}
