/** Runtime app config from /config.js (window.__APP_CONFIG__). */

export type AppRuntimeConfig = {
  apiBaseUrl: string;
  wsUrl: string;
};

type RawConfig = {
  apiBaseUrl?: string;
  wsUrl?: string;
  apiHost?: string;
  apiPort?: number | string;
  wsHost?: string;
  wsPort?: number | string;
};

declare global {
  interface Window {
    __APP_CONFIG__?: RawConfig;
  }
}

function trimSlashEnd(s: string): string {
  return s.replace(/\/+$/, '');
}

function buildHttpApi(host: string, port: number | string | undefined): string {
  const p = port == null || String(port) === '' ? '' : `:${port}`;
  return `http://${host}${p}/api`;
}

function buildWs(host: string, port: number | string | undefined): string {
  const p = port == null || String(port) === '' ? '' : `:${port}`;
  const proto = typeof location !== 'undefined' && location.protocol === 'https:' ? 'wss' : 'ws';
  return `${proto}://${host}${p}/ws`;
}

/** Same-origin /ws from current page. */
function defaultWsFromPage(): string {
  const protocol = location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${location.host}/ws`;
}

export function getAppConfig(): AppRuntimeConfig {
  const c: RawConfig = (typeof window !== 'undefined' && window.__APP_CONFIG__) || {};

  let apiBaseUrl = String(c.apiBaseUrl || '').trim();
  if (!apiBaseUrl && c.apiHost) {
    apiBaseUrl = buildHttpApi(String(c.apiHost).trim(), c.apiPort);
  }
  if (!apiBaseUrl) apiBaseUrl = '/api';
  // Allow trailing-less base; axios joins paths with leading /
  apiBaseUrl = trimSlashEnd(apiBaseUrl);

  let wsUrl = String(c.wsUrl || '').trim();
  if (!wsUrl && c.wsHost) {
    wsUrl = buildWs(String(c.wsHost).trim(), c.wsPort);
  }
  if (!wsUrl && c.apiHost && !String(c.apiBaseUrl || '').startsWith('/')) {
    // Absolute API host configured → WS same host/port
    wsUrl = buildWs(String(c.apiHost).trim(), c.apiPort);
  }
  if (!wsUrl && apiBaseUrl.startsWith('http')) {
    try {
      const u = new URL(apiBaseUrl);
      const proto = u.protocol === 'https:' ? 'wss:' : 'ws:';
      wsUrl = `${proto}//${u.host}/ws`;
    } catch {
      // fall through
    }
  }
  if (!wsUrl) wsUrl = defaultWsFromPage();

  return { apiBaseUrl, wsUrl };
}

export function getWsUrl(): string {
  return getAppConfig().wsUrl;
}

export function getApiBaseUrl(): string {
  return getAppConfig().apiBaseUrl;
}
