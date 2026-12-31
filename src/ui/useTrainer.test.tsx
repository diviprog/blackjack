// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import { shuffle, type Rank } from '../game/cards';
import type { SessionLog } from '../game/session';
import { h } from '../game/testHelpers';
import { DEFAULT_SETTINGS, type Settings } from '../storage';
import { useTrainer } from './useTrainer';

vi.mock('../game/cards', async (original) => {
  const cards = await original<typeof import('../game/cards')>();
  return { ...cards, shuffle: vi.fn(cards.shuffle) };
});

beforeEach(() => {
  vi.useFakeTimers();
  // Count checks land in the 4th round, at round end, unless a test says otherwise.
  vi.spyOn(Math, 'random').mockReturnValue(0.99);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const tens = (n: number): Rank[] => Array(n).fill('10');

/** Starts a session on a shoe with these cards on top and tens below. */
function setup(shoe: Rank[], change: Partial<Settings> = {}) {
  vi.mocked(shuffle).mockReturnValue(h(...shoe, ...tens(208 - shoe.length)));
  const settings: Settings = { ...DEFAULT_SETTINGS, step: 2, pace: 'fast', others: 0, ...change };
  const finished: { log?: SessionLog } = {};
  const { result } = renderHook(() => useTrainer(settings, (log) => void (finished.log = log)));
  const t = () => result.current;
  const tick = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));
  const until = async (done: () => boolean, each: () => void = () => {}) => {
    for (let i = 0; i < 2000; i++) {
      if (done()) return;
      act(each);
      await tick(20);
    }
    throw new Error('never happened');
  };
  const standing = () => {
    if (t().moves.length > 0) t().move('stand');
  };
  const myTurn = () => until(() => t().moves.length > 0);
  const phase = (p: string) => until(() => t().game.phase === p);
  const endLog = () => {
    act(() => t().end());
    return finished.log!;
  };
  return { t, tick, until, standing, myTurn, phase, endLog };
}

const kinds = (t: ReturnType<typeof useTrainer>) => t.seats.map((s) => s.kind[0]).join('');

test('app seats play and he is asked only for his own hand', async () => {
  const s = setup(['5', '10', '10', '10', '6', '9', '8', '8', '10'], { others: 2 });
  await s.myTurn();
  expect(s.t().game.active).toEqual({ seat: 2, hand: 0 });
  expect(s.t().game.seats[1].hands[0].cards).toHaveLength(3); // the app doubled its 11
  act(() => s.t().move('stand'));
  await s.phase('settled');
  expect(s.t().game.bankroll).toBe(1010);
  expect(s.endLog().decisions).toHaveLength(1);
});

test('a seat tapped mid-round changes next round', async () => {
  const s = setup([], { others: 2 });
  await s.phase('dealing');
  act(() => s.t().tapSeat(1));
  expect(s.t().seats[1]).toEqual({ kind: 'app', next: 'mine' });
  await s.phase('player');
  await s.until(() => s.t().game.phase === 'dealing', s.standing);
  expect(s.t().seats[1]).toEqual({ kind: 'mine', next: null });
  await s.myTurn();
  expect(s.t().game.active).toEqual({ seat: 1, hand: 0 });
});

test('tapping a seat twice cancels the change', async () => {
  const s = setup([], { others: 2 });
  await s.phase('dealing');
  act(() => s.t().tapSeat(1));
  act(() => s.t().tapSeat(1));
  expect(s.t().seats[1]).toEqual({ kind: 'app', next: null });
});

test('a refused seat says why', async () => {
  const s = setup([]);
  await s.phase('dealing');
  act(() => s.t().tapSeat(2));
  expect(s.t().note).toBe('You need at least one seat.');
  expect(s.t().seats[2]).toEqual({ kind: 'mine', next: null });
});

test('in step 1 the app plays every seat and seats cannot be tapped', async () => {
  const s = setup([], { step: 1, others: 1 });
  await s.phase('dealing');
  expect(s.t().canTapSeats).toBe(false);
  act(() => s.t().tapSeat(0));
  expect(s.t().seats[0].next).toBeNull();
  await s.phase('settled');
  expect(s.t().moves).toEqual([]);
});

test('lost bankroll gives back the newest seat', async () => {
  const s = setup(['10', '10', '8', '10'], { bankroll: 20 });
  await s.phase('dealing');
  act(() => s.t().tapSeat(1));
  await s.myTurn();
  act(() => s.t().move('stand')); // 18 loses to 20
  await s.phase('settled');
  expect(s.t().game.bankroll).toBe(10);
  await s.phase('dealing');
  expect(kinds(s.t())).toBe('eemee');
});

test('three hands at $10 with $70 allow only 1 and 2 units, graded once', async () => {
  const s = setup([], { step: 3, bankroll: 70, others: 2 });
  act(() => s.t().tapSeat(1));
  act(() => s.t().tapSeat(3));
  expect(kinds(s.t())).toBe('emmme');
  expect(s.t().canBet).toEqual([1, 2]);
  act(() => s.t().bet(2));
  await s.until(() => s.t().game.phase === 'settled', s.standing);
  const log = s.endLog();
  expect(log.bets).toHaveLength(1);
  expect(log.decisions).toHaveLength(3);
});

test('mid-round check opens after his last hand, before later app seats and the hole card', async () => {
  vi.mocked(Math.random).mockReturnValue(0); // first round, mid-round
  const s = setup([], { others: 2 });
  await s.until(() => s.t().check !== null, s.standing);
  const g = s.t().game;
  expect(g.active).toEqual({ seat: 3, hand: 0 });
  expect(g.holeRevealed).toBe(false);
  await s.tick(3000);
  expect(s.t().game).toBe(g);
  act(() => s.t().submitCount(g.runningCount));
  expect(s.t().check!.result).toMatchObject({ said: g.runningCount, actual: g.runningCount });
  act(() => s.t().closeCheck());
  await s.phase('settled');
  await s.tick(400);
  expect(s.t().check).toBeNull();
});

test('mid-round check moves to round end when he was dealt blackjack', async () => {
  vi.mocked(Math.random).mockReturnValue(0);
  const s = setup(['10', 'A', '10', '10', '10', 'K', '10', '10'], { others: 2 });
  await s.until(() => s.t().check !== null, s.standing);
  expect(s.t().game.phase).toBe('settled');
  expect(s.t().game.bankroll).toBe(1015);
});

test('moves wait until the card has landed and the hand is clear', async () => {
  const s = setup(['5', '10', '4', '10', '2']);
  await s.myTurn();
  act(() => s.t().move('hit'));
  expect(s.t().game.seats[2].hands[0].cards).toHaveLength(3);
  expect(s.t().moves).toEqual([]);
  await s.tick(400);
  expect(s.t().moves).toContain('hit');
});

test('a second tap within 300 ms does not play the next hand', async () => {
  const s = setup([], { step: 3 });
  act(() => s.t().tapSeat(1));
  act(() => s.t().bet(1));
  await s.myTurn();
  act(() => s.t().move('stand'));
  await s.tick(100);
  act(() => s.t().move('stand'));
  expect(s.t().game.active).toEqual({ seat: 2, hand: 0 });
  await s.tick(300);
  act(() => s.t().move('stand'));
  expect(s.t().game.phase).toBe('dealer');
});

test('the chart pauses dealing and marks one decision', async () => {
  const s = setup([]);
  await s.until(() => s.t().game.pos === 2);
  act(() => s.t().openChart());
  await s.tick(3000);
  expect(s.t().chartOpen).toBe(true);
  expect(s.t().game.pos).toBe(2);
  act(() => s.t().closeChart());
  await s.myTurn();
  act(() => s.t().move('stand'));
  await s.phase('dealing');
  await s.myTurn();
  act(() => s.t().move('stand'));
  expect(s.endLog().decisions.map((d) => d.lookedUp)).toEqual([true, false]);
});

test('no moves or bets while the chart is open', async () => {
  const s = setup([], { step: 3 });
  act(() => s.t().openChart());
  expect(s.t().canBet).toEqual([]);
  act(() => s.t().bet(1));
  expect(s.t().game.phase).toBe('bet');
  act(() => s.t().closeChart());
  act(() => s.t().bet(1));
  await s.myTurn();
  act(() => s.t().openChart());
  act(() => s.t().move('stand'));
  expect(s.t().game.phase).toBe('player');
});

test('the chart opened between rounds marks nothing', async () => {
  const s = setup([], { step: 3 });
  act(() => s.t().openChart());
  act(() => s.t().closeChart());
  act(() => s.t().bet(1));
  await s.myTurn();
  act(() => s.t().move('stand'));
  expect(s.endLog().decisions[0].lookedUp).toBe(false);
});

test('the chart is refused just before a check, and the check still opens', async () => {
  vi.mocked(Math.random).mockReturnValue(0);
  const s = setup([]);
  await s.myTurn();
  act(() => s.t().move('stand'));
  expect(s.t().canOpenChart).toBe(false);
  act(() => s.t().openChart());
  expect(s.t().chartOpen).toBe(false);
  await s.tick(400);
  expect(s.t().check).not.toBeNull();
  act(() => s.t().openChart());
  expect(s.t().chartOpen).toBe(false);
});

test('a correction names the hand it is about', async () => {
  const s = setup(['10', '10', 'K', '6', '10', '8'], { step: 3 });
  act(() => s.t().tapSeat(1));
  act(() => s.t().bet(1));
  await s.myTurn();
  act(() => s.t().move('stand'));
  expect(s.t().game.active).toEqual({ seat: 2, hand: 0 });
  expect(s.t().note).toBe('10,6 vs K: should have hit');
});

test('after a hit makes 21, a reflex Stand does not play his next hand', async () => {
  const s = setup(['5', '10', '10', '6', '10', '8', '10'], { step: 3 });
  act(() => s.t().tapSeat(1));
  act(() => s.t().bet(1));
  await s.myTurn();
  act(() => s.t().move('hit'));
  await s.tick(700);
  act(() => s.t().move('stand'));
  expect(s.t().game.active).toEqual({ seat: 2, hand: 0 });
  await s.tick(400);
  expect(s.t().moves).toContain('stand');
});

test('the same pause holds when the next hand is the other half of a split', async () => {
  const s = setup(['8', '6', '8', '10', '3', '10', '5']);
  await s.myTurn();
  act(() => s.t().move('split'));
  await s.myTurn();
  act(() => s.t().move('hit')); // 8,3,10
  await s.tick(300); // the second half gets its card
  await s.tick(400);
  expect(s.t().game.seats[2].hands[1].cards).toHaveLength(2);
  expect(s.t().moves).toEqual([]);
  await s.tick(400);
  expect(s.t().moves).toContain('stand');
});

test('bets and decisions record their round and the count behind the bet', async () => {
  const s = setup([], { step: 3, bankroll: 500 });
  const before: { runningCount: number; cardsLeft: number }[] = [];
  for (let round = 0; round < 2; round++) {
    await s.phase('bet');
    const g = s.t().game;
    before.push({ runningCount: g.runningCount, cardsLeft: g.shoe.length - g.pos });
    act(() => s.t().bet(1));
    await s.myTurn();
    act(() => s.t().move('stand'));
    await s.phase('settled');
  }
  const log = s.endLog();
  expect(log.startingBankroll).toBe(500);
  expect(log.bets.map((b) => b.round)).toEqual([1, 2]);
  expect(log.decisions.map((d) => d.round)).toEqual([1, 2]);
  expect(log.bets.map(({ runningCount, cardsLeft }) => ({ runningCount, cardsLeft }))).toEqual(before);
  expect(before[1].runningCount).not.toBe(0);
  expect(log.bets[0].maxUnits).toBe(50);
});

test('a check records its round and when in the round it came', async () => {
  const answered = async (random: number, shoe: Rank[]) => {
    vi.mocked(Math.random).mockReturnValue(random);
    const s = setup(shoe);
    await s.until(() => s.t().check !== null, s.standing);
    act(() => s.t().submitCount(0));
    const { round, moment } = s.endLog().checks[0];
    return { round, moment };
  };
  expect(await answered(0, [])).toEqual({ round: 1, moment: 'afterPlayer' });
  expect(await answered(0.99, [])).toEqual({ round: 4, moment: 'roundEnd' });
  // Planned for mid-round, but he was dealt blackjack and had no turn.
  expect(await answered(0, ['A', '10', 'K', '10'])).toEqual({ round: 1, moment: 'roundEnd' });
});

test('a reshuffle starts a new shoe in the records', async () => {
  const s = setup([], { step: 3 });
  const play = async () => {
    await s.phase('bet');
    act(() => s.t().bet(1));
    await s.until(() => s.t().game.phase === 'settled', s.standing);
    // Answer any count check so play carries on.
    await s.until(
      () => s.t().game.phase === 'bet',
      () => {
        if (!s.t().check) return;
        if (s.t().check!.result) s.t().closeCheck();
        else s.t().submitCount(0);
      },
    );
  };
  while (!s.t().game.justShuffled) await play();
  await play();
  const shoes = s.endLog().bets.map((b) => b.shoe);
  expect(shoes.at(-1)).toBe(shoes.at(-2)! + 1);
  expect(new Set(shoes.slice(0, -1)).size).toBe(1);
});
