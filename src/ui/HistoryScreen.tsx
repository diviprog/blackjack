import { useState } from 'react';
import { loadHistory } from '../storage';

const pct = (n: number | null) => (n === null ? '–' : n + '%');

export default function HistoryScreen({ onBack }: { onBack(): void }) {
  const [history] = useState(loadHistory);

  return (
    <main className="page">
      <h1>History</h1>
      {history.length === 0 ? (
        <p>No sessions yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Step</th>
              <th>Decks</th>
              <th>Count exact</th>
              <th>Decisions</th>
              <th>Bets</th>
            </tr>
          </thead>
          <tbody>
            {history.map((e, i) => (
              <tr key={i}>
                <td>{new Date(e.date).toLocaleDateString()}</td>
                <td>{e.step}</td>
                <td>{e.decks}</td>
                <td>{e.summary.checks === 0 ? '–' : e.summary.checksExact + '/' + e.summary.checks}</td>
                <td>{pct(e.summary.decisionPct)}</td>
                <td>{pct(e.summary.betPct)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <div className="actions">
        <button onClick={onBack}>Back</button>
      </div>
    </main>
  );
}
