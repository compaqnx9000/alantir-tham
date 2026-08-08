import axios from 'axios';
import { getApiBaseUrl } from '@/runtimeConfig';

const client = axios.create({
  baseURL: getApiBaseUrl(),
  timeout: 8000,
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
    if (error.response?.status === 401) {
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
