// ============================================================================
// layers.js — the 2.5D half of the kit: flat drawn layers in a 3D world.
// A card is a plane whose picture is drawn on a canvas: alpha is the cut-out shape, grey is tone (the ink pass
// hatches it), black is an ink line, and "yellow" (inkAccent) is the accent. Cards stacked at different depths
// slide past each other as the camera drifts (parallax). A world frame is a paper sheet with a window and an
// inked border, set between the subject and the background, so the subject can break out over its edge.
// ============================================================================
import * as THREE from 'three';
import { clamp, rng } from './kit.js';

// CSS colour helpers for drawing: tone 0..1 as grey, or as the accent (blue 0 marks the accent mask in ink.js).
export const inkTone = v => { const c = Math.round(clamp(v) * 255); return `rgb(${c},${c},${c})`; };
export const inkAccent = (v = 1) => { const c = Math.round(clamp(v) * 255); return `rgb(${c},${c},0)`; };

// A drawn cut-out card. draw(ctx, W, H) paints it; if it returns a Path2D, that silhouette is also outlined.
// Options: w, h (world size), anchor 'bottom' | 'center', tone (multiplies the drawing), accent, lit (shade with a
// rounded fake normal from the outline, so key light models it), outline (px at 1024, 0 = none), res (px per world
// unit; default puts 1024 px on the long side), segs.
// The card faces +z. card.sway(t, amount) bends its lower part sideways, for hems and grass.
export function card(draw, o = {}) {
  const w = o.w ?? 1, h = o.h ?? 1, res = o.res ?? 1024 / Math.max(w, h);
  const W = Math.min(2048, Math.max(64, Math.round(w * res))), H = Math.min(2048, Math.max(64, Math.round(h * res)));
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const path = draw(ctx, W, H);
  if (path instanceof Path2D && (o.outline ?? 3) > 0) {
    ctx.save(); ctx.strokeStyle = inkTone(0); ctx.lineWidth = (o.outline ?? 3) * Math.max(W, H) / 1024; ctx.stroke(path); ctx.restore();
  }
  const map = new THREE.CanvasTexture(cv); map.anisotropy = 4;
  const tone = o.tone ?? 1, a = o.accent ?? 0;
  const color = new THREE.Color(tone, tone, tone * (1 - a));
  const opts = { map, color, alphaTest: .5, side: THREE.DoubleSide };
  let mat;
  if (o.lit) { opts.normalMap = bulgeNormals(ctx, W, H, o.bulge ?? 18); opts.normalScale = new THREE.Vector2(1, 1); mat = new THREE.MeshLambertMaterial(opts); }
  else mat = new THREE.MeshBasicMaterial(opts);
  const geo = new THREE.PlaneGeometry(w, h, 1, o.segs ?? 10);
  if ((o.anchor ?? 'bottom') === 'bottom') geo.translate(0, h / 2, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.userData.card = true;
  const pos = geo.attributes.position, base = Float32Array.from(pos.array), y0 = (o.anchor ?? 'bottom') === 'bottom' ? 0 : -h / 2;
  function sway(t, amount = 1) {
    for (let i = 0; i < pos.count; i++) {
      const y = base[i * 3 + 1], k = Math.pow(1 - clamp((y - y0) / h), 2);
      pos.setX(i, base[i * 3] + Math.sin(t * 1.9 + y * 2.3) * .06 * w * k * amount);
    }
    pos.needsUpdate = true;
  }
  return Object.assign(mesh, { sway, canvas: cv });
}

// Normal map from the drawing's alpha: blur it into a height field, take the slope. Edges curve away like a pillow.
function bulgeNormals(ctx, W, H, radius) {
  const src = ctx.getImageData(0, 0, W, H).data, n = W * H;
  let a = new Float32Array(n), b = new Float32Array(n);
  for (let i = 0; i < n; i++) a[i] = src[i * 4 + 3] / 255;
  const r = Math.max(1, Math.round(radius * W / 512));
  for (let pass = 0; pass < 2; pass++) {          // two separable box blurs ~ a soft gaussian
    for (let y = 0; y < H; y++) { let acc = 0; for (let x = -r; x <= r; x++) acc += a[y * W + clamp(x, 0, W - 1)]; for (let x = 0; x < W; x++) { b[y * W + x] = acc / (2 * r + 1); acc += a[y * W + Math.min(W - 1, x + r + 1)] - a[y * W + Math.max(0, x - r)]; } }
    for (let x = 0; x < W; x++) { let acc = 0; for (let y = -r; y <= r; y++) acc += b[clamp(y, 0, H - 1) * W + x]; for (let y = 0; y < H; y++) { a[y * W + x] = acc / (2 * r + 1); acc += b[Math.min(H - 1, y + r + 1) * W + x] - b[Math.max(0, y - r) * W + x]; } }
  }
  const out = new Uint8ClampedArray(n * 4), k = 6;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x;
    const dx = (a[y * W + Math.min(W - 1, x + 1)] - a[y * W + Math.max(0, x - 1)]) * k * r / 4;
    const dy = (a[Math.min(H - 1, y + 1) * W + x] - a[Math.max(0, y - 1) * W + x]) * k * r / 4;
    let nx = -dx, ny = dy, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    out[i * 4] = (nx * .5 + .5) * 255; out[i * 4 + 1] = (ny * .5 + .5) * 255; out[i * 4 + 2] = (nz * .5 + .5) * 255; out[i * 4 + 3] = 255;
  }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  cv.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0);
  return new THREE.CanvasTexture(cv);
}

// ---- drawers: (ctx, W, H) painters for common layers ------------------------------------------------------
// Each returns nothing or a Path2D silhouette. Use them with card(), or as examples for your own.

// A comic cloud: a row of puffs, outlined by the stroke-then-fill trick (only the outer edge survives), shaded
// darker underneath, with a few puff lines inside.
export function drawCloud(seed = 1, o = {}) {
  return (ctx, W, H) => {
    const r = rng(seed), n = o.puffs ?? 7, base = H * .78, L = W / 220;
    const puffs = [];
    for (let i = 0; i < n; i++) {
      const u = (i + .5) / n, rad = H * (.18 + .22 * Math.sin(u * Math.PI) + r() * .08);
      puffs.push([W * (.08 + .84 * u) + (r() - .5) * W * .04, base - rad * (.35 + r() * .35), rad]);
    }
    const shape = () => { ctx.beginPath(); for (const [x, y, rr] of puffs) { ctx.moveTo(x + rr, y); ctx.arc(x, y, rr, 0, Math.PI * 2); } ctx.rect(W * .08, base - H * .12, W * .84, H * .12 + 1); };
    ctx.lineWidth = 6 * L; ctx.strokeStyle = inkTone(0); shape(); ctx.stroke();
    const g = ctx.createLinearGradient(0, base - H * .7, 0, base);
    g.addColorStop(0, inkTone(o.top ?? 1)); g.addColorStop(.55, inkTone(o.top ?? 1)); g.addColorStop(1, inkTone(o.bottom ?? .62));
    ctx.fillStyle = g; shape(); ctx.fill();
    ctx.strokeStyle = inkTone(0); ctx.lineWidth = 2.2 * L;
    for (let i = 1; i < n - 1; i++) { if (r() < .35) continue; const [x, y, rr] = puffs[i]; ctx.beginPath(); ctx.arc(x, y + rr * .15, rr * .82, Math.PI * (1.05 + r() * .1), Math.PI * (1.45 + r() * .2)); ctx.stroke(); }
    ctx.lineWidth = 3 * L; ctx.beginPath(); ctx.moveTo(W * .08, base); ctx.lineTo(W * .92, base); ctx.stroke();
  };
}

// A mist band: a long strip with a soft wavy top, paper-light, with a couple of thin drawn lines.
export function drawMist(seed = 1, o = {}) {
  return (ctx, W, H) => {
    const r = rng(seed), L = W / 600, top = H * .35;
    // a long low hill of mist: it rises from the bottom corners, so the band has no hard ends
    const p = new Path2D(), edge = new Path2D(); p.moveTo(0, H); edge.moveTo(0, H);
    for (let i = 0; i < 12; i++) {
      const x = W * i / 12, lift = Math.sin(Math.PI * (i + 1) / 12), y = H - (H - top) * lift + (r() - .5) * H * .2 * lift;
      p.quadraticCurveTo(x + W / 24, y - H * .08 * lift, x + W / 12, y); edge.quadraticCurveTo(x + W / 24, y - H * .08 * lift, x + W / 12, y);
    }
    p.lineTo(W, H); p.closePath();
    ctx.fillStyle = inkTone(o.tone ?? .97); ctx.fill(p);
    ctx.save(); ctx.clip(p); ctx.strokeStyle = inkTone(.15); ctx.lineWidth = 1.6 * L;
    for (let i = 0; i < 3; i++) { const y = top + H * (.25 + i * .18), x0 = r() * W * .5; ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + W * (.2 + r() * .3), y + (r() - .5) * 4); ctx.stroke(); }
    ctx.restore();
    ctx.strokeStyle = inkTone(0); ctx.lineWidth = 2.2 * L; ctx.stroke(edge);        // only the top edge is inked
  };
}

// A foreground of dark rocks (and optional grass): the nearest layer, sliding fastest. The ridge rises from the
// bottom corners, so the card has no hard ends; put its bottom below the frame or under the water.
export function drawRocks(seed = 1, o = {}) {
  return (ctx, W, H) => {
    const r = rng(seed), L = W / 600, peaks = [];
    const p = new Path2D(); p.moveTo(0, H);
    const n = 9;
    for (let i = 1; i < n; i++) {
      const u = i / n, lift = Math.pow(Math.sin(Math.PI * u), .6);
      const x = W * (u + (r() - .5) * .04), y = H - H * (.25 + .6 * r()) * lift;
      p.lineTo(x, y); peaks.push([x, y]);
    }
    p.lineTo(W, H); p.closePath();
    const g = ctx.createLinearGradient(0, H * .15, 0, H);
    g.addColorStop(0, inkTone((o.tone ?? .3) + .25)); g.addColorStop(1, inkTone((o.tone ?? .3) * .4));
    ctx.fillStyle = g; ctx.fill(p);
    ctx.save(); ctx.clip(p);
    // facets: from each peak, a crack running down, with a shadowed side
    for (const [x, y] of peaks) {
      const bx = x + (r() - .5) * W * .12, by = H * (.75 + r() * .25);
      const f = new Path2D(); f.moveTo(x, y); f.lineTo(bx, by); f.lineTo(bx + W * .05, by); f.closePath();
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.fill(f);
      ctx.strokeStyle = inkTone(0); ctx.lineWidth = 2.2 * L; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.restore();
    if (o.grass) {
      ctx.strokeStyle = inkTone(0); ctx.lineWidth = 2.2 * L;
      for (const [x, y] of peaks) for (let j = 0; j < 7; j++) { const gx = x + (r() - .5) * W * .1, gh = H * (.05 + r() * .12); ctx.beginPath(); ctx.moveTo(gx, y + H * .06); ctx.quadraticCurveTo(gx + (r() - .5) * 14 * L, y, gx + (r() - .3) * 22 * L, y - gh); ctx.stroke(); }
    }
    return p;
  };
}

// A hooded, cloaked person seen from behind, drawn as a silhouette with shading, fold lines and a rim of light.
// pose: 'stand' or 'drink' (right arm raised to the mouth, holding a bottle in the accent). light: 'left' | 'right'.
// dark: base darkness 0..1 (a dark coat hatches richly). Card aspect: 1 : 1.75 ('stand'), 1 : 1.95 ('drink').
export function drawCloak(o = {}) {
  const pose = o.pose ?? 'stand', lit = (o.light ?? 'left') === 'left' ? -1 : 1, dark = o.dark ?? .5;
  return (ctx, W, H) => {
    const top = pose === 'drink' ? 1.12 : 1.0;
    const X = x => W / 2 + x * W * .47, Y = y => H * (1 - y / top * .985);
    const L = W / 512;
    const B = (p, a, b, c) => p.bezierCurveTo(X(a[0]), Y(a[1]), X(b[0]), Y(b[1]), X(c[0]), Y(c[1]));
    const body = new Path2D();
    body.moveTo(X(.03), Y(.99));
    B(body, [.22, .985], [.34, .9], [.33, .8]);          // hood, right
    B(body, [.33, .76], [.33, .74], [.38, .72]);         // where the hood meets the shoulder
    B(body, [.6, .71], [.77, .66], [.79, .57]);          // round shoulder
    B(body, [.83, .4], [.88, .2], [.97, .02]);           // cloak flank
    body.quadraticCurveTo(X(.75), Y(-.02), X(.5), Y(.012)); body.quadraticCurveTo(X(.24), Y(.04), X(-.02), Y(.01));
    body.quadraticCurveTo(X(-.3), Y(-.015), X(-.55), Y(.02)); body.quadraticCurveTo(X(-.78), Y(.045), X(-.97), Y(.025));
    B(body, [-.88, .2], [-.83, .4], [-.79, .57]);
    B(body, [-.77, .66], [-.6, .71], [-.38, .72]);
    B(body, [-.33, .74], [-.33, .76], [-.33, .8]);
    B(body, [-.34, .9], [-.18, .985], [.03, .99]);
    body.closePath();
    const arm = new Path2D();
    if (pose === 'drink') {             // the right sleeve, raised: elbow out, hand at the mouth
      arm.moveTo(X(.45), Y(.69)); B(arm, [.7, .74], [.95, .84], [.9, .95]);
      B(arm, [.86, 1.03], [.55, 1.04], [.32, 1.0]); B(arm, [.27, .98], [.27, .93], [.33, .91]);
      B(arm, [.5, .91], [.66, .89], [.66, .84]); B(arm, [.62, .77], [.52, .74], [.42, .64]); arm.closePath();
    }
    const all = new Path2D(); all.addPath(body); if (pose === 'drink') all.addPath(arm);
    // base: a dark coat, lighter toward the light
    const g = ctx.createLinearGradient(X(-.9 * lit), 0, X(.9 * lit), 0);
    g.addColorStop(0, inkTone(dark * .45)); g.addColorStop(.55, inkTone(dark * .85)); g.addColorStop(1, inkTone(Math.min(1, dark + .32)));
    ctx.fillStyle = g; ctx.fill(all);
    ctx.save(); ctx.clip(all);
    // the shadow under the cape, the hem, and a deep shadow down the shaded side
    const cape = new Path2D(); cape.moveTo(X(-.8), Y(.56)); cape.quadraticCurveTo(X(0), Y(.44), X(.8), Y(.56)); cape.lineTo(X(.84), Y(.46)); cape.quadraticCurveTo(X(0), Y(.35), X(-.84), Y(.46)); cape.closePath();
    ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.fill(cape);
    const hem = ctx.createLinearGradient(0, Y(.25), 0, Y(0)); hem.addColorStop(0, 'rgba(0,0,0,0)'); hem.addColorStop(1, 'rgba(0,0,0,.4)');
    ctx.fillStyle = hem; ctx.fillRect(0, Y(.25), W, Y(0) - Y(.25));
    // folds: light ridge, dark valley, an ink line between
    const folds = [[-.55, .47, -.72], [-.28, .43, -.36], [-.02, .42, .02], [.25, .43, .34], [.52, .47, .7]];
    for (const [x0, y0, x1] of folds) {
      const line = new Path2D(); line.moveTo(X(x0), Y(y0)); line.quadraticCurveTo(X(x0 + .02), Y(.22), X(x1), Y(.015));
      ctx.lineWidth = 16 * L; ctx.strokeStyle = 'rgba(0,0,0,.25)'; ctx.save(); ctx.translate(-lit * 9 * L, 0); ctx.stroke(line); ctx.restore();
      ctx.lineWidth = 9 * L; ctx.strokeStyle = 'rgba(255,255,255,.22)'; ctx.save(); ctx.translate(lit * 8 * L, 0); ctx.stroke(line); ctx.restore();
      ctx.lineWidth = 2.6 * L; ctx.strokeStyle = inkTone(0); ctx.stroke(line);
    }
    ctx.strokeStyle = inkTone(0);
    ctx.lineWidth = 3.2 * L; ctx.beginPath(); ctx.moveTo(X(-.8), Y(.56)); ctx.quadraticCurveTo(X(0), Y(.44), X(.8), Y(.56)); ctx.stroke();      // cape edge
    ctx.lineWidth = 2.4 * L; ctx.beginPath(); ctx.moveTo(X(.03), Y(.98)); ctx.bezierCurveTo(X(.07), Y(.9), X(.02), Y(.82), X(.0), Y(.73)); ctx.stroke(); // hood seam
    const neck = new Path2D(); neck.moveTo(X(-.38), Y(.72)); neck.quadraticCurveTo(X(0), Y(.66), X(.38), Y(.72)); neck.quadraticCurveTo(X(0), Y(.62), X(-.38), Y(.72));
    ctx.fillStyle = inkTone(0); ctx.fill(neck);                                                                      // the hood's fall over the shoulders
    if (pose === 'drink') { ctx.lineWidth = 3 * L; ctx.stroke(arm); }
    // rim of light along the lit edge: a pale band just inside the outline, fading across the figure
    const rim = ctx.createLinearGradient(X(.95 * lit), 0, X(.2 * lit), 0); rim.addColorStop(0, inkTone(1)); rim.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.strokeStyle = rim; ctx.lineWidth = 22 * L; ctx.stroke(all);
    ctx.restore();
    if (pose === 'drink') {             // the bottle, tipped to the lips, in the accent
      ctx.save(); ctx.translate(X(.29), Y(1.0)); ctx.rotate(-2.25);
      const bw = W * .09, bh = W * .3;
      ctx.fillStyle = inkAccent(.95); ctx.strokeStyle = inkTone(0); ctx.lineWidth = 3 * L;
      ctx.beginPath(); ctx.roundRect(-bw / 2, 0, bw, bh, bw * .3); ctx.rect(-bw * .2, -bh * .25, bw * .4, bh * .3); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    return all;
  };
}

// A drawn person on a card, feet at the origin, about `height` tall, facing away from a camera at +z.
export function figureCard(o = {}) {
  const height = o.height ?? 1.8, pose = o.pose ?? 'stand';
  const h = height * (pose === 'drink' ? 1.12 : 1), w = h / (pose === 'drink' ? 1.95 : 1.75);
  return card(drawCloak(o), { w, h, tone: o.tone ?? 1, accent: o.accent ?? 0, lit: o.lit ?? false, outline: o.outline ?? 4, res: o.res ?? 1400 / h, segs: 12 });
}

// A comic panel frame in the world: a paper sheet with a window and an inked border, kept in front of the camera
// at `dist`. Things closer than `dist` draw over it, so a subject can break out of the panel (a hood over the top
// edge); things farther show only through the window. rect = [x0, y0, x1, y1] of the screen, from the top left.
// Call frame.place(cam, dist, rect) at the end of camera(), after position, lookAt and fov.
export function frame(o = {}) {
  const cv = document.createElement('canvas'), ctx = cv.getContext('2d');
  const map = new THREE.CanvasTexture(cv);
  const mat = new THREE.MeshBasicMaterial({ map, alphaTest: .5, side: THREE.DoubleSide, color: new THREE.Color(1, 1, 1) });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  mesh.userData.card = true; mesh.renderOrder = 5;
  let key = '';
  const fwd = new THREE.Vector3();
  function paint(aspect, rect) {
    const W = aspect >= 1 ? 2048 : Math.round(2048 * aspect), H = aspect >= 1 ? Math.round(2048 / aspect) : 2048;
    cv.width = W; cv.height = H;
    const r = rng(o.seed ?? 3), L = Math.max(W, H) / 1400;
    ctx.fillStyle = inkTone(1); ctx.fillRect(0, 0, W, H);
    const [x0, y0, x1, y1] = [rect[0] * W, rect[1] * H, rect[2] * W, rect[3] * H];
    ctx.clearRect(x0, y0, x1 - x0, y1 - y0);
    // the border: two slightly different passes of a pen, so it looks inked, not ruled
    ctx.strokeStyle = inkTone(0); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (let pass = 0; pass < 2; pass++) {
      ctx.lineWidth = (o.weight ?? 3.2) * L * (pass ? .6 : 1);
      ctx.beginPath();
      const pts = [[x0, y0], [x1, y0], [x1, y1], [x0, y1], [x0, y0]];
      for (let i = 0; i < 4; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
        for (let s = 0; s <= 12; s++) { const u = s / 12, j = (r() - .5) * 1.6 * L; const px = ax + (bx - ax) * u + (ay === by ? 0 : j), py = ay + (by - ay) * u + (ax === bx ? 0 : j); i === 0 && s === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py); }
      }
      ctx.stroke();
    }
    map.needsUpdate = true;
  }
  function place(cam, dist, rect = o.rect ?? [.06, .12, .94, .9]) {
    const k = cam.aspect.toFixed(3) + rect.join();
    if (k !== key) { key = k; paint(cam.aspect, rect); }
    const h = 2 * dist * Math.tan(cam.fov * Math.PI / 360), w = h * cam.aspect;
    fwd.set(0, 0, -1).applyQuaternion(cam.quaternion);
    mesh.position.copy(cam.position).addScaledVector(fwd, dist);
    mesh.quaternion.copy(cam.quaternion);
    mesh.scale.set(w * 1.002, h * 1.002, 1);
  }
  return Object.assign(mesh, { place });
}

// A slow, pure-function camera drift for parallax: returns [dx, dy] (reused array) to add to a camera position.
const driftOut = [0, 0];
export function drift(t, amp = 1, speed = .12) {
  driftOut[0] = Math.sin(t * speed * 2.1) * amp + t * speed * amp * .6;
  driftOut[1] = Math.sin(t * speed * 1.3 + 1) * amp * .25;
  return driftOut;
}
