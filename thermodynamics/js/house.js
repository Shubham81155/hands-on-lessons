/* Slide 4: insulate a house for one winter night. SI units: heat lost through a part is U x A x (inside - outside),
   the draughts count as 0.33 W/K for each m3 of air changed an hour, and the house is one lump of heat capacity C.
   Also defines Deck.kit, small building helpers that fridge.js uses too. */
Deck.kit = (() => {
  // Canvas texture that repeats once per `size` scene units on geometry made with wbox.
  function tex(w, h, draw, rx = 1, ry = rx) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
  }
  // Box whose texture is measured in scene units, not stretched to each face.
  function wbox(w, h, d) {
    const g = new THREE.BoxGeometry(w, h, d), u = g.attributes.uv, s = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let i = 0; i < 24; i++) u.setXY(i, u.getX(i) * s[i >> 2][0], u.getY(i) * s[i >> 2][1]);
    return g;
  }
  // Box with rounded edges.
  function rbox(w, h, d, r = .06) {
    r = Math.min(r, w / 2.01, h / 2.01, d / 2.01);
    const a = w / 2 - r, b = h / 2 - r, q = Math.min(r, a, b), s = new THREE.Shape();
    s.moveTo(-a + q, -b); s.lineTo(a - q, -b); s.quadraticCurveTo(a, -b, a, -b + q); s.lineTo(a, b - q); s.quadraticCurveTo(a, b, a - q, b);
    s.lineTo(-a + q, b); s.quadraticCurveTo(-a, b, -a, b - q); s.lineTo(-a, -b + q); s.quadraticCurveTo(-a, -b, -a + q, -b);
    return new THREE.ExtrudeGeometry(s, { depth: d - 2 * r, bevelEnabled: true, bevelSize: r, bevelThickness: r, bevelSegments: 3, curveSegments: 4 }).translate(0, 0, -d / 2 + r);
  }
  const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  const ball = (r, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(r, 22, 16).scale(sx, sy, sz);
  // Collects parts and joins those that share a material into one mesh, so a detailed model stays cheap to draw.
  class Batch {
    constructor() { this.m = new Map(); }
    add(mat, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
      if (!this.m.has(mat)) this.m.set(mat, []); this.m.get(mat).push(g); return this;
    }
    build(parent, shadow = true) {
      const out = new THREE.Group(); parent.add(out);
      for (const [mat, list] of this.m) {
        const n = list.reduce((a, g) => a + g.attributes.position.count, 0), geo = new THREE.BufferGeometry();
        for (const [k, s] of [['position', 3], ['normal', 3], ['uv', 2]]) { const a = new Float32Array(n * s); let o = 0; for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes.position.count * s; } geo.setAttribute(k, new THREE.BufferAttribute(a, s)); }
        const m = new THREE.Mesh(geo, mat); m.castShadow = shadow && !mat.transparent; m.receiveShadow = shadow; if (mat.transparent) m.renderOrder = 3; out.add(m);
      }
      this.m.clear(); return out;
    }
  }
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .7, envMap: Deck.env, envMapIntensity: .45, ...o });
  return { tex, wbox, rbox, lathe, ball, Batch, mat };
})();
{
  const { $, lerp, clamp, metal, paint, rod, ring } = Deck, { tex, wbox, rbox, lathe, ball, Batch, mat } = Deck.kit;
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a);

  /* model */
  // area m2, U-value before and after (W/m2K), draught W/K before and after (240 m3 of air, 0.8 then 0.35 changes an hour)
  const PARTS = {
    loft: { name: 'Roof', A: 50, U: [2.3, .16], air: [0, 0], cost: 300 },
    wall: { name: 'Walls', A: 100, U: [1.5, .5], air: [0, 0], cost: 600 },
    glass: { name: 'Windows', A: 14, U: [4.8, 1.6], air: [0, 0], cost: 900 },
    door: { name: 'Door', A: 4, U: [3, 1.8], air: [63, 28], cost: 100 },
  };
  const BUDGET = 1000, C = 14e6, STOVE = 9000, FUEL = 75 * 3.6e6, SET = 20, HOURS = 12;
  const ua = (k, own) => PARTS[k].A * PARTS[k].U[own ? 1 : 0] + PARTS[k].air[own ? 1 : 0];
  const total = own => ua('loft', own.loft) + ua('wall', own.wall) + ua('glass', own.glass) + ua('door', own.door);
  const outside = h => -10 * Math.sin(Math.PI / 2 * Math.min(1, h / 10));             // 0 at 8 pm, -10 by 6 am
  const evening = () => ({ h: 0, T: SET, fuel: FUEL, q: 0, low: SET, dry: null });
  function advance(s, UA, sec) {                                                        // a thermostat feeds the stove just what it needs
    const To = outside(s.h), lost = UA * (s.T - To); s.q = clamp(lost + (SET - s.T) * C / 1200, 0, STOVE);
    if (s.fuel <= 0) { s.q = 0; s.dry ??= s.h; }
    s.fuel = Math.max(0, s.fuel - s.q * sec); s.T += (s.q - lost) * sec / C; s.h += sec / 3600; s.low = Math.min(s.low, s.T);
  }
  const starsFor = (low, left) => low < 16 ? 0 : low < 19 ? 1 : left > 0 ? 3 : 2;
  /* end */

  const KEYS = Object.keys(PARTS), NIGHT = 15;                                          // seconds of screen time for the night
  const own = { loft: false, wall: false, glass: false, door: false };
  let s = evening(), state = 'eve', cam = false, seen = 0, trace = [], said = '', items = {}, fit = {}, held = null, fire, snow, stoveGlow, hands = [], pellets, roofSnow, gaps, warm = [], flame = 0, tapped = '';
  const camU = { value: 0 }, realU = { value: 0 }, hv = {};
  let real = false;
  const spent = () => KEYS.reduce((a, k) => a + (own[k] ? PARTS[k].cost : 0), 0);
  const say = x => { if (x !== said) $('h-say').textContent = said = x; };
  const deg = (v, d = 0) => (v.toFixed(d) + ' °C').replace('-', '−'), watts = w => (Math.round(w / 10) * 10).toLocaleString('en-US') + ' W';
  const clock = h => { const m = Math.floor((20 + h) * 60 / 10 + .01) * 10; return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); };

  // --- Thermal camera: every material can fade to a false colour set by the heat leaving it ---
  function ir(m, key) {
    const h = hv[key] ??= { value: .1 };
    m.onBeforeCompile = sh => {
      sh.uniforms.cam = camU; sh.uniforms.hv = h; sh.uniforms.real = realU;
      sh.fragmentShader = 'uniform float cam, hv, real;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
        vec3 q = mix(vec3(.05,.04,.26), vec3(.42,.05,.52), smoothstep(0., .32, hv)); q = mix(q, vec3(.93,.25,.2), smoothstep(.3, .56, hv));
        q = mix(q, vec3(1.,.75,.12), smoothstep(.54, .8, hv)); q = mix(q, vec3(1.,.98,.8), smoothstep(.78, 1., hv));
        float lum = dot(gl_FragColor.rgb, vec3(.4)); q *= .72 + .5 * min(1., mix(lum, sqrt(lum), real));
        gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(q, q * q * 1.1, real), cam);`);
    };
    return m;
  }

  // --- Textures ---
  const speck = (c, w, h, n, a) => { for (let i = 0; i < n; i++) { c.fillStyle = `rgba(${N() < .5 ? '0,0,0' : '255,255,255'},${N() * a})`; c.fillRect(N() * w, N() * h, 1 + N() * 3, 1 + N() * 3); } };
  const brickTex = () => tex(512, 512, (c, w, h) => {
    c.fillStyle = '#8d8279'; c.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let i = -1; i < 4; i++) {
      const x = i * 128 + (r % 2 ? 64 : 0), y = r * 64, k = N(), col = `rgb(${128 + k * 44},${58 + k * 22},${44 + k * 14})`;
      for (const xx of [x, x + 512]) { c.fillStyle = col; c.fillRect(xx + 4, y + 4, 120, 56); c.fillStyle = 'rgba(255,220,190,.16)'; c.fillRect(xx + 4, y + 4, 120, 5); c.fillStyle = 'rgba(30,8,4,.3)'; c.fillRect(xx + 4, y + 54, 120, 6); }
    }
    speck(c, w, h, 2600, .12);
  }, 1 / 1.28);
  const boards = (a, b) => tex(256, 256, (c, w, h) => {
    for (let i = 0; i < 4; i++) { c.fillStyle = i % 2 ? a : b; c.fillRect(0, i * 64, w, 64); for (let k = 0; k < 9; k++) { c.strokeStyle = `rgba(50,22,6,${.08 + N() * .12})`; c.beginPath(); const y = i * 64 + N() * 60; c.moveTo(0, y); c.bezierCurveTo(80, y + 5, 170, y - 5, 256, y); c.stroke(); } c.fillStyle = 'rgba(30,12,4,.6)'; c.fillRect(0, i * 64, w, 2); c.fillRect((i * 97) % 256, i * 64, 2, 64); }
  }, .8);
  const paper = (bg, fg) => tex(128, 128, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = fg; c.fillRect(0, 0, 14, h); c.fillRect(64, 0, 4, h);
    for (const y of [30, 94]) { c.beginPath(); c.ellipse(40, y, 5, 11, .5, 0, 7); c.ellipse(96, y + 20, 5, 11, -.5, 0, 7); c.fill(); }
  }, 1.4);
  const litTex = () => tex(256, 320, (c, w, h) => {                                     // a curtained window seen from the snow
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#ffdf96'); g.addColorStop(1, '#f0a044'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#7d4a26'; c.fillRect(100, 205, 8, 115); c.fillStyle = '#fff3cf'; c.beginPath(); c.moveTo(78, 205); c.lineTo(130, 205); c.lineTo(118, 160); c.lineTo(90, 160); c.fill();
    for (const k of [0, 1]) for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#b2432e' : '#8f3222'; const x = k ? w - (i + 1) * 13 : i * 13; c.fillRect(x, 0, 13, h); }
    c.fillStyle = '#9c3826'; c.fillRect(0, 0, w, 26);
  });
  const nightTex = () => tex(256, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#0b1b3a'); g.addColorStop(1, '#2d4a78'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    c.fillStyle = '#dfe8f5'; for (let i = 0; i < 90; i++) { c.globalAlpha = .3 + N() * .7; c.beginPath(); c.arc(N() * w, N() * h, 1 + N() * 2.4, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.beginPath(); c.moveTo(0, 256); c.lineTo(0, 222); c.quadraticCurveTo(120, 190, 256, 226); c.lineTo(256, 256); c.fill();
  });
  const wool = () => tex(256, 256, (c, w, h) => { c.fillStyle = '#efc049'; c.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { c.strokeStyle = N() < .5 ? 'rgba(255,240,170,.5)' : 'rgba(150,95,20,.3)'; c.beginPath(); const x = N() * w, y = N() * h; c.moveTo(x, y); c.quadraticCurveTo(x + N() * 16, y + N() * 16 - 8, x + N() * 26 - 13, y + N() * 26 - 13); c.stroke(); } }, .8);
  const blobs = () => tex(256, 256, (c, w, h) => { c.fillStyle = '#404040'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { const x = N() * w, y = N() * h, r = 10 + N() * 30, g = c.createRadialGradient(x, y, 0, x, y, r), v = N() < .55 ? 255 : 0; g.addColorStop(0, `rgba(${v},${v},${v},.4)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); } }, .35);

  // --- The house. Ridge along x, front at +z. Its front right is cut away. ---
  const X = 4.5, Z = 2.6, T = .36, EAVE = 5.3, TOP = 8.1, CUT = -.55, A = Math.atan2(TOP - EAVE, Z), SLOPE = Math.hypot(TOP - EAVE, Z);
  const DOOR = V3(-3.55, .2, Z), WINS = [[-1.7, 1.5, Z, 0, 1.3, 1.35], [-3.45, 4.05, Z, 0, 1.15, 1.35], [-1.7, 4.05, Z, 0, 1.15, 1.35], [X, 1.55, -.3, Math.PI / 2, 1.5, 1.35], [X, 4.05, -.3, Math.PI / 2, 1.3, 1.35]];

  function build(g) {
    const B = new Batch(), wood = boards('#a5673a', '#94592f'), brick = brickTex();
    const mBrick = ir(mat(0xc9c2d2, { map: brick, roughness: .9 }), 'wall'), mChim = ir(mat(0xc9c2d2, { map: brick, roughness: .9 }), 'chim');
    const mSnow = ir(mat(0x97a9cf, { roughness: .95, envMapIntensity: .2 }), 'out'), mEarth = ir(mat(0x8fa6d0), 'out'), mStone = ir(mat(0x8b8f98), 'out');
    const inn = (c, o) => ir(mat(c, { emissive: c, emissiveIntensity: .26, ...o }), 'in');
    const lit = (map, k = .36, c = 0xffffff) => ir(mat(c, { map, emissive: 0xffd9a8, emissiveMap: map, emissiveIntensity: k }), 'in');
    const mFloor = lit(wood, .22), mLounge = lit(paper('#5f8478', '#7b9d8c'), .3), mBed = lit(paper('#8a6a86', '#a585a0'), .3), mPlaster = inn(0xe6d8c2), mWood = inn(0x7a4526, { roughness: .5 }), mDark = inn(0x33251d);
    const mFrame = ir(mat(0xe9ecf0, { roughness: .4 }), 'frame'), mGlow = ir(new THREE.MeshStandardMaterial({ color: 0x35220f, emissive: 0xffffff, emissiveMap: litTex(), emissiveIntensity: .95, roughness: .15, envMap: Deck.env, envMapIntensity: .3 }), 'glass');
    const mNight = ir(new THREE.MeshStandardMaterial({ color: 0x111827, emissive: 0xffffff, emissiveMap: nightTex(), emissiveIntensity: .9, roughness: .15, envMap: Deck.env, envMapIntensity: .3 }), 'glass');
    warm.push([mFloor, .22], [mLounge, .3], [mBed, .3], [mPlaster, .26]);

    // Snowy garden
    const mPost = ir(mat(0xb9c3d8), 'out');
    const garden = lathe([[0, -.75], [3.2, -.95], [6.1, -.62], [6.9, -.16], [6.95, -.06]], 64).scale(1, 1, .82), crust = lathe([[6.95, -.1], [6.98, .02], [6.8, .1], [6, .06], [5.2, .1], [0, .05]], 64).scale(1, 1, .82);
    B.add(mEarth, garden, 0, 0, .5).add(mSnow, crust, 0, 0, .5);
    for (let i = 0; i < 6; i++) B.add(mStone, new THREE.CylinderGeometry(.42, .44, .1, 9), -3.55 + Math.sin(i * 1.7) * .16, .1, 3.35 + i * .52, 0, i, 0);
    for (const [x, z, h] of [[-5.75, -1.9, 1], [5.95, -1.7, .85], [-5.95, 1.7, .55]]) {     // pines carrying snow
      B.add(ir(mat(0x4a3020, { name: 'pine' }), 'out'), rod(.13 * h, .9 * h, 10), x, .45 * h, z);
      const pine = ir(mat(0x1f4a38, { name: 'pine', roughness: .9 }), 'out');
      for (let i = 0; i < 4; i++) { B.add(pine, new THREE.ConeGeometry((1.05 - i * .21) * h, 1.25 * h, 11), x, (1.25 + i * .72) * h, z, 0, i, .02); B.add(mSnow, new THREE.ConeGeometry((.78 - i * .17) * h, .82 * h, 11), x, (1.5 + i * .72) * h, z, 0, i + .3, .03); }
    }
    for (let i = 0; i < 5; i++) { const x = -6.3 + i * .42, z = 2.9 + i * .44; B.add(mPost, rbox(.12, .85, .12, .03), x, .45, z); B.add(mSnow, ball(.09, 1, .6, 1), x, .9, z); if (i < 4) for (const y of [.35, .65]) B.add(mPost, rbox(.64, .08, .05, .02), x + .21, y, z + .22, 0, -.81, 0); }

    // Walls: brick outside, a cavity, plaster inside
    B.add(mStone, wbox(2 * X + .1, .22, 2 * Z + .1), 0, .1, 0);
    const gable = new THREE.Shape([[-Z, .2], [Z, .2], [Z, EAVE], [0, TOP - .1], [-Z, EAVE]].map(p => new THREE.Vector2(...p))), side = new THREE.ExtrudeGeometry(gable, { depth: .15, bevelEnabled: false });
    for (const x of [X - .15, -X]) B.add(mBrick, side, x, 0, 0, 0, Math.PI / 2, 0);
    for (const x of [X - T, -X + T - .12]) B.add(mPlaster, new THREE.ExtrudeGeometry(gable, { depth: .12, bevelEnabled: false }), x, 0, 0, 0, Math.PI / 2, 0);
    B.add(mBrick, wbox(2 * X, EAVE - .2, .15), 0, (EAVE + .2) / 2, -Z + .075);
    B.add(mBrick, wbox(CUT + X, EAVE - .2, .15), (CUT - X) / 2, (EAVE + .2) / 2, Z - .075);
    B.add(mPlaster, wbox(CUT + X - .1, EAVE - .2, .12), (CUT - X) / 2, (EAVE + .2) / 2, Z - T + .06);
    // Rooms
    B.add(mFloor, wbox(2 * X - .5, .1, 2 * Z - .3), 0, .25, 0).add(mFloor, wbox(2 * X - .5, .08, 2 * Z - .3), 0, 2.84, 0);
    B.add(mPlaster, wbox(2 * X - .5, .08, 2 * Z - .3), 0, 2.58, 0).add(mPlaster, wbox(2 * X - .5, .08, 2 * Z - .3), 0, 5.16, 0);
    for (let i = 0; i < 9; i++) for (const y of [2.71, 5.3]) B.add(mWood, wbox(.12, y > 3 ? .2 : .17, 2 * Z - .3), CUT + .22 + i * .55, y, 0);
    const wallAt = (m, y0, y1) => { B.add(m, wbox(X - T - CUT, y1 - y0, .04), (X - T + CUT) / 2, (y0 + y1) / 2, -Z + T); B.add(m, wbox(.12, y1 - y0, 2 * Z - T - .3), CUT, (y0 + y1) / 2, 0); };
    wallAt(mLounge, .3, 2.54); wallAt(mBed, 2.88, 5.12);
    for (const y of [.38, 2.96]) { B.add(mFrame, wbox(X - T - CUT, .15, .06), (X - T + CUT) / 2, y, -Z + T + .03); B.add(mFrame, wbox(.05, .15, 2 * Z - T - .3), CUT + .08, y, 0); }

    // Windows from outside, and two seen from inside
    const D2 = new Batch(), mNew = ir(paint(0x2d3a46, .3), 'glass'), sheen = Deck.glassMat();
    const win = (x, y, z, ry, w, h, m) => {
      const c = Math.cos(ry), sn = Math.sin(ry), put = (b, mt, geo, dx, dy, dz) => b.add(mt, geo, x + dx * c + dz * sn, y + dy, z - dx * sn + dz * c, 0, ry, 0);
      put(B, m, new THREE.PlaneGeometry(w, h), 0, 0, .025);
      for (const k of [-1, 1]) { put(B, mFrame, wbox(.1, h + .14, .12), k * w / 2, 0, .03); put(B, mFrame, wbox(w + .14, .1, .12), 0, k * h / 2, .03); put(D2, mNew, wbox(.17, h + .2, .16), k * w / 2, 0, .06); put(D2, mNew, wbox(w + .2, .17, .16), 0, k * h / 2, .06); }
      put(B, mFrame, wbox(.055, h, .07), 0, 0, .04); put(B, mFrame, wbox(w, .055, .07), 0, .12, .04);
      put(D2, sheen, new THREE.PlaneGeometry(w, h), 0, 0, .13); put(D2, mNew, wbox(.08, h, .12), 0, 0, .08);
      if (m === mGlow) { put(B, mStone, wbox(w + .34, .1, .24), 0, -h / 2 - .1, .08); put(B, mSnow, rbox(w + .3, .1, .2, .05), 0, -h / 2 - .02, .1); put(B, mStone, wbox(w + .3, .2, .08), 0, h / 2 + .16, .02); }
      else for (const k of [-1, 1]) { for (let i = 0; i < 3; i++) put(B, inn(k * i ? 0xa83a2a : 0xbb4a36), rod(.075, h + .5, 10), k * (w / 2 + .03 + i * .11), -.08, .13); put(B, mWood, rod(.03, .02, 8), 0, 0, 0); }
      if (m !== mGlow) B.add(mWood, rod(.035, w + .8, 10), x, y + h / 2 + .18, z + .14, 0, 0, Math.PI / 2);
    };
    WINS.forEach(w => win(...w, mGlow)); win(.55, 1.72, -Z + T + .02, 0, 1, .95, mNight); win(.85, 4.25, -Z + T + .02, 0, 1.05, .95, mNight);
    fit.glass = D2.build(g);

    // Front door
    const mDoor = ir(paint(0x1f5a4a, .4), 'door'), brass = metal(0xe0aa4c, .25), dy = 1.28;
    B.add(mFrame, wbox(1.3, .12, .16), DOOR.x, 2.46, Z + .04); for (const k of [-1, 1]) B.add(mFrame, wbox(.12, 2.3, .16), DOOR.x + k * .59, 1.32, Z + .04);
    B.add(mDoor, wbox(1.02, 2.16, .08), DOOR.x, dy, Z + .04);
    for (const kx of [-1, 1]) { B.add(mDoor, rbox(.36, .7, .06, .03), DOOR.x + kx * .23, .72, Z + .1); B.add(mGlow, new THREE.PlaneGeometry(.32, .56), DOOR.x + kx * .23, 1.82, Z + .1); }
    B.add(brass, rbox(.3, .07, .03, .01), DOOR.x, 1.22, Z + .1).add(brass, ball(.055), DOOR.x + .42, 1.22, Z + .15).add(mStone, rbox(1.6, .16, .7, .04), DOOR.x, .14, Z + .36).add(mSnow, rbox(1.7, .1, .55, .05), DOOR.x, 2.62, Z + .3).add(mStone, wbox(1.6, .1, .6), DOOR.x, 2.54, Z + .28);
    const lantern = new THREE.MeshStandardMaterial({ color: 0xffe2a0, emissive: 0xffc860, emissiveIntensity: 1 });
    B.add(metal(0x2c2c30, .5), new THREE.ConeGeometry(.14, .12, 6), DOOR.x + .85, 2.2, Z + .16).add(lantern, new THREE.CylinderGeometry(.09, .07, .2, 6), DOOR.x + .85, 2.04, Z + .16);
    gaps = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.24), new THREE.MeshBasicMaterial({ color: 0xffb84d })); gaps.position.set(DOOR.x, dy, Z + .015); g.add(gaps);
    const S = new Batch(), rubber = paint(0x121316, .5); for (const k of [-1, 1]) S.add(rubber, wbox(.07, 2.2, .07), DOOR.x + k * .53, dy, Z + .1); S.add(rubber, wbox(1.1, .07, .07), DOOR.x, 2.38, Z + .1).add(metal(0xc9ccd2, .3), wbox(1.02, .12, .06), DOOR.x, .29, Z + .12); fit.door = S.build(g);

    // Roof: tiles laid one by one, a ridge, rafters where it is cut open
    const mTile = ir(mat(0xffffff, { roughness: .8 }), 'loft'), mRoof = ir(mat(0x4a2a1e), 'loft');
    const L = SLOPE + .5, slab = (x0, x1, back) => B.add(mRoof, wbox(x1 - x0, .08, L), (x0 + x1) / 2, TOP - Math.sin(A) * L / 2, (back ? -1 : 1) * Math.cos(A) * L / 2, back ? -A : A, 0, 0);
    slab(-X - .3, CUT, false); slab(-X - .3, X + .3, true);
    const list = [], TW = .34, TL = .36;
    for (const [x0, x1, sg] of [[-X - .3, CUT, 1], [-X - .3, X + .3, -1]]) for (let r = 0; r * TL < L; r++) for (let i = 0, n = Math.round((x1 - x0) / TW); i < n; i++) list.push([x0 + (i + .5) * (x1 - x0) / n, (r + .55) * TL, sg]);
    const tiles = new THREE.InstancedMesh(new THREE.CylinderGeometry(.19, .19, .44, 8, 1, false, -1.15, 2.3).rotateX(-Math.PI / 2).scale(1, .55, 1), mTile, list.length), o = new THREE.Object3D(), col = new THREE.Color();
    list.forEach(([x, d, sg], i) => { o.rotation.set(sg * (A - .05), 0, 0); o.position.set(x, TOP - Math.sin(A) * d - .02, sg * Math.cos(A) * d + sg * .02); o.updateMatrix(); tiles.setMatrixAt(i, o.matrix); const k = N(); tiles.setColorAt(i, col.setRGB(.5 + k * .16, .24 + k * .09, .19 + k * .06)); });
    tiles.castShadow = tiles.receiveShadow = true; g.add(tiles);
    for (let i = 0; i < 24; i++) B.add(mRoof, new THREE.CylinderGeometry(.16, .16, .4, 12), -X - .1 + i * .4, TOP + .03, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 6; i++) B.add(mWood, wbox(.1, .16, L - .1), CUT + .3 + i * .94, TOP - .1 - Math.sin(A) * L / 2, Math.cos(A) * L / 2, A, 0, 0);
    B.add(mWood, wbox(X - CUT, .16, .1), (X + CUT) / 2, EAVE + .02, Z - .05).add(ir(metal(0x6a6f78, .4), 'out'), rod(.09, CUT + X + .3, 12), (CUT - X - .3) / 2, EAVE - .34, Z + .42, 0, 0, Math.PI / 2).add(ir(metal(0x6a6f78, .4), 'out'), rod(.06, 4.8, 12), -X + .12, 2.5, Z + .1);
    roofSnow = new THREE.Group(); g.add(roofSnow);
    const mTop = ir(mat(0x7f91b8, { roughness: .95, alphaMap: blobs(), alphaTest: .5, side: THREE.DoubleSide }), 'top'); roofSnow.mat = mTop;
    for (const [x0, x1, sg] of [[-X - .32, CUT, 1], [-X - .32, X + .32, -1]]) for (const k of [0, 1]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mTop), q = m.geometry.attributes.uv; for (let i = 0; i < 4; i++) q.setXY(i, q.getX(i) * (x1 - x0), q.getY(i) * L); m.scale.set(x1 - x0, L + .06, 1); m.rotation.x = sg > 0 ? A - Math.PI / 2 : -A - Math.PI / 2; m.position.set((x0 + x1) / 2, TOP + .17 + k * .05 - Math.sin(A) * L / 2, sg * Math.cos(A) * L / 2); m.receiveShadow = true; roofSnow.add(m); }

    // Insulation that appears when fitted
    const mWool = ir(mat(0xffffff, { map: wool(), roughness: 1, emissive: 0x6b4a10, emissiveIntensity: .5 }), 'fit'), W1 = new Batch(), W2 = new Batch();
    for (let i = 0; i < 9; i++) { const w = i < 8 ? .45 : .2; W1.add(mWool, rbox(w, .42, 2 * Z - .5, .12), CUT + .5 + i * .55 - (i < 8 ? 0 : .13), 5.46 + (i % 3) * .02, 0); }
    fit.loft = W1.build(g);
    const mFoam = ir(mat(0xffc93c, { emissive: 0x7a5200, emissiveIntensity: .7 }), 'fit');
    const edge = (x, z, w, d) => W2.add(mFoam, wbox(w, EAVE - .3, d), x, (EAVE + .3) / 2, z);
    edge(X - .2, 0, .1, 2 * Z + .06); edge(CUT - .28, Z - .2, .62, .1); edge(-X + .2, 0, .1, 2 * Z - .1);
    fit.wall = W2.build(g);
    B.add(mDark, wbox(.09, EAVE - .3, .02), X - .195, (EAVE + .3) / 2, Z + .002).add(mDark, wbox(.02, EAVE - .3, .09), CUT + .002, (EAVE + .3) / 2, Z - .195);

    // Chimney, breast and pellet stove
    const CX = 2.35;
    B.add(mChim, wbox(.95, 2.6, .8), CX, 7.6, -1.35).add(mChim, wbox(1.1, .18, .95), CX, 8.95, -1.35).add(mSnow, rbox(1.05, .12, .9, .05), CX, 9.09, -1.35);
    for (const k of [-1, 1]) B.add(ir(mat(0xa8583c), 'chim'), lathe([[.12, 0], [.17, 0], [.15, .4], [.19, .46], [.19, .52], [.12, .52]], 20), CX + k * .24, 9.1, -1.35);
    B.add(ir(mat(0xffffff, { map: brick, emissive: 0xffb070, emissiveMap: brick, emissiveIntensity: .25 }), 'in'), wbox(1.5, 2.24, .5), CX, 1.42, -2.02).add(mBed, wbox(1.5, 2.24, .5), CX, 4, -2.02).add(mWood, rbox(1.75, .1, .68, .03), CX, 2.02, -1.98);
    const iron = ir(metal(0x2b2b2e, .5), 'hot'), steel = metal(0xc9ccd2, .28), SZ = -1.32, sy = .98;
    B.add(iron, rbox(1.12, .12, .82, .03), CX, 1.5, SZ).add(iron, rbox(1.06, .16, .76, .03), CX, .46, SZ).add(iron, wbox(1, .95, .05), CX, sy, SZ - .33);
    for (const k of [-1, 1]) { B.add(iron, wbox(.13, .98, .72), CX + k * .45, sy, SZ); for (const z of [-.28, .28]) B.add(iron, new THREE.CylinderGeometry(.05, .03, .14, 8), CX + k * .42, .34, SZ + z); B.add(steel, rbox(.05, .84, .05, .02), CX + k * .36, sy, SZ + .37); }
    B.add(steel, rbox(.77, .05, .05, .02), CX, 1.39, SZ + .37).add(steel, rbox(.77, .05, .05, .02), CX, .58, SZ + .37).add(brass, rbox(.05, .22, .05, .02), CX + .43, sy, SZ + .42).add(iron, rod(.13, .5, 20), CX, 1.76, SZ - .06);
    for (let i = 0; i < 9; i++) B.add(mWood, rod(.035, .16 + N() * .1, 7), CX - .25 + i * .06, .6 + (i % 2) * .05, SZ + (N() - .5) * .25, N() * 3, 0, 1.2);
    stoveGlow = new THREE.Mesh(new THREE.PlaneGeometry(.72, .8), new THREE.MeshBasicMaterial({ color: 0x802808 })); stoveGlow.position.set(CX, sy, SZ - .29); g.add(stoveGlow);
    fire = new Deck.Fire(g, 90); fire.home = V3(CX, .6, SZ + .06); fire.pot = V3(CX, 9.65, -1.35);
    // Hopper with this night's pellets
    const HX = 3.55, hop = mat(0xb07a3e, { roughness: 1, emissive: 0x4a2a0c }); pellets = new THREE.Group(); pellets.position.set(HX, .5, -1.5); g.add(pellets);
    const pg = new Batch(); pg.add(hop, new THREE.CylinderGeometry(.3, .3, 1, 24), 0, .5, 0); pg.build(pellets);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, 1.3, 32, 1, true), Deck.glassMat()); glass.position.set(HX, 1.12, -1.5); glass.renderOrder = 3; g.add(glass);
    B.add(steel, ring(.28, .38, .1, 32), HX, .47, -1.5).add(steel, ring(.3, .38, .08, 32), HX, 1.77, -1.5); for (let i = 0; i < 3; i++) B.add(iron, rod(.03, .2, 8), HX + Math.cos(i * 2.1) * .3, .38, -1.5 + Math.sin(i * 2.1) * .3);

    // Lounge
    const sofa = inn(0xb5552f, { roughness: .95 }), cream = inn(0xf0dfb8), teal = inn(0x2f7f86);
    B.add(sofa, rbox(1.75, .4, .85, .1), .5, .62, -1.55).add(sofa, rbox(1.75, .75, .28, .12), .5, 1, -1.95).add(sofa, rbox(.26, .62, .9, .11), -.32, .78, -1.55).add(sofa, rbox(.26, .62, .9, .11), 1.32, .78, -1.55);
    B.add(teal, rbox(.42, .4, .16, .08), .05, 1.02, -1.68, -.2, .2, .2).add(cream, rbox(.42, .4, .16, .08), .95, 1.02, -1.68, -.2, -.2, -.15);
    B.add(inn(0x9d2f2a, { roughness: 1 }), new THREE.CylinderGeometry(1.3, 1.3, .04, 48).scale(1.15, 1, .7), 1.7, .32, .3).add(cream, new THREE.TorusGeometry(1.05, .035, 6, 48).rotateX(Math.PI / 2).scale(1.15, .5, .7), 1.7, .345, .3);
    B.add(mWood, rbox(1, .07, .55, .03), .45, .75, .15); for (const x of [.03, .87]) for (const z of [-.05, .35]) B.add(mWood, rod(.035, .42, 8), x, .52, z);
    B.add(cream, lathe([[0, 0], [.07, 0], [.085, .15], [.07, .15], [.06, .02], [0, .02]], 18), .3, .79, .15).add(teal, rbox(.3, .05, .22, .01), .66, .81, .12, 0, .4, 0).add(sofa, rbox(.26, .05, .2, .01), .65, .86, .12, 0, .1, 0);
    // The cat, asleep by the stove
    const cat = inn(0xd98a3a, { roughness: 1 }), pale = inn(0xf7e6cc);
    B.add(cat, ball(.3, 1.25, .62, .85), 1.95, .5, .2).add(cat, ball(.15, 1, .85, .95), 2.28, .5, .38).add(cat, new THREE.TorusGeometry(.32, .055, 8, 24, 2.6), 1.98, .4, .28, Math.PI / 2, 0, 3.2).add(pale, ball(.07, 1, .7, .8), 2.33, .46, .5);
    for (const k of [-1, 1]) B.add(cat, new THREE.ConeGeometry(.055, .12, 6), 2.26 + k * .08, .64, .38, 0, 0, -k * .2);
    const pic = (x, y, a, b) => { B.add(mWood, rbox(.62, .5, .05, .02), x, y, -Z + T + .06); B.add(inn(a), new THREE.PlaneGeometry(.5, .38), x, y, -Z + T + .09); B.add(inn(b), new THREE.CircleGeometry(.12, 20), x + .06, y - .02, -Z + T + .095); };
    pic(3.6, 2.2, 0xd9e4d0, 0xc9603a); pic(3.62, 4.65, 0xf2d9a0, 0x3e6b8a);
    // Bedroom
    const sheet = inn(0xf3ead9), quilt = inn(0x3d6f9a, { roughness: 1 });
    B.add(mWood, rbox(.12, 1, 1.35, .04), -.36, 3.42, -1.35).add(mWood, rbox(1.95, .28, 1.3, .04), .62, 3.1, -1.35).add(sheet, rbox(1.9, .26, 1.24, .1), .62, 3.34, -1.35).add(quilt, rbox(1.38, .2, 1.36, .09), .92, 3.45, -1.35).add(sheet, rbox(.14, .22, 1.37, .06), .26, 3.46, -1.35);
    for (const z of [-1.65, -1.05]) B.add(sheet, rbox(.4, .2, .5, .09), -.06, 3.53, z, 0, 0, .25);
    for (let i = 0; i < 4; i++) B.add(teal, rbox(.06, .03, 1.38, .01), .5 + i * .32, 3.56, -1.35);
    B.add(mWood, rbox(.8, 1.75, .6, .03), 3.66, 3.76, -1.85); for (const k of [-1, 1]) { B.add(mDark, rbox(.35, 1.5, .03, .01), 3.66 + k * .18, 3.78, -1.54); B.add(brass, ball(.03), 3.66 + k * .04, 3.75, -1.51); }
    B.add(mWood, rbox(.4, .5, .4, .03), 2.35, 3.13, -1.5);
    const shade = new THREE.MeshStandardMaterial({ color: 0xffe0a0, emissive: 0xffc466, emissiveIntensity: .95, side: THREE.DoubleSide }), lampAt = (x, y, z, h) => { B.add(brass, rod(.025, h, 8), x, y + h / 2, z).add(brass, rod(.13, .04, 18), x, y + .02, z).add(shade, new THREE.CylinderGeometry(.13, .22, .28, 20, 1, true), x, y + h + .06, z); };
    lampAt(3.75, .3, -.35, 1.45); lampAt(2.35, 3.38, -1.5, .32);
    // Loft clutter
    B.add(inn(0xb98a55), rbox(.7, .5, .55, .02), 3.5, 5.85, -.5, 0, .3, 0).add(inn(0x7c5a3a), rbox(.9, .45, .55, .06), 1.2, 5.85, -.7, 0, -.2, 0).add(brass, rbox(.1, .12, .02, .01), 1.26, 5.88, -.41, 0, -.2, 0);

    // Clock on the chimney breast
    B.add(brass, ring(.27, .34, .08, 40), CX, 2.3, -1.72, Math.PI / 2, 0, 0).add(inn(0xfff6e2), rod(.28, .04, 36), CX, 2.3, -1.73, Math.PI / 2, 0, 0);
    for (let i = 0; i < 12; i++) B.add(mDark, wbox(.02, .05, .01), CX + Math.sin(i * .5236) * .22, 2.3 + Math.cos(i * .5236) * .22, -1.7, 0, 0, -i * .5236);
    for (const [l, w] of [[.13, .03], [.2, .018]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l).translate(0, l / 2, 0), new THREE.MeshBasicMaterial({ color: 0x20140c })); m.position.set(CX, 2.3, -1.69 + hands.length * .005); g.add(m); hands.push(m); }

    // Light spilling on the snow
    const spill = tex(64, 64, (c, w, h) => { const q = c.createRadialGradient(32, 26, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,190,90,.75)'); q.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = q; c.fillRect(0, 0, w, h); });
    const mSpill = new THREE.MeshBasicMaterial({ map: spill, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .7 });
    for (const [x, z, w, d] of [[-1.7, 3.5, 2.2, 1.7], [DOOR.x, 3.5, 1.7, 1.5], [2, 3.4, 5, 1.8], [5.5, -.3, 1.8, 2.2]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mSpill); m.rotation.x = -Math.PI / 2; m.position.set(x, .14, z); m.renderOrder = 1; g.add(m); }
    Object.entries({ mBrick, mChim, mSnow, mEarth, mStone, mFloor, mLounge, mBed, mPlaster, mWood, mDark, mFrame, mGlow, mNight, mPost, mDoor, mNew, mTile, mRoof, mTop, mWool, mFoam, brass, iron, steel, lantern, shade, sofa, cream, teal, cat, pale, sheet, quilt }).forEach(([k, m]) => { m.name = k; });   // names used by the realistic look
    B.build(g).name = 'fixed'; tiles.name = 'tiles'; Deck.house = { mTop };

    // The delivery: four things to fit, lying in the snow
    const item = (k, x, fn) => { const q = new THREE.Group(), b = new Batch(); fn(b); b.build(q); q.home = V3(x, .16, 4.1); q.position.copy(q.home); g.add(q); items[k] = q; q.k = 0; };
    const cold = m => ir(m, 'out'), strap = cold(paint(0xb8322a)), foil = cold(metal(0xdfe4ea, .3)), foam = cold(mat(0xffc93c)), bar = cold(paint(0x2d3a46)), wl = cold(mat(0xffffff, { map: wool(), roughness: 1, emissive: 0x5a3c0a, emissiveIntensity: .4 })), swirl = cold(mat(0xffffff, { map: tex(128, 128, (c, w, h) => { c.fillStyle = '#e9b842'; c.fillRect(0, 0, w, h); c.strokeStyle = '#94641a'; c.lineWidth = 4; c.beginPath(); for (let a = 0; a < 38; a += .1) c.lineTo(64 + Math.cos(a) * a * 1.6, 64 + Math.sin(a) * a * 1.6); c.stroke(); }) }));
    item('loft', .15, b => { b.add(wl, new THREE.CylinderGeometry(.46, .46, 1.05, 32, 1, true), 0, .46, 0, 0, 0, Math.PI / 2).add(strap, ring(.45, .475, .1, 32), -.2, .46, 0, 0, 0, Math.PI / 2).add(strap, ring(.45, .475, .1, 32), .25, .46, 0, 0, 0, Math.PI / 2); for (const k of [-1, 1]) b.add(swirl, new THREE.CircleGeometry(.46, 32), k * .526, .46, 0, 0, k * Math.PI / 2, 0); });
    item('wall', 1.75, b => { for (let i = 0; i < 4; i++) { b.add(foam, wbox(1.15, .13, .75), 0, .1 + i * .17, 0, 0, (i % 2 - .5) * .06, 0).add(foil, wbox(1.16, .025, .76), 0, .175 + i * .17, 0, 0, (i % 2 - .5) * .06, 0); } });
    item('glass', 3.3, b => { for (const z of [-.12, .12]) { for (const k of [-1, 1]) b.add(bar, rbox(.1, 1.15, .1, .02), k * .45, .6, z, -.12, 0, 0).add(bar, rbox(1, .1, .1, .02), 0, .6 + k * .53, z - k * .06, -.12, 0, 0); b.add(mat(0x9fd4e8, { transparent: true, opacity: .42, roughness: .08, envMapIntensity: 1.6 }), new THREE.PlaneGeometry(.85, 1), 0, .6, z, -.12, 0, 0); } });
    item('door', 4.6, b => { const r = cold(paint(0x17181c, .45)); for (let i = 0; i < 3; i++) b.add(r, new THREE.TorusGeometry(.4 - i * .09, .055, 10, 36), 0, .42, i * .02, -.3, 0, 0); b.add(r, new THREE.TorusGeometry(.4, .055, 10, 36), 0, .4, .12, -.3, 0, 0).add(strap, rbox(.1, .24, .28, .02), 0, .78, 0, -.3, 0, 0).add(r, rod(.05, .7, 8), .45, .06, .2, 0, .4, Math.PI / 2); });

    // Falling snow, moved on the graphics card. No flakes inside the open rooms.
    const n = 420, p = new Float32Array(n * 3), r = new Float32Array(n);
    for (let i = 0; i < n; i++) { let x, z; do { const a = N() * 6.283, q = 6.9 * Math.sqrt(N()); x = Math.cos(a) * q; z = Math.sin(a) * q * .82 + .5; } while (Math.abs(x) < X + .4 && Math.abs(z) < Z + .5); p.set([x, N() * 10.5, z], i * 3); r[i] = N(); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('r', new THREE.BufferAttribute(r, 1));
    snow = new THREE.Points(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 }, h: { value: 800 } },
      vertexShader: 'attribute float r;uniform float t,h;varying float a;void main(){vec3 p=position;p.y=mod(p.y-t*(.8+r*.7),10.5);p.x+=sin(t*.8+r*40.)*.25;a=smoothstep(0.,.5,p.y)*smoothstep(10.5,9.,p.y);vec4 m=modelViewMatrix*vec4(p,1.);gl_PointSize=(.05+.07*r)*length(modelViewMatrix[0].xyz)*projectionMatrix[1][1]*h/-m.z;gl_Position=projectionMatrix*m;}',
      fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(.94,.97,1.,a*.85*smoothstep(.5,.2,d));}' }));
    snow.frustumCulled = false; snow.renderOrder = 6; g.add(snow);
  }

  // --- Buying ---
  const label = { loft: 'Loft roll', wall: 'Wall boards', glass: 'Double glazing', door: 'Door seals' };
  function refresh() {
    for (const k of KEYS) { const b = $('h-' + k), t = own[k] ? `${label[k]}, fitted` : `${label[k]}, £${PARTS[k].cost}`; b.textContent = t; b.setAttribute('aria-pressed', own[k]); b.style.background = own[k] ? '#ffe27a' : ''; b.style.color = own[k] ? '#1c1013' : ''; b.disabled = state === 'night'; }
    $('h-cash').textContent = '£' + (BUDGET - spent()).toLocaleString('en-US');
    $('h-go').textContent = state === 'done' ? 'New night' : 'Start the night'; $('h-go').disabled = state === 'night';
    $('h-cam').textContent = cam ? 'Normal view' : 'Heat camera'; $('h-cam').disabled = state === 'night';
  }
  function back() { s = evening(); state = 'eve'; trace = []; }
  function toggle(k) {
    if (state === 'night') return say('Too late to change the house. Wait for the morning.');
    if (state === 'done') back();
    if (!own[k] && spent() + PARTS[k].cost > BUDGET) { Deck.sound('thud', .3); refresh(); return say(`Not enough left for that. Tap something you have fitted to return it.`); }
    own[k] = !own[k]; Deck.sound(own[k] ? 'pop' : 'whoosh', .6);
    const p = PARTS[k];
    say(own[k] ? `${p.name}: U falls from ${p.U[0]} to ${p.U[1]}${k === 'door' ? ', and draughts more than halve' : ' W/m²K'}. That saves ${Math.round(ua(k) - ua(k, true))} W for every degree.` : `${label[k]} returned for a full refund.`);
    refresh();
  }
  function look(on) { cam = on; if (on) { seen = Math.max(seen, .001); say('Brighter means more heat through each square metre. Watts also depend on how big the part is.'); } refresh(); }
  function begin() {
    if (state === 'done') { back(); say('Same evening again. Change what you like.'); return refresh(); }
    back(); state = 'night'; cam = true; seen = Math.max(seen, .001); Deck.wake(NIGHT + 3); Deck.sound('whoosh', .5); refresh();
  }
  function morning() {
    state = 'done'; const left = BUDGET - spent(), n = starsFor(s.low, left);
    Deck.score('house', Math.round(s.low * 10) / 10);
    say((s.dry != null ? `Pellets ran out at ${clock(s.dry)}. ` : `The stove lasted, with ${Math.round(s.fuel / FUEL * 100)}% of its pellets left. `) + `Coldest indoors: ${deg(s.low, 1)}.`);
    if (n) Deck.award('house', n); else Deck.sound('whoosh', .3); refresh();
  }

  function chart() {
    const { c, w, h } = Deck.plot('h-plot'), l = 46, r = w - 6, top = 8, bot = h - 20, x = t => lerp(l, r, t / HOURS), y = T => lerp(bot, top, (T - 4) / 18);
    c.lineWidth = 1; c.globalAlpha = .4; c.beginPath(); c.moveTo(l, top); c.lineTo(l, bot); c.lineTo(r, bot); c.stroke();
    c.setLineDash([4, 5]); for (const T of [16, 19]) { c.beginPath(); c.moveTo(l, y(T)); c.lineTo(r, y(T)); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
    c.textAlign = 'right'; c.fillText('19 °C', l - 5, y(19) + 1); c.fillText('16 °C', l - 5, y(16) + 11); c.fillText('08:00', r, h - 4); c.textAlign = 'left'; c.fillText('20:00', l, h - 4); c.textAlign = 'center'; c.fillText('02:00', x(6), h - 4);
    c.strokeStyle = c.fillStyle = '#ffe27a'; c.lineWidth = 3; c.beginPath(); for (let i = 0; i < trace.length; i += 2) c.lineTo(x(trace[i]), y(Math.max(4, trace[i + 1]))); c.lineTo(x(s.h), y(Math.max(4, s.T))); c.stroke();
    c.beginPath(); c.arc(x(s.h), y(Math.max(4, s.T)), 5, 0, 7); c.fill();
  }

  const OY = -4.35, tags = KEYS.map((k, i) => ({ el: $('h-t' + (i + 1)), at: V3(...[[-2.6, 7.35 + OY, 1.6], [4.75, 5.35 + OY, 1], [-2.55, 3 + OY, Z], [-3.75, .55 + OY, Z + .4]][i]) }));
  const texts = {}, TAGS = { loft: 'Roof', wall: 'Walls', glass: 'Windows', door: 'Door' };
  const which = e => { let b = null, d = .85; for (const k of KEYS) { const q = items[k]; if (own[k]) continue; const p = e.at(q.home.z), r = Math.hypot(p.x - q.home.x, p.y - OY - .5); if (r < d) { d = r; b = k; } } return b; };
  let lastNight = -1;
  Deck.scene({
    id: 'house', w: 14.2, h: 11.6, tilt: [.17, -.3], tags,
    goal: 'Drag insulation on, stay above 16 °C',
    more: ['Stay above 19 °C all night', 'Stay above 19 °C with money left'],
    ask: { q: 'Which part of this old house will lose the most heat?', a: ['The windows', 'The roof', 'The walls'], right: 2, why: 'Glass leaks fastest for its size, but there is seven times more wall than window.' },
    best: { show: v => v.toFixed(1) + ' °C' },
    grab(e) { if (state === 'night') return false; const k = which(e); if (!k) return false; held = { k, p: e.at(4.1) }; return true; },
    drag(e) { held.p = e.at(4.1); held.moved = true; },
    drop() { const { k, p, moved } = held; held = null; if (moved && Math.abs(p.x) < 5.4 && p.y - OY > 1.5) toggle(k); },
    tap(e) {
      const k = which(e); if (k) return toggle(k);
      const p = e.at(Z), y = p.y - OY; if (Math.abs(p.x) > 5.3 || y < 0 || y > 9) return;
      const near = WINS.some(w => w[2] === Z && Math.abs(p.x - w[0]) < .8 && Math.abs(y - w[1]) < .85), q = near ? 'glass' : Math.abs(p.x - DOOR.x) < .7 && y < 2.6 ? 'door' : y > EAVE ? 'loft' : 'wall';
      if (own[q] && state !== 'night') return toggle(q);
      const P = PARTS[q]; say(`${P.name}: U ${P.U[own[q] ? 1 : 0]} W/m²K over ${P.A} m²${P.air[0] ? ', plus cold air leaking in' : ''}.`); Deck.sound('tick', .6);
    },
    heat: () => state === 'night' ? .02 : .1,
    init(g) {
      const m = new THREE.Group(); m.position.y = OY; g.add(m); build(m); Deck.shade(m, 17.5, 14.6, .2, -.97, .7, .6);
      for (const k of KEYS) { Deck.click('h-' + k, () => toggle(k)); fit[k].k = 0; }
      for (const t of tags) Object.assign(t.el.style, { background: 'rgba(8,8,12,.66)', padding: '2px 8px', borderRadius: '5px' });
      Deck.click('h-cam', () => look(!cam)); Deck.click('h-go', begin);
      Deck.click('h-reset', () => { for (const k of KEYS) own[k] = false; back(); cam = false; say('A winter evening, 0 °C outside.'); refresh(); });
      refresh();
    },
    step(dt, t) {
      const UA = total(own);
      if (state === 'night' && dt) {
        const sec = dt / NIGHT * HOURS * 3600, n = Math.ceil(sec / 40); for (let i = 0; i < n; i++) advance(s, UA, sec / n);
        if (!trace.length || s.h - trace[trace.length - 2] > .1) trace.push(s.h, s.T);
        const m = Math.floor(s.h * 2); if (m !== lastNight) { lastNight = m; say(`${clock(s.h)}, ${deg(outside(s.h))} outside. ` + (s.fuel > 0 ? `Pellets left: ${Math.round(s.fuel / FUEL * 100)}%.` : 'The stove is out.')); }
        if (s.h >= HOURS) morning(); Deck.hum('wind', .25);
      }
      if (state !== 'night') s.q = state === 'eve' ? Math.min(STOVE, UA * (s.T - outside(s.h))) : s.q;
      if (seen && seen < 2) { seen += dt; if (seen > 1.4) { seen = 2; Deck.reveal('house'); } }
      // Readouts
      const gap = s.T - outside(s.h);
      for (let i = 0; i < 4; i++) {
        const k = KEYS[i], x = seen ? `${TAGS[k]} ${watts(ua(k, own[k]) * gap)}` : TAGS[k]; if (texts[k] !== x) tags[i].el.textContent = texts[k] = x;
        hv[k].value = Math.sqrt(clamp((PARTS[k].U[own[k] ? 1 : 0] + PARTS[k].air[own[k] ? 1 : 0] / 30) * gap / 165));
      }
      hv.in.value = clamp(.5 + (s.T - 10) * .022); hv.out.value = .1 + outside(s.h) * .006; hv.top.value = hv.loft.value * .45; hv.fit.value = .5; hv.chim.value = .3 + .3 * flame; hv.hot.value = .7 + .3 * flame; hv.frame.value = hv.glass.value * .8;
      const a = deg(s.T, 1), b = watts(UA * gap); if (texts.a !== a) $('h-in').textContent = texts.a = a; if (texts.b !== b) $('h-loss').textContent = texts.b = b;
      camU.value = lerp(camU.value, cam ? 1 : 0, 1 - Math.exp(-dt * 6));
      // Insulation flying in
      for (const k of KEYS) {
        const q = items[k], on = own[k] ? 1 : 0, f = fit[k]; q.k = lerp(q.k, on, 1 - Math.exp(-dt * 7)); f.k = lerp(f.k, on, 1 - Math.exp(-dt * 5));
        q.visible = q.k < .95; const h = held?.k === k ? held.p : null;
        if (h) q.position.set(h.x, Math.max(.1, h.y - OY - .5), 4.1);
        else { const w = 1 - Math.exp(-dt * 9), to = k === 'loft' ? 5.6 : k === 'wall' ? 2.6 : k === 'glass' ? 3.6 : .8; q.position.x = lerp(q.position.x, on ? k === 'door' ? DOOR.x : k === 'glass' ? -1.7 : 2 : q.home.x, w); q.position.y = lerp(q.position.y, on ? to : q.home.y, w); q.position.z = lerp(q.position.z, on ? 2.8 : q.home.z, w); }
        q.scale.setScalar(Math.max(.01, 1 - q.k)); f.visible = f.k > .05;
        if (k === 'loft') { f.scale.y = Math.max(.01, f.k); f.position.y = 5.25 * (1 - f.scale.y); } else if (k === 'wall') { f.scale.y = Math.max(.01, f.k); }
      }
      gaps.visible = !own.door; const low = lerp(.62, .12, fit.loft.k); roofSnow.mat.alphaTest = Math.max(.02, low);
      const cosy = clamp((s.T - 6) / 14, .25, 1); for (let i = 0; i < warm.length; i++) warm[i][0].emissiveIntensity = warm[i][1] * cosy;
      // Stove, smoke, clock, pellets
      flame = lerp(flame, s.fuel > 0 ? clamp(.3 + .7 * s.q / STOVE) : 0, 1 - Math.exp(-dt * 4));
      const H = fire.home, P = fire.pot;
      for (let i = Deck.some(dt * 46 * flame); i--;) fire.emit(0, H.x + (N() - .5) * .42, H.y, H.z + (N() - .5) * .2, (.16 + .1 * N()) * (.5 + .5 * flame), .4 + N() * .3, 0, .3, 0);
      if (dt && N() < dt * 2.4 * flame) fire.emit(2, H.x + (N() - .5) * .3, H.y + .2, H.z, .025, .5, 0, .8, 0);
      for (let i = Deck.some(dt * 7 * flame); i--;) fire.emit(4, P.x + (N() < .5 ? -.24 : .24), P.y, P.z, .16, 1.7, .3 + N() * .3, .6 + N() * .3, 0);
      fire.step(dt, t); if (flame > .1) Deck.hum('fire', .12 + .2 * flame);
      Deck.shown(stoveGlow.material.color, .06 + .62 * flame, .02 + .2 * flame, .02 + .03 * flame, real);
      pellets.scale.y = Math.max(.02, 1.2 * s.fuel / FUEL); pellets.visible = s.fuel > 0;
      hands[0].rotation.z = -(20 + s.h) / 12 * 2 * Math.PI; hands[1].rotation.z = -(s.h % 1) * 2 * Math.PI;
      snow.material.uniforms.t.value = t; snow.material.uniforms.h.value = Deck.renderer.domElement.height;
      chart();
    }
  });

  // --- The realistic look: real/stage.js. Models from real/source/house.py, street.py and fir.py. ---
  // Snow on the roof has real thickness. It thins where heat gets out, at the same threshold as before.
  function drifts(m, cover) {
    const was = m.onBeforeCompile;
    m.onBeforeCompile = (q, r) => {
      was.call(m, q, r); q.uniforms.cover = cover; q.uniforms.thr = { get value() { return roofSnow.mat.alphaTest; } };
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nuniform sampler2D cover; uniform float thr; varying float deep;\nfloat lie(vec2 u){ return smoothstep(thr - .02, thr + .3, texture2D(cover, u * .35).g) * .2; }')
        .replace('#include <beginnormal_vertex>', 'float d0 = lie(uv); vec3 objectNormal = normalize(vec3(d0 - lie(uv + vec2(.05, 0.)), d0 - lie(uv + vec2(0., .05)), .05));')
        .replace('#include <begin_vertex>', 'vec3 transformed = position; transformed.z += d0; deep = d0;');
      q.fragmentShader = 'varying float deep;\n' + q.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nif (deep < .012) discard;');
    };
    m.customProgramCacheKey = () => 'drifts'; return m;
  }
  const frost = (m, k) => { const was = m.onBeforeCompile; m.onBeforeCompile = (q, r) => { was.call(m, q, r); q.fragmentShader = q.fragmentShader.replace('#include <lights_physical_fragment>', `float up = transformDirectionByInverseViewMatrix(normal, viewMatrix).y; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.72, .78, .88), smoothstep(${k}, ${k} + .3, up));\n#include <lights_physical_fragment>`); }; m.customProgramCacheKey = () => 'frost' + k; return m; };
  const paintSky = () => tex(1024, 512, (c, w, h) => {
    const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#050b1c'); q.addColorStop(.6, '#142a52'); q.addColorStop(1, '#3d5a88'); c.fillStyle = q; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(220,232,255,${N() * .8})`; const z = N() * 1.3; c.fillRect(N() * w, N() * h * .7, z, z); }
    const m = c.createRadialGradient(330, 150, 0, 330, 150, 120); m.addColorStop(0, 'rgba(235,242,255,1)'); m.addColorStop(.13, 'rgba(225,235,255,1)'); m.addColorStop(.16, 'rgba(150,180,235,.4)'); m.addColorStop(1, 'rgba(120,150,210,0)'); c.fillStyle = m; c.fillRect(200, 20, 260, 260);
  });
  const rooms = [];
  Deck.real?.('house', {
    sky: 'snowfield.hdr', turn: 2.6, level: .26, exposure: 1.55, tint: .2, focus: [5, 15], swing: .1, lamp: 7, blur: .016,
    sun: { at: [-11, 14, 6], color: 0xaec8ff, k: 1.15 },
    models: { house: 'house.glb', street: 'street.glb', fir: 'fir.glb' },
    maps: { brick: ['brick.jpg', 'brick-n.jpg', 'brick-arm.jpg'], boards: ['boards.jpg', 'boards-n.jpg', 'boards-arm.jpg'], plaster: [null, 'plaster-n.jpg'], snow: [null, 'snow-n.jpg'], stone: ['concrete.jpg', 'concrete-n.jpg'], oak: ['oak.jpg', 'oak-n.jpg', 'oak-arm.jpg'], shade: [null, null, 'house-ao.jpg'], fir: ['fir.png'] },
    set(place, { got, maps, mat: M }) {
      const own = {
        snow: ir(M({ ...maps.snow, color: 0xdfe8f6, roughness: .9 }), 'out'), wall: M({ color: 0x4a3a3a, roughness: .9 }), dark: M({ color: 0x10141d, roughness: .3 }),
        lit: M({ color: 0x20150a, emissive: 0xffb45a, emissiveIntensity: 1.5 }), frame: M({ color: 0x9aa3b2, roughness: .6 })
      };
      const street = got.street; street.position.y = OY;
      street.traverse(o => { if (!o.isMesh) return; const n = o.material.name; o.material = own[n] || o.material; o.receiveShadow = true; if (/bulb|glass/.test(n)) o.material = own.lamp ??= M({ color: 0x2a1c0c, emissive: 0xffc070, emissiveIntensity: 3 }); });
      const sky = new THREE.Mesh(new THREE.PlaneGeometry(150, 62), new THREE.MeshBasicMaterial({ map: paintSky() })); sky.material.map.colorSpace = THREE.SRGBColorSpace; sky.position.set(-6, 20, -46); place.add(street, sky);
      const needles = got.fir.children, tree = (x, z, h, i, to = street) => { const t = needles[i % needles.length].clone(); t.position.set(x, -.1, z); t.scale.multiplyScalar(h); t.rotation.y = i * 2.1; to.add(t); return t; };
      const fir = () => frost(ir(M({ map: maps.fir.map, color: 0xc4e0c8, alphaTest: .25, side: THREE.DoubleSide, roughness: .9 }), 'out'), '.45'), trunk = M({ color: 0x3a2618, roughness: 1 }), far = fir(), close = fir();
      got.fir.traverse(o => { if (o.isMesh) o.material = o.material.name === 'fir' ? far : trunk; });
      [[-17, -9, 3.6], [-14.5, -11, 2.8], [16, -9.5, 3.4], [18.5, -11.5, 4], [7.5, -15, 3], [-6.5, -15.5, 3.2]].forEach(([x, z, h], i) => tree(x, z, h, i));
      got.near = new THREE.Group(); [[-5.75, -1.9, 2.5], [5.95, -1.7, 2.1], [-5.95, 1.7, 1.5]].forEach(([x, z, h], i) => tree(x, z, h, i + 1, got.near).traverse(o => { if (o.isMesh) { if (o.material === far) o.material = close; else o.material = M({ color: 0x3a2618, roughness: 1 }); o.castShadow = o.receiveShadow = true; } }));
    },
    dress(g, { got, maps, mat: M }) {
      real = true; realU.value = 1; const m = g.children[0], P = THREE.MeshPhysicalMaterial, ao = maps.shade.aoMap, old = {}; ao.channel = 1;
      for (const [k, n] of [['brick', .42], ['boards', .55], ['plaster', .5], ['stone', .5], ['oak', .5], ['snow', .6]]) for (const t of Object.values(maps[k])) t?.repeat.setScalar(n);
      m.traverse(o => { if (o.isMesh && o.material.name) old[o.material.name] = o.material; });
      const inn = (o, k = .1, Kind) => { const q = ir(M({ emissive: o.color, emissiveIntensity: k, roughness: .8, ...o }, Kind), 'in'); warm.push([q, k]); return q; }, cloth = color => inn({ color, roughness: 1, sheen: .6, sheenRoughness: .5 }, .07, P);
      const tones = tex(256, 1, (c, w) => { for (let x = 0; x < w; x++) { const k = N(), d = N() < .12 ? .62 : 1; c.fillStyle = `rgb(${(168 + k * 50) * d},${(78 + k * 34) * d},${(52 + k * 22) * d})`; c.fillRect(x, 0, 1, 1); } }); tones.colorSpace = THREE.SRGBColorSpace; tones.magFilter = tones.minFilter = THREE.NearestFilter;
      const snowy = { ...maps.snow, color: 0xe6edf8, roughness: .85 };
      const X_ = {
        mBrick: ir(M({ ...maps.brick, color: 0xe6c4b8 }), 'wall'), mChim: ir(M({ ...maps.brick, color: 0xe6c4b8 }), 'chim'), mStone: ir(M({ normalMap: maps.stone.normalMap, color: 0xa4abb8, roughness: .9 }), 'out'), mSnow: ir(M(snowy), 'out'), mPost: ir(M({ color: 0xcfd6e2, roughness: .7 }), 'out'),
        mTile: ir(M({ map: tones, roughness: .78 }), 'loft'), mRoof: ir(M({ color: 0x8a4a34, roughness: .8 }), 'loft'),
        mFloor: inn({ ...maps.boards, color: 0xffffff }, .02), mPlaster: inn({ ...maps.plaster, color: 0xe9dcc6 }, .09), mWood: inn({ ...maps.oak, color: 0xa86f48 }, .02), mDark: inn({ color: 0x33251d }, .03),
        mFrame: ir(M({ color: 0xeef0f3, roughness: .45 }), 'frame'), mDoor: ir(M({ color: 0x1a5846, roughness: .3, clearcoat: .7, clearcoatRoughness: .15 }, P), 'door'),
        brass: M({ color: 0xe0aa4c, metalness: 1, roughness: .24 }), steel: M({ color: 0xc9ccd2, metalness: 1, roughness: .28 }), iron: ir(M({ color: 0x2b2b2e, metalness: .7, roughness: .55 }), 'hot'),
        lantern: M({ color: 0xffe2a0, emissive: 0xffc070, emissiveIntensity: 4 }), shade: M({ color: 0xffe0a0, emissive: 0xffbf70, emissiveIntensity: 2.2, side: THREE.DoubleSide }),
        sofa: cloth(0xb5552f), cream: cloth(0xf0dfb8), teal: cloth(0x2f7f86), cat: cloth(0xd98a3a), pale: cloth(0xf7e6cc), sheet: cloth(0xf3ead9), quilt: cloth(0x3d6f9a)
      };
      for (const k of ['mGlow', 'mNight', 'mLounge', 'mBed']) X_[k] = old[k];
      m.traverse(o => { if (o.isMesh && (X_[o.material.name] || ['mEarth', 'pine', 'mTop'].includes(o.material.name)) && o.material.name !== 'mNew') { let q = o, moves = false; for (; q && q !== m; q = q.parent) moves ||= Object.values(items).includes(q) || Object.values(fit).includes(q); if (!moves) o.visible = false; } });
      m.traverse(o => { if (o.isMesh && ['mWool', 'mFoam'].includes(o.material.name)) o.material.emissiveIntensity = .1; });
      got.house.traverse(o => {
        if (!o.isMesh) return; const n = o.material.name; o.material = X_[n] || o.material; o.castShadow = !['mGlow', 'mNight'].includes(n); o.receiveShadow = true;
        if (o.geometry.attributes.uv1 && !['mGlow', 'mNight', 'mSnow', 'mTile', 'mStone'].includes(n)) { o.material.aoMap = ao; o.material.needsUpdate = true; }
      });
      m.add(got.house, got.near);
      const top = drifts(ir(M({ color: 0xe6edf8, roughness: .85 }), 'top'), { value: old.mTop.alphaMap }), done = new Set();
      for (const o of [...roofSnow.children]) { const key = o.rotation.x.toFixed(2); if (done.has(key)) continue; done.add(key);
        const w = o.scale.x, h = o.scale.y, q = new THREE.PlaneGeometry(1, 1, Math.round(w * 13), Math.round(h * 13)), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * w, u.getY(i) * h);
        const e = new THREE.Mesh(q, top); e.position.copy(o.position); e.position.y -= .06; e.rotation.copy(o.rotation); e.scale.copy(o.scale); e.receiveShadow = true; roofSnow.add(e); }
      for (const [x, y, z, k] of [[3.75, 1.85, -.35, 2.6], [2.35, 3.95, -1.35, 1.8], [-2, 1.7, 0, 1.2], [DOOR.x + .85, 2.0, Z + .5, 1.1]]) { const l = new THREE.PointLight(0xffb066, 0, 0, 2); l.color.convertSRGBToLinear(); l.position.set(x, y, z); l.k = k; m.add(l); rooms.push(l); }
    },
    tick(L, dt, t, tall) { const k = L.g.scale.x, cosy = clamp((s.T - 6) / 14, .25, 1); for (const l of rooms) { l.intensity = l.k * k * k * cosy * (1 - .8 * camU.value); l.distance = 5 * k; } snow.material.uniforms.h.value = tall; }
  });
}
