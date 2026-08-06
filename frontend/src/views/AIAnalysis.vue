<template>
  <WorkspacePage eyebrow="INTELLIGENCE" title="AI 态势分析">
    <div class="analysis">
      <section class="cmd">
        <label class="gotham-label">FOCUS</label>
        <input v-model="question" type="text" placeholder="例如：重点关注 UAV-001" />
        <div class="actions">
          <button
            v-for="item in types"
            :key="item.key"
            type="button"
            :disabled="store.loading"
            @click="store.run(item.key, question)"
          >
            {{ item.label }}
          </button>
        </div>
      </section>

      <section class="result-pane">
        <header class="pane-head">
          <span class="gotham-label">RESULT</span>
          <span v-if="store.loading" class="muted">正在调用大模型分析...</span>
        </header>
        <div class="pane-body">
          <pre v-if="store.result">{{ store.result }}</pre>
          <div v-else-if="!store.loading" class="muted">选择上方分析动作生成结果。</div>
        </div>
      </section>

      <section class="history-pane">
        <header class="pane-head">
          <span class="gotham-label">HISTORY</span>
          <span class="cnt gotham-mono">{{ store.history.length }}</span>
        </header>
        <div class="pane-body">
          <div v-if="!store.history.length" class="muted">暂无历史分析</div>
          <div v-for="(h, idx) in store.history" :key="idx" class="history-card">
            <div class="history-header">
              <span class="type gotham-mono">{{ h.type }}</span>
              <time class="gotham-mono">{{ h.time }}</time>
            </div>
            <pre>{{ h.result }}</pre>
          </div>
        </div>
      </section>
    </div>
  </WorkspacePage>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import { useAnalysisStore } from '@/stores/analysis';
import WorkspacePage from '@/components/WorkspacePage.vue';

const store = useAnalysisStore();
const question = ref('');

const types = [
  { key: 'summary', label: '态势摘要' },
  { key: 'anomaly', label: '异常检测' },
  { key: 'forecast', label: '趋势预测' },
  { key: 'report', label: '生成报告' },
];
</script>

<style scoped>
.analysis {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(240px, 300px) 1.2fr 1fr;
  gap: 0.5rem;
}

@media (max-width: 1100px) {
  .analysis {
    grid-template-columns: 1fr;
    overflow: auto;
  }
}

.cmd,
.result-pane,
.history-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border: 1px solid var(--gotham-border);
  background: #0c0e12;
  overflow: hidden;
}

.cmd {
  padding: 0.65rem;
  gap: 0.45rem;
}

.actions {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  margin-top: 0.35rem;
}

.actions button {
  text-align: left;
  font-size: 11px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.pane-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0.4rem 0.55rem;
  border-bottom: 1px solid var(--gotham-border);
  background: #0a0c10;
}

.cnt {
  font-size: 10px;
  color: var(--gotham-accent);
}

.pane-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 0.55rem;
}

.pane-body pre,
.history-card pre {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12px;
  line-height: 1.45;
  color: var(--gotham-text);
}

.muted {
  color: var(--gotham-text-muted);
  font-size: 12px;
}

.history-card {
  border: 1px solid var(--gotham-border);
  padding: 0.5rem;
  margin-bottom: 0.4rem;
  background: rgba(255, 255, 255, 0.02);
}

.history-header {
  display: flex;
  justify-content: space-between;
  gap: 0.5rem;
  margin-bottom: 0.35rem;
  font-size: 10px;
  color: var(--gotham-text-muted);
}

.type {
  color: var(--gotham-accent);
}
</style>
