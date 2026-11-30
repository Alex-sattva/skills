// The open sea and the lighthouse. Shots: title (high, misty), wide (storm), dawn (the storm breaks), end (calm).
// 2.5D: the clouds, the mist bands and the foreground rocks are drawn cards at stepped depths. The camera drifts
// sideways, so near layers slide faster than far ones.
import * as THREE from 'three';
import { lighthouse, beam } from './common.js';

export default {
  id: 'sea',
  build(k) {
    const scene = new THREE.Scene(), rand = k.rng(11);
    const L = k.lights(scene, { dir: [-30, 40, 20], key: .9, amb: .16, shadow: 30, shadowFar: 160 });
    L.key.target.position.set(-6, 0, -60);
    const sky = k.sky(scene, { top: .2, horizon: .62 });
    const water = k.sea({ tone: .6 }); water.receiveShadow = true; scene.add(water);
    const house = lighthouse(k); house.position.set(-6, 1.2, -60); house.rotation.y = .4; scene.add(house);
    const rays = beam(k, 220, 10); rays.position.copy(house.lampPos).add(house.position); scene.add(rays);

    // cloud cards in four depth layers (each about twice as far as the last), left and right of the tower
    const clouds = [];
    const depths = [-45, -95, -170, -300];
    for (let i = 0; i < 12; i++) {
      const layer = i % 4, side = i % 2 ? 1 : -1, z = depths[layer] - rand() * 20;
      const w = (16 + rand() * 14) * (1 + layer * .6);
      const c = k.card(k.drawCloud(40 + i, { puffs: 6 + Math.floor(rand() * 3) }), { w, h: w * .42, anchor: 'center', outline: 0 });
      c.position.set(-6 + side * (8 + rand() * 30) * (1 + layer * .7), 26 + layer * 9 + rand() * 8, z);
      c.userData.base = c.position.clone(); c.userData.side = side;
      scene.add(c); clouds.push(c);
    }
    // mist bands lying on the water between the camera and the tower (title shot)
    const mists = [];
    for (let i = 0; i < 5; i++) {
      const w = 70 + i * 30, m = k.card(k.drawMist(60 + i), { w, h: w * .11, res: 1400 / w });
      m.position.set(-6 + (rand() - .5) * 30, -1.2, 18 - i * 17); scene.add(m); mists.push(m);
    }
    // the nearest layer: a dark shelf of rocks and grass in the storm shot's lower left
    const near = k.card(k.drawRocks(5, { grass: true }), { w: 12, h: 7, outline: 4 });
    near.position.set(5, -2.6, 6); near.rotation.y = .5; scene.add(near);

    const sun = new THREE.Mesh(new THREE.CircleGeometry(40, 48), k.flat(1)); sun.position.set(60, 30, -700); scene.add(sun);
    for (let i = 0; i < 7; i++) { const r = k.rock(rand, 1 + rand() * 2, .45); r.position.set(-30 + rand() * 60, -.5, -25 - rand() * 50); k.shadows(r); scene.add(r); }

    let dawn = 0;
    return {
      scene,
      update(t, s) {
        const sh = s.shot;
        dawn = sh === 'dawn' ? k.ease.io2(k.seg(t, 1, 7.5)) : sh === 'end' ? 1 : 0;
        water.update(t + s.offset, k.lerp(1.4, .35, dawn), k.lerp(1.3, .3, dawn));
        sky.set(k.lerp(.16, .94, dawn), k.lerp(.6, 1, dawn), dawn, dawn * .55);
        for (const c of clouds) {
          const b = c.userData.base;
          c.position.set(b.x + c.userData.side * dawn * 140 + t * .4, b.y + dawn * 45, b.z);
        }
        for (const m of mists) m.visible = sh === 'title';
        near.visible = sh === 'wide'; near.sway(t, .5);
        house.setLit(dawn > 0 ? 1 : 0);
        rays.visible = dawn > .05;
        rays.rotation.y = .9 + t * .35; rays.scale.setScalar(k.lerp(.2, 1, k.ease.o3(k.seg(dawn, 0, .5))));
        sun.visible = dawn > .3; sun.position.y = k.lerp(-20, 40, dawn);
        L.key.intensity = Math.PI * k.lerp(.7, 1, dawn);
      },
      camera(t, cam, s) {
        const sh = s.shot, wide = s.portrait ? 1.35 : 1;
        const d = k.drift(t, sh === 'title' ? 2.2 : 1.2);
        if (sh === 'title') {
          cam.position.set(18 * wide + d[0], 22 - t * .5 + d[1], 30 * wide); cam.lookAt(-6 + d[0] * .3, 6, -60);
        } else if (sh === 'wide') {
          const u = k.ease.io2(k.seg(t, 0, 8));
          cam.position.set(14 - u * 4 + d[0], 3.2 + Math.sin(t * .8) * .25, (24 - u * 16) * wide); cam.lookAt(-6, 9, -60);
        } else if (sh === 'dawn') {
          const u = k.ease.io2(k.seg(t, 0, 10));
          cam.position.set(16 + u * 10 + d[0], 4 + u * 6, 20 * wide); cam.lookAt(-6 + u * 20, 10 + u * 12, -60);
        } else {
          cam.position.set(30 * wide + d[0], 16 + t * .3, 34 * wide); cam.lookAt(-6, 10, -60);
        }
        cam.fov = k.fitFov(sh === 'title' ? 40 : 46, s.aspect, 16 / 9);
        sky.follow(cam);
      },
      look(t, s) {
        const sh = s.shot;
        return {
          fog: sh === 'title' ? [25, 140, .85] : [40, 280, .75],
          tone: sh === 'title' ? .05 : sh === 'wide' ? -.04 : 0,
        };
      },
    };
  },
};
