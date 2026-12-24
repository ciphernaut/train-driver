// Usage: node tools/page-shot.mjs <chrome stderr log> <out.png>
// Saves a picture of the whole page (buttons and panels as well as the 3D view) from a Chrome
// started with --remote-debugging-port=0, whose log names the port it chose. Used by shot.sh.
import { readFileSync, writeFileSync } from 'node:fs';
const [log, out] = process.argv.slice(2);
const port = readFileSync(log, 'utf8').match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
if (!port) throw new Error('no DevTools port in the log');
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
const reply = new Promise(ok => { ws.onmessage = m => { const r = JSON.parse(m.data); if (r.id === 1) ok(r); }; });
ws.send(JSON.stringify({ id: 1, method: 'Page.captureScreenshot', params: { format: 'png' } }));
const r = await reply;
if (!r.result?.data) throw new Error(JSON.stringify(r.error));
writeFileSync(out, Buffer.from(r.result.data, 'base64'));
ws.close();
