/* One kilogram of water from −20 °C ice to 120 °C steam. Temperature and the melted and boiled
   fractions come from the energy added; 288 molecules then act the fractions out. */
{
  const { $, lerp, clamp, gauss } = Deck;

  // --- Heating curve: kJ for 1 kg at each corner ---
  const E1 = 42, E2 = 376, E3 = 794, E4 = 3051, END = 3091;
  const CURVE = [[0, -20], [E1, 0], [E2, 0], [E3, 100], [E4, 100], [END, 120]];
  function water(E) {
    let i = 1; while (i < 5 && E > CURVE[i][0]) i++;
    const [e0, t0] = CURVE[i - 1], [e1, t1] = CURVE[i];
    return { T: lerp(t0, t1, clamp((E - e0) / (e1 - e0))), melted: clamp((E - E1) / (E2 - E1)), boiled: clamp((E - E3) / (E4 - E3)) };
  }

  // --- Molecules ---
  const NX = 8, NY = 6, NZ = 6, N = NX * NY * NZ, R = .4, GAP = .85;
  const X = 4.5 - R, Z = 3 - R, FLOOR = R, TOP = 7.5 - R;      // limits for centres; box floor is y = 0
  const AREA = 9 * 6, ROOM = (2 * R) ** 3 * .9;                // pool volume per molecule
  const SOLID = 0, LIQUID = 1, GAS = 2;
  const pos = new Float32Array(N * 3), old = new Float32Array(N * 3), vel = new Float32Array(N * 3), site = new Float32Array(N * 3);
  const phase = new Uint8Array(N), meltAt = new Float32Array(N), boilAt = new Float32Array(N);
  const tint = new Float32Array(N), seed = new Float32Array(N * 3).map(() => Math.random() * 6.3);

  let E = 0, now = water(0), lit = false, flame = 0, atoms, flames = [], fire, slider, hand = null, last = null;

  function build() {
    const far = [], order = [];
    for (let i = 0; i < N; i++) {
      const x = i % NX, y = Math.floor(i / NX) % NY, z = Math.floor(i / NX / NY), o = i * 3;
      site[o] = (x - (NX - 1) / 2) * GAP; site[o + 1] = FLOOR + .02 + y * GAP; site[o + 2] = (z - (NZ - 1) / 2) * GAP;
      far.push(Math.hypot(site[o] / NX, (site[o + 1] - 1.9) / NY, site[o + 2] / NZ) + Math.random() * .1);
      order.push(i); tint[i] = .05;
    }
    pos.set(site);
    // Outside melts first; boiling picks molecules at random.
    [...order].sort((a, b) => far[b] - far[a]).forEach((i, k) => { meltAt[i] = (k + .5) / N; });
    order.map(i => [Math.random(), i]).sort((a, b) => a[0] - b[0]).forEach(([, i], k) => { boilAt[i] = (k + .5) / N; });
  }

  function move(dt, t) {
    const hot = clamp(now.T / 100), fly = lerp(5.5, 7.5, clamp((now.T - 100) / 20));
    let wet = 0;
    for (let i = 0; i < N; i++) {
      const o = i * 3, was = phase[i];
      phase[i] = now.boiled > boilAt[i] ? GAS : now.melted > meltAt[i] ? LIQUID : SOLID;
      if (phase[i] === LIQUID) wet++;
      if (phase[i] !== was && phase[i] === GAS) for (let a = 0; a < 3; a++) vel[o + a] = gauss() * 3 + (a === 1 ? 3 : 0);
    }
    const surface = wet * ROOM / AREA + (wet ? R : 0);
    const kick = lerp(2.5, 9, hot) * Math.sqrt(dt), drag = Math.exp(-1.5 * dt), sway = Math.sin(t * 1.9) * lerp(1.2, 2.6, hot);
    old.set(pos);

    for (let i = 0; i < N; i++) {
      const o = i * 3;
      if (phase[i] === SOLID) {
        // Glide home to the lattice.
        const dx = site[o] - pos[o], dy = site[o + 1] - pos[o + 1], dz = site[o + 2] - pos[o + 2];
        const d = Math.hypot(dx, dy, dz), k = d ? Math.min(d * (1 - Math.exp(-7 * dt)), 11 * dt) / d : 0;
        pos[o] += dx * k; pos[o + 1] += dy * k; pos[o + 2] += dz * k;
        continue;
      }
      if (phase[i] === LIQUID) {
        for (let a = 0; a < 3; a++) vel[o + a] = vel[o + a] * drag + gauss() * kick;
        vel[o] += sway * dt; vel[o + 1] -= 12 * dt;
      } else {
        if (pos[o + 1] < surface) vel[o + 1] += 34 * dt;       // bubbles rise; the surface turns steam back
        const s = Math.hypot(vel[o], vel[o + 1], vel[o + 2]) || 1, k = lerp(1, fly * (.7 + .6 * boilAt[(i + 97) % N]) / s, Math.min(1, dt * 4));
        for (let a = 0; a < 3; a++) vel[o + a] *= k;
      }
      for (let a = 0; a < 3; a++) pos[o + a] += vel[o + a] * dt;
    }

    // Your hand drags loose molecules along with it.
    if (hand) {
      const q = hand.at(0), mx = clamp((q.x - last.x) / dt, -14, 14), my = clamp((q.y - last.y) / dt, -14, 14); last = q;
      if (now.boiled < 1 && Math.random() < dt * 5) Deck.sound('splash', Math.hypot(mx, my) * .03);
      for (let i = 0; i < N; i++) {
        if (phase[i] === SOLID) continue;
        const o = i * 3, k = .5 * Math.max(0, 1 - Deck.toRay(hand, pos[o], pos[o + 1] - 2.8, pos[o + 2]) / 1.9);
        if (k) { vel[o] += mx * k; vel[o + 1] += my * k; pos[o] += mx * k * dt; pos[o + 1] += my * k * dt; }
      }
    }

    // Keep molecules out of each other. Steam bounces off steam; liquid shoulders past liquid and ice.
    const DD = 4 * R * R;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < N; i++) for (let j = i + 1, a = i * 3; j < N; j++) {
        const pi = phase[i], pj = phase[j];
        if (pi === SOLID && pj === SOLID || (pi === GAS) !== (pj === GAS)) continue;
        const b = j * 3, dx = pos[b] - pos[a], dy = pos[b + 1] - pos[a + 1], dz = pos[b + 2] - pos[a + 2], dd = dx * dx + dy * dy + dz * dz;
        if (dd >= DD || dd < 1e-6) continue;
        const d = Math.sqrt(dd), nx = dx / d, ny = dy / d, nz = dz / d, push = (2 * R - d) * (pi === GAS ? .2 : .9);
        const wi = pi === SOLID ? 0 : pj === SOLID ? 1 : .5, wj = pj === SOLID ? 0 : 1 - wi;
        pos[a] -= nx * push * wi; pos[a + 1] -= ny * push * wi; pos[a + 2] -= nz * push * wi;
        pos[b] += nx * push * wj; pos[b + 1] += ny * push * wj; pos[b + 2] += nz * push * wj;
        if (pi === GAS) {
          const c = (vel[a] - vel[b]) * nx + (vel[a + 1] - vel[b + 1]) * ny + (vel[a + 2] - vel[b + 2]) * nz;
          if (c > 0) { vel[a] -= c * nx; vel[a + 1] -= c * ny; vel[a + 2] -= c * nz; vel[b] += c * nx; vel[b + 1] += c * ny; vel[b + 2] += c * nz; }
        }
      }
      for (let i = 0; i < N; i++) if (phase[i] !== SOLID) { wallHit(i * 3, -X, X); wallHit(i * 3 + 1, FLOOR, TOP); wallHit(i * 3 + 2, -Z, Z); }
    }
    // Liquid takes its velocity from where it actually got to.
    for (let i = 0; i < N; i++) if (phase[i] === LIQUID) for (let a = i * 3; a < i * 3 + 3; a++) vel[a] = clamp((pos[a] - old[a]) / dt, -9, 9);
    else if (phase[i] === SOLID) vel[i * 3] = vel[i * 3 + 1] = vel[i * 3 + 2] = 0;
  }
  function wallHit(k, lo, hi) {
    if (pos[k] < lo) { pos[k] = lo; vel[k] = Math.abs(vel[k]); }
    if (pos[k] > hi) { pos[k] = hi; vel[k] = -Math.abs(vel[k]); }
  }

  function draw(dt, t) {
    const amp = now.T < 0 || now.melted < 1 ? lerp(.035, .075, clamp((now.T + 20) / 20)) : 0;
    for (let i = 0; i < N; i++) {
      const o = i * 3, s = phase[i] === SOLID ? amp : 0;
      const e = phase[i] === SOLID ? lerp(0, .12, (now.T + 20) / 20) : phase[i] === LIQUID ? lerp(.22, .6, now.T / 100) : lerp(.85, 1, (now.T - 100) / 20);
      tint[i] += (e - tint[i]) * Math.min(1, dt * 4);
      atoms.set(i, pos[o] + s * Math.sin(t * 17 + seed[o]), pos[o + 1] + s * Math.sin(t * 19 + seed[o + 1]), pos[o + 2] + s * Math.sin(t * 15 + seed[o + 2]), tint[i]);
    }
    atoms.commit(N);
    flame = lerp(flame, lit ? 1 : 0, Math.min(1, dt * 6));
    for (const b of flames) b.burn(fire, dt, flame);
    // Steam leaves the pool as it boils.
    if (lit && now.boiled > 0 && now.boiled < 1) for (let i = Deck.some(dt * 7); i--;) fire.emit(4, (Math.random() - .5) * 7, 2.5, (Math.random() - .5) * 4, .7, 1.8, 0, 1.6, 0);
    fire.step(dt, t);
  }

  // --- Readouts ---
  function say() {
    const { T, melted, boiled } = now, deg = `${Math.round(T)} °C`.replace('-', '−'), pc = x => Math.round(x * 100) + '%';
    const [a, b, c] = E <= E1 ? ['Ice at ', deg, ''] : melted < 1 ? ['Melting, ', pc(melted), ' liquid, stuck at 0 °C']
      : !boiled ? ['Water at ', deg, ''] : boiled < 1 ? ['Boiling, ', pc(boiled), ' steam, stuck at 100 °C'] : ['Steam at ', deg, ''];
    const el = $('p-say'), bold = el.querySelector('b');
    if (!bold.nextSibling) bold.after('');
    bold.previousSibling.data = a; bold.textContent = b; bold.nextSibling.data = c;
  }
  function chart() {
    const { c, w, h } = Deck.plot('p-plot'), l = 52, r = w - 8, top = 12, bot = h - 24;
    const x = E => lerp(l, r, E / END), y = T => lerp(bot, top, (T + 30) / 150);
    c.lineWidth = 1; c.globalAlpha = .4; c.beginPath();
    c.moveTo(l, top); c.lineTo(l, bot); c.lineTo(r, bot);
    for (const T of [0, 100]) { c.moveTo(l - 5, y(T)); c.lineTo(l, y(T)); }
    for (const e of [0, 1000, 2000, 3000]) { c.moveTo(x(e), bot); c.lineTo(x(e), bot + 5); }
    c.stroke(); c.globalAlpha = 1;
    c.textAlign = 'right';
    c.fillText('0 °C', l - 9, y(0) + 4); c.fillText('100 °C', l - 9, y(100) + 4); c.fillText('3,000 kJ', w, h - 4);
    c.textAlign = 'center';
    c.fillText('0', x(0), h - 4); c.fillText('1,000', x(1000), h - 4); c.fillText('2,000', x(2000), h - 4);
    c.fillText('boiling', x((E3 + E4) / 2), y(100) + 18);
    c.textAlign = 'left'; c.fillText('melting', x(E2) + 7, y(0) + 9);
    const line = pts => { c.beginPath(); pts.forEach(([e, T]) => c.lineTo(x(e), y(T))); c.stroke(); };
    c.lineWidth = 2.5; line(CURVE);
    c.strokeStyle = c.fillStyle = '#ffe27a'; c.lineWidth = 4;
    line([...CURVE.filter(k => k[0] < E), [E, now.T]]);
    c.beginPath(); c.arc(x(E), y(now.T), 6, 0, 7); c.fill();
  }
  let halfway = 0, rest = 0, own = true, burns = 0;           // own: boiled by the burner alone; burns: times lit since ice
  const moved = () => { own = E <= E3; burns = E <= E1 ? 0 : 99; };
  function setEnergy(v) {
    E = v; now = water(E);
    if (E >= END) lit = false;
    if (now.boiled > .45) Deck.reveal('phases');
    if (Math.abs(now.boiled - .5) < .015) halfway += 1; else halfway = 0;
    $('p-burn').disabled = E >= END;
    $('p-burn').textContent = lit ? 'Turn it off' : 'Light the burner';
    say();
    return Math.round(E).toLocaleString('en-US') + ' kJ';
  }

  Deck.scene({
    id: 'phases', w: 11.4, h: 11.4, tilt: [.16, -.3],
    goal: 'Stir it with your hand, tap the burner, then stop at half water, half steam.',
    more: ['Stop at 49 to 51% steam using only the burner', 'From ice, one single burn: stop at 49 to 51% steam'],
    ask: { q: 'Which takes more energy for a kilogram of water?', a: ['Heating it, 0 to 100 °C', 'Boiling it all away', 'They take the same'], right: 1, why: 'Heating takes about 420 kJ, boiling about 2,260 kJ. Pulling molecules apart is the costly part.' },
    best: { show: v => v.toFixed(1) + '% off', low: true },
    grab(e) { const q = e.at(0); if (Math.abs(q.x) > 4.8 || q.y < -3 || q.y > 4.8 || !now.melted) return false; hand = e; last = q; return true; },
    drag(e) { hand = e; },
    drop() { hand = null; },
    tap(e) { if (e.at(2.5).y < -3 && E < END) $('p-burn').click(); },
    heat: () => {
      const T = now.T;
      return T < 0 ? lerp(.05, .2, (T + 20) / 20) : T < 100 ? lerp(.2, .75, T / 100) : lerp(.75, .9, (T - 100) / 20);
    },
    init(g) {
      const s = new THREE.Group(); s.position.y = -2.8; g.add(s); Deck.shade(g, 14, 10.5, 0, -4.55, 0, .7);
      Deck.glass(s, 9, 7.5, 6).position.y = 3.75;
      atoms = new Deck.Atoms(s, N, R);
      build();
      // Stove: two ring burners under an iron grate, on an enamel top.
      fire = new Deck.Fire(s, 320);
      const iron = Deck.metal(0x4a484a, .5);
      Deck.part(s, new THREE.BoxGeometry(9.6, .22, 6.6), Deck.paint(0x1c1e22, .75), 0, -1.62, 0);
      for (const x of [-2.25, 2.25]) flames.push(Deck.burner(s, x, -1.2, 0, 1.25, .62));
      for (const z of [-2.4, -.8, .8, 2.4]) Deck.part(s, new THREE.BoxGeometry(9.2, .14, .14), iron, 0, -.12, z);
      for (const x of [-4.4, 0, 4.4]) { Deck.part(s, new THREE.BoxGeometry(.14, .14, 6), iron, x, -.12, 0); for (const z of [-2.8, 2.8]) Deck.part(s, new THREE.BoxGeometry(.16, 1.3, .16), iron, x, -.85, z); }
      slider = Deck.range('p-e', setEnergy); slider.el.addEventListener('input', moved);
      Deck.scrub('p-plot', x => { slider.set(Math.round(clamp((x - 52) / ($('p-plot').clientWidth - 60)) * END)); moved(); });
      Deck.click('p-burn', () => {
        lit = !lit; Deck.sound(lit ? 'whoosh' : 'tick', .6);
        if (lit) { if (E <= E1) { burns = 1; own = true; } else burns++; }
        else if (burns === 1 && now.boiled > 0 && now.boiled < 1) Deck.score('phases', Math.abs(now.boiled - .5) * 100);
        setEnergy(E);
      });
    },
    step(dt, t) {
      if (lit && dt) { const e = Math.min(END, E + 300 * dt); slider.set(e); setEnergy(e); }
      rest = halfway && !lit ? rest + dt : 0;     // it has to stop there
      if (rest > .7) {
        Deck.done('phases');
        if (own) Deck.award('phases', 2);
        if (own && burns === 1 && Deck.stars('phases') > 1) Deck.award('phases', 3);
      }
      Deck.hum('fire', flame * .5); Deck.hum('bubble', lit && now.boiled > 0 && now.boiled < 1 ? .7 : lit && now.T > 80 ? .3 : 0); Deck.hum('steam', lit && now.boiled ? .25 : 0);
      if (dt) move(dt, t);
      draw(dt, t);
      chart();
    },
  });
}
