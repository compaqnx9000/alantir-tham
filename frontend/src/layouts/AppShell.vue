<template>
  <div class="shell" :class="{ 'shell--immersive': immersive }">
    <aside class="rail">
      <router-link to="/globe" class="brand" title="ZeroGLab">
        <span class="brand-mark"><span>ZeroG</span><span>Lab</span></span>
      </router-link>
      <nav class="rail-nav">
        <router-link
          v-for="item in nav"
          :key="item.code"
          :to="item.to"
          custom
          v-slot="{ href, navigate, isActive }"
        >
          <a
            :href="href"
            class="rail-item"
            :class="{ 'router-link-active': isNavActive(item, isActive) }"
            :title="item.label"
            @click="onNavClick(item, navigate, $event)"
          >
            <span class="rail-code">{{ item.code }}</span>
            <span class="rail-label">{{ item.short }}</span>
          </a>
        </router-link>
      </nav>
      <LanguageSwitch />
      <button
        class="rail-account-btn rail-account-btn--logout"
        type="button"
        :title="t('app.logoutTitle')"
        @click="logout"
      >
        {{ t('app.logout') }}
      </button>
    </aside>

    <div class="workspace">
      <header v-if="!immersive" class="topbar">
        <div class="topbar-left">
          <span class="product">{{ t('app.product') }}</span>
          <span class="sep">/</span>
          <span class="page-title">{{ pageTitle }}</span>
        </div>
        <ObjectSearch compact class="topbar-search" />
        <div class="topbar-right">
          <span class="user gotham-mono">{{ auth.user?.displayName || auth.user?.username }}</span>
          <span class="roles gotham-mono">{{ auth.user?.roles?.join(' · ') }}</span>
        </div>
      </header>
      <ObjectPanel
        v-if="!immersive"
        :open="selectedObject.open"
        :object-id="selectedObject.objectId"
        :alias-scheme="selectedObject.aliasScheme"
        :alias-value="selectedObject.aliasValue"
        :fallback-title="selectedObject.fallbackTitle"
        @close="selectedObject.close()"
        @navigate="(id, title) => selectedObject.navigateTo(id, { title })"
      />
      <main class="content">
        <router-view :key="route.path" />
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAuthStore } from '@/stores/auth';
import { useSelectedObjectStore } from '@/stores/selectedObject';
import { useCopUiStore } from '@/stores/copUi';
import { useI18n } from '@/composables/useI18n';
import LanguageSwitch from '@/components/LanguageSwitch.vue';
import ObjectSearch from '@/components/ObjectSearch.vue';
import ObjectPanel from '@/components/ObjectPanel.vue';

type NavItem = {
  to: string;
  code: string;
  short: string;
  label: string;
  /** Exact path match only (avoid /globe matching while COP tools are open via query). */
  exact?: boolean;
};

const route = useRoute();
const router = useRouter();
const auth = useAuthStore();
const selectedObject = useSelectedObjectStore();
const cop = useCopUiStore();
const { t, locale } = useI18n();

/**
 * Rail = page destinations only.
 * COP tools (alert feed / areas list / telemetry / AI chat) live on the globe chip bar —
 * do not duplicate them here or both "地球" and the tool stay highlighted.
 */
const nav = computed((): NavItem[] => {
  void locale.value;
  const canAnalyze =
    auth.hasPermission('analysis:read') || auth.hasPermission('view:all');
  const canAudit = auth.hasPermission('view:all');
  const items: NavItem[] = [
    { to: '/globe', code: '01', short: t('nav.globe'), label: t('nav.globeFull'), exact: true },
    { to: '/home', code: '02', short: t('nav.home'), label: t('nav.homeFull') },
    { to: '/alerts', code: '03', short: t('nav.rules'), label: t('nav.rulesFull') },
    { to: '/duty', code: '03b', short: t('nav.duty'), label: t('nav.dutyFull') },
  ];
  if (canAnalyze) {
    items.push({ to: '/graph', code: '04', short: t('nav.graph'), label: t('nav.graphFull') });
  }
  items.push({ to: '/areas', code: '05', short: t('nav.areas'), label: t('nav.areasFull') });
  if (canAnalyze) {
    items.push({
      to: '/ai-analysis',
      code: '06',
      short: t('nav.analysis'),
      label: t('nav.analysisFull'),
    });
  }
  if (canAudit) {
    items.push({ to: '/audit', code: '07', short: t('nav.audit'), label: t('nav.auditFull') });
  }
  return items;
});

const immersive = computed(() => Boolean(route.meta.immersive));

const pageTitle = computed(() => {
  void locale.value;
  const key = route.meta.titleKey as string | undefined;
  if (key) return t(key);
  return String(route.meta.title || '');
});

function isNavActive(item: NavItem, routerActive: boolean) {
  // Globe is the page; COP tools are chips/panels, not rail siblings.
  if (item.exact) return route.path === '/globe';
  return routerActive;
}

function onNavClick(item: NavItem, navigate: (e?: Event) => void, e: Event) {
  if (item.to === '/globe') cop.closeDrawers();
  navigate(e);
}

function logout() {
  auth.logout();
  router.push('/login');
}
</script>

<style scoped>
.shell {
  display: flex;
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  background: var(--gotham-bg);
}

.rail {
  width: var(--gotham-rail-width);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  padding: 0.65rem 0.35rem 0.75rem;
  background: #0a0c10;
  border-right: 1px solid var(--gotham-border);
  z-index: 30;
}

.brand {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 40px;
  margin-bottom: 0.55rem;
  text-decoration: none;
}

.brand-mark {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  line-height: 1.15;
  font-family: var(--font-mono);
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: var(--gotham-accent);
  text-transform: none;
  text-align: center;
}

.rail-nav {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 0.2rem;
  min-height: 0;
  overflow: auto;
}

.rail-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.1rem;
  padding: 0.45rem 0.2rem;
  border: 1px solid transparent;
  border-radius: 2px;
  color: var(--gotham-text-muted);
  text-decoration: none;
  cursor: pointer;
}

.rail-item:hover {
  color: var(--gotham-text);
  border-color: rgba(212, 160, 23, 0.25);
}

.rail-item.router-link-active {
  color: var(--gotham-accent);
  border-color: rgba(212, 160, 23, 0.45);
  background: rgba(212, 160, 23, 0.06);
}

.rail-code {
  font-family: var(--font-mono);
  font-size: 9px;
  letter-spacing: 0.08em;
  opacity: 0.7;
}

.rail-label {
  font-size: 11px;
  letter-spacing: 0.04em;
  font-weight: 600;
}

.rail-account-btn {
  margin-top: 0.4rem;
  border: 1px solid var(--gotham-border);
  background: transparent;
  color: var(--gotham-text-muted);
  min-height: 28px;
  padding: 0.25rem 0.2rem;
  cursor: pointer;
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.04em;
  line-height: 1.2;
}

.rail-account-btn:hover,
.rail-account-btn--logout:hover {
  color: #e07a5f;
  border-color: rgba(224, 122, 95, 0.45);
}

.workspace {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  min-height: 0;
}

.topbar {
  flex-shrink: 0;
  height: 42px;
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0 0.85rem;
  border-bottom: 1px solid var(--gotham-border);
  background: #0a0c10;
}

.topbar-left {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  min-width: 0;
}

.product {
  font-size: 11px;
  letter-spacing: 0.14em;
  font-weight: 600;
  color: var(--gotham-text-muted);
  text-transform: uppercase;
}

.sep {
  color: var(--gotham-text-dim);
}

.page-title {
  font-size: 12px;
  color: var(--gotham-text);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.topbar-search {
  flex: 1;
  max-width: 360px;
  margin: 0 auto;
}

.topbar-right {
  display: flex;
  align-items: center;
  gap: 0.85rem;
}

.user {
  font-size: 12px;
}

.roles {
  font-size: 11px;
  color: var(--gotham-text-muted);
}

.content {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background: var(--gotham-bg);
}

.content > :deep(*) {
  flex: 1;
  min-height: 0;
}

.shell--immersive .content {
  overflow: hidden;
  background: #000;
}
</style>
