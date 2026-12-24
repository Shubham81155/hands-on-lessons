/* The place behind each scene, shared by both lessons. Loaded after core.js; the pictures are in scenery.js.
     Deck.place('id id', { at, light, tint, paint(c, rnd) })
       at     where the horizon sits, as a fraction of the scene area's height
       light  optional brightness, 1 if left out
       tint   optional, how much of the ground colour the picture takes on, .42 if left out
       paint  draws on a 2200 x 1200 canvas: horizon at y = 650, scene centred on x = 1150. rnd() repeats on every visit
   The picture is softened, takes on the slide's ground colour as its lighting, and is held back outside the scene
   area so that text stays readable. A slide without a place keeps the plain ground colour. */
{
  const W0 = 2200, H0 = 1200, X0 = 1150, Y0 = 650, art = {};
  Deck.place = (ids, p) => { for (const id of ids.split(' ')) art[id] = p; };      // slides given together share one picture

  // Brushes for scenery.js
  const wash = (c, y0, y1, ...cols) => { const g = c.createLinearGradient(0, y0, 0, y1); cols.forEach((k, i) => g.addColorStop(i / (cols.length - 1), k)); c.fillStyle = g; c.fillRect(0, y0, W0, y1 - y0); };
  const glow = (c, x, y, r, rgb, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${rgb},${a})`); g.addColorStop(.35, `rgba(${rgb},${a * .35})`); g.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
  const box = (c, x, y, w, h, col, r = 0) => { c.fillStyle = col; c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.fill(); };
  const dot = (c, x, y, rx, col, ry = rx) => { c.fillStyle = col; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 7); c.fill(); };
  const lines = (c, col, w, ...ls) => { c.strokeStyle = col; c.lineWidth = w; for (const l of ls) { c.beginPath(); for (let i = 0; i < l.length; i += 2) c.lineTo(l[i], l[i + 1]); c.stroke(); } };
  // A lecture room: both lessons open and close in it.
  const classroom = {
    at: .8, light: 1.15,
    paint(c, rnd) {
      wash(c, 0, 650, '#a9a58f', '#c6bfa4', '#b3aa8d'); box(c, 0, 520, 2200, 130, '#7d6a50'); box(c, 0, 512, 2200, 10, '#5d4c38');
      for (const x of [500, 1000, 1500, 2000]) { glow(c, x + 110, 20, 330, '255,248,222', .5); box(c, x, 6, 220, 22, '#fffbe8', 4); }
      box(c, 560, 110, 1190, 400, '#6e4a2c', 6); const g = c.createLinearGradient(560, 110, 1750, 510); g.addColorStop(0, '#2f5747'); g.addColorStop(1, '#21433a'); c.fillStyle = g; c.fillRect(576, 126, 1158, 368); box(c, 560, 506, 1190, 14, '#8a613c', 3);
      c.globalAlpha = .55; for (let i = 0; i < 9; i++) { const x = 605 + (i % 3) * 30, y = 165 + i * 34; lines(c, '#dfe8dc', 5, [x, y, x + 50, y - 6, x + 90, y + 5, x + 130 + rnd() * 60, y]); }
      lines(c, '#dfe8dc', 5, [1520, 440, 1520, 200], [1500, 420, 1705, 420], [1522, 415, 1560, 330, 1610, 260, 1690, 225]); c.globalAlpha = 1;
      for (const [x, k] of [[1000, '#fff'], [1050, '#f0d36b'], [1090, '#fff']]) box(c, x, 499, 34, 8, k, 3);
      box(c, 60, 90, 330, 400, '#e6dfca', 5); const sky = c.createLinearGradient(0, 100, 0, 480); sky.addColorStop(0, '#6fa0cf'); sky.addColorStop(1, '#cfe2ea'); c.fillStyle = sky; c.fillRect(76, 106, 298, 368); dot(c, 150, 480, 90, '#5d8755', 70); dot(c, 300, 480, 100, '#4c7648', 95); box(c, 60, 474, 330, 60, '#b3aa8d'); box(c, 218, 100, 14, 380, '#e6dfca'); box(c, 70, 280, 310, 12, '#e6dfca'); box(c, 48, 478, 354, 16, '#efe8d4', 3);
      dot(c, 470, 170, 48, '#3a3630'); dot(c, 470, 170, 41, '#f5f1e2'); lines(c, '#26231f', 6, [470, 170, 470, 140], [470, 170, 494, 182]);
      box(c, 1810, 150, 190, 250, '#e9e2cc', 3); for (let r = 0; r < 6; r++) for (let k = 0; k < 8; k++) if (r < 3 || k > 1) box(c, 1822 + k * 21, 172 + r * 34, 17, 28, ['#c9705c', '#5f8fb5', '#d9b45c', '#6f9c6d'][(k + r) % 4], 2);
      box(c, 2040, 130, 200, 520, '#6e4a2c', 4);
      wash(c, 650, 1200, '#8f6f4c', '#6d5236', '#3f2f20'); c.fillStyle = 'rgba(40,24,12,.35)'; c.fillRect(0, 646, 2200, 12); for (let i = 0; i < 40; i++) { c.fillStyle = 'rgba(40,24,12,.2)'; c.fillRect(0, 660 + i * i * .5 + i * 6, 2200, 2); }
      box(c, 1790, 470, 150, 200, '#7c5433', 5); box(c, 1776, 456, 178, 20, '#8f643e', 4);
      for (let x = 20; x < 2200; x += 300) { box(c, x, 742, 230, 20, '#a97b4c', 5); box(c, x + 14, 762, 9, 130, '#4a4d52'); box(c, x + 207, 762, 9, 130, '#4a4d52'); box(c, x + 62, 800, 106, 74, '#46688a', 12); }
    }
  };
  Deck.art = { wash, glow, box, dot, lines, classroom };

  function picture(p) {
    const make = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const [big, c] = make(W0 / 2, H0 / 2); let s = 7; c.scale(.5, .5);      // half size is plenty, it ends up soft
    p.paint(c, () => (s = s * 16807 % 2147483647) / 2147483647);
    // Shrinking in steps and stretching again softens the picture in every browser.
    const soft = [4, 7, 4, 2].reduce((from, k) => { const [to, b] = make(Math.round(W0 / k), Math.round(H0 / k)); b.imageSmoothingQuality = 'high'; b.drawImage(from, 0, 0, to.width, to.height); return to; }, big);
    const t = new THREE.CanvasTexture(soft); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t;
  }

  // Soft shadow under something that stands on the ground of its place.
  let dark;
  Deck.shade = (g, w, d, x, y, z, k) => {
    if (!dark) { const c = document.createElement('canvas'), b = c.getContext('2d'); c.width = c.height = 128; const f = b.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, 'rgba(0,0,0,1)'); f.addColorStop(.62, 'rgba(0,0,0,.8)'); f.addColorStop(1, 'rgba(0,0,0,0)'); b.fillStyle = f; b.fillRect(0, 0, 128, 128); dark = new THREE.CanvasTexture(c); }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dark, transparent: true, opacity: k, depthWrite: false }));
    m.position.set(x, y, z); m.renderOrder = -1; g.add(m); return m;
  };

  Deck.places = world => {
    const none = new THREE.DataTexture(new Uint8Array(4), 1, 1), v4 = () => new THREE.Vector4(); none.needsUpdate = true;
    const u = { ground: { value: new THREE.Color() }, size: { value: new THREE.Vector2() }, A: { value: none }, B: { value: none }, ra: { value: v4() }, rb: { value: v4() }, tint: { value: new THREE.Vector2() }, ma: { value: v4() }, mb: { value: v4() } };
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
      uniforms: u, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 q;void main(){q=vec2(position.x+1.,1.-position.y)*.5;gl_Position=vec4(position.xy,0.,1.);}',
      // r: middle of the scene area, then its left, top and bottom where text lies beyond them, in pixels. m: horizon in pixels, sideways shift in pixels, strength, brightness.
      fragmentShader: `varying vec2 q;uniform vec3 ground;uniform vec4 ma,mb;uniform vec2 tint;uniform vec2 size;uniform vec4 ra,rb;uniform sampler2D A,B;
        vec3 place(sampler2D T,vec4 r,vec4 m,float dye,vec3 base){
          vec2 p=q*size;float k=max(size.x/1600.,size.y/900.);
          vec2 uv=(vec2(${X0}.,${Y0}.)+(p-vec2(r.x+m.y,m.x))/k)/vec2(${W0}.,${H0}.);
          vec3 c=texture2D(T,vec2(uv.x,1.-uv.y)).rgb,hue=ground/max(max(ground.r,ground.g),max(ground.b,.01));
          c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,.85)*mix(vec3(1.),hue*1.2,dye)*.62*m.w;
          float away=smoothstep(-200.,0.,max(r.y-p.x,max(r.z-p.y,p.y-r.w)));
          vec3 quiet=mix(ground,c,.42);float l=dot(quiet,vec3(.2126,.7152,.0722));quiet*=min(1.,.32/max(l,.001));
          return mix(c,quiet,away)-base;}
        void main(){vec3 c=ground;
          if(ma.z>0.)c+=place(A,ra,ma,tint.x,ground)*ma.z;
          if(mb.z>0.)c+=place(B,rb,mb,tint.y,ground)*mb.z;
          c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.;
          gl_FragColor=vec4(c,1.);}`
    }));
    mesh.frustumCulled = false; mesh.renderOrder = -1000; mesh.visible = false; world.add(mesh);
    const ready = id => { const p = art[id]; if (p && !p.map) p.map = picture(p); return p; };
    return {
      ready,
      draw(near, bg, W, H, sx, sy) {
        const list = near.filter(n => art[n.id] && n.k > .001); mesh.visible = list.length > 0;
        u.ground.value.copy(bg); u.size.value.set(W, H);
        [[u.A, u.ra, u.ma], [u.B, u.rb, u.mb]].forEach(([T, r, m], i) => {
          const n = list[i]; if (!n) { m.value.z = 0; T.value = none; return; }
          const p = ready(n.id), b = n.rect; T.value = p.map; u.tint.value.setComponent(i, p.tint ?? .42);
          r.value.set(b.left + b.width / 2, b.left - n.off > W * .15 ? b.left : -1e5, b.top > H * .12 ? b.top : -1e5, b.bottom < H * .88 ? b.bottom : 1e5); m.value.set(b.top + b.height * p.at + sy * 14, sx * -36, n.k, p.light || 1);
        });
      }
    };
  };
}
