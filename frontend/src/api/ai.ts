import client from './client';
import type { AskResult, AnalyzeResult } from '@/types/ai';

export function ask(question: string, opts?: { objectId?: string }) {
  return client.post<AskResult>('/ai/ask', {
    question,
    objectId: opts?.objectId || undefined,
  });
}

export function analyze(
  type: string,
  question = '',
  opts?: { context?: Record<string, any>; timeoutMs?: number }
) {
  return client.post<AnalyzeResult>(
    '/ai/analyze',
    {
      type,
      question,
      context: opts?.context,
    },
    { timeout: opts?.timeoutMs ?? (opts?.context ? 90_000 : 30_000) }
  );
}

/** Investigation-scoped AI ops briefing from pins + nearby + alerts. */
export function analyzeInvestigation(
  context: Record<string, any>,
  question = ''
) {
  return analyze('investigation', question, { context, timeoutMs: 90_000 });
}
