// Turntables the player works: a `TT96` piece in a layout is 96 studs (27.6 m) of track that
// turns end for end with the engine standing on it (`Train.turnTable`, the J key or the Turn
// button; never the auto-driver). Here it is only drawn: a pit and a deck, as at the engine shed
// (src/yard.js), the deck turned by what the train says (`seg.turned`, and `seg.turnedBy` for
// the half turns already made). No plain track is drawn there (`buildTrackMesh` leaves the piece out).
import * as THREE from 'three';
import { segFrame, TRACK_Y, RAIL_TOP, GAUGE } from './world.js';

export function buildTables(track) {
  const group = new THREE.Group(), decks = [], f = {};
  const flat = (color, metal = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: metal, side: THREE.DoubleSide });
  const stone = flat(0xb9b2a3), iron = flat(0x2c3338, 0.4), dark = flat(0x2a2623), red = flat(0xa8322a), slate = flat(0x49525c);
  const box = (parent, mat, w, h, d, x, y, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  for (const seg of track.segments) {
    if (seg.piece !== 'TT96') continue;
    const R = seg.len / 2, c = segFrame(seg, R, 1, f).pos.clone();
    const floor = new THREE.Mesh(new THREE.CircleGeometry(R + 0.6, 48), dark);
    floor.rotation.x = -Math.PI / 2; floor.position.set(c.x, TRACK_Y + 0.05, c.z); floor.receiveShadow = true;
    const kerb = new THREE.Mesh(new THREE.RingGeometry(R + 0.6, R + 1.3, 48), stone);
    kerb.rotation.x = -Math.PI / 2; kerb.position.set(c.x, TRACK_Y + 0.07, c.z); kerb.receiveShadow = true;
    const deck = new THREE.Group();
    deck.position.set(c.x, 0, c.z);
    for (const z of [-2.05, 2.05]) box(deck, red, 2 * R, 1.5, 0.28, 0, TRACK_Y + 0.55, z);
    // The deck's plate, and rails of its own on it.
    box(deck, iron, 2 * R, 0.16, 3.9, 0, TRACK_Y + RAIL_TOP - 0.07, 0);
    for (const z of [-GAUGE / 2, GAUGE / 2]) box(deck, flat(0x8d8f93, 0.6), 2 * R, 0.05, 0.07, 0, TRACK_Y + RAIL_TOP + 0.03, z);
    box(deck, iron, 1.6, 2.3, 1.3, R - 2.4, TRACK_Y + 1.5, 2.95);          // the cabin of the man who turns it
    box(deck, slate, 1.9, 0.14, 1.6, R - 2.4, TRACK_Y + 2.7, 2.95);
    group.add(floor, kerb, deck);
    decks.push({ seg, deck });
  }
  const update = () => { for (const { seg, deck } of decks) deck.rotation.y = seg.th + (seg.turnedBy || 0) + (seg.turned || 0); };
  update();
  return { group, count: decks.length, update };
}
