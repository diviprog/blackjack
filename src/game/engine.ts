import { buildShoe, hiLo, shuffle, type Card } from './cards';
import { handTotal, isBlackjack, isPair } from './hand';
import type { Move } from './strategy';

export type Phase = 'bet' | 'dealing' | 'player' | 'dealer' | 'settled' | 'over';

export interface PlayerHand {
  cards: Card[];
  bet: number; // dollars
  done: boolean;
  fromSplit: boolean;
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
  hands: PlayerHand[];
  active: number; // index into hands during 'player'
  dealer: Card[]; // dealer[1] is the hole card
  holeRevealed: boolean;
  hadPlayerPhase: boolean; // true once this round reached 'player'
  justShuffled: boolean; // true for the round that follows a reshuffle
  lastNet: number | null; // dollars won or lost in the round just settled
}

const BET_UNITS = [1, 2, 4, 8];
const RESHUFFLE_AT = 0.75;

type Opts = { decks: 4 | 6 | 8; unit: number; bankroll: number };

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
    hands: [],
    active: 0,
    dealer: [],
    holeRevealed: false,
    hadPlayerPhase: false,
    justShuffled: false,
    lastNet: null,
  };
}

export function cardsLeft(s: GameState): number {
  return s.shoe.length - s.pos;
}

/** Bankroll not already tied up in this round's bets. */
function available(s: GameState): number {
  return s.bankroll - s.hands.reduce((sum, hand) => sum + hand.bet, 0);
}

export function placeBet(s: GameState, units: number): GameState {
  if (s.phase !== 'bet' || !BET_UNITS.includes(units)) return s;
  const bet = units * s.unit;
  if (bet > s.bankroll) return s;
  return {
    ...s,
    phase: 'dealing',
    hands: [{ cards: [], bet, done: false, fromSplit: false }],
    active: 0,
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

function dealToHand(s: GameState, index: number): GameState {
  const { card, s: next } = draw(s, true);
  const hands = next.hands.map((hand, i) =>
    i === index ? { ...hand, cards: [...hand.cards, card] } : hand,
  );
  return { ...next, hands };
}

function dealToDealer(s: GameState, faceUp: boolean): GameState {
  const { card, s: next } = draw(s, faceUp);
  return { ...next, dealer: [...next.dealer, card] };
}

function setHand(s: GameState, index: number, change: Partial<PlayerHand>): GameState {
  return { ...s, hands: s.hands.map((hand, i) => (i === index ? { ...hand, ...change } : hand)) };
}

function hasNatural(s: GameState): boolean {
  return s.hands.length === 1 && !s.hands[0].fromSplit && isBlackjack(s.hands[0].cards);
}

export function advance(s: GameState): GameState {
  if (s.phase === 'dealing') return advanceDeal(s);
  if (s.phase === 'dealer') return advanceDealer(s);
  return s;
}

function advanceDeal(s: GameState): GameState {
  const dealt = s.hands[0].cards.length + s.dealer.length;
  if (dealt === 0 || dealt === 2) return dealToHand(s, 0);
  if (dealt === 1) return dealToDealer(s, true);
  const next = dealToDealer(s, false);
  // The dealer peeks: a blackjack on either side ends the round before the player acts.
  if (isBlackjack(next.dealer) || hasNatural(next)) return { ...next, phase: 'dealer' };
  return { ...next, phase: 'player', hadPlayerPhase: true };
}

function dealerMustDraw(s: GameState): boolean {
  if (isBlackjack(s.dealer) || hasNatural(s)) return false;
  if (s.hands.every((hand) => handTotal(hand.cards).total > 21)) return false;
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

function settle(s: GameState): GameState {
  const dealer = handTotal(s.dealer).total;
  const dealerNatural = isBlackjack(s.dealer);
  const playerNatural = hasNatural(s);
  let net = 0;
  for (const hand of s.hands) {
    const total = handTotal(hand.cards).total;
    if (total > 21) net -= hand.bet;
    else if (playerNatural) net += dealerNatural ? 0 : hand.bet * 1.5;
    else if (dealerNatural) net -= hand.bet;
    else if (dealer > 21 || total > dealer) net += hand.bet;
    else if (total < dealer) net -= hand.bet;
  }
  return { ...s, bankroll: s.bankroll + net, lastNet: net, phase: 'settled' };
}

export function legalMoves(s: GameState): Move[] {
  if (s.phase !== 'player') return [];
  const hand = s.hands[s.active];
  const moves: Move[] = ['hit', 'stand'];
  const canAfford = available(s) >= hand.bet;
  if (hand.cards.length === 2 && canAfford) moves.push('double');
  if (s.hands.length === 1 && isPair(hand.cards) && canAfford) moves.push('split');
  return moves;
}

export function act(s: GameState, move: Move): GameState {
  if (!legalMoves(s).includes(move)) return s;
  const i = s.active;
  let next = s;
  if (move === 'stand') {
    next = setHand(s, i, { done: true });
  } else if (move === 'hit') {
    next = dealToHand(s, i);
    if (handTotal(next.hands[i].cards).total >= 21) next = setHand(next, i, { done: true });
  } else if (move === 'double') {
    next = dealToHand(setHand(s, i, { bet: s.hands[i].bet * 2 }), i);
    next = setHand(next, i, { done: true });
  } else {
    const [first, second] = s.hands[0].cards;
    const half = { bet: s.hands[0].bet, done: false, fromSplit: true };
    next = { ...s, hands: [{ ...half, cards: [first] }, { ...half, cards: [second] }] };
    next = dealToHand(next, 0);
    if (first.rank === 'A') {
      // Split aces get one card each and no further decisions.
      next = dealToHand(next, 1);
      next = setHand(setHand(next, 0, { done: true }), 1, { done: true });
    } else if (handTotal(next.hands[0].cards).total === 21) {
      next = setHand(next, 0, { done: true });
    }
  }
  return moveOn(next);
}

/** Moves to the next unfinished hand, or to the dealer when every hand is done. */
function moveOn(s: GameState): GameState {
  let next = s;
  while (next.hands[next.active].done) {
    const i = next.active + 1;
    if (i >= next.hands.length) return { ...next, phase: 'dealer' };
    next = { ...next, active: i };
    if (next.hands[i].cards.length === 1) {
      next = dealToHand(next, i);
      if (handTotal(next.hands[i].cards).total === 21) next = setHand(next, i, { done: true });
    }
  }
  return next;
}

export function nextRound(s: GameState): GameState {
  if (s.phase !== 'settled') return s;
  let next: GameState = {
    ...s,
    hands: [],
    active: 0,
    dealer: [],
    holeRevealed: false,
    hadPlayerPhase: false,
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
