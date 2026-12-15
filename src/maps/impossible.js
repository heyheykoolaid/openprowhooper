// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3, makeBox } = S,
    { kit } = S.mapKit;
  // =============================================================== The Impossible Playground (bob, 2026-12-14; owner-only)
  // One facility, seven districts round a round atrium. Phase 4 builds the shell, the Grand Atrium, the Foundry and the Underworks spine;
  // the other districts stand as sealed blocks. The whole facility stands on a 14 m podium (F) so the Underworks are on the real ground:
  // no hole in the ground plane. x east, z south; the atrium at (0, 0); the Foundry north. Plan: docs/impossible-playground-plan.json.
  function buildImpossible() {
    const K = kit(),
      { O, box, pipe, ball } = K,
      zones = [],
      belts = [];
    const NS = { noSurvey: true },
      F = 4, // the main floor
      X = v3(1, 0, 0),
      Y = v3(0, 1, 0),
      Z = v3(0, 0, 1),
      TAU = Math.PI * 2;
    const B = (o, x0, x1, y0, y1, z0, z1, mat, opts = {}) =>
      box(o, v3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, 0, 0, 0, opts);
    const GAP = (name, c, n, hu, hv, u) => O(name, 'gap', { gap: { c, n, hu, hv, u } });
    const OU = (name, a, b, under, over) => O(name, 'overunder', { obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under, over } });
    const lamp = (name, at, col, pw, rg) => O(name, 'deco', { light: at, lightColor: col, lightPower: pw, lightRange: rg, float: true });
    const P = (x, y, z) => v3(x, y, z);
    // a rectangle less some rectangular holes, as few rectangles as a greedy merge gives: [[x0, x1, z0, z1]…]
    const tile = (x0, x1, z0, z1, holes) => {
      const cut = (lo, hi, k) =>
        [...new Set([lo, hi, ...holes.flatMap(h => [h[k], h[k + 1]]).filter(v => v > lo && v < hi)])].sort((a, b) => a - b);
      const xs = cut(x0, x1, 0),
        zs = cut(z0, z1, 2),
        nx = xs.length - 1,
        nz = zs.length - 1;
      const full = [],
        used = [];
      for (let j = 0; j < nz; j++) {
        full.push([]);
        used.push([]);
        for (let i = 0; i < nx; i++) {
          const cx = (xs[i] + xs[i + 1]) / 2,
            cz = (zs[j] + zs[j + 1]) / 2;
          full[j].push(!holes.some(h => cx > h[0] && cx < h[1] && cz > h[2] && cz < h[3]));
          used[j].push(false);
        }
      }
      const out = [];
      for (let j = 0; j < nz; j++)
        for (let i = 0; i < nx; i++) {
          if (!full[j][i] || used[j][i]) continue;
          let i1 = i;
          while (i1 + 1 < nx && full[j][i1 + 1] && !used[j][i1 + 1]) i1++;
          let j1 = j;
          for (;;) {
            if (j1 + 1 >= nz) break;
            let ok = true;
            for (let k = i; k <= i1; k++) if (!full[j1 + 1][k] || used[j1 + 1][k]) ok = false;
            if (!ok) break;
            j1++;
          }
          for (let jj = j; jj <= j1; jj++) for (let k = i; k <= i1; k++) used[jj][k] = true;
          out.push([xs[i], xs[i1 + 1], zs[j], zs[j1 + 1]]);
        }
      return out;
    };
    const slab = (o, x0, x1, y0, y1, z0, z1, holes, mat, opts = {}) => {
      for (const [a, b, c, d] of tile(x0, x1, z0, z1, holes)) B(o, a, b, y0, y1, c, d, mat, opts);
    };
    // a round wall or ring deck r0..r1, y0..y1 round (cx, cz), less openings { t0, t1, y0, y1 } (angles: x = r cos t, z = -r sin t;
    // north is t = pi / 2). Drawn as smooth arcs; solid as boxes on the chords (each box reaches the outer radius at its ends).
    const ring = (o, cx, cz, r0, r1, y0, y1, mat, holes = [], N = 48, opts = {}) => {
      const norm = t => ((t % TAU) + TAU) % TAU;
      const H = [];
      for (const h of holes) {
        const a = norm(h.t0),
          b = a + (h.t1 - h.t0);
        if (b > TAU) H.push({ ...h, t0: a, t1: TAU }, { ...h, t0: 0, t1: b - TAU });
        else H.push({ ...h, t0: a, t1: b });
      }
      const ts = [...new Set([0, TAU, ...H.flatMap(h => [h.t0, h.t1])])].sort((a, b) => a - b);
      for (let i = 0; i + 1 < ts.length; i++) {
        const a = ts[i],
          b = ts[i + 1];
        if (b - a < 1e-6) continue;
        const m = (a + b) / 2,
          over = H.filter(h => m > h.t0 && m < h.t1).sort((p, q) => p.y0 - q.y0);
        const bands = [];
        let y = y0;
        for (const h of over) {
          if (h.y0 > y) bands.push([y, Math.min(h.y0, y1)]);
          y = Math.max(y, h.y1);
        }
        if (y < y1) bands.push([y, y1]);
        for (const [ya, yb] of bands) {
          if (yb - ya < 1e-3) continue;
          if (!opts.noDraw)
            o.vis.push({ shape: 'arcwall', c: v3(cx, 0, cz), r0, r1, t0: a, t1: b, y0: ya, y1: yb, mat, ...(opts.vis || {}) });
          if (opts.noCollide) continue;
          const n = Math.max(1, Math.ceil((b - a) / (TAU / N))),
            ha = (b - a) / n / 2;
          for (let k = 0; k < n; k++) {
            const am = a + (2 * k + 1) * ha,
              ro = Math.max(r0 + 0.02, r1 * Math.cos(ha)),
              rc = (r0 + ro) / 2;
            const bx = makeBox(
              v3(cx + rc * Math.cos(am), (ya + yb) / 2, cz - rc * Math.sin(am)),
              v3((ro - r0) / 2, (yb - ya) / 2, r1 * Math.sin(ha)),
              am
            );
            if (opts.noSurvey !== false) bx.leaf = true;
            o.prims.push(bx);
          }
        }
      }
    };
    // a sector opening round the angle t, w metres wide at radius r
    const opening = (t, w, r, y0, y1) => {
      const h = Math.asin(Math.min(1, w / 2 / r));
      return { t0: t - h, t1: t + h, y0, y1 };
    };
    // a railing: posts and a top rail between two points, h tall (seen and solid; never an over/under of its own)
    const rail = (o, a, b, h = 1.1, mat = 'impYellow', step = 2.5) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z),
        n = Math.max(1, Math.round(L / step));
      for (let i = 0; i <= n; i++) {
        const x = a.x + ((b.x - a.x) * i) / n,
          z = a.z + ((b.z - a.z) * i) / n;
        pipe(o, P(x, a.y, z), P(x, a.y + h, z), 0.04, mat, NS);
      }
      pipe(o, P(a.x, a.y + h, a.z), P(b.x, b.y + h, b.z), 0.05, mat, NS);
      pipe(o, P(a.x, a.y + h * 0.5, a.z), P(b.x, b.y + h * 0.5, b.z), 0.035, mat, NS);
    };
    const sign = (o, mat, c, w, h, ry = 0, rx = 0, decal = 0) =>
      o.vis.push({ shape: 'sign', c, w, h, mat, ry, rx, ...(decal ? { decal } : {}) });

    // ---------------------------------------------------------------- the plan (compact, bob 2026-12-14: "way too big for any
    // meaningful freestyle"; about a third of the first build: ~100 x 100 m, ceilings 10-16 m, the atrium 26 m across)
    const W0 = -50, // the facility: x -50..50, z -53..46
      W1 = 50,
      Z0 = -53,
      Z1 = 46,
      RA = 13, // the drum's inside radius (its wall 0.6 m)
      RW = 13.6,
      RM = 13.3, // the middle of the drum's wall (openings are cut at this radius)
      WELL = 4, // the hole in the atrium floor down into the undercroft
      GAL = 8.5, // the galleries' inner edge
      ROOF = 24,
      DOOR = F + 7; // every doorway into a district: F..F+7
    // the districts: x0, x1, z0, z1, roof
    const FD = [-22, 22, -52, -16, 16], // the Foundry, north
      MD = [16, 50, -16, 16, 14], // the Machine, east
      OD = [-50, -16, -16, 16, 16], // the Overgrowth, west
      HD = [-40, -2, 16, 46, 16], // the Giants' House, south-west
      TD = [2, 40, 16, 46, 14]; // the Toy District, south-east
    // the Underworks under the podium (y 0..UH, its ceiling UH..F): voids in the podium
    const UH = 3.2,
      TUN_N = [-2, 2, -36, -12], // the north tunnel, from the undercroft to the slag chamber
      SLAG = [-4, 4, -45, -36], // the slag chamber, under the chute
      CHUTE = [-1.5, 1.5, -41.5, -38.5],
      TUN_W = [-17, -4, -41.5, -38], // the west tunnel to the pump hall
      PUMP = [-28, -17, -46, -32], // the pump hall
      SHAFT = [-20, -17, -40, -37], // up into the Foundry
      TUN_E = [12, 24.5, -1.5, 1.5], // east to the Machine, up through a grate
      HOLE_E = [21, 24, -1.5, 1.5],
      TUN_O = [-24.5, -12, -1.5, 1.5], // west to the Overgrowth, up through the roots
      HOLE_O = [-24, -21, -1.5, 1.5];
    const ux = (r, z) => Math.sqrt(Math.max(0, r * r - z * z));
    const tOf = (x, z) => Math.atan2(-z, x);
    // an opening in a round wall between two straight edges (a corridor's walls) seen at radius r
    // the shorter arc between two angles, as { t0, t1 } with t0 < t1 (the west side wraps round pi)
    const arc = (a, b, y0, y1) => {
      const lo = Math.min(a, b),
        hi = Math.max(a, b);
      return hi - lo > Math.PI ? { t0: hi, t1: lo + TAU, y0, y1 } : { t0: lo, t1: hi, y0, y1 };
    };
    const cutX = (xa, xb, south, y0, y1, r = RM) => {
      const s = south ? 1 : -1,
        a = tOf(xa, s * ux(r, xa)),
        b = tOf(xb, s * ux(r, xb));
      return arc(a, b, y0, y1);
    };
    const cutZ = (za, zb, east, y0, y1, r = RM) => {
      const s = east ? 1 : -1,
        a = tOf(s * ux(r, za), za),
        b = tOf(s * ux(r, zb), zb);
      return arc(a, b, y0, y1);
    };
    // the five ways out of the atrium, and the three tunnels out of the undercroft
    const doorsDrum = [
      cutX(-4, 4, false, F, DOOR), // north: the Foundry
      cutZ(-4, 4, true, F, DOOR), // east: the Machine
      cutZ(-4, 4, false, F, DOOR), // west: the Overgrowth
      cutX(-10, -5, true, F, DOOR), // south-west: the House
      cutX(5, 10, true, F, DOOR) // south-east: the Toys
    ];
    const tunnelsDrum = r => [
      cutX(TUN_N[0], TUN_N[1], false, 0, UH, r),
      cutZ(TUN_E[2], TUN_E[3], true, 0, UH, r),
      cutZ(TUN_O[2], TUN_O[3], false, 0, UH, r)
    ];
    // a district's room: four walls (doorways cut out), a roof; walls face in
    const room = (nm, D, wallMat, roofMat, doors, opts = {}) => {
      const [x0, x1, z0, z1, top] = D,
        T = 0.5;
      const wall = (side, n, a0, a1, fixed) => {
        const o = O(`${nm} Wall`, 'wall', { wallNormal: n, tall: top - F });
        const ds = doors.filter(d => d.side === side).sort((p, q) => p.a - q.a);
        let a = a0;
        const put = (p, q, y0, y1) => {
          if (q - p < 1e-3 || y1 - y0 < 1e-3) return;
          if (side === 'N' || side === 'S') B(o, p, q, y0, y1, fixed[0], fixed[1], wallMat, NS);
          else B(o, fixed[0], fixed[1], y0, y1, p, q, wallMat, NS);
        };
        for (const d of ds) {
          put(a, d.a, F, top);
          put(d.a, d.b, d.y1, top);
          a = d.b;
        }
        put(a, a1, F, top);
        return o;
      };
      wall('N', Z, x0 - T, x1 + T, [z0 - T, z0]);
      wall('S', v3(0, 0, -1), x0 - T, x1 + T, [z1, z1 + T]);
      wall('W', X, z0, z1, [x0 - T, x0]);
      wall('E', v3(-1, 0, 0), z0, z1, [x1, x1 + T]);
      const rf = O(`${nm} Roof`, 'deco');
      B(rf, x0 - T, x1 + T, top, top + 0.6, z0 - T, z1 + T, roofMat, NS);
      if (opts.floor) B(rf, x0, x1, F + 0.02, F + 0.04, z0, z1, opts.floor, { noCollide: true, decal: 2 });
      return rf;
    };
    // a short corridor from the drum to a district's door: two walls and a ceiling (along z or along x)
    const corridor = (nm, alongZ, a0, a1, b0, b1) => {
      const o = O(nm, 'deco');
      if (alongZ) {
        // walls at x = a0 and a1, from z b0 to b1 (b0, b1 may run into the drum's wall)
        B(o, a0 - 0.4, a0, F, DOOR + 0.4, b0, b1, 'impWall', NS);
        B(o, a1, a1 + 0.4, F, DOOR + 0.4, b0, b1, 'impWall', NS);
        B(o, a0 - 0.4, a1 + 0.4, DOOR, DOOR + 0.4, b0, b1, 'impShell', NS);
      } else {
        B(o, b0, b1, F, DOOR + 0.4, a0 - 0.4, a0, 'impWall', NS);
        B(o, b0, b1, F, DOOR + 0.4, a1, a1 + 0.4, 'impWall', NS);
        B(o, b0, b1, DOOR, DOOR + 0.4, a0 - 0.4, a1 + 0.4, 'impShell', NS);
      }
      return o;
    };
    // a ring of pipes (a hoop) round c in the plane of u and w
    const hoop = (o, c, u, w, r, tube, mat, n, opts = NS) => {
      for (let k = 0; k < n; k++) {
        const p = a =>
          v3(
            c.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r,
            c.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r,
            c.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r
          );
        pipe(o, p((k / n) * TAU), p(((k + 1) / n) * TAU), tube, mat, opts);
      }
    };
    // a wheel standing in the plane of u and w: rim, spokes, hub; returns the angle between the first two spokes
    const wheel = (o, c, u, w, r, spokes, mat, tube = 0.2, ax = null) => {
      hoop(o, c, u, w, r, tube, mat, Math.max(16, Math.round(r * 8)));
      for (let k = 0; k < spokes; k++) {
        const a = (k / spokes) * TAU;
        pipe(
          o,
          c,
          v3(
            c.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r,
            c.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r,
            c.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r
          ),
          tube * 0.7,
          mat,
          NS
        );
      }
      if (ax)
        pipe(o, v3(c.x - ax.x, c.y - ax.y, c.z - ax.z), v3(c.x + ax.x, c.y + ax.y, c.z + ax.z), Math.max(0.3, r * 0.14), 'impSteel', NS);
      return TAU / spokes / 2;
    };
    const at = (c, u, w, a, r) =>
      v3(
        c.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r,
        c.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r,
        c.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r
      );

    // ---------------------------------------------------------------- the podium: solid from the ground to the floor, less the Underworks
    {
      const pod = O('Podium', 'deco');
      const SQ = RW + 0.01;
      slab(pod, W0, W1, 0, F, Z0, Z1, [[-SQ, SQ, -SQ, SQ], TUN_N, SLAG, TUN_W, PUMP, TUN_E, TUN_O], 'impConcrete', NS);
      // the corners of that square outside the drum, filled to the floor (less the tunnels)
      ring(pod, 0, 0, RW, RW * 1.42, 0, F - 0.02, 'impConcrete', tunnelsDrum(RW * 1.2), 48);
      const cap = O('Underworks Ceiling', 'deco');
      B(cap, TUN_N[0], TUN_N[1], UH, F, TUN_N[2], -ux(RW, 2), 'impConcrete', NS);
      slab(cap, SLAG[0], SLAG[1], UH, F, SLAG[2], SLAG[3], [CHUTE], 'impConcrete', NS);
      B(cap, TUN_W[0], TUN_W[1], UH, F, TUN_W[2], TUN_W[3], 'impConcrete', NS);
      slab(cap, PUMP[0], PUMP[1], UH, F, PUMP[2], PUMP[3], [SHAFT], 'impConcrete', NS);
      slab(cap, ux(RW, 1.5), TUN_E[1], UH, F, TUN_E[2], TUN_E[3], [HOLE_E], 'impConcrete', NS);
      slab(cap, TUN_O[0], -ux(RW, 1.5), UH, F, TUN_O[2], TUN_O[3], [HOLE_O], 'impConcrete', NS);
    }

    // ---------------------------------------------------------------- the Grand Atrium: a round drum 26 m across, the Gyre in the middle
    const NORTH = Math.PI / 2;
    {
      const drum = O('Atrium Drum', 'wall', { tall: ROOF });
      ring(drum, 0, 0, RA, RW, 0, ROOF, 'impWall', [...doorsDrum, ...tunnelsDrum(RM)], 72);
      ring(drum, 0, 0, RA - 0.12, RA, F, F + 0.3, 'impTrim', doorsDrum, 72, { noCollide: true });
      // the districts' names over their doorways, inside the drum
      for (const [t, m] of [
        [NORTH, 'impSignFoundry'],
        [0, 'impSignMachine'],
        [Math.PI, 'impSignOver'],
        [tOf(-7.5, ux(RM, 7.5)), 'impSignHouse'],
        [tOf(7.5, ux(RM, 7.5)), 'impSignToys']
      ]) {
        const sg = O('District Sign', 'deco');
        sign(sg, m, P(12.6 * Math.cos(t), DOOR + 1.3, -12.6 * Math.sin(t)), 5.2, 0.8, t - Math.PI / 2);
      }
      // the roof with its oculus, and two ribs across the oculus
      const roof = O('Atrium Roof', 'deco');
      ring(roof, 0, 0, 5, RW + 0.4, ROOF, ROOF + 0.8, 'impShell', [], 48);
      ring(roof, 0, 0, 4.85, 5, ROOF - 0.3, ROOF + 1, 'impTrim', [], 40);
      for (const [a, b, nm] of [
        [P(-5.1, 0, 0), P(5.1, 0, 0), 'Oculus Rib East-West'],
        [P(0, 0, -5.1), P(0, 0, 5.1), 'Oculus Rib North-South']
      ]) {
        const o = OU(nm, a, b, ROOF - 0.25, ROOF + 0.25);
        const along = a.x !== b.x;
        B(o, along ? -5.1 : -0.2, along ? 5.1 : 0.2, ROOF - 0.25, ROOF + 0.25, along ? -0.2 : -5.1, along ? 0.2 : 5.1, 'impSteel', NS);
      }
      GAP('Out the Oculus', P(2, ROOF + 0.3, 2), Y, 1.3, 1.3, X);
      // the main floor: a ring round the Well, over the undercroft
      const fl = O('Atrium Floor', 'deco');
      ring(fl, 0, 0, WELL, RA + 0.05, F - 0.5, F, 'impFloor', [], 48);
      ring(fl, 0, 0, WELL, WELL + 0.3, F, F + 0.2, 'impTrim', [], 32);
      sign(fl, 'impSignTitle', P(0, F + 0.02, 7.6), 8, 1.04, 0, -Math.PI / 2, 2);
      sign(fl, 'impSignScale', P(0, F + 0.02, 9.6), 4.4, 0.57, 0, -Math.PI / 2, 2);
      for (let k = 0; k < 12; k++) {
        const a0 = (k / 12) * TAU,
          a1 = ((k + 1) / 12) * TAU,
          r = WELL + 0.15;
        OU('Well Lip', P(r * Math.cos(a0), 0, -r * Math.sin(a0)), P(r * Math.cos(a1), 0, -r * Math.sin(a1)), F - 0.5, F + 0.2);
      }
      // two galleries above the doorways, each a ring with a parapet whose lip is an over/under
      const zEW = -7.2,
        xNS = 6.5,
        landEW = [tOf(ux(GAL, zEW), zEW), tOf(-ux(GAL, zEW), zEW)],
        landNS = [tOf(xNS, -ux(GAL, xNS)), tOf(xNS, ux(GAL, xNS))];
      for (const [L, nm, lands] of [
        [12, 'Lower Gallery', landNS],
        [17, 'Upper Gallery', landEW]
      ]) {
        const g = O(nm, 'deco');
        ring(g, 0, 0, GAL, RA + 0.05, L - 0.4, L, 'impFloor', [], 48);
        ring(
          g,
          0,
          0,
          GAL,
          GAL + 0.15,
          L,
          L + 1.0,
          'impTrim',
          lands.map(t => opening(t, 2.3, GAL, -1, 99)),
          48
        );
        ring(g, 0, 0, GAL - 0.02, GAL + 0.17, L - 0.6, L - 0.4, 'impTrim', [], 48, { noCollide: true });
        for (let k = 0; k < 16; k++) {
          const a0 = (k / 16) * TAU,
            a1 = ((k + 1) / 16) * TAU;
          OU(nm, P(GAL * Math.cos(a0), 0, -GAL * Math.sin(a0)), P(GAL * Math.cos(a1), 0, -GAL * Math.sin(a1)), L - 0.6, L + 1.0);
        }
        lamp(`${nm} Light`, P(0, L + 2.5, 0), 0xffe2b8, 16, 20);
      }
      // two bridges: north-south on the lower gallery, east-west on the upper
      const bridge = (nm, L, a, b) => {
        const o = OU(nm, a, b, L - 0.35, L + 0.9);
        const ew = a.z === b.z;
        const x0 = ew ? a.x : a.x - 1,
          x1 = ew ? b.x : a.x + 1,
          z0 = ew ? a.z - 1 : a.z,
          z1 = ew ? a.z + 1 : b.z;
        B(o, x0, x1, L - 0.35, L, z0, z1, 'impPlate', { noSurvey: true, prio: 1 });
        for (const s of [-0.95, 0.95]) {
          const p0 = ew ? P(a.x, L, a.z + s) : P(a.x + s, L, a.z),
            p1 = ew ? P(b.x, L, a.z + s) : P(a.x + s, L, b.z);
          rail(o, p0, p1, 0.9, 'impYellow', 2);
        }
      };
      bridge('North-South Bridge', 12, P(xNS, 0, -ux(GAL + 0.3, xNS)), P(xNS, 0, ux(GAL + 0.3, xNS)));
      bridge('East-West Bridge', 17, P(-ux(GAL + 0.3, zEW), 0, zEW), P(ux(GAL + 0.3, zEW), 0, zEW));

      // the Gyre: three nested rings hung from the oculus ribs; through the two upright ones, over and under the flat one
      const GC = P(0, 18.3, 0),
        T = 0.18;
      const g1 = O('The Gyre', 'overunder', { round: { c: v3(0, 0, 0), r: 5.5, under: GC.y - T, over: GC.y + T } });
      hoop(g1, GC, X, Z, 5.5, T, 'impBrass', 32);
      const g2 = O('Gyre Ring', 'deco');
      hoop(g2, GC, X, Y, 4, T, 'impBrass', 28);
      const PH = Math.PI / 3,
        NI = v3(Math.cos(PH), 0, Math.sin(PH)),
        WI = v3(-Math.sin(PH), 0, Math.cos(PH));
      hoop(g2, GC, WI, Y, 2.8, T, 'impBrass', 22);
      pipe(g2, P(4 + T, GC.y, 0), P(5.5 - T, GC.y, 0), 0.1, 'impSteel', NS);
      pipe(g2, P(-4 - T, GC.y, 0), P(-5.5 + T, GC.y, 0), 0.1, 'impSteel', NS);
      pipe(g2, P(0, GC.y + 2.8 + T, 0), P(0, GC.y + 4 - T, 0), 0.08, 'impSteel', NS);
      pipe(g2, P(0, GC.y - 2.8 - T, 0), P(0, GC.y - 4 + T, 0), 0.08, 'impSteel', NS);
      for (const [u, w, r] of [
        [X, Z, 5.5],
        [X, Y, 4],
        [WI, Y, 2.8]
      ])
        for (let k = 0; k < 24; k++)
          g2.vis.push({
            shape: 'pipe',
            a: at(GC, u, w, (k / 24) * TAU, r - T),
            b: at(GC, u, w, ((k + 1) / 24) * TAU, r - T),
            r: 0.05,
            mat: 'impGyreGlow',
            glow: true
          });
      GAP('Through the Gyre', GC, Z, 2.5, 2.5, X);
      GAP('Through the Inner Gyre', GC, NI, 1.75, 1.75, WI);
      const cab = O('Gyre Cables', 'deco');
      for (const [x, z] of [
        [5.5, 0],
        [-5.5, 0],
        [0, 5.5],
        [0, -5.5]
      ])
        pipe(cab, P(x, GC.y + T, z), P(x, ROOF, z), 0.04, 'impSteel', NS);
    }

    // ---------------------------------------------------------------- the undercroft: under the atrium floor, round the Well's sump
    {
      const u = O('Undercroft', 'deco');
      ring(u, 0, 0, WELL - 0.8, WELL - 0.4, 0, 0.5, 'impConcrete', [], 32);
      u.vis.push({ shape: 'disc', c: P(0, 0.27, 0), r: WELL - 0.82, th: 0.03, mat: 'impWater' });
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU + TAU / 16,
          x = 8.5 * Math.cos(a),
          z = -8.5 * Math.sin(a);
        const c = O('Undercroft Column', 'pole');
        pipe(c, P(x, 0, z), P(x, F - 0.5, z), 0.22, 'impConcrete');
      }
      lamp('Undercroft Light', P(0, 2.6, 7), 0x9fc6d8, 10, 14);
      sign(u, 'impSignUnder', P(0, 2.4, ux(RA, 1.7) - 0.02), 3.4, 0.5, Math.PI);
    }

    // ---------------------------------------------------------------- the corridors from the drum to the districts
    corridor('Foundry Passage', true, -4, 4, FD[3], -ux(RM, 4.4));
    corridor('Machine Passage', false, -4, 4, ux(RM, 4.4), MD[0]);
    corridor('Overgrowth Passage', false, -4, 4, OD[1], -ux(RM, 4.4));
    corridor('House Passage', true, -10, -5, ux(RM, 10.4), HD[2]);
    corridor('Toy Passage', true, 5, 10, ux(RM, 10.4), TD[2]);
    {
      const pb = OU('Portal Beam', P(-4, 0, -15.2), P(4, 0, -15.2), DOOR - 0.8, DOOR);
      B(pb, -4, 4, DOOR - 0.8, DOOR, -15.6, -14.8, 'impRed', NS);
      // the outside of the facility between the district blocks: the podium's top, swept concrete
      const yd = O('Podium Top', 'deco');
      B(yd, W0, W1, F, F + 0.02, Z0, Z1, 'impYardFloor', { noCollide: true, decal: 1 });
    }

    // ---------------------------------------------------------------- the Foundry: 44 x 36 m, 12 m to the trusses
    {
      const [x0, x1, z0, z1, top] = FD;
      const rf = room('Foundry', FD, 'brick', 'impShell', [{ side: 'S', a: -4, b: 4, y1: DOOR }], { floor: 'impPlate' });
      for (let x = -21; x <= 21; x += 6) B(rf, x - 0.2, x + 0.2, top - 1, top, z0, z1, 'impRed', NS);
      for (let x = -18; x <= 18; x += 6) B(rf, x - 2, x + 2, top - 4, top - 1.6, z0, z0 + 0.02, 'impWindow', { noCollide: true, decal: 1 });
      // crane runways on columns along z -48 and -22, the crane bridge on them
      const RY = F + 7,
        cols = [-18.5, -12, -5.5, 5.5, 12, 18.5];
      for (const z of [-48, -22]) {
        for (const x of cols) {
          const c = O('Crane Column', 'pole');
          pipe(c, P(x, F, z), P(x, RY, z), 0.22, 'impRed');
        }
        const xs = [x0, ...cols, x1];
        for (let i = 0; i + 1 < xs.length; i++) {
          const g = OU('Crane Runway', P(xs[i], 0, z), P(xs[i + 1], 0, z), RY, RY + 0.6);
          B(g, xs[i], xs[i + 1], RY, RY + 0.6, z - 0.3, z + 0.3, 'impYellow', NS);
        }
      }
      {
        const CX = 8,
          CZ = -35;
        const br = OU('Crane Bridge', P(CX, 0, -48.3), P(CX, 0, -21.7), RY + 0.6, RY + 1.4);
        B(br, CX - 1, CX - 0.4, RY + 0.6, RY + 1.4, -48.6, -21.4, 'impYellow', NS);
        B(br, CX + 0.4, CX + 1, RY + 0.6, RY + 1.4, -48.6, -21.4, 'impYellow', NS);
        for (const z of [-48.6, -21.4]) B(br, CX - 1.4, CX + 1.4, RY + 0.6, RY + 1.2, z - 0.6, z + 0.6, 'impYellow', NS);
        const tr = O('Crane Trolley', 'deco');
        B(tr, CX - 1.2, CX + 1.2, RY + 1.4, RY + 2.2, CZ - 1.4, CZ + 1.4, 'impYellow', NS);
        B(tr, CX - 0.4, CX + 0.4, RY + 0.1, RY + 0.6, CZ - 0.4, CZ + 0.4, 'impSteel', NS);
        const LY0 = F + 3.6,
          LY1 = F + 5.6,
          LR = 1.5;
        const rope = O('Hoist Rope', 'pole');
        pipe(rope, P(CX, LY1 + 1.4, CZ), P(CX, RY + 0.1, CZ), 0.06, 'impSteel');
        const la = O('Ladle', 'overunder', { round: { c: v3(CX, 0, CZ), r: LR, under: LY0, over: LY1 + 0.1 } });
        for (const a of [0, Math.PI / 4, Math.PI / 2, (3 * Math.PI) / 4])
          box(la, P(CX, (LY0 + LY1) / 2, CZ), v3(LR * 0.92, (LY1 - LY0) / 2, LR * 0.38), 'impRed', a, 0, 0, {
            noSurvey: true,
            noDraw: true
          });
        la.vis.push({ shape: 'pipe', a: P(CX, LY0, CZ), b: P(CX, LY1, CZ), r: LR, mat: 'impLadle' });
        la.vis.push({ shape: 'pipe', a: P(CX, LY1 - 0.2, CZ), b: P(CX, LY1, CZ), r: LR + 0.12, mat: 'impRed' });
        la.vis.push({ shape: 'disc', c: P(CX, LY1 + 0.06, CZ), r: LR - 0.1, th: 0.02, mat: 'impMolten', glow: true });
        pipe(la, P(CX - LR - 0.15, LY1 - 0.5, CZ), P(CX, LY1 + 1.4, CZ), 0.07, 'impSteel', NS);
        pipe(la, P(CX + LR + 0.15, LY1 - 0.5, CZ), P(CX, LY1 + 1.4, CZ), 0.07, 'impSteel', NS);
        lamp('Ladle Glow', P(CX, LY1 + 1, CZ), 0xff7a2a, 12, 12);
      }
      // the Crucible: a hollow brick tower, molten at the bottom; in by the tap hole, out of the top
      {
        const CX = -11,
          CZ = -36,
          R0 = 2.6,
          R1 = 3.1,
          TOP = F + 9;
        const tap = opening(-NORTH, 2.2, R1, F, F + 2.2);
        const cr = O('The Crucible', 'building', { tall: TOP - F });
        ring(cr, CX, CZ, R0, R1, F, TOP, 'impKiln', [tap], 36);
        ring(cr, CX, CZ, R1, R1 + 0.2, TOP - 0.6, TOP, 'impRed', [], 36);
        cr.vis.push({ shape: 'disc', c: P(CX, F + 0.2, CZ), r: R0 - 0.05, th: 0.03, mat: 'impMolten', glow: true });
        B(cr, CX - 0.5, CX + 0.5, F + 0.02, F + 0.05, CZ + R1, CZ + R1 + 5, 'impMolten', { noCollide: true, glow: true, decal: 2 });
        GAP('Through the Crucible Tap Hole', P(CX, F + 1.1, CZ + (R0 + R1) / 2), Z, 0.7, 1.0, X);
        GAP('Out of the Crucible', P(CX, TOP, CZ), Y, 1.7, 1.7, X);
        lamp('Crucible Glow', P(CX, F + 3, CZ), 0xff6a1a, 16, 14);
      }
      // three conveyors carrying castings east, at 0.8, 1.8 and 2.8 m
      for (const [z, h] of [
        [-28, 0.8],
        [-31, 1.8],
        [-34, 2.8]
      ]) {
        const V = 1.6,
          cx0 = 11,
          cx1 = 21,
          tp = F + h;
        const cv = O('Conveyor', 'deco');
        const bed = B(cv, cx0, cx1, tp - 0.3, tp, z - 0.5, z + 0.5, 'impRubber');
        bed.surf = { e: 0.1, f: 0.9, belt: v3(V, 0, 0) };
        belts.push({ x0: cx0, x1: cx1, z, hw: 0.45, y: tp, v: V });
        for (const s of [-0.56, 0.56]) B(cv, cx0, cx1, tp - 0.38, tp + 0.1, z + s - 0.06, z + s + 0.06, 'impSteel', NS);
        for (let x = cx0 + 1; x < cx1; x += 3)
          for (const s of [-0.5, 0.5]) pipe(cv, P(x, F, z + s), P(x, tp - 0.38, z + s), 0.05, 'impSteel', NS);
        if (h < 1) GAP('Under the Conveyor', P(16.5, F + 0.21, z), Z, 1.3, 0.15, X);
      }
      // catwalks 6 m up: along the north wall and the east wall
      const CW = F + 6;
      {
        const n = O('North Catwalk', 'deco');
        B(n, x0, x1, CW - 0.2, CW, z0, z0 + 2, 'impGrate');
        rail(n, P(x0, CW, z0 + 2), P(x1 - 2, CW, z0 + 2), 1.0, 'impYellow', 2.5);
        for (let x = x0 + 1; x < x1; x += 7) pipe(n, P(x, CW, z0 + 1.8), P(x, top - 1, z0 + 1.8), 0.04, 'impSteel', NS);
        const e = O('East Catwalk', 'deco');
        B(e, x1 - 2, x1, CW - 0.2, CW, z0 + 2, z1, 'impGrate');
        rail(e, P(x1 - 2, CW, z0 + 2), P(x1 - 2, CW, z1), 1.0, 'impYellow', 2.5);
        for (let z = z0 + 4; z < z1; z += 7) pipe(e, P(x1 - 1.8, CW, z), P(x1 - 1.8, top - 1, z), 0.04, 'impSteel', NS);
      }
      // the pipe rack along the west wall
      {
        for (const z of [-30, -26, -22]) {
          const fr = O('Pipe Rack Frame', 'deco');
          for (const x of [-21.4, -17.6]) pipe(fr, P(x, F, z), P(x, F + 5, z), 0.12, 'impRed', NS);
          B(fr, -21.5, -17.5, F + 4.8, F + 5, z - 0.12, z + 0.12, 'impRed', NS);
          B(fr, -21.5, -17.5, F + 2.8, F + 3, z - 0.12, z + 0.12, 'impRed', NS);
        }
        for (const [x, y, r, m] of [
          [-20.8, F + 3.25, 0.25, 'rust'],
          [-19.5, F + 3.35, 0.35, 'impSteel'],
          [-18.2, F + 3.25, 0.25, 'impGreen'],
          [-20.2, F + 5.3, 0.3, 'rust'],
          [-18.6, F + 5.25, 0.25, 'impSteel']
        ]) {
          const p = O('Steam Pipe', 'deco');
          pipe(p, P(x, y, -31), P(x, y, -17), r, m);
        }
        GAP('Through the Pipe Rack', P(-19.5, F + 1.4, -24), X, 1.8, 1.3, Z);
      }
      // the scaffold tower: four decks, a hatch in the top one
      {
        const sx0 = 15,
          sx1 = 19,
          sz0 = -44,
          sz1 = -40,
          lv = [F + 2, F + 4, F + 6, F + 8];
        const sc = O('Scaffold', 'deco');
        for (const x of [sx0, sx1]) for (const z of [sz0, sz1]) pipe(sc, P(x, F, z), P(x, lv[3] + 1, z), 0.05, 'galv', NS);
        for (const y of lv) {
          for (const z of [sz0, sz1]) pipe(sc, P(sx0, y + 0.9, z), P(sx1, y + 0.9, z), 0.04, 'galv', NS);
          for (const x of [sx0, sx1]) pipe(sc, P(x, y + 0.9, sz0), P(x, y + 0.9, sz1), 0.04, 'galv', NS);
        }
        lv.forEach((y, i) => {
          const d = O(`Scaffold Deck ${i + 1}`, 'deco');
          if (i < 3) B(d, sx0, sx1, y - 0.08, y, sz0, sz1, 'rampWood');
          else slab(d, sx0, sx1, y - 0.08, y, sz0, sz1, [[16.6, 17.4, -42.4, -41.6]], 'rampWood');
          if (i > 0) {
            GAP('Through the Scaffold', P(17, (lv[i - 1] + y) / 2, -42), Z, 1.85, 0.75, X);
            GAP('Through the Scaffold', P(17, (lv[i - 1] + y) / 2, -42), X, 1.85, 0.75, Z);
          }
        });
        GAP('Through the Scaffold Hatch', P(17, lv[3] - 0.04, -42), Y, 0.34, 0.34, X);
      }
      // the mould yard: a brick mould and a chair leg cast at 7.2x (for the house next door)
      {
        const mo = O('Brick Mould', 'deco');
        const mx0 = -18,
          mx1 = -11,
          mz0 = -51.5,
          mz1 = -47.5,
          h = F + 1.8;
        B(mo, mx0, mx1, F, F + 0.2, mz0, mz1, 'impSteel', NS);
        B(mo, mx0, mx1, F, h, mz0, mz0 + 0.25, 'impSteel', NS);
        B(mo, mx0, mx1, F, h, mz1 - 0.25, mz1, 'impSteel', NS);
        B(mo, mx0, mx0 + 0.25, F, h, mz0 + 0.25, mz1 - 0.25, 'impSteel', NS);
        B(mo, mx1 - 0.25, mx1, F, h, mz0 + 0.25, mz1 - 0.25, 'impSteel', NS);
        const leg = O('Chair Leg Casting', 'overunder', {
          obstacle: { a: P(-20, 0, -44), b: P(-5, 0, -44), under: F + 1.7, over: F + 2.65 }
        });
        for (const x of [-17, -8]) {
          pipe(leg, P(x - 0.9, F, -44), P(x, F + 1.75, -44), 0.1, 'impSteel', NS);
          pipe(leg, P(x + 0.9, F, -44), P(x, F + 1.75, -44), 0.1, 'impSteel', NS);
        }
        pipe(leg, P(-20, F + 2.2, -44), P(-5, F + 2.2, -44), 0.42, 'hOak');
      }
      // the slag chute and the maintenance shaft: holes in the floor down into the Underworks, railed round
      for (const [nm, hh, lab] of [
        ['Down the Slag Chute', CHUTE, 'impSignSlag'],
        ['Down the Maintenance Shaft', SHAFT, 'impSignShaft']
      ]) {
        const o = O(nm.replace('Down the ', ''), 'deco');
        const [a, b, c, d] = hh;
        rail(o, P(a - 0.3, F, c - 0.3), P(b + 0.3, F, c - 0.3), 1.0);
        rail(o, P(b + 0.3, F, c - 0.3), P(b + 0.3, F, d + 0.3), 1.0);
        rail(o, P(a - 0.3, F, c - 0.3), P(a - 0.3, F, d + 0.3), 1.0);
        B(o, a - 0.3, b + 0.3, F + 0.02, F + 0.04, c - 0.3, c, 'hazard', { noCollide: true, decal: 2 });
        sign(o, lab, P((a + b) / 2, F + 0.75, c - 0.33), 2.6, 0.4, Math.PI);
        GAP(nm, P((a + b) / 2, F - 0.4, (c + d) / 2), Y, (b - a) / 2 - 0.1, (d - c) / 2 - 0.1, X);
      }
      for (const [x, z] of [
        [-8, -26],
        [12, -46]
      ])
        lamp('High-bay Light', P(x, top - 1.5, z), 0xffe6c4, 26, 30);
      const hb = O('High-bay Lamps', 'deco');
      for (const x of [-15, -3, 3, 15])
        for (const z of [-44, -32, -22])
          hb.vis.push({ shape: 'pipe', a: P(x, top - 1.4, z), b: P(x, top - 1, z), r: 0.45, mat: 'impLamp', cone: true, glow: true });
    }

    // ---------------------------------------------------------------- the Underworks: tunnels, the slag chamber, the pump hall
    {
      const uw = O('Underworks', 'deco');
      for (let z = -15; z > -35; z -= 5) B(uw, -0.25, 0.25, UH - 0.06, UH - 0.02, z - 1, z + 1, 'impLamp', { noCollide: true, glow: true });
      for (let x = -6; x > -17; x -= 5) B(uw, x - 1, x + 1, UH - 0.06, UH - 0.02, -39.9, -39.6, 'impLamp', { noCollide: true, glow: true });
      for (const sx of [1, -1])
        for (let k = 0; k < 2; k++) {
          const x = sx * (15 + k * 4.5);
          B(uw, x - 1, x + 1, UH - 0.06, UH - 0.02, -0.25, 0.25, 'impLamp', { noCollide: true, glow: true });
        }
      B(uw, -0.4, 0.4, 0, 0.03, -35.5, -ux(RA, 2), 'impWater', { noCollide: true, decal: 1 });
      lamp('Tunnel Light', P(0, 2.2, -26), 0x9fc6d8, 8, 12);
      const sl = O('Slag Heap', 'deco');
      B(sl, -2.5, 2.5, 0, 0.6, -42.5, -37.5, 'impSlag', NS);
      B(sl, -1.6, 1.6, 0.6, 1.1, -41.6, -38.4, 'impSlag', NS);
      B(sl, -1, 1, 1.1, 1.2, -41, -39, 'impMolten', { noCollide: true, glow: true });
      lamp('Slag Glow', P(0, 2.4, -40), 0xff6a1a, 8, 10);
      // the pump hall: a seized impeller 2.8 m across in its volute; fly through its vanes
      const PX = -25,
        PZ = -42,
        PY = 1.6;
      const im = O('Seized Impeller', 'deco');
      const half = wheel(im, P(PX, PY, PZ), Y, Z, 1.4, 6, 'rust', 0.07);
      pipe(im, P(PX - 0.4, PY, PZ), P(PX + 0.4, PY, PZ), 0.25, 'impSteel', NS);
      pipe(im, P(PX + 0.4, PY, PZ), P(-20.8, PY, PZ), 0.12, 'impSteel', NS);
      B(im, -20.8, -18.6, 0, PY + 0.6, PZ - 0.9, PZ + 0.9, 'impGreen', NS);
      GAP('Through the Seized Impeller', at(P(PX, PY, PZ), Y, Z, half, 0.85), X, 0.2, 0.2, Z);
      const pu = O('Pump Hall', 'deco');
      for (const z of [-45.7, -32.3]) pipe(pu, P(-27.6, 2.5, z), P(-17.4, 2.5, z), 0.3, 'rust');
      sign(pu, 'impSignPump', P(-17.02, 2.4, -36), 3.2, 0.48, -Math.PI / 2, 0, 1);
      lamp('Pump Hall Light', P(-23, 2.6, -36), 0xb8e0d0, 10, 14);
      for (const x of [-19.2, -17.8]) pipe(pu, P(x, 0, -37.2), P(x, F, -37.2), 0.03, 'impSteel', NS);
      for (let y = 0.4; y < F; y += 0.35) pipe(pu, P(-19.2, y, -37.2), P(-17.8, y, -37.2), 0.02, 'impSteel', { noCollide: true });
    }

    // ---------------------------------------------------------------- the Machine: gears, pistons, a line shaft, a flywheel
    {
      const [x0, x1, z0, z1, top] = MD;
      room('Machine', MD, 'impWall', 'impShell', [{ side: 'W', a: -4, b: 4, y1: DOOR }], { floor: 'impPlate' });
      // two meshing gears standing across the room (fly through them north-south)
      const GY = F + 4.6,
        GZ = -9;
      for (const [nm, gx, ph] of [
        ['Drive Gear', 27, 0],
        ['Idler Gear', 35.6, Math.PI / 16]
      ]) {
        const g = O(nm, 'deco');
        const half = wheel(g, P(gx, GY, GZ), X, Y, 4, 6, 'impBrass', 0.24, v3(0, 0, 0.6));
        for (let k = 0; k < 16; k++) {
          const a = ph + (k / 16) * TAU;
          pipe(g, at(P(gx, GY, GZ), X, Y, a, 4.05), at(P(gx, GY, GZ), X, Y, a, 4.45), 0.2, 'impBrass', NS);
        }
        pipe(g, P(gx, GY, GZ - 0.6), P(gx, GY, z0), 0.25, 'impSteel', NS); // the axle into the north wall
        GAP(`Through the ${nm}`, at(P(gx, GY, GZ), X, Y, half, 2.2), Z, 0.55, 0.55, X);
      }
      // the gear stand: a low plinth under them
      const st = O('Gear Plinth', 'deco');
      B(st, 22.5, 40, F, F + 0.4, GZ - 1.2, GZ + 1.2, 'impConcrete', NS);
      // four pistons under a crosshead
      const PZ = 8;
      for (const x of [24, 30, 36, 42]) {
        const p = O('Piston', 'deco');
        pipe(p, P(x, F, PZ), P(x, F + 2.5, PZ), 0.9, 'impGreen', NS);
        pipe(p, P(x, F + 3.4, PZ), P(x, F + 6.2, PZ), 0.25, 'impSteel', NS);
      }
      const ch = OU('Piston Crosshead', P(22, 0, PZ), P(44, 0, PZ), F + 6.2, F + 6.8);
      B(ch, 22, 44, F + 6.2, F + 6.8, PZ - 0.4, PZ + 0.4, 'impRed', NS);
      for (const x of [27, 33, 39]) {
        GAP('Between the Pistons', P(x, F + 1.7, PZ), Z, 1.9, 1.55, X);
        GAP('Over the Pistons', P(x, F + 4.85, PZ), Z, 2.55, 1.0, X);
      }
      // the line shaft along the room, 8 m up, belts down to the drive gear's hub
      const SY = F + 8;
      const sh = OU('Line Shaft', P(18, 0, 0), P(48, 0, 0), SY - 0.25, SY + 0.25);
      pipe(sh, P(18, SY, 0), P(48, SY, 0), 0.2, 'impSteel', NS);
      for (const x of [19, 31, 47]) {
        pipe(sh, P(x, SY, 0), P(x, top, 0), 0.08, 'impSteel', NS);
        B(sh, x - 0.3, x + 0.3, SY - 0.3, SY + 0.4, -0.4, 0.4, 'impRed', NS);
      }
      const pul = O('Shaft Pulley', 'deco');
      wheel(pul, P(27, SY, 0), Y, Z, 0.9, 4, 'impBrass', 0.12);
      pipe(pul, P(27, SY + 0.9, 0), P(27, GY + 0.6, GZ), 0.05, 'impRubber', NS);
      pipe(pul, P(27, SY - 0.9, 0), P(27, GY - 0.6, GZ), 0.05, 'impRubber', NS);
      // the flywheel at the east end (fly through it east-west)
      const fw = O('Flywheel', 'deco');
      const fh = wheel(fw, P(46.5, F + 3.4, 0), Y, Z, 3, 6, 'impRed', 0.22, v3(0.5, 0, 0));
      pipe(fw, P(47, F + 3.4, 0), P(x1, F + 3.4, 0), 0.25, 'impSteel', NS);
      GAP('Through the Flywheel', at(P(46.5, F + 3.4, 0), Y, Z, fh, 1.65), X, 0.42, 0.42, Z);
      // the way up from the tunnel: a grate hole, railed on three sides
      {
        const [a, b, c, d] = HOLE_E;
        const o = O('Machine Grate', 'deco');
        rail(o, P(b + 0.3, F, c - 0.3), P(b + 0.3, F, d + 0.3), 1.0);
        rail(o, P(a - 0.3, F, c - 0.3), P(b + 0.3, F, c - 0.3), 1.0);
        rail(o, P(a - 0.3, F, d + 0.3), P(b + 0.3, F, d + 0.3), 1.0);
        GAP('Up into the Machine', P((a + b) / 2, F - 0.4, (c + d) / 2), Y, (b - a) / 2 - 0.1, (d - c) / 2 - 0.1, X);
      }
      lamp('Machine Light', P(33, top - 1.5, -2), 0xd8f0ff, 22, 26);
      lamp('Machine Light', P(30, F + 3, 12), 0x9fffb0, 10, 12);
    }

    // ---------------------------------------------------------------- the Overgrowth: a greenhouse gone wild round an old tree
    {
      const [x0, x1, z0, z1, top] = OD;
      room('Overgrowth', OD, 'impGreen', 'glass', [{ side: 'E', a: -4, b: 4, y1: DOOR }], { floor: 'hGrass' });
      const rf = O('Greenhouse Rafters', 'deco');
      for (let x = x0 + 2; x < x1; x += 4) B(rf, x - 0.1, x + 0.1, top - 0.5, top, z0, z1, 'impGreen', NS);
      // the old tree in the middle: a trunk, four limbs, a crown of leaves
      const TX = -34,
        TZ = 0;
      const tr = O('Old Tree', 'deco');
      pipe(tr, P(TX, F, TZ), P(TX, F + 9, TZ), 0.9, 'bark');
      for (const [dx, dz, y0, y1] of [
        [5, 0, F + 4.5, F + 6.5],
        [-4, 3, F + 5.5, F + 7.5],
        [-2, -5, F + 6, F + 8],
        [3, 5, F + 7, F + 8.5]
      ]) {
        pipe(tr, P(TX, y0, TZ), P(TX + dx, y1, TZ + dz), 0.32, 'bark', NS);
        ball(tr, P(TX + dx, y1 + 1.2, TZ + dz), 1.8, 'mapleLeaf', { leafSolid: true });
      }
      ball(tr, P(TX, F + 10.4, TZ), 2.6, 'mapleLeaf', { leafSolid: true });
      // a low limb the whole way across the west half: an over/under
      const lb = OU('Old Tree Limb', P(TX, 0, -10), P(TX, 0, 10), F + 2.6, F + 3.4);
      pipe(lb, P(TX, F + 3, -10), P(TX, F + 3, 10), 0.4, 'bark', NS);
      for (const z of [-10, 10]) pipe(lb, P(TX, F, z), P(TX, F + 3, z), 0.45, 'bark', NS);
      // the fallen log, on two stumps
      const lg = OU('Fallen Log', P(-45, 0, -9), P(-45, 0, 3), F + 1.4, F + 3.1);
      pipe(lg, P(-45, F + 2.25, -9), P(-45, F + 2.25, 3), 0.85, 'bark', NS);
      for (const z of [-7.5, 1.5]) B(lg, -46, -44, F, F + 1.4, z - 0.9, z + 0.9, 'impConcrete', NS);
      GAP('Under the Fallen Log', P(-45, F + 0.7, -3), X, 3.3, 0.55, Z);
      // the root arch near the door
      const ra = O('Root Arch', 'deco');
      for (let k = 0; k < 10; k++) {
        const a0 = (k / 10) * Math.PI,
          a1 = ((k + 1) / 10) * Math.PI;
        pipe(
          ra,
          P(-25, F + 2.5 * Math.sin(a0), 8.5 + 2.5 * Math.cos(a0)),
          P(-25, F + 2.5 * Math.sin(a1), 8.5 + 2.5 * Math.cos(a1)),
          0.3,
          'bark',
          NS
        );
      }
      GAP('Under the Root Arch', P(-25, F + 0.9, 8.5), X, 1.2, 0.85, Z);
      // two pergolas along the long walls, posts every 4 m, vines hanging off them
      for (const pz of [-12, 12]) {
        const pg = OU('Pergola Beam', P(-48, 0, pz), P(-20, 0, pz), F + 4.4, F + 4.8);
        B(pg, -48, -20, F + 4.4, F + 4.8, pz - 0.15, pz + 0.15, 'hOakDark', NS);
        for (let x = -48; x <= -20; x += 4) {
          const po = O('Pergola Post', 'pole');
          pipe(po, P(x, F, pz), P(x, F + 4.4, pz), 0.12, 'hOakDark');
          if (x < -20) GAP('Through the Pergola', P(x + 2, F + 2.2, pz), Z, 1.8, 2.1, X);
        }
      }
      for (const [x, z, y] of [
        [-40, -6, F + 6],
        [-28, -7, F + 4],
        [-29, 6, F + 5],
        [-41, 7, F + 3.5],
        [-21, 13.5, F + 7],
        [-47, -14, F + 6.5]
      ]) {
        const v = O('Hanging Vine', 'pole');
        pipe(v, P(x, top, z), P(x, y, z), 0.1, 'impGreen');
        ball(v, P(x, y, z), 0.45, 'cedarLeaf', { leafSolid: true });
      }
      // bushes in planters along the walls
      const pl = O('Planter', 'deco');
      for (const [x, z] of [
        [-48, 14],
        [-48, -14],
        [-18.5, -14],
        [-18.5, 14],
        [-40, 14.5],
        [-28, -14.5]
      ]) {
        B(pl, x - 1, x + 1, F, F + 0.8, z - 1, z + 1, 'impConcrete', NS);
        ball(pl, P(x, F + 1.4, z), 1.0, 'cedarLeaf', { leafSolid: true });
      }
      // the way up from the tunnel, ringed with roots
      {
        const [a, b, c, d] = HOLE_O;
        const o = O('Root Hole', 'deco');
        for (const [p, q] of [
          [P(a - 0.3, F + 0.25, c - 0.3), P(b + 0.3, F + 0.25, c - 0.3)],
          [P(a - 0.3, F + 0.25, d + 0.3), P(b + 0.3, F + 0.25, d + 0.3)],
          [P(a - 0.3, F + 0.25, c - 0.3), P(a - 0.3, F + 0.25, d + 0.3)]
        ])
          pipe(o, p, q, 0.22, 'bark', NS);
        GAP('Up through the Roots', P((a + b) / 2, F - 0.4, (c + d) / 2), Y, (b - a) / 2 - 0.1, (d - c) / 2 - 0.1, X);
      }
      lamp('Grow Light', P(-30, top - 1.5, -6), 0xf0d8ff, 20, 24);
      lamp('Grow Light', P(-42, top - 1.5, 6), 0xffe8c0, 16, 20);
    }

    // ---------------------------------------------------------------- the Giants' House: one kitchen corner at 7.2x, a film set
    {
      const G = 7.2;
      const [x0, x1, z0, z1, top] = HD;
      room("Giants' House", HD, 'hPaint', 'hCeiling', [{ side: 'N', a: -10, b: -5, y1: DOOR }], { floor: 'hOakLight' });
      // the kitchen table (1.2 x 0.8 m, 0.75 high) and two chairs
      const TXc = -24,
        TZc = 29;
      const tb = OU('Kitchen Table', P(TXc - 4.3, 0, TZc), P(TXc + 4.3, 0, TZc), F + 0.72 * G, F + 0.75 * G);
      B(tb, TXc - 4.3, TXc + 4.3, F + 0.72 * G, F + 0.75 * G, TZc - 2.9, TZc + 2.9, 'hOak', NS);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          B(tb, TXc + sx * 3.9 - 0.18, TXc + sx * 3.9 + 0.18, F, F + 0.72 * G, TZc + sz * 2.5 - 0.18, TZc + sz * 2.5 + 0.18, 'hOak', NS);
      // on it: a cereal box standing and a mug
      const ce = O('Cereal Box', 'deco');
      B(ce, TXc + 1, TXc + 2.44, F + 0.75 * G, F + 0.75 * G + 2.16, TZc - 1.6, TZc - 1.1, 'hToyRed', NS);
      const mg = O('Mug', 'deco');
      pipe(mg, P(TXc - 2, F + 0.75 * G, TZc + 1), P(TXc - 2, F + 0.75 * G + 0.72, TZc + 1), 0.29, 'hWhitePlastic', NS);
      const chair = (nm, cx, cz, back) => {
        const S = 1.5,
          sy = F + 0.45 * G,
          o = OU(nm, P(cx - S, 0, cz), P(cx + S, 0, cz), sy - 0.22, sy);
        B(o, cx - S, cx + S, sy - 0.22, sy, cz - S, cz + S, 'hOakDark', NS);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            B(
              o,
              cx + sx * (S - 0.2) - 0.14,
              cx + sx * (S - 0.2) + 0.14,
              F,
              sy - 0.22,
              cz + sz * (S - 0.2) - 0.14,
              cz + sz * (S - 0.2) + 0.14,
              'hOakDark',
              NS
            );
        // the back: three slats and a top rail along z at x = back
        const bx = cx + back * (S - 0.15);
        for (const dz of [-1.2, 0, 1.2]) pipe(o, P(bx, sy, cz + dz), P(bx, F + 0.9 * G - 0.3, cz + dz), 0.1, 'hOakDark', NS);
        B(o, bx - 0.12, bx + 0.12, F + 0.9 * G - 0.4, F + 0.9 * G, cz - S, cz + S, 'hOakDark', NS);
        for (const dz of [-0.6, 0.6]) GAP('Through the Chair Back', P(bx, (sy + F + 0.9 * G - 0.4) / 2, cz + dz), X, 0.4, 0.75, Z);
      };
      chair('Kitchen Chair', TXc - 6.2, TZc, -1);
      chair('Kitchen Chair', TXc + 6.2, TZc + 1, 1);
      // the counter along the south wall: carcass on a toe kick, an open cupboard, the worktop
      const CZf = z1 - 0.6 * G, // the carcass front, z 41.7
        KY = F + 0.1 * G, // the top of the kick, 0.72 up
        WY = F + 0.86 * G; // the worktop's underside
      const ct = O('Counter', 'deco');
      B(ct, x0, -14, WY, WY + 0.3, CZf - 0.4, z1, 'hTile', NS);
      B(ct, x0, -14, KY, KY + 0.18, CZf, z1, 'hWhitePlastic', NS); // the carcass bottom
      B(ct, x0, -22.2, KY + 0.18, WY, CZf, z1, 'hWhitePlastic', NS);
      B(ct, -16.8, -14, KY + 0.18, WY, CZf, z1, 'hWhitePlastic', NS);
      // the open cupboard bay x -22.2..-16.8: sides, back, a shelf, the door swung open
      B(ct, -22.2, -22, KY + 0.18, WY, CZf, z1, 'hWhitePlastic', NS);
      B(ct, -17, -16.8, KY + 0.18, WY, CZf, z1, 'hWhitePlastic', NS);
      B(ct, -22, -17, F + 3.25, F + 3.45, CZf + 0.2, z1, 'hWhitePlastic', NS);
      B(ct, -22.45, -22.2, KY + 0.25, WY - 0.1, CZf - 5.2, CZf, 'hDoor', NS);
      GAP('Into the Cupboard', P(-19.5, (KY + 0.18 + F + 3.25) / 2, CZf), Z, 2.2, (F + 3.25 - KY - 0.18) / 2 - 0.08, X);
      GAP('Into the Cupboard', P(-19.5, (F + 3.45 + WY) / 2, CZf), Z, 2.2, (WY - F - 3.45) / 2 - 0.08, X);
      // the toe kick: a board 0.5 m in from the carcass front, broken in two places; behind it a tunnel the length of the counter
      const KZ = CZf + 0.5;
      for (const [a, b] of [
        [x0, -35.5],
        [-33.5, -27.5],
        [-25.5, -14]
      ])
        B(ct, a, b, F, KY, KZ, KZ + 0.12, 'hWhitePlastic', NS);
      B(ct, -14.12, -14, F, KY, KZ, z1, 'hWhitePlastic', NS);
      for (const x of [-34.5, -26.5]) GAP('Into the Toe-Kick', P(x, F + 0.36, KZ + 0.06), Z, 0.9, 0.3, X);
      GAP('Toe-Kick Tunnel', P(-30.5, F + 0.36, (KZ + 0.12 + z1) / 2), X, 1.45, 0.3, Z);
      // the fridge in the corner
      const fr = O('Fridge', 'wall', { wallNormal: v3(0, 0, -1), tall: 1.8 * G });
      B(fr, -13.2, -8, F, F + 1.75 * G, z1 - 0.68 * G, z1, 'hFridge', NS);
      // a pendant lamp over the table, a window on the west wall
      const pe = O('Pendant Lamp', 'deco');
      pipe(pe, P(TXc, top, TZc), P(TXc, F + 10.4, TZc), 0.04, 'hBlack', NS);
      pipe(pe, P(TXc, F + 10.4, TZc), P(TXc, F + 9.8, TZc), 1.1, 'hBlackGloss', NS);
      pe.vis.push({ shape: 'disc', c: P(TXc, F + 9.79, TZc), r: 0.9, th: 0.02, mat: 'impLamp', glow: true });
      lamp('Pendant Light', P(TXc, F + 9.2, TZc), 0xffd8a0, 18, 22);
      B(pe, x0, x0 + 0.03, F + 5, F + 11, 26, 34, 'impWindow', { noCollide: true, decal: 1 });
      lamp('House Fill', P(-12, F + 8, 22), 0xffe2c0, 12, 20);
    }

    // ---------------------------------------------------------------- the Toy District: a loop track, block arches, a toy garage
    {
      const [x0, x1, z0, z1, top] = TD;
      room('Toy District', TD, 'hPaintToy', 'hCeiling', [{ side: 'N', a: 5, b: 10, y1: DOOR }], { floor: 'hCarpetToy' });
      // the loop: a vertical loop of track with a run-in and a run-out
      const LC = P(21, F + 3.4, 31);
      const lp = O('Loop Track', 'deco');
      hoop(lp, LC, X, Y, 3, 0.3, 'hToyRed', 28);
      B(lp, 12, 20, F, F + 0.15, 30.2, 31.8, 'hToyRed', NS);
      B(lp, 22, 32, F, F + 0.15, 30.2, 31.8, 'hToyRed', NS);
      GAP('Through the Loop', LC, Z, 1.85, 1.85, X);
      // block arches and towers (2 m toy blocks)
      const blk = (o, x, y, z, w, h, d, m) => B(o, x - w, x + w, y, y + h, z - d, z + d, m, NS);
      for (const [nm, ax, az, m] of [
        ['Block Arch', 11, 23, 'hToyBlue'],
        ['Block Arch', 30, 22, 'hToyGreen']
      ]) {
        const o = O(nm, 'deco');
        blk(o, ax - 2.5, F, az, 1, 3, 1, 'hToyYellow');
        blk(o, ax + 2.5, F, az, 1, 3, 1, 'hToyYellow');
        blk(o, ax, F + 3, az, 3.5, 1.6, 1, m);
        GAP('Through the Block Arch', P(ax, F + 1.5, az), Z, 1.4, 1.35, X);
      }
      const tw = O('Block Tower', 'deco');
      ['hToyRed', 'hToyBlue', 'hToyYellow', 'hToyGreen'].forEach((m, i) => blk(tw, 36 + (i % 2) * 0.4, F + i * 2, 21, 1, 2, 1, m));
      ['hToyGreen', 'hToyRed', 'hToyBlue'].forEach((m, i) => blk(tw, 6 + (i % 2) * 0.5, F + i * 2, 42, 1, 2, 1, m));
      // the toy garage: three decks on corner posts, a ramp up, a helipad on top
      const gx0 = 30,
        gx1 = 38,
        gz0 = 35,
        gz1 = 44;
      for (const [x, z] of [
        [gx0, gz0],
        [gx1, gz0],
        [gx0, gz1],
        [gx1, gz1]
      ]) {
        const po = O('Garage Post', 'pole');
        pipe(po, P(x, F, z), P(x, F + 6.6, z), 0.18, 'hToyYellow');
      }
      [F + 2.2, F + 4.4, F + 6.6].forEach((y, i) => {
        const d = O(`Toy Garage Deck ${i + 1}`, 'deco');
        B(d, gx0, gx1, y - 0.2, y, gz0, gz1, i === 2 ? 'hToyBlue' : 'hWhitePlastic');
        const y0 = i ? F + 2.2 * i : F;
        GAP('Through the Toy Garage', P(gx0, (y0 + y - 0.2) / 2, (gz0 + gz1) / 2), X, 4.2, (y - 0.2 - y0) / 2 - 0.1, Z);
        GAP('Through the Toy Garage', P((gx0 + gx1) / 2, (y0 + y - 0.2) / 2, gz0), Z, 3.7, (y - 0.2 - y0) / 2 - 0.1, X);
      });
      const rp = O('Garage Ramp', 'deco');
      box(rp, P(25.5, F + 1.1, 40.5), v3(4.6, 0.1, 1.2), 'hToyRed', 0, 0, Math.atan2(2.2, 9), NS);
      const hp = O('Helipad', 'deco');
      hp.vis.push({ shape: 'disc', c: P(34, F + 6.62, 39.5), r: 2.4, th: 0.02, mat: 'impYellow' });
      // a big soft ball
      const bl = O('Bouncy Ball', 'deco');
      ball(bl, P(16, F + 2, 41), 2, 'hToyBlue');
      bl.prims[0].surf = { e: 0.45, f: 0.3 };
      lamp('Toy Light', P(21, top - 1.5, 31), 0xfff0d0, 20, 26);
    }

    return K.done({
      id: 'impossible',
      title: 'The Impossible Playground',
      theme: 'facility',
      zones,
      belts,
      spawn: { pos: v3(0, F + 0.03, 10), yaw: 0 },
      bounds: { x: [W0 - 1, W1 + 1], z: [Z0 - 1, Z1 + 1] }
    });
  }

  S.buildImpossible = buildImpossible;
})(typeof window !== 'undefined' ? window : globalThis);
