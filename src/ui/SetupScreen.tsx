import { useState } from 'react';
import { loadSettings, settingsError, type Settings } from '../storage';

const STEPS: { value: Settings['step']; label: string }[] = [
  { value: 1, label: '1 Watch and count' },
  { value: 2, label: '2 Count and play' },
  { value: 3, label: '3 Count, play and bet' },
];
const DECKS: Settings['decks'][] = [4, 6, 8];
const OTHERS: Settings['others'][] = [0, 1, 2, 3, 4];
const PACES: { value: Settings['pace']; label: string }[] = [
  { value: 'slow', label: 'Slow' },
  { value: 'medium', label: 'Medium' },
  { value: 'fast', label: 'Fast' },
];

function toNumber(text: string): number {
  return text.trim() === '' ? NaN : Number(text);
}

interface Props {
  onStart(settings: Settings): void;
  onHistory(): void;
}

export default function SetupScreen({ onStart, onHistory }: Props) {
  const [saved] = useState(loadSettings);
  const [step, setStep] = useState(saved.step);
  const [decks, setDecks] = useState(saved.decks);
  const [others, setOthers] = useState(saved.others);
  const [pace, setPace] = useState(saved.pace);
  const [bankroll, setBankroll] = useState(String(saved.bankroll));
  const [unit, setUnit] = useState(String(saved.unit));

  const settings: Settings = {
    step,
    decks,
    others,
    pace,
    bankroll: toNumber(bankroll),
    unit: toNumber(unit),
  };
  const error = settingsError(settings);

  return (
    <main className="page">
      <h1>Blackjack Count Trainer</h1>

      <div className="columns">
        <div className="field">
          <span>Step</span>
          <div className="choices stack">
            {STEPS.map((s) => (
              <button key={s.value} aria-pressed={step === s.value} onClick={() => setStep(s.value)}>
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Decks</span>
          <div className="choices">
            {DECKS.map((d) => (
              <button key={d} aria-pressed={decks === d} onClick={() => setDecks(d)}>
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Other players</span>
          <div className="choices">
            {OTHERS.map((n) => (
              <button key={n} aria-pressed={others === n} onClick={() => setOthers(n)}>
                {n}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <span>Dealing pace</span>
          <div className="choices">
            {PACES.map((p) => (
              <button key={p.value} aria-pressed={pace === p.value} onClick={() => setPace(p.value)}>
                {p.label}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label htmlFor="bankroll">Starting bankroll ($, paper money)</label>
          <input
            id="bankroll"
            inputMode="decimal"
            value={bankroll}
            onChange={(e) => setBankroll(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="unit">Unit size ($, the table minimum)</label>
          <input id="unit" inputMode="decimal" value={unit} onChange={(e) => setUnit(e.target.value)} />
        </div>

      </div>

      <p className="error" role="alert">
        {error}
      </p>

      <div className="actions">
        <button className="primary" disabled={error !== null} onClick={() => onStart(settings)}>
          Start
        </button>
      </div>
      <button className="quiet" onClick={onHistory}>
        History
      </button>
    </main>
  );
}
