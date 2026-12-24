import { handTotal, isBlackjack, isPair } from './hand';
import { h } from './testHelpers';

test('totals', () => {
  expect(handTotal(h('A', '7'))).toEqual({ total: 18, soft: true });
  expect(handTotal(h('A', '7', '9'))).toEqual({ total: 17, soft: false });
  expect(handTotal(h('A', 'A'))).toEqual({ total: 12, soft: true });
  expect(handTotal(h('K', '6', '9'))).toEqual({ total: 25, soft: false });
  expect(handTotal(h('A', 'A', '9'))).toEqual({ total: 21, soft: true });
});

test('blackjack and pairs', () => {
  expect(isBlackjack(h('A', 'K'))).toBe(true);
  expect(isBlackjack(h('7', '7', '7'))).toBe(false);
  expect(isPair(h('K', '10'))).toBe(true);
  expect(isPair(h('8', '8'))).toBe(true);
  expect(isPair(h('8', '7'))).toBe(false);
  expect(isPair(h('8', '8', '2'))).toBe(false);
});
