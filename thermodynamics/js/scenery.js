/* Pictures behind the thermodynamics scenes. See places.js: 2200 x 1200, horizon at y = 650, scene centred on x = 1150. */
{
  const { wash, glow, box, dot, lines } = Deck.art;

  // A terraced street on a snowy night
  Deck.place('house', {
    at: .66, light: 1.6,
    paint(c, rnd) {
      wash(c, 0, 660, '#0b1630', '#16274b', '#2f466f');
      for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(225,235,255,${.15 + rnd() * .5})`; c.beginPath(); c.arc(rnd() * 2200, rnd() * 430, 1.2 + rnd() * 2, 0, 7); c.fill(); }
      glow(c, 620, 130, 260, '190,210,255', .35); c.fillStyle = '#dfe8fb'; c.beginPath(); c.arc(620, 130, 38, 0, 7); c.fill();
      c.fillStyle = '#263b61'; c.beginPath(); c.moveTo(0, 650); for (let x = 0; x <= 2200; x += 20) c.lineTo(x, 500 + 40 * Math.sin(x / 190) + 24 * Math.sin(x / 83)); c.lineTo(2200, 650); c.fill();
      for (let x = -40, i = 0; x < 2200; i++) {                   // the terrace across the road
        const w = 190 + rnd() * 50, top = 415 + rnd() * 40, wall = ['#3a2c3c', '#33303f', '#42303a', '#2e3448'][i % 4];
        c.fillStyle = wall; c.fillRect(x, top, w, 260);
        c.fillStyle = wall; c.fillRect(x + w * .68, top - 118, 34, 80); c.fillStyle = '#c3d3ee'; c.fillRect(x + w * .68 - 4, top - 124, 42, 11);
        c.fillStyle = '#8ea5cd'; c.beginPath(); c.moveTo(x - 9, top + 6); c.lineTo(x + 22, top - 74); c.lineTo(x + w - 22, top - 74); c.lineTo(x + w + 9, top + 6); c.fill();
        c.fillStyle = '#c3d3ee'; c.fillRect(x - 9, top, w + 18, 10);
        for (const [a, b] of [[.13, 34], [.6, 34], [.6, 134]]) {
          const lit = rnd() < .62, X = x + w * a, Y = top + b;
          if (lit) glow(c, X + 25, Y + 30, 90, '255,178,84', .3);
          c.fillStyle = lit ? ['#ffc873', '#f7ae58', '#ffd997'][rnd() * 3 | 0] : '#1c2742'; c.fillRect(X, Y, 50, 60);
          c.fillStyle = '#2a2433'; c.fillRect(X + 23, Y, 4, 60); c.fillRect(X, Y + 28, 50, 4); c.fillStyle = '#c3d3ee'; c.fillRect(X - 4, Y + 60, 58, 7);
        }
        c.fillStyle = ['#7a2f34', '#2c5a55', '#345080', '#6b5230'][rnd() * 4 | 0]; c.fillRect(x + w * .15, top + 142, 44, 100);
        x += w;
      }
      wash(c, 650, 1200, '#7d95c2', '#5f79ab', '#3f5789');         // snow, darker towards the viewer
      c.fillStyle = '#4b6190'; c.fillRect(0, 690, 2200, 62); c.strokeStyle = '#8ba2cc'; c.lineWidth = 5; for (const y of [706, 716, 730, 739]) { c.beginPath(); c.moveTo(0, y); c.lineTo(2200, y + 3); c.stroke(); }
      for (const x of [130, 640, 1720, 2110]) {                   // street lamps
        glow(c, x, 372, 250, '255,196,110', .5); c.fillStyle = '#171d2e'; c.fillRect(x - 5, 380, 10, 320); c.fillRect(x - 24, 358, 48, 9);
        c.fillStyle = '#ffe3ab'; c.fillRect(x - 15, 367, 30, 32); c.save(); c.translate(x, 712); c.scale(1, .24); glow(c, 0, 0, 260, '255,206,130', .55); c.restore();
      }
    }
  });

  // A kitchen worktop in front of a tiled wall
  const kitchen = {
    at: .56,
    paint(c, rnd) {
      wash(c, 0, 650, '#a9957c', '#c0ab8d', '#8f7c66');
      for (let y = 226, r = 0; y < 650; y += 54, r++) for (let x = -60 - (r % 2) * 55; x < 2200; x += 110) { const k = .9 + rnd() * .16; box(c, x + 2, y + 2, 106, 50, `rgb(${[126 * k, 164 * k, 158 * k].map(Math.round)})`, 5); c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x + 8, y + 6, 92, 6); }
      // Window over the sink, evening outside
      box(c, 250, 60, 430, 400, '#e9e0cd', 8); const g = c.createLinearGradient(0, 80, 0, 440); g.addColorStop(0, '#6f9bc9'); g.addColorStop(1, '#f0c48e'); c.fillStyle = g; c.fillRect(272, 82, 386, 356);
      c.fillStyle = '#5f7f5a'; c.beginPath(); c.arc(340, 440, 80, Math.PI, 0); c.arc(520, 440, 110, Math.PI, 0); c.fill(); c.fillStyle = '#e9e0cd'; c.fillRect(456, 80, 16, 360); c.fillRect(270, 236, 390, 14);
      box(c, 230, 456, 470, 22, '#f2ead8', 4);
      for (const [x, k] of [[300, 1], [590, .85]]) { box(c, x - 26, 408, 56, 50, '#b0603c', 6); c.fillStyle = '#4d7f43'; for (let i = 0; i < 14; i++) { c.beginPath(); c.ellipse(x + (rnd() - .5) * 90 * k, 392 - rnd() * 66 * k, 21, 11, rnd() * 3, 0, 7); c.fill(); } }
      // Wall cupboards
      for (const x of [-90, 1560, 1790, 2020]) { box(c, x, -10, 218, 236, '#3f6470', 6); box(c, x + 18, 12, 182, 192, '#4b7482', 4); box(c, x + 182, 130, 9, 52, '#d9c08a', 4); }
      // Shelf of jars
      box(c, 830, 236, 660, 20, '#7a4e2b', 3); for (const x of [880, 1420]) box(c, x, 254, 14, 38, '#5b391f', 2);
      let x = 852; for (const col of ['#c9853d', '#8c3b2a', '#d9c9a0', '#6d7f3c', '#e0b24e', '#7c5236', '#b9542f', '#cdbb8b']) { const w = 56 + rnd() * 18, h = 78 + rnd() * 46; box(c, x, 236 - h, w, h, 'rgba(225,238,236,.55)', 9); box(c, x + 5, 236 - h * .74, w - 10, h * .74 - 5, col, 6); box(c, x + 2, 226 - h, w - 4, 16, '#5d432c', 4); x += w + 13; }
      // Rail with utensils
      box(c, 1540, 330, 560, 9, '#d6d2c8', 4);
      for (const [i, col] of ['#c9ccd0', '#8a5a34', '#c9ccd0', '#2c2d31', '#8a5a34'].entries()) { const X = 1590 + i * 108; box(c, X - 4, 334, 9, 128, col, 4); c.fillStyle = col; c.beginPath(); c.ellipse(X, 478, i % 2 ? 19 : 31, 36, 0, 0, 7); c.fill(); }
      // Board, loaf and bowl at the back of the worktop
      wash(c, 650, 1200, '#a26b3c', '#8a5730', '#5c3820');
      for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${rnd() < .6 ? '58,30,12' : '222,168,112'},${.05 + rnd() * .12})`; c.fillRect(rnd() * 2200 - 200, 655 + rnd() * 545, 200 + rnd() * 700, 2 + rnd() * 3); }
      c.fillStyle = 'rgba(30,14,6,.4)'; c.fillRect(0, 646, 2200, 14);
      box(c, 90, 470, 190, 196, '#c08a52', 18); c.fillStyle = '#3a2413'; c.beginPath(); c.arc(185, 500, 11, 0, 7); c.fill();
      c.fillStyle = '#e6dcc8'; c.beginPath(); c.ellipse(500, 612, 118, 66, 0, 0, Math.PI); c.fill(); for (const [a, b] of [[-62, 0], [0, -14], [58, 0]]) { c.fillStyle = b ? '#c2402c' : '#d9803a'; c.beginPath(); c.arc(500 + a, 590 + b, 38, 0, 7); c.fill(); } c.fillStyle = '#e6dcc8'; c.fillRect(382, 606, 236, 16);
      box(c, 1960, 520, 80, 142, '#dfe6e4', 10); box(c, 1968, 500, 64, 26, '#7a4e2b', 6);
      glow(c, 1150, 330, 700, '255,214,150', .3);
    }
  };
  Deck.place('cooker', kitchen);
  Deck.place('phases', { at: .7, paint(c, rnd) { c.save(); c.translate(2300, 0); c.scale(-1, 1); box(c, 0, 0, 2300, 1200, '#8f7c66'); kitchen.paint(c, rnd); c.restore(); } });   // the other end of the same kitchen

  Deck.place('boring return', Deck.art.classroom);

  // A gas laboratory: argon cylinders chained along the wall, a fume cupboard, a bench
  Deck.place('temperature', {
    at: .8, light: 1.05, tint: .28,
    paint(c, rnd) {
      wash(c, 0, 650, '#8795a3', '#a9b6bf', '#8f9ca6');
      for (const x of [300, 900, 1500, 2050]) { glow(c, x, 30, 340, '240,248,255', .5); box(c, x - 120, 16, 240, 18, '#fbfeff', 4); }
      lines(c, '#c08a4a', 9, [0, 150, 2200, 150]); lines(c, '#5f87a8', 9, [0, 178, 2200, 178]); for (let x = 80; x < 2200; x += 260) box(c, x, 138, 12, 52, '#5f6a73', 2);
      for (let i = 0; i < 9; i++) { const x = [70, 165, 260, 1490, 1585, 1680, 1775, 1870, 1965][i], k = ['#2f7a63', '#2f7a63', '#7a4038', '#2f7a63', '#2f7a63', '#39608f', '#2f7a63', '#7a4038', '#39608f'][i];
        box(c, x, 268, 78, 390, k, 34); box(c, x + 12, 290, 12, 350, 'rgba(255,255,255,.22)', 6); box(c, x + 28, 228, 22, 46, '#c9a558', 4); dot(c, x + 39, 226, 24, '#3a4148', 9); box(c, x + 8, 400, 62, 74, '#e9ece8', 4); box(c, x + 18, 416, 42, 10, k); box(c, x + 18, 436, 42, 6, '#7c858b'); }
      lines(c, '#d5dade', 7, [50, 360, 360, 360], [1470, 360, 2070, 360]);
      box(c, 470, 220, 520, 340, '#dfe5e6', 8); box(c, 494, 244, 472, 240, '#53707c', 4); box(c, 494, 360, 472, 10, '#dfe5e6'); glow(c, 730, 260, 220, '255,244,214', .45);
      for (const [x, k] of [[560, '#d98c3c'], [650, '#5fa3c4'], [750, '#8c5fa8'], [850, '#6fae72']]) { dot(c, x, 458, 30, k, 26); box(c, x - 8, 396, 16, 50, 'rgba(225,238,242,.7)', 3); }
      box(c, 1090, 300, 300, 190, '#eceeea', 4); lines(c, '#c65a4a', 6, [1120, 460, 1160, 430, 1200, 350, 1240, 390, 1290, 440, 1370, 456]); lines(c, '#4b545b', 5, [1115, 320, 1115, 466, 1375, 466]);
      box(c, 420, 560, 1010, 22, '#39434b', 3); for (const x of [440, 690, 940, 1190]) { box(c, x, 582, 234, 78, '#6c8496', 4); box(c, x + 92, 604, 50, 9, '#d7dde0', 3); }
      wash(c, 650, 1200, '#74808a', '#56616b', '#343c45'); for (let i = 0; i < 9; i++) lines(c, 'rgba(230,240,246,.13)', 3, [0, 668 + i * i * 7 + i * 9, 2200, 668 + i * i * 7 + i * 9]); for (let i = -9; i < 10; i++) lines(c, 'rgba(230,240,246,.13)', 3, [1150 + i * 130, 650, 1150 + i * 420, 1200]);
    }
  });

  // A forge on the hot side, a cold store on the other
  Deck.place('zeroth', {
    at: .74, tint: .1,
    paint(c, rnd) {
      wash(c, 0, 1200, '#4a3b3a', '#4a4240');
      for (let y = 0, r = 0; y < 650; y += 42, r++) for (let x = -90 + (r % 2) * 48; x < 1150; x += 96) { const k = .75 + rnd() * .4; box(c, x, y, 92, 38, `rgb(${[118 * k, 66 * k, 50 * k].map(Math.round)})`, 3); }
      glow(c, 470, 470, 720, '255,120,40', .75); box(c, 250, 250, 440, 400, '#3b2a28', 10); box(c, 200, 210, 540, 50, '#55403a', 6); c.fillStyle = '#1c0e0a'; c.beginPath(); c.arc(470, 480, 150, Math.PI, 0); c.lineTo(620, 610); c.lineTo(320, 610); c.fill();
      glow(c, 470, 560, 240, '255,190,80', 1); for (let i = 0; i < 60; i++) dot(c, 335 + rnd() * 270, 575 + rnd() * 32, 8 + rnd() * 12, ['#ff9a34', '#ffce5c', '#e2521d', '#7b2412'][rnd() * 4 | 0]); for (let i = 0; i < 12; i++) { const x = 350 + i * 21, h = 50 + rnd() * 90; c.fillStyle = 'rgba(255,196,84,.7)'; c.beginPath(); c.moveTo(x - 16, 580); c.quadraticCurveTo(x - 8, 580 - h * .6, x, 580 - h); c.quadraticCurveTo(x + 12, 580 - h * .5, x + 16, 580); c.fill(); }
      lines(c, '#2a2322', 8, [780, 250, 1090, 250]); for (const [i, x] of [805, 870, 935, 1000, 1060].entries()) { lines(c, '#77706c', 9, [x, 250, x, 400]); box(c, x - 22, 400, 44, i % 2 ? 60 : 32, '#8d8682', 5); }
      box(c, 800, 560, 190, 34, '#6e6a69', 8); box(c, 860, 594, 74, 70, '#57504e', 4); c.fillStyle = '#6e6a69'; c.beginPath(); c.moveTo(800, 562); c.lineTo(725, 570); c.lineTo(800, 590); c.fill();
      box(c, 1150, 0, 1050, 650, '#8fb4c9'); for (let x = 1150; x < 2200; x += 118) { box(c, x + 3, 0, 112, 650, x / 118 % 2 > 1 ? '#a6c7d8' : '#9cbfd2', 2); } box(c, 1128, 0, 40, 650, '#5b6c78');
      for (const y of [250, 420]) box(c, 1270, y, 800, 14, '#6f8796', 2); for (let i = 0; i < 15; i++) { const y = [250, 420, 650][i / 5 | 0], x = 1290 + (i % 5) * 158, h = 74 + rnd() * 46; box(c, x, y - h, 124, h, ['#d8ecf5', '#b9dcee', '#e8f4f9'][rnd() * 3 | 0], 8); box(c, x + 12, y - h + 10, 40, h - 26, 'rgba(255,255,255,.5)', 6); }
      for (let x = 1170; x < 2200; x += 22) { const h = 20 + rnd() * 90; c.fillStyle = 'rgba(235,248,255,.85)'; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 18, 0); c.lineTo(x + 9, h); c.fill(); }
      wash(c, 650, 1200, '#5b4a45', '#3d3330', '#292321'); c.fillStyle = 'rgba(160,205,226,.5)'; c.fillRect(1150, 650, 1050, 550); const f = c.createLinearGradient(0, 650, 0, 1200); f.addColorStop(0, 'rgba(255,130,50,.45)'); f.addColorStop(1, 'rgba(255,130,50,0)'); c.fillStyle = f; c.fillRect(0, 650, 1130, 550);
    }
  });

  // An engine workshop: tool board, bench, tall windows
  const workshop = (c, rnd) => {
    wash(c, 0, 650, '#5f4f42', '#82705c', '#6f5d4b');
    for (let y = 0, r = 0; y < 650; y += 36, r++) for (let x = -80 + (r % 2) * 42; x < 2200; x += 84) { c.fillStyle = `rgba(${rnd() < .5 ? '40,24,16' : '190,150,115'},${.05 + rnd() * .12})`; c.fillRect(x, y, 80, 32); }
    for (const x of [120, 1770]) { box(c, x, 40, 300, 400, '#4a3b30', 4); for (let i = 0; i < 12; i++) box(c, x + 12 + (i % 3) * 94, 52 + (i / 3 | 0) * 96, 86, 88, ['#b7cbd2', '#a3bcc7', '#c8d6d8'][rnd() * 3 | 0]); glow(c, x + 150, 240, 360, '216,234,240', .28); }
    box(c, 520, 130, 1150, 330, '#a37c50', 6); box(c, 520, 130, 1150, 10, '#77542f'); for (let x = 545; x < 1660; x += 30) for (let y = 160; y < 450; y += 30) dot(c, x, y, 2.5, '#6e4d2b');
    for (let i = 0; i < 7; i++) { const x = 570 + i * 54, h = 90 + i * 17; lines(c, '#c5cacd', 13, [x, 180, x, 180 + h]); dot(c, x, 178, 17, '#c5cacd'); dot(c, x, 178, 8, '#a37c50'); dot(c, x, 184 + h, 15, '#c5cacd'); }
    for (const x of [1010, 1090]) { lines(c, '#8a4b2c', 15, [x, 200, x, 400]); box(c, x - 34, 176, 68, 36, '#55595d', 5); } c.fillStyle = '#c5cacd'; c.beginPath(); c.moveTo(1170, 200); c.lineTo(1420, 218); c.lineTo(1420, 236); c.lineTo(1170, 276); c.fill(); box(c, 1130, 196, 56, 84, '#b5402f', 12);
    for (const [x, r] of [[1250, 48], [1350, 34], [1490, 62], [1595, 40]]) { c.strokeStyle = '#b98a3b'; c.lineWidth = 14; c.beginPath(); c.arc(x, 360, r, 0, 7); c.stroke(); for (let i = 0; i < 10; i++) { const a = i * .6283; dot(c, x + Math.cos(a) * (r + 10), 360 + Math.sin(a) * (r + 10), 7, '#b98a3b'); } dot(c, x, 360, 10, '#b98a3b'); }
    for (const x of [700, 1500]) { lines(c, '#2b2624', 5, [x, 0, x, 74]); c.fillStyle = '#2f5a4c'; c.beginPath(); c.moveTo(x - 20, 70); c.lineTo(x + 20, 70); c.lineTo(x + 66, 112); c.lineTo(x - 66, 112); c.fill(); glow(c, x, 130, 330, '255,214,140', .55); box(c, x - 50, 111, 100, 7, '#fff0c4'); }
    for (const [x, w, h, k] of [[150, 120, 70, '#b5402f'], [300, 90, 110, '#4d6a84'], [1800, 150, 86, '#4d6a84'], [1970, 100, 130, '#c79a3c'], [470, 70, 60, '#c79a3c']]) { box(c, x, 650 - h, w, h, k, 6); box(c, x + 10, 660 - h, w - 20, 9, 'rgba(255,255,255,.28)', 3); }
    wash(c, 650, 1200, '#8d6238', '#6b4826', '#402a16'); for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(${rnd() < .6 ? '40,20,8' : '215,165,110'},${.05 + rnd() * .12})`; c.fillRect(rnd() * 2200 - 200, 655 + rnd() * 545, 200 + rnd() * 700, 2 + rnd() * 3); }
    c.fillStyle = 'rgba(24,12,5,.45)'; c.fillRect(0, 645, 2200, 14);
  };
  Deck.place('first', { at: .72, light: 1.4, paint: workshop });
  Deck.place('engine', { at: .66, light: 1.35, tint: .3, paint(c, rnd) { c.save(); c.translate(2300, 0); c.scale(-1, 1); box(c, 0, 0, 2300, 1200, '#6f5d4b'); workshop(c, rnd); c.restore(); } });

  // The rest of the kitchen the fridge stands in
  Deck.place('fridge', {
    at: .8, light: 1.1, tint: .25,
    paint(c, rnd) {
      wash(c, 0, 650, '#b9a888', '#cdbd9b', '#b7a684'); box(c, 0, 440, 2200, 210, '#7f9a90'); box(c, 0, 432, 2200, 12, '#e8dfc8'); for (let x = 20; x < 2200; x += 74) box(c, x, 446, 3, 190, '#6b857b'); box(c, 0, 628, 2200, 24, '#e8dfc8');
      box(c, 200, 80, 340, 320, '#efe7d2', 5); const g = c.createLinearGradient(0, 90, 0, 390); g.addColorStop(0, '#6d97c2'); g.addColorStop(1, '#e8c79a'); c.fillStyle = g; c.fillRect(218, 98, 304, 284); dot(c, 300, 390, 90, '#587a52', 60); box(c, 190, 382, 360, 60, '#cdbd9b'); box(c, 188, 384, 364, 16, '#efe7d2', 3); box(c, 363, 90, 14, 300, '#efe7d2'); for (const x of [170, 490]) box(c, x, 66, 84, 366, '#b5553f', 10);
      for (const x of [700, 1500, 1850]) { lines(c, '#3b3430', 4, [x, 0, x, 90]); dot(c, x, 116, 52, '#d9913c', 34); glow(c, x, 140, 280, '255,216,150', .55); }
      for (const [x, y, w, h, k] of [[620, 230, 120, 150, '#45718c'], [770, 200, 100, 130, '#c7803f'], [1680, 200, 150, 190, '#8a4f3c'], [1870, 250, 110, 120, '#4f7d5c']]) { box(c, x, y, w, h, '#4d3a2a', 3); box(c, x + 9, y + 9, w - 18, h - 18, '#efe7d2'); box(c, x + 24, y + 26, w - 48, h - 52, k); }
      wash(c, 650, 1200, '#a07a50', '#7d5c39', '#4b3621'); for (let i = 0; i < 12; i++) lines(c, 'rgba(50,28,12,.3)', 3, [0, 664 + i * i * 4 + i * 8, 2200, 664 + i * i * 4 + i * 8]);
      dot(c, 380, 560, 250, '#8f5f38', 28); box(c, 366, 570, 28, 140, '#7a4e2c'); dot(c, 380, 712, 90, '#7a4e2c', 12); for (const x of [170, 590]) { box(c, x - 45, 450, 90, 130, '#a5643a', 12); box(c, x - 40, 590, 9, 120, '#7a4e2c'); box(c, x + 31, 590, 9, 120, '#7a4e2c'); } dot(c, 380, 536, 56, '#e9e2d0', 16); dot(c, 362, 520, 20, '#c2402c'); dot(c, 396, 520, 20, '#d9a13a');
    }
  });

  // A clockmaker's shop
  Deck.place('second', {
    at: .84, light: 1.1, tint: .25,
    paint(c, rnd) {
      wash(c, 0, 650, '#4f3d3c', '#6b5349', '#574238'); for (let x = 0; x < 2200; x += 110) { c.fillStyle = 'rgba(210,165,120,.07)'; c.fillRect(x, 0, 55, 650); }
      const clock = (x, y, r, k) => { dot(c, x, y, r * 1.16, k); dot(c, x, y, r, '#efe6cc'); for (let i = 0; i < 12; i++) { const a = i * .5236; lines(c, '#33251c', r * .06, [x + Math.cos(a) * r * .78, y + Math.sin(a) * r * .78, x + Math.cos(a) * r * .92, y + Math.sin(a) * r * .92]); } const a = rnd() * 6.28, b = rnd() * 6.28; lines(c, '#201611', r * .09, [x, y, x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5]); lines(c, '#201611', r * .06, [x, y, x + Math.cos(b) * r * .76, y + Math.sin(b) * r * .76]); };
      const wood = ['#7a4726', '#54301c', '#b08a3f', '#8d5a30', '#35546a'];
      for (const x of [150, 1050, 1980]) glow(c, x, 200, 520, '255,196,110', .4);
      for (const [x, y, r] of [[120, 170, 78], [310, 110, 50], [300, 290, 62], [470, 200, 70], [650, 120, 56], [660, 300, 78], [850, 190, 64], [1030, 110, 46], [1030, 280, 72], [1220, 170, 80], [1400, 290, 58], [1420, 120, 54], [1590, 210, 76], [1780, 120, 52], [1780, 300, 66], [1960, 190, 80], [2130, 300, 56], [2140, 110, 48]]) clock(x, y, r, wood[rnd() * 5 | 0]);
      for (const x of [170, 1190, 2010]) { box(c, x - 62, 400, 124, 260, '#5e341d', 8); box(c, x - 40, 480, 80, 150, '#2a1a12', 4); lines(c, '#c9a04a', 6, [x, 486, x + 14, 584]); dot(c, x + 15, 590, 19, '#d8b055'); clock(x, 436, 32, '#7a4726'); }
      for (const [a, b] of [[300, 1080], [1300, 1900]]) { box(c, a, 500, b - a, 14, '#7a4726', 2); for (let x = a + 40; x < b - 30; x += 96) { const h = 54 + rnd() * 30, k = wood[rnd() * 5 | 0]; box(c, x - 30, 500 - h, 60, h, k, 14); dot(c, x, 500 - h * .55, 20, '#efe6cc'); lines(c, '#201611', 3, [x, 500 - h * .55 - 13, x, 500 - h * .55, x + 9, 500 - h * .5]); } }
      wash(c, 650, 1200, '#7d5230', '#5b3a20', '#342012'); for (let i = 0; i < 200; i++) { c.fillStyle = `rgba(${rnd() < .6 ? '40,20,8' : '215,165,110'},${.05 + rnd() * .1})`; c.fillRect(rnd() * 2200 - 200, 655 + rnd() * 545, 200 + rnd() * 700, 2 + rnd() * 3); } c.fillStyle = 'rgba(20,10,4,.45)'; c.fillRect(0, 645, 2200, 14);
    }
  });

  // A low-temperature laboratory furred with frost
  Deck.place('third', {
    at: .84, light: 1.05, tint: .12,
    paint(c, rnd) {
      wash(c, 0, 650, '#4f6b86', '#7f9fb8', '#67869f');
      for (let x = 0; x < 2200; x += 220) { box(c, x + 4, 60, 212, 580, 'rgba(210,232,246,.12)', 4); for (const y of [80, 620]) for (const q of [18, 200]) dot(c, x + q, y, 5, '#b9d2e2'); }
      for (const x of [420, 1150, 1880]) { glow(c, x, 26, 380, '205,235,255', .6); box(c, x - 170, 14, 340, 18, '#f2fbff', 4); }
      for (const [x, w, y] of [[180, 190, 230], [1560, 210, 200], [1840, 170, 270]]) {      // helium dewars
        box(c, x, y, w, 660 - y, '#b7cbd8', 46); box(c, x + 18, y + 24, 24, 580 - y, 'rgba(255,255,255,.5)', 12); box(c, x + w * .36, y - 62, w * .28, 70, '#93abbb', 6); dot(c, x + w / 2, y - 64, w * .27, '#d3a24f', 11); box(c, x + 10, y + 130, w - 20, 16, '#8099a9'); box(c, x + 10, 540, w - 20, 16, '#8099a9'); box(c, x + w * .3, y + 180, w * .4, 60, '#2f6fa3', 5);
        for (let i = 0; i < 12; i++) glow(c, x + rnd() * w, y + rnd() * 90, 50, '240,250,255', .5); }
      lines(c, '#c3d5e0', 13, [275, 166, 275, 100, 1665, 100, 1665, 140], [1925, 206, 1925, 130, 2200, 130]); for (let x = 300; x < 1660; x += 24) { const h = 12 + rnd() * 50; c.fillStyle = 'rgba(236,249,255,.85)'; c.beginPath(); c.moveTo(x, 104); c.lineTo(x + 15, 104); c.lineTo(x + 7, 104 + h); c.fill(); }
      box(c, 480, 300, 260, 360, '#34495c', 8); for (let r = 0; r < 5; r++) { box(c, 498, 318 + r * 66, 224, 54, '#23333f', 4); box(c, 510, 330 + r * 66, 92, 30, r % 2 ? '#4fb0c9' : '#6ac48e', 3); for (let k = 0; k < 4; k++) dot(c, 630 + k * 24, 345 + r * 66, 7, ['#e0b14c', '#6ac48e', '#d9604c', '#cfe3ee'][k]); }
      for (let i = 0; i < 130; i++) glow(c, rnd() * 2200, rnd() < .5 ? rnd() * 60 : 600 + rnd() * 60, 40 + rnd() * 70, '232,247,255', .28);
      wash(c, 650, 1200, '#9dbccf', '#6f92aa', '#3f5c74'); for (let i = 0; i < 26; i++) { c.save(); c.translate(rnd() * 2200, 670 + rnd() * 240); c.scale(1, .22); glow(c, 0, 0, 200 + rnd() * 240, '236,248,255', .4); c.restore(); }
    }
  });

  // Dusk beyond the power station: far hills, the edge of town, the river
  Deck.place('power', {
    at: .74, light: 1.25,
    paint(c, rnd) {
      wash(c, 0, 650, '#1b1636', '#4a2550', '#a8465a', '#f08a4c');
      for (let i = 0; i < 90; i++) dot(c, rnd() * 2200, rnd() * 260, 1.5 + rnd() * 1.5, `rgba(255,236,220,${.2 + rnd() * .4})`);
      for (let i = 0; i < 16; i++) { c.fillStyle = `rgba(${i % 2 ? '70,30,66' : '236,130,104'},.24)`; c.beginPath(); c.ellipse(rnd() * 2200, 230 + rnd() * 300, 190 + rnd() * 240, 9 + rnd() * 14, 0, 0, 7); c.fill(); }
      c.fillStyle = '#4b2748'; c.beginPath(); c.moveTo(0, 660); for (let x = 0; x <= 2200; x += 20) c.lineTo(x, 566 + 30 * Math.sin(x / 170) + 18 * Math.sin(x / 61)); c.lineTo(2200, 660); c.fill();
      for (let x = 0; x < 2200;) { const w = 26 + rnd() * 50, h = 30 + rnd() * (Math.abs(x - 1100) > 500 ? 130 : 60); box(c, x, 650 - h, w, h + 4, '#2c1933'); for (let y = 660 - h; y < 640; y += 15) for (let q = 6; q < w - 8; q += 13) if (rnd() < .4) box(c, x + q, y, 6, 7, '#f7bd68'); x += w + rnd() * 16; }
      wash(c, 650, 1200, '#8a4358', '#43264a', '#1f1730'); for (let i = 0; i < 150; i++) { c.fillStyle = `rgba(255,${150 + rnd() * 70 | 0},110,${.08 + rnd() * .2})`; c.fillRect(rnd() * 2200, 655 + rnd() ** 2 * 240, 30 + rnd() * 120, 3); }
    }
  });
}
