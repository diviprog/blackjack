import { acceptableUnits, rampUnits, trueCount } from './betting';

test('true count rounds down', () => {
  expect(trueCount(6, 3)).toBe(2);
  expect(trueCount(7, 3)).toBe(2);
  expect(trueCount(-5, 2)).toBe(-3);
});

test('ramp', () => {
  expect([-4, 0, 1, 2, 3, 4, 9].map(rampUnits)).toEqual([1, 1, 1, 2, 4, 8, 8]);
});

test('acceptable bets allow for a half-deck estimate', () => {
  expect(acceptableUnits(6, 156)).toEqual([2]); // 3 decks exactly
  expect(acceptableUnits(8, 110).sort()).toEqual([4, 8]); // 2.12 decks: TC 3; read as 2 decks: TC 4
  expect(acceptableUnits(-5, 104)).toEqual([1]);
  expect(acceptableUnits(3, 10)).toEqual([8]); // floor of half a deck, no divide by zero
});

test('the expected bet is capped at what the bankroll can cover', () => {
  expect(acceptableUnits(8, 104, 2)).toEqual([2]); // true count +4 wants 8 units, only 2 affordable
  expect(acceptableUnits(8, 104, 5)).toEqual([4]);
  expect(acceptableUnits(0, 104, 2)).toEqual([1]);
});
