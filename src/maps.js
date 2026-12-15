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

  // =============================================================== More Warehouse
  // A big, dim, cluttered logistics warehouse (an original level after the pilot's "warehouse" brief), 60 x 40 m and
  // 12 m to the roof: pallet-rack aisles in the west half (beams at four heights, crates on the shelves), stacked shipping
  // containers and an open container tunnel in the east, a mezzanine with an office under it, two catwalks crossing the
  // hall, an overhead crane bridge, a conveyor, steel columns, crate stacks and barrels, fluorescent lights and four
  // skylights. Three roll-up doors in the south wall lead out to a loading dock and a parked trailer.
  function buildWarehouse() {
    const K = kit(),
      { O, box, pipe, neon } = K,
      { frame, bar, slabOU } = parts(K);
    let seed = 4242;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const X = 30,
      Z = 20,
      H = 12,
      T = 0.3;
    // ---- the shell: three plain walls, the south wall with three roll-up doors, a roof with four skylights
    for (const [c, h, n, name] of [
      [v3(0, H / 2, -Z - T / 2), v3(X + T, H / 2, T / 2), v3(0, 0, 1), 'North Wall'],
      [v3(-X - T / 2, H / 2, 0), v3(T / 2, H / 2, Z), v3(1, 0, 0), 'West Wall'],
      [v3(X + T / 2, H / 2, 0), v3(T / 2, H / 2, Z), v3(-1, 0, 0), 'East Wall']
    ]) {
      const o = O(name, 'wall', { wallNormal: n });
      box(o, c, h, 'metalPlate');
    }
    {
      const o = O('South Wall', 'wall', { wallNormal: v3(0, 0, -1) }),
        z = Z + T / 2,
        doors = [-16, 0, 16],
        DW = 2.2,
        DH = 4.5;
      let x0 = -X;
      for (const d of doors) {
        box(o, v3((x0 + d - DW) / 2, H / 2, z), v3((d - DW - x0) / 2, H / 2, T / 2), 'metalPlate');
        box(o, v3(d, (DH + H) / 2, z), v3(DW, (H - DH) / 2, T / 2), 'metalPlate');
        x0 = d + DW;
        box(o, v3(d, DH + 0.3, z - 0.2), v3(DW, 0.3, 0.2), 'galv'); // the rolled-up door
        neon(o, v3(d, DH - 0.02, z - T / 2 - 0.01), v3(DW, 0.02, 0.01), 'plasticYellow');
        O('Roll-up Door', 'gap', {
          gap: { c: v3(d, (DH - 0.12) / 2, z), n: v3(0, 0, 1), hu: DW - 0.1, hv: (DH - 0.12) / 2, u: v3(1, 0, 0) }
        });
      } /* the opening less 10 cm of frame (tools/gapcheck.js) */
      box(o, v3((x0 + X) / 2, H / 2, z), v3((X - x0) / 2, H / 2, T / 2), 'metalPlate');
    }
    {
      const r = O('Warehouse Roof', 'deco'),
        holes = [
          [-15, -4],
          [15, -4]
        ],
        SW = 3,
        SL = 5; // skylights: two pairs, each opening 6 x 10 m split in two
      // strips of roof between and around the skylight openings (x -18..-12 and 12..18, z -9..1)
      for (const [a, b] of [
        [-X - T, -18],
        [-12, 12],
        [18, X + T]
      ])
        box(r, v3((a + b) / 2, H + 0.15, 0), v3((b - a) / 2, 0.15, Z + T), 'metal');
      for (const [hx] of holes) {
        box(r, v3(hx, H + 0.15, (-Z - T - 9) / 2), v3(SW, 0.15, (Z + T - 9) / 2), 'metal');
        box(r, v3(hx, H + 0.15, (1 + Z + T) / 2), v3(SW, 0.15, (Z + T - 1) / 2), 'metal');
        box(r, v3(hx, H + 0.1, -4), v3(SW, 0.03, 0.08), 'galv', 0, 0, 0, { noCollide: true });
        for (const zc of [-6.45, -1.55])
          O('Skylight', 'gap', { gap: { c: v3(hx, H + 0.15, zc), n: v3(0, 1, 0), hu: SW - 0.1, hv: SL / 2 - 0.05, u: v3(1, 0, 0) } });
        void SL;
      }
    }
    // ---- steel columns (the roof's), lights on the roof trusses
    const col = O('Steel Column', 'pole');
    for (const x of [-20, -10, 0, 10, 20])
      for (const z of [-10, 0, 10]) {
        if (x === 0 && z === 0) continue;
        pipe(col, v3(x, 0, z), v3(x, H, z), 0.2, 'paintBlue');
        pipe(col, v3(x, 1.12, z), v3(x, 1.28, z), 0.215, 'plasticYellow', { noCollide: true, glow: true });
      } /* a round band on a round column (it was a square block) */
    // lights: three rows of high-bay fittings under the trusses (strong: the pilot found the first version far too dark)
    for (const x of [-25, -15, -5, 5, 15, 25])
      for (const z0 of [-13, -1, 11]) {
        const z = Math.abs(x) === 15 && z0 === -1 ? 2.2 : z0,
          l = O(
            'High-bay Light',
            'deco',
            (x + z0) % 2 === 0 || z0 === -1 ? { light: v3(x, H - 1.0, z), lightColor: 0xeef5ff, lightPower: 60, lightRange: 30 } : {}
          ); /* two hung in a skylight opening, from nothing: now just south of it */
        box(l, v3(x, H - 0.75, z), v3(1.3, 0.05, 0.18), 'fluoro', 0, 0, 0, { noCollide: true, glow: true });
        box(l, v3(x, H - 0.69, z), v3(1.35, 0.03, 0.24), 'metal');
        for (const dx of [-1, 1]) pipe(l, v3(x + dx, H - 0.66, z), v3(x + dx, H, z), 0.01, 'chain', { noCollide: true });
      }
    // the roof structure: a truss every 6 m (top and bottom chords and diagonals), purlins along the hall
    {
      const tr = O('Roof Truss', 'deco');
      for (let x = -27; x <= 27; x += 6) {
        pipe(tr, v3(x, H - 0.3, -Z), v3(x, H - 0.3, Z), 0.07, 'galv');
        pipe(tr, v3(x, H - 1.6, -Z + 1), v3(x, H - 1.6, Z - 1), 0.05, 'galv');
        for (let z = -Z + 1; z < Z - 1; z += 3) pipe(tr, v3(x, H - 1.6, z), v3(x, H - 0.3, z + 1.5), 0.025, 'galv', { noSurvey: true });
      }
      for (const z of [-15, -9, 3, 9, 15]) pipe(tr, v3(-X, H - 0.25, z), v3(X, H - 0.25, z), 0.04, 'galv', { noSurvey: true });
    }
    // wall pilasters every 6 m, a strip of high windows along the long walls, a fire exit sign, a few pallets
    {
      const pw = O('Wall Pilaster', 'deco');
      for (let x = -27; x <= 27; x += 6) box(pw, v3(x, H / 2, -Z + 0.12), v3(0.18, H / 2, 0.12), 'paintBlue');
      for (let z = -15; z <= 15; z += 6)
        for (const sx of [-1, 1]) box(pw, v3(sx * (X - 0.12), H / 2, z), v3(0.12, H / 2, 0.18), 'paintBlue');
      const hw = O('High Windows', 'deco');
      box(hw, v3(0, 9.6, -Z + 0.02), v3(X - 1, 0.7, 0.02), 'glass', 0, 0, 0, { noCollide: true });
      for (const sx of [-1, 1]) box(hw, v3(sx * (X - 0.02), 9.6, 0), v3(0.02, 0.7, Z - 1), 'glass', 0, 0, 0, { noCollide: true });
      const ex = O('Exit Sign', 'deco');
      for (const x of [-16, 0, 16])
        box(ex, v3(x, 5.4, Z - 0.05), v3(0.35, 0.12, 0.03), 'paintGreen', 0, 0, 0, { noCollide: true, glow: true });
      const pl = O('Pallet', 'deco');
      for (const [x, z] of [
        [-6, 10],
        [-3, 15],
        [3, 14.5],
        [-24, 10],
        [-18, 15],
        [26, 10],
        [-10, 16],
        [20, 16]
      ]) {
        box(pl, v3(x, 0.07, z), v3(0.6, 0.07, 0.6), 'wood');
      }
    }
    // ---- pallet racks: three rows in the west half, bays 2.7 m wide, beams at 1.6 / 3.2 / 4.8 / 6.4 m, crates on the shelves
    const up = O('Rack Upright', 'deco'),
      crate = O('Crate', 'deco');
    for (const rz of [-15, -8, -1]) {
      const x0 = -28,
        nb = 8,
        bw = 2.7,
        D = 0.55;
      for (let i = 0; i <= nb; i++) for (const dz of [-D, D]) box(up, v3(x0 + i * bw, 3.6, rz + dz), v3(0.05, 3.6, 0.05), 'paintOrange');
      for (let i = 0; i < nb; i++) {
        const xa = x0 + i * bw,
          xb = xa + bw;
        for (const y of [1.6, 3.2, 4.8, 6.4]) {
          bar('Rack Beam', v3(xa, y, rz - D), v3(xb, y, rz - D), 0.05, 'paintOrange');
          pipe(up, v3(xa, y, rz + D), v3(xb, y, rz + D), 0.05, 'paintOrange');
          box(up, v3((xa + xb) / 2, y + 0.06, rz), v3(bw / 2 - 0.06, 0.02, D), 'wood');
          if (rnd() < 0.55) {
            const w = 0.4 + rnd() * 0.35,
              hh = 0.25 + rnd() * 0.35,
              px = xa + 0.6 + rnd() * (bw - 1.2),
              mt = rnd() < 0.5 ? 'wood' : 'dumpster';
            if (!(i % 3 === 1 && y === 1.6)) box(crate, v3(px, y + 0.08 + hh, rz), v3(w, hh, Math.min(D - 0.05, w)), mt);
          }
        } /* the same draws as before; a crate in a Rack Bay gap is left out (four gaps were blocked) */
        if (i % 3 === 1)
          O('Rack Bay', 'gap', { gap: { c: v3((xa + xb) / 2, 2.42, rz), n: v3(0, 0, 1), hu: bw / 2 - 0.16, hv: 0.62, u: v3(1, 0, 0) } });
      }
    }
    // ---- shipping containers: stacks in the east half, one open both ends as a tunnel
    const cont = (name, cx, cy, cz, ry, mat, open) => {
      const L = 6,
        W = 1.2,
        Hh = 1.3,
        alongX = ry === 0,
        o = O(name, 'overunder');
      const c = v3(cx, cy + Hh, cz),
        hx = alongX ? L / 2 : W,
        hz = alongX ? W : L / 2;
      if (!open) box(o, c, v3(hx, Hh, hz), mat);
      else {
        box(o, v3(cx, cy + 2 * Hh - 0.05, cz), v3(hx, 0.05, hz), mat);
        box(o, v3(cx, cy + 0.05, cz), v3(hx, 0.05, hz), mat);
        for (const s of [-1, 1])
          box(
            o,
            alongX ? v3(cx, cy + Hh, cz + s * (W - 0.05)) : v3(cx + s * (W - 0.05), cy + Hh, cz),
            alongX ? v3(L / 2, Hh, 0.05) : v3(0.05, Hh, L / 2),
            mat
          );
        O(name + ' mouth', 'gap', {
          gap: {
            c: v3(cx + (alongX ? L / 2 : 0), cy + Hh, cz + (alongX ? 0 : L / 2)),
            n: alongX ? v3(1, 0, 0) : v3(0, 0, 1),
            hu: W - 0.2,
            hv: Hh - 0.2,
            u: alongX ? v3(0, 0, 1) : v3(1, 0, 0)
          }
        });
      }
      o.obstacle = alongX
        ? { a: v3(cx, 0, cz - W), b: v3(cx, 0, cz + W), under: cy, over: cy + 2 * Hh }
        : { a: v3(cx - W, 0, cz), b: v3(cx + W, 0, cz), under: cy, over: cy + 2 * Hh };
      return o;
    };
    cont('Container', 8, 0, -9, 0, 'paintBlue');
    cont('Container', 8, 2.6, -9, 0, 'paintRed');
    cont('Container', 16, 0, -9, 0, 'paintGreen');
    cont('Container', 24, 0, -4, 1, 'paintOrange');
    cont('Container', 24, 2.6, -4, 1, 'paintBlue');
    cont('Container', 24, 5.2, -4, 1, 'paintGreen');
    cont('Container Tunnel', 14, 0, 3, 0, 'rust', true);
    // ---- mezzanine (north-east) with an office under it and stairs up
    {
      const o = slabOU('Mezzanine', v3(15, 4.5, -17), v3(13, 0.12, 3), 'metalPlate');
      for (const x of [3, 9, 15, 21, 27]) pipe(o, v3(x, 0, -14.2), v3(x, 4.4, -14.2), 0.1, 'paintBlue');
      bar('Mezzanine Rail', v3(2, 5.5, -14), v3(28, 5.5, -14), 0.03, 'plasticYellow');
      // the stairs climb south along the mezzanine's west end and step onto it at its south-west corner (owner, 2026-11-21: "the
      // stairs do not line up to the railings"): flush against the deck's edge and up to its top, a handrail down each side, a
      // rail along the deck's west edge that stops where the top steps come on, a post where the rails meet
      const st = O('Mezzanine Stairs', 'deco'),
        SX = 1.4,
        TOP = 4.62;
      for (let i = 0; i < 12; i++)
        box(st, v3(SX, (TOP * (i + 1)) / 12 / 2, -14.4 - (11 - i) * 0.3), v3(0.6, (TOP * (i + 1)) / 12 / 2, 0.15), 'metalPlate', 0, 0, 0, {
          noSurvey: true
        });
      {
        const zl = -17.7,
          zt = -14.4,
          yl = TOP / 12 + 0.9,
          yt = TOP + 0.9,
          rail = (x, z1, y1) => {
            pipe(st, v3(x, yl, zl), v3(x, y1, z1), 0.025, 'plasticYellow', { noSurvey: true });
            pipe(st, v3(x, TOP / 12, zl), v3(x, yl, zl), 0.025, 'plasticYellow', { noSurvey: true });
          };
        rail(SX - 0.6, zt, yt);
        pipe(st, v3(SX - 0.6, TOP, zt), v3(SX - 0.6, yt, zt), 0.025, 'plasticYellow', { noSurvey: true });
        const zo = -15.0,
          yo = yl + ((yt - yl) * (zo - zl)) / (zt - zl);
        rail(2.0, zo, yo); // the deck side: up to where the opening onto the deck starts
        pipe(st, v3(2.0, yo, zo), v3(2.0, 5.5, zo), 0.025, 'plasticYellow', { noSurvey: true });
        pipe(st, v3(2.0, TOP, -14.0), v3(2.0, 5.5, -14.0), 0.03, 'plasticYellow', { noSurvey: true });
      }
      bar('Mezzanine Rail', v3(2, 5.5, -20), v3(2, 5.5, -15.0), 0.03, 'plasticYellow');
      const of = O('Office', 'building', { wallNormal: v3(0, 0, 1), tall: 3.2 });
      box(of, v3(21.5, 1.6, -15.2), v3(1.5, 1.6, 0.06), 'vConcrete');
      box(of, v3(26.5, 1.6, -15.2), v3(1.5, 1.6, 0.06), 'vConcrete');
      box(of, v3(24, 0.5, -15.2), v3(1, 0.5, 0.06), 'vConcrete');
      box(
        of,
        v3(24, 2.6, -15.2),
        v3(1, 0.6, 0.06),
        'vConcrete'
      ); /* the wall round the window: it was one solid slab with the gap inside it */
      box(of, v3(20, 1.6, -17.6), v3(0.06, 1.6, 2.4), 'vConcrete');
      box(of, v3(24, 3.25, -17.6), v3(4, 0.05, 2.4), 'vConcrete');
      O('Office Window', 'gap', { gap: { c: v3(24, 1.5, -15.2), n: v3(0, 0, 1), hu: 0.9, hv: 0.4, u: v3(1, 0, 0) } });
    }
    // ---- two catwalks crossing the hall, the crane bridge, the conveyor
    {
      slabOU('Catwalk', v3(-1, 7.5, 6), v3(27, 0.05, 0.6), 'metalPlate');
      for (const z of [5.4, 6.6]) bar('Catwalk Rail', v3(-28, 8.5, z), v3(26, 8.5, z), 0.025, 'plasticYellow');
      slabOU('Catwalk', v3(5, 8.6, 0), v3(0.6, 0.05, 13), 'metalPlate');
      for (const x of [4.4, 5.6]) bar('Catwalk Rail', v3(x, 9.6, -13), v3(x, 9.6, 13), 0.025, 'plasticYellow');
      const hg = O('Catwalk Hanger', 'deco');
      for (const x of [-20, -5, 15]) for (const z of [5.4, 6.6]) pipe(hg, v3(x, 7.5, z), v3(x, H, z), 0.015, 'galv', { noCollide: true });
    }
    for (const z of [-Z + 0.5, Z - 0.5]) bar('Crane Runway', v3(-X + 0.5, 10, z), v3(X - 0.5, 10, z), 0.12, 'plasticYellow');
    {
      const o = slabOU('Crane Bridge', v3(-12, 10.2, 0), v3(0.35, 0.3, Z - 0.6), 'plasticYellow');
      pipe(o, v3(-12, 9.9, 3), v3(-12, 6.5, 3), 0.02, 'chain', { noCollide: true });
      box(o, v3(-12, 6.3, 3), v3(0.25, 0.2, 0.25), 'rust');
    }
    const conv = slabOU('Conveyor', v3(10, 1.0, 12), v3(14, 0.1, 0.45), 'rubberBlack');
    for (let x = -3.5; x <= 23.5; x += 3) for (const z of [11.6, 12.4]) pipe(conv, v3(x, 0, z), v3(x, 0.9, z), 0.04, 'galv');
    // ---- crate stacks, barrels, a forklift, floor markings
    for (const [x, z, n] of [
      [-6, 10, 3],
      [-3, 15, 2],
      [3, 14.5, 1],
      [-24, 10, 2],
      [-18, 15, 3],
      [26, 10, 2]
    ]) {
      const o = O('Crate Stack', 'deco');
      for (let k = 0; k < n; k++) box(o, v3(x + (k % 2) * 0.1, 0.74 + k * 1.2, z), v3(0.58, 0.6, 0.58), 'wood', k * 0.3);
    }
    {
      const b = O('Barrels', 'deco');
      for (const [x, z] of [
        [-26, 16],
        [-25.3, 16.6],
        [-26.6, 16.8],
        [27, 15],
        [26.3, 15.7]
      ])
        pipe(b, v3(x, 0, z), v3(x, 0.9, z), 0.3, ['paintBlue', 'paintRed', 'rust'][Math.floor(rnd() * 3)]);
    }
    {
      const f = O('Forklift', 'deco'),
        x = 9,
        z = 17;
      box(f, v3(x, 0.6, z), v3(0.6, 0.45, 1.0), 'plasticYellow');
      for (const s of [-1, 1]) pipe(f, v3(x + s * 0.45, 0, z - 1.0), v3(x + s * 0.45, 2.6, z - 1.0), 0.04, 'metal');
      box(f, v3(x, 0.15, z - 1.6), v3(0.5, 0.03, 0.6), 'metal');
      box(f, v3(x, 1.9, z + 0.2), v3(0.6, 0.04, 0.7), 'metal');
      for (const sx of [-1, 1])
        for (const dz of [-0.4, 0.8])
          pipe(f, v3(x + sx * 0.55, 1.0, z + dz), v3(x + sx * 0.55, 1.88, z + dz), 0.025, 'metal', { noSurvey: true });
    }
    {
      const m = O('Floor Marking', 'deco');
      for (const z of [-11.5, -4.5, 2.5]) box(m, v3(-15, 0.008, z), v3(13, 0.004, 0.06), 'plasticYellow', 0, 0, 0, { noCollide: true });
      for (const x of [-16, 0, 16]) box(m, v3(x, 0.008, Z - 2), v3(2.4, 0.004, 0.06), 'plasticYellow', 0, 0, 0, { noCollide: true });
    }
    // ---- outside: the loading dock and a parked trailer
    {
      const d = O('Loading Dock', 'deco');
      box(d, v3(0, 0.6, Z + T + 1.5), v3(22, 0.6, 1.5), 'concrete');
      for (const x of [-16, 0, 16]) for (const s of [-1, 1]) box(d, v3(x + s * 1.8, 0.8, Z + T + 3.05), v3(0.2, 0.25, 0.06), 'rubberBlack');
      O('Trailer underside', 'gap', { gap: { c: v3(-16, 0.6, 28.9), n: v3(1, 0, 0), hu: 3.7, hv: 0.48, u: v3(0, 0, 1) } }); // owner, 2026-11-21: under the truck counts (between its legs and its wheels)
      const tr = O('Trailer', 'overunder', { obstacle: { a: v3(-17.25, 0, 30), b: v3(-14.75, 0, 30), under: 1.25, over: 4.15 } });
      box(tr, v3(-16, 2.7, 30), v3(1.25, 1.45, 6), 'metalPlate');
      box(tr, v3(-16, 1.2, 30), v3(1.2, 0.05, 6), 'metal');
      for (const z of [33.5, 34.8]) for (const s of [-1, 1]) pipe(tr, v3(-16 + s * 1.05, 0.5, z), v3(-16 + s * 1.3, 0.5, z), 0.5, 'tire');
      for (const s of [-1, 1]) pipe(tr, v3(-16 + s * 0.9, 0, 24.6), v3(-16 + s * 0.9, 1.15, 24.6), 0.05, 'metal');
    }
    // ================================================================ the detail pass (owner, 2026-11-21)
    // "a moving conveyor belt … two levels more scatter and detail". Added last with its own random stream, so nothing above moves.
    // Trim carries noSurvey (solid, never an over/under of its own); the new trick objects are named and tagged by hand.
    const belts = [];
    {
      let s2 = 7717;
      const r2 = () => (s2 = (s2 * 16807) % 2147483647) / 2147483647,
        pick = a => a[Math.floor(r2() * a.length)],
        NS = { noSurvey: true },
        ND = { noCollide: true };
      const bx = (o, x, y, z, hx, hy, hz, mat, ry = 0, opt = NS) => box(o, v3(x, y, z), v3(hx, hy, hz), mat, ry, 0, 0, opt);
      const post = (o, x, z, y0, y1, r, mat, opt = NS) => pipe(o, v3(x, y0, z), v3(x, y1, z), r, mat, opt);
      // ---- the conveyor runs (east, 1.2 m/s): whatever rests on the belt is carried along (sim.js: surf.belt; worldview.js draws the cleats)
      {
        const V = 1.2;
        conv.obstacle.over = 1.21;
        conv.prims[0].surf = { e: 0.1, f: 0.9, belt: v3(V, 0, 0) };
        belts.push({ x0: -4, x1: 24, z: 12, hw: 0.45, y: 1.1, v: V });
        for (const z of [11.52, 12.48]) bx(conv, 10, 1.14, z, 14.1, 0.07, 0.03, 'galv');
        for (const x of [-4.05, 24.05]) pipe(conv, v3(x, 1.0, 11.6), v3(x, 1.0, 12.4), 0.1, 'darkMetal', NS);
        bx(conv, 23.5, 0.55, 12.66, 0.3, 0.25, 0.22, 'paintBlue');
        const st = O('Conveyor Control', 'deco');
        post(st, -4.7, 12.9, 0, 1.1, 0.04, 'galv');
        bx(st, -4.7, 1.2, 12.9, 0.12, 0.12, 0.08, 'plasticYellow');
        bx(st, -4.7, 1.25, 12.99, 0.04, 0.04, 0.02, 'paintRed');
        const bin = O('Parcel Bin', 'deco');
        bx(bin, 25.3, 0.04, 12, 0.75, 0.04, 0.75, 'dumpster');
        for (const [dx, dz, hx, hz] of [
          [-0.72, 0, 0.03, 0.75],
          [0.72, 0, 0.03, 0.75],
          [0, -0.72, 0.75, 0.03],
          [0, 0.72, 0.75, 0.03]
        ])
          bx(bin, 25.3 + dx, 0.45, 12 + dz, hx, 0.4, hz, 'dumpster');
        for (const [dx, dz, h] of [
          [-0.3, -0.25, 0.16],
          [0.25, 0.2, 0.12],
          [-0.1, 0.35, 0.1]
        ])
          bx(bin, 25.3 + dx, 0.08 + h, 12 + dz, 0.22, h, 0.18, 'cardboard');
      }
      // ---- goods on the empty rack shelves (never on the shelf under a Rack Bay gap), guards at the row ends, a board on each row
      {
        const goods = O('Rack Goods', 'deco'),
          occ = crate.vis.map(v => v.c),
          bw = 2.7,
          x0 = -28;
        for (const rz of [-15, -8, -1])
          for (let i = 0; i < 8; i++)
            for (const y of [1.6, 3.2, 4.8, 6.4]) {
              const xa = x0 + i * bw,
                xc = xa + bw / 2,
                top = y + 0.08,
                kind = r2(),
                n = 1 + Math.floor(r2() * 3),
                u = [r2(), r2(), r2(), r2(), r2(), r2()],
                m1 = pick(['paintBlue', 'paintRed', 'rust']),
                m2 = pick(['cardboard', 'signWhite', 'cardboard', 'fadedBlue']);
              if (
                (i % 3 === 1 && y === 1.6) ||
                kind > 0.8 ||
                occ.some(c => Math.abs(c.x - xc) < bw / 2 && Math.abs(c.z - rz) < 0.2 && c.y > y && c.y < y + 1.5)
              )
                continue;
              if (kind < 0.5)
                for (let k = 0; k < n; k++) {
                  const w = 0.28 + u[k] * 0.14,
                    hh = 0.18 + u[k + 3] * 0.3;
                  bx(goods, xa + 0.55 + k * 0.8, top + hh, rz + (u[k + 3] - 0.5) * 0.2, w, hh, Math.min(0.4, w + 0.05), 'cardboard');
                }
              else if (kind < 0.65) for (let k = 0; k < 2; k++) post(goods, xc - 0.35 + k * 0.7, rz, top + 0.02, top + 0.85, 0.27, m1);
              else {
                bx(goods, xc, top + 0.07, rz, 0.55, 0.07, 0.45, 'wood');
                bx(goods, xc, top + 0.14 + 0.42, rz, 0.5, 0.42, 0.42, m2);
              }
            }
        const gd = O('Rack Guard', 'deco'),
          sg = O('Rack Sign', 'deco');
        for (const rz of [-15, -8, -1]) {
          for (const x of [-28.45, -5.95]) {
            for (const dz of [-0.6, 0.6]) post(gd, x, rz + dz, 0, 0.45, 0.04, 'plasticYellow');
            pipe(gd, v3(x, 0.45, rz - 0.6), v3(x, 0.45, rz + 0.6), 0.04, 'plasticYellow', NS);
          }
          bx(sg, -6.4, 7.5, rz, 0.03, 0.3, 0.6, 'paintBlue');
          bx(sg, -6.36, 7.5, rz, 0.01, 0.2, 0.45, 'signWhite', 0, ND);
        }
      }
      // ---- services on the walls and under the roof: sprinkler main and conduit, panels, extinguishers, wall fans, a vent duct
      {
        const sv = O('Wall Services', 'deco');
        for (const [y, r, m] of [
          [3.0, 0.06, 'paintRed'],
          [3.3, 0.04, 'galv'],
          [3.5, 0.03, 'galv']
        ])
          pipe(sv, v3(-29.6, y, -19.7), v3(1.2, y, -19.7), r, m, NS);
        for (const x of [-27, -9]) pipe(sv, v3(x, 0, -19.7), v3(x, 3.0, -19.7), 0.06, 'paintRed', NS);
        pipe(sv, v3(-29.72, 2.6, -19.4), v3(-29.72, 2.6, 19.4), 0.03, 'galv', NS);
        for (const z of [-4.5, 8.5]) {
          bx(sv, -29.86, 1.5, z, 0.13, 0.5, 0.4, 'darkMetal');
          bx(sv, -29.72, 1.75, z, 0.01, 0.08, 0.2, 'plasticYellow', 0, ND);
        }
        for (const x of [-21, -3]) {
          post(sv, x, -19.69, 0.9, 1.3, 0.07, 'paintRed');
          bx(sv, x, 1.65, -19.75, 0.12, 0.12, 0.01, 'paintRed', 0, ND);
        }
        for (const x of [-8, 8]) post(sv, x, 19.93, 0.9, 1.3, 0.07, 'paintRed');
        for (const z of [-8, 8]) {
          bx(sv, 29.87, 7.6, z, 0.13, 0.7, 0.7, 'darkMetal');
          bx(sv, 29.73, 7.6, z, 0.01, 0.55, 0.55, 'galv', 0, ND);
        }
        const du = O('Vent Duct', 'deco');
        pipe(du, v3(-27, 10.8, 16), v3(27, 10.8, 16), 0.28, 'galv', NS);
        for (let x = -27; x <= 27; x += 6) bx(du, x, 10.485, 16, 0.1, 0.04, 0.2, 'galv');
        for (const x of [-18, 0, 18]) bx(du, x, 10.47, 16, 0.3, 0.05, 0.3, 'darkMetal');
      }
      // ---- the mezzanine: rail posts and a mid rail, a break corner, lockers, shelving; a workshop and stores under it; the office
      {
        const mz = O('Mezzanine Fittings', 'deco'),
          DY = 4.62;
        for (let x = 4; x <= 28; x += 2) post(mz, x, -14, DY, 5.5, 0.02, 'plasticYellow');
        pipe(mz, v3(2, 5.06, -14), v3(28, 5.06, -14), 0.015, 'plasticYellow', NS);
        for (const z of [-19.6, -18.1, -16.6]) post(mz, 2, z, DY, 5.5, 0.02, 'plasticYellow');
        const tb = O('Break Table', 'deco');
        box(tb, v3(6.5, DY + 0.74, -17.4), v3(0.8, 0.03, 0.45), 'wood');
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(tb, 6.5 + sx * 0.7, -17.4 + sz * 0.38, DY, DY + 0.71, 0.025, 'metal');
        for (const [x, z, s] of [
          [6.0, -16.6, 1],
          [7.0, -18.2, -1]
        ]) {
          bx(mz, x, DY + 0.22, z, 0.2, 0.22, 0.2, 'fadedBlue');
          bx(mz, x, DY + 0.62, z + s * 0.18, 0.2, 0.2, 0.025, 'fadedBlue');
        }
        for (let k = 0; k < 5; k++) bx(mz, 21.3 + k * 0.62, DY + 0.9, -19.7, 0.3, 0.9, 0.28, k % 2 ? 'fadedBlue' : 'paintBlue');
        bx(mz, 26.6, DY + 0.95, -19.6, 0.45, 0.95, 0.38, 'darkMetal');
        bx(mz, 26.6, DY + 1.2, -19.21, 0.36, 0.5, 0.01, 'fluoro', 0, { noCollide: true, glow: true });
        for (const x of [10, 12.4, 14.8]) {
          for (const dx of [-1.1, 1.1]) for (const dz of [-0.25, 0.25]) post(mz, x + dx, -19.6 + dz, DY, DY + 1.9, 0.025, 'galv');
          for (const y of [0.5, 1.1, 1.7]) {
            bx(mz, x, DY + y, -19.6, 1.12, 0.02, 0.28, 'metalPlate');
            for (let k = 0; k < 3; k++) {
              const on = r2() < 0.7,
                hh = 0.1 + r2() * 0.14,
                w = 0.24 + r2() * 0.08,
                m = pick(['cardboard', 'cardboard', 'paintRed', 'wood']);
              if (on) bx(mz, x - 0.75 + k * 0.75, DY + y + 0.02 + hh, -19.6, w, hh, 0.22, m);
            }
          }
        }
        for (const [x, z, n] of [
          [17.5, -18.8, 3],
          [18.6, -19.0, 2],
          [3.2, -19.2, 2],
          [24.5, -16.2, 1]
        ])
          for (let k = 0; k < n; k++) bx(mz, x, DY + 0.25 + k * 0.5, z, 0.3, 0.25, 0.28, 'cardboard');
        const ws = O('Workbench', 'deco');
        box(ws, v3(6, 0.92, -19.45), v3(1.5, 0.04, 0.45), 'wood', 0, 0, 0, NS);
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(ws, 6 + sx * 1.4, -19.45 + sz * 0.38, 0, 0.88, 0.035, 'darkMetal');
        bx(ws, 6, 0.3, -19.45, 1.4, 0.02, 0.4, 'metalPlate');
        bx(ws, 5.0, 1.04, -19.3, 0.1, 0.08, 0.14, 'darkMetal');
        bx(ws, 6.0, 1.9, -19.96, 1.5, 0.6, 0.03, 'wood');
        bx(ws, 7.0, 1.02, -19.5, 0.25, 0.06, 0.15, 'paintRed');
        bx(mz, 8.6, 0.55, -19.5, 0.4, 0.55, 0.3, 'paintRed');
        bx(mz, 8.6, 1.13, -19.5, 0.42, 0.03, 0.32, 'darkMetal');
        for (let k = 0; k < 3; k++) post(mz, 10.4 + k * 0.32, -19.72, 0.02, 1.3, 0.12, ['paintGreen', 'paintBlue', 'rust'][k]);
        pipe(mz, v3(10.2, 0.9, -19.56), v3(11.24, 0.9, -19.56), 0.012, 'chain', NS);
        for (const x of [13.5, 16.2]) {
          for (const dx of [-1.2, 1.2]) for (const dz of [-0.3, 0.3]) post(mz, x + dx, -19.6 + dz, 0, 2.4, 0.03, 'paintOrange');
          for (const y of [0.15, 0.9, 1.65, 2.38]) {
            bx(mz, x, y, -19.6, 1.22, 0.02, 0.33, 'metalPlate');
            for (let k = 0; k < 3; k++) {
              const on = r2() < 0.8,
                hh = 0.14 + r2() * 0.18,
                w = 0.26 + r2() * 0.1,
                m = pick(['cardboard', 'wood', 'dumpster', 'cardboard']);
              if (on && y < 2) bx(mz, x - 0.8 + k * 0.8, y + 0.02 + hh, -19.6, w, hh, 0.26, m);
            }
          }
        }
        bx(mz, 18.6, 0.45, -19.5, 0.3, 0.45, 0.3, 'dumpster');
        const od = O('Office Desk', 'deco');
        box(od, v3(24, 0.74, -18.9), v3(0.9, 0.03, 0.4), 'wood', 0, 0, 0, NS);
        for (const sx of [-1, 1]) bx(od, 24 + sx * 0.85, 0.36, -18.9, 0.03, 0.36, 0.38, 'wood');
        bx(od, 24.3, 0.97, -19.05, 0.26, 0.17, 0.02, 'fluoro', 0, { glow: true, noSurvey: true });
        bx(od, 24.3, 0.79, -19.05, 0.06, 0.02, 0.06, 'darkMetal');
        bx(mz, 24, 0.24, -18.1, 0.22, 0.24, 0.22, 'fadedBlue');
        bx(mz, 24, 0.66, -17.86, 0.22, 0.2, 0.03, 'fadedBlue');
        bx(mz, 21.0, 0.65, -19.6, 0.25, 0.65, 0.3, 'darkMetal');
        bx(mz, 27.2, 0.9, -19.6, 0.5, 0.9, 0.25, 'fadedBlue');
      }
      // ---- catwalk rail posts and a ladder; the crane's wall brackets, end trucks, trolley and pendant
      {
        const cw = O('Catwalk Fittings', 'deco');
        for (let x = -28; x <= 26; x += 3) for (const z of [5.4, 6.6]) post(cw, x, z, 7.55, 8.5, 0.02, 'plasticYellow');
        for (let z = -13; z <= 13; z += 3.25) for (const x of [4.4, 5.6]) post(cw, x, z, 8.65, 9.6, 0.02, 'plasticYellow');
        for (const z of [5.8, 6.2]) post(cw, -28.04, z, 0, 8.5, 0.025, 'galv');
        for (let y = 0.4; y < 8.4; y += 0.4) pipe(cw, v3(-28.04, y, 5.8), v3(-28.04, y, 6.2), 0.015, 'galv', NS);
        const cr = O('Crane Fittings', 'deco');
        for (let x = -27; x <= 27; x += 6) for (const s of [-1, 1]) bx(cr, x, 9.82, s * 19.8, 0.1, 0.1, 0.2, 'plasticYellow');
        bx(cr, -12, 10.62, 3, 0.45, 0.12, 0.4, 'darkMetal');
        for (const s of [-1, 1]) bx(cr, -12, 10.2, s * 19.2, 0.7, 0.22, 0.2, 'darkMetal');
        pipe(cr, v3(-11.6, 9.9, 3.4), v3(-11.6, 1.6, 3.4), 0.012, 'rubberBlack', ND);
        bx(cr, -11.6, 1.45, 3.4, 0.05, 0.14, 0.035, 'plasticYellow', 0, ND);
      }
      // ---- new trick objects: two hanging aisle signs and a cable tray (over / unders), and a scissor lift
      for (const [z, m] of [
        [-9, 'paintBlue'],
        [3, 'paintGreen']
      ]) {
        const o = O('Hanging Sign', 'overunder', { obstacle: { a: v3(-3.2, 0, z), b: v3(-0.8, 0, z), under: 4.6, over: 5.4 } });
        box(o, v3(-2, 5.0, z), v3(1.2, 0.4, 0.03), m);
        for (const s of [-1, 1]) bx(o, -2, 5.0, z + s * 0.035, 0.9, 0.22, 0.004, 'signWhite', 0, ND);
        for (const dx of [-0.9, 0.9]) pipe(o, v3(-2 + dx, 5.4, z), v3(-2 + dx, 11.71, z), 0.012, 'chain', ND);
      }
      {
        const o = slabOU('Cable Tray', v3(18, 6.2, 12), v3(0.25, 0.04, 4.5), 'galv');
        for (const s of [-1, 1]) bx(o, 18 + s * 0.24, 6.27, 12, 0.012, 0.05, 4.5, 'galv');
        for (const z of [9, 15]) pipe(o, v3(18, 6.24, z), v3(18, 11.71, z), 0.012, 'galv', ND);
        for (const dx of [-0.12, 0, 0.12]) pipe(o, v3(18 + dx, 6.27, 7.6), v3(18 + dx, 6.27, 16.4), 0.02, 'rubberBlack', ND);
      }
      {
        const sl = O('Scissor Lift', 'deco'),
          x = 22,
          z = 8;
        bx(sl, x, 0.4, z, 0.6, 0.25, 1.15, 'paintOrange');
        for (const sx of [-1, 1])
          for (const dz of [-0.8, 0.8]) pipe(sl, v3(x + sx * 0.5, 0.2, z + dz), v3(x + sx * 0.68, 0.2, z + dz), 0.2, 'tire', NS);
        for (const sx of [-1, 1])
          for (const [za, zb] of [
            [-1, 1],
            [1, -1]
          ])
            for (const [ya, yb] of [
              [0.65, 1.75],
              [1.75, 2.85]
            ])
              pipe(sl, v3(x + sx * 0.5, ya, z + za), v3(x + sx * 0.5, yb, z + zb), 0.03, 'paintOrange', NS);
        bx(sl, x, 2.9, z, 0.65, 0.05, 1.25, 'metalPlate');
        for (const sx of [-1, 1]) for (const dz of [-1.2, 0, 1.2]) post(sl, x + sx * 0.62, z + dz, 2.95, 4.0, 0.02, 'paintOrange');
        for (const sx of [-1, 1]) pipe(sl, v3(x + sx * 0.62, 4.0, z - 1.2), v3(x + sx * 0.62, 4.0, z + 1.2), 0.02, 'paintOrange', NS);
        for (const dz of [-1.2, 1.2]) pipe(sl, v3(x - 0.62, 4.0, z + dz), v3(x + 0.62, 4.0, z + dz), 0.02, 'paintOrange', NS);
        bx(sl, x + 0.55, 3.5, z + 1.14, 0.1, 0.1, 0.08, 'darkMetal');
      }
      // ---- on the floor: pallet stacks, wrapped pallets, drums, totes, bins, cones, a pallet jack, barriers, shelving, a scrubber, the charger
      {
        const sc = O('Pallet Stack', 'deco');
        for (const [x, z, n] of [
          [-28.6, 2.2, 7],
          [-28.6, 3.6, 5],
          [28.4, 18.4, 6],
          [-5.2, -18.6, 4]
        ])
          for (let k = 0; k < n; k++) bx(sc, x, 0.07 + k * 0.15, z, 0.6, 0.07, 0.5, 'wood', (r2() - 0.5) * 0.12);
        const wp = O('Wrapped Pallet', 'deco');
        for (const [x, z] of [
          [-21, 12.6],
          [-14, 12],
          [-12.4, 13.7],
          [-26.6, 13.2],
          [28.2, 3.5],
          [28.2, 5.0]
        ]) {
          const hh = 0.35 + r2() * 0.3,
            m = pick(['cardboard', 'signWhite', 'cardboard', 'fadedBlue']);
          bx(wp, x, 0.07, z, 0.6, 0.07, 0.5, 'wood');
          bx(wp, x, 0.14 + hh, z, 0.52, hh, 0.44, m);
        }
        const dr = O('Drums', 'deco');
        for (const [x, z] of [
          [-10.27, 15.76],
          [-9.72, 15.8],
          [-10.0, 16.26]
        ])
          post(dr, x, z, 0.16, 1.0, 0.25, pick(['paintBlue', 'rust', 'paintBlue']));
        const gl = O('Gaylord Box', 'deco');
        bx(gl, 20, 0.14 + 0.45, 16, 0.55, 0.45, 0.48, 'cardboard');
        const ib = O('IBC Tote', 'deco');
        for (const z of [-12.2, -10.8]) {
          bx(ib, 28.3, 0.07, z, 0.6, 0.07, 0.5, 'wood');
          bx(ib, 28.3, 0.14 + 0.5, z, 0.5, 0.5, 0.42, 'signWhite');
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) post(ib, 28.3 + sx * 0.53, z + sz * 0.45, 0.14, 1.2, 0.015, 'galv');
          for (const sz of [-1, 1]) pipe(ib, v3(27.77, 1.2, z + sz * 0.45), v3(28.83, 1.2, z + sz * 0.45), 0.015, 'galv', NS);
        }
        const bn = O('Wheelie Bin', 'deco');
        for (const [x, z, m] of [
          [-9.2, 19.4, 'dumpster'],
          [11.6, 19.4, 'dumpster'],
          [29.2, -13.6, 'darkMetal'],
          [-29.2, 17.6, 'dumpster']
        ]) {
          bx(bn, x, 0.47, z, 0.3, 0.47, 0.32, m);
          bx(bn, x, 0.96, z, 0.32, 0.02, 0.34, 'darkMetal');
        }
        const cn = O('Traffic Cone', 'deco');
        for (const [x, z] of [
          [7.6, 15.6],
          [10.4, 15.6],
          [7.6, 18.4],
          [10.4, 18.4],
          [20.6, 6.2],
          [23.4, 6.2],
          [20.6, 9.8],
          [23.4, 9.8],
          [-2.6, 9.2],
          [-1.4, 10.4]
        ]) {
          pipe(cn, v3(x, 0, z), v3(x, 0.32, z), 0.14, 'coneOrange', { cone: true, noSurvey: true });
          bx(cn, x, 0.02, z, 0.16, 0.02, 0.16, 'rubberBlack');
        }
        const pj = O('Pallet Jack', 'deco');
        {
          const x = -17.2,
            z = 10.6;
          bx(pj, x, 0.3, z + 0.75, 0.22, 0.3, 0.12, 'paintRed');
          for (const s of [-1, 1]) bx(pj, x + s * 0.2, 0.06, z, 0.07, 0.04, 0.65, 'paintRed');
          pipe(pj, v3(x, 0.6, z + 0.8), v3(x, 1.15, z + 1.1), 0.02, 'darkMetal', NS);
          pipe(pj, v3(x - 0.15, 1.15, z + 1.1), v3(x + 0.15, 1.15, z + 1.1), 0.02, 'darkMetal', NS);
        }
        const br = O('Barrier', 'deco');
        for (const [x, z] of [
          [-2, 9.8],
          [3.6, 9.4]
        ]) {
          bx(br, x, 0.85, z, 0.7, 0.08, 0.02, 'plasticYellow');
          for (const s of [-1, 1])
            for (const t of [-1, 1]) pipe(br, v3(x + s * 0.6, 0.8, z), v3(x + s * 0.6, 0, z + t * 0.2), 0.015, 'galv', NS);
        }
        const es = O('Wall Shelving', 'deco');
        for (const z of [9.8, 12.3]) {
          for (const dz of [-1.2, 1.2]) for (const dx of [-0.25, 0.25]) post(es, 29.45 + dx, z + dz, 0, 2.6, 0.03, 'paintBlue');
          for (const y of [0.2, 1.0, 1.8, 2.58]) {
            bx(es, 29.45, y, z, 0.28, 0.02, 1.22, 'metalPlate');
            for (let k = 0; k < 3; k++) {
              const on = r2() < 0.8,
                hh = 0.14 + r2() * 0.2,
                w = 0.24 + r2() * 0.1,
                m = pick(['cardboard', 'wood', 'cardboard', 'dumpster']);
              if (on && y < 2.5) bx(es, 29.45, y + 0.02 + hh, z - 0.8 + k * 0.8, 0.22, hh, w, m);
            }
          }
        }
        const fs = O('Floor Scrubber', 'deco');
        bx(fs, -1.6, 0.4, -19.0, 0.35, 0.37, 0.5, 'paintBlue');
        bx(fs, -1.6, 0.06, -18.4, 0.4, 0.05, 0.12, 'rubberBlack');
        pipe(fs, v3(-1.6, 0.7, -19.4), v3(-1.6, 1.05, -19.6), 0.02, 'darkMetal', NS);
        const ch = O('Charger', 'deco');
        bx(ch, 6.4, 0.9, 19.8, 0.35, 0.5, 0.2, 'paintGreen');
        pipe(ch, v3(6.75, 0.6, 19.7), v3(8.5, 0.05, 18.2), 0.015, 'rubberBlack', ND);
      }
      // ---- floor paint: hazard bars in the doorways, the forklift's bay, a walkway from the stairs down the middle aisle
      {
        const m = O('Floor Marking', 'deco'),
          ln = (x, z, hx, hz, mat = 'plasticYellow') => box(m, v3(x, 0.008, z), v3(hx, 0.004, hz), mat, 0, 0, 0, ND);
        for (const d of [-16, 0, 16]) for (let k = -3; k <= 3; k++) ln(d + k * 0.6, Z - 0.5, 0.15, 0.4);
        ln(9, 15.3, 1.3, 0.04);
        ln(9, 18.7, 1.3, 0.04);
        ln(7.7, 17, 0.04, 1.7);
        ln(10.3, 17, 0.04, 1.7);
        for (const x of [0.6, 2.2]) ln(x, -2.75, 0.03, 10.75, 'signWhite');
        for (let z = -13; z <= 8; z += 1.5) ln(1.4, z, 0.5, 0.12, 'signWhite');
      }
      // ---- lock rods on the container doors (drawn only, 2 cm proud)
      {
        const cd = O('Container Doors', 'deco');
        for (const [cx, cy, cz, ry] of [
          [8, 0, -9, 0],
          [8, 2.6, -9, 0],
          [16, 0, -9, 0],
          [24, 0, -4, 1],
          [24, 2.6, -4, 1],
          [24, 5.2, -4, 1]
        ])
          for (const e of [-1, 1])
            for (const k of [-0.85, -0.3, 0.3, 0.85]) {
              if (ry === 0) pipe(cd, v3(cx + e * 3.02, cy + 0.12, cz + k), v3(cx + e * 3.02, cy + 2.48, cz + k), 0.018, 'galv', ND);
              else pipe(cd, v3(cx + k, cy + 0.12, cz + e * 3.02), v3(cx + k, cy + 2.48, cz + e * 3.02), 0.018, 'galv', ND);
            }
      }
      // ---- the yard: dock steps, bollards and levellers, a box truck at door 3, a fence with a gate, two light poles, dumpsters, pallets
      {
        const yd = O('Dock Fittings', 'deco'),
          ZD = Z + T;
        for (let i = 0; i < 4; i++) bx(yd, 22.6, (i + 1) * 0.15, 23.12 - i * 0.36, 0.6, (i + 1) * 0.15, 0.18, 'concrete');
        post(yd, 23.2, 23.12, 0.3, 1.2, 0.02, 'plasticYellow');
        post(yd, 23.2, 22.04, 1.2, 2.1, 0.02, 'plasticYellow');
        pipe(yd, v3(23.2, 1.2, 23.12), v3(23.2, 2.1, 22.04), 0.02, 'plasticYellow', NS);
        for (const d of [-16, 0, 16]) {
          for (const s of [-1, 1]) post(yd, d + s * 2.7, ZD + 3.5, 0, 1.0, 0.09, 'plasticYellow');
          bx(yd, d, 1.208, ZD + 1.2, 1.7, 0.008, 1.0, 'metalPlate', 0, ND);
          bx(yd, d + 2.6, 5.2, ZD + 0.08, 0.15, 0.08, 0.08, 'fluoro', 0, { noCollide: true, glow: true });
        }
        const bt = O('Box Truck', 'overunder', {
          obstacle: { a: v3(16, 0, 26.2), b: v3(16, 0, 31.4), under: 1.04, over: 3.9 }
        }); /* crossed sideways, between the axles (lengthwise the wheels are in the way) */
        box(bt, v3(16, 2.55, 27.6), v3(1.2, 1.35, 3.6), 'metalPlate');
        box(bt, v3(16, 1.12, 28.6), v3(1.05, 0.08, 4.6), 'darkMetal', 0, 0, 0, NS);
        box(bt, v3(16, 1.85, 32.5), v3(1.15, 0.85, 0.85), 'paintBlue', 0, 0, 0, NS);
        bx(bt, 16, 2.2, 33.36, 0.95, 0.35, 0.01, 'glass', 0, ND);
        for (const z of [25.4, 32.4]) {
          for (const s of [-1, 1]) pipe(bt, v3(16 + s * 0.8, 0.5, z), v3(16 + s * 1.05, 0.5, z), 0.5, 'tire', NS);
          bx(bt, 16, 0.85, z, 0.8, 0.2, 0.12, 'darkMetal');
        }
        O('Box Truck underside', 'gap', { gap: { c: v3(16, 0.52, 28.9), n: v3(1, 0, 0), hu: 2.6, hv: 0.42, u: v3(0, 0, 1) } });
        const fn = O('Yard Fence', 'deco'),
          FZ = 37.6,
          FX = 29.6;
        for (const [a, b] of [
          [-FX, -4],
          [4, FX]
        ])
          box(fn, v3((a + b) / 2, 1.1, FZ), v3((b - a) / 2, 1.1, 0.03), 'chainlink', 0, 0, 0, NS);
        for (const s of [-1, 1]) box(fn, v3(s * FX, 1.1, (ZD + FZ) / 2), v3(0.03, 1.1, (FZ - ZD) / 2), 'chainlink', 0, 0, 0, NS);
        for (let x = -FX; x <= FX + 0.01; x += 3.7) if (Math.abs(x) > 4.2) post(fn, x, FZ, 0, 2.3, 0.04, 'galv');
        const gt = bar('Yard Gate', v3(-4, 3.4, FZ), v3(4, 3.4, FZ), 0.06, 'paintBlue');
        for (const s of [-1, 1]) post(gt, s * 4, FZ, 0, 3.4, 0.07, 'paintBlue');
        for (const s of [-1, 1]) {
          const lp = O('Yard Light', 'pole');
          pipe(lp, v3(s * 26, 0, 31), v3(s * 26, 7.5, 31), 0.09, 'galv');
          pipe(lp, v3(s * 26, 7.5, 31), v3(s * 24.6, 7.7, 31), 0.04, 'galv', NS);
          box(lp, v3(s * 24.4, 7.62, 31), v3(0.35, 0.06, 0.16), 'fluoro', 0, 0, 0, { noSurvey: true, glow: true });
        }
        const dm = O('Dumpster', 'deco');
        for (const z of [26, 28.4]) {
          bx(dm, 27.6, 0.62, z, 0.75, 0.6, 1.0, 'dumpster');
          bx(dm, 27.6, 1.25, z, 0.78, 0.03, 1.03, 'darkMetal');
        }
        const yp = O('Pallet Stack', 'deco');
        for (const [x, z, n] of [
          [-26.5, 24.6, 6],
          [-25, 24.8, 3],
          [8.5, 24.4, 4]
        ])
          for (let k = 0; k < n; k++) bx(yp, x, 0.07 + k * 0.15, z, 0.6, 0.07, 0.5, 'wood', (r2() - 0.5) * 0.15);
        const yc = O('Traffic Cone', 'deco');
        for (const [x, z] of [
          [13.6, 34.6],
          [18.4, 34.6],
          [-19, 36.6],
          [-13, 36.6]
        ]) {
          pipe(yc, v3(x, 0, z), v3(x, 0.32, z), 0.14, 'coneOrange', { cone: true, noSurvey: true });
          bx(yc, x, 0.02, z, 0.16, 0.02, 0.16, 'rubberBlack');
        }
      }
    }
    void frame;
    const zones = [
      { shape: 'zone', mat: 'concrete', c: v3(0, 0.005, 0), h: v3(X, 0, Z) },
      { shape: 'zone', mat: 'asphalt', c: v3(0, 0.004, Z + 9), h: v3(X, 0, 9) }
    ];
    return K.done({
      id: 'warehouse',
      title: 'More Warehouse',
      theme: 'industrial',
      zones,
      belts,
      spawn: { pos: v3(0, 0.03, 16), yaw: 0 },
      bounds: { x: [-X, X], z: [-Z, Z + 18] }
    });
  }

  // =============================================================== Abandoned Vaporwave School
  // A school complex round a courtyard, a little oversized for a whoop, under a permanent pink sunset. x east, z south.
  //   Entrance plaza (south, z 12..31): chrome pillar grid, planters and gap frames, floating acrylic, stairs.
  //   Courtyard (centre): a bowl ringed by a raised deck with ramps and tunnels, a railed platform, chrome islands.
  //   Main hall (north, z -32..-16): pillar forest under a high roof, beams and broken catwalks, doorways at both ends.
  //   Rooftop (y 10.7): three roof sections with dive gaps between them, parapets, pillars, fallen columns.
  //   Side wings (east: a low classroom shell; west: door-frame run and a window wall).
  function buildSchool() {
    const K = kit(),
      { O, box, pipe, ball, neon, disc } = K;
    let seed = 20261117;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const NE = ['neonPink', 'neonCyan', 'neonPurple', 'neonYellow'];
    // a standing frame to fly through: two posts and a lintel, with its opening tagged as a gap and its lintel as over/under
    const frame = (name, cx, cz, w, hgt, along, mat = 'vLav', glow = 'neonCyan') => {
      // along: 'x' = the frame's width runs along x
      const o = O(name, 'overunder'),
        t = 0.09,
        ax = along === 'x';
      for (const s of [-1, 1])
        box(o, v3(cx + (ax ? s * (w / 2 + t) : 0), hgt / 2, cz + (ax ? 0 : s * (w / 2 + t))), v3(ax ? t : t, hgt / 2, ax ? t : t), mat);
      box(o, v3(cx, hgt + t, cz), v3(ax ? w / 2 + 2 * t : t, t, ax ? t : w / 2 + 2 * t), mat);
      neon(o, v3(cx, hgt - 0.015, cz), v3(ax ? w / 2 : 0.02, 0.015, ax ? 0.02 : w / 2), glow);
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
    // a wall with real window openings (each one a gap to fly): the wall runs along `axis` at the fixed other coordinate
    const windowWall = (o, axis, fixed, a0, a1, y0, y1, th, mat, wins, rows, gapName, glow = 'neonCyan') => {
      const Z = axis === 'z',
        seg = (b0, b1, ya, yb) => {
          if (b1 - b0 < 0.01 || yb - ya < 0.01) return;
          const m = (b0 + b1) / 2,
            hl = (b1 - b0) / 2;
          box(o, v3(Z ? fixed : m, (ya + yb) / 2, Z ? m : fixed), v3(Z ? th : hl, (yb - ya) / 2, Z ? hl : th), mat);
        };
      let y = y0;
      for (const [rb, rt] of rows) {
        seg(a0, a1, y, rb);
        let b = a0;
        for (const w of wins) {
          seg(b, w.c - w.hw, rb, rt);
          b = w.c + w.hw;
          O(gapName, 'gap', {
            gap: {
              c: v3(Z ? fixed : w.c, (rb + rt) / 2, Z ? w.c : fixed),
              n: Z ? v3(1, 0, 0) : v3(0, 0, 1),
              hu: w.hw,
              hv: (rt - rb) / 2,
              u: Z ? v3(0, 0, 1) : v3(1, 0, 0)
            }
          });
          for (const s of [-1, 1])
            neon(
              o,
              v3(Z ? fixed + s * (th + 0.012) : w.c, rb + 0.015, Z ? w.c : fixed + s * (th + 0.012)),
              v3(Z ? 0.012 : w.hw, 0.015, Z ? w.hw : 0.012),
              glow
            );
        }
        seg(b, a1, rb, rt);
        y = rt;
      }
      seg(a0, a1, y, y1);
    };
    // a horizontal bar or slab to go over and under
    const bar = (name, a, b, r, mat, glow) => {
      const o = O(name, 'overunder', {
        obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: Math.min(a.y, b.y) - r, over: Math.max(a.y, b.y) + r }
      });
      pipe(o, a, b, r, mat);
      if (glow) pipe(o, v3(a.x, a.y - r - 0.012, a.z), v3(b.x, b.y - r - 0.012, b.z), 0.012, glow, { noCollide: true, glow: true });
      return o;
    };

    // ---------------------------------------------------------------- 1. Entrance plaza / gap city
    const pil = O('Chrome Pillar', 'pole');
    for (const z of [14.5, 18, 21.5, 25])
      for (let x = -13; x <= 13; x += 3.25) {
        if (Math.abs(x) < 2 && z > 16) continue;
        const jx = x + (rnd() - 0.5) * 1.1,
          jz = z + (rnd() - 0.5) * 1.0,
          h = 1.2 + Math.floor(rnd() * 4) * 0.6;
        pipe(pil, v3(jx, 0, jz), v3(jx, h, jz), 0.13 + rnd() * 0.07, 'chrome');
        pipe(pil, v3(jx, h, jz), v3(jx, h + 0.03, jz), 0.2, NE[Math.floor(rnd() * 3)], { noCollide: true, glow: true });
      }
    // planters and low walls with gaps of different lengths between them (open-topped gaps: hop them or thread them low)
    const pln = O('Planter', 'deco');
    for (const [x0, x1, z, hh, m] of [
      [-15, -11, 28, 0.3, 'vMint'],
      [-9.5, -6.5, 28, 0.3, 'vPink'],
      [-4.5, -2.2, 28, 0.3, 'vMint'],
      [2.2, 5.5, 28, 0.3, 'vPink'],
      [7, 9, 28, 0.3, 'vMint'],
      [11.5, 15, 28, 0.3, 'vPink'],
      [-14, -9, 12.6, 0.55, 'vLav'],
      [-6.5, -3.4, 12.6, 0.55, 'vLav'],
      [3.4, 6.5, 12.6, 0.55, 'vLav'],
      [9, 14, 12.6, 0.55, 'vLav']
    ]) {
      box(pln, v3((x0 + x1) / 2, hh, z), v3((x1 - x0) / 2, hh, 0.45), m);
      neon(pln, v3((x0 + x1) / 2, 2 * hh + 0.012, z - 0.44), v3((x1 - x0) / 2, 0.012, 0.015), 'neonCyan');
      neon(pln, v3((x0 + x1) / 2, 2 * hh + 0.012, z + 0.44), v3((x1 - x0) / 2, 0.012, 0.015), 'neonPink');
    }
    frame('Gap Frame', -7.9, 20, 1.3, 1.5, 'x', 'vPink', 'neonPink');
    frame('Gap Frame', 7.9, 23.2, 1.8, 2.2, 'x', 'vMint', 'neonCyan');
    frame('Gap Frame', 0, 16.2, 2.4, 1.8, 'x', 'chrome', 'neonYellow');
    frame('Gap Frame', -12.2, 16.3, 1.2, 1.2, 'z', 'chrome', 'neonPurple');
    // floating acrylic platforms at staggered heights
    for (const [x, z, y, w, ry] of [
      [-5, 23.4, 1.25, 1.7, 0],
      [4.6, 19.6, 1.8, 1.9, 0],
      [-10.6, 23.6, 2.4, 1.6, 0],
      [10.8, 17.2, 2.9, 1.8, 0],
      [0, 22.6, 3.3, 2.2, 0],
      [5.2, 26, 1.1, 1.5, 0]
    ]) {
      const o = O('Acrylic Platform', 'overunder', {
        obstacle: { a: v3(x - w / 2, 0, z), b: v3(x + w / 2, 0, z), under: y - 0.035, over: y + 0.035 }
      });
      box(o, v3(x, y, z), v3(w / 2, 0.03, 0.5), 'acrylic', ry, 0, 0, { alpha: true });
      for (const s of [-1, 1]) neon(o, v3(x, y, z + s * 0.5), v3(w / 2, 0.012, 0.012), s > 0 ? 'neonPink' : 'neonCyan');
    }
    // knife-edge ledges round the plaza (ride them like walls, balance along the top)
    for (const [cx, cz, hx, hz, n] of [
      [-16.5, 21.5, 0.07, 9.5, v3(1, 0, 0)],
      [16.5, 21.5, 0.07, 9.5, v3(-1, 0, 0)],
      [-9.5, 31, 7, 0.07, v3(0, 0, -1)],
      [9.5, 31, 7, 0.07, v3(0, 0, -1)]
    ]) {
      const o = O('Plaza Ledge', 'wall', { wallNormal: n });
      box(o, v3(cx, 0.55, cz), v3(hx, 0.55, hz), 'vConcrete');
      neon(o, v3(cx, 1.112, cz), v3(Math.max(hx, 0.02), 0.012, Math.max(hz, 0.02)), 'neonPink');
    }
    // neon stairs up to the courtyard deck (5 steps east, 7 shallow ones west, a switchback landing in the middle)
    const st = O('Neon Stairs', 'deco');
    for (const [cx, n, w] of [
      [8, 5, 2.2],
      [-8, 7, 2.2]
    ])
      for (let i = 0; i < n; i++) {
        const hh = (1.2 * (i + 1)) / n / 2,
          zc = 12.0 + (n - i - 0.5) * (2.4 / n) - 2.4 - 0.0;
        box(st, v3(cx, hh, zc + 2.4), v3(w, hh, 1.2 / n), i % 2 ? 'vPink' : 'vLav');
        neon(st, v3(cx, 2 * hh + 0.012, zc + 2.4 + 1.2 / n - 0.02), v3(w, 0.012, 0.02), i % 2 ? 'neonCyan' : 'neonPink');
      }
    addPilot(K, 2.6, 28.9);

    // ---------------------------------------------------------------- 3. Courtyard bowl and transfer zone
    // a deck 1.2 m up on all four sides (the bowl is the floor inside it), ramps down into it, tunnels through it
    const DK = 1.2,
      deck = O('Courtyard Deck', 'deco');
    const slab = (x0, x1, z0, z1, m = 'vConcrete') =>
      box(deck, v3((x0 + x1) / 2, DK / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, DK / 2, (z1 - z0) / 2), m);
    // south and north decks have a tunnel at x = 0; east and west ones at z = 0
    for (const zs of [
      [9, 12],
      [-12, -9]
    ]) {
      slab(-12, -1.1, zs[0], zs[1]);
      slab(1.1, 12, zs[0], zs[1]);
    }
    for (const xs of [
      [9, 12],
      [-12, -9]
    ]) {
      slab(xs[0], xs[1], -9, -1.1, 'vLav');
      slab(xs[0], xs[1], 1.1, 9, 'vLav');
    }
    for (const [cx, cz, ax, g] of [
      [0, 10.5, 'x', 'neonPink'],
      [0, -10.5, 'x', 'neonCyan'],
      [10.5, 0, 'z', 'neonYellow'],
      [-10.5, 0, 'z', 'neonPurple']
    ]) {
      const o = O('Bowl Tunnel', 'overunder'),
        X = ax === 'x';
      box(o, v3(cx, DK - 0.09, cz), v3(X ? 1.1 : 1.5, 0.09, X ? 1.5 : 1.1), 'vConcrete');
      o.obstacle = {
        a: v3(cx - (X ? 1.1 : 0), 0, cz - (X ? 0 : 1.1)),
        b: v3(cx + (X ? 1.1 : 0), 0, cz + (X ? 0 : 1.1)),
        under: DK - 0.18,
        over: DK
      };
      for (const s of [-1, 1])
        neon(o, v3(cx + (X ? s * 1.08 : 0), 0.03, cz + (X ? 0 : s * 1.08)), v3(X ? 0.015 : 1.5, 0.015, X ? 1.5 : 0.015), g);
      neon(o, v3(cx, DK - 0.2, cz), v3(X ? 1.0 : 0.02, 0.012, X ? 0.02 : 1.0), g);
      O('Bowl Tunnel opening', 'gap', {
        gap: {
          c: v3(cx, (DK - 0.18) / 2, cz),
          n: X ? v3(0, 0, 1) : v3(1, 0, 0),
          hu: 1.1,
          hv: (DK - 0.18) / 2,
          u: X ? v3(1, 0, 0) : v3(0, 0, 1)
        }
      });
    }
    // transitions: banked slabs from the bowl floor up to the deck lip, either side of each tunnel
    const RUN = 1.9,
      RL = Math.hypot(RUN, DK) / 2,
      RA = Math.atan2(DK, RUN),
      ramp = O('Bowl Transition', 'deco');
    for (const [x0, x1] of [
      [-9, -1.3],
      [1.3, 9]
    ])
      for (const s of [-1, 1]) {
        box(ramp, v3((x0 + x1) / 2, DK / 2 - 0.02, s * (9 - RUN / 2)), v3((x1 - x0) / 2, 0.03, RL), 'vRubber', 0, -s * RA, 0);
        box(ramp, v3(s * (9 - RUN / 2), DK / 2 - 0.02, (x0 + x1) / 2), v3(RL, 0.03, (x1 - x0) / 2), 'vRubber', 0, 0, s * RA);
      }
    for (const s of [-1, 1]) {
      neon(deck, v3(0, DK + 0.012, s * 9.02), v3(9, 0.012, 0.02), 'neonCyan');
      neon(deck, v3(s * 9.02, DK + 0.012, 0), v3(0.02, 0.012, 9), 'neonPink');
    }
    // central platform with a rail on each side
    const cp = O('Centre Platform', 'deco');
    box(cp, v3(0, 0.45, 0), v3(2, 0.45, 2), 'vPink');
    neon(cp, v3(0, 0.912, 0), v3(2, 0.012, 2), 'neonPurple');
    box(cp, v3(0, 0.905, 0), v3(1.96, 0.012, 1.96), 'vPink', 0, 0, 0, { noCollide: true });
    for (const [x, z] of [
      [-1.95, -1.95],
      [1.95, -1.95],
      [-1.95, 1.95],
      [1.95, 1.95]
    ])
      box(cp, v3(x, 1.2, z), v3(0.03, 0.3, 0.03), 'chrome');
    bar('Platform Rail', v3(-1.95, 1.5, -1.95), v3(1.95, 1.5, -1.95), 0.03, 'chrome', 'neonCyan');
    bar('Platform Rail', v3(-1.95, 1.5, 1.95), v3(1.95, 1.5, 1.95), 0.03, 'chrome', 'neonCyan');
    bar('Platform Rail', v3(-1.95, 1.5, -1.95), v3(-1.95, 1.5, 1.95), 0.03, 'chrome', 'neonPink');
    bar('Platform Rail', v3(1.95, 1.5, -1.95), v3(1.95, 1.5, 1.95), 0.03, 'chrome', 'neonPink');
    // chrome islands hovering over the bowl
    for (const [x, z, y, r] of [
      [-5.2, -4.6, 2.6, 1.0],
      [5, -5.2, 3.5, 1.15],
      [5.6, 4.6, 2.3, 0.9],
      [-4.8, 5.2, 4.3, 1.2],
      [0, 0, 5.4, 1.4]
    ]) {
      const o = O('Chrome Island', 'overunder', {
        round: { c: v3(x, 0, z), r, under: y - 0.05, over: y + 0.05 },
        obstacle: { a: v3(x - r, 0, z), b: v3(x + r, 0, z), under: y - 0.05, over: y + 0.05 }
      });
      disc(o, v3(x, y, z), r, 0.045, 'chrome');
      o.vis.push({ shape: 'disc', c: v3(x, y - 0.05, z), r: r * 1.02, th: 0.008, mat: NE[Math.floor(rnd() * 3)], glow: true });
    }
    // broken classical columns at the corners of the deck
    for (const [x, z, h] of [
      [-10.5, -10.5, 5.2],
      [10.5, -10.5, 3.1],
      [-10.5, 10.5, 2.2],
      [10.5, 10.5, 4.4],
      [-10.5, 5, 3.6],
      [10.5, -5, 2.6]
    ]) {
      const o = O('Broken Column', 'pole');
      box(o, v3(x, DK + 0.12, z), v3(0.42, 0.12, 0.42), 'marble');
      pipe(o, v3(x, DK + 0.24, z), v3(x, DK + h, z), 0.24, 'marble');
      box(o, v3(x, DK + h + 0.03, z), v3(0.2, 0.05, 0.16), 'marble', 0.6, 0.25, 0.15, { noCollide: true });
    }

    // ---------------------------------------------------------------- 2. Main hall / pillar forest, and 4. the rooftop
    const HZ0 = -32,
      HZ1 = -16,
      HX = 18,
      HH = 10.4,
      hall = O('Main Hall', 'building', { wallNormal: v3(0, 0, 1), tall: HH });
    windowWall(
      hall,
      'x',
      HZ0 - 0.2,
      -(HX + 0.4),
      HX + 0.4,
      0,
      HH,
      0.2,
      'vLav',
      Array.from({ length: 8 }, (_, i) => ({ c: -15.75 + i * 4.5, hw: 1.3 })),
      [[5.4, 7.8]],
      'Hall Window',
      'neonPink'
    ); // north wall, with a row of open windows
    // the south face: an open colonnade below, a band of wall above it carrying the pilot's pieces
    box(hall, v3(0, 4.4 + (HH - 4.4) / 2, HZ1 + 0.2), v3(HX + 0.4, (HH - 4.4) / 2, 0.2), 'vConcrete', 0, 0, 0, {
      graffiti: 'south',
      art: [
        { name: 'clappy', x: 0.07, y: 3.0, h: 4.4, rot: -0.04 },
        { name: 'mopenguinz', x: 0.31, y: 3.0, h: 4.0, rot: 0.03 },
        { name: 'fpvyourworld', x: 0.43, y: 3.0, h: 3.8, rot: -0.02 },
        { name: 'heyhey', x: 0.56, y: 3.1, h: 3.8, rot: 0.02 },
        { name: 'ridgeripper', x: 0.69, y: 3.3, h: 1.6, rot: -0.03 },
        { name: 'byteme', x: 0.81, y: 3.0, h: 4.2, rot: -0.03 },
        { name: 'rwdc', x: 0.93, y: 2.9, h: 4.0, rot: 0.05 }
      ]
    });
    neon(hall, v3(0, 4.4, HZ1 + 0.42), v3(HX, 0.03, 0.03), 'neonPink');
    for (const s of [-1, 1]) {
      // end walls with a tall doorway each
      const ew = O('Hall End Wall', 'wall', { wallNormal: v3(-s, 0, 0) }),
        x = s * (HX + 0.2),
        zc = (HZ0 + HZ1) / 2;
      box(ew, v3(x, HH / 2, HZ0 + 2.6), v3(0.2, HH / 2, 2.6), 'vMint');
      box(ew, v3(x, HH / 2, HZ1 - 2.6), v3(0.2, HH / 2, 2.6), 'vMint');
      box(ew, v3(x, 4.2 + (HH - 4.2) / 2, zc), v3(0.2, (HH - 4.2) / 2, 2.8), 'vMint');
      neon(ew, v3(x - s * 0.22, 4.2, zc), v3(0.02, 0.03, 2.8), 'neonCyan');
      O('Hall Doorway', 'gap', { gap: { c: v3(x, 2.1, zc), n: v3(1, 0, 0), hu: 2.8, hv: 2.1, u: v3(0, 0, 1) } });
    }
    // the pillar forest: round and square in turn, on a grid tight enough to weave
    const rp = O('Hall Pillar', 'pole'),
      sp = O('Square Pillar', 'deco');
    [-29.2, -25.6, -22, -18.4].forEach((z, r) => {
      for (let i = 0; i < 9; i++) {
        const x = -15 + i * 3.75;
        if ((i + r) % 2) {
          box(sp, v3(x, HH / 2, z), v3(0.26, HH / 2, 0.26), 'vPink');
          neon(sp, v3(x, 0.02, z), v3(0.3, 0.02, 0.3), 'neonPink');
        } else {
          pipe(rp, v3(x, 0, z), v3(x, HH, z), 0.24, 'marble');
          pipe(rp, v3(x, 0.02, z), v3(x, 0.05, z), 0.3, 'neonCyan', { noCollide: true, glow: true });
        }
      }
    });
    // beams between pillars at two heights, broken catwalks higher up, a knife-edge rail along the south side
    bar('Hall Beam', v3(-15, 2.6, -25.6), v3(-3.75, 2.6, -25.6), 0.07, 'chrome', 'neonCyan');
    bar('Hall Beam', v3(0, 4.3, -22), v3(15, 4.3, -22), 0.07, 'chrome', 'neonPink');
    bar('Hall Beam', v3(-7.5, 3.4, -29.2), v3(-7.5, 3.4, -18.4), 0.07, 'chrome', 'neonYellow');
    bar('Hall Beam', v3(7.5, 2.2, -29.2), v3(7.5, 2.2, -22), 0.07, 'chrome', 'neonPurple');
    for (const [x0, x1, z, y] of [
      [-18, -9.2, -27.4, 6.2],
      [-5.4, 3.2, -27.4, 6.2],
      [6.4, 18, -20.2, 7.4]
    ]) {
      const o = O('Broken Catwalk', 'overunder', { obstacle: { a: v3(x0, 0, z), b: v3(x1, 0, z), under: y - 0.06, over: y + 0.06 } });
      box(o, v3((x0 + x1) / 2, y, z), v3((x1 - x0) / 2, 0.05, 0.6), 'vMint');
      for (const s of [-1, 1]) neon(o, v3((x0 + x1) / 2, y - 0.06, z + s * 0.6), v3((x1 - x0) / 2, 0.012, 0.012), 'neonCyan');
    }
    {
      const o = O('Hall Rail', 'overunder', { obstacle: { a: v3(-16.5, 0, -17), b: v3(16.5, 0, -17), under: 1.5, over: 1.72 } });
      box(o, v3(0, 1.61, -17), v3(16.5, 0.11, 0.04), 'vConcrete');
      neon(o, v3(0, 1.735, -17), v3(16.5, 0.012, 0.04), 'neonYellow');
      for (let x = -16.5; x <= 16.5; x += 5.5) box(o, v3(x, 0.75, -17), v3(0.05, 0.75, 0.05), 'chrome');
    }
    // the roof: three sections with dive gaps between, parapets to ride, pillars, fallen column drums
    const RY = HH + 0.15,
      roof = O('Hall Roof', 'deco', { perchHeight: RY + 0.15 }),
      zc = (HZ0 + HZ1) / 2,
      zh = (HZ1 - HZ0) / 2 + 0.4;
    for (const [x0, x1, m] of [
      [-18.4, -7.5, 'vLav'],
      [-4.5, 4.5, 'vPink'],
      [7.5, 18.4, 'vLav']
    ]) {
      box(roof, v3((x0 + x1) / 2, RY, zc), v3((x1 - x0) / 2, 0.15, zh), m);
      for (let z = HZ0 + 2; z < HZ1; z += 2) neon(roof, v3((x0 + x1) / 2, RY + 0.158, z), v3((x1 - x0) / 2, 0.006, 0.02), 'neonCyan');
      for (let x = x0 + 1.5; x < x1; x += 3) neon(roof, v3(x, RY + 0.158, zc), v3(0.02, 0.006, zh), 'neonPink');
      for (const s of [-1, 1]) neon(roof, v3(s > 0 ? x1 : x0, RY + 0.17, zc), v3(0.03, 0.02, zh), 'neonYellow');
    }
    for (const [cx, cz, hx, hz, n] of [
      [0, HZ0 - 0.3, 18.4, 0.08, v3(0, 0, 1)],
      [0, HZ1 + 0.3, 18.4, 0.08, v3(0, 0, -1)]
    ]) {
      const o = O('Roof Parapet', 'wall', { wallNormal: n });
      for (const [x0, x1] of [
        [-18.4, -7.5],
        [-4.5, 4.5],
        [7.5, 18.4]
      ])
        box(o, v3((x0 + x1) / 2, RY + 0.55, cz), v3((x1 - x0) / 2, 0.4, hz), 'vConcrete');
      neon(o, v3(cx, RY + 0.962, cz), v3(hx, 0.012, hz), 'neonPink');
    }
    const rpil = O('Roof Pillar', 'pole');
    for (const [x, z, h] of [
      [-13, -28, 2.4],
      [-10.5, -20, 1.6],
      [0, -24, 2.8],
      [2.5, -29, 1.5],
      [11, -19.5, 2.2],
      [15, -27, 1.8]
    ]) {
      pipe(rpil, v3(x, RY + 0.15, z), v3(x, RY + 0.15 + h, z), 0.12, 'chrome');
      pipe(rpil, v3(x, RY + 0.15 + h, z), v3(x, RY + 0.18 + h, z), 0.18, 'neonPurple', { noCollide: true, glow: true });
    }
    const fc = O('Fallen Column', 'deco');
    pipe(fc, v3(-16, RY + 0.5, -23), v3(-12.6, RY + 0.5, -24.2), 0.34, 'marble');
    pipe(fc, v3(9.5, RY + 0.5, -27.5), v3(12, RY + 0.5, -25.2), 0.34, 'marble');
    pipe(fc, v3(-2.5, RY + 0.45, -19.5), v3(-0.6, RY + 0.45, -19), 0.3, 'marble');

    // ---------------------------------------------------------------- 5. Side wings
    // east: a low classroom shell (roof at 3 m: a second, lower roof line to gap to from the hall)
    const EX0 = 20,
      EX1 = 30,
      EZ0 = -12,
      EZ1 = 10,
      CH = 2.8,
      cls = O('Classroom Shell', 'building', { wallNormal: v3(-1, 0, 0) });
    windowWall(
      cls,
      'z',
      EX1 + 0.1,
      EZ0,
      EZ1,
      0,
      CH,
      0.1,
      'vMint',
      Array.from({ length: 5 }, (_, i) => ({ c: EZ0 + 2.4 + i * 4.4, hw: 1.1 })),
      [[1.0, 2.2]],
      'Classroom Window',
      'neonCyan'
    ); // east wall: five open windows
    // west wall: segments leaving two doorways (z -6, z 4) and two windows (z -1, z 8)
    for (const [z0, z1] of [
      [EZ0, -6.8],
      [-5.2, -1.7],
      [-0.3, 3.2],
      [4.8, 7.4],
      [8.6, EZ1]
    ])
      box(cls, v3(EX0 - 0.1, CH / 2, (z0 + z1) / 2), v3(0.1, CH / 2, (z1 - z0) / 2), 'vPink');
    for (const zd of [-6, 4]) {
      box(cls, v3(EX0 - 0.1, 2.2 + (CH - 2.2) / 2, zd), v3(0.1, (CH - 2.2) / 2, 0.8), 'vPink');
      neon(cls, v3(EX0 - 0.21, 2.2, zd), v3(0.012, 0.02, 0.8), 'neonCyan');
      O('Classroom Door', 'gap', { gap: { c: v3(EX0 - 0.1, 1.1, zd), n: v3(1, 0, 0), hu: 0.8, hv: 1.1, u: v3(0, 0, 1) } });
    }
    for (const zw of [-1, 8]) {
      box(cls, v3(EX0 - 0.1, 0.5, zw), v3(0.1, 0.5, 0.7), 'vPink');
      box(cls, v3(EX0 - 0.1, 1.9 + (CH - 1.9) / 2, zw), v3(0.1, (CH - 1.9) / 2, 0.7), 'vPink');
      neon(cls, v3(EX0 - 0.21, 1.0, zw), v3(0.012, 0.015, 0.7), 'neonYellow');
      O('Classroom Window', 'gap', { gap: { c: v3(EX0 - 0.1, 1.45, zw), n: v3(1, 0, 0), hu: 0.7, hv: 0.45, u: v3(0, 0, 1) } });
    }
    for (const [z, n] of [
      [EZ0 - 0.1, v3(0, 0, 1)],
      [EZ1 + 0.1, v3(0, 0, -1)]
    ]) {
      const o = O('Classroom End Wall', 'wall', { wallNormal: n });
      box(o, v3(EX0 + 1.9, CH / 2, z), v3(1.9, CH / 2, 0.1), 'vLav');
      box(o, v3(EX1 - 1.9, CH / 2, z), v3(1.9, CH / 2, 0.1), 'vLav');
      box(o, v3((EX0 + EX1) / 2, 2.3 + (CH - 2.3) / 2, z), v3(1.2, (CH - 2.3) / 2, 0.1), 'vLav');
      O('Classroom End Door', 'gap', { gap: { c: v3((EX0 + EX1) / 2, 1.15, z), n: v3(0, 0, 1), hu: 1.2, hv: 1.15, u: v3(1, 0, 0) } });
    }
    {
      const o = O('Classroom Roof', 'deco');
      box(o, v3((EX0 + EX1) / 2, CH + 0.1, (EZ0 + EZ1) / 2), v3((EX1 - EX0) / 2 + 0.3, 0.1, (EZ1 - EZ0) / 2 + 0.3), 'vLav');
      for (const s of [-1, 1])
        neon(
          o,
          v3((EX0 + EX1) / 2 + s * ((EX1 - EX0) / 2 + 0.3), CH + 0.212, (EZ0 + EZ1) / 2),
          v3(0.03, 0.012, (EZ1 - EZ0) / 2 + 0.3),
          'neonPink'
        );
    }
    // furniture-scale over/unders: low tables, floating shelves, a hanging frame
    for (const [x, z] of [
      [23, -9],
      [26.5, -9],
      [23, -3.4],
      [26.5, 1.2]
    ]) {
      const o = O('Low Table', 'overunder', { obstacle: { a: v3(x - 0.8, 0, z), b: v3(x + 0.8, 0, z), under: 0.68, over: 0.76 } });
      box(o, v3(x, 0.72, z), v3(0.8, 0.03, 0.42), 'vMint');
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) box(o, v3(x + sx * 0.74, 0.345, z + sz * 0.36), v3(0.025, 0.345, 0.025), 'chrome');
      neon(o, v3(x, 0.685, z), v3(0.8, 0.008, 0.42), 'neonCyan');
    }
    for (const [z, y] of [
      [-10.6, 1.3],
      [-10.6, 1.95],
      [5.6, 1.5]
    ]) {
      const o = O('Floating Shelf', 'overunder', { obstacle: { a: v3(27.4, 0, z), b: v3(29.6, 0, z), under: y - 0.03, over: y + 0.03 } });
      box(o, v3(28.5, y, z), v3(1.1, 0.025, 0.22), 'acrylic', 0, 0, 0, { alpha: true });
      neon(o, v3(28.5, y, z - 0.22), v3(1.1, 0.01, 0.01), 'neonPurple');
    }
    {
      const o = O('Hanging Frame', 'overunder', { obstacle: { a: v3(24.4, 0, 6.6), b: v3(25.6, 0, 6.6), under: 1.05, over: 2.0 } });
      for (const y of [1.05, 2.0]) pipe(o, v3(24.4, y, 6.6), v3(25.6, y, 6.6), 0.02, 'neonYellow', { glow: true });
      for (const x of [24.4, 25.6]) pipe(o, v3(x, 1.05, 6.6), v3(x, 2.0, 6.6), 0.02, 'neonYellow', { glow: true });
      O('Hanging Frame opening', 'gap', { gap: { c: v3(25, 1.525, 6.6), n: v3(0, 0, 1), hu: 0.58, hv: 0.45, u: v3(1, 0, 0) } });
    }
    // a cluster of thin poles for pole-jamming
    const tp = O('Thin Pole', 'pole');
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 3; j++) {
        const x = 22.4 + i * 1.0,
          z = 2.6 + j * 1.0 + (i % 2) * 0.3;
        pipe(tp, v3(x, 0, z), v3(x, CH, z), 0.022, (i + j) % 2 ? 'neonPink' : 'neonCyan', { glow: true });
      }
    // west: an open run of door frames to thread, in front of a wall of open windows
    for (let i = 0; i < 6; i++)
      frame('Door Frame', -25, -9 + i * 3.4, 1.3 - (i % 3) * 0.15, 2.1 - (i % 2) * 0.5, 'x', i % 2 ? 'vPink' : 'vMint', NE[i % 4]);
    {
      const o = O('Window Wall', 'wall', { wallNormal: v3(1, 0, 0) });
      windowWall(
        o,
        'z',
        -30.2,
        -12,
        10,
        0,
        4.4,
        0.2,
        'vLav',
        Array.from({ length: 6 }, (_, i) => ({ c: -10 + i * 3.6, hw: 1.3 })),
        [
          [0.5, 1.9],
          [2.3, 3.7]
        ],
        'Wall Window',
        'neonYellow'
      );
      neon(o, v3(-29.98, 4.412, -1), v3(0.02, 0.012, 11), 'neonCyan');
    }
    for (const [x, z, h] of [
      [-21, -11, 3.8],
      [-22, 11.5, 2.4]
    ]) {
      const o = O('Broken Column', 'pole');
      box(o, v3(x, 0.12, z), v3(0.42, 0.12, 0.42), 'marble');
      pipe(o, v3(x, 0.24, z), v3(x, h, z), 0.24, 'marble');
    }
    {
      const o = O('Fallen Column', 'deco');
      pipe(o, v3(-23.5, 0.34, 13.5), v3(-20.2, 0.34, 15), 0.34, 'marble');
    }

    const park = trickPark(K, -34, -1, -1, {
      post: 'chrome',
      bar: 'chrome',
      pole: 'marble',
      slab: 'vLav',
      wall: 'vMint',
      tower: 'vLav',
      accent: 'neonYellow',
      glow: true,
      zone: 'vChromeFloor'
    });
    const zones = [
      park.zone,
      { shape: 'zone', mat: 'vPlaza', c: v3(0, 0.006, 21.6), h: v3(16.4, 0, 9.5) },
      { shape: 'zone', mat: 'vRubberFloor', c: v3(0, 0.008, 0), h: v3(9, 0, 9) },
      { shape: 'zone', mat: 'vChromeFloor', c: v3(0, 0.006, -24), h: v3(18, 0, 8) },
      { shape: 'zone', mat: 'vChromeFloor', c: v3(25, 0.006, -1), h: v3(5, 0, 11) },
      { shape: 'zone', mat: 'vPlaza', c: v3(-25, 0.006, -1), h: v3(4.6, 0, 11) }
    ];
    return K.done({
      id: 'school',
      title: 'the vaporwave school',
      theme: 'vapor',
      zones,
      spawn: { pos: v3(0, 0.03, 29.4), yaw: 0 },
      bounds: { x: [-68, 34], z: [-36, 34] }
    });
  }

  // =============================================================== The Playground, filled out
  // The original map is left exactly as it was (the tests and the bot fly it); the game adds these on top. Same idea as
  // the school — more height layers, more lines through the same space, gaps, ledges, a pole run — in the playground's
  // own materials: plywood, scaffold tube, concrete, brick, painted steel. Safety-yellow edges mark what is meant to be
  // tricked. Placed in the empty corners so the flagpole, lamp posts and trees keep their room.
  function addPlaygroundExtras(w) {
    const K = kit(w),
      { O, box, pipe } = K;
    // power lines count as over/unders (owner, 2026-11-19): the skyline's wires (drawn by worldview.js: 8.6 and 8.2 m at the
    // poles, sagging 0.6 m in the middle of each span) get one over/under per span, under the lowest sag, over the highest wire
    for (const [x0, x1] of [
      [-30, 0],
      [0, 30]
    ])
      O('Power Lines', 'overunder', { obstacle: { a: v3(x0, 0, 30), b: v3(x1, 0, 30), under: 7.5, over: 8.7 } });
    const stripe = (o, c, h, ry = 0) => box(o, c, h, 'plasticYellow', ry, 0, 0, { noCollide: true });
    const bar = (name, a, b, r, mat) => {
      const o = O(name, 'overunder', {
        obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: Math.min(a.y, b.y) - r, over: Math.max(a.y, b.y) + r }
      });
      pipe(o, a, b, r, mat);
      return o;
    };
    // ---- skate corner (south-east): ledges, a manual pad, kickers with a gap, a flat rail, stairs up to a platform
    for (const [cx, cz, L, ry, n] of [
      [7.5, 18.2, 2.6, Math.PI / 2, v3(0, 0, -1)],
      [11.9, 15.0, 2.2, 0, v3(1, 0, 0)]
    ]) {
      const o = O('Concrete Ledge', 'wall', { wallNormal: n });
      box(o, v3(cx, 0.28, cz), v3(0.14, 0.28, L), 'concrete', ry);
      stripe(o, v3(cx, 0.565, cz), v3(0.14, 0.006, L), ry);
    }
    {
      const o = O('Manual Pad', 'deco');
      box(o, v3(9.4, 0.14, 15.6), v3(1.6, 0.14, 0.8), 'concrete');
      stripe(o, v3(9.4, 0.284, 14.82), v3(1.6, 0.005, 0.03));
      stripe(o, v3(9.4, 0.284, 16.38), v3(1.6, 0.005, 0.03));
    }
    {
      const o = O('Kicker Gap', 'deco'),
        A = Math.atan2(0.55, 1.5),
        L = Math.hypot(0.55, 1.5) / 2;
      box(o, v3(5.6, 0.27, 12.6), v3(L, 0.025, 0.7), 'wood', 0, 0, A);
      box(o, v3(9.4, 0.27, 12.6), v3(L, 0.025, 0.7), 'wood', 0, 0, -A); // facing each other, 2.3 m of air between the lips
      for (const [x, s] of [
        [6.33, 1],
        [8.67, -1]
      ]) {
        box(o, v3(x, 0.27, 12.6), v3(0.02, 0.27, 0.7), 'wood');
        stripe(o, v3(x - s * 0.03, 0.548, 12.6), v3(0.03, 0.006, 0.7));
      }
    }
    {
      const o = bar('Flat Rail', v3(11.2, 0.5, 17.6), v3(15.2, 0.5, 17.6), 0.03, 'galv');
      for (const x of [11.4, 13.2, 15.0]) box(o, v3(x, 0.235, 17.6), v3(0.03, 0.235, 0.03), 'galv');
    }
    {
      const o = O('Stair Platform', 'deco');
      box(o, v3(15.6, 0.5, 11.4), v3(1.4, 0.5, 1.5), 'concrete');
      for (let i = 0; i < 4; i++) box(o, v3(13.95 - i * 0.3, 0.1 + (3 - i) * 0.1, 11.4), v3(0.15, 0.1 + (3 - i) * 0.1, 1.5), 'concrete');
      for (let i = 0; i < 4; i++) stripe(o, v3(13.82 - i * 0.3, 0.205 + (3 - i) * 0.2, 11.4), v3(0.02, 0.005, 1.5));
      stripe(o, v3(14.22, 1.005, 11.4), v3(0.03, 0.005, 1.5));
      const r = bar('Stair Handrail', v3(12.9, 0.95, 12.8), v3(14.2, 1.75, 12.8), 0.025, 'paintRed');
      box(r, v3(12.9, 0.5, 12.8), v3(0.025, 0.45, 0.025), 'paintRed');
      box(r, v3(14.2, 1.375, 12.8), v3(0.025, 0.375, 0.025), 'paintRed');
    }
    // a plywood trick wall with a window and a doorway to thread
    {
      const o = O('Plywood Wall', 'wall', { wallNormal: v3(-1, 0, 0) }),
        x = 4.6,
        T = 0.03;
      for (const [z0, z1, y0, y1] of [
        [14.0, 14.6, 0, 2.4],
        [15.5, 16.2, 0, 2.4],
        [14.6, 15.5, 1.7, 2.4],
        [16.2, 16.9, 0, 1.0],
        [16.2, 16.9, 1.6, 2.4],
        [16.9, 17.4, 0, 2.4]
      ])
        box(o, v3(x, (y0 + y1) / 2, (z0 + z1) / 2), v3(T, (y1 - y0) / 2, (z1 - z0) / 2), 'wood');
      for (const z of [14.0, 17.4]) box(o, v3(x + 0.35, 0.6, z), v3(0.35, 0.03, 0.03), 'wood', 0, 0, 0.9);
      stripe(o, v3(x - T - 0.004, 1.7, 15.05), v3(0.004, 0.03, 0.45));
      stripe(o, v3(x - T - 0.004, 1.0, 16.55), v3(0.004, 0.03, 0.35));
      stripe(o, v3(x - T - 0.004, 1.6, 16.55), v3(0.004, 0.03, 0.35));
      O('Plywood Doorway', 'gap', { gap: { c: v3(x, 0.85, 15.05), n: v3(1, 0, 0), hu: 0.45, hv: 0.85, u: v3(0, 0, 1) } });
      O('Plywood Window', 'gap', { gap: { c: v3(x, 1.3, 16.55), n: v3(1, 0, 0), hu: 0.35, hv: 0.3, u: v3(0, 0, 1) } });
    }
    // ---- scaffold tower (west): three plank decks to go over, under and between, on a cluster of standards
    {
      const X0 = -15.4,
        X1 = -12.2,
        Z0 = 0.6,
        Z1 = 4.6,
        sc = O('Scaffold', 'pole');
      for (const x of [X0, (X0 + X1) / 2, X1]) for (const z of [Z0, Z1]) pipe(sc, v3(x, 0, z), v3(x, 5.6, z), 0.03, 'galv');
      for (const y of [1.4, 3.1, 4.8]) {
        for (const z of [Z0, Z1]) pipe(sc, v3(X0, y - 0.06, z), v3(X1, y - 0.06, z), 0.022, 'galv', { noCollide: true });
        for (const x of [X0, X1]) pipe(sc, v3(x, y - 0.06, Z0), v3(x, y - 0.06, Z1), 0.022, 'galv', { noCollide: true });
      }
      pipe(sc, v3(X0, 0.1, Z0), v3(X0, 3.0, Z1), 0.02, 'galv', { noCollide: true });
      pipe(sc, v3(X1, 1.5, Z1), v3(X1, 4.7, Z0), 0.02, 'galv', { noCollide: true }); // braces
      // decks: the low one spans the bay, the middle one leaves a gap at one end, the top one is two planks with a slot between
      for (const [y, z0, z1, x0, x1] of [
        [1.4, Z0, Z1, X0, X1],
        [3.1, Z0 + 1.3, Z1, X0, X1],
        [4.8, Z0, Z1, X0, X0 + 1.2],
        [4.8, Z0, Z1, X1 - 1.2, X1]
      ]) {
        const o = O('Scaffold Deck', 'overunder', {
          obstacle: { a: v3((x0 + x1) / 2, 0, z0), b: v3((x0 + x1) / 2, 0, z1), under: y - 0.03, over: y + 0.03 }
        });
        box(o, v3((x0 + x1) / 2, y, (z0 + z1) / 2), v3((x1 - x0) / 2, 0.025, (z1 - z0) / 2), 'wood');
        for (const x of [x0, x1]) stripe(o, v3(x, y + 0.027, (z0 + z1) / 2), v3(0.025, 0.003, (z1 - z0) / 2));
      }
      for (let i = 1; i <= 16; i++)
        pipe(sc, v3(X1 + 0.05, i * 0.3, Z0 - 0.02), v3(X1 + 0.05, i * 0.3, Z0 + 0.38), 0.012, 'galv', { noCollide: true }); // ladder rungs
    }
    // a plywood tunnel on the ground beside it
    {
      const o = O('Plywood Tunnel', 'overunder'),
        x0 = -10.6,
        x1 = -7.6,
        z = 7.4,
        hw = 0.5,
        hh = 0.9;
      for (const s of [-1, 1]) box(o, v3((x0 + x1) / 2, hh / 2, z + s * hw), v3((x1 - x0) / 2, hh / 2, 0.02), 'wood');
      box(o, v3((x0 + x1) / 2, hh + 0.02, z), v3((x1 - x0) / 2, 0.02, hw + 0.04), 'wood');
      for (const x of [x0, x1]) stripe(o, v3(x, hh + 0.02, z), v3(0.02, 0.022, hw + 0.04));
      o.obstacle = { a: v3(x0, 0, z), b: v3(x1, 0, z), under: hh, over: hh + 0.04 };
      for (const x of [x0, x1])
        O('Tunnel Mouth', 'gap', { gap: { c: v3(x, hh / 2, z), n: v3(1, 0, 0), hu: hw, hv: hh / 2, u: v3(0, 0, 1) } });
    }
    // ---- bollard run (east): painted steel posts of different heights to weave and figure-8
    {
      const o = O('Bollard', 'pole'),
        cols = ['paintRed', 'paintBlue', 'paintGreen', 'paintOrange', 'plasticYellow'];
      [
        [14.6, -6.4, 1.6],
        [13.5, -4.4, 2.4],
        [15.4, -2.6, 1.3],
        [14.0, 0.6, 2.8],
        [15.6, 2.4, 1.9],
        [13.8, 4.2, 1.5]
      ].forEach(([x, z, h], i) => {
        pipe(o, v3(x, 0, z), v3(x, h, z), 0.07, cols[i % 5]);
        pipe(o, v3(x, h, z), v3(x, h + 0.02, z), 0.09, 'plasticYellow', { noCollide: true });
      });
    }
    // ---- sign gantry (south of the cones): two posts and a truss, (its hanging planks were removed at the pilot's request)
    {
      const o = O('Sign Gantry', 'overunder', { obstacle: { a: v3(-7.2, 0, 7.2), b: v3(-3.2, 0, 7.2), under: 3.05, over: 3.45 } }),
        z = 7.2;
      for (const x of [-7.2, -3.2]) {
        pipe(o, v3(x, 0, z), v3(x, 3.4, z), 0.05, 'galv');
        box(o, v3(x, 0.03, z), v3(0.18, 0.03, 0.18), 'metalPlate');
      }
      pipe(o, v3(-7.2, 3.4, z), v3(-3.2, 3.4, z), 0.04, 'galv');
      pipe(o, v3(-7.2, 3.1, z), v3(-3.2, 3.1, z), 0.03, 'galv');
      for (let i = 0; i < 8; i++)
        pipe(o, v3(-7.2 + i * 0.5, 3.1 + (i % 2) * 0.3, z), v3(-6.7 + i * 0.5, 3.4 - (i % 2) * 0.3, z), 0.012, 'galv', { noCollide: true });
      // the sign (owner, 2026-11-19): a solid panel hung off the lower rail on four short straps, the Metal Craft FPV logo on both
      // faces (assets/flags/metalcraft.webp, the pilot's own mark, added at the owner's request for this game only)
      {
        const W = 2.6,
          H = 0.9,
          cy = 3.06 - 0.06 - H / 2,
          sb = makeBox(v3(-5.2, cy, z), v3(W / 2, H / 2, 0.02));
        sb.leaf = true;
        o.prims.push(sb);
        o.vis.push({ shape: 'box', c: v3(-5.2, cy, z), h: v3(W / 2, H / 2, 0.02), mat: 'metal', euler: [0, 0, 0] });
        for (const s of [1, -1])
          o.vis.push({ shape: 'sign', c: v3(-5.2, cy, z + s * 0.023), w: W, h: H, ry: s > 0 ? 0 : Math.PI, mat: 'signMetalcraft' });
        for (const dx of [-1.15, -0.4, 0.4, 1.15])
          pipe(o, v3(-5.2 + dx, cy + H / 2, z), v3(-5.2 + dx, 3.08, z), 0.012, 'galv', { noSurvey: true });
      }
    } // (the two hanging planks that were here were taken out at the pilot's request)
    // ---- up high: fire-escape landings on the building's east end, and things to play with on the roof
    for (const [y, x0, x1] of [
      [4.6, 13.7, 15.8],
      [9.4, 13.7, 15.8]
    ]) {
      const z = -21.45,
        o = O('Fire Escape', 'overunder', { obstacle: { a: v3(x0, 0, z), b: v3(x1, 0, z), under: y - 0.03, over: y + 0.03 } });
      box(o, v3((x0 + x1) / 2, y, z), v3((x1 - x0) / 2, 0.025, 0.55), 'metalPlate');
      stripe(o, v3((x0 + x1) / 2, y + 0.027, z + 0.53), v3((x1 - x0) / 2, 0.003, 0.02));
      pipe(o, v3(x0, y + 0.9, z + 0.53), v3(x1, y + 0.9, z + 0.53), 0.02, 'rust');
      for (const x of [x0, x1]) box(o, v3(x, y + 0.45, z + 0.53), v3(0.02, 0.45, 0.02), 'rust');
    }
    {
      const mast = O('Roof Antenna', 'pole');
      pipe(mast, v3(10, 14.8, -27), v3(10, 19.6, -27), 0.035, 'galv');
      box(mast, v3(10, 14.86, -27), v3(0.25, 0.06, 0.25), 'metalPlate');
      for (const y of [17.2, 18.4]) pipe(mast, v3(9.5, y, -27), v3(10.5, y, -27), 0.012, 'galv', { noCollide: true });
      const tank = O('Water Tank', 'overunder', { obstacle: { a: v3(3.2, 0, -27.5), b: v3(4.8, 0, -27.5), under: 15.75, over: 17.3 } });
      box(tank, v3(4, 16.5, -27.5), v3(0.8, 0.75, 0.8), 'rust');
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) box(tank, v3(4 + sx * 0.7, 15.3, -27.5 + sz * 0.7), v3(0.04, 0.48, 0.04), 'galv');
      const r = bar('Roof Pipe Run', v3(-14, 15.3, -24.6), v3(-8.5, 15.3, -24.6), 0.04, 'rust');
      for (const x of [-13.8, -11.2, -8.7]) box(r, v3(x, 15.03, -24.6), v3(0.03, 0.23, 0.03), 'galv');
    }
    // the slide itself is something to go under and over, separate from its tower (pilot: going under the slide didn't
    // count as its own object). It slopes, so it is tagged in two steps: the high end by the deck, and the middle.
    for (const [x0, x1, un, ov] of [
      [-7.25, -6.55, 1.0, 1.62],
      [-6.55, -5.8, 0.62, 1.28]
    ])
      O('Slide', 'overunder', { obstacle: { a: v3(x0, 0, 2), b: v3(x1, 0, 2), under: un, over: ov } });
    w.zones.push({ shape: 'zone', mat: 'concrete', c: v3(10.6, 0.011, 15.2), h: v3(6.6, 0, 4.4) });
    // the Trick Park, west of the playground (open ground there: no fence)
    w.zones.push(
      trickPark(K, -21, 0, -1, {
        post: 'galv',
        bar: 'paintRed',
        pole: 'galv',
        slab: 'metalPlate',
        wall: 'concrete',
        tower: 'brick',
        accent: 'plasticYellow',
        glow: false,
        zone: 'concrete'
      }).zone
    );
    w.bounds = { x: [-55, 18], z: [-22, 20] };
    const all = [];
    for (const o of w.objs)
      for (const p of o.prims) {
        p.owner = o.id;
        all.push(p);
      }
    w.prims = all;
    return w;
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

  // =============================================================== Moose Knuckle Park
  // After the real Moose Park (1625 Arrow Dr, Arrow Heights, Revelstoke BC) from the pilot's photos and the satellite
  // view: a modest municipal neighbourhood park at the corner of Arrow Dr (north) and Park Dr (west). Groves of tall,
  // fairly slim western redcedar and hemlock with a needle-duff floor; two open grassy lanes running east-north-east
  // through them with a few big trees standing in the grass; the playground at the west end (a weathered A-frame swing
  // set, a small tan multi-play unit with a faded blue slide, a timber border round wood chips, a picnic table beside a
  // big cedar); a half-buried tractor-tire tunnel among birch and rusty bracken at the east end; modest steep-roofed
  // houses, fences and parked trucks round the edges; forested ridges and Mt Begbie beyond (worldview, theme 'pnw').
  // Scale from the pilot's photo: 1.68 m next to a cedar about 1.1 m across at the base. x east, z south.
  function buildMoose() {
    const K = kit(),
      { O, box, pipe, ball, together } = K,
      { bar, frame } = parts(K),
      zones = [];
    let seed = 1625;
    const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      },
      rr = (a, b) => a + (b - a) * rnd();
    const PX = 46,
      PZ = 24; // the park: x -46..46, z -24..24
    // ---- ground: the park's needle-covered floor, the two grass lanes (rotated), worn dirt paths, the streets, driveways
    zones.push({ shape: 'zone', mat: 'duff', c: v3(0, 0.004, 0), h: v3(PX, 0, PZ) });
    const lanes = [
      { c: v3(-2, 0.005, -11), len: 47, w: 6.5, ry: 0.16 },
      { c: v3(-4, 0.005, 9), len: 46, w: 8, ry: 0.21 }
    ];
    for (const L of lanes) zones.push({ shape: 'zone', mat: 'dryGrass', c: L.c, h: v3(L.len, 0, L.w), ry: L.ry }); // dry, patchy winter lawn (the owner's photos, 2026-11-19)
    zones.push({ shape: 'zone', mat: 'dryGrass', c: v3(-36, 0.005, 0), h: v3(9, 0, 12) }); // open ground round the playground
    zones.push({ shape: 'zone', mat: 'path', c: v3(-4, 0.006, 6.5), h: v3(40, 0, 0.6), ry: 0.2 }); // the worn trail along the south lane
    zones.push({ shape: 'zone', mat: 'path', c: v3(10, 0.006, -9), h: v3(26, 0, 0.5), ry: 0.12 });
    zones.push({ shape: 'zone', mat: 'leafLitter', c: v3(37, 0.0055, 15), h: v3(10, 0, 9) });
    zones.push({ shape: 'zone', mat: 'leafLitter', c: v3(-40, 0.0055, -17), h: v3(6, 0, 6.5) }); // fallen leaves at the birch corners
    zones.push({ shape: 'zone', mat: 'path', c: v3(38.4, 0.0062, 17.4), h: v3(3.4, 0, 3.4), ry: 0.4 }); // the bare dirt mound under the tire ring
    zones.push({ shape: 'zone', mat: 'woodchip', c: v3(-35, 0.007, 1), h: v3(8, 0, 5.5) });
    zones.push({ shape: 'zone', mat: 'asphalt', c: v3(0, 0.003, -30), h: v3(90, 0, 4) }); // Arrow Dr
    zones.push({ shape: 'zone', mat: 'asphalt', c: v3(-52, 0.003, 0), h: v3(4, 0, 70) }); // Park Dr
    zones.push({ shape: 'zone', mat: 'gravel', c: v3(0, 0.0035, -25.4), h: v3(46, 0, 0.6) });
    zones.push({ shape: 'zone', mat: 'gravel', c: v3(-47.4, 0.0035, 0), h: v3(0.6, 0, 24) }); // gravel shoulders
    const inLane = (x, z, pad = 0) =>
      lanes.some(L => {
        const dx = x - L.c.x,
          dz = z - L.c.z,
          c = Math.cos(L.ry),
          s = Math.sin(L.ry),
          u = dx * c - dz * s,
          w = dx * s + dz * c;
        return Math.abs(u) < L.len + pad && Math.abs(w) < L.w + pad;
      });
    // ---- trees. Conifers: a flared trunk bare for the first few metres, then stacked drooping cones. Over/under under the
    // lowest boughs; slim trunks are poles to orbit. Flying into the middle of a crown hits it; brushing its edge does not.
    const trees = [],
      houses = [],
      { conifer, birch, shade, picnic, house, truck } = natureKit(K, rr, rnd, trees, houses, { tall: true, lowRoof: true });
    const clear = (x, z, d) => trees.every(t => Math.hypot(t.x - x, t.z - z) > d + t.r);
    const keepOut = [
      [-35, 1, 10.5],
      [-24, 8, 3.5],
      [36, -12, 4.5],
      [-41, -19, 4]
    ]; // playground, the spawn, the tire tunnel, the sign
    const free = (x, z) => keepOut.every(([a, b, r]) => Math.hypot(x - a, z - b) > r);
    // the pilot's big cedar beside the playground, and a few big ones standing in the lanes (as in the photos)
    conifer(-30.5, -3.2, 27, 0.55, 'cedar');
    for (const [x, z] of [
      [-14, -13],
      [6, -16],
      [22, -14.5],
      [-18, 10.5],
      [2, 6],
      [14, 3],
      [28, -3]
    ])
      conifer(x, z, rr(20, 28), rr(0.2, 0.42), rnd() < 0.6 ? 'cedar' : 'hemlock');
    // the groves: dense, but with room to fly between trunks
    for (let k = 0; k < 2400 && trees.length < 150; k++) {
      const x = rr(-PX + 1.5, PX - 1.5),
        z = rr(-PZ + 1.5, PZ - 1.5);
      if (inLane(x, z, -0.5) || !free(x, z)) continue;
      if (!clear(x, z, 2.3)) continue;
      const u = rnd();
      if (x > 26 && u < 0.3) birch(x, z, rr(9, 14));
      else if (u < 0.06) shade(x, z, rr(9, 13));
      else conifer(x, z, rr(17, 30), rr(0.16, 0.36), u < 0.62 ? 'cedar' : 'hemlock');
    }
    // two trunks close enough to thread (the Tricktionary's "gap between two tree trunks")
    for (const [x, z, gw] of [
      [-6, -20, 1.0],
      [18, 18.5, 1.3]
    ])
      together(() => {
        conifer(x - gw / 2 - 0.22, z, 24, 0.22, 'cedar');
        conifer(x + gw / 2 + 0.22, z, 22, 0.22, 'hemlock');
        O('Trunk Gap', 'gap', { gap: { c: v3(x, 1.4, z), n: v3(0, 0, 1), hu: gw / 2, hv: 1.4, u: v3(1, 0, 0) } });
      });
    // understory: low shrubs, rusty bracken in the east, mossy logs and a few stumps
    {
      for (let k = 0; k < 70; k++) {
        const x = rr(-PX + 1, PX - 1),
          z = rr(-PZ + 1, PZ - 1);
        if (inLane(x, z, 1) || !free(x, z)) continue;
        const sh = O(x > 24 ? 'Bracken' : 'Shrub', 'deco');
        ball(sh, v3(x, 0.25, z), rr(0.35, 0.7), x > 24 ? 'bracken' : 'shrub', { leafSolid: true });
      }
    }
    {
      for (const [x, z, a, l] of [
        [-8, 18, 0.4, 3.2],
        [12, -21, 1.2, 2.6],
        [32, 14, 2.4, 4]
      ])
        pipe(O('Mossy Log', 'deco'), v3(x, 0.22, z), v3(x + Math.cos(a) * l, 0.2, z + Math.sin(a) * l), 0.22, 'mossLog');
    }
    {
      for (const [x, z, r] of [
        [-20, 4.5, 0.4],
        [9, -5, 0.35],
        [-2, 12.5, 0.45],
        [24, 2.5, 0.3]
      ])
        pipe(O('Stump', 'deco'), v3(x, 0, z), v3(x, 0.35, z), r, 'cedarBark');
    }
    // ---- the playground (west end): a timber border round wood chips
    {
      const b = O('Playground Border', 'deco');
      for (const [c, h] of [
        [v3(-35, 0.11, -4.5), v3(8.14, 0.11, 0.14)],
        [v3(-35, 0.11, 6.5), v3(8.14, 0.11, 0.14)],
        [v3(-43, 0.11, 1), v3(0.14, 0.11, 5.5)],
        [v3(-27, 0.11, 1), v3(0.14, 0.11, 5.5)]
      ])
        box(b, c, h, 'oldWood');
    } // a chunky timber curb, as in the video
    // the A-frame swing set: faded blue legs, a 2.4 m top bar along x, two belt swings on chains
    together(() => {
      const x0 = -40,
        x1 = -35.6,
        z = -1.2,
        H = 2.4,
        sw = bar('Swing Set', v3(x0, H, z), v3(x1, H, z), 0.045, 'fadedBlue');
      for (const x of [x0, x1])
        for (const s of [-1, 1]) pipe(sw, v3(x, H, z), v3(x + (x === x0 ? -0.35 : 0.35), 0, z + s * 1.25), 0.04, 'fadedBlue');
      for (const x of [x0 + 1.2, x1 - 1.2]) {
        for (const s of [-0.22, 0.22]) pipe(sw, v3(x + s, H, z), v3(x + s, 0.5, z), 0.008, 'chain', { noCollide: true });
        box(sw, v3(x, 0.47, z), v3(0.17, 0.025, 0.14), 'rubberBlack', 0, 0, 0, {
          noCollide: true
        }); /* black bucket seats, as at the real park */
        for (const s of [-1, 1]) {
          box(sw, v3(x, 0.56, z + s * 0.14), v3(0.17, 0.09, 0.02), 'rubberBlack', 0, 0, 0, { noCollide: true });
          box(sw, v3(x + s * 0.17, 0.56, z), v3(0.02, 0.09, 0.14), 'rubberBlack', 0, 0, 0, { noCollide: true });
        }
      }
      O('Swing Set opening', 'gap', {
        gap: { c: v3((x0 + x1) / 2, H / 2, z), n: v3(0, 0, 1), hu: (x1 - x0) / 2 - 0.1, hv: H / 2 - 0.05, u: v3(1, 0, 0) }
      });
    });
    // the small multi-play unit: tan posts, a deck 1.2 m up under a faded red roof, steps on the south, a faded blue slide
    // east, and a short run of climbing bars on the north side
    together(() => {
      const cx = -31.6,
        cz = 3.4,
        D = 1.2,
        o = O('Play Unit', 'deco');
      for (const [a, b] of [
        [-0.8, -0.8],
        [0.8, -0.8],
        [-0.8, 0.8],
        [0.8, 0.8]
      ])
        box(o, v3(cx + a, 1.3, cz + b), v3(0.055, 1.3, 0.055), 'playRed');
      box(o, v3(cx, D, cz), v3(0.8, 0.04, 0.8), 'playYellow');
      O('Under the Play Unit', 'gap', { gap: { c: v3(cx, D / 2, cz), n: v3(1, 0, 0), hu: 0.72, hv: D / 2 - 0.05, u: v3(0, 0, 1) } });
      O('Under the Play Unit', 'gap', { gap: { c: v3(cx, D / 2, cz), n: v3(0, 0, 1), hu: 0.72, hv: D / 2 - 0.05, u: v3(1, 0, 0) } });
      const roof = O('Play Unit Roof', 'overunder', {
        obstacle: { a: v3(cx - 0.95, 0, cz), b: v3(cx + 0.95, 0, cz), under: 2.5, over: 2.85 }
      });
      box(roof, v3(cx, 2.62, cz - 0.42), v3(0.95, 0.03, 0.5), 'playRed', 0, -0.35);
      box(roof, v3(cx, 2.62, cz + 0.42), v3(0.95, 0.03, 0.5), 'playRed', 0, 0.35); // peaked (the tilts were the wrong way round: a V)
      for (const s of [-1, 1]) box(o, v3(cx + s * 0.8, D + 0.45, cz), v3(0.03, 0.4, 0.75), 'playYellow'); // side panels
      for (let i = 0; i < 4; i++) box(o, v3(cx - 0.3, D - (i + 1) * 0.28 + 0.1, cz + 1.0 + i * 0.28), v3(0.42, 0.03, 0.14), 'playYellow'); // steps down to the south, the open side (owner, 2026-11-20: on the west they blocked the slide for powerloops)
      const ang = 0.55,
        L = D / Math.sin(ang),
        sl = O('Slide', 'deco');
      box(sl, v3(cx + 0.8 + (Math.cos(ang) * L) / 2, D / 2 + 0.04, cz + 0.3), v3(L / 2, 0.03, 0.26), 'slideBlue', 0, 0, -ang);
      for (const s of [-1, 1])
        box(sl, v3(cx + 0.8 + (Math.cos(ang) * L) / 2, D / 2 + 0.16, cz + 0.3 + s * 0.27), v3(L / 2, 0.1, 0.02), 'slideBlue', 0, 0, -ang);
      box(sl, v3(cx - 0.8 - (Math.cos(ang) * L) / 2, D / 2 + 0.04, cz - 0.35), v3(L / 2, 0.03, 0.26), 'slideBlue', 0, 0, ang); // the second slide, the other way (two blue slides, as now)
      for (const s of [-1, 1])
        box(sl, v3(cx - 0.8 - (Math.cos(ang) * L) / 2, D / 2 + 0.16, cz - 0.35 + s * 0.27), v3(L / 2, 0.1, 0.02), 'slideBlue', 0, 0, ang);
      bar('Climbing Bars', v3(cx - 0.8, 1.9, cz - 0.95), v3(cx - 0.8, 1.9, cz - 2.6), 0.03, 'playRed');
      bar('Climbing Bars', v3(cx + 0.8, 1.9, cz - 0.95), v3(cx + 0.8, 1.9, cz - 2.6), 0.03, 'playRed');
      const cb = O('Climbing Bars', 'deco');
      for (const s of [-0.8, 0.8]) pipe(cb, v3(cx + s, 0, cz - 2.6), v3(cx + s, 1.9, cz - 2.6), 0.035, 'playRed');
      for (let i = 1; i < 6; i++) pipe(cb, v3(cx - 0.8, 1.9, cz - 0.95 - i * 0.28), v3(cx + 0.8, 1.9, cz - 0.95 - i * 0.28), 0.018, 'galv');
    });
    // ---- picnic tables (wood on a dark metal frame), benches, bear-resistant bins, the park sign and a carved moose
    picnic(-29.2, -0.6, 0.1);
    picnic(-21, 5.5, 0.3);
    picnic(-9, -9, -0.2);
    picnic(12, 3.5, 0.15);
    picnic(26, -12.5, 0.4);
    // benches round the playground, 1.8 m outside its timber border, each facing in (owner, 2026-11-19: they stood in it)
    for (const [x, z, ry] of [
      [-39, 8.3, Math.PI],
      [-31, 8.3, Math.PI],
      [-37, -6.3, 0],
      [-25.2, 1, -Math.PI / 2],
      [4, -10.4, 0.15]
    ]) {
      const b = O('Bench', 'deco'),
        c = Math.cos(ry),
        s = Math.sin(ry);
      box(b, v3(x, 0.44, z), v3(0.9, 0.03, 0.2), 'oldWood', ry);
      box(b, v3(x - s * 0.18, 0.75, z - c * 0.18), v3(0.9, 0.12, 0.025), 'oldWood', ry);
      for (const u of [-0.7, 0.7]) {
        box(b, v3(x + u * c, 0.22, z - u * s), v3(0.03, 0.22, 0.2), 'darkMetal', ry);
        box(b, v3(x + u * c - s * 0.2, 0.65, z - u * s - c * 0.2), v3(0.03, 0.22, 0.02), 'darkMetal', ry);
      }
    } /* uprights hold the backrest (it floated over the seat) */
    for (const [x, z] of [
      [-25.6, -5.8],
      [-44.4, 7.9],
      [30.5, -9.5],
      [0, -18.6]
    ]) {
      const b = O('Bear Bin', 'deco');
      box(b, v3(x, 0.55, z), v3(0.42, 0.55, 0.38), 'binGreen');
      box(b, v3(x, 1.13, z), v3(0.44, 0.04, 0.4), 'darkMetal');
    }
    {
      const sg = O('Park Sign', 'deco'),
        x = -41,
        z = -21.5;
      for (const s of [-1, 1]) pipe(sg, v3(x + s * 0.64, 0, z), v3(x + s * 0.64, 2.35, z), 0.035, 'galv'); // two metal posts, a maroon and gold panel up high (the owner's photo)
      box(sg, v3(x, 1.88, z - 0.05), v3(0.6, 0.4, 0.025), 'mooseSign', 0, 0, 0, { sign: true });
    }
    {
      const m = O('Carved Moose', 'deco'),
        x = -38.2,
        z = -20.6; // a chainsaw-carved cedar moose by the sign
      box(m, v3(x, 1.25, z), v3(0.8, 0.38, 0.32), 'carvedCedar');
      for (const [a, b] of [
        [-0.6, -0.2],
        [-0.6, 0.2],
        [0.55, -0.2],
        [0.55, 0.2]
      ])
        pipe(m, v3(x + a, 0, z + b), v3(x + a, 0.95, z + b), 0.08, 'carvedCedar');
      pipe(m, v3(x + 0.7, 1.4, z), v3(x + 1.05, 1.75, z), 0.15, 'carvedCedar');
      box(m, v3(x + 1.25, 1.65, z), v3(0.3, 0.13, 0.12), 'carvedCedar', 0, 0, -0.3);
      for (const s of [-1, 1]) box(m, v3(x + 1.0, 2.05, z + s * 0.38), v3(0.18, 0.04, 0.3), 'carvedCedar', s * 0.3, s * 0.5);
    }
    // ---- round the edges: Arrow Dr and Park Dr with houses across them, back fences and houses east and south, wooden
    // power poles, a few parked pickups
    const colors = ['houseSage', 'houseTan', 'houseBlue', 'houseCream', 'houseRed'];
    for (let x = -66; x <= 66; x += 17) house(x + rr(-2, 2), -42, rr(9, 12), rr(7.5, 9), Math.PI, colors[(rnd() * 5) | 0]); // across Arrow Dr, facing the park
    for (let z = -16; z <= 42; z += 16) house(-63, z + rr(-2, 2), rr(9, 11), rr(7.5, 9), -Math.PI / 2, colors[(rnd() * 5) | 0]); // across Park Dr
    for (let z = -16; z <= 18; z += 15) house(60, z, rr(9, 11), rr(8, 9), Math.PI / 2, colors[(rnd() * 5) | 0]); // east, backing onto the park
    for (let x = -30; x <= 40; x += 16) house(x, 37, rr(9, 12), rr(8, 9), 0, colors[(rnd() * 5) | 0]); // south
    {
      const f = O('Back Fence', 'deco');
      box(f, v3(PX + 2, 0.9, 0), v3(0.03, 0.9, PZ), 'fenceWood');
      box(f, v3(4, 0.9, PZ + 2.5), v3(PX - 2, 0.9, 0.03), 'fenceWood');
      for (let z = -PZ; z <= PZ; z += 2.4) pipe(f, v3(PX + 2.05, 0, z), v3(PX + 2.05, 1.85, z), 0.05, 'fenceWood');
      for (let x = -PX + 6; x <= PX + 2; x += 2.4) pipe(f, v3(x, 0, PZ + 2.55), v3(x, 1.85, PZ + 2.55), 0.05, 'fenceWood');
    }
    for (let x = -40; x <= 44; x += 28) {
      const p = O('Power Pole', 'pole');
      pipe(p, v3(x, 0, -26.8), v3(x, 9, -26.8), 0.14, 'polewood');
      box(p, v3(x, 8.4, -26.8), v3(0.06, 0.06, 1.1), 'polewood');
    }
    {
      const w = O('Power Lines', 'deco');
      for (const dz of [-0.9, 0, 0.9]) pipe(w, v3(-62, 8.5, -26.8 + dz), v3(62, 8.5, -26.8 + dz), 0.012, 'chain', { noCollide: true });
    }
    // each span between the poles (and the runs out to the map's edges) is an over/under (owner, 2026-11-19: "power lines count")
    {
      const xs = [-62];
      for (let x = -40; x <= 44; x += 28) xs.push(x);
      xs.push(62);
      for (let i = 1; i < xs.length; i++)
        O('Power Lines', 'overunder', { obstacle: { a: v3(xs[i - 1], 0, -26.8), b: v3(xs[i], 0, -26.8), under: 8.4, over: 8.62 } });
    }
    truck(-50.5, -14, Math.PI / 2, 'truckRed');
    truck(-6, -31.8, 0, 'truckGrey');
    truck(28, -28.2, Math.PI, 'truckBlue');
    truck(-58, 22, Math.PI / 2, 'truckGrey');
    // ---- after the owner's FPV video of the real park (2026-11-19): big conifers crowd the playground's edge and hang over the
    // swings (that is where the trippies are flown), bright broadleaf trees stand among the cedars, and a tall dead snag is a
    // bare pole. Added last with their own random stream, so every tree above keeps its place (and old flights their world).
    {
      let sd = 9119;
      const r2 = () => {
          sd = (sd * 1664525 + 1013904223) >>> 0;
          return sd / 4294967296;
        },
        g2 = (a, b) => a + (b - a) * r2(),
        N2 = natureKit(K, g2, r2, trees, houses, { tall: true });
      for (const [x, z, h, r, kind] of [
        [-45.0, -1.6, 30, 0.42, 'cedar'],
        [-44.9, 4.3, 26, 0.32, 'hemlock'],
        [-41.4, -6.7, 28, 0.46, 'cedar'],
        [-33.6, -6.5, 24, 0.3, 'hemlock'],
        [-28.7, -6.4, 31, 0.5, 'cedar'],
        [-25.3, 5.3, 27, 0.38, 'cedar'],
        [-35.0, 8.7, 25, 0.4, 'cedar']
      ])
        if (clear(x, z, 0.6)) N2.conifer(x, z, h, r, kind);
      {
        const x = -21.5,
          z = -10.5;
        if (clear(x, z, 0.5)) {
          const o = O('Dead Snag', 'pole');
          pipe(o, v3(x, 0, z), v3(x, 22, z), 0.22, 'snagWood');
          pipe(o, v3(x, 0, z), v3(x, 0.7, z), 0.4, 'snagWood', { cone: true, noCollide: true });
          for (const [y, a, L] of [
            [9, 0.4, 1.4],
            [12.5, 2.6, 1.0],
            [15, 4.4, 1.6],
            [18, 1.5, 0.9]
          ])
            pipe(o, v3(x, y, z), v3(x + Math.cos(a) * L, y + L * 0.35, z + Math.sin(a) * L), 0.05, 'snagWood', { noSurvey: true });
          trees.push({ x, z, r: 1 });
        }
      }
      for (const [x, z, h] of [
        [-47.5, 9.5, 11],
        [-22.5, -8.5, 12],
        [-46.5, -8.0, 10],
        [-19.5, 3.5, 11],
        [-10, 12.5, 12],
        [6, -21, 11],
        [20, 10.5, 12],
        [-2, 16, 10]
      ])
        if (clear(x, z, 1.0)) N2.shade(x, z, h);
    }
    // ---- after the owner's photos from the four corners (2026-11-19). The roads make an L round the north-west corner (Arrow Dr
    // along the long north side, Park Dr along the short west side). Along Arrow Dr a straight row of big redcedars whose crowns
    // touch; the tire tunnel is in the far south-east corner, four tires as separate half-buried arches on a dirt mound under
    // the birches; a double birch stands by the sign. The trees that stood where these go are taken out (the grove's random
    // draws are unchanged, so every other tree keeps its place).
    {
      const gone = (x, z) =>
        (z < -19.6 && x > -37 && x < 47) || Math.hypot(x - 38.4, z - 17.4) < 4.6 || Math.hypot(x + 43.6, z + 19.2) < 1.6;
      const at = o => {
        const v = o.vis[0];
        return v ? v.a || v.c : o.gap ? o.gap.c : null;
      };
      for (const o of K.objs) {
        if (
          o.removed ||
          !/^(Cedar|Hemlock|Birch|Split Birch|Split Birch opening|Maple|Shrub|Bracken|Stump|Mossy Log)$/.test(o.name) ||
          o.grp != null
        )
          continue;
        const c = at(o);
        if (!c || !gone(c.x, c.z)) continue;
        o.prims = [];
        o.vis = [];
        delete o.obstacle;
        delete o.round;
        delete o.gap;
        o.kind = 'deco';
        o.removed = true;
      }
      for (let i = trees.length - 1; i >= 0; i--) if (gone(trees[i].x, trees[i].z)) trees.splice(i, 1);
      let sd = 3141;
      const r3 = () => {
          sd = (sd * 1664525 + 1013904223) >>> 0;
          return sd / 4294967296;
        },
        g3 = (a, b) => a + (b - a) * r3();
      const row = natureKit(K, g3, r3, trees, houses, {}); // full, low crowns: the roadside cedars' boughs come down to 4-6 m
      for (let x = -34; x <= 44; x += g3(5.2, 6.2)) {
        const z = -22.2 + g3(-0.4, 0.4);
        if (trees.some(t => Math.hypot(t.x - x, t.z - z) < 2.4)) continue;
        row.conifer(x, z, g3(26, 33), g3(0.45, 0.6), 'cedar');
      }
      row.birch(-43.6, -19.2, 13, true); // the double birch by the sign
      together(() => {
        const R = 0.82,
          t = 0.24,
          Rm = R - t / 2,
          N = 11,
          cx = 38.4,
          cz = 17.4,
          RC = 2.2; // the tire ring (owner, 2026-11-19: the tires form a circle):
        for (let q = 0; q < 4; q++) {
          const ph = (q * Math.PI) / 2 + 0.3,
            tx = -Math.sin(ph),
            tz = Math.cos(ph),
            x = cx + RC * Math.cos(ph),
            z = cz + RC * Math.sin(ph),
            ry = -ph - Math.PI / 2; // each arch stands across the ring, so a lap round it threads all four
          const L = (u, y, w) => v3(x + u * Math.cos(ry) + w * Math.sin(ry), y, z - u * Math.sin(ry) + w * Math.cos(ry));
          const o = O('Tire', 'overunder', {
            obstacle: { a: v3(x - tx * 0.3, 0, z - tz * 0.3), b: v3(x + tx * 0.3, 0, z + tz * 0.3), under: R - t, over: R + t }
          });
          for (let k = 0; k < N; k++) {
            const am = ((k + 0.5) / N) * Math.PI;
            box(o, L(0, Math.sin(am) * Rm - 0.12, Math.cos(am) * Rm), v3(0.27, (Math.PI * Rm) / N / 2 + 0.02, t / 2), 'tireTread', ry, -am);
          }
          O('Tire opening', 'gap', {
            gap: { c: v3(x, 0.18, z), n: v3(tx, 0, tz), hu: 0.25, hv: 0.15, u: v3(-Math.cos(ph), 0, -Math.sin(ph)) }
          });
        } // inside the arch (its inner edge is 0.58 m round a centre 0.12 m underground)
        const sp = O('Sign Post', 'pole');
        pipe(sp, v3(35.2, 0, 13.6), v3(35.2, 1.6, 13.6), 0.04, 'galv');
        box(sp, v3(35.2, 1.55, 13.6), v3(0.16, 0.16, 0.01), 'signWhite', 0, 0, 0, { noCollide: true });
      });
    }
    // a heart carved in the pilot's big cedar by the playground, facing the picnic tables: CS + AS (owner, 2026-11-19); drawn only,
    // a patch of the trunk's own curve (vis 'bark')
    {
      const hc = O('Carved Heart', 'deco'),
        tx = -30.5,
        tz = -3.2,
        a = Math.atan2(-24 - tx, 8 - tz);
      hc.vis.push({ shape: 'bark', c: v3(tx, 1.55, tz), r: 0.555, h: 0.46, ang: a, span: 0.9, mat: 'heartCarving' });
    }
    return K.done({
      id: 'moose',
      title: 'Moose Knuckle Park',
      theme: 'pnw',
      zones,
      spawn: { pos: v3(-24, 0.03, 8), yaw: -1.4 },
      bounds: { x: [-75, 75], z: [-55, 50] }
    });
  }

  // =============================================================== Koolaid School Haunt
  // The owner's school playground, from his walk-round video of 2026-11-28 (the video is not in the repo), read a second time on
  // 2026-11-29 at 1.5 s steps. One wood-chip bed inside a timber curb, forest along the north behind a black chain-link fence, the
  // school across the asphalt to the south, a concrete path and grass down the east side to the portable. Along the bed from the
  // east: the big primary-colour structure, ONE long galvanized swing set (three bays) in the north half, then the teal and sage
  // structure. x east, z south. Sizes are read by eye (the video has no scale): ordinary playground dimensions.
  // The primary structure, as walked: both red slides come off the SOUTH side (toward the school): the double one out of the white
  // hood on the east deck, the wavy single one out of the red hood on the taller deck at the bridge's west end, a black climbing
  // wall beside it; yellow-railed decks step west to the blue hood and the blue slide, which runs west. North side: a pink ring
  // overhead by the east deck, a pink loop wall in an L, an arched ring trek and a straight red beam to the lone platform, a dark
  // arch climber. Pink arch ladders on the east end and the south side.
  // The teal structure: ONE roofed tower (a four-sided tan roof); the wavy orange double slide runs north off it, the orange single
  // slide west off the lower deck; a ramp with rope rails along the south side up to a landing with the dial panels, steps up from
  // there; east of it the grey climbing wall (an arch whose top sweeps down into a slab) and the overhead beam between two low
  // platforms; stepping pods and the wavy teal climber between.
  function buildHaunt() {
    const K = kit(),
      { O, box, pipe, ball, disc, together } = K,
      { bar } = parts(K),
      zones = [];
    let seed = 20261128;
    const rnd = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return seed / 4294967296;
      },
      rr = (a, b) => a + (b - a) * rnd();
    // the wood-chip bed, traced over the satellite view (2026-11-29, docs/haunt-plan.json): an L. The east block (the primary
    // structure) runs north to BZ0; west of NX1 the forest comes down to NZ, and the swings and the teal structure stand in that
    // narrower west block. 29 px to the metre on the satellite view, anchored on the two red slides (4.6 m apart).
    const BX0 = -25.2,
      BX1 = 29.0,
      BZ0 = -9.4,
      BZ1 = 12.1,
      NX1 = 8.8,
      NZ = -1.2;
    zones.push({ shape: 'zone', mat: 'dryGrass', c: v3(0, 0.004, 0), h: v3(60, 0, 44) });
    zones.push({ shape: 'zone', mat: 'duff', c: v3(0, 0.0045, -26), h: v3(60, 0, 15.5) }); // under the trees
    zones.push({
      shape: 'zone',
      mat: 'duff',
      c: v3((BX0 + NX1) / 2 - 2, 0.0045, (NZ + BZ0) / 2 - 1),
      h: v3((NX1 - BX0) / 2 + 2, 0, (NZ - BZ0) / 2 + 1)
    });
    zones.push({ shape: 'zone', mat: 'duff', c: v3(-42, 0.0045, 0), h: v3(16, 0, 12) });
    zones.push({ shape: 'zone', mat: 'asphalt', c: v3(-6, 0.005, 25.6), h: v3(40, 0, 12.2) }); // the school yard
    zones.push({ shape: 'zone', mat: 'gravel', c: v3(BX1 + 2.1, 0.0055, 2), h: v3(1.2, 0, 16) }); // the concrete path down the east side
    zones.push({ shape: 'zone', mat: 'gravel', c: v3(2, 0.0055, BZ1 + 0.75), h: v3(27, 0, 0.55) }); // the gravel strip along the south curb
    for (const [x0, x1, z0] of [
      [BX0, NX1, NZ],
      [NX1, BX1, BZ0]
    ])
      zones.push({ shape: 'zone', mat: 'woodchip', c: v3((x0 + x1) / 2, 0.007, (z0 + BZ1) / 2), h: v3((x1 - x0) / 2, 0, (BZ1 - z0) / 2) });
    zones.push({ shape: 'zone', mat: 'leafLitter', c: v3(-4, 0.0075, NZ + 0.8), h: v3(9, 0, 0.8) }); // leaves blown in under the trees
    zones.push({ shape: 'zone', mat: 'leafLitter', c: v3(19, 0.0075, BZ0 + 0.9), h: v3(9.5, 0, 0.9) });
    {
      const cb = O('Timber Curb', 'deco'),
        seg = (x0, z0, x1, z1) =>
          box(
            cb,
            v3((x0 + x1) / 2, 0.09, (z0 + z1) / 2),
            v3(Math.abs(x1 - x0) / 2 + 0.09, 0.09, Math.abs(z1 - z0) / 2 + 0.09),
            'oldWood',
            0,
            0,
            0,
            { noSurvey: true }
          );
      seg(BX0, BZ1, BX1, BZ1);
      seg(BX0, NZ, BX0, BZ1);
      seg(BX1, BZ0, BX1, BZ1);
      seg(BX0, NZ, NX1, NZ);
      seg(NX1, BZ0, NX1, NZ);
      seg(NX1, BZ0, BX1, BZ0);
    }
    // ---- small parts
    const NS = { noSurvey: true };
    const post = (o, x, z, h, mat, r = 0.045) => pipe(o, v3(x, 0, z), v3(x, h, z), r, mat);
    const polePost = (name, x, z, h, mat, r = 0.045) => post(O(name, 'pole'), x, z, h, mat, r);
    // a deck on four posts: an over/under by itself (the Surveyor), with the way under it as gaps
    const deck = (name, cx, cz, hw, y, postH, postMat, deckMat = 'darkMetal', pr = 0.045, gp = true) => {
      const o = O(name, 'deco');
      box(o, v3(cx, y - 0.04, cz), v3(hw, 0.04, hw), deckMat);
      for (const a of [-1, 1]) for (const b of [-1, 1]) polePost(name + ' Post', cx + a * hw, cz + b * hw, postH, postMat, pr);
      if (gp && y > 0.7) {
        O('Under the ' + name, 'gap', {
          gap: { c: v3(cx, (y - 0.08) / 2, cz), n: v3(1, 0, 0), hu: hw - 0.2, hv: (y - 0.08) / 2 - 0.1, u: v3(0, 0, 1) }
        });
        O('Under the ' + name, 'gap', {
          gap: { c: v3(cx, (y - 0.08) / 2, cz), n: v3(0, 0, 1), hu: hw - 0.2, hv: (y - 0.08) / 2 - 0.1, u: v3(1, 0, 0) }
        });
      }
      return o;
    };
    // a barred rail panel on a deck's edge (solid: the bars are 9 cm apart)
    // (drawn as a tube frame with upright bars, as the real ones are; solid as one slab)
    const rail = (o, cx, cz, y, hw, alongX, mat, h = 0.42) => {
      box(o, v3(cx, y + h, cz), alongX ? v3(hw, h, 0.02) : v3(0.02, h, hw), mat, 0, 0, 0, { noSurvey: true, noDraw: true });
      const P = (u, yy) => (alongX ? v3(cx + u, yy, cz) : v3(cx, yy, cz + u)),
        ND = { noCollide: true },
        n = Math.max(2, Math.round((2 * hw) / 0.13));
      for (const yy of [y + 0.06, y + 2 * h]) pipe(o, P(-hw, yy), P(hw, yy), 0.018, mat, ND);
      for (let i = 0; i <= n; i++) {
        const u = -hw + (2 * hw * i) / n,
          end = i === 0 || i === n;
        pipe(o, P(u, end ? y - 0.04 : y + 0.06), P(u, y + 2 * h), end ? 0.018 : 0.011, mat, ND);
      }
    };
    // a slide from (x, y, z) running `len` along the ground in direction d (+x, -x, +z, -z), wavy = two slopes; hw = half width
    const SLIDES = []; // every slide, for its over/unders and the gap under it (added at the end of the map)
    const slide = (o, x, y, z, d, len, mat, hw = 0.3, wavy = false) => {
      SLIDES.push({ o, x, y, z, d, len, hw, wavy });
      const segs = wavy
        ? [
            [0, 0.42, y, y * 0.5],
            [0.42, 0.62, y * 0.5, y * 0.42],
            [0.62, 1, y * 0.42, 0.22]
          ]
        : [[0, 1, y, 0.22]];
      const ax = d[1] === 'x',
        sg = d[0] === '+' ? 1 : -1;
      for (const [f0, f1, y0, y1] of segs) {
        const run = (f1 - f0) * len,
          ang = Math.atan2(y0 - y1, run),
          L = Math.hypot(run, y0 - y1) / 2,
          m = ((f0 + f1) / 2) * len,
          cy = (y0 + y1) / 2,
          c = ax ? v3(x + sg * m, cy, z) : v3(x, cy, z + sg * m);
        box(o, c, ax ? v3(L, 0.03, hw) : v3(hw, 0.03, L), mat, 0, ax ? 0 : sg * ang, ax ? -sg * ang : 0, NS);
        for (const s of [-1, 1])
          box(
            o,
            ax ? v3(c.x, cy + 0.11, z + s * hw) : v3(x + s * hw, cy + 0.11, c.z),
            ax ? v3(L, 0.1, 0.02) : v3(0.02, 0.1, L),
            mat,
            0,
            ax ? 0 : sg * ang,
            ax ? -sg * ang : 0,
            NS
          );
      }
      const e = ax ? v3(x + sg * (len + 0.25), 0.2, z) : v3(x, 0.2, z + sg * (len + 0.25));
      box(o, e, ax ? v3(0.28, 0.03, hw) : v3(hw, 0.03, 0.28), mat, 0, 0, 0, NS); // the run-out
      pipe(o, v3(e.x, 0, e.z), v3(e.x, 0.17, e.z), Math.min(0.16, hw * 0.55), mat, NS); // its foot
    };
    // the hood over a slide's top: two cheeks and a crown, the slide's way in through it
    const hood = (o, x, y, z, alongX, mat, hw = 0.36) => {
      const H = (u, w) => (alongX ? v3(w, 0, u) : v3(u, 0, w)); // half sizes: u across the slide, w along it
      for (const s of [-1, 1]) {
        const c = alongX ? v3(x, y + 0.5, z + s * hw) : v3(x + s * hw, y + 0.5, z),
          h = H(0.07, 0.16);
        box(o, c, v3(h.x, 0.5, h.z), mat, 0, 0, 0, NS);
      }
      const t = H(hw + 0.07, 0.2);
      box(o, v3(x, y + 1.1, z), v3(t.x, 0.13, t.z), mat, 0, 0, 0, NS);
    };
    const zig = (o, x0, z0, x1, z1, h, mat, n = 6) => {
      // a wavy rung climber between two points (drawn and solid, never an over/under of its own), an upright at each end
      for (const [x, z] of [
        [x0, z0],
        [x1, z1]
      ])
        pipe(o, v3(x, 0, z), v3(x, h + 0.15, z), 0.025, mat, NS);
      for (const y of [0.5, 1.0, 1.5].filter(y => y <= h))
        for (let i = 0; i < n; i++) {
          const a = i / n,
            b = (i + 1) / n,
            w = k => (k % 2 ? 0.1 : -0.1);
          pipe(
            o,
            v3(x0 + (x1 - x0) * a, y + w(i), z0 + (z1 - z0) * a),
            v3(x0 + (x1 - x0) * b, y + w(i + 1), z0 + (z1 - z0) * b),
            0.02,
            mat,
            NS
          );
        }
    };
    // an arch ladder: two rails curving out from a deck edge (x, y, z) and down to the ground D metres away along (dx, dz), rungs between
    const archLadder = (o, x, y, z, dx, dz, D, mat, w = 0.24, r = 0.022) => {
      const P = (t, s) =>
          v3(
            x + dx * Math.sin((t * Math.PI) / 2) * D - dz * s,
            y * Math.cos((t * Math.PI) / 2),
            z + dz * Math.sin((t * Math.PI) / 2) * D + dx * s
          ),
        n = 6;
      for (let i = 0; i < n; i++) {
        for (const s of [-w, w]) pipe(o, P(i / n, s), P((i + 1) / n, s), r, mat, NS);
        if (i) pipe(o, P(i / n, -w), P(i / n, w), r * 0.8, mat, NS);
      }
    };
    // a straight ladder from the ground at (x0, z0) up to (x1, y, z1)
    const ladder = (o, x0, z0, x1, y, z1, mat, w = 0.24) => {
      const dx = x1 - x0,
        dz = z1 - z0,
        L = Math.hypot(dx, dz) || 1,
        px = (-dz / L) * w,
        pz = (dx / L) * w,
        P = (t, s) => v3(x0 + dx * t + px * s, y * t, z0 + dz * t + pz * s),
        n = Math.max(3, Math.round(y / 0.28));
      for (const s of [-1, 1]) pipe(o, P(0, s), P(1, s), 0.022, mat, NS);
      for (let i = 1; i < n; i++) pipe(o, P(i / n, -1), P(i / n, 1), 0.018, mat, NS);
    };

    // ================= the big primary-colour structure (east)
    // Third reading of the video (2026-11-29, half-second frames): every deck stands on one east-west line of 1.2 m bays; the slide
    // tower is two bays deep (the red slide's bay stands south of the line, the bridge and the walkway meet the bay behind it); the
    // bridge is short and lower than the tower; the walkway west of the tower is LOW with a step deck at each end; north of it stand
    // two satellite platforms with the track beam between them and the ring trek from the tower to the nearer one; the loop wall
    // is a zigzag of three legs from the ring's west post.
    together(() => {
      const A = O('Play Structure', 'deco'),
        PB = 'playBlue',
        PY = 'playYellow',
        PP = 'playPink',
        ZL = -1,
        M = 0.6,
        ND = { noCollide: true };
      // a small arch over two post tops
      const topArch = (a, b, rise, mat, r = 0.018) => {
        for (let i = 0; i < 6; i++) {
          const P = t => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t + rise * Math.sin(t * Math.PI), a.z + (b.z - a.z) * t);
          pipe(A, P(i / 6), P((i + 1) / 6), r, mat, ND);
        }
      };
      const holds = (o, n, f) => {
        for (let i = 0; i < n; i++) ball(o, f(rnd(), rnd()), 0.035, i % 3 ? 'playYellow' : 'playBlue', ND);
      };
      // ---- the east deck: the white hood and the red double slide off its SOUTH side, the pink arch ladder down its east side
      // between two yellow panels, the pink portal on its north side over a black panel with red slots, and the step deck below that
      const EX = 24.6,
        EY = 1.3;
      deck('Slide Deck', EX, ZL, 0.65, EY, 3.1, PB, 'darkMetal', 0.045, false);
      hood(A, EX, EY, ZL + 0.58, false, 'hoodWhite', 0.56);
      const s1 = O('Red Double Slide', 'deco');
      for (const s of [-1, 1]) slide(s1, EX + s * 0.28, EY, ZL + 0.68, '+z', 2.6, 'slideRed', 0.27, true);
      for (const s of [-1, 1]) rail(A, EX + 0.65, ZL + s * 0.46, EY, 0.17, false, PY);
      archLadder(O('Arch Ladder', 'deco'), EX + 0.67, EY, ZL, 1, 0, 1.7, PP);
      hood(A, EX, EY, ZL - 0.63, false, PP, 0.42);
      const st = O('Step Deck', 'deco');
      box(st, v3(EX, 0.46, ZL - 1.3), v3(0.6, 0.04, 0.65), 'darkMetal');
      box(st, v3(EX, 0.9, ZL - 0.69), v3(0.5, 0.4, 0.03), 'climbBlack', 0, 0, 0, NS);
      for (const y of [0.7, 0.9, 1.1]) box(st, v3(EX, y, ZL - 0.73), v3(0.3, 0.05, 0.01), 'slideRed', 0, 0, 0, ND);
      for (const s of [-1, 1]) polePost('Step Deck Post', EX + s * 0.6, ZL - 1.95, 3.0, PB, 0.04);
      // ---- the pink-railed bridge west to the tower: short, the same height as the east deck, a pair of pink legs under its middle
      const BA = 20.6,
        BB = EX - 0.65,
        bm = (BA + BB) / 2,
        bh = (BB - BA) / 2;
      const br = O('Pink Bridge', 'overunder', { obstacle: { a: v3(BA, 0, ZL), b: v3(BB, 0, ZL), under: EY - 0.08, over: EY + 1.05 } });
      box(br, v3(bm, EY - 0.04, ZL), v3(bh, 0.04, M), 'darkMetal');
      for (const s of [-1, 1]) {
        rail(br, bm, ZL + s * M, EY, bh, true, PP, 0.5);
        post(br, bm, ZL + s * M, EY - 0.04, PP, 0.03);
      }
      for (const s of [-1, 1])
        O('Under the Pink Bridge', 'gap', { gap: { c: v3(bm + s * 0.7, 0.6, ZL), n: v3(0, 0, 1), hu: 0.45, hv: 0.48, u: v3(1, 0, 0) } });
      box(br, v3(BA + 0.3, (EY + 1.65) / 2, ZL), v3(0.3, (1.65 - EY) / 2, 0.5), 'darkMetal', 0, 0, 0, NS); // the step up into the tower
      // ---- the slide tower, two bays deep: the red hood and the wavy red slide off the south bay, the black rock wall up its east
      // face, the red portal over a black slotted climber on the north bay's north face
      const TX = 20,
        TY = 2.0,
        TS = ZL + 2 * M; // the middle of the south bay
      deck('Tower Deck', TX, TS, M, TY, 3.6, PB, 'darkMetal', 0.045, false);
      const tn = O('Tower Deck', 'deco');
      box(tn, v3(TX, TY - 0.04, ZL), v3(M, 0.04, M), 'darkMetal');
      for (const a of [-1, 1]) polePost('Tower Deck Post', TX + a * M, ZL - M, 3.6, PB);
      hood(A, TX, TY, TS + 0.55, false, 'slideRed');
      const rs = O('Red Slide', 'deco');
      slide(rs, TX, TY, TS + 0.65, '+z', 3.7, 'slideRed', 0.3, true);
      pipe(rs, v3(TX, 0, TS + 2.57), v3(TX, 0.88, TS + 2.57), 0.025, 'climbBlack', NS);
      const cwA = O('Black Climbing Wall', 'deco');
      box(cwA, v3(TX + M + 0.03, TY / 2, TS), v3(0.035, TY / 2, 0.42), 'climbBlack', 0, 0, 0, NS);
      holds(cwA, 12, (u, v) => v3(TX + M + 0.08, 0.25 + u * 1.6, TS - 0.34 + v * 0.68));
      for (const a of [-1, 1]) {
        rail(A, TX + a * M, TS, TY, 0.5, false, PY);
        topArch(v3(TX + a * M, 3.6, TS - M), v3(TX + a * M, 3.6, TS + M), 0.22, 'slideRed');
      }
      rail(A, TX - M, ZL - 0.3, TY, 0.25, false, PY);
      hood(A, TX, TY, ZL - M + 0.03, false, 'slideRed', 0.42);
      box(tn, v3(TX, 1.0, ZL - M - 0.03), v3(0.5, 0.94, 0.03), 'climbBlack', 0, 0, 0, NS);
      for (const y of [0.45, 0.85, 1.25, 1.65]) box(tn, v3(TX, y, ZL - M - 0.07), v3(0.3, 0.045, 0.01), 'hoodWhite', 0, 0, 0, ND);
      // ---- west of the tower (the plan traced over the satellite view and every top-down frame, 2026-11-29): one step deck, then
      // OPEN GROUND, then the west cluster, which runs NORTH-SOUTH: the low deck (the dark arch climber west off it), the arched rung
      // bridge south up to the centre deck (a pink arch ladder east off it), a yellow walkway south to the blue slide deck, and the
      // blue slide south toward the school. The S rail joins the step deck to the low deck; the straight red track beam runs on
      // from the low deck west to the lone platform.
      const WY = 0.9,
        SY = 1.45,
        AX = 14.6,
        CZ = -0.4, // the centre deck
        BZc = CZ + 4 * M, // the blue slide deck
        wk = O('Yellow Walkway', 'deco');
      box(wk, v3(18.8, SY - 0.04, ZL), v3(M, 0.04, M), 'darkMetal');
      rail(wk, 18.8, ZL + M, SY, 0.5, true, PY, 0.42);
      rail(wk, 18.2, ZL, SY, 0.5, false, PY, 0.42);
      for (const sd of [-1, 1]) polePost('Walkway Post', 18.2, ZL + sd * M, 2.6, PB);
      const LB = v3(AX, 0, -3.7);
      deck('Low Deck', LB.x, LB.z, M, WY, 2.5, PB);
      const da = O('Arch Climber', 'deco');
      for (let i = 0; i < 6; i++) {
        const t0 = i / 6,
          t1 = (i + 1) / 6,
          X = t => LB.x - M - t * 1.5,
          Y = t => 0.86 * (1 - t) + 0.36 * Math.sin(t * Math.PI),
          ang = Math.atan2(Y(t1) - Y(t0), X(t1) - X(t0));
        box(
          da,
          v3((X(t0) + X(t1)) / 2, (Y(t0) + Y(t1)) / 2, LB.z - 0.2),
          v3(Math.hypot(X(t1) - X(t0), Y(t1) - Y(t0)) / 2 + 0.02, 0.035, 0.36),
          'climbBlack',
          0,
          0,
          ang,
          NS
        );
      }
      holds(da, 10, (u, v) => {
        const t = 0.1 + u * 0.8;
        return v3(LB.x - M - t * 1.5, 0.86 * (1 - t) + 0.36 * Math.sin(t * Math.PI) + 0.05, LB.z - 0.5 + v * 0.6);
      });
      // the arched rung bridge south from the low deck up to the centre deck: two pink rails with rungs
      const rb = O('Rung Bridge', 'overunder', {
        obstacle: { a: v3(AX - 0.4, 0, (LB.z + M + CZ - M) / 2), b: v3(AX + 0.4, 0, (LB.z + M + CZ - M) / 2), under: 0.95, over: 1.75 }
      });
      for (let i = 0; i < 6; i++) {
        const P = (t, u) => v3(AX + u, WY + (SY - WY) * t - 0.04 + 0.22 * Math.sin(t * Math.PI), LB.z + M + (CZ - M - LB.z - M) * t);
        for (const u of [-0.4, 0.4]) pipe(rb, P(i / 6, u), P((i + 1) / 6, u), 0.025, PP, NS);
        pipe(rb, P((i + 0.5) / 6, -0.4), P((i + 0.5) / 6, 0.4), 0.02, PP, NS);
      }
      O('Under the Rung Bridge', 'gap', {
        gap: { c: v3(AX, 0.5, (LB.z + CZ) / 2), n: v3(1, 0, 0), hu: (CZ - LB.z) / 2 - M - 0.15, hv: 0.38, u: v3(0, 0, 1) }
      });
      deck('Centre Deck', AX, CZ, M, SY, 3.0, PB, 'darkMetal', 0.045, false);
      rail(wk, AX - M, CZ, SY, 0.5, false, PY, 0.5);
      for (const u of [-0.42, 0.42]) rail(wk, AX + M, CZ + u, SY, 0.12, false, PY, 0.5);
      topArch(v3(AX - M, 2.95, CZ - M), v3(AX - M, 2.95, CZ + M), 0.28, PP, 0.022);
      archLadder(O('Arch Ladder', 'deco'), AX + M + 0.02, SY, CZ, 1, 0, 1.7, PP);
      // the yellow walkway south: one bay, a step up to the blue slide deck
      box(wk, v3(AX, 1.72, CZ + 2 * M), v3(M, 0.04, M), 'darkMetal');
      for (const sd of [-1, 1]) rail(wk, AX + sd * M, CZ + 2 * M, 1.76, 0.5, false, PY, 0.5);
      deck('Blue Slide Deck', AX, BZc, M, TY, 3.6, PB, 'darkMetal', 0.045, false);
      // the blue slide leaves the SOUTH face, toward the school like the red ones (owner, 2026-11-29)
      hood(A, AX, TY, BZc + M - 0.05, false, 'slideBlue');
      const bs = O('Blue Slide', 'deco');
      slide(bs, AX, TY, BZc + M + 0.05, '+z', 3.9, 'slideBlue', 0.3, true);
      pipe(bs, v3(AX, 0, BZc + M + 2.08), v3(AX, 0.88, BZc + M + 2.08), 0.025, 'climbBlack', NS);
      topArch(v3(AX - M, 3.6, BZc + M), v3(AX + M, 3.6, BZc + M), 0.22, 'slideRed');
      // the green loop climber up the blue deck's west face, a galvanized one up its east face
      for (const [at, mat] of [
        [AX - M - 0.09, 'playGreen'],
        [AX + M + 0.09, 'galv']
      ]) {
        const Q = (u, y) => v3(at, y, BZc + u);
        for (const [w, h] of [
          [0.46, 1.9],
          [0.25, 1.3]
        ]) {
          for (const sg of [-1, 1]) pipe(A, Q(sg * w, 0.25), Q(sg * w, h), 0.02, mat, NS);
          for (const y of [0.25, h]) pipe(A, Q(-w, y), Q(w, y), 0.02, mat, NS);
        }
        pipe(A, Q(0, 0), Q(0, 0.25), 0.02, mat, NS);
        pipe(A, Q(0, 1.3), Q(0, 1.9), 0.02, mat, NS);
      }
      // the red track beam (his "full beans thursday" video at 0:08; the "official playground ripper" at 0:59): one straight
      // overhead beam with a trolley handle from the low deck's south-west post west to the lone platform
      const LP = v3(10.2, 0, -2.8);
      deck('Lone Platform', LP.x, LP.z, M, 0.55, 2.5, PB);
      const tkA = v3(LB.x - M, 2.4, LB.z + M),
        tkB = v3(LP.x + M, 2.4, LP.z + M),
        tk = bar('Track Beam', tkA, tkB, 0.05, 'slideRed');
      pipe(
        tk,
        v3((tkA.x + tkB.x) / 2, 2.35, (tkA.z + tkB.z) / 2),
        v3((tkA.x + tkB.x) / 2, 2.12, (tkA.z + tkB.z) / 2),
        0.015,
        'climbBlack',
        ND
      );
      // the S rail: an overhead tube with rings, S-shaped from above, across the open ground from the step deck's north-west post
      // to the low deck's south-east post. It ENDS at the low deck (owner, 2026-11-29: it does not run on through the structure);
      // the red beam beyond it is a separate thing.
      const ta = v3(18.2, 2.42, ZL - M),
        tb = v3(AX + M, 2.42, LB.z + M),
        SP = t => {
          const w = 0.55 * Math.sin(t * 2 * Math.PI),
            dx = tb.x - ta.x,
            dz = tb.z - ta.z,
            L = Math.hypot(dx, dz);
          return v3(ta.x + dx * t + (-dz / L) * w, 2.42, ta.z + dz * t + (dx / L) * w);
        };
      for (let i = 0; i < 12; i++) {
        const p = SP(i / 12),
          q = SP((i + 1) / 12),
          rt = O('Ring Trek', 'overunder', { obstacle: { a: v3(p.x, 0, p.z), b: v3(q.x, 0, q.z), under: 2.37, over: 2.47 } });
        pipe(rt, p, q, 0.035, 'galv', NS);
        if (i % 2 === 1) {
          pipe(rt, p, v3(p.x, p.y - 0.42, p.z), 0.01, 'chain', ND);
          rt.vis.push({ shape: 'torus', c: v3(p.x, p.y - 0.5, p.z), r: 0.08, tube: 0.012, mat: 'climbBlack', axis: 'z' });
        }
      }
      const RZ = -6.2,
        JX = TX - M,
        KX = 16.0;
      // ---- the pink ring overhead (two hoops with rungs between), north of the east deck: a big flat ring with a wide opening, the
      // bar fence's east leg meeting its TOP (north) point (owner, 2026-11-29, marked on the plan and in his top-down frame at 25 s of
      // Video_Project_153: "it should take up a bit more space and have a bigger opening … the t section of loop gates does not connect
      // with the middle of the circle, but rather it's 'top'"); two blue posts with arms, a pink leg down from its east side, a low
      // pink bar and ladder under it
      const RX = 24.45,
        RO = 1.5,
        RI = 1.05,
        RM = (RO + RI) / 2,
        RC = RZ - 0.4 + RO, // the ring's centre: its north-west edge sits on the fence line, where the short pink piece meets it
        rg = O('Pink Ring', 'overunder', { obstacle: { a: v3(RX - RO, 0, RC), b: v3(RX + RO, 0, RC), under: 2.3, over: 2.42 } });
      rg.round = { c: v3(RX, 0, RC), r: RO, under: 2.3, over: 2.42 };
      for (let i = 0; i < 24; i++) {
        const a = (i / 24) * Math.PI * 2,
          b = ((i + 1) / 24) * Math.PI * 2,
          Q = (t, R) => v3(RX + Math.cos(t) * R, 2.36, RC + Math.sin(t) * R);
        pipe(rg, Q(a, RO), Q(b, RO), 0.025, PP, NS);
        pipe(rg, Q(a, RI), Q(b, RI), 0.02, PP, NS);
        pipe(rg, Q(a, RI), Q(a, RO), 0.016, PP, NS);
      }
      for (const s of [-1, 1]) {
        polePost('Ring Post', RX + s * (RO + 0.3), RC, 2.78, PB);
        pipe(rg, v3(RX + s * (RO + 0.3), 2.75, RC), v3(RX + s * RM, 2.75, RC), 0.03, PB, NS);
        pipe(rg, v3(RX + s * RM, 2.75, RC), v3(RX + s * RM, 2.36, RC), 0.025, PB, NS);
      }
      // where the bar fence meets the ring (owner, 2026-11-30, with his frame at 25 s of Video_Project_153: "the loops extend too
      // towards the pink circle … the pink bars … should be on the edge, with two blue poles on either side"): the fence line reaches the
      // ring at its north-west edge; the last metre before it is the short pink bar piece between two blue posts, and the 9-loop set
      // stops at the first of them
      const RWX = RX - RO * Math.SQRT1_2 - 0.05, // the ring's north-west edge, on the fence line
        LX = RWX - 1.05; // the short pink piece runs LX..RWX
      polePost('Ring Post', RWX, RZ, 2.36, PB);
      polePost('Ring Post', LX, RZ, 2.06, PB);
      pipe(rg, v3(RX + RO, 2.36, RC + 0.5), v3(RX + RO + 0.22, 2.12, RC + 0.5), 0.025, PP, NS);
      pipe(rg, v3(RX + RO + 0.22, 2.12, RC + 0.5), v3(RX + RO + 0.22, 0, RC + 0.5), 0.025, PP, NS);
      const pl = O('Pink Ladder', 'deco'),
        LM = (LX + RWX) / 2; // between the two posts, on the ring's edge
      pipe(pl, v3(LX, 0.95, RZ), v3(RWX, 0.95, RZ), 0.02, PP, NS);
      for (const s of [-1, 1]) pipe(pl, v3(LM + s * 0.2, 0, RZ), v3(LM + s * 0.2, 0.95, RZ), 0.02, PP, NS);
      for (const y of [0.32, 0.63]) pipe(pl, v3(LM - 0.2, y, RZ), v3(LM + 0.2, y, RZ), 0.016, PP, NS);
      // ---- the pink bar wall (owner, 2026-11-29, from his own top-down FPV frames: "they line up with the rest of the structure, not
      // in a zigzag … three sets of those red bars with the 9 gaps … almost like a t-pattern", joined to it by the platforms): two
      // sets west from the junction to the Low Deck, one from the junction south to the tower, and one east to the ring's top point
      const lw = O('Loop Wall', 'deco'),
        bars = (x0, z0, x1, z1) => {
          const P = (t, y) => v3(x0 + (x1 - x0) * t, y, z0 + (z1 - z0) * t);
          const H = i => 1.5 + 0.5 * Math.abs(Math.sin(i * 0.7 + 0.4));
          pipe(lw, P(0, 0.3), P(1, 0.3), 0.022, PP, NS);
          for (let i = 0; i < 9; i++) {
            pipe(lw, P(i / 9, H(i)), P((i + 1) / 9, H(i)), 0.02, PP, NS);
            pipe(lw, P((i + 0.04) / 9, 0.3), P((i + 0.04) / 9, H(i)), 0.018, PP, NS);
            pipe(lw, P((i + 0.96) / 9, 0.3), P((i + 0.96) / 9, H(i)), 0.018, PP, NS);
          }
        };
      bars(LX, RZ, JX, RZ);
      bars(JX, RZ, KX, RZ);
      bars(JX, RZ, JX, ZL - M - 0.05);
      polePost('Loop Wall Post', JX, RZ, 2.06, PB);
      polePost('Loop Wall Post', KX, RZ, 2.06, PB);
    });

    // ================= the swing set: one long galvanized frame, two long bays of four swings (12.2 m on the
    // satellite view), in the bed's narrower west block; the trees stand right behind it
    together(() => {
      const H = 2.9,
        cz = 3.6,
        xs = [-8.3, -2.2, 3.9],
        sw = bar('Swing Set', v3(xs[0], H, cz), v3(xs[2], H, cz), 0.05, 'galv');
      for (const x of xs) for (const s of [-1, 1]) pipe(sw, v3(x, H, cz), v3(x, 0, cz + s * 1.45), 0.04, 'galv', NS);
      for (let k = 0; k < 2; k++) {
        for (let i = 0; i < 4; i++) {
          const x = xs[k] + 0.85 + i * 1.47;
          for (const s of [-0.2, 0.2]) pipe(sw, v3(x + s, H, cz), v3(x + s, 0.5, cz), 0.008, 'chain', { noCollide: true });
          box(sw, v3(x, 0.48, cz), v3(0.2, 0.02, 0.09), 'rubberBlack', 0, 0, 0, { noCollide: true });
        }
        O('Swing Set opening', 'gap', {
          gap: { c: v3(xs[k] + 3.05, H / 2, cz), n: v3(0, 0, 1), hu: 2.6, hv: H / 2 - 0.2, u: v3(1, 0, 0) }
        });
      }
    });

    // ================= the teal and sage structure (west)
    // Third reading (2026-11-29): the ramp runs west up to a low landing; from the landing stairs climb NORTH to the slide deck
    // (the orange double slide west off it) and on north to the roofed tower (the wavy orange double slide north off it, the rope net
    // down its west side, the wavy teal climber east off it); the grey climbing wall is an arch standing east-west with its west
    // leg sweeping down south into a low slab; the two low platforms with the fat overhead beam stand at the east end.
    together(() => {
      const B = O('Teal Structure', 'deco'),
        SG = 'playSage',
        TD = 'playTealDark',
        ND = { noCollide: true },
        X0 = -20.8,
        LZ = 8.4,
        LY = 0.45, // the landing
        DZ = 6.0,
        DY = 1.2, // the slide deck
        TZ = 3.6,
        TY = 1.8; // the tower
      // a flight of open stairs along z from (zA, yA) up to (zB, yB): treads on two stringers, a dark tube rail each side
      const stairs = (o, zA, yA, zB, yB, n) => {
        const sg = Math.sign(zB - zA),
          run = Math.abs(zB - zA),
          ang = Math.atan2(yB - yA, run),
          L = Math.hypot(run, yB - yA) / 2;
        for (let i = 0; i < n; i++)
          box(
            o,
            v3(X0, yA + ((yB - yA) * (i + 1)) / n - 0.03, zA + (sg * (run * (i + 0.5))) / n),
            v3(0.46, 0.03, run / n / 2),
            'rampGrey',
            0,
            0,
            0,
            NS
          );
        for (const s of [-1, 1]) {
          box(o, v3(X0 + s * 0.5, (yA + yB) / 2 - 0.02, (zA + zB) / 2), v3(0.03, 0.09, L), 'rampGrey', 0, -sg * ang, 0, NS);
          pipe(o, v3(X0 + s * 0.52, yA + 0.85, zA), v3(X0 + s * 0.52, yB + 0.85, zB), 0.02, 'climbBlack', NS);
          for (const t of [0, 0.5, 1])
            pipe(
              o,
              v3(X0 + s * 0.52, yA + (yB - yA) * t - 0.02, zA + (zB - zA) * t),
              v3(X0 + s * 0.52, yA + (yB - yA) * t + 0.85, zA + (zB - zA) * t),
              0.016,
              'climbBlack',
              NS
            );
        }
      };
      // ---- the landing with its dial panels, and the long ramp up to it from the SOUTH: it comes out toward the school (owner,
      // 2026-11-29), its foot at the bed's south curb
      const ld = O('Landing', 'deco');
      box(ld, v3(X0, LY - 0.035, LZ), v3(0.7, 0.035, 0.7), 'rampGrey');
      for (const a of [-1, 1]) for (const b of [-1, 1]) post(ld, X0 + a * 0.7, LZ + b * 0.7, LY + 1.05, SG, 0.05);
      const dial = (x, z, alongX, hw) => {
        const pn = O('Dial Panel', 'deco');
        box(pn, v3(x, LY + 0.5, z), alongX ? v3(hw, 0.46, 0.03) : v3(0.03, 0.46, hw), TD, 0, 0, 0, NS);
        pipe(
          pn,
          alongX ? v3(x, LY + 0.52, z + 0.03) : v3(x - 0.03, LY + 0.52, z),
          alongX ? v3(x, LY + 0.52, z + 0.05) : v3(x - 0.05, LY + 0.52, z),
          Math.min(0.3, hw - 0.06),
          'roofTan',
          ND
        );
      };
      dial(X0 + 0.7, LZ, false, 0.5);
      dial(X0 - 0.7, LZ + 0.28, false, 0.36);
      box(ld, v3(X0 - 0.7, LY + 0.62, LZ - 0.38), v3(0.03, 0.2, 0.26), 'climbBlack', 0, 0, 0, NS); // the dark text panel
      const rp = O('Ramp', 'deco'),
        RZ0 = BZ1 - 0.15,
        RZ1 = LZ + 0.7,
        ra = Math.atan2(LY, RZ0 - RZ1);
      box(rp, v3(X0, LY / 2 - 0.035, (RZ0 + RZ1) / 2), v3(0.55, 0.035, Math.hypot(RZ0 - RZ1, LY) / 2), 'rampGrey', 0, ra, 0, NS);
      for (const sd of [-1, 1]) {
        for (let i = 0; i < 3; i++) {
          const z = RZ0 - 0.15 - (i * (RZ0 - 0.15 - RZ1)) / 2,
            y = ((RZ0 - z) / (RZ0 - RZ1)) * LY;
          post(rp, X0 + sd * 0.6, z, y + 0.95, SG, 0.05);
        }
        for (const y of [0.45, 0.85]) pipe(rp, v3(X0 + sd * 0.6, y, RZ0 - 0.15), v3(X0 + sd * 0.6, y + LY, RZ1), 0.018, 'playTeal', NS);
      }
      // ---- stairs north to the slide deck, the orange double slide west off it; stairs on north to the roofed tower
      stairs(B, LZ - 0.7, LY, DZ + 0.6, DY, 5);
      deck('Slide Deck West', X0, DZ, 0.6, DY, 2.4, SG, 'darkMetal', 0.055, false);
      hood(B, X0 - 0.55, DY, DZ, true, 'slideOrange', 0.5);
      const ow = O('Orange Slide', 'deco');
      for (const s of [-1, 1]) slide(ow, X0 - 0.66, DY, DZ + s * 0.25, '-x', 2.6, 'slideOrange', 0.24, false);
      rail(B, X0 + 0.6, DZ, DY, 0.5, false, TD);
      stairs(B, DZ - 0.6, DY, TZ + 0.6, TY, 4);
      deck('Tower', X0, TZ, 0.6, TY, 3.5, SG, 'darkMetal', 0.06, false);
      const rf = O('Tower Roof', 'overunder', { obstacle: { a: v3(X0 - 0.95, 0, TZ), b: v3(X0 + 0.95, 0, TZ), under: 3.5, over: 4.7 } });
      rf.round = { c: v3(X0, 0, TZ), r: 0.95, under: 3.5, over: 4.7 };
      pipe(rf, v3(X0, 3.5, TZ), v3(X0, 4.7, TZ), 1.3, 'roofTan', { cone: 4, noCollide: true });
      box(rf, v3(X0, 3.62, TZ), v3(0.85, 0.12, 0.85), 'roofTan', 0, 0, 0, { noDraw: true });
      box(rf, v3(X0, 4.0, TZ), v3(0.45, 0.28, 0.45), 'roofTan', 0, 0, 0, { noDraw: true });
      rail(B, X0 + 0.6, TZ, TY, 0.5, false, TD);
      hood(B, X0, TY, TZ - 0.55, false, 'slideOrange', 0.5);
      const od = O('Orange Double Slide', 'deco');
      for (const s of [-1, 1]) slide(od, X0 + s * 0.26, TY, TZ - 0.66, '-z', 3.2, 'slideOrange', 0.25, true);
      // the rope net down the tower's west side
      {
        const run = 1.25,
          ang = Math.atan2(TY, run);
        box(B, v3(X0 - 0.6 - run / 2, TY / 2, TZ), v3(Math.hypot(run, TY) / 2, 0.02, 0.6), 'chain', 0, 0, ang, {
          noSurvey: true,
          noDraw: true
        });
        for (let i = 0; i <= 6; i++) {
          const t = i / 6;
          pipe(B, v3(X0 - 0.6 - run * t, TY * (1 - t), TZ - 0.6), v3(X0 - 0.6 - run * t, TY * (1 - t), TZ + 0.6), 0.012, 'climbBlack', ND);
        }
        for (let i = 0; i <= 5; i++)
          pipe(B, v3(X0 - 0.6, TY, TZ - 0.6 + i * 0.24), v3(X0 - 0.6 - run, 0, TZ - 0.6 + i * 0.24), 0.012, 'climbBlack', ND);
      }
      // ---- the wavy teal climber east off the tower's north-east post, and the stepping pods round it
      zig(B, X0 + 0.6, TZ - 0.6, X0 + 4, TZ - 0.8, 1.5, 'playTeal', 8);
      const pd = O('Stepping Pods', 'deco');
      [
        [-19.3, 5.5],
        [-18.6, 4.8],
        [-17.9, 5.2],
        [-17.2, 4.4],
        [-16.5, 3.8],
        [-15.8, 4.3],
        [-15.5, 3.3],
        [-15.9, 2.0],
        [-17.1, 1.7],
        [-18.2, 1.3],
        [-19.1, 1.8]
      ].forEach(([x, z], i) => {
        const h = 0.3 + (i % 3) * 0.08;
        pipe(pd, v3(x, 0, z), v3(x, h, z), 0.035, 'playTeal', NS);
        disc(pd, v3(x, h + 0.04, z), 0.2, 0.04, 'podYellow');
      });
      // ---- the two low platforms with the fat overhead beam between them (the east end, nearest the swings)
      const PX = -12.5;
      for (const z of [10.4, 5.6]) deck('Low Platform', PX, z, 0.55, 0.45, 1.2, SG, 'rampGrey', 0.05);
      for (const z of [10.95, 9.85, 6.15, 5.05]) polePost('Beam Post', PX - 0.55, z, 2.5, SG, 0.06);
      bar('Overhead Beam', v3(PX - 0.55, 2.3, 10.95), v3(PX - 0.55, 2.3, 5.05), 0.07, SG);
      // ---- the grey climbing wall, toward the school and clear of the overhead beam (owner, 2026-11-29: "moved towards the school
      // … to space it from the over under object"): an arch standing east-west (crawl through it), its west leg sweeping down and out to the south
      // into a low slab on teal legs (one piece in the video)
      const cw = O('Climbing Wall Arch', 'deco'),
        WZ = 8.8,
        CX = -16.5,
        CY = 1.2,
        RI = 0.45,
        RO = 1.05,
        RM = (RI + RO) / 2;
      for (let i = 0; i < 8; i++) {
        const th = ((i + 0.5) / 8) * Math.PI;
        box(
          cw,
          v3(CX + RM * Math.cos(th), CY + RM * Math.sin(th), WZ),
          v3((RO * Math.PI) / 16 + 0.01, (RO - RI) / 2, 0.045),
          'climbGrey',
          0,
          0,
          th + Math.PI / 2,
          NS
        );
      }
      box(cw, v3(CX + RM, CY / 2, WZ), v3((RO - RI) / 2, CY / 2, 0.045), 'climbGrey', 0, 0, 0, NS); // the east leg, to the ground
      for (let i = 0; i < 14; i++) {
        const th = rnd() * Math.PI,
          r = rr(RI + 0.1, RO - 0.1);
        ball(cw, v3(CX + r * Math.cos(th), CY + r * Math.sin(th), WZ + 0.06), 0.04, 'climbBlack', ND);
      }
      for (let i = 0; i < 5; i++) ball(cw, v3(CX + rr(RI + 0.1, RO - 0.1), rr(0.2, CY), WZ + 0.06), 0.04, 'climbBlack', ND);
      O('Climbing Wall Arch opening', 'gap', { gap: { c: v3(CX, 0.7, WZ), n: v3(0, 0, 1), hu: 0.36, hv: 0.6, u: v3(1, 0, 0) } });
      const sl = O('Climbing Slab', 'deco'),
        SX = CX - RM,
        SR = 0.7,
        SYy = 0.5;
      for (let i = 0; i < 5; i++) {
        const ph = Math.PI + ((i + 0.5) / 5) * (Math.PI / 2);
        box(
          sl,
          v3(SX, CY + SR * Math.sin(ph), WZ + SR + SR * Math.cos(ph)),
          v3((RO - RI) / 2, 0.04, (SR * Math.PI) / 20 + 0.01),
          'climbGrey',
          0,
          Math.atan2(-Math.cos(ph), -Math.sin(ph)),
          0,
          NS
        );
      }
      box(sl, v3(SX, SYy, WZ + SR + 0.75), v3((RO - RI) / 2 + 0.12, 0.04, 0.75), 'climbGrey');
      for (const s of [-1, 1]) post(sl, SX + s * 0.25, WZ + SR + 1.3, SYy - 0.04, 'playTeal', 0.04);
      post(sl, SX, WZ + SR + 0.2, SYy - 0.04, 'playTeal', 0.04);
      for (let i = 0; i < 9; i++) ball(sl, v3(SX + rr(-0.3, 0.3), SYy + 0.06, WZ + SR + rr(0.1, 1.4)), 0.04, 'climbBlack', ND);
    });

    // ================= round the bed: the school, the portable, the fence along the trees, the shed
    {
      const sc = O('School', 'building', { tall: 4.4 });
      for (const [cx, cz, hx, hz] of [
        [10, 24.4, 12, 6],
        [-12, 31.5, 10, 6]
      ]) {
        box(sc, v3(cx, 1.4, cz), v3(hx, 1.4, hz), 'schoolWall');
        box(sc, v3(cx, 3.6, cz), v3(hx + 0.25, 0.8, hz + 0.25), 'schoolDark');
        for (let x = cx - hx + 2.2; x < cx + hx - 1.5; x += 3.4) {
          if (cz < 30 && x > 9.8 && x < 19.4) continue; // the mural's stretch of wall has no windows
          box(sc, v3(x, 1.75, cz - hz - 0.02), v3(1.15, 0.55, 0.02), 'litWindow', 0, 0, 0, { noCollide: true });
          if (rnd() < 0.4)
            box(sc, v3(x + rr(-0.5, 0.5), 1.6, cz - hz - 0.035), v3(0.22, 0.28, 0.01), 'slideRed', 0, 0, 0, { noCollide: true }); // paper art in the windows
        }
      }
      box(sc, v3(8.6, 1.1, 18.37), v3(0.5, 1.1, 0.05), 'schoolDark', 0, 0, 0, { noCollide: true }); // a door
      const pt = O('Portable', 'building', { tall: 3.4 });
      box(pt, v3(38.8, 1.9, -2), v3(5, 1.5, 6.6), 'portWhite', 0, 0, 0, {
        graffiti: 'south',
        art: [
          { name: 'heyhey', x: 0.3, y: 1.5, h: 1.7, rot: -0.03 },
          { name: 'toasty', x: 0.72, y: 1.55, h: 2.2, rot: 0.04 }
        ]
      });
      box(pt, v3(38.8, 3.5, -2), v3(5.2, 0.12, 6.8), 'portTeal');
      box(pt, v3(38.8, 0.2, -2), v3(4.8, 0.2, 6.4), 'oldWood');
      box(pt, v3(33.78, 1.6, -3), v3(0.02, 1.0, 0.45), 'portTeal', 0, 0, 0, { noCollide: true });
      box(pt, v3(33.1, 0.3, -3), v3(0.7, 0.3, 1.6), 'oldWood'); // its deck, on the path
      const fn = O('Chain-link Fence', 'deco');
      box(fn, v3(20.4, 0.6, -10.4), v3(12.0, 0.6, 0.02), 'chain', 0, 0, 0, NS);
      pipe(fn, v3(8.4, 1.22, -10.4), v3(32.4, 1.22, -10.4), 0.02, 'darkMetal', NS);
      for (let x = 8.4; x <= 32.5; x += 3.2) pipe(fn, v3(x, 0, -10.4), v3(x, 1.25, -10.4), 0.025, 'darkMetal', NS);
      const sh = O('Shed', 'building', { tall: 3 });
      box(sh, v3(-30.5, 1.2, 10), v3(2.6, 1.2, 2), 'shedGrey', 0, 0, 0, {
        graffiti: 'east',
        art: [{ name: 'clappy', x: 0.5, y: 1.2, h: 1.8, rot: 0.05 }]
      });
      for (const s of [-1, 1]) box(sh, v3(-30.5, 2.62, 10 + s * 1.05), v3(2.8, 0.05, 1.15), 'roofDark', 0, s * 0.3);
      for (const x of [33.5, 36.8]) {
        const pl = O('Planter', 'deco');
        box(pl, v3(x, 0.3, 15.5), v3(1.3, 0.3, 0.6), 'oldWood');
      }
    }
    // ---- trees: the forest along the north and the west end, birches at the bed's north edge, the big fir on the school side
    const trees = [],
      { conifer, birch, picnic } = natureKit(K, rr, rnd, trees, [], { tall: true, lowRoof: true });
    picnic(27, 15, 0.3);
    picnic(-5, 21.5, 0);
    const clear = (x, z, d) => trees.every(t => Math.hypot(t.x - x, t.z - z) > d + t.r);
    conifer(-15, 20.6, 27, 0.5, 'hemlock'); // the big tree stands in the yard south-west of the bed (owner, 2026-11-29: what the plan took for it was its shadow)
    for (const [x, z, h] of [
      [27, -12, 15],
      [19, -12.2, 17],
      [6.4, -2.9, 15],
      [1.5, -3.2, 16],
      [-4.6, -2.8, 14],
      [-11, -3.3, 14],
      [-17, -2.9, 15]
    ])
      birch(x, z, h, z < -8 && rnd() < 0.3);
    // the trees that stand in the notch behind the swing set
    for (const [x, z, h, r, kind] of [
      [4.6, -5.4, 23, 0.3, 'cedar'],
      [-0.8, -6.0, 26, 0.34, 'hemlock'],
      [6.2, -9.2, 21, 0.28, 'cedar'],
      [-6.5, -5.2, 24, 0.3, 'hemlock'],
      [-13, -6.1, 27, 0.36, 'cedar'],
      [-19.5, -5.0, 25, 0.32, 'hemlock']
    ])
      conifer(x, z, h, r, kind);
    for (let k = 0; k < 2600 && trees.length < 126; k++) {
      const u0 = rnd(),
        west = u0 < 0.18,
        notch = !west && u0 < 0.34,
        x = west ? rr(-58, -28.5) : notch ? rr(-27, 6.5) : rr(-58, 58),
        z = west ? rr(-12, 14) : notch ? rr(-13, -4.2) : rr(-40, -13.5);
      if (Math.hypot(x - 38.8, z + 2) < 10.5 || Math.hypot(x + 30.5, z - 10) < 4.8) continue;
      if (!clear(x, z, 2.4)) continue;
      const u = rnd();
      if (u < 0.14) birch(x, z, rr(11, 17), false);
      else conifer(x, z, rr(17, 30), rr(0.16, 0.4), u < 0.6 ? 'cedar' : 'hemlock');
    }
    // ================= the map's own look (owner, 2026-11-29: "drippy and cheeky … lo-fi, graffiti, skate kinda vibe … not super loud",
    // "so long as they don't physically change the map", "the string lights should not have collision"). EVERYTHING in this block
    // is drawn only: no collider, no over/under, no gap, no pole. The playground above is untouched.
    {
      const D = O('Lo-fi Dressing', 'deco'),
        ND = { noCollide: true };
      D.float = true;
      // his pieces on the school's back wall (a windowless stretch), a small neon over the door
      box(D, v3(14.6, 1.4, 18.393), v3(4.6, 1.4, 0.004), 'schoolWall', 0, 0, 0, {
        noCollide: true,
        graffiti: 'north',
        art: [
          { name: 'heyhey', x: 0.32, y: 1.45, h: 2.3, rot: -0.03 },
          { name: 'clappy', x: 0.74, y: 1.35, h: 2.0, rot: 0.04 }
        ]
      });
      D.vis.push({ shape: 'sign', c: v3(8.6, 2.5, 18.36), w: 2.0, h: 0.5, ry: Math.PI, mat: 'signHeyhey', alpha: true, glow: true });
      // string lights: a sagging wire with bulbs, between posts, the swing set's frame and the buildings (never solid)
      const BULBS = ['bulbWarm', 'bulbPink', 'bulbWarm', 'bulbTeal'];
      let bk = 0;
      const string = (a, b, sag) => {
        const L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z),
          n = Math.max(6, Math.round(L / 0.6)),
          P = t => v3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t), a.z + (b.z - a.z) * t);
        for (let i = 0; i < n; i++) {
          pipe(D, P(i / n), P((i + 1) / n), 0.006, 'climbBlack', ND);
          if (i) {
            const p = P(i / n);
            ball(D, v3(p.x, p.y - 0.05, p.z), 0.04, BULBS[bk++ % 4], { noCollide: true, glow: true });
          }
        }
        // real warm light from each string (owner, 2026-12-01, with the winter night: "a bit gloomy … more light coming from the
        // string lights"): one point light at the middle of a short string, two along a long one; drawn light only (Map lights in
        // Options: Auto drops to a few on slow machines)
        for (const t of L > 9 ? [0.3, 0.7] : [0.5]) {
          const p = P(t);
          O('String Light Glow', 'deco', { light: v3(p.x, p.y, p.z), lightColor: 0xffc890, lightPower: 16, lightRange: 13, float: true });
        }
      };
      string(v3(-20.8, 4.7, 3.6), v3(-13.05, 2.5, 5.05), 0.5);
      string(v3(-13.05, 2.5, 5.05), v3(-8.3, 2.9, 3.6), 0.35);
      string(v3(3.9, 2.9, 3.6), v3(9.6, 2.5, -2.2), 0.5);
      string(v3(15.2, 3.6, 2.6), v3(19.4, 3.6, 0.8), 0.4);
      string(v3(25.25, 3.1, -1.65), v3(33.6, 3.6, -3), 0.7);
      string(v3(4, 2.8, 18.15), v3(-15, 5.2, 20.6), 1.2);
    }
    // ================= Hauntland and the skate park (owner, 2026-11-30: "an old abandoned theme park with a big creepy wooden
    // rollercoaster, and elsewhere, a cool skate park section … don't interfere with the playground … all the helpers necessary
    // for performing tricks, and proper gap names"). Added last, with its own random stream, so nothing above moves. Hauntland is
    // east of the portable (x 40-91), the skate park south of the school (z 44-86).
    {
      const { slabOU } = parts(K);
      let sd = 30111130;
      const rn = () => {
          sd = (sd * 1664525 + 1013904223) >>> 0;
          return sd / 4294967296;
        },
        ra = (a, b) => a + (b - a) * rn();
      // a straight member between two points (t: half its thickness)
      const beam = (o, a, b, t, mat, opts = NS) => {
        const dx = b.x - a.x,
          dy = b.y - a.y,
          dz = b.z - a.z,
          hl = Math.hypot(dx, dz);
        return box(
          o,
          v3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
          v3(Math.hypot(hl, dy) / 2, t, t),
          mat,
          Math.atan2(-dz, dx),
          0,
          Math.atan2(dy, hl),
          opts
        );
      };
      const gapAt = (name, c, n, u, hu, hv) => O(name, 'gap', { gap: { c, n, hu, hv, u } });

      // ---------------- The Splinter: a wooden out-and-back coaster. Station at x 54 (z 38-51), a lift north to 24 m, a turn,
      // the first drop south, a camel hill, a turn, back north through the tunnel, a turn, south again, the brake run west.
      const pts = [];
      const L = (x0, z0, x1, z1, y0, y1, ease = true) => {
        const n = Math.max(2, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.25));
        for (let i = pts.length ? 1 : 0; i <= n; i++) {
          const t = i / n,
            s = ease ? t * t * (3 - 2 * t) : t;
          pts.push({ x: x0 + (x1 - x0) * t, z: z0 + (z1 - z0) * t, y: y0 + (y1 - y0) * s });
        }
      };
      const A = (cx, cz, r, a0, a1, y0, y1) => {
        const n = Math.max(4, Math.ceil((Math.abs(a1 - a0) * r) / 0.25));
        for (let i = 1; i <= n; i++) {
          const t = i / n,
            a = a0 + (a1 - a0) * t,
            s = t * t * (3 - 2 * t);
          pts.push({ x: cx + r * Math.cos(a), z: cz + r * Math.sin(a), y: y0 + (y1 - y0) * s });
        }
      };
      const PI = Math.PI;
      L(54, 51, 54, 38, 1.5, 1.5, false);
      L(54, 38, 54, 35, 1.5, 2);
      L(54, 35, 54, 0, 2, 24, false); // the lift hill
      A(59.5, 0, 5.5, PI, 2 * PI, 24, 23.5);
      L(65, 0, 65, 4, 23.5, 23);
      L(65, 4, 65, 24, 23, 2); // the first drop
      L(65, 24, 65, 34, 2, 13);
      L(65, 34, 65, 42, 13, 3.5);
      L(65, 42, 65, 45, 3.5, 4);
      A(71.5, 45, 6.5, PI, 0, 4, 6);
      L(78, 45, 78, 40, 6, 6);
      L(78, 40, 78, 32, 6, 11);
      L(78, 32, 78, 22, 11, 1.8);
      L(78, 22, 78, 12, 1.8, 1.8); // the tunnel
      L(78, 12, 78, 4, 1.8, 9);
      L(78, 4, 78, 0, 9, 8);
      A(83.5, 0, 5.5, PI, 2 * PI, 8, 7);
      L(89, 0, 89, 8, 7, 5);
      L(89, 8, 89, 18, 5, 9);
      L(89, 18, 89, 30, 9, 3);
      L(89, 30, 89, 51, 3, 3.5);
      A(84, 51, 5, 0, PI / 2, 3.5, 2.5);
      L(84, 56, 59, 56, 2.5, 1.6); // the brake run
      A(59, 51, 5, PI / 2, PI, 1.6, 1.5);
      pts.pop(); // back where it began
      const cum = [0];
      for (let i = 1; i <= pts.length; i++) {
        const a = pts[i - 1],
          b = pts[i % pts.length];
        cum.push(cum[i - 1] + Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z));
      }
      const TOT = cum[pts.length],
        N = Math.round(TOT / 2.5),
        S = [];
      for (let i = 0, k = 0; i < N; i++) {
        const d = (i * TOT) / N;
        while (cum[k + 1] < d) k++;
        const a = pts[k],
          b = pts[(k + 1) % pts.length],
          t = (d - cum[k]) / (cum[k + 1] - cum[k] || 1);
        S.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
      }
      const inSt = p => p.x > 53 && p.x < 55 && p.z > 37.6 && p.z < 51.4,
        inTu = p => p.x > 77 && p.x < 79 && p.z > 11.8 && p.z < 22.2,
        nx = i => S[(i + 1) % N],
        special = i => (inSt(S[i]) && inSt(nx(i)) ? 'st' : inTu(S[i]) && inTu(nx(i)) ? 'tu' : ''),
        hd = i => Math.atan2(nx(i).z - S[i].z, nx(i).x - S[i].x),
        angd = (u, v) => Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v))),
        tan = i => {
          const a = S[(i - 1 + N) % N],
            b = nx(i),
            dx = b.x - a.x,
            dz = b.z - a.z,
            h = Math.hypot(dx, dz) || 1;
          return [dx / h, dz / h];
        };
      // the car stalled two thirds up the lift, and how much higher it makes the track there
      const CARZ = 11;
      // the track: a timber deck with two steel rails, in sections of 2-3 bays; each section is an over/under along itself
      const trackSeg = (o, a, b) => {
        const dx = b.x - a.x,
          dz = b.z - a.z,
          hl = Math.hypot(dx, dz) || 1,
          lx = -dz / hl,
          lz = dx / hl;
        box(
          o,
          v3((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2),
          v3(Math.hypot(hl, b.y - a.y) / 2 + 0.06, 0.1, 0.8),
          'coasterDark',
          Math.atan2(-dz, dx),
          0,
          Math.atan2(b.y - a.y, hl),
          NS
        );
        for (const s of [-1, 1])
          pipe(
            o,
            v3(a.x + lx * s * 0.55, a.y + 0.14, a.z + lz * s * 0.55),
            v3(b.x + lx * s * 0.55, b.y + 0.14, b.z + lz * s * 0.55),
            0.03,
            'darkMetal',
            {
              noCollide: true
            }
          );
      };
      for (let i = 0; i < N; ) {
        const sp = special(i);
        let j = i + 1;
        while (j < N && special(j) === sp && j - i < 3 && angd(hd(j), hd(i)) < (j - i === 1 ? 0.6 : 0.3)) j++;
        const o = O('Coaster Track', sp ? 'deco' : 'overunder');
        let lo = 1e9,
          hi = -1e9,
          car = false;
        for (let k = i; k < j; k++) {
          trackSeg(o, S[k], nx(k));
          lo = Math.min(lo, S[k].y, nx(k).y);
          hi = Math.max(hi, S[k].y, nx(k).y);
          if (Math.abs(S[k].x - 54) < 0.5 && Math.abs(S[k].z - CARZ) < 3) car = true;
        }
        if (!sp) {
          const a = S[i],
            b = S[j % N];
          o.obstacle = { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: lo - 0.24, over: hi + (car ? 1.3 : 0.22) };
          if (lo > 10) o.obstacle.floor = lo - 9; // under a high track, unders count only within 9 m of it
        }
        i = j;
      }
      // the bents: two splayed timber legs under every sample, a cap under the deck, X-braced in panels of ~3 m; longitudinal
      // ties on every third bay of the tall ones. The bays between bents are gaps (through the supports, sideways)
      const bentP = [];
      const bents = O('Coaster Supports', 'deco');
      for (let i = 0; i < N; i++) {
        const p = S[i];
        if (inSt(p) || inTu(p) || p.y < 0.7) {
          bentP.push(null);
          continue;
        }
        const [tx, tz] = tan(i),
          lx = -tz,
          lz = tx,
          top = p.y - 0.12,
          wg = 1.0 + 0.085 * top,
          P = (s, y) => {
            const w = 1.0 + (wg - 1.0) * (1 - y / top);
            return v3(p.x + lx * s * w, y, p.z + lz * s * w);
          };
        bentP.push(P);
        for (const s of [-1, 1]) {
          beam(bents, P(s, 0), P(s, top), 0.09, 'coasterWood');
          const f = P(s, 0);
          box(bents, v3(f.x, 0.1, f.z), v3(0.17, 0.1, 0.17), 'concrete', 0, 0, 0, NS);
        }
        beam(bents, P(-1, top - 0.1), P(1, top - 0.1), 0.08, 'coasterWood');
        if (top > 3.2) {
          const np = Math.ceil((top - 0.4) / 3.2),
            ph = (top - 0.2) / np;
          for (let k = 0; k < np; k++) {
            const y0 = k ? k * ph : 0.35,
              y1 = (k + 1) * ph - 0.2;
            if (k) beam(bents, P(-1, y0), P(1, y0), 0.06, 'coasterWood');
            beam(bents, P(-1, y0 + 0.08), P(1, y1), 0.04, 'coasterDark');
            beam(bents, P(1, y0 + 0.08), P(-1, y1), 0.04, 'coasterDark');
          }
        }
      }
      for (let i = 0; i < N; i++) {
        const P0 = bentP[i],
          P1 = bentP[(i + 1) % N];
        if (!P0 || !P1) continue;
        const a = S[i],
          b = nx(i),
          top = Math.min(a.y, b.y) - 0.38;
        if (i % 3 === 0 && top > 8)
          for (const h of [6, 12, 18]) if (h < top - 1.5) for (const s of [-1, 1]) beam(bents, P0(s, h), P1(s, h), 0.05, 'coasterWood');
        if (top < 2) continue;
        const dx = b.x - a.x,
          dz = b.z - a.z,
          hl = Math.hypot(dx, dz);
        if (hl < 1.2) continue;
        gapAt(
          'Coaster Bay',
          v3((a.x + b.x) / 2, (0.1 + top) / 2, (a.z + b.z) / 2),
          v3(-dz / hl, 0, dx / hl),
          v3(dx / hl, 0, dz / hl),
          hl / 2 - 0.3,
          (top - 0.1) / 2
        );
      }
      // the lift's chain, and the car that never made it to the top
      const lift = O('Coaster Lift Chain', 'deco');
      pipe(lift, v3(54, 2.12, 35), v3(54, 24.12, 0), 0.025, 'coasterRust', { noCollide: true });
      {
        const cy = 2 + (22 * (35 - CARZ)) / 35,
          th = Math.atan2(22, 35),
          car = O('Stalled Coaster Car', 'deco');
        // on the deck: out along the track's normal (0, cos th, sin th); the lap bar a little behind its middle
        box(car, v3(54, cy + 0.52 * Math.cos(th), CARZ + 0.52 * Math.sin(th)), v3(0.95, 0.42, 0.72), 'fadedRed', PI / 2, 0, th, NS);
        box(
          car,
          v3(54, cy + 1.0 * Math.cos(th) - 0.3 * Math.sin(th), CARZ + 1.0 * Math.sin(th) + 0.3 * Math.cos(th)),
          v3(0.06, 0.08, 0.64),
          'darkMetal',
          PI / 2,
          0,
          th,
          NS
        );
      }
      // two cars lying where they fell, between the lift and the drop
      for (const [x, z, ry, rx] of [
        [60.2, 30.5, 0.4, 1.35],
        [59.4, 34.2, 2.1, 0.2]
      ]) {
        const fc = O('Fallen Coaster Car', 'deco');
        box(fc, v3(x, rx > 1 ? 0.72 : 0.42, z), v3(0.95, 0.42, 0.72), rx > 1 ? 'fadedRed' : 'fadedBlue', ry, rx, 0);
      }
      // the station: a long roof on posts over the track, a boarding platform, its sign; flown through end to end
      {
        const st = O('Coaster Station', 'deco');
        box(st, v3(54, 0.68, 44.5), v3(0.8, 0.68, 6.9), 'coasterDark', 0, 0, 0, NS); // the track's bed
        box(st, v3(52.15, 0.6, 44.5), v3(0.95, 0.6, 6.9), 'oldWood', 0, 0, 0, NS); // the boarding platform
        for (const x of [50.9, 57.1]) for (const z of [37.4, 44.5, 51.6]) polePost('Station Post', x, z, 4.48, 'coasterWood', 0.1);
        slabOU('Coaster Station Roof', v3(54, 4.6, 44.5), v3(3.3, 0.12, 7.4), 'roofDark');
        const fa = O('Coaster Station Sign', 'deco');
        box(fa, v3(54, 5.15, 51.95), v3(3.0, 0.42, 0.04), 'coasterDark', 0, 0, 0, NS);
        fa.vis.push({ shape: 'sign', c: v3(54, 5.15, 52.0), w: 5.6, h: 0.7, ry: 0, mat: 'signSplinter', alpha: true, glow: true });
        for (const z of [38.1, 50.9]) gapAt('Coaster Station', v3(54, 3.08, z), v3(0, 0, 1), v3(1, 0, 0), 2.5, 1.33);
      }
      // the tunnel on the way back north: timber walls, a roof, dark inside
      {
        const tu = O('Coaster Tunnel', 'deco');
        for (const x of [76.25, 79.75]) box(tu, v3(x, 2.35, 17), v3(0.15, 2.35, 5.2), 'coasterDark', 0, 0, 0, NS);
        box(tu, v3(78, 0.8, 17), v3(1.35, 0.8, 5.2), 'coasterDark', 0, 0, 0, NS); // under the track
        slabOU('Coaster Tunnel Roof', v3(78, 4.82, 17), v3(1.92, 0.12, 5.25), 'roofDark');
        for (const z of [12.15, 21.85]) gapAt('Coaster Tunnel', v3(78, 3.38, z), v3(0, 0, 1), v3(1, 0, 0), 1.4, 1.2);
      }

      // ---------------- the gate, the ticket booth, the drop tower, the carousel, the Ferris wheel
      {
        const gt = O('Hauntland Gate', 'overunder', { obstacle: { a: v3(47, 0, 24.6), b: v3(47, 0, 32.4), under: 5.55, over: 6.28 } });
        for (const z of [24.0, 33.0]) {
          box(gt, v3(47, 3.2, z), v3(0.6, 3.2, 0.6), 'coasterDark');
          pipe(gt, v3(47, 6.4, z), v3(47, 7.6, z), 0.5, 'coasterRust', { cone: 4, noCollide: true });
        }
        box(gt, v3(47, 5.9, 28.5), v3(0.3, 0.35, 3.9), 'coasterDark');
        for (const [x, ry] of [
          [46.68, -PI / 2],
          [47.32, PI / 2]
        ])
          gt.vis.push({ shape: 'sign', c: v3(x, 5.9, 28.5), w: 7.2, h: 0.62, ry, mat: 'signHauntland', alpha: true, glow: true });
        gapAt('Hauntland Gate', v3(47, 2.75, 28.5), v3(1, 0, 0), v3(0, 0, 1), 3.7, 2.65);
        const tb = O('Ticket Booth', 'deco');
        box(tb, v3(44.8, 1.2, 22), v3(0.8, 1.2, 1.1), 'fadedRed');
        box(tb, v3(44.8, 2.5, 22), v3(1.05, 0.1, 1.35), 'coasterDark');
        box(tb, v3(45.62, 1.45, 22), v3(0.02, 0.35, 0.6), 'litWindow', 0, 0, 0, { noCollide: true });
      }
      {
        polePost('Drop Tower', 47.5, 14, 32, 'coasterRust', 0.55);
        const dt = O('Drop Tower Seats', 'deco');
        for (let k = 0; k < 10; k++) {
          const a = (k / 10) * 2 * PI;
          box(
            dt,
            v3(47.5 + 1.2 * Math.cos(a), 13.6, 14 + 1.2 * Math.sin(a)),
            v3(0.32, 0.45, 0.3),
            k % 2 ? 'fadedBlue' : 'fadedRed',
            -a,
            0,
            0,
            NS
          );
        }
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * 2 * PI;
          box(dt, v3(47.5 + 0.7 * Math.cos(a), 13.9, 14 + 0.7 * Math.sin(a)), v3(0.13, 0.2, 0.3), 'darkMetal', -a, 0, 0, NS);
        }
        box(dt, v3(47.5, 32.3, 14), v3(0.9, 0.3, 0.9), 'darkMetal', 0, 0, 0, NS);
        dt.vis.push({ shape: 'sphere', c: v3(47.5, 32.75, 14), r: 0.16, mat: 'bulbPink', glow: true });
      }
      {
        const CX = 43,
          CZ = 45;
        const cb = O('Carousel', 'deco');
        disc(cb, v3(CX, 0.25, CZ), 4.2, 0.2, 'coasterDark');
        polePost('Carousel Pole', CX, CZ, 4.4, 'carouselGold', 0.32);
        const cn = O('Carousel Canopy', 'overunder', {
          round: { c: v3(CX, 0, CZ), r: 4.5, under: 4.3, over: 6.05 },
          obstacle: { a: v3(CX - 4.5, 0, CZ), b: v3(CX + 4.5, 0, CZ), under: 4.3, over: 6.05 }
        });
        disc(cn, v3(CX, 4.45, CZ), 4.5, 0.07, 'fadedRed');
        cn.vis.push({ shape: 'pipe', a: v3(CX, 4.5, CZ), b: v3(CX, 6.0, CZ), r: 4.6, mat: 'fadedRed', cone: 16 });
        box(cn, v3(CX, 4.95, CZ), v3(2.2, 0.4, 2.2), 'fadedRed', 0, 0, 0, { noDraw: true });
        box(cn, v3(CX, 5.55, CZ), v3(1.0, 0.25, 1.0), 'fadedRed', 0, 0, 0, { noDraw: true });
        for (let k = 0; k < 16; k++) {
          const a0 = (k / 16) * 2 * PI,
            a1 = ((k + 1) / 16) * 2 * PI;
          pipe(
            cn,
            v3(CX + 4.6 * Math.cos(a0), 4.42, CZ + 4.6 * Math.sin(a0)),
            v3(CX + 4.6 * Math.cos(a1), 4.42, CZ + 4.6 * Math.sin(a1)),
            0.05,
            'carouselGold',
            {
              noCollide: true
            }
          );
        }
        const HC = ['hoodWhite', 'playTeal', 'playPink', 'hoodWhite'];
        for (let k = 0; k < 8; k++) {
          const a = ((k + 0.5) / 8) * 2 * PI,
            x = CX + 3.3 * Math.cos(a),
            z = CZ + 3.3 * Math.sin(a),
            y = ra(1.05, 1.6),
            ry = -a + PI / 2;
          pipe(cb, v3(x, 0.45, z), v3(x, 4.38, z), 0.04, 'carouselGold', NS);
          if (k === 5) continue; // its horse lies on the boards
          box(cb, v3(x, y, z), v3(0.48, 0.16, 0.13), HC[k % 4], ry, 0, 0, NS);
          box(cb, v3(x + 0.42 * Math.cos(ry), y + 0.25, z - 0.42 * Math.sin(ry)), v3(0.12, 0.2, 0.09), HC[k % 4], ry, 0, 0.5, NS);
        }
        box(cb, v3(CX + 2.6, 0.6, CZ - 1.5), v3(0.48, 0.13, 0.16), 'playTeal', 0.7, 0, 0, NS);
        for (const s of [-1, 1]) gapAt('Carousel', v3(CX, 2.37, CZ + s * 1.75), v3(1, 0, 0), v3(0, 0, 1), 1.15, 1.8);
      }
      {
        // the Ferris wheel, its axle along x: two rims of 24 tubes, 16 spokes each, 8 gondolas (the lowest one fell off)
        const WX = 71.5,
          WY = 10,
          WZ = 8,
          R = 8.5;
        const fw = O('Ferris Wheel', 'overunder', {
          obstacle: { a: v3(WX, 0, WZ - R - 0.1), b: v3(WX, 0, WZ + R + 0.1), under: 0.95, over: WY + R + 0.12 }
        });
        const rim = (a, x) => v3(x, WY + R * Math.sin(a), WZ + R * Math.cos(a));
        for (const x of [WX - 0.55, WX + 0.55]) {
          for (let k = 0; k < 24; k++) pipe(fw, rim((k / 24) * 2 * PI, x), rim(((k + 1) / 24) * 2 * PI, x), 0.08, 'wheelWhite', NS);
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * 2 * PI;
            pipe(fw, v3(x, WY + 0.3 * Math.sin(a), WZ + 0.3 * Math.cos(a)), rim(a, x), 0.04, 'wheelWhite', NS);
          }
        }
        pipe(fw, v3(WX - 1.35, WY, WZ), v3(WX + 1.35, WY, WZ), 0.25, 'darkMetal', NS);
        for (const x of [WX - 1.35, WX + 1.35]) {
          for (const s of [-1, 1]) beam(fw, v3(x, 0, WZ + s * 4.6), v3(x, WY, WZ), 0.14, 'wheelWhite');
          beam(fw, v3(x, 4, WZ - 2.76), v3(x, 4, WZ + 2.76), 0.08, 'wheelWhite');
        }
        for (let k = 0; k < 8; k++) {
          const a = -PI / 2 + PI / 8 + (k / 8) * 2 * PI;
          if (k === 7) continue; // lying on the ground beside the wheel
          const p = rim(a, WX),
            tilt = k === 2 ? 0.35 : 0;
          pipe(fw, v3(WX - 0.55, p.y, p.z), v3(WX + 0.55, p.y, p.z), 0.03, 'darkMetal', NS);
          pipe(fw, v3(WX, p.y, p.z), v3(WX, p.y - 0.4, p.z + tilt * 0.4), 0.035, 'darkMetal', NS); // its hanger
          box(fw, v3(WX, p.y - 0.75, p.z + tilt), v3(0.4, 0.4, 0.5), k % 2 ? 'fadedBlue' : 'fadedRed', 0, tilt, 0, NS);
        }
        const gd = O('Fallen Gondola', 'deco');
        box(gd, v3(WX + 2.6, 0.4, WZ - 2.2), v3(0.4, 0.4, 0.5), 'fadedRed', 0.6, 0, 0.25);
        for (let k = 0; k < 16; k++) {
          const a = ((k + 0.5) / 16) * 2 * PI;
          gapAt(
            'Ferris Wheel',
            v3(WX, WY + 5.5 * Math.sin(a), WZ + 5.5 * Math.cos(a)),
            v3(1, 0, 0),
            v3(0, Math.cos(a), -Math.sin(a)),
            0.7,
            1.1
          );
        }
        gapAt('Under the Ferris Wheel', v3(WX, 0.6, WZ), v3(1, 0, 0), v3(0, 0, 1), 1.0, 0.5);
      }

      // ---------------- the skate park, south of the school: a pool-style bowl, a vert ramp, a mini ramp, a full pipe, a street
      // section under a steel shade frame (stairs and handrail, rails, a funbox), a painted wall with a window, lights
      const SK = NS;
      // a quarter pipe across z0..z1: the transition rises from x0 toward x0 + dir * R, a vertical ext, coping; behind it a deck
      // D deep on posts (left open under, a gap at each end, when open)
      // (owner, 2026-12-01: "the half pipe … looks like it's glitching in the ground": the transitions used to start at y 0, their
      // first boards half under the ground; now they stand on a flat floor RL thick laid between the two sides)
      const RL = 0.08;
      const qp = (o, x0, dir, z0, z1, R, ext, mat, D, deckName, open) => {
        const w = (z1 - z0) / 2,
          zc = (z0 + z1) / 2,
          K6 = Math.max(4, Math.round(R * 2));
        let prev = [x0, RL];
        for (let k = 1; k <= K6; k++) {
          const f = ((k / K6) * PI) / 2,
            cur = [x0 + dir * R * Math.sin(f), RL + R - R * Math.cos(f)],
            fm = (((k - 0.5) / K6) * PI) / 2,
            dx = Math.abs(cur[0] - prev[0]),
            dy = cur[1] - prev[1];
          box(
            o,
            v3((prev[0] + cur[0]) / 2 + dir * 0.06 * Math.sin(fm), (prev[1] + cur[1]) / 2 - 0.06 * Math.cos(fm), zc),
            v3(Math.hypot(dx, dy) / 2 + 0.02, 0.06, w),
            mat,
            0,
            0,
            dir * Math.atan2(dy, dx),
            SK
          );
          for (const s of [-1, 1]) {
            const hgt = Math.min(prev[1], cur[1]);
            if (hgt > 0.05)
              box(o, v3((prev[0] + cur[0]) / 2, hgt / 2, zc + s * (w - 0.02)), v3(dx / 2, hgt / 2, 0.02), 'rampWood', 0, 0, 0, SK);
          }
          prev = cur;
        }
        const xc = x0 + dir * R,
          top = RL + R + ext;
        box(o, v3(xc + dir * 0.06, top / 2, zc), v3(0.06, top / 2, w), mat, 0, 0, 0, SK);
        pipe(o, v3(xc, top, z0), v3(xc, top, z1), 0.04, 'galv', SK);
        const dk = deckName ? slabOU(deckName, v3(xc + dir * (0.12 + D / 2), top - 0.06, zc), v3(D / 2, 0.06, w), 'rampWood') : o;
        if (!deckName) box(o, v3(xc + dir * (0.12 + D / 2), top - 0.06, zc), v3(D / 2, 0.06, w), 'rampWood', 0, 0, 0, SK);
        const xb = xc + dir * (0.12 + D - 0.08);
        for (const z of [z0 + 0.08, zc, z1 - 0.08]) pipe(dk, v3(xb, 0, z), v3(xb, top - 0.12, z), 0.05, 'darkMetal', SK);
        if (!open) box(o, v3(xb + dir * 0.03, (top - 0.12) / 2, zc), v3(0.02, (top - 0.12) / 2, w), 'rampWood', 0, 0, 0, SK);
        rail(dk, xb, zc, top, w, false, 'darkMetal', 0.5);
        if (open)
          for (const z of [z0 + 0.5, z1 - 0.5])
            gapAt(
              'Under the ' + deckName,
              v3(xc + dir * (0.12 + D / 2), (top - 0.12) / 2, z),
              v3(0, 0, 1),
              v3(1, 0, 0),
              D / 2 - 0.3,
              (top - 0.12) / 2 - 0.12
            );
      };
      // the vert ramp: 3 m transitions, 0.4 m of vert, decks open underneath
      {
        const vr = O('Vert Ramp', 'deco');
        qp(vr, -4, 1, 48, 56, 3, 0.4, 'rampWood', 2.5, 'Vert Deck', true);
        qp(vr, -8, -1, 48, 56, 3, 0.4, 'rampWood', 2.5, 'Vert Deck', true);
        box(vr, v3(-6, RL / 2, 52), v3(2.02, RL / 2, 4), 'rampWood', 0, 0, 0, SK);
      }
      // the mini ramp
      {
        const mr = O('Mini Ramp', 'deco');
        qp(mr, -10.5, 1, 73.5, 78.5, 1.2, 0.1, 'rampWood', 1.5, null, false);
        qp(mr, -13.5, -1, 73.5, 78.5, 1.2, 0.1, 'rampWood', 1.5, null, false);
        box(mr, v3(-12, RL / 2, 76), v3(1.52, RL / 2, 2.5), 'rampWood', 0, 0, 0, SK);
      }
      // the bowl: a round pool, its floor 4.3 m across the flat, 2 m transitions, coping at 2.2 m, a deck round it; a steel
      // beam across it to loop
      {
        const BX = -27,
          BZ = 62,
          RF = 4.3,
          RB = 2.0,
          TOPB = 2.2,
          RD = 8.6,
          NB = 28;
        const bw = O('Skate Bowl', 'deco');
        for (let j = 0; j < NB; j++) {
          const am = ((j + 0.5) / NB) * 2 * PI,
            cx = Math.cos(am),
            cz = Math.sin(am),
            ryy = -am,
            half = Math.sin(PI / NB) * 1.04;
          let prev = [RF, 0];
          for (let k = 1; k <= 5; k++) {
            const f = ((k / 5) * PI) / 2,
              fm = (((k - 0.5) / 5) * PI) / 2,
              cur = [RF + RB * Math.sin(f), RB - RB * Math.cos(f)],
              dr = cur[0] - prev[0],
              dy = cur[1] - prev[1],
              r = (prev[0] + cur[0]) / 2 + 0.06 * Math.sin(fm);
            box(
              bw,
              v3(BX + r * cx, (prev[1] + cur[1]) / 2 - 0.06 * Math.cos(fm), BZ + r * cz),
              v3(Math.hypot(dr, dy) / 2 + 0.02, 0.06, r * half + 0.02),
              'poolPaint',
              ryy,
              0,
              Math.atan2(dy, dr),
              SK
            );
            prev = cur;
          }
          const rv = RF + RB + 0.06;
          box(bw, v3(BX + rv * cx, TOPB / 2, BZ + rv * cz), v3(0.06, TOPB / 2, rv * half + 0.02), 'poolPaint', ryy, 0, 0, SK);
          const rm = (RF + RB + 0.12 + RD) / 2;
          box(
            bw,
            v3(BX + rm * cx, TOPB - 0.06, BZ + rm * cz),
            v3((RD - RF - RB - 0.12) / 2, 0.06, RD * half + 0.02),
            'skateConcrete',
            ryy,
            0,
            0,
            SK
          );
          box(
            bw,
            v3(BX + (RD - 0.08) * cx, (TOPB - 0.12) / 2, BZ + (RD - 0.08) * cz),
            v3(0.08, (TOPB - 0.12) / 2, RD * half + 0.02),
            'skateConcrete',
            ryy,
            0,
            0,
            SK
          );
          const a0 = (j / NB) * 2 * PI,
            a1 = ((j + 1) / NB) * 2 * PI,
            rc = RF + RB;
          pipe(
            bw,
            v3(BX + rc * Math.cos(a0), TOPB, BZ + rc * Math.sin(a0)),
            v3(BX + rc * Math.cos(a1), TOPB, BZ + rc * Math.sin(a1)),
            0.045,
            'galv',
            SK
          );
        }
        for (const s of [-1, 1]) {
          const x = BX + s * (RD - 0.6);
          pipe(bw, v3(x, TOPB, BZ), v3(x, 3.35, BZ), 0.08, 'coasterRust', SK);
        }
        bar('Bowl Beam', v3(BX - RD + 0.6, 3.45, BZ), v3(BX + RD - 0.6, 3.45, BZ), 0.1, 'coasterRust');
      }
      // the full pipe: a concrete tube 4.2 m inside, 9 m long, on cradles; flown through end to end. Two of them stacked (owner,
      // 2026-12-01: "double stack … the big pipe, too"), the upper one on concrete saddles on the lower
      {
        const FX = -27,
          RI2 = 2.1,
          RO2 = RI2 + 0.2;
        for (const [FY, name] of [
          [2.3, 'Full Pipe'],
          [2.3 + 2 * RO2 + 0.05, 'Upper Full Pipe']
        ]) {
          const fp = O(name, 'deco');
          for (let k = 0; k < 20; k++) {
            const th = ((k + 0.5) / 20) * 2 * PI,
              rr2 = RI2 + 0.1;
            box(
              fp,
              v3(FX + rr2 * Math.cos(th), FY + rr2 * Math.sin(th), 78.5),
              v3(rr2 * Math.sin(PI / 20) * 1.06, 0.1, 4.5),
              'skateConcrete',
              0,
              0,
              th - PI / 2,
              SK
            );
          }
          for (const z of [74.3, 82.7]) gapAt('Full Pipe', v3(FX, FY, z), v3(0, 0, 1), v3(1, 0, 0), 1.4, 1.4);
        }
        const cr = O('Full Pipe Cradles', 'deco');
        for (const z of [75, 82]) for (const s of [-1, 1]) box(cr, v3(FX + s * 1.6, 0.35, z), v3(0.45, 0.35, 0.4), 'concrete', 0, 0, 0, SK);
        // saddles between the two tubes, where they curve apart at x +-1.6
        const yLo = 2.3 + Math.sqrt(RO2 * RO2 - 1.6 * 1.6),
          yHi = 2.3 + 2 * RO2 + 0.05 - Math.sqrt(RO2 * RO2 - 1.6 * 1.6);
        for (const z of [75, 82])
          for (const s of [-1, 1])
            box(cr, v3(FX + s * 1.75, (yLo + yHi) / 2, z), v3(0.4, (yHi - yLo) / 2 + 0.1, 0.4), 'concrete', 0, 0, 0, SK);
      }
      // the street section under the shade frame: steel posts (poles), beams (over/unders), its four bays seen from above (gaps)
      {
        // two storeys (owner, 2026-12-01: "can you double stack this structure"): the posts run on up to a second frame of beams
        // 4.9 m above the first; unders of the upper beams count only from the lower frame up (obstacle.floor)
        for (const x of [4, 11, 18]) for (const z of [60, 68, 76]) polePost('Shade Post', x, z, 9.62, 'darkMetal', 0.12);
        for (const [y, fl, nm] of [
          [4.85, 0, 'Shade Beam'],
          [9.75, 5.3, 'Upper Shade Beam']
        ]) {
          for (const z of [60, 68, 76]) {
            const o = bar(nm, v3(3.8, y, z), v3(18.2, y, z), 0.1, 'darkMetal');
            if (fl) o.obstacle.floor = fl;
          }
          for (const x of [4, 11, 18]) {
            const o = bar(nm, v3(x, y + 0.22, 59.8), v3(x, y + 0.22, 76.2), 0.1, 'darkMetal');
            if (fl) o.obstacle.floor = fl;
          }
          for (const x of [7.5, 14.5])
            for (const z of [64, 72]) gapAt('Shade Frame Bay', v3(x, y + 0.11, z), v3(0, 1, 0), v3(1, 0, 0), 3.3, 3.75);
        }
        // a raised plaza, five steps down its west side with a handrail, a rail along its north edge
        const pz = O('Skate Plaza', 'deco');
        box(pz, v3(14.7, 0.6, 68), v3(2.7, 0.6, 6), 'skateConcrete', 0, 0, 0, SK);
        for (let k = 0; k < 5; k++) {
          const t = 1.0 - 0.2 * k;
          box(pz, v3(11.8 - 0.4 * k, t / 2, 64.5), v3(0.2, t / 2, 2), 'skateConcrete', 0, 0, 0, SK);
        }
        bar('Stair Handrail', v3(12.4, 2.1, 64.5), v3(10.0, 0.9, 64.5), 0.04, 'galv');
        const hr = O('Stair Handrail Posts', 'deco');
        for (const [x, y0, y1] of [
          [12.3, 1.2, 2.05],
          [11.0, 0.6, 1.4],
          [10.1, 0.2, 0.92]
        ])
          pipe(hr, v3(x, y0, 64.5), v3(x, y1, 64.5), 0.03, 'galv', SK);
        const pr = O('Plaza Rail', 'deco');
        pipe(pr, v3(12.6, 1.7, 74.45), v3(17.0, 1.7, 74.45), 0.04, 'galv');
        for (const x of [12.8, 16.8]) pipe(pr, v3(x, 0, 74.45), v3(x, 1.66, 74.45), 0.035, 'galv', SK);
        const fb = O('Flat Bar', 'deco');
        pipe(fb, v3(4.8, 0.45, 64.5), v3(9.2, 0.45, 64.5), 0.035, 'galv');
        for (const x of [5.2, 8.8]) pipe(fb, v3(x, 0, 64.5), v3(x, 0.42, 64.5), 0.03, 'galv', SK);
        const fx = O('Funbox', 'deco');
        box(fx, v3(6.5, 0.3, 72), v3(1.2, 0.3, 2), 'rampWood', 0, 0, 0, SK);
        for (const s of [-1, 1]) {
          const ang = Math.atan2(0.6, 1.6);
          box(fx, v3(6.5 + s * 2.0, 0.3, 72), v3(Math.hypot(1.6, 0.6) / 2, 0.04, 2), 'rampWood', 0, 0, -s * ang, SK);
        }
        pipe(fx, v3(5.3, 0.6, 70), v3(5.3, 0.6, 74), 0.03, 'galv', { noCollide: true });
      }
      // the wall along the south edge, painted both sides, a window through it
      {
        const wl = O('Skate Wall', 'deco'),
          WZ2 = 85.1,
          T = 0.13,
          art = (names, w) =>
            names.map((name, i) => ({
              name,
              x: (i + 0.5) / names.length + ra(-0.04, 0.04),
              y: ra(1.25, 1.5),
              h: Math.min(2.1, w / names.length - 0.4),
              rot: ra(-0.05, 0.05)
            }));
        box(wl, v3(-12.5, 1.4, WZ2), v3(7.5, 1.4, T), 'skateConcrete', 0, 0, 0, {
          noSurvey: true,
          graffiti: 'north',
          art: art(['rodfpv', 'byteme', 'mopenguinz', 'heyhey'], 15)
        });
        box(wl, v3(3.5, 1.4, WZ2), v3(6.5, 1.4, T), 'skateConcrete', 0, 0, 0, {
          noSurvey: true,
          graffiti: 'north',
          art: art(['alligatorman', 'byteme', 'clappy'], 13)
        });
        box(wl, v3(-4, 0.45, WZ2), v3(1, 0.45, T), 'skateConcrete', 0, 0, 0, NS);
        box(wl, v3(-4, 2.45, WZ2), v3(1, 0.35, T), 'skateConcrete', 0, 0, 0, NS);
        gapAt('Skate Wall Window', v3(-4, 1.5, WZ2), v3(0, 0, 1), v3(1, 0, 0), 0.9, 0.5);
        const sh2 = O('Skate Shack', 'building', { tall: 2.6 });
        box(sh2, v3(16, 1.3, 50), v3(2, 1.3, 1.5), 'shedGrey', 0, 0, 0, {
          graffiti: 'west',
          art: [{ name: 'ridgeripper', x: 0.5, y: 1.3, h: 1.6, rot: 0.04 }]
        });
        box(sh2, v3(16, 2.66, 50), v3(2.2, 0.06, 1.7), 'roofDark');
      }
      // lights (poles) and benches
      for (const [x, z] of [
        [-18, 50],
        [3, 57],
        [20, 82],
        [-38, 80],
        [-38, 52]
      ]) {
        polePost('Skate Light', x, z, 8, 'darkMetal', 0.13);
        const lh = O('Skate Light Head', 'deco');
        box(lh, v3(x, 8.05, z), v3(0.5, 0.1, 0.25), 'darkMetal', 0, 0, 0, { noCollide: true });
        box(lh, v3(x, 7.93, z), v3(0.42, 0.02, 0.18), 'bulbWarm', 0, 0, 0, { noCollide: true, glow: true });
      }
      // street lamps round the rest of the map (owner, 2026-12-01: "the map needs more street lamps"): each on clear ground (no
      // collider within 1.6 m up to 9 m, checked when placed), an arm out to a lamp head that glows (drawn light, no real light)
      for (const [x, z, ry] of [
        [-26, 16, 0],
        [-12, 16, 0],
        [2, 16, 0],
        [16, 16, 0],
        [-36, 24, PI / 2],
        [-36, 36, PI / 2],
        [33.2, 8, PI],
        [33.2, 22, PI],
        [40, 30, 0],
        [56.6, -7.4, 0],
        [79.5, -8, 0],
        [86, 46, PI],
        [64.7, 58.7, 0],
        [44, 56, 0],
        [4, 42, 0],
        [-8, 44, 0],
        [-28, 45, 0],
        [-46, -6, PI / 2],
        [-48, 18, PI / 2],
        [-52, 44, PI / 2],
        [24, 64, PI],
        [-40, 66, PI / 2]
      ]) {
        polePost('Street Lamp', x, z, 6.6, 'darkMetal', 0.08);
        const lh = O('Street Lamp Head', 'deco'),
          ax = Math.cos(ry),
          az = -Math.sin(ry),
          hx = x + ax * 1.1,
          hz = z + az * 1.1;
        pipe(lh, v3(x, 6.5, z), v3(hx, 6.62, hz), 0.035, 'darkMetal', { noCollide: true });
        box(lh, v3(hx, 6.6, hz), v3(0.32, 0.07, 0.18), 'darkMetal', ry, 0, 0, { noCollide: true });
        box(lh, v3(hx, 6.52, hz), v3(0.26, 0.015, 0.13), 'bulbWarm', ry, 0, 0, { noCollide: true, glow: true });
      }
      for (const [x, z, ry] of [
        [-17.5, 46.5, 0],
        [8.5, 46.5, 0],
        [-36.5, 66, PI / 2]
      ]) {
        const bn = O('Skate Bench', 'deco');
        box(bn, v3(x, 0.45, z), ry ? v3(0.25, 0.04, 1.0) : v3(1.0, 0.04, 0.25), 'oldWood');
        for (const s of [-1, 1])
          box(
            bn,
            ry ? v3(x, 0.21, z + s * 0.85) : v3(x + s * 0.85, 0.21, z),
            ry ? v3(0.22, 0.21, 0.04) : v3(0.04, 0.21, 0.22),
            'darkMetal',
            0,
            0,
            0,
            NS
          );
      }
      // the ground: dry grass through Hauntland, a gravel path from the yard to the gate, concrete for the skate park
      zones.push({ shape: 'zone', mat: 'dryGrass', c: v3(70, 0.004, 25), h: v3(26, 0, 36) });
      zones.push({ shape: 'zone', mat: 'gravel', c: v3(41.2, 0.0058, 28.5), h: v3(8.9, 0, 1.2) });
      zones.push({ shape: 'zone', mat: 'skateConcrete', c: v3(-9, 0.006, 65), h: v3(31, 0, 21) });
      zones.push({ shape: 'zone', mat: 'asphalt', c: v3(0, 0.0058, 40.9), h: v3(3, 0, 3.1) });
    }
    // ================= the slides count (owner, 2026-12-01: "the slides don't count as over under objects and gaps"): sloped, so the
    // Surveyor skips them. Added last, so every object above keeps its key. Each slide (a double one as one) gets over/unders along
    // it in pieces of about 1.3 m where it is 0.75 m up or more (its height there, rails 0.21 m over it), and a gap under it, flown
    // through sideways, where there is 0.55 m of air, split round any post under it.
    {
      const groups = new Map();
      for (const S of SLIDES) {
        if (!groups.has(S.o)) groups.set(S.o, []);
        groups.get(S.o).push(S);
      }
      for (const [o, L] of groups) {
        const S = L[0],
          ax = S.d[1] === 'x',
          sg = S.d[0] === '+' ? 1 : -1,
          segs = S.wavy
            ? [
                [0, 0.42, S.y, S.y * 0.5],
                [0.42, 0.62, S.y * 0.5, S.y * 0.42],
                [0.62, 1, S.y * 0.42, 0.22]
              ]
            : [[0, 1, S.y, 0.22]];
        const h = u => {
          const f = u / S.len;
          for (const [f0, f1, y0, y1] of segs) if (f <= f1 + 1e-9) return y0 + ((y1 - y0) * (f - f0)) / (f1 - f0);
          return 0.22;
        };
        const cr = L.map(q => (ax ? q.z : q.x)),
          lo = Math.min(...L.map((q, i) => cr[i] - q.hw)),
          hi = Math.max(...L.map((q, i) => cr[i] + q.hw)),
          mid = (lo + hi) / 2,
          half = (hi - lo) / 2,
          st = ax ? S.x : S.z,
          P = (u, y = 0) => (ax ? v3(st + sg * u, y, mid) : v3(mid, y, st + sg * u));
        const span = (ok, step = 0.05) => {
          const out = [];
          let a = null;
          for (let u = 0; u <= S.len + 1e-9; u += step) {
            if (ok(u)) {
              if (a === null) a = u;
            } else if (a !== null) {
              out.push([a, u - step]);
              a = null;
            }
          }
          if (a !== null) out.push([a, S.len]);
          return out;
        };
        // over/unders
        for (const [a, b] of span(u => h(u) >= 0.75)) {
          const n = Math.max(1, Math.round((b - a) / 1.3));
          for (let i = 0; i < n; i++) {
            const u0 = a + ((b - a) * i) / n,
              u1 = a + ((b - a) * (i + 1)) / n,
              y0 = Math.min(h(u0), h(u1)),
              y1 = Math.max(h(u0), h(u1));
            O(o.name, 'overunder', { obstacle: { a: P(u0), b: P(u1), under: y0 - 0.05, over: y1 + 0.25 } });
          }
        }
        // posts under it (vertical capsules of the slide's own object, not its foot)
        const posts = [];
        for (const p of o.prims || [])
          if (p.type === 'capsule' && Math.abs(p.a.x - p.b.x) < 0.01 && Math.abs(p.a.z - p.b.z) < 0.01) {
            const u = sg * ((ax ? p.a.x : p.a.z) - st),
              c = ax ? p.a.z : p.a.x;
            if (u > 0 && u < S.len && c > lo - 0.1 && c < hi + 0.1) posts.push(u);
          }
        for (const [a, b] of span(u => u >= 0.3 && h(u) - 0.03 >= 0.55 && !posts.some(q => Math.abs(q - u) < 0.12))) {
          if (b - a < 0.4) continue;
          const top = Math.min(h(a), h(b)) - 0.14,
            c = P((a + b) / 2, top / 2);
          O('Under the ' + o.name, 'gap', {
            gap: { c, n: ax ? v3(0, 0, 1) : v3(1, 0, 0), hu: (b - a) / 2, hv: top / 2 - 0.02, u: ax ? v3(1, 0, 0) : v3(0, 0, 1) }
          });
        }
        void half;
      }
    }
    return K.done({
      look: 'lofi',
      id: 'haunt',
      title: 'Koolaid School Haunt',
      theme: 'pnw',
      zones,
      spawn: { pos: v3(28, 0.03, 6.5), yaw: 0.9 },
      bounds: { x: [-66, 92], z: [-48, 88] }
    });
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
    moose: () => buildMoose(),
    school: () => buildSchool(),
    clappy: () => buildClappy(),
    warehouse: () => buildWarehouse(),
    ship: () => buildShip(),
    playground: () => addPlaygroundExtras(S.buildPlayground())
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

  // ================================================================ SHIP DRUGS
  // The pilot's brief: a gaudy 1980s cruise ship in a night-time police raid (Miami Vice, vaporwave, a fever dream). 1 unit = 1 m.
  // x runs aft (-48) to bow (+52), z across the ship (port -, the pier side; starboard +). Water is the ground (y 0); the
  // main deck (top of the hull) is y 6; the superstructure has three storeys: L1 6-9.7, L2 10-13.7, L3 14-17.7, roof 18.
  //  - Aft open deck: the raid perimeter (sawhorses, luggage carts, crime-scene tape at 1.2 m, contraband pallets with
  //    0.4 x 0.4 m tunnels); the Hold (L1, x -30..-8): seized cargo and more tunnels.
  //  - L2 west: the Breached Cabins: a wavy Memphis corridor, ten staterooms with doors blown to 0.45 m gaps, glassless
  //    mirror frames between rooms, balconies outside.
  //  - Roof west: the Lido Deck: the drained pool (deep end 4 m), the spiral slide tube (1.0 m inside), diving boards,
  //    lifeguard tower, DJ truss.
  //  - Middle: the Grand Atrium (x -8..12, three storeys): casino floor, balconies, sweeping stairs, the chandelier's tiered
  //    neon hoops (smallest 0.8 m inside), a 0.6 x 0.6 m backlit grid, a skylight roof with shattered panes.
  //  - Forward: the Starlight Lounge (double height) under shattered skylights, the bow deck; starboard lifeboats hang 0.5 m
  //    off the windows; on the pier: police cruisers, floodlights, sodium lamps, the gangway, and the port crane whose boom
  //    leans over the lounge for dives straight down through the skylights.
  function buildShip() {
    const { add, sub, mul, norm, cross } = S;
    const K = kit(),
      { O, box, pipe, ball, neon } = K,
      { bar } = parts(K),
      zones = [];
    const NS = { noSurvey: true },
      ND = { noCollide: true },
      GL = { noCollide: true, glow: true };
    // a wall along x (at z = fixed) or along z (at x = fixed) from u0 to u1, y0..y1, with rectangular holes {a, b, y0, y1}
    const wallH = (o, axis, fixed, u0, u1, y0, y1, t, holes, mat, opts = NS) => {
      const seg = (a, b, ya, yb) => {
        ya += 0.004;
        yb -= 0.004;
        if (b - a < 0.01 || yb - ya < 0.01) return;
        const cu = (a + b) / 2,
          cy = (ya + yb) / 2,
          hu = (b - a) / 2,
          hy = (yb - ya) / 2; // 4 mm short of the slabs they meet: no shared faces to flicker
        if (axis === 'x') box(o, v3(cu, cy, fixed), v3(hu, hy, t / 2), mat, 0, 0, 0, opts);
        else box(o, v3(fixed, cy, cu), v3(t / 2, hy, hu), mat, 0, 0, 0, opts);
      };
      const cuts = [...new Set([u0, u1, ...holes.flatMap(h => [h.a, h.b])])].filter(x => x >= u0 && x <= u1).sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const a = cuts[i],
          b = cuts[i + 1],
          m = (a + b) / 2,
          hs = holes.filter(h => h.a <= m && h.b >= m).sort((p, q) => p.y0 - q.y0);
        let y = y0;
        for (const h of hs) {
          seg(a, b, y, h.y0);
          y = Math.max(y, h.y1);
        }
        seg(a, b, y, y1);
      }
    };
    const gapO = (name, c, n, u, hu, hv) => O(name, 'gap', { gap: { c, n, u, hu, hv } });
    // a ring of capsules (a hoop) round centre c in the plane across normal n; R = centre line radius, r = tube radius
    const hoop = (o, c, n, R, r, segs, mat, opts = { glow: true, noSurvey: true }) => {
      const nn = norm(n),
        a = Math.abs(nn.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0),
        u = norm(cross(a, nn)),
        w = cross(nn, u);
      const P = k => {
        const t = (k / segs) * Math.PI * 2;
        return v3(
          c.x + (u.x * Math.cos(t) + w.x * Math.sin(t)) * R,
          c.y + (u.y * Math.cos(t) + w.y * Math.sin(t)) * R,
          c.z + (u.z * Math.cos(t) + w.z * Math.sin(t)) * R
        );
      };
      for (let k = 0; k < segs; k++) pipe(o, P(k), P(k + 1), r, mat, opts);
      return { u, w };
    };
    const rail = (o, a, b, y, posts = 1.2) => {
      pipe(o, v3(a.x, y, a.z), v3(b.x, y, b.z), 0.03, 'brass');
      const L = Math.hypot(b.x - a.x, b.z - a.z),
        n = Math.max(1, Math.round(L / posts));
      for (let i = 0; i <= n; i++) {
        const f = i / n;
        pipe(
          o,
          v3(a.x + (b.x - a.x) * f, y - 1.0, a.z + (b.z - a.z) * f),
          v3(a.x + (b.x - a.x) * f, y, a.z + (b.z - a.z) * f),
          0.018,
          'brass',
          NS
        );
      }
      neon(
        o,
        v3((a.x + b.x) / 2, y - 0.08, (a.z + b.z) / 2),
        v3(L / 2 + 0.01, 0.012, 0.012),
        o.railGlow || 'neonPink',
        -Math.atan2(b.z - a.z, b.x - a.x)
      );
    }; // a thin strip turned along the rail (an unturned box spanning dx x dz made big plates on the curved bow rail)
    const slope = (o, x0, y0, x1, y1, z, hw, mat) => {
      const L = Math.hypot(x1 - x0, y1 - y0),
        a = Math.atan2(y1 - y0, x1 - x0);
      box(o, v3((x0 + x1) / 2, (y0 + y1) / 2, z), v3(L / 2, 0.12, hw), mat, 0, 0, a);
    };
    const DECK = 6,
      L2 = 10,
      L3 = 14,
      ROOF = 18,
      T = 0.15;

    // ---------------------------------------------------------------- the harbour, the pier, the hull
    zones.push({ shape: 'zone', mat: 'deckWet', c: v3(0, 0.004, -19), h: v3(52, 0, 6.2) }); // wet sheen under the pier edge
    const pier = O('Pier', 'deco');
    box(pier, v3(0, 0.75, -19), v3(52, 0.75, 6), 'concrete');
    for (let x = -48; x <= 48; x += 6) {
      pipe(pier, v3(x, 1.5, -13.4), v3(x, 2.1, -13.4), 0.18, 'darkMetal');
      box(pier, v3(x + 3, 1.52, -13.2), v3(2.9, 0.02, 0.12), 'plasticYellow', 0, 0, 0, ND);
    }
    // the hull, after a real cruise ship's profile (owner's reference photo, 2026-11-18): straight-sided midships, a sharp
    // bow whose stem rakes forward as it rises, and a rounded stern. Built from thin slices that follow the outline (the
    // physics world is boxes and capsules), the stripes, windows, deck and rail following the curve.
    const HW = 11,
      BOW0 = 26,
      STERN0 = -44,
      STERN_L = 4.5,
      stemAt = y => 47 + 5 * Math.min(1, Math.max(0, y / DECK)); // the stem: 47 m at the waterline, 52 m at the deck
    const hw = (x, y) => {
      if (x >= BOW0) {
        const L = stemAt(y) - BOW0,
          u = (x - BOW0) / L;
        return u >= 1 ? 0 : HW * Math.pow(1 - u * u, 0.6);
      }
      if (x <= STERN0) {
        const u = (STERN0 - x) / STERN_L;
        return u >= 1 ? 0 : HW * Math.sqrt(1 - u * u);
      }
      return HW;
    };
    const hull = O('Hull', 'wall');
    box(hull, v3((STERN0 + BOW0) / 2, DECK / 2, 0), v3((BOW0 - STERN0) / 2, DECK / 2, HW), 'hullWhite');
    const DX = 0.8,
      BAND = 1;
    // what you hit: coarse slices (not drawn); what you see: a smooth skin of short plates turned along the outline, in
    // 40 cm bands, so the curve and the rake read smooth (owner: "a bit more smoothed out and less blocky")
    for (let x = BOW0; x < stemAt(DECK); x += DX)
      for (let y = 0; y < DECK - 1e-6; y += BAND) {
        const w = hw(x + DX / 2, y + BAND / 2);
        if (w > 0.05) box(hull, v3(x + DX / 2, y + BAND / 2, 0), v3(DX / 2 + 0.02, BAND / 2, w), 'hullWhite', 0, 0, 0, { noDraw: true });
      }
    for (let x = STERN0; x > STERN0 - STERN_L; x -= DX / 2) {
      const w = hw(x - DX / 4, 3);
      if (w > 0.05) box(hull, v3(x - DX / 4, DECK / 2, 0), v3(DX / 4 + 0.02, DECK / 2, w), 'hullWhite', 0, 0, 0, { noDraw: true });
    }
    {
      const SK = 0.4,
        skin = (y, hy, x0, x1, step) => {
          for (const s of [-1, 1])
            for (let x = x0; x < x1 - 1e-6; x += step) {
              const xb = Math.min(x1, x + step),
                wa = hw(x, y),
                wb = hw(xb, y),
                dz = (wb - wa) * s,
                L = Math.hypot(xb - x, dz);
              if (wa < 0.02 && wb < 0.02) continue;
              box(
                hull,
                v3((x + xb) / 2, y, s * ((wa + wb) / 2 - 0.05)),
                v3(L / 2 + 0.03, hy, 0.06),
                'hullWhite',
                -Math.atan2(dz, xb - x),
                0,
                0,
                ND
              );
            }
        };
      for (let y = SK / 2; y < DECK; y += SK) skin(y, SK / 2 + 0.005, BOW0 - 0.4, stemAt(y), 0.7);
      skin(DECK / 2, DECK / 2, STERN0 - STERN_L, STERN0 + 0.4, 0.45);
    }
    // the deck: one plank field midships, slices fore and aft
    box(hull, v3((STERN0 + BOW0) / 2, DECK + 0.01, 0), v3((BOW0 - STERN0) / 2, 0.01, HW), 'teakWet', 0, 0, 0, ND);
    for (let x = BOW0; x < stemAt(DECK); x += DX) {
      const w = hw(x + DX / 2, DECK) - 0.02;
      if (w > 0.05) box(hull, v3(x + DX / 2, DECK + 0.01, 0), v3(DX / 2, 0.01, w), 'teakWet', 0, 0, 0, ND);
    }
    for (let x = STERN0; x > STERN0 - STERN_L; x -= DX / 2) {
      const w = hw(x - DX / 4, DECK) - 0.02;
      if (w > 0.05) box(hull, v3(x - DX / 4, DECK + 0.01, 0), v3(DX / 4, 0.01, w), 'teakWet', 0, 0, 0, ND);
    }
    // a line along the hull side at height y, as short straight pieces turned to follow the curve
    const along = (y, x0, x1, step, fn) => {
      for (let x = x0; x < x1 - 1e-6; x += step) {
        const xa = x,
          xb = Math.min(x1, x + step),
          wa = hw(xa, y),
          wb = hw(xb, y);
        if (wa < 0.3 && wb < 0.3) continue;
        fn(xa, xb, wa, wb);
      }
    };
    const sideStrip = (y, hy, mat, opt, x0 = STERN0 - STERN_L, x1 = stemAt(y)) => {
      for (const s of [-1, 1])
        along(y, x0, x1, 1.0, (xa, xb, wa, wb) => {
          const dx = xb - xa,
            dz = (wb - wa) * s,
            L = Math.hypot(dx, dz),
            ry = -Math.atan2(dz, dx);
          box(
            hull,
            v3((xa + xb) / 2, y, s * ((wa + wb) / 2 + 0.02)),
            v3(L / 2 + (Math.abs(dz) > 1e-4 ? 0.01 : 0), hy, 0.02),
            mat,
            ry,
            0,
            0,
            opt
          );
        });
    }; // pieces on the straight sides butt end to end; only turned ones overlap a little to close the corner
    sideStrip(1.4, 0.45, 'hullNavy', ND);
    sideStrip(2.3, 0.06, 'neonCyan', GL);
    for (const s of [-1, 1])
      for (let x = -46; x <= 42; x += 2.2) {
        const w = hw(x, 4.2),
          w2 = hw(x + 0.3, 4.2);
        if (w < 1.5) continue;
        const ry = -Math.atan2((w2 - w) * s, 0.3);
        box(hull, v3(x, 4.2, s * (w + 0.03)), v3(0.22, 0.22, 0.02), 'windowLit', ry, 0, 0, GL);
      }
    // the deck rail: straight midships, round the bow and the stern
    const hrail = O('Deck Rail', 'overunder');
    hrail.railGlow = 'neonCyan';
    for (const s of [-1, 1]) rail(hrail, v3(STERN0, 0, s * (HW - 0.15)), v3(BOW0, 0, s * (HW - 0.15)), DECK + 1.05, 2.4);
    {
      const pts = [];
      for (let x = BOW0; x <= stemAt(DECK) - 0.6; x += 1.6) pts.push([x, hw(x, DECK) - 0.15]);
      pts.push([stemAt(DECK) - 0.6, 0]);
      for (const s of [-1, 1])
        for (let i = 1; i < pts.length; i++)
          rail(hrail, v3(pts[i - 1][0], 0, s * pts[i - 1][1]), v3(pts[i][0], 0, s * Math.max(0, pts[i][1])), DECK + 1.05, 2.4);
    }
    {
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const a = ((k / 8) * Math.PI) / 2,
          x = STERN0 - Math.sin(a) * (STERN_L - 0.35);
        pts.push([x, Math.max(0, hw(x, DECK) - 0.15)]);
      }
      for (const s of [-1, 1])
        for (let i = 1; i < pts.length; i++)
          rail(hrail, v3(pts[i - 1][0], 0, s * pts[i - 1][1]), v3(pts[i][0], 0, s * pts[i][1]), DECK + 1.05, 2.4);
    }
    // the gangway from the pier up to the main deck (port side), and its rails
    {
      const g = O('Gangway', 'deco');
      const x = -20,
        z0 = -13.2,
        z1 = -10.9,
        L = Math.hypot(z1 - z0, DECK - 1.5),
        a = Math.atan2(DECK - 1.5, z1 - z0);
      box(g, v3(x, (1.5 + DECK) / 2, (z0 + z1) / 2), v3(0.9, 0.06, L / 2), 'darkMetal', 0, -a, 0);
      for (const s of [-1, 1]) pipe(g, v3(x + s * 0.9, 2.5, z0), v3(x + s * 0.9, DECK + 1, z1), 0.03, 'brass', NS);
    }

    // ---------------------------------------------------------------- police raid on the pier
    const car = (x, z, ry, n) => {
      const o = O('Police Cruiser', 'deco'),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, y, w) => v3(x + u * c + w * s, 1.5 + y, z - u * s + w * c);
      box(o, P(0, 0.55, 0), v3(2.35, 0.32, 0.92), n % 2 ? 'carWhite' : 'carBlack', ry);
      box(o, P(-0.2, 1.08, 0), v3(1.25, 0.24, 0.84), 'carBlack', ry);
      box(o, P(-0.2, 1.36, -0.3), v3(0.18, 0.06, 0.32), 'policeRed', ry);
      box(o, P(-0.2, 1.36, 0.3), v3(0.18, 0.06, 0.32), 'policeBlue', ry);
      for (const u of [-1.5, 1.5])
        for (const w of [-0.95, 0.95]) pipe(o, P(u, 0.32, w * 0.85), P(u, 0.32, w * 1.05), 0.32, 'rubberBlack', NS);
      for (const w of [-1, 1])
        for (const u of [0.55, -0.6])
          box(o, P(u + 0.35, 0.72, w * 1.45), v3(0.55, 0.36, 0.03), n % 2 ? 'carWhite' : 'carBlack', ry + w * 1.05); // doors flung open
      return o;
    };
    [
      [-42, -20.5, 0.15],
      [-33, -21, -0.2],
      [-12, -20.8, 0.3],
      [-3, -21.2, -0.1],
      [8, -20.6, 0.25],
      [17, -21, -0.3],
      [27, -20.8, 0.1]
    ].forEach(([x, z, ry], i) => car(x, z, ry, i));
    for (const [x, z, col] of [
      [-38, -20.5, 'red'],
      [-8, -21, 'blue'],
      [12, -21, 'red'],
      [-25, -20.5, 'blue']
    ])
      O('Lightbar', 'deco', {
        light: v3(x, 3.4, z),
        lightColor: col === 'red' ? 0xff003c : 0x0088ff,
        lightPower: 45,
        lightRange: 22,
        strobe: col
      });
    // sodium dock lamps, tripod floodlights, evidence cones, tape round the cars
    for (const x of [-30, 0, 30]) {
      const l = O('Dock Lamp', 'pole', { light: v3(x, 8.2, -16), lightColor: 0xffa040, lightPower: 55, lightRange: 28 });
      pipe(l, v3(x, 1.5, -16), v3(x, 8.4, -16), 0.12, 'darkMetal');
      pipe(l, v3(x, 8.4, -16), v3(x, 8.4, -14.6), 0.06, 'darkMetal', NS);
      box(l, v3(x, 8.25, -14.6), v3(0.35, 0.12, 0.25), 'sodium', 0, 0, 0, GL);
    }
    const tripod = (x, y, z, aim) => {
      const o = O('Floodlight', 'deco');
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2;
        pipe(o, v3(x + Math.cos(a) * 0.7, y, z + Math.sin(a) * 0.7), v3(x, y + 2.6, z), 0.03, 'darkMetal', NS);
      }
      box(o, v3(x, y + 2.85, z), v3(0.45, 0.32, 0.18), 'darkMetal', aim);
      box(o, v3(x + Math.sin(aim) * 0.19, y + 2.85, z + Math.cos(aim) * 0.19), v3(0.4, 0.27, 0.01), 'uvChalk', aim, 0, 0, GL);
      return o;
    };
    tripod(-36, 1.5, -15.5, 0.2);
    tripod(4, 1.5, -15.5, -0.3);
    tripod(-44, DECK, 7, 2.2);
    tripod(-33, DECK, -7.5, 0.6);
    const cone = (x, y, z, n) => {
      const o = O('Evidence Cone', 'deco');
      pipe(o, v3(x, y, z), v3(x, y + 0.32, z), 0.14, 'coneOrange', { cone: true });
      box(o, v3(x, y + 0.04, z), v3(0.16, 0.04, 0.16), 'plasticYellow');
      return o;
    };
    [
      [-40, 1.5, -17.5],
      [-28, 1.5, -18],
      [-16, 1.5, -17],
      [0, 1.5, -17.6],
      [14, 1.5, -18],
      [-40, DECK, -3],
      [-35, DECK, 4.5],
      [-2, DECK, -4],
      [6, DECK, 3]
    ].forEach(([x, y, z], i) => cone(x, y, z, i + 1));
    const tape = (name, a, b, y) => {
      const o = O(name, 'overunder'),
        L = Math.hypot(b.x - a.x, b.z - a.z),
        ry = Math.atan2(-(b.z - a.z), b.x - a.x);
      box(o, v3((a.x + b.x) / 2, y, (a.z + b.z) / 2), v3(L / 2, 0.035, 0.004), 'tape', ry);
      for (const p of [a, b]) pipe(o, v3(p.x, y - 1.2 + (y - 1.2 < 2 ? 0 : 0), p.z), v3(p.x, y + 0.05, p.z), 0.03, 'darkMetal');
      o.obstacle = { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: y - 0.035, over: y + 0.035 };
      return o;
    };
    tape('Crime Scene Tape', v3(-46, 0, -14.2), v3(-20.5, 0, -14.2), 1.5 + 1.2);
    tape('Crime Scene Tape', v3(-19.5, 0, -14.2), v3(6, 0, -14.2), 1.5 + 1.2);

    // ---------------------------------------------------------------- aft deck: the raid perimeter and cargo
    zones.push({ shape: 'zone', mat: 'hazard', c: v3(-39, DECK + 0.02, 0), h: v3(0.3, 0, 9) });
    for (const x of [-46, -40, -34]) tape('Crime Scene Tape', v3(x, 0, -9.6), v3(x, 0, 9.6), DECK + 1.2); // exactly 1.2 m up: under it, Matty back over
    const sawhorse = (x, z, ry) => {
      const o = O('Sawhorse Barricade', 'overunder'),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, y, w) => v3(x + u * c + w * s, DECK + y, z - u * s + w * c);
      box(o, P(0, 1.0, 0), v3(1.2, 0.1, 0.03), 'hazard', ry);
      box(o, P(0, 0.55, 0), v3(1.1, 0.05, 0.02), 'sawhorse', ry, 0, 0, NS);
      for (const u of [-1.0, 1.0]) for (const w of [-0.3, 0.3]) pipe(o, P(u, 0, w), P(u, 0.95, 0), 0.025, 'sawhorse', NS);
      const e0 = P(-1.2, 0, 0),
        e1 = P(1.2, 0, 0);
      o.obstacle = { a: v3(e0.x, 0, e0.z), b: v3(e1.x, 0, e1.z), under: DECK + 0.9, over: DECK + 1.1 };
      return o;
    };
    for (const [x, z, ry] of [
      [-43, -6, 0.1],
      [-43, 0, -0.05],
      [-43, 6, 0.08],
      [-37, -3.5, 0.15],
      [-37, 3.5, -0.1],
      [-31.5, -7, 0],
      [-31.5, 7, 0]
    ])
      sawhorse(x, z, Math.PI / 2 + ry);
    const cart = (x, y, z, ry) => {
      const o = O('Luggage Cart', 'overunder'),
        c = Math.cos(ry),
        s = Math.sin(ry),
        P = (u, yy, w) => v3(x + u * c + w * s, y + yy, z - u * s + w * c);
      box(o, P(0, 0.3, 0), v3(0.8, 0.04, 0.45), 'brass', ry);
      for (const u of [-0.75, 0.75]) for (const w of [-0.4, 0.4]) pipe(o, P(u, 0.3, w), P(u, 1.75, w), 0.025, 'brass', NS);
      pipe(o, P(-0.75, 1.75, 0), P(0.75, 1.75, 0), 0.03, 'brass');
      pipe(o, P(-0.75, 1.75, -0.4), P(-0.75, 1.75, 0.4), 0.025, 'brass', NS);
      pipe(o, P(0.75, 1.75, -0.4), P(0.75, 1.75, 0.4), 0.025, 'brass', NS);
      for (const u of [-0.6, 0.6]) pipe(o, P(u, 0.1, -0.45), P(u, 0.1, 0.45), 0.09, 'rubberBlack', NS);
      box(o, P(0.2, 0.55, 0), v3(0.35, 0.22, 0.28), 'lifeboat', ry + 0.2);
      return o;
    };
    cart(-45, DECK, -2.5, 0.3);
    cart(-40.5, DECK, 7.5, -0.5);
    cart(-35, DECK, -8, 1.2);
    cart(-28, DECK + 0, -10.1 + 0.3, 0);
    // contraband pallets with a 0.4 x 0.4 m tunnel through each (x-ways): line them up and thread them
    const pallet = (x, z, y, tiers, ry = 0) => {
      const o = O('Contraband Pallet', 'deco'),
        along = Math.abs(Math.sin(ry)) > 0.7;
      for (let k = 0; k < tiers; k++) {
        const b = y + k * 1.0,
          H = (cx, cy, cz, hx, hy, hz, m) =>
            box(o, along ? v3(x + cz, cy, z + cx) : v3(x + cx, cy, z + cz), along ? v3(hz, hy, hx) : v3(hx, hy, hz), m);
        H(0, b + 0.075, 0, 0.6, 0.075, 0.6, 'oldWood');
        H(0, b + 0.35, -0.4, 0.6, 0.2, 0.2, 'contraband');
        H(0, b + 0.35, 0.4, 0.6, 0.2, 0.2, 'contraband');
        H(0, b + 0.775, 0, 0.6, 0.225, 0.6, 'contraband');
        gapO('Pallet Tunnel', v3(x, b + 0.35, z), along ? v3(0, 0, 1) : v3(1, 0, 0), along ? v3(1, 0, 0) : v3(0, 0, 1), 0.14, 0.14);
      }
      return o;
    };
    for (const [x, z, t] of [
      [-46.5, 4, 1],
      [-44.3, 4, 2],
      [-42.1, 4, 1],
      [-46.5, -5, 2],
      [-44.3, -5, 1],
      [-42.1, -5, 1]
    ])
      pallet(x, z, DECK, t);

    // ---------------------------------------------------------------- the superstructure shell (west x -30..-8, atrium -8..12, forward 12..34)
    const SX0 = -30,
      SX1 = 34,
      ZW = 9,
      shell = O('Superstructure', 'wall'),
      WT = 0.2;
    // aft wall (x -30): L1 cargo door 6 x 3, L2 corridor window 2.4 x 2.4, L3 closed
    wallH(
      shell,
      'z',
      SX0,
      -ZW,
      ZW,
      DECK,
      ROOF,
      WT,
      [
        { a: -3, b: 3, y0: DECK, y1: DECK + 3 },
        { a: -1.2, b: 1.2, y0: L2, y1: L2 + 2.4 }
      ],
      'hullWhite'
    );
    gapO('Cargo Door', v3(SX0, DECK + 1.5, 0), v3(1, 0, 0), v3(0, 0, 1), 2.92, 1.42);
    gapO('Corridor Window', v3(SX0, L2 + 1.2, 0), v3(1, 0, 0), v3(0, 0, 1), 1.04, 1.12);
    // the forward wall (x 34): the bow opening into the Starlight Lounge, 4 x 4 m
    wallH(shell, 'z', SX1, -ZW, ZW, DECK, L3, WT, [{ a: -2, b: 2, y0: DECK, y1: DECK + 4 }], 'hullWhite');
    gapO('Bow Doors', v3(SX1, DECK + 2, 0), v3(1, 0, 0), v3(0, 0, 1), 1.92, 1.92);
    // floors and roofs
    const slab = (name, x0, x1, z0, z1, y, mat = 'hullWhite', kind = 'deco') => {
      const o = O(name, kind);
      box(o, v3((x0 + x1) / 2, y - T, (z0 + z1) / 2), v3((x1 - x0) / 2, T, (z1 - z0) / 2), mat, 0, 0, 0, NS);
      return o;
    };
    slab('Hold Ceiling', SX0, -8, -ZW, ZW, L2);
    slab('Cabin Deck Ceiling', SX0, -8, -ZW, ZW, L3);
    // roof over the west section with the pool cut out of it (pool x -27..-13, z -5..5)
    slab('Lido Deck', SX0, -27, -ZW, ZW, ROOF, 'teakWet');
    slab('Lido Deck', -13, -8, -ZW, ZW, ROOF, 'teakWet');
    slab('Lido Deck', -27, -13, -ZW, -5, ROOF, 'teakWet');
    slab('Lido Deck', -27, -13, 5, ZW, ROOF, 'teakWet');
    // west outer walls: L1 hold (port door), L2 cabins (balcony doors, built with the cabins), L3 closed
    for (const s of [-1, 1]) {
      wallH(shell, 'x', s * ZW, SX0, -8, DECK, L2 - 0.3, WT, s < 0 ? [{ a: -21, b: -19, y0: DECK, y1: DECK + 2.5 }] : [], 'hullWhite');
      wallH(shell, 'x', s * ZW, SX0, -8, L3 - 0.3, ROOF, WT, [], 'hullWhite');
      box(shell, v3(-19, L3 + 1.5, s * (ZW + 0.11)), v3(11, 0.05, 0.01), 'neonMagenta', 0, 0, 0, GL);
    }
    gapO('Hold Side Door', v3(-20, DECK + 1.25, -ZW), v3(0, 0, 1), v3(1, 0, 0), 0.92, 1.17);

    // ---------------------------------------------------------------- the Hold (L1 west): seized cargo, lines of tunnels
    {
      const hold = O('Hold Floor', 'deco');
      box(hold, v3(-19, DECK + 0.026, 0), v3(11, 0.01, ZW), 'deckWet', 0, 0, 0, ND); /* above the teak, not in it (they flickered) */
    }
    for (const z of [-6, -3, 3, 6])
      for (const x of [-27, -24.6, -22.2, -15, -12.6, -10.2]) pallet(x, z, DECK, Math.abs(x + z) % 3 < 1 ? 2 : 1);
    cart(-18.5, DECK, -7.4, 0.2);
    cart(-19.5, DECK, 7.2, -0.3);
    O('Hold Lamp', 'deco', { light: v3(-19, L2 - 0.6, 0), lightColor: 0xffa040, lightPower: 30, lightRange: 18 });

    // ---------------------------------------------------------------- L2 west: the Breached Cabins
    {
      const cor = O('Cabin Corridor', 'wall'),
        CW = 1.2,
        Y0 = L2,
        Y1 = L3 - 0.3,
        x0 = SX0,
        x1 = -8,
        n = 5,
        CL = (x1 - x0) / n;
      box(cor, v3((x0 + x1) / 2, L2 + 0.01, 0), v3((x1 - x0) / 2, 0.01, CW), 'carpet', 0, 0, 0, ND); // loud carpet
      for (const s of [-1, 1]) {
        // the corridor wall, drawn wavy (short panels nudged on a sine), with a doorway into each cabin
        for (let i = 0; i < n; i++) {
          const cx = x0 + CL * (i + 0.5),
            dA = cx - 0.45,
            dB = cx + 0.45;
          for (let u = x0 + CL * i; u < x0 + CL * (i + 1) - 1e-6; u += 1.1) {
            const a = u,
              b = Math.min(u + 1.1, x0 + CL * (i + 1)),
              z = s * (CW + 0.06 + 0.05 * Math.sin(a * 2.3 + s));
            const pieces =
              b <= dA || a >= dB
                ? [[a, b]]
                : [
                    [a, Math.min(b, dA)],
                    [Math.max(a, dB), b]
                  ];
            for (const [p0, p1] of pieces)
              if (p1 - p0 > 0.01)
                box(
                  cor,
                  v3((p0 + p1) / 2, (Y0 + Y1) / 2, z),
                  v3((p1 - p0) / 2, (Y1 - Y0) / 2, 0.06),
                  s < 0 ? 'memphis' : 'memphisPink',
                  0,
                  0,
                  0,
                  NS
                );
            if (a < dB && b > dA && a <= cx && b > cx)
              box(
                cor,
                v3(cx, (Y0 + 2.1 + Y1) / 2, s * (CW + 0.06)),
                v3(0.45, (Y1 - Y0 - 2.1) / 2, 0.06),
                s < 0 ? 'memphis' : 'memphisPink',
                0,
                0,
                0,
                NS
              );
          } // once per doorway
          // the door, blown half off its hinges: a 0.45 m leaf hanging at an angle, 0.45 m clear beside it
          const dr = O('Breached Door', 'deco');
          box(
            dr,
            v3(dA + 0.2 + 0.03, Y0 + 1.0, s * (CW + 0.06) + s * 0.07),
            v3(0.2, 0.98, 0.025),
            'doorWood',
            s * 0.28
          ); /* leaf edge ~1 cm short of the centre: 0.46 m clear */
          box(dr, v3(cx + 0.2, Y0 + 0.12, s * (CW + 1.3)), v3(0.42, 0.04, 0.9), 'doorWood', 0.4, 0, 0.12); // the other leaf, on the floor inside
          gapO('Breached Doorway', v3(dB - 0.23, Y0 + 1.05, s * (CW + 0.06)), v3(0, 0, 1), v3(1, 0, 0), 0.16, 0.95);
        }
        // walls between cabins, each with a glassless mirror frame (0.8 x 0.6 m) to fly through to the next room
        for (let i = 1; i < n; i++) {
          const x = x0 + CL * i,
            zm = s * 5;
          wallH(
            cor,
            'z',
            x,
            s < 0 ? -ZW : CW + 0.1,
            s < 0 ? -(CW + 0.1) : ZW,
            Y0,
            Y1,
            0.12,
            [{ a: zm - 0.4, b: zm + 0.4, y0: Y0 + 1.3, y1: Y0 + 1.9 }],
            'memphis'
          );
          for (const [dz, dy, hz, hy] of [
            [0, 0.33, 0.47, 0.035],
            [0, -0.33, 0.47, 0.035],
            [0.44, 0, 0.035, 0.33],
            [-0.44, 0, 0.035, 0.33]
          ])
            box(cor, v3(x, Y0 + 1.6 + dy, zm + dz), v3(0.08, hy, hz), 'mirrorFrame', 0, 0, 0, ND);
          gapO('Mirror Frame', v3(x, Y0 + 1.6, zm), v3(1, 0, 0), v3(0, 0, 1), 0.34, 0.24);
        }
        // the outer wall: a balcony door in every cabin, balconies with brass rails outside
        const holes = [];
        for (let i = 0; i < n; i++) {
          const cx = x0 + CL * (i + 0.5);
          holes.push({ a: cx - 0.5, b: cx + 0.5, y0: Y0, y1: Y0 + 2.1 });
          gapO('Balcony Door', v3(cx, Y0 + 1.06, s * ZW), v3(0, 0, 1), v3(1, 0, 0), 0.44, 0.97);
        }
        wallH(shell, 'x', s * ZW, x0, x1, Y0, Y1, WT, holes, 'hullWhite');
        const bal = O('Cabin Balcony', 'deco');
        box(bal, v3((x0 + x1) / 2, L2 - 0.12, s * (ZW + 0.8)), v3((x1 - x0) / 2, 0.12, 0.8), 'teakWet');
        const br = O('Balcony Rail', 'overunder');
        br.railGlow = 'neonCyan';
        rail(br, v3(x0, 0, s * (ZW + 1.55)), v3(x1, 0, s * (ZW + 1.55)), L2 + 1.05, 1.1);
        for (let i = 1; i < n; i++) box(bal, v3(x0 + CL * i, L2 + 0.55, s * (ZW + 0.8)), v3(0.03, 0.55, 0.75), 'glassBlock');
        // inside each cabin: a bed, an overturned lamp, chalk outlines and spilled powder glowing under UV
        for (let i = 0; i < n; i++) {
          const cx = x0 + CL * (i + 0.5),
            cz = s * 6.5,
            c2 = O('Stateroom', 'deco');
          box(c2, v3(cx - 0.9, L2 + 0.3, cz), v3(0.95, 0.3, 1.0), 'memphisPink');
          box(c2, v3(cx + 0.9, L2 + 0.012, s * 3.6), v3(0.5, 0.004, 0.22), 'uvChalk', 0.7, 0, 0, GL);
          ball(c2, v3(cx + 1.3, L2 + 0.02, s * 4.5), 0.25, 'uvChalk', { noCollide: true, glow: true });
        }
      }
      // the corridor's UV: chalk outlines of bodies on the carpet, evidence tags
      for (const x of [-26, -17.5, -11]) {
        box(cor, v3(x, L2 + 0.025, 0.1), v3(0.6, 0.004, 0.25), 'uvChalk', 0.4, 0, 0, GL);
        box(cor, v3(x + 0.8, L2 + 0.03, -0.5), v3(0.08, 0.02, 0.05), 'plasticYellow', 0, 0, 0, ND);
      }
      O('Corridor Light', 'deco', { light: v3(-19, L3 - 0.8, 0), lightColor: 0xff4fd0, lightPower: 18, lightRange: 14 });
    }

    // ---------------------------------------------------------------- roof west: the Lido Deck and the empty pool
    {
      const pool = O('Empty Pool', 'deco'),
        PX0 = -27,
        PX1 = -13,
        PZ = 5,
        PB = L3; // deep end floor at y 14 (4 m deep), shallow end ramps up to 16.8
      const PT = ROOF - 0.003; // 3 mm inside the deck's edges and under its top: no shared faces
      for (const s of [-1, 1])
        box(pool, v3((PX0 + PX1) / 2, (PB + PT) / 2, s * (PZ + 0.097)), v3((PX1 - PX0) / 2 - 0.003, (PT - PB) / 2, 0.1), 'poolTile');
      for (const x of [PX0 - 0.097, PX1 + 0.097]) box(pool, v3(x, (PB + PT) / 2, 0), v3(0.1, (PT - PB) / 2, PZ - 0.003), 'poolTile');
      box(pool, v3(-20, PB + 0.01, 0), v3(7, 0.01, PZ), 'poolTile', 0, 0, 0, ND);
      slope(pool, PX0, 16.8, -19, PB + 0.2, 0, PZ, 'poolTile');
      for (const s of [-1, 1]) box(pool, v3(-20, PB + 0.5, s * (PZ - 0.01)), v3(7, 0.03, 0.01), 'neonCyan', 0, 0, 0, GL);
      box(pool, v3(-16, PB + 0.012, 1.2), v3(0.7, 0.004, 0.3), 'uvChalk', -0.5, 0, 0, GL);
    }
    O('Pool Glow', 'deco', { light: v3(-17, 16.5, 0), lightColor: 0x55f6ff, lightPower: 25, lightRange: 16 });
    // diving boards at the deep end (1 m and 3 m), the lifeguard tower, the DJ truss
    {
      const d = O('Diving Platform', 'overunder');
      pipe(d, v3(-11.5, ROOF, -2.5), v3(-11.5, ROOF + 3.1, -2.5), 0.22, 'concrete');
      box(d, v3(-13.4, ROOF + 1.0, -2.5), v3(2.2, 0.06, 0.3), 'brass');
      box(d, v3(-13.9, ROOF + 3.0, -2.5), v3(2.7, 0.08, 0.35), 'hullWhite');
      d.obstacle = { a: v3(-15.6, 0, -2.5), b: v3(-11.2, 0, -2.5), under: ROOF + 0.94, over: ROOF + 1.06 };
    }
    {
      const lg = O('Lifeguard Tower', 'overunder');
      for (const [dx, dz] of [
        [-0.6, -0.5],
        [0.6, -0.5],
        [-0.6, 0.5],
        [0.6, 0.5]
      ])
        pipe(lg, v3(-20 + dx * 1.3, ROOF, -7.4 + dz * 1.3), v3(-20 + dx, ROOF + 2.4, -7.4 + dz), 0.05, 'hullWhite', NS);
      box(lg, v3(-20, ROOF + 2.45, -7.4), v3(0.7, 0.05, 0.6), 'lifeboat');
      box(lg, v3(-20, ROOF + 2.9, -7.9), v3(0.7, 0.4, 0.05), 'lifeboat');
      box(lg, v3(-20, ROOF + 3.6, -7.4), v3(0.8, 0.04, 0.7), 'neonMagenta', 0, 0, 0, { glow: true });
      lg.obstacle = { a: v3(-20.7, 0, -7.4), b: v3(-19.3, 0, -7.4), under: ROOF + 2.4, over: ROOF + 2.5 };
    }
    {
      const dj = O('DJ Truss', 'overunder'),
        y1 = ROOF + 4;
      for (const x of [-25, -18])
        for (const [dx, dz] of [
          [-0.2, -0.2],
          [0.2, -0.2],
          [-0.2, 0.2],
          [0.2, 0.2]
        ])
          pipe(dj, v3(x + dx, ROOF, 7.2 + dz), v3(x + dx, y1, 7.2 + dz), 0.025, 'galv', NS);
      for (const dy of [0, 0.4])
        for (const dz of [-0.2, 0.2])
          pipe(dj, v3(-25, y1 - dy, 7.2 + dz), v3(-18, y1 - dy, 7.2 + dz), 0.03, 'galv', dy || dz < 0 ? NS : {});
      for (let x = -24.5; x < -18; x += 0.7) pipe(dj, v3(x, y1, 7.0), v3(x + 0.35, y1 - 0.4, 7.4), 0.015, 'galv', NS);
      box(dj, v3(-21.5, ROOF + 0.55, 7.2), v3(1.4, 0.5, 0.45), 'carBlack');
      box(dj, v3(-21.5, ROOF + 1.07, 7.2), v3(1.3, 0.02, 0.4), 'neonLime', 0, 0, 0, GL);
      dj.obstacle = { a: v3(-25, 0, 7.2), b: v3(-18, 0, 7.2), under: y1 - 0.43, over: y1 + 0.03 };
    }
    for (const [x, z] of [
      [-28.5, -7],
      [-28.5, -3],
      [-28.5, 3],
      [-11.5, 6.5]
    ]) {
      const ch = O('Sun Lounger', 'deco');
      box(ch, v3(x, ROOF + 0.3, z), v3(0.35, 0.05, 0.95), 'neonPink');
      box(ch, v3(x, ROOF + 0.15, z), v3(0.3, 0.15, 0.9), 'hullWhite');
    }
    // the spiral waterslide: a translucent neon tube, 1.0 m inside (hoops 0.55 m to the centre line, 0.05 thick), from the
    // tower (y 25) round two turns, then straight down into the deep end. Fly it straight through.
    {
      const tw = O('Slide Tower', 'deco'),
        TX = -10.5,
        TZ = 6.2,
        TOP = 25;
      for (const [dx, dz] of [
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1]
      ])
        pipe(tw, v3(TX + dx, ROOF, TZ + dz), v3(TX + dx, TOP, TZ + dz), 0.08, 'neonCyan', { glow: true });
      box(tw, v3(TX, TOP - 0.1, TZ), v3(1.2, 0.1, 1.2), 'teakWet');
      for (let y = ROOF + 0.5; y < TOP; y += 0.6) pipe(tw, v3(TX + 1.05, y, TZ - 0.5), v3(TX + 1.05, y, TZ + 0.5), 0.02, 'brass', NS);
      const sl = O('Spiral Slide', 'deco'),
        R = 2.6,
        cx = TX,
        cz = TZ,
        turns = 2,
        yTop = TOP - 0.4,
        yBot = 20.2,
        L = turns * Math.PI * 2,
        pts = [];
      for (let t = 0; t <= L + 1e-6; t += 0.32)
        pts.push(v3(cx + Math.cos(t + Math.PI) * R, yTop - ((yTop - yBot) * t) / L, cz + Math.sin(t + Math.PI) * R));
      const last = pts[pts.length - 1],
        end = v3(-15.5, PB_END(), 1.8);
      for (let f = 0.12; f <= 1.0001; f += 0.12)
        pts.push(v3(last.x + (end.x - last.x) * f, last.y + (end.y - last.y) * f, last.z + (end.z - last.z) * f));
      function PB_END() {
        return 15.0;
      }
      pts.forEach((p, i) => {
        const q = pts[Math.min(pts.length - 1, i + 1)],
          pr = pts[Math.max(0, i - 1)],
          n = norm(sub(q, pr));
        if (i % 2 === 0) hoop(sl, p, n, 0.55, 0.05, 10, 'neonPink');
        if (i < pts.length - 1) pipe(sl, p, q, 0.6, 'slideTube', { noCollide: true, alpha: true });
        if (i === 1 || i === Math.floor(pts.length / 2) || i === pts.length - 2) {
          const u = norm(cross(Math.abs(n.y) < 0.9 ? v3(0, 1, 0) : v3(1, 0, 0), n));
          gapO('Slide Tube', p, n, u, 0.3, 0.3);
        }
      });
    }

    // ---------------------------------------------------------------- the Grand Atrium (x -8..12): casino floor, balconies, chandelier, grid
    {
      const AX0 = -8,
        AX1 = 12,
        BW = 1.6,
        at = O('Atrium Walls', 'wall');
      // west wall (to the hold, the corridor and the pool): L1 doorway 2.5 x 3, L2 corridor end 2.4 x 2.6
      wallH(
        at,
        'z',
        AX0,
        -ZW,
        ZW,
        DECK,
        ROOF,
        WT,
        [
          { a: -1.25, b: 1.25, y0: DECK, y1: DECK + 3 },
          { a: -1.2, b: 1.2, y0: L2, y1: L2 + 2.6 }
        ],
        'hullWhite'
      );
      gapO('Hold Doorway', v3(AX0, DECK + 1.5, 0), v3(1, 0, 0), v3(0, 0, 1), 1.17, 1.42);
      // east wall (to the lounge): L1 arch 3 x 3, L2 window onto the lounge 6 x 3
      wallH(
        at,
        'z',
        AX1,
        -ZW,
        ZW,
        DECK,
        ROOF,
        WT,
        [
          { a: -1.5, b: 1.5, y0: DECK, y1: DECK + 3 },
          { a: -3, b: 3, y0: L2, y1: L2 + 3 }
        ],
        'hullWhite'
      );
      gapO('Lounge Arch', v3(AX1, DECK + 1.5, 0), v3(1, 0, 0), v3(0, 0, 1), 1.42, 1.42);
      gapO('Lounge Window', v3(AX1, L2 + 1.5, 0), v3(1, 0, 0), v3(0, 0, 1), 2.92, 1.42);
      // side walls: port has a 3 m door to the deck walk on L1; both have lit window bands (the lifeboats hang off starboard)
      for (const s of [-1, 1]) {
        wallH(at, 'x', s * ZW, AX0, AX1, DECK, ROOF, WT, s < 0 ? [{ a: -2, b: 1, y0: DECK, y1: DECK + 3 }] : [], 'hullWhite');
        for (const y of [L2 + 1.9, L3 + 1.9])
          box(at, v3((AX0 + AX1) / 2, y, s * (ZW + 0.11)), v3(9.5, 0.3, 0.01), 'windowLit', 0, 0, 0, GL);
      }
      gapO('Casino Door', v3(-0.5, DECK + 1.5, -ZW), v3(0, 0, 1), v3(1, 0, 0), 1.42, 1.42);
      // the casino floor: checkerboard dance floor, overturned poker tables, chips and cash, slot machines, glass blocks
      const cas = O('Casino Floor', 'deco');
      box(cas, v3(2, DECK + 0.028, 0), v3(5, 0.006, 5), 'checker', 0, 0, 0, ND);
      for (const [x, z, a] of [
        [-4.5, -4, 1.2],
        [-3.5, 4, 1.35],
        [7.5, -5.5, 1.1],
        [8, 5.2, 1.3]
      ]) {
        const pt = O('Overturned Poker Table', 'deco');
        box(pt, v3(x, DECK + 0.75, z), v3(0.9, 0.05, 0.75), 'feltGreen', 0.4, a, 0);
        pipe(pt, v3(x - 0.3, DECK, z + 0.5), v3(x - 0.3, DECK + 0.5, z + 0.9), 0.06, 'brass', NS);
        for (let k = 0; k < 9; k++)
          box(
            pt,
            v3(x + Math.sin(k * 2.4) * (0.6 + k * 0.1), DECK + 0.042, z + Math.cos(k * 2.4) * (0.5 + k * 0.08)),
            v3(0.05, 0.008, k % 3 ? 0.05 : 0.09),
            k % 3 ? ['neonPink', 'neonCyan', 'neonYellow'][k % 3] : 'feltGreen',
            k,
            0,
            0,
            ND
          );
      }
      for (let x = -6; x <= 10; x += 1.6)
        for (const s of [-1, 1]) {
          if (s < 0 && x > -3 && x < 2) continue;
          const sm = O('Slot Machine', 'deco');
          box(sm, v3(x, DECK + 0.8, s * (ZW - 0.45)), v3(0.4, 0.8, 0.35), 'carBlack');
          box(
            sm,
            v3(x, DECK + 1.15, s * (ZW - 0.8)),
            v3(0.3, 0.2, 0.01),
            ['neonMagenta', 'neonLime', 'neonCyan'][Math.round(x) % 3 < 0 ? 0 : Math.round(x) % 3],
            0,
            0,
            0,
            GL
          );
        }
      for (const z of [-6, 6]) {
        const gb = O('Glass Block Partition', 'overunder');
        box(gb, v3(-2, DECK + 0.6, z), v3(1.8, 0.6, 0.08), 'glassBlock');
        gb.obstacle = { a: v3(-3.8, 0, z), b: v3(-0.2, 0, z), under: DECK, over: DECK + 1.2 };
      }
      // balconies all round at L2 and L3 (1.6 m), brass and neon rails on the inner edge
      for (const y of [L2, L3]) {
        const bl = O(y === L2 ? 'Atrium Balcony L2' : 'Atrium Balcony L3', 'deco');
        bl.railGlow = y === L2 ? 'neonCyan' : 'neonPink';
        box(bl, v3((AX0 + AX1) / 2, y - 0.15, ZW - BW / 2), v3((AX1 - AX0) / 2, 0.15, BW / 2), 'carpet');
        box(bl, v3((AX0 + AX1) / 2, y - 0.15, -ZW + BW / 2), v3((AX1 - AX0) / 2, 0.15, BW / 2), 'carpet');
        box(bl, v3(AX0 + BW / 2, y - 0.15, 0), v3(BW / 2, 0.15, ZW - BW), 'carpet');
        box(bl, v3(AX1 - BW / 2, y - 0.15, 0), v3(BW / 2, 0.15, ZW - BW), 'carpet');
        const IX0 = AX0 + BW,
          IX1 = AX1 - BW,
          IZ = ZW - BW;
        rail(bl, v3(IX0, 0, IZ), v3(IX1, 0, IZ), y + 1.05);
        rail(bl, v3(IX0, 0, -IZ), v3(IX1, 0, -IZ), y + 1.05);
        rail(bl, v3(IX0, 0, -IZ), v3(IX0, 0, y === L2 ? -1.4 : IZ), y + 1.05);
        if (y === L2) rail(bl, v3(IX0, 0, 1.4), v3(IX0, 0, IZ), y + 1.05);
        rail(bl, v3(IX1, 0, -IZ), v3(IX1, 0, IZ), y + 1.05);
      }
      // sweeping stairs up the side walls, casino floor to the L2 balconies
      // the sweeping stairs climb along each side from the casino floor and land flush on the west balcony (owner: they
      // ended in mid-air beside it); the slab's top meets the floor at the bottom and the balcony's top at L2
      for (const s of [-1, 1]) {
        const st = O('Grand Staircase', 'deco'),
          z = s * (ZW - BW - 0.8),
          x0 = 0.6,
          x1 = AX0 + BW - 0.25,
          rise = (L2 - DECK) / (x0 - x1),
          cx = 0.12 / Math.cos(Math.atan(rise));
        slope(st, x0 + 0.2, DECK - cx - 0.2 * rise, x1, L2 - cx, z, 0.75, 'carpet');
        for (const dz of [-0.75, 0.75]) pipe(st, v3(x0, DECK + 0.95, z + dz), v3(AX0 + BW, L2 + 0.95, z + dz), 0.03, 'brass', NS);
      }
      // the ceiling grid: 0.66 m openings, backlit neon bars, centred in the atrium in line with the L3 balcony rail (owner,
      // 2026-11-18), hung from the skylight frame; an open square in the middle lets the chandelier hang through it, so
      // the hoop dive stays clear. Its openings are four strips round that square (flying through the square isn't a
      // grid pass).
      {
        const gr = O('Ceiling Grid', 'deco'),
          N = 16,
          H = 4,
          P = 0.66,
          GY = L3 + 1.05,
          cx = (AX0 + AX1) / 2,
          gx0 = cx - (N * P) / 2,
          gz0 = (-N * P) / 2,
          G = { glow: true, noSurvey: true };
        const inHole = k => k > H && k < N - H;
        for (let k = 0; k <= N; k++) {
          const z = gz0 + k * P,
            x = gx0 + k * P;
          for (const [a, b] of inHole(k)
            ? [
                [0, H],
                [N - H, N]
              ]
            : [[0, N]]) {
            box(gr, v3(gx0 + ((a + b) * P) / 2, GY, z), v3(((b - a) * P) / 2 + 0.03, 0.03, 0.03), 'neonCyan', 0, 0, 0, G);
            box(gr, v3(x, GY, gz0 + ((a + b) * P) / 2), v3(0.03, 0.03, ((b - a) * P) / 2 + 0.03), 'neonCyan', 0, 0, 0, G);
          }
        }
        for (const dx of [0, N])
          for (const dz of [0, N])
            pipe(gr, v3(gx0 + dx * P, GY, gz0 + dz * P), v3(gx0 + dx * P, ROOF - 0.3, gz0 + dz * P), 0.025, 'brass', NS);
        const strip = (i0, i1, k0, k1) =>
          (gapO(
            'Ceiling Grid',
            v3(gx0 + ((i0 + i1) * P) / 2, GY, gz0 + ((k0 + k1) * P) / 2),
            v3(0, 1, 0),
            v3(1, 0, 0),
            ((i1 - i0) * P) / 2 - 0.05,
            ((k1 - k0) * P) / 2 - 0.05
          ).gap.cells = P);
        strip(0, N, 0, H);
        strip(0, N, N - H, N);
        strip(0, H, H, N - H);
        strip(N - H, N, H, N - H);
      }
      // the chandelier: three tiered neon hoops hung on chains from the skylight frame, centres clear all the way down:
      // dive straight through all three; the smallest is 0.8 m inside. The whole thing is an over/under for powerloops.
      {
        const ch = O('Neon Chandelier', 'overunder'),
          C = v3(2, 0, 0),
          tiers = [
            [2.1, 15.3, 'neonPink', 0.06],
            [1.3, 14.2, 'neonCyan', 0.05],
            [0.45, 13.1, 'neonLime', 0.05]
          ];
        for (const [R, y, m, r] of tiers) {
          hoop(ch, v3(C.x, y, C.z), v3(0, 1, 0), R, r, R > 1 ? 24 : 14, m);
          gapO('Chandelier Hoop', v3(C.x, y, C.z), v3(0, 1, 0), v3(1, 0, 0), (R - r - 0.06) / Math.SQRT2, (R - r - 0.06) / Math.SQRT2);
        }
        for (let k = 0; k < 4; k++) {
          const a = (k / 4) * Math.PI * 2 + 0.4,
            A = (R, y) => v3(C.x + Math.cos(a) * R, y, C.z + Math.sin(a) * R);
          pipe(ch, A(2.1, 15.3), A(3.4, ROOF - 0.35), 0.015, 'brass', NS);
          pipe(ch, A(1.3, 14.2), A(2.1, 15.3), 0.012, 'brass', NS);
          pipe(ch, A(0.45, 13.1), A(1.3, 14.2), 0.012, 'brass', NS);
          for (const [R, y] of [
            [2.1, 15.3],
            [1.3, 14.2]
          ])
            ball(ch, A(R, y - 0.25), 0.09, k % 2 ? 'neonPurple' : 'neonMagenta', { glow: true });
        }
        ch.round = { c: v3(C.x, 0, C.z), r: 2.2, under: 13.05, over: 15.36 };
        ch.obstacle = { a: v3(C.x - 2.2, 0, C.z), b: v3(C.x + 2.2, 0, C.z), under: 13.05, over: 15.36 };
      }
      O('Chandelier Light', 'deco', { light: v3(2, 12, 0), lightColor: 0xff4fd0, lightPower: 40, lightRange: 24 });
      // the skylight roof: a frame of beams with glass panes, four panes shattered (dive in from the roof)
      {
        const sk = O('Atrium Skylight', 'deco'),
          xs = [AX0, -3, 2, 7, AX1],
          zs = [-ZW, -4.5, 0, 4.5, ZW],
          broken = new Set(['1,1', '2,2', '1,2', '3,0']);
        for (const x of xs) box(sk, v3(x, ROOF - 0.144, 0), v3(0.12, 0.15, ZW - 0.004), 'brass');
        for (const z of zs) box(sk, v3((AX0 + AX1) / 2, ROOF - 0.147, z), v3((AX1 - AX0) / 2 - 0.004, 0.15, 0.12), 'brass'); // a few mm proud of the roof, the cross bars just under the long ones
        for (let i = 0; i < 4; i++)
          for (let j = 0; j < 4; j++) {
            const cx = (xs[i] + xs[i + 1]) / 2,
              cz = (zs[j] + zs[j + 1]) / 2,
              hx = (xs[i + 1] - xs[i]) / 2 - 0.12,
              hz = (zs[j + 1] - zs[j]) / 2 - 0.12;
            if (broken.has(i + ',' + j)) {
              gapO('Shattered Skylight', v3(cx, ROOF - 0.15, cz), v3(0, 1, 0), v3(1, 0, 0), hx - 0.1, hz - 0.1);
              for (let k = 0; k < 4; k++)
                box(
                  sk,
                  v3(cx + (k % 2 ? 1 : -1) * (hx - 0.12), ROOF - 0.2, cz + (k < 2 ? 1 : -1) * (hz - 0.1)),
                  v3(0.25, 0.01, 0.1),
                  'glassBlock',
                  k,
                  0.3,
                  0,
                  ND
                );
            } else box(sk, v3(cx, ROOF - 0.15, cz), v3(hx, 0.02, hz), 'glassBlock', 0, 0, 0, NS);
          }
      }
    }

    // ---------------------------------------------------------------- forward: the Starlight Lounge, double height, shattered skylights
    {
      const lo = O('Starlight Lounge', 'wall'),
        LX0 = 12,
        LX1 = SX1;
      for (const s of [-1, 1]) {
        wallH(lo, 'x', s * ZW, LX0, LX1, DECK, L3, WT, [], 'hullWhite');
        for (const y of [DECK + 2, L2 + 1.5])
          box(lo, v3((LX0 + LX1) / 2, y, s * (ZW + 0.11)), v3(10.5, 0.3, 0.01), 'windowLit', 0, 0, 0, GL);
      }
      // roof (y 14) with two shattered skylights under the crane's boom (2.5 x 2.5 m)
      const rf = O('Sun Deck', 'deco'),
        holes = [
          [18.75, 21.25],
          [26.75, 29.25]
        ];
      box(rf, v3(15.375, L3 - T, 0), v3(3.375, T, ZW), 'teakWet', 0, 0, 0, NS);
      box(rf, v3(24, L3 - T, 0), v3(2.75, T, ZW), 'teakWet', 0, 0, 0, NS);
      box(rf, v3(31.625, L3 - T, 0), v3(2.375, T, ZW), 'teakWet', 0, 0, 0, NS);
      for (const [a, b] of holes) {
        for (const s of [-1, 1])
          box(rf, v3((a + b) / 2, L3 - T, (s * (ZW + 1.25)) / 2), v3((b - a) / 2, T, (ZW - 1.25) / 2), 'teakWet', 0, 0, 0, NS);
        gapO('Shattered Skylight', v3((a + b) / 2, L3 - T, 0), v3(0, 1, 0), v3(1, 0, 0), 1.15, 1.15);
        for (let k = 0; k < 6; k++)
          box(
            rf,
            v3(a + 0.15 + (k % 3) * 1.05, L3 - 0.05, (k < 3 ? -1 : 1) * 1.15),
            v3(0.22, 0.01, 0.08),
            'glassBlock',
            k * 0.7,
            0.4,
            0,
            ND
          );
      }
      rail(rf, v3(LX0, 0, -ZW + 0.2), v3(LX1, 0, -ZW + 0.2), L3 + 1.05, 2.2);
      rail(rf, v3(LX0, 0, ZW - 0.2), v3(LX1, 0, ZW - 0.2), L3 + 1.05, 2.2);
      box(lo, v3(23, DECK + 0.028, 0), v3(4.5, 0.006, 4.5), 'checker', 0, 0, 0, ND);
      const bar2 = O('Lounge Bar', 'overunder');
      box(bar2, v3(31.5, DECK + 0.55, 0), v3(0.4, 0.55, 5), 'glassBlock');
      box(bar2, v3(31.5, DECK + 1.12, 0), v3(0.5, 0.03, 5.1), 'brass');
      bar2.obstacle = { a: v3(31.5, 0, -5), b: v3(31.5, 0, 5), under: DECK, over: DECK + 1.15 };
      const mb = O('Mirror Ball', 'overunder');
      pipe(mb, v3(23, L3 - 0.3, -4), v3(23, 11.9, -4), 0.01, 'galv', NS);
      ball(mb, v3(23, 11.4, -4), 0.55, 'chrome');
      mb.round = { c: v3(23, 0, -4), r: 0.6, under: 10.85, over: 11.95 };
      mb.obstacle = { a: v3(22.4, 0, -4), b: v3(23.6, 0, -4), under: 10.85, over: 11.95 };
      for (const z of [-5.5, 5.5]) {
        const gb = O('Glass Block Partition', 'overunder');
        box(gb, v3(17, DECK + 0.75, z), v3(2, 0.75, 0.08), 'glassBlock');
        gb.obstacle = { a: v3(15, 0, z), b: v3(19, 0, z), under: DECK, over: DECK + 1.5 };
      }
      for (const z of [-8.7, 8.7]) box(lo, v3(23, L2 + 2.6, z), v3(10.5, 0.04, 0.04), z < 0 ? 'neonMagenta' : 'neonCyan', 0, 0, 0, GL);
      O('Lounge Light', 'deco', { light: v3(24, 11.5, 0), lightColor: 0x55f6ff, lightPower: 32, lightRange: 20 });
    }
    // the bow deck: winches, a mast to orbit, navigation lights
    {
      const bw = O('Anchor Winch', 'overunder');
      for (const s of [-1, 1]) {
        box(bw, v3(42, DECK + 0.5, s * 3), v3(0.9, 0.5, 0.6), 'craneYellow');
        pipe(bw, v3(42, DECK + 0.6, s * 3 - 0.8), v3(42, DECK + 0.6, s * 3 + 0.8), 0.25, 'darkMetal', NS);
      }
    }
    {
      const m = O('Bow Mast', 'pole');
      pipe(m, v3(46, DECK, 0), v3(46, DECK + 12, 0), 0.14, 'hullWhite');
      pipe(m, v3(46, DECK + 9, -1.4), v3(46, DECK + 9, 1.4), 0.05, 'hullWhite', NS);
      ball(m, v3(46, DECK + 12.2, 0), 0.18, 'neonLime', { noCollide: true, glow: true });
      for (const s of [-1, 1]) ball(m, v3(46, DECK + 9, s * 1.45), 0.12, s < 0 ? 'policeRed' : 'neonLime', { noCollide: true, glow: true });
    }

    // ---------------------------------------------------------------- starboard lifeboats, 0.5 m off the windows
    for (const x0 of [-3, 5.5, 17.5, 26.5]) {
      const lb = O('Lifeboat', 'overunder'),
        y0 = L2 + 1.0,
        bz = ZW + WT / 2 + 0.5 + 0.95; // inner side 0.5 m from the wall's face
      box(lb, v3(x0, y0 + 0.5, bz), v3(2.9, 0.5, 0.95), 'lifeboat');
      box(lb, v3(x0, y0 + 1.15, bz), v3(2.3, 0.18, 0.8), 'hullWhite');
      box(lb, v3(x0, y0 + 0.02, bz), v3(2.6, 0.04, 0.6), 'hullNavy');
      for (const s of [-1, 1]) {
        const px = x0 + s * 3.3;
        pipe(lb, v3(px, DECK, ZW + 1.6), v3(px, y0 + 2.5, ZW + 1.6), 0.09, 'hullWhite');
        pipe(lb, v3(px, y0 + 2.5, ZW + 1.6), v3(px, y0 + 2.5, bz), 0.07, 'hullWhite', NS);
        pipe(lb, v3(px, y0 + 2.5, bz), v3(x0 + s * 2.6, y0 + 1.3, bz), 0.012, 'galv', ND);
      }
      lb.obstacle = { a: v3(x0 - 2.9, 0, bz), b: v3(x0 + 2.9, 0, bz), under: y0, over: y0 + 1.33 };
      gapO('Lifeboat Squeeze', v3(x0, y0 + 0.66, ZW + WT / 2 + 0.25), v3(1, 0, 0), v3(0, 0, 1), 0.19, 0.6);
    }

    // ---------------------------------------------------------------- the port crane on the pier, its boom leaning over the bow
    {
      const cr = O('Port Crane', 'pole'),
        BX = 40,
        BZ = -20,
        top = 30;
      for (const [dx, dz] of [
        [-2.2, -2.2],
        [2.2, -2.2],
        [-2.2, 2.2],
        [2.2, 2.2]
      ])
        pipe(cr, v3(BX + dx, 1.5, BZ + dz), v3(BX + dx * 0.55, top, BZ + dz * 0.55), 0.22, 'craneYellow');
      for (let y = 4; y < top; y += 4)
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
        ]) {
          const k = 2.2 - ((0.45 * 2.2 * (y - 1.5)) / (top - 1.5)) * 1.0;
          pipe(
            cr,
            v3(BX + a[0] * k, y, BZ + a[1] * k),
            v3(BX + b[0] * k, y + 4 > top ? top : y + 2, BZ + b[1] * k),
            0.06,
            'craneYellow',
            NS
          );
        }
      box(cr, v3(BX, top + 1.6, BZ), v3(3, 1.6, 2.6), 'craneYellow');
      box(cr, v3(BX + 3.05, top + 1.9, BZ), v3(0.02, 0.6, 1.8), 'windowLit', 0, 0, 0, GL);
      // the boom: two chords and lacing, from the cab out over the lounge's skylights, its tip at (28, 22.5, 1)
      const b0 = v3(BX - 1, top + 2.6, BZ + 1),
        b1 = v3(26, 23.2, 1.2),
        side = norm(cross(sub(b1, b0), v3(0, 1, 0)));
      const bm = O('Crane Boom', 'overunder');
      for (const s of [-1, 1]) pipe(bm, add(b0, mul(side, s * 0.7)), add(b1, mul(side, s * 0.45)), 0.14, 'craneYellow');
      for (let f = 0; f < 1; f += 0.06) {
        const p = add(b0, mul(sub(b1, b0), f)),
          q = add(b0, mul(sub(b1, b0), f + 0.06));
        pipe(bm, add(p, mul(side, -0.6)), add(q, mul(side, 0.6)), 0.04, 'craneYellow', NS);
      }
      bm.obstacle = { a: v3(b0.x, 0, b0.z), b: v3(b1.x, 0, b1.z), under: b1.y - 0.2, over: b1.y + 0.2 };
      const hk = O('Crane Hook', 'deco');
      pipe(hk, b1, v3(b1.x, 17.2, b1.z), 0.02, 'galv');
      box(hk, v3(b1.x, 16.7, b1.z), v3(0.35, 0.45, 0.25), 'hazard');
    }

    // ---------------------------------------------------------------- the main deck walks along both sides; a sign
    {
      const sg = O('Ship Drugs Sign', 'deco');
      box(sg, v3(-8, ROOF + 1.6, 0), v3(0.1, 1.4, 5.5), 'carBlack');
      for (const [dz, m] of [
        [-4, 'neonMagenta'],
        [-1.3, 'neonCyan'],
        [1.3, 'neonLime'],
        [4, 'neonPurple']
      ])
        box(sg, v3(-7.88, ROOF + 1.6, dz), v3(0.02, 1.1, 1.0), m, 0, 0, 0, GL);
    }

    return K.done({
      id: 'ship',
      title: 'Vessel Night Cruise',
      theme: 'vice',
      zones,
      spawn: { pos: v3(-23, 1.53, -17.5), yaw: Math.PI },
      bounds: { x: [-56, 58], z: [-28, 16] }
    });
  }

  // =============================================================== The Murderdome
  // A blood-and-rust whoop pit in the ruins of an old sports dome (the pilot's brief, 2026-11-18; Spider Sugar FPV and the
  // Dirtbag FPV club's spirit). One continuous circuit inside the dome, clockwise from the south: 1 Blood Oath (the start:
  // a bus-chassis gantry, a skull flag, a dusty straight between burning barrels), 2 Scrap Canyon (a narrow corridor of
  // containers and crushed cars, rebar gates, low ceilings, hanging candy chains), 3 War Rig Climb (a ramp up a semi-truck
  // skeleton, through the cab and its steering-wheel ring, off the roof onto sand), 4 Dirtbag Lounge (couches, a couch
  // tunnel, a pool table, a pinball machine, fridges, bandana flags), 5 the Murder Dome proper (a banked dirt bowl, gates
  // hung on chains from a ring truss, the Altar with its fire and the Spider Sugar sign), 6 the Chain-Link Labyrinth (a
  // maze of soft chain-link), 7 the Pit (a hole in a raised deck into a red-lit room with tire rings and a swinging-tire
  // gauntlet), 8 Witness Me (the finish straight to two exhaust stacks). The roof is caved in over the south and the middle:
  // the low dusk sun comes through it. x east, z south. Surfaces: chain-link and foam junk are soft (duct bounce), rebar and
  // car frames hard, oil slicks slippery, sand dead. Two dust devils shove you round (world.fields, kind 'swirl').
  // Not in (the physics world is static): swaying gates, destructible props, confetti, kill-cams, the dirtbag radio.
  function buildMurderdome() {
    const K = kit(),
      { O, box, pipe, ball, disc } = K,
      { frame } = parts(K),
      zones = [],
      fields = [];
    let seed = 6669;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const SOFT = { e: 0.45, f: 0.3 },
      HARD = { e: 0.12, f: 0.9, crash: 5 },
      SLICK = { e: 0.1, f: 0.04 },
      SAND = { e: 0.03, f: 1.1 },
      PLATE = { e: 0.55, f: 0.4 };
    const surf = (o, S0, from = 0) => {
      for (let i = from; i < o.prims.length; i++) o.prims[i].surf = S0;
      return o;
    };
    const sign = (o, c, w, h, ry, mat, both = true) => {
      const sb = makeBox(c, v3(w / 2, h / 2, 0.035), ry);
      sb.leaf = true;
      o.prims.push(sb);
      o.vis.push({ shape: 'sign', c, w, h, ry, mat, glow: true }); // solid: a sign is a panel, not a hologram (owner: "you should not be able to fly through the spider sugar sign")
      if (both)
        o.vis.push({
          shape: 'sign',
          c: v3(c.x - Math.sin(ry) * 0.02, c.y, c.z - Math.cos(ry) * 0.02),
          w,
          h,
          ry: ry + Math.PI,
          mat,
          glow: true
        });
    };
    const lamp = (name, at, col, pw, rg) => O(name, 'deco', { light: at, lightColor: col, lightPower: pw, lightRange: rg });
    const barrel = (x, z, lit, y = 0, name = 'Burning Barrel') => {
      const o = O(name, 'deco');
      pipe(o, v3(x, y, z), v3(x, y + 0.9, z), 0.29, 'rustRed');
      pipe(o, v3(x, y + 0.88, z), v3(x, y + 1.55, z), 0.24, 'fire', { noCollide: true, glow: true, cone: true });
      pipe(o, v3(x, y + 0.88, z), v3(x, y + 1.25, z), 0.14, 'fireCore', { noCollide: true, glow: true, cone: true });
      if (lit) lamp('Barrel Fire', v3(x, y + 1.8, z), 0xff8a30, 5, 11);
      return o;
    };
    const ring = (name, c, r, n, rp, mat, S0) => {
      const o = O(name, 'overunder'),
        N = 14,
        nx = n.x,
        nz = n.z,
        ux = -nz,
        uz = nx; // a round gate standing up, its axis n (horizontal)
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * Math.PI * 2,
          a1 = ((i + 1) / N) * Math.PI * 2,
          P = a => v3(c.x + ux * Math.cos(a) * r, c.y + Math.sin(a) * r, c.z + uz * Math.cos(a) * r);
        pipe(o, P(a0), P(a1), rp, mat);
      }
      if (S0) surf(o, S0);
      const q = (r - rp - 0.05) * 0.62;
      O(name + ' opening', 'gap', { gap: { c, n: v3(nx, 0, nz), hu: q, hv: q, u: v3(ux, 0, uz) } });
      return o;
    };
    const RW = 44,
      HW = 7,
      ribY = r => HW + 17 * Math.sqrt(Math.max(0, 1 - (r / RW) ** 2));

    // ---- the dome: a broken outer wall, ribs (snapped over the south half), roof panels left only over the north
    {
      const N = 32;
      for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * Math.PI * 2,
          gap = i % 11 === 5,
          low = i % 7 === 3;
        if (gap) continue;
        const h = low ? 3.6 : HW,
          ch = (Math.PI * RW) / N + 0.15,
          o = O('Dome Wall', 'wall', { wallNormal: v3(-Math.cos(a), 0, -Math.sin(a)) });
        box(o, v3(Math.cos(a) * (RW + 0.4), h / 2, Math.sin(a) * (RW + 0.4)), v3(ch, h / 2, 0.4), 'crackedConcrete', -a - Math.PI / 2);
      }
    }
    for (let k = 0; k < 16; k++) {
      const a = ((k + 0.5) / 16) * Math.PI * 2,
        south = Math.sin(a) > -0.15,
        r1 = south ? 27 + 4 * rnd() : 17,
        o = O('Dome Rib', 'deco');
      let pr = RW;
      for (let r = RW - 6; r >= r1 - 0.01; r -= 6) {
        pipe(o, v3(Math.cos(a) * pr, ribY(pr), Math.sin(a) * pr), v3(Math.cos(a) * r, ribY(r), Math.sin(a) * r), 0.32, 'rustRed', {
          noSurvey: true
        });
        pr = r;
      }
      // over/unders along the rib (owner: "these large things that stuck out wouldn't count"): every metre of it no steeper than
      // ~40° (the ends by the wall stand nearly upright), at the rib's height there (it is drawn in 6 m chords of the curve, so
      // the heights follow the chords); unders only count up to 3 m below it, so low flying across the floor never does.
      const nSeg = Math.floor((RW - r1 + 0.01) / 6),
        rEnd = RW - 6 * nSeg,
        chordY = r => {
          const k = Math.min(nSeg - 1, Math.floor((RW - r) / 6)),
            ra = RW - 6 * k;
          return ribY(ra) + ((ribY(ra - 6) - ribY(ra)) * (ra - r)) / 6;
        };
      for (let r = RW - 4; r - 1 >= rEnd - 0.01; r -= 1) {
        const ya = chordY(r),
          yb = chordY(r - 1);
        if (Math.abs(ya - yb) > 0.85) continue;
        O('Dome Rib', 'overunder', {
          obstacle: {
            a: v3(Math.cos(a) * r, 0, Math.sin(a) * r),
            b: v3(Math.cos(a) * (r - 1), 0, Math.sin(a) * (r - 1)),
            under: Math.min(ya, yb) - 0.32,
            over: Math.max(ya, yb) + 0.32,
            floor: Math.min(ya, yb) - 3.3
          }
        });
      }
    }
    {
      const o = O('Dome Roof', 'deco'),
        bands = [
          [RW, 34],
          [34, 25],
          [25, 17.5]
        ];
      for (let k = 0; k < 16; k++) {
        const a = ((k + 1) / 16) * Math.PI * 2;
        if (Math.sin(a) > -0.3) continue;
        for (const [ro, ri] of bands) {
          if (rnd() < 0.22) continue;
          const rm = (ro + ri) / 2,
            yo = ribY(ro),
            yi = ribY(ri),
            L = Math.hypot(ro - ri, yi - yo) / 2,
            wt = (Math.PI * rm) / 16 + 0.05;
          box(
            o,
            v3(Math.cos(a) * rm, (yo + yi) / 2, Math.sin(a) * rm),
            v3(wt, 0.1, L),
            'rustRed',
            Math.PI / 2 - a,
            Math.atan2(yi - yo, ro - ri),
            0,
            { noSurvey: true }
          );
        }
      }
    }
    // searchlights on the ground throwing beams up through the caved-in roof into the dusk (owner, 2026-11-18): the base is
    // solid, the drum, lens and beam are drawn and swept by worldview.js (duskBackdrop / duskTick: world.searchlights)
    const searchlights = [];
    [
      [-2, 39.5, 0.3, 64],
      [13, 39, -0.5, 70],
      [31, 21, -1.9, 66],
      [36, 4, -2.3, 72],
      [-9, 13, 2.6, 60],
      [-26, 54, 0.7, 58],
      [44, 46, -0.9, 62]
    ].forEach(([x, z, yaw, el], i) => {
      const o = O('Searchlight', 'deco');
      box(o, v3(x, 0.22, z), v3(0.42, 0.22, 0.42), 'rustRed');
      for (const s of [-1, 1]) box(o, v3(x + s * 0.36, 0.72, z), v3(0.05, 0.3, 0.12), 'scrap', yaw);
      searchlights.push({ at: v3(x, 0.95, z), yaw, el, sweep: 0.35 + (i % 3) * 0.12, speed: 0.12 + (i % 4) * 0.035, phase: i * 1.7 });
    });

    // ---- 1 Blood Oath: the bus-chassis gantry, the skull flag, the dusty straight between burning barrels (flown east)
    {
      const GX = -4,
        z0 = 29.4,
        z1 = 36.6,
        o = O('Blood Oath Gantry', 'overunder');
      for (const z of [z0 - 0.3, z1 + 0.3]) {
        pipe(o, v3(GX, 0, z), v3(GX, 3.2, z), 0.4, 'busYellow');
        pipe(o, v3(GX, 0, z), v3(GX, 0.14, z), 0.52, 'scrap', { noSurvey: true });
        pipe(o, v3(GX, 3.06, z), v3(GX, 3.2, z), 0.5, 'scrap', { noSurvey: true });
      } // round pillars with a base plate and a collar under the beam
      box(o, v3(GX, 3.42, 33), v3(0.6, 0.22, 4.25), 'busYellow');
      for (const dx of [-0.45, 0.45]) pipe(o, v3(GX + dx, 3.7, z0 - 0.3), v3(GX + dx, 3.7, z1 + 0.3), 0.07, 'rebar');
      for (let z = z0; z <= z1; z += 1.2) box(o, v3(GX, 3.9, z), v3(0.5, 0.1, 0.05), 'scrap'); // seat frames welded on top
      surf(o, HARD);
      o.obstacle = { a: v3(GX, 0, z0), b: v3(GX, 0, z1), under: 3.2, over: 3.64 };
      O('Blood Oath Gantry opening', 'gap', { gap: { c: v3(GX, 1.6, 33), n: v3(1, 0, 0), hu: 3.3, hv: 1.44, u: v3(0, 0, 1) } });
      const fl = O('Skull Flag', 'deco');
      fl.vis.push({ shape: 'sign', c: v3(GX + 0.62, 2.62, 33), w: 2.4, h: 1.2, ry: Math.PI / 2, mat: 'skullFlag' });
      for (const z of [31.85, 34.15]) pipe(fl, v3(GX + 0.6, 3.2, z), v3(GX + 0.63, 3.24, z), 0.015, 'rebar', { noCollide: true });
    } // the Dirtbag FPV flag, wired to the beam's face   // the Dirtbag FPV flag
    for (let x = -1; x <= 13; x += 3.5) for (const z of [28.6, 37.4]) barrel(x, z, z < 30 && (x === -1 || x === 9.5));
    zones.push({ shape: 'zone', mat: 'sand', c: v3(5, 0.006, 33), h: v3(10, 0, 4.5) });

    // ---- 2 Scrap Canyon: a hard left into a 4 m corridor (flown north), containers on the outside, crushed cars inside
    {
      const X0 = 22,
        X1 = 26,
        zs = [23.5, 17.3, 11.1, 4.9, -1.3, -7.5];
      for (const z of zs) {
        for (const lv of [0, 1]) {
          const o = O('Shipping Container', 'wall', { wallNormal: v3(-1, 0, 0) });
          box(o, v3(X1 + 1.25, 1.3 + lv * 2.62, z), v3(1.22, 1.3, 3.05), lv ? 'scrap' : 'rustRed');
        }
        if (Math.round(z) % 2) {
          const o = O('Shipping Container', 'wall', { wallNormal: v3(1, 0, 0) });
          box(o, v3(X0 - 1.25, 1.3, z), v3(1.22, 1.3, 3.05), 'scrap');
        } else {
          const o = O('Crushed Cars', 'wall', { wallNormal: v3(1, 0, 0) });
          for (let i = 0; i < 4; i++)
            box(
              o,
              v3(X0 - 1.1 + (rnd() - 0.5) * 0.2, 0.36 + i * 0.7, z + (rnd() - 0.5) * 0.6),
              v3(1.0, 0.34, 2.2),
              i % 2 ? 'carBlack' : 'rustRed',
              (rnd() - 0.5) * 0.15,
              0,
              (rnd() - 0.5) * 0.08
            );
          surf(o, HARD);
        }
      }
      [20, 11.6, 3.6, -4.4].forEach((z, i) => {
        const g = frame(`Rebar Gate ${i + 1}`, (X0 + X1) / 2, z, 3.0, i % 2 ? 1.5 : 2.1, 'x', 'rebar');
        surf(g, HARD);
        for (const s of [-1, 1])
          box(g, v3((X0 + X1) / 2 + s * 1.6, 0.9, z - 0.1), v3(0.16, 0.08, 0.01), 'plate', 0, 0, (rnd() - 0.5) * 0.3, { noCollide: true });
      }); // license plates
      for (const zc of [15.9, -0.2]) {
        const o = O('Canyon Low Ceiling', 'overunder');
        box(o, v3((X0 + X1) / 2, 1.42, zc), v3(2.05, 0.06, 1.0), 'plate');
      }
      for (const zb of [22, 8, -2.6]) {
        const o = O('Candy Chain Beam', 'deco');
        pipe(o, v3(X0 - 1.6, 3.7, zb), v3(X1 + 1.6, 3.7, zb), 0.08, 'rebar', { noSurvey: true });
        const c = O('Candy Chains', 'deco');
        for (let i = 0; i < 4; i++) {
          const x = X0 + 0.5 + i * 1.0,
            y0 = 1.7 + rnd() * 0.6,
            m = i % 2 ? 'candyPink' : 'candyYellow';
          pipe(c, v3(x, 3.62, zb), v3(x, y0, zb), 0.035, m, { noSurvey: true });
          if (i % 2 === 0) ball(c, v3(x, y0 - 0.25, zb), 0.25, i % 4 ? 'candyPink' : 'flamingo');
        }
        surf(c, SOFT);
      }
      const sg = O('Send It Sign', 'deco');
      sign(sg, v3(X1 + 0.02, 4.2, 9), 3.2, 0.8, -Math.PI / 2, 'signSendIt', false);
      lamp('Canyon Work Lamp', v3(24, 3.4, 15), 0xffc07a, 7, 12);
      lamp('Canyon Work Lamp', v3(24, 3.4, -1), 0xff9ad8, 6, 12);
      zones.push({ shape: 'zone', mat: 'plate', c: v3((X0 + X1) / 2, 0.006, 8), h: v3(2, 0, 17) });
    }

    // ---- 3 War Rig Climb (flown west along z = -24): a ramp up onto the trailer skeleton, through the cab and its steering
    // wheel, off the roof; a sand patch to land on (dead), scrap plates round it (they bounce you)
    {
      const Z = -24,
        o = O('War Rig Ramp', 'deco');
      box(o, v3(19.5, 0.7, Z), v3(1.2, 0.05, 2.65), 'plate', Math.PI / 2, -Math.atan2(1.4, 5), 0, { noSurvey: true });
      surf(o, PLATE);
      const tr = O('War Rig Trailer', 'overunder');
      for (const dz of [-0.9, 0.9]) box(tr, v3(13, 1.35, Z + dz), v3(4, 0.12, 0.12), 'rustRed');
      for (let x = 9.5; x <= 16.5; x += 1.75) box(tr, v3(x, 1.35, Z), v3(0.08, 0.08, 0.9), 'rustRed');
      surf(tr, HARD);
      tr.obstacle = { a: v3(13, 0, Z - 1), b: v3(13, 0, Z + 1), under: 1.23, over: 1.47 };
      const wh = O('War Rig Wheels', 'deco');
      for (const x of [15.5, 11, 7.8])
        for (const dz of [-1.05, 1.05]) pipe(wh, v3(x, 0.5, Z + dz - 0.17), v3(x, 0.5, Z + dz + 0.17), 0.5, 'tire');
      const cab = O('War Rig Cab', 'wall', { wallNormal: v3(-1, 0, 0) }),
        cx0 = 6.4,
        cx1 = 9,
        y0 = 0.9,
        y1 = 3.2,
        wz = 1.25,
        WY0 = 1.55,
        WY1 = 2.75,
        WW = 0.85;
      for (const s of [-1, 1])
        box(cab, v3((cx0 + cx1) / 2, (y0 + y1) / 2, Z + s * wz), v3((cx1 - cx0) / 2, (y1 - y0) / 2, 0.06), 'busYellow'); // doors / sides
      box(cab, v3((cx0 + cx1) / 2, y1, Z), v3((cx1 - cx0) / 2 + 0.05, 0.08, wz + 0.06), 'busYellow');
      box(cab, v3((cx0 + cx1) / 2, y0, Z), v3((cx1 - cx0) / 2, 0.08, wz), 'scrap');
      for (const x of [cx0, cx1]) {
        box(cab, v3(x, (y0 + WY0) / 2, Z), v3(0.06, (WY0 - y0) / 2, wz), 'busYellow');
        box(cab, v3(x, (WY1 + y1) / 2, Z), v3(0.06, (y1 - WY1) / 2, wz), 'busYellow');
        for (const s of [-1, 1])
          box(cab, v3(x, (WY0 + WY1) / 2, Z + s * (WW + (wz - WW) / 2)), v3(0.06, (WY1 - WY0) / 2, (wz - WW) / 2), 'busYellow');
        O('War Rig Cab window', 'gap', {
          gap: { c: v3(x, (WY0 + WY1) / 2, Z), n: v3(1, 0, 0), hu: WW - 0.07, hv: (WY1 - WY0) / 2 - 0.07, u: v3(0, 0, 1) }
        });
      }
      surf(cab, HARD);
      ring('Steering Wheel Gate', v3(7.7, 2.15, Z), 0.5, v3(1, 0, 0), 0.04, 'carBlack', HARD);
      {
        const sc = O('Steering Column', 'deco');
        pipe(sc, v3(7.7, 1.66, Z), v3(7.95, 0.98, Z), 0.045, 'carBlack', { noSurvey: true });
        surf(sc, HARD);
      }
      const land = O('Landing Sand', 'deco');
      box(land, v3(2.2, 0.012, Z), v3(2.6, 0.012, 2.6), 'sand');
      surf(land, SAND);
      const pl = O('Scrap Plates', 'deco');
      for (const [x, z] of [
        [-1.2, Z - 2.4],
        [-0.6, Z + 2.2],
        [5.6, Z + 2.8],
        [-1.6, Z]
      ])
        box(pl, v3(x, 0.015, z), v3(0.9, 0.015, 0.7), 'plate', rnd() * 3);
      surf(pl, PLATE);
      zones.push({ shape: 'zone', mat: 'dirt', c: v3(12, 0.006, Z), h: v3(12, 0, 4) });
    }

    // ---- 4 Dirtbag Lounge (north, under what is left of the roof): a high line over the furniture, a crawl line under it
    {
      const Z0 = -27,
        legs = (o, cx, cz, hx, hz, hgt, m) => {
          for (const [sx, sz] of [
            [-1, -1],
            [1, -1],
            [-1, 1],
            [1, 1]
          ])
            box(o, v3(cx + sx * (hx - 0.05), (hgt - 0.05) / 2, cz + sz * (hz - 0.05)), v3(0.04, (hgt - 0.05) / 2, 0.04), m);
        };
      const couch = (name, cx, cz, ry) => {
        const o = O(name, 'deco'),
          cs = Math.cos(ry),
          sn = Math.sin(ry),
          at = (dx, dz) => v3(cx + dx * cs + dz * sn, 0, cz - dx * sn + dz * cs);
        {
          const p = at(0, 0);
          box(o, v3(p.x, 0.24, p.z), v3(1.05, 0.24, 0.42), 'couchRot', ry);
        }
        {
          const p = at(0, 0.34);
          box(o, v3(p.x, 0.62, p.z), v3(1.05, 0.38, 0.1), 'couchRot', ry);
        }
        for (const s of [-1, 1]) {
          const p = at(s * 0.96, 0);
          box(o, v3(p.x, 0.36, p.z), v3(0.12, 0.36, 0.42), 'couchRot', ry);
        }
        return o;
      };
      couch('Broken Couch', 2, Z0 - 3, 0.3);
      couch('Broken Couch', -14, Z0 - 6.5, -0.4);
      // the couch tunnel: two couches back to back with a door laid across their tops (flown along x)
      couch('Couch Tunnel', -6.5, Z0 - 2.2, Math.PI);
      couch('Couch Tunnel', -6.5, Z0 - 3.6, 0);
      {
        const o = O('Couch Tunnel Roof', 'overunder');
        box(o, v3(-6.5, 1.04, Z0 - 2.9), v3(1.15, 0.03, 1.0), 'oldWood');
        O('Couch Tunnel opening', 'gap', { gap: { c: v3(-6.5, 0.55, Z0 - 2.9), n: v3(1, 0, 0), hu: 0.2, hv: 0.38, u: v3(0, 0, 1) } });
      }
      {
        const o = O('Pool Table', 'overunder');
        box(o, v3(-11, 0.8, Z0 - 1.5), v3(1.3, 0.06, 0.72), 'feltGreen');
        for (const s of [-1, 1]) box(o, v3(-11, 0.9, Z0 - 1.5 + s * 0.74), v3(1.38, 0.05, 0.06), 'oldWood');
        legs(o, -11, Z0 - 1.5, 1.3, 0.72, 0.75, 'oldWood');
      }
      for (const [x, z] of [
        [-2.5, Z0 - 6],
        [-9, Z0 - 8.4]
      ]) {
        const o = O('Crawl Table', 'overunder');
        box(o, v3(x, 0.72, z), v3(0.75, 0.03, 0.45), 'oldWood');
        legs(o, x, z, 0.75, 0.45, 0.7, 'oldWood');
      }
      {
        const o = O('Pinball Machine', 'deco');
        box(o, v3(-16.5, 0.75, Z0 - 2), v3(0.36, 0.1, 0.68), 'carBlack', 0, -0.12);
        for (const dz of [-0.6, 0.6]) for (const dx of [-0.3, 0.3]) box(o, v3(-16.5 + dx, 0.35, Z0 - 2 + dz), v3(0.03, 0.35, 0.03), 'galv');
        box(o, v3(-16.5, 1.35, Z0 - 2.65), v3(0.36, 0.45, 0.06), 'carBlack');
        o.vis.push({ shape: 'sign', c: v3(-16.5, 1.35, Z0 - 2.58), w: 0.66, h: 0.5, ry: 0, mat: 'signCasino', glow: true });
      }
      {
        const o = O('Dead Fridges', 'deco');
        box(o, v3(-19, 0.9, Z0 + 0.2), v3(0.4, 0.9, 0.36), 'fridge', 0.2);
        box(o, v3(-20.4, 0.38, Z0 - 1.4), v3(0.9, 0.38, 0.36), 'fridge', 1.1);
        surf(o, HARD);
      }
      for (const [x, z, h] of [
        [0, Z0 - 0.5, 1.6],
        [-4, Z0 - 0.5, 0.9],
        [-9, Z0 - 5, 1.7],
        [-13, Z0 - 0.4, 1.0],
        [-17.5, Z0 - 6, 1.5]
      ]) {
        const o = O('Bandana Flag', 'deco');
        pipe(o, v3(x, 0, z), v3(x, h, z), 0.02, 'oldWood');
        o.vis.push({ shape: 'sign', c: v3(x + 0.26, h - 0.18, z), w: 0.5, h: 0.32, ry: 0, mat: 'bandana' });
      }
      const sg = O('Dirtbag Forever Sign', 'deco');
      sign(sg, v3(-8, 4.6, -40.6), 4.2, 2.1, 0, 'signDirtbag', false);
      for (const x of [-10.02, -5.98]) pipe(sg, v3(x, 0, -40.7), v3(x, 5.75, -40.7), 0.07, 'rustRed');
      box(sg, v3(-8, 3.5, -40.7), v3(2.1, 0.05, 0.05), 'rustRed', 0, 0, 0, { noSurvey: true });
      lamp('Lounge Neon', v3(-8, 4, -38.5), 0xd8ff8a, 9, 18);
      lamp('Lounge Lamp', v3(-12, 2.6, -29), 0xffb070, 7, 12);
      zones.push({ shape: 'zone', mat: 'oilCarpet', c: v3(-9, 0.006, Z0 - 4), h: v3(12, 0, 6) });
    }

    // ---- 5 The Murder Dome proper: a banked dirt bowl (openings N, E, S, W), a ring truss on four scrap pylons with gates
    // hung from it on chains, and the Altar in the middle (a fire on top, the Spider Sugar sign over it)
    {
      const N = 20,
        ri = 10,
        ro = 15,
        hb = 2.2;
      for (let i = 0; i < N; i++) {
        if (i % 5 === 0) continue;
        const a = ((i + 0.5) / N) * Math.PI * 2,
          rm = (ri + ro) / 2,
          L = Math.hypot(ro - ri, hb) / 2,
          o = O('Dirt Banking', 'deco');
        box(
          o,
          v3(Math.cos(a) * rm, hb / 2, Math.sin(a) * rm),
          v3((Math.PI * rm) / N + 0.12, 0.18, L),
          'dirt',
          Math.PI / 2 - a,
          -Math.atan2(hb, ro - ri),
          0,
          { noSurvey: true }
        );
        box(
          o,
          v3(Math.cos(a) * (ro + 0.4), hb / 2, Math.sin(a) * (ro + 0.4)),
          v3((Math.PI * ro) / N + 0.1, hb / 2, 0.4),
          'scrap',
          -a - Math.PI / 2,
          0,
          0,
          { noSurvey: true }
        );
      }
      const RT = 17,
        YT = 11;
      for (const a of [0.25, 0.75, 1.25, 1.75].map(k => k * Math.PI)) {
        const o = O('Scrap Pylon', 'pole');
        pipe(o, v3(Math.cos(a) * RT, 0, Math.sin(a) * RT), v3(Math.cos(a) * RT, YT, Math.sin(a) * RT), 0.5, 'scrap');
      }
      for (let i = 0; i < 24; i++) {
        const a0 = (i / 24) * Math.PI * 2,
          a1 = ((i + 1) / 24) * Math.PI * 2,
          A = v3(Math.cos(a0) * RT, YT, Math.sin(a0) * RT),
          B = v3(Math.cos(a1) * RT, YT, Math.sin(a1) * RT); // the ring truss: every segment an over/under (owner: tricks round it did not count)
        const o = O('Ring Truss', 'overunder', {
          obstacle: { a: v3(A.x, 0, A.z), b: v3(B.x, 0, B.z), under: YT - 0.18, over: YT + 0.18, floor: YT - 4 }
        });
        pipe(o, A, B, 0.18, 'rustRed', { noSurvey: true });
      }
      [0.125, 0.625, 1.125, 1.625].forEach((k, i) => {
        const a = k * Math.PI,
          c = v3(Math.cos(a) * RT, 0, Math.sin(a) * RT),
          t = v3(-Math.sin(a), 0, Math.cos(a)),
          u = v3(Math.cos(a), 0, Math.sin(a)),
          W = 0.9,
          Y0 = 3.4,
          Y1 = 5.2,
          o = O(`Chain Gate ${i + 1}`, 'overunder');
        const P = (s, y) => v3(c.x + u.x * s, y, c.z + u.z * s);
        pipe(o, P(-W, Y0), P(W, Y0), 0.05, 'rebar');
        pipe(o, P(-W, Y1), P(W, Y1), 0.05, 'rebar');
        pipe(o, P(-W, Y0), P(-W, Y1), 0.05, 'rebar');
        pipe(o, P(W, Y0), P(W, Y1), 0.05, 'rebar');
        {
          const rc = RT * Math.cos(Math.PI / 24) - 0.1;
          for (const s of [-W, W])
            pipe(o, P(s, Y1), v3(Math.cos(a) * rc + t.x * s * 0.07, YT - 0.12, Math.sin(a) * rc + t.z * s * 0.07), 0.025, 'chain', {
              noSurvey: true
            });
        }
        surf(o, HARD); // to the truss segment above (mid-segment the chord runs inside the circle)
        o.obstacle = { a: P(-W, 0), b: P(W, 0), under: Y0 - 0.05, over: Y0 + 0.05 };
        O(`Chain Gate ${i + 1} opening`, 'gap', {
          gap: { c: v3(c.x, (Y0 + Y1) / 2, c.z), n: t, hu: W - 0.11, hv: (Y1 - Y0) / 2 - 0.11, u }
        });
      });
      const al = O('The Altar', 'deco');
      disc(al, v3(0, 0.8, 0), 3, 0.8, 'scrap');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        box(al, v3(Math.cos(a) * 3.2, 0.25, Math.sin(a) * 3.2), v3(0.5, 0.25, 0.35), 'rustRed', -a, 0, 0, { noSurvey: true });
      }
      barrel(0, 0, false, 1.6, 'Altar Fire');
      lamp('Altar Fire', v3(0, 3.4, 0), 0xff7a2a, 12, 22);
      const em = O('Spider Sugar Sign', 'deco');
      for (const s of [-1, 1]) pipe(em, v3(s * 1.7, 1.6, -0.6), v3(s * 1.7, 7.2, -0.6), 0.09, 'rebar');
      pipe(em, v3(-1.7, 7.2, -0.6), v3(1.7, 7.2, -0.6), 0.09, 'rebar');
      sign(em, v3(0, 5.3, -0.6), 3.2, 3.2, 0, 'signSpider');
      zones.push({ shape: 'zone', mat: 'dirt', c: v3(0, 0.006, 0), h: v3(10, 0, 10) });
    }
    {
      const o = O('Oil Slick', 'deco');
      for (const [x, z, r] of [
        [-6, -8, 1.6],
        [7, 6, 1.3],
        [-20, 33, 1.5],
        [-15, 33.5, 1.1],
        [14, 31, 1.2]
      ])
        box(o, v3(x, 0.01, z), v3(r, 0.01, r * 0.7), 'oilSlick', rnd() * 3);
      surf(o, SLICK);
    }
    // dust devils: they push you round and up (world.fields), drawn as a spinning haze
    for (const [x, z] of [
      [-17, -10],
      [17, -15]
    ]) {
      O('Dust Devil', 'deco'); // drawn as a funnel of dust motes by worldview.js (duskDevils), from the swirl field
      fields.push({ kind: 'swirl', o: v3(x, 3, z), m: [1, 0, 0, 0, 1, 0, 0, 0, 1], h: v3(2.2, 3, 2.2), accel: 9 });
    }

    // ---- 6 The Chain-Link Labyrinth (west): a maze of soft chain-link on a 3 m grid, in at the north, out at the south
    {
      const X0 = -39,
        Z0 = -12,
        C = 3,
        NX = 5,
        NZ = 8,
        H = 2.4,
        seen = new Set(),
        open = new Set(),
        key = (a, b) => (a < b ? a + '|' + b : b + '|' + a),
        id = (i, j) => i + ',' + j;
      const st = [[2, 0]];
      seen.add(id(2, 0));
      while (st.length) {
        const [i, j] = st[st.length - 1],
          nb = [
            [i + 1, j],
            [i - 1, j],
            [i, j + 1],
            [i, j - 1]
          ].filter(([a, b]) => a >= 0 && b >= 0 && a < NX && b < NZ && !seen.has(id(a, b)));
        if (!nb.length) {
          st.pop();
          continue;
        }
        const [a, b] = nb[Math.floor(rnd() * nb.length)];
        open.add(key(id(i, j), id(a, b)));
        seen.add(id(a, b));
        st.push([a, b]);
      }
      for (let k = 0; k < 5; k++) {
        const i = Math.floor(rnd() * (NX - 1)),
          j = Math.floor(rnd() * NZ);
        open.add(key(id(i, j), id(i + 1, j)));
      } // a few loops: more than one way through
      const panel = (x, z, alongX) => {
        const o = O('Chain-Link Fence', 'wall', { wallNormal: alongX ? v3(0, 0, 1) : v3(1, 0, 0) });
        box(o, v3(x, H / 2, z), v3(alongX ? C / 2 : 0.025, H / 2, alongX ? 0.025 : C / 2), 'chainlink');
        surf(o, SOFT);
      };
      for (let i = 0; i < NX; i++)
        for (let j = 0; j < NZ; j++) {
          const x = X0 + (i + 0.5) * C,
            z = Z0 + (j + 0.5) * C;
          if (i < NX - 1 && !open.has(key(id(i, j), id(i + 1, j)))) panel(x + C / 2, z, false);
          if (j < NZ - 1 && !open.has(key(id(i, j), id(i, j + 1)))) panel(x, z + C / 2, true);
        }
      for (let i = 0; i < NX; i++) {
        if (i !== 2) panel(X0 + (i + 0.5) * C, Z0, true);
        if (i !== 2) panel(X0 + (i + 0.5) * C, Z0 + NZ * C, true);
      }
      for (let j = 0; j < NZ; j++) {
        panel(X0, Z0 + (j + 0.5) * C, false);
        panel(X0 + NX * C, Z0 + (j + 0.5) * C, false);
      }
      {
        const o = O('Fence Posts', 'deco');
        for (let i = 0; i <= NX; i++)
          for (let j = 0; j <= NZ; j++) pipe(o, v3(X0 + i * C, 0, Z0 + j * C), v3(X0 + i * C, H + 0.05, Z0 + j * C), 0.035, 'galv');
        surf(o, SOFT);
      }
      for (const [j, nm] of [
        [0, 'Labyrinth Entrance'],
        [NZ, 'Labyrinth Exit']
      ]) {
        const g = frame(nm, X0 + 2.5 * C, Z0 + j * C, 2.4, 2.0, 'x', 'galv');
        surf(g, SOFT);
      }
      zones.push({
        shape: 'zone',
        mat: 'concrete',
        c: v3(X0 + (NX * C) / 2, 0.006, Z0 + (NZ * C) / 2),
        h: v3((NX * C) / 2, 0, (NZ * C) / 2)
      });
    }

    // ---- 7 The Pit (south-west): a raised scrap deck with a hole in it; underneath, a red-lit room with tire rings, wires and
    // a swinging-tire gauntlet; out through the south door to the final straight
    {
      const X0 = -32,
        X1 = -16,
        Z0 = 14,
        Z1 = 26,
        Y = 3.2,
        HX = -24,
        HZ = 19,
        HH = 1.5,
        t = 0.12,
        dk = O('Pit Deck', 'building');
      box(dk, v3((X0 + HX - HH) / 2, Y, (Z0 + Z1) / 2), v3((HX - HH - X0) / 2, t, (Z1 - Z0) / 2), 'plate');
      box(dk, v3((HX + HH + X1) / 2, Y, (Z0 + Z1) / 2), v3((X1 - HX - HH) / 2, t, (Z1 - Z0) / 2), 'plate');
      box(dk, v3(HX, Y, (Z0 + HZ - HH) / 2), v3(HH, t, (HZ - HH - Z0) / 2), 'plate');
      box(dk, v3(HX, Y, (HZ + HH + Z1) / 2), v3(HH, t, (Z1 - HZ - HH) / 2), 'plate');
      O('The Pit Hole', 'gap', { gap: { c: v3(HX, Y, HZ), n: v3(0, 1, 0), hu: HH - 0.05, hv: HH - 0.05, u: v3(1, 0, 0) } });
      const DX = -29.5,
        DW = 0.9,
        DH = 1.5;
      const wl = (name, c, h, n) => {
        const o = O(name, 'wall', { wallNormal: n });
        box(o, c, h, 'scrap');
        return o;
      };
      wl('Pit Wall', v3(X0, Y / 2, (Z0 + Z1) / 2), v3(0.15, Y / 2, (Z1 - Z0) / 2), v3(1, 0, 0));
      wl('Pit Wall', v3(X1, Y / 2, (Z0 + Z1) / 2), v3(0.15, Y / 2, (Z1 - Z0) / 2), v3(-1, 0, 0));
      wl('Pit Wall', v3((X0 + X1) / 2, Y / 2, Z0), v3((X1 - X0) / 2, Y / 2, 0.15), v3(0, 0, 1));
      {
        const o = O('Pit Wall', 'wall', { wallNormal: v3(0, 0, -1) });
        box(o, v3((X0 + DX - DW) / 2, Y / 2, Z1), v3((DX - DW - X0) / 2, Y / 2, 0.15), 'scrap');
        box(o, v3((DX + DW + X1) / 2, Y / 2, Z1), v3((X1 - DX - DW) / 2, Y / 2, 0.15), 'scrap');
        box(o, v3(DX, (DH + Y) / 2, Z1), v3(DW, (Y - DH) / 2, 0.15), 'scrap');
      }
      O('Pit Exit Door', 'gap', { gap: { c: v3(DX, DH / 2, Z1), n: v3(0, 0, 1), hu: DW - 0.06, hv: DH / 2 - 0.06, u: v3(1, 0, 0) } });
      {
        const o = O('Deck Columns', 'pole');
        for (const [x, z] of [
          [-28, 17],
          [-20, 17],
          [-20, 23.5]
        ])
          pipe(o, v3(x, 0, z), v3(x, Y - t, z), 0.16, 'rustRed');
      }
      ring('Pit Tire Ring 1', v3(-26.5, 1.25, HZ), 0.5, v3(1, 0, 0), 0.11, 'tire', SOFT);
      ring('Pit Tire Ring 2', v3(-29.5, 1.25, 21.5), 0.5, v3(0, 0, 1), 0.11, 'tire', SOFT);
      {
        const o = O('Tire Ring Chains', 'deco');
        for (const [x, z, ux, uz] of [
          [-26.5, HZ, 0, 1],
          [-29.5, 21.5, 1, 0]
        ])
          for (const s of [-1, 1])
            pipe(
              o,
              v3(x + ux * s * 0.32, 1.25 + 0.38, z + uz * s * 0.32),
              v3(x + ux * s * 0.42, Y - t, z + uz * s * 0.42),
              0.018,
              'chain',
              { noSurvey: true }
            );
        surf(o, SOFT);
      }
      {
        const o = O('Swinging Tires', 'deco');
        [
          [DX - 0.6, 22.8],
          [DX + 0.6, 23.6],
          [DX - 0.5, 24.4],
          [DX + 0.5, 25.1]
        ].forEach(([x, z]) => {
          pipe(o, v3(x, Y - t, z), v3(x, 1.75, z), 0.02, 'chain', { noSurvey: true });
          pipe(o, v3(x - 0.15, 1.4, z), v3(x + 0.15, 1.4, z), 0.36, 'tire');
        });
        surf(o, SOFT);
      }
      {
        const o = O('Hanging Wires', 'deco');
        for (let i = 0; i < 9; i++) {
          const x = X0 + 1 + rnd() * (X1 - X0 - 2),
            z = Z0 + 1 + rnd() * (Z1 - Z0 - 2);
          if (Math.hypot(x - HX, z - HZ) < 2) continue;
          pipe(o, v3(x, Y - t, z), v3(x + (rnd() - 0.5) * 0.3, Y - 0.9 - rnd() * 0.8, z), 0.012, 'carBlack', { noSurvey: true });
        }
        surf(o, SOFT);
      }
      {
        const o = O('Emergency Lights', 'deco');
        for (const [x, z] of [
          [X0 + 0.2, 18],
          [X1 - 0.2, 22],
          [-24, Z0 + 0.2]
        ])
          box(o, v3(x, 2.6, z), v3(0.14, 0.1, 0.14), 'emergency', 0, 0, 0, { noCollide: true, glow: true });
      }
      lamp('Pit Emergency Light', v3(-27, 2.9, 18), 0xff3a22, 10, 13);
      lamp('Pit Emergency Light', v3(-20, 2.9, 23), 0xff3a22, 10, 13);
      {
        const o = O('Sparks', 'deco', { float: true });
        for (let i = 0; i < 12; i++)
          box(o, v3(X1 - 0.3, 0.3 + rnd() * 1.2, 15 + rnd() * 2), v3(0.02, 0.02, 0.02), 'fireCore', rnd() * 3, 0, 0, {
            noCollide: true,
            glow: true
          });
      }
      const sg = O("Sugar's Pit Sign", 'deco');
      sign(sg, v3(-24, Y + 1.0, Z1 + 0.2), 4.4, 1.1, 0, 'signSugar', false);
      pipe(sg, v3(-26.22, Y, Z1 + 0.2), v3(-26.22, Y + 1.6, Z1 + 0.2), 0.05, 'rebar');
      pipe(sg, v3(-21.78, Y, Z1 + 0.2), v3(-21.78, Y + 1.6, Z1 + 0.2), 0.05, 'rebar');
    }

    // ---- 8 Witness Me: out of the pit, a long drag east, slightly uphill, to the exhaust-stack finish, barrels both sides
    {
      const o = O('Witness Me Ramp', 'deco');
      box(o, v3(-20, 0.36, 33), v3(7.2, 0.06, 3.2), 'plate', 0, 0, Math.atan2(0.7, 14.4), { noSurvey: true });
      box(o, v3(-10.5, 0.36, 33), v3(2.6, 0.36, 3.2), 'plate');
      surf(o, PLATE);
    }
    {
      const FX = -10,
        za = 30.2,
        zb = 35.8,
        Y0 = 0.72,
        YB = 3.5,
        o = O('Witness Me Finish', 'overunder');
      for (const z of [za, zb]) {
        pipe(o, v3(FX, Y0, z), v3(FX, 5.8, z), 0.22, 'rustRed');
        pipe(o, v3(FX, 5.6, z), v3(FX, 6.2, z), 0.26, 'carBlack');
      }
      pipe(o, v3(FX, YB, za), v3(FX, YB, zb), 0.12, 'rebar');
      surf(o, HARD);
      o.obstacle = { a: v3(FX, 0, za), b: v3(FX, 0, zb), under: YB - 0.12, over: YB + 0.12 };
      O('Witness Me Finish opening', 'gap', {
        gap: {
          c: v3(FX, (Y0 + YB - 0.12) / 2, 33),
          n: v3(1, 0, 0),
          hu: (zb - za) / 2 - 0.3,
          hv: (YB - 0.12 - Y0) / 2 - 0.06,
          u: v3(0, 0, 1)
        }
      });
      sign(o, v3(FX, 4.5, 33), zb - za - 0.4, 1.1, -Math.PI / 2, 'signWitness');
      lamp('Finish Glow', v3(FX + 0.5, 4.4, 33), 0xffa040, 6, 12);
    }
    for (let x = -28; x <= -14; x += 3.5) for (const z of [29.2, 36.8]) barrel(x, z, false);
    zones.push({ shape: 'zone', mat: 'crackedConcrete', c: v3(0, 0.004, 0), h: v3(RW, 0, RW) });
    zones.unshift(zones.pop()); // the cracked floor first, the patches on top of it
    return K.done({
      id: 'murderdome',
      title: 'The Murderdome',
      theme: 'dusk',
      zones,
      fields,
      searchlights,
      spawn: { pos: v3(-7, 0.03, 33), yaw: -Math.PI / 2 },
      bounds: { x: [-RW - 1, RW + 1], z: [-RW - 1, RW + 1] }
    });
  }
  // =============================================================== Slackvegan City (theme 'nyc'; owner's design brief, 2026-11-19)
  // A dense, slightly sticky New York city block frozen in late-afternoon light. 1 unit = 1 m; x runs east, z south. The avenue
  // runs east-west (road z 0..12, sidewalks -4..0 and 12..16) under an elevated subway (pillars at z 0.9 / 11.1 every 10 m, the
  // deck 6.3-7.0 m up, a train parked over x -5..25). South of it: the bakery, the deli and the corner bodega (and its cat),
  // a cross street (x 20..26) and the brutalist skyscraper (x 26..44, z 20..38, 48 m) with round voids into two sky lobbies
  // (A 18-25 m, B 32-38 m) and the Spine, a 6 x 6 m shaft from the roof to the lobby. North of it: walk-ups, the water tower roof.
  // The circuit (clockwise-ish): 1 Yellow Fever east down the avenue between stopped taxis, under signal-arm gates; 2 hard right
  // along the bakery and deli; 3 up the skyscraper's fire escape on the cross street; 4 in through a round void into sky lobby A,
  // the web of round openings (out and up to B); 5 the Spine: drop down the shaft through its slalom gates, out of the lobby's round
  // arch; 6 west under the El through gates hung from its beams, over the deck; 7 up onto the water-tower roof, then the steep
  // gates down to the finish: a neon frame under the tracks right above the start box. Static world: the cars are parked, the
  // train waits at its signal.
  function buildSlackvegan() {
    const K = kit(),
      { O, box, pipe, ball, neon, together } = K,
      { frame, bar } = parts(K),
      zones = [];
    let seed = 7070;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const SOFT = { e: 0.45, f: 0.35 },
      HARD = { e: 0.12, f: 0.9, crash: 5 },
      NS = { noSurvey: true };
    const surf = (o, S0, from = 0) => {
      for (let i = from; i < o.prims.length; i++) o.prims[i].surf = S0;
      return o;
    };
    const lamp = (name, at, col, pw, rg) => O(name, 'deco', { light: at, lightColor: col, lightPower: pw, lightRange: rg });
    const gapO = (name, c, n, u, hu, hv) => O(name, 'gap', { gap: { c, n, u, hu, hv } });
    // a flat picture: a neon sign, a shop window's display, a painted decal (rx -π/2 lies it on the ground); solid unless told
    const pic = (o, c, w, h, ry, mat, opt = {}) => {
      if (opt.solid !== false) {
        const sb = makeBox(c, v3(w / 2, h / 2, 0.035), ry);
        sb.leaf = true;
        if (opt.surf) sb.surf = opt.surf;
        o.prims.push(sb);
      }
      o.vis.push({ shape: 'sign', c, w, h, ry, rx: opt.rx || 0, mat, glow: opt.glow !== false });
      if (opt.both)
        o.vis.push({
          shape: 'sign',
          c: v3(c.x - Math.sin(ry) * 0.02, c.y, c.z - Math.cos(ry) * 0.02),
          w,
          h,
          ry: ry + Math.PI,
          mat,
          glow: opt.glow !== false
        });
    };
    // a wall along x (axis 'x', at z = fixed) or along z (axis 'z', at x = fixed) from u0 to u1, y0 to y1, thickness t, with
    // holes: rectangles { a, b, y0, y1 } or circles { u, y, r }. A round hole is drawn smooth (owner, 2026-11-19: the stepped
    // slices and the 18-piece trim looked odd): the wall is built round the circle's square, the square is drawn as one panel
    // with a truly round hole (vis 'holeplate') and a smooth ring (vis 'torus'); what collides there is undrawn: 16 slices
    // filling the square's corners to the circle, and a ring of capsules under the drawn one
    const wall = (o, axis, fixed, u0, u1, y0, y1, t, holes, mat, trim = 'nycTrim') => {
      const rect = [],
        ND = { noSurvey: true, noDraw: true },
        tex0 = axis === 'x' ? v3(u0, 0, 0) : v3(0, 0, u0),
        WO = { noSurvey: true, tex0 }; // tex0: the wall's windows start at its own end
      for (const h of holes) {
        if (h.r == null) {
          rect.push(h);
          continue;
        }
        rect.push({ a: h.u - h.r, b: h.u + h.r, y0: h.y - h.r, y1: h.y + h.r });
        const N = 16,
          at = (u, y) => (axis === 'x' ? v3(u, y, fixed) : v3(fixed, y, u)),
          hb = (hu, hy) => (axis === 'x' ? v3(hu, hy, t / 2) : v3(t / 2, hy, hu));
        for (let i = 0; i < N; i++) {
          const ya = -h.r + (2 * h.r * i) / N,
            yb = ya + (2 * h.r) / N,
            ym = (ya + yb) / 2,
            w = Math.sqrt(Math.max(0, h.r * h.r - ym * ym)),
            hu = (h.r - w) / 2;
          if (hu > 0.003)
            for (const s of [-1, 1]) box(o, at(h.u + s * (w + hu), h.y + ym), hb(hu, (yb - ya) / 2 - 0.002), mat, 0, 0, 0, ND);
        }
        const tr = Math.min(0.2, t * 0.5),
          M = 24,
          P = a => at(h.u + Math.cos(a) * h.r, h.y + Math.sin(a) * h.r);
        for (let i = 0; i < M; i++) pipe(o, P((i / M) * Math.PI * 2), P(((i + 1) / M) * Math.PI * 2), tr, trim, ND);
        o.vis.push(
          { shape: 'holeplate', c: at(h.u, h.y), r: h.r, t, axis, mat, tex0 },
          { shape: 'torus', c: at(h.u, h.y), r: h.r, tube: tr, axis, mat: trim }
        );
      }
      const seg = (a, b, ya, yb) => {
        ya += 0.004;
        yb -= 0.004;
        if (b - a < 0.01 || yb - ya < 0.01) return;
        const cu = (a + b) / 2,
          cy = (ya + yb) / 2,
          hu = (b - a) / 2,
          hy = (yb - ya) / 2;
        if (axis === 'x') box(o, v3(cu, cy, fixed), v3(hu, hy, t / 2), mat, 0, 0, 0, WO);
        else box(o, v3(fixed, cy, cu), v3(t / 2, hy, hu), mat, 0, 0, 0, WO);
      };
      const cuts = [...new Set([u0, u1, ...rect.flatMap(h => [h.a, h.b])])].filter(x => x >= u0 && x <= u1).sort((p, q) => p - q);
      for (let i = 0; i + 1 < cuts.length; i++) {
        const a = cuts[i],
          b = cuts[i + 1],
          m = (a + b) / 2,
          hs = rect.filter(h => h.a <= m && h.b >= m).sort((p, q) => p.y0 - q.y0);
        let y = y0;
        for (const h of hs) {
          seg(a, b, y, h.y0);
          y = Math.max(y, h.y1);
        }
        seg(a, b, y, y1);
      }
    };
    // a floor slab over x0..x1 × z0..z1 at height y (top), with an optional rectangular hole
    const slab = (o, x0, x1, z0, z1, y, th, hole, mat = 'nycConcrete') => {
      const B = (a, b, c, d) => {
        if (b - a > 0.01 && d - c > 0.01)
          box(o, v3((a + b) / 2, y - th / 2, (c + d) / 2), v3((b - a) / 2, th / 2, (d - c) / 2), mat, 0, 0, 0, NS);
      };
      if (!hole) return B(x0, x1, z0, z1);
      B(x0, x1, z0, hole.z0);
      B(x0, x1, hole.z1, z1);
      B(x0, hole.x0, hole.z0, hole.z1);
      B(hole.x1, x1, hole.z0, hole.z1);
    };
    // a race gate: an open frame w × h round its centre c, flown along dir 'x' / 'z' (standing) or 'y' (lying flat, flown down
    // through); its bars never count as over/unders of their own, its opening is a gap
    // A standing gate is an over/under too, like a frame on the other maps (owner, 2026-11-19: Split-S over the city's gates did not
    // count): through it = under, over its top bar = over
    const gate = (name, c, w, h, dir, mat = 'gateOrange', glow = 'neonMagenta') => {
      const t = 0.06,
        hw = w / 2 + t,
        hh = h / 2 + t,
        top = c.y + h / 2,
        o =
          dir === 'y'
            ? O(name, 'deco')
            : O(name, 'overunder', {
                obstacle:
                  dir === 'x'
                    ? { a: v3(c.x, 0, c.z - w / 2), b: v3(c.x, 0, c.z + w / 2), under: top, over: top + 2 * t }
                    : { a: v3(c.x - w / 2, 0, c.z), b: v3(c.x + w / 2, 0, c.z), under: top, over: top + 2 * t }
              });
      const B = (dx, dy, dz, hx, hy, hz) => box(o, v3(c.x + dx, c.y + dy, c.z + dz), v3(hx, hy, hz), mat, 0, 0, 0, NS);
      if (dir === 'x') {
        B(0, hh, 0, t, t, hw + t);
        B(0, -hh, 0, t, t, hw + t);
        B(0, 0, hw, t, hh, t);
        B(0, 0, -hw, t, hh, t);
      } else if (dir === 'z') {
        B(0, hh, 0, hw + t, t, t);
        B(0, -hh, 0, hw + t, t, t);
        B(hw, 0, 0, t, hh, t);
        B(-hw, 0, 0, t, hh, t);
      } else {
        B(0, 0, hh, hw + t, t, t);
        B(0, 0, -hh, hw + t, t, t);
        B(hw, 0, 0, t, t, hh);
        B(-hw, 0, 0, t, t, hh);
      }
      if (glow) {
        if (dir === 'x') neon(o, v3(c.x, c.y + h / 2 - 0.02, c.z), v3(0.025, 0.02, w / 2), glow);
        else if (dir === 'z') neon(o, v3(c.x, c.y + h / 2 - 0.02, c.z), v3(w / 2, 0.02, 0.025), glow);
        else neon(o, v3(c.x, c.y + 0.07, c.z + h / 2), v3(w / 2, 0.02, 0.025), glow);
      }
      const gu = w / 2 - 0.06,
        gv = h / 2 - 0.06; // a little inside the bars
      if (dir === 'x') gapO(name + ' opening', v3(c.x, c.y, c.z), v3(1, 0, 0), v3(0, 0, 1), gu, gv);
      else if (dir === 'z') gapO(name + ' opening', v3(c.x, c.y, c.z), v3(0, 0, 1), v3(1, 0, 0), gu, gv);
      else gapO(name + ' opening', v3(c.x, c.y, c.z), v3(0, 1, 0), v3(1, 0, 0), gu, gv);
      surf(o, HARD);
      return o;
    };
    const hang = (o, a, b) => pipe(o, a, b, 0.018, 'chain', { noCollide: true });
    // a building block: a box of brick or concrete with a ground floor of shutters, a parapet, and roof clutter
    const block = (name, x0, x1, z0, z1, h, mat, face, opts = {}) => {
      const o = O(name, 'building', { wallNormal: v3(0, 0, face), tall: h, perchHeight: h });
      box(o, v3((x0 + x1) / 2, h / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, h / 2, (z1 - z0) / 2), mat);
      box(o, v3((x0 + x1) / 2, h + 0.02, (z0 + z1) / 2), v3((x1 - x0) / 2 - 0.01, 0.02, (z1 - z0) / 2 - 0.01), 'roofTar', 0, 0, 0, NS);
      const fz = face < 0 ? z0 : z1,
        cap = O(name + ' Parapet', 'deco');
      for (const [a, b, c, d] of [
        [x0, x1, z0, z0 + 0.3],
        [x0, x1, z1 - 0.3, z1],
        [x0, x0 + 0.3, z0 + 0.3, z1 - 0.3],
        [x1 - 0.3, x1, z0 + 0.3, z1 - 0.3]
      ])
        box(cap, v3((a + b) / 2, h + 0.45, (c + d) / 2), v3((b - a) / 2, 0.45, (d - c) / 2), 'nycTrim', 0, 0, 0, NS);
      if (!opts.noShops) {
        const sh = O(name + ' Shutters', 'deco');
        for (let x = x0 + 2.4; x < x1 - 1.4; x += 4.2) {
          const art = [],
            k = rnd() < 0.2 ? 0 : rnd() < 0.7 ? 1 : 2; // the pilots' logos sprayed on the shutters: none, one or two, big or small, turned
          for (let i = 0; i < k; i++)
            art.push({
              name: LOGOS[Math.floor(rnd() * LOGOS.length)],
              x: k === 1 ? 0.3 + rnd() * 0.4 : 0.22 + i * 0.56 + (rnd() - 0.5) * 0.1,
              y: 0.9 + rnd() * 1.3,
              h: k === 1 ? 0.9 + rnd() * 1.5 : 0.6 + rnd() * 0.8,
              rot: (rnd() - 0.5) * 0.7
            });
          box(sh, v3(x, 1.5, fz + face * 0.04), v3(1.7, 1.5, 0.04), 'shutter', 0, 0, 0, {
            noSurvey: true,
            graffiti: face < 0 ? 'north' : 'south',
            art
          });
          if (rnd() < 0.45) {
            const aw = O('Awning', 'deco');
            box(
              aw,
              v3(x, 3.25, fz + face * 0.75),
              v3(1.9, 0.04, 0.78),
              ['awnRed', 'awnGreen', 'awnBlue'][Math.floor(rnd() * 3)],
              0,
              face * 0.32,
              0
            );
            surf(aw, SOFT);
          }
        }
      }
      const roof = O(name + ' Roof Gear', 'deco');
      for (let i = 0; i < 2 + Math.floor(rnd() * 3); i++) {
        const x = x0 + 2 + rnd() * (x1 - x0 - 4),
          z = z0 + 2 + rnd() * (z1 - z0 - 4);
        box(roof, v3(x, h + 0.55, z), v3(0.7, 0.55, 0.55), 'galv');
      }
      return o;
    };

    const AV0 = 0,
      AV1 = 12,
      XW = 50,
      LOGOS = ['heyhey', 'mopenguinz', 'clappy', 'fpvyourworld', 'byteme', 'ridgeripper', 'rwdc', 'toasty'];

    // ---- the ground: sidewalks, curbs, lane lines, crosswalks, the plaza, the painted start box
    zones.push(
      { shape: 'zone', mat: 'nycSidewalk', c: v3((-XW - 9.5) / 2, 0.005, -2), h: v3((XW - 9.5) / 2, 0, 2) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3((XW - 5.6) / 2, 0.005, -2), h: v3((XW + 5.6) / 2, 0, 2) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3(-7.55, 0.005, -3.75), h: v3(1.95, 0, 0.25) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3(-7.55, 0.005, -0.95), h: v3(1.95, 0, 0.95) }
    ); // open over the subway stair
    zones.push(
      { shape: 'zone', mat: 'nycSidewalk', c: v3(-15.2, 0.005, 14), h: v3(34.8, 0, 2) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3(38, 0.005, 14), h: v3(12, 0, 2) }
    );
    zones.push(
      { shape: 'zone', mat: 'nycSidewalk', c: v3(35, 0.006, 18), h: v3(9, 0, 2) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3(47, 0.006, 28), h: v3(3, 0, 12) }
    );
    zones.push(
      { shape: 'zone', mat: 'nycSidewalk', c: v3(19.2, 0.006, 29), h: v3(0.8, 0, 13) },
      { shape: 'zone', mat: 'nycSidewalk', c: v3(25.4, 0.006, 29), h: v3(0.6, 0, 13) }
    );
    zones.push(
      { shape: 'zone', mat: 'yellowLines', c: v3((-XW - 40.8) / 2, 0.007, 6), h: v3((XW - 40.8) / 2, 0, 0.18) },
      { shape: 'zone', mat: 'yellowLines', c: v3((XW - 36.2) / 2, 0.007, 6), h: v3((XW + 36.2) / 2, 0, 0.18) }
    ); // broken under the start box
    for (const z of [3.2, 8.8]) zones.push({ shape: 'zone', mat: 'laneDash', c: v3(0, 0.007, z), h: v3(XW, 0, 0.08) });
    zones.push(
      { shape: 'zone', mat: 'crosswalk', c: v3(18.3, 0.008, 6), h: v3(1.2, 0, 6) },
      { shape: 'zone', mat: 'crosswalk', c: v3(23, 0.008, 14), h: v3(1.4, 0, 3), ry: Math.PI / 2 }
    );
    {
      const cb = O('Curb', 'deco');
      for (const [x0, x1, z] of [
        [-XW, XW, 0],
        [-XW, 19.6, 12],
        [26, XW, 12]
      ])
        box(cb, v3((x0 + x1) / 2, 0.07, z), v3((x1 - x0) / 2, 0.07, 0.12), 'nycConcrete', 0, 0, 0, NS);
      box(cb, v3(19.6, 0.07, 29), v3(0.12, 0.07, 13), 'nycConcrete', 0, 0, 0, NS);
      box(cb, v3(26.1, 0.07, 30.5), v3(0.12, 0.07, 1.5), 'nycConcrete', 0, 0, 0, NS);
    }
    zones.push({ shape: 'zone', mat: 'bodegaTile', c: v3(16.8, 0.006, 18.1), h: v3(2.6, 0, 1.9) });
    {
      const sb = O('Start Box', 'deco');
      pic(sb, v3(-38.5, 0.012, 6), 4.2, 3.4, -Math.PI / 2, 'startBox', { rx: -Math.PI / 2, solid: false, glow: false });
    }

    // ---- the elevated subway: green steel pillars (poles), cross beams, two girders and a deck, ties and rails; a train waits
    // over the middle three spans. Each span is an over/under (under the deck, over the rails or over the train)
    const EL = { z0: 0.9, z1: 11.1, beam: 6.0, gb: 6.3, gt: 7.0, zg: [2.4, 9.6] },
      TRAIN = [-5, 25];
    for (let x = -45; x <= 45; x += 10) {
      for (const z of [EL.z0, EL.z1]) {
        const p = O('El Pillar', 'pole');
        pipe(p, v3(x, 0, z), v3(x, 5.75, z), 0.22, 'elGreen');
        box(p, v3(x, 0.08, z), v3(0.36, 0.08, 0.36), 'elGreen', 0, 0, 0, NS);
        surf(p, HARD);
      }
      const bm = O('El Cross Beam', 'deco');
      box(bm, v3(x, EL.beam, 6), v3(0.24, 0.3, 5.45), 'elGreen', 0, 0, 0, NS);
      for (const s of [-1, 1]) box(bm, v3(x, 5.35, 6 + s * 4.6), v3(0.06, 0.45, 0.6), 'elGreen', 0, 0.7 * s, 0, NS);
      surf(bm, HARD);
    }
    for (let x = -50; x < 50; x += 10) {
      const x0 = x,
        x1 = x + 10,
        xm = (x0 + x1) / 2,
        inTrain = xm > TRAIN[0] && xm < TRAIN[1];
      const sp = O('El Track', 'overunder', {
        obstacle: { a: v3(x0, 0, 6), b: v3(x1, 0, 6), under: EL.gb, over: inTrain ? 10.5 : EL.gt + 0.12 }
      });
      for (const z of EL.zg) box(sp, v3(xm, (EL.gb + EL.gt) / 2, z), v3(5, (EL.gt - EL.gb) / 2, 0.22), 'elGreen');
      box(sp, v3(xm, 6.6, 6), v3(5, 0.06, 3.38), 'elDeck');
      for (let tx = x0 + 0.4; tx < x1; tx += 0.8) box(sp, v3(tx, 6.71, 6), v3(0.11, 0.05, 1.5), 'oldWood', 0, 0, 0, { noCollide: true });
      for (const z of [5.28, 6.72]) pipe(sp, v3(x0, 6.8, z), v3(x1, 6.8, z), 0.04, 'galv', { noCollide: true });
      surf(sp, HARD);
    }
    together(() => {
      for (const [x0, x1, n] of [
        [-4.7, 9.9, 1],
        [10.3, 24.7, 2]
      ]) {
        const tr = O(`Subway Car ${n}`, 'deco'),
          xm = (x0 + x1) / 2;
        box(tr, v3(xm, 8.75, 6), v3((x1 - x0) / 2, 1.6, 1.4), 'trainSide', 0, 0, 0, NS);
        box(tr, v3(xm, 10.42, 6), v3((x1 - x0) / 2 - 0.1, 0.08, 1.25), 'galv', 0, 0, 0, NS);
        for (const xb of [x0 + 2.4, x1 - 2.4]) box(tr, v3(xb, 7.0, 6), v3(1.1, 0.16, 1.0), 'rubberBlack', 0, 0, 0, NS);
        pic(tr, v3(xm, 9.7, 4.58), 3.0, 0.42, Math.PI, 'signRoute', { solid: false });
        pic(tr, v3(xm, 9.7, 7.42), 3.0, 0.42, 0, 'signRoute', { solid: false });
        surf(tr, HARD);
      }
      const g = O('Subway Gangway', 'deco');
      box(g, v3(10.1, 8.6, 6), v3(0.2, 1.2, 0.8), 'rubberBlack', 0, 0, 0, NS);
    });
    // the El runs on beyond the block (drawn only; the map edges stop flying long before)
    {
      const far = O('El Beyond', 'deco');
      for (const s of [-1, 1]) {
        for (let k = 0; k < 7; k++) {
          const x = s * (55 + k * 10);
          for (const z of [EL.z0, EL.z1]) pipe(far, v3(x, 0, z), v3(x, 5.75, z), 0.22, 'elGreen', { noCollide: true });
          box(far, v3(x, EL.beam, 6), v3(0.24, 0.3, 5.45), 'elGreen', 0, 0, 0, { noCollide: true });
        }
        for (const z of EL.zg) box(far, v3(s * 85, 6.65, z), v3(35, 0.35, 0.22), 'elGreen', 0, 0, 0, { noCollide: true });
        box(far, v3(s * 85, 6.6, 6), v3(35, 0.06, 3.38), 'elDeck', 0, 0, 0, { noCollide: true });
      }
    }

    // ---- 1 Yellow Fever: the start box, then east between stopped taxis and cars, under gates hung from signal arms
    {
      const cars = [];
      for (const lz of [3.0, 6.0, 9.0]) {
        let x = -32 + rnd() * 3;
        while (x < 46) {
          cars.push([x, lz + (rnd() - 0.5) * 0.35, rnd() < 0.62]);
          x += 4.6 + 9 + rnd() * 14;
        }
      } /* owner: fewer cars (gaps of 9-23 m) */
      for (const [x, z, taxi] of cars) {
        if (Math.abs(x - 23) < 4.5 && z > 7) continue;
        const c = O(taxi ? 'Taxi' : 'Parked Car', 'deco'),
          col = taxi ? 'taxiYellow' : ['carRed', 'carBlue', 'carSilver', 'carBlack'][Math.floor(rnd() * 4)],
          ry = (rnd() - 0.5) * 0.08;
        box(c, v3(x, 0.62, z), v3(2.3, 0.36, 0.9), col, ry);
        box(c, v3(x - 0.2, 1.2, z), v3(1.25, 0.25, 0.82), 'carGlass', ry);
        box(c, v3(x - 0.2, 1.47, z), v3(1.2, 0.03, 0.8), col, ry);
        for (const dx of [-1.45, 1.45]) pipe(c, v3(x + dx, 0.33, z - 0.92), v3(x + dx, 0.33, z + 0.92), 0.32, 'rubberBlack', NS);
        if (taxi) box(c, v3(x - 0.2, 1.62, z), v3(0.3, 0.12, 0.12), 'taxiSign', ry);
        surf(c, HARD);
      }
    }
    for (const [x, gz, n] of [
      [-27, 4.4, 1],
      [-15, 8.0, 2]
    ]) {
      const sg = O('Traffic Signal', 'pole');
      pipe(sg, v3(x, 0, 13.3), v3(x, 5.5, 13.3), 0.12, 'darkMetal');
      surf(sg, HARD);
      const arm = O('Signal Arm', 'overunder', { obstacle: { a: v3(x, 0, 13.2), b: v3(x, 0, 2.2), under: 5.27, over: 5.43 } });
      pipe(arm, v3(x, 5.35, 13.3), v3(x, 5.35, 2.2), 0.08, 'darkMetal', NS);
      for (const z of [9.5, 5.5]) {
        box(arm, v3(x, 4.9, z), v3(0.2, 0.45, 0.2), 'plasticYellow', 0, 0, 0, NS);
        box(arm, v3(x - 0.21, 4.9, z), v3(0.01, 0.38, 0.12), 'signalLit', 0, 0, 0, { noCollide: true, glow: true });
      }
      const g = gate(`Yellow Fever Gate ${n}`, v3(x + 0.6, 4.05, gz), 2.4, 1.8, 'x');
      for (const s of [-1, 1]) hang(g, v3(x + 0.6, 5.0, gz + s * 1.2), v3(x, 5.3, gz + s * 1.2));
    }
    {
      const sl = O('Streetlight', 'pole');
      pipe(sl, v3(-3, 0, -1.2), v3(-3, 5.6, -1.2), 0.1, 'darkMetal');
      const sa = O('Streetlight Arm', 'overunder', { obstacle: { a: v3(-3, 0, -1.0), b: v3(-3, 0, 4.6), under: 5.44, over: 5.56 } });
      pipe(sa, v3(-3, 5.5, -1.1), v3(-3, 5.5, 4.6), 0.06, 'darkMetal', NS);
      box(sl, v3(-3, 5.4, 4.8), v3(0.25, 0.08, 0.4), 'lampHead', 0, 0, 0, NS);
      surf(sl, HARD);
      const g = gate('Yellow Fever Gate 3', v3(-2.4, 4.15, 3.2), 2.2, 1.7, 'x');
      for (const s of [-1, 1]) hang(g, v3(-2.4, 5.06, 3.2 + s * 1.1), v3(-3, 5.48, 3.2 + s * 1.1));
    }
    for (const x of [-44, -33, -21, 30, 40]) {
      const sl = O('Streetlight', 'pole');
      pipe(sl, v3(x, 0, 15.2), v3(x, 5.6, 15.2), 0.1, 'darkMetal');
      pipe(sl, v3(x, 5.5, 15.2), v3(x, 5.5, 13), 0.06, 'darkMetal', NS);
      box(sl, v3(x, 5.42, 12.9), v3(0.25, 0.08, 0.35), 'lampHead', 0, 0, 0, NS);
      surf(sl, HARD);
    }
    for (const [x, z] of [
      [-41, -1.2],
      [-12, 13.4],
      [5.5, -1.3],
      [27, 13.4],
      [36, -1.2]
    ]) {
      const h = O('Hydrant', 'deco');
      pipe(h, v3(x, 0, z), v3(x, 0.62, z), 0.13, 'paintRed');
      ball(h, v3(x, 0.66, z), 0.12, 'paintRed');
      pipe(h, v3(x - 0.2, 0.42, z), v3(x + 0.2, 0.42, z), 0.06, 'paintRed', NS);
    }
    for (const [x, z] of [
      [-36, -2.5],
      [-8, 14.8],
      [2, -2.6],
      [33, 14.9]
    ]) {
      const b = O('Trash Bags', 'deco');
      for (let i = 0; i < 4; i++)
        ball(b, v3(x + (rnd() - 0.5) * 1.1, 0.3, z + (rnd() - 0.5) * 0.6), 0.3 + rnd() * 0.1, 'trashBag', { leafSolid: true });
      surf(b, SOFT);
    }
    {
      const nb = O('News Boxes', 'deco');
      for (let i = 0; i < 3; i++)
        box(nb, v3(0.4 + i * 0.6, 0.55, -3.3), v3(0.26, 0.55, 0.24), ['paintBlue', 'paintRed', 'plasticYellow'][i]);
    }
    // the subway entrance on the north sidewalk: railings round the stair, globe lamps (the stair is painted dark: no digging)
    {
      const se = O('Subway Entrance', 'deco');
      for (const z of [-3.6, -1.8]) pipe(se, v3(-9.5, 1.0, z), v3(-5.6, 1.0, z), 0.04, 'elGreen', NS);
      pipe(se, v3(-9.5, 1.0, -3.6), v3(-9.5, 1.0, -1.8), 0.04, 'elGreen', NS);
      for (const [x, z] of [
        [-9.5, -3.6],
        [-9.5, -1.8],
        [-5.6, -3.6],
        [-5.6, -1.8],
        [-7.5, -3.6],
        [-7.5, -1.8]
      ])
        pipe(se, v3(x, 0, z), v3(x, 1.0, z), 0.04, 'elGreen', NS);
      for (const z of [-3.6, -1.8]) {
        pipe(se, v3(-5.6, 1.0, z), v3(-5.6, 2.2, z), 0.04, 'elGreen', NS);
        ball(se, v3(-5.6, 2.38, z), 0.17, 'globeGreen', { glow: true });
      }
      pic(se, v3(-5.65, 1.55, -2.7), 1.5, 0.5, -Math.PI / 2, 'signSubway', { solid: false });
    }

    // ---- the blocks: the north side of the avenue (the walk-up with the water tower is the roof drop) and the south side
    block('Corner Tower', -XW, -30.4, -24, -4, 24, 'nycBrickTan', 1);
    const walk = block('Walk-up', -30.4, -6, -22, -4, 16, 'nycBrick', 1);
    block('Laundromat', -6, 10.4, -20, -4, 9, 'nycBrickTan', 1);
    block('Billboard Building', 10.4, 24.4, -22, -4, 20, 'nycConcrete', 1);
    block('Pawn & Loan', 24.4, XW, -24, -4, 13, 'nycBrick', 1);
    block('Tenement West', -XW, -31.5, 16, 34, 18, 'nycBrick', -1);
    block('Tenement', -31.5, -10.6, 16, 32, 14, 'nycBrickTan', -1);
    block('Pharmacy', -10.6, -0.4, 16, 30, 10, 'nycConcrete', -1);
    block('Rowhouse', 4, 19.6, 26, 42, 18, 'nycBrick', -1, { noShops: true });
    block('East Walk-up', 44.4, XW, 20, 42, 16, 'nycBrickTan', -1, { noShops: true });
    // the billboard on its roof, facing the avenue
    {
      const bb = O('Slackvegan Billboard', 'overunder', { obstacle: { a: v3(12.4, 0, -8), b: v3(22.9, 0, -8), under: 24.2, over: 28.2 } });
      for (const x of [13.5, 21.8]) pipe(bb, v3(x, 20, -8), v3(x, 24.2, -8), 0.12, 'darkMetal');
      box(bb, v3(17.65, 26.2, -8), v3(5.3, 2.0, 0.12), 'darkMetal', 0, 0, 0, NS);
      pic(bb, v3(17.65, 26.2, -7.85), 10.4, 3.8, 0, 'signSlackvegan', { solid: false });
      surf(bb, HARD);
    }
    // the deck-side neon on the Pawn & Loan, a diner's blade sign on the walk-up (the first of the drop gates hangs from it)
    {
      const pn = O('Pawn Sign', 'deco');
      pic(pn, v3(34, 7.6, -3.94), 6, 1.4, 0, 'signPawn', { solid: false });
    }

    // ---- 2 the Bakery & Deli run, and the bodega on the corner (with its cat): a three-storey brick row above the shops
    const SF = 16,
      ST = 0.3;
    {
      const up = O('Shop Row', 'building', { wallNormal: v3(0, 0, -1), tall: 12, perchHeight: 12 });
      box(up, v3(9.8, 7.8, 21), v3(9.8, 4.2, 5), 'nycBrick');
      box(up, v3(9.8, 12.02, 21), v3(9.79, 0.02, 4.99), 'roofTar', 0, 0, 0, NS);
      const back = O('Shop Row Back', 'deco');
      box(back, v3(7, 1.8, 22.6), v3(7, 1.8, 3.4), 'nycBrick', 0, 0, 0, NS);
      box(back, v3(16.8, 1.8, 23), v3(2.8, 1.8, 3), 'nycBrick', 0, 0, 0, NS);
      box(back, v3(14.05, 1.8, 18.1), v3(0.06, 1.8, 2.0), 'nycBrick', 0, 0, 0, NS);
      const cap = O('Shop Row Parapet', 'deco');
      box(cap, v3(9.8, 12.45, 16.15), v3(9.8, 0.45, 0.15), 'nycTrim', 0, 0, 0, NS);
      const fr = O('Shopfronts', 'deco'),
        holes = [
          { a: 0.8, b: 6.4, y0: 0.6, y1: 2.9 },
          { a: 6.8, b: 7.9, y0: 0, y1: 2.5 },
          { a: 8.8, b: 12.2, y0: 0.6, y1: 2.9 },
          { a: 12.5, b: 13.7, y0: 0, y1: 2.5 },
          { a: 14.4, b: 15.6, y0: 0.6, y1: 2.6 },
          { a: 15.9, b: 17.5, y0: 0, y1: 2.45 },
          { a: 17.8, b: 19.2, y0: 0.6, y1: 2.6 }
        ];
      wall(fr, 'x', SF, -0.4, 19.6, 0, 3.6, ST, holes, 'shopFront');
      wall(fr, 'z', 19.6, SF, 20, 0, 3.6, ST, [{ a: 17, b: 19.3, y0: 0.6, y1: 2.6 }], 'shopFront');
      box(fr, v3(-0.25, 1.8, 18), v3(0.15, 1.8, 2), 'nycBrick', 0, 0, 0, NS);
      // the windows: bread trays glowing in the bakery, meats and cheese in the deli, the bodega's crowded shelves; glass over them
      const wn = O('Shop Windows', 'deco');
      pic(wn, v3(3.6, 1.75, SF + 0.35), 5.6, 2.3, Math.PI, 'winBakery', { solid: false });
      pic(wn, v3(10.5, 1.75, SF + 0.35), 3.4, 2.3, Math.PI, 'winDeli', { solid: false });
      pic(wn, v3(7.35, 1.25, SF + 0.2), 1.1, 2.5, Math.PI, 'doorBakery', { solid: false, glow: false });
      pic(wn, v3(13.1, 1.25, SF + 0.2), 1.2, 2.5, Math.PI, 'doorDeli', { solid: false, glow: false });
      for (const [a, b] of [
        [0.8, 6.4],
        [8.8, 12.2],
        [6.8, 7.9],
        [12.5, 13.7]
      ]) {
        const g = makeBox(v3((a + b) / 2, 1.6, SF + 0.05), v3((b - a) / 2, 1.4, 0.02));
        g.leaf = true;
        wn.prims.push(g);
        wn.vis.push({
          shape: 'box',
          c: v3((a + b) / 2, 1.6, SF + 0.05),
          h: v3((b - a) / 2, 1.4, 0.02),
          mat: 'carGlass',
          euler: [0, 0, 0],
          alpha: true
        });
      }
      // signs and awnings (soft: a duct bounces off canvas)
      pic(fr, v3(3.6, 3.25, SF - 0.2), 5.4, 0.62, Math.PI, 'signBakery', { solid: false });
      pic(fr, v3(11.2, 3.25, SF - 0.2), 4.2, 0.62, Math.PI, 'signDeli', { solid: false });
      for (const [x0, x1, m] of [
        [0.4, 7.9, 'awnRed'],
        [8.5, 13.8, 'awnGreen'],
        [14.2, 19.4, 'awnBlue']
      ]) {
        const aw = O('Awning', 'deco');
        box(aw, v3((x0 + x1) / 2, 2.98, SF - 0.8), v3((x1 - x0) / 2, 0.04, 0.85), m, 0, -0.34, 0);
        box(aw, v3((x0 + x1) / 2, 2.62, SF - 1.62), v3((x1 - x0) / 2, 0.2, 0.02), m, 0, 0, 0, NS);
        surf(aw, SOFT);
      }
      // the bodega: open door, neon in the window, shelves, a counter, the cat
      const bo = O('Bodega', 'deco');
      pic(bo, v3(16.9, 3.4, SF - 0.25), 4.6, 0.45, Math.PI, 'signBodega', { solid: false });
      pic(bo, v3(15.0, 1.65, SF + 0.18), 1.1, 0.9, Math.PI, 'signOpen', { solid: false });
      pic(bo, v3(18.5, 1.6, SF + 0.18), 1.2, 0.8, Math.PI, 'signSpider', { solid: false });
      for (let i = 0; i < 3; i++) box(bo, v3(17, 0.4 + i * 0.7, 19.6), v3(2.4, 0.04, 0.35), 'oldWood', 0, 0, 0, NS);
      for (const x of [14.65, 19.35]) box(bo, v3(x, 1.15, 19.6), v3(0.04, 1.15, 0.35), 'oldWood', 0, 0, 0, NS);
      {
        let sd = 4471;
        const r2 = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
        for (let i = 0; i < 54; i++) rnd(); // the map's own stream advances as it did (18 goods × 3 draws), so nothing after this moves
        // goods standing ON the shelves, side by side (owner, 2026-11-20: they clipped through the boards and each other)
        let k = 0;
        for (let sh = 0; sh < 3; sh++) {
          const top = 0.44 + sh * 0.7;
          for (let x = 14.75; ; ) {
            const hw = 0.07 + r2() * 0.08,
              hh = 0.07 + r2() * 0.09;
            if (x + 2 * hw > 19.25) break;
            box(
              bo,
              v3(x + hw, top + hh, 19.5 + (r2() - 0.5) * 0.12),
              v3(hw, hh, 0.07 + r2() * 0.04),
              ['paintRed', 'plasticYellow', 'paintBlue', 'paintGreen', 'paintOrange'][k++ % 5],
              0,
              0,
              0,
              { noCollide: true }
            );
            x += 2 * hw + 0.03 + r2() * 0.08;
          }
        }
      }
      box(bo, v3(15.2, 0.5, 18), v3(0.45, 0.5, 1.2), 'oldWood');
      box(bo, v3(15.2, 1.02, 17.5), v3(0.2, 0.02, 0.25), 'radio', 0, 0, 0, { noCollide: true });
      gapO('Bodega Door', v3(16.7, 1.525, SF), v3(0, 0, 1), v3(1, 0, 0), 0.7, 0.875); // above the cat
      // the bodega's windows are solid, clear glass (owner, 2026-11-20): the two either side of the door and the one round the corner
      for (const [c, h] of [
        [v3(15.0, 1.6, SF + 0.05), v3(0.6, 1.0, 0.02)],
        [v3(18.5, 1.6, SF + 0.05), v3(0.7, 1.0, 0.02)],
        [v3(19.6 - 0.05, 1.6, 18.15), v3(0.02, 1.0, 1.15)]
      ]) {
        const g = makeBox(c, h);
        g.leaf = true;
        bo.prims.push(g);
        bo.vis.push({ shape: 'box', c, h, mat: 'carGlass', euler: [0, 0, 0], alpha: true });
      }
      lamp('Bodega Light', v3(17, 3.2, 18.2), 0xfff0d0, 4, 7);
      lamp('Bakery Glow', v3(3.6, 2.6, 15.2), 0xffb060, 5, 9);
    }
    // the bodega cat: completely static, extremely judgmental. Hitting it costs you spiritually (play.js: a meow and a burst)
    together(() => {
      const x = 16.7,
        z = SF + 0.05,
        cat = O('Bodega Cat', 'deco', { cat: true });
      ball(cat, v3(x, 0.16, z), 0.17, 'catFur');
      ball(cat, v3(x, 0.3, z - 0.07), 0.12, 'catFur');
      ball(cat, v3(x, 0.45, z - 0.11), 0.105, 'catFur');
      for (const s of [-1, 1])
        pipe(cat, v3(x + s * 0.05, 0.52, z - 0.12), v3(x + s * 0.075, 0.62, z - 0.13), 0.03, 'catFur', { noCollide: true, cone: true });
      for (const s of [-1, 1]) ball(cat, v3(x + s * 0.04, 0.47, z - 0.2), 0.02, 'catEye', { noCollide: true, glow: true });
      pipe(cat, v3(x + 0.12, 0.05, z + 0.08), v3(x + 0.26, 0.08, z - 0.12), 0.03, 'catFur', { noCollide: true });
      for (const s of [-1, 1]) ball(cat, v3(x + s * 0.06, 0.04, z - 0.15), 0.045, 'catWhite', { noCollide: true });
    });
    // the low gate between the bakery window and the deli door, the dangling FRESH sign, the hanging plants, boxes
    {
      const g = frame('Bakery Low Gate', 8.15, 14.1, 2.2, 1.35, 'z', 'gateOrange', 'neonMagenta');
      surf(g, HARD);
    }
    {
      const fs = O('Fresh Sign', 'deco');
      pic(fs, v3(3.2, 2.15, 14.55), 1.3, 0.48, Math.PI, 'signFresh', { both: true, surf: SOFT });
      for (const dx of [-0.55, 0.55]) hang(fs, v3(3.2 + dx, 2.39, 14.55), v3(3.2 + dx, 2.7, 14.55));
    }
    for (const x of [9.6, 12.4]) {
      const pl = O('Hanging Plant', 'deco');
      ball(pl, v3(x, 2.0, 14.6), 0.24, 'leaves', { leafSolid: true });
      pipe(pl, v3(x, 1.76, 14.6), v3(x, 1.95, 14.6), 0.2, 'terracotta', { noCollide: true });
      hang(pl, v3(x, 2.2, 14.6), v3(x, 2.68, 14.6));
      surf(pl, SOFT);
    }
    {
      const cb = O('Cardboard Boxes', 'deco');
      for (const [x, y, z, s] of [
        [14.0, 0.3, 15.2, 0.3],
        [14.05, 0.82, 15.2, 0.22],
        [13.4, 0.25, 15.4, 0.25],
        [-1.0, 0.3, 15.2, 0.3],
        [-0.9, 0.82, 15.1, 0.22]
      ])
        box(cb, v3(x, y, z), v3(s * 1.2, s, s), 'cardboard', rnd() * 0.5);
      surf(cb, SOFT);
    }

    // ---- 3 + 4 + 5 the skyscraper: round voids into two sky lobbies, the Spine (a 6 x 6 m shaft) down the middle, the lobby's
    // round arch out to the avenue; its fire escape climbs the west face from the cross street
    const X0 = 26,
      X1 = 44,
      Z0 = 20,
      Z1 = 38,
      H = 48,
      T = 0.5,
      SX0 = 32,
      SX1 = 38,
      SZ0 = 26,
      SZ1 = 32,
      ST2 = 0.4,
      YA = 21.5,
      YB = 35.2;
    const tower = O('Spine Tower', 'building', { wallNormal: v3(-1, 0, 0), tall: H, perchHeight: H });
    wall(
      tower,
      'x',
      Z0,
      X0 + T / 2,
      X1 - T / 2,
      0,
      H + 1,
      T,
      [
        { u: 35, y: 3.4, r: 3.0 },
        { u: 30.6, y: YA, r: 2.5 },
        { u: 39.4, y: YA, r: 2.5 },
        { u: 35, y: YB, r: 2.4 }
      ],
      'brutal'
    );
    wall(tower, 'x', Z1, X0 + T / 2, X1 - T / 2, 0, H + 1, T, [{ u: 35, y: YA, r: 2.5 }], 'brutal');
    wall(
      tower,
      'z',
      X0,
      Z0 - T / 2,
      Z1 + T / 2,
      0,
      H + 1,
      T,
      [
        { u: 29, y: YA, r: 2.6 },
        { u: 29, y: YB, r: 2.4 }
      ],
      'brutal'
    );
    wall(tower, 'z', X1, Z0 - T / 2, Z1 + T / 2, 0, H + 1, T, [{ u: 29, y: YA, r: 2.5 }], 'brutal');
    {
      const fl = O('Spine Tower Floors', 'deco'),
        hole = { x0: SX0 - ST2, x1: SX1 + ST2, z0: SZ0 - ST2, z1: SZ1 + ST2 },
        ix0 = X0 + T / 2,
        ix1 = X1 - T / 2,
        iz0 = Z0 + T / 2,
        iz1 = Z1 - T / 2;
      for (const [y, th] of [
        [7.5, 0.5],
        [18, 0.4],
        [25.4, 0.4],
        [32.4, 0.4],
        [38.4, 0.4],
        [H, 0.5]
      ])
        slab(fl, ix0, ix1, iz0, iz1, y, th, hole, y === 18 || y === 32.4 ? 'lobbyFloor' : 'nycConcrete');
      // the shaft's walls from the lobby ceiling to the roof, with round openings onto the two sky lobbies
      const sh = O('The Spine', 'wall', { wallNormal: v3(1, 0, 0), tall: H });
      wall(
        sh,
        'z',
        SX0 - ST2 / 2,
        SZ0 - ST2,
        SZ1 + ST2,
        7.5,
        H + 1,
        ST2,
        [
          { u: 29, y: YA, r: 2.0 },
          { u: 29, y: YB, r: 1.9 }
        ],
        'shaftWall',
        'neonCyanTrim'
      );
      wall(sh, 'z', SX1 + ST2 / 2, SZ0 - ST2, SZ1 + ST2, 7.5, H + 1, ST2, [{ u: 29, y: YA, r: 2.0 }], 'shaftWall', 'neonCyanTrim');
      wall(
        sh,
        'x',
        SZ0 - ST2 / 2,
        SX0,
        SX1,
        7.5,
        H + 1,
        ST2,
        [
          { u: 35, y: YA, r: 2.0 },
          { u: 35, y: YB, r: 1.9 }
        ],
        'shaftWall',
        'neonCyanTrim'
      );
      wall(sh, 'x', SZ1 + ST2 / 2, SX0, SX1, 7.5, H + 1, ST2, [{ u: 35, y: YA, r: 2.0 }], 'shaftWall', 'neonCyanTrim');
      // round openings are gaps (the inscribed square)
      const rg = (name, c, n, u, r) => gapO(name, c, n, u, (r - 0.42) / Math.SQRT2, (r - 0.42) / Math.SQRT2); // the square inside the round trim
      rg('Lobby Arch', v3(35, 3.4, Z0), v3(0, 0, 1), v3(1, 0, 0), 3.0);
      rg('Circular Gap North A1', v3(30.6, YA, Z0), v3(0, 0, 1), v3(1, 0, 0), 2.5);
      rg('Circular Gap North A2', v3(39.4, YA, Z0), v3(0, 0, 1), v3(1, 0, 0), 2.5);
      rg('Circular Gap North B', v3(35, YB, Z0), v3(0, 0, 1), v3(1, 0, 0), 2.4);
      rg('Circular Gap South A', v3(35, YA, Z1), v3(0, 0, 1), v3(1, 0, 0), 2.5);
      rg('Circular Gap West A', v3(X0, YA, 29), v3(1, 0, 0), v3(0, 0, 1), 2.6);
      rg('Circular Gap West B', v3(X0, YB, 29), v3(1, 0, 0), v3(0, 0, 1), 2.4);
      rg('Circular Gap East A', v3(X1, YA, 29), v3(1, 0, 0), v3(0, 0, 1), 2.5);
      for (const [n, c, nn, u] of [
        ['West', v3(SX0 - 0.2, YA, 29), v3(1, 0, 0), v3(0, 0, 1)],
        ['East', v3(SX1 + 0.2, YA, 29), v3(1, 0, 0), v3(0, 0, 1)],
        ['North', v3(35, YA, SZ0 - 0.2), v3(0, 0, 1), v3(1, 0, 0)],
        ['South', v3(35, YA, SZ1 + 0.2), v3(0, 0, 1), v3(1, 0, 0)]
      ])
        rg(`Spine Window ${n} A`, c, nn, u, 2.0);
      rg('Spine Window West B', v3(SX0 - 0.2, YB, 29), v3(1, 0, 0), v3(0, 0, 1), 1.9);
      rg('Spine Window North B', v3(35, YB, SZ0 - 0.2), v3(0, 0, 1), v3(1, 0, 0), 1.9);
      gapO('Spine Top', v3(35, H + 0.6, 29), v3(0, 1, 0), v3(1, 0, 0), 2.9, 2.9);
      gapO('Spine Bottom', v3(35, 7.25, 29), v3(0, 1, 0), v3(1, 0, 0), 2.9, 2.9);
    }
    // the slalom inside the Spine: flat gates hung from the shaft walls at different heights, offset in turn
    [
      [43.5, 35, 29],
      [40.5, 36.4, 30.2],
      [29.8, 33.6, 29.4],
      [27.4, 36.4, 28.0],
      [15.2, 35, 30.6],
      [11.2, 35, 27.4]
    ].forEach(([y, x, z], i) => {
      const g = gate(`Spine Gate ${i + 1}`, v3(x, y, z), 1.7, 1.7, 'y', 'gateOrange', 'neonCyan');
      for (const [dx, dz] of [
        [-0.92, -0.92],
        [0.92, 0.92],
        [-0.92, 0.92],
        [0.92, -0.92]
      ]) {
        const ax = x + dx,
          az = z + dz,
          wx = dx < 0 ? SX0 : SX1,
          wz = dz < 0 ? SZ0 : SZ1,
          toX = Math.abs(ax - wx) < Math.abs(az - wz);
        hang(g, v3(ax, y, az), toX ? v3(wx, y + 1.4, az) : v3(ax, y + 1.4, wz));
      }
    });
    {
      const sg = O('Spine Sign', 'deco');
      pic(sg, v3(35, 7.8, Z0 - 0.3), 5, 1.0, Math.PI, 'signSpine', { solid: false });
    }
    // inside: the lobby (a desk, round columns), sky lobby A and B (round columns, benches); light through the west voids
    {
      const lb = O('Lobby Desk', 'deco');
      box(lb, v3(30, 0.55, 33), v3(2, 0.55, 0.6), 'marbleDark');
      box(lb, v3(30, 1.12, 33), v3(2.05, 0.03, 0.65), 'brass', 0, 0, 0, NS);
    }
    for (const [x, z] of [
      [29.2, 23.2],
      [40.8, 23.2],
      [29.2, 34.8],
      [40.8, 34.8]
    ]) {
      for (const [y0, y1] of [
        [0, 7],
        [18, 25],
        [32.4, 38]
      ]) {
        const c = O('Tower Column', 'pole');
        pipe(c, v3(x, y0, z), v3(x, y1, z), 0.24, 'columnConcrete');
        surf(c, HARD);
      }
    }
    for (const [y, z] of [
      [18, 36.4],
      [32.4, 21.6]
    ]) {
      const b = O('Sky Lobby Bench', 'deco');
      box(b, v3(35, y + 0.23, z), v3(1.6, 0.23, 0.3), 'marbleDark');
    }
    lamp('Lobby Light', v3(35, 6.6, 24), 0xffe4c0, 6, 12);
    lamp('Sky Lobby A', v3(35, 24.6, 23), 0xfff0e0, 5, 12);
    lamp('Spine Glow', v3(35, 30, 29), 0x7af0ff, 5, 10);
    {
      const ls = O('Light Shafts', 'deco');
      pipe(ls, v3(X0 - 0.4, YA, 29), v3(36, YA - 2.4, 30.5), 1.9, 'lightShaft', { noCollide: true, glow: true, alpha: true });
      pipe(ls, v3(X0 - 0.4, YB, 29), v3(33, YB - 1.6, 30), 1.7, 'lightShaft', { noCollide: true, glow: true, alpha: true });
    }
    // the fire escape: five landings up the west face, zigzag stairs between them inside its rail, square gates hung off it
    together(() => {
      const fe = O('Fire Escape', 'deco'),
        xa = X0 - T / 2,
        xo = xa - 1.25,
        xm = (xa + xo) / 2,
        ys = [3.6, 7.2, 10.8, 14.4, 18.0];
      ys.forEach((y, k) => {
        box(fe, v3(xm, y, 29), v3(0.62, 0.04, 6), 'iron');
        pipe(fe, v3(xo, y + 1.0, 23), v3(xo, y + 1.0, 35), 0.025, 'iron', NS);
        for (let z = 23; z <= 35.01; z += 1.5) pipe(fe, v3(xo, y, z), v3(xo, y + 1.0, z), 0.018, 'iron', NS);
        for (const z of [23, 35]) pipe(fe, v3(xo, y + 1.0, z), v3(xa, y + 1.0, z), 0.025, 'iron', NS);
        if (k) {
          const up = k % 2,
            za = up ? 33.5 : 24.5,
            zb = up ? 25.5 : 32.5,
            y0 = ys[k - 1],
            L = Math.hypot(zb - za, y - y0) / 2,
            ang = Math.atan2(y - y0, zb - za);
          box(fe, v3(xa - 0.33, (y + y0) / 2, (za + zb) / 2), v3(0.28, 0.03, L), 'iron', 0, -ang, 0, NS);
        }
      });
      for (const [x, y] of [
        [xo, 3.6],
        [xa - 0.05, 3.6]
      ])
        pipe(fe, v3(x, 0.0, 34.9), v3(x, y, 34.9), 0.02, 'iron', NS);
      surf(fe, HARD);
    });
    [
      [2.0, 24.0],
      [5.4, 34.0],
      [9.0, 24.0],
      [12.6, 34.0],
      [16.2, 24.0]
    ].forEach(([y, z], i) => {
      const xg = X0 - T / 2 - 2.15;
      const g = gate(`Fire Escape Gate ${i + 1}`, v3(xg, y, z), 1.5, 1.5, 'z', 'gateOrange', 'neonLime');
      if (y > 3) {
        const yl = [3.6, 7.2, 10.8, 14.4, 18.0].filter(q => q < y).pop();
        pipe(g, v3(xg + 0.81, y - 0.6, z), v3(X0 - T / 2 - 1.25, yl + 0.02, z), 0.03, 'iron', NS);
        pipe(g, v3(xg + 0.81, y + 0.6, z), v3(X0 - T / 2 - 1.25, yl + 1.0, z), 0.03, 'iron', NS);
      } else for (const dx of [-0.81, 0.81]) pipe(g, v3(xg + dx, 0, z), v3(xg + dx, y - 0.81, z), 0.04, 'gateOrange', NS);
    });
    // laundry lines across the cross street, south of the fire escape (soft: they give)
    for (const [y, z] of [
      [8.6, 36.6],
      [10.6, 37.4],
      [12.4, 36.2]
    ]) {
      const ln = bar('Laundry Line', v3(19.6, y, z), v3(X0 - T / 2, y + 0.15, z), 0.015, 'chain');
      surf(ln, SOFT);
      const cl = O('Laundry', 'deco');
      for (let x = 20.4; x < 25; x += 0.75 + rnd() * 0.5) {
        const w = 0.25 + rnd() * 0.25,
          h = 0.35 + rnd() * 0.4;
        box(
          cl,
          v3(x, y - h / 2 + (0.05 * (x - 19.6)) / 6, z),
          v3(w, h / 2, 0.01),
          ['cloth1', 'cloth2', 'cloth3', 'cloth4'][Math.floor(rnd() * 4)],
          0,
          0,
          0,
          NS
        );
      }
      surf(cl, SOFT);
    }
    {
      const pc = O('Parked Car', 'deco');
      for (const z of [28, 33.6, 39]) {
        box(pc, v3(20.9, 0.62, z), v3(0.9, 0.36, 2.3), 'carSilver');
        box(pc, v3(20.9, 1.2, z + 0.2), v3(0.82, 0.25, 1.25), 'carGlass');
        for (const dz of [-1.45, 1.45]) pipe(pc, v3(20.0, 0.33, z + dz), v3(21.8, 0.33, z + dz), 0.32, 'rubberBlack', NS);
      }
      surf(pc, HARD);
    }

    // ---- the subway station under the avenue (owner, 2026-11-19): down the stairs on the north sidewalk, a tiled hall with two
    // platforms, columns (poles), turnstiles, and a parked two-car train with every door open, end doors too: fly through it.
    // The ground plane is skipped over its footprint (world.groundHoles, the physics hook in sim.js; absent on other maps) and
    // the street is a slab over it, open only at the stair (world.groundCuts: where worldview.js cuts the ground mesh).
    const HID = -0.14; // what is drawn under the street stops this far down (nothing near the ground's own plane)
    const SUB = { y: -6, pit: -7.2, ceil: -0.45, top: -0.02, x0: -31, x1: 5.2, z0: -1.65, z1: 13 },
      OPEN = { x0: -9.5, x1: -5.6, z0: -3.5, z1: -1.9 },
      CORR = { x0: -20.5, x1: -5.4, z0: -3.75, z1: -1.65 };
    const groundHoles = [
        { x0: CORR.x0 - 0.3, x1: CORR.x1 + 0.1, z0: CORR.z0 - 0.1, z1: CORR.z1 + 0.05 },
        { x0: SUB.x0 - 0.3, x1: SUB.x1 + 0.3, z0: SUB.z0 - 0.3, z1: SUB.z1 + 0.3 }
      ],
      groundCuts = [OPEN];
    together(() => {
      const st = O('Subway Station', 'building', { wallNormal: v3(0, 0, 1), tall: 6 }),
        B = (x0, x1, y0, y1, z0, z1, mat, opt = NS) => {
          if (x1 - x0 > 0.005 && y1 - y0 > 0.005 && z1 - z0 > 0.005)
            box(st, v3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, 0, 0, 0, opt);
        };
      // the street over it: a slab 2 cm under the ground's paint, open at the stair. It collides up to there but is drawn only
      // up to 14 cm down (owner: "the subway glitches through the street": its top flickered against the ground far away), and a
      // thin rim lines the opening from the street down to the slab
      const CL = (x0, x1, z0, z1) => {
        B(x0, x1, SUB.ceil, SUB.top, z0, z1, 'stationCeil', { noSurvey: true, noDraw: true });
        B(x0, x1, SUB.ceil, HID, z0, z1, 'stationCeil', { noSurvey: true, noCollide: true });
      };
      CL(CORR.x0 - 0.2, OPEN.x0, CORR.z0, CORR.z1);
      CL(OPEN.x1, CORR.x1 + 0.1, CORR.z0, CORR.z1);
      CL(OPEN.x0, OPEN.x1, CORR.z0, OPEN.z0);
      CL(OPEN.x0, OPEN.x1, OPEN.z1, CORR.z1);
      CL(SUB.x0 - 0.2, SUB.x1 + 0.2, SUB.z0, SUB.z1 + 0.2);
      for (const [x0, x1, z0, z1] of [
        [OPEN.x0, OPEN.x1, OPEN.z0, OPEN.z0 + 0.012],
        [OPEN.x0, OPEN.x1, OPEN.z1 - 0.012, OPEN.z1],
        [OPEN.x0, OPEN.x0 + 0.012, OPEN.z0, OPEN.z1]
      ])
        B(x0, x1, SUB.ceil, -0.004, z0, z1, 'nycConcrete', { noSurvey: true, noCollide: true });
      // the stairs: down west from the sidewalk to a landing, walls either side, then into the hall. The landing runs 5.5 m on past the
      // last step and opens 7.5 m wide into the hall (owner, 2026-11-20: it was 1.2 m, straight into a wall: "abrupt")
      const N = 24,
        run = 0.39,
        rise = 0.25;
      for (let i = 0; i < N; i++) {
        const xa = OPEN.x1 - (i + 1) * run,
          xb = OPEN.x1 - i * run;
        B(xa, xb, SUB.y - 0.5, -rise * (i + 1), CORR.z0 + 0.15, CORR.z1 - 0.15, 'stairStone');
      }
      B(CORR.x0, OPEN.x1 - N * run, SUB.y - 0.5, SUB.y, CORR.z0, CORR.z1, 'stationFloor');
      B(CORR.x0, CORR.x1, SUB.y - 0.5, HID, CORR.z0 - 0.15, CORR.z0, 'subwayTile');
      B(CORR.x0 - 0.2, CORR.x0, SUB.y - 0.5, HID, CORR.z0, CORR.z1, 'subwayTile');
      B(-13, CORR.x1, SUB.y - 0.5, HID, CORR.z1, CORR.z1 + 0.15, 'subwayTile');
      B(OPEN.x1, CORR.x1 + 0.1, SUB.y - 0.5, HID, CORR.z0, CORR.z1, 'subwayTile');
      B(OPEN.x1 - 0.012, OPEN.x1, SUB.ceil, -0.004, OPEN.z0, OPEN.z1, 'subwayTile', { noSurvey: true, noCollide: true });
      // the hall: platforms either side of the track pit, tiled walls, dark tunnel mouths at both ends
      B(SUB.x0, SUB.x1, SUB.y - 0.5, SUB.y, SUB.z0, 4.2, 'stationFloor');
      B(SUB.x0, SUB.x1, SUB.y - 0.5, SUB.y, 8.8, SUB.z1, 'stationFloor');
      B(SUB.x0, SUB.x1, SUB.pit - 0.4, SUB.pit, 4.2, 8.8, 'ballast');
      for (const z of [4.2, 8.8])
        B(SUB.x0, SUB.x1, SUB.y - 0.06, SUB.y + 0.005, z - (z < 6 ? 0.45 : 0), z + (z < 6 ? 0 : 0.45), 'platformEdge', {
          noSurvey: true,
          noCollide: true
        });
      B(SUB.x0, CORR.x0, SUB.pit, HID, SUB.z0 - 0.2, SUB.z0, 'subwayTile');
      B(-13, SUB.x1, SUB.pit, HID, SUB.z0 - 0.2, SUB.z0, 'subwayTile');
      B(SUB.x0, SUB.x1, SUB.pit, HID, SUB.z1, SUB.z1 + 0.2, 'subwayTile');
      for (const [xa, xb] of [
        [SUB.x0 - 0.2, SUB.x0],
        [SUB.x1, SUB.x1 + 0.2]
      ]) {
        B(xa, xb, SUB.pit, HID, SUB.z0, 4.2, 'subwayTile');
        B(xa, xb, SUB.pit, HID, 8.8, SUB.z1, 'subwayTile');
        B(xa, xb, SUB.pit, HID, 4.2, 8.8, 'tunnelBlack');
      }
      for (const z of [SUB.z0 + 0.03, SUB.z1 - 0.03])
        for (const x of [-26, -2]) pic(st, v3(x, -2.6, z), 4.4, 0.7, z < 0 ? 0 : Math.PI, 'signStation', { solid: false, glow: false });
      pic(st, v3(-14.6, -2.2, CORR.z0 + 0.03), 3.2, 0.6, 0, 'signStation', { solid: false, glow: false });
      // fluorescent tubes along the ceiling, and three real lights
      for (const z of [1.2, 6.5, 11])
        for (let x = SUB.x0 + 2; x < SUB.x1 - 1; x += 4) neon(st, v3(x, SUB.ceil - 0.05, z), v3(1.2, 0.04, 0.06), 'fluoro');
      for (let x = OPEN.x1 - 1; x > CORR.x0 + 0.5; x -= 3)
        neon(st, v3(x, SUB.ceil - 0.05, (CORR.z0 + CORR.z1) / 2), v3(0.06, 0.04, 0.6), 'fluoro');
      surf(st, HARD);
    });
    lamp('Station Light', v3(-23, -0.9, 6.5), 0xe4f0ff, 7, 16);
    lamp('Station Light', v3(-6, -0.9, 6.5), 0xe4f0ff, 7, 16);
    lamp('Stair Light', v3(-12, -0.9, -2.7), 0xe4f0ff, 4, 8);
    for (let x = -28; x <= 3; x += 5)
      for (const z of [3.7, 9.3]) {
        const c = O('Station Column', 'pole');
        pipe(c, v3(x, SUB.y, z), v3(x, SUB.ceil, z), 0.14, 'columnBlue');
        surf(c, HARD);
      }
    {
      const tg = O('Turnstiles', 'deco');
      for (const z of [-3.3, -2.4]) {
        box(tg, v3(-15.6, SUB.y + 0.5, z), v3(0.35, 0.5, 0.12), 'galv');
        pipe(tg, v3(-15.6, SUB.y + 0.9, z + 0.12), v3(-15.6, SUB.y + 0.9, z + 0.55), 0.025, 'galv', NS);
      }
      surf(tg, HARD);
    }
    // the parked train: two cars, both sides' doors open and the end doors too; seats, poles, lights inside
    for (const [x0, x1, n] of [
      [-27, -12.6, 1],
      [-12, 2.4, 2]
    ])
      together(() => {
        const car = O(`Subway Car ${n + 2}`, 'deco'),
          zc = 6.5,
          zA = zc - 1.75,
          zB = zc + 1.75,
          yF = SUB.y - 0.05,
          yR = SUB.y + 2.7,
          L = x1 - x0;
        box(car, v3((x0 + x1) / 2, yF - 0.1, zc), v3(L / 2, 0.1, 1.75), 'darkMetal', 0, 0, 0, NS);
        box(car, v3((x0 + x1) / 2, yR + 0.08, zc), v3(L / 2, 0.08, 1.75), 'carSteel', 0, 0, 0, NS);
        const doors = [0.14, 0.38, 0.62, 0.86].map(f => x0 + f * L),
          dh = [];
        for (const dx of doors) dh.push({ a: dx - 0.7, b: dx + 0.7, y0: yF, y1: yF + 2.0 });
        for (const z of [zA, zB]) {
          wall(car, 'x', z, x0, x1, yF, yR, 0.08, dh, 'carSteel');
          for (const dx of doors) gapO(`Subway Car ${n + 2} Door`, v3(dx, yF + 1.0, z), v3(0, 0, 1), v3(1, 0, 0), 0.62, 0.94);
          box(car, v3((x0 + x1) / 2, yF + 2.25, z + (z < zc ? -0.045 : 0.045)), v3(L / 2, 0.06, 0.005), 'paintPurple', 0, 0, 0, {
            noCollide: true
          });
        }
        for (const x of [x0, x1]) {
          wall(car, 'z', x, zA - 0.04, zB + 0.04, yF, yR, 0.1, [{ a: zc - 0.55, b: zc + 0.55, y0: yF, y1: yF + 2.0 }], 'carSteel');
          gapO(`Subway Car ${n + 2} End Door`, v3(x, yF + 1.0, zc), v3(1, 0, 0), v3(0, 0, 1), 0.48, 0.94);
        }
        for (let k = 0; k + 1 < doors.length; k++)
          for (const z of [zA + 0.3, zB - 0.3])
            box(
              car,
              v3((doors[k] + doors[k + 1]) / 2, yF + 0.45, z),
              v3((doors[k + 1] - doors[k]) / 2 - 0.85, 0.06, 0.22),
              'carSeat',
              0,
              0,
              0,
              NS
            );
        for (const dx of doors) pipe(car, v3(dx, yF, zc), v3(dx, yR, zc), 0.022, 'galv', NS);
        for (const z of [zA + 0.6, zB - 0.6])
          pipe(car, v3(x0 + 0.3, yR - 0.35, z), v3(x1 - 0.3, yR - 0.35, z), 0.015, 'galv', { noCollide: true });
        for (let x = x0 + 1.5; x < x1 - 1; x += 3) neon(car, v3(x, yR - 0.03, zc), v3(0.8, 0.02, 0.08), 'fluoro');
        for (const xb of [x0 + 2.2, x1 - 2.2])
          box(car, v3(xb, (SUB.pit + yF - 0.2) / 2, zc), v3(1.1, (yF - 0.2 - SUB.pit) / 2, 1.0), 'rubberBlack', 0, 0, 0, NS);
        surf(car, HARD);
      });
    {
      const tr = O('Subway Tracks', 'deco');
      for (const z of [5.78, 7.22])
        pipe(tr, v3(SUB.x0, SUB.pit + 0.08, z), v3(SUB.x1, SUB.pit + 0.08, z), 0.04, 'galv', { noCollide: true });
      for (let x = SUB.x0 + 0.4; x < SUB.x1; x += 0.8)
        box(tr, v3(x, SUB.pit + 0.03, 6.5), v3(0.11, 0.03, 1.2), 'oldWood', 0, 0, 0, { noCollide: true });
    }
    // ---- 7 the walk-up roof: the water tower on its stilts, AC units, a stair hut; a roof gate, then the drop gates to the finish
    {
      const RY = 16,
        wx = -15.5,
        wz = -13,
        wt = O('Water Tower', 'overunder', {
          obstacle: { a: v3(wx - 1.3, 0, wz), b: v3(wx + 1.3, 0, wz), under: RY + 3.4, over: RY + 8.6 }
        });
      for (const [dx, dz] of [
        [-1.3, -1.3],
        [1.3, -1.3],
        [-1.3, 1.3],
        [1.3, 1.3]
      ])
        pipe(wt, v3(wx + dx, RY, wz + dz), v3(wx + dx * 0.85, RY + 3.4, wz + dz * 0.85), 0.1, 'iron');
      for (const s of [-1, 1]) {
        pipe(wt, v3(wx - 1.3, RY + 1.6, wz + s * 1.25), v3(wx + 1.3, RY + 1.6, wz + s * 1.25), 0.04, 'iron', NS);
        pipe(wt, v3(wx + s * 1.25, RY + 1.6, wz - 1.3), v3(wx + s * 1.25, RY + 1.6, wz + 1.3), 0.04, 'iron', NS);
      }
      box(wt, v3(wx, RY + 3.45, wz), v3(1.75, 0.08, 1.75), 'oldWood', 0, 0, 0, NS);
      // the tank (owner, 2026-11-26: "invisible collision"): one capsule r 1.6 put round ends 1.6 m above the tank's top and below its floor,
      // so the quad hit air over the roof. Now drawn as before but solid only where it is drawn: 16 staves round the wall, a core,
      // a lid under the roof, and the roof cone as stacked flat octagons, every corner inside the drawn cone.
      {
        const T0 = RY + 3.53,
          T1 = RY + 7.3,
          NSD = { noDraw: true, noSurvey: true };
        pipe(wt, v3(wx, T0, wz), v3(wx, T1, wz), 1.6, 'towerWood', { noCollide: true });
        for (let k = 0; k < 16; k++) {
          const a = (k * Math.PI) / 8,
            cx = wx + Math.cos(a) * 1.35,
            cz = wz + Math.sin(a) * 1.35;
          pipe(wt, v3(cx, T0 + 0.25, cz), v3(cx, T1 - 0.25, cz), 0.25, 'towerWood', NSD);
        }
        pipe(wt, v3(wx, T0 + 1.35, wz), v3(wx, T1 - 1.35, wz), 1.35, 'towerWood', NSD);
        for (const ry of [0, Math.PI / 4]) {
          box(wt, v3(wx, T1 - 0.05, wz), v3(1.13, 0.05, 1.13), 'towerWood', ry, 0, 0, NSD);
          box(wt, v3(wx, T0 + 0.05, wz), v3(1.13, 0.05, 1.13), 'towerWood', ry, 0, 0, NSD);
        }
        pipe(wt, v3(wx, RY + 7.25, wz), v3(wx, RY + 8.6, wz), 1.78, 'roofDark', { cone: true, noCollide: true });
        for (let i = 0; i < 6; i++) {
          const y0 = RY + 7.25 + i * 0.225,
            y1 = y0 + 0.225,
            r = (1.78 * (1 - (y1 - RY - 7.25) / 1.35)) / Math.SQRT2;
          if (r < 0.04) break;
          for (const ry of [0, Math.PI / 4]) box(wt, v3(wx, (y0 + y1) / 2, wz), v3(r, 0.1125, r), 'roofDark', ry, 0, 0, NSD);
        }
      }
      for (const y of [RY + 4.3, RY + 5.6, RY + 6.8]) pipe(wt, v3(wx, y, wz), v3(wx, y + 0.06, wz), 1.63, 'iron', { noCollide: true });
      surf(wt, HARD);
      const ac = O('AC Units', 'deco');
      for (const [x, z] of [
        [-22, -9],
        [-24.5, -9],
        [-9.5, -17],
        [-11.5, -8]
      ]) {
        box(ac, v3(x, RY + 0.6, z), v3(0.9, 0.6, 0.7), 'galv');
        box(ac, v3(x, RY + 1.22, z), v3(0.45, 0.02, 0.45), 'darkMetal', 0, 0, 0, { noCollide: true });
      }
      const hut = O('Stair Hut', 'building', { tall: 2.6 });
      box(hut, v3(-26.5, RY + 1.3, -18), v3(1.6, 1.3, 1.8), 'nycBrick');
      box(hut, v3(-26.5, RY + 2.63, -18), v3(1.65, 0.03, 1.85), 'roofTar', 0, 0, 0, NS);
      const g = gate('Roof Gate', v3(-27.4, RY + 1.6, -9), 2.2, 1.9, 'x');
      for (const dz of [-1.16, 1.16]) pipe(g, v3(-27.4, RY, -9 + dz), v3(-27.4, RY + 0.63, -9 + dz), 0.05, 'gateOrange', NS);
      // the diner's blade sign sticks out of the walk-up's face; the first drop gate hangs from it
      const ds = O('Diner Sign', 'deco');
      box(ds, v3(-28.6, 12.6, -2.95), v3(0.08, 1.6, 1.05), 'darkMetal', 0, 0, 0, NS);
      pic(ds, v3(-28.69, 12.6, -2.9), 1.8, 2.9, -Math.PI / 2, 'signDiner', { solid: false });
      pic(ds, v3(-28.51, 12.6, -2.9), 1.8, 2.9, Math.PI / 2, 'signDiner', { solid: false });
      pipe(ds, v3(-28.6, 14.3, -4), v3(-28.6, 14.3, -0.3), 0.05, 'darkMetal', NS);
      surf(ds, HARD);
      const d1 = gate('Drop Gate 1', v3(-29.4, 12.6, -0.6), 2.0, 1.8, 'z');
      for (const dx of [-1.06, 1.06]) hang(d1, v3(-29.4 + dx, 13.56, -0.6), v3(-28.6, 14.3, -0.6));
      const d2 = gate('Drop Gate 2', v3(-33.2, 4.9, 3.6), 2.0, 1.8, 'x');
      for (const dz of [-1.06, 1.06]) hang(d2, v3(-33.2, 5.86, 3.6 + dz), v3(-33.2, 6.54, 3.6 + dz));
    }
    // the finish: a glowing neon frame hung under the tracks, right over the start box
    {
      const FX = -38.5,
        zc = 6,
        w = 4.0,
        h = 2.3,
        yc = 4.9,
        fo = O('Finish Gate', 'overunder', {
          obstacle: { a: v3(FX, 0, zc - w / 2), b: v3(FX, 0, zc + w / 2), under: yc + h / 2, over: yc + h / 2 + 0.1 }
        });
      for (const [c, hh] of [
        [v3(FX, yc + h / 2 + 0.05, zc), v3(0.05, 0.05, w / 2 + 0.1)],
        [v3(FX, yc - h / 2 - 0.05, zc), v3(0.05, 0.05, w / 2 + 0.1)],
        [v3(FX, yc, zc - w / 2 - 0.05), v3(0.05, h / 2 + 0.1, 0.05)],
        [v3(FX, yc, zc + w / 2 + 0.05), v3(0.05, h / 2 + 0.1, 0.05)]
      ])
        box(fo, c, hh, 'neonMagenta', 0, 0, 0, { noSurvey: true, glow: true });
      for (const dz of [-w / 2, w / 2]) hang(fo, v3(FX, yc + h / 2 + 0.1, zc + dz), v3(FX, 6.54, zc + dz));
      pic(fo, v3(FX - 0.08, yc + h / 2 + 0.45, zc), 2.2, 0.55, -Math.PI / 2, 'signFinish', { solid: false });
      pic(fo, v3(FX + 0.08, yc + h / 2 + 0.45, zc), 2.2, 0.55, Math.PI / 2, 'signFinish', { solid: false });
      surf(fo, HARD);
      gapO('Finish Gate opening', v3(FX, yc, zc), v3(1, 0, 0), v3(0, 0, 1), w / 2 - 0.08, h / 2 - 0.08);
      lamp('Finish Neon', v3(FX + 0.5, 5.6, 6), 0xff40c8, 5, 10);
    }
    // ---- 6 the Tram Weave: gates hung under the cross beams, one standing on the deck west of the train
    [
      [25, 4.0],
      [15, 8.0],
      [5, 4.0],
      [-5, 8.0]
    ].forEach(([x, z], i) => {
      const g = gate(`Tram Weave Gate ${i + 1}`, v3(x - 0.5, 4.75, z), 2.2, 1.6, 'x', 'gateOrange', 'neonCyan');
      for (const dz of [-1.16, 1.16]) hang(g, v3(x - 0.5, 5.62, z + dz), v3(x - 0.2, 5.72, z + dz));
    });
    {
      const g = gate('Deck Gate', v3(-13, 8.15, 6), 2.6, 2.2, 'x', 'gateOrange', 'neonCyan');
      for (const dz of [-1.36, 1.36]) pipe(g, v3(-13, 6.66, 6 + dz), v3(-13, 6.99, 6 + dz), 0.06, 'gateOrange', NS);
    }

    return K.done({
      id: 'slackvegan',
      title: 'Slackvegan City',
      theme: 'nyc',
      zones,
      groundHoles,
      groundCuts,
      spawn: { pos: v3(-41, 0.03, 6), yaw: -Math.PI / 2 },
      bounds: { x: [-XW - 1, XW + 1], z: [-25, 43] }
    });
  }
  // =============================================================== The Training Room (owner, 2026-11-20)
  // A vast gray concrete box: no lore, no personality, no candy. High observation windows of pale, featureless light; flat
  // shadowless light; nothing moves. The west half is the trick bay (the Trick Park's lab-sheet obstacles: test bars, gap
  // gates, poles, a figure-8 pair, a ceiling slab, a wall, a dive tower, the open-air box, and a pilot figure); Train drops
  // the pilot in front of the one the trick needs (coachStation in coach.js). The east half is the training circuit: 1 the
  // Entry Straight, 2 the First 180, 3 the Center Cross, 4 the High Line, 5 the Precision Corridor, 6 the Return Loop with
  // its offset gate. Not in the Maps carousel (hidden): Train loads it and leaves it. The map is the same for every trick,
  // so a flight re-flies exactly.
  function buildTraining() {
    const K = kit(),
      { O, box } = K,
      { frame } = parts(K),
      zones = [];
    const X = 50,
      Z = 30,
      H = 18,
      T = 0.4;
    for (const [c, h, n, name] of [
      [v3(0, H / 2, -Z - T / 2), v3(X + T, H / 2, T / 2), v3(0, 0, 1), 'North Wall'],
      [v3(0, H / 2, Z + T / 2), v3(X + T, H / 2, T / 2), v3(0, 0, -1), 'South Wall'],
      [v3(-X - T / 2, H / 2, 0), v3(T / 2, H / 2, Z), v3(1, 0, 0), 'West Wall'],
      [v3(X + T / 2, H / 2, 0), v3(T / 2, H / 2, Z), v3(-1, 0, 0), 'East Wall']
    ]) {
      const o = O(name, 'wall', { wallNormal: n });
      box(o, c, h, 'labWall', 0, 0, 0, { noSurvey: true });
      // the observation windows: a row high on every wall, pale glass in dark frames, looking down at the floor
      const along = n.z ? 'x' : 'z',
        L = n.z ? X : Z,
        step = 8,
        y = 13.4,
        wh = 1.9,
        ww = 2.7,
        inset = (n.z ? c.z : c.x) + (n.z ? n.z : n.x) * (T / 2 + 0.02);
      const w = O('Observation Window', 'deco');
      for (let u = -L + step / 2; u <= L - step / 2 + 0.01; u += step) {
        const at = (du, dy) => (along === 'x' ? v3(u + du, y + dy, inset) : v3(inset, y + dy, u + du)),
          hs = (a, b) => (along === 'x' ? v3(a, b, 0.03) : v3(0.03, b, a));
        box(w, at(0, 0), hs(ww / 2 + 0.12, wh / 2 + 0.12), 'labFrame', 0, 0, 0, { noCollide: true });
        box(w, along === 'x' ? v3(u, y, inset + n.z * 0.02) : v3(inset + n.x * 0.02, y, u), hs(ww / 2, wh / 2), 'labWindow', 0, 0, 0, {
          noCollide: true
        });
        box(w, along === 'x' ? v3(u, y, inset + n.z * 0.03) : v3(inset + n.x * 0.03, y, u), hs(0.035, wh / 2), 'labFrame', 0, 0, 0, {
          noCollide: true
        });
      }
    }
    {
      const o = O('Ceiling', 'deco');
      box(o, v3(0, H + 0.25, 0), v3(X + T, 0.25, Z + T), 'labWall', 0, 0, 0, { noSurvey: true });
    }
    zones.push({ shape: 'zone', mat: 'labFloor', c: v3(0, 0.006, 0), h: v3(X, 0, Z) });
    // ---- the trick bay (west): the Trick Park's obstacles in lab gray, and a pilot to fly round
    trickPark(K, -47, 0, 1, {
      post: 'labGate',
      bar: 'labBar',
      pole: 'labGate',
      slab: 'labWall',
      wall: 'labWall',
      tower: 'labWall',
      accent: 'labMark',
      glow: false,
      zone: 'labFloor'
    });
    addPilot(K, -18, 19);
    // ---- big objects (owner, 2026-11-21: "the tests for loops and trippy spins should be on large objects … a 10 m object for the
    // square"): a square frame 10 m wide and 10 m high between the bay and the circuit, flown east-west, and a tall thick pole
    {
      const x = -8,
        za = -15,
        zb = -5,
        h = 10,
        r = 0.1,
        o = K.O('Big Square 10 m', 'overunder', { obstacle: { a: v3(x, 0, za), b: v3(x, 0, zb), under: h - r, over: h + r } });
      for (const z of [za, zb]) K.pipe(o, v3(x, 0, z), v3(x, h, z), 0.12, 'labGate');
      K.pipe(o, v3(x, h, za), v3(x, h, zb), r, 'labBar');
      box(o, v3(x, 0.006, -10), v3(0.04, 0.004, 5), 'labMark', 0, 0, 0, { noCollide: true });
    }
    {
      const o = K.O('Big Pole 12 m', 'pole');
      K.pipe(o, v3(-10, 0, 11), v3(-10, 12, 11), 0.3, 'labGate');
    }
    // ---- the training circuit (east). Gates are plain square frames; the route runs clockwise from the start (-4, 22)
    const G = (name, x, z, w, h, along) => frame(name, x, z, w, h, along, 'labGate');
    G('1 Entry Gate', 40, 22, 3.2, 3.0, 'z'); // 1 the Entry Straight: one line, one gate
    G('2 First 180 Gate A', 46, 14, 3.0, 2.8, 'x');
    G('2 First 180 Gate B', 38, 6, 3.0, 2.8, 'z'); // 2 the First 180: a wide U-turn
    G('3 Center Cross N', 18, 1, 2.6, 2.6, 'x');
    G('3 Center Cross S', 18, 11, 2.6, 2.6, 'x'); // 3 the Center Cross: a plus sign
    G('3 Center Cross W', 13, 6, 2.6, 2.6, 'z');
    G('3 Center Cross E', 23, 6, 2.6, 2.6, 'z');
    // 4 the High Line: plain concrete blocks and platforms of varying heights, lowest first
    [
      [44, 0.8],
      [39, 1.6],
      [34, 2.4],
      [29, 3.2],
      [24, 2.0],
      [19, 1.2]
    ].forEach(([x, h], i) => {
      const o = O(`4 High Line Block ${h.toFixed(1)} m`, 'building', { tall: h, perchHeight: h });
      box(o, v3(x, h / 2, -10), v3(i === 3 ? 2.5 : 1.5, h / 2, i === 3 ? 2.5 : 1.5), 'labBlock', 0, 0, 0, { noSurvey: true });
    });
    // 5 the Precision Corridor: two long barriers, a 3.4 m lane, four tight gates in it
    for (const [z, n] of [
      [-19.8, v3(0, 0, -1)],
      [-23.6, v3(0, 0, 1)]
    ]) {
      const o = O('5 Corridor Barrier', 'wall', { wallNormal: n });
      box(o, v3(23, 1.25, z), v3(17, 1.25, 0.15), 'labBlock', 0, 0, 0, { noSurvey: true });
    }
    [34, 27, 20, 13].forEach((x, i) => G(`5 Corridor Gate ${i + 1}`, x, -21.7, 1.6, 1.8, 'z'));
    // 6 the Return Loop: a wide open sweep back north-west to the start; its gate hangs a little off the line
    G('6 Return Gate', 1.4, 11, 2.6, 2.6, 'x');
    {
      const o = O('Start Mark', 'deco');
      box(o, v3(-4, 0.008, 22), v3(0.9, 0.004, 0.9), 'labMark', 0, 0, 0, { noCollide: true });
    }
    return K.done({
      id: 'training',
      title: 'The Training Room',
      theme: 'lab',
      zones,
      spawn: { pos: v3(-4, 0.03, 22), yaw: -Math.PI / 2 },
      bounds: { x: [-X, X], z: [-Z, Z] }
    });
  }
  // =============================================================== Mainframe: The Machine (bob, 2026-12-13, his long brief; laid out again
  // the same day: "the design plan was taken too literally … imagine it like … cyberspace"). Not a computer's floor plan any more: the
  // inside of the machine as a place, a glowing grid sea under a violet void with districts built out of the machine's parts at the size
  // of buildings, planned from the lines a pilot flies. x east, z south, metres. The Data Core stands in the middle (three turning rings
  // round it); the Packet Spiral, twelve floating hex gates, climbs round it; four Packet Highways (glowing fibre arches) run out from it to
  // the districts: north the Firewall (a 132 m wall of breaches, turbines and a knife slot), east Data City (server-stack towers, canyons,
  // skybridges, floating blocks), south the Motherboard Plaza (a raised deck with the processor and its heatsink, vias down into the
  // Undercity of pillars below), west the Fractal Garden (nested cube frames, torus gates, glitch cubes, the vortex fan). Nothing moves in
  // the physics: what turns (fans, the core's rings, pulses, lights) is drawn only, by worldview.js (machineTick); every fan has a solid
  // guard in front of it.
  function buildMainframe() {
    const K = kit(),
      { O, box, pipe } = K,
      zones = [];
    const NS = { noSurvey: true },
      FL = { float: true };
    const CORE = v3(0, 0, 0);
    const B = (o, x0, x1, y0, y1, z0, z1, mat, opts = {}) =>
      box(o, v3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), v3((x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2), mat, 0, 0, 0, opts);
    const Bc = (o, cx, cy, cz, hx, hy, hz, mat, ry = 0, rx = 0, rz = 0, opts = {}) =>
      box(o, v3(cx, cy, cz), v3(hx, hy, hz), mat, ry, rx, rz, opts);
    // a standing cylinder: drawn round, solid as a capsule kept inside it (leaf unless it is a pole)
    const Cyl = (o, x, z, y0, y1, r, mat, opts = {}) => {
      const rr = Math.min(r, (y1 - y0) / 2);
      if (!opts.noCollide) {
        const c = makeCapsule(v3(x, y0 + rr, z), v3(x, Math.max(y0 + rr, y1 - rr), z), rr);
        c.leaf = !opts.pole;
        o.prims.push(c);
        if (opts.fill && y1 - y0 > 2 * rr) {
          const b = makeBox(v3(x, (y0 + y1) / 2, z), v3(r * 0.7, (y1 - y0) / 2, r * 0.7));
          b.leaf = true;
          o.prims.push(b);
        }
      }
      o.vis.push({ shape: 'pipe', a: v3(x, y0, z), b: v3(x, y1, z), r, mat, glow: opts.glow });
    };
    const GAP = (name, c, n, hu, hv, u) => O(name, 'gap', { gap: { c, n, hu, hv, u } });
    const X = v3(1, 0, 0),
      Y = v3(0, 1, 0),
      Z = v3(0, 0, 1);
    const lamp = (name, at, col, pw, rg) => O(name, 'deco', { light: at, lightColor: col, lightPower: pw, lightRange: rg });
    const glowBox = (o, x0, x1, y0, y1, z0, z1, mat) => B(o, x0, x1, y0, y1, z0, z1, mat, { noCollide: true, glow: true });
    // neon round the top of an axis-aligned block, 5 cm off its faces
    const rim = (o, x0, x1, y, z0, z1, mat) => {
      const e = 0.03,
        t = 0.12;
      glowBox(o, x0 - e - t, x1 + e + t, y - 0.3, y, z0 - e - t, z0 - e, mat);
      glowBox(o, x0 - e - t, x1 + e + t, y - 0.3, y, z1 + e, z1 + e + t, mat);
      glowBox(o, x0 - e - t, x0 - e, y - 0.3, y, z0 - e, z1 + e, mat);
      glowBox(o, x1 + e, x1 + e + t, y - 0.3, y, z0 - e, z1 + e, mat);
    };
    // a ring of pipe segments in the plane of the unit vectors u and w round c
    const ringPipes = (o, c, u, w, r, tube, mat, N = 24, opts = NS) => {
      for (let k = 0; k < N; k++) {
        const a0 = (k / N) * Math.PI * 2,
          a1 = ((k + 1) / N) * Math.PI * 2;
        const p = a =>
          v3(
            c.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r,
            c.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r,
            c.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r
          );
        pipe(o, p(a0), p(a1), tube, mat, opts);
      }
    };
    const fans = []; // drawn turning by worldview.js: { c, n (axis), r, blades, rpm }
    const rings = []; // the core's turning rings: { c, r, tube, speed }
    let seed = 7177;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

    // ---------------------------------------------------------------- the grid sea: data pools glowing on the floor
    {
      const sea = O('Data Pools', 'deco');
      for (const [x, z, w, d] of [
        [-20, -40, 10, 6],
        [22, 30, 8, 8],
        [-30, 22, 6, 12],
        [96, -60, 12, 8],
        [-96, 60, 10, 10],
        [60, 70, 14, 6]
      ])
        glowBox(sea, x - w / 2, x + w / 2, 0.01, 0.04, z - d / 2, z + d / 2, 'mfNeonViolet');
    }

    // ---------------------------------------------------------------- H: the Data Core, the middle of everything
    {
      const c = O('Data Core', 'building', { tall: 62 });
      Cyl(c, CORE.x, CORE.z, 0, 58, 6, 'mfCoreShell', { fill: true });
      // the crown: a cone of shell and a glowing tip
      c.vis.push({ shape: 'pipe', a: v3(CORE.x, 58, CORE.z), b: v3(CORE.x, 64, CORE.z), r: 6, mat: 'mfCoreShell', cone: true });
      c.prims.push(Object.assign(makeCapsule(v3(CORE.x, 58, CORE.z), v3(CORE.x, 60.5, CORE.z), 2.4), { leaf: true }));
      // glowing slits all the way up
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2,
          x = CORE.x + Math.cos(a) * 6.02,
          z = CORE.z + Math.sin(a) * 6.02;
        Bc(c, x, 29, z, 0.06, 27, 0.35, 'mfCoreGlow', -a, 0, 0, { noCollide: true, glow: true });
      }
      // a plinth
      Cyl(c, CORE.x, CORE.z, 0, 1.2, 11, 'mfSteelDark', { fill: true });
      // three rings round it on spokes, turning about the core's axis (drawn turning; their colliders do not change)
      for (const [y, r, n] of [
        [16, 14, 6],
        [30, 19, 8],
        [44, 12, 5]
      ]) {
        const ro = O(`Core Ring ${y} m`, 'overunder', { round: { c: v3(CORE.x, 0, CORE.z), r, under: y - 0.7, over: y + 0.7 } });
        ringPipes(ro, v3(CORE.x, y, CORE.z), X, Z, r, 0.7, 'mfRing', 32, { noDraw: true, noSurvey: true });
        rings.push({ c: v3(CORE.x, y, CORE.z), r, tube: 0.7, speed: 0.25 * (n % 2 ? 1 : -1) });
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + 0.2;
          pipe(
            ro,
            v3(CORE.x + Math.cos(a) * 5.8, y, CORE.z + Math.sin(a) * 5.8),
            v3(CORE.x + Math.cos(a) * (r - 0.7), y, CORE.z + Math.sin(a) * (r - 0.7)),
            0.3,
            'mfSteel',
            NS
          );
        }
      }
      lamp('Core Light', v3(0, 8, 14), 0x4ff0ff, 22, 40);
      lamp('Core Light', v3(0, 36, -24), 0xff2ad0, 22, 44);
    }

    // ---------------------------------------------------------------- the Packet Spiral: twelve floating hex gates climbing round the core
    {
      const R = 28,
        HR = 4,
        T = 0.28;
      for (let k = 0; k < 12; k++) {
        const th = ((15 + 30 * k) * Math.PI) / 180,
          y = 6 + 3.8 * k,
          c = v3(CORE.x + Math.cos(th) * R, y, CORE.z + Math.sin(th) * R),
          rad = v3(Math.cos(th), 0, Math.sin(th)), // across the gate, level
          tan = v3(-Math.sin(th), 0, Math.cos(th)); // the way through: round the core
        const o = O(`Packet Gate ${k + 1}`, 'deco', FL);
        for (let i = 0; i < 6; i++) {
          const a0 = (i * Math.PI) / 3,
            a1 = ((i + 1) * Math.PI) / 3,
            p = a => v3(c.x + rad.x * Math.cos(a) * HR, c.y + Math.sin(a) * HR, c.z + rad.z * Math.cos(a) * HR);
          pipe(o, p(a0), p(a1), T, 'mfSteelDark', NS);
          pipe(o, p(a0), p(a1), T + 0.06, k % 2 ? 'mfNeonCyan' : 'mfNeonPink', { noCollide: true, glow: true });
        }
        GAP(`Through Packet Gate ${k + 1}`, c, tan, 2.2, 2.2, rad);
      }
    }

    // ---------------------------------------------------------------- N: the Firewall, a 132 m wall of breaches
    {
      const z = -72,
        t = 0.6,
        x0 = -66,
        x1 = 66,
        H = 38;
      const holes = [
        { x0: -48, x1: -42, y0: 4, y1: 10, name: 'Firewall Breach West' },
        { x0: -60, x1: -56, y0: 26, y1: 30, name: 'Firewall Breach High West' },
        { x0: -22, x1: -14, y0: 18, y1: 26, name: 'Firewall Breach' },
        { x0: -4, x1: 6, y0: 0, y1: 10, name: 'Firewall Gate' },
        { x0: 16, x1: 20, y0: 28, y1: 32, name: 'Firewall Breach High' },
        { x0: 36, x1: 44, y0: 8, y1: 16, name: 'Firewall Breach East' },
        { x0: 54.85, x1: 55.15, y0: 4, y1: 12, name: 'Firewall Slot' }
      ];
      const w = O('Firewall', 'wall', { wallNormal: Z, tall: H });
      // tile the wall round its holes: between every pair of hole edges, the stretches of wall not in a hole
      const xs = [...new Set([x0, x1, ...holes.flatMap(h => [h.x0, h.x1])])].sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = xs[i],
          b = xs[i + 1],
          inn = holes.filter(h => h.x0 <= a && h.x1 >= b).sort((p, q) => p.y0 - q.y0);
        let y = 0;
        for (const h of inn) {
          if (h.y0 > y) B(w, a, b, y, h.y0, z - t, z + t, 'mfFirewall', NS);
          y = h.y1;
        }
        if (y < H) B(w, a, b, y, H, z - t, z + t, 'mfFirewall', NS);
      }
      const ne = O('Firewall Neon', 'deco', FL);
      glowBox(ne, x0, x1, H, H + 0.25, z - t - 0.05, z + t + 0.05, 'mfNeonPink');
      for (const h of holes) {
        const e = 0.06;
        if (h.x1 - h.x0 > 1) {
          glowBox(ne, h.x0 - 0.2, h.x1 + 0.2, h.y1, h.y1 + 0.2, z + t, z + t + e, 'mfNeonCyan');
          if (h.y0 > 0) glowBox(ne, h.x0 - 0.2, h.x1 + 0.2, h.y0 - 0.2, h.y0, z + t, z + t + e, 'mfNeonCyan');
          glowBox(ne, h.x0 - 0.2, h.x0, h.y0, h.y1, z + t, z + t + e, 'mfNeonCyan');
          glowBox(ne, h.x1, h.x1 + 0.2, h.y0, h.y1, z + t, z + t + e, 'mfNeonCyan');
        } else {
          glowBox(ne, h.x0 - 0.12, h.x0 - 0.02, h.y0, h.y1, z + t, z + t + e, 'mfNeonGreen');
          glowBox(ne, h.x1 + 0.02, h.x1 + 0.12, h.y0, h.y1, z + t, z + t + e, 'mfNeonGreen');
        }
        const hw = (h.x1 - h.x0) / 2 - (h.x1 - h.x0 > 1 ? 0.15 : 0.05),
          hh = (h.y1 - h.y0) / 2 - 0.15;
        GAP('Through the ' + h.name, v3((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, z), Z, hw, hh, X);
      }
      // turbines set in its south face behind solid guards
      for (const [fx, fy] of [
        [-34, 22],
        [28, 18],
        [52, 28]
      ]) {
        const f = O('Firewall Turbine', 'deco');
        const r = 5.5;
        B(f, fx - r - 0.4, fx + r + 0.4, fy - r - 0.4, fy + r + 0.4, z + t, z + t + 0.5, 'mfFanHousing', NS);
        B(f, fx - r, fx + r, fy - r, fy + r, z + t + 0.5, z + t + 1.3, 'mfGrate', { noDraw: true, noSurvey: true });
        fans.push({ c: v3(fx, fy, z + t + 0.75), n: Z, r, blades: 7, rpm: 70, guard: true });
      }
      lamp('Firewall Light', v3(-30, 12, -64), 0xff2a60, 20, 40);
      lamp('Firewall Light', v3(30, 12, -64), 0xff2a60, 20, 40);
    }

    // ---------------------------------------------------------------- E: Data City, server-stack towers with canyons and skybridges
    const towers = [];
    {
      const HS = [
        [34, 22, 46, 18, 28],
        [52, 0, 38, 24, 56],
        [26, 44, 0, 30, 20],
        [40, 18, 32, 0, 36]
      ]; // per column x (rows z), 0 = a floating block
      const xs = [44, 60, 76, 92],
        zs = [-34, -18, -2, 14, 30],
        hw = 4;
      xs.forEach((x, i) =>
        zs.forEach((z, j) => {
          const h = HS[i][j];
          if (h) {
            const o = O('Server Stack', 'building', { tall: h });
            B(o, x - hw, x + hw, 0, h, z - hw, z + hw, 'mfRack', NS);
            B(o, x - hw - 0.3, x + hw + 0.3, h, h + 0.4, z - hw - 0.3, z + hw + 0.3, 'mfSteelDark', NS);
            rim(o, x - hw - 0.3, x + hw + 0.3, h + 0.4, z - hw - 0.3, z + hw + 0.3, (i + j) % 2 ? 'mfNeonCyan' : 'mfNeonPink');
            towers.push({ x, z, h });
          } else {
            // a floating block: a server module hung in the air, a gap under it each way
            const y0 = 9,
              y1 = 22,
              o = O('Floating Block', 'deco', FL);
            B(o, x - hw, x + hw, y0, y1, z - hw, z + hw, 'mfRack', NS);
            rim(o, x - hw, x + hw, y1, z - hw, z + hw, 'mfNeonViolet');
            glowBox(o, x - hw, x + hw, y0 - 0.12, y0 - 0.04, z - hw, z + hw, 'mfNeonViolet');
            GAP('Under the Floating Block', v3(x, y0 / 2, z), X, hw - 0.3, y0 / 2 - 0.3, Z);
            towers.push({ x, z, h: 0, y0, y1 });
          }
        })
      );
      // skybridges between towers (and floating blocks): over/unders across the canyon
      const T = (x, z) => towers.find(t => t.x === x && t.z === z);
      const top = t => (t.h ? t.h : t.y1);
      const bot = t => (t.h ? 0 : t.y0);
      const bridge = (a, b, y) => {
        const o = O('Skybridge', 'overunder');
        if (a.z === b.z) {
          const x0 = a.x + hw,
            x1 = b.x - hw;
          B(o, x0, x1, y - 0.5, y + 0.5, a.z - 1.5, a.z + 1.5, 'mfSteelDark', NS);
          glowBox(o, x0, x1, y - 0.6, y - 0.53, a.z - 0.25, a.z + 0.25, 'mfPulseX');
          o.obstacle = { a: v3(x0, 0, a.z), b: v3(x1, 0, a.z), under: y - 0.5, over: y + 0.5 };
        } else {
          const z0 = a.z + hw,
            z1 = b.z - hw;
          B(o, a.x - 1.5, a.x + 1.5, y - 0.5, y + 0.5, z0, z1, 'mfSteelDark', NS);
          glowBox(o, a.x - 0.25, a.x + 0.25, y - 0.6, y - 0.53, z0, z1, 'mfPulseZ');
          o.obstacle = { a: v3(a.x, 0, z0), b: v3(a.x, 0, z1), under: y - 0.5, over: y + 0.5 };
        }
      };
      for (const [ax, az, bx, bz, y] of [
        [44, -34, 60, -34, 14],
        [44, -2, 60, -2, 12],
        [60, -34, 60, -18, 30],
        [60, 14, 76, 14, 20],
        [76, -18, 92, -18, 24],
        [76, -34, 76, -18, 16],
        [92, -2, 92, 14, 14],
        [44, 14, 44, 30, 15],
        [60, 30, 76, 30, 15],
        [44, -18, 60, -18, 16]
      ]) {
        const a = T(ax, az),
          b = T(bx, bz);
        if (!a || !b || y + 1 > Math.min(top(a), top(b)) || y - 1 < Math.max(bot(a), bot(b))) continue;
        bridge(a, b, y);
      }
      // two turbines on stack faces facing the canyon
      for (const [x, z, y] of [
        [60, -2, 30],
        [76, 14, 24]
      ]) {
        const f = O('Stack Turbine', 'deco'),
          r = 3.2,
          fx = x - hw;
        B(f, fx - 0.5, fx, y - r - 0.3, y + r + 0.3, z - r - 0.3, z + r + 0.3, 'mfFanHousing', NS);
        B(f, fx - 1.2, fx - 0.5, y - r, y + r, z - r, z + r, 'mfGrate', { noDraw: true, noSurvey: true });
        fans.push({ c: v3(fx - 0.75, y, z), n: X, r, blades: 7, rpm: 90, guard: true });
      }
      lamp('City Light', v3(52, 10, -10), 0x20e8ff, 20, 40);
      lamp('City Light', v3(68, 14, 22), 0xff2ad0, 20, 40);
      lamp('City Light', v3(84, 18, -26), 0x9a4aff, 20, 40);
    }

    // ---------------------------------------------------------------- S: the Motherboard Plaza, raised over the Undercity
    const PY = 13, // the deck's top
      PB = 12, // its underside
      PX0 = -44,
      PX1 = 44,
      PZ0 = 38,
      PZ1 = 86;
    const vias = [
      { x0: -28, x1: -20, z0: 54, z1: 62, name: 'Via West' },
      { x0: 12, x1: 20, z0: 70, z1: 78, name: 'Via East' },
      { x0: -4, x1: 4, z0: 78, z1: 86, name: 'Via South' }
    ];
    {
      const pb = O('Motherboard Plaza', 'deco');
      const CS = 8;
      for (let z = PZ0; z < PZ1; z += CS) {
        let run = null;
        for (let x = PX0; x <= PX1; x += CS) {
          const hole = x < PX1 && vias.some(h => x >= h.x0 && x < h.x1 && z >= h.z0 && z < h.z1);
          if (x < PX1 && !hole) {
            if (run == null) run = x;
          } else if (run != null) {
            B(pb, run, x, PB, PY, z, z + CS, 'mfPcb', NS);
            run = null;
          }
        }
      }
      for (const h of vias) {
        const r = O(h.name + ' Rim', 'deco');
        for (const [x0, x1, z0, z1] of [
          [h.x0, h.x1, h.z0, h.z0 + 0.4],
          [h.x0, h.x1, h.z1 - 0.4, h.z1],
          [h.x0, h.x0 + 0.4, h.z0 + 0.4, h.z1 - 0.4],
          [h.x1 - 0.4, h.x1, h.z0 + 0.4, h.z1 - 0.4]
        ])
          B(r, x0, x1, PY, PY + 0.06, z0, z1, 'mfGold', { noCollide: true, decal: 1 });
        GAP(
          'Down the ' + h.name,
          v3((h.x0 + h.x1) / 2, PB + 0.5, (h.z0 + h.z1) / 2),
          Y,
          (h.x1 - h.x0) / 2 - 0.2,
          (h.z1 - h.z0) / 2 - 0.2,
          X
        );
      }
      // the deck's edges are over/unders (loop round them, out over the Undercity)
      const edge = (name, a, b) => O(name, 'overunder', { obstacle: { a, b, under: PB, over: PY } });
      edge('Plaza Edge North', v3(PX0, 0, PZ0), v3(PX1, 0, PZ0));
      edge('Plaza Edge South', v3(PX0, 0, PZ1), v3(PX1, 0, PZ1));
      edge('Plaza Edge West', v3(PX0, 0, PZ0), v3(PX0, 0, PZ1));
      edge('Plaza Edge East', v3(PX1, 0, PZ0), v3(PX1, 0, PZ1));
      const ne = O('Plaza Neon', 'deco', FL);
      glowBox(ne, PX0, PX1, PB - 0.15, PB - 0.05, PZ0 - 0.12, PZ0 - 0.04, 'mfNeonCyan');
      glowBox(ne, PX0, PX1, PB - 0.15, PB - 0.05, PZ1 + 0.04, PZ1 + 0.12, 'mfNeonCyan');
      glowBox(ne, PX0 - 0.12, PX0 - 0.04, PB - 0.15, PB - 0.05, PZ0, PZ1, 'mfNeonPink');
      glowBox(ne, PX1 + 0.04, PX1 + 0.12, PB - 0.15, PB - 0.05, PZ0, PZ1, 'mfNeonPink');
      // the Undercity: pillars (poles) holding the deck up, hanging lights
      for (const x of [-38, -22, -6, 10, 26, 38])
        for (const z of [44, 60, 76]) {
          if (vias.some(h => x > h.x0 - 1 && x < h.x1 + 1 && z > h.z0 - 1 && z < h.z1 + 1)) continue;
          const s = O('Undercity Pillar', 'pole');
          pipe(s, v3(x, 0, z), v3(x, PB, z), 0.5, 'mfBrass');
          Cyl(s, x, z, 0.02, 0.4, 1.1, 'mfSolder', { noCollide: true });
          glowBox(s, x - 0.56, x + 0.56, 6, 6.3, z - 0.56, z + 0.56, (x + z) % 3 ? 'mfNeonViolet' : 'mfNeonCyan');
        }
      lamp('Undercity Light', v3(-20, 6, 50), 0x46e0ff, 14, 28);
      lamp('Undercity Light', v3(20, 6, 66), 0xff2ad0, 14, 28);
      lamp('Undercity Light', v3(-12, 6, 80), 0x9a4aff, 14, 28);
      // traces with pulses on the deck
      const trace = (x0, z0, x1, z1, w = 1.2) => {
        const o = O('Circuit Trace', 'deco');
        if (z0 === z1) {
          B(o, Math.min(x0, x1), Math.max(x0, x1), PY, PY + 0.22, z0 - w / 2, z0 + w / 2, 'mfCopper', NS);
          glowBox(o, Math.min(x0, x1), Math.max(x0, x1), PY + 0.22, PY + 0.25, z0 - w * 0.15, z0 + w * 0.15, 'mfPulseX');
        } else {
          B(o, x0 - w / 2, x0 + w / 2, PY, PY + 0.22, Math.min(z0, z1), Math.max(z0, z1), 'mfCopper', NS);
          glowBox(o, x0 - w * 0.15, x0 + w * 0.15, PY + 0.22, PY + 0.25, Math.min(z0, z1), Math.max(z0, z1), 'mfPulseZ');
        }
      };
      for (const dx of [-3, 3]) trace(dx, 39, dx, 49);
      for (const dz of [52, 64]) trace(-42, dz, -10, dz);
      for (const dz of [52, 64]) trace(10, dz, 42, dz);
      trace(-36, 66, -36, 84);
      trace(30, 66, 30, 84);
    }
    // the processor on the plaza: a socket, the chip, and a heatsink of fins to fly between
    {
      const cx = 0,
        cz = 58;
      const s = O('Processor Socket', 'deco');
      B(s, cx - 9, cx + 9, PY, PY + 1.2, cz - 9, cz + 9, 'mfBlack', NS);
      B(s, cx - 7, cx + 7, PY + 1.2, PY + 2, cz - 7, cz + 7, 'mfIhs', NS);
      rim(s, cx - 9, cx + 9, PY + 1.2, cz - 9, cz + 9, 'mfNeonCyan');
      const hs = O('Heatsink', 'overunder', {
        obstacle: { a: v3(cx - 7, 0, cz), b: v3(cx + 7, 0, cz), under: PY + 13.2, over: PY + 14.2 }
      });
      const y0 = PY + 2,
        y1 = PY + 14;
      for (let i = 0; i <= 7; i++) {
        const fx = cx - 7 + i * 2;
        B(hs, fx - 0.1, fx + 0.1, y0, y1, cz - 6, cz + 6, 'mfAlu', NS);
        glowBox(hs, fx - 0.1, fx + 0.1, y1, y1 + 0.08, cz - 6, cz + 6, i % 2 ? 'mfNeonPink' : 'mfNeonCyan');
        if (i < 7) GAP('Through the Heatsink', v3(fx + 1, (y0 + y1) / 2, cz), Z, 0.75, (y1 - y0) / 2 - 0.4, X);
      }
      lamp('Processor Light', v3(cx, PY + 16, cz), 0xffa040, 16, 30);
      // two exhaust fans lying flat in the deck, behind guards
      for (const [fx, fz] of [
        [-30, 76],
        [30, 46]
      ]) {
        const f = O('Exhaust Fan', 'deco'),
          r = 4;
        B(f, fx - r - 0.5, fx + r + 0.5, PY, PY + 0.6, fz - r - 0.5, fz - r, 'mfFanHousing', NS);
        B(f, fx - r - 0.5, fx + r + 0.5, PY, PY + 0.6, fz + r, fz + r + 0.5, 'mfFanHousing', NS);
        B(f, fx - r - 0.5, fx - r, PY, PY + 0.6, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx + r, fx + r + 0.5, PY, PY + 0.6, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx - r, fx + r, PY, PY + 0.6, fz - r, fz + r, 'mfGrate', { noDraw: true, noSurvey: true });
        fans.push({ c: v3(fx, PY + 0.2, fz), n: Y, r, blades: 7, rpm: 80, guard: true });
      }
    }

    // ---------------------------------------------------------------- W: the Fractal Garden, cubes in cubes, torus gates, glitches
    {
      const cx = -66,
        cy = 22,
        cz = -10;
      // the outer cube frame (24 m), floating; every face a gap, every level edge an over/under
      const A = 12,
        tube = 0.5;
      const fr = O('Fractal Cube', 'deco', FL);
      const corner = (sx, sy, sz) => v3(cx + sx * A, cy + sy * A, cz + sz * A);
      for (const sy of [-1, 1]) {
        const y = cy + sy * A;
        for (const [a, b, name] of [
          [corner(-1, sy, -1), corner(1, sy, -1), 'Fractal Cube Beam North'],
          [corner(-1, sy, 1), corner(1, sy, 1), 'Fractal Cube Beam South'],
          [corner(-1, sy, -1), corner(-1, sy, 1), 'Fractal Cube Beam West'],
          [corner(1, sy, -1), corner(1, sy, 1), 'Fractal Cube Beam East']
        ]) {
          const o = O(name, 'overunder', {
            obstacle: { a: v3(a.x, 0, a.z), b: v3(b.x, 0, b.z), under: y - tube, over: y + tube },
            float: true
          });
          pipe(o, a, b, tube, 'mfSteelDark', NS);
          pipe(o, a, b, tube + 0.06, sy > 0 ? 'mfNeonCyan' : 'mfNeonPink', { noCollide: true, glow: true });
        }
      }
      for (const sx of [-1, 1])
        for (const sz of [-1, 1]) {
          pipe(fr, corner(sx, -1, sz), corner(sx, 1, sz), tube, 'mfSteelDark', NS);
          pipe(fr, corner(sx, -1, sz), corner(sx, 1, sz), tube + 0.06, 'mfNeonViolet', { noCollide: true, glow: true });
        }
      const g = A - 0.9;
      GAP('Through the Fractal Cube', v3(cx, cy, cz - A), Z, g, g, X);
      GAP('Through the Fractal Cube', v3(cx, cy, cz + A), Z, g, g, X);
      GAP('Through the Fractal Cube', v3(cx - A, cy, cz), X, g, g, Z);
      GAP('Through the Fractal Cube', v3(cx + A, cy, cz), X, g, g, Z);
      GAP('Down the Fractal Cube', v3(cx, cy + A, cz), Y, g, g, X);
      // the middle cube (12 m), turned 45 degrees
      const m = 6,
        q = Math.SQRT1_2;
      const mc = O('Fractal Cube Inner', 'deco', FL);
      const mp = (sx, sy, sz) => v3(cx + (sx - sz) * m * q, cy + sy * m, cz + (sx + sz) * m * q);
      for (const sy of [-1, 1])
        for (const [a, b] of [
          [mp(-1, sy, -1), mp(1, sy, -1)],
          [mp(1, sy, -1), mp(1, sy, 1)],
          [mp(1, sy, 1), mp(-1, sy, 1)],
          [mp(-1, sy, 1), mp(-1, sy, -1)]
        ]) {
          pipe(mc, a, b, 0.35, 'mfSteelDark', NS);
          pipe(mc, a, b, 0.41, 'mfNeonGreen', { noCollide: true, glow: true });
        }
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) pipe(mc, mp(sx, -1, sz), mp(sx, 1, sz), 0.35, 'mfSteelDark', NS);
      // its four side faces: gaps facing out on the diagonals
      for (const [sx, sz] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1]
      ]) {
        // face centres of the turned cube
        const lx = sx,
          lz = sz,
          c = v3(cx + (lx - lz) * m * q, cy, cz + (lx + lz) * m * q),
          n = v3((lx - lz) * q, 0, (lx + lz) * q),
          u = v3(-n.z, 0, n.x);
        GAP('Through the Inner Cube', c, n, m - 0.7, m - 0.7, u);
      }
      // the seed: a solid glowing cube in the middle
      const sd = O('Seed Cube', 'deco', FL);
      Bc(sd, cx, cy, cz, 2.2, 2.2, 2.2, 'mfCoreShell', Math.PI / 4, 0.6, 0, NS);
      Bc(sd, cx, cy, cz, 2.3, 2.3, 2.3, 'mfCoreGlow', Math.PI / 4, 0.6, 0, { noCollide: true, glow: true });
      lamp('Garden Light', v3(cx, cy, cz + 8), 0x40ff80, 18, 36);
      // torus gates: big standing rings to loop through
      for (const [x, y, z, axis, r, name] of [
        [-88, 14, 26, 'x', 7, 'Torus Gate West'],
        [-48, 18, 26, 'z', 6, 'Torus Gate'],
        [-92, 24, -38, 'z', 8, 'Torus Gate North']
      ]) {
        const n = axis === 'x' ? X : Z,
          u = axis === 'x' ? Z : X;
        const o = O(name, 'overunder', {
          obstacle: { a: v3(x - u.x * r, 0, z - u.z * r), b: v3(x + u.x * r, 0, z + u.z * r), under: y + r - 0.5, over: y + r + 0.5 },
          float: true
        });
        ringPipes(o, v3(x, y, z), u, Y, r, 0.5, 'mfSteelDark', 28);
        ringPipes(o, v3(x, y, z), u, Y, r, 0.56, 'mfFiberPulse', 28, { noCollide: true, glow: true });
        GAP('Through the ' + name, v3(x, y, z), n, (r - 0.5) * 0.68, (r - 0.5) * 0.68, u);
      }
      // the vortex fan in the floor
      {
        const f = O('Vortex Fan', 'deco'),
          fx = -66,
          fz = 28,
          r = 8;
        B(f, fx - r - 0.8, fx + r + 0.8, 0, 0.8, fz - r - 0.8, fz - r, 'mfFanHousing', NS);
        B(f, fx - r - 0.8, fx + r + 0.8, 0, 0.8, fz + r, fz + r + 0.8, 'mfFanHousing', NS);
        B(f, fx - r - 0.8, fx - r, 0, 0.8, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx + r, fx + r + 0.8, 0, 0.8, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx - r, fx + r, 0, 0.8, fz - r, fz + r, 'mfGrate', { noDraw: true, noSurvey: true });
        fans.push({ c: v3(fx, 0.35, fz), n: Y, r, blades: 9, rpm: 50, guard: true });
      }
      // glitch cubes: solid, hung in the air, outlined in neon
      for (let i = 0; i < 12; i++) {
        const s = 1 + rnd() * 1.8,
          x = -102 + rnd() * 34,
          z = -56 + rnd() * 106,
          y = 5 + rnd() * 32,
          ry = rnd() * Math.PI;
        if (Math.abs(x - cx) < A + s + 3 && Math.abs(z - cz) < A + s + 3) continue;
        if (Math.hypot(x + 88, z - 26) < 12 || Math.hypot(x + 92, z + 38) < 13 || Math.hypot(x + 66, z - 28) < 12) continue;
        const o = O('Glitch Cube', 'deco', FL);
        Bc(o, x, y, z, s, s, s, 'mfBlack', ry, 0, 0, NS);
        const c = Math.cos(ry),
          sn = Math.sin(ry),
          P = (a, b, h) => v3(x + (a * c + b * sn) * (s + 0.06), y + h * (s + 0.06), z + (-a * sn + b * c) * (s + 0.06)),
          mat = i % 2 ? 'mfNeonPink' : 'mfNeonCyan',
          G = { noCollide: true, glow: true };
        for (const h of [-1, 1])
          for (const [a0, b0, a1, b1] of [
            [-1, -1, 1, -1],
            [1, -1, 1, 1],
            [1, 1, -1, 1],
            [-1, 1, -1, -1]
          ])
            pipe(o, P(a0, b0, h), P(a1, b1, h), 0.06, mat, G);
        for (const [a, b] of [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1]
        ])
          pipe(o, P(a, b, -1), P(a, b, 1), 0.06, mat, G);
      }
    }

    // ---------------------------------------------------------------- the Packet Highways: glowing fibre arches out from the core
    {
      const arch = (ax, ay, az, bx, by, bz, peak, name) => {
        const o = O(name, 'overunder');
        const N = 22;
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const t = i / N,
            p = v3(ax + (bx - ax) * t, ay + (by - ay) * t + Math.sin(t * Math.PI) * peak, az + (bz - az) * t);
          if (prev) {
            pipe(o, prev, p, 0.9, 'mfFiberSheath', NS);
            pipe(o, prev, p, 0.5, 'mfFiberPulse', { noCollide: true, glow: true });
          }
          prev = p;
        }
        const mx = (ax + bx) / 2,
          mz = (az + bz) / 2,
          my = (ay + by) / 2 + peak,
          L = Math.hypot(bx - ax, bz - az),
          ux = (bx - ax) / L,
          uz = (bz - az) / L;
        o.obstacle = { a: v3(mx - ux * 5, 0, mz - uz * 5), b: v3(mx + ux * 5, 0, mz + uz * 5), under: my - 0.9, over: my + 0.9 }; // along the arch at its top: loop round it
      };
      arch(5.6, 37, 0, 39.7, 30, -2, 6, 'Packet Highway East');
      arch(-5.6, 37, 0, -53.5, 34, -10, 8, 'Packet Highway West');
      arch(0, 23, -5.6, 0, 30, -71.3, 4, 'Packet Highway North');
      arch(0, 8, 5.6, 0, 12.5, 38.2, 3, 'Packet Highway South');
    }

    // ---------------------------------------------------------------- the Data Stream: one flowing lap through every district
    // (bob, 2026-12-13: "try 1 and 2"). Fifteen floating Relay Gates link the plaza, the capacitors, the Fractal Garden (through it
    // above the inner cube), the Memory Bank, under the CMOS cell, down Data City's west street, under the plaza and the graphics card,
    // and back over the plaza; a faint trail of light runs from gate to gate, and three low Data Cables cross the line for loops.
    // Every gate and leg was checked clear of the map (4 m or more round each gate's middle, the closest leg 2.5 m from a pillar).
    {
      const R = [
        [-14, 18, 42],
        [-50, 17, 34],
        [-70, 12, 40],
        [-66, 31, 12],
        [-66, 31, -32],
        [-52, 8, -51],
        [-8, 8, -51],
        [22, 15, -52],
        [36, 14, -36],
        [34, 13, 0],
        [26, 6, 32],
        [52, 6, 50],
        [60, 8, 66],
        [44, 18, 66],
        [14, 18, 44]
      ].map(([x, y, z]) => v3(x, y, z));
      const N = R.length,
        H = 3.2,
        T = 0.26;
      R.forEach((c, k) => {
        const a = R[(k + N - 1) % N],
          b = R[(k + 1) % N];
        let tx = b.x - a.x,
          tz = b.z - a.z;
        const L = Math.hypot(tx, tz);
        tx /= L;
        tz /= L;
        const n = v3(tx, 0, tz),
          u = v3(-tz, 0, tx);
        const P = (su, sv) => v3(c.x + u.x * H * su, c.y + H * sv, c.z + u.z * H * su);
        const o = O(`Relay Gate ${k + 1}`, 'deco', FL);
        const glow = k === 0 ? 'mfNeonGreen' : 'mfNeonCyan';
        for (const [p, q] of [
          [P(-1, -1), P(1, -1)],
          [P(1, -1), P(1, 1)],
          [P(1, 1), P(-1, 1)],
          [P(-1, 1), P(-1, -1)]
        ]) {
          pipe(o, p, q, T, 'mfSteelDark', NS);
          pipe(o, p, q, T + 0.05, glow, { noCollide: true, glow: true });
        }
        GAP(`Through Relay Gate ${k + 1}`, c, n, H - 0.45, H - 0.45, u);
      });
      // the trail: short dashes of light every ~3.5 m on a smooth curve through the gates (Catmull-Rom), drawn only
      const tr = O('Data Stream', 'deco', FL);
      const cr = (p0, p1, p2, p3, t) => {
        const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t);
        return v3(f(p0.x, p1.x, p2.x, p3.x), f(p0.y, p1.y, p2.y, p3.y), f(p0.z, p1.z, p2.z, p3.z));
      };
      for (let k = 0; k < N; k++) {
        const p0 = R[(k + N - 1) % N],
          p1 = R[k],
          p2 = R[(k + 1) % N],
          p3 = R[(k + 2) % N],
          M = Math.max(2, Math.round(Math.hypot(p2.x - p1.x, p2.y - p1.y, p2.z - p1.z) / 3.5));
        for (let i = 1; i < M; i++) {
          const a = cr(p0, p1, p2, p3, (i - 0.1) / M),
            b = cr(p0, p1, p2, p3, (i + 0.1) / M);
          pipe(tr, a, b, 0.07, 'mfNeonViolet', { noCollide: true, glow: true });
        }
      }
      // low Data Cables across the line, each on two posts: an over/under along the cable
      for (const [ax, az, bx, bz, y, name] of [
        [28, -18, 38.6, -18, 6, 'Data Cable City'],
        [6, -56, 6, -46, 5, 'Data Cable Bank'],
        [-60, 30, -60, 45, 6, 'Data Cable West']
      ]) {
        const o = O(name, 'overunder');
        for (const [x, z] of [
          [ax, az],
          [bx, bz]
        ])
          Cyl(o, x, z, 0, y + 0.3, 0.22, 'mfSteelDark', { pole: false });
        pipe(o, v3(ax, y, az), v3(bx, y, bz), 0.18, 'mfCable', NS);
        pipe(o, v3(ax, y + 0.2, az), v3(bx, y + 0.2, bz), 0.06, 'mfNeonPink', { noCollide: true, glow: true });
        o.obstacle = { a: v3(ax, 0, az), b: v3(bx, 0, bz), under: y - 0.18, over: y + 0.3 };
      }
    }

    // ---------------------------------------------------------------- the far grid: towers of light out in the void, drawn only
    {
      const fg = O('Far Grid', 'deco', FL);
      for (let i = 0; i < 46; i++) {
        const a = (i / 46) * Math.PI * 2 + rnd() * 0.08,
          d = 175 + rnd() * 70,
          x = Math.cos(a) * d,
          z = Math.sin(a) * d,
          w = 5 + rnd() * 9,
          h = 25 + rnd() * 90;
        B(fg, x - w, x + w, 0, h, z - w, z + w, 'mfRack', { noCollide: true, noSurvey: true, noShadow: true });
        glowBox(
          fg,
          x - w - 0.4,
          x + w + 0.4,
          h,
          h + 0.6,
          z - w - 0.4,
          z + w + 0.4,
          i % 3 ? 'mfNeonViolet' : i % 2 ? 'mfNeonCyan' : 'mfNeonPink'
        );
      }
    }

    // ---------------------------------------------------------------- giant parts adrift in cyberspace (bob, 2026-12-13: "combine the best
    // of both worlds … some of those objects that were giant computer components... in cyberspace"): the memory bank (NW), the CMOS cell (NE),
    // the graphics card and the power supply (SE), the capacitor forest and the ribbon cable (SW). Each is trickable: over/unders and gaps.
    {
      // NW: the Memory Bank, four RAM sticks standing on edge in the air; thread the slots between them
      const x0 = -44,
        x1 = -18,
        y0 = 4,
        y1 = 11,
        zs = [-60, -54, -48, -42];
      zs.forEach((z, i) => {
        const o = O(`RAM Stick ${i + 1}`, 'overunder', {
          obstacle: { a: v3(x0, 0, z), b: v3(x1, 0, z), under: y0, over: y1 + 0.35 },
          float: true
        });
        B(o, x0, x1, y0 + 0.6, y1, z - 0.3, z + 0.3, 'mfPcbDark', NS);
        B(o, x0 + 1.2, x1 - 1.2, y0, y0 + 0.6, z - 0.2, z + 0.2, 'mfGold', NS);
        for (let k = 0; k < 8; k++) {
          const cx = x0 + 2.2 + k * 3.08;
          for (const s of [-1, 1])
            B(o, cx - 1.1, cx + 1.1, y0 + 2, y0 + 5.4, s < 0 ? z - 0.7 : z + 0.3, s < 0 ? z - 0.3 : z + 0.7, 'mfChip', NS);
        }
        glowBox(o, x0 + 0.2, x1 - 0.2, y1, y1 + 0.35, z - 0.26, z + 0.26, 'mfRgbBar');
        if (i < zs.length - 1)
          for (const ex of [x0, x1]) GAP('Through the Memory Bank', v3(ex, (y0 + y1) / 2, z + 3), X, 2.2, (y1 - y0) / 2 - 0.3, Z);
      });
      lamp('Memory Light', v3(-31, 14, -51), 0xc070ff, 16, 34);

      // NE: the CMOS cell, a coin battery as big as a plaza, hanging flat in the air
      {
        const cx = 22,
          cz = -52,
          cy = 24,
          r = 9,
          th = 1.6;
        const o = O('CMOS Cell', 'overunder', { round: { c: v3(cx, 0, cz), r, under: cy, over: cy + th }, float: true });
        o.vis.push({ shape: 'pipe', a: v3(cx, cy, cz), b: v3(cx, cy + th, cz), r, mat: 'mfSteel' });
        for (const ry of [0, Math.PI / 4])
          Bc(o, cx, cy + th / 2, cz, r * 0.68, th / 2, r * 0.68, 'mfSteel', ry, 0, 0, { noDraw: true, noSurvey: true });
        o.vis.push({ shape: 'pipe', a: v3(cx, cy + th, cz), b: v3(cx, cy + th + 0.05, cz), r: r - 1.2, mat: 'mfSteelDark' });
        glowBox(o, cx - 3, cx + 3, cy + th + 0.05, cy + th + 0.12, cz - 0.6, cz + 0.6, 'mfNeonCyan');
        glowBox(o, cx - 0.6, cx + 0.6, cy + th + 0.05, cy + th + 0.12, cz - 3, cz + 3, 'mfNeonCyan');
        ringPipes(o, v3(cx, cy + th / 2, cz), X, Z, r + 0.12, 0.1, 'mfNeonPink', 48, { noCollide: true, glow: true });
        lamp('CMOS Light', v3(cx, cy + 8, cz + 4), 0x20e8ff, 14, 30);
      }

      // SE: the graphics card, lying flat in the air, three fans in its shroud looking down
      {
        const gx0 = 54,
          gx1 = 90,
          gz0 = 50,
          gz1 = 62,
          ys = 15.4, // the shroud's underside
          yp = 18.6; // the board
        const o = O('Graphics Card', 'overunder', {
          obstacle: { a: v3(gx0, 0, (gz0 + gz1) / 2), b: v3(gx1, 0, (gz0 + gz1) / 2), under: ys, over: yp + 0.7 },
          float: true
        });
        B(o, gx0, gx1, yp, yp + 0.4, gz0, gz1, 'mfPcbDark', NS);
        B(o, gx0, gx1, yp + 0.4, yp + 0.7, gz0, gz1, 'mfSteelDark', NS);
        // the shroud: solid all through (a grate under the fans), drawn as a frame round them
        B(o, gx0, gx1, ys, yp, gz0, gz1, 'mfShroud', { noDraw: true, noSurvey: true });
        const D = { noCollide: true, noSurvey: true };
        for (const [a, b] of [
          [gx0, 57.4],
          [66.6, 67.4],
          [76.6, 77.4],
          [86.6, gx1]
        ])
          B(o, a, b, ys, yp, gz0, gz1, 'mfShroud', D);
        for (const [a, b] of [
          [gz0, 51.4],
          [60.6, gz1]
        ])
          B(o, gx0, gx1, ys, yp, a, b, 'mfShroud', D);
        B(o, gx0, gx1, yp - 0.5, yp, gz0, gz1, 'mfShroud', D);
        for (const fx of [62, 72, 82]) fans.push({ c: v3(fx, ys + 0.5, 56), n: Y, r: 4.2, blades: 9, rpm: 70, guard: true });
        // the bracket at its end, the gold fingers along one edge, the light bar along the other
        B(o, gx1, gx1 + 0.4, ys - 1.2, yp + 1.6, gz0, gz1, 'mfSteel', NS);
        B(o, 62, 84, ys - 0.8, ys, gz1 - 0.4, gz1, 'mfGold', NS);
        glowBox(o, gx0 + 2, gx1 - 2, ys + 1, ys + 1.6, gz0 - 0.1, gz0 - 0.03, 'mfRgbBar');
        glowBox(o, gx1 + 0.43, gx1 + 0.5, ys, yp + 1, gz0 + 1, gz1 - 1, 'mfNeonCyan');
        lamp('Graphics Light', v3(72, 12, 56), 0xff2ad0, 16, 30);
      }

      // SE, on the floor: the power supply, a brick to fly straight through, its fan on top behind a guard
      {
        const px0 = 64,
          px1 = 86,
          pz0 = 70,
          pz1 = 84,
          H = 12;
        const o = O('Power Supply', 'deco');
        B(o, px0, px1, 0, 3, pz0, pz1, 'mfPsu', NS);
        B(o, px0, px1, 9, H, pz0, pz1, 'mfPsu', NS);
        B(o, px0, px1, 3, 9, pz0, 74, 'mfPsu', NS);
        B(o, px0, px1, 3, 9, 80, pz1, 'mfPsu', NS);
        GAP('Through the Power Supply', v3(px0, 6, 77), X, 2.8, 2.8, Z);
        GAP('Through the Power Supply', v3(px1, 6, 77), X, 2.8, 2.8, Z);
        glowBox(o, px0 - 0.1, px0 - 0.03, 2.6, 3, 73.6, 80.4, 'mfNeonPink');
        glowBox(o, px0 - 0.1, px0 - 0.03, 9, 9.4, 73.6, 80.4, 'mfNeonPink');
        glowBox(o, px1 + 0.03, px1 + 0.1, 2.6, 3, 73.6, 80.4, 'mfNeonPink');
        glowBox(o, px1 + 0.03, px1 + 0.1, 9, 9.4, 73.6, 80.4, 'mfNeonPink');
        rim(o, px0, px1, H, pz0, pz1, 'mfAmberRail');
        const fx = 75,
          fz = 77,
          r = 4.6;
        const f = O('PSU Fan', 'deco');
        B(f, fx - r - 0.5, fx + r + 0.5, H, H + 0.6, fz - r - 0.5, fz - r, 'mfFanHousing', NS);
        B(f, fx - r - 0.5, fx + r + 0.5, H, H + 0.6, fz + r, fz + r + 0.5, 'mfFanHousing', NS);
        B(f, fx - r - 0.5, fx - r, H, H + 0.6, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx + r, fx + r + 0.5, H, H + 0.6, fz - r, fz + r, 'mfFanHousing', NS);
        B(f, fx - r, fx + r, H, H + 0.6, fz - r, fz + r, 'mfGrate', { noDraw: true, noSurvey: true });
        fans.push({ c: v3(fx, H + 0.2, fz), n: Y, r, blades: 7, rpm: 90, guard: true });
        // its cable up onto the plaza's east edge, an arch to loop
        const c = O('Power Cable', 'overunder');
        const P = t => v3(px0 + (44 - px0) * t, 6 + (12.6 - 6) * t + Math.sin(t * Math.PI) * 9, 72);
        for (let i = 0; i < 12; i++) {
          pipe(c, P(i / 12), P((i + 1) / 12), 0.7, 'mfCable', NS);
          pipe(c, P(i / 12), P((i + 1) / 12), 0.25, 'mfFiberPulse', { noCollide: true, glow: true });
        }
        const m = P(0.5);
        c.obstacle = { a: v3(m.x - 5, 0, 72), b: v3(m.x + 5, 0, 72), under: m.y - 0.7, over: m.y + 0.7 };
        lamp('Power Light', v3(75, 14, 64), 0xffa030, 14, 28);
      }

      // SW: the capacitor forest, and the ribbon cable arching over it from the plaza's west edge
      const ry0 = 13.15,
        rz = 72,
        rw = 3,
        rxa = -44,
        rxb = -100,
        peak = 24;
      const RP = t => v3(rxa + (rxb - rxa) * t, ry0 * (1 - t) + 0.15 * t + Math.sin(t * Math.PI) * peak, rz);
      for (const z of [58, 64, 80, 86])
        for (let x = -96; x <= -58; x += 8) {
          const cx = x + (rnd() - 0.5) * 3,
            cz = z + (rnd() - 0.5) * 2,
            r = 2.2 + rnd() * 1,
            h = 8 + rnd() * 9;
          const o = O('Capacitor', 'deco');
          Cyl(o, cx, cz, 0, h, r, rnd() < 0.5 ? 'mfCapBlue' : 'mfCapBlack', { fill: true });
          o.vis.push({ shape: 'pipe', a: v3(cx, h, cz), b: v3(cx, h + 0.04, cz), r: r * 0.96, mat: 'mfAlu' });
          glowBox(o, cx - r * 0.7, cx + r * 0.7, h + 0.04, h + 0.1, cz - 0.12, cz + 0.12, 'mfNeonCyan');
          glowBox(o, cx - 0.12, cx + 0.12, h + 0.04, h + 0.1, cz - r * 0.7, cz + r * 0.7, 'mfNeonCyan');
          ringPipes(o, v3(cx, 0.6, cz), X, Z, r + 0.05, 0.08, (x + z) % 3 ? 'mfNeonViolet' : 'mfNeonPink', 24, {
            noCollide: true,
            glow: true
          });
        }
      {
        const o = O('Ribbon Cable', 'overunder');
        const N = 28;
        for (let i = 0; i < N; i++) {
          const a = RP((i + 1) / N),
            b = RP(i / N), // a is further west: lay each piece from west to east
            mx = (a.x + b.x) / 2,
            my = (a.y + b.y) / 2,
            L = Math.hypot(b.x - a.x, b.y - a.y),
            ang = Math.atan2(b.y - a.y, b.x - a.x);
          Bc(o, mx, my, rz, L / 2 + 0.05, 0.15, rw, 'mfCable', 0, 0, ang, NS);
          for (const [dz, mat] of [
            [-2.4, 'mfNeonPink'],
            [0, 'mfFiberPulse'],
            [2.4, 'mfNeonCyan']
          ])
            for (const sd of [1, -1])
              Bc(o, mx - sd * 0.17 * Math.sin(ang), my + sd * 0.17 * Math.cos(ang), rz + dz, L / 2, 0.03, 0.12, mat, 0, 0, ang, {
                noCollide: true,
                glow: true
              });
        }
        const top = RP(0.5);
        o.obstacle = { a: v3(top.x - 6, 0, rz), b: v3(top.x + 6, 0, rz), under: top.y - 1, over: top.y + 0.6 };
        GAP('Under the Ribbon Cable', v3(top.x, 7, rz), Z, 9, 6, X);
      }
      lamp('Capacitor Light', v3(-78, 14, 62), 0x9a4aff, 16, 34);
    }

    // ---------------------------------------------------------------- holograms (bob, 2026-12-13: "use the effect with the processor core
    // more, and even make holographic versions of those throughout the space"): drawn only, by worldview.js (machineBuild): see-through
    // copies of the Data Core with its turning light rings, floating chips, and more rings of light round the real core. Nothing collides.
    const holoCores = [
      { c: v3(0, 34, 58), h: 16, r: 2.6, col: 0xffa040 }, // over the processor's heatsink
      { c: v3(-66, 42, -10), h: 14, r: 2.4, col: 0x30ffa0 }, // over the Fractal Garden
      { c: v3(68, 56, -2), h: 22, r: 3.4, col: 0x20e8ff }, // over Data City
      { c: v3(-31, 18, -51), h: 12, r: 2, col: 0xb070ff }, // over the memory bank
      { c: v3(30, 6, 22), h: 18, r: 3, col: 0xff2ad0 },
      { c: v3(-30, 4, 18), h: 16, r: 2.6, col: 0x20e8ff },
      { c: v3(0, 30, 170), h: 120, r: 18, col: 0xff2ad0 }, // giants out in the void
      { c: v3(-170, 20, -50), h: 100, r: 15, col: 0x20e8ff },
      { c: v3(165, 25, 70), h: 110, r: 16, col: 0x9a4aff },
      { c: v3(60, 30, -160), h: 90, r: 14, col: 0x30ffa0 }
    ];
    const holoRings = [
      { c: v3(0, 8, 0), r: 8.5, col: 0x20e8ff, speed: 0.6 },
      { c: v3(0, 23, 0), r: 9.5, col: 0xff2ad0, speed: -0.45 },
      { c: v3(0, 37, 0), r: 8, col: 0x20e8ff, speed: 0.5 },
      { c: v3(0, 51, 0), r: 9, col: 0x9a4aff, speed: -0.7 },
      { c: v3(0, PY + 3, 58), r: 11, col: 0xffa040, speed: 0.4 },
      { c: v3(0, PY + 8, 58), r: 12.5, col: 0xff2ad0, speed: -0.3 }
    ];
    const holoChips = [
      { c: v3(-12, 24, 26), s: 5, col: 0x20e8ff },
      { c: v3(14, 32, -30), s: 6, col: 0xff2ad0 },
      { c: v3(-46, 30, 52), s: 5, col: 0xffa040 },
      { c: v3(36, 28, -24), s: 4, col: 0x30ffa0 },
      { c: v3(-20, 40, -24), s: 7, col: 0x9a4aff },
      { c: v3(52, 32, 84), s: 5, col: 0x20e8ff }
    ];

    // ---------------------------------------------------------------- signs (holo letters, drawn only)
    {
      const ne = O('Signs', 'deco', FL);
      const sign = (mat, x, y, z, w, ry = 0) => ne.vis.push({ shape: 'sign', c: v3(x, y, z), w, h: w / 6.4, ry, mat, glow: true });
      sign('mfSignMain', 0, 46, -72, 48);
      sign('mfSignFire', -34, 32.5, -71.2, 16);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        sign('mfSignCore', CORE.x + Math.sin(a) * 6.9, 52, CORE.z + Math.cos(a) * 6.9, 10, a);
      }
      sign('mfSignCity', 37, 34, -2, 18, -Math.PI / 2);
      sign('mfSignSpiral', 0, 54, 26, 16);
      sign('mfSignCpu', 0, PY + 18, 58, 14);
      sign('mfSignUnder', 0, 8, 37.9, 12, Math.PI);
      sign('mfSignFractal', -52, 38, -10, 20, Math.PI / 2);
      ne.vis.push({ shape: 'pipe', a: v3(CORE.x, 1.2, CORE.z), b: v3(CORE.x, 70, CORE.z), r: 8.5, mat: 'mfBeam' });
      lamp('Neon Light', v3(-24, 18, -40), 0xff2ad0, 22, 44);
      lamp('Neon Light', v3(24, 24, 20), 0x20e8ff, 20, 40);
    }

    return K.done({
      id: 'mainframe',
      title: 'Mainframe: The Machine',
      theme: 'machine',
      zones,
      fans,
      coreRings: rings,
      holoCores,
      holoRings,
      holoChips,
      spawn: { pos: v3(0, PY + 0.03, 44), yaw: 0 },
      bounds: { x: [-104, 100], z: [-76, 90] }
    });
  }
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
          if (ax === 'x')
            box(o, P((s + s1) / 2, (y + yb) / 2, (c0 + c1) / 2), v3((s1 - s) / 2 + 0.2, (yb - y) / 2, (c1 - c0) / 2), mat, jig);
          else box(o, P((c0 + c1) / 2, (y + yb) / 2, (s + s1) / 2), v3((c1 - c0) / 2, (yb - y) / 2, (s1 - s) / 2 + 0.2), mat, jig);
          y = yb;
        }
        s = s1;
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
        ball(o, P(x, r * 0.15, z), r, 'egRockDark', { leafSolid: true });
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

  // =============================================================== The Empty Lot (bob, 2026-12-13: "yes" to a blank base for the Map Editor)
  // A flat, open asphalt lot with nothing on it: a base to build a whole map on in the editor. A painted 10 m grid (scale while
  // building), a low curb round it, a spawn mark in the middle. Hidden from the rotation and the boards (`blank`): it is offered only
  // as a base in the editor's picker.
  function buildEmptyLot() {
    const K = kit(),
      { O, box } = K,
      zones = [],
      R = 60;
    for (let u = -R; u <= R; u += 10) {
      const w = u % 50 === 0 ? 0.09 : 0.05; // every 50 m a little wider
      zones.push({ shape: 'zone', mat: 'labMark', c: v3(u, 0.006, 0), h: v3(w, 0, R) });
      zones.push({ shape: 'zone', mat: 'labMark', c: v3(0, 0.006, u), h: v3(R, 0, w) });
    }
    const curb = O('Lot Curb', 'deco');
    for (const [c, h] of [
      [v3(0, 0.075, -R - 0.15), v3(R + 0.3, 0.075, 0.15)],
      [v3(0, 0.075, R + 0.15), v3(R + 0.3, 0.075, 0.15)],
      [v3(-R - 0.15, 0.075, 0), v3(0.15, 0.075, R)],
      [v3(R + 0.15, 0.075, 0), v3(0.15, 0.075, R)]
    ])
      box(curb, c, h, 'concrete', 0, 0, 0, { noSurvey: true });
    {
      const o = O('Start Mark', 'deco');
      box(o, v3(0, 0.008, 6), v3(0.9, 0.004, 0.9), 'labMark', 0, 0, 0, { noCollide: true });
    }
    return K.done({
      id: 'emptylot',
      title: 'Empty Lot',
      theme: 'lot',
      zones,
      spawn: { pos: v3(0, 0.03, 6), yaw: 0 },
      bounds: { x: [-R, R], z: [-R, R] }
    });
  }
  // =============================================================== TC Warehouse (owner, 2026-12-07; rebuilt 2026-12-08 from HD footage)
  // After a real millwork / exhibit shop (the owner's walk-through flights; reference only, not in the repo), built to the traced plan
  // docs/warehouse-plan.json (draft 3) and docs/tc-warehouse-plan.png. x east, z south. No real company names, logos or people.
  const ICE_F = 0.06; // the rink's friction (concrete: the quad's own 0.45)
  function buildTCWarehouse(real) {
    // Rebuilt 2026-12-08 from the owner's HD walk-through flight (docs/warehouse-plan.json draft 3, docs/tc-warehouse-plan.png):
    // offices on the west end, the warehouse hall (64 x 44 m) in the middle, the saw room behind a taped drywall wall at the east
    // end, the print, dark, paint and first aid rooms off the south wall. x east, z south. No real names, logos or people.
    const TC_GOALS = []; // the hockey nets' insides, for the goal horn
    // real: built for TC Warehouse (real size), which `tcRealSize` shrinks afterwards: people doors are built 1 / TC_REAL_K wide so
    // they come out 0.9 m again
    const DK = real ? TC_REAL_K : 1,
      doorW = w => (w <= 1.2 ? w / DK : w);
    const K = kit(),
      { O, box, pipe, neon } = K,
      { bar, slabOU } = parts(K);
    let seed = 7711;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const H = 7.6, // the hall's roof deck
      T = 0.3,
      OH = 2.7, // office ceilings
      SH = 3.2, // the print room and its neighbours
      PH = 5.0, // the paint room
      GY = 6.6, // the red girders' middle
      HX0 = -32,
      HX1 = 32,
      HZ0 = -22,
      HZ1 = 22,
      SX = 22, // the saw room's taped wall
      trim = { noSurvey: true },
      seen = { noCollide: true },
      dec = { noCollide: true, decal: 1 },
      lit = { noCollide: true, glow: true },
      RY = { s: 0, n: Math.PI, e: Math.PI / 2, w: -Math.PI / 2 },
      sign = (o, c, w, h, face, mat, glow) =>
        o.vis.push({ shape: 'sign', c, w, h, ry: RY[face], mat, decal: 1, alpha: true, ...(glow ? { glow: true } : {}) }),
      floorSign = (o, c, w, h, mat, d = 1, ry = 0) => o.vis.push({ shape: 'sign', c, w, h, rx: -Math.PI / 2, ry, mat, decal: d });
    // a straight wall along x (at z = at) or along z (at x = at) with door openings: holes [[centre, width, height, gap name, sill]]
    const wallRun = (name, axis, at, a, b, h, mat, n, holes = []) => {
      const o = O(name, 'wall', { wallNormal: n }),
        ax = axis === 'x';
      const seg = (u0, u1, ya, yb, opt) => {
        if (u1 - u0 < 0.01 || yb - ya < 0.01) return;
        box(
          o,
          ax ? v3((u0 + u1) / 2, (ya + yb) / 2, at) : v3(at, (ya + yb) / 2, (u0 + u1) / 2),
          ax ? v3((u1 - u0) / 2, (yb - ya) / 2, T / 2) : v3(T / 2, (yb - ya) / 2, (u1 - u0) / 2),
          mat,
          0,
          0,
          0,
          opt
        );
      };
      let u = a;
      for (const [c, w0, hh, gname, sill = 0] of holes.slice().sort((p, q) => p[0] - q[0])) {
        const w = doorW(w0);
        seg(u, c - w / 2, 0, h);
        seg(c - w / 2, c + w / 2, hh, h, trim); // the lintel: never an over/under of its own
        if (sill) seg(c - w / 2, c + w / 2, 0, sill, trim);
        u = c + w / 2;
        if (gname)
          O(gname, 'gap', {
            gap: {
              c: ax ? v3(c, (hh + sill) / 2, at) : v3(at, (hh + sill) / 2, c),
              n: ax ? v3(0, 0, 1) : v3(1, 0, 0),
              hu: w / 2 - 0.07,
              hv: (hh - sill) / 2 - 0.07,
              u: ax ? v3(1, 0, 0) : v3(0, 0, 1)
            }
          });
      }
      seg(u, b, 0, h);
      return o;
    };
    // a door frame drawn round an opening in a wall (a little proud of both faces)
    const frame = (o, axis, at, c, w0, h, mat, d = T / 2 + 0.03) => {
      const w = doorW(w0);
      const ax = axis === 'x',
        P = (u, y) => (ax ? v3(u, y, at) : v3(at, y, u)),
        Hh = (hu, hy) => (ax ? v3(hu, hy, d) : v3(d, hy, hu));
      for (const s of [-1, 1]) box(o, P(c + s * (w / 2 + 0.04), h / 2), Hh(0.04, h / 2), mat, 0, 0, 0, seen);
      box(o, P(c, h + 0.04), Hh(w / 2 + 0.08, 0.04), mat, 0, 0, 0, seen);
    };
    // ================================================================================== the shell (draft 4)
    // Draft 4 (2026-12-08, from a 3D solve of the HD flight: docs/warehouse-plan.json): the hall is x -31..15, z -40..7 with the
    // dock doors in its north wall at the west end; the taped drywall wall at x 15 with the saw room (z -40..-14), the paint room
    // (z -14..0) and the print room (z 0..7) behind it; the lobby (x 22..32, z 0..10) and showroom (z 10..20) at the south-east;
    // the offices along the south side (x -21..20, z 7..23) round one long corridor; the grey-mat bay (x -31..-21, z 7..20.5) runs
    // on south along the offices' west wall with the kitchen's green door and the rack corner doorway in it.
    // The blocks further down were first built in draft 3's frame; `place` moves what a block builds into its draft-4 place.
    const XW = -31, // the hall's west wall (inner face)
      XT = 15, // the taped wall (hall face)
      XE = 32, // the east wall (inner face)
      ZN = -40, // the north wall (inner face)
      ZS = 7, // the hall's south wall (hall face): the offices begin
      XK = -21, // the bay's east wall (bay face): kitchen and first aid behind it
      ZB = 20.5, // the bay's south wall
      ZO = 23, // the offices' south wall
      ZP = -14, // saw room | paint room
      ZL = 0, // paint room | print room and lobby
      XL = 22, // print room | lobby
      ZC0 = 13.5, // the corridor
      ZC1 = 16.5,
      XR = 20, // the showroom's west wall
      XD = 9.6, // the dip: the white block's east face, where the hall's south wall steps back
      DX = 12.8, // where the dip's back wall turns forward on a slant to the saw room wall's line at XT
      ZH = 8.6, // the small hallway east behind the graphics room (z ZS..ZH, bob's sketch 2026-12-09): the slant ends at its south side
      TC_COLS = [
        [-11, -16],
        [-11, -4],
        [1, -16],
        [1, -4],
        [13, -28]
      ];
    const OW = OH + 0.3;
    // the hall: painted block, the dock doors at the west end of the north wall
    wallRun('North Wall', 'x', ZN - T / 2, XW - T, XE + T, H, 'tcWall', v3(0, 0, 1), [
      [-20, 3.6, 3.6, 'Dock Door'],
      [-14.4, 3.6, 3.6]
    ]);
    wallRun('West Wall', 'z', XW - T / 2, ZN, ZB + T, H, 'tcWall', v3(1, 0, 0));
    wallRun('East Wall', 'z', XE + T / 2, ZN, ZL, H, 'tcWall', v3(-1, 0, 0));
    wallRun('Bay South Wall', 'x', ZB + T / 2, XW - T, XK, H, 'tcWall', v3(0, 0, -1));
    // the bay's east wall: block, full height, the kitchen's green door in it (the rack corner doorway's teal door is drawn on it)
    wallRun('Bay East Wall', 'z', XK + T / 2, ZS, ZB + T, H, 'tcWall', v3(-1, 0, 0), [[15.5, 0.9, 2.03, 'Kitchen Door']]);
    wallRun('Office West Wall', 'z', XK + T / 2, ZB + T, ZO + T, OW, 'tcWall', v3(-1, 0, 0));
    // the hall's south wall: the offices behind it, a door into the cubicles, and the dip (TC More's photo, 2026-12-09): east of a
    // white block the wall steps back into a red-floored recess open to the roof (x `XD`..XT, z ZS..10), the passage under it
    const dipZ = x => 10 + T / 2 - ((x - DX) * (10 - ZH)) / (XT + T / 2 - DX); // the slant's z at x
    // the dip's west side (bob, 2026-12-11): a straight wall at XS, the back wall running on west to it
    const XS = XD - (XT + T / 2 - DX);
    wallRun('Hall South Wall', 'x', ZS + T / 2, XK + T, XT, H, 'tcWall', v3(0, 0, -1), [
      [-15.9, 0.9, 2.03, 'Kitchen Back Door'],
      [0, 0.9, 2.03, 'Office Door'],
      [(XS + XT) / 2, XT - XS, H]
    ]);
    // bob, 2026-12-11 (from the real footage): the shelf along the dip is one shelf along its back wall, so the back wall runs on
    // west to XS and the dip's west side is a straight wall there (the west slant is gone)
    wallRun('Dip Wall', 'z', XS - T / 2, ZS + T, 10 + T, H, 'tcWall', v3(1, 0, 0));
    // bob, 2026-12-09, outlining TC More's photo: the dip's back runs straight from the block to x `DX`, then its east side angles
    // forward to the hall's south wall at the saw room wall (no straight east side); the tall rack stands in front of the slant
    wallRun('Dip Wall', 'x', 10 + T / 2, XS - T, DX, H, 'tcWall', v3(0, 0, -1), [[(8 + DX) / 2, DX - 8, OW]]);
    {
      const dw = O('Dip Wall', 'wall', { wallNormal: v3(-0.787, 0, -0.617) }),
        ax = DX,
        az = 10 + T / 2,
        bx = XT + T / 2,
        bz = ZH + T / 2;
      const len = Math.hypot(bx - ax, bz - az);
      box(dw, v3((ax + bx) / 2, H / 2, (az + bz) / 2), v3(len / 2 + T / 2, H / 2, T / 2), 'tcWall', Math.atan2(az - bz, bx - ax));
      // the office ceiling behind the slant, in strips
      const cb = O('Office Ceiling', 'deco');
      for (let i = 0; i < 8; i++) {
        const x0 = DX + ((XT - DX) * i) / 8,
          x1 = DX + ((XT - DX) * (i + 1)) / 8,
          z0 = dipZ(x0) - 0.1;
        box(cb, v3((x0 + x1) / 2, OH + 0.15, (z0 + 10) / 2), v3((x1 - x0) / 2, 0.15, (10 - z0) / 2), 'tcCeil');
      }
    }
    // the taped drywall wall: the saw room's opening and roll-up, the paint room's steel door, the print room's door
    wallRun('Saw Room Wall', 'z', XT + T / 2, ZN, ZS + T, H, 'tcTaped', v3(-1, 0, 0), [
      [-33, 3, 3, 'Saw Room Opening'],
      [-21, 3.6, 3.6, 'Saw Room Roll-up'],
      [-7, 1.8, 2.4, 'Paint Room Door']
    ]);
    // the small hallway (bob's sketch, 2026-12-09): from the dip's corner east along the back of the graphics room (the old print
    // room, its door now on the hall face of the saw room wall beside the red rack), a dead end at x 19.7
    // floor to roof (bob, 2026-12-09: "the hallway should be as tall as the ceiling, not leaving a big gap there")
    wallRun('Hallway Wall', 'x', ZH + T / 2, XT, 19.7 + T, H, 'tcOffice', v3(0, 0, -1));
    wallRun('Hallway Wall', 'z', 19.7 + T / 2, ZS + T, ZH, H, 'tcOffice', v3(-1, 0, 0));
    {
      // the graphics room's south wall carried up to the roof over the hallway's north side
      const hw = O('Hallway Wall', 'wall', { wallNormal: v3(0, 0, 1) });
      box(hw, v3((XT + T + 19.7 + T) / 2, (SH + 0.3 + H) / 2, ZS + T / 2), v3((19.7 - XT) / 2, (H - SH - 0.3) / 2, T / 2), 'tcOffice');
    }
    wallRun('Paint Room Wall', 'x', ZP - T / 2, XT + T, XE, H, 'tcWall', v3(0, 0, 1));
    wallRun('Paint Room Wall', 'x', ZL - T / 2, XT + T, XE, H, 'tcWall', v3(0, 0, -1));
    // the print room, the lobby and the showroom (low rooms under their own ceilings)
    wallRun('Print Room Wall', 'z', XL, ZL + T, ZS, SH + 0.3, 'tcWhite', v3(-1, 0, 0));
    wallRun('Print Room Wall', 'x', ZS + T / 2, XT + T, XL + T / 2, SH + 0.3, 'tcWhite', v3(0, 0, -1));
    wallRun('Lobby East Wall', 'z', XE + T / 2, ZL, 20 + T, OW, 'tcWall', v3(-1, 0, 0));
    wallRun('Showroom Wall', 'x', 10 + T / 2, 8, XE, OW, 'tcOffice', v3(0, 0, -1), [
      // (bob, 2026-12-10: no door behind the dip's shelf; the back office keeps its door off the corridor)
      [27, 1.8, 2.2, 'Showroom Doors']
    ]);
    wallRun('Showroom Wall', 'x', 20 + T / 2, XR, XE + T, OW, 'tcOffice', v3(0, 0, -1));
    wallRun('Showroom Wall', 'z', XR + T / 2, 10 + T, ZO + T, OW, 'tcWalnut', v3(-1, 0, 0), [[15, 1.8, 2.2, 'Showroom Side Doors']]);
    // the offices: the kitchen at the west end (its back door in the hall's south wall behind the rack corner, bob 2026-12-09), the cubicles and the back office north of the corridor, a row of
    // glass offices south of it (2.7 m ceilings)
    wallRun('Office Partition', 'z', -15 - T / 2, ZS + T, ZO, OW, 'tcOffice', v3(1, 0, 0), [[15, 0.9, 2.03, 'Kitchen Doorway']]);
    wallRun('Kitchen Wall', 'x', 19, XK + T, -15 - T, OW, 'tcOffice', v3(0, 0, -1));
    wallRun('Office Partition', 'z', 8, 10 + T, ZC0, OW, 'tcOffice', v3(-1, 0, 0));
    wallRun('Back Office Wall', 'x', ZC0 + T / 2, 8 + T / 2, XR, OW, 'tcOffice', v3(0, 0, 1), [[18, 0.9, 2.03, 'Back Office Door']]);
    wallRun('Office South Wall', 'x', ZO + T / 2, XK, XR + T, OW, 'tcWall', v3(0, 0, -1));
    {
      const doors = [-12, -6, 0, 6, 12],
        g = O('Office Glass', 'deco');
      wallRun(
        'Office Front',
        'x',
        ZC1,
        -15,
        15,
        1.0,
        'tcOffice',
        v3(0, 0, -1),
        doors.map(c => [c, 0.9, 1.0])
      );
      let u = -15;
      for (const c of doors) {
        const dh = doorW(0.9) / 2;
        box(g, v3((u + c - dh) / 2, 1.0 + 1.03 / 2, ZC1), v3((c - dh - u) / 2, 1.03 / 2, 0.03), 'tcGlassF', 0, 0, 0, trim);
        frame(g, 'x', ZC1, c, 0.9, 2.03, 'tcWalnut', 0.07);
        O('Office Door', 'gap', { gap: { c: v3(c, 1.0, ZC1), n: v3(0, 0, 1), hu: dh - 0.07, hv: 0.94, u: v3(1, 0, 0) } });
        u = c + dh;
      }
      box(g, v3((u + 15) / 2, 1.0 + 1.03 / 2, ZC1), v3((15 - u) / 2, 1.03 / 2, 0.03), 'tcGlassF', 0, 0, 0, trim);
      box(g, v3(0, (2.03 + OH) / 2, ZC1), v3(15, (OH - 2.03) / 2, 0.03), 'tcOffice', 0, 0, 0, trim);
      for (const x of [-9, -3, 3, 9]) wallRun('Office Partition', 'z', x, ZC1 + 0.15, ZO, OW, 'tcOffice', v3(1, 0, 0));
      // the dark room at the corridor's east end: black walls
      wallRun('Dark Room Wall', 'z', 15, ZC1, ZO, OW, 'tcBlack', v3(1, 0, 0));
      wallRun('Dark Room Wall', 'x', ZC1, 15 + T / 2, XR, OW, 'tcBlack', v3(0, 0, -1), [[17.5, 0.9, 2.03, 'Dark Room Door']]);
    }
    // roofs and ceilings
    {
      const r = O('Hall Roof', 'deco');
      box(r, v3((XW + XE) / 2, H + 0.15, (ZN + ZL) / 2), v3((XE - XW) / 2 + T, 0.15, (ZL - ZN) / 2 + T), 'tcDeck');
      box(r, v3((XW + XT) / 2, H + 0.15, (ZL + ZS) / 2), v3((XT - XW) / 2 + T, 0.15, (ZS - ZL) / 2), 'tcDeck');
      box(r, v3((XW + XK) / 2, H + 0.15, (ZS + ZB) / 2), v3((XK - XW) / 2 + T, 0.15, (ZB - ZS) / 2 + T), 'tcDeck');
      const c = O('Office Ceiling', 'deco');
      // no ceiling over the dip (x XD..XT, z ZS..10): it is open to the roof
      box(c, v3((XK + XS) / 2, OH + 0.15, (ZS + ZO) / 2), v3((XS - XK) / 2, 0.15, (ZO - ZS) / 2), 'tcCeil');
      box(c, v3((XS + XD) / 2, OH + 0.15, (10 + ZO) / 2), v3((XD - XS) / 2, 0.15, (ZO - 10) / 2), 'tcCeil');
      // the small hallway (x XT..19.7, z ZS..ZH) is open to the roof like the dip (restored, bob 2026-12-11)
      box(c, v3((XT + XR) / 2, OH + 0.15, (ZH + T + ZO) / 2), v3((XR - XT) / 2, 0.15, (ZO - ZH - T) / 2), 'tcCeil');
      box(r, v3((XT + 19.7 + T) / 2, H + 0.15, (ZS + ZH + T) / 2), v3((19.7 + T - XT) / 2, 0.15, (ZH + T - ZS) / 2), 'tcDeck');
      box(c, v3((XD + XT) / 2, OH + 0.15, (10 + ZO) / 2), v3((XT - XD) / 2, 0.15, (ZO - 10) / 2), 'tcCeil');
      box(r, v3((XS + XT) / 2, H + 0.15, (ZS + 10) / 2), v3((XT - XS) / 2, 0.15, (10 - ZS) / 2), 'tcDeck');
      box(c, v3((XR + XE) / 2, OH + 0.15, (10 + 20) / 2), v3((XE - XR) / 2, 0.15, 5), 'tcCeil');
      box(c, v3((XL + XE) / 2, OH + 0.15, (ZL + 10) / 2), v3((XE - XL) / 2, 0.15, 5), 'tcCeil');
      box(c, v3((XR + XL) / 2, OH + 0.15, (ZS + 10) / 2), v3((XL - XR) / 2, 0.15, 1.5), 'tcCeil');
      box(c, v3((XT + XL) / 2, SH + 0.15, (ZL + ZS) / 2), v3((XL - XT) / 2, 0.15, (ZS - ZL) / 2), 'tcCeil');
      box(c, v3((XT + XE) / 2, PH + 0.15, (ZP + ZL) / 2), v3((XE - XT) / 2, 0.15, (ZL - ZP) / 2), 'tcDeck');
      // open-web joists (east-west) resting on the red girders (north-south): the girders are the beams to loop; the joists are
      // solid but never over/unders
      const j = O('Roof Joist', 'deco');
      for (let z = ZN + 1; z <= ZS - 0.4; z += 1.75) {
        const x1 = z < ZL ? XE : XT;
        box(j, v3((XW + x1) / 2, 7.12, z), v3((x1 - XW) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
      }
      for (let z = ZS + 1; z <= ZB - 0.4; z += 1.75)
        box(j, v3((XW + XK) / 2, 7.12, z), v3((XK - XW) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
      for (const z of [8.1, 9.5]) {
        const x1 = DX + ((10 + T / 2 - z) * (XT + T / 2 - DX)) / (10 - ZS) - 0.1; // up to the slant
        const x0 = XS; // from the dip's west wall
        box(j, v3((x0 + x1) / 2, 7.12, z), v3((x1 - x0) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
      }
      for (const [x, z0, z1] of [
        [-23, ZN, ZS],
        [-11, ZN, ZS],
        [1, ZN, ZS],
        [13, ZN, ZS],
        [21.5, ZN, ZL],
        [27, ZN, ZL]
      ]) {
        const zc = (z0 + z1) / 2,
          hz = (z1 - z0) / 2,
          g = slabOU('Roof Beam', v3(x, GY, zc), v3(0.09, 0.22, hz), 'tcGirder');
        g.obstacle.floor = GY - 3.4; // unders count from about 3 m below it
        for (const y of [GY - 0.22, GY + 0.22]) box(g, v3(x, y, zc), v3(0.16, 0.02, hz), 'tcGirder', 0, 0, 0, seen);
      }
    }
    // the stripes: red, white and green bands round the saw room, and along the north wall east of the dock; a conduit over them
    {
      const s = O('Wall Stripes', 'deco'),
        bands = [
          [1.2, 1.6, 'tcRed'],
          [1.6, 1.9, 'tcWhite'],
          [1.9, 2.3, 'tcGreen']
        ];
      const run = (axis, at, a, b) => {
        for (const [y0, y1, m] of bands)
          box(
            s,
            axis === 'x' ? v3((a + b) / 2, (y0 + y1) / 2, at) : v3(at, (y0 + y1) / 2, (a + b) / 2),
            axis === 'x' ? v3((b - a) / 2, (y1 - y0) / 2, 0.006) : v3(0.006, (y1 - y0) / 2, (b - a) / 2),
            m,
            0,
            0,
            0,
            dec
          );
      };
      run('x', ZN + 0.012, -10, 10.4); // up to the corner booth
      run('x', ZN + 0.012, XT + T + 0.02, XE - 0.02);
      run('z', XE - 0.012, ZN + 0.02, ZP - T - 0.02);
      pipe(s, v3(-10, 3.1, ZN + 0.04), v3(XE - 0.2, 3.1, ZN + 0.04), 0.03, 'galv', trim);
    }
    // ================================================================================== columns, lights, sprinklers
    {
      const col = O('Shop Column', 'pole');
      for (const [x, z] of TC_COLS) pipe(col, v3(x, 0, z), v3(x, GY - 0.22, z), 0.13, 'tcColumn');
      const lt = O('Strip Light', 'deco');
      for (let x = -28; x <= 30; x += 5.8)
        for (const z of [-35, -25, -15, -5, 3]) if (z < ZL || x < XT) neon(lt, v3(x, 6.25, z), v3(0.1, 0.03, 1.2), 'tcLight');
      for (const [x, z] of [
        [-22, -32],
        [-6, -32],
        [8, -26],
        [-22, -12],
        [-6, -12],
        [7, -6],
        [24, -30],
        [24, -6]
      ])
        O('Shop Light', 'deco', { light: v3(x, 6.0, z), lightColor: 0xfff4e2, lightPower: 55, lightRange: 28, float: true });
      const sp = O('Sprinkler Main', 'deco', { float: true });
      for (const z of [-38, -29, -20, -11, -2])
        pipe(sp, v3(XW + 0.4, 6.85, z), v3(XE - 0.4, 6.85, z), 0.045, 'tcSprink', { noCollide: true });
      pipe(sp, v3(XW + 0.4, 6.85, 4), v3(XT - 0.4, 6.85, 4), 0.045, 'tcSprink', { noCollide: true });
      pipe(sp, v3(XW + 0.4, 6.85, 14), v3(XK - 0.4, 6.85, 14), 0.045, 'tcSprink', { noCollide: true });
    }
    // ================================================================================== small builders
    const table = (name, x, z, lx, lz, h, top, leg, th = 0.03) => {
      const o = O(name, 'deco');
      box(o, v3(x, h - th, z), v3(lx / 2, th, lz / 2), top);
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          box(
            o,
            v3(x + sx * (lx / 2 - 0.12), (h - 2 * th) / 2, z + sz * (lz / 2 - 0.12)),
            v3(0.05, (h - 2 * th) / 2, 0.05),
            leg,
            0,
            0,
            0,
            trim
          );
      return o;
    };
    const chair = (o, x, z, ry, mat) => {
      const c = Math.cos(ry),
        s = Math.sin(ry);
      box(o, v3(x, 0.46, z), v3(0.23, 0.03, 0.23), mat, ry, 0, 0, trim);
      pipe(o, v3(x, 0.03, z), v3(x, 0.43, z), 0.03, 'tcBlack', trim);
      box(o, v3(x, 0.02, z), v3(0.26, 0.02, 0.26), 'tcBlack', ry, 0, 0, trim);
      box(o, v3(x + s * 0.22, 0.82, z + c * 0.22), v3(0.22, 0.3, 0.03), mat, ry, 0, 0, trim);
    };
    // an open step ladder: fly through the A
    const ladder = (x, z, alongX, mat = 'tcRed', tall = 2.4) => {
      const o = O('Step Ladder', 'deco'),
        P = (du, y, dw) => (alongX ? v3(x + du, y, z + dw) : v3(x + dw, y, z + du)),
        s = tall / 2.4;
      for (const w of [-0.25, 0.25]) {
        pipe(o, P(-0.7 * s, 0, w), P(0, tall, w), 0.025, mat, trim);
        pipe(o, P(0.7 * s, 0, w), P(0, tall, w), 0.025, mat, trim);
      }
      for (let i = 1; i <= 6; i++)
        pipe(o, P((-0.7 + 0.1 * i) * s, (tall / 7) * i, -0.25), P((-0.7 + 0.1 * i) * s, (tall / 7) * i, 0.25), 0.012, 'galv', trim);
      box(o, P(0, tall + 0.02, 0), alongX ? v3(0.1, 0.03, 0.3) : v3(0.3, 0.03, 0.1), 'tcBlack', 0, 0, 0, trim);
      O('Step Ladder opening', 'gap', {
        gap: {
          c: P(0.12 * s, tall / 2, 0),
          n: alongX ? v3(0, 0, 1) : v3(1, 0, 0),
          hu: 0.15 * s,
          hv: tall * 0.2,
          u: alongX ? v3(1, 0, 0) : v3(0, 0, 1)
        }
      });
    };
    const crates = (o, x, z, w, d, n, hh = 0.6) => {
      for (let i = 0; i < n; i++) {
        box(o, v3(x, hh + 2 * hh * i, z), v3(w / 2, hh, d / 2), i % 2 ? 'tcCrate2' : 'tcCrate');
        box(o, v3(x, hh + 2 * hh * i + hh * 0.35, z - d / 2 - 0.006), v3(0.3, 0.14, 0.004), i % 3 ? 'tcWhite' : 'tcSticker', 0, 0, 0, dec);
      }
    };
    // teal uprights, orange beams at three levels, boxes and tubes on them
    let fs = 9137;
    const fr = () => (fs = (fs * 1664525 + 1013904223) >>> 0) / 4294967296;
    const rackRun = (name, x0, x1, zc, d, top = 4.4, beam = 'tcRackRed') => {
      const o = O(name, 'deco'),
        n = Math.max(1, Math.round((x1 - x0) / 2.7)),
        bw = (x1 - x0) / n;
      for (let i = 0; i <= n; i++)
        for (const s of [-1, 1])
          box(o, v3(x0 + bw * i, (top + 0.1) / 2, zc + (s * d) / 2), v3(0.04, (top + 0.1) / 2, 0.04), 'tcTeal', 0, 0, 0, trim);
      for (const y of [0.15, 1.6, 3.05, 4.4].filter(y => y <= top))
        for (const s of [-1, 1]) box(o, v3((x0 + x1) / 2, y, zc + (s * d) / 2), v3((x1 - x0) / 2, 0.06, 0.035), beam, 0, 0, 0, trim);
      for (const y of [0.24, 1.69, 3.14].filter(y => y < top)) {
        box(o, v3((x0 + x1) / 2, y, zc), v3((x1 - x0) / 2, 0.015, d / 2 - 0.04), 'tcPallet', 0, 0, 0, trim);
        for (let i = 0; i < n; i++) {
          const bx = x0 + bw * (i + 0.5);
          for (let k = 0; k < 3; k++) {
            if (fr() < 0.2) continue;
            const w = 0.22 + fr() * 0.15,
              h = 0.25 + fr() * 0.75,
              m = ['tcCard', 'tcCrate', 'tcWhite', 'tcCard', 'tcWrap'][Math.floor(fr() * 5)];
            box(o, v3(bx - bw / 3 + (k * bw) / 3, y + 0.015 + h / 2, zc), v3(w * (bw / 2.7), h / 2, d / 2 - 0.1), m, 0, 0, 0, trim);
          }
        }
      }
      for (let i = 0; i < n * 3; i++) {
        const x = x0 + 0.4 + (i * (x1 - x0 - 0.8)) / (n * 3 - 1 || 1),
          r = 0.12 + fr() * 0.16;
        pipe(o, v3(x, top + 0.06 + r, zc - d / 2 + 0.05), v3(x, top + 0.06 + r, zc + d / 2 - 0.05), r, 'tcTube', trim);
      }
      return o;
    };
    // move everything a block builds: T maps a point of draft 3's frame to its draft-4 place (sizes kept), ry turns it about the
    // vertical. Signs and tubes turn with it. Most blocks are rigid; the glass offices are squeezed front to back (see `squeeze`).
    // a curved desk round (cx, cz) at radius r, from angle a0 to a1 (a point is (cx + sin a r, cz - cos a r)), d deep and h high,
    // with an optional top of its own material and depth: drawn as smooth arcs (vis 'arcwall'), colliding as hidden boxes
    const arcDesk = (o, cx, cz, r, a0, a1, d, h, mat, topMat, topD) => {
      const ext = 0.3 / r,
        A0 = a0 - ext / 2,
        A1 = a1 + ext / 2,
        t0 = Math.PI / 2 - A1,
        t1 = Math.PI / 2 - A0,
        hide = { noSurvey: true, noDraw: true },
        n = Math.max(3, Math.ceil(((A1 - A0) * r) / 0.4));
      o.vis.push({ shape: 'arcwall', c: v3(cx, 0, cz), r0: r - d / 2, r1: r + d / 2, t0, t1, y0: 0, y1: h, mat });
      if (topMat)
        o.vis.push({ shape: 'arcwall', c: v3(cx, 0, cz), r0: r - topD / 2, r1: r + topD / 2, t0, t1, y0: h, y1: h + 0.06, mat: topMat });
      const w = ((A1 - A0) * r) / n / 2 + 0.02;
      for (let k = 0; k < n; k++) {
        const a = A0 + ((k + 0.5) / n) * (A1 - A0);
        const H = topMat ? h + 0.06 : h;
        box(o, v3(cx + Math.sin(a) * r, H / 2, cz - Math.cos(a) * r), v3(w, H / 2, d / 2), mat, a, 0, 0, hide);
      }
    };
    const place = (T, ry, fn) => {
      const n0 = K.objs.length;
      fn();
      const c = Math.cos(ry),
        sn = Math.sin(ry),
        D = p => v3(p.x * c + p.z * sn, p.y, -p.x * sn + p.z * c),
        quarter = Math.abs(sn) > 0.5;
      for (const o of K.objs.slice(n0)) {
        o.prims = o.prims.map(p => {
          const n =
            p.type === 'box'
              ? makeBox(T(p.c), p.h, p.euler[1] + ry, p.euler[0], p.euler[2])
              : p.type === 'capsule'
                ? makeCapsule(T(p.a), T(p.b), p.r)
                : p.type === 'sphere'
                  ? makeSphere(T(p.c), p.r)
                  : p;
          if (p.leaf) n.leaf = true;
          return n;
        });
        o.vis = o.vis.map(v => {
          const n = { ...v };
          if (v.c) n.c = T(v.c);
          if (v.a) n.a = T(v.a);
          if (v.b) n.b = T(v.b);
          if (v.euler) n.euler = [v.euler[0], v.euler[1] + ry, v.euler[2]];
          if (v.shape === 'sign' || v.shape === 'arcwall') n.ry = (v.ry || 0) + ry;
          if (v.shape === 'tube' && quarter) n.axis = v.axis === 'x' ? 'z' : 'x';
          if (v.shape === 'holeplate' && quarter) n.axis = v.axis === 'x' ? 'z' : 'x';
          return n;
        });
        if (o.obstacle) o.obstacle = { ...o.obstacle, a: T(o.obstacle.a), b: T(o.obstacle.b) };
        if (o.round) o.round = { ...o.round, c: T(o.round.c) };
        if (o.gap) o.gap = { ...o.gap, c: T(o.gap.c), n: D(o.gap.n), u: o.gap.u ? D(o.gap.u) : o.gap.u };
        if (o.light) o.light = T(o.light);
        if (o.wallNormal) o.wallNormal = D(o.wallNormal);
      }
    };
    // a rigid move: draft 3's point `from` goes to `to`, turned by ry
    const rigid = (from, to, ry) => {
      const c = Math.cos(ry),
        sn = Math.sin(ry);
      return p => {
        const x = p.x - from.x,
          z = p.z - from.z;
        return v3(to.x + x * c + z * sn, p.y, to.z - x * sn + z * c);
      };
    };
    // draft 3's west wall by the kitchen door -> the bay's east wall, turned half round (the rack corner doorway, the kitchen)
    const RDT = rigid(v3(-32, 0, -12.5), v3(XK, 0, 15.5), Math.PI);
    // draft 3's glass offices (x -60..-46, 14 m deep, the corridor to the east) -> the row south of the corridor (6.5 m deep, the
    // corridor to the north): the 2.5 m by the back wall and the 2 m by the glass front keep their depth, the middle is squeezed
    const squeeze = p => {
      const d = p.x + 60;
      return v3(p.z + 1, p.y, ZO - (d <= 2.5 ? d : d >= 12 ? d - 7.5 : 2.5 + ((d - 2.5) * 2) / 9.5));
    };
    // ================================================================================== the storage corner (north-west)
    {
      // a red-beamed pallet rack, built along draft 3's north wall and turned to run along the west wall north of the black booth:
      // shelves to go over and under, empty bays to thread
      place(rigid(v3(-32, 0, -22), v3(XW, 0, -24.5), Math.PI / 2), Math.PI / 2, () => {
        const x0 = -30.5,
          zc = -20.6,
          dz = 0.55,
          o = O('Pallet Rack', 'deco'),
          goods = { '0,0': 1, '2,0': 1, '3,0': 1, '1,1': 1, '3,1': 1, '0,2': 1, '2,2': 1 };
        for (let i = 0; i <= 5; i++)
          for (const s of [-1, 1]) box(o, v3(x0 + 2.7 * i, 2.7, zc + s * dz), v3(0.05, 2.7, 0.05), 'tcTeal', 0, 0, 0, trim);
        for (let b = 0; b < 5; b++) {
          const xc = x0 + 1.35 + 2.7 * b;
          for (const [L, y] of [
            [1, 1.6],
            [2, 3.2],
            [3, 4.8]
          ]) {
            slabOU('Rack Beam', v3(xc, y, zc), v3(1.3, 0.05, dz), 'tcRackRed');
            if (goods[b + ',' + L]) box(o, v3(xc, y + 0.05 + 0.5, zc), v3(1.0, 0.5, 0.45), b % 2 ? 'tcCard' : 'tcCrate', 0, 0, 0, trim);
            if (L === 3)
              for (let k = 0; k < 4; k++)
                pipe(
                  o,
                  v3(xc - 1.1, y + 0.2, zc - 0.36 + 0.24 * k),
                  v3(xc + 1.1, y + 0.2, zc - 0.36 + 0.24 * k),
                  0.11,
                  k % 2 ? 'tcVinyl' : 'tcCard',
                  trim
                );
          }
          if (goods[b + ',0']) box(o, v3(xc, 0.55, zc), v3(1.05, 0.55, 0.5), 'tcCrate2', 0, 0, 0, trim);
          for (const [L, ya, yb] of [
            [0, 0.06, 1.5],
            [1, 1.7, 3.1],
            [2, 3.3, 4.7]
          ])
            if (!goods[b + ',' + L])
              O('Rack Bay', 'gap', {
                gap: { c: v3(xc, (ya + yb) / 2, zc), n: v3(0, 0, 1), hu: 1.2, hv: (yb - ya) / 2 - 0.02, u: v3(1, 0, 0) }
              });
        }
      });
      // ---- the rack corner doorway (owner, 2026-12-08: "the doorway that i want extra detail paid attention to"). Placed a fourth
      // time on 2026-12-09: TC More circled its place on the plan (the hall just north of the kitchen, where the bay meets it), and the
      // HD flight agrees (frames flown east and west through it at z ~6.5-7, the rack's boards on the north side; flying north up the
      // grey mat at x -22.7 the rack is on the right). The rack runs NORTH-SOUTH along x -21 with its front to the west (the grey mat,
      // the bay), its back to the open hall; at its south end the top shelf carries on over a short passage to the hall's south wall,
      // the bear poster beside it on the bay's east wall (in line with the rack's front). Through the passage: the hall's south wall
      // with a window, the AED and a green door (Air75 flight 1:15-1:16), and the open hall north (1:18).
      // Built in a local frame (x along the rack from the wall, 0..1.5 the passage; z 0 the front, 1.4 the back), turned into place.
      place(rigid(v3(0, 0, 0), v3(XK, 0, ZS), Math.PI / 2), Math.PI / 2, () => {
        const FZ = 0, // the rack's front (bay side)
          BZ = 1.4, // its back (hall side)
          PX1 = 0, // the passage: from the wall ...
          PX0 = 1.5, // ... to the rack's end
          TOP = 2.12,
          UX = [PX0, PX0 + 2.1, PX0 + 4.2, PX0 + 6.3], // the rack's uprights, three bays north from the passage
          rk = O('Rack Corner', 'deco');
        for (const x of UX) for (const z of [FZ + 0.05, BZ - 0.05]) box(rk, v3(x, 1.7, z), v3(0.045, 1.7, 0.045), 'tcTeal', 0, 0, 0, trim);
        for (let b = 0; b < 3; b++) {
          const xa = UX[b],
            xb = UX[b + 1],
            xc = (xa + xb) / 2;
          for (const y of [TOP, 3.35])
            slabOU('Corner Rack Shelf', v3(xc, y - 0.05, (FZ + BZ) / 2), v3((xb - xa) / 2 - 0.05, 0.05, (BZ - FZ) / 2 + 0.04), 'tcRackRed');
          // upright sheets, frames and boards standing in the bottom level, faces to the bay (the white frames of the footage)
          for (let k = 0; k < 7; k++) {
            const x = xa + 0.2 + k * ((xb - xa - 0.4) / 6),
              tall = 1.55 + 0.08 * ((k * 3 + b) % 5);
            box(
              rk,
              v3(x, tall / 2, FZ + 0.45 + 0.05 * (k % 3)),
              v3(0.3 + 0.08 * (k % 2), tall / 2, 0.012),
              ['tcWhite', 'tcMDF', 'tcBlack', 'tcCrate'][(k + b) % 4],
              0,
              0.06 + 0.03 * (k % 3),
              0,
              trim
            );
          }
          // tubes lying front to back on the top shelf, boxes on the one above
          for (let k = 0; k < 3; k++) {
            const r = 0.2 + 0.05 * ((k + b) % 3);
            pipe(rk, v3(xa + 0.35 + k * 0.6, TOP + r, FZ + 0.02), v3(xa + 0.35 + k * 0.6, TOP + r, BZ - 0.05), r, 'tcTube', trim);
          }
          box(rk, v3(xc, 3.35 + 0.35, (FZ + BZ) / 2), v3(0.6, 0.35, 0.45), b % 2 ? 'tcCard' : 'tcCrate', 0, 0, 0, trim);
        }
        // the doorway: the shelf goes on over the passage, front beam to a plywood facing flush on the wall's end
        const post = O('Doorway Post', 'deco');
        box(post, v3(PX1 + 0.006, TOP / 2, (FZ + BZ) / 2), v3(0.006, TOP / 2, (BZ - FZ) / 2), 'tcOSB', 0, 0, 0, dec);
        // the rack's end panel: the passage's north side
        box(rk, v3(PX0 - 0.06, 0.94, (FZ + BZ) / 2), v3(0.012, 0.94, (BZ - FZ) / 2 - 0.06), 'tcOSB', 0, 0, 0, trim);
        // bob, 2026-12-09: "this spot should be known as the barani door … you have to barani this 'doorway'": K.W.A.D. D here
        const sh = slabOU(
          'Barani Door',
          v3((PX0 + 0.1 + PX1 + 0.012) / 2, TOP - 0.04, (FZ + BZ) / 2),
          v3((PX0 - PX1 + 0.088) / 2, 0.04, (BZ - FZ) / 2 + 0.02),
          'tcSteel'
        );
        sh.obstacle.floor = 0;
        for (const z of [FZ + 0.04, BZ - 0.06])
          box(rk, v3((PX0 + 0.1 + PX1 + 0.012) / 2, TOP - 0.09, z), v3((PX0 - PX1 + 0.088) / 2, 0.07, 0.04), 'tcRackRed', 0, 0, 0, trim);
        O('Barani Door Opening', 'gap', {
          gap: {
            c: v3((PX0 - 0.08 + PX1) / 2, (TOP - 0.14) / 2, FZ + 0.05),
            n: v3(0, 0, -1),
            hu: (PX0 - PX1 - 0.08) / 2 - 0.08,
            hv: (TOP - 0.14) / 2 - 0.08,
            u: v3(1, 0, 0)
          }
        });
        // on top of the doorway: two big tubes lying open to the bay and the hall, a black-wrapped roll, boxes stacked to ~3.6 m
        const tb = O('Doorway Tubes', 'deco');
        const tubes = [
          [PX0 - 0.33, 0.3, 'tcTube', true],
          [PX1 + 0.3, 0.27, 'tcTube', true],
          [(PX0 + PX1) / 2, 0.24, 'tcBlack', false]
        ];
        const TL = BZ - FZ,
          tz = (FZ + BZ) / 2;
        tubes.forEach(([x, r, m, fly], i) => {
          const y = i < 2 ? TOP + r + 0.01 : TOP + 0.6 + r;
          // a hollow tube: four flat sides inside its wall collide, the round tube is drawn
          const q = r * 0.72,
            hide = { noSurvey: true, noDraw: true };
          for (const sgn of [-1, 1]) {
            box(tb, v3(x, y + sgn * q, tz), v3(q, 0.012, TL / 2), m, 0, 0, 0, hide);
            box(tb, v3(x + sgn * q, y, tz), v3(0.012, q, TL / 2), m, 0, 0, 0, hide);
          }
          if (fly) {
            tb.vis.push({ shape: 'tube', c: v3(x, y, tz), r, l: TL, axis: 'z', mat: m });
            O('Doorway Tube', 'gap', { gap: { c: v3(x, y, tz), n: v3(0, 0, -1), hu: r * 0.45, hv: r * 0.45, u: v3(1, 0, 0) } });
          } else pipe(tb, v3(x, y, FZ - 0.02), v3(x, y, BZ), r, m, { noCollide: true });
        });
        for (const [x, y, z, w, h, d, m] of [
          [PX1 + 0.25, TOP + 1.12, FZ + 0.45, 0.21, 0.28, 0.4, 'tcCard'],
          [PX1 + 0.35, TOP + 1.6, FZ + 0.5, 0.3, 0.2, 0.35, 'tcCrate'],
          [PX0 - 0.14, TOP + 1.12, FZ + 0.4, 0.14, 0.3, 0.36, 'tcCard']
        ])
          box(tb, v3(x, y, z), v3(w, h, d), m, 0, 0, 0, trim);
        // on the bay's east wall beside the doorway, in line with the rack's front: the bear poster, the fire sign, an
        // extinguisher, the wreath
        sign(tb, v3(-0.75, 2.6, FZ - 0.012), 0.6, 1.2, 'n', 'tcBear', false);
        sign(tb, v3(-0.3, 1.85, FZ - 0.012), 0.3, 0.3, 'n', 'tcSignFire', false);
        pipe(tb, v3(-0.55, 0.55, FZ - 0.1), v3(-0.55, 1.05, FZ - 0.1), 0.07, 'tcForkRed', seen);
        const wr = O('Wreath', 'deco', { float: true });
        for (let i = 0; i < 12; i++)
          K.ball(wr, v3(-0.75 + Math.cos(i * 0.5236) * 0.24, 4.2 + Math.sin(i * 0.5236) * 0.24, FZ - 0.08), 0.07, 'tcPine', seen);
      });
      // behind the rack on the hall's south wall (the Air75 flight 1:15-1:16): the AED, the eye wash, a window
      {
        const ew = O('Eye Wash Corner', 'deco'),
          wz = ZS;
        box(ew, v3(-19.1, 1.75, wz - 0.05), v3(0.1, 0.12, 0.05), 'tcForkRed', 0, 0, 0, seen);
        box(ew, v3(-18.6, 1.5, wz - 0.04), v3(0.16, 0.2, 0.04), 'tcWhite', 0, 0, 0, seen);
        box(ew, v3(-17.4, 1.55, wz - 0.02), v3(0.9, 0.6, 0.02), 'tcBlack', 0, 0, 0, seen);
        box(ew, v3(-17.4, 1.55, wz - 0.035), v3(0.82, 0.52, 0.004), 'tcGlassF', 0, 0, 0, dec);
        // the kitchen's back door beside them is a real opening (Kitchen Back Door, in the offices block)
      }
      // the little white booth office, now in the hall's north-east corner by the taped wall, windows on two sides
      place(rigid(v3(-16.5, 0, -22), v3(10.5, 0, ZN), 0), 0, () => {
        const bo = O('Corner Booth', 'building', { wallNormal: v3(0, 0, 1) }),
          bx0 = -16.5,
          bx1 = -12.5,
          bz0 = HZ0,
          bz1 = -18.2,
          bh = 2.6;
        box(bo, v3((bx0 + bx1) / 2, bh + 0.05, (bz0 + bz1) / 2), v3((bx1 - bx0) / 2 + 0.05, 0.05, (bz1 - bz0) / 2 + 0.05), 'tcWhite');
        for (const [c, h] of [
          [v3(bx0, bh / 2, (bz0 + bz1) / 2), v3(0.05, bh / 2, (bz1 - bz0) / 2)],
          [v3(bx1, bh / 2, (bz0 + bz1) / 2), v3(0.05, bh / 2, (bz1 - bz0) / 2)]
        ])
          box(bo, c, h, 'tcWhite');
        box(bo, v3((bx0 + bx1) / 2, 0.5, bz1), v3((bx1 - bx0) / 2, 0.5, 0.05), 'tcWhite');
        box(bo, v3(bx0 + 0.6, 1.0 + 0.8, bz1), v3(0.6, 0.8, 0.05), 'tcWhite');
        box(bo, v3(bx1 - 0.85, 1.0 + 0.8, bz1), v3(0.85, 0.8, 0.05), 'tcWhite');
        box(bo, v3((bx0 + bx1) / 2, 2.25, bz1), v3((bx1 - bx0) / 2, 0.35, 0.05), 'tcWhite');
        box(bo, v3(bx0 + 1.85, 1.0 + 0.8, bz1), v3(0.65, 0.8, 0.02), 'tcGlassF', 0, 0, 0, trim);
        for (const k of [0, 1])
          pipe(
            bo,
            v3(bx0 + 0.3 + 1.2 * k, bh + 0.1, bz0 + 0.6),
            v3(bx0 + 0.3 + 1.2 * k, bh + 0.1, bz1 - 0.3),
            0.25 + 0.05 * k,
            'tcTube',
            trim
          );
        const tc = O('Tool Chest', 'deco');
        box(tc, v3(-14.6, 0.55, -17.4), v3(0.6, 0.55, 0.3), 'tcForkRed');
        for (let k = 0; k < 5; k++) box(tc, v3(-14.6, 0.25 + 0.2 * k, -17.1 + 0.002), v3(0.55, 0.004, 0.002), 'tcSteel', 0, 0, 0, dec);
      });
      // the grey floor mat down the middle of the bay, the black partition in the crate aisle, ladders, the cut table
      const mt = O('Floor Mat', 'deco');
      box(mt, v3(-26.8, 0.012, 12.6), v3(2.2, 0.012, 7.6), 'tcMatGrey', 0, 0, 0, trim);
      box(mt, v3(-26.8, 0.026, 14.3), v3(0.6, 0.003, 0.9), 'tcBlack', 0, 0, 0, dec);
      box(mt, v3(-24.0, 0.026, 6.0), v3(0.6, 0.003, 0.9), 'tcBlack', 0, 0, 0, dec);
      const pt = O('Black Partition', 'deco');
      box(pt, v3(-16, 1.3, -12), v3(1.6, 1.2, 0.04), 'tcBlack');
      for (const s of [-1, 1]) box(pt, v3(-16 + s * 1.4, 0.05, -12), v3(0.06, 0.05, 0.35), 'galv', 0, 0, 0, trim);
      ladder(-17.5, -8.5, true, 'tcBlue', 1.8);
      ladder(-27.5, -36.5, true, 'tcBulbY', 1.9);
      table('Cut Table', -26, -29, 2.4, 1.2, 0.9, 'tcWhite', 'tcSteel');
    }
    // ================================================================================== crate rows (draft 4: the block west of the middle)
    // built in draft 3's rows and turned a quarter: two short rows north, the long one along the crate aisle by the black booth
    place(rigid(v3(1.75, 0, -10.5), v3(-13.5, 0, -18.5), -Math.PI / 2), -Math.PI / 2, () => {
      const row = (zc, x0, n, tunnel, d = 2.4) => {
        const o = O('Crate Stack', 'building', { wallNormal: v3(0, 0, 1) });
        for (let i = 0; i < n; i++) {
          const x = x0 + 1.25 + 2.5 * i;
          if (i === tunnel) {
            box(o, v3(x, 3.0, zc), v3(1.6, 0.6, d / 2), 'tcCrate2'); // a crate bridging the gap
            O('Crate Tunnel', 'gap', { gap: { c: v3(x, 1.2, zc), n: v3(0, 0, 1), hu: 1.0, hv: 1.12, u: v3(1, 0, 0) } });
            continue;
          }
          const near = Math.abs(i - tunnel) === 1;
          crates(o, x, zc, 2.3, d, near ? 2 : 1 + Math.floor(rnd() * 2.99));
        }
      };
      row(-17.8, -11, 5, -9);
      row(-12.6, -12, 5, 2);
      row(-3.2, -6.5, 4, -9, 2.2);
      row(-3.2, 5.5, 4, 1, 2.2);
      // big wrapped crates and loose cartons between the rows
      const wp = O('Wrapped Pallet', 'deco');
      for (const [x, z, h] of [
        [-10.6, -8.2, 1.5],
        [1.4, -8.6, 1.1],
        [12.6, -9.2, 1.7],
        [-12.4, 0.4, 1.2]
      ]) {
        box(wp, v3(x, 0.07, z), v3(0.6, 0.07, 0.5), 'tcPallet', 0, 0, 0, trim);
        box(wp, v3(x, 0.14 + h / 2, z), v3(0.57, h / 2, 0.47), 'tcCard', 0, 0, 0, trim);
        box(wp, v3(x, 0.14 + h / 2, z), v3(0.59, h / 2 + 0.02, 0.49), 'tcWrap', 0, 0, 0, seen);
      }
    });
    // ================================================================================== the dock: roll-up doors, the forklift
    // draft 4: at the west end of the north wall (built at draft 3's place and moved)
    place(rigid(v3(0, 0, 0), v3(-25, 0, -18), 0), 0, () => {
      const o = O('Dock Doors', 'deco');
      box(o, v3(5, 3.75, HZ0 + 0.25), v3(1.9, 0.18, 0.2), 'tcDoorWhite', 0, 0, 0, trim); // the open one, rolled up over its opening
      o.vis.push({ shape: 'sign', c: v3(10.6, 1.8, HZ0 - 0.02), w: 3.56, h: 3.58, ry: 0, mat: 'tcSectional', decal: 1 });
      box(o, v3(10.6, 1.8, HZ0 - 0.06), v3(1.8, 1.8, 0.03), 'tcDoorWhite', 0, 0, 0, trim);
      for (const x of [3.15, 6.85, 8.75, 12.45]) box(o, v3(x, 1.85, HZ0 + 0.05), v3(0.05, 1.85, 0.05), 'galv', 0, 0, 0, seen);
      // the forklift: counterweight, cab cage, mast and forks; its guard and mast as gaps
      const f = O('Forklift', 'deco'),
        fx = 7.8,
        fz = -16.2; // forks to the north (toward the dock)
      box(f, v3(fx, 0.55, fz), v3(0.55, 0.4, 0.95), 'tcForkRed');
      box(f, v3(fx, 0.75, fz + 0.95), v3(0.55, 0.45, 0.18), 'tcForkRed', 0, 0, 0, trim);
      for (const sx of [-0.5, 0.5])
        for (const sz of [-0.6, 0.6]) box(f, v3(fx + sx, 0.17, fz + sz), v3(0.07, 0.17, 0.17), 'tcBlack', 0, 0, 0, trim);
      box(f, v3(fx, 1.02, fz + 0.3), v3(0.3, 0.06, 0.3), 'tcBlack', 0, 0, 0, trim);
      for (const sx of [-0.48, 0.48])
        for (const sz of [-0.45, 0.55]) pipe(f, v3(fx + sx, 0.95, fz + sz), v3(fx + sx, 2.15, fz + sz), 0.025, 'tcBlack', trim);
      box(f, v3(fx, 2.17, fz + 0.05), v3(0.52, 0.025, 0.55), 'tcBlack', 0, 0, 0, trim);
      for (const sx of [-0.3, 0.3]) {
        box(f, v3(fx + sx, 1.3, fz - 1.05), v3(0.04, 1.3, 0.05), 'tcBlack', 0, 0, 0, trim);
        box(f, v3(fx + sx * 0.9, 0.06, fz - 1.6), v3(0.05, 0.025, 0.55), 'tcSteel', 0, 0, 0, trim);
      }
      box(f, v3(fx, 2.55, fz - 1.05), v3(0.34, 0.04, 0.05), 'tcBlack', 0, 0, 0, trim);
      box(f, v3(fx, 0.55, fz - 1.12), v3(0.36, 0.25, 0.02), 'tcBlack', 0, 0, 0, trim);
      O('Forklift Mast', 'gap', { gap: { c: v3(fx, 1.6, fz - 1.05), n: v3(0, 0, 1), hu: 0.18, hv: 0.6, u: v3(1, 0, 0) } });
      O('Forklift Cab', 'gap', { gap: { c: v3(fx, 1.6, fz + 0.05), n: v3(1, 0, 0), hu: 0.35, hv: 0.42, u: v3(0, 0, 1) } });
      K.ball(f, v3(fx, 2.32, fz + 0.05), 0.12, 'tcRed', seen); // a toque on the cage, naturally
      K.ball(f, v3(fx, 2.47, fz + 0.05), 0.05, 'tcWhite', seen);
      // a pallet jack, empty pallet stacks, a second forklift parked by the shut door
      const pj = O('Pallet Jack', 'deco');
      box(pj, v3(3.2, 0.06, -15.6), v3(0.28, 0.04, 0.6), 'tcBulbY');
      pipe(pj, v3(3.2, 0.1, -16.2), v3(3.2, 1.15, -16.45), 0.02, 'tcBlack', trim);
      const p = O('Pallet Stack', 'deco');
      for (const [x, z, h] of [
        [13.4, -20.6, 2.4],
        [14.7, -20.6, 1.6],
        [16.0, -20.6, 3.0]
      ])
        box(p, v3(x, h / 2, z), v3(0.6, h / 2, 0.5), 'tcPallet');
    });
    // ================================================================================== the taped wall, sheet stacks, the saw room
    {
      const s = O('Sheet Stack', 'building', { wallNormal: v3(-1, 0, 0) });
      for (const [z, h] of [
        [-17, 2.4],
        [-13.8, 2.1],
        [-4, 1.5]
      ])
        for (let y = 0; y < h - 0.01; y += 0.3)
          box(s, v3(XT - 2.4, y + 0.15, z), v3(1.9, 0.15, 1.3), Math.round(y / 0.3) % 2 ? 'tcCrate2' : 'tcCrate');
      // the cubby niche in the wall, a red sign in it; the extinguisher and the exit light by the opening
      const n = O('Wall Cubby', 'deco');
      box(n, v3(XT - 0.04, 1.7, -28.6), v3(0.02, 0.7, 0.75), 'tcWalnut', 0, 0, 0, seen);
      box(n, v3(XT - 0.1, 1.05, -28.6), v3(0.1, 0.03, 0.75), 'tcCrate', 0, 0, 0, trim);
      K.disc(n, v3(XT - 0.07, 1.75, -28.6), 0.18, 0.01, 'tcRed');
      pipe(n, v3(XT - 0.07, 1.0, -31.1), v3(XT - 0.07, 1.45, -31.1), 0.065, 'tcForkRed', seen);
      neon(n, v3(XT - 0.17, 3.3, -34.9), v3(0.04, 0.1, 0.25), 'tcBulbR');
      // inside: two sliding table saws, an edge bander, a CNC; the dust trunk along the east wall with a duct to each, hoses down
      const trunk = bar('Dust Trunk', v3(30.6, 4.6, ZN + 0.5), v3(30.6, 4.6, ZP - 0.6), 0.22, 'tcDuct');
      for (const z of [-38.5, -30, -22, -16]) pipe(trunk, v3(30.6, 4.6, z), v3(31.85, 4.6, z), 0.05, 'galv', trim);
      const duct = (z, xm, top) => {
        const o = bar('Dust Duct', v3(30.35, 4.6, z), v3(xm, 4.6, z), 0.16, 'tcDuct');
        for (const s of [-1, 1]) pipe(o, v3(xm, 4.6, z), v3(xm - 0.2, top, z + s * 0.4), 0.09, 'tcHose', trim);
        if (30.2 - xm > 2.5)
          O('Duct Arch', 'gap', {
            gap: { c: v3((xm + 30.2) / 2 + 0.6, 2.0, z), n: v3(0, 0, 1), hu: (30.2 - xm) / 2 - 0.9, hv: 1.8, u: v3(1, 0, 0) }
          });
      };
      for (const z of [-36, -28.5]) {
        const o = O('Table Saw', 'deco');
        box(o, v3(26.5, 0.45, z), v3(0.5, 0.45, 0.6), 'tcSteel');
        box(o, v3(25.65, 0.87, z), v3(0.22, 0.03, 1.6), 'galv'); // the sliding table on its outrigger: air under it
        box(o, v3(25.65, 0.42, z + 1.45), v3(0.04, 0.42, 0.04), 'tcSteel', 0, 0, 0, trim);
        box(o, v3(25.9, 0.42, z - 0.2), v3(0.05, 0.42, 0.3), 'tcSteel', 0, 0, 0, trim);
        box(o, v3(26.5, 0.93, z), v3(0.48, 0.02, 0.58), 'tcGreen', 0, 0, 0, seen);
        duct(z, 26.9, 1.1);
      }
      {
        const o = O('Edge Bander', 'deco');
        box(o, v3(29.4, 0.6, -20), v3(0.6, 0.6, 3.2), 'tcWhite');
        box(o, v3(29.4, 1.25, -20), v3(0.55, 0.05, 3.1), 'tcGreen', 0, 0, 0, trim);
        box(o, v3(28.6, 0.42, -20), v3(0.2, 0.03, 3.1), 'galv', 0, 0, 0, trim);
        duct(-20, 29.7, 1.35);
      }
      {
        // a flatbed CNC: a black bed 0.9 m up, a gantry across it to fly under, the dust pipe arch over its end
        const o = O('CNC Machine', 'deco'),
          cx = 20.5,
          cz = -24;
        box(o, v3(cx, 0.42, cz), v3(1.05, 0.42, 2.7), 'tcSteel');
        box(o, v3(cx, 0.86, cz), v3(1.0, 0.02, 2.6), 'tcBlack', 0, 0, 0, trim);
        for (const s of [-1, 1]) box(o, v3(cx + s * 1.22, 1.4, cz - 1.2), v3(0.12, 0.52, 0.16), 'tcBlack', 0, 0, 0, trim);
        box(o, v3(cx, 2.04, cz - 1.2), v3(1.36, 0.12, 0.2), 'tcGreen');
        box(o, v3(cx + 0.2, 1.7, cz - 0.95), v3(0.14, 0.22, 0.14), 'tcSteel', 0, 0, 0, trim);
        O('CNC Gantry', 'gap', { gap: { c: v3(cx, 1.4, cz - 1.2), n: v3(0, 0, 1), hu: 0.95, hv: 0.45, u: v3(1, 0, 0) } });
        const ar = bar('Dust Pipe Arch', v3(cx - 2.2, 3.8, cz + 2.9), v3(cx + 2.6, 3.8, cz + 2.9), 0.13, 'tcDuct');
        for (const x of [cx - 2.2, cx + 2.6]) {
          pipe(ar, v3(x, 0.15, cz + 2.9), v3(x, 3.8, cz + 2.9), 0.13, 'tcDuct', trim);
          box(ar, v3(x, 0.04, cz + 2.9), v3(0.22, 0.04, 0.22), 'galv', 0, 0, 0, trim);
        }
        pipe(ar, v3(cx + 2.6, 3.8, cz + 2.9), v3(30.35, 4.6, cz + 2.9), 0.11, 'tcDuct', trim);
        for (const s of [-1, 1])
          pipe(ar, v3(cx + 0.2 + s * 0.3, 3.8, cz + 2.9), v3(cx + 0.2 + s * 0.12, 2.15, cz - 0.95), 0.08, 'tcHose', trim);
        O('Dust Pipe Arch', 'gap', { gap: { c: v3(cx + 0.2, 1.85, cz + 2.9), n: v3(0, 0, 1), hu: 2.2, hv: 1.62, u: v3(1, 0, 0) } });
      }
      // lumber and offcuts leaning on the east wall, a lumber rack on the north wall, sawdust
      const lu = O('Leaning Lumber', 'deco');
      for (let i = 0; i < 26; i++) {
        const z = ZN + 0.5 + i * 0.55 + fr() * 0.2,
          h = 1.8 + fr() * 1.4;
        box(
          lu,
          v3(31.6 - 0.17 * (h / 3), h / 2, z),
          v3(0.02, h / 2, 0.12 + fr() * 0.1),
          fr() < 0.5 ? 'tcCrate' : 'tcCrate2',
          0,
          0,
          0.09,
          trim
        );
      }
      const lr = O('Lumber Rack', 'deco');
      for (let x = 23.5; x <= 29.5; x += 2) {
        box(lr, v3(x, 2, ZN + 0.13), v3(0.06, 2, 0.1), 'tcTeal', 0, 0, 0, trim);
        for (const y of [1.0, 2.0, 3.0]) box(lr, v3(x, y, ZN + 0.7), v3(0.04, 0.05, 0.55), 'tcTeal', 0, 0, 0, trim);
      }
      for (const [y, m] of [
        [1.18, 'tcCrate'],
        [2.17, 'tcCrate2'],
        [3.15, 'tcCrate']
      ])
        box(lr, v3(26.5, y, ZN + 0.7), v3(3.4, 0.13, 0.45), m, 0, 0, 0, trim);
      const sd = O('Sawdust', 'deco');
      for (const z of [-36, -28.5]) floorSign(sd, v3(26.2, 0.008, z), 2.6, 2.2, 'tcSawdust', 1);
    }
    // ================================================================================== the shop: benches, the wooden doorway, racks
    {
      // draft 4: the shop is the open floor south of the rink, between the crates and the taped wall
      for (const [x, z, lx, lz] of [
        [-9.5, -13.8, 3.6, 1.6],
        [-9.5, -6.5, 3.6, 1.6],
        [-2.5, -6.5, 3.6, 1.6],
        [5.5, -14.6, 2.4, 1.2],
        [9, -11, 1.6, 3.2],
        [9, -3, 1.6, 3.6],
        [-3.5, -1, 2.4, 1.2]
      ])
        table('Assembly Bench', x, z, lx, lz, 0.9, 'tcCrate', 'tcCrate2', 0.04);
      // clutter on the benches: tools, offcuts, a mitre saw, bins underneath
      const cl = O('Bench Clutter', 'deco');
      for (const [x, z] of [
        [-10.4, -14.0],
        [-8.6, -6.7],
        [-1.8, -6.3],
        [9.1, -3.6]
      ]) {
        box(cl, v3(x, 0.96, z), v3(0.25, 0.06, 0.18), 'tcBulbY', 0, 0, 0, trim);
        box(cl, v3(x + 0.6, 0.93, z + 0.2), v3(0.5, 0.03, 0.12), 'tcCrate2', 0.3, 0, 0, trim);
        box(cl, v3(x + 0.2, 0.25, z), v3(0.3, 0.25, 0.25), 'tcBlue', 0, 0, 0, trim);
      }
      // THE WOODEN DOORWAY (owner: "important"; v 1:36, 4:48): a free-standing MDF door frame on the shop floor with a white
      // door hung open, the header 2.1 m up, a transom panel over it on the jambs' tall posts and an open gap between them:
      // fly through the door, or through the gap over it
      const dx = 3,
        dz = -11.5,
        ow = 0.92,
        dh = 2.1,
        tb = 2.74, // the transom panel's underside
        tt = 3.5,
        jw = 0.09,
        dd = O('Wooden Doorway', 'deco');
      for (const s of [-1, 1]) {
        box(dd, v3(dx + s * (ow / 2 + jw / 2), tt / 2, dz), v3(jw / 2, tt / 2, 0.075), 'tcMDF');
        box(dd, v3(dx + s * (ow / 2 + jw / 2), 0.03, dz), v3(jw / 2, 0.03, 0.45), 'tcMDF', 0, 0, 0, trim); // the feet that hold it up
      }
      box(dd, v3(dx, dh + 0.06, dz), v3(ow / 2, 0.06, 0.075), 'tcMDF', 0, 0, 0, trim); // the header
      box(dd, v3(dx, (tb + tt) / 2, dz), v3(ow / 2, (tt - tb) / 2, 0.06), 'tcMDF', 0, 0, 0, trim); // the transom panel
      for (const s of [-1, 1]) box(dd, v3(dx + s * (ow / 2 - 0.01), dh / 2, dz - 0.07), v3(0.01, dh / 2, 0.01), 'tcCrate', 0, 0, 0, seen); // stops
      // the door: hinged on the east jamb, swung open 75 deg toward the south
      const ha = (75 * Math.PI) / 180,
        hx = dx + ow / 2,
        hz = dz + 0.1,
        dw = ow - 0.02;
      box(
        dd,
        v3(hx - (Math.cos(ha) * dw) / 2, (dh - 0.02) / 2 + 0.01, hz + (Math.sin(ha) * dw) / 2),
        v3(dw / 2, (dh - 0.02) / 2, 0.022),
        'tcDoorWhite',
        ha,
        0,
        0,
        trim
      );
      K.ball(dd, v3(hx - Math.cos(ha) * (dw - 0.07), 1.0, hz + Math.sin(ha) * (dw - 0.07) + 0.04), 0.03, 'tcSteel', seen);
      O('Wooden Doorway', 'gap', { gap: { c: v3(dx, dh / 2, dz), n: v3(0, 0, 1), hu: ow / 2 - 0.1, hv: dh / 2 - 0.07, u: v3(1, 0, 0) } });
      O('Over the Wooden Doorway', 'gap', {
        gap: { c: v3(dx, (dh + 0.12 + tb) / 2, dz), n: v3(0, 0, 1), hu: ow / 2 - 0.07, hv: (tb - dh - 0.12) / 2 - 0.06, u: v3(1, 0, 0) }
      });
      // the bench behind it, the tall shop cabinets, rolling carts
      table('Assembly Bench', dx + 0.4, dz + 2.2, 3.2, 1.3, 0.9, 'tcWhite', 'tcCrate2', 0.04);
      const cb = O('Shop Cabinet', 'deco');
      for (const [x, z] of [
        [13.5, -9.5],
        [-14.5, -2.5],
        [13.8, 1.2]
      ]) {
        box(cb, v3(x, 1.05, z), v3(0.55, 1.05, 0.32), 'tcCrate');
        box(cb, v3(x, 1.05, z - 0.325), v3(0.004, 1.0, 0.004), 'tcCrate2', 0, 0, 0, dec);
      }
      table('Rolling Cart', -14, -15.5, 1.8, 0.9, 0.85, 'tcWhite', 'tcBlack');
      table('Rolling Cart', 12.5, -1, 1.8, 0.9, 0.85, 'tcWhite', 'tcBlack');
      ladder(-6.5, -11, false, 'tcBlue', 1.9);
      ladder(12, 2.5, true, 'tcBulbY', 2.1);
      // teal racks along the hall's south wall (either side of the office door), yellow flammables cabinets in front
      for (const [x0, x1] of [
        [-14, -2],
        [1.5, 7.0] // stops short of the dip's west wall at XS
      ])
        rackRun('Rack Run', x0, x1, ZS - 0.9, 1.1);
      const fc = O('Flammables Cabinet', 'deco');
      for (const x of [-7, 5.4]) {
        box(fc, v3(x, 0.9, ZS - 1.9), v3(0.55, 0.9, 0.3), 'tcBulbY');
        sign(fc, v3(x, 1.25, ZS - 1.9 - 0.31), 0.9, 0.5, 'n', 'tcSignFlam');
      }
      // trade-show pieces waiting: a slatted wood wall, a white counter with a blue edge, a white panel with a round hole cut in it
      const ex = O('Exhibit Pieces', 'deco');
      box(ex, v3(-15, 1.25, -1.5), v3(1.3, 1.25, 0.08), 'tcSlat');
      for (const s of [-1, 1]) box(ex, v3(-15 + s * 0.9, 0.03, -1.5), v3(0.06, 0.03, 0.45), 'tcBlack', 0, 0, 0, trim);
      box(ex, v3(5, 0.48, -0.8), v3(1.2, 0.48, 0.4), 'tcWhite');
      box(ex, v3(5, 0.98, -0.8), v3(1.22, 0.02, 0.42), 'tcBlue', 0, 0, 0, trim);
      const rw = O('Round Window Panel', 'deco'),
        px = -14.5,
        pz = -9,
        yc = 1.35,
        R = 0.5,
        tk = 0.04,
        W = 1.3,
        H2 = 2.5;
      box(rw, v3(px, (yc - R) / 2, pz), v3(W, (yc - R) / 2, tk), 'tcWhite', 0, 0, 0, trim);
      box(rw, v3(px, (yc + R + H2) / 2, pz), v3(W, (H2 - yc - R) / 2, tk), 'tcWhite', 0, 0, 0, trim);
      for (const s of [-1, 1]) box(rw, v3(px + s * (R + (W - R) / 2), yc, pz), v3((W - R) / 2, R, tk), 'tcWhite', 0, 0, 0, trim);
      rw.vis.push({ shape: 'holeplate', c: v3(px, yc, pz), r: R, t: tk * 2, axis: 'x', mat: 'tcWhite' });
      for (const s of [-1, 1]) box(rw, v3(px + s * 1.1, 0.05, pz), v3(0.06, 0.05, 0.35), 'tcBlack', 0, 0, 0, trim);
      O('Round Window', 'gap', { gap: { c: v3(px, yc, pz), n: v3(0, 0, 1), hu: 0.34, hv: 0.34, u: v3(1, 0, 0) } });
    }
    // ================================================================================== the offices (draft 4: along the south side)
    {
      // the kitchen behind the green door (wood-grain cabinets, a sink, the coffee maker, a fridge, table hockey): built in draft 3's
      // frame and turned with the rack corner doorway (RDT)
      place(RDT, Math.PI, () => {
        const kt = O('Kitchenette', 'deco');
        box(kt, v3(-35, 0.45, -15.55), v3(2.8, 0.45, 0.3), 'tcWoodgrain');
        box(kt, v3(-35, 0.92, -15.5), v3(2.85, 0.02, 0.35), 'tcWhite', 0, 0, 0, trim);
        box(kt, v3(-35, 1.85, -15.65), v3(2.8, 0.35, 0.18), 'tcWoodgrain', 0, 0, 0, trim);
        box(kt, v3(-37.4, 0.9, -13.2), v3(0.35, 0.9, 0.35), 'tcSteel');
        box(kt, v3(-34.2, 1.06, -15.45), v3(0.14, 0.12, 0.12), 'tcBlack', 0, 0, 0, trim);
        box(kt, v3(-35.8, 0.95, -15.4), v3(0.3, 0.02, 0.2), 'tcSteel', 0, 0, 0, seen);
        const th = table('Table Hockey', -35, -11.3, 1.2, 0.7, 0.8, 'tcIce', 'tcBlack', 0.05);
        box(th, v3(-35, 0.86, -11.3), v3(0.6, 0.03, 0.01), 'tcRed', 0, 0, 0, seen);
      });
      const gf = O('Green Door Frame', 'deco');
      frame(gf, 'z', XK + T / 2, 15.5, 0.9, 2.03, 'tcDoorGreen');
      // the kitchen's back door (bob, 2026-12-09: the green door behind the rack is the kitchen's): open, the leaf swung in
      // against the partition, a frame on the hall side; the lunch end of the kitchen behind it with a first-aid cabinet
      const bd = O('Kitchen Back Door Frame', 'deco');
      frame(bd, 'x', ZS + T / 2, -15.9, 0.9, 2.03, 'tcDoorGreen');
      box(bd, v3(-15.13, 1.02, ZS + T + 0.47), v3(0.025, 1.0, 0.44), 'tcGreen', 0, 0, 0, seen);
      box(bd, v3(-15.16, 1.5, ZS + T + 0.47), v3(0.004, 0.2, 0.12), 'tcGlassF', 0, 0, 0, dec);
      const lt = table('Lunch Table', -18.6, 9.6, 2.0, 0.9, 0.75, 'tcWoodgrain', 'tcBlack', 0.04);
      for (const [cx, cz, r] of [
        [-19.2, 8.75, Math.PI],
        [-18, 8.75, Math.PI],
        [-19.2, 10.45, 0],
        [-18, 10.45, 0]
      ])
        chair(lt, cx, cz, r, 'tcBlack');
      const fa = O('First Aid Room', 'deco');
      box(fa, v3(-20.55, 1.5, 11.5), v3(0.12, 0.3, 0.35), 'tcWhite');
      box(fa, v3(-20.42, 1.55, 11.5), v3(0.005, 0.08, 0.08), 'tcRed', 0, 0, 0, dec);
      // the corridor: the lateral files along its north side (the top open to the ceiling: fly over into the cubicles), a gap in them
      // in line with the door from the hall, swatch boards on the back office's wall, a copier, the red display tower
      for (const [x0, x1] of [
        [-15, -1],
        [1, 8 - T / 2]
      ]) {
        const lf = slabOU('Lateral Files', v3((x0 + x1) / 2, 1.05, ZC0 - 0.3), v3((x1 - x0) / 2, 1.05, 0.3), 'tcLatFile');
        lf.obstacle.floor = -5;
      }
      const sw = O('Sample Boards', 'deco');
      for (let x = 9.6; x < 17; x += 1.3) sign(sw, v3(x, 1.5, ZC0 + T + 0.02), 1.1, 0.95, 's', 'tcSwatch');
      const cp = O('Copier', 'deco');
      box(cp, v3(-3.6, 0.6, 11.6), v3(0.4, 0.6, 0.35), 'tcBlack');
      box(cp, v3(-3.6, 0.22, 10.5), v3(0.22, 0.22, 0.22), 'tcBlue');
      const rt = O('Display Tower', 'deco');
      box(rt, v3(-14.6, 1.0, 13.95), v3(0.4, 1.0, 0.22), 'tcRed');
      for (const y of [0.4, 0.9, 1.4]) box(rt, v3(-14.6, y, 14.18), v3(0.36, 0.02, 0.01), 'tcWhite', 0, 0, 0, dec);
      // cubicles between the hall and the files: low panels and desks, a walkway from the hall's door to the gap in the files
      const cu = O('Cubicle', 'deco');
      for (const zc of [ZS + 0.6, ZS + 3.3])
        for (const xc of [-11.5, -6.9, 4.4]) {
          box(cu, v3(xc, 0.75, zc), v3(1.9, 0.75, 0.03), 'tcCubicle');
          box(cu, v3(xc - 1.9, 0.75, zc + 1.2), v3(0.03, 0.75, 1.2), 'tcCubicle', 0, 0, 0, trim);
          box(cu, v3(xc, 0.74, zc + 0.45), v3(1.6, 0.025, 0.4), 'tcWhite', 0, 0, 0, trim);
          box(cu, v3(xc - 1.3, 0.37, zc + 0.45), v3(0.03, 0.36, 0.35), 'tcWhite', 0, 0, 0, trim);
          box(cu, v3(xc + 1.3, 0.37, zc + 0.45), v3(0.03, 0.36, 0.35), 'tcWhite', 0, 0, 0, trim);
          chair(cu, xc, zc + 1.3, Math.PI, 'tcBlack');
        }
      // the glass offices south of the corridor: desks and a drafting table (squeezed into the shallower rooms with the Canadiana
      // below: `squeeze`)
      place(squeeze, Math.PI / 2, () => {
        const dk = O('Office Desk', 'deco');
        for (const zc of [-13, -7, -1]) {
          box(dk, v3(-56.5, 0.74, zc), v3(1.2, 0.03, 0.6), 'tcWalnut');
          box(dk, v3(-57.6, 0.37, zc), v3(0.05, 0.36, 0.55), 'tcWalnut', 0, 0, 0, trim);
          box(dk, v3(-55.4, 0.37, zc), v3(0.05, 0.36, 0.55), 'tcWalnut', 0, 0, 0, trim);
          box(dk, v3(-56.5, 1.0, zc - 0.35), v3(0.3, 0.2, 0.02), 'tcTV', 0, 0, 0, trim);
          chair(dk, -56.5, zc + 0.9, Math.PI, 'tcChair');
        }
        const dt = O('Drafting Table', 'deco');
        box(dt, v3(-55, 1.0, 5), v3(0.7, 0.02, 0.5), 'tcCrate', 0, -0.35, 0, trim);
        for (const s of [-1, 1]) pipe(dt, v3(-55 + s * 0.6, 0, 5), v3(-55 + s * 0.6, 0.95, 5), 0.03, 'tcCrate2', trim);
        box(dt, v3(-55, 0.25, 5), v3(0.6, 0.03, 0.03), 'tcCrate2', 0, 0, 0, trim);
        pipe(dt, v3(-54.2, 0, 5.9), v3(-54.2, 0.7, 5.9), 0.025, 'tcSteel', trim);
        K.disc(dt, v3(-54.2, 0.72, 5.9), 0.2, 0.02, 'tcCrate');
      });
      // the fifth office: a desk; the dark room at the end: a black counter
      const d5 = O('Office Desk', 'deco');
      box(d5, v3(12, 0.74, 20.6), v3(0.6, 0.03, 1.2), 'tcWalnut');
      for (const s of [-1, 1]) box(d5, v3(12, 0.37, 20.6 + s * 1.1), v3(0.55, 0.36, 0.05), 'tcWalnut', 0, 0, 0, trim);
      box(d5, v3(12.35, 1.0, 20.6), v3(0.02, 0.2, 0.3), 'tcTV', 0, 0, 0, trim);
      chair(d5, 11.1, 20.6, -Math.PI / 2, 'tcChair');
      const dr = O('Dark Room', 'deco');
      box(dr, v3(17.6, 0.9, 22.45), v3(2.2, 0.9, 0.35), 'tcBlack');
      // the back office between the red-floor passage and the corridor: a desk, a big framed photo
      const bk = O('Back Office', 'deco');
      box(bk, v3(14, 0.74, 12.6), v3(1.2, 0.03, 0.55), 'tcWalnut');
      box(bk, v3(14, 0.37, 12.6), v3(1.1, 0.36, 0.5), 'tcWalnut', 0, 0, 0, trim);
      sign(bk, v3(14, 1.6, 10 + T + 0.02), 2.6, 1.3, 's', 'tcPhoto');
      // the blue bin wall in the red-floor passage: rows of parts bins on louvred panels
      const bw = O('Bin Wall', 'deco');
      box(bw, v3(17.25, 1.3, 10 - 0.03), v3(1.75, 0.9, 0.02), 'tcSteel', 0, 0, 0, seen);
      for (let i = 11; i < 18; i++)
        for (let j = 0; j < 4; j++) {
          box(bw, v3(10.3 + 0.5 * i, 0.55 + 0.45 * j, 10 - 0.18), v3(0.2, 0.15, 0.14), 'tcBlue', 0, 0, 0, trim);
        }
      // the dip (TC More's photo from the hall, 2026-12-09, and the HD flight ~2:21 and ~6:28): a white block runs up to the roof
      // beside the teal rack with the grey Digital Department door in it; east of it the wall steps back into a recess open to the
      // joists: a short blue rack with boxes over wooden cubbies at the back, a tall blue rack on the right, red floor.
      // The open air over the short rack, between the block and the tall rack, is the gap TC More dives through.
      {
        // the graphics department's door (bob's sketch, 2026-12-09: "the hallway is between the dip in the wall gap and the door"):
        // flat on the hall face of the saw room wall at its south end, facing west, in a white panel up to the roof; the red rack
        // stands on the same wall north of it, the small hallway runs east behind it from the dip's corner. TC More never flies the
        // clean room behind it: closed, not built.
        const GZ = 6.25,
          GX = XT - 0.018;
        const wb = O('White Block', 'deco');
        // each layer in its own slice of depth, none touching another (they shared faces and flickered: bob, 2026-12-09)
        box(wb, v3(XT - 0.015, 6.84 / 2, (5.55 + ZS + T) / 2), v3(0.005, 6.84 / 2, (ZS + T - 5.55) / 2), 'tcWhite', 0, 0, 0, dec);
        const gd = O('Digital Department Door', 'deco');
        box(gd, v3(GX - 0.017, 1.02, GZ), v3(0.008, 1.04, 0.46), 'tcBlack', 0, 0, 0, dec);
        box(gd, v3(GX - 0.037, 1.02, GZ), v3(0.008, 1.0, 0.42), 'tcSteel');
        box(gd, v3(GX - 0.052, 1.55, GZ), v3(0.003, 0.09, 0.2), 'tcWhite');
        box(gd, v3(GX - 0.08, 1.0, GZ - 0.32), v3(0.02, 0.06, 0.015), 'tcBlack');
        let dsd = 4242;
        const drr = () => (dsd = (dsd * 16807) % 2147483647) / 2147483647; // its own stream: nothing after it moves
        const blueRack = (name, x0, x1, z0, z1, levels, top) => {
          const o = O(name, 'deco');
          for (const x of [x0, x1]) for (const z of [z0, z1]) box(o, v3(x, top / 2, z), v3(0.04, top / 2, 0.04), 'tcBlue', 0, 0, 0, trim);
          for (const y of levels) {
            for (const z of [z0, z1]) box(o, v3((x0 + x1) / 2, y, z), v3((x1 - x0) / 2 - 0.04, 0.06, 0.035), 'tcBlue', 0, 0, 0, trim);
            box(
              o,
              v3((x0 + x1) / 2, y + 0.075, (z0 + z1) / 2),
              v3((x1 - x0) / 2 - 0.04, 0.015, (z1 - z0) / 2 - 0.04),
              'tcPallet',
              0,
              0,
              0,
              trim
            );
            for (let k = 0; k < 4; k++) {
              if (drr() < 0.25) continue;
              const w = 0.3 + drr() * 0.25,
                h = 0.25 + drr() * 0.45,
                m = ['tcCard', 'tcWrap', 'tcCard', 'tcWhite'][Math.floor(drr() * 4)];
              const bx = x0 + ((k + 0.5) * (x1 - x0)) / 4;
              box(
                o,
                v3(bx, y + 0.09 + h / 2, (z0 + z1) / 2),
                v3(Math.min(w, (x1 - x0) / 8), h / 2, (z1 - z0) / 2 - 0.12),
                m,
                0,
                0,
                0,
                trim
              );
            }
          }
          return o;
        };
        // bob's outline (2026-12-09): the short rack stands out in front of the dip's back wall, so there is open air behind it
        // down to the floor; the cubbies fill the left half under it, the right half is open (the way out, past the cabinet)
        // TC More's FPV clip (hdz_0200, 2026-12-09) climbs the slot between this rack and the back wall, the grey door on the wall
        // beside it, up to the joists and dives back down: a tall pallet rack (red X-braced end frames, teal beams) in front of the
        // back wall with the door behind its west bay, not a short blue one; out under its lowest beam to the hall
        {
          // bob, 2026-12-11: "make the red shelf wider, so it touches the other side of the wall": a third bay to the west, its back
          // corner on the west slant
          const o = O('Dip Rack', 'deco'),
            x0 = XS + 0.12,
            x1 = 14.6,
            z0 = 7.6,
            z1 = 8.7,
            top = 4.45,
            xs = [0, 1, 2, 3, 4, 5].map(i => x0 + ((x1 - x0) * i) / 5); // one rack of five bays, wall to slant
          for (const x of xs) {
            for (const z of [z0, z1]) box(o, v3(x, top / 2, z), v3(0.04, top / 2, 0.04), 'tcRackRed', 0, 0, 0, trim);
            for (let k = 0; k < 4; k++) {
              const ya = 0.25 + k * 1.05,
                yb = ya + 1.05,
                L = Math.hypot(yb - ya, z1 - z0);
              box(
                o,
                v3(x, (ya + yb) / 2, (z0 + z1) / 2),
                v3(0.015, L / 2, 0.015),
                'tcRackRed',
                0,
                Math.atan2(z1 - z0, yb - ya) * (k % 2 ? 1 : -1),
                0,
                trim
              );
            }
          }
          // TC More via bob (2026-12-10): the opening under the lowest shelf needed to be at least twice as high (was 1.15 m)
          for (const y of [2.35, 3.5, 4.35]) {
            for (const z of [z0, z1]) box(o, v3((x0 + x1) / 2, y, z), v3((x1 - x0) / 2 - 0.04, 0.06, 0.035), 'tcTeal', 0, 0, 0, trim);
            for (const [a, b] of xs.slice(1).map((b, i) => [xs[i], b])) {
              box(
                o,
                v3((a + b) / 2, y + 0.075, (z0 + z1) / 2),
                v3((b - a) / 2 - 0.05, 0.015, (z1 - z0) / 2 - 0.04),
                'tcPallet',
                0,
                0,
                0,
                trim
              );
              for (let k = 0; k < 3; k++) {
                if (drr() < 0.25) continue;
                const w = 0.25 + drr() * 0.2,
                  h = 0.25 + drr() * (y > 4 ? 0.4 : 0.6),
                  m = ['tcCard', 'tcWhite', 'tcCard', 'tcCrate2'][Math.floor(drr() * 4)];
                box(
                  o,
                  v3(a + ((k + 0.5) * (b - a)) / 3, y + 0.09 + h / 2, (z0 + z1) / 2),
                  v3(Math.min(w, (b - a) / 7), h / 2, (z1 - z0) / 2 - 0.12),
                  m,
                  0,
                  0,
                  0,
                  trim
                );
              }
            }
          }
          // plywood boards leaning on its front at the base (the clip, 2.4 s)
          for (let k = 0; k < 4; k++)
            box(o, v3(10.25 + k * 0.03, 0.62, z0 - 0.14 - k * 0.025), v3(0.6, 0.6, 0.009), k % 2 ? 'tcOSB' : 'tcMDF', 0, -0.18, 0, trim);
        }
        // the big red rack against the saw room wall (bob, 2026-12-09: where the blue shelf stood), north of the graphics door
        {
          const o = O('Red Rack', 'deco'),
            x0 = 14.05,
            x1 = XT - 0.05,
            z0 = 2.75,
            z1 = 5.45,
            top = 4.45,
            zs = [z0, (z0 + z1) / 2, z1];
          for (const z of zs) {
            for (const x of [x0, x1]) box(o, v3(x, top / 2, z), v3(0.04, top / 2, 0.04), 'tcRackRed', 0, 0, 0, trim);
            for (let k = 0; k < 4; k++) {
              const ya = 0.25 + k * 1.05,
                yb = ya + 1.05,
                L = Math.hypot(yb - ya, x1 - x0);
              box(
                o,
                v3((x0 + x1) / 2, (ya + yb) / 2, z),
                v3(0.015, L / 2, 0.015),
                'tcRackRed',
                0,
                0,
                Math.atan2(x1 - x0, yb - ya) * (k % 2 ? 1 : -1),
                trim
              );
            }
          }
          for (const y of [1.15, 2.35, 3.5, 4.35]) {
            for (const x of [x0, x1]) box(o, v3(x, y, (z0 + z1) / 2), v3(0.035, 0.06, (z1 - z0) / 2 - 0.04), 'tcTeal', 0, 0, 0, trim);
            for (const [a, b] of [
              [z0, zs[1]],
              [zs[1], z1]
            ]) {
              box(
                o,
                v3((x0 + x1) / 2, y + 0.075, (a + b) / 2),
                v3((x1 - x0) / 2 - 0.04, 0.015, (b - a) / 2 - 0.05),
                'tcPallet',
                0,
                0,
                0,
                trim
              );
              for (let k = 0; k < 3; k++) {
                if (drr() < 0.25) continue;
                const w = 0.25 + drr() * 0.2,
                  h = 0.25 + drr() * (y > 4 ? 0.4 : 0.6),
                  m = ['tcCard', 'tcWrap', 'tcCard', 'tcWhite'][Math.floor(drr() * 4)];
                box(
                  o,
                  v3((x0 + x1) / 2, y + 0.09 + h / 2, a + ((k + 0.5) * (b - a)) / 3),
                  v3((x1 - x0) / 2 - 0.12, h / 2, Math.min(w, (b - a) / 7)),
                  m,
                  0,
                  0,
                  0,
                  trim
                );
              }
            }
          }
        }
        const cu = O('Dip Cubbies', 'deco');
        {
          const x0 = XS + 1.55,
            x1 = XS + 2.85; // under the rack's second bay; the others are the way out
          box(cu, v3((x0 + x1) / 2, 0.6, 8.6), v3((x1 - x0) / 2, 0.6, 0.02), 'tcCrate2', 0, 0, 0, trim);
          for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / 3) box(cu, v3(x, 0.6, 8.17), v3(0.012, 0.6, 0.4), 'tcCrate', 0, 0, 0, trim);
          for (const y of [0.02, 0.42, 0.82, 1.2])
            box(cu, v3((x0 + x1) / 2, y, 8.17), v3((x1 - x0) / 2, 0.012, 0.4), 'tcCrate', 0, 0, 0, trim);
        }
        // the dive: over the short rack between the white block and the tall rack's end, down behind the rack
        O('Dip Gap', 'gap', {
          gap: { c: v3((XS + 14.5) / 2, 5.92, 8.15), n: v3(0, 0, 1), hu: (14.5 - XS) / 2 - 0.12, hv: 0.72, u: v3(1, 0, 0) } // over the tall rack
        });
      }
      // the lobby: the curved reception desk, the TC MORE INDUSTRIES sign, a photo board, the cube stack, the door mat (built in
      // draft 3's frame, entrance to the south, and turned so the entrance is the east wall)
      place(rigid(v3(-42, 0, 17), v3(27, 0, 4), Math.PI / 2), Math.PI / 2, () => {
        const rd = O('Reception Desk', 'deco'),
          rcx = -42,
          rcz = 13.6;
        // bob, 2026-12-08: "the game has issues with curved desks and has made tons of squares": drawn as one smooth arc
        // (`arcDesk`); the boxes underneath only collide
        arcDesk(rd, rcx, rcz + 3.6, 2.2, -0.9, 0.9, 0.28, 1.1, 'tcWoodgrain', 'tcWhite', 0.4);
        sign(rd, v3(-40.2, 1.75, 12 + T / 2 + 0.02), 2.6, 0.84, 's', 'tcSignLobby');
        sign(rd, v3(-42.25, 1.75, 12 + T / 2 + 0.02), 1.0, 0.5, 's', 'tcFlagCA'); // beside the lobby sign, not over it
        const pb = O('Photo Board', 'deco');
        sign(pb, v3(-38.17, 1.6, 17.2), 3.2, 1.4, 'w', 'tcPhoto');
        box(pb, v3(-42, 0.01, 21), v3(1.2, 0.01, 0.8), 'tcMatGrey', 0, 0, 0, trim);
        // the lobby's cube stack (owner, 2026-12-08: "let's just put double stacked cube for igow tricks in this room"): two 4 ft PVC
        // cubes one on the other, every side of each a gap, and the square between them lying flat (a Cube Eject / Loop to Matty
        // hole); the top one's lid is 0.26 m under the ceiling, so it is no gap
        const cs = O('Lobby Cube Stack', 'deco'),
          cx = -42,
          cz = 19,
          h = 0.61,
          r = 0.021,
          g = h - 0.09,
          P = (x, y, z) => v3(cx + x * h, y, cz + z * h);
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) {
            pipe(cs, P(sx, 0, sz), P(sx, 4 * h, sz), r, 'tcWhite');
            for (const y of [0, 2 * h, 4 * h]) K.ball(cs, P(sx, y || r, sz), r * 1.9, 'tcRed');
          }
        for (const y of [r, 2 * h, 4 * h])
          for (const s of [-1, 1]) {
            pipe(cs, P(s, y, -1), P(s, y, 1), r, 'tcWhite');
            pipe(cs, P(-1, y, s), P(1, y, s), r, 'tcWhite');
          }
        for (const [lv, yc, gv] of [
          ['Low', h + 0.025, g - 0.025], // clear of the floor rail's joints
          ['High', 3 * h, g]
        ])
          for (const s of [-1, 1]) {
            O(`Lobby Cube ${lv} ${s < 0 ? 'South' : 'North'}`, 'gap', {
              gap: { c: P(s, yc, 0), n: v3(1, 0, 0), hu: g, hv: gv, u: v3(0, 0, 1) }
            });
            O(`Lobby Cube ${lv} ${s < 0 ? 'West' : 'East'}`, 'gap', {
              gap: { c: P(0, yc, s), n: v3(0, 0, 1), hu: g, hv: gv, u: v3(1, 0, 0) }
            });
          }
        O('Lobby Cube Middle', 'gap', { gap: { c: P(0, 2 * h, 0), n: v3(0, 1, 0), hu: g, hv: g, u: v3(1, 0, 0) } });
      });
      const lb = O('Photo Board', 'deco');
      sign(lb, v3(30.4, 1.6, ZL + 0.02), 2.8, 1.2, 's', 'tcPhoto');
      box(lb, v3(XE - 0.02, 1.2, 4), v3(0.02, 1.1, 1.2), 'tcGlass', 0, 0, 0, seen); // the glass entrance
      // the showroom: the conference table and chairs, photo walls on wood wainscot, a column, the curved counter, a TV, track lights
      const tb2 = table('Boardroom Table', 27, 15.5, 5.2, 1.6, 0.76, 'tcWhite', 'tcSteel', 0.03);
      for (let i = 0; i < 4; i++) for (const s of [-1, 1]) chair(tb2, 25 + 1.35 * i, 15.5 + s * 1.15, s > 0 ? 0 : Math.PI, 'tcWhite');
      const sr = O('Showroom Walls', 'deco');
      sign(sr, v3(26, 1.75, 20 - 0.03), 9, 1.3, 'n', 'tcPhoto');
      box(sr, v3(26, 0.5, 20 - 0.02), v3(4.8, 0.5, 0.02), 'tcWoodgrain', 0, 0, 0, trim);
      sign(sr, v3(XE - 0.03, 1.75, 15), 8, 1.3, 'w', 'tcPhoto');
      box(sr, v3(XE - 0.02, 0.5, 15), v3(0.02, 0.5, 4.3), 'tcWoodgrain', 0, 0, 0, trim);
      pipe(sr, v3(23, 0, 12.5), v3(23, OH, 12.5), 0.25, 'tcOffice');
      arcDesk(sr, 21.8, 18.4, 1.4, 0, 1.4, 0.24, 1.0, 'tcWoodgrain');
      box(sr, v3(22.6, 1.4, 10 + T + 0.04), v3(1.0, 0.58, 0.03), 'tcTV', 0, 0, 0, trim);
      sign(sr, v3(XR - 0.02, 2.4, 15), 1.6, 0.35, 'w', 'tcSignExhib');
      for (const z of [12, 18]) pipe(sr, v3(20.5, OH - 0.02, z), v3(31.5, OH - 0.02, z), 0.02, 'tcBlack', seen);
      // office lights
      const ol = O('Ceiling Panel', 'deco');
      for (let x = -19; x <= 18; x += 4)
        for (let z = 9; z <= 22; z += 4) if (!(x > XS && x < XR && z < 10)) neon(ol, v3(x, OH - 0.02, z), v3(0.3, 0.015, 0.6), 'tcLight');
      for (let x = 24; x <= 31; x += 4) for (let z = 2; z <= 19; z += 4) neon(ol, v3(x, OH - 0.02, z), v3(0.3, 0.015, 0.6), 'tcLight');
      for (const [x, z] of [
        [-18, 15.5],
        [-6, 10],
        [0, 15],
        [12, 15],
        [-6, 20],
        [6, 20],
        [27, 4],
        [26, 15]
      ])
        O('Office Light', 'deco', { light: v3(x, OH - 0.35, z), lightColor: 0xfff0d8, lightPower: 14, lightRange: 10, float: true });
    }
    // ================================================================================== the rooms behind the taped wall
    {
      // the print room (x 15..22, z 0..7): white, two long tables, large-format printers along the lobby wall, paper rolls
      for (const x of [17.4, 19.6]) table('Print Table', x, 3.5, 1.4, 4.6, 0.9, 'tcCrate', 'tcCrate2', 0.04);
      const pr = O('Printer', 'deco');
      for (const z of [1.7, 5.3]) {
        box(pr, v3(XL - 0.62, 0.95, z), v3(0.35, 0.3, 1.4), 'tcBlack');
        for (const s of [-1, 1]) box(pr, v3(XL - 0.62, 0.33, z + s * 1.25), v3(0.3, 0.33, 0.06), 'tcBlack', 0, 0, 0, trim);
        pipe(pr, v3(XL - 1.07, 0.62, z - 1.3), v3(XL - 1.07, 0.62, z + 1.3), 0.06, 'tcWhite', trim);
        box(pr, v3(XL - 0.98, 1.15, z + 1.0), v3(0.01, 0.05, 0.15), 'tcBulbG', 0, 0, 0, lit);
      }
      for (let k = 0; k < 9; k++)
        pipe(
          pr,
          v3(XT + T + 0.25 + 0.25 * k, 0.02, ZS - 0.3),
          v3(XT + T + 0.25 + 0.25 * k, 1.3 + 0.1 * (k % 3), ZS - 0.3),
          0.05,
          'tcWhite',
          trim
        );
      // the grey exit doors: one in the bay's south wall, one in the showroom's
      const gh = O('Grey Exit Door', 'deco');
      for (const [c, face] of [
        [v3(-24, 1.02, ZB - 0.02), 'n'],
        [v3(30.2, 1.02, 20 - 0.035), 'n']
      ]) {
        sign(gh, c, 0.95, 2.03, face, 'tcGreyDoor');
        sign(gh, v3(c.x, 2.4, c.z), 0.5, 0.2, face, 'tcSignExit', true);
      }
      // the paint room (x 15..32, z -14..0, behind the steel door): built in draft 3's frame and turned (door to the west)
      place(rigid(v3(15, 0, 22), v3(XT, 0, -7), Math.PI / 2), Math.PI / 2, () => {
        // the paint room: two spray booths with black filter walls, drying racks, paint shelves, overspray on the floor
        const pb = O('Spray Booth', 'wall', { wallNormal: v3(0, 0, -1) });
        for (const xc of [11.8, 18.2]) {
          box(pb, v3(xc, 1.7, 35.5), v3(2.6, 1.7, 0.08), 'tcFilter');
          for (const s of [-1, 1]) box(pb, v3(xc + s * 2.6, 1.7, 33.6), v3(0.06, 1.7, 1.9), 'tcWhite', 0, 0, 0, trim);
          box(pb, v3(xc, 3.45, 33.6), v3(2.66, 0.05, 1.9), 'tcWhite', 0, 0, 0, trim);
          box(pb, v3(xc, 3.1, 31.75), v3(2.6, 0.35, 0.05), 'tcWhite', 0, 0, 0, trim);
          O('Spray Booth', 'gap', { gap: { c: v3(xc, 1.35, 31.75), n: v3(0, 0, 1), hu: 2.38, hv: 1.2, u: v3(1, 0, 0) } });
        }
        const dy = O('Drying Rack', 'deco');
        for (const [x, z] of [
          [10.4, 25.2],
          [13.2, 25.2],
          [19.6, 26.2]
        ]) {
          for (const sx of [-0.7, 0.7])
            for (const sz of [-0.4, 0.4]) pipe(dy, v3(x + sx, 0, z + sz), v3(x + sx, 1.9, z + sz), 0.02, 'tcSteel', trim);
          for (let k = 0; k < 9; k++) box(dy, v3(x, 0.2 + 0.2 * k, z), v3(0.68, 0.008, 0.4), 'tcCrate', 0, 0, 0, trim);
        }
        const ps = O('Paint Shelves', 'deco');
        for (const y of [0.4, 1.0, 1.6, 2.2]) box(ps, v3(21.6, y, 26), v3(0.3, 0.02, 1.8), 'tcSteel', 0, 0, 0, trim);
        for (const x of [21.32, 21.88])
          for (const z of [24.22, 27.78]) box(ps, v3(x, 1.12, z), v3(0.02, 1.12, 0.02), 'tcSteel', 0, 0, 0, trim);
        for (let k = 0; k < 14; k++)
          pipe(
            ps,
            v3(21.6, 0.42 + 0.6 * (k % 4), 24.4 + 0.25 * k),
            v3(21.6, 0.62 + 0.6 * (k % 4), 24.4 + 0.25 * k),
            0.09,
            k % 3 ? 'tcWhite' : 'tcSteel',
            trim
          );
        floorSign(ps, v3(15, 0.012, 30), 12, 8, 'tcOverspray', 2);
        ps.vis[ps.vis.length - 1].alpha = true;
      });
      // tall wooden cubby shelving down the bay's west wall, opposite the kitchen's green door (fPXL ~215 s: the green door opens
      // into a dark aisle of it)
      const cb = O('Cubby Shelving', 'deco');
      const cz0 = ZS + 1.0,
        cz1 = ZB - 0.6,
        cd = 0.55,
        ch = 3.6;
      box(cb, v3(XW + 0.03, ch / 2, (cz0 + cz1) / 2), v3(0.02, ch / 2, (cz1 - cz0) / 2), 'tcOSB', 0, 0, 0, trim);
      for (let z = cz0; z <= cz1 + 0.01; z += 0.62)
        box(cb, v3(XW + cd / 2, ch / 2, z), v3(cd / 2, ch / 2, 0.018), 'tcWalnut', 0, 0, 0, trim);
      for (let y = 0.05; y <= ch + 0.01; y += 0.5)
        box(cb, v3(XW + cd / 2, y, (cz0 + cz1) / 2), v3(cd / 2, 0.018, (cz1 - cz0) / 2), 'tcWalnut', 0, 0, 0, trim);
      for (let i = 0; i < 40; i++) {
        const z = cz0 + 0.31 + 0.62 * ((i * 7) % 18),
          y = 0.07 + 0.5 * ((i * 3) % 7),
          h = 0.15 + 0.2 * ((i * 5) % 3) * 0.5;
        if (z > cz1) continue;
        box(cb, v3(XW + 0.3, y + h / 2, z), v3(0.2, h / 2, 0.22), ['tcCard', 'tcCrate', 'tcWhite', 'tcBlack'][i % 4], 0, 0, 0, trim);
      }
      // the black booth along the west wall north of the bay: a long black wall with an orange LED strip at its foot and a
      // doorway in it, a black end wall either side; open on top
      const bb = O('Black Booth', 'wall', { wallNormal: v3(1, 0, 0) }),
        bx = -26,
        bz0 = -22,
        bz1 = -5,
        bh = 2.8,
        bd = -13.5;
      box(bb, v3(bx, bh / 2, (bz0 + bd - 0.6) / 2), v3(0.06, bh / 2, (bd - 0.6 - bz0) / 2), 'tcBlack');
      box(bb, v3(bx, bh / 2, (bd + 0.6 + bz1) / 2), v3(0.06, bh / 2, (bz1 - bd - 0.6) / 2), 'tcBlack');
      box(bb, v3(bx, (2.2 + bh) / 2, bd), v3(0.06, (bh - 2.2) / 2, 0.6), 'tcBlack', 0, 0, 0, trim);
      for (const z of [bz0, bz1]) box(bb, v3((XW + bx) / 2, bh / 2, z), v3((bx - XW) / 2, bh / 2, 0.06), 'tcBlack');
      for (const [z0, z1] of [
        [bz0, bd - 0.6],
        [bd + 0.6, bz1]
      ])
        box(bb, v3(bx + 0.075, 0.06, (z0 + z1) / 2), v3(0.012, 0.03, (z1 - z0) / 2), 'tcBulbO', 0, 0, 0, lit);
      O('Black Booth Door', 'gap', { gap: { c: v3(bx, 1.1, bd), n: v3(1, 0, 0), hu: 0.5, hv: 1.0, u: v3(0, 0, 1) } });
      const bt = table('Booth Counter', -28.5, -17, 0.8, 3, 1.0, 'tcBlack', 'tcBlack');
      box(bt, v3(-28.5, 1.35, -17), v3(0.02, 0.35, 0.5), 'tcTV', 0, 0, 0, trim);
    }
    // ================================================================================== canadiana (kept from the hosers' Christmas, and then some)
    const BULBS = ['tcBulbR', 'tcBulbG', 'tcBulbY', 'tcBulbB', 'tcBulbW'],
      lights = (o, a, b, n, sag = 0.25) => {
        for (let i = 0; i <= n; i++) {
          const t = i / n,
            y = a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t);
          K.ball(o, v3(a.x + (b.x - a.x) * t, y, a.z + (b.z - a.z) * t), 0.07, BULBS[i % 5], lit);
        }
        pipe(o, a, b, 0.006, 'tcBlack', { noCollide: true });
      };
    // the rink: ice painted on the open floor north of the shop, boards on its north and west sides, two nets, the scoreboard
    // draft 4: in the open north-east of the hall, between the crates and the taped wall
    const RX0 = -4,
      RX1 = 12,
      RZ0 = -34.4,
      RZ1 = -20.4,
      RCX = (RX0 + RX1) / 2,
      RCZ = (RZ0 + RZ1) / 2;
    {
      const rk = O('Shop Rink', 'deco');
      rk.vis.push({ shape: 'sign', c: v3(RCX, 0.008, RCZ), w: RX1 - RX0, h: RZ1 - RZ0, rx: -Math.PI / 2, ry: 0, mat: 'tcRink', decal: 1 });
      for (const [c, h, n] of [
        [v3(RCX, 0.53, RZ0 - 0.06), v3((RX1 - RX0) / 2 + 0.12, 0.53, 0.06), v3(0, 0, 1)],
        [v3(RX0 - 0.06, 0.53, RCZ), v3(0.06, 0.53, (RZ1 - RZ0) / 2), v3(1, 0, 0)]
      ]) {
        const b = O('Rink Boards', 'wall', { wallNormal: n });
        box(b, c, h, 'tcBoards', 0, 0, 0, trim);
        box(b, v3(c.x, 0.1, c.z), v3(h.x + 0.004, 0.1, h.z + 0.004), 'tcGold', 0, 0, 0, seen);
        box(b, v3(c.x, 1.08, c.z), v3(h.x + 0.01, 0.025, h.z + 0.01), 'tcRed', 0, 0, 0, seen);
      }
      sign(rk, v3(RCX, 0.62, RZ0 + 0.012), 6, 0.5, 's', 'tcSignArena');
      for (const [gx, d] of [
        [RX0 + 1.6, 1],
        [RX1 - 1.6, -1]
      ]) {
        const nt = O('Hockey Net', 'deco'),
          bx = gx - d * 0.9,
          z0 = RCZ - 0.92,
          z1 = RCZ + 0.92;
        for (const z of [z0, z1]) {
          pipe(nt, v3(gx, 0, z), v3(gx, 1.22, z), 0.03, 'tcRed', trim);
          pipe(nt, v3(gx, 1.22, z), v3(bx, 0.03, z), 0.02, 'tcRed', trim);
          box(nt, v3((gx + bx) / 2, 0.6, z), v3(0.45, 0.6, 0.008), 'chainlink', 0, 0, 0, trim);
        }
        pipe(nt, v3(gx, 1.22, z0), v3(gx, 1.22, z1), 0.03, 'tcRed', trim);
        pipe(nt, v3(bx, 0.03, z0), v3(bx, 0.03, z1), 0.02, 'tcRed', trim);
        box(nt, v3(bx + d * 0.02, 0.6, RCZ), v3(0.008, 0.6, 0.92), 'chainlink', 0, 0, 0, trim);
        box(nt, v3((gx + bx) / 2, 1.19, RCZ), v3(0.45, 0.008, 0.92), 'chainlink', 0, 0, 0, trim);
        O('Hockey Net', 'gap', { gap: { c: v3(gx, 0.61, RCZ), n: v3(1, 0, 0), hu: 0.82, hv: 0.52, u: v3(0, 0, 1) } });
        TC_GOALS.push({ x0: Math.min(gx, bx), x1: Math.max(gx, bx), y1: 1.22, z0, z1, mouth: gx, d });
      }
      const sb = slabOU('Scoreboard', v3(RCX + 2, 4.9, RCZ), v3(1.3, 0.5, 0.18), 'tcBlack');
      for (const x of [RCX + 1.2, RCX + 2.8]) pipe(sb, v3(x, 5.4, RCZ), v3(x, 6.85, RCZ), 0.02, 'galv', trim);
      sign(sb, v3(RCX + 2, 4.9, RCZ + 0.185), 2.4, 0.9, 's', 'tcSignScore', true);
      sign(sb, v3(RCX + 2, 4.9, RCZ - 0.185), 2.4, 0.9, 'n', 'tcSignScore', true);
      const st = O('Hockey Sticks', 'deco');
      for (let i = 0; i < 6; i++) {
        const x = RX0 + 2 + 0.22 * i;
        box(st, v3(x, 0.72, RZ0 + 0.22), v3(0.014, 0.74, 0.01), i % 2 ? 'tcCrate' : 'tcBlack', 0, 0.22, 0, seen);
        box(st, v3(x + 0.1, 0.03, RZ0 + 0.4), v3(0.11, 0.03, 0.008), 'tcBlack', 0, 0, 0, seen);
      }
      for (const [x, z] of [
        [RCX - 1.6, RCZ + 0.8],
        [RCX + 1.3, RCZ - 1.9],
        [RCX - 4, RCZ + 2.6],
        [RCX + 5.2, RCZ - 3.1]
      ])
        K.disc(st, v3(x, 0.013, z), 0.038, 0.013, 'tcBlack');
      // bob's standee near centre ice (owner, 2026-12-08: "with collision, but allow the drone to slide under the legs"): a
      // cardboard cut-out 2.3 m tall facing the hall, solid at the legs, the stick and the body, open between the skates
      {
        const SH = 2.3,
          SW = SH / 1.3245,
          sx = RCX + 1,
          sz = RCZ - 1,
          at = (fx, fy) => [sx + (fx - 0.5) * SW, (1 - fy) * SH],
          bd = O("bob's Standee", 'deco');
        bd.vis.push({ shape: 'sign', c: v3(sx, SH / 2, sz), w: SW, h: SH, ry: 0, mat: 'tcBobStandee' });
        bd.vis.push({ shape: 'sign', c: v3(sx, SH / 2, sz - 0.04), w: SW, h: SH, ry: Math.PI, mat: 'tcBobBack' });
        for (const [fx0, fx1, fy0, fy1] of [
          [0.25, 0.8, 0, 0.42], // head and shoulders
          [0, 0.87, 0.42, 0.68], // body, arms and the stick's top
          [0.42, 0.85, 0.68, 0.8], // glove and stick blade
          [0.07, 0.32, 0.68, 1], // left leg
          [0.615, 0.99, 0.8, 1] // right leg
        ]) {
          const [x0, y0] = at(fx0, fy1),
            [x1, y1] = at(fx1, fy0);
          const b = box(bd, v3((x0 + x1) / 2, (y0 + y1) / 2, sz - 0.02), v3((x1 - x0) / 2, (y1 - y0) / 2, 0.012), 'tcBlack', 0, 0, 0, {
            noDraw: true,
            noSurvey: true
          });
          b.leaf = true;
        }
        for (const fx of [0.2, 0.8]) box(bd, v3(at(fx, 1)[0], 0.02, sz - 0.17), v3(0.1, 0.02, 0.11), 'tcBlack', 0, 0, 0, trim);
        const [gx0] = at(0.37, 1),
          [gx1, gy] = at(0.57, 0.83);
        O("bob's Standee", 'gap', {
          gap: { c: v3((gx0 + gx1) / 2, gy / 2, sz - 0.02), n: v3(0, 0, 1), hu: (gx1 - gx0) / 2, hv: gy / 2, u: v3(1, 0, 0) }
        });
      }
      const zb = O('Ice Resurfacer', 'deco');
      box(zb, v3(-6.6, 0.75, -36.6), v3(0.8, 0.55, 1.5), 'tcBlue');
      box(zb, v3(-6.6, 1.55, -35.9), v3(0.75, 0.25, 0.8), 'tcWhite', 0, 0, 0, trim);
      for (const sx of [-0.72, 0.72])
        for (const sz of [-0.95, 0.95]) box(zb, v3(-6.6 + sx, 0.2, -36.6 + sz), v3(0.1, 0.2, 0.22), 'tcBlack', 0, 0, 0, trim);
      sign(zb, v3(-6.6 + 0.812, 0.85, -36.6), 1.9, 0.5, 'e', 'tcSignZam');
      const pd = O('Column Pad', 'deco');
      pipe(pd, v3(1, 0.02, -4), v3(1, 1.8, -4), 0.2, 'tcPlaid', trim);
      for (let i = 0; i < 8; i++) pipe(pd, v3(-11, 0.2 + 0.7 * i, -4), v3(-11, 0.5 + 0.7 * i, -4), 0.136, 'tcRed', seen);
    }
    // overhead: the red canoe over the shop benches, the flag line across the hall, the big flag on the west wall
    {
      const cz = -9.5,
        cn = bar('Hanging Canoe', v3(-3.5, 4.6, cz), v3(0.3, 4.6, cz), 0.36, 'tcRed');
      cn.float = true; // hung from the joists
      pipe(cn, v3(-3.5, 4.6, cz), v3(-4.5, 4.72, cz), 0.36, 'tcRed', { cone: true, noCollide: true });
      pipe(cn, v3(0.3, 4.6, cz), v3(1.3, 4.72, cz), 0.36, 'tcRed', { cone: true, noCollide: true });
      box(cn, v3(-1.6, 4.93, cz), v3(1.8, 0.02, 0.3), 'tcCrate2', 0, 0, 0, seen);
      for (const x of [-3.2, 0]) pipe(cn, v3(x, 4.9, cz), v3(x, 6.85, cz), 0.012, 'tcCard', trim);
      const fz = -2.5,
        fl = bar('Flag Line', v3(-18, 5.3, fz), v3(-6, 5.3, fz), 0.012, 'tcBlack');
      fl.float = true; // hung from the joists
      for (const x of [-18, -6]) pipe(fl, v3(x, 5.3, fz), v3(x, 6.85, fz), 0.008, 'tcCard', trim);
      for (let i = 0; i < 7; i++) {
        const x = -16.8 + 1.6 * i,
          m = i % 2 ? 'tcFlagCA' : ['tcBulbR', 'tcWhite', 'tcBulbG', 'tcWhite'][(i / 2) | 0];
        if (i % 2) {
          sign(fl, v3(x, 4.98, fz + 0.004), 1.1, 0.55, 's', m);
          sign(fl, v3(x, 4.98, fz - 0.004), 1.1, 0.55, 'n', m);
        } else box(fl, v3(x, 5.02, fz), v3(0.3, 0.26, 0.004), m, 0, 0, 0, seen);
      }
      const bf = O('Big Flag', 'deco');
      sign(bf, v3(XW + 0.012, 4.6, -1.5), 5.2, 2.6, 'e', 'tcFlagCA');
    }
    // the tree at the mouth of the grey-mat bay, presents under it
    {
      const tx = -28,
        tz = -0.6, // clear of the rack corner's front (z 3)
        tr = O('Christmas Tree', 'tree');
      pipe(tr, v3(tx, 0, tz), v3(tx, 4.9, tz), 0.09, 'tcWalnut');
      for (const [y0, y1, R] of [
        [0.7, 2.6, 1.55],
        [1.7, 3.6, 1.2],
        [2.7, 4.5, 0.85],
        [3.6, 5.1, 0.5]
      ]) {
        pipe(tr, v3(tx, y0, tz), v3(tx, y1, tz), R, 'tcPine', { cone: true, noCollide: true });
        K.coneSolid(tr, v3(tx, y0, tz), v3(tx, y1, tz), R, 0.9, 3);
      }
      K.ball(tr, v3(tx, 5.22, tz), 0.16, 'tcBulbY', lit);
      for (let i = 0; i < 44; i++) {
        const t = i / 44,
          y = 0.9 + 3.9 * t,
          R = 1.5 * (1 - t) + 0.12,
          a = i * 2.4;
        K.ball(tr, v3(tx + Math.cos(a) * R * 0.78, y, tz + Math.sin(a) * R * 0.78), 0.05, BULBS[i % 5], lit);
      }
      K.disc(tr, v3(tx, 0.012, tz), 1.9, 0.012, 'tcPlaid');
      const pr = O('Presents', 'deco');
      [
        [-1.3, 0.5, 0.3, 'tcRed'],
        [-0.9, -1.0, 0.22, 'tcPlaid'],
        [1.2, 0.7, 0.26, 'tcWrapDots'],
        [0.9, -0.9, 0.34, 'tcPlaid'],
        [0.1, 1.5, 0.2, 'tcWrapStripe'],
        [-0.2, -1.6, 0.25, 'tcBlue']
      ].forEach(([ddx, ddz, s, m]) => {
        box(pr, v3(tx + ddx, s, tz + ddz), v3(s * 1.2, s, s), m, ddx, 0, 0, trim);
        box(pr, v3(tx + ddx, s, tz + ddz), v3(s * 1.21, s * 1.01, 0.03), 'tcWhite', ddx, 0, 0, seen);
      });
      O('Tree Glow', 'deco', { light: v3(tx, 2.6, tz - 1.9), lightColor: 0xffc890, lightPower: 16, lightRange: 10, float: true });
    }
    // strings of lights: along the striped wall, over the rink, the racks, the doors
    {
      const sl = O('Christmas Lights', 'deco', { float: true });
      for (let x = -30; x <= 8; x += 6) lights(sl, v3(x, 6.1, ZN + 0.4), v3(x + 6, 6.1, ZN + 0.4), 14, 0.45);
      for (let x = RX0; x < RX1; x += 4) lights(sl, v3(x, 6.1, RZ0), v3(x + 4, 6.1, RZ0), 10, 0.5);
      for (let x = -14; x < 2; x += 6) lights(sl, v3(x, 4.7, ZS - 0.5), v3(x + 6, 4.7, ZS - 0.5), 12, 0.2);
      lights(sl, v3(4, 4.7, ZS - 0.5), v3(XS - 0.05, 4.7, ZS - 0.5), 9, 0.12); // up to the dip
      // bob, 2026-12-11: on across the dip, along the top of its rack, and back to the hall's south wall at the saw room wall
      lights(sl, v3(XS - 0.05, 4.7, ZS - 0.5), v3(XS + 0.2, 4.62, 7.5), 3, 0.05);
      lights(sl, v3(XS + 0.2, 4.62, 7.5), v3(14.5, 4.62, 7.5), 22, 0.12);
      lights(sl, v3(14.5, 4.62, 7.5), v3(XT - 0.1, 4.7, ZS - 0.5), 4, 0.05);
      lights(sl, v3(-21.8, 3.75, ZN + 0.3), v3(-18.2, 3.75, ZN + 0.3), 9, 0.05);
      for (const x of [-21.8, -18.2]) lights(sl, v3(x, 0.2, ZN + 0.3), v3(x, 3.75, ZN + 0.3), 9, 0);
      lights(sl, v3(-14, 2.45, ZC1 - 0.2), v3(19, 2.45, ZC1 - 0.2), 60, 0.1);
    }
    // winter at the open dock door: a drift blown in, snowbanks, a snowman and an inukshuk on the apron (built at draft 3's door)
    place(rigid(v3(0, 0, 0), v3(-25, 0, -18), 0), 0, () => {
      const sn = O('Snow Drift', 'deco');
      for (const [z, h, w] of [
        [-21.4, 0.1, 1.5],
        [-20.6, 0.06, 1.2],
        [-19.9, 0.035, 0.9]
      ])
        box(sn, v3(5, h, z), v3(w, h, 0.5), 'tcSnow', 0, 0, 0, trim);
      for (const [x, z, r] of [
        [-4, -26, 1.4],
        [16, -27, 1.6],
        [22, -25, 1.2]
      ])
        K.ball(sn, v3(x, 0, z), r, 'tcSnow');
      const sm = O('Snowman', 'deco'),
        mx = 9,
        mz = -27;
      K.ball(sm, v3(mx, 0.45, mz), 0.5, 'tcSnow');
      K.ball(sm, v3(mx, 1.15, mz), 0.36, 'tcSnow');
      K.ball(sm, v3(mx, 1.68, mz), 0.25, 'tcSnow');
      pipe(sm, v3(mx, 1.68, mz + 0.24), v3(mx, 1.66, mz + 0.5), 0.03, 'tcForkRed', { cone: true, noCollide: true });
      box(sm, v3(mx, 1.93, mz), v3(0.2, 0.04, 0.2), 'tcRed', 0, 0, 0, seen);
      box(sm, v3(mx, 2.02, mz), v3(0.13, 0.07, 0.13), 'tcRed', 0, 0, 0, seen);
      for (const s of [-1, 1]) pipe(sm, v3(mx + s * 0.3, 1.2, mz), v3(mx + s * 0.85, 1.5, mz), 0.015, 'tcWalnut', trim);
      const ik = O('Inukshuk', 'deco'),
        ix = 1.5,
        iz = -27.5;
      for (const s of [-1, 1]) box(ik, v3(ix + s * 0.35, 0.5, iz), v3(0.2, 0.5, 0.2), 'tcStone');
      box(ik, v3(ix, 1.12, iz), v3(0.95, 0.12, 0.25), 'tcStone');
      box(ik, v3(ix, 1.55, iz), v3(0.3, 0.31, 0.22), 'tcStone');
      box(ik, v3(ix, 1.98, iz), v3(0.55, 0.12, 0.2), 'tcStone');
      box(ik, v3(ix, 2.32, iz), v3(0.22, 0.22, 0.2), 'tcStone');
      O('Inukshuk', 'gap', { gap: { c: v3(ix, 0.5, iz), n: v3(0, 0, 1), hu: 0.08, hv: 0.43, u: v3(1, 0, 0) } });
      const wt = O('Winter Kit', 'deco');
      box(wt, v3(-0.4, 0.45, -20.6), v3(0.3, 0.45, 0.4), 'tcForkRed');
      box(wt, v3(-0.4, 0.3, -20.25), v3(0.36, 0.3, 0.12), 'tcBlack', 0, 0, 0, trim);
      for (let i = 0; i < 3; i++)
        box(wt, v3(1.2, 0.08 + 0.16 * i, -20.9), v3(0.3, 0.08, 0.2), i === 1 ? 'tcWhite' : 'tcBlue', 0.1 * i, 0, 0, trim);
    });
    // the wildlife: a plywood moose to fly under, a goose with opinions, a beaver at the lumber
    {
      const ms = O('Plywood Moose', 'deco'),
        mx = -1.5,
        mz = -12.5;
      box(ms, v3(mx, 1.75, mz), v3(1.1, 0.45, 0.03), 'tcWalnut');
      for (const ddx of [-0.9, -0.6, 0.6, 0.9]) box(ms, v3(mx + ddx, 0.65, mz), v3(0.07, 0.65, 0.03), 'tcWalnut', 0, 0, 0, trim);
      box(ms, v3(mx + 1.45, 2.15, mz), v3(0.42, 0.26, 0.03), 'tcWalnut', 0, 0, 0.35, trim);
      box(ms, v3(mx + 1.5, 2.72, mz), v3(0.5, 0.16, 0.03), 'tcCrate2', 0, 0, 0, trim);
      box(ms, v3(mx, 0.02, mz), v3(1.2, 0.02, 0.3), 'tcCrate', 0, 0, 0, trim);
      K.ball(ms, v3(mx + 1.86, 2.2, mz), 0.07, 'tcBulbR', lit);
      const gx = -24.5,
        gz = 2.2,
        gs = O('Canada Goose', 'deco', { cat: true, goose: true });
      K.ball(gs, v3(gx, 0.3, gz), 0.2, 'tcCard');
      pipe(gs, v3(gx + 0.15, 0.4, gz), v3(gx + 0.26, 0.74, gz), 0.045, 'tcBlack', trim);
      K.ball(gs, v3(gx + 0.3, 0.78, gz), 0.065, 'tcBlack');
      box(gs, v3(gx + 0.39, 0.77, gz), v3(0.04, 0.015, 0.02), 'tcBlack', 0, 0, 0, seen);
      box(gs, v3(gx + 0.3, 0.74, gz), v3(0.03, 0.02, 0.068), 'tcWhite', 0, 0, 0, seen);
      for (const s of [-1, 1]) pipe(gs, v3(gx, 0, gz + s * 0.07), v3(gx, 0.14, gz + s * 0.07), 0.012, 'tcBlack', trim);
      const mp = O('Moose Crossing Sign', 'pole');
      pipe(mp, v3(-17.5, 0, 0.5), v3(-17.5, 2.3, 0.5), 0.03, 'galv');
      sign(mp, v3(-17.5, 2.0, 0.5 - 0.035), 0.8, 0.8, 'n', 'tcSignMoose');
      sign(mp, v3(-17.5, 2.0, 0.5 + 0.035), 0.8, 0.8, 's', 'tcSignMoose');
      // the shop beaver, gnawing on an offcut by the leaning lumber, and its sign
      const bv = O('Shop Beaver', 'deco'),
        bx = 30.4,
        bz = -24.2;
      K.ball(bv, v3(bx, 0.26, bz), 0.26, 'tcBeaver');
      K.ball(bv, v3(bx - 0.28, 0.32, bz), 0.13, 'tcBeaver');
      box(bv, v3(bx + 0.42, 0.04, bz), v3(0.22, 0.03, 0.12), 'tcBlack', 0, 0, 0, trim);
      box(bv, v3(bx - 0.4, 0.27, bz), v3(0.02, 0.03, 0.03), 'tcWhite', 0, 0, 0, seen);
      pipe(bv, v3(bx - 0.5, 0.1, bz - 0.3), v3(bx - 0.5, 0.1, bz + 0.3), 0.06, 'tcCrate', trim);
      sign(bv, v3(XT + T + 0.02, 2.4, -24.2), 1.6, 0.55, 'e', 'tcSignBeaver');
    }
    // the curling sheet down the aisle in front of the south racks (slippery too), stones on it
    const CX0 = -18,
      CX1 = 6,
      CZ0 = 2.4,
      CZ1 = 4.2;
    {
      const cs = O('Curling Sheet', 'deco');
      floorSign(cs, v3((CX0 + CX1) / 2, 0.009, (CZ0 + CZ1) / 2), CX1 - CX0, CZ1 - CZ0, 'tcCurl', 1);
      for (const [x, z, m] of [
        [CX1 - 1.8, CZ0 + 0.7, 'tcRed'],
        [CX1 - 2.4, CZ0 + 1.3, 'tcBulbY'],
        [CX1 - 4.2, CZ0 + 1.0, 'tcRed'],
        [CX0 + 1.6, CZ0 + 0.9, 'tcBulbY']
      ]) {
        K.disc(cs, v3(x, 0.07, z), 0.14, 0.07, 'tcStone');
        box(cs, v3(x, 0.16, z), v3(0.08, 0.02, 0.02), m, 0, 0, 0, trim);
      }
      for (const x of [CX0 + 0.8, CX0 + 1.2]) box(cs, v3(x, 0.55, CZ1 - 0.15), v3(0.02, 0.55, 0.02), 'tcBlack', 0.4, 0, 0.3, seen); // brooms
    }
    // signs both languages, coffee and doughnuts, the poutine cart, hockey jerseys on the racks, syrup buckets on the columns
    {
      const sg = O('Shop Signs', 'deco', { float: true });
      sign(sg, v3(-20, 3.95, ZN + 0.05), 1.3, 0.36, 's', 'tcSignExit', true);
      sign(sg, v3(XK - 0.012, 2.35, 15.5), 0.9, 0.25, 'w', 'tcSignExit', false); // over the kitchen's green door (it floated where the old bump-out was)
      sign(sg, v3(XT - 0.05, 3.35, -33), 1.3, 0.36, 'w', 'tcSignExit', true);
      sign(sg, v3(-15, 1.6, -12 - 0.05), 0.7, 0.7, 'n', 'tcSignSlow');
      sign(sg, v3(XE - 0.02, 2.5, 4), 2.2, 0.4, 'w', 'tcSignBienv');
      sign(sg, v3(XT - 0.03, 3.0, -2.5), 2.4, 0.6, 'w', 'tcSignSorry');
      sign(sg, v3(XT - 0.03, 4.6, -10.5), 3.2, 0.9, 'w', 'tcSignHoser');
      const dn = O('Coffee Run', 'deco');
      for (const [x, z, ry, y] of [
        [-3.2, -6.3, 0.3, 0.9],
        [9, -2.3, -0.2, 0.9],
        [17.3, 2.5, 0.6, 0.9],
        [-17.4, 18.5, Math.PI, 0.94]
      ]) {
        box(dn, v3(x, y + 0.045, z), v3(0.2, 0.045, 0.14), 'tcWhite', ry, 0, 0, trim);
        dn.vis.push({ shape: 'sign', c: v3(x, y + 0.092, z), w: 0.4, h: 0.28, rx: -Math.PI / 2, ry, mat: 'tcSignDonut', decal: 1 });
        for (let k = 0; k < 2; k++)
          pipe(dn, v3(x + 0.35 + 0.12 * k, y, z + 0.1), v3(x + 0.35 + 0.12 * k, y + 0.12, z + 0.1), 0.04, 'tcRed', trim);
      }
      const pc = O('Poutine Cart', 'deco');
      box(pc, v3(-24.5, 0.55, -2.5), v3(0.5, 0.45, 1.0), 'tcSteel');
      for (const sz of [-0.8, 0.8]) K.disc(pc, v3(-24.5, 0.06, -2.5 + sz), 0.08, 0.06, 'tcBlack');
      for (const sz of [-0.9, 0.9]) pipe(pc, v3(-24.5, 1.0, -2.5 + sz), v3(-24.5, 2.1, -2.5 + sz), 0.02, 'galv', trim);
      box(pc, v3(-24.5, 2.15, -2.5), v3(0.6, 0.04, 1.1), 'tcRed', 0, 0, 0, trim);
      sign(pc, v3(-24.5 + 0.52, 0.65, -2.5), 1.6, 0.6, 'e', 'tcSignPoutine');
      const js = O('Hockey Jerseys', 'deco', { float: true });
      for (const x of [-12, -6, 2.5, 6]) sign(js, v3(x, 2.4, ZS - 0.9 - 0.62), 0.9, 0.9, 'n', 'tcJersey');
      const sy = O('Syrup Buckets', 'deco');
      for (const [x, z] of TC_COLS) {
        if (x === 1 && z === -4) continue; // the padded one
        pipe(sy, v3(x, 1.12, z + 0.13), v3(x, 1.12, z + 0.25), 0.012, 'tcSteel', seen);
        pipe(sy, v3(x, 0.9, z + 0.3), v3(x, 1.12, z + 0.3), 0.09, 'tcSteel', seen);
      }
      const pa = O('Canoe Paddles', 'deco', { float: true });
      for (let k = 0; k < 3; k++) {
        box(pa, v3(XW + 0.04, 2.3, 0 + 0.5 * k), v3(0.02, 0.7, 0.025), 'tcCrate2', 0.0, 0, 0, seen);
        box(pa, v3(XW + 0.04, 1.45, 0 + 0.5 * k), v3(0.02, 0.25, 0.09), 'tcCrate', 0, 0, 0, seen);
      }
      for (let x = -15; x < 3; x += 6) sign(pa, v3(x + 3, 5.2, ZS - 0.014), 6, 0.6, 'n', 'tcKnit');
      sign(pa, v3((3 + XS) / 2, 5.2, ZS - 0.014), XS - 3, 0.6, 'n', 'tcKnit'); // stops at the dip
      for (let x = -10; x < 2; x += 6) sign(pa, v3(x + 3, 3.55, ZN + 0.016), 6, 0.6, 's', 'tcKnit');
      // the glass offices, each made a room of its own (owner, 2026-12-08: "a few office rooms with nothing in them, what can we fill
      // them with to make them super ultra canadian?"): the Penalty Box, the Cabin, the Sugar Shack, the Curling Club; a name board over
      // each door on the corridor side. Low and against the walls, so the rooms stay flyable
      place(squeeze, Math.PI / 2, () => {
        const W0 = -60, // the west wall's inner face
          FX = -46; // the glass front
        const ns = O('Office Name Boards', 'deco', { float: true });
        [
          [-13, 'tcSignPenalty'],
          [-7, 'tcSignCabin'],
          [-1, 'tcSignSugar'],
          [5, 'tcSignCurlClub']
        ].forEach(([z, m]) => sign(ns, v3(FX + 0.035, 2.37, z), 1.5, 0.34, 'e', m));
        // the Penalty Box (z -16..-10): a stick rack, a net, a framed jersey, the bench, a bucket of pucks, a silver cup on the desk
        const pb = O('Penalty Box Office', 'deco');
        box(pb, v3(-51, 1.2, -15.97), v3(1.3, 0.04, 0.03), 'tcWalnut', 0, 0, 0, trim);
        for (let k = 0; k < 7; k++) {
          const x = -52.1 + 0.36 * k;
          box(pb, v3(x, 0.66, -15.88), v3(0.012, 0.64, 0.016), k % 3 ? 'tcBlack' : 'tcCrate2', 0, -0.1, 0, seen);
          if (k % 3 === 0) box(pb, v3(x + 0.1, 0.04, -15.83), v3(0.13, 0.04, 0.008), 'tcBlack', 0, 0, 0, seen);
        }
        const nz = -13;
        for (const s2 of [-1, 1]) {
          pipe(pb, v3(W0 + 0.02, 0, nz + s2 * 0.6), v3(W0 + 0.02, 0.9, nz + s2 * 0.6), 0.025, 'tcRed', trim);
          pipe(pb, v3(W0 + 0.02, 0.9, nz + s2 * 0.6), v3(W0 + 0.5, 0.02, nz + s2 * 0.6), 0.015, 'tcWhite', seen);
        }
        pipe(pb, v3(W0 + 0.02, 0.9, nz - 0.6), v3(W0 + 0.02, 0.9, nz + 0.6), 0.025, 'tcRed', trim);
        box(pb, v3(W0 + 0.27, 0.45, nz), v3(0.25, 0.44, 0.58), 'tcWhite', 0, 0, 0, seen);
        sign(pb, v3(W0 + 0.02, 1.75, -11.2), 0.8, 0.8, 'e', 'tcJersey');
        box(pb, v3(W0 + 0.012, 1.75, -11.2), v3(0.01, 0.46, 0.46), 'tcBlack', 0, 0, 0, seen);
        box(pb, v3(-50, 0.24, -10.38), v3(1.6, 0.24, 0.23), 'tcBlue');
        box(pb, v3(-50, 0.49, -10.38), v3(1.6, 0.02, 0.23), 'tcWalnut', 0, 0, 0, trim);
        pipe(pb, v3(-47.2, 0, -11.2), v3(-47.2, 0.36, -11.2), 0.17, 'tcSteel', trim);
        for (let k = 0; k < 6; k++) K.disc(pb, v3(-47.8 + 0.23 * (k % 3), 0.0125, -11.9 + 0.25 * ((k / 3) | 0)), 0.038, 0.0125, 'tcBlack');
        K.disc(pb, v3(-56.0, 0.79, -13.25), 0.07, 0.02, 'tcBlack');
        pipe(pb, v3(-56.0, 0.79, -13.25), v3(-56.0, 0.92, -13.25), 0.03, 'tcSteel', seen);
        K.ball(pb, v3(-56.0, 1.0, -13.25), 0.1, 'tcSteel');
        sign(pb, v3(-53.5, 1.9, -15.98), 1.2, 0.6, 's', 'tcFlagCA');
        // the Cabin (z -10..-4): a wood stove and its pipe, a plaid armchair, a log pile, antlers and crossed snowshoes, a plaid rug
        const cb = O('Cabin Office', 'deco'),
          sx = W0 + 0.45,
          sz = -5.0;
        box(cb, v3(sx, 0.42, sz), v3(0.32, 0.34, 0.28), 'tcBlack');
        for (const s2 of [-1, 1]) box(cb, v3(sx + s2 * 0.24, 0.04, sz), v3(0.04, 0.04, 0.24), 'tcBlack', 0, 0, 0, trim);
        box(cb, v3(sx + 0.322, 0.42, sz), v3(0.01, 0.12, 0.16), 'tcBulbY', 0, 0, 0, lit);
        pipe(cb, v3(sx, 0.76, sz), v3(sx, OH, sz), 0.07, 'tcBlack', trim);
        for (let k = 0; k < 6; k++)
          pipe(
            cb,
            v3(W0 + 0.25, 0.07 + 0.13 * ((k / 3) | 0), -6.0 + 0.15 * (k % 3) + 0.07 * ((k / 3) | 0)),
            v3(W0 + 0.95, 0.07 + 0.13 * ((k / 3) | 0), -6.0 + 0.15 * (k % 3) + 0.07 * ((k / 3) | 0)),
            0.065,
            'tcCrate',
            trim
          );
        const ax = -51.8,
          az = -5.0;
        box(cb, v3(ax, 0.25, az), v3(0.42, 0.25, 0.4), 'tcPlaid');
        box(cb, v3(ax, 0.75, az + 0.33), v3(0.42, 0.3, 0.08), 'tcPlaid', 0, 0, 0, trim);
        for (const s2 of [-1, 1]) box(cb, v3(ax + s2 * 0.38, 0.6, az), v3(0.06, 0.12, 0.38), 'tcPlaid', 0, 0, 0, trim);
        floorSign(cb, v3(-53.4, 0.009, -6.6), 2.6, 1.7, 'tcPlaid', 1);
        box(cb, v3(W0 + 0.03, 1.85, -7.4), v3(0.03, 0.2, 0.16), 'tcWalnut', 0, 0, 0, trim);
        for (const s2 of [-1, 1]) {
          box(cb, v3(W0 + 0.12, 2.05, -7.4 + s2 * 0.3), v3(0.03, 0.06, 0.3), 'tcCrate', 0, s2 * 0.6, 0, seen);
          box(cb, v3(W0 + 0.12, 2.2, -7.4 + s2 * 0.42), v3(0.025, 0.14, 0.05), 'tcCrate', 0, 0, 0, seen);
        }
        for (const s2 of [-1, 1]) {
          box(cb, v3(-55.2, 1.55, -9.835), v3(0.17, 0.42, 0.015), 'tcCrate2', 0, 0, s2 * 0.42, seen);
          box(cb, v3(-55.2, 1.55, -9.82), v3(0.13, 0.33, 0.008), 'tcSlat', 0, 0, s2 * 0.42, seen);
        }
        // the Sugar Shack (z -4..2): a shelf of syrup jugs, a tapped maple log with its bucket, an evaporator pan, pancakes on the
        // desk, a maple leaf rug
        const ss = O('Sugar Shack Office', 'deco');
        box(ss, v3(-52, 1.3, -3.7), v3(1.4, 0.025, 0.15), 'tcWalnut', 0, 0, 0, trim);
        for (let k = 0; k < 8; k++) {
          const x = -53.2 + 0.34 * k;
          box(ss, v3(x, 1.44, -3.72), v3(0.08, 0.12, 0.05), 'tcSyrup', 0, 0, 0, seen);
          box(ss, v3(x, 1.59, -3.72), v3(0.02, 0.03, 0.02), 'tcRed', 0, 0, 0, seen);
          box(ss, v3(x, 1.44, -3.67), v3(0.06, 0.05, 0.005), 'tcWhite', 0, 0, 0, seen);
        }
        pipe(ss, v3(W0 + 0.4, 0, 1.3), v3(W0 + 0.4, 1.7, 1.3), 0.2, 'tcBeaver');
        pipe(ss, v3(W0 + 0.58, 0.95, 1.3), v3(W0 + 0.7, 0.93, 1.3), 0.01, 'tcSteel', seen);
        pipe(ss, v3(W0 + 0.72, 0.62, 1.3), v3(W0 + 0.72, 0.9, 1.3), 0.11, 'tcSteel', seen);
        box(ss, v3(-50.3, 0.72, 0.8), v3(0.8, 0.1, 0.42), 'tcSteel');
        for (const s2 of [-1, 1])
          for (const t2 of [-1, 1]) box(ss, v3(-50.3 + s2 * 0.7, 0.31, 0.8 + t2 * 0.34), v3(0.04, 0.31, 0.04), 'tcBlack', 0, 0, 0, trim);
        box(ss, v3(-50.3, 0.83, 0.8), v3(0.76, 0.01, 0.38), 'tcSyrup', 0, 0, 0, seen);
        for (let k = 0; k < 5; k++) K.disc(ss, v3(-55.8, 0.785 + 0.022 * k, -1.25), 0.11, 0.011, k === 4 ? 'tcSyrup' : 'tcCrate');
        floorSign(ss, v3(-52.6, 0.009, -0.8), 2.2, 1.1, 'tcFlagCA', 1);
        // the Curling Club (z 2..8, round the drafting table): a strip of sheet with its house, stones, brooms on the wall, the toque
        // pegs, a coffee bar with the double-doubles and the loonie jar
        const cc = O('Curling Club Office', 'deco');
        floorSign(cc, v3(-51.3, 0.009, 7.1), 6, 1.2, 'tcCurl', 1);
        for (const [x, m] of [
          [-53.4, 'tcRed'],
          [-52.9, 'tcBulbY'],
          [-49.4, 'tcRed']
        ]) {
          K.disc(cc, v3(x, 0.07, 7.15), 0.14, 0.07, 'tcStone');
          box(cc, v3(x, 0.16, 7.15), v3(0.08, 0.02, 0.02), m, 0, 0, 0, trim);
        }
        for (const z of [2.6, 2.95]) box(cc, v3(W0 + 0.03, 0.85, z), v3(0.015, 0.8, 0.015), 'tcBlack', 0.25, 0, 0, seen);
        for (let k = 0; k < 4; k++) {
          pipe(cc, v3(-58.6 + 0.45 * k, 1.7, 2.15), v3(-58.6 + 0.45 * k, 1.7, 2.3), 0.012, 'tcSteel', seen);
          K.ball(cc, v3(-58.6 + 0.45 * k, 1.6, 2.32), 0.11, k % 2 ? 'tcKnit' : 'tcRed');
        }
        const bar2 = table('Coffee Bar', -47.5, 3.0, 1.2, 0.5, 0.95, 'tcWalnut', 'tcBlack');
        for (let k = 0; k < 5; k++)
          pipe(bar2, v3(-47.95 + 0.2 * k, 0.95, 3.0), v3(-47.95 + 0.2 * k, 1.07, 3.0), 0.035, k % 2 ? 'tcWhite' : 'tcRed', seen);
        pipe(bar2, v3(-47.6, 0.95, 3.18), v3(-47.6, 1.12, 3.18), 0.06, 'tcGlass', seen);
        for (let k = 0; k < 4; k++) K.disc(bar2, v3(-47.6, 0.96 + 0.012 * k, 3.18), 0.035, 0.006, 'tcGold');
        sign(bar2, v3(-47.5, 1.55, 2.17), 1.2, 0.3, 's', 'tcSignDouble');
      });
    }
    // the pilot: Mr More as he stands in the O4 flight (2:09-2:12; bob, 2026-12-08: "make him look a bit more like mr more"): tall and
    // slim, a red and black buffalo-check flannel worn loose over black work pants, tan boots, short blond hair, black goggles on a
    // strap, the radio in both hands; behind the rink's north boards, facing the ice (moved there the same day from the curling sheet)
    {
      const PX = -1,
        PZ = -19.0,
        pl = O('Pilot', 'pilot');
      pipe(pl, v3(PX - 0.34, 0.1, PZ), v3(PX - 0.11, 0.92, PZ), 0.075, 'tcBlack');
      pipe(pl, v3(PX + 0.34, 0.1, PZ), v3(PX + 0.11, 0.92, PZ), 0.075, 'tcBlack');
      box(pl, v3(PX - 0.36, 0.05, PZ - 0.05), v3(0.06, 0.05, 0.13), 'tcBootTan', 0, 0, 0, { noCollide: true });
      box(pl, v3(PX + 0.36, 0.05, PZ - 0.05), v3(0.06, 0.05, 0.13), 'tcBootTan', 0, 0, 0, { noCollide: true });
      pl.obstacle = { a: v3(PX - 0.26, 0, PZ), b: v3(PX + 0.26, 0, PZ), under: 0.6, over: 2.0 };
      pipe(pl, v3(PX, 0.86, PZ), v3(PX, 1.0, PZ), 0.2, 'tcPlaid', { noCollide: true }); // the shirt hangs out
      pipe(pl, v3(PX, 0.95, PZ), v3(PX, 1.48, PZ), 0.185, 'tcPlaid');
      pipe(pl, v3(PX - 0.2, 1.47, PZ), v3(PX + 0.2, 1.47, PZ), 0.07, 'tcPlaid', { noCollide: true }); // shoulders
      pipe(pl, v3(PX - 0.25, 1.44, PZ), v3(PX - 0.24, 1.18, PZ - 0.06), 0.055, 'tcPlaid', { noCollide: true });
      pipe(pl, v3(PX + 0.25, 1.44, PZ), v3(PX + 0.24, 1.18, PZ - 0.06), 0.055, 'tcPlaid', { noCollide: true });
      pipe(pl, v3(PX - 0.24, 1.18, PZ - 0.06), v3(PX - 0.12, 1.16, PZ - 0.3), 0.05, 'tcPlaid', { noCollide: true });
      pipe(pl, v3(PX + 0.24, 1.18, PZ - 0.06), v3(PX + 0.12, 1.16, PZ - 0.3), 0.05, 'tcPlaid', { noCollide: true });
      box(pl, v3(PX, 1.16, PZ - 0.36), v3(0.13, 0.08, 0.05), 'radio');
      K.ball(pl, v3(PX - 0.12, 1.16, PZ - 0.32), 0.045, 'skin', { noCollide: true });
      K.ball(pl, v3(PX + 0.12, 1.16, PZ - 0.32), 0.045, 'skin', { noCollide: true });
      pipe(pl, v3(PX, 1.5, PZ), v3(PX, 1.6, PZ), 0.06, 'skin', { noCollide: true }); // neck
      K.ball(pl, v3(PX, 1.71, PZ), 0.115, 'skin');
      K.ball(pl, v3(PX, 1.75, PZ + 0.025), 0.112, 'tcHairBlond', { noCollide: true }); // short blond hair
      box(pl, v3(PX, 1.72, PZ - 0.1), v3(0.105, 0.04, 0.035), 'goggles', 0, 0, 0, { noCollide: true });
      pipe(pl, v3(PX, 1.705, PZ), v3(PX, 1.735, PZ), 0.12, 'tcBlack', { noCollide: true }); // the goggle strap
    }
    const zones = [
      { shape: 'zone', mat: 'tcSnow', c: v3(-19, 0.004, -48), h: v3(26, 0, 8) },
      { shape: 'zone', mat: 'tcFloor', c: v3(-8, 0.005, -16.5), h: v3(23, 0, 23.5) }, // the hall
      { shape: 'zone', mat: 'tcFloor', c: v3((XW + XK) / 2, 0.005, (ZS + ZB) / 2), h: v3((XK - XW) / 2, 0, (ZB - ZS) / 2) }, // the bay
      { shape: 'zone', mat: 'tcFloor', c: v3((XT + XE) / 2, 0.005, (ZN + ZL) / 2), h: v3((XE - XT) / 2, 0, (ZL - ZN) / 2) }, // saw and paint rooms
      { shape: 'zone', mat: 'tcFloor', c: v3((XT + XL) / 2, 0.005, (ZL + ZS) / 2), h: v3((XL - XT) / 2, 0, (ZS - ZL) / 2) }, // print room
      { shape: 'zone', mat: 'tcCarpet', c: v3((XK + XR) / 2, 0.006, (ZS + ZO) / 2), h: v3((XR - XK) / 2, 0, (ZO - ZS) / 2) }, // offices
      { shape: 'zone', mat: 'tcCarpet', c: v3((XR + XE) / 2, 0.006, 10), h: v3((XE - XR) / 2, 0, 10) }, // lobby and showroom
      { shape: 'zone', mat: 'tcRedFloor', c: v3((XS + 22) / 2, 0.007, 8.5), h: v3((22 - XS) / 2, 0, 1.5) }
    ];
    return K.done({
      id: 'tcwarehouse',
      title: 'TC Warehouse',
      theme: 'industrial',
      zones,
      iceZones: [
        { x0: RX0, x1: RX1, z0: RZ0, z1: RZ1, f: ICE_F }, // the rink is slippery (owner, 2026-12-07)
        { x0: CX0, x1: CX1, z0: CZ0, z1: CZ1, f: ICE_F } // and so is the curling sheet
      ],
      goals: TC_GOALS,
      spawn: { pos: v3(-8, 0.03, -1.5), yaw: Math.PI / 2 },
      bounds: { x: [-31, 32], z: [-48, 23] }
    });
  }
  // =============================================================== TC Warehouse (real size) (bob, 2026-12-14: "Real size (about 2/3)")
  // The same shop built at its real size. The HD flight was rebuilt with COLMAP + VGGT-Ω depth (offline, on bob's PC) and measured on
  // an 80 in steel door: the hall's roof is ~5.1 m, not 7.6, and the shop is about two thirds the size draft 4 made it (draft 4 came
  // from the same flight at the wrong scale). So the walls, rooms, long runs and the floor plan shrink by TC_REAL_K in plan, the hall's
  // height above TC_REAL_KNEE is pressed into the 0.7 m under the 5.1 m roof, and things a pilot knows the size of (props under 3 m
  // across, people doors) keep their size and only move to their place in the smaller plan.
  const TC_REAL_K = 0.66,
    TC_REAL_KNEE = 4.4,
    TC_REAL_ROOF = 5.1,
    // the props (everything that keeps its own size) a little smaller, to try (bob via TC More, 2026-12-15: "feels a bit cramped …
    // scale down the objects by about 15%", then "another 5%"); 1 = their real size
    TC_REAL_OBJ = 0.8,
    TC_REAL_PROP =
      /^(Wooden Doorway|Dust Pipe Arch|Forklift|Table Saw|Edge Bander|CNC Machine|bob's Standee|Lobby Cube Stack|Canada Goose|Plywood Moose|Shop Beaver|Hanging Canoe|Christmas Tree|Hockey Net|Ice Resurfacer|Snowman|Inukshuk|Pallet Jack|Table Hockey|Lunch Table|Boardroom Table|Scoreboard)$/,
    // props that landed on another one in the smaller plan, moved a little further (x, z)
    TC_REAL_NUDGE = {
      'Shop Beaver': [0, -0.9],
      'Display Tower': [0.25, 0],
      'CNC Machine': [0, -0.45],
      'Dust Pipe Arch': [0.25, 0],
      'Canoe Paddles': [0, 0, -0.65]
    },
    TC_REAL_STRUCT = /Wall|Roof|Joist|Girder|Beam|Column|Ceiling|Stripe|Partition|Floor|Lintel|Frame|Door|Front|Slant|Dip|Rack|Run/;
  function tcRealSize(w) {
    const k = TC_REAL_K,
      kn = TC_REAL_KNEE,
      g = y => (y <= kn ? y : kn + ((y - kn) * (TC_REAL_ROOF - kn)) / (7.6 - kn)),
      P = p => v3(p.x * k, g(p.y), p.z * k);
    // a round thing keeps its radius: its underside goes through g, so what rested on a shelf still rests on it
    const Pr = (p, r) => v3(p.x * k, p.y - r > kn ? g(p.y - r) + r : g(p.y), p.z * k);
    const bb = o => {
      const b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 },
        add = (mn, mx) => {
          b.x0 = Math.min(b.x0, mn.x);
          b.y0 = Math.min(b.y0, mn.y);
          b.z0 = Math.min(b.z0, mn.z);
          b.x1 = Math.max(b.x1, mx.x);
          b.y1 = Math.max(b.y1, mx.y);
          b.z1 = Math.max(b.z1, mx.z);
        };
      for (const p of o.prims) if (p.aabb) add(p.aabb.min, p.aabb.max);
      if (b.x0 > b.x1)
        for (const v of o.vis) {
          const c = v.c || v.a;
          if (c) add(c, v.b || c);
        }
      if (b.x0 > b.x1) {
        const c = (o.gap && o.gap.c) || (o.obstacle && o.obstacle.a) || (o.round && o.round.c) || o.light;
        if (!c) return null;
        add(c, (o.obstacle && o.obstacle.b) || c);
      }
      return b;
    };
    // how each object goes: 'scale' (the plan shrinks with it) or a move by d (it keeps its size)
    const how = new Map();
    // a prop made of several objects of one name (the CNC machine and its gantry) moves as one
    const byName = new Map();
    for (const o of w.objs) {
      if (o.name !== 'CNC Machine') continue;
      const b = bb(o);
      if (!b) continue;
      const u = byName.get(o.name);
      byName.set(
        o.name,
        u
          ? {
              x0: Math.min(u.x0, b.x0),
              x1: Math.max(u.x1, b.x1),
              y0: Math.min(u.y0, b.y0),
              y1: Math.max(u.y1, b.y1),
              z0: Math.min(u.z0, b.z0),
              z1: Math.max(u.z1, b.z1)
            }
          : b
      );
    }
    let last = null;
    for (const o of w.objs) {
      const b = bb(o);
      if (!b) {
        how.set(o, { scale: true });
        continue;
      }
      const big = Math.max(b.x1 - b.x0, b.z1 - b.z0) >= 3,
        lone = !o.prims.length && !o.vis.length;
      let h;
      if (lone && last && !last.h.scale) {
        // a gap or line on its own right after a prop is that prop's: it goes with it if it is in or by it
        const L = last.b,
          c = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2 };
        if (c.x > L.x0 - 0.6 && c.x < L.x1 + 0.6 && c.z > L.z0 - 0.6 && c.z < L.z1 + 0.6) h = last.h;
      }
      if (!h) {
        const prop = !lone && TC_REAL_PROP.test(o.name);
        if (!prop && (lone || big || o.kind === 'wall' || o.kind === 'building' || TC_REAL_STRUCT.test(o.name))) h = { scale: true };
        else {
          const B = (prop && byName.get(o.name)) || b,
            cx = (B.x0 + B.x1) / 2,
            cy = (B.y0 + B.y1) / 2,
            cz = (B.z0 + B.z1) / 2;
          const [nx, nz, ny = 0] = TC_REAL_NUDGE[o.name] || [0, 0];
          // shrunk by TC_REAL_OBJ about where it stands (the floor), or where it hangs from (hung things)
          const pv = v3(cx, B.y0 > 3 ? B.y1 : B.y0, cz);
          h = { pv, d: v3(cx * (k - 1) + nx, (B.y0 > 3 ? g(cy) - cy : 0) + ny, cz * (k - 1) + nz), b };
        }
      }
      how.set(o, h);
      if (!lone) last = { h, b };
    }
    for (const o of w.objs) {
      const h = how.get(o);
      if (!h.scale) {
        moveObject(o, h.pv, h.d, 0, TC_REAL_OBJ);
        // moveObject keeps a picture's and a tube's size: shrink them with the rest
        for (const v of o.vis) {
          if (v.shape === 'sign') {
            v.w *= TC_REAL_OBJ;
            v.h *= TC_REAL_OBJ;
          } else if (v.shape === 'tube' && v.l != null) v.l *= TC_REAL_OBJ;
        }
        // its gaps were 5 cm off their frames, now 4: keep the 5 cm
        if (o.gap && TC_REAL_OBJ < 1) o.gap = { ...o.gap, hu: o.gap.hu - 0.01, hv: o.gap.hv - 0.01 };
        continue;
      }
      o.prims = o.prims.map(p => {
        let n;
        if (p.type === 'box') {
          const [rx, ry, rz] = p.euler,
            tilt = Math.abs(rx) > 0.01 || Math.abs(rz) > 0.01,
            y0 = g(p.c.y - p.h.y),
            y1 = g(p.c.y + p.h.y),
            c = v3(p.c.x * k, tilt ? g(p.c.y) : (y0 + y1) / 2, p.c.z * k);
          n = makeBox(c, tilt ? p.h : v3(p.h.x * k, (y1 - y0) / 2, p.h.z * k), ry, rx, rz);
        } else if (p.type === 'capsule') n = makeCapsule(Pr(p.a, p.r), Pr(p.b, p.r), p.r);
        else if (p.type === 'sphere') n = makeSphere(Pr(p.c, p.r), p.r);
        else n = p;
        if (p.leaf) n.leaf = true;
        return n;
      });
      o.vis = o.vis.map(v => {
        const n = { ...v };
        if (v.shape === 'box' && v.h) {
          const [rx, , rz] = v.euler || [0, 0, 0],
            tilt = Math.abs(rx) > 0.01 || Math.abs(rz) > 0.01,
            y0 = g(v.c.y - v.h.y),
            y1 = g(v.c.y + v.h.y);
          n.c = v3(v.c.x * k, tilt ? g(v.c.y) : (y0 + y1) / 2, v.c.z * k);
          if (!tilt) n.h = v3(v.h.x * k, (y1 - y0) / 2, v.h.z * k);
          return n;
        }
        const rr = v.shape === 'pipe' || v.shape === 'sphere' ? v.r : 0;
        if (v.c) n.c = Pr(v.c, rr);
        if (v.a) n.a = Pr(v.a, rr);
        if (v.b) n.b = Pr(v.b, rr);
        if (v.shape === 'tube' && v.l != null) n.l = v.axis === 'y' ? g(v.c.y + v.l / 2) - g(v.c.y - v.l / 2) : v.l * k;
        if (v.shape === 'sign' && Math.abs(Math.abs(v.rx || 0) - Math.PI / 2) < 0.01) {
          n.w = v.w * k;
          n.h = v.h * k;
        } else if (v.shape === 'sign' && (!/Door/.test(o.name) || /Dock/.test(o.name))) n.w = v.w * k; // pictures on a wall that got shorter
        if (v.shape === 'arcwall') {
          n.r0 = v.r0 * k;
          n.r1 = v.r1 * k;
          n.y0 = g(v.y0);
          n.y1 = g(v.y1);
        }
        return n;
      });
      if (o.obstacle)
        o.obstacle = {
          ...o.obstacle,
          a: P(o.obstacle.a),
          b: P(o.obstacle.b),
          under: g(o.obstacle.under),
          over: g(o.obstacle.over),
          ...(o.obstacle.floor != null ? { floor: g(o.obstacle.floor) } : {})
        };
      if (o.round) {
        const r = { ...o.round, c: P(o.round.c), r: o.round.r * k, under: g(o.round.under), over: g(o.round.over) };
        delete r.box;
        o.round = r;
      }
      if (o.gap) {
        const G = o.gap,
          flat = Math.abs(G.n.y) > 0.7,
          uUp = G.u && Math.abs(G.u.y) > 0.7;
        // 3 cm more room at the edges: a shrunk frame came to within the 5 cm the gap check wants
        if (flat) o.gap = { ...G, c: P(G.c), hu: G.hu * k - 0.03, hv: G.hv * k - 0.03 };
        else {
          // the frame above or below a gap goes through g: keep the gap the same 7 cm off it
          const hy = uUp ? G.hu : G.hv,
            y0 = Math.min(G.c.y, g(G.c.y - hy - 0.07) + 0.07),
            y1 = Math.max(y0 + 0.1, g(G.c.y + hy + 0.07) - 0.07),
            c = v3(G.c.x * k, (y0 + y1) / 2, G.c.z * k);
          o.gap = uUp ? { ...G, c, hu: (y1 - y0) / 2, hv: G.hv * k - 0.03 } : { ...G, c, hu: G.hu * k - 0.03, hv: (y1 - y0) / 2 };
        }
      }
      if (o.light) o.light = P(o.light);
      if (o.tall) o.tall = g(o.tall);
      const nd = TC_REAL_NUDGE[o.name];
      if (nd) moveObject(o, v3(0, 0, 0), v3(nd[0], nd[2] || 0, nd[1]), 0, 1);
    }
    // the nets' insides go with their nets; floor zones, ice and the rest with the plan
    for (const G of w.goals || []) {
      const cx = (G.x0 + G.x1) / 2,
        cz = (G.z0 + G.z1) / 2;
      let hit = null;
      for (const o of w.objs) {
        const h = how.get(o);
        if (h.d && h.b && cx > h.b.x0 && cx < h.b.x1 && cz > h.b.z0 && cz < h.b.z1) {
          hit = h;
          break;
        }
      }
      // the same move and shrink as its net (the mouth is an x)
      const s = hit ? TC_REAL_OBJ : 1,
        X = x => (hit ? hit.pv.x + (x - hit.pv.x) * s + hit.d.x : x + cx * (k - 1)),
        Zf = z => (hit ? hit.pv.z + (z - hit.pv.z) * s + hit.d.z : z + cz * (k - 1));
      G.x0 = X(G.x0);
      G.x1 = X(G.x1);
      G.z0 = Zf(G.z0);
      G.z1 = Zf(G.z1);
      G.mouth = X(G.mouth);
    }
    for (const Z of w.zones) {
      Z.c = v3(Z.c.x * k, Z.c.y, Z.c.z * k);
      Z.h = v3(Z.h.x * k, Z.h.y, Z.h.z * k);
    }
    for (const I of w.iceZones || []) for (const key of ['x0', 'x1', 'z0', 'z1']) I[key] *= k;
    w.spawn = { pos: v3(w.spawn.pos.x * k, w.spawn.pos.y, w.spawn.pos.z * k), yaw: w.spawn.yaw };
    w.bounds = { x: w.bounds.x.map(x => x * k), z: w.bounds.z.map(z => z * k) };
    w.prims = [];
    for (const o of w.objs)
      for (const p of o.prims) {
        p.owner = o.id;
        w.prims.push(p);
      }
    return w;
  }
  function buildTCReal() {
    const w = tcRealSize(buildTCWarehouse(true));
    w.id = 'tcreal';
    w.title = 'TC Warehouse (real size)';
    return w;
  }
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
      const loop = O('Track Loop', 'deco'),
        N = 28;
      for (let i = 0; i < N; i++) {
        const a = (i / N) * Math.PI * 2,
          x = LX + Math.sin(a) * LR,
          y = LR + 0.003 - Math.cos(a) * LR;
        Bc(loop, x, y, tz, ((2 * Math.PI * LR) / N) * 0.55, 0.003, 0.04, 'hTrack', 0, 0, a, NS);
      }
      GAP('Through the Loop', [LX, LR, tz], Z, 0.14, 0.14, X);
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
        [1.6, -4.2, 'hToyRed'],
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
  S.MAPS = {
    moose: {
      id: 'moose',
      title: 'Moose Knuckle Park',
      blurb: 'A quiet Revelstoke park: tall cedars to weave through, swings, a tire tunnel and mountain views.',
      build: () => closeIn(S.surveyObstacles(edited('moose', buildMoose())))
    },
    school: {
      id: 'school',
      hidden: true,
      title: 'Vaporwave School',
      blurb: 'An abandoned school at sunset: a bowl, chrome pillars, rooftop gaps and empty classrooms.',
      build: () => closeIn(S.surveyObstacles(edited('school', buildSchool())))
    },
    clappy: {
      id: 'clappy',
      title: 'Clappy Park',
      blurb: 'A sunny city park: slides and climbing bars, cherry trees, rooftops and alleys to rip.',
      build: () => closeIn(S.surveyObstacles(edited('clappy', buildClappy())))
    },
    tcwarehouse: {
      // in the rotation in More Warehouse's place (owner, 2026-12-07: "make the new warehouse map the live warehouse map instead of the
      // old one"); owner-only earlier that day
      id: 'tcwarehouse',
      title: 'TC Warehouse',
      blurb: 'A millwork shop decked out for Christmas: saws under dust ducts, a shinny rink, crate aisles, racks and offices to thread.',
      build: () => closeIn(S.surveyObstacles(edited('tcwarehouse', buildTCWarehouse())))
    },
    tcreal: {
      // bob, 2026-12-14: a copy of TC Warehouse at its real size (from VGGT-Ω + COLMAP on the HD flight and an 80 in door); his only
      // for now, beside the live one
      id: 'tcreal',
      hidden: true,
      owner: true,
      pilots: ['tcmore'], // bob, 2026-12-14: "give tcmore access"
      title: 'TC Warehouse (real size)',
      blurb: 'TC Warehouse at its real size: the same shop, about two thirds as big, under a 5.1 m roof.',
      build: () => closeIn(S.surveyObstacles(edited('tcreal', buildTCReal())))
    },
    warehouse: {
      id: 'warehouse',
      hidden: true, // out of the rotation (owner, 2026-12-07): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'More Warehouse',
      blurb: 'A huge warehouse: rack aisles, container stacks, catwalks and skylights to dive through.',
      build: () => closeIn(S.surveyObstacles(edited('warehouse', buildWarehouse())))
    },
    house: {
      // bob, 2026-12-13: an ordinary house flown at bug scale (everything x 8); owner-only that morning, then in the rotation in
      // Vessel Night Cruise's place ("swap it out with vessel night cruise and push it live")
      id: 'house',
      title: 'House of Giants',
      blurb:
        "The world didn't get bigger. You got smaller. A whole house to rip at bug scale: couch mountains, a desk city, a cave under the bed.",
      build: () => closeIn(S.surveyObstacles(edited('house', buildHouse())))
    },
    ship: {
      id: 'ship',
      hidden: true, // out of the rotation (bob, 2026-12-13): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'Vessel Night Cruise',
      blurb: 'An 80s cruise ship mid police raid: a neon atrium, a drained pool, slide tubes and lots of gaps.',
      build: () => closeIn(S.surveyObstacles(edited('ship', buildShip())))
    },
    murderdome: {
      id: 'murderdome',
      title: 'The Murderdome',
      blurb: 'A ruined dome at dusk: scrap, fire, chain-link and a bowl. Witness me!',
      build: () => closeIn(S.surveyObstacles(edited('murderdome', buildMurderdome())))
    },
    haunt: {
      // in the rotation in Slackvegan City's place (owner, 2026-11-29); owner-only from 2026-11-28 until then
      id: 'haunt',
      title: 'Koolaid School Haunt',
      blurb: "heyheykoolaid's school playground at dusk: two big play structures, swings, string lights and the forest behind.",
      build: () => closeIn(S.surveyObstacles(edited('haunt', buildHaunt())))
    },
    slackvegan: {
      id: 'slackvegan',
      hidden: true, // out of the rotation (owner, 2026-11-29): it still builds, old flights and board runs re-fly on it, a pilot on it stays
      title: 'Slackvegan City',
      blurb:
        'A sticky New York block at golden hour: taxis, the El, fire escapes, round voids and a full-building dive. The bodega cat judges.',
      build: () => closeIn(S.surveyObstacles(edited('slackvegan', buildSlackvegan())))
    },
    emptylot: {
      // a blank base for the Map Editor (bob, 2026-12-13): never in the rotation, on a board or in K.W.A.D.
      id: 'emptylot',
      hidden: true,
      blank: true,
      title: 'Empty Lot',
      blurb: 'A flat, empty asphalt lot with a 10 m grid painted on it: build a whole map of your own from nothing.',
      build: () => closeIn(S.surveyObstacles(edited('emptylot', buildEmptyLot())))
    },
    mainframe: {
      // bob, 2026-12-13: inside a giant working computer; owner-only for now
      id: 'mainframe',
      hidden: true,
      owner: true,
      title: 'Mainframe: The Machine',
      blurb:
        'Small drone. Big system. Fly the inside of a colossal working computer: the board, the CPU, a forest of RAM, the fans and the glowing data core.',
      build: () => closeIn(S.surveyObstacles(edited('mainframe', buildMainframe())))
    },
    impossible: {
      // bob, 2026-12-14: one facility, seven districts round a round atrium; owner-only, built in phases (phase 4: atrium, Foundry, Underworks)
      id: 'impossible',
      hidden: true,
      owner: true,
      title: 'The Impossible Playground',
      blurb:
        'One abandoned test facility, seven districts round a giant atrium. Open so far: the Grand Atrium, the Foundry and the Underworks.',
      build: () => closeIn(S.surveyObstacles(edited('impossible', buildImpossible())))
    },
    edge: {
      // bob, 2026-12-15: an abandoned coastal resort on a headland (his design doc "The Edge"); owner-only, a first block-out
      id: 'edge',
      hidden: true,
      owner: true,
      title: 'The Edge',
      blurb:
        'An abandoned resort on the edge of the sea: a bowling hall, a gutted plant, a tower on the point, and a coaster down the ravine.',
      build: () => closeIn(S.surveyObstacles(edited('edge', buildEdge())))
    },
    training: {
      id: 'training',
      hidden: true,
      title: 'The Training Room',
      blurb: 'A large, empty gray concrete room. Train loads it for you.',
      build: () => closeIn(S.surveyObstacles(buildTraining()))
    },
    playground: {
      id: 'playground',
      title: 'The Playground',
      blurb: 'Where it all started: swings, slides, monkey bars, a brick wall and a skate corner.',
      build: () =>
        closeIn(
          S.surveyObstacles(
            edited(
              'playground',
              Object.assign(addPlaygroundExtras(S.buildPlayground()), { id: 'playground', title: 'the playground', theme: 'playground' })
            )
          )
        )
    }
  };
  S.buildTraining = buildTraining;
  S.buildEmptyLot = buildEmptyLot;
  S.buildMainframe = buildMainframe;
  S.buildImpossible = buildImpossible;
  S.buildEdge = buildEdge;
  S.buildSchool = buildSchool;
  S.buildClappy = buildClappy;
  S.buildWarehouse = buildWarehouse;
  S.buildTCWarehouse = buildTCWarehouse;
  S.buildHouse = buildHouse;
  S.buildMoose = buildMoose;
  S.buildMurderdome = buildMurderdome;
  S.buildSlackvegan = buildSlackvegan;
})(typeof window !== 'undefined' ? window : globalThis);
