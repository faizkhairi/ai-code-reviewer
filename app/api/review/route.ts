import { streamText } from 'ai';
import { createOpenAI } from '@ai-sdk/openai';
import { createAnthropic } from '@ai-sdk/anthropic';
import { getSystemPrompt, type ReviewType } from '@/lib/prompts';
import type { Provider } from '@/lib/providers';

export async function POST(req: Request) {
  const { code, language, provider, reviewType } = (await req.json()) as {
    code: string;
    language: string;
    provider: Provider;
    reviewType: ReviewType;
  };

  if (!code || !language || !provider || !reviewType) {
    return Response.json({ error: 'Missing required fields' }, { status: 400 });
  }

  const visitorKey = req.headers.get('x-api-key') ?? undefined;
  const openaiKey = visitorKey || process.env.OPENAI_API_KEY || '';
  const anthropicKey = visitorKey || process.env.ANTHROPIC_API_KEY || '';

  if (!visitorKey && !process.env.OPENAI_API_KEY && !process.env.ANTHROPIC_API_KEY) {
    return Response.json(
      { error: 'No API key available. Use demo mode or provide your own key.' },
      { status: 422 },
    );
  }

  let model;
  if (provider === 'openai') {
    const client = createOpenAI({ apiKey: openaiKey });
    model = client('gpt-4o');
  } else {
    const client = createAnthropic({ apiKey: anthropicKey });
    model = client('claude-sonnet-4-5-20250929');
  }

  const result = streamText({
    model,
    system: getSystemPrompt(reviewType),
    prompt: `Review this ${language} code:\n\`\`\`${language}\n${code}\n\`\`\``,
  });

  return result.toTextStreamResponse();
}
