// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3 } = S,
    { kit, parts, natureKit } = S.mapKit;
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
    for (let k = 0; k < 2400 && trees.length < 29; k++) {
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
      for (let k = 0; k < 26; k++) {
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
      // Leave the two slide entrances open in both the model and its colliders.
      for (const side of [-1, 1]) {
        const centre = cz + (side < 0 ? -0.35 : 0.30);
        for (const [start, end] of [[cz - 0.75, centre - 0.32], [centre + 0.32, cz + 0.75]])
          box(o, v3(cx + side * 0.8, D + 0.45, (start + end) / 2), v3(0.03, 0.4, (end - start) / 2), 'playYellow');
      }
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
    for (const [x, z, w, d, angle] of [
      [43, -47, 9, 12, Math.PI],
      [-8, -48, 11, 10, Math.PI],
      [-36, -45, 11, 12, Math.PI],
      [62, -45, 10, 10, Math.PI],
      [7, -41, 13, 9, Math.PI],
      [-70, -40, 11, 14, -Math.PI / 2],
      [-67, 20, 12, 12, -Math.PI / 2],
      [59, -1, 12, 12, Math.PI / 2]
    ])
      house(x, z, w, d, angle, colors[(rnd() * 5) | 0]);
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
      for (let x = -34; x <= 44; x += g3(8.1, 10.8)) {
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

  S.buildMoose = buildMoose;
})(typeof window !== 'undefined' ? window : globalThis);
