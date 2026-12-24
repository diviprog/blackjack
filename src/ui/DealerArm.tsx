import { useLayoutEffect, useRef } from 'react';
import type { Settings } from '../storage';
import { CLEAR_MS, LAND_MS } from './format';
import { canAnimate } from './motion';
import type { Place, TableLayout } from './tableLayout';

interface Point {
  x: number;
  y: number;
}

/** Part of the time to landing that the hand spends reaching the shoe. */
export const PICKUP = 0.25;
const LENGTH = 700; // of the drawing, from shoulder end to fingertips
const HALF_WIDTH = 30;

/** Points the arm from its shoulder, above the table on the shoe side, so its fingers are at `to`. */
function pose(l: TableLayout, to: Point): string {
  const shoulder = { x: 0.74 * l.w, y: -90 };
  const dx = to.x - shoulder.x;
  const dy = to.y - shoulder.y;
  const reach = Math.hypot(dx, dy) - LENGTH + 6;
  return (
    `translate(${shoulder.x - HALF_WIDTH}px, ${shoulder.y}px) ` +
    `rotate(${-Math.atan2(dx, dy)}rad) translateY(${reach}px)`
  );
}

interface Props {
  layout: TableLayout;
  target: Place | null;
  /** Changes with each card dealt or turned; every new value plays one reach. */
  dealKey: string;
  /** Turning the hole card needs no trip to the shoe. */
  turning: boolean;
  pace: Settings['pace'];
}

/** The dealer's arm. It rests above the table and reaches in for each card. */
export default function DealerArm({ layout: l, target, dealKey, turning, pace }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const rest = pose(l, { x: 0.74 * l.w, y: -30 });
  const latest = useRef({ l, target, turning, pace, rest });
  latest.current = { l, target, turning, pace, rest };

  // Only a new card plays a reach; a resize must not.
  useLayoutEffect(() => {
    const { l, target, turning, pace, rest } = latest.current;
    if (!target || !canAnimate()) return;
    const shoe = { x: l.shoe.x + l.shoe.w / 2, y: l.shoe.y + l.shoe.h * 0.8 };
    const card = {
      x: target.x + (l.cardW * target.scale) / 2,
      y: target.y + l.cardH * target.scale * 0.75,
    };
    // There is no time for a full reach at fast pace: the hand flicks the card on its way.
    const part = pace === 'fast' && !turning ? 1 / 3 : 1;
    const to = { x: shoe.x + (card.x - shoe.x) * part, y: shoe.y + (card.y - shoe.y) * part };
    const landed = LAND_MS[pace] / CLEAR_MS[pace];
    ref.current!.animate(
      [
        { transform: rest, offset: 0 },
        ...(turning ? [] : [{ transform: pose(l, shoe), offset: landed * PICKUP }]),
        { transform: pose(l, to), offset: landed },
        { transform: rest, offset: 1 },
      ],
      { duration: CLEAR_MS[pace], easing: 'linear' },
    );
  }, [dealKey]);

  return (
    <div className="arm" ref={ref} style={{ transform: rest }} aria-hidden="true">
      <svg width="60" height="700" viewBox="0 0 60 700">
        <g transform="translate(0,100)">
          <rect x="7" y="-100" width="46" height="600" rx="8" fill="#15151b" />
          <rect x="10" y="494" width="40" height="17" rx="4" fill="#f7f4ec" />
          <circle cx="42" cy="503" r="2.5" fill="#ecc873" />
          <path
            d="M15 510 Q11 535 14 551 L15 579 Q16 586 21 585 Q25 584 25 578 L25 588 Q26 596 31 595 Q35 594 35 587 L36 582 Q38 588 42 585 Q45 583 45 576 L46 548 Q56 556 57 545 Q56 531 46 522 L45 510 Z"
            fill="#c98f68"
          />
          <path d="M25 578 L25 553 M35 582 L35 553" stroke="#9c6542" strokeWidth="1.3" fill="none" />
        </g>
      </svg>
    </div>
  );
}
