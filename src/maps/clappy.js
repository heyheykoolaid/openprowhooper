// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3 } = S,
    { kit, trickPark, parts } = S.mapKit;
  // =============================================================== Clappy Park
  // A bright neighbourhood park in a small city block (an original level after the pilot's "urban park" brief): a raised
  // playground plaza in the middle (a three-deck twister slide tower, a spinner, the Clappy Bars, a climbing dome, balance
  // beams, sakura trees), a street ring round it with sidewalks, utility poles and wires, race gates, a footbridge from the
  // plaza to the east rooftops, and an outer ring of low shops and flats with reachable flat roofs, awnings, balconies,
  // alleys with overhead walkways, dumpsters, AC units and pipes. The Trick Park is to the west. x east, z south.
  function buildClappy() {
    const K = kit(),
      { O, box, pipe, ball, disc } = K,
      { frame, bar, slabOU } = parts(K);
    const Y = 0.6; // the plaza deck
    // ---- the plaza: a 24 x 24 m deck 0.6 m up, steps on all four sides
    {
      const o = O('Clappy Plaza', 'deco');
      box(o, v3(0, Y / 2, 0), v3(12, Y / 2, 12), 'concrete');
      for (const [ax, sg] of [
        ['x', 1],
        ['x', -1],
        ['z', 1],
        ['z', -1]
      ])
        for (let i = 0; i < 3; i++) {
          const d = 12 + 0.35 * (i + 0.5),
            hh = (Y * (3 - i)) / 3 / 2;
          box(o, ax === 'x' ? v3(sg * d, hh, 0) : v3(0, hh, sg * d), ax === 'x' ? v3(0.175, hh, 3) : v3(3, hh, 0.175), 'concrete');
        }
    }
    // ---- Twister Tower: three decks on four posts, a slide off each deck in a different direction, ladder rungs
    {
      const cx = -6,
        cz = -6,
        t = O('Twister Tower', 'deco');
      for (const [a, b] of [
        [-1.5, -1.5],
        [1.5, -1.5],
        [-1.5, 1.5],
        [1.5, 1.5]
      ])
        pipe(t, v3(cx + a, Y, cz + b), v3(cx + a, Y + 5.2, cz + b), 0.07, 'paintRed');
      [
        [1.4, 'paintOrange'],
        [2.8, 'paintBlue'],
        [4.2, 'paintGreen']
      ].forEach(([h, m], i) => {
        slabOU(`Twister Deck ${i + 1}`, v3(cx, Y + h, cz), v3(1.5, 0.05, 1.5), m);
        bar('Twister Rail', v3(cx - 1.5, Y + h + 0.9, cz - 1.5), v3(cx + 1.5, Y + h + 0.9, cz - 1.5), 0.03, 'paintRed');
      });
      const sl = O('Twister Slide', 'deco');
      for (const [h, dir, len] of [
        [1.4, 0, 2.6],
        [2.8, 1, 4.2]
      ]) {
        const ang = Math.atan2(h, len),
          L = Math.hypot(h, len) / 2,
          mid = h / 2;
        if (dir === 0) {
          box(sl, v3(cx + 1.5 + len / 2, Y + mid, cz), v3(L, 0.04, 0.45), 'metalSlide', 0, 0, -ang);
          for (const s of [-1, 1])
            box(sl, v3(cx + 1.5 + len / 2, Y + mid + 0.12, cz + s * 0.47), v3(L, 0.12, 0.03), 'paintOrange', 0, 0, -ang);
        }
        if (dir === 1) {
          box(sl, v3(cx, Y + mid, cz + 1.5 + len / 2), v3(0.45, 0.04, L), 'metalSlide', 0, ang, 0);
          for (const s of [-1, 1])
            box(sl, v3(cx + s * 0.47, Y + mid + 0.12, cz + 1.5 + len / 2), v3(0.03, 0.12, L), 'paintBlue', 0, ang, 0);
        }
        /* the top deck's green slide is gone (owner, 2026-11-27: it ran out past the plaza into the street); a rail closes that side */
      }
      pipe(t, v3(cx - 1.5, Y + 4.2 + 0.9, cz - 1.5), v3(cx - 1.5, Y + 4.2 + 0.9, cz + 1.5), 0.025, 'paintRed', { noCollide: true });
      for (let i = 1; i <= 16; i++)
        pipe(t, v3(cx - 1.5, Y + i * 0.28, cz + 1.55), v3(cx - 0.9, Y + i * 0.28, cz + 1.55), 0.015, 'galv', { noCollide: true });
      for (const x of [cx - 1.5, cx - 0.9]) pipe(t, v3(x, Y, cz + 1.55), v3(x, Y + 5.0, cz + 1.55), 0.025, 'galv'); // the ladder's rails
      for (const [h] of [[1.4], [2.8], [4.2]])
        for (const [a, b] of [
          [-1.5, 1.5],
          [1.5, 1.5],
          [-1.5, -1.5]
        ])
          pipe(
            t,
            v3(cx + a, Y + h + 0.9, cz + b),
            v3(cx + (a < 0 && b > 0 ? -0.9 : a), Y + h + 0.9, cz + (b > 0 && a < 0 ? 1.5 : b)),
            0.025,
            'paintRed',
            { noCollide: true }
          );
    }
    // ---- Clappy Spinner: a free-standing round platform with a centre pole and hand poles (trippies round the middle)
    {
      const cx = 6,
        cz = -6,
        o = O('Clappy Spinner', 'deco');
      disc(o, v3(cx, Y + 0.35, cz), 2.0, 0.06, 'paintOrange');
      pipe(o, v3(cx, Y, cz), v3(cx, Y + 0.32, cz), 0.25, 'galv');
      const pole = O('Spinner Pole', 'pole');
      pipe(pole, v3(cx, Y + 0.4, cz), v3(cx, Y + 1.8, cz), 0.08, 'paintBlue');
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2;
        pipe(
          o,
          v3(cx + Math.cos(a) * 1.5, Y + 0.4, cz + Math.sin(a) * 1.5),
          v3(cx + Math.cos(a) * 1.5, Y + 1.25, cz + Math.sin(a) * 1.5),
          0.03,
          'paintRed'
        );
      }
    }
    // ---- the Clappy Bars (monkey bars), a climbing dome and balance beams
    {
      const cx = 6,
        cz = 6,
        o = O('Clappy Bars', 'overunder', { obstacle: { a: v3(cx, 0, cz - 0.4), b: v3(cx, 0, cz + 0.4), under: Y + 2.0, over: Y + 2.1 } });
      for (const z of [cz - 0.4, cz + 0.4]) {
        pipe(o, v3(cx - 2.2, Y + 2.05, z), v3(cx + 2.2, Y + 2.05, z), 0.04, 'paintGreen');
        for (const x of [cx - 2.2, cx + 2.2]) pipe(o, v3(x, Y, z), v3(x, Y + 2.05, z), 0.05, 'paintGreen');
      }
      for (let x = cx - 1.9; x <= cx + 1.95; x += 0.42) pipe(o, v3(x, Y + 2.05, cz - 0.4), v3(x, Y + 2.05, cz + 0.4), 0.025, 'galv');
    }
    {
      const cx = -6,
        cz = 6,
        R = 1.8,
        o = O('Dome Climber', 'deco');
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI;
        let prev = null;
        for (let i = 0; i <= 6; i++) {
          const th = (i / 6) * Math.PI,
            p = v3(cx + Math.cos(a) * Math.cos(th) * R, Y + Math.sin(th) * R, cz + Math.sin(a) * Math.cos(th) * R);
          if (prev) pipe(o, prev, p, 0.025, k % 2 ? 'paintBlue' : 'plasticYellow');
          prev = p;
        }
      }
    }
    for (const [x0, x1, y, z] of [
      [-2, 2, 0.45, 9.5],
      [-1.5, 2.5, 0.7, -9.5]
    ]) {
      const b = bar('Balance Beam', v3(x0, Y + y, z), v3(x1, Y + y, z), 0.06, 'wood');
      for (const x of [x0 + 0.2, (x0 + x1) / 2, x1 - 0.2]) {
        pipe(b, v3(x, Y, z), v3(x, Y + y - 0.05, z), 0.045, 'galv');
        box(b, v3(x, Y + 0.02, z), v3(0.12, 0.02, 0.12), 'metalPlate');
      }
    }
    // ---- sakura trees: four on the plaza corners, more along the outer sidewalks
    let sakN = 0;
    const sakura = (x, z, y0, s) => {
      const tr = O('Sakura Tree', 'pole');
      tr.round = { c: v3(x, 0, z), r: 1.8 * s, under: y0 + 2.2 * s, over: y0 + 5.0 * s };
      tr.obstacle = { a: v3(x - 1.8 * s, 0, z), b: v3(x + 1.8 * s, 0, z), under: y0 + 2.2 * s, over: y0 + 5.0 * s };
      pipe(tr, v3(x, y0, z), v3(x, y0 + 2.9 * s, z), 0.14 * s, 'bark');
      const bm = ['blossom', 'blossom2', 'blossom3'],
        q = sakN++;
      /* three pinks, mixed per tree (2026-11-27) */ ball(tr, v3(x, y0 + 3.7 * s, z), 1.4 * s, bm[q % 3]);
      ball(tr, v3(x + 0.9 * s, y0 + 3.2 * s, z + 0.4), 0.9 * s, bm[(q + 1) % 3]);
      ball(tr, v3(x - 0.8 * s, y0 + 3.4 * s, z - 0.5), 1.0 * s, bm[(q + 2) % 3]);
    };
    for (const [x, z] of [
      [-10, -10],
      [10, -10],
      [-10, 10],
      [10, 10]
    ])
      sakura(x, z, Y, 1);
    // the six on the outer sidewalks stand between the awnings and clear of the utility poles, benches and racks, 1.5 m off the shop
    // fronts, a little smaller: their crowns went through awnings and into the walls (owner, 2026-11-27: "objects … clipping")
    for (const [x, z] of [
      [-9.9, 22.5],
      [9.5, 22.5],
      [22.5, 8.5],
      [22.5, -10],
      [-22.5, 8.5],
      [-10, -22.5]
    ])
      sakura(x, z, 0, 0.8);
    // benches, bins and lamps round the plaza
    for (const [x, z, ry] of [
      [-3, 11, 0],
      [3, 11, 0],
      [-11, 3, Math.PI / 2],
      [11, -3, Math.PI / 2],
      [0, -11, 0]
    ]) {
      const b = O('Bench', 'deco');
      box(b, v3(x, Y + 0.42, z), v3(0.8, 0.04, 0.22), 'wood', ry);
      box(b, v3(x, Y + 0.2, z), v3(0.7, 0.2, 0.05), 'metal', ry);
      const bx = ry ? Math.sign(x) * 0.2 : 0,
        bz = ry ? 0 : Math.sign(z) * 0.2;
      box(b, v3(x + bx, Y + 0.61, z + bz), v3(0.8, 0.15, 0.025), 'wood', ry, 0, 0, { noSurvey: true });
    } /* a back, on the plaza's edge side (2026-11-27) */
    // the lamps stand on the inner sidewalk's corners, 4.5 m from the corner sakura (owner, 2026-11-27: on the plaza's corners, 1.7 m
    // from the trees, they left no room to trippy round either)
    for (const [x, z] of [
      [-13.3, -13.3],
      [13.3, -13.3],
      [-13.3, 13.3],
      [13.3, 13.3]
    ]) {
      const l = O('Park Lamp', 'pole', { light: v3(x, 4.8, z) });
      pipe(l, v3(x, 0, z), v3(x, 4.8, z), 0.06, 'metal');
      ball(l, v3(x, 4.9, z), 0.2, 'lampHead', { noCollide: true });
    }
    // ---- the street ring: sidewalks 12-14 and 22-24, the road between; utility poles and wires; race gates
    const up = O('Utility Pole', 'pole'),
      poles = [];
    for (const t of [-18, -6, 6, 18])
      for (const [x, z] of [
        [t, -23.3],
        [t, 23.3],
        [-23.3, t],
        [23.3, t]
      ]) {
        pipe(up, v3(x, 0, z), v3(x, 8, z), 0.12, 'wood');
        pipe(up, v3(x - 0.7, 7.5, z), v3(x + 0.7, 7.5, z), 0.05, 'wood', { noCollide: true });
        poles.push(v3(x, 7.5, z));
      }
    {
      const w = O('Overhead Wires', 'deco');
      for (const side of ['N', 'S', 'E', 'W']) {
        const P = poles
          .filter(p => (side === 'N' ? p.z < -23 : side === 'S' ? p.z > 23 : side === 'E' ? p.x > 23 : p.x < -23))
          .sort((a, b) => a.x + a.z - (b.x + b.z));
        for (let i = 1; i < P.length; i++)
          O('Overhead Wires', 'overunder', {
            obstacle: { a: v3(P[i - 1].x, 0, P[i - 1].z), b: v3(P[i].x, 0, P[i].z), under: 7.35, over: 7.6 }
          }); // each span an over/under (owner, 2026-11-19)
        for (let i = 1; i < P.length; i++)
          for (const dx of [-0.6, 0.6])
            pipe(
              w,
              v3(P[i - 1].x + (side === 'N' || side === 'S' ? 0 : dx), 7.45, P[i - 1].z + (side === 'N' || side === 'S' ? dx : 0)),
              v3(P[i].x + (side === 'N' || side === 'S' ? 0 : dx), 7.45, P[i].z + (side === 'N' || side === 'S' ? dx : 0)),
              0.008,
              'rubberBlack',
              { noCollide: true }
            );
      }
    }
    frame('Race Gate', 0, 18, 3.2, 2.6, 'z', 'paintRed');
    frame('Race Gate', 0, -18, 3.2, 2.6, 'z', 'paintRed');
    frame('Race Gate', 18, 8, 3.2, 2.6, 'x', 'paintBlue');
    /* east gate: down the street, clear of the footbridge (pilot, 2026-11-17) */ frame('Race Gate', -18, 0, 3.2, 2.6, 'x', 'paintBlue');
    // the footbridge from the plaza's east edge over the street to the east rooftops (5 m up), on two pillars
    {
      const o = slabOU('Footbridge', v3(18, 5.0, -3), v3(6.2, 0.1, 1.2), 'concrete');
      for (const x of [14.5, 21.5]) pipe(o, v3(x, 0, -3), v3(x, 4.9, -3), 0.22, 'concrete');
      for (const z of [-4.15, -1.85]) bar('Footbridge Rail', v3(12, 6.0, z), v3(24, 6.0, z), 0.03, 'galv');
      // lights under the deck (the pilot found it too dark under there): three fittings along the underside, real lights
      for (const x of [13.2, 18, 22.8]) {
        const l = O('Underpass Light', 'deco', { light: v3(x, 4.85, -3), lightColor: 0xfff1d6, lightPower: 22, lightRange: 14 });
        box(l, v3(x, 4.85, -3), v3(0.6, 0.025, 0.12), 'fluoro', 0, 0, 0, { noCollide: true, glow: true });
        box(l, v3(x, 4.8875, -3), v3(0.65, 0.0125, 0.16), 'metal', 0, 0, 0, { noCollide: true });
      }
      // stairs straight up from the plaza onto the bridge's west end (12 steps of 0.5 m, 0.37 m rise), with handrails
      const st = O('Footbridge Stairs', 'deco'),
        N = 12,
        run = 0.5,
        rise = (5.1 - Y) / N,
        x1 = 11.8;
      for (let i = 0; i < N; i++) {
        const top = Y + rise * (i + 1),
          x = x1 - (N - 1 - i) * run - run / 2;
        box(st, v3(x, top / 2, -3), v3(run / 2, top / 2, 0.9), 'concrete');
      }
      for (const z of [-3.85, -2.15]) {
        const a = v3(x1 - N * run, Y + rise + 0.9, z),
          b = v3(x1, 5.1 + 0.9, z);
        pipe(st, a, b, 0.03, 'galv');
        for (let i = 0; i <= 4; i++) {
          const t = i / 4,
            x = a.x + (b.x - a.x) * t;
          pipe(st, v3(x, Y + rise * (1 + (N - 1) * t), z), v3(x, a.y + (b.y - a.y) * t, z), 0.02, 'galv');
        }
      }
    }
    // ---- the outer ring: blocks of shops and flats (24-40 out), alleys 3 m wide between them, overhead walkways
    const blocks = [];
    const side = (name, along, out, n) => {
      const spans =
        name === 'East Shops'
          ? [
              [-40, -22],
              [-19, -4.5],
              [-1.5, 14],
              [17, 40]
            ]
          : [
              [-40, -22],
              [-19, -3],
              [0, 14],
              [17, 40]
            ]; // East Shops' middle alley in line with the footbridge (owner, 2026-11-27)
      spans.forEach(([a0, a1], i) => {
        const h = [4.2, 7.5, 5.4, 9.2, 6.3, 4.8][(i + n) % 6],
          c = (a0 + a1) / 2,
          hl = (a1 - a0) / 2,
          d0 = 24,
          d1 = 40,
          dm = (d0 + d1) / 2;
        const ax = along === 'x',
          ctr = ax ? v3(c, h / 2, out * dm) : v3(out * dm, h / 2, c),
          half = ax ? v3(hl, h / 2, 8) : v3(8, h / 2, hl);
        const o = O(`${name} ${i + 1}`, 'building', { wallNormal: ax ? v3(0, 0, -out) : v3(-out, 0, 0), tall: h, perchHeight: h });
        const art =
          name === 'North Shops' && i === 1
            ? {
                graffiti: 'south',
                art: [
                  { name: 'clappy', x: 0.3, y: 3.6, h: 5.6, rot: -0.03 },
                  { name: 'atlas', x: 0.515, y: 5.66, h: 2.7, w: 2.16, rot: -0.035 },
                  { name: 'heyhey', x: 0.74, y: 3.8, h: 4.2, rot: 0.03 }
                ]
              }
            : name === 'North Shops' && i === 2
              ? {
                  graffiti: 'south',
                  art: [
                    { name: 'byteme', x: 0.18, y: 4.0, h: 2.6, rot: -0.03 },
                    { name: 'fpvyourworld', x: 0.5, y: 3.95, h: 2.7, rot: 0.02 },
                    { name: 'ridgeripper', x: 0.82, y: 4.2, h: 1.35, rot: -0.04 }
                  ]
                }
              : name === 'South Flats' && i === 1
                ? {
                    graffiti: 'north',
                    art: [
                      { name: 'alligatorman', x: 0.3, y: 5.7, h: 4.3, w: 4.2, rot: -0.02 },
                      { name: 'rodfpv', x: 0.74, y: 5.3, h: 2.3, w: 4.1, rot: 0.02 }
                    ]
                  }
                : {}; // friends of the project (owner, 2026-11-19; RodFpv and Alligator Man 2026-11-20)
        box(o, ctr, half, ['brick', 'concrete', 'vConcrete', 'brick'][(i + n) % 4], 0, 0, 0, art);
        blocks.push({ ax, out, a0, a1, h });
        // street face: a shutter or storefront, an awning over it, balconies on the taller ones
        const f = out * d0 - out * 0.02,
          sh = O('Shopfront', 'deco');
        for (let k = 0; k < Math.floor((a1 - a0) / 5); k++) {
          const m = a0 + 2.5 + k * 5;
          box(sh, ax ? v3(m, 1.3, f) : v3(f, 1.3, m), ax ? v3(1.6, 1.3, 0.03) : v3(0.03, 1.3, 1.6), k % 2 ? 'metal' : 'dumpster');
          if (k % 2 === 0) {
            const aw = O('Awning', 'deco');
            box(
              aw,
              ax ? v3(m, 2.85, f - out * 0.6) : v3(f - out * 0.6, 2.85, m),
              ax ? v3(1.9, 0.05, 0.6) : v3(0.6, 0.05, 1.9),
              ['paintRed', 'paintBlue', 'paintGreen', 'paintOrange'][(k + i) % 4]
            );
          }
          if (h > 6 && k % 2 === 1) {
            const bc = O('Balcony', 'deco');
            box(
              bc,
              ax ? v3(m, 4.2, f - out * 0.55) : v3(f - out * 0.55, 4.2, m),
              ax ? v3(1.5, 0.06, 0.55) : v3(0.55, 0.06, 1.5),
              'concrete'
            );
          }
          if ((k + i) % 3 === 0) {
            const vm = O('Vending Machine', 'deco');
            box(
              vm,
              ax ? v3(m + 2.0, 0.9, f - out * 0.4) : v3(f - out * 0.4, 0.9, m + 2.0),
              v3(0.45, 0.9, 0.38),
              ['paintBlue', 'paintRed'][(k + i) % 2]
            );
          }
        }
        // the building itself: windows with sills and a band at each floor on the street face, windows down the alley sides,
        // a parapet round the roof, and roof clutter (AC boxes, a water tank on the tall ones, a stair hut)
        const fz = out * d0,
          P = (m, y, off) => (ax ? v3(m, y, fz - out * off) : v3(fz - out * off, y, m)),
          Sz = (a, y, d) => (ax ? v3(a, y, d) : v3(d, y, a));
        const win = O('Window', 'deco'),
          trim = O('Facade Trim', 'deco'),
          floors = Math.floor(h / 3);
        // no window painted over: a piece with its width given (`w`, metres) keeps the wall behind it clear (the facade's u runs
        // west to east facing south, east to west facing north)
        const behindArt = (m, y) =>
          (art.art || []).some(p => {
            if (!ax) return false;
            const u = ((art.graffiti === 'north' ? a1 - m : m - a0) / (a1 - a0)) * (a1 - a0),
              pw = p.w || p.h * 1.2; // a piece with no width given: about as wide as tall (2026-11-27: a window sat on the HeyHey piece)
            return Math.abs(u - p.x * (a1 - a0)) < pw / 2 + 0.6 && Math.abs(y - p.y) < p.h / 2 + 0.75;
          });
        for (let fl = 1; fl < floors; fl++) {
          const yb = fl * 3;
          box(trim, P(c, yb, 0.06), Sz(hl, 0.06, 0.06), 'concrete');
          for (let m = a0 + 1.5; m < a1 - 1.0; m += 2.4) {
            if (behindArt(m, yb + 1.55)) continue;
            box(win, P(m, yb + 1.55, 0.025), Sz(0.55, 0.72, 0.02), 'glass', 0, 0, 0, { noCollide: true });
            box(win, P(m, yb + 0.78, 0.07), Sz(0.66, 0.04, 0.07), 'concrete');
          }
        }
        for (const e of [a0, a1]) {
          if (e === -40 || e === 40) continue;
          const sx = e === a0 ? -1 : 1;
          for (let fl = 1; fl < floors; fl++)
            for (const dd of [26.5, 30.5, 34.5, 38]) {
              const y = fl * 3 + 1.55,
                pos = ax ? v3(e + sx * 0.025, y, out * dd) : v3(out * dd, y, e + sx * 0.025);
              box(win, pos, ax ? v3(0.02, 0.6, 0.45) : v3(0.45, 0.6, 0.02), 'glass', 0, 0, 0, { noCollide: true });
            }
        }
        {
          const pr = O('Parapet', 'deco'),
            ph = 0.45,
            pt = 0.1;
          box(pr, ax ? v3(c, h + ph / 2, out * (d0 + pt)) : v3(out * (d0 + pt), h + ph / 2, c), Sz(hl, ph / 2, pt), 'concrete');
          box(pr, ax ? v3(c, h + ph / 2, out * (d1 - pt)) : v3(out * (d1 - pt), h + ph / 2, c), Sz(hl, ph / 2, pt), 'concrete');
          for (const e of [a0 + pt, a1 - pt])
            box(pr, ax ? v3(e, h + ph / 2, out * dm) : v3(out * dm, h + ph / 2, e), ax ? v3(pt, ph / 2, 8) : v3(8, ph / 2, pt), 'concrete');
          const rc = O('Rooftop Unit', 'deco'),
            ra = c + (i % 2 ? -1 : 1) * Math.min(4, hl / 3),
            rd = out * (dm + 2);
          box(rc, ax ? v3(ra, h + 0.45, rd) : v3(rd, h + 0.45, ra), v3(0.7, 0.45, 0.55), 'metal');
          box(rc, ax ? v3(ra + 1.8, h + 0.35, rd - out * 1.5) : v3(rd - out * 1.5, h + 0.35, ra + 1.8), v3(0.5, 0.35, 0.5), 'metal');
          if (h > 6) {
            const tk = O('Water Tank', 'overunder'),
              tx = c - (i % 2 ? -1 : 1) * Math.min(5, hl / 2.5),
              tzz = out * (dm - 2),
              tp = ax ? v3(tx, 0, tzz) : v3(tzz, 0, tx);
            // a stand you can see (owner, 2026-11-19: it read as "a floating tire"): four splayed legs on foot plates, X braces
            // between them, a deck under the tank, the tank itself and a cone roof
            const L = [
              [-0.62, -0.62],
              [0.62, -0.62],
              [0.62, 0.62],
              [-0.62, 0.62]
            ];
            for (const [u, w] of L) {
              pipe(tk, v3(tp.x + u * 1.25, h, tp.z + w * 1.25), v3(tp.x + u, h + 1.36, tp.z + w), 0.07, 'rust');
              box(tk, v3(tp.x + u * 1.25, h + 0.02, tp.z + w * 1.25), v3(0.14, 0.02, 0.14), 'metal', 0, 0, 0, { noSurvey: true });
            }
            for (let k = 0; k < 4; k++) {
              const [u0, w0] = L[k],
                [u1, w1] = L[(k + 1) % 4];
              pipe(tk, v3(tp.x + u0 * 1.2, h + 0.15, tp.z + w0 * 1.2), v3(tp.x + u1 * 1.02, h + 1.2, tp.z + w1 * 1.02), 0.025, 'rust', {
                noSurvey: true
              });
              pipe(tk, v3(tp.x + u1 * 1.2, h + 0.15, tp.z + w1 * 1.2), v3(tp.x + u0 * 1.02, h + 1.2, tp.z + w0 * 1.02), 0.025, 'rust', {
                noSurvey: true
              });
            }
            box(tk, v3(tp.x, h + 1.37, tp.z), v3(0.95, 0.04, 0.95), 'metal', 0, 0, 0, { noSurvey: true });
            pipe(tk, v3(tp.x, h + 1.4, tp.z), v3(tp.x, h + 2.9, tp.z), 0.8, 'galv');
            pipe(tk, v3(tp.x, h + 2.9, tp.z), v3(tp.x, h + 3.35, tp.z), 0.86, 'rust', { cone: true, noCollide: true });
            tk.obstacle = { a: v3(tp.x - 0.8, 0, tp.z), b: v3(tp.x + 0.8, 0, tp.z), under: h + 1.35, over: h + 2.9 };
          }
          if (h > 7) {
            const hut = O('Stair Hut', 'deco'),
              hp = ax ? v3(a1 - 2.2, h + 1.15, out * (d1 - 2.2)) : v3(out * (d1 - 2.2), h + 1.15, a1 - 2.2);
            box(hut, hp, v3(1.3, 1.15, 1.3), 'concrete');
            box(hut, v3(hp.x, hp.y + 1.2, hp.z), v3(1.4, 0.06, 1.4), 'metal');
          }
        }
        // AC units and a drain pipe on the alley side
        const ac = O('AC Unit', 'deco'),
          pp = O('Drain Pipe', 'deco');
        for (const e of [a0, a1]) {
          if (e === -40 || e === 40) continue;
          if (name === 'East Shops' && e > -5 && e < -1) continue; // the alley under the Skywalk is kept clear (RodFPV, 2026-11-28: "stuff under the walkway … need to be removed")
          const sx = e === a0 ? -1 : 1;
          box(
            ac,
            ax ? v3(e + sx * 0.3, 2.4, out * 28) : v3(out * 28, 2.4, e + sx * 0.3),
            ax ? v3(0.3, 0.35, 0.5) : v3(0.5, 0.35, 0.3),
            'metal'
          );
          pipe(
            pp,
            ax ? v3(e + sx * 0.1, 0, out * 31) : v3(out * 31, 0, e + sx * 0.1),
            ax ? v3(e + sx * 0.1, h, out * 31) : v3(out * 31, h, e + sx * 0.1),
            0.06,
            'galv'
          );
        }
      });
      // alleys: a dumpster in each, and an overhead walkway across two of them
      [-20.5, name === 'East Shops' ? -3 : -1.5, 15.5].forEach((m, k) => {
        const sky = name === 'East Shops' && k === 1; // the alley under the Skywalk: no dumpster, no old walkway (RodFPV, 2026-11-28)
        const d = sky ? null : O('Dumpster', 'deco');
        if (d)
          box(
            d,
            along === 'x' ? v3(m, 0.65, out * 33) : v3(out * 33, 0.65, m),
            along === 'x' ? v3(0.8, 0.65, 1.0) : v3(1.0, 0.65, 0.8),
            'dumpster'
          );
        if ((k + n) % 2 === 0 && !sky)
          slabOU(
            'Alley Walkway',
            along === 'x' ? v3(m, 3.6, out * 30) : v3(out * 30, 3.6, m),
            along === 'x' ? v3(1.5, 0.08, 0.9) : v3(0.9, 0.08, 1.5),
            'metalPlate'
          );
        O('Alley', 'gap', {
          gap: {
            c: along === 'x' ? v3(m, 1.6, out * 24) : v3(out * 24, 1.6, m),
            n: along === 'x' ? v3(0, 0, 1) : v3(1, 0, 0),
            hu: 1.5,
            hv: 1.6,
            u: along === 'x' ? v3(1, 0, 0) : v3(0, 0, 1)
          }
        });
      });
    };
    side('North Shops', 'x', -1, 0);
    side('South Flats', 'x', 1, 2);
    side('East Shops', 'z', 1, 1);
    side('West Flats', 'z', -1, 3);
    // bike racks and bollards on the inner sidewalk
    for (const [x, z] of [
      [-8, 13.2],
      [8, -13.2]
    ]) {
      const br = O('Bike Rack', 'deco');
      for (let k = 0; k < 4; k++) {
        pipe(br, v3(x - 1.2 + k * 0.8, 0, z), v3(x - 1.2 + k * 0.8, 0.8, z), 0.025, 'galv');
      }
      bar('Bike Rack Rail', v3(x - 1.2, 0.8, z), v3(x + 1.2, 0.8, z), 0.025, 'galv');
    }
    const park = trickPark(K, -46, 0, -1, {
      post: 'galv',
      bar: 'paintRed',
      pole: 'galv',
      slab: 'metalPlate',
      wall: 'concrete',
      tower: 'brick',
      accent: 'plasticYellow',
      glow: false,
      zone: 'concrete'
    });
    // ---- the visual pass (owner, 2026-11-27: "get it all done … make sure all of the helpers are added"): added last, so every key,
    // id and place above is unchanged. Flyable things carry their helpers: trees and the fountain column are poles, the fountain bowl,
    // tree crowns, bike rails and the bus shelter roof are over/unders, the shelter is a gap; benches and cars get low gaps from the
    // Surveyor (legs at the ends, nothing under the middle). Paint, paving, petals, signs and windows never collide.
    {
      const NC = { noCollide: true },
        NS = { noSurvey: true },
        flat = (o, x, y, z, w, d, mat, decal = 1) =>
          o.vis.push({ shape: 'sign', c: v3(x, y, z), w, h: d, rx: -Math.PI / 2, ry: 0, mat, alpha: true, decal });
      // the plaza: pavers with a darker border, rubber pads under the play pieces, sand under the dome (laid on the deck: paint can't show there)
      const pv = O('Plaza Paving', 'deco'),
        D1 = { noCollide: true, decal: 1 },
        D2 = { noCollide: true, decal: 2 };
      box(pv, v3(0, Y + 0.006, 0), v3(11.42, 0.006, 11.42), 'plazaPave', 0, 0, 0, D1); // inside the border, not under it (2026-11-27: the two fought)
      for (const [c, h] of [
        [v3(0, Y + 0.008, -11.7), v3(11.98, 0.008, 0.28)],
        [v3(0, Y + 0.008, 11.7), v3(11.98, 0.008, 0.28)],
        [v3(-11.7, Y + 0.008, 0), v3(0.28, 0.008, 11.4)],
        [v3(11.7, Y + 0.008, 0), v3(0.28, 0.008, 11.42)]
      ])
        box(pv, c, h, 'paveBorder', 0, 0, 0, D1);
      for (const [x, z, hx, hz, m] of [
        [-6, -6, 2.3, 2.3, 'playPad'],
        [6, -6, 2.4, 2.4, 'playPad'],
        [6, 6, 2.8, 1.1, 'playPad'],
        [-6, 6, 2.3, 2.3, 'sand']
      ])
        box(pv, v3(x, Y + 0.01, z), v3(hx, 0.01, hz), m, 0, 0, 0, D2);
      // the fountain: a round basin, a column (a pole: trippies and orbits round it) and a bowl up top (an over/under, flown from any side)
      const fo = O('Fountain', 'deco'),
        FR = 1.65;
      for (let k = 0; k < 16; k++) {
        const a = ((k + 0.5) / 16) * Math.PI * 2,
          L = (2 * FR * Math.sin(Math.PI / 16)) / 2 + 0.03;
        box(fo, v3(Math.cos(a) * FR, Y + 0.19, Math.sin(a) * FR), v3(L, 0.19, 0.11), 'fountainStone', -a - Math.PI / 2, 0, 0, NS);
      }
      disc(fo, v3(0, Y + 0.2, 0), FR - 0.08, 0.02, 'fountainWater');
      const fc = O('Fountain Column', 'pole');
      pipe(fc, v3(0, Y, 0), v3(0, Y + 2.55, 0), 0.16, 'fountainStone');
      ball(fc, v3(0, Y + 2.68, 0), 0.17, 'fountainStone');
      const fb = O('Fountain Bowl', 'overunder');
      fb.round = { c: v3(0, 0, 0), r: 0.8, under: Y + 1.62, over: Y + 1.78 };
      fb.obstacle = { a: v3(-0.8, 0, 0), b: v3(0.8, 0, 0), under: Y + 1.62, over: Y + 1.78 };
      disc(fb, v3(0, Y + 1.7, 0), 0.8, 0.08, 'fountainStone');
      fb.vis.push({ shape: 'disc', c: v3(0, Y + 1.79, 0), r: 0.7, th: 0.012, mat: 'fountainWater', decal: 1 });
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        pipe(
          fo,
          v3(Math.cos(a) * 0.74, Y + 1.66, Math.sin(a) * 0.74),
          v3(Math.cos(a) * 0.86, Y + 0.22, Math.sin(a) * 0.86),
          0.025,
          'fountainWater',
          NC
        );
      } // water falling from the bowl's rim (seen, never hit)
      // four raised planters round it: grass, a stone edge, flowers
      const pl = O('Planter', 'deco');
      for (const [x, z, hx, hz] of [
        [-3.7, 0, 0.7, 1.5],
        [3.7, 0, 0.7, 1.5],
        [0, -3.7, 1.5, 0.7],
        [0, 3.7, 1.5, 0.7]
      ]) {
        box(pl, v3(x, Y + 0.17, z), v3(hx, 0.17, hz), 'planterStone', 0, 0, 0, NS);
        box(pl, v3(x, Y + 0.345, z), v3(hx - 0.1, 0.008, hz - 0.1), 'parkGrass', 0, 0, 0, D1);
        for (let i = 0; i < 16; i++) {
          const u = ((i * 0.618) % 1) * 2 - 1,
            w = ((i * 0.382 + 0.2) % 1) * 2 - 1;
          ball(
            pl,
            v3(x + u * (hx - 0.25), Y + 0.4, z + w * (hz - 0.25)),
            0.06 + (i % 3) * 0.015,
            ['flowerRed', 'flowerYellow', 'flowerWhite', 'flowerPurple'][i % 4],
            NC
          );
        }
      }
      // fallen petals under every sakura
      const pe = O('Fallen Petals', 'deco');
      for (const o of K.objs.filter(q => q.name === 'Sakura Tree')) {
        const c = o.round.c,
          y0 = o.round.under - (2.2 * o.round.r) / 1.8;
        if (y0 > 0.3) {
          const W = 4,
            cl = v => Math.max(-11.9 + W / 2, Math.min(11.9 - W / 2, v));
          flat(pe, cl(c.x + 0.3), y0 + 0.026, cl(c.z), W, W, 'petals', 3);
        } // on the deck, inside its edge (it hung over the steps)
        else {
          const acrossX = Math.abs(c.x) > Math.abs(c.z),
            a = (Math.abs(acrossX ? c.x : c.z) > 22.9 ? 23.02 : 13) * Math.sign(acrossX ? c.x : c.z),
            S2 = 1.8; // on the sidewalk, kerb to wall
          for (const t of [-0.9, 0.9]) flat(pe, acrossX ? a : c.x + t, 0.022, acrossX ? c.z + t : a, S2, S2, 'petals', 2);
        }
      }
      // the street: kerbs, the inner sidewalk, lane dashes, crosswalks at the four stairs, manholes
      const kb = O('Kerb', 'deco');
      for (const d of [14, 22]) {
        box(kb, v3(0, 0.06, -d), v3(d + 0.1, 0.06, 0.1), 'kerb', 0, 0, 0, NS);
        box(kb, v3(0, 0.06, d), v3(d + 0.1, 0.06, 0.1), 'kerb', 0, 0, 0, NS);
        box(kb, v3(-d, 0.06, 0), v3(0.1, 0.06, d - 0.1), 'kerb', 0, 0, 0, NS);
        box(kb, v3(d, 0.06, 0), v3(0.1, 0.06, d - 0.1), 'kerb', 0, 0, 0, NS);
      }
      const mh = O('Manhole', 'deco');
      for (const [x, z] of [
        [-9, 17],
        [10.5, -19],
        [19, -10],
        [-19.2, 11],
        [16.5, 19.5]
      ])
        flat(mh, x, 0.012, z, 0.75, 0.75, 'manhole', 1);
      // the shops: a lit window with a glass door, a sign over the awning (not over the murals), a white valance on each awning
      const sw = O('Shop Window', 'deco'),
        sg = O('Shop Sign', 'deco'),
        va = O('Awning Valance', 'deco'),
        SHOP_KINDS = ['cafe', 'ramen', 'boba', 'books', 'flowers', 'arcade', 'whoop', 'laundry'];
      let si = 0; // worldview.js PARK_SHOPS
      for (const [name, along, out, n] of [
        ['North Shops', 'x', -1, 0],
        ['South Flats', 'x', 1, 2],
        ['East Shops', 'z', 1, 1],
        ['West Flats', 'z', -1, 3]
      ])
        (name === 'East Shops'
          ? [
              [-40, -22],
              [-19, -4.5],
              [-1.5, 14],
              [17, 40]
            ]
          : [
              [-40, -22],
              [-19, -3],
              [0, 14],
              [17, 40]
            ]
        ).forEach(([a0, a1], i) => {
          const ax = along === 'x',
            ry = ax ? (out < 0 ? 0 : Math.PI) : out > 0 ? -Math.PI / 2 : Math.PI / 2,
            mural = (name === 'North Shops' && (i === 1 || i === 2)) || (name === 'South Flats' && i === 1);
          for (let k = 0; k < Math.floor((a1 - a0) / 5); k += 2) {
            const m = a0 + 2.5 + k * 5,
              P = (d, y) => (ax ? v3(m, y, out * d) : v3(out * d, y, m)),
              kind = SHOP_KINDS[(si++ * 3 + n) % SHOP_KINDS.length];
            sw.vis.push({ shape: 'sign', c: P(24 - 0.062, 1.32), w: 3.1, h: 2.45, ry, mat: 'shopWin_' + kind, decal: 1 });
            if (!mural) sg.vis.push({ shape: 'sign', c: P(24 - 0.012, 3.4), w: 3.0, h: 0.56, ry, mat: 'shopSign_' + kind, decal: 1 });
            box(
              va,
              ax ? v3(m, 2.72, out * 22.767) : v3(out * 22.767, 2.72, m),
              ax ? v3(1.9, 0.13, 0.012) : v3(0.012, 0.13, 1.9),
              'signWhite',
              0,
              0,
              0,
              NC
            ); /* in front of the awning's edge (it was half inside it) */
          }
        });
      // street trees in pits along the inner sidewalk (each a pole with its crown an over/under, like the sakura)
      const street = (x, z) => {
        const tr = O('Street Tree', 'pole');
        tr.round = { c: v3(x, 0, z), r: 1.1, under: 2.3, over: 4.5 };
        tr.obstacle = { a: v3(x - 1.1, 0, z), b: v3(x + 1.1, 0, z), under: 2.3, over: 4.5 };
        pipe(tr, v3(x, 0, z), v3(x, 2.7, z), 0.09, 'bark');
        ball(tr, v3(x, 3.4, z), 1.05, 'streetLeaf');
        ball(tr, v3(x + 0.5, 3.0, z + 0.3), 0.6, 'streetLeaf');
        ball(tr, v3(x - 0.45, 3.1, z - 0.35), 0.65, 'streetLeaf');
        box(tr, v3(x, 0.014, z), v3(0.6, 0.012, 0.6), 'soil', 0, 0, 0, { noCollide: true, decal: 1 });
      };
      // none near the corners, where the plaza's sakura and lamps already stand (owner, 2026-11-27: "too crowded around the lightpoles … no space
      // to trippy"): six, each with room to circle
      for (const x of [-5, 5]) street(x, 13.2);
      for (const x of [-5, 4.5]) street(x, -13.2);
      street(13.2, 5);
      street(-13.2, 4.2);
      // benches with backs on the outer sidewalk (legs at the ends: a low gap under each), a bin beside each
      const bench = (x, z, ry, bx, bz) => {
        const b = O('Bench', 'deco'),
          c = Math.cos(ry),
          s = Math.sin(ry);
        box(b, v3(x, 0.44, z), v3(0.8, 0.04, 0.22), 'wood', ry);
        for (const u of [-0.7, 0.7]) box(b, v3(x + u * c, 0.2, z - u * s), v3(0.04, 0.2, 0.2), 'metal', ry);
        box(b, v3(x + bx, 0.75, z + bz), v3(0.8, 0.15, 0.025), 'wood', ry, 0, 0, NS);
        for (const u of [-0.7, 0.7]) box(b, v3(x + u * c + bx, 0.6, z - u * s + bz), v3(0.02, 0.14, 0.018), 'metal', ry, 0, 0, NS); // inside the back's faces (the same faces fought)
        const bn = O('Bin', 'deco');
        pipe(bn, v3(x + 1.25 * c, 0, z - 1.25 * s), v3(x + 1.25 * c, 0.8, z - 1.25 * s), 0.24, 'binGreen');
      };
      bench(-12, -22.55, 0, 0, -0.2);
      bench(11.5, 22.55, 0, 0, 0.2);
      bench(22.55, 11, Math.PI / 2, 0.2, 0);
      bench(-22.55, -12, Math.PI / 2, -0.2, 0);
      // bike racks (their rails are over/unders, like the two by the plaza)
      for (const [x, z, ax] of [
        [-12, 22.7, 'x'],
        [-22.7, 12, 'z']
      ]) {
        const br = O('Bike Rack', 'deco'),
          A = ax === 'x' ? v3(x - 1.2, 0.8, z) : v3(x, 0.8, z - 1.2),
          B2 = ax === 'x' ? v3(x + 1.2, 0.8, z) : v3(x, 0.8, z + 1.2);
        for (let k = 0; k < 4; k++) {
          const t = k / 3;
          pipe(
            br,
            v3(A.x + (B2.x - A.x) * t, 0, A.z + (B2.z - A.z) * t),
            v3(A.x + (B2.x - A.x) * t, 0.8, A.z + (B2.z - A.z) * t),
            0.025,
            'galv'
          );
        }
        bar('Bike Rack Rail', A, B2, 0.025, 'galv');
      }
      // the bus stop: a roof on four posts (an over/under), a glass back, a sign on a post; flown through end to end (a gap)
      {
        const bx = 11.5,
          bz = -22.9,
          st = slabOU('Bus Shelter Roof', v3(bx, 2.46, bz), v3(1.35, 0.05, 0.68), 'metal');
        for (const [u, w] of [
          [-1.25, -0.58],
          [1.25, -0.58],
          [-1.25, 0.58],
          [1.25, 0.58]
        ])
          pipe(st, v3(bx + u, 0, bz + w), v3(bx + u, 2.41, bz + w), 0.04, 'galv');
        box(st, v3(bx, 1.33, bz - 0.6), v3(1.2, 1.0, 0.012), 'shelterGlass', 0, 0, 0, NS);
        const bs = O('Bus Stop Sign', 'pole');
        pipe(bs, v3(bx + 2.1, 0, bz + 0.5), v3(bx + 2.1, 2.6, bz + 0.5), 0.035, 'galv');
        box(bs, v3(bx + 2.1, 2.35, bz + 0.5), v3(0.012, 0.22, 0.22), 'busSign', 0, 0, 0, NS);
        O('Bus Shelter', 'gap', { gap: { c: v3(bx, 1.25, bz + 0.07), n: v3(1, 0, 0), hu: 0.45, hv: 1.1, u: v3(0, 0, 1) } });
      }
      // parked cars along the kerbs (the Surveyor finds the gap under each)
      for (const [x, z, alongX, col] of [
        [12, 20.9, true, 'carRed'],
        [-12, -20.9, true, 'carBlue'],
        [5.5, -20.9, true, 'carSilver'],
        [20.9, -12, false, 'carBlack'],
        [-20.9, 11, false, 'carRed']
      ]) {
        const c = O('Parked Car', 'deco');
        box(c, v3(x, 0.62, z), alongX ? v3(2.3, 0.36, 0.9) : v3(0.9, 0.36, 2.3), col);
        box(c, alongX ? v3(x - 0.2, 1.2, z) : v3(x, 1.2, z - 0.2), alongX ? v3(1.25, 0.25, 0.82) : v3(0.82, 0.25, 1.25), 'carGlass');
        box(c, alongX ? v3(x - 0.2, 1.47, z) : v3(x, 1.47, z - 0.2), alongX ? v3(1.2, 0.03, 0.8) : v3(0.8, 0.03, 1.2), col, 0, 0, 0, NS);
        for (const d of [-1.45, 1.45])
          pipe(
            c,
            alongX ? v3(x + d, 0.33, z - 0.92) : v3(x - 0.92, 0.33, z + d),
            alongX ? v3(x + d, 0.33, z + 0.92) : v3(x + 0.92, 0.33, z + d),
            0.32,
            'rubberBlack',
            NS
          );
      }
    }
    // ---- the footbridge after JD's "The Bridge" (owner, 2026-11-27, via RodFPV): a campus footbridge in dark steel. A portal frame at
    // each end of the deck (two square posts on concrete plinths, a beam 3 m over the deck), a tower of two masts beside the street with
    // two crossbeams and finials, stays from the mast tops down to the deck edges, dark railing posts, a pale panelled deck with dark
    // joints and dark fascia beams. The deck, its rails and pillars are unchanged (Footbridge stays the K.W.A.D. object; every piece is
    // named "Footbridge …" so a call on it counts for it). Helpers: the portal beams and tower beams are over/unders, the masts poles,
    // the portals and the tower gaps. Stays are drawn only (like the street wires).
    {
      const BZ = -3,
        DY = 5.1,
        NS = { noSurvey: true },
        ND = { noCollide: true },
        dark = 'darkMetal';
      for (const [px, nm] of [
        [12.45, 'West'],
        [23.55, 'East']
      ]) {
        const pt = O('Footbridge Portal Post', 'deco');
        for (const z of [BZ - 1.02, BZ + 1.02]) {
          box(pt, v3(px, DY + 0.12, z), v3(0.16, 0.12, 0.16), 'concrete', 0, 0, 0, NS);
          box(pt, v3(px, DY + 0.24 + 1.4, z), v3(0.09, 1.4, 0.09), dark, 0, 0, 0, NS);
        }
        const bm = O('Footbridge Portal', 'overunder', {
          obstacle: { a: v3(px, 0, BZ - 1.11), b: v3(px, 0, BZ + 1.11), under: DY + 3.04 - 0.1, over: DY + 3.04 + 0.1 }
        });
        box(bm, v3(px, DY + 3.04 + 0.0, BZ), v3(0.1, 0.1, 1.11), dark);
        O('Footbridge Portal ' + nm, 'gap', { gap: { c: v3(px, DY + 1.65, BZ), n: v3(1, 0, 0), hu: 0.78, hv: 1.22, u: v3(0, 0, 1) } });
      }
      // the tower: two masts in the street at x 19.6, either side of the deck, two crossbeams above it, finials, stays to the deck edges
      const TX = 19.6,
        MZ = [BZ - 3.2, BZ + 3.2],
        TOP = 13.2;
      for (const z of MZ) {
        const m = O('Footbridge Mast', 'pole');
        pipe(m, v3(TX, 0, z), v3(TX, TOP, z), 0.19, dark);
        box(m, v3(TX, 0.2, z), v3(0.42, 0.2, 0.42), 'concrete', 0, 0, 0, NS);
        pipe(m, v3(TX, TOP, z), v3(TX, TOP + 0.9, z), 0.12, dark, { cone: true, noCollide: true });
      }
      for (const [y, nm] of [
        [9.4, 'Footbridge Tower Beam'],
        [12.4, 'Footbridge Tower Top']
      ])
        bar(nm, v3(TX, y, MZ[0] + 0.2), v3(TX, y, MZ[1] - 0.2), 0.13, dark);
      O('Footbridge Tower', 'gap', {
        gap: { c: v3(TX, (6.15 + 9.2) / 2, BZ), n: v3(1, 0, 0), hu: 2.9, hv: (9.2 - 6.15) / 2, u: v3(0, 0, 1) }
      });
      O('Footbridge Tower Top Gap', 'gap', { gap: { c: v3(TX, 10.9, BZ), n: v3(1, 0, 0), hu: 2.9, hv: 1.25, u: v3(0, 0, 1) } });
      const st = O('Footbridge Stays', 'deco');
      for (const z of MZ) {
        const side = z < BZ ? -1.17 : 1.17;
        for (const dx of [-6.2, -3.9, 3.0]) pipe(st, v3(TX, TOP - 0.35, z), v3(TX + dx, DY + 0.06, BZ + side), 0.014, 'galv', ND);
      }
      // the deck: pale panels with dark joints every 1.5 m (decals), dark fascia beams on both edges, railing posts every 1.5 m
      const dk = O('Footbridge Deck Finish', 'deco');
      box(dk, v3(18, DY + 0.004, BZ), v3(6.15, 0.004, 1.15), 'plazaPave', 0, 0, 0, { noCollide: true, decal: 1 });
      for (let x = 12.75; x <= 23.3; x += 1.5)
        box(dk, v3(x, DY + 0.009, BZ), v3(0.03, 0.004, 1.15), dark, 0, 0, 0, { noCollide: true, decal: 2 });
      for (const z of [BZ - 1.23, BZ + 1.23]) box(dk, v3(18, DY - 0.24, z), v3(6.2, 0.22, 0.03), dark, 0, 0, 0, NS);
      for (let x = 13.2; x <= 23.0; x += 1.5)
        for (const z of [BZ - 1.15, BZ + 1.15]) box(dk, v3(x, DY + 0.45, z), v3(0.025, 0.45, 0.025), dark, 0, 0, 0, NS);
    }
    // ---- East Campus (owner, 2026-11-27: "Grow map east!", for a longer walkway; "make sure everything works for our tricks too"): the
    // map grows from x 40 to x 98. The footbridge's walk goes on: the Skywalk down the alley between East Shops 2 and 3 (5.1 m up, on
    // beams into both walls), the Campus Bridge over the new East Lane (portals, a tower of two masts, stays, like the footbridge), and
    // through Campus Hall by its Breezeway (a ground-floor Arcade under it) onto a terrace and stairs down to the quad: ~60 m of walkway.
    // Lecture Hall and the Library beside it, the quad behind (trees, a bell tower on the hall, a colonnade, an arch, a flagpole,
    // benches, lamps), a low wall at the east end. Every trick piece is tagged: decks, roofs and beams over/unders, masts, trees,
    // lamps and the flagpole poles, openings gaps, the halls buildings (walls, dives, perches). Added last: nothing before it moves.
    {
      const NS = { noSurvey: true },
        NC = { noCollide: true },
        dark = 'darkMetal',
        BZ = -3,
        DY = 5.1;
      const deckFinish = (nm, x0, x1) => {
        const dk = O(nm, 'deco'),
          cx = (x0 + x1) / 2,
          hx = (x1 - x0) / 2 - 0.05;
        box(dk, v3(cx, DY + 0.004, BZ), v3(hx, 0.004, 1.15), 'plazaPave', 0, 0, 0, { noCollide: true, decal: 1 });
        for (let x = x0 + 1.5; x < x1 - 0.3; x += 1.5)
          box(dk, v3(x, DY + 0.009, BZ), v3(0.03, 0.004, 1.15), dark, 0, 0, 0, { noCollide: true, decal: 2 });
      };
      const rails = (nm, x0, x1) => {
        for (const z of [BZ - 1.12, BZ + 1.12]) bar(nm, v3(x0, 6.0, z), v3(x1, 6.0, z), 0.03, 'galv');
        const rp = O(nm + ' Post', 'deco');
        for (let x = x0 + 0.75; x < x1 - 0.2; x += 1.5)
          for (const z of [BZ - 1.12, BZ + 1.12]) box(rp, v3(x, DY + 0.45, z), v3(0.025, 0.45, 0.025), dark, 0, 0, 0, NS);
      };
      // the Skywalk: down the alley (z -3..0) from the footbridge's end to the shops' back, on cross beams into both walls
      slabOU('Skywalk', v3(32.1, 5.0, BZ), v3(7.9, 0.1, 1.2), 'concrete'); // down the alley (z -4.5..-1.5), on the footbridge's line
      {
        const bm = O('Skywalk Beam', 'deco');
        for (const x of [26, 30, 34, 38]) box(bm, v3(x, 4.8, BZ), v3(0.08, 0.1, 1.5), dark, 0, 0, 0, NS);
      }
      deckFinish('Skywalk Finish', 24.2, 40);
      rails('Skywalk Rail', 24.25, 40);
      for (const x of [28, 36]) {
        const lt = O('Skywalk Light', 'deco'); // under the deck, like the footbridge's (they hung in mid-air: owner, 2026-11-27)
        box(lt, v3(x, 4.8875, BZ), v3(0.55, 0.0125, 0.14), 'metal', 0, 0, 0, { noCollide: true });
        box(lt, v3(x, 4.85, BZ), v3(0.5, 0.025, 0.1), 'fluoro', 0, 0, 0, { noCollide: true, glow: true });
      }
      // the Campus Bridge over East Lane: pillars on the sidewalks, a portal at each end, a tower of two masts in the lane, stays
      {
        const o = slabOU('Campus Bridge', v3(46, 5.0, BZ), v3(6, 0.1, 1.2), 'concrete');
        for (const x of [41.2, 50.8]) pipe(o, v3(x, 0, BZ), v3(x, 4.9, BZ), 0.22, 'concrete');
      }
      deckFinish('Campus Bridge Finish', 40, 52);
      rails('Campus Bridge Rail', 40, 51.8);
      {
        const fc = O('Campus Bridge Fascia', 'deco');
        for (const z of [BZ - 1.23, BZ + 1.23]) box(fc, v3(46, DY - 0.24, z), v3(6, 0.22, 0.03), dark, 0, 0, 0, NS);
      }
      for (const [px, nm] of [
        [40.8, 'West'],
        [51.25, 'East']
      ]) {
        const pt = O('Campus Bridge Portal Post', 'deco');
        for (const z of [BZ - 1.02, BZ + 1.02]) {
          box(pt, v3(px, DY + 0.12, z), v3(0.16, 0.12, 0.16), 'concrete', 0, 0, 0, NS);
          box(pt, v3(px, DY + 0.24 + 1.4, z), v3(0.09, 1.4, 0.09), dark, 0, 0, 0, NS);
        }
        const bm = O('Campus Bridge Portal', 'overunder', {
          obstacle: { a: v3(px, 0, BZ - 1.11), b: v3(px, 0, BZ + 1.11), under: DY + 2.94, over: DY + 3.14 }
        });
        box(bm, v3(px, DY + 3.04, BZ), v3(0.1, 0.1, 1.11), dark);
        O('Campus Bridge Portal ' + nm, 'gap', { gap: { c: v3(px, DY + 1.65, BZ), n: v3(1, 0, 0), hu: 0.78, hv: 1.22, u: v3(0, 0, 1) } });
      }
      {
        const TX = 46,
          MZ = [BZ - 3.2, BZ + 3.2],
          TOP = 13.2;
        for (const z of MZ) {
          const m = O('Campus Bridge Mast', 'pole');
          pipe(m, v3(TX, 0, z), v3(TX, TOP, z), 0.19, dark);
          box(m, v3(TX, 0.2, z), v3(0.42, 0.2, 0.42), 'concrete', 0, 0, 0, NS);
          pipe(m, v3(TX, TOP, z), v3(TX, TOP + 0.9, z), 0.12, dark, { cone: true, noCollide: true });
        }
        for (const [y, nm] of [
          [9.4, 'Campus Bridge Tower Beam'],
          [12.4, 'Campus Bridge Tower Top']
        ])
          bar(nm, v3(TX, y, MZ[0] + 0.2), v3(TX, y, MZ[1] - 0.2), 0.13, dark);
        O('Campus Bridge Tower', 'gap', {
          gap: { c: v3(TX, (6.15 + 9.2) / 2, BZ), n: v3(1, 0, 0), hu: 2.9, hv: (9.2 - 6.15) / 2, u: v3(0, 0, 1) }
        });
        O('Campus Bridge Tower Top Gap', 'gap', { gap: { c: v3(TX, 10.9, BZ), n: v3(1, 0, 0), hu: 2.9, hv: 1.25, u: v3(0, 0, 1) } });
        const st = O('Campus Bridge Stays', 'deco');
        for (const z of MZ) {
          const side = z < BZ ? -1.17 : 1.17;
          for (const dx of [-5.2, -2.9, 2.9, 5.2]) pipe(st, v3(TX, TOP - 0.35, z), v3(TX + dx, DY + 0.06, BZ + side), 0.014, 'galv', NC);
        }
      }
      // windows on a face (drawn only; the clean-up below drops any that run into another block)
      const windows = (face, ax, a0, a1, h, skip) => {
        const win = O('Window', 'deco');
        for (let fl = 0; (fl + 1) * 3 <= h - 0.6; fl++)
          for (let m = a0 + 2; m <= a1 - 1.9; m += 3) {
            const y = fl * 3 + 1.75;
            if (skip && skip(m, y)) continue;
            box(
              win,
              ax === 'x' ? v3(face, y, m) : v3(m, y, face),
              ax === 'x' ? v3(0.02, 0.7, 0.55) : v3(0.55, 0.7, 0.02),
              'glass',
              0,
              0,
              0,
              NC
            );
          }
      };
      const parapet = (x0, x1, z0, z1, h) => {
        const pr = O('Parapet', 'deco'),
          ph = 0.45,
          t = 0.1,
          cx = (x0 + x1) / 2,
          cz = (z0 + z1) / 2;
        box(pr, v3(cx, h + ph / 2, z0 + t), v3((x1 - x0) / 2, ph / 2, t), 'concrete');
        box(pr, v3(cx, h + ph / 2, z1 - t), v3((x1 - x0) / 2, ph / 2, t), 'concrete');
        box(pr, v3(x0 + t, h + ph / 2, cz), v3(t, ph / 2, (z1 - z0) / 2 - 2 * t), 'concrete');
        box(pr, v3(x1 - t, h + ph / 2, cz), v3(t, ph / 2, (z1 - z0) / 2 - 2 * t), 'concrete');
      };
      const hall = (name, x0, x1, z0, z1, h, mat) => {
        const o = O(name, 'building', { wallNormal: v3(-1, 0, 0), tall: h, perchHeight: h });
        box(o, v3((x0 + x1) / 2, h / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, h / 2, (z1 - z0) / 2), mat);
        parapet(x0, x1, z0, z1, h);
        return o;
      };
      // Campus Hall (x 52..66, z -18..15, 12 m) with the Breezeway (z -3..0, 5.1..8.5 m) through it and the Arcade under that
      const HX0 = 52,
        HX1 = 66,
        HH = 12;
      const hs = hall('Campus Hall', HX0, HX1, -18, BZ - 1.5, HH, 'brick');
      hall('Campus Hall', HX0, HX1, BZ + 1.5, 15, HH, 'brick');
      box(hs, v3(59, 10.25, BZ), v3(7, 1.75, 1.5), 'brick'); // over the breezeway
      {
        const pr = O('Parapet', 'deco');
        box(pr, v3(HX0 + 0.1, HH + 0.225, BZ), v3(0.1, 0.225, 1.5), 'concrete');
        box(pr, v3(HX1 - 0.1, HH + 0.225, BZ), v3(0.1, 0.225, 1.5), 'concrete');
      }
      slabOU('Campus Breezeway Floor', v3(59, 4.95, BZ), v3(7, 0.15, 1.5), 'concrete');
      deckFinish('Campus Breezeway Finish', HX0, HX1);
      {
        const lt = O('Breezeway Light', 'deco', { light: v3(59, 8.2, BZ), lightColor: 0xfff1d6, lightPower: 22, lightRange: 14 });
        for (const x of [54.5, 59, 63.5]) box(lt, v3(x, 8.48, BZ), v3(0.6, 0.02, 0.1), 'fluoro', 0, 0, 0, { noCollide: true, glow: true });
        for (const x of [55, 63]) box(lt, v3(x, 4.78, BZ), v3(0.5, 0.02, 0.1), 'fluoro', 0, 0, 0, { noCollide: true, glow: true });
      }
      O('Campus Breezeway', 'gap', { gap: { c: v3(HX0, 6.8, BZ), n: v3(1, 0, 0), hu: 1.35, hv: 1.6, u: v3(0, 0, 1) } });
      O('Campus Arcade', 'gap', { gap: { c: v3(HX0, 2.35, BZ), n: v3(1, 0, 0), hu: 1.35, hv: 2.25, u: v3(0, 0, 1) } });
      const inStair = (m, y) => m > BZ + 1 && m < BZ + 10.5 && y < 6;
      windows(HX0 - 0.025, 'x', -18, BZ - 1.5, HH);
      windows(HX0 - 0.025, 'x', BZ + 1.5, 15, HH);
      windows(HX1 + 0.025, 'x', -18, BZ - 1.5, HH);
      windows(HX1 + 0.025, 'x', BZ + 1.5, 15, HH, inStair);
      // the bell tower on the hall's roof: four posts, a roof (an over/under), its opening a gap
      {
        const bx = 59,
          bz = 8,
          y0 = HH,
          bt = slabOU('Bell Tower Roof', v3(bx, y0 + 3.7, bz), v3(1.55, 0.14, 1.55), 'roofTar');
        for (const [u, w] of [
          [-1.25, -1.25],
          [1.25, -1.25],
          [-1.25, 1.25],
          [1.25, 1.25]
        ])
          pipe(bt, v3(bx + u, y0, bz + w), v3(bx + u, y0 + 3.56, bz + w), 0.12, 'concrete');
        box(bt, v3(bx, y0 + 0.12, bz), v3(1.5, 0.12, 1.5), 'concrete', 0, 0, 0, NS);
        pipe(bt, v3(bx, y0 + 3.84, bz), v3(bx, y0 + 5.6, bz), 0.9, 'roofTar', { cone: true, noCollide: true });
        O('Bell Tower', 'gap', { gap: { c: v3(bx, y0 + 1.9, bz), n: v3(1, 0, 0), hu: 1.0, hv: 1.55, u: v3(0, 0, 1) } });
      }
      // the terrace out of the breezeway, stairs down along the hall's east face to the quad
      {
        const tr = slabOU('Campus Terrace', v3(67.2, 5.0, BZ), v3(1.2, 0.1, 1.2), 'concrete');
        for (const z of [BZ - 1.05, BZ + 1.05]) pipe(tr, v3(68.25, 0, z), v3(68.25, 4.9, z), 0.1, 'concrete');
        deckFinish('Campus Terrace Finish', HX1, 68.4);
        const rl = O('Terrace Rail', 'deco');
        pipe(rl, v3(68.35, 6.0, BZ - 1.15), v3(68.35, 6.0, BZ + 1.15), 0.03, 'galv', NS);
        pipe(rl, v3(HX1 + 0.05, 6.0, BZ - 1.15), v3(68.35, 6.0, BZ - 1.15), 0.03, 'galv', NS);
        for (const [x, z] of [
          [68.35, BZ - 1.15],
          [68.35, BZ + 1.15],
          [67.2, BZ - 1.15]
        ])
          pipe(rl, v3(x, DY, z), v3(x, 6.0, z), 0.025, dark, NS);
        const sc = O('Campus Stairs', 'deco'),
          N = 17,
          rise = DY / N,
          run = 0.5;
        const z0 = BZ + 1.5;
        for (let k = 0; k < N - 1; k++) {
          const top = DY - rise * (k + 1);
          box(sc, v3(67.2, top / 2, z0 + k * run + run / 2), v3(1.2, top / 2, run / 2), 'stairStone', 0, 0, 0, NS);
        }
        pipe(sc, v3(68.35, 6.0, z0), v3(68.35, 0.9 + rise, z0 + (N - 1) * run), 0.03, 'galv', NS);
      }
      // Lecture Hall and the Library on the lane, passages between them and Campus Hall
      hall('Lecture Hall', 52, 74, -40, -22, 9, 'concrete');
      hall('Library', 52, 74, 19, 40, 7.5, 'brick');
      windows(51.975, 'x', -40, -22, 9);
      windows(51.975, 'x', 19, 40, 7.5);
      windows(74.025, 'x', -40, -22, 9);
      windows(74.025, 'x', 19, 40, 7.5);
      windows(-22 + 0.025, 'z', 52, 74, 9);
      windows(19 - 0.025, 'z', 52, 74, 7.5);
      O('Campus Passage', 'gap', { gap: { c: v3(52, 2.6, -20), n: v3(1, 0, 0), hu: 1.85, hv: 2.5, u: v3(0, 0, 1) } });
      O('Campus Passage', 'gap', { gap: { c: v3(52, 2.6, 17), n: v3(1, 0, 0), hu: 1.85, hv: 2.5, u: v3(0, 0, 1) } });
      // the shops' backs face the lane now: windows on them (drawn only)
      [
        [-40, -22, 7.5],
        [-19, -4.5, 5.4],
        [-1.5, 14, 9.2],
        [17, 40, 6.3]
      ].forEach(([a0, a1, h]) => windows(40.025, 'x', a0, a1, h));
      // the quad: trees (poles, their crowns over/unders), the colonnade (its roof an over/under, flown end to end: a gap), an arch,
      // the flagpole, lamps, benches, a low wall at the east end
      const qtree = (x, z) => {
        const tr = O('Quad Tree', 'pole');
        tr.round = { c: v3(x, 0, z), r: 1.6, under: 3.0, over: 6.0 };
        tr.obstacle = { a: v3(x - 1.6, 0, z), b: v3(x + 1.6, 0, z), under: 3.0, over: 6.0 };
        pipe(tr, v3(x, 0, z), v3(x, 3.6, z), 0.14, 'bark');
        ball(tr, v3(x, 4.5, z), 1.5, 'streetLeaf');
        ball(tr, v3(x + 0.8, 4.0, z + 0.4), 0.9, 'streetLeaf');
        ball(tr, v3(x - 0.7, 4.1, z - 0.6), 0.95, 'streetLeaf');
        box(tr, v3(x, 0.014, z), v3(0.8, 0.012, 0.8), 'soil', 0, 0, 0, { noCollide: true, decal: 1 });
      };
      for (const [x, z] of [
        [76, -12],
        [76, 12],
        [89, -12],
        [89, 12],
        [80, 30],
        [80, -31]
      ])
        qtree(x, z);
      // the Campus Truss (owner, 2026-11-27, after a video: "the cool truss/over under structure would look better than the covered
      // pathway"): 13 white portal frames 3 m apart (each a frame: an over/under and a gap), a braced girder on top of them (chords,
      // verticals, side and top diagonals), the whole run an over/under across it; the sides between the posts are open to weave
      {
        const cx = 94,
          z0 = -18,
          z1 = 18,
          W = 3,
          H = 3.0,
          G = 4.1,
          hw = W / 2 + 0.09,
          tw = 'trussWhite',
          NS2 = { noSurvey: true };
        for (let z = z0; z <= z1 + 0.01; z += 3) frame('Truss Frame', cx, z, W, H, 'x', tw);
        O('Campus Truss', 'overunder', { obstacle: { a: v3(cx, 0, z0 - 0.1), b: v3(cx, 0, z1 + 0.1), under: H, over: G + 0.06 } });
        const tr = O('Campus Truss Girder', 'deco');
        for (const x of [cx - hw, cx + hw]) {
          pipe(tr, v3(x, H + 0.18, z0), v3(x, H + 0.18, z1), 0.06, tw, NS2);
          pipe(tr, v3(x, G, z0), v3(x, G, z1), 0.06, tw, NS2);
          for (let z = z0; z <= z1 + 0.01; z += 3) pipe(tr, v3(x, H + 0.18, z), v3(x, G, z), 0.045, tw, NS2);
          for (let z = z0, k = 0; z < z1 - 0.01; z += 3, k++)
            pipe(tr, v3(x, k % 2 ? G : H + 0.18, z), v3(x, k % 2 ? H + 0.18 : G, z + 3), 0.035, tw, NS2);
        }
        for (let z = z0; z <= z1 + 0.01; z += 3) pipe(tr, v3(cx - hw, G, z), v3(cx + hw, G, z), 0.045, tw, NS2);
        for (let z = z0, k = 0; z < z1 - 0.01; z += 3, k++)
          pipe(tr, v3(cx - hw, G, z + (k % 2 ? 3 : 0)), v3(cx + hw, G, z + (k % 2 ? 0 : 3)), 0.035, tw, NS2);
        for (let z = z0; z <= z1 + 0.01; z += 3)
          for (const x of [cx - hw, cx + hw]) box(tr, v3(x, 0.06, z), v3(0.2, 0.06, 0.2), 'concrete', 0, 0, 0, NS2);
      }
      // the Trippy Training Towers (owner, same day: "the big spiral structure would look cool as a big public sculpture"; named by the
      // owner, "copy and reverse it on the other side"): a steel mast (a pole) with 96 slats 5 m long round it, each 9 deg on and 16 cm up
      // from the last: 2.4 turns, 16 m tall, on a plinth; the north one turns one way, the south one the other. The slats collide and
      // are kept off the Surveyor (96 over/unders each would be noise); they are for orbits and trippies, and flying through the turns
      for (const [sx, sz, sg, nm] of [
        [87, -28, 1, 'Trippy Training Tower North'],
        [87, 28, -1, 'Trippy Training Tower South']
      ]) {
        // stretched (RodFPV, 2026-11-28: "the spiral/trippy thing is kinda tight. Maybe stretch it longer?"): the same 2.4 turns over
        // 26 m, not 16: each slat 27 cm up from the last, so the two ramps of the double spiral are 5.4 m apart (they were 3.2)
        const sp = O(nm, 'pole'),
          N = 96,
          RISE = 0.27,
          TOPY = 0.9 + N * RISE + 0.4;
        pipe(sp, v3(sx, 0, sz), v3(sx, TOPY, sz), 0.18, 'sculptSteel');
        pipe(sp, v3(sx, TOPY, sz), v3(sx, TOPY + 1.0, sz), 0.12, 'sculptSteel', { cone: true, noCollide: true });
        box(sp, v3(sx, 0.25, sz), v3(1.4, 0.25, 1.4), 'concrete', 0, 0, 0, { noSurvey: true });
        for (let k = 0; k < N; k++)
          box(sp, v3(sx, 0.9 + k * RISE, sz), v3(2.5, 0.04, 0.22), 'sculptSteel', (sg * k * Math.PI) / 20, 0, 0, { noSurvey: true });
      }
      frame('Campus Arch', 82, 22, 3.0, 3.2, 'x', dark);
      {
        const fp = O('Campus Flagpole', 'pole');
        pipe(fp, v3(84, 0, 3), v3(84, 11, 3), 0.07, 'galv');
        box(fp, v3(84, 0.15, 3), v3(0.5, 0.15, 0.5), 'concrete', 0, 0, 0, NS);
        box(fp, v3(85.07, 10.2, 3), v3(1.0, 0.585, 0.012), 'signWhite', 0, 0, 0, NC); // the IGOW flag (owner, 2026-11-27): the logo on both faces
        for (const [dz, ry] of [
          [0.0135, 0],
          [-0.0135, Math.PI]
        ])
          fp.vis.push({ shape: 'sign', c: v3(85.07, 10.2, 3 + dz), w: 1.98, h: 1.16, ry, mat: 'igowFlag', decal: 1 });
      }
      for (const [x, z, lit] of [
        [70.5, 6.2, 1],
        [80, -1.5, 0],
        [88, 6.2, 1],
        [80, -22, 0]
      ]) {
        const l = O('Campus Lamp', 'pole', lit ? { light: v3(x, 4.2, z), lightColor: 0xfff1d6, lightPower: 26, lightRange: 18 } : {});
        pipe(l, v3(x, 0, z), v3(x, 4.2, z), 0.06, 'metal');
        ball(l, v3(x, 4.3, z), 0.2, 'lampHead', NC);
      }
      for (const [x, z, ry, bx, bz] of [
        [78, 10.1, 0, 0, 0.2],
        [86, 10.1, 0, 0, 0.2],
        [78, -6, 0, 0, -0.2]
      ]) {
        const b = O('Bench', 'deco'),
          c = Math.cos(ry),
          s = Math.sin(ry);
        box(b, v3(x, 0.44, z), v3(0.8, 0.04, 0.22), 'wood', ry);
        for (const u of [-0.7, 0.7]) box(b, v3(x + u * c, 0.2, z - u * s), v3(0.04, 0.2, 0.2), 'metal', ry);
        box(b, v3(x + bx, 0.75, z + bz), v3(0.8, 0.15, 0.025), 'wood', ry, 0, 0, NS);
        for (const u of [-0.7, 0.7]) box(b, v3(x + u * c + bx, 0.6, z - u * s + bz), v3(0.02, 0.14, 0.018), 'metal', ry, 0, 0, NS);
      }
      {
        const cw = O('Campus Wall', 'wall', { wallNormal: v3(-1, 0, 0) });
        box(cw, v3(98.2, 0.6, 0), v3(0.2, 0.6, 40), 'brick');
        box(cw, v3(98.2, 1.25, 0), v3(0.26, 0.05, 40), 'concrete', 0, 0, 0, NS);
      }
      // the Rooftop Pagoda on Lecture Hall (owner, 2026-11-27, after a video of an open-frame pavilion; "on top of Lecture Hall", then "i
      // don't like it neon … a wooden beam structure, kinda pagoda style"): timber posts and beams on the roof (9 m up), 16 x 14 m; a flared
      // lower roof all round from the eaves (4.2 m up) in to an upper storey set 2.6 m in, a hipped upper roof, upswept corners, a finial.
      // Open inside: in through the lower bays, up the well, out through the upper bays. Helpers: posts are poles, the eave beams and the
      // whole roof over/unders, every lower and upper bay a gap and the well a flat gap
      {
        // stretched (owner, 2026-11-28: "can we stretch out the structure on the roof more"; RodFPV did not like it as it was): the whole
        // roof (20 x 16 m, was 16 x 14), 5 m bays, a lower storey 6 m tall (was 4.2) and an upper one 3.6 m (was 2.4), the upper set 3 m in
        const X0 = 53,
          X1 = 73,
          Z0 = -39,
          Z1 = -23,
          B = 9.0,
          EV = B + 6.0,
          RL = B + 3.0,
          IN = 3.0,
          U0 = EV + 1.1,
          UE = EV + 4.7,
          RG = UE + 2.6,
          BAY = (X1 - X0) / 4,
          ZM = (Z0 + Z1) / 2,
          XM = (X0 + X1) / 2;
        const wd = 'pagodaPost',
          post = 'pagodaPost',
          NSP = { noSurvey: true },
          NCP = { noCollide: true };
        const ix0 = X0 + IN,
          ix1 = X1 - IN,
          iz0 = Z0 + IN,
          iz1 = Z1 - IN;
        // the lower storey: posts every 4 m along the long sides, 7 m on the ends; eave beams all round (the long ones over/unders)
        for (const x of [X0, X0 + BAY, X0 + 2 * BAY, X0 + 3 * BAY, X1])
          for (const z of [Z0, Z1]) {
            const po = O('Pagoda Post', 'pole');
            pipe(po, v3(x, B, z), v3(x, EV, z), 0.13, post);
            box(po, v3(x, B + 0.1, z), v3(0.26, 0.1, 0.26), 'stairStone', 0, 0, 0, NSP);
          }
        for (const x of [X0, X1]) {
          const po = O('Pagoda Post', 'pole');
          pipe(po, v3(x, B, ZM), v3(x, EV, ZM), 0.13, post);
          box(po, v3(x, B + 0.1, ZM), v3(0.26, 0.1, 0.26), 'stairStone', 0, 0, 0, NSP);
        }
        for (const z of [Z0, Z1]) bar('Pagoda Eave', v3(X0 - 0.2, EV, z), v3(X1 + 0.2, EV, z), 0.14, wd);
        const pb = O('Pagoda Beam', 'deco');
        for (const x of [X0, X1]) pipe(pb, v3(x, EV, Z0 - 0.2), v3(x, EV, Z1 + 0.2), 0.14, wd, NSP);
        // a rail round the lower storey at RL (owner, same day: "it needs to have the double stacked 'windows'"): every bay two windows
        for (const z of [Z0, Z1]) bar('Pagoda Rail', v3(X0, RL, z), v3(X1, RL, z), 0.09, post);
        for (const x of [X0, X1]) pipe(pb, v3(x, RL, Z0), v3(x, RL, Z1), 0.09, post, NSP);
        // the flared lower roof as a frame of red beams (owner, same day: "the roofs look weird, can we just make it out of the red"): a ring
        // at the upper storey's base, a ring at the overhang's edge 1.4 m past the eaves, rafters between them every ~2 m, hips to the corners
        {
          const ov = 1.4,
            yi = U0,
            yo = EV - 0.25,
            lr = O('Pagoda Lower Roof', 'deco'),
            r = 0.075,
            ox0 = X0 - ov,
            ox1 = X1 + ov,
            oz0 = Z0 - ov,
            oz1 = Z1 + ov;
          const ring = (x0, x1, z0, z1, y) => {
            pipe(lr, v3(x0, y, z0), v3(x1, y, z0), r, post, NSP);
            pipe(lr, v3(x0, y, z1), v3(x1, y, z1), r, post, NSP);
            pipe(lr, v3(x0, y, z0), v3(x0, y, z1), r, post, NSP);
            pipe(lr, v3(x1, y, z0), v3(x1, y, z1), r, post, NSP);
          };
          ring(ix0, ix1, iz0, iz1, yi);
          ring(ox0, ox1, oz0, oz1, yo);
          for (let k = 0; k <= 5; k++) {
            const x = ix0 + ((ix1 - ix0) * k) / 5,
              xo = ox0 + ((ox1 - ox0) * k) / 5;
            pipe(lr, v3(x, yi, iz0), v3(xo, yo, oz0), r, post, NSP);
            pipe(lr, v3(x, yi, iz1), v3(xo, yo, oz1), r, post, NSP);
          }
          for (let k = 1; k <= 3; k++) {
            const z = iz0 + ((iz1 - iz0) * k) / 4,
              zo = oz0 + ((oz1 - oz0) * k) / 4;
            pipe(lr, v3(ix0, yi, z), v3(ox0, yo, zo), r, post, NSP);
            pipe(lr, v3(ix1, yi, z), v3(ox1, yo, zo), r, post, NSP);
          }
        }
        // the upper storey: posts on the lower roof's inner edge, eave beams all round (over/unders), then the hipped roof and a finial
        for (const x of [ix0, XM, ix1])
          for (const z of [iz0, iz1]) {
            const po = O('Pagoda Post', 'pole');
            pipe(po, v3(x, U0 - 0.1, z), v3(x, UE, z), 0.11, post);
          }
        for (const z of [iz0, iz1]) bar('Pagoda Upper Eave', v3(ix0 - 0.2, UE, z), v3(ix1 + 0.2, UE, z), 0.12, wd);
        for (const x of [ix0, ix1]) pipe(pb, v3(x, UE, iz0 - 0.2), v3(x, UE, iz1 + 0.2), 0.12, wd, NSP);
        {
          const ov = 1.0,
            yo = UE - 0.2,
            ur = O('Pagoda Upper Roof', 'deco'),
            xr0 = XM - 3.0,
            xr1 = XM + 3.0,
            r = 0.075,
            ox0 = ix0 - ov,
            ox1 = ix1 + ov,
            oz0 = iz0 - ov,
            oz1 = iz1 + ov;
          // the hipped upper roof as red beams too: an edge ring, a ridge, rafters down both long slopes, hips and end rafters, a finial
          for (const [a, b] of [
            [
              [ox0, oz0],
              [ox1, oz0]
            ],
            [
              [ox0, oz1],
              [ox1, oz1]
            ],
            [
              [ox0, oz0],
              [ox0, oz1]
            ],
            [
              [ox1, oz0],
              [ox1, oz1]
            ]
          ])
            pipe(ur, v3(a[0], yo, a[1]), v3(b[0], yo, b[1]), r, post, NSP);
          pipe(ur, v3(xr0, RG, ZM), v3(xr1, RG, ZM), 0.1, post, NSP);
          for (let k = 0; k <= 4; k++) {
            const x = xr0 + ((xr1 - xr0) * k) / 4,
              xo = ox0 + (ox1 - ox0) * (0.2 + (0.6 * k) / 4);
            pipe(ur, v3(x, RG, ZM), v3(xo, yo, oz0), r, post, NSP);
            pipe(ur, v3(x, RG, ZM), v3(xo, yo, oz1), r, post, NSP);
          }
          for (const [xr, xo] of [
            [xr0, ox0],
            [xr1, ox1]
          ]) {
            pipe(ur, v3(xr, RG, ZM), v3(xo, yo, ZM), r, post, NSP);
            pipe(ur, v3(xr, RG, ZM), v3(xo, yo, oz0), r, post, NSP);
            pipe(ur, v3(xr, RG, ZM), v3(xo, yo, oz1), r, post, NSP);
          }
          O('Pagoda Roof', 'overunder', { obstacle: { a: v3(ox0, 0, ZM), b: v3(ox1, 0, ZM), under: UE - 0.2, over: RG + 0.1 } });
        }
        // the gaps: the lower bays, the upper bays, the well between the storeys
        const win = (c0, n, u, hu) => {
          for (const [lo, hi] of [
            [B + 0.25, RL - 0.15],
            [RL + 0.15, EV - 0.25]
          ])
            O('Pagoda Window', 'gap', { gap: { c: v3(c0.x, (lo + hi) / 2, c0.z), n, hu, hv: (hi - lo) / 2, u } });
        };
        for (const z of [Z0, Z1])
          for (let x = X0; x < X1 - 0.1; x += BAY) win(v3(x + BAY / 2, 0, z), v3(0, 0, 1), v3(1, 0, 0), BAY / 2 - 0.25);
        for (const x of [X0, X1])
          for (const z of [Z0 + (Z1 - Z0) / 4, Z1 - (Z1 - Z0) / 4]) win(v3(x, 0, z), v3(1, 0, 0), v3(0, 0, 1), (Z1 - Z0) / 4 - 0.3);
        for (const z of [iz0, iz1])
          for (const x of [(ix0 + XM) / 2, (XM + ix1) / 2])
            O('Pagoda Upper Window', 'gap', {
              gap: {
                c: v3(x, (U0 + 0.15 + UE - 0.2) / 2, z),
                n: v3(0, 0, 1),
                hu: (ix1 - ix0) / 4 - 0.25,
                hv: (UE - 0.2 - U0 - 0.15) / 2,
                u: v3(1, 0, 0)
              }
            });
        for (const x of [ix0, ix1])
          O('Pagoda Upper Window', 'gap', {
            gap: {
              c: v3(x, (U0 + 0.15 + UE - 0.2) / 2, ZM),
              n: v3(1, 0, 0),
              hu: (iz1 - iz0) / 2 - 0.25,
              hv: (UE - 0.2 - U0 - 0.15) / 2,
              u: v3(0, 0, 1)
            }
          });
        O('Pagoda Well', 'gap', {
          gap: { c: v3(XM, EV + 0.3, ZM), n: v3(0, 1, 0), hu: (ix1 - ix0) / 2 - 0.3, hv: (iz1 - iz0) / 2 - 0.3, u: v3(1, 0, 0) }
        });
      }
      // East Lane: kerbs, parked cars (a low gap under each), the lane's own crosswalk
      {
        const kb = O('Kerb', 'deco');
        for (const x of [42, 50]) box(kb, v3(x, 0.06, 0), v3(0.1, 0.06, 40), 'kerb', 0, 0, 0, NS);
      }
      for (const [x, z, col] of [
        [43.1, 14, 'carSilver'],
        [48.9, -16, 'carRed'],
        [43.1, -28, 'carBlue']
      ]) {
        const c = O('Parked Car', 'deco');
        box(c, v3(x, 0.62, z), v3(0.9, 0.36, 2.3), col);
        box(c, v3(x, 1.2, z - 0.2), v3(0.82, 0.25, 1.25), 'carGlass');
        box(c, v3(x, 1.47, z - 0.2), v3(0.8, 0.03, 1.2), col, 0, 0, 0, NS);
        for (const d of [-1.45, 1.45]) pipe(c, v3(x - 0.92, 0.33, z + d), v3(x + 0.92, 0.33, z + d), 0.32, 'rubberBlack', NS);
      }
    }
    // drawn-only clean-up where the corner blocks overlap and where balconies meet windows (owner, 2026-11-27: "textures … just on its
    // surface"). Colliders are never touched: only what is drawn. Each corner of the outer ring has two blocks in the same square, the
    // lower one's faces in the same planes as the taller one's: the lower one's pieces stop at the taller block's face (or go, if they
    // are wholly inside it), and a window that runs into another block (or a balcony) is not drawn.
    {
      const bb = v => {
        const [rx, ry, rz] = v.euler || [0, 0, 0];
        if (v.shape !== 'box' || rx || ry || rz) return null;
        return { x0: v.c.x - v.h.x, x1: v.c.x + v.h.x, y0: v.c.y - v.h.y, y1: v.c.y + v.h.y, z0: v.c.z - v.h.z, z1: v.c.z + v.h.z };
      };
      const hit = (a, b, e = 0.001) =>
        a.x0 < b.x1 - e && a.x1 > b.x0 + e && a.y0 < b.y1 - e && a.y1 > b.y0 + e && a.z0 < b.z1 - e && a.z1 > b.z0 + e;
      const inBox = (a, b) =>
        a.x0 >= b.x0 - 1e-3 &&
        a.x1 <= b.x1 + 1e-3 &&
        a.y0 >= b.y0 - 1e-3 &&
        a.y1 <= b.y1 + 1e-3 &&
        a.z0 >= b.z0 - 1e-3 &&
        a.z1 <= b.z1 + 1e-3;
      const BL = K.objs
        .filter(o => o.kind === 'building' && o.vis[0])
        .map(o => ({ o, b: bb(o.vis[0]) }))
        .filter(x => x.b);
      const BAL = K.objs.filter(o => o.name === 'Balcony').flatMap(o => o.vis.map(bb).filter(Boolean));
      const DEC = new Set(['Window', 'Parapet', 'Facade Trim', 'Rooftop Unit', 'AC Unit', 'Stair Hut']);
      for (const o of K.objs.filter(q => q.name === 'Balcony'))
        o.vis = o.vis.map(v => {
          const c = v3(v.c.x, v.c.y, v.c.z),
            h = v3(v.h.x, v.h.y, v.h.z),
            ax = Math.abs(c.x) > Math.abs(c.z) ? 'x' : 'z',
            sg = Math.sign(c[ax]),
            far = Math.abs(c[ax]) + h[ax];
          if (far < 24 && far > 23.9) {
            const near = Math.abs(c[ax]) - h[ax];
            c[ax] = (sg * (near + 24)) / 2;
            h[ax] = (24 - near) / 2;
          }
          return { ...v, c, h };
        }); // drawn up to the wall (it stood 2 cm off it)
      for (const o of K.objs) {
        if (!(o.kind === 'building' || DEC.has(o.name))) continue;
        o.vis = o.vis.flatMap(v => {
          let a = bb(v);
          if (!a) return [v];
          if (o.name === 'Window' && (BL.some(k => hit(a, k.b)) || BAL.some(q => hit(a, q)))) return [];
          for (const k of BL) {
            if (k.o === o || !hit(a, k.b) || a.y1 > k.b.y1 + 1e-3) continue;
            if (inBox(a, k.b)) return [];
            const ax = a.x1 - a.x0 >= a.z1 - a.z0 ? 'x' : 'z',
              lo = a[ax + '0'],
              hi = a[ax + '1'];
            const nlo = k.b[ax + '0'] <= lo + 1e-3 ? Math.max(lo, k.b[ax + '1']) : lo,
              nhi = k.b[ax + '1'] >= hi - 1e-3 ? Math.min(hi, k.b[ax + '0']) : hi; // end on the taller block's face: no face left in the same plane as its own
            if (nhi - nlo < 0.02) return [];
            const c = v3(v.c.x, v.c.y, v.c.z),
              h = v3(v.h.x, v.h.y, v.h.z);
            c[ax] = (nlo + nhi) / 2;
            h[ax] = (nhi - nlo) / 2;
            v = { ...v, c, h };
            a = bb(v);
          }
          return [v];
        });
      }
    }
    // ---- the Tower Crane and its building site (owner, 2026-11-28: "a big realistic crane"): a hammerhead tower crane behind the North
    // Shops, added last so nothing before it moves. A 2 m lattice mast on a ballasted cross base, 34 m to the slewing ring; the cab; a
    // tower top with tie bars; a 45 m lattice jib reaching over the shops to the north street, its trolley and hook holding a steel beam
    // over the street; a counter-jib with the hoist and counterweights. On the fenced site: a steel frame going up, site offices, stores.
    // Helpers: the mast and the hoist rope are poles, the jib, counter-jib and hanging beam over/unders (their unders only count near them)
    {
      const NSc = { noSurvey: true },
        NCc = { noCollide: true },
        CY = 'craneYellow',
        MX = 6,
        MZ = -53,
        H = 34,
        TH = (12 * Math.PI) / 180,
        d = v3(Math.sin(TH), 0, Math.cos(TH)),
        sd = v3(d.z, 0, -d.x),
        at = (f, y, l = 0) => v3(MX + d.x * f + sd.x * l, y, MZ + d.z * f + sd.z * l),
        ry = TH; // along the jib = local z
      // the base: a concrete pad, a steel cross with ballast blocks
      {
        const b = O('Crane Base', 'deco');
        box(b, v3(MX, 0.2, MZ), v3(3.6, 0.2, 3.6), 'concrete');
        for (const r of [0, Math.PI / 2]) box(b, v3(MX, 0.55, MZ), v3(3.3, 0.15, 0.22), CY, r, 0, 0, NSc);
        for (const [x, z] of [
          [-2.3, -2.3],
          [2.3, -2.3],
          [-2.3, 2.3],
          [2.3, 2.3]
        ])
          for (let k = 0; k < 3; k++) box(b, v3(MX + x, 0.72 + k * 0.62, MZ + z), v3(0.95, 0.3, 0.95), 'concrete', 0, 0, 0, NSc);
        for (const [x, z] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ])
          pipe(b, v3(MX + x * 2.9, 0.7, MZ + z * 2.9), v3(MX + x, 5.2, MZ + z), 0.07, CY, NSc);
      }
      // the mast: four chords, a ring and a zigzag every 2 m, the ladder up the middle (the pole) with rest platforms
      {
        const m = O('Crane Mast Frame', 'deco'),
          C = [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1]
          ];
        for (const [x, z] of C) pipe(m, v3(MX + x, 0.4, MZ + z), v3(MX + x, H, MZ + z), 0.09, CY, NSc);
        for (let y = 2.4, k = 0; y <= H + 0.01; y += 2, k++)
          for (let i = 0; i < 4; i++) {
            const a = C[i],
              b = C[(i + 1) % 4],
              up = (k + i) % 2;
            pipe(m, v3(MX + a[0], y, MZ + a[1]), v3(MX + b[0], y, MZ + b[1]), 0.04, CY, NSc);
            if (y + 2 <= H + 0.01)
              pipe(m, v3(MX + a[0], y + (up ? 0 : 2), MZ + a[1]), v3(MX + b[0], y + (up ? 2 : 0), MZ + b[1]), 0.035, CY, NSc);
          }
        const l = O('Crane Mast', 'pole');
        pipe(l, v3(MX, 0.4, MZ), v3(MX, H, MZ), 0.14, 'galv');
        for (let y = 1; y < H; y += 0.5) box(l, v3(MX, y, MZ), v3(0.26, 0.015, 0.015), 'galv', 0, 0, 0, { ...NCc, ...NSc });
        for (let y = 8.4; y < H - 2; y += 8) box(l, v3(MX + 0.45, y, MZ), v3(0.5, 0.03, 0.95), 'galv', 0, 0, 0, NSc);
      }
      // the slewing unit, the turntable deck, the cab hung beside the jib's foot
      const JB = H + 1.5; // the jib's bottom chords
      {
        const t = O('Crane Turntable', 'deco');
        box(t, v3(MX, H + 0.3, MZ), v3(1.25, 0.3, 1.25), 'rubberBlack', 0, 0, 0, NSc);
        box(t, v3(MX, H + 0.95, MZ), v3(1.45, 0.35, 1.7), CY, ry, 0, 0, NSc);
        const cc = at(1.2, H + 1.0, 2.1);
        box(t, cc, v3(0.75, 0.95, 1.05), CY, ry, 0, 0, NSc);
        box(t, at(2.27, H + 1.2, 2.1), v3(0.66, 0.6, 0.02), 'glass', ry, 0, 0, NCc);
        box(t, at(1.3, H + 1.2, 2.87), v3(0.02, 0.6, 0.85), 'glass', ry, 0, 0, NCc);
        box(t, at(1.3, H + 1.2, 1.33), v3(0.02, 0.6, 0.85), 'glass', ry, 0, 0, NCc);
        box(t, at(1.2, H + 2.0, 2.1), v3(0.85, 0.04, 1.15), 'signWhite', ry, 0, 0, { ...NCc, ...NSc });
        box(t, at(-0.3, H + 0.08, 2.1), v3(0.8, 0.03, 0.45), 'galv', ry, 0, 0, NSc); // the cab's landing
      }
      // the tower top (cat head): four legs to an apex, the tie bars down to the jib and the counter-jib
      const AP = v3(MX - d.x * 0.3, H + 10.5, MZ - d.z * 0.3),
        JL = 45,
        CL = 14,
        JT = JB + 1.3; // the jib's top chord
      {
        const a = O('Crane Tower Top', 'deco');
        for (const [f, l] of [
          [1, 0.85],
          [1, -0.85],
          [-1.2, 0.85],
          [-1.2, -0.85]
        ])
          pipe(a, at(f, H + 1.3, l), AP, 0.08, CY, NSc);
        for (const y of [0.35, 0.65]) {
          const q = (f, l) => {
            const b = at(f, H + 1.3, l);
            return v3(b.x + (AP.x - b.x) * y, b.y + (AP.y - b.y) * y, b.z + (AP.z - b.z) * y);
          };
          pipe(a, q(1, 0.85), q(1, -0.85), 0.035, CY, NSc);
          pipe(a, q(-1.2, 0.85), q(-1.2, -0.85), 0.035, CY, NSc);
          pipe(a, q(1, 0.85), q(-1.2, 0.85), 0.035, CY, NSc);
          pipe(a, q(1, -0.85), q(-1.2, -0.85), 0.035, CY, NSc);
        }
        for (const f of [0.38, 0.8]) pipe(a, AP, at(JL * f, JT, 0), 0.04, CY, NSc); // jib ties
        for (const l of [-0.7, 0.7]) pipe(a, AP, at(-CL + 1.2, JB + 0.25, l), 0.04, CY, NSc); // counter-jib ties
        pipe(a, AP, v3(AP.x, AP.y + 1.6, AP.z), 0.025, 'galv', NCc);
        ball(a, v3(AP.x, AP.y + 0.25, AP.z), 0.14, 'craneLamp', { noCollide: true, glow: true });
      }
      // the jib: a triangle of three chords (the two lower ones the trolley's rails), laced every 2.5 m
      {
        const j = O('Crane Jib', 'overunder'),
          W = 0.65,
          ST = 2.5;
        for (const l of [-W, W]) pipe(j, at(1.2, JB, l), at(JL, JB, l), 0.07, CY);
        pipe(j, at(1.2, JT, 0), at(JL - 1.5, JT, 0), 0.08, CY);
        pipe(j, at(JL - 1.5, JT, 0), at(JL, JB + 0.1, 0), 0.06, CY, NSc);
        for (let f = 1.2, k = 0; f < JL - 1.5 - 0.01; f += ST, k++) {
          const g = Math.min(JL - 1.5, f + ST);
          pipe(j, at(f, JB, -W), at(f, JB, W), 0.03, CY, NSc);
          pipe(j, at(f, JB, k % 2 ? W : -W), at(g, JB, k % 2 ? -W : W), 0.025, CY, NSc);
          for (const l of [-W, W]) {
            pipe(j, at(f, JB, l), at((f + g) / 2, JT, 0), 0.03, CY, NSc);
            pipe(j, at((f + g) / 2, JT, 0), at(g, JB, l), 0.03, CY, NSc);
          }
        }
        pipe(j, at(JL, JB, -W), at(JL, JB, W), 0.04, CY, NSc);
        ball(j, at(JL, JB + 0.45, 0), 0.12, 'craneLamp', { noCollide: true, glow: true });
        const a = at(1.2, 0, 0),
          b = at(JL, 0, 0);
        j.obstacle = { a, b, under: JB - 0.1, over: JT + 0.1, floor: JB - 8 };
      }
      // the counter-jib: a deck with rails, the hoist winch and its cabinet, the counterweight slabs hung at the end
      {
        const c = O('Crane Counter-jib', 'overunder');
        for (const l of [-0.8, 0.8]) pipe(c, at(-1.2, JB, l), at(-CL, JB, l), 0.08, CY);
        box(c, at(-(CL + 1.2) / 2, JB + 0.1, 0), v3(0.8, 0.03, (CL - 1.2) / 2), 'galv', ry);
        for (const l of [-0.85, 0.85]) {
          pipe(c, at(-1.4, JB + 1.1, l), at(-CL, JB + 1.1, l), 0.02, 'galv', NSc);
          for (let f = 1.4; f <= CL + 0.01; f += 2.1) pipe(c, at(-f, JB + 0.1, l), at(-f, JB + 1.1, l), 0.018, 'galv', NSc);
        }
        box(c, at(-5.2, JB + 0.75, 0), v3(0.6, 0.6, 0.9), 'galv', ry, 0, 0, NSc); // the hoist winch
        pipe(c, at(-5.2, JB + 0.75, -0.55), at(-5.2, JB + 0.75, 0.55), 0.42, 'rubberBlack', NSc);
        box(c, at(-7.4, JB + 0.85, 0.3), v3(0.3, 0.7, 0.45), 'signWhite', ry, 0, 0, NSc); // the switch cabinet
        for (let k = 0; k < 5; k++) box(c, at(-CL + 0.45 + k * 0.62, JB - 0.75, 0), v3(0.95, 1.3, 0.27), 'concrete', ry, 0, 0, NSc);
        c.obstacle = { a: at(-1.2, 0, 0), b: at(-CL, 0, 0), under: JB - 2.1, over: JB + 1.2, floor: JB - 10 };
      }
      // the trolley at three quarters of the jib, the hoist rope (a pole) and hook block, and a steel beam slung under it over the street
      {
        const F = JL * 0.75,
          HY = 13.2,
          t = O('Crane Trolley', 'deco');
        box(t, at(F, JB - 0.16, 0), v3(0.8, 0.09, 0.75), 'galv', ry, 0, 0, NSc);
        for (const [f, l] of [
          [-0.55, -0.65],
          [0.55, -0.65],
          [-0.55, 0.65],
          [0.55, 0.65]
        ])
          pipe(t, at(F + f, JB - 0.02, l - 0.06), at(F + f, JB - 0.02, l + 0.06), 0.09, 'rubberBlack', NCc);
        pipe(t, at(1.4, JB - 0.12, 0), at(JL - 0.4, JB - 0.12, 0), 0.012, 'rubberBlack', NCc); // the trolley rope
        const r = O('Crane Hoist Rope', 'pole');
        pipe(r, at(F, JB - 0.25, 0), at(F, HY + 0.5, 0), 0.03, 'rubberBlack');
        const h = O('Crane Hook', 'deco');
        box(h, at(F, HY + 0.2, 0), v3(0.22, 0.34, 0.3), CY, ry, 0, 0, NSc);
        pipe(h, at(F, HY + 0.2, -0.24), at(F, HY + 0.2, 0.24), 0.2, 'rubberBlack', NCc);
        pipe(h, at(F, HY - 0.14, 0), at(F, HY - 0.5, 0), 0.05, 'paintRed', NSc);
        pipe(h, at(F, HY - 0.5, 0), at(F + 0.16, HY - 0.6, 0), 0.05, 'paintRed', NCc);
        const BY = HY - 2.6,
          ld = bar('Crane Load', at(F, BY, -3.2), at(F, BY, 3.2), 0.16, 'steelPrimer');
        ld.obstacle.floor = BY - 6;
        for (const l of [-2.2, 2.2]) pipe(ld, at(F, HY - 0.55, 0), at(F, BY + 0.16, l), 0.012, 'rubberBlack', NCc);
      }
      // ---- the site: a fence with a gate to the shops' back alley, the steel frame, offices and stores
      {
        const X0 = -19,
          X1 = 21,
          Z0 = -63,
          Z1 = -44,
          f = O('Site Fence', 'deco'),
          run = (ax, c, a, b) => {
            box(
              f,
              ax === 'x' ? v3((a + b) / 2, 1.1, c) : v3(c, 1.1, (a + b) / 2),
              ax === 'x' ? v3((b - a) / 2, 1.1, 0.012) : v3(0.012, 1.1, (b - a) / 2),
              'chainlink',
              0,
              0,
              0,
              NSc
            );
            for (let u = a; u <= b + 0.01; u += (b - a) / Math.max(1, Math.round((b - a) / 3)))
              pipe(f, ax === 'x' ? v3(u, 0, c) : v3(c, 0, u), ax === 'x' ? v3(u, 2.25, c) : v3(c, 2.25, u), 0.03, 'galv', NSc);
          };
        run('x', Z0, X0, X1);
        run('z', X0, Z0, Z1);
        run('z', X1, Z0, Z1);
        run('x', Z1, X0, 13.5);
        run('x', Z1, 17.5, X1);
        // the steel frame: columns (poles) on a 6 m grid, beams at 4 and 8 m (over/unders), the top floor half decked
        const SP = 'steelPrimer',
          XS = [-16, -10, -4],
          ZS = [-60, -54, -48];
        for (const x of XS)
          for (const z of ZS) {
            const c = O('Steel Column', 'pole');
            pipe(c, v3(x, 0, z), v3(x, 9.2, z), 0.11, SP);
            box(c, v3(x, 0.06, z), v3(0.3, 0.06, 0.3), 'concrete', 0, 0, 0, NSc);
          }
        for (const y of [4, 8]) {
          for (const z of ZS) for (let i = 0; i < 2; i++) bar('Steel Beam', v3(XS[i], y, z), v3(XS[i + 1], y, z), 0.1, SP);
          for (const x of XS) for (let i = 0; i < 2; i++) bar('Steel Beam', v3(x, y, ZS[i]), v3(x, y, ZS[i + 1]), 0.1, SP);
        }
        slabOU('Site Deck', v3(-13, 4.14, -57), v3(3, 0.04, 3), 'wood');
        // site offices: two cabins stacked, a stair; stores: beam stacks, brick pallets, a sand heap, pipes, a skip
        const o = O('Site Office', 'deco');
        box(o, v3(15.5, 1.3, -60), v3(3.05, 1.3, 1.22), 'signWhite');
        box(o, v3(15.5, 3.9, -60), v3(3.05, 1.3, 1.22), 'paintBlue');
        for (const y of [1.5, 4.1]) {
          box(o, v3(14.2, y, -58.77), v3(0.7, 0.45, 0.02), 'glass', 0, 0, 0, NCc);
          box(o, v3(17.3, y - 0.45, -58.77), v3(0.42, 0.95, 0.02), 'galv', 0, 0, 0, NCc);
        }
        box(o, v3(17.6, 2.56, -58.3), v3(1.0, 0.04, 0.45), 'galv', 0, 0, 0, NSc);
        box(o, v3(19.55, 1.28, -58.3), v3(1.58, 0.04, 0.45), 'galv', 0, 0, -0.925, NSc);
        for (const x of [16.62, 18.58]) pipe(o, v3(x, 0, -58.3 + 0.4), v3(x, 2.52, -58.3 + 0.4), 0.03, 'galv', NSc);
        const st = O('Site Stores', 'deco');
        for (let k = 0; k < 3; k++)
          for (let i = -1; i <= 1; i++)
            box(st, v3(-9 + (k % 2) * 0.1, 0.11 + k * 0.22, -46.2 + i * 0.3), v3(3.2, 0.11, 0.1), SP, 0, 0, 0, NSc);
        for (const [x, z] of [
          [0, -60.5],
          [1.6, -60.5],
          [0.8, -59]
        ]) {
          box(st, v3(x, 0.07, z), v3(0.6, 0.07, 0.5), 'wood', 0, 0, 0, NSc);
          box(st, v3(x, 0.5, z), v3(0.55, 0.36, 0.45), 'brick', 0, 0, 0, NSc);
        }
        for (const [r, y] of [
          [1.9, 0.25],
          [1.3, 0.7],
          [0.6, 1.1]
        ])
          ball(st, v3(12, y - r * 0.55, -47.5), r, 'sand', NSc);
        for (const [dx, y] of [
          [0, 0.45],
          [0.92, 0.45],
          [0.46, 1.22]
        ])
          pipe(st, v3(-2, y, -61.9 + dx), v3(3.5, y, -61.9 + dx), 0.45, 'concrete', NSc);
        const sk = O('Site Skip', 'deco');
        box(sk, v3(18.6, 0.6, -50), v3(0.95, 0.6, 1.7), CY);
        box(sk, v3(18.6, 1.16, -50), v3(0.8, 0.06, 1.55), 'rubberBlack', 0, 0, 0, { ...NCc, ...NSc });
      }
    }
    // ---- RodFPV's plaque (owner, 2026-12-01: "You gotta give our homeboy Rod a plaque on the bridge"): bronze, on the north rail at the
    // footbridge's west end, between two railing posts, facing the deck. Drawn only, added last: nothing else moves, nothing collides.
    {
      const pq = O('Rollback Bridge Plaque', 'deco');
      pq.vis.push({ shape: 'sign', c: v3(13.95, 5.62, -4.12), w: 1.5, h: 0.5, ry: 0, mat: 'rodPlaque' });
    }
    const zones = [
      park.zone,
      { shape: 'zone', mat: 'asphalt', c: v3(0, 0.004, 0), h: v3(23, 0, 23) },
      { shape: 'zone', mat: 'concrete', c: v3(0, 0.006, -23), h: v3(24, 0, 1) },
      { shape: 'zone', mat: 'concrete', c: v3(0, 0.006, 23), h: v3(24, 0, 1) },
      { shape: 'zone', mat: 'concrete', c: v3(-23, 0.006, 0), h: v3(1, 0, 22) },
      { shape: 'zone', mat: 'concrete', c: v3(23, 0.006, 0), h: v3(1, 0, 22) },
      { shape: 'zone', mat: 'rubberMat', c: v3(0, Y + 0.004, 0), h: v3(11.5, 0, 11.5) },
      { shape: 'zone', mat: 'sand', c: v3(-6, Y + 0.008, 6), h: v3(2.6, 0, 2.6) },
      // the inner sidewalk, the centre line (broken at the crosswalks), the crosswalks at the four stairs (2026-11-27)
      { shape: 'zone', mat: 'concrete', c: v3(0, 0.006, -13), h: v3(14, 0, 1) },
      { shape: 'zone', mat: 'concrete', c: v3(0, 0.006, 13), h: v3(14, 0, 1) },
      { shape: 'zone', mat: 'concrete', c: v3(-13, 0.006, 0), h: v3(1, 0, 12) },
      { shape: 'zone', mat: 'concrete', c: v3(13, 0.006, 0), h: v3(1, 0, 12) },
      ...[-1, 1].flatMap(sg => [
        { shape: 'zone', mat: 'laneDash', c: v3(sg * 7.6, 0.007, -18), h: v3(5.4, 0, 0.08) },
        { shape: 'zone', mat: 'laneDash', c: v3(sg * 7.6, 0.007, 18), h: v3(5.4, 0, 0.08) },
        { shape: 'zone', mat: 'laneDash', c: v3(-18, 0.007, sg * 7.6), h: v3(5.4, 0, 0.08), ry: Math.PI / 2 },
        { shape: 'zone', mat: 'laneDash', c: v3(18, 0.007, sg * 7.6), h: v3(5.4, 0, 0.08), ry: Math.PI / 2 }
      ]),
      { shape: 'zone', mat: 'crosswalk', c: v3(0, 0.008, -18), h: v3(1.5, 0, 3.9) },
      { shape: 'zone', mat: 'crosswalk', c: v3(0, 0.008, 18), h: v3(1.5, 0, 3.9) },
      { shape: 'zone', mat: 'crosswalk', c: v3(-18, 0.008, 0), h: v3(1.5, 0, 3.9), ry: Math.PI / 2 },
      { shape: 'zone', mat: 'crosswalk', c: v3(18, 0.008, 0), h: v3(1.5, 0, 3.9), ry: Math.PI / 2 },
      // East Campus (2026-11-27): East Lane, its sidewalks and dashes, a crosswalk; paths over the quad
      { shape: 'zone', mat: 'asphalt', c: v3(46, 0.004, 0), h: v3(4, 0, 40) },
      { shape: 'zone', mat: 'concrete', c: v3(41, 0.006, 0), h: v3(1, 0, 40) },
      { shape: 'zone', mat: 'concrete', c: v3(51, 0.006, 0), h: v3(1, 0, 40) },
      ...[-34, -26, -18, -10, 18, 26, 34].map(z => ({
        shape: 'zone',
        mat: 'laneDash',
        c: v3(46, 0.007, z),
        h: v3(2.5, 0, 0.08),
        ry: Math.PI / 2
      })),
      { shape: 'zone', mat: 'crosswalk', c: v3(46, 0.008, 6), h: v3(1.5, 0, 3.9), ry: Math.PI / 2 },
      { shape: 'zone', mat: 'parkGrass', c: v3(83, 0.005, 0), h: v3(15.5, 0, 40) },
      { shape: 'zone', mat: 'concrete', c: v3(82, 0.006, 0), h: v3(1.4, 0, 38) },
      { shape: 'zone', mat: 'concrete', c: v3(81.5, 0.006, 8.3), h: v3(13.5, 0, 1.2) },
      { shape: 'zone', mat: 'siteDirt', c: v3(1, 0.005, -53.5), h: v3(20, 0, 9.5) }, // the building site under the Tower Crane (2026-11-28)
      { shape: 'zone', mat: 'siteDirt', c: v3(15.5, 0.005, -42), h: v3(2, 0, 2) }
    ];
    return K.done({
      id: 'clappy',
      title: 'Clappy Park',
      theme: 'park',
      zones,
      spawn: { pos: v3(-8, 0.03, 18), yaw: 0 },
      bounds: { x: [-80, 98], z: [-40, 40] }
    });
  }

  S.buildClappy = buildClappy;
})(typeof window !== 'undefined' ? window : globalThis);
