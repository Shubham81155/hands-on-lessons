/* Second law: a gas let into the empty half of a box. The atoms do not touch each other,
   so every position is a closed-form function of one clock, and running the clock back
   retraces every path exactly. */
{
  const { $, lerp, clamp, gauss } = Deck;
  const phone = innerWidth <= 820;               // a stubbier box suits the upright slot
  const W = phone ? 9.5 : 16, H = phone ? 6.8 : 5, D = 3.6, HALF = .14; // box, half thickness of the wall
  const MAX = 400, SIGMA = 2.6;                  // thermal speed per axis, units/s
  const q = new Float64Array(MAX * 3), v = new Float64Array(MAX * 3), from = new Float64Array(MAX * 3);
  const p = new Float64Array(MAX * 3), speed = new Float64Array(MAX);
  let mode = 'walled';                           // walled, lifting, free, reversing, demon
  let n = 100, r = .2, clock = 0, back = 1;      // back = speed of the reversal
  let wallUp = 0, glide = 1, seen = 0, wasAll = true, flash = 0, resting = true;
  let atoms, wall, glow, count, pull = false;

  // Maxwell's demon: a small door that you hold open.
  const CREW = 12, DOOR = H * .24, NEED = 10;    // atoms, half height of the door, atoms to win with
  let gate, leaf, ajar = 0, holding = false, best = 0, secs = 0, slips = 0, won = false;
  function demonStart() {
    count.set(CREW); mode = 'demon'; resting = false; glide = 1; best = secs = slips = 0; won = false; r = radius(CREW); Deck.sound('pop');
    for (let i = 0; i < CREW; i++) {
      const side = i % 2 ? 1 : -1;
      p[i * 3] = side * lerp(1, W / 2 - r, Math.random());
      for (const a of [1, 2]) p[i * 3 + a] = lerp(lo(a), -lo(a), Math.random());
      for (let a = 0; a < 3; a++) v[i * 3 + a] = gauss() * SIGMA * .6;
      if (Math.abs(v[i * 3]) < 1.2) v[i * 3] = v[i * 3] < 0 ? -1.2 : 1.2;   // no stragglers, so a round stays short
      speed[i] = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]) / SIGMA / .6;
    }
    labels();
  }
  const FAST = 20, SLIPS = 2;                    // as the star lines say
  function demonStep(dt) {
    secs += dt;
    ajar = lerp(ajar, holding ? 1 : 0, 1 - Math.exp(-16 * dt));
    const near = HALF + r;
    for (let i = 0; i < CREW; i++) {
      const o = i * 3, x = p[o], nx = x + v[o] * dt;
      const through = ajar > .5 && Math.abs(p[o + 1]) < DOOR - r * .5;
      // Reaching the wall: pass if the door is open there, else bounce.
      if (Math.abs(x) >= near && (Math.abs(nx) < near || x * nx < 0) && !through) v[o] = Math.sign(x) * Math.abs(v[o]);
      else {
        p[o] = nx;
        if (x > 0 && nx <= 0) Deck.sound('pop', .6);
        else if (x < 0 && nx >= 0) { slips++; Deck.sound('thud', .45); }
      }
      for (let a = 1; a < 3; a++) p[o + a] += v[o + a] * dt;
      for (let a = 0; a < 3; a++) { const L = -lo(a); if (Math.abs(p[o + a]) > L) { p[o + a] = Math.sign(p[o + a]) * L; v[o + a] = -Math.sign(p[o + a]) * Math.abs(v[o + a]); } }
    }
  }
  const demonSays = left => {
    best = Math.max(best, left);
    if (best >= NEED) {
      if (!won) { won = true; Deck.score('second', secs); Deck.done('second'); if (secs < FAST) Deck.award('second', 2); labels(); }
      if (left >= CREW - 1 && slips <= SLIPS && Deck.stars('second') > 1) Deck.award('second', 3);
    }
    return best >= NEED ? 'You lowered the gas’s entropy. The bill: a demon has to remember each atom, and wiping that memory gives off at least as much entropy as you saved.'
      : `Open the door only for atoms heading left. ${left} of ${CREW} are there; you need ${NEED}. Slips: ${slips}.`;
  };
  function lift() { mode = 'lifting'; resting = false; seen = 0; Deck.sound('whoosh', .7); labels(); }

  const open = () => mode === 'free' || mode === 'reversing';
  const radius = n => lerp(.36, .17, Math.sqrt(n / MAX));

  // Bounce x between lo and hi. Returns the position; `sign` is the direction of travel.
  let sign = 1;
  function reflect(x, lo, hi) {
    const L = hi - lo;
    let u = (x - lo) / L % 2; if (u < 0) u += 2;
    sign = u > 1 ? -1 : 1;
    return lo + L * (u > 1 ? 2 - u : u);
  }
  const lo = a => -[W, H, D][a] / 2 + r;
  const hi = a => a ? -lo(a) : open() ? W / 2 - r : -HALF - r;

  function place() {
    for (let i = 0; i < n; i++) for (let a = 0; a < 3; a++) p[i * 3 + a] = reflect(q[i * 3 + a] + v[i * 3 + a] * clock, lo(a), hi(a));
  }
  // Restart the clock from where the atoms are now, keeping their motion. flip = -1 turns them round.
  function rebase(flip = 1) {
    for (let i = 0; i < MAX * 3; i++) {
      q[i] = reflect(q[i] + v[i] * clock, lo(i % 3), hi(i % 3));
      v[i] *= sign * flip;
    }
    clock = 0;
  }
  function deal() {
    mode = 'walled'; clock = 0;
    for (let i = 0; i < MAX * 3; i++) { q[i] = lerp(lo(i % 3), hi(i % 3), Math.random()); v[i] = gauss() * SIGMA; }
    for (let i = 0; i < MAX; i++) speed[i] = Math.hypot(v[i * 3], v[i * 3 + 1], v[i * 3 + 2]) / SIGMA;
  }
  function startOver() { from.set(p); glide = 0; deal(); resting = true; seen = 0; labels(); }
  function labels() {
    $('s-wall').textContent = resting ? 'Remove the wall' : 'Start over';
    $('s-rev').disabled = mode !== 'free';
    const d = mode === 'demon';
    $('s-rev').hidden = d; $('s-door').hidden = !d; $('s-say').hidden = !d;
    $('s-demon').hidden = d && !won; $('s-demon').textContent = d ? 'Play again' : 'Play Maxwell’s demon'; $('s-figs').hidden = d;
    $('s-seen').textContent = seen;
  }

  // A <sup>, since the web font lacks some of the superscript digits.
  const sup = k => `<sup style="font-size:.6em;line-height:0">${k}</sup>`;
  const odds = n => n <= 13 ? '1 in ' + (2 ** n).toLocaleString('en-US') : '1 in 10' + sup(Math.round(n * Math.log10(2)));

  Deck.scene({
    id: 'second', w: phone ? 11.2 : 18, h: phone ? 8 : 6.3, tilt: [.17, -.16],
    heat: () => .45,
    goal: 'Pull the wall up. Then play Maxwell’s demon and sort 10 of 12 atoms to the left.',
    more: ['Play the demon again and win within 20 seconds', 'Get 11 of 12 left with no more than 2 slips'],
    ask: { q: 'Reverse every spread-out atom. What happens?', a: ['It goes back to the left', 'It keeps spreading out', 'The atoms stop'], right: 0, why: 'The laws of motion work just as well backwards. Only the odds give time a direction.' },
    best: { show: v => v.toFixed(1) + ' s', low: true },
    grab(e) {
      if (mode === 'demon') { Deck.sound('tick'); return holding = true; }
      return pull = mode === 'walled' && Math.abs(e.at(0).x) < 1.3;
    },
    drag(e) {
      if (!pull) return;
      wallUp = clamp(e.uy / (H * .7));
      if (wallUp > .5) { pull = false; lift(); }
    },
    drop() { holding = pull = false; },
    init(g) {
      Deck.glass(g, W, H, D); Deck.shade(g, W * 1.25, D * 2.1, 0, -H / 2 - .1, 0, .6);
      atoms = new Deck.Atoms(g, MAX, 1);
      wall = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, H, D), new THREE.MeshLambertMaterial({ color: 0xf4ece6, transparent: true }));
      g.add(wall);
      // Left half lights up when the gas gathers there by chance.
      glow = new THREE.Mesh(new THREE.BoxGeometry(W / 2, H, D), new THREE.MeshBasicMaterial({ color: 0xffe27a, transparent: true, opacity: 0, side: THREE.BackSide, depthWrite: false }));
      glow.position.x = -W / 4; g.add(glow);

      gate = new THREE.Group(); g.add(gate); gate.visible = false;
      const slab = (h, y, color) => { const m = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, h, D), new THREE.MeshLambertMaterial({ color, transparent: true })); m.position.y = y; gate.add(m); return m; };
      for (const k of [-1, 1]) slab(H / 2 - DOOR, k * (H / 2 + DOOR) / 2, 0xf4ece6);
      leaf = slab(DOOR * 2, 0, 0xffe27a);

      r = radius(n); deal(); place();
      count = Deck.range('s-n', k => {
        if (mode === 'walled') { rebase(); n = k; r = radius(n); place(); }
        else { n = k; r = radius(n); startOver(); }
        $('s-odds').innerHTML = odds(n);
        return k;
      });
      Deck.click('s-wall', () => {
        if (!resting) return startOver();
        lift();
      });
      Deck.click('s-demon', demonStart);
      const door = $('s-door'), hold = on => e => {
        if (e.type.startsWith('key')) { if (e.key !== ' ' && e.key !== 'Enter') return; e.preventDefault(); }
        if (on && !holding) Deck.sound('tick'); holding = on; if (on) Deck.wake(3);
      };
      door.addEventListener('pointerdown', e => { door.setPointerCapture(e.pointerId); hold(true)(e); });
      for (const k of ['pointerup', 'pointercancel', 'blur', 'keyup']) door.addEventListener(k, hold(false));
      door.addEventListener('keydown', hold(true));
      Deck.click('s-rev', () => {
        if (mode !== 'free') return;
        Deck.sound('whoosh', .5); mode = 'reversing'; back = Math.max(1, clock / 6); labels();
        Deck.wake(clock / back + 1.5);           // even when paused, let the reversal finish
      });
      labels();
    },
    step(dt) {
      if (mode === 'reversing') {
        clock = Math.max(0, clock - dt * back);
        place();
        if (!clock) { rebase(-1); mode = 'walled'; resting = true; labels(); Deck.sound('thud', .5); Deck.reveal('second'); }
      } else if (mode === 'demon') demonStep(dt);
      else {
        clock += dt;
        if (mode === 'lifting' && wallUp > .8) { rebase(); mode = 'free'; wasAll = true; labels(); }
        place();
      }

      let left = 0;
      for (let i = 0; i < n; i++) if (p[i * 3] < 0) left++;
      if (mode === 'free') {
        if (left === n && !wasAll) { seen++; flash = 1; Deck.sound('right'); labels(); }
        wasAll = left === n;
      }
      if (mode === 'demon') { const s = demonSays(left); if ($('s-say').textContent !== s) $('s-say').textContent = s; }
      if (glide >= 1) $('s-lr').textContent = `${left} | ${n - left}`;
      else $('s-lr').textContent = `${n} | 0`;

      glide = Math.min(1, glide + dt / .6);
      const k = glide * glide * (3 - 2 * glide), m = atoms.mesh.instanceMatrix.array;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        if (glide < 1) for (let a = 0; a < 3; a++) p[o + a] = lerp(from[o + a], p[o + a], k);
        m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = r;
        atoms.set(i, p[o], p[o + 1], p[o + 2], .5 + (speed[i] - 1.6) * .3);
      }
      atoms.commit(n);

      if (!pull) wallUp = clamp(wallUp + (mode === 'walled' ? (glide > .6 ? -dt : 0) : dt) / .45);
      wall.position.y = wallUp * wallUp * H * .9;
      wall.material.opacity = 1 - wallUp ** 3;
      wall.visible = wallUp < 1 && mode !== 'demon';
      gate.visible = mode === 'demon'; leaf.position.y = ajar * DOOR * 1.9; leaf.material.opacity = 1 - ajar * .8;
      flash = Math.max(0, flash - dt * .9);
      glow.material.opacity = flash * .35;
    },
  });
}
