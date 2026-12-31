// @vitest-environment jsdom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { hiLo, seededRng, type Rank } from '../game/cards';
import { check } from '../game/testHelpers';
import type { Settings } from '../storage';
import CountCheck from './CountCheck';
import TableScreen from './TableScreen';

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-24T12:00:00Z'));
  vi.spyOn(Math, 'random').mockImplementation(seededRng(42));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const tick = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

/** Hi-Lo total of the face-up cards currently on the table. */
function visibleCount(root: HTMLElement): { cards: number; count: number } {
  const cards = [...root.querySelectorAll('.card:not(.back):not(.leaving)')];
  const count = cards.reduce((n, el) => {
    const rank = (el.childNodes[0].textContent ?? '') as Rank;
    return n + hiLo(rank);
  }, 0);
  return { cards: root.querySelectorAll('.card:not(.leaving)').length, count };
}

test.each<{ step: 1 | 2; others: Settings['others']; join: number[] }>([
  { step: 1, others: 0, join: [] },
  { step: 1, others: 4, join: [] },
  { step: 2, others: 4, join: [2, 4] },
])('a perfect counter is always marked exactly right: %o', async ({ step, others, join }) => {
  const settings: Settings = { step, others, decks: 4, pace: 'fast', bankroll: 100000, unit: 10 };
  const { container, getByRole } = render(<TableScreen settings={settings} onFinish={() => {}} />);
  await tick(10);
  for (const seat of join) fireEvent.click(getByRole('button', { name: 'Seat ' + seat }));

  // A perfect counter: adds up what is visible whenever the cover is not up.
  let finishedRounds = 0;
  let thisRound = { cards: 0, count: 0 };
  const results: string[] = [];

  for (let i = 0; i < 40000 && results.length < 12; i++) {
    await tick(50);
    const input = container.querySelector<HTMLInputElement>('#count');
    if (input) {
      fireEvent.change(input, { target: { value: String(finishedRounds + thisRound.count) } });
      fireEvent.submit(input.closest('form')!);
      await tick(10);
      results.push(container.querySelector('.check-result')!.textContent!);
      await tick(1000);
      fireEvent.click([...container.querySelectorAll('button')].find((b) => b.textContent === 'Continue')!);
      continue;
    }
    if (container.querySelector('.cover')) continue;
    const seen = visibleCount(container);
    if (seen.cards < thisRound.cards) {
      // The table was cleared: a new round began.
      finishedRounds += thisRound.count;
      if (container.querySelector('.banner')!.textContent!.includes('Shuffling')) finishedRounds = 0;
    }
    thisRound = seen;
    // In step 2 he always stands.
    const stand = [...container.querySelectorAll('button')].find((b) => b.textContent === 'Stand');
    if (stand && !stand.disabled) fireEvent.click(stand);
  }

  expect(results).toHaveLength(12);
  expect(results.filter((r) => !r.includes('Exactly right'))).toEqual([]);
}, 60000);

test('Continue ignores a tap that lands right after the result appears', async () => {
  const onContinue = vi.fn();
  const { getByText } = render(
    <CountCheck result={check(-2)} onSubmit={() => {}} onContinue={onContinue} />,
  );
  fireEvent.click(getByText('Continue'));
  expect(onContinue).not.toHaveBeenCalled();
  await tick(500);
  fireEvent.click(getByText('Continue'));
  expect(onContinue).toHaveBeenCalledTimes(1);
});
