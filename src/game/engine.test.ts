import type { Card, Rank } from './cards';
import {
  act,
  advance,
  gameFromShoe,
  legalMoves,
  needsCard,
  newGame,
  nextRound,
  outcome,
  placeBet,
  chartMove,
  setSeats,
  turnJustEnded,
  type GameState,
} from './engine';
import { h, seatKinds } from './testHelpers';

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
  while (s.phase === 'dealing' || s.phase === 'dealer' || needsCard(s)) {
    s = advance(s);
    if (++guard > 50) throw new Error('advance did not finish');
  }
  return s;
}

const ranks = (cards: Card[]) => cards.map((c) => c.rank);

test('deals in order and counts only face-up cards', () => {
  const s = run(start(['5', 'K', '6', '9']));
  expect(s.phase).toBe('player');
  expect(ranks(s.seats[2].hands[0].cards)).toEqual(['5', '6']);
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
  expect(s.seats[2].hands[0].cards).toHaveLength(3);
  expect(s.bankroll).toBe(1020);
});

test('split plays two hands, allows double after split, no resplit', () => {
  let s = advance(act(run(start(['8', '6', '8', '10', '3', '10', '2', '10'])), 'split'));
  expect(s.seats[2].hands.map((hand) => ranks(hand.cards))).toEqual([['8', '3'], ['8']]);
  expect(legalMoves(s)).toEqual(expect.arrayContaining(['hit', 'stand', 'double']));
  expect(legalMoves(s)).not.toContain('split');
  s = advance(act(s, 'double'));
  expect(s.active).toEqual({ seat: 2, hand: 1 });
  expect(ranks(s.seats[2].hands[1].cards)).toEqual(['8', '2']);
  s = run(act(s, 'stand'));
  expect(s.bankroll).toBe(1030);
});

test('split aces get one card each and 21 pays even money', () => {
  const s = run(act(run(start(['A', '6', 'A', '10', 'K', '9', '10'])), 'split'));
  expect(s.seats[2].hands.map((hand) => ranks(hand.cards))).toEqual([['A', 'K'], ['A', '9']]);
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

/** A game with the given seats, dealt up to the first decision. */
function table(
  seats: string,
  shoe: Rank[],
  opts: { bankroll?: number; units?: number } = {},
): GameState {
  const g = gameFromShoe(
    { decks: 6, unit: 10, bankroll: opts.bankroll ?? 1000, kinds: seatKinds(seats) },
    shoeOf(...shoe),
  );
  return run(placeBet(g, opts.units ?? 1));
}

test('deals right to left, then the dealer', () => {
  const s = table('-ama-', ['2', '3', '4', 'K', '5', '6', '7', '9']);
  expect(s.seats.map((seat) => seat.hands.map((hand) => ranks(hand.cards)))).toEqual([
    [],
    [['2', '5']],
    [['3', '6']],
    [['4', '7']],
    [],
  ]);
  expect(ranks(s.dealer)).toEqual(['K', '9']);
  expect(s.runningCount).toBe(4);
  expect(s.active).toEqual({ seat: 1, hand: 0 });
});

test('a dealt blackjack waits while others play', () => {
  let s = table('-ama-', ['10', 'A', '9', '7', '8', 'K', '9', 'K']);
  s = act(s, 'stand');
  expect(s.active).toEqual({ seat: 3, hand: 0 });
  s = run(act(s, 'stand'));
  expect(s.bankroll).toBe(1015);
  expect(outcome(s, 2, 0)).toBe('blackjack');
});

test('dealer draws for an app hand after his bust', () => {
  let s = table('-am--', ['10', '10', '10', '8', '6', '6', 'K', '5']);
  s = act(act(s, 'stand'), 'hit');
  expect(outcome(s, 2, 0)).toBe('bust');
  s = run(s);
  expect(s.dealer).toHaveLength(3);
  expect(s.bankroll).toBe(990);
});

test('dealer does not draw against only a blackjack and a bust', () => {
  const s = run(act(table('-am--', ['10', 'A', '9', '6', 'K', '7', 'K']), 'hit'));
  expect(s.dealer).toHaveLength(2);
  expect(s.holeRevealed).toBe(true);
  expect(s.bankroll).toBe(1015);
});

test('dealer blackjack ends the round for everyone', () => {
  const s = table('-am--', ['10', '10', 'A', '8', '9', 'K']);
  expect(s.phase).toBe('settled');
  expect(s.bankroll).toBe(990);
});

test('bankroll moves once by the total of his hands', () => {
  let s = table('-mm--', ['10', '10', '10', 'K', '8', '8'], { units: 2 });
  s = act(act(s, 'stand'), 'stand');
  expect(s.bankroll).toBe(1000);
  expect(outcome(s, 1, 0)).toBeNull();
  s = run(s);
  expect(s.bankroll).toBe(1020);
  expect([outcome(s, 1, 0), outcome(s, 2, 0)]).toEqual(['won', 'push']);
});

test('a bet must cover all his hands', () => {
  const g = gameFromShoe(
    { decks: 6, unit: 10, bankroll: 30, kinds: seatKinds('-mm--') },
    shoeOf('5', '6'),
  );
  expect(placeBet(g, 2)).toBe(g);
  expect(placeBet(g, 1).phase).toBe('dealing');
});

test('doubling uses money the next hand then lacks', () => {
  let s = table('-mm--', ['5', '6', '10', '6', '5', '7', '2'], { bankroll: 30 });
  expect(legalMoves(s)).toContain('double');
  s = act(s, 'double');
  expect(s.active).toEqual({ seat: 2, hand: 0 });
  expect(legalMoves(s)).toEqual(['hit', 'stand']);
});

test('split draws one card at a time', () => {
  let s = table('--m--', ['8', '6', '8', '10', '3', 'K', '10', '10']);
  const step = (next: GameState) => {
    expect(next.pos - s.pos).toBeLessThanOrEqual(1);
    s = next;
  };
  step(act(s, 'split'));
  expect(needsCard(s)).toBe(true);
  expect(legalMoves(s)).toEqual([]);
  step(advance(s));
  step(act(s, 'double'));
  expect(s.active).toEqual({ seat: 2, hand: 1 });
  step(advance(s));
  step(act(s, 'stand'));
  expect(run(s).bankroll).toBe(1030);
});

test('split aces draw one card at a time and then the dealer plays', () => {
  let s = act(table('--m--', ['A', '6', 'A', '10', 'K', '5', '10']), 'split');
  s = advance(s);
  expect(s.phase).toBe('player');
  s = advance(s);
  expect(s.phase).toBe('dealer');
  expect(s.seats[2].hands.map((hand) => hand.cards.length)).toEqual([2, 2]);
});

test('app seats play the chart without money', () => {
  let s = table('-am--', ['8', '10', '6', '8', '10', '10', '10', '10', '5']);
  expect(chartMove(s)).toBe('split');
  while (s.phase === 'player') s = needsCard(s) ? advance(s) : act(s, chartMove(s));
  expect(s.seats[1].hands.map((hand) => hand.bet)).toEqual([0, 0]);
  s = run(s);
  // Dealer 21 beats both app hands and his 20: only his 1 unit is lost.
  expect(s.bankroll).toBe(990);
});

test("his turn can end before the app's", () => {
  const before = table('-ma--', ['10', '10', '10', '9', '9', '8']);
  const after = act(before, 'stand');
  expect(turnJustEnded(before, after, 'mine')).toBe(true);
  expect(turnJustEnded(before, after, 'all')).toBe(false);
  const last = act(after, 'stand');
  expect(turnJustEnded(after, last, 'mine')).toBe(false);
  expect(turnJustEnded(after, last, 'all')).toBe(true);
});

test('seats change only between rounds', () => {
  const g = newGame({ decks: 4, unit: 10, bankroll: 1000, seed: 1 });
  const changed = setSeats(g, seatKinds('am-m-'));
  expect(changed.seats.map((seat) => seat.kind)).toEqual(seatKinds('am-m-'));
  const dealing = placeBet(g, 1);
  expect(setSeats(dealing, seatKinds('am-m-'))).toBe(dealing);
});
