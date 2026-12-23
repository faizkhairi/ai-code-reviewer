'use client';

import { useSyncExternalStore } from 'react';
import {
  getHistorySnapshot,
  getServerHistorySnapshot,
  subscribeHistory,
  type ReviewEntry,
} from './history';

/** Stored review history; null until it has been read in the browser. */
export function useHistoryEntries(): readonly ReviewEntry[] | null {
  return useSyncExternalStore(subscribeHistory, getHistorySnapshot, getServerHistorySnapshot);
}
