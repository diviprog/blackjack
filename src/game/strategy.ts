import { cardValue, type Card, type Rank } from './cards';
import { handTotal, isPair } from './hand';

export type Move = 'hit' | 'stand' | 'double' | 'split';

// Basic strategy for 4 to 8 decks, dealer hits soft 17, double after split,
// no surrender. Each string is the row for dealer upcard 2..10, A.
// H hit, S stand, D double (else hit), d double (else stand), P split.
const HARD: Record<number, string> = {
  9: 'HDDDDHHHHH',
  10: 'DDDDDDDDHH',
  11: 'DDDDDDDDDD',
  12: 'HHSSSHHHHH',
  13: 'SSSSSHHHHH',
  14: 'SSSSSHHHHH',
  15: 'SSSSSHHHHH',
  16: 'SSSSSHHHHH',
};
const SOFT: Record<number, string> = {
  13: 'HHHDDHHHHH',
  14: 'HHHDDHHHHH',
  15: 'HHDDDHHHHH',
  16: 'HHDDDHHHHH',
  17: 'HDDDDHHHHH',
  18: 'dddddSSHHH',
  19: 'SSSSdSSSSS',
};
// Keyed by the value of one card of the pair (ace is 11).
const PAIRS: Record<number, string> = {
  11: 'PPPPPPPPPP',
  10: 'SSSSSSSSSS',
  9: 'PPPPPSPPSS',
  8: 'PPPPPPPPPP',
  7: 'PPPPPPHHHH',
  6: 'PPPPPHHHHH',
  5: 'DDDDDDDDHH',
  4: 'HHHPPHHHHH',
  3: 'PPPPPPHHHH',
  2: 'PPPPPPHHHH',
};

function column(dealerUp: Rank): number {
  const v = cardValue(dealerUp);
  return v === 11 ? 9 : v - 2;
}

function cell(cards: Card[], col: number, canSplit: boolean): string {
  if (canSplit && isPair(cards)) return PAIRS[cardValue(cards[0].rank)][col];
  const { total, soft } = handTotal(cards);
  if (soft) {
    if (total <= 12) return 'H';
    if (total >= 20) return 'S';
    return SOFT[total][col];
  }
  if (total <= 8) return 'H';
  if (total >= 17) return 'S';
  return HARD[total][col];
}

/** The basic strategy move for a hand, given which moves are available. */
export function basicStrategy(
  cards: Card[],
  dealerUp: Rank,
  can: { double: boolean; split: boolean },
): Move {
  const code = cell(cards, column(dealerUp), can.split);
  switch (code) {
    case 'P':
      return 'split';
    case 'D':
      return can.double ? 'double' : 'hit';
    case 'd':
      return can.double ? 'double' : 'stand';
    case 'S':
      return 'stand';
    default:
      return 'hit';
  }
}
