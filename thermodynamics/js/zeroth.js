/* Three crystals. Heat diffuses column by column, and between blocks only while they touch. */
{
  const { $, clamp, lerp } = Deck;
  const COLS = 13, ROWS = 5, S = .92, GAP = 1.5, K = 13;  // K: conduction rate per second
  const T = new Float64Array(COLS).fill(300);
  const block = c => c < 5 ? 0 : c < 8 ? 1 : 2;           // A, thermometer, B
  const SPAN = [[0, 5], [5, 8], [8, 13]], IDS = ['z-la', 'z-lc', 'z-lb'], NAMES = ['A', 'Thermometer', 'B'];
  const mean = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += T[i]; return s / (b - a); };
  const text = (el, s) => { if (el.innerHTML !== s) el.innerHTML = s; };
  const tags = [], boxes = [], phase = [];
  const byHand = [false, false, false], fair = [true, true, true], began = [850, 0, 150], was = [false, false, false], q = new Float64Array(COLS);
  let atoms, held = null, flowing = 0, settled = false;
  const gap = [GAP, 0, GAP], want = [GAP, 0, GAP];         // gap from the thermometer: A, unused, B
  const together = () => !want[0] && !want[2];
  const label = () => { $('z-touch').textContent = together() ? 'Pull them apart' : 'Bring them together'; };

  const mid = ([a, b]) => ((a + b - 1) / 2 - 6) * S;      // block centre when touching

  Deck.scene({
    id: 'zeroth', w: 16, h: 7.1, tilt: [.2, -.2], tags,
    goal: 'Drag blocks A and B against the thermometer until all three agree.',
    more: ['Now make all three agree at 400 K, give or take 5 K', 'Agree at 500 K, within 2, with A and B 500 K apart'],
    ask: { q: 'What moves when hot A touches cold B?', a: ['Cold, from B to A', 'Heat, from A to B', 'Both at once'], right: 1, why: 'Cold is not a thing that flows. A cools and B warms because energy leaves the hotter block.' },
    grab(e) {
      const p = e.at(ROWS * S / 2);
      if (Math.abs(p.y) > 2.7) return false;
      const b = [0, 2].find(b => Math.abs(p.x - boxes[b].position.x) < 2.6);
      if (b == null) return false;
      held = { b, from: gap[b] }; return true;
    },
    drag(e) {
      const g = clamp(held.from + e.ux * (held.b - 1), 0, GAP * 1.5);
      want[held.b] = g < .25 ? 0 : g; if (g < .25) byHand[held.b] = true; label();     // snaps on contact
    },
    drop() { held = null; },
    init(g) {
      SPAN.forEach((s, i) => {
        boxes.push(Deck.glass(g, (s[1] - s[0]) * S, ROWS * S, ROWS * S));
        tags.push({ el: $(IDS[i]), at: new THREE.Vector3(mid(s), 2.6, 0) });
      });
      atoms = new Deck.Atoms(g, COLS * ROWS * ROWS, .31);
      for (let i = 0; i < COLS * ROWS * ROWS * 3; i++) phase.push([Math.random() * 6.283, 9 + Math.random() * 7]);
      const fill = ([a, b], x) => { for (let i = a; i < b; i++) T[i] = x; };
      Deck.range('z-a', x => { fill(SPAN[0], x); fair[0] = !was[0]; return `${x} K`; });
      Deck.range('z-b', x => { fill(SPAN[2], x); fair[2] = !was[2]; return `${x} K`; });
      Deck.click('z-touch', () => {
        byHand[0] = byHand[2] = false;
        want[0] = want[2] = together() ? GAP : 0; label();
      });
    },
    step(dt, t) {
      for (const b of [0, 2]) gap[b] = lerp(gap[b], want[b], 1 - Math.exp(-dt * (held ? 18 : 5)));
      const onA = !want[0] && gap[0] < .05, onB = !want[2] && gap[2] < .05, touching = onA && onB;
      const joined = i => block(i) === block(i + 1) || (i === 4 ? onA : onB);

      // What leaves one column enters the next, so the total is conserved.
      for (let n = 0; n < 2; n++) {
        for (let i = 0; i < COLS - 1; i++) q[i] = joined(i) ? K * dt / 2 * (T[i] - T[i + 1]) : 0;
        for (let i = 0; i < COLS - 1; i++) { T[i] -= q[i]; T[i + 1] += q[i]; }
      }

      // Each block's temperature as it made contact, and whether it was left alone since.
      for (const b of [0, 2]) {
        const on = b ? onB : onA;
        if (on !== was[b]) { was[b] = on; Deck.sound(on ? 'steel' : 'tick', .35); if (on) Deck.sound('thud', .4); }
        if (!on) { fair[b] = true; began[b] = mean(...SPAN[b]); if (want[b]) byHand[b] = false; }
      }
      flowing = (onA || onB) && Math.max(...T) - Math.min(...T) > 60 ? flowing + dt : 0;
      if (flowing > 1.2 && touching) Deck.reveal('zeroth');

      let i = 0;
      for (let c = 0; c < COLS; c++) {
        const x = (c - 6) * S + (block(c) - 1) * gap[block(c)], amp = .2 * S * Math.sqrt(T[c] / 900), e = (T[c] - 100) / 800;
        for (let r = 0; r < ROWS * ROWS; r++, i++) {
          const j = k => { const f = phase[i * 3 + k]; return amp * Math.sin(f[0] + f[1] * t); };
          atoms.set(i, x + j(0), (r % ROWS - 2) * S + j(1), (Math.floor(r / ROWS) - 2) * S + j(2), e);
        }
      }
      atoms.commit();

      const all = mean(0, COLS), level = touching && Math.max(...T) - Math.min(...T) < 1.5;
      const br = innerWidth < 600 ? '<br>' : ' ';
      SPAN.forEach((s, b) => {
        const x = mid(s) + (b - 1) * gap[b];
        boxes[b].position.set(x, 0, 0); tags[b].at.x = x;
        text(tags[b].el, `${NAMES[b]}${br}${Math.round(level ? all : mean(...s))} K`);
      });
      if (level && !settled) Deck.sound('pop', .6);
      settled = level;
      if (level && byHand[0] && byHand[2] && fair[0] && fair[2] && Math.abs(began[0] - began[2]) > 20) {
        Deck.done('zeroth');
        if (Math.abs(all - 400) <= 5) Deck.award('zeroth', 2);
        if (Math.abs(all - 500) <= 2 && Math.abs(began[0] - began[2]) >= 499.5 && Deck.stars('zeroth') > 1) Deck.award('zeroth', 3);
      }
      text($('z-say'), !onA && !onB ? 'Apart, no heat flows.' : !touching ? `Only ${onA ? 'A' : 'B'} is sharing heat with the thermometer.` : level ? `All three read ${Math.round(all)} K. The thermometer took its share too.` : 'Heat flows from hot to cold.');
    },
    heat: () => clamp((mean(0, COLS) - 100) / 800)
  });
}
