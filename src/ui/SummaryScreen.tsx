import type { SessionLog } from '../game/session';
import type { HistoryEntry, Settings } from '../storage';
import Report from './Report';

interface Props {
  step: Settings['step'];
  log: SessionLog;
  endingBankroll: number;
  previous: HistoryEntry[];
  onAgain(): void;
  onHistory(): void;
}

export default function SummaryScreen({ step, log, endingBankroll, previous, onAgain, onHistory }: Props) {
  return (
    <main className="page">
      <h1>Session report</h1>
      <Report step={step} log={log} endingBankroll={endingBankroll} previous={previous} />
      <div className="actions">
        <button className="primary" onClick={onAgain}>
          Play again
        </button>
        <button onClick={onHistory}>History</button>
      </div>
    </main>
  );
}
