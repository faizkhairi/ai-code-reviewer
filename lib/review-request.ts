import { SUPPORTED_LANGUAGES, type ReviewType, type SupportedLanguage } from '@/lib/prompts';
import type { Provider } from '@/lib/providers';

// ~5k tokens of code. Keeps a single request cheap and bounded.
export const MAX_CODE_CHARS = 20_000;

const PROVIDERS: readonly Provider[] = ['openai', 'anthropic'];
const REVIEW_TYPES: readonly ReviewType[] = ['general', 'security', 'performance', 'bugs'];

export interface ReviewRequest {
  code: string;
  language: SupportedLanguage;
  provider: Provider;
  reviewType: ReviewType;
}

export type ValidationResult =
  | { ok: true; value: ReviewRequest }
  | { ok: false; status: 400 | 413; error: string };

export function validateReviewRequest(body: unknown): ValidationResult {
  if (!body || typeof body !== 'object') {
    return { ok: false, status: 400, error: 'Invalid JSON body' };
  }
  const { code, language, provider, reviewType } = body as Record<string, unknown>;

  if (typeof code !== 'string' || !code.trim()) {
    return { ok: false, status: 400, error: 'Missing required fields' };
  }
  if (code.length > MAX_CODE_CHARS) {
    return { ok: false, status: 413, error: `Code exceeds ${MAX_CODE_CHARS} characters` };
  }
  if (!SUPPORTED_LANGUAGES.includes(language as SupportedLanguage)) {
    return { ok: false, status: 400, error: 'Unsupported language' };
  }
  if (!PROVIDERS.includes(provider as Provider)) {
    return { ok: false, status: 400, error: 'Unsupported provider' };
  }
  if (!REVIEW_TYPES.includes(reviewType as ReviewType)) {
    return { ok: false, status: 400, error: 'Unsupported review type' };
  }

  return {
    ok: true,
    value: {
      code,
      language: language as SupportedLanguage,
      provider: provider as Provider,
      reviewType: reviewType as ReviewType,
    },
  };
}
