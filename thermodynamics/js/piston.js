/* First law: a gas under a piston, and its energy ledger. 1 mol of monatomic ideal gas. V in litres, so R*T/V is in kPa. */
{
  const { $, lerp, clamp, gauss } = Deck;
  const R = 8.314, CV = 1.5 * R, RAD = 2.9;
  const WARM = new THREE.Color(0xff5a1c), COLD = new THREE.Color(0x2388e8);

  // Atoms flying in a cylinder of length len and bore b. put(i, along, u, v, energy) draws one.
  class Gas {
    constructor(g, n, r) {
      this.r = r; this.atoms = new Deck.Atoms(g, n, r);
      this.a = Array.from({ length: n }, () => {
        const q = Math.sqrt(Math.random()), f = Math.random() * 2 * Math.PI, v = [gauss(), gauss(), gauss()];
        return { x: q * Math.cos(f), y: Math.random(), z: q * Math.sin(f), vx: v[0], vy: v[1], vz: v[2], e: (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) / 3 };
      });
    }
    step(dt, len, T, bore, put) {
      const s = 2.1 * Math.sqrt(T / 300) * dt, wide = bore - .06 - this.r, tall = Math.max(.02, len - 2 * this.r);
      this.a.forEach((p, i) => {
        p.x += p.vx * s / wide; p.z += p.vz * s / wide; p.y += p.vy * s / tall;
        const d = p.x * p.x + p.z * p.z, dot = p.x * p.vx + p.z * p.vz;
        if (d > 1) {
          if (dot > 0) { p.vx -= 2 * dot * p.x / d; p.vz -= 2 * dot * p.z / d; }
          const q = 1 / Math.sqrt(d); p.x *= q; p.z *= q;
        }
        // Fold, so a fast atom under a low lid still lands inside.
        if (p.y < 0 || p.y > 1) { const m = Math.floor(p.y); p.y -= m; if (m & 1) { p.y = 1 - p.y; p.vy = -p.vy; } }
        put(i, this.r + p.y * tall, p.x * wide, p.z * wide, T / 850 * (.55 + .45 * p.e));
      });
      this.atoms.commit();
    }
  }
  Deck.Gas = Gas;

  // floor: y of the gas floor; top: glass height; rod: rod length; r: atom radius.
  class Piston {
    constructor(g, { floor, top, rod, n = 220, r = .17 }) {
      this.floor = floor; this.r = r; this.n = n; this.h = null; this.T = null;
      const metal = Deck.metal;
      const disc = (rad, h, mat, y, parent) => {
        const m = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, h, 72), mat);
        m.position.y = y; m.castShadow = m.receiveShadow = true; parent.add(m); return m;
      };
      this.base = disc(RAD + .35, .4, metal(0xc9ced6), floor - .2, g);
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(RAD, RAD, top, 72, 1, true), Deck.glassMat());
      wall.position.y = floor + top / 2; wall.renderOrder = 2; g.add(wall);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(RAD, .045, 10, 96), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      rim.rotation.x = Math.PI / 2; rim.position.y = floor + top; g.add(rim);

      const lid = this.lid = new THREE.Group(); g.add(lid);
      disc(RAD - .05, .34, metal(0xdde1e7), .17, lid);
      for (const y of [.09, .25]) disc(RAD - .02, .06, metal(0x2a2628, .6), y, lid);
      disc(.62, .16, metal(0xe0aa4c, .22), .42, lid);
      disc(.25, rod, metal(0xdfe3e8), .34 + rod / 2, lid);
      const grip = disc(.2, 2, metal(0xf1f3f6), .34 + rod, lid); grip.rotation.z = Math.PI / 2;

      this.gas = new Gas(g, n, r);
    }
    // Heat glow of the base plate: k > 0 warm, k < 0 cold.
    glow(k) {
      const m = this.base.material, to = k > 0 ? WARM : COLD, a = Math.min(1, Math.abs(k));
      m.color.set(0xc9ced6).lerp(to, a); m.emissive.copy(to).multiplyScalar(a * .15);
    }
    // Ease the drawn state towards lid height h and temperature T, then move the atoms.
    step(dt, h, T, rate = 14) {
      const k = this.h == null ? 1 : 1 - Math.exp(-dt * rate);
      this.h = lerp(this.h ?? h, h, k); this.T = lerp(this.T ?? T, T, k);
      this.lid.position.y = this.floor + this.h;
      this.gas.step(dt, this.h, this.T, RAD, (i, y, x, z, e) => this.gas.atoms.set(i, x, this.floor + y, z, e));
    }
  }

  // ---------- First law ----------
  {
    const TOP = 6.2, VMAX = 40, HEAT = 500, W0 = 7.2, H0 = 11.2;
    const s = { V: 24, Q: 0, W: 0, get T() { return 300 + (this.Q - this.W) / CV; } }; // T follows from Q - W, so the books cannot drift
    let pis, vol, cooled = 0, stir = 0, glow = 0, from = 24, fire, ringed, burn = 0, chill = 0;

    function moveTo(V) {
      const T = s.T;
      if ($('f-iso').checked) {
        const w = R * T * Math.log(V / s.V);
        s.Q += w; s.W += w; glow = clamp(glow + w / 500, -1, 1);
        cooled = 0;
      } else {
        s.W -= CV * T * ((s.V / V) ** (2 / 3) - 1);
        // The guess: an expansion with no heat added, seen to cool the gas.
        cooled = V > s.V ? cooled + T - s.T : 0;
        if (cooled > 25) Deck.reveal('first');
      }
      stir = Math.min(1, stir + Math.abs(V - s.V) * .12);
      if (V !== s.V && (V <= 8 || V >= VMAX)) Deck.sound('thud', .6);
      s.V = V;
    }
    const kJ = c => (c > 0 ? '+' : c < 0 ? '−' : '') + (Math.abs(c) / 100).toFixed(2) + ' kJ';
    function show() {
      const T = s.T, U = s.Q - s.W, top = Math.max(4000, Math.abs(s.Q), Math.abs(s.W), Math.abs(U));
      // Stored is the difference of the rounded figures, so the printed sum balances too.
      if (!s.Q && T > 600) Deck.done('first');
      if (s.Q > 0 && T > 1000 && Deck.stars('first')) Deck.award('first', 2);
      // A full round trip: whatever heat stayed in must have come out as work.
      if (s.W >= 1000 && Math.abs(T - 300) <= 5 && Math.abs(s.V - 24) <= .5 && Deck.stars('first') > 1) Deck.award('first', 3);
      const q = Math.round(s.Q / 10), w = Math.round(s.W / 10);
      [['q', s.Q, q], ['w', s.W, w], ['u', U, q - w]].forEach(([id, x, c]) => {
        const b = $(`f-${id}b`), p = Math.abs(x) / top * 50;
        b.style.width = p + '%'; b.style.left = (x < 0 ? 50 - p : 50) + '%';
        $('f-' + id).textContent = kJ(c);
      });
      $('f-t').textContent = Math.round(T) + ' K';
      $('f-p').textContent = Math.round(R * T / s.V) + ' kPa';
      // Holding the temperature steady rules out heating at fixed volume.
      const iso = $('f-iso').checked;
      $('f-add').disabled = iso || T + HEAT / CV > 900;
      $('f-sub').disabled = iso || T - HEAT / CV < 120;
    }

    Deck.scene({
      id: 'first', w: W0, h: H0, tilt: [.2, -.25], mix: true,
      goal: 'Drag the piston: pass 600 K without adding any heat. Tap the base to heat it.',
      more: ['Pass 1,000 K. It takes heat and squeezing', 'Get 1 kJ of work out, then return to 300 K and 24 L'],
      ask: { q: 'The gas pushes the piston out and no heat is added. What happens to it?', a: ['It warms up', 'It cools down', 'Its temperature stays put'], right: 1, why: 'Pushing the piston is work. With no heat coming in, the gas pays for it out of its own energy.' },
      grab() { from = s.V; return true; },
      drag(e) { vol.set(clamp(from + e.uy / TOP * VMAX, 8, VMAX)); },
      tap(e) { if (e.at(RAD).y < -2.6) $('f-add').click(); },
      init(g) {
        Deck.shade(g, 10.5, 10.5, 0, -4.9, 0, .7);
        pis = new Piston(g, { floor: -2.85, top: TOP + .4, rod: 1.35 });
        fire = new Deck.Fire(g, 220);
        ringed = Deck.burner(g, 0, -4.35, 0, 1.5, .55);
        for (let i = 0; i < 3; i++) { const a = i * 2.094 + .5; Deck.part(g, Deck.rod(.13, 1.7, 20), Deck.metal(0x55585e, .4), Math.cos(a) * (RAD + .1), -4.05, Math.sin(a) * (RAD + .1)); }
        vol = Deck.range('f-vol', V => { moveTo(V); show(); return V.toFixed(1) + ' L'; });
        const heat = q => () => { s.Q += q; cooled = 0; Deck.sound('whoosh', .5); glow = Math.sign(q); if (q > 0) burn = 1.6; else chill = 1.6; show(); };
        Deck.click('f-add', heat(HEAT)); Deck.click('f-sub', heat(-HEAT));
        $('f-iso').addEventListener('change', show);
        Deck.click('f-reset', () => {
          $('f-iso').checked = false; s.V = 24; s.Q = s.W = cooled = 0; vol.set(24); glow = 0; show();
        });
      },
      step(dt, t) {
        burn = Math.max(0, burn - dt); chill = Math.max(0, chill - dt);
        ringed.burn(fire, dt, Math.min(1, burn * 1.6 + Math.max(0, glow - .3)));
        if (chill || glow < -.3) for (let i = Deck.some(dt * 34); i--;) { const a = Math.random() * 6.283; fire.emit(4, Math.cos(a) * 3, -3, Math.sin(a) * 3, .5, 1.4, Math.cos(a) * .7, -.7, Math.sin(a) * .7); }
        fire.step(dt, t);
        Deck.hum('fire', Math.min(1, burn) * .6); Deck.hum('steam', Math.min(1, chill) * .4);
        stir *= Math.exp(-dt * 7); Deck.hum('gas', stir * .8);
        glow *= Math.exp(-dt * 1.6); pis.glow(glow);
        pis.step(dt, s.V / VMAX * TOP, s.T);
      },
      heat: () => (s.T - 150) / 800
    });
  }

}
