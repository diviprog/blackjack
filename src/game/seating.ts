import type { SeatKind } from './engine';

export type Others = 0 | 1 | 2 | 3 | 4;

/** Who sits where. Seats are indexes 0 to 4, for seats 1 to 5. */
export interface Seating {
  mine: number[]; // in the order he joined
  app: number[]; // seats the app plays whenever he is not in them
}

const HOME_SEAT = 2;
const FILL_ORDER = [1, 3, 0, 4]; // closest to him first
const MAX_HANDS = 3;

export function initialSeating(others: Others): Seating {
  return { mine: [HOME_SEAT], app: FILL_ORDER.slice(0, others) };
}

export function seatKindsOf(s: Seating): SeatKind[] {
  return [0, 1, 2, 3, 4].map((seat) =>
    s.mine.includes(seat) ? 'mine' : s.app.includes(seat) ? 'app' : 'empty',
  );
}

/** Why he cannot join or leave this seat, or null if he can. */
export function seatRefusal(
  s: Seating,
  seat: number,
  bankroll: number,
  unit: number,
): string | null {
  if (s.mine.includes(seat)) return s.mine.length === 1 ? 'You need at least one seat.' : null;
  if (s.mine.length >= MAX_HANDS) return 'You can play up to three hands.';
  if ((s.mine.length + 1) * unit > bankroll) return "Your bankroll can't cover another hand.";
  return null;
}

/** Joins the seat, or leaves it if it is his. Check `seatRefusal` first. */
export function toggleSeat(s: Seating, seat: number): Seating {
  const mine = s.mine.includes(seat) ? s.mine.filter((n) => n !== seat) : [...s.mine, seat];
  return { ...s, mine };
}

/** Gives back the seats he joined last until at most `maxHands` are left. */
export function trimSeating(s: Seating, maxHands: number): Seating {
  return s.mine.length <= maxHands ? s : { ...s, mine: s.mine.slice(0, maxHands) };
}
