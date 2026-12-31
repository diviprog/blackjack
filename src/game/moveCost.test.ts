import type { Rank } from './cards';
import { gradeMove, moveCost } from './moveCost';
import type { Move } from './strategy';
import { h } from './testHelpers';

const T = '10';

test.each<[Rank[], Rank, Move, Move, number, string]>([
  [[T, '2'], '4', 'hit', 'stand', 0.008, 'close call'],
  [[T, '6'], T, 'stand', 'hit', 0.001, 'close call'],
  [['A', '7'], '9', 'stand', 'hit', 0.082, 'mistake'],
  [[T, T], '6', 'split', 'stand', 0.113, 'mistake'],
  [['6', '5'], '6', 'hit', 'double', 0.332, 'blunder'],
  [[T, T], '6', 'hit', 'stand', 1.533, 'blunder'],
])('%j against %s: %s instead of %s', (cards, dealerUp, chosen, correct, cost, grade) => {
  expect(moveCost(h(...cards), dealerUp, chosen, correct)).toBeCloseTo(cost, 2);
  expect(gradeMove({ cards: h(...cards), dealerUp, chosen, correct })).toBe(grade);
});

test('a near tie where the chart move is a hair worse costs nothing, but is not right', () => {
  const d = { cards: h('A', '2'), dealerUp: '5', chosen: 'hit', correct: 'double' } as const;
  expect(moveCost(d.cards, d.dealerUp, d.chosen, d.correct)).toBe(0);
  expect(gradeMove(d)).toBe('close call');
});

test('the right move', () => {
  const d = { cards: h('6', '5'), dealerUp: '6', chosen: 'double', correct: 'double' } as const;
  expect(moveCost(d.cards, d.dealerUp, d.chosen, d.correct)).toBe(0);
  expect(gradeMove(d)).toBe('right');
});

test('face cards and longer hands cost the same as the same total', () => {
  const cost = moveCost(h('10', '2'), '4', 'hit', 'stand');
  expect(moveCost(h('K', '2'), '4', 'hit', 'stand')).toBe(cost);
  expect(moveCost(h('5', '4', '3'), '4', 'hit', 'stand')).toBe(cost);
});
