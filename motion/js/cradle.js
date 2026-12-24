/* Slide 6: Newton's cradle. Five equal pendulums a ball's width apart, so two balls touch exactly when their
   angles are equal. Collisions are resolved pair by pair until none is left; steel gives back almost everything. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring } = Deck;
  const N = 5, BR = .68, L = 5.1, TOP = 3.35, ZR = 1.75, BASE = -3.35;       // ball radius, string height, rail height and depth, wood top
  const K = 16, E = .997, DRAG = .055, LIFT = .62;                           // g/L, restitution, air drag, drop angle (rad)
  const X = i => (i - (N - 1) / 2) * BR * 2;
  const th = new Float64Array(N), om = new Float64Array(N), pivots = [], log = [];
  const VMAX = 2 * Math.sqrt(K) * Math.sin(LIFT / 2);
  let pulled = null, lift = null, release = null, flashes = [], clock = 0;

  // One collision: equal masses swap velocities, less a trace lost to heat.
  function collide() {
    for (let pass = 0; pass < 30; pass++) {
      let hit = false;
      for (let i = 0; i < N - 1; i++) {
        if (th[i] <= th[i + 1] + 1e-12) continue;
        const a = om[i], b = om[i + 1], q = th[i];
        th[i] = th[i + 1]; th[i + 1] = q;                                    // the overshoot goes with the momentum
        if (a > b) { om[i] = ((1 - E) * a + (1 + E) * b) / 2; om[i + 1] = ((1 + E) * a + (1 - E) * b) / 2; if (a - b > .25) flash(i, (a - b) / VMAX); }
        hit = true;
      }
      if (!hit) break;
    }
  }
  function tick(h) {
    for (let i = 0; i < N; i++) { om[i] -= K * Math.sin(th[i]) * h; om[i] *= Math.exp(-DRAG * h); th[i] += om[i] * h; }
    collide();
  }
  const momentum = () => { let p = 0; for (let i = 0; i < N; i++) p += om[i] * Math.cos(th[i]); return p / VMAX; };   // 1 = one ball at full drop speed

  function flash(i, k) { const f = flashes[i]; Deck.sound('steel', k * .9); f.material.opacity = Math.min(1, f.material.opacity + k); }

  const say = s => { if ($('n-say').textContent !== s) $('n-say').textContent = s; };
  const raise = (n, side, a) => { for (let i = 0; i < N; i++) { const up = side < 0 ? i < n : i >= N - n; if (up) { th[i] = side * a; om[i] = 0; } else { th[i] *= .86; om[i] = 0; } } };
  // Momentum it will bring to the row, in units of one ball from the Drop 1 height.
  function let_go(n, side, a = LIFT) {
    if (n === N) say('All five swing together. There is nothing to hit.');
    else say(`${n} in…`);
    release = { n, side, best: 0, p: n * Math.sin(a / 2) / Math.sin(LIFT / 2) };
  }
  function drop(n) { pulled = null; release = null; lift = { n, t: 0 }; say(`Lifting ${n}.`); }

  // How many swing out on the far side, judged at the top of the swing.
  function count() {
    if (!release || release.n === N) return;
    const s = -release.side, a = th.map(v => v * s), top = Math.max(...a);
    if (top > release.best) { release.best = top; return; }
    if (release.best < .06 || top > release.best * .985) return;
    const out = [...a].filter(v => v > top * .5).length;
    const { n, p } = release, had = Deck.stars('cradle');
    say(`${n} in, ${out} out. Momentum ${p.toFixed(2)} times one full drop.`);
    if (n === 3) Deck.reveal('cradle');
    if (n === 3 && out === 3) Deck.done('cradle');
    if (had >= 1 && n === 4 && out === 4) Deck.award('cradle', 2);
    if (had >= 2 && n === 4 && out === 4 && Math.abs(p - 1) <= .1) Deck.award('cradle', 3);
    release = null;
  }

  function draw() {
    const { c, w, h } = Deck.plot('n-plot'), L0 = 24, B = h - 22, M = (B + 4) / 2, SPAN = 7;
    const big = Math.max(1, ...log.map(q => Math.abs(q[1])));
    const Y = p => M - p / big * (M - 9), XX = t => w - 10 - (clock - t) / SPAN * (w - 10 - L0);
    c.globalAlpha = .5; c.lineWidth = 1; c.beginPath(); c.moveTo(L0, 2); c.lineTo(L0, B); c.moveTo(L0, M); c.lineTo(w, M); c.stroke();
    c.globalAlpha = 1; c.textAlign = 'right'; c.fillText('time', w - 2, h - 5);
    c.save(); c.translate(14, 4); c.rotate(-Math.PI / 2); c.fillText('momentum', 0, 0); c.restore();
    while (log.length && clock - log[0][0] > SPAN) log.shift();
    c.lineWidth = 2; c.beginPath(); for (const q of log) c.lineTo(XX(q[0]), Y(q[1])); c.stroke();
    c.fillStyle = Deck.LIME; c.beginPath(); c.arc(w - 10, Y(log.length ? log[log.length - 1][1] : 0), 6, 0, 7); c.fill();
  }

  // Walnut, drawn once.
  function walnut() {
    const el = document.createElement('canvas'); el.width = 1024; el.height = 512;
    const c = el.getContext('2d'); c.fillStyle = '#57301a'; c.fillRect(0, 0, 1024, 512);
    for (let i = 0; i < 420; i++) {
      const y = Math.random() * 512, a = 3 + Math.random() * 9, f = .004 + Math.random() * .004, q = Math.random() * 6;
      c.strokeStyle = Math.random() < .55 ? `rgba(38,16,6,${.08 + Math.random() * .26})` : `rgba(190,120,66,${.05 + Math.random() * .15})`;
      c.lineWidth = .5 + Math.random() * 2.2; c.beginPath();
      for (let x = 0; x <= 1024; x += 16) c.lineTo(x, y + Math.sin(x * f + y * .012) * a + Math.sin(x * .011 + q) * 1.5);
      c.stroke();
    }
    const t = new THREE.CanvasTexture(el); t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.repeat.set(1 / 9, 1 / 4.6); t.anisotropy = 8; return t;
  }

  // Mirror steel. The studio map gives the room; the neighbours and the wood are traced exactly.
  const U = { balls: { value: Array.from({ length: N }, () => new THREE.Vector3()) }, inv: { value: new THREE.Matrix4() }, fwd: { value: new THREE.Matrix4() } };
  function mirror() {
    const m = metal(0xf3f5f8, .035); m.envMapIntensity = 1.35;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      const look = 'vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );';
      const chunk = THREE.ShaderChunk.envmap_physical_pars_fragment;
      const at = chunk.lastIndexOf(look);
      s.fragmentShader = s.fragmentShader.replace('#include <envmap_physical_pars_fragment>', `
        uniform vec3 balls[${N}]; uniform mat4 inv, fwd;
        float ballHit(vec3 o, vec3 d, out vec3 c){
          float best = 1e9;
          for (int i = 0; i < ${N}; i++) {
            vec3 q = balls[i] - o; if (dot(q, q) < ${(BR * BR * 1.03).toFixed(4)}) continue;
            float b = dot(q, d), k = b * b - dot(q, q) + ${(BR * BR).toFixed(4)};
            if (b > 0. && k > 0.) { float t = b - sqrt(k); if (t < best) { best = t; c = balls[i]; } }
          }
          return best;
        }
        // Wood seen in the steel, with the balls' soft shadows on it; a = coverage.
        vec4 wood(vec3 o, vec3 d){
          if (d.y > -.02) return vec4(0.);
          vec3 p = o + d * (${BASE.toFixed(2)} - o.y) / d.y; float s = 1.;
          for (int i = 0; i < ${N}; i++) s *= 1. - .6 * exp(-dot(p.xz - balls[i].xz, p.xz - balls[i].xz) * 1.6);
          return vec4(vec3(.44, .235, .12) * s * (.9 + .1 * sin(p.z * 14. + sin(p.x))), smoothstep(.06, 0., max(abs(p.x) - 4.6, abs(p.z) - 2.45)));
        }
        ` + chunk.slice(0, at) + `
        vec3 at = (inv * vec4(cameraPosition - inverseTransformDirection(vViewPosition, viewMatrix) * length(vViewPosition), 1.)).xyz;
        vec3 dir = normalize(mat3(inv) * reflectVec), c = vec3(0.);
        float far = ballHit(at, dir, c), dim = 1.;
        if (far < 1e8) { at += dir * far; dir = reflect(dir, normalize(at - c)); reflectVec = normalize(mat3(fwd) * dir); dim = .78; }
        vec4 w = wood(at, dir);
        vec4 envMapColor = textureCubeUV( envMap, reflectVec, roughness );
        envMapColor.rgb += mix(vec3(.05, .055, .07), vec3(.3, .33, .38), smoothstep(-.3, .75, dir.y));
        envMapColor.rgb = mix(envMapColor.rgb, w.rgb, w.a) * dim;` + chunk.slice(at + look.length));
    };
    return m;
  }

  function build(g) {
    const chrome = metal(0xeef1f5, .09), dark = metal(0x6a6e75, .3), wire = metal(0xe6ebf2, .25);
    // Base: a moulded walnut slab, felt feet
    const slab = (w, d, h, y, r) => {
      const s = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r;
      s.absarc(a, b, r, 0, Math.PI / 2); s.absarc(-a, b, r, Math.PI / 2, Math.PI); s.absarc(-a, -b, r, Math.PI, Math.PI * 1.5); s.absarc(a, -b, r, Math.PI * 1.5, Math.PI * 2);
      const m = part(g, new THREE.ExtrudeGeometry(s, { depth: h - .16, bevelEnabled: true, bevelSize: .1, bevelThickness: .08, bevelSegments: 5, curveSegments: 10 }), oak, 0, y - h + .08, 0);
      m.rotation.x = -Math.PI / 2; return m;
    };
    const oak = new THREE.MeshStandardMaterial({ map: walnut(), roughness: .26, metalness: 0, envMap: Deck.env, envMapIntensity: .55 });
    slab(9.1, 4.8, .46, BASE, .3); slab(9.5, 5.2, .3, BASE - .44, .34);
    for (const x of [-4, 4]) for (const z of [-1.9, 1.9]) part(g, rod(.32, .16), paint(0x14161a, .8), x, BASE - .8, z);

    // Two bent chrome rails, collared where they enter the wood
    const HX = 3.95, RC = .55;
    for (const z of [-ZR, ZR]) {
      const p = new THREE.CurvePath(), v = (x, y) => new THREE.Vector3(x, y, z);
      p.add(new THREE.LineCurve3(v(-HX, BASE - .1), v(-HX, TOP - RC)));
      p.add(new THREE.QuadraticBezierCurve3(v(-HX, TOP - RC), v(-HX, TOP), v(-HX + RC, TOP)));
      p.add(new THREE.LineCurve3(v(-HX + RC, TOP), v(HX - RC, TOP)));
      p.add(new THREE.QuadraticBezierCurve3(v(HX - RC, TOP), v(HX, TOP), v(HX, TOP - RC)));
      p.add(new THREE.LineCurve3(v(HX, TOP - RC), v(HX, BASE - .1)));
      part(g, new THREE.TubeGeometry(p, 260, .12, 20), chrome);
      for (const x of [-HX, HX]) { part(g, ring(.11, .3, .1, 40), chrome, x, BASE + .05, z); part(g, ring(.11, .2, .22, 40), chrome, x, BASE + .15, z); }
      for (let i = 0; i < N; i++) { const c = part(g, ring(.11, .165, .16, 28), dark, X(i), TOP, z); c.rotation.z = Math.PI / 2; }
    }

    // Pendulums: each group turns about the rails
    const steel = mirror(), ball = new THREE.SphereGeometry(BR, 64, 48), knot = Math.hypot(L - BR, ZR), slope = Math.atan2(ZR, L - BR - .1);
    for (let i = 0; i < N; i++) {
      const p = new THREE.Group(); p.position.set(X(i), TOP, 0); g.add(p); pivots.push(p);
      const b = part(p, ball, steel, 0, -L, 0);
      part(p, new THREE.CylinderGeometry(.07, .1, .16, 24), chrome, 0, -L + BR + .05, 0);
      for (const s of [-1, 1]) { const w = part(p, rod(.014, knot - .06, 6), wire, 0, -(L - BR - .1) / 2, s * ZR / 2); w.rotation.x = s * slope; w.receiveShadow = false; }
      if (!i) b.onBeforeRender = () => {
        U.fwd.value.copy(g.matrixWorld); U.inv.value.copy(g.matrixWorld).invert();
        U.balls.value.forEach((v, k) => v.set(X(k) + L * Math.sin(th[k]), TOP - L * Math.cos(th[k]), 0));
      };
    }

    // A glint where two balls meet
    const el = document.createElement('canvas'); el.width = el.height = 64;
    const c = el.getContext('2d'), gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#fff'); gr.addColorStop(.2, 'rgba(255,255,230,.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = gr; c.fillRect(0, 0, 64, 64); const tex = new THREE.CanvasTexture(el);
    for (let i = 0; i < N - 1; i++) {
      const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false }));
      f.position.set(X(i) + BR, TOP - L, BR * .75); f.scale.setScalar(.8); g.add(f); flashes.push(f);
    }
  }

  Deck.cradle = { th, om, tick, momentum, raise };                           // for checking the sums
  Deck.scene({
    id: 'cradle', w: 12.4, h: 8.7, tilt: [.17, -.36],
    goal: 'Pull back three balls, or press Drop 3.',
    more: ['Drag the fourth ball: four in, four out', 'Four balls, momentum of one full drop'],
    ask: { q: 'Three balls will swing in. What will swing out on the other side?', a: ['One ball, very fast', 'Three balls, same speed', 'All of the other balls'], right: 1, why: 'One ball at triple speed would match the momentum but need three times the energy. Only three out fits both.' },
    init(g) {
      const m = new THREE.Group(); m.position.y = .2; g.add(m); build(m); Deck.shade(g, 14, 8.6, 0, -4.08, 0, .7);
      for (const n of [1, 2, 3]) Deck.click('n-' + n, () => drop(n));
      Deck.click('n-stop', () => { lift = { n: 0, t: 0 }; pulled = release = null; say('Five steel balls, all at rest.'); });
    },
    grab(e) {
      let k = -1, near = BR * 1.35;
      for (let i = 0; i < N; i++) { const d = Deck.toRay(e, X(i) + L * Math.sin(th[i]), TOP + .2 - L * Math.cos(th[i]), 0); if (d < near) { near = d; k = i; } }
      if (k < 0) return false;
      lift = release = null; pulled = { k, a: th[k], n: 0, side: -1 };
      pulled.off = pulled.a - angle(e, k); return true;
    },
    drag(e) {
      pulled.a = clamp(angle(e, pulled.k) + pulled.off, -.68, .68);
      pulled.side = pulled.a < 0 ? -1 : 1; pulled.n = pulled.side < 0 ? pulled.k + 1 : N - pulled.k;
      say(Math.abs(pulled.a) < .03 ? 'Pull it to one side.' : `Holding ${pulled.n}. Let go.`);
    },
    drop() { if (pulled?.n && Math.abs(pulled.a) > .03) let_go(pulled.n, pulled.side, Math.abs(pulled.a)); pulled = null; },
    step(dt) {
      if (dt) {
        clock += dt;
        if (pulled) raise(pulled.n || 0, pulled.side, Math.abs(pulled.a));
        else if (lift) {
          lift.t += dt / .55; const u = clamp(lift.t);
          raise(lift.n, -1, LIFT * u * u * (3 - 2 * u));
          if (lift.t > 1.15) { const n = lift.n; if (n) let_go(n, -1); else th.fill(0); lift = null; }
        } else { for (let i = 0; i < 8; i++) tick(dt / 8); count(); }
        log.push([clock, pulled || lift ? 0 : momentum()]);
        for (const f of flashes) f.material.opacity *= Math.exp(-dt * 13);
      }
      pivots.forEach((p, i) => { p.rotation.z = th[i]; });
      draw();
    },
    heat: () => { let v = 0; for (const o of om) v = Math.max(v, Math.abs(o)); return v / VMAX * .85; }
  });
  function angle(e, k) { const p = e.at(0); return Math.atan2(p.x - X(k), Math.max(.4, TOP + .2 - p.y)); }
}
