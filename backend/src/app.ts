import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import prom from 'prom-client';
import routes from './routes';
import { pool } from './db';
import {
  attachWebSocket,
  broadcastToVesselSubscribers,
} from './modules/websocket/websocket.service';
import { setVesselBroadcaster } from './modules/aisstream/aisstream.service';
import { startSatelliteBroadcast } from './modules/satellites/satellites.service';
import { startTrackSimulation } from './modules/simulation/simulator.service';
import { startSlaEscalationLoop } from './modules/tasks/sla-escalation.service';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

const register = new prom.Registry();
prom.collectDefaultMetrics({ register });

const httpRequestsTotal = new prom.Counter({
  name: 'http_requests_total',
  help: 'Total HTTP requests',
  labelNames: ['method', 'route', 'status'],
  registers: [register],
});

const httpRequestDuration = new prom.Histogram({
  name: 'http_request_duration_seconds',
  help: 'HTTP request duration',
  labelNames: ['method', 'route'],
  buckets: [0.01, 0.05, 0.1, 0.5, 1, 2, 5],
  registers: [register],
});

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const labels = {
      method: req.method,
      route: req.route?.path || req.path,
      status: String(res.statusCode),
    };
    httpRequestsTotal.inc(labels);
    httpRequestDuration.observe({ method: req.method, route: req.route?.path || req.path }, (Date.now() - start) / 1000);
  });
  next();
});

app.use('/api', routes);

app.get('/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ status: 'ok', service: 'situation-awareness-backend', db: 'ok' });
  } catch {
    res.status(503).json({ status: 'degraded', service: 'situation-awareness-backend', db: 'error' });
  }
});

app.get('/metrics', async (req, res) => {
  res.setHeader('Content-Type', register.contentType);
  res.end(await register.metrics());
});

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const server = http.createServer(app);
setVesselBroadcaster(broadcastToVesselSubscribers);
attachWebSocket(server);

server.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT} (HTTP + WebSocket)`);
  startSatelliteBroadcast(5000);
  startTrackSimulation(4000);
  startSlaEscalationLoop(60_000);
});
