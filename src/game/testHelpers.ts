import type { Card, Rank } from './cards';

/** Builds cards of the given ranks, all spades. Test use only. */
export function h(...ranks: Rank[]): Card[] {
  return ranks.map((rank) => ({ rank, suit: 'S' }));
}
