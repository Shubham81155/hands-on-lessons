/* Slide 10: a pressure cooker. 1.5 kg of water, 1 kg of potatoes and 2 kg of steel share one temperature, and the steam
   above the water is saturated (Antoine), so pressure follows temperature. The weight sits on a 3 mm hole: grams over
   area is the pressure that lifts it. Cooking speed doubles every 10 °C, a kitchen rule of thumb. Time runs 30 times fast. */
{
  const { $, lerp, clamp, metal, paint, part, rod, ring } = Deck;
  const N = Math.random, AIR = 101.3, RED = 270, HOLE = Math.PI * .0015 ** 2, FAST = 30, LATENT = 2200, FLAME = 3.5, NEED = 30;   // kPa, kPa, m², -, kJ/kg, kW into the pot, min at 100 °C

  // --- The pot ---
  const psat = T => 10 ** (8.14019 - 1810.94 / (T + 244.485)) * .133322;                  // kPa, Antoine for 99 to 374 °C
  const lifts = grams => AIR + grams / 1000 * 9.81 / HOLE / 1000;                         // kPa at which the weight rises
  const speed = T => T < 60 ? 0 : 2 ** ((T - 100) / 10);
  const S = { T: 20, P: AIR, water: 1.5, cooked: 0, time: 0, lit: false, end: '', flame: 0, weight: 70, lift: 0, held: false, vent: false, flow: 0 };
  function fresh() { Object.assign(S, { T: 20, P: AIR, water: 1.5, cooked: 0, time: 0, lit: false, end: '', lift: 0, held: false, vent: false, flow: 0 }); }
  function advance(dt) {
    if (S.flame > 0 && !S.end) S.lit = true;
    const n = 8, h = dt * FAST / n;
    for (let i = 0; i < n; i++) {
      const over = S.P - lifts(S.weight), gauge = S.P - AIR;
      let f = S.held ? 0 : clamp(over / 12, 0, 2) * .0016;                                // kg/s past the weight
      if (S.vent) f += gauge * 5e-5; if (S.held && S.lift > 0) f += gauge * 5e-5 * S.lift;
      if (S.end === 'pop') f += gauge * 1.2e-4;
      if (S.water <= .1) f = 0;
      S.flow = lerp(S.flow, f, .3);
      S.water -= f * h;
      S.T += (S.flame * FLAME - f * LATENT - .003 * (S.T - 20)) * h / (S.water * 4.19 + 4.6);
      S.P = Math.max(AIR, psat(S.T));
      if (S.end) continue;
      if (S.lit) S.time += h / 60;
      S.cooked = Math.min(1, S.cooked + speed(S.T) * h / 60 / NEED);
      S.kept = S.water; S.top = S.T;
      if (S.P >= RED) S.end = 'pop'; else if (S.cooked >= 1) S.end = 'done'; else if (S.water <= .1) S.end = 'dry';
    }
  }

  // --- The kitchen. The hob's grate is y = 0. ---
  const YAW = .3, R = 2.5, DROP = -.55, VX = 0, VY = 4.0, KX = 0, KY = -2.45, KZ = 3.62;
  let fire, burner, valve, discs = [], cap, needle, plug, knob, water, skin, wave, spuds, bubbles, clock, clockTex, clockText = '', flame, weight, turning = null, was = '', shown = '', soon = 0, rattle = 0, plugY = 0, hiss = 0, real = false;
  const bub = Array.from({ length: 70 }, () => ({ x: 0, y: 9, z: 0, r: .05, v: 1 })), M = new Float32Array(16); M[15] = 1;

  function canvas(w, h, fn) { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; }
  const dialAt = P => lerp(-2.25, 2.25, clamp((P - 100) / 200, -.02, 1.04));              // clockwise from the top
  const face = c => {
    c.fillStyle = '#f6f2e6'; c.fillRect(0, 0, 256, 256); c.translate(128, 128); c.lineCap = 'butt';
    const arc = (a, b, col) => { c.strokeStyle = col; c.lineWidth = 15; c.beginPath(); c.arc(0, 0, 99, dialAt(a) - Math.PI / 2, dialAt(b) - Math.PI / 2); c.stroke(); };
    arc(100, 180, '#c9c4b4'); arc(180, 240, '#4f9d63'); arc(240, RED, '#e0a02c'); arc(RED, 300, '#c92a1e');
    c.fillStyle = c.strokeStyle = '#1c1013'; c.lineWidth = 4; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 27px Arial';
    for (let p = 100; p <= 300; p += 25) { const a = dialAt(p), s = Math.sin(a), k = -Math.cos(a); c.beginPath(); c.moveTo(s * 90, k * 90); c.lineTo(s * 110, k * 110); c.stroke(); if (p % 50 === 0) c.fillText(p, s * 65, k * 65); }
    c.font = '700 24px Arial'; c.fillText('kPa', 0, 84);
  };

  function build(g) {
    const steel = new THREE.MeshStandardMaterial({ color: 0xf1f3f6, metalness: .8, roughness: .24, envMap: Deck.env, envMapIntensity: 1.55 }), satin = metal(0xc6cacf, .32), dark = metal(0x4a484a, .5), brass = metal(0xe0aa4c, .22), copper = metal(0xd97a4a, .25);
    const black = paint(0x17181b, .38), cream = paint(0xe6dcc4, .3), red = paint(0xc32a1c, .4);
    Object.entries({ steel, satin, dark, brass, copper, black, cream, red }).forEach(([k, m]) => { m.name = k; });        // names used by the realistic look
    const lathe = (pts, a = 0, b = Math.PI * 2, seg = 96) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg, a, b);
    const shape = pts => new THREE.Shape(pts.map(p => new THREE.Vector2(...p)));
    const slab = (s, d, b = .05) => new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 24 });

    // Hob: enamel body, steel front, iron grate
    const round = (w, h, r) => { const s = new THREE.Shape(); s.moveTo(-w / 2 + r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5); return s; };
    const body = part(g, slab(round(9.4, 6.8, .35), 1.75, .08), cream, 0, -3.3, 0); body.rotation.x = -Math.PI / 2;
    const top = part(g, slab(round(8.7, 6.1, .3), .06, .03), black, 0, -1.5, 0); top.rotation.x = -Math.PI / 2;
    const tray = part(g, lathe([[0, .02], [1.9, .02], [2.15, .12], [2.3, .1], [2.32, 0]]), satin, 0, -1.4, 0); tray.castShadow = false;
    const panel = canvas(1024, 192, (c, w, h) => {
      c.fillStyle = '#d5d7da'; c.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${N() < .5 ? '255,255,255' : '90,95,100'},.09)`; c.fillRect(0, N() * h, w, 1); }
      c.strokeStyle = c.fillStyle = '#26282c'; c.lineWidth = 5; c.font = '700 27px Arial'; c.textAlign = 'center'; c.textBaseline = 'middle';
      for (let i = 0; i <= 10; i++) { const a = lerp(-2.36, 2.36, i / 10), s = Math.sin(a), k = -Math.cos(a); c.lineWidth = 3 + i * .5; c.beginPath(); c.moveTo(512 + s * 74, 96 + k * 74); c.lineTo(512 + s * 88, 96 + k * 88); c.stroke(); }
      c.fillText('off', 408, 158); c.fillText('high', 622, 158);
    });
    const front = part(g, new THREE.PlaneGeometry(8.4, 1.575), new THREE.MeshStandardMaterial({ map: panel, metalness: .55, roughness: .4, envMap: Deck.env, envMapIntensity: .9 }), 0, KY, 3.49); front.castShadow = false;
    knob = new THREE.Group(); knob.position.set(KX, KY, KZ - .12); g.add(knob);
    const lie = m => { m.rotation.x = Math.PI / 2; return m; };
    lie(part(knob, ring(.44, .58, .12, 48), steel)); lie(part(knob, new THREE.CylinderGeometry(.42, .5, .4, 40), black, 0, 0, .16));
    const grip = part(knob, slab(round(.24, .92, .1), .16, .04), black, 0, 0, .34); grip.castShadow = false;
    part(knob, new THREE.BoxGeometry(.07, .34, .04), red, 0, .28, .55);
    // Kitchen timer on the front
    part(g, slab(round(1.9, .92, .16), .1, .04), black, 2.85, KY, 3.5);
    clockTex = canvas(256, 112, () => {}); clock = clockTex.image.getContext('2d');
    part(g, new THREE.PlaneGeometry(1.7, .74), new THREE.MeshBasicMaterial({ map: clockTex }), 2.85, KY, 3.66).castShadow = false;
    for (const [i, x] of [-3.5, -2.55].entries()) { lie(part(g, ring(.26, .34, .1, 40), steel, x, KY, 3.52)); lie(part(g, new THREE.CylinderGeometry(.24, .28, .3, 32), black, x, KY, 3.62)); part(g, new THREE.BoxGeometry(.05, .2, .03), i ? satin : steel, x, KY + .1, 3.785); }

    burner = Deck.burner(g, 0, -1.05, 0, 1.35, .62);
    for (const a of [0, 1, 2, 3]) { const b = part(g, new THREE.BoxGeometry(1.9, .13, .15), dark), q = a * Math.PI / 2 + Math.PI / 4; b.position.set(Math.cos(q) * 2.25, -.07, -Math.sin(q) * 2.25); b.rotation.y = q; const f = part(g, new THREE.BoxGeometry(.15, 1.4, .15), dark, Math.cos(q) * 3.1, -.75, -Math.sin(q) * 3.1); f.rotation.y = q; }
    const hoop = part(g, new THREE.TorusGeometry(3.1, .075, 10, 80), dark, 0, -.07, 0); hoop.rotation.x = Math.PI / 2;

    // Pot: sandwich base, wall with a window cut in it, rolled rim
    part(g, lathe([[0, 0], [2.3, 0], [2.42, .06], [2.42, .1], [0, .1]]), satin); part(g, lathe([[2.3, .1], [2.45, .1], [2.45, .2], [2.3, .2]]), copper);
    part(g, lathe([[0, .22], [0, .2], [2.4, .2], [R, .3], [R, .5], [R - .12, .5], [R - .12, .34], [2.28, .24], [0, .24]].slice(1)), steel);
    const wall = [[R - .12, .5], [R, .5], [R, 2.55], [R - .12, 2.55], [R - .12, .5]], gap = 1.02;
    part(g, lathe(wall, YAW + gap, Math.PI * 2 - gap * 2), steel);
    part(g, lathe([[R - .12, 2.55], [R, 2.55], [R, 2.86], [R + .2, 2.9], [R + .2, 3.0], [R - .12, 3.0], [R - .12, 2.55]]), steel);
    for (const k of [-1, 1]) { const a = YAW + gap * k, c = part(g, slab(shape([[R - .17, .46], [R + .05, .46], [R + .05, 2.6], [R - .17, 2.6]]), .06, .02), satin); c.rotation.y = a - Math.PI / 2; }
    for (const y of [.5, 2.56]) part(g, lathe([[R - .01, y - .06], [R + .06, y - .06], [R + .06, y + .06], [R - .01, y + .06]], YAW - gap, gap * 2, 40), satin);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(R - .03, R - .03, 2.05, 40, 1, true, YAW - gap, gap * 2), Deck.glassMat()); glass.position.y = 1.53; glass.renderOrder = 4; g.add(glass);

    // Lid with six locking lugs
    part(g, lathe([[R + .12, 2.84], [R + .3, 2.84], [R + .32, 3.16], [R + .16, 3.26], [2.35, 3.36], [1.7, 3.58], [.9, 3.72], [0, 3.76]]), steel);
    part(g, lathe([[1.93, 3.49], [1.98, 3.55], [2.05, 3.49]]), satin);
    for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283 + .55, m = part(g, slab(round(.62, .3, .08), .1, .03), satin); m.position.set(Math.sin(a) * (R + .3), 3.0, Math.cos(a) * (R + .3)); m.rotation.y = a; }

    // Handles: a long pair on the right that lines up when locked, a short one on the left
    const hold = new THREE.Shape(); hold.moveTo(2.75, -.16); hold.quadraticCurveTo(4.2, -.26, 5.3, -.14); hold.absarc(5.3, .04, .18, -Math.PI / 2, Math.PI / 2); hold.quadraticCurveTo(4.2, .12, 2.75, .2); hold.closePath();
    const hg = slab(hold, .46, .09);
    part(g, hg, black, 0, 2.62, -.23); part(g, hg, black, 0, 3.14, -.23).scale.set(1, .85, 1);
    for (const y of [2.62, 3.14]) { part(g, new THREE.BoxGeometry(.5, .2, .36), satin, 2.72, y + .02, 0); }
    part(g, slab(round(.34, .14, .05), .08, .02), red, 3.35, 3.42, .1).rotation.x = -Math.PI / 2;     // lock slider
    for (const x of [3.3, 4.9]) lie(part(g, rod(.07, .05, 16), steel, x, 2.63, .34));
    const ear = new THREE.TorusGeometry(.62, .15, 14, 32, Math.PI), e = part(g, ear, black, -R - .12, 2.62, 0); e.rotation.set(Math.PI / 2, 0, Math.PI / 2);
    for (const z of [-.62, .62]) part(g, new THREE.BoxGeometry(.36, .26, .3), satin, -R - .02, 2.62, z);

    // Weighted valve in the middle
    part(g, rod(.26, .16, 6), brass, VX, 3.8, 0); part(g, rod(.1, .7, 20), brass, VX, 4.05, 0);
    valve = new THREE.Group(); g.add(valve);
    const plate = lathe([[.13, -.05], [.4, -.05], [.43, -.03], [.43, .03], [.4, .05], [.13, .05]], 0, 6.2832, 48);
    part(valve, new THREE.CylinderGeometry(.3, .2, .2, 32), brass, 0, -.02, 0);
    for (let i = 0; i < 10; i++) discs.push(part(valve, plate, i % 2 ? satin : steel, 0, .13 + i * .112, 0));
    cap = part(valve, lathe([[0, -.04], [.2, -.04], [.24, .02], [.17, .1], [.17, .16], [.3, .24], [.32, .34], [.24, .42], [0, .45]], 0, 6.2832, 40), black);

    // Gauge on a bent stem, safety plug on the other side
    part(g, rod(.17, .14, 6), brass, -1.45, 3.7, .55); part(g, rod(.08, .75, 16), brass, -1.45, 4.0, .55);
    const dial = new THREE.Group(); dial.position.set(-1.45, 4.75, .6); dial.rotation.set(-.12, YAW * .9, 0); g.add(dial);
    lie(part(dial, rod(.8, .26, 56), steel, 0, 0, -.06)); lie(part(dial, ring(.71, .84, .2, 64), steel, 0, 0, .08));
    const plate2 = part(dial, new THREE.CircleGeometry(.73, 48), new THREE.MeshBasicMaterial({ map: canvas(256, 256, face) }), 0, 0, .085); plate2.castShadow = false;
    needle = new THREE.Group(); needle.position.z = .12; dial.add(needle);
    part(needle, slab(shape([[-.035, -.16], [.035, -.16], [.012, .56], [-.012, .56]]), .01, .005), red); lie(part(needle, rod(.075, .06, 20), black));
    const pane = lie(new THREE.Mesh(new THREE.SphereGeometry(1.5, 32, 8, 0, 6.2832, 0, .49), Deck.glassMat())); pane.position.z = -1.17; pane.renderOrder = 4; dial.add(pane);
    part(g, ring(.12, .28, .16, 32), brass, 1.4, 3.7, .55);
    plug = part(g, lathe([[0, -.1], [.12, -.1], [.12, .04], [.2, .06], [.19, .16], [.1, .22], [0, .23]], 0, 6.2832, 28), red, 1.4, 3.8, .55);

    // Water, potatoes, bubbles
    water = new THREE.Mesh(new THREE.CylinderGeometry(R - .15, R - .15, 1, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fd4ee, roughness: .1, metalness: 0, envMap: Deck.env, envMapIntensity: .5, transparent: true, opacity: .26, depthWrite: false })); water.renderOrder = 2; g.add(water);
    wave = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } },
      vertexShader: 'uniform float t,k;varying vec2 u;void main(){u=position.xy;vec3 p=position;p.z+=k*.07*(sin(u.x*5.+t*9.)+sin(u.y*6.-t*11.)+sin((u.x+u.y)*8.+t*13.));gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
      fragmentShader: `uniform float t,k;varying vec2 u;
        float w(vec2 p){return sin(p.x*3.1+t)+sin(p.y*3.7-t*1.2)+sin((p.x-p.y)*4.3+t*.8)+k*2.*(sin(p.x*11.+t*8.)*sin(p.y*12.-t*9.));}
        void main(){float a=w(u),b=w(u+vec2(.04,.03)),s=(b-a)*2.2;vec3 c=mix(vec3(.42,.68,.82),vec3(.95,.99,1.),smoothstep(.1,1.1,s+k*.25*sin(u.x*17.+t*7.)*sin(u.y*19.+t*5.)));
        gl_FragColor=vec4(c,.42+.35*smoothstep(.2,1.,s));}`
    });
    skin = new THREE.Mesh(new THREE.CircleGeometry(R - .14, 64), wave); skin.rotation.x = -Math.PI / 2; skin.renderOrder = 3; g.add(skin);
    const geo = new THREE.SphereGeometry(.6, 44, 30), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + .07 * Math.sin(x * 5 + 1) + .06 * Math.sin(y * 6 + z * 4) + .05 * Math.sin(z * 7 - x * 3); p.setXYZ(i, x * k * 1.28, y * k * .92, z * k); }
    geo.computeVertexNormals();
    const speck = canvas(256, 256, (c, w, h) => { c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); for (let i = 0; i < 520; i++) { c.fillStyle = `rgba(${N() < .75 ? '110,70,25' : '255,240,200'},${.05 + N() * .2})`; c.beginPath(); c.ellipse(N() * w, N() * h, .7 + N() * 3.4, .7 + N() * 2, N() * 3, 0, 7); c.fill(); } });
    spuds = new THREE.MeshStandardMaterial({ map: speck, roughness: .62, envMap: Deck.env, envMapIntensity: .35 });
    [[-1.35, .72, .7, .4], [.1, .7, 1.3, 1.7], [1.45, .74, .5, 2.6], [-.5, .7, -.7, .9], [1.0, .72, -1.0, 3.6], [-.72, 1.42, .55, 2.2], [.72, 1.46, .35, .2], [0, 1.4, -1.1, 1.1]].forEach(([x, y, z, a], i) => { const m = part(g, geo, spuds, x, y, z); m.rotation.set(a * .4, a, i * .5); m.scale.setScalar(.86 + (i * 7 % 5) * .05); });
    bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ color: 0xf4fbff, roughness: .05, envMap: Deck.env, envMapIntensity: 1.4, transparent: true, opacity: .62, depthWrite: false }), bub.length); bubbles.frustumCulled = false; bubbles.renderOrder = 1; g.add(bubbles);
    Object.entries({ valve, knob, needle, cap, plug, burner, dial, front }).forEach(([k, o]) => { o.name = k; }); discs.forEach(d => { d.name = 'disc'; }); spuds.name = 'spud'; plate2.name = 'face';
    fire = new Deck.Fire(g, 420);
  }

  function restart() {
    fresh(); was = ''; flame.set(0); plugY = 0; plug.position.set(1.4, 3.8, .55); plug.rotation.z = 0; soon = 0;
  }
  function finish() {
    if (S.top > 119) Deck.reveal('cooker');
    if (S.end === 'pop') { Deck.sound('pop'); Deck.sound('boom', .35); hiss = 1; }
    if (S.end === 'done') {
      Deck.sound('right'); Deck.score('cooker', S.time);
      Deck.award('cooker', S.time < 9.5 && lost() < 100 ? 3 : S.time < 11 ? 2 : 1);
    }
    S.vent = S.end !== 'dry'; flame.set(0);
  }
  const mins = t => t.toFixed(1), lost = () => (1.5 - (S.end ? S.kept : S.water)) * 1000;
  function words() {
    if (S.end === 'pop') return 'Past the red line. The safety plug let the steam go and dinner is off. Take a new pot.';
    if (S.end === 'dry') return 'All the water left as steam. Take a new pot and use a lower flame.';
    if (S.end === 'done') return `Cooked in ${mins(S.time)} minutes, ${Math.round(lost())} g of steam lost. At 100 °C it takes about 35. Rule of thumb: every extra 10 °C doubles the speed.`;
    if (!S.lit) return 'Cold water, lid locked. Light the gas. The clock runs 30 times fast.';
    const c = `${mins(S.time)} min so far. `;
    if (S.P > 240) return c + 'Close to the red line. Lower the flame or lift the valve.';
    if (S.held && S.lift <= 0 && S.T > 100) return c + 'You are holding the valve shut, so pressure climbs.';
    if (S.vent || S.held && S.lift > 0) return c + 'Steam rushes out and carries heat away.';
    if (S.T < 100) return c + 'Heating up. Not boiling yet.';
    if (S.flow > 2e-4) return c + `Hissing, ${Math.round(lost())} g of steam lost. Cooking ${speed(S.T).toFixed(1)} times as fast as at 100 °C.`;
    return c + `Sealed, so it gets hotter. Cooking ${speed(S.T).toFixed(1)} times as fast as at 100 °C.`;
  }
  const put = (id, s) => { const e = $(id); if (e.textContent !== s) e.textContent = s; };
  function readout() {
    put('q-t', Math.round(S.T) + ' °C'); put('q-p', Math.round(S.P) + ' kPa'); put('q-c', Math.floor(S.cooked * 100 + 1e-6) + '%');
    put('q-say', words()); put('q-vent', S.vent && !S.end ? 'Close the valve' : 'Let steam out'); $('q-vent').disabled = !!S.end;
    const s = `${String(Math.floor(S.time)).padStart(2, '0')}:${String(Math.floor(S.time % 1 * 60)).padStart(2, '0')}`;
    if (s !== clockText) {
      clockText = s; const c = clock; c.fillStyle = '#10150f'; c.fillRect(0, 0, 256, 112); c.fillStyle = '#ffb43c'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = '700 66px Consolas, monospace'; c.fillText(s, 128, 46); c.font = '700 22px Arial'; c.fillText('30 times fast', 128, 94); clockTex.needsUpdate = true;
    }
  }

  const knobTurn = e => { const p = e.at(KZ); return Math.atan2(p.y - DROP - KY, p.x - KX); };
  Deck.scene({
    id: 'cooker', w: 11.2, h: 11.3, tilt: [.17, -YAW], sim: { S, fresh, advance, psat, lifts, speed },
    goal: 'Cook the potatoes without passing the red line.',
    more: ['Cook them in under 11 minutes, no pop', 'Under 9.5 minutes, losing under 100 g of steam'],
    ask: { q: 'A weight on the valve doubles the pressure in the pot. How much faster do potatoes cook?', a: ['No faster', 'About twice as fast', 'About four times as fast'], right: 2, why: 'At double pressure water boils near 121 °C, and cooking speed roughly doubles with every extra 10 °C.' },
    best: { show: v => mins(v) + ' min', low: true },
    grab(e) {
      if (Deck.toRay(e, VX, VY + DROP + .55, 0) < .85 && !S.end) { S.held = true; S.lift = 0; Deck.sound('tick'); return true; }
      if (Deck.toRay(e, KX, KY + DROP, KZ) < .95) { turning = knobTurn(e); return true; }
      return false;
    },
    drag(e) {
      if (S.held) { S.lift = clamp((e.uy - .12) / .8); return; }
      if (turning == null) return;
      const a = knobTurn(e); let d = turning - a; turning = a; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832;
      const v = clamp(S.raw + d / 4.72 * 100, 0, 100); flame.set(v); S.raw = v;
    },
    drop() { S.held = false; S.lift = 0; turning = null; },
    tap(e) { if (Deck.toRay(e, KX, KY + DROP, KZ) < .95 && !S.end) flame.set(S.flame ? 0 : 70); },
    init(g) {
      const s = new THREE.Group(); s.position.y = DROP; g.add(s); build(s); Deck.shade(s, 15, 11.5, .3, -3.4, .2, .75);
      flame = Deck.range('q-f', v => { const on = S.flame; if (S.end) { v = 0; $('q-f').value = 0; } S.flame = v / 100; S.raw = v; if (!on && S.flame) Deck.sound('whoosh', .3); return v ? Math.round(v) + '%' : 'off'; });
      weight = Deck.range('q-w', v => { S.weight = v; return v ? `${v} g, lifts at ${Math.round(lifts(v))} kPa` : 'none'; });
      Deck.click('q-vent', () => { S.vent = !S.vent; Deck.sound('tick'); }); Deck.click('q-reset', restart);
    },
    step(dt, t) {
      if (dt) advance(dt);
      if (dt && S.lit && !S.end) Deck.wake();
      if (S.end !== was) { was = S.end; if (S.end) finish(); }
      // Bubbles where steam forms: on the base under the flame, all through when it can escape.
      const boil = clamp(S.flow / .0016, 0, 2), level = lerp(.45, 2.08, clamp(S.water / 1.5)), simmer = S.T > 85 ? S.flame * .12 : 0;
      const arr = bubbles.instanceMatrix.array;
      for (let i = 0; i < bub.length; i++) {
        const b = bub[i]; b.y += b.v * dt; b.r += dt * .05 * boil; b.x += Math.sin(t * 9 + i) * dt * .3;
        if (b.y > level) { b.r = 0; if (N() < dt * (boil * 5 + simmer * 6)) { const a = N() * 6.283, q = Math.sqrt(N()) * 2.15; b.x = Math.cos(a) * q; b.z = Math.sin(a) * q; b.y = .28; b.r = .03 + N() * .05 * (1 + boil); b.v = 1.4 + N() * 1.6; } }
        const o = i * 16; arr[o] = arr[o + 5] = arr[o + 10] = b.r; arr[o + 15] = 1; arr[o + 12] = b.x; arr[o + 13] = Math.min(b.y, level); arr[o + 14] = b.z;
      }
      bubbles.instanceMatrix.needsUpdate = true;
      water.scale.y = level - .26; water.position.y = (level + .26) / 2; skin.position.y = level;
      wave.uniforms.t.value = t; wave.uniforms.k.value = lerp(wave.uniforms.k.value, clamp(boil * .8), .1);
      const c = S.cooked, burnt = S.end === 'dry' ? .3 : 1; Deck.shown(spuds.color, lerp(.80, 1, c) * burnt, lerp(.62, .70, c) * burnt, lerp(.36, .20, c) * burnt, real);
      // Valve, plug, gauge, knob
      const lift = S.held ? S.lift * .75 : clamp(boil * .13, 0, .16), n = Math.round(S.weight / 15);
      rattle += dt * (18 + boil * 26);
      valve.position.set(VX + (S.held ? 0 : Math.sin(rattle * 1.7) * .025 * clamp(boil * 2)), 4.25 + lift - (S.held && !S.lift ? .05 : 0) + Math.abs(Math.sin(rattle)) * .05 * clamp(boil * 2) * !S.held, 0);
      valve.rotation.set(Math.sin(rattle * 1.3) * .05 * clamp(boil * 2) * !S.held, t * boil * .6, Math.sin(rattle) * .07 * clamp(boil * 2) * !S.held);
      for (let i = 0; i < 10; i++) discs[i].visible = i < n; cap.position.y = .12 + n * .112;
      if (S.end === 'pop') { plugY = Math.min(1, plugY + dt * 7); plug.position.y = 3.8 + Math.sin(plugY * 2.4) * .6; plug.position.x = 1.4 + plugY * .42; plug.rotation.z = -plugY * 1.9; }
      needle.rotation.z = lerp(needle.rotation.z, -dialAt(S.P), clamp(dt * 10)) + (N() - .5) * .012 * boil; knob.rotation.z = -lerp(-2.36, 2.36, S.flame);
      // Fire and steam
      burner.burn(fire, dt, S.flame);
      const out = clamp((S.vent || S.lift ? S.flow / .004 : S.flow / .0016) * (S.end === 'pop' ? .4 : 1)), y = 4.42 + lift;
      if (S.end !== 'dry' || S.P > AIR + 2) for (let i = Deck.some(dt * 70 * out); i--;) { const a = N() * 6.283, v = 1.4 + N() * 1.4; fire.emit(4, VX + Math.cos(a) * .3, y - .1, Math.sin(a) * .3, .1 + .1 * N(), .5 + N() * .5, Math.cos(a) * v, 1.2 + N() * 2.2 * (1 + out), Math.sin(a) * v); }
      hiss = Math.max(0, hiss - dt * .45);
      if (S.end === 'pop' && hiss > 0) for (let i = Deck.some(dt * 120 * hiss); i--;) fire.emit(4, 1.4, 3.95, .55, .16 + N() * .12, .7 + N() * .5, (N() - .5) * 1.2, 4 + N() * 4 * hiss, (N() - .5) * 1.2);
      if (S.T > 80) for (let i = Deck.some(dt * 7 * clamp((S.T - 75) / 40)); i--;) { const a = N() * 6.283, q = N() * 1.5; fire.emit(4, Math.cos(a) * q, level + .12, Math.sin(a) * q, .22, .8, 0, .25, 0); }
      fire.step(dt, t);
      Deck.hum('fire', S.flame * .35); Deck.hum('steam', clamp(out * .55 + hiss * .7)); Deck.hum('bubble', clamp(boil * .5 + simmer * 2));
      if (boil > .08 && !S.held && !S.end && N() < dt * 14 * clamp(boil)) Deck.sound('steel', .05 + .05 * boil);
      soon -= dt; if (soon <= 0 || S.end !== shown) { soon = .1; shown = S.end; readout(); }
    },
    heat: () => .12 + .75 * clamp((S.T - 20) / 115)
  });

  // --- The realistic look: real/stage.js. Models from real/source/cooker.py and kitchen.py. ---
  Deck.real?.('cooker', {
    sky: 'studio.hdr', turn: 2.2, level: .75, exposure: 1, tint: .25, focus: [2.6, 6.2], swing: .1,
    sun: { at: [-9, 13, 10], color: 0xfff0dc, k: 2.6 },
    models: { cooker: 'cooker.glb', kitchen: 'kitchen.glb' },
    maps: { oak: ['oak.jpg', 'oak-n.jpg', 'oak-arm.jpg'], tile: ['tiles.jpg', 'tiles-n.jpg', 'tiles-arm.jpg'], shade: [null, null, 'cooker-ao.jpg'] },
    set(place, { got, maps, mat }) {
      for (const t of Object.values(maps.tile)) t.repeat.setScalar(.42);
      const M = {
        oak: mat({ ...maps.oak, roughness: .8 }), tile: mat({ ...maps.tile, color: 0x9fc4d2, roughness: .5 }), iron: mat({ color: 0x2a2b2e, metalness: .8, roughness: .5 }),
        glass: mat({ color: 0xffffff, transparent: true, opacity: .16, roughness: .05, depthWrite: false }), cloth: mat({ color: 0xb8553a, roughness: 1 }),
        lentil: mat({ color: 0xa8481e, roughness: .9 }), pasta: mat({ color: 0xe0b45a, roughness: .8 }), rice: mat({ color: 0xe9e0cc, roughness: .9 }), bean: mat({ color: 0x5d2a22, roughness: .6 })
      };
      got.kitchen.traverse(o => { if (o.isMesh) { o.material = M[o.material.name] || o.material; o.receiveShadow = true; o.castShadow = o.material !== M.glass && o.material !== M.tile; } });
      place.add(got.kitchen);
    },
    dress(g, { got, maps, mat }) {
      real = true; const s = g.children[0], P = THREE.MeshPhysicalMaterial, ao = maps.shade.aoMap; ao.channel = 1;
      const M = {
        steel: mat({ color: 0xe9ebee, metalness: 1, roughness: .17 }), satin: mat({ color: 0xd2d5d9, metalness: 1, roughness: .34 }), dark: mat({ color: 0x3b3a3c, metalness: .7, roughness: .62 }),
        brass: mat({ color: 0xe3b25a, metalness: 1, roughness: .2 }), copper: mat({ color: 0xe08a5c, metalness: 1, roughness: .2 }),
        black: mat({ color: 0x18181a, roughness: .52, clearcoat: .12, clearcoatRoughness: .4 }, P), cream: mat({ color: 0xf0e6d0, roughness: .24, clearcoat: 1, clearcoatRoughness: .06 }, P), red: mat({ color: 0xc8261a, roughness: .3, clearcoat: .6 }, P)
      };
      const inside = (o, names) => { for (; o; o = o.parent) if (names.includes(o.name)) return true; return false; };
      s.traverse(o => {
        if (!o.isMesh) return; const m = M[o.material.name];
        if (inside(o, ['valve', 'knob', 'needle', 'plug'])) { if (m) o.material = m; } else if (m || inside(o, ['burner'])) o.visible = false;
      });
      for (const k in M) { const m = M[k + '+'] = M[k].clone(); m.userData.real = true; m.aoMap = ao; m.aoMapIntensity = 1; }
      M['x+'] = M['dark+'];
      got.cooker.traverse(o => { if (o.isMesh) { o.material = M[o.material.name + '+'] || M['dark+']; o.castShadow = o.receiveShadow = true; } }); s.add(got.cooker);
      const pane = mat({ color: 0xffffff, transparent: true, opacity: .1, roughness: .02, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false }, P);
      spuds.bumpMap = spuds.map; spuds.bumpScale = 1.6; spuds.roughness = .78;
      s.traverse(o => { if (o.isMesh && o.material.isShaderMaterial && o.geometry.type !== 'CircleGeometry' && o !== fire.mesh) o.material = pane; });
    }
  });
}
