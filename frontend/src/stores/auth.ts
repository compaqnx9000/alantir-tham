import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import * as authApi from '@/api/auth';
import type { User, LoginPayload } from '@/types/auth';

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('sa_token'));
  const user = ref<User | null>(null);
  const isAuthenticated = computed(() => !!token.value);

  async function login(payload: LoginPayload) {
    const { data } = await authApi.login(payload);
    token.value = data.token;
    user.value = data.user;
    localStorage.setItem('sa_token', data.token);
  }

  function logout() {
    token.value = null;
    user.value = null;
    localStorage.removeItem('sa_token');
  }

  async function restore() {
    if (!token.value) return;
    try {
      const { data } = await authApi.fetchMe();
      user.value = data;
    } catch {
      logout();
    }
  }

  function hasPermission(permission: string) {
    return user.value?.permissions.includes(permission) ?? false;
  }

  return { token, user, isAuthenticated, login, logout, restore, hasPermission };
});
