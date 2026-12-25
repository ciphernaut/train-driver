// Usage: node tools/page-eval.mjs <chrome stderr log> <script.js>
// Waits for window.game in the page Chrome opened, then runs the script file as the body of an
// async function there (Runtime.evaluate with awaitPromise and returnByValue, over the DevTools
// socket as tools/page-shot.mjs takes its screenshot) and prints what it returns as JSON.
// Exits 1 on an exception in the page. One overall deadline ($PAGE_EVAL_TIMEOUT ms, two minutes
// by default) covers every DevTools request and every promise the script itself settles: when
// it passes, the tool says what it was still waiting for and exits 1.
import { readFileSync } from 'node:fs';
const [log, script] = process.argv.slice(2);
if (!log || !script) { console.error('usage: node tools/page-eval.mjs <chrome stderr log> <script.js>'); process.exit(1); }
let port = null;
for (let t = 0; !port && t < 60; t++) {
  try { port = readFileSync(log, 'utf8').match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)/)?.[1]; }
  catch { /* Chrome has not written the log yet */ }
  if (port) break;
  await new Promise(ok => setTimeout(ok, 500));
}
if (!port) { console.error('no DevTools port in the log'); process.exit(1); }
const TIMEOUT = Number(process.env.PAGE_EVAL_TIMEOUT || 120000);
// What the script is waiting for right now, so the deadline can say so.
const waiting = { now: 'the list of pages from DevTools' };
const clock = setTimeout(() => {
  console.error(`page-eval: still waiting for ${waiting.now} after ${TIMEOUT / 1000} s`);
  process.exit(1);
}, TIMEOUT);
const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
const ws = new WebSocket(pages.find(p => p.type === 'page').webSocketDebuggerUrl);
waiting.now = 'the DevTools socket to open';
await new Promise((ok, bad) => { ws.onopen = ok; ws.onerror = bad; });
let next = 1;
const pending = new Map();
ws.onmessage = m => { const r = JSON.parse(m.data); if (r.id && pending.has(r.id)) { pending.get(r.id)(r); pending.delete(r.id); } };
const call = (method, params) => new Promise(ok => { const id = next++; pending.set(id, ok); ws.send(JSON.stringify({ id, method, params })); });
waiting.now = 'window.game';
for (;;) {
  const r = await call('Runtime.evaluate', { expression: 'typeof window.game', returnByValue: true });
  if (r.result?.result?.value === 'object') break;
  await new Promise(ok => setTimeout(ok, 500));
}
const src = readFileSync(script, 'utf8');
waiting.now = 'the script to settle';
const r = await call('Runtime.evaluate', { expression: `(async () => {\n${src}\n})()`, awaitPromise: true, returnByValue: true });
clearTimeout(clock);
ws.close();
if (r.result?.exceptionDetails) { console.error(JSON.stringify(r.result.exceptionDetails, null, 2)); process.exit(1); }
if (r.error) { console.error(JSON.stringify(r.error)); process.exit(1); }
console.log(JSON.stringify(r.result?.result?.value ?? null, null, 2));
