// The engine card: a panel naming the engine being followed, the real class its figures come
// from, whose voice it has, and sliders to change the figures. Plain DOM, styled in index.html.
import { oldTip, MPH } from './limits.js';
import { FIELDS, RANGE, asBuilt, keep } from './roster.js';
import { DRIVES } from './drive.js';

const LABEL = { powerKW: ['Power', 'kW'], effortKN: ['Pulling force', 'kN'], topKmh: ['Top speed', 'km/h'], weightT: ['Weight', 't'] };
const el = html => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

/**
 * Build the card. `onChange(engine)` fires as the player alters anything; `voiceLineFor(engine)`
 * gives the line saying whose voice the engine has. Returns { node, show(engine), hide(), open }.
 */
export function buildCard(onChange, voiceLineFor = () => '') {
  const node = el(`<div id="card" hidden>
    <input class="name" maxlength="28" aria-label="Engine name">
    <div class="kin"></div>
    <div class="voice"></div>
    ${FIELDS.map(f => `<label data-f="${f}"><span>${LABEL[f][0]}</span><input type="range" min="${RANGE[f][0]}" max="${RANGE[f][1]}" step="${RANGE[f][2]}"><b></b><i></i></label>`).join('')}
    <div class="row"><button class="reset">As built</button><button class="close">Close</button></div>
  </div>`);
  let engine = null;
  const q = s => node.querySelector(s);
  const paint = () => {
    const built = asBuilt(engine.id);
    q('.name').value = engine.name;
    q('.kin').textContent = `${engine.oldTrack ? `Rail explorer: stands ${Math.floor(oldTip(engine) * MPH / 5) * 5} mph on disused track · ` : ''}${engine.wheels ? engine.wheels + ' · ' : ''}Figures from: ${engine.kin}`
      + (engine.drive && Object.hasOwn(DRIVES, engine.drive) ? ` · Drive: ${DRIVES[engine.drive]}` : '');
    q('.voice').textContent = voiceLineFor(engine);
    for (const f of FIELDS) {
      const row = q(`[data-f=${f}]`);
      row.querySelector('input').value = engine[f];
      row.querySelector('b').textContent = `${engine[f]} ${LABEL[f][1]}`;
      row.querySelector('i').textContent = engine[f] === built[f] ? '' : `built ${built[f]}`;
    }
  };
  const changed = () => { keep(engine.id, engine); paint(); onChange(engine); };
  for (const f of FIELDS) q(`[data-f=${f}] input`).addEventListener('input', e => { engine[f] = Number(e.target.value); changed(); });
  q('.name').addEventListener('change', e => { engine.name = e.target.value.trim().slice(0, 28) || asBuilt(engine.id).name; changed(); });
  q('.name').addEventListener('keydown', e => e.stopPropagation());      // typing a name must not drive the train
  q('.reset').addEventListener('click', () => { Object.assign(engine, asBuilt(engine.id)); keep(engine.id, null); paint(); onChange(engine); });
  const api = {
    node, open: false,
    show(e) { engine = e; paint(); node.hidden = false; api.open = true; },
    hide() { node.hidden = true; api.open = false; },
  };
  q('.close').addEventListener('click', api.hide);
  return api;
}
