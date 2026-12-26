/* Shared by the realistic slides: real materials for a slide's own parts, and the rooms they stand in. See stage.js.
   Deck.room(id, name, { floor, ...options })   floor: height the experiment stands at, in scene units. Options as in Deck.real. */
{
  const SETS = {
    oak: ['oak.jpg', 'oak-n.jpg', 'oak-arm.jpg'], plaster: [null, 'plaster-n.jpg'], brick: ['brick.jpg', 'brick-n.jpg', 'brick-arm.jpg'], boards: ['boards.jpg', 'boards-n.jpg', 'boards-arm.jpg'], tile: ['tiles.jpg', 'tiles-n.jpg', 'tiles-arm.jpg'],
    asphalt: ['asphalt.jpg', 'asphalt-n.jpg', 'asphalt-arm.jpg'], sand: ['sand.jpg', 'sand-n.jpg', 'sand-arm.jpg'], grass: ['grass.jpg', 'grass-n.jpg', 'grass-arm.jpg'],
    concrete: ['concrete.jpg', 'concrete-n.jpg', 'concrete-arm.jpg'], parquet: ['parquet.jpg', 'parquet-n.jpg', 'parquet-arm.jpg']
  };
  const ROOMS = {
    classroom: { maps: ['oak', 'plaster'], sky: 'studio.hdr' }, study: { maps: ['oak'], sky: 'studio.hdr' }, workshop: { maps: ['oak', 'brick'], sky: 'studio.hdr', level: .7 },
    lab: { maps: ['tile', 'plaster'], sky: 'studio.hdr' }, clocks: { maps: ['oak'], sky: 'studio.hdr' }, kitchen: { maps: ['oak', 'tile'], sky: 'studio.hdr', top: -4.12 }, dining: { maps: ['parquet', 'oak'], sky: 'studio.hdr' },
    rink: { maps: [], sky: 'hangar.hdr' }, circuit: { maps: ['grass', 'asphalt'], sky: 'day.hdr', dome: true }, desert: { maps: ['sand'], sky: 'desert.hdr', dome: true }, pad: { maps: ['concrete'], sky: 'night.hdr', dome: true },
    hall: { maps: ['concrete'], sky: 'hangar.hdr', top: -1.42 }, dusk: { maps: [], sky: 'dusk.hdr', dome: true, empty: true }, space: { maps: [], sky: 'studio.hdr', dome: true, empty: true, painted: true }
  };
  // What each named part of a room is made of.
  const stuff = (m, S) => ({
    oak: () => m({ ...S.oak, roughness: 1.15, specularIntensity: .25 }, THREE.MeshPhysicalMaterial), walnut: () => m({ ...S.oak, color: 0x8a5a3a, roughness: 1.1, specularIntensity: .25 }, THREE.MeshPhysicalMaterial), ply: () => m({ ...S.oak, color: 0xe8cfa8, roughness: .9 }), parquet: () => m({ ...S.parquet, roughness: .8 }),
    plaster: () => m({ ...S.plaster, color: 0xd9d0b8, roughness: .95 }), white2: () => m({ ...S.plaster, color: 0xc9d4d8, roughness: .9 }), brick: () => m({ ...S.brick, color: 0xd8c8bc }), tile: () => m({ ...S.tile, color: 0xb9d6da, roughness: .5 }),
    paper2: () => m({ color: 0x4d5f58, roughness: .95 }), floor: () => m({ color: 0x5a4632, roughness: .9 }), bench: () => m({ color: 0x3a4248, roughness: .62, specularIntensity: .3 }, THREE.MeshPhysicalMaterial), green: () => m({ color: 0x5d7a68, roughness: .6 }), board: () => m({ color: 0x23463a, roughness: .85 }),
    ice: () => m({ color: 0xc4dcea, roughness: .28 }), asphalt: () => m({ ...S.asphalt, roughness: 1 }), sand: () => m({ ...S.sand, roughness: 1 }), grass: () => m({ ...S.grass, color: 0xc4e0a8, roughness: 1 }), concrete: () => m({ ...S.concrete, color: 0xb4b7bb, roughness: .9 }),
    stand: () => m({ color: 0x2c3b52, roughness: .8 }), coat1: () => m({ color: 0xa8434a, roughness: 1 }), coat2: () => m({ color: 0x3f69a5, roughness: 1 }), coat3: () => m({ color: 0x4b7d67, roughness: 1 }), coat4: () => m({ color: 0x34404f, roughness: 1 }), skin: () => m({ color: 0xd6a583, roughness: .9 }), skin2: () => m({ color: 0x8a5a3d, roughness: .9 }),
    lamp: () => m({ color: 0x222222, emissive: 0xf4faff, emissiveIntensity: 6 }), lamp2: () => m({ color: 0x222222, emissive: 0xffb347, emissiveIntensity: 5 }), lit: () => m({ color: 0x14100a, emissive: 0xffcf8a, emissiveIntensity: 1.6 }), grey: () => m({ color: 0x4a5160, roughness: .8 }), glassy: () => m({ color: 0x18222c, roughness: .1 }),
    clad: () => m({ color: 0x55606c, metalness: .5, roughness: .5 }), yellow: () => m({ color: 0xe9b91c, roughness: .6 }), black: () => m({ color: 0x17181a, roughness: .7 }), frame: () => m({ color: 0x24282e, roughness: .5 }), window: () => m({ color: 0x0c1218, roughness: .2, emissive: 0x7fb0c8, emissiveIntensity: .5 }),
    person: () => m({ color: 0x31465f, roughness: 1 }), person2: () => m({ color: 0xd8dde3, roughness: 1 }), person3: () => m({ color: 0xd06a2a, roughness: 1 }),
    white: () => m({ color: 0xeae6da, roughness: .5 }), paper: () => m({ color: 0xf2ecd9, roughness: .95 }), gold: () => m({ color: 0xd9a93a, roughness: .5 }), red: () => m({ color: 0xb0382c, roughness: .45 }), blue: () => m({ color: 0x2f64a0, roughness: .45 }), rug: () => m({ color: 0x6e3034, roughness: 1 }),
    book1: () => m({ color: 0x8c3a33, roughness: .75 }), book2: () => m({ color: 0x2f4f6e, roughness: .75 }), book3: () => m({ color: 0x4b6a4a, roughness: .75 }), book4: () => m({ color: 0xc2a878, roughness: .8 }),
    steel: () => m({ color: 0xc4c9d0, metalness: 1, roughness: .32 }), brass: () => m({ color: 0xd9a74e, metalness: 1, roughness: .35 }), dark: () => m({ color: 0x2c2d30, metalness: .7, roughness: .5 }),
    iron: () => m({ color: 0x2a2b2e, metalness: .8, roughness: .5 }), cloth: () => m({ color: 0xb8553a, roughness: 1 }), lentil: () => m({ color: 0xa8481e, roughness: .9 }), pasta: () => m({ color: 0xe0b45a, roughness: .8 }), rice: () => m({ color: 0xe9e0cc, roughness: .9 }), bean: () => m({ color: 0x5d2a22, roughness: .6 }),
    glass: () => m({ color: 0xffffff, transparent: true, opacity: .16, roughness: .05, depthWrite: false }), day: () => m({ color: 0x20303c, emissive: 0xc4dcf0, emissiveIntensity: 1.1 })
  });

  /* Real materials on the slide's own parts, changed in place because the experiments keep hold of them. Colours are turned
     into linear light in the shader, so a colour set while running still looks as it was meant to. New parts are picked up too. */
  const seen = new WeakSet(), GRAIN = `
    float gh(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
    float gn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
  function finish(root, o = {}) {
    root.traverse(q => {
      for (const m of q.material ? [q.material].flat() : []) {
        if (seen.has(m) || m.userData.real) continue; seen.add(m); if (m.isShaderMaterial) continue;       // plain() turns those
        m.userData.real = true; m.envMap = null; if ('envMapIntensity' in m) m.envMapIntensity = 1;
        for (const t of [m.map, m.emissiveMap]) if (t && t.colorSpace !== THREE.SRGBColorSpace) { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; }
        const was = Object.hasOwn(m, 'onBeforeCompile') ? m.onBeforeCompile : null, key = Object.hasOwn(m, 'customProgramCacheKey') ? m.customProgramCacheKey() : was ? was.toString() : '', worn = m.isMeshStandardMaterial && !m.transparent && !o.clean;
        if (m.isMeshStandardMaterial && m.metalness < .5) m.roughness = Math.max(.26, m.roughness);
        m.onBeforeCompile = (s, r) => {
          was?.call(m, s, r);
          s.fragmentShader = s.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( pow( max( diffuse, 0. ), vec3( 2.2 ) ), opacity );').replace('vec3 totalEmissiveRadiance = emissive;', 'vec3 totalEmissiveRadiance = pow( max( emissive, 0. ), vec3( 2.2 ) );')
            .replace('#include <color_fragment>', THREE.ShaderChunk.color_fragment.replace('diffuseColor *= vColor;', 'diffuseColor *= vec4( pow( max( vColor.rgb, 0. ), vec3( 2.2 ) ), vColor.a );'));
          if (!worn) return;
          s.vertexShader = 'varying vec3 grainAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ngrainAt = position;');
          s.fragmentShader = 'varying vec3 grainAt;' + GRAIN + '\n' + s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n{ float g = gn(grainAt * 3.) * .6 + gn(grainAt * 11.) * .4; roughnessFactor = clamp(roughnessFactor * (.9 + .22 * g), .04, 1.); }');
        };
        m.customProgramCacheKey = () => 'finish' + worn + key; m.needsUpdate = true;
      }
      if (q.isMesh && o.shadows !== false && !q.material.transparent && q.material.isMeshStandardMaterial) q.receiveShadow = true;
    });
  }
  Deck.finish = finish;
  // Deep space: nearly black, with a faint band of far stars.
  let far; const deep = () => {
    if (far) return far; const c = document.createElement('canvas'), W = c.width = 2048, H = c.height = 1024, q = c.getContext('2d'), N = Math.random; q.fillStyle = '#070b16'; q.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { const x = N() * W, y = H * (.5 + .2 * Math.sin(x / W * 6.283 + 1)) + (N() + N() - 1) * 170, r = 40 + N() * 110, g = q.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, N() < .5 ? 'rgba(70,86,140,.075)' : 'rgba(120,92,120,.06)'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(x - r, y - r, 2 * r, 2 * r); }
    for (let i = 0; i < 2600; i++) { q.fillStyle = `rgba(225,234,255,${N() ** 3 * .8})`; const z = .6 + N() * .8; q.fillRect(N() * W, N() * H, z, z); }
    far = new THREE.CanvasTexture(c); far.colorSpace = THREE.SRGBColorSpace; far.anisotropy = 8; return far;
  };
  // Atoms: small glossy beads, smoother than the simple ones.
  const beads = (g, kit) => g.traverse(q => {
    if (!q.isInstancedMesh || !q.material.isMeshLambertMaterial) return; const r = q.geometry.parameters.radius;
    q.geometry = new THREE.SphereGeometry(r, 24, 16); q.material = new THREE.MeshPhysicalMaterial({ roughness: .34, clearcoat: .7, clearcoatRoughness: .12 }); q.castShadow = q.receiveShadow = true;
  });
  Deck.room = (id, name, { floor = 0, scale = 1, shift = 0, back = 0, dress, set, tick, paint, hide = [], ...o } = {}) => {
    const R = ROOMS[name]; let n = 0;
    Deck.real?.(id, {
      sky: R.sky, turn: 2.2, level: R.level ?? .8, exposure: 1, tint: .3, focus: [4, 11], swing: .1, floor: R.empty ? -9 : floor, sun: { at: [-9, 13, 10], color: 0xfff0dc, k: 2.4 }, ...o,
      models: { ...(R.empty ? {} : { room: (R.file || name) + '.glb' }), ...o.models }, maps: { ...Object.fromEntries(R.maps.map(k => [k, SETS[k]])), ...o.maps },
      set(place, kit) {
        if (R.dome) (R.painted ? Promise.resolve(deep()) : kit.load(o.sky || R.sky)).then(t => {                      // the photographed sky itself, far behind
          const d = kit.L.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32).scale(-1, 1, 1), kit.mat({ map: t, color: 0xffffff }, THREE.MeshBasicMaterial)); d.material.color.setScalar(o.sky_ ?? 1); d.rotation.y = o.look || 0; kit.soft(d.material); d.frustumCulled = d.material.depthWrite = false; d.renderOrder = -10; place.add(d);
        });
        if (R.empty) return set?.(place, kit);
        const make = stuff(kit.mat, kit.maps), M = {}, room = kit.got.room = kit.got.room.clone();
        room.traverse(q => {
          if (!q.isMesh) return; const k = q.material.name; if (hide.includes(k)) q.visible = false; if (make[k]) q.material = M[k] ??= paint?.[k] ? kit.mat({ roughness: .9, ...paint[k] }) : make[k](); else { q.material = q.material.clone(); q.material.name = k; }
          q.receiveShadow = true; q.castShadow = !['glass', 'day', 'plaster', 'white2', 'paper2'].includes(k);
        });
        room.scale.setScalar(scale); room.position.set(shift, floor - (R.top || 0) * scale, back); place.add(room); set?.(place, kit);
      },
      dress(g, kit) { beads(g, kit); dress?.(g, kit); finish(g, o); },
      tick(L, dt, t, tall) { if (L.dome) { L.dome.scale.setScalar(70 / L.g.scale.x); L.dome.position.y = o.horizon ?? 0; } if (n++ % 20 === 0) finish(L.g, o); tick?.(L, dt, t, tall); }
    });
  };
}
