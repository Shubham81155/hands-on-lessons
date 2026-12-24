/* Slide 4: two rocket sleds, F = ma. 1 scene unit = 1 m; x is each sled's nose distance from the start line.
   Each lane scrolls under its own sled, so its markers are always true; the gap between the sleds is
   compressed on screen to keep both in frame, and the scale at the back shows the real gap.
   Also defines Deck.jet: exhaust plume, lit smoke, textures and arrows, used by rocket.js too. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring, LIME } = Deck;
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a);
  const ease = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

  // --- Shared tools ---------------------------------------------------------------------------
  function tex(w, h, draw) {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
    draw(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; return t;
  }
  // Stains and grain over a canvas, wrapping at the edges.
  function grime(c, w, h, n = 260, dark = .06) {
    for (let i = 0; i < n; i++) {
      const x = N() * w, y = N() * h, r = 4 + N() ** 3 * w * .16, k = N() < .6 ? '0,0,0' : '255,255,255';
      for (const o of [-w, 0, w]) {
        const g = c.createRadialGradient(x + o, y, 0, x + o, y, r);
        g.addColorStop(0, `rgba(${k},${dark * N()})`); g.addColorStop(1, `rgba(${k},0)`);
        c.fillStyle = g; c.fillRect(x + o - r, y - r, 2 * r, 2 * r);
      }
    }
    for (let i = 0; i < w * h / 90; i++) { c.fillStyle = N() < .5 ? 'rgba(0,0,0,.09)' : 'rgba(255,255,255,.07)'; c.fillRect(N() * w, N() * h, 1.5, 1.5); }
  }
  const STENCIL = '"Archivo Narrow",Archivo,"Arial Narrow",Arial,sans-serif';
  const checker = (c, x, y, w, h, n, a = '#f4f4f0', b = '#111317') => {
    const s = h / n, m = Math.round(w / s);
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) { c.fillStyle = (i + j) % 2 ? a : b; c.fillRect(x + i * w / m, y + j * s, w / m + .5, s + .5); }
  };

  // Tiling cloud noise, looked up by the smoke instead of computed per pixel.
  let cloud;
  function noise() {
    if (cloud) return cloud;
    const S = 128, d = new Uint8Array(S * S * 4), f = new Float32Array(S * S);
    for (let o = 0, n = 4, k = .5; o < 5; o++, n *= 2, k *= .55) {
      const L = Array.from({ length: n * n }, N), at = (i, j) => L[(j % n) * n + i % n];
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = x / S * n, v = y / S * n, i = Math.floor(u), j = Math.floor(v), a = ease(0, 1, u - i), b = ease(0, 1, v - j);
        f[y * S + x] += k * lerp(lerp(at(i, j), at(i + 1, j), a), lerp(at(i, j + 1), at(i + 1, j + 1), a), b);
      }
    }
    f.forEach((v, i) => { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = clamp(v / 1.05) * 255; d[i * 4 + 3] = 255; });
    cloud = new THREE.DataTexture(d, S, S, THREE.RGBAFormat);
    cloud.wrapS = cloud.wrapT = THREE.RepeatWrapping; cloud.magFilter = THREE.LinearFilter; cloud.minFilter = THREE.LinearMipmapLinearFilter;
    cloud.generateMipmaps = true; cloud.needsUpdate = true;
    return cloud;
  }

  const premul = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };

  /* Billowing smoke, steam and dust: camera-facing puffs lit from above, and by the flame while young.
     tone 0 soot to 1 steam; glow is how much fire is inside it; lane lets a whole group be scrolled. */
  class Puffs {
    constructor(g, n = 150) {
      this.n = n; this.next = 0; this.p = Array.from({ length: n }, () => ({ age: 1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, grow: 0, seed: 0, glow: 0, tone: 0 }));
      const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
      geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.instanceCount = n;
      this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      geo.setAttribute('at', this.at); geo.setAttribute('info', this.info);
      this.mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: noise() } }, ...premul,
        vertexShader: `attribute vec4 at, info; varying vec2 u, r; varying vec4 k;
          void main(){ k = info; u = position.xy; float a = info.y * 6.3 + info.x * (fract(info.y * 7.) - .5) * 1.6;
            r = mat2(cos(a), sin(a), -sin(a), cos(a)) * u;
            vec4 p = modelViewMatrix * vec4(at.xyz, 1.); p.xy += u * at.w * length(modelViewMatrix[0].xyz);
            gl_Position = info.x >= 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * p; }`,
        fragmentShader: `uniform sampler2D map; varying vec2 u, r; varying vec4 k;
          void main(){
            float n = texture2D(map, r * .22 + k.y).r, m = texture2D(map, r * .5 - k.y * 1.7).r;
            float a = smoothstep(1., .25, length(u) + (n - .5) * 1.5 + (m - .5) * .5) * smoothstep(0., .07, k.x) * pow(1. - k.x, 1.4) * smoothstep(1., .75, length(u));
            float light = .62 + u.y * .3 + (n - .5) * .9 + (m - .5) * .7;
            vec3 c = mix(vec3(.05, .045, .045), vec3(.86, .86, .88), k.w) * light;
            float f = k.z * exp(-k.x * 7.) * (.5 + m);
            c += vec3(1., .42, .1) * f;
            a *= .62; gl_FragColor = vec4(c * a, a); }`
      });
      const m = this.mesh = new THREE.Mesh(geo, this.mat); m.frustumCulled = false; m.renderOrder = 4; g.add(m);
    }
    emit(x, y, z, size, life, o = {}) {
      const p = this.p[this.next]; this.next = (this.next + 1) % this.n;
      Object.assign(p, { x, y, z, size, life, age: 0, vx: 0, vy: 0, vz: 0, grow: 1, glow: 0, tone: .7, floor: -99, lane: 0, drag: 1.5, seed: N() }, o);
    }
    shift(lane, dx) { for (const p of this.p) if (p.lane === lane) p.x += dx; }
    clear() { for (const p of this.p) p.age = 1; }
    step(dt) {
      this.p.forEach((p, i) => {
        if (p.age < 1) {
          p.age += dt / p.life; p.size += p.grow * dt * (1.1 - p.age);
          const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy = p.vy * k + .5 * dt; p.vz *= k;
          p.x += p.vx * dt; p.y = Math.max(p.floor + p.size * .45, p.y + p.vy * dt); p.z += p.vz * dt;
        }
        this.at.setXYZW(i, p.x, p.y, p.z, p.size); this.info.setXYZW(i, Math.min(1, p.age), p.seed, p.glow, p.tone);
      });
      this.at.needsUpdate = this.info.needsUpdate = true;
    }
  }

  /* Rocket exhaust: one sheet that turns about its own axis to face the camera. Fast torn noise, a white-hot
     core with shock diamonds, and a soft halo. set(from, dir, length, exitRadius, power). */
  class Plume {
    constructor(g) {
      const geo = new THREE.PlaneGeometry(2, 1, 1, 1); geo.translate(0, .5, 0);
      this.u = { t: { value: 0 }, from: { value: V3() }, dir: { value: V3(0, -1, 0) }, len: { value: 1 }, r: { value: .3 }, s: { value: N() * 40 } };
      const m = this.mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
        uniforms: this.u, ...premul, side: THREE.DoubleSide,
        vertexShader: `uniform vec3 from, dir; uniform float len, r; varying vec2 u;
          void main(){ u = vec2(position.x * 3.4, position.y);
            vec4 a = modelViewMatrix * vec4(from + dir * position.y * len, 1.); vec3 d = normalize((modelViewMatrix * vec4(dir, 0.)).xyz);
            vec3 q = cross(d, normalize(a.xyz)); a.xyz += normalize(q) * position.x * r * 3.4 * length(modelViewMatrix[0].xyz);
            gl_Position = projectionMatrix * a; }`,
        fragmentShader: `uniform float t, len, r, s; varying vec2 u;
          float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float v(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p){ return .55 * v(p) + .29 * v(p * 2.1 + 7.) + .16 * v(p * 4.3 + 3.); }
          void main(){
            float y = u.y, L = y * len / r;                              // L: distance in exit radii
            float n = fbm(vec2(u.x * .9 + s, L * .42 - t * 7.)), n2 = fbm(vec2(u.x * 2.1 - s, L * .8 - t * 13.));
            float x = u.x + (n - .5) * 2.6 * y;
            float wide = (1. + 1.15 * (1. - exp(-y * 3.2))) * pow(max(1. - y, 0.), .42);
            float body = 1. - abs(x) / max(wide, .001);
            float a = smoothstep(0., .42, body - n2 * (.1 + y * 1.05)) * smoothstep(1., .8, y);
            float hot = clamp(a * (1.45 - y * 1.25), 0., 1.) * smoothstep(-.25, .75, body + .25 * (1. - y));
            float gem = pow(.5 + .5 * cos(L * 2.3 - .6), 5.) * exp(-y * 3.6) * smoothstep(.35, .95, body);
            vec3 c = mix(vec3(.55, .06, .01), vec3(1., .34, .03), smoothstep(.05, .35, hot));
            c = mix(c, vec3(1., .72, .24), smoothstep(.3, .62, hot));
            c = mix(c, vec3(1., .96, .82), smoothstep(.6, .95, hot));
            c += vec3(.55, .7, 1.) * gem * .8;
            float halo = exp(-u.x * u.x * .55) * smoothstep(0., .14, y) * smoothstep(1., .1, y) * smoothstep(3.4, 2., abs(u.x)) * .3 * (.8 + .4 * n);
            a *= .94;
            gl_FragColor = vec4(c * a * 1.15 + vec3(1., .36, .08) * halo * (1. - a), a * .85);
          }`
      }));
      m.frustumCulled = false; m.renderOrder = 6; m.visible = false; g.add(m);
    }
    set(from, dir, len, r, power, t) {
      this.mesh.visible = power > .02; if (!this.mesh.visible) return;
      const u = this.u; u.t.value = t % 100; u.from.value.copy(from); u.dir.value.copy(dir); u.r.value = r * (.75 + .25 * power);
      u.len.value = Math.max(.05, len * power * (.94 + .05 * Math.sin(t * 47) + .05 * Math.sin(t * 71)));
    }
  }
  // Warm light pooled on the ground: scale it, set opacity.
  function pool(g) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0, map: tex(128, 128, (c, w) => {
      const q = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2); q.addColorStop(0, '#ffb070'); q.addColorStop(.3, '#a8481a'); q.addColorStop(.65, '#3a1405'); q.addColorStop(1, '#000');
      c.fillStyle = q; c.fillRect(0, 0, w, w);
    }) }));
    m.rotation.x = -Math.PI / 2; m.renderOrder = 2; g.add(m); return m;
  }
  // Solid arrow along +y from its origin. size(length) rescales the shaft, not the head.
  function arrow(g, color, r = .09) {
    const a = new THREE.Group(), mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthTest: false });
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 20), mat), h = new THREE.Mesh(new THREE.ConeGeometry(r * 2.6, r * 5.4, 28), mat);
    s.renderOrder = h.renderOrder = 8; a.add(s, h); g.add(a); a.mat = mat;
    a.size = l => { const head = Math.min(r * 5.4, l * .6), k = head / (r * 5.4); h.scale.set(k, k, k); s.scale.set(1, l - head, 1); s.position.y = (l - head) / 2; h.position.y = l - head / 2; };
    a.size(1); return a;
  }
  // Tube between two points.
  function tube(g, a, b, r, mat, seg = 14) {
    const p = V3(...a), q = V3(...b), m = part(g, rod(r, p.distanceTo(q), seg), mat);
    m.position.copy(p).lerp(q, .5); m.quaternion.setFromUnitVectors(V3(0, 1, 0), q.sub(p).normalize()); return m;
  }
  function slab(pts, depth, bevel = .03, curve = 12) {
    const s = pts instanceof THREE.Shape ? pts : new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    return new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: curve });
  }
  // Merge the still meshes under a group by material, so a detailed machine costs a handful of draw calls.
  function bake(g, keep = []) {
    g.updateMatrixWorld(true);
    const inv = g.matrixWorld.clone().invert(), sets = new Map(), skip = o => keep.includes(o) || o.parent !== g && skip(o.parent);
    g.traverse(o => { if (o !== g && o.isMesh && !o.isInstancedMesh && !Array.isArray(o.material) && !o.material.transparent && o.visible && !skip(o)) { const k = o.material.uuid + o.castShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(o); } });
    for (const list of sets.values()) {
      if (list.length < 2) continue;
      const geos = list.map(o => { const q = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); return q.applyMatrix4(inv.clone().multiply(o.matrixWorld)); }), out = new THREE.BufferGeometry();
      for (const [k, n] of [['position', 3], ['normal', 3], ['uv', 2]]) {
        const a = new Float32Array(geos.reduce((x, q) => x + q.attributes.position.count * n, 0)); let i = 0;
        for (const q of geos) { a.set(q.attributes[k].array, i); i += q.attributes.position.count * n; }
        out.setAttribute(k, new THREE.BufferAttribute(a, n));
      }
      const m = new THREE.Mesh(out, list[0].material); m.castShadow = list[0].castShadow; m.receiveShadow = true;
      list.forEach(o => o.parent.remove(o)); g.add(m);
    }
  }
  Deck.jet = { bake, tex, grime, checker, STENCIL, Puffs, Plume, pool, arrow, tube, slab, ease };

  // --- The sleds -----------------------------------------------------------------------------
  const RAIL = .3, GAUGE = .56, PLATE = .092, NOZZLE = -4.72, AXIS = .98;            // sled frame: nose at x = 0, tail behind it, y = 0 on the rail head
  function build(g, you) {
    const s = new THREE.Group(); g.add(s);
    const steel = metal(0xd4d8de, .24), dark = metal(0x858b93, .42), casing = you ? metal(0xb4bac2, .3) : metal(0xa9adb3, .36), brass = metal(0xd9a441, .28);
    const frame = you ? paint(0xc8f020, .3) : paint(0xdfe3e8, .34), trim = you ? paint(0x17191d, .4) : paint(0x6d737b, .4), iron = paint(0x24272c, .5);
    const lie = m => { m.rotation.z = Math.PI / 2; return m; };

    // Slippers wrapped round the rail heads
    const c = new THREE.Shape([[-.19, .15], [.19, .15], [.19, -.17], [.05, -.17], [.05, -.1], [.12, -.1], [.12, .02], [-.12, .02], [-.12, -.1], [-.05, -.1], [-.05, -.17], [-.19, -.17]].map(p => new THREE.Vector2(...p)));
    for (const x of [-4.05, -1.35]) for (const z of [-GAUGE, GAUGE]) {
      const m = part(s, slab(c, .5, .015), dark, x - .25, 0, z); m.rotation.y = Math.PI / 2;
      part(s, new THREE.BoxGeometry(.34, .2, .2), frame, x, .24, z);
      for (const k of [-.17, .17]) part(s, new THREE.CylinderGeometry(.035, .035, .06, 6), brass, x + k, .18, z + (z > 0 ? .14 : -.14));
    }
    // Welded space frame
    for (const z of [-GAUGE, GAUGE]) {
      tube(s, [-4.45, .36, z], [-.75, .36, z], .075, frame);
      tube(s, [-4.3, .98, z], [-1.95, .98, z], .05, frame);
      for (let i = 0; i < 4; i++) { const x = -4.3 + i * .783; tube(s, [x, .36, z], [x, .98, z], .042, frame); if (i < 3) tube(s, [x, .36, z], [x + .783, .98, z], .032, frame); }
      tube(s, [-1.95, .98, z], [-1.8, .4, z], .05, frame);
    }
    for (const x of [-4.4, -3.52, -2.74, -1.95, -.8]) { const m = part(s, rod(.06, GAUGE * 2, 14), frame, x, .36); m.rotation.x = Math.PI / 2; }
    part(s, slab([[-1.88, -.6], [-.68, -.6], [-.68, .6], [-1.88, .6]], .05, .012), trim, 0, .44, 0).rotation.x = Math.PI / 2;

    // Solid rocket motor: cased, strapped, with a turned nozzle
    lie(part(s, rod(.4, 2.05, 56), casing, -3.18, AXIS));
    const dome = lie(part(s, new THREE.SphereGeometry(.4, 40, 16, 0, 6.2832, 0, Math.PI / 2), casing, -2.155, AXIS)); dome.rotation.z = -Math.PI / 2; dome.scale.y = .55;
    lie(part(s, rod(.09, .16, 20), brass, -1.9, AXIS));
    for (const x of [-4.2, -2.16]) lie(part(s, ring(.36, .455, .1, 56), steel, x, AXIS));
    for (const x of [-3.75, -2.62]) { lie(part(s, ring(.38, .432, .15, 56), frame, x, AXIS)); for (const z of [-1, 1]) part(s, new THREE.BoxGeometry(.16, .12, .2), trim, x, AXIS, z * .5); }
    for (let i = 0; i < 14; i++) { const a = i / 14 * 6.2832; lie(part(s, new THREE.CylinderGeometry(.022, .022, .17, 6), dark, -4.2, AXIS + Math.sin(a) * .425, Math.cos(a) * .425)); }
    const bell = new THREE.LatheGeometry([[.33, 0], [.2, .1], [.135, .2], [.15, .27], [.2, .36], [.26, .47], [.3, .57], [.325, .6], [.3, .6], [.275, .56], [.235, .46], [.175, .35], [.12, .26]].map(p => new THREE.Vector2(...p)), 48);
    const hotmat = metal(0x6b6460, .38), noz = part(s, bell, hotmat, NOZZLE + .6, AXIS); noz.rotation.z = Math.PI / 2; hotmat.side = THREE.DoubleSide;
    const casTex = tex(512, 128, (k, w, h) => {
      k.fillStyle = you ? LIME : '#f2f3f0'; k.fillRect(0, 0, w, h); checker(k, 0, 0, 70, h, 4); checker(k, w - 70, 0, 70, h, 4);
      k.fillStyle = '#111317'; k.textAlign = 'center'; k.textBaseline = 'middle'; k.font = `800 92px ${STENCIL}`; k.fillText(you ? 'SLED 1' : 'SLED 2', w / 2, h / 2 + 6);
    });
    for (const z of [-1, 1]) {                                          // number boards on the frame
      const b = part(s, new THREE.BoxGeometry(1.5, .375, .02), iron, -3.12, .665, z * (GAUGE + .07));
      const d = new THREE.Mesh(new THREE.PlaneGeometry(1.46, .345), new THREE.MeshStandardMaterial({ map: casTex, roughness: .5, envMap: Deck.env, envMapIntensity: .35 }));
      d.position.set(-3.12, .665, z * (GAUGE + .084)); if (z < 0) d.rotation.y = Math.PI; d.receiveShadow = true; s.add(d);
    }
    tube(s, [-1.84, AXIS, 0], [-1.84, .5, .2], .022, brass, 8);          // igniter lead

    // Steel ballast plates on four guide rods: stack height is proportional to mass
    const plates = [], corner = .1, P = .56;
    const o = new THREE.Shape(); o.moveTo(-P + corner, -P); o.lineTo(P - corner, -P); o.lineTo(P, -P + corner); o.lineTo(P, P - corner); o.lineTo(P - corner, P); o.lineTo(-P + corner, P); o.lineTo(-P, P - corner); o.lineTo(-P, -P + corner);
    const pg = slab(o, 1 - .16, .0); pg.rotateX(-Math.PI / 2); pg.translate(0, .08, 0);
    const pa = metal(0x9da3ab, .36), pb = you ? paint(0xc8f020, .35) : paint(0xe8ebee, .35);
    for (let i = 0; i < 16; i++) plates.push(part(s, pg, i % 4 === 3 ? pb : pa, -1.28, .47 + i * PLATE, 0));
    for (const x of [-1.68, -.88]) for (const z of [-.4, .4]) { part(s, rod(.03, 1.66, 10), steel, x, 1.28, z); part(s, new THREE.CylinderGeometry(.062, .062, .07, 6), brass, x, 2.08, z); }

    // Wedge nose and its braces
    const wedge = new THREE.Shape([[-.68, .2], [0, .2], [0, .27], [-.55, 1.12], [-.68, 1.12]].map(p => new THREE.Vector2(...p)));
    part(s, slab(wedge, 1.14, .025), frame, 0, 0, -.57);
    const nose = tex(256, 256, (k, w, h) => { checker(k, 0, 0, w, h, 4, you ? LIME : '#f2f3f0'); });
    const nd = new THREE.Mesh(new THREE.PlaneGeometry(1.12, .92), new THREE.MeshStandardMaterial({ map: nose, roughness: .45, envMap: Deck.env, envMapIntensity: .4 }));
    nd.position.set(-.275 + .034, .695 + .022, 0); nd.rotation.set(0, Math.PI / 2, 0); nd.rotation.order = 'YXZ'; nd.rotation.x = -Math.atan2(.55, .85); s.add(nd);
    for (const z of [-1, 1]) {                                          // round target on the cheeks
      const t = new THREE.Mesh(new THREE.CircleGeometry(.15, 32), new THREE.MeshBasicMaterial({ map: tex(128, 128, (k, w) => { k.fillStyle = '#f4f4f0'; k.fillRect(0, 0, w, w); k.fillStyle = '#111317'; for (const a of [0, Math.PI]) { k.beginPath(); k.moveTo(w / 2, w / 2); k.arc(w / 2, w / 2, w / 2, a, a + Math.PI / 2); k.fill(); } }), color: 0xcfcfcf }));
      t.position.set(-.45, .48, z * .605); if (z < 0) t.rotation.y = Math.PI; s.add(t);
    }
    const scoop = part(s, slab([[-.5, -.2], [-.18, .14], [-.28, .18], [-.6, -.1]], .34, .01), dark, -.3, .06, -.17);  // water brake
    scoop.castShadow = false;
    bake(s, plates); return { s, plates, hot: hotmat };
  }

  // --- State ---------------------------------------------------------------------------------
  const LAST = 100, STOP = 42, S = 1.3;                                            // finish line, and braking distance after it, in m
  let F = 20, M = 1000, run = false, T = 0, g0, fire, puffs, ruler;
  const lanes = [{ z: 1.32, tag: 's-you', out: 's-t' }, { z: -1.42, tag: 's-rival', out: 's-r' }];
  lanes.forEach(l => Object.assign(l, { x: 0, v: 0, a: 0, cross: 0, X: 0, power: 0 }));
  const time = a => Math.sqrt(2 * LAST / a), fmt = n => n.toLocaleString('en-US');

  function reset() {
    run = false; T = 0;
    for (const l of lanes) { l.x = l.v = 0; l.cross = 0; $(l.out).textContent = '–'; }
    puffs?.clear();
  }
  function go() {
    reset(); run = true; Deck.sound('boom', .35 + F / 120); Deck.wake(6);
    // The first blast against the ground.
    for (const l of lanes) for (let i = 0; i < 16; i++) puffs.emit(l.X + NOZZLE - .4 - N() * 1.4, RAIL + .3 + N() * .5, l.z + (N() - .5) * .8, .3 + N() * .3, 1.3 + N() * 1.2, { vx: -2 - N() * 7, vy: N() * 1.4, vz: (N() - .5) * 3.4, grow: 1.1, glow: .8, tone: .75, floor: 0, lane: l.i });
  }
  function figures() {
    const a = F * 1000 / M;
    lanes[0].a = a; lanes[1].a = 10; lanes[0].f = F; lanes[1].f = 20; lanes[0].m = M; lanes[1].m = 2000;
    $('s-a').textContent = a.toFixed(1) + ' m/s²';
    $('s-you').textContent = `You\n${F} kN, ${fmt(M)} kg`;
    for (const l of lanes) if (l.sled) {
      const n = l.m / 250;
      l.sled.plates.forEach((p, i) => { const k = clamp(n - i); p.visible = k > .02; p.scale.y = PLATE * k; });
      l.arrow.size(l.f * .05);
    }
  }

  // --- Scenery -------------------------------------------------------------------------------
  const HALF = 19, TILE = 6;
  function track(g, l) {
    const W = 2.7, mk = blur => tex(1024, 512, (c, w, h) => {
      c.fillStyle = '#6f7378'; c.fillRect(0, 0, w, h);
      grime(c, w, h, 240, .16);
      const m = y => h / 2 + y / W * h;                                    // metres across the lane
      c.fillStyle = 'rgba(20,20,22,.5)'; c.fillRect(0, m(-.3), w, m(.3) - m(-.3));
      for (const s of [-1, 1]) { const q = c.createLinearGradient(0, m(s * GAUGE - .3), 0, m(s * GAUGE + .3)); q.addColorStop(0, 'rgba(15,15,17,0)'); q.addColorStop(.5, 'rgba(15,15,17,.75)'); q.addColorStop(1, 'rgba(15,15,17,0)'); c.fillStyle = q; c.fillRect(0, m(s * GAUGE - .3), w, m(.6) - m(0)); }
      c.fillStyle = l.i ? '#d9dcdf' : LIME; for (const s of [-1, 1]) c.fillRect(0, m(s * 1.12 - .035), w, m(.07) - m(0));
      if (!blur) { c.fillStyle = 'rgba(10,10,12,.75)'; for (const x of [0, w / 2]) c.fillRect(x, 0, 5, h); c.fillStyle = 'rgba(255,255,255,.18)'; for (const x of [5, w / 2 + 5]) c.fillRect(x, 0, 2, h); }
      if (blur) { const d = document.createElement('canvas'); d.width = 1; d.height = h; d.getContext('2d').drawImage(c.canvas, 0, 0, 1, h); c.drawImage(d, 0, 0, w, h);
        for (let i = 0; i < 240; i++) { const L = w * (.2 + N() * .7), x = N() * w, y = N() * h; c.fillStyle = `rgba(${N() < .5 ? '0,0,0' : '255,255,255'},${N() * .09})`; for (const o of [-w, 0]) c.fillRect(x + o, y, L, 1 + N() * 4); } }
    });
    const lay = (map, y, more) => {
      map.wrapS = THREE.RepeatWrapping; map.repeat.x = 2 * HALF / TILE;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2 * HALF, W), new THREE.MeshLambertMaterial({ map, ...more }));
      m.rotation.x = -Math.PI / 2; m.position.set(0, y, l.z); m.receiveShadow = true; g.add(m); return m;
    };
    l.sharp = lay(mk(false), .002); l.smear = lay(mk(true), .006, { transparent: true, opacity: 0, depthWrite: false });
    // Rails: true flat-bottomed section
    const sec = new THREE.Shape([[-.15, 0], [.15, 0], [.15, .025], [.03, .06], [.03, .2], [.085, .225], [.085, .29], [.07, .3], [-.07, .3], [-.085, .29], [-.085, .225], [-.03, .2], [-.03, .06], [-.15, .025]].map(p => new THREE.Vector2(...p)));
    const rg = new THREE.ExtrudeGeometry(sec, { depth: 2 * HALF, bevelEnabled: false }), rm = metal(0xc4cad2, .38); rm.metalness = .7;
    for (const s of [-1, 1]) part(g, rg, rm, -HALF, 0, l.z + s * GAUGE).rotation.y = Math.PI / 2;
    // Base plates with bolts, one pair a metre
    l.clips = new THREE.InstancedMesh(new THREE.BoxGeometry(.2, .05, .52), metal(0x565a60, .5), 2 * HALF * 2); l.clips.frustumCulled = false; g.add(l.clips);
    const q = new THREE.Matrix4(); for (let i = 0; i < 2 * HALF; i++) for (const s of [0, 1]) l.clips.setMatrixAt(i * 2 + s, q.makeTranslation(-HALF + i, .025, l.z + (s ? GAUGE : -GAUGE)));

    // Everything planted at a distance along this lane
    l.fixed = new THREE.Group(); g.add(l.fixed);
    const side = l.i ? -1 : 1, white = paint(0xe9ecee, .4), post = metal(0x8d939b, .4);
    const board = (d, text) => {
      const t = tex(256, 128, (c, w, h) => {
        c.fillStyle = l.i ? '#eef0f0' : LIME; c.fillRect(0, 0, w, h); c.fillStyle = '#111317'; c.fillRect(0, 0, w, 10); c.fillRect(0, h - 10, w, 10);
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 84px ${STENCIL}`; c.fillText(text, w / 2, h / 2 + 6, w - 24);
      });
      const b = new THREE.Group(), y = l.i ? .62 : .27; b.position.set(d, 0, l.z + side * (l.i ? 1.3 : 1.12)); l.fixed.add(b);
      const mm = new THREE.MeshStandardMaterial({ map: t, roughness: .5, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .25 });
      const m = part(b, new THREE.BoxGeometry(.98, .46, .05), [white, white, white, white, mm, mm], 0, y, 0); if (!l.i) m.rotation.x = -.3;
      for (const x of [-.4, .4]) part(b, rod(.03, y, 8), post, x, y / 2, -.04);
    };
    board(0, 'START'); for (let d = 10; d < 100; d += 10) board(d, d + ' m'); board(100, '100 m');
    const line = (d, w, draw) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 2.7), new THREE.MeshLambertMaterial({ map: tex(128, 512, draw) })); m.rotation.x = -Math.PI / 2; m.position.set(d, .008, l.z); m.receiveShadow = true; l.fixed.add(m); };
    line(.12, .22, (c, w, h) => { c.fillStyle = '#f4f4f0'; c.fillRect(0, 0, w, h); });
    line(LAST + .6, 1.2, (c, w, h) => { c.save(); c.translate(w, 0); c.rotate(Math.PI / 2); checker(c, 0, 0, h, w, 3); c.restore(); });
    // Finish gantry: lattice posts and a checkered beam
    const gx = 0, top = 2.95, gate = new THREE.Group(); gate.position.x = LAST + .2; l.fixed.add(gate);
    for (const z of [-1.2, 1.2]) {
      for (const [a, b] of [[-.13, -.13], [.13, -.13], [.13, .13], [-.13, .13]]) tube(gate, [gx + a, 0, l.z + z + b], [gx + a, top + .3, l.z + z + b], .025, white, 8);
      for (let i = 0; i < 8; i++) for (const b of [-.13, .13]) tube(gate, [gx + (i % 2 ? .13 : -.13), i * .4, l.z + z + b], [gx + (i % 2 ? -.13 : .13), i * .4 + .4, l.z + z + b], .014, white, 6);
      part(gate, new THREE.BoxGeometry(.5, .08, .5), post, gx, .04, l.z + z);
    }
    const ck = tex(512, 80, (c, w, h) => checker(c, 0, 0, w, h, 3, l.i ? '#f4f4f0' : LIME)), cm = new THREE.MeshStandardMaterial({ map: ck, roughness: .5, emissive: 0xffffff, emissiveMap: ck, emissiveIntensity: .3 });
    part(gate, new THREE.BoxGeometry(.32, .46, 2.7), [cm, cm, white, white, white, white], gx, top + .1, l.z);
    bake(gate);
  }

  // True-scale strip of the whole 100 m, on the front face of the slab.
  const RW = 11.2, FRONT = 2.72, DEEP = .62;
  function strip(g) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(RW + 1.6, DEEP), new THREE.MeshBasicMaterial({ map: tex(2048, 100, (c, w, h) => {
      c.fillStyle = '#17191d'; c.fillRect(0, 0, w, h);
      const X = d => (.8 + d / 100 * RW) / (RW + 1.6) * w;
      c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 4; c.beginPath(); c.moveTo(X(0), 30); c.lineTo(X(100), 30);
      for (let d = 0; d <= 100; d += 10) { c.moveTo(X(d), 20); c.lineTo(X(d), d % 50 ? 40 : 48); } c.stroke();
      c.font = `700 40px ${STENCIL}`; c.textAlign = 'center'; for (const d of [0, 50, 100]) c.fillText(d + ' m', X(d), 88);
    }) }));
    ruler = new THREE.Group(); ruler.position.set(0, -DEEP / 2, FRONT + .012); g.add(ruler); ruler.add(m);
    for (const l of lanes) {
      l.dot = new THREE.Mesh(new THREE.CircleGeometry(.115, 32), new THREE.MeshBasicMaterial({ color: l.i ? 0xffffff : LIME }));
      l.dot.position.set(0, DEEP / 2 - .186, l.i ? .012 : .024); ruler.add(l.dot);
    }
  }

  const from = V3(), back = V3(-1, 0, 0);
  Deck.scene({
    id: 'sled', w: 17, h: 7, tilt: [.32, -.12],
    goal: 'More thrust, less mass: beat 2.5 seconds.',
    more: ['Tie with the rival at 3,000 kg or more', '3.00 s (within 0.01) at 2,500 kg or more'],
    ask: { q: 'Fire now: same rocket, half the rival’s mass. How long will you take?', a: ['Half the rival’s time', 'About 70% of its time', 'The same time'], right: 1, why: 'Half the mass doubles the acceleration, but time falls only with its square root: 3.16 s against 4.47 s.' },
    best: { show: v => v.toFixed(2) + ' s', low: true },
    tags: lanes.map(l => ({ el: $(l.tag), at: (l.at = V3()) })),
    tap(e) { const l = lanes[0]; for (let x = -4.4; x <= 0; x += .4) if (Deck.toRay(e, (l.X + x) * S, g0.position.y + 1.2 * S, l.z * S) < 1.1) return go(); },
    init(g) {
      const m = g0 = new THREE.Group(); m.position.y = -.85; m.scale.setScalar(S); g.add(m);
      part(m, new THREE.BoxGeometry(2 * HALF, DEEP, 2 * FRONT), new THREE.MeshLambertMaterial({ color: 0x3c4046 }), 0, -DEEP / 2 - .002, 0);
      lanes.forEach((l, i) => {
        l.i = i; track(m, l); l.sled = build(m, !i); l.sled.s.position.set(0, RAIL, l.z);
        l.arrow = arrow(m, i ? 0xffffff : LIME, .085); l.arrow.rotation.z = -Math.PI / 2;
        l.plume = new Plume(m); l.pool = pool(m); l.pool.position.set(0, .02, l.z);
      });
      for (const l of lanes) Object.assign($(l.tag).style, { whiteSpace: 'pre', textAlign: 'left', lineHeight: 1.2, fontSize: '15px', textShadow: '0 0 5px #14161a, 0 1px 3px #14161a' });
      $('s-you').style.color = LIME; $('s-rival').textContent = 'Rival: 20 kN, 2,000 kg';
      strip(m); fire = new Deck.Fire(m, 90); puffs = new Puffs(m, 190);
      Deck.range('s-f', v => { F = v; reset(); figures(); return v + ' kN'; });
      Deck.range('s-m', v => { M = v; reset(); figures(); return fmt(v) + ' kg'; });
      Deck.click('s-go', go); Deck.click('s-reset', reset);
    },
    step(dt, t) {
      if (run) { Deck.wake(.5); T += dt; }
      for (const l of lanes) {
        const x0 = l.x;
        l.on = run && !l.cross;
        if (l.on) {
          l.x = l.a * T * T / 2; l.v = l.a * T;
          if (l.x >= LAST) {
            l.cross = time(l.a); $(l.out).textContent = l.cross.toFixed(2) + ' s';
            Deck.sound(l.i ? 'tick' : 'pop', .8);
            if (l.i) { if (F === 20 && M === 1000) Deck.reveal('sled'); }
            else {
              const had = Deck.stars('sled'); Deck.score('sled', l.cross);
              if (l.cross < 2.5) Deck.done('sled');
              if (had >= 1 && M >= 3000 && Math.abs(l.cross - time(10)) < .005) Deck.award('sled', 2);
              if (had >= 2 && M >= 2500 && Math.abs(l.cross - 3) <= .01) Deck.award('sled', 3);
            }
          }
        } else if (l.cross) {                                              // motor cut: water brake, constant deceleration
          const vf = l.a * l.cross, tb = clamp(T - l.cross, 0, 2 * STOP / vf);
          l.v = vf * (1 - tb * vf / (2 * STOP)); l.x = LAST + vf * tb - vf * vf * tb * tb / (4 * STOP);
        }
        l.dx = l.x - x0;
      }
      const burn = lanes.reduce((p, l) => p + (l.on ? l.f / 80 : 0), 0), brake = Math.max(...lanes.map(l => l.cross ? l.v : 0));
      if (burn) Deck.hum('rocket', .3 + burn * .7); if (brake > 1) Deck.hum('steam', brake / 60);
      if (run && lanes.every(l => l.cross && l.v < .05)) run = false;
      const gap = lanes[0].x - lanes[1].x, sep = 3.7 * gap / (Math.abs(gap) + 12);
      const box = $('s-you').parentNode, px = Math.max(8, Math.min(box.clientWidth / 17, (box.clientHeight - 46) / 5.8)), half = 66 / px, edge = box.clientWidth / 2 / px;
      for (const l of lanes) {
        const X0 = l.X, k = l.i ? -1 : 1; l.X = 1.75 + k * sep / 2;
        const slide = l.X - X0 - l.dx, sh = l.on ? .012 : l.v > 1 ? .006 : 0, jx = (N() - .5) * sh, jy = N() * sh;
        l.sled.s.position.set(l.X + jx, RAIL + jy, l.z);
        l.fixed.position.x = l.X - l.x; l.fixed.children.forEach(c => c.visible = Math.abs(c.position.x + l.X - l.x) < HALF || c.position.x < 1 && c.type === 'Mesh' && l.x < HALF);
        const u = (l.x - l.X - HALF) / TILE; l.sharp.material.map.offset.x = l.smear.material.map.offset.x = u - Math.floor(u);
        l.smear.material.opacity = ease(9, 34, l.v); l.smear.visible = l.v > 9; l.sharp.visible = l.v < 34; l.clips.visible = l.v < 26; const cl = l.X - l.x; l.clips.position.x = cl - Math.floor(cl);
        if (l.dx || slide) puffs.shift(l.i, slide);

        // Fire, smoke, force
        l.power = lerp(l.power, l.on ? 1 : 0, 1 - Math.exp(-dt * (l.on ? 16 : 9)));
        const f = l.f / 60, len = 1.15 + f * 4.3; from.set(l.X + NOZZLE + .1, RAIL + AXIS, l.z);
        l.plume.set(from, back, len, .29 + f * .05, l.power, t + l.i * 3);
        l.sled.hot.emissive.setRGB(1, .2, .03).multiplyScalar(l.power * .3);
        l.pool.position.x = l.X + NOZZLE - len * .35; l.pool.scale.set(len * .75 + .8, 1.5, 1); l.pool.material.opacity = l.power * (.75 + .1 * Math.sin(t * 43));
        if (l.on && dt) {
          for (let i = Deck.some(dt * (26 + 30 * f)); i--;) puffs.emit(from.x - len * (.55 + N() * .4), from.y + (N() - .5) * .3, l.z + (N() - .5) * .3, .22 + f * .25, .9 + N() * .8, { vx: -3 + l.v * .12, vy: .1 + N() * .5, vz: (N() - .5) * .8, grow: 1.1, glow: .5, tone: .62 + N() * .15, floor: 0, lane: l.i });
          for (let i = Deck.some(dt * 22); i--;) fire.emit(2, from.x - .5, from.y, l.z, .04 + N() * .04, .4 + N() * .5, -9 - N() * 9, (N() - .4) * 3, (N() - .5) * 3);
          Deck.lamp(g0, V3(from.x - .7, from.y + .2, l.z), (l.i ? 1.1 : 1.3) + f);
        } else if (l.cross && l.v > 2 && dt) {
          for (let i = Deck.some(dt * 46); i--;) puffs.emit(l.X - .5 - N() * .5, RAIL + .1, l.z + (N() - .5) * 1.2, .16, .5 + N() * .5, { vx: 1 + N() * 4, vy: 1.6 + N() * 3, vz: (N() - .5) * 4, grow: 1.4, tone: 1, floor: 0, lane: 9 });
        }
        l.arrow.position.set(l.i ? l.X - 1.85 : l.X + .22, RAIL + (l.i ? 2.3 : .55), l.z); l.arrow.mat.opacity = l.on ? 1 : .38;
        // Rival's label behind its arrow, above it, yours beyond the tip of your arrow (or above it when there is no room).
        if (l.i) l.at.set((l.X - 1.95) * S - 98 / px, g0.position.y + (RAIL + 2.18) * S, l.z * S);
        else { const x = (l.X + .4 + l.f * .05) * S + half, room = x + half < edge; l.at.set(room ? x : edge - half, g0.position.y + (RAIL + (room ? .28 : .9)) * S, l.z * S); }
        l.dot.position.x = (Math.min(l.x, LAST) / LAST - .5) * RW;
      }
      fire.step(dt, t); puffs.step(dt);
    },
    heat: () => Math.max(...lanes.map(l => l.v)) / 60
  });
}
