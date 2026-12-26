/* Slide 7: two crash-test cars, head-on. 1 unit = 1 m. The velocities after the crash come from momentum and
   restitution alone; the crush is the distance the cars really travel into each other while the force acts. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring } = Deck;
  const VA = 15, VB = -10, FLOOR = -1.4, HALF = 2.1, EDGE = 7.7, RATE = .3, SLOW = .05;
  const cars = [], arrows = [], bits = [], tags = [];
  let e = .2, state = 'wait', rate = RATE, tau = 0, T = .1, J = 0, since = 0, after = [0, 0], scale = 1, held = null, dust, shards, note, flashK = 0;
  const say = (id, s) => { const el = $(id); if (el.textContent !== s) el.textContent = s; };
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  // --- Car body: cross-sections lofted along x, nose at +x. ---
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

  // Everything painted on the body is drawn in the shader from the undeformed position, so it bends with the metal.
  function bodyPaint(color, label, U) {
    const m = paint(color, .22); m.side = THREE.DoubleSide; m.envMapIntensity = 1.1;
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, { label: { value: label } });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; attribute float sec; varying vec3 q; varying float sc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nq = rest; sc = sec;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 q; varying float sc; uniform sampler2D label; uniform float crush, blink;
        float box(vec2 p, vec2 c, vec2 h, float r){ vec2 d = abs(p - c) - h + r; return length(max(d, 0.)) + min(max(d.x, d.y), 0.) - r; }
        float ink(float d){ float w = fwidth(d) + 1e-5; return 1. - smoothstep(-w * .5, w * .5, d); }
        float line(float d, float w){ return ink(abs(d) - w); }
        vec2 hh(vec2 p){ return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5); }
        float cracks(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 9., b = 9.;
          for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y); float d = length(g + hh(i + g) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
          return 1. - smoothstep(0., .05, b - a); }
        float mark(vec2 p){ return length(p) - .1; }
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
        // hi-vis checker band and quadrant markers
        if (sc < 1. && sc > 0.) {
          k = ink(box(q.xy, vec2(.03, .35), vec2(.76, .058), .0)); float ch = step(.5, fract((floor(q.x / .058) + floor((q.y - .292) / .058)) * .5));
          col = mix(col, mix(vec3(.02), vec3(1., .82, .05), ch), k);
          vec2 d = q.xy - vec2(1.0, .8), d2 = q.xy - vec2(-1.27, .84); if (abs(d2.x) < .2) d = d2;
          float dm = min(mark(q.xy - vec2(1.0, .8)), mark(d2)); k = ink(dm); ch = step(0., d.x * d.y); col = mix(col, mix(vec3(.02), vec3(1., .82, .05), ch), k);
          col = mix(col, vec3(.02), line(dm, .008));
          // mass on the doors
          vec2 t = vec2((q.z > 0. ? q.x + .85 : .55 - q.x) / 1.4, (q.y - .46) / .3);
          if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { vec4 L = texture2D(label, t); col = mix(col, L.rgb, L.a); }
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
        if (gl > 0.) { float c = smoothstep(.15, .4, crush) * step(.3, q.x) * step(2., sc) * cracks(vec2(q.x * 1.6, q.z) * 4.5);
          col = mix(col, mix(mix(vec3(.2, .25, .3), vec3(.42, .52, .6), smoothstep(.95, 1.42, q.y + q.x * .12)), vec3(.9), c * .7), gl); ro = mix(ro, mix(.05, .6, c), gl); me = mix(me, .85 * (1. - c), gl); }
        // lamps, grille
        if (q.x > 1.6) {
          k = max(box(vec2(az, q.y), vec2(.68, .655), vec2(.27, .058), .04), 1.74 + (.7 - q.y) * .6 - q.x);
          float r = length(vec2(az - .62, (q.y - .655) * 1.2));
          vec3 lamp = mix(vec3(.55, .6, .66), vec3(1.), smoothstep(.055, .03, abs(r - .045)));
          col = mix(col, vec3(.02), ink(k - .014)); col = mix(col, lamp, ink(k)); glow += ink(k) * vec3(.42, .45, .5) * (1. - .75 * smoothstep(.1, .3, crush)); ro = mix(ro, .08, ink(k));
          k = box(vec2(az, q.y), vec2(0., .43), vec2(.56, .085), .05); if (q.x > 2.02) { col = mix(col, vec3(.02) + .1 * step(.6, fract(q.y * 26.)), ink(k)); ro = mix(ro, .6, ink(k)); }
        }
        if (q.x < -1.7) {
          k = max(box(vec2(az, q.y), vec2(.72, .82), vec2(.2, .075), .04), q.x + 1.84 );
          col = mix(col, vec3(.02), ink(k - .012)); col = mix(col, vec3(.75, .03, .03), ink(k)); glow += ink(k) * vec3(.35, .0, .0) * (1. + blink);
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

  function label() {
    const el = document.createElement('canvas'); el.width = 512; el.height = 110; const t = new THREE.CanvasTexture(el); t.anisotropy = 8;
    t.write = (s, ink) => { const c = el.getContext('2d'); c.clearRect(0, 0, 512, 110); c.fillStyle = ink; c.font = '800 92px Archivo, Arial, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, 256, 60, 500); t.needsUpdate = true; };
    return t;
  }

  let BODY;
  function car(g, color, dir, inkCol) {
    BODY = BODY || shell();
    const c = { dir, x: 0, v: 0, m: 1000, k: 1, crush: 0, shown: -1, wheels: [], ink: inkCol, g: new THREE.Group(), tilt: new THREE.Group(), U: { crush: { value: 0 }, blink: { value: 0 } } };
    g.add(c.g); c.g.add(c.tilt); c.g.rotation.y = dir > 0 ? 0 : Math.PI;
    const geo = c.geo = new THREE.BufferGeometry(); c.label = label();
    geo.setAttribute('position', new THREE.BufferAttribute(BODY.base.slice(), 3)); geo.setAttribute('rest', new THREE.BufferAttribute(BODY.rest, 3)); geo.setAttribute('sec', new THREE.BufferAttribute(BODY.sec, 1));
    geo.setIndex(BODY.idx); geo.computeVertexNormals();
    part(c.tilt, geo, bodyPaint(color, c.label, c.U)).frustumCulled = false;
    const mat = { tyre: paint(0x17181a, .85), alloy: paint(0xc6cbd1, .3), disc: metal(0x777b80, .4), dark: paint(0x0c0d0e, .9) };
    mat.tyre.envMapIntensity = .35;
    for (const x of [WF, WR]) for (const z of [-.76, .76]) { const w = wheel(mat); w.position.set(x, RW, z); w.home = x; c.g.add(w); c.wheels.push(w); }
    for (const z of [-1, 1]) {                                                // mirrors
      const m = part(c.tilt, new THREE.SphereGeometry(1, 20, 14), paint(color, .22), .66, 1.0, z * .97); m.scale.set(.07, .065, .1);
      part(c.tilt, new THREE.BoxGeometry(.05, .025, .12), mat.dark, .68, .96, z * .87);
    }
    cars.push(c); return c;
  }

  // Fold the front of a car back by `a` metres.
  function crumple(c) {
    const a = c.crush / c.k; if (Math.abs(a - c.shown) < .002) return; c.shown = a; c.U.crush.value = a;
    c.wheels.forEach(w => { w.position.x = w.home - (w.home > 0 ? a * .22 : 0); w.rotation.y = w.home > 0 ? a * .16 * Math.sign(w.position.z) : 0; });
    if (c.real) return;                                                       // the realistic body does the same in DENT, on the graphics card
    const P = c.geo.attributes.position.array, B = BODY.base;
    for (let i = 0; i < P.length; i += 3) {
      const x = B[i], y = B[i + 1], z = B[i + 2];
      if (x < .7) { P[i] = x; P[i + 1] = y; P[i + 2] = z; continue; }
      const s = clamp((x - .7) / 1.4), n = Math.sin(x * 11 + z * 5 + c.dir) * Math.sin(y * 13 + z * 7), n2 = Math.sin(z * 9 + y * 5 + c.dir * 2) * Math.cos(x * 8 - z * 4);
      const hood = smooth(.72, .84, y), fold = Math.abs(((x * 2.6 + z * z * .4) % 1) - .5) * 2;
      P[i] = Math.min(x - a * s ** 1.25 + a * .12 * n * s, HALF - a + .05 * a * n2);
      P[i + 1] = y + a * (hood * Math.sin(Math.PI * clamp((x - .85) / 1.15)) * (.32 + .22 * fold) + .09 * n2 * s - .1 * s * s * (1 - hood));
      P[i + 2] = z * (1 + a * .16 * Math.sin(Math.PI * s)) + a * .13 * n * s;
    }
    c.geo.attributes.position.needsUpdate = true; c.geo.computeVertexNormals();
  }

  function floor(g) {
    const W = 36, D = 8.4, el = document.createElement('canvas'), Q = 2048 / W; el.width = 2048; el.height = Math.round(D * Q);
    const c = el.getContext('2d'), X = x => (x + W / 2) * Q, Z = z => (z + D / 2) * Q;
    c.fillStyle = '#5c6066'; c.fillRect(0, 0, el.width, el.height);
    for (let i = 0; i < 5000; i++) { c.fillStyle = `rgba(${Math.random() < .5 ? '0,0,0' : '255,255,255'},.035)`; c.fillRect(Math.random() * 2048, Math.random() * el.height, 2 + Math.random() * 9, 1 + Math.random() * 3); }
    c.fillStyle = 'rgba(20,20,22,.4)'; for (const z of [-.76, .76]) c.fillRect(0, Z(z) - 6, 2048, 12);           // rubbered-in tracks
    for (let x = -17; x <= 17; x++) {
      c.fillStyle = 'rgba(255,255,255,.75)'; c.fillRect(X(x) - 2, Z(1.65), 4, (x % 5 ? .35 : .8) * Q); c.fillRect(X(x) - 1.5, Z(-1.95), 3, .3 * Q);
      if (x % 5 === 0 && x) { c.save(); c.translate(X(x), Z(3.35)); c.scale(1, 2.4); c.font = '800 26px Archivo, Arial'; c.textAlign = 'center'; c.fillText(Math.abs(x) + ' m', 0, 0); c.restore(); }
    }
    for (let x = -17; x < 17; x += .5) { c.fillStyle = (x * 2) % 2 ? '#e9c31c' : '#17181a'; c.fillRect(X(x), Z(1.5), Q / 2 + 1, 7); c.fillRect(X(x), Z(-2.05), Q / 2 + 1, 6); }
    c.fillStyle = '#fff'; c.fillRect(X(0) - 3, Z(-2), 6, 3.5 * Q);
    c.globalCompositeOperation = 'destination-in';
    let f = c.createLinearGradient(0, 0, 2048, 0); f.addColorStop(0, 'transparent'); f.addColorStop(.2, '#000'); f.addColorStop(.8, '#000'); f.addColorStop(1, 'transparent'); c.fillStyle = f; c.fillRect(0, 0, 2048, el.height);
    f = c.createLinearGradient(0, 0, 0, el.height); f.addColorStop(0, 'transparent'); f.addColorStop(.25, '#000'); f.addColorStop(.86, '#000'); f.addColorStop(1, 'transparent'); c.fillStyle = f; c.fillRect(0, 0, 2048, el.height);
    const t = new THREE.CanvasTexture(el); t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, metalness: 0, envMap: Deck.env, envMapIntensity: .35 }));
    m.rotation.x = -Math.PI / 2; m.position.y = -.003; m.receiveShadow = true; g.add(m);
  }

  function arrow(g, dir) {
    const a = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: Deck.LIME, emissive: Deck.LIME, emissiveIntensity: .45, roughness: .4 });
    a.shaft = part(a, rod(.075, 1, 20), m); a.head = part(a, new THREE.ConeGeometry(.2, .42, 28), m); a.dir = dir;
    a.shaft.rotation.z = Math.PI / 2; a.head.rotation.z = -dir * Math.PI / 2; a.visible = false; g.add(a);
    a.len = l => { a.visible = l > .06; a.shaft.scale.y = l; a.shaft.position.x = dir * l / 2; a.head.position.x = dir * (l + .2); };
    arrows.push(a);
  }

  const tagAt = [0, 0, 0, 0, 0].map(() => new THREE.Vector3());
  const momentum = c => c.m * c.v, fmt = p => (Math.round(p) > 0 ? '+' : Math.round(p) < 0 ? '−' : '') + Math.abs(Math.round(p)).toLocaleString('en-US');
  const newTag = () => { const el = document.createElement('span'); el.className = 'tag'; $('crash').querySelector('.slot').append(el); return el; };

  function reset() {
    if (cars.length < 2) return;
    const [a, b] = cars; state = 'wait'; rate = RATE; tau = since = 0; a.v = VA; b.v = VB; flashK = 0;
    const mu = a.m * b.m / (a.m + b.m), M = a.m + b.m;
    J = mu * (VA - VB) * (1 + e); after = [VA - J / a.m, VB + J / b.m]; T = .084 * (mu / 1000) ** .22;
    scale = 1.05 * Math.max(Math.abs(VA * a.m), Math.abs(VB * b.m), Math.abs(after[0] * a.m), Math.abs(after[1] * b.m));
    const t0 = Math.min((EDGE - 2 * HALF * a.k) / VA, (EDGE - 2 * HALF * b.k) / -VB);
    a.x = -VA * t0 - HALF * a.k; b.x = -VB * t0 + HALF * b.k;
    for (const c of cars) { c.crush = 0; c.g.scale.setScalar(c.k); c.label.write(c.m.toLocaleString('en-US') + ' kg', c.ink); c.wheels.forEach(w => { w.rotation.z = 0; }); }
    bits.forEach(p => { p.on = false; });
  }
  function go() { if (state !== 'wait') reset(); state = 'run'; }

  function burst(n, hard) {
    const y = FLOOR + .55;
    for (let i = 0; i < n; i++) {
      const p = bits.find(q => !q.on); if (!p) break;
      const s = Math.random() < .5 ? -1 : 1, up = Math.random();
      Object.assign(p, { on: true, x: .1 * s, y: y + Math.random() * .4, z: (Math.random() - .2) * 1.6, vx: (after[0] + after[1]) / 2 + (Math.random() - .5) * 15 * hard, vy: 1 + up * 6 * hard, vz: (Math.random() - .3) * 7 * hard, r: Math.random() * 6, w: (Math.random() - .5) * 30, s: .03 + Math.random() ** 3 * .07 });
    }
  }

  function judge(a, b) {
    const had = Deck.stars('crash'), still = c => Math.abs(c.v) < .05;
    if (a.m !== b.m) Deck.reveal('crash');
    if (e === 0 && still(a) && still(b)) Deck.done('crash');
    if (had >= 1 && still(a) && !still(b)) Deck.award('crash', 2);
    if (had >= 2 && e === 1 && Math.abs(a.v + 20) <= .25) Deck.award('crash', 3);
  }

  // Advance h real seconds.
  function move(h) {
    const [a, b] = cars;
    if (state === 'run') {
      const gap = b.x - a.x - HALF * (a.k + b.k), tc = gap / (a.v - b.v);
      if (tc <= h) { a.x += a.v * tc; b.x += b.v * tc; h -= tc; state = 'hit'; tau = 0; flashK = 1; Deck.sound('crash', .5 + .5 * (1 - e)); Deck.sound('thud', .5 + .4 * e); if (e < .6) Deck.sound('glass', .6 - e); }
    }
    if (state === 'hit') {
      const n = 12, d = h / n;
      for (let i = 0; i < n; i++) {
        tau = Math.min(1, tau + d / T);
        const f = tau - Math.sin(2 * Math.PI * tau) / (2 * Math.PI);          // share of the impulse delivered; force ∝ 1 − cos
        a.v = VA - J * f / a.m; b.v = VB + J * f / b.m; a.x += a.v * d; b.x += b.v * d;
      }
      const deep = Math.max(0, HALF * (a.k + b.k) - (b.x - a.x)); a.crush = b.crush = deep / 2;
      if (tau >= 1) { state = 'gone'; [a.v, b.v] = after; since = 0; judge(a, b); }
      return;
    }
    for (const c of cars) if (Math.abs(c.x) < 15) c.x += c.v * h;
  }

  const onCar = ev => cars.findIndex(c => { const p = ev.at(.8); return Math.abs(p.x - c.x) < HALF * c.k && p.y > FLOOR - .15 && p.y < FLOOR + 1.7 * c.k; });
  const M4 = new THREE.Matrix4(), QT = new THREE.Quaternion(), EU = new THREE.Euler(), PV = new THREE.Vector3(), SV = new THREE.Vector3();
  Deck.crash = { cars, reset, go, momentum, get state() { return state; }, get after() { return after; } };
  Deck.scene({
    id: 'crash', w: 15.8, h: 4.1, tilt: [.25, -.12], tags,
    goal: 'At 0% bounce, set masses to stop both.',
    more: ['Stop only blue dead, white rolls away', 'At 100% bounce, throw blue back at 20 m/s'],
    ask: { q: 'A light car meets a heavy one. Which will be pushed harder?', a: ['The light car', 'The heavy car', 'Both equally hard'], right: 2, why: 'The two pushes are always equal and opposite. The light car just changes speed more, because it has less mass.' },
    init(g) {
      floor(g.add(new THREE.Group()).children[g.children.length - 1]); g.children[g.children.length - 1].position.y = FLOOR;
      const a = car(g, 0x1450d2, 1, '#ffffff'), b = car(g, 0xb4bac2, -1, '#14161a');
      for (const d of [-1, 1]) arrow(g, d);
      dust = new Deck.Fire(g, 160);
      shards = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), new THREE.MeshStandardMaterial({ roughness: .15, metalness: .4, envMap: Deck.env, envMapIntensity: 1.4 }), 150);
      shards.frustumCulled = false; shards.castShadow = true; g.add(shards);
      const cl = [0xd5ecff, 0xd5ecff, 0xffffff, 0x1f6fff, 0x222428].map(c => new THREE.Color(c));
      for (let i = 0; i < 150; i++) { bits.push({ on: false }); shards.setColorAt(i, cl[i % 5]); }
      note = newTag(); note.style.fontWeight = 500; note.style.fontSize = '14px'; const fa = newTag(), fb = newTag(); fa.style.color = fb.style.color = Deck.LIME;
      [$('k-ta'), $('k-tc'), note, fa, fb].forEach((el, i) => tags.push({ el, at: tagAt[i] }));
      const size = m => (m / 1500) ** .2, kg = v => v.toLocaleString('en-US') + ' kg';
      Deck.range('k-ma', v => { a.m = v; a.k = size(v); reset(); return kg(v); });
      Deck.range('k-mb', v => { b.m = v; b.k = size(v); reset(); return kg(v); });
      Deck.range('k-e', v => { e = v / 100; reset(); return v + '%'; });
      Deck.click('k-go', go); Deck.click('k-reset', reset);
      $('k-ab').style.background = '#4c8dff'; $('k-tb').style.background = Deck.LIME;
      document.fonts?.ready.then(() => cars.forEach(c => c.label.write(c.m.toLocaleString('en-US') + ' kg', c.ink)));
    },
    grab(ev) { held = null; const i = onCar(ev); if (i < 0) return false; held = cars[i]; return true; },
    drag(ev) { if (held && ev.ux * held.dir > .35) { held = null; go(); } },
    drop() { held = null; },
    tap(ev) { if (onCar(ev) >= 0) go(); },
    step(dt, t) {
      const [a, b] = cars, gap = b.x - a.x - HALF * (a.k + b.k);
      // Slow the clock for the crash itself, then let it run again.
      if (state === 'gone') since += dt;
      const slow = state === 'hit' || (state === 'run' && gap < .5) || (state === 'gone' && since < .5);
      if (dt) rate = lerp(rate, slow ? SLOW : RATE, 1 - Math.exp(-dt * (slow ? 16 : 3)));
      const h = dt * rate, was = [a.x, b.x], before = state;
      if (state !== 'wait' && dt) move(h);
      if (state === 'run' || state === 'gone') Deck.hum('motor', Math.max(0, ...cars.map(c => Math.abs(c.x) < 15 ? Math.abs(c.v) : 0)) / 45);
      if (before === 'run' && state === 'hit') { burst(60, .7 + .5 * (1 - e)); }
      const force = state === 'hit' ? (1 - Math.cos(2 * Math.PI * tau)) / 2 : 0;
      if (state === 'hit' && dt) {
        if (Math.random() < .5 * (1 - e * .6)) burst(2, .8);
        const y = FLOOR + .3 + Math.random() * .7;
        if (tau < .8) for (let i = 0; i < 2; i++) dust.emit(2, (Math.random() - .5) * .3, y, .6 + Math.random() * .4, .05 + Math.random() * .05, .5 + Math.random() * .6, (Math.random() - .5) * 5, 1 + Math.random() * 2.6, 1 + Math.random() * 1.5);
        if (Math.random() < .3 * (1 - e)) dust.emit(4, (Math.random() - .5) * .8, y, .5, .35, 1.5, (Math.random() - .5) * .8, .5, .3);
      }
      const px = $('crash').querySelector('.slot').clientWidth / 15.8, tight = px < 45;      // phones: make room for the labels
      cars.forEach((c, i) => {
        c.g.position.set(c.x, FLOOR, 0); crumple(c);
        c.tilt.rotation.z = -.045 * force; c.tilt.position.y = .02 * force;
        const d = (c.x - was[i]) * c.dir / (RW * c.k); c.wheels.forEach(w => { w.rotation.order = 'YXZ'; w.rotation.z -= d; });
        c.U.blink.value = 0;
        const v = Math.abs(c.v), top = FLOOR + 1.5 * c.k + .22;
        say(i ? 'k-tc' : 'k-ta', (v < .05 ? '0' : v < 9.95 && v % 1 > .04 && v % 1 < .96 ? v.toFixed(1) : Math.round(v)) + ' m/s');
        tagAt[i].set(clamp(c.x - .15 * c.dir, -8.6, 8.6), top, 0); (i ? $('k-tc') : $('k-ta')).style.opacity = Math.abs(c.x) > 9.6 || tight && force > .12 ? 0 : 1;
      });
      // Equal and opposite, always.
      const kN = Math.round(J / T * 2 * force / 1000), hi = FLOOR + 1.5 * Math.max(a.k, b.k) + .8, mid = a.x + HALF * a.k - a.crush;
      arrows.forEach((r, i) => { r.position.set(mid + r.dir * .16, hi, .2); r.len(2.4 * force); tagAt[3 + i].set(clamp(mid + r.dir * Math.max(36 / px, .4 + 1.3 * force), -8, 8), hi + .28, .2); });
      [3, 4].forEach(i => { tags[i].el.style.opacity = force > .12 ? 1 : 0; const s = kN.toLocaleString('en-US') + ' kN'; if (tags[i].el.textContent !== s) tags[i].el.textContent = s; });
      tagAt[2].set(0, FLOOR + (tight ? 4.2 : 3.25), 0); const s = state === 'wait' ? '' : rate < .12 ? 'Slow motion, 1/20 speed' : 'Shown at 1/3 speed'; if (note.textContent !== s) note.textContent = s;
      bits.forEach((p, i) => {
        if (p.on && h) {
          p.vy -= 9.8 * h; p.x += p.vx * h; p.y += p.vy * h; p.z += p.vz * h; p.r += p.w * h;
          if (p.y < FLOOR + p.s * .4) { p.y = FLOOR + p.s * .4; p.vy *= -.3; p.vx *= .6; p.vz *= .6; p.w *= .5; }
        }
        EU.set(p.r || 0, i, (p.r || 0) * .7); const z = p.on ? p.s : 0;
        shards.setMatrixAt(i, M4.compose(PV.set(p.x || 0, p.y || 0, p.z || 0), QT.setFromEuler(EU), SV.set(z, z * .35, z)));
      });
      shards.instanceMatrix.needsUpdate = true;
      dust.step(dt * Math.min(1, rate / RATE + .15), t);
      const P = [momentum(a), momentum(b)]; P.push(P[0] + P[1]);
      [['k-ab', 'k-a'], ['k-bb', 'k-b'], ['k-tb', 'k-t']].forEach(([bar, num], i) => {
        const w = Math.min(50, Math.abs(P[i]) / scale * 50), st = $(bar).style; st.width = w.toFixed(2) + '%'; st.left = (P[i] < 0 ? 50 - w : 50).toFixed(2) + '%'; say(num, fmt(P[i]));
      });
    },
    heat: () => state === 'wait' ? 0 : Math.max(Math.abs(cars[0].v), Math.abs(cars[1].v)) / 20
  });

  // --- The realistic look: real/stage.js. Models from real/source/car.py and hall.py. ---
  const DENT = `uniform float crush, side_;
    float st_(float a, float b, float x){ x = clamp((x - a) / (b - a), 0., 1.); return x * x * (3. - 2. * x); }
    vec3 dent(vec3 b){                                                        // the same fold as crumple()
      if (b.x < .7 || crush < .002) return b;
      float x = b.x, y = b.y, z = b.z, a = crush, s = clamp((x - .7) / 1.4, 0., 1.);
      float n = sin(x * 11. + z * 5. + side_) * sin(y * 13. + z * 7.), n2 = sin(z * 9. + y * 5. + side_ * 2.) * cos(x * 8. - z * 4.);
      float hood = st_(.72, .84, y), fold = abs(fract(x * 2.6 + z * z * .4) - .5) * 2., bow = 3.14159 * clamp((x - .85) / 1.15, 0., 1.);
      return vec3(min(x - a * pow(s, 1.25) + a * .12 * n * s, 2.1 - a + .05 * a * n2),
        y + a * (hood * sin(bow) * (.32 + .22 * fold) + .09 * n2 * s - .1 * s * s * (1. - hood)), z * (1. + a * .16 * sin(3.14159 * s)) + a * .13 * n * s);
    }`;
  function bends(m, U, frag) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 band; varying vec4 q;\n' + DENT)
        .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
          if (crush > .002 && position.x > .69) { vec3 t = normalize(cross(objectNormal, abs(objectNormal.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), b = cross(objectNormal, t), o = dent(position);
            objectNormal = normalize(cross(dent(position + t * .012) - o, dent(position + b * .012) - o)); }`)
        .replace('#include <begin_vertex>', 'vec3 transformed = dent(position); q = vec4(uv.x, 1. - uv.y, band.x, 1. - band.y);');
      if (frag) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 q; uniform float crush; uniform sampler2D label;').replace('#include <color_fragment>', '#include <color_fragment>\n' + frag);
    };
    m.customProgramCacheKey = () => 'dent' + (frag || ''); return m;
  }
  const DECALS = `if (q.w < 1. && q.w > 0.) {
      float w = fwidth(q.x) + fwidth(q.y) + 1e-5, k, ch; vec3 Y = vec3(1., .6, .01), K = vec3(.006);
      vec2 e = abs(q.xy - vec2(.03, .35)) - vec2(.76, .058); k = 1. - smoothstep(-w, w, max(e.x, e.y)); ch = step(.5, fract((floor(q.x / .058) + floor((q.y - .292) / .058)) * .5)); diffuseColor.rgb = mix(diffuseColor.rgb, mix(K, Y, ch), k);
      vec2 d = q.xy - vec2(1., .8), d2 = q.xy - vec2(-1.27, .84); if (abs(d2.x) < .2) d = d2; float l = length(d) - .1; k = 1. - smoothstep(-w, w, l - .008);
      diffuseColor.rgb = mix(diffuseColor.rgb, l > -.004 ? K : mix(K, Y, step(0., d.x * d.y)), k);
      vec2 t = vec2((q.z > 0. ? q.x + .85 : .55 - q.x) / 1.4, (q.y - .46) / .3);
      if (t.x > 0. && t.x < 1. && t.y > 0. && t.y < 1.) { vec4 L = texture2D(label, t); diffuseColor.rgb = mix(diffuseColor.rgb, L.rgb * L.rgb * 1.7, L.a); }
    }`;
  const CRACKS = `if (crush > .1 && q.x > .3 && q.w > 2.) { vec2 p = vec2(q.x * 1.6, q.z) * 4.5, i = floor(p), f = fract(p); float a = 9., b = 9.;
      for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 g = vec2(x, y), h = i + g; float d = length(g + fract(sin(vec2(dot(h, vec2(127.1, 311.7)), dot(h, vec2(269.5, 183.3)))) * 43758.5) - f); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      float c = smoothstep(.12, .4, crush) * (.25 + .75 * (1. - smoothstep(0., .06, b - a))); diffuseColor = mix(diffuseColor, vec4(.8, .85, .88, .95), c); }`;
  Deck.real?.('crash', { floor: -1.42,
    sky: 'hangar.hdr', turn: 1.2, level: 1.5, exposure: 1, tint: .2, focus: [1.7, 5], swing: .16, blur: .018,
    sun: { at: [-7, 15, 9], color: 0xeaf1ff, k: 3, reach: 11 },
    models: { car: 'car.glb', hall: 'hall.glb' }, maps: { concrete: ['concrete.jpg', 'concrete-n.jpg', 'concrete-arm.jpg'] },
    set(place, { got, maps, mat }) {
      const M = {
        concrete: mat({ ...maps.concrete, color: 0xc4c6c9, roughness: .75 }), clad: mat({ color: 0x55606c, metalness: .5, roughness: .5 }), yellow: mat({ color: 0xe9b91c, roughness: .6 }), black: mat({ color: 0x17181a, roughness: .7 }),
        frame: mat({ color: 0x24282e, roughness: .5 }), window: mat({ color: 0x0c1218, roughness: .2, emissive: 0x7fb0c8, emissiveIntensity: .5 }), person: mat({ color: 0x31465f, roughness: 1 }), person2: mat({ color: 0xd8dde3, roughness: 1 }), person3: mat({ color: 0xd06a2a, roughness: 1 }), skin: mat({ color: 0xb98a6c, roughness: .8 }), steel: mat({ color: 0x9a3f22, roughness: .55, metalness: .2 })
      };
      got.hall.traverse(o => { if (o.isMesh) { o.material = M[o.material.name] || o.material; o.receiveShadow = true; } }); place.add(got.hall);
    },
    dress(g, { got, mat }) {
      const P = THREE.MeshPhysicalMaterial, chrome = { color: 0xe8ebef, metalness: 1, roughness: .12 }, dark = { color: 0x141517, roughness: .65 };
      const W = { tyre: mat({ color: 0x1b1c1e, roughness: .82 }), alloy: mat({ color: 0xc9cdd3, metalness: 1, roughness: .26 }), disc: mat({ color: 0x85898f, metalness: 1, roughness: .42 }), trim: mat({ color: 0x0c0c0e, roughness: .9 }), chrome: mat(chrome) };
      const body = got.car.getObjectByName('body'), wheel = got.car.getObjectByName('wheel');
      wheel.traverse(o => { if (o.isMesh) { o.material = W[o.material.name] || W.trim; o.castShadow = o.receiveShadow = true; } });
      body.traverse(o => { if (o.isMesh) o.geometry.setAttribute('band', o.geometry.attributes.uv1); });
      cars.forEach((c, i) => {
        const U = { ...c.U, side_: { value: c.dir }, label: { value: c.label } }, coat = i ? { color: 0xe6efff, metalness: 0, roughness: .42 } : { color: 0x1a5cf0, metalness: .35, roughness: .34 };
        const paintwork = { ...coat, clearcoat: 1, clearcoatRoughness: .035, side: THREE.DoubleSide };
        const M = {
          paint: bends(mat(paintwork, P), U, DECALS), shell: bends(mat(paintwork, P), U), glass: bends(mat({ color: 0x0d1216, roughness: .04, transparent: true, opacity: .62, clearcoat: 1, clearcoatRoughness: .02 }, P), U, CRACKS),
          trim: bends(mat(dark), U), gap: bends(mat({ color: 0x050506, roughness: 1 }), U), under: bends(mat({ color: 0x0a0a0b, roughness: 1, side: THREE.DoubleSide }), U), grille: bends(mat({ color: 0x0b0c0d, roughness: .6 }), U), cloth: bends(mat({ color: 0x2e3138, roughness: 1 }), U),
          chrome: bends(mat(chrome), U), bowl: bends(mat({ ...chrome, emissive: 0xeaf2ff, emissiveIntensity: .35 }), U), lens: bends(mat({ color: 0xffffff, roughness: .03, transparent: true, opacity: .16, clearcoat: 1 }, P), U), tail: bends(mat({ color: 0xa30a08, roughness: .12, emissive: 0xff1408, emissiveIntensity: .35, clearcoat: 1 }, P), U)
        };
        const depth = bends(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), U), b = body.clone();
        c.tilt.children.forEach(o => { o.visible = false; });
        b.traverse(o => { if (!o.isMesh) return; o.material = M[o.material.name] || M.trim; o.frustumCulled = false; o.receiveShadow = true; o.castShadow = !o.material.transparent; o.customDepthMaterial = depth; if (o.material.transparent) o.renderOrder = 2; });
        c.tilt.add(b); c.wheels.forEach(w => { w.children.forEach(o => { o.visible = false; }); w.add(wheel.clone()); });
        c.real = true; c.shown = -1; c.lamps = M.bowl;
      });
    },
    tick() { for (const c of cars) if (c.lamps) c.lamps.emissiveIntensity = .35 * (1 - .8 * smooth(.1, .3, c.crush)); }
  });
}
