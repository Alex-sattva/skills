// ============================================================================
// models.js — downloaded 3D models (src/models.json, filled by `npm run model -- get …`), loaded once at boot and
// handed to every scene as k.model(id, options).
//
// k.model swaps each part's own material for an ink one, so a model from anywhere draws like the rest of the
// panel. Parts are addressed by the material names `npm run model` prints:
//   const lamp = k.model('lamp', { tone: .5, parts: { vintage_oil_lamp_flame: { tone: 1, accent: 1, flat: true } } });
//   lamp.part('vintage_oil_lamp_glass')     → that part's material, for k.setTone in update()
//   keeper.pose('Idle', t)                  → a rigged model at time t of one clip (a pure function of t)
// ============================================================================
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import registry from './models.json';
import { mat, flat } from './kit.js';

export const credits = registry;

export async function loadModels() {
  const loader = new GLTFLoader(), loaded = {};
  await Promise.all(registry.map(async e => {
    const g = await loader.loadAsync(e.file);
    loaded[e.id] = { scene: g.scene, animations: g.animations, entry: e };
  }));

  // o: { tone (default .8), accent (0..1), height (rescale; the file is already sized by --height), side,
  //      parts: { <material name>: { tone, accent, flat, side, hide } }, shadows (default true) }
  return function model(id, o = {}) {
    const src = loaded[id];
    if (!src) throw new Error(`No model "${id}". Add it with: npm run model -- get <source:id> --as ${id}`);
    const root = cloneSkinned(src.scene);
    const made = {};
    const inkFor = name => {
      if (made[name]) return made[name];
      const p = o.parts?.[name] ?? {};
      const opts = { accent: p.accent ?? o.accent ?? 0, side: p.side ?? o.side ?? THREE.FrontSide };
      return (made[name] = (p.flat ? flat : mat)(p.tone ?? o.tone ?? .8, opts));
    };
    root.traverse(m => {
      if (!m.isMesh) return;
      const name = m.material?.name || 'default';
      if (o.parts?.[name]?.hide) { m.visible = false; return; }
      m.material = inkFor(name);
      m.castShadow = m.receiveShadow = o.shadows ?? true;
    });
    if (o.height && src.entry.size?.height) root.scale.setScalar(o.height / src.entry.size.height);
    let mixer = null, action = null;
    function pose(clipName, time) {
      const clip = THREE.AnimationClip.findByName(src.animations, clipName);
      if (!clip) throw new Error(`Model "${id}" has no clip "${clipName}" (has: ${src.animations.map(a => a.name).join(', ') || 'none'})`);
      mixer ??= new THREE.AnimationMixer(root);
      if (action?.getClip() !== clip) { mixer.stopAllAction(); action = mixer.clipAction(clip); action.play(); }
      mixer.setTime(time);
    }
    return Object.assign(root, { part: name => made[name], pose, credit: src.entry });
  };
}
