import {
  initialSeating,
  seatKindsOf,
  seatRefusal,
  toggleSeat,
  trimSeating,
} from './seating';
import { seatKinds } from './testHelpers';

test('others fill seats 2, 4, 1, 5', () => {
  expect(seatKindsOf(initialSeating(0))).toEqual(seatKinds('--m--'));
  expect(seatKindsOf(initialSeating(2))).toEqual(seatKinds('-ama-'));
  expect(seatKindsOf(initialSeating(4))).toEqual(seatKinds('aamaa'));
});

test('joining and leaving', () => {
  const start = initialSeating(2);
  const joined = toggleSeat(start, 1);
  expect(seatKindsOf(joined)).toEqual(seatKinds('-mma-'));
  expect(seatKindsOf(toggleSeat(joined, 1))).toEqual(seatKinds('-ama-'));
  expect(seatKindsOf(toggleSeat(joined, 2))).toEqual(seatKinds('-m-a-'));
});

test('refusals', () => {
  const one = initialSeating(2);
  expect(seatRefusal(one, 2, 1000, 10)).toBe('You need at least one seat.');
  expect(seatRefusal(one, 1, 1000, 10)).toBeNull();
  expect(seatRefusal(one, 1, 15, 10)).toBe("Your bankroll can't cover another hand.");
  const three = toggleSeat(toggleSeat(one, 1), 4);
  expect(seatRefusal(three, 0, 1000, 10)).toBe('You can play up to three hands.');
  expect(seatRefusal(three, 4, 1000, 10)).toBeNull();
});

test('trim returns the newest seats first', () => {
  const s = { mine: [2, 1, 4], app: [1] };
  expect(trimSeating(s, 2).mine).toEqual([2, 1]);
  expect(seatKindsOf(trimSeating(s, 1))).toEqual(seatKinds('-am--'));
});
