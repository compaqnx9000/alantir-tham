import client from './client';
import type { AskResult } from '@/types/ai';

export function ask(question: string) {
  return client.post<AskResult>('/ai/ask', { question });
}
