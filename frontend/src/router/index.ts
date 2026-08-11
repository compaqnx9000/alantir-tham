import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import AppShell from '@/layouts/AppShell.vue';
import LoginView from '@/views/LoginView.vue';
import GlobeView from '@/views/GlobeView.vue';
import HomeView from '@/views/HomeView.vue';
import AreaManager from '@/views/AreaManager.vue';
import AlertCenter from '@/views/AlertCenter.vue';
import AIAnalysis from '@/views/AIAnalysis.vue';
import GraphView from '@/views/GraphView.vue';
import AuditLogView from '@/views/AuditLogView.vue';
import DutyDesk from '@/views/DutyDesk.vue';

const routes = [
  {
    path: '/login',
    name: 'Login',
    component: LoginView,
    meta: { public: true, titleKey: 'page.login' },
  },
  {
    path: '/',
    component: AppShell,
    meta: { public: false },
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
        path: 'duty',
        name: 'Duty',
        component: DutyDesk,
        meta: { titleKey: 'page.duty' },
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
      {
        path: 'audit',
        name: 'Audit',
        component: AuditLogView,
        meta: { titleKey: 'page.audit' },
      },
    ],
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (!auth.user && auth.token) {
    await auth.restore();
  }
  const isPublic = Boolean(to.meta.public);
  if (!isPublic && !auth.isAuthenticated) {
    return { path: '/login', query: { redirect: to.fullPath } };
  }
  if (to.path === '/login' && auth.isAuthenticated) {
    const redirect = typeof to.query.redirect === 'string' ? to.query.redirect : '/globe';
    return redirect;
  }
  return true;
});

export default router;
