<template>
  <div class="login">
    <div class="backdrop"></div>
    <form class="panel" @submit.prevent="handleLogin">
      <div class="brand-row">
        <span class="mark">ZeroGLab</span>
        <div>
          <p class="gotham-label">ZeroGLab</p>
          <h1>{{ t('page.login') }}</h1>
        </div>
      </div>
      <label class="field">
        <span class="gotham-label">Username</span>
        <input
          v-model="form.username"
          type="text"
          required
          autocomplete="username"
        />
      </label>
      <label class="field">
        <span class="gotham-label">Password</span>
        <input
          v-model="form.password"
          type="password"
          required
          autocomplete="current-password"
        />
      </label>
      <button type="submit" :disabled="loading">
        {{ loading ? 'AUTHENTICATING...' : 'ENTER' }}
      </button>
      <p v-if="error" class="error">{{ error }}</p>
    </form>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useI18n } from '@/composables/useI18n';

const form = reactive({ username: '', password: '' });
const loading = ref(false);
const error = ref('');
const auth = useAuthStore();
const router = useRouter();
const { t } = useI18n();

async function handleLogin() {
  loading.value = true;
  error.value = '';
  try {
    await auth.login(form);
    const redirect =
      typeof router.currentRoute.value.query.redirect === 'string'
        ? router.currentRoute.value.query.redirect
        : '/globe';
    await router.push(redirect || '/globe');
  } catch (err: any) {
    if (err.code === 'ECONNABORTED' || /timeout/i.test(String(err.message || ''))) {
      error.value = '连接超时，请重试（网络较慢时可能需要多试一次）';
    } else {
      error.value = err.response?.data?.message || '登录失败，请检查用户名或密码';
    }
  } finally {
    loading.value = false;
  }
}
</script>

<style scoped>
.login {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100vh;
  overflow: hidden;
}

.backdrop {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(ellipse 70% 50% at 70% 20%, rgba(212, 160, 23, 0.08), transparent 55%),
    linear-gradient(160deg, #05070a 0%, #10161f 45%, #07090c 100%);
}

.backdrop::after {
  content: '';
  position: absolute;
  inset: 0;
  background-image: linear-gradient(rgba(232, 226, 210, 0.03) 1px, transparent 1px),
    linear-gradient(90deg, rgba(232, 226, 210, 0.03) 1px, transparent 1px);
  background-size: 48px 48px;
  mask-image: radial-gradient(ellipse 60% 50% at 50% 50%, black, transparent);
}

.panel {
  position: relative;
  width: min(380px, calc(100vw - 2rem));
  display: flex;
  flex-direction: column;
  gap: 1rem;
  padding: 1.75rem 1.5rem;
  background: var(--gotham-panel-solid);
  border: 1px solid var(--gotham-border);
}

.brand-row {
  display: flex;
  gap: 0.85rem;
  align-items: center;
  margin-bottom: 0.5rem;
}

.mark {
  display: flex;
  align-items: center;
  justify-content: center;
  min-width: 42px;
  height: 42px;
  padding: 0 0.55rem;
  border: 1px solid var(--gotham-accent);
  color: var(--gotham-accent);
  font-weight: 700;
  letter-spacing: 0.08em;
  font-size: 11px;
  text-transform: none;
  white-space: nowrap;
}

h1 {
  margin: 0.15rem 0 0;
  font-size: 1.4rem;
  font-weight: 600;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.error {
  margin: 0;
  color: var(--gotham-danger);
  font-size: 12px;
}
</style>
