/* Slide 7: a working fridge. Food and inside air are two lumps of heat capacity; the kitchen is a third.
   Qc = COP x W, with COP a fixed share of the Carnot value between the coil temperatures, and Qh = Qc + W always. */
{
  const { $, lerp, clamp, metal, paint, rod, ring } = Deck, { tex, wbox, rbox, lathe, ball, Batch, mat } = Deck.kit;
  const N = Math.random, V3 = (...a) => new THREE.Vector3(...a);

  /* model */
  const SPEED = 360, ROOM = 20, SHARE = .42, COIL = 14;                                // 1 s here is 6 min; share of Carnot; W/K of each coil
  const LEAK = 1.3, GAPE = 22, FOOD = 12, KITCHEN = 25;                                 // W/K: closed walls, open door, air to food, kitchen to the rest of the home
  const CAIR = 1e4, CFOOD = 5e4, CITEM = 7e3, CROOM = 4e5, WARM = 22, LIMIT = 240;      // J/K; shopping temperature; watt hours for star 3
  const fresh = () => ({ air: 20, food: 20, room: ROOM, C: CFOOD, qc: 0, qh: 0, te: 20, tc: 20, cop: 0, Wh: 0, h: 0 });
  function advance(s, W, open, sec) {                                                   // open 0..1
    if (W > 0) for (let i = 0; i < 6; i++) {                                            // coils must run colder and hotter than the air around them to move heat
      s.te = s.air - s.qc / COIL; s.tc = s.room + (s.qc + W) / COIL;
      s.cop = Math.min(8, SHARE * (s.te + 273) / Math.max(1, s.tc - s.te)); s.qc = .5 * s.qc + .5 * s.cop * W;
    } else { s.qc = 0; s.cop = 0; s.te = s.air; s.tc = s.room; }
    s.qh = s.qc + W;
    const inn = (LEAK + GAPE * Math.min(1, open * 1.6)) * (s.room - s.air), x = FOOD * (s.food - s.air);
    s.air += (inn + x - s.qc) * sec / CAIR; s.food -= x * sec / s.C;
    s.room += (s.qh - inn - KITCHEN * (s.room - ROOM)) * sec / CROOM; s.Wh += W * sec / 3600; s.h += sec / 3600;
  }
  const load = s => { s.food = (s.C * s.food + CITEM * WARM) / (s.C + CITEM); s.C += CITEM; };
  /* end */

  let s = fresh(), W = 0, phase = 'chill', loaded = 0, spoiled = '', door = 1.65, want = 1.65, hand = null, trace = [], said = '', note = '', noteT = 0, base = null, dead = 0, final = 0;
  let hinge, items = [], lightMat, liner = [], flowU, tempU, mist, needle, shell, frost, picked = null, tag, texts = {}, power, motor;
  const T4 = v => (v.toFixed(1) + ' °C').replace('-', '−');
  const put = (id, x) => { if (texts[id] !== x) $(id).textContent = texts[id] = x; };
  const tell = (x, secs = 5) => { note = x; noteT = secs; };

  // Outline of the coolant pipe: compressor, condenser, valve, evaporator, home again. Marks are the ends of each stage.
  const FX0 = -5, FX1 = -1.6, marks = [];
  function route() {
    const p = [], go = (...q) => p.push(V3(...q)), mark = () => marks.push(p.length - 1);
    go(1.05, 1.55, .15); go(1.05, 2.25, .1); go(2.05, 2.25, .1); go(2.05, 6.9, .1); mark();
    for (let i = 0; i < 9; i++) { const y = 6.9 - i * .47; go(i % 2 ? -.35 : 1.75, y, .1); go(i % 2 ? 1.75 : -.35, y, .1); } mark();
    go(-.85, 3.14, .1); go(-.85, 5.3, .1); mark(); go(-.85, 6.95, .1); go(-1.2, 6.95, -1.12); mark();
    for (let i = 0; i < 5; i++) { const y = 6.95 - i * .36; go(i % 2 ? -4.5 : -2, y, -1.12); go(i % 2 ? -2 : -4.5, y, -1.12); } mark();
    go(-4.5, 5.15, -1.12); go(-1.25, 5.15, -1.12); go(-1.2, 2, .1); go(-.35, 2, .1); go(-.35, 1.5, .1);
    return p;
  }
  function bent(p, r) {                                                                 // straight runs with rounded corners
    const path = new THREE.CurvePath(); let a = p[0].clone();
    for (let i = 1; i < p.length; i++) {
      const b = p[i], last = i === p.length - 1, l = last ? 0 : Math.min(r, a.distanceTo(b) / 2, b.distanceTo(p[i + 1]) / 2), e = b.clone().lerp(a, l / a.distanceTo(b));
      path.add(new THREE.LineCurve3(a, e)); if (!last) { const f = b.clone().lerp(p[i + 1], l / b.distanceTo(p[i + 1])); path.add(new THREE.QuadraticBezierCurve3(e, b.clone(), f)); a = f; }
    }
    return path;
  }

  function build(g) {
    const B = new Batch(), steel = new THREE.MeshStandardMaterial({ color: 0xe4e8ec, metalness: .62, roughness: .34, envMap: Deck.env, envMapIntensity: 1.3 }), dark = metal(0x3b3e44, .45), black = paint(0x15171a, .45), brass = metal(0xe0aa4c, .25), copper = metal(0xd98352, .28);
    const white = mat(0xe8eef2, { emissive: 0xbfd8e6, emissiveIntensity: .1, roughness: .35 }); liner.push(white);
    const wood = mat(0xffffff, { roughness: .5, map: tex(256, 256, (c, w, h) => { c.fillStyle = '#a56f3f'; c.fillRect(0, 0, w, h); for (let i = 0; i < 70; i++) { c.strokeStyle = `rgba(70,34,10,${N() * .3})`; c.lineWidth = 1 + N() * 2; const y = N() * h; c.beginPath(); c.moveTo(0, y); c.bezierCurveTo(90, y + 8, 160, y - 8, 256, y); c.stroke(); } }, .5) });
    const clear = Deck.glassMat();

    // Kitchen: tiled floor and wall
    const floor = mat(0xffffff, { roughness: .35, map: tex(256, 256, (c) => { for (const [x, y, k] of [[0, 0, 1], [1, 1, 1], [1, 0, 0], [0, 1, 0]]) { c.fillStyle = k ? '#c9c3b8' : '#5b6670'; c.fillRect(x * 128, y * 128, 128, 128); c.strokeStyle = 'rgba(30,30,34,.5)'; c.lineWidth = 3; c.strokeRect(x * 128, y * 128, 128, 128); } }, .5) });
    const tiles = mat(0xffffff, { roughness: .25, map: tex(256, 256, (c) => { c.fillStyle = '#6f8f8b'; c.fillRect(0, 0, 256, 256); for (let r = 0; r < 4; r++) for (let i = -1; i < 2; i++) { const v = N() * 14; c.fillStyle = `rgb(${128 + v},${172 + v},${164 + v})`; for (const d of [0, 256]) c.fillRect(i * 128 + (r % 2 ? 64 : 0) + 2 + d, r * 64 + 2, 124, 60); } }, .5) });
    B.add(floor, wbox(12.6, .25, 5.4), .5, -.125, .5).add(tiles, wbox(12.6, 8.3, .2), .5, 4.15, -2.3).add(wood, wbox(12.6, .16, .3), .5, 8.35, -2.25).add(white, wbox(12.6, .3, .08), .5, .15, -2.17);

    // Fridge cabinet: a steel skin round a white liner, with foam between
    const foam = mat(0xe9c766, { roughness: 1 }), CX = (FX0 + FX1) / 2, FW = FX1 - FX0;
    for (const [x, k] of [[FX0, 1], [FX1, -1]]) B.add(steel, wbox(.04, 7.4, 3), x + k * .02, 3.95, 0).add(foam, wbox(.14, 7.34, 2.94), x + k * .11, 3.95, 0).add(white, wbox(.03, 7.1, 2.9), x + k * .19, 3.95, .02);
    B.add(steel, wbox(FW, .05, 3), CX, 7.66, 0).add(foam, wbox(FW - .08, .16, 2.94), CX, 7.56, 0).add(white, wbox(FW - .3, .04, 2.9), CX, 7.46, .02).add(steel, wbox(FW, .05, 3), CX, .27, 0).add(foam, wbox(FW - .08, .16, 2.94), CX, .38, 0).add(white, wbox(FW - .3, .04, 2.9), CX, .48, .02).add(white, wbox(FW - .3, 7.1, .06), CX, 3.95, -1.36).add(steel, wbox(FW, 7.4, .05), CX, 3.95, -1.48);
    for (const x of [FX0 + .3, FX1 - .3]) for (const z of [-1.1, 1.1]) B.add(black, rod(.12, .26, 14), x, .13, z);
    const gasket = paint(0x9aa3aa, .7); for (const x of [FX0 + .1, FX1 - .1]) B.add(gasket, rbox(.14, 7.2, .05, .02), x, 3.95, 1.5); for (const y of [.4, 7.55]) B.add(gasket, rbox(FW - .1, .14, .05, .02), CX, y, 1.5);
    lightMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff6dd, emissiveIntensity: 1 }); B.add(lightMat, rbox(1.5, .09, .5, .04), CX, 7.4, .7);
    // Shelves and crisper
    const pane = mat(0xbfe6ee, { transparent: true, opacity: .3, roughness: .06, envMapIntensity: 1.4, depthWrite: false }), SH = [2.05, 3.55, 5];
    for (const y of SH) B.add(pane, wbox(FW - .42, .05, 2.3), CX, y - .03, .1).add(steel, rbox(FW - .42, .09, .07, .02), CX, y - .03, 1.27);
    B.add(pane, wbox(FW - .5, 1.15, .05), CX, 1.12, 1.22).add(steel, rbox(FW - .5, .09, .09, .03), CX, 1.72, 1.24).add(steel, rbox(.7, .07, .09, .03), CX, 1.5, 1.3);

    // Food that is already in
    const F = (c, o) => mat(c, { roughness: .6, ...o });
    const green = F(0x3f8f3a), leaf = F(0x7cc04a), orange = F(0xf08a2a), red = F(0xd8301f, { roughness: .25 }), yellow = F(0xf3c22c, { roughness: .3 }), cream = F(0xfff3dc), choc = F(0x4a2614, { roughness: .4 }), milk = F(0xfdfdf8, { roughness: .2 }), blue = F(0x2b6cb8, { roughness: .35 }), purple = F(0x5a2a68, { roughness: .3 });
    for (let i = 0; i < 9; i++) B.add(green, ball(.17), -4.45 + (i % 3) * .2, 1.1 + (i > 5 ? .14 : 0) + N() * .06, .65 + Math.floor(i / 3) * .17 - (i > 5 ? .2 : 0)); B.add(leaf, new THREE.CylinderGeometry(.11, .14, .5, 10), -4.24, .78, .75);
    for (let i = 0; i < 5; i++) { B.add(orange, new THREE.ConeGeometry(.12, .95, 14), -3.5 + (i % 3) * .1, .68 + i * .11, .75 - (i % 2) * .22, 0, i * .15, 1.4); B.add(leaf, new THREE.ConeGeometry(.08, .35, 7), -4.05 + (i % 3) * .1, .6 + i * .11, .75 - (i % 2) * .22, 0, i * .15, 1.5); }
    for (let i = 0; i < 6; i++) { const x = -2.75 + (i % 3) * .32, y = .68 + (i > 2 ? .27 : 0), z = .75 - (i > 2 ? .15 : 0); B.add(red, ball(.18, 1, .85, 1), x, y, z).add(green, new THREE.ConeGeometry(.07, .05, 5), x, y + .15, z); }
    for (let i = 0; i < 7; i++) B.add(leaf, ball(.24, 1, .55, 1), -2.1 + Math.sin(i * 2.2) * .12, 1.2 + (i % 3) * .05, .55 + Math.cos(i * 2.2) * .12, i, i * .7, 0);
    // Cake with a slice gone
    const CK = V3(-4.05, SH[0], .35), arc = [1.1, 5.3]; B.add(white, lathe([[0, 0], [.3, 0], [.72, .06], [.72, .09], [0, .05]], 40), CK.x, CK.y, CK.z);
    for (const [y, h, m] of [[.18, .2, choc], [.31, .06, cream], [.44, .2, choc], [.57, .06, cream]]) { B.add(m, new THREE.CylinderGeometry(.6, .6, h, 48, 1, false, ...arc), CK.x, CK.y + y, CK.z); for (const a of [arc[0], arc[0] + arc[1]]) B.add(m, wbox(.6, h, .012), CK.x + Math.sin(a) * .3, CK.y + y, CK.z + Math.cos(a) * .3, 0, a - Math.PI / 2, 0); }
    for (let i = 0; i < 8; i++) { const a = arc[0] + .3 + i * .67, x = CK.x + Math.sin(a) * .44, z = CK.z + Math.cos(a) * .44; B.add(cream, lathe([[.1, 0], [.09, .06], [.05, .1], [0, .15]], 12), x, CK.y + .6, z).add(red, ball(.055), x, CK.y + .76, z); }
    // Milk, juice, cheese, jars
    const bottle = [[0, 0], [.24, 0], [.26, .05], [.26, .72], [.22, .86], [.12, 1.02], [.11, 1.16], [0, 1.16]];
    B.add(milk, lathe(bottle), -4.45, SH[1], .5).add(blue, rod(.13, .1, 20), -4.45, SH[1] + 1.2, .5).add(blue, new THREE.CylinderGeometry(.264, .264, .3, 32, 1, true), -4.45, SH[1] + .4, .5);
    B.add(milk, lathe(bottle), -4.3, SH[1], -.2).add(blue, rod(.13, .1, 20), -4.3, SH[1] + 1.2, -.2);
    const wedge = new THREE.Shape([[0, 0], [.85, .12], [.85, -.35]].map(p => new THREE.Vector2(...p))); B.add(yellow, new THREE.ExtrudeGeometry(wedge, { depth: .36, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 2 }), -3.85, SH[1] + .4, .55, Math.PI / 2, 0, 0).add(wood, rbox(1.1, .05, .7, .02), -3.45, SH[1] + .03, .65);
    for (let i = 0; i < 3; i++) { const x = -4.5 + i * .5, m = [purple, orange, red][i]; B.add(m, lathe([[0, 0], [.19, 0], [.2, .04], [.2, .42], [.16, .5], [0, .5]], 24), x, SH[2], .5).add(brass, rod(.18, .1, 24), x, SH[2] + .54, .5).add(cream, new THREE.CylinderGeometry(.204, .204, .2, 24, 1, true, -.9, 1.8), x, SH[2] + .22, .5); }

    // Door on its hinge: steel frame round tinted double glass, racks inside
    hinge = new THREE.Group(); hinge.position.set(FX0, 3.95, 1.56); g.add(hinge);
    const D = new Batch(), H = 7.4; for (const x of [.24, FW - .24]) D.add(steel, rbox(.48, H, .3, .05), x, 0, .15); for (const y of [-H / 2 + .3, H / 2 - .3]) D.add(steel, rbox(FW, .6, .3, .05), FW / 2, y, .15);
    D.add(mat(0x7fa4b0, { transparent: true, opacity: .2, roughness: .05, envMapIntensity: 1.5, depthWrite: false }), new THREE.PlaneGeometry(FW - .9, H - 1.1), FW / 2, 0, .24);
    D.add(dark, rod(.07, 3.2, 20), FW - .26, .1, .52); for (const y of [-1.35, 1.55]) D.add(dark, rod(.05, .26, 14), FW - .26, y, .4, Math.PI / 2, 0, 0);
    D.add(white, wbox(FW - .3, .05, .02), FW / 2, H / 2 - .35, -.01).add(brass, rbox(.5, .12, .02, .01), FW / 2, H / 2 - .3, .31);
    for (const y of [-2.75, -.9, 1]) { D.add(white, rbox(FW - .6, .07, .5, .02), FW / 2, y, -.27).add(steel, rbox(FW - .6, .07, .04, .015), FW / 2, y + .4, -.5); for (const x of [.32, FW - .32]) D.add(white, rbox(.05, .46, .5, .02), x, y + .2, -.27); }
    for (let i = 0; i < 6; i++) D.add(i % 2 ? cream : F(0xd9a27a), ball(.14, .85, 1.15, .85), .6 + i * .4, 1.2, -.27);
    for (const [x, m, h] of [[.65, red, .85], [1.15, yellow, .75], [1.65, green, .9], [2.3, purple, .8]]) D.add(m, lathe([[0, 0], [.15, 0], [.16, .04], [.16, h * .6], [.07, h * .82], [.07, h], [0, h]], 20), x, -.86, -.27).add(cream, new THREE.CylinderGeometry(.164, .164, h * .26, 20, 1, true), x, -.86 + h * .3, -.27).add(brass, rod(.08, .07, 14), x, -.84 + h, -.27);
    for (const [x, m] of [[.75, orange], [1.45, leaf], [2.3, blue]]) D.add(m, rbox(.42, 1, .36, .03), x, -2.2, -.27).add(cream, new THREE.PlaneGeometry(.34, .4), x, -2.2, -.46, 0, Math.PI, 0).add(cream, rod(.08, .08, 14), x, -1.67, -.27);
    D.build(hinge); for (const y of [.3, 7.62]) B.add(dark, rod(.09, .12, 16), FX0 + .06, y, 1.62);

    // The back of the fridge, swung round to face you
    const rack = metal(0x22252a, .5);
    B.add(steel, rbox(3.7, 7.35, .08, .03), .62, 3.95, -.3).add(dark, rod(.06, 7.3, 14), -1.3, 3.95, -.3); for (const y of [.35, 7.55]) B.add(dark, rbox(3.74, .1, .16, .03), .62, y, -.26);
    for (let i = 0; i < 18; i++) for (const z of [.0, .2]) B.add(rack, rod(.018, 4.3, 6), -.2 + i * .106, 5.02, z);
    for (const x of [-.1, 1.5]) B.add(rack, rbox(.08, 4.4, .2, .02), x, 5, -.15);
    // Compressor: a sealed black pot on rubber feet
    motor = new THREE.Group(); motor.position.set(.45, 1.05, .35); g.add(motor); const M = new Batch(), pot = paint(0x1b1d21, .3);
    M.add(pot, lathe([[0, -.5], [.5, -.5], [.68, -.36], [.7, -.04], [.74, -.04], [.74, .04], [.7, .04], [.66, .3], [.45, .48], [0, .54]], 48)).add(steel, ring(.7, .76, .06, 48)).add(copper, rod(.09, .3, 16), .6, .4, -.2).add(copper, rod(.09, .3, 16), -.65, .35, -.2).add(cream, new THREE.CylinderGeometry(.685, .69, .3, 24, 1, true, -.45, .9), 0, -.2, 0).add(brass, rbox(.34, .3, .2, .03), .72, -.1, .15);
    for (const a of [.6, 2.5, 3.8, 5.6]) M.add(black, rod(.1, .16, 14), Math.cos(a) * .55, -.56, Math.sin(a) * .4); M.build(motor); B.add(dark, rbox(2, .08, 1.2, .02), .45, .42, .3);
    // Expansion valve
    B.add(brass, new THREE.CylinderGeometry(.2, .2, .34, 6), -.85, 5.3, .1).add(brass, ring(.06, .15, .7, 20), -.85, 5.3, .1).add(steel, lathe([[0, 0], [.24, 0], [.26, .05], [.2, .12], [0, .14]], 28), -.66, 5.3, .1, 0, 0, -Math.PI / 2);
    // Evaporator plate, frosted
    frost = mat(0xcfe6f2, { roughness: .8, emissive: 0x5aa0c8, emissiveIntensity: .12 }); B.add(frost, rbox(2.75, 1.95, .05, .02), -3.25, 6.22, -1.26);

    // Pipe, coloured by the temperature of the coolant, with bubbles of it streaming along
    const pts = route(), path = bent(pts, .2), len = path.getLength(), at = marks.map(m => { let a = 0, best = 1e9; for (let i = 0; i <= 900; i++) { const d = path.getPointAt(i / 900).distanceToSquared(pts[m]); if (d < best) { best = d; a = i / 900; } } return a; });
    tempU = { value: new Float32Array([.5, .5, .5, .5]) }; flowU = { value: 0 };
    const pipe = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .35, roughness: .3, envMap: Deck.env, envMapIntensity: .7 }); pipe.defines.USE_UV = '';
    pipe.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { heat: tempU, run: flowU, mk: { value: at.slice(0, 5) } });
      sh.fragmentShader = 'uniform float heat[4], run, mk[5];\nvec3 warm(float k){vec3 c=mix(vec3(.08,.3,1.),vec3(.45,.85,1.),smoothstep(0.,.33,k));c=mix(c,vec3(.95,.93,.85),smoothstep(.3,.5,k));c=mix(c,vec3(1.,.55,.12),smoothstep(.5,.72,k));return mix(c,vec3(.95,.12,.05),smoothstep(.72,1.,k));}\n' + sh.fragmentShader.replace('#include <color_fragment>', `
        float u = vUv.x, k = mix(heat[0], heat[1], smoothstep(mk[0], mix(mk[0], mk[1], .35), u));
        k = mix(k, heat[2], smoothstep(mk[2] - .002, mk[2] + .004, u)); k = mix(k, heat[3], smoothstep(mix(mk[3], mk[4], .6), 1., u));
        float w = fract(u * ${(len / .42).toFixed(1)} - run), b = smoothstep(.0, .18, w) * smoothstep(.62, .4, w);
        vec3 pc = warm(k); diffuseColor.rgb = pc * (.5 + .7 * b);`).replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = pc * (.12 + .5 * b);');
    };
    const tube = new THREE.Mesh(new THREE.TubeGeometry(path, 900, .075, 10), pipe); tube.castShadow = true; g.add(tube);

    // Worktop, kettle and the wall thermometer
    const cab = paint(0x27566b, .4), KX = 4.75;
    B.add(cab, wbox(3.7, 2.75, 2.5), KX, 1.55, -.9).add(black, wbox(3.6, .2, 2.3), KX, .1, -.95).add(wood, rbox(3.95, .2, 2.75, .05), KX, 3.03, -.85);
    for (const k of [-1, 1]) B.add(cab, rbox(1.72, 2.4, .1, .04), KX + k * .9, 1.6, .38).add(cab, rbox(1.35, 2, .06, .05), KX + k * .9, 1.6, .43).add(brass, rod(.04, .7, 12), KX + k * .2, 2.2, .55);
    B.add(steel, lathe([[0, 0], [.42, 0], [.44, .06], [.38, .6], [.26, .82], [0, .9]], 36), 6.05, 3.14, -1.4).add(black, new THREE.TorusGeometry(.32, .05, 10, 24, Math.PI), 6.05, 3.85, -1.4).add(steel, new THREE.CylinderGeometry(.05, .1, .5, 12), 5.6, 3.65, -1.4, 0, 0, .8).add(black, ball(.07), 6.05, 4.08, -1.4);
    const DIAL = V3(4.6, 6.4, -2.1); B.add(brass, ring(.8, .95, .16, 64), DIAL.x, DIAL.y, DIAL.z, Math.PI / 2, 0, 0);
    const face = new THREE.Mesh(new THREE.CircleGeometry(.82, 48), new THREE.MeshStandardMaterial({ roughness: .5, map: tex(256, 256, c => {
      c.fillStyle = '#fbf6ea'; c.fillRect(0, 0, 256, 256); c.fillStyle = c.strokeStyle = '#1c1013'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 25px Arial';
      for (let v = 14; v <= 30; v++) { const a = (v - 22) / 8 * 2.2, big = v % 4 === 2; c.lineWidth = big ? 5 : 2; c.beginPath(); c.moveTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); c.lineTo(128 + Math.sin(a) * (big ? 98 : 106), 128 - Math.cos(a) * (big ? 98 : 106)); c.stroke(); if (big) c.fillText(v, 128 + Math.sin(a) * 78, 128 - Math.cos(a) * 78); }
      c.font = '600 20px Arial'; c.fillText('kitchen', 128, 186); c.fillText('°C', 128, 210); }) })); face.position.copy(DIAL).setZ(DIAL.z + .02); g.add(face);
    needle = new THREE.Mesh(new THREE.ConeGeometry(.05, .66, 8).translate(0, .28, 0), paint(0xc9281c)); needle.position.copy(DIAL).setZ(DIAL.z + .08); g.add(needle); B.add(brass, ball(.08), DIAL.x, DIAL.y, DIAL.z + .08);
    const basket = mat(0xb98246); for (const y of [3.2, 3.38, 3.56]) for (const k of [-1, 1]) B.add(basket, rbox(2.5, .12, .05, .02), KX - .45, y, -.45 + k * .55 + .1).add(basket, rbox(.05, .12, 1.15, .02), KX - .45 + k * 1.23, y, -.35);

    // Shopping, still at 22 degrees
    const item = (hx, slot, say, fn) => { const q = new THREE.Group(), b = new Batch(); fn(b); b.build(q); q.home = V3(hx, 3.2, -.3); q.slot = slot; q.say = say; g.add(q); items.push(q); };
    item(3.55, V3(-2.6, SH[0], .35), 'A pot of soup', b => { b.add(red, lathe([[0, 0], [.5, 0], [.56, .06], [.56, .6], [.6, .64], [.52, .66], [.3, .76], [0, .8]], 40)).add(steel, ring(.54, .6, .06, 40), 0, .62, 0).add(black, ball(.1, 1, .8, 1), 0, .86, 0); for (const k of [-1, 1]) b.add(black, new THREE.TorusGeometry(.13, .04, 8, 18), k * .62, .45, 0, Math.PI / 2, 0, 0); });
    item(4.4, V3(-2.35, SH[1], .4), 'A watermelon', b => b.add(mat(0xffffff, { roughness: .35, map: tex(256, 128, (c, w, h) => { c.fillStyle = '#3f9a3c'; c.fillRect(0, 0, w, h); c.strokeStyle = '#17501f'; for (let i = 0; i < 9; i++) { c.lineWidth = 8 + N() * 5; c.beginPath(); for (let y = 0; y <= h; y += 8) c.lineTo(i * 28.4 + 14 + Math.sin(y * .24 + i) * 4, y); c.stroke(); } }) }), ball(.45, 1, .95, 1), 0, .43, 0, 0, 0, .3).add(wood, rod(.03, .14, 6), -.14, .87, 0, 0, 0, .3));
    item(5.2, V3(-2.45, SH[2], .4), 'A jug of juice', b => b.add(orange, lathe([[0, 0], [.27, 0], [.31, .06], [.28, .7], [0, .7]], 28)).add(clear, lathe([[.3, 0], [.34, .06], [.29, .75], [.24, .95], [.29, 1.05]], 28)).add(clear, new THREE.TorusGeometry(.24, .04, 8, 20, 3.2), .28, .55, 0, 0, 0, -1.57));
    B.build(g); mist = new Deck.Fire(g, 90);
  }

  // --- Things you can tap ---
  const PARTS = [
    [V3(.45, 1.05, .4), .95, () => `Compressor, ${W} W`, 'The compressor squeezes the coolant gas. Squeezing makes it hot, hotter than the kitchen.', 1],
    [V3(-.85, 5.3, .1), .5, () => `Valve, ${Math.round(s.tc)} to ${Math.round(s.te)} °C`, 'The valve lets the liquid out into low pressure. It partly boils and turns icy cold.', .6],
    [V3(.75, 5, .1), 1.75, () => `Condenser, ${Math.round(s.tc)} °C`, 'The hot coil. It is warmer than the kitchen, so heat flows out into the room and the gas turns to liquid.', 2.1],
    [V3(-3.25, 6.2, -1.1), 1.3, () => `Evaporator, ${Math.round(s.te)} °C`, 'The cold coil. It is colder than the food, so heat flows in and boils the coolant back to gas.', 1.1],
  ];
  function restart() {
    s = fresh(); phase = 'chill'; loaded = 0; spoiled = ''; want = 1.65; trace = []; base = null; dead = 0; note = ''; noteT = 0; hand = null;
    for (const q of items) { q.inn = false; q.k = 0; q.position.copy(q.home); }
    power?.set(0);
  }
  function swing(open) { want = open ? 1.65 : 0; Deck.sound('whoosh', .25); }
  function place(q) {
    if (door < .9) { tell('The door is in the way. Open it first.'); return Deck.sound('thud', .3); }
    q.inn = true; load(s); loaded++; Deck.sound('thud', .25);
    tell(loaded < 3 ? `${q.say} went in at 22 °C and warmed everything a little. ${3 - loaded} to go.` : 'All in. Shut the door and get it back below 5 °C.');
  }
  function rules(dt) {
    if (phase === 'chill' && s.food < 5) { phase = 'load'; Deck.award('fridge', 1); Deck.sound('pop'); tell('Cold enough. Now the shopping has arrived, still warm. Drag it in.', 7); }
    if (phase === 'load' && !spoiled) {
      if (s.food > 8) { spoiled = 'The food got above 8 °C, so it has spoiled. Start again.'; Deck.sound('wrong'); }
      else if (s.food < 0) { spoiled = 'The milk has frozen solid. Start again with less power.'; Deck.sound('wrong'); }
      else if (loaded === 3 && door < .06 && s.food < 5) {
        phase = 'done'; final = s.Wh; const e = Math.round(s.Wh); Deck.score('fridge', e); Deck.award('fridge', e < LIMIT ? 3 : 2); tell(`All cold, for ${e} watt hours. ${e < LIMIT ? 'Gentle and steady wins.' : 'A gentler motor moves more heat per watt.'}`, 12);
      }
    }
    // The question: door open, motor running, and the kitchen climbing above where it began. Spilt cold may cool it for a while first
    if (door > .5 && W > 0) { base = Math.min(base ?? 99, s.room); dead += dt; if (dead > 3 && s.room > ROOM + 1 && s.room > base + .15) Deck.reveal('fridge'); } else { base = null; dead = 0; }
  }
  function chart() {
    const { c, w, h } = Deck.plot('g-plot'), l = 40, r = w - 58, top = 8, bot = h - 20, span = Math.max(4, s.h), x = t => lerp(l, r, t / span), y = T => lerp(bot, top, clamp((T + 2) / 30));
    c.lineWidth = 1; c.globalAlpha = .4; c.beginPath(); c.moveTo(l, top); c.lineTo(l, bot); c.lineTo(r, bot); c.stroke(); c.setLineDash([4, 5]); for (const T of [5, 8]) { c.beginPath(); c.moveTo(l, y(T)); c.lineTo(r, y(T)); c.stroke(); } c.setLineDash([]); c.globalAlpha = 1;
    c.textAlign = 'right'; c.fillText('5 °C', l - 5, y(5) + 6); c.fillText('20', l - 5, y(20) + 4); c.fillText(`${span.toFixed(0)} hours`, r, h - 4);
    for (const [k, col, name] of [[2, '#ffb27a', 'kitchen'], [1, '#8fd8ff', 'food']]) {
      const v = k === 2 ? s.room : s.food; c.strokeStyle = c.fillStyle = col; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i < trace.length; i += 3) c.lineTo(x(trace[i]), y(trace[i + k])); c.lineTo(x(s.h), y(v)); c.stroke(); c.textAlign = 'left';
      c.fillText(name, x(s.h) + 6, y(v) + (Math.abs(y(s.room) - y(s.food)) < 14 ? k === 2 ? -4 : 11 : 4));
    }
  }

  const OY = -4.05, OX = -.2;
  const doorX = e => {                                                                   // where the pointer meets the door, measured from the hinge; null if it misses
    const c = Math.cos(door), q = Math.sin(door), ox = e.o.x - OX - FX0, oz = e.o.z - 1.56, n = -(oz * c - ox * q) / (e.d.z * c - e.d.x * q), y = e.o.y - OY + e.d.y * n, a = (ox + e.d.x * n) * c + (oz + e.d.z * n) * q;
    return a > .1 && a < 3.6 && y > .2 && y < 7.8 ? a : null;
  };
  const itemAt = e => { if (phase !== 'load') return null; for (const q of items) if (!q.inn && Deck.toRay(e, q.home.x + OX, q.home.y + OY + .4, q.home.z) < .62) return q; return null; };
  Deck.scene({
    id: 'fridge', w: 13.9, h: 9.6, tilt: [.13, -.2],
    goal: 'Shut the door, chill food below 5 °C',
    more: ['Load shopping, food never above 8 °C', `Do it all on under ${LIMIT} watt hours`],
    ask: { q: 'Leave the fridge door open with the motor running. The kitchen gets…', a: ['Cooler', 'Warmer', 'No change'], right: 1, why: 'The back gives out all the heat taken from inside, plus the electricity the motor uses.' },
    best: { low: true, show: v => v + ' Wh' },
    grab(e) {
      const q = itemAt(e); if (q) { hand = { q }; return true; }
      const a = doorX(e); if (a == null) return false; hand = { a, x0: Math.cos(door) * a }; return true;
    },
    drag(e) {
      if (hand?.q) { const p = e.at(2.3); hand.p = V3(p.x - OX, p.y - OY - .4, 2.3); }
      else if (hand) { hand.on = true; want = clamp(Math.acos(clamp((hand.x0 + e.ux) / hand.a, -.4, 1)), 0, 2); }
    },
    drop() { const p = hand?.p; if (p && p.x > FX0 - .3 && p.x < FX1 + .3 && p.y > .2 && p.y < 7.4) place(hand.q); if (hand?.on && want < .22) want = 0; hand = null; },
    tap(e) {
      const q = itemAt(e); if (q) return place(q);
      let b = null, best = 1; for (const p of PARTS) { if (p === PARTS[3] && door < .5) continue; const d = Deck.toRay(e, p[0].x + OX, p[0].y + OY, p[0].z) / p[1]; if (d < best) { best = d; b = p; } }
      if (b) { picked = b; tag.at.set(b[0].x + OX, b[0].y + OY + b[4], b[0].z + .3); tell(b[3], 9); return Deck.sound('tick', .8); }
      if (doorX(e) != null) swing(want < .5);
    },
    tags: [tag = { el: $('g-tag'), at: V3(0, 0, 0) }],
    heat: () => clamp(.3 + (s.room - 18) * .045, .15, .8),
    init(g) {
      const m = new THREE.Group(); m.position.set(OX, OY, 0); g.add(m); build(m); shell = m; Deck.shade(g, 18, 12, .3, -4.35, 1.2, .6);
      Object.assign(tag.el.style, { background: 'rgba(8,8,12,.7)', padding: '2px 8px', borderRadius: '5px' });
      power = Deck.range('g-p', v => { W = v; return v ? v + ' W' : 'Off'; });
      Deck.click('g-door', () => swing(want < .5)); Deck.click('g-reset', restart); restart(); door = want;
    },
    step(dt, t) {
      // Door follows the hand, or swings by itself
      const was = door; door = hand?.on ? lerp(door, want, 1 - Math.exp(-dt * 22)) : door + clamp(want - door, -dt * 4.5, dt * 4.5);
      if (was > .03 && door <= .03 && dt) Deck.sound('thud', .35); hinge.rotation.y = -door;
      if (dt) {
        const sec = dt * SPEED, n = Math.ceil(sec / 5); for (let i = 0; i < n; i++) advance(s, W, door > .03 ? clamp(door / 1.57) : 0, sec / n);
        if (phase === 'done') s.Wh = final; rules(dt); noteT -= dt;
        if (!trace.length || s.h - trace[trace.length - 3] > Math.max(.05, s.h / 160)) { trace.push(s.h, s.food, s.room); if (trace.length > 1500) trace.splice(0, 600); }
      }
      // Shopping
      for (const q of items) {
        q.visible = phase !== 'chill'; const to = q.inn ? q.slot : hand?.q === q && hand.p ? hand.p : q.home, w = 1 - Math.exp(-dt * (hand?.q === q ? 20 : 8));
        q.position.lerp(to, w);
      }
      // Looks
      const k = v => clamp((v + 20) / 75), h = tempU.value, w = 1 - Math.exp(-dt * 5);
      h[0] = lerp(h[0], k(W ? s.tc + 18 : s.room), w); h[1] = lerp(h[1], k(s.tc), w); h[2] = lerp(h[2], k(s.te), w); h[3] = lerp(h[3], k(W ? s.te + 4 : s.air), w);
      flowU.value = (flowU.value + dt * W * .03) % 1000; motor.position.x = .45 + Math.sin(t * 90) * .008 * Math.min(1, W / 60); if (W) Deck.hum('motor', .1 + W / 420);
      const on = door > .03 ? 1 : .35; lightMat.emissiveIntensity = lerp(lightMat.emissiveIntensity, on, w); liner[0].emissiveIntensity = lerp(liner[0].emissiveIntensity, .32 * on, w); frost.emissiveIntensity = lerp(frost.emissiveIntensity, clamp((2 - s.te) / 20) * .5 + .05, w);
      needle.rotation.z = -clamp((s.room - 22) / 8, -1.1, 1.1) * 2.2;
      if (door > .3 && s.air < 13) for (let i = Deck.some(dt * 16 * Math.min(1, door)); i--;) mist.emit(4, FX0 + .5 + N() * 2.4, .6 + N() * 3.5, 1.5, .4, 1.5, (N() - .5) * .4, -.7, .8);
      mist.step(dt, t);
      // Readouts
      const qc = Math.round(s.qc / 5) * 5; put('g-in', T4(s.food)); put('g-qc', qc + ' W'); put('g-qh', qc + W + ' W'); put('g-e', Math.round(s.Wh) + ' Wh'); put('g-door', want > .5 ? 'Shut the door' : 'Open the door');
      put('g-tag', picked ? picked[2]() : ''); tag.el.hidden = !picked;
      const x = noteT > 0 ? note : spoiled || (!W ? 'The motor is off, so heat leaks back in and the food warms to room temperature.' : door > .5 && base != null && s.room < base + .05 && s.food < 18 ? 'Spilt cold is cooling the kitchen for now. Keep the door open and watch.' : door > .5 && s.room > ROOM + .5 ? `Door open: the kitchen has reached ${T4(s.room)}. The motor never gets to rest.` : `${qc} W of heat taken + ${W} W of electricity = ${qc + W} W into the kitchen. Each watt moves ${s.cop.toFixed(1)}.`);
      if (x !== said) $('g-say').textContent = said = x;
      chart();
    }
  });
}
