// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3, makeCapsule } = S,
    { kit } = S.mapKit;
  // =============================================================== House of Giants (bob, 2026-12-13: "the world didn't get bigger. You got
  // smaller"): an ordinary family home flown as if the whoop were a 1 cm bug. Every number below is the real house in metres (x east,
  // z south, the floor y 0, the ceiling 2.5 m), and the kit multiplies it by G = 8: the living room is ~80 m across, the hallway 92 m
  // long, a door 16 m tall, the 12 cm under the couch a 1 m tunnel. The plan is docs/house-of-giants-plan.json. An original house: no
  // assets or layouts from the games and films in the brief. Six rooms with no doors closed between them: A the living room (the hub),
  // B the kitchen, C the study (the desk), D the bedroom, E the hallway, F the toy room; secrets: behind the bookshelf, under the couch,
  // the mouse hole, the toe-kick tunnel, the return vent, the laundry cave, the toy garage.
  function buildHouse() {
    const K = kit(),
      { O, box, pipe, ball } = K,
      G = 7.2, // was 8 (bob, 2026-12-14: "scale down the house of giants by like, 10%")
      HT = 2.5, // ceiling
      WT = 0.06, // half a wall's thickness
      zones = [];
    const g = x => x * G,
      V = (x, y, z) => v3(x * G, y * G, z * G);
    const NS = { noSurvey: true };
    const SOFT = { e: 0.35, f: 0.6 }, // cushions, bedding, clothes: the whoop bounces off and never crashes on them
      PLUSH = { e: 0.5, f: 0.5 };
    const soft = (o, S0, from = 0) => {
      for (let i = from; i < o.prims.length; i++) o.prims[i].surf = S0;
      return o;
    };
    // a box by its real bounds
    const B = (o, x0, x1, y0, y1, z0, z1, mat, opts = {}) =>
      box(o, V((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v3(g(x1 - x0) / 2, g(y1 - y0) / 2, g(z1 - z0) / 2), mat, 0, 0, 0, opts);
    // a box by its real centre and half sizes, turned
    const Bc = (o, cx, cy, cz, hx, hy, hz, mat, ry = 0, rx = 0, rz = 0, opts = {}) =>
      box(o, V(cx, cy, cz), v3(g(hx), g(hy), g(hz)), mat, ry, rx, rz, opts);
    const P = (o, a, b, r, mat, opts = {}) => pipe(o, V(a[0], a[1], a[2]), V(b[0], b[1], b[2]), g(r), mat, opts);
    const Ball = (o, c, r, mat, opts = {}) => ball(o, V(c[0], c[1], c[2]), g(r), mat, opts);
    // a round thing standing up: a drawn cylinder, solid as a capsule kept inside it (leaf: no pole, no over/under of its own)
    const Cyl = (o, x, z, y0, y1, r, mat, opts = {}) => {
      const rr = Math.min(r, (y1 - y0) / 2);
      if (!opts.noCollide) {
        const c = makeCapsule(V(x, y0 + rr, z), V(x, Math.max(y0 + rr, y1 - rr), z), g(rr));
        c.leaf = !opts.pole;
        if (opts.surf) c.surf = opts.surf;
        o.prims.push(c);
      }
      o.vis.push({ shape: 'pipe', a: V(x, y0, z), b: V(x, y1, z), r: g(r), mat, cone: opts.cone });
    };
    // a lamp shade, a lamp base, a ceiling light: drawn as Cyl draws it, solid as octagons (two squares 45 deg apart) inside the
    // drawn shape, in bands up a cone (Cyl's capsule shrinks to half the height, so a short wide shade was hardly solid: bob, 2026-12-13)
    const Solid = (o, x, z, y0, y1, r, mat, opts = {}) => {
      o.vis.push({ shape: 'pipe', a: V(x, y0, z), b: V(x, y1, z), r: g(r), mat, cone: opts.cone, glow: opts.glow });
      const n = opts.cone ? 3 : 1;
      for (let i = 0; i < (opts.cone ? 2 : 1); i++) {
        const a = y0 + ((y1 - y0) * i) / n,
          b = y0 + ((y1 - y0) * (i + 1)) / n,
          s = (opts.cone ? r * (1 - (i + 1) / n) : r) * 0.9;
        for (const ry of [0, Math.PI / 4]) Bc(o, x, (a + b) / 2, z, s, (b - a) / 2, s, mat, ry, 0, 0, { noDraw: true, noSurvey: true });
      }
    };
    // a plant pot: the pot, a rim standing proud round its top, the soil a flat disc on the pot's top inside the rim
    const Pot = (o, x, z, y0, y1, r, opts = {}) => {
      const top = y1 - 0.025;
      if (opts.solid) Solid(o, x, z, y0, top, r, 'hPot');
      else o.vis.push({ shape: 'pipe', a: V(x, y0, z), b: V(x, top, z), r: g(r), mat: 'hPot' });
      const N = 20,
        w = ((2 * Math.PI * r) / N) * 0.56,
        t = Math.max(0.006, r * 0.08);
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2;
        Bc(o, x + Math.cos(a) * (r - t / 2), top + 0.0125, z + Math.sin(a) * (r - t / 2), t / 2, 0.0125, w, 'hPot', -a, 0, 0, {
          noCollide: true
        });
      }
      o.vis.push({ shape: 'pipe', a: V(x, top, z), b: V(x, top + 0.002, z), r: g(r - t * 0.6), mat: 'hSoil', decal: 1 });
    };
    const OU = (o, x0, z0, x1, z1, under, over, extra = {}) => {
      o.obstacle = { a: V(x0, 0, z0), b: V(x1, 0, z1), under: g(under), over: g(over), ...extra };
      return o;
    };
    // a gap: centre, normal, half sizes across (u) and up (v), all real
    const GAP = (name, c, n, hu, hv, u) => O(name, 'gap', { gap: { c: V(c[0], c[1], c[2]), n, hu: g(hu), hv: g(hv), u } });
    const X = v3(1, 0, 0),
      Y = v3(0, 1, 0),
      Z = v3(0, 0, 1);
    const lamp = (name, at, col, pw, rg) =>
      O(name, 'deco', { light: V(at[0], at[1], at[2]), lightColor: col, lightPower: pw * 1.4, lightRange: g(rg * 1.15) }); // 7 pm: the lamps carry the room
    // ---------------------------------------------------------------- walls
    // a wall along x (at z) or along z (at x) from a to b, with holes { a, b, y0, y1 } (a door, a window, an arch); two objects, one per
    // face, so a wall ride reads on both sides. A baseboard runs along each face where the wall reaches the floor.
    const wall = (name, along, at, a, b, holes, mat0, mat1, outside) => {
      holes = (holes || []).slice().sort((p, q) => p.a - q.a);
      for (const side of [-1, 1]) {
        const mat = side < 0 ? mat0 : mat1,
          n = along === 'x' ? v3(0, 0, side) : v3(side, 0, 0),
          o = O(name, 'wall', { wallNormal: n, tall: g(HT) }),
          w0 = at + (side < 0 ? -WT : 0),
          w1 = at + (side < 0 ? 0 : WT),
          piece = (u0, u1, y0, y1, m, opts = NS) =>
            u1 > u0 + 1e-6 &&
            y1 > y0 + 1e-6 &&
            (along === 'x' ? B(o, u0, u1, y0, y1, w0, w1, m, opts) : B(o, w0, w1, y0, y1, u0, u1, m, opts));
        let u = a;
        for (const h of holes) {
          piece(u, h.a, 0, HT, mat);
          piece(h.a, h.b, h.y1, HT, mat);
          piece(h.a, h.b, 0, h.y0, mat);
          u = h.b;
        }
        piece(u, b, 0, HT, mat);
        if (outside === side) continue; // no baseboard outdoors
        // the baseboard: 9 cm tall, a centimetre proud of the wall
        const bw0 = side < 0 ? at - WT - 0.012 : at + WT,
          bw1 = side < 0 ? at - WT : at + WT + 0.012,
          bb = (u0, u1) => {
            if (along === 'z') {
              if (u0 === a) u0 += 0.012;
              if (u1 === b) u1 -= 0.012;
            }
            if (u1 > u0 + 1e-6) along === 'x' ? B(o, u0, u1, 0, 0.09, bw0, bw1, 'hTrim', NS) : B(o, bw0, bw1, 0, 0.09, u0, u1, 'hTrim', NS);
          };
        u = a;
        for (const h of holes) {
          if (h.y0 >= 0.05) continue; // a window: the baseboard runs on under it
          bb(u, h.a);
          u = h.b;
        }
        bb(u, b);
      }
    };
    // (a baseboard along z stops 12 mm short of its ends, so it butts the one along x in an inside corner instead of sharing a block
    // with it: bob, 2026-12-13, "on the corners, it looks like edges overlap")
    // door and window trim on both faces of a hole, and its gap
    const trim = (along, at, h, name, noGap) => {
      const o = O(name + ' Trim', 'deco'),
        tw = 0.07,
        td = 0.015;
      for (const s of [-1, 1]) {
        const f0 = s < 0 ? at - WT - td : at + WT,
          f1 = s < 0 ? at - WT : at + WT + td;
        const R = (u0, u1, y0, y1) =>
          along === 'x' ? B(o, u0, u1, y0, y1, f0, f1, 'hTrim', NS) : B(o, f0, f1, y0, y1, u0, u1, 'hTrim', NS);
        R(h.a - tw, h.a, h.y0, h.y1 + tw);
        R(h.b, h.b + tw, h.y0, h.y1 + tw);
        R(h.a - tw, h.b + tw, h.y1, h.y1 + tw);
        if (h.y0 > 0.05) R(h.a - tw, h.b + tw, h.y0 - 0.03, h.y0); // a sill
      }
      if (noGap) return;
      const c = along === 'x' ? [(h.a + h.b) / 2, (h.y0 + h.y1) / 2, at] : [at, (h.y0 + h.y1) / 2, (h.a + h.b) / 2];
      GAP('Through the ' + name, c, along === 'x' ? Z : X, (h.b - h.a) / 2 - 0.01, (h.y1 - h.y0) / 2 - 0.01, along === 'x' ? X : Z);
    };
    // a window: glass in the hole (solid, see-through), a frame, a sill; no gap (you cannot fly out)
    const windowIn = (along, at, h, name) => {
      const o = O(name, 'deco');
      const gl =
        along === 'x'
          ? B(o, h.a, h.b, h.y0, h.y1, at - 0.006, at + 0.006, 'hGlass', NS)
          : B(o, at - 0.006, at + 0.006, h.y0, h.y1, h.a, h.b, 'hGlass', NS);
      gl.leaf = true;
      const tw = 0.05;
      for (const s of [-1, 1]) {
        const f0 = s < 0 ? at - WT - 0.015 : at + WT,
          f1 = s < 0 ? at - WT : at + WT + 0.015;
        const R = (u0, u1, y0, y1, m = 'hTrim') =>
          along === 'x' ? B(o, u0, u1, y0, y1, f0, f1, m, NS) : B(o, f0, f1, y0, y1, u0, u1, m, NS);
        R(h.a - tw, h.a, h.y0 - tw, h.y1 + tw);
        R(h.b, h.b + tw, h.y0 - tw, h.y1 + tw);
        R(h.a - tw, h.b + tw, h.y1, h.y1 + tw);
      }
      // the mullion and the sill inside
      const m = (h.a + h.b) / 2;
      along === 'x'
        ? B(o, m - 0.02, m + 0.02, h.y0, h.y1, at - 0.03, at + 0.03, 'hTrim', NS)
        : B(o, at - 0.03, at + 0.03, h.y0, h.y1, m - 0.02, m + 0.02, 'hTrim', NS);
      return o;
    };
    const door = (name, hx, hz, w, ry, mat = 'hDoor') => {
      // an open door leaf, hinged at (hx, hz), swung to the angle ry (0 = along +x), 4 cm thick, 2 m tall, 1 cm off the floor
      const o = O(name, 'deco'),
        cx = hx + (Math.cos(ry) * w) / 2,
        cz = hz - (Math.sin(ry) * w) / 2;
      Bc(o, cx, 1.01, cz, w / 2, 0.995, 0.02, mat, ry, 0, 0, NS);
      // the lever handle on both faces
      const hx2 = hx + Math.cos(ry) * (w - 0.07),
        hz2 = hz - Math.sin(ry) * (w - 0.07),
        nx = Math.sin(ry),
        nz = Math.cos(ry);
      for (const s of [-1, 1]) {
        P(o, [hx2 + s * nx * 0.02, 1.0, hz2 + s * nz * 0.02], [hx2 + s * nx * 0.065, 1.0, hz2 + s * nz * 0.065], 0.009, 'hChrome', NS);
        P(
          o,
          [hx2 + s * nx * 0.065, 1.0, hz2 + s * nz * 0.065],
          [hx2 + s * nx * 0.065 - Math.cos(ry) * 0.11, 1.0, hz2 + s * nz * 0.065 + Math.sin(ry) * 0.11],
          0.008,
          'hChrome',
          NS
        );
      }
      return o;
    };
    // exterior
    const DH = 2.03;
    wall(
      'North Wall',
      'x',
      -6,
      -8.5 - WT,
      8.5 + WT,
      [
        { a: -7.8, b: -6.6, y0: 0.9, y1: 2.0, win: 'Bedroom Window' },
        { a: -3.0, b: -2.0, y0: 0, y1: DH, door: 1 },
        { a: 5.0, b: 6.6, y0: 1.1, y1: 2.0, win: 'Kitchen Window' }
      ],
      'hSiding',
      'hPaint',
      -1
    );
    wall(
      'South Wall',
      'x',
      5.5,
      -8.5 - WT,
      8.5 + WT,
      [
        { a: -7.0, b: -5.4, y0: 0.9, y1: 2.1 },
        { a: 1.0, b: 3.2, y0: 0.6, y1: 2.15 },
        { a: 5.6, b: 7.2, y0: 0.9, y1: 2.1 }
      ],
      'hPaint',
      'hSiding',
      1
    );
    wall('West Wall', 'z', -8.5, -6 + WT, 5.5 - WT, [{ a: 1.3, b: 2.5, y0: 1.0, y1: 2.0 }], 'hSiding', 'hPaint', -1);
    wall('East Wall', 'z', 8.5, -6 + WT, 5.5 - WT, [{ a: 3.4, b: 5.2, y0: 0, y1: 2.15 }], 'hPaint', 'hSiding', 1);
    windowIn('x', -6, { a: -7.8, b: -6.6, y0: 0.9, y1: 2.0 }, 'Bedroom Window');
    windowIn('x', -6, { a: 5.0, b: 6.6, y0: 1.1, y1: 2.0 }, 'Kitchen Window');
    windowIn('x', 5.5, { a: -7.0, b: -5.4, y0: 0.9, y1: 2.1 }, 'Study Window');
    windowIn('x', 5.5, { a: 1.0, b: 3.2, y0: 0.6, y1: 2.15 }, 'Living Room Window');
    windowIn('x', 5.5, { a: 5.6, b: 7.2, y0: 0.9, y1: 2.1 }, 'Dining Window');
    windowIn('z', -8.5, { a: 1.3, b: 2.5, y0: 1.0, y1: 2.0 }, 'Desk Window');
    windowIn('z', 8.5, { a: 3.4, b: 5.2, y0: 0.02, y1: 2.15 }, 'Patio Door');
    {
      // the front door, shut: panels, a brass knob and a letter slot
      const o = O('Front Door', 'deco');
      B(o, -3.0, -2.0, 0, DH, -6.02, -5.98, 'hFrontDoor', NS);
      for (const [y0, y1] of [
        [0.25, 0.95],
        [1.15, 1.85]
      ])
        for (const [a, b] of [
          [-2.92, -2.55],
          [-2.45, -2.08]
        ])
          B(o, a, b, y0, y1, -5.985, -5.975, 'hFrontPanel', NS);
      Ball(o, [-2.12, 1.0, -5.955], 0.03, 'hBrass', { noCollide: true });
      B(o, -2.65, -2.35, 1.05, 1.09, -5.978, -5.972, 'hBrass', { noCollide: true });
      trim('x', -6, { a: -3.0, b: -2.0, y0: 0, y1: DH }, 'Front Door', true);
    }
    // interior
    wall(
      'Hall West Wall',
      'z',
      -3.2,
      -6 + WT,
      5.5 - WT,
      [
        { a: -2.5, b: -1.7, y0: 0, y1: DH },
        { a: 1.0, b: 1.8, y0: 0, y1: DH }
      ],
      'hPaintStudy',
      'hPaintHall'
    );
    trim('z', -3.2, { a: -2.5, b: -1.7, y0: 0, y1: DH }, 'Bedroom Door');
    trim('z', -3.2, { a: 1.0, b: 1.8, y0: 0, y1: DH }, 'Study Door');
    door('Bedroom Door Leaf', -3.2 - WT, -2.5, 0.8, Math.PI); // swung into the bedroom against the wall
    door('Study Door Leaf', -3.2 - WT, 1.8, 0.8, Math.PI);
    wall(
      'Hall East Wall',
      'z',
      -1.8,
      -6 + WT,
      5.5 - WT,
      [
        { a: -4.6, b: -3.8, y0: 0, y1: DH },
        { a: -2.15, b: -1.95, y0: 0, y1: 0.09, mouse: 1 },
        { a: 0.6, b: 4.0, y0: 0, y1: 2.2 }
      ],
      'hPaintHall',
      'hPaint'
    );
    trim('z', -1.8, { a: -4.6, b: -3.8, y0: 0, y1: DH }, 'Toy Room Door');
    trim('z', -1.8, { a: 0.6, b: 4.0, y0: 0, y1: 2.2 }, 'Living Room Arch');
    door('Toy Room Door Leaf', -1.8 + WT, -3.8, 0.8, 0.0 - Math.PI / 2 + Math.PI / 2);
    GAP('Through the Mouse Hole', [-1.8, 0.045, -2.05], X, 0.085, 0.034, Z);
    {
      // the mouse hole: an arched black hole in the baseboard, a crumb trail, a tiny welcome mat on the toy room side
      const o = O('Mouse Hole Arch', 'deco');
      for (const s of [-1, 1])
        B(o, s < 0 ? -1.8 - WT - 0.004 : -1.8 + WT, s < 0 ? -1.8 - WT : -1.8 + WT + 0.004, 0.09, 0.105, -2.17, -1.93, 'hDark', {
          noCollide: true,
          decal: 1
        });
      B(o, -1.8 + WT + 0.001, -1.8 + WT + 0.06, 0, 0.002, -2.13, -1.97, 'hMat', { noCollide: true, decal: 1 });
      for (let i = 0; i < 9; i++)
        Ball(o, [-1.85 - i * 0.07, 0.003, -2.05 + Math.sin(i * 1.7) * 0.03], 0.004, 'hCrumb', { noCollide: true });
    }
    // the study / bedroom wall with the return-air chase: a duct inside the wall from a vent low in the study to one in the bedroom
    wall('Study Wall', 'x', -0.4, -8.5 + WT, -7.6, [], 'hPaintBed', 'hPaintStudy');
    wall('Study Wall', 'x', -0.4, -4.6, -3.2 - WT, [], 'hPaintBed', 'hPaintStudy');
    {
      const o = O('Wall Chase', 'wall', { wallNormal: v3(0, 0, 1), tall: g(HT) }),
        D0 = 0.16; // the duct is 16 cm tall inside (1.3 m in the game)
      B(o, -7.6, -4.6, D0, HT, -0.62, -0.18, 'hPaintStudy', NS);
      for (const [x0, x1, z0, z1] of [
        [-7.6, -7.3, -0.62, -0.18],
        [-7.3, -7.05, -0.62, -0.48],
        [-7.05, -5.2, -0.62, -0.48],
        [-7.05, -5.2, -0.32, -0.18],
        [-5.2, -4.95, -0.32, -0.18],
        [-4.95, -4.6, -0.62, -0.18]
      ])
        B(o, x0, x1, 0, D0, z0, z1, 'hDuct', NS);
      B(o, -7.3, -4.95, D0 - 0.004, D0, -0.62, -0.18, 'hDuct', { noCollide: true }); // the duct's tin roof, seen from inside
      // the grilles: the study's has fallen off and lies on the floor; the bedroom's hangs by one screw
      const gr = O('Vent Grille', 'deco');
      B(gr, -7.42, -6.93, 0, 0.012, -0.05, 0.05, 'hDuctGrille', NS);
      Bc(gr, -5.075, 0.1, -0.64, 0.14, 0.09, 0.006, 'hDuctGrille', 0, 0, 0.5, { noCollide: true });
      for (const [x0, x1, z] of [
        [-7.33, -7.02, -0.18],
        [-5.23, -4.92, -0.62]
      ]) {
        B(gr, x0, x0 + 0.02, 0, D0 + 0.02, z - 0.008, z + 0.008, 'hTrim', NS);
        B(gr, x1 - 0.02, x1, 0, D0 + 0.02, z - 0.008, z + 0.008, 'hTrim', NS);
        B(gr, x0, x1, D0, D0 + 0.02, z - 0.008, z + 0.008, 'hTrim', NS);
      }
      GAP('Through the Return Vent', [-7.175, D0 / 2, -0.18], Z, 0.105, D0 / 2 - 0.014, X);
      GAP('Through the Return Vent', [-5.075, D0 / 2, -0.62], Z, 0.105, D0 / 2 - 0.014, X);
    }
    wall('Toy Room Wall', 'x', -0.4, -1.8 + WT, 4.2, [{ a: -1.3, b: -0.5, y0: 0, y1: DH }], 'hPaintToy', 'hPaint');
    trim('x', -0.4, { a: -1.3, b: -0.5, y0: 0, y1: DH }, 'Toy Room Back Door');
    door('Toy Room Back Door Leaf', -1.3, -0.4 - WT, 0.8, Math.PI / 2 + 0.25);
    wall('Kitchen Wall', 'z', 3.4, -6 + WT, -0.4 - WT, [{ a: -3.2, b: -2.4, y0: 0, y1: DH }], 'hPaintToy', 'hTileWall');
    trim('z', 3.4, { a: -3.2, b: -2.4, y0: 0, y1: DH }, 'Kitchen Doorway');
    {
      // the ceiling, and a cornice round each room
      const o = O('Ceiling', 'deco');
      B(o, -8.5 - WT, 8.5 + WT, HT, HT + 0.06, -6 - WT, 5.5 + WT, 'hCeiling', NS);
    }
    // floors (paint on the ground)
    const floor = (mat, x0, x1, z0, z1) =>
      zones.push({ shape: 'zone', mat, c: V((x0 + x1) / 2, 0.0007, (z0 + z1) / 2), h: v3(g(x1 - x0) / 2, 0, g(z1 - z0) / 2) });
    floor('hGrass', -60, 60, -50, 50);
    floor('hOak', -1.8, 8.5, -0.4, 5.5); // living
    floor('hOak', -3.2, -1.8, -6, 5.5); // hall
    floor('hTile', 3.4, 8.5, -6, -0.4); // kitchen
    floor('hOak', -8.5, -3.2, -0.4, 5.5); // study
    floor('hCarpet', -8.5, -3.2, -6, -0.4); // bedroom
    floor('hCarpetToy', -1.8, 3.4, -6, -0.4); // toy room
    floor('hRug', -0.3, 4.2, 0.8, 4.6); // the living room rug
    floor('hRunner', -2.95, -2.05, -4.5, 4.8); // the hall runner
    floor('hBedRug', -6.9, -4.6, -4.6, -1.8); // the bedroom rug
    // a seeded stream for the books, blocks and clutter (its own, so nothing else moves)
    const R = (() => {
      let s = 81321;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
    const pole = (name, x, z, y0, y1, r, mat, extra = {}) => {
      const o = O(name, 'pole', extra);
      Cyl(o, x, z, y0, y1, r, mat, { pole: true });
      return o;
    };
    // ================================================================ A  the living room (x -1.8..8.5, z -0.4..5.5)
    // ---- the Couch: a mountain range 19 m long and 7 m tall, a 1 m tunnel under it, crevices between the cushions
    {
      const o = O('Couch', 'overunder');
      OU(o, 0.6, 3.68, 3.0, 3.68, 0.12, 0.94);
      B(o, 0.6, 3.0, 0.12, 0.3, 3.2, 4.15, 'hCouch');
      for (const [a, b] of [
        [0.6, 0.82],
        [2.78, 3.0]
      ]) {
        B(o, a, b, 0.3, 0.58, 3.2, 4.15, 'hCouch');
        P(o, [(a + b) / 2, 0.58, 3.31], [(a + b) / 2, 0.58, 4.04], 0.11, 'hCouch');
      }
      B(o, 0.82, 2.78, 0.3, 0.84, 3.98, 4.15, 'hCouch');
      P(o, [0.9, 0.85, 4.07], [2.7, 0.85, 4.07], 0.09, 'hCouch');
      const w = (2.78 - 0.82) / 3;
      for (let i = 0; i < 3; i++) {
        const x0 = 0.82 + i * w;
        B(o, x0 + 0.012, x0 + w - 0.012, 0.3, 0.46, 3.24, 3.96, 'hCushion');
        Bc(o, x0 + w / 2, 0.64, 3.86, w / 2 - 0.015, 0.19, 0.075, 'hCushion', 0, 0.16, 0);
      }
      Bc(o, 1.05, 0.6, 3.55, 0.2, 0.19, 0.06, 'hPillowA', 0.4, 0.35, 0.15);
      Bc(o, 2.55, 0.6, 3.58, 0.19, 0.18, 0.06, 'hPillowB', -0.5, 0.3, -0.2);
      soft(o, SOFT);
      for (const x of [0.68, 1.8, 2.92]) for (const z of [3.28, 4.07]) Cyl(o, x, z, 0, 0.12, 0.022, 'hWalnut');
      GAP('Under the Couch', [1.24, 0.06, 3.675], Z, 0.5, 0.045, X);
      GAP('Under the Couch', [2.36, 0.06, 3.675], Z, 0.5, 0.045, X);
      // what lives under the couch: a lost remote, a sock, coins, a crayon, dust
      const u = O('Under the Couch Stuff', 'deco');
      B(u, 1.25, 1.42, 0, 0.022, 3.48, 3.53, 'hBlack', NS);
      Bc(u, 2.2, 0.012, 3.85, 0.11, 0.012, 0.04, 'hSock', 0.6, 0, 0, NS);
      soft(u, SOFT, 1);
      for (const [x, z] of [
        [0.95, 3.4],
        [1.02, 3.44],
        [2.6, 3.6]
      ])
        Cyl(u, x, z, 0, 0.003, 0.012, 'hBrass', { noCollide: true });
      P(u, [1.6, 0.005, 3.95], [1.68, 0.005, 3.88], 0.0045, 'hCrayon', NS);
      for (const [x, z, r] of [
        [0.75, 4.0, 0.025],
        [2.05, 3.3, 0.018],
        [2.75, 3.95, 0.03]
      ])
        Ball(u, [x, r * 0.7, z], r, 'hDust', { leafSolid: true });
    }
    // ---- the Coffee Table: a walnut deck on four legs (poles) with a low shelf; through it both ways
    {
      const o = O('Coffee Table', 'overunder');
      OU(o, 1.2, 1.95, 2.4, 1.95, 0.42, 0.45);
      B(o, 1.2, 2.4, 0.42, 0.45, 1.6, 2.3, 'hWalnut');
      for (const [x, z] of [
        [1.25, 1.65],
        [2.35, 1.65],
        [1.25, 2.25],
        [2.35, 2.25]
      ])
        pole('Coffee Table Leg', x, z, 0, 0.42, 0.022, 'hWalnut');
      const s = O('Coffee Table Shelf', 'overunder');
      OU(s, 1.27, 1.95, 2.33, 1.95, 0.12, 0.14);
      B(s, 1.27, 2.33, 0.12, 0.14, 1.67, 2.23, 'hWalnut');
      GAP('Through the Coffee Table', [1.8, 0.3, 1.95], X, 0.32, 0.1, Z);
      GAP('Through the Coffee Table', [1.8, 0.3, 1.95], Z, 0.52, 0.1, X);
      // on top: magazines, a mug, a remote, a coaster; on the shelf: books and a board game
      const t = O('Coffee Table Things', 'deco');
      Bc(t, 1.48, 0.456, 1.85, 0.11, 0.006, 0.14, 'hMagazineA', 0.25, 0, 0, NS);
      Bc(t, 1.52, 0.466, 1.9, 0.11, 0.004, 0.14, 'hMagazineB', -0.15, 0, 0, NS);
      Cyl(t, 2.12, 1.78, 0.45, 0.55, 0.042, 'hMug');
      P(t, [2.165, 0.52, 1.78], [2.19, 0.5, 1.78], 0.012, 'hMug', NS);
      Bc(t, 2.15, 0.458, 2.12, 0.025, 0.008, 0.085, 'hBlack', 0.3, 0, 0, NS);
      Bc(t, 1.65, 0.15, 1.85, 0.12, 0.012, 0.16, 'hBookRed', 0.1, 0, 0, NS);
      Bc(t, 1.65, 0.175, 1.86, 0.11, 0.012, 0.15, 'hBookBlue', -0.05, 0, 0, NS);
      Bc(t, 2.08, 0.165, 2.0, 0.2, 0.025, 0.14, 'hGameBox', 0, 0, 0, NS);
    }
    // ---- the TV and its stand: open cubbies, a gap under the screen, a dark slot behind it
    {
      const o = O('TV Stand', 'deco'),
        z0 = -0.32,
        z1 = 0.06;
      for (const [a, b] of [
        [0.8, 0.83],
        [1.785, 1.815],
        [2.77, 2.8]
      ])
        B(o, a, b, 0.06, 0.47, z0, z1, 'hOak');
      B(o, 0.8, 2.8, 0.47, 0.5, z0, z1, 'hOak');
      B(o, 0.83, 2.77, 0.25, 0.27, z0, z1, 'hOak');
      B(o, 0.83, 2.77, 0.06, 0.08, z0, z1, 'hOak');
      for (const x of [0.82, 2.78]) for (const z of [z0 + 0.02, z1 - 0.02]) Cyl(o, x, z, 0, 0.06, 0.015, 'hBlack');
      B(o, 0.92, 1.36, 0.08, 0.15, -0.25, -0.01, 'hBlack', NS); // a games console
      B(o, 2.1, 2.6, 0.27, 0.44, -0.25, 0.0, 'hBasket', NS); // a basket of cables
      for (let i = 0; i < 9; i++) Bc(o, 1.9 + i * 0.022, 0.355, -0.1, 0.008, 0.085, 0.07, i % 2 ? 'hBookBlue' : 'hBookGreen', 0, 0, 0, NS);
      const tv = O('TV', 'overunder');
      OU(tv, 1.18, -0.2, 2.42, -0.2, 0.69, 1.41);
      Bc(tv, 1.8, 1.05, -0.2, 0.62, 0.36, 0.025, 'hBlack');
      B(tv, 1.2, 2.4, 0.71, 1.39, -0.176, -0.172, 'hScreen', { noCollide: true, decal: 1, glow: true });
      B(tv, 1.75, 1.85, 0.5, 0.69, -0.23, -0.17, 'hBlack');
      B(tv, 1.55, 2.05, 0.5, 0.515, -0.3, -0.1, 'hBlack');
      GAP('Under the TV', [1.47, 0.6, -0.2], Z, 0.26, 0.075, X);
      GAP('Under the TV', [2.13, 0.6, -0.2], Z, 0.26, 0.075, X);
      GAP('Through the Slot Behind the TV', [0.95, 1.05, -0.285], X, 0.04, 0.3, Z);
      // the cables behind it, hanging down to the stand
      for (const [x, s] of [
        [1.4, 0.05],
        [2.2, -0.04]
      ]) {
        P(tv, [x, 0.9, -0.24], [x + s, 0.7, -0.27], 0.005, 'hCable', NS);
        P(tv, [x + s, 0.7, -0.27], [x + s * 1.5, 0.5, -0.26], 0.005, 'hCable', NS);
      }
    }
    // ---- the armchair, facing the window side of the rug
    {
      const o = O('Armchair', 'deco'),
        x0 = -1.2,
        x1 = -0.4,
        z0 = 1.4,
        z1 = 2.3;
      B(o, x0, x1, 0.1, 0.3, z0, z1, 'hArmchair');
      B(o, x0, x0 + 0.2, 0.3, 0.9, z0, z1, 'hArmchair');
      for (const [a, b] of [
        [z0, z0 + 0.16],
        [z1 - 0.16, z1]
      ]) {
        B(o, x0 + 0.2, x1, 0.3, 0.58, a, b, 'hArmchair');
        P(o, [x0 + 0.25, 0.58, (a + b) / 2], [x1 - 0.06, 0.58, (a + b) / 2], 0.08, 'hArmchair');
      }
      B(o, x0 + 0.2, x1 - 0.02, 0.3, 0.44, z0 + 0.17, z1 - 0.17, 'hCushion');
      soft(o, SOFT);
      for (const x of [x0 + 0.05, x1 - 0.05]) for (const z of [z0 + 0.05, z1 - 0.05]) Cyl(o, x, z, 0, 0.1, 0.02, 'hWalnut');
    }
    // ---- the Bookshelf, 12 cm off the south wall: a slot behind it to fly, and holes where books are missing
    {
      const o = O('Bookshelf', 'deco'),
        x0 = -1.6,
        x1 = -0.4,
        z0 = 5.0,
        z1 = 5.32,
        ys = [0.05, 0.42, 0.79, 1.16, 1.53, 1.88];
      B(o, x0, x0 + 0.02, 0, 1.9, z0, z1, 'hOak');
      B(o, x1 - 0.02, x1, 0, 1.9, z0, z1, 'hOak');
      B(o, x0 + 0.02, x1 - 0.02, 0, 0.05, z0 + 0.02, z1 - 0.02, 'hOak');
      for (const y of ys) B(o, x0 + 0.02, x1 - 0.02, y, y + 0.02, z0, z1, 'hOak');
      const books = O('Books', 'deco'),
        cols = ['hBookRed', 'hBookBlue', 'hBookGreen', 'hBookCream', 'hBookBlack', 'hBookOchre'];
      ys.slice(0, 5).forEach((y, k) => {
        let x = x0 + 0.03;
        const hole = k === 1 || k === 2 ? x0 + 0.38 + k * 0.22 : 99;
        while (x < x1 - 0.06) {
          if (x + 0.055 > hole && x < hole + 0.14) {
            x = hole + 0.14;
            continue;
          }
          const w = 0.02 + R() * 0.03,
            h = 0.2 + R() * 0.12,
            d = 0.16 + R() * 0.07,
            lean = R() < 0.08;
          if (lean && x + 0.12 < x1 && (x + 0.17 < hole || x > hole + 0.14)) {
            Bc(books, x + 0.07, y + 0.02 + h / 2 - 0.02, z0 + 0.02 + d / 2, w / 2, h / 2, d / 2, cols[(R() * 6) | 0], 0, 0, -0.45, NS);
            x += 0.15;
            continue;
          }
          B(books, x, x + w, y + 0.02, y + 0.02 + h, z0 + 0.02, z0 + 0.02 + d, cols[(R() * 6) | 0], NS);
          x += w + 0.002;
        }
        if (hole < 9) GAP('Through the Bookshelf', [hole + 0.065, y + 0.17, z0 + 0.16], Z, 0.055, 0.14, X);
      });
      // on top: a plant and a picture frame
      Pot(books, -1.3, 5.16, 1.9, 2.02, 0.06, { solid: true });
      for (let i = 0; i < 6; i++)
        Bc(books, -1.3 + Math.cos(i) * 0.06, 2.05, 5.16 + Math.sin(i) * 0.06, 0.05, 0.004, 0.025, 'hLeaf', i, 0.5, 0, NS);
      Bc(books, -0.75, 2.02, 5.2, 0.1, 0.12, 0.01, 'hFrame', 0, -0.15, 0, NS);
      GAP('Through the Slot Behind the Bookshelf', [x0, 0.95, 5.375], X, 0.045, 0.85, Z);
    }
    // ---- the floor lamp (a pole), the houseplant (a jungle), the curtains on a rod (an over/under)
    {
      const o = pole('Floor Lamp', 3.4, 3.55, 0.02, 1.4, 0.012, 'hBrass');
      Solid(o, 3.4, 3.55, 0, 0.025, 0.15, 'hBrass');
      Solid(o, 3.4, 3.55, 1.38, 1.62, 0.19, 'hShade');
      lamp('Floor Lamp Light', [3.4, 1.42, 3.55], 0xffc98a, 30, 3.4);
    }
    {
      const o = O('Houseplant', 'deco'),
        x = 3.95,
        z = 4.95;
      Pot(o, x, z, 0, 0.36, 0.2, { solid: true });
      for (let i = 0; i < 9; i++) {
        const a = i * 2.39 + 0.3,
          rr = 0.18 + (i % 3) * 0.12,
          top = 0.75 + (i % 4) * 0.22,
          lx = x + Math.cos(a) * rr,
          lz = z + Math.sin(a) * rr;
        P(o, [x + Math.cos(a) * 0.03, 0.35, z + Math.sin(a) * 0.03], [lx, top, lz], 0.007, 'hStem', NS);
        const lf = Bc(o, lx + Math.cos(a) * 0.1, top + 0.02, lz + Math.sin(a) * 0.1, 0.16, 0.006, 0.11, 'hLeaf', -a, 0, 0.35, {
          noSurvey: true
        });
        lf.leaf = true;
      }
    }
    {
      const o = O('Curtain Rod', 'overunder');
      OU(o, 0.75, 5.36, 3.45, 5.36, 2.238, 2.262);
      P(o, [0.7, 2.25, 5.36], [3.5, 2.25, 5.36], 0.012, 'hBrass');
      for (const x of [0.75, 3.45]) P(o, [x, 2.25, 5.36], [x, 2.25, 5.44], 0.008, 'hBrass', NS);
      for (const s of [0, 1]) {
        const c = O('Curtain', 'deco');
        for (let i = 0; i < 4; i++) {
          const x = s ? 3.2 + i * 0.07 : 0.78 + i * 0.07;
          B(c, x, x + 0.075, 0.04, 2.25, 5.37 + (i % 2) * 0.025, 5.4 + (i % 2) * 0.025, 'hCurtain', NS);
        }
        soft(c, SOFT);
      }
    }
    {
      const o = O('Pendant Light', 'deco');
      P(o, [1.8, HT, 1.95], [1.8, 2.05, 1.95], 0.004, 'hCable', NS);
      Solid(o, 1.8, 1.95, 1.85, 2.05, 0.2, 'hShade');
      lamp('Pendant', [1.8, 1.85, 1.95], 0xffd6a0, 40, 4.2);
    }
    // ---- the dining table and four chairs: legs, stretchers and spindles to thread
    {
      const o = O('Dining Table', 'overunder');
      OU(o, 5.5, 2.75, 7.3, 2.75, 0.64, 0.76);
      B(o, 5.5, 7.3, 0.72, 0.76, 2.2, 3.3, 'hOakDark');
      B(o, 5.58, 7.22, 0.64, 0.72, 2.27, 2.29, 'hOakDark');
      B(o, 5.58, 7.22, 0.64, 0.72, 3.21, 3.23, 'hOakDark');
      B(o, 5.58, 5.6, 0.64, 0.72, 2.29, 3.21, 'hOakDark');
      B(o, 7.2, 7.22, 0.64, 0.72, 2.29, 3.21, 'hOakDark');
      for (const [x, z] of [
        [5.6, 2.3],
        [7.2, 2.3],
        [5.6, 3.2],
        [7.2, 3.2]
      ])
        pole('Table Leg', x, z, 0, 0.64, 0.028, 'hOakDark');
      GAP('Under the Dining Table', [6.4, 0.32, 2.75], X, 0.42, 0.3, Z);
      // on it: a vase of flowers, a fruit bowl, placemats
      Cyl(o, 6.4, 2.75, 0.76, 0.98, 0.05, 'hVase', { noCollide: false });
      for (let i = 0; i < 5; i++) {
        const a = i * 1.26;
        P(o, [6.4, 0.95, 2.75], [6.4 + Math.cos(a) * 0.09, 1.18, 2.75 + Math.sin(a) * 0.09], 0.004, 'hStem', NS);
        Ball(o, [6.4 + Math.cos(a) * 0.09, 1.19, 2.75 + Math.sin(a) * 0.09], 0.03, i % 2 ? 'hFlowerA' : 'hFlowerB', { noCollide: true });
      }
      for (const [x, z] of [
        [5.85, 2.45],
        [6.95, 2.45],
        [5.85, 3.05],
        [6.95, 3.05]
      ])
        B(o, x - 0.18, x + 0.18, 0.76, 0.763, z - 0.12, z + 0.12, 'hPlacemat', { noCollide: true, decal: 1 });
    }
    const chair = (cx, cz, face) => {
      // face: the way the sitter looks (radians, 0 = +z); a seat 44 x 42 cm at 45 cm, a back of three spindles
      const c = Math.cos(face),
        s = Math.sin(face),
        L = (lx, lz) => [cx + lx * c + lz * s, cz - lx * s + lz * c];
      const o = O('Dining Chair', 'overunder');
      const [ax, az] = L(-0.2, 0),
        [bx, bz] = L(0.2, 0);
      OU(o, ax, az, bx, bz, 0.44, 0.47);
      Bc(o, cx, 0.455, cz, 0.22, 0.015, 0.21, 'hOak', face);
      for (const lx of [-0.19, 0.19])
        for (const lz of [-0.18, 0.18]) {
          const [x, z] = L(lx, lz);
          Cyl(o, x, z, 0, lz < 0 ? 0.95 : 0.44, 0.016, 'hOak');
        }
      const [b0x, b0z] = L(-0.19, -0.18),
        [b1x, b1z] = L(0.19, -0.18);
      P(o, [b0x, 0.9, b0z], [b1x, 0.9, b1z], 0.03, 'hOak');
      for (const lx of [-0.095, 0, 0.095]) {
        const [x, z] = L(lx, -0.18);
        P(o, [x, 0.47, z], [x, 0.88, z], 0.009, 'hOak');
      }
      const r = O('Chair Rung', 'overunder'),
        [f0x, f0z] = L(-0.19, 0.18),
        [f1x, f1z] = L(0.19, 0.18);
      r.obstacle = { a: V(f0x, 0, f0z), b: V(f1x, 0, f1z), under: g(0.14), over: g(0.16) };
      P(r, [f0x, 0.15, f0z], [f1x, 0.15, f1z], 0.009, 'hOak');
      const [gx, gz] = L(-0.0475, -0.18);
      GAP('Through the Chair Back', [gx, 0.67, gz], v3(s, 0, c), 0.026, 0.165, v3(c, 0, -s));
    };
    chair(5.9, 1.95, 0);
    chair(6.9, 1.95, 0);
    chair(5.9, 3.55, Math.PI);
    chair(6.9, 3.55, Math.PI);
    // toys left on the rug: a red car and a few blocks
    const toyCar = (name, x, z, ry, sc, mat) => {
      const o = O(name, 'deco');
      Bc(o, x, 0.028 * sc, z, 0.07 * sc, 0.018 * sc, 0.035 * sc, mat, ry);
      Bc(o, x - Math.cos(ry) * 0.01 * sc, 0.055 * sc, z + Math.sin(ry) * 0.01 * sc, 0.035 * sc, 0.012 * sc, 0.03 * sc, 'hGlassDark', ry);
      for (const lx of [-0.045, 0.045])
        for (const lz of [-0.038, 0.038]) {
          const wx = x + Math.cos(ry) * lx * sc + Math.sin(ry) * lz * sc,
            wz = z - Math.sin(ry) * lx * sc + Math.cos(ry) * lz * sc;
          P(
            o,
            [wx - Math.sin(ry) * 0.008 * sc, 0.014 * sc, wz - Math.cos(ry) * 0.008 * sc],
            [wx + Math.sin(ry) * 0.008 * sc, 0.014 * sc, wz + Math.cos(ry) * 0.008 * sc],
            0.014 * sc,
            'hBlack',
            NS
          );
        }
      return o;
    };
    toyCar('Toy Car', 0.35, 2.55, 0.7, 1, 'hToyRed');
    for (const [x, z, m, ry] of [
      [0.1, 1.3, 'hBlockBlue', 0.3],
      [0.18, 1.36, 'hBlockYellow', 1.1],
      [0.14, 1.33, 'hBlockRed', 0.6]
    ]) {
      const o = O('Toy Block', 'deco');
      Bc(o, x, m === 'hBlockRed' ? 0.075 : 0.025, z, 0.025, 0.025, 0.025, m, ry, 0, 0, NS);
    }
    // ================================================================ B  the kitchen (x 3.4..8.5, z -6..-0.4)
    // ---- the counters: an L along the north and east walls on a 10 cm toe kick. Behind the kick plate, under the cabinets, runs the
    // toe-kick tunnel (80 cm tall in the game); the plate is broken in three places, so you can dive in and come out round the corner.
    {
      const o = O('Kitchen Counter', 'deco'),
        TK = 0.1, // toe kick
        CT = 0.88; // counter top
      // cabinets (sink bay lower), the corner, the east run
      B(o, 3.46, 5.55, TK, CT, -5.94, -5.42, 'hCabinet', NS);
      B(o, 5.55, 6.05, TK, 0.66, -5.94, -5.42, 'hCabinet', NS);
      B(o, 6.05, 8.44, TK, CT, -5.94, -5.42, 'hCabinet', NS);
      B(o, 7.86, 8.44, TK, CT, -5.42, -2.62, 'hCabinet', NS);
      // the top, round the sink
      B(o, 3.46, 5.55, CT, CT + 0.04, -5.94, -5.36, 'hCounter', NS);
      B(o, 6.05, 8.44, CT, CT + 0.04, -5.94, -5.36, 'hCounter', NS);
      B(o, 5.55, 6.05, CT, CT + 0.04, -5.94, -5.86, 'hCounter', NS);
      B(o, 5.55, 6.05, CT, CT + 0.04, -5.44, -5.36, 'hCounter', NS);
      B(o, 7.8, 8.44, CT, CT + 0.04, -5.36, -2.6, 'hCounter', NS);
      // the sink: a steel basin 22 cm deep
      B(o, 5.55, 6.05, 0.66, 0.68, -5.86, -5.44, 'hSteel', NS);
      B(o, 5.55, 5.57, 0.68, CT, -5.86, -5.44, 'hSteel', NS);
      B(o, 6.03, 6.05, 0.68, CT, -5.86, -5.44, 'hSteel', NS);
      Cyl(o, 5.8, -5.65, 0.68, 0.685, 0.025, 'hDark', { noCollide: true });
      // door and drawer lines on the cabinet fronts (drawn only)
      for (let x = 3.46; x < 7.8; x += 0.5)
        B(o, x, x + 0.006, TK + 0.02, CT - 0.02, -5.421, -5.415, 'hTrim', { noCollide: true, decal: 1 });
      for (let x = 3.71; x < 7.8; x += 0.5)
        if (x < 5.5 || x > 6.1) B(o, x - 0.06, x + 0.06, 0.7, 0.715, -5.422, -5.414, 'hChrome', { noCollide: true });
      for (let z = -5.2; z < -2.7; z += 0.55) B(o, 7.854, 7.86, TK + 0.02, CT - 0.02, z, z + 0.006, 'hTrim', { noCollide: true, decal: 1 });
      // the kick plates, broken at x 4.0..4.24, x 6.6..6.84 and z -3.4..-3.16
      B(o, 3.46, 4.0, 0, TK, -5.42, -5.4, 'hGrey', NS);
      B(o, 4.24, 6.6, 0, TK, -5.42, -5.4, 'hGrey', NS);
      B(o, 6.84, 7.86, 0, TK, -5.42, -5.4, 'hGrey', NS);
      B(o, 7.84, 7.86, 0, TK, -5.4, -3.4, 'hGrey', NS);
      B(o, 7.84, 7.86, 0, TK, -3.16, -2.62, 'hGrey', NS);
      B(o, 7.84, 8.44, 0, CT, -2.64, -2.62, 'hCabinet', NS); // the end panel closes the tunnel
      // the broken pieces lie on the tiles
      Bc(o, 4.12, 0.008, -5.3, 0.1, 0.008, 0.05, 'hGrey', 0.3, 0, 0, NS);
      Bc(o, 7.7, 0.008, -3.28, 0.05, 0.008, 0.11, 'hGrey', -0.2, 0, 0, NS);
      // inside the tunnel: dust, a lost bottle cap, a dead spider's web of crumbs
      const t = O('Toe-Kick Tunnel Stuff', 'deco');
      for (const [x, z] of [
        [4.6, -5.7],
        [5.9, -5.6],
        [7.2, -5.75],
        [8.1, -4.6],
        [8.2, -3.0]
      ])
        Ball(t, [x, 0.012, z], 0.018, 'hDust', { leafSolid: true });
      Cyl(t, 6.2, -5.65, 0, 0.008, 0.016, 'hToyRed', { noCollide: true });
      GAP('Toe-Kick Tunnel', [4.12, TK / 2, -5.41], Z, 0.11, TK / 2 - 0.006, X);
      GAP('Toe-Kick Tunnel', [6.72, TK / 2, -5.41], Z, 0.11, TK / 2 - 0.006, X);
      GAP('Toe-Kick Tunnel', [7.85, TK / 2, -3.28], X, 0.11, TK / 2 - 0.006, Z);
      lamp('Under-Cabinet Glow', [8.15, 0.06, -4.2], 0xffb070, 6, 0.9);
      // the uppers (over the window there is none), with a light strip under them
      B(o, 3.46, 4.9, 1.45, 2.2, -5.94, -5.62, 'hCabinet', NS);
      B(o, 6.7, 8.44, 1.45, 2.2, -5.94, -5.62, 'hCabinet', NS);
      B(o, 8.12, 8.44, 1.45, 2.2, -5.62, -3.6, 'hCabinet', NS);
      B(o, 3.5, 4.86, 1.44, 1.45, -5.7, -5.66, 'hBulb', { noCollide: true });
      B(o, 6.74, 8.1, 1.44, 1.45, -5.7, -5.66, 'hBulb', { noCollide: true });
      // the cooktop on the east run
      for (const [z, r] of [
        [-4.45, 0.09],
        [-4.0, 0.07],
        [-3.6, 0.09]
      ])
        Cyl(o, 8.12, z, CT + 0.04, CT + 0.043, r, 'hBlackGloss', { noCollide: true });
    }
    // ---- on the counters: the faucet (an arch), a dish rack of plates (a slot canyon), mugs, a utensil crock, a kettle, a toaster
    {
      const o = O('Faucet', 'overunder');
      P(o, [5.8, 0.92, -5.9], [5.8, 1.2, -5.9], 0.015, 'hChrome');
      P(o, [5.8, 1.2, -5.9], [5.8, 1.24, -5.78], 0.013, 'hChrome');
      P(o, [5.8, 1.24, -5.78], [5.8, 1.18, -5.66], 0.013, 'hChrome');
      P(o, [5.812, 1.0, -5.9], [5.88, 1.0, -5.9], 0.008, 'hChrome', NS);
      OU(o, 5.66, -5.78, 5.94, -5.78, 0.92 + 0.003, 1.24);
      const d = O('Dish Rack', 'deco');
      B(d, 6.15, 6.63, 0.92, 0.935, -5.84, -5.46, 'hWhitePlastic', NS);
      for (let i = 0; i < 6; i++) {
        const x = 6.2 + i * 0.075;
        Bc(d, x, 1.04, -5.65, 0.004, 0.11, 0.11, 'hCeramic', 0, 0, 0.12, NS); // a plate on edge
        P(d, [x + 0.035, 0.935, -5.82], [x + 0.035, 1.0, -5.82], 0.002, 'hSteel', NS);
        P(d, [x + 0.035, 0.935, -5.48], [x + 0.035, 1.0, -5.48], 0.002, 'hSteel', NS);
      }
      GAP('Through the Dish Rack', [6.235, 1.04, -5.65], X, 0.09, 0.09, Z);
      const m = O('Counter Things', 'deco');
      for (const [x, z, mt] of [
        [4.6, -5.6, 'hMug'],
        [4.75, -5.75, 'hCeramic'],
        [7.1, -5.6, 'hMug']
      ]) {
        Cyl(m, x, z, 0.92, 1.02, 0.04, mt);
        P(m, [x + 0.04, 0.95, z], [x + 0.065, 0.97, z], 0.008, mt, NS);
      }
      Cyl(m, 3.75, -5.75, 0.92, 1.08, 0.06, 'hCeramic');
      for (let i = 0; i < 4; i++)
        P(m, [3.75, 1.0, -5.75], [3.72 + i * 0.02, 1.3, -5.77 + i * 0.01], 0.006, i % 2 ? 'hWalnut' : 'hSteel', NS);
      Cyl(m, 7.5, -5.7, 0.92, 1.1, 0.09, 'hSteel'); // the kettle
      P(m, [7.42, 1.12, -5.7], [7.58, 1.12, -5.7], 0.01, 'hBlack', NS);
      B(m, 4.1, 4.4, 0.92, 1.1, -5.84, -5.66, 'hChrome'); // the toaster
      B(m, 4.17, 4.21, 1.098, 1.101, -5.8, -5.7, 'hDark', { noCollide: true, decal: 1 });
      B(m, 4.29, 4.33, 1.098, 1.101, -5.8, -5.7, 'hDark', { noCollide: true, decal: 1 });
      B(m, 8.0, 8.35, 0.92, 0.935, -2.95, -2.7, 'hOakLight', NS); // a cutting board
    }
    // ---- the fridge: a white cliff 14 m tall, magnets and a child's drawing on its door
    {
      const o = O('Fridge', 'wall', { wallNormal: v3(-1, 0, 0), tall: g(1.8) });
      B(o, 7.74, 8.44, 0, 1.8, -2.5, -1.75, 'hFridge');
      B(o, 7.735, 7.74, 1.22, 1.24, -2.48, -1.77, 'hGrey', { noCollide: true, decal: 1 });
      P(o, [7.727, 1.3, -1.82], [7.727, 1.7, -1.82], 0.012, 'hChrome', NS);
      P(o, [7.727, 0.7, -1.82], [7.727, 1.1, -1.82], 0.012, 'hChrome', NS);
      B(o, 7.733, 7.735, 1.35, 1.6, -2.4, -2.15, 'hPaper', { noCollide: true, decal: 2 });
      for (const [y, z, mt] of [
        [1.62, -2.3, 'hToyRed'],
        [1.5, -2.05, 'hToyYellow'],
        [1.0, -2.3, 'hToyGreen']
      ])
        B(o, 7.728, 7.735, y - 0.02, y + 0.02, z - 0.02, z + 0.02, mt, { noCollide: true });
    }
    // ---- the island: a counter in the middle with an overhang to sit at, three stools, a fruit bowl and a tipped-over cereal box
    {
      const o = O('Kitchen Island', 'deco');
      B(o, 4.9, 6.9, 0.1, 0.88, -3.5, -2.75, 'hCabinet', NS);
      B(o, 4.92, 6.88, 0, 0.1, -3.46, -2.79, 'hCabinet', NS);
      B(o, 4.85, 6.95, 0.88, 0.92, -3.55, -2.45, 'hCounter');
      for (let x = 5.15; x < 6.9; x += 0.5) B(o, x - 0.06, x + 0.06, 0.78, 0.79, -3.506, -3.5, 'hChrome', { noCollide: true });
      // the fruit bowl
      const f = O('Fruit Bowl', 'deco');
      Cyl(f, 5.3, -3.15, 0.92, 0.935, 0.13, 'hCeramic');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        Bc(f, 5.3 + Math.cos(a) * 0.13, 0.97, -3.15 + Math.sin(a) * 0.13, 0.035, 0.04, 0.006, 'hCeramic', -a + Math.PI / 2, 0.35, 0, NS);
      }
      Ball(f, [5.26, 0.985, -3.12], 0.045, 'hApple');
      Ball(f, [5.35, 0.98, -3.2], 0.045, 'hOrange');
      Ball(f, [5.33, 1.04, -3.1], 0.04, 'hApple');
      P(f, [5.2, 1.0, -3.22], [5.38, 1.02, -3.24], 0.018, 'hBanana', NS);
      // the cereal box, on its back, its top open: crawl inside. The cereal spilled out across the island
      const c = O('Cereal Box', 'deco'),
        x0 = 6.0,
        x1 = 6.32,
        z0 = -3.28,
        z1 = -3.06,
        y0 = 0.92,
        y1 = 1.01,
        th = 0.004;
      B(c, x0, x1, y0, y0 + th, z0, z1, 'hCardboard', NS);
      B(c, x0, x1, y1 - th, y1, z0, z1, 'hCereal', NS);
      B(c, x0, x1, y0, y1, z0, z0 + th, 'hCardboard', NS);
      B(c, x0, x1, y0, y1, z1 - th, z1, 'hCardboard', NS);
      B(c, x0, x0 + th, y0, y1, z0, z1, 'hCardboard', NS);
      Bc(c, x1 + 0.03, y1 + 0.012, (z0 + z1) / 2, 0.035, 0.003, 0.105, 'hCardboard', 0, 0, -0.35, { noCollide: true }); // the flap
      GAP('Into the Cereal Box', [x1, (y0 + y1) / 2, (z0 + z1) / 2], X, (z1 - z0) / 2 - 0.014, (y1 - y0) / 2 - 0.014, Z);
      for (let i = 0; i < 26; i++) Ball(c, [x1 + 0.03 + R() * 0.35, 0.928, -3.32 + R() * 0.3], 0.008, 'hCerealBit', { noCollide: true });
      for (let i = 0; i < 5; i++) Ball(c, [6.95 - R() * 0.4, 0.008, -2.4 + R() * 0.3], 0.008, 'hCerealBit', { noCollide: true });
      // the stools: a seat on four splayed legs with a footrest ring
      for (const sx of [5.3, 5.9, 6.5]) {
        const s = O('Bar Stool', 'overunder'),
          sz = -2.1;
        OU(s, sx - 0.16, sz, sx + 0.16, sz, 0.64, 0.68);
        Cyl(s, sx, sz, 0.64, 0.68, 0.17, 'hWalnut');
        for (const [dx, dz] of [
          [-1, -1],
          [1, -1],
          [-1, 1],
          [1, 1]
        ])
          P(s, [sx + dx * 0.1, 0.64, sz + dz * 0.1], [sx + dx * 0.15, 0.015, sz + dz * 0.15], 0.012, 'hSteel', NS);
        const r = O('Stool Footrest', 'overunder');
        r.obstacle = { a: V(sx - 0.13, 0, sz + 0.13), b: V(sx + 0.13, 0, sz + 0.13), under: g(0.24), over: g(0.26) };
        for (const [a, b] of [
          [
            [-1, -1],
            [1, -1]
          ],
          [
            [1, -1],
            [1, 1]
          ],
          [
            [1, 1],
            [-1, 1]
          ],
          [
            [-1, 1],
            [-1, -1]
          ]
        ])
          P(r, [sx + a[0] * 0.135, 0.25, sz + a[1] * 0.135], [sx + b[0] * 0.135, 0.25, sz + b[1] * 0.135], 0.008, 'hSteel', NS);
      }
      // two pendants over the island
      for (const x of [5.4, 6.4]) {
        const p = O('Kitchen Pendant', 'deco');
        P(p, [x, 1.62, -3.0], [x, HT, -3.0], 0.004, 'hBlack', NS);
        Solid(p, x, -3.0, 1.5, 1.62, 0.12, 'hBlackGloss', { cone: true });
        Ball(p, [x, 1.5, -3.0], 0.04, 'hBulb', NS);
        lamp('Kitchen Pendant Light', [x, 1.45, -3.0], 0xffd2a0, 26, 3.2);
      }
    }
    // ---- the trash can by the door: open, a liner, crumpled paper: dive in
    {
      const o = O('Trash Can', 'deco'),
        cx = 3.8,
        cz = -1.0,
        r = 0.17,
        h = 0.56;
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * Math.PI * 2;
        Bc(o, cx + Math.cos(a) * r, h / 2, cz + Math.sin(a) * r, 0.036, h / 2, 0.006, 'hSteel', -a + Math.PI / 2, 0, 0, NS);
      }
      Cyl(o, cx, cz, 0, 0.02, r, 'hSteel');
      P(o, [cx - r, h, cz], [cx + r, h, cz], 0.006, 'hBlack', { noCollide: true });
      for (const [dx, dz, y] of [
        [0.05, 0.02, 0.06],
        [-0.06, -0.04, 0.07],
        [0.0, -0.08, 0.05]
      ])
        Ball(o, [cx + dx, y, cz + dz], 0.05, 'hPaper', { leafSolid: true });
      GAP('Into the Trash Can', [cx, h - 0.02, cz], Y, 0.11, 0.11, X);
    }
    // ================================================================ C  the study (x -8.5..-3.2, z -0.4..5.5)
    // ---- the desk: a trestle desk against the west wall, under the window; the stretcher bar between the trestles is an over/under
    {
      const o = O('Desk', 'overunder'),
        DT = 0.73;
      OU(o, -8.1, 0.85, -8.1, 2.85, DT, DT + 0.03);
      B(o, -8.44, -7.72, DT, DT + 0.03, 0.8, 2.9, 'hOakLight');
      for (const z of [0.9, 2.8]) {
        for (const x of [-8.36, -7.82]) P(o, [x, 0, z], [x, DT, z], 0.02, 'hSteel', NS);
        P(o, [-8.36, 0.05, z], [-7.82, 0.05, z], 0.015, 'hSteel', NS);
        P(o, [-8.36, DT - 0.04, z], [-7.82, DT - 0.04, z], 0.015, 'hSteel', NS);
      }
      const s = O('Desk Stretcher', 'overunder');
      P(s, [-8.36, 0.22, 0.9], [-8.36, 0.22, 2.8], 0.014, 'hSteel', NS);
      s.obstacle = { a: V(-8.36, 0, 0.9), b: V(-8.36, 0, 2.8), under: g(0.21), over: g(0.24) };
      GAP('Under the Desk', [-7.72, DT / 2, 1.85], X, 0.88, DT / 2 - 0.02, Z);
      // the monitor on a stand: fly under the screen either side of its neck
      const m = O('Monitor', 'overunder');
      Cyl(m, -8.25, 1.85, DT + 0.03, DT + 0.045, 0.1, 'hBlack');
      B(m, -8.29, -8.25, DT + 0.045, 1.0, 1.83, 1.87, 'hBlack');
      B(m, -8.25, -8.22, 0.95, 1.32, 1.52, 2.18, 'hBlack');
      B(m, -8.22, -8.219, 0.965, 1.305, 1.535, 2.165, 'hMonitor', { noCollide: true, decal: 1 });
      OU(m, -8.235, 1.52, -8.235, 2.18, 0.95, 1.32);
      GAP('Under the Monitor', [-8.2, 0.868, 1.67], X, 0.12, 0.068, Z);
      GAP('Under the Monitor', [-8.2, 0.868, 2.03], X, 0.12, 0.068, Z);
      lamp('Monitor Glow', [-8.05, 1.1, 1.85], 0x9cc8ff, 10, 1.4);
      // the keyboard: an ordinary tenkeyless board, real keycaps on a 19 mm pitch, rows from the function keys (by the monitor) down to
      // the space bar; a low ridged plain to skim over
      const k = O('Keyboard', 'deco'),
        U = 0.019,
        kx0 = -8.015,
        kzL = 2.07,
        KY = DT + 0.03;
      B(k, kx0 - 0.008, kx0 + 6 * U + 0.012, KY, KY + 0.018, 1.7, kzL + 0.01, 'hBlack', NS);
      const rows = [
        ['e1', 0.5, 1, 1, 1, 1, 0.5, 1, 1, 1, 1, 0.5, 1, 1, 1, 1, 0.5, 1, 1, 1],
        [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'm2', 0.5, 'm1', 'm1', 'm1'],
        ['m1.5', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'm1.5', 0.5, 'm1', 'm1', 'm1'],
        ['m1.75', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'm2.25'],
        ['m2.25', 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 'm2.75', 1.5, 'm1'],
        ['m1.25', 'm1.25', 'm1.25', 6.25, 'm1.25', 'm1.25', 'm1.25', 'm1.25', 0.5, 'm1', 'm1', 'm1']
      ];
      rows.forEach((row, i) => {
        const x = kx0 + i * U + (i ? 0.005 : 0);
        let z = kzL;
        for (const it of row) {
          const t = typeof it === 'string' ? it[0] : '',
            w = typeof it === 'string' ? +it.slice(1) : it;
          // a plain number after a half-unit gap or 1.5 in the arrow row is a key; 0.5 alone is a gap
          const gap = !t && (w === 0.5 || (i === 4 && w === 1.5));
          if (!gap)
            B(
              k,
              x + 0.0015,
              x + U - 0.0015,
              KY + 0.018,
              KY + 0.027,
              z - w * U + 0.0015,
              z - 0.0015,
              t === 'e' ? 'hToyRed' : t === 'm' ? 'hGrey' : 'hWhitePlastic',
              NS
            );
          z -= w * U;
        }
      });
      // the mouse and its cable, the speakers, a controller, a stack of books
      const t = O('Desk Things', 'deco');
      Bc(t, -7.93, DT + 0.045, 2.25, 0.05, 0.015, 0.032, 'hBlack', 0.15);
      P(t, [-7.98, DT + 0.035, 2.25], [-8.3, DT + 0.035, 2.2], 0.003, 'hCable', { noCollide: true });
      for (const z of [1.25, 2.45]) {
        B(t, -8.42, -8.28, DT + 0.03, DT + 0.24, z - 0.06, z + 0.06, 'hBlackGloss');
        P(t, [-8.28, DT + 0.16, z], [-8.276, DT + 0.16, z], 0.04, 'hDark', { noCollide: true });
        P(t, [-8.28, DT + 0.08, z], [-8.276, DT + 0.08, z], 0.022, 'hDark', { noCollide: true });
      }
      Bc(t, -7.92, DT + 0.045, 1.2, 0.05, 0.015, 0.08, 'hBlack', 0.1);
      Ball(t, [-7.96, DT + 0.045, 1.13], 0.03, 'hBlack');
      Ball(t, [-7.96, DT + 0.045, 1.27], 0.03, 'hBlack');
      for (let i = 0; i < 3; i++)
        Bc(t, -8.28, DT + 0.045 + i * 0.03, 2.79, 0.12, 0.014, 0.09, ['hBookRed', 'hBookBlue', 'hBookCream'][i], i * 0.2 - 0.2);
      // A half-finished drawing of the little glider on the books. Stay on the
      // south end of the desk, beyond the headphones. Only append visuals.
      {
        const flat = { noCollide: true };
        const top = DT + 0.03;
        const detail = (x, y, z, w, h, d, mat, yaw = 0) =>
          Bc(t, x, top + y, z, w / 2, h / 2, d / 2, mat, yaw, 0, 0, flat);
        detail(-7.948, 0.0004, 2.797, 0.131, 0.0008, 0.147, 'hBookCream', -0.17);
        detail(-7.919, 0.0012, 2.794, 0.146, 0.0008, 0.122, 'hPaper', 0.09);
        // Graphite outline, with one wing still missing.
        const sketch = [[-42, 0], [-17, -5], [4, -49], [12, -48], [7, -5],
          [40, -3], [49, -15], [51, 0], [47, 14], [39, 3], [8, 5], [11, 17]];
        const point = ([x, z]) => [-7.92 + x / 1000, top + 0.002, 2.795 + z / 1000];
        for (let i = 1; i < sketch.length; i++)
          P(t, point(sketch[i - 1]), point(sketch[i]), 0.00075, 'hDark', flat);
        // Pencil with exposed wood, graphite, ferrule and eraser.
        const pen = u => [-7.845 + u * 0.19, top + 0.0045, 2.701 + u];
        for (const [a, b, r, mat] of [
          [0, 0.003, 0.001, 'hDark'], [0.003, 0.013, 0.0027, 'hOakLight'],
          [0.013, 0.146, 0.004, 'hToyYellow'], [0.146, 0.156, 0.0045, 'hSteel'],
          [0.156, 0.165, 0.004, 'hToyRed']
        ]) P(t, pen(a), pen(b), r, mat, flat);
        // The book stack ends 89 mm above the desktop.
        detail(-8.28, 0.095, 2.79, 0.143, 0.012, 0.012, 'hToyRed');
        detail(-8.299, 0.103, 2.79, 0.029, 0.004, 0.142, 'hToyBlue');
        detail(-8.222, 0.103, 2.79, 0.017, 0.004, 0.055, 'hToyBlue');
        detail(-8.219, 0.115, 2.79, 0.016, 0.02, 0.004, 'hToyRed');
        for (const z of [2.725, 2.855]) detail(-8.299, 0.1055, z, 0.029, 0.001, 0.009, 'hToyYellow');
      }
      // the headphones lying open on the desk: an arch to fly under
      const hp = O('Headphones', 'overunder'),
        hz = 2.52,
        hr = 0.13;
      for (const s2 of [-1, 1]) Bc(hp, -7.95, DT + 0.075, hz + s2 * hr, 0.045, 0.045, 0.02, 'hBlack');
      for (let i = 0; i < 10; i++) {
        const a0 = (i / 10) * Math.PI,
          a1 = ((i + 1) / 10) * Math.PI;
        P(
          hp,
          [-7.95, DT + 0.1 + Math.sin(a0) * hr, hz - Math.cos(a0) * hr],
          [-7.95, DT + 0.1 + Math.sin(a1) * hr, hz - Math.cos(a1) * hr],
          0.008,
          'hBlackGloss',
          NS
        );
      }
      OU(hp, -8.0, hz, -7.9, hz, DT + 0.03, DT + 0.1 + hr + 0.01);
      GAP('Under the Headphones', [-7.95, DT + 0.105, hz], X, hr - 0.045, 0.06, Z);
      // the desk lamp: base, two arms, a shade
      const l = O('Desk Lamp', 'deco');
      Solid(l, -8.3, 0.95, DT + 0.03, DT + 0.05, 0.07, 'hBlack');
      P(l, [-8.3, DT + 0.05, 0.95], [-8.2, DT + 0.35, 0.98], 0.008, 'hBlack');
      P(l, [-8.2, DT + 0.35, 0.98], [-8.02, DT + 0.42, 1.02], 0.008, 'hBlack');
      Solid(l, -8.0, 1.02, DT + 0.32, DT + 0.42, 0.07, 'hBlackGloss', { cone: true });
      lamp('Desk Lamp Light', [-8.0, DT + 0.28, 1.02], 0xffcf8a, 18, 2.0);
      // cables down the back of the desk to a power strip: vines to slalom
      const cb = O('Desk Cables', 'deco');
      for (const [z, sw] of [
        [1.84, 0.05],
        [1.25, -0.04],
        [2.45, 0.06],
        [2.0, -0.02]
      ]) {
        P(cb, [-8.43, DT, z], [-8.4, 0.35, z + sw], 0.006, 'hCable', NS);
        P(cb, [-8.4, 0.35, z + sw], [-8.42, 0.01, 1.85], 0.006, 'hCable', NS);
      }
      B(cb, -8.44, -8.38, 0, 0.04, 1.6, 2.1, 'hWhitePlastic', NS);
    }
    // ---- the computer tower on the floor, its side panel off: fly in among the cards and fans
    {
      const o = O('Computer Tower', 'deco'),
        x0 = -8.42,
        x1 = -8.2,
        z0 = 3.05,
        z1 = 3.5,
        H = 0.46,
        th = 0.008;
      B(o, x0, x0 + th, 0.02, H, z0, z1, 'hBlack', NS);
      B(o, x0, x1, H - th, H, z0, z1, 'hBlack', NS);
      B(o, x0, x1, 0.02, 0.02 + th, z0, z1, 'hBlack', NS);
      B(o, x0, x1, 0.02, H, z0, z0 + th, 'hBlack', NS);
      B(o, x0, x1, 0.02, H, z1 - th, z1, 'hBlack', NS);
      for (const z of [z0 + 0.05, z1 - 0.05]) for (const x of [x0 + 0.03, x1 - 0.03]) Cyl(o, x, z, 0, 0.02, 0.012, 'hRubber');
      B(o, x0 + th, x0 + th + 0.004, 0.08, 0.4, z0 + 0.04, z1 - 0.04, 'hToyGreen', { noCollide: true, decal: 1 });
      B(o, x0 + th, x0 + 0.13, 0.2, 0.23, z0 + 0.1, z0 + 0.36, 'hGrey', NS); // the graphics card
      for (const y of [0.3, 0.36]) B(o, x0 + th, x0 + 0.06, y, y + 0.012, z0 + 0.2, z0 + 0.3, 'hToyRed', NS); // memory
      for (const y of [0.13, 0.33])
        P(o, [(x0 + x1) / 2, y, z1 - th - 0.004], [(x0 + x1) / 2, y, z1 - th], 0.055, 'hToyPurple', { noCollide: true });
      B(o, x1 - 0.004, x1, H - 0.03, H - 0.02, z0, z1, 'hToyPurple', { noCollide: true }); // a glowing strip
      GAP('Into the Computer Tower', [x1, (0.03 + H) / 2, (z0 + z1) / 2], X, (z1 - z0) / 2 - 0.02, (H - 0.03) / 2 - 0.02, Z);
      lamp('Tower Glow', [x0 + 0.1, 0.25, (z0 + z1) / 2], 0xc070ff, 6, 0.8);
    }
    // ---- the office chair: a pole on a five-star base, a seat, a back
    {
      const cx = -7.35,
        cz = 1.85;
      pole('Office Chair Column', cx, cz, 0.06, 0.46, 0.025, 'hSteel');
      const o = O('Office Chair', 'deco');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 + 0.3;
        P(o, [cx, 0.06, cz], [cx + Math.cos(a) * 0.3, 0.05, cz + Math.sin(a) * 0.3], 0.018, 'hBlack', NS);
        Ball(o, [cx + Math.cos(a) * 0.3, 0.025, cz + Math.sin(a) * 0.3], 0.025, 'hBlack', NS);
      }
      Bc(o, cx, 0.49, cz, 0.24, 0.035, 0.23, 'hArmchair');
      Bc(o, cx + 0.24, 0.78, cz, 0.03, 0.26, 0.22, 'hArmchair', 0, 0, 0.12);
      P(o, [cx + 0.2, 0.49, cz], [cx + 0.25, 0.58, cz], 0.015, 'hBlack', NS);
      soft(o, SOFT, 10);
    }
    // ---- the study's bookcase on the hall wall, and a waste-paper basket
    {
      const o = O('Study Bookcase', 'deco'),
        x0 = -3.58,
        x1 = -3.27,
        z0 = 2.6,
        z1 = 4.4,
        H = 1.9;
      B(o, x1 - 0.015, x1, 0, H, z0, z1, 'hWalnut', NS);
      B(o, x0, x1, 0, H, z0, z0 + 0.02, 'hWalnut', NS);
      B(o, x0, x1, 0, H, z1 - 0.02, z1, 'hWalnut', NS);
      const books = O('Books', 'deco');
      for (let i = 0; i < 5; i++) {
        const y = 0.06 + i * 0.37;
        B(o, x0, x1 - 0.015, y - 0.02, y, z0 + 0.02, z1 - 0.02, 'hWalnut', NS);
        // books stand with their spines toward the room
        let z = z0 + 0.03;
        while (z < z1 - 0.06) {
          const w = 0.02 + R() * 0.025,
            h = 0.18 + R() * 0.12;
          if (i === 2 && z + 0.048 > 3.3 && z < 3.55) {
            z = 3.55;
            continue;
          }
          B(
            books,
            x1 - 0.015 - 0.2 + R() * 0.04,
            x1 - 0.015,
            y,
            y + h,
            z,
            Math.min(z + w, z1 - 0.03),
            ['hBookRed', 'hBookBlue', 'hBookGreen', 'hBookCream', 'hBookBlack', 'hBookOchre'][(R() * 6) | 0],
            NS
          );
          z += w + 0.002;
        }
      }
      B(o, x0, x1, H - 0.02, H, z0, z1, 'hWalnut', NS);
      GAP('Through the Bookcase', [-3.42, 0.93, 3.425], X, 0.1, 0.1, Z);
      const w = O('Waste Basket', 'deco');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        Bc(w, -7.55 + Math.cos(a) * 0.12, 0.15, 3.3 + Math.sin(a) * 0.12, 0.032, 0.15, 0.006, 'hWicker', -a + Math.PI / 2, 0, 0, NS);
      }
      Ball(w, [-7.55, 0.05, 3.3], 0.05, 'hPaper', { leafSolid: true });
      Ball(w, [-7.4, 0.03, 3.5], 0.035, 'hPaper', { leafSolid: true });
      lamp('Study Ceiling Light', [-5.85, 2.35, 2.5], 0xffd6a8, 12, 4.5);
      Solid(w, -5.85, 2.5, 2.44, HT, 0.16, 'hShade');
    }
    // ================================================================ D  the bedroom (x -8.5..-3.2, z -6..-0.4)
    // ---- the bed: a cave under it 2 m tall (in the game), a duvet hanging to the floor on one side, pillows, a bear
    {
      const o = O('Bed', 'overunder'),
        x0 = -8.44,
        x1 = -6.44,
        z0 = -4.0,
        z1 = -2.4;
      OU(o, -8.3, -3.2, -6.5, -3.2, 0.25, 0.66);
      B(o, x0, x0 + 0.06, 0, 1.1, z0 - 0.04, z1 + 0.04, 'hWalnut'); // the headboard
      B(o, x0 + 0.06, x1, 0.25, 0.33, z0, z0 + 0.04, 'hWalnut', NS);
      B(o, x0 + 0.06, x1, 0.25, 0.33, z1 - 0.04, z1, 'hWalnut', NS);
      B(o, x1 - 0.04, x1, 0.25, 0.4, z0 + 0.04, z1 - 0.04, 'hWalnut', NS);
      B(o, x0 + 0.06, x1 - 0.04, 0.3, 0.33, z0 + 0.04, z1 - 0.04, 'hOakLight', NS); // the slats as a board
      const m0 = o.prims.length;
      B(o, x0 + 0.06, x1 - 0.04, 0.33, 0.58, z0 + 0.03, z1 - 0.03, 'hBedding');
      B(o, -7.6, x1 + 0.02, 0.58, 0.64, z0 - 0.06, z1 + 0.06, 'hDuvet');
      B(o, -7.6, x1 + 0.02, 0.36, 0.64, z1 + 0.04, z1 + 0.06, 'hDuvet', NS); // hangs over the south rail
      B(o, -7.4, x1 + 0.02, 0, 0.64, z0 - 0.06, z0 - 0.04, 'hDuvet', NS); // and to the floor on the north side
      Bc(o, -7.6, 0.62, (z0 + z1) / 2, 0.06, 0.04, 0.82, 'hDuvet', 0, 0, 0.3); // the turned-down edge
      for (const z of [-3.55, -2.85]) Bc(o, -8.2, 0.65, z, 0.14, 0.07, 0.3, 'hPillowBed', 0, 0, 0.2);
      soft(o, SOFT, m0);
      for (const x of [-8.34, -7.43, -6.52]) for (const z of [z0 + 0.04, z1 - 0.04]) pole('Bed Leg', x, z, 0, 0.25, 0.028, 'hWalnut');
      GAP('Under the Bed', [-7.885, 0.125, z1 - 0.02], Z, 0.41, 0.115, X);
      GAP('Under the Bed', [-6.975, 0.125, z1 - 0.02], Z, 0.41, 0.115, X);
      GAP('Under the Bed', [x1 - 0.02, 0.125, (z0 + z1) / 2], X, 0.7, 0.115, Z);
      // a plush bear on the bed
      const b = O('Teddy Bear', 'deco');
      Ball(b, [-7.0, 0.72, -3.0], 0.08, 'hPlush');
      Ball(b, [-7.0, 0.85, -3.0], 0.06, 'hPlush');
      for (const s of [-1, 1]) Ball(b, [-7.0, 0.9, -3.0 + s * 0.045], 0.022, 'hPlush', { noCollide: true });
      soft(b, PLUSH);
      // under the bed: a storage box, a lost sneaker, a phone still glowing, dust
      const u = O('Under the Bed Stuff', 'deco');
      B(u, -8.2, -7.7, 0, 0.14, -3.8, -3.2, 'hCardboard', NS);
      Bc(u, -6.9, 0.03, -3.5, 0.12, 0.03, 0.045, 'hSneaker', 0.7, 0, 0, NS);
      B(u, -7.3, -7.22, 0, 0.008, -2.9, -2.75, 'hBlack', NS);
      B(u, -7.296, -7.224, 0.008, 0.009, -2.896, -2.754, 'hScreen', { noCollide: true, decal: 1 });
      lamp('Phone Glow', [-7.26, 0.06, -2.82], 0x88b8ff, 4, 0.6);
      for (const [x, z] of [
        [-7.9, -2.7],
        [-6.8, -3.8],
        [-7.5, -3.6]
      ])
        Ball(u, [x, 0.02, z], 0.028, 'hDust', { leafSolid: true });
    }
    // ---- the nightstand: a drawer pulled out, a lamp, a glass of water
    {
      const o = O('Nightstand', 'deco'),
        x0 = -8.42,
        x1 = -7.98,
        z0 = -4.6,
        z1 = -4.12;
      B(o, x0, x1, 0.1, 0.55, z0, z1, 'hWalnut');
      for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) Cyl(o, x, z, 0, 0.1, 0.015, 'hWalnut');
      // the drawer, pulled out 30 cm: a tray to fly into
      B(o, x1, x1 + 0.3, 0.36, 0.37, z0 + 0.04, z1 - 0.04, 'hOakLight', NS);
      B(o, x1 + 0.29, x1 + 0.31, 0.36, 0.5, z0 + 0.02, z1 - 0.02, 'hWalnut', NS);
      B(o, x1, x1 + 0.29, 0.37, 0.46, z0 + 0.04, z0 + 0.05, 'hOakLight', NS);
      B(o, x1, x1 + 0.29, 0.37, 0.46, z1 - 0.05, z1 - 0.04, 'hOakLight', NS);
      Bc(o, x1 + 0.15, 0.38, (z0 + z1) / 2, 0.08, 0.008, 0.05, 'hSock', 0.3, 0, 0, NS);
      Cyl(o, x0 + 0.12, (z0 + z1) / 2 + 0.08, 0.55, 0.57, 0.06, 'hBrass');
      P(o, [x0 + 0.12, 0.57, (z0 + z1) / 2 + 0.08], [x0 + 0.12, 0.85, (z0 + z1) / 2 + 0.08], 0.008, 'hBrass');
      Solid(o, x0 + 0.12, (z0 + z1) / 2 + 0.08, 0.8, 0.95, 0.11, 'hShade', { cone: true });
      lamp('Bedside Lamp', [x0 + 0.12, 0.84, (z0 + z1) / 2 + 0.08], 0xffc480, 20, 2.6);
      Cyl(o, x1 - 0.08, z0 + 0.1, 0.55, 0.68, 0.035, 'hGlass');
    }
    // ---- the dresser under the mirror: the top drawer open, clothes spilling out
    {
      const o = O('Dresser', 'deco'),
        x0 = -5.8,
        x1 = -4.6,
        z0 = -5.94,
        z1 = -5.46;
      B(o, x0, x1, 0.1, 0.95, z0, z1, 'hOakDark');
      for (const x of [x0 + 0.04, x1 - 0.04]) for (const z of [z0 + 0.04, z1 - 0.04]) Cyl(o, x, z, 0, 0.1, 0.02, 'hOakDark');
      for (const y of [0.33, 0.55]) B(o, x0 + 0.02, x1 - 0.02, y, y + 0.006, z1, z1 + 0.004, 'hDark', { noCollide: true, decal: 1 });
      for (const y of [0.22, 0.44])
        for (const x of [x0 + 0.3, x1 - 0.3]) B(o, x - 0.05, x + 0.05, y, y + 0.015, z1, z1 + 0.02, 'hBrass', { noCollide: true });
      // the top drawer pulled out toward the room
      B(o, x0 + 0.03, x1 - 0.03, 0.72, 0.73, z1, z1 + 0.32, 'hOakLight', NS);
      B(o, x0 + 0.01, x1 - 0.01, 0.72, 0.92, z1 + 0.32, z1 + 0.34, 'hOakDark', NS);
      B(o, x0 + 0.03, x0 + 0.04, 0.73, 0.88, z1, z1 + 0.32, 'hOakLight', NS);
      B(o, x1 - 0.04, x1 - 0.03, 0.73, 0.88, z1, z1 + 0.32, 'hOakLight', NS);
      const c = O('Dresser Clothes', 'deco');
      Bc(c, x0 + 0.35, 0.76, z1 + 0.16, 0.2, 0.03, 0.12, 'hShirt', 0.2);
      Bc(c, x1 - 0.3, 0.75, z1 + 0.18, 0.18, 0.02, 0.1, 'hDenim', -0.3);
      Bc(c, x0 + 0.25, 0.82, z1 + 0.42, 0.04, 0.12, 0.1, 'hShirt', 0, 0.9, 0, { noCollide: true }); // a sleeve hanging out
      soft(c, SOFT);
      B(o, x0 + 0.15, x1 - 0.15, 1.15, 1.85, z0 - 0.001, z0 + 0.012, 'hFrame', { noCollide: true });
      B(o, x0 + 0.2, x1 - 0.2, 1.2, 1.8, z0 + 0.012, z0 + 0.016, 'hMirror', { noCollide: true });
      Cyl(o, x0 + 0.15, z0 + 0.15, 0.95, 1.1, 0.03, 'hGlass');
      B(o, x1 - 0.35, x1 - 0.15, 0.95, 1.02, z0 + 0.08, z0 + 0.22, 'hWalnut');
      Bc(o, x0 + 0.55, 1.05, z0 + 0.08, 0.1, 0.1, 0.01, 'hFrame', 0, -0.12, 0, NS);
    }
    // ---- the laundry basket, overflowing; and the laundry pile on the floor: a cave with a sleeve for a tunnel into it
    {
      const o = O('Laundry Basket', 'deco'),
        cx = -3.95,
        cz = -5.35,
        r = 0.23,
        h = 0.45;
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        Bc(o, cx + Math.cos(a) * r, h / 2, cz + Math.sin(a) * r, 0.035, h / 2, 0.008, 'hWicker', -a + Math.PI / 2, 0, 0, NS);
      }
      Cyl(o, cx, cz, 0, 0.02, r, 'hWicker');
      const c0 = o.prims.length;
      Bc(o, cx, 0.3, cz, 0.16, 0.12, 0.14, 'hTowel', 0.4);
      Bc(o, cx + 0.1, 0.46, cz - 0.05, 0.12, 0.05, 0.09, 'hShirt', -0.3, 0.3, 0.2);
      Bc(o, cx - 0.25, 0.22, cz + 0.12, 0.03, 0.18, 0.08, 'hDenim', 0.3, 0, 0.5, { noCollide: true }); // jeans over the rim
      soft(o, SOFT, c0);
      const L = O('Laundry Pile', 'deco'),
        cx0 = -4.3,
        cx1 = -3.55,
        cz0 = -1.25,
        cz1 = -0.95,
        CH = 0.18;
      B(L, cx0, cx1, 0, CH + 0.03, cz0 - 0.1, cz0, 'hDenim');
      B(L, cx0, cx1, 0, CH + 0.03, cz1, cz1 + 0.1, 'hTowel');
      Bc(L, (cx0 + cx1) / 2, CH + 0.05, (cz0 + cz1) / 2, (cx1 - cx0) / 2 + 0.06, 0.025, 0.24, 'hShirt', 0.05, 0.05, 0);
      // the back of the cave, with the sleeve's mouth in it
      B(L, cx0 - 0.1, cx0, 0, CH + 0.03, cz0 - 0.1, -1.145, 'hDenim');
      B(L, cx0 - 0.1, cx0, 0, CH + 0.03, -1.055, cz1 + 0.1, 'hDenim');
      B(L, cx0 - 0.1, cx0, 0.09, CH + 0.03, -1.145, -1.055, 'hDenim');
      // lumps on top
      Ball(L, [-4.1, CH + 0.1, -1.1], 0.1, 'hTowel');
      Ball(L, [-3.75, CH + 0.08, -1.05], 0.08, 'hShirt');
      Ball(L, [-3.85, 0.09, -0.75], 0.09, 'hSock');
      // the sleeve: a square tube of shirt running west into the back of the cave
      const sx0 = -4.95,
        sx1 = cx0 - 0.1,
        sz0 = -1.145,
        sz1 = -1.055,
        sw = 0.012;
      B(L, sx0, sx1, 0, sw, sz0 - sw, sz1 + sw, 'hShirt', NS);
      B(L, sx0, sx1, 0.09, 0.09 + sw, sz0 - sw, sz1 + sw, 'hShirt', NS);
      B(L, sx0, sx1, 0, 0.09 + sw, sz0 - sw, sz0, 'hShirt', NS);
      B(L, sx0, sx1, 0, 0.09 + sw, sz1, sz1 + sw, 'hShirt', NS);
      soft(L, SOFT);
      GAP('Into the Laundry Cave', [cx1, CH / 2, (cz0 + cz1) / 2], X, (cz1 - cz0) / 2 - 0.01, CH / 2 - 0.01, Z);
      GAP('Through the Sleeve', [sx0, 0.051, (sz0 + sz1) / 2], X, 0.034, 0.028, Z);
      // sneakers by the bed and by the door
      const sn = O('Sneakers', 'deco');
      for (const [x, z, ry] of [
        [-6.15, -2.2, 0.3],
        [-6.05, -2.05, 0.1],
        [-3.55, -2.8, 1.4]
      ]) {
        Bc(sn, x, 0.012, z, 0.14, 0.012, 0.05, 'hRubber', ry);
        Bc(sn, x - Math.cos(ry) * 0.02, 0.055, z + Math.sin(ry) * 0.02, 0.11, 0.035, 0.045, 'hSneaker', ry);
        Bc(sn, x + Math.cos(ry) * 0.04, 0.092, z - Math.sin(ry) * 0.04, 0.05, 0.002, 0.03, 'hLaces', ry, 0, 0, { noCollide: true });
      }
      lamp('Bedroom Ceiling Light', [-5.85, 2.35, -3.2], 0xffd6a8, 10, 4.5);
      Solid(sn, -5.85, -3.2, 2.44, HT, 0.16, 'hShade');
    }
    // ================================================================ E  the hallway (x -3.2..-1.8, z -6..5.5)
    {
      // the shoe rack by the front door: two slatted shelves, shoes, a low gap under it
      const o = O('Shoe Rack', 'deco'),
        x0 = -2.16,
        x1 = -1.87,
        z0 = -5.7,
        z1 = -5.0;
      for (const z of [z0, z1 - 0.02]) {
        B(o, x0, x1, 0.1, 0.42, z, z + 0.02, 'hOakLight');
        B(o, x0, x0 + 0.03, 0, 0.1, z, z + 0.02, 'hOakLight', NS);
        B(o, x1 - 0.03, x1, 0, 0.1, z, z + 0.02, 'hOakLight', NS);
      }
      for (const y of [0.12, 0.3])
        for (let i = 0; i < 5; i++)
          P(o, [x0 + 0.03 + i * 0.058, y, z0 + 0.02], [x0 + 0.03 + i * 0.058, y, z1 - 0.02], 0.009, 'hOakLight', NS);
      for (const [y, z, m] of [
        [0.15, -5.55, 'hSneaker'],
        [0.15, -5.3, 'hRubber'],
        [0.33, -5.45, 'hToyRed'],
        [0.33, -5.2, 'hSneaker']
      ])
        Bc(o, -2.0, y, z, 0.12, 0.035, 0.045, m, Math.PI / 2, 0, 0, NS);
      GAP('Under the Shoe Rack', [(x0 + x1) / 2, 0.05, z0 + 0.01], Z, 0.1, 0.038, X);
      // the coat rack: a pole with hooks and coats (soft) and a scarf
      pole('Coat Rack', -3.0, -5.0, 0.02, 1.75, 0.018, 'hWalnut');
      const c = O('Coats', 'deco');
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + 0.4;
        P(c, [-3.0, 0.03, -5.0], [-3.0 + Math.cos(a) * 0.22, 0.01, -5.0 + Math.sin(a) * 0.22], 0.015, 'hWalnut', NS);
      }
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        P(c, [-3.0, 1.68, -5.0], [-3.0 + Math.cos(a) * 0.1, 1.73, -5.0 + Math.sin(a) * 0.1], 0.006, 'hBrass', NS);
      }
      const c0 = c.prims.length;
      Bc(c, -3.0, 1.25, -4.88, 0.16, 0.42, 0.06, 'hDenim', 0.2);
      Bc(c, -2.9, 1.35, -5.08, 0.14, 0.32, 0.05, 'hArmchair', -1.2);
      Bc(c, -3.06, 1.5, -5.1, 0.03, 0.22, 0.05, 'hToyRed', 0.5);
      soft(c, SOFT, c0);
      // the hall table between the doors, with a bowl of keys, a lamp and a mirror over it
      const t = O('Hall Table', 'overunder'),
        tx0 = -3.15,
        tx1 = -2.86,
        tz0 = -0.6,
        tz1 = 0.6;
      OU(t, tx0 + 0.02, -0.55, tx1 - 0.02, -0.55, 0.77, 0.8);
      B(t, tx0, tx1, 0.77, 0.8, tz0, tz1, 'hWalnut');
      B(t, tx0 + 0.02, tx1 - 0.02, 0.2, 0.22, tz0 + 0.02, tz1 - 0.02, 'hWalnut', NS);
      for (const x of [tx0 + 0.02, tx1 - 0.02])
        for (const z of [tz0 + 0.02, tz1 - 0.02]) pole('Hall Table Leg', x, z, 0, 0.77, 0.014, 'hWalnut');
      GAP('Under the Hall Table', [(tx0 + tx1) / 2, 0.49, tz0 + 0.02], Z, 0.09, 0.25, X);
      GAP('Under the Hall Table', [(tx0 + tx1) / 2, 0.1, tz0 + 0.02], Z, 0.09, 0.08, X);
      Cyl(t, -3.0, -0.3, 0.8, 0.83, 0.09, 'hCeramic');
      for (let i = 0; i < 3; i++)
        P(t, [-3.03 + i * 0.03, 0.835, -0.32], [-3.0 + i * 0.03, 0.835, -0.26], 0.004, 'hBrass', { noCollide: true });
      Cyl(t, -3.02, 0.35, 0.8, 1.15, 0.025, 'hCeramic');
      Solid(t, -3.02, 0.35, 1.1, 1.3, 0.12, 'hShade', { cone: true });
      lamp('Hall Table Lamp', [-3.02, 1.2, 0.35], 0xffcf8a, 16, 2.4);
      B(t, -3.14 - 0.012, -3.14, 1.15, 1.85, -0.45, 0.45, 'hFrame', { noCollide: true });
      B(t, -3.14, -3.136, 1.2, 1.8, -0.4, 0.4, 'hMirror', { noCollide: true });
      // pictures along the hall
      const pf = O('Hall Pictures', 'deco');
      for (const [z, w, h, m] of [
        [-2.9, 0.3, 0.4, 'hMagazineA'],
        [-1.1, 0.4, 0.3, 'hMagazineB'],
        [4.75, 0.4, 0.35, 'hScreen'],
        [-5.3, 0.3, 0.4, 'hMagazineA']
      ]) {
        B(pf, -1.86 - 0.012, -1.86, 1.4, 1.4 + h, z - w / 2, z + w / 2, 'hFrame', { noCollide: true });
        B(pf, -1.872 - 0.002, -1.872, 1.43, 1.37 + h, z - w / 2 + 0.03, z + w / 2 - 0.03, m, { noCollide: true });
      }
      B(pf, -2.8, -2.2, 1.3, 1.75, 5.44 - 0.012, 5.44, 'hFrame', { noCollide: true });
      B(pf, -2.77, -2.23, 1.33, 1.72, 5.428 - 0.002, 5.428, 'hScreen', { noCollide: true });
      for (const z of [-3.6, 2.4]) {
        Solid(pf, -2.5, z, 2.44, HT, 0.12, 'hShade');
        lamp('Hall Light', [-2.5, 2.35, z], 0xffd6a8, 11, 4.0);
      }
    }
    // ================================================================ F  the toy room (x -1.8..3.4, z -6..-0.4)
    // ---- the toy chest on its feet, over the mouse hole's way out: you come out of the wall under it
    {
      const o = O('Toy Chest', 'deco'),
        x0 = -1.72,
        x1 = -1.05,
        z0 = -2.45,
        z1 = -1.65,
        th = 0.02;
      for (const x of [x0 + 0.03, x1 - 0.03]) for (const z of [z0 + 0.03, z1 - 0.03]) Cyl(o, x, z, 0, 0.1, 0.02, 'hOakDark');
      B(o, x0, x1, 0.1, 0.1 + th, z0, z1, 'hToyBlue');
      B(o, x0, x0 + th, 0.1, 0.5, z0, z1, 'hToyBlue', NS);
      B(o, x1 - th, x1, 0.1, 0.5, z0, z1, 'hToyBlue', NS);
      B(o, x0, x1, 0.1, 0.5, z0, z0 + th, 'hToyBlue', NS);
      B(o, x0, x1, 0.1, 0.5, z1 - th, z1, 'hToyBlue', NS);
      Bc(o, x0 + 0.015, 0.8, (z0 + z1) / 2, 0.012, 0.3, 0.4, 'hToyBlue', 0, 0, 0.08, NS); // the lid, propped open against the wall
      for (const [x, z, r, m] of [
        [-1.5, -2.2, 0.08, 'hToyRed'],
        [-1.3, -1.9, 0.07, 'hToyYellow'],
        [-1.45, -1.85, 0.06, 'hToyGreen']
      ])
        Ball(o, [x, 0.12 + r, z], r, m);
      GAP('Under the Toy Chest', [x1, 0.05, -2.05], X, 0.33, 0.036, Z);
      GAP('Into the Toy Chest', [(x0 + x1) / 2, 0.48, (z0 + z1) / 2], Y, 0.3, 0.37, X);
    }
    // ---- the block castle: four towers, walls with battlements, a gate
    {
      const o = O('Block Castle', 'deco'),
        x0 = 0.4,
        x1 = 1.4,
        z0 = -5.8,
        z1 = -4.9,
        BS = 0.05,
        cols = ['hBlockRed', 'hBlockBlue', 'hBlockYellow', 'hBlockGreen', 'hBlockWood'];
      let k = 0;
      const brick = (a0, a1, y, along, at) =>
        along === 'x'
          ? B(o, a0, a1, y, y + BS, at - BS / 2, at + BS / 2, cols[k++ % 5], NS)
          : B(o, at - BS / 2, at + BS / 2, y, y + BS, a0, a1, cols[k++ % 5], NS);
      const wallRun = (along, at, a, b, gate) => {
        for (let c = 0; c < 4; c++) {
          const off = c % 2 ? BS * 1.5 : 0;
          let u = a;
          const cuts = [a + off];
          for (let v = a + off + BS * 3; v < b - 0.01; v += BS * 3) cuts.push(v);
          cuts.push(b);
          for (let i = 0; i < cuts.length - 1; i++) {
            let p0 = i === 0 ? a : cuts[i],
              p1 = cuts[i + 1];
            if (gate && c < 3) {
              if (p1 > gate[0] && p0 < gate[1]) {
                if (p0 < gate[0]) brick(p0, gate[0], c * BS, along, at);
                if (p1 > gate[1]) brick(gate[1], p1, c * BS, along, at);
                continue;
              }
            }
            if (p1 > p0 + 0.005) brick(p0, p1, c * BS, along, at);
          }
          u = b;
        }
        // battlements
        for (let v = a + BS; v < b - BS; v += BS * 2) brick(v, v + BS, 4 * BS, along, at);
      };
      wallRun('x', z0 + BS / 2, x0 + 0.1, x1 - 0.1);
      wallRun('x', z1 - BS / 2, x0 + 0.1, x1 - 0.1, [0.82, 0.98]);
      wallRun('z', x0 + BS / 2, z0 + 0.1, z1 - 0.1);
      wallRun('z', x1 - BS / 2, z0 + 0.1, z1 - 0.1);
      for (const [tx, tz] of [
        [x0 + 0.05, z0 + 0.05],
        [x1 - 0.05, z0 + 0.05],
        [x0 + 0.05, z1 - 0.05],
        [x1 - 0.05, z1 - 0.05]
      ]) {
        for (let c = 0; c < 8; c++) Bc(o, tx, c * BS + BS / 2, tz, 0.05, BS / 2, 0.05, cols[(c + k++) % 5], c * 0.12, 0, 0, NS);
        Cyl(o, tx, tz, 8 * BS, 8 * BS + 0.14, 0.07, 'hToyRed', { cone: true });
      }
      GAP('Castle Gate', [0.9, 0.075, z1 - BS / 2], Z, 0.065, 0.06, X);
      // a knight in the courtyard, a flag on the keep
      P(o, [0.9, 0.0, -5.35], [0.9, 0.55, -5.35], 0.006, 'hSteel');
      B(o, 0.906, 0.91, 0.45, 0.55, -5.35, -5.22, 'hToyYellow', { noCollide: true });
    }
    // ---- the toy garage: three decks on posts, a ramp, a helipad on the roof, a car wash at its side
    {
      const o = O('Toy Garage', 'deco'),
        x0 = 2.2,
        x1 = 3.0,
        z0 = -5.9,
        z1 = -4.8,
        th = 0.012;
      for (const x of [x0 + 0.015, x1 - 0.015])
        for (const z of [z0 + 0.015, z1 - 0.015]) pole('Garage Post', x, z, 0, 0.47, 0.012, 'hToyYellow');
      const decks = [0.15, 0.3, 0.45];
      decks.forEach((y, i) => B(o, x0, x1, y, y + th, z0, z1, i === 2 ? 'hGrey' : 'hToyBlue', NS));
      // the H on the roof
      B(o, 2.5, 2.52, 0.462, 0.463, -5.45, -5.25, 'hToyYellow', { noCollide: true, decal: 1 });
      B(o, 2.68, 2.7, 0.462, 0.463, -5.45, -5.25, 'hToyYellow', { noCollide: true, decal: 1 });
      B(o, 2.52, 2.68, 0.462, 0.463, -5.36, -5.34, 'hToyYellow', { noCollide: true, decal: 1 });
      // the ramp from the floor to the first deck, along the east side
      const rl = 0.95,
        rh = 0.15,
        ang = Math.atan2(rh, rl);
      Bc(o, x1 + 0.14, rh / 2, (z0 + z1) / 2 - 0.05, 0.13, 0.006, rl / 2 / Math.cos(ang), 'hToyRed', 0, ang, 0, NS);
      // a toy helicopter on the pad
      Ball(o, [2.6, 0.5, -5.35], 0.04, 'hToyRed');
      P(o, [2.6, 0.536, -5.5], [2.6, 0.536, -5.2], 0.004, 'hBlack', { noCollide: true });
      P(o, [2.6, 0.5, -5.35], [2.6, 0.5, -5.18], 0.01, 'hToyRed', NS);
      for (let i = 0; i < 3; i++) {
        GAP(
          'Through the Toy Garage',
          [(x0 + x1) / 2, (i === 0 ? 0 : decks[i - 1] + th) + (decks[i] - (i === 0 ? 0 : decks[i - 1] + th)) / 2, z1],
          Z,
          (x1 - x0) / 2 - 0.04,
          (decks[i] - (i === 0 ? 0 : decks[i - 1] + th)) / 2 - 0.01,
          X
        );
      }
      // the car wash: an arch of two posts and a beam, with soft rollers
      const w = O('Car Wash', 'overunder');
      for (const x of [2.32, 2.88]) B(w, x - 0.02, x + 0.02, 0, 0.2, -4.6, -4.5, 'hToyBlue');
      B(w, 2.3, 2.9, 0.2, 0.23, -4.6, -4.5, 'hToyBlue');
      for (const x of [2.4, 2.8]) Cyl(w, x, -4.55, 0.01, 0.19, 0.04, 'hToyPurple', { surf: SOFT });
      OU(w, 2.32, -4.55, 2.88, -4.55, 0.2, 0.23);
      GAP('Through the Car Wash', [2.6, 0.1, -4.55], Z, 0.15, 0.09, X);
      // cars parked on the decks
      toyCar('Toy Car', 2.45, -5.6, 0, 1, 'hToyGreen');
      toyCar('Toy Car', 2.75, -5.1, 0, 1, 'hToyOrange');
    }
    // ---- the dinosaur: a long-necked plant eater, a tunnel under its belly
    {
      const o = O('Dinosaur', 'overunder'),
        dz = -2.6;
      OU(o, 1.3, dz - 0.2, 1.3, dz + 0.2, 0.17, 0.48);
      Ball(o, [1.3, 0.33, dz], 0.16, 'hDino');
      Ball(o, [1.08, 0.31, dz], 0.13, 'hDino');
      Ball(o, [1.52, 0.31, dz], 0.13, 'hDino');
      P(o, [1.6, 0.37, dz], [1.95, 0.74, dz], 0.05, 'hDino');
      Ball(o, [1.98, 0.77, dz], 0.06, 'hDino');
      P(o, [1.98, 0.76, dz], [2.07, 0.74, dz], 0.035, 'hDino');
      P(o, [0.98, 0.3, dz], [0.7, 0.15, dz], 0.05, 'hDino');
      P(o, [0.7, 0.15, dz], [0.45, 0.04, dz + 0.06], 0.03, 'hDino');
      for (const x of [1.1, 1.5]) for (const s of [-1, 1]) P(o, [x, 0.25, dz + s * 0.08], [x, 0.045, dz + s * 0.1], 0.045, 'hDino');
      for (let i = 0; i < 6; i++)
        Cyl(o, 0.95 + i * 0.12, dz, 0.43 - Math.abs(i - 2.5) * 0.025, 0.49 - Math.abs(i - 2.5) * 0.025, 0.025, 'hToyOrange', {
          cone: true,
          noCollide: true
        });
      for (const s of [-1, 1]) Ball(o, [2.0, 0.8, dz + s * 0.045], 0.01, 'hBlack', { noCollide: true });
      GAP('Under the Dinosaur', [1.3, 0.075, dz], Z, 0.14, 0.07, X);
    }
    // ---- the race track across the room: a vertical loop to fly through, and a jump ramp at the end
    {
      const o = O('Toy Track', 'deco'),
        tz = -3.45,
        LX = 0.55,
        LR = 0.22;
      B(o, -0.9, LX - 0.02, 0, 0.006, tz - 0.04, tz + 0.04, 'hTrack', NS);
      B(o, LX + 0.02, 2.6, 0, 0.006, tz - 0.04, tz + 0.04, 'hTrack', NS);
      for (const s of [-1, 1]) {
        B(o, -0.9, LX - 0.02, 0.006, 0.016, tz + s * 0.04 - 0.003, tz + s * 0.04 + 0.003, 'hTrack', { noCollide: true });
        B(o, LX + 0.02, 2.6, 0.006, 0.016, tz + s * 0.04 - 0.003, tz + s * 0.04 + 0.003, 'hTrack', { noCollide: true });
      }
      const loop = O('Track Loop', 'overunder'),
        N = 28;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          x = LX + Math.sin(a) * LR,
          y = LR + 0.003 - Math.cos(a) * LR;
        Bc(loop, x, y, tz, ((2 * Math.PI * LR) / N) * 0.55, 0.003, 0.04, 'hTrack', 0, 0, a, NS);
      }
      GAP('Through the Loop', [LX, LR, tz], Z, 0.14, 0.14, X);
      // go over its top and through it (bob, 2026-12-26: "Track loop! It should count!"); `ring`: see trackCrossings in sim.js
      OU(loop, LX - LR, tz, LX + LR, tz, 2 * LR, 2 * LR + 0.006, { ring: true });
      const ang = 0.35;
      Bc(o, 2.75, 0.06, tz, 0.16, 0.005, 0.04, 'hTrack', 0, 0, ang, NS);
      B(o, 2.84, 2.9, 0, 0.11, tz - 0.04, tz + 0.04, 'hBlockWood', NS);
      toyCar('Toy Car', -0.6, tz, 0, 1, 'hToyBlue');
      toyCar('Toy Car', 1.9, tz, Math.PI, 1, 'hToyYellow');
    }
    // ---- the doll house in the corner: three open floors
    {
      const o = O('Doll House', 'deco'),
        x0 = -1.72,
        x1 = -1.18,
        z0 = -5.94,
        z1 = -5.5,
        th = 0.012;
      B(o, x0, x1, 0, 0.54, z0, z0 + th, 'hPaintToy', NS);
      B(o, x0, x0 + th, 0, 0.54, z0, z1, 'hPaintBed', NS);
      B(o, x1 - th, x1, 0, 0.54, z0, z1, 'hPaintBed', NS);
      for (const y of [0.0, 0.18, 0.36]) B(o, x0, x1, y, y + th, z0, z1, 'hOakLight', NS);
      B(o, (x0 + x1) / 2 - 0.006, (x0 + x1) / 2 + 0.006, 0.192, 0.36, z0, z1 - 0.12, 'hPaintToy', NS);
      for (const s of [-1, 1])
        Bc(o, (x0 + x1) / 2 + s * 0.14, 0.64, (z0 + z1) / 2, 0.16, 0.01, (z1 - z0) / 2 + 0.02, 'hToyRed', 0, 0, -s * 0.72, NS);
      B(o, x0, x1, 0.54, 0.55, z0, z1, 'hOakLight', NS);
      for (const [x, y] of [
        [-1.6, 0.012],
        [-1.3, 0.192],
        [-1.55, 0.372]
      ]) {
        P(o, [x, y, -5.75], [x, y + 0.08, -5.75], 0.012, 'hFigure', NS);
        Ball(o, [x, y + 0.1, -5.75], 0.018, 'hSkin', { noCollide: true });
      }
      GAP('Into the Doll House', [(x0 + x1) / 2, 0.096, z1], Z, (x1 - x0) / 2 - 0.03, 0.07, X);
      GAP('Into the Doll House', [(x0 + x1) / 2, 0.276, z1], Z, (x1 - x0) / 2 - 0.03, 0.07, X);
    }
    // ---- action figures, a bean bag, the kids' table and chairs, a ceiling light
    {
      const f = O('Action Figures', 'deco');
      for (const [x, z, m] of [
        [-0.3, -4.7, 'hFigure'],
        [0.15, -1.9, 'hToyGreen'],
        [-0.8, -2.6, 'hToyBlue']
      ]) {
        for (const s of [-1, 1]) P(f, [x, 0, z + s * 0.012], [x, 0.07, z + s * 0.012], 0.008, m, NS);
        B(f, x - 0.012, x + 0.012, 0.07, 0.125, z - 0.025, z + 0.025, m, NS);
        Ball(f, [x, 0.14, z], 0.016, 'hSkin', NS);
        for (const s of [-1, 1]) P(f, [x, 0.12, z + s * 0.03], [x + 0.03, 0.09, z + s * 0.04], 0.006, 'hSkin', NS);
      }
      const bb = O('Bean Bag', 'deco');
      Ball(bb, [-0.55, 0.18, -5.35], 0.28, 'hToyPurple');
      Ball(bb, [-0.5, 0.33, -5.45], 0.18, 'hToyPurple');
      soft(bb, PLUSH);
      const t = O('Kids Table', 'overunder'),
        x0 = 1.8,
        x1 = 2.6,
        z0 = -1.6,
        z1 = -1.0;
      OU(t, x0 + 0.02, (z0 + z1) / 2, x1 - 0.02, (z0 + z1) / 2, 0.47, 0.5);
      B(t, x0, x1, 0.47, 0.5, z0, z1, 'hToyYellow');
      for (const x of [x0 + 0.04, x1 - 0.04])
        for (const z of [z0 + 0.04, z1 - 0.04]) pole('Kids Table Leg', x, z, 0, 0.47, 0.018, 'hToyGreen');
      B(t, x0 + 0.1, x0 + 0.4, 0.5, 0.501, z0 + 0.1, z0 + 0.32, 'hPaper', { noCollide: true, decal: 1 });
      for (let i = 0; i < 4; i++)
        P(
          t,
          [x0 + 0.5 + i * 0.03, 0.505, z0 + 0.2],
          [x0 + 0.52 + i * 0.03, 0.505, z0 + 0.3],
          0.005,
          ['hToyRed', 'hToyBlue', 'hToyGreen', 'hToyYellow'][i],
          { noCollide: true }
        );
      GAP('Under the Kids Table', [(x0 + x1) / 2, 0.23, z0 + 0.04], Z, (x1 - x0) / 2 - 0.08, 0.22, X);
      for (const [cx, cz] of [
        [2.0, -0.75],
        [2.4, -1.82]
      ]) {
        const c = O('Kids Chair', 'deco');
        B(c, cx - 0.12, cx + 0.12, 0.27, 0.29, cz - 0.11, cz + 0.11, 'hToyRed');
        for (const dx of [-0.1, 0.1])
          for (const dz of [-0.09, 0.09]) P(c, [cx + dx, 0, cz + dz], [cx + dx, 0.27, cz + dz], 0.01, 'hToyRed', NS);
      }
      lamp('Toy Room Light', [0.8, 2.35, -3.2], 0xffd6a8, 14, 4.5);
      Solid(f, 0.8, -3.2, 2.44, HT, 0.18, 'hShade');
      toyCar('Toy Car', -0.2, -1.4, 2.2, 1, 'hToyOrange');
    }
    // ================================================================ IGOW gates (bob, 2026-12-15: "the house of giants needs some igow
    // gates. can we put a triple gate stack in the playroom, and a racegow track in the livingroom? to scale with the level"): real
    // 24 in PVC sections (0.61 m) of 3/4 in pipe, x G like everything else here, so a gate is 4.4 m across for the whoop
    {
      const S = 0.6096,
        PR = 0.0135,
        JR = PR * 1.9,
        M = 0.035; // a gap stays this far inside its pipes' centres (clear of the joints)
      const pv = (o, a, b) => P(o, a, b, PR, 'hWhitePlastic');
      const jt = (o, c, mat) => Ball(o, c, JR, mat, NS);
      // ---- the toy room: three IGOW gates stacked into a tower, every side a gate, the squares between them and the lid lying flat;
      // it stands where the red action figure stood, between the toy track and the garage (bob, 2026-12-15: "put it where the red
      // action figure man is and remove him")
      {
        const o = O('IGOW Gate Stack', 'deco'),
          cx = 1.6,
          cz = -4.2,
          h = S / 2,
          L = [PR, S, 2 * S, 3 * S];
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            pv(o, [cx + sx * h, 0, cz + sz * h], [cx + sx * h, 3 * S, cz + sz * h]);
            for (const y of L) jt(o, [cx + sx * h, y, cz + sz * h], 'hToyRed');
          }
        for (const y of L)
          for (const s of [-1, 1]) {
            pv(o, [cx + s * h, y, cz - h], [cx + s * h, y, cz + h]);
            pv(o, [cx - h, y, cz + s * h], [cx + h, y, cz + s * h]);
          }
        const lv = ['Bottom', 'Middle', 'Top'];
        for (let i = 0; i < 3; i++) {
          const yc = (L[i] + L[i + 1]) / 2,
            hv = (L[i + 1] - L[i]) / 2 - M;
          for (const s of [-1, 1]) {
            GAP(`Through the ${lv[i]} IGOW Gate`, [cx + s * h, yc, cz], X, h - M, hv, Z);
            GAP(`Through the ${lv[i]} IGOW Gate`, [cx, yc, cz + s * h], Z, h - M, hv, X);
          }
        }
        for (const y of [S, 2 * S]) GAP('Down Through the IGOW Stack', [cx, y, cz], Y, h - M, h - M, X);
        GAP('Into the Top of the IGOW Stack', [cx, 3 * S, cz], Y, h - M, h - M, X);
      }
      // ---- the living room: RaceGOW 6 Track 4 by Hotspur and Cumber, pipe for pipe from tracks/racegow/layouts.json (bob, 2026-12-15:
      // "use a racegow 6 track of your choice"), on the open floor between the TV and the dining table. Layout (u, v, z) in sections ->
      // x = XC + (u - 2.5) S, z = ZC - (v - 1.5) S, y = z S, as RG.fromLayout turns it. Its openings are gaps, one per painted square
      {
        const XC = 4.05,
          ZC = 1.6,
          W = (u, v, z) => [XC + (u - 2.5) * S, z === 0 ? PR : z * S, ZC - (v - 1.5) * S],
          segs = [
            [1.5, 0, 0, 1.5, 0, 1],
            [1.5, 0, 0, 1.5, 1, 0],
            [1.5, 1, 0, 1.5, 1, 1],
            [1.5, 1, 1, 1.5, 2, 1],
            [1.5, 2, 0, 1.5, 2, 1],
            [1.5, 2, 0, 1.5, 3, 0],
            [1.5, 2, 1, 1.5, 2, 2],
            [1.5, 3, 0, 1.5, 3, 1],
            [1.5, 3, 1, 1.5, 3, 2],
            [1.5, 3, 2, 1.5, 3, 3],
            [2.5, 0, 0, 2.5, 0, 1],
            [2.5, 3, 1, 2.5, 3, 2],
            [2.5, 3, 1, 3.5, 3, 1],
            [3.5, 3, 1, 3.5, 3, 2],
            [3.5, 3, 2, 3.5, 3, 3],
            [3.5, 3, 0, 3.5, 3, 1],
            [1.5, 3, 1, 2.5, 3, 1]
          ],
          o = O('RaceGOW Track', 'deco'),
          sg = O('RaceGOW Start Gate', 'overunder'),
          tw = O('RaceGOW Tower', 'overunder'),
          nodes = new Map(),
          seg = (ob, q) => {
            const a = W(q[0], q[1], q[2]),
              b = W(q[3], q[4], q[5]);
            // a post stands on the floor
            if (q[0] === q[3] && q[1] === q[4] && Math.min(q[2], q[5]) === 0) (q[2] === 0 ? a : b)[1] = 0;
            pv(ob, a, b);
            for (const n of [q.slice(0, 3), q.slice(3)]) nodes.set(n.join(), W(...n));
          };
        for (const q of segs) seg(o, q);
        seg(sg, [1.5, 0, 1, 2.5, 0, 1]);
        OU(sg, ...[W(1.5, 0, 1), W(2.5, 0, 1)].flatMap(c => [c[0], c[2]]), S - PR, S + PR);
        seg(tw, [1.5, 3, 2, 2.5, 3, 2]);
        seg(tw, [2.5, 3, 2, 3.5, 3, 2]);
        OU(tw, ...[W(1.5, 3, 2), W(3.5, 3, 2)].flatMap(c => [c[0], c[2]]), 2 * S - PR, 2 * S + PR);
        for (const c of nodes.values()) jt(o, c, 'hWhitePlastic');
        // the openings: [name, axis (the layout's normal), at, [[a0, a1, z0, z1]...] along the other axis]
        for (const [name, ax, at, rects] of [
          ['Through the RaceGOW Start Gate', 'v', 0, [[1.5, 2.5, 0, 1]]],
          [
            'Through the RaceGOW Tower',
            'v',
            3,
            [
              [1.5, 2.5, 0, 1],
              [2.5, 3.5, 0, 1]
            ]
          ],
          [
            'Through the Middle of the RaceGOW Tower',
            'v',
            3,
            [
              [1.5, 2.5, 1, 2],
              [2.5, 3.5, 1, 2]
            ]
          ],
          [
            'Through the Top of the RaceGOW Tower',
            'v',
            3,
            [
              [1.5, 2.5, 2, 3],
              [2.5, 3.5, 2, 3]
            ]
          ],
          [
            'Through the RaceGOW Side Gate',
            'u',
            1.5,
            [
              [0, 1, 0, 1],
              [0, 1, 1, 2],
              [1, 2, 1, 2],
              [1, 2, 0, 1]
            ]
          ]
        ])
          for (const [a0, a1, z0, z1] of rects) {
            const lo = z0 === 0 ? PR : z0 * S,
              c = ax === 'v' ? W((a0 + a1) / 2, at, 0) : W(at, (a0 + a1) / 2, 0);
            c[1] = (lo + z1 * S) / 2;
            GAP(name, c, ax === 'v' ? Z : X, S / 2 - M, (z1 * S - lo) / 2 - M, ax === 'v' ? X : Z);
          }
      }
    }
    // ================================================================ wall dressing (bob, 2026-12-13: "the walls are quite barren, and the
    // lighting is a bit... stark", then "think like cozy lo fi homework house"): pictures, wallpaper, shelves, a clock, a corkboard, a mural,
    // beadboard in the hall, crown moulding, fairy lights and little warm lamps. Drawn only, but for the shelves and the hanging plant's pot.
    {
      const art = O('Wall Art', 'deco'),
        DC = { noCollide: true, decal: 1 },
        NC = { noCollide: true };
      // n = which way the room is from the wall face ('+z', '-z', '+x', '-x'); u along the wall; d0..d1 out from the face
      const RY = { '+z': 0, '-z': Math.PI, '+x': Math.PI / 2, '-x': -Math.PI / 2 },
        SG = { '+z': 1, '-z': -1, '+x': 1, '-x': -1 },
        alongX = n => n === '+z' || n === '-z';
      const slab = (o, n, face, u0, u1, y0, y1, d0, d1, mat, opts = NC) => {
        const a = face + SG[n] * d0,
          b = face + SG[n] * d1,
          w0 = Math.min(a, b),
          w1 = Math.max(a, b);
        return alongX(n) ? B(o, u0, u1, y0, y1, w0, w1, mat, opts) : B(o, w0, w1, y0, y1, u0, u1, mat, opts);
      };
      const pic = (o, n, face, u0, u1, y0, y1, mat, off = 0.004) => {
        const u = (u0 + u1) / 2,
          y = (y0 + y1) / 2,
          w = face + SG[n] * off;
        // decal 2: drawn over the mat board or wall behind it at any distance (a few mm apart they flickered: bob, 2026-12-13)
        o.vis.push({ shape: 'sign', c: alongX(n) ? V(u, y, w) : V(w, y, u), w: g(u1 - u0), h: g(y1 - y0), ry: RY[n], mat, decal: 2 });
      };
      // a framed picture: frame, a mat board, the picture
      const frame = (n, face, u0, u1, y0, y1, mat, fm = 'hFrame', fw = 0.025, matW = 0.03) => {
        slab(art, n, face, u0, u0 + fw, y0, y1, 0, 0.02, fm);
        slab(art, n, face, u1 - fw, u1, y0, y1, 0, 0.02, fm);
        slab(art, n, face, u0 + fw, u1 - fw, y0, y0 + fw, 0, 0.02, fm);
        slab(art, n, face, u0 + fw, u1 - fw, y1 - fw, y1, 0, 0.02, fm);
        slab(art, n, face, u0 + fw, u1 - fw, y0 + fw, y1 - fw, 0, 0.008, 'hCabinet', DC);
        pic(art, n, face, u0 + fw + matW, u1 - fw - matW, y0 + fw + matW, y1 - fw - matW, mat, 0.0095);
      };
      // lo / hi: where each tier ends [start, end] (inside corners are butted, not overlapped: see the runs below)
      const crown = (n, face, lo, hi) => {
        slab(art, n, face, lo[0], lo[1], HT - 0.07, HT, 0, 0.025, 'hTrim');
        slab(art, n, face, hi[0], hi[1], HT - 0.035, HT, 0.025, 0.045, 'hTrim');
      };
      // a sagging string of little glowing bulbs from a to b, in swags
      const fairy = (o, a, b, swags, sag, n, mat = 'hFairy') => {
        let prev = a;
        for (let i = 1; i <= n; i++) {
          const t = i / n,
            s = (t * swags) % 1,
            p = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * s * (1 - s), a[2] + (b[2] - a[2]) * t];
          P(o, prev, p, 0.0025, 'hCable', NC);
          Ball(o, [p[0], p[1] - 0.012, p[2]], 0.009, mat, { noCollide: true, glow: true });
          prev = p;
        }
      };
      // ---- crown moulding round every room
      const CROWN = [
        ['-z', 5.5 - WT, -1.8 + WT, 8.5 - WT], // living south
        ['+z', -0.4 + WT, -1.8 + WT, 4.2], // living north (the toy room wall)
        ['-x', 8.5 - WT, -0.4, 5.5 - WT],
        ['+x', -1.8 + WT, -0.4 + WT, 5.5 - WT],
        ['+z', -6 + WT, 3.4 + WT, 8.5 - WT], // kitchen
        ['-x', 8.5 - WT, -6 + WT, -0.4],
        ['+x', 3.4 + WT, -6 + WT, -0.4 - WT],
        ['-z', 5.5 - WT, -8.5 + WT, -3.2 - WT], // study
        ['+x', -8.5 + WT, -0.4 + WT, 5.5 - WT],
        ['-x', -3.2 - WT, -0.4 + WT, 5.5 - WT],
        ['+z', -0.4 + WT, -8.5 + WT, -7.6],
        ['+z', -0.18, -7.6, -4.6],
        ['+z', -0.4 + WT, -4.6, -3.2 - WT],
        ['+z', -6 + WT, -8.5 + WT, -3.2 - WT], // bedroom
        ['+x', -8.5 + WT, -6 + WT, -0.4 - WT],
        ['-x', -3.2 - WT, -6 + WT, -0.4 - WT],
        ['-z', -0.4 - WT, -8.5 + WT, -7.6],
        ['-z', -0.62, -7.6, -4.6],
        ['-z', -0.4 - WT, -4.6, -3.2 - WT],
        ['+x', -3.2 + WT, -6 + WT, 5.5 - WT], // hall
        ['-x', -1.8 - WT, -6 + WT, 5.5 - WT],
        ['+z', -6 + WT, -3.2 + WT, -1.8 - WT],
        ['-z', 5.5 - WT, -3.2 + WT, -1.8 - WT],
        ['+z', -6 + WT, -1.8 + WT, 3.4 - WT], // toy room
        ['-z', -0.4 - WT, -1.8 + WT, 3.4 - WT],
        ['-x', 3.4 - WT, -6 + WT, -0.4 - WT],
        ['+x', -1.8 + WT, -6 + WT, -0.4 - WT]
      ];
      // Inside corners (bob, 2026-12-13: "on the corners, it looks like edges overlap"): two runs that both ran into the corner shared
      // a block of moulding, and its faces flickered. A run along z stops its low tier at the front of the run along x and its high tier
      // at the front of that one's high tier; the run along x stops its high tier at the front of the z run's low tier.
      const runs = CROWN.map(([n, face, u0, u1]) => ({ n, face, u0, u1, lo: [u0, u1], hi: [u0, u1] })),
        near = (a, b) => Math.abs(a - b) < 0.01;
      for (const z of runs.filter(r => !alongX(r.n)))
        for (const x of runs.filter(r => alongX(r.n))) {
          if (!(Math.min(x.u0, x.u1) - 0.01 <= z.face && z.face <= Math.max(x.u0, x.u1) + 0.01)) continue;
          const zs = SG[z.n],
            xs = SG[x.n];
          for (const e of [0, 1]) {
            if (!near([z.u0, z.u1][e], x.face)) continue;
            z.lo[e] = x.face + xs * 0.025;
            z.hi[e] = x.face + xs * 0.045;
            const k = near(x.u0, z.face) ? 0 : near(x.u1, z.face) ? 1 : -1;
            if (k >= 0) x.hi[k] = z.face + zs * 0.025;
          }
        }
      for (const r of runs) crown(r.n, r.face, r.lo, r.hi);
      // ---- the living room: a sunset over the TV, shelves either side of it, two prints over the plant, a sage leaf wallpaper and a
      // little gallery behind the dining table, a record by the arch
      const LN = -0.4 + WT;
      frame('+z', LN, 1.25, 2.35, 1.52, 2.34, 'hArtSunset');
      const sh = O('Wall Shelf', 'deco');
      for (const [x0, x1] of [
        [0.2, 0.85],
        [2.75, 3.35]
      ])
        for (const y of [1.45, 1.85]) {
          B(sh, x0, x1, y - 0.025, y, LN, LN + 0.2, 'hOak', NS);
          for (const x of [x0 + 0.1, x1 - 0.1]) B(sh, x - 0.01, x + 0.01, y - 0.09, y - 0.025, LN, LN + 0.012, 'hBrass', NC);
        }
      // left: books and a salt lamp below, a plant above; right: a candle and records below, a little frame and books above
      let bx = 0.24;
      for (let i = 0; i < 7; i++) {
        const bw = 0.025 + R() * 0.02,
          bh = 0.15 + R() * 0.07;
        B(
          sh,
          bx,
          bx + bw,
          1.45,
          1.45 + bh,
          LN + 0.02,
          LN + 0.17,
          ['hMagazineA', 'hMagazineB', 'hBlockRed', 'hBlockBlue', 'hDenim'][i % 5],
          NC
        );
        bx += bw + 0.003;
      }
      Ball(sh, [0.66, 1.53, LN + 0.1], 0.07, 'hSalt', { noSurvey: true, glow: true });
      B(sh, 0.6, 0.72, 1.45, 1.475, LN + 0.04, LN + 0.16, 'hOakDark', NC);
      lamp('Salt Lamp', [0.66, 1.58, LN + 0.16], 0xff9a50, 7, 1.3);
      Pot(sh, 0.5, LN + 0.1, 1.85, 1.95, 0.06);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * 6.28,
          q = [0.5 + Math.cos(a) * 0.12, 1.8 - R() * 0.25, LN + 0.1 + Math.sin(a) * 0.08];
        P(sh, [0.5, 1.94, LN + 0.1], q, 0.008, 'hStem', NC);
        Ball(sh, q, 0.022, 'hLeaf', NC);
      }
      Ball(sh, [0.5, 2.0, LN + 0.1], 0.06, 'hLeaf', NC);
      Cyl(sh, 2.88, LN + 0.1, 1.45, 1.53, 0.035, 'hCandle', NC);
      Ball(sh, [2.88, 1.545, LN + 0.1], 0.01, 'hFlame', { noCollide: true, glow: true });
      for (let i = 0; i < 5; i++)
        B(sh, 3.0 + i * 0.012, 3.006 + i * 0.012, 1.45, 1.75, LN + 0.01, LN + 0.19, i % 2 ? 'hBlack' : 'hBlockYellow', NC);
      frame('+z', LN + 0.005, 2.82, 3.06, 1.85, 2.13, 'hPhotoD', 'hOak', 0.015, 0.008);
      bx = 3.12;
      for (let i = 0; i < 6; i++) {
        const bw = 0.025 + R() * 0.015;
        B(sh, bx, bx + bw, 1.85, 1.85 + 0.14 + R() * 0.06, LN + 0.02, LN + 0.16, ['hBlockGreen', 'hMagazineB', 'hDenim'][i % 3], NC);
        bx += bw + 0.003;
      }
      const LS = 5.5 - WT;
      frame('-z', LS, 3.75, 4.35, 1.55, 2.35, 'hArtLeaf', 'hOak');
      frame('-z', LS, 4.5, 5.1, 1.55, 2.35, 'hArtShapes', 'hOak');
      const LE = 8.5 - WT;
      slab(art, '-x', LE, -0.4, 3.27, 0.095, HT - 0.075, 0, 0.003, 'hPaperLeaf', DC);
      frame('-x', LE - 0.003, 0.15, 0.85, 1.35, 2.05, 'hArtCat');
      frame('-x', LE - 0.003, 1.2, 2.2, 1.35, 2.1, 'hArtWaves', 'hOak');
      frame('-x', LE - 0.003, 2.45, 2.78, 1.55, 1.92, 'hPhotoA', 'hFrame', 0.018, 0.02);
      frame('-x', LE - 0.003, 2.45, 2.78, 1.1, 1.47, 'hPhotoC', 'hFrame', 0.018, 0.02);
      frame('+x', -1.8 + WT, 4.2, 4.9, 1.4, 2.1, 'hArtRecord', 'hBlack');
      lamp('TV Glow', [1.8, 1.05, 0.1], 0x8fb4ff, 7, 1.8);
      // ---- the kitchen: a clock, the calendar, a chalkboard shopping list, a hanging plant
      {
        const c = O('Kitchen Clock', 'deco');
        P(c, [LE, 1.85, -1.0], [LE - 0.035, 1.85, -1.0], 0.15, 'hFrame', NC);
        pic(c, '-x', LE, -1.15, -0.85, 1.7, 2.0, 'hClock', 0.037);
      }
      const KW = 3.4 + WT;
      frame('+x', KW, -2.05, -1.75, 1.2, 1.62, 'hCalendar', 'hTrim', 0.008, 0.004);
      frame('+x', KW, -1.55, -0.75, 1.1, 1.62, 'hChalk', 'hOak', 0.03, 0.004);
      {
        const hp = O('Hanging Plant', 'deco'),
          hx = 7.0,
          hz = -1.0;
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * 6.28;
          P(hp, [hx, HT, hz], [hx + Math.cos(a) * 0.08, 1.85, hz + Math.sin(a) * 0.08], 0.004, 'hWicker', NC);
        }
        Pot(hp, hx, hz, 1.72, 1.86, 0.09, { solid: true });
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * 6.28 + R() * 0.4,
            L = 0.25 + R() * 0.3;
          let p = [hx + Math.cos(a) * 0.08, 1.86, hz + Math.sin(a) * 0.08];
          for (let k = 1; k <= 4; k++) {
            const q = [hx + Math.cos(a) * (0.1 + k * 0.03), 1.86 - (L * k) / 4, hz + Math.sin(a) * (0.1 + k * 0.03)];
            P(hp, p, q, 0.005, 'hStem', NC);
            Ball(hp, q, 0.022, 'hLeaf', NC);
            p = q;
          }
        }
        Ball(hp, [hx, 1.9, hz], 0.1, 'hLeaf', NC);
      }
      // ---- the study: a corkboard and a space poster on the wall, a shelf with a lava lamp, little photos
      frame('+z', -0.18, -7.4, -6.2, 1.05, 1.95, 'hCork', 'hOak', 0.035, 0.004);
      frame('+z', -0.18, -5.9, -5.15, 0.95, 1.95, 'hArtSpace', 'hBlack', 0.012, 0.004);
      {
        const s = O('Study Shelf', 'deco'),
          F = 5.5 - WT;
        B(s, -5.2, -4.1, 1.475, 1.5, F - 0.2, F, 'hOak', NS);
        Cyl(s, -4.3, F - 0.1, 1.5, 1.54, 0.045, 'hBrass', NC);
        Ball(s, [-4.3, 1.6, F - 0.1], 0.05, 'hLava', { noSurvey: true, glow: true });
        P(s, [-4.3, 1.62, F - 0.1], [-4.3, 1.74, F - 0.1], 0.035, 'hLava', { noSurvey: true, glow: true });
        Ball(s, [-4.3, 1.75, F - 0.1], 0.025, 'hBrass', NC);
        lamp('Lava Lamp', [-4.3, 1.65, F - 0.2], 0xff5a8a, 7, 1.4);
        let x = -5.15;
        for (let i = 0; i < 8; i++) {
          const bw = 0.025 + R() * 0.02;
          B(s, x, x + bw, 1.5, 1.66 + R() * 0.06, F - 0.17, F - 0.02, ['hDenim', 'hMagazineA', 'hBlockGreen', 'hMagazineB'][i % 4], NC);
          x += bw + 0.003;
        }
        frame('-z', F, -5.0, -4.72, 1.0, 1.34, 'hPhotoB', 'hFrame', 0.015, 0.015);
        frame('-z', F, -4.6, -4.32, 1.05, 1.39, 'hPhotoD', 'hFrame', 0.015, 0.015);
        frame('-z', F, -8.3, -7.3, 1.2, 1.95, 'hArtWaves');
      }
      // ---- the bedroom: starry wallpaper behind the bed, fairy lights over it, a print, polaroids on a string, a record poster
      const BW = -8.5 + WT;
      for (const [z0, z1, y0] of [
        [-4.9, -4.07, 0.095],
        [-4.07, -2.33, 1.115],
        [-2.33, -1.7, 0.095]
      ])
        slab(art, '+x', BW, z0, z1, y0, HT - 0.075, 0, 0.003, 'hPaperStars', DC); // round the bed's headboard
      frame('+x', BW + 0.003, -3.6, -2.8, 1.35, 1.95, 'hArtShapes', 'hBrass', 0.02);
      {
        const f = O('Fairy Lights', 'deco');
        fairy(f, [BW + 0.012, 2.2, -4.85], [BW + 0.012, 2.2, -1.75], 3, 0.22, 36);
        lamp('Fairy Glow', [-8.15, 1.95, -3.3], 0xffb060, 10, 2.6);
      }
      {
        const p = O('Polaroids', 'deco'),
          F = -0.62;
        P(p, [-7.3, 1.75, F - 0.006], [-5.1, 1.75, F - 0.006], 0.002, 'hCable', NC);
        ['hPhotoA', 'hPhotoB', 'hPhotoC', 'hPhotoD', 'hPhotoA', 'hPhotoC'].forEach((m, i) => {
          const x = -7.1 + i * 0.37;
          pic(p, '-z', F, x - 0.08, x + 0.08, 1.56, 1.75, m, 0.007);
          B(p, x - 0.008, x + 0.008, 1.73, 1.77, F - 0.015, F - 0.0085, 'hOak', NC);
        });
      }
      frame('-x', -3.2 - WT, -4.6, -3.8, 1.2, 2.0, 'hArtCat', 'hBlack');
      {
        // a cat asleep at the foot of the bed: touch it and it meows (the bodega cat's hook)
        const c = O('Sleepy Cat', 'deco', { cat: true });
        Ball(c, [-6.8, 0.71, -3.5], 0.085, 'hTabby');
        Ball(c, [-6.78, 0.7, -3.37], 0.07, 'hTabby');
        Ball(c, [-6.86, 0.7, -3.63], 0.055, 'hTabby');
        for (const s of [-1, 1]) Bc(c, -6.86 + s * 0.03, 0.755, -3.65, 0.014, 0.02, 0.008, 'hTabby', 0, 0, s * 0.3, NC);
        P(c, [-6.72, 0.66, -3.3], [-6.66, 0.65, -3.46], 0.016, 'hTabby', NC);
        P(c, [-6.66, 0.65, -3.46], [-6.74, 0.65, -3.62], 0.016, 'hTabby', NC);
        soft(c, PLUSH);
        // a mug of tea by the keyboard
        const m = O('Evening Things', 'deco');
        Cyl(m, -7.82, 1.45, 0.73, 0.82, 0.04, 'hMug', NC);
        P(m, [-7.78, 0.79, 1.45], [-7.76, 0.77, 1.45], 0.012, 'hMug', NC);
      }
      // ---- the hall: beadboard to a chair rail
      const wains = (n, face, runs) => {
        for (const [u0, u1, rail] of runs) {
          slab(art, n, face, u0, u1, 0.11, 0.9, 0, 0.004, 'hBeadboard', DC);
          if (rail !== false) slab(art, n, face, u0, u1, 0.88, 0.92, 0.004, 0.018, 'hTrim');
        }
      };
      wains('+x', -3.2 + WT, [
        [-6 + WT, -5.3],
        [-5.3, -4.75, false],
        [-4.75, -2.57],
        [-1.63, -0.62],
        [-0.62, 0.62, false],
        [0.62, 0.93],
        [1.87, 5.5 - WT]
      ]);
      wains('-x', -1.8 - WT, [
        [-6 + WT, -4.67],
        [-3.73, 0.53],
        [4.07, 5.5 - WT]
      ]);
      // ---- the toy room: a mural, a height chart, bunting, string lights, glow stars on the ceiling
      pic(art, '+z', -6 + WT, -1.0, 2.1, 0.75, 2.3, 'hMural', 0.003);
      pic(art, '-x', 3.4 - WT, -1.75, -1.55, 0.1, 1.7, 'hHeightChart', 0.003);
      {
        const b = O('Bunting', 'deco'),
          z = -1.3,
          x0 = -1.8 + WT,
          x1 = 3.4 - WT,
          N = 22;
        let prev = [x0, 2.25, z];
        for (let i = 1; i <= N; i++) {
          const t = i / N,
            p = [x0 + (x1 - x0) * t, 2.25 - 0.3 * 4 * t * (1 - t), z];
          P(b, prev, p, 0.003, 'hCableWhite', NC);
          if (i < N)
            Bc(
              b,
              p[0],
              p[1] - 0.055,
              z,
              0.045,
              0.045,
              0.002,
              ['hToyRed', 'hToyYellow', 'hToyBlue', 'hToyGreen', 'hToyOrange', 'hToyPurple'][i % 6],
              0,
              0,
              Math.PI / 4,
              NC
            );
          prev = p;
        }
        const f = O('Toy Room String Lights', 'deco');
        fairy(f, [-1.8 + WT + 0.02, 2.3, -6 + WT + 0.012], [3.4 - WT - 0.02, 2.3, -6 + WT + 0.012], 4, 0.15, 40);
        lamp('String Light Glow', [0.8, 2.1, -5.6], 0xffc070, 10, 3.0);
        for (let i = 0; i < 30; i++)
          Bc(f, -1.5 + R() * 4.6, HT - 0.001, -5.6 + R() * 4.9, 0.02, 0.001, 0.02, 'hStarGlow', R() * 1.5, 0, 0, {
            noCollide: true,
            decal: 1,
            glow: true
          });
      }
    }
    return K.done({
      id: 'house',
      title: 'House of Giants',
      theme: 'house',
      zones,
      // the windows the afternoon sun comes in through, for worldview.js's sun shafts: four corners and the room they light
      shafts: [
        [-7.0, -5.4, 0.9, 2.1, [-8.5 + WT, -3.2 - WT, -0.18, 5.5 - WT]],
        [1.0, 3.2, 0.6, 2.15, [-1.8 + WT, 8.5 - WT, -0.4, 5.5 - WT]],
        [5.6, 7.2, 0.9, 2.1, [-1.8 + WT, 8.5 - WT, -0.4, 5.5 - WT]]
      ]
        .map(([a, b, y0, y1, r]) => ({ c: [V(a, y0, 5.5 - WT), V(b, y0, 5.5 - WT), V(b, y1, 5.5 - WT), V(a, y1, 5.5 - WT)], r }))
        .concat([
          {
            c: [V(-8.5 + WT, 1.0, 1.3), V(-8.5 + WT, 1.0, 2.5), V(-8.5 + WT, 2.0, 2.5), V(-8.5 + WT, 2.0, 1.3)],
            r: [-8.5 + WT, -3.2 - WT, -0.4 + WT, 5.5 - WT]
          }
        ])
        .map(s => ({ c: s.c.map(p => [p.x, p.y, p.z]), box: { x0: g(s.r[0]), x1: g(s.r[1]), z0: g(s.r[2]), z1: g(s.r[3]) } })),
      spawn: { pos: v3(g(0.15), 0.03, g(2.9)), yaw: -Math.PI / 2 },
      bounds: { x: [g(-8.6), g(8.6)], z: [g(-6.1), g(5.6)] }
    });
  }

  S.buildHouse = buildHouse;
})(typeof window !== 'undefined' ? window : globalThis);
