import axios from 'axios';
import { config } from '../../config';

export async function askQuestion(question: string, token: string) {
  const { data } = await axios.post(`${config.aiServiceUrl}/ai/ask`, {
    question,
    token,
  });
  return data;
}

export async function analyze(type: string, token: string, question = '') {
  const { data } = await axios.post(`${config.aiServiceUrl}/ai/analyze`, {
    type,
    token,
    question,
  });
  return data;
}
