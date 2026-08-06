<template>
  <div class="demographics">
    <section class="chart-block">
      <h3>{{ page.ageStructure.title }}</h3>
      <IntelMultiLineChart :chart="page.ageStructure" />
    </section>

    <section class="chart-block">
      <h3>{{ page.birthDeath.title }}</h3>
      <IntelMultiLineChart :chart="page.birthDeath" />
    </section>

    <section class="kv-block">
      <h3>// KEY INDICATORS</h3>
      <div class="metric-grid">
        <article v-for="m in page.keyIndicators" :key="m.label" class="metric-card">
          <span class="m-label">{{ m.label }}</span>
          <strong class="m-value">{{ m.value }}</strong>
          <span v-if="m.note" class="m-note">{{ m.note }}</span>
        </article>
      </div>
    </section>

    <section class="chart-block">
      <h3>{{ page.urbanization.title }}</h3>
      <IntelMultiLineChart :chart="page.urbanization" />
    </section>

    <section class="chart-block">
      <h3>{{ page.fertility.title }}</h3>
      <IntelMultiLineChart :chart="page.fertility" />
    </section>
  </div>
</template>

<script setup lang="ts">
import type { DemographicsPage } from '@/types/countryIntel';
import IntelMultiLineChart from '@/components/IntelMultiLineChart.vue';

defineProps<{ page: DemographicsPage }>();
</script>

<style scoped>
.demographics {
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
  gap: 0.25rem;
  min-width: 0;
}

.m-label {
  font-size: 10px;
  letter-spacing: 0.08em;
  color: #6a707a;
}

.m-value {
  font-size: 1.25rem;
  font-weight: 600;
  color: #e8e8e8;
  letter-spacing: 0.01em;
  line-height: 1.15;
}

.m-note {
  font-size: 10px;
  color: #5a6068;
}
</style>
