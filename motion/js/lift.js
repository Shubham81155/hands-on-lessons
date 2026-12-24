/* Lift: apparent weight, N = m(g + a). 1 unit = 1 m. The pull on the cable is given as a share of the total
   weight hanging from it, so a = g (pull - 1). The view rides with the car and the building goes past.
   Free fall, and the braking after it, are shown at one third speed. Uses Deck.jet (sled.js). */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck, { tex, grime, bake, tube, arrow, ease, STENCIL } = Deck.jet;
  const G = 9.81, MASS = 60, FLOORS = 11, STEP = 3.6, H = STEP * (FLOORS - 1), VMAX = 8, SOFT = 1.2, GUARD = 4, SAFE = .8 * G;
  const TRIP = 5, PAR = 12, LOW = 50, HIGH = 70, OK = .1, SLOW = 1 / 3;

  // --- Motion -----------------------------------------------------------------------------------
  const M = { h: 0, v: 0, a: 0, pull: 100, T: 100, brake: false, guard: false, cut: false, fell: 0, air: 0, kg: MASS };
  const trip = { from: 0, to: TRIP, t: 0, on: false, smooth: true };
  let events = [];
  function step(s) {
    const m = M;
    if (m.cut) {
      if (!m.guard && m.v < 0 && m.v * m.v / (2 * SAFE) >= m.h) { m.guard = true; events.push('grip'); }
      m.a = m.guard ? m.v * m.v / (2 * Math.max(m.h, .02)) : -G;             // the brakes aim to stop exactly at floor 1
      m.v += m.a * s; m.h += m.v * s;
      if (m.guard && (m.v > -.06 || m.h < .004)) { m.h = m.v = m.a = 0; m.cut = m.guard = false; m.pull = m.T = 100; events.push('safe'); }
    } else {
      let want = m.pull; if (Math.abs(m.v) >= VMAX && (want - 100) * m.v > 0) want = 100;
      m.T += (want - m.T) * (1 - Math.exp(-s / .09)); if (Math.abs(m.T - want) < .05) m.T = want;
      m.a = G * (m.T / 100 - 1);
      const left = m.v > 0 ? H - m.h : m.h, dir = Math.sign(m.v);
      if (!m.guard && dir && m.v * m.v / (2 * GUARD) >= left) { m.guard = true; if (Math.abs(m.v) > .8) events.push('limit'); }
      if (m.guard) {
        m.pull = m.T = 100; m.a = -dir * m.v * m.v / (2 * Math.max(left, .01));
        if (Math.abs(m.v) < .05 || left < .003) { m.h = m.h > H / 2 ? H : 0; m.v = m.a = 0; m.guard = false; }
      } else if (m.brake) {
        m.pull = m.T = 100; m.a = -dir * SOFT;
        if (Math.abs(m.v) <= SOFT * s) m.v = m.a = 0;
      } else if (m.T === 100 && Math.abs(m.v) < .03) m.v = 0;
      if (m.v === 0 && (m.h <= 0 && m.a < 0 || m.h >= H && m.a > 0)) m.a = 0;
      m.v += m.a * s; m.h = clamp(m.h + m.v * s, 0, H);
    }
    // The person leaves the scale in free fall and settles back when the brakes bite.
    const ge = G + m.a; float(s, ge); m.kg = loose[0].y > .004 ? 0 : MASS * ge / G;
    if (m.v !== 0 || trip.on) {
      trip.on = true; trip.t += s; if (m.kg < LOW - .3 || m.kg > HIGH + .3) trip.smooth = false;
      if (m.v === 0) {
        if (Math.abs(m.h - trip.to * STEP) <= OK && !trip.bad) { trip.on = false; events.push('arrive'); }
        else if (Math.abs(m.h - trip.from * STEP) <= OK) Object.assign(trip, { on: false, t: 0, smooth: true });
      }
    }
  }
  // Things that are not tied down: person, cup, coffee (above the cup), apple. y is height above where each rests.
  const loose = [.1, .17, .15, .24].map((kick, i) => ({ y: 0, v: 0, kick, top: [.35, .75, .3, .9][i], hit: 0 }));
  function float(s, ge) {
    for (const o of loose) {
      if (ge < .5) { if (!o.y && !o.v) o.v = o.kick; if (o.y > o.top) o.v = Math.min(o.v, 0); }
      if (o.y > 0 || o.v > 0) { o.v -= ge * s; o.y += o.v * s; if (o.y <= 0) { o.hit = -o.v; o.y = o.v = 0; } }
    }
  }
  function call(from, to) { Object.assign(trip, { from, to, t: 0, on: false, smooth: true, bad: false }); light?.(); }
  function restart() {
    Object.assign(M, { h: 0, v: 0, a: 0, pull: 100, T: 100, brake: false, guard: false, cut: false, kg: MASS });
    for (const o of loose) o.y = o.v = 0; events = []; hold = steady = 0; call(0, TRIP); open = 0; openAt = -1; msg = 'start'; slider?.set(100);
  }

  // --- Building ---------------------------------------------------------------------------------
  const Y0 = -1.36, DOOR = 1.32, planes = [new THREE.Plane(), new THREE.Plane()], floors = [];
  let light, slider, build, car, dummy, needle, lampMat, person, cup, blob, coffee, apple, spring, bob, cw, cwRope, ropes, upper, wheel, spark, pushA, pullA, mini, msg = 'start', hold = 0, steady = 0, open = 0, openAt = -1, half = 2.9, held = false, rate = 1, needleK = 60, needleV = 0, ropeUp = 0, cutAge = 9;
  const V3 = (...a) => new THREE.Vector3(...a), tagAt = [V3(), V3(), V3()], tags = [];
  const HUES = ['#2f6f8f', '#8a5a34', '#4b6b46', '#7a4460', '#3f5a92', '#8d7a35', '#2f7470', '#83503f', '#5a4f86', '#4d6f35', '#8a3f45'];
  const say = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };

  function buildFloor(first, m) {
    const f = new THREE.Group(), box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
    part(f, box(2.95, .24, 2.35), m.slab, 2.83, -.14, -.12); part(f, box(2.95, .03, 2.35), m.wood, 2.83, -.015, -.12);
    part(f, box(2.95, .05, .03), m.steel, 2.83, -.025, 1.065);
    part(f, box(.1, STEP - .28, .16), m.steel, 4.2, STEP / 2 - .14, -1.1);
    part(f, box(.08, STEP - .26, .42), m.white, DOOR, STEP / 2 - .13, -1.09);                      // door jamb, lintel
    part(f, box(.08, 1.08, 2.0), m.white, DOOR, 2.78, -.02); part(f, box(.1, .07, 1.95), m.steel, DOOR, 2.22, -.02); part(f, box(.12, .03, 1.95), m.steel, DOOR, -.01, -.02);
    // Bench, plant, picture rail
    for (const z of [-.98, -.84, -.7]) part(f, box(.95, .045, .11), m.oak, 3.35, .45, z);
    for (const x of [2.97, 3.73]) { tube(f, [x, .43, -1], [x, .01, -1.02], .02, m.dark, 8); tube(f, [x, .43, -.68], [x, .01, -.66], .02, m.dark, 8); tube(f, [x, .42, -1], [x, .42, -.68], .02, m.dark, 8); }
    const pot = part(f, new THREE.LatheGeometry([[0, 0], [.12, 0], [.17, .3], [.185, .31], [.185, .34], [.155, .34], [.15, .3], [0, .3]].map(p => new THREE.Vector2(...p)), 28), m.pot, 2.05, 0, -.8);
    const leaf = new THREE.SphereGeometry(1, 10, 8); leaf.scale(.045, .3, .012); leaf.translate(0, .3, 0);
    for (let i = 0; i < 17; i++) { const l = part(f, leaf, i % 3 ? m.leaf : m.leaf2, 2.05, .3, -.8); l.rotation.set(.25 + (i % 4) * .22, i * 2.4, 0, 'YXZ'); l.scale.setScalar(.8 + (i % 5) * .11); }
    part(f, rod(.012, .75, 6), m.dark, 2.8, 2.95, -.2);
    part(f, new THREE.LatheGeometry([[.03, .2], [.06, .18], [.2, .02], [.21, 0], [.19, 0], [.05, .16]].map(p => new THREE.Vector2(...p)), 32), m.dark, 2.8, 2.4, -.2);
    // Rail brackets and shaft lights: these are what you see rushing past
    for (const y of [.3, 1.5, 2.7]) for (const x of [-.72, .72]) { part(f, box(.26, .1, .12), m.dark, x, y, -1.2); for (const k of [-.09, .09]) part(f, rod(.018, .04, 6), m.steel, x + k, y, -1.13).rotation.x = Math.PI / 2; }
    part(f, box(.1, STEP, .1), m.steel, -2.0, STEP / 2 - .26, .95);
    bake(f); return f;
  }
  function building(g) {
    build = new THREE.Group(); g.add(build);
    const m = { slab: paint(0x8d9299, .8), wood: paint(0x9a6b42, .5), oak: paint(0xb98352, .5), steel: metal(0xb9c0c8, .32), dark: paint(0x23262b, .5), white: paint(0xd9dcde, .6), pot: paint(0xc9653f, .7), leaf: paint(0x3f8f4c, .6), leaf2: paint(0x69b259, .6) };
    const conc = tex(512, 640, (c, w, h) => {
      c.fillStyle = '#7f858c'; c.fillRect(0, 0, w, h); grime(c, w, h, 160, .16);
      c.strokeStyle = 'rgba(20,22,26,.5)'; c.lineWidth = 4; for (const y of [2, h / 3, h * 2 / 3]) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); } c.beginPath(); c.moveTo(w / 2, 0); c.lineTo(w / 2, h); c.stroke();
      c.fillStyle = 'rgba(20,22,26,.45)'; for (let i = 0; i < 4; i++) for (let j = 0; j < 6; j++) { c.beginPath(); c.arc((i + .5) * w / 4, (j + .5) * h / 6, 4, 0, 7); c.fill(); }
    });
    const wall = new THREE.MeshStandardMaterial({ map: conc, roughness: .9 }), back = new THREE.BoxGeometry(3.36, STEP, .1), side = new THREE.BoxGeometry(.1, STEP, 1.4), panel = new THREE.PlaneGeometry(2.9, STEP - .26), bulb = new THREE.SphereGeometry(.09, 20, 14), doorG = new THREE.BoxGeometry(.035, 2.12, 1.02), btn = rod(.045, .03, 20), sign = new THREE.PlaneGeometry(.34, .34);
    const doorM = new THREE.MeshStandardMaterial({ color: 0xbfe2ee, transparent: true, opacity: .34, roughness: .08, metalness: 0, envMap: Deck.env, envMapIntensity: 1.6, depthWrite: false });
    const base = buildFloor(0, m);
    for (let i = 0; i < FLOORS; i++) {
      const f = i ? base.clone() : base; f.position.y = i * STEP; build.add(f);
      part(f, back, wall, -.36, STEP / 2 - .26, -1.31); part(f, side, wall, -2.03, STEP / 2 - .26, -.6);
      const t = tex(512, 588, (c, w, h) => {
        c.fillStyle = HUES[i]; c.fillRect(0, 0, w, h); grime(c, w, h, 60, .07);
        c.fillStyle = 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(w * .7, h * .42, 210, 0, 7); c.fill();
        c.fillStyle = 'rgba(255,255,255,.92)'; c.font = `800 280px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(i + 1, w * .66, h * .42);
        c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, h - 26, w, 26);
      });
      const pm = new THREE.MeshStandardMaterial({ map: t, roughness: .8, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .1 });
      const p = new THREE.Mesh(panel, pm); p.position.set(2.8, (STEP - .26) / 2, -1.24); p.receiveShadow = true; f.add(p);
      const bm = new THREE.MeshStandardMaterial({ color: 0xfff1d6, emissive: 0xffe2ae, emissiveIntensity: .35 }), b = part(f, bulb, bm, 2.8, 2.38, -.2); b.castShadow = false;
      const call = part(f, btn, bm, 1.62, 1.15, -1.2); call.rotation.x = Math.PI / 2;
      const door = part(f, doorG, doorM, DOOR + .055, 1.09, 0); door.castShadow = false; for (const z of [-.5, .5]) part(door, new THREE.BoxGeometry(.05, 2.12, .035), m.steel, 0, 0, z); for (const y of [-1.04, 1.04]) part(door, new THREE.BoxGeometry(.05, .04, 1.02), m.steel, 0, y, 0);
      floors.push({ g: f, pm, bm, door });
    }
    // Guide rails, pit with its springs, winding wheel
    const top = H + 4.6, railG = new THREE.ExtrudeGeometry(new THREE.Shape([[-.07, 0], [.07, 0], [.07, .02], [.012, .02], [.012, .1], [-.012, .1], [-.012, .02], [-.07, .02]].map(p => new THREE.Vector2(...p))), { depth: top + 1.7, bevelEnabled: false });
    for (const x of [-.72, .72]) { const r = part(build, railG, metal(0xcfd5dc, .22), x, top, -1.16); r.rotation.x = Math.PI / 2; }
    part(build, new THREE.BoxGeometry(6.4, 1, 2.5), m.slab, 1.1, -2.2, -.1); part(build, new THREE.BoxGeometry(2.95, 1.45, 2.35), wall, 2.83, -.98, -.12); part(build, side, wall, -2.03, -1.9, -.6); part(build, back, wall, -.36, -2.06, -1.31);
    for (const x of [-.5, .6]) { const pts = []; for (let i = 0; i <= 140; i++) { const a = i / 140 * 6 * 6.283; pts.push(V3(Math.cos(a) * .16, i / 140 * .75, Math.sin(a) * .16)); } part(build, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, .028, 8), paint(0xe2b53a, .4), x, -1.7, -.1); part(build, rod(.22, .06), m.dark, x, -.93, -.1); }
    const hy = H + 3.68, R = .775;
    wheel = new THREE.Group(); wheel.position.set(-R, hy, -.1); build.add(wheel);
    const lie = o => { o.rotation.x = Math.PI / 2; return o; }, red = paint(0xb8392e, .4);
    lie(part(wheel, ring(R - .13, R + .05, .1, 72), red)); for (const z of [-.12, .12]) lie(part(wheel, ring(R - .15, R + .12, .06, 72), red, 0, 0, z)); lie(part(wheel, rod(.13, .5), m.steel));
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283, s = part(wheel, new THREE.BoxGeometry(R - .16, .09, .09), red, Math.cos(a) * R * .48, Math.sin(a) * R * .48, 0); s.rotation.z = a; }
    bake(wheel); part(build, new THREE.BoxGeometry(3.5, .2, .16), m.steel, -.4, hy - .12, -.62); part(build, new THREE.BoxGeometry(3.5, .2, .16), m.steel, -.4, hy - .12, .42);
    lie(part(build, rod(.3, .5), paint(0x3a6ea5, .4), -R, hy, -.95));
    part(build, back, wall, -.36, H + STEP * 1.5 - .26, -1.31); part(build, side, wall, -2.03, H + STEP * 1.5 - .26, -.6);
    // Counterweight: steel plates in a frame
    cw = new THREE.Group(); build.add(cw); const iron = paint(0x5b626b, .5), stripe = paint(0xe2b53a, .45);
    for (let i = 0; i < 9; i++) part(cw, new THREE.BoxGeometry(.5, .145, .5), i === 8 || !i ? stripe : iron, -1.55, .1 + i * .155, -.1);
    for (const x of [-1.83, -1.27]) part(cw, new THREE.BoxGeometry(.05, 1.6, .1), m.steel, x, .75, -.1); part(cw, new THREE.BoxGeometry(.62, .09, .14), m.steel, -1.55, 1.56, -.1);
    bake(cw);
    cwRope = part(build, rod(.028, 1, 10), metal(0x8a9098, .4), -1.55, 0, -.1); cwRope.castShadow = false;
    return m;
  }

  // --- Lift car and what is in it --------------------------------------------------------------
  const X = .16, SC = .13;                                                         // person's place; height of the scale's top
  function lift(g, m) {
    car = new THREE.Group(); car.position.y = Y0; g.add(car);
    const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), steel = m.steel, fixed = new THREE.Group(); car.add(fixed);
    const cx = .08, W = 2.1, D = 1.66, HI = 2.42;
    part(fixed, box(W, .1, D), m.dark, cx, -.06, -.12); part(fixed, box(W - .1, .02, D - .1), paint(0x4a4f57, .8), cx, -.005, -.12);
    part(fixed, box(W, .1, D), steel, cx, HI + .05, -.12); part(fixed, box(W + .06, .16, .16), m.dark, cx, HI + .18, -.12); part(fixed, box(W + .06, .14, .16), m.dark, cx, -.18, -.12);
    for (const x of [cx - W / 2 + .025, cx + W / 2 - .025]) for (const z of [-.12 - D / 2 + .025, -.12 + D / 2 - .025]) part(fixed, box(.05, HI, .05), steel, x, HI / 2, z);
    for (const x of [-.72, .72]) for (const y of [.02, HI]) { part(fixed, box(.2, .26, .14), m.dark, x, y, -1.03); part(fixed, box(.06, .2, .1), paint(0xc8392e, .4), x + .09, y, -1.06); }     // safety jaws on the rails
    tube(fixed, [cx - W / 2 + .1, .95, -.86], [cx + W / 2 - .1, .95, -.86], .022, steel); for (const x of [-.8, .1, 1]) tube(fixed, [x, .95, -.86], [x, .95, -.93], .014, steel, 8);
    lampMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff3dc, emissiveIntensity: .9 }); part(fixed, box(1.1, .03, .5), lampMat, cx, HI - .015, -.12).castShadow = false;
    const pane = new THREE.MeshStandardMaterial({ color: 0xcfeaf5, transparent: true, opacity: .13, roughness: .05, envMap: Deck.env, envMapIntensity: 1.8, depthWrite: false, side: THREE.DoubleSide });
    for (const [w, h, x, z, r] of [[W - .1, HI, cx, -.12 - D / 2 + .02, 0], [D - .1, HI, cx - W / 2 + .02, -.12, 1], [W - .1, .85, cx, -.12 + D / 2 - .02, 0]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), pane); p.position.set(x, h / 2, z); p.rotation.y = r * Math.PI / 2; car.add(p); }
    part(fixed, box(W - .1, .03, .035), steel, cx, .86, -.12 + D / 2 - .02);
    // Table
    part(fixed, rod(.2, .025, 40), m.oak, .84, .74, .2); part(fixed, rod(.022, .74, 14), steel, .84, .37, .2); part(fixed, rod(.14, .02, 32), m.dark, .84, .012, .2);
    // Scale: a platform, and a dial big enough to read
    const cream = paint(0xe9e4d6, .4);
    part(fixed, box(.56, .06, .46), m.dark, X, .035, .02); part(fixed, box(.6, .05, .5), cream, X, .1, .02); part(fixed, box(.5, .012, .4), paint(0x2b2e33, .9), X, .128, .02);
    tube(fixed, [X - .28, .06, .1], [-.55, .06, .12], .035, cream); part(fixed, rod(.05, 1.02, 20), cream, -.55, .55, .12); part(fixed, rod(.13, .05, 30), cream, -.55, .03, .12);
    const hd = new THREE.Group(); hd.position.set(-.55, 1.32, .14); hd.rotation.set(-.06, .2, 0); car.add(hd);
    const drum = part(hd, rod(.345, .12, 64), cream); drum.rotation.x = Math.PI / 2; const rim = part(hd, ring(.32, .36, .05, 64), metal(0xd7a94a, .25), 0, 0, .06); rim.rotation.x = Math.PI / 2;
    const face = new THREE.Mesh(new THREE.CircleGeometry(.325, 64), new THREE.MeshBasicMaterial({ map: tex(512, 512, c => {
      c.fillStyle = '#fbfaf4'; c.fillRect(0, 0, 512, 512); c.translate(256, 256); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.strokeStyle = '#9ccb14'; c.lineWidth = 16; c.beginPath(); c.arc(0, 0, 236, ang(LOW) - Math.PI / 2, ang(HIGH) - Math.PI / 2); c.stroke();
      for (let k = 0; k <= 120; k += 2) { const a = ang(k), L = k % 10 ? 14 : 34; c.save(); c.rotate(a); c.fillStyle = '#17191d'; c.fillRect(-(k % 10 ? 1.5 : 3.5), -226, k % 10 ? 3 : 7, L); c.restore(); if (k % 20 === 0) { c.fillStyle = '#17191d'; c.font = '800 54px Archivo, Arial, sans-serif'; c.fillText(k, Math.sin(a) * 158, -Math.cos(a) * 158); } }
      c.font = '700 40px Archivo, Arial, sans-serif'; c.fillText('kg', 0, 96);
    }) })); face.position.z = .064; hd.add(face);
    needle = new THREE.Group(); needle.position.z = .078; hd.add(needle); const nm = paint(0xd4261c, .4);
    const nd = part(needle, new THREE.ConeGeometry(.02, .27, 4), nm, 0, .115, 0); nd.scale.z = .3; part(needle, box(.018, .1, .008), nm, 0, -.05, 0); const hub = part(needle, rod(.03, .02, 24), m.dark); hub.rotation.x = Math.PI / 2;
    bake(fixed);

    // Loose things
    const china = paint(0xf4f1ea, .25), brown = paint(0x4b2714, .12);
    cup = new THREE.Group(); car.add(cup); part(cup, new THREE.LatheGeometry([[0, 0], [.035, 0], [.045, .012], [.058, .1], [.054, .1], [.042, .016], [0, .014]].map(p => new THREE.Vector2(...p)), 36), china).material.side = THREE.DoubleSide;
    const ear = part(cup, new THREE.TorusGeometry(.027, .007, 10, 24, 4), china, .058, .055, 0); ear.rotation.z = -2; part(cup, ring(.0555, .0575, .02, 36), paint(0xc8f020, .4), 0, .07, 0); cup.scale.setScalar(1.5);
    coffee = part(cup, rod(.05, .004, 32), brown, 0, .085, 0); blob = part(car, new THREE.IcosahedronGeometry(.062, 4), brown); blob.visible = false;
    apple = new THREE.Group(); car.add(apple); part(apple, new THREE.LatheGeometry([[0, .012], [.02, 0], [.045, .012], [.056, .045], [.05, .08], [.025, .093], [0, .08]].map(p => new THREE.Vector2(...p)), 28), paint(0xc52a22, .25)); part(apple, rod(.004, .035, 6), m.dark, .004, .1, 0).rotation.z = -.3; apple.scale.setScalar(1.25);
    // Brass weight on a spring: its stretch follows the same m(g + a)
    const pts = []; for (let i = 0; i <= 260; i++) { const a = i / 260 * 13 * 6.283; pts.push(V3(Math.cos(a) * .045, -i / 260, Math.sin(a) * .045)); }
    spring = part(car, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 420, .0075, 6), metal(0xd5dae0, .25), .84, HI, -.45); spring.castShadow = false;
    bob = new THREE.Group(); car.add(bob); const brass = metal(0xd9a441, .22); part(bob, new THREE.LatheGeometry([[0, 0], [.07, 0], [.085, .015], [.085, .15], [.07, .17], [.025, .18], [.02, .2], [.03, .215], [.02, .235], [0, .24]].map(p => new THREE.Vector2(...p)), 36), brass, .84, -.24, -.45);

    // Ropes and the handle you drag
    ropes = new THREE.Group(); car.add(ropes); const wire = metal(0x9aa1a9, .4); for (const x of [-.045, -.015, .015, .045]) part(ropes, rod(.011, 1, 8), wire, x, .5, 0).castShadow = false; ropes.position.set(0, HI + .26, -.1);
    upper = ropes.clone(); build.add(upper);
    const grip = new THREE.Group(); car.add(grip); grip.position.set(0, 3.12, -.1); const lime = new THREE.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: .35, roughness: .4 });
    part(grip, rod(.075, .3, 24), m.dark); const bar = part(grip, new THREE.CapsuleGeometry(.06, .5, 8, 20), lime); bar.rotation.z = Math.PI / 2;
    for (const s of [-1, 1]) { const c = part(grip, new THREE.ConeGeometry(.09, .13, 24), lime, 0, s * .23, 0); if (s < 0) c.rotation.z = Math.PI; }
    car.grip = grip; person = figure(car, m);
  }
  const ang = kg => (kg - 60) / 60 * 2.5;                                            // dial angle, 60 kg straight up

  // A crash-test dummy with working joints
  function figure(g, m) {
    const skin = paint(0xf0b23c, .42), joint = paint(0x26292e, .5), p = new THREE.Group(); g.add(p);
    const limb = (to, r1, r2, L) => { const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r2 * Math.sin(a), -L + r2 * .2 - r2 * Math.cos(a) * .8)); } for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2; pts.push(new THREE.Vector2(r1 * Math.cos(a), -r1 * .3 + r1 * Math.sin(a) * .8)); } return part(to, new THREE.LatheGeometry(pts, 24), skin); };
    const ball = (to, r, x, y, z) => part(to, new THREE.SphereGeometry(r, 24, 18), joint, x, y, z), hub = (x, y, to) => { const q = new THREE.Group(); q.position.set(x, y, 0); to.add(q); return q; };
    const lathe = pts => new THREE.LatheGeometry(new THREE.CatmullRomCurve3(pts.map(q => V3(q[0], q[1], 0))).getPoints(28).map(q => new THREE.Vector2(Math.max(0, q.x), q.y)), 36);
    p.body = new THREE.Group(); p.add(p.body);
    const pel = part(p.body, lathe([[0, -.09], [.1, -.07], [.145, 0], [.135, .08], [.09, .11], [0, .115]]), skin); pel.scale.z = .72;
    ball(p.body, .085, 0, .15, 0).scale.set(1.1, .8, .8);
    const chest = part(p.body, lathe([[0, .17], [.1, .18], [.135, .26], [.17, .42], [.165, .52], [.09, .58], [0, .59]]), skin); chest.scale.z = .66;
    const quad = tex(128, 128, (c, w) => { c.fillStyle = '#f6f4ea'; c.beginPath(); c.arc(64, 64, 63, 0, 7); c.fill(); c.fillStyle = '#17191d'; for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(64, 64); c.arc(64, 64, 58, a, a + Math.PI / 2); c.fill(); } });
    const badge = (to, r, x, y, z, ry = 0) => { const b = new THREE.Mesh(new THREE.CircleGeometry(r, 32), new THREE.MeshStandardMaterial({ map: quad, transparent: true, roughness: .5 })); b.position.set(x, y, z); b.rotation.y = ry; to.add(b); return b; };
    badge(p.body, .062, 0, .42, .118).rotation.x = -.06;
    part(p.body, rod(.045, .1, 20), joint, 0, .62, 0);
    p.head = hub(0, .67, p.body); const hd = part(p.head, lathe([[0, -.02], [.05, -.01], [.078, .04], [.1, .12], [.098, .19], [.06, .245], [0, .26]]), skin); hd.scale.z = 1.12;
    for (const s of [-1, 1]) { const e = part(p.head, new THREE.SphereGeometry(.013, 14, 10), joint, s * .036, .135, .104); e.scale.set(1, 1.35, .5); part(p.head, rod(.028, .014, 20), joint, s * .1, .125, 0).rotation.z = Math.PI / 2; }
    const smile = part(p.head, new THREE.TorusGeometry(.034, .0055, 8, 24, 2.2), joint, 0, .092, .103); smile.rotation.z = Math.PI + .47; part(p.head, new THREE.SphereGeometry(.015, 14, 10), skin, 0, .11, .114);
    p.arms = [-1, 1].map(s => { const a = hub(s * .195, .5, p.body); ball(a, .058, 0, 0, 0); limb(a, .05, .04, .28); const f = hub(0, -.29, a); ball(f, .043, 0, 0, 0); limb(f, .04, .03, .24); const h = part(f, new THREE.SphereGeometry(1, 18, 14), skin, 0, -.29, 0); h.scale.set(.026, .06, .042); return { a, f, s }; });
    p.legs = [-1, 1].map(s => { const a = hub(s * .085, 0, p.body); ball(a, .075, 0, -.02, 0); limb(a, .073, .055, .42); const f = hub(0, -.43, a); ball(f, .056, 0, 0, 0); limb(f, .053, .038, .38); const t = hub(0, -.42, f); ball(t, .036, 0, 0, 0); const shoe = part(t, new THREE.SphereGeometry(1, 22, 14), joint, 0, -.035, .05); shoe.scale.set(.048, .043, .125); return { a, f, t, s }; });
    return p;
  }
  let bend = .02, loft = 0;
  function pose(dt, t, ge) {
    const p = person, up = loose[0].y > .004, k = 1 - Math.exp(-dt * 9);
    bend = lerp(bend, up ? .07 : clamp(.012 + (ge / G - .75) * .07, .004, .12), k); loft = lerp(loft, up ? 1 : 0, 1 - Math.exp(-dt * 3.2));
    const hip = .078 + .85 - bend, D = hip - .078, a = Math.acos(clamp((.43 * .43 + D * D - .42 * .42) / (.86 * D), -1, 1)), b = Math.acos(clamp((.42 * .42 + D * D - .43 * .43) / (.84 * D), -1, 1));
    p.position.set(X, SC + loose[0].y, .02); p.body.position.y = hip; p.rotation.set(0, .18, 0);
    p.body.rotation.set(.02 * Math.sin(t * .9) * loft - loft * .05, 0, loft * .09 * Math.sin(t * .7));
    p.head.rotation.set(.05 - loft * .25 + (bend - .02) * 1.2, .12 * Math.sin(t * .5), .03 * Math.sin(t * .8));
    for (const q of p.legs) { const w = loft * .3 * Math.sin(t * 1.1 + q.s); q.a.rotation.set(-a - loft * .25 + w * .4, 0, q.s * (.03 + loft * .16)); q.f.rotation.x = a + b + loft * .45; q.t.rotation.x = -b + loft * .3; }
    for (const q of p.arms) { q.a.rotation.set(-.08 - loft * .35 + loft * .15 * Math.sin(t * 1.3 + q.s), 0, q.s * (.17 + loft * 1.05 + .1 * loft * Math.sin(t * .9 + q.s * 2))); q.f.rotation.set(-.22 - loft * .35, 0, q.s * loft * .35); }
  }

  // Scale model of the whole shaft, so the wheel and counterweight are always in sight
  function model(g, m) {
    mini = new THREE.Group(); mini.position.x = 5.05; g.add(mini);
    const S = 4.05 / H, y0 = -2.3, lie = o => { o.rotation.x = Math.PI / 2; return o; }, brass = metal(0xd9a441, .25), wire = metal(0xc9ced4, .3);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(.95, 4.65), new THREE.MeshStandardMaterial({ roughness: .5, envMap: Deck.env, envMapIntensity: .5, map: tex(196, 960, (c, w, h) => {
      c.fillStyle = '#1b1e23'; c.fillRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 4; c.strokeRect(6, 6, w - 12, h - 12);
      c.fillStyle = '#fff'; c.font = '700 38px Archivo, Arial, sans-serif'; c.textAlign = 'right'; c.textBaseline = 'middle';
      for (let i = 0; i < FLOORS; i++) { const y = h - (.3 + i * STEP * S) / 4.65 * h; c.fillText(i + 1, w - 20, y); c.fillRect(w * .46, y - 2, w * .16, 4); }
    }) })); plate.position.set(0, y0 + 4.65 / 2 - .3, -.1); mini.add(plate); part(mini, new THREE.BoxGeometry(1.02, 4.72, .06), m.dark, 0, y0 + 4.65 / 2 - .3, -.14);
    mini.car = part(mini, new THREE.BoxGeometry(.2, .2, .14), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .3 }), -.06, 0, 0); mini.cw = part(mini, new THREE.BoxGeometry(.1, .24, .12), m.dark.clone(), -.33, 0, 0); mini.cw.material.color.set(0x9098a2);
    mini.w = new THREE.Group(); mini.w.position.set(-.195, y0 + 4.05 + .5, 0); mini.add(mini.w); lie(part(mini.w, ring(.09, .15, .07, 40), brass)); for (let i = 0; i < 3; i++) part(mini.w, new THREE.BoxGeometry(.22, .025, .03), brass).rotation.z = i * 1.047;
    mini.r = [-.06, -.33].map(x => { const r = part(mini, rod(.008, 1, 6), wire, x, 0, 0); r.castShadow = false; return r; });
    mini.goal = part(mini, new THREE.ConeGeometry(.075, .16, 20), new THREE.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: .5 }), .58, 0, 0); mini.goal.rotation.z = Math.PI / 2;
    mini.y = h => y0 + h * S; mini.top = y0 + 4.55;
  }

  // --- Reading against time --------------------------------------------------------------------
  const PN = 300, trace = new Float32Array(PN).fill(MASS); let ti = 0, tacc = 0;
  function graph() {
    const { c, w, h } = Deck.plot('i-plot'), L = 30, Y = kg => h - 6 - kg / 122 * (h - 12), stars = Deck.stars('lift');
    c.fillStyle = 'rgba(216,255,62,.2)'; if (stars === 0) c.fillRect(L, Y(77), w - L, Y(73) - Y(77)); else c.fillRect(L, Y(HIGH), w - L, Y(LOW) - Y(HIGH));
    c.fillStyle = 'rgba(255,255,255,.85)'; c.textAlign = 'right'; c.textBaseline = 'middle'; c.strokeStyle = 'rgba(255,255,255,.25)'; c.lineWidth = 1;
    for (const k of [0, 60, 120]) { c.fillText(k, L - 6, clamp(Y(k), 8, h - 8)); c.beginPath(); c.moveTo(L, Y(k)); c.lineTo(w, Y(k)); c.stroke(); }
    c.strokeStyle = '#fff'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i < PN; i++) { const x = L + i / (PN - 1) * (w - L - 4), y = Y(Math.min(122, trace[(ti + i) % PN])); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
    c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText('kg on the scale, last 10 s', L + 6, Y(120) + 4);
  }

  // --- Controls ---------------------------------------------------------------------------------
  const setPull = p => { if (M.cut) return; M.brake = false; M.pull = clamp(p, 50, 150); if (M.pull !== 100) msg = ''; slider.set(Math.round(M.pull)); };
  const brake = on => { if (M.cut || !!on === M.brake) return; M.brake = on; if (on) { M.pull = 100; slider.set(100); msg = 'brake'; if (Math.abs(M.v) > .1) Deck.sound('tick', .8); } };
  function cut() {
    if (M.cut) return; if (M.h < 2 * STEP) { msg = 'low'; return; }
    Object.assign(M, { cut: true, guard: false, brake: false, pull: 100 }); slider.set(100); trip.on = true; trip.smooth = false; trip.bad = true; msg = 'fall'; cutAge = 0; ropeUp = 0; Deck.sound('steel', 1); Deck.sound('whoosh', .7);
  }
  const TEXT = {
    start: 'At rest. The floor pushes up exactly as hard as gravity pulls down.', brake: 'Brake on, slowing gently.', low: 'Too low to fall safely. Go up to floor 3 or higher first.',
    fall: 'Cable cut. Everything falls together, so nothing presses on the scale. Shown at a third of real speed.', grip: 'The safety jaws grip the rails. Slowing down needs a big push from the floor.',
    safe: 'Stopped safely at floor 1. A new cable is fitted.', limit: 'End of the shaft ahead. The lift slows itself.'
  };
  function words() {
    if (M.cut) return TEXT[M.guard ? 'grip' : 'fall'];
    if (M.guard) return TEXT.limit; if (msg && (TEXT[msg] && (msg !== 'brake' || M.v))) return TEXT[msg];
    if (msg && !TEXT[msg]) return msg;
    if (Math.abs(M.a) < .05) return !M.v ? 'Stopped. The two forces balance.' : Math.abs(M.v) >= VMAX - .1 ? 'Top speed, held steady. The forces balance, so the reading is normal.' : 'Steady speed. The forces balance, just as they do at rest.';
    const up = M.a > 0; return M.v * M.a >= 0 ? (up ? 'Speeding up on the way up. The floor pushes harder than gravity.' : 'Speeding up on the way down. The floor pushes less than gravity.') : up ? 'Going down but slowing. The floor pushes harder than gravity.' : 'Going up but slowing. The floor pushes less than gravity.';
  }
  function handle(e) {
    if (e === 'arrive') {
      const f = trip.to, t = trip.t, level = Math.abs(M.h - f * STEP) * 100;
      Deck.score('lift', t); Deck.award('lift', trip.smooth && t <= PAR ? 3 : 2);
      msg = `Floor ${f + 1}, ${level.toFixed(0)} cm off level, in ${t.toFixed(1)} s. ${trip.smooth ? 'A smooth ride.' : 'The scale left the 50 to 70 kg band.'}`;
      Deck.sound('right'); openAt = f; open = 2.6; call(f, f === 5 ? (Math.random() < .5 ? 0 : 10) : 5); M.pull = M.T = 100; slider.set(100);
    }
    if (e === 'grip') Deck.sound('steel', 1);
    if (e === 'safe') { Deck.sound('thud', .3); msg = 'safe'; call(0, TRIP); cutAge = 9; }
    if (e === 'limit') Deck.sound('tick', 1);
  }
  Deck.lift = { M, trip, loose, step, call, STEP, get events() { return events; }, clear() { events = []; }, setPull: p => setPull(p), brake: b => brake(b) };

  const OX = 1.75, inv = new THREE.Vector3(), self = {
    id: 'lift', w: 7.9, h: 6, tilt: [.1, -.24], tags,
    goal: 'Hold the scale at 75 kg for a second.',
    more: ['Stop within 10 cm of the lit floor.', 'Do it in 12 s with the scale always 50 to 70 kg.'],
    best: { show: v => v.toFixed(1) + ' s', low: true },
    ask: { q: 'The lift is going up at a steady speed. What does the scale read?', a: ['More than at rest', 'The same as at rest', 'Less than at rest'], right: 1, why: 'At steady speed nothing is speeding up, so the floor only has to match gravity.' },
    init(g) {
      Deck.renderer.localClippingEnabled = true;
      const g0 = g; g = new THREE.Group(); g.position.x = -OX; g0.add(g); const m = building(g); lift(g, m); model(g, m); spark = new Deck.Fire(g, 90);
      pullA = arrow(g, 0xffffff, .04); pullA.rotation.z = Math.PI; pushA = arrow(g, LIME, .04);
      const plain = tex(4, 4, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); });      // same features everywhere, so few shaders to compile
      g.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial) for (const q of [].concat(o.material)) { q.clippingPlanes = planes; if (q.isMeshStandardMaterial) { q.map ||= plain; q.side = THREE.DoubleSide; } } });
      ['i-t1', 'i-t2', 'i-t3'].forEach((id, i) => { tags.push({ el: $(id), at: tagAt[i] }); $(id).style.textShadow = '0 0 5px #14161a, 0 1px 3px #14161a'; }); $('i-t2').style.color = LIME;
      light = () => floors.forEach((f, i) => { const on = i === trip.to; f.bm.emissive.set(on ? LIME : '#ffe2ae'); f.bm.color.set(on ? LIME : '#fff1d6'); f.bm.emissiveIntensity = on ? 1 : .35; f.pm.emissiveIntensity = on ? .45 : .06; f.pm.color.setScalar(on ? 1 : .72); });
      slider = Deck.range('i-f', v => { if (!M.cut) { if (v !== Math.round(M.pull)) { M.brake = false; M.pull = v; msg = ''; } } return v + '% of the weight'; });
      Deck.click('i-cut', cut); Deck.click('i-reset', restart);
      const b = $('i-stop'); b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} Deck.wake(); brake(true); });
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(k, () => brake(false));
      b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); Deck.wake(); brake(true); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') brake(false); });
      restart();
    },
    grab(e) { const p = e.at(0), x = p.x + OX; if (M.cut || x < -1.2 || x > 1.25 || p.y < Y0 - .3) return false; held = true; return true; },
    drag(e) { if (held && Math.abs(e.uy) > .03) setPull(100 + e.uy * 28); },
    drop() { held = false; if (!M.cut) { M.pull = 100; slider.set(100); } },
    keys(k, down) {
      if (k === 'ArrowUp' || k === 'ArrowDown') { setPull(down ? k === 'ArrowUp' ? 120 : 80 : 100); return true; }
      if (k === 'b' || k === 'B') { brake(down); return true; }
    },
    step(dt, t) {
      const slot = $('i-t1').parentNode, wide = slot.clientWidth / Math.max(1, slot.clientHeight - 46), px = Math.min(slot.clientWidth / self.w, (slot.clientHeight - 46) / self.h);
      self.h = wide > 1.45 ? 4.9 : 6; half = clamp((slot.clientHeight - 46) / px / 2 - .1, 2, 3.32);
      rate = M.cut ? SLOW : lerp(rate, 1, 1 - Math.exp(-dt * 5)); const ds = dt * rate, n = 6;
      for (let i = 0; i < n && ds; i++) step(ds / n);
      while (events.length) handle(events.shift());
      if (M.cut || M.v || held) Deck.wake(.5);

      // First star: hold 75 kg. Then the answer to the question: a steady climb.
      hold = Math.abs(M.kg - 75) < 2 ? hold + ds : 0; if (hold > .8) Deck.award('lift', 1);
      steady = M.v > 1 && Math.abs(M.a) < .05 && !M.cut ? steady + ds : 0; if (steady > .5) Deck.reveal('lift');
      tacc += ds; while (tacc > 1 / 30) { tacc -= 1 / 30; trace[ti] = M.kg; ti = (ti + 1) % PN; }

      // Building past the car
      const h = M.h; build.position.y = Y0 - h; planes[0].set(inv.set(0, 1, 0), half); planes[1].set(inv.set(0, -1, 0), half);
      build.parent.updateWorldMatrix(false, false); for (const p of planes) p.applyMatrix4(build.parent.matrixWorld);
      open = Math.max(0, open - dt); if (M.v) { open = Math.min(open, .3); }
      floors.forEach((f, i) => { const y = i * STEP - h; f.g.visible = y > -STEP - half && y < half + 2; f.door.position.z = -.92 * (i === openAt ? ease(0, .5, open) : 0); });
      const wy = H + 3.68; wheel.rotation.z = -h / .775; cw.position.y = H - h; cwRope.scale.y = wy - (H - h) - 1.6; cwRope.position.y = wy - cwRope.scale.y / 2; cwRope.visible = cw.visible = true;
      if (M.cut) { cutAge += ds; ropeUp += (4 + ropeUp * 2) * ds; } else ropeUp = 0;
      const rt = 2.42 + .26; upper.position.set(0, h + 3.25 + ropeUp, -.1); upper.visible = h + 3.25 + ropeUp < wy; upper.scale.y = Math.max(.01, wy - h - 3.25 - ropeUp); upper.rotation.z = 0;
      ropes.scale.y = M.cut ? .3 : 3.25 - rt; car.grip.visible = !M.cut; car.grip.position.y = 3.12 + clamp((M.pull - 100) / 50, -1, 1) * .09;
      car.position.y = Y0 + (M.guard && M.cut ? (Math.random() - .5) * .012 : 0);
      if (M.cut && M.guard && dt) for (const x of [-.63, .81]) for (let i = Deck.some(dt * 70); i--;) spark.emit(2, x - .08, Y0 + (Math.random() < .5 ? .02 : 2.4), -.95, .03 + Math.random() * .04, .3 + Math.random() * .5, (Math.random() - .5) * 2.5, 1.5 + Math.random() * 3, 1 + Math.random() * 2);
      spark.step(dt, t);

      // What the reading does to things in the car
      const ge = G + M.a; pose(dt, t, ge);
      needleV += ((M.kg - needleK) * 420 - needleV * 27) * dt; needleK += needleV * dt; needle.rotation.z = -ang(clamp(needleK, -2, 122));
      const [, c, l, a] = loose; for (const o of loose) if (o.hit) { Deck.sound(o === loose[0] ? 'thud' : 'tick', clamp(o.hit * .3, .1, .5)); o.hit = 0; }
      cup.position.set(.77, .753 + c.y, .24); cup.rotation.set(c.y * .7, .4, c.y * .9); apple.position.set(.93, .753 + a.y, .13); apple.rotation.set(a.y * 1.6, 0, a.y * 1.1);
      const out = l.y + c.y > .02; blob.visible = out; coffee.visible = !out; if (out) { const w = .16 * Math.sin(t * 5) * Math.min(1, l.y * 8); blob.position.set(.77 - c.y * .06, .86 + c.y + l.y, .24); blob.scale.set(1 + w, 1 - w, 1 + .5 * w); }
      const sag = .34 + .3 * needleK / MASS; spring.scale.y = sag; bob.position.y = 2.42 - sag;
      // Arrows
      const k = .95 / MASS; pullA.position.set(X - .02, Y0 + SC + 1.02, .35); pullA.size(.95); pushA.position.set(X + .34, Y0 + SC - .02, .35); pushA.visible = M.kg > 2; pushA.size(Math.max(.02, needleK * k));
      const N = v => Math.round(v).toLocaleString('en-US') + ' N';
      say('i-t1', 'Gravity ' + N(MASS * G)); say('i-t2', 'Floor ' + N(M.kg * G)); tagAt[0].set(X - OX - .1 - Math.max(0, 40 / px - .4), Y0 - .3 - 20 / px, .4); tagAt[1].set(X - OX + .34 + 30 / px, Y0 + SC + Math.max(.1, needleK * k) + .02, .4);
      const off = h - trip.to * STEP, near = Math.abs(off) < 1.6 && !M.cut || open > 0; $('i-t3').style.opacity = near ? 1 : 0;
      if (near) { say('i-t3', open > 0 ? 'Doors open' : Math.abs(off) < OK ? 'Level' : Math.round(Math.abs(off) * 100) + (off > 0 ? ' cm too high' : ' cm too low')); tagAt[2].set(2.85 - OX, clamp(Y0 - (open > 0 ? 0 : off), -half + .2, half - .4) + .03, 1); }
      // Model
      mini.car.position.y = mini.y(h) + .1; mini.cw.position.y = mini.y(H - h) + .1; mini.goal.position.y = mini.y(trip.to * STEP); mini.w.rotation.z = -h * 1.2;
      mini.r[0].scale.y = Math.max(.01, mini.top - mini.car.position.y - .1); mini.r[0].position.y = mini.top - mini.r[0].scale.y / 2; mini.r[0].visible = !M.cut; mini.r[1].scale.y = mini.top - mini.cw.position.y - .1; mini.r[1].position.y = mini.top - mini.r[1].scale.y / 2;

      graph(); say('i-n', needleK < .5 ? '0 kg' : needleK.toFixed(0) + ' kg'); say('i-a', (Math.abs(M.a) < .05 ? '0.0' : (M.a > 0 ? '+' : '−') + Math.abs(M.a).toFixed(1)) + ' m/s²');
      say('i-h', (Math.round(h / STEP) + 1) + ' → ' + (trip.to + 1)); say('i-time', trip.t.toFixed(1) + ' s'); say('i-say', words()); $('i-stop').disabled = $('i-cut').disabled = M.cut;
      if (M.v && !M.cut) Deck.hum('motor', .1 + .35 * Math.abs(M.v) / VMAX); if (M.cut) { Deck.hum('wind', clamp(-M.v / 14)); if (M.guard) Deck.hum('slide', clamp(.3 - M.v / 14)); }
    },
    heat: () => Math.abs(M.v) / (M.cut ? 14 : 11)
  };
  Deck.scene(self);
}
