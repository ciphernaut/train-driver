// Minimal static file server for local development: node serve.mjs [port] [host]
// host defaults to 127.0.0.1; pass 0.0.0.0 to serve the local network (read-only for other machines).
import { createServer } from 'node:http';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)));
const port = Number(process.argv[2] || 8123);
const host = process.argv[3] || '127.0.0.1';
const isLocal = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.glb': 'model/gltf-binary', '.png': 'image/png',
  '.jpg': 'image/jpeg', '.webp': 'image/webp', '.css': 'text/css',
};

createServer(async (req, res) => {
  // An address that cannot be read (anything on the network may send one) is refused, not a crash.
  let path;
  try { path = decodeURIComponent(new URL(req.url, 'http://x').pathname); }
  catch { res.writeHead(400); res.end('bad request'); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = normalize(join(root, path));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  if (req.method !== 'PUT' && req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405).end(); return; }
  // Other machines only get the game itself, never private files or work in progress.
  if (!isLocal(req) && /(^|\/)(\.|scratch\/|tools\/|generators\/)/.test(path.slice(1))) { res.writeHead(403).end(); return; }
  // Dev tools (tools/*.html) save their output here; writes are confined to packs/ and scratch/.
  if (req.method === 'PUT') {
    if (!isLocal(req)) { res.writeHead(403).end(); return; }
    if (!['packs', 'scratch'].some(d => file.startsWith(join(root, d) + '/'))) { res.writeHead(403).end(); return; }
    const chunks = [];
    for await (const c of req) chunks.push(c);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, Buffer.concat(chunks));
    res.writeHead(204).end();
    return;
  }
  try {
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': types[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch {
    res.writeHead(404).end('not found');
  }
}).listen(port, host, () => console.log(`http://${host}:${port}/`));
