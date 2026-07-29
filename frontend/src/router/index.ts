import { createRouter, createWebHistory } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import LoginView from '@/views/LoginView.vue';
import HomeView from '@/views/HomeView.vue';
import GlobeView from '@/views/GlobeView.vue';
import IoTDashboard from '@/views/IoTDashboard.vue';
import AreaManager from '@/views/AreaManager.vue';
import AlertCenter from '@/views/AlertCenter.vue';
import AIAssistant from '@/views/AIAssistant.vue';
import AIAnalysis from '@/views/AIAnalysis.vue';
import GraphView from '@/views/GraphView.vue';

const routes = [
  { path: '/login', name: 'Login', component: LoginView, meta: { public: true } },
  { path: '/', name: 'Home', component: HomeView, meta: { public: false } },
  { path: '/globe', name: 'Globe', component: GlobeView, meta: { public: false } },
  { path: '/iot', name: 'IoT', component: IoTDashboard, meta: { public: false } },
  { path: '/areas', name: 'Areas', component: AreaManager, meta: { public: false } },
  { path: '/alerts', name: 'Alerts', component: AlertCenter, meta: { public: false } },
  { path: '/ai', name: 'AI', component: AIAssistant, meta: { public: false } },
  { path: '/ai-analysis', name: 'AIAnalysis', component: AIAnalysis, meta: { public: false } },
  { path: '/graph', name: 'Graph', component: GraphView, meta: { public: false } },
];

const router = createRouter({
  history: createWebHistory(),
  routes,
});

router.beforeEach(async (to) => {
  const auth = useAuthStore();
  if (to.meta.public) return true;

  if (!auth.isAuthenticated) {
    return { name: 'Login' };
  }

  if (!auth.user) {
    try {
      await auth.restore();
    } catch {
      auth.logout();
      return { name: 'Login' };
    }
  }

  return true;
});

export default router;
