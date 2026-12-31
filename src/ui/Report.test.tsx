// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach } from 'vitest';
import type { SessionLog } from '../game/session';
import { bet, blunder, check, closeCall, log, right } from '../game/testHelpers';
import type { HistoryEntry } from '../storage';
import Report from './Report';

afterEach(cleanup);

const show = (step: 1 | 2 | 3, played: SessionLog, previous: HistoryEntry[] = []) => {
  const view = render(<Report step={step} log={played} endingBankroll={1040} previous={previous} />);
  const headings = view.getAllByRole('heading', { level: 2 }).map((el) => el.textContent);
  const section = (name: string) =>
    view.getByRole('heading', { level: 2, name }).closest('section')!.textContent!;
  return { ...view, headings, section };
};
const past = (counting: number, step: 1 | 2 | 3 = 1): HistoryEntry =>
  ({
    date: '2026-12-29T10:00:00Z',
    step,
    decks: 6,
    ratings: { overall: counting, counting, actions: null, betting: null },
  }) as HistoryEntry;

test('sections, in order, for each step', () => {
  const played = log({ checks: [check(0)], decisions: [right], bets: [bet(1, [1])] });
  expect(show(3, played).headings).toEqual([
    'Practise next',
    'Ratings',
    'Counting',
    'Actions',
    'Betting',
    'Bankroll',
    'How this is scored',
  ]);
  cleanup();
  expect(show(2, played).headings).not.toContain('Betting');
  cleanup();
  const first = show(1, played).headings;
  expect(first).not.toContain('Actions');
  expect(first).not.toContain('Betting');
});

test('ratings show the change from the last five sessions of the same step', () => {
  const played = log({ checks: [check(0), check(0), check(0), check(2)] }); // 87.5
  const previous = [past(80), past(80), past(10, 3), past(84), past(84), past(82), past(0)];
  expect(show(1, played, previous).section('Ratings')).toContain('88%+6');
  cleanup();
  expect(show(1, played).section('Ratings')).not.toMatch(/[+-]\d/);
});

test('small samples and missing raise rounds are explained', () => {
  const s = show(3, log({ checks: [check(0)], decisions: [right], bets: [bet(1, [1])] }));
  expect(s.section('Ratings')).toContain('small sample');
  expect(s.section('Ratings')).toContain('–');
  expect(s.section('Ratings')).toContain('the count never called for a raise');
});

test('long lists open on request', () => {
  const s = show(1, log({ checks: Array(12).fill(check(1)) }));
  const rows = () => s.container.querySelectorAll('tbody tr').length;
  expect(rows()).toBe(10);
  fireEvent.click(s.getByRole('button', { name: 'Show all 12' }));
  expect(rows()).toBe(12);
});

test('misses are grouped, worst first, with their cost', () => {
  const s = show(2, log({ decisions: [closeCall, closeCall, closeCall, blunder, right] }));
  const text = s.section('Actions');
  expect(text).toContain('3 times');
  expect(text.indexOf('blunder')).toBeLessThan(text.indexOf('close call'));
  expect(text).toContain('hard 12 vs 4');
  expect(text).toContain('about $1 per $100 bet');
});

test('looked-up hands are listed apart', () => {
  const s = show(2, log({ decisions: [{ ...blunder, lookedUp: true }] }));
  expect(s.section('Actions')).toContain('Looked up, not rated: hard 19 vs 6');
});

test('a bet that fitted his wrong count says so', () => {
  const s = show(3, log({ checks: [check(3)], bets: [bet(4, [2], { runningCount: 6 })] }));
  expect(s.section('Betting')).toContain('right for the count you had');
});

test('which way he miscounts', () => {
  const text = (offs: number[]) => {
    const t = show(1, log({ checks: offs.map((off) => check(off)) })).section('Counting');
    cleanup();
    return t;
  };
  expect(text([1, 1, 0])).toContain('You tend to run high');
  expect(text([-2, 0])).toContain('You tend to run low');
  expect(text([2, -2])).not.toContain('You tend');
});

test('a session with nothing graded', () => {
  const s = show(3, log({}));
  expect(s.section('Practise next')).toContain('Nothing graded this session.');
  expect(s.container.textContent).not.toMatch(/NaN|undefined|null|Infinity/);
});

test('a perfect session', () => {
  const s = show(3, log({ checks: [check(0)], decisions: [right], bets: [bet(1, [1]), bet(8, [8])] }));
  expect(s.section('Practise next')).toContain(
    'No repeated mistakes. Try a faster pace, more players or the next step.',
  );
  expect(s.section('Ratings').match(/100%/g)).toHaveLength(4);
  expect(s.section('Bankroll')).toContain('$1,000 to $1,040 (+$40)');
});

const PRAISE = 'No repeated mistakes';
const withLog = (played: SessionLog): HistoryEntry => ({ ...past(80), log: played });

test('no praise when there were misses, just none that repeat', () => {
  const checks = [check(6, { moment: 'afterPlayer' }), check(10)];
  const text = show(1, log({ checks })).section('Practise next');
  expect(text).not.toContain(PRAISE);
  expect(text).toContain('No weak spot stands out yet. A longer session will show more.');
});

test('no praise when every decision was looked up', () => {
  const text = show(2, log({ decisions: [{ ...right, lookedUp: true }] })).section('Practise next');
  expect(text).toContain('Nothing graded this session.');
  expect(text).not.toContain(PRAISE);
});

test('this session and earlier ones are told apart', () => {
  const now = log({ checks: [check(1), check(1), check(0), check(0)] });
  const clean = withLog(log({ checks: Array(26).fill(check(0)) }));
  expect(show(1, now, [clean]).section('Practise next')).toContain(
    'Wrong in 2 of 4 checks this session, 0 of 26 in earlier ones. Off by 1.0 on average when wrong.',
  );
  cleanup();
  const perfect = log({ checks: [check(0)] });
  const before = withLog(log({ checks: [check(1), check(1)] }));
  expect(show(1, perfect, [before]).section('Practise next')).toContain(
    'Wrong in 0 of 1 check this session, 2 of 2 in earlier ones.',
  );
  cleanup();
  const other = log({ decisions: [right] });
  expect(show(2, other, [before]).section('Practise next')).toContain(
    'Wrong in 2 of 2 checks in earlier sessions. None came up in this one.',
  );
});

test('a raise his bankroll could not cover is not called a missing raise', () => {
  const capped = bet(1, [1], { trueCount: 5, maxUnits: 1 });
  const text = show(3, log({ bets: [capped] })).section('Ratings');
  expect(text).toContain('your bankroll could not cover a raise');
  expect(text).not.toContain('never called');
});
