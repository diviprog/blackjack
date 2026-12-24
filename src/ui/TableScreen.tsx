import type { Card } from '../game/cards';
import { handTotal } from '../game/hand';
import type { SessionLog } from '../game/session';
import type { Move } from '../game/strategy';
import type { Settings } from '../storage';
import CountCheck from './CountCheck';
import { money } from './format';
import { useTrainer } from './useTrainer';

const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' } as const;
const MOVES: { move: Move; label: string }[] = [
  { move: 'hit', label: 'Hit' },
  { move: 'stand', label: 'Stand' },
  { move: 'double', label: 'Double' },
  { move: 'split', label: 'Split' },
];

function CardView({ card, hidden }: { card: Card; hidden?: boolean }) {
  if (hidden) return <span className="card back" aria-label="Face-down card" />;
  const red = card.suit === 'H' || card.suit === 'D';
  return (
    <span className={red ? 'card red' : 'card'}>
      {card.rank}
      <small>{SUIT[card.suit]}</small>
    </span>
  );
}

function outcome(net: number): string {
  if (net > 0) return 'Won ' + money(net);
  if (net < 0) return 'Lost ' + money(-net);
  return 'Push';
}

interface Props {
  settings: Settings;
  onFinish(log: SessionLog, endingBankroll: number): void;
}

export default function TableScreen({ settings, onFinish }: Props) {
  const t = useTrainer(settings, onFinish);
  const g = t.game;
  const hands = g.seats[2].hands;
  const dealt = g.pos / g.shoe.length;
  const betting = settings.step === 3 && g.phase === 'bet';
  const shuffling = g.justShuffled && (g.phase === 'bet' || g.phase === 'dealing');

  return (
    <main className="table">
      <header className="top">
        <div className="shoe" aria-label="Shoe">
          <span>Shoe</span>
          <div className="bar">
            <div style={{ width: (1 - dealt) * 100 + '%' }} />
          </div>
        </div>
        <div className="tray" aria-label="Discard tray">
          <span>Discard</span>
          <div className="tray-box">
            <div className="tray-fill" style={{ height: dealt * 100 + '%' }} />
            {Array.from({ length: g.decks - 1 }, (_, i) => (
              <i key={i} style={{ bottom: ((i + 1) / g.decks) * 100 + '%' }} />
            ))}
          </div>
          <span>{g.decks} decks</span>
        </div>
        <div className="bankroll">
          <span>Bankroll</span>
          <strong>{money(g.bankroll)}</strong>
        </div>
      </header>

      <section className="felt">
        <p className="banner">{shuffling ? 'Shuffling: the count restarts at 0' : '\u00a0'}</p>

        <div className="row">
          <h2>Dealer</h2>
          <div className="cards">
            {g.dealer.map((card, i) => (
              <CardView key={i} card={card} hidden={i === 1 && !g.holeRevealed} />
            ))}
          </div>
        </div>

        <div className={hands.length > 1 ? 'row split' : 'row'}>
          <h2>You</h2>
          {hands.map((hand, i) => (
            <div
              key={i}
              className={g.phase === 'player' && i === g.active?.hand ? 'hand active' : 'hand'}
            >
              <div className="cards">
                {hand.cards.map((card, j) => (
                  <CardView key={j} card={card} />
                ))}
              </div>
              <span className="hand-info">
                {hand.cards.length > 0 && handTotal(hand.cards).total > 21 ? 'Bust · ' : ''}
                Bet {hand.bet / g.unit} {hand.bet / g.unit === 1 ? 'unit' : 'units'}
              </span>
            </div>
          ))}
        </div>

        <p className="status">
          {g.phase === 'settled' && g.lastNet !== null ? outcome(g.lastNet) : '\u00a0'}
        </p>
        <p className="note" role="status">
          {t.betMark === 'right' && <span className="good">Bet ✓ </span>}
          {t.betMark === 'wrong' && <span className="bad">Bet ✗ </span>}
          {t.note}
        </p>
      </section>

      <footer className="controls">
        {betting ? (
          <>
            <p className="prompt">Place your bet (1 unit = {money(g.unit)})</p>
            <div className="buttons">
              {[1, 2, 4, 8].map((units) => (
                <button
                  key={units}
                  disabled={!t.canBet.includes(units)}
                  onClick={() => t.bet(units)}
                >
                  {units}
                </button>
              ))}
            </div>
          </>
        ) : settings.step === 1 ? (
          <p className="prompt">The app plays the hand. Keep the count.</p>
        ) : (
          <div className="buttons">
            {MOVES.map(({ move, label }) => (
              <button key={move} disabled={!t.moves.includes(move)} onClick={() => t.move(move)}>
                {label}
              </button>
            ))}
          </div>
        )}
        <button className="quiet" onClick={t.end}>
          End session
        </button>
      </footer>

      {t.check && (
        <CountCheck result={t.check.result} onSubmit={t.submitCount} onContinue={t.closeCheck} />
      )}
    </main>
  );
}
