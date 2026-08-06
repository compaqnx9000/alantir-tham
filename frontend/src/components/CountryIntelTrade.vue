<template>
  <div class="trade">
    <section class="metric-grid">
      <article v-for="m in page.metrics" :key="m.label" class="metric-card">
        <span class="m-label">{{ m.label }}</span>
        <strong class="m-value">{{ m.value }}</strong>
      </article>
    </section>

    <section class="chart-block">
      <h3>{{ page.balanceChart.title }}</h3>
      <IntelMultiLineChart :chart="page.balanceChart" />
    </section>

    <section class="kv-block">
      <h3>// MERCHANDISE & FLOWS</h3>
      <div v-for="row in page.merchandise" :key="row.label" class="kv-row">
        <span class="kv-label">{{ row.label }}</span>
        <strong class="kv-value">{{ row.value }}</strong>
      </div>
    </section>

    <section class="kv-block">
      <h3>// TRANSPORT</h3>
      <div v-for="row in page.transport" :key="row.label" class="kv-row">
        <span class="kv-label">{{ row.label }}</span>
        <strong class="kv-value">{{ row.value }}</strong>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import type { TradePage } from '@/types/countryIntel';
import IntelMultiLineChart from '@/components/IntelMultiLineChart.vue';

defineProps<{ page: TradePage }>();
</script>

<style scoped>
.trade {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.65rem;
}

.metric-card {
  padding: 0.85rem 0.9rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 4px;
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.m-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
}

.m-value {
  font-size: 1.45rem;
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
  gap: 0.7rem;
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
</style>
