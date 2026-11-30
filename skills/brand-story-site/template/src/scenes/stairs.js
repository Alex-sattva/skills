// Inside the tower, looking straight up an open-well spiral stair toward the light at the top.
// The keeper climbs, small and high, with a lantern (the accent).
import * as THREE from 'three';

export default {
  id: 'stairs',
  build(k) {
    const scene = new THREE.Scene();
    const L = k.lights(scene, { dir: [9, 30, 5], key: 1, amb: .42, shadow: 6, shadowFar: 90 });
    L.key.target.position.set(0, 0, 0);
    const R = 3.4, well = 1.15, steps = 84, rise = .3, turn = .28, y0 = 2.4;
    const H = y0 + steps * rise + 4;
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 56, 1, true), k.mat(.8, { side: THREE.BackSide }));
    wall.position.y = H / 2; wall.receiveShadow = true; scene.add(wall);
    // the light at the top: a paper-white disc
    const sky = new THREE.Mesh(new THREE.CircleGeometry(R, 48), k.flat(1)); sky.rotation.x = Math.PI / 2; sky.position.y = H; scene.add(sky);
    // steps cantilevered from the wall, leaving an open well in the middle
    const len = R - well;
    const stepGeo = new THREE.BoxGeometry(len, .16, 1.0); stepGeo.translate(well + len / 2, 0, 0);
    const stepMesh = new THREE.InstancedMesh(stepGeo, k.mat(.92), steps);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < steps; i++) { e.set(0, i * turn, 0); q.setFromEuler(e); v.set(0, y0 + i * rise, 0); m4.compose(v, q, one); stepMesh.setMatrixAt(i, m4); }
    stepMesh.castShadow = true; stepMesh.receiveShadow = true; scene.add(stepMesh);
    // the handrail along the inner edge, with balusters every third step
    const pts = []; for (let i = 0; i <= steps; i++) { const a = i * turn; pts.push(new THREE.Vector3(Math.cos(a) * (well + .08), y0 + i * rise + .95, -Math.sin(a) * (well + .08))); }
    const railM = k.mat(.25);
    const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), steps * 4, .05, 6), railM); rail.castShadow = true; scene.add(rail);
    const bal = new THREE.InstancedMesh(new THREE.CylinderGeometry(.02, .02, .95, 5), railM, Math.ceil(steps / 3));
    for (let i = 0, j = 0; i < steps; i += 3, j++) { const a = i * turn; v.set(Math.cos(a) * (well + .08), y0 + i * rise + .47, -Math.sin(a) * (well + .08)); m4.compose(v, q.identity(), one); bal.setMatrixAt(j, m4); }
    bal.castShadow = true; scene.add(bal);
    // window slits
    for (let i = 0; i < 10; i++) {
      const a = i * 2.1, y = 3 + i * 2.4;
      const w = new THREE.Mesh(new THREE.BoxGeometry(.45, 1.2, .3), k.flat(.06)); w.position.set(Math.cos(a) * (R - .05), y, Math.sin(a) * (R - .05)); w.lookAt(0, y, 0); scene.add(w);
    }
    const keeper = k.figure({ tone: .3 }); keeper.scale.setScalar(.95); k.shadows(keeper); scene.add(keeper);
    const lantern = new THREE.Mesh(new THREE.SphereGeometry(.2, 16, 12), k.flat(1, { accent: 1 })); scene.add(lantern);
    return {
      scene,
      update(t, s) {
        const i = 16 + t * .9, a = i * turn, rr = well + len * .45;
        keeper.position.set(Math.cos(a) * rr, y0 + i * rise + .08, -Math.sin(a) * rr);
        keeper.rotation.y = a;
        keeper.update(t, .4);
        lantern.position.set(Math.cos(a + .12) * (rr - .45), y0 + i * rise + .85, -Math.sin(a + .12) * (rr - .45));
      },
      camera(t, cam, s) {
        const a = t * .06;
        cam.position.set(0, .2, 0);
        cam.up.set(Math.cos(a), 0, Math.sin(a));
        cam.lookAt(0, 40, 0);
        cam.fov = s.portrait ? 96 : 84;
      },
      look() { return { fog: [8, 30, .7], tone: 0, edge: 1.5 }; },
    };
  },
};
