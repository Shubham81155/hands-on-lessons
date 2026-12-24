/* The first slide and its return: a deliberately dull slide cut into 120 x 68 = 8,160 tiles.
   The vertex shader places every tile from three numbers:
     uHot  current temperature 0..1 (shaking, then flying)
     uDam  how broken the slide is 0..1 (only heat raises it, only work lowers it)
     uTime clock
   and one number per tile, `loc`: how far your own hand has burnt it (boring) or mended it (return). */
{
  const { $, lerp, clamp, range, click, scene, done } = Deck;
  const NX = 120, NY = 68, SW = 16, SH = 9;

  function paint() {
    const el = document.createElement('canvas'); el.width = 1920; el.height = 1080;
    const c = el.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1920, 1080);
    c.fillStyle = '#1f3f77'; c.fillRect(0, 0, 1920, 24); c.fillRect(0, 1010, 1920, 70);
    c.fillStyle = '#000'; c.font = '88px Calibri, Carlito, Arial, sans-serif'; c.textAlign = 'center';
    c.fillText('Introduction to Thermodynamics', 960, 170);
    c.textAlign = 'left'; c.font = '56px Calibri, Carlito, Arial, sans-serif';
    ['Zeroth Law: thermal equilibrium is transitive',
     'First Law: ΔU = Q − W',
     'Second Law: ΔS ≥ 0 for an isolated system',
     'Third Law: S → constant as T → 0 K',
     'Carnot efficiency: η = 1 − Tc / Th',
     'Any questions?'].forEach((s, i) => { c.fillText('•', 130, 330 + i * 112); c.fillText(s, 190, 330 + i * 112); });
    c.fillStyle = '#fff'; c.font = '34px Calibri, Carlito, Arial, sans-serif';
    c.fillText('PHYS 101', 50, 1057); c.textAlign = 'right'; c.fillText('Slide 1 of 94', 1870, 1057);
    return el;
  }
  let shared;
  function geometry() {
    if (shared) return shared;
    const box = new THREE.BoxGeometry(SW / NX, SH / NY, .1), g = new THREE.InstancedBufferGeometry();
    g.index = box.index; g.attributes.position = box.attributes.position; g.attributes.normal = box.attributes.normal;
    const n = NX * NY, home = new Float32Array(n * 2), rnd = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      home[i * 2] = ((i % NX) + .5) / NX * SW - SW / 2;
      home[i * 2 + 1] = (Math.floor(i / NX) + .5) / NY * SH - SH / 2;
      for (let k = 0; k < 4; k++) rnd[i * 4 + k] = Math.random();
    }
    g.setAttribute('home', new THREE.InstancedBufferAttribute(home, 2));
    g.setAttribute('rnd', new THREE.InstancedBufferAttribute(rnd, 4));
    g.instanceCount = n;
    const map = new THREE.CanvasTexture(paint()); map.anisotropy = 8;
    return shared = { g, map, home, rnd };
  }
  const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
  const vert = `
    attribute vec2 home; attribute vec4 rnd; attribute float loc;
    uniform float uHot, uDam, uTime, uFix, uPush; uniform vec2 uPtr; varying vec2 vUv; varying float vLit, vGlow, vFront, vChar, vAsh;
    mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}
    mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}
    void main(){
      // Upper edge and random tiles give way first.
      float th = .08 + .5 * rnd.x + .2 * (.5 - home.y / ${SH}.);
      float m = smoothstep(th, th + .2, uDam);
      m = mix(max(m, smoothstep(.35, 1., loc)), m * (1. - smoothstep(0., 1., loc)), uFix);
      // Whole slide: tiles overlap a hair so no seams show.
      float loose = max(max(uDam, step(.001, loc) * (1. - uFix)), smoothstep(0., .12, uHot));
      loose = mix(loose, step(.001, m), uFix);           // mended tiles close up again
      vec3 pos = position * vec3(vec2(1. + .12 * (1. - loose)), 1.);
      vUv = (home + pos.xy) / vec2(${SW}.,${SH}.) + .5;
      float torch = (1. - uFix) * smoothstep(0., .35, loc) * (1. - m);
      float g = m * smoothstep(.55, 1., uHot);
      vec3 p = vec3(home, 0.);
      // Shaking in place, stronger with heat.
      float a = max(uHot * uHot, torch * .5) * .16 * (1. - g);
      p += a * sin(uTime * (22. + 18. * rnd.yzw) + rnd.zwy * 40.);
      // Heap on the floor: tall in the middle, thin at the rim.
      float r = home.x * .62 + (rnd.y - .5) * 5.;
      float z = (rnd.z - .5) * 6.5;
      float tall = 2.6 * exp(-r * r / 14. - z * z / 9.);
      vec3 heap = vec3(r, -4.5 + tall * rnd.w, z);
      vec3 q = p; q.xz = mix(p.xz, heap.xz, m); q.y = mix(p.y, heap.y, m * m);
      q.z += sin(m * 3.1416) * (rnd.w - .3) * 4.;
      // Gas: every tile wanders its own path through the room.
      vec3 fly = vec3(5.2, 3.2, 3.) * (sin(uTime * (.25 + .55 * rnd.wxy) + rnd.xyz * 44.) + .65 * sin(uTime * (.4 + .5 * rnd.zxw) + rnd.yzw * 71.));
      q = mix(q, fly, g);
      // Your hand parts the gas.
      vec2 away = q.xy - uPtr;
      q.xy += away / (length(away) + .2) * 3. * uPush * g * exp(-dot(away, away) / 6.);
      float tilt = -1.45 * m + (rnd.w - .5) * .9 * m + g * uTime * (1. + 3. * rnd.x);
      mat3 R = ry(m * rnd.y * 6.28 + g * uTime * rnd.z) * rx(tilt);
      vec3 nrm = R * normal;
      vLit = .7 + .4 * clamp(dot(normalize(mat3(modelMatrix) * nrm), normalize(vec3(-.4,.7,.6))), -1., 1.);
      vLit = mix(1., vLit, m);
      // Scorch, then char, with a live ember edge where it is burning.
      float patchy = .5 + .25 * sin(home.x * 1.3 + 2. * sin(home.y * .9)) + .25 * sin(home.y * 1.7 + home.x * .6);
      vChar = max(m, (1. - uFix) * max(smoothstep(.0, .3, loc), smoothstep(.12, .5, uHot - .3 * patchy + .1 * rnd.x) * .8));
      vAsh = m * (.25 + .75 * rnd.y);
      float live = smoothstep(.16, .34, loc) * (1. - smoothstep(.55, 1., loc));
      live = max(live, 3.5 * m * (1. - m) * step(.01, uDam));
      live = max(live, uHot * uHot * m * (.15 + .85 * rnd.z * rnd.z));
      vGlow = (1. - uFix) * live * (.7 + .3 * sin(uTime * 14. + rnd.x * 50.));
      vFront = mix(1., abs(normal.z), loose);
      gl_Position = projectionMatrix * modelViewMatrix * vec4(q + R * pos, 1.);
    }`;
  const frag = `
    uniform sampler2D uMap; varying vec2 vUv; varying float vLit, vGlow, vFront, vChar, vAsh;
    void main(){
      vec3 c = mix(vec3(.82,.84,.88), texture2D(uMap, vUv).rgb, vFront);
      c = mix(c, c * vec3(.62, .36, .16), smoothstep(0., .5, vChar));
      c = mix(c, mix(vec3(.05, .042, .04), vec3(.46, .44, .43), vAsh), smoothstep(.4, .95, vChar));
      c *= vLit;
      c = mix(c, mix(vec3(.95, .2, .02), vec3(1., .72, .25), vGlow), clamp(vGlow * 1.2, 0., 1.));
      gl_FragColor = vec4(c, 1.);
    }`;
  function tiles(g, fix) {
    const { g: base, map, home, rnd } = geometry(), n = NX * NY;
    const geo = new THREE.InstancedBufferGeometry();
    geo.index = base.index; Object.assign(geo.attributes, base.attributes); geo.instanceCount = n;
    const loc = new Float32Array(n), attr = new THREE.InstancedBufferAttribute(loc, 1);
    attr.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('loc', attr);
    const m = new THREE.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: { uMap: { value: map }, uHot: { value: 0 }, uDam: { value: 0 }, uTime: { value: 0 }, uFix: { value: fix }, uPush: { value: 0 }, uPtr: { value: new THREE.Vector2() } } });
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; g.add(mesh);
    // Work the tiles under the hand. at: point on the slide or null. Returns the share of tiles in place.
    function hand(at, dt) {
      const u = m.uniforms, go = fix ? .1 : .35, R = fix ? 2.1 : 1.35;
      u.uPush.value = lerp(u.uPush.value, at ? 1 : 0, 1 - Math.exp(-6 * dt));
      if (at) u.uPtr.value.copy(at);
      let whole = 0, lit = 0;
      const burning = u.burning ||= []; burning.length = 0;
      for (let i = 0; i < n; i++) {
        let k = loc[i];
        if (at && k < 1) { const d = Math.hypot(home[i * 2] - at.x, home[i * 2 + 1] - at.y); if (d < R) k += dt * 2.6 * (1.15 - d / R) * (.5 + rnd[i * 4 + 2]); }
        if (!fix && k > .38 && k < .95) {                  // alight: it heats its neighbours, most of all the one above
          lit++; if (Math.random() < .5 || burning.length < 12) burning.push(i);
          const w = dt * 1.7 * (.3 + .7 * rnd[i * 4 + 3]), x = i % NX;
          if (x) loc[i - 1] = Math.min(1, loc[i - 1] + w); if (x < NX - 1) loc[i + 1] = Math.min(1, loc[i + 1] + w);
          if (i >= NX) loc[i - NX] = Math.min(1, loc[i - NX] + w * .6); if (i < n - NX) loc[i + NX] = Math.min(1, loc[i + NX] + w * 1.7);
          k = loc[i];
        }
        if (!fix && k < go) {                                  // nothing left to hang on to: it drops
          const x = i % NX, gone = j => loc[j] > .9;
          if ((!x || gone(i - 1)) + (x === NX - 1 || gone(i + 1)) + (i < NX || gone(i - NX)) + (i >= n - NX || gone(i + NX)) > 2) k = go + .01;
        }
        if (k > go) k += dt * (fix ? 1.3 : .5); else if (k > 0) k = Math.max(0, k - dt * .12);   // past the point of no return, or cooling
        loc[i] = k = Math.min(1, k);
        const th = .08 + .5 * rnd[i * 4] + .2 * (.5 - home[i * 2 + 1] / SH), d = smooth(th, th + .2, u.uDam.value);
        if (!fix && d > .05 && d < .8 && k < .3 && Math.random() < .4) burning.push(i);
        whole += 1 - (fix ? d * (1 - k) : Math.max(d, smooth(.35, 1, k)));
      }
      attr.needsUpdate = true;
      hand.lit = lit; hand.burning = burning;
      return whole / n;
    }
    return { u: m.uniforms, hand, clear() { loc.fill(0); } };
  }
  // Press handling shared by both slides: on the slide it works the tiles, beside it you orbit.
  function touch() {
    const h = { at: null, grab(e) { const p = e.at(0); if (Math.abs(p.x) > SW / 2 + .4 || Math.abs(p.y) > SH / 2 + .4) return false; h.at = p; return true; }, drag(e) { h.at = e.at(0); }, drop() { h.at = null; } };
    return h;
  }
  const HALF_IN = 6, ASH_IN = 10, MEND_IN = 7;      // seconds, as the star lines say
  const ease = (a, b, dt, k) => lerp(a, b, 1 - Math.exp(-k * dt));

  { // Heat breaks it, and cooling does not mend it.
    let x, u, hot = 0, dam = 0, T = 0, said = '', slider, warm = 0, clock = 0, alone = 0, ash = 0;
    const h = touch(); let fire;
    const say = s => { if (s !== said) $('b-say').textContent = said = s; };
    scene({
      id: 'boring', w: 17.4, h: 10.4, tilt: [.04, -.2],
      goal: 'Press and hold on the slide to set it on fire.',
      more: ['Burn half of it within 6 seconds', 'Leave nothing but ash within 10 seconds'],
      ask: { q: 'Light one corner, then let go. What happens?', a: ['The flame dies out', 'The fire spreads by itself', 'Only that corner burns'], right: 1, why: 'Each burning piece gives off enough heat to light its neighbours, so the fire feeds itself.' },
      best: { show: v => v.toFixed(1) + ' s', low: true },
      grab: h.grab, drag: h.drag, drop: h.drop,
      init(g) {
        x = tiles(g, 0); u = x.u; fire = new Deck.Fire(g, 520);
        slider = range('b-heat', v => { T = v / 1000; return Math.round(20 + v * .98) + ' °C'; });
        click('b-reset', () => { Deck.sound('whoosh', .4); dam = hot = clock = alone = ash = 0; x.clear(); slider.set(0); });
      },
      step(dt, t) {
        hot = ease(hot, T, dt, 3);
        // Damage follows the hottest it has ever been.
        dam = Math.max(dam, ease(dam, clamp((hot - .3) / .5), dt, 2.5));
        u.uHot.value = hot; u.uDam.value = dam; u.uTime.value = t;
        const burnt = 1 - x.hand(h.at, dt);
        // Flames stand on the burning edge, and at the torch.
        const { burning, lit } = x.hand, HM = shared.home;
        if (burning.length) for (let i = Math.min(14, Deck.some(dt * (40 + burning.length * 2.2))); i--;) {
          const k = burning[Math.floor(Math.random() * burning.length)];
          fire.flame(HM[k * 2], HM[k * 2 + 1] - .12, .12, .42 + Math.random() * .5);
        }
        if (h.at) for (let i = Deck.some(dt * 40); i--;) fire.flame(h.at.x + (Math.random() - .5) * .5, h.at.y - .5, .25, .55, Math.random() < .3);
        if (hot > .6 && dam > .5) for (let i = Deck.some(dt * 40 * hot); i--;) fire.emit(2, (Math.random() - .5) * 15, (Math.random() - .5) * 8, (Math.random() - .5) * 5, .07, 1.2, 0, 1.5, 0);
        fire.step(dt, t);
        warm = ease(warm, lit > 8 || h.at ? .42 : 0, dt, 1.5);
        if (dam < .06) {                                       // by hand only: the slider wins nothing
          clock = h.at || burnt > .002 ? clock + dt : 0;
          alone = !h.at && lit > 8 ? alone + dt : 0;
          if (burnt > .1) done('boring');
          if (burnt > .3 || alone > 1.5 && burnt > .06) Deck.reveal('boring');
          if (burnt > .5 && clock < HALF_IN && Deck.stars('boring')) Deck.award('boring', 2);
          if (burnt > .99 && !ash) { ash = clock; Deck.score('boring', ash); if (ash < ASH_IN && Deck.stars('boring') > 1) Deck.award('boring', 3); }
        }
        Deck.hum('fire', Math.max(h.at ? .3 : 0, Math.min(1, lit / 700), dam > .1 ? hot * .7 : 0));
        say(ash ? `Nothing but ash, in ${ash.toFixed(1)} seconds. Print a fresh copy to try again.`
          : dam < .06 && burnt > .02 ? (lit > 8 ? 'It feeds itself now. Heat from each burning piece breaks the bonds of the next.' : h.at ? 'Your torch is breaking the bonds, right where you hold it.' : 'The fire is out, and the ash did not turn back into a slide. Why not? The rest of this lesson explains.')
          : dam < .06 ? (hot < .08 ? 'A solid. Every piece is holding on to its neighbours.' : 'Still a solid, but scorching, and shaking harder.')
          : hot > .6 ? 'A gas. Same pieces, no grip on each other. Now cool it back down.'
          : hot > .3 ? 'It is letting go. The bonds are losing to the shaking.'
          : 'Cooled, and it did not come back. Why not? The rest of this lesson explains.');
      },
      heat: () => Math.max(hot, warm)
    });
  }
  { // Only work puts the order back.
    let x, u, w = 0, W = 0, room = 0, said = '', slider, all = 0, clock = 0, full = 0;
    const h = touch();
    const say = s => { if (s !== said) $('r-say').textContent = said = s; };
    scene({
      id: 'return', w: 17.4, h: 10.4, tilt: [.04, -.2],
      goal: 'Brush across the empty space to put the slide back by hand.',
      more: ['Mend 99% of it. Do not miss the corners', 'Mend 99% within 7 seconds'],
      ask: { q: 'Rebuild the slide and its entropy falls. Is the second law broken?', a: ['Yes, order has grown', 'No, the room pays for it', 'No, it is only for gases'], right: 1, why: 'Your work ends up as heat in the room, and the room’s entropy rises by more than the slide’s falls.' },
      best: { show: v => v.toFixed(1) + ' s', low: true },
      grab: h.grab, drag: h.drag, drop: h.drop,
      init(g) {
        x = tiles(g, 1); u = x.u; u.uDam.value = 1;
        slider = range('r-work', v => { W = v / 1000; });
        click('r-again', () => { Deck.sound('whoosh', .4); x.clear(); slider.set(0); clock = full = 0; });
      },
      step(dt, t) {
        w = ease(w, W, dt, 3);
        u.uDam.value = 1 - w; u.uTime.value = t;
        const was = Math.round(all * 100); all = x.hand(h.at, dt); room = ease(room, all, dt, 1.2);
        const pc = Math.round(all * 100);
        if (pc !== was) { $('r-work-o').textContent = pc + '%'; if (h.at && pc > was) Deck.sound('tick', .35); }
        if (!W && w < .02) {                                   // by hand only: the slider wins nothing
          clock = h.at || clock ? clock + dt : 0;
          if (all > .5) Deck.reveal('return');
          if (all > .9) done('return');
          if (all >= .99 && !full && clock) {
            full = clock; Deck.sound('pop'); Deck.score('return', full);
            if (Deck.stars('return')) Deck.award('return', 2);
            if (full < MEND_IN) Deck.award('return', 3);
          }
        }
        Deck.hum('slide', h.at && all < .995 ? .22 : 0);
        say(all < .02 ? '8,160 pieces in a heap. Left alone, they will stay one.'
          : all < .97 ? 'Order is rising here. The room is warming to pay for it.'
          : 'Sorted. The slide’s entropy fell, the room’s rose by more. Second law intact.');
      },
      heat: () => .12 + .75 * room
    });
  }
}
