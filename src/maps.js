// Maps. Pure JS (runs in Node for tests, in the browser after sim.js). A map is what buildPlayground() returns:
// { objs, prims, zones, spawn, bounds } plus id / title / theme. Objects carry collision prims, `vis` shapes for the
// view, and the tags the trick detector reads: `obstacle` (over/under line), `round`, `gap`, kind 'pole' capsules,
// kind 'wall' / 'building' for wall rides, kind 'pilot'. Nothing here is special-cased by name in the detector.
(function (root) {
  const S = root.Sim,
    { v3, makeBox, makeCapsule, makeSphere } = S;
  function kit(base) {
    // base: an existing map to add to (its objects keep their ids)
    const objs = base ? base.objs : [];
    let nid = objs.reduce((m, o) => Math.max(m, o.id + 1), 0);
    let grp = null; // objects made inside together() are one piece in the map editor (a play unit and its roof and slide)
    const O = (name, kind, extra = {}) => {
      const o = { id: nid++, name, kind, prims: [], vis: [], ...extra };
      if (grp != null) o.grp = grp;
      objs.push(o);
      return o;
    };
    const together = fn => {
      const was = grp;
      grp = nid;
      try {
        return fn();
      } finally {
        grp = was;
      }
    };
    const box = (o, c, h, mat, ry = 0, rx = 0, rz = 0, opts = {}) => {
      const b = makeBox(c, h, ry, rx, rz);
      if (opts.noSurvey) b.leaf = true;
      if (!opts.noCollide) o.prims.push(b);
      if (!opts.noDraw) o.vis.push({ shape: 'box', c, h, mat, euler: [rx, ry, rz], ...opts });
      return b;
    }; // noDraw: a collider nothing is drawn for (a smooth skin is drawn over it)
    const pipe = (o, a, b, r, mat, opts = {}) => {
      if (!opts.noCollide) {
        const c = makeCapsule(a, b, r);
        if (opts.leafSolid || opts.noSurvey) c.leaf = true;
        o.prims.push(c);
      }
      /* leaf: solid, but never a pole or an over/under of its own */ if (!opts.noDraw)
        o.vis.push({ shape: 'pipe', a, b, r, mat, ...opts });
    };
    // a drawn cone's collision (conifer tiers): capsules stacked up the axis, each as wide as fits inside the cone at its
    // top (k: share of the drawn radius, the bough tips give), the lowest resting on the base; leaf: not a pole, not surveyed
    // Each band also gets three level spokes (60° apart) out to the boughs' edge: a vertical stack alone leaves the wide rim
    // of each tier (most of a cone's volume) flyable. All of it stays inside the drawn cone.
    const coneSolid = (o, a, b, R, k = 0.95, n = 5) => {
      const H = b.y - a.y,
        ca = H / Math.hypot(H, R),
        rho = y => k * R * (1 - (y - a.y) / H),
        push = c => {
          c.leaf = true;
          o.prims.push(c);
        };
      for (let i = 0; i < n; i++) {
        const sa = (0.9 * i) / n,
          sb = (0.9 * (i + 1)) / n,
          r = rho(a.y + H * sb) * ca,
          ya = a.y + H * sa + r,
          yb = Math.max(ya, a.y + H * sb);
        push(makeCapsule(v3(a.x, ya, a.z), v3(a.x, yb, a.z), r));
        const hb = Math.min(0.45, (H * 0.9) / n / 2),
          ym = a.y + H * sa + hb,
          L = rho(ym) - hb / ca;
        if (L > hb)
          for (let j = 0; j < 3; j++) {
            const t = (j * Math.PI) / 3,
              dx = Math.cos(t) * L,
              dz = Math.sin(t) * L;
            push(makeCapsule(v3(a.x - dx, ym, a.z - dz), v3(a.x + dx, ym, a.z + dz), hb));
          }
      }
    };
    const ball = (o, c, r, mat, opts = {}) => {
      if (!opts.noCollide) {
        const b = makeSphere(c, r);
        if (opts.leafSolid) b.leaf = true;
        o.prims.push(b);
      }
      o.vis.push({ shape: 'sphere', c, r, mat, ...opts });
    };
    // a glowing strip: seen, never hit
    const neon = (o, c, h, mat = 'neonPink', ry = 0) => box(o, c, h, mat, ry, 0, 0, { noCollide: true, glow: true });
    // a flat round slab (drawn as a disc, collides as a box a little inside its rim)
    const disc = (o, c, r, th, mat) => {
      o.prims.push(makeBox(c, v3(r * 0.74, th, r * 0.74)));
      o.vis.push({ shape: 'disc', c, r, th, mat });
    };
    const done = extra => {
      const all = [];
      for (const o of objs)
        for (const p of o.prims) {
          p.owner = o.id;
          all.push(p);
        }
      return { objs, prims: all, ...extra };
    };
    return { objs, O, box, pipe, ball, neon, disc, done, together, coneSolid };
  }
  // the pilot figure (the same person as on the playground): legs to fly between, a head to fly over, a face to punch
  function addPilot(K, PX, PZ) {
    const { O, box, pipe, ball } = K,
      pl = O('Pilot', 'pilot');
    pipe(pl, v3(PX - 0.36, 0, PZ), v3(PX - 0.1, 0.88, PZ), 0.07, 'jeans');
    pipe(pl, v3(PX + 0.36, 0, PZ), v3(PX + 0.1, 0.88, PZ), 0.07, 'jeans');
    pl.obstacle = { a: v3(PX - 0.26, 0, PZ), b: v3(PX + 0.26, 0, PZ), under: 0.55, over: 1.95 };
    pipe(pl, v3(PX, 0.9, PZ), v3(PX, 1.42, PZ), 0.19, 'hoodie');
    pipe(pl, v3(PX - 0.24, 1.38, PZ), v3(PX - 0.14, 1.12, PZ - 0.28), 0.05, 'hoodie');
    pipe(pl, v3(PX + 0.24, 1.38, PZ), v3(PX + 0.14, 1.12, PZ - 0.28), 0.05, 'hoodie');
    box(pl, v3(PX, 1.13, PZ - 0.33), v3(0.13, 0.08, 0.05), 'radio');
    ball(pl, v3(PX, 1.66, PZ), 0.12, 'skin');
    box(pl, v3(PX, 1.69, PZ - 0.1), v3(0.11, 0.045, 0.05), 'goggles', 0, 0, 0, { noCollide: true });
    pipe(pl, v3(PX, 1.74, PZ + 0.02), v3(PX, 1.8, PZ + 0.02), 0.115, 'hoodie', { noCollide: true });
  }

  // =============================================================== The Trick Park (on both maps)
  // A test ground for the tricks and their detection, one clean example of each kind of object with room round it, so a
  // pilot (or the data) can tell exactly what was flown: an over/under lane of four bars at known heights, a big empty
  // box for open-air tricks, lone poles of three thicknesses and a pair for figure-8s, gap gates of three widths, a
  // ceiling slab to tap, a long smooth wall to ride and a tall tower to dive. Every name says its size, so the
  // "what counted" list (Z) reads like a lab sheet. It is built outward from the map's edge at x = X0, away from the map
  // (dir -1 = towards -x). M = the map's materials.
  function trickPark(K, X0, Z0, dir, M) {
    const { O, box, pipe } = K,
      X = lx => X0 + dir * lx,
      Zw = lz => Z0 + lz,
      n = v3(-dir, 0, 0);
    const mark = (o, c, h) => box(o, c, h, M.accent, 0, 0, 0, { noCollide: true, glow: M.glow, decal: 1 });
    // the over/under lane: bars 2.6 m wide, across the lane, at 1.0 / 1.6 / 2.2 / 3.0 m
    [
      [4, 1.0],
      [10, 1.6],
      [16, 2.2],
      [22, 3.0]
    ].forEach(([lx, h]) => {
      const x = X(lx),
        za = Zw(-13.3),
        zb = Zw(-10.7),
        r = 0.04;
      const o = O(`Test Bar ${h.toFixed(1)} m`, 'overunder', { obstacle: { a: v3(x, 0, za), b: v3(x, 0, zb), under: h - r, over: h + r } });
      for (const z of [za, zb]) pipe(o, v3(x, 0, z), v3(x, h, z), 0.035, M.post);
      pipe(o, v3(x, h, za), v3(x, h, zb), r, M.bar);
      mark(o, v3(x, 0.006, Zw(-12)), v3(0.03, 0.004, 1.3));
    });
    // gap gates of three widths along the lane's far side
    [
      [6, 0.7, 1.0],
      [12, 1.1, 1.4],
      [18, 1.6, 1.9]
    ].forEach(([lx, w, hh]) => {
      const x = X(lx),
        z = Zw(-19),
        o = O(`Gap Gate ${w.toFixed(1)} m`, 'overunder'),
        t = 0.05;
      for (const s of [-1, 1]) box(o, v3(x, hh / 2, z + s * (w / 2 + t)), v3(t, hh / 2, t), M.post);
      box(o, v3(x, hh + t, z), v3(t, t, w / 2 + 2 * t), M.bar);
      o.obstacle = { a: v3(x, 0, z - w / 2), b: v3(x, 0, z + w / 2), under: hh, over: hh + 2 * t };
      O(`Gap Gate ${w.toFixed(1)} m opening`, 'gap', {
        gap: { c: v3(x, hh / 2, z), n: v3(1, 0, 0), hu: w / 2, hv: hh / 2, u: v3(0, 0, 1) }
      });
    });
    // knife slots (owner, 2026-11-20: Knife Edge only through narrow gaps): plywood panels with a tall narrow slot, 0.2 m (an
    // Air65 knife-edged) and 0.3 m (75-85 mm whoops), across the lane beyond the gap gates
    [
      [24, 0.2],
      [27.5, 0.3]
    ].forEach(([lx, w]) => {
      const x = X(lx),
        z = Zw(-19),
        yc = 1.2,
        sh = 0.35,
        PW = 0.8,
        PH = 1.9,
        t = 0.04,
        o = O(`Knife Slot ${w.toFixed(1)} m`, 'deco');
      box(o, v3(x, PH / 2, z - (w / 2 + (PW - w / 2) / 2)), v3(t, PH / 2, (PW - w / 2) / 2), M.wall);
      box(o, v3(x, PH / 2, z + (w / 2 + (PW - w / 2) / 2)), v3(t, PH / 2, (PW - w / 2) / 2), M.wall);
      box(o, v3(x, (yc - sh) / 2, z), v3(t, (yc - sh) / 2, w / 2), M.wall);
      box(o, v3(x, (yc + sh + PH) / 2, z), v3(t, (PH - yc - sh) / 2, w / 2), M.wall);
      mark(o, v3(x + 0.045, yc + sh + 0.03, z), v3(0.004, 0.02, w / 2));
      O(`Knife Slot ${w.toFixed(1)} m opening`, 'gap', { gap: { c: v3(x, yc, z), n: v3(1, 0, 0), hu: w / 2, hv: sh, u: v3(0, 0, 1) } });
    });
    // the Cube (owner, 2026-11-23: Cube Eject, Loop to Matty): a 1.6 m frame of thin bars open on all four sides and on top, each
    // opening a gap; the top one lies flat (a horizontal gap)
    {
      const o = O('Cube 1.6 m', 'deco'),
        cx = X(28.5),
        cz = Zw(13),
        h = 0.8,
        t = 0.03,
        g = h - 0.08;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(o, v3(cx + sx * h, h, cz + sz * h), v3(t, h, t), M.post);
      for (const y of [t, 2 * h])
        for (const s of [-1, 1]) {
          box(o, v3(cx + s * h, y, cz), v3(t, t, h), M.bar);
          box(o, v3(cx, y, cz + s * h), v3(h, t, t), M.bar);
        }
      for (const s of [-1, 1]) {
        O(`Cube ${s < 0 ? 'west' : 'east'} opening`, 'gap', {
          gap: { c: v3(cx + s * h, h, cz), n: v3(1, 0, 0), hu: g, hv: g, u: v3(0, 0, 1) }
        });
        O(`Cube ${s < 0 ? 'north' : 'south'} opening`, 'gap', {
          gap: { c: v3(cx, h, cz + s * h), n: v3(0, 0, 1), hu: g, hv: g, u: v3(1, 0, 0) }
        });
      }
      O('Cube top opening', 'gap', { gap: { c: v3(cx, 2 * h, cz), n: v3(0, 1, 0), hu: g, hv: g, u: v3(1, 0, 0) } });
    }
    // the open-air box: nothing above it, low corner markers only
    {
      const o = O('Open Air Box', 'deco');
      for (const [a, b] of [
        [2, -4],
        [20, -4],
        [2, 8],
        [20, 8]
      ]) {
        box(o, v3(X(a), 0.15, Zw(b)), v3(0.12, 0.15, 0.12), M.accent);
      }
      mark(o, v3(X(11), 0.006, Zw(-4)), v3(9, 0.004, 0.03));
      mark(o, v3(X(11), 0.006, Zw(8)), v3(9, 0.004, 0.03));
    }
    // lone poles: a trunk, a lamp-post size, a flagpole size, and a pair 2.4 m apart for figure-8s
    [
      [5, 0.18, 4.0, 'Test Pole thick'],
      [11, 0.07, 3.6, 'Test Pole medium'],
      [17, 0.035, 5.0, 'Test Pole thin']
    ].forEach(([lx, r, h, name]) => {
      const o = O(name, 'pole');
      pipe(o, v3(X(lx), 0, Zw(14)), v3(X(lx), h, Zw(14)), r, M.pole);
      mark(o, v3(X(lx), 0.006, Zw(14)), v3(r + 0.25, 0.004, r + 0.25));
    });
    for (const lz of [12.8, 15.2]) {
      const o = O('Figure-8 Pole', 'pole');
      pipe(o, v3(X(23), 0, Zw(lz)), v3(X(23), 3.2, Zw(lz)), 0.06, M.pole);
    }
    // a ceiling to tap: a 3 x 3 m slab 2.3 m up on four posts
    {
      const o = O('Ceiling Slab 2.3 m', 'overunder', {
          obstacle: { a: v3(X(23.5), 0, Zw(0)), b: v3(X(26.5), 0, Zw(0)), under: 2.25, over: 2.35 }
        }),
        cx = X(25),
        cz = Zw(2);
      box(o, v3(cx, 2.3, cz), v3(1.5, 0.05, 1.5), M.slab);
      for (const [a, b] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1]
      ])
        pipe(o, v3(cx + a * 1.45, 0, cz + b * 1.45), v3(cx + a * 1.45, 2.25, cz + b * 1.45), 0.04, M.post);
      mark(o, v3(cx, 2.244, cz), v3(1.2, 0.004, 1.2));
    }
    // the far end: a long smooth wall to ride (3 m tall, 16 m long) and a 14 m tower to dive beside
    {
      const o = O('Test Wall 3 m', 'wall', { wallNormal: n });
      box(o, v3(X(30), 1.5, Zw(-10)), v3(0.2, 1.5, 8), M.wall);
      mark(o, v3(X(30) + n.x * 0.21, 2.99, Zw(-10)), v3(0.006, 0.02, 8));
    }
    {
      const o = O('Dive Tower 14 m', 'building', { wallNormal: n, tall: 14 });
      box(o, v3(X(31), 7, Zw(6)), v3(2, 7, 2.5), M.tower);
      for (let y = 2; y < 14; y += 2) mark(o, v3(X(31) + n.x * 2.01, y, Zw(6)), v3(0.006, 0.02, 2.5));
    }
    return { zone: { shape: 'zone', mat: M.zone, c: v3(X(16), 0.007, Zw(0)), h: v3(16, 0, 21) } };
  }

  // =============================================================== Shared pieces for the newer maps
  // the same three helpers the school uses (a standing frame to fly through, a wall with real window gaps, a bar),
  // for any kit; `glow` pieces are seen, never hit
  function parts(K) {
    const { O, box, pipe, neon } = K;
    const frame = (name, cx, cz, w, hgt, along, mat, glow) => {
      const o = O(name, 'overunder'),
        t = 0.09,
        ax = along === 'x';
      for (const s of [-1, 1])
        box(o, v3(cx + (ax ? s * (w / 2 + t) : 0), hgt / 2, cz + (ax ? 0 : s * (w / 2 + t))), v3(t, hgt / 2, t), mat);
      box(o, v3(cx, hgt + t, cz), v3(ax ? w / 2 + 2 * t : t, t, ax ? t : w / 2 + 2 * t), mat);
      if (glow) neon(o, v3(cx, hgt - 0.015, cz), v3(ax ? w / 2 : 0.02, 0.015, ax ? 0.02 : w / 2), glow);
      o.obstacle = {
        a: v3(cx - (ax ? w / 2 : 0), 0, cz - (ax ? 0 : w / 2)),
        b: v3(cx + (ax ? w / 2 : 0), 0, cz + (ax ? 0 : w / 2)),
        under: hgt,
        over: hgt + 2 * t
      };
      O(name + ' opening', 'gap', {
        gap: { c: v3(cx, hgt / 2, cz), n: ax ? v3(0, 0, 1) : v3(1, 0, 0), hu: w / 2, hv: hgt / 2, u: ax ? v3(1, 0, 0) : v3(0, 0, 1) }
      });
      return o;
    };
    const bar = (name, a, b, r, mat) => {
      const o = O(name, 'overunder', {
        obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: Math.min(a.y, b.y) - r, over: Math.max(a.y, b.y) + r }
      });
      pipe(o, a, b, r, mat);
      return o;
    };
    // a slab you can go over and under (tagged by hand so its line crosses the long way)
    const slabOU = (name, c, h, mat, kind = 'overunder') => {
      const o = O(name, kind),
        along = h.x >= h.z;
      o.obstacle = {
        a: v3(c.x - (along ? h.x : 0), 0, c.z - (along ? 0 : h.z)),
        b: v3(c.x + (along ? h.x : 0), 0, c.z + (along ? 0 : h.z)),
        under: c.y - h.y,
        over: c.y + h.y
      };
      box(o, c, h, mat);
      return o;
    };
    return { frame, bar, slabOU };
  }

  // The park's makers (trees, picnic tables, houses, pickups): used by buildMoose and by the map editor's asset library.
  // trees / houses collect what was made (buildMoose spaces its groves with them).
  function natureKit(K, rr, rnd, trees = [], houses = [], style = {}) {
    const { O, box, pipe, ball, coneSolid } = K;
    const conifer = (x, z, h, r, kind) => {
      const o = O(kind === 'cedar' ? 'Cedar' : 'Hemlock', r <= 0.25 ? 'pole' : 'tree'),
        base0 = h * (kind === 'cedar' ? rr(0.16, 0.26) : rr(0.22, 0.32)),
        R0 = Math.min(3.2, h * 0.13 + r * 1.2),
        base = style.tall ? Math.min(h * 0.5, base0 * 1.55) : base0,
        R = style.tall ? R0 * 0.8 : R0; // style.tall (Moose, after the owner's FPV video, 2026-11-19): bare trunks higher up, slimmer crowns, more sky between them
      pipe(o, v3(x, 0, z), v3(x, h * 0.55, z), r, 'cedarBark');
      pipe(o, v3(x, h * 0.55, z), v3(x, h * 0.92, z), r * 0.6, 'cedarBark', { noCollide: true });
      pipe(o, v3(x, 0, z), v3(x, 0.5 + r, z), r * 1.7, 'cedarBark', { cone: true, noCollide: true }); // the flare at the foot
      const leaf = kind === 'cedar' ? 'cedarLeaf' : 'hemlockLeaf',
        n = 3;
      for (let i = 0; i < n; i++) {
        const y0 = base + (((h - base) * i) / n) * 0.85,
          y1 = Math.min(h, y0 + (h - base) * 0.55),
          Ri = R * (1 - i * 0.26);
        pipe(o, v3(x, y0, z), v3(x, y1, z), Ri, leaf, { cone: true, noCollide: true });
        coneSolid(o, v3(x, y0, z), v3(x, y1, z), Ri);
      }
      {
        const c = S.makeCapsule(v3(x, h * 0.55, z), v3(x, h * 0.92, z), r * 0.6);
        c.leaf = true;
        o.prims.push(c);
      } // the upper trunk inside the crown
      o.round = { c: v3(x, 0, z), r: R, under: base, over: h };
      o.obstacle = { a: v3(x - R, 0, z), b: v3(x + R, 0, z), under: base, over: h };
      trees.push({ x, z, r: Math.max(R0 * 0.5, 1.2) });
      return o;
    }; /* R0: the spacing of the grove is as it was (same trees, same places) */
    // Birch: the trunk ends inside the top clump of leaves and a thin branch reaches every other clump (pilot: the trunk
    // stuck out of the crown). split: two trunks from one foot in a V (the pilot's photo), each with its own crown, and the
    // opening between them is a gap. undefined = the map decides from the spot (a hash, so the map's random numbers, and
    // with them every other tree's place, stay as they were).
    const spot = (x, z) => {
      const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
      return v - Math.floor(v);
    };
    const birch = (x, z, h, split) => {
      if (split === undefined) split = spot(x, z) < 0.35;
      // After the pilot's reference photos: slender white trunks that taper, branches reaching up and out from the upper
      // two thirds, a small clump of leaves at each tip: an airy crown, not a few big balls. The map's random draws are
      // made exactly as before (so every later tree keeps its place); the shape comes from its own seed (the spot).
      const o = O(split ? 'Split Birch' : 'Birch', 'pole'),
        lx = rr(-0.6, 0.6),
        lz = rr(-0.6, 0.6);
      for (let i = 0; i < 4; i++) {
        rr(-1, 1);
        rr(0.62, 0.95);
        rr(-1, 1);
        rr(0.9, 1.4);
      }
      let sd = Math.floor(spot(x * 1.3 + 7, z * 0.7 - 3) * 4294967295) >>> 0 || 1;
      const rn = () => {
          sd = (sd * 1664525 + 1013904223) >>> 0;
          return sd / 4294967296;
        },
        rg = (a, b) => a + (b - a) * rn();
      const lerp = (a, b, f) => v3(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f),
        stems = [];
      if (!split) stems.push({ foot: v3(x, 0, z), top: v3(x + lx, h, z + lz), r: 0.12 });
      else {
        const a = spot(z, x) * Math.PI * 2,
          sx = 0.9 + 0.5 * spot(x + 1, z),
          d = v3(Math.cos(a), 0, Math.sin(a)),
          fork = v3(x, 0.35, z);
        pipe(o, v3(x, 0, z), fork, 0.15, 'birchBark');
        for (const k of [-1, 1])
          stems.push({
            foot: fork,
            top: v3(x + lx * 0.5 + d.x * sx * k * 2.1, h * (k < 0 ? 0.97 : 0.86), z + lz * 0.5 + d.z * sx * k * 2.1),
            r: 0.095
          }); /* a V wide enough to fly between the stems */
        const Y = Math.min(stems[0].top.y, stems[1].top.y),
          y0 = Y * 0.17,
          y1 = Y * 0.31,
          /* below the lowest branches (they start at 0.34) */ at = (st, y) =>
            lerp(st.foot, st.top, (y - st.foot.y) / (st.top.y - st.foot.y));
        const A0 = at(stems[0], y0),
          B0 = at(stems[1], y0),
          w0 = Math.hypot(A0.x - B0.x, A0.z - B0.z);
        const hu = w0 / 2 - 0.095 - 0.07;
        if (hu >= 0.12)
          o.gapAfter = {
            c: v3((A0.x + B0.x) / 2, (y0 + y1) / 2, (A0.z + B0.z) / 2),
            n: v3(-d.z, 0, d.x),
            hu,
            hv: (y1 - y0) / 2 - 0.05,
            u: d
          };
      } /* the V is narrowest at the bottom: measured there, less both trunks and a margin */
      for (const st of stems) {
        const mid = lerp(st.foot, st.top, 0.55);
        mid.x += rg(-0.15, 0.15);
        mid.z += rg(-0.15, 0.15); // a slight bow, tapering
        pipe(o, st.foot, mid, st.r, 'birchBark');
        pipe(o, mid, st.top, st.r * 0.62, 'birchBark', { leafSolid: true });
        const at = f => (f < 0.55 ? lerp(st.foot, mid, f / 0.55) : lerp(mid, st.top, (f - 0.55) / 0.45)),
          nb = split ? 7 : 9,
          ph = rg(0, Math.PI * 2);
        for (let i = 0; i < nb; i++) {
          const f = 0.34 + (0.56 * i) / (nb - 1) + rg(-0.04, 0.04),
            base = at(f),
            ang = ph + i * 2.4 + rg(-0.3, 0.3),
            tilt = (rg(38, 62) * Math.PI) / 180,
            len = (rg(2.4, 3.6) * (1.25 - f * 0.6) * h) / 12;
          const tip = v3(
              base.x + Math.sin(tilt) * Math.cos(ang) * len,
              base.y + Math.cos(tilt) * len,
              base.z + Math.sin(tilt) * Math.sin(ang) * len
            ),
            lr = rg(0.55, 0.9);
          pipe(o, base, tip, 0.04, 'birchBark', { leafSolid: true });
          ball(o, tip, lr, 'birchLeaf', { leafSolid: true });
          ball(o, lerp(base, tip, 0.6), lr * 0.75, 'birchLeaf', { leafSolid: true });
        }
        ball(o, st.top, rg(0.6, 0.85), 'birchLeaf', { leafSolid: true });
      }
      if (o.gapAfter) {
        const g = o.gapAfter;
        delete o.gapAfter;
        O('Split Birch opening', 'gap', { gap: g });
      }
      trees.push({ x, z, r: 1.4 });
      return o;
    }; /* same spacing as before: every other tree keeps its place */
    const shade = (x, z, h) => {
      const o = O('Maple', 'tree'),
        base = h * 0.32,
        R = h * 0.28;
      // a limb from the top of the trunk into every clump of leaves (pilot: leaves floated with no branch)
      pipe(o, v3(x, 0, z), v3(x, base + 1, z), 0.28, 'bark');
      const fork = v3(x, base + 0.8, z);
      for (const [a, b, c, s] of [
        [0, 0.75, 0, 1],
        [0.9, 0.62, 0.5, 0.75],
        [-0.9, 0.6, -0.4, 0.8],
        [0.2, 0.55, -1, 0.7]
      ]) {
        const q = v3(x + a * R, h * b, z + c * R);
        ball(o, q, R * 0.62 * s, 'mapleLeaf', { leafSolid: true });
        pipe(
          o,
          fork,
          v3(fork.x + (q.x - fork.x) * 0.8, fork.y + (q.y - fork.y) * 0.8, fork.z + (q.z - fork.z) * 0.8),
          a === 0 && c === 0 ? 0.2 : 0.13,
          'bark',
          { leafSolid: true }
        );
      }
      o.round = { c: v3(x, 0, z), r: R, under: base + 0.6, over: h };
      o.obstacle = { a: v3(x - R, 0, z), b: v3(x + R, 0, z), under: base + 0.6, over: h };
      trees.push({ x, z, r: R * 0.6 });
      return o;
    };
    const picnic = (x, z, ry) => {
      const o = O('Picnic Table', 'deco'),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, y, w) => v3(x + u * c + w * s, y, z - u * s + w * c);
      box(o, P(0, 0.76, 0), v3(0.9, 0.035, 0.38), 'oldWood', ry);
      for (const w of [-0.68, 0.68]) box(o, P(0, 0.45, w), v3(0.9, 0.03, 0.15), 'oldWood', ry);
      for (const u of [-0.65, 0.65]) for (const w of [-0.6, 0.6]) pipe(o, P(u, 0, w), P(u, 0.74, w * 0.3), 0.025, 'darkMetal');
    };
    const house = (x, z, W, D, ry, col) => {
      const o = O('House', 'building', { tall: 6 }),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, y, w) => v3(x + u * c + w * s, y, z - u * s + w * c),
        H = 2.9;
      box(o, P(0, H / 2, 0), v3(W / 2, H / 2, D / 2), col, ry);
      if (style.lowRoof) {
        // Moose (the owner's photos, 2026-11-19): low single-storey ranch houses under a shallow gable roof (22°)
        const th = (22 * Math.PI) / 180,
          tn = Math.tan(th),
          rise = (D / 2) * tn,
          L = D / 2 + 0.5,
          hw = D / 2 / 2 / Math.cos(th),
          ht = (rise * Math.cos(th)) / 2 + 0.05;
        // the gable: two boxes laid along the roof's slopes, their tops under the roof panels and their lower halves inside the walls
        for (const sgn of [-1, 1])
          box(o, P(0, H + rise - (D / 4) * tn - ht / Math.cos(th), (sgn * D) / 4), v3(W / 2, ht, hw), col, ry, sgn * th);
        for (const sgn of [-1, 1])
          box(
            o,
            P(0, H + rise - (L / 2) * tn + 0.08, (sgn * L) / 2),
            v3(W / 2 + 0.35, 0.07, L / (2 * Math.cos(th)) + 0.04),
            'roofDark',
            ry,
            sgn * th
          );
        box(o, P(W * 0.25, H + rise * 0.7, -0.6), v3(0.3, 0.7, 0.3), 'brick', ry);
      } else {
        const sq = D / 2 / Math.SQRT2;
        box(o, P(0, H, 0), v3(W / 2, sq, sq), col, ry, Math.PI / 4); // the gable fill
        const e = D / 2 + 0.5,
          dl = Math.hypot(e, e) / 2;
        for (const sgn of [-1, 1])
          box(o, P(0, H + D / 2 - e / 2 + 0.05, (sgn * e) / 2), v3(W / 2 + 0.35, 0.07, dl), 'roofDark', ry, (sgn * Math.PI) / 4);
        box(o, P(W * 0.25, H + D / 2 - 0.4, -0.6), v3(0.3, 0.9, 0.3), 'brick', ry);
      } // chimney
      for (const w of [-1, 1])
        for (const u of [-W / 4, W / 4]) box(o, P(u, 1.6, w * (D / 2 + 0.02)), v3(0.6, 0.55, 0.02), 'glass', ry, 0, 0, { noCollide: true });
      box(o, P(-W / 2 + 1.2, 1.05, -(D / 2 + 0.03)), v3(0.45, 1.05, 0.03), 'oldWood', ry, 0, 0, { noCollide: true });
      box(o, P(-W / 2 + 1.2, 0.15, -(D / 2 + 0.9)), v3(1, 0.15, 0.8), 'oldWood', ry); // a small deck at the door
      houses.push(o);
    };
    const truck = (x, z, ry, col) => {
      const o = O('Pickup', 'deco'),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, y, w) => v3(x + u * c + w * s, y, z - u * s + w * c);
      box(o, P(1.0, 0.95, 0), v3(1.0, 0.45, 0.95), col, ry);
      box(o, P(1.0, 1.55, 0), v3(0.85, 0.32, 0.9), col, ry);
      box(o, P(1.0, 1.58, 0), v3(0.86, 0.22, 0.91), 'glass', ry, 0, 0, { noCollide: true });
      box(o, P(-1.4, 0.95, 0), v3(1.4, 0.45, 0.95), col, ry);
      for (const u of [1.5, -1.6]) for (const w of [-0.95, 0.95]) pipe(o, P(u, 0.38, w - 0.12), P(u, 0.38, w + 0.12), 0.38, 'rubberBlack');
    };
    return { conifer, birch, shade, picnic, house, truck };
  }

  // =============================================================== Map editing (the in-game Map Editor, src/mapedit.js)
  // An edit layer over a generated map: { format: 'pro-whooper-mapedit/1', map, moved: { key: { dx, dy, dz, ry, s } },
  // removed: [key], added: [{ asset, x, y, z, ry, s }] }. ry in degrees about the vertical, s a uniform scale. A key names
  // an editable piece by its name and where it stood ("Cedar@12.3,-4.1"), so a layer still finds its pieces when the map
  // code changes their ids. Moving a piece moves its colliders, its look and every tag the detector reads (over/under
  // line and heights, round crowns, gaps, poles, lights, wall normals); the Surveyor runs afterwards, as on any map.
  // A piece is an object with everything made together with it (kit together()), and any shape-less gap or tag object
  // right after it (a frame's opening). Map edges and the Surveyor's own virtual objects are never pieces.
  const editable = o => o && o.kind !== 'edge' && !o.auto && !o.removed && !o.helperAdd;
  function mapPieces(w) {
    const out = [],
      byGrp = new Map();
    let last = null;
    for (const o of w.objs) {
      if (!editable(o)) continue;
      if (o.grp != null) {
        let p = byGrp.get(o.grp);
        if (!p) {
          byGrp.set(o.grp, (p = { ids: [], name: o.name }));
          out.push(p);
        }
        p.ids.push(o.id);
        last = p;
        continue;
      }
      const shapeless = !o.prims.length && !o.vis.length;
      if (shapeless && last && !o.added) {
        last.ids.push(o.id);
        continue;
      }
      last = { ids: [o.id], name: o.name };
      out.push(last);
    }
    for (const p of out) {
      let x0 = Infinity,
        x1 = -Infinity,
        z0 = Infinity,
        z1 = -Infinity,
        y0 = Infinity,
        y1 = -Infinity;
      for (const id of p.ids) {
        const o = w.objs[id];
        for (const q of o.prims) {
          const a = q.aabb;
          x0 = Math.min(x0, a.min.x);
          x1 = Math.max(x1, a.max.x);
          z0 = Math.min(z0, a.min.z);
          z1 = Math.max(z1, a.max.z);
          y0 = Math.min(y0, a.min.y);
          y1 = Math.max(y1, a.max.y);
        }
        for (const v of o.vis) {
          const c = v.c || (v.a && v.b ? { x: (v.a.x + v.b.x) / 2, y: Math.min(v.a.y, v.b.y), z: (v.a.z + v.b.z) / 2 } : null);
          if (!c) continue;
          x0 = Math.min(x0, c.x);
          x1 = Math.max(x1, c.x);
          z0 = Math.min(z0, c.z);
          z1 = Math.max(z1, c.z);
          y0 = Math.min(y0, c.y);
          y1 = Math.max(y1, c.y);
        }
      }
      if (!Number.isFinite(x0)) {
        const o = w.objs[p.ids[0]],
          c = o.gap ? o.gap.c : o.obstacle ? o.obstacle.a : o.round ? o.round.c : null;
        if (!c) continue;
        x0 = x1 = c.x;
        z0 = z1 = c.z;
        y0 = y1 = c.y || 0;
      }
      p.pivot = v3((x0 + x1) / 2, Math.max(0, y0), (z0 + z1) / 2);
      p.size = v3(x1 - x0, y1 - y0, z1 - z0);
      p.key = w.objs[p.ids[0]].editKey || p.name + '@' + p.pivot.x.toFixed(1) + ',' + p.pivot.z.toFixed(1);
      const o0 = w.objs[p.ids[0]];
      if (o0.addIdx != null) p.addIdx = o0.addIdx;
    }
    return out.filter(p => p.pivot);
  }
  // move one object: T(p) = pivot + Ry(ry) · s · (p - pivot) + d
  function moveObject(o, pv, d, ry, s) {
    const c = Math.cos(ry),
      sn = Math.sin(ry),
      R = p => ({ x: p.x * c + p.z * sn, y: p.y, z: -p.x * sn + p.z * c });
    const T = p => {
      const q = R({ x: (p.x - pv.x) * s, y: (p.y - pv.y) * s, z: (p.z - pv.z) * s });
      return v3(pv.x + q.x + d.x, pv.y + q.y + d.y, pv.z + q.z + d.z);
    };
    const Y = y => pv.y + (y - pv.y) * s + d.y,
      D = v => {
        const q = R(v);
        return v3(q.x, q.y, q.z);
      };
    o.prims = o.prims.map(p => {
      const n =
        p.type === 'box'
          ? makeBox(T(p.c), v3(p.h.x * s, p.h.y * s, p.h.z * s), p.euler[1] + ry, p.euler[0], p.euler[2])
          : p.type === 'capsule'
            ? makeCapsule(T(p.a), T(p.b), p.r * s)
            : p.type === 'sphere'
              ? makeSphere(T(p.c), p.r * s)
              : p;
      n.owner = o.id;
      if (p.leaf) n.leaf = true;
      return n;
    });
    o.vis = o.vis.map(v => {
      const n = { ...v };
      if (v.c) n.c = T(v.c);
      if (v.a) n.a = T(v.a);
      if (v.b) n.b = T(v.b);
      if (v.h) n.h = v3(v.h.x * s, v.h.y * s, v.h.z * s);
      if (v.r != null) n.r = v.r * s;
      if (v.th != null) n.th = v.th * s;
      if (v.euler) n.euler = [v.euler[0], v.euler[1] + ry, v.euler[2]];
      if (v.shape === 'model') {
        n.ry = (v.ry || 0) + ry;
        n.s = (v.s || 1) * s;
      }
      if (v.shape === 'wedge') {
        n.ry = (v.ry || 0) + ry;
        n.w = v.w * s;
        n.hgt = v.hgt * s;
        n.len = v.len * s;
      }
      if (v.shape === 'cliffsheet') n.xf = [...(v.xf || []), { pv: { x: pv.x, y: pv.y, z: pv.z }, d: { x: d.x, y: d.y, z: d.z }, ry, s }]; // drawn in world space: moved where it is made
      if (v.shape === 'arcwall') {
        n.ry = (v.ry || 0) + ry;
        n.r0 = v.r0 * s;
        n.r1 = v.r1 * s;
        n.y0 = Y(v.y0);
        n.y1 = Y(v.y1);
      }
      return n;
    });
    if (o.obstacle)
      o.obstacle = {
        ...o.obstacle,
        a: T(o.obstacle.a),
        b: T(o.obstacle.b),
        under: Y(o.obstacle.under),
        over: Y(o.obstacle.over),
        ...(o.obstacle.floor != null ? { floor: Y(o.obstacle.floor) } : {})
      };
    if (o.round) {
      const r = { ...o.round, c: T(o.round.c), r: o.round.r * s, under: Y(o.round.under), over: Y(o.round.over) };
      delete r.box;
      o.round = r;
    }
    if (o.gap) o.gap = { ...o.gap, c: T(o.gap.c), n: D(o.gap.n), u: o.gap.u ? D(o.gap.u) : o.gap.u, hu: o.gap.hu * s, hv: o.gap.hv * s };
    if (o.light) o.light = T(o.light);
    if (o.wallNormal) o.wallNormal = D(o.wallNormal);
    if (o.tall) o.tall *= s;
  }
  // The asset library: what the editor can place. Each is built at the origin, standing on the ground, facing -z.
  const ASSETS = {
    'Cedar': (K, N) => N.conifer(0, 0, 24, 0.3, 'cedar'),
    'Big Cedar': (K, N) => N.conifer(0, 0, 27, 0.55, 'cedar'),
    'Young Cedar': (K, N) => N.conifer(0, 0, 11, 0.16, 'cedar'),
    'Hemlock': (K, N) => N.conifer(0, 0, 22, 0.24, 'hemlock'),
    'Birch': (K, N) => N.birch(0, 0, 12, false),
    'Split Birch': (K, N) => N.birch(0, 0, 11, true),
    'Maple': (K, N) => N.shade(0, 0, 11),
    'Sakura Tree': K => {
      const tr = K.O('Sakura Tree', 'pole');
      tr.round = { c: v3(0, 0, 0), r: 1.8, under: 2.2, over: 5.0 };
      tr.obstacle = { a: v3(-1.8, 0, 0), b: v3(1.8, 0, 0), under: 2.2, over: 5.0 };
      K.pipe(tr, v3(0, 0, 0), v3(0, 2.9, 0), 0.14, 'bark');
      K.ball(tr, v3(0, 3.7, 0), 1.4, 'blossom');
      K.ball(tr, v3(0.9, 3.2, 0.4), 0.9, 'blossom');
      K.ball(tr, v3(-0.8, 3.4, -0.5), 1.0, 'blossom');
    },
    'Shrub': K => K.ball(K.O('Shrub', 'deco'), v3(0, 0.25, 0), 0.6, 'shrub', { leafSolid: true }),
    'Bracken': K => K.ball(K.O('Bracken', 'deco'), v3(0, 0.25, 0), 0.6, 'bracken', { leafSolid: true }),
    'Stump': K => K.pipe(K.O('Stump', 'deco'), v3(0, 0, 0), v3(0, 0.35, 0), 0.4, 'cedarBark'),
    'Mossy Log': K => K.pipe(K.O('Mossy Log', 'deco'), v3(-1.6, 0.22, 0), v3(1.6, 0.2, 0), 0.22, 'mossLog'),
    'Boulder': K => K.ball(K.O('Boulder', 'deco'), v3(0, 0.25, 0), 0.6, 'concrete'),
    'Picnic Table': (K, N) => N.picnic(0, 0, 0),
    'Bench': K => {
      const b = K.O('Bench', 'deco');
      K.box(b, v3(0, 0.44, 0), v3(0.9, 0.03, 0.2), 'oldWood');
      K.box(b, v3(0, 0.75, -0.18), v3(0.9, 0.12, 0.025), 'oldWood');
      for (const u of [-0.7, 0.7]) K.box(b, v3(u, 0.22, 0), v3(0.03, 0.22, 0.2), 'darkMetal');
    },
    'Bear Bin': K => {
      const b = K.O('Bear Bin', 'deco');
      K.box(b, v3(0, 0.55, 0), v3(0.42, 0.55, 0.38), 'binGreen');
      K.box(b, v3(0, 1.13, 0), v3(0.44, 0.04, 0.4), 'darkMetal');
    },
    'Swing Set': K =>
      K.together(() => {
        const P = parts(K),
          H = 2.4,
          sw = P.bar('Swing Set', v3(-2.2, H, 0), v3(2.2, H, 0), 0.045, 'fadedBlue');
        for (const x of [-2.2, 2.2])
          for (const s of [-1, 1]) K.pipe(sw, v3(x, H, 0), v3(x + (x < 0 ? -0.35 : 0.35), 0, s * 1.25), 0.04, 'fadedBlue');
        for (const x of [-1, 1]) {
          for (const s of [-0.22, 0.22]) K.pipe(sw, v3(x + s, H, 0), v3(x + s, 0.5, 0), 0.008, 'chain', { noCollide: true });
          K.box(sw, v3(x, 0.47, 0), v3(0.26, 0.03, 0.1), 'rubberBlack', 0, 0, 0, { noCollide: true });
        }
        K.O('Swing Set opening', 'gap', { gap: { c: v3(0, H / 2, 0), n: v3(0, 0, 1), hu: 2.1, hv: H / 2 - 0.05, u: v3(1, 0, 0) } });
      }),
    'Over/Under Bar': K =>
      K.together(() => {
        const P = parts(K),
          o = P.bar('Bar', v3(-1.3, 1.6, 0), v3(1.3, 1.6, 0), 0.04, 'paintRed');
        for (const x of [-1.3, 1.3]) K.pipe(o, v3(x, 0, 0), v3(x, 1.6, 0), 0.035, 'galv');
      }),
    'Gap Gate': K => parts(K).frame('Gap Gate', 0, 0, 1.2, 1.4, 'x', 'paintBlue'),
    'Pole': K => K.pipe(K.O('Pole', 'pole'), v3(0, 0, 0), v3(0, 4, 0), 0.08, 'galv'),
    'Tire': K =>
      K.together(() => {
        const R = 0.82,
          t = 0.24,
          o = K.O('Tire', 'overunder', { obstacle: { a: v3(-0.3, 0, 0), b: v3(0.3, 0, 0), under: R - t, over: R + t } });
        const N = 11,
          Rm = R - t / 2;
        for (let k = 0; k < N; k++) {
          const am = ((k + 0.5) / N) * Math.PI;
          K.box(o, v3(0, Math.sin(am) * Rm - 0.12, Math.cos(am) * Rm), v3(0.27, (Math.PI * Rm) / N / 2 + 0.02, t / 2), 'tireTread', 0, -am);
        }
        K.O('Tire opening', 'gap', { gap: { c: v3(0, 0.3, 0), n: v3(1, 0, 0), hu: R - t - 0.05, hv: 0.3, u: v3(0, 0, 1) } });
      }),
    'Fence': K => {
      const f = K.O('Fence', 'deco');
      K.box(f, v3(0, 0.9, 0), v3(2, 0.9, 0.03), 'fenceWood');
      for (const x of [-2, 0, 2]) K.pipe(f, v3(x, 0, 0.05), v3(x, 1.85, 0.05), 0.05, 'fenceWood');
    },
    'Plywood Wall': K => K.box(K.O('Plywood Wall', 'wall', { wallNormal: v3(0, 0, 1) }), v3(0, 1.2, 0), v3(1.5, 1.2, 0.05), 'wood'),
    'House': (K, N) => N.house(0, 0, 10, 8, 0, 'houseSage'),
    'Pickup': (K, N) => N.truck(0, 0, 0, 'truckGrey')
  };
  // ---- trick helpers in a layer (owner, 2026-12-01: the editor's helper overlay with handles). `E.helpers` (optional):
  //   set: { "<piece key>#<i>": { ob: {a, b, under, over, floor?}, rd: {c, r, under, over}, gp: {c, n, u, hu, hv, round?}, off: 1 } }
  //        the hand-tagged helpers of the i-th object of a piece, replaced (or turned off), in the map's own coordinates before
  //        the layer's moves, so they travel with the piece when it is moved later;
  //   add: [ { k: 'ou', name, a, b, under, over, floor? } | { k: 'gap', name, c, n, u, hu, hv } ]  helpers of their own, in place;
  //   autoOff: [ "O:<name>@x,z" | "G:<name>@x,z" ]  the Surveyor's automatic helpers turned off (found again within 0.6 m).
  // Points are [x, y, z]. Kept small and clamped; tools/dropoff-worker.mjs cleans the same way (test/helpers.js holds them alike).
  function cleanHelpers(H) {
    if (!H || typeof H !== 'object') return null;
    const n = (v, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : null),
      P = a =>
        Array.isArray(a) && a.length === 3 && a.every(v => Number.isFinite(+v))
          ? a.map(v => +Math.max(-2000, Math.min(2000, +v)).toFixed(3))
          : null,
      D = a => {
        const q = P(a);
        if (!q) return null;
        const L = Math.hypot(...q);
        return L > 1e-6 ? q.map(v => +(v / L).toFixed(5)) : null;
      },
      nm = v => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').slice(0, 60) : '');
    const ob = o => {
        if (!o || typeof o !== 'object') return null;
        const a = P(o.a),
          b = P(o.b),
          under = n(o.under, -50, 300),
          over = n(o.over, -50, 300);
        if (!a || !b || under == null || over == null || over < under) return null;
        const r = { a, b, under, over },
          f = n(o.floor, -50, 300);
        if (f != null && f < under) r.floor = f;
        return r;
      },
      rd = o => {
        if (!o || typeof o !== 'object') return null;
        const c = P(o.c),
          r = n(o.r, 0.05, 60),
          under = n(o.under, -50, 300),
          over = n(o.over, -50, 300);
        return c && r != null && under != null && over != null && over >= under ? { c, r, under, over } : null;
      },
      gp = o => {
        if (!o || typeof o !== 'object') return null;
        const c = P(o.c),
          nn = D(o.n),
          u = D(o.u),
          hu = n(o.hu, 0.03, 60),
          hv = n(o.hv, 0.03, 60);
        if (!c || !nn || !u || hu == null || hv == null) return null;
        const g = { c, n: nn, u, hu, hv };
        if (o.round) g.round = 1;
        return g;
      };
    const out = { set: {}, add: [], autoOff: [] };
    for (const [k, v] of Object.entries(H.set && typeof H.set === 'object' ? H.set : {}).slice(0, 3000)) {
      if (typeof k !== 'string' || k.length > 100 || !v || typeof v !== 'object') continue;
      const e = {};
      if (v.off) e.off = 1;
      const a = ob(v.ob),
        b = rd(v.rd),
        c = gp(v.gp);
      if (a) e.ob = a;
      if (b) e.rd = b;
      if (c) e.gp = c;
      if (Object.keys(e).length) out.set[k] = e;
    }
    for (const v of (Array.isArray(H.add) ? H.add : []).slice(0, 2000)) {
      if (!v || typeof v !== 'object') continue;
      if (v.k === 'ou') {
        const o = ob(v);
        if (o) out.add.push({ k: 'ou', name: nm(v.name) || 'Over/Under', ...o });
      } else if (v.k === 'gap') {
        const g = gp(v);
        if (g) out.add.push({ k: 'gap', name: nm(v.name) || 'Gap', ...g });
      }
    }
    for (const k of (Array.isArray(H.autoOff) ? H.autoOff : []).slice(0, 3000))
      if (typeof k === 'string' && k.length <= 100) out.autoOff.push(k);
    return Object.keys(out.set).length || out.add.length || out.autoOff.length ? out : null;
  }
  S.cleanHelpers = cleanHelpers;
  // ---- imported models in a layout (owner, 2026-12-01: "some editors allow you to import map geometry"; src/meimport.js). `E.models`
  //   { "<id>": { name, v: base64 Int16 x y z in cm, i: base64 Uint16 triangle indices, col: '#rrggbb', b: [[cx, cy, cz, hx, hy, hz]…] cm } }
  // drawn from v / i (worldview.js, shape 'model'), solid as the boxes b (the importer makes them; none = drawn only). Placed like any
  // asset: an `added` entry whose asset is "model:<id>". Clamped and size-capped here and in the relay (cleanModels, test/helpers.js).
  const B64 = /^[A-Za-z0-9+/]*={0,2}$/;
  function cleanModels(M) {
    if (!M || typeof M !== 'object' || Array.isArray(M)) return null;
    const out = {};
    let tot = 0;
    for (const [id, m] of Object.entries(M).slice(0, 12)) {
      if (!/^m[a-z0-9]{4,16}$/.test(id) || !m || typeof m !== 'object') continue;
      if (typeof m.v !== 'string' || typeof m.i !== 'string' || !m.v || !m.i || m.v.length > 220000 || m.i.length > 220000) continue;
      if (!B64.test(m.v) || !B64.test(m.i)) continue;
      tot += m.v.length + m.i.length;
      if (tot > 700000) break;
      const b = (Array.isArray(m.b) ? m.b : [])
        .slice(0, 600)
        .filter(
          q =>
            Array.isArray(q) &&
            q.length === 6 &&
            q.every(x => Number.isInteger(x) && Math.abs(x) <= 40000) &&
            q[3] > 0 &&
            q[4] > 0 &&
            q[5] > 0
        );
      out[id] = {
        name: (typeof m.name === 'string' ? m.name.replace(/[\u0000-\u001f<>]/g, '').slice(0, 40) : '') || 'Model',
        v: m.v,
        i: m.i,
        col: typeof m.col === 'string' && /^#[0-9a-f]{6}$/i.test(m.col) ? m.col.toLowerCase() : '#9a9a9a',
        b
      };
    }
    return Object.keys(out).length ? out : null;
  }
  S.cleanModels = cleanModels;
  const V3 = a => v3(a[0], a[1], a[2]);
  // the hand-tagged helpers a layer sets (in applyMapEdits, before its moves)
  function setHelpers(w, H, find, applied) {
    for (const [key, e] of Object.entries(H.set)) {
      if (key.startsWith('add:')) continue; // a piece this layer adds: set where it is made (helperOn)
      const m = /^(.*)#(\d+)$/.exec(key),
        p = m && find(m[1]),
        o = p && w.objs[p.ids[+m[2]]];
      if (!o) {
        applied.lost++;
        continue;
      }
      helperOn(o, e);
      applied.helpers++;
    }
  }
  function helperOn(o, e) {
    if (e.off) {
      delete o.obstacle;
      delete o.round;
      if (o.gap) delete o.gap;
      o.helperOff = true;
    }
    if (e.ob)
      o.obstacle = {
        a: V3(e.ob.a),
        b: V3(e.ob.b),
        under: e.ob.under,
        over: e.ob.over,
        ...(e.ob.floor != null ? { floor: e.ob.floor } : {})
      };
    if (e.rd) o.round = { c: V3(e.rd.c), r: e.rd.r, under: e.rd.under, over: e.rd.over };
    if (e.gp) o.gap = { c: V3(e.gp.c), n: V3(e.gp.n), u: V3(e.gp.u), hu: e.gp.hu, hv: e.gp.hv, ...(e.gp.round ? { round: true } : {}) };
  }
  // the helpers a layer adds (at the end of applyMapEdits: never part of a piece)
  function addHelpers(w, H, K) {
    H.add.forEach((h, i) => {
      const extra =
        h.k === 'ou'
          ? { obstacle: { a: V3(h.a), b: V3(h.b), under: h.under, over: h.over, ...(h.floor != null ? { floor: h.floor } : {}) } }
          : { gap: { c: V3(h.c), n: V3(h.n), u: V3(h.u), hu: h.hu, hv: h.hv, ...(h.round ? { round: true } : {}) } };
      const o = K.O(h.name, h.k === 'ou' ? 'overunder' : 'gap', extra);
      o.helperAdd = true;
      o.helperIdx = i;
    });
  }
  // the key of one of the Surveyor's automatic helpers, and turning them off (after the Surveyor: closeIn)
  const autoKey = o => {
    const c = o.gap ? o.gap.c : o.obstacle ? v3((o.obstacle.a.x + o.obstacle.b.x) / 2, 0, (o.obstacle.a.z + o.obstacle.b.z) / 2) : null;
    return c ? (o.gap ? 'G:' : 'O:') + o.name + '@' + c.x.toFixed(1) + ',' + c.z.toFixed(1) : null;
  };
  S.autoHelperKey = autoKey;
  function autoOff(w) {
    const L = (w.__autoOff || []).map(k => /^([OG]):(.*)@(-?[\d.]+),(-?[\d.]+)$/.exec(k)).filter(Boolean);
    delete w.__autoOff;
    if (!L.length) return;
    for (const o of w.objs) {
      if (!o.auto || o.removed) continue;
      const k = autoKey(o),
        m = k && /^([OG]):(.*)@(-?[\d.]+),(-?[\d.]+)$/.exec(k);
      if (m && L.some(q => q[1] === m[1] && q[2] === m[2] && Math.hypot(+q[3] - +m[3], +q[4] - +m[4]) < 0.6)) {
        delete o.obstacle;
        delete o.gap;
        o.removed = true;
        o.helperOff = true;
      }
    }
  }
  // ---- a layout's map settings (the Map Editor, phase 2; bob, 2026-12-13): where the quad starts (`spawn` { x, y, z, yaw° }), more room
  // (`area` { x0, x1, z0, z1 }: the map's edges stand 25 m beyond it as beyond everything built), the light (`look` { sun, fill: 0..2,
  // fog 'off' | 'light' | 'thick' }), a description (`meta` { desc }) and the editor's folders (`folders` [{ name, ids, h }]). All optional;
  // cleanSettings is copied word for word in the relay (test/blocks.js holds the two to the same answers).
  function cleanSettings(E) {
    const out = {};
    if (!E || typeof E !== 'object') return out;
    const n = (v, lo, hi) => (Number.isFinite(+v) && v !== null && v !== '' ? Math.max(lo, Math.min(hi, +v)) : null),
      txt = (v, L) =>
        typeof v === 'string'
          ? v
              .replace(/[\u0000-\u0009\u000b-\u001f<>]/g, '')
              .trim()
              .slice(0, L)
          : '';
    const sp = E.spawn;
    if (sp && typeof sp === 'object') {
      const x = n(sp.x, -500, 500),
        z = n(sp.z, -500, 500);
      if (x != null && z != null)
        out.spawn = {
          x: +x.toFixed(2),
          y: +(n(sp.y, 0, 100) || 0).toFixed(2),
          z: +z.toFixed(2),
          yaw: +(n(sp.yaw, -360, 360) || 0).toFixed(1)
        };
    }
    const ar = E.area;
    if (ar && typeof ar === 'object') {
      const x0 = n(ar.x0, -250, 250),
        x1 = n(ar.x1, -250, 250),
        z0 = n(ar.z0, -250, 250),
        z1 = n(ar.z1, -250, 250);
      if (x0 != null && x1 != null && z0 != null && z1 != null && x1 - x0 >= 10 && z1 - z0 >= 10)
        out.area = { x0: Math.round(x0), x1: Math.round(x1), z0: Math.round(z0), z1: Math.round(z1) };
    }
    const lk = E.look;
    if (lk && typeof lk === 'object') {
      const L = {},
        sun = n(lk.sun, 0, 2),
        fill = n(lk.fill, 0, 2);
      if (sun != null && sun !== 1) L.sun = +sun.toFixed(2);
      if (fill != null && fill !== 1) L.fill = +fill.toFixed(2);
      if (['off', 'light', 'thick'].includes(lk.fog)) L.fog = lk.fog;
      if (Object.keys(L).length) out.look = L;
    }
    const desc = E.meta && typeof E.meta === 'object' ? txt(E.meta.desc, 300) : '';
    if (desc) out.meta = { desc };
    if (Array.isArray(E.folders)) {
      const F = E.folders
        .slice(0, 100)
        .filter(f => f && typeof f === 'object' && Array.isArray(f.ids))
        .map(f => {
          const g = { name: txt(f.name, 40) || 'Folder', ids: f.ids.filter(i => typeof i === 'string' && i.length < 80).slice(0, 500) };
          if (f.h) g.h = 1;
          return g;
        });
      if (F.length) out.folders = F;
    }
    return out;
  }
  S.cleanSettings = cleanSettings;
  // apply a layer to a freshly built map (before the Surveyor)
  function applyMapEdits(w, E) {
    if (!E || typeof E !== 'object') return w;
    for (const o of w.objs)
      if (o.added) {
        delete o.added;
        delete o.addIdx;
        o.baked = true;
      } // what an earlier layer added is part of the map now
    const pieces = mapPieces(w);
    for (const p of pieces) for (const id of p.ids) w.objs[id].editKey = p.key; // the key stays with a piece wherever it is moved
    const byKey = new Map(pieces.map(p => [p.key, p])),
      num = (v, d, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d);
    const find = key => {
      if (byKey.has(key)) return byKey.get(key);
      const m = /^(.*)@(-?[\d.]+),(-?[\d.]+)$/.exec(String(key));
      if (!m) return null; // the map code moved it a little since
      let best = null,
        bd = 0.6;
      for (const p of pieces)
        if (p.name === m[1]) {
          const d = Math.hypot(p.pivot.x - +m[2], p.pivot.z - +m[3]);
          if (d < bd) {
            bd = d;
            best = p;
          }
        }
      return best;
    };
    const applied = { moved: 0, removed: 0, added: 0, lost: 0, helpers: 0 };
    const H = cleanHelpers(E.helpers);
    if (H) {
      setHelpers(w, H, find, applied);
      if (H.autoOff.length) w.__autoOff = (w.__autoOff || []).concat(H.autoOff);
    }
    for (const [key, e] of Object.entries(E.moved || {}).slice(0, 5000)) {
      const p = find(key);
      if (!p || !e) {
        applied.lost++;
        continue;
      }
      const d = v3(num(e.dx, 0, -500, 500), num(e.dy, 0, -50, 100), num(e.dz, 0, -500, 500)),
        ry = (num(e.ry, 0, -3600, 3600) * Math.PI) / 180,
        s = num(e.s, 1, 0.1, 10);
      for (const id of p.ids) moveObject(w.objs[id], p.pivot, d, ry, s);
      applied.moved++;
    }
    for (const key of (Array.isArray(E.removed) ? E.removed : []).slice(0, 5000)) {
      const p = find(key);
      if (!p) {
        applied.lost++;
        continue;
      }
      for (const id of p.ids) {
        const o = w.objs[id];
        o.prims = [];
        o.vis = [];
        delete o.obstacle;
        delete o.round;
        delete o.gap;
        delete o.light;
        o.kind = 'deco';
        o.removed = true;
      }
      applied.removed++;
    }
    const K = kit(w);
    let seed = 77;
    const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      },
      N = natureKit(
        K,
        (a, b) => a + (b - a) * rnd(),
        rnd
      ); /* reseeded per asset: every library tree looks the same each time, and natural */
    const MODELS = cleanModels(E.models);
    if (MODELS) w.models = Object.assign(w.models || {}, MODELS);
    const modelOf = a => {
      const m = a && typeof a.asset === 'string' && /^model:(m[a-z0-9]{4,16})$/.exec(a.asset),
        M = m && MODELS && MODELS[m[1]];
      if (!M) return null;
      return K2 => {
        const o = K2.O(M.name, 'deco');
        for (const q of M.b)
          K2.box(o, v3(q[0] / 100, q[1] / 100, q[2] / 100), v3(q[3] / 100, q[4] / 100, q[5] / 100), 'concrete', 0, 0, 0, { noDraw: true });
        o.vis.push({ shape: 'model', mid: m[1], c: v3(0, 0, 0), ry: 0, s: 1 });
      };
    };
    if ((Array.isArray(E.added) ? E.added : []).some(a => a && !ASSETS[a.asset] && !/^(model|block):/.test(String(a.asset)))) catalog();
    (Array.isArray(E.added) ? E.added : []).slice(0, 3000).forEach((a, ai) => {
      const make = ASSETS[a && a.asset] || modelOf(a) || blockOf(a);
      if (!make) {
        applied.lost++;
        return;
      }
      const n0 = w.objs.length;
      seed = 77;
      make(K, N);
      const made = w.objs.slice(n0),
        g = made.length > 1 ? made[0].id : null;
      if (H)
        made.forEach((o, j) => {
          const e = H.set['add:' + ai + '#' + j];
          if (e) {
            helperOn(o, e); // in the asset's own coordinates, before it is set in place
            applied.helpers++;
          }
        });
      for (const o of made) {
        o.added = true;
        o.addIdx = ai;
        if (g != null) o.grp = 'a' + g;
        moveObject(
          o,
          v3(0, 0, 0),
          v3(num(a.x, 0, -500, 500), num(a.y, 0, -50, 100), num(a.z, 0, -500, 500)),
          (num(a.ry, 0, -3600, 3600) * Math.PI) / 180,
          num(a.s, 1, 0.1, 10)
        );
      }
      applied.added++;
    });
    if (H && H.add.length) addHelpers(w, H, K);
    const all = [];
    for (const o of w.objs)
      for (const p of o.prims) {
        p.owner = o.id;
        all.push(p);
      }
    w.prims = all;
    const ST = cleanSettings(E);
    if (ST.spawn) w.spawn = { pos: v3(ST.spawn.x, ST.spawn.y + 0.03, ST.spawn.z), yaw: (ST.spawn.yaw * Math.PI) / 180 };
    if (ST.area) {
      const B = w.bounds || { x: [ST.area.x0, ST.area.x1], z: [ST.area.z0, ST.area.z1] };
      w.bounds = {
        x: [Math.min(B.x[0], ST.area.x0), Math.max(B.x[1], ST.area.x1)],
        z: [Math.min(B.z[0], ST.area.z0), Math.max(B.z[1], ST.area.z1)]
      };
    }
    if (ST.look) w.mapLook = ST.look;
    w.edits = applied;
    return w;
  }
  let MAP_EDITS = {}; // per map id, set by the game (store 'mapEdits') before it builds; empty in the Node tests
  S.setMapEdits = (id, E) => {
    if (E && typeof E === 'object') MAP_EDITS[id] = E;
    else delete MAP_EDITS[id];
  };
  // The official layout of each map (maps/official/<id>.json, published from the Map Editor by the project owner): applied
  // to everyone, under their own layout. build.py ships them (window.PW_OFFICIAL); in Node they are read from the folder,
  // so the tests and tools see the maps as the game does. A flight records the official layout it was flown on.
  const OFFICIAL = {};
  S.setOfficialEdits = (id, E) => {
    if (E && typeof E === 'object') OFFICIAL[id] = E;
    else delete OFFICIAL[id];
  };
  S.officialEdits = id => OFFICIAL[id] || null;
  if (typeof window !== 'undefined' && window.PW_OFFICIAL && typeof window.PW_OFFICIAL === 'object')
    for (const [k, v] of Object.entries(window.PW_OFFICIAL)) OFFICIAL[k] = v;
  else if (typeof require === 'function' && typeof __dirname === 'string') {
    try {
      const fs = require('fs'),
        path = require('path'),
        dir = path.join(__dirname, '..', 'maps', 'official');
      for (const f of fs.existsSync(dir) ? fs.readdirSync(dir) : [])
        if (f.endsWith('.json')) {
          try {
            OFFICIAL[f.slice(0, -5)] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
          } catch {
            /* a broken file is skipped */
          }
        }
    } catch {
      /* no folder */
    }
  }
  // Every piece of every map is in the library too (pilot: "it doesn't list all of the assets"): the first piece of each
  // name, copied exactly as it stands in its map (shapes, looks, tags, lights) and set down at the origin. Not the ground,
  // the shells of buildings and halls, map edges, or anything over 40 m across. Built once, on first use, from the maps as
  // generated (no layouts), so it never depends on anyone's edits. Hand-made assets above keep their names.
  const RAW = {
    moose: () => S.buildMoose(),
    school: () => S.buildSchool(),
    clappy: () => S.buildClappy(),
    warehouse: () => S.buildWarehouse(),
    ship: () => S.buildShip(),
    playground: () => S.addPlaygroundExtras(S.buildPlayground())
  };
  let CATALOG = null;
  function catalog() {
    if (CATALOG) return CATALOG;
    CATALOG = { byMap: {} };
    for (const [mid, mk] of Object.entries(RAW)) {
      let w;
      try {
        w = mk();
      } catch {
        continue;
      }
      const list = (CATALOG.byMap[mid] = []);
      for (const pc of mapPieces(w)) {
        const o0 = w.objs[pc.ids[0]];
        if (!pc.size || ASSETS[pc.name] || /opening$|edge$/.test(pc.name) || ['edge', 'ground', 'zone'].includes(o0.kind)) continue;
        if (
          Math.max(pc.size.x, pc.size.z) > 40 ||
          (o0.kind === 'wall' && Math.max(pc.size.x, pc.size.z) > 12) ||
          !pc.ids.some(id => w.objs[id].vis.length)
        )
          continue;
        const src = pc.ids.map(id => JSON.parse(JSON.stringify(w.objs[id]))),
          pv = pc.pivot,
          name = pc.name;
        ASSETS[name] = K => {
          const made = [];
          K.together(() => {
            for (const so of src) {
              const o = K.O(so.name, so.kind);
              for (const k of Object.keys(so))
                if (!['id', 'name', 'kind', 'grp', 'editKey', 'added', 'addIdx', 'baked', 'auto', 'parent'].includes(k))
                  o[k] = JSON.parse(JSON.stringify(so[k]));
              made.push(o);
            }
          });
          for (const o of made) moveObject(o, v3(0, 0, 0), v3(-pv.x, 0, -pv.z), 0, 1);
        };
        list.push(name);
      }
    }
    return CATALOG;
  }
  // ---- building blocks (the Map Editor, phase 2; bob, 2026-12-13): an added entry whose asset is "block:<type>" carries its own size
  // `d` [x, y, z] m, tilt `rx` / `rz` degrees, material `mat`, colour `col` ('#rrggbb'), what the detector reads on it (`tag`) and a
  // `name`. All optional: a block with none of them is the type's default. cleanBlock is copied word for word in the relay
  // (tools/dropoff-worker.mjs; test/blocks.js holds the two to the same answers).
  const BLOCK_TYPES = {
    box: { label: 'Block', d: [2, 1, 2], tags: ['auto', 'ou', 'wall', 'none'], tag: 'auto' },
    ramp: { label: 'Ramp', d: [2, 0.12, 4], rx: -20, tags: ['auto', 'ou', 'none'], tag: 'auto' },
    wall: { label: 'Wall', d: [6, 3, 0.2], tags: ['wall', 'ou', 'none'], tag: 'wall' },
    deck: { label: 'Platform', d: [3, 1.5, 3], tags: ['auto', 'ou', 'none'], tag: 'auto' },
    cyl: { label: 'Pole / column', d: [0.16, 4, 0.16], tags: ['pole', 'none'], tag: 'pole' },
    bar: { label: 'Over/under bar', d: [2.6, 1.6, 0.08], tags: ['ou', 'none'], tag: 'ou' },
    gate: { label: 'Gate', d: [1.4, 1.6, 0.18], tags: ['gap', 'ou', 'none'], tag: 'gap' },
    ring: { label: 'Round gate', d: [1.6, 1.0, 0.12], tags: ['gap', 'none'], tag: 'gap' },
    // the shapes (bob, 2026-12-13: "a suite of primitive objects where you can drag the edges/corners to alter the shapes")
    wedge: { label: 'Wedge', d: [2, 1, 3], tags: ['auto', 'none'], tag: 'auto' },
    stairs: { label: 'Stairs', d: [1.5, 1.2, 2.4], tags: ['auto', 'none'], tag: 'auto' },
    arch: { label: 'Arch', d: [3, 2.6, 0.3], tags: ['gap', 'ou', 'none'], tag: 'gap' },
    tube: { label: 'Tunnel', d: [1.6, 1.4, 3], tags: ['gap', 'ou', 'none'], tag: 'gap' },
    ball: { label: 'Ball', d: [1.2, 1.2, 1.2], tags: ['auto', 'none'], tag: 'auto', round: 3 },
    cone: { label: 'Cone', d: [1.2, 1.8, 1.2], tags: ['auto', 'none'], tag: 'auto', round: 2 }
  };
  const BLOCK_MATS = {
    labBlock: 'Plain',
    concrete: 'Concrete',
    brick: 'Brick',
    wood: 'Wood',
    oldWood: 'Old wood',
    galv: 'Metal',
    darkMetal: 'Dark metal',
    rust: 'Rust',
    chrome: 'Chrome',
    paintRed: 'Red paint',
    paintBlue: 'Blue paint',
    paintGreen: 'Green paint',
    paintOrange: 'Orange paint',
    plasticYellow: 'Yellow plastic',
    rubberBlack: 'Rubber',
    asphalt: 'Asphalt'
  };
  const BLOCK_TAGS = {
    auto: 'As the game sees it',
    ou: 'Over / under',
    gap: 'Gap (fly through)',
    pole: 'Pole',
    wall: 'Wall',
    none: 'Nothing (scenery)'
  };
  function cleanBlock(a) {
    const m = a && typeof a.asset === 'string' && /^block:([a-z]{2,8})$/.exec(a.asset),
      T = m && Object.prototype.hasOwnProperty.call(BLOCK_TYPES, m[1]) && BLOCK_TYPES[m[1]];
    if (!T) return null;
    const n = (v, d, lo, hi) => (Number.isFinite(+v) ? Math.max(lo, Math.min(hi, +v)) : d),
      out = {},
      D = Array.isArray(a.d) && a.d.length === 3 ? a.d : T.d;
    out.d = D.map((v, i) => +n(v, T.d[i], 0.02, 60).toFixed(3));
    const rx = n(a.rx, T.rx || 0, -89, 89),
      rz = n(a.rz, 0, -89, 89);
    if (rx) out.rx = +rx.toFixed(2);
    if (rz) out.rz = +rz.toFixed(2);
    if (typeof a.mat === 'string' && Object.prototype.hasOwnProperty.call(BLOCK_MATS, a.mat)) out.mat = a.mat;
    if (typeof a.col === 'string' && /^#[0-9a-f]{6}$/i.test(a.col)) out.col = a.col.toLowerCase();
    if (typeof a.tag === 'string' && T.tags.includes(a.tag)) out.tag = a.tag;
    const nm =
      typeof a.name === 'string'
        ? a.name
            .replace(/[\u0000-\u001f<>]/g, '')
            .trim()
            .slice(0, 40)
        : '';
    if (nm) out.name = nm;
    return out;
  }
  // the maker of one block, at the origin (applyMapEdits sets it in place like any asset)
  function blockOf(a) {
    const B = cleanBlock(a);
    if (!B) return null;
    const type = a.asset.slice(6),
      T = BLOCK_TYPES[type],
      [dx, dy, dz] = B.d,
      rx = ((B.rx || 0) * Math.PI) / 180,
      rz = ((B.rz || 0) * Math.PI) / 180,
      tag = B.tag || T.tag,
      name = B.name || T.label,
      mat =
        B.mat ||
        (type === 'bar' || type === 'cyl'
          ? 'galv'
          : type === 'gate' || type === 'ring' || type === 'arch'
            ? 'paintBlue'
            : type === 'ball'
              ? 'plasticYellow'
              : type === 'cone'
                ? 'paintOrange'
                : 'labBlock'),
      vo = B.col ? { col: B.col } : {},
      none = tag === 'none';
    return K =>
      K.together(() => {
        const { O, box, pipe, ball } = K,
          kind = tag === 'wall' ? 'wall' : tag === 'pole' ? 'pole' : tag === 'ou' ? 'overunder' : 'block',
          o = O(name, kind, { block: type });
        const ou = (c, hx, hz, lo, hi) => {
          const along = hx >= hz;
          o.obstacle = {
            a: v3(c.x - (along ? hx : 0), 0, c.z - (along ? 0 : hz)),
            b: v3(c.x + (along ? hx : 0), 0, c.z + (along ? 0 : hz)),
            under: lo,
            over: hi
          };
        };
        if (type === 'box' || type === 'wall' || type === 'ramp') {
          const lift = -makeBox(v3(0, 0, 0), v3(dx / 2, dy / 2, dz / 2), 0, rx, rz).aabb.min.y, // a tilted block stands on the ground
            b = box(o, v3(0, lift, 0), v3(dx / 2, dy / 2, dz / 2), mat, 0, rx, rz, { noSurvey: none || tag === 'ou', ...vo });
          if (tag === 'ou') ou(v3(0, 0, 0), dx / 2, dz / 2, b.aabb.min.y, b.aabb.max.y);
          if (tag === 'wall') o.wallNormal = dx >= dz ? v3(0, 0, 1) : v3(1, 0, 0);
        } else if (type === 'deck') {
          const t = Math.min(0.12, dy / 2),
            b = box(o, v3(0, dy - t, 0), v3(dx / 2, t, dz / 2), mat, 0, rx, rz, { noSurvey: none || tag === 'ou', ...vo }),
            lx = Math.max(0, dx / 2 - 0.08),
            lz = Math.max(0, dz / 2 - 0.08);
          if (dy - 2 * t > 0.05)
            for (const sx of [-1, 1])
              for (const sz of [-1, 1])
                box(o, v3(sx * lx, (dy - 2 * t) / 2, sz * lz), v3(0.05, (dy - 2 * t) / 2, 0.05), 'darkMetal', 0, 0, 0, { noSurvey: true });
          if (tag === 'ou') ou(v3(0, 0, 0), dx / 2, dz / 2, b.aabb.min.y, b.aabb.max.y);
        } else if (type === 'cyl') {
          const r = Math.max(0.01, Math.min(dx, dz) / 2),
            top = v3(dy * Math.sin(rz) * -1, dy * Math.cos(rx) * Math.cos(rz), dy * Math.sin(rx));
          pipe(o, v3(0, 0, 0), top, r, mat, { noSurvey: none, ...vo });
        } else if (type === 'bar') {
          const r = Math.max(0.01, dz / 2),
            L = dx / 2;
          pipe(o, v3(-L, dy, 0), v3(L, dy, 0), r, mat, { noSurvey: none, ...vo });
          for (const x of [-L, L]) pipe(o, v3(x, 0, 0), v3(x, dy, 0), Math.max(0.02, r * 0.9), mat, { noSurvey: true, ...vo });
          if (tag === 'ou') ou(v3(0, 0, 0), L, 0, dy - r, dy + r);
        } else if (type === 'gate') {
          const t = Math.max(0.02, dz / 2),
            W = dx / 2,
            H = dy;
          for (const s of [-1, 1]) box(o, v3(s * (W + t), H / 2, 0), v3(t, H / 2, t), mat, 0, 0, 0, { noSurvey: true, ...vo });
          box(o, v3(0, H + t, 0), v3(W + 2 * t, t, t), mat, 0, 0, 0, { noSurvey: true, ...vo });
          if (tag === 'ou' || tag === 'gap') ou(v3(0, 0, 0), W, 0, H, H + 2 * t);
          if (tag === 'gap') O(name + ' opening', 'gap', { gap: { c: v3(0, H / 2, 0), n: v3(0, 0, 1), hu: W, hv: H / 2, u: v3(1, 0, 0) } });
        } else if (type === 'ring') {
          // a round gate standing on its edge: dx across the opening, dy the height of its centre, dz the tube's thickness
          const R = dx / 2,
            t = Math.max(0.02, dz / 2),
            N = 16;
          for (let i = 0; i < N; i++) {
            const a0 = (i / N) * Math.PI * 2,
              a1 = ((i + 1) / N) * Math.PI * 2;
            pipe(
              o,
              v3(Math.cos(a0) * (R + t), dy + Math.sin(a0) * (R + t), 0),
              v3(Math.cos(a1) * (R + t), dy + Math.sin(a1) * (R + t), 0),
              t,
              mat,
              {
                noSurvey: true,
                ...vo
              }
            );
          }
          if (dy - R - t > 0.05) pipe(o, v3(0, 0, 0), v3(0, dy - R - 2 * t, 0), t, mat, { noSurvey: true, ...vo });
          if (tag === 'gap')
            O(name + ' opening', 'gap', { gap: { c: v3(0, dy, 0), n: v3(0, 0, 1), hu: R, hv: R, u: v3(1, 0, 0), round: true } });
        } else if (type === 'wedge') {
          // a solid slope rising toward +z: drawn as a triangular prism, solid as a thin slab on the slope and steps under it
          const L = Math.hypot(dy, dz),
            t = Math.min(0.05, dy / 4, dz / 4),
            a = Math.atan2(dy, dz),
            N = Math.max(2, Math.min(24, Math.ceil(dz / 0.25)));
          o.vis.push({ shape: 'wedge', c: v3(0, 0, 0), w: dx, hgt: dy, len: dz, ry: 0, mat, ...vo });
          box(o, v3(0, dy / 2 - (t * dz) / L, (t * dy) / L), v3(dx / 2, t, L / 2), mat, 0, -a, 0, { noDraw: true, noSurvey: none });
          for (let i = 0; i < N; i++) {
            const h = (dy * i) / N;
            if (h > 0.02)
              box(o, v3(0, h / 2, -dz / 2 + (dz * (i + 0.5)) / N), v3(dx / 2, h / 2, dz / 2 / N), mat, 0, 0, 0, {
                noDraw: true,
                noSurvey: true
              });
          }
        } else if (type === 'stairs') {
          // steps rising toward +z, each from the ground up
          const N = Math.max(2, Math.min(40, Math.round(dy / 0.18)));
          for (let i = 0; i < N; i++)
            box(
              o,
              v3(0, (dy * (i + 1)) / N / 2, -dz / 2 + (dz * (i + 0.5)) / N),
              v3(dx / 2, (dy * (i + 1)) / N / 2, dz / 2 / N),
              mat,
              0,
              0,
              0,
              {
                noSurvey: none,
                ...vo
              }
            );
        } else if (type === 'arch') {
          // an arch standing across x: dx across the opening, dy the top of the opening, dz the tube's thickness; legs up to where
          // the curve springs (an elliptical top when it is lower than it is wide)
          const W = dx / 2,
            t = Math.max(0.03, dz / 2),
            rv = Math.min(W, dy),
            sp = Math.max(0, dy - rv),
            N = 12,
            P = k => {
              const th = (k / N) * Math.PI;
              return v3(Math.cos(th) * (W + t), Math.max(t, sp + Math.sin(th) * (rv + t)), 0); // its feet rest on the ground
            };
          for (let k = 0; k < N; k++) pipe(o, P(k), P(k + 1), t, mat, { noSurvey: true, ...vo });
          if (sp > t) for (const s of [-1, 1]) pipe(o, v3(s * (W + t), t, 0), v3(s * (W + t), sp, 0), t, mat, { noSurvey: true, ...vo });
          if (tag === 'ou' || tag === 'gap') ou(v3(0, 0, 0), W, 0, dy, dy + 2 * t);
          const top = sp + rv * 0.6;
          if (tag === 'gap' && W > 0.12 && top > 0.12)
            O(name + ' opening', 'gap', {
              gap: { c: v3(0, top / 2, 0), n: v3(0, 0, 1), hu: W * 0.8 - 0.05, hv: top / 2 - 0.03, u: v3(1, 0, 0) }
            });
        } else if (type === 'tube') {
          // a square tunnel along z: dx and dy the opening, dz its length; two walls and a roof
          const W = dx / 2,
            H = dy,
            t = 0.08,
            so = { noSurvey: true, ...vo };
          for (const s of [-1, 1]) box(o, v3(s * (W + t), (H + 2 * t) / 2, 0), v3(t, (H + 2 * t) / 2, dz / 2), mat, 0, 0, 0, so);
          box(o, v3(0, H + t, 0), v3(W, t, dz / 2), mat, 0, 0, 0, so);
          if (tag === 'ou' || tag === 'gap') ou(v3(0, 0, 0), W, 0, H, H + 2 * t);
          if (tag === 'gap' && W > 0.08 && H > 0.12)
            O(name + ' opening', 'gap', { gap: { c: v3(0, H / 2, 0), n: v3(0, 0, 1), hu: W - 0.05, hv: H / 2 - 0.05, u: v3(1, 0, 0) } });
        } else if (type === 'ball') {
          const r = Math.max(0.05, Math.min(dx, dy, dz) / 2);
          ball(o, v3(0, r, 0), r, mat, vo);
        } else if (type === 'cone') {
          const R = Math.max(0.05, Math.min(dx, dz) / 2);
          pipe(o, v3(0, 0, 0), v3(0, dy, 0), R, mat, { noCollide: true, cone: true, ...vo });
          K.coneSolid(o, v3(0, 0, 0), v3(0, dy, 0), R, 0.95, Math.max(2, Math.min(8, Math.round(dy / 0.5))));
        }
      });
  }
  // ---- the Map Editor's building tools (phase 4, bob 2026-12-13): pure, so Node can test them
  // Face and edge snapping: a box being moved ([x0, y0, z0, x1, y1, z1]) is pulled up to `thr` along each axis so a face touches
  // a neighbour's face (side by side, stacked) or lines up flush with it (same edge). Neighbours are boxes { b, name }; only one
  // within `thr` of the moved box on the other two axes counts. Axes are snapped in the order given, each on the box as it stands.
  S.snapBox = (box, others, thr, axes = [0, 2, 1]) => {
    const b = box.slice(),
      d = [0, 0, 0],
      hit = [null, null, null];
    for (const a of axes) {
      let best = null;
      for (const o of others) {
        const B = o.b;
        let near = true;
        for (let k = 0; k < 3 && near; k++) if (k !== a && !(b[k] - thr < B[k + 3] && b[k + 3] + thr > B[k])) near = false;
        if (!near) continue;
        for (const off of [B[a + 3] - b[a], B[a] - b[a + 3], B[a] - b[a], B[a + 3] - b[a + 3]])
          if (Math.abs(off) <= thr && (!best || Math.abs(off) < Math.abs(best.off) - 1e-9)) best = { off, name: o.name };
      }
      if (best) {
        d[a] = +best.off.toFixed(4);
        b[a] += best.off;
        b[a + 3] += best.off;
        hit[a] = best.name;
      }
    }
    return { d, hit, box: b };
  };
  // "My assets": a picked set of pieces saved once and placed again on any map. Items are layer entries (an asset name, a block or
  // a model) relative to the set's pivot on the ground; placing turns them about it by ry degrees.
  S.assetPack = (items, pv) =>
    items.map(a => ({ ...a, x: +(a.x - pv.x).toFixed(3), y: +((a.y || 0) - (pv.y || 0)).toFixed(3), z: +(a.z - pv.z).toFixed(3) }));
  S.assetPlace = (items, x, y, z, ry = 0) => {
    const r = (ry * Math.PI) / 180,
      c = Math.cos(r),
      s = Math.sin(r);
    return items.map(a => ({
      ...a,
      // the layer turns pieces by ry about +y (three.js): x' = x cos + z sin, z' = -x sin + z cos
      x: +(x + a.x * c + a.z * s).toFixed(2),
      y: +Math.max(0, y + (a.y || 0)).toFixed(2),
      z: +(z - a.x * s + a.z * c).toFixed(2),
      ry: +(((((a.ry || 0) + ry) % 360) + 360) % 360).toFixed(1)
    }));
  };
  // ---- shaping blocks by their edges and corners (bob, 2026-12-13): pure, so Node can test them. A block's outer extent in its own
  // frame (half across x, half along z, its top), the handles on it, and the block after one handle is dragged.
  S.blockExt = (type, d) => {
    const [dx, dy, dz] = d,
      T = BLOCK_TYPES[type] || {};
    if (T.round === 3) {
      const r = Math.min(dx, dy, dz) / 2;
      return { x: r, z: r, top: 2 * r };
    }
    if (T.round === 2 || type === 'cyl') {
      const r = Math.min(dx, dz) / 2;
      return { x: r, z: r, top: dy };
    }
    const x = { gate: dx / 2 + dz, ring: dx / 2 + dz, arch: dx / 2 + dz, tube: dx / 2 + 0.16, bar: dx / 2 + dz / 2 }[type],
      z = { gate: dz / 2, ring: dz / 2, bar: dz / 2, arch: dz / 2 }[type],
      top = { gate: dy + dz, bar: dy + dz / 2, ring: dy + dx / 2 + dz, arch: dy + dz, tube: dy + 0.16 }[type];
    return { x: x != null ? x : dx / 2, z: z != null ? z : dz / 2, top: top != null ? top : dy };
  };
  // the handles: four sides at half height, the top, and four top corners; axes it changes (0 x, 1 height, 2 z) and which way out
  S.blockHandles = a => {
    const B = cleanBlock(a);
    if (!B) return [];
    const E = S.blockExt(a.asset.slice(6), B.d),
      s = a.s || 1,
      r = ((a.ry || 0) * Math.PI) / 180,
      c = Math.cos(r),
      sn = Math.sin(r),
      W = (lx, ly, lz) => [a.x + (lx * c + lz * sn) * s, (a.y || 0) + ly * s, a.z + (-lx * sn + lz * c) * s],
      hs = [];
    for (const sx of [-1, 1]) hs.push({ id: sx > 0 ? 'x+' : 'x-', ax: [0], sg: [sx, 0, 0], p: W(sx * E.x, E.top / 2, 0) });
    for (const sz of [-1, 1]) hs.push({ id: sz > 0 ? 'z+' : 'z-', ax: [2], sg: [0, 0, sz], p: W(0, E.top / 2, sz * E.z) });
    hs.push({ id: 'y+', ax: [1], sg: [0, 1, 0], p: W(0, E.top, 0) });
    for (const sx of [-1, 1])
      for (const sz of [-1, 1])
        hs.push({
          id: 'c' + (sx > 0 ? '+' : '-') + (sz > 0 ? '+' : '-'),
          ax: [0, 2],
          sg: [sx, 0, sz],
          corner: true,
          p: W(sx * E.x, E.top, sz * E.z)
        });
    return hs;
  };
  // the block a0 with handle h dragged to the world point p: the opposite side stays where it is. st: a grid step to round the new
  // size to (0 = centimetres). Round shapes keep their roundness (a ball all three sizes, a pole or cone both across).
  S.blockResize = (a0, h, p, st = 0) => {
    const B = cleanBlock(a0);
    if (!B) return a0;
    const type = a0.asset.slice(6),
      T = BLOCK_TYPES[type],
      E = S.blockExt(type, B.d),
      s = a0.s || 1,
      r = ((a0.ry || 0) * Math.PI) / 180,
      c = Math.cos(r),
      sn = Math.sin(r),
      wx = (p[0] - a0.x) / s,
      wz = (p[2] - a0.z) / s,
      loc = [wx * c - wz * sn, (p[1] - (a0.y || 0)) / s, wx * sn + wz * c],
      ext = [E.x, E.top, E.z],
      d = B.d.slice(),
      sh = [0, 0];
    const rd = v => {
      const q = st ? Math.round(v / st) * st : v;
      return +Math.max(0.05, Math.min(60, q)).toFixed(3);
    };
    for (const k of T.round ? h.ax.slice(0, 1) : h.ax) {
      const sg = h.sg[k],
        // how far the dragged side is from where it was (the far side stays: its outer size grows by that much)
        grow = k === 1 ? loc[1] - ext[1] : (loc[k] + sg * ext[k]) * sg - 2 * ext[k],
        base = T.round === 3 ? Math.min(...d) : T.round === 2 && k !== 1 ? Math.min(d[0], d[2]) : d[k],
        nd = rd(base + grow),
        dd = nd - base;
      if (T.round === 3) d[0] = d[1] = d[2] = nd;
      else if (T.round === 2 && k !== 1) d[0] = d[2] = nd;
      else d[k] = nd;
      if (k !== 1) sh[k === 0 ? 0 : 1] += (sg * dd) / 2; // the middle moves half as far as the dragged side
    }
    const out = { ...a0, d };
    const lx = sh[0],
      lz = sh[1];
    out.x = +(a0.x + (lx * c + lz * sn) * s).toFixed(3);
    out.z = +(a0.z + (-lx * sn + lz * c) * s).toFixed(3);
    Object.assign(out, cleanBlock(out));
    return out;
  };
  S.cleanBlock = cleanBlock;
  S.BLOCK_TYPES = BLOCK_TYPES;
  S.BLOCK_MATS = BLOCK_MATS;
  S.BLOCK_TAGS = BLOCK_TAGS;
  S.blockObjs = a => {
    const make = blockOf(a);
    if (!make) return [];
    const w = { objs: [] };
    make(kit(w));
    return w.objs;
  };
  S.mapPieces = mapPieces;
  S.applyMapEdits = applyMapEdits;
  Object.defineProperty(S, 'ASSETS', {
    configurable: true,
    get() {
      catalog();
      return Object.keys(ASSETS);
    }
  });
  S.assetCatalog = () => {
    catalog();
    return CATALOG.byMap;
  };
  // one library asset built on its own at the origin (the Map Editor draws its thumbnail from it)
  S.assetObjs = name => {
    if (/^block:/.test(name)) return S.blockObjs({ asset: name });
    catalog();
    const make = ASSETS[name];
    if (!make) return [];
    const w = { objs: [] },
      K = kit(w);
    let seed = 77;
    const rnd = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    make(
      K,
      natureKit(K, (a, b) => a + (b - a) * rnd(), rnd)
    );
    return w.objs;
  };
  const edited = (id, w) => {
    if (OFFICIAL[id]) {
      applyMapEdits(w, OFFICIAL[id]);
      w.official = w.edits;
    }
    if (MAP_EDITS[id]) applyMapEdits(w, MAP_EDITS[id]);
    else if (OFFICIAL[id]) w.edits = null;
    return w;
  };

  // Every map is closed in (pilot, 2026-11-17: "proper bounding boxes"): invisible walls round everything that was built
  // (its colliders' extent and the declared bounds, plus EDGE_OUT) and a ceiling EDGE_UP above the tallest thing (at least
  // EDGE_MIN_H up). Kind 'edge': never a tap, a wall ride, an over/under or a pole. Added after the Surveyor so it never sees them.
  // ---- clipping and flicker in what is drawn (tools/clipcheck.js prints it; `deflicker` below acts on it). See the tool's header.
  const clipScan = (() => {
    const EPS = 0.004,
      THIN = 0.013;
    const right = a => {
      const q = ((a % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2);
      return q < 1e-4 || Math.PI / 2 - q < 1e-4;
    };
    const quarter = a => Math.round(a / (Math.PI / 2)) & 1; // 1: the box is turned a quarter, so its x and z swap
    // an axis-aligned box in world terms, or null
    function aabb(v) {
      if (v.shape === 'box') {
        const [rx, ry, rz] = v.euler || [0, 0, 0];
        if (Math.abs(rx) > 1e-4 || Math.abs(rz) > 1e-4 || !right(ry)) return null;
        const sw = quarter(ry),
          hx = sw ? v.h.z : v.h.x,
          hz = sw ? v.h.x : v.h.z;
        return { x0: v.c.x - hx, x1: v.c.x + hx, y0: v.c.y - v.h.y, y1: v.c.y + v.h.y, z0: v.c.z - hz, z1: v.c.z + hz };
      }
      if (v.shape === 'disc') {
        const r = v.r * 0.886;
        return { x0: v.c.x - r, x1: v.c.x + r, y0: v.c.y - v.th, y1: v.c.y + v.th, z0: v.c.z - r, z1: v.c.z + r, disc: true };
      } // the square of the same area
      return null;
    }
    // faces: { ax: 'x'|'y'|'z', at, dir: +1|-1, a0, a1, b0, b1 } (a, b the other two axes in order)
    const OTH = { x: ['y', 'z'], y: ['x', 'z'], z: ['x', 'y'] };
    function facesOf(v) {
      const out = [];
      if (v.shape === 'sign') {
        const rx = v.rx || 0,
          ry = v.ry || 0;
        if (Math.abs(rx + Math.PI / 2) < 1e-3 && right(ry)) {
          const sw = quarter(ry),
            hw = (sw ? v.h : v.w) / 2,
            hd = (sw ? v.w : v.h) / 2;
          out.push({ ax: 'y', at: v.c.y, dir: 1, a0: v.c.x - hw, a1: v.c.x + hw, b0: v.c.z - hd, b1: v.c.z + hd });
        } else if (Math.abs(rx) < 1e-3 && right(ry)) {
          const q = Math.round(ry / (Math.PI / 2)),
            k = ((q % 4) + 4) % 4,
            hw = v.w / 2,
            hh = v.h / 2; // ry 0 faces +z, pi/2 +x, pi -z, -pi/2 -x
          if (k === 0 || k === 2)
            out.push({ ax: 'z', at: v.c.z, dir: k === 0 ? 1 : -1, a0: v.c.x - hw, a1: v.c.x + hw, b0: v.c.y - hh, b1: v.c.y + hh });
          else out.push({ ax: 'x', at: v.c.x, dir: k === 1 ? 1 : -1, a0: v.c.y - hh, a1: v.c.y + hh, b0: v.c.z - hw, b1: v.c.z + hw });
        }
        return out;
      }
      const b = aabb(v);
      if (!b) return out;
      for (const ax of ['x', 'y', 'z']) {
        if (b.disc && ax !== 'y') continue;
        const [p, q] = OTH[ax];
        for (const dir of [-1, 1])
          out.push({ ax, at: dir > 0 ? b[ax + '1'] : b[ax + '0'], dir, a0: b[p + '0'], a1: b[p + '1'], b0: b[q + '0'], b1: b[q + '1'] });
      }
      return out;
    }
    const overlap = (f, g) =>
      Math.max(0, Math.min(f.a1, g.a1) - Math.max(f.a0, g.a0)) * Math.max(0, Math.min(f.b1, g.b1) - Math.max(f.b0, g.b0));
    const thinOf = v =>
      v.shape === 'sign' || (v.shape === 'disc' && v.th <= THIN) || (v.shape === 'box' && Math.min(v.h.x, v.h.y, v.h.z) <= THIN);
    const inside = (b, f, d = 0.005) => {
      const [p, q] = OTH[f.ax];
      return (
        f.at > b[f.ax + '0'] + d &&
        f.at < b[f.ax + '1'] - d &&
        f.a0 < b[p + '1'] &&
        f.a1 > b[p + '0'] &&
        f.b0 < b[q + '1'] &&
        f.b1 > b[q + '0']
      );
    };
    const within = (b, f) => {
      const [p, q] = OTH[f.ax];
      return f.a0 >= b[p + '0'] - 1e-3 && f.a1 <= b[p + '1'] + 1e-3 && f.b0 >= b[q + '0'] - 1e-3 && f.b1 <= b[q + '1'] + 1e-3;
    };
    // two coplanar faces nobody can see: their shared patch lies flat against a third solid's face looking the other way (a parapet and
    // the roofing both standing on the building's top), so nothing fights on screen
    let P = [];
    function buried(f, g, list, i, j) {
      const a0 = Math.max(f.a0, g.a0),
        a1 = Math.min(f.a1, g.a1),
        b0 = Math.max(f.b0, g.b0),
        b1 = Math.min(f.b1, g.b1);
      for (const k of list) {
        if (k === i || k === j) continue;
        const C = P[k];
        if (C.thin || C.v.decal) continue;
        for (const h of C.F)
          if (
            h.ax === f.ax &&
            h.dir === -f.dir &&
            Math.abs(h.at - f.at) < EPS &&
            h.a0 <= a0 + 1e-3 &&
            h.a1 >= a1 - 1e-3 &&
            h.b0 <= b0 + 1e-3 &&
            h.b1 >= b1 - 1e-3
          )
            return true;
      }
      return false;
    }
    return function (w, LAYER = 0.02) {
      P = [];
      for (const o of w.objs) {
        if (o.kind === 'edge' || o.removed) continue;
        for (const v of o.vis) {
          if (v.noDraw) continue;
          const F = facesOf(v);
          if (!F.length) continue;
          P.push({ o, v, F, thin: thinOf(v), b: aabb(v) });
        }
      }
      const G = new Map(),
        cell = 3;
      P.forEach((p, n) => {
        const xs = p.F.flatMap(f => (f.ax === 'x' ? [f.at] : [f.a0, f.a1])),
          zs = p.F.flatMap(f => (f.ax === 'z' ? [f.at] : f.ax === 'x' ? [f.b0, f.b1] : [f.b0, f.b1]));
        for (let i = Math.floor(Math.min(...xs) / cell); i <= Math.floor(Math.max(...xs) / cell); i++)
          for (let k = Math.floor(Math.min(...zs) / cell); k <= Math.floor(Math.max(...zs) / cell); k++) {
            const q = i + ',' + k;
            if (!G.has(q)) G.set(q, new Set());
            G.get(q).add(n);
          }
      });
      const seen = new Set(),
        found = { flicker: [], layered: [], cut: [] };
      for (const set of G.values()) {
        const list = [...set];
        for (let x = 0; x < list.length; x++)
          for (let y = x + 1; y < list.length; y++) {
            const i = list[x],
              j = list[y],
              key = i < j ? i + ':' + j : j + ':' + i;
            if (seen.has(key)) continue;
            seen.add(key);
            const A = P[i],
              B = P[j];
            for (const f of A.F)
              for (const g of B.F) {
                if (f.ax !== g.ax) continue;
                if (f.ax === 'y' && f.dir < 0 && f.at <= (w.groundY || 0) + 1e-3) continue;
                /* bottoms on the ground: never seen */ const ar = overlap(f, g);
                if (ar < 0.0025) continue;
                const d = Math.abs(f.at - g.at);
                if (f.dir === g.dir && d < EPS && A.v.mat !== B.v.mat && !(A.v.decal || B.v.decal) && (A.v.prio || 0) === (B.v.prio || 0)) {
                  if (!buried(f, g, list, i, j)) found.flicker.push([A, B, f, ar]);
                } else if (f.dir === g.dir && d >= EPS && d < LAYER && (A.thin || B.thin)) {
                  const top = (f.at - g.at) * f.dir > 0 ? A : B;
                  if (!top.v.decal && top.thin) found.layered.push([top, top === A ? B : A, f, ar, d]);
                }
              }
            for (const [T, Bx] of [
              [A, B],
              [B, A]
            ]) {
              if (!T.thin || !Bx.b || Bx.thin) continue;
              const f = T.F.find(q => q.dir > 0) || T.F[0],
                big = T.F.reduce((m, q) => (overlap(q, q) > overlap(m, m) ? q : m), f);
              if (big.ax === 'y' && Bx.b.y0 <= big.at + 0.03)
                continue; /* a floor decal under something standing on that floor: covered, not cut */
              if (inside(Bx.b, big) && !within(Bx.b, big)) found.cut.push([T, Bx, big]);
            }
          }
      }
      return { P, found };
    };
  })();
  // Drawn-only (owner, 2026-11-28, map polish): where two solids' faces share a plane in different materials, the smaller piece is
  // drawn with a depth offset (`prio`: like `decal`, but it keeps its shadow), and a thin piece lying on a face becomes a `decal`.
  // Nothing moves and no collider changes; a map that is already clean (Clappy, Moose) is untouched.
  function deflicker(w) {
    const { found } = clipScan(w),
      area = p => Math.max(...p.F.map(f => (f.a1 - f.a0) * (f.b1 - f.b0)));
    for (const [top] of found.layered) top.v.decal = top.v.decal || 1;
    for (let pass = 0; pass < 3; pass++)
      for (const [A, B] of found.flicker) {
        if (A.v.decal || B.v.decal) continue;
        const [sm, bg] = area(A) <= area(B) ? [A, B] : [B, A];
        if ((sm.v.prio || 0) <= (bg.v.prio || 0)) sm.v.prio = Math.min(4, (bg.v.prio || 0) + 1);
      }
    return w;
  }
  S.clipScan = clipScan;
  S.deflicker = deflicker;
  const EDGE_OUT = 25,
    EDGE_UP = 40,
    EDGE_MIN_H = 60;
  function closeIn(w) {
    autoOff(w);
    deflicker(w);
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity,
      top = 0;
    for (const p of w.prims) {
      const a = p.aabb;
      if (!a) continue;
      x0 = Math.min(x0, a.min.x);
      x1 = Math.max(x1, a.max.x);
      z0 = Math.min(z0, a.min.z);
      z1 = Math.max(z1, a.max.z);
      top = Math.max(top, a.max.y);
    }
    if (w.bounds) {
      x0 = Math.min(x0, w.bounds.x[0]);
      x1 = Math.max(x1, w.bounds.x[1]);
      z0 = Math.min(z0, w.bounds.z[0]);
      z1 = Math.max(z1, w.bounds.z[1]);
    }
    // generous: the edges only stop endless flying (a tester's powerloop out through the warehouse skylight hit the old
    // ones, 6 m out and 20 m up). The shadow box still uses the built area plus 6 m (w.bounds).
    const B = { x: [x0 - 6, x1 + 6], z: [z0 - 6, z1 + 6] };
    x0 -= EDGE_OUT;
    x1 += EDGE_OUT;
    z0 -= EDGE_OUT;
    z1 += EDGE_OUT;
    const H = Math.max(EDGE_MIN_H, top + EDGE_UP),
      T = 1,
      cx = (x0 + x1) / 2,
      cz = (z0 + z1) / 2,
      hx = (x1 - x0) / 2,
      hz = (z1 - z0) / 2;
    const o = { id: w.objs.reduce((m, q) => Math.max(m, q.id + 1), 0), name: 'Map Edge', kind: 'edge', prims: [], vis: [] };
    for (const [c, h] of [
      [v3(x0 - T, H / 2, cz), v3(T, H / 2 + T, hz + 2 * T)],
      [v3(x1 + T, H / 2, cz), v3(T, H / 2 + T, hz + 2 * T)],
      [v3(cx, H / 2, z0 - T), v3(hx + 2 * T, H / 2 + T, T)],
      [v3(cx, H / 2, z1 + T), v3(hx + 2 * T, H / 2 + T, T)],
      [v3(cx, H + T, cz), v3(hx + 2 * T, T, hz + 2 * T)]
    ]) {
      const b = makeBox(c, h);
      b.owner = o.id;
      o.prims.push(b);
      w.prims.push(b);
    }
    w.objs.push(o);
    w.bounds = B;
    w.edges = { x: [x0, x1], z: [z0, z1] };
    w.ceiling = H;
    return w;
  }
  S.MAPS = {
    moose: {
      id: 'moose',
      title: 'Moose Knuckle Park',
      blurb: 'A quiet Revelstoke park: tall cedars to weave through, swings, a tire tunnel and mountain views.',
      build: () => closeIn(S.surveyObstacles(edited('moose', S.buildMoose())))
    },
    frequency: {
      id: 'frequency',
      title: '8BiT • Infinite Frequency',
      blurb: 'Freestyle through 8BiT’s mothership, thread Saturn’s rings and jump through wormholes to the beat.',
      stillPreview: true,
      build: () => S.attachFrequencyRoom(closeIn(S.surveyObstacles(edited('frequency', S.buildFrequency()))))
    },
    school: {
      id: 'school',
      hidden: true,
      title: 'Vaporwave School',
      blurb: 'An abandoned school at sunset: a bowl, chrome pillars, rooftop gaps and empty classrooms.',
      build: () => closeIn(S.surveyObstacles(edited('school', S.buildSchool())))
    },
    clappy: {
      id: 'clappy',
      title: 'Clappy Park',
      blurb: 'A sunny city park: slides and climbing bars, cherry trees, rooftops and alleys to rip.',
      build: () => closeIn(S.surveyObstacles(edited('clappy', S.buildClappy())))
    },
    tcwarehouse: {
      // in the rotation in More Warehouse's place (owner, 2026-12-07: "make the new warehouse map the live warehouse map instead of the
      // old one"); owner-only earlier that day
      id: 'tcwarehouse',
      title: 'TC Warehouse',
      blurb: 'A millwork shop decked out for Christmas: saws under dust ducts, a shinny rink, crate aisles, racks and offices to thread.',
      build: () => closeIn(S.surveyObstacles(edited('tcwarehouse', S.buildTCWarehouse())))
    },
    tcreal: {
      // bob, 2026-12-14: a copy of TC Warehouse at its real size (from VGGT-Ω + COLMAP on the HD flight and an 80 in door); his only
      // for now, beside the live one
      id: 'tcreal',
      hidden: true, // removed from the menus (bob, 2026-12-15; tcmore's access with it): it still builds for old flights
      title: 'TC Warehouse (real size)',
      blurb: 'TC Warehouse at its real size: the same shop, about two thirds as big, under a 5.1 m roof.',
      build: () => closeIn(S.surveyObstacles(edited('tcreal', S.buildTCReal())))
    },
    warehouse: {
      id: 'warehouse',
      hidden: true, // out of the rotation (owner, 2026-12-07): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'More Warehouse',
      blurb: 'A huge warehouse: rack aisles, container stacks, catwalks and skylights to dive through.',
      build: () => closeIn(S.surveyObstacles(edited('warehouse', S.buildWarehouse())))
    },
    house: {
      // bob, 2026-12-13: an ordinary house flown at bug scale (everything x 8); owner-only that morning, then in the rotation in
      // Vessel Night Cruise's place ("swap it out with vessel night cruise and push it live")
      id: 'house',
      title: 'House of Giants',
      blurb:
        "The world didn't get bigger. You got smaller. A whole house to rip at bug scale: couch mountains, a desk city, a cave under the bed.",
      build: () => closeIn(S.surveyObstacles(edited('house', S.buildHouse())))
    },
    ship: {
      id: 'ship',
      hidden: true, // out of the rotation (bob, 2026-12-13): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'Vessel Night Cruise',
      blurb: 'An 80s cruise ship mid police raid: a neon atrium, a drained pool, slide tubes and lots of gaps.',
      build: () => closeIn(S.surveyObstacles(edited('ship', S.buildShip())))
    },
    murderdome: {
      id: 'murderdome',
      title: 'The Murderdome',
      blurb: 'Dirtbag FPV Club • Thread the spider, drop through the crown and loop the broken highway.',
      build: () => closeIn(S.surveyObstacles(edited('murderdome', S.buildMurderdome())))
    },
    haunt: {
      // in the rotation in Slackvegan City's place (owner, 2026-11-29); owner-only from 2026-11-28 until then
      id: 'haunt',
      title: 'Koolaid School Haunt',
      blurb: "heyheykoolaid's school playground at dusk: two big play structures, swings, string lights and the forest behind.",
      build: () => closeIn(S.surveyObstacles(edited('haunt', S.buildHaunt())))
    },
    slackvegan: {
      id: 'slackvegan',
      hidden: true, // out of the rotation (owner, 2026-11-29): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'Slackvegan City',
      blurb:
        'A sticky New York block at golden hour: taxis, the El, fire escapes, round voids and a full-building dive. The bodega cat judges.',
      build: () => closeIn(S.surveyObstacles(edited('slackvegan', S.buildSlackvegan())))
    },
    emptylot: {
      // a blank base for the Map Editor (bob, 2026-12-13): never in the rotation, on a board or in K.W.A.D.
      id: 'emptylot',
      hidden: true,
      blank: true,
      title: 'Empty Lot',
      blurb: 'A flat, empty asphalt lot with a 10 m grid painted on it: build a whole map of your own from nothing.',
      build: () => closeIn(S.surveyObstacles(edited('emptylot', S.buildEmptyLot())))
    },
    mainframe: {
      // bob, 2026-12-13: inside a giant working computer; owner-only, then removed from the menus (bob, 2026-12-15): it still builds for old flights
      id: 'mainframe',
      hidden: true,
      title: 'Mainframe: The Machine',
      blurb:
        'Small drone. Big system. Fly the inside of a colossal working computer: the board, the CPU, a forest of RAM, the fans and the glowing data core.',
      build: () => closeIn(S.surveyObstacles(edited('mainframe', S.buildMainframe())))
    },
    impossible: {
      // bob, 2026-12-14: one facility, seven districts round a round atrium; owner-only, built in phases (phase 4: atrium, Foundry, Underworks)
      id: 'impossible',
      hidden: true, // removed from the menus (bob, 2026-12-15): it still builds for old flights
      title: 'The Impossible Playground',
      blurb:
        'One abandoned test facility, seven districts round a giant atrium. Open so far: the Grand Atrium, the Foundry and the Underworks.',
      build: () => closeIn(S.surveyObstacles(edited('impossible', S.buildImpossible())))
    },
    training: {
      id: 'training',
      hidden: true,
      title: 'The Training Room',
      blurb: 'A large, empty gray concrete room. Train loads it for you.',
      build: () => closeIn(S.surveyObstacles(S.buildTraining()))
    },
    playground: {
      id: 'playground',
      hidden: true, // out of the rotation (bob, 2026-12-15): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'The Playground',
      blurb: 'Where it all started: swings, slides, monkey bars, a brick wall and a skate corner.',
      build: () =>
        closeIn(
          S.surveyObstacles(
            edited(
              'playground',
              Object.assign(S.addPlaygroundExtras(S.buildPlayground()), { id: 'playground', title: 'the playground', theme: 'playground' })
            )
          )
        )
    },
    edge: {
      // bob, 2026-12-15: an abandoned coastal resort on a headland (his design doc "The Edge"); owner-only, a first block-out; in the rotation in The Playground's place the same day (bob)
      id: 'edge',
      title: 'The Edge',
      blurb:
        'An abandoned resort on the edge of the sea: a bowling hall, a gutted plant, a tower on the point, and a coaster down the ravine.',
      build: () => closeIn(S.surveyObstacles(edited('edge', S.buildEdge())))
    }
  };
  // the shared map kit, for the map files in src/maps/ (one per map)
  S.mapKit = { kit, addPilot, trickPark, parts, natureKit, moveObject, closeIn };
})(typeof window !== 'undefined' ? window : globalThis);
// In Node, load every map file here (the browser build inlines them after this file: build.py).
if (typeof module === 'object' && module.exports && typeof require === 'function') {
  const fs = require('fs'),
    path = require('path'),
    dir = path.join(__dirname, 'maps');
  for (const f of fs.readdirSync(dir).sort()) if (f.endsWith('.js')) require(path.join(dir, f));
}
