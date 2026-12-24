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

/**
 * Bets that count as right. Decks left is read by eye from the discard tray,
 * so the ramp is accepted at the exact figure and at the nearest half deck.
 */
export function acceptableUnits(running: number, cardsLeft: number): number[] {
  const exact = Math.max(cardsLeft / 52, 0.5);
  const byEye = Math.max(Math.round((cardsLeft / 52) * 2) / 2, 0.5);
  const units = [rampUnits(trueCount(running, exact)), rampUnits(trueCount(running, byEye))];
  return [...new Set(units)];
}
