// ============================================================================
// kit.js — what every scene gets as `k`. Small on purpose: maths, ink materials, light, sky, and a few
// builders for things these stories keep needing (a cloaked figure, a hand, a bottle, clouds, rocks, sea).
// People are made of primitives. The framing hides that: from behind, in silhouette, small in frame, or a hand
// close up, with the hatching doing the modelling.
// ============================================================================
import * as THREE from 'three';

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const seg = (t, a, b) => clamp((t - a) / (b - a));                 // 0..1 window on t
export const smooth = x => x * x * (3 - 2 * x);
export const ease = {
  i2: x => x * x, o2: x => 1 - (1 - x) * (1 - x), o3: x => 1 - Math.pow(1 - x, 3),
  io2: x => x < .5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2,
  io3: x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2,
};
export function rng(seed = 1) { let s = seed % 2147483647 || 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }
// Keep at least the horizontal view of `refAspect` on narrower screens: use for portrait framing.
export function fitFov(fov, aspect, refAspect = 16 / 9) {
  if (aspect >= refAspect) return fov;
  const h = 2 * Math.atan(Math.tan(fov * Math.PI / 360) * refAspect);
  return 2 * Math.atan(Math.tan(h / 2) / aspect) * 180 / Math.PI;
}

// ---- ink materials --------------------------------------------------------
// tone: how light the surface is (1 = paper white when lit, .3 = dark cloth). accent: 0..1 fills it with the accent.
// The light pass encodes the accent as "blue lower than green" (see ink.js), so only these helpers should make colours.
export function mat(tone = 1, o = {}) {
  const a = o.accent ?? 0;
  return new THREE.MeshLambertMaterial({ color: new THREE.Color(tone, tone, tone * (1 - a)), side: o.side ?? THREE.FrontSide, flatShading: !!o.flat });
}
// Unlit: the tone is exactly what you get. For skies, silhouettes, glowing things, beams.
export function flat(tone = 1, o = {}) {
  const a = o.accent ?? 0;
  return new THREE.MeshBasicMaterial({ color: new THREE.Color(tone, tone, tone * (1 - a)), side: o.side ?? THREE.FrontSide, transparent: !!o.transparent, opacity: o.opacity ?? 1, depthWrite: o.depthWrite ?? true });
}
export function setTone(material, tone, accent = 0) { material.color.setRGB(tone, tone, tone * (1 - accent)); }

// One key light (with crisp shadows) and a little ambient. Intensities are multiplied by PI so 1 = fully lit.
export function lights(scene, o = {}) {
  const key = new THREE.DirectionalLight(0xffffff, Math.PI * (o.key ?? .95));
  key.position.set(...(o.dir ?? [-5, 8, 4]));
  const amb = new THREE.AmbientLight(0xffffff, Math.PI * (o.amb ?? .16));
  scene.add(key, key.target, amb);
  if (o.shadow) {
    key.castShadow = true;
    const c = key.shadow.camera, s = o.shadow;
    c.left = -s; c.right = s; c.top = s; c.bottom = -s; c.near = .1; c.far = o.shadowFar ?? 80;
    key.shadow.mapSize.set(o.mapSize ?? 2048, o.mapSize ?? 2048);
    key.shadow.bias = -.0004; key.shadow.normalBias = .03;
  }
  return { key, amb };
}
export function shadows(obj, cast = true, receive = true) { obj.traverse(o => { if (o.isMesh) { o.castShadow = cast; o.receiveShadow = receive; } }); return obj; }

// A sky dome (radius 2500, far beyond the ink pass's "sky" depth of 900, so it gets no outline or fog even at
// the edges of a wide lens). Cameras need far >= 3000; the director uses 6000.
// set(top, horizon, accentTop, accentHorizon) recolours it without allocating.
export function sky(scene, o = {}) {
  const geo = new THREE.SphereGeometry(2500, 32, 16);
  const col = new Float32Array(geo.attributes.position.count * 3);
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, depthWrite: false });
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = -10; scene.add(mesh);
  const pos = geo.attributes.position;
  function set(top, horizon, aTop = 0, aHor = 0) {
    for (let i = 0; i < pos.count; i++) {
      const y = clamp(pos.getY(i) / 2500 * 1.6), w = Math.pow(y, .7);
      const v = lerp(horizon, top, w), a = lerp(aHor, aTop, w);
      col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v * (1 - a);
    }
    geo.attributes.color.needsUpdate = true;
  }
  set(o.top ?? .4, o.horizon ?? .85, o.accentTop ?? 0, o.accentHorizon ?? 0);
  return { mesh, set, follow(cam) { mesh.position.copy(cam.position); } };
}

// ---- builders -------------------------------------------------------------
const V2 = (x, y) => new THREE.Vector2(x, y);

// A hooded, cloaked figure about 1.75 tall, origin at the feet, facing -z (so the camera behind it sees its back).
// update(t, wind) flaps the hem. Use it from behind, in silhouette, or small in frame.
export function figure(o = {}) {
  const g = new THREE.Group();
  const robeM = o.robe ?? mat(o.tone ?? .5, { accent: o.accent ?? 0 });
  // one lathe from hem to hood: a cape over the shoulders, then the hood, so the silhouette has no "ball head"
  const prof = [V2(0, 0), V2(.52, 0), V2(.48, .18), V2(.4, .6), V2(.33, .98), V2(.37, 1.16), V2(.35, 1.3), V2(.27, 1.42),
    V2(.19, 1.5), V2(.2, 1.62), V2(.17, 1.74), V2(.09, 1.82), V2(0, 1.84)];
  const robeGeo = new THREE.LatheGeometry(prof, 40);
  const robe = new THREE.Mesh(robeGeo, robeM); robe.scale.z = .82; g.add(robe);
  // the hood's point falls down the back (+z is the back, toward a camera behind the figure)
  const peak = new THREE.Mesh(new THREE.ConeGeometry(.11, .34, 16), robeM); peak.position.set(0, 1.66, .13); peak.rotation.x = 2.5; g.add(peak);
  // a fold down the back of the cape, so it reads as cloth from behind
  const fold = new THREE.Mesh(new THREE.CylinderGeometry(.03, .09, 1.1, 8), robeM); fold.position.set(0, .75, .37); fold.rotation.x = -.12; g.add(fold);
  const arms = [];
  for (const sx of [-1, 1]) {
    const arm = new THREE.Group(); arm.position.set(sx * .31, 1.24, 0);
    const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.07, .12, .6, 14), robeM); sleeve.position.y = -.3; arm.add(sleeve);
    arm.rotation.z = sx * .08; g.add(arm); arms.push(arm);
  }
  // keep the rest pose for the hem flap
  const pos = robeGeo.attributes.position, base = Float32Array.from(pos.array);
  function update(t, wind = 1) {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1], z = base[i * 3 + 2];
      const k = Math.pow(clamp(1 - y / 1.1), 1.6) * wind;
      const a = Math.atan2(z, x);
      pos.setXYZ(i, x + Math.sin(t * 2.1 + y * 3 + a * 2) * .05 * k + .07 * k, y, z + Math.cos(t * 1.7 + a * 3) * .05 * k);
    }
    pos.needsUpdate = true; robeGeo.computeVertexNormals();
  }
  g.userData.arms = arms;
  return Object.assign(g, { update });
}

// A right hand reaching toward -x, wrist at the origin. setCurl(0 open .. 1 fist).
export function hand(o = {}) {
  const g = new THREE.Group();
  const skin = o.skin ?? mat(o.tone ?? .85), cloth = o.sleeve ?? mat(.45);
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(.42, .55, 2.6, 20, 1, true), cloth); sleeve.rotation.z = Math.PI / 2; sleeve.position.x = 1.55; g.add(sleeve);
  const arm = new THREE.Mesh(new THREE.CapsuleGeometry(.24, 1.4, 6, 16), skin); arm.rotation.z = Math.PI / 2; arm.position.x = .7; g.add(arm);
  const palm = new THREE.Mesh(new THREE.CapsuleGeometry(.26, .38, 6, 16), skin); palm.rotation.z = Math.PI / 2; palm.scale.set(1, 1, .5); palm.position.x = -.25; g.add(palm);
  const fingers = [];
  const lens = [.42, .5, .46, .36];
  for (let i = 0; i < 4; i++) {
    const root = new THREE.Group(); root.position.set(-.55, .02, (i - 1.5) * .15); g.add(root);
    let parent = root; const joints = [];
    for (let j = 0; j < 3; j++) {
      const len = lens[i] * [.45, .32, .25][j];
      const jg = new THREE.Group(); parent.add(jg); if (j) jg.position.x = -lens[i] * [.45, .32, .25][j - 1];
      const ph = new THREE.Mesh(new THREE.CapsuleGeometry(.062 - j * .006, len, 4, 10), skin); ph.rotation.z = Math.PI / 2; ph.position.x = -len / 2; jg.add(ph);
      joints.push(jg); parent = jg;
    }
    fingers.push(joints);
  }
  const thumb = new THREE.Group(); thumb.position.set(-.2, -.05, .22); g.add(thumb);
  const th = new THREE.Mesh(new THREE.CapsuleGeometry(.075, .34, 4, 10), skin); th.rotation.z = Math.PI / 2; th.position.x = -.2; thumb.add(th);
  thumb.rotation.y = -.7;
  function setCurl(c) {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) fingers[i][j].rotation.z = -(.15 + c * [1.0, 1.25, .9][j]) * (1 - i * .04);
    thumb.rotation.z = -.3 - c * .6;
  }
  setCurl(o.curl ?? .15);
  return Object.assign(g, { setCurl });
}

// A bottle from a product's `shape` ({h, r, shoulder, neck}), base at the origin. Label band in the accent.
export function bottle(shape = {}, o = {}) {
  const h = shape.h ?? 1, r = shape.r ?? .25, sh = shape.shoulder ?? .6, nk = shape.neck ?? .075;
  const prof = [V2(0, 0), V2(r * .92, 0), V2(r, .03), V2(r, h * sh), V2(r * .8, h * (sh + .1)), V2(nk * 1.3, h * (sh + .22)), V2(nk, h * (sh + .26)), V2(nk, h * .97), V2(nk * 1.2, h * .975), V2(nk * 1.2, h), V2(0, h)];
  const g = new THREE.Group();
  const glass = new THREE.Mesh(new THREE.LatheGeometry(prof, 36), o.glass ?? mat(o.tone ?? .62)); g.add(glass);
  const lh = h * sh * .48;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.012, r * 1.012, lh, 36, 1, true), o.label ?? mat(.95, { accent: 1 })); label.position.y = h * sh * .45; g.add(label);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.016, r * 1.016, lh * .22, 36, 1, true), mat(.98)); band.position.y = label.position.y; g.add(band);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(nk * 1.35, nk * 1.35, h * .09, 20), mat(.22)); cap.position.y = h * .985; g.add(cap);
  return g;
}

// A comic cloud: a cluster of lit spheres. Their shading hatches, their outlines draw the puffs.
export function cloud(rand, o = {}) {
  const g = new THREE.Group(), m = o.material ?? mat(o.tone ?? 1);
  const n = o.n ?? 9, s = o.size ?? 3;
  const geo = new THREE.IcosahedronGeometry(1, 3);
  for (let i = 0; i < n; i++) {
    const b = new THREE.Mesh(geo, m);
    const a = (i / n - .5) * 2;
    const r = s * (.45 + .55 * rand()) * (1 - Math.abs(a) * .45);
    b.scale.set(r, r * (.75 + .2 * rand()), r);
    b.position.set(a * s * 1.6, r * .35 + rand() * s * .25, (rand() - .5) * s * .6);
    g.add(b);
  }
  return g;
}

// Faceted rocks: flat shading gives the ink pass a crisp edge on every facet.
export function rock(rand, size = 1, tone = .55) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const f = .75 + rand() * .45; p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * .8, p.getZ(i) * f); }
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat(tone, { flat: true }));
  m.scale.setScalar(size); m.rotation.set(rand() * 3, rand() * 3, rand() * 3);
  return m;
}

// A sea surface whose waves are a pure function of time. update(t, height, choppiness).
export function sea(o = {}) {
  const size = o.size ?? 400, segs = o.segments ?? 140;
  const geo = new THREE.PlaneGeometry(size, size, segs, segs); geo.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(geo, o.material ?? mat(o.tone ?? .62));
  const pos = geo.attributes.position, base = Float32Array.from(pos.array);
  function update(t, hgt = 1, chop = 1) {
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3], z = base[i * 3 + 2];
      const y = (Math.sin(x * .09 + t * .9 + z * .03) * .9 + Math.sin(z * .14 - t * 1.2 + x * .05) * .6
        + Math.sin((x + z) * .31 + t * 1.9) * .22 * chop + Math.sin((x * .7 - z) * .53 - t * 2.4) * .12 * chop) * hgt;
      pos.setY(i, y);
    }
    pos.needsUpdate = true; geo.computeVertexNormals();
  }
  update(0);
  return Object.assign(m, { update });
}
