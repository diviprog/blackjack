import { acceptableUnits } from './betting';
import { gradeMove, type Grade } from './moveCost';
import type { BetRecord, CheckRecord, DecisionRecord, SessionLog } from './session';

/** Whole percentages; null means nothing was graded. */
export interface Ratings {
  overall: number | null;
  counting: number | null;
  actions: number | null;
  betting: number | null;
}

export interface GradedBet {
  bet: BetRecord;
  kind: 'raise' | 'low'; // whether the count called for more than 1 unit
  credit: number;
  excused: boolean; // wrong, but right for the count he had, so it is not rated
}

/** How much each part counts towards the overall rating. */
export const WEIGHTS = { counting: 50, actions: 30, betting: 20 } as const;

const MOVE_CREDIT: Record<Grade, number> = { right: 100, 'close call': 50, mistake: 25, blunder: 0 };
const SIZES = [1, 2, 4, 8];

function mean(values: number[]): number | null {
  return values.length === 0 ? null : values.reduce((a, b) => a + b, 0) / values.length;
}

export function checkCredit(c: CheckRecord): number {
  return Math.max(0, 100 - 25 * Math.abs(c.said - c.actual));
}

export function moveCredit(d: DecisionRecord): number {
  return MOVE_CREDIT[gradeMove(d)];
}

function betCredit(b: BetRecord): number {
  const steps = b.expected.map((e) => Math.abs(SIZES.indexOf(e) - SIZES.indexOf(b.units)));
  return Math.max(0, 100 - 50 * Math.min(...steps));
}

/**
 * Whether a wrong bet was right for the count he had in his head, going by how far
 * off he was at the next check. Each check tells him the true count and each new
 * shoe starts it again, so nothing beyond those says anything about this bet.
 */
function fittedHisCount(b: BetRecord, checks: CheckRecord[]): boolean {
  const next = checks.find((c) => c.round >= b.round);
  if (b.ok || !next || next.shoe !== b.shoe || next.said === next.actual) return false;
  const hisCount = b.runningCount + next.said - next.actual;
  return acceptableUnits(hisCount, b.cardsLeft, b.maxUnits).includes(b.units);
}

export function gradeBets(log: SessionLog): GradedBet[] {
  return log.bets.map((bet) => ({
    bet,
    kind: bet.expected.includes(1) ? 'low' : 'raise',
    credit: betCredit(bet),
    excused: fittedHisCount(bet, log.checks),
  }));
}

/** The three parts before rounding. */
export function rateParts(log: SessionLog): Omit<Ratings, 'overall'> {
  const bets = gradeBets(log).filter((b) => !b.excused);
  const raise = mean(bets.filter((b) => b.kind === 'raise').map((b) => b.credit));
  const low = mean(bets.filter((b) => b.kind === 'low').map((b) => b.credit));
  return {
    counting: mean(log.checks.map(checkCredit)),
    actions: mean(log.decisions.filter((d) => !d.lookedUp).map(moveCredit)),
    // Staying low is half the rating at most: without a raise round it proves nothing.
    betting: raise === null || low === null ? raise : (raise + low) / 2,
  };
}

export function overallOf(parts: Omit<Ratings, 'overall'>): number | null {
  const rated = (['counting', 'actions', 'betting'] as const).filter((p) => parts[p] !== null);
  if (rated.length === 0) return null;
  const weight = rated.reduce((sum, p) => sum + WEIGHTS[p], 0);
  return Math.round(rated.reduce((sum, p) => sum + WEIGHTS[p] * parts[p]!, 0) / weight);
}

export function rate(log: SessionLog): Ratings {
  const parts = rateParts(log);
  const whole = (n: number | null) => (n === null ? null : Math.round(n));
  return {
    overall: overallOf(parts),
    counting: whole(parts.counting),
    actions: whole(parts.actions),
    betting: whole(parts.betting),
  };
}

/** Which ratings rest on too little play to mean much. */
export function smallSample(log: SessionLog): { counting: boolean; actions: boolean; betting: boolean } {
  return {
    counting: log.checks.length < 5,
    actions: log.decisions.filter((d) => !d.lookedUp).length < 20,
    betting: gradeBets(log).filter((b) => b.kind === 'raise' && !b.excused).length < 3,
  };
}
