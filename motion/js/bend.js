/* Banked bend: a circular test track, r = 30 m to the lane. 1 unit = 1 m, 1,000 kg car.
   Point mass on a cone. With inward tyre grip f along the slope (|f| <= mu N):
     N = m(g cos + v2/r sin),  f = m(v2/r cos - g sin), so
     v_max2 = r g (sin + mu cos)/(cos - mu sin),  v_min2 = r g (sin - mu cos)/(cos + mu sin).
   Past the limit the tyres skid: friction only opposes the motion, so the car runs on nearly straight.
   Grip used for speeding up is not taken from the grip left for turning. Skids start in slow motion.
   The view follows the car round; once it skids the view stops turning. Uses Deck.jet (sled.js). */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck, { tex, grime, bake, tube, arrow, checker, ease, Puffs, STENCIL } = Deck.jet;
  const G = 9.81, R = 30, A = 3.75, KERB = 4.4, E = 5.95, WALL = 5.0, LOST = 1.0, KMH = 3.6, CIRC = 2 * Math.PI * R, ICE = .05, WET = .4, FAST = 75, STEEP = 20;

  // --- Motion -----------------------------------------------------------------------------------
  const S = { mode: 'grid', th: 0, mu: .7, u: 0, du: 0, v: 0, phi: 0, yaw: 0, spin: 0, gas: false, rail: false, slip: false, need: 0, N: G, slope: 0, tyre: 0, since: 0, far: 0, side: 1, hit: 0 };
  const lap = { s: 0, t: 0, mu: 0, th: 99, n: 0 };
  let events = [], sn = 0, cs = 1;
  const vmax = (th = S.th, mu = S.mu) => { const d = Math.cos(th) - mu * Math.sin(th); return d <= .02 ? Infinity : Math.sqrt(R * G * (Math.sin(th) + mu * Math.cos(th)) / d); };
  const vmin = (th = S.th, mu = S.mu) => Math.sqrt(Math.max(0, R * G * (Math.sin(th) - mu * Math.cos(th)) / (Math.cos(th) + mu * Math.sin(th))));
  const free = (th = S.th) => Math.sqrt(R * G * Math.tan(th));
  const setBank = th => { S.th = th; sn = Math.sin(th); cs = Math.cos(th); };
  const rho = u => u < -A ? R - A * cs + u + A : u > E ? R + E * cs + u - E : R + u * cs;
  const rise = u => clamp(u, -A, E) * sn;
  const riseAt = r => r < R - A * cs ? -A * sn : r > R + E * cs ? E * sn : (r - R) * sn / cs;
  const newLap = () => Object.assign(lap, { s: 0, t: 0, mu: S.mu, th: S.th });
  function step(h) {
    const m = S;
    if (m.mode === 'grid') { if (!m.gas) return; m.mode = 'drive'; newLap(); events.push('go'); }
    if (m.mode === 'rest') { m.since += h; return; }
    if (m.mode === 'drive') {
      const r = rho(m.u), cf = m.v * m.v / r, low = vmin();
      if (m.v < .5 && low > 0) m.rail = true;
      if (m.rail && m.v >= low + .4 * Math.max(0, free() - low)) { m.rail = false; if (low > 0) events.push('free'); newLap(); }
      m.N = G * cs + cf * sn; m.need = cf * cs - G * sn; const cap = m.mu * m.N;
      if (m.rail) { m.u = m.du = 0; m.slip = false; m.tyre = clamp(m.need, -cap, cap); }
      else {
        m.slip = Math.abs(m.need) > cap + 1e-6;
        m.tyre = clamp(m.need + 7 * m.u + 5 * m.du, -cap, cap); m.du += (m.need - m.tyre) * h; m.u += m.du * h;
        if (!m.slip && Math.abs(m.u) < 1e-4 && Math.abs(m.du) < 1e-3) m.u = m.du = 0;
      }
      const drag = .0003 * m.v * m.v, a = m.gas ? (m.rail ? 5 : Math.min(4.5 * (1 - (m.v / 44) ** 2), .6 * cap)) - drag : m.v > 0 ? -(Math.min(.9 * cap / G, .63) + drag) : 0;
      m.v = Math.max(0, m.v + a * h); m.phi += m.v / r * h;
      if (m.v > 0) { lap.s += m.v * h; lap.t += h; lap.mu = Math.max(lap.mu, m.mu); lap.th = Math.min(lap.th, m.th); }
      if (lap.s >= CIRC) { lap.n++; events.push({ lap: CIRC / lap.t * KMH, t: lap.t, mu: lap.mu, th: lap.th }); newLap(); }
      if (Math.abs(m.u) > LOST) { m.mode = 'slide'; m.side = Math.sign(m.u); m.since = m.far = m.hit = 0; m.spin = -m.side * (.35 + Math.random() * .3); m.rail = false; events.push('lost'); }
      return;
    }
    // Skidding: Lagrange on the cone, with friction against the velocity
    m.since += h; const r = rho(m.u), on = m.u > -A && m.u < E, s = on ? sn : 0, c = on ? cs : 1, w = m.v / r, V = Math.hypot(m.v, m.du) || 1e-6, N = G * c + w * w * r * s;
    const mu = Math.abs(m.u) < KERB ? .75 * m.mu : m.u > 0 ? .7 : .85, f = mu * N / V, k = Math.max(0, 1 - f * h);
    const acc = r * w * w * c - G * s; m.v = m.v * k - m.du * c * w * h; m.du = m.du * k + acc * h; m.u += m.du * h; m.phi += m.v / r * h; m.far += V * h; m.N = N; m.slip = true; m.need = r * w * w * c - G * s; m.tyre = 0;
    m.spin *= Math.exp(-h * .5); m.yaw += m.spin * h * Math.min(1, V / 5);
    if (m.u > WALL) { const hit = m.du; m.u = WALL; if (hit > .15) { m.hit = Math.max(m.hit, hit); events.push({ hit }); m.v *= .75; m.spin *= -.6; } m.du = -.12 * Math.max(0, hit); }
    if (V < .25 && Math.abs(acc) <= mu * N * 1.4 + .05 || V < .03) { m.v = m.du = 0; m.mode = 'rest'; m.since = 0; events.push('rest'); }
    if (m.since > 9) { m.v = m.du = 0; m.mode = 'rest'; m.since = 0; }
  }
  function restart() {
    Object.assign(S, { mode: 'grid', u: 0, du: 0, v: 0, phi: 0, yaw: 0, spin: 0, gas: false, rail: vmin() > 0, slip: false, need: -G * sn, N: G * cs, tyre: 0, since: 0 }); events = []; newLap();
    al = ox = oz = 0; bump = 0; msg = ''; for (const d of dashes) d.on = false; markN = 0; marks?.geometry.setDrawRange(0, 0); told = false;
  }

  // --- The car: the crash-test body from the crash slide, in racing trim ------------------------
  const HALF = 2.1, smooth = ease;
  const BELT = .95, WF = 1.33, WR = -1.27, RW = .325, ARCH = .4;
  const ROOF = [[-2.1, .74], [-2.05, .9], [-1.97, 1.02], [-1.8, 1.17], [-1.5, 1.36], [-1.05, 1.455], [-.5, 1.49], [0, 1.47], [.3, 1.38], [.7, 1.16], [1.02, .985], [1.35, .93], [1.7, .855], [1.92, .765], [2.04, .67], [2.1, .58]];
  function roof(x) {
    let i = 0; while (i < ROOF.length - 2 && x > ROOF[i + 1][0]) i++;
    const P = k => ROOF[clamp(k, 0, ROOF.length - 1)], s = k => (P(k + 1)[1] - P(k - 1)[1]) / (P(k + 1)[0] - P(k - 1)[0]);
    const a = P(i), b = P(i + 1), d = b[0] - a[0], t = clamp((x - a[0]) / d), t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * a[1] + (t3 - 2 * t2 + t) * d * s(i) + (3 * t2 - 2 * t3) * b[1] + (t3 - t2) * d * s(i + 1);
  }
  function shell() {
    const st = [], sill = x => .2 + .1 * smooth(1.75, 2.1, Math.abs(x));
    for (let i = 0; i <= 70; i++) { const x = -HALF * Math.cos(i / 70 * Math.PI) * .5 + (i / 70 - .5) * HALF; if (Math.abs(x - WF) > ARCH + .01 && Math.abs(x - WR) > ARCH + .01) st.push([x, sill(x)]); }
    for (const c of [WF, WR]) {
      st.push([c - ARCH, .2], [c + ARCH + 1e-6, .2]);
      for (let i = 0; i <= 18; i++) { const a = Math.PI * i / 18; st.push([c - ARCH * Math.cos(a) + 5e-7, RW + ARCH * Math.sin(a)]); }
    }
    st.sort((a, b) => a[0] - b[0]);
    const rest = [], sec = [], idx = [], S = 9, G = 7, C = 9, J1 = S + G + C - 2, W = 2 * J1 + 1;
    const add = (x, y, z, s) => { rest.push(x, y, z); sec.push(s); return rest.length / 3 - 1; };
    const quad = (a, b, c, d) => idx.push(a, b, c, b, d, c);
    const wide = x => .89 * (1 - .13 * clamp((Math.abs(x) - 1.2) / .9) ** 2.2);
    const side = (x, y) => wide(x) * (1 - .05 * ((y - .6) / .36) ** 2) + .012 * smooth(.7, .78, y) * (1 - smooth(.8, .9, y));
    const rows = st.map(([x, lo]) => {
      const hi = roof(x), b = Math.max(lo + .03, Math.min(BELT, hi - .075)), ye = Math.max(b + .001, hi - .075), pts = [];
      for (let j = 0; j < S; j++) { const y = lerp(lo, b, j / (S - 1)); pts.push([y, side(x, y), j / (S - 1)]); }
      for (let j = 1; j < G; j++) { const u = j / (G - 1), y = lerp(b, ye, u); pts.push([y, side(x, b) - .03 * Math.min(1, u * 5) - (y - b) * .42, 1 + u]); }
      const zt = pts[pts.length - 1][1];
      for (let j = 1; j < C; j++) { const a = j / (C - 1) * Math.PI / 2; pts.push([ye + (hi - ye) * Math.sin(a) ** .6, zt * Math.max(0, Math.cos(a)) ** .6, 2 + j / (C - 1)]); }
      pts[pts.length - 1][1] = 0;
      const row = pts.map(p => add(x, p[0], p[1], p[2])); for (let j = pts.length - 2; j >= 0; j--) row.push(add(x, pts[j][0], -pts[j][1], pts[j][2]));
      return { row, x, lo, pts };
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].row.length; j++) quad(rows[i].row[j], rows[i + 1].row[j], rows[i].row[j + 1], rows[i + 1].row[j + 1]);
    for (const r of [rows[0], rows[rows.length - 1]]) {                       // nose and tail
      const n = r.pts.length, m = 12; let prev = null;
      for (let j = 0; j < n; j++) {
        const [y, z, s] = r.pts[j], line = [r.row[j]];
        for (let k = 1; k < m; k++) line.push(add(r.x, y, z * (1 - 2 * k / m), s));
        line.push(r.row[r.row.length - 1 - j]);
        if (prev) for (let k = 0; k < m; k++) quad(prev[k], line[k], prev[k + 1], line[k + 1]);
        prev = line;
      }
    }
    let prev = null;                                                          // floor pan and wheel tunnels
    for (const r of rows) {
      const z = r.pts[0][1], line = [1, .4, -.4, -1].map(k => add(r.x, r.lo, z * k, -1));
      if (prev) for (let k = 0; k < 3; k++) quad(prev[k], line[k], prev[k + 1], line[k + 1]);
      prev = line;
    }
    // Bow the nose and tail in plan.
    const base = new Float32Array(rest);
    for (let i = 0; i < base.length; i += 3) { const x = rest[i], q = (rest[i + 2] / .85) ** 2; base[i] -= .2 * q * smooth(1.35, 2.1, x) - .13 * q * smooth(1.4, 2.1, -x); }
    return { rest: new Float32Array(rest), base, sec: new Float32Array(sec), idx };
  }
  function bodyPaint(color, U) {
    const m = paint(color, .22); m.side = THREE.DoubleSide; m.envMapIntensity = 1.1;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float sec; varying vec3 q; varying float sc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nq = rest; sc = sec;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 q; varying float sc; uniform float blink;
        float box(vec2 p, vec2 c, vec2 h, float r){ vec2 d = abs(p - c) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
        float ink(float d){ float w = fwidth(d) + 1e-5; return 1. - smoothstep(-w * .5, w * .5, d); }
        float line(float d, float w){ return ink(abs(d) - w); }
        vec2 hh(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
        `).replace('#include <color_fragment>', `
        vec3 col = diffuseColor.rgb, glow = vec3(0.); float ro = roughness, me = metalness, az = abs(q.z), sd = step(sc, 2.);
        float k;
        // panel gaps
        k = 0.;
        if (sc < 1.02 && sc > 0.) {
          k = max(line(q.x - .78 + .12 * smoothstep(.6, .3, q.y), .006), line(q.x + .3, .006)) * step(.27, q.y);
          k = max(k, line(q.x + 1.08 - .3 * smoothstep(.75, .25, q.y), .006) * step(.27, q.y) * step(-1.2, q.x));
          k = max(k, line(q.y - .27, .006) * step(-.85, q.x) * step(q.x, .8));
          k = max(k, line(q.x - 1.78, .005) * step(.3, q.y));
        } else if (sc > 1.) {
          k = max(line(q.x - 1.86, .007) * step(az, .72), line(az - .72 , .006) * step(1.02, q.x) * step(q.x, 1.86));
        }
        col = mix(col, vec3(.015), k * .9);
        // dark sills, bumpers' lower lip, arch lips
        k = ink(q.y - .262); k = max(k, sd * ink(min(length(q.xy - vec2(${WF}, ${RW})), length(q.xy - vec2(${WR}, ${RW}))) - .432));
        col = mix(col, vec3(.035), k); ro = mix(ro, .7, k);
        // racing stripes, side flash and a number roundel
        if (sc > 1.98) col = mix(col, vec3(.95), ink(abs(az - .2) - .11));
        if (sc < 1. && sc > 0.) {
          col = mix(col, vec3(.95), ink(box(q.xy, vec2(.0, .335), vec2(.82, .035), .0)));
          float dd = length(q.xy - vec2(-.62, .6)); col = mix(col, vec3(.96), ink(dd - .19)); col = mix(col, vec3(.02), line(dd - .165, .006));
          float s = q.z > 0. ? 1. : -1.; vec2 n = (q.xy - vec2(-.62, .6)) * vec2(s, 1.);
          float one = min(box(n, vec2(.012, 0.), vec2(.022, .105), .0), box(n, vec2(-.02, .078), vec2(.03, .02), .0)); one = min(one, box(n, vec2(.012, -.092), vec2(.06, .017), .0));
          col = mix(col, vec3(.02), ink(one));
          // handles
          for (int i = 0; i < 2; i++) { k = box(q.xy, vec2(i == 0 ? -.17 : -.95, .835), vec2(.085, .017), .015); col = mix(col, vec3(.02), ink(k - .012) * .5); col = mix(col, vec3(.8), ink(k)); }
        }
        // glass
        float gl = 0., rim = 0.;
        if (sc > 1. && sc < 2.) {                                            // sides, split by the pillars
          float u = sc - 1., d = max(.16 - u, u - .97) * .4;
          d = max(d, max(q.x - .86 + (q.y - .95) * .35, -1.62 - q.x)); d = max(d, .035 - abs(q.x + .3)); d = max(d, .02 - abs(q.x + 1.18));
          gl = ink(d); rim = ink(d - .022);
        } else if (sc >= 2.) {
          float zt = .80 - (q.y - .95) * .42;
          float d = max(max(.36 - q.x, q.x - .97), az - zt + .04), r = max(max(-2.0 - q.x, q.x + 1.52), az - zt + .1);
          d = min(d, r); gl = ink(d); rim = ink(d - .025);
        }
        col = mix(col, vec3(.02), rim); 
        if (gl > 0.) { float c = 0.;
          col = mix(col, mix(mix(vec3(.2, .25, .3), vec3(.42, .52, .6), smoothstep(.95, 1.42, q.y + q.x * .12)), vec3(.9), c * .7), gl); ro = mix(ro, mix(.05, .6, c), gl); me = mix(me, .85 * (1. - c), gl); }
        // lamps, grille
        if (q.x > 1.6) {
          k = max(box(vec2(az, q.y), vec2(.68, .655), vec2(.27, .058), .04), 1.74 + (.7 - q.y) * .6 - q.x);
          float r = length(vec2(az - .62, (q.y - .655) * 1.2));
          vec3 lamp = mix(vec3(.55, .6, .66), vec3(1.), smoothstep(.055, .03, abs(r - .045)));
          col = mix(col, vec3(.02), ink(k - .014)); col = mix(col, lamp, ink(k)); glow += ink(k) * vec3(.42, .45, .5); ro = mix(ro, .08, ink(k));
          k = box(vec2(az, q.y), vec2(0., .43), vec2(.56, .085), .05); if (q.x > 2.02) { col = mix(col, vec3(.02) + .1 * step(.6, fract(q.y * 26.)), ink(k)); ro = mix(ro, .6, ink(k)); }
        }
        if (q.x < -1.7) {
          k = max(box(vec2(az, q.y), vec2(.72, .82), vec2(.2, .075), .04), q.x + 1.84 );
          col = mix(col, vec3(.02), ink(k - .012)); col = mix(col, vec3(.75, .03, .03), ink(k)); glow += ink(k) * vec3(.3, .0, .0) * (1. + blink);
        }
        if (sc < 0.) { col = vec3(.022); ro = .9; me = 0.; glow = vec3(0.); }
        diffuseColor.rgb = col;`).replace('#include <roughnessmap_fragment>', 'float roughnessFactor = ro;').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = me;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += glow;');
    };
    return m;
  }
  function wheel(mat) {
    const w = new THREE.Group(), T2 = [[.215, -.1], [.27, -.108], [.305, -.1], [RW, -.07], [RW, .07], [.305, .1], [.27, .108], [.215, .1]].map(p => new THREE.Vector2(...p));
    const lie = m => { m.rotation.x = Math.PI / 2; return m; };
    lie(part(w, new THREE.LatheGeometry(T2, 48), mat.tyre));
    lie(part(w, ring(.2, .228, .2, 48), mat.alloy)); lie(part(w, rod(.15, .03, 32), mat.disc)); lie(part(w, rod(.2, .02, 32), mat.dark, 0, 0, 0));
    for (const s of [-1, 1]) {
      for (let i = 0; i < 5; i++) for (const o of [-.17, .17]) {
        const a = i / 5 * 6.283 + o, k = part(w, new THREE.BoxGeometry(.17, .026, .03), mat.alloy, Math.cos(a) * .125, Math.sin(a) * .125, s * .085); k.rotation.z = a + o * .7;
      }
      lie(part(w, rod(.048, .05, 24), mat.alloy, 0, 0, s * .085));
    }
    return w;
  }
  let car, tilt, wheels = [], glow = { blink: { value: 0 } };
  function buildCar(g) {
    car = new THREE.Group(); car.rotation.order = 'YXZ'; g.add(car); tilt = new THREE.Group(); car.add(tilt);
    const B = shell(), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(B.base, 3)); geo.setAttribute('rest', new THREE.BufferAttribute(B.rest, 3)); geo.setAttribute('sec', new THREE.BufferAttribute(B.sec, 1)); geo.setIndex(B.idx); geo.computeVertexNormals();
    const red = 0xd2281e; part(tilt, geo, bodyPaint(red, glow)).frustumCulled = false;
    const mat = { tyre: paint(0x17181a, .85), alloy: paint(0xc6cbd1, .3), disc: metal(0x777b80, .4), dark: paint(0x0c0d0e, .9) }; mat.tyre.envMapIntensity = .35;
    const proto = wheel(mat); bake(proto);
    for (const x of [WF, WR]) for (const z of [-.76, .76]) { const w = proto.clone(); w.position.set(x, RW, z); w.rotation.order = 'YXZ'; w.front = x > 0; car.add(w); wheels.push(w); }
    const body = paint(red, .22); for (const z of [-1, 1]) { const m = part(tilt, new THREE.SphereGeometry(1, 20, 14), body, .66, 1, z * .97); m.scale.set(.07, .065, .1); part(tilt, new THREE.BoxGeometry(.05, .025, .12), mat.dark, .68, .96, z * .87); }
    // Rear wing
    part(tilt, new THREE.BoxGeometry(.3, .025, 1.5), mat.dark, -1.98, 1.26, 0).rotation.z = .12; for (const z of [-.75, .75]) part(tilt, new THREE.BoxGeometry(.36, .16, .02), body, -1.98, 1.25, z); for (const z of [-.45, .45]) part(tilt, new THREE.BoxGeometry(.06, .3, .03), mat.dark, -1.94, 1.12, z);
  }

  // --- Track ------------------------------------------------------------------------------------
  const V3 = (...a) => new THREE.Vector3(...a), SEG = 240, rings = [], posts = [], trees = [], stands = [], planes = [0, 1, 2, 3].map(() => new THREE.Plane()), local = [V3(1, 0, 0), V3(-1, 0, 0), V3(0, 0, 1), V3(0, 0, -1)];
  let world, root, road, frost, rail, tyres, ads, fence, post, trunks, crowns, bushes, cones, gantry, skirts = [], knob, W = 7.6, BACK = 8.8, FRONT = 5.6, FLOOR = -3.5;
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), PV = V3(), SV = V3();
  // A ring of surface between two distances across the slope.
  function band(a, b, mat, around, lift = 0, n = 1) {
    const g = new THREE.BufferGeometry(), P = new Float32Array((SEG + 1) * (n + 1) * 3), uv = new Float32Array((SEG + 1) * (n + 1) * 2), idx = []; let k = 0;
    for (let i = 0; i <= SEG; i++) for (let j = 0; j <= n; j++) { uv[k++] = i / SEG * around; uv[k++] = j / n; if (i < SEG && j < n) { const q = i * (n + 1) + j; idx.push(q, q + n + 1, q + 1, q + 1, q + n + 1, q + n + 2); } }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(P.length), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.frustumCulled = false; world.add(m); mat.side = THREE.DoubleSide;
    rings.push({ a, b, n, g, lift, m }); return m;
  }
  function wallRing(h, mat, around) {                                             // upright ring just behind the tyres
    const g = new THREE.CylinderGeometry(1, 1, h, SEG, 1, true); g.translate(0, h / 2, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * around);
    const m = new THREE.Mesh(g, mat); mat.side = THREE.DoubleSide; m.frustumCulled = false; world.add(m); return m;
  }
  function layout() {                                                             // after the banking changes
    for (const q of rings) {
      const p = q.g.attributes.position.array, o = q.g.attributes.normal.array; let k = 0;
      const mid = (q.a + q.b) / 2, s = mid > -A && mid < E ? sn : 0, c = s ? cs : 1;
      for (let i = 0; i <= SEG; i++) { const f = i / SEG * 6.283185, sf = Math.sin(f), cf = Math.cos(f);
        for (let j = 0; j <= q.n; j++) { const u = lerp(q.a, q.b, j / q.n), r = rho(u); p[k] = r * sf; o[k++] = -s * sf; p[k] = rise(u) + q.lift; o[k++] = c; p[k] = -r * cf; o[k++] = s * cf; } }
      q.g.attributes.position.needsUpdate = q.g.attributes.normal.needsUpdate = true;
    }
    const out = R + E * cs, y = E * sn;
    ads.scale.set(out + .72, 1, out + .72); ads.position.y = y; fence.scale.set(out + .95, 1, out + .95); fence.position.y = y + .85;
    for (let i = 0; i < post.count; i++) { const f = i / post.count * 6.283185, r = out + 1; post.setMatrixAt(i, M4.compose(PV.set(r * Math.sin(f), y, -r * Math.cos(f)), QT.setFromEuler(EU.set(0, -f, 0)), SV.set(1, 1, 1))); } post.instanceMatrix.needsUpdate = true;
    BACK = E * cs + 2.85; FLOOR = -A * sn - 1.2;
    const inn = R - A * cs, yi = -A * sn;
    bushes.at.forEach((b, i) => bushes.setMatrixAt(i, M4.compose(PV.set((inn - b.d) * Math.sin(b.f), yi, -(inn - b.d) * Math.cos(b.f)), QT.setFromEuler(EU.set(0, b.r, 0)), SV.set(b.s, b.s * .8, b.s)))); bushes.instanceMatrix.needsUpdate = true;
    cones.at.forEach((b, i) => cones.setMatrixAt(i, M4.compose(PV.set((inn - .85) * Math.sin(b), yi, -(inn - .85) * Math.cos(b)), QT.identity(), SV.set(1, 1, 1)))); cones.instanceMatrix.needsUpdate = true;
    for (const s of stands) { const r = out + 1.25; s.g.position.set(r * Math.sin(s.f), y, -r * Math.cos(s.f)); s.g.rotation.y = -s.f; }
    gantry.position.set(R * Math.sin(.012), 0, -R * Math.cos(.012)); gantry.rotation.set(th3(), -.012, 0);
    for (const s of skirts) s.dirty = true; if (markN) { markN = 0; marks.geometry.setDrawRange(0, 0); }
  }
  const th3 = () => S.th;

  function track() {
    const std = (map, o = {}) => { if (map) { map.wrapS = map.wrapT = THREE.RepeatWrapping; } return new THREE.MeshStandardMaterial({ map, roughness: .92, envMap: Deck.env, envMapIntensity: .25, ...o }); };
    const grass = () => tex(512, 256, (c, w, h) => { c.fillStyle = '#3f7a3a'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(255,255,220,.07)'; c.fillRect(0, 0, w / 2, h); for (let i = 0; i < 5200; i++) { c.fillStyle = ['rgba(20,50,16,.35)', 'rgba(130,180,70,.32)', 'rgba(70,120,50,.5)'][i % 3]; c.fillRect(Math.random() * w, Math.random() * h, 1.6, 3 + Math.random() * 5); } });
    band(-16, -KERB, std(grass()), 28, 0, 2); band(E, 17, std(grass()), 36);
    const gravel = tex(512, 128, (c, w, h) => { c.fillStyle = '#b39a72'; c.fillRect(0, 0, w, h); for (let i = 0; i < 5000; i++) { c.fillStyle = ['rgba(80,62,40,.4)', 'rgba(235,220,190,.45)', 'rgba(140,115,80,.5)'][i % 3]; c.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 3, 2 + Math.random() * 2); } });
    band(KERB, E, std(gravel), 36);
    const kerb = tex(256, 64, (c, w, h) => { c.fillStyle = '#e9e9e4'; c.fillRect(0, 0, w, h); c.fillStyle = '#c4261d'; c.fillRect(0, 0, w / 2, h); grime(c, w, h, 20, .15); });
    band(-KERB, -A, std(kerb, { roughness: .6 }), 78, .035); band(A, KERB, std(kerb, { roughness: .6 }), 94, .035);
    const tar = tex(1024, 768, (c, w, h) => {
      c.fillStyle = '#54585e'; c.fillRect(0, 0, w, h); grime(c, w, h, 160, .13);
      const Y = u => (u + A) / (2 * A) * h; for (const u of [-.76, .76]) { const q = c.createLinearGradient(0, Y(u - .5), 0, Y(u + .5)); q.addColorStop(0, 'rgba(12,12,14,0)'); q.addColorStop(.5, 'rgba(12,12,14,.5)'); q.addColorStop(1, 'rgba(12,12,14,0)'); c.fillStyle = q; c.fillRect(0, Y(u - .5), w, Y(1) - Y(0)); }
      c.fillStyle = 'rgba(255,255,255,.9)'; for (const u of [-A + .12, A - .24]) c.fillRect(0, Y(u), w, 12);
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(0, Y(2.1), w * .38, 9);
      c.strokeStyle = 'rgba(15,15,17,.6)'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { let x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 7; k++) c.lineTo(x += 20 + Math.random() * 30, y += (Math.random() - .5) * 50); c.stroke(); }
    });
    road = band(-A, A, std(tar), 24, 0, 6);
    frost = band(-A, A, std(tex(1024, 512, (c, w, h) => {
      c.fillStyle = 'rgba(208,232,245,.8)'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 70; i++) { const x = Math.random() * w, y = Math.random() * h, r = 30 + Math.random() * 110; for (const o of [-w, 0, w]) { const q = c.createRadialGradient(x + o, y, 0, x + o, y, r); q.addColorStop(0, i % 2 ? 'rgba(255,255,255,.6)' : 'rgba(120,175,205,.4)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.fillRect(x + o - r, y - r, 2 * r, 2 * r); } }
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5; for (let i = 0; i < 46; i++) { let x = Math.random() * w, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) c.lineTo(x += (Math.random() - .3) * 60, y += (Math.random() - .5) * 60); c.stroke(); }
    }), { color: 0x7ba3bd, transparent: true, opacity: 0, roughness: .34, envMapIntensity: .5, depthWrite: false }), 26, .008, 6);
    rail = band(-1.02, -.9, new THREE.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: .4, roughness: .4 }), 1, .05);
    // Start line, drawn as a short piece of ring
    const line = tex(128, 512, (c, w, h) => { c.save(); c.translate(w, 0); c.rotate(Math.PI / 2); checker(c, 0, 0, h, w, 3); c.restore(); }), lm = std(line); const ls = new THREE.PlaneGeometry(.9, 2 * A - .5); ls.rotateX(-Math.PI / 2);
    gantry = new THREE.Group(); gantry.rotation.order = 'YXZ'; world.add(gantry); const lp = new THREE.Mesh(ls, lm); lp.position.set(2.35, .012, 0); lp.receiveShadow = true; gantry.add(lp);
    const white = paint(0xe6e9ec, .4), dark = paint(0x22252a, .5), gm = new THREE.Group(); gantry.add(gm);
    for (const z of [-A - .35, A + .3]) { for (const [a, b] of [[-.12, -.12], [.12, -.12], [.12, .12], [-.12, .12]]) tube(gm, [2.4 + a, 0, z + b], [2.4 + a, 3.5, z + b], .025, white, 8); for (let i = 0; i < 9; i++) for (const b of [-.12, .12]) tube(gm, [2.4 + (i % 2 ? .12 : -.12), i * .38, z + b], [2.4 + (i % 2 ? -.12 : .12), i * .38 + .38, z + b], .013, white, 6); part(gm, new THREE.BoxGeometry(.45, .1, .45), dark, 2.4, .05, z); }
    bake(gm); const ck = std(tex(1024, 90, (c, w, h) => { checker(c, 0, 0, w, h, 3); c.fillStyle = '#111317'; c.fillRect(w * .32, 0, w * .36, h); c.fillStyle = LIME; c.font = `800 70px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('START', w / 2, h / 2 + 5); })), cd = [ck, ck, white, white, dark, dark];
    part(gantry, new THREE.BoxGeometry(.26, .55, 2 * A + .7), cd, 2.4, 3.4, 0);
    // Tyre wall, advertising boards, catch fence
    const torus = new THREE.TorusGeometry(.22, .105, 12, 22); torus.rotateX(Math.PI / 2);
    tyres = new THREE.InstancedMesh(torus, paint(0xffffff, .75), 150); tyres.frustumCulled = false; tyres.castShadow = tyres.receiveShadow = true; world.add(tyres);
    const cols = [new THREE.Color(0xc93a2e), new THREE.Color(0x24262a), new THREE.Color(0xe8e8e2)]; tyres.cols = cols; for (let i = 0; i < 150; i++) tyres.setColorAt(i, cols[1]);
    ads = wallRing(.85, std(tex(2048, 150, (c, w, h) => {
      const T = [['STRAIGHT ON', '#d8ff3e', '#111317'], ['v² / r', '#f4f4f0', '#c4261d'], ['GRIP', '#1450d2', '#fff'], ['LEAN IN', '#111317', '#fff'], ['1687 TYRES', '#e9a91c', '#111317'], ['TANGENT', '#f4f4f0', '#1450d2']];
      T.forEach(([s, a, b], i) => { const x = i * w / 6; c.fillStyle = a; c.fillRect(x, 0, w / 6, h); c.fillStyle = b; c.font = `800 84px ${STENCIL}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.save(); c.translate(x + w / 12, h / 2 + 5); c.scale(-1, 1); c.fillText(s, 0, 0, w / 6 - 30); c.restore(); c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x, 0, 4, h); });
    }), { roughness: .5 }), 10); ads.receiveShadow = true;
    fence = wallRing(1.5, new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, roughness: .4, metalness: .6, color: 0xdfe5ea, map: (() => { const t = tex(64, 64, (c, w) => { c.strokeStyle = 'rgba(235,240,245,.8)'; c.lineWidth = 4; c.beginPath(); c.moveTo(0, 0); c.lineTo(w, w); c.moveTo(w, 0); c.lineTo(0, w); c.stroke(); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.y = 6; return t; })() }), 930);
    const pg = rod(.035, 2.5, 8); pg.translate(0, 1.25, 0); post = new THREE.InstancedMesh(pg, metal(0xaab1b9, .4), 96); post.frustumCulled = false; post.castShadow = true; world.add(post);
    // Trees: trunk and lumpy crowns, bushes, cones
    const lump = (r, seed, parts) => { const gs = parts.map(([x, y, z, s], k) => { const q = new THREE.IcosahedronGeometry(s, 3), p = q.attributes.position, v = V3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = 1 + .13 * Math.sin(v.x * 9 + seed + k) * Math.sin(v.y * 11 + k * 2) + .1 * Math.sin(v.z * 17 + v.x * 13 + seed); v.multiplyScalar(n); p.setXYZ(i, v.x + x, v.y + y, v.z + z); } const o = q.attributes.normal; for (let i = 0; i < p.count; i++) { v.set(p.getX(i) - x, p.getY(i) - y, p.getZ(i) - z).normalize(); o.setXYZ(i, v.x + .35 * Math.sin(p.getY(i) * 23 + p.getX(i) * 19), v.y + .35 * Math.sin(p.getZ(i) * 27), v.z + .35 * Math.sin(p.getX(i) * 25)); } q.normalizeNormals(); return q; }), g = new THREE.Group(), m = new THREE.MeshStandardMaterial(); gs.forEach(q => part(g, q, m)); bake(g); return g.children[0].geometry; };
    const crownG = lump(1, 2, [[0, 2.5, 0, .85], [.55, 2.1, .2, .6], [-.55, 2.15, -.1, .62], [.1, 3.15, .05, .6], [-.1, 2, .5, .5]]), foliage = leafy(256, 256, (c, w) => { c.fillStyle = '#b4b4b4'; c.fillRect(0, 0, w, w); for (let i = 0; i < 2600; i++) { c.fillStyle = ['rgba(40,45,40,.5)', 'rgba(255,255,235,.6)', 'rgba(150,155,140,.7)'][i % 3]; c.beginPath(); c.ellipse(Math.random() * w, Math.random() * w, 4, 1.8, Math.random() * 3, 0, 7); c.fill(); } }), leaf = std(foliage, { roughness: .85 }), tg = new THREE.CylinderGeometry(.07, .13, 1.9, 10); tg.translate(0, .95, 0);
    for (let i = 0; i < 40; i++) { const f = (i + .5) / 40 * 6.283185; if (Math.abs((f + .0) % (Math.PI / 2) - Math.PI / 4) < .15) continue; trees.push({ f: f + (Math.random() - .5) * .05, d: 1.95 + Math.random() * .5, s: .75 + Math.random() * .27, r: Math.random() * 6 }); }
    trunks = new THREE.InstancedMesh(tg, paint(0x6b4a30, .9), trees.length); crowns = new THREE.InstancedMesh(crownG, leaf, trees.length); const tc = [0x3d7a35, 0x55913c, 0x2f6b3a, 0x7a9a3a].map(c => new THREE.Color(c)); trees.forEach((t, i) => crowns.setColorAt(i, tc[i % 4]));
    for (const m of [trunks, crowns]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.noClip = true; world.add(m); }
    const bg = lump(1, 5, [[0, .2, 0, .26], [.24, .15, .06, .2], [-.22, .16, -.04, .2]]); bushes = new THREE.InstancedMesh(bg, std(foliage, { color: 0x5da049 }), 60); bushes.at = Array.from({ length: 60 }, (_, i) => ({ f: (i + Math.random() * .6) / 60 * 6.283185, d: 1.5 + Math.random() * 2, s: .7 + Math.random() * .7, r: Math.random() * 6 }));
    const cg = new THREE.LatheGeometry([[0, .5], [.03, .5], [.12, .04], [.2, .04], [.2, 0], [0, 0]].reverse().map(p => new THREE.Vector2(...p)), 20); cones = new THREE.InstancedMesh(cg, std(tex(8, 128, (c, w, h) => { c.fillStyle = '#f0641e'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.fillRect(0, h * .32, w, h * .16); }), { roughness: .5 }), 45); cones.at = Array.from({ length: 45 }, (_, i) => i / 45 * 6.283185);
    for (const m of [bushes, cones]) { m.frustumCulled = false; m.castShadow = m.receiveShadow = true; world.add(m); }
    // Small grandstands with a crowd
    const conc = paint(0xb9bec4, .8), seat = paint(0x2f5fb0, .5), roof = paint(0xe9ecee, .4), man = new THREE.CapsuleGeometry(.11, .22, 4, 10), headG = new THREE.SphereGeometry(.085, 12, 10), cloth = paint(0xffffff, .7), skin = paint(0xffffff, .6);
    const sg = new THREE.Group(); for (let i = 0; i < 3; i++) { part(sg, new THREE.BoxGeometry(6, .3 + i * .36, .52), conc, 0, .55 + i * .18, -.26 - i * .52); part(sg, new THREE.BoxGeometry(5.8, .05, .22), seat, 0, .92 + i * .36, -.3 - i * .52); } part(sg, new THREE.BoxGeometry(6, .42, 1.56), conc, 0, .2, -.78);
    for (const x of [-2.8, 0, 2.8]) part(sg, rod(.05, 3.3, 10), roof, x, 1.65, -1.5); part(sg, new THREE.BoxGeometry(6.3, .08, 1.9), seat, 0, 3.32, -.75).rotation.x = .1; bake(sg);
    for (let q = 0; q < 4; q++) {
      const g = q ? sg.clone() : sg, n = 45, b = new THREE.InstancedMesh(man, cloth, n), h = new THREE.InstancedMesh(headG, skin, n); b.at = []; world.add(g); g.add(b, h);
      const wear = [0xd23b2f, 0xf2f2ee, 0x2d6fd0, 0xe8b52a, 0x3b9a57, 0x24262b, 0xd8ff3e], tone = [0xf0c8a0, 0xc68a5c, 0x8a5a3a, 0xe2ab7c]; for (let i = 0; i < n; i++) { b.at.push([(i % 15 - 7) * .37 + (Math.random() - .5) * .1, 1.13 + Math.floor(i / 15) * .36, -.32 - Math.floor(i / 15) * .52, Math.random() * 6]); b.setColorAt(i, new THREE.Color(wear[Math.random() * 7 | 0])); h.setColorAt(i, new THREE.Color(tone[Math.random() * 4 | 0])); }
      for (const m of [b, h]) { m.frustumCulled = false; m.castShadow = true; } stands.push({ g, f: Math.PI / 4 + q * Math.PI / 2, b, h });
    }
  }
  const leafy = (...a) => { const t = tex(...a); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t; };
  // The cut faces of the block of land
  function skirt() {
    const n = 48, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 6), 3)); const uv = new Float32Array((n + 1) * 4), idx = [];
    for (let i = 0; i <= n; i++) { uv.set([i / n * 5, 1, i / n * 5, 0], i * 4); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, skirt.mat ||= new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, map: (() => { const t = tex(256, 256, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#3c3029'); q.addColorStop(.08, '#6a5240'); q.addColorStop(.5, '#574536'); q.addColorStop(1, '#2f2a27'); c.fillStyle = q; c.fillRect(0, 0, w, h); grime(c, w, h, 60, .16); for (let i = 0; i < 60; i++) { c.fillStyle = 'rgba(170,155,140,.35)'; c.beginPath(); c.ellipse(Math.random() * w, 20 + Math.random() * (h - 20), 2 + Math.random() * 5, 2 + Math.random() * 3, 0, 0, 7); c.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; })() }));
    m.frustumCulled = false; m.noClip = true; root.add(m); skirts.push({ m, n });
  }
  function trim() {
    skirts.forEach(({ m, n }, k) => {
      const p = m.geometry.attributes.position.array, q = m.geometry.attributes.normal || (m.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.length), 3)), m.geometry.attributes.normal), nx = k === 0 ? -1 : k === 1 ? 1 : 0, nz = k === 2 ? -1 : k === 3 ? 1 : 0;
      for (let i = 0; i <= n; i++) { const f = i / n, x = k === 0 ? -W : k === 1 ? W : lerp(-W, W, f), z = k === 2 ? -BACK : k === 3 ? FRONT : lerp(-BACK, FRONT, f), y = riseAt(Math.hypot(x + ox, R - oz - z)), o = i * 6; p[o] = p[o + 3] = x; p[o + 2] = p[o + 5] = z; p[o + 1] = y; p[o + 4] = FLOOR; for (const e of [0, 3]) { q.array[o + e] = nx; q.array[o + e + 1] = .25; q.array[o + e + 2] = nz; } }
      m.geometry.attributes.position.needsUpdate = q.needsUpdate = true;
    });
  }

  // --- Marks, dashes, arrows --------------------------------------------------------------------
  const MARKS = 700, dashes = Array.from({ length: 26 }, () => ({ on: false, x: 0, y: 0, z: 0, f: 0, tilt: 0 })); let marks, markN = 0, markAt = 0, dash, puffs, arrows = [], slider, gripper, al = 0, ox = 0, oz = 0, bump = 0, bumpAt = 0, msg = '', rate = 1, hold = null, told = false, shownTh = -1, roll = 0, railUp = 0, small = false, lastLap = '', warm = 0, tags = [], tagAt = [V3(), V3(), V3(), V3()];
  const wheelsAt = [[WR, -.76], [WR, .76], [WF, -.76], [WF, .76]];
  function mark(px, pz, dx, dz) {                                                 // quads under the tyres, in world coordinates
    const p = marks.geometry.attributes.position; const L = Math.hypot(dx, dz) || 1, nx = -dz / L * .1, nz = dx / L * .1, i = (markN % MARKS) * 4; let k = 0;
    for (const [e, s] of [[0, -1], [0, 1], [1, -1], [1, 1]]) { const x = px - dx * e + nx * s, z = pz - dz * e + nz * s; p.setXYZ(i + k++, x, riseAt(Math.hypot(x, z)) + .022, z); }
    markN++; p.needsUpdate = true; marks.geometry.setDrawRange(0, Math.min(markN, MARKS) * 6);
  }
  function dashLine() {                                                           // where straight on is
    const r = rho(S.u), sf = Math.sin(S.phi), cf = Math.cos(S.phi), V = Math.hypot(S.v, S.du * cs), dx = (S.v * cf + S.du * cs * sf) / V, dz = (S.v * sf - S.du * cs * cf) / V, x0 = r * sf, z0 = -r * cf;
    dashes.forEach((d, i) => { const s = i * 1.1 + 2.6, x = x0 + dx * s, z = z0 + dz * s, q = Math.hypot(x, z), a = riseAt(Math.hypot(x - dx * .3, z - dz * .3)), b = riseAt(Math.hypot(x + dx * .3, z + dz * .3)); d.on = q < R + E * cs - .2 && q > R - A * cs - 6 && (i === 0 || dashes[i - 1].on); d.x = x; d.z = z; d.y = (a + b) / 2 + .07; d.f = -Math.atan2(dz, dx); d.tilt = Math.atan2(b - a, .6); });
  }

  // --- Words, dial ------------------------------------------------------------------------------
  const say = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; }, kmh = v => Math.round(v * KMH);
  function words() {
    const lo = vmin(), hi = vmax();
    if (S.mode === 'slide' || S.mode === 'rest') return S.side > 0 ? S.hit ? 'Soft landing in the tyres. Nobody hurt. Slow down or bank the road more.' : 'Too fast for this bend. With too little push the car runs straight on. Slow motion.' : 'Too slow for this bank. The slope pulls the car down the road.';
    if (S.mode === 'grid') return lo > 0 ? `Too slippery to park on this slope, so a guide rail holds the car up to ${kmh(lo)} km/h.` : lastLap || 'Parked on the grid.';
    if (S.rail) return `The guide rail holds the car until ${Math.ceil((lo + .4 * (free() - lo)) * KMH)} km/h.`;
    if (S.slip) return S.need > 0 ? 'Slipping outwards. Ease off.' : 'Slipping down the bank. Speed up.';
    if (S.v > .92 * hi) return 'Close to the limit.'; if (lo && S.v < lo * 1.05) return 'Nearly too slow for this slope.';
    if (msg) return msg; if (S.v < .3) return 'Stopped.'; if (Math.abs(S.need) < .04 * S.v * S.v / R) return 'The slope does all the turning here. The tyres need no grip.';
    return sn < .02 ? 'The tyres provide all of the sideways push.' : S.need > 0 ? 'The slope provides part of the push and the tyres add the rest.' : 'The slope pushes more than needed, so the tyres hold the car up.';
  }
  function dial() {
    const { c, w, h } = Deck.plot('b-plot'), top = 160, X = v => 2 + clamp(v * KMH / top) * (w - 4), y = 22, H = 12, lo = vmin(), hi = Math.min(vmax(), top / KMH);
    c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(X(0), y, w - 4, H); c.fillStyle = 'rgba(216,255,62,.75)'; c.fillRect(X(lo), y, Math.max(2, X(hi) - X(lo)), H);
    c.fillStyle = 'rgba(255,255,255,.85)'; c.textBaseline = 'top'; for (const k of [0, 40, 80, 120, 160]) { c.textAlign = k ? k === 160 ? 'right' : 'center' : 'left'; c.fillText(k ? k : '0 km/h', X(k / KMH), y + H + 5); }
    c.textBaseline = 'alphabetic'; if (S.th > .02) { c.fillStyle = '#14161a'; c.fillRect(X(free()) - 1.5, y, 3, H); }
    const x = X(S.v); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(x, y + 3); c.lineTo(x - 7, y - 9); c.lineTo(x + 7, y - 9); c.fill(); c.fillRect(x - 1.5, y, 3, H);
    c.textAlign = 'left'; c.fillText('speeds that hold the road', 0, 11); if (S.th > .02 && w > 300) { c.textAlign = 'right'; c.fillText('black line: no grip needed', w, 11); }
  }
  const gas = on => { if (on && S.mode === 'rest') { restart(); lastLap = ''; } if (on && S.mode === 'slide') return; if (S.gas !== !!on) { S.gas = !!on; if (on) { msg = ''; Deck.wake(); } } };
  function handle(e) {
    if (e === 'go') lastLap = '';
    else if (e === 'free') { msg = 'The rail has let go. Keep the speed inside the green band.'; Deck.sound('steel', .5); }
    else if (e === 'lost') { dashLine(); S.gas = false; Deck.sound('whoosh', .6); }
    else if (e.lap) {
      const k = e.lap, wet = e.mu <= WET + .001, ice = e.mu <= ICE + .001 && e.th >= STEEP * Math.PI / 180 - .001; if (wet) Deck.score('bend', k);
      Deck.award('bend', ice ? 3 : wet && k >= FAST ? 2 : 1); msg = lastLap = `Clean lap in ${e.t.toFixed(1)} s, an average of ${k.toFixed(0)} km/h.`; Deck.sound('right');
    } else if (e.hit) { bump = Math.min(.5, .1 + e.hit * .05); bumpAt = S.phi; Deck.sound('thud', clamp(e.hit / 9, .2, 1)); for (let i = 0; i < 14; i++) puffs.emit(carX + (Math.random() - .3) * 2.5, carY + .2, carZ - 1, .3, 1.2, { vx: (Math.random() - .5) * 3, vy: 1 + Math.random(), vz: 1.5 * Math.random(), tone: .75, grow: 1.1 }); }
  }
  let carX = 0, carY = 0, carZ = 0;
  Deck.bend = { S, lap, step, setBank, vmax, vmin, free, restart, gas, rho, get events() { return events; }, clear() { events = []; } };

  const self = {
    id: 'bend', w: 18.4, h: 15.4, tilt: [.5, -.4], tags,
    goal: 'Finish a lap without sliding off.',
    more: ['Grip 0.4 or less: average 75 km/h for a lap.', 'Grip 0.05, bank 20° or more: one clean lap.'],
    best: { show: v => v.toFixed(1) + ' km/h in the wet' },
    ask: { q: 'The car loses its grip halfway round the bend. Where does it go?', a: ['Away from the centre', 'Straight on', 'Round the bend, but wider'], right: 1, why: 'With no sideways push left it keeps the direction it had, along the straight line, not away from the centre.' },
    init(g) {
      Deck.renderer.localClippingEnabled = true; root = new THREE.Group(); root.position.y = -1.7; g.add(root); world = new THREE.Group(); root.add(world); Deck.shade(root, 19, 16, -.5, -2.2, 0, .55);
      track(); for (let i = 0; i < 4; i++) skirt(); buildCar(root); puffs = new Puffs(root, 170);
      const mg = new THREE.BufferGeometry(), idx = []; mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MARKS * 12), 3)); for (let i = 0; i < MARKS; i++) { const k = i * 4; idx.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } mg.setIndex(idx); mg.setDrawRange(0, 0);
      marks = new THREE.Mesh(mg, new THREE.MeshBasicMaterial({ color: 0x0b0b0d, transparent: true, opacity: .62, depthWrite: false, side: THREE.DoubleSide })); marks.frustumCulled = false; marks.renderOrder = 1; world.add(marks);
      dash = new THREE.InstancedMesh(new THREE.BoxGeometry(.6, .03, .13), new THREE.MeshBasicMaterial({ color: 0xffffff }), dashes.length); dash.frustumCulled = false; world.add(dash);
      const plain = tex(4, 4, (c, w) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, w); }), white1 = new THREE.Color(1, 1, 1);        // same features everywhere, so few shaders to compile
      root.traverse(o => { if (o.isMesh && !o.material.isShaderMaterial && !o.noClip) { let p = o, inCar = false; while (p) { if (p === car) inCar = true; p = p.parent; } if (inCar) return;
        for (const m of [].concat(o.material)) { m.clippingPlanes = planes; if (m.isMeshStandardMaterial) { m.map ||= plain; m.side = THREE.DoubleSide; } }
        if (o.isInstancedMesh && !o.instanceColor && o.material.isMeshStandardMaterial) for (let i = 0; i < o.count; i++) o.setColorAt(i, white1);
      } });
      arrows = [arrow(root, 0xffffff, .075), arrow(root, 0x8fd8ff, .075), arrow(root, LIME, .075)];
      const lime = new THREE.MeshStandardMaterial({ color: LIME, emissive: LIME, emissiveIntensity: .4, roughness: .4 }); knob = new THREE.Group(); root.add(knob); part(knob, new THREE.SphereGeometry(.26, 28, 20), lime); for (const s of [-1, 1]) { const c = part(knob, new THREE.ConeGeometry(.2, .34, 28), lime, 0, s * .52, 0); if (s < 0) c.rotation.z = Math.PI; } part(knob, rod(.05, 1.2, 14), metal(0xc3c9d0, .3), 0, -.9, 0);
      ['b-t1', 'b-t2', 'b-t3', 'b-t4'].forEach((id, i) => { tags.push({ el: $(id), at: tagAt[i] }); $(id).style.textShadow = '0 0 5px #14161a, 0 1px 3px #14161a'; }); $('b-t2').style.color = '#8fd8ff'; $('b-t3').style.color = LIME; say('b-t4', 'Drag to bank');
      setBank(0); slider = Deck.range('b-b', v => { setBank(v * Math.PI / 180); if (S.mode === 'grid' || S.mode === 'rest') restart(); return v + '°'; });
      gripper = Deck.range('b-g', v => { S.mu = v; if (S.mode === 'grid' || S.mode === 'rest') restart(); return (v <= .15 ? 'Ice, ' : v <= .4 ? 'Wet, ' : v < 1 ? 'Dry, ' : 'Racing tyres, ') + v.toFixed(2); });
      const b = $('b-go'); b.addEventListener('pointerdown', e => { if (e.button) return; try { b.setPointerCapture(e.pointerId); } catch (x) {} gas(true); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture', 'blur']) b.addEventListener(k, () => gas(false));
      b.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); gas(true); } }); b.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') gas(false); });
      Deck.click('b-reset', () => { lastLap = ''; restart(); });
      restart();
    },
    grab(e) {
      const y = root.position.y; if (Deck.toRay(e, knob.position.x, knob.position.y + y, knob.position.z) < (small ? 2 : 1.3)) { hold = { s: sn }; return true; }
      for (const x of [-1.4, 0, 1.4]) if (Deck.toRay(e, carX + x, carY + .7 + y, carZ) < 1.1) { hold = 'gas'; gas(true); return true; }
      hold = null; return false;
    },
    drag(e) { if (hold && hold !== 'gas') slider.set(Math.round(Math.asin(clamp(hold.s + e.uy / 4.8, 0, .643)) * 180 / Math.PI)); },
    drop() { if (hold === 'gas') gas(false); hold = null; },
    keys(k, down) { if (k === 'ArrowUp') { gas(down); return true; } },
    step(dt, t) {
      const slot = $('b-t1').parentNode, wide = slot.clientWidth / Math.max(1, slot.clientHeight - 46), tiny = slot.clientWidth < 480; if (tiny !== small) { small = tiny; W = small ? 6.2 : 7.6; FRONT = small ? 4.5 : 4.9; self.w = small ? 14.6 : 18.4; self.h = small ? 14.4 : 15.4; }
      const slow = S.mode === 'slide' && S.since < 1.1 && !S.hit; rate = lerp(rate, slow ? .28 : 1, 1 - Math.exp(-dt * (slow ? 14 : 3))); const ds = dt * rate, n = 5, u0 = S.phi;
      for (let i = 0; i < n && ds; i++) step(ds / n);
      while (events.length) handle(events.shift());
      if (S.mode !== 'grid' && !(S.mode === 'rest' && S.since > 3)) Deck.wake(.5);
      if (S.mode === 'slide' && S.side > 0 && !told && (S.far > 7 || S.hit)) { told = true; Deck.reveal('bend'); }
      if (S.mode === 'rest' && S.since > 3.2) restart();

      // View: rides round with the car, but stops turning when it skids
      const skid = S.mode === 'slide' || S.mode === 'rest', r = rho(S.u); if (!skid) { al = S.phi; ox = lerp(ox, 0, 1 - Math.exp(-dt * 4)); oz = lerp(oz, 0, 1 - Math.exp(-dt * 4)); }
      const X = r * Math.sin(S.phi - al), Z = R - r * Math.cos(S.phi - al); if (skid) { ox = X; oz = Z * .62 * ease(0, 2, Math.abs(Z)); }
      world.rotation.y = al; world.position.set(-ox, 0, R - oz); if (shownTh !== S.th) { shownTh = S.th; layout(); } trim();
      planes[0].set(local[0], W); planes[1].set(local[1], W); planes[2].set(local[2], BACK); planes[3].set(local[3], FRONT); root.updateWorldMatrix(true, false); for (const p of planes) p.applyMatrix4(root.matrixWorld);

      // Car
      const on = S.u > -A && S.u < E; carX = X - ox; carZ = Z - oz; carY = rise(S.u); const jig = S.v > 1 ? (Math.random() - .5) * .006 : 0;
      car.position.set(carX, carY + jig, carZ); car.rotation.set(on ? Math.atan(Math.tan(S.th) * Math.cos(S.yaw)) : 0, -(S.phi - al) + S.yaw, 0);
      roll = lerp(roll, clamp((S.mode === 'drive' ? S.tyre : 0) * .0045, -.05, .05), 1 - Math.exp(-dt * 6)); tilt.rotation.set(roll, 0, S.gas ? .008 : 0);
      const steer = S.mode === 'drive' && S.v > .1 ? -(2.6 / R + clamp(S.tyre * .008 + (S.slip ? .14 : 0), -.1, .25)) : S.mode === 'grid' ? -.09 : -.3, turn = skid ? S.hit ? 0 : S.v * ds * .25 : (S.phi - u0) * r; for (const w of wheels) { w.rotation.z -= turn / RW; if (w.front) w.rotation.y = lerp(w.rotation.y, steer, 1 - Math.exp(-dt * 9)); }
      glow.blink.value = lerp(glow.blink.value, S.mode === 'slide' || S.mode === 'drive' && !S.gas && S.v > .5 ? 4 : 0, 1 - Math.exp(-dt * 14));

      // Smoke and rubber
      const V = Math.hypot(S.v, S.du), scrub = S.mode === 'slide' ? clamp(V / 8) : S.mode === 'drive' && !S.rail ? clamp((Math.abs(S.tyre) / (S.mu * S.N + .001) - .93) * 14) * clamp(S.v / 6) : 0, dry = clamp((S.mu - .1) / .3);
      if (scrub > .05 && dt) {
        const a = -(S.phi - al) + S.yaw, ca = Math.cos(a), sa = Math.sin(a), f = al, cf = Math.cos(f), sf = Math.sin(f), dirt = Math.abs(S.u) > KERB;
        markAt += V * ds; const lay = markAt > .28 && (dry > .1 || dirt), L = markAt; if (markAt > .28) markAt = 0;
        const b = S.phi - al, vx = (S.v * Math.cos(b) + S.du * cs * Math.sin(b)) / (V || 1), vz = (S.v * Math.sin(b) - S.du * cs * Math.cos(b)) / (V || 1);
        for (let i = 0; i < 4; i++) {
          const [wx, wz] = wheelsAt[i], x = carX + wx * ca + wz * sa * 1, z = carZ - wx * sa + wz * ca * cs;
          if (lay) { const px = x + ox, pz = z + oz - R; mark(px * cf - pz * sf, px * sf + pz * cf, (vx * cf - vz * sf) * (L + .03), (vx * sf + vz * cf) * (L + .03)); }
          if (Math.random() < scrub * dt * (dirt ? 40 : 26) * Math.max(dry, dirt ? 1 : .25)) puffs.emit(x, carY - wz * sn + .15, z, .22, .9 + Math.random() * .8, { vx: skid ? -vx * V * .3 : -S.v * .75, vy: .5 + Math.random() * .6, vz: skid ? -vz * V * .3 : -.6, tone: dirt ? .7 : 1, grow: 1.3, drag: 1 });
        }
      }
      puffs.step(dt * Math.max(rate, .45));
      dashes.forEach((d, i) => dash.setMatrixAt(i, M4.compose(PV.set(d.x, d.y, d.z), QT.setFromEuler(EU.set(0, d.f, d.tilt, 'YXZ')), SV.setScalar(d.on ? 1 : 0)))); dash.instanceMatrix.needsUpdate = true; EU.order = 'XYZ';

      // Scenery near the car
      const col = R + E * cs + .36, step1 = 6.283185 / 338, i0 = Math.round((al + Math.atan2(ox, R)) / step1), y0 = E * sn; bump *= Math.exp(-dt * 1.6);
      for (let i = 0; i < 50; i++) { const k = i0 + i - 25, f = k * step1, d = Math.abs(((f - bumpAt + 9.4248) % 6.283185 + 6.283185) % 6.283185 - Math.PI) * col, push = bump * Math.exp(-d * d * .35); for (let j = 0; j < 3; j++) { const id = i * 3 + j; tyres.setMatrixAt(id, M4.makeTranslation((col + push * (1 + j * .3)) * Math.sin(f), y0 + .105 + j * .205, -(col + push * (1 + j * .3)) * Math.cos(f))); tyres.setColorAt(id, tyres.cols[j === 1 ? 1 : ((k >> 2) & 1) ? 0 : 2]); } }
      tyres.instanceMatrix.needsUpdate = tyres.instanceColor.needsUpdate = true;
      const ot = R + E * cs; trees.forEach((q, i) => { const rr = ot + q.d, x = rr * Math.sin(q.f - al) - ox, z = R - oz - rr * Math.cos(q.f - al), k = q.s * ease(W - .2, W - 1.5, Math.abs(x)) * (z > -BACK - .6 && z < 0 ? 1 : 0); M4.compose(PV.set(rr * Math.sin(q.f), y0, -rr * Math.cos(q.f)), QT.setFromEuler(EU.set(0, q.r, 0)), SV.setScalar(k)); trunks.setMatrixAt(i, M4); crowns.setMatrixAt(i, M4); }); trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
      const cheer = skid ? 1 : clamp(S.v / 20); for (const s of stands) { const x = (ot + 1.5) * Math.sin(s.f - al) - ox; s.g.visible = Math.abs(x) < W + 3.4 && Math.cos(s.f - al) > 0; if (s.g.visible) { s.b.at.forEach((q, i) => { const y = q[1] + Math.max(0, Math.sin(t * 7 + q[3])) * .09 * cheer; s.b.setMatrixAt(i, M4.makeTranslation(q[0], y, q[2])); s.h.setMatrixAt(i, M4.makeTranslation(q[0], y + .3, q[2])); }); s.b.instanceMatrix.needsUpdate = s.h.instanceMatrix.needsUpdate = true; } }
      const icy = 1 - ease(.08, .3, S.mu), wet = 1 - ease(.35, .6, S.mu); frost.material.opacity = icy * .92; frost.visible = icy > .01 || warm < 3; warm++; road.material.roughness = lerp(.92, .22, wet); road.material.envMapIntensity = lerp(.25, .9, wet); road.material.color.setScalar(lerp(1, .62, wet));
      railUp = lerp(railUp, S.rail && !skid ? 1 : 0, 1 - Math.exp(-dt * 7)); rail.position.y = -.12 * (1 - railUp); rail.visible = railUp > .03 || warm < 4;
      const kz = -(4.8 * cs) + (small ? 0 : 0); knob.position.set(-W + 1.5, 4.8 * sn + 1.9, kz - .3); knob.visible = !skid;

      // Arrows: the push needed, and the slope and tyre shares laid end to end. 1,000 kg, so m/s² are kN
      const need = S.v * S.v / R, slope = S.N * sn, tyre = S.tyre * cs, K = .4, show = S.mode === 'drive' && S.v > 2, px = Math.min(slot.clientWidth / self.w, (slot.clientHeight - 46) / self.h);
      const ay = carY + .4, sl = show ? slope * K : 0; arrows[0].visible = show; arrows[1].visible = show && sl > .12; arrows[2].visible = show && Math.abs(tyre) * K > .06;
      for (const a of arrows) a.rotation.x = Math.PI / 2; if (tyre < 0) arrows[2].rotation.x = -Math.PI / 2;
      arrows[0].position.set(.95, ay, 1.2); arrows[0].size(Math.max(.1, need * K)); arrows[1].position.set(-.75, ay, 1.2); arrows[1].size(Math.max(.1, sl)); arrows[2].position.set(-.75 + (tyre < 0 ? -.3 : 0), ay, 1.2 + sl); arrows[2].size(Math.max(.1, Math.abs(tyre) * K));
      const kn = v => v.toFixed(1) + ' kN'; say('b-t1', 'Needed ' + kn(need)); say('b-t2', 'Slope ' + kn(slope)); say('b-t3', 'Tyres ' + (tyre < 0 ? '−' : '') + kn(Math.abs(tyre)));
      const y1 = root.position.y + ay, side = -.95 - 62 / px; tagAt[0].set(1.15 + 58 / px, y1 - 8 / px, 1.2 + need * K * .6); tagAt[1].set(side, y1 + 14 / px, 1.2 + sl * .5); tagAt[2].set(side, y1 - 12 / px, 1.2 + sl + Math.max(0, tyre * K * .5)); $('b-t1').style.opacity = $('b-t3').style.opacity = show ? 1 : 0; $('b-t2').style.opacity = show && sl > .12 ? 1 : 0;
      tagAt[3].set(knob.position.x + (small ? 0 : .2), knob.position.y + root.position.y + 1, knob.position.z); $('b-t4').style.opacity = S.mode === 'grid' ? 1 : 0;

      dial(); const hi = vmax(); say('b-v', kmh(Math.hypot(S.v, S.du)) + ' km/h'); say('b-need', kn(S.mode === 'drive' ? need : 0)); say('b-have', hi === Infinity || hi > 80 ? 'no limit' : kn(hi * hi / R)); say('b-lap', S.mode === 'drive' && !S.rail ? Math.floor(lap.s / CIRC * 100) + '%' : '0%'); say('b-say', words());
      if (S.mode === 'drive') Deck.hum('motor', clamp((S.gas ? .22 : .08) + S.v / 60)); if (scrub > .05) Deck.hum('slide', scrub * (.35 + .5 * dry) * rate ** .3); if (S.v > 8) Deck.hum('wind', S.v / 110);
    },
    heat: () => Math.hypot(S.v, S.du) / 30
  };
  Deck.scene(self);
}
