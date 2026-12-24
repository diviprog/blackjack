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

const ALWAYS_HIT = 'HHHHHHHHHH';
const ALWAYS_STAND = 'SSSSSSSSSS';

function hardRow(total: number): string {
  if (total <= 8) return ALWAYS_HIT;
  return total >= 17 ? ALWAYS_STAND : HARD[total];
}

function softRow(total: number): string {
  if (total <= 12) return ALWAYS_HIT;
  return total >= 20 ? ALWAYS_STAND : SOFT[total];
}

function rowFor(cards: Card[], canSplit: boolean): string {
  if (canSplit && isPair(cards)) return PAIRS[cardValue(cards[0].rank)];
  const { total, soft } = handTotal(cards);
  return soft ? softRow(total) : hardRow(total);
}

/** H hit, S stand, D double (else hit), d double (else stand), P split. */
export type ChartCode = 'H' | 'S' | 'D' | 'd' | 'P';

export interface ChartSection {
  title: string;
  rows: { label: string; codes: ChartCode[] }[]; // codes run over dealer 2..10, A
}

/** The whole chart, read from the same rows the app grades with. */
export function strategyChart(): ChartSection[] {
  const row = (label: string, codes: string) => ({ label, codes: [...codes] as ChartCode[] });
  return [
    {
      title: 'Hard totals',
      rows: [
        row('8 or less', hardRow(8)),
        ...[9, 10, 11, 12, 13, 14, 15, 16].map((total) => row(String(total), hardRow(total))),
        row('17+', hardRow(17)),
      ],
    },
    {
      title: 'Soft totals',
      rows: [2, 3, 4, 5, 6, 7, 8, 9].map((n) => row('A,' + n, softRow(11 + n))),
    },
    {
      title: 'Pairs',
      rows: [11, 10, 9, 8, 7, 6, 5, 4, 3, 2].map((value) => {
        const name = value === 11 ? 'A' : String(value);
        return row(name + ',' + name, PAIRS[value]);
      }),
    },
  ];
}

/** The basic strategy move for a hand, given which moves are available. */
export function basicStrategy(
  cards: Card[],
  dealerUp: Rank,
  can: { double: boolean; split: boolean },
): Move {
  const code = rowFor(cards, can.split)[column(dealerUp)];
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
