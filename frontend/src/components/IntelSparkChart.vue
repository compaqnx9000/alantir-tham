<template>
  <div
    class="spark"
    ref="rootRef"
    @mousemove="onMove"
    @mouseleave="hover = null"
  >
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
      <line
        v-for="(y, i) in gridYs"
        :key="'g' + i"
        :x1="PAD.l"
        :x2="W - PAD.r"
        :y1="y"
        :y2="y"
        class="grid"
      />

      <template v-if="series.type === 'line'">
        <polyline :points="linePoints" fill="none" :stroke="series.color" stroke-width="2" />
      </template>
      <template v-else>
        <rect
          v-for="(b, i) in bars"
          :key="'b' + i"
          :x="b.x"
          :y="b.y"
          :width="b.w"
          :height="b.h"
          :fill="b.color"
        />
        <line
          :x1="PAD.l"
          :x2="W - PAD.r"
          :y1="zeroY"
          :y2="zeroY"
          class="zero"
        />
      </template>

      <line
        v-if="hover"
        :x1="hover.x"
        :x2="hover.x"
        :y1="PAD.t"
        :y2="H - PAD.b"
        class="cross"
      />
      <circle
        v-if="hover && series.type === 'line'"
        :cx="hover.x"
        :cy="hover.y"
        r="3.5"
        :fill="series.color"
      />
    </svg>

    <div class="axis">
      <span>{{ firstYear }}</span>
      <span>{{ lastYear }}</span>
    </div>

    <div
      v-if="hover"
      class="tip"
      :style="{ left: tipLeft }"
    >
      {{ tipLabel }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { EconomyChartSeries } from '@/types/countryIntel';

const props = defineProps<{ series: EconomyChartSeries }>();

const W = 420;
const H = 118;
const PAD = { t: 10, r: 8, b: 8, l: 8 };

const rootRef = ref<HTMLElement | null>(null);
const hover = ref<{
  i: number;
  x: number;
  y: number;
  year: number;
  value: number;
} | null>(null);

const points = computed(() => props.series.points);
const firstYear = computed(() => points.value[0]?.year ?? '');
const lastYear = computed(() => points.value[points.value.length - 1]?.year ?? '');

const extent = computed(() => {
  const vals = points.value.map((p) => p.value);
  let min = Math.min(...vals, 0);
  let max = Math.max(...vals, 0);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.08;
  return { min: min - pad, max: max + pad };
});

function xAt(i: number) {
  const n = Math.max(1, points.value.length - 1);
  return PAD.l + (i / n) * (W - PAD.l - PAD.r);
}

function yAt(v: number) {
  const { min, max } = extent.value;
  const t = (v - min) / (max - min);
  return PAD.t + (1 - t) * (H - PAD.t - PAD.b);
}

const zeroY = computed(() => yAt(0));

const gridYs = computed(() => {
  const mid = PAD.t + (H - PAD.t - PAD.b) / 2;
  return [PAD.t + 4, mid, H - PAD.b - 4];
});

const linePoints = computed(() =>
  points.value.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(' ')
);

const bars = computed(() => {
  const n = points.value.length;
  const inner = W - PAD.l - PAD.r;
  const gap = 1.2;
  const bw = Math.max(1.5, inner / n - gap);
  const neg = props.series.negativeColor || '#f56c6c';
  const pos = props.series.color;
  return points.value.map((p, i) => {
    const x = PAD.l + (i / n) * inner + gap / 2;
    const y0 = zeroY.value;
    const y1 = yAt(p.value);
    const top = Math.min(y0, y1);
    const h = Math.max(1, Math.abs(y1 - y0));
    return { x, y: top, w: bw, h, color: p.value < 0 ? neg : pos };
  });
});

function formatValue(v: number) {
  const s = props.series;
  if (s.unit === 'T') {
    return `${s.valuePrefix || ''}${v.toFixed(1)}${s.unit}`;
  }
  const body = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return `${s.valuePrefix || ''}${body}${s.valueSuffix || ''}`;
}

const tipLabel = computed(() => {
  if (!hover.value) return '';
  const name = props.series.id === 'gdp' ? 'GDP' : props.series.id.toUpperCase();
  return `${name} : ${formatValue(hover.value.value)}`;
});

const tipLeft = computed(() => {
  if (!hover.value || !rootRef.value) return '0px';
  const ratio = hover.value.x / W;
  const px = ratio * rootRef.value.clientWidth;
  return `${Math.min(Math.max(8, px - 40), rootRef.value.clientWidth - 90)}px`;
});

function onMove(e: MouseEvent) {
  const el = rootRef.value;
  if (!el || !points.value.length) return;
  const rect = el.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  const xSvg = ratio * W;
  const n = Math.max(1, points.value.length - 1);
  let i = Math.round(((xSvg - PAD.l) / (W - PAD.l - PAD.r)) * n);
  i = Math.min(Math.max(0, i), points.value.length - 1);
  const p = points.value[i];
  hover.value = {
    i,
    x: xAt(i),
    y: yAt(p.value),
    year: p.year,
    value: p.value,
  };
}
</script>

<style scoped>
.spark {
  position: relative;
  width: 100%;
  height: 128px;
}

svg {
  width: 100%;
  height: 110px;
  display: block;
}

.grid {
  stroke: rgba(255, 255, 255, 0.06);
  stroke-width: 1;
}

.zero {
  stroke: rgba(255, 255, 255, 0.18);
  stroke-width: 1;
}

.cross {
  stroke: rgba(255, 255, 255, 0.25);
  stroke-width: 1;
  stroke-dasharray: 3 3;
}

.axis {
  display: flex;
  justify-content: space-between;
  margin-top: 2px;
  font-size: 10px;
  color: #5a6068;
  font-family: 'IBM Plex Mono', monospace;
}

.tip {
  position: absolute;
  top: 4px;
  padding: 0.25rem 0.45rem;
  background: #0a0c10;
  border: 1px solid rgba(93, 173, 226, 0.55);
  border-radius: 3px;
  font-size: 11px;
  color: #5dade2;
  pointer-events: none;
  white-space: nowrap;
  z-index: 2;
}
</style>
