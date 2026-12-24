/* Pictures behind the motion scenes. See places.js: 2200 x 1200, horizon at y = 650, scene centred on x = 1150. */
{
  const { wash, glow, box, dot, lines } = Deck.art;

  // A curling rink: roof lights, a crowd, the boards and the next sheets of ice
  Deck.place('coast', {
    at: .43,
    paint(c, rnd) {
      wash(c, 0, 420, '#101a2b', '#1c2c45');
      c.strokeStyle = '#30445f'; c.lineWidth = 9; for (let x = -100; x < 2300; x += 150) { c.beginPath(); c.moveTo(x, 330); c.lineTo(x + 75, 300); c.lineTo(x + 150, 330); c.stroke(); } c.fillStyle = '#30445f'; c.fillRect(0, 328, 2200, 9);
      for (let x = 90; x < 2200; x += 290) { glow(c, x + 70, 366, 190, '214,234,255', .6); c.fillStyle = '#f3f9ff'; c.fillRect(x, 358, 140, 15); }
      const coats = ['#a8434a', '#3f69a5', '#c8a24a', '#4b7d67', '#7d5a8f', '#b9c2cc', '#34404f', '#c0703f'];
      for (let r = 0; r < 6; r++) {                               // seats, nearer rows larger
        const y = 424 + r * 27; c.fillStyle = r % 2 ? '#22334d' : '#1d2c44'; c.fillRect(0, y - 6, 2200, 34);
        for (let x = rnd() * 20; x < 2200; x += 23 + r * 1.5) { if (rnd() < .2) continue; const k = 8 + r * .7; c.fillStyle = coats[rnd() * 8 | 0]; c.beginPath(); c.ellipse(x, y + 21, k * 1.25, k * 1.5, 0, 0, 7); c.fill(); c.fillStyle = ['#e3b796', '#a8714e', '#70472f', '#d09a74'][rnd() * 4 | 0]; c.beginPath(); c.arc(x, y + 4, k * .72, 0, 7); c.fill(); }
      }
      c.fillStyle = '#d8e2ec'; c.fillRect(0, 588, 2200, 64); c.fillStyle = '#2b5fae'; c.fillRect(0, 584, 2200, 9); c.fillStyle = '#c3343c'; c.fillRect(0, 641, 2200, 9);
      for (let x = 60, i = 0; x < 2200; x += 330, i++) { c.fillStyle = ['#23509a', '#b33038', '#2d3f58'][i % 3]; c.fillRect(x, 603, 210, 29); c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x + 32, 617, 9, 0, 7); c.fill(); c.fillRect(x + 54, 613, 124, 8); }
      wash(c, 650, 1200, '#a9c6da', '#7fa3bd', '#486b88');        // ice
      for (let x = 160; x < 2200; x += 290) { c.save(); c.translate(x, 690); c.scale(.5, 1); glow(c, 0, 0, 130, '245,252,255', .5); c.restore(); }
      c.fillStyle = 'rgba(38,84,150,.7)'; c.fillRect(0, 676, 2200, 5); c.fillRect(0, 742, 2200, 8);
      for (const [x, col] of [[330, '#2b5fae'], [1890, '#b8323b']]) for (const [r, k] of [[150, col], [100, '#dbe7ef'], [50, '#b8323b'], [14, '#dbe7ef']]) { c.fillStyle = k; c.beginPath(); c.ellipse(x, 712, r, r * .17, 0, 0, 7); c.fill(); }
    }
  });

  Deck.place('rest all', Deck.art.classroom);

  // A dining room in the evening
  Deck.place('cloth', {
    at: .5, light: 1.15,
    paint(c, rnd) {
      wash(c, 0, 650, '#5c3b3a', '#7d4f47', '#6a423c'); for (let x = 20; x < 2200; x += 92) { c.fillStyle = 'rgba(235,190,150,.08)'; c.fillRect(x, 0, 44, 460); for (let y = 40; y < 440; y += 88) dot(c, x + 22, y, 10, 'rgba(240,205,160,.16)', 15); }
      box(c, 0, 456, 2200, 194, '#6d4a30'); box(c, 0, 448, 2200, 12, '#a27a52'); for (let x = 20; x < 2200; x += 180) box(c, x, 482, 150, 134, '#7c5637', 4);
      box(c, 130, 60, 350, 380, '#caa574', 5); const g = c.createLinearGradient(0, 70, 0, 430); g.addColorStop(0, '#1f3358'); g.addColorStop(1, '#6d6f93'); c.fillStyle = g; c.fillRect(148, 78, 314, 344); for (let i = 0; i < 20; i++) dot(c, 155 + rnd() * 300, 85 + rnd() * 180, 2.5, '#dfe6f5'); box(c, 298, 70, 14, 360, '#caa574'); for (const x of [90, 430]) box(c, x, 40, 92, 480, '#9c3a35', 12);
      box(c, 720, 90, 350, 250, '#b98d45', 5); box(c, 742, 112, 306, 206, '#4a6d72'); c.save(); c.beginPath(); c.rect(742, 112, 306, 206); c.clip(); dot(c, 850, 318, 130, '#2f5a48', 70); dot(c, 980, 318, 110, '#3d6d50', 90); box(c, 742, 300, 306, 18, '#28493d'); dot(c, 990, 160, 22, '#eccb7a'); c.restore();
      for (const x of [600, 1150, 1560]) { glow(c, x, 170, 380, '255,200,120', .6); c.fillStyle = '#ffe3ac'; c.beginPath(); c.moveTo(x - 24, 130); c.lineTo(x + 24, 130); c.lineTo(x + 42, 190); c.lineTo(x - 42, 190); c.fill(); box(c, x - 5, 190, 10, 34, '#b98d45'); }
      box(c, 1240, 330, 620, 330, '#5a321b', 6); box(c, 1226, 318, 648, 20, '#8a5530', 4); for (const x of [1262, 1462, 1662]) { box(c, x, 420, 180, 216, '#6d4024', 5); box(c, x, 356, 180, 50, '#6d4024', 5); dot(c, x + 90, 381, 8, '#d3a751'); dot(c, x + 160, 520, 8, '#d3a751'); }
      for (const [x, r] of [[1310, 38], [1400, 44], [1700, 42]]) { dot(c, x, 318 - r, r, '#e6e0d2'); dot(c, x, 318 - r, r * .66, '#4c74a4'); dot(c, x, 318 - r, r * .52, '#efeadd'); } box(c, 1512, 236, 50, 84, '#5e8a78', 16); for (let i = 0; i < 16; i++) dot(c, 1537 + (rnd() - .5) * 110, 216 - rnd() * 80, 15, ['#d9604f', '#e9c057', '#5a8a55', '#e8e2d5'][rnd() * 4 | 0]);
      wash(c, 650, 1200, '#754a2b', '#59371f', '#33200f'); c.fillStyle = 'rgba(20,8,4,.4)'; c.fillRect(0, 646, 2200, 12); for (let i = 0; i < 12; i++) lines(c, 'rgba(36,18,6,.4)', 3, [0, 666 + i * i * 4 + i * 10, 2200, 666 + i * i * 4 + i * 10]);
      dot(c, 1150, 880, 760, '#7f2f33', 150); dot(c, 1150, 880, 700, '#a5473f', 134); dot(c, 1150, 880, 640, '#7f2f33', 118); for (const x of [560, 1740]) { box(c, x - 62, 480, 124, 190, '#8a5530', 16); box(c, x - 44, 500, 88, 110, '#5a321b', 10); box(c, x - 66, 670, 132, 26, '#a5473f', 8); box(c, x - 60, 696, 13, 130, '#8a5530'); box(c, x + 47, 696, 13, 130, '#8a5530'); }
    }
  });

  // A rocket sled track on a desert lake bed
  const ridge = (c, y, a, k, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(0, 655); for (let x = 0; x <= 2200; x += 14) c.lineTo(x, y - a * Math.abs(Math.sin(x / k + k)) - a * .5 * Math.sin(x / (k * .37)) - a * .16 * Math.sin(x / (k * .11))); c.lineTo(2200, 655); c.fill(); };
  Deck.place('sled', {
    at: .34, light: 1.1,
    paint(c, rnd) {
      wash(c, 0, 650, '#33598f', '#7ba3c4', '#e9c9a0'); glow(c, 1700, 560, 520, '255,226,170', .7);
      for (let i = 0; i < 20; i++) dot(c, rnd() * 2200, 440 + rnd() * 110, 90 + rnd() * 170, 'rgba(255,240,222,.22)', 5 + rnd() * 9);
      ridge(c, 600, 62, 210, '#9a8d9c'); ridge(c, 622, 44, 130, '#8d6b64'); ridge(c, 640, 20, 80, '#80553f');
      box(c, 430, 566, 190, 84, '#c9c4b6', 3); box(c, 420, 556, 210, 14, '#8a857a', 3); box(c, 450, 592, 150, 24, '#40566b', 2); lines(c, '#4a4f58', 7, [660, 650, 660, 480]); box(c, 660, 484, 74, 30, '#e2703a', 8);
      for (const x of [900, 1980]) { lines(c, '#6d5a53', 6, [x - 26, 650, x, 510, x + 26, 650], [x - 13, 580, x + 13, 580]); box(c, x - 24, 492, 48, 20, '#e9e4d6', 3); }
      wash(c, 650, 1200, '#dcb98c', '#b98c60', '#7d5a3d'); for (let i = 0; i < 170; i++) { const y = 655 + rnd() ** 1.6 * 420, k = (y - 640) / 200, x = rnd() * 2200; lines(c, 'rgba(110,70,42,.28)', 1 + k * 2, [x, y, x + 40 * k + 20, y + 9 * k, x + 90 * k + 30, y - 4 * k, x + 150 * k + 40, y + 6 * k]); }
      for (let i = 0; i < 26; i++) { const y = 662 + rnd() * 120; dot(c, rnd() * 2200, y, 12 + rnd() * 16, '#7f7a4c', 7 + rnd() * 6); }
    }
  });

  // An office tower going up around the lift shaft
  Deck.place('lift', {
    at: .86,
    paint(c, rnd) {
      wash(c, 0, 650, '#4d6c93', '#8aa4bb', '#d2c1ab');
      for (let x = 0; x < 2200;) { const w = 80 + rnd() * 110, h = 180 + rnd() * 300, k = 86 + rnd() * 40; box(c, x, 650 - h, w, h, `rgb(${k | 0},${k + 16 | 0},${k + 34 | 0})`); for (let y = 664 - h; y < 640; y += 24) for (let q = 10; q < w - 14; q += 22) box(c, x + q, y, 13, 14, rnd() < .3 ? '#f2d08a' : 'rgba(210,228,240,.35)'); x += w + 12; }
      for (const y of [40, 260, 480]) { box(c, 0, y, 2200, 40, '#77736e'); box(c, 0, y + 36, 2200, 7, '#4c4a48'); box(c, 0, y - 60, 2200, 6, '#d98a34'); box(c, 0, y - 32, 2200, 5, '#d98a34'); }
      for (const x of [60, 480, 900, 1400, 1840]) { box(c, x, 0, 54, 650, '#8a8680'); box(c, x + 40, 0, 14, 650, '#67635f'); }
      for (const [x, y] of [[270, 84], [700, 304], [1640, 84], [1640, 304], [2040, 84], [270, 524], [2040, 524]]) { glow(c, x, y, 230, '255,214,140', .6); dot(c, x, y + 6, 13, '#fff1c8'); }
      lines(c, '#d9a63a', 14, [1250, 0, 1250, 0]); for (const [x, y, k] of [[180, 480, '#b8733f'], [260, 480, '#c7a24c'], [640, 260, '#b8733f'], [1580, 480, '#c7a24c'], [2000, 260, '#5c7d92']]) { box(c, x, y - 56, 74, 56, k, 3); box(c, x + 8, y - 48, 58, 8, 'rgba(255,255,255,.25)'); }
      wash(c, 650, 1200, '#8b867f', '#66625d', '#3c3a38'); for (let i = 0; i < 8; i++) lines(c, 'rgba(30,28,26,.25)', 4, [0, 672 + i * i * 8 + i * 8, 2200, 672 + i * i * 8 + i * 8]);
    }
  });

  // A race circuit: grandstand, flags and hills beyond a wide field
  Deck.place('bend', {
    at: .2,
    paint(c, rnd) {
      wash(c, 0, 650, '#3f78b4', '#8fbbd8', '#dbe6e2'); for (let i = 0; i < 26; i++) dot(c, rnd() * 2200, 380 + rnd() * 130, 60 + rnd() * 120, 'rgba(255,255,255,.3)', 14 + rnd() * 20);
      ridge(c, 610, 40, 260, '#7296a0'); ridge(c, 632, 26, 150, '#5d865f');
      for (const [a, b] of [[120, 720], [1500, 2120]]) { box(c, a, 516, b - a, 18, '#c23a37', 3); for (let x = a + 16; x < b; x += 116) box(c, x, 530, 8, 120, '#a8b0b6'); for (let r = 0; r < 4; r++) { box(c, a + 6, 552 + r * 22, b - a - 12, 22, r % 2 ? '#5d6a78' : '#6d7b88'); for (let x = a + 14; x < b - 12; x += 14) if (rnd() < .8) dot(c, x, 560 + r * 22, 6, ['#c9504a', '#e0bd58', '#4d77ac', '#e6e2d8', '#5a8f68'][rnd() * 5 | 0], 7); } }
      for (let x = 800; x < 1460; x += 74) { lines(c, '#d9dde0', 5, [x, 650, x, 548]); c.fillStyle = ['#c9504a', '#e0bd58', '#4d77ac', '#e6e2d8'][x / 74 % 4 | 0]; c.beginPath(); c.moveTo(x, 548); c.lineTo(x + 46, 560); c.lineTo(x, 576); c.fill(); }
      for (let i = 0; i < 40; i++) { const x = rnd() * 2200; dot(c, x, 640, 20 + rnd() * 20, ['#3f6d42', '#4c7c4a', '#386040'][i % 3], 22 + rnd() * 16); }
      wash(c, 650, 1200, '#79a25c', '#56843f', '#325a2a'); for (let i = 0; i < 9; i++) if (i % 2) { c.fillStyle = 'rgba(190,220,130,.13)'; c.fillRect(0, 654 + i * i * 6, 2200, 12 + i * 12); }
      c.save(); c.translate(1150, 720); c.scale(1, .1); c.strokeStyle = '#74777b'; c.lineWidth = 120; c.beginPath(); c.arc(0, 0, 900, 0, 7); c.stroke(); c.restore();
    }
  });

  // A launch site at night, floodlit
  Deck.place('rocket', {
    at: .84, light: 1.3,
    paint(c, rnd) {
      wash(c, 0, 650, '#070d1e', '#132544', '#3c4d74', '#8a6a78'); for (let i = 0; i < 160; i++) dot(c, rnd() * 2200, rnd() * 460, 1 + rnd() * 2, `rgba(226,236,255,${.2 + rnd() * .5})`);
      ridge(c, 626, 22, 240, '#2c3854');
      box(c, 330, 330, 210, 320, '#6d7a90', 4); box(c, 540, 400, 120, 250, '#56627a', 4); box(c, 366, 360, 56, 290, '#39445a'); box(c, 446, 360, 56, 290, '#39445a'); glow(c, 435, 640, 240, '255,226,170', .5);
      for (const x of [780, 1560, 1920]) { lines(c, '#5d6a80', 6, [x - 24, 650, x - 8, 330], [x + 24, 650, x + 8, 330], [x - 20, 570, x + 14, 480, x - 12, 400], [x + 20, 570, x - 14, 480, x + 12, 400]); box(c, x - 40, 308, 80, 26, '#f3f7ff', 4); glow(c, x, 320, 300, '214,230,255', .75); }
      for (const x of [1690, 1790]) { dot(c, x, 596, 46, '#a9b6c8'); lines(c, '#6d7a90', 8, [x - 30, 650, x - 22, 620], [x + 30, 650, x + 22, 620]); } box(c, 960, 610, 260, 40, '#4b5870', 3); for (let x = 976; x < 1210; x += 34) box(c, x, 620, 20, 12, '#ffd88f'); box(c, 2010, 430, 26, 220, '#7d8aa0'); dot(c, 2023, 420, 50, '#a9b6c8', 36);
      wash(c, 650, 1200, '#5c6478', '#3d4557', '#1f2634'); for (const x of [780, 1560, 1920, 435]) { c.save(); c.translate(x, 690); c.scale(1, .2); glow(c, 0, 0, 380, '220,232,255', .5); c.restore(); } for (let i = 0; i < 7; i++) lines(c, 'rgba(16,20,30,.35)', 4, [0, 680 + i * i * 9 + i * 10, 2200, 680 + i * i * 9 + i * 10]);
    }
  });

  // Open space: the Milky Way
  Deck.place('space orbit mission', {
    at: .5, light: 1.2,
    paint(c, rnd) {
      wash(c, 0, 1200, '#060914', '#0b1122', '#080c18'); const band = x => 1010 - x * .4;
      for (let i = 0; i < 190; i++) { const x = rnd() * 2400 - 100, d = (rnd() + rnd() + rnd() - 1.5) * 190; glow(c, x, band(x) + d, 90 + rnd() * 170, ['120,140,210', '170,130,190', '215,180,170', '90,130,200'][rnd() * 4 | 0], .1); }
      for (let i = 0; i < 46; i++) { const x = rnd() * 2400 - 100; glow(c, x, band(x) + (rnd() - .5) * 90, 40 + rnd() * 90, '6,8,18', .5); }
      for (let i = 0; i < 1300; i++) { const x = rnd() * 2200, on = rnd() < .6, y = on ? band(x) + (rnd() + rnd() + rnd() - 1.5) * 300 : rnd() * 1200; dot(c, x, y, .9 + rnd() ** 4 * 3.4, `rgba(${['225,234,255', '255,232,206', '196,214,255'][rnd() * 3 | 0]},${.25 + rnd() * .6})`); }
    }
  });

  // A physicist's desk at night
  Deck.place('cradle', {
    at: .7,
    paint(c, rnd) {
      wash(c, 0, 650, '#3d3a3b', '#544c48', '#463e3a'); const spines = ['#7d3a34', '#35566d', '#4e6a4a', '#b08c4a', '#5b4468', '#c9bda2', '#2f3b48', '#96603a'];
      for (const [a, b] of [[60, 640], [1330, 2140]]) { box(c, a, 0, b - a, 650, '#4f301b'); for (let r = 0; r < 4; r++) { const y = 150 + r * 164; box(c, a + 14, y - 140, b - a - 28, 140, '#2a1a10'); for (let x = a + 20; x < b - 50;) { const w = 15 + rnd() * 23, h = 88 + rnd() * 44; if (rnd() < .07) { x += 44; continue; } box(c, x, y - h, w, h, spines[rnd() * 8 | 0], 2); box(c, x + 3, y - h + 16, w - 6, 6, 'rgba(255,232,180,.4)'); x += w + 1; } box(c, a, y, b - a, 16, '#6d4527'); } }
      box(c, 720, 70, 540, 330, '#77502e', 5); box(c, 738, 88, 504, 294, '#26433c'); c.globalAlpha = .6; for (let i = 0; i < 7; i++) lines(c, '#dbe6dc', 5, [770, 126 + i * 38, 800 + rnd() * 50, 120 + i * 38, 900 + rnd() * 130, 128 + i * 38]); c.strokeStyle = '#dbe6dc'; c.beginPath(); c.arc(1130, 230, 66, 0, 7); c.stroke(); lines(c, '#dbe6dc', 5, [1130, 230, 1176, 184]); c.globalAlpha = 1;
      wash(c, 650, 1200, '#875630', '#653e20', '#38210f'); for (let i = 0; i < 220; i++) { c.fillStyle = `rgba(${rnd() < .6 ? '40,20,8' : '215,165,110'},${.05 + rnd() * .11})`; c.fillRect(rnd() * 2200 - 200, 655 + rnd() * 545, 200 + rnd() * 700, 2 + rnd() * 3); } c.fillStyle = 'rgba(20,10,4,.45)'; c.fillRect(0, 645, 2200, 13);
      glow(c, 660, 520, 560, '255,206,128', .75); lines(c, '#b78f45', 12, [600, 664, 600, 480, 670, 420]); c.fillStyle = '#2f6b52'; c.beginPath(); c.moveTo(610, 420); c.lineTo(740, 420); c.lineTo(776, 476); c.lineTo(586, 476); c.fill(); box(c, 604, 474, 154, 8, '#fff0c4'); dot(c, 600, 668, 66, '#b78f45', 13);
      for (const [y, w, k] of [[626, 230, '#7d3a34'], [596, 200, '#35566d'], [568, 216, '#b08c4a']]) box(c, 1590, y, w, 28, k, 4); dot(c, 1470, 560, 66, '#4b7ea0'); dot(c, 1450, 545, 30, '#6d9a62', 22); dot(c, 1492, 584, 24, '#6d9a62', 16); box(c, 1462, 626, 16, 24, '#b78f45'); dot(c, 1470, 654, 44, '#b78f45', 9);
    }
  });

  // An indoor crash laboratory
  Deck.place('crash', {
    at: .56, light: 1.05,
    paint(c, rnd) {
      wash(c, 0, 650, '#3b444e', '#6d7985', '#8b96a0'); lines(c, '#59646f', 12, [0, 250, 2200, 250], [0, 310, 2200, 310]); for (let x = 0; x < 2200; x += 100) lines(c, '#59646f', 7, [x, 310, x + 50, 250, x + 100, 310]);
      for (let x = 130; x < 2200; x += 280) { box(c, x - 74, 316, 148, 34, '#2c343c', 4); box(c, x - 64, 344, 128, 14, '#ffffff', 3); glow(c, x, 356, 250, '240,247,255', .6); }
      for (let x = 0; x < 2200; x += 44) for (let y = 470; y < 640; y += 42) if ((x / 44 + (y - 470) / 42) % 2 < 1 && (x < 560 || x > 1740)) box(c, x, y, 44, 42, '#e9c93e'); else if (x < 560 || x > 1740) box(c, x, y, 44, 42, '#252b31');
      box(c, 620, 452, 1060, 150, '#26343f', 5); box(c, 634, 464, 1032, 126, '#49687a'); for (let x = 806; x < 1660; x += 172) box(c, x, 456, 10, 140, '#26343f'); for (let x = 680; x < 1650; x += 62) { dot(c, x, 540, 13, ['#d9a884', '#8f5f43', '#e2bb99'][x % 3]); box(c, x - 20, 554, 40, 36, ['#e9edf0', '#d9702f', '#5b7f9c'][x % 3], 10); }
      for (const x of [590, 1710]) { lines(c, '#1d2329', 8, [x, 548, x - 38, 660], [x, 548, x + 38, 660], [x, 548, x, 660]); box(c, x - 34, 506, 68, 44, '#1d2329', 6); dot(c, x, 528, 13, '#6fa8c9'); }
      box(c, 0, 636, 2200, 16, '#d9702f'); wash(c, 650, 1200, '#7b858e', '#57616a', '#313940'); for (let x = 130; x < 2200; x += 280) { c.save(); c.translate(x, 700); c.scale(1, .3); glow(c, 0, 0, 220, '240,247,255', .3); c.restore(); }
    }
  });
}
