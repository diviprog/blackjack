import type { Seat } from '../game/engine';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Where everything sits on the felt, in px. */
export interface TableLayout {
  w: number;
  h: number;
  cardW: number;
  cardH: number;
  strip: number; // how much of a covered card stays visible
  dealerCardW: number;
  corner: { x: number; y: number }; // radii of the rail's curve at the player's side
  seats: { x: number; y: number }[]; // centre and top of each seat's cards
  shoe: Box;
  tray: Box;
}

/** Top left of a card. `scale` is relative to `cardW`; `rank` is its text size before scaling. */
export interface Place {
  x: number;
  y: number;
  scale: number;
  rank: number;
  z: number;
}

const WIDE = {
  x: [0.864, 0.692, 0.5, 0.308, 0.136],
  y: [0.302, 0.409, 0.451, 0.409, 0.302],
};
const NARROW = {
  x: [0.902, 0.7, 0.5, 0.3, 0.098],
  y: [0.404, 0.46, 0.494, 0.46, 0.404],
};
const CARD_RATIO = 1.42;
const RANK_SIZE = 0.42; // of the card width
const RAIL_GAP = 4;
const TAG_H = 18; // the label above each seat
const GROW = 1.3;
const LIFT = 6;

export function tableLayout(w: number, h: number): TableLayout {
  const wide = w >= 600;
  const shape = wide ? WIDE : NARROW;
  const cardW = wide ? Math.min(0.061 * w, 0.125 * h) : 0.087 * w;
  const seats = shape.x.map((x, i) => ({ x: x * w, y: shape.y[i] * h }));
  // The outer seats limit how deep the shoe can be, the middle ones the dealer's cards.
  const outerTop = seats[0].y - TAG_H;
  const innerTop = seats[1].y - TAG_H;
  const top = 0.025 * h;
  return {
    w,
    h,
    cardW,
    cardH: cardW * CARD_RATIO,
    strip: cardW * (wide ? 0.5 : 0.58),
    dealerCardW: Math.min(wide ? 0.07 * w : 0.118 * w, (innerTop - top - 4) / CARD_RATIO),
    corner: wide ? { x: 0.4 * w, y: 0.45 * h } : { x: 0.44 * w, y: 0.2 * h },
    seats,
    shoe: wide
      ? { x: w - 0.1 * w, y: top, w: 0.085 * w, h: Math.min(0.12 * h, outerTop - top) }
      : { x: w - 0.15 * w, y: top, w: 0.13 * w, h: 0.09 * h },
    tray: wide
      ? { x: 0.012 * w, y: top, w: 0.04 * w, h: Math.max(0.24 * h, Math.min(90, 0.42 * h)) }
      : { x: 0.025 * w, y: top, w: 0.09 * w, h: Math.min(0.28 * h, outerTop - top) },
  };
}

/** How low a card spanning left to right can reach before the curved rail. */
export function railBottom(l: TableLayout, left: number, right: number): number {
  const inCorner = Math.min(1, Math.max(0, l.corner.x - left, right - (l.w - l.corner.x)) / l.corner.x);
  return l.h - l.corner.y * (1 - Math.sqrt(1 - inCorner ** 2));
}

/** One column of cards, squeezed if needed so it ends above the rail. */
function column(l: TableLayout, seat: number, side: number, count: number, scale: number): Place[] {
  const cardW = l.cardW * scale;
  const { x: centre, y } = l.seats[seat];
  const gap = 0.03 * l.cardW;
  const offset = side * (cardW / 2 + gap);
  const x = Math.min(Math.max(centre + offset - cardW / 2, 2), l.w - cardW - 2);
  const top = scale > 1 ? y - LIFT : y;
  const room = railBottom(l, x, x + cardW) - RAIL_GAP - top - l.cardH * scale;
  const strip = Math.min(l.strip * scale, room / Math.max(count - 1, 1));
  // Squeezed cards get smaller text, so the strip still shows all of it.
  const rank = Math.min(RANK_SIZE * l.cardW, (0.86 * strip) / scale);
  const z = scale > 1 ? 30 : 5;
  return Array.from({ length: count }, (_, i) => ({ x, y: top + i * strip, scale, rank, z: z + i }));
}

/** Whether column `a` would cover the part of `b` that shows its cards' ranks. */
function covers(l: TableLayout, a: Place[], b: Place[]): boolean {
  if (a.length === 0 || b.length === 0) return false;
  const [a0, b0] = [a[0], b[0]];
  const aBottom = a[a.length - 1].y + l.cardH * a0.scale;
  const bBottom = b[b.length - 1].y + Math.min(l.strip, l.cardH);
  return (
    a0.x < b0.x + l.cardW * b0.scale &&
    b0.x < a0.x + l.cardW * a0.scale &&
    a0.y < bBottom &&
    b0.y < aBottom
  );
}

/** Places for every card, as [seat][hand][card]. The `grown` hand is lifted and enlarged. */
export function handPlaces(
  l: TableLayout,
  seats: Seat[],
  grown: { seat: number; hand: number } | null,
): Place[][][] {
  // Hands are played right to left, so the first split hand is the right-hand column.
  const side = (seat: number, hand: number) =>
    seats[seat].hands.length === 1 ? 0 : hand === 0 ? 1 : -1;
  const places = seats.map((seat, s) =>
    seat.hands.map((hand, i) => column(l, s, side(s, i), hand.cards.length, 1)),
  );
  if (!grown) return places;

  const { seat, hand } = grown;
  const flat = places[seat][hand];
  const others = places.flatMap((cols, s) => cols.filter((_, i) => s !== seat || i !== hand));
  for (let scale = GROW; scale > 1.01; scale -= 0.05) {
    const big = column(l, seat, side(seat, hand), flat.length, scale);
    const noSmallerText = flat.length > 0 && big[0].rank * scale >= flat[0].rank;
    if (noSmallerText && !others.some((other) => covers(l, big, other))) {
      places[seat][hand] = big;
      break;
    }
  }
  return places;
}

/** The dealer's cards in a row between the tray and the shoe, overlapping when there are many. */
export function dealerPlaces(l: TableLayout, count: number): Place[] {
  const scale = l.dealerCardW / l.cardW;
  const y = 0.025 * l.h;
  // On a wide, low table the row reaches down beside the outer seats, so it stays between them.
  const besideSeats = y + l.dealerCardW * CARD_RATIO > l.seats[0].y - TAG_H;
  const inset = besideSeats ? l.seats[4].x + 1.1 * l.cardW : 0;
  const left = Math.max(l.tray.x + l.tray.w, inset) + 6;
  const right = Math.min(l.shoe.x, l.w - inset) - 6;
  const step = Math.min(
    l.dealerCardW * 1.1,
    (right - left - l.dealerCardW) / Math.max(count - 1, 1),
  );
  // The first two cards stay centred; more cards push the row left only as far as needed.
  const start = Math.min(l.w / 2 - l.dealerCardW * 1.05, right - l.dealerCardW - step * (count - 1));
  return Array.from({ length: count }, (_, i) => ({
    x: Math.max(start, left) + i * step,
    y,
    scale,
    rank: RANK_SIZE * l.cardW,
    z: 5 + i,
  }));
}
