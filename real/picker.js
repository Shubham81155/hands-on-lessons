/* The small object beside each topic. One canvas sits over the list and draws all four. Without WebGL the list is unchanged. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const spots = [...document.querySelectorAll('.thing')], main = document.querySelector('main'), still = matchMedia('(prefers-reduced-motion: reduce)');
try {
  const canvas = document.createElement('canvas'); canvas.id = 'things';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); renderer.toneMapping = THREE.NeutralToneMapping; renderer.setScissorTest(true);
  const light = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .03).texture;
  const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/libs/draco/gltf/'), glb = new GLTFLoader().setDRACOLoader(draco);
  const url = f => new URL('assets/' + f, import.meta.url).href, [set, car, oak] = await Promise.all([glb.loadAsync(url('picker.glb')), glb.loadAsync(url('car.glb')), new THREE.TextureLoader().loadAsync(url('oak.jpg'))]);
  oak.colorSpace = THREE.SRGBColorSpace; oak.wrapS = oak.wrapT = THREE.RepeatWrapping;
  const S = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .5, side: THREE.DoubleSide, ...o }), C = (color, o) => new THREE.MeshPhysicalMaterial({ color, roughness: .35, clearcoat: 1, clearcoatRoughness: .05, side: THREE.DoubleSide, ...o });
  const metal = (c, r) => S(c, { metalness: 1, roughness: r }), clear = C(0xffffff, { transparent: true, opacity: .16, roughness: .03, depthWrite: false });
  const M = {
    steel: metal(0xe9ebee, .18), satin: metal(0xd2d5d9, .34), brass: metal(0xe3b25a, .22), copper: metal(0xe08a5c, .22), dark: S(0x3b3a3c), black: S(0x1d1d20, { roughness: .4 }), cream: S(0xf0e6d0), red: C(0xc8261a), face: S(0xf6f2e6), spud: S(0xd0a256, { roughness: .8 }),
    soil: S(0x3a2312, { roughness: 1 }), seed: S(0xd9b877), seed2: S(0x7a5a2c), petal: S(0xffb000, { roughness: .8 }), oak: S(0xffffff, { map: oak, roughness: .6 }), blue: C(0x2468c8), gold: C(0xf0a818),
    paint: C(0x1a5cf0, { metalness: .35 }), shell: C(0x1a5cf0, { metalness: .35 }), chrome: metal(0xe8ebef, .12), bowl: metal(0xe8ebef, .12), alloy: metal(0xc9cdd3, .26), disc: metal(0x85898f, .42), tail: C(0xa30a08, { emissive: 0x400000 }), tyre: S(0x1b1c1e, { roughness: .85 }), cloth: S(0x2e3138, { roughness: 1 }), lens: clear
  }, black = S(0x0c0c0e, { roughness: .8 });
  const motion = new THREE.Group(), body = car.scene.getObjectByName('body'), wheel = car.scene.getObjectByName('wheel'); motion.add(body);
  for (const x of [1.33, -1.27]) for (const z of [-.76, .76]) { const w = wheel.clone(); w.position.set(x, .325, z); motion.add(w); }
  for (const o of motion.children) o.position.y -= .72; motion.scale.setScalar(.62);
  const find = id => id === 'motion' ? motion : set.scene.getObjectByName(id), pose = { thermodynamics: [.3, .5], motion: [.22, -.6], fibonacci: [-.12, -.35], tokenization: [.22, .25] };
  const views = spots.map(el => {
    const scene = new THREE.Scene(), turn = new THREE.Group(), id = el.dataset.id, o = find(id); scene.environment = light; turn.add(o); scene.add(turn);
    o.traverse(m => { if (m.isMesh) m.material = m.material.name === 'glass' ? (id === 'motion' ? C(0x0d1216, { transparent: true, opacity: .62, roughness: .04 }) : clear) : M[m.material.name] || black; });
    const sun = new THREE.DirectionalLight(0xfff2e0, 2); sun.position.set(-3, 5, 6); scene.add(sun);
    const v = { el, scene, turn, pose: pose[id], a: 0, over: 0 }, row = el.closest('a'); row.addEventListener('pointerenter', () => { v.over = 1; wake(); }); row.addEventListener('pointerleave', () => { v.over = 0; }); return v;
  });
  const cam = new THREE.PerspectiveCamera(26, 1, .1, 30); cam.position.z = 5.6; document.body.append(canvas);
  let last = 0, going = false;
  function draw(now) {
    going = false; if (main.inert || document.hidden) return;
    const dt = Math.min(.05, (now - last) / 1000), w = document.documentElement.clientWidth, h = Math.max(innerHeight, main.offsetHeight); last = now;
    const r = Math.min(devicePixelRatio || 1, 2), size = renderer.getSize(new THREE.Vector2()); if (size.x !== w || size.y !== h || renderer.getPixelRatio() !== r) { renderer.setPixelRatio(r); renderer.setSize(w, h); }
    for (const v of views) {
      const b = v.el.getBoundingClientRect(), y = h - (b.bottom + scrollY); if (!b.width) continue;
      if (!still.matches) v.a += dt * (v.over ? 2.4 : .35);
      v.turn.rotation.set(v.pose[0], v.pose[1] + (/fib|tok/.test(v.el.dataset.id) ? Math.sin(v.a) * .5 : v.a), 0);
      cam.aspect = b.width / b.height; cam.updateProjectionMatrix(); renderer.setViewport(b.left, y, b.width, b.height); renderer.setScissor(b.left, y, b.width, b.height); renderer.render(v.scene, cam);
    }
    if (!still.matches) wake();
  }
  const wake = () => { if (!going) { going = true; requestAnimationFrame(draw); } };
  for (const e of ['hashchange', 'resize', 'visibilitychange']) (e === 'visibilitychange' ? document : window).addEventListener(e, wake);
  wake();
} catch (e) { console.warn('The topic pictures did not load.', e); for (const s of spots) s.remove(); }
