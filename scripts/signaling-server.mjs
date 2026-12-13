import http from 'node:http';
import { createRoomRelay } from './ws-server-lib.mjs';

const PORT = Number(process.env.SIGNALING_PORT || process.env.PORT || 3001);
const relay = createRoomRelay();

const server = http.createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json; charset=utf-8',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({ ok: true, rooms: relay.getRoomCount() }));
    return;
  }
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end('Police & Kallan Online Multiplayer Signaling Server');
});

server.on('upgrade', (req, socket, head) => {
  relay.handleUpgrade(req, socket, head);
});

server.on('error', (err) => {
  if (err && err.code === 'EADDRINUSE') {
    console.log(`Signaling server port ${PORT} is already in use; assuming it is already running.`);
    process.exit(0);
  }
  console.error('Signaling server error:', err);
  process.exit(1);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Online multiplayer signaling server listening on ws://localhost:${PORT}`);
});
