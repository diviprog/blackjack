import { useState, type PointerEvent } from 'react';
import type { Ratings } from '../game/ratings';
import type { HistoryEntry } from '../storage';
import { shortDate } from './format';

const SHOWN = 20;
const PARTS: { part: keyof Ratings; name: string }[] = [
  { part: 'counting', name: 'Counting' },
  { part: 'actions', name: 'Actions' },
  { part: 'betting', name: 'Betting' },
  { part: 'overall', name: 'Overall' }, // drawn last, on top
];

const W = 400;
const H = 170;
const LEFT = 34;
const RIGHT = 12;
const TOP = 10;
const BOTTOM = 10;

const y = (value: number) => TOP + ((100 - value) / 100) * (H - TOP - BOTTOM);

/** Ratings over the latest sessions, oldest on the left. Needs at least two. */
export default function TrendChart({ entries }: { entries: HistoryEntry[] }) {
  const [picked, setPicked] = useState<number | null>(null);
  const rated = entries
    .flatMap((entry) => (entry.ratings && entry.ratings.overall !== null ? [{ ...entry, ratings: entry.ratings }] : []))
    .slice(0, SHOWN)
    .reverse();
  if (rated.length < 2) return null;

  const gap = (W - LEFT - RIGHT) / (rated.length - 1);
  const x = (i: number) => LEFT + i * gap;
  const lines = PARTS.filter(({ part }) => rated.some((e) => e.ratings[part] !== null));
  const current = Math.min(picked ?? rated.length - 1, rated.length - 1);
  const shown = rated[current];

  /** Runs of neighbouring sessions that have this rating, so a missing one leaves a gap. */
  const runs = (part: keyof Ratings) => {
    const found: [number, number][][] = [[]];
    rated.forEach((e, i) => {
      const value = e.ratings[part];
      if (value === null) found.push([]);
      else found[found.length - 1].push([x(i), y(value)]);
    });
    return found.filter((run) => run.length > 0);
  };

  const pick = (e: PointerEvent<SVGSVGElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const i = Math.round((((e.clientX - box.left) / box.width) * W - LEFT) / gap);
    setPicked(Math.max(0, Math.min(rated.length - 1, i)));
  };

  return (
    <section className="panel trend">
      <h2>Your last {rated.length} rated sessions</h2>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={'Ratings by session, oldest to newest. The same figures are in the table below.'}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(e) => e.pointerType === 'mouse' && setPicked(null)}
      >
        {[0, 50, 100].map((value) => (
          <g key={value} className="grid">
            <line x1={LEFT} x2={W - RIGHT} y1={y(value)} y2={y(value)} />
            <text x={LEFT - 8} y={y(value) + 4} textAnchor="end">
              {value}
            </text>
          </g>
        ))}
        <line className="picked" x1={x(current)} x2={x(current)} y1={TOP} y2={H - BOTTOM} />
        {lines.map(({ part }) => (
          <g key={part} data-part={part} className={'part-' + part}>
            {runs(part).map((run, i) => (
              <g key={i}>
                {run.length > 1 && <polyline points={run.map((p) => p.join()).join(' ')} />}
                {run.map(([cx, cy]) => (
                  <circle key={cx} cx={cx} cy={cy} r={3} />
                ))}
              </g>
            ))}
          </g>
        ))}
      </svg>
      <p className="legend">
        <span>
          {shortDate(shown.date)}, step {shown.step}
        </span>
        {[...lines].reverse().map(({ part, name }) => (
          <span key={part} className={'part-' + part}>
            <i /> {name} {shown.ratings[part] === null ? '–' : shown.ratings[part] + '%'}
          </span>
        ))}
      </p>
    </section>
  );
}
