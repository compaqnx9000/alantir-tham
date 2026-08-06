<template>
  <div class="security">
    <section class="assess-block">
      <span class="assess-label">SECURITY ASSESSMENT</span>
      <p class="assess-text">{{ page.assessment }}</p>
    </section>

    <section class="score-grid">
      <article class="score-card">
        <span class="m-label">THREAT SCORE</span>
        <strong class="score-value tone-pos">{{ page.threatScore.value }}</strong>
        <span class="m-note">{{ page.threatScore.note }}</span>
      </article>
      <article class="score-card">
        <span class="m-label">CONFLICT</span>
        <strong class="score-value tone-pos">{{ page.conflict.value }}</strong>
        <span class="m-note">{{ page.conflict.note }}</span>
      </article>
    </section>

    <section class="kv-block">
      <h3>// THREAT VECTORS</h3>
      <div class="vector-grid">
        <div v-for="v in page.threatVectors" :key="v.label" class="vector-item">
          <div class="vector-row">
            <span class="kv-label">{{ v.label }}</span>
            <strong class="vector-value" :style="{ color: v.color }">{{ v.value }}</strong>
          </div>
          <div class="vector-bar" :style="{ background: v.color }" />
        </div>
      </div>
    </section>

    <section class="chart-block">
      <h3>{{ page.eventVolume.title }}</h3>
      <IntelMultiLineChart :chart="page.eventVolume" />
    </section>

    <section class="kv-block">
      <h3>// MILITARY PROXIMITY (&lt;600 KM)</h3>
      <ul class="site-list">
        <li v-for="site in page.militaryProximity" :key="site.name + site.distanceKm">
          <div class="site-main">
            <strong class="site-name">{{ site.name }}</strong>
            <span class="site-type">{{ site.type }} ·</span>
          </div>
          <strong class="site-dist">{{ site.distanceKm }} km</strong>
        </li>
      </ul>
    </section>

    <section class="kv-block">
      <h3>// MILITARY & SECURITY</h3>
      <div class="metric-grid">
        <article v-for="m in page.militaryMetrics" :key="m.label" class="metric-card">
          <span class="m-label">{{ m.label }}</span>
          <strong
            v-if="m.value !== '—'"
            class="m-value"
            :class="toneClass(m.tone)"
          >{{ m.value }}</strong>
          <span v-else class="dash" aria-hidden="true" />
        </article>
      </div>
    </section>

    <section class="chart-block">
      <h3>{{ page.spendingTrend.title }}</h3>
      <IntelMultiLineChart :chart="page.spendingTrend" />
    </section>
  </div>
</template>

<script setup lang="ts">
import type { MetricTone, SecurityPage } from '@/types/countryIntel';
import IntelMultiLineChart from '@/components/IntelMultiLineChart.vue';

defineProps<{ page: SecurityPage }>();

function toneClass(tone?: MetricTone) {
  if (tone === 'positive') return 'tone-pos';
  if (tone === 'negative') return 'tone-neg';
  return '';
}
</script>

<style scoped>
.security {
  display: flex;
  flex-direction: column;
  gap: 1.15rem;
}

.assess-block {
  padding: 0.85rem 0.9rem;
  border: 1px solid rgba(255, 255, 255, 0.08);
  border-radius: 6px;
  background: rgba(255, 255, 255, 0.03);
  display: flex;
  flex-direction: column;
  gap: 0.45rem;
}

.assess-label {
  font-size: 10px;
  letter-spacing: 0.1em;
  color: #6a707a;
}

.assess-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: #d8d8d8;
}

.score-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.55rem;
}

.score-card,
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

.score-value {
  font-size: 1.6rem;
  font-weight: 600;
  line-height: 1.1;
}

.m-value {
  font-size: 1.25rem;
  font-weight: 600;
  color: #e8e8e8;
  line-height: 1.15;
}

.m-note {
  font-size: 10px;
  color: #5a6068;
}

.dash {
  display: block;
  width: 1.4rem;
  height: 3px;
  margin-top: 0.55rem;
  border-radius: 1px;
  background: #3dff9a;
}

.chart-block h3,
.kv-block h3 {
  margin: 0 0 0.6rem;
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.1em;
  color: #5a6068;
}

.vector-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0.85rem 1rem;
}

.vector-item {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
}

.vector-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 0.5rem;
}

.kv-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  color: #8a9099;
}

.vector-value {
  font-size: 1.05rem;
  font-weight: 600;
}

.vector-bar {
  height: 3px;
  width: 100%;
  border-radius: 1px;
}

.site-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.site-list li {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.7rem 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
}

.site-list li:last-child {
  border-bottom: none;
}

.site-main {
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-width: 0;
}

.site-name {
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
  line-height: 1.3;
}

.site-type {
  font-size: 11px;
  color: #6a707a;
}

.site-dist {
  flex-shrink: 0;
  font-size: 13px;
  font-weight: 600;
  color: #e8e8e8;
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.55rem;
}

.tone-pos {
  color: #3dff9a;
}

.tone-neg {
  color: #f56c6c;
}
</style>
