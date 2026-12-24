/* Argon in a glass box: real elastic collisions, speeds sorting themselves into Maxwell–Boltzmann. */
{
  const { $, clamp, gauss } = Deck;
  const N = 420, R = .17, MS = 86.6;            // MS: m/s per world unit/s, so 300 K has rms 5 units/s
  const LIM = [5 - R, 3.75 - R, 3 - R];         // half box, less one radius
  const p = new Float64Array(N * 3), v = new Float64Array(N * 3);
  const BIN = 50, BINS = 28, VMAX = BIN * BINS; // histogram, m/s
  const raw = new Float64Array(BINS), hist = new Float64Array(BINS);
  const rms = T => 5 * Math.sqrt(T / 300);
  let T = 300, atoms, mean = 399, slider, hand = null, last = null;
  let own = true, clock = -1, shown = 0, warm = 0, said = '';   // own: this heat came from stirring, not the slider
  const RACE = 15;                               // seconds, as the third star says
  let pet = -1, halo, trail; const TR = 160;     // the atom being followed, and its path

  // Scale every velocity so the mean kinetic energy is exactly that of temperature T.
  function thermostat() {
    let s = 0;
    for (const x of v) s += x * x;
    const k = rms(T) / Math.sqrt(s / N);
    for (let i = 0; i < v.length; i++) v[i] *= k;
  }

  function move(dt) {
    for (let i = 0; i < p.length; i++) {
      const L = LIM[i % 3];
      p[i] += v[i] * dt;
      if (Math.abs(p[i]) > L) { p[i] = Math.sign(p[i]) * L; v[i] = -Math.sign(p[i]) * Math.abs(v[i]); }
    }
    const D = 2 * R;
    for (let a = 0; a < p.length; a += 3) for (let b = a + 3; b < p.length; b += 3) {
      const x = p[a] - p[b]; if (x > D || x < -D) continue;
      const y = p[a + 1] - p[b + 1]; if (y > D || y < -D) continue;
      const z = p[a + 2] - p[b + 2], d2 = x * x + y * y + z * z;
      if (d2 > D * D || d2 === 0) continue;
      const vn = (v[a] - v[b]) * x + (v[a + 1] - v[b + 1]) * y + (v[a + 2] - v[b + 2]) * z;
      if (vn >= 0) continue;                    // already separating
      const k = vn / d2;                        // equal masses swap velocity along the line of centres
      v[a] -= k * x; v[a + 1] -= k * y; v[a + 2] -= k * z;
      v[b] += k * x; v[b + 1] += k * y; v[b + 2] += k * z;
    }
  }

  // Drag your hand through the gas: atoms near it pick up its motion, and that is heat.
  function stir() {
    const at = hand.at(0), x = at.x - last.x, y = at.y - last.y; last = at;
    if (!x && !y) return;
    for (let i = 0; i < v.length; i += 3) {
      const d = Deck.toRay(hand, p[i], p[i + 1], p[i + 2]);
      if (d < 1.5) { const k = 2.6 * (1 - d / 1.5); v[i] += x * k; v[i + 1] += y * k; v[i + 2] += gauss() * k * .4 * Math.hypot(x, y); }
    }
    if (clock < 0 && own && T <= 60) { clock = 0; }
    Deck.hum('wind', Math.hypot(x, y) * 1.6);
    let s = 0; for (const a of v) s += a * a;
    slider.set(clamp(Math.round(300 * s / N / 25), 50, 1000));
    if (!own) return;
    if (T >= 600) Deck.done('temperature');
    if (T >= 900 && Deck.stars('temperature')) Deck.award('temperature', 2);
    if (T >= 900 && clock >= 0) {
      Deck.score('temperature', clock); tell(`. 50 to 900 K in ${clock.toFixed(1)} s`);
      if (clock < RACE && Deck.stars('temperature') > 1) Deck.award('temperature', 3);
      clock = -1;
    }
  }
  const tell = s => { if (s !== said) $('t-clock').textContent = said = s; };
  function follow() {
    halo.visible = trail.visible = pet >= 0;
    if (pet < 0) return;
    const a = trail.geometry.attributes.position, o = pet * 3;
    a.array.copyWithin(3, 0, (TR - 1) * 3); a.array.set([p[o], p[o + 1], p[o + 2]]); a.needsUpdate = true;
    halo.position.set(p[o], p[o + 1], p[o + 2]);
  }

  function measure(k) {
    raw.fill(0);
    let sum = 0;
    for (let i = 0; i < N; i++) {
      const s = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]) * MS;
      sum += s;
      if (s < VMAX) raw[Math.floor(s / BIN)] += 1 / (N * BIN);
      atoms.set(i, p[i * 3], p[i * 3 + 1], p[i * 3 + 2], s / 1000);
    }
    atoms.commit();
    for (let i = 0; i < BINS; i++) hist[i] += (raw[i] - hist[i]) * k;
    mean += (sum / N - mean) * k;
  }

  const peak = T => .83 / (rms(T) * MS * Math.sqrt(2 / 3));   // height of the curve's top
  function draw() {
    const { c, w, h } = Deck.plot('t-plot'), base = h - 22, X = s => s / VMAX * w;
    // Gentle rescale: hot curves still flatten, cold ones never leave the plot.
    const top = Math.sqrt(peak(T) * peak(50)) / .92, Y = f => base - Math.min(1, f / top) * (base - 4);
    c.globalAlpha = .55;
    for (let i = 0; i < BINS; i++) { const y = Y(hist[i]); c.fillRect(X(i * BIN) + 1, y, w / BINS - 2, base - y); }
    c.globalAlpha = 1;
    c.fillRect(0, base, w, 1);
    for (let s = 0; s < 1300; s += w < 420 ? 400 : 200) {
      if (X(s) > w - 105) break;
      c.fillRect(Math.max(0, X(s) - .5), base, 1, 5);
      c.textAlign = s ? 'center' : 'left'; c.fillText(s, X(s), h - 4);
    }
    c.textAlign = 'right'; c.fillText('speed, m/s', w, h - 4);
    const vp = rms(T) * MS * Math.sqrt(2 / 3), A = 4 / (Math.sqrt(Math.PI) * vp);
    c.strokeStyle = '#ffe27a'; c.lineWidth = 3; c.beginPath();
    for (let x = 0; x <= w; x += 2) { const u = x / w * VMAX / vp; c.lineTo(x, Y(A * u * u * Math.exp(-u * u))); }
    c.stroke();
    if (pet >= 0) {
      const o = pet * 3, x = Math.min(w - 2, X(Math.hypot(v[o], v[o + 1], v[o + 2]) * MS)), right = x > w - 90;
      c.fillStyle = '#fff'; c.fillRect(x - 1, 2, 2, base - 2);
      c.textAlign = right ? 'right' : 'left'; c.fillText('your atom', x + (right ? -6 : 6), 13);
    }
  }

  Deck.scene({
    id: 'temperature', w: 12.6, h: 10.2,
    goal: 'Drag through the gas and stir it from 300 K past 600 K. Tap an atom to follow it.',
    more: ['Stir it past 900 K, starting at 300 K or colder', 'Slide to 50 K, then stir past 900 K in 15 seconds'],
    ask: { q: 'Heat the gas from 300 K to 600 K. What happens to the average speed?', a: ['It doubles', 'It rises by about 40%', 'It stays the same'], right: 1, why: 'The energy doubles, but speed follows the square root of the temperature, and √2 is about 1.4.' },
    best: { show: v => v.toFixed(1) + ' s', low: true },
    grab(e) { const q = e.at(0); if (Math.abs(q.x) > 5.6 || Math.abs(q.y) > 4.4) return false; hand = e; last = q; return true; },
    drag(e) { hand = e; stir(); },
    drop() { hand = null; },
    tap(e) {
      let best = .55, hit = -1;
      for (let i = 0; i < N; i++) { const d = Deck.toRay(e, p[i * 3], p[i * 3 + 1], p[i * 3 + 2]); if (d < best) { best = d; hit = i; } }
      pet = hit === pet ? -1 : hit; Deck.sound('pop', .5);
      if (pet >= 0) { const a = trail.geometry.attributes.position.array; for (let i = 0; i < TR; i++) a.set([p[pet * 3], p[pet * 3 + 1], p[pet * 3 + 2]], i * 3); }
    },
    init(g) {
      Deck.glass(g, 10, 7.5, 6); Deck.shade(g, 15, 10, 0, -3.9, 0, .6);
      atoms = new Deck.Atoms(g, N, R);
      for (let i = 0; i < N; i++) {             // 10 × 7 × 6 starting grid, no overlaps
        p[i * 3] = (i % 10 - 4.5) * .95;
        p[i * 3 + 1] = (Math.floor(i / 10) % 7 - 3) * 1;
        p[i * 3 + 2] = (Math.floor(i / 70) - 2.5) * .9;
      }
      for (let i = 0; i < v.length; i++) v[i] = gauss();
      halo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.6, 20, 14), new THREE.MeshBasicMaterial({ color: 0xffe27a })); g.add(halo);
      trail = new THREE.Line(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(TR * 3), 3)), new THREE.LineBasicMaterial({ color: 0xffe27a }));
      trail.frustumCulled = false; g.add(trail);
      slider = Deck.range('t-temp', x => { T = x; thermostat(); return `${x} K`; });
      slider.el.addEventListener('input', () => { own = T <= 300; clock = -1; tell(''); });
      Deck.click('t-same', () => {
        Deck.sound('tick');
        for (let i = 0; i < v.length; i += 3) {
          const x = gauss(), y = gauss(), z = gauss(), k = rms(T) / Math.hypot(x, y, z);
          v[i] = x * k; v[i + 1] = y * k; v[i + 2] = z * k;
        }
        measure(1);                             // show the spike at once
      });
      for (let i = 0; i < 150; i++) move(.02);  // forget the grid
      measure(1); follow();
    },
    step(dt, t) {
      let fast = 0;
      for (const x of v) fast = Math.max(fast, Math.abs(x));
      const n = Math.ceil(dt * fast / .1);      // nothing moves more than a third of a diameter per substep
      for (let i = 0; i < n; i++) move(dt / n);
      if (dt) follow();
      if (clock >= 0) { clock += dt; if (clock > 60) { clock = -1; tell(''); } else tell(`. Stirring for ${clock.toFixed(0)} s`); }
      warm = T >= 600 ? warm + dt : 0; if (warm > 1.2) Deck.reveal('temperature');
      measure(1 - Math.exp(-dt / .45));
      draw();
      if (Math.abs(t - shown) > .2) { shown = t; $('t-mean').textContent = `${Math.round(mean)} m/s`; }
    },
    heat: () => clamp((T - 50) / 950)
  });
}
