// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3 } = S,
    { kit } = S.mapKit;
  // =============================================================== The Edge (bob, 2026-12-15; owner-only)
  // An abandoned coastal resort on a headland, late afternoon. One place, not five dioramas: a plateau 8 m over the sea holds the
  // resort (an entertainment complex with a bowling alley, a parking structure behind it), an industrial yard (a gutted concrete
  // plant with a light well through every floor, a sawtooth machine shop, scaffolding, a gantry, a water tower), and on the point
  // a stepped tower. A ravine cuts the headland from the amusement park; a steel coaster dives off its lift into the ravine, runs
  // down it to the cove, wraps a sea stack in a helix and loops back. A ridge closes it in to the north; the sea is the rest.
  // Sized by trick density, not by the brief's 150 x 110 m. No signs, no labels, no neon: names are metadata only.
  // x east, z south (the sea), y up; the sea is the ground (y 0).
  function buildEdge() {
    const K = kit(),
      { O, box, pipe, ball } = K,
      zones = [];
    const R = (() => {
      let s = 90127;
      return () => (s = (s * 16807) % 2147483647) / 2147483647;
    })();
    const NS = { noSurvey: true },
      ND = { noCollide: true },
      Y = 8, // the plateau (the resort, the yard, the point)
      PK = 4, // the park's ground
      RV = 1.2, // the ravine's floor
      HL = 15, // the hill shelf behind
      X = v3(1, 0, 0),
      UP = v3(0, 1, 0),
      Z = v3(0, 0, 1),
      P = (x, y, z) => v3(x, y, z);
    const B = (o, x0, x1, y0, y1, z0, z1, mat, opts = {}) =>
      box(o, P((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, 0, 0, 0, opts);
    const GAP = (name, c, n, hu, hv, u) => O(name, 'gap', { gap: { c, n, hu, hv, u } });
    const OU = (name, a, b, under, over, extra = {}) =>
      O(name, 'overunder', { obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under, over }, ...extra });
    const lamp = (name, at, col, pw, rg) => O(name, 'deco', { light: at, lightColor: col, lightPower: pw, lightRange: rg, float: true });
    const decal = (o, x0, x1, z0, z1, y, mat, d = 1) => B(o, x0, x1, y, y + 0.02, z0, z1, mat, { noCollide: true, decal: d });
    // a rectangle less some rectangular holes, as few rectangles as a greedy merge gives: [[a0, a1, b0, b1]…]
    const tile = (x0, x1, z0, z1, holes) => {
      const cut = (lo, hi, k) =>
        [...new Set([lo, hi, ...holes.flatMap(h => [h[k], h[k + 1]]).filter(v => v > lo && v < hi)])].sort((a, b) => a - b);
      const xs = cut(x0, x1, 0),
        zs = cut(z0, z1, 2),
        nx = xs.length - 1,
        nz = zs.length - 1,
        full = [],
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
    // a wall along x (at z, thickness t) or along z (at x), y0..y1, less holes [[a0, a1, y0, y1]…] (along, up)
    const wallX = (o, x0, x1, z, y0, y1, holes, mat, t = 0.3, opts = {}) => {
      for (const [a, b, c, d] of tile(x0, x1, y0, y1, holes)) B(o, a, b, c, d, z - t / 2, z + t / 2, mat, opts);
    };
    const wallZ = (o, z0, z1, x, y0, y1, holes, mat, t = 0.3, opts = {}) => {
      for (const [a, b, c, d] of tile(z0, z1, y0, y1, holes)) B(o, x - t / 2, x + t / 2, c, d, a, b, mat, opts);
    };
    // a row of windows: [[a0, a1, y0, y1]…], pitch apart, w wide, from a0 to a1
    const wins = (a0, a1, pitch, w, y0, y1) => {
      const out = [],
        n = Math.floor((a1 - a0) / pitch);
      const s = a0 + (a1 - a0 - n * pitch) / 2;
      for (let i = 0; i < n; i++) {
        const m = s + pitch * (i + 0.5);
        out.push([m - w / 2, m + w / 2, y0, y1]);
      }
      return out;
    };
    // glass in some of a wall's windows (old, solid), the rest broken out (open); named gaps for the open ones when asked
    const glaze = (o, holes, ax, at, keep, gapName) => {
      for (const [a, b, y0, y1] of holes) {
        if (R() < keep) {
          if (ax === 'x') B(o, a, b, y0, y1, at - 0.02, at + 0.02, 'egGlass', NS);
          else B(o, at - 0.02, at + 0.02, y0, y1, a, b, 'egGlass', NS);
        } else if (gapName) {
          const c = ax === 'x' ? P((a + b) / 2, (y0 + y1) / 2, at) : P(at, (y0 + y1) / 2, (a + b) / 2);
          GAP(gapName, c, ax === 'x' ? Z : X, (b - a) / 2 - 0.08, (y1 - y0) / 2 - 0.08, ax === 'x' ? X : Z);
        }
      }
    };
    // railing: posts and a top and middle rail between two points (solid, never an over/under of its own)
    const rail = (o, a, b, h = 1.05, mat = 'egRust', step = 2) => {
      const L = Math.hypot(b.x - a.x, b.z - a.z),
        n = Math.max(1, Math.round(L / step));
      for (let i = 0; i <= n; i++) {
        if (R() < 0.08 && i > 0 && i < n) continue; // a post gone here and there
        const x = a.x + ((b.x - a.x) * i) / n,
          z = a.z + ((b.z - a.z) * i) / n,
          y = a.y + ((b.y - a.y) * i) / n;
        pipe(o, P(x, y, z), P(x, y + h, z), 0.025, mat, NS);
      }
      pipe(o, P(a.x, a.y + h, a.z), P(b.x, b.y + h, b.z), 0.03, mat, NS);
      pipe(o, P(a.x, a.y + h * 0.5, a.z), P(b.x, b.y + h * 0.5, b.z), 0.02, mat, NS);
    };
    // a bush or a clump of overgrowth: a few faceted balls, solid (leaf: never a pole, never surveyed)
    const bush = (x, y, z, s = 1, mat = 'egShrub') => {
      const o = O('Overgrowth', 'deco'),
        n = 2 + ((R() * 3) | 0);
      for (let i = 0; i < n; i++) {
        const r = s * (0.35 + R() * 0.35);
        ball(o, P(x + (R() - 0.5) * s, y + r * 0.6, z + (R() - 0.5) * s), r, R() < 0.3 ? 'egShrubDry' : mat, { leafSolid: true });
      }
    };
    // an umbrella pine: a bare leaning trunk (a pole) and a flat dark crown (a round over/under)
    const pine = (x, y, z, h = 9, r = 3.4) => {
      const lx = (R() - 0.5) * 1.6,
        lz = (R() - 0.5) * 1.6,
        top = P(x + lx, y + h, z + lz),
        o = O('Umbrella Pine', 'tree', {
          round: { c: v3(top.x, 0, top.z), r: r * 0.85, under: y + h - 0.6, over: y + h + 1.4 },
          obstacle: { a: v3(top.x - r * 0.85, 0, top.z), b: v3(top.x + r * 0.85, 0, top.z), under: y + h - 0.6, over: y + h + 1.4 }
        });
      pipe(o, P(x, y, z), top, 0.22, 'egBark');
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + R(),
          d = i ? r * (0.45 + R() * 0.3) : 0,
          rr = r * (i ? 0.42 + R() * 0.15 : 0.55);
        ball(o, P(top.x + Math.cos(a) * d, top.y + 0.35 + R() * 0.5, top.z + Math.sin(a) * d), rr, 'egPine', { leafSolid: true });
      }
      return o;
    };
    // a dead palm: a slim curved trunk (a pole) and a few drooping brown fronds (drawn only)
    const palm = (x, y, z, h = 7) => {
      const o = O('Dead Palm', 'pole'),
        bx = (R() - 0.5) * 1.4,
        bz = (R() - 0.5) * 1.4,
        mid = P(x + bx * 0.3, y + h * 0.5, z + bz * 0.3),
        top = P(x + bx, y + h, z + bz);
      pipe(o, P(x, y, z), mid, 0.16, 'egPalm');
      pipe(o, mid, top, 0.13, 'egPalm');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + R() * 0.5,
          L = 1.6 + R() * 0.8;
        pipe(o, top, P(top.x + Math.cos(a) * L, top.y - 0.6 - R() * 0.9, top.z + Math.sin(a) * L), 0.05, 'egFrond', { noCollide: true });
      }
    };
    // a lamp post along the promenade: a pole, its head long dead
    const post = (x, y, z, h = 5) => {
      const o = O('Lamp Post', 'pole');
      pipe(o, P(x, y, z), P(x, y + h, z), 0.07, 'egSteel');
      pipe(o, P(x, y + h, z), P(x + 0.7, y + h - 0.1, z), 0.04, 'egSteel', NS);
      B(o, x + 0.5, x + 0.9, y + h - 0.32, y + h - 0.12, z - 0.14, z + 0.14, 'egLampDead', NS);
    };

    // ---------------------------------------------------------------- the land: rock bodies, strata cliffs
    // a strata cliff along an axis-aligned edge: ax 'x' (the edge runs along x at z = e) or 'z' (along z at x = e); out = the side
    // the open air is on (+1 / -1); bands of 1.2-3.4 m from y0 to y1, each pushed out 0.1-pmax m and turned a little, darker where
    // the sea wets them; skips [[s0, s1, yTop]]: no rock below yTop there (a cave mouth, a culvert)
    const cliff = (name, ax, e, a, b, out, y0, y1, pmax = 1.6, skips = [], kind = 'wall') => {
      const o = O(name, kind, kind === 'wall' ? { wallNormal: ax === 'x' ? v3(0, 0, out) : v3(out, 0, 0) } : {});
      const brk = [...new Set([a, b, ...skips.flatMap(k => [k[0], k[1]]).filter(v => v > a && v < b)])].sort((p, q) => p - q);
      let s = a;
      const cells = []; // [along0, along1, y0, y1, out] of every block: the drawn rock face follows them (cliffsheet below)
      while (s < b - 0.01) {
        const nb = brk.find(v => v > s + 0.01),
          s1 = Math.min(nb, s + 2.6 + R() * 4.4),
          mid = (s + s1) / 2,
          sk = skips.find(k => mid > k[0] && mid < k[1]);
        let y = sk ? Math.max(y0, sk[2]) : y0,
          p = 0.2 + R() * pmax;
        while (y < y1 - 0.06 - 0.01) {
          let yb = Math.min(y1 - 0.06, y + 1.2 + R() * 2.2);
          if (y1 - 0.06 - yb < 0.7) yb = y1 - 0.06;
          p = Math.max(0.1, Math.min(pmax, p + (R() - 0.5) * 1.3));
          const lo = e - out * 1.4,
            hi = e + out * p,
            c0 = Math.min(lo, hi),
            c1 = Math.max(lo, hi),
            jig = (R() - 0.5) * 0.06,
            mat = (y + yb) / 2 < 2.4 ? 'egRockDark' : 'egRock';
          const c = ax === 'x' ? P((s + s1) / 2, (y + yb) / 2, (c0 + c1) / 2) : P((c0 + c1) / 2, (y + yb) / 2, (s + s1) / 2),
            hh = ax === 'x' ? v3((s1 - s) / 2 + 0.2, (yb - y) / 2, (c1 - c0) / 2) : v3((c1 - c0) / 2, (yb - y) / 2, (s1 - s) / 2 + 0.2);
          box(o, c, hh, mat, jig, 0, 0, { noDraw: true });
          cells.push([s, s1, y, yb, p]);
          y = yb;
        }
        s = s1;
      }
      // drawn as one natural rock face per ~20 m (worldview.js cliffSheetGeo: the blocks' depths smoothed a little, moved by noise
      // in world space, wet at the foot); the colliders are the plain blocks above, the face stays within ~0.5 m of them
      const n = Math.max(1, Math.round((b - a) / 20));
      for (let i = 0; i < n; i++) {
        const u0 = a + ((b - a) * i) / n,
          u1 = a + ((b - a) * (i + 1)) / n,
          um = (u0 + u1) / 2,
          ym = (y0 + y1) / 2;
        o.vis.push({
          shape: 'cliffsheet',
          mat: 'egCliff',
          c: ax === 'x' ? P(um, ym, e) : P(e, ym, um),
          ax,
          e,
          out,
          u0,
          u1,
          a,
          b,
          y0,
          y1,
          cells: cells.filter(k => k[1] > u0 - 1 && k[0] < u1 + 1)
        });
      }
      return o;
    };
    // a land block: rock to top - 0.2, the cover (grass, scrub) on top
    const land = (name, x0, x1, z0, z1, top, cover = 'egGrass', holes = []) => {
      const o = O(name, 'deco');
      slab(o, x0, x1, 0, top - 0.2, z0, z1, holes, 'egRock', NS);
      slab(o, x0, x1, top - 0.2, top, z0, z1, holes, cover, NS);
      return o;
    };
    // rocks at a cliff's foot, half in the sea, and a little foam round them
    const boulders = (x0, x1, z0, z1, n, r0 = 0.6, r1 = 2.2) => {
      const o = O('Shore Rocks', 'deco');
      for (let i = 0; i < n; i++) {
        const r = r0 + R() * (r1 - r0),
          x = x0 + R() * (x1 - x0),
          z = z0 + R() * (z1 - z0);
        ball(o, P(x, r * 0.15, z), r, 'egCliff', { leafSolid: true, rock: 1 });
        if (R() < 0.6) o.vis.push({ shape: 'disc', c: P(x, 0.02, z), r: r * 1.35, th: 0.005, mat: 'egFoam', decal: 1 });
      }
    };
    // a facade: one wall object (Building Dive reads it) along x at z (normal nz) or along z at x (normal nx)
    const face = (name, ax, at, a0, a1, y0, y1, holes, mat, nrm, t = 0.3) => {
      const o = O(name, 'wall', { wallNormal: ax === 'x' ? v3(0, 0, nrm) : v3(nrm, 0, 0) });
      if (ax === 'x') wallX(o, a0, a1, at, y0, y1, holes, mat, t);
      else wallZ(o, a0, a1, at, y0, y1, holes, mat, t);
      return o;
    };
    // a door or window hole as a named gap (the hole is cut by the wall's holes list)
    const hole = (name, ax, at, a0, a1, y0, y1) =>
      GAP(
        name,
        ax === 'x' ? P((a0 + a1) / 2, (y0 + y1) / 2, at) : P(at, (y0 + y1) / 2, (a0 + a1) / 2),
        ax === 'x' ? Z : X,
        (a1 - a0) / 2 - 0.08,
        (y1 - y0) / 2 - 0.08,
        ax === 'x' ? X : Z
      );
    const flat = (name, x0, x1, z0, z1, y) =>
      GAP(name, P((x0 + x1) / 2, y, (z0 + z1) / 2), UP, (x1 - x0) / 2 - 0.08, (z1 - z0) / 2 - 0.08, X);
    const pole = (name, x, z, y0, y1, r = 0.22, mat = 'egConc') => {
      const o = O(name, 'pole');
      pipe(o, P(x, y0, z), P(x, y1, z), r, mat);
      return o;
    };

    // ---------------------------------------------------------------- the land
    {
      // the plateau, less the culvert under the yard (x 0..20, z -26..-23, 1.2..4.2) and the shaft up into the plant (x 2..5)
      const pl = land('Resort Plateau', -62, 20, -40, 14, Y, 'egGrass', [[0, 20, -26, -23]]);
      slab(pl, 0, 20, 0, 1.2, -26, -23, [], 'egRock', NS);
      slab(pl, 0, 20, 4.2, Y - 0.2, -26, -23, [[2, 5, -26, -23]], 'egRock', NS);
      slab(pl, 0, 20, Y - 0.2, Y, -26, -23, [[2, 5, -26, -23]], 'egConcFloor', NS);
      B(pl, 0, 20, 4.2, 4.5, -26.3, -22.7, 'egConcDark', { noCollide: true }); // the culvert's concrete soffit, seen from inside
      const cu = O('Culvert Headwall', 'wall', { wallNormal: v3(1, 0, 0) });
      B(cu, 20, 20.5, 1.2, 4.4, -27, -26, 'egConcDark');
      B(cu, 20, 20.5, 1.2, 4.4, -23, -22, 'egConcDark');
      B(cu, 20, 20.5, 4.2, 5.2, -27, -22, 'egConcDark');
      hole('Into the Culvert', 'z', 20.3, -26, -23, 1.2, 4.2);
      flat('Up the Culvert Shaft', 2, 5, -26, -23, Y - 0.1);
      const gr = O('Shaft Rail', 'deco');
      rail(gr, P(1.8, Y, -26.2), P(5.2, Y, -26.2));
      rail(gr, P(5.2, Y, -26.2), P(5.2, Y, -22.8));
      // the lower terrace, the point, the arch and the stack
      land('Lower Terrace', -16, -2, 14, 24, 4.5, 'egGrass');
      land('The Point', -2, 20, 14, 26, Y, 'egGrass');
      land('The Point', -2, 20, 30, 34, Y, 'egGrass');
      slab(O('Sea Cave Roof', 'deco'), -2, 20, 4.5, Y, 26, 30, [], 'egRock', NS);
      const rw = face('Terrace Retaining Wall', 'x', 14.15, -16, -2, 4.5, Y + 0.9, [], 'egConc', 1, 0.3);
      B(rw, -16, -2, Y + 0.9, Y + 1.05, 13.95, 14.35, 'egConcDark', NS);
      const st = land('Sea Stack', -14, -8, 32, 40, 13, 'egRockTop');
      const ar = O('Rock Arch', 'overunder', { obstacle: { a: v3(-8.2, 0, 31.5), b: v3(-1.8, 0, 31.5), under: 5, over: 8.6 } });
      B(ar, -8.5, -1.5, 5, 8.6, 30, 33, 'egRock');
      B(ar, -8.5, -1.5, 8.4, 8.6, 30, 33, 'egRockTop', NS);
      GAP('Under the Rock Arch', P(-5, 2.5, 31.5), X, 1.3, 2.4, Z);
      // the hill behind, the ridge, the two rock shoulders, the gully
      land('Hill', -62, 64, -54, -40, HL, 'egGrass', [[22.5, 25.5, -54, -40]]);
      land('Hill', 22.5, 25.5, -54, -48, HL, 'egGrass');
      [
        [-42, -40, 3],
        [-44, -42, 6.5],
        [-46, -44, 10],
        [-48, -46, 13]
      ].forEach(([z0, z1, y]) => land('Gully Step', 22.5, 25.5, z0, z1, y, 'egRockTop'));
      land('Ridge', -72, 74, -62, -54, 26, 'egGrass');
      land('West Shoulder', -72, -62, -54, 20, 20, 'egGrass');
      land('East Shoulder', 64, 74, -54, 36, 20, 'egGrass');
      // the ravine's floor, its steps to the cove, the cove's sand
      land('Ravine Floor', 20, 28, -40, 10, RV, 'egRockTop');
      land('Ravine Steps', 20, 28, 10, 13, 0.6, 'egSand');
      land('Cove', 20, 28, 13, 20, 0.3, 'egSand');
      // the park's ground
      const pk = land('Park Ground', 28, 64, -40, 30, PK, 'egConcFloor');
      // the cliffs
      cliff('Promenade Cliff', 'x', 14, -62, -16, 1, 0, Y);
      cliff('Terrace Cliff', 'x', 24, -16, -2, 1, 0, 4.5, 1.2);
      cliff('Terrace Cliff', 'z', -16, 14, 24, -1, 0, 4.5, 1.2);
      cliff('Point Cliff', 'z', -2, 14, 24, -1, 4.5, Y, 0.8);
      cliff('Point Cliff', 'z', -2, 24, 34, -1, 0, Y, 1.1, [[26, 30, 4.5]]);
      cliff('Point Cliff', 'x', 34, -2, 20, 1, 0, Y, 1.4);
      cliff('Point Cliff', 'z', 20, 14, 34, 1, 0, Y, 1.0, [[26, 30, 4.5]]);
      cliff('Ravine Wall', 'z', 20, -40, 10, 1, RV, Y, 1.0, [[-26.2, -22.8, 4.4]]);
      cliff('Ravine Wall', 'z', 20, 10, 14, 1, 0, Y, 0.8);
      cliff('Ravine Wall', 'z', 28, -40, 10, -1, RV, PK, 0.9);
      cliff('Cove Cliff', 'z', 28, 10, 30, -1, 0, PK, 1.2);
      cliff('Park Cliff', 'x', 30, 28, 57.5, 1, 0, PK, 1.2);
      cliff('Park Cliff', 'x', 30, 62.5, 64, 1, 0, PK, 0.6);
      for (const [nm, a, b, out, y0, y1, ax, e, pm] of [
        ['Stack Cliff', 32, 40, -1, 0, 13, 'z', -14, 1.2],
        ['Stack Cliff', 32, 40, 1, 0, 13, 'z', -8, 1.0],
        ['Stack Cliff', -14, -8, -1, 0, 13, 'x', 32, 1.0],
        ['Stack Cliff', -14, -8, 1, 0, 13, 'x', 40, 1.2]
      ])
        cliff(nm, ax, e, a, b, out, y0, y1, pm);
      cliff('Hill Cliff', 'x', -40, 20, 22.5, 1, RV, HL, 0.8);
      cliff('Hill Cliff', 'x', -40, 25.5, 28, 1, RV, HL, 0.8);
      cliff('Gully Wall', 'z', 22.5, -48, -40, 1, 3, HL, 0.45);
      cliff('Gully Wall', 'z', 25.5, -48, -40, -1, 3, HL, 0.45);
      cliff('Hill Cliff', 'x', -40, 28, 64, 1, PK, HL, 1.4);
      cliff('Ridge Cliff', 'x', -54, -62, 64, 1, HL, 26, 1.6);
      cliff('West Shoulder Cliff', 'z', -62, -40, 14, 1, Y, 20, 1.6);
      cliff('West Shoulder Cliff', 'z', -62, 14, 20, 1, 0, 20, 1.6);
      cliff('West Shoulder Cliff', 'x', 20, -72, -62, 1, 0, 20, 1.6);
      cliff('West Shoulder Cliff', 'z', -62, -54, -40, 1, HL, 20, 1.2);
      cliff('East Shoulder Cliff', 'z', 64, -40, 30, -1, PK, 20, 0.5);
      cliff('East Shoulder Cliff', 'z', 64, 30, 36, -1, 0, 20, 0.8);
      cliff('East Shoulder Cliff', 'x', 36, 64, 74, 1, 0, 20, 1.4);
      cliff('East Shoulder Cliff', 'z', 64, -54, -40, -1, HL, 20, 1.0);
      cliff('Hill Cliff', 'x', -40, -62, -40, 1, Y, HL, 0.3); // behind the parking (its own wall stands in front)
      // the concrete retaining wall along the hill above the yard
      const hw = face('Hill Retaining Wall', 'x', -39.85, -40, 20, Y, HL + 0.6, [], 'egConc', 1, 0.3);
      for (let x = -38; x < 20; x += 4) B(hw, x - 0.25, x + 0.25, Y, HL + 0.6, -39.7, -39.3, 'egConcDark', NS);
      // rocks and foam at the cliffs' feet
      boulders(-60, -18, 14.5, 18, 22);
      boulders(-16, -3, 24.5, 27, 8);
      boulders(-3, 21, 34.5, 37, 10);
      boulders(28.5, 56, 30.5, 33, 12, 0.5, 1.6);
      boulders(-15, -7, 40.5, 43, 5);
      boulders(21, 27, 20.5, 26, 6, 0.4, 1.2);
      // a culvert's trickle down the ravine: wet rock
      decal(pk, 20.5, 27.5, -40, 10, RV, 'egRockDark');
      // the road and the yard on the plateau, the promenade
      const pv = O('Paving', 'deco');
      decal(pv, -18, 20, -6, 0, Y, 'egAsphalt');
      decal(pv, -18, 20, -20, -6, Y, 'egConcFloor', 2);
      decal(pv, -60, 18, 10, 13.8, Y, 'egConcFloor', 2);
      decal(pv, -60, -24, -40, -26, Y, 'egAsphalt');
      decal(pv, -18, 20, -36, -20, Y, 'egConcFloor', 2);
      // the access road ramp up the hill, a landing at the top
      const rp = O('Access Ramp', 'deco');
      const rl = Math.hypot(22, HL - Y);
      box(rp, P(-1, (Y + HL) / 2 + 0.15, -38.25), v3(rl / 2, 0.15, 1.75), 'egAsphalt', 0, 0, -Math.atan2(HL - Y, 22));
      rail(rp, P(10, Y, -36.4), P(-12, HL, -36.4));
      B(rp, -17, -12, HL - 0.3, HL, -40, -36.5, 'egConc');
      for (const x of [-16.5, -12.5, -6, 0, 6])
        pole('Ramp Post', x, -36.9, Y, Y + ((10 - x) / 22) * (HL - Y) + (x < -12 ? HL - Y : 0) - 0.05, 0.18);
    }

    // ---------------------------------------------------------------- the entertainment complex (x -60..-20, z -24..10)
    // a main block (bowling hall west, a double-height lobby east with a restaurant floor over an arcade and a cinema), a
    // single-storey back of house behind it (a corridor, storage, a kitchen, the plant room, a loading dock)
    {
      const T = 20, // the main roof
        BT = 12, // the back of house roof
        UF = 14; // the upper floor
      // the outer walls
      const sw = [...wins(-59.5, -41, 3, 1.8, 10.5, 15.5)];
      face('Bowling Hall South Wall', 'x', 10, -60, -40, Y, T, sw, 'egStucco', 1);
      glaze(O('Bowling Hall Glass', 'deco'), sw, 'x', 10, 0.25, 'Through the Bowling Hall Window');
      face('Complex West Wall', 'z', -60, -24, 10, Y, T, [...wins(-15, 9, 4, 2, 13, 17), [-20.5, -19, Y, 10.2]], 'egStuccoPale', -1);
      hole('Back Door', 'z', -60, -20.5, -19, Y, 10.2);
      // the lobby's glass front: mullions, a transom, some panes still in
      const lf = O('Lobby Front', 'wall', { wallNormal: v3(0, 0, 1) });
      B(lf, -40, -20, T - 2, T, 9.85, 10.15, 'egStucco');
      B(lf, -40, -20, Y, Y + 0.4, 9.85, 10.15, 'egConcDark');
      for (let x = -40; x <= -20.01; x += 2.5) B(lf, x, x + 0.15, Y + 0.4, T - 2, 9.9, 10.1, 'egRust');
      B(lf, -40, -20, Y + 3.5, Y + 3.7, 9.9, 10.1, 'egRust');
      for (let x = -40; x < -20.01; x += 2.5)
        for (const [y0, y1] of [
          [Y + 0.4, Y + 3.5],
          [Y + 3.7, T - 2]
        ]) {
          if (R() < 0.3) B(lf, x + 0.15, x + 2.5, y0, y1, 9.98, 10.02, 'egGlass', NS);
          else GAP('Through the Lobby Glass', P(x + 1.3, (y0 + y1) / 2, 10), Z, 1.0, (y1 - y0) / 2 - 0.1, X);
        }
      face('Complex East Wall', 'z', -20, -16, 10, Y, T, [...wins(-15, 9, 4, 2, 15, 18.5)], 'egStuccoPale', 1);
      face('Complex North Wall', 'x', -16, -60, -20, BT, T, [...wins(-38, -21, 3, 1.6, UF + 0.9, UF + 3.4)], 'egStuccoBlue', -1);
      for (const [a, b] of wins(-38, -21, 3, 1.6, 0, 1)) hole('Out onto the Back Roof', 'x', -16, a, b, UF + 0.9, UF + 3.4);
      // the roof, with skylights over the lanes and a fallen patch over the restaurant
      const sky = [
        [-57, -53, -9, -5],
        [-49, -45, -9, -5],
        [-57, -53, 1, 5],
        [-49, -45, 1, 5],
        [-30, -26, -12, -8]
      ];
      slab(O('Complex Roof', 'deco'), -60, -20, T - 0.3, T, -16, 10, sky, 'egConcDark');
      sky.forEach(([a, b, c, d], i) => flat(i < 4 ? 'Through the Skylight' : 'Through the Fallen Roof', a, b, c, d, T - 0.15));
      const fr = O('Fallen Roof Slab', 'deco');
      box(fr, P(-28, UF + 0.6, -10), v3(1.9, 0.15, 1.9), 'egConcDark', 0.3, 0.25, 0.1);
      // the partition between the hall and the rest: a big opening at the lobby, the arcade's door, the restaurant's view
      const pw = [
        [-15.5, -3.5, UF + 0.4, UF + 3.6],
        [0.5, 8.5, Y, Y + 5],
        [-12, -9, Y, Y + 2.6]
      ];
      face('Bowling Hall Partition', 'z', -40, -16, 10, Y, T, pw, 'egStuccoPale', 1, 0.25);
      hole('Into the Bowling Hall', 'z', -40, 0.5, 8.5, Y, Y + 5);
      hole('Arcade Side Door', 'z', -40, -12, -9, Y, Y + 2.6);
      hole('Over the Lanes', 'z', -40, -15.5, -3.5, UF + 0.4, UF + 3.6);
      // the lanes: twelve, the approach, the pin decks, the masking unit, the pinsetters, a catwalk behind
      const ln = O('Bowling Lanes', 'deco');
      for (let i = 0; i < 12; i++) {
        const x = -58.9 + i * 1.5;
        decal(ln, x - 0.53, x + 0.53, -10.4, 6, Y, 'egLane', 2);
        B(ln, x - 0.75, x - 0.55, Y, Y + 0.06, -10.4, 6, 'egDark', { noCollide: true, decal: 1 });
        B(ln, x - 0.5, x + 0.5, Y, Y + 0.03, -11.4, -10.4, 'egWood', NS);
        for (let k = 0; k < 10; k++) {
          if (R() < 0.45) continue;
          const row = [0, 1, 1, 2, 2, 2, 3, 3, 3, 3][k],
            col = [0, -0.5, 0.5, -1, 0, 1, -1.5, -0.5, 0.5, 1.5][k];
          const down = R() < 0.4;
          pipe(
            ln,
            P(x + col * 0.15, Y + (down ? 0.06 : 0), -10.7 - row * 0.13),
            P(x + col * 0.15 + (down ? 0.35 : 0), Y + (down ? 0.06 : 0.38), -10.7 - row * 0.13),
            0.055,
            'egPaintWhite',
            NS
          );
        }
      }
      decal(ln, -60, -40, 6, 10, Y, 'egWood', 2);
      for (let i = 0; i < 6; i++) B(ln, -57.4 + i * 3 - 0.3, -57.4 + i * 3 + 0.3, Y, Y + 0.75, 6.4, 8.6, 'egPaintBlue', NS); // ball returns
      OU('Masking Unit', P(-59.8, 0, -11.2), P(-40.2, 0, -11.2), Y + 1.4, Y + 2.65);
      const mk = O('Masking Unit Panel', 'deco');
      B(mk, -59.85, -40.125, Y + 1.4, Y + 2.6, -11.35, -11.05, 'egPaintBlue', NS);
      GAP('Under the Masking Unit', P(-50, Y + 0.7, -11.2), Z, 9.6, 0.6, X);
      for (let i = 0; i < 6; i++) {
        const x0 = -59.8 + i * 3.3;
        const m = O('Pinsetter', 'deco');
        B(m, x0, x0 + 2.4, Y, Y + 3.2, -14.2, -11.6, 'egRust');
        B(m, x0 + 0.3, x0 + 2.1, Y + 3.2, Y + 3.6, -13.8, -12, 'egSteel', NS);
        if (i < 5) hole('Between the Pinsetters', 'x', -12.9, x0 + 2.4, x0 + 3.3, Y, Y + 3.2);
      }
      OU('Score Monitor Truss', P(-59.8, 0, 5), P(-40.2, 0, 5), Y + 2.6, Y + 4.1);
      const mt = O('Score Monitors', 'deco');
      pipe(mt, P(-59.8, Y + 3.9, 5), P(-40.2, Y + 3.9, 5), 0.12, 'egRust', NS);
      for (let i = 0; i < 6; i++) {
        const x = -57.4 + i * 3;
        pipe(mt, P(x, Y + 3.3, 5), P(x, Y + 3.9, 5), 0.03, 'egRust', NS);
        box(mt, P(x, Y + 3, 5), v3(0.7, 0.4, 0.08), 'egScreen', 0, R() < 0.3 ? 0.5 : 0, R() < 0.3 ? 0.3 : 0, NS);
      }
      for (const z of [-12, -6, 0, 6]) {
        OU('Roof Truss', P(-59.8, 0, z), P(-40.2, 0, z), T - 3.1, T - 0.3);
        const tr = O('Roof Truss Steel', 'deco');
        B(tr, -60, -40, T - 3.1, T - 2.9, z - 0.12, z + 0.12, 'egRust', NS);
        B(tr, -60, -40, T - 0.6, T - 0.3, z - 0.12, z + 0.12, 'egRust', NS);
        for (let x = -59; x < -40; x += 2) pipe(tr, P(x, T - 3, z), P(x + 1, T - 0.45, z), 0.04, 'egRust', NS);
      }
      // the back aisle behind the pinsetters, its door to the corridor
      // the lobby: a stair up to the restaurant, a fallen chandelier ring, a ticket counter
      const ls = O('Grand Stair', 'deco');
      box(ls, P(-23.5, (Y + UF) / 2 + 0.15, 3.5), v3(1.8, 0.15, Math.hypot(10, UF - Y) / 2), 'egConc', 0, Math.atan2(UF - Y, 10), 0);
      rail(ls, P(-25.35, Y, 8.5), P(-25.35, UF, -1.5));
      B(O('Ticket Counter', 'deco'), -36, -30, Y, Y + 1.1, 4.2, 5, 'egWood');
      const ch = O('Chandelier Ring', 'overunder', {
        round: { c: v3(-31, 0, 3), r: 2.4, under: UF + 1.2, over: UF + 2.2 },
        obstacle: { a: v3(-33.4, 0, 3), b: v3(-28.6, 0, 3), under: UF + 1.2, over: UF + 2.2 }
      });
      for (let i = 0; i < 12; i++) {
        const a0 = (i / 12) * Math.PI * 2,
          a1 = ((i + 1) / 12) * Math.PI * 2,
          tilt = (Math.cos(a0) + 1) * 0.35;
        pipe(
          ch,
          P(-31 + Math.cos(a0) * 2.4, UF + 1.4 + tilt, 3 + Math.sin(a0) * 2.4),
          P(-31 + Math.cos(a1) * 2.4, UF + 1.4 + (Math.cos(a1) + 1) * 0.35, 3 + Math.sin(a1) * 2.4),
          0.07,
          'egRust',
          NS
        );
      }
      for (const a of [0.4, 2.5, 4.6])
        pipe(
          ch,
          P(-31 + Math.cos(a) * 2.4, UF + 1.4 + (Math.cos(a) + 1) * 0.35, 3 + Math.sin(a) * 2.4),
          P(-31 + Math.cos(a) * 0.4, T - 0.3, 3 + Math.sin(a) * 0.4),
          0.015,
          'egRust',
          NS
        );
      // the upper floor (restaurant and bar) over the arcade and the cinema
      const uf = O('Restaurant Floor', 'deco');
      B(uf, -40, -20, UF - 0.3, UF, -16, -2, 'egConc');
      decal(uf, -39.9, -20.1, -15.9, -2.1, UF, 'egTile', 2);
      rail(uf, P(-39.8, UF, -2.15), P(-25.6, UF, -2.15));
      const bar = O('Bar', 'deco');
      B(bar, -24, -21, UF, UF + 1.1, -14, -6, 'egWood');
      B(bar, -24.3, -20.7, UF + 1.1, UF + 1.18, -14.2, -5.8, 'egWood', NS);
      B(bar, -20.6, -20.15, UF, UF + 2.4, -15, -5, 'egDark', NS);
      for (let i = 0; i < 6; i++) {
        const z = -13.3 + i * 1.3,
          s = O('Bar Stool', 'deco');
        pipe(s, P(-25, UF, z), P(-25, UF + 0.75, z), 0.04, 'egSteel', NS);
        B(s, -25.22, -24.78, UF + 0.75, UF + 0.82, z - 0.22, z + 0.22, 'egSeat', NS);
      }
      for (let i = 0; i < 7; i++) {
        const x = -37 + (i % 4) * 3.4,
          z = -13 + Math.floor(i / 4) * 5 + R(),
          tp = R() < 0.35,
          t = O('Restaurant Table', 'deco');
        if (tp) box(t, P(x, UF + 0.45, z), v3(0.45, 0.05, 0.45), 'egWood', R(), 1.45, 0);
        else {
          pipe(t, P(x, UF, z), P(x, UF + 0.72, z), 0.05, 'egSteel', NS);
          B(t, x - 0.5, x + 0.5, UF + 0.72, UF + 0.78, z - 0.5, z + 0.5, 'egWood');
        }
      }
      // under it: the wall to the lobby with the arcade's and the cinema's doors and the projection port
      const lw = [
        [-37, -34, Y, Y + 2.6],
        [-27, -24, Y, Y + 2.6],
        [-30, -28.8, Y + 4.2, Y + 4.9]
      ];
      face('Arcade Front', 'x', -2, -40, -20, Y, UF - 0.3, lw, 'egStuccoPale', 1, 0.25);
      hole('Into the Arcade', 'x', -2, -37, -34, Y, Y + 2.6);
      hole('Into the Cinema', 'x', -2, -27, -24, Y, Y + 2.6);
      hole('Through the Projection Port', 'x', -2, -30, -28.8, Y + 4.2, Y + 4.9);
      face('Cinema Wall', 'z', -31, -16, -2, Y, UF - 0.3, [[-14.5, -12, Y, Y + 2.4]], 'egStuccoPale', 1, 0.25);
      hole('Arcade to Cinema', 'z', -31, -14.5, -12, Y, Y + 2.4);
      const ac = O('Arcade Cabinets', 'deco');
      for (let i = 0; i < 9; i++) {
        const x = -39.2 + (i % 3) * 2.6 + R() * 0.3,
          z = -14 + Math.floor(i / 3) * 3.6;
        if (R() < 0.25) box(ac, P(x, Y + 0.4, z), v3(0.35, 0.4, 0.9), 'egDark', R() * 0.6, 0, 0);
        else {
          B(ac, x - 0.35, x + 0.35, Y, Y + 1.85, z - 0.4, z + 0.4, 'egDark');
          B(ac, x - 0.3, x + 0.3, Y + 1.1, Y + 1.5, z + 0.41, z + 0.43, 'egScreen', ND);
        }
      }
      // the cinema: four tiers rising toward the lobby, rows of seats, the screen with a tear through to the corridor
      const cn = O('Cinema Tiers', 'deco');
      for (let k = 0; k < 4; k++) {
        const z0 = -11 + k * 2.2;
        B(cn, -31, -20, Y, Y + 0.45 * (k + 1), z0, z0 + 2.2, 'egCarpet');
        for (let x = -30.4; x < -20.5; x += 0.6)
          B(cn, x, x + 0.5, Y + 0.45 * (k + 1), Y + 0.45 * (k + 1) + 0.5, z0 + 0.3, z0 + 0.8, 'egSeat', NS);
      }
      const scr = O('Cinema Screen', 'deco');
      wallX(scr, -30, -21, -15.6, Y + 1, Y + 5.2, [[-26.5, -24.5, Y + 1.6, Y + 3.4]], 'egCanvas', 0.05, NS);
      GAP('Through the Torn Screen', P(-25.5, Y + 2.5, -15.6), Z, 0.9, 0.8, X);
      for (const x of [-30.1, -21.1]) B(scr, x, x + 0.2, Y, Y + 5.2, -15.7, -15.5, 'egDark', NS);
      // the back of house (z -24..-16, to 12): a corridor along the hall, storage, kitchen, plant room, loading dock
      face('Back of House North Wall', 'x', -24, -60, -20, Y, BT, [[-46, -44.5, Y, Y + 2.3]], 'egStuccoBlue', -1);
      hole('Kitchen Back Door', 'x', -24, -46, -44.5, Y, Y + 2.3);
      face('Back of House East Wall', 'z', -20, -24, -16, Y, BT, [[-22.5, -18.8, Y, Y + 3]], 'egStuccoBlue', 1);
      hole('Through the Loading Door', 'z', -20, -22.5, -18.8, Y + 1.25, Y + 3);
      B(O('Roll-up Door', 'deco'), -20.2, -19.9, Y + 3, Y + 3.9, -22.6, -18.7, 'egRust', NS);
      const hw = [
        [-50.2, -49, Y, Y + 2.2],
        [-26.5, -24.5, Y + 1.6, Y + 3.4]
      ];
      face('Hall Back Wall', 'x', -16, -60, -20, Y, BT, hw, 'egStuccoPale', -1, 0.3);
      hole('Pinsetter Aisle Door', 'x', -16, -50.2, -49, Y, Y + 2.2);
      hole('Through the Torn Screen', 'x', -16, -26.5, -24.5, Y + 1.6, Y + 3.4);
      const cw = [
        [-55, -53.8, Y, Y + 2.2],
        [-41, -39.8, Y, Y + 2.2],
        [-27, -25.8, Y, Y + 2.2]
      ];
      face('Corridor Wall', 'x', -18.5, -60, -20, Y, BT - 0.3, cw, 'egStuccoPale', 1, 0.2);
      cw.forEach(([a, b]) => hole('Corridor Door', 'x', -18.5, a, b, Y, Y + 2.2));
      for (const x of [-44, -32]) face('Back Room Wall', 'z', x, -24, -18.5, Y, BT - 0.3, [], 'egStuccoPale', 1, 0.2);
      slab(O('Back of House Roof', 'deco'), -60, -20, BT - 0.3, BT, -24, -16, [[-30, -27, -23, -20]], 'egConcDark');
      flat('Through the Plant Room Roof', -30, -27, -23, -20, BT - 0.15);
      B(O('Corridor Pipes', 'deco'), -60, -20, BT - 0.75, BT - 0.55, -17.2, -16.9, 'egRust', NS);
      OU('Corridor Pipes', P(-59.8, 0, -17.05), P(-20.2, 0, -17.05), BT - 0.75, BT - 0.55);
      const sh = O('Storage Shelving', 'deco');
      for (const x of [-58, -54, -50]) {
        for (const y of [Y + 0.1, Y + 1.1, Y + 2.1]) B(sh, x, x + 2.6, y, y + 0.06, -23.6, -22.8, 'egSteel', NS);
        for (const dx of [0, 2.55]) B(sh, x + dx, x + dx + 0.05, Y, Y + 2.2, -23.6, -22.8, 'egSteel', NS);
      }
      const kt = O('Kitchen Line', 'deco');
      B(kt, -43.5, -33, Y, Y + 0.9, -23.6, -22.8, 'egSteel');
      B(kt, -42, -34, Y + 2.4, Y + 3, -23.8, -22.4, 'egSteel', NS);
      pipe(kt, P(-38, Y + 3, -23.1), P(-38, BT, -23.1), 0.25, 'egSteel', NS);
      const bl = O('Boiler', 'deco');
      pipe(bl, P(-24, Y + 1, -22), P(-29, Y + 1, -22), 1, 'egRust');
      // the loading dock outside the roll-up door: a platform, a canopy
      const dk = O('Loading Dock', 'deco');
      B(dk, -20, -17, Y, Y + 1.2, -24, -17, 'egConc');
      OU('Dock Canopy', P(-17.8, 0, -24), P(-17.8, 0, -17), Y + 3.9, Y + 4.2);
      B(dk, -20, -15.6, Y + 3.9, Y + 4.1, -24.2, -16.8, 'egRust', NS);
      for (const z of [-23.8, -17.2]) pole('Canopy Post', -15.8, z, Y, Y + 3.9, 0.08, 'egRust');
      lamp('Lobby Light', P(-33, UF + 3, 6), 0xffc890, 14, 18);
      lamp('Bar Light', P(-23, UF + 2.6, -10), 0xffb070, 10, 14);
    }

    // ---------------------------------------------------------------- the parking structure (x -60..-24, z -40..-26)
    {
      const D1 = 11.2,
        D2 = 14.4;
      const d1 = O('Parking Deck', 'deco'),
        d2 = O('Parking Deck', 'deco');
      slab(d1, -60, -24, D1 - 0.3, D1, -40, -26, [[-34, -26, -31, -28]], 'egConc');
      slab(d2, -60, -24, D2 - 0.3, D2, -40, -26, [[-52, -44, -38, -35]], 'egConc');
      decal(d1, -60, -24, -40, -31, D1, 'egAsphalt');
      decal(d2, -60, -44, -35, -26, D2, 'egAsphalt');
      const r1 = O('Parking Ramp', 'deco'),
        r2 = O('Parking Ramp', 'deco');
      box(r1, P(-30, (Y + D1) / 2 - 0.15, -29.5), v3(Math.hypot(8, D1 - Y) / 2, 0.15, 1.5), 'egConc', 0, 0, -Math.atan2(D1 - Y, 8));
      box(r2, P(-48, (D1 + D2) / 2 - 0.15, -36.5), v3(Math.hypot(8, D2 - D1) / 2, 0.15, 1.5), 'egConc', 0, 0, Math.atan2(D2 - D1, 8));
      for (const x of [-59.5, -53.5, -47.5, -41.5, -35.5, -29.5, -24.5])
        for (const z of [-39.5, -33, -26.5]) {
          if (x === -29.5 && z === -26.5) continue;
          pole('Parking Column', x, z, Y, D2 - 0.3, 0.25);
        }
      const pp = O('Parking Parapet', 'deco');
      for (const [y, d] of [
        [D1, d1],
        [D2, d2]
      ]) {
        B(d, -60, -24, y, y + 0.9, -26.3, -26, 'egConc', NS);
        B(d, -24.3, -24, y, y + 0.9, -40, -26, 'egConc', NS);
      }
      // the open south face: between the columns, each bay a way in on both levels
      const xs = [-59.5, -53.5, -47.5, -41.5, -35.5, -29.5, -24.5];
      for (let i = 0; i < xs.length - 1; i++) {
        const a = xs[i] + 0.3,
          b = xs[i + 1] - 0.3;
        if (i < 5) hole('Into the Parking Garage', 'x', -26.15, a, b, Y, D1 - 0.3);
        hole('Into the Parking Garage', 'x', -26.15, a, b, D1 + 0.9, D2 - 0.3);
      }
      // car hulks
      const car = (x, y, z, ry) => {
        const c = O('Car Hulk', 'deco');
        box(c, P(x, y + 0.5, z), v3(2.1, 0.5, 0.9), R() < 0.5 ? 'egRust' : 'egPaintBlue', ry);
        box(c, P(x - 0.2, y + 1.15, z), v3(1.1, 0.25, 0.8), 'egRust', ry, 0, 0, NS);
      };
      car(-56, Y, -37, 0.1);
      car(-44, Y, -38, -0.05);
      car(-50, D1, -32, 1.5);
      car(-38, D1, -37.5, 0.2);
      car(-28, D2, -38, 0.05);
      // the stair tower at the garage's east end
      for (const [x, z] of [
        [-23.8, -39.8],
        [-21.2, -39.8],
        [-23.8, -36.2],
        [-21.2, -36.2]
      ])
        pole('Stair Tower Post', x, z, Y, D2 + 2.6, 0.12, 'egRust');
      const stt = O('Stair Tower', 'deco');
      for (const y of [D1, D2]) B(stt, -24, -21, y - 0.2, y, -40, -36, 'egConc');
      B(stt, -24, -21, D2 + 2.4, D2 + 2.6, -40, -36, 'egRust', NS);
    }

    // ---------------------------------------------------------------- the yard: the plant, the machine shop, the gantry, the tower
    {
      // the plant (x -10..6, z -34..-20): floors at 12, 16, 20, a roof at 24; a light well through all of it, a second shaft
      // at the stair core, the north and west walls solid with window bands, the south and east open frames
      const FL = [12, 16, 20, 24],
        well = [-4.5, 0, -29, -25],
        core = [2, 5.5, -33.7, -30.2];
      FL.forEach((y, i) => {
        const holes = [well, core];
        if (i === 3) holes.push([1.5, 5.5, -24, -20.5]);
        if (i === 1) holes.push([-9.7, -6.5, -24.5, -20.5]);
        slab(O(i === 3 ? 'Plant Roof' : 'Plant Floor', 'deco'), -10, 6, y - 0.3, y, -34, -20, holes, 'egConc');
        flat(i === 3 ? 'Out the Light Well' : 'Up the Light Well', well[0], well[1], well[2], well[3], y - 0.15);
        flat('Up the Stair Core', core[0], core[1], core[2], core[3], y - 0.15);
      });
      flat('Through the Collapsed Roof', 1.5, 5.5, -24, -20.5, 23.85);
      flat('Through the Broken Floor', -9.7, -6.5, -24.5, -20.5, 15.85);
      const fs = O('Fallen Floor Slab', 'deco');
      box(fs, P(-8, 13.4, -22.5), v3(1.6, 0.15, 2), 'egConc', 0.2, 0.15, 0.85);
      for (const x of [-9.35, -5, 1, 5.7]) for (const z of [-33.35, -27, -20.3]) pole('Plant Column', x, z, Y, 23.7, 0.25);
      const pn = [],
        pw = [];
      for (let k = 0; k < 4; k++) {
        const y0 = (k ? FL[k - 1] : Y) + 1,
          y1 = FL[k] - 0.9;
        pn.push(...wins(-9.5, 5.5, 3, 2, y0, y1));
        pw.push(...wins(-33.5, -20.5, 3, 2, y0, y1));
      }
      face('Plant North Wall', 'x', -34, -10, 6, Y, 24, pn, 'egConcDark', -1);
      face('Plant West Wall', 'z', -10, -34, -20, Y, 24, pw, 'egConcDark', -1);
      glaze(O('Plant Glass', 'deco'), pn, 'x', -34, 0.12, 'Through the Plant Window');
      glaze(O('Plant Glass', 'deco'), pw, 'z', -10, 0.12, 'Through the Plant Window');
      const tk = O('Hopper', 'deco');
      pipe(tk, P(-7.5, Y + 0.8, -31), P(-7.5, Y + 3.2, -31), 1.3, 'egRust');
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1]
      ])
        pipe(tk, P(-7.5 + dx, Y, -31 + dz), P(-7.5 + dx * 0.9, Y + 1.2, -31 + dz * 0.9), 0.08, 'egRust', NS);
      // scaffolding on the open south face: four plank decks, braces in every other bay
      const SY = [10, 12.5, 15, 17.5],
        sx = [-9.5, -7.5, -5.5, -3.5, -1.5, 0.5, 2.5, 4.5];
      for (const x of sx)
        for (const z of [-19.9, -18.3]) {
          const o = O('Scaffold Standard', 'pole');
          pipe(o, P(x, Y, z), P(x, 19.5, z), 0.04, 'egSteel');
        }
      SY.forEach(y => {
        OU('Scaffold Deck', P(-9.5, 0, -19.1), P(4.5, 0, -19.1), y - 0.08, y);
        B(O('Scaffold Planks', 'deco'), -9.5, 4.5, y - 0.08, y, -19.9, -18.3, 'egWood', NS);
        const lg = O('Scaffold Ledger', 'deco');
        pipe(lg, P(-9.5, y + 1, -18.3), P(4.5, y + 1, -18.3), 0.03, 'egSteel', NS);
      });
      const br = O('Scaffold Braces', 'deco');
      for (let i = 0; i < sx.length - 1; i++) {
        const a = sx[i],
          b = sx[i + 1];
        if (i % 2) {
          pipe(br, P(a, Y, -18.3), P(b, 19.5, -18.3), 0.03, 'egSteel', NS);
          continue;
        }
        let y0 = Y;
        for (const y of SY) {
          if (y - 0.08 - y0 > 1.2) hole('Through the Scaffold', 'x', -18.3, a + 0.06, b - 0.06, y0, y - 0.08);
          y0 = y;
        }
      }
      // the machine shop (x 8..18, z -34..-22, walls to 15): a sawtooth roof whose north lights are broken out
      const SH = 15;
      face('Machine Shop North Wall', 'x', -34, 8, 18, Y, SH, wins(8.5, 17.5, 3, 1.6, Y + 2.5, Y + 4.5), 'egConcDark', -1);
      face('Machine Shop West Wall', 'z', 8, -34, -22, Y, SH, [[-30, -26, Y, Y + 3.5]], 'egConcDark', -1);
      hole('Into the Machine Shop', 'z', 8, -30, -26, Y, Y + 3.5);
      face('Machine Shop East Wall', 'z', 18, -34, -22, Y, SH, wins(-33.5, -22.5, 3, 1.6, Y + 2.5, Y + 4.5), 'egConcDark', 1);
      face('Machine Shop South Wall', 'x', -22, 8, 18, Y, SH, [[10.8, 13.2, 12.2, 14.6]], 'egConcDark', 1);
      for (let k = 0; k < 4; k++) {
        const z0 = -34 + k * 3,
          sl = O('Sawtooth Roof', 'deco');
        box(sl, P(13, SH + 1, z0 + 1.5), v3(5, 0.1, Math.hypot(3, 2) / 2), 'egRust', 0, Math.atan2(2, 3), 0);
        B(sl, 12.9, 13.1, SH, SH + 2, z0 - 0.05, z0 + 0.05, 'egRust', NS);
        for (const [a, b] of [
          [8, 12.9],
          [13.1, 18]
        ]) {
          if (k === 0 || R() < 0.2) B(sl, a, b, SH, SH + 2, z0 - 0.02, z0 + 0.02, 'egGlass', NS);
          else GAP('Through the Sawtooth', P((a + b) / 2, SH + 1, z0), Z, (b - a) / 2 - 0.15, 0.7, X);
        }
      }
      OU('Shop Crane', P(8.2, 0, -28), P(17.8, 0, -28), 13, 13.6);
      B(O('Shop Crane Beam', 'deco'), 8, 18, 13, 13.6, -28.3, -27.7, 'egPaintYellow', NS);
      const lt = O('Lathe', 'deco');
      B(lt, 9.5, 13.5, Y, Y + 1.1, -33, -32, 'egSteel');
      B(lt, 14, 16.5, Y, Y + 1.6, -25.5, -23.5, 'egRust');
      // a pipe bridge from the back of house to the plant, a gantry over the yard, containers, the water tower
      OU('Pipe Bridge', P(-20, 0, -20.9), P(-10, 0, -20.9), 12.6, 13.7);
      const pb = O('Pipe Bridge Pipes', 'deco');
      pipe(pb, P(-20, 13, -21.15), P(-10, 13, -21.15), 0.22, 'egRust', NS);
      pipe(pb, P(-20, 13.3, -20.65), P(-10, 13.3, -20.65), 0.16, 'egSteel', NS);
      pole('Pipe Bridge Trestle', -15, -20.9, Y, 12.7, 0.15, 'egRust');
      OU('Yard Gantry', P(-16, 0, -10), P(4, 0, -10), 14.5, 15.2);
      const gyb = O('Yard Gantry Beam', 'deco');
      B(gyb, -16.3, 4.3, 14.5, 15.2, -10.3, -9.7, 'egPaintYellow', NS);
      for (const x of [-16, 4])
        for (const dz of [-1.2, 1.2]) {
          const o = O('Gantry Leg', 'pole');
          pipe(o, P(x, Y, -10 + dz), P(x, 14.5, -10), 0.2, 'egPaintYellow');
        }
      const hk = O('Gantry Hoist', 'pole');
      pipe(hk, P(-4, 14.5, -10), P(-4, 11.2, -10), 0.03, 'egSteel');
      B(hk, -4.25, -3.75, 10.8, 11.2, -10.2, -9.8, 'egRust', NS);
      const cont = (x0, x1, y, z0, z1, mat) => B(O('Container', 'deco'), x0, x1, y, y + 2.6, z0, z1, mat);
      cont(-15, -5, Y, -16.6, -14.2, 'egPaintBlue');
      cont(-15, -5, Y, -11.8, -9.4, 'egRust');
      cont(-11.2, -8.8, Y + 2.6, -16.8, -9.2, 'egPaintRed');
      GAP('Under the Container Bridge', P(-12.5, Y + 1.3, -13), X, 1.1, 1.2, Z);
      // the water tower (16.5, -4)
      const WX = 16.5,
        WZ = -4;
      for (const [dx, dz] of [
        [-1.7, -1.7],
        [1.7, -1.7],
        [-1.7, 1.7],
        [1.7, 1.7]
      ])
        pole('Water Tower Leg', WX + dx, WZ + dz, Y, 20, 0.15, 'egRust');
      const wb = O('Water Tower Braces', 'deco');
      for (const y of [14.2, 20]) {
        pipe(wb, P(WX - 1.7, y, WZ - 1.7), P(WX + 1.7, y, WZ - 1.7), 0.06, 'egRust', NS);
        pipe(wb, P(WX - 1.7, y, WZ + 1.7), P(WX + 1.7, y, WZ + 1.7), 0.06, 'egRust', NS);
        pipe(wb, P(WX - 1.7, y, WZ - 1.7), P(WX - 1.7, y, WZ + 1.7), 0.06, 'egRust', NS);
        pipe(wb, P(WX + 1.7, y, WZ - 1.7), P(WX + 1.7, y, WZ + 1.7), 0.06, 'egRust', NS);
      }
      for (const y of [Y + 3, 17]) {
        GAP('Through the Water Tower Legs', P(WX, y, WZ), X, 1.5, 2.6, Z);
        GAP('Through the Water Tower Legs', P(WX, y, WZ), Z, 1.5, 2.6, X);
      }
      const wt = O('Water Tower Tank', 'overunder', {
        round: { c: v3(WX, 0, WZ), r: 2.2, under: 20, over: 25 },
        obstacle: { a: v3(WX - 2.2, 0, WZ), b: v3(WX + 2.2, 0, WZ), under: 20, over: 25 }
      });
      for (let i = 0; i < 4; i++) box(wt, P(WX, 22, WZ), v3(2.05, 2, 0.85), 'egRust', (i * Math.PI) / 4);
      wt.vis.push({ shape: 'pipe', a: P(WX, 24, WZ), b: P(WX, 25, WZ), r: 2.25, mat: 'egRust', cone: true });
      // the conveyor gallery: from the shop's south wall (12.2) down over the yard to the tower's north terrace (20)
      const GA = 12.2,
        GB = 20,
        gz0 = -22,
        gz1 = 16,
        gL = Math.hypot(gz1 - gz0, GB - GA),
        gAng = -Math.atan2(GB - GA, gz1 - gz0),
        gy = z => GA + ((z - gz0) / (gz1 - gz0)) * (GB - GA);
      const gal = O('Conveyor Gallery', 'deco');
      box(gal, P(12, (GA + GB) / 2 - 0.1, (gz0 + gz1) / 2), v3(1.2, 0.1, gL / 2), 'egRust', 0, gAng, 0);
      box(gal, P(12, (GA + GB) / 2 + 2.5, (gz0 + gz1) / 2), v3(1.3, 0.08, gL / 2), 'egRust', 0, gAng, 0, NS);
      const n = 13,
        seg = gL / n;
      for (let i = 0; i < n; i++) {
        const zc = gz0 + ((i + 0.5) * (gz1 - gz0)) / n,
          yc = gy(zc) + 1.2;
        for (const x of [10.85, 13.15]) {
          if (R() < 0.35) continue;
          box(gal, P(x, yc, zc), v3(0.05, 1.15, seg / 2 - 0.05), 'egRust', 0, gAng, 0, NS);
        }
      }
      GAP('Into the Conveyor Gallery', P(12, GA + 1.2, gz0 + 0.3), Z, 0.95, 0.95, X);
      GAP('Out of the Conveyor Gallery', P(12, GB + 1.2, gz1 - 0.3), Z, 0.95, 0.95, X);
      for (const z of [-4, 6]) {
        const yb = gy(z) - 0.2;
        for (const x of [10.9, 13.1]) pole('Gallery Trestle', x, z, Y, yb, 0.16, 'egRust');
        B(O('Trestle Cap', 'deco'), 10.6, 13.4, yb - 0.3, yb, z - 0.2, z + 0.2, 'egRust', NS);
      }
      lamp('Yard Lamp', P(-6, 13, -22), 0xffc890, 9, 16);
    }

    // ---------------------------------------------------------------- the tower on the point
    {
      // three stepped blocks: x 3..17, z 16..30 to 20 (floors 12, 16); x 5..15, z 20..30 to 28 (floor 24); x 6.5..13.5,
      // z 22.5..29.5 to 34; an atrium shaft through all of it, open at the top; pilotis on the ground floor's sea side
      const at = [8.5, 11.5, 23.5, 26.5];
      const blk = (x0, x1, z0, z1, y0, floors, top, mat, open) => {
        const ys = [y0, ...floors, top];
        floors.concat(top).forEach(y => {
          slab(O(y === top ? 'Tower Roof' : 'Tower Floor', 'deco'), x0, x1, y - 0.3, y, z0, z1, [at], 'egConc');
          flat('Down the Atrium', at[0], at[1], at[2], at[3], y - 0.15);
        });
        for (const [ax, e, a0, a1, nrm] of [
          ['x', z0, x0, x1, -1],
          ['x', z1, x0, x1, 1],
          ['z', x0, z0, z1, -1],
          ['z', x1, z0, z1, 1]
        ]) {
          const h = [];
          for (let k = 0; k < ys.length - 1; k++) {
            if (open && k === 0 && nrm === 1 && ax === 'x') continue;
            h.push(...wins(a0 + 0.4, a1 - 0.4, 2.4, 1.6, ys[k] + 0.9, ys[k + 1] - 0.8));
          }
          const lo = open && ax === 'x' && nrm === 1 ? ys[1] - 0.3 : y0;
          const w = face('Tower Facade', ax, e, a0, a1, lo, top, h, mat, nrm);
          glaze(O('Tower Glass', 'deco'), h, ax, e, 0.3, 'Through the Tower Window');
        }
      };
      blk(3, 17, 16, 30, Y, [12, 16], 20, 'egStucco', true);
      const pil = [3.3, 7, 10.5, 14, 16.7];
      pil.forEach((x, i) => {
        pole('Pilotis', x, 29.4, Y, 11.7, 0.25);
        if (i) hole('Under the Tower', 'x', 29.9, pil[i - 1] + 0.3, x - 0.3, Y, 11.7);
      });
      blk(5, 15, 20, 30, 20, [24], 28, 'egStuccoPale', false);
      blk(6.5, 13.5, 22.5, 29.5, 28, [], 34, 'egStucco', false);
      // balconies on the sea and west faces
      const bc = (x0, x1, z0, z1, y, ax, side) => {
        const o = O('Balcony', 'deco');
        B(o, x0, x1, y - 0.2, y, z0, z1, 'egConc');
        if (ax === 'x') rail(o, P(x0, y, side), P(x1, y, side), 1);
        else rail(o, P(side, y, z0), P(side, y, z1), 1);
      };
      for (const y of [12, 16]) {
        bc(4, 8, 30.15, 31.8, y, 'x', 31.7);
        bc(12, 16, 30.15, 31.8, y, 'x', 31.7);
        bc(1.2, 2.85, 18, 22, y, 'z', 1.3);
        bc(1.2, 2.85, 25, 29, y, 'z', 1.3);
      }
      bc(6, 10, 30.15, 31.8, 24, 'x', 31.7);
      bc(3.2, 4.85, 23, 28, 24, 'z', 3.3);
      // the observation deck off the crown, the mast, roof machinery
      const od = O('Observation Deck', 'deco');
      B(od, 7, 13, 31.3, 31.5, 29.5, 32.5, 'egConc');
      rail(od, P(7, 31.5, 32.4), P(13, 31.5, 32.4));
      pole('Radio Mast', 10, 23.2, 34, 42, 0.15, 'egSteel');
      const rm = O('Roof Machinery', 'deco');
      B(rm, 5.5, 8, 28, 29.6, 20.5, 22, 'egRust');
      B(rm, 3.5, 6, 20, 21.4, 16.5, 18, 'egRust');
      // the old lift frame on the east face
      for (const [x, z] of [
        [17.3, 21],
        [19.5, 21],
        [17.3, 24],
        [19.5, 24]
      ])
        pole('Lift Frame Post', x, z, Y, 30, 0.12, 'egRust');
      const lf = O('Lift Frame', 'deco');
      for (let y = 12; y <= 30; y += 4.5) {
        B(lf, 17.2, 19.6, y - 0.15, y, 20.9, 21.1, 'egRust', NS);
        B(lf, 17.2, 19.6, y - 0.15, y, 23.9, 24.1, 'egRust', NS);
        B(lf, 19.4, 19.6, y - 0.15, y, 21, 24, 'egRust', NS);
        if (y < 30) GAP('Through the Lift Frame', P(19.5, y + 2.2, 22.5), X, 1.3, 2.0, Z);
      }
      lamp('Tower Light', P(10, 17.5, 25), 0xffc890, 10, 16);
    }

    // ---------------------------------------------------------------- the park: a steel coaster and what is left round it
    {
      // the ground under a point (for the coaster's columns)
      const ground = (x, z) => {
        if (x > 28 && x < 64 && z > -40 && z < 30) return PK;
        if (x >= 20 && x <= 28 && z > -40 && z < 10) return RV;
        if (x >= 20 && x <= 28 && z >= 10 && z < 13) return 0.6;
        if (x >= 20 && x <= 28 && z >= 13 && z < 20) return 0.3;
        if (x < 20 && z > -40 && z < 14) return Y;
        return 0;
      };
      // the track as a path, sampled every ~2.5 m: [x, y, z, lat?]
      const pts = [];
      const push = (x, y, z, loop) => {
        const l = pts[pts.length - 1];
        if (l && Math.hypot(x - l[0], y - l[1], z - l[2]) < 0.05) return;
        pts.push([x, y, z, loop]);
      };
      const ease = t => (1 - Math.cos(Math.PI * t)) / 2;
      const line = (a, b, ya, yb, f = t => t) => {
        const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.5));
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          push(a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * f(t), a[1] + (b[1] - a[1]) * t);
        }
      };
      const arc = (cx, cz, r, a0, a1, ya, yb) => {
        const n = Math.max(2, Math.round((Math.abs(a1 - a0) * r) / 2.5));
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            a = a0 + (a1 - a0) * t;
          push(cx + Math.cos(a) * r, ya + (yb - ya) * t, cz + Math.sin(a) * r);
        }
      };
      const PI = Math.PI;
      line([39, -20], [39, -32], 8.6, 8.6);
      arc(44, -32, 5, PI, 1.5 * PI, 8.6, 9);
      line([44, -37], [52, -37], 9, 9);
      arc(52, -32, 5, 1.5 * PI, 2 * PI, 9, 9.3);
      const lift0 = pts.length;
      line([57, -32], [57, -12], 9.3, 24, ease);
      const lift1 = pts.length;
      arc(51, -12, 6, 0, PI / 2, 24, 23.5);
      line([51, -6], [32, -6], 23.5, 7, ease);
      arc(32, 2, 8, -PI / 2, -PI, 7, 4.6);
      line([24, 2], [24, 16], 4.6, 3.4);
      line([24, 16], [24, 24], 3.4, 11, ease);
      arc(32, 24, 8, PI, PI / 2, 11, 12);
      line([32, 32], [46, 32], 12, 12);
      const hx0 = pts.length;
      arc(46, 39, 7, -PI / 2, 3 * PI, 12, 3.6);
      const hx1 = pts.length;
      line([39, 39], [39, 28], 3.6, 6);
      line([39, 28], [39, 17], 6, 6, t => Math.sin(PI * t) * (6 / 6) + 0 * t);
      for (let i = 0; i < pts.length; i++)
        if (pts[i][2] < 28 && pts[i][2] > 17 && i >= hx1) pts[i][1] = 6 + Math.sin(PI * ((28 - pts[i][2]) / 11)) * 6;
      line([39, 17], [38.2, 12.5], 6, 6);
      const lp0 = pts.length;
      for (let i = 1; i <= 14; i++) {
        const th = (i / 14) * 2 * PI;
        push(38.2 + 1.6 * (i / 14), 11 - 5 * Math.cos(th), 12.5 - 5 * Math.sin(th), true);
      }
      const lp1 = pts.length;
      line([39.8, 12.5], [39, 2], 6, 6.6);
      line([39, 2], [39, -20], 6.6, 8.6);
      // draw and tag it: rails, ties, a spine; each three samples an over/under (not the loop or the lift's steep part)
      const lat = [],
        dn = [];
      for (let i = 0; i < pts.length; i++) {
        const a = pts[Math.max(0, i - 1)],
          b = pts[Math.min(pts.length - 1, i + 1)];
        const d = v3(b[0] - a[0], b[1] - a[1], b[2] - a[2]),
          dl = Math.hypot(d.x, d.y, d.z) || 1;
        d.x /= dl;
        d.y /= dl;
        d.z /= dl;
        let l;
        if (pts[i][3]) l = v3(1, 0, 0);
        else {
          const h = Math.hypot(d.x, d.z) || 1;
          l = v3(-d.z / h, 0, d.x / h);
          // bank into the turn: the heading's change over the neighbours
          const p0 = pts[Math.max(0, i - 2)],
            p2 = pts[Math.min(pts.length - 1, i + 2)];
          const h0 = Math.atan2(pts[i][2] - p0[2], pts[i][0] - p0[0]),
            h1 = Math.atan2(p2[2] - pts[i][2], p2[0] - pts[i][0]);
          let dh = h1 - h0;
          while (dh > PI) dh -= 2 * PI;
          while (dh < -PI) dh += 2 * PI;
          const bk = Math.max(-0.75, Math.min(0.75, dh * 1.6));
          l = v3(l.x * Math.cos(bk), Math.sin(bk) * (dh > 0 ? 1 : 1), l.z * Math.cos(bk));
        }
        lat.push(l);
        // down: d x l
        dn.push(v3(d.y * l.z - d.z * l.y, d.z * l.x - d.x * l.z, d.x * l.y - d.y * l.x));
      }
      const off = (i, s, k) =>
        v3(pts[i][0] + lat[i].x * s + dn[i].x * k, pts[i][1] + lat[i].y * s + dn[i].y * k, pts[i][2] + lat[i].z * s + dn[i].z * k);
      let cur = null,
        cnt = 0;
      const flush = () => {
        cur = null;
        cnt = 0;
      };
      for (let i = 0; i < pts.length - 1; i++) {
        const inLoop = i >= lp0 - 1 && i < lp1,
          steep =
            Math.abs(pts[i + 1][1] - pts[i][1]) / Math.max(0.1, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][2] - pts[i][2])) > 1.2;
        if (inLoop || steep || !cur || cnt >= 3) {
          if (inLoop || steep) {
            cur = O(inLoop ? 'Coaster Loop' : 'Coaster Track', 'deco');
            cnt = 99;
          } else {
            const j = Math.min(pts.length - 1, i + 3),
              ys = pts.slice(i, j + 1).map(p => p[1]);
            cur = O('Coaster Track', 'overunder', {
              obstacle: {
                a: v3(pts[i][0], 0, pts[i][2]),
                b: v3(pts[j][0], 0, pts[j][2]),
                under: Math.min(...ys) - 0.75,
                over: Math.max(...ys) + 0.25,
                ...(Math.min(...ys) > 10 ? { floor: Math.min(...ys) - 9 } : {})
              }
            });
            cnt = 0;
          }
        }
        cnt++;
        pipe(cur, off(i, -0.6, 0), off(i + 1, -0.6, 0), 0.05, 'egRail');
        pipe(cur, off(i, 0.6, 0), off(i + 1, 0.6, 0), 0.05, 'egRail');
        pipe(cur, off(i, 0, 0.5), off(i + 1, 0, 0.5), 0.17, 'egCoaster');
        pipe(cur, off(i, -0.6, 0.06), off(i, 0.6, 0.06), 0.06, 'egCoaster', NS);
        pipe(cur, off(i, -0.6, 0.06), off(i, 0, 0.5), 0.04, 'egCoaster', NS);
        pipe(cur, off(i, 0.6, 0.06), off(i, 0, 0.5), 0.04, 'egCoaster', NS);
      }
      GAP('Through the Loop', P(39, 11, 12.5), X, 3.6, 3.6, Z);
      // columns: every other sample, down to the ground, unless another part of the track is under it
      for (let i = 0; i < pts.length; i += 2) {
        if (i >= hx0 && i < hx1) continue;
        if (i >= lp0 && i < lp1) continue;
        const [x, y, z] = pts[i],
          g = ground(x, z),
          s = off(i, 0, 0.6);
        if (s.y - g < 1.4) continue;
        if (x > 33.8 && x < 44.2 && z > -33.2 && z < -18.8) continue; // on the station deck
        if (pts.some((p, k) => Math.abs(k - i) > 3 && p[1] < y - 0.5 && Math.hypot(p[0] - x, p[2] - z) < 1.8)) continue;
        if (x > 19.5 && x < 28.5 && z > 4.6 && z < 7.4) continue; // the footbridge
        const o = O('Coaster Column', 'pole');
        pipe(o, P(s.x, g, s.z), s, 0.22, 'egCoaster');
        if (s.y - g > 9) pipe(o, P(s.x - lat[i].x * 1.4, g, s.z - lat[i].z * 1.4), P(s.x, s.y - 2, s.z), 0.1, 'egCoaster', NS);
      }
      // the helix hangs off the sea stack on arms; the loop stands on two A-frames
      const hs = land('Helix Stack', 43, 49, 36, 42, 14.5, 'egRockTop');
      for (const [ax, e, a, b, out] of [
        ['z', 43, 36, 42, -1],
        ['z', 49, 36, 42, 1],
        ['x', 36, 43, 49, -1],
        ['x', 42, 43, 49, 1]
      ])
        cliff('Helix Stack Cliff', ax, e, a, b, out, 0, 14.5, 0.4);
      const arms = O('Helix Arms', 'deco');
      for (let i = hx0; i < hx1; i += 2) {
        const s = off(i, 0, 0.55),
          ax = s.x - 46,
          az = s.z - 39,
          r = Math.hypot(ax, az) || 1;
        pipe(arms, P(46 + (ax / r) * 3.2, s.y, 39 + (az / r) * 3.2), s, 0.12, 'egCoaster', NS);
      }
      const lpf = O('Loop Frame', 'deco');
      for (const z of [7.5, 17.5])
        for (const sx of [-1, 1]) pipe(lpf, P(39 + sx * 0.9, 11, z), P(39 + sx * 3.6, PK, z), 0.16, 'egCoaster', NS);
      boulders(41, 51, 34, 44, 8, 0.6, 1.8);
      // the station: a deck on stilts, a platform, a roof half fallen in, a stalled train
      const sd = O('Station Deck', 'deco');
      B(sd, 34, 44, Y - 0.3, Y, -33, -19, 'egWood');
      for (const x of [34.5, 43.5]) for (const z of [-32.5, -26, -19.5]) pole('Station Stilt', x, z, PK, Y - 0.3, 0.2, 'egWood');
      B(sd, 40.2, 43.5, Y, Y + 0.9, -31, -21, 'egConc');
      const sr = O('Station Roof', 'deco');
      slab(sr, 34, 44, 12.1, 12.3, -33, -19, [[34, 39, -27, -21]], 'egRust');
      box(sr, P(36.5, 9.7, -24), v3(2.4, 0.1, 2.6), 'egRust', 0.1, 0.45, 0.3);
      for (const x of [34.3, 43.7]) for (const z of [-32.7, -26, -19.3]) pole('Station Post', x, z, Y, 12.1, 0.12, 'egRust');
      flat('Through the Station Roof', 35, 38.8, -26.8, -21.2, 12.2);
      const tn = O('Stalled Train', 'deco');
      for (let k = 0; k < 3; k++) B(tn, 38.3, 39.7, 8.7, 9.6, -30 + k * 2.6, -28 + k * 2.6, k ? 'egPaintRed' : 'egPaintYellow');
      // the maintenance bridge over the ravine from the yard to the station
      OU('Maintenance Bridge', P(20, 0, -28), P(34, 0, -28), Y - 0.35, Y + 1.5);
      const mb = O('Maintenance Bridge Deck', 'deco');
      B(mb, 20, 34, Y - 0.35, Y - 0.1, -29, -27, 'egRust', NS);
      for (const z of [-29, -27]) {
        pipe(mb, P(20, Y + 1.4, z), P(34, Y + 1.4, z), 0.06, 'egRust', NS);
        for (let x = 20; x <= 34; x += 2) pipe(mb, P(x, Y - 0.1, z), P(x + (x < 34 ? 1 : 0), Y + 1.4, z), 0.04, 'egRust', NS);
      }
      for (const z of [-29, -27]) pole('Bridge Leg', 31, z, PK, Y - 0.35, 0.12, 'egRust');
      // the footbridge over the ravine to a stair tower in the park
      OU('Footbridge', P(20, 0, 6), P(28, 0, 6), Y - 0.3, Y + 1.1);
      const fb = O('Footbridge Deck', 'deco');
      B(fb, 20, 28.5, Y - 0.3, Y, 5.2, 6.8, 'egConc', NS);
      rail(fb, P(20, Y, 5.25), P(28.5, Y, 5.25));
      rail(fb, P(20, Y, 6.75), P(28.5, Y, 6.75));
      for (const [x, z] of [
        [28.2, 4],
        [31, 4],
        [28.2, 8],
        [31, 8]
      ])
        pole('Stair Tower Post', x, z, PK, Y + 1.2, 0.1, 'egRust');
      const ft = O('Park Stair Tower', 'deco');
      B(ft, 28, 31.2, Y - 0.25, Y, 4, 8, 'egWood');
      B(ft, 28, 31.2, 5.85, 6.1, 4, 8, 'egWood');
      GAP('Through the Stair Tower', P(31.1, 4.95, 6), X, 1.7, 0.75, Z);
      // the dark ride: a windowless box, its doors, a winding inside, a hole in the roof
      const DR = [44, 56, 0, 10],
        DT = 10;
      face('Dark Ride Wall', 'z', 44, 0, 10, PK, DT, [[2, 5, PK, PK + 2.8]], 'egStuccoBlue', -1);
      hole('Into the Dark Ride', 'z', 44, 2, 5, PK, PK + 2.8);
      face('Dark Ride Wall', 'x', 10, 44, 56, PK, DT, [[50, 53, PK, PK + 2.8]], 'egStuccoBlue', 1);
      hole('Out of the Dark Ride', 'x', 10, 50, 53, PK, PK + 2.8);
      face('Dark Ride Wall', 'z', 56, 0, 10, PK, DT, [], 'egStuccoBlue', 1);
      face('Dark Ride Wall', 'x', 0, 44, 56, PK, DT, [], 'egStuccoBlue', -1);
      const di = O('Dark Ride Inside', 'deco');
      wallZ(di, 0, 7.5, 48, PK, DT - 0.3, [], 'egDark', 0.2);
      wallZ(di, 2.5, 8, 52, PK, DT - 0.3, [], 'egDark', 0.2);
      decal(di, 44.1, 55.9, 0.1, 9.9, PK, 'egDark');
      slab(O('Dark Ride Roof', 'deco'), DR[0], DR[1], DT - 0.3, DT, DR[2], DR[3], [[49, 51, 1, 4]], 'egConcDark');
      flat('Through the Dark Ride Roof', 49, 51, 1, 4, DT - 0.15);
      // the swing ride: a pole, a round canopy, chains with seats
      pole('Swing Ride Pole', 53, 20, PK, 14.4, 0.25, 'egRust');
      const sg = O('Swing Ride Canopy', 'overunder', {
        round: { c: v3(53, 0, 20), r: 4.5, under: 13.2, over: 14.6 },
        obstacle: { a: v3(48.5, 0, 20), b: v3(57.5, 0, 20), under: 13.2, over: 14.6 }
      });
      for (let i = 0; i < 4; i++) box(sg, P(53, 13.5, 20), v3(4.2, 0.12, 1.75), 'egCanvas', (i * PI) / 4);
      sg.vis.push({ shape: 'pipe', a: P(53, 13.6, 20), b: P(53, 14.6, 20), r: 4.4, mat: 'egCanvas', cone: true });
      const ss = O('Swing Seats', 'deco');
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * 2 * PI,
          x = 53 + Math.cos(a) * 4,
          z = 20 + Math.sin(a) * 4,
          y = PK + 1.2 + R() * 0.8;
        pipe(ss, P(x, 13.4, z), P(x, y + 0.08, z), 0.012, 'egRust', ND);
        B(ss, x - 0.25, x + 0.25, y, y + 0.08, z - 0.25, z + 0.25, 'egRust', NS);
      }
      // the flume trough on legs along the east side
      OU('Flume Trough', P(59, 0, -20), P(59, 0, 24), 6.9, 8.4);
      const fl = O('Flume', 'deco');
      B(fl, 57.6, 60.4, 6.9, 7.1, -20, 24, 'egPaintWhite', NS);
      B(fl, 57.5, 57.7, 7.1, 8.4, -20, 24, 'egPaintWhite', NS);
      B(fl, 60.3, 60.5, 7.1, 8.4, -20, 24, 'egPaintWhite', NS);
      for (let z = -18; z <= 22; z += 5) pole('Flume Leg', 59, z, PK, 6.9, 0.15, 'egRust');
      // the pier: a deck on piles out over the sea, an end fallen in
      const pr = O('Pier Deck', 'deco');
      slab(pr, 58, 62, 2.2, 2.4, 30, 52, [[58, 62, 46, 48.5]], 'egWood', NS);
      box(pr, P(60, 1.3, 47.2), v3(2, 0.1, 1.3), 'egWood', 0.08, 0.6, 0.1, NS);
      OU('Pier', P(58, 0, 38), P(62, 0, 38), 2.2, 2.4, {});
      rail(pr, P(58.1, 2.4, 30), P(58.1, 2.4, 46));
      rail(pr, P(61.9, 2.4, 30), P(61.9, 2.4, 46));
      for (let z = 32; z <= 52; z += 4) {
        pole('Pier Pile', 58.4, z, 0, 2.2, 0.18, 'egWood');
        pole('Pier Pile', 61.6, z, 0, 2.2, 0.18, 'egWood');
        if (z < 52 && z !== 44) GAP('Under the Pier', P(60, 1.1, z + 2), Z, 1.4, 1.0, X);
      }
      // kiosks with sagging awnings
      for (const [x, z] of [
        [33, -12],
        [48, -16],
        [34, 14],
        [46, 24]
      ]) {
        const k = O('Kiosk', 'deco');
        B(k, x - 1.5, x + 1.5, PK, PK + 2.6, z - 1.2, z + 1.2, R() < 0.5 ? 'egStuccoPale' : 'egStuccoBlue');
        box(k, P(x, PK + 2.5, z + 1.9), v3(1.6, 0.04, 0.8), 'egCanvas', 0, -0.3 - R() * 0.25, 0);
      }
      lamp('Park Light', P(40, 9, -26), 0xffb070, 10, 16);
      lamp('Pier Light', P(60, 5, 40), 0xffc890, 8, 14);
    }

    // ---------------------------------------------------------------- the promenade, the hill, the green
    {
      const pr = O('Promenade Rail', 'deco');
      rail(pr, P(-60, Y, 13.8), P(-16.5, Y, 13.8));
      rail(pr, P(-2, Y, 13.8), P(19.5, Y, 13.8));
      for (let x = -56; x < 18; x += 9) if (x < -18 || x > -1) post(x, Y, 12.9);
      for (const x of [-52, -40, -28, -9, 0]) palm(x + R() * 2, Y, 11.2);
      // a pergola on the promenade
      const pg = O('Pergola', 'deco');
      for (const x of [-15, -11, -7]) for (const z of [10.4, 13.2]) pole('Pergola Post', x, z, Y, Y + 2.8, 0.1, 'egConc');
      OU('Pergola', P(-15.3, 0, 11.8), P(-6.7, 0, 11.8), Y + 2.8, Y + 3.1);
      for (const z of [10.4, 13.2]) B(pg, -15.3, -6.7, Y + 2.6, Y + 2.8, z - 0.1, z + 0.1, 'egWood', NS);
      for (let x = -15.2; x <= -6.8; x += 0.6) B(pg, x - 0.06, x + 0.06, Y + 2.8, Y + 3, 10.1, 13.5, 'egWood', NS);
      for (let i = 0; i < 9; i++) bush(-15 + R() * 8, Y + 2.9, 10.5 + R() * 3, 0.6, 'egVine');
      // benches
      for (const x of [-46, -34, 6, 14]) {
        const b = O('Bench', 'deco');
        B(b, x - 0.9, x + 0.9, Y + 0.42, Y + 0.48, 11.2, 11.65, 'egWood');
        B(b, x - 0.9, x + 0.9, Y + 0.48, Y + 0.95, 11.6, 11.7, 'egWood', NS);
        for (const dx of [-0.75, 0.75]) B(b, x + dx - 0.05, x + dx + 0.05, Y, Y + 0.42, 11.25, 11.6, 'egRust', NS);
      }
      // the pavilion on the hill
      for (const [x, z] of [
        [-5, -47],
        [1, -47],
        [-5, -42],
        [1, -42]
      ])
        pole('Pavilion Column', x, z, HL, HL + 2.8, 0.18, 'egConc');
      B(O('Pavilion Roof', 'deco'), -5.6, 1.6, HL + 2.8, HL + 3.05, -47.6, -41.4, 'egConcDark');
      // umbrella pines and scrub
      for (const [x, z, y] of [
        [-50, -46, HL],
        [-34, -48, HL],
        [-18, -45, HL],
        [8, -49, HL],
        [36, -46, HL],
        [52, -48, HL],
        [-14, 6, Y],
        [-4, -14, Y],
        [0, 6, Y],
        [-8, 21, 4.5],
        [33, 24, PK],
        [-10, 36, 13]
      ])
        pine(x, y, z, 8 + R() * 3, 3 + R());
      for (let i = 0; i < 46; i++) {
        const x = -60 + R() * 122,
          z = -53 + R() * 12;
        if (x > 21 && x < 27) continue;
        bush(x, HL, z, 1 + R(), 'egShrub');
      }
      for (const [x, z, y] of [
        [-58, 12.4, Y],
        [-61, 12, Y],
        [-14, 16, 4.5],
        [-6, 19, 4.5],
        [18, 12.5, Y],
        [-1, 17, Y],
        [29.5, -10, PK],
        [62, -36, PK],
        [30, 27, PK],
        [-12, 34, 13],
        [-14, -26, Y],
        [7, -19, Y],
        [21, -38, RV],
        [26, -20, RV]
      ])
        bush(x, y, z, 1.2 + R(), R() < 0.5 ? 'egShrub' : 'egVine');
    }

    return K.done({
      id: 'edge',
      title: 'The Edge',
      theme: 'coast',
      zones,
      spawn: { pos: v3(-8, Y + 0.03, -3), yaw: -Math.PI / 2 },
      bounds: { x: [-73, 75], z: [-63, 53] }
    });
  }

  S.buildEdge = buildEdge;
})(typeof window !== 'undefined' ? window : globalThis);
