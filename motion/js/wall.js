/* Slides 1 and 9: a dull slide built from 80 x 45 = 3,600 blocks, and steel balls to put through it.
   Every hit trades momentum: what the ball loses, the blocks gain. Lengths are scene units, 1 unit = 0.5 m. */
{
  const { $, lerp, clamp, range, click, scene, done, part, metal, rod, ring } = Deck;
  const NX = 80, NY = 45, S = .2, D = .22, SW = NX * S, SH = NY * S, FLOOR = -SH / 2, G = 19.6, UNIT = .5;
  const BLOCK = 1.2;                              // kg each, about 4.3 t of slide

  function paint(lines, foot) {
    const el = document.createElement('canvas'); el.width = 1920; el.height = 1080;
    const c = el.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1920, 1080);
    c.fillStyle = '#1f3f77'; c.fillRect(0, 0, 1920, 24); c.fillRect(0, 1010, 1920, 70);
    c.fillStyle = '#000'; c.font = '88px Calibri, Carlito, Arial, sans-serif'; c.textAlign = 'center';
    c.fillText('Newton’s Laws of Motion', 960, 170);
    c.textAlign = 'left'; c.font = '56px Calibri, Carlito, Arial, sans-serif';
    lines.forEach((s, i) => { c.fillText('•', 130, 330 + i * 112); c.fillText(s, 190, 330 + i * 112); });
    c.fillStyle = '#fff'; c.font = '34px Calibri, Carlito, Arial, sans-serif';
    c.fillText('PHYS 101', 50, 1057); c.textAlign = 'right'; c.fillText(foot, 1870, 1057);
    return el;
  }
  const LINES = ['First Law: objects at rest remain at rest', 'First Law (cont.): objects in motion remain in motion', 'Second Law: F = ma', 'Third Law: F₁₂ = −F₂₁', 'Momentum: p = mv', 'Any questions?'];

  // Free or standing blocks. Standing ones cost nothing until something touches them.
  class Wall {
    constructor(g, foot) {
      const n = this.n = NX * NY, box = new THREE.BoxGeometry(S, S, D), geo = new THREE.InstancedBufferGeometry();
      geo.index = box.index; Object.assign(geo.attributes, box.attributes); geo.instanceCount = n;
      const home = this.home = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) home.set([(i % NX + .5) * S - SW / 2, (Math.floor(i / NX) + .5) * S - SH / 2, 0], i * 3);
      this.p = new Float32Array(home); this.v = new Float32Array(n * 3);
      this.q = new Float32Array(n * 4); this.w = new Float32Array(n * 3);
      this.on = new Uint8Array(n);                // 0 standing, 1 moving, 2 settled
      this.quiet = new Float32Array(n);
      const at = (a, k) => { const b = new THREE.InstancedBufferAttribute(a, k); b.setUsage(THREE.DynamicDrawUsage); return b; };
      geo.setAttribute('home', new THREE.InstancedBufferAttribute(home, 3));
      geo.setAttribute('at', this.pa = at(this.p, 3)); geo.setAttribute('turn', this.qa = at(this.q, 4));
      const map = new THREE.CanvasTexture(paint(LINES, foot)); map.anisotropy = 8;
      const mat = new THREE.ShaderMaterial({
        uniforms: { map: { value: map } },
        vertexShader: `attribute vec3 home, at; attribute vec4 turn; varying vec2 u; varying float l, f;
          vec3 rot(vec4 q, vec3 v){ return v + 2. * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
          void main(){
            float loose = step(.0001, abs(turn.x) + abs(turn.y) + abs(turn.z));
            vec3 p = position * vec3(vec2(mix(1.04, 1., loose)), 1.);
            u = (home.xy + p.xy) / vec2(${SW.toFixed(1)}, ${SH.toFixed(1)}) + .5;
            vec3 n = normalize(mat3(modelMatrix) * rot(turn, normal));
            l = mix(1., .62 + .45 * max(0., dot(n, normalize(vec3(-.4, .7, .6)))), max(loose, 1. - step(.5, normal.z)));
            f = mix(1., step(.5, normal.z), max(loose, step(normal.z, -.5)));
            gl_Position = projectionMatrix * modelViewMatrix * vec4(at + rot(turn, p), 1.);
          }`,
        fragmentShader: `uniform sampler2D map; varying vec2 u; varying float l, f;
          void main(){ gl_FragColor = vec4(mix(vec3(.74, .77, .82), texture2D(map, u).rgb, f) * l, 1.); }`
      });
      const m = new THREE.Mesh(geo, mat); m.frustumCulled = false; g.add(m);
      this.pile = new Float32Array(120 * 80);     // height of rubble per floor cell
      this.span = 7; this.weak = .14;             // how wide a gap it can bridge, how fast the lip crumbles
      this.back = 0; this.reset();
    }
    reset() {
      this.p.set(this.home); this.v.fill(0); this.w.fill(0); this.on.fill(0); this.quiet.fill(0); this.pile.fill(0); this.back = 0; this.down = 0; this.got = 0; this.landed = 0;
      for (let i = 0; i < this.n; i++) this.q.set([0, 0, 0, 1], i * 4);
      this.pa.needsUpdate = this.qa.needsUpdate = true;
    }
    rebuild() { this.back = 1; }                  // glide home over about a second
    cell(x, z) { return clamp(Math.floor((x + 15) / .25), 0, 119) + 120 * clamp(Math.floor((z + 10) / .25), 0, 79); }
    free(i, vx = 0, vy = 0, vz = 0) {
      if (this.on[i] === 0) this.down++;
      if (this.on[i] === 2) { const c = this.cell(this.p[i * 3], this.p[i * 3 + 2]); this.pile[c] = Math.max(0, this.pile[c] - .1); }
      this.on[i] = 1; this.quiet[i] = 0;
      const o = i * 3, k = Math.min(16, 1 + Math.hypot(vx, vy, vz));
      this.v[o] += vx; this.v[o + 1] += vy; this.v[o + 2] += vz;
      for (let a = 0; a < 3; a++) this.w[o + a] += (Math.random() - .5) * k;
    }
    // Ball b {p,v,r,m}: every block it overlaps is knocked away and pushes back. Returns momentum traded, kg·m/s.
    hit(b) {
      let traded = 0;
      const { p, on, v } = this, R = b.r + S * .5, reach = b.reach || .5, near = b.r + reach, speed = b.v.length();
      if (Math.abs(b.p.z) > 9 || !isFinite(speed)) return 0;
      for (let i = 0; i < this.n; i++) {
        const o = i * 3, x = p[o] - b.p.x, y = p[o + 1] - b.p.y, z = p[o + 2] - b.p.z, dd = x * x + y * y + z * z;
        if (dd > near * near) continue;
        const d = Math.sqrt(dd) || .01, nx = x / d, ny = y / d, nz = z / d;
        if (d < R) {
          // Impulse along the line between centres, with a little bounce.
          const rel = (b.v.x - v[o]) * nx + (b.v.y - v[o + 1]) * ny + (b.v.z - v[o + 2]) * nz;
          p[o] += nx * (R - d); p[o + 1] += ny * (R - d); p[o + 2] += nz * (R - d);
          if (rel <= 0) continue;
          const j = 1.35 * rel / (1 / BLOCK + 1 / b.m), a = j / BLOCK, c = j / b.m;
          b.v.x -= nx * c; b.v.y -= ny * c; b.v.z -= nz * c;
          this.free(i, nx * a, ny * a, nz * a); traded += j * UNIT;
        } else if (on[i] === 0 && speed > 3) {
          // The shock cracks blocks loose around the hole and carries a few along; the ball pays for that too.
          const k = 1 - (d - R) / (near - R);
          if (Math.random() > k * k * .5) continue;
          const s = k * .5 * Math.random(), f = s * BLOCK / b.m;
          this.free(i, b.v.x * s + nx * k * 1.5, b.v.y * s + ny * k * 1.5, b.v.z * s);
          b.v.multiplyScalar(1 - f); traded += s * BLOCK * speed * UNIT;
        }
      }
      this.got += traded;
      return traded;
    }
    // Standing blocks need a path of standing neighbours down to the floor.
    support() {
      const { on, n } = this, held = new Uint8Array(n), q = [];
      for (let i = 0; i < NX; i++) if (!on[i]) { held[i] = 1; q.push(i); }
      while (q.length) {
        const i = q.pop(), x = i % NX;
        for (const j of [i + NX, i - NX, x ? i - 1 : -1, x < NX - 1 ? i + 1 : -1]) if (j >= 0 && j < n && !held[j] && !on[j]) { held[j] = 1; q.push(j); }
      }
      for (let i = 0; i < n; i++) if (!on[i] && !held[i]) this.free(i);
      // A wide opening cannot carry what is above it: its lip crumbles.
      for (let y = 1; y < NY; y++) for (let x = 0, run = 0; x <= NX; x++) {
        const i = y * NX + x, hang = x < NX && !on[i] && on[i - NX];
        if (hang) run++; else { if (run > this.span) for (let k = 0; k < run; k++) if (Math.random() < this.weak) this.free(i - 1 - k); run = 0; }
      }
    }
    step(dt) {
      const { p, v, q, w, on, home, n } = this;
      if (!dt) return;
      if (this.back) {
        const k = 1 - Math.exp(-dt * 7); this.back += dt;
        for (let i = 0; i < n; i++) { if (!on[i]) continue; for (let a = 0; a < 3; a++) p[i * 3 + a] = lerp(p[i * 3 + a], home[i * 3 + a], k); for (let a = 0; a < 4; a++) q[i * 4 + a] = lerp(q[i * 4 + a], a === 3 ? Math.sign(q[i * 4 + 3]) || 1 : 0, k); }
        if (this.back > 1.9) this.reset();
        this.pa.needsUpdate = this.qa.needsUpdate = true; return;
      }
      if (this.down && this.down < n) this.support();
      for (let i = 0; i < n; i++) {
        if (on[i] !== 1) continue;
        const o = i * 3, r = i * 4;
        v[o + 1] -= G * dt;
        for (let a = 0; a < 3; a++) p[o + a] += v[o + a] * dt;
        const c = this.cell(p[o], p[o + 2]), ground = FLOOR + S * .45 + this.pile[c];
        const off = (p[o] / 10.6) ** 2 + (p[o + 2] / 5.5) ** 2 > 1;      // past the edge of the stage
        if (off) { if (p[o + 1] < -22) on[i] = 2; }
        else if (p[o + 1] < ground && p[o + 1] > FLOOR - 1) {
          p[o + 1] = ground;
          if (v[o + 1] < -3) this.landed++;
          if (v[o + 1] < 0) v[o + 1] *= -.28;
          v[o] *= .72; v[o + 2] *= .72; for (let a = 0; a < 3; a++) w[o + a] *= .6;
          this.quiet[i] += dt;
          if (Math.abs(v[o]) + Math.abs(v[o + 1]) + Math.abs(v[o + 2]) < .9 || this.quiet[i] > .5) { on[i] = 2; this.pile[c] = Math.min(3, this.pile[c] + .1); this.spill(c); }
        }
        // Quaternion spin
        const [x, y, z, s] = [q[r], q[r + 1], q[r + 2], q[r + 3]], [a, b, d] = [w[o] * dt / 2, w[o + 1] * dt / 2, w[o + 2] * dt / 2];
        let X = x + a * s + b * z - d * y, Y = y + b * s + d * x - a * z, Z = z + d * s + a * y - b * x, W = s - a * x - b * y - d * z;
        const l = Math.hypot(X, Y, Z, W); q[r] = X / l; q[r + 1] = Y / l; q[r + 2] = Z / l; q[r + 3] = W / l;
      }
      this.pa.needsUpdate = this.qa.needsUpdate = true;
    }
    spill(c) { for (const j of [c + 1, c - 1, c + 120, c - 120]) if (j >= 0 && j < this.pile.length && this.pile[c] - this.pile[j] > .3) { this.pile[c] -= .05; this.pile[j] += .05; } }
  }

  function stage(g) {
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(10.6, 10.9, .5, 96), Deck.paint(0x3a3f48, .55));
    floor.scale.z = .52; floor.position.y = FLOOR - .25; floor.receiveShadow = true; g.add(floor);
    const edge = new THREE.Mesh(new THREE.TorusGeometry(10.62, .05, 8, 128), new THREE.MeshBasicMaterial({ color: Deck.LIME })); edge.rotation.x = Math.PI / 2; edge.scale.y = .52; edge.position.y = FLOOR - .03; g.add(edge);
  }
  // Smash when a ball trades momentum, patter as the pieces land. A long hit is one noise, not one per frame.
  let ringing = 0, patter = 0;
  function noise(wall, traded, full, dt) {
    ringing -= dt; patter -= dt;
    if (traded > full * .02 && ringing <= 0) { Deck.sound('smash', .2 + .8 * traded / full); ringing = .3; }
    if (wall.landed && patter <= 0) { if (wall.landed > 3) Deck.sound('thud', Math.min(.4, wall.landed / 150)); wall.landed = 0; patter = .13; }
  }
  const commas = x => Math.round(x).toLocaleString('en-US');

  { // Slide 1: the wrecking ball.
    const R = 1.25, L = 8.2, PY = 7.4, Z = R + .35;  // ball radius, chain, pivot height, resting depth
    let wall, ball, chain, trolley, x = 4.6, phi = 0, om = 0, want = null, from, said = '', swing = null;
    const b = { p: new THREE.Vector3(), v: new THREE.Vector3(), r: R, m: 500, reach: 2.4 };
    const say = s => { if (s !== said) $('r-say').textContent = said = s; };
    scene({
      id: 'rest', w: 22, h: 13.4, tilt: [.1, -.5],
      goal: 'Drag the ball back. Knock out an eighth.',
      more: ['Knock out a quarter in one swing', 'A quarter with a ball of 200 kg or less'],
      ask: { q: 'The ball will hit the slide. Does the slide push back?', a: ['No, it just breaks', 'Yes, but more weakly', 'Yes, just as hard'], right: 2, why: 'Every push is a pair: the slide slowed the ball exactly as hard as the ball broke the slide.' },
      best: { show: v => v + '%' },
      grab(e) { const q = e.at(b.p.z); if (Math.hypot(q.x - b.p.x, q.y - b.p.y) > R * 1.7) return false; from = { x, phi }; want = { x, phi }; om = 0; swing = null; return true; },
      drag(e) { want = { x: clamp(from.x + e.ux, -SW / 2 + .5, SW / 2 - .5), phi: clamp(from.phi - e.uy * .22, 0, 1.25) }; },   // sideways aims, down pulls back
      drop() { want = null; swing = { base: wall.down, m: b.m, gain: 0, still: 0, t: 0, done: false }; },
      init(g) {
        g = g.add(new THREE.Group()).children[g.children.length - 1]; g.position.y = -.9;
        stage(g); wall = new Wall(g, 'Slide 1 of 87'); wall.span = 5; wall.weak = .1;
        const steel = metal(0xb4b9c1, .3), dark = metal(0x4c5058, .45), yellow = Deck.paint(0xd8ff3e, .4);
        // Gantry with a trolley
        const beam = part(g, new THREE.BoxGeometry(18.4, .5, .5), yellow, 0, PY + .5, Z); beam.castShadow = false;
        for (const k of [-1, 1]) { part(g, new THREE.BoxGeometry(18.4, .1, .8), yellow, 0, PY + .5 + k * .27, Z).castShadow = false; }
        trolley = new THREE.Group(); g.add(trolley);
        part(trolley, new THREE.BoxGeometry(1.1, .5, .95), dark, 0, PY + .02, Z);
        for (const i of [-.35, .35]) for (const z of [-.5, .5]) { const w = part(trolley, rod(.2, .12), steel, i, PY + .4, Z + z); w.rotation.x = Math.PI / 2; }
        // Chain and ball hang from the pivot
        chain = new THREE.Group(); trolley.add(chain); chain.position.set(0, PY, Z);
        const link = new THREE.TorusGeometry(.13, .045, 8, 20);
        for (let i = 0; i < 29; i++) { const l = part(chain, link, steel, 0, -.2 - i * .225, 0); l.scale.y = 1.35; l.rotation.y = i % 2 ? Math.PI / 2 : 0; }
        ball = part(chain, new THREE.SphereGeometry(R, 64, 40), metal(0x6d727b, .28), 0, -L, 0);
        part(chain, rod(.3, .4), dark, 0, -L + R + .08, 0); const eye = part(chain, new THREE.TorusGeometry(.22, .07, 12, 28), steel, 0, -L + R + .4, 0); eye.castShadow = true;
        const band = part(ball, ring(R - .02, R + .035, .2), yellow); band.rotation.z = .12;
        range('r-m', v => { b.m = v; if (swing) swing.m = Math.max(swing.m, v); return commas(v) + ' kg'; });
        click('r-reset', () => { wall.reset(); phi = om = 0; swing = null; });
      },
      step(dt) {
        let traded = 0;
        if (want) { x = lerp(x, want.x, 1 - Math.exp(-dt * 14)); phi = lerp(phi, want.phi, 1 - Math.exp(-dt * 14)); }
        else for (let k = 0; k < 4; k++) {
          const h = dt / 4; om -= G / L * Math.sin(phi) * h; om *= 1 - .06 * h; phi += om * h;
          b.p.set(x, PY - L * Math.cos(phi), Z + L * Math.sin(phi));
          if (Math.abs(om) > .05 && h) {
            const s = L * om; b.v.set(0, s * Math.sin(phi), s * Math.cos(phi));
            const j = wall.hit(b); traded += j;
            if (j) om = (b.v.y * Math.sin(phi) + b.v.z * Math.cos(phi)) / L;   // the chain keeps only motion along the arc
          }
        }
        b.p.set(x, PY - L * Math.cos(phi), Z + L * Math.sin(phi));
        trolley.position.x = x; chain.rotation.x = -phi;
        wall.step(dt);
        const share = wall.down / wall.n;
        noise(wall, traded, 900, dt); if (!want && Math.abs(om) > .3) Deck.hum('wind', Math.abs(om) * .22);
        if (share >= .125) done('rest');
        if (swing && !swing.done) {                                          // one swing: from letting go until the last piece it loosened
          const gain = (wall.down - swing.base) / wall.n; swing.t += dt;
          if (gain > .02 && (swing.seen = (swing.seen || 0) + dt) > .7) Deck.reveal('rest');
          if (gain >= .25) Deck.award('rest', swing.m <= 200 ? 3 : 2);
          swing.still = gain > swing.gain ? 0 : swing.still + dt; swing.gain = gain;
          if (gain > .005 && swing.still > 1.5) { swing.done = true; Deck.score('rest', Math.round(gain * 100)); }
        }
        say(want ? (want.phi > .1 ? 'You are holding it still. Let go and gravity has it to itself.' : 'Pull down to swing the ball back. Slide sideways to aim.')
          : share > .02 ? (Math.abs(om) > .12 ? 'The ball pushed the slide. The slide pushed back, just as hard, and slowed the ball.' : `It took a push. ${commas(wall.down)} of 3,600 pieces moved, and each stopped only when something else pushed it.`)
          : Math.abs(om) > .12 ? 'Moving. Now something has to stop it.' : 'At rest. All the forces on it cancel out.');
      },
      heat: () => clamp(Math.abs(om) * 1.1 + (want ? want.phi * .3 : 0))
    });
  }

  { // Slide 9: fire at will.
    let wall, M = 20, shots = [], said = '', lost = 0, hush = 0, balls = [], fired = 0, scored = false;
    const say = s => { if (s !== said) $('a-say').textContent = said = s; }, SPEED = 34;
    scene({
      id: 'all', w: 19, h: 11.6, tilt: [.08, .42],
      goal: 'Bring down half: cut it off near the floor.',
      more: ['Half down in 15 shots or fewer', 'Half down in 11 shots or fewer'],
      ask: { q: 'The pieces fly off with momentum. How much does the ball lose?', a: ['None', 'Less than they gain', 'Exactly as much'], right: 2, why: 'The two pushes are equal and last equally long, so what the ball loses the pieces gain.' },
      best: { show: v => v + (v === 1 ? ' shot' : ' shots'), low: true },
      tap(e) {
        if (wall.back) return;                                                // still being put back together
        fired++; Deck.sound('boom', .25 + .35 * M / 200);
        const at = e.at(0), start = e.at(7), dir = at.clone().sub(start).normalize(), b = balls.shift(); balls.push(b);
        b.r = .28 + .5 * Math.cbrt(M / 200) ; b.m = M; b.p.copy(start); b.v.copy(dir).multiplyScalar(SPEED); b.live = true; b.age = 0;
        b.mesh.scale.setScalar(b.r); b.mesh.visible = true; hush = 0;
      },
      init(g) {
        g = g.add(new THREE.Group()).children[g.children.length - 1]; g.position.y = 0;
        stage(g); wall = new Wall(g, 'Slide 87 of 87');
        const geo = new THREE.SphereGeometry(1, 40, 28), steel = metal(0x9aa0a9, .2);
        for (let i = 0; i < 10; i++) { const m = part(g, geo, steel); m.visible = false; balls.push({ mesh: m, p: new THREE.Vector3(0, 0, 40), v: new THREE.Vector3(), r: .5, m: 20, live: false, age: 0 }); }
        range('a-m', v => { M = v; return v + ' kg'; });
        click('a-reset', () => { wall.rebuild(); lost = fired = 0; scored = false; Deck.sound('whoosh', .5); for (const b of balls) { b.live = false; b.mesh.visible = false; } });
      },
      step(dt) {
        hush += dt; let traded = 0;
        for (const b of balls) {
          if (!b.live || !dt) continue;
          for (let k = 0; k < 5; k++) {
            const h = dt / 5; b.v.y -= G * h; b.p.addScaledVector(b.v, h);
            if (Math.abs(b.p.z) < 3.5) traded += wall.hit(b);
            if (b.p.y < FLOOR + b.r && Math.hypot(b.p.x / 10.6, b.p.z / 5.5) < 1) { b.p.y = FLOOR + b.r; b.v.y *= -.35; b.v.x *= .995; b.v.z *= .995; }
          }
          b.mesh.position.copy(b.p); b.mesh.rotation.x += b.v.z * dt / b.r;
          if ((b.age += dt) > 12 || b.p.y < -14) { b.live = false; b.mesh.visible = false; }
        }
        lost += traded; wall.step(dt); noise(wall, traded, 700, dt);
        $('a-lost').textContent = commas(lost); $('a-got').textContent = commas(wall.got);
        if (!wall.back && wall.got > 5 && hush > .9) Deck.reveal('all');
        if (!wall.back && fired && !scored && wall.down > wall.n / 2) { scored = true; Deck.score('all', fired); Deck.award('all', fired <= 11 ? 3 : fired <= 15 ? 2 : 1); }
        say(wall.back ? 'Someone has to push every piece back. That is a lot of forces.' : !wall.down ? 'Loaded. The slide is at rest, so it stays at rest.'
          : hush < 2.5 ? 'First law: nothing moved until the hit. Second: light pieces flew. Third: the ball was slowed by the same push.' : `${commas(wall.down)} of 3,600 pieces down. What the balls lost, the pieces gained.`);
      },
      heat: () => clamp(1 - hush / 2.2) * (wall && wall.down ? .9 : 0)
    });
  }
}
