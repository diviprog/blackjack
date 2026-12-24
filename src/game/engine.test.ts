import type { Card, Rank } from './cards';
import {
  act,
  advance,
  gameFromShoe,
  legalMoves,
  newGame,
  nextRound,
  placeBet,
  type GameState,
} from './engine';
import { h } from './testHelpers';

const shoeOf = (...ranks: Rank[]): Card[] => h(...ranks);

/** A game on a rigged shoe with a 1-unit bet placed. Shoe order: player, dealer up, player, hole, then draws. */
function start(ranks: Rank[], opts: { unit?: number; bankroll?: number } = {}): GameState {
  const g = gameFromShoe(
    { decks: 6, unit: opts.unit ?? 10, bankroll: opts.bankroll ?? 1000 },
    shoeOf(...ranks),
  );
  return placeBet(g, 1);
}

/** Advance until the game needs the player or the round is over. */
function run(s: GameState): GameState {
  let guard = 0;
  while (s.phase === 'dealing' || s.phase === 'dealer') {
    s = advance(s);
    if (++guard > 50) throw new Error('advance did not finish');
  }
  return s;
}

const ranks = (cards: Card[]) => cards.map((c) => c.rank);

test('deals in order and counts only face-up cards', () => {
  const s = run(start(['5', 'K', '6', '9']));
  expect(s.phase).toBe('player');
  expect(ranks(s.hands[0].cards)).toEqual(['5', '6']);
  expect(ranks(s.dealer)).toEqual(['K', '9']);
  expect(s.holeRevealed).toBe(false);
  expect(s.runningCount).toBe(1);
});

test('hit to 21 ends the hand and wins', () => {
  const s = run(act(run(start(['5', 'K', '6', '9', '10'])), 'hit'));
  expect(s.phase).toBe('settled');
  expect(s.bankroll).toBe(1010);
  expect(s.runningCount).toBe(0);
});

test('player blackjack pays 3:2 and skips the player phase', () => {
  const s = run(start(['A', '9', 'K', '7']));
  expect(s.phase).toBe('settled');
  expect(s.hadPlayerPhase).toBe(false);
  expect(s.dealer).toHaveLength(2);
  expect(s.bankroll).toBe(1015);
});

test('a $5 unit blackjack pays $7.50', () => {
  const s = run(start(['A', '9', 'K', '7'], { unit: 5 }));
  expect(s.bankroll).toBe(1007.5);
});

test('dealer blackjack ends the round at the peek', () => {
  const s = run(start(['9', 'A', '8', 'K']));
  expect(s.phase).toBe('settled');
  expect(s.hadPlayerPhase).toBe(false);
  expect(s.holeRevealed).toBe(true);
  expect(s.runningCount).toBe(-2);
  expect(s.bankroll).toBe(990);
});

test('after a bust the hole card is shown and counted but the dealer does not draw', () => {
  const s = run(act(run(start(['10', '6', '6', '10', '10'])), 'hit'));
  expect(s.dealer).toHaveLength(2);
  expect(s.holeRevealed).toBe(true);
  expect(s.runningCount).toBe(-1);
  expect(s.bankroll).toBe(990);
});

test('dealer hits soft 17', () => {
  const s = run(act(run(start(['10', '6', '9', 'A', '5', '6'])), 'stand'));
  expect(ranks(s.dealer)).toEqual(['6', 'A', '5', '6']);
  expect(s.bankroll).toBe(1010);
});

test('double takes one card and doubles the bet', () => {
  const p = run(start(['5', '6', '6', '10', '10', '10']));
  expect(legalMoves(p)).toContain('double');
  const s = run(act(p, 'double'));
  expect(s.hands[0].cards).toHaveLength(3);
  expect(s.bankroll).toBe(1020);
});

test('split plays two hands, allows double after split, no resplit', () => {
  let s = act(run(start(['8', '6', '8', '10', '3', '10', '2', '10'])), 'split');
  expect(s.hands.map((hand) => ranks(hand.cards))).toEqual([['8', '3'], ['8']]);
  expect(legalMoves(s)).toEqual(expect.arrayContaining(['hit', 'stand', 'double']));
  expect(legalMoves(s)).not.toContain('split');
  s = act(s, 'double');
  expect(s.active).toBe(1);
  expect(ranks(s.hands[1].cards)).toEqual(['8', '2']);
  s = run(act(s, 'stand'));
  expect(s.bankroll).toBe(1030);
});

test('split aces get one card each and 21 pays even money', () => {
  const s = run(act(run(start(['A', '6', 'A', '10', 'K', '9', '10'])), 'split'));
  expect(s.hands.map((hand) => ranks(hand.cards))).toEqual([['A', 'K'], ['A', '9']]);
  expect(s.bankroll).toBe(1020);
});

test('calls that do not apply return the same state', () => {
  const dealing = start(['5', 'K', '6', '9']);
  expect(act(dealing, 'hit')).toBe(dealing);
  const p = run(dealing);
  expect(act(p, 'split')).toBe(p);
  expect(placeBet(p, 1)).toBe(p);
  const fresh = gameFromShoe({ decks: 6, unit: 10, bankroll: 30 }, shoeOf('5', 'K', '6', '9'));
  expect(placeBet(fresh, 4)).toBe(fresh);
  expect(placeBet(fresh, 3)).toBe(fresh);
});

test('double and split are not offered when the bankroll cannot cover them', () => {
  const p = run(start(['8', '6', '8', '10'], { bankroll: 10 }));
  expect(legalMoves(p).sort()).toEqual(['hit', 'stand']);
});

test('reshuffles at 75% and restarts the count', () => {
  const g = newGame({ decks: 4, unit: 10, bankroll: 1000, seed: 1 });
  const s = nextRound({ ...g, phase: 'settled', pos: 156, runningCount: 5 });
  expect(s.pos).toBe(0);
  expect(s.runningCount).toBe(0);
  expect(s.justShuffled).toBe(true);
  expect(s.phase).toBe('bet');
  const t = nextRound({ ...g, phase: 'settled', pos: 155, runningCount: 5 });
  expect(t.runningCount).toBe(5);
  expect(t.justShuffled).toBe(false);
});

test('the session is over when one unit cannot be covered', () => {
  const g = newGame({ decks: 4, unit: 10, bankroll: 5, seed: 1 });
  expect(nextRound({ ...g, phase: 'settled' }).phase).toBe('over');
});
