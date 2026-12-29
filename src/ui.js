// The menus over the 3D view: the camera list, the train list and the settings panel. Their
// frames are in index.html (so the buttons in them are wired with every other button, by
// `data-act`); this fills the lists, works the sliders and opens and closes things.
import { settings, beamOverride, setSetting, resetSettings, voiceChoice } from './settings.js';
import { DRONES, droneVariant } from './voices.js';

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };

/**
 * `on`: { camera(id), train(i), world(id) } called when the player picks one.
 * `get`: { modes, mode(), trains(), train(), worlds, world } what there is to pick from, asked each time.
 * (`world`: the pack id of the world that is open, which may be none of `worlds`.)
 */
export function buildUi(on, get) {
  const menu = $('menu'), panel = $('settings');
  // Pages of their own beside the settings: the keys and the credits. One thing is up at a time.
  const pages = { keys: $('keys-page'), credits: $('credits-page') };
  const page = which => { const p = pages[which], was = !p.hidden; for (const x of Object.values(pages)) x.hidden = true; panel.hidden = true; close(); p.hidden = was; };
  let showing = null, drawn = 0;            // 'cam' | 'train' | null

  const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'F'];
  function cameras() {
    menu.replaceChildren(el('h3', { textContent: 'Camera' }), el('div', { className: 'grid' }, ...get.modes.map((m, i) => {
      const b = el('button', { className: m.id === get.mode() ? 'on' : '' }, el('span', { textContent: m.label }), el('kbd', { textContent: m.id === 'free' ? 'F' : KEYS[i] || '' }));
      b.addEventListener('click', () => { on.camera(m.id); close(); });
      return b;
    })), el('p', { className: 'hint', textContent: 'Drag, pinch or scroll to look round and zoom. In Free view on a touch screen: two fingers slide you over the ground, a pinch flies, a twist turns, three fingers go up and down. Pick the same camera again to recentre it.' }));
  }
  let lines = [];                           // the line under each train's name, rewritten while the list is up
  const doing = t => `${Math.abs(t.speed * 3.6).toFixed(0)} km/h · ${t.derailed ? 'off the rails' : t.status}`;
  function trains() {
    const list = get.trains(), now = get.train();
    lines = [];
    menu.replaceChildren(el('h3', { textContent: 'Trains' }), el('div', { className: 'list' }, ...list.map((t, i) => {
      const line = el('i', { textContent: doing(t) });
      lines.push([t, line]);
      const b = el('button', { className: t === now ? 'on' : '' }, el('b', { textContent: t.name }), el('span', { textContent: ` · ${t.duty}` }), line);
      b.addEventListener('click', () => { on.train(i); close(); });
      return b;
    })), el('p', { className: 'hint', textContent: 'The cameras follow the train you pick, and it is yours to drive. N steps to the next.' }));
  }
  function open(which) {
    if (showing === which) return close();
    showing = which;
    (which === 'cam' ? cameras : trains)();
    menu.dataset.kind = which;
    menu.hidden = false;
  }
  function close() { showing = null; menu.hidden = true; }
  // A tap anywhere else puts a list away (the settings stay until closed: the sliders are for trying things).
  addEventListener('pointerdown', e => { if (showing && !e.target.closest('#menu, #cam, #train')) close(); }, { capture: true });

  $('worlds').replaceChildren(...get.worlds.map(w => {
    const b = el('button', { className: (w.id === get.world ? 'on' : '') + (w.old ? ' old' : ''), textContent: w.name, title: w.old ? 'An older world: no longer worked on' : '' });
    b.addEventListener('click', () => on.world(w.id));
    return b;
  }));

  // Ashby Vale's trains and size, folded away unless that is the world that is open: kept as
  // settings, used when the game starts again.
  if ($('ashby-choices')) $('ashby-choices').open = get.world === get.worlds[0].id && !!(settings.loco || settings.trainCount || settings.grow);
  if ($('pick-loco')) {
    const loco = $('pick-loco'), count = $('pick-trains'), seed = $('pick-seed'), long = $('pick-long');
    loco.append(el('option', { value: '', textContent: 'the usual one' }), ...(get.engines || []).map(e => el('option', { value: e.id, textContent: e.name })));
    count.append(el('option', { value: 0, textContent: 'the usual number' }), ...[1, 2, 3, 4, 5, 6, 7, 8].map(n => el('option', { value: n, textContent: String(n) })));
    for (const [n, text] of [[250, 'a little more line'], [420, 'about 2 km more'], [700, 'about 3 km more'], [1000, 'about 4.5 km more']]) long.append(el('option', { value: n, textContent: text }));
    loco.value = settings.loco; count.value = settings.trainCount; seed.value = settings.grow; long.value = settings.growLong;
    if (long.value === '') long.value = 420;
    loco.addEventListener('change', () => { setSetting('loco', loco.value); loco.blur(); });
    count.addEventListener('change', () => { setSetting('trainCount', Number(count.value)); count.blur(); });
    long.addEventListener('change', () => { setSetting('growLong', Number(long.value)); long.blur(); });
    seed.addEventListener('input', () => setSetting('grow', seed.value.trim()));
    for (const type of ['keydown', 'keyup', 'keypress']) seed.addEventListener(type, e => e.stopPropagation());     // typing a seed drives nothing
    $('pick-new').addEventListener('click', () => { seed.value = String(1 + Math.floor(Math.random() * 9999)); setSetting('grow', seed.value); });
    $('pick-none').addEventListener('click', () => { seed.value = ''; setSetting('grow', ''); });
    $('pick-go').addEventListener('click', () => on.again());
  }

  // Sliders and tick boxes: <input data-set="name">, with a <b> after it for the figure.
  const shown = { fly: v => `${v} m/s`, sprint: v => `× ${v}`, puckMove: v => `${Math.round(v * 100)}%`, puckTurn: v => `${Math.round(v * 100)}%` };
  for (const name of ['sndEngine', 'sndBirds', 'sndWater', 'sndWind', 'sndHiss', 'sndWorks']) shown[name] = v => `${Math.round(v * 100)}%`;
  shown.hour = v => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.round((v % 1) * 60)).padStart(2, '0')}`;
  shown.dayMin = v => (v ? `${v} min` : 'clock stopped');
  // The choice of a continuous voice (a drone, src/voices.js): a select for each drive there is
  // one for, into the Sounds part of the panel's own box. It shows the variant that
  // is playing (what ?try= asks to hear, else the setting), and the choice is made by ear.
  const voiceChoices = panel.querySelector('#voice-choices');
  if (!voiceChoices) console.warn('index.html has no #voice-choices: the drone variants cannot be chosen');
  else {
    for (const [drive, d] of Object.entries(DRONES)) {
      const name = 'voice' + drive[0].toUpperCase() + drive.slice(1), select = el('select');
      select.dataset.set = name; select.dataset.drive = drive;
      for (const v of Object.keys(d.variants)) select.append(el('option', { value: v, textContent: v }));
      voiceChoices.append(el('label', { className: 'pick' }, d.label, select));
    }
    voiceChoices.append(el('p', { className: 'hint', textContent: 'Nobody has heard these voices yet: pick the one you like.' }));
  }
  const inputs = [...panel.querySelectorAll('[data-set]')];
  const show = () => {
    for (const box of inputs) {
      const name = box.dataset.set;
      if (box.type === 'checkbox') box.checked = settings[name];
      else if (name === 'beams' && beamOverride) { box.value = beamOverride; box.disabled = true; }
      else if (box.dataset.drive) box.value = droneVariant(box.dataset.drive, voiceChoice(box.dataset.drive));
      else { box.value = settings[name]; if (box.nextElementSibling) box.nextElementSibling.textContent = shown[name]?.(settings[name]) ?? settings[name]; }
    }
  };
  for (const box of inputs) box.addEventListener('input', () => {
    setSetting(box.dataset.set, box.dataset.drive || box.dataset.text ? box.value : box.type === 'checkbox' ? box.checked : Number(box.value));
    if (box.tagName === 'SELECT') box.blur();     // after a choice, the driving keys are the driving keys again
    show();
  });
  $('amnesia')?.addEventListener('click', () => on.forget());
  $('set-reset')?.addEventListener('click', () => { resetSettings(); show(); });
  show();

  // Credits: the first table of assets/CREDITS.md, a line for each thing made by someone else.
  fetch('./assets/CREDITS.md').then(r => (r.ok ? r.text() : '')).then(text => {
    const box = $('credits');
    if (!box) return;
    for (const row of creditRows(text)) {
      const a = el('a', { href: row.url, target: '_blank', rel: 'noopener', textContent: row.title });
      const p = el('p');
      p.append(a, ` by ${row.author}, ${row.licence}`);
      box.append(p);
    }
  }).catch(() => {});

  return {
    cameras: () => open('cam'),
    trains: () => open('train'),
    settings: () => { const others = Object.values(pages).some(p => !p.hidden); for (const p of Object.values(pages)) p.hidden = true; panel.hidden = others ? false : !panel.hidden; close(); },
    keys: () => page('keys'),
    credits: () => page('credits'),
    /** Put everything away. Returns whether anything was open. */
    closeAll() { const was = !!showing || !panel.hidden || Object.values(pages).some(p => !p.hidden); close(); panel.hidden = true; for (const p of Object.values(pages)) p.hidden = true; return was; },
    get open() { return !!showing || !panel.hidden || Object.values(pages).some(p => !p.hidden); },
    /** Call every frame: keeps the train list's speeds and statuses fresh while it is up. */
    tick(now) { if (showing === 'train' && now - drawn > 400) { drawn = now; for (const [t, line] of lines) line.textContent = doing(t); } },
  };
}

/** The rows of the first table in assets/CREDITS.md: what each thing is called, where it is from, who made it, its licence. */
export function creditRows(text) {
  const rows = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) break;                       // only the assets that are in the game
    const cells = line.split('|').map(c => c.trim());
    if (cells.length < 6 || !/^https?:/.test(cells[2])) continue;
    const url = cells[2].split(/\s/)[0], named = cells[2].match(/\("([^"]+)"/) || cells[2].match(/"([^"]+)"/);
    const title = named ? named[1] : cells[1].replace(/`/g, '').split('/').slice(-2, -1)[0] || cells[1];
    rows.push({ url, title, author: cells[3], licence: (cells[4].match(/^(CC0( 1\.0)?|CC BY \d\.\d|public domain)/i) || [cells[4].split(/[(;]/)[0].trim()])[0] });
  }
  return rows;
}
