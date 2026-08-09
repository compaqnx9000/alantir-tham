import axios from 'axios';
import { getApiBaseUrl } from '@/runtimeConfig';

const client = axios.create({
  baseURL: getApiBaseUrl(),
  // Cloud RTT can spike; 8s caused false "login failed" on slow links.
  timeout: 30000,
});

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('sa_token');
  if (token && config.headers) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

client.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    const url = String(error.config?.url || '');
    const isAuthAttempt = url.includes('/auth/login') || url.includes('/auth/register');
    if (status === 401 && !isAuthAttempt) {
      localStorage.removeItem('sa_token');
      const path = window.location.pathname;
      if (path !== '/login') {
        const redirect = encodeURIComponent(path + window.location.search);
        window.location.href = `/login?redirect=${redirect}`;
      }
    }
    return Promise.reject(error);
  }
);

export default client;
