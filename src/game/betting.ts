/** Running count divided by decks left, rounded down. */
export function trueCount(running: number, decksLeft: number): number {
  return Math.floor(running / decksLeft);
}

/** The bet ramp: units to bet at a given true count. */
export function rampUnits(tc: number): 1 | 2 | 4 | 8 {
  if (tc >= 4) return 8;
  if (tc === 3) return 4;
  if (tc === 2) return 2;
  return 1;
}

const BET_SIZES = [8, 4, 2, 1] as const;

/**
 * Bets that count as right. Decks left is read by eye from the discard tray,
 * so the ramp is accepted at the exact figure and at the nearest half deck.
 * `maxUnits` is what the bankroll can cover: the ramp bet is capped at the
 * largest bet size that fits.
 */
export function acceptableUnits(running: number, cardsLeft: number, maxUnits = 8): number[] {
  const exact = Math.max(cardsLeft / 52, 0.5);
  const byEye = Math.max(Math.round((cardsLeft / 52) * 2) / 2, 0.5);
  const cap = (units: number) => BET_SIZES.find((size) => size <= Math.min(units, maxUnits)) ?? 1;
  const units = [rampUnits(trueCount(running, exact)), rampUnits(trueCount(running, byEye))];
  return [...new Set(units.map(cap))];
}
