import type { Others } from './game/seating';
import type { Summary } from './game/session';

export interface Settings {
  step: 1 | 2 | 3;
  decks: 4 | 6 | 8;
  others: Others; // other players at the table
  pace: 'slow' | 'medium' | 'fast';
  bankroll: number;
  unit: number;
}

export const DEFAULT_SETTINGS: Settings = {
  step: 2,
  decks: 6,
  others: 2,
  pace: 'medium',
  bankroll: 1000,
  unit: 10,
};

export interface HistoryEntry {
  date: string; // ISO
  step: 1 | 2 | 3;
  decks: 4 | 6 | 8;
  summary: Summary;
}

const SETTINGS_KEY = 'bjc.settings';
const HISTORY_KEY = 'bjc.history';

/** Why these settings cannot be played, or null if they can. */
export function settingsError(s: Settings): string | null {
  if (!Number.isFinite(s.bankroll)) return 'Enter a bankroll.';
  if (!Number.isFinite(s.unit)) return 'Enter a unit size.';
  if (s.unit <= 0) return 'Unit must be more than zero.';
  if (s.bankroll < s.unit) return 'Bankroll must cover at least one unit.';
  return null;
}

// `window.localStorage` itself throws when the browser blocks site data, so it
// is only touched inside the try blocks below.
function read(key: string, store?: Storage): unknown {
  try {
    const raw = (store ?? window.localStorage).getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function write(key: string, value: unknown, store?: Storage): void {
  try {
    (store ?? window.localStorage).setItem(key, JSON.stringify(value));
  } catch {
    // Storage full or blocked: the app still works, it just will not remember.
  }
}

function isSettings(v: unknown): v is Settings {
  if (typeof v !== 'object' || v === null) return false;
  const s = v as Settings;
  return (
    [1, 2, 3].includes(s.step) &&
    [4, 6, 8].includes(s.decks) &&
    ['slow', 'medium', 'fast'].includes(s.pace) &&
    typeof s.bankroll === 'number' &&
    typeof s.unit === 'number' &&
    settingsError(s) === null
  );
}

export function loadSettings(store?: Storage): Settings {
  const v = read(SETTINGS_KEY, store);
  if (!isSettings(v)) return DEFAULT_SETTINGS;
  // Settings saved before "Other players" existed do not have it.
  const others = [0, 1, 2, 3, 4].includes(v.others) ? v.others : DEFAULT_SETTINGS.others;
  const { step, decks, pace, bankroll, unit } = v;
  return { step, decks, others, pace, bankroll, unit };
}

export function saveSettings(s: Settings, store?: Storage): void {
  write(SETTINGS_KEY, s, store);
}

export function loadHistory(store?: Storage): HistoryEntry[] {
  const v = read(HISTORY_KEY, store);
  if (!Array.isArray(v)) return [];
  return v.filter((e) => typeof e === 'object' && e !== null && typeof e.summary === 'object' && e.summary !== null);
}

/** Adds a session to the front of the history. */
export function addHistory(e: HistoryEntry, store?: Storage): void {
  write(HISTORY_KEY, [e, ...loadHistory(store)], store);
}
