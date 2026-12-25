// The Dirtbag Club. Non-overlapping approaches at ground, catwalk and crown heights.
(function (root) {
  const S = root.Sim,
    { v3: P } = S;
  S.buildMurderdome = function () {
    const K = S.mapKit.kit(),
      { O, box, pipe } = K,
      pi = Math.PI,
      A = pi / 8,
      steel = 'dbInk',
      white = 'dbBone',
      red = 'dbRust',
      gold = 'dbGold',
      blue = 'dbTeal',
      stone = 'dbStone',
      prop = (n) => O(n, 'deco'),
      polar = (r, a, y, x = 0, z = 0) => P(x + r * Math.sin(a), y, z + r * Math.cos(a)),
      B = (o, x, y, z, w, h, d, m, a = 0, rx = 0) => box(o, P(x, y, z), P(w / 2, h / 2, d / 2), m, a, rx),
      rod = (o, a, b, r, m) => pipe(o, a, b, r, m, { noSurvey: true }),
      panel = (o, x, y, z, w, h, m, a = 0, rx = 0) => o.vis.push({ shape: 'sign', c: P(x, y, z), w, h, mat: m, ry: a, rx }),
      gap = (name, c, w, h, a = 0) =>
        O(name + ' opening', 'gap', { gap: { c, n: P(Math.sin(a), 0, Math.cos(a)), u: P(Math.cos(a), 0, -Math.sin(a)), hu: w / 2, hv: h / 2 } }),
      beam = (name, p, q, r, m) => {
        const o = O(name, 'overunder');
        rod(o, p, q, r, m);
        o.obstacle = { a: P(p.x, 0, p.z), b: P(q.x, 0, q.z), under: Math.min(p.y, q.y) - r, over: Math.max(p.y, q.y) + r };
        return o;
      },
      gate = (name, x, z, w, h, m, a = 0) => {
        const end = (s, y) => P(x + ((s * w) / 2) * Math.cos(a), y, z - ((s * w) / 2) * Math.sin(a));
        const o = beam(name, end(-1, h), end(1, h), 0.16, m);
        for (const s of [-1, 1]) rod(o, end(s, 0), end(s, h), 0.15, steel);
        gap(name, P(x, h / 2, z), w - 0.4, h - 0.4, a);
        return o;
      },
      ring = (name, x, y, z, r, a = 0) => {
        const p = (t) => P(x + Math.cos(t) * r * Math.cos(a), y + r * Math.sin(t), z - Math.cos(t) * r * Math.sin(a)),
          o = O(name, 'overunder');
        for (let i = 0; i < 12; i++) rod(o, p((i * pi) / 6), p(((i + 1) * pi) / 6), 0.11, i % 3 ? white : red);
        o.obstacle = { a: p(0), b: p(pi), under: y - r - 0.12, over: y + r + 0.12 };
        gap(name, P(x, y, z), r * 1.25, r * 1.25, a);
        return o;
      };
    // Curved skate transitions. Each plate joins the previous one at its tangent.
    function ramp(x, z, w, h, a) {
      const o = prop('Quarter Pipe'),
        at = (t) => polar(h * Math.sin(t), a, h * (1 - Math.cos(t)), x, z);
      for (let i = 0; i < 5; i++) {
        const p = at((i * pi) / 10),
          q = at(((i + 1) * pi) / 10);
        B(
          o,
          (p.x + q.x) / 2,
          (p.y + q.y) / 2,
          (p.z + q.z) / 2,
          w,
          0.12,
          2 * h * Math.sin(pi / 20) + 0.016,
          i === 4 ? steel : stone,
          a,
          (-(i + 0.5) * pi) / 10
        );
      }
      for (const s of [-1, 1]) {
        const u = polar(s * (w / 2 - 0.12), a + pi / 2, 0, x, z);
        rod(o, polar(h - 0.05, a, 0, u.x, u.z), polar(h - 0.05, a, h, u.x, u.z), 0.09, steel);
      }
      const c = at(pi / 2);
      beam('Coping', polar(w / 2, a + pi / 2, h, c.x, c.z), polar(w / 2, a - pi / 2, h, c.x, c.z), 0.095, gold);
    }
    function deck(o, r, a, y, w, d, m, x = 0, z = 0) {
      let p = polar(r, a, y, x, z);
      B(o, p.x, y, p.z, w, 0.2, d, m, a);
    }
    // Open steel crown, paired forearm ribs with knuckles at the seams.
    for (let i = 0; i < 16; i++) {
      const a = (i + 0.5) * A,
        b = a + A,
        t = a + A / 2,
        o = prop('Dome Rib');
      const levels = [
        [16, 0],
        [16, 5],
        [14, 9],
        [10, 12],
        [5, 13.6]
      ];
      for (let j = 1; j < levels.length; j++) {
        const [r, y] = levels[j],
          [R, Y] = levels[j - 1];
        if (j === 1) pipe(O('Dome Column', 'pole'), polar(R, a, Y), polar(r, a, y), 0.23, steel);
        else rod(o, polar(R, a, Y), polar(r, a, y), 0.23, steel);

        if (j > 1) {
          const l = polar(R - 0.52, a, Y - 0.24),
            k = polar(r - 0.52, a, y - 0.24);
          rod(o, l, k, 0.115, white);
          rod(o, k, polar(r, a, y), 0.15, white);
          if (j === 2) rod(o, l, polar(R, a, Y), 0.15, white);
        }
        const p = polar(r, a, y);
        B(o, p.x, y, p.z, 0.69, 0.53, 0.72, j === 2 ? red : white, a);
        if (j >= 2 && (i * 7 + j * 3) % 11 < 4 && i !== 15) {
          const d = Math.hypot(R - r, y - Y),
            c = polar(((R + r) / 2) * Math.cos(A / 2), t, (Y + y) / 2);
          B(o, c.x, c.y, c.z, 2 * r * Math.sin(A / 2) - 0.12, 0.095, d - 0.06, (i + j) % 3 ? blue : red, t, Math.atan2(y - Y, R - r));
        }
      }
      beam('Ring Truss', polar(5, a, 13.6), polar(5, b, 13.6), 0.18, gold);
      beam('Dome Rib', polar(16, a, 5), polar(16, b, 5), 0.17, white);
      if (i % 4 !== 3) {
        for (const side of [-1, 1]) rod(o, polar(16, t + side * 0.16, 3.6), polar(13.8, t + side * 0.16, 4.94), 0.12, red);

        rod(o, polar(14, a, 9), polar(14, b, 9), 0.13, steel);
        deck(o, 14.7, t, 5, 5.42, 2.2, steel);
        if (i % 4 === 1) {
          const f = polar(12.02, t, 0.7);
          B(o, f.x, 0.68, f.z, 4.75, 1.27, 0.15, steel, t);
          panel(o, f.x - 0.09 * Math.sin(t), 0.68, f.z - 0.09 * Math.cos(t), 4.65, 1.22, 'dbPaste', t + pi);
          for (let j = 0; j < 3; j++) deck(o, 12.5 + j, t, 1.25 + j * 0.74, 4.85, 1, j === 2 ? red : stone);
          for (const s of [-1, 1]) rod(o, polar(14, t + s * 0.14, 0), polar(14, t + s * 0.14, 2.65), 0.16, steel);
        } else if (i % 4 === 0) ramp(9.6 * Math.sin(t), 9.6 * Math.cos(t), 4, 2.5, t);
      }
      if (i % 4 === 3) {
        for (const u of [a, b]) rod(o, polar(16, u, 5), polar(16, u, 8), 0.09, steel);
        const p = polar(16 * Math.cos(A / 2), t, 6.55);
        board(o, p, 6, 2.82, 0.15, t, i === 15 || i === 7 ? 'skullFlag' : 'dbCreed');
      }
    }
    // One surface per face. Keep the solid collider, but never draw steel
    // behind the printed faces where depth precision drops at a distance.
    function board(o, p, w, h, d, a, front, rear = front) {
      box(o, p, P(w / 2, h / 2, d / 2), steel, a, 0, 0, { noDraw: true });
      for (const s of [-1, 1]) {
        const face = polar(s * d / 2, a, p.y, p.x, p.z);
        panel(o, face.x, p.y, face.z, w, h, s > 0 ? front : rear, s > 0 ? a : a + pi);
        const edge = polar(s * w / 2, a + pi / 2, p.y, p.x, p.z);
        panel(o, edge.x, p.y, edge.z, d, h, steel, a + s * pi / 2);
        panel(o, p.x, p.y + s * h / 2, p.z, w, d, steel, a, -s * pi / 2);
      }
    }
    // Suspended stripped car. Open side windows, hollow windshield and dangling axles.
    function shell(x, y, z, m, hang) {
      const o = prop('Stripped Coupe');
      B(o, x, y, z, 4.9, 0.25, 2.32, m);
      B(o, x, y + 1.64, z, 2.78, 0.14, 2.27, m);
      for (const s of [-1, 1]) {
        B(o, x + s * 1.94, y + 0.26, z, 1.02, 0.35, 2.32, m);
        B(o, x + s * 2.48, y + 0.09, z, 0.13, 0.28, 2.4, steel);
        for (const k of [-1, 1]) {
          rod(o, P(x + s * 1.91, y + 0.4, z + k * 1.06), P(x + s * 1.29, y + 1.64, z + k * 1.06), 0.085, white);
          rod(o, P(x + s * 1.6, y - 0.06, z + k * 0.97), P(x + s * 1.6, y - 0.06, z + k * 1.17), 0.38, steel);
          if (hang) rod(o, P(x + s * 2, y, z + k), polar(5, s * (k > 0 ? 2.5 : 5.5) * A, 13.6), 0.04, steel);
          rod(o, P(x + s * 1.6, y - 0.06, z + k * 1.17), P(x + s * 1.6, y - 0.06, z + k * 1.21), 0.17, white);
          B(o, x + s * 1.94, y + 0.49, z + k * 0.36, 0.95, 0.04, 0.19, steel);
          B(o, x + s * 2.56, y + 0.29, z + k * 0.79, 0.06, 0.16, 0.42, s === 1 ? white : 'emberRed');
        }
      }
      gap('Windscreen', P(x, y + 1, z), 2.6, 0.95);
      if (hang) {
        B(o, x + 1.98, y + 0.65, z, 0.71, 0.45, 0.76, steel);
        B(o, x + 1.98, y + 0.94, z, 0.78, 0.24, 0.89, white);
        for (let i = -1; i <= 1; i++) B(o, x + 2.38, y + 0.94, z + i * 0.26, 0.045, 0.16, 0.21, steel);
        for (const side of [-1, 1])
          for (let i = 0; i < 4; i++) {
            const u = x + 1.51 + i * 0.245;
            rod(o, P(u, y + 0.38, z + side * 0.55), P(u, y + 0.53, z + side * 1.18), 0.088, steel);
            rod(o, P(u, y + 0.53, z + side * 1.18), P(u - 0.12, y + 0.92 + i * 0.11, z + side * 1.43), 0.089, white);
          }
      }
      if (hang) beam('Hanging Chassis', P(x - 2.35, y, z), P(x + 2.35, y, z), 0.16, steel);
    }
    shell(0, 5, 0, red, true);
    for (const s of [-1, 1]) {
      const o = ring('Chain Gate ' + (s < 0 ? 1 : 2), s * 8, 5.2, 0, 1.65);
      beam('Hanger', P(s * 8, 12.7, -2.1), P(s * 8, 12.7, 2.1), 0.1, steel);
      rod(o, P(s * 8, 6.85, 0), P(s * 8, 12.7, 0), 0.055, steel);
    }
    // Raised horseshoe bowl with two open spillways, and a scrap spider over it.
    const x = -30,
      z = 0,
      bug = prop('Spider Sugar');
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * pi) / 4,
        p = polar(2, a, 4.5, x, z),
        q = polar(6.2, a, 6.6 + (i % 2) * 0.75, x, z),
        foot = polar(10, a, 0.3, x, z);
      const o = O('Spider Leg', 'overunder');
      rod(o, p, q, 0.32, red);
      rod(o, q, foot, 0.23, steel);
      rod(o, polar(2, a, 4, x, z), polar(6, a, q.y - 0.62, x, z), 0.13, gold);
      rod(o, polar(6, a, q.y - 0.62, x, z), polar(9.7, a, 1, x, z), 0.105, white);
      B(o, q.x, q.y, q.z, 0.99, 0.92, 1.04, steel, a);
      B(o, foot.x, 0.27, foot.z, 0.81, 0.54, 1.36, red, a);
      o.obstacle = { a: P(p.x, 0, p.z), b: P(q.x, 0, q.z), under: 4.17, over: q.y + 0.47 };
      if (i % 2 === 0) {
        const t = a + pi / 8;
        ramp(x + 5.6 * Math.sin(t), 5.6 * Math.cos(t), 4.4, 2.6, t);
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * pi) / 4;
      rod(bug, polar(2, a, 4.5, x, z), polar(2, a + pi / 4, 4.5, x, z), 0.23, steel);
      const j = polar(6.2, a, 6.6 + (i % 2) * 0.75, x, z);
      rod(bug, P(j.x, j.y - 0.24, j.z - 0.58), P(j.x, j.y - 0.24, j.z + 0.58), 0.27, gold);
    }
    B(bug, x, 6.02, 1.5, 2.78, 0.74, 0.61, steel);
    for (let i = -1; i <= 1; i++) ring('Spider Rib', x, 4.5, i * 1.55, 1.9 - Math.abs(i) * 0.24);
    for (const s of [-1, 1]) {
      rod(bug, P(x + s * 1.65, 4.5, -2), P(x + s * 1.65, 4.5, 2), 0.22, steel);
      rod(bug, P(x + s * 0.87, 5.93, 1.57), P(x + s * 0.87, 5.93, 2.04), 0.32, 'emberRed');
      rod(bug, P(x + s * 1.44, 3.7, 1.7), P(x + s * 0.83, 2.4, 2.75), 0.13, white);
    }
    // Southern skate plaza
    for (const s of [-1, 1]) {
      ramp(10 * s, 30, 12, 3, (s * pi) / 2);
      ramp(7 * s, 39, 6, 3, 0);
      const rail = beam('Grind Rail', P(s * 6, 1.23, 25), P(s * 6, 1.23, 33), 0.08, red);
      for (const dz of [25, 29, 33]) rod(rail, P(s * 6, 0, dz), P(s * 6, 1.23, dz), 0.064, steel);
    }
    for (const s of [-1, 1]) {
      const o = prop('Club flag'),
        x = s * 11.4;
      pipe(O('Flagpole', 'pole'), P(x, 0, 22), P(x, 8.5, 22), 0.1, steel);
      rod(o, P(x, 8.4, 22), P(x + s * 4.6, 8.4, 22), 0.08, white);
      board(o, P(x + s * 2.35, 7.25, 22), 4.55, 2.15, 0.08, 0, 'skullFlag');
    }
    const entry = gate('Blood Oath Gantry', 0, 23, 8, 4.3, red);
    // Roadside neon on a steel gantry. Flying under it still clears the original beam.
    const marq = prop('Murderdome Marquee');
    board(marq, P(0, 6.12, 23), 13.8, 3.32, 0.26, 0, 'dbNeon', 'dbCreed');
    for (const s of [-1, 1]) {
      rod(marq, P(s * 4, 4.37, 22.81), P(s * 4, 7.86, 22.81), 0.13, red);
      rod(marq, P(s * 4, 4.45, 22.77), P(s * 6.6, 7.56, 22.77), 0.09, red);
      rod(marq, P(s * 4, 0, 23), P(s * 4, 4.48, 23), 0.17, steel);
      rod(marq, P(s * 5, 0, 23), P(s * 4, 4.35, 23), 0.125, white);
      for (let k = 0; k < 4; k++) B(marq, s * 4, 1.34 + k * 0.39, 23, 0.37, 0.15, 0.37, k % 2 ? gold : red);
    }

    for (const s of [-1, 1])
      for (let j = 0; j < 3; j++) {
        const p = P(s * 3.95, 0.5, 27 + j * 4);
        const barrel = prop('Burn Barrel');
        pipe(barrel, P(p.x, 0, p.z), P(p.x, 0.76, p.z), 0.39, j === 1 ? blue : red, { noCollide: true });
        box(barrel, P(p.x, 0.47, p.z), P(0.33, 0.47, 0.33), steel, 0, 0, 0, { noDraw: true, noSurvey: true });
        for (const h of [0.04, 0.35, 0.69]) pipe(barrel, P(p.x, h, p.z), P(p.x, h + 0.049, p.z), 0.407, steel, { noCollide: true });
        pipe(barrel, P(p.x, 0.76, p.z), P(p.x, 0.79, p.z), 0.35, 'fire', { noCollide: true });
        for (let k = 0; k < 12; k++) {
          const a = (k * pi) / 6,
            u = polar(0.368, a, 0.837, p.x, p.z);
          B(barrel, u.x, 0.84, u.z, 0.2, 0.19 + (k % 3) * 0.035, 0.05, steel, a);
          if (k % 2 === 0) B(barrel, p.x + Math.sin(a) * 0.18, 0.8, p.z + Math.cos(a) * 0.18, 0.17, 0.071, 0.13, k % 3 ? steel : 'fireCore', a);
        }
      }

    // Northern broken overpass with drive-through joints and a torn-up ramp.
    for (const [l, r, y] of [
      [-41, -25, 6],
      [-20, -6, 7],
      [2, 18, 8],
      [23, 41, 8]
    ]) {
      const m = (r + l) / 2,
        o = beam('Thunderrun', P(l, y, -29), P(r, y, -29), 0.32, stone);
      B(o, m, y, -29, r - l, 0.68, 7.3, stone);
      for (const k of [-1, 1]) {
        const x = m + k * (r - l) * 0.32;
        B(o, x, y / 2, -29, 1, y, 2, stone);
        B(o, x, y - 1, -29, 1.3, 1.5, 5.3, stone);
        B(o, m, y + 0.48, -29 + k * 3.54, r - l, 0.38, 0.22, k === 1 ? gold : steel);
        for (let j = 0; j < 3; j++) B(o, l + 2.7 + j * 4.2, y + 0.35, -29 + k * 0.37, 2, 0.016, 0.11, white);
      }
      gap('Bridge span', P(m, y / 2, -29), (r - l) * 0.64 - 1.3, y - 2);
    }
    const drop = prop('Broken slipway');

    box(drop, P(4.8, 4.89, -19.92), P(2.7, 0.22, 6.2), stone, 0, 0.48);
    for (let j = 0; j < 3; j++) gate('Rebar Gate ' + (j + 1), -12 + j * 11, -39, 5, 3.4 + j * 0.35, j % 2 ? gold : blue, pi / 2);
    // Distillery: staggered pipe bridges, tanks and a skeletal cooling tower.
    for (const s of [-1, 1]) {
      const o = prop('Pressure Vessel'),
        x = 34,
        z = s * 9,
        h = s === 1 ? 7 : 10;
      // Match the hollow underpass to the flat tank bottom.
      o.vis.push({ shape: 'pipe', a: P(x, 2, z), b: P(x, h, z), r: 2.18, mat: blue });
      for (let k = 0; k < 3; k++) box(o, P(x, h / 2 + 1, z), P(1.88, (h - 2) / 2, 1.08), blue, (k * pi) / 3, 0, 0, { noDraw: true });
      beam('Vessel', P(x - 2, h / 2 + 1, z), P(x + 2, h / 2 + 1, z), 0.12, blue).obstacle = {
        a: P(x - 2, 0, z),
        b: P(x + 2, 0, z),
        under: 2,
        over: h
      };
      for (let i = 0; i < 4; i++) {
        const a = (i * pi) / 2 + pi / 4;
        rod(o, polar(1.9, a, 0, x, z), polar(1.9, a, 3, x, z), 0.15, steel);
      }
      for (const y of [3, h - 1]) pipe(o, P(x, y - 0.14, z), P(x, y + 0.14, z), 2.26, white, { noCollide: true });
      rod(o, P(x, h, z), P(x, h + 3, z), 0.64, red);
      for (const y of [3.4, 6]) beam('Steam Main', P(24, y, z), P(32, y, z), 0.28, y === 6 ? red : gold);
      pipe(O('Refinery Riser', 'pole'), P(24, 0, z), P(24, 6, z), 0.27, steel);
    }
    for (let i = 0; i < 6; i++) {
      const a = (i * pi) / 3,
        o = prop('Refinery Stack'),
        p = (y, r = 3.65) => polar(r, a, y, 29, 0);
      rod(o, p(0), p(15, 2.5), 0.21, steel);
      for (const y of [4, 9, 14]) {
        const r = 3.65 - y * 0.077;
        beam('Tower Band', p(y, r), polar(r, a + pi / 3, y, 29, 0), 0.17, y === 9 ? white : red);
      }
    }
    // Bus workshop, radio shack and wrecking yard.
    for (const s of [-1, 1]) {
      const x = s * 29,
        z = 29,
        o = prop(s < 0 ? 'Pirate Radio' : 'Pit Bus'),
        m = s < 0 ? blue : gold;
      B(o, x, 1, z, 10, 1, 3.45, m);
      B(o, x, 4, z, 10.3, 0.28, 3.65, m);
      for (const k of [-1, 1]) {
        for (let j = -2; j <= 2; j++) B(o, x + j * 2.44, 2.7, z + k * 1.65, 0.15, 2.55, 0.14, steel);
        for (let j = -1; j <= 1; j++) gap('Bus Bay', P(x + (j + 0.5) * 2.44, 2.68, z + k * 1.65), 2, 2);
        if (s > 0) for (const j of [-1, 1]) rod(o, P(x + j * 3.3, 0.65, z + k * 1.3), P(x + j * 3.3, 0.65, z + k * 1.7), 0.63, steel);
      }
      if (s < 0) {
        B(o, x, 0.26, z, 10, 0.52, 3.45, steel);
        B(o, x, 2.7, z + 1.65, 4.9, 2.4, 0.19, steel);
        panel(o, x, 2.7, z + 1.76, 4.8, 2.32, 'skullFlag');
        for (let j = 0; j < 3; j++) rod(o, P(x + 3, 4, z), polar(1, (j * 2 * pi) / 3, 12, x + 3, z), 0.08, steel);
        for (let y = 6; y <= 12; y += 2) beam('Radio Aerial', P(x + 1, y, z), P(x + 5, y, z), 0.09, red);
      } else {
        B(o, x + 4.83, 2.67, z, 0.26, 2.38, 3.46, blue);
        B(o, x + 5.6, 1.32, z, 1.2, 1.4, 3.39, gold);
      }
      beam('Workshop Roof', P(x - 5, 4, z), P(x + 5, 4, z), 0.12, m);
      shell(x - 3, 0.46, 21, blue, false);
      shell(x + 4, 0.46, 20, red, false);
      shell(x + 4, 2.35, 20, gold, false);
      const roof = gate(s < 0 ? 'War Rig Trailer' : 'Witness Me Finish', x, 37, 8, 4, white);
      B(roof, x, 4, 37, 8, 0.25, 3, red);
      B(roof, x, 4.23, 37, 7.8, 0.21, 2.7, steel);
      B(roof, x, 5.16, 37, 7.83, 1.69, 0.14, steel);
      panel(roof, x, 5.16, 36.91, 7.8, 1.65, s === 1 ? 'dbEight' : 'dbWhoop', pi);
    }
    // Outer wall and stencilled sponsor panels.
    for (let i = 0; i < 4; i++) {
      const a = (i * pi) / 2;
      for (let j = -4; j <= 4; j++) {
        const p = polar(46, a, 0),
          x = p.x + j * 10.3 * Math.cos(a),
          z = p.z - j * 10.3 * Math.sin(a),
          h = 3.7 + ((i + j + 5) % 3) * 0.62;
        const o = O('Perimeter', 'wall', { wallNormal: P(-Math.sin(a), 0, -Math.cos(a)) });
        B(o, x, h / 2, z, 10.29, h, 0.4, stone, a);
        B(o, x, h, z, 10.29, 0.22, 0.54, j % 2 ? steel : red, a);
        if ((j + i) % 4 === 0 || (i === 2 && j === 0))
          panel(
            o,
            x - 0.22 * Math.sin(a),
            h / 2,
            z - 0.22 * Math.cos(a),
            9.95,
            h - 0.3,
            i === 2 && j === 0 ? 'dbEight' : i === 3 && j === 1 ? 'dbWhoop' : i % 2 ? 'dbPaste' : 'skullFlag',
            a + pi
          );
      }
    }
    return K.done({
      id: 'murderdome',
      title: 'The Murderdome',
      theme: 'dusk',
      zones: [],
      fields: [],
      searchlights: [],
      spawn: { pos: P(0, 0.03, 37), yaw: 0 },
      bounds: { x: [-46, 46], z: [-46, 46] }
    });
  };
})(typeof window !== 'undefined' ? window : globalThis);
