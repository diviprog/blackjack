import type { SessionLog, Summary } from '../game/session';
import type { Settings } from '../storage';
import { money, signed } from './format';

interface Props {
  step: Settings['step'];
  log: SessionLog;
  summary: Summary;
  onAgain(): void;
  onHistory(): void;
}

export default function SummaryScreen({ step, log, summary, onAgain, onHistory }: Props) {
  const missedMoves = log.decisions.filter((d) => !d.lookedUp && d.chosen !== d.correct);
  const missedBets = log.bets.filter((b) => !b.ok);

  return (
    <main className="page">
      <h1>Session summary</h1>

      <div className="columns">
        <section className="panel">
          <h2>Count</h2>
          {summary.checks === 0 || summary.avgOff === null ? (
            <p>No count checks this session.</p>
          ) : (
            <p>
              {summary.checks} {summary.checks === 1 ? 'check' : 'checks'}, {summary.checksExact}{' '}
              exactly right, off by {summary.avgOff.toFixed(1)} on average
            </p>
          )}
        </section>

        {step >= 2 && (
          <section className="panel">
            <h2>Decisions</h2>
            {summary.decisionPct === null || summary.avgDecisionMs === null ? (
              <p>No scored decisions this session.</p>
            ) : (
              <p>
                {summary.decisionPct}% correct, {(summary.avgDecisionMs / 1000).toFixed(1)} seconds per
                decision on average
              </p>
            )}
            {summary.lookedUp > 0 && <p>{summary.lookedUp} looked up, not scored</p>}
            {missedMoves.length > 0 && (
              <ul>
                {missedMoves.map((d, i) => (
                  <li key={i}>
                    {d.cards.map((c) => c.rank).join(',')} vs {d.dealerUp}: you {d.chosen}, correct was{' '}
                    {d.correct}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        {step === 3 && (
          <section className="panel">
            <h2>Bets</h2>
            {summary.betPct === null ? (
              <p>No bets this session.</p>
            ) : (
              <p>{summary.betPct}% correct</p>
            )}
            {missedBets.length > 0 && (
              <ul>
                {missedBets.map((b, i) => (
                  <li key={i}>
                    True count {signed(b.trueCount)}: you bet {b.units}, correct was{' '}
                    {b.expected.join(' or ')}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="panel">
          <h2>Ending bankroll</h2>
          <p>{money(summary.endingBankroll)}</p>
        </section>
      </div>

      <div className="actions">
        <button className="primary" onClick={onAgain}>
          Play again
        </button>
        <button onClick={onHistory}>History</button>
      </div>
    </main>
  );
}
