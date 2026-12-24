/* Slide 5: land the booster. Real 1-D physics in SI units: gravity, thrust and burnt fuel.
   The height is drawn at K scene units a metre (the mast beside the pad is the scale); the rocket is drawn larger. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck;
  const { bake, tex, grime, checker, STENCIL, Puffs, Plume, pool, arrow, tube, slab, ease } = Deck.jet;
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a);

  const G = 9.81, DRY = 1000, FUEL = 62, VE = 2500, THRUST = 2 * (DRY + FUEL) * G, H0 = 60, SAFE = 5;
  const PAD = -4.5, K = .079, RS = 1.18, BELL = .3 * RS;                            // pad surface, units per metre, nozzle exit above the feet
  let state, h, v, fuel, thr = 0, hold = false, deploy = 0, age = 0, said = '', lit = 0, minus = '−';
  let rocket, legs = [], bellMat, plume, fire, puffs, glow, up, down, bits = [], ash, flash, cursor, lamps, g0;

  const say = s => { if (s !== said) $('l-say').textContent = said = s; };
  function reset() {
    state = 'wait'; h = H0; v = 0; fuel = FUEL; thr = 0; hold = false; deploy = 0; age = 0; lit = 0;
    if (rocket) { rocket.visible = true; ash.material.opacity = 0; flash.material.opacity = 0; bits.forEach(b => b.visible = false); puffs.clear(); }
    say('Engine off, waiting for you. Your first press starts the flight.');
  }
  function press(on) {
    if (on && state === 'wait') state = 'fly';
    hold = on && state === 'fly'; if (hold) Deck.wake(1);
  }

  function land() {
    const hit = -v; h = 0; v = 0; hold = false; age = 0;
    if (hit < SAFE) {
      state = 'down'; say(`Touchdown at ${hit.toFixed(1)} m/s. Now the pad pushes up exactly as hard as gravity pulls down.`);
      Deck.award('rocket', hit < 2 ? hit < 1.5 && fuel / FUEL >= .5 ? 3 : 2 : 1); Deck.score('rocket', hit); Deck.sound('thud', .25 + hit / 7);
      for (let i = 0; i < 14; i++) dust(1.4);
    } else {
      state = 'crash'; thr = 0; say(`Hit the pad at ${hit.toFixed(1)} m/s. It had to be under ${SAFE}. Try a new flight.`); boom(clamp(hit / 25, .35, 1));
    }
  }
  function step1(dt) {
    const on = hold && fuel > 0; thr = clamp(thr + (on ? dt : -dt) / .08);
    if (fuel <= 0) thr = 0;
    const F = THRUST * thr; fuel = Math.max(0, fuel - F / VE * dt);
    v += (F / (DRY + fuel) - G) * dt; h += v * dt;
    if (thr > .5 && v < -3) { lit += dt; if (lit > .5) Deck.reveal('rocket'); }          // half a second of thrust and still coming down
    if (h <= 0) land();
  }
  function talk() {
    if (state !== 'fly') return;
    if (fuel <= 0) say('Tank empty. Nothing left to throw down, so nothing pushes up.');
    else if (thr > .5) say(v < -.3 ? 'Thrust beats gravity: slowing down.' : v > .3 ? 'Thrust beats gravity: climbing faster and faster.' : 'Thrust beats gravity: turning around.');
    else say(v > .3 ? 'Still rising, but gravity is the only force: slowing down.' : 'Falling. Gravity is the only force.');
  }

  // --- The booster: feet at y = 0 with the legs out --------------------------------------------
  const R = .52;
  function skin() {
    return tex(1024, 640, (c, w, H) => {
      c.fillStyle = '#cfd3d5'; c.fillRect(0, 0, w, H); grime(c, w, H, 120, .05);
      c.strokeStyle = 'rgba(30,34,40,.34)'; c.lineWidth = 2;                             // panel seams and rivets
      for (const y of [118, 236, 354, 472, 590]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); for (let x = 0; x < w; x += 13) { c.fillStyle = 'rgba(30,34,40,.4)'; c.fillRect(x, y - 7, 2.5, 2.5); c.fillRect(x, y + 5, 2.5, 2.5); } }
      for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(i * 128 + 40, i % 2 ? 118 : 236); c.lineTo(i * 128 + 40, i % 2 ? 354 : 590); c.stroke(); }
      checker(c, 0, 22, w, 78, 2, LIME);
      c.fillStyle = '#14161a'; c.fillRect(0, 108, w, 8);
      for (const x of [0, 256, 512, 768, 1024]) {                                        // the four sides, between the legs
        c.fillStyle = '#14161a'; c.fillRect(x - 48, 132, 96, 104); c.fillStyle = LIME; c.font = `800 104px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('3', x, 190);
        c.save(); c.translate(x + 5, 400); c.rotate(-Math.PI / 2); c.fillStyle = '#14161a'; c.font = `800 80px ${STENCIL}`; c.fillText('NEWTON', 0, 0, 300); c.restore();
        c.font = `600 15px ${STENCIL}`; c.textAlign = 'left'; c.fillText('LOX FILL', x + 66, 262); c.strokeStyle = '#14161a'; c.lineWidth = 3; c.strokeRect(x + 66, 272, 50, 40); c.fillStyle = '#c2351d'; c.fillText('NO STEP', x + 66, 340);
      }
      const q = c.createLinearGradient(0, H, 0, H * .55); q.addColorStop(0, 'rgba(18,15,14,.85)'); q.addColorStop(.35, 'rgba(30,25,22,.34)'); q.addColorStop(1, 'rgba(30,25,22,0)');
      c.fillStyle = q; c.fillRect(0, H * .5, w, H * .5);
      for (let i = 0; i < 70; i++) { const x = N() * w, l = 60 + N() * 230, k = c.createLinearGradient(0, H, 0, H - l); k.addColorStop(0, `rgba(12,10,10,${.12 + N() * .3})`); k.addColorStop(1, 'rgba(12,10,10,0)'); c.fillStyle = k; c.fillRect(x, H - l, 4 + N() * 22, l); }
    });
  }
  function finGeo() {
    const s = new THREE.Shape([[0, -.22], [.46, -.25], [.5, -.21], [.5, .21], [.46, .25], [0, .22]].map(p => new THREE.Vector2(...p))), d = .052;
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      const x = .085 + i * .112, y = -.165 + j * .11; s.holes.push(new THREE.Path([[x - d, y], [x, y - d], [x + d, y], [x, y + d]].map(p => new THREE.Vector2(...p))));
    }
    const g = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: false }); g.rotateX(-Math.PI / 2); return g;
  }
  const LEG = 1.42, HINGE = [.5, 1.12];
  function build(g) {
    const r = new THREE.Group(); r.scale.setScalar(RS); g.add(r);
    const white = paint(0xcdd1d4, .34), steel = metal(0xd0d5db, .26), dark = metal(0x5a5f67, .42), black = paint(0x1b1e23, .42), gold = metal(0xe2a93f, .32), lime = paint(0xc8f020, .35), copper = metal(0xb87350, .34);
    // Bell with stiffening hoops, chamber, plumbing and gimbal actuators
    bellMat = metal(0x8d8580, .34); bellMat.side = THREE.DoubleSide;
    part(r, new THREE.LatheGeometry([[.085, .82], [.1, .76], [.15, .66], [.2, .54], [.243, .42], [.27, .3], [.285, .3], [.262, .42], [.22, .54], [.17, .66], [.12, .76], [.12, .84], [.15, .88], [.15, 1.02]].map(p => new THREE.Vector2(...p)), 56), bellMat);
    for (const [y, q] of [[.36, .275], [.45, .253], [.55, .22], [.65, .177]]) { const t = part(r, new THREE.TorusGeometry(q, .011, 8, 56), steel, 0, y); t.rotation.x = Math.PI / 2; }
    const man = part(r, new THREE.TorusGeometry(.165, .034, 12, 40), copper, 0, .79); man.rotation.x = Math.PI / 2;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .3, c = Math.cos(a), s = Math.sin(a); tube(r, [c * .165, .79, s * .165], [c * .32, 1, s * .32], .024, i % 2 ? copper : steel, 10); }
    for (const a of [.9, 2.5, 4.7]) tube(r, [Math.cos(a) * .2, .6, Math.sin(a) * .2], [Math.cos(a) * .42, .98, Math.sin(a) * .42], .02, dark, 8);
    // Heat shield, leg ring, open truss with gold helium bottles
    part(r, ring(.13, .54, .07, 72), black, 0, .97); part(r, ring(.42, .56, .22, 72), dark, 0, 1.1); part(r, ring(.42, .57, .035, 72), lime, 0, 1.225);
    part(r, rod(.2, .4, 32), steel, 0, 1.38);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 4, q = .47;
      tube(r, [Math.cos(a) * q, 1.22, Math.sin(a) * q], [Math.cos(b) * q, 1.56, Math.sin(b) * q], .02, white, 8);
      tube(r, [Math.cos(b) * q, 1.22, Math.sin(b) * q], [Math.cos(a) * q, 1.56, Math.sin(a) * q], .02, white, 8);
    }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; part(r, new THREE.SphereGeometry(.15, 28, 18), gold, Math.cos(a) * .3, 1.39, Math.sin(a) * .3); }
    // Tank
    part(r, ring(.4, .545, .07, 72), steel, 0, 1.57);
    const tank = part(r, new THREE.CylinderGeometry(R, R, 1.78, 72, 1, true), new THREE.MeshStandardMaterial({ map: skin(), metalness: .15, roughness: .4, envMap: Deck.env, envMapIntensity: .5 }), 0, 2.48); tank.rotation.y = Math.PI;
    for (const a of [.3, 3.5]) { const c = Math.cos(a), s = Math.sin(a), w = part(r, slab([[-.055, -.86], [.055, -.86], [.055, .86], [-.055, .86]], .05, .012), white, c * (R - .01), 2.48, s * (R - .01)); w.rotation.y = Math.PI / 2 - a; for (let i = 0; i < 6; i++) part(r, new THREE.BoxGeometry(.03, .03, .15), dark, c * (R + .035), 1.75 + i * .29, s * (R + .035)).rotation.y = -a; }
    // Interstage, grid fins, thruster pods, nose
    part(r, ring(.42, .54, .05, 72), steel, 0, 3.38); part(r, new THREE.CylinderGeometry(.515, .515, .3, 72), black, 0, 3.54);
    const fg = finGeo(), fm = metal(0x8a8f97, .4);
    for (let i = 0; i < 4; i++) {
      const p = new THREE.Group(); p.rotation.y = i * Math.PI / 2 + .3; r.add(p);
      const hub = part(p, rod(.06, .2, 18), steel, .55, 3.55, 0); hub.rotation.z = Math.PI / 2;
      const f = part(p, fg, fm, .6, 3.52, 0); f.rotation.z = .16;
      const q = new THREE.Group(); q.rotation.y = i * Math.PI / 2 + .3 + Math.PI / 4; r.add(q);
      part(q, new THREE.BoxGeometry(.09, .15, .18), white, .54, 3.54, 0); for (const k of [-.05, .05]) part(q, new THREE.CylinderGeometry(.014, .03, .05, 10), dark, .6, 3.54, k).rotation.z = Math.PI / 2;
    }
    part(r, ring(.4, .535, .045, 72), lime, 0, 3.71);
    const nose = []; for (let i = 0; i <= 18; i++) { const a = i / 18 * Math.PI / 2; nose.push(new THREE.Vector2(Math.max(.001, .51 * Math.cos(a) ** .8), 3.73 + .4 * Math.sin(a))); }
    part(r, new THREE.LatheGeometry(nose, 64), white);
    part(r, ring(.05, .13, .06, 32), dark, 0, 4.13); part(r, rod(.012, .22, 8), steel, .06, 4.22); part(r, new THREE.SphereGeometry(.024, 10, 8), lime, .06, 4.34);

    // Folding legs with telescopic struts
    const beam = slab([[0, -.03], [.18, -.05], [LEG - .1, -.028], [LEG, -.02], [LEG, .02], [LEG - .1, .028], [.18, .05], [0, .03]], .2, .008), sleeve = rod(.042, 1, 16), piston = rod(.024, 1, 12); beam.translate(0, 0, -.1);
    { const p = beam.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) * (1.25 - .75 * p.getX(i) / LEG)); beam.computeVertexNormals(); }
    bake(r);
    legs = [0, 1, 2, 3].map(i => {
      const p = new THREE.Group(), leg = new THREE.Group(), foot = new THREE.Group(); p.rotation.y = i * Math.PI / 2 + Math.PI / 4; r.add(p); p.add(leg); leg.position.set(...HINGE, 0);
      part(leg, beam, white); part(leg, slab([[.95, -.052], [1.12, -.048], [1.12, .048], [.95, .052]], .15, .004), lime, 0, 0, -.075);
      const pin = part(leg, rod(.05, .34, 18), steel); pin.rotation.x = Math.PI / 2; for (const z of [-.15, .15]) part(p, new THREE.BoxGeometry(.13, .15, .05), dark, .52, HINGE[1], z);
      foot.position.x = LEG; leg.add(foot); part(foot, new THREE.CylinderGeometry(.12, .2, .06, 28), dark, 0, -.045); part(foot, new THREE.SphereGeometry(.06, 16, 10), steel, 0, 0);
      return { p, leg, foot, sleeve: part(p, sleeve, steel), piston: part(p, piston, dark) };
    });
    return r;
  }
  function pose() {
    const th = lerp(1.545, -.875, ease(0, 1, deploy)), a = V3(.55, 1.98, 0), b = V3(HINGE[0] + Math.cos(th) * 1.02, HINGE[1] + Math.sin(th) * 1.02, 0);
    const d = b.clone().sub(a), l = Math.max(.05, d.length()), q = new THREE.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize());
    for (const g of legs) {
      g.leg.rotation.z = th; g.foot.rotation.z = lerp(-1.545, .875, ease(.5, 1, deploy));
      const s = Math.min(l, .62); g.sleeve.scale.y = s; g.sleeve.position.copy(a).addScaledVector(d, s / 2); g.piston.scale.y = l; g.piston.position.copy(a).addScaledVector(d, l / 2);
      g.sleeve.quaternion.copy(q); g.piston.quaternion.copy(q);
    }
  }

  // --- Pad, mast and sky -----------------------------------------------------------------------
  const PR = 3.75;
  function site(g) {
    const top = tex(1024, 1024, (c, w) => {
      const m = w / 2, circ = (r, col, lw) => { c.beginPath(); c.arc(m, m, r * m, 0, 7); if (lw) { c.strokeStyle = col; c.lineWidth = lw; c.stroke(); } else { c.fillStyle = col; c.fill(); } };
      c.fillStyle = '#7d8186'; c.fillRect(0, 0, w, w); grime(c, w, w, 320, .15);
      c.strokeStyle = 'rgba(20,20,24,.5)'; c.lineWidth = 3; for (let i = 1; i < 6; i++) { const q = i * w / 6; c.beginPath(); c.moveTo(q, 0); c.lineTo(q, w); c.moveTo(0, q); c.lineTo(w, q); c.stroke(); }
      circ(.7, '#f0f1ee', 30); circ(.47, LIME, 34); circ(.2, '#f0f1ee', 20);
      c.fillStyle = '#f0f1ee'; for (let i = 0; i < 4; i++) { c.save(); c.translate(m, m); c.rotate(i * Math.PI / 2 + Math.PI / 4); c.fillRect(.27 * m, -11, .34 * m, 22); c.restore(); }
      for (let i = 0; i < 72; i++) { c.fillStyle = i % 2 ? LIME : '#16181c'; c.beginPath(); c.arc(m, m, m, i * Math.PI / 36, (i + 1) * Math.PI / 36); c.arc(m, m, m * .925, (i + 1) * Math.PI / 36, i * Math.PI / 36, true); c.fill(); }
      grime(c, w, w, 90, .22);
      const q = c.createRadialGradient(m, m, 0, m, m, m * .62); q.addColorStop(0, 'rgba(14,12,12,.78)'); q.addColorStop(.4, 'rgba(20,16,14,.36)'); q.addColorStop(1, 'rgba(20,16,14,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w);
      c.globalAlpha = .1; for (let i = 0; i < 90; i++) { const a = N() * 6.3, l = .3 + N() * .45; c.fillStyle = '#0c0a0a'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, l * m, a, a + .03 + N() * .06); c.fill(); }
    });
    const side = paint(0x5c6167, .7), steel = metal(0xb9bfc7, .34), white = paint(0xe6e8ea, .4), dark = paint(0x23262b, .5);
    part(g, new THREE.CylinderGeometry(PR, PR + .12, .5, 96), [side, new THREE.MeshStandardMaterial({ map: top, roughness: .8 }), side], 0, PAD - .252);
    part(g, ring(PR - .02, PR + .07, .1, 96), steel, 0, PAD - .06);
    lamps = new THREE.MeshBasicMaterial({ color: 0xffffff });
    for (let i = 0; i < 16; i++) { const a = (i + .5) / 16 * 6.2832, x = Math.cos(a) * (PR - .42), z = Math.sin(a) * (PR - .42); part(g, rod(.085, .05, 16), dark, x, PAD + .02, z); const b = new THREE.Mesh(new THREE.SphereGeometry(.055, 14, 8), lamps); b.position.set(x, PAD + .05, z); g.add(b); }

    // Lattice mast: its boards mark the height of the rocket's feet
    const M = new THREE.Group(); M.position.set(-3.05, PAD, -1.1); g.add(M);
    const t = 60 * K + .35, w = .15;
    part(M, new THREE.BoxGeometry(.62, .1, .62), dark, 0, .05);
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(M, [a * w, 0, b * w], [a * w, t, b * w], .026, white, 8);
    for (let i = 0; i < 18; i++) { const y = i * t / 18, e = y + t / 18, k = i % 2 ? 1 : -1; for (const b of [-w, w]) { tube(M, [k * w, y, b], [-k * w, e, b], .014, white, 6); tube(M, [b, y, k * w], [b, e, -k * w], .014, white, 6); } }
    for (let d = 0; d <= 60; d += 10) {
      const map = tex(160, 72, (c, w, h) => { c.fillStyle = d % 20 ? '#eef0ee' : LIME; c.fillRect(0, 0, w, h); c.fillStyle = '#14161a'; c.font = `800 52px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d + ' m', w / 2, h / 2 + 4); });
      const f = new THREE.MeshStandardMaterial({ map, roughness: .5, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .35 });
      if (d) part(M, new THREE.BoxGeometry(.74, .33, .04), [white, white, white, white, f, f], -.05, d * K, .2);
    }
    bake(M);
    const red = new THREE.Mesh(new THREE.SphereGeometry(.07, 16, 10), new THREE.MeshBasicMaterial({ color: 0xff4a35 })); red.position.y = t + .08; M.add(red);
    cursor = part(M, slab([[0, 0], [.2, .13], [.2, -.13]], .05, .008), lamps, .36, 0, .17); cursor.castShadow = false; cursor.material = new THREE.MeshBasicMaterial({ color: LIME });
    // Floodlights
    for (const [x, z] of [[2.95, -1.5]]) {
      tube(g, [x, PAD, z], [x, PAD + 1.7, z], .04, steel, 10); part(g, new THREE.BoxGeometry(.3, .08, .3), dark, x, PAD + .04, z);
      const H = new THREE.Group(); H.position.set(x, PAD + 1.75, z); H.rotation.set(.35, -.55, 0); g.add(H);
      for (const k of [-.21, .21]) { part(H, slab([[-.18, -.13], [.18, -.13], [.18, .13], [-.18, .13]], .12, .02), dark, k, 0, -.12); const f = new THREE.Mesh(new THREE.PlaneGeometry(.32, .22), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); f.position.set(k, 0, .025); H.add(f); }
    }
    const P = new Float32Array(150 * 3), C = new Float32Array(150 * 3); for (let i = 0; i < 150; i++) { P.set([(N() - .5) * 15, -3.4 + N() * 10, -7 - N() * 2], i * 3); const b = .25 + N() ** 3 * .75; C.set([b, b, b * 1.05], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('color', new THREE.BufferAttribute(C, 3));
    g.add(new THREE.Points(sg, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  // --- Crash -------------------------------------------------------------------------------------
  function wreck(g) {
    const map = tex(512, 512, (c, w) => { const m = w / 2; for (let i = 0; i < 160; i++) { const a = N() * 6.3, d = N() ** 1.3 * m * .75, r = 8 + N() * 46, q = c.createRadialGradient(m + Math.cos(a) * d, m + Math.sin(a) * d, 0, m + Math.cos(a) * d, m + Math.sin(a) * d, r); q.addColorStop(0, `rgba(10,9,9,${.2 + N() * .4})`); q.addColorStop(1, 'rgba(10,9,9,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); }
      for (let i = 0; i < 700; i++) { const a = N() * 6.3, d = N() * m * .92, k = 30 + N() * 120 | 0; c.fillStyle = `rgba(${k},${k},${k},.8)`; c.fillRect(m + Math.cos(a) * d, m + Math.sin(a) * d, 1 + N() * 4, 1 + N() * 3); } });
    ash = new THREE.Mesh(new THREE.CircleGeometry(PR - .1, 64), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, opacity: 0 })); ash.rotation.x = -Math.PI / 2; ash.position.y = PAD + .012; ash.renderOrder = 1; g.add(ash);
    flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex(128, 128, (c, w) => { const q = c.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(.25, '#ffd890'); q.addColorStop(.6, '#702808'); q.addColorStop(1, '#000'); c.fillStyle = q; c.fillRect(0, 0, w, w); }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); flash.position.set(0, PAD + 1.6, .6); flash.renderOrder = 7; g.add(flash);
    const both = m => { m.side = THREE.DoubleSide; return m; };
    const char = both(metal(0x3a3634, .6)), scorched = both(paint(0xb9b6ae, .55)), lime = both(paint(0x9fbe1c, .5)), steel = both(metal(0x8d8a88, .45));
    const panel = a => new THREE.CylinderGeometry(R, R, .3 + N() * .6, 14, 1, true, 0, a), mk = [() => [panel(.5 + N() * .8), scorched], () => [panel(.5 + N() * 1.2), char], () => [slab([[-.5, -.04], [.5, -.02], [.5, .02], [-.4, .05]], .14, .006), scorched], () => [new THREE.BoxGeometry(.12 + N() * .2, .07, .1 + N() * .2), steel], () => [rod(.03, .4 + N() * .7, 8), steel], () => [panel(.4), lime]];
    for (let i = 0; i < 34; i++) { const [geo, mat] = mk[i % mk.length](); geo.center(); const b = part(g, geo, mat); b.visible = false; bits.push(b); }
    const bell = part(g, new THREE.LatheGeometry([[.1, .25], [.17, .1], [.24, -.1], [.27, -.25]].map(p => new THREE.Vector2(...p)), 32), char); bell.visible = false; bits.push(bell);
    const dome = part(g, new THREE.SphereGeometry(.5, 32, 12, 0, 6.2832, 0, 1.1), scorched); dome.geometry.center(); dome.visible = false; bits.push(dome);
  }
  function boom(k) {
    rocket.visible = false; Deck.wake(8); Deck.sound('boom', .5 + .5 * k); Deck.sound('crash', .4 + .6 * k);
    bits.forEach((b, i) => {
      const a = N() * 6.2832, s = (1.2 + N() * 4.2) * (.5 + k * .6); b.visible = true; b.position.set(Math.cos(a) * .3, PAD + .3 + N() * 2.4, Math.sin(a) * .3);
      b.u = { v: V3(Math.cos(a) * s, 2 + N() * 6 * k, Math.sin(a) * s), w: V3(N() - .5, N() - .5, N() - .5).multiplyScalar(16), r: .07 + (i > 33 ? .15 : 0), hot: N() < .3 };
      b.rotation.set(N() * 6, N() * 6, N() * 6);
    });
    for (let i = 0; i < 46; i++) { const a = N() * 6.3, q = N() * 1.1; fire.emit(0, Math.cos(a) * q, PAD + N() * 1.6, Math.sin(a) * q, (.55 + N() * .8) * (.7 + .4 * k), .5 + N() * .8, Math.cos(a) * (1 + N() * 3), 1 + N() * 3, Math.sin(a) * 2); }
    for (let i = 0; i < 60; i++) { const a = N() * 6.3, s = 2 + N() * 6; fire.emit(2, 0, PAD + .6 + N(), 0, .05 + N() * .06, .8 + N() * 1.6, Math.cos(a) * s, 3 + N() * 7, Math.sin(a) * s); }
    for (let i = 0; i < 60; i++) { const a = N() * 6.3, s = 1 + N() * 4.5; puffs.emit(Math.cos(a) * .4, PAD + .4 + N() * 1.5, Math.sin(a) * .4, .45 + N() * .5, 2 + N() * 2.4, { vx: Math.cos(a) * s, vy: N() * 6, vz: Math.sin(a) * s, grow: .9, glow: 4.5, tone: .22 + N() * .25, floor: PAD }); }
  }
  function smoulder(dt) {
    ash.material.opacity = Math.min(1, age * 2.5); flash.material.opacity = Math.max(0, 1 - age * 2.6); flash.scale.setScalar(6 + age * 9);
    for (const b of bits) {
      const u = b.u; if (!u || !b.visible) continue;
      u.v.y -= 9.81 * dt; b.position.addScaledVector(u.v, dt); b.rotation.x += u.w.x * dt; b.rotation.y += u.w.y * dt; b.rotation.z += u.w.z * dt;
      if (Math.hypot(b.position.x, b.position.z) < PR && b.position.y < PAD + u.r && b.position.y > PAD - .4) {
        b.position.y = PAD + u.r; u.v.y = Math.abs(u.v.y) * .3; if (u.v.y < .5) u.v.y = 0; u.v.x *= .6; u.v.z *= .6; u.w.multiplyScalar(.45);
      }
      if (b.position.y < -8) b.visible = false;
      if (u.hot && age < 3 && N() < dt * 22) puffs.emit(b.position.x, b.position.y, b.position.z, .1, .8 + N() * .6, { grow: .4, glow: 1.2, tone: .18 });
    }
    // Fires that burn down over a few seconds
    const k = Math.max(0, 1 - age / 9);
    if (age < .5) for (let i = Deck.some(dt * 60); i--;) fire.flame((N() - .5) * 2.2, PAD + .1, (N() - .5) * 1.8, 1.1, false);
    for (let i = Deck.some(dt * 34 * k); i--;) { const s = [[0, 0, .75], [-1.2, .5, .45], [1.15, -.3, .5], [.5, 1.1, .38], [-.5, -1, .5]][N() * 5 | 0]; fire.flame(s[0] + (N() - .5) * .5, PAD, s[1] + (N() - .5) * .5, s[2] * (.4 + .6 * k), false); }
    for (let i = Deck.some(dt * 9 * (.25 + k)); i--;) puffs.emit((N() - .5) * 1.6, PAD + .7, (N() - .5) * 1.2, .3, 2.6 + N() * 1.6, { vx: .3 + N() * .4, vy: 1.6, grow: .75, glow: 1.6 * k, tone: .22 + N() * .18, drag: .3 });
  }
  function dust(k) {
    const a = N() * 6.2832, s = (2.4 + N() * 3) * k, c = Math.cos(a), z = Math.sin(a);
    puffs.emit(c * .5, PAD + .12, z * .5, .2 + N() * .12, .8 + N() * .8, { vx: c * s, vy: .1, vz: z * s, grow: 1, glow: .55 * thr, tone: .62 + N() * .2, floor: PAD, drag: 1.7 });
  }

  // --- Scene --------------------------------------------------------------------------------------
  const from = V3(), south = V3(0, -1, 0), tagUp = V3(), tagDown = V3(), PL = 3;
  Deck.scene({
    id: 'rocket', w: 9.5, h: 10.5, tilt: [.17, -.26],
    goal: 'Hold to fire at 30 m. Land under 5 m/s.',
    more: ['Land under 2 m/s', 'Land under 1.5 m/s with half the fuel left'],
    ask: { q: 'You are falling fast and fire the engine. What will the rocket do first?', a: ['Shoot upwards at once', 'Keep falling, but slower', 'Hang still in the air'], right: 1, why: 'A push changes speed bit by bit. The rocket must lose all its downward speed before it can climb.' },
    best: { show: v => v.toFixed(1) + ' m/s', low: true },
    tags: [{ el: $('l-up'), at: tagUp }, { el: $('l-down'), at: tagDown }],
    grab() { if (state === 'down' || state === 'crash') return false; press(true); return true; },   // after the flight a drag looks round
    drop() { press(false); },
    init(g) {
      g0 = g; site(g); Deck.shade(g, 12, 12, 0, -5.05, 0, .7); rocket = build(g); wreck(g);
      plume = new Plume(g); fire = new Deck.Fire(g, 260); puffs = new Puffs(g, 190);
      glow = pool(g); glow.position.y = PAD + .02;
      up = arrow(g, LIME, .075); down = arrow(g, 0xffffff, .075); down.rotation.z = Math.PI; for (const a of [up, down]) a.size(1.7);
      $('l-up').style.color = LIME; for (const id of ['l-up', 'l-down']) $(id).style.textShadow = '0 0 5px #14161a, 0 1px 3px #14161a';
      const b = $('l-fire'); b.style.touchAction = 'none'; b.style.userSelect = b.style.webkitUserSelect = 'none';
      b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} press(true); });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(k, () => press(false));
      b.addEventListener('contextmenu', e => e.preventDefault());
      const key = e => e.key === ' ' || e.key === 'Enter';
      b.addEventListener('keydown', e => { if (key(e)) { e.preventDefault(); if (!e.repeat) press(true); } });
      b.addEventListener('keyup', e => { if (key(e)) { e.preventDefault(); press(false); } });
      addEventListener('blur', () => press(false));
      Deck.click('l-reset', reset); reset();
    },
    step(dt, t) {
      if (state === 'fly') { Deck.wake(.5); for (let i = 0; i < 4 && state === 'fly'; i++) step1(dt / 4); }
      else thr = Math.max(0, thr - dt * 6);
      if (thr > .02) Deck.hum('rocket', .15 + .8 * thr); if (state === 'fly') Deck.hum('wind', Math.abs(v) / 45); if (state === 'crash') Deck.hum('fire', Math.max(0, .5 - age / 16));
      if (state === 'down' || state === 'crash') age += dt;
      deploy = clamp(deploy + (h < 25 ? dt : -dt) / .9); if (state === 'wait') deploy = 0;
      // Above the start the picture is squeezed so the rocket never leaves the frame.
      const y = PAD + (h < H0 ? h : H0 + 9 * (1 - Math.exp(-(h - H0) / 30))) * K, dip = state === 'down' ? -.07 * Math.exp(-age * 4) * Math.sin(age * 13 + .6) : 0;
      pose(); rocket.position.set((N() - .5) * .012 * thr, y + dip + .02, 0); cursor.position.y = Math.min(h, H0 + 3) * K;

      const exit = y + BELL, gapTo = exit - PAD, near = clamp(1 - (gapTo - .3) / (PL + .8));
      from.set(0, exit + .06, 0); plume.set(from, south, PL, .285 * RS, thr, t);
      bellMat.emissive.setRGB(1, .2, .03).multiplyScalar(thr * .28);
      glow.material.opacity = thr * near * (.9 + .1 * Math.sin(t * 51)); glow.scale.setScalar(1.6 + near * 1.8);
      if (thr > .1 && dt) {
        for (let i = Deck.some(dt * 26 * (1 - near * .8)); i--;) puffs.emit((N() - .5) * .3, exit - PL * (.75 + N() * .3), (N() - .5) * .3, .22, .7 + N() * .6, { vx: (N() - .5) * .9, vy: -2.2, vz: (N() - .5) * .9, grow: .8, glow: .6, tone: .7, floor: PAD });
        for (let i = Deck.some(dt * 90 * near); i--;) dust(.6 + near * .7);
        for (let i = Deck.some(dt * 40 * Math.max(0, near - .45)); i--;) { const a = N() * 6.3, q = .3 + N() * .6; fire.emit(0, Math.cos(a) * q, PAD - .05, Math.sin(a) * q, .24 + N() * .2, .3 + N() * .25, Math.cos(a) * 3, .1, Math.sin(a) * 3); }
        for (let i = Deck.some(dt * 16); i--;) fire.emit(2, 0, exit - .8, 0, .03 + N() * .03, .4 + N() * .5, (N() - .5) * 3, -7 - N() * 6, (N() - .5) * 3);
        Deck.lamp(g0, V3(0, Math.max(PAD + .3, exit - .9), .3), 2 * thr);
      }
      if (state === 'crash' && dt) smoulder(dt);
      if ((state === 'wait' || state === 'fly') && N() < dt * 7) puffs.emit(.5, y + 3.8, .25, .05, .9, { vx: .8 + N() * .4, vy: -.2, grow: .35, tone: 1 });   // venting oxygen
      const calm = state === 'down' ? .5 + .5 * Math.sin(t * 6) : 0; lamps.color.setRGB(lerp(1, .55, calm), 1, lerp(1, .1, calm));

      // The pair: same length, back to back at the nozzle
      const box = $('l-up').parentNode, px = Math.min(box.clientWidth / 9.5, (box.clientHeight - 46) / 10.5), on = thr > .4 && state === 'fly', ax = 1.5;
      up.visible = down.visible = on; up.position.set(ax, exit + .1, .5); down.position.set(ax, exit - .06, .5);
      for (const [id, at, yy] of [['l-up', tagUp, 1.05], ['l-down', tagDown, -1.05]]) { const e = $(id); e.style.visibility = on ? 'visible' : 'hidden'; const tight = box.clientWidth / 2 - (ax + .3) * px < 165; e.style.width = tight ? '88px' : 'auto'; e.style.whiteSpace = tight ? 'normal' : 'nowrap'; e.style.lineHeight = 1.15; at.set(ax + .3 + (e.offsetWidth / 2 + 4) / px, exit + yy - (tight ? 18 : 10) / px, .5); }

      fire.step(dt, t); puffs.step(dt); talk();
      $('l-h').textContent = Math.round(h) + ' m';
      $('l-v').textContent = (v < -.05 ? minus : '') + Math.abs(v).toFixed(1) + ' m/s';
      $('l-fuel').textContent = Math.ceil(fuel / FUEL * 100) + '%';
    },
    heat: () => Math.abs(v) / 26
  });
}
