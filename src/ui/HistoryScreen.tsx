import { useState } from 'react';
import { loadHistory } from '../storage';
import Report from './Report';
import TrendChart from './TrendChart';

const pct = (n: number | null) => (n === null ? '–' : n + '%');

export default function HistoryScreen({ onBack }: { onBack(): void }) {
  const [history] = useState(() => loadHistory());
  const [opened, setOpened] = useState<number | null>(null);
  const entry = opened === null ? null : history[opened];

  const show = (i: number | null) => {
    setOpened(i);
    window.scrollTo?.(0, 0);
  };

  if (entry?.log) {
    return (
      <main className="page">
        <h1>
          {new Date(entry.date).toLocaleDateString()}, step {entry.step}
        </h1>
        <Report
          step={entry.step}
          log={entry.log}
          endingBankroll={entry.summary.endingBankroll}
          previous={history.slice(opened! + 1)}
        />
        <div className="actions">
          <button onClick={() => show(null)}>Back</button>
        </div>
      </main>
    );
  }

  return (
    <main className="page">
      <h1>History</h1>
      <TrendChart entries={history} />
      {history.length === 0 ? (
        <p>No sessions yet.</p>
      ) : (
        <table className="history">
          <thead>
            <tr>
              <th>Date</th>
              <th>Step</th>
              <th>Overall</th>
              <th>Counting</th>
              <th>Actions</th>
              <th>Betting</th>
            </tr>
          </thead>
          <tbody>
            {history.map((e, i) => {
              const date = new Date(e.date).toLocaleDateString();
              return (
                <tr key={i}>
                  <td>{e.log ? <button onClick={() => show(i)}>{date}</button> : date}</td>
                  <td>{e.step}</td>
                  {e.ratings ? (
                    <>
                      <td>{pct(e.ratings.overall)}</td>
                      <td>{pct(e.ratings.counting)}</td>
                      <td>{pct(e.ratings.actions)}</td>
                      <td>{pct(e.ratings.betting)}</td>
                    </>
                  ) : (
                    <td colSpan={4} className="before">
                      before ratings: {e.summary.checksExact}/{e.summary.checks} counts exact, decisions{' '}
                      {pct(e.summary.decisionPct)}, bets {pct(e.summary.betPct)}
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <div className="actions">
        <button onClick={onBack}>Back</button>
      </div>
    </main>
  );
}
