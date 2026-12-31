import { gradeBets, checkCredit, overallOf, rate, smallSample } from './ratings';
import type { CheckRecord } from './session';
import { bet, blunder, check, closeCall, log, right } from './testHelpers';

const times = <T>(n: number, item: T): T[] => Array(n).fill(item);

test('a count check earns less the further off it is', () => {
  expect([0, 1, -2, 3, 4, 9].map((off) => checkCredit(check(off)))).toEqual([100, 75, 50, 25, 0, 0]);
});

test('actions: a close call costs less than a blunder, and looked-up hands do not count', () => {
  expect(rate(log({ decisions: [...times(9, right), closeCall] })).actions).toBe(95);
  expect(rate(log({ decisions: [...times(9, right), blunder] })).actions).toBe(90);
  const lookedUp = { ...blunder, lookedUp: true };
  expect(rate(log({ decisions: [...times(9, right), closeCall, lookedUp] })).actions).toBe(95);
});

test('a bet one size away gets half credit', () => {
  const credit = (units: number, expected: number[]) =>
    gradeBets(log({ bets: [bet(units, expected)] }))[0].credit;
  expect([1, 2, 4, 8].map((units) => credit(units, [4]))).toEqual([0, 50, 100, 50]);
  expect([1, 2, 4, 8].map((units) => credit(units, [2, 4]))).toEqual([50, 100, 100, 50]);
});

test('a round only asks for a raise when 1 unit would be wrong', () => {
  const kinds = gradeBets(log({ bets: [bet(1, [1]), bet(1, [1, 2]), bet(2, [2])] })).map((b) => b.kind);
  expect(kinds).toEqual(['low', 'low', 'raise']);
});

test('always betting 1 cannot score well', () => {
  expect(rate(log({ bets: [...times(8, bet(1, [1])), ...times(2, bet(1, [8]))] })).betting).toBe(50);
});

test('with no raise rounds there is no betting rating and the rest make up the overall', () => {
  const r = rate(log({ checks: [check(0)], decisions: [right], bets: times(5, bet(1, [1])) }));
  expect(r).toEqual({ overall: 100, counting: 100, actions: 100, betting: null });
});

test('a bet that fitted his wrong count is left out', () => {
  // 3 decks left: 6 is true 2, bet 2. He thought 9, which is true 3, bet 4.
  const wrong = bet(4, [2], { runningCount: 6, round: 3 });
  const excused = (checks: CheckRecord[]) => gradeBets(log({ bets: [wrong], checks }))[0].excused;
  expect(excused([check(3, { round: 3 })])).toBe(true);
  expect(excused([check(3, { round: 4 })])).toBe(true);
  expect(excused([check(3, { round: 4, shoe: 1 })])).toBe(false); // the count started again
  expect(excused([check(3, { round: 2 })])).toBe(false); // put right before this bet
  expect(excused([check(0, { round: 3 }), check(3, { round: 4 })])).toBe(false); // only the next check
  expect(excused([])).toBe(false);
  // Its only raise round is left out, so nothing is left to rate.
  expect(rate(log({ bets: [wrong], checks: [check(3, { round: 3 })] })).betting).toBeNull();
});

test('a right bet is never left out', () => {
  const b = bet(2, [2], { runningCount: 6 });
  expect(gradeBets(log({ bets: [b], checks: [check(1)] }))[0].excused).toBe(false);
});

test('overall leans towards counting and skips parts that were not rated', () => {
  expect(overallOf({ counting: 80, actions: 60, betting: 100 })).toBe(78);
  expect(overallOf({ counting: 80, actions: 60, betting: null })).toBe(73);
  expect(overallOf({ counting: 80, actions: null, betting: null })).toBe(80);
  expect(overallOf({ counting: null, actions: null, betting: null })).toBeNull();
});

test('nothing graded, nothing rated', () => {
  expect(rate(log({}))).toEqual({ overall: null, counting: null, actions: null, betting: null });
});

test('small samples', () => {
  const small = (checks: number, decisions: number, raises: number) =>
    smallSample(
      log({
        checks: times(checks, check(0)),
        decisions: times(decisions, right),
        bets: [...times(9, bet(1, [1])), ...times(raises, bet(2, [2]))],
      }),
    );
  expect(small(4, 19, 2)).toEqual({ counting: true, actions: true, betting: true });
  expect(small(5, 20, 3)).toEqual({ counting: false, actions: false, betting: false });
});
