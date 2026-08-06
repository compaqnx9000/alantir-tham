<template>
  <div class="environment">
    <section class="chart-block">
      <h3>{{ page.forestArea.title }}</h3>
      <IntelMultiLineChart :chart="page.forestArea" />
    </section>

    <section class="kv-block">
      <h3>// RESOURCES</h3>
      <div class="metric-grid">
        <article v-for="m in page.resources" :key="m.label" class="metric-card">
          <span class="m-label">{{ m.label }}</span>
          <strong
            v-if="m.value !== '—'"
            class="m-value"
            :class="toneClass(m.tone)"
          >{{ m.value }}</strong>
          <span v-else class="dash" aria-hidden="true" />
          <div v-if="m.bar" class="bar-track">
            <i :style="{ width: clampPct(m.bar.pct) + '%', background: m.bar.color }" />
          </div>
        </article>
      </div>
    </section>

    <section class="kv-block">
      <h3>// WATER & SANITATION</h3>
      <div class="metric-grid">
        <article v-for="m in page.waterSanitation" :key="m.label" class="metric-card">
          <span class="m-label">{{ m.label }}</span>
          <strong class="m-value" :class="toneClass(m.tone)">{{ m.value }}</strong>
          <div v-if="m.bar" class="bar-track">
            <i :style="{ width: clampPct(m.bar.pct) + '%', background: m.bar.color }" />
          </div>
        </article>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { EnvironmentPage, MetricTone } from '@/types/countryIntel';
import IntelMultiLineChart from '@/components/IntelMultiLineChart.vue';

defineProps<{ page: EnvironmentPage }>();

function toneClass(tone?: MetricTone) {
  if (tone === 'positive') return 'tone-pos';
  if (tone === 'negative') return 'tone-neg';
  return '';
}

function clampPct(pct: number) {
  return Math.max(0, Math.min(100, pct));
}
</script>

<style scoped>
.environment {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.chart-block h3,
.kv-block h3 {
  margin: 0 0 0.6rem;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: #5a6068;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
}

.metric-card {
  padding: 0.75rem 0.8rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.3rem;
  min-width: 0;
}

.m-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
}

.m-value {
  font-size: 1.2rem;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.01em;
  line-height: 1.15;
}

.dash {
  display: block;
  width: 1.4rem;
  height: 3px;
  margin-top: 0.45rem;
  border-radius: 1px;
  background: rgba(255, 255, 255, 0.45);
}

.bar-track {
  height: 3px;
  width: 100%;
  margin-top: 0.25rem;
  background: rgba(255, 255, 255, 0.06);
  border-radius: 1px;
  overflow: hidden;
}

.bar-track i {
  display: block;
  height: 100%;
  border-radius: 1px;
}

.tone-pos {
  color: #3dff9a;
}

.tone-neg {
  color: #f56c6c;
}
</style>
