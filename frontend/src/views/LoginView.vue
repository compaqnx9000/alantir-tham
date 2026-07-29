<template>
  <div class="login-container">
    <form class="login-form" @submit.prevent="handleLogin">
      <h2>态势感知平台</h2>
      <input
        v-model="form.username"
        type="text"
        placeholder="用户名"
        required
        autocomplete="username"
      />
      <input
        v-model="form.password"
        type="password"
        placeholder="密码"
        required
        autocomplete="current-password"
      />
      <button type="submit" :disabled="loading">
        {{ loading ? '登录中...' : '登录' }}
      </button>
      <p v-if="error" class="error">{{ error }}</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';

const form = reactive({ username: '', password: '' });
const loading = ref(false);
const error = ref('');
const auth = useAuthStore();
const router = useRouter();

async function handleLogin() {
  loading.value = true;
  error.value = '';
  try {
    await auth.login(form);
    router.push('/');
  } catch (err: any) {
    error.value = err.response?.data?.message || '登录失败，请检查用户名或密码';
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login-container {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
  background: #f5f6f7;
}
.login-form {
  display: flex;
  flex-direction: column;
  gap: 1rem;
  width: 320px;
  padding: 2rem;
  background: white;
  border-radius: 8px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}
input,
button {
  padding: 0.75rem;
  font-size: 1rem;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
}
button {
  background: #1890ff;
  color: white;
  border: none;
  cursor: pointer;
}
button:disabled {
  background: #a0cfff;
  cursor: not-allowed;
}
.error {
  color: #f56c6c;
  margin: 0;
}
</style>
