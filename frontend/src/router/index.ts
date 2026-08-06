import { createRouter, createWebHistory } from 'vue-router';
import AppShell from '@/layouts/AppShell.vue';
import GlobeView from '@/views/GlobeView.vue';
import HomeView from '@/views/HomeView.vue';
import AreaManager from '@/views/AreaManager.vue';
import AlertCenter from '@/views/AlertCenter.vue';
import AIAnalysis from '@/views/AIAnalysis.vue';
import GraphView from '@/views/GraphView.vue';

const routes = [
  { path: '/login', redirect: '/globe' },
  {
    path: '/',
    component: AppShell,
    children: [
      { path: '', redirect: '/globe' },
      {
        path: 'globe',
        name: 'Globe',
        component: GlobeView,
        meta: { titleKey: 'page.globe', immersive: true },
      },
      { path: 'home', name: 'Home', component: HomeView, meta: { titleKey: 'page.home' } },
      {
        path: 'iot',
        name: 'IoT',
        redirect: { path: '/globe', query: { iot: '1' } },
      },
      { path: 'areas', name: 'Areas', component: AreaManager, meta: { titleKey: 'page.areas' } },
      {
        path: 'alerts',
        name: 'Alerts',
        component: AlertCenter,
        meta: { titleKey: 'page.alerts' },
      },
      {
        path: 'ai',
        name: 'AI',
        redirect: { path: '/globe', query: { ai: '1' } },
      },
      {
        path: 'ai-analysis',
        name: 'AIAnalysis',
        component: AIAnalysis,
        meta: { titleKey: 'page.analysis' },
      },
      { path: 'graph', name: 'Graph', component: GraphView, meta: { titleKey: 'page.graph' } },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

export default router;
