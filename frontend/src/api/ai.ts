import client from './client';
import type { AskResult, AnalyzeResult } from '@/types/ai';
import {
  OBJECT_BRIEF_QUESTION,
  OBJECT_EXPLAIN_QUESTION,
  OBJECT_NEXT_QUESTION,
} from '@/types/ai';

export function ask(
  question: string,
  opts?: { objectId?: string; timeoutMs?: number }
) {
  return client.post<AskResult>(
    '/ai/ask',
    {
      question,
      objectId: opts?.objectId || undefined,
    },
    { timeout: opts?.timeoutMs ?? 45_000 }
  );
}

/** One-click object assessment with citations. */
export function askObjectBrief(objectId: string) {
  return ask(OBJECT_BRIEF_QUESTION, { objectId, timeoutMs: 90_000 });
}

export function askObjectExplain(objectId: string) {
  return ask(OBJECT_EXPLAIN_QUESTION, { objectId, timeoutMs: 60_000 });
}

export function askObjectNextSteps(objectId: string) {
  return ask(OBJECT_NEXT_QUESTION, { objectId, timeoutMs: 60_000 });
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

/** Review a single COA plan in-panel. */
export function analyzeCoaReview(context: Record<string, any>, question = '') {
  return analyze('coa_review', question, { context, timeoutMs: 60_000 });
}
