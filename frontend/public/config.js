/**
 * 运行时配置 — 打包后可直接改此文件，无需重新 build。
 * 部署路径通常为：/var/www/alantir/config.js
 *
 * 推荐（Nginx 反代 /api、/ws）：
 *   apiBaseUrl: '/api'
 *   wsUrl: ''          // 空 = 自动用当前域名的 /ws
 *
 * 直连后端（需安全组放行 4000，且后端 CORS 允许）：
 *   apiHost: '47.95.111.238'
 *   apiPort: 4000
 *   apiBaseUrl: ''     // 留空则用 apiHost+apiPort 拼接
 *   wsUrl: ''
 */
window.__APP_CONFIG__ = {
  /** API 基址：完整 URL 或路径。优先于 apiHost/apiPort */
  apiBaseUrl: '/api',

  /** WebSocket 完整 URL；留空则自动推导 */
  wsUrl: '',

  /** 后端主机（当 apiBaseUrl 为空时生效） */
  apiHost: '47.95.111.238',

  /** 后端端口（当 apiBaseUrl 为空时生效；走 Nginx 80 时可写 80） */
  apiPort: 4000,
};
