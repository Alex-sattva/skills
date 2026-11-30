// Builders shared by more than one scene of the demo story. Keep brand-specific props here, not in kit.js.
import * as THREE from 'three';

// A striped lighthouse on a rock, base at the origin, about 14 tall. The stripes are the accent.
// setLit(0..1) fills the lamp with the accent.
export function lighthouse(k, o = {}) {
  const g = new THREE.Group(), rand = k.rng(o.seed ?? 7);
  const white = k.mat(.92), red = k.mat(.9, { accent: 1 }), dark = k.mat(.28);
  const H = 10, r0 = 1.5, r1 = 1.0, bands = 5;
  for (let i = 0; i < bands; i++) {
    const a = i / bands, b = (i + 1) / bands;
    const m = new THREE.Mesh(new THREE.CylinderGeometry(k.lerp(r0, r1, b), k.lerp(r0, r1, a), H / bands, 32), i % 2 ? red : white);
    m.position.y = (a + b) / 2 * H; g.add(m);
  }
  const gallery = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.45, .18, 32), dark); gallery.position.y = H + .1; g.add(gallery);
  for (let i = 0; i < 16; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(.05, .55, .05), dark); const a = i / 16 * Math.PI * 2;
    p.position.set(Math.cos(a) * 1.38, H + .45, Math.sin(a) * 1.38); g.add(p);
  }
  const lampM = k.mat(.85);
  const lamp = new THREE.Mesh(new THREE.CylinderGeometry(.82, .82, 1.3, 24), lampM); lamp.position.y = H + .85; g.add(lamp);
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(.07, 1.3, .07), dark); const a = i / 8 * Math.PI * 2;
    p.position.set(Math.cos(a) * .84, H + .85, Math.sin(a) * .84); g.add(p);
  }
  const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, .9, 24), dark); roof.position.y = H + 1.95; g.add(roof);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(.14, 12, 8), dark); ball.position.y = H + 2.5; g.add(ball);
  // the rock it stands on
  for (let i = 0; i < 9; i++) {
    const r = k.rock(rand, 1.6 + rand() * 1.8, .5);
    const a = rand() * Math.PI * 2, d = rand() * 2.6;
    r.position.set(Math.cos(a) * d, -.6 + rand() * .5, Math.sin(a) * d); g.add(r);
  }
  k.shadows(g);
  const lampPos = new THREE.Vector3(0, H + .85, 0);
  function setLit(x) { k.setTone(lampM, k.lerp(.85, 1, x), x); }
  return Object.assign(g, { setLit, lampPos, height: H + 2.6 });
}

// A light beam: a long flat-white cone from the lamp, pointing along +x of its group. Unlit, no shadows.
export function beam(k, len = 160, width = 9) {
  const g = new THREE.Group();
  const geo = new THREE.ConeGeometry(width, len, 24, 1, true); geo.translate(0, -len / 2, 0); geo.rotateZ(Math.PI / 2);
  const m = new THREE.Mesh(geo, k.flat(1, { side: THREE.DoubleSide })); g.add(m);
  return g;
}
