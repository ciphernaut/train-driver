// Model checks for a pack's `glows` (machine-lit materials and their optional halos), shared by
// the strict pack check (generators/pack.mjs) and the tolerant loader (src/train.js). Pure: no
// three.js import; it only reads the scene graph's names, meshes and materials.

/**
 * The meshes under a glow spec's named direct child of the root, or the first problem found:
 * `{ meshes, problem }`. Every mesh under the target and every material on it is checked before
 * anything is returned, so the caller can change no material when one is wrong. A target must be
 * a direct child of the root (nested nodes are refused), carry at least one mesh, and every
 * material must have an emissive colour (a PBR material, not a plain basic one).
 */
export function glowTarget(model, spec) {
  const name = spec?.node;
  const child = model?.children?.find(o => o.name === name);
  if (!child) {
    const nested = model?.getObjectByName?.(name);
    return { meshes: [], problem: nested
      ? `node "${name}" is not a direct child of the root`
      : `node "${name}" is not in the model` };
  }
  const meshes = [];
  let bad = null;
  child.traverse(o => {
    if (bad || !o.isMesh) return;
    const mats = [].concat(o.material || []);
    if (!mats.length) { bad = `node "${name}" has a mesh with no material`; return; }
    for (const m of mats) {
      if (!m || !m.emissive || typeof m.emissive.setHex !== 'function' || typeof m.clone !== 'function') {
        bad = `node "${name}" has a material without an emissive property`;
        return;
      }
    }
    meshes.push(o);
  });
  if (bad) return { meshes: [], problem: bad };
  if (!meshes.length) return { meshes: [], problem: `node "${name}" has no meshes` };
  return { meshes, problem: null };
}
