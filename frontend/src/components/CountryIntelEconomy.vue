<template>
  <div class="economy">
    <section class="metric-grid">
      <article v-for="m in page.metrics" :key="m.label" class="metric-card">
        <span class="m-label">{{ m.label }}</span>
        <strong class="m-value" :class="toneClass(m.tone)">{{ m.value }}</strong>
        <span v-if="m.note" class="m-note">{{ m.note }}</span>
      </article>
    </section>

    <section v-for="chart in page.charts" :key="chart.id" class="chart-block">
      <h3>{{ chart.title }}</h3>
      <IntelSparkChart :series="chart" />
    </section>

    <section class="kv-block">
      <h3>// FISCAL & TRADE</h3>
      <div v-for="row in page.fiscalTrade" :key="row.label" class="kv-row">
        <span class="kv-label">{{ row.label }}</span>
        <span class="kv-right">
          <strong :class="toneClass(row.tone)">{{ row.value }}</strong>
          <span v-if="row.note" class="kv-note">{{ row.note }}</span>
        </span>
      </div>
    </section>

    <section class="kv-block">
      <h3>// ADDITIONAL INDICATORS</h3>
      <div v-for="row in page.additional" :key="row.label" class="kv-row">
        <span class="kv-label">{{ row.label }}</span>
        <span class="kv-right">
          <strong :class="toneClass(row.tone)">{{ row.value }}</strong>
        </span>
      </div>
    </section>

    <section class="kv-block">
      <h3>// CURRENCY</h3>
      <div class="kv-row">
        <span class="kv-label">CODE</span>
        <span class="kv-right"><strong>{{ page.currency.code }}</strong></span>
      </div>
      <div class="kv-row">
        <span class="kv-label">NAME</span>
        <span class="kv-right"><strong>{{ page.currency.name }}</strong></span>
      </div>
      <div
        v-for="fx in page.currency.rates"
        :key="fx.quote"
        class="kv-row"
      >
        <span class="kv-label">→ {{ fx.quote }}</span>
        <span class="kv-right">
          <strong class="gotham-mono">{{ formatRate(fx.rate) }}</strong>
        </span>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { EconomyPage, MetricTone } from '@/types/countryIntel';
import IntelSparkChart from '@/components/IntelSparkChart.vue';

defineProps<{ page: EconomyPage }>();

function toneClass(tone?: MetricTone) {
  if (tone === 'positive') return 'tone-pos';
  if (tone === 'negative') return 'tone-neg';
  return 'tone-neu';
}

function formatRate(rate: number) {
  if (rate >= 0.1) return rate.toFixed(4);
  return rate.toFixed(6);
}
</script>

<style scoped>
.economy {
  display: flex;
  flex-direction: column;
  gap: 1rem;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
}

.metric-card {
  padding: 0.65rem 0.7rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.02);
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.m-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
}

.m-value {
  font-size: 1.15rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1.2;
}

.m-note {
  font-size: 10px;
  color: #5a6068;
}

.chart-block h3,
.kv-block h3 {
  margin: 0 0 0.55rem;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: #5a6068;
}

.kv-block {
  display: flex;
  flex-direction: column;
  gap: 0.55rem;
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
  min-width: 0;
}

.kv-right {
  display: inline-flex;
  align-items: baseline;
  gap: 0.45rem;
  flex-shrink: 0;
}

.kv-right strong {
  font-size: 12px;
  font-weight: 600;
}

.kv-note {
  font-size: 10px;
  color: #5a6068;
}

.tone-pos {
  color: #3dff9a;
}

.tone-neg {
  color: #f56c6c;
}

.tone-neu {
  color: #e8e8e8;
}
</style>
