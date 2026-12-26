/* The realistic path for a slide. Loaded after core.js; both lessons use this one file.
     Deck.real(id, {
       sky, turn, level      photographed sky in assets/ that lights the slide, its turn in radians, its brightness
       sun                   { at: [x, y, z], color, k }, the light that casts shadows, in scene units
       models, maps          files to load: { name: 'file.glb' }, { name: ['colour.jpg', 'normal.jpg', 'arm.jpg'] }
       focus                 [a, b] sharp until a scene units behind the middle, fully soft at b
       exposure, glow, tint  brightness, strength of the glow, how much of the ground colour the place takes on
       swing                 how far the place turns with a drag, 0 to 1
       set(place, kit)       build the surroundings into group `place`
       dress(g, kit)         swap the slide's plain parts for the realistic ones; runs once, when everything has arrived
     })
   The slide keeps its first look until its files arrive, and for good if they do not. kit: { got, maps, mat, soft, plain, L }.
   Drawing: the slide has its own scene, drawn in linear light to a target whose alpha says how sharp each point is:
   1 for the subject, 0 to .9 for the place. One finishing pass adds soft focus, glow, tone and quiet space for text. */
{
  const wants = {}, base = new URL('../real/assets/', location.href).href, smooth = x => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };
  Deck.real = (id, o) => { wants[id] = o; };
  // Colour given as it should look on screen, for parts whose colour is set while running.
  Deck.shown = (c, r, g, b, on) => on ? c.setRGB(r ** 2.2, g ** 2.2, b ** 2.2) : c.setRGB(r, g, b);

  // --- Files, each fetched once ---
  const files = new Map(), once = (k, fn) => files.get(k) || files.set(k, fn()).get(k);
  let loaders;
  const load = name => once(name, () => {
    if (!loaders) {
      const draco = new THREE.DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.188.0/examples/jsm/libs/draco/gltf/');
      loaders = { glb: new THREE.GLTFLoader().setDRACOLoader(draco), hdr: new THREE.HDRLoader(), jpg: new THREE.TextureLoader() }; loaders.png = loaders.jpg;
    }
    return loaders[name.split('.').pop()].loadAsync(base + name);
  });
  const picture = (name, colour) => load(name).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.needsUpdate = true; return t; });

  // --- Materials ---
  // The place behind the subject writes how sharp it is into alpha.
  function soft(m, focus) {
    if (m.userData.soft) return m; m.userData.soft = true;
    const was = m.onBeforeCompile;
    m.onBeforeCompile = (s, r) => {
      was?.call(m, s, r); s.uniforms.focus = focus;
      s.vertexShader = 'varying float far_;\n' + s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\nfar_ = -mvPosition.z;');
      s.fragmentShader = 'uniform vec4 focus; varying float far_;\n' + s.fragmentShader.replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= .9 * (1. - smoothstep(focus.x, focus.y, far_)) * smoothstep(focus.w, focus.z, far_);');
    };
    m.customProgramCacheKey = () => 'soft' + (was || ''); return m;
  }
  // A slide's first materials hold colours as shown on screen. Convert them once to linear light.
  const done = new WeakSet(), lin = c => c?.convertSRGBToLinear();
  function plain(root) {
    root.traverse(o => {
      if (o.instanceColor && !done.has(o.instanceColor) && !o.material.userData.real) { done.add(o.instanceColor); const a = o.instanceColor.array; for (let i = 0; i < a.length; i++) a[i] = Math.max(0, a[i]) ** 2.2; o.instanceColor.needsUpdate = true; }
      for (const m of o.material ? [o.material].flat() : []) {
        if (done.has(m) || m.userData.real) continue; done.add(m);
        if (m.isShaderMaterial) {
          const k = m.userData.boost || 1, f = m.fragmentShader, end = f.lastIndexOf('}');
          // Some of these write colour already multiplied by alpha, so undo that around the conversion.
          m.fragmentShader = f.slice(0, end).replace(/return;\s*\}/g, `gl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.), vec3(2.2)) * ${k.toFixed(2)}; return; }`) + `\ngl_FragColor.rgb = pow(max(gl_FragColor.rgb, 0.), vec3(2.2)) * ${k.toFixed(2)};}`;
        } else {
          lin(m.color); lin(m.emissive); m.envMap = null;
          for (const t of [m.map, m.emissiveMap]) if (t && !done.has(t)) { done.add(t); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
        }
        m.needsUpdate = true;
      }
    });
  }

  Deck.stage = (renderer, cam) => {
    const D = cam.position.z, quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), flat = new THREE.Scene(), eye = new THREE.Camera();
    quad.frustumCulled = false; flat.add(quad);
    const vs = 'varying vec2 q;void main(){q=uv;gl_Position=vec4(position.xy,0.,1.);}';
    const pass = (uniforms, fragmentShader, o) => new THREE.ShaderMaterial({ uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])), vertexShader: vs, fragmentShader: 'varying vec2 q;\n' + fragmentShader, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...o });
    const V2 = () => new THREE.Vector2();
    const run = (m, to) => { quad.material = m; renderer.setRenderTarget(to); renderer.render(flat, eye); };

    // Quarter size: what is out of focus, weighted by how soft it is, so the sharp subject never bleeds into it.
    const pSoft = pass({ T: null, px: V2() }, `uniform sampler2D T;uniform vec2 px;void main(){vec4 s=vec4(0.);
      for(int i=0;i<4;i++){vec4 c=texture2D(T,q+px*(vec2(i&1,i>>1)*2.-1.));float w=smoothstep(.35,.85,1.-c.a/.9);s+=vec4(min(c.rgb,vec3(12.))*w,w);}gl_FragColor=s*.25;}`);
    const pDisc = pass({ T: null, px: V2(), taps: 28 }, `uniform sampler2D T;uniform vec2 px;uniform float taps;void main(){vec4 s=texture2D(T,q);
      for(float i=1.;i<40.;i++){if(i>taps)break;float a=i*2.39996,r=sqrt(i/taps);vec4 c=texture2D(T,q+vec2(cos(a),sin(a))*r*px);s+=c;}gl_FragColor=s;}`);
    const pHot = pass({ T: null, px: V2(), cut: 1 }, `uniform sampler2D T;uniform vec2 px;uniform float cut;void main(){vec3 s=vec3(0.);
      for(int i=0;i<4;i++){vec3 c=min(texture2D(T,q+px*(vec2(i&1,i>>1)*2.-1.)).rgb,vec3(14.));float l=max(c.r,max(c.g,c.b));s+=c*smoothstep(cut,cut*2.2,l);}gl_FragColor=vec4(s*.25,1.);}`);
    const pDown = pass({ T: null, px: V2() }, 'uniform sampler2D T;uniform vec2 px;void main(){gl_FragColor=(texture2D(T,q)*4.+texture2D(T,q+px)+texture2D(T,q-px)+texture2D(T,q+vec2(px.x,-px.y))+texture2D(T,q-vec2(px.x,-px.y)))/8.;}');
    const pUp = pass({ T: null, px: V2() }, 'uniform sampler2D T;uniform vec2 px;void main(){vec4 s=vec4(0.);for(int i=0;i<8;i++){float a=float(i)*.7854;s+=texture2D(T,q+vec2(cos(a),sin(a))*px*1.4);}gl_FragColor=vec4(s.rgb*.125,1.);}', { blending: THREE.AdditiveBlending, transparent: true });
    const pShow = pass({ T: null }, 'uniform sampler2D T;void main(){gl_FragColor=vec4(texture2D(T,q).rgb,1.);}');
    // Finish. r: scene area as in places.js; ground: heat or speed colour, as shown on screen.
    const pEnd = pass({ T: null, S: null, B: null, size: V2(), r: new THREE.Vector4(), ground: new THREE.Color(), exposure: 1, glow: .6, tint: .3, k: 1 }, `
      uniform sampler2D T,S,B;uniform vec2 size;uniform vec4 r;uniform vec3 ground;uniform float exposure,glow,tint,k;
      vec3 tone(vec3 c){float a=.8-.04,d=.15,x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<a)return c;
        float e=1.-a,n=1.-e*e/(p+e-a);c*=n/p;return mix(c,vec3(n),1.-1./(d*(p-n)+1.));}
      void main(){vec4 a=texture2D(T,q),s=texture2D(S,q);float place=1.-smoothstep(.91,.99,a.a);
        vec3 c=mix(a.rgb,s.rgb/max(s.a,1e-4),smoothstep(.02,.5,clamp(1.-a.a/.9,0.,1.))*smoothstep(0.,.2,s.a));
        c+=texture2D(B,q).rgb*glow;c=tone(c*exposure);c=mix(c*12.92,1.055*pow(max(c,1e-5),vec3(1./2.4))-.055,step(.0031308,c));
        vec3 hue=ground/max(max(ground.r,ground.g),max(ground.b,.01));c*=mix(vec3(1.),hue*1.15,tint*place);
        vec2 p=vec2(q.x,1.-q.y)*size;float away=smoothstep(-200.,0.,max(r.y-p.x,max(r.z-p.y,p.y-r.w)));
        vec3 quiet=mix(ground,c,.34);float l=dot(quiet,vec3(.2126,.7152,.0722));quiet*=min(1.,.27/max(l,.001));c=mix(c,quiet,away*place);
        float near=smoothstep(-60.,0.,max(r.y-p.x,max(r.z-p.y,p.y-r.w))),b=dot(c,vec3(.2126,.7152,.0722));c*=mix(1.,min(1.,.34/max(b,.001)),near);   // nothing glares behind text, however the scene is turned
        c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;gl_FragColor=vec4(c,k);}`, { blending: THREE.NormalBlending, transparent: true });

    // --- How much the computer can take: 0 full, then lighter ---
    let level = matchMedia('(pointer: coarse)').matches || Math.min(innerWidth, innerHeight) < 500 ? 1 : 0, slow = 0, seen = 0, last = 0;
    const LEVELS = [{ px: 1.5, msaa: 4, taps: 28, shadow: 2048 }, { px: 1.25, msaa: 4, taps: 14, shadow: 1024 }, { px: .85, msaa: 2, taps: 10, shadow: 1024 }, { px: .62, msaa: 0, taps: 8, shadow: 512 }];
    const wanted = +new URLSearchParams(location.search).get('level'); if (wanted) level = Math.min(3, wanted);   // ?level=2 to try one
    let T = null, key = '';
    const target = (w, h, samples = 0, depth = false) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, samples, depthBuffer: depth, generateMipmaps: false });
    function targets(W, H) {
      const q = LEVELS[level], s = Math.min(devicePixelRatio || 1, q.px), w = W * s, h = H * s, now = [w | 0, h | 0, level].join();
      if (now === key) return; key = now; T?.forEach(t => t.dispose());
      T = [target(w, h, q.msaa, true), target(w / 4, h / 4), target(w / 4, h / 4), ...[4, 8, 16, 32, 64].map(n => target(w / n, h / n))];
      pDisc.uniforms.taps.value = q.taps;
    }
    function pace(now) {                                              // step down when frames stay slow
      const dt = now - last; last = now; if (dt > 250 || dt <= 0) return;
      seen++; if (dt > 30) slow++;
      if (seen < 90) return; if (slow > 54 && level < 3) { level++; lives.forEach(shadows); } seen = slow = 0;
    }

    const lives = [];
    const shadows = L => { const s = L.sun.shadow; s.mapSize.setScalar(LEVELS[level].shadow); s.map?.dispose(); s.map = null; };
    let pm;

    // Fetch what a slide needs, build its place, then hand the slide over.
    async function ready(L) {
      const o = wants[L.s.id]; if (!o) return;
      try {
        const names = Object.keys(o.models || {}), sets = Object.keys(o.maps || {});
        const [sky, models, maps] = await Promise.all([load(o.sky), Promise.all(names.map(n => load(o.models[n]))),
          Promise.all(sets.map(n => Promise.all(o.maps[n].map((f, i) => f && picture(f, i === 0)))))]);
        const world = L.world = new THREE.Scene(), place = L.place = new THREE.Group(); world.add(place);
        pm ||= new THREE.PMREMGenerator(renderer);
        world.environment = await once('light ' + o.sky, async () => { sky.mapping = THREE.EquirectangularReflectionMapping; return pm.fromEquirectangular(sky).texture; });
        world.environmentIntensity = o.level ?? 1; world.environmentRotation.y = o.turn || 0;
        const sun = L.sun = new THREE.DirectionalLight(lin(new THREE.Color(o.sun.color ?? 0xffffff)), o.sun.k ?? 3); place.add(sun, sun.target); sun.position.set(...o.sun.at);
        sun.castShadow = true; sun.shadow.bias = -.0004; sun.shadow.normalBias = .03; sun.shadow.radius = 4; shadows(L);
        L.lamp = new THREE.PointLight(lin(new THREE.Color(0xff9a4d)), 0, 0, 2); world.add(L.lamp);
        L.focus = { value: new THREE.Vector4(1, 2, -1, -2) };
        const got = Object.fromEntries(names.map((n, i) => [n, models[i].scene]));
        const tex = Object.fromEntries(sets.map((n, i) => [n, { map: maps[i][0], normalMap: maps[i][1], aoMap: maps[i][2], roughnessMap: maps[i][2] }]));
        const kit = { L, got, maps: tex, plain, load, picture, soft: m => soft(m, L.focus), mat: ({ color: c, emissive: e, ...p }, Kind = THREE.MeshStandardMaterial) => { for (const k in p) if (p[k] === undefined) delete p[k]; const m = new Kind(p); if (c != null) m.color.set(c).convertSRGBToLinear(); if (e != null) m.emissive.set(e).convertSRGBToLinear(); m.userData.real = true; return m; } };
        o.set?.(place, kit); place.traverse(m => { for (const x of m.material ? [m.material].flat() : []) { x.userData.real = true; if (!x.userData.sharp) soft(x, L.focus); } });
        for (const s of Object.values(got)) { if (!s.parent) world.add(s); s.traverse(m => { if (m.material) m.material.userData.real = true; }); }
        // Compile before showing, so the change does not stall the page.
        await renderer.compileAsync(world, cam);
        L.kit = kit; L.arrived = true;
      } catch (e) { console.warn('The realistic look for ' + L.s.id + ' did not load. Keeping the simple one.', e); }
    }

    let still = null, stillAt = 0;
    function change(L, scroll) {
      const o = wants[L.s.id]; L.arrived = false;
      try {
        for (const s of Object.values(L.kit.got)) if (s.parent === L.world) L.world.remove(s);
        o.dress(L.g, L.kit); plain(L.g);
      } catch (e) { console.error('dress ' + L.s.id, e); }
      L.world.add(L.g); L.real = true; L.fade = 0; lives.push(L); L.el.dataset.look = 'real';
      // Fade from a still of the simple look.
      const s = renderer.getDrawingBufferSize(V2()); still?.dispose(); still = new THREE.FramebufferTexture(s.x, s.y); renderer.copyFramebufferToTexture(still); stillAt = scroll;
    }

    return {
      ready,
      // Where the place stands this frame. It turns less than the subject, which sits on it like on a turntable.
      pose(L, k, tilt, sx, sy) {
        const o = wants[L.s.id], g = L.g, f = L.focus.value, a = o.focus || [4, 12], w = L.s.w, h = L.s.h;
        const low = Math.max(.03, Math.atan((g.position.y + (o.floor ?? -9) * g.scale.x) / 40) + .03);   // never look up through the floor
        L.pitch = Math.max(L.pitch, low + .01 - tilt[0]); g.rotation.x = Math.max(low, g.rotation.x);
        L.place.position.copy(g.position); L.place.scale.copy(g.scale);
        const yaw = Math.atan2(Math.sin(L.yaw), Math.cos(L.yaw)) * (o.swing ?? .12);
        L.place.rotation.set(g.rotation.x, tilt[1] + yaw + sx * .2, 0);
        f.set(D + a[0] * k, D + a[1] * k, D - (a[2] ?? 40) * k, D - (a[3] ?? 60) * k);
        const c = L.sun.shadow.camera, r = (o.sun.reach || Math.hypot(w, h) * .55) * k;
        if (Math.abs(c.right - r) > .01) { Object.assign(c, { left: -r, right: r, top: r, bottom: -r, near: .1, far: 90 }); c.updateProjectionMatrix(); }
      },
      // list: [{ L, k, rect, off }]. True if a slide covers the screen, so the older path can rest.
      covers: list => list.length === 1 && list[0].L.real && list[0].L.fade >= 1,
      swap(list, scroll) { for (const n of list) if (n.L.arrived) { change(n.L, scroll); return; } },
      draw(list, bg, W, H, dt, now, lamp, bright, scroll) {
        const real = list.filter(n => n.L.real && n.k > .002); if (!real.length) { last = now; return; }
        targets(W, H); pace(now);
        const clear = renderer.getClearColor(new THREE.Color()), auto = renderer.autoClear;
        if (still && real.some(n => n.L.fade < 1) && Math.abs(scroll - stillAt) < .01) { pShow.uniforms.T.value = still; renderer.autoClear = false; run(pShow, null); renderer.autoClear = auto; }
        for (const n of real) {
          const L = n.L, o = wants[L.s.id], px = (m, t, r = 1) => m.uniforms.px.value.set(r / t.width, r / t.height);
          L.fade = Math.min(1, L.fade + Math.max(dt, .016) / .7);
          L.lamp.position.copy(lamp); L.lamp.intensity = bright * (o.lamp ?? 14) * L.g.scale.x ** 2;
          o.tick?.(L, dt, now / 1000, T[0].height);
          renderer.setRenderTarget(T[0]); renderer.setClearColor(0, 0); renderer.autoClear = true; renderer.render(L.world, cam);
          pSoft.uniforms.T.value = T[0].texture; px(pSoft, T[0]); run(pSoft, T[1]);
          pDisc.uniforms.T.value = T[1].texture; const R = (o.blur ?? .02) * T[1].height; px(pDisc, T[1], R); run(pDisc, T[2]);
          pHot.uniforms.T.value = T[0].texture; pHot.uniforms.cut.value = (o.cut ?? 1.8) / (o.exposure || 1); px(pHot, T[0]); run(pHot, T[3]);
          for (let i = 4; i < 8; i++) { pDown.uniforms.T.value = T[i - 1].texture; px(pDown, T[i - 1]); run(pDown, T[i]); }
          renderer.autoClear = false;
          for (let i = 7; i > 3; i--) { pUp.uniforms.T.value = T[i].texture; px(pUp, T[i]); run(pUp, T[i - 1]); }
          const u = pEnd.uniforms, b = n.rect;
          u.T.value = T[0].texture; u.S.value = T[2].texture; u.B.value = T[3].texture; u.size.value.set(W, H); u.ground.value.copy(bg);
          u.r.value.set(0, b.left - n.off > W * .15 ? b.left : -1e5, b.top > H * .12 ? b.top : -1e5, b.bottom < H * .88 ? b.bottom : 1e5);
          u.exposure.value = o.exposure || 1; u.glow.value = o.glow ?? .045; u.tint.value = o.tint ?? .3; u.k.value = smooth(n.k) * smooth(L.fade);
          run(pEnd, null);
        }
        renderer.autoClear = auto; renderer.setClearColor(clear, 1);
      },
      get level() { return level; }
    };
  };
}
