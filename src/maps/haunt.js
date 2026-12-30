// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3 } = S,
    { kit, parts, natureKit, moveObject } = S.mapKit;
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
      zones = [],
      // Shared by the collision shapes below and the winter scenery.
      snowmen = [
        [-48, 42],
        [24, 20],
        [48, 54],
        [19.6, 49.7], // beside the Skate Shack, clear of the eaves and the candy cane approach
        [35, 0]
      ];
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
    // the playground at 1.5x (bob, 2026-12-16: "scale the playground area and its equipment up by like 1.5x"): the bed and
    // everything on it are built at the sizes above and grown about the bed's south-east corner at the end of buildHaunt (`SC`,
    // `PV`), so the school and the portable stay where they are and the bed grows north and west into the trees. Things round
    // the bed that are not scaled (the fence, the trees behind it, the string lights' ends, the shed) are placed with `TX` / `TZ`.
    const SC = 1.5,
      PV = v3(BX1, 0, BZ1),
      TX = x => PV.x + (x - PV.x) * SC,
      TZ = z => PV.z + (z - PV.z) * SC,
      T3 = p => v3(TX(p.x), p.y * SC, TZ(p.z)),
      TZN = zn => ({ ...zn, c: v3(TX(zn.c.x), zn.c.y, TZ(zn.c.z)), h: v3(zn.h.x * SC, 0, zn.h.z * SC) }),
      // the scaled bed with a margin, for keeping the forest and lamps out of it
      inBed = (x, z, m) =>
        x > TX(BX0) - m && x < TX(BX1) + m && z < TZ(BZ1) + m && (z > TZ(BZ0) - m && x > TX(NX1) - m ? true : z > TZ(NZ) - m);
    zones.push({ shape: 'zone', mat: 'dryGrass', c: v3(0, 0.004, 0), h: v3(60, 0, 44) });
    zones.push({ shape: 'zone', mat: 'duff', c: v3(0, 0.0045, -26), h: v3(60, 0, 15.5) }); // under the trees
    zones.push(
      TZN({
        shape: 'zone',
        mat: 'duff',
        c: v3((BX0 + NX1) / 2 - 2, 0.0045, (NZ + BZ0) / 2 - 1),
        h: v3((NX1 - BX0) / 2 + 2, 0, (NZ - BZ0) / 2 + 1)
      })
    );
    zones.push({ shape: 'zone', mat: 'duff', c: v3(-42, 0.0045, 0), h: v3(16, 0, 12) });
    zones.push({ shape: 'zone', mat: 'asphalt', c: v3(-6, 0.005, 25.6), h: v3(40, 0, 12.2) }); // the school yard
    zones.push({ shape: 'zone', mat: 'gravel', c: v3(BX1 + 2.1, 0.0055, 2), h: v3(1.2, 0, 16) }); // the concrete path down the east side
    zones.push(TZN({ shape: 'zone', mat: 'gravel', c: v3(2, 0.0055, BZ1 + 0.75), h: v3(27, 0, 0.55) })); // the gravel strip along the south curb
    for (const [x0, x1, z0] of [
      [BX0, NX1, NZ],
      [NX1, BX1, BZ0]
    ])
      zones.push(
        TZN({ shape: 'zone', mat: 'woodchip', c: v3((x0 + x1) / 2, 0.007, (z0 + BZ1) / 2), h: v3((x1 - x0) / 2, 0, (BZ1 - z0) / 2) })
      );
    zones.push(TZN({ shape: 'zone', mat: 'leafLitter', c: v3(-4, 0.0075, NZ + 0.8), h: v3(9, 0, 0.8) })); // leaves blown in under the trees
    zones.push(TZN({ shape: 'zone', mat: 'leafLitter', c: v3(19, 0.0075, BZ0 + 0.9), h: v3(9.5, 0, 0.9) }));
    const PG0 = K.objs.length; // the playground's objects start here (the curb)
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
        box(pn, v3(x, LY + 0.47, z), alongX ? v3(hw, 0.46, 0.03) : v3(0.03, 0.46, hw), TD, 0, 0, 0, NS);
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

    // the ways under the low decks the Surveyor used to find (at 1.5x they stand above its 1.3 m limit for low gaps)
    for (const [name, x, y, z, nx, hu, hv] of [
      ['Under the Slide Deck', 24.6, 0.61, -1, 1, 0.5, 0.545],
      ['Under the Pink Bridge', 22.275, 0.61, -1, 1, 0.46, 0.545],
      ['Under the Slide Deck West', -20.8, 0.56, 6, 1, 0.46, 0.495],
      ['Under the Slide Deck West', -20.8, 0.56, 6, 0, 0.38, 0.495]
    ])
      O(name, 'gap', { gap: { c: v3(x, y, z), n: v3(nx, 0, 1 - nx), hu, hv, u: v3(1 - nx, 0, nx) } });
    const PG1 = K.objs.length, // and end here
      SHX = TX(BX0) - 5.8; // the shed, west of the grown bed (it stood at x -30.5)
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
      const FX0 = TX(8.4),
        FZ = TZ(BZ0) - 1;
      box(fn, v3((FX0 + 32.4) / 2, 0.6, FZ), v3((32.4 - FX0) / 2, 0.6, 0.02), 'chain', 0, 0, 0, NS);
      pipe(fn, v3(FX0, 1.22, FZ), v3(32.4, 1.22, FZ), 0.02, 'darkMetal', NS);
      for (let x = FX0; x <= 32.5; x += 3.2) pipe(fn, v3(x, 0, FZ), v3(x, 1.25, FZ), 0.025, 'darkMetal', NS);
      const sh = O('Shed', 'building', { tall: 3 });
      box(sh, v3(SHX, 1.2, 10), v3(2.6, 1.2, 2), 'shedGrey', 0, 0, 0, {
        graffiti: 'east',
        art: [{ name: 'clappy', x: 0.5, y: 1.2, h: 1.8, rot: 0.05 }]
      });
      for (const s of [-1, 1]) box(sh, v3(SHX, 2.62, 10 + s * 1.05), v3(2.8, 0.05, 1.15), 'roofDark', 0, s * 0.3);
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
      birch(TX(x), TZ(z), h, z < -8 && rnd() < 0.3);
    // the trees that stand in the notch behind the swing set
    for (const [x, z, h, r, kind] of [
      [4.6, -5.4, 23, 0.3, 'cedar'],
      [-0.8, -6.0, 26, 0.34, 'hemlock'],
      [6.2, -9.2, 21, 0.28, 'cedar'],
      [-6.5, -5.2, 24, 0.3, 'hemlock'],
      [-13, -6.1, 27, 0.36, 'cedar'],
      [-19.5, -5.0, 25, 0.32, 'hemlock']
    ])
      conifer(TX(x), TZ(z), h, r, kind);
    for (let k = 0; k < 2600 && trees.length < 126; k++) {
      const u0 = rnd(),
        west = u0 < 0.18,
        notch = !west && u0 < 0.34,
        x = west ? rr(-66, TX(BX0) - 2.4) : notch ? rr(TX(-27), TX(6.5)) : rr(-58, 58),
        z = west ? rr(-12, 14) : notch ? rr(TZ(-13), TZ(-4.2)) : rr(-48, -13.5);
      if (Math.hypot(x - 38.8, z + 2) < 10.5 || Math.hypot(x - SHX, z - 10) < 4.8 || Math.hypot(x + 56, z + 6) < 2.4) continue;
      if (inBed(x, z, 2.4) || (z > TZ(BZ0) - 1.6 - 1 && z < TZ(BZ0) - 1 + 1.6 && x > TX(8.4) - 1)) continue; // the bed, the fence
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
      string(T3(v3(-20.8, 4.7, 3.6)), T3(v3(-13.05, 2.5, 5.05)), 0.75);
      string(T3(v3(-13.05, 2.5, 5.05)), T3(v3(-8.3, 2.9, 3.6)), 0.5);
      string(T3(v3(3.9, 2.9, 3.6)), T3(v3(9.6, 2.5, -2.2)), 0.75);
      string(T3(v3(15.2, 3.6, 2.6)), T3(v3(19.4, 3.6, 0.8)), 0.6);
      string(T3(v3(25.25, 3.1, -1.65)), v3(33.6, 3.6, -3), 0.7);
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
        [-56, -6, PI / 2],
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
    const SL0 = K.objs.length;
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
    // grow the playground (see `SC` above): its objects and the slides' over/unders and gaps, all made at the old size
    for (const o of [...K.objs.slice(PG0, PG1), ...K.objs.slice(SL0)]) {
      moveObject(o, PV, v3(0, 0, 0), 0, SC);
      for (const v of o.vis) if (v.shape === 'torus' && v.tube != null) v.tube *= SC;
    }
    // New structures stay outside the school and the original chip bed.
    {
      const P = v3,
        post = (n, x, z, h, r = 0.13, mat = 'coasterWood') => {
          const o = O(n, 'pole', { pole: { x, z, r, h } });
          pipe(o, P(x, 0, z), P(x, h, z), r, mat);
          return o;
        };
      function span(n, x, z, half, y, along = false, mat = 'coasterWood', th = 0.14, depth = 0.15) {
        const a = P(x - (along ? 0 : half), y, z - (along ? half : 0)),
          b = P(2 * x - a.x, y, 2 * z - a.z);
        const o = O(n, 'overunder', { obstacle: { a, b, under: y - th, over: y + th } });
        box(o, P(x, y, z), P(along ? depth : half, th, along ? half : depth), mat);
        return o;
      }
      function gate(n, x, z, w, h, along = false) {
        O(n, 'gap', {
          gap: { c: P(x, h / 2, z), n: along ? P(1, 0, 0) : P(0, 0, 1), hu: w, hv: h / 2 - 0.04, u: along ? P(0, 0, 1) : P(1, 0, 0) }
        });
      }
      for (let z of [19, 24, 32, 37]) {
        for (const s of [-1, 1]) post('Lantern Post', 28 + s * 2.3, z, 3.6, 0.115, 'darkMetal');
        span('Lantern Walk', 28, z, 2.6, 3.6, false, 'coasterWood', 0.13, 0.19);
        gate('Lantern Walk', 28, z, 2.14, 3.44);
      }
      for (const z of [21.5, 34.5]) span('Lantern Roof', 28, z, 2.74, 3.86, false, 'portTeal', 0.13, 2.78);
      for (const [x, z, h] of [
        [28, 43, 4.3],
        [30, 50, 5.2],
        [32, 57, 4.7]
      ]) {
        for (const s of [-1, 1]) post('Candy Cane', x + s * 2.65, z, h, 0.245, 'fadedRed');
        span('Candy Cane Arch', x, z, 2.9, h, false, 'fadedRed', 0.24, 0.24);
        gate('Candy Cane Arch', x, z, 2.36, h - 0.26);
      }
      // Open-sided toy works, two-level timber bays with a continuous central aisle.
      for (const x of [28, 35, 42, 49, 56]) {
        for (const z of [62, 74]) post('Toy Works Column', x, z, 8, 0.24);
        span('Toy Works Truss', x, 68, 6.3, 7.75, true, 'coasterWood', 0.23, 0.21);
        gate('Toy Works', x, 68, 5.68, 7.48, true);
        for (const s of [-1, 1]) box(O('Toy Works Roof', 'deco'), P(x, 9.3, 68 + s * 3.25), P(3.495, 0.16, 3.56), 'roofDark', 0, s * 0.42);
      }
      for (const z of [62, 74]) span('Toy Works Lintel', 42, z, 17.5, 5, false, 'coasterDark', 0.19, 0.19);
      for (const [x, z] of [
        [32, 72],
        [51, 64]
      ]) {
        span('Toy Conveyor', x, z, 3, 1.63, false, 'darkMetal', 0.14, 0.9);
        for (const d of [-2.6, 2.6]) post('Conveyor Stand', x + d, z, 1.5, 0.13, 'coasterRust');
        for (let k = -1; k <= 1; k++) box(O('Parcel', 'deco'), P(x + k * 1.75, 2.28, z), P(0.5, 0.51, 0.52), 'fadedRed');
      }
      for (const [x, z] of [
        [66, 72],
        [78, 63],
        [84, 77]
      ]) {
        const o = O('Gingerbread House', 'building', { tall: 6 });
        for (let s of [-1, 1]) {
          box(o, P(x + s * 3.4, 2.1, z), P(0.18, 2.1, 3), 'rampWood');
          box(o, P(x + s * 2.25, 2.1, z + 3), P(1, 2.1, 0.17), 'rampWood');
          box(o, P(x + s * 1.94, 5.25, z), P(2.24, 0.19, 3.55), 'coasterWood', 0, 0, -s * 0.53);
        }
        span('Gingerbread Door', x, z + 3, 1.25, 3.65, false, 'rampWood', 0.55);
        gate('Gingerbread Door', x, z + 3, 1.2, 3.08);
        gate('Gingerbread Back', x, z - 3, 3.16, 4.05);
      }
      // Big tree with a fly-through split trunk
      for (let s of [-1, 1]) post('Wish Tree Root', -49 + 2 * s, 48, 6, 0.54, 'cedarBark');
      span('Wish Tree', -49, 48, 2.42, 5.65, false, 'cedarBark', 0.55, 0.52);
      gate('Wish Tree Hollow', -49, 48, 1.42, 5);
      for (const [x, z, h] of [
        [-45, 30, 12],
        [-55, 34, 18],
        [-58, 56, 14],
        [-46, 62, 13],
        [-54, 72, 16],
        [-48, 77, 9],
        [-61, 22, 15]
      ]) {
        post('Lantern Fir', x, z, h, 0.28, 'cedarBark');
      }
      for (const [x, z] of [
        [-49, 24],
        [-53, 63]
      ]) {
        for (const d of [-3, 3]) post('Log Support', x + d, z, 1.65, 0.3, 'cedarBark');
        span('Fallen Cedar', x, z, 3.7, 1.8, false, 'cedarBark', 0.29, 0.29);
      }
      // Hidden primitives back the new architectural trim; garlands stay soft.
      const support = O('Winter Workshop', 'deco'),
        opts = { noDraw: true, noSurvey: true };
      function solid(x, y, z, w, h, d) {
        box(support, P(x, y, z), P(w / 2, h / 2, d / 2), 'coasterWood', 0, 0, 0, opts);
      }
      for (let z of [61.76, 74.24]) solid(42, 6.34, z, 27.8, 2.17, 0.29);

      for (let x of [28, 35, 42, 49, 56])
        for (let z of [62, 74]) pipe(support, P(x, 4.85, z), P(x, 7.7, z + (z < 68 ? 2.8 : -2.8)), 0.13, 'coasterWood', opts);
      for (let z of [19, 24, 32, 37])
        for (let s of [-1, 1]) pipe(support, P(28 + s * 2.28, 2.45, z), P(28 + s * 1.36, 3.51, z), 0.08, 'coasterWood', opts);

      for (const [x, z] of snowmen) {
        pipe(support, P(x, 0.55, z), P(x, 1.44, z), 0.62, 'hoodWhite', opts);
        pipe(support, P(x, 1.55, z), P(x, 2.76, z), 0.35, 'hoodWhite', opts);
      }
      pipe(support, P(-49, 5.5, 48), P(-49, 21, 48), 0.46, 'cedarBark', opts);
      for (let i = 0; i < 7; i++) {
        const y = 5.5 + i * 2.5;
        pipe(support, P(-49, y + 0.6, 48), P(-49, y + 1.95, 48), Math.min(2.1, 1.7 * (1 - i / 7)), 'cedarBark', opts);
      }
      for (let [x, z] of [
        [66, 72],
        [78, 63],
        [84, 77]
      ])
        solid(x, 5, z - 3.35, 2.55, 0.82, 0.12);
    }
    return K.done({
      look: 'lofi',
      id: 'haunt',
      title: 'Koolaid School Haunt',
      theme: 'pnw',
      zones,
      snowmen,
      spawn: { pos: v3(TX(28), 0.03, TZ(6.5)), yaw: 0.9 },
      bounds: { x: [-66, 92], z: [-48, 88] }
    });
  }

  S.buildHaunt = buildHaunt;
})(typeof window !== 'undefined' ? window : globalThis);
