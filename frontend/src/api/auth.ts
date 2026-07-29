import client from './client';
import type { LoginPayload, LoginResult, User } from '@/types/auth';

export function login(payload: LoginPayload) {
  return client.post<LoginResult>('/auth/login', payload);
}

export function fetchMe() {
  return client.get<User>('/auth/me');
}
