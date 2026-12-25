// The layout a check works on: a scene pack's, or the default line with no pack named (or `default`).
import fs from 'node:fs';
import { DEFAULT_LAYOUT } from '../src/layout.js';

export function sceneLayout(id) {
  if (!id || id === 'default') return DEFAULT_LAYOUT;
  const { scene } = JSON.parse(fs.readFileSync(new URL(`../packs/${id}/manifest.json`, import.meta.url), 'utf8'));
  if (!scene?.layout) throw new Error(`${id}: not a scene pack with a layout`);
  return scene.layout;
}
