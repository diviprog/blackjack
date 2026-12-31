import {
  checkDue,
  parseCountInput,
  planNextCheck,
  summarize,
  tickRound,
  type CheckPlan,
  type DecisionRecord,
  type SessionLog,
} from './session';
import { check, log } from './testHelpers';

test('summary numbers', () => {
  const played: SessionLog = {
    checks: [
      check(0, { said: 3, actual: 5 }),
      check(0, { said: -1, actual: -1 }),
      check(0, { said: 0, actual: -2 }),
    ],
    decisions: [
      { cards: [], dealerUp: '6', chosen: 'hit', correct: 'stand', ms: 2000, lookedUp: false, round: 1, canSplit: false },
      { cards: [], dealerUp: '6', chosen: 'stand', correct: 'stand', ms: 1000, lookedUp: false, round: 1, canSplit: false },
    ],
    bets: [],
    startingBankroll: 1000,
  };
  expect(summarize(played, 940)).toEqual({
    checks: 3,
    checksExact: 1,
    avgOff: 4 / 3,
    decisionPct: 50,
    avgDecisionMs: 1500,
    lookedUp: 0,
    betPct: null,
    endingBankroll: 940,
  });
});

test('an empty session summarizes without dividing by zero', () => {
  expect(summarize(log({}), 1000)).toEqual({
    checks: 0,
    checksExact: 0,
    avgOff: null,
    decisionPct: null,
    avgDecisionMs: null,
    lookedUp: 0,
    betPct: null,
    endingBankroll: 1000,
  });
});

test('check gaps run from 1 to 4 rounds', () => {
  expect(planNextCheck(() => 0).roundsLeft).toBe(1);
  expect(planNextCheck(() => 0.999).roundsLeft).toBe(4);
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

const decision = (right: boolean, ms: number, lookedUp: boolean): DecisionRecord => ({
  cards: [],
  dealerUp: '6',
  chosen: right ? 'stand' : 'hit',
  correct: 'stand',
  ms,
  lookedUp,
  round: 1,
  canSplit: false,
});

test('looked-up decisions are not scored', () => {
  const decisions = [
    decision(true, 1000, false),
    decision(false, 3000, false),
    decision(false, 9000, true),
  ];
  const s = summarize(log({ decisions }), 1000);
  expect(s).toMatchObject({ decisionPct: 50, avgDecisionMs: 2000, lookedUp: 1 });
});

test('only looked-up decisions leave nothing to score', () => {
  const s = summarize(log({ decisions: [decision(true, 900, true)] }), 1000);
  expect(s).toMatchObject({ decisionPct: null, avgDecisionMs: null, lookedUp: 1 });
});
