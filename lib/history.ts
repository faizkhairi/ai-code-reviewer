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
const EMPTY_HISTORY: readonly ReviewEntry[] = [];

/** Parses the stored value; anything that is not a JSON array of entries counts as empty. */
function parseEntries(raw: string | null): ReviewEntry[] | null {
  if (!raw) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return null;
    // Drop malformed items (null, numbers, objects without an id)
    return parsed.filter(
      (e): e is ReviewEntry => typeof e === 'object' && e !== null && typeof e.id === 'string',
    );
  } catch {
    return null;
  }
}

function readRaw(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** A fresh, mutable copy of the stored history. */
export function getHistory(): ReviewEntry[] {
  return parseEntries(readRaw()) ?? [];
}

let cachedRaw: string | null = null;
let cachedEntries: readonly ReviewEntry[] = EMPTY_HISTORY;

/**
 * Stable snapshot for useSyncExternalStore: returns the same array until the
 * stored value changes, so React does not see a new value on every render.
 */
export function getHistorySnapshot(): readonly ReviewEntry[] {
  const raw = readRaw();
  if (raw === cachedRaw) return cachedEntries;
  cachedRaw = raw;
  cachedEntries = parseEntries(raw) ?? EMPTY_HISTORY;
  return cachedEntries;
}

/** Server and hydration snapshot: null means history has not been read yet. */
export function getServerHistorySnapshot(): null {
  return null;
}

const listeners = new Set<() => void>();

function emitChange(): void {
  listeners.forEach((listener) => listener());
}

/** Subscribes to history changes from this tab and from other tabs. */
export function subscribeHistory(listener: () => void): () => void {
  listeners.add(listener);
  window.addEventListener('storage', listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', listener);
  };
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
  emitChange();
  return full;
}

export function deleteFromHistory(id: string): void {
  const history = getHistory().filter((e) => e.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
  emitChange();
}

export function clearHistory(): void {
  localStorage.removeItem(STORAGE_KEY);
  emitChange();
}
