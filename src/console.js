// The driver's desk: a panel across the foot of the screen with the regulator and brake as
// levers, a speedometer that marks the speed the line allows, a repeater for the signal ahead
// and a plate for the next call. Plain DOM and SVG over the 3D view; styled in index.html.
// The design is this project's own and copies no real or game cab.

import { MPH, boardMph } from './limits.js';

const MAX_KMH = 280, SWEEP = 270;                 // the dial runs from -135 to +135 degrees
const angle = kmh => -SWEEP / 2 + Math.min(Math.max(kmh, 0), MAX_KMH) / MAX_KMH * SWEEP;
const both = v => `${(v * 3.6).toFixed(0)} km/h · ${(v * MPH).toFixed(0)} mph`;
const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstChild; };

function dial() {
  let marks = '';
  for (let k = 0; k <= MAX_KMH; k += 10) {
    const big = k % 20 === 0;
    marks += `<line class="${big ? 'tick big' : 'tick'}" x1="100" y1="${big ? 16 : 19}" x2="100" y2="26" transform="rotate(${angle(k)} 100 100)"/>`;
    if (k % 40 === 0) {
      const a = (angle(k) - 90) * Math.PI / 180;
      marks += `<text class="num" x="${(100 + 60 * Math.cos(a)).toFixed(1)}" y="${(100 + 60 * Math.sin(a) + 4).toFixed(1)}">${k}</text>`;
    }
  }
  // Miles an hour on a ring inside: the lineside boards are in them.
  for (let m = 0; m * 1.609344 <= MAX_KMH; m += 10) {
    const a = angle(m * 1.609344), r = (a - 90) * Math.PI / 180;
    marks += `<line class="tick mph" x1="100" y1="${m % 20 === 0 ? 37 : 39}" x2="100" y2="42" transform="rotate(${a.toFixed(2)} 100 100)"/>`;
    if (m % 40 === 0 && m) marks += `<text class="num mph" x="${(100 + 42 * Math.cos(r)).toFixed(1)}" y="${(100 + 42 * Math.sin(r) + 3).toFixed(1)}">${m}</text>`;
  }
  return `<svg class="dial" viewBox="0 0 200 200" aria-hidden="true">
    <circle class="bezel" cx="100" cy="100" r="96"/><circle class="face" cx="100" cy="100" r="88"/>
    ${marks}
    <path class="board" d="M100 12 l-5 0 l5 11 l5 -11 z"/>
    <path class="limit" d="M100 6 l-7 -1 l7 15 l7 -15 z"/>
    <text class="unit" x="100" y="130">km/h</text><text class="digits" x="100" y="152">0</text><text class="unit miles" x="100" y="166">0 mph</text>
    <g class="needle"><path d="M97 108 L100 24 L103 108 z"/></g>
    <circle class="hub" cx="100" cy="100" r="9"/>
  </svg>`;
}

/** A lever in a slot: drag the knob, top is full. `onInput(0..1)` fires while it is dragged. */
function lever(name, label, onInput) {
  const node = el(`<div class="lever ${name}"><div class="slot" role="slider" aria-label="${label}" aria-valuemin="0" aria-valuemax="100"><div class="fill"></div><div class="knob"></div></div><span>${label}</span></div>`);
  const slot = node.querySelector('.slot');
  let held = false, shown = 0;
  const from = e => {
    const r = slot.getBoundingClientRect(), pad = 14;
    const v = 1 - (e.clientY - r.top - pad) / (r.height - 2 * pad);
    onInput(Math.min(1, Math.max(0, Math.abs(v) < 0.04 ? 0 : v)));
  };
  slot.addEventListener('pointerdown', e => { held = true; slot.setPointerCapture(e.pointerId); from(e); e.preventDefault(); });
  slot.addEventListener('pointermove', e => { if (held) from(e); });
  for (const ev of ['pointerup', 'pointercancel']) slot.addEventListener(ev, () => { held = false; });
  return {
    node,
    set(v, dt) {                                  // ease towards the value unless a hand is on it
      shown = held ? v : shown + (v - shown) * Math.min(1, dt * 8);
      slot.style.setProperty('--v', shown.toFixed(3));
      slot.setAttribute('aria-valuenow', Math.round(shown * 100));
    },
  };
}

/**
 * Build the desk. `drive` is how it works the train:
 *   { regulator(0..1), brake(0..1), act(name) }  where `act` runs one of the game's named actions.
 * Returns { node, update(train, info, dt) }; call update every frame the desk is on screen.
 */
export function buildConsole(drive) {
  const node = el(`<div id="desk" hidden>
    <div class="levers"></div>
    <div class="switches">
      <button data-act="auto" class="auto"></button>
      <button data-act="reverse" class="rev"></button>
      <button data-act="whistle">Whistle</button>
      <button data-act="overdrive" class="od">Overdrive</button>
    </div>
    ${dial()}
    <div class="repeater" aria-label="Signal ahead">
      <i class="red"></i><i class="yellow"></i><i class="green"></i><span class="dist"></span>
    </div>
    <div class="plate">
      <b class="name"></b><span class="call"></span><span class="state"></span><span class="line"></span>
      <button data-act="points" class="pts"></button>
      <button data-act="danger" class="spad" hidden>Pass at danger</button>
      <button data-act="recover" class="rerail" hidden>Back on the rails</button>
    </div>
    <div class="side">
      <button data-act="nextTrain" class="next">Next train</button>
      <button data-act="console">Close desk</button>
      <button data-act="scenery">Scenery only</button>
    </div>
  </div>`);
  const q = s => node.querySelector(s);
  const regulator = lever('regulator', 'Regulator', drive.regulator);
  const brake = lever('brake', 'Brake', drive.brake);
  q('.levers').append(regulator.node, brake.node);
  for (const b of node.querySelectorAll('[data-act]')) b.addEventListener('click', () => drive.act(b.dataset.act));
  let needle = 0;
  return {
    node,
    update(train, info, dt) {
      regulator.set(train.throttle, dt);
      brake.set(train.brake, dt);
      const kmh = Math.abs(train.speed) * 3.6;
      needle += (kmh - needle) * Math.min(1, dt * 10);
      q('.needle').setAttribute('transform', `rotate(${angle(needle).toFixed(2)} 100 100)`);
      q('.limit').setAttribute('transform', `rotate(${angle((train.permitted ?? 0) * 3.6).toFixed(1)} 100 100)`);
      q('.digits').textContent = kmh.toFixed(0);
      q('.miles').textContent = `${(kmh / 1.609344).toFixed(0)} mph`;
      // The line's own limit here (what the boards say), marked in yellow under the red mark of what is permitted now.
      const line = train.lineLimit(), per = v => `${boardMph(v)} mph (${(v * 3.6).toFixed(0)} km/h)`;
      q('.board').setAttribute('transform', `rotate(${angle(line.now * 3.6).toFixed(1)} 100 100)`);
      q('.line').textContent = `Line ${per(line.now)}${line.next ? ` · ${per(line.next)} in ${Math.max(0, line.nextM).toFixed(0)} m` : ''}`;
      q('.dial').classList.toggle('over', train.speed > (train.permitted ?? Infinity) + 1.5);
      q('.auto').textContent = train.auto ? 'Auto-driver' : 'Driving';
      q('.auto').classList.toggle('on', train.auto);
      const astern = train.dir < 0 && !train.auto;
      q('.rev').textContent = train.dir > 0 ? 'Gear: forward' : 'Gear: REVERSE';
      q('.rev').classList.toggle('on', train.dir < 0);
      q('.od').classList.toggle('on', train.overdrive && !train.auto);
      // Going astern there is no signal to read: the repeater shows the road behind instead
      // (green: clear; red: another train has it, and how far the tail may still go).
      const sig = astern ? null : train.nextSignal(), back = train._back;
      const lit = astern ? (back < Infinity ? 'red' : 'green') : sig?.signal.aspect;
      for (const lamp of ['red', 'yellow', 'green']) q(`.repeater .${lamp}`).classList.toggle('lit', lit === lamp);
      q('.repeater').classList.toggle('astern', astern);
      q('.dist').textContent = astern ? (back < Infinity ? `behind ${Math.max(0, back).toFixed(0)} m` : 'behind: clear') : sig ? `${Math.max(0, sig.distance).toFixed(0)} m` : 'no signal';
      q('.name').textContent = info.name;
      const call = train.nextStop();
      q('.call').textContent = train.dwell > 0 ? `At ${train.served.name}` : call ? `Next: ${call.stop.name}, ${Math.max(0, call.distance).toFixed(0)} m` : 'No call ahead';
      q('.state').textContent = train.derailed ? `${train.derailed.into ? `Wrecked: ran into ${train.derailed.into}` : train.derailed.minor ? 'Off the rails' : 'Wrecked: far too fast'}${train.rescue ? ' · ' + train.rescue.replace(' · press I to put it back', '') : ''}` : train.express ? `Fast line · permitted ${both(train.permitted ?? 0)}` : train.dwell > 0 ? `Leaving in ${Math.ceil(train.dwell)} s` : train.waiting ? (!train.auto && train._blocker?.name ? `Held at a red signal: ${train._blocker.name} has the line ahead` : 'Held at a red signal') : train.danger ? `Passing at danger · ${both(6.7)} at most` : `Permitted ${both(train.permitted ?? 0)}`;
      q('.rerail').hidden = !(train.derailed && train.selfRecovers);
      q('.spad').hidden = !(train.waiting && !train.auto && !train.backing && train._blocker);
      q('.pts').hidden = !info.points;
      q('.pts').textContent = info.points || '';
      q('.next').hidden = !info.several;
    },
  };
}
