import type { Rank } from './cards';
import { actionGroup, situation, weakSpots } from './practice';
import type { DecisionRecord } from './session';
import { bet, blunder, check, h, log, right } from './testHelpers';

const played = (cards: Rank[], dealerUp: Rank, change: Partial<DecisionRecord> = {}): DecisionRecord => ({
  ...right,
  cards: h(...cards),
  dealerUp,
  ...change,
});
const missedSoft = (dealerUp: Rank) =>
  played(['A', '7'], dealerUp, { chosen: 'stand', correct: 'hit' });

test.each<[Rank[], boolean, string, string]>([
  [['10', '6'], false, 'hard12to16', 'hard 16'],
  [['6', '5'], false, 'double9to11', 'hard 11'],
  [['A', '7'], false, 'soft', 'soft 18'],
  [['A', '2', '4'], false, 'soft', 'soft 17'],
  [['8', '8'], true, 'pairs', '8,8'],
  [['K', '10'], true, 'pairs', '10,10'],
  [['8', '8'], false, 'hard12to16', 'hard 16'],
  [['10', '7'], false, 'other', 'hard 17'],
  [['5', '3'], false, 'other', 'hard 8'],
])('%j (can split: %s) is %s, %s', (ranks, canSplit, group, name) => {
  expect(actionGroup(h(...ranks), canSplit)).toBe(group);
  expect(situation(h(...ranks), canSplit)).toBe(name);
});

test('one miss is not a weak spot; two are, and so is one plus a look at the chart', () => {
  expect(weakSpots(log({ decisions: [missedSoft('9')] }), [])).toEqual([]);
  expect(weakSpots(log({ decisions: [missedSoft('9'), missedSoft('9')] }), [])).toHaveLength(1);
  const looked = { ...missedSoft('10'), lookedUp: true };
  expect(weakSpots(log({ decisions: [missedSoft('9'), looked] }), [])[0]).toMatchObject({
    spot: 'soft',
    now: { missed: 1, of: 1 },
    hands: ['soft 18 vs 9'],
  });
});

test('the hands missed are named once, with every dealer card in order', () => {
  const misses = [missedSoft('A'), missedSoft('K'), missedSoft('9'), missedSoft('10')];
  expect(weakSpots(log({ decisions: misses }), [])[0].hands).toEqual(['soft 18 vs 9, 10, A']);
});

test('the three costliest spots come first', () => {
  const spots = weakSpots(
    log({
      checks: [check(4, { moment: 'afterPlayer' }), check(4, { moment: 'afterPlayer' }), check(1), check(1)],
      decisions: [...Array(20).fill(right), missedSoft('9'), missedSoft('9')],
      bets: [bet(1, [1]), ...Array(2).fill(bet(1, [8], { runningCount: 24 }))],
    }),
    [],
  );
  // Out of 100: mid-round 25, round end 6, raising 10, soft hands 2.
  expect(spots.map((s) => s.spot)).toEqual(['countMidRound', 'raise', 'countRoundEnd']);
  expect(spots[0]).toMatchObject({
    now: { missed: 2, of: 2 },
    earlier: { missed: 0, of: 0 },
    avgOff: 4,
  });
});

test('earlier sessions count, at half the weight, and only the last five', () => {
  const soft = log({ decisions: [missedSoft('9'), missedSoft('9')] });
  const hard = log({ decisions: [blunder, blunder] }); // hard 19, "other"
  const clean = log({ decisions: [right] });
  expect(weakSpots(clean, [soft])[0]).toMatchObject({
    spot: 'soft',
    now: { missed: 0, of: 0 },
    earlier: { missed: 2, of: 2 },
  });
  // A blunder loses 100 and a mistake 75, but this session counts double.
  expect(weakSpots(soft, [hard]).map((s) => s.spot)).toEqual(['soft', 'other']);
  expect(weakSpots(clean, [clean, clean, clean, clean, clean, soft])).toEqual([]);
});

test('betting too much with no raise rounds is still a weak spot', () => {
  const spots = weakSpots(log({ bets: [bet(4, [1]), bet(4, [1]), bet(1, [1])] }), []);
  expect(spots).toMatchObject([{ spot: 'stayLow', now: { missed: 2, of: 3 } }]);
});

test('bets that fitted his wrong count are not misses, and a perfect session has none', () => {
  const excused = bet(4, [2], { runningCount: 6 });
  const spots = weakSpots(log({ bets: [excused, excused], checks: [check(3)] }), []);
  expect(spots).toEqual([]);
  expect(weakSpots(log({ checks: [check(0)], decisions: [right], bets: [bet(1, [1])] }), [])).toEqual([]);
});

test('how far off counts only the checks he got wrong', () => {
  const checks = [check(2), check(-4), check(0), check(0)];
  expect(weakSpots(log({ checks }), [])[0].avgOff).toBe(3);
});
