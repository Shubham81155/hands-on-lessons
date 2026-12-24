/* Realistic parts shared by the scenes: fire, metal, burners, glass. */
{
  const { lerp } = Deck;
  const N = Math.random;
  const some = x => Math.floor(x + N());          // x events on average, as a whole number

  /* Fire: a pool of camera-facing sheets. Each one is shaped and eroded by moving noise in the
     shader and coloured by temperature, so no two look alike. Kinds: 0 flame, 1 smoke, 2 ember, 3 gas flame, 4 cold mist. */
  class Fire {
    constructor(g, n = 420) {
      this.n = n; this.next = 0; this.heat = 0;
      this.p = Array.from({ length: n }, () => ({ age: 1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, kind: 0, seed: 0 }));
      const quad = new THREE.PlaneGeometry(2, 2), geo = new THREE.InstancedBufferGeometry();
      geo.index = quad.index; geo.setAttribute('position', quad.attributes.position); geo.instanceCount = n;
      this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
      this.info = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
      geo.setAttribute('at', this.at); geo.setAttribute('info', this.info);
      this.mat = new THREE.ShaderMaterial({
        uniforms: { t: { value: 0 } }, transparent: true, depthWrite: false,
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        vertexShader: `
          attribute vec4 at; attribute vec3 info; varying vec2 u; varying vec3 k;
          void main(){
            u = position.xy; k = info;
            vec4 p = modelViewMatrix * vec4(at.xyz, 1.);
            float s = at.w * length(modelViewMatrix[0].xyz);
            bool flame = info.y < .5 || abs(info.y - 3.) < .5;
            p.xy += vec2(position.x, flame ? position.y * 1.7 + 1.1 : position.y) * s;
            gl_Position = info.x >= 1. ? vec4(2., 2., 2., 1.) : projectionMatrix * p;
          }`,
        fragmentShader: `
          uniform float t; varying vec2 u; varying vec3 k;
          float h(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
          float v(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
            return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
          float fbm(vec2 p){ return .55 * v(p) + .29 * v(p * 2.1 + 7.) + .16 * v(p * 4.3 + 3.); }
          void main(){
            float age = k.x, kind = k.y, s = k.z;
            if (kind > .5 && kind < 1.5 || kind > 3.5) {                 // smoke, mist
              float n = fbm(u * 1.5 + s + vec2(0., -t * .35));
              float a = smoothstep(1., .15, length(u) + (n - .5) * .9) * smoothstep(0., .2, age) * (1. - age);
              vec3 c = kind > 3.5 ? vec3(.72, .9, 1.) : vec3(.13, .115, .11);
              a *= kind > 3.5 ? .34 : .3;
              gl_FragColor = vec4(c * a, a); return;
            }
            if (kind > 1.5 && kind < 2.5) {                              // ember
              float d = length(u), a = smoothstep(1., 0., d); a = a * a * a + smoothstep(.35, .15, d);
              a *= (1. - age) * (.6 + .4 * sin(t * 30. + s * 9.));
              gl_FragColor = vec4(vec3(1., .5, .12) * a * 1.5, a * .3); return;
            }
            float y = u.y * .5 + .5;                                     // 0 at the root, 1 at the tip
            float n = fbm(vec2(u.x * 1.5 + s, u.y * 1.25 - t * 2.6 + s * 3.));
            float n2 = fbm(vec2(u.x * 3. - s, u.y * 2.2 - t * 4.2));
            float x = u.x + (n - .5) * 1.5 * y;
            float wide = .62 * pow(max(y, .001), .32) * pow(max(1. - y, 0.), .75) * 1.65;
            float body = 1. - abs(x) / max(wide, .001);
            float a = smoothstep(0., .55, body - (n2 * .95 + .1) * (y * .75 + age * .9));
            a *= smoothstep(0., .1, y) * smoothstep(0., .08, age) * smoothstep(1., .55, age);
            float hot = clamp(a * (1.25 - y * .75 - age * .45), 0., 1.);
            vec3 c = mix(vec3(.62, .07, .01), vec3(1., .36, .03), smoothstep(.05, .4, hot));
            c = mix(c, vec3(1., .74, .22), smoothstep(.35, .7, hot));
            c = mix(c, vec3(1., .97, .78), smoothstep(.7, 1., hot));
            if (kind > 2.5) c = mix(vec3(.12, .34, 1.), c, smoothstep(.12, .5, y + (n - .5) * .3));
            gl_FragColor = vec4(c * a * 1.12, a * .72);
          }`
      });
      this.mesh = new THREE.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; g.add(this.mesh);
      this.g = g; this.mid = new THREE.Vector3();
    }
    emit(kind, x, y, z, size, life, vx = 0, vy = 0, vz = 0) {
      const p = this.p[this.next]; this.next = (this.next + 1) % this.n;
      Object.assign(p, { kind, x, y, z, size, life, vx, vy, vz, age: 0, seed: N() * 60 });
      if (kind === 0 || kind === 3) { this.heat += size * .05; this.mid.lerp({ x, y: y + size, z }, .08); }
    }
    // A lick of flame with the smoke and sparks that belong to it.
    flame(x, y, z, size, gas) {
      this.emit(gas ? 3 : 0, x, y, z, size * (.7 + N() * .6), .45 + N() * .45, (N() - .5) * .4, size * (.7 + N() * .8), (N() - .5) * .4);
      if (!gas && N() < .1) this.emit(1, x, y + size * 1.8, z + .45, size * 1.1, 1.6 + N(), (N() - .5) * .5, 1.5 + N(), 0);
      if (N() < (gas ? .01 : .12)) this.emit(2, x, y + size * .5, z + .1, .05 + N() * .05, .8 + N() * 1.1, (N() - .5) * 2.4, 2 + N() * 3, (N() - .5) * 2);
    }
    step(dt, t) {
      this.mat.uniforms.t.value = t;
      this.p.forEach((p, i) => {
        if (p.age < 1) {
          p.age += dt / p.life;
          if (p.kind === 2) { p.vx += (N() - .5) * 26 * dt; p.vz += (N() - .5) * 20 * dt; }
          if (p.kind === 1 || p.kind === 4) p.size += dt * .7;
          p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
        }
        this.at.setXYZW(i, p.x, p.y, p.z, p.size); this.info.setXYZ(i, Math.min(1, p.age), p.kind, p.seed);
      });
      this.at.needsUpdate = this.info.needsUpdate = true;
      this.heat *= Math.exp(-dt * 4);
      if (this.heat > .02) Deck.lamp(this.g, this.mid, Math.min(2.4, this.heat) * (.85 + .15 * Math.sin(t * 23) + .1 * Math.sin(t * 41)));
    }
  }

  const metal = (color, rough = .3) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, envMap: Deck.env, envMapIntensity: 1.5 });
  const paint = (color, rough = .32) => new THREE.MeshStandardMaterial({ color, metalness: .15, roughness: rough, envMap: Deck.env, envMapIntensity: .8 });
  // Mesh with shadows, placed and added.
  function part(g, geo, mat, x = 0, y = 0, z = 0) {
    const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  }
  const rod = (r, l, seg = 40) => new THREE.CylinderGeometry(r, r, l, seg);
  // Turned ring: inner and outer radius, width w along y, small bevels.
  function ring(a, b, w, seg = 96) {
    const e = Math.min(.05, w / 5), h = w / 2, pts = [[a, -h + e], [a + e, -h], [b - e, -h], [b, -h + e], [b, h - e], [b - e, h], [a + e, h], [a, h - e], [a, -h + e]];
    return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg);
  }
  // Glass that is clear face-on and bright at its edges.
  const glassMat = () => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 n,v;void main(){vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=normalize(-p.xyz);gl_Position=projectionMatrix*p;}',
    fragmentShader: `varying vec3 n,v;void main(){vec3 m=normalize(n);if(m.z<0.)m=-m;float k=1.-abs(dot(m,normalize(v)));
      float s=smoothstep(.965,.985,dot(m,normalize(vec3(-.35,.62,.7))))*.35+smoothstep(.93,.95,dot(m,normalize(vec3(.6,.35,.7))))*.08;
      gl_FragColor=vec4(1.,1.,1.,.03+.65*pow(k,3.5)+s);}`
  });
  // Cast-iron ring burner with a brass feed pipe. burn(fire, dt, power 0..1) lights its ports.
  function burner(g, x, y, z, r, tall = 1) {
    const b = new THREE.Group(); b.position.set(x, y, z); g.add(b);
    const iron = metal(0x3c3a3a, .55), brass = metal(0xd9a441, .25);
    const t = part(b, new THREE.TorusGeometry(r, .15, 14, 64), iron); t.rotation.x = Math.PI / 2;
    part(b, rod(r * .45, .16), iron, 0, 0, 0);
    for (const a of [0, 1, 2]) { const s = part(b, new THREE.BoxGeometry(r * 2, .1, .14), iron); s.rotation.y = a * Math.PI / 3; }
    part(b, rod(.12, .5), brass, 0, -.28, 0);
    for (let i = 0; i < 24; i++) part(b, rod(.045, .06, 8), brass, Math.cos(i / 24 * 6.283) * r, .15, Math.sin(i / 24 * 6.283) * r);
    b.burn = (fire, dt, power) => {
      for (let i = some(dt * 95 * power * r); i--;) {
        const a = N() * 6.283, q = N() < .8 ? r : r * .4;
        fire.flame(b.position.x + Math.cos(a) * q, b.position.y + .1, b.position.z + Math.sin(a) * q, tall * lerp(.3, .55, power), true);
      }
    };
    return b;
  }
  Object.assign(Deck, { Fire, metal, paint, part, rod, ring, glassMat, burner, some });
}

/* Planet maps are pictures, because drawing them from noise froze the page for seconds. Deck.planet(name, w, h, wrap)
   returns a texture at once and fills it when js/<name>.js has arrived. */
Deck.maps = {};
Deck.planet = (name, w, h, wrap = THREE.RepeatWrapping) => {
  const rt = new THREE.WebGLRenderTarget(w, h, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: wrap, wrapT: wrap, depthBuffer: false, anisotropy: 8 });
  const tag = document.createElement('script'); tag.src = 'js/' + name + '.js';
  tag.onload = () => {
    const img = new Image(); img.src = Deck.maps[name]; delete Deck.maps[name];
    img.decode().then(() => {
      const t = new THREE.Texture(img); t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; t.needsUpdate = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ blending: THREE.NoBlending, depthTest: false, uniforms: { t: { value: t } },
        vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
        fragmentShader: 'uniform sampler2D t; varying vec2 u; void main(){ float y = clamp(u.y, .0005, .9995) * .5; gl_FragColor = vec4(texture2D(t, vec2(u.x, y + .5)).rgb, texture2D(t, vec2(u.x, y)).r); }' }));
      m.frustumCulled = false; const s = new THREE.Scene(), r = Deck.renderer; s.add(m);
      r.setRenderTarget(rt); r.render(s, new THREE.Camera()); r.setRenderTarget(null); m.geometry.dispose(); m.material.dispose(); t.dispose();
    });
  };
  document.head.append(tag); return rt.texture;
};
