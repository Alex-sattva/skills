// Scene 1, a worked example of the scene contract. Replace it with your film's first scene.
// The picture is a pure function of t: every move is a window on t (k.seg) shaped by an ease.
// It ends by setting s.handoff on its hero, so scene 2 (enterWith: 'handoff') opens out of the spark.
{
defineScene({
  "id": 1, "name": "The spark", "label": "Example", "clock": [0, 0.004], "clockAt": 2, "duration": 11,
  "title": "Everything starts as one warm *spark.*",
  "small": "Replace this scene. It shows the scene contract, the kit and a handoff exit.",
  scale: 6,                                   // about the camera's distance to its subject: sizes the cut moves
  post: { bloom: .7, vignette: .75 },
  build(k) {
    const { THREE } = k;
    const T_GATHER = 1.2, T_LIT = 4.5, T_SEND = 7.5;          // name the key moments
    const scene = new THREE.Scene();
    scene.add(k.sky({ top: 0x0a1226, bottom: 0x030408, horizon: 0x16203a, glow: 0x2a2030, glowDir: [0, .1, -1] }));
    scene.add(k.dust({ n: k.Q.n(600), radius: 14, alpha: .2 }).object);

    // the hero: a cloud of cool points that gathers into one warm spark
    const n = k.Q.n(1800), p = k.points(n, { size: .06, twinkle: .3 }), r = k.rng(7);
    const from = new Float32Array(n * 3), cool = k.rgb(k.PAL.cool, 1.6), warm = k.rgb(k.PAL.warm, 3);
    for (let i = 0; i < n; i++) {
      const a = r() * 6.283, b = Math.acos(r() * 2 - 1), rr = 1.5 + r() * 4;
      from.set([Math.sin(b) * Math.cos(a) * rr, Math.cos(b) * rr * .7, Math.sin(b) * Math.sin(a) * rr], i * 3);
      p.size[i] = .03 + r() * .07;
    }
    scene.add(p.object);
    const spark = new THREE.Vector3(0, 0, 0);

    // a thread the spark leaves along at the end
    const path = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0, 0), new THREE.Vector3(2, 1.2, -3), new THREE.Vector3(5, 3, -9)]);
    const thread = k.thread(path, { radius: .015, intensity: 1.4, headGain: 6 }); scene.add(thread.mesh);

    return {
      scene,
      update(t, s) {
        const g = k.ease.io3(k.seg(t, T_GATHER, T_LIT));             // 0 → 1: the cloud gathers
        const lit = k.ease.out3(k.seg(t, T_LIT - .4, T_LIT + .6));     // the spark turns warm
        for (let i = 0; i < n; i++) {
          const f = g * (.85 + .15 * Math.sin(i));
          p.pos[i * 3] = from[i * 3] * (1 - f); p.pos[i * 3 + 1] = from[i * 3 + 1] * (1 - f); p.pos[i * 3 + 2] = from[i * 3 + 2] * (1 - f);
          const c = i < n * .08 ? warm : cool, w = i < n * .08 ? lit : 1 - lit * .6;
          p.color[i * 4] = c[0]; p.color[i * 4 + 1] = c[1]; p.color[i * 4 + 2] = c[2]; p.color[i * 4 + 3] = .25 + .75 * w;
        }
        p.commit();
        thread.uniforms.uDraw.value = k.seg(t, T_SEND - 1, T_SEND + 1);
        thread.uniforms.uHead.value = k.seg(t, T_SEND, T_SEND + 2.5);
        if (s.crossed(T_LIT)) k.audio.fx('chime', { i: 2 });       // one-shots fire on s.crossed, never while seeking
      },
      camera(t, cam, s) {
        const u = k.ease.io2(k.seg(t, 0, 11));
        cam.position.set(Math.sin(u * .6) * 2, .6 - u * .3, 7.5 - u * 2.2);
        cam.lookAt(0, s.portrait ? -.4 : .2, 0);                    // compose for portrait, don't just crop
        cam.fov = k.fitFov(42, s.aspect, 1.2);
        if (s.exit > 0) s.handoff = k.ui.handoff(spark, cam);       // scene 2 opens out of the spark
      },
    };
  },
});
}
