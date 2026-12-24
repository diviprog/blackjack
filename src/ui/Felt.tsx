import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { Card } from '../game/cards';
import { outcome, type GameState, type Outcome } from '../game/engine';
import { dealerPlaces, handPlaces, tableLayout, type Place, type TableLayout } from './tableLayout';
import type { Trainer } from './useTrainer';

const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' } as const;
const RESULT: Record<Outcome, string> = {
  won: 'Won',
  lost: 'Lost',
  push: 'Push',
  blackjack: 'Blackjack',
  bust: 'Bust',
};

interface TableCard {
  key: string; // stays the same while the card is on the table
  card: Card;
  hidden: boolean;
  place: Place;
}

/** Every card on the table with its place. */
function tableCards(g: GameState, l: TableLayout, grown: Props['grown']): TableCard[] {
  const key = (card: Card) => g.seed + ':' + g.shoe.indexOf(card);
  const hands = handPlaces(l, g.seats, grown);
  const dealer = dealerPlaces(l, g.dealer.length);
  return [
    ...g.seats.flatMap((seat, s) =>
      seat.hands.flatMap((hand, i) =>
        hand.cards.map((card, c) => ({
          key: key(card),
          card,
          hidden: false,
          place: hands[s][i][c],
        })),
      ),
    ),
    ...g.dealer.map((card, i) => ({
      key: key(card),
      card,
      hidden: i === 1 && !g.holeRevealed,
      place: dealer[i],
    })),
  ];
}

export function placeTransform(p: Place): string {
  return `translate(${p.x}px, ${p.y}px) scale(${p.scale})`;
}

function CardView({ card, hidden, place }: Omit<TableCard, 'key'>) {
  const style = { transform: placeTransform(place), zIndex: place.z, fontSize: place.rank };
  if (hidden) {
    return <span className="card back" role="img" aria-label="Face-down card" style={style} />;
  }
  const red = card.suit === 'H' || card.suit === 'D';
  return (
    <span className={red ? 'card red' : 'card'} style={style}>
      {card.rank}
      <small>{SUIT[card.suit]}</small>
    </span>
  );
}

/** The label above a seat. */
function seatTag(g: GameState, seat: number, next: string | null, canTap: boolean): string {
  if (next) return 'Next round';
  const { kind, hands } = g.seats[seat];
  const results = hands.map((_, i) => outcome(g, seat, i));
  if (kind === 'empty') return canTap ? '+ Sit' : '';
  if (kind === 'app') {
    if (!results.includes('bust')) return 'App';
    return results.map((r) => (r === 'bust' ? 'Bust' : 'App')).reverse().join(' / ');
  }
  // Split hands are listed as they lie on the table, left column first.
  if (g.phase === 'settled') return results.map((r) => RESULT[r!]).reverse().join(' / ');
  if (hands.length === 0) return 'You';
  const bets = hands.map((hand, i) => (results[i] === 'bust' ? 'Bust' : hand.bet / g.unit));
  return bets.length === 1 && bets[0] === 'Bust' ? 'Bust' : 'You · ' + bets.reverse().join('+');
}

/** The size of an element's inside, kept up to date. */
function useInnerSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  useLayoutEffect(() => {
    const el = ref.current!;
    const measure = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      setSize((old) => (old.w === w && old.h === h ? old : { w, h }));
    };
    measure();
    if (typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure);
      return () => window.removeEventListener('resize', measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

interface Props {
  game: GameState;
  trainerSeats: Trainer['seats'];
  canTapSeats: boolean;
  onTapSeat(seat: number): void;
  /** His hand being played, which is drawn larger. */
  grown: { seat: number; hand: number } | null;
}

/** The table itself: rail, felt, shoe, tray, seats and cards. */
export default function Felt({ game: g, trainerSeats, canTapSeats, onTapSeat, grown }: Props) {
  const { ref, w, h } = useInnerSize();
  const l = useMemo(() => tableLayout(w, h), [w, h]);
  const cards = tableCards(g, l, grown);
  const dealt = g.pos / g.shoe.length;
  const box = (b: TableLayout['shoe']) => ({ left: b.x, top: b.y, width: b.w, height: b.h });
  // The printing goes in the gap between the dealer's cards and the middle seats, if there is one.
  const printSize = Math.min(0.036 * w, 0.045 * h);
  const gapTop = 0.025 * h + l.dealerCardW * 1.42 + printSize + 4;
  const bow = Math.min(l.seats[1].y - 28 - gapTop, 0.1 * h);
  const style = {
    '--card-w': l.cardW + 'px',
    '--card-h': l.cardH + 'px',
    borderRadius: `14px 14px ${l.corner.x}px ${l.corner.x}px / 14px 14px ${l.corner.y}px ${l.corner.y}px`,
  } as CSSProperties;

  return (
    <div className="felt" ref={ref} style={style}>
      <svg className="felt-print" viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        <path
          id="felt-arc"
          d={`M ${0.2 * w} ${gapTop} Q ${w / 2} ${gapTop + 2 * bow} ${0.8 * w} ${gapTop}`}
          fill="none"
        />
        {bow > 0 && (
          <text fontSize={printSize}>
            <textPath href="#felt-arc" startOffset="50%">
              BLACKJACK PAYS 3 TO 2
            </textPath>
          </text>
        )}
      </svg>

      <div
        className="tray"
        role="img"
        aria-label={`Discard tray, marked for ${g.decks} decks`}
        style={box(l.tray)}
      >
        <div className="tray-fill" style={{ height: dealt * 100 + '%' }} />
        {Array.from({ length: g.decks - 1 }, (_, i) => (
          <i key={i} style={{ bottom: ((i + 1) / g.decks) * 100 + '%' }} />
        ))}
      </div>
      <div className="shoe" aria-hidden="true" style={box(l.shoe)}>
        SHOE
      </div>

      {l.seats.map(({ x, y }, i) => {
        const { kind, next } = trainerSeats[i];
        const tag = seatTag(g, i, next, canTapSeats);
        const active = g.phase === 'player' && g.active?.seat === i;
        return (
          <div key={i} className={`seat ${kind}${active ? ' active' : ''}`}>
            <button
              className="seat-spot"
              aria-label={'Seat ' + (i + 1)}
              aria-pressed={kind === 'mine'}
              disabled={!canTapSeats}
              onClick={() => onTapSeat(i)}
              style={{
                left: x - l.cardW * 1.1,
                top: y - 5,
                width: l.cardW * 2.2,
                height: l.cardH + l.strip + 10,
              }}
            />
            {tag && (
              <span className="seat-tag" style={{ left: x, top: y - 5 }}>
                {tag}
              </span>
            )}
          </div>
        );
      })}

      {cards.map(({ key, ...card }) => (
        <CardView key={key} {...card} />
      ))}
    </div>
  );
}
