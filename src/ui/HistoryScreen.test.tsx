// @vitest-environment jsdom
import { cleanup, fireEvent, render, within } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { rate } from '../game/ratings';
import { summarize } from '../game/session';
import { check, log } from '../game/testHelpers';
import type { HistoryEntry } from '../storage';
import HistoryScreen from './HistoryScreen';
import TrendChart from './TrendChart';

const session = (day: number, off: number): HistoryEntry => {
  const played = log({ checks: [check(off)] });
  return {
    date: `2026-12-${day}T12:00:00Z`,
    step: 1,
    decks: 6,
    summary: summarize(played, 1000),
    ratings: rate(played),
    log: played,
  };
};
const { ratings: _r, log: _l, ...beforeRatings } = session(20, 0);

beforeEach(() => localStorage.clear());
afterEach(cleanup);

const open = (history: HistoryEntry[]) => {
  localStorage.setItem('bjc.history', JSON.stringify(history));
  const onBack = vi.fn();
  return { ...render(<HistoryScreen onBack={onBack} />), onBack };
};

test('lists ratings, and marks sessions from before them', () => {
  const s = open([session(29, 1), session(28, 0), beforeRatings]);
  expect(s.getAllByRole('columnheader').map((th) => th.textContent)).toEqual([
    'Date',
    'Step',
    'Overall',
    'Counting',
    'Actions',
    'Betting',
  ]);
  const rows = s.getAllByRole('row').slice(1);
  expect(rows[0].textContent).toContain('75%');
  expect(rows[2].textContent).toContain('before ratings');
  expect(within(rows[2]).queryByRole('button')).toBeNull();
});

test('a past session opens its report against the ones before it, and Back returns', () => {
  const s = open([session(29, 1), session(28, 0), session(27, 2)]);
  fireEvent.click(within(s.getAllByRole('row')[2]).getByRole('button'));
  expect(s.getByRole('heading', { name: 'Practise next' })).toBeTruthy();
  expect(s.container.querySelector('.ratings')!.textContent).toContain('100%+50'); // only the 27th is older
  fireEvent.click(s.getByRole('button', { name: 'Back' }));
  expect(s.getByRole('heading', { name: 'History' })).toBeTruthy();
  expect(s.onBack).not.toHaveBeenCalled();
  fireEvent.click(s.getByRole('button', { name: 'Back' }));
  expect(s.onBack).toHaveBeenCalled();
});

test('a session whose detail is gone is listed but cannot be opened', () => {
  const s = open([{ ...session(29, 1), log: undefined }]);
  const row = s.getAllByRole('row')[1];
  expect(row.textContent).toContain('75%');
  expect(within(row).queryByRole('button')).toBeNull();
});

test('the chart needs two rated sessions and shows the latest 20, oldest first', () => {
  const chart = (entries: HistoryEntry[]) => render(<TrendChart entries={entries} />).container;
  expect(chart([session(29, 1), beforeRatings]).innerHTML).toBe('');
  const dots = [
    ...chart([session(29, 4), ...Array(24).fill(session(28, 0))]).querySelectorAll<SVGCircleElement>(
      '[data-part="overall"] circle',
    ),
  ];
  expect(dots).toHaveLength(20);
  const y = dots.map((dot) => Number(dot.getAttribute('cy')));
  expect(y[19]).toBeGreaterThan(y[0]); // the newest, rated 0, is lowest and on the right
});

test('a missing rating leaves a gap in its line', () => {
  const withActions = (day: number, actions: number | null): HistoryEntry => ({
    ...session(day, 0),
    ratings: { overall: 90, counting: 90, actions, betting: null },
  });
  const { container } = render(
    <TrendChart entries={[withActions(29, 80), withActions(28, 70), withActions(27, null), withActions(26, 60), withActions(25, 50)]} />,
  );
  expect(container.querySelectorAll('[data-part="actions"] polyline')).toHaveLength(2);
  expect(container.querySelectorAll('[data-part="overall"] polyline')).toHaveLength(1);
  expect(container.querySelector('[data-part="betting"]')).toBeNull();
});

test('a session where nothing could be rated is left off the chart', () => {
  const empty = { overall: null, counting: null, actions: null, betting: null };
  const { container } = render(
    <TrendChart entries={[session(29, 0), { ...session(28, 0), ratings: empty }]} />,
  );
  expect(container.innerHTML).toBe('');
});
