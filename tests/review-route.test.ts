// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { streamText } = vi.hoisted(() => ({
  streamText: vi.fn(() => ({ toTextStreamResponse: () => new Response('ok') })),
}));
vi.mock('ai', () => ({ streamText }));
vi.mock('@ai-sdk/openai', () => ({ createOpenAI: vi.fn(() => vi.fn(() => 'openai-model')) }));
vi.mock('@ai-sdk/anthropic', () => ({ createAnthropic: vi.fn(() => vi.fn(() => 'anthropic-model')) }));

import { POST } from '@/app/api/review/route';
import { MAX_CODE_CHARS } from '@/lib/review-request';

const valid = { code: 'const a = 1;', language: 'typescript', provider: 'openai', reviewType: 'general' };

function request(body: unknown, key?: string) {
  return new Request('http://localhost/api/review', {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(key ? { 'x-api-key': key } : {}) },
    body: JSON.stringify(body),
  });
}

describe('POST /api/review', () => {
  beforeEach(() => {
    streamText.mockClear();
    process.env.OPENAI_API_KEY = 'server-openai-key';
    process.env.ANTHROPIC_API_KEY = 'server-anthropic-key';
  });

  it('rejects requests without a visitor key even when server keys are set', async () => {
    const res = await POST(request(valid));
    expect(res.status).toBe(401);
    expect(streamText).not.toHaveBeenCalled();
  });

  it('rejects a whitespace-only key', async () => {
    const res = await POST(request(valid, '   '));
    expect(res.status).toBe(401);
    expect(streamText).not.toHaveBeenCalled();
  });

  it('rejects oversized code with 413', async () => {
    const res = await POST(request({ ...valid, code: 'x'.repeat(MAX_CODE_CHARS + 1) }, 'sk-visitor'));
    expect(res.status).toBe(413);
    expect(streamText).not.toHaveBeenCalled();
  });

  it.each([
    ['provider', { ...valid, provider: 'gemini' }],
    ['reviewType', { ...valid, reviewType: 'style' }],
    ['language', { ...valid, language: 'cobol' }],
    ['code', { ...valid, code: '' }],
  ])('rejects an invalid %s with 400', async (_field, body) => {
    const res = await POST(request(body, 'sk-visitor'));
    expect(res.status).toBe(400);
    expect(streamText).not.toHaveBeenCalled();
  });

  it('rejects a malformed JSON body with 400', async () => {
    const res = await POST(
      new Request('http://localhost/api/review', {
        method: 'POST',
        headers: { 'x-api-key': 'sk-visitor' },
        body: '{not json',
      }),
    );
    expect(res.status).toBe(400);
  });

  it('streams a review with the visitor key', async () => {
    const { createOpenAI } = await import('@ai-sdk/openai');
    const res = await POST(request(valid, 'sk-visitor'));
    expect(res.status).toBe(200);
    expect(streamText).toHaveBeenCalledOnce();
    expect(createOpenAI).toHaveBeenCalledWith({ apiKey: 'sk-visitor' });
  });
});
