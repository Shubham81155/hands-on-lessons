/* The last slide: a coal power station feeding a small city through one evening, 16:00 to 24:00 in 70 seconds.
   Books, in MW and MWh: fuel heat = electric power + waste heat + change in stored steam energy. The boiler and its
   steam store hold saturated water, so stored energy sets temperature and temperature sets pressure (Antoine). The
   turbine turns 72% of the Carnot limit into electricity; the condenser runs warmer than the river by heat over flow. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, some } = Deck;
  const N = Math.random, LONG = 70, HOURS = 8, HPS = HOURS / LONG;                          // s, h, hours each second
  const FUEL = 390, STEAM = 330, STORE = 1.05, PMAX = 120, PUMP = 6, BUNKER = 2700, FLUE = .1, REAL = .72;   // MW, MW at 80 bar, MWh/K, bar, MW, MWh
  const tsat = bar => 1810.94 / (8.14019 - Math.log10(bar * 750.062)) - 244.485;           // °C
  const psat = T => 10 ** (8.14019 - 1810.94 / (T + 244.485)) / 750.062;                   // bar
  const TMAX = tsat(PMAX), STEPS = [[0, 42], [1, 58], [2, 74], [3.1, 78], [3.45, 106], [4.6, 104], [5, 80], [5.9, 78], [6.2, 98], [6.8, 94], [7.2, 68], [8, 52]];   // hour, MW
  function need(h) { let i = 1; while (i < STEPS.length - 1 && h > STEPS[i][0]) i++; const [a, x] = STEPS[i - 1], [b, y] = STEPS[i], k = clamp((h - a) / (b - a)); return lerp(x, y, k * k * (3 - 2 * k)); }
  const riverAt = h => 13 + 14 * clamp((h - 5) / .5);
  // want: the three controls, 0 to 1. on: what the plant has got round to.
  const S = { want: { f: .3, v: .4, c: .4 }, on: { f: 0, v: 0, c: 0 } };
  function fresh() {
    Object.assign(S.on, S.want);
    Object.assign(S, { h: 0, T: tsat(80), P: 80, run: false, end: false, coal: BUNKER, burnt: 0, made: 0, waste: 0, asked: 0, given: 0, E0: 0, river: 13, over: 0, trip: 0, trips: 0, out: 0, heatIn: 0, dump: 0, blow: 0, eff: 0, carnot: 0, Tc: 40, need: need(0), ratio: 1 });
  }
  function advance(dt) {
    const n = 4, s = dt / n, dh = s * HPS;
    for (let i = 0; i < n; i++) {
      const o = S.on, w = S.want;
      o.f += (w.f - o.f) * Math.min(1, s / 1.6); o.v += ((S.trip > 0 ? 0 : w.v) - o.v) * Math.min(1, s / .35); o.c += (w.c - o.c) * Math.min(1, s / .6);
      const Qf = S.coal > 0 ? o.f * FUEL : 0, Qs = o.v * STEAM * S.P / 80;
      S.river = S.run ? riverAt(S.h) : 13; S.need = need(S.h);
      const cool = 1.5 + 15 * o.c, K = S.T + 273.15;
      // Condenser temperature and efficiency settle together.
      S.Tc += (Math.min(105, S.river + Qs * (1 - S.eff) / cool) - S.Tc) * Math.min(1, s / .5);
      S.carnot = 1 - (S.Tc + 273.15) / K; S.limit = 1 - (S.river + 273.15) / K; S.eff = Math.max(0, REAL * S.carnot);
      const gross = Qs * S.eff, pump = PUMP * o.c * o.c;
      S.out = Math.max(0, gross - pump); S.heatIn = Qf;
      S.blow = clamp((S.P - PMAX) / 3) * 420;                                               // safety valve
      const net = Qf * (1 - FLUE) - Qs - S.blow;
      S.T = clamp(S.T + net * dh / STORE, 101, 340); S.P = psat(S.T);
      S.dump = Qf * FLUE + Qs - S.out + S.blow;                                             // everything that is not electricity
      S.ratio = clamp(S.out / S.need);
      if (!S.run) continue;
      S.h += dh; S.burnt += Qf * dh; S.coal = Math.max(0, BUNKER - S.burnt); S.made += S.out * dh; S.waste += S.dump * dh;
      S.asked += S.need * dh; S.given += Math.min(S.out, S.need) * dh;
      S.over = S.out > S.need * 1.3 ? S.over + s : Math.max(0, S.over - s * 2);
      if (S.trip > 0) S.trip -= s; else if (S.over > 2) { S.trip = 3; S.over = 0; S.trips++; }
      if (S.h >= HOURS) { S.run = false; S.end = true; break; }
    }
  }
  const lit = () => S.asked ? S.given / S.asked : 1;
  const stars = () => lit() >= .95 ? (lit() >= .98 && S.burnt <= 2250 ? 3 : 2) : lit() >= .8 ? 1 : 0;
  const points = () => Math.round(1000 * lit() + (lit() >= .8 ? Math.max(0, BUNKER - S.burnt) / 4 : 0));

  // --- The place. Plant and city are two pieces of ground: side by side when the screen is wide, stacked when it is tall. ---
  const HALF = [9.6, 7.2], TAU = Math.PI * 2, LEVER = [-9.75, .55, 3.4], STEAMW = [-2.75, 6.75, 1.0], COOLW = [.1, 1.45, 3.75], ARC = .8, AX = 3.15;
  let plant, city, sky, fire, rotor, wheels = {}, lever, needle, drumWater, drumTop, coals, coalMat, glow, heap, belt, bubbles, puffs, plugs, sparks, wires = [], river = [], outPipe, blocks, lamps, halos = [], tall = null;
  let grip = null, from = 0, was = 0, spin = 0, angle = 0, soon = 0, ended = false, tripped = false, dark = 0, sliders = {}, beat = 0;
  const level = new Float32Array(6).fill(1), trace = new Float32Array(281), tagA = { el: $('w-t1'), at: new THREE.Vector3() }, tagB = { el: $('w-t2'), at: new THREE.Vector3() };
  const dum = new THREE.Object3D();
  let seed = 11; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647;              // the same city every time

  const canvas = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };
  const V2 = p => new THREE.Vector2(...p), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const lathe = (pts, a = 0, b = TAU, seg = 72) => new THREE.LatheGeometry(pts.map(V2), seg, a, b);
  const shape = pts => new THREE.Shape(pts.map(V2));
  const slab = (s, d, b = .04) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 20 });
  const box = (w, h, d, b = .05) => { const g = slab(shape([[-w / 2 + b, -h / 2 + b], [w / 2 - b, -h / 2 + b], [w / 2 - b, h / 2 - b], [-w / 2 + b, h / 2 - b]]), d - 2 * b, b); g.translate(0, 0, -d / 2 + b); return g; };
  const lieX = m => { m.rotation.z = Math.PI / 2; return m; }, faceZ = m => { m.rotation.x = Math.PI / 2; return m; };
  const tube = (g, pts, r, mat, n = 48) => part(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p => V3(...p)), false, 'catmullrom', .12), n, r, 16), mat);
  // Many thin bars as one mesh: [x0,y0,z0,x1,y1,z1,r].
  function bars(g, list, mat) {
    const m = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 6), mat, list.length), a = V3(), up = V3(0, 1, 0);
    list.forEach(([x, y, z, X, Y, Z, r], i) => { a.set(X - x, Y - y, Z - z); const l = a.length(); dum.position.set((x + X) / 2, (y + Y) / 2, (z + Z) / 2); dum.quaternion.setFromUnitVectors(up, a.normalize()); dum.scale.set(r, l, r); dum.updateMatrix(); m.setMatrixAt(i, dum.matrix); });
    dum.quaternion.identity(); dum.scale.set(1, 1, 1); m.castShadow = true; m.frustumCulled = false; g.add(m); return m;
  }
  const many = (g, geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; g.add(m); return m; };
  const put3 = (m, i, x, y, z, s, sy = s, sz = s) => { const a = m.instanceMatrix.array, o = i * 16; a[o] = s; a[o + 5] = sy; a[o + 10] = sz; a[o + 15] = 1; a[o + 12] = x; a[o + 13] = y; a[o + 14] = z; };

  function wheel(g, [x, y, z], mats) {
    const w = new THREE.Group(); w.position.set(x, y, z); g.add(w);
    part(w, new THREE.TorusGeometry(.78, .1, 12, 48), mats.red); faceZ(part(w, rod(.2, .24, 24), mats.red)); faceZ(part(w, new THREE.CylinderGeometry(.11, .11, .34, 6), mats.brass));
    for (let i = 0; i < 5; i++) { const s = part(w, rod(.055, .66, 10), mats.red); s.position.set(-Math.sin(i * TAU / 5) * .45, Math.cos(i * TAU / 5) * .45, 0); s.rotation.z = i * TAU / 5; }
    part(w, new THREE.SphereGeometry(.12, 14, 10), mats.white, 0, .78, .06);
    return w;
  }
  const dialAt = P => lerp(-2.25, 2.25, clamp(P / 150, 0, 1.02));

  const waterMat = off => new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, warm: { value: 0 }, off: { value: off }, hot: { value: 0 } },
    vertexShader: 'varying vec3 p;varying vec3 n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `uniform float t,warm,off,hot;varying vec3 p,n;
      float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
      float v(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
      void main(){
        if(n.y<.5){gl_FragColor=vec4(mix(vec3(.02,.07,.11),vec3(.05,.17,.24),smoothstep(-.8,0.,p.y)),1.);return;}
        vec2 q=vec2((p.x+off)*.8-t*.8,p.z*2.6);float a=v(q+v(q*1.7+t*.3)*.8),b=v(q*2.7+vec2(-t*.9,t*.2));
        vec3 c=mix(vec3(.04,.14,.22),vec3(.16,.33,.42),a);c+=vec3(1.,.55,.32)*smoothstep(.62,.9,a*.6+b*.5)*.55;
        float w=warm*smoothstep(1.4,2.6,p.x+off)*exp(-max(p.x+off-2.,0.)*.12)*smoothstep(1.5,.2,abs(p.z-5.1)-b*.6);
        c=mix(c,vec3(.85,.42,.2),w*.55);c=mix(c,vec3(.5,.36,.24),hot*.28);
        gl_FragColor=vec4(c,1.);}`
  });

  function buildPlant(g) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xe9ecf0, metalness: .8, roughness: .28, envMap: Deck.env, envMapIntensity: 1.4 }), dark = metal(0x5c5e64, .45), brass = metal(0xe0aa4c, .24), copper = metal(0xe08350, .28);
    const red = paint(0xc4281c, .35), white = paint(0xf4efe4, .4), teal = paint(0x1c7a78, .35), black = paint(0x1d1f23, .5), blue = paint(0x2f74b8, .35), mats = { red, brass, white };
    const concrete = new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: .9, side: THREE.DoubleSide }), grass = new THREE.MeshStandardMaterial({ color: 0x46603a, roughness: 1 });
    const bricks = canvas(256, 256, (c, w, h) => { c.fillStyle = '#9b8c80'; c.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = -1; x < 4; x++) { const k = N(); c.fillStyle = `rgb(${140 + k * 45 | 0},${62 + k * 26 | 0},${44 + k * 18 | 0})`; c.fillRect(x * 64 + (y % 2) * 32 + 2, y * 32 + 2, 60, 28); } });
    bricks.wrapS = bricks.wrapT = THREE.RepeatWrapping; bricks.repeat.set(.55, .55);
    const brick = new THREE.MeshStandardMaterial({ map: bricks, roughness: .9 });

    // Ground, pad, river
    part(g, new THREE.BoxGeometry(22, .8, 11.4), grass, -1.1, -.4, -1.3); part(g, new THREE.BoxGeometry(20.6, .1, 9), concrete, -1.2, .02, -.6); part(g, box(22, .5, .3), concrete, -1.1, -.12, 4.5);
    const w1 = waterMat(0); river.push(w1); const rg = new THREE.BoxGeometry(22, .7, 2.6); rg.translate(-1.1, -.62, 5.75); const rm = new THREE.Mesh(rg, w1); g.add(rm);

    // Furnace: brick, open at the front
    const front = shape([[-8.9, .05], [-3.9, .05], [-3.9, 3.3], [-8.9, 3.3]]), hole = new THREE.Path(); hole.moveTo(-8.1, .75); hole.lineTo(-4.7, .75); hole.lineTo(-4.7, 1.75); hole.absellipse(-6.4, 1.75, 1.7, 1.0, 0, Math.PI, false); hole.closePath(); front.holes.push(hole);
    part(g, slab(front, .4, .03), brick, 0, 0, 1.5); part(g, slab(shape([[-8.9, .05], [-3.9, .05], [-3.9, 3.3], [-8.9, 3.3]]), .3, .03), brick, 0, 0, -1.9);
    for (const x of [-8.9, -4.2]) { const m = part(g, slab(shape([[-1.6, .05], [1.5, .05], [1.5, 3.3], [-1.6, 3.3]]), .3, 0), brick, x, 0, 0); m.rotation.y = Math.PI / 2; m.position.z = 0; }
    part(g, box(5.4, .28, 4.2), dark, -6.4, 3.42, 0); part(g, box(5.3, .25, 4.1), concrete, -6.4, .12, 0);
    glow = new THREE.MeshBasicMaterial({ color: 0x401004 }); part(g, new THREE.PlaneGeometry(4.6, 3), glow, -6.4, 1.8, -1.55).castShadow = false;
    const arch = new THREE.EllipseCurve(-6.4, 1.75, 1.78, 1.08, 0, Math.PI), rim = [[-4.62, .72, 1.95], [-4.62, 1.2, 1.95], ...arch.getPoints(24).map(p => [p.x, p.y, 1.95]), [-8.18, 1.2, 1.95], [-8.18, .72, 1.95]];
    tube(g, rim, .1, dark, 90); bars(g, Array.from({ length: 13 }, (_, i) => [-8.05 + i * .275, .8, -1.4, -8.05 + i * .275, .8, 1.6, .05]), dark);
    coalMat = new THREE.MeshStandardMaterial({ color: 0x26211f, roughness: .8, flatShading: true, emissive: 0xff4a08, emissiveIntensity: .2 });
    const lump = new THREE.DodecahedronGeometry(1, 0);
    coals = many(g, lump, coalMat, 90); for (let i = 0; i < 90; i++) { dum.position.set(-6.4 + (R() - .5) * 3.2, .93 + R() * .14, (R() - .5) * 2.7); dum.rotation.set(R() * 6, R() * 6, 0); dum.scale.setScalar(.12 + R() * .11); dum.updateMatrix(); coals.setMatrixAt(i, dum.matrix); }

    // Coal store and belt
    const coal = new THREE.MeshStandardMaterial({ color: 0x24262b, roughness: .55, flatShading: true });
    part(g, box(2.5, .8, .16), concrete, -10.6, .45, 2.1); part(g, box(2.5, 1.5, .16), concrete, -10.6, .8, -1.9); part(g, box(.16, 1.3, 4), concrete, -11.8, .7, .1);
    heap = many(new THREE.Group(), lump, coal, 170); g.add(heap.parent); heap.parent.position.set(-10.55, .08, .1); heap.castShadow = true;
    for (let i = 0; i < 170; i++) { const a = R() * TAU, q = Math.sqrt(R()), y = (1 - q) * 1.5 * (.75 + R() * .3); dum.position.set(Math.cos(a) * q * 1.08, y + .05, Math.sin(a) * q * 1.75); dum.rotation.set(R() * 6, R() * 6, 0); dum.scale.setScalar(.16 + R() * .14); dum.updateMatrix(); heap.setMatrixAt(i, dum.matrix); }
    dum.rotation.set(0, 0, 0); dum.scale.set(1, 1, 1);
    const bb = part(g, box(2.7, .14, .8), black, -9.75, 2.1, -.9); bb.rotation.z = .72; bars(g, [[-10.6, 1.35, -.5, -8.8, 2.93, -.5, .06], [-10.6, 1.35, -1.3, -8.8, 2.93, -1.3, .06], [-10.3, 0, -.5, -10.3, 1.55, -.5, .06], [-9.5, 0, -.5, -9.5, 2.3, -.5, .06]], steel);
    belt = many(g, lump, coal, 12);

    // Chimney
    part(g, lathe([[.85, 0], [.62, 2.6], [.5, 9.2], [.6, 9.25], [.6, 9.5], [.4, 9.5], [.4, 8]], 0, TAU, 36), brick, -8.3, 0, -3.4).material = new THREE.MeshStandardMaterial({ color: 0xa9634b, roughness: .9 });
    for (const y of [6.6, 7.8]) part(g, lathe([[.565 - (y - 6.6) * .02, 0], [.545 - (y - 6.6) * .02, .6]], 0, TAU, 36), white, -8.3, y, -3.4).scale.set(1.03, 1, 1.03);

    // Boiler drum, cut open at the front
    const DY = 5.1, DX = -6.4, L = 2.35, open = .8, mid = .12, ends = [[0, L + .5], [.5, L + .44], [.95, L + .24], [1.2, L]];
    const shell = [[1.12, -1.75], [1.25, -1.75], [1.25, 1.75], [1.12, 1.75], [1.12, -1.75]], D = new THREE.Group(); D.position.set(DX, DY, 0); g.add(D);
    lieX(part(D, lathe(shell, mid + open, TAU - 2 * open), steel));
    for (const s of [-1, 1]) { lieX(part(D, lathe(ends.map(([r, y]) => [r, (y) * s])), steel)).material.side = THREE.DoubleSide; lieX(part(D, lathe([[1.12, 1.7 * s], [1.27, 1.7 * s], [1.27, (L + .02) * s], [1.12, (L + .02) * s]]), steel)); lieX(part(D, ring(1.2, 1.36, .16), dark, s * 1.72)); lieX(part(D, ring(1.2, 1.36, .12), dark, s * 2.2)); }
    for (const s of [-1, 1]) { const a = mid + open * s, m = part(D, new THREE.BoxGeometry(3.5, .06, .2), red, 0, Math.sin(a) * 1.18, Math.cos(a) * 1.18); m.rotation.x = -a; }
    const pane = lieX(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3.45, 32, 1, true, mid - open, open * 2), Deck.glassMat())); pane.renderOrder = 4; D.add(pane);
    drumWater = new THREE.Mesh(new THREE.CylinderGeometry(1.09, 1.09, 3.6, 40, 1, false, 0, Math.PI), new THREE.MeshStandardMaterial({ color: 0x58b4e6, roughness: .12, envMap: Deck.env, envMapIntensity: .8, transparent: true, opacity: .55, depthWrite: false }));
    // The half cylinder's flat side is its water line.
    drumWater.rotation.set(0, 0, Math.PI / 2); drumWater.rotation.order = 'XYZ'; const hold = new THREE.Group(); hold.add(drumWater); hold.rotation.x = Math.PI / 2; D.add(hold); drumWater.renderOrder = 1;
    drumTop = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.16, 40, 8), new THREE.MeshStandardMaterial({ color: 0xa8def8, roughness: .1, envMap: Deck.env, envMapIntensity: 1.2, transparent: true, opacity: .6, side: THREE.DoubleSide, depthWrite: false })); drumTop.rotation.x = -Math.PI / 2; drumTop.position.y = .02; drumTop.renderOrder = 2; D.add(drumTop);
    bubbles = many(D, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .05, envMap: Deck.env, transparent: true, opacity: .75, depthWrite: false }), 60); bubbles.renderOrder = 3;
    for (let i = 0; i < 9; i++) { const x = -8.2 + i * .45; tube(g, [[x, 3.5, .75], [x, 3.8, .85], [x, 4.15, .7]], .075, copper, 10); tube(g, [[x, 3.5, -.75], [x, 4.15, -.7]], .075, copper, 6); }
    for (const x of [-8.45, -4.35]) { const s = part(g, slab(shape([[-1.2, 3.5], [1.2, 3.5], [1.0, 4.5], [-1.0, 4.5]]), .2), dark, x - .1, 0, 0); s.rotation.y = Math.PI / 2; }
    // Safety valve and gauge
    part(D, rod(.14, .7, 18), brass, -.5, 1.5, 0); part(D, lathe([[.2, 0], [.3, .05], [.3, .3], [.17, .42], [.17, .7], [0, .74]], 0, TAU, 24), brass, -.5, 1.75, 0);
    part(D, rod(.09, .7, 16), brass, -1.75, 1.5, .4);
    const dial = new THREE.Group(); dial.position.set(-1.75, 2.35, .5); dial.rotation.y = .16; D.add(dial); faceZ(part(dial, rod(.78, .24, 48), steel, 0, 0, -.06)); faceZ(part(dial, ring(.69, .82, .18, 56), steel, 0, 0, .08));
    part(dial, new THREE.CircleGeometry(.71, 40), new THREE.MeshBasicMaterial({ map: canvas(256, 256, c => {
      c.fillStyle = '#f6f2e6'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); const arc = (a, b, k) => { c.strokeStyle = k; c.lineWidth = 17; c.beginPath(); c.arc(0, 0, 98, dialAt(a) - Math.PI / 2, dialAt(b) - Math.PI / 2); c.stroke(); };
      arc(0, 60, '#c9c4b4'); arc(60, 105, '#4f9d63'); arc(105, PMAX, '#e0a02c'); arc(PMAX, 150, '#c92a1e'); c.fillStyle = c.strokeStyle = '#1c1013'; c.lineWidth = 5; c.font = '700 34px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let p = 0; p <= 150; p += 25) { const a = dialAt(p), s = Math.sin(a), k = -Math.cos(a); c.beginPath(); c.moveTo(s * 88, k * 88); c.lineTo(s * 110, k * 110); c.stroke(); if (p % 50 === 0) c.fillText(p, s * 62, k * 62); } c.font = '700 28px Arial'; c.fillText('bar', 0, 86); }) }), 0, 0, .08).castShadow = false;
    needle = new THREE.Group(); needle.position.z = .12; dial.add(needle); part(needle, slab(shape([[-.04, -.16], [.04, -.16], [.014, .54], [-.014, .54]]), .01, .004), red); faceZ(part(needle, rod(.08, .06, 16), black));

    // Steam main with its wheel, then a glass section
    tube(g, [[-5.0, 6.2, 0], [-5.0, 6.75, 0], [-4.7, 7.05, 0], [-3.4, 7.05, 0]], .27, steel, 40); tube(g, [[-3.6, 7.05, 0], [-2, 7.05, 0], [-1.6, 6.75, 0], [-1.6, 6.3, 0]], .27, steel, 40);
    for (const x of [-3.75, -2.0]) lieX(part(g, ring(.24, .42, .14, 40), dark, x, 7.05, 0));
    part(g, new THREE.SphereGeometry(.46, 28, 20), dark, STEAMW[0], 7.0, 0); const st = part(g, rod(.09, .9, 14), brass, STEAMW[0], 6.9, .5); st.rotation.x = Math.PI / 2 + .1;
    for (const y of [6.25, 4.35]) part(g, ring(.24, .42, .14, 40), dark, -1.6, y, 0);
    const gl = new THREE.Mesh(new THREE.CylinderGeometry(.27, .27, 1.8, 28, 1, true), Deck.glassMat()); gl.position.set(-1.6, 5.3, 0); gl.renderOrder = 4; g.add(gl);
    puffs = many(g, new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false }), 14); puffs.renderOrder = 3;
    tube(g, [[-1.6, 4.4, 0], [-1.6, 3.9, 0]], .27, steel, 6);

    // Turbine: casing cut open, six bladed wheels growing towards the low-pressure end
    const T = new THREE.Group(); T.position.set(0, AX, 0); g.add(T); const wide = 1.08, tm = .15, cone = [[.98, -2.3], [1.14, -2.35], [1.3, -1.4], [2.02, 1.55], [2.05, 2.05], [1.9, 2.05], [1.87, 1.6], [1.16, -1.4], [.98, -2.3]];
    const cased = lathe(cone.map(([r, y]) => [r, -y]).reverse(), tm + wide, TAU - wide * 2); lieX(part(T, cased, teal));
    for (const s of [-1, 1]) { const a = tm + wide * s, m = part(T, slab(shape([[-2.33, .97], [-1.4, 1.14], [1.6, 1.85], [2.06, 1.88], [2.06, 2.08], [1.55, 2.06], [-1.4, 1.33], [-2.36, 1.16]]), .05, .015), red); m.rotation.x = Math.PI / 2 - a; }
    lieX(part(T, ring(.2, 1.05, .16), teal, -2.35)); lieX(part(T, ring(.2, 1.98, .16), teal, 2.1)); for (const x of [-2.6, 2.32]) lieX(part(T, ring(.17, .42, .36, 36), brass, x));
    rotor = new THREE.Group(); T.add(rotor); lieX(part(rotor, rod(.16, 9.4, 28), steel, 1.9)); lieX(part(rotor, new THREE.CylinderGeometry(.62, .4, 4.1, 36), steel, -.1));
    const spots = []; for (let k = 0; k < 6; k++) { const x = -1.85 + k * .72, r = [.92, 1.05, 1.18, 1.34, 1.51, 1.68][k]; lieX(part(rotor, ring(.3, .55 + k * .05, .3, 48), dark, x)); lieX(part(rotor, ring(r - .05, r, .2, 60), brass, x)); const n = 22 + k * 3; for (let i = 0; i < n; i++) spots.push([x, i / n * TAU, .5 + k * .05, r - .03]); }
    const blade = new THREE.InstancedMesh(new THREE.BoxGeometry(.24, 1, .035), steel, spots.length); spots.forEach(([x, a, r0, r1], i) => { const m = (r0 + r1) / 2; dum.position.set(x, Math.cos(a) * m, Math.sin(a) * m); dum.rotation.set(a, 0, 0); dum.rotateY(.6); dum.scale.set(1, r1 - r0, 1); dum.updateMatrix(); blade.setMatrixAt(i, dum.matrix); }); dum.rotation.set(0, 0, 0); dum.scale.set(1, 1, 1); blade.frustumCulled = false; rotor.add(blade);

    // Condenser below, and its water
    const cd = part(g, box(3.6, 1.15, 2.7, .12), blue, .55, .68, 0); cd.castShadow = true; part(g, box(1.5, .7, 1.7, .08), teal, 1.2, 1.4, -.1); part(g, box(.5, 1.9, 1.8), dark, -2.45, 1.0, 0);
    for (let i = 0; i < 5; i++) part(g, new THREE.BoxGeometry(.09, 1.17, 2.8), dark, -.9 + i * .72, .69, 0);
    tube(g, [[COOLW[0], .75, 1.3], [COOLW[0], .75, 4.3], [COOLW[0], .45, 4.75], [COOLW[0], -.6, 4.85]], .23, paint(0x58b0ea, .35)); outPipe = new THREE.MeshStandardMaterial({ color: 0xffa060, roughness: .35, envMap: Deck.env, envMapIntensity: .6 });
    tube(g, [[1.9, .75, 1.3], [1.9, .75, 4.3], [1.9, .5, 4.8], [1.9, .1, 5.0]], .23, outPipe); for (const x of [COOLW[0], 1.9]) for (const z of [1.45, 4.0]) faceZ(part(g, ring(.2, .34, .12, 32), dark, x, .75, z));
    part(g, new THREE.SphereGeometry(.36, 24, 16), dark, COOLW[0], .75, 3.35); const cs = part(g, rod(.08, .85, 14), brass, COOLW[0], 1.12, 3.5); cs.rotation.x = .3;

    // Generator: ribbed frame with a window onto the copper
    const G = new THREE.Group(); G.position.set(4.7, AX, 0); g.add(G); const gw = .78;
    lieX(part(G, lathe([[1.2, -1.4], [1.38, -1.4], [1.38, 1.4], [1.2, 1.4], [1.2, -1.4]], tm + gw, TAU - gw * 2), teal)); for (const s of [-1, 1]) { const a = tm + gw * s, m = part(G, new THREE.BoxGeometry(2.8, .05, .22), red, 0, Math.sin(a) * 1.28, Math.cos(a) * 1.28); m.rotation.x = -a; }
    for (let i = 0; i < 7; i++) lieX(part(G, lathe([[1.36, -.04], [1.52, -.04], [1.52, .04], [1.36, .04]], tm + gw, TAU - gw * 2), teal, -1.2 + i * .4));
    for (const s of [-1, 1]) { lieX(part(G, lathe([[.2, .5 * s], [.7, .46 * s], [1.2, .22 * s], [1.42, 0], [1.42, -.12 * s], [1.2, -.12 * s]]), dark, s * -1.45)); }
    const coil = []; for (let i = 0; i < 36; i++) { const a = i / 36 * TAU; coil.push([-1.3, Math.sin(a) * 1.12, Math.cos(a) * 1.12, 1.3, Math.sin(a) * 1.12, Math.cos(a) * 1.12, .055]); } bars(G, coil.filter(c => c[2] < .72), copper);
    const rot = []; for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; rot.push([3.5, Math.sin(a) * .74, Math.cos(a) * .74, 5.9, Math.sin(a) * .74, Math.cos(a) * .74, .06]); } bars(rotor, rot, copper); lieX(part(rotor, rod(.72, 2.5, 40), dark, 4.7));
    lieX(part(rotor, ring(.15, .4, .3, 36), red, 2.85)); part(rotor, new THREE.BoxGeometry(.32, .12, .1), white, 2.85, .38, 0);
    part(g, box(3.4, 1.7, 2.4), concrete, 4.7, .9, 0); part(g, box(1.6, .5, .9), dark, 5.2, AX + 1.6, -.2);
    for (let i = 0; i < 3; i++) { part(g, lathe([[.05, 0], [.17, .02], [.08, .1], [.17, .18], [.08, .26], [.15, .34], [.06, .42], [.06, .6], [0, .6]], 0, TAU, 20), white, 4.75 + i * .45, AX + 1.85, -.2); }

    // Cooling tower
    const hyper = []; for (let i = 0; i <= 24; i++) { const y = i / 24 * 6.4; hyper.push([1.3 * Math.sqrt(1 + ((y - 4.9) / 3.7) ** 2), y + .5]); } for (let i = 24; i >= 20; i--) hyper.push([hyper[i][0] - .1, hyper[i][1]]);
    const tw = part(g, lathe(hyper, 0, TAU, 64), new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: .85, side: THREE.DoubleSide }), 7.6, 0, -3.3); tw.receiveShadow = false;
    bars(g, Array.from({ length: 28 }, (_, i) => { const a = i / 14 * Math.PI, b = a + (i % 2 ? .2 : -.2); return [7.6 + Math.cos(a) * 2.25, 0, -3.3 + Math.sin(a) * 2.25, 7.6 + Math.cos(b) * 2.12, .6, -3.3 + Math.sin(b) * 2.12, .05]; }), concrete);

    // Coal lever on its quadrant
    part(g, box(1.7, .5, .8), dark, LEVER[0], .28, LEVER[2]);
    const q = new THREE.Shape(); q.absarc(0, 0, 1.12, Math.PI / 2 - ARC - .12, Math.PI / 2 + ARC + .12); q.absarc(0, 0, .92, Math.PI / 2 + ARC + .12, Math.PI / 2 - ARC - .12, true); q.closePath();
    for (const z of [-.2, .14]) part(g, slab(q, .05, .015), brass, LEVER[0], LEVER[1], LEVER[2] + z);
    lever = new THREE.Group(); lever.position.set(...LEVER); g.add(lever); part(lever, rod(.075, 1.7, 16), steel, 0, .85, 0); part(lever, new THREE.CapsuleGeometry(.15, .5, 6, 16), red, 0, 1.85, 0); faceZ(part(lever, rod(.16, .6, 20), brass));
    wheels.v = wheel(g, STEAMW, mats); wheels.c = wheel(g, COOLW, mats); wheels.c.rotation.x = -.15;
  }

  // --- City: six districts, three across and two deep ---
  function buildCity(g) {
    const ground = new THREE.MeshStandardMaterial({ color: 0x3c4a3c, roughness: 1 }), road = new THREE.MeshStandardMaterial({ color: 0x4a4b52, roughness: .9 }), pole = paint(0x2b2e34, .5), roof = new THREE.MeshStandardMaterial({ color: 0x7c3b2c, roughness: .8 }), slate = new THREE.MeshStandardMaterial({ color: 0x4d5562, roughness: .7 });
    part(g, new THREE.BoxGeometry(14.4, .8, 11.4), ground, 0, -.4, -1.3); part(g, new THREE.BoxGeometry(14.4, .5, .3), new THREE.MeshStandardMaterial({ color: 0x9a978f, roughness: .9 }), 0, -.12, 4.5);
    const w2 = waterMat(18.1); river.push(w2); const rg = new THREE.BoxGeometry(14.4, .7, 2.6); rg.translate(0, -.62, 5.75); g.add(new THREE.Mesh(rg, w2));
    for (const x of [-2.4, 2.4]) part(g, new THREE.BoxGeometry(.7, .03, 11), road, x, .02, -1.3); for (const z of [-1.7, 3.55]) part(g, new THREE.BoxGeometry(14.2, .03, .7), road, 0, .025, z);
    const B = [], houses = [], trees = [], lampAt = [], extras = [];
    for (let d = 0; d < 6; d++) {
      const cx = (d % 3 - 1) * 4.75, back = d < 3, z0 = back ? -4.4 : .9;
      if (back) for (let i = 0; i < 6; i++) { const w = .95 + R() * .45, dd = .95 + R() * .4, hgt = (i < 3 ? 3.2 : 2.1) + R() * 2.4 * (d === 1 ? 1.35 : .85), x = cx + (i % 3 - 1) * 1.38 + (R() - .5) * .15, z = z0 + (i < 3 ? -.9 : .95); B.push([x, z, w, hgt, dd, d]); if (R() < .5) { const k = .6 + R() * .5; B.push([x, z, w * .62, hgt + k, dd * .62, d]); } extras.push([x, z, hgt, w]); }
      else for (let i = 0; i < 8; i++) { const x = cx + (i % 4 - 1.5) * 1.08, z = z0 + (i < 4 ? -1.05 : 1.0); if (i < 4 && R() < .55) { const w = .8 + R() * .12; B.push([x, z, w, 1.3 + R() * 1.2, .9, d]); } else { const w = .74 + R() * .12, q = .62 + R() * .3; B.push([x, z, w, q, .85, d]); houses.push([x, z, w, q]); } }
      for (let i = 0; i < 5; i++) trees.push([cx - 1.9 + i * .95 + (R() - .5) * .3, back ? -2.35 : 3.02, .2 + R() * .14]);
      for (let i = 0; i < 4; i++) lampAt.push([cx - 1.8 + i * 1.2, back ? -1.3 : 3.95, d]);
      const h = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6), new THREE.MeshBasicMaterial({ map: halo(), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); h.rotation.x = -Math.PI / 2; h.position.set(cx, .06, z0); g.add(h); halos.push(h.material);
    }
    const geo = new THREE.InstancedBufferGeometry(), b0 = new THREE.BoxGeometry(1, 1, 1); b0.translate(0, .5, 0); geo.index = b0.index; geo.setAttribute('position', b0.attributes.position); geo.setAttribute('normal', b0.attributes.normal);
    const at = new Float32Array(B.length * 4), sz = new Float32Array(B.length * 4); B.forEach(([x, z, w, h, d, k], i) => { at.set([x, z, k, R()], i * 4); sz.set([w, h, d, R()], i * 4); });
    geo.setAttribute('at', new THREE.InstancedBufferAttribute(at, 4)); geo.setAttribute('sz', new THREE.InstancedBufferAttribute(sz, 4)); geo.instanceCount = B.length;
    blocks = new THREE.ShaderMaterial({
      uniforms: { lv: { value: level }, t: { value: 0 }, night: { value: 0 } },
      vertexShader: `attribute vec4 at,sz;varying vec3 p,n,s;varying vec2 k;varying float hue;uniform float lv[6];varying float on;
        void main(){p=position*sz.xyz;n=normal;s=sz.xyz;k=vec2(at.w,at.z);hue=sz.w;int d=int(at.z+.5);on=0.;for(int i=0;i<6;i++)if(i==d)on=lv[i];
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p+vec3(at.x,0.,at.y),1.);}`,
      fragmentShader: `varying vec3 p,n,s;varying vec2 k;varying float hue,on;uniform float t,night;
        float h(vec3 q){q=fract(q*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
        void main(){
          vec3 wall=hue<.3?vec3(.62,.44,.36):hue<.55?vec3(.66,.62,.55):hue<.8?vec3(.42,.48,.58):vec3(.52,.5,.52);
          float side=n.z>.5?.62:n.x<-.5?.8:n.x>.5?.36:n.y>.5?.55:.3;                 // low sun from the left
          vec3 c=wall*side*mix(1.,.5,night)*mix(vec3(1.,.82,.76),vec3(.6,.7,1.),night)*mix(.72,1.,p.y/s.y);
          if(n.y<.5){
            float w=abs(n.x)>.5?s.z:s.x,u=(abs(n.x)>.5?p.z:p.x)+w*.5,nx=max(2.,floor(w/.23)),ny=max(1.,floor((s.y-.12)/.33));
            vec2 q=vec2(u/w*nx,(p.y-.06)/(s.y-.12)*ny),i=floor(q),f=fract(q);
            if(q.y>0.&&q.y<ny){
              vec2 a=fwidth(q)*.7,e=smoothstep(vec2(.2,.22)-a,vec2(.2,.22)+a,f)*smoothstep(vec2(.2,.2)-a,vec2(.2,.2)+a,1.-f);float m=e.x*e.y;
              float r=h(vec3(i,k.x*97.+n.x*3.+n.z*5.)+3.),o=step(r,on*.86)*step(.001,on),z=h(vec3(i.yx,k.x*31.));
              vec3 g=z<.6?vec3(1.,.76,.38):z<.88?vec3(1.,.9,.68):vec3(.74,.88,1.);
              c=mix(c,mix(vec3(.07,.1,.16),g*(.82+.3*z)*(.75+.35*f.y),o),m);
            }
          }
          gl_FragColor=vec4(c,1.);}`, extensions: { derivatives: true }
    });
    const bm = new THREE.Mesh(geo, blocks); bm.frustumCulled = false; g.add(bm);
    // Roofs, tanks, masts, trees, street lamps
    const gable = new THREE.ExtrudeGeometry(shape([[-.56, 0], [.56, 0], [0, .52]]), { depth: 1.08, bevelEnabled: false }); gable.translate(0, 0, -.54);
    const rf = many(g, gable, roof, houses.length); houses.forEach(([x, z, w, h], i) => put3(rf, i, x, h, z, w, .8, .9)); rf.castShadow = true;
    const tank = many(g, lathe([[0, 0], [.16, 0], [.16, .26], [0, .38]], 0, TAU, 14), slate, extras.length); extras.forEach(([x, z, h, w], i) => put3(tank, i, x - w * .3, h, z + .25, 1)); const mast = []; extras.forEach(([x, z, h, w], i) => { if (i % 3 === 1) mast.push([x + w * .3, h, z, x + w * .3, h + 1.3, z, .022], [x + w * .3 - .14, h + .9, z, x + w * .3 + .14, h + .9, z, .015]); }); bars(g, mast, pole);
    const tr = many(g, new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2f5a38, roughness: 1, flatShading: true }), trees.length); trees.forEach(([x, z, r], i) => put3(tr, i, x, .32 + r * .6, z, r, r * 1.25, r)); bars(g, trees.map(([x, z]) => [x, 0, z, x, .35, z, .035]), roof);
    bars(g, lampAt.flatMap(([x, z]) => [[x, 0, z, x, .82, z, .022], [x, .82, z, x + .16, .86, z, .018]]), pole);
    lamps = many(g, new THREE.SphereGeometry(.075, 10, 8), new THREE.MeshBasicMaterial(), 24); lampAt.forEach(([x, z, d], i) => { put3(lamps, i, x + .17, .84, z, 1); lamps.setColorAt(i, new THREE.Color(1, 1, 1)); }); lamps.userData.d = lampAt.map(l => l[2]);
    // Clock tower
    const cl = new THREE.Group(); cl.position.set(0, 0, 1.0); g.add(cl); const stone = new THREE.MeshStandardMaterial({ color: 0xb9a88c, roughness: .85 });
    part(cl, box(.7, 3.1, .7, .03), stone, 0, 1.55, 0); part(cl, box(.86, .16, .86, .03), stone, 0, 3.1, 0); part(cl, new THREE.ConeGeometry(.56, 1.0, 4), slate, 0, 3.68, 0).rotation.y = Math.PI / 4; faceZ(part(cl, rod(.27, .05, 32), new THREE.MeshBasicMaterial({ color: 0xffe9b0 }), 0, 2.65, .37)).castShadow = false;
    cl.userData.hand = [.2, .14].map((l, i) => { const m = part(cl, new THREE.BoxGeometry(.035, l, .02), pole, 0, 0, .41); m.geometry.translate(0, l / 2, 0); m.position.y = 2.65; return m; }); city.userData.clock = cl.userData.hand;
  }
  let haloTex = null;
  const halo = () => haloTex ??= canvas(64, 64, c => { const q = c.createRadialGradient(32, 32, 2, 32, 32, 32); q.addColorStop(0, 'rgba(255,190,96,.75)'); q.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = q; c.fillRect(0, 0, 64, 64); });

  // --- Pylons and wires for each layout ---
  const HIGH = 4.9, ARM = [[4.75, .75], [4.05, 1.0], [3.4, .8]];
  function pylon(g, mat, x, z) {
    const b = [], leg = (y, k, s) => { const r = lerp(.55, .1, y / HIGH); return [k * r, y, s * r]; }, hs = [0, 1.1, 2.1, 2.95, 3.7, 4.35, HIGH];
    for (const k of [-1, 1]) for (const s of [-1, 1]) b.push([...leg(0, k, s), ...leg(HIGH, k, s), .034]);
    for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { b.push([...leg(hs[i], -1, s), ...leg(hs[i + 1], 1, s), .02], [...leg(hs[i], 1, s), ...leg(hs[i + 1], -1, s), .02], [...leg(hs[i], s, -1), ...leg(hs[i + 1], s, 1), .02], [...leg(hs[i + 1], -1, s), ...leg(hs[i + 1], 1, s), .02]); }
    for (const [y, l] of ARM) for (const s of [-1, 1]) b.push([0, y - .1, l * s, 0, y + .12, 0, .024], [0, y - .1, l * s, 0, y - .1, 0, .03], [0, y - .1, l * s, 0, y - .32, l * s, .035]);
    const p = new THREE.Group(); p.position.set(x, 0, z); g.add(p); bars(p, b, mat); return p;
  }
  function layout(high) {
    if (tall === high) return; tall = high;
    plant.position.set(high ? 1.1 : -HALF[1] + 1.1, high ? -8.3 : -4.7, 0); city.position.set(high ? 0 : HALF[0] + 1.4, high ? 3.0 : -4.7, high ? -4.6 : 0);
    sky.position.set(0, high ? 6.6 : .6, high ? -11 : -8); sky.scale.set(high ? 27 : 44, high ? 17 : 13, 1); river[1].uniforms.off.value = 17.1;
    for (const w of wires) w.line.visible = w.high === high;
    const P = plant.position, C = city.position;
    tagA.at.set(P.x + (high ? -6 : -3.6), P.y + (high ? 9.0 : 8.3), 0); tagB.at.set(P.x + (high ? 5.2 : 7.3), P.y + (high ? 9.0 : 8.9), high ? 0 : -3.3);
  }
  function wire(root, mat) {
    for (const high of [false, true]) {
      tall = null; layout(high); const P = plant.position, C = city.position, hops = [[P.x + 5.2, P.y + AX + 2.45, P.z - .2], [P.x + 9.0, P.y, P.z + 1.6], high ? [C.x + 6.4, C.y, C.z + 3.9] : [C.x - 2.4, C.y, C.z + 4.15], high ? [C.x + 1.4, C.y, C.z + 4.15] : [C.x + 4.6, C.y, C.z + 4.15]];
      for (let k = 0; k < 3; k++) {
        const pts = [], [y, l] = ARM[k], end = j => j ? [hops[j][0], hops[j][1] + y - .32, hops[j][2] + l] : [hops[0][0] - .45 + k * .45, hops[0][1], hops[0][2]];
        for (let j = 0; j < 3; j++) { const a = end(j), b = end(j + 1), n = 16; for (let i = 0; i < n + (j === 2); i++) { const q = i / n; pts.push(V3(lerp(a[0], b[0], q), lerp(a[1], b[1], q) - 4 * q * (1 - q) * (j ? .5 : .15), lerp(a[2], b[2], q))); } }
        const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat); line.frustumCulled = false; root.add(line); wires.push({ line, pts, high });
      }
    }
    tall = null;
  }

  function build(g) {
    plant = new THREE.Group(); city = new THREE.Group(); g.add(plant, city);
    sky = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, t: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u;uniform float k,t;float h(vec2 q){q=fract(q*vec2(123.34,456.21));q+=dot(q,q+45.32);return fract(q.x*q.y);}
        float v(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(h(vec2(i,1.7)),h(vec2(i+1.,1.7)),f);}
        void main(){float hill=.2+.1*v(u.x*5.)+.035*v(u.x*17.);
          vec3 c=mix(vec3(1.,.47,.2),vec3(.55,.2,.36),smoothstep(.2,.5,u.y));c=mix(c,vec3(.16,.12,.32),smoothstep(.42,.9,u.y));c=mix(c,vec3(.05,.07,.18)+vec3(.2,.1,.1)*smoothstep(.6,.2,u.y),k*.85);
          c+=.25*(1.-k)*vec3(1.,.6,.3)*exp(-14.*distance(u*vec2(2.2,1.),vec2(1.5,.3)));
          vec2 g=u*vec2(150.,46.),i=floor(g);float s=step(.982,h(i))*smoothstep(.22,.0,length(fract(g)-.5));c+=s*smoothstep(.45,.8,u.y)*(.35+.65*k)*(.7+.3*sin(t*2.+i.x));
          c=mix(c,mix(vec3(.14,.1,.2),vec3(.04,.05,.1),k),smoothstep(hill+.006,hill-.006,u.y));
          float a=smoothstep(0.,.16,u.x)*smoothstep(1.,.84,u.x)*smoothstep(1.,.62,u.y)*smoothstep(0.,.12,u.y);gl_FragColor=vec4(c,a);}` })); sky.renderOrder = -2; sky.name = 'dusk'; g.add(sky);
    buildPlant(plant); buildCity(city); fire = new Deck.Fire(g, 430);
    const grey = metal(0xaeb4bd, .4), wireMat = new THREE.LineBasicMaterial({ color: 0xc9d2de, transparent: true, opacity: .75 }); wire(g, wireMat);
    pylon(plant, grey, 9.0, 1.6); const pa = pylon(city, grey, 0, 0), pb = pylon(city, grey, 0, 0); city.userData.pylons = [pa, pb];
    sparks = many(g, new THREE.SphereGeometry(.09, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffe27a }), 27);
  }

  // --- Words, figures and the evening's chart ---
  const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  const big = x => Math.round(x).toLocaleString('en-US'), clockAt = h => { const m = Math.floor((16 + h) * 60 + .001); return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.floor(m % 60 / 10) * 10).padStart(2, '0')}`; };
  function words() {
    if (S.end) {
      const p = Math.floor(lit() * 100), a = `Midnight. ${p}% lit on ${big(Math.ceil(S.burnt))} MWh of fuel, ${points()} points. `;
      return a + (p < 80 ? 'Too many dark homes. Start again.' : p < 95 ? 'Build pressure before each climb.' : stars() < 3 ? 'Now try it on less fuel.' : 'A perfect shift.');
    }
    if (!S.run) return 'Turn the red wheels, pull the coal lever, or use the sliders. Then start.';
    const c = clockAt(S.h) + '. ';
    if (S.coal <= 0) return c + 'The coal is gone. Only stored steam is left.';
    if (S.trip > 0) return c + 'Far too much power, so the generator cut out. It restarts in a moment.';
    if (S.out > S.need * 1.18) return c + 'More power than the city needs. Close the steam a little.';
    if (S.blow > 5) return c + 'Safety valve open, heat wasted. Burn less.';
    if (S.ratio < .95) return c + (S.P < 65 ? 'Homes going dark and pressure is low. Burn more fuel.' : 'Homes going dark. Open the steam.');
    if (S.h > 2.5 && S.h < 3.4) return c + 'Dinner time is coming. Burn more now to build pressure.';
    if (S.h > 4.9 && S.h < 5.6) return c + 'The river is warming up, so efficiency drops.';
    if (S.h > 5.6 && S.h < 6.15) return c + 'The big match ends at 22:00. Kettles will go on.';
    if (S.P < 62) return c + 'Pressure is falling. Burn more fuel.';
    if (S.Tc > 58) return c + 'The condenser is hot. More cooling water would help.';
    if (S.h > 6.9 && S.on.f > .4) return c + 'Demand is falling. Ease off the fuel.';
    return c + 'The city is lit.';
  }
  function chart() {
    const { c, w, h } = Deck.plot('w-plot'), l = 4, r = w - 4, b = h - 17, X = q => lerp(l, r, q / HOURS), Y = v => lerp(b, 4, clamp(v / 130));
    c.beginPath(); c.moveTo(l, b); for (let i = 0; i <= 80; i++) c.lineTo(X(i / 10), Y(need(i / 10))); c.lineTo(r, b); c.closePath(); c.globalAlpha = .2; c.fill(); c.globalAlpha = 1;
    c.beginPath(); for (let i = 0; i <= 80; i++) c.lineTo(X(i / 10), Y(need(i / 10))); c.stroke();
    c.font = '500 12px Archivo, Arial, sans-serif'; for (let i = 0; i <= 8; i += 2) { c.textAlign = i === 0 ? 'left' : i === 8 ? 'right' : 'center'; c.fillText(16 + i + ':00', X(i), h - 3); }
    c.textAlign = 'left'; c.fillText('needed', X(1.1), b - 6);
    c.strokeStyle = c.fillStyle = '#ffe27a'; c.lineWidth = 3; const n = Math.floor(S.h / HOURS * 280);
    if (S.run || S.end) { c.beginPath(); for (let i = 0; i <= n; i++) c.lineTo(X(i / 280 * HOURS), Y(trace[i])); c.stroke(); }
    c.beginPath(); c.arc(X(S.h), Y(S.out), 5, 0, 7); c.fill();
  }
  function readout() {
    put('w-out', Math.round(S.out) + ' MW'); put('w-need', Math.round(S.need) + ' MW'); put('w-eff', S.heatIn + S.dump > 1 ? Math.round(S.eff * 100) + '%' : '0%');
    put('w-t1', `${Math.round(S.P)} bar, ${Math.round(S.T)} °C`); put('w-t2', `${Math.round(S.dump)} MW waste heat`); put('w-say', words()); put('w-go', S.run || S.end ? 'Restart' : 'Start'); chart();
  }
  function begin() { fresh(); S.run = true; ended = tripped = false; trace.fill(0); spin = Math.max(spin, .3); Deck.sound('steel', .5); Deck.wake(LONG + 5); }

  const mine = { f: 'w-f', v: 'w-v', c: 'w-c' };
  const set = (k, v) => { v = clamp(v); sliders[k].set(v * 100); S.want[k] = v; };
  const spotOf = k => k === 'f' ? LEVER : k === 'v' ? STEAMW : COOLW;
  const turn = e => { const p = spotOf(grip), q = e.at(p[2] + plant.position.z); return grip === 'f' ? Math.atan2(q.x - p[0] - plant.position.x, Math.max(.2, q.y - p[1] - plant.position.y)) : Math.atan2(q.y - p[1] - plant.position.y, q.x - p[0] - plant.position.x); };
  Deck.scene({
    id: 'power', w: 36, h: 12.6, tilt: [.2, -.12], sim: { S, fresh, advance, need, tsat, psat, lit, stars, points },
    goal: 'Keep the city at least 80% lit until midnight.',
    more: ['Keep the city 95% lit until midnight', '98% lit on under 2,250 MWh of fuel'],
    ask: { q: 'For every 100 MW of electricity this plant makes, how much heat does it throw away?', a: ['Almost none', 'About 50 MW', 'Over 200 MW'], right: 2, why: 'Under a third of the fuel heat becomes electricity. Even a perfect engine at these temperatures would waste half.' },
    best: { show: v => v + ' points' },
    tags: [tagA, tagB],
    grab(e) {
      const P = plant.position; let best = 1.35; grip = null;
      for (const k of ['f', 'v', 'c']) { const p = spotOf(k), a = k === 'f' ? lever.rotation.z : 0, d = Math.min(Deck.toRay(e, p[0] + P.x - Math.sin(a) * 1.7, p[1] + P.y + (k === 'f' ? Math.cos(a) * 1.7 : 0), p[2] + P.z), k === 'f' ? Deck.toRay(e, p[0] + P.x - Math.sin(a), p[1] + P.y + Math.cos(a), p[2] + P.z) : 9); if (d < best) { best = d; grip = k; } }
      if (!grip) return false; from = turn(e); was = S.want[grip]; Deck.sound('tick'); return true;
    },
    drag(e) {
      if (!grip) return; const a = turn(e); let d = a - from; from = a; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU;
      was = clamp(was + (grip === 'f' ? d / (2 * ARC) : -d / 5)); if (Math.floor(was * 20) !== Math.floor(S.want[grip] * 20)) Deck.sound('tick', .6); set(grip, was);
    },
    drop() { grip = null; },
    init(g) {
      build(g);
      for (const k of ['f', 'v', 'c']) sliders[k] = Deck.range(mine[k], v => { S.want[k] = v / 100; return Math.round(v) + '%'; });
      fresh(); Deck.click('w-go', begin); layout(false);
    },
    step(dt, t) {
      const slot = tagA.el.parentNode, high = slot.clientWidth < (slot.clientHeight - 46) * 1.75; layout(high); this.w = high ? 22.5 : 37.5; this.h = high ? 20.4 : 12.8; this.tilt[1] = high ? -.06 : -.12;
      const py = city.userData.pylons; py[0].position.set(high ? 6.4 : -2.4, 0, high ? 3.9 : 4.15); py[1].position.set(high ? 1.4 : 4.6, 0, 4.15);
      if (dt) advance(dt);
      if (S.run) trace[Math.floor(S.h / HOURS * 280)] = S.out;
      if (S.trip > 0 !== tripped) { tripped = S.trip > 0; if (tripped) { Deck.sound('thud'); Deck.sound('crash', .25); } }
      if (S.end && !ended) { ended = true; const n = stars(); Deck.reveal('power'); if (n) { Deck.score('power', points()); Deck.award('power', n); Deck.sound('right'); } else Deck.sound('wrong'); }
      const P = plant.position, r = S.ratio, k = 1 - Math.exp(-dt * 5), f = S.on.f * (S.coal > 0 ? 1 : 0), flow = S.on.v * S.P / 80; let off = 0;
      // Districts at the far end lose power first.
      for (let i = 0; i < 6; i++) { const w = clamp((r + .02) * 6 - i); level[i] += (w - level[i]) * k; if (level[i] < .5) off++; }
      if (off > dark && S.run) Deck.sound('thud', .35); dark = off;
      const night = clamp((S.h - .5) / 5); blocks.uniforms.night.value = night; sky.material.uniforms.k.value = night; sky.material.uniforms.t.value = t;
      halos.forEach((m, i) => { m.opacity = level[i] * (.45 + .4 * night); }); { const a = lamps.instanceColor.array, d = lamps.userData.d; for (let i = 0; i < 24; i++) { const q = .12 + 1.1 * level[d[i]]; a[i * 3] = q; a[i * 3 + 1] = q * .84; a[i * 3 + 2] = q * .5; } lamps.instanceColor.needsUpdate = true; }
      const hand = city.userData.clock; hand[0].rotation.z = -(S.h % 1) * TAU; hand[1].rotation.z = -(16 + S.h) / 12 * TAU;
      // Machine
      spin = lerp(spin, clamp(flow * 1.1), 1 - Math.exp(-dt * 1.6)); angle += dt * spin * 11; rotor.rotation.x = -angle;
      lever.rotation.z = lerp(ARC, -ARC, S.want.f); wheels.v.rotation.z = -S.want.v * 5; wheels.c.rotation.z = -S.want.c * 5; needle.rotation.z = -dialAt(S.P);
      for (const m of river) { m.uniforms.t.value = t; m.uniforms.warm.value = clamp(S.dump / 260); m.uniforms.hot.value = clamp((S.river - 13) / 14); }
      const warm = clamp((S.Tc - 20) / 60); outPipe.color.setRGB(lerp(.35, 1, warm), lerp(.65, .4, warm), lerp(.9, .16, warm));
      coalMat.emissiveIntensity = .12 + f * (1 + .15 * Math.sin(t * 7)); glow.color.setRGB(.1 + .5 * f, .035 + .14 * f, .02 + .02 * f); heap.parent.scale.y = .12 + .88 * S.coal / BUNKER;
      beat = (beat + dt * f * .5) % 1; for (let i = 0; i < 12; i++) { const q = (i / 12 + beat) % 1; put3(belt, i, lerp(-10.6, -8.9, q), lerp(1.55, 3.05, q), -.9 + (i % 3 - 1) * .2, f > .01 || S.coal > 0 ? .13 : 0); } belt.instanceMatrix.needsUpdate = true;
      const boil = clamp(flow * .8 + S.blow / 300); for (let i = 0; i < 60; i++) { const s = i * .618 % 1, q = (t * (.7 + s) * (.35 + boil) + i * .37) % 1; put3(bubbles, i, (i / 59 - .5) * 3.3, -.95 + q * .95, .15 + s * .7 * Math.sqrt(q + .1), i / 60 < boil + .15 ? .035 + .075 * q * (.5 + s) : 0); } bubbles.instanceMatrix.needsUpdate = true; drumTop.position.y = .02 + Math.sin(t * 9) * .012 * boil;
      for (let i = 0; i < 14; i++) { const q = (i / 14 + angle * .11) % 1; put3(puffs, i, -1.6 + Math.sin(i * 5) * .07, 6.15 - q * 1.75, Math.cos(i * 3) * .07, flow > .02 ? .1 + .07 * clamp(flow) * (i % 3) / 2 : 0); } puffs.instanceMatrix.needsUpdate = true;
      { let j = 0; const s = clamp(S.out / 100); for (const w of wires) if (w.high === high) for (let i = 0; i < 9; i++, j++) { const q = ((i / 9 + t * .16) % 1) * (w.pts.length - 1), a = Math.floor(q), A = w.pts[a], B = w.pts[Math.min(a + 1, w.pts.length - 1)], m = q - a; put3(sparks, j, lerp(A.x, B.x, m), lerp(A.y, B.y, m), lerp(A.z, B.z, m), s > .02 ? .4 + .9 * s : 0); } sparks.instanceMatrix.needsUpdate = true; }
      // Fire, smoke and steam
      const X = P.x, Y = P.y, Z = P.z;
      for (let i = some(dt * 75 * f); i--;) fire.emit(0, X - 6.4 + (N() - .5) * 3, Y + .95, Z + (N() - .5) * 2.2, lerp(.3, .72, f) * (.6 + N() * .6), .4 + N() * .4, (N() - .5) * .3, .4 + N() * .5, 0);
      for (let i = some(dt * 8 * f); i--;) fire.emit(2, X - 6.4 + (N() - .5) * 3, Y + 1.1, Z + 1, .04 + N() * .03, .5 + N() * .5, (N() - .5), 1 + N(), 0);
      for (let i = some(dt * 10 * f); i--;) fire.emit(1, X - 8.3, Y + 9.6, Z - 3.4, .3 + .25 * f, 1.8 + N(), .5 + N() * .4, .7 + N() * .5, 0);
      const wet = clamp(S.dump / 260); for (let i = some(dt * 15 * wet); i--;) { const a = N() * TAU; fire.emit(4, X + 7.6 + Math.cos(a) * .7, Y + 7.0, Z - 3.3 + Math.sin(a) * .7, .6 + .35 * N(), 2 + N() * 1.2, .35 + N() * .3, .55 + N() * .5, 0); }
      for (let i = some(dt * 6 * wet); i--;) fire.emit(4, X + 1.9 + N() * 2, Y - .15, Z + 5.2 + N() * .6, .2, 1.1, .5, .35, 0);
      const jet = clamp(S.blow / 60); for (let i = some(dt * 60 * jet); i--;) fire.emit(4, X - 6.9, Y + 7.7, Z, .12, .6 + N() * .4, (N() - .5) * .9, 3.5 + N() * 2.5, (N() - .5) * .9);
      fire.step(dt, t);
      Deck.hum('fire', f * .4); Deck.hum('motor', spin * .5); Deck.hum('steam', clamp(jet * .8 + flow * .06)); 
      soon -= dt; if (soon <= 0) { soon = .1; readout(); }
    },
    heat: () => .32 + .14 * S.on.f - .12 * clamp(S.h / 8)
  });
}
