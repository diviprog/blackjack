import { buildShoe, hiLo, shuffle, type Card } from './cards';
import { handTotal, isBlackjack, isPair } from './hand';
import { basicStrategy, type Move } from './strategy';

export type Phase = 'bet' | 'dealing' | 'player' | 'dealer' | 'settled' | 'over';

export interface PlayerHand {
  cards: Card[];
  bet: number; // dollars
  done: boolean;
  fromSplit: boolean;
}

export type SeatKind = 'mine' | 'app' | 'empty';

/** One of the five places at the table. Hands the app plays have a bet of 0. */
export interface Seat {
  kind: SeatKind;
  hands: PlayerHand[]; // two after a split
}

export interface GameState {
  decks: 4 | 6 | 8;
  unit: number; // dollars per unit
  shoe: Card[];
  pos: number; // index of the next card
  seed: number; // bumped by 1 at each reshuffle
  runningCount: number; // face-up cards since the last shuffle
  bankroll: number; // changes only when a round settles
  phase: Phase;
  seats: Seat[]; // seats 1 to 5; seat 1 is on the player's right and is dealt first
  active: { seat: number; hand: number } | null; // set during 'player'
  dealer: Card[]; // dealer[1] is the hole card
  holeRevealed: boolean;
  justShuffled: boolean; // true for the round that follows a reshuffle
  lastNet: number | null; // dollars won or lost over all his hands in the round just settled
}

const BET_UNITS = [1, 2, 4, 8];
const RESHUFFLE_AT = 0.75;

const ONLY_HIM: SeatKind[] = ['empty', 'empty', 'mine', 'empty', 'empty'];

type Opts = { decks: 4 | 6 | 8; unit: number; bankroll: number; kinds?: SeatKind[] };

export function newGame(opts: Opts & { seed: number }): GameState {
  return { ...gameFromShoe(opts, shuffle(buildShoe(opts.decks), opts.seed)), seed: opts.seed };
}

/** A game on a shoe in a known order. Used by tests. */
export function gameFromShoe(opts: Opts, shoe: Card[]): GameState {
  return {
    decks: opts.decks,
    unit: opts.unit,
    shoe,
    pos: 0,
    seed: 0,
    runningCount: 0,
    bankroll: opts.bankroll,
    phase: 'bet',
    seats: (opts.kinds ?? ONLY_HIM).map((kind) => ({ kind, hands: [] })),
    active: null,
    dealer: [],
    holeRevealed: false,
    justShuffled: false,
    lastNet: null,
  };
}

export function cardsLeft(s: GameState): number {
  return s.shoe.length - s.pos;
}

/** Changes who sits where. Only possible between rounds. */
export function setSeats(s: GameState, kinds: SeatKind[]): GameState {
  if (s.phase !== 'bet') return s;
  return { ...s, seats: kinds.map((kind) => ({ kind, hands: [] })) };
}

/** Bankroll not already tied up in this round's bets. */
function available(s: GameState): number {
  const bets = s.seats.flatMap((seat) => seat.hands).map((hand) => hand.bet);
  return s.bankroll - bets.reduce((sum, bet) => sum + bet, 0);
}

/** Puts `units` on each of his seats and starts the deal. */
export function placeBet(s: GameState, units: number): GameState {
  if (s.phase !== 'bet' || !BET_UNITS.includes(units)) return s;
  const bet = units * s.unit;
  if (bet * s.seats.filter((seat) => seat.kind === 'mine').length > s.bankroll) return s;
  return {
    ...s,
    phase: 'dealing',
    seats: s.seats.map((seat) => ({
      ...seat,
      hands:
        seat.kind === 'empty'
          ? []
          : [{ cards: [], bet: seat.kind === 'mine' ? bet : 0, done: false, fromSplit: false }],
    })),
  };
}

/** Takes the next card from the shoe. Face-up cards are counted. */
function draw(s: GameState, faceUp: boolean): { card: Card; s: GameState } {
  const card = s.shoe[s.pos];
  return {
    card,
    s: { ...s, pos: s.pos + 1, runningCount: s.runningCount + (faceUp ? hiLo(card.rank) : 0) },
  };
}

function setHand(
  s: GameState,
  seat: number,
  hand: number,
  change: Partial<PlayerHand>,
): GameState {
  return {
    ...s,
    seats: s.seats.map((st, i) =>
      i === seat
        ? { ...st, hands: st.hands.map((hd, j) => (j === hand ? { ...hd, ...change } : hd)) }
        : st,
    ),
  };
}

function dealToHand(s: GameState, seat: number, hand: number): GameState {
  const { card, s: next } = draw(s, true);
  return setHand(next, seat, hand, { cards: [...s.seats[seat].hands[hand].cards, card] });
}

function dealToDealer(s: GameState, faceUp: boolean): GameState {
  const { card, s: next } = draw(s, faceUp);
  return { ...next, dealer: [...next.dealer, card] };
}

/** A blackjack from the deal; 21 on a split hand is not one. */
function isNatural(hand: PlayerHand): boolean {
  return !hand.fromSplit && isBlackjack(hand.cards);
}

function isBust(hand: PlayerHand): boolean {
  return handTotal(hand.cards).total > 21;
}

/** True when the active hand was just split and is waiting for its second card. */
export function needsCard(s: GameState): boolean {
  if (s.phase !== 'player' || !s.active) return false;
  return s.seats[s.active.seat].hands[s.active.hand].cards.length === 1;
}

/** The next automatic step. It turns or draws exactly one card. */
export function advance(s: GameState): GameState {
  if (s.phase === 'dealing') return advanceDeal(s);
  if (s.phase === 'dealer') return advanceDealer(s);
  if (needsCard(s)) return fillSplitHand(s);
  return s;
}

function advanceDeal(s: GameState): GameState {
  const pass = s.dealer.length; // the dealer is last in each of the two passes
  const seat = s.seats.findIndex((st) => st.hands.length > 0 && st.hands[0].cards.length === pass);
  if (seat >= 0) return dealToHand(s, seat, 0);
  if (pass === 0) return dealToDealer(s, true);
  const next = dealToDealer(s, false);
  // The dealer peeks: a dealer blackjack ends the round before anyone acts.
  if (isBlackjack(next.dealer)) return { ...next, phase: 'dealer' };
  return moveOn({
    ...next,
    phase: 'player',
    seats: next.seats.map((st) => ({
      ...st,
      hands: st.hands.map((hand) => ({ ...hand, done: isNatural(hand) })),
    })),
  });
}

function fillSplitHand(s: GameState): GameState {
  const { seat, hand } = s.active!;
  const next = dealToHand(s, seat, hand);
  const { cards } = next.seats[seat].hands[hand];
  // Split aces get one card each and no further decisions.
  const done = cards[0].rank === 'A' || handTotal(cards).total === 21;
  return done ? moveOn(setHand(next, seat, hand, { done: true })) : next;
}

function dealerMustDraw(s: GameState): boolean {
  if (isBlackjack(s.dealer)) return false;
  const hands = s.seats.flatMap((seat) => seat.hands);
  if (hands.every((hand) => isBust(hand) || isNatural(hand))) return false;
  const { total, soft } = handTotal(s.dealer);
  return total < 17 || (total === 17 && soft);
}

function advanceDealer(s: GameState): GameState {
  let next: GameState;
  if (!s.holeRevealed) {
    next = {
      ...s,
      holeRevealed: true,
      runningCount: s.runningCount + hiLo(s.dealer[1].rank),
    };
  } else {
    next = dealToDealer(s, true);
  }
  return dealerMustDraw(next) ? next : settle(next);
}

export type Outcome = 'won' | 'lost' | 'push' | 'blackjack' | 'bust';

function result(hand: PlayerHand, dealerCards: Card[]): Outcome {
  if (isBust(hand)) return 'bust';
  if (isNatural(hand)) return isBlackjack(dealerCards) ? 'push' : 'blackjack';
  if (isBlackjack(dealerCards)) return 'lost';
  const total = handTotal(hand.cards).total;
  const dealer = handTotal(dealerCards).total;
  if (dealer > 21 || total > dealer) return 'won';
  return total < dealer ? 'lost' : 'push';
}

const PAYS: Record<Outcome, number> = { won: 1, lost: -1, push: 0, blackjack: 1.5, bust: -1 };

function settle(s: GameState): GameState {
  const net = s.seats
    .flatMap((seat) => seat.hands)
    .reduce((sum, hand) => sum + hand.bet * PAYS[result(hand, s.dealer)], 0);
  return { ...s, bankroll: s.bankroll + net, lastNet: net, phase: 'settled' };
}

/** How a hand came out: a bust shows at once, anything else when the round settles. */
export function outcome(s: GameState, seat: number, hand: number): Outcome | null {
  const hd = s.seats[seat].hands[hand];
  if (!hd || hd.cards.length === 0) return null;
  return isBust(hd) || s.phase === 'settled' ? result(hd, s.dealer) : null;
}

export function legalMoves(s: GameState): Move[] {
  if (s.phase !== 'player' || !s.active || needsCard(s)) return [];
  const seat = s.seats[s.active.seat];
  const hand = seat.hands[s.active.hand];
  const moves: Move[] = ['hit', 'stand'];
  const canAfford = available(s) >= hand.bet;
  if (hand.cards.length === 2 && canAfford) moves.push('double');
  if (seat.hands.length === 1 && isPair(hand.cards) && canAfford) moves.push('split');
  return moves;
}

/** The basic strategy move for the active hand, given what it may do. */
export function chartMove(s: GameState): Move {
  const { seat, hand } = s.active!;
  const legal = legalMoves(s);
  return basicStrategy(s.seats[seat].hands[hand].cards, s.dealer[0].rank, {
    double: legal.includes('double'),
    split: legal.includes('split'),
  });
}

/** Plays a move for the active hand. It draws at most one card; see `needsCard` for splits. */
export function act(s: GameState, move: Move): GameState {
  if (!legalMoves(s).includes(move)) return s;
  const { seat, hand } = s.active!;
  const current = s.seats[seat].hands[hand];
  if (move === 'split') {
    const half = { bet: current.bet, done: false, fromSplit: true };
    const hands = current.cards.map((card) => ({ ...half, cards: [card] }));
    return { ...s, seats: s.seats.map((st, i) => (i === seat ? { ...st, hands } : st)) };
  }
  let next = s;
  if (move === 'double') next = setHand(next, seat, hand, { bet: current.bet * 2 });
  if (move !== 'stand') next = dealToHand(next, seat, hand);
  const stillPlaying =
    move === 'hit' && handTotal(next.seats[seat].hands[hand].cards).total < 21;
  return stillPlaying ? next : moveOn(setHand(next, seat, hand, { done: true }));
}

/** Makes the first unfinished hand active, or passes to the dealer when there is none. */
function moveOn(s: GameState): GameState {
  for (let seat = 0; seat < s.seats.length; seat++) {
    const hand = s.seats[seat].hands.findIndex((hd) => !hd.done);
    if (hand >= 0) return { ...s, active: { seat, hand } };
  }
  return { ...s, active: null, phase: 'dealer' };
}

/** Whether this step finished the last hand still to play, among his seats or all of them. */
export function turnJustEnded(prev: GameState, next: GameState, who: 'mine' | 'all'): boolean {
  const unfinished = (s: GameState) =>
    s.seats.some(
      (seat) => (who === 'all' || seat.kind === 'mine') && seat.hands.some((hand) => !hand.done),
    );
  return prev.phase === 'player' && unfinished(prev) && !unfinished(next);
}

export function nextRound(s: GameState): GameState {
  if (s.phase !== 'settled') return s;
  let next: GameState = {
    ...s,
    seats: s.seats.map((seat) => ({ ...seat, hands: [] })),
    active: null,
    dealer: [],
    holeRevealed: false,
    justShuffled: false,
    phase: s.bankroll < s.unit ? 'over' : 'bet',
  };
  if (next.pos >= RESHUFFLE_AT * next.shoe.length) {
    const seed = next.seed + 1;
    next = {
      ...next,
      seed,
      shoe: shuffle(buildShoe(next.decks), seed),
      pos: 0,
      runningCount: 0,
      justShuffled: true,
    };
  }
  return next;
}
