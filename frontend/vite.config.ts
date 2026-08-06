import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import cesium from 'vite-plugin-cesium';
import { resolve } from 'path';

// npm workspaces hoist cesium to the repo root; vite-plugin-cesium
// resolves these paths relative to the frontend cwd by default.
const cesiumBuildRoot = resolve(__dirname, '../node_modules/cesium/Build');

export default defineConfig({
  plugins: [
    vue(),
    cesium({
      cesiumBuildRootPath: cesiumBuildRoot,
      cesiumBuildPath: resolve(cesiumBuildRoot, 'Cesium'),
    }),
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  optimizeDeps: {
    include: ['satellite.js', 'h3-js'],
  },
  server: {
    host: true, // 0.0.0.0 — allow LAN access via machine IP
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
      '/ws': {
        target: 'ws://localhost:4000',
        ws: true,
      },
      // GDACS has no CORS headers; proxy for browser overlays.
      '/gdacs': {
        target: 'https://www.gdacs.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gdacs/, ''),
      },
      '/gridline': {
        target: 'https://gridline.world',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gridline/, ''),
      },
      // IDMC Internal Displacement Updates (open feed; may be blocked in some regions).
      '/idmc': {
        target: 'https://backend.idmcdb.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/idmc/, ''),
        headers: {
          'User-Agent': 'SituationAwareness/1.0 (dev proxy)',
          Accept: 'application/json',
        },
      },
      // CelesTrak has no CORS headers. They also 403 re-downloads of the same
      // GROUP before the 2h refresh — client caches / falls back (see celestrakTle).
      '/celestrak': {
        target: 'https://celestrak.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/celestrak/, ''),
        headers: {
          'User-Agent': 'SituationAwareness/1.0 (dev proxy; +local cache)',
        },
      },
      // gpsjam.org — ADS-B derived GPS/GNSS interference (H3).
      '/gpsjam': {
        target: 'https://gpsjam.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/gpsjam/, ''),
        headers: {
          'User-Agent': 'SituationAwareness/1.0 (dev proxy)',
          Accept: 'text/csv,application/json,*/*',
        },
      },
      // NASA EONET (Dust & Haze etc.)
      '/eonet': {
        target: 'https://eonet.gsfc.nasa.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/eonet/, ''),
        headers: {
          'User-Agent': 'SituationAwareness/1.0 (dev proxy)',
          Accept: 'application/json',
        },
      },
      // CBP Border Wait Times — no CORS for browser overlays.
      '/bwt': {
        target: 'https://bwt.cbp.gov',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/bwt/, ''),
        headers: {
          'User-Agent': 'SituationAwareness/1.0 (dev proxy)',
          Accept: 'application/json',
        },
      },
      // OpenSky OAuth2 token — MUST be before `/opensky` (prefix would steal this path).
      '/opensky-auth': {
        target: 'https://auth.opensky-network.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/opensky-auth/, ''),
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      },
      // OpenSky Network — live ADS-B state vectors (no CORS).
      // Only match `/opensky/` or exact `/opensky`, not `/opensky-auth`.
      '/opensky': {
        target: 'https://opensky-network.org',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/opensky(?=\/|$)/, ''),
        bypass(req) {
          if (req.url?.startsWith('/opensky-auth')) return req.url;
        },
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          Accept: 'application/json',
        },
      },
    },
  },
});
