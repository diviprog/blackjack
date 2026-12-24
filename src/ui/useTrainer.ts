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
  turnJustEnded,
  type GameState,
} from '../game/engine';
import {
  checkDue,
  planNextCheck,
  tickRound,
  type CheckRecord,
  type SessionLog,
} from '../game/session';
import type { Move } from '../game/strategy';
import type { Settings } from '../storage';
import { PACE_MS } from './format';

export interface Trainer {
  game: GameState;
  /** Non-null while the count check is open; `result` is set once he has answered. */
  check: null | { result: CheckRecord | null };
  /** For example "Basic strategy: Stand", after a wrong move. */
  note: string | null;
  /** Step 3: whether this round's bet matched the ramp. */
  betMark: 'right' | 'wrong' | null;
  /** Legal moves when it is his turn, else empty. */
  moves: Move[];
  /** Affordable bet sizes in units when a bet is needed, else empty. */
  canBet: number[];
  bet(units: number): void;
  move(m: Move): void;
  submitCount(n: number): void;
  closeCheck(): void;
  end(): void;
}

const MOVE_NAME: Record<Move, string> = {
  hit: 'Hit',
  stand: 'Stand',
  double: 'Double',
  split: 'Split',
};

/** Extra time the finished round stays on the table so the last card can be read. */
const SETTLED_PAUSE_MS = 600;
/** A second tap this soon after a move is treated as an accidental double tap. */
const DOUBLE_TAP_MS = 300;

/**
 * Drives one session: deals on a timer, records decisions and bets, and
 * opens count checks on the planned rounds.
 */
export function useTrainer(
  settings: Settings,
  onFinish: (log: SessionLog, endingBankroll: number) => void,
): Trainer {
  const [game, setGame] = useState<GameState>(() =>
    newGame({
      decks: settings.decks,
      unit: settings.unit,
      bankroll: settings.bankroll,
      seed: Date.now(),
    }),
  );
  const [check, setCheck] = useState<Trainer['check']>(null);
  // A check is due but the cover is held back so the card just dealt can be seen first.
  const [checkPending, setCheckPending] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [betMark, setBetMark] = useState<Trainer['betMark']>(null);

  // The refs hold the truth that timers and taps act on; state mirrors it for rendering.
  const gameRef = useRef(game);
  const checkOpen = useRef(false);
  const checkPendingRef = useRef(false);
  const plan = useRef(planNextCheck(Math.random));
  const log = useRef<SessionLog>({ decisions: [], bets: [], checks: [] });
  const decisionStart = useRef(0);
  const lastMoveAt = useRef(0);
  const turnEnded = useRef(false); // whether he had a turn this round and finished it
  const finished = useRef(false);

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
      if (turnJustEnded(prev, next, 'mine')) {
        turnEnded.current = true;
        if (checkDue(plan.current, 'afterPlayer', true)) queueCheck();
      } else if (prev.phase !== 'settled' && next.phase === 'settled') {
        if (checkDue(plan.current, 'roundEnd', turnEnded.current)) queueCheck();
      }
    },
    [queueCheck],
  );

  const startRound = useCallback(
    (units: number) => {
      const next = placeBet(gameRef.current, units);
      if (next === gameRef.current) return;
      plan.current = tickRound(plan.current);
      turnEnded.current = false;
      commit(next);
    },
    [commit],
  );

  const finish = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onFinish(log.current, gameRef.current.bankroll);
  }, [onFinish]);

  // The clock: one automatic step per pace interval, paused while a check is open.
  useEffect(() => {
    if (check) return;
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
        if (settings.step !== 1 && !needsCard(game)) return;
        delay = pace;
        step = () => {
          const g = gameRef.current;
          commit(needsCard(g) ? advance(g) : act(g, chartMove(g)));
        };
        break;
      case 'settled':
        delay = pace + SETTLED_PAUSE_MS;
        step = () => {
          setNote(null);
          setBetMark(null);
          commit(nextRound(gameRef.current));
        };
        break;
      default:
        finish();
        return;
    }
    const id = window.setTimeout(step, delay);
    return () => window.clearTimeout(id);
  }, [game, check, checkPending, settings.pace, settings.step, commit, startRound, finish, openCheck]);

  const bet = useCallback(
    (units: number) => {
      const g = gameRef.current;
      if (settings.step !== 3 || g.phase !== 'bet' || checkOpen.current) return;
      if (units * g.unit > g.bankroll) return;
      const left = cardsLeft(g);
      const expected = acceptableUnits(g.runningCount, left, Math.floor(g.bankroll / g.unit));
      const ok = expected.includes(units);
      log.current.bets.push({
        trueCount: trueCount(g.runningCount, Math.max(left / 52, 0.5)),
        units,
        expected,
        ok,
      });
      setBetMark(ok ? 'right' : 'wrong');
      startRound(units);
    },
    [settings.step, startRound],
  );

  const move = useCallback(
    (m: Move) => {
      const g = gameRef.current;
      if (settings.step === 1 || checkOpen.current || checkPendingRef.current) return;
      if (!legalMoves(g).includes(m)) return;
      const now = performance.now();
      if (now - lastMoveAt.current < DOUBLE_TAP_MS) return;
      lastMoveAt.current = now;
      const correct = chartMove(g);
      const { seat, hand } = g.active!;
      log.current.decisions.push({
        cards: g.seats[seat].hands[hand].cards,
        dealerUp: g.dealer[0].rank,
        chosen: m,
        correct,
        ms: Math.round(now - decisionStart.current),
        lookedUp: false,
      });
      setNote(m === correct ? null : 'Basic strategy: ' + MOVE_NAME[correct]);
      commit(act(g, m));
    },
    [settings.step, commit],
  );

  const submitCount = useCallback((n: number) => {
    if (!checkOpen.current) return;
    const result = { said: n, actual: gameRef.current.runningCount };
    log.current.checks.push(result);
    setCheck({ result });
  }, []);

  const closeCheck = useCallback(() => {
    plan.current = planNextCheck(Math.random);
    checkOpen.current = false;
    if (gameRef.current.phase === 'player') decisionStart.current = performance.now();
    setCheck(null);
  }, []);

  const waiting = check !== null || checkPending;
  return {
    game,
    check,
    note,
    betMark,
    moves: settings.step !== 1 && !waiting ? legalMoves(game) : [],
    canBet:
      settings.step === 3 && game.phase === 'bet' && !waiting
        ? [1, 2, 4, 8].filter((u) => u * game.unit <= game.bankroll)
        : [],
    bet,
    move,
    submitCount,
    closeCheck,
    end: finish,
  };
}
