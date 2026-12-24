/* Slide 3: a tablecloth whipped from under a set place. Everything here is in metres; the whole table hangs in a group
   scaled by U. +z points at the viewer, the table top is y = 0. Each dish is a mass with kinetic friction: at most
   GRIP*g towards the cloth's speed while the cloth is under it, WOOD*g to a stop once it is not. */
{
  const { $, lerp, clamp, metal, paint, part } = Deck;
  const U = 8.1, G = 9.81, GRIP = .25, WOOD = .35;
  const W = 1.2, FRONT = .31, THICK = .034;                       // table width, front edge, top thickness
  const CW = 1.02, BACK = -.22, DROP = .25, LEN = FRONT - BACK + DROP;  // cloth: width, trailing edge at rest, overhang, length
  const NX = 34, NZ = 44, REST = 'Everything at rest.';
  let table, world, fire, cloth, flameLight = 1;
  let mode = 'laid', s = 0, vc = 0, want = 1, clock = 0, slow = 1, held = 0, queue = 0, under = 0, peak = 0, hand = null, told = false, mine = false;
  let speed;                                                       // the slider
  const things = [], drops = [];
  const ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };

  // ---- Tableware ----
  const V2 = (x, y) => new THREE.Vector2(x, y), V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const lathe = (pts, n = 60, seg = 72) => new THREE.LatheGeometry(n ? new THREE.SplineCurve(pts.map(p => V2(...p))).getPoints(n) : pts.map(p => V2(...p)), seg);
  // Rounded bar along z. f(t) gives [z, x, y, half width, thickness] for t from 0 to 1; its ends close to a point.
  function loft(f, n = 60) {
    const M = 20, pos = [], ix = [];
    for (let i = 0; i <= n; i++) {
      const [z, x, y, w, h] = f(i / n);
      for (let j = 0; j <= M; j++) { const a = j / M * 2 * Math.PI, c = Math.cos(a), q = Math.sin(a); pos.push(x + w * Math.sign(c) * Math.abs(c) ** .8, y + h / 2 + h / 2 * q, z); }
      if (i) for (let j = 0; j < M; j++) { const b = i * (M + 1) + j, a = b - M - 1; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  }
  const round = (t, a) => Math.sqrt(1 - (1 - clamp(t / a)) ** 2), hump = (z, m, w) => Math.exp(-(((z - m) / w) ** 2));
  // Handle of a fork or spoon: broad rounded end, slim arched neck.
  const handle = (z0, z1) => loft(t => { const z = lerp(z0, z1, t); return [z, 0, .0003 + .0075 * ease((t - .35) / .45), (.0032 + .0072 * (1 - ease((t - .05) / .7))) * round(t, .07), .0024 + .0008 * t]; });

  function dish(name, x, z, foot, tall, build) {
    const g = new THREE.Group(); table.add(g); const body = new THREE.Group(); g.add(body); build(body);
    const o = { name, g, body, home: [x, z], foot, tall, x, z, y: .003, v: 0, vy: 0, fall: false, w: 0, a: 0, rock: 0, rv: 0, d: 0 };
    things.push(o); return o;
  }

  function setTable() {
    const china = paint(0x9d9c97, .1); china.envMapIntensity = .5;
    const silver = new THREE.MeshStandardMaterial({ color: 0xc4c8cf, metalness: 1, roughness: .2, envMap: Deck.env, envMapIntensity: 1.6 }), brass = metal(0xe2ab48, .2);
    // Bands of glaze painted on a lathe by profile position
    const banded = (bands, base = '#9d9c97') => {
      const c = document.createElement('canvas'); c.width = 4; c.height = 512; const q = c.getContext('2d');
      q.fillStyle = base; q.fillRect(0, 0, 4, 512); for (const [a, b, col] of bands) { q.fillStyle = col; q.fillRect(0, 512 * (1 - b), 4, 512 * (b - a)); }
      const m = china.clone(); m.color.set(0xffffff); m.map = new THREE.CanvasTexture(c); return m;
    };

    dish('plate', 0, .02, .072, .02, b => {
      const under = [[.006, .004], [.066, .004], [.07, 0], [.075, .0005], [.079, .006], [.098, .0105], [.132, .021], [.1352, .0235]];
      const dull = china.clone(); dull.roughness = .6; dull.envMapIntensity = .25; part(b, lathe(under, 50, 96), dull);
      part(b, lathe([[.1352, .0235], [.133, .0252], [.118, .0212], [.1, .0168], [.092, .0138], [.085, .0098], [.076, .0088], [.05, .0086], [.02, .0086], [.0001, .0086]], 70, 96), banded([[.06, .115, '#96722a'], [.15, .4, '#102c68'], [.42, .44, '#96722a'], [.545, .555, '#102c68']]));
    });
    dish('glass', .235, -.075, .034, .1, b => {
      const wine = new THREE.MeshStandardMaterial({ color: 0x4d0312, roughness: .08, envMap: Deck.env, envMapIntensity: .9, emissive: 0x1c0006 });
      const w = new THREE.Group(); b.add(w); b.wine = w; w.position.y = .15;
      const bowl = [[.0001, -.052], [.012, -.0505], [.026, -.043], [.0365, -.027], [.0405, -.008], [.0408, 0]];
      part(w, lathe(bowl, 40, 48), wine); const top = part(w, new THREE.CircleGeometry(.0408, 48).rotateX(-Math.PI / 2), wine.clone()); top.material.color.set(0x2c020a); top.material.envMapIntensity = .4; b.top = top;
      const g = part(b, lathe([[.0001, .0035], [.01, .0032], [.03, .002], [.036, .0008], [.036, .0022], [.02, .0045], [.008, .009], [.0042, .02], [.0036, .05], [.0042, .08], [.009, .0925], [.022, .099], [.036, .115], [.0425, .138], [.042, .165], [.037, .195], [.0345, .212], [.0337, .2125], [.0345, .205]], 110, 64), Deck.glassMat());
      g.castShadow = false; g.renderOrder = 4;
    });
    dish('candle', -.235, -.085, .046, .12, b => {
      part(b, lathe([[.0001, 0], [.048, 0], [.052, .003], [.05, .0075], [.042, .011], [.022, .016], [.012, .024], [.0085, .034], [.014, .042], [.0155, .047], [.011, .053], [.0072, .064], [.0068, .082], [.0105, .096], [.0155, .102], [.013, .108], [.0135, .118], [.02, .125], [.0245, .1275], [.0235, .1295], [.012, .13], [.0001, .13]], 160, 64), brass);
      const wax = new THREE.MeshStandardMaterial({ color: 0xd8cbaa, roughness: .5, emissive: 0x3a2408, envMap: Deck.env, envMapIntensity: .35 }); b.wax = wax;
      part(b, lathe([[.0106, .125], [.0104, .2], [.0102, .262], [.0094, .266], [.0082, .265], [.006, .2625], [.0001, .262]], 0, 40), wax);
      for (const [a, l] of [[.6, .03], [2.2, .017], [4.4, .042]]) { const d = part(b, new THREE.CapsuleGeometry(.0019, l, 4, 10), wax, Math.cos(a) * .0103, .262 - l / 2, Math.sin(a) * .0103); d.castShadow = false; }
      const wick = part(b, new THREE.CylinderGeometry(.0009, .0011, .012, 8), paint(0x17120e, .9), 0, .268, 0); wick.rotation.x = .18;
      b.tip = V3(0, .272, 0);
    });
    dish('fork', -.19, .03, .085, .004, b => {
      part(b, handle(.1, -.03), silver);
      const y = z => .001 + .0068 * ease((z + .075) / .045) + .005 * ease((-z - .07) / .035);
      part(b, loft(t => { const z = lerp(-.028, -.066, t); return [z, 0, y(z), lerp(.0032, .0124, ease(t / .7)), .0028 - .0008 * t]; }, 40), silver);
      for (let k = 0; k < 4; k++) part(b, loft(t => { const z = lerp(-.062, -.104, t); return [z, (k - 1.5) * .0072, y(z), .0017 * (1 - .45 * t) * round(1 - t, .08), .002 - .0008 * t]; }, 24), silver);
    });
    dish('knife', .172, .03, .09, .004, b => {
      part(b, loft(t => [lerp(.108, .008, t), 0, 0, (.0062 + .0042 * (1 - ease(t / .8))) * round(t, .08), .0046 - .001 * t]), silver);
      part(b, loft(t => { const w = .0092 * round(1 - t, .22); return [lerp(.012, -.112, t), -.0092 + w + .0012, .0006, w * lerp(.7, 1, ease(t / .12)), .0022]; }, 70), silver);
    });
    dish('spoon', .205, .035, .085, .004, b => {
      part(b, handle(.095, -.04), silver);
      const N = 18, M = 48, pos = [], ix = [], bowl = new THREE.BufferGeometry();
      for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) {
        const q = i / N, a = j / M * 2 * Math.PI, c = Math.cos(a); pos.push(q * .0175 * Math.sin(a) * (1 + .12 * c), .001 + .0072 * q ** 2.4, -.063 + q * .027 * c);
        if (i && j) { const v = i * (M + 1) + j, u = v - M - 1; ix.push(u - 1, v - 1, u, u, v - 1, v); }
      }
      bowl.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bowl.setIndex(ix); bowl.computeVertexNormals();
      const m = silver.clone(); m.side = THREE.DoubleSide; part(b, bowl, m).receiveShadow = false;
    });
    dish('cup', .345, .1, .045, .035, b => {
      part(b, lathe([[.0001, .003], [.038, .003], [.041, 0], [.045, .001], [.05, .006], [.067, .013], [.0725, .017], [.071, .0185], [.055, .0122], [.045, .0085], [.03, .0075], [.0001, .0075]], 90, 72), banded([[.5, .56, '#96722a'], [.575, .64, '#102c68']]));
      const wall = banded([[.36, .42, '#102c68'], [.44, .455, '#96722a'], [.5, .53, '#96722a']]); wall.side = THREE.DoubleSide;
      part(b, lathe([[.0001, .012], [.02, .012], [.022, .0085], [.025, .009], [.026, .013], [.0345, .026], [.0395, .046], [.0415, .066], [.0408, .0675], [.0398, .066], [.0375, .045], [.032, .026], [.022, .0165], [.0001, .016]], 100, 64), wall);
      part(b, new THREE.CircleGeometry(.0388, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2a1206, roughness: .06, envMap: Deck.env, envMapIntensity: .6 }), 0, .056).castShadow = false;
      const ear = new THREE.CatmullRomCurve3([[.038, .056], [.052, .061], [.064, .053], [.065, .04], [.054, .029], [.0345, .025]].map(p => V3(p[0], p[1], 0)));
      part(b, new THREE.TubeGeometry(ear, 48, .0034, 14), china); b.rotation.y = -.55;
    });
    for (const o of things) o.g.position.set(o.x, o.y, o.z);
    things[0].body.children.forEach(m => { m.receiveShadow = false; });
  }

  // ---- Table ----
  function makeTable() {
    const t = new THREE.CanvasTexture(Deck.planks(5, [92, 50, 26])); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 1.3, 1 / .62); t.anisotropy = 8;
    const wood = new THREE.MeshStandardMaterial({ map: t, roughness: .32, envMap: Deck.env, envMapIntensity: .55 });
    const D = 2 * FRONT, r = .035, w = W / 2 - .008, d = D / 2 - .008, sh = new THREE.Shape();
    sh.absarc(w - r, d - r, r, 0, Math.PI / 2); sh.absarc(-w + r, d - r, r, Math.PI / 2, Math.PI); sh.absarc(-w + r, -d + r, r, Math.PI, 1.5 * Math.PI); sh.absarc(w - r, -d + r, r, 1.5 * Math.PI, 2 * Math.PI);
    part(table, new THREE.ExtrudeGeometry(sh, { depth: THICK - .016, bevelEnabled: true, bevelSize: .008, bevelThickness: .008, bevelSegments: 5, curveSegments: 10 }).rotateX(-Math.PI / 2), wood, 0, -THICK + .008);
    // Frame and turned legs fade away below, the floor is not part of the story
    const low = new THREE.MeshStandardMaterial({ color: 0x5b3017, roughness: .4, envMap: Deck.env, envMapIntensity: .5, transparent: true });
    low.onBeforeCompile = q => {
      q.vertexShader = 'varying float ly;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nly = position.y;');
      q.fragmentShader = 'varying float ly;\n' + q.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(-.4, -.22, ly);');
    };
    const slab = (a, b, c, x, y, z) => part(table, new THREE.BoxGeometry(a, b, c).translate(x, y, z), low);
    for (const k of [-1, 1]) { slab(W - .16, .075, .02, 0, -THICK - .037, k * .235); slab(.02, .075, .45, k * (W / 2 - .09), -THICK - .037, 0); }
    const leg = [[.026, -THICK], [.026, -.13], [.021, -.135], [.027, -.145], [.021, -.155], [.018, -.17], [.025, -.215], [.023, -.27], [.018, -.33], [.017, -.42]].reverse();
    for (const x of [-1, 1]) for (const z of [-1, 1]) part(table, lathe(leg, 0, 28).translate(x * (W / 2 - .09), 0, z * .225), low);
  }

  // ---- Cloth: rows still on the table follow the pull exactly, the rest is a little particle cloth ----
  const n = NX * NZ, P = new Float32Array(n * 3), Q = new Float32Array(n * 3), S = new Float32Array(n * 3), F = new Uint8Array(n);
  const DX = CW / (NX - 1), DZ = LEN / (NZ - 1), links = [];
  const kx = i => -CW / 2 + i * DX;
  const HEM = LEN + BACK - FRONT;                                  // hem, measured past the front edge, at s = 0

  // Point q past the front edge when the cloth leaves it at angle f below level, round a small corner.
  function past(q, f) {
    const r = .012, arc = r * f;
    if (q < arc) return [FRONT + r * Math.sin(q / r), -r + r * Math.cos(q / r) + .003];
    return [FRONT + r * Math.sin(f) + (q - arc) * Math.cos(f), -r + r * Math.cos(f) + .003 - (q - arc) * Math.sin(f)];
  }
  function weave() {                                               // red and cream check, printed as real gingham: three tones
    const c = document.createElement('canvas'); c.width = c.height = 1024; const q = c.getContext('2d'), k = 1024 / 16;
    q.fillStyle = '#aea594'; q.fillRect(0, 0, 1024, 1024);
    q.fillStyle = 'rgba(150,12,24,.62)';
    for (let i = 0; i < 16; i += 2) { q.fillRect(i * k, 0, k, 1024); q.fillRect(0, i * k, 1024, k); }
    q.globalAlpha = .1; for (let i = 0; i < 1024; i += 3) { q.fillStyle = i % 2 ? '#000' : '#fff'; q.fillRect(i, 0, 1, 1024); q.fillRect(0, i, 1024, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(CW / .5, LEN / .5); t.anisotropy = 8; return t;
  }
  function makeCloth() {
    const g = new THREE.BufferGeometry(), uv = new Float32Array(n * 2), ix = [];
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = j * NX + i; uv[a * 2] = i / (NX - 1); uv[a * 2 + 1] = 1 - j / (NZ - 1);
      if (i && j) ix.push(a - NX - 1, a - 1, a - NX, a - NX, a - 1, a);
      const tie = (di, dj, k) => { if (i + di >= 0 && i + di < NX && j + dj < NZ) links.push(a, a + di + dj * NX, Math.hypot(di * DX, dj * DZ), k); };
      tie(1, 0, 1); tie(0, 1, 1); tie(1, 1, .5); tie(-1, 1, .5); tie(2, 0, .12); tie(0, 2, .12);
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ix);
    cloth = part(table, g, new THREE.MeshStandardMaterial({ map: weave(), roughness: .85, side: THREE.DoubleSide, envMap: Deck.env, envMapIntensity: .12 })); cloth.frustumCulled = false;
  }
  const skin = () => { cloth.geometry.attributes.position.needsUpdate = true; cloth.geometry.computeVertexNormals(); };
  // The laid cloth, slid forward by off (negative = still behind).
  function lay(off = 0, lift = 0) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const a = (j * NX + i) * 3, x = kx(i), z = BACK + j * DZ + off; F[a / 3] = 0; S[a] = S[a + 1] = S[a + 2] = 0; P[a] = x;
      if (z <= FRONT) { P[a + 1] = .003 + lift * (.5 + .5 * Math.sin(z * 14 + x * 5)); P[a + 2] = z; continue; }
      const q = z - FRONT, [zz, y] = past(q, Math.PI / 2), k = q / DROP;
      P[a + 1] = y; P[a + 2] = zz + .003 + k * (.014 + .012 * Math.sin(x * 21 + 1) + .006 * Math.sin(x * 47)); P[a] = x * (1 - .015 * k);
    }
    skin();
  }
  const ANGLE = () => lerp(1.45, .3, ease((want - .9) / 1.5));     // slow pulls drag it down the front, fast ones straight out
  function clothStep(h, ds) {
    const f = lerp(Math.PI / 2, ANGLE(), ease(s / .09)), hold = held < .22;
    for (let j = 0; j < NZ; j++) {
      const z = BACK + j * DZ + s, onTop = z < FRONT;
      for (let i = 0; i < NX; i++) {
        const b = j * NX + i, a = b * 3;
        Q[a] = P[a]; Q[a + 1] = P[a + 1]; Q[a + 2] = P[a + 2];
        if (onTop) {
          const x = kx(i), k = clamp(vc / 2) * .006;
          F[b] = 1; P[a] = x; P[a + 2] = z; P[a + 1] = .003 + k * Math.max(0, Math.sin(z * 34 - s * 60 + 2 * Math.sin(x * 7)) * Math.sin(x * 16 + s * 20));
          S[a] = S[a + 1] = 0; S[a + 2] = vc; continue;
        }
        if (hold && j === NZ - 1 && Math.abs(kx(i)) < CW * .4) {   // two hands on the hem
          const [zz, y] = past(z - FRONT, f); F[b] = 1; P[a] = kx(i); P[a + 1] = y; P[a + 2] = zz; S[a] = 0; S[a + 1] = (P[a + 1] - Q[a + 1]) / h; S[a + 2] = (zz - Q[a + 2]) / h; continue;
        }
        F[b] = 0; const drag = Math.exp(-h * 1.4);
        S[a] *= drag; S[a + 1] = S[a + 1] * drag - G * h; S[a + 2] *= drag;
        P[a] += S[a] * h; P[a + 1] += S[a + 1] * h; P[a + 2] += S[a + 2] * h;
      }
    }
    for (let it = 0; it < 7; it++) for (let m = 0; m < links.length; m += 4) {
      const i = links[m], j = links[m + 1], fi = F[i], fj = F[j]; if (fi && fj) continue;
      const a = i * 3, b = j * 3, x = P[b] - P[a], y = P[b + 1] - P[a + 1], z = P[b + 2] - P[a + 2], l = Math.sqrt(x * x + y * y + z * z) || 1e-6;
      const k = (l - links[m + 2]) / l * links[m + 3] / (2 - fi - fj);
      if (!fi) { P[a] += x * k; P[a + 1] += y * k; P[a + 2] += z * k; }
      if (!fj) { P[b] -= x * k; P[b + 1] -= y * k; P[b + 2] -= z * k; }
    }
    for (let b = 0; b < n; b++) if (!F[b]) {
      const a = b * 3;
      if (P[a + 2] < FRONT + .006 && P[a + 1] < .004) { if (P[a + 2] > FRONT - .02 || P[a + 1] < -.02) P[a + 2] = FRONT + .006; else P[a + 1] = .004; }
      S[a] = (P[a] - Q[a]) / h; S[a + 1] = (P[a + 1] - Q[a + 1]) / h; S[a + 2] = (P[a + 2] - Q[a + 2]) / h;
    }
  }

  // ---- Dishes ----
  function dishStep(o, h) {
    if (o.fall) {
      o.vy -= G * h; o.y += o.vy * h; o.z += o.v * h; o.w += (o.fall < .22 ? 26 : 0) * h; o.fall += h; o.a += o.w * h; return;
    }
    const edge = BACK + s, on = cloth.visible ? clamp((o.z + o.foot - edge) / (2 * o.foot)) : 0, was = o.v;
    const pull = GRIP * G * on * h, stop = WOOD * G * (1 - on) * h;
    if (on) { const d = vc - o.v; o.v += clamp(d, -pull, pull); }
    if (stop) o.v -= clamp(o.v, -stop, stop);
    o.z += o.v * h; o.d = o.z - o.home[1];
    o.y = lerp(0, .003, on);
    // Tall things rock a little on their foot, wine slops in the glass
    const acc = (o.v - was) / h; o.rv += (-o.rock * 900 - o.rv * 14 - acc * o.tall * 55) * h; o.rock += o.rv * h;
    if (o.z > FRONT) { o.fall = 1e-4; o.crash = false; o.w = .8 + o.v * 2; if (o.name === 'glass') spill(o); }
  }
  let blobs; const fakeM = new THREE.Object3D();
  function spill(o) {
    for (let i = 0; i < 26; i++) drops[i] = { p: V3(o.x + (Math.random() - .5) * .04, .15, o.z + .02), v: V3((Math.random() - .5) * .5, Math.random() * .5 - .2, o.v + .3 + Math.random() * .9), r: .003 + Math.random() * .006, age: -.05 - Math.random() * .22 };
  }

  const dead = o => o.fall && o.y < -1.4;
  const still = () => things.every(o => dead(o) || (!o.fall && Math.abs(o.v) < 1e-3));
  function figures() {
    const p = things[0];
    $('t-t').textContent = under.toFixed(2) + ' s';
    $('t-d').textContent = p.fall ? 'off the table' : (p.d < .1 && p.d > 0 ? (p.d * 100).toFixed(1).replace('.0', '') : Math.round(p.d * 100)) + ' cm';
  }
  function verdict() {
    told = true; const p = things[0], lost = things.filter(o => o.fall).length, cm = (p.d * 100).toFixed(p.d < .1 ? 1 : 0), top = peak.toFixed(1);
    $('t-say').textContent = lost === things.length ? `Too slow. At ${top} m/s friction had time to bring the dishes up to the cloth’s speed, so they rode it over the edge.`
      : lost ? `Too slow. At ${top} m/s friction had time to drag ${lost} of ${things.length} things over the edge.`
      : p.d < .05 ? `Friction pulled for only ${under.toFixed(2)} s. That got the plate moving at ${(things[0].top * 100).toFixed(0)} cm/s, and the table stopped it after ${cm} cm.`
      : `Friction pulled for ${under.toFixed(2)} s, long enough to carry the plate ${cm} cm. A faster pull would move it less.`;
    if (lost) Deck.reveal('cloth'); else Deck.score('cloth', p.d * 100);
    const had = Deck.stars('cloth');
    if (!lost && p.d < .05) Deck.done('cloth');
    if (!lost && mine && p.d < .02) Deck.award('cloth', 2);
    if (!lost && had >= 2 && p.d >= .08) Deck.award('cloth', 3);
  }

  function pull(v) {
    if (mode === 'gone' || mode === 'reset') { queue = v; if (mode === 'gone') reset(); return; }
    want = v; peak = Math.max(v, mode === 'hand' ? 0 : peak); mode = 'auto'; told = false;
    Deck.sound('whoosh', .25 + v / 9);
    slow = Math.min(1, .75 / v); $('t-say').textContent = slow < .7 ? `Pulling at ${v.toFixed(1)} m/s. Shown ${(1 / slow).toFixed(1).replace('.0', '')} times slower than life.` : `Pulling at ${v.toFixed(1)} m/s.`;
  }
  function reset() {
    if (mode === 'reset') return;
    mode = 'reset'; clock = 0; hand = null; drops.length = 0;
    for (const o of things) { const lost = o.fall || dead(o); o.from = lost ? [o.home[1], .55, 0] : [o.z, o.y, 0]; o.lost = lost; o.fall = false; o.v = o.vy = o.w = o.a = o.rock = o.rv = 0; }
    s = vc = held = under = peak = 0; $('t-say').textContent = 'Laying the table again.';
  }
  function relay(dt) {
    clock += dt; const up = ease(clock / .4), down = ease((clock - 1.05) / .45), slide = ease((clock - .2) / .95);
    cloth.visible = clock > .2; if (clock > .2) lay(-(1 - slide) * .75, (1 - slide) * .035);
    // Cloth still behind the table is out of sight behind it
    for (const o of things) { o.z = lerp(o.from[0], o.home[1], up); o.y = lerp(lerp(o.from[1], .17, up), .003, down); }
    if (clock > 1.5) { mode = 'laid'; Deck.sound('tick', .8); for (const o of things) { o.z = o.home[1]; o.d = 0; o.top = 0; } lay(); $('t-say').textContent = REST; if (queue) { const v = queue; queue = 0; pull(v); } }
  }

  // Where along +z the pointer has gone, from the way +z looks on screen.
  function reach(e) { const m = world.matrixWorld.elements, k = Math.hypot(m[0], m[1], m[2]), x = m[8] / k, y = m[9] / k; return (e.ux * x + e.uy * y) / (x * x + y * y) / U; }
  const local = p => [(p.x - table.position.x) / U, (p.y - table.position.y) / U, (p.z - table.position.z) / U];
  function onCloth(e) {
    if (!cloth.visible || mode === 'reset' || mode === 'gone' || mode === 'auto') return false;
    const o = local(e.o), d = [e.d.x, e.d.y, e.d.z];
    let k = (.02 - o[1]) / d[1], x = o[0] + d[0] * k, z = o[2] + d[2] * k;
    if (Math.abs(x) < CW / 2 + .02 && z > BACK + s && z < FRONT + .03) return true;
    k = (FRONT + .02 - o[2]) / d[2]; x = o[0] + d[0] * k; const y = o[1] + d[1] * k;
    return Math.abs(x) < CW / 2 + .02 && y < .03 && y > -DROP - s - .04;
  }

  Deck.scene({
    id: 'cloth', w: 12, h: 9.5, tilt: [.44, -.42],
    goal: 'Pull faster: plate moves less than 5 cm.',
    more: ['Snap the cloth by hand, plate under 2 cm', 'Plate moves 8 cm or more, nothing falls'],
    ask: { q: 'First, pull the cloth at walking pace, 1 m/s. What will the dishes do?', a: ['Stay where they were', 'Most ride along and fall', 'Slide backwards'], right: 1, why: 'A slow pull gives friction half a second to drag them up to the speed of the cloth.' },
    best: { show: v => v.toFixed(1) + ' cm', low: true },
    grab(e) { if (!onCloth(e)) return false; hand = { s0: s, to: s, at: [[performance.now(), 0]], v: 0 }; mine = true; mode = 'hand'; slow = 1; told = false; $('t-say').textContent = 'You have the cloth. Drag it toward you, slowly or in one snap.'; return true; },
    drag(e) {
      if (!hand) return; const r = reach(e), t = performance.now(); hand.to = Math.max(hand.to, hand.s0 + r);
      hand.at.push([t, r]); while (hand.at.length > 2 && t - hand.at[0][0] > 60) hand.at.shift();
      const [a, b] = [hand.at[0], hand.at[hand.at.length - 1]]; hand.v = b[0] - a[0] > 8 ? clamp((b[1] - a[1]) / (b[0] - a[0]) * 1000, 0, 8) : hand.v;
      if (mode === 'auto' && hand.v > want + .1) { speed.set(hand.v); pull(hand.v); }   // the snap is still speeding up
    },
    drop() { if (hand && mode === 'hand' && hand.v > .6 && s > .01) { const v = clamp(hand.v, .2, 8); speed.set(v); pull(v); } else if (hand && mode === 'hand' && s > .01) $('t-say').textContent = 'You stopped, and the dishes stopped with the cloth. Pull again.'; hand = null; Deck.wake(6); },
    init(g) {
      world = g; table = new THREE.Group(); table.scale.setScalar(U); table.position.set(.35, .75, 0); g.add(table); Deck.shade(g, 13, 7.5, .35, -3.2, 0, .75);
      makeTable(); makeCloth(); setTable(); lay();
      blobs = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshStandardMaterial({ color: 0x5c0618, roughness: .1, envMap: Deck.env }), 26); blobs.frustumCulled = false; blobs.count = 0; table.add(blobs);
      fire = new Deck.Fire(g, 60);
      speed = Deck.range('t-v', v => v.toFixed(1) + ' m/s');
      Deck.click('t-go', () => { Deck.wake(8); mine = false; pull(speed.value); });
      Deck.click('t-reset', () => { queue = 0; reset(); });
          },
    step(dt, t) {
      if (mode === 'reset') relay(dt);
      else if (mode !== 'laid') advance(dt * slow, true);
      show(dt, t);
      if (mode !== 'reset' && vc > .05 && BACK + s < FRONT) Deck.hum('slide', clamp(vc / 5) * .7);
      for (const o of things) if (o.fall && !o.crash && o.y < -.7) { o.crash = true; Deck.sound(o.name === 'candle' ? 'thud' : o.foot > .08 ? 'steel' : 'glass', o.foot > .08 ? .35 : .8); }   // out of sight, it meets the floor
    },
    heat: () => mode === 'reset' ? 0 : Math.max(clamp(vc / 6) * (mode === 'gone' ? 0 : 1), Math.max(...things.map(o => o.fall && !dead(o) ? .5 : clamp(o.v / 1.5))))
  });

  function advance(sim, draw) {
    if (!sim) return;
    const N = Math.max(1, Math.ceil(sim * 960)), h = sim / N, gone = () => BACK + s >= FRONT;
    for (let i = 0; i < N; i++) {
      let target = want, acc = Math.max(3, want * want / .04);     // up to speed within 2 cm
      if (mode === 'hand') {
        target = hand ? clamp((hand.to - s) / .03, 0, 8) : 0; acc = 260;
        if (hand && hand.v > 1.4 && s > .05) { const v = clamp(Math.max(hand.v, vc), .2, 8); speed.set(v); pull(v); }
        want = Math.max(.2, target); peak = Math.max(peak, vc);
      }
      if (gone()) { target = 0; acc = want * want / .3 + .5; }     // the hands slow down once it is off
      vc += clamp(target - vc, -acc * h, acc * h); s += vc * h;
      if (gone() && vc < .05) held += h;
      if (things[0].z + things[0].foot > BACK + s && !things[0].fall && s > 0) under += h;
      for (const o of things) { dishStep(o, h); o.top = Math.max(o.top || 0, o.v); }
    }
    if (draw && cloth.visible && s > 0) {
      const M = Math.ceil(sim * 300); for (let i = 0; i < M; i++) clothStep(sim / M);
      let y = -9; for (let i = 1; i < P.length; i += 3 * 7) y = Math.max(y, P[i]);
      if (y < -.85) cloth.visible = false; else skin();
    }
    for (const q of drops) { q.age += sim; if (q.age > 0) { q.v.y -= G * sim; q.p.addScaledVector(q.v, sim); } }
    // Back to normal speed once the dishes have stopped
    if (mode === 'auto' && gone() && still()) slow = lerp(slow, 1, .12);
    if (!told && gone() && still()) { verdict(); if (mode === 'hand') mode = 'auto'; }
    if (told && (!draw || !cloth.visible)) { mode = 'gone'; vc = 0; }
    figures();
  }

  function show(dt, t) {
    for (const o of things) {
      o.g.visible = !dead(o); o.g.position.set(o.x, o.y, o.z); o.g.rotation.x = o.a - o.rock * .8;
      if (o.name === 'glass') { const w = o.body.wine; w.visible = !o.fall || o.fall < .12; o.body.top.rotation.x = clamp(o.rock * 6, -.35, .35); }
      if (o.name === 'candle') {
        const lit = !o.fall; o.body.wax.emissiveIntensity = lit ? 1 : 0; flameLight = lerp(flameLight, lit ? 1 : 0, 1 - Math.exp(-dt * 12));
        const x = table.position.x + o.x * U, y = table.position.y + (o.y + .272) * U, z = table.position.z + o.z * U;
        if (lit) {
          for (let i = Deck.some(dt * 34); i--;) fire.emit(0, x, y - .07, z, .16 + Math.random() * .03, .42 + Math.random() * .16, (Math.random() - .5) * .05, .1, -clamp(o.v * slow * 1.5, 0, .5));
          for (const q of fire.p) if (q.kind === 0) q.z += (o.z - (o.was ?? o.z)) * U;   // the flame goes with its wick
          Deck.lamp(world, V3(x, y + .4, z - 1), .45 + .05 * Math.sin(t * 17) + .04 * Math.sin(t * 29));
        } else if (o.fall) for (const q of fire.p) if (q.kind === 0) q.age = 1;
        o.was = o.z;
        if (o.fall && o.fall < .5 && Math.random() < .4) fire.emit(1, x, table.position.y + (o.y + .25) * U, z, .15, .9, 0, .8, 0);
      }
    }
    fire.step(dt, t);
    blobs.count = drops.length; drops.forEach((q, i) => { fakeM.position.copy(q.p); fakeM.scale.setScalar(q.age > 0 && q.p.y > -1.4 ? q.r : 0); fakeM.updateMatrix(); blobs.setMatrixAt(i, fakeM.matrix); }); blobs.instanceMatrix.needsUpdate = true;
  }
}
