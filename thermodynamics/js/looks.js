/* The realistic look of each slide in this lesson: the place it stands in. See ../real/rooms.js and ../real/stage.js.
   The house and the pressure cooker set their own at the end of their files. */
Deck.room('boring', 'classroom', { floor: -4.62, focus: [5, 13] });
Deck.room('return', 'classroom', { floor: -4.62, focus: [5, 13] });
Deck.room('temperature', 'lab', { floor: -3.95, focus: [4.5, 11], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('third', 'lab', { floor: -5, focus: [4.5, 11], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('second', 'clocks', { floor: -3.2, scale: .72, focus: [4.5, 11], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('zeroth', 'workshop', { floor: -3.1, focus: [4.5, 11], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('first', 'workshop', { floor: -4.95, focus: [4.5, 11], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('engine', 'workshop', { floor: -2.85, focus: [6, 12] });
Deck.room('phases', 'kitchen', { floor: -4.6, focus: [4, 8], sun: { at: [-9, 13, 10], color: 0xffffff, k: 2.4 } });
Deck.room('fridge', 'dining', { floor: -4.4, scale: .7, focus: [5, 12], hide: ['rug', 'gold'] });
Deck.room('power', 'dusk', { focus: [10, 30], level: .8,
  dress(g) { g.getObjectByName('dusk').visible = false; },
  tick(L) { const k = 1 - .93 * L.g.getObjectByName('dusk').material.uniforms.k.value; L.dome?.material.color.setScalar(k * .3); L.world.environmentIntensity = .25 + .55 * k; L.sun.intensity = .5 + 1.9 * k; },
  sun: { at: [-10, 9, 9], color: 0xffd0a0, k: 2.4, reach: 20 } });
