export interface AiCitation {
  kind: 'observation' | 'link' | string;
  id: string;
  label?: string;
  source?: string;
  observedAt?: string;
  ingestedAt?: string;
  confidence?: number | string | null;
  relType?: string;
  otherName?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  type?: string;
  context?: any;
  citations?: AiCitation[];
  suggested?: string[];
}

export interface AskResult {
  answer: string;
  type: string;
  context: any;
  citations?: AiCitation[];
  suggested?: string[];
}

export interface AnalyzeResult {
  result: string;
  type: string;
  context: any;
}

/** Sentinel question for object-scoped briefing (ai-service). */
export const OBJECT_BRIEF_QUESTION = '__object_brief__';
export const OBJECT_EXPLAIN_QUESTION = '__object_explain__';
export const OBJECT_NEXT_QUESTION = '__object_next__';
