/* Slide 13: a whole space flight. 2-D physics in SI units on a planet 1,000 times smaller than Earth with the same
   gravity at the ground, so orbital speed is 250 m/s and one lap takes about three minutes. Inverse-square gravity,
   thrust, falling mass and drag in thinning air, integrated with RK4 and drawn at true scale; only the vehicle, the
   recovery ship and the glow of re-entry are exaggerated, and the clock runs faster while nothing is burning.
   Angles run clockwise from the launch pad. Tilt is measured from the local vertical. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck;
  const { bake, tex, grime, checker, STENCIL, Puffs, Plume, pool, arrow, tube, slab, ease } = Deck.jet || {};
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a), RAD = Math.PI / 180, TAU = Math.PI * 2;

  // --- Physics ---------------------------------------------------------------------------------------
  const R = 6371, G0 = 9.81, GM = G0 * R * R, RHO = 1.225, HS = 130, TOP = 900, AIM = 1150;            // air thins e-fold every 130 m, none above 900 m
  const VE = 500, F1 = 114e3, F2 = 30e3, DRY1 = 900, DRY2 = 500, CAP = 1500, FUEL1 = 3800, FUEL2 = 1170;
  const SLIM = 2.2, BLUNT = 40, CHUTE = 600, SAFE = 10, RIP = 60, NEAR = 500;                           // drag areas (Cd × m²), landing and parachute limits in m/s
  const SHIP = 4.35;                                                                                // the ship's angle from the pad
  const S = {};
  function reset() {
    Object.assign(S, { x: 0, y: R, vx: 0, vy: 0, f1: FUEL1, f2: FUEL2, stage: 1, thr: 0, burn: false, tilt: 0, att: 0, gap: 0, phase: 'pad', time: 0, turn: 0, open: 0, chute: false, orbit: false, used: 0, burnt: 0, hit: 0, miss: 0, q: 0, peri: 0, apo: 0, why: '', coast: 0, tipped: 0, clock: 1, real: 0 });
  }
  const air = h => h > TOP ? 0 : RHO * Math.exp(-Math.max(0, h) / HS);
  const mass = () => (S.stage === 1 ? DRY1 + S.f1 : 0) + (S.stage < 3 ? DRY2 + S.f2 : 0) + CAP;
  const area = () => S.stage < 3 ? SLIM : lerp(BLUNT, CHUTE, S.open);
  const height = () => Math.hypot(S.x, S.y) - R, speed = () => Math.hypot(S.vx, S.vy);
  const D = [0, 0];
  function acc(x, y, vx, vy, tx, ty, k) {                                    // k: drag area over twice the mass
    const r = Math.hypot(x, y), g = -GM / (r * r * r), d = -air(r - R) * k * Math.hypot(vx, vy);
    D[0] = g * x + d * vx + tx; D[1] = g * y + d * vy + ty;
  }
  function rk4(b, h, tx, ty, k) {
    const { x, y, vx, vy } = b, j = h / 2;
    acc(x, y, vx, vy, tx, ty, k); const a1 = D[0], b1 = D[1], x2 = vx + a1 * j, y2 = vy + b1 * j;
    acc(x + vx * j, y + vy * j, x2, y2, tx, ty, k); const a2 = D[0], b2 = D[1], x3 = vx + a2 * j, y3 = vy + b2 * j;
    acc(x + x2 * j, y + y2 * j, x3, y3, tx, ty, k); const a3 = D[0], b3 = D[1], x4 = vx + a3 * h, y4 = vy + b3 * h;
    acc(x + x3 * h, y + y3 * h, x4, y4, tx, ty, k);
    b.x += h / 6 * (vx + 2 * x2 + 2 * x3 + x4); b.y += h / 6 * (vy + 2 * y2 + 2 * y3 + y4);
    b.vx += h / 6 * (a1 + 2 * a2 + 2 * a3 + D[0]); b.vy += h / 6 * (b1 + 2 * b2 + 2 * b3 + D[1]);
  }
  function elements() {                                                       // highest and lowest height of the free path
    const r = Math.hypot(S.x, S.y), v2 = S.vx ** 2 + S.vy ** 2, E = v2 / 2 - GM / r, L = S.x * S.vy - S.y * S.vx, e = Math.sqrt(Math.max(0, 1 + 2 * E * L * L / (GM * GM))), a = -GM / (2 * E);
    S.peri = (E < 0 ? a * (1 - e) : L * L / GM / (1 + e)) - R; S.apo = E < 0 ? a * (1 + e) - R : Infinity;
  }
  const full = () => S.stage === 1 ? F1 : S.stage === 2 ? S.orbit ? F2 * .35 : F2 : 0;                   // the engine is throttled down in orbit for fine control
  const events = [];
  function tick(h) {
    if (S.phase === 'pad') { if (!S.burn) { S.thr = 0; return; } S.phase = 'up'; events.push('liftoff'); }
    if (S.phase === 'home' || S.phase === 'fail') return;
    S.time += h; S.gap = Math.max(0, S.gap - h);
    const fuel = S.stage === 1 ? S.f1 : S.stage === 2 ? S.f2 : 0, on = S.burn && fuel > 0 && S.gap <= 0;
    S.thr = clamp(S.thr + (on ? h : -h) / .12); if (fuel <= 0) S.thr = 0;
    const want = S.tilt - S.att; S.att += clamp(want * 5, -45, 45) * h;
    const r = Math.hypot(S.x, S.y), ux = S.x / r, uy = S.y / r, a = S.att * RAD, c = Math.cos(a), s = Math.sin(a), T = full() * S.thr, burn = T / VE * h;
    if (S.stage === 1) S.f1 = Math.max(0, S.f1 - burn); else if (S.stage === 2) S.f2 = Math.max(0, S.f2 - burn);
    S.used += burn; if (T) { S.burnt += h; S.coast = 0; if (!S.orbit) S.tipped += Math.abs(S.att) * h; } else S.coast += h;
    const m = mass(), k = area() / (2 * m), ox = S.x, oy = S.y;
    rk4(S, h, T / m * (ux * c + uy * s), T / m * (uy * c - ux * s), k);
    S.turn += Math.atan2(oy * S.x - ox * S.y, ox * S.x + oy * S.y);
    const H = height(), v = speed(); S.q = Math.sqrt(air(H) / RHO) * (v / 250) ** 3;
    if (S.stage === 1 && S.f1 <= 0) { S.stage = 2; S.gap = .8; S.thr = 0; events.push('drop'); }
    elements();
    if (!S.orbit && S.peri >= TOP && S.apo < 9000) { S.orbit = true; S.phase = 'orbit'; S.burn = false; S.coast = 0; events.push('orbit'); }
    if (S.orbit && S.stage === 2 && H < TOP && S.x * S.vx + S.y * S.vy < 0) { S.stage = 3; S.phase = 'entry'; S.burn = false; S.thr = 0; events.push('entry'); }
    if (S.chute) S.open = clamp(S.open + h / 3.2);
    if (H <= 0) {
      if (S.time < .6 && S.phase === 'up' || S.phase === 'up' && S.turn < .002 && S.burnt < 3 && v < 4) { S.x *= R / (R + H); S.y *= R / (R + H); S.vx = S.vy = 0; if (!S.burn && S.thr <= 0) { S.phase = 'pad'; S.time = 0; S.burnt = 0; } return; }
      S.hit = v; S.x *= R / (R + H); S.y *= R / (R + H); S.vx = S.vy = 0; S.thr = 0;
      S.miss = Math.abs(((S.turn - SHIP) % TAU + TAU + Math.PI) % TAU - Math.PI) * R;
      if (S.stage === 3 && v < SAFE) { S.phase = 'home'; events.push('home'); } else fail(S.stage === 3 ? (S.chute ? 'late' : 'hard') : S.f2 <= 0 ? 'dry' : S.tipped / Math.max(.1, S.burnt) > 40 && S.burnt > 1.5 ? 'flat' : 'quit');
    } else if (!S.orbit && S.apo === Infinity && H > 4000 || H > 12000) fail('gone');
    else if (S.orbit && S.stage === 2 && S.f2 <= 0 && S.peri > TOP && S.coast > 6) fail('stuck');
  }
  function fail(why) { S.phase = 'fail'; S.why = why; S.thr = 0; S.burn = false; events.push('fail'); }

  /* Suggested tilt. It looks ahead: if you now burned sideways until orbital speed, how much climbing speed would
     gravity use up, and how high would you end? The rest is steering towards that. coast: better to wait for the top. */
  const advise = { tilt: 0, coast: false };
  function advice() {
    advise.coast = false; if (S.orbit) return advise.tilt = -90;
    const h = height(), r = R + h, vr = (S.x * S.vx + S.y * S.vy) / r, vt = (S.y * S.vx - S.x * S.vy) / r, g = GM / (r * r), vc = Math.sqrt(GM / (R + AIM));
    if (h < 45) return advise.tilt = 0;
    let v = vt, f1 = S.stage === 1 ? S.f1 : 0, f2 = S.f2, need = 0, rise = 0, t = 0;
    for (; t < 60 && v < vc && f2 > 0; t++) {
      const F = f1 > 0 ? F1 : F2, m = (f1 > 0 ? DRY1 + f1 : 0) + DRY2 + f2 + CAP; v += F / m; if (f1 > 0) f1 -= F1 / VE; else f2 -= F2 / VE;
      const e = g * Math.max(0, 1 - (v / vc) ** 2); rise += e * t; need += e;
    }
    const vz = clamp(need + (AIM - h - rise) * .07, 0, 95), c = clamp(((vz - vr) / 2.2 + g - vt * vt / r) / (full() / mass()), 0, 1);
    advise.coast = h > 500 && vr > need + 14 && S.apo > TOP + 120;
    return advise.tilt = clamp(Math.acos(c) / RAD, Math.min(35, (h - 45) * .12), 20 + (h - 45) * .35);
  }

  // Free path from here: samples for drawing, and where it comes down.
  const PTS = 420, path = { n: 0, x: new Float32Array(PTS), y: new Float32Array(PTS), land: null, apoI: 0 }, P = {};
  function predict() {
    P.x = S.x; P.y = S.y; P.vx = S.vx; P.vy = S.vy; let n = 0, turn = S.turn, r = Math.hypot(P.x, P.y), high = 0; path.land = null; path.apoI = 0;
    const k0 = S.orbit ? BLUNT / (2 * CAP) : SLIM / (2 * mass());
    while (n < PTS) {
      path.x[n] = P.x; path.y[n] = P.y; n++; if (r > high) { high = r; path.apoI = n - 1; }
      const h = r - R, steps = h < TOP + 20 ? 2 : 1, dt = h < TOP + 20 ? .16 : h > 2500 ? 2.6 : 1.1, px = P.x, py = P.y;
      for (let i = 0; i < steps; i++) rk4(P, dt, 0, 0, k0);
      turn += Math.atan2(py * P.x - px * P.y, px * P.x + py * P.y); r = Math.hypot(P.x, P.y);
      if (r <= R) { path.land = turn; if (n < PTS) { path.x[n] = P.x * R / r; path.y[n] = P.y * R / r; n++; } break; }
      if (turn - S.turn >= TAU || r > 30000) break;
    }
    path.n = n;
  }
  // Where on this path to brake by a set speed so that the capsule comes down at the ship.
  const plan = { a: 0, dv: 0, ok: false, i: 0 };
  function findMark() {
    const k = BLUNT / (2 * CAP); let best = 1e9; plan.ok = false;
    for (const dv of [25, 40, 65, 100]) {
      for (let i = 0; i < path.n - 1; i += 4) {
        const x = path.x[i], y = path.y[i], r = Math.hypot(x, y), v = Math.sqrt(2 * GM * (1 / r - 1 / (2 * R + S.apo + S.peri))), dx = path.x[i + 1] - x, dy = path.y[i + 1] - y, l = Math.hypot(dx, dy), a0 = Math.atan2(x, y);
        P.x = x; P.y = y; P.vx = dx / l * v - y / r * dv; P.vy = dy / l * v + x / r * dv; let turn = 0, q = r;
        for (let j = 0; j < 260 && q > R && turn < 5; j++) { const px = P.x, py = P.y; rk4(P, q - R < TOP ? .35 : 1.5, 0, 0, k); turn += Math.atan2(py * P.x - px * P.y, px * P.x + py * P.y); q = Math.hypot(P.x, P.y); }
        if (q > R) continue; const m = near(a0 + turn) + dv * 4; if (m < best) { best = m; plan.a = a0; plan.dv = dv; plan.ok = true; plan.r = r; }
      }
      if (plan.ok && best < 600) return;
    }
  }
  const toMark = () => plan.ok ? ((plan.a - S.turn) % TAU + TAU) % TAU : 9;
  // Clock: real time while burning, faster while coasting. Advances the flight by dt seconds of the viewer's time.
  let clock = 1;
  function advance(dt) {
    const h = height(), v = speed();
    const want = S.burn || S.thr > 0 ? S.orbit ? .7 : 1 : S.phase === 'up' ? h > 200 && S.coast > .5 ? 2 : 1 : S.phase === 'orbit' ? S.coast < 1 ? 1 : toMark() < .13 || toMark() > TAU - .04 ? 1.4 : 5 : S.phase === 'entry' ? S.open >= 1 && h > 70 ? 3 : 1 : 1;
    clock = lerp(clock, want, 1 - Math.exp(-dt * (want < clock ? 14 : 2))); S.clock = clock; S.real += dt;
    const n = Math.max(1, Math.ceil(dt * clock * 120)); for (let i = 0; i < n; i++) tick(dt * clock / n);
  }
  const near = a => Math.abs(((a - SHIP) % TAU + TAU + Math.PI) % TAU - Math.PI) * R;
  const points = () => Math.round(800 + 500 * clamp(1 - S.miss / 3000) + 700 * S.f2 / FUEL2);
  reset();
  Deck.mission = { S, advance, plan, findMark, toMark, reset, tick, advice, advise, predict, path, elements, near, points, rk4, events, mass, height, speed, air, K: { R, GM, TOP, SHIP, VE, NEAR, RIP, BLUNT, CAP, FUEL2, DRY2 } };

  // --- The vehicle: metres, engines at y = 0, 24.5 m tall --------------------------------------------------
  let g0, s1, s2, cap, chute, shield, shock, bellA, bellB, plume, wake, puffs, fire, glow, site, ship, planet, sky, ribbon, landRing, markRing, guide, floats, flash, bits = [], old = [], tilt;
  const mats = {};
  const turned = (g, pts, mat, seg = 56) => part(g, new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), mat);
  const skin = (label, h, stripes) => tex(1024, h, (c, w, H) => {
    c.fillStyle = '#d5d9db'; c.fillRect(0, 0, w, H); grime(c, w, H, 120, .06);
    c.strokeStyle = 'rgba(30,34,40,.32)'; c.lineWidth = 2; for (let y = 60; y < H; y += 92) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); c.fillStyle = 'rgba(30,34,40,.35)'; for (let x = 0; x < w; x += 14) { c.fillRect(x, y - 6, 2.5, 2.5); c.fillRect(x, y + 4, 2.5, 2.5); } }
    checker(c, 0, 8, w, 60, 2, LIME); c.fillStyle = '#14161a'; if (stripes) { c.fillRect(0, H - 70, w, 70); for (let i = 0; i < 4; i += 2) c.fillRect(i * w / 4, H * .62, w / 4, H * .38); }
    if (label) for (const x of [128, 640]) { c.save(); c.translate(x, H * .36); c.rotate(-Math.PI / 2); c.fillStyle = '#14161a'; c.font = `800 124px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(label, 0, 6, H * .5); c.restore(); c.fillStyle = LIME; c.fillRect(x + 220, H * .16, 76, 50); c.fillStyle = '#14161a'; c.fillRect(x + 220, H * .16 + 16, 76, 16); }
    const q = c.createLinearGradient(0, H, 0, H * .7); q.addColorStop(0, 'rgba(16,14,13,.6)'); q.addColorStop(1, 'rgba(16,14,13,0)'); c.fillStyle = q; c.fillRect(0, H * .7, w, H * .3);
  });
  function vehicle(g) {
    const white = paint(0xd9dddf, .34), steel = metal(0xd0d5db, .26), dark = metal(0x5a5f67, .42), black = paint(0x1b1e23, .45), lime = paint(0xc8f020, .35), gold = metal(0xe2a93f, .32), copper = metal(0xb87350, .34);
    const shell = map => new THREE.MeshStandardMaterial({ map, metalness: .15, roughness: .4, envMap: Deck.env, envMapIntensity: .55 });
    const bell = k => [[.3, 0], [.62, -.45], [.86, -1.1], [.98, -1.75], [.92, -1.75], [.78, -1.1], [.52, -.45], [.18, 0]].reverse().map(p => [p[0] * k, p[1] * k]);
    bellA = metal(0x8d8580, .34); bellB = metal(0x8d8580, .34); bellA.side = bellB.side = THREE.DoubleSide;
    // First stage: five bells, tapered skirt with fins, tank, interstage
    s1 = new THREE.Group(); g.add(s1);
    for (const [x, z] of [[0, 0], [1.05, 0], [-1.05, 0], [0, 1.05], [0, -1.05]]) { const b = turned(s1, bell(.62), bellA, 32); b.position.set(x, 1.15, z); const t = part(s1, new THREE.TorusGeometry(.36, .05, 8, 28), steel, x, .72, z); t.rotation.x = Math.PI / 2; }
    turned(s1, [[.001, 1.1], [2.25, 1.1], [2.3, 1.2], [1.95, 3]], black); part(s1, ring(1.9, 2.02, .22, 64), lime, 0, 3.05);
    const fin = slab([[1.9, 0], [3.7, -.6], [3.8, -.5], [3.7, .5], [1.9, 3.2]], .1, .03); for (let i = 0; i < 4; i++) { const p = part(s1, fin, white, 0, 1.3, 0); p.rotation.y = i * Math.PI / 2 + Math.PI / 4; const q = part(s1, slab([[3.2, -.35], [3.72, -.52], [3.68, .42], [3.2, 1.05]], .12, .035), lime, 0, 1.3, 0); q.rotation.y = p.rotation.y; }
    const t1 = part(s1, new THREE.CylinderGeometry(1.9, 1.9, 9.6, 64, 1, true), shell(skin('NEWTON', 1024, true)), 0, 7.9); t1.rotation.y = -.7;
    for (const a of [.4, 3.6]) { const c = Math.cos(a), s = Math.sin(a); tube(s1, [c * 1.98, 3.2, s * 1.98], [c * 1.98, 12.4, s * 1.98], .09, white, 10); }
    part(s1, ring(1.75, 1.97, .24, 64), steel, 0, 12.75); part(s1, new THREE.CylinderGeometry(1.88, 1.88, 1.5, 64, 1, true), black, 0, 13.55); part(s1, ring(1.75, 1.95, .14, 64), lime, 0, 14.3);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .2, m = part(s1, new THREE.BoxGeometry(.16, .7, .2), steel, Math.cos(a) * 1.93, 13.5, Math.sin(a) * 1.93); m.rotation.y = -a; }
    bake(s1);
    // Second stage: bell, thrust frame with bottles, tank, flared adapter
    s2 = new THREE.Group(); g.add(s2);
    turned(s2, bell(.86), bellB, 40).position.y = 14.6; for (const y of [13.5, 13.9, 14.2]) { const r = part(s2, new THREE.TorusGeometry(.84 - (y - 13.1) * .42, .03, 8, 36), steel, 0, y); r.rotation.x = Math.PI / 2; }
    turned(s2, [[.001, 14.5], [1.2, 14.6], [1.84, 15.1]], dark); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .5; part(s2, new THREE.SphereGeometry(.36, 24, 16), gold, Math.cos(a) * 1.15, 14.55, Math.sin(a) * 1.15); tube(s2, [Math.cos(a + .7) * .3, 14.5, Math.sin(a + .7) * .3], [Math.cos(a + .7) * 1.5, 14.9, Math.sin(a + .7) * 1.5], .06, copper, 8); }
    const t2 = part(s2, new THREE.CylinderGeometry(1.86, 1.86, 3.9, 64, 1, true), shell(skin('', 420, false)), 0, 17.05); t2.rotation.y = -.7; part(s2, ring(1.75, 1.95, .16, 64), steel, 0, 15.1); turned(s2, [[1.86, 19], [2.28, 20], [2.2, 20.05], [.001, 20.05]], black); part(s2, ring(2.15, 2.33, .14, 64), lime, 0, 19.98);
    for (const a of [.2, 3.34]) { const c = Math.cos(a), s = Math.sin(a), m = part(s2, new THREE.BoxGeometry(.3, .55, .5), white, c * 1.98, 17.8, s * 1.98); m.rotation.y = -a; for (const z of [-.12, .12]) { const n = part(s2, new THREE.CylinderGeometry(.04, .09, .16, 12), dark, c * 2.18 - s * z, 17.8, s * 2.18 + c * z); n.rotation.z = Math.PI / 2; } }
    bake(s2);
    // Capsule: heat shield, cone with windows, docking ring
    cap = new THREE.Group(); g.add(cap); mats.shield = new THREE.MeshStandardMaterial({ color: 0x4a3226, roughness: .85, metalness: .05 });
    shield = turned(cap, [[.001, 19.62], [.9, 19.68], [1.7, 19.88], [2.2, 20.15], [2.3, 20.3]], mats.shield);
    const cone = tex(1024, 512, (c, w, H) => {
      c.fillStyle = '#c9ced2'; c.fillRect(0, 0, w, H); grime(c, w, H, 90, .07); for (let i = 0; i < 12; i++) for (let j = 0; j < 4; j++) { const x = i * w / 12, y = j * H / 4, k = 196 + N() * 34 | 0; c.fillStyle = `rgba(${k},${k + 3},${k + 6},.6)`; c.fillRect(x + 3, y + 3, w / 12 - 6, H / 4 - 6); c.strokeStyle = 'rgba(30,34,40,.4)'; c.lineWidth = 2; c.strokeRect(x + 2, y + 2, w / 12 - 4, H / 4 - 4); }
      for (let i = 0; i < 4; i++) { const x = i * w / 4 + 128; c.fillStyle = '#23272d'; c.beginPath(); c.roundRect?.(x - 44, 150, 88, 96, 24); c.fill(); const q = c.createLinearGradient(x - 30, 160, x + 30, 240); q.addColorStop(0, '#5f86a8'); q.addColorStop(.5, '#101a26'); q.addColorStop(1, '#0a1018'); c.fillStyle = q; c.beginPath(); c.roundRect?.(x - 33, 161, 66, 74, 16); c.fill(); c.fillStyle = '#14161a'; c.font = `800 54px ${STENCIL}`; c.textAlign = 'center'; c.fillText(i % 2 ? 'NEWTON' : 'N-13', x, 340); }
      c.fillStyle = LIME; c.fillRect(0, H - 84, w, 26); const q = c.createLinearGradient(0, H, 0, H * .6); q.addColorStop(0, 'rgba(40,24,14,.6)'); q.addColorStop(1, 'rgba(40,24,14,0)'); c.fillStyle = q; c.fillRect(0, H * .6, w, H * .4);
    });
    const co = part(cap, new THREE.CylinderGeometry(.82, 2.3, 3, 64, 1, true), shell(cone), 0, 21.8); co.rotation.y = -.75; part(cap, ring(2.18, 2.34, .16, 64), steel, 0, 20.3); part(cap, ring(.6, .88, .2, 48), steel, 0, 23.35); turned(cap, [[.62, 23.4], [.6, 23.8], [.4, 23.98], [.001, 24.02]], white);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2, m = part(cap, new THREE.CylinderGeometry(.05, .1, .14, 12), dark, Math.cos(a) * 2.02, 21, Math.sin(a) * 2.02); m.rotation.z = -Math.PI / 2; m.rotation.y = -a; }
    bake(cap, [shield]);
    floats = new THREE.Group(); cap.add(floats); const orange = paint(0xe8641e, .5); for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; part(floats, new THREE.SphereGeometry(.62, 24, 18), orange, Math.cos(a) * .75, 24.2, Math.sin(a) * .75); } const fr = part(floats, new THREE.TorusGeometry(2.45, .34, 14, 56), orange, 0, 20.5); fr.rotation.x = Math.PI / 2; floats.visible = false;
    // Glowing air in front of the shield
    shock = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 20, 0, TAU, Math.PI / 2, Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { k: { value: 0 } },
      vertexShader: 'varying vec3 n, v; varying float y; void main(){ y = -position.y; vec4 p = modelViewMatrix * vec4(position, 1.); n = normalMatrix * normal; v = -p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'uniform float k; varying vec3 n, v; varying float y; void main(){ float f = 1. - abs(dot(normalize(n), normalize(v))); float a = (.25 + .9 * pow(f, 1.5)) * smoothstep(0., .5, y) * k; gl_FragColor = vec4(mix(vec3(1., .3, .06), vec3(1., .86, .6), y * k) * a * 2.2, 1.); }' }));
    shock.position.y = 20.6; shock.scale.set(3, 2, 3); shock.renderOrder = 6; cap.add(shock);
    // Parachute: gored canopy and its lines, origin at the top of the capsule
    chute = new THREE.Group(); g.add(chute); const cp = [], gores = 24; for (let i = 0; i <= 14; i++) { const a = i / 14 * 1.72; cp.push(new THREE.Vector2(Math.max(.35, 7.6 * Math.sin(a)), 12.6 + 5.2 * Math.cos(a))); }
    const cg = new THREE.LatheGeometry(cp, gores * 4), pos = cg.attributes.position, col = []; for (let i = 0; i < pos.count; i++) { const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i), a = (Math.atan2(z, x) / TAU + 1) % 1 * gores, k = 1 - .075 * Math.abs(Math.cos(a * Math.PI)) * clamp((18.5 - y) / 4); pos.setX(i, x * k); pos.setZ(i, z * k); const stripe = Math.floor(a + 1e-4) % 2, top = y > 16.6; col.push(...(top ? [.08, .09, .1] : stripe ? [.78, .95, .1] : [.93, .94, .94])); }
    cg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); cg.computeVertexNormals(); const canopy = part(chute, cg, new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: .75, metalness: 0 })); canopy.receiveShadow = false;
    const lp = []; for (let i = 0; i < gores; i++) { const a = i / gores * TAU; lp.push(0, 0, 0, Math.cos(a) * 7.2, 11.9, Math.sin(a) * 7.2); } const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); chute.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xe8ecee, transparent: true, opacity: .8 }))); chute.visible = false;
  }

  // --- Launch site: metres, the rocket's engines at y = 0, the ground at y = -6 ------------------------------
  const DECK = -6;
  function complex(g) {
    site = new THREE.Group(); g.add(site); const steel = metal(0xaeb4bb, .38), red = paint(0xc2422a, .5), white = paint(0xdfe3e5, .4), dark = paint(0x2a2d33, .6), conc = paint(0x63666a, .9), lime = paint(0xc8f020, .4), glassy = metal(0x9fc4dd, .15);
    const top = tex(1024, 1024, (c, w) => { c.fillStyle = '#85888b'; c.fillRect(0, 0, w, w); grime(c, w, w, 300, .14); c.strokeStyle = 'rgba(20,20,24,.4)'; c.lineWidth = 3; for (let i = 1; i < 10; i++) { const q = i * w / 10; c.beginPath(); c.moveTo(q, 0); c.lineTo(q, w); c.moveTo(0, q); c.lineTo(w, q); c.stroke(); } c.strokeStyle = LIME; c.lineWidth = 12; c.beginPath(); c.arc(w / 2, w / 2, w * .3, 0, 7); c.stroke(); c.fillStyle = '#5d6064'; c.fillRect(w * .46, w / 2, w * .08, w / 2); const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w * .28); q.addColorStop(0, 'rgba(12,10,10,.85)'); q.addColorStop(1, 'rgba(12,10,10,0)'); c.fillStyle = q; c.fillRect(0, 0, w, w); });
    part(site, new THREE.CylinderGeometry(33, 36, 3, 72), [conc, new THREE.MeshStandardMaterial({ map: top, roughness: .85 }), conc], 0, DECK - 1.5);
    // Launch table over a flame trench
    for (const s of [-1, 1]) { part(site, new THREE.BoxGeometry(3, 5, 9), conc, s * 4.6, DECK + 2.5, 0); part(site, new THREE.BoxGeometry(3.1, .4, 9.2), lime, s * 4.6, DECK + 5, 0); const w = part(site, slab([[0, 0], [7, 0], [0, 4]], 7, .05), dark, s * 6, DECK, -3.5); if (s < 0) w.rotation.y = Math.PI, w.position.z = 3.5; }
    part(site, ring(2.5, 4.4, .8, 48), dark, 0, DECK + 5.3); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, c = Math.cos(a), s = Math.sin(a); const h = part(site, slab([[-.5, 0], [.5, 0], [.2, 2], [-.3, 2]], .5, .05), red, c * 3.4 - s * .25, -.3, s * 3.4 + c * .25); h.rotation.y = -a; }
    // Tower
    const T = new THREE.Group(); T.position.set(-9.5, DECK, -1.5); site.add(T); const w = 2.4, H = 34;
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(T, [a * w, 0, b * w], [a * w, H, b * w], .22, red, 8);
    for (let i = 0; i < 9; i++) { const y = i * H / 9, e = y + H / 9, k = i % 2 ? 1 : -1; for (const b of [-w, w]) { tube(T, [k * w, y, b], [-k * w, e, b], .12, red, 6); tube(T, [b, y, k * w], [b, e, -k * w], .12, red, 6); } part(T, new THREE.BoxGeometry(w * 2.1, .16, w * 2.1), steel, 0, e, 0); for (const b of [-w, w]) { tube(T, [-w, e + .9, b], [w, e + .9, b], .05, lime, 6); tube(T, [b, e + .9, -w], [b, e + .9, w], .05, lime, 6); } }
    part(T, new THREE.BoxGeometry(1.7, H, 1.7), white, -.4, H / 2, -.4); tube(T, [0, H, 0], [0, H + 9, 0], .13, steel, 8); part(T, new THREE.SphereGeometry(.3, 14, 10), lime, 0, H + 9, 0);
    const boom = [[-4, 0], [9, 0]]; tube(T, [-4, H + 1.2, 0], [9, H + 1.2, 0], .16, red, 8); tube(T, [0, H + 3.6, 0], [9, H + 1.3, 0], .08, steel, 6); tube(T, [0, H + 3.6, 0], [-4, H + 1.3, 0], .08, steel, 6); part(T, new THREE.BoxGeometry(1.4, 1.2, 1.2), dark, -4, H + .8, 0); tube(T, [8.4, H + 1.2, 0], [8.4, H - 2.5, 0], .04, dark, 6);
    for (const [y, l] of [[13, 5.3], [21, 5.3], [28.5, 5]]) { for (const z of [-.6, .6]) { tube(T, [w, y, z], [w + l - 1.2, y, z], .1, steel, 6); tube(T, [w, y + 1.2, z], [w + l - 1.2, y + 1.2, z], .1, steel, 6); for (let i = 0; i < 4; i++) tube(T, [w + i, y + (i % 2 ? 1.2 : 0), z], [w + i + 1, y + (i % 2 ? 0 : 1.2), z], .06, steel, 6); } part(T, new THREE.BoxGeometry(.7, 1.6, 1.7), lime, w + l - 1, y + .6, 0); }
    // Tanks, water tower, assembly hall, lightning masts
    for (const [x, z, r] of [[20, -15, 3.6], [27, -9, 3]]) { part(site, new THREE.SphereGeometry(r, 36, 24), white, x, DECK + r + 1.6, z); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; tube(site, [x + Math.cos(a) * r * .9, DECK, z + Math.sin(a) * r * .9], [x + Math.cos(a) * r * .9, DECK + r + 1.6, z + Math.sin(a) * r * .9], .18, steel, 8); } part(site, ring(r - .1, r + .12, .3, 48), lime, x, DECK + r + 1.6, z); }
    tube(site, [16.5, DECK + 1, -13], [3, DECK + 3, -3], .28, steel, 10); part(site, new THREE.SphereGeometry(3.2, 32, 20), white, 13.5, DECK + 21, -20).scale.y = .8; tube(site, [13.5, DECK, -20], [13.5, DECK + 19, -20], .8, white, 18); turned(site, [[2.6, 0], [1.2, 1.6], [.8, 3]], white, 24).position.set(13.5, DECK, -20);
    const hall = tex(512, 512, (c, q) => { c.fillStyle = '#c4c9cd'; c.fillRect(0, 0, q, q); grime(c, q, q, 80, .08); for (let i = 0; i < 16; i++) { c.fillStyle = 'rgba(30,34,40,.14)'; c.fillRect(i * 32, 0, 3, q); } c.fillStyle = '#3a3f46'; c.fillRect(170, 150, 172, 362); for (let i = 0; i < 9; i++) { c.fillStyle = i % 2 ? '#4a5058' : '#555c65'; c.fillRect(176, 156 + i * 40, 160, 34); } c.fillStyle = '#14161a'; c.font = `800 84px ${STENCIL}`; c.textAlign = 'center'; c.fillText('NEWTON', q / 2, 108, 440); checker(c, 0, 0, q, 24, 1, LIME); });
    const hm = new THREE.MeshStandardMaterial({ map: hall, roughness: .7 }); part(site, new THREE.BoxGeometry(17, 21, 14), [hm, hm, conc, conc, hm, hm], -25, DECK + 10.5, -20); part(site, new THREE.BoxGeometry(12, 7, 10), [white, white, conc, conc, white, white], -23, DECK + 3.5, -2.5); for (let i = 0; i < 5; i++) part(site, new THREE.BoxGeometry(1.6, 1.4, .1), glassy, -27.3 + i * 2.15, DECK + 4.8, 2.55);
    for (const [x, z] of [[23, 4], [-14, 13]]) { tube(site, [x, DECK, z], [x, DECK + 15, z], .16, steel, 8); part(site, new THREE.BoxGeometry(3, 1.2, .5), dark, x, DECK + 15, z); const f = new THREE.Mesh(new THREE.PlaneGeometry(2.7, .9), new THREE.MeshBasicMaterial({ color: 0xfff6dc })); f.position.set(x, DECK + 15, z + .27); site.add(f); }
    bake(T); bake(site, [T]);
  }
  function vessel(g) {
    ship = new THREE.Group(); g.add(ship); const red = paint(0xa8301f, .5), white = paint(0xe6eaec, .35), grey = paint(0x5d6670, .6), lime = paint(0xc8f020, .4), steel = metal(0xb9bfc7, .35), dark = metal(0x25303c, .15);
    const hull = (y0, y1, mat, k) => { const s = new THREE.Shape(); s.moveTo(-23, -5); s.lineTo(16, -5); s.quadraticCurveTo(23, -2, 25 + k, 5); s.lineTo(-23, 5); s.closePath(); const m = part(ship, new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 16 }), mat); m.rotation.x = -Math.PI / 2; m.position.y = y0; return m; };
    for (const f of [-1]) { const s = new THREE.Shape(); s.moveTo(-23, 0); s.quadraticCurveTo(-23, -5, -20, -5.2); s.lineTo(12, -5.2); s.quadraticCurveTo(21, -4.6, 27, 0); s.quadraticCurveTo(21, 4.6, 12, 5.2); s.lineTo(-20, 5.2); s.quadraticCurveTo(-23, 5, -23, 0); for (const [y0, h, m, k] of [[-2, 2.6, red, .96], [.6, 3.2, grey, 1], [3.8, .3, lime, 1.01]]) { const q = part(ship, new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 20 }), m); q.rotation.x = -Math.PI / 2; q.position.y = y0; q.scale.set(k, k, 1); } }
    part(ship, new THREE.BoxGeometry(10, 3, 8), white, 8, 5.6, 0); part(ship, new THREE.BoxGeometry(7, 2.6, 7), white, 8.6, 8.4, 0); part(ship, new THREE.BoxGeometry(5, 2.4, 9), white, 9.6, 10.9, 0); part(ship, new THREE.BoxGeometry(5.15, 1, 8.6), dark, 9.6, 11.2, 0); for (let i = 0; i < 5; i++) part(ship, new THREE.BoxGeometry(1.1, .9, 8.1), dark, 4.2 + i * 1.9, 6, 0);
    tube(ship, [8, 12, 0], [8, 19, 0], .2, steel, 8); tube(ship, [6.4, 16.5, 0], [9.6, 16.5, 0], .1, steel, 6); const d = part(ship, new THREE.SphereGeometry(1, 20, 12), white, 11, 13, 2.4); tube(ship, [4.6, 7, 0], [4.6, 12.4, 0], .9, red, 18); part(ship, ring(.7, 1, .8, 24), lime, 4.6, 11, 0);
    part(ship, new THREE.CylinderGeometry(4.7, 4.7, .16, 48), paint(0x33383f, .8), -15, 4.2, 0); part(ship, ring(3.2, 3.6, .1, 48), lime, -15, 4.3, 0); part(ship, new THREE.BoxGeometry(.5, .06, 3), white, -15.9, 4.33, 0); part(ship, new THREE.BoxGeometry(.5, .06, 3), white, -14.1, 4.33, 0); part(ship, new THREE.BoxGeometry(1.6, .06, .5), white, -15, 4.33, 0);
    part(ship, rod(1, 2.4, 20), lime, -6, 5.2, 0); tube(ship, [-6, 6, 0], [-17, 15, 0], .35, lime, 10); tube(ship, [-6, 6, 0], [-6, 11, 0], .3, lime, 10); tube(ship, [-6, 11, 0], [-17, 15, 0], .07, steel, 6); tube(ship, [-17, 15, 0], [-17, 7.5, 0], .06, steel, 6);
    for (const z of [-5, 5]) for (let i = 0; i < 9; i++) tube(ship, [-19 + i * 3.6, 4.1, z], [-19 + i * 3.6, 5.1, z], .05, white, 6); for (const z of [-5, 5]) tube(ship, [-19, 5.1, z], [9.8, 5.1, z], .05, white, 6); bake(ship);
  }

  // --- Planet, sky, path ---------------------------------------------------------------------------------------
  const U = { Ru: { value: 1 }, A: { value: 1 }, th: { value: 0 }, near: { value: 1 }, m: { value: 1 }, t: { value: 0 }, map: { value: null }, C: { value: null }, box: { value: null }, sc: { value: 1 }, scr: { value: null }, scr2: { value: null } };
  // The view fills the slide: full light in the scene area, dim where text lies beyond it (scr2, in screen pixels). scr.x fades it while swiping.
  const VEIL = 'float veil(){ vec2 a = smoothstep(vec2(0.), vec2(scr.z), gl_FragCoord.xy - scr2.xy), b = smoothstep(vec2(0.), vec2(scr.z), scr2.zw - gl_FragCoord.xy); return mix(.3, 1., a.x * a.y * b.x * b.y); }';
  function world(g) {
    U.map.value = Deck.planet('map-globe', 2048, 1024);     // alpha is cloud
    // One mesh for every scale: rings crowd around the point under the rocket.
    const nr = 96, ns = 120, p = new Float32Array((nr + 1) * (ns + 1) * 3), idx = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= ns; j++) p.set([i / nr, j / ns * TAU, 0], (i * (ns + 1) + j) * 3);
    for (let i = 0; i < nr; i++) for (let j = 0; j < ns; j++) { const a = i * (ns + 1) + j, b = a + ns + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setIndex(idx);
    planet = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: U, side: THREE.DoubleSide, transparent: true, extensions: { derivatives: true },
      vertexShader: `uniform float Ru, A, th; varying vec3 n, v, d; varying float arc; void main(){ float a = A * position.x * position.x, s = sin(a), h = sin(a * .5); vec3 q = vec3(s * cos(position.y), cos(a), s * sin(position.y)); arc = a * Ru;
        vec3 p = vec3(Ru * q.x, -2. * Ru * h * h, Ru * q.z); d = vec3(q.x * cos(th) + q.y * sin(th), q.y * cos(th) - q.x * sin(th), q.z); n = normalMatrix * q; vec4 e = modelViewMatrix * vec4(p, 1.); v = -e.xyz; gl_Position = projectionMatrix * e; }`,
      fragmentShader: `uniform sampler2D map; uniform float Ru, near, m, t; uniform vec4 scr, scr2; varying vec3 n, v, d; varying float arc; ${VEIL}
        float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        float no(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
        void main(){ float al = scr.x; vec3 D = normalize(d), Nn = normalize(n), V = normalize(v), s = normalize(vec3(-.5, .62, .6)); float lo = atan(D.x, D.y), u1 = lo / 6.2831853, u2 = u1 < 0. ? u1 + 1. : u1, la = asin(clamp(D.z, -1., 1.));
          vec4 c4 = texture2D(map, vec2(fwidth(u1) <= fwidth(u2) + 1e-5 ? u1 : u2, la / 3.14159265 + .5)); vec3 c = c4.rgb; float sea = smoothstep(.02, .07, c.b - max(c.r, c.g * .82)), cl = c4.a * (1. - near);
          vec2 q = vec2(lo, la) * 6371.; float f = 0., w = max(length(fwidth(q)), 1e-3), a1 = smoothstep(9., 2.5, w), a2 = smoothstep(60., 16., w);
          f = a2 * (no(q / 55. + 9.) - .5) * .7; if (a1 > 0.) f += a1 * (no(q / 9. + vec2(t * .22, t * .12) * sea) + .6 * no(q / 3.7 - vec2(t * .3, 0.) * sea) - .8) * .8;
          c *= 1. + f * mix(.55, .8, sea); float day = dot(Nn, s), k = smoothstep(-.15, .25, day), rim = 1. - max(0., dot(Nn, V)); vec3 H = normalize(s + V);
          float g = max(0., dot(Nn, H)); vec3 o = c * (.1 + 1.25 * max(0., day)); o += sea * vec3(1., .93, .78) * (pow(g, 180.) * .4 + pow(g, 30.) * .05 + near * .1 * smoothstep(.25, .75, f + .3)) * k * (1. - cl);
          o = mix(o, vec3(.05 + 1.02 * max(0., day * .92 + .08)), cl * .9); o = mix(o, vec3(.34, .62, 1.) * (.12 + k), pow(rim, 3.) * .75 * (1. - near)); o = mix(o, vec3(.38, .58, .8), near * smoothstep(12., 80., arc) * .85);
          gl_FragColor = vec4(o * veil(), al); }`
    })); planet.frustumCulled = false; planet.renderOrder = -3; g.add(planet);
    U.C.value = new THREE.Vector2(); U.box.value = new THREE.Vector4(); U.scr.value = new THREE.Vector4(); U.scr2.value = new THREE.Vector4();
    // Air above the ground: one formula gives the blue sky at the pad and the thin rim seen from orbit.
    sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: 'uniform vec4 box; varying vec2 p; void main(){ p = box.xy + position.xy * 8. * box.zw; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 0., 1.); gl_Position.z = .99999 * gl_Position.w; }',
      fragmentShader: `uniform vec2 C; uniform vec4 box, scr, scr2; uniform float Ru, sc; varying vec2 p; ${VEIL} void main(){ vec2 r = p - C; float a = max(0., length(r) - Ru), H = max(330. * sc, .13), k = exp(-a / H), lit = smoothstep(-.7, .5, dot(normalize(r), normalize(vec2(-.5, .7))));
        lit = mix(lit, 1., smoothstep(.0015, .008, sc)); vec3 c = mix(vec3(.1, .3, .75), vec3(.36, .62, .92), k * k); float day = smoothstep(.02, .12, sc), al = mix(k * .95, 1. - pow(1. - k, 2.5), day) * (.15 + .85 * lit) * scr.x; gl_FragColor = vec4(c * veil() * al, al); }` }));
    sky.frustumCulled = false; sky.renderOrder = -4; g.add(sky);
    const k = 380, P = new Float32Array(k * 3), C = new Float32Array(k * 3); for (let i = 0; i < k; i++) { P.set([(N() - .5) * 46, (N() - .5) * 26, -9 - N() * 4], i * 3); const b = .22 + .78 * N() ** 4; C.set([b, b, b * 1.05], i * 3); }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('color', new THREE.BufferAttribute(C, 3)); const st = new THREE.Points(sg, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .75, blending: THREE.AdditiveBlending, depthWrite: false })); st.frustumCulled = false; st.renderOrder = -5; g.add(st);
    // Path ribbon, in metres from the planet's centre
    const rg = new THREE.BufferGeometry(), ri = []; rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 6), 3)); rg.setAttribute('side', new THREE.BufferAttribute(new Float32Array(PTS * 4), 2)); for (let i = 0; i < PTS - 1; i++) ri.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); rg.setIndex(ri);
    ribbon = new THREE.Mesh(rg, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { w: { value: 1 }, c: { value: new THREE.Color(LIME) } }, vertexShader: 'attribute vec2 side; uniform float w; varying float e; void main(){ e = mod(float(gl_VertexID), 2.) * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(side * w, 0.), 1.); }', fragmentShader: 'uniform vec3 c; varying float e; void main(){ gl_FragColor = vec4(c, .85 * smoothstep(1., .4, abs(e))); }' })); ribbon.frustumCulled = false; ribbon.renderOrder = 2; g.add(ribbon);
    const mk = (c, r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r * .62, r, 36), new THREE.MeshBasicMaterial({ color: c, transparent: true, depthTest: false, side: THREE.DoubleSide })); m.renderOrder = 7; m.visible = false; g.add(m); return m; }; landRing = mk(LIME, .13); markRing = mk(0xffffff, .16);
  }
  function drawPath() {
    const p = ribbon.geometry.attributes.position.array, s = ribbon.geometry.attributes.side.array, n = path.n;
    for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = path.x[b] - path.x[a], dy = path.y[b] - path.y[a], l = Math.hypot(dx, dy) || 1; p[i * 6] = p[i * 6 + 3] = path.x[i]; p[i * 6 + 1] = p[i * 6 + 4] = path.y[i]; s[i * 4] = -dy / l; s[i * 4 + 1] = dx / l; s[i * 4 + 2] = dy / l; s[i * 4 + 3] = -dx / l; }
    ribbon.geometry.attributes.position.needsUpdate = ribbon.geometry.attributes.side.needsUpdate = true; ribbon.geometry.setDrawRange(0, Math.max(0, n - 1) * 6);
  }

  // --- Camera: near the ground it follows the rocket, from orbit it shows the whole planet -------------------------
  const GROUND = -3.7, cam = { w: 0, s: .15, phi: 0, cx: 0, cy: 0, px: 0, py: 0, beta: 0, k: 0, sF: .15, sP: 3.3 / R, co: 12, pv: 12, rs: .15, lap: 0 }, was = { s: .15, phi: 0, cx: 0, cy: 0 };
  function look(dt, snap) {
    const h = height(), e = r => snap ? 1 : 1 - Math.exp(-dt * r), capsule = S.stage === 3;
    const goal = S.phase === 'pad' || capsule ? 0 : S.phase === 'orbit' || S.orbit ? 1 : ease(420, 1050, h); cam.w = lerp(cam.w, goal, e(capsule ? 1.3 : 1.8)); if (cam.w > .997 && goal === 1) cam.w = 1; if (cam.w < .002 && goal === 0) cam.w = 0;
    cam.co = lerp(cam.co, capsule ? 2.1 : 12, e(2)); cam.pv = lerp(cam.pv, S.stage === 1 ? 12 : S.stage === 2 ? 18.6 : 21.7, e(3));
    const hc = h + cam.co, most = S.orbit && S.phase !== 'pad' ? clamp(S.apo, 1300, 9000) : clamp(Math.max(h, S.phase === 'up' && isFinite(S.apo) ? S.apo : 0), 1300, 9000);
    cam.sF = lerp(cam.sF, Math.min(capsule ? .2 : .15, lerp(5.1, 1.9, S.open) / (hc + 1)), e(6)); cam.sP = lerp(cam.sP, Math.min(3.35 / R, 4.45 / (R + most)), e(1.5));
    if (cam.w === 1 || S.phase === 'pad') cam.k = Math.round(S.turn / TAU);
    const w = cam.w, th = S.turn - cam.k * TAU, r = R + hc; cam.s = Math.exp(lerp(Math.log(cam.sF), Math.log(cam.sP), w)); cam.phi = th * (1 - w); cam.beta = th - cam.phi;
    const sx = Math.sin(cam.beta), sy = Math.cos(cam.beta), l = r * cam.s, o = r * cam.sP; cam.px = lerp(0, sx * o, w); cam.py = lerp(GROUND + cam.sF * hc, sy * o - .1, w); cam.cx = cam.px - sx * l; cam.cy = cam.py - sy * l; cam.th = th;
    const min = S.stage === 1 ? lerp(3, 1.35, w) / 24.5 : S.stage === 2 ? lerp(2.4, 1.15, w) / 11 : lerp(lerp(1.7, 1.15, S.open), .8, w) / 4.6; cam.rs = lerp(cam.rs, Math.max(cam.s, min), e(5));
  }
  const spot = V3(); // a point given by its angle and height, in scene units
  const at = (a, h, out = spot) => { const b = a - cam.k * TAU - cam.phi, r = (R + h) * cam.s; return out.set(cam.cx + Math.sin(b) * r, cam.cy + Math.cos(b) * r, 0); };
  // Smoke stays where it was in the world while the camera moves and zooms.
  function carry(list) {
    const k = cam.s / was.s, a = cam.phi - was.phi, c = Math.cos(a), s = Math.sin(a), kk = Math.max(k, .9);
    for (const p of list) if (p.age < 1) { const x = (p.x - was.cx) * k, y = (p.y - was.cy) * k; p.x = x * c - y * s + cam.cx; p.y = x * s + y * c + cam.cy; p.size *= kk; }
  }

  // --- Drawing the flight --------------------------------------------------------------------------------------------
  const from = V3(), dir = V3(), axis = V3(), lamp = V3(), tagA = V3(), tagB = V3(), tagC = V3();
  let px = 60, ang = 0, age = 0, homeX = 0, frame = 0, sway = 0, message = '', msgT = 0, orbitT = 0, toldLast = '', shown = '';
  function place(o, x, y, a, rs, pv) { o.position.set(x - Math.sin(a) * pv * rs, y - Math.cos(a) * pv * rs, 0); o.rotation.z = -a; o.scale.setScalar(rs); }
  function shed(o, big) { old.push({ o, t: 0, a: ang, x: cam.px, y: cam.py, spin: (N() < .5 ? -1 : 1) * (.35 + N() * .3), pv: big ? 7 : 16.5, off: (cam.pv - (big ? 7 : 16.5)) * cam.rs, rs: cam.rs }); }
  function boom() {
    const y = cam.py, x = cam.px, k = clamp(cam.rs * 7, .5, 1); for (const o of [s1, s2, cap]) o.visible = false; Deck.sound('boom', 1); Deck.wake(8);
    bits.forEach(b => { const a = N() * TAU, s = (1 + N() * 3.6) * k; b.visible = true; b.position.set(x + Math.cos(a) * .2, y + N() * .6, Math.sin(a) * .3); b.v.set(Math.cos(a) * s, 1.5 + N() * 5 * k, Math.sin(a) * s); b.w.set(N() - .5, N() - .5, N() - .5).multiplyScalar(14); });
    for (let i = 0; i < 40; i++) { const a = N() * TAU, q = N() * k; fire.emit(0, x + Math.cos(a) * q, y + N() * 1.2 * k - .4, Math.sin(a) * q, (.4 + N() * .7) * k, .5 + N() * .8, Math.cos(a) * (1 + N() * 2), 1 + N() * 2.4, Math.sin(a) * 2); }
    for (let i = 0; i < 40; i++) { const a = N() * TAU, s = 2 + N() * 5; fire.emit(2, x, y, 0, .05 + N() * .05, .7 + N() * 1.4, Math.cos(a) * s, 2 + N() * 6, Math.sin(a) * s); puffs.emit(x + Math.cos(a) * .3, y + N() * k, Math.sin(a) * .3, (.4 + N() * .4) * k, 1.8 + N() * 2, { vx: Math.cos(a) * (1 + N() * 3), vy: N() * 4.5, vz: Math.sin(a) * 2, grow: .8 * k, glow: 4.5, tone: .22 + N() * .2, floor: GROUND - .5 }); }
    flash.position.set(x, y, .6);
  }
  const WHY = {
    flat: 'You tilted too early. The thrust pointed sideways, so too little of it was left to beat gravity.',
    quit: 'You let go too soon. With the engine off, gravity was the only force left, and it pulled the rocket back.',
    dry: 'Fuel ran out before orbital speed. With nothing left to throw backwards, nothing pushed you forwards.',
    gone: 'Too fast. Gravity can bend this path but never close it, so the rocket will not come back. Let go sooner.',
    stuck: 'No fuel left to brake. Nothing pushes on you up here, so you will circle for ever. Save some fuel.',
    hard: 'It hit the sea at {v} m/s. Drag alone cannot slow it enough. The parachute adds more air to push against.',
    late: 'The parachute opened too late. It needs time to push back. It hit the sea at {v} m/s.'
  };
  const say = (s, hold = 0) => { if (hold) msgT = hold; else if (msgT > 0) return; message = s; if (shown !== s) $('m-say').textContent = shown = s; };
  const txt = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; }, off = (id, v) => { const e = $(id); if (e.disabled !== v) e.disabled = v; };
  function restart(text) {
    reset(); events.length = 0; old = []; s1.visible = s2.visible = true; age = orbitT = 0; ang = 0; plan.ok = false; msgT = 0; path.n = 0; path.land = null; tilt.set(0); Object.assign(cam, { w: 0, k: 0, rs: .15, pv: 12, co: 12, sF: .15 }); look(0, true); Object.assign(was, cam);
    for (const o of [s1, s2, cap]) o.visible = true; for (const b of bits) b.visible = false; floats.visible = chute.visible = false; flash.material.opacity = 0; puffs.clear(); say(text || 'On the pad. Hold to burn. There is nobody on board, so try things.', text ? 6 : 0);
  }
  function press(on) {
    if (on && (S.phase === 'home' || S.phase === 'fail' && age > .8)) { if (S.phase === 'fail') restart(); return; }
    if (on && S.stage === 3) { say(S.chute ? 'Just hang on. The parachute does the work now.' : 'The engine is gone. The air does the braking now.', 3); return; }
    S.burn = on && (S.phase === 'pad' || S.phase === 'up' || S.phase === 'orbit'); if (S.burn) Deck.wake(2);
  }
  function openChute() {
    if (S.stage !== 3 || S.chute || S.phase !== 'entry') return; const v = speed();
    if (v > RIP) { say(`Not yet. At ${Math.round(v)} m/s the air would tear it. Wait until you are under ${RIP} m/s.`, 2.5); Deck.sound('tick'); return; }
    S.chute = true; Deck.sound('whoosh', 1); say('Parachute open. Much more air has to be pushed aside, so the drag is much bigger.', 5);
  }
  function handle(e) {
    if (e === 'liftoff') { Deck.sound('boom', .6); say('Lift-off. Hot gas goes down, the rocket goes up. Keep holding.', 3.5); }
    if (e === 'drop') { shed(s1, true); Deck.sound('steel', .8); Deck.sound('pop', .5); say('First stage empty, so it is dropped. Less mass, so the same push gives more acceleration.', 4.5); }
    if (e === 'orbit') { Deck.award('mission', 1); Deck.score('mission', 500); predict(); findMark(); tilt.set(-90); orbitT = 0; say('Orbit. The computer cut the engine and turned you backwards, ready to brake. You are falling around the planet.', 7); }
    if (e === 'entry') { shed(s2, false); Deck.sound('steel', .6); say('Capsule free, heat shield first. The air pushes back on it: drag slows you down.', 5); }
    if (e === 'home') {
      age = 0; Deck.sound('splash', 1); Deck.sound('thud', .5); const m = S.miss; Deck.award('mission', m <= NEAR ? 3 : 2); Deck.score('mission', points()); homeX = 1; Deck.wake(12);
      say(`Down at ${S.hit.toFixed(1)} m/s, ${m < 1000 ? Math.round(m / 10) * 10 + ' m' : (m / 1000).toFixed(1) + ' km'} from the ship, with ${Math.round(S.f2 / FUEL2 * 100)}% of the upper-stage fuel left. ${points().toLocaleString('en-US')} points.`, 60);
      for (let i = 0; i < 50; i++) { const a = N() * TAU, s = 1 + N() * 2.6; puffs.emit(cam.px + Math.cos(a) * .4, GROUND + .1, Math.sin(a) * .4, .14 + N() * .14, .7 + N() * .9, { vx: Math.cos(a) * s, vy: 1.5 + N() * 3.4, vz: Math.sin(a) * s, grow: .5, tone: 1, floor: GROUND }); }
    }
    if (e === 'fail') { age = 0; if (S.why !== 'gone' && S.why !== 'stuck') boom(); else Deck.sound('wrong'); say(WHY[S.why].replace('{v}', S.hit.toFixed(0)), 5); }
  }
  function talk() {
    if (S.phase === 'pad') return say(message || 'On the pad. Hold to burn.');
    if (S.phase === 'up') {
      const a = Math.round(advise.tilt / 5) * 5; if (!S.burn && S.thr <= 0) return say(advise.coast ? `You are high enough and still climbing. Coast until the arrow comes back, then burn again.` : S.f2 <= 0 ? 'Out of fuel. Only gravity is left.' : S.x * S.vx + S.y * S.vy > 0 ? 'Engine off. Gravity is slowing the climb. Hold to burn.' : 'Engine off. Gravity is pulling it down faster and faster. Hold to burn.');
      return say(height() < 45 ? 'Go straight up first. Then lean over a little at a time.' : advise.coast ? 'Climbing fast enough. Let go for a moment and coast.' : S.peri > -3000 ? `Nearly there. Keep pushing sideways to miss the ground on the way down.` : `Follow the white arrow: tilt about ${a}°. Up beats gravity, sideways gains the speed you need.`);
    }
    if (S.phase === 'orbit') {
      if (S.f2 <= 0) return say('Fuel gone.'); if (path.land != null) { const m = near(path.land); return say(m < NEAR ? 'The path now ends at the ship. Let go.' : S.burn ? 'Braking. The end of the line shows where you will come down.' : `The path ends ${(m / 1000).toFixed(1)} km from the ship. Short burns move it.`); }
      if (S.tilt > 0 && S.burn) return say('You are speeding up, so the path grows. To come home, point backwards.');
      return say(S.burn ? 'Braking. Slower means the path sinks into the air.' : toMark() < .2 ? 'Now: hold to burn, and stop when the line ends at the ship.' : 'Engine off, and you keep going. Wait for the white ring, then brake. The clock runs 5 times faster.');
    }
    if (S.phase === 'entry') say(S.chute ? 'Drag now balances gravity, so your speed stays steady.' : speed() > RIP ? 'The faster you go, the harder the air pushes back. The glow is exaggerated here.' : 'Slow enough. Open the parachute.');
  }

  // Map: the free path and what is on the ground
  function map() {
    const { c, w, h } = Deck.plot('m-plot'), hi = S.phase === 'pad' ? 1200 : clamp(isFinite(S.apo) ? S.apo : 9000, 1200, 9000), k = (h / 2 - 5) / (R + hi), x0 = h / 2 + 6, y0 = h / 2, X = (a, r) => x0 + Math.sin(a) * r * k, Y = (a, r) => y0 - Math.cos(a) * r * k;
    c.fillStyle = 'rgba(120,180,255,.22)'; c.beginPath(); c.arc(x0, y0, (R + TOP) * k, 0, TAU); c.fill(); c.fillStyle = '#2d63ad'; c.beginPath(); c.arc(x0, y0, R * k, 0, TAU); c.fill();
    if (path.n > 1 && S.phase !== 'pad' && S.phase !== 'home') { c.strokeStyle = LIME; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < path.n; i += 2) c[i ? 'lineTo' : 'moveTo'](x0 + path.x[i] * k, y0 - path.y[i] * k); c.stroke(); }
    const dot = (a, r, s, col) => { c.fillStyle = col; c.beginPath(); c.arc(X(a, r), Y(a, r), s, 0, TAU); c.fill(); }; dot(0, R, 3.5, '#fff'); c.fillStyle = '#ff9d5c'; c.fillRect(X(SHIP, R) - 4, Y(SHIP, R) - 4, 8, 8); if (S.phase === 'orbit' && plan.ok) { c.strokeStyle = '#fff'; c.lineWidth = 2; c.beginPath(); c.arc(X(plan.a, plan.r), Y(plan.a, plan.r), 5, 0, TAU); c.stroke(); } dot(S.turn, R + height(), 5, LIME);
    const tx = h + 22, line = Math.min(22, h / 5); let y = h / 2 - line * 1.1; c.fillStyle = '#fff'; const put = s => { c.fillText(s, tx, y); y += line; };
    const m = v => v < 0 ? 'under the ground' : v > 1e5 ? 'never ends' : Math.round(v / 10) * 10 >= 1000 ? (Math.round(v / 10) * 10).toLocaleString('en-US') + ' m' : Math.round(v / 10) * 10 + ' m';
    if (S.phase === 'pad' || S.phase === 'home' || S.phase === 'fail') { put('White dot: launch pad'); put('Orange: recovery ship'); put('Pale ring: air, up to 900 m'); } else { put('Path tops out: ' + m(S.apo)); put('Lowest point: ' + m(S.peri)); put(S.orbit ? 'Clock × ' + (S.clock < 1 ? S.clock.toFixed(1) : Math.round(S.clock)) : 'Orbit: lowest over 900 m'); }
  }

  const hold = { on: false, t0: 0 };
  Deck.scene({
    id: 'mission', w: 11, h: 10, tilt: [.05, -.08],
    goal: 'Reach orbit: burn, and follow the white arrow.',
    more: ['Brake, re-enter and splash down softly.', 'Splash down within 500 m of the recovery ship.'],
    ask: { q: 'You reach orbit and the engine switches off. What happens next?', a: ['It slows down and stops', 'It keeps going round', 'It falls straight down'], right: 1, why: 'No air drags on it up there, so it keeps its speed. Gravity only bends its path around the planet.' },
    best: { show: v => v.toLocaleString('en-US') + ' points' },
    tags: [{ el: $('m-t1'), at: tagA }, { el: $('m-t2'), at: tagB }],
    keys(k, down) {
      const el = document.activeElement, busy = el && el.tagName === 'BUTTON' && el.id !== 'm-fire';
      if (k === ' ' && !busy) { if (!down) press(false); else if (!S.burn) press(true); return true; }
      if (down && (k === 'ArrowLeft' || k === 'ArrowRight') && (S.phase === 'up' || S.phase === 'orbit' || S.burn)) { tilt.set(clamp(S.tilt + (k === 'ArrowRight' ? 5 : -5), -90, 90)); return true; }
      return false;
    },
    grab(e) { if (S.phase === 'home' || S.phase === 'fail' || S.stage === 3 || Deck.toRay(e, cam.px, cam.py, 0) > Math.max(1.7, 40 / px)) return false; hold.on = true; hold.t0 = S.tilt; press(true); return true; },
    drag(e) { if (hold.on && Math.abs(e.ux) > .15) tilt.set(clamp(Math.round(hold.t0 + e.ux * 24), -90, 90)); },
    drop() { hold.on = false; press(false); },
    init(g) {
      g0 = g; world(g); complex(g); vessel(g); vehicle(g); plume = new Plume(g); wake = new Plume(g); puffs = new Puffs(g, 240); fire = new Deck.Fire(g, 200); glow = pool(g); guide = arrow(g, 0xffffff, .05); guide.mat.opacity = .9;
      flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow.material.map, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 })); flash.renderOrder = 7; g.add(flash);
      const junk = [metal(0x3a3634, .6), paint(0xb9b6ae, .55), paint(0x9fbe1c, .5)], jg = [slab([[-.16, -.05], [.14, -.07], [.17, .05], [-.1, .08]], .02, .006), new THREE.BoxGeometry(.12, .05, .09), rod(.02, .26, 8)]; for (let i = 0; i < 24; i++) { const b = part(g, jg[i % 3], junk[i * 7 % 3]); b.v = V3(); b.w = V3(); b.visible = false; bits.push(b); }
      tilt = Deck.range('m-a', v => { S.tilt = v; return v + '°'; });
      const b = $('m-fire'); b.style.touchAction = 'none'; b.style.userSelect = b.style.webkitUserSelect = 'none'; b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} press(true); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(k, () => press(false)); b.addEventListener('contextmenu', e => e.preventDefault());
      b.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); if (!e.repeat) press(true); } }); b.addEventListener('keyup', e => { if (e.key === 'Enter') press(false); });
      $('m-a').addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); if (!e.repeat) press(true); } }); addEventListener('blur', () => press(false));
      // After a mouse click the space bar must burn, not press the same button again.
      const on = (id, fn) => $(id).addEventListener('click', e => { Deck.wake(3); fn(); if (e.detail) $(id).blur(); }); on('m-turn', () => tilt.set(S.tilt === -90 ? 90 : -90)); on('m-chute', openChute); on('m-reset', () => restart());
      for (const id of ['m-t1', 'm-t2']) $(id).style.textShadow = '0 0 5px #14161a, 0 1px 3px #14161a'; restart();
    },
    step(dt, t) {
      const slot = $('mission').querySelector('.slot'); px = Math.max(1, Math.min(slot.clientWidth / 11, (slot.clientHeight - 46) / 10)); frame++; msgT -= dt; Object.assign(was, { s: cam.s, phi: cam.phi, cx: cam.cx, cy: cam.cy });
      const flying = S.phase === 'up' || S.phase === 'orbit' || S.phase === 'entry'; if (flying) Deck.wake(.5);
      if (dt && (flying || S.burn)) advance(dt); while (events.length) handle(events.shift());
      if (S.phase === 'home' || S.phase === 'fail') { age += dt; if (S.phase === 'fail') { Deck.wake(.5); if (age > 5) restart(WHY[S.why].replace('{v}', S.hit.toFixed(0)) + ' Ready for another try.'); } }
      if (S.phase === 'up') advice(); if (flying && frame % 5 === 0) { predict(); drawPath(); if (S.phase === 'orbit' && !S.burn && S.thr <= 0 && frame % 300 === 0 && path.land == null) findMark(); }
      if (S.phase === 'orbit' && !S.burn) { orbitT += dt; if (orbitT > 4) Deck.reveal('mission'); }
      look(dt); if (Math.abs(cam.s / was.s - 1) < 1.5) { carry(puffs.p); carry(fire.p); }
      const h = height(), v = speed(), rs = cam.rs, dens = Math.exp(-h / HS), n01 = clamp(S.q * 6), up = cam.beta;

      // Attitude on screen: tilt from the local vertical; the free capsule leads with its shield, then hangs upright
      let a = up + S.att * RAD; if (S.stage === 3) { const back = Math.atan2(-S.vx, -S.vy) - cam.phi; a = S.phase === 'home' ? up + .1 * Math.sin(t * 1.3) * Math.exp(-age * .1) : S.chute ? up + .12 * Math.sin(t * 1.5) * (1 - .5 * S.open) : back + .05 * Math.sin(t * 9) * n01; }
      let d = (a - ang) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; ang += d * (S.stage === 3 ? 1 - Math.exp(-dt * 5) : 1);
      const shake = S.thr * dens * .02 + n01 * .015, x = cam.px + (N() - .5) * shake, y = cam.py + (N() - .5) * shake + (S.phase === 'home' ? .05 * Math.sin(t * 1.9) - .1 * Math.exp(-age * 2) : 0);
      if (S.stage === 1) place(s1, x, y, ang, rs, cam.pv); if (S.stage < 3) place(s2, x, y, ang, rs, cam.pv); place(cap, x, y, ang, rs, cam.pv); axis.set(Math.sin(ang), Math.cos(ang), 0);
      for (const o of old) { o.t += dt; const q = o.off + (.25 * o.t + .35 * o.t * o.t) * (.4 + 3 * o.rs), k = o.rs * Math.max(.05, 1 - o.t / 5), b = o.a + o.spin * o.t * o.t * .4; place(o.o, cam.px - Math.sin(o.a) * q, cam.py - Math.cos(o.a) * q, b, k, o.pv); if (o.t > 4.8) o.o.visible = false; }

      // Ground, sky, fixed things
      const near0 = ease(.3, .12, Math.abs(cam.th)), Rm = R + (DECK - 1.4) * near0 * (S.stage < 3 ? 1 : 0), sx = Math.sin(up), sy = Math.cos(up), Ru = Rm * cam.s;
      U.Ru.value = Ru; U.A.value = Math.min(Math.PI, 95 / Ru); U.th.value = cam.th; U.near.value = ease(.0015, .008, cam.s); U.sc.value = cam.s; U.t.value = t % 1000; U.C.value.set(cam.cx, cam.cy); U.box.value.set(0, -23 / px, slot.clientWidth / 2 / px, slot.clientHeight / 2 / px);
      { const q = slot.getBoundingClientRect(), k = Deck.renderer.getPixelRatio(), off = $('mission').getBoundingClientRect().left / innerWidth, no = 1e6;
        U.scr2.value.set(q.left / innerWidth - off > .15 ? q.left * k : -no, q.bottom < innerHeight * .88 ? (innerHeight - q.bottom) * k : -no, no, q.top > innerHeight * .12 ? (innerHeight - q.top) * k : no);
        U.scr.value.set(clamp(1 - Math.abs(off)), 0, Math.min(q.width, q.height) * .2 * k, 0); }
      planet.position.set(cam.cx + sx * Ru, cam.cy + sy * Ru, 0); planet.rotation.z = -up;
      const fix = (o, an, min, dy = 0) => { at(an, dy); o.position.copy(spot); const b = an - cam.k * TAU - cam.phi; o.rotation.z = -b; o.scale.setScalar(Math.max(cam.s, min)); o.visible = Math.abs(spot.x) < 16 && spot.y > -16; };
      fix(site, cam.k * TAU, .0095); if (cam.w > .5) site.position.addScaledVector(dir.set(Math.sin(-cam.phi), Math.cos(-cam.phi), 0), 5.5 * site.scale.x);
      if (S.phase === 'home') { ship.visible = age > 1; ship.scale.setScalar(cam.s * .9); ship.rotation.z = .012 * Math.sin(t * 1.1); const q = lerp(15, 5.6, ease(1, 8, age)) * homeX; ship.position.set(q, GROUND + .03 * Math.sin(t * 1.4) + .15, -1.6); ship.rotation.y = homeX > 0 ? Math.PI : 0; if (dt && age > 1 && age < 8 && N() < dt * 24) puffs.emit(q - homeX * 3.4, GROUND + .1, -1, .12, .9, { vx: homeX * .8, vy: .7, grow: .4, tone: 1, floor: GROUND }); }
      else { ship.rotation.y = 0; fix(ship, Math.round((S.turn - SHIP) / TAU) * TAU + SHIP, .0115); if (cam.w < .5 && Math.abs(ship.position.x) + 26 * ship.scale.x > slot.clientWidth / 2 / px) ship.visible = false; }

      // Exhaust, smoke, light
      const first = S.stage === 1, nz = first ? 0 : 13.1, thr = S.thr; from.set(x + axis.x * (nz - cam.pv) * rs, y + axis.y * (nz - cam.pv) * rs, 0); dir.copy(axis).negate();
      const gap = first && S.turn < .02 ? from.y - (GROUND + DECK * cam.s) : 99; plume.set(from, dir, Math.min((first ? 17 : 11) * rs, Math.max(.6, gap + .5)), (first ? 1.55 : .85) * rs * (1.5 - .5 * dens), thr, t); (first ? bellA : bellB).emissive.setRGB(1, .2, .03).multiplyScalar(thr * .3);
      if (dt && thr > .1) {
        const g1 = gap < 5 ? clamp(1 - gap / 5) : 0; for (let i = Deck.some(dt * 100 * g1); i--;) { const q = N() * TAU, s = (1.6 + N() * 3) * (.4 + g1), c = Math.cos(q); puffs.emit(from.x + c * .3, GROUND + DECK * cam.s + .1, Math.sin(q) * .5, .2 + N() * .18, 1.6 + N() * 2.2, { vx: c * s * 1.4, vy: .3 + N() * .6, vz: Math.sin(q) * s * .8, grow: .75, glow: .8 * thr, tone: .85 + N() * .15, floor: GROUND + DECK * cam.s, drag: 1.1 }); }
        for (let i = Deck.some(dt * 42 * dens); i--;) puffs.emit(from.x + dir.x * 1.6 + (N() - .5) * .16, from.y + dir.y * 1.6, (N() - .5) * .2, 1.4 * rs, 1.6 + N() * 1.4, { vx: dir.x * 1.4 + (N() - .5) * .4, vy: dir.y * 1.4, vz: (N() - .5) * .4, grow: .3 + rs, glow: .7, tone: .95, floor: GROUND - 1 });
        for (let i = Deck.some(dt * 22); i--;) fire.emit(2, from.x, from.y, 0, .02 + N() * .025, .3 + N() * .4, dir.x * 5 + (N() - .5) * 2, dir.y * 5 + (N() - .5) * 2, (N() - .5) * 2);
        Deck.lamp(g0, lamp.copy(from).addScaledVector(dir, .5).setZ(.4), 2.1 * thr);
      }
      glow.visible = gap < 5; glow.position.set(from.x, GROUND + DECK * cam.s + .03, 0); glow.material.opacity = thr * clamp(1 - gap / 5); glow.scale.setScalar(3);
      if (S.phase === 'pad' && dt && N() < dt * 9) puffs.emit(x + .3, y + N() * 1.2, .3, .05, 1.2, { vx: .5 + N() * .4, vy: -.25, grow: .3, tone: 1 });   // venting oxygen
      Deck.hum('rocket', thr * (.35 + .65 * dens)); Deck.hum('wind', S.stage === 3 && S.phase === 'entry' ? clamp(.15 + n01 + v / 400) : 0);

      // Re-entry glow and parachute
      const hot = S.phase === 'entry' ? n01 : 0; mats.shield.emissive.setRGB(1, .28, .05).multiplyScalar(lerp(0, 1.5, hot)); shock.visible = hot > .02; shock.material.uniforms.k.value = hot * (.85 + .15 * Math.sin(t * 40));
      from.set(x - axis.x * 2.3 * rs, y - axis.y * 2.3 * rs, 2.5 * rs); wake.set(from, axis, 22 * rs, 2.3 * rs, hot * .6, t + 9); if (hot > .1 && dt) { for (let i = Deck.some(dt * 60 * hot); i--;) fire.emit(2, x + (N() - .5) * 4 * rs, y + (N() - .5) * 4 * rs, .2, .025 + N() * .03, .4 + N() * .5, axis.x * 5 + (N() - .5) * 1.4, axis.y * 5 + (N() - .5) * 1.4, (N() - .5)); Deck.lamp(g0, lamp.set(x - axis.x * .8, y - axis.y * .8, .5), 2.2 * hot); }
      chute.visible = S.chute && (S.phase === 'entry' || age < 4); if (chute.visible) { const o = S.phase === 'home' ? 1 : S.open, fall = S.phase === 'home' ? ease(.3, 3.6, age) : 0; chute.position.set(x + axis.x * 2.2 * rs, y + axis.y * 2.2 * rs, 0); chute.rotation.z = -ang * .6 + .05 * Math.sin(t * 1.1) - fall * 1.5 * homeX; const b = .12 + .88 * Math.sqrt(o) * (1 + .02 * Math.sin(t * 5)); chute.scale.set(rs * b, rs * (.55 + .45 * Math.sqrt(o)) * (1 - .75 * fall), rs * b); }
      floats.visible = S.phase === 'home' && age > .6; if (floats.visible) floats.children.forEach(o => { const q = ease(.6, 1.8, age); o.visible = q > .02; });

      // Wreckage
      flash.material.opacity = S.phase === 'fail' && !cap.visible ? Math.max(0, 1 - age * 2.4) : 0; flash.scale.setScalar(4 + age * 6);
      if (S.phase === 'fail' && !cap.visible) for (const b of bits) { b.v.y -= 7 * dt; b.position.addScaledVector(b.v, dt); b.rotation.x += b.w.x * dt; b.rotation.y += b.w.y * dt; if (cam.w < .5 && b.position.y < GROUND + .03) { b.position.y = GROUND + .03; b.v.multiplyScalar(.5); b.v.y = Math.abs(b.v.y) * .4; b.w.multiplyScalar(.5); } }

      // Path, rings, suggestion
      ribbon.visible = flying && h > 25 && path.n > 2; ribbon.position.set(cam.cx, cam.cy, 0); ribbon.rotation.z = cam.phi; ribbon.scale.setScalar(cam.s); ribbon.material.uniforms.w.value = Math.max(.026, 1.1 / px) / cam.s;
      landRing.visible = flying && S.orbit && path.land != null; if (landRing.visible) { at(path.land, 0); landRing.position.copy(spot).setZ(.1); }
      const mark = S.phase === 'orbit' && plan.ok && path.land == null; markRing.visible = mark; if (mark) { at(plan.a, plan.r - R); markRing.position.copy(spot).setZ(.1); markRing.scale.setScalar(1 + .22 * Math.sin(t * 5)); }
      const tip = S.phase === 'up' && h > 30 && !advise.coast; guide.visible = tip; if (tip) { const q = up + advise.tilt * RAD, l = (cam.w < .5 ? 13 : 9) * rs + .15; guide.position.set(cam.px + Math.sin(q) * l, cam.py + Math.cos(q) * l, .3); guide.rotation.z = -q; guide.size(lerp(1.1, .75, cam.w)); tagC.set(guide.position.x + Math.sin(q) * 1.4 + .5, guide.position.y + Math.cos(q) * 1.25, 0); }
      txt('m-t1', S.phase === 'pad' ? '' : S.phase === 'up' ? h < 30 ? '' : advise.coast ? 'Let go and coast' : `Tilt ${Math.round(advise.tilt / 5) * 5}°` : S.phase === 'entry' && !S.chute ? `${Math.round(v)} m/s` : ''); tagA.set(clamp(tip ? tagC.x : cam.px - 1.9, -4.6, 4.6), clamp(tip ? tagC.y : cam.py + .7, -4, 4.1), 0);
      const B = $('m-t2'); if (mark) { txt('m-t2', 'Brake here'); tagB.copy(markRing.position); tagB.y += .2; } else if (flying && S.orbit && ship.visible && cam.w > .3) { txt('m-t2', 'Recovery ship'); tagB.copy(ship.position); tagB.y += tagB.y > 0 ? .35 : -.75; } else txt('m-t2', '');

      fire.step(dt, t); puffs.step(dt); talk(); if (frame % 3 === 0) map();
      txt('m-h', h < 9999 ? Math.round(Math.max(0, h)).toLocaleString('en-US') + ' m' : (h / 1000).toFixed(1) + ' km'); txt('m-v', Math.round(v) + ' m/s'); txt('m-fuel', Math.ceil((S.f1 + S.f2) / (FUEL1 + FUEL2) * 100) + '%');
      off('m-fire', S.stage === 3 && S.phase !== 'fail'); off('m-turn', !(S.phase === 'orbit' || S.phase === 'up')); off('m-chute', !(S.stage === 3 && !S.chute && S.phase === 'entry')); txt('m-turn', S.tilt === -90 ? 'Point forwards' : 'Point backwards');
    },
    heat: () => clamp(speed() / 260)
  });
}
