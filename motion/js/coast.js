/* Slide 2: a curling stone that keeps going until friction stops it.
   The view follows the stone; ice, lines and markers scroll beneath. Distances along the lane are drawn at U units
   per metre. The stone is drawn larger than that scale so that it can be seen. */
{
  const { $, lerp, clamp, metal, paint, part } = Deck;
  const G = 9.81, MASS = 19, VMAX = 12, U = 2.2;
  const Y = -1.5, R = 2.1, H = 1.65, DEEP = 4.6, HALF = 12;      // ice level, stone radius and height, half lane depth, half lane length
  let mu = .1, v = 0, pos = 0, from = 0, off = 0;                 // speed, position and last push in metres; off: stone's place in view, units
  let hand = null, tapped = false, spin = 0, seen = -9, clock = 0, show = 1;
  let mine = false, set = false;                                  // the student's own push; friction untouched since it
  let stone, twin, arrow, ice, front, wood, rail, house, group;
  const marks = [], log = [], tag = document.createElement('span');

  const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
  const texture = (c, rx = 1, ry = 1) => {
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
  };
  // Planks running along u. Also used by the table on slide 3.
  Deck.planks = (rows, base = [104, 62, 33]) => canvas(1024, 512, (c, w, h) => {
    const rh = h / rows;
    for (let r = 0; r < rows; r++) {
      const k = .86 + Math.random() * .24, y0 = r * rh;
      c.save(); c.beginPath(); c.rect(0, y0, w, rh); c.clip();
      c.fillStyle = `rgb(${base.map(x => x * k | 0)})`; c.fillRect(0, y0, w, rh);
      const p1 = Math.random() * 6, p2 = Math.random() * 6;
      for (let i = 0; i < rh / 1.6; i++) {                        // grain, periodic so the tile repeats
        const y = y0 + Math.random() * rh, a = 2 + Math.random() * 5;
        c.strokeStyle = Math.random() < .65 ? `rgba(52,24,8,${.06 + Math.random() * .2})` : `rgba(236,184,124,${.05 + Math.random() * .13})`;
        c.lineWidth = .5 + Math.random() * 1.5; c.beginPath();
        for (let x = 0; x <= w; x += 32) { const s = x / w * 2 * Math.PI; c.lineTo(x, y + a * Math.sin(s + p1) + a * .5 * Math.sin(2 * s + p2)); }
        c.stroke();
      }
      c.fillStyle = 'rgba(20,8,2,.75)'; if (rows > 1) { c.fillRect(0, y0, w, 1.5); c.fillRect(((r * 397) % 900) + 40, y0, 2, rh); }
      c.restore();
    }
  });

  // Melt a material into the ground at both ends of the lane. x: { value } is the mesh's own offset.
  function fade(m, x = { value: 0 }) {
    m.transparent = true; m.userData.x = x;
    m.onBeforeCompile = s => {
      s.uniforms.ox = m.userData.x;
      s.vertexShader = 'uniform float ox; varying float fx;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfx = position.x + ox;');
      s.fragmentShader = 'varying float fx;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(11.6, 7.8, abs(fx));');
    };
    return m;
  }
  const flat = (w, d) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2);

  // ---- The stone ----
  function makeStone(g) {
    const s = new THREE.Group(); g.add(s);
    const speck = base => canvas(512, 512, (c, w) => {
      c.fillStyle = base; c.fillRect(0, 0, w, w);
      const ink = ['#15181c', '#2a3037', '#8f979d', '#c3c9cc', '#59636c', '#4a3833', '#74838e', '#1e2328'];
      for (let i = 0; i < 9000; i++) {
        c.fillStyle = ink[Math.random() * ink.length | 0]; c.globalAlpha = .35 + Math.random() * .5;
        const x = Math.random() * w, y = Math.random() * w, r = .6 + Math.random() ** 3 * 3.4;
        for (const a of [0, -w]) for (const b of [0, -w]) { if ((a && x < w - 8) || (b && y < w - 8)) continue; c.beginPath(); c.ellipse(x + a, y + b, r, r * (.5 + Math.random() * .5), Math.random() * 3, 0, 7); c.fill(); }
      }
    });
    const granite = (tex, rough, k) => new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: .05, envMap: Deck.env, envMapIntensity: k });
    const dark = speck('#4d565e'), pale = speck('#8b9396');
    // Squashed superellipse, arc-length spaced so the speckles keep their shape.
    const prof = []; let run = 0;
    for (let i = 0; i <= 80; i++) {
      const a = lerp(-1.36, 1.36, i / 80), p = new THREE.Vector2(R * Math.cos(a) ** .62, H / 2 + H / 2 * Math.sign(a) * Math.abs(Math.sin(a)) ** .8);
      if (i) run += p.distanceTo(prof[i - 1].p); prof.push({ p, run });
    }
    prof[0].p.y = 0;
    const band = (i0, i1, mat) => {
      const pts = prof.slice(i0, i1 + 1), geo = new THREE.LatheGeometry(pts.map(q => q.p), 96), uv = geo.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, pts[i % pts.length].run / 2.2);
      return part(s, geo, mat);
    };
    const polished = granite(texture(dark), .17, .75);
    band(0, 34, polished); band(46, 80, polished); band(34, 46, granite(texture(pale), .8, .3));   // the striking band is left rough
    const top = prof[80].p, lid = new THREE.CircleGeometry(top.x, 64).rotateX(-Math.PI / 2), uv = lid.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * .8, uv.getY(i) * .8);
    part(s, lid, polished, 0, top.y);
    const line = part(s, new THREE.TorusGeometry(R * .985, .012, 6, 96), metal(0x33383d, .6)); line.rotation.x = Math.PI / 2; line.position.y = prof[34].p.y;

    // Moulded handle: cap, gooseneck and grip in one colour
    const red = paint(0xd4141f, .2); red.envMapIntensity = 1.2;
    const T = top.y, cap = [[0, .2], [.5, .2], [.78, .17], [.93, .1], [.98, .03], [.98, 0]].reverse().map(p => new THREE.Vector2(...p));
    part(s, new THREE.LatheGeometry(new THREE.SplineCurve(cap).getPoints(30), 64), red, 0, T);
    const V = (x, y) => new THREE.Vector3(x, T + y, 0);
    const path = new THREE.CatmullRomCurve3([V(-.62, .1), V(-.72, .34), V(-.74, .6), V(-.58, .82), V(-.25, .91), V(.3, .93), V(.85, .9), V(1.2, .84)]);
    const n = 90, tube = new THREE.TubeGeometry(path, n, .2, 24), q = tube.attributes.position, c = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i <= n; i++) {                                // flared foot, slim neck, full grip, rounded end
      const t = i / n; path.getPointAt(t, c);
      const k = lerp(1.9, .82, clamp(t / .24)) + .22 * Math.sin(clamp((t - .35) / .6) * Math.PI), end = Math.sqrt(1 - clamp((t - .955) / .045) ** 2);
      for (let j = 0; j <= 24; j++) { const m = i * 25 + j; w.fromBufferAttribute(q, m).sub(c).multiplyScalar(k * Math.max(end, .02)).add(c); q.setXYZ(m, w.x, w.y, w.z); }
    }
    tube.computeVertexNormals(); part(s, tube, red);
    const chrome = metal(0xe6e9ee, .15);
    part(s, new THREE.CylinderGeometry(.2, .23, .07, 32), chrome, .22, T + .22); part(s, new THREE.CylinderGeometry(.11, .11, .06, 6), chrome, .22, T + .27);
    return s;
  }

  // ---- The lane ----
  function makeLane(g) {
    const frost = canvas(1024, 512, (c, w, h) => {
      c.fillStyle = '#a9c0cf'; c.fillRect(0, 0, w, h);
      for (let i = 0; i < 26; i++) {                              // cloudy patches
        const x = Math.random() * w, y = Math.random() * h, r = 60 + Math.random() * 120;
        for (const a of [-w, 0, w]) { const f = c.createRadialGradient(x + a, y, 0, x + a, y, r); f.addColorStop(0, i % 2 ? 'rgba(225,238,246,.3)' : 'rgba(96,142,172,.32)'); f.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = f; c.fillRect(0, 0, w, h); }
      }
      for (let i = 0; i < 5200; i++) {                            // frozen droplets: pebble
        const x = Math.random() * w, y = Math.random() * h, r = .9 + Math.random() * 2;
        c.fillStyle = 'rgba(52,96,128,.5)'; c.beginPath(); c.arc(x + .8, y + 1, r, 0, 7); c.fill();
        c.fillStyle = 'rgba(226,240,248,.75)'; c.beginPath(); c.arc(x, y, r * .8, 0, 7); c.fill();
      }
      c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1;
      for (let i = 0; i < 30; i++) { const x = Math.random() * w * .8, y = Math.random() * h; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 80, y + Math.random() * 20 - 10, x + 160, y + Math.random() * 24 - 12); c.stroke(); }
    });
    const L = 2 * HALF, tile = 4 * U, board = 3 * U;
    const tex = texture(frost, L / tile, 1);
    ice = part(g, flat(L, 2 * DEEP), fade(new THREE.MeshStandardMaterial({ map: tex, bumpMap: tex, bumpScale: .012, roughness: .2, metalness: 0, envMap: Deck.env, envMapIntensity: .5 })), 0, Y);
    const planks = Deck.planks(6);
    const wt = texture(planks, L / board, 1);
    wood = part(g, flat(L, 2 * DEEP), fade(new THREE.MeshStandardMaterial({ map: wt, roughness: .3, metalness: 0, envMap: Deck.env, envMapIntensity: .7, depthWrite: false })), 0, Y + .01);
    front = part(g, new THREE.PlaneGeometry(L, .42), fade(new THREE.MeshStandardMaterial({ color: 0x5b8db0, roughness: .2, envMap: Deck.env, envMapIntensity: .3, emissive: 0x123a55 })), 0, Y - .21, DEEP);
    // Foam bumper along the far side, a pale block every metre
    const rt = texture(canvas(256, 64, (c, w, h) => { c.fillStyle = '#16305e'; c.fillRect(0, 0, w, h); c.fillStyle = '#b9c4d0'; c.fillRect(0, 0, 10, h); c.fillStyle = 'rgba(255,255,255,.14)'; c.fillRect(0, 0, w, 6); }), L / U, 1);
    rail = part(g, new THREE.BoxGeometry(L, .42, .4), fade(new THREE.MeshStandardMaterial({ map: rt, roughness: .55, envMap: Deck.env, envMapIntensity: .5 })), 0, Y + .21, -DEEP + .1);
    for (const m of [ice, wood, front]) m.castShadow = false;
    front.receiveShadow = false;
    // Target rings every 50 m
    const decal = (w, d, map) => {
      const m = part(g, flat(w, d), fade(new THREE.MeshStandardMaterial({ map, roughness: .35, envMap: Deck.env, envMapIntensity: .4, depthWrite: false })), 0, Y + .02);
      m.castShadow = false; m.material.userData.x = { value: 0 }; return m;
    };
    house = decal(8.4, 8.4, texture(canvas(1024, 1024, (c, w) => {
      for (const [r, col] of [[1, '#143f8c'], [.667, '#b9c9d4'], [.334, '#a01822'], [.09, '#b9c9d4']]) { c.fillStyle = col; c.beginPath(); c.arc(w / 2, w / 2, r * w * .49, 0, 7); c.fill(); }
    })));
    for (let i = 0; i < 6; i++) {
      const cv = canvas(384, 1024, () => {}), map = new THREE.CanvasTexture(cv); map.anisotropy = 8;
      const m = decal(2 * DEEP * .375, 2 * DEEP, map); m.position.y = Y + .03; marks.push({ m, cv, map, k: null });
    }
    ice.renderOrder = 0; wood.renderOrder = 1; house.renderOrder = 2; marks.forEach(q => { q.m.renderOrder = 3; });
  }
  function label(q, k) {
    if (q.k === k) return; q.k = k;
    const c = q.cv.getContext('2d'), w = q.cv.width, h = q.cv.height; c.clearRect(0, 0, w, h);
    c.fillStyle = k % 10 ? '#1b3f86' : '#c01f2b'; c.fillRect(w / 2 - 7, 20, 14, h - 20);
    c.font = '800 104px Archivo, Arial, sans-serif'; c.textAlign = 'left'; c.lineWidth = 14; c.lineJoin = 'round'; c.strokeStyle = 'rgba(240,246,250,.92)'; c.fillStyle = '#0f1d38';
    const s = String(Math.abs(k * 5)), x = w / 2 + 18; c.font = `800 ${s.length > 2 ? 88 : 104}px Archivo, Arial, sans-serif`;
    c.strokeText(s, x, h * .84); c.fillText(s, x, h * .84); q.map.needsUpdate = true;
  }

  function push(speed) { v = clamp(speed, -VMAX, VMAX); from = pos; show = 0; spin = v * .16; }

  // Friction has just stopped the stone. The rings lie every 50 m and are 3.8 m across, the stone 1.9 m.
  function rest() {
    if (!mine) return; mine = false;
    const miss = Math.abs(Math.abs(pos - from) - 50), had = Deck.stars('coast');
    if (miss < 25) Deck.score('coast', miss);
    if (had >= 1 && miss <= 5) Deck.award('coast', set && miss <= 2.8 ? 3 : 2);
  }
  const surface = m => m === 0 ? 'none' : m <= .03 ? 'curling ice' : m <= .075 ? 'skis on snow' : m <= .175 ? 'waxed wood' : 'wood on wood';
  let slick = 0, snow = 0, boards = 1;
  function look(dt) {                                             // the surface follows the slider
    const k = 1 - Math.exp(-dt * 7);
    slick = lerp(slick, mu === 0 ? 1 : 0, k); snow = lerp(snow, mu > .03 && mu <= .075 ? 1 : 0, k); boards = lerp(boards, mu > .075 ? 1 : 0, k);
    const m = ice.material; m.roughness = lerp(lerp(.2, .95, snow), .05, slick); m.envMapIntensity = lerp(lerp(.14, .06, snow), .38, slick);
    m.opacity = lerp(lerp(.93, 1, snow), .66, slick); m.bumpScale = lerp(lerp(.012, .04, snow), 0, slick); m.color.setRGB(lerp(.86, .3, slick) + snow * .12, lerp(.92, .44, slick) + snow * .06, 1 - slick * .42);
    wood.material.opacity = boards; wood.visible = boards > .01; wood.material.roughness = lerp(.22, .8, clamp((mu - .1) / .12));
    front.material.color.setRGB(lerp(.32, .3, boards), lerp(.5, .18, boards), lerp(.64, .1, boards)); front.material.emissive.setRGB(.07 * (1 - boards), .2 * (1 - boards), .3 * (1 - boards));
    twin.visible = boards < .98 && snow < .98 && group.rotation.x > .16;
  }

  function graph() {
    const { c, w, h } = Deck.plot('c-plot'), L = 34, B = h - 24, SPAN = 12, now = clock;
    const top = Math.max(4, Math.ceil(log.reduce((a, q) => Math.max(a, q[1]), 0) * 1.12 / 2) * 2), step = top > 8 ? 4 : 2;
    const X = t => L + (t - now + SPAN) / SPAN * (w - L - 10), Yy = s => B - s / top * (B - 16);
    c.lineWidth = 1;
    for (let s = 0; s <= top; s += step) {
      c.globalAlpha = s ? .18 : .6; c.beginPath(); c.moveTo(L, Yy(s)); c.lineTo(w, Yy(s)); c.stroke();
      c.globalAlpha = .85; c.textAlign = 'right'; if (Yy(s) > 26) c.fillText(s, L - 8, Yy(s) + 4);
    }
    c.textAlign = 'left'; c.fillText('m/s', 0, 12);
    c.textAlign = 'center'; for (let s = 2; s < SPAN; s += 2) if (s % 4 === 0) c.fillText(`${s} s ago`, X(now - s), h - 5);
    c.textAlign = 'right'; c.fillText('now', w - 1, h - 5);
    c.globalAlpha = 1; c.lineWidth = 2.5; c.beginPath(); for (const q of log) c.lineTo(X(q[0]), Yy(q[1])); c.lineTo(X(now), Yy(Math.abs(v))); c.stroke();
    c.fillStyle = Deck.LIME; c.beginPath(); c.arc(X(now), Yy(Math.abs(v)), 6, 0, 7); c.fill();
  }

  Deck.scene({
    id: 'coast', w: 11, h: 5.5, tilt: [.4, -.13],
    goal: 'Flick it, cut friction to 0, pass 100 m.',
    more: ['Let friction stop it between 45 and 55 m', 'Set friction first, stop on the 50 m rings'],
    ask: { q: 'With no friction at all, what will the stone do after you let go?', a: ['Slow down and stop', 'Keep the same speed', 'Speed up'], right: 1, why: 'With no force on it, nothing changes its speed. A push is needed to stop it, not to keep it going.' },
    best: { show: v => v.toFixed(1) + ' m off', low: true },
    grab(e) {
      if (Deck.toRay(e, off, Y + .9, 0) > 2.5) return false;
      const x = e.at(1).x; hand = { x, off, pos, at: [[performance.now(), x]] }; v = spin = 0; tapped = mine = false; return true;
    },
    drag(e) {
      const x = e.at(1).x, o = clamp(hand.off + x - hand.x, -5, 5), t = performance.now();
      pos = hand.pos + (o - hand.off) / U; off = o;
      hand.at.push([t, x]); while (hand.at.length > 2 && t - hand.at[0][0] > 90) hand.at.shift();
    },
    drop() {
      const [a, b] = [hand.at[0], hand.at[hand.at.length - 1]], late = performance.now() - b[0]; hand = null;
      if (!tapped) { const s = late > 90 || b[0] === a[0] ? 0 : (b[1] - a[1]) / (b[0] - a[0]) * 1000 / U; push(Math.abs(s) < .15 ? 0 : s); mine = set = v !== 0; if (v) Deck.sound('whoosh', .15 + .5 * Math.abs(v) / VMAX); }
      Deck.wake(8);
    },
    tap() { tapped = mine = set = true; push(4); Deck.sound('whoosh', .3); },
    tags: [{ el: tag, at: new THREE.Vector3() }],
    init(g) {
      group = g; makeLane(g);
      stone = makeStone(g); stone.position.y = Y + .03; stone.rotation.y = -.5;
      twin = stone.clone(true); twin.traverse(m => { m.castShadow = m.receiveShadow = false; if (m.material) { m.material = m.material.clone(); m.material.envMapIntensity *= .4; m.material.color.multiplyScalar(.6); } }); twin.scale.y = -.72; twin.position.y = Y - .02; g.add(twin);
      // Friction arrow: unit length along +x from its tail, stretched in step()
      arrow = new THREE.Group(); g.add(arrow);
      const lime = new THREE.MeshStandardMaterial({ color: Deck.LIME, roughness: .45, emissive: Deck.LIME, emissiveIntensity: .35 });
      arrow.bar = part(arrow, new THREE.CylinderGeometry(.13, .13, 1, 24).rotateZ(Math.PI / 2).translate(.5, 0, 0), lime);
      arrow.tip = part(arrow, new THREE.ConeGeometry(.34, .75, 32).rotateZ(-Math.PI / 2).translate(.375, 0, 0), lime);
      tag.className = 'tag'; tag.style.cssText = 'padding:2px 8px;border-radius:5px;background:rgba(8,10,14,.6)'; $('coast').querySelector('.slot').append(tag);
      Deck.range('c-mu', x => { if (x !== mu) set = false; mu = x; return `${x.toFixed(x * 100 % 1 > .01 && x * 100 % 1 < .99 ? 3 : 2)} · ${surface(x)}`; });
    },
    step(dt, t) {
      if (t - seen > .5 && !v && !hand) push(4);                  // a gentle push on arrival
      seen = t; clock += dt;
      if (!hand && v) {
        const s = Math.sign(v), dv = mu * G * dt, go = Math.abs(v) > dv ? dt : Math.abs(v) / (mu * G);   // exact stop inside a frame
        pos += v * go - s * .5 * mu * G * go * go; v = go < dt ? 0 : v - s * dv;
        stone.rotation.y += spin * dt * (Math.abs(v) / Math.max(.01, Math.abs(spin / .16)));
        Deck.hum('slide', Math.min(1, Math.abs(v) / 8) * Math.min(1, .12 + mu * 4));
        if (!v) rest();
      }
      if (!hand) off = lerp(off, clamp(v * .22, -2.4, 2.4), 1 - Math.exp(-dt * 1.8));
      stone.position.x = twin.position.x = off; twin.rotation.y = stone.rotation.y;
      look(dt);

      // Everything on the ground sits at shift + metres * U.
      const shift = off - pos * U, wrap = m => { const q = m.material.map; q.offset.x = -((shift + HALF) / (2 * HALF / q.repeat.x)) % 1; };
      wrap(ice); wrap(wood); wrap(rail);
      show = hand ? lerp(show, .25, 1 - Math.exp(-dt * 10)) : lerp(show, 1, 1 - Math.exp(-dt * 5));
      const zero = shift + from * U, near = Math.round(-zero / (5 * U));
      for (let i = -3; i < 3; i++) {
        const k = near + i, q = marks[((k % 6) + 6) % 6]; label(q, k);
        q.m.position.x = q.m.material.userData.x.value = zero + k * 5 * U; q.m.material.opacity = show; q.m.visible = Math.abs(q.m.position.x) < 13;
      }
      house.position.x = house.material.userData.x.value = zero + Math.round(-zero / (50 * U)) * 50 * U; house.material.opacity = show * .9; house.visible = Math.abs(house.position.x) < 16;

      const force = v ? mu * MASS * G : 0; arrow.visible = force > 0; tag.style.opacity = force > 0 ? 1 : 0;
      if (force > 0) {
        const s = -Math.sign(v), len = .25 + force * .045;
        arrow.position.set(off + s * (R + .08), Y + .5, .6); arrow.rotation.y = s > 0 ? 0 : Math.PI;
        arrow.bar.scale.x = len; arrow.tip.position.x = len;
        this.tags[0].at.set(arrow.position.x + s * (len / 2 + .7), Y + 1.02, .6);
        const text = `Friction ${force < 9.95 ? force.toFixed(1) : Math.round(force)} N`; if (tag.textContent !== text) tag.textContent = text;
      }
      const d = Math.abs(pos - from), sp = Math.abs(v);
      $('c-v').textContent = sp.toFixed(1) + ' m/s'; $('c-d').textContent = (hand ? 0 : Math.round(d)) + ' m';
      if (mine && mu === 0 && v && d > 30) Deck.reveal('coast');
      if (mine && mu === 0 && d > 100) Deck.done('coast');
      if (dt) { log.push([clock, sp]); while (log.length && log[0][0] < clock - 12) log.shift(); }
      graph();
    },
    heat: () => Math.abs(v) / VMAX * 1.1
  });
}
