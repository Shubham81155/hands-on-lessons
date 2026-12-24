/* Slide 8: Newton's cannon. Point gravity, no air, integrated in SI units with RK4 and drawn at true scale;
   only the clock is sped up, and the mountain and cannon are exaggerated around a muzzle 400 km up. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring } = Deck;
  const GM = 3.986e14, RE = 6.371e6, R0 = RE + 4e5, S = 4.1, U = S / RE, H0 = R0 * U;       // S: Earth's radius in scene units, U: units per metre
  const TIME = 2 * Math.PI * Math.sqrt(R0 ** 3 / GM) / 8, MAX = 8, PTS = 1000;               // a low orbit takes 8 s
  const balls = [], box = { x0: -1, x1: 1, y0: -1, y1: 1 };
  let v0 = 5000, slider, view, earth, clouds, cannon, gun, fire, aim = null, arrow, aimTag, latest = null, recoil = 0, far = false;
  const say = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };

  // --- Physics: state is x, y, vx, vy from the Earth's centre. ---
  const pull = (x, y) => { const r2 = x * x + y * y, k = -GM / (r2 * Math.sqrt(r2)); return [k * x, k * y]; };
  function rk4(b, h) {
    const { x, y, vx, vy } = b, [a1, b1] = pull(x, y);
    const x2 = vx + a1 * h / 2, y2 = vy + b1 * h / 2, [a2, b2] = pull(x + vx * h / 2, y + vy * h / 2);
    const x3 = vx + a2 * h / 2, y3 = vy + b2 * h / 2, [a3, b3] = pull(x + x2 * h / 2, y + y2 * h / 2);
    const x4 = vx + a3 * h, y4 = vy + b3 * h, [a4, b4] = pull(x + x3 * h, y + y3 * h);
    b.x += h / 6 * (vx + 2 * x2 + 2 * x3 + x4); b.y += h / 6 * (vy + 2 * y2 + 2 * y3 + y4);
    b.vx += h / 6 * (a1 + 2 * a2 + 2 * a3 + a4); b.vy += h / 6 * (b1 + 2 * b2 + 2 * b3 + b4);
  }
  const energy = b => (b.vx ** 2 + b.vy ** 2) / 2 - GM / Math.hypot(b.x, b.y);
  function fly(b, dt) {
    // Far out things crawl, so the clock runs faster there.
    const r = Math.hypot(b.x, b.y), k = clamp((r / R0) ** 1.1, 1, 9), n = 8, h = dt * TIME * k / n;
    for (let i = 0; i < n && b.on; i++) {
      const px = b.x, py = b.y, pr = Math.hypot(px, py); rk4(b, h); const q = Math.hypot(b.x, b.y);
      b.turn += Math.atan2(px * b.y - py * b.x, px * b.x + py * b.y); b.lo = Math.min(b.lo, q); b.hi = Math.max(b.hi, q);
      if (q <= RE) { const u = (pr - RE) / (pr - q || 1); b.x = lerp(px, b.x, u); b.y = lerp(py, b.y, u); land(b); }
    }
    if (!b.on) return;
    if (!b.orbit && Math.abs(b.turn) >= 2 * Math.PI) { b.orbit = true; b.closed = true; round(b); }
    if (energy(b) >= 0 && r > RE * 5 && !b.gone) { b.gone = true; if (b === latest) Deck.sound('whoosh', .5); if (b === latest) say('o-say', 'Gone. It will never come back.'); }
    if (r > RE * 16 && b.gone) { b.on = false; b.mesh.visible = false; }
  }
  // Once round: lowest and highest points in km above the ground.
  function round(b) {
    const lo = (b.lo - RE) / 1000, hi = (b.hi - RE) / 1000, had = Deck.stars('orbit'), n = x => (Math.round(x / 10) * 10).toLocaleString('en-US');
    if (b === latest) say('o-say', `In orbit, ${n(lo)} to ${n(hi)} km up. It is still falling, and always missing.`);
    Deck.reveal('orbit'); Deck.done('orbit'); Deck.score('orbit', hi - lo);
    if (had >= 1 && hi - lo < 150) Deck.award('orbit', 2);
    if (had >= 2 && Math.abs(hi - 20200) < 1000) Deck.award('orbit', 3);
  }
  function land(b) {
    b.on = false; Deck.sound('boom', .55); const a = Math.abs(Math.atan2(b.x, b.y)), km = (Math.abs(b.turn) > Math.PI ? 2 * Math.PI - a : a) * RE / 1000;
    if (b === latest) say('o-say', `Landed ${(Math.round(km / (km < 1000 ? 10 : 100)) * (km < 1000 ? 10 : 100)).toLocaleString('en-US')} km away.`);
    b.km = km; b.mesh.visible = false; const x = b.x * U, y = b.y * U, nx = x / S, ny = y / S;
    for (let i = 0; i < 26; i++) {
      const s = (Math.random() - .5) * 2, k = .5 + Math.random();
      fire.emit(i % 2 ? 2 : 4, x, y, .1, i % 2 ? .035 + Math.random() * .04 : .1 + Math.random() * .1, .6 + Math.random() * .9, nx * k + ny * s, ny * k - nx * s, (Math.random() - .3) * .8);
    }
    for (let i = 0; i < 5; i++) fire.emit(0, x, y, .12, .13 + Math.random() * .1, .4 + Math.random() * .3, nx * .2, ny * .2, 0);
    b.ring.visible = true; b.ring.position.set(x * 1.006, y * 1.006, 0); b.ring.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(nx, ny, 0)); b.ringT = 0;
  }

  // --- Trails: a ribbon of constant width on screen. ---
  const ribbon = { value: .02 };
  function trail() {
    const geo = new THREE.BufferGeometry(), idx = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PTS * 6), 3)); geo.setAttribute('side', new THREE.BufferAttribute(new Float32Array(PTS * 4), 2));
    for (let i = 0; i < PTS - 1; i++) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    geo.setIndex(idx); geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { w: ribbon, c: { value: new THREE.Color(Deck.LIME) }, a: { value: 1 } },
      vertexShader: 'attribute vec2 side; uniform float w; varying float e; void main(){ e = mod(float(gl_VertexID), 2.) * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position + vec3(side * w, 0.), 1.); }',
      fragmentShader: 'uniform vec3 c; uniform float a; varying float e; void main(){ gl_FragColor = vec4(c, a * smoothstep(1., .45, abs(e))); }'
    });
    const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; m.renderOrder = 2; return m;
  }
  function put(b, i, x, y) {
    const p = b.trail.geometry.attributes.position.array, s = b.trail.geometry.attributes.side.array;
    p[i * 6] = p[i * 6 + 3] = x; p[i * 6 + 1] = p[i * 6 + 4] = y;
    const j = Math.max(0, i - 1), dx = i ? x - p[j * 6] : 1, dy = i ? y - p[j * 6 + 1] : 0, l = Math.hypot(dx, dy) || 1;
    s[i * 4] = -dy / l; s[i * 4 + 1] = dx / l; s[i * 4 + 2] = dy / l; s[i * 4 + 3] = -dx / l;
    b.trail.geometry.attributes.position.needsUpdate = b.trail.geometry.attributes.side.needsUpdate = true;
  }
  function record(b) {
    if (b.shut) return;
    const x = b.x * U, y = b.y * U, p = b.trail.geometry.attributes.position.array, i = b.n - 1;
    put(b, b.n, x, y); b.trail.geometry.setDrawRange(0, b.n * 6);
    if (Math.hypot(x - p[i * 6], y - p[i * 6 + 1]) > .013 * Math.hypot(x, y) && b.n < PTS - 2) b.n++;
    if (b.closed || !b.on) b.shut = true;
  }

  function newBall() {
    let b = balls.length < MAX ? null : balls.shift();
    if (!b) {
      b = { trail: trail(), mesh: new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshStandardMaterial({ roughness: .35, metalness: .3, envMap: Deck.env, emissiveIntensity: .55 })) };
      b.ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 40), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide }));
      view.add(b.trail, b.mesh, b.ring);
    }
    Object.assign(b, { x: 0, y: R0, vx: v0, vy: 0, on: true, turn: 0, orbit: false, closed: false, shut: false, gone: false, lo: R0, hi: R0, n: 1, v0, ringT: 1 });
    b.mesh.visible = true; b.trail.visible = true; b.ring.visible = false; put(b, 0, 0, H0); b.trail.geometry.setDrawRange(0, 0);
    balls.push(b); latest = b;
    balls.forEach(q => { const c = q === b ? Deck.LIME : '#ffffff'; q.trail.material.uniforms.c.value.set(c); q.trail.material.uniforms.a.value = q === b ? 1 : .5; q.mesh.material.color.set(c); q.mesh.material.emissive.set(c); q.ring.material.color.set(c); });
  }
  function shoot() {
    newBall(); recoil = 1; Deck.sound('boom', .4 + v0 / 20000); say('o-say', `Fired at ${(v0 / 1000).toFixed(1)} km/s. Gravity bends its path.`);
    Object.assign(box, { x0: -S, x1: S, y0: -S, y1: S });
    for (let i = 0; i < 7; i++) fire.emit(0, .08 + i * .045, H0 - .08, .03, .1 + Math.random() * .06, .2 + Math.random() * .15, 1.2, 0, 0);
    for (let i = 0; i < 16; i++) fire.emit(4, .05 + Math.random() * .2, H0, .05, .07 + Math.random() * .08, .8 + Math.random() * .8, .3 + Math.random() * 1.1, .1 + Math.random() * .25, (Math.random() - .4) * .4);
    for (let i = 0; i < 8; i++) fire.emit(2, .06, H0, .05, .03, .5, 2 + Math.random() * 2, (Math.random() - .5), Math.random());
  }
  function clear() {
    balls.forEach(b => { b.on = false; b.mesh.visible = b.trail.visible = b.ring.visible = false; }); latest = null;
    say('o-say', 'Loaded. There is no air in this experiment.'); say('o-now', '–'); say('o-alt', '–');
  }

  // --- Earth. Land, sea, height and cloud are pictures; the light on them is live. ---
  function planet() {
    const map = Deck.planet('map-earth', 2048, 1024), aux = Deck.planet('map-sky', 2048, 1024);     // aux: r cloud, g height, b night lights
    const sun = { value: new THREE.Vector3(-.62, .5, .6).normalize() };
    earth = new THREE.Mesh(new THREE.SphereGeometry(S, 128, 96), new THREE.ShaderMaterial({
      uniforms: { map: { value: map }, aux: { value: aux }, sun, drift: { value: 0 } },
      vertexShader: 'varying vec2 u; varying vec3 n, v, ea; void main(){ u = uv; vec4 p = modelViewMatrix * vec4(position, 1.); v = -p.xyz; n = normalMatrix * normal; ea = normalMatrix * vec3(normal.z, 0., -normal.x); gl_Position = projectionMatrix * p; }',
      fragmentShader: `
        uniform sampler2D map, aux; uniform vec3 sun; uniform float drift; varying vec2 u; varying vec3 n, v, ea;
        void main(){
          vec3 N = normalize(n), V = normalize(v), E = ea / max(length(ea), .02), T = cross(N, E);
          vec4 m = texture2D(map, u); vec3 a = texture2D(aux, u).rgb;
          float hx = texture2D(aux, u + vec2(.0012, 0.)).g - a.g, hy = texture2D(aux, u + vec2(0., .0022)).g - a.g;
          vec3 B = normalize(N - (E * hx + T * hy) * 2.6 * (1. - m.a));
          vec2 cu = u + vec2(drift, 0.); float c = texture2D(aux, cu).r, sh = texture2D(aux, cu + vec2(.004, .004)).r;
          float day = dot(N, sun), lit = max(0., dot(B, sun)), k = smoothstep(-.12, .22, day), rim = 1. - max(0., dot(N, V));
          vec3 H = normalize(sun + V);
          vec3 col = m.rgb * (.05 + 1.35 * lit * (1. - .55 * sh));
          col += m.a * vec3(1., .93, .78) * (pow(max(0., dot(N, H)), 260.) * .5 + pow(max(0., dot(N, H)), 30.) * .16) * (1. - c) * k;
          vec3 cl = mix(vec3(.75, .42, .3), vec3(1.), smoothstep(0., .3, day)) * (.03 + 1.05 * max(0., day * .92 + .08)) ;
          col = mix(col, cl, c * .92);
          col += vec3(1., .68, .32) * a.b * smoothstep(.05, -.15, day) * (1. - c) * 1.1;
          col = mix(col, vec3(.32, .6, 1.) * (.12 + 1. * k), pow(rim, 3.2) * .8 * (.15 + .85 * k)); col += vec3(.1, .22, .45) * pow(rim, 1.6) * k * .3;
          gl_FragColor = vec4(col, 1.);
        }`
    }));
    earth.rotation.y = 2.2; view.add(earth);
    const air = new THREE.Mesh(new THREE.SphereGeometry(S * 1.16, 96, 64), new THREE.ShaderMaterial({
      uniforms: { sun, R: { value: 1 } }, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 p, c; varying float s; void main(){ vec4 q = modelViewMatrix * vec4(position, 1.); p = q.xyz; c = modelViewMatrix[3].xyz; s = length(modelViewMatrix[0].xyz); gl_Position = projectionMatrix * q; }',
      fragmentShader: `uniform vec3 sun; varying vec3 p, c; varying float s;
        void main(){ vec3 d = normalize(p), q = d * dot(c, d) - c; float h = (length(q) / s / ${S.toFixed(2)} - 1.) / .16;
          float g = exp(-h * 6.5) * smoothstep(1., .5, h), k = smoothstep(-.45, .55, dot(normalize(q), sun));
          gl_FragColor = vec4(mix(vec3(.2, .45, 1.), vec3(.5, .78, 1.), g) * g * (.1 + .95 * k), 1.); }`
    }));
    view.add(air);
  }

  // --- The impossible mountain: a crag with a gun ledge on its cliff edge. ---
  const GROUND = .1;
  function mountain() {
    const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
    const no = (x, y) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
    const ridge = (x, y) => { let a = .5, s = 0; for (let i = 0; i < 5; i++) { s += a * (1 - Math.abs(no(x, y) * 2 - 1)); a *= .5; x = x * 2.1 + 3; y = y * 2.1 + 7; } return s; };
    const sm = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
    const height = (x, z) => {
      const d = Math.hypot((x + .42) * .95, (z + .42) * 1.05), r = ridge(x * 3.2 + 5, z * 3.2 + 9);
      let h = .98 * Math.max(0, 1 - d / .88) ** 1.35 * (.55 + .65 * r) + .1 * r * sm(.95, .5, Math.hypot(x + .3, z + .15));
      const ledge = sm(-.86, -.74, x) * sm(.05, .01, x) * sm(-.27, -.19, z) * sm(.3, .2, z); h = lerp(h, GROUND, ledge);
      h *= lerp(1, sm(.12, .02, x), sm(-.42, -.2, z));                        // the cliff the ball leaves from
      return h - .03 * sm(.7, 1.05, Math.hypot(x + .3, z + .2));
    };
    const n = 110, geo = new THREE.PlaneGeometry(2.4, 2.4, n, n), p = geo.attributes.position, col = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) - .3, z = -p.getY(i) - .2, h = height(x, z), y = Math.sqrt(S * S - x * x - z * z), k = (S + h) / S;
      p.setXYZ(i, x * k, y * k, z * k);
      const e = .015, sl = Math.hypot(height(x + e, z) - h, height(x, z + e) - h) / e, snow = sm(.12, .3, h + ridge(x * 9, z * 9) * .12) * sm(1.9, .8, sl), r = .75 + .4 * no(x * 40, z * 40);
      const g = [.4 * r, .35 * r, .31 * r].map((c, q) => lerp(c, [.95, .97, 1][q], h < .02 ? 1 : snow)); col.push(...g);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
    part(view, geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .9, metalness: 0, flatShading: true }));
  }

  // --- Bronze field gun, 1 unit = barrel radius × 8, muzzle at the origin. ---
  function artillery() {
    cannon = new THREE.Group(); cannon.position.set(0, H0, 0); cannon.scale.setScalar(.27); view.add(cannon);
    const bronze = metal(0xd9953f, .24), iron = metal(0x4a4c50, .45), wood = paint(0x7a4322, .55), lie = m => { m.rotation.z = -Math.PI / 2; return m; };
    gun = new THREE.Group(); cannon.add(gun);
    const pf = [[0, -3.02], [.09, -3.0], [.13, -2.93], [.09, -2.86], [.07, -2.8], [.2, -2.76], [.36, -2.7], [.4, -2.62], [.4, -2.54], [.35, -2.5], [.345, -2.0], [.39, -1.98], [.39, -1.9], [.32, -1.87], [.3, -1.3], [.335, -1.28], [.335, -1.2], [.285, -1.17], [.22, -.32], [.26, -.3], [.26, -.25], [.23, -.22], [.31, -.06], [.31, 0], [.15, 0], [.15, -.5]];
    lie(part(gun, new THREE.LatheGeometry(pf.map(q => new THREE.Vector2(...q)), 48), bronze));
    lie(part(gun, rod(.15, .02, 24), paint(0x050505, 1), -.4)); const tr = part(gun, rod(.09, 1.0, 20), bronze, -1.55, -.03, 0); tr.rotation.x = Math.PI / 2;
    for (const z of [-.13, .13]) { const d = part(gun, new THREE.TorusGeometry(.1, .025, 10, 24, Math.PI), bronze, -1.6, .29, z); d.rotation.y = 0; }
    const cheek = new THREE.Shape([[-3.6, -1.3], [-3.15, -1.3], [-2.2, -.62], [-1.0, -.42], [-.95, -.05], [-1.35, .06], [-1.8, .02], [-2.35, -.28], [-3.65, -1.08]].map(q => new THREE.Vector2(...q)));
    for (const z of [-.46, .36]) part(cannon, new THREE.ExtrudeGeometry(cheek, { depth: .1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), wood, 0, 0, z);
    for (const x of [-3.2, -2.1]) { const b = part(cannon, rod(.06, .8, 12), iron, x, x < -3 ? -1.15 : -.5, 0); b.rotation.x = Math.PI / 2; }
    const ax = part(cannon, rod(.07, 1.7, 16), iron, -1.45, -.52, 0); ax.rotation.x = Math.PI / 2;
    cannon.wheels = [-1, 1].map(s => {
      const w = new THREE.Group(); w.position.set(-1.45, -.52, s * .72); cannon.add(w); const face = m => { m.rotation.x = Math.PI / 2; return m; };
      face(part(w, ring(.66, .8, .12, 56), wood)); face(part(w, ring(.79, .84, .14, 56), iron)); face(part(w, rod(.15, .26, 24), wood)); face(part(w, rod(.09, .3, 20), bronze));
      for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, k = part(w, rod(.035, .56, 8), wood, Math.cos(a) * .4, Math.sin(a) * .4, 0); k.rotation.z = a - Math.PI / 2; }
      return w;
    });
  }

  function stars(g) {
    const n = 300, p = new Float32Array(n * 3), c = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { p.set([(Math.random() - .5) * 46, (Math.random() - .5) * 26, -9 - Math.random() * 4], i * 3); const b = .25 + .75 * Math.random() ** 4; c.set([b, b, b * 1.05], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: .7, blending: THREE.AdditiveBlending, depthWrite: false })); m.frustumCulled = false; m.renderOrder = -1; g.add(m);
  }

  // Keep Earth and the newest path in frame, easing as it grows.
  function follow(dt) {
    let x0 = -S, x1 = S, y0 = -S, y1 = S + .55;
    const b = latest;
    if (b && !b.gone && (b.on || b.orbit)) { const x = b.x * U, y = b.y * U; box.x0 = Math.min(box.x0, x); box.x1 = Math.max(box.x1, x); box.y0 = Math.min(box.y0, y); box.y1 = Math.max(box.y1, y); }
    if (b && !b.gone && b.on) { const m = 1.05; x0 = Math.min(x0, box.x0 * m); x1 = Math.max(x1, box.x1 * m); y0 = Math.min(y0, box.y0 * m); y1 = Math.max(y1, box.y1 * m); }
    const s = Math.max(.12, Math.min(10.6 / (x1 - x0), 9.7 / (y1 - y0))), k = 1 - Math.exp(-dt * 3.2);
    view.scale.setScalar(lerp(view.scale.x, s, k));
    view.position.x = lerp(view.position.x, -(x0 + x1) / 2 * s, k); view.position.y = lerp(view.position.y, -(y0 + y1) / 2 * s, k);
  }

  const near = e => { const s = view.scale.x, p = view.position; return Deck.toRay(e, p.x - .35 * s, p.y + (H0 - .05) * s, 0) < Math.max(.55, .75 * s); };
  Deck.orbit = { rk4, energy, fly, balls, GM, RE, R0, shoot, set: v => { v0 = v; } };
  Deck.scene({
    id: 'orbit', w: 11, h: 10.1, tilt: [.06, -.1],
    goal: 'Go round once: try 7 to 11 km/s.',
    more: ['Height changes under 150 km all round', 'Swing out to 20,200 km, within 1,000 km'],
    ask: { q: 'The ball will circle the Earth. What will gravity do to it up there?', a: ['Nothing, it is too far up', 'Keep pulling it down', 'Push it along'], right: 1, why: 'At 400 km gravity is still almost 90% as strong. It bends the path all the way round.' },
    best: { show: v => Math.round(v).toLocaleString('en-US') + ' km change', low: true },
    init(g) {
      stars(g); view = new THREE.Group(); g.add(view);
      planet(); mountain(); artillery(); fire = new Deck.Fire(view, 220);
      view.scale.setScalar(9.7 / (2 * S + .55)); view.position.y = -.275 * view.scale.x;
      arrow = new THREE.Group(); const lime = new THREE.MeshBasicMaterial({ color: Deck.LIME }); arrow.visible = false; view.add(arrow); arrow.position.set(.08, H0, 0);
      arrow.shaft = new THREE.Mesh(rod(.022, 1, 12), lime); arrow.shaft.rotation.z = Math.PI / 2; arrow.head = new THREE.Mesh(new THREE.ConeGeometry(.075, .18, 20), lime); arrow.head.rotation.z = -Math.PI / 2; arrow.add(arrow.shaft, arrow.head);
      aimTag = document.createElement('span'); aimTag.className = 'tag'; aimTag.style.color = Deck.LIME; aimTag.style.opacity = 0; $('orbit').querySelector('.slot').append(aimTag); this.tags = [{ el: aimTag, at: new THREE.Vector3() }];
      slider = Deck.range('o-v', v => { v0 = v * 1000; return v.toFixed(1) + ' km/s'; });
      Deck.click('o-fire', shoot); Deck.click('o-clear', clear);
    },
    grab(e) { if (!near(e)) return false; aim = { len: 0 }; return true; },
    drag(e) { aim.len = Math.hypot(e.ux, e.uy); if (aim.len > .15) slider.set(clamp(1 + aim.len * 2.6, 1, 12)); },
    drop() { if (aim && aim.len > .15) shoot(); aim = null; },
    tap(e) { if (near(e)) { if (aim) aim.len = 0; shoot(); } },
    step(dt, t) {
      earth.rotation.y += dt * .012; earth.material.uniforms.drift.value -= dt * .0012;
      const s = view.scale.x; ribbon.value = .021 / s;
      for (const b of balls) {
        if (b.on && dt) fly(b, dt);
        record(b); b.mesh.position.set(b.x * U, b.y * U, 0); b.mesh.scale.setScalar((b === latest ? .085 : .06) / s ** .85);
        if (b.ring.visible) { b.ringT += dt / 1.1; const k = Math.min(1, b.ringT); b.ring.scale.setScalar(.05 + .32 * Math.sqrt(k)); b.ring.material.opacity = 1 - k; if (k >= 1) b.ring.visible = false; }
      }
      follow(dt);
      recoil *= Math.exp(-dt * 3.5); cannon.position.x = -.11 * recoil; cannon.wheels.forEach(w => { w.rotation.z = .5 * recoil; });
      const pulling = aim && aim.len > .15, l = v0 / 12000 * 2.6 / s; arrow.visible = !!pulling;
      if (pulling) { arrow.shaft.scale.y = l; arrow.shaft.position.x = l / 2; arrow.head.position.x = l + .08; arrow.scale.set(1, 1, 1); this.tags[0].at.set(view.position.x + (.08 + l / 2) * s, view.position.y + H0 * s + .2, 0); say2((v0 / 1000).toFixed(1) + ' km/s'); }
      aimTag.style.opacity = pulling ? 1 : 0;
      if (latest) {
        if (latest.on || latest.gone) { say('o-now', (Math.hypot(latest.vx, latest.vy) / 1000).toFixed(1) + ' km/s'); say('o-alt', (Math.round((Math.hypot(latest.x, latest.y) - RE) / 1e4) * 10).toLocaleString('en-US') + ' km'); }
        else { say('o-now', '0.0 km/s'); say('o-alt', '0 km'); }
      }
      fire.step(dt, t);
    },
    heat: () => { let v = 0; for (const b of balls) if (b.on) v = Math.max(v, Math.hypot(b.vx, b.vy)); return v / 11000; }
  });
  function say2(s) { if (aimTag.textContent !== s) aimTag.textContent = s; }
}
