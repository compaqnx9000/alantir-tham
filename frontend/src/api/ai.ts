import client from './client';
import type { AskResult, AnalyzeResult } from '@/types/ai';

export function ask(question: string) {
  return client.post<AskResult>('/ai/ask', { question });
}

export function analyze(type: string, question = '') {
  return client.post<AnalyzeResult>('/ai/analyze', { type, question });
}
