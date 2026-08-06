import client from './client';
import type { AskResult, AnalyzeResult } from '@/types/ai';

export function ask(question: string, opts?: { objectId?: string }) {
  return client.post<AskResult>('/ai/ask', {
    question,
    objectId: opts?.objectId || undefined,
  });
}

export function analyze(type: string, question = '') {
  return client.post<AnalyzeResult>('/ai/analyze', { type, question });
}
