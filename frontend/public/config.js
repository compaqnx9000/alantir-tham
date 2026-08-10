/**
 * 运行时配置 — 打包后可直接改此文件，无需重新 build。
 * 云端路径：/var/www/alantir/config.js → https://HOST/alantir/config.js
 *
 * 推荐（Nginx 反代 /api、/ws，与 /alantir/ 静态分离）：
 *   apiBaseUrl: '/api'
 *   wsUrl: ''          // 空 = 自动用当前域名的 /ws
 */
window.__APP_CONFIG__ = {
  /** API 基址：完整 URL 或路径。优先于 apiHost/apiPort */
  apiBaseUrl: '/api',

  /** WebSocket 完整 URL；留空则自动推导 */
  wsUrl: '',

  /** 后端主机（当 apiBaseUrl 为空时生效） */
  apiHost: '',

  /** 后端端口（当 apiBaseUrl 为空时生效） */
  apiPort: 4000,
};
