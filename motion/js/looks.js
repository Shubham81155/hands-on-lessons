/* The realistic look of each slide in this lesson: the place it stands in. See ../real/rooms.js and ../real/stage.js.
   The car crash sets its own at the end of crash.js. */
Deck.room('rest', 'classroom', { floor: -5.95, focus: [6, 15] });
Deck.room('all', 'classroom', { floor: -5.05, focus: [6, 15] });
Deck.room('cradle', 'study', { floor: -4.08, scale: .8, focus: [3, 7],
  dress(g) { g.traverse(o => { if (o.isMesh && o.material.map && o.material.metalness === 0) { o.material.roughness = .62; o.material.color.setScalar(1.1); } }); } });
Deck.room('cloth', 'dining', { floor: -3.2, scale: .8, focus: [4, 11] });
Deck.room('coast', 'rink', { floor: -1.94, focus: [6, 20] });
Deck.room('bend', 'circuit', { floor: -5.4, focus: [9, 26], level: .9, sun: { at: [-9, 14, 9], color: 0xfff2dc, k: 3.4 } });
Deck.room('sled', 'desert', { floor: -1.5, focus: [5, 18], level: .8, sun: { at: [-9, 12, 9], color: 0xffeed2, k: 3.4, reach: 14 } });
Deck.room('lift', 'hall', { floor: -3.4, focus: [2.5, 8], level: 1.3 });
Deck.room('rocket', 'pad', { dress(g) { for (const o of g.children) if (o.isPoints) o.visible = false; },   // the sky has its own stars
  floor: -5.06, focus: [4, 18], level: 1, exposure: 1.3, sun: { at: [-8, 12, 8], color: 0xcfdcff, k: 2 } });
const inSpace = { level: .5, exposure: 1.15, tint: .2, focus: [60, 61], sun: { at: [-9, 9, 11], color: 0xfff8ee, k: 4.6 }, clean: true };
Deck.room('space', 'space', { ...inSpace, dress(g) {                     // Earth counts as the place, so it goes quiet behind the text
  const limb = g.getObjectByName('limb').material, air = g.getObjectByName('air').material;
  limb.fragmentShader = limb.fragmentShader.replace('vec4(c, a)', 'vec4(c, a * .9)'); air.fragmentShader = air.fragmentShader.replace(/, 1\.\); \}$/, ', 1.); gl_FragColor = vec4(gl_FragColor.rgb, 1.); }');
  air.blending = THREE.CustomBlending; air.blendSrc = air.blendDst = THREE.OneFactor; air.blendSrcAlpha = THREE.ZeroFactor; air.blendDstAlpha = THREE.OneFactor;
} });
Deck.room('orbit', 'space', inSpace);
Deck.room('mission', 'space', inSpace);
