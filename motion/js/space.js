/* Slide 8: throw a tool, fly home. 2-D motion in the plane of the hatch, SI units, 1 scene unit = 1 m.
   Throwing speed is measured from the astronaut. The throw splits it so that the total momentum never changes.
   Only the clock is changed: slow while you aim, up to six times faster while you drift. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck;
  const { bake, tex, grime, checker, STENCIL, arrow, tube, slab, ease } = Deck.jet || {};
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a);

  // --- Physics ---------------------------------------------------------------------------------------
  const SUIT = 100, KG = [2, 5, 15], NAME = ['spanner', 'drill', 'tank'], HX = -2.5, HY = .7, GAP = .74, HULL = 1.75;   // hatch centre, half its safe width, module radius
  const X0 = 2.75, Y0 = -.95, GENTLE = .3, HARD = 1, QUICK = 14;
  const A = { x: X0, y: Y0, vx: 0, vy: -.04, rot: 0, w: 0, left: [1, 1, 1], state: 'wait', time: 0, clock: 1, since: 0, bumped: false, throws: 0, last: 0 };
  const things = [0, 1, 2].map(() => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, w: V3(), clang: false }));
  const mass = () => SUIT + A.left.reduce((s, on, i) => s + on * KG[i], 0);
  const speed = () => Math.hypot(A.vx, A.vy), dist = () => Math.max(0, Math.hypot(A.x - HX, A.y - HY) - .3);
  let flips = 0;
  function fresh() {
    const d = flips++ % 3 === 0 ? -1 : N() < .5 ? -1 : 1;
    Object.assign(A, { x: X0, y: d < 0 ? Y0 : Y0 + .1, vx: 0, vy: .04 * d, rot: 0, w: 0, left: [1, 1, 1], state: 'wait', time: 0, clock: 1, since: 0, bumped: false, throws: 0, last: 0 });
    for (const q of things) q.on = false;
  }
  // Tool i leaves at relative velocity u along (cx, cy). Momentum before = momentum after.
  function release(i, cx, cy, u, px, py) {
    const M = mass(), m = KG[i], q = things[i], back = u * m / M, on = u * (M - m) / M;
    q.on = true; q.clang = false; q.x = px; q.y = py; q.vx = A.vx + cx * on; q.vy = A.vy + cy * on;
    q.w.set(N() - .5, N() - .5, (N() < .5 ? -1 : 1) * (1 + N())).multiplyScalar(2.2);
    A.vx -= cx * back; A.vy -= cy * back; A.left[i] = 0; A.throws++; A.last = on; A.since = 0;
    A.w -= .045 * m * on * (cx > 0 ? 1 : -1) / 32;                          // the throw passes 4.5 cm from the centre of mass; 32 kg·m² of astronaut
    if (A.state === 'wait') A.state = 'fly';
    return { m, on, back, M: M - m };
  }
  // Advance by h seconds. Returns home, bump, lost or nothing.
  function move(h) {
    for (const q of things) if (q.on) {
      q.x += q.vx * h; q.y += q.vy * h;
      if (!q.clang && q.x < HX - .05 && q.vx < 0 && Math.abs(q.y - HY) < HULL && Math.abs(q.y - HY) > .9) { q.clang = true; q.vx *= -.35; q.vy *= .5; Deck.sound('steel', .5); }
      if (!q.clang && q.x < HX - 1.5 && q.vx < 0 && Math.abs(q.y - HY) < .9) { q.clang = true; q.vx = q.vy = 0; q.w.multiplyScalar(.1); Deck.sound('thud', .5); }
      if (Math.abs(q.x) > 26 || Math.abs(q.y) > 20) q.on = false;
    }
    if (A.state !== 'fly') return;
    const px = A.x; A.x += A.vx * h; A.y += A.vy * h; A.rot += A.w * h; A.time += h;
    const face = HX + .3, off = Math.abs(A.y - HY);
    if (px > face && A.x <= face && off < HULL + .35) {
      if (off < GAP && speed() <= HARD) { A.state = 'home'; return 'home'; }
      const v = speed(); A.x = face; A.vx = Math.abs(A.vx) * .35; A.vy *= .7; A.w += (A.y > HY ? 1 : -1) * .12; A.bumped = true; A.hit = v; A.ring = off < GAP; return 'bump';
    }
    if (A.x < HX - 1.6 || A.x > 5 || A.y > 4.1 || A.y < -3.9 || A.time > 90 || A.bumped && A.since > 5) return 'lost';
  }
  Deck.space = { A, things, KG, mass, speed, fresh, release, move, SUIT, HX, HY };

  // --- Astronaut: metres, facing +z, origin near the belt ----------------------------------------------
  let body, inner, arms = [], legs = [], tools = [], cords = [], g0, aimer, back, line, rope, lampRing, inside, pill, wave = 0;
  const UP = .3, FORE = .33, down = V3(0, -1, 0);
  function ribbed(r0, r1, len, n, amp) {
    const p = []; for (let i = 0; i <= n * 6; i++) { const k = i / (n * 6); p.push(new THREE.Vector2(lerp(r0, r1, k) + amp * Math.abs(Math.sin(k * n * Math.PI)) - amp, -k * len)); }
    return new THREE.LatheGeometry(p.reverse(), 28);
  }
  function suit(g) {
    body = new THREE.Group(); body.rotation.order = 'ZYX'; g.add(body);
    const cloth = new THREE.MeshStandardMaterial({ color: 0xdfe2e4, roughness: .78, metalness: 0, envMap: Deck.env, envMapIntensity: .28, side: THREE.DoubleSide }), grey = paint(0x8d949c, .6), dark = paint(0x24272d, .5), lime = paint(0xc8f020, .45), steel = metal(0xd3d8de, .24), red = paint(0xd23c26, .4), blue = paint(0x2b63c9, .4), shell = paint(0xf1f3f4, .22);
    inner = new THREE.Group(); body.add(inner); const b = inner;
    const lat = (pts, mat, y = 0) => part(b, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 40), mat, 0, y);
    lat([[.001, -.36], [.12, -.35], [.2, -.29], [.228, -.2], [.222, -.12], [.232, -.09], [.222, -.06], [.235, -.02], [.226, .01]], cloth).scale.z = .84;
    lat([[.226, 0], [.262, .08], [.285, .22], [.285, .34], [.255, .43], [.18, .49], [.14, .5]], cloth).scale.z = .84;
    part(b, ring(.2, .245, .05, 48), steel, 0, 0).scale.z = .86; part(b, ring(.12, .185, .05, 48), steel, 0, .5);
    part(b, ring(.2, .287, .035, 48), lime, 0, .28).scale.z = .845;
    // Helmet: white shell, gold visor, lamps
    const H = new THREE.Group(); H.position.y = .685; b.add(H);
    part(H, new THREE.SphereGeometry(.212, 44, 30), shell).scale.set(1, 1.06, 1.03);
    const gold = new THREE.MeshStandardMaterial({ color: 0xffb52e, metalness: 1, roughness: .07, envMap: Deck.env, envMapIntensity: 2.1 });
    const vis = part(H, new THREE.SphereGeometry(.2, 48, 32, Math.PI / 2 - 1.12, 2.24, .86, 1.24), gold, 0, .005, .03); vis.scale.set(1.04, 1.04, 1.06);
    const rim = []; for (let i = 0; i <= 60; i++) { const a = i / 60 * 6.2832, c = Math.cos(a), s = Math.sin(a), px = 1.12 * Math.sign(c) * Math.abs(c) ** .6, th = 1.48 - .63 * Math.sign(s) * Math.abs(s) ** .6; rim.push(V3(Math.sin(px) * Math.sin(th) * .211, Math.cos(th) * .211 + .005, Math.cos(px) * Math.sin(th) * .215 + .03)); }
    part(H, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rim, true), 90, .012, 8, true), grey);
    for (const s of [-1, 1]) { const k = part(H, slab([[-.03, -.045], [.03, -.045], [.03, .045], [-.03, .045]], .1, .008), dark, s * .222, .07, -.02); k.rotation.y = 0; const e = new THREE.Mesh(new THREE.CircleGeometry(.026, 18), new THREE.MeshBasicMaterial({ color: 0xfff4d0 })); e.position.set(s * .222, .07, .092); H.add(e); }
    // Life-support pack
    part(b, slab([[-.27, -.18], [.27, -.18], [.29, -.1], [.29, .5], [.22, .62], [-.22, .62], [-.29, .5], [-.29, -.1]], .2, .025), shell, 0, 0, -.45);
    part(b, slab([[-.2, 0], [.2, 0], [.2, .42], [-.2, .42]], .05, .012), grey, 0, .06, -.51);
    for (const x of [-.13, .13]) { part(b, rod(.055, .4, 20), steel, x, .26, -.53); part(b, new THREE.SphereGeometry(.055, 18, 10), steel, x, .46, -.53); }
    part(b, new THREE.BoxGeometry(.5, .07, .02), lime, 0, .54, -.475); tube(b, [.2, .62, -.36], [.22, .92, -.4], .007, steel, 6); part(b, new THREE.SphereGeometry(.016, 10, 8), red, .22, .93, -.4);
    // Chest controls and hoses
    part(b, slab([[-.15, -.09], [.15, -.09], [.15, .06], [.12, .09], [-.12, .09], [-.15, .06]], .09, .012), grey, 0, .19, .2);
    const face = tex(256, 160, (c, w, h) => { c.fillStyle = '#d9dcde'; c.fillRect(0, 0, w, h); c.fillStyle = '#101317'; c.fillRect(20, 18, 110, 54); c.fillStyle = LIME; c.font = `700 34px ${STENCIL}`; c.fillText('O2 97', 32, 57); c.fillStyle = '#c2351d'; c.fillRect(150, 20, 36, 22); c.fillStyle = '#2b63c9'; c.fillRect(196, 20, 36, 22); c.fillStyle = '#23262c'; for (let i = 0; i < 5; i++) { c.beginPath(); c.arc(36 + i * 46, 116, 14, 0, 7); c.fill(); } c.font = `600 17px ${STENCIL}`; c.fillText('NEWTON 8', 150, 68); });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(.27, .15), new THREE.MeshStandardMaterial({ map: face, roughness: .5 })); pl.position.set(0, .19, .305); b.add(pl);
    for (const x of [-.09, .03, .09]) { const k = part(b, rod(.013, .03, 12), steel, x, .145, .315); k.rotation.x = Math.PI / 2; }
    for (const s of [-1, 1]) { const c = new THREE.CatmullRomCurve3([V3(s * .12, .13, .28), V3(s * .24, .06, .28), V3(s * .3, .12, .06), V3(s * .27, .2, -.22)]); part(b, new THREE.TubeGeometry(c, 24, .019, 10), s < 0 ? red : blue); }
    bake(b);
    // Arms hang along -y from the shoulder; hand at the end of the forearm
    const upper = ribbed(.1, .084, UP, 4, .012), fore = ribbed(.086, .062, FORE - .08, 3, .011), thigh = ribbed(.128, .1, .4, 5, .013), shin = ribbed(.104, .082, .34, 4, .012);
    const finger = new THREE.CapsuleGeometry(.0165, .055, 4, 8);
    arms = [-1, 1].map(s => {
      const a = new THREE.Group(), f = new THREE.Group(); body.add(a, f); part(a, new THREE.SphereGeometry(.108, 24, 16), cloth); part(a, upper, cloth); part(a, ring(.07, .099, .03, 28), lime, 0, -.13);
      part(f, new THREE.SphereGeometry(.083, 22, 14), cloth); part(f, fore, cloth); part(f, ring(.04, .072, .035, 28), s < 0 ? red : blue, 0, -FORE + .075);
      const h = new THREE.Group(); h.position.y = -FORE; f.add(h); part(h, new THREE.SphereGeometry(.056, 20, 14), grey, 0, -.005, 0).scale.set(1, 1.1, .62);
      for (let i = 0; i < 4; i++) { const k = part(h, finger, grey, -.038 + i * .0255, -.065, .012); k.rotation.x = -.55; } const th = part(h, finger, grey, -s * .06, -.015, .018); th.rotation.z = s * .8;
      bake(a); bake(f); return { a, f, s, at: V3(s * .315, .36, 0), hand: V3(), to: V3(s * .5, -.1, .2), now: V3(s * .5, -.1, .2) };
    });
    legs = [-1, 1].map(s => {
      const l = new THREE.Group(), k = new THREE.Group(); l.position.set(s * .115, -.27, 0); body.add(l); part(l, new THREE.SphereGeometry(.125, 24, 16), cloth); part(l, thigh, cloth); part(l, ring(.09, .124, .035, 28), lime, 0, -.16);
      k.position.y = -.4; l.add(k); part(k, new THREE.SphereGeometry(.1, 22, 14), cloth); part(k, new THREE.SphereGeometry(.07, 18, 12), grey, 0, 0, .05); part(k, shin, cloth); part(k, ring(.06, .092, .03, 28), steel, 0, -.33);
      const boot = new THREE.Shape(); boot.moveTo(-.1, 0); boot.lineTo(.17, 0); boot.quadraticCurveTo(.22, .02, .2, .07); boot.quadraticCurveTo(.12, .12, .08, .14); boot.lineTo(-.09, .15); boot.quadraticCurveTo(-.13, .06, -.1, 0);
      const m = part(k, slab(boot, .12, .02), shell, .06, -.49, 0); m.rotation.y = -Math.PI / 2; const so = part(k, slab([[-.12, -.03], [.22, -.03], [.22, 0], [-.12, 0]], .15, .006), dark, .075, -.49, 0); so.rotation.y = -Math.PI / 2; bake(k); bake(l, [k]);
      return { l, k, s };
    });
  }
  const d1 = V3(), d2 = V3(), pole = V3(), el = V3();
  function reach(m) {                                                        // two-bone arm: shoulder, elbow, hand
    d1.copy(m.now).sub(m.at); const L = clamp(d1.length(), .14, UP + FORE - .004); d1.normalize();
    pole.set(m.s * .5, -1, -.5); pole.addScaledVector(d1, -pole.dot(d1)).normalize();
    const c = (UP * UP + L * L - FORE * FORE) / (2 * UP * L), s = Math.sqrt(Math.max(0, 1 - c * c));
    el.copy(m.at).addScaledVector(d1, UP * c).addScaledVector(pole, UP * s); m.hand.copy(m.at).addScaledVector(d1, L);
    m.a.position.copy(m.at); m.a.quaternion.setFromUnitVectors(down, d2.copy(el).sub(m.at).normalize());
    m.f.position.copy(el); m.f.quaternion.setFromUnitVectors(down, d2.copy(m.hand).sub(el).normalize());
  }

  // --- Tools ----------------------------------------------------------------------------------------------
  function kit(g) {
    const chrome = metal(0xe4e8ee, .16), steel = metal(0xaab0b8, .3), lime = paint(0xc8f020, .32), dark = paint(0x1b1e23, .5), white = paint(0xe9ecee, .3), brass = metal(0xe2a93f, .28), orange = paint(0xe5641e, .4);
    const add = fn => { const t = new THREE.Group(); g.add(t); fn(t); bake(t); tools.push(t); };
    add(t => {
      const s = new THREE.Shape(); s.moveTo(-.17, -.028); s.lineTo(.13, -.026); s.quadraticCurveTo(.17, -.075, .235, -.065); s.lineTo(.29, -.045); s.lineTo(.222, -.022); s.lineTo(.205, .012); s.lineTo(.232, .04); s.lineTo(.29, .05); s.quadraticCurveTo(.21, .095, .15, .055); s.quadraticCurveTo(.14, .03, .12, .026); s.lineTo(-.17, .028); s.absarc(-.23, 0, .07, .45, 6.2832 - .45, false);
      const h = new THREE.Path(); for (let i = 0; i <= 6; i++) h[i ? 'lineTo' : 'moveTo'](-.23 + .04 * Math.cos(i * Math.PI / 3), .04 * Math.sin(i * Math.PI / 3)); s.holes.push(h);
      part(t, slab(s, .022, .007), chrome, 0, 0, -.011); part(t, new THREE.BoxGeometry(.2, .024, .046), lime, -.02, 0, .0);
    });
    add(t => {
      const lie = m => { m.rotation.z = -Math.PI / 2; return m; };
      lie(part(t, new THREE.LatheGeometry([[.001, -.2], [.05, -.2], [.075, -.16], [.082, -.02], [.075, .06], [.06, .1], [.055, .16], [.001, .16]].map(p => new THREE.Vector2(...p)), 32), lime)); lie(part(t, ring(.05, .09, .05, 32), dark, 0, 0, 0)); lie(part(t, new THREE.CylinderGeometry(.03, .052, .08, 24), steel, .2)); lie(part(t, rod(.011, .2, 12), chrome, .34)); lie(part(t, new THREE.ConeGeometry(.014, .04, 12), chrome, .455));
      const grip = part(t, slab([[-.045, 0], [.035, 0], [.02, -.18], [-.075, -.18]], .06, .012), dark, -.05, -.05, -.03); part(t, slab([[-.1, -.09], [.05, -.09], [.06, 0], [-.11, 0]], .11, .012), lime, -.075, -.22, -.055); part(t, new THREE.BoxGeometry(.025, .06, .03), orange, .005, -.1, 0);
      part(t, new THREE.BoxGeometry(.06, .02, .115), dark, -.08, -.27, 0); for (let i = 0; i < 4; i++) part(t, new THREE.BoxGeometry(.012, .06, .16), dark, -.17 + i * .022, 0, 0);
    });
    add(t => {
      const map = tex(512, 256, (c, w, h) => { c.fillStyle = '#e4e7e8'; c.fillRect(0, 0, w, h); grime(c, w, h, 50, .06); checker(c, 0, 12, w, 34, 2, LIME); c.fillStyle = '#14161a'; c.font = `800 74px ${STENCIL}`; c.textAlign = 'center'; for (const x of [128, 384]) { c.fillText('15 KG', x, 138); c.font = `600 30px ${STENCIL}`; c.fillText('NITROGEN', x, 180); c.font = `800 74px ${STENCIL}`; } c.fillRect(0, 210, w, 8); });
      part(t, new THREE.CylinderGeometry(.15, .15, .42, 48, 1, true), new THREE.MeshStandardMaterial({ map, roughness: .32, metalness: .2, envMap: Deck.env, envMapIntensity: .7 }));
      const dome = new THREE.SphereGeometry(.15, 36, 14, 0, 6.2832, 0, Math.PI / 2); part(t, dome, white, 0, .21); part(t, dome, white, 0, -.21).rotation.x = Math.PI;
      for (const y of [-.2, .2]) part(t, ring(.14, .162, .035, 48), steel, 0, y); part(t, rod(.035, .1, 18), brass, 0, .38); const w = part(t, new THREE.TorusGeometry(.05, .012, 8, 24), orange, 0, .44); w.rotation.x = Math.PI / 2; part(t, rod(.013, .1, 8), brass, 0, .44).rotation.z = Math.PI / 2;
      tube(t, [0, .38, .03], [0, .38, .1], .014, brass, 10); const d = part(t, rod(.036, .018, 24), steel, 0, .38, .11); d.rotation.x = Math.PI / 2; for (const x of [-.1, .1]) tube(t, [x, .3, 0], [x, .5, 0], .012, steel, 8); tube(t, [-.1, .5, 0], [.1, .5, 0], .012, steel, 8);
    });
    const cm = new THREE.MeshStandardMaterial({ color: 0xf0c040, roughness: .7 }), cg = rod(.008, 1, 8); cords = tools.map(() => part(g, cg, cm));
  }
  const HOME = [V3(-.66, -.42, .16), V3(.66, -.62, .16), V3(.78, .02, .05)], BELT = [V3(-.2, -.08, .12), V3(.2, -.12, .12), V3(.22, -.02, .05)], REST = [.7, -.35, .28];

  // --- Station: axis along x, the open hatch faces +x -------------------------------------------------
  function station(g) {
    const st = new THREE.Group(); st.position.set(HX, HY, 0); g.add(st); const q = new THREE.Group(); q.rotation.z = -Math.PI / 2; st.add(q);
    const steel = metal(0xc9ced5, .28), alu = metal(0x9ca3ab, .42), white = paint(0xe6e8e9, .4), dark = paint(0x23262b, .5), lime = paint(0xc8f020, .38), gold = metal(0xe2a93f, .3), rail = paint(0xe8b021, .4);
    const lat = (pts, mat) => part(q, new THREE.LatheGeometry(pts.reverse().map(p => new THREE.Vector2(...p)), 72), mat);
    const hull = tex(2048, 512, (c, w, h) => {
      c.fillStyle = '#d3d6d7'; c.fillRect(0, 0, w, h); grime(c, w, h, 160, .08); const n = 16;
      for (let i = 0; i < n; i++) for (let j = 0; j < 4; j++) { const x = i * w / n, y = j * h / 4, k = 205 + N() * 38 | 0; c.fillStyle = `rgba(${k},${k + 2},${k + 4},.55)`; c.fillRect(x + 4, y + 4, w / n - 8, h / 4 - 8); c.strokeStyle = 'rgba(40,44,50,.5)'; c.lineWidth = 2.5; c.strokeRect(x + 2, y + 2, w / n - 4, h / 4 - 4); c.fillStyle = 'rgba(40,44,50,.6)'; for (const [a, b] of [[10, 10], [w / n - 14, 10], [10, h / 4 - 14], [w / n - 14, h / 4 - 14]]) c.fillRect(x + a, y + b, 4, 4); c.strokeStyle = 'rgba(255,255,255,.25)'; c.beginPath(); for (let m = 1; m < 5; m++) { c.moveTo(x + 6, y + m * h / 20); c.lineTo(x + w / n - 6, y + m * h / 20 + N() * 4); } c.stroke(); }
      c.fillStyle = '#14161a'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (const x of [300, 1324]) { c.save(); c.translate(x, h / 2); c.rotate(-Math.PI / 2); c.fillStyle = 'rgba(224,227,228,.95)'; c.fillRect(-236, -72, 472, 144); c.fillStyle = '#14161a'; c.font = `800 118px ${STENCIL}`; c.fillText('NEWTON', 0, 8, 440); c.restore(); }
      checker(c, 0, 0, w, 24, 1, LIME); checker(c, 0, h - 24, w, 24, 1, LIME);
    });
    const cy = part(q, new THREE.CylinderGeometry(HULL, HULL, 1.5, 80, 1, true), new THREE.MeshStandardMaterial({ map: hull, color: 0xb4b9be, roughness: .5, metalness: .25, envMap: Deck.env, envMapIntensity: .5 }), 0, -1.6); cy.rotation.y = 2.2;
    lat([[.93, -.1], [.95, 0], [1.16, 0], [1.2, -.05], [1.2, -.2], [1.26, -.24]], steel); lat([[1.26, -.24], [1.68, -.78], [HULL, -.84]], alu); lat([[HULL, -2.35], [1.66, -2.5], [1.2, -2.8], [1.1, -2.95], [.001, -2.96]], alu);
    for (const y of [-.86, -2.34]) part(q, ring(1.68, 1.81, .09, 80), steel, 0, y);
    for (let i = 0; i < 24; i++) { const a = i / 24 * 6.2832, c = Math.cos(a), s = Math.sin(a), m = part(q, new THREE.BoxGeometry(.05, .56, .035), steel, c * 1.49, -.5, s * 1.49); m.rotation.order = 'YXZ'; m.rotation.y = -a; m.rotation.z = .66; part(q, new THREE.CylinderGeometry(.022, .022, .05, 6), dark, c * 1.09, .01, s * 1.09); }
    // Padded lip, marker lamps, grab rails
    const pad = tex(512, 32, (c, w, h) => { for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? '#15171b' : '#e8c021'; c.beginPath(); c.moveTo(i * 16, 0); c.lineTo(i * 16 + 16, 0); c.lineTo(i * 16 + 26, h); c.lineTo(i * 16 + 10, h); c.fill(); } }), lip = part(q, new THREE.TorusGeometry(1.02, .075, 18, 90), new THREE.MeshStandardMaterial({ map: pad, roughness: .65 }), 0, .03); lip.rotation.x = Math.PI / 2;
    lampRing = new THREE.MeshBasicMaterial({ color: 0xffffff }); const bulb = new THREE.SphereGeometry(.035, 12, 8); for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * 6.2832, b = new THREE.Mesh(bulb, lampRing); b.position.set(Math.cos(a) * 1.19, .02, Math.sin(a) * 1.19); q.add(b); }
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5, p = (r, y, d) => [Math.cos(a + d) * r, y, Math.sin(a + d) * r]; tube(q, p(1.36, .02, -.3), p(1.36, .02, .3), .024, rail, 10); tube(q, p(1.36, .02, -.3), p(1.34, -.4, -.3), .02, rail, 8); tube(q, p(1.36, .02, .3), p(1.34, -.4, .3), .02, rail, 8); }
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .2, c = Math.cos(a), s = Math.sin(a); tube(q, [c * 1.87, -1.1, s * 1.87], [c * 1.87, -2.1, s * 1.87], .022, rail, 8); for (const y of [-1.1, -2.1]) tube(q, [c * 1.74, y, s * 1.74], [c * 1.87, y, s * 1.87], .018, rail, 8); }
    // Lit airlock inside
    const room = tex(1024, 512, (c, w, h) => {
      c.fillStyle = '#e9dcc0'; c.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { const x = i * w / 12; c.fillStyle = i % 3 ? '#d8c7a4' : '#c5b48f'; c.fillRect(x + 5, 20, w / 12 - 10, h - 40); c.strokeStyle = 'rgba(60,44,24,.55)'; c.lineWidth = 3; c.strokeRect(x + 5, 20, w / 12 - 10, h - 40); if (i % 3 === 0) { c.fillStyle = '#fffbe8'; c.fillRect(x + 26, 10, 26, h - 20); } else { c.fillStyle = '#5b5140'; for (let j = 0; j < 4; j++) c.fillRect(x + 18, 60 + j * 100, 50, 34); c.fillStyle = i % 2 ? '#c2351d' : '#2b63c9'; c.fillRect(x + 24, 110, 16, 16); } }
      const s = c.createLinearGradient(0, 0, 0, h); s.addColorStop(0, 'rgba(60,34,10,0)'); s.addColorStop(1, 'rgba(40,20,6,.5)'); c.fillStyle = s; c.fillRect(0, 0, w, h);
    });
    inside = new THREE.MeshBasicMaterial({ map: room, side: THREE.BackSide }); const tun = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, 2.2, 64, 1, true), inside); tun.position.y = -1.1; q.add(tun);
    const end = tex(512, 512, (c, w) => { const m = w / 2; c.fillStyle = '#cdb98f'; c.fillRect(0, 0, w, w); const k = c.createRadialGradient(m, m, 20, m, m, m); k.addColorStop(0, '#fff3cf'); k.addColorStop(1, '#8d7446'); c.fillStyle = k; c.fillRect(0, 0, w, w); c.strokeStyle = '#4b4232'; c.lineWidth = 12; for (const r of [.72, .5]) { c.beginPath(); c.arc(m, m, r * m, 0, 7); c.stroke(); } c.lineWidth = 20; c.beginPath(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; c.moveTo(m - Math.cos(a) * m * .5, m - Math.sin(a) * m * .5); c.lineTo(m + Math.cos(a) * m * .5, m + Math.sin(a) * m * .5); } c.stroke(); c.fillStyle = '#e8fbff'; c.beginPath(); c.arc(m, m, m * .2, 0, 7); c.fill(); });
    const e = new THREE.Mesh(new THREE.CircleGeometry(.95, 48), new THREE.MeshBasicMaterial({ map: end })); e.rotation.x = -Math.PI / 2; e.position.y = -2.15; q.add(e);
    // Door, swung back behind the opening
    const D = new THREE.Group(); D.position.set(0, .02, -1.24); D.rotation.x = -2.0; q.add(D); const dd = new THREE.Group(); dd.position.z = 1.02; D.add(dd);
    part(dd, new THREE.CylinderGeometry(.98, .98, .1, 64), white, 0, .05); part(dd, ring(.86, 1.01, .14, 72), steel, 0, .05); part(dd, ring(.42, .5, .06, 48), lime, 0, -.02);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; tube(dd, [Math.cos(a) * .48, -.02, Math.sin(a) * .48], [Math.cos(a) * .88, -.02, Math.sin(a) * .88], .035, alu, 10); }
    part(dd, new THREE.CylinderGeometry(.2, .2, .04, 36), new THREE.MeshStandardMaterial({ color: 0x0b1a2a, metalness: .6, roughness: .08, envMap: Deck.env, envMapIntensity: 1.6 }), 0, -.015); const wh = part(dd, new THREE.TorusGeometry(.32, .022, 10, 40), rail, 0, -.12); wh.rotation.x = Math.PI / 2;
    for (const x of [-.32, .32]) part(q, new THREE.BoxGeometry(.12, .2, .2), steel, x, -.02, -1.24);
    // Solar wings on a mast, behind
    const cells = tex(512, 1024, (c, w, h) => { c.fillStyle = '#0c1c44'; c.fillRect(0, 0, w, h); for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const k = c.createLinearGradient(i * 64, j * 64, i * 64 + 64, j * 64 + 64), b = 30 + N() * 26 | 0; k.addColorStop(0, `rgb(${b * .5 | 0},${b * 1.2 | 0},${b * 2.9 | 0})`); k.addColorStop(1, `rgb(${b * .3 | 0},${b * .8 | 0},${b * 2 | 0})`); c.fillStyle = k; c.fillRect(i * 64 + 3, j * 64 + 3, 58, 58); } c.strokeStyle = 'rgba(200,215,235,.35)'; c.lineWidth = 1; for (let i = 0; i < 128; i++) { c.beginPath(); c.moveTo(0, i * 8); c.lineTo(w, i * 8); c.stroke(); } });
    const cm = new THREE.MeshStandardMaterial({ map: cells, metalness: .55, roughness: .28, envMap: Deck.env, envMapIntensity: .9, side: THREE.DoubleSide });
    tube(st, [-1.6, -3.9, -1.5], [-1.6, 4.1, -1.5], .06, steel, 14); tube(st, [-1.6, 0, -1.5], [-1.6, 0, -.6], .12, steel, 14);
    for (const s of [-1, 1]) { const w = new THREE.Group(); w.position.set(-1.6, s * 3.05, -1.5); w.rotation.y = .35; st.add(w); for (const x of [-.5, .5]) { part(w, new THREE.PlaneGeometry(.88, 1.9), cm, x, 0, 0); for (const y of [-.96, 0, .96]) part(w, new THREE.BoxGeometry(.92, .035, .035), gold, x, y, 0); for (const k of [-.45, .45]) part(w, new THREE.BoxGeometry(.025, 1.95, .035), gold, x + k, 0, 0); } }
    // Dish
    tube(st, [-1.1, 1.75, .3], [-.95, 2.25, .5], .03, steel, 8); const dish = part(st, new THREE.LatheGeometry([0, .1, .2, .3, .38].map(r => new THREE.Vector2(r + .001, r * r * 1.1)), 40), white, -.93, 2.3, .54); dish.material = white.clone(); dish.material.side = THREE.DoubleSide; dish.rotation.set(.5, 0, -.8); tube(st, [-.93, 2.3, .54], [-.76, 2.5, .68], .012, gold, 6);
    bake(q); bake(st, [q]);
  }

  // --- Earth's edge, stars -------------------------------------------------------------------------------
  function earth(g) {
    const R = 26, W = 56, D = 34, map = Deck.planet('map-limb', 2048, 1280, THREE.MirroredRepeatWrapping);
    // A cap of the globe around its top, faded out before it reaches the text.
    const n = 72, geo = new THREE.PlaneGeometry(W, D, n, n), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = -p.getY(i) + 1, a = Math.hypot(x, z) / R, k = a ? Math.sin(a) * R / Math.hypot(x, z) : 1; p.setXYZ(i, x * k, Math.cos(a) * R, z * k); }
    const mat = new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, drift: { value: 0 } }, transparent: true,
      vertexShader: 'varying vec2 u; varying vec3 n, v, l; uniform float drift; void main(){ u = uv; l = (vec4(position, 1.)).xyz; n = normalize(position); vec4 q = modelMatrix * vec4(position, 1.); vec4 p = modelViewMatrix * vec4(position, 1.); v = -normalize(p.xyz); n = normalize(normalMatrix * n); gl_Position = projectionMatrix * p; }',
      fragmentShader: `uniform sampler2D map; uniform float drift; varying vec2 u; varying vec3 n, v, l;
        void main(){ vec4 m = texture2D(map, u * vec2(1., 1.) + vec2(drift, 0.)); vec3 N = normalize(n), s = normalize(vec3(-.5, .72, .35)); float day = max(0., dot(N, s)), rim = 1. - max(0., dot(N, normalize(v)));
          vec3 c = m.rgb * (.03 + 1.15 * day); c += m.a * vec3(1., .94, .8) * pow(max(0., dot(N, normalize(s + normalize(v)))), 40.) * .35;
          c = mix(c, vec3(.36, .66, 1.) * (.25 + day), pow(rim, 3.) * .85); c += vec3(.05, .13, .3) * rim * day;
          float a = smoothstep(${(R - 5.6).toFixed(1)}, ${(R - 2.6).toFixed(1)}, l.y) * smoothstep(-13.5, -8., l.x) ;
          gl_FragColor = vec4(c, a); }`
    });
    const G = new THREE.Group(); G.position.set(3.4, -R - 2.05, -9); G.rotation.z = -.05; g.add(G); const m = new THREE.Mesh(geo, mat); m.renderOrder = -2; m.name = 'limb'; G.add(m); G.map = mat.uniforms.drift;
    const air = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'varying vec2 p; void main(){ p = position.xy + vec2(0., 26.); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); }',
      fragmentShader: `varying vec2 p; void main(){ float h = length(p) - ${R.toFixed(1)}; float g = h < 0. ? exp(h * 3.) : exp(-h * 2.6); vec3 c = mix(vec3(.12, .32, 1.), vec3(.6, .85, 1.), exp(-abs(h) * 5.)); gl_FragColor = vec4(c * g * .95 * smoothstep(-13.5, -8., p.x) * smoothstep(${(R - 3).toFixed(1)}, ${(R - 1).toFixed(1)}, p.y), 1.); }` }));
    air.renderOrder = -3; air.name = 'air'; G.add(air);
    const k = 420, P = new Float32Array(k * 3), C = new Float32Array(k * 3); for (let i = 0; i < k; i++) { P.set([(N() - .5) * 52, -3 + N() * 18, -13 - N() * 6], i * 3); const b = .22 + .78 * N() ** 4, w = N(); C.set([b * (w > .8 ? 1 : .88), b * .93, b * (w > .8 ? .8 : 1)], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const s = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .8, blending: THREE.AdditiveBlending, depthWrite: false })); s.frustumCulled = false; s.renderOrder = -4; g.add(s);
    return G;
  }

  // --- Game ------------------------------------------------------------------------------------------------
  const aim = { a: -Math.PI / 2, on: false, pick: -1, pull: false }, swing = { i: -1, t: 0 }, haul = { t: -1, x: 0, y: 0, r: 0 };
  let slider, u = 6, view, lastSay = '', revealAt = -1, known = false, wait = 0;
  const say = s => { if (s !== lastSay) $('y-say').textContent = lastSay = s; }, txt = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  const f2 = v => v < .995 ? v.toFixed(2) : v.toFixed(1), START = d => `Drifting ${d < 0 ? 'down' : 'up'} at 0.04 m/s. Nothing pushes on you, so nothing changes. Drag from the astronaut to aim a throw.`;
  const ready = () => (A.state === 'wait' || A.state === 'fly') && swing.i < 0 && haul.t < 0;
  function restart(text) { fresh(); swing.i = -1; haul.t = -1; wait = 0; aim.on = false; say(text || START(A.vy)); }
  function fling(i) {
    if (!ready() || !A.left[i]) { if (A.state === 'home') say('You are home. Press start again for another walk.'); return; }
    swing.i = i; swing.t = 0; swing.a = aim.a; swing.u = u; Deck.wake(20);
  }
  const hand = V3(), tmp = V3();
  function letGo() {
    const i = swing.i, cx = Math.cos(swing.a), cy = Math.sin(swing.a), r = release(i, cx, cy, swing.u, hand.x, hand.y);
    Deck.sound('whoosh', clamp(.25 + r.m * r.on / 160)); if (revealAt < 0) revealAt = 0;
    const p = r.m * r.on < 100 ? (r.m * r.on).toFixed(1) : Math.round(r.m * r.on);
    say(`${NAME[i][0].toUpperCase() + NAME[i].slice(1)}: ${r.m} kg at ${r.on.toFixed(1)} m/s. You: ${r.M} kg pushed the other way by ${f2(r.back)} m/s. Momentum ${p} kg·m/s each way.`);
  }
  function arrive() {
    const v = speed(), t = A.time; Deck.sound('thud', .3 + v * .4); Deck.award('space', v < GENTLE ? t <= QUICK ? 3 : 2 : 1); Deck.score('space', t); wave = 0;
    say(`Home in ${t.toFixed(1)} s, arriving at ${f2(v)} m/s. ` + (v >= GENTLE ? `Next, arrive slower than ${GENTLE} m/s.` : t > QUICK ? `Gentle. To be quick as well, throw something ahead of you to brake.` : 'Fast and gentle: you braked with a throw.'));
  }
  function reelIn(text) { haul.t = 0; haul.x = A.x; haul.y = A.y; haul.r = A.rot; haul.text = text; Deck.sound('whoosh', .5); say(text); }

  const hit = e => {                                                         // 0-2 a tool, 3 the astronaut, -1 neither
    const px = 24 * view; let b = -1, q = Math.max(.34, px); tools.forEach((t, i) => { if (A.left[i]) { const d = Deck.toRay(e, t.position.x, t.position.y, t.position.z); if (d < q) { q = d; b = i; } } });
    return b >= 0 && b < 3 ? b : Deck.toRay(e, A.x, A.y, 0) < Math.max(1.15, px * 2) ? 3 : -1;
  };
  const tagAt = V3(), cap = V3();
  Deck.scene({
    id: 'space', w: 10.4, h: 8.2, tilt: [.1, -.4],
    goal: 'Aim away from the ship, throw, and drift into the hatch.',
    more: ['Drift in gently, slower than 0.3 m/s.', 'Home within 14 s and under 0.3 m/s. You must brake.'],
    ask: { q: 'You float still and throw a 2 kg spanner away. What happens to you?', a: ['I stay where I am', 'I drift back, slowly', 'I fly back just as fast'], right: 1, why: 'The pushes are equal, but you have 60 times the spanner’s mass, so you get a sixtieth of the speed.' },
    best: { show: v => v.toFixed(1) + ' s', low: true },
    tags: [{ el: $('y-t1'), at: tagAt }],
    grab(e) { if (!ready()) return false; const h = hit(e); if (h < 0) return false; aim.pull = true; aim.pick = h < 3 ? h : -1; aim.far = 0; return true; },
    drag(e) {
      if (!aim.pull) return; const p = e.at(0), dx = p.x - A.x, dy = p.y - A.y, l = Math.hypot(dx, dy); aim.far = Math.max(aim.far, Math.hypot(e.ux, e.uy));
      if (aim.far > .2 && l > .3) { aim.on = true; aim.a = Math.atan2(dy, dx); slider.set(clamp(Math.round((l - .6) * 5.4) / 2 + 1, 1, 15)); }
    },
    drop() { if (!aim.pull) return; aim.pull = false; if (aim.pick >= 0 && aim.far > .2) fling(aim.pick); aim.pick = -1; },
    tap(e) { const h = hit(e); if (h === 3) say('Drag away from the astronaut to aim. Longer drag, faster throw.'); else if (h >= 0) say(`The ${NAME[h]}, ${KG[h]} kg. Drag it and let go to throw it.`); },
    init(g) {
      g0 = g; this.world = earth(g); station(g); suit(g); kit(g);
      aimer = arrow(g, LIME, .05); back = arrow(g, 0xffffff, .032); back.mat.opacity = .85;
      const pts = Array.from({ length: 26 }, () => V3()); rope = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xf0c040 })); rope.frustumCulled = false; rope.visible = false; g.add(rope);
      slider = Deck.range('y-v', v => { u = v; return v.toFixed(1) + ' m/s'; });
      for (let i = 0; i < 3; i++) Deck.click('y-' + (i + 1), () => { if (!aim.on && A.state === 'wait') aim.on = true; fling(i); });
      Deck.click('y-reset', () => restart()); $('y-t1').style.textShadow = '0 0 5px #14161a, 0 1px 3px #14161a'; restart();
    },
    step(dt, t) {
      const slot = $('space').querySelector('.slot'); view = 1 / Math.max(1, Math.min(slot.clientWidth / 10.4, (slot.clientHeight - 46) / 8.2));
      if (A.state === 'fly' || swing.i >= 0 || haul.t >= 0) Deck.wake(1);
      this.world.map.value += dt * .0009;
      // Clock: slow to aim, real time just after a throw, then faster if the drift is slow
      if (A.state === 'fly' && haul.t < 0) {
        const near = A.x < HX + 1.5 ? 2.2 : 6, want = aim.pull ? .2 : swing.i >= 0 ? 1 : A.since < 1.1 ? 1 : clamp(1.05 / Math.max(speed(), .01), 1, near);
        A.clock = lerp(A.clock, want, 1 - Math.exp(-dt * (want < A.clock ? 9 : 2.2))); A.since += dt;
        if (dt) for (let i = 0; i < 4 && A.state === 'fly' && haul.t < 0; i++) {
          const r = move(dt * A.clock / 4);
          if (r === 'home') arrive();
          else if (r === 'bump') { Deck.sound('thud', clamp(.3 + A.hit * .5)); A.since = Math.min(A.since, 3); say(A.ring ? `Too fast to hold on: ${f2(A.hit)} m/s. Above ${HARD} m/s you bounce off the padded ring.` : 'You bumped into the hull. The hatch is a little further along.'); }
          else if (r === 'lost') reelIn(A.bumped ? lastSay + ' A crewmate reels you in.' : A.time > 90 ? 'Too slow. A crewmate reels you in for another try.' : A.x > 4.9 ? 'You drifted away from the ship: you go opposite to the throw. A crewmate reels you in.' : A.x < HX ? 'You sailed past the hatch. A crewmate reels you in for another try.' : `Missed ${A.y > HY ? 'above' : 'below'} the hatch. A crewmate reels you in for another try.`);
        }
      } else move(dt * (A.state === 'home' ? 1 : 0));
      if (revealAt >= 0 && A.state === 'fly' && !known) { revealAt += dt; if (revealAt > 1.5) { known = true; Deck.reveal('space'); } }
      if (haul.t >= 0) {                                                     // the safety line pulls you to the start
        haul.t += dt; const k = ease(.5, 2.3, haul.t); A.x = lerp(haul.x, X0, k); A.y = lerp(haul.y, Y0, k) - .5 * Math.sin(k * Math.PI); A.rot = lerp(haul.r, 0, k); A.vx = A.vy = 0;
        if (haul.t > 2.4) restart(haul.text.replace(/ A crewmate.*$/, '') + ' You have all your tools again.');
      }
      rope.visible = haul.t >= 0;
      if (rope.visible) { const p = rope.geometry.attributes.position, k = ease(0, .45, haul.t), x1 = lerp(HX, A.x, k), y1 = lerp(HY, A.y, k); for (let i = 0; i < 26; i++) { const s = i / 25; p.setXYZ(i, lerp(HX - .3, x1, s), lerp(HY, y1, s) + Math.sin(s * Math.PI) * .22 * Math.sin(s * 9 + t * 7) * (1.2 - k), .12); } p.needsUpdate = true; }
      if (A.state === 'home') { wave += dt; const k = 1 - Math.exp(-dt * 2.2); A.x = lerp(A.x, HX - .55, k); A.y = lerp(A.y, HY - .02, k); A.rot = lerp(A.rot, Math.round(A.rot / 6.2832) * 6.2832, k); }
      const idle = A.state === 'wait' ? 1 : 0;
      body.position.set(A.x, A.y + idle * .035 * Math.sin(t * .8), 0); body.rotation.set(.04 * Math.sin(t * .5), .06 + .1 * Math.sin(t * .37) + (A.state === 'home' ? .4 : 0), A.rot + .035 * Math.sin(t * .6));
      body.scale.setScalar(haul.t < 0 && Math.abs(A.y - HY) < 1 ? lerp(.86, 1.16, clamp((A.x - HX - .3) / 1.6)) : 1.16);     // drawn a little large, except in the doorway

      // Arms: the one on the throwing side holds the tool, the rest float
      const held = swing.i >= 0 ? swing.i : aim.pull ? aim.pick : -1, a = swing.i >= 0 ? swing.a : aim.a, act = aim.pull || swing.i >= 0; let main = null;
      body.updateMatrix(); const ra = a - body.rotation.z, cx = Math.cos(ra), cy = Math.sin(ra);
      for (const m of arms) {
        const mine = act && (cx >= 0 ? 1 : -1) === m.s, w = m.s * .5 + .9;
        if (mine) { main = m; const k = swing.i >= 0 ? lerp(-.05, .62, ease(.05, .17, swing.t)) : .3; m.to.set(m.at.x + cx * k, m.at.y + cy * k, .16); }
        else if (A.state === 'home') m.to.set(m.s * (m.s > 0 ? .55 + .1 * Math.sin(wave * 8) : .55), m.s > 0 ? .75 : .15, .2);
        else if (A.state === 'fly' && A.x < HX + 1.6 && A.vx < 0) m.to.set(-.45 + m.s * .12, .42 + m.s * .1, .3);
        else m.to.set(m.s * (.52 + .03 * Math.sin(t * w)), .02 + .06 * Math.sin(t * .7 + m.s), .26 + .05 * Math.sin(t * .53));
        m.now.lerp(m.to, 1 - Math.exp(-dt * (swing.i >= 0 && mine ? 40 : 6))); reach(m);
      }
      for (const L of legs) { L.l.rotation.x = -.42 + .1 * Math.sin(t * .6 + L.s) - (L.s > 0 ? .22 : 0); L.l.rotation.z = L.s * .1; L.k.rotation.x = .75 + .12 * Math.sin(t * .5 + L.s * 2) + (L.s > 0 ? .25 : 0); }
      if (main) hand.copy(main.hand).applyMatrix4(body.matrix); 
      if (swing.i >= 0) { swing.t += dt; if (swing.t > .17) { letGo(); swing.i = -1; } }

      for (let i = 0; i < 3; i++) {
        const o = tools[i], q = things[i], c = cords[i]; c.visible = false;
        if (A.left[i]) {
          o.visible = A.state !== 'home' || wave < 9;
          if (i === held && main) { o.position.copy(hand); o.rotation.set(0, 0, a - (i === 2 ? Math.PI / 2 : 0)); }
          else {
            tmp.copy(HOME[i]); if (A.state === 'home') tmp.multiplyScalar(.6); tmp.x += .03 * Math.sin(t * .9 + i * 2); tmp.y += .04 * Math.sin(t * .7 + i); tmp.applyMatrix4(body.matrix); o.position.lerp(tmp, A.state === 'wait' && idle ? .3 : .5); o.rotation.set(.2 * Math.sin(t * .4 + i), .3 * Math.sin(t * .3 + i), REST[i] + A.rot + .12 * Math.sin(t * .5 + i * 3));
            cap.copy(BELT[i]).applyMatrix4(body.matrix); c.visible = o.visible; tmp.copy(o.position).sub(cap); const l = tmp.length(); c.scale.y = l; c.position.copy(cap).addScaledVector(tmp, .5); c.quaternion.setFromUnitVectors(d2.set(0, 1, 0), tmp.divideScalar(l || 1));
          }
        } else { o.visible = q.on; if (q.on) { o.position.set(q.x, q.y, .16); const k = dt * A.clock; o.rotation.x += q.w.x * k; o.rotation.y += q.w.y * k; o.rotation.z += q.w.z * k; } }
        const b = $('y-' + (i + 1)), off = !A.left[i] || A.state === 'home'; if (b.disabled !== off) b.disabled = off;
      }
      const show = (aim.on || aim.pull && aim.far > .2) && (A.state === 'wait' || A.state === 'fly') && haul.t < 0, sx = Math.cos(aim.a), sy = Math.sin(aim.a);
      aimer.visible = show; aimer.mat.opacity = aim.pull || A.state === 'wait' ? 1 : .55; if (show) { aimer.position.set(A.x + sx * .75, A.y + sy * .75, .3); aimer.rotation.z = aim.a - Math.PI / 2; aimer.size(.25 + u * .13); }
      back.visible = show && known; if (back.visible) { back.position.set(A.x - sx * .75, A.y - sy * .75, .3); back.rotation.z = aim.a + Math.PI / 2; back.size(.6); }
      lampRing.color.setHex(A.state === 'home' ? 0xd8ff3e : Math.sin(t * 4) > 0 ? 0xffffff : 0x7a8078); Deck.lamp(g0, tmp.set(HX + .35, HY + .1, .3), 1.15);

      const e = $('y-t1'); txt('y-t1', aim.pull && aim.far > .2 ? `Throw at ${u.toFixed(1)} m/s` : A.state === 'fly' && haul.t < 0 ? `${A.time.toFixed(1)} s` : A.state === 'wait' && !aim.on ? 'Drag to aim' : ''); tagAt.set(A.x, Math.min(A.y + 1.12, 3.6), 0); e.style.color = aim.pull ? LIME : '#fff';
      txt('y-me', f2(A.state === 'home' ? 0 : speed()) + ' m/s'); txt('y-tool', A.throws ? A.last.toFixed(1) + ' m/s' : '–'); txt('y-d', A.state === 'home' ? '0.0 m' : dist().toFixed(1) + ' m');
    },
    heat: () => A.state === 'home' ? 0 : speed() / 1.1
  });
}
