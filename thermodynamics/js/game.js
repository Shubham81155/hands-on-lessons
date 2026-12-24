/* Stars, guesses, best scores and sound, shared by both lessons. Loaded after core.js, before the scenes.
   A scene declares, beside its goal:
     more  [two, three]  what earns the second and third star; goal says what earns the first
     ask   { q, a: [..], right: index, why }  the guess offered before the controls unlock
     best  { show: v => text, low: true }     a score worth beating; low means smaller is better
   and calls:
     Deck.award(id, n)     n stars reached (Deck.done(id) is one). Never takes stars away
     Deck.score(id, v)     a finished attempt; keeps the best
     Deck.reveal(id)       the outcome the guess was about has just been seen
     Deck.sound(name, k)   one shot, k 0..1: tick steel thud crash smash whoosh pop boom glass splash right wrong star
     Deck.hum(name, k)     call every frame while it lasts, k 0..1: fire rocket gas steam slide motor wind bubble */
{
  const { $, clamp } = Deck, KEY = document.documentElement.dataset.deck || 'deck', info = {};
  let up = null; try { up = parent !== window && parent.document ? parent : null; } catch (e) {}
  const read = () => { try { const s = localStorage.getItem('physics.' + KEY); if (s) return JSON.parse(s); } catch (e) {} return up?.physicsSave?.[KEY]; };
  const save = Object.assign({ stars: {}, best: {}, guess: {}, told: {} }, read());
  function keep() {
    try { localStorage.setItem('physics.' + KEY, JSON.stringify(save)); } catch (e) {}
    if (up) { (up.physicsSave ??= {})[KEY] = save; up.dispatchEvent(new Event('physics-save')); }
  }

  // The line under each scene: three stars and what earns the next one.
  function draw(id) {
    const x = info[id]; if (!x) return;
    const n = save.stars[id] || 0, best = save.best[id], text = [x.s.goal, ...(x.s.more || [])];
    x.pill.classList.toggle('won', n >= text.length);
    [...x.pill.querySelectorAll('i')].forEach((e, i) => e.classList.toggle('on', i < n));
    x.pill.querySelector('span').textContent = n < text.length ? text[n] : 'All three stars!';
    x.pill.querySelector('b').textContent = best != null && x.s.best ? 'Best ' + x.s.best.show(best) : '';
    x.pill.setAttribute('aria-label', `${n} of ${text.length} stars. ${x.pill.innerText}`);
  }
  // core.js calls this once for each scene.
  Deck.setup = (s, el, slot) => {
    const pill = document.createElement('p'); pill.className = 'goal'; pill.setAttribute('aria-live', 'polite');
    pill.innerHTML = '<em>' + '<i></i>'.repeat(1 + (s.more || []).length) + '</em><span></span><b></b>';
    slot.append(pill); info[s.id] = { s, el, slot, pill }; draw(s.id);
    if (s.ask && save.guess[s.id] == null) offer(s, el.querySelector('.ctl'));
    return pill;
  };
  function offer(s, ctl) {
    const box = document.createElement('div'), rest = [...ctl.children]; box.className = 'ask';
    const h = document.createElement('p'); h.textContent = s.ask.q; box.append(h);
    const row = document.createElement('div'); row.className = 'row'; box.append(row);
    const fit = new ResizeObserver(() => { ctl.style.minHeight = box.offsetHeight + 'px'; });     // a short panel makes room for the card
    const close = i => { save.guess[s.id] = i; keep(); box.remove(); fit.disconnect(); ctl.style.minHeight = ''; ctl.classList.remove('locked'); rest.forEach(e => { e.inert = false; }); Deck.wake(); };
    s.ask.a.forEach((t, i) => { const b = document.createElement('button'); b.textContent = t; b.onclick = () => { Deck.sound('pop'); close(i); note(s.id, `You said “${t}”. Now try it.`, 4); }; row.append(b); });
    const skip = document.createElement('button'); skip.className = 'skip'; skip.textContent = 'Skip the guess'; skip.onclick = () => close(-1); box.append(skip);
    rest.forEach(e => { e.inert = true; }); ctl.classList.add('locked'); ctl.append(box); fit.observe(box); info[s.id].close = close;
  }
  // A short message over the top of the scene.
  function note(id, text, secs, kind = '') {
    const x = info[id]; clearTimeout(x.timer); x.note?.remove();
    const p = document.createElement('p'); p.className = 'note ' + kind; p.setAttribute('role', 'status'); p.textContent = text;
    x.slot.append(p); x.note = p; x.timer = setTimeout(() => p.remove(), secs * 1000);
  }
  Deck.reveal = id => {
    const x = info[id], g = save.guess[id]; if (!x?.s.ask || save.told[id]) return;
    if (g == null) { x.close?.(-1); return; }
    save.told[id] = 1; keep(); if (g < 0) return;
    const ok = g === x.s.ask.right; Deck.sound(ok ? 'right' : 'wrong');
    note(id, (ok ? 'You guessed right. ' : `Not quite: “${x.s.ask.a[x.s.ask.right]}”. `) + x.s.ask.why, 11, ok ? 'yes' : '');
  };
  Deck.award = (id, n = 1) => {
    const x = info[id], had = save.stars[id] || 0; if (!x) return;
    if (save.guess[id] == null && x.s.ask) x.close?.(-1);
    n = Math.min(n, 1 + (x.s.more || []).length); if (n <= had) return;
    save.stars[id] = n; keep(); draw(id); Deck.sound('star', n / 3);
    if (Deck.reduced) return;
    const all = [...x.pill.querySelectorAll('i')];
    all.slice(had, n).forEach((e, k) => e.animate([{ transform: 'scale(0) rotate(-140deg)' }, { transform: 'scale(2.1)', offset: .6 }, { transform: 'none' }], { duration: 620, delay: k * 160, easing: 'ease-out', fill: 'backwards' }));
    const r = all[n - 1].getBoundingClientRect();
    for (let i = 0; i < 10 * n; i++) {
      const e = document.createElement('i'), a = Math.random() * 6.28, d = 50 + Math.random() * 60 * n; e.className = 'spark';
      e.style.left = r.left + r.width / 2 + 'px'; e.style.top = r.top + r.height / 2 + 'px'; document.body.append(e);
      e.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(${Math.cos(a) * d}px,${Math.sin(a) * d - 60}px) rotate(${a * 200}deg) scale(.2)`, opacity: 0 }], { duration: 700 + Math.random() * 600, easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => e.remove();
    }
  };
  Deck.done = id => Deck.award(id, 1);
  Deck.stars = id => save.stars[id] || 0;
  Deck.score = (id, v) => {
    const s = info[id]?.s, b = save.best[id]; if (!s?.best || !isFinite(v)) return;
    if (b == null || (s.best.low ? v < b : v > b)) { save.best[id] = v; keep(); draw(id); }
  };

  // Sound is made here from noise and tones; there are no audio files.
  let ac = null, out, white, brown, mute = false;
  try { mute = localStorage.getItem('physics.mute') === '1'; } catch (e) {}
  if (up?.physicsMute != null) mute = up.physicsMute;
  window.physicsSound = m => { mute = m; if (out) out.gain.setTargetAtTime(m ? 0 : .5, ac.currentTime, .03); };
  function wakeAudio() {
    if (!ac) {
      try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      out = ac.createGain(); out.gain.value = mute ? 0 : .5;
      const lim = ac.createDynamicsCompressor(); out.connect(lim); lim.connect(ac.destination);
      const make = fn => { const b = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = b.getChannelData(0); fn(d); return b; };
      white = make(d => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; });
      brown = make(d => { let v = 0; for (let i = 0; i < d.length; i++) { v = (v + (Math.random() * 2 - 1) * .04) / 1.004; d[i] = v * 3; } });
    }
    if (ac.state === 'suspended') ac.resume().catch(() => {});
  }
  for (const k of ['pointerdown', 'pointerup', 'keydown']) addEventListener(k, wakeAudio, true);
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });

  const env = (g, t, k, len) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(k, .0002), t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + len); };
  function tone(f0, f1, len, k, type = 'sine', wait = 0) {
    const t = ac.currentTime + wait, o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len);
    env(g, t, k, len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len + .02);
  }
  function hiss(kind, f0, f1, len, k, q = .7, wait = 0) {
    const t = ac.currentTime + wait, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = white; f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len);
    env(g, t, k, len); s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 2, len + .05);
  }
  const SHOTS = {
    tick: k => tone(1500, 1200, .04, .12 * k),
    pop: k => tone(320, 760, .09, .3 * k),
    steel: k => { for (const f of [2350, 3720, 5480]) tone(f, f * .995, .16 + 200 / f, .12 * k, 'triangle'); hiss('highpass', 4000, 6000, .02, .3 * k); },
    thud: k => { tone(110, 42, .28, .8 * k); hiss('lowpass', 700, 120, .16, .5 * k); },
    smash: k => { hiss('lowpass', 3200, 300, .55, .9 * k); tone(90, 40, .3, .6 * k); for (let i = 0; i < 9; i++) hiss('bandpass', 900 + Math.random() * 2600, 700, .04, .35 * k, 3, .05 + Math.random() * .5); },
    crash: k => { hiss('bandpass', 1900, 420, .7, 1.1 * k, .5); tone(80, 32, .5, .9 * k); for (let i = 0; i < 8; i++) { const f = 500 + Math.random() * 2800; tone(f, f * .8, .2 + Math.random() * .4, .09 * k, 'square', Math.random() * .12); } },
    glass: k => { for (let i = 0; i < 9; i++) { const f = 2200 + Math.random() * 5200; tone(f, f * .98, .1 + Math.random() * .35, .1 * k, 'sine', Math.random() * .22); } hiss('highpass', 5000, 3000, .15, .4 * k); },
    whoosh: k => hiss('bandpass', 380, 1900, .38, .7 * k, 1.2),
    boom: k => { tone(130, 28, .9, 1 * k); hiss('lowpass', 1500, 90, .8, 1 * k); },
    splash: k => hiss('bandpass', 2600, 600, .4, .5 * k, .8),
    right: () => { tone(660, 660, .13, .22, 'triangle'); tone(990, 990, .26, .22, 'triangle', .11); },
    wrong: () => { tone(330, 320, .16, .2, 'triangle'); tone(247, 240, .3, .2, 'triangle', .14); },
    star: k => { const n = Math.round(clamp(k, .3, 1) * 3) + 1; for (let i = 0; i < n; i++) tone([784, 988, 1175, 1568][i], [784, 988, 1175, 1568][i], .34, .2, 'triangle', i * .09); },
  };
  const last = {};
  Deck.sound = (name, k = 1) => {
    if (!ac || mute || ac.state !== 'running' || k <= .01) return;
    const now = performance.now(); if (now - (last[name] || -1e3) < 45) return; last[name] = now;
    SHOTS[name]?.(clamp(k));
  };
  const LOOPS = { fire: ['lowpass', 520, .8, 1.5], rocket: ['lowpass', 420, .7, 3], gas: ['bandpass', 1700, .6, .16, 1], steam: ['bandpass', 3400, .7, .3, 1], slide: ['bandpass', 640, .8, .3, 1], wind: ['bandpass', 420, 1.6, .5, 1], bubble: ['lowpass', 260, 4, 1.2], motor: null };
  const loops = {};
  Deck.hum = (name, k = 1) => {
    if (!ac || ac.state !== 'running') return;
    let l = loops[name];
    if (!l) {
      if (k <= .01) return;
      l = loops[name] = { g: ac.createGain() }; l.g.gain.value = 0; l.g.connect(out); const d = LOOPS[name];
      if (d) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(); s.buffer = d[4] ? white : brown; s.loop = true; f.type = d[0]; f.frequency.value = d[1]; f.Q.value = d[2]; s.connect(f); f.connect(l.g); s.start(0, Math.random() * 2); l.f = f; l.base = d[1]; l.k = d[3]; }
      else { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 420; f.connect(l.g); l.o = [1, 2.01].map(m => { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 40 * m; o.connect(f); o.start(); return [o, m]; }); l.k = .16; }
    }
    k = clamp(k); const t = ac.currentTime; l.seen = performance.now();
    l.g.gain.setTargetAtTime(k * l.k, t, .06);
    if (l.f) l.f.frequency.setTargetAtTime(l.base * (.6 + .8 * k), t, .1);
    if (l.o) for (const [o, m] of l.o) o.frequency.setTargetAtTime((28 + 62 * k) * m, t, .1);
    if (name === 'fire' && Math.random() < k * .16) hiss('bandpass', 1200 + Math.random() * 3000, 900, .025, .3 * k, 4);
    if (name === 'bubble' && Math.random() < k * .2) tone(180 + Math.random() * 260, 500 + Math.random() * 300, .06, .12 * k);
  };
  // A loop nobody feeds (the slide was left, or it stopped) fades out.
  setInterval(() => { const now = performance.now(); for (const n in loops) if (now - loops[n].seen > 160) loops[n].g.gain.setTargetAtTime(0, ac.currentTime, .12); }, 120);
}
