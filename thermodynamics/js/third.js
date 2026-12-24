/* A perfect crystal that can be halved in temperature forever without reaching zero. */
{
  const { $, clamp } = Deck;
  const M = 7, N = M ** 3, MAX = 60, START = 300;
  const target = () => START / 2 ** halvings;
  const phase = [];
  const off = new Float32Array(N * 3), rate = new Float32Array(N * 3);  // displacement and velocity of a travelling jolt
  let own = true, moves = 0;                     // own: cooled by halving, not by dragging the chart
  let atoms, turn, halvings = 0, logT = Math.log10(START);

  const UNITS = [[1, 'K'], [1e-3, 'mK'], [1e-6, 'µK'], [1e-9, 'nK'], [1e-12, 'pK'], [1e-15, 'fK']];
  function kelvin(T) {
    T = +T.toPrecision(3);
    const [u, name] = UNITS.find(([u]) => T >= u * .9999) || UNITS[5], x = T / u;
    return `${x.toFixed(x >= 99.95 ? 0 : x >= 9.995 ? 1 : x >= .9995 ? 2 : 3)} ${name}`;
  }

  // Said on arriving at or below each temperature.
  const SAY = [
    [300, 'Room temperature.'],
    [77, 'Colder than any place on Earth’s surface.'],
    [4.2, 'Past 77 K, where nitrogen gas turns liquid.'],
    [1, 'Past liquid helium, and colder than deep space at 2.7 K.'],
    [1e-3, 'Below 1 K. Colder than any natural place we know of.'],
    [1e-6, 'Below a thousandth of a kelvin. Laser-cooled atoms get here.'],
    [1e-9, 'Below a millionth of a kelvin. Some gases now act as one giant quantum wave.'],
    [38e-12, 'Below a billionth of a kelvin. The lab record is just ahead.'],
    [0, 'Past the lab record of 38 pK, set in 2021 by a German team using a drop tower.']
  ];
  // Atoms joined by springs, so a pluck runs through the whole crystal and fades.
  function springs(dt) {
    const next = [[1, i => i % M < M - 1], [M, i => Math.floor(i / M) % M < M - 1], [M * M, i => i < N - M * M]];
    for (let n = 0; n < 2; n++) {
      const h = dt / 2;
      for (const [s, ok] of next) for (let i = 0; i < N; i++) if (ok(i)) for (let a = 0; a < 3; a++) {
        const f = (off[(i + s) * 3 + a] - off[i * 3 + a]) * 130 * h;
        rate[i * 3 + a] += f; rate[(i + s) * 3 + a] -= f;
      }
      for (let k = 0; k < N * 3; k++) { rate[k] += -14 * off[k] * h; rate[k] *= 1 - .9 * h; off[k] += rate[k] * h; }
    }
  }
  function pluck(e) {
    const c = Math.cos(-turn.rotation.y), s = Math.sin(-turn.rotation.y), m = (M - 1) / 2;
    const spin = v => ({ x: v.x * c + v.z * s, y: v.y, z: v.z * c - v.x * s }), ray = { o: spin(e.o), d: spin(e.d) };
    let near = 1e9, hit = -1;
    for (let i = 0; i < N; i++) {
      const x = i % M - m, y = Math.floor(i / M) % M - m, z = Math.floor(i / M / M) - m;
      const far = (x - ray.o.x) * ray.d.x + (y - ray.o.y) * ray.d.y + (z - ray.o.z) * ray.d.z;
      if (far < near && Deck.toRay(ray, x, y, z) < .36) { near = far; hit = i; }
    }
    if (hit < 0) return;
    Deck.sound('steel', .55);
    for (const [a, k] of [[0, 'x'], [1, 'y'], [2, 'z']]) rate[hit * 3 + a] += ray.d[k] * 34;
    if (halvings) { halvings = Math.max(0, halvings - 3); moves++; update(); $('k-say').textContent = 'You touched it, and even a nudge is heat. It just warmed up.'; }
  }
  function update() {
    const end = halvings >= MAX, T = target();
    if (T < 1e-9) Deck.reveal('third');
    if (own) {
      if (T < 38e-12) Deck.done('third');
      if (halvings === 43 && moves <= 7 && Deck.stars('third')) Deck.award('third', 2);
      if (halvings === 38 && moves <= 6 && Deck.stars('third') > 1) Deck.award('third', 3);
    }
    $('k-m').textContent = moves;
    $('k-n').textContent = halvings;
    $('k-half').disabled = $('k-ten').disabled = end;
    $('k-say').textContent = end ? `${MAX} halvings, and it is still not zero. It never will be.` : SAY.find(s => T >= s[0])[1];
  }

  const MARKS = [[300, 'room 300 K'], [77, 'liquid nitrogen 77 K'], [4.2, 'liquid helium 4.2 K'], [2.7, 'deep space 2.7 K'], [38e-12, 'lab record 38 pK']];
  const TICKS = [[3, '1000 K'], [0, '1 K'], [-3, '1 mK'], [-6, '1 µK'], [-9, '1 nK'], [-12, '1 pK'], [-15, '1 fK']];
  function draw() {
    const { c, w, h } = Deck.plot('k-plot'), y = h - 27, x1 = w - 30;
    const X = l => 8 + (3 - l) / 19 * (x1 - 8), row = Math.min(24, (y - 14) / 4);
    // Landmarks step down to the right so no leader crosses a label.
    MARKS.forEach(([T, name], i) => {
      const x = X(Math.log10(T)), ty = 12 + Math.min(i, 3) * row, flip = x + 8 + c.measureText(name).width > w;
      c.globalAlpha = .5; c.fillRect(x - .5, ty - 10, 1, y - ty + 10); c.globalAlpha = 1;
      c.textAlign = flip ? 'right' : 'left'; c.fillText(name, x + (flip ? -5 : 5), ty);
    });
    c.textAlign = 'right'; c.fillText(w < 420 ? 'zero is off the end' : 'absolute zero is always further this way', w, 12);
    // Axis: solid as far as it is drawn, dashed onward.
    c.beginPath(); c.moveTo(8, y); c.lineTo(x1, y); c.stroke();
    c.setLineDash([4, 4]); c.beginPath(); c.moveTo(x1 + 4, y); c.lineTo(w - 8, y); c.stroke(); c.setLineDash([]);
    c.beginPath(); c.moveTo(w - 8, y - 5); c.lineTo(w - 1, y); c.lineTo(w - 8, y + 5); c.stroke();
    c.textAlign = 'center';
    for (const [l, name] of TICKS) {
      if (l === 3 && w < 420) continue;
      c.fillRect(X(l) - .5, y, 1, 7);
      c.textAlign = l === 3 ? 'left' : 'center'; c.fillText(name, l === 3 ? 0 : X(l), h - 4);
    }
    const x = X(logT);
    c.strokeStyle = c.fillStyle = '#ffe27a'; c.lineWidth = 4;
    c.beginPath(); c.moveTo(X(Math.log10(START)), y); c.lineTo(x, y); c.stroke();
    c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill();
  }

  Deck.scene({
    id: 'third', w: 10, h: 9.4, tilt: [.32, 0],
    goal: 'Tap an atom to pluck it. Then halve your way past the 38 pK lab record.',
    more: ['Use 7 moves to stop on the first halving below 38 pK', 'Stop at 1.09 nK in 6 moves. A pluck is a move too'],
    ask: { q: 'How many halvings take 300 K below a billionth of a kelvin?', a: ['About 40', 'About 1,000', 'Millions'], right: 0, why: 'Ten halvings already divide by 1,024. Yet each takes only half of what is left, so zero never comes.' },
    tap: pluck,
    init(g) {
      turn = new THREE.Group(); g.add(turn);
      atoms = new Deck.Atoms(turn, N, .3);
      for (let i = 0; i < N * 3; i++) phase.push([Math.random() * 6.283, 9 + Math.random() * 7]);
      const pts = [], m = (M - 1) / 2;          // bonds
      for (let a = -m; a <= m; a++) for (let b = -m; b <= m; b++) pts.push(-m, a, b, m, a, b, a, -m, b, a, m, b, a, b, -m, a, b, m);
      const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
      turn.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .3 })));
      const halve = n => { halvings = Math.min(MAX, halvings + n); moves++; Deck.sound(n > 1 ? 'whoosh' : 'tick', n > 1 ? .45 : 1); update(); };
      Deck.scrub('k-plot', x => {
        const l = 3 - (x - 8) / ($('k-plot').clientWidth - 38) * 19;
        halvings = clamp(Math.round((Math.log10(START) - l) / Math.log10(2)), 0, MAX); own = !halvings; moves = 0; update();
      });
      Deck.click('k-half', () => halve(1));
      Deck.click('k-ten', () => halve(10));
      Deck.click('k-warm', () => { halvings = moves = 0; own = true; Deck.sound('whoosh', .6); update(); });
      update();
    },
    step(dt, t) {
      logT += (Math.log10(target()) - logT) * (1 - Math.exp(-dt * 4));
      const T = 10 ** logT, amp = .16 * Math.sqrt(T / START) + .008, m = (M - 1) / 2;  // .008: zero-point motion
      turn.rotation.y = .5 + t * .12;
      if (dt) springs(dt);
      for (let i = 0; i < N; i++) {
        const o = i * 3, jolt = Math.hypot(off[o], off[o + 1], off[o + 2]);
        const j = k => { const f = phase[i * 3 + k]; return amp * Math.sin(f[0] + f[1] * t); };
        atoms.set(i, i % M - m + j(0) + off[o], Math.floor(i / M) % M - m + j(1) + off[o + 1], Math.floor(i / M / M) - m + j(2) + off[o + 2], T / 600 + jolt * 5);
      }
      atoms.commit();
      const s = kelvin(T); if ($('k-t').textContent !== s) $('k-t').textContent = s;
      draw();
    },
    heat: () => .35 * clamp((logT + 1) / 3.477)
  });
}
