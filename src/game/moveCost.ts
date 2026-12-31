import { cardValue, RANKS, type Card, type Rank } from './cards';
import { handTotal } from './hand';
import type { DecisionRecord } from './session';
import type { Move } from './strategy';

/** A hand as far as drawing is concerned: its best total, and whether an ace counts as 11. */
interface Total {
  total: number;
  soft: boolean;
}

// Every rank is equally likely on every draw, so the deck count does not matter.
const CHANCE = 1 / RANKS.length;

function draw({ total, soft }: Total, rank: Rank): Total {
  let next = total + cardValue(rank);
  let aces = (soft ? 1 : 0) + (rank === 'A' ? 1 : 0);
  while (next > 21 && aces > 0) {
    next -= 10;
    aces--;
  }
  return { total: next, soft: aces > 0 };
}

function average(value: (rank: Rank) => number): number {
  return RANKS.reduce((sum, rank) => sum + CHANCE * value(rank), 0);
}

interface Table {
  /** Average return of each move, as a share of the original bet. */
  value(cards: Card[], move: Move): number;
}

function tableAgainst(dealerUp: Rank): Table {
  const dealerWays = new Map<string, number[]>();

  /** Chances of the dealer ending on 17, 18, 19, 20, 21 or bust. He hits soft 17. */
  function dealerFrom(at: Total): number[] {
    const key = at.total + (at.soft ? 's' : 'h');
    const known = dealerWays.get(key);
    if (known) return known;
    const ends = [0, 0, 0, 0, 0, 0];
    if (at.total > 21) ends[5] = 1;
    else if (at.total > 17 || (at.total === 17 && !at.soft)) ends[at.total - 17] = 1;
    else {
      for (const rank of RANKS) {
        dealerFrom(draw(at, rank)).forEach((chance, i) => (ends[i] += CHANCE * chance));
      }
    }
    dealerWays.set(key, ends);
    return ends;
  }

  // Play only reaches him once the dealer is known not to have blackjack.
  const up = cardValue(dealerUp);
  const holes = RANKS.filter((rank) => up + cardValue(rank) !== 21);
  const ends = [0, 0, 0, 0, 0, 0];
  for (const rank of holes) {
    dealerFrom(draw({ total: up, soft: dealerUp === 'A' }, rank)).forEach(
      (chance, i) => (ends[i] += chance / holes.length),
    );
  }

  function stand(total: number): number {
    if (total > 21) return -1;
    return ends.reduce((sum, chance, i) => {
      const dealer = 17 + i;
      if (i === 5 || total > dealer) return sum + chance;
      return total === dealer ? sum : sum - chance;
    }, 0);
  }

  const best = new Map<string, number>();
  function hitOrStand(at: Total): number {
    if (at.total > 21) return -1;
    const key = at.total + (at.soft ? 's' : 'h');
    let value = best.get(key);
    if (value === undefined) {
      value = Math.max(stand(at.total), hit(at));
      best.set(key, value);
    }
    return value;
  }
  const hit = (at: Total): number => average((rank) => hitOrStand(draw(at, rank)));
  const double = (at: Total): number => 2 * average((rank) => stand(draw(at, rank).total));

  /** Two hands, one split only. Split aces get one card each. */
  function split(card: Rank): number {
    const start = { total: cardValue(card), soft: card === 'A' };
    return (
      2 *
      average((rank) => {
        const hand = draw(start, rank);
        return card === 'A' ? stand(hand.total) : Math.max(hitOrStand(hand), double(hand));
      })
    );
  }

  return {
    value(cards, move) {
      const at = handTotal(cards);
      if (move === 'stand') return stand(at.total);
      if (move === 'hit') return hit(at);
      return move === 'double' ? double(at) : split(cards[0].rank);
    },
  };
}

const tables = new Map<Rank, Table>();

/** What the chosen move gives up on average against the correct one, as a share of the bet. */
export function moveCost(cards: Card[], dealerUp: Rank, chosen: Move, correct: Move): number {
  if (chosen === correct) return 0;
  let table = tables.get(dealerUp);
  if (!table) tables.set(dealerUp, (table = tableAgainst(dealerUp)));
  return Math.max(0, table.value(cards, correct) - table.value(cards, chosen));
}

export type Grade = 'right' | 'close call' | 'mistake' | 'blunder';

/** The chart says which move is right; the cost only says how wrong another one is. */
export function gradeMove(
  d: Pick<DecisionRecord, 'cards' | 'dealerUp' | 'chosen' | 'correct'>,
): Grade {
  if (d.chosen === d.correct) return 'right';
  const cost = moveCost(d.cards, d.dealerUp, d.chosen, d.correct);
  if (cost < 0.05) return 'close call';
  return cost < 0.2 ? 'mistake' : 'blunder';
}
