/**
 * AISStream official-style probe (see aisstream.io docs).
 * Usage:
 *   node scripts/aisstream-official-probe.mjs
 */
import WebSocket from 'ws';

const API_KEY = '695e656f6f773edd44795ec506c4e5d485334686';

const TIMEOUT_MS = Number(process.env.AIS_PROBE_MS || 45000);
const URL = 'wss://stream.aisstream.io/v0/stream';

let msgCount = 0;
let positionCount = 0;
let opened = false;

console.log(`[probe] connecting ${URL}`);
console.log(`[probe] key prefix=${API_KEY.slice(0, 6)}… len=${API_KEY.length}`);
console.log(`[probe] timeout=${TIMEOUT_MS}ms`);

const socket = new WebSocket(URL);

const done = (reason, code = 0) => {
  console.log(
    `[probe] DONE reason=${reason} opened=${opened} msgs=${msgCount} positions=${positionCount}`
  );
  try {
    socket.close();
  } catch {
    // ignore
  }
  process.exit(code);
};

const timer = setTimeout(() => {
  done(msgCount > 0 ? 'timeout-with-data' : 'timeout-no-data', msgCount > 0 ? 0 : 2);
}, TIMEOUT_MS);

socket.on('open', () => {
  opened = true;
  console.log('[probe] OPEN');
  // Official sample field name + bbox order from aisstream docs snippet.
  const subscriptionMessage = {
    APIkey: API_KEY,
    BoundingBoxes: [
      [
        [-180, -90],
        [180, 90],
      ],
    ],
  };
  console.log('[probe] subscribe', JSON.stringify({ ...subscriptionMessage, APIkey: '***' }));
  socket.send(JSON.stringify(subscriptionMessage));
});

socket.on('error', (err) => {
  console.log('[probe] ERROR', err?.message || err);
});

socket.on('close', (code, reason) => {
  clearTimeout(timer);
  console.log(`[probe] CLOSE code=${code} reason=${String(reason || '')}`);
  done('socket-closed', msgCount > 0 ? 0 : 3);
});

socket.on('message', (data) => {
  msgCount += 1;
  let aisMessage;
  try {
    aisMessage = JSON.parse(String(data));
  } catch {
    console.log(`[probe] msg#${msgCount} (non-json)`, String(data).slice(0, 200));
    return;
  }

  if (msgCount <= 5) {
    console.log(`[probe] msg#${msgCount} type=${aisMessage.MessageType || aisMessage.error || 'unknown'}`);
  }

  if (aisMessage.MessageType === 'PositionReport') {
    positionCount += 1;
    const positionReport = aisMessage.Message?.PositionReport;
    if (positionReport && positionCount <= 10) {
      console.log(
        `ShipId: ${positionReport.UserID} Latitude: ${positionReport.Latitude} Longitude: ${positionReport.Longitude}`
      );
    }
    if (positionCount === 10) {
      clearTimeout(timer);
      done('got-10-positions', 0);
    }
  } else if (aisMessage.error || aisMessage.Error) {
    console.log('[probe] upstream error payload', JSON.stringify(aisMessage).slice(0, 400));
  }
});
