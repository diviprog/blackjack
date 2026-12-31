import {
  addHistory,
  DEFAULT_SETTINGS,
  loadHistory,
  loadSettings,
  saveSettings,
  settingsError,
  type HistoryEntry,
} from './storage';
import { check, log } from './game/testHelpers';

function memoryStore(initial: Record<string, string> = {}): Storage {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  } as Storage;
}

function entry(date: string): HistoryEntry {
  return {
    date,
    step: 2,
    decks: 6,
    summary: {
      checks: 1,
      checksExact: 1,
      avgOff: 0,
      decisionPct: 100,
      avgDecisionMs: 1000,
      lookedUp: 0,
      betPct: null,
      endingBankroll: 1000,
    },
  };
}

test('settings round-trip', () => {
  const store = memoryStore();
  saveSettings({ ...DEFAULT_SETTINGS, decks: 8, step: 3 }, store);
  expect(loadSettings(store)).toEqual({ ...DEFAULT_SETTINGS, decks: 8, step: 3 });
});

test('missing or corrupt data falls back to defaults', () => {
  expect(loadSettings(memoryStore())).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings(memoryStore({ 'bjc.settings': '{not json' }))).toEqual(DEFAULT_SETTINGS);
  expect(loadSettings(memoryStore({ 'bjc.settings': '{"decks":5}' }))).toEqual(DEFAULT_SETTINGS);
  expect(loadHistory(memoryStore({ 'bjc.history': 'null' }))).toEqual([]);
  expect(loadHistory(memoryStore({ 'bjc.history': '{not json' }))).toEqual([]);
});

test('history is newest first', () => {
  const store = memoryStore();
  addHistory(entry('2026-12-24T10:00:00Z'), store);
  addHistory(entry('2026-12-25T10:00:00Z'), store);
  expect(loadHistory(store).map((e) => e.date)).toEqual([
    '2026-12-25T10:00:00Z',
    '2026-12-24T10:00:00Z',
  ]);
});

test('settings that cannot be played are rejected', () => {
  expect(settingsError(DEFAULT_SETTINGS)).toBeNull();
  expect(settingsError({ ...DEFAULT_SETTINGS, bankroll: 5, unit: 10 })).toBe(
    'Bankroll must cover at least one unit.',
  );
  expect(settingsError({ ...DEFAULT_SETTINGS, unit: 0 })).toBe('Unit must be more than zero.');
  expect(settingsError({ ...DEFAULT_SETTINGS, bankroll: NaN })).toBe('Enter a bankroll.');
  expect(settingsError({ ...DEFAULT_SETTINGS, unit: NaN })).toBe('Enter a unit size.');
});

test('works without browser storage', () => {
  // No store passed and no usable window.localStorage (blocked site data behaves the same).
  expect(loadSettings()).toEqual(DEFAULT_SETTINGS);
  expect(loadHistory()).toEqual([]);
  expect(() => saveSettings(DEFAULT_SETTINGS)).not.toThrow();
  expect(() => addHistory(entry('2026-12-24T10:00:00Z'))).not.toThrow();
});

test('settings saved before "Other players" keep their values', () => {
  const old = { step: 3, decks: 8, pace: 'fast', bankroll: 500, unit: 25 };
  const load = (value: object) =>
    loadSettings(memoryStore({ 'bjc.settings': JSON.stringify(value) }));
  expect(load(old)).toEqual({ ...old, others: 2 });
  expect(load({ ...old, others: 7 })).toEqual({ ...old, others: 2 });
  expect(load({ ...old, others: 0 })).toEqual({ ...old, others: 0 });
});

const rated = (date: string): HistoryEntry => ({
  ...entry(date),
  ratings: { overall: 80, counting: 80, actions: 80, betting: null },
  log: log({ checks: [check(1)] }),
});

test('ratings and detail are kept, beside sessions from before they existed', () => {
  const store = memoryStore();
  addHistory(entry('old'), store);
  addHistory(rated('new'), store);
  expect(loadHistory(store)).toEqual([rated('new'), entry('old')]);
});

test('detail is kept for the latest 50 sessions, ratings for all', () => {
  const store = memoryStore();
  for (let i = 1; i <= 51; i++) addHistory(rated(String(i)), store);
  const history = loadHistory(store);
  expect(history).toHaveLength(51);
  expect(history.filter((e) => e.log)).toHaveLength(50);
  expect(history[50]).toMatchObject({ date: '1', ratings: { overall: 80 } });
  expect(history[50].log).toBeUndefined();
});

test('when storage is full, older detail goes first and the ratings are still saved', () => {
  const roomForLogs = (room: number) => {
    const store = memoryStore();
    const set = store.setItem.bind(store);
    store.setItem = (key, value) => {
      if (value.split('"startingBankroll"').length - 1 > room) throw new Error('full');
      set(key, value);
    };
    addHistory(rated('1'), store);
    addHistory(rated('2'), store);
    return loadHistory(store).map((e) => [e.date, e.ratings?.overall, e.log !== undefined]);
  };
  const store = memoryStore();
  const set = store.setItem.bind(store);
  store.setItem = (key, value) => {
    if (value.split('"startingBankroll"').length - 1 > 38) throw new Error('full');
    set(key, value);
  };
  for (let i = 1; i <= 39; i++) addHistory(rated(String(i)), store);
  expect(loadHistory(store).filter((e) => e.log)).toHaveLength(25); // not all the way down to 1
  expect(roomForLogs(1)).toEqual([['2', 80, true], ['1', 80, false]]);
  expect(roomForLogs(0)).toEqual([['2', 80, false], ['1', 80, false]]);
});
