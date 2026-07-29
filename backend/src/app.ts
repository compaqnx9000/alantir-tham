import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import http from 'http';
import routes from './routes';
import { attachWebSocket } from './modules/websocket/websocket.service';
import { startSatelliteBroadcast } from './modules/satellites/satellites.service';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.use('/api', routes);

app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'situation-awareness-backend' });
});

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 4000;
const server = http.createServer(app);
attachWebSocket(server);

server.listen(PORT, () => {
  console.log(`Backend listening on port ${PORT} (HTTP + WebSocket)`);
  startSatelliteBroadcast(5000);
});
