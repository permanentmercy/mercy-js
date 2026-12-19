import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// 零依赖本地静态服务：只给油猴更新检查提供 dist/*.user.js
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../dist');
const HOST = '127.0.0.1';
const PORT = Number(process.env.USERSCRIPT_PORT || 8765);

const server = http.createServer(async (req, res) => {
  const name = decodeURIComponent((req.url || '/').split('?')[0]).replace(/^\/+/, '');
  if (!/^[A-Za-z0-9._-]+\.user\.js$/.test(name)) {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
    return;
  }
  try {
    const code = await fs.readFile(path.join(ROOT, name), 'utf8');
    res.writeHead(200, {
      'Content-Type': 'text/javascript; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(code);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' }).end('Not found');
  }
});

server.listen(PORT, HOST, () => {
  console.log(`Serving ${ROOT} at http://${HOST}:${PORT}/ (Ctrl+C to stop)`);
});
