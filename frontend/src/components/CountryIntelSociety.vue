<template>
  <div class="society">
    <section class="metric-grid">
      <article v-for="m in page.metrics" :key="m.label" class="metric-card">
        <span class="m-label">{{ m.label }}</span>
        <strong class="m-value" :class="toneClass(m.tone)">{{ m.value }}</strong>
      </article>
    </section>

    <section class="kv-block">
      <h3>// DEMOGRAPHICS</h3>
      <div v-for="row in page.demographics" :key="row.label" class="kv-item">
        <div class="kv-row">
          <span class="kv-label">{{ row.label }}</span>
          <strong class="kv-value" :class="toneClass(row.tone)">{{ row.value }}</strong>
        </div>
        <div v-if="row.bar" class="bar-track">
          <i :style="{ width: clampPct(row.bar.pct) + '%', background: row.bar.color }" />
        </div>
      </div>
    </section>

    <section class="chart-block">
      <h3>{{ page.populationTrend.title }}</h3>
      <IntelMultiLineChart :chart="page.populationTrend" />
    </section>

    <section class="kv-block">
      <h3>// HEALTH</h3>
      <div v-for="row in page.health" :key="row.label" class="kv-item">
        <div class="kv-row">
          <span class="kv-label">{{ row.label }}</span>
          <strong class="kv-value">{{ row.value }}</strong>
        </div>
        <div v-if="row.bar" class="bar-track">
          <i :style="{ width: clampPct(row.bar.pct) + '%', background: row.bar.color }" />
        </div>
      </div>
    </section>

    <section class="kv-block">
      <h3>// EDUCATION</h3>
      <div v-for="row in page.education" :key="row.label" class="kv-item">
        <div class="kv-row">
          <span class="kv-label">{{ row.label }}</span>
          <strong class="kv-value">{{ row.value }}</strong>
        </div>
        <div v-if="row.bar" class="bar-track">
          <i :style="{ width: clampPct(row.bar.pct) + '%', background: row.bar.color }" />
        </div>
      </div>
    </section>

    <section class="kv-block">
      <h3>// CONNECTIVITY</h3>
      <div v-for="row in page.connectivity" :key="row.label" class="kv-item">
        <div class="kv-row">
          <span class="kv-label">{{ row.label }}</span>
          <strong class="kv-value">{{ row.value }}</strong>
        </div>
        <div v-if="row.bar" class="bar-track">
          <i :style="{ width: clampPct(row.bar.pct) + '%', background: row.bar.color }" />
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { MetricTone, SocietyPage } from '@/types/countryIntel';
import IntelMultiLineChart from '@/components/IntelMultiLineChart.vue';

defineProps<{ page: SocietyPage }>();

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
.society {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
}

.metric-card {
  padding: 0.75rem 0.7rem;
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

.chart-block h3,
.kv-block h3 {
  margin: 0 0 0.6rem;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: #5a6068;
}

.kv-block {
  display: flex;
  flex-direction: column;
  gap: 0.65rem;
}

.kv-item {
  display: flex;
  flex-direction: column;
  gap: 0.28rem;
}

.kv-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.75rem;
}

.kv-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: #8a9099;
}

.kv-value {
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
  flex-shrink: 0;
}

.bar-track {
  height: 3px;
  width: 100%;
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
