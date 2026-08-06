<template>
  <div class="ml-chart" ref="rootRef" @mousemove="onMove" @mouseleave="hover = null">
    <svg :viewBox="`0 0 ${W} ${H}`" preserveAspectRatio="none">
      <defs>
        <linearGradient
          v-for="line in chart.lines"
          :key="'grad-' + line.id"
          :id="gradId(line.id)"
          x1="0"
          y1="0"
          x2="0"
          y2="1"
        >
          <stop offset="0%" :stop-color="line.color" stop-opacity="0.35" />
          <stop offset="100%" :stop-color="line.color" stop-opacity="0" />
        </linearGradient>
      </defs>

      <line
        v-for="(y, i) in gridYs"
        :key="'g' + i"
        :x1="PAD.l"
        :x2="W - PAD.r"
        :y1="y"
        :y2="y"
        class="grid"
      />

      <path
        v-for="line in chart.lines"
        :key="'fill-' + line.id"
        :d="areaPath(line)"
        :fill="`url(#${gradId(line.id)})`"
      />

      <polyline
        v-for="line in chart.lines"
        :key="'line-' + line.id"
        :points="linePoints(line)"
        fill="none"
        :stroke="line.color"
        stroke-width="2"
      />

      <line
        v-if="hover"
        :x1="hover.x"
        :x2="hover.x"
        :y1="PAD.t"
        :y2="H - PAD.b"
        class="cross"
      />
      <circle
        v-for="dot in hoverDots"
        :key="'dot-' + dot.id"
        :cx="hover!.x"
        :cy="dot.y"
        r="3.5"
        :fill="dot.color"
      />
    </svg>

    <div class="axis">
      <span v-for="t in axisTicks" :key="t">{{ t }}</span>
    </div>

    <div v-if="chart.lines.length > 1" class="legend">
      <span v-for="line in chart.lines" :key="'leg-' + line.id" class="leg-item">
        <i :style="{ background: line.color }" />
        {{ line.label }}
      </span>
    </div>

    <div v-if="hover" class="tip" :style="{ left: tipLeft }">
      <div class="tip-year">{{ hover.year }}</div>
      <div v-for="row in hoverRows" :key="row.id" class="tip-row" :style="{ color: row.color }">
        {{ row.label }} : {{ formatValue(row.value) }}
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import type { ChartLineSeries, MultiLineChart } from '@/types/countryIntel';

const props = defineProps<{ chart: MultiLineChart }>();

const W = 420;
const H = 150;
const PAD = { t: 12, r: 10, b: 10, l: 10 };

const rootRef = ref<HTMLElement | null>(null);
const hover = ref<{ i: number; x: number; year: number } | null>(null);

const years = computed(() => {
  const first = props.chart.lines[0]?.points ?? [];
  return first.map((p) => p.year);
});

const extent = computed(() => {
  const vals = props.chart.lines.flatMap((l) => l.points.map((p) => p.value));
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const pad = (max - min) * 0.12;
  return { min: Math.max(0, min - pad), max: max + pad };
});

function xAt(i: number) {
  const n = Math.max(1, years.value.length - 1);
  return PAD.l + (i / n) * (W - PAD.l - PAD.r);
}

function yAt(v: number) {
  const { min, max } = extent.value;
  const t = (v - min) / (max - min);
  return PAD.t + (1 - t) * (H - PAD.t - PAD.b);
}

const gridYs = computed(() => {
  const mid = PAD.t + (H - PAD.t - PAD.b) / 2;
  return [PAD.t + 2, mid, H - PAD.b - 2];
});

const axisTicks = computed(() => {
  if (props.chart.ticks?.length) return props.chart.ticks;
  const ys = years.value;
  if (ys.length <= 2) return ys;
  const picks = [0, 0.25, 0.45, 0.6, 0.7, 0.8, 0.9, 1].map((r) =>
    ys[Math.round(r * (ys.length - 1))]
  );
  return [...new Set(picks)];
});

function gradId(id: string) {
  return `ml-fill-${props.chart.id}-${id}`;
}

function linePoints(line: ChartLineSeries) {
  return line.points.map((p, i) => `${xAt(i)},${yAt(p.value)}`).join(' ');
}

function areaPath(line: ChartLineSeries) {
  if (!line.points.length) return '';
  const top = line.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${xAt(i)},${yAt(p.value)}`);
  const last = line.points.length - 1;
  const baseY = H - PAD.b;
  return `${top.join(' ')} L${xAt(last)},${baseY} L${xAt(0)},${baseY} Z`;
}

const hoverDots = computed(() => {
  if (!hover.value) return [];
  const i = hover.value.i;
  return props.chart.lines.map((line) => ({
    id: line.id,
    color: line.color,
    y: yAt(line.points[i]?.value ?? 0),
  }));
});

const hoverRows = computed(() => {
  if (!hover.value) return [];
  const i = hover.value.i;
  return props.chart.lines.map((line) => ({
    id: line.id,
    label: line.label,
    color: line.color,
    value: line.points[i]?.value ?? 0,
  }));
});

function formatValue(v: number) {
  const body = Number.isInteger(v) ? String(v) : v.toFixed(1);
  return `${body}${props.chart.valueSuffix || ''}`;
}

const tipLeft = computed(() => {
  if (!hover.value || !rootRef.value) return '0px';
  const ratio = hover.value.x / W;
  const px = ratio * rootRef.value.clientWidth;
  return `${Math.min(Math.max(8, px - 50), rootRef.value.clientWidth - 110)}px`;
});

function onMove(e: MouseEvent) {
  const el = rootRef.value;
  if (!el || !years.value.length) return;
  const rect = el.getBoundingClientRect();
  const ratio = (e.clientX - rect.left) / rect.width;
  const xSvg = ratio * W;
  const n = Math.max(1, years.value.length - 1);
  let i = Math.round(((xSvg - PAD.l) / (W - PAD.l - PAD.r)) * n);
  i = Math.min(Math.max(0, i), years.value.length - 1);
  hover.value = { i, x: xAt(i), year: years.value[i] };
}
</script>

<style scoped>
.ml-chart {
  position: relative;
  width: 100%;
}

svg {
  width: 100%;
  height: 150px;
  display: block;
}

.grid {
  stroke: rgba(255, 255, 255, 0.06);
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
  margin-top: 4px;
  font-size: 9px;
  color: #5a6068;
  font-family: 'IBM Plex Mono', monospace;
  gap: 0.15rem;
}

.axis span {
  flex: 1;
  text-align: center;
}

.axis span:first-child {
  text-align: left;
}

.axis span:last-child {
  text-align: right;
}

.legend {
  display: flex;
  gap: 1rem;
  margin-top: 0.55rem;
}

.leg-item {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  font-size: 11px;
  color: #8a9099;
}

.leg-item i {
  width: 14px;
  height: 2px;
  border-radius: 1px;
  display: inline-block;
}

.tip {
  position: absolute;
  top: 6px;
  padding: 0.35rem 0.5rem;
  background: #0a0c10;
  border: 1px solid rgba(255, 255, 255, 0.15);
  border-radius: 3px;
  pointer-events: none;
  z-index: 2;
  min-width: 96px;
}

.tip-year {
  font-size: 10px;
  color: #6a707a;
  margin-bottom: 0.2rem;
}

.tip-row {
  font-size: 11px;
  font-weight: 500;
  line-height: 1.35;
}
</style>
