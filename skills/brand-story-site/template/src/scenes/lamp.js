// The lamp room at the top of the tower. Shots: cold, reach (hold & move turns the crank), flare, sill,
// choice (pick a bottle), drink. One room, six camera set-ups, all pure functions of (t, s).
import * as THREE from 'three';
import { beam } from './common.js';

export default {
  id: 'lamp',
  build(k) {
    const scene = new THREE.Scene(), rand = k.rng(21);
    const L = k.lights(scene, { dir: [-6, 5, 7], key: .6, amb: .12, shadow: 6, shadowFar: 40 });
    const glow = new THREE.PointLight(0xffffff, 0, 0, 2); glow.position.set(0, 2.1, 0); scene.add(glow);
    const sky = k.sky(scene, { top: .16, horizon: .42 });

    // room
    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.8, 48), k.mat(.78)); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
    const low = new THREE.Mesh(new THREE.CylinderGeometry(4.7, 4.7, 1, 48, 1, true), k.mat(.6, { side: THREE.BackSide })); low.position.y = .5; low.receiveShadow = true; scene.add(low);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 2.4, 48, 1, true), k.mat(.5, { side: THREE.BackSide })); roof.position.y = 5.4; scene.add(roof);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(4.68, .08, 6, 64), k.mat(.3)); ring.rotation.x = Math.PI / 2; ring.position.y = 4.2; scene.add(ring);
    const mullM = k.mat(.28);
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, m = new THREE.Mesh(new THREE.BoxGeometry(.12, 3.2, .12), mullM);
      m.position.set(Math.cos(a) * 4.62, 2.6, Math.sin(a) * 4.62); k.shadows(m); scene.add(m);
    }

    // the lens: a barrel of glass prisms (zigzag lathe profile) on a pedestal
    const prof = [];
    for (let i = 0; i <= 14; i++) {
      const y = i / 14 * 2.3, r = 1.05 * Math.sqrt(Math.max(0, 1 - Math.pow((y - 1.15) / 1.3, 2)));
      prof.push(new THREE.Vector2(r * (i % 2 ? .9 : 1), y));
    }
    prof.unshift(new THREE.Vector2(0, 0)); prof.push(new THREE.Vector2(0, 2.3));
    const lensM = k.mat(.88);
    const lens = new THREE.Mesh(new THREE.LatheGeometry(prof, 40), lensM); lens.position.y = 1.0; k.shadows(lens); scene.add(lens);
    // brass bands and posts, so it reads as a lighthouse lens and not a blob
    const brass = k.mat(.32);
    for (let i = 0; i < 5; i++) { const y = .15 + i * .5, r = 1.06 * Math.sqrt(Math.max(.05, 1 - Math.pow((y - 1.15) / 1.3, 2))); const b = new THREE.Mesh(new THREE.TorusGeometry(r + .02, .035, 6, 48), brass); b.rotation.x = Math.PI / 2; b.position.y = 1 + y; scene.add(b); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, post = new THREE.Mesh(new THREE.BoxGeometry(.05, 2.2, .05), brass); post.position.set(Math.cos(a) * 1.07, 2.15, Math.sin(a) * 1.07); scene.add(post); }
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(.55, .75, 1, 24), k.mat(.45)); ped.position.y = .5; k.shadows(ped); scene.add(ped);
    const beams = new THREE.Group(); beams.position.set(0, 2.15, 0);
    for (const r of [0, Math.PI]) { const b = beam(k, 40, 1.4); b.rotation.y = r; beams.add(b); }
    scene.add(beams);

    // the crank: a post and a wheel in the xy-plane, handle on the rim
    const C = new THREE.Vector3(2.1, 1.25, 1.3);
    const post = new THREE.Mesh(new THREE.BoxGeometry(.18, 1.25, .18), k.mat(.4)); post.position.set(C.x, .62, C.z - .15); k.shadows(post); scene.add(post);
    const wheel = new THREE.Group(); wheel.position.copy(C); scene.add(wheel);
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(.36, .04, 8, 40), k.mat(.35)));
    for (let i = 0; i < 4; i++) { const sp = new THREE.Mesh(new THREE.BoxGeometry(.7, .04, .04), k.mat(.35)); sp.rotation.z = i * Math.PI / 4; wheel.add(sp); }
    const handle = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .26, 10), k.mat(.6)); handle.rotation.x = Math.PI / 2; handle.position.set(.36, 0, .13); wheel.add(handle);
    k.shadows(wheel);
    const hand = k.hand({ tone: .82, sleeve: k.mat(.42) }); hand.scale.setScalar(.58); scene.add(hand); k.shadows(hand);
    const hp = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1);

    // the sill table and three bottles (one per product)
    const T = new THREE.Vector3(-2.3, 0, 1.7);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(.85, .85, .08, 32), k.mat(.62)); top.position.set(T.x, 1.0, T.z); scene.add(top);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(.1, .3, 1, 12), k.mat(.4)); leg.position.set(T.x, .5, T.z); scene.add(leg);
    k.shadows(top); k.shadows(leg);
    const bottles = k.products.map((p, i) => {
      const b = k.bottle(p.shape); b.scale.setScalar(.5); b.position.set(T.x + (i - 1) * .48, 1.04, T.z); b.userData.id = p.id; k.shadows(b); scene.add(b); return b;
    });

    // a downloaded model (Poly Haven, CC0; see src/models.json): the keeper's oil lamp on the sill, its flame in
    // the accent once the lens is lit. k.model gives each part an ink material by its material name.
    const oil = k.model('oil-lamp', { tone: .34, height: .62, parts: {
      vintage_oil_lamp_glass: { tone: .9 },
      vintage_oil_lamp_flame: { tone: 1, flat: true },
    } });
    oil.position.set(T.x + .24, 1.04, T.z - .5); oil.rotation.y = .6; scene.add(oil);

    // the keeper, as drawn cards: standing (cold) and drinking (drink). Dark tones, so she reads as a silhouette.
    const keeper = k.figureCard({ height: 1.8, light: 'left', dark: .25 }); scene.add(keeper);
    const drinker = k.figureCard({ height: 2.05, pose: 'drink', light: 'right', dark: .2 }); scene.add(drinker);
    const spirals = [];
    for (let j = 0; j < 2; j++) {
      const pts = []; for (let i = 0; i <= 120; i++) { const a = i / 120 * Math.PI * 7 + j * Math.PI, y = i / 120 * 3.6; pts.push(new THREE.Vector3(Math.cos(a) * (.75 + .25 * Math.sin(i * .2)), y, Math.sin(a) * (.75 + .25 * Math.sin(i * .2)))); }
      const geo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 360, .05 - j * .015, 6);
      const m = new THREE.Mesh(geo, k.flat(1, { accent: 1 })); scene.add(m); spirals.push(m);
    }
    const lensC = new THREE.Vector3(0, 2.15, 0), at = new THREE.Vector3();
    let camRef = null;
    const st = { lit: 0 };

    function place(t, s) {
      const sh = s.shot;
      // how lit the lens is
      st.lit = sh === 'cold' ? 0 : sh === 'reach' ? s.touch : 1;
      k.setTone(lensM, k.lerp(.88, 1, st.lit), st.lit);
      glow.intensity = st.lit * 16;
      k.setTone(oil.part('vintage_oil_lamp_flame'), 1, st.lit);
      L.key.intensity = Math.PI * k.lerp(.55, .25, st.lit);
      beams.visible = sh === 'flare' || sh === 'drink';
      beams.rotation.y = t * .45;
      // crank angle follows the touch; the hand rides the handle
      const ang = -s.touch * Math.PI * 3 + (sh === 'reach' ? 0 : t * .2);
      wheel.rotation.z = ang;
      hand.visible = sh === 'reach';
      if (hand.visible) {
        const reach = k.ease.o3(k.seg(t, .3, 2.6));
        hp.set(.36, 0, .13).applyAxisAngle(Z, ang).add(C);
        hand.position.set(hp.x + .42 + (1 - reach) * 1.6, hp.y - .03 + (1 - reach) * .4, hp.z + .06);
        hand.setCurl(k.lerp(.1, .85, k.seg(t, 1.8, 2.8)));
        hand.rotation.set(0, -.1, -.15 + Math.sin(ang) * .25);
      }
      // bottles: the chosen one rises, the others step back
      for (const b of bottles) {
        const chosen = s.choice && b.userData.id === s.choice;
        const lift = sh === 'choice' && s.choice ? k.ease.o3(k.seg(s.choiceT, 0, 1.2)) : 0;
        b.position.y = 1.04 + (chosen ? lift * .25 : 0);
        b.rotation.y = chosen ? lift * Math.PI * 2 : 0;
        b.visible = sh !== 'drink' && sh !== 'flare';
      }
      // keeper
      keeper.visible = sh === 'cold'; drinker.visible = sh === 'drink';
      if (sh === 'cold') { keeper.position.set(-1.9, 0, 2.1); keeper.rotation.y = 1.0; keeper.sway(t, .3); }
      if (sh === 'drink') {
        const up = k.ease.io2(k.seg(t, 1.5, 6)) * .7 - k.ease.io2(k.seg(t, 7.5, 9.5)) * .7;
        drinker.position.set(0, up, 2.0); drinker.rotation.y = .12; drinker.sway(t, .6 + up);
      }
      for (let j = 0; j < 2; j++) {
        const m = spirals[j]; m.visible = sh === 'drink';
        if (m.visible) {
          m.position.set(0, drinker.position.y - .2, 2.0); m.rotation.y = t * (j ? -.9 : .7);
          const n = m.geometry.index.count, a = k.seg(t, 1 + j * .4, 6.5), b = k.seg(t, 6.5, 9.5);
          m.geometry.setDrawRange(Math.floor(n * b / 6) * 6, Math.floor(n * (a - b) / 6) * 6);
        }
      }
    }

    return {
      scene,
      hits: bottles.map(b => ({ id: b.userData.id, obj: b, offset: new THREE.Vector3(0, .5, 0) })),
      update(t, s) { place(t, s); },
      camera(t, cam, s) {
        camRef = cam;
        // cameras stay inside the room (radius 4.7); portrait phones widen the lens instead of backing away
        const sh = s.shot, fit = f => k.fitFov(f, s.aspect, s.portrait ? .95 : 16 / 9);
        if (sh === 'cold') {
          const u = k.ease.io2(k.seg(t, 0, 8));
          cam.position.set(1.7 - u * .3, 1.9, 4.2 - u * .3); cam.lookAt(-.6, 1.95, 0);
          cam.fov = fit(64);
        } else if (sh === 'reach') {
          cam.position.set(C.x + 1.05 + Math.sin(t * .3) * .05, C.y + .45, C.z + 1.6 * (s.portrait ? 1.2 : 1)); cam.lookAt(C.x + .4, C.y, C.z);
          cam.fov = fit(44);
        } else if (sh === 'flare') {
          const u = k.ease.o3(k.seg(t, 0, 7));
          cam.position.set(1.8 + u * .5, .45, 3.2 + u * .6); cam.lookAt(0, 2.4, 0);
          cam.fov = fit(58);
        } else if (sh === 'sill') {
          const u = k.ease.io2(k.seg(t, 0, 8));
          cam.position.set(T.x + .9 - u * 1.4, 1.35, T.z + 1.25); cam.lookAt(T.x + .2 - u * .4, 1.25, T.z - .2);
          cam.fov = fit(40);
        } else if (sh === 'choice') {
          cam.position.set(T.x, 1.42 + (s.portrait ? .25 : 0), T.z + (s.portrait ? 2.1 : 1.75)); cam.lookAt(T.x, 1.28 - (s.portrait ? .25 : 0), T.z);
          cam.fov = fit(40);
        } else {
          const u = k.ease.io2(k.seg(t, 0, 10));
          cam.position.set(.5 + u * .4, .5, 4.1 + u * .3); cam.lookAt(0, 2.0 + u * .3, 0);
          cam.fov = fit(62);
        }
        sky.follow(cam);
      },
      look(t, s) {
        const sh = s.shot;
        const p = s.project(lensC);
        const amount = sh === 'reach' ? s.touch * .55 : sh === 'flare' ? .85 : sh === 'drink' ? .55 + .3 * k.seg(t, 2, 5) : sh === 'sill' ? .45 : sh === 'choice' ? .3 : 0;
        const rayDepth = sh === 'drink' && camRef ? at.set(0, drinker.position.y + 1, 2.0).distanceTo(camRef.position) + .7 : 0;
        return { fog: [6, 30, .4], tone: sh === 'cold' ? -.06 : 0, rays: [p[0], p[1], amount, 22], rayDepth, edge: sh === 'reach' ? 1.6 : 1.4 };
      },
    };
  },
};
