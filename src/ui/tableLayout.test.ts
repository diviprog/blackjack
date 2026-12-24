import type { Card } from '../game/cards';
import type { Seat } from '../game/engine';
import { h } from '../game/testHelpers';
import { dealerPlaces, handPlaces, railBottom, tableLayout, type Place, type TableLayout } from './tableLayout';

// The planned felt sizes, then what is left inside the rail on the smallest screens.
const SIZES = [
  [375, 425],
  [667, 235],
  [1100, 560],
  [363, 390],
  [655, 215],
] as const;

interface Rect { l: number; t: number; r: number; b: number }
const overlaps = (a: Rect, b: Rect) =>
  a.l < b.r - 0.01 && b.l < a.r - 0.01 && a.t < b.b - 0.01 && b.t < a.b - 0.01;

const cards = (n: number): Card[] => h(...Array(n).fill('2'));
const seatWith = (...counts: number[]): Seat => ({
  kind: 'mine',
  hands: counts.map((n) => ({ cards: cards(n), bet: 10, done: false, fromSplit: counts.length > 1 })),
});

const whole = (l: TableLayout, p: Place): Rect => ({
  l: p.x, t: p.y, r: p.x + l.cardW * p.scale, b: p.y + l.cardH * p.scale,
});
/** The part of a column that must stay readable: every card's rank strip. */
function ranksOf(l: TableLayout, column: Place[]): Rect {
  const last = column[column.length - 1];
  return { ...whole(l, column[0]), b: last.y + 12 * last.scale };
}

describe.each(SIZES)('felt of %i by %i', (w, hgt) => {
  const l = tableLayout(w, hgt);

  test.each([[[7]], [[7, 7]]])('every hand stays on the felt: %o', (counts) => {
    const places = handPlaces(l, Array.from({ length: 5 }, () => seatWith(...counts)), null);
    const columns = places.flat();
    for (const column of columns) {
      column.forEach((p, i) => {
        const r = whole(l, p);
        expect(r.l).toBeGreaterThanOrEqual(0);
        expect(r.r).toBeLessThanOrEqual(w);
        expect(r.b).toBeLessThanOrEqual(railBottom(l, r.l, r.r));
        if (i > 0) {
          const strip = p.y - column[i - 1].y;
          expect(strip).toBeGreaterThanOrEqual(12);
          expect(p.rank).toBeLessThanOrEqual(strip * 0.87); // the rank is not cut off
        }
      });
    }
    columns.forEach((a, i) =>
      columns.slice(i + 1).forEach((b) => {
        expect(overlaps(ranksOf(l, a), ranksOf(l, b))).toBe(false);
      }),
    );
  });

  test('a growing hand covers no other rank', () => {
    const seats = Array.from({ length: 5 }, () => seatWith(6, 6));
    for (let seat = 0; seat < 5; seat++) {
      for (let hand = 0; hand < 2; hand++) {
        const places = handPlaces(l, seats, { seat, hand });
        const active = places[seat][hand];
        const box = { ...whole(l, active[0]), b: whole(l, active[5]).b };
        expect(box.l).toBeGreaterThanOrEqual(0);
        expect(box.r).toBeLessThanOrEqual(w);
        expect(box.b).toBeLessThanOrEqual(railBottom(l, box.l, box.r));
        for (const p of active) expect(p.scale).toBeGreaterThanOrEqual(1);
        places.forEach((cols, s) =>
          cols.forEach((col, c) => {
            if (s !== seat || c !== hand) expect(overlaps(box, ranksOf(l, col))).toBe(false);
          }),
        );
      }
    }
  });

  test('a hand on its own grows', () => {
    const seats = Array.from({ length: 5 }, () => seatWith(2));
    expect(handPlaces(l, seats, { seat: 2, hand: 0 })[2][0][0].scale).toBeGreaterThan(1.1);
  });

  test('dealer cards clear the shoe, tray and seats', () => {
    const dealer = dealerPlaces(l, 6).map((p) => whole(l, p));
    const box = (b: { x: number; y: number; w: number; h: number }): Rect => ({
      l: b.x, t: b.y, r: b.x + b.w, b: b.y + b.h,
    });
    const hands = handPlaces(l, Array.from({ length: 5 }, () => seatWith(2, 2)), null);
    const others = [box(l.shoe), box(l.tray), ...hands.flat().map((c) => ranksOf(l, c))];
    for (const d of dealer) {
      expect(d.t).toBeGreaterThanOrEqual(0);
      for (const o of others) expect(overlaps(d, o)).toBe(false);
    }
    dealer.slice(1).forEach((d, i) => expect(d.l - dealer[i].l).toBeGreaterThanOrEqual(l.cardW * 0.6));
  });

  test('the tray and shoe clear the outer seats', () => {
    expect(l.tray.h).toBeGreaterThanOrEqual(80); // a deck must be readable by eye
    const hands = handPlaces(l, Array.from({ length: 5 }, () => seatWith(2, 2)), null);
    for (const b of [l.shoe, l.tray]) {
      const rect = { l: b.x, t: b.y, r: b.x + b.w, b: b.y + b.h };
      for (const c of hands.flat()) expect(overlaps(rect, ranksOf(l, c))).toBe(false);
    }
  });
});
