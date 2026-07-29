import axios from 'axios';
import { config } from '../../config';

export async function askQuestion(question: string, token: string) {
  const { data } = await axios.post(`${config.aiServiceUrl}/ai/ask`, {
    question,
    token,
  });
  return data;
}
