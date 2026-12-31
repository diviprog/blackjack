import { useCallback, useEffect, useRef, useState } from 'react';
import { acceptableUnits, trueCount } from '../game/betting';
import {
  act,
  advance,
  cardsLeft,
  chartMove,
  legalMoves,
  needsCard,
  newGame,
  nextRound,
  placeBet,
  setSeats,
  turnJustEnded,
  type GameState,
  type SeatKind,
} from '../game/engine';
import {
  initialSeating,
  seatKindsOf,
  seatRefusal,
  toggleSeat,
  trimSeating,
  type Seating,
} from '../game/seating';
import {
  checkDue,
  planNextCheck,
  tickRound,
  type CheckRecord,
  type SessionLog,
} from '../game/session';
import type { Move } from '../game/strategy';
import type { Settings } from '../storage';
import { CLEAR_MS, LAND_MS, PACE_MS } from './format';
import { reducedMotion } from './motion';

export interface Trainer {
  game: GameState;
  /** Non-null while the count check is open; `result` is set once he has answered. */
  check: null | { result: CheckRecord | null };
  /** For example "10,6 vs K: should have hit" after a wrong move, or why a seat was refused. */
  note: string | null;
  /** Step 3: whether this round's bet matched the ramp. */
  betMark: 'right' | 'wrong' | null;
  /** Legal moves when it is his turn, else empty. */
  moves: Move[];
  /** Affordable bet sizes in units when a bet is needed, else empty. */
  canBet: number[];
  /** Seats 1 to 5. `next` is set when a change is waiting for the next round. */
  seats: { kind: SeatKind; next: SeatKind | null }[];
  canTapSeats: boolean;
  chartOpen: boolean;
  canOpenChart: boolean;
  bet(units: number): void;
  move(m: Move): void;
  submitCount(n: number): void;
  closeCheck(): void;
  tapSeat(seat: number): void;
  openChart(): void;
  closeChart(): void;
  end(): void;
}

const SHOULD_HAVE: Record<Move, string> = {
  hit: 'hit',
  stand: 'stood',
  double: 'doubled',
  split: 'split',
};

/** Extra time the finished round stays on the table so the last card can be read. */
const SETTLED_PAUSE_MS = 600;
/** A second tap this soon after a move is treated as an accidental double tap. */
const DOUBLE_TAP_MS = 300;
/**
 * When a card finishes one of his hands (21, a bust, a double), his buttons stay off
 * this long after it lands, so a tap meant for that hand cannot play the next one.
 */
const HAND_OVER_MS = 800;

function isHisTurn(g: GameState): boolean {
  return g.active !== null && g.seats[g.active.seat].kind === 'mine';
}

/** Whether this step moved play on from one of his hands. */
function finishedHisHand(prev: GameState, next: GameState): boolean {
  if (!isHisTurn(prev)) return false;
  return next.active?.seat !== prev.active!.seat || next.active.hand !== prev.active!.hand;
}

function myHands(g: GameState): number {
  return g.seats.filter((seat) => seat.kind === 'mine').length;
}

function sameSeats(a: Seating, b: Seating): boolean {
  return a.mine.length === b.mine.length && a.mine.every((seat) => b.mine.includes(seat));
}

/**
 * Drives one session: deals on a timer, plays the app's seats, records his
 * decisions and bets, and opens count checks on the planned rounds.
 */
export function useTrainer(
  settings: Settings,
  onFinish: (log: SessionLog, endingBankroll: number) => void,
): Trainer {
  // Who sits where from the next round on. This round's seats are in the game itself.
  const [nextSeating, setNextSeating] = useState(() => initialSeating(settings.others));
  const [game, setGame] = useState<GameState>(() =>
    newGame({
      decks: settings.decks,
      unit: settings.unit,
      bankroll: settings.bankroll,
      seed: Date.now(),
      kinds: seatKindsOf(nextSeating),
    }),
  );
  const [check, setCheck] = useState<Trainer['check']>(null);
  // A check is due but the cover is held back so the card just dealt can be seen first.
  const [checkPending, setCheckPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [betMark, setBetMark] = useState<Trainer['betMark']>(null);
  const [chartOpen, setChartOpen] = useState(false);
  // A card is on its way or has just finished a hand, so his buttons wait.
  const [buttonsHeld, setButtonsHeld] = useState(false);

  // The refs hold the truth that timers and taps act on; state mirrors it for rendering.
  const gameRef = useRef(game);
  const seating = useRef(nextSeating);
  const nextSeatingRef = useRef(nextSeating);
  const checkOpen = useRef(false);
  const checkPendingRef = useRef(false);
  const chartOpenRef = useRef(false);
  const lookedUp = useRef(false); // his next decision this round comes after a look at the chart
  const buttonsHeldRef = useRef(false);
  const buttonsFreeAt = useRef(0);
  const buttonTimer = useRef(0);
  const plan = useRef(planNextCheck(Math.random));
  const round = useRef(0); // 1 during the first round
  const log = useRef<SessionLog>({
    decisions: [],
    bets: [],
    checks: [],
    startingBankroll: settings.bankroll,
  });
  const decisionStart = useRef(0);
  const lastMoveAt = useRef(0);
  const turnEnded = useRef(false); // whether he had a turn this round and finished it
  const finished = useRef(false);

  useEffect(() => () => window.clearTimeout(buttonTimer.current), []);

  const queueCheck = useCallback(() => {
    checkPendingRef.current = true;
    setCheckPending(true);
  }, []);

  const openCheck = useCallback(() => {
    checkPendingRef.current = false;
    setCheckPending(false);
    checkOpen.current = true;
    setCheck({ result: null });
  }, []);

  /** Applies a new game state and queues a count check if one is due at this moment. */
  const commit = useCallback(
    (next: GameState) => {
      const prev = gameRef.current;
      if (next === prev) return;
      gameRef.current = next;
      setGame(next);
      if (next.phase === 'player') decisionStart.current = performance.now();
      if (next.pos > prev.pos) {
        const still = reducedMotion();
        const wait = finishedHisHand(prev, next)
          ? (still ? 0 : LAND_MS[settings.pace]) + HAND_OVER_MS
          : still
            ? 0
            : CLEAR_MS[settings.pace];
        const now = performance.now();
        buttonsFreeAt.current = Math.max(buttonsFreeAt.current, now + wait);
        if (buttonsFreeAt.current > now) {
          buttonsHeldRef.current = true;
          setButtonsHeld(true);
          window.clearTimeout(buttonTimer.current);
          buttonTimer.current = window.setTimeout(() => {
            buttonsHeldRef.current = false;
            setButtonsHeld(false);
            decisionStart.current = performance.now();
          }, buttonsFreeAt.current - now);
        }
      }
      if (turnJustEnded(prev, next, settings.step === 1 ? 'all' : 'mine')) {
        turnEnded.current = true;
        if (checkDue(plan.current, 'afterPlayer', true)) queueCheck();
      } else if (prev.phase !== 'settled' && next.phase === 'settled') {
        if (checkDue(plan.current, 'roundEnd', turnEnded.current)) queueCheck();
      }
    },
    [queueCheck, settings.pace, settings.step],
  );

  const startRound = useCallback(
    (units: number) => {
      const next = placeBet(gameRef.current, units);
      if (next === gameRef.current) return;
      round.current += 1;
      plan.current = tickRound(plan.current);
      turnEnded.current = false;
      lookedUp.current = false;
      setNote(null);
      commit(next);
    },
    [commit],
  );

  const changeSeats = useCallback((next: Seating) => {
    nextSeatingRef.current = next;
    setNextSeating(next);
  }, []);

  /** Clears the table and seats everyone for the next round, as far as his bankroll allows. */
  const goToNextRound = useCallback(() => {
    setNote(null);
    setBetMark(null);
    const next = nextRound(gameRef.current);
    if (next.phase === 'bet') {
      changeSeats(trimSeating(nextSeatingRef.current, Math.floor(next.bankroll / next.unit)));
      seating.current = nextSeatingRef.current;
    }
    commit(setSeats(next, seatKindsOf(seating.current)));
  }, [changeSeats, commit]);

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish(log.current, gameRef.current.bankroll);
  }, [onFinish]);

  // The clock: one automatic step per pace interval, paused while a check or the chart is open.
  useEffect(() => {
    if (check || chartOpen) return;
    const pace = PACE_MS[settings.pace];
    if (checkPending) {
      // Leave the table in view for a beat, then cover it. Nothing else moves meanwhile.
      const wait = pace + (game.phase === 'settled' ? SETTLED_PAUSE_MS : 0);
      const pendingId = window.setTimeout(openCheck, wait);
      return () => window.clearTimeout(pendingId);
    }
    let delay: number;
    let step: () => void;
    switch (game.phase) {
      case 'bet':
        if (settings.step === 3) return;
        delay = 0;
        step = () => startRound(1);
        break;
      case 'dealing':
      case 'dealer':
        delay = pace;
        step = () => commit(advance(gameRef.current));
        break;
      case 'player':
        if (settings.step !== 1 && isHisTurn(game) && !needsCard(game)) return;
        delay = pace;
        step = () => {
          const g = gameRef.current;
          commit(needsCard(g) ? advance(g) : act(g, chartMove(g)));
        };
        break;
      case 'settled':
        delay = pace + SETTLED_PAUSE_MS;
        step = goToNextRound;
        break;
      default:
        finish();
        return;
    }
    const id = window.setTimeout(step, delay);
    return () => window.clearTimeout(id);
  }, [
    game,
    check,
    checkPending,
    chartOpen,
    settings.pace,
    settings.step,
    commit,
    startRound,
    goToNextRound,
    finish,
    openCheck,
  ]);

  const bet = useCallback(
    (units: number) => {
      const g = gameRef.current;
      if (settings.step !== 3 || g.phase !== 'bet') return;
      if (checkOpen.current || chartOpenRef.current) return;
      const maxUnits = Math.floor(g.bankroll / (g.unit * myHands(g)));
      if (units > maxUnits) return;
      const left = cardsLeft(g);
      const expected = acceptableUnits(g.runningCount, left, maxUnits);
      const ok = expected.includes(units);
      log.current.bets.push({
        trueCount: trueCount(g.runningCount, Math.max(left / 52, 0.5)),
        units,
        expected,
        ok,
        round: round.current + 1, // the round this bet is about to start
        shoe: g.seed,
        runningCount: g.runningCount,
        cardsLeft: left,
        maxUnits,
      });
      setBetMark(ok ? 'right' : 'wrong');
      startRound(units);
    },
    [settings.step, startRound],
  );

  const move = useCallback(
    (m: Move) => {
      const g = gameRef.current;
      if (settings.step === 1 || !isHisTurn(g)) return;
      if (checkOpen.current || checkPendingRef.current || chartOpenRef.current) return;
      if (buttonsHeldRef.current) return;
      if (!legalMoves(g).includes(m)) return;
      const now = performance.now();
      if (now - lastMoveAt.current < DOUBLE_TAP_MS) return;
      lastMoveAt.current = now;
      const correct = chartMove(g);
      const { seat, hand } = g.active!;
      const { cards } = g.seats[seat].hands[hand];
      const dealerUp = g.dealer[0].rank;
      log.current.decisions.push({
        cards,
        dealerUp,
        chosen: m,
        correct,
        ms: Math.round(now - decisionStart.current),
        lookedUp: lookedUp.current,
        round: round.current,
      });
      lookedUp.current = false;
      // Names the hand, because by now the next one may be in play.
      const ranks = cards.map((card) => card.rank).join(',');
      setNote(m === correct ? null : `${ranks} vs ${dealerUp}: should have ${SHOULD_HAVE[correct]}`);
      commit(act(g, m));
    },
    [settings.step, commit],
  );

  const submitCount = useCallback((n: number) => {
    if (!checkOpen.current) return;
    const g = gameRef.current;
    const result: CheckRecord = {
      said: n,
      actual: g.runningCount,
      round: round.current,
      shoe: g.seed,
      moment: g.phase === 'settled' ? 'roundEnd' : 'afterPlayer',
    };
    log.current.checks.push(result);
    setCheck({ result });
  }, []);

  const closeCheck = useCallback(() => {
    plan.current = planNextCheck(Math.random);
    checkOpen.current = false;
    if (gameRef.current.phase === 'player') decisionStart.current = performance.now();
    setCheck(null);
  }, []);

  const tapSeat = useCallback(
    (seat: number) => {
      const g = gameRef.current;
      if (settings.step === 1 || g.phase === 'over') return;
      if (checkOpen.current || checkPendingRef.current || chartOpenRef.current) return;
      const refusal = seatRefusal(nextSeatingRef.current, seat, g.bankroll, g.unit);
      if (refusal) {
        setNote(refusal);
        return;
      }
      const next = toggleSeat(nextSeatingRef.current, seat);
      // Back to this round's seats: also restore the order he joined them in.
      changeSeats(sameSeats(next, seating.current) ? seating.current : next);
      if (g.phase === 'bet') {
        seating.current = nextSeatingRef.current;
        commit(setSeats(g, seatKindsOf(seating.current)));
      }
    },
    [settings.step, changeSeats, commit],
  );

  const openChart = useCallback(() => {
    const { phase } = gameRef.current;
    if (phase === 'over' || checkOpen.current || checkPendingRef.current) return;
    if (phase === 'dealing' || phase === 'player' || phase === 'dealer') lookedUp.current = true;
    chartOpenRef.current = true;
    setChartOpen(true);
  }, []);

  const closeChart = useCallback(() => {
    chartOpenRef.current = false;
    setChartOpen(false);
  }, []);

  const waiting = check !== null || checkPending || chartOpen;
  const nextKinds = seatKindsOf(nextSeating);
  return {
    game,
    check,
    note,
    betMark,
    moves: settings.step !== 1 && !waiting && !buttonsHeld && isHisTurn(game) ? legalMoves(game) : [],
    canBet:
      settings.step === 3 && game.phase === 'bet' && !waiting
        ? [1, 2, 4, 8].filter((u) => u * game.unit * myHands(game) <= game.bankroll)
        : [],
    seats: game.seats.map(({ kind }, i) => ({
      kind,
      next: nextKinds[i] === kind ? null : nextKinds[i],
    })),
    canTapSeats: settings.step !== 1 && !waiting && game.phase !== 'over',
    chartOpen,
    canOpenChart: !waiting && game.phase !== 'over',
    bet,
    move,
    submitCount,
    closeCheck,
    tapSeat,
    openChart,
    closeChart,
    end: finish,
  };
}
