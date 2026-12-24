import { buildShoe, hiLo, shuffle, type Rank } from './cards';

test('hiLo values', () => {
  expect((['2', '3', '4', '5', '6'] as Rank[]).map(hiLo)).toEqual([1, 1, 1, 1, 1]);
  expect((['7', '8', '9'] as Rank[]).map(hiLo)).toEqual([0, 0, 0]);
  expect((['10', 'J', 'Q', 'K', 'A'] as Rank[]).map(hiLo)).toEqual([-1, -1, -1, -1, -1]);
});

test('a shoe has 52 cards per deck and counts to zero', () => {
  const shoe = buildShoe(6);
  expect(shoe).toHaveLength(312);
  expect(shoe.reduce((n, c) => n + hiLo(c.rank), 0)).toBe(0);
});

test('shuffle is repeatable for a seed and keeps every card', () => {
  const shoe = buildShoe(4);
  expect(shuffle(shoe, 7)).toEqual(shuffle(shoe, 7));
  expect(shuffle(shoe, 7)).not.toEqual(shuffle(shoe, 8));
  expect(shuffle(shoe, 7)).toHaveLength(208);
  expect(shoe).toEqual(buildShoe(4)); // input untouched
});
