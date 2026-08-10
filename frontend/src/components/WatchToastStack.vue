<template>
  <div class="wl-toast-stack" aria-live="polite">
    <div v-for="hit in watchlist.toastHits" :key="hit.id" class="wl-toast">
      <div class="main">
        <span class="gotham-label">{{ t('watchlist.toastLabel') }}</span>
        <strong>{{ hit.targetName || hit.targetId?.slice(0, 8) || '—' }}</strong>
        <p>{{ hit.summary || t('watchlist.hitDefault') }}</p>
        <time class="gotham-mono">{{ fmt(hit.createdAt) }}</time>
      </div>
      <div class="acts">
        <button type="button" class="act" @click="open(hit)">{{ t('watchlist.openPanel') }}</button>
        <button type="button" class="act dismiss" @click="watchlist.dismissToast(hit.id)">✕</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useI18n } from '@/composables/useI18n';
import { useWatchlistStore } from '@/stores/watchlist';
import type { WatchHit } from '@/api/watchlists';

const { t } = useI18n();
const watchlist = useWatchlistStore();

function fmt(iso: string) {
  try {
    return new Date(iso).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
  } catch {
    return iso;
  }
}

function open(hit: WatchHit) {
  watchlist.dismissToast(hit.id);
  void watchlist.markHitRead(hit.id);
  watchlist.openPanel();
}
</script>

<style scoped>
.wl-toast-stack {
  position: fixed;
  right: 1rem;
  bottom: 5.5rem;
  z-index: 1200;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  max-width: min(360px, calc(100vw - 2rem));
  pointer-events: none;
}

.wl-toast {
  pointer-events: auto;
  display: flex;
  gap: 0.5rem;
  padding: 0.55rem 0.65rem;
  background: rgba(10, 12, 16, 0.94);
  border: 1px solid rgba(94, 200, 200, 0.45);
  border-left: 3px solid #5ec8c8;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.45);
}

.main {
  flex: 1;
  min-width: 0;
}

.main .gotham-label {
  display: block;
  font-size: 9px;
  color: #5ec8c8;
  margin-bottom: 0.15rem;
}

.main strong {
  display: block;
  font-size: 12px;
  color: #e8e2d2;
}

.main p {
  margin: 0.2rem 0;
  font-size: 11px;
  color: #c5cad3;
}

.main time {
  font-size: 10px;
  color: #6a707a;
}

.acts {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.act {
  border: 1px solid rgba(255, 255, 255, 0.15);
  background: transparent;
  color: #c5cad3;
  font-size: 10px;
  padding: 0.2rem 0.4rem;
  cursor: pointer;
}

.act:hover {
  border-color: #5ec8c8;
  color: #5ec8c8;
}

.act.dismiss {
  opacity: 0.7;
}
</style>
