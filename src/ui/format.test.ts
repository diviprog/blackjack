import { money, signed } from './format';

test('money', () => {
  expect(money(1040)).toBe('$1,040');
  expect(money(1007.5)).toBe('$1,007.50');
  expect(money(-15)).toBe('-$15');
});

test('signed', () => {
  expect([3, 0, -2].map(signed)).toEqual(['+3', '0', '-2']);
});
