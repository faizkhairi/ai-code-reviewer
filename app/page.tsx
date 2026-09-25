'use client';

import { useState, useRef, useEffect } from 'react';
import CodeEditor from '@/components/CodeEditor';
import ProviderToggle from '@/components/ProviderToggle';
import ReviewTypeSelector from '@/components/ReviewTypeSelector';
import ReviewOutput from '@/components/ReviewOutput';
import DemoBanner, { type Mode } from '@/components/demo-banner';
import { addToHistory } from '@/lib/history';
import { DEMO_DATA } from '@/lib/demo-reviews';
import type { SupportedLanguage, ReviewType } from '@/lib/prompts';
import type { Provider } from '@/lib/providers';

export default function Home() {
  const [code, setCode] = useState('');
  const [language, setLanguage] = useState<SupportedLanguage>('typescript');
  const [provider, setProvider] = useState<Provider>('openai');
  const [reviewType, setReviewType] = useState<ReviewType>('general');
  const [review, setReview] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [mode, setMode] = useState<Mode>('demo');
  const [apiKey, setApiKey] = useState('');
  const abortRef = useRef<AbortController | null>(null);
  const demoIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Load API key from localStorage on mount
  useEffect(() => {
    const stored = localStorage.getItem('byok-api-key');
    if (stored) setApiKey(stored);
  }, []);

  // Pre-fill sample code when review type changes in demo mode and editor is empty
  useEffect(() => {
    if (mode === 'demo' && !code.trim()) {
      const demo = DEMO_DATA[reviewType];
      setCode(demo.sampleCode);
      setLanguage(demo.language as SupportedLanguage);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reviewType, mode]);

  // Pre-fill on initial demo mode load
  useEffect(() => {
    if (mode === 'demo' && !code.trim()) {
      const demo = DEMO_DATA[reviewType];
      setCode(demo.sampleCode);
      setLanguage(demo.language as SupportedLanguage);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  function simulateDemoStream(text: string) {
    if (demoIntervalRef.current) clearInterval(demoIntervalRef.current);

    let pos = 0;
    setReview('');
    setIsStreaming(true);

    demoIntervalRef.current = setInterval(() => {
      if (pos >= text.length) {
        clearInterval(demoIntervalRef.current!);
        demoIntervalRef.current = null;
        setIsStreaming(false);
        addToHistory({
          code,
          language,
          provider,
          reviewType,
          review: text,
        });
        return;
      }
      // Variable chunk size: 3–10 chars
      const chunkSize = Math.floor(Math.random() * 8) + 3;
      const nextPos = Math.min(pos + chunkSize, text.length);
      const chunk = text.slice(0, nextPos);
      setReview(chunk);
      pos = nextPos;
    }, Math.floor(Math.random() * 11) + 15); // 15–25ms interval
  }

  async function handleSubmit() {
    if (!code.trim() || isStreaming) return;

    if (mode === 'demo') {
      simulateDemoStream(DEMO_DATA[reviewType].sampleReview);
      return;
    }

    // BYOK mode: live API call with the visitor's own key
    if (!apiKey.trim()) {
      setReview('Error: Add your OpenAI or Anthropic API key to run a live review, or switch to demo mode.');
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setIsStreaming(true);
    setReview('');

    try {
      const res = await fetch('/api/review', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-API-Key': apiKey,
        },
        body: JSON.stringify({ code, language, provider, reviewType }),
        signal: controller.signal,
      });

      if (!res.ok || !res.body) {
        const errBody = await res.json().catch(() => null);
        throw new Error(errBody?.error ?? 'Failed to get review');
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let fullReview = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        fullReview += chunk;
        setReview(fullReview);
      }

      addToHistory({ code, language, provider, reviewType, review: fullReview });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setReview(`Error: ${(err as Error).message}`);
      }
    } finally {
      setIsStreaming(false);
    }
  }

  function handleStop() {
    if (demoIntervalRef.current) {
      clearInterval(demoIntervalRef.current);
      demoIntervalRef.current = null;
    }
    abortRef.current?.abort();
    setIsStreaming(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <DemoBanner
        mode={mode}
        onModeChange={setMode}
        apiKey={apiKey}
        onApiKeyChange={setApiKey}
      />

      <div>
        <h1 className="text-2xl font-bold tracking-tight">Review Your Code</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Paste code, pick a provider and review type, then get instant AI feedback.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="flex flex-col gap-5">
          <CodeEditor
            code={code}
            language={language}
            onCodeChange={setCode}
            onLanguageChange={setLanguage}
            disabled={isStreaming}
          />
          <ProviderToggle
            provider={provider}
            onChange={setProvider}
            disabled={isStreaming || mode === 'demo'}
          />
          <ReviewTypeSelector
            reviewType={reviewType}
            onChange={setReviewType}
            disabled={isStreaming}
          />
          <button
            onClick={isStreaming ? handleStop : handleSubmit}
            disabled={!code.trim() && !isStreaming}
            className="rounded-xl bg-blue-600 px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isStreaming ? 'Stop' : mode === 'demo' ? 'Run Demo Review' : 'Review Code'}
          </button>
        </div>

        <div>
          <ReviewOutput content={review} isStreaming={isStreaming} />
        </div>
      </div>
    </div>
  );
}
