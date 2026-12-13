import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRoomRelay } from './ws-server-lib.mjs';

const OUT_DIR = path.resolve(process.cwd(), 'out');
const PORT = Number(process.env.PORT || 3000);
const relay = createRoomRelay();

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
};

function resolveFilePath(urlPath) {
  const clean = decodeURIComponent(urlPath.split('?')[0] || '/');
  const safePath = path.normalize(clean).replace(/^(\.\.[/\\])+/, '');
  const candidate = path.join(OUT_DIR, safePath);

  if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
    return candidate;
  }

  // Try <route>.html for static Next.js export
  const htmlCandidate =
    safePath === '/' || safePath === '\\'
      ? path.join(OUT_DIR, 'index.html')
      : path.join(OUT_DIR, `${safePath.replace(/[/\\]$/, '')}.html`);
  if (fs.existsSync(htmlCandidate) && fs.statSync(htmlCandidate).isFile()) {
    return htmlCandidate;
  }

  // Try <route>/index.html
  const indexCandidate = path.join(OUT_DIR, safePath, 'index.html');
  if (fs.existsSync(indexCandidate) && fs.statSync(indexCandidate).isFile()) {
    return indexCandidate;
  }

  return path.join(OUT_DIR, '404.html');
}

const server = http.createServer((req, res) => {
  const filePath = resolveFilePath(req.url || '/');
  if (!fs.existsSync(filePath)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not Found. Run "npm run build" first.');
    return;
  }
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(filePath.endsWith('404.html') ? 404 : 200, {
    'Content-Type': MIME_TYPES[ext] || 'application/octet-stream',
  });
  fs.createReadStream(filePath).pipe(res);
});

server.on('upgrade', (req, socket, head) => {
  relay.handleUpgrade(req, socket, head);
});

server.listen(PORT, '0.0.0.0', () => {
  console.log(`Police & Kallan running at http://localhost:${PORT} (WebSocket /ws enabled)`);
});
