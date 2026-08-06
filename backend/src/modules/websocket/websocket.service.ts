import { WebSocketServer, WebSocket, type RawData } from 'ws';
import { Server } from 'http';
import {
  addVesselSubscriber,
  removeVesselSubscriber,
} from '../aisstream/aisstream.service';

type ClientMeta = {
  vessels: boolean;
};

let wss: WebSocketServer | null = null;
const clients = new Map<WebSocket, ClientMeta>();

function send(ws: WebSocket, type: string, payload: any) {
  if (ws.readyState !== 1 /* OPEN */) return;
  ws.send(JSON.stringify({ type, payload }));
}

function handleClientMessage(ws: WebSocket, raw: RawData) {
  let msg: any;
  try {
    msg = JSON.parse(String(raw));
  } catch {
    return;
  }

  const meta = clients.get(ws);
  if (!meta) return;

  if (msg?.type === 'vessels:subscribe') {
    if (!meta.vessels) {
      meta.vessels = true;
      const { snapshot, totalTracked } = addVesselSubscriber();
      send(ws, 'vessels.snapshot', { vessels: snapshot, totalTracked });
      send(ws, 'vessels.status', { subscribed: true, totalTracked });
    }
    return;
  }

  if (msg?.type === 'vessels:unsubscribe') {
    if (meta.vessels) {
      meta.vessels = false;
      removeVesselSubscriber();
      send(ws, 'vessels.status', { subscribed: false });
    }
  }
}

export function attachWebSocket(server: Server) {
  wss = new WebSocketServer({ server });
  wss.on('connection', (ws) => {
    clients.set(ws, { vessels: false });
    send(ws, 'connected', { message: 'WebSocket connected' });

    ws.on('message', (raw) => handleClientMessage(ws, raw));
    ws.on('close', () => {
      const meta = clients.get(ws);
      if (meta?.vessels) removeVesselSubscriber();
      clients.delete(ws);
    });
    ws.on('error', () => {
      const meta = clients.get(ws);
      if (meta?.vessels) removeVesselSubscriber();
      clients.delete(ws);
    });
  });
  console.log('WebSocket server attached');
}

/** Broadcast to every connected client (tracks / sats / alerts). */
export function broadcast(type: string, payload: any) {
  if (!clients.size) return;
  const message = JSON.stringify({ type, payload });
  for (const ws of clients.keys()) {
    if (ws.readyState === 1 /* OPEN */) {
      ws.send(message);
    }
  }
}

/** Broadcast only to clients that subscribed to LIVE VESSELS. */
export function broadcastToVesselSubscribers(type: string, payload: any) {
  if (!clients.size) return;
  const message = JSON.stringify({ type, payload });
  for (const [ws, meta] of clients) {
    if (meta.vessels && ws.readyState === 1 /* OPEN */) {
      ws.send(message);
    }
  }
}
