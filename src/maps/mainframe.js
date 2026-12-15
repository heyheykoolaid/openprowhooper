// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3, makeBox, makeCapsule } = S,
    { kit, parts } = S.mapKit;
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

  S.buildMainframe = buildMainframe;
})(typeof window !== 'undefined' ? window : globalThis);
