import type { Card, Rank } from './cards';
import type { SeatKind } from './engine';
import type { BetRecord, CheckRecord, DecisionRecord, SessionLog } from './session';

/** Builds cards of the given ranks, all spades. Test use only. */
export function h(...ranks: Rank[]): Card[] {
  return ranks.map((rank) => ({ rank, suit: 'S' }));
}

/** Seats 1 to 5 from a code such as '-ama-': m is his, a is the app's, - is empty. Test use only. */
export function seatKinds(code: string): SeatKind[] {
  return [...code].map((c) => (c === 'm' ? 'mine' : c === 'a' ? 'app' : 'empty'));
}

// Session records. Test use only.

export const log = (part: Partial<SessionLog>): SessionLog => ({
  decisions: [],
  bets: [],
  checks: [],
  startingBankroll: 1000,
  ...part,
});
/** A count check this far off. */
export const check = (off: number, change: Partial<CheckRecord> = {}): CheckRecord => ({
  said: 5 + off,
  actual: 5,
  round: 1,
  shoe: 0,
  moment: 'roundEnd',
  ...change,
});
export const right: DecisionRecord = {
  cards: h('10', '9'),
  dealerUp: '6',
  chosen: 'stand',
  correct: 'stand',
  ms: 1000,
  lookedUp: false,
  round: 1,
  canSplit: false,
};
export const closeCall: DecisionRecord = { ...right, cards: h('10', '2'), dealerUp: '4', chosen: 'hit' };
export const blunder: DecisionRecord = { ...right, chosen: 'hit' };
export const bet = (units: number, expected: number[], change: Partial<BetRecord> = {}): BetRecord => ({
  trueCount: 0,
  units,
  expected,
  ok: expected.includes(units),
  round: 1,
  shoe: 0,
  runningCount: 0,
  cardsLeft: 156,
  maxUnits: 8,
  ...change,
});
