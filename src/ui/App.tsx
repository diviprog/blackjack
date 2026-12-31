import { useCallback, useState } from 'react';
import { rate } from '../game/ratings';
import { summarize, type SessionLog, type Summary } from '../game/session';
import { addHistory, DEFAULT_SETTINGS, saveSettings, type Settings } from '../storage';
import HistoryScreen from './HistoryScreen';
import SetupScreen from './SetupScreen';
import SummaryScreen from './SummaryScreen';
import TableScreen from './TableScreen';
import './app.css';

type Screen = 'setup' | 'table' | 'summary' | 'history';

export default function App() {
  const [screen, setScreen] = useState<Screen>('setup');
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [result, setResult] = useState<{ log: SessionLog; summary: Summary } | null>(null);

  function start(next: Settings) {
    saveSettings(next);
    setSettings(next);
    setScreen('table');
  }

  const finish = useCallback(
    (log: SessionLog, endingBankroll: number) => {
      const summary = summarize(log, endingBankroll);
      const played = log.checks.length + log.decisions.length + log.bets.length > 0;
      if (played) {
        addHistory({
          date: new Date().toISOString(),
          step: settings.step,
          decks: settings.decks,
          summary,
          ratings: rate(log),
          log,
        });
      }
      setResult({ log, summary });
      setScreen('summary');
    },
    [settings],
  );

  if (screen === 'table') return <TableScreen settings={settings} onFinish={finish} />;
  if (screen === 'summary' && result) {
    return (
      <SummaryScreen
        step={settings.step}
        log={result.log}
        summary={result.summary}
        onAgain={() => setScreen('setup')}
        onHistory={() => setScreen('history')}
      />
    );
  }
  if (screen === 'history') return <HistoryScreen onBack={() => setScreen('setup')} />;
  return <SetupScreen onStart={start} onHistory={() => setScreen('history')} />;
}
