/* Shared engine. Each scene file calls Deck.scene({...}) once.
   Scene fields:
     id      section id in index.html
     w, h    size in world units of the box the scene must fit in, centred on 0,0,0
     tilt    optional [rotX, rotY] resting angle of the group in radians
     init(g) build meshes into THREE.Group g, once; bind controls here
     step(dt,t) advance simulation; dt in seconds (0 to 0.033, 0 when paused), t = running seconds.
             Runs only while the slide is on screen. Draw plots and tags here.
     heat()  ground colour from how fast things move: 0 at rest (asphalt grey) to 1 fast (cobalt)
     goal    what earns the first star, shown under the scene. More on stars, guesses and sound in game.js
     keys(k, down)  key pressed or released while on screen; return true if used
     Pointer (all optional). Dragging a scene orbits it unless grab claims the press.
     grab(e) press; return true to take the drag   drag(e) moved   drop() released
     tap(e)  short press without movement          mix  true: sideways drags still orbit
             e.o, e.d  ray in scene units; e.at(z) where it meets that depth;
             e.ux, e.uy  distance dragged so far in scene units; e.mx, e.my  last move in pixels
     tags    optional [{el, at:THREE.Vector3}] HTML labels pinned to points in the scene */
const Deck = (() => {
  const $ = id => document.getElementById(id);
  const lerp = (a, b, t) => a + (b - a) * t;
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  const scenes = {};
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const paused = reduced; let wakeUntil = 0;
  // With reduced motion scenes hold still, and each action lets them run for a while.
  const wake = (s = 0) => { wakeUntil = Math.max(wakeUntil, performance.now() + Math.max(s, 12) * 1000); };

  // Bind a slider: fn(value) runs now and on every input; its return value is shown in #<id>-o.
  function range(id, fn) {
    const el = $(id), out = $(id + '-o');
    const run = () => { const s = fn(+el.value); if (out && s != null) out.textContent = s; };
    el.addEventListener('input', () => { wake(); run(); });
    run();
    return { el, get value() { return +el.value; }, set(v) { el.value = v; run(); } };
  }
  const click = (id, fn) => $(id).addEventListener('click', () => { wake(3); fn(); });

  const LIME = '#d8ff3e';

  // Colour of an atom by energy: 0 ice blue, 0.5 white, 1 yellow.
  const C0 = [.45, .78, 1], C1 = [1, 1, 1], C2 = [1, .82, .25];
  function atomColor(e, out, o = 0) {
    e = clamp(e);
    const a = e < .5 ? C0 : C1, b = e < .5 ? C1 : C2, k = (e % .5) * 2 || (e >= 1 ? 1 : 0);
    for (let i = 0; i < 3; i++) out[o + i] = lerp(a[i], b[i], k);
  }
  // n lit spheres of radius r. set(i,x,y,z,energy01) for each, then commit(count).
  class Atoms {
    constructor(g, n, r) {
      this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(r, 14, 10), new THREE.MeshLambertMaterial(), n);
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      this.mesh.frustumCulled = false;
      const m = this.mesh.instanceMatrix.array;
      for (let i = 0; i < n; i++) m[i * 16] = m[i * 16 + 5] = m[i * 16 + 10] = m[i * 16 + 15] = 1;
      g.add(this.mesh);
    }
    set(i, x, y, z, e) {
      const m = this.mesh.instanceMatrix.array, o = i * 16;
      m[o + 12] = x; m[o + 13] = y; m[o + 14] = z;
      atomColor(e, this.mesh.instanceColor.array, i * 3);
    }
    commit(count) {
      if (count != null) this.mesh.count = count;
      this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor.needsUpdate = true;
    }
  }
  // Glass box: white edges and a faint fill. Resize with .scale (built at unit size).
  function glass(g, w, h, d) {
    const b = new THREE.Group(), geo = new THREE.BoxGeometry(1, 1, 1);
    b.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .07, side: THREE.BackSide, depthWrite: false })));
    b.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: .75 })));
    b.scale.set(w, h, d); g.add(b); return b;
  }
  // Clears a plot canvas and returns {c,w,h} in CSS pixels, white ink, 13px type.
  function plot(id) {
    const el = $(id), r = Math.min(devicePixelRatio || 1, 2), w = el.clientWidth, h = el.clientHeight;
    if (el.width !== Math.round(w * r) || el.height !== Math.round(h * r)) { el.width = Math.round(w * r); el.height = Math.round(h * r); }
    const c = el.getContext('2d');
    c.setTransform(r, 0, 0, r, 0, 0); c.clearRect(0, 0, w, h);
    c.fillStyle = c.strokeStyle = '#fff'; c.lineWidth = 2; c.lineJoin = 'round';
    c.font = '500 13px Archivo, Arial, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
    return { c, w, h };
  }

  // Drag on a plot canvas: fn(x, y) in CSS pixels.
  function scrub(id, fn, end) {
    const el = $(id); el.classList.add('scrub'); let on = false;
    const at = e => { const r = el.getBoundingClientRect(); wake(); fn(e.clientX - r.left, e.clientY - r.top); };
    el.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); el.setPointerCapture(e.pointerId); on = true; at(e); });
    el.addEventListener('pointermove', e => { if (on) at(e); });
    for (const k of ['pointerup', 'pointercancel']) el.addEventListener(k, () => { if (on) { on = false; end?.(); } });
  }
  // Distance from point (x,y,z) to the pointer ray e.
  function toRay(e, x, y, z) {
    const a = x - e.o.x, b = y - e.o.y, c = z - e.o.z, k = a * e.d.x + b * e.d.y + c * e.d.z;
    return Math.hypot(a - k * e.d.x, b - k * e.d.y, c - k * e.d.z);
  }
  const scene = s => { scenes[s.id] = s; };

  function start() {
    const track = $('track'), secs = [...track.children], n = secs.length;
    let at = 0, want = 0;
    const width = () => track.clientWidth || 1;
    const go = (i, smooth = true) => { want = clamp(i, 0, n - 1); track.scrollTo({ left: want * width(), behavior: smooth && !reduced ? 'smooth' : 'auto' }); };
    const setHash = () => { try { history.replaceState(null, '', '#' + secs[at].id); } catch (e) {} };
    let idle;
    const settle = () => { at = want = clamp(Math.round(track.scrollLeft / width()), 0, n - 1); setHash(); };
    track.addEventListener('scroll', () => {
      const i = clamp(Math.round(track.scrollLeft / width()), 0, n - 1);
      at = i;
      if (!('onscrollend' in window)) { clearTimeout(idle); idle = setTimeout(settle, 600); }
    }, { passive: true });
    // Only a finished scroll may move the target, or quick key presses get lost.
    track.addEventListener('scrollend', () => settle());
    Deck.go = go;
    addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target.type !== 'range' && scenes[secs[at].id]?.keys?.(e.key, true)) { e.preventDefault(); wake(); return; }
      const slider = e.target.type === 'range';
      if (e.key === 'PageDown' || (!slider && e.key === 'ArrowRight')) { e.preventDefault(); go(want + 1); }
      if (e.key === 'PageUp' || (!slider && e.key === 'ArrowLeft')) { e.preventDefault(); go(want - 1); }
      if (!slider && e.key === 'Home') go(0);
      if (!slider && e.key === 'End') go(n - 1);
    });
    addEventListener('keyup', e => { scenes[secs[at].id]?.keys?.(e.key, false); });
    const fromHash = () => { const i = secs.findIndex(s => '#' + s.id === location.hash); if (i >= 0 && i !== at) go(i, false); };
    addEventListener('hashchange', fromHash);
    addEventListener('resize', () => go(at, false));
    // Scrolling down or up changes slide, one per gesture; trackpad momentum must not skip any.
    let lastWheel = -1e4, lastTurn = -1e4, force = 0;
    track.addEventListener('wheel', e => {
      if (e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return;     // pinch zooms, sideways scrolls natively
      const s = secs[at], down = e.deltaY > 0;
      if (down ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 2) return;     // a tall slide scrolls first
      e.preventDefault();
      const now = e.timeStamp, push = Math.abs(e.deltaY), fresh = now - lastWheel > 160 || push > force * 1.5 + 10;     // momentum only fades
      lastWheel = now; force = push;
      if (now - lastTurn < 600 || !fresh) return;
      lastTurn = now; go(want + (down ? 1 : -1));
    }, { passive: false });
    fromHash();

    let renderer;
    try { renderer = new THREE.WebGLRenderer({ canvas: $('stage'), antialias: true }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; }
    catch (e) { $('fail').hidden = false; return; }
    const world = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 120), D = 40;
    cam.position.z = D;
    world.add(new THREE.HemisphereLight(0xffffff, 0x54405a, .72 * Math.PI));
    const sun = new THREE.DirectionalLight(0xffffff, .5 * Math.PI); sun.position.set(-6, 10, 12); world.add(sun);
    const place = Deck.places?.(world);                            // what is behind the scenes: places.js
    const stage = Deck.stage?.(renderer, cam);                       // slides with a realistic look: real/stage.js
    Deck.renderer = renderer;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .06;
    Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 14, bottom: -14, near: 1, far: 50 });
    // A small lit studio for metal to reflect.
    const studio = new THREE.Scene(), panel = (w, h, x, y, z, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); studio.add(m); };
    studio.add(new THREE.Mesh(new THREE.BoxGeometry(30, 20, 30), new THREE.MeshBasicMaterial({ color: 0x3a3436, side: THREE.BackSide })));
    panel(14, 8, -3, 9, 4, 0xffffff, 5); panel(3, 12, -13, 1, 5, 0xcfe4ff, 4); panel(3, 12, 13, 2, 3, 0xffd9b0, 3); panel(16, 1.2, 0, 1, 14, 0xffffff, 2.5);
    const pm = new THREE.PMREMGenerator(renderer); Deck.env = pm.fromScene(studio, .02).texture; pm.dispose();
    // One flickering light, lent to whichever fire is on screen.
    const lamp = new THREE.PointLight(0xff8b3d, 0, 22, 1.4); world.add(lamp); let bright = 0;
    Deck.lamp = (g, at, k) => { if (k > bright) { bright = k; g.localToWorld(lamp.position.copy(at)); lamp.position.z += 1.5; } };
    // Scenes are built when first needed, then the rest one at a time, so the first slide shows at once.
    const live = secs.map(() => undefined), build = i => {
      const el = secs[i], s = scenes[el.id]; if (!s) return null;
      const g = new THREE.Group(); g.visible = false; world.add(g);
      try { s.init(g); } catch (e) { console.error('init ' + el.id, e); return null; }
      const L = { s, g, el, slot: el.querySelector('.slot'), heat: s.heat(), yaw: 0, pitch: 0, spin: 0, zoom: 1, unit: 1 };
      place?.ready(s.id); L.pill = Deck.setup(s, el, L.slot);
      hands(L); stage?.ready(L); return L;
    };
    let nextBuild = performance.now() + 700;

    // The first use of each material makes the graphics card stop and think. Do that for the neighbouring slides
    // ahead of time, one material every few frames, on a stand-in object under the same kinds of light.
    const queue = [], ready = new Set(), queued = new Set(), warm = new THREE.Scene(), tiny = new THREE.WebGLRenderTarget(4, 4);
    let nextWarm = 0, held = false;
    for (const k of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(k, () => { held = k === 'pointerdown'; }, true);
    { const l = sun.clone(); l.shadow.mapSize.set(16, 16); warm.add(new THREE.HemisphereLight(), l, new THREE.PointLight()); }
    function plan(i) {
      if (!live[i] || queued.has(i)) return; queued.add(i);
      live[i].g.traverse(o => { for (const m of o.material ? [o.material].flat() : []) {
        const key = m.uuid + (o.isInstancedMesh ? o.instanceColor ? 'c' : 'i' : '') + o.type; if (ready.has(key)) continue; ready.add(key); queue.push([o, m]);
      } });
    }
    function warmOne() {
      const [o, m] = queue.shift();
      const q = o.isInstancedMesh ? new THREE.InstancedMesh(o.geometry, m, 0) : o.isPoints ? new THREE.Points(o.geometry, m) : o.isLineSegments ? new THREE.LineSegments(o.geometry, m) : o.isLine ? new THREE.Line(o.geometry, m) : o.isSprite ? null : new THREE.Mesh(o.geometry, m);
      if (!q) return; if (o.instanceColor) q.instanceColor = o.instanceColor;
      q.frustumCulled = false; q.castShadow = o.castShadow; q.receiveShadow = o.receiveShadow;
      warm.add(q); renderer.setRenderTarget(tiny); try { renderer.render(warm, cam); } catch (e) {} renderer.setRenderTarget(null); warm.remove(q);
    }

    // Pointer input for one scene: hand it to the scene, or orbit.
    function hands(L) {
      const { s, slot } = L, caster = new THREE.Raycaster(), inv = new THREE.Matrix4();
      let p = null;
      const pack = e => {
        caster.setFromCamera({ x: e.clientX / innerWidth * 2 - 1, y: 1 - e.clientY / innerHeight * 2 }, cam);
        L.g.updateMatrixWorld(); inv.copy(L.g.matrixWorld).invert();
        const o = caster.ray.origin.clone().applyMatrix4(inv), d = caster.ray.direction.clone().transformDirection(inv);
        return { o, d, at: (z = 0) => o.clone().addScaledVector(d, (z - o.z) / d.z), ux: p ? (e.clientX - p.x0) * L.unit : 0, uy: p ? (p.y0 - e.clientY) * L.unit : 0, mx: p ? e.clientX - p.x : 0, my: p ? e.clientY - p.y : 0 };
      };
      slot.addEventListener('pointerdown', e => {
        if (e.button || p) return;
        e.preventDefault(); slot.setPointerCapture(e.pointerId); wake();
        p = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, t: performance.now(), far: 0 };
        p.mine = L.mine = !!s.grab?.(pack(e)); L.spin = 0; slot.classList.add('held');
      });
      slot.addEventListener('pointermove', e => {
        if (!p || e.pointerId !== p.id) return;
        wake(); const q = pack(e);
        p.far = Math.max(p.far, Math.hypot(e.clientX - p.x0, e.clientY - p.y0));
        if (p.mine) s.drag?.(q);
        if (!p.mine || s.mix) { L.spin = q.mx * .006; L.yaw += L.spin; }
        if (!p.mine) L.pitch = clamp(L.pitch + q.my * .005, -.7, .7);
        p.x = e.clientX; p.y = e.clientY;
      });
      for (const k of ['pointerup', 'pointercancel']) slot.addEventListener(k, e => {
        if (!p || e.pointerId !== p.id) return;
        if (k === 'pointerup' && p.far < 7 && performance.now() - p.t < 400) s.tap?.(pack(e));
        if (p.mine) s.drop?.();
        p = null; slot.classList.remove('held');
      });
      slot.addEventListener('dblclick', () => { if (!L.mine || s.mix) { L.yaw = L.pitch = L.spin = 0; L.zoom = 1; } });
      slot.addEventListener('wheel', e => {
        if (!e.ctrlKey) return;                                   // pinch, or Ctrl and scroll
        e.preventDefault(); L.zoom = clamp(L.zoom * Math.exp(-clamp(e.deltaY, -40, 40) * .008), .6, 2.2);
      }, { passive: false });
    }

    // Restore slider positions after a republish.
    const hot = window.claude?.hot;
    hot?.snapshot?.(() => Object.fromEntries([...document.querySelectorAll('input[type=range]')].map(e => [e.id, e.value])));
    hot?.ready?.(d => Object.entries(d || {}).forEach(([k, v]) => { const e = $(k); if (e && e.value !== v) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); } }));

    const COLD = [32, 35, 41], MID = [22, 48, 104], HOT = [18, 66, 178];
    const ground = h => { const a = h < .5 ? COLD : MID, b = h < .5 ? MID : HOT, k = h < .5 ? h * 2 : h * 2 - 1; return a.map((v, i) => lerp(v, b[i], k) / 255); };
    const bg = new THREE.Color(), v = new THREE.Vector3();
    let px = 0, py = 0, sx = 0, sy = 0, W = 0, H = 0, last = performance.now(), t = 0;
    addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { px = e.clientX / innerWidth - .5; py = e.clientY / innerHeight - .5; } });

    function frame(now) {
      requestAnimationFrame(frame);
      const run = !paused || now < wakeUntil, dt = run ? Deck.clamp((now - last) / 1000, 0, .033) : 0;
      last = now; t += dt;
      if (innerWidth !== W || innerHeight !== H) {
        W = innerWidth; H = innerHeight;
        renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.setSize(W, H, false);
        cam.aspect = W / H; cam.updateProjectionMatrix();
      }
      if (!reduced) { sx = lerp(sx, px, .06); sy = lerp(sy, py, .06); }
      const u = 2 * D * Math.tan(Math.PI / 12) / H, p = track.scrollLeft / width();
      const near = []; bright = 0;
      if (now > nextBuild) { const i = live.indexOf(undefined); if (i >= 0) { live[i] = build(i); nextBuild = now + 90; } else nextBuild = Infinity; }
      else if (now > nextWarm && !held) { if (!queue.length) for (const i of [at, at + 1, at - 1]) plan(i); if (queue.length) { const t0 = performance.now(); do warmOne(); while (queue.length && performance.now() - t0 < 6); nextWarm = now + 45; } else nextWarm = now + 400; }
      secs.forEach((_, i) => {
        if (live[i] === undefined && Math.abs(i - p) < .999) live[i] = build(i);
        const L = live[i]; if (!L) return;
        L.g.visible = Math.abs(i - p) < .999;
        if (!L.g.visible) return;
        const r = L.slot.getBoundingClientRect(), high = Math.max(60, r.height - L.pill.offsetHeight - 10);
        const k = Math.max(.001, Math.min(r.width * u / L.s.w, high * u / L.s.h)) * L.zoom;
        L.unit = u / k;
        if (!L.slot.classList.contains('held')) { L.yaw += L.spin; L.spin *= .94; }
        L.g.position.set((r.left + r.width / 2 - W / 2) * u, -(r.top + high / 2 - H / 2) * u, 0);
        L.g.scale.setScalar(k);
        const tilt = L.s.tilt || [.18, -.3];
        L.g.rotation.set(tilt[0] + L.pitch + sy * .12, tilt[1] + L.yaw + sx * .2, 0);
        if (L.real) stage.pose(L, k, tilt, sx, sy);
        L.s.step(dt, t);
        L.heat = lerp(L.heat, clamp(L.s.heat()), .08);
        near.push([L.heat, 1 - Math.abs(i - p), L.s.id, r, (i - p) * W, L]);
        if (L.s.tags) {
          L.g.updateMatrixWorld();
          for (const tag of L.s.tags) {
            v.copy(tag.at).applyMatrix4(L.g.matrixWorld).project(cam);
            tag.el.style.transform = `translate(${((v.x + 1) / 2 * W - r.left).toFixed(1)}px,${((1 - v.y) / 2 * H - r.top).toFixed(1)}px) translate(-50%,-100%)`;
          }
        }
      });
      if (near.length) {
        const s = near.reduce((a, x) => a + x[1], 0) || 1, c = ground(near.reduce((a, x) => a + x[0] * x[1], 0) / s);
        bg.setRGB(...c); renderer.setClearColor(bg, 1);
        const seen = near.map(x => ({ id: x[2], k: x[1], rect: x[3], off: x[4], L: x[5] }));
        place?.draw(seen.filter(x => !x.L.real), bg, W, H, sx, sy);
        lamp.intensity = bright * Math.PI;
        if (!stage?.covers(seen)) renderer.render(world, cam);
        if (!held) stage?.swap(seen, p);
        stage?.draw(seen, bg, W, H, dt, now, lamp.position, bright, p);
      } else renderer.render(world, cam);
    }
    requestAnimationFrame(frame);
  }
  return { $, lerp, clamp, gauss, scene, range, click, wake, LIME, Atoms, glass, plot, scrub, toRay, start, get reduced() { return reduced; } };
})();
