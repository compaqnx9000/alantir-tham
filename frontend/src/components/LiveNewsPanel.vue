<template>
  <aside v-if="open" v-draggable-panel class="live-panel" role="dialog" :aria-label="t('liveNews.title')">
    <header class="lp-head">
      <div class="lp-title">
        <span class="dot" aria-hidden="true"></span>
        <span>{{ t('liveNews.title') }}</span>
      </div>
      <button type="button" class="close" :title="t('liveNews.close')" @click="emit('close')">✕</button>
    </header>

    <div class="lp-sub">
      <span class="gotham-mono">{{ t('liveNews.subtitle') }}</span>
      <span class="live-badge">● {{ t('liveNews.live') }}</span>
    </div>

    <div class="player">
      <iframe
        v-if="active"
        :key="active.id"
        class="frame"
        :src="embedUrl"
        title="Live news"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowfullscreen
        referrerpolicy="strict-origin-when-cross-origin"
      />
    </div>

    <div class="channels">
      <button
        v-for="ch in LIVE_NEWS_CHANNELS"
        :key="ch.id"
        type="button"
        class="ch"
        :class="{ active: ch.id === activeId }"
        :title="ch.name"
        @click="activeId = ch.id"
      >
        {{ ch.code }}
      </button>
    </div>

    <footer class="lp-foot gotham-mono">{{ active?.name }}</footer>
  </aside>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { LIVE_NEWS_CHANNELS, newsEmbedUrl } from '@/data/liveNewsChannels';
import { useI18n } from '@/composables/useI18n';

const props = defineProps<{ open: boolean }>();
const emit = defineEmits<{ (e: 'close'): void }>();
const { t } = useI18n();

const activeId = ref(LIVE_NEWS_CHANNELS[0]?.id || 'trt');
const active = computed(() => LIVE_NEWS_CHANNELS.find((c) => c.id === activeId.value) || LIVE_NEWS_CHANNELS[0]);
const embedUrl = computed(() => (active.value ? newsEmbedUrl(active.value.channelId) : ''));

watch(
  () => props.open,
  (on) => {
    if (!on) return;
    // remount player when reopened
    const id = activeId.value;
    activeId.value = '';
    requestAnimationFrame(() => {
      activeId.value = id || LIVE_NEWS_CHANNELS[0]?.id || 'trt';
    });
  }
);
</script>

<style scoped>
.live-panel {
  position: absolute;
  top: 72px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 42;
  width: min(720px, calc(100vw - 32px));
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
  padding: 0.75rem;
  background: rgba(10, 12, 16, 0.96);
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 8px;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.6);
  color: #e8e8e8;
}

.lp-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.lp-title {
  display: inline-flex;
  align-items: center;
  gap: 0.45rem;
  font-size: 12px;
  letter-spacing: 0.12em;
  font-weight: 700;
  color: #b8c0c8;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #00ff9d;
  box-shadow: 0 0 8px rgba(0, 255, 157, 0.6);
}

.close {
  width: 24px;
  height: 24px;
  border: none;
  background: transparent;
  color: #7a8088;
  cursor: pointer;
}

.close:hover {
  color: #e8e8e8;
}

.lp-sub {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.06em;
}

.live-badge {
  color: #00ff9d;
  font-size: 10px;
  letter-spacing: 0.1em;
}

.player {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  background: #000;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  overflow: hidden;
}

.frame {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
}

.channels {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  gap: 0.35rem;
  max-height: 140px;
  overflow: auto;
}

.ch {
  height: 30px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  border-radius: 3px;
  background: transparent;
  color: #7a8088;
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.06em;
  cursor: pointer;
}

.ch:hover {
  color: #d0d4d8;
  border-color: rgba(255, 255, 255, 0.22);
}

.ch.active {
  color: #00ff9d;
  border-color: rgba(0, 255, 157, 0.55);
  background: rgba(0, 255, 157, 0.06);
}

.lp-foot {
  font-size: 10px;
  color: #6a707a;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}
</style>
