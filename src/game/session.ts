import type { Card, Rank } from './cards';
import type { Move } from './strategy';

export interface DecisionRecord {
  cards: Card[];
  dealerUp: Rank;
  chosen: Move;
  correct: Move;
  ms: number;
  lookedUp: boolean; // he opened the strategy chart first, so it is not scored
  round: number; // 1 for the first round
  canSplit: boolean; // whether it was played as a pair
}
export interface BetRecord {
  trueCount: number;
  units: number;
  expected: number[];
  ok: boolean;
  round: number;
  shoe: number; // changes at each reshuffle
  runningCount: number;
  cardsLeft: number;
  maxUnits: number; // what the bankroll could cover
}
export interface CheckRecord {
  said: number;
  actual: number;
  round: number;
  shoe: number;
  moment: CheckMoment;
}
export interface SessionLog {
  decisions: DecisionRecord[];
  bets: BetRecord[];
  checks: CheckRecord[];
  startingBankroll: number;
}

/** Percentages are whole numbers 0 to 100; null means nothing was recorded. */
export interface Summary {
  checks: number;
  checksExact: number;
  avgOff: number | null;
  decisionPct: number | null;
  avgDecisionMs: number | null;
  lookedUp: number; // decisions left out of the two figures above; missing in old history
  betPct: number | null;
  endingBankroll: number;
}

function pct(right: number, total: number): number | null {
  return total === 0 ? null : Math.round((right / total) * 100);
}

function mean(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

export function summarize(log: SessionLog, endingBankroll: number): Summary {
  const { checks, bets } = log;
  const decisions = log.decisions.filter((d) => !d.lookedUp);
  return {
    checks: checks.length,
    checksExact: checks.filter((c) => c.said === c.actual).length,
    avgOff: mean(checks.map((c) => Math.abs(c.said - c.actual))),
    decisionPct: pct(decisions.filter((d) => d.chosen === d.correct).length, decisions.length),
    avgDecisionMs: mean(decisions.map((d) => d.ms)),
    lookedUp: log.decisions.length - decisions.length,
    betPct: pct(bets.filter((b) => b.ok).length, bets.length),
    endingBankroll,
  };
}

export type CheckMoment = 'afterPlayer' | 'roundEnd';

/** `roundsLeft` counts rounds including the one where the check fires. */
export interface CheckPlan {
  roundsLeft: number;
  moment: CheckMoment;
}

/** The next count check: 1 to 4 rounds away, mid-round or at round end with equal chance. */
export function planNextCheck(rng: () => number): CheckPlan {
  return {
    roundsLeft: 1 + Math.floor(rng() * 4),
    moment: rng() < 0.5 ? 'afterPlayer' : 'roundEnd',
  };
}

/** Call at the start of each round. */
export function tickRound(plan: CheckPlan): CheckPlan {
  return { ...plan, roundsLeft: plan.roundsLeft - 1 };
}

/**
 * Whether the check should open now. A mid-round check falls back to round
 * end when the round had no player turn (a blackjack was dealt).
 */
export function checkDue(plan: CheckPlan, at: CheckMoment, hadPlayerPhase: boolean): boolean {
  if (plan.roundsLeft > 0) return false;
  if (at === 'afterPlayer') return plan.moment === 'afterPlayer' && hadPlayerPhase;
  return plan.moment === 'roundEnd' || !hadPlayerPhase;
}

/** A whole number, optionally signed; anything else is null. */
export function parseCountInput(text: string): number | null {
  const t = text.trim();
  return /^[+-]?\d+$/.test(t) ? Number(t) : null;
}
