export interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  type?: string;
  context?: any;
}

export interface AskResult {
  answer: string;
  type: string;
  context: any;
}
