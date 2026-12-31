import type { Move } from '../game/strategy';

/** "You stood", "should have doubled". */
export const PAST: Record<Move, string> = {
  hit: 'hit',
  stand: 'stood',
  double: 'doubled',
  split: 'split',
};

export const PACE_MS = { slow: 1000, medium: 600, fast: 300 } as const;
/** From a card leaving the shoe until it has landed. */
export const LAND_MS = { slow: 400, medium: 300, fast: 140 } as const;
/** From a card leaving the shoe until the dealer's arm is clear of the cards. */
export const CLEAR_MS = { slow: 650, medium: 480, fast: 230 } as const;

/** 1040 -> "$1,040", 1007.5 -> "$1,007.50", -15 -> "-$15". */
export function money(n: number): string {
  const abs = Math.abs(n);
  const digits = Number.isInteger(abs) ? 0 : 2;
  const text = abs.toLocaleString('en-US', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  return (n < 0 ? '-' : '') + '$' + text;
}

/** 3 -> "+3", 0 -> "0", -2 -> "-2". */
export function signed(n: number): string {
  return n > 0 ? '+' + n : String(n);
}

/** 30/12/26 or 12/30/26, whichever his browser uses. Empty if the saved date is unreadable. */
export function shortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'numeric', year: '2-digit' });
}
