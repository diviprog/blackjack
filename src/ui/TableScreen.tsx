import { useEffect } from 'react';
import type { SessionLog } from '../game/session';
import type { Move } from '../game/strategy';
import type { Settings } from '../storage';
import CountCheck from './CountCheck';
import Felt from './Felt';
import { money } from './format';
import StrategyChart from './StrategyChart';
import { useTrainer } from './useTrainer';

const MOVES: { move: Move; label: string; key: string }[] = [
  { move: 'hit', label: 'Hit', key: 'h' },
  { move: 'stand', label: 'Stand', key: 's' },
  { move: 'double', label: 'Double', key: 'd' },
  { move: 'split', label: 'Split', key: 'p' },
];
const BETS = [1, 2, 4, 8];

function netText(net: number): string {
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
  const { game: g, move, bet } = t;
  const betting = settings.step === 3 && g.phase === 'bet';
  const shuffling = g.justShuffled && (g.phase === 'bet' || g.phase === 'dealing');
  const hisTurn =
    settings.step !== 1 && g.active !== null && g.seats[g.active.seat].kind === 'mine';

  // Laptop keys: H, S, D, P play and 1, 2, 4, 8 bet. The trainer ignores them when they do not apply.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat) {
        // A held Enter would press the focused button again and again.
        if (e.target instanceof HTMLButtonElement) e.preventDefault();
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement) return;
      const played = MOVES.find((m) => m.key === e.key.toLowerCase());
      if (played) move(played.move);
      else if (BETS.includes(Number(e.key))) bet(Number(e.key));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [move, bet]);

  return (
    <main className="table">
      <header className="top">
        <span>
          Bankroll <strong>{money(g.bankroll)}</strong>
        </span>
        <button className="small" disabled={!t.canOpenChart} onClick={t.openChart}>
          Strategy
        </button>
      </header>

      <Felt
        game={g}
        trainerSeats={t.seats}
        canTapSeats={t.canTapSeats}
        onTapSeat={t.tapSeat}
        grown={hisTurn ? g.active : null}
        pace={settings.pace}
      />

      <p className="message" role="status">
        <span className="banner">{shuffling && 'Shuffling: the count restarts at 0'}</span>
        {g.phase === 'settled' && g.lastNet !== null && <strong>{netText(g.lastNet)}</strong>}
        {t.betMark === 'right' && <span className="good">Bet ✓</span>}
        {t.betMark === 'wrong' && <span className="bad">Bet ✗</span>}
        {t.note && <span>{t.note}</span>}
        {betting && !t.note && !shuffling && (
          <span>
            Bet on each of your hands (1 unit = {money(g.unit)})
          </span>
        )}
      </p>

      <div className="buttons">
        {settings.step === 1 ? (
          <p>The app plays the hands. Keep the count.</p>
        ) : betting ? (
          BETS.map((units) => (
            <button key={units} disabled={!t.canBet.includes(units)} onClick={() => bet(units)}>
              {units}
            </button>
          ))
        ) : (
          MOVES.map(({ move: m, label }) => (
            <button key={m} disabled={!t.moves.includes(m)} onClick={() => move(m)}>
              {label}
            </button>
          ))
        )}
      </div>

      <button className="quiet end" onClick={t.end}>
        End session
      </button>

      {t.chartOpen && <StrategyChart onClose={t.closeChart} />}
      {t.check && (
        <CountCheck result={t.check.result} onSubmit={t.submitCount} onContinue={t.closeCheck} />
      )}
    </main>
  );
}
