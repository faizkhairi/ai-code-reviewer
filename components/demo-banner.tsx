'use client';

import { useEffect } from 'react';

export type Mode = 'demo' | 'byok';

interface DemoBannerProps {
  mode: Mode;
  onModeChange: (mode: Mode) => void;
  apiKey: string;
  onApiKeyChange: (key: string) => void;
}

export default function DemoBanner({
  mode,
  onModeChange,
  apiKey,
  onApiKeyChange,
}: DemoBannerProps) {
  // Persist API key to localStorage
  useEffect(() => {
    if (apiKey) {
      localStorage.setItem('byok-api-key', apiKey);
    } else {
      localStorage.removeItem('byok-api-key');
    }
  }, [apiKey]);

  return (
    <div className="rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 dark:border-blue-900 dark:bg-blue-950/40">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        {/* Status text */}
        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex h-2 w-2 shrink-0 rounded-full ${
              mode === 'demo'
                ? 'bg-amber-400'
                : apiKey
                ? 'bg-emerald-400'
                : 'bg-red-400'
            }`}
          />
          <p className="text-sm text-blue-800 dark:text-blue-200">
            {mode === 'demo' ? (
              <>
                <span className="font-medium">Demo mode</span> — showing pre-computed reviews.
                Switch to live mode to use real AI.
              </>
            ) : apiKey ? (
              <>
                <span className="font-medium">Live mode</span> — using your API key for real
                reviews.
              </>
            ) : (
              <>
                <span className="font-medium">Live mode</span> — paste an OpenAI or Anthropic
                key below to enable.
              </>
            )}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="flex shrink-0 items-center gap-1 rounded-lg border border-blue-200 bg-white p-0.5 dark:border-blue-800 dark:bg-zinc-900">
          <button
            onClick={() => onModeChange('demo')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'demo'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Demo
          </button>
          <button
            onClick={() => onModeChange('byok')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-all ${
              mode === 'byok'
                ? 'bg-blue-600 text-white shadow-sm'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-100'
            }`}
          >
            Live (BYOK)
          </button>
        </div>
      </div>

      {/* API key input — only in byok mode */}
      {mode === 'byok' && (
        <div className="mt-3 flex items-center gap-2">
          <input
            type="password"
            value={apiKey}
            onChange={(e) => onApiKeyChange(e.target.value)}
            placeholder="sk-... or sk-ant-... (OpenAI or Anthropic key)"
            className="flex-1 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm text-zinc-900 placeholder-zinc-400 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500 dark:border-blue-800 dark:bg-zinc-900 dark:text-zinc-100 dark:placeholder-zinc-500"
          />
          {apiKey && (
            <button
              onClick={() => onApiKeyChange('')}
              className="shrink-0 rounded-lg border border-blue-200 bg-white px-3 py-2 text-xs text-zinc-500 transition-colors hover:border-red-300 hover:text-red-500 dark:border-blue-800 dark:bg-zinc-900"
            >
              Clear
            </button>
          )}
        </div>
      )}
    </div>
  );
}
