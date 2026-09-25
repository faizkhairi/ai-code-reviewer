import { streamText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { getSystemPrompt } from '@/lib/prompts';
import { validateReviewRequest } from '@/lib/review-request';

// Live reviews are bring-your-own-key only. The server's provider keys are
// reserved for the signed GitHub App job (/api/jobs/review-pr) and are never
// spent on anonymous requests. Demo mode runs entirely in the browser.
export async function POST(req: Request) {
  const apiKey = req.headers.get('x-api-key')?.trim();
  if (!apiKey) {
    return Response.json(
      { error: 'An API key is required for live reviews. Use demo mode or provide your own key.' },
      { status: 401 },
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = validateReviewRequest(body);
  if (!parsed.ok) {
    return Response.json({ error: parsed.error }, { status: parsed.status });
  }
  const { code, language, provider, reviewType } = parsed.value;

  const model =
    provider === 'openai'
      ? createOpenAI({ apiKey })('gpt-4o')
      : createAnthropic({ apiKey })('claude-sonnet-4-5-20250929');

  const result = streamText({
    model,
    system: getSystemPrompt(reviewType),
    prompt: `Review this ${language} code:\n\`\`\`${language}\n${code}\n\`\`\``,
  });

  return result.toTextStreamResponse();
}
