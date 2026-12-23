import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, act } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import HistoryList from '@/components/HistoryList';
import HistoryPage from '@/app/history/page';
import { addToHistory, getHistory, getHistorySnapshot, subscribeHistory } from '@/lib/history';

// Make React report state updates that happen outside act()
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

let consoleError: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  localStorage.clear();
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  // Any React error (update loop, hydration mismatch, act warning) fails the test
  expect(consoleError).not.toHaveBeenCalled();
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

  it.each(['null', '{}', '"text"', '42', 'not json'])('treats stored value %s as empty', (raw) => {
    localStorage.setItem(STORAGE_KEY, raw);
    expect(getHistorySnapshot()).toEqual([]);
    expect(getHistory()).toEqual([]);
  });
});

describe('HistoryList', () => {
  it('renders stored reviews without an update loop', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
    expect(screen.getByText('typescript')).toBeInTheDocument();
  });

  it('shows the empty state when there is no history', () => {
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText(/No reviews yet/)).toBeInTheDocument();
  });

  it('shows the empty state when the stored value is not a list', () => {
    localStorage.setItem(STORAGE_KEY, 'null');
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText(/No reviews yet/)).toBeInTheDocument();
  });

  it('re-renders after a delete', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, { ...entry, id: 'entry-2', language: 'python' }]));
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('2 reviews')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
  });

  it('updates when a review is saved in the same tab', () => {
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText(/No reviews yet/)).toBeInTheDocument();
    act(() => {
      addToHistory({ code: 'x', language: 'go', provider: 'openai', reviewType: 'general', review: 'ok' });
    });
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
    expect(screen.getByText('go')).toBeInTheDocument();
  });

  it('updates when another tab changes the history', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
    act(() => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([entry, { ...entry, id: 'entry-2' }]));
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(screen.getByText('2 reviews')).toBeInTheDocument();
  });

  it('removes the same storage listener it added on unmount', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { unmount } = render(<HistoryList onSelect={() => {}} />);
    const added = add.mock.calls.filter((c) => c[0] === 'storage').map((c) => c[1]);
    expect(added).toHaveLength(1);
    unmount();
    const removed = remove.mock.calls.filter((c) => c[0] === 'storage').map((c) => c[1]);
    expect(removed).toEqual(added);
  });

  it('stops notifying a listener after it unsubscribes', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeHistory(listener);
    addToHistory({ code: 'a', language: 'go', provider: 'openai', reviewType: 'general', review: 'ok' });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    addToHistory({ code: 'b', language: 'go', provider: 'openai', reviewType: 'general', review: 'ok' });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('shows the empty state after Clear all', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.getByText(/No reviews yet/)).toBeInTheDocument();
  });

  it('keeps the list when Clear all is cancelled', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<HistoryList onSelect={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear all' }));
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
  });

  it('skips malformed stored items', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([null, 7, { code: 'no id' }, entry]));
    render(<HistoryList onSelect={() => {}} />);
    expect(screen.getByText('1 reviews')).toBeInTheDocument();
  });

  it('server-renders a loading state and hydrates to the stored reviews', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    const html = renderToString(<HistoryList onSelect={() => {}} />);
    expect(html).toContain('Loading history');
    expect(html).not.toContain('No reviews yet');

    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.appendChild(container);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(container, <HistoryList onSelect={() => {}} />);
    });
    expect(container.textContent).toContain('1 reviews');
    act(() => root?.unmount());
    container.remove();
  });
});

describe('HistoryPage', () => {
  it('clears the detail pane when the selected review is deleted', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify([entry]));
    render(<HistoryPage />);
    fireEvent.click(screen.getByText('typescript').closest('button')!);
    expect(screen.getByText('const a = 1;')).toBeInTheDocument();
    expect(screen.queryByText('Select a review to see details')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(screen.getByText('Select a review to see details')).toBeInTheDocument();
    expect(screen.queryByText('const a = 1;')).not.toBeInTheDocument();
  });
});
