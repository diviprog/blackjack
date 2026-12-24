import type { Card, Rank } from './cards';
import { basicStrategy, strategyChart, type Move } from './strategy';
import { h } from './testHelpers';

// The chart from the design doc. Each string is the row for dealer 2..10, A.
// H hit, S stand, D double else hit, d double else stand, P split.
const UP: Rank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'];
const HARD: Record<number, string> = {
  5: 'HHHHHHHHHH', 6: 'HHHHHHHHHH', 7: 'HHHHHHHHHH', 8: 'HHHHHHHHHH',
  9: 'HDDDDHHHHH', 10: 'DDDDDDDDHH', 11: 'DDDDDDDDDD', 12: 'HHSSSHHHHH',
  13: 'SSSSSHHHHH', 14: 'SSSSSHHHHH', 15: 'SSSSSHHHHH', 16: 'SSSSSHHHHH',
  17: 'SSSSSSSSSS', 18: 'SSSSSSSSSS', 19: 'SSSSSSSSSS', 20: 'SSSSSSSSSS',
};
const SOFT: Record<number, string> = {
  13: 'HHHDDHHHHH', 14: 'HHHDDHHHHH', 15: 'HHDDDHHHHH', 16: 'HHDDDHHHHH',
  17: 'HDDDDHHHHH', 18: 'dddddSSHHH', 19: 'SSSSdSSSSS', 20: 'SSSSSSSSSS',
};
const PAIRS: Record<string, string> = {
  A: 'PPPPPPPPPP', '10': 'SSSSSSSSSS', '9': 'PPPPPSPPSS', '8': 'PPPPPPPPPP',
  '7': 'PPPPPPHHHH', '6': 'PPPPPHHHHH', '5': 'DDDDDDDDHH', '4': 'HHHPPHHHHH',
  '3': 'PPPPPPHHHH', '2': 'PPPPPPHHHH',
};
const MOVE: Record<string, Move> = { H: 'hit', S: 'stand', D: 'double', d: 'double', P: 'split' };
const all = { double: true, split: true };

/** Two different non-ace cards adding to a hard total. */
function hardHand(total: number): Card[] {
  const low = total <= 11 ? 2 : total - 10;
  const high = total - low;
  if (low === high) return h('10', '7', '3'); // hard 20 without a pair
  return h(String(low) as Rank, String(high) as Rank);
}

function expectRow(cards: Card[], row: string) {
  UP.forEach((up, i) => {
    expect(`${up}:${basicStrategy(cards, up, all)}`).toBe(`${up}:${MOVE[row[i]]}`);
  });
}

test('every hard total matches the chart', () => {
  for (const [total, row] of Object.entries(HARD)) expectRow(hardHand(Number(total)), row);
});

test('every soft total matches the chart', () => {
  for (const [total, row] of Object.entries(SOFT)) {
    expectRow(h('A', String(Number(total) - 11) as Rank), row);
  }
});

test('every pair matches the chart', () => {
  for (const [rank, row] of Object.entries(PAIRS)) expectRow(h(rank as Rank, rank as Rank), row);
});

test('face cards read as ten', () => {
  expect(basicStrategy(h('10', '6'), 'K', all)).toBe('hit');
  expect(basicStrategy(h('K', 'Q'), '6', all)).toBe('stand');
});

test('falls back when doubling is not allowed', () => {
  const noDouble = { double: false, split: true };
  expect(basicStrategy(h('6', '5'), '6', noDouble)).toBe('hit');
  expect(basicStrategy(h('A', '7'), '3', noDouble)).toBe('stand');
  expect(basicStrategy(h('A', '8'), '6', noDouble)).toBe('stand');
});

test('three-card hands use the total rows', () => {
  const noDouble = { double: false, split: false };
  expect(basicStrategy(h('A', '3', '4'), '5', noDouble)).toBe('stand');
  expect(basicStrategy(h('5', '4', '2'), '6', noDouble)).toBe('hit');
});

test('pairs play as totals when split is not allowed', () => {
  const noSplit = { double: true, split: false };
  expect(basicStrategy(h('8', '8'), '10', noSplit)).toBe('hit');
  expect(basicStrategy(h('A', 'A'), '6', noSplit)).toBe('hit');
  expect(basicStrategy(h('9', '9'), '7', noSplit)).toBe('stand');
});

test('the chart lists every hand', () => {
  const chart = strategyChart();
  const labels = Object.fromEntries(chart.map((s) => [s.title, s.rows.map((r) => r.label)]));
  expect(labels).toEqual({
    'Hard totals': ['8 or less', '9', '10', '11', '12', '13', '14', '15', '16', '17+'],
    'Soft totals': ['A,2', 'A,3', 'A,4', 'A,5', 'A,6', 'A,7', 'A,8', 'A,9'],
    Pairs: ['A,A', '10,10', '9,9', '8,8', '7,7', '6,6', '5,5', '4,4', '3,3', '2,2'],
  });
  for (const row of chart.flatMap((s) => s.rows)) expect(row.codes).toHaveLength(10);
});

test('the chart shows the graded moves', () => {
  const rows = strategyChart().flatMap((s) => s.rows);
  const codes = (label: string) => rows.find((r) => r.label === label)!.codes.join('');
  expect(codes('8 or less')).toBe('HHHHHHHHHH');
  expect(codes('11')).toBe('DDDDDDDDDD');
  expect(codes('17+')).toBe('SSSSSSSSSS');
  expect(codes('A,7')).toBe('dddddSSHHH');
  expect(codes('A,9')).toBe('SSSSSSSSSS');
  expect(codes('9,9')).toBe('PPPPPSPPSS');
});
