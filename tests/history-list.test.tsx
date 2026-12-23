import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent } from '@testing-library/react';
import HistoryList from '@/components/HistoryList';
import { getHistorySnapshot } from '@/lib/history';

const STORAGE_KEY = 'ai-code-reviewer-history';

const entry = {
  id: 'entry-1',
  code: 'const a = 1;',
  language: 'typescript',
  provider: 'openai',
  reviewType: 'general',
  review: 'Looks fine.',
  timestamp: 1_700_000_000_000,
};

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('getHistorySnapshot', () => {
  it('returns the same array while storage is unchanged', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    const first = getHistorySnapshot();
    expect(getHistorySnapshot()).toBe(first);
    expect(first).toHaveLength(1);
  });

  it('returns a new array after storage changes', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    const first = getHistorySnapshot();
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, { ...entry, id: 'entry-2' }]));
    const second = getHistorySnapshot();
    expect(second).not.toBe(first);
    expect(second).toHaveLength(2);
  });

  it('returns the same empty array when storage is empty', () => {
    expect(getHistorySnapshot()).toBe(getHistorySnapshot());
    expect(getHistorySnapshot()).toEqual([]);
  });
});

describe('HistoryList', () => {
  it('renders stored reviews without an update loop', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
    expect(screen.getByText('typescript')).toBeInTheDocument();
    const loopErrors = errors.mock.calls.filter((c) =>
      String(c[0]).match(/getSnapshot should be cached|Maximum update depth/),
    );
    expect(loopErrors).toEqual([]);
  });

  it('shows the empty state when there is no history', () => {
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText(/No reviews yet/)).toBeInTheDocument();
  });

  it('re-renders after a delete', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, { ...entry, id: 'entry-2', language: 'python' }]));
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('2 reviews')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: /delete/i })[0]);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
  });
});
