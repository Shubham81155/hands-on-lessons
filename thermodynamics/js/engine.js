/* A hot-air engine running the Carnot cycle. 1 mol of monatomic ideal gas; V in litres, so R*T/V is in kPa.
   The gas sets the piston, the piston turns the crank. Burner and ice take turns under the glass cylinder. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring } = Deck;
  const R = 8.314, V1 = 10, V2 = 20, LEG = 2.5;
  let Th = 600, Tc = 300, phase = 0, tag = '', held = false, pts = [];
  // Hand cranking. turned: phase gained by hand since the last frame, wrong-way wobble taken off.
  const BINS = new Float64Array(40); let bin = 0, binAge = 0, peak = 0, power = 0, steady = 0, turned = 0, way = 1, slack = 0, ever = 0, good = 0, legWas = 0, powShown = '', tick = 0;
  const work = () => R * (Th - Tc) * Math.LN2 / 1000;             // kJ in one cycle

  // State a fraction u along leg 0 to 3.
  function state(leg, u) {
    const k = (Th / Tc) ** 1.5, V3 = V2 * k, V4 = V1 * k;
    const [a, b] = [[V1, V2], [V2, V3], [V3, V4], [V4, V1]][leg], V = a * (b / a) ** u;
    const T = leg === 0 ? Th : leg === 2 ? Tc : leg === 1 ? Th * (V2 / V) ** (2 / 3) : Tc * (V4 / V) ** (2 / 3);
    return { V, T, p: R * T / V, V3 };
  }
  const now = () => state(Math.floor(phase) % 4, phase % 1);

  function figures() {
    $('e-eff').textContent = Math.round((1 - Tc / Th) * 100) + '%';
    $('e-w').textContent = (R * (Th - Tc) * Math.LN2 / 1000).toFixed(2) + ' kJ';
    $('e-qc').textContent = (R * Tc * Math.LN2 / 1000).toFixed(2) + ' kJ';
  }

  function draw(cur) {
    const { c, w, h } = Deck.plot('e-plot'), L = 24, B = h - 22, P = R * Th / V1 * 1.06, VM = cur.V3 * 1.04;
    const X = V => L + V / VM * (w - L - 4), Y = p => B - p / P * (B - 4);
    c.globalAlpha = .6; c.lineWidth = 1; c.beginPath(); c.moveTo(L, 2); c.lineTo(L, B); c.lineTo(w, B); c.stroke();
    c.globalAlpha = 1;
    c.textAlign = 'right'; c.fillText('volume', w - 2, h - 5);
    c.save(); c.translate(14, 4); c.rotate(-Math.PI / 2); c.fillText('pressure', 0, 0); c.restore();
    pts = [];
    for (let leg = 0; leg < 4; leg++) for (let i = 0; i < 24; i++) { const q = state(leg, i / 24); pts.push([X(q.V), Y(q.p)]); }
    c.beginPath(); pts.forEach(p => c.lineTo(...p)); c.closePath();
    c.globalAlpha = .18; c.fill(); c.globalAlpha = 1; c.lineWidth = 2; c.stroke();
    c.fillStyle = '#ffe27a'; c.beginPath(); c.arc(X(cur.V), Y(cur.p), 6, 0, 7); c.fill();
  }

  // --- The machine. Cylinder along x, crankshaft along z. ---
  const X0 = -7, BORE = 1.7, HMIN = .9, CR = 1.35, ROD = 4.6, PIN = .5;      // hot end, bore, clearance, crank radius, rod length, wrist pin offset
  const XC = X0 + HMIN + PIN + CR + ROD, FLOOR = -3.15, TUBE = HMIN + 2 * CR + 1;
  let piston, conrod, crank, gas, fire, trolley, flameRing, cap, angle = Math.PI, flow = 0;

  function build(g) {
    const steel = metal(0xd4d8de, .22), dark = metal(0x55585e, .42), brass = metal(0xe0aa4c, .22), copper = metal(0xd97a4a, .28);
    const enamel = paint(0x0d5b40), iron = paint(0x23262a, .5), wood = new THREE.MeshStandardMaterial({ color: 0x6b3a1e, roughness: .55, envMap: Deck.env, envMapIntensity: .5 });
    const lie = m => { m.rotation.z = Math.PI / 2; return m; }, face = m => { m.rotation.x = Math.PI / 2; return m; };

    // Bed
    part(g, new THREE.BoxGeometry(12, .5, 6), wood, -2.3, FLOOR - .45, 0);
    part(g, new THREE.BoxGeometry(11.4, .2, 5.4), enamel, -2.3, FLOOR - .1, 0);
    for (const x of [-7.6, 3]) for (const z of [-2.4, 2.4]) { part(g, new THREE.CylinderGeometry(.16, .16, .16, 6), brass, x, FLOOR + .06, z); }

    // Cylinder: glass between bolted flanges, finned hot end
    const glass = lie(new THREE.Mesh(new THREE.CylinderGeometry(BORE + .08, BORE + .08, TUBE, 72, 1, true), Deck.glassMat()));
    glass.position.x = X0 + TUBE / 2; glass.renderOrder = 3; g.add(glass);
    cap = metal(0xb9bcc2, .35);
    lie(part(g, rod(BORE + .1, .3, 72), cap, X0 - .16));
    for (let i = 0; i < 4; i++) lie(part(g, rod(BORE + .32 - i * .06, .09, 72), cap, X0 - .42 - i * .2));
    lie(part(g, rod(.5, .9), cap, X0 - .7));
    for (const x of [X0 + .02, X0 + TUBE]) lie(part(g, ring(BORE + .02, BORE + .5, .24), steel, x));
    for (let i = 0; i < 4; i++) {
      const a = Math.PI / 4 + i * Math.PI / 2, y = Math.sin(a) * (BORE + .32), z = Math.cos(a) * (BORE + .32);
      lie(part(g, rod(.07, TUBE + .5, 16), steel, X0 + TUBE / 2, y, z));
      for (const x of [X0 - .17, X0 + TUBE + .2]) lie(part(g, new THREE.CylinderGeometry(.15, .15, .14, 6), brass, x, y, z));
    }
    for (const x of [X0 - .02, X0 + TUBE]) {                         // saddles
      const s = new THREE.Shape([[-1.5, FLOOR], [1.5, FLOOR], [1.05, -1.25], [-1.05, -1.25]].map(p => new THREE.Vector2(...p)));
      const m = part(g, new THREE.ExtrudeGeometry(s, { depth: .3, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 }), enamel, x - .15); m.rotation.y = Math.PI / 2;
    }

    // Piston with rings and wrist pin
    piston = new THREE.Group(); g.add(piston);
    lie(part(piston, rod(BORE - .03, .24, 72), steel, .12));
    lie(part(piston, ring(BORE - .3, BORE - .03, .75), steel, .5));
    for (const x of [.24, .4]) lie(part(piston, ring(BORE - .1, BORE + .01, .07), iron, x));
    face(part(piston, rod(.16, 2.6), dark, PIN));

    // Connecting rod: origin at the wrist pin, pointing to +x
    conrod = new THREE.Group(); g.add(conrod);
    const web = new THREE.Shape([[0, -.2], [ROD, -.32], [ROD, .32], [0, .2]].map(p => new THREE.Vector2(...p)));
    part(conrod, new THREE.ExtrudeGeometry(web, { depth: .12, bevelEnabled: false }), steel, 0, 0, -.06);
    for (const k of [-1, 1]) { const f = part(conrod, new THREE.BoxGeometry(ROD - .5, .09, .3), steel, ROD / 2, k * .24); f.rotation.z = k * .026; }
    face(part(conrod, ring(.17, .4, .4, 40), steel)); face(part(conrod, ring(.2, .52, .42, 48), steel, ROD));
    face(part(conrod, ring(.19, .28, .46, 40), brass, ROD));

    // Crankshaft and flywheel turn together
    crank = new THREE.Group(); crank.position.x = XC; g.add(crank);
    face(part(crank, rod(.24, 3.9), steel, 0, 0, -1.55));
    const w = new THREE.Shape(); w.absarc(0, 0, 1.55, Math.PI * .68, Math.PI * 1.32); w.lineTo(CR + .1, -.36); w.absarc(CR, 0, .36, -Math.PI / 2, Math.PI / 2); w.closePath();
    part(crank, new THREE.ExtrudeGeometry(w, { depth: .24, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2, curveSegments: 40 }), dark, 0, 0, -.58);
    face(part(crank, rod(.19, .75), steel, CR, 0, 0)); face(part(crank, rod(.3, .1), brass, CR, 0, .3));
    const FZ = -1.75;
    face(part(crank, ring(2.4, 2.85, .74), enamel, 0, 0, FZ)); face(part(crank, ring(2.83, 2.93, .78), steel, 0, 0, FZ));
    face(part(crank, ring(.2, .62, .9, 48), brass, 0, 0, FZ));
    for (let i = 0; i < 6; i++) { const s = part(crank, new THREE.CylinderGeometry(.12, .19, 1.95, 16), enamel); s.position.set(Math.cos(i * Math.PI / 3) * 1.5, Math.sin(i * Math.PI / 3) * 1.5, FZ); s.rotation.z = i * Math.PI / 3 - Math.PI / 2; }

    for (const z of [-.95, -2.95]) {                                   // bearing stands
      const s = new THREE.Shape(); s.moveTo(-1.15, FLOOR); s.lineTo(1.15, FLOOR); s.lineTo(.46, -.05); s.absarc(0, 0, .46, 0, Math.PI); s.closePath();
      part(g, new THREE.ExtrudeGeometry(s, { depth: .22, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 2 }), enamel, XC, 0, z - .11);
      face(part(g, ring(.24, .36, .34, 40), brass, XC, 0, z));
    }

    // Burner and ice share a trolley that rolls under the cylinder
    trolley = new THREE.Group(); g.add(trolley);
    flameRing = Deck.burner(trolley, -4.75, FLOOR + .5, 0, .85, .8);
    const tray = part(trolley, new THREE.BoxGeometry(2.9, .16, 1.9), copper, -4.75, FLOOR + .16, -2.6);
    tray.castShadow = false;
    const ice = new THREE.MeshStandardMaterial({ color: 0xbfe6ff, roughness: .12, metalness: 0, envMap: Deck.env, envMapIntensity: 1.6, transparent: true, opacity: .82, emissive: 0x1b4a6b, flatShading: true });
    for (let i = 0; i < 14; i++) {
      const s = .5 + Math.random() * .2, m = part(trolley, new THREE.BoxGeometry(s, s, s), ice, -5.75 + (i % 5) * .5, FLOOR + .5 + (i > 9 ? .52 : 0), -2.6 + (i % 2 ? .42 : -.42));
      m.rotation.set((Math.random() - .5) * .5, Math.random() * 3, (Math.random() - .5) * .5);
    }
    gas = new Deck.Gas(g, 200, .16); fire = new Deck.Fire(g, 260);
  }

  function pose(dt, cur) {
    // Stroke is fixed by the crank, so volume is drawn from smallest to largest over it.
    const f = clamp((cur.V - V1) / (cur.V3 - V1)), h = HMIN + 2 * CR * f, x = X0 + h, a = XC - (x + PIN);
    piston.position.x = x; conrod.position.x = x + PIN;
    const half = Math.acos(clamp((ROD * ROD - CR * CR - a * a) / (2 * a * CR), -1, 1));
    angle = phase < 2 ? -half : half;                                  // out-stroke, then back
    crank.rotation.z = angle;
    conrod.rotation.z = Math.asin(CR * Math.sin(angle) / ROD);
    gas.step(dt, h, cur.T, BORE, (i, p, q, r, e) => gas.atoms.set(i, X0 + .02 + p, q, r, e));
  }

  let spun = null;
  function crankWork(dt) {
    const hand = spun != null, made = turned / 4 * work(); turned = 0;
    ever += hand ? made / work() : 0;
    good = Tc / Th > .35 ? 0 : good + (hand ? made / work() : held ? 0 : dt / LEG / 4);
    if (good >= 1 && ever >= 1) Deck.done('engine');
    // Work done in the last ten seconds, in quarter-second bins.
    binAge += dt; if (binAge > .25) { binAge -= .25; bin = (bin + 1) % 40; BINS[bin] = 0; }
    BINS[bin] += made; let sum = 0; for (let i = 0; i < 40; i++) sum += BINS[i];
    if (hand) peak = Math.max(peak, sum);
    if (sum >= 20 && Deck.stars('engine')) Deck.award('engine', 2);
    power = lerp(power, hand ? made / dt : held ? 0 : work() / 4 / LEG, 1 - Math.exp(-dt));
    steady = hand && power >= 2 && power <= 2.5 ? steady + dt : 0;
    if (steady > 8 && Deck.stars('engine') > 1) Deck.award('engine', 3);
    tick += dt; if (tick > .12) { tick = 0; const s = Math.max(0, power).toFixed(1) + ' kW'; if (s !== powShown) $('e-pow').textContent = powShown = s; }
  }
  const spot = e => { const p = e.at(-1.4); return { r: Math.hypot(p.x - 2.35 - XC, p.y - 1.1), a: Math.atan2(p.y - 1.1, p.x - 2.35 - XC) }; };
  Deck.scene({
    id: 'engine', w: 13.2, h: 10.4, tilt: [.2, -.42],
    goal: 'Spin the flywheel by hand. Then run a whole cycle at 65% efficiency.',
    more: ['Crank out 20 kJ of work in 10 seconds', 'Crank steadily: stay at 2 to 2.5 kW for 8 seconds'],
    ask: { q: 'Make the cold sink even colder. What happens to the best efficiency?', a: ['It falls', 'It rises', 'Nothing, only heat counts'], right: 1, why: 'The limit is 1 − Tc/Th, so a colder sink helps, just as a hotter source does.' },
    best: { show: v => v.toFixed(0) + ' kJ in 10 s' },
    grab(e) { const s = spot(e); if (s.r > 3.5) return false; spun = s.a; return held = true; },
    drag(e) {
      const a = spot(e).a; let d = a - spun; spun = a;
      if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      const k = Math.min(.4, Math.abs(d) / (Math.PI / 2));
      phase = (phase + k) % 4;                     // either way turns the engine forward
      // Work counts for going round, not for shaking to and fro.
      const s = d * way < 0 ? -k : k; slack = Math.min(0, slack + s);
      if (slack < -2) { way = -way; slack = 0; turned = 0; } else turned += s;
    },
    drop() { held = false; spun = null; if (peak > 5) Deck.score('engine', peak); peak = 0; },
    tags: [{ el: $('e-tag'), at: innerWidth <= 820 ? new THREE.Vector3(-2.2, 4.3, 0) : new THREE.Vector3(0, -5, 0) }],
    init(g) {
      const m = new THREE.Group(); m.position.set(2.35, 1.1, 0); g.add(m); build(m); Deck.shade(g, 18, 10.5, .3, -2.8, -.2, .7);
      Deck.scrub('e-plot', (x, y) => {
        held = true; spun = null; let best = 1e9;
        pts.forEach((p, i) => { const d = Math.hypot(p[0] - x, p[1] - y); if (d < best) { best = d; phase = i / 24; } });
      }, () => { held = false; });
      Deck.range('e-hot', v => { Th = v; figures(); return v + ' K'; });
      Deck.range('e-cold', v => { Tc = v; figures(); if (v <= 280) Deck.reveal('engine'); return v + ' K'; });
    },
    step(dt, t) {
      if (!held) phase = (phase + dt / LEG) % 4;
      const leg = Math.floor(phase), cur = now();
      if (dt) crankWork(dt);
      if (leg !== legWas) { legWas = leg; Deck.sound(leg % 2 ? 'tick' : 'thud', .16 + clamp(power * .06, 0, .3)); }
      Deck.hum('motor', clamp(.08 + power * .12, 0, .8)); Deck.hum('fire', flow * .35); Deck.hum('steam', leg === 2 ? .22 : 0);
      pose(dt, cur);
      // Trolley: burner under the glass, ice under the glass, or neither.
      const z = [0, 1.3, 2.6, 1.3][leg]; trolley.position.z = lerp(trolley.position.z, z, 1 - Math.exp(-dt * 7));
      flow = lerp(flow, leg === 0 ? 1 : .12, 1 - Math.exp(-dt * 6));
      flameRing.position.z = 0;
      const home = trolley.position.z;
      flameRing.burn({ flame: (x, y, zz, s, gasy) => fire.flame(x, y, zz + home, s, gasy) }, dt, flow);
      if (leg === 0) for (let i = Deck.some(dt * 26 * flow); i--;) fire.flame(-4.75 + (Math.random() - .5) * 2.2, -2.05, (Math.random() - .5) * 2.4, .34, false);  // licking round the glass
      if (leg === 2) for (let i = Deck.some(dt * 16); i--;) fire.emit(4, -4.75 + (Math.random() - .5) * 2.8, FLOOR + .9, .4 + (Math.random() - .5) * 1.8, .55, 1.6, (Math.random() - .5) * .5, .35, .3);
      cap.emissive.setRGB(.55, .1, .01).multiplyScalar(clamp((cur.T - 330) / 450));
      fire.step(dt, t);
      const text = [`Hot source, ${Th} K: heat flows in`, 'Insulated: gas expands and cools', `Cold sink, ${Tc} K: heat flows out`, 'Insulated: gas is squeezed and warms'][leg];
      if (text !== tag) $('e-tag').textContent = tag = text;
      draw(cur);
    },
    heat: () => (now().T - 230) / 600
  });
}
