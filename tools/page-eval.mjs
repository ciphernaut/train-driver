// Usage: node tools/page-eval.mjs <chrome stderr log> <script.js>
// Waits for window.game in the page Chrome opened, then runs the script file as the body of an
// async function there (Runtime.evaluate with awaitPromise and returnByValue, over the DevTools
// socket as tools/page-shot.mjs takes its screenshot) and prints what it returns as JSON.
// Exits 1 on an exception in the page, or after two minutes of waiting for the game.
import { readFileSync } from 'node:fs';
const [log, script] = process.argv.slice(2);
let port = null;
for (let t = 0; !port && t < 60; t++) {
  port = readFileSync(log, 'utf8').match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1];
  if (port) break;
  await new Promise(ok => setTimeout(ok, 500));
}
if (!port) { console.error('no DevTools port in the log'); process.exit(1); }
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let next = 1;
const pending = new Map();
ws.onmessage = m => { const r = JSON.parse(m.data); if (r.id && pending.has(r.id)) { pending.get(r.id)(r); pending.delete(r.id); } };
const call = (method, params) => new Promise(ok => { const id = next++; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
const deadline = Date.now() + 120000;
for (;;) {
  const r = await call('Runtime.evaluate', { expression: 'typeof window.game', returnByValue: true });
  if (r.result?.result?.value === 'object') break;
  if (Date.now() > deadline) { console.error('no window.game after two minutes'); process.exit(1); }
  await new Promise(ok => setTimeout(ok, 500));
}
const src = readFileSync(script, 'utf8');
const r = await call('Runtime.evaluate', { expression: `(async () => {\n${src}\n})()`, awaitPromise: true, returnByValue: true });
ws.close();
if (r.result?.exceptionDetails) { console.error(JSON.stringify(r.result.exceptionDetails, null, 2)); process.exit(1); }
if (r.error) { console.error(JSON.stringify(r.error)); process.exit(1); }
console.log(JSON.stringify(r.result?.result?.value ?? null, null, 2));
