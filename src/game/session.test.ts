import {
  checkDue,
  parseCountInput,
  planNextCheck,
  summarize,
  tickRound,
  type CheckPlan,
  type SessionLog,
} from './session';

test('summary numbers', () => {
  const log: SessionLog = {
    checks: [
      { said: 3, actual: 5 },
      { said: -1, actual: -1 },
      { said: 0, actual: -2 },
    ],
    decisions: [
      { cards: [], dealerUp: '6', chosen: 'hit', correct: 'stand', ms: 2000 },
      { cards: [], dealerUp: '6', chosen: 'stand', correct: 'stand', ms: 1000 },
    ],
    bets: [],
  };
  expect(summarize(log, 940)).toEqual({
    checks: 3,
    checksExact: 1,
    avgOff: 4 / 3,
    decisionPct: 50,
    avgDecisionMs: 1500,
    betPct: null,
    endingBankroll: 940,
  });
});

test('an empty session summarizes without dividing by zero', () => {
  expect(summarize({ checks: [], decisions: [], bets: [] }, 1000)).toEqual({
    checks: 0,
    checksExact: 0,
    avgOff: null,
    decisionPct: null,
    avgDecisionMs: null,
    betPct: null,
    endingBankroll: 1000,
  });
});

test('check gaps run from 3 to 8 rounds', () => {
  expect(planNextCheck(() => 0).roundsLeft).toBe(3);
  expect(planNextCheck(() => 0.999).roundsLeft).toBe(8);
});

test('a check fires in the planned round at the planned moment', () => {
  let plan: CheckPlan = { roundsLeft: 3, moment: 'afterPlayer' };
  plan = tickRound(tickRound(plan));
  expect(checkDue(plan, 'afterPlayer', true)).toBe(false); // round 2
  plan = tickRound(plan);
  expect(checkDue(plan, 'afterPlayer', true)).toBe(true); // round 3
  expect(checkDue(plan, 'roundEnd', true)).toBe(false);
});

test('a mid-round check falls back to round end when there was no player turn', () => {
  const plan: CheckPlan = { roundsLeft: 0, moment: 'afterPlayer' };
  expect(checkDue(plan, 'roundEnd', false)).toBe(true);
});

test('count input', () => {
  expect(parseCountInput('3')).toBe(3);
  expect(parseCountInput('-12')).toBe(-12);
  expect(parseCountInput('+4')).toBe(4);
  expect(parseCountInput(' 0 ')).toBe(0);
  for (const bad of ['', '-', '+', '3.5', 'abc', '1e2']) expect(parseCountInput(bad)).toBeNull();
});
