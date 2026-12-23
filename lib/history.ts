import type { ReviewType } from './prompts';
import type { Provider } from './providers';

export interface ReviewEntry {
  id: string;
  code: string;
  language: string;
  provider: Provider;
  reviewType: ReviewType;
  review: string;
  timestamp: number;
}

const STORAGE_KEY = 'ai-code-reviewer-history';
const MAX_ENTRIES = 50;

export function getHistory(): ReviewEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

const EMPTY_HISTORY: ReviewEntry[] = [];
let cachedRaw: string | null = null;
let cachedEntries: ReviewEntry[] = EMPTY_HISTORY;

/**
 * Stable snapshot for useSyncExternalStore: returns the same array until the
 * stored value changes, so React does not see a new value on every render.
 */
export function getHistorySnapshot(): ReviewEntry[] {
  if (typeof window === 'undefined') return EMPTY_HISTORY;
  let raw: string | null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    return EMPTY_HISTORY;
  }
  if (raw === cachedRaw) return cachedEntries;
  cachedRaw = raw;
  try {
    cachedEntries = raw ? JSON.parse(raw) : EMPTY_HISTORY;
  } catch {
    cachedEntries = EMPTY_HISTORY;
  }
  return cachedEntries;
}

export function getServerHistorySnapshot(): ReviewEntry[] {
  return EMPTY_HISTORY;
}

export function addToHistory(entry: Omit<ReviewEntry, 'id' | 'timestamp'>): ReviewEntry {
  const full: ReviewEntry = {
    ...entry,
    id: crypto.randomUUID(),
    timestamp: Date.now(),
  };
  const history = getHistory();
  history.unshift(full);
  if (history.length > MAX_ENTRIES) history.length = MAX_ENTRIES;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  return full;
}

export function deleteFromHistory(id: string): void {
  const history = getHistory().filter((e) => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}

export function clearHistory(): void {
  localStorage.removeItem(STORAGE_KEY);
}
