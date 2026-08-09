import axios from 'axios';
import { config } from '../../config';

export async function askQuestion(
  question: string,
  token: string,
  objectId?: string
) {
  const { data } = await axios.post(
    `${config.aiServiceUrl}/ai/ask`,
    {
      question,
      token,
      object_id: objectId || undefined,
    },
    { timeout: objectId ? 90_000 : 45_000 }
  );
  return data;
}

export async function analyze(
  type: string,
  token: string,
  question = '',
  context?: Record<string, any>
) {
  const { data } = await axios.post(
    `${config.aiServiceUrl}/ai/analyze`,
    {
      type,
      token,
      question,
      ...(context ? { context } : {}),
    },
    { timeout: type === 'investigation' ? 90_000 : 45_000 }
  );
  return data;
}
