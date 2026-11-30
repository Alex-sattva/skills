// The keeper on the shore, seen from behind, looking at the dark tower across the water.
// 2.5D: she is a drawn card, standing in front of a comic frame placed in the world, so her hood breaks out
// over the panel's top edge. The tower, the sea and the rocks are 3D; the clouds are drawn cards.
import * as THREE from 'three';
import { lighthouse } from './common.js';

export default {
  id: 'shore',
  build(k) {
    const scene = new THREE.Scene(), rand = k.rng(5);
    const L = k.lights(scene, { dir: [12, 14, 6], key: .85, amb: .14, shadow: 14, shadowFar: 80 });
    L.key.target.position.set(0, 0, -8);
    const sky = k.sky(scene, { top: .18, horizon: .58 });
    const water = k.sea({ tone: .58, size: 300, segments: 110 }); water.position.y = -1.2; scene.add(water);
    const house = lighthouse(k, { seed: 3 }); house.position.set(5, -.4, -42); house.scale.setScalar(1.15); scene.add(house);
    // the rocks beyond her, inside the panel
    const ground = new THREE.Group();
    for (let i = 0; i < 16; i++) {
      const r = k.rock(rand, .8 + rand() * 1.1, .5 + rand() * .2);
      r.rotation.x = r.rotation.z = 0; r.scale.y *= .55;
      r.position.set((rand() - .5) * 10, -.6 - rand() * .35, -2.5 - rand() * 7); ground.add(r);
    }
    k.shadows(ground); scene.add(ground);
    const clouds = [];
    for (let i = 0; i < 7; i++) {
      const w = 14 + rand() * 16, c = k.card(k.drawCloud(80 + i), { w, h: w * .42, anchor: 'center', outline: 0 });
      c.position.set((rand() - .5) * 110, 16 + rand() * 14, -60 - i * 18); c.userData.x = c.position.x; scene.add(c); clouds.push(c);
    }
    // the keeper: a drawn figure, light from the right (the tower side), swaying a little in the wind
    const keeper = k.figureCard({ height: 1.85, light: 'right', dark: .36 }); keeper.position.set(-.62, -.2, 0); scene.add(keeper);
    const panel = k.frame({ seed: 4 }); scene.add(panel);
    return {
      scene,
      update(t, s) {
        water.update(t + 40, 1.2, 1.2);
        keeper.sway(t, 1.2);
        for (let i = 0; i < clouds.length; i++) clouds[i].position.x = clouds[i].userData.x + t * .6;
      },
      camera(t, cam, s) {
        const u = k.ease.io2(k.seg(t, 0, 8)), d = k.drift(t, .25);
        // close behind her, low, so the hood rises above the panel's top edge
        cam.position.set((s.portrait ? -.6 : .1) + d[0] - u * .15, .78 + d[1], (s.portrait ? 2.9 : 2.75) - u * .12);
        cam.lookAt(s.portrait ? .4 : 2.2, 2.4, -40);
        cam.fov = k.fitFov(40, s.aspect, s.portrait ? .7 : 16 / 9);
        sky.follow(cam);
        // the frame sits just behind her; her hood is nearer the camera, so it overlaps the border
        panel.place(cam, 3.6, s.portrait ? [.05, .3, .95, .84] : [.05, .17, .95, .88]);
      },
      look() { return { fog: [18, 120, .75], tone: -.03 }; },
    };
  },
};
