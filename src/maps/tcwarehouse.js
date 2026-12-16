// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3, makeBox, makeCapsule, makeSphere } = S,
    { kit, parts, moveObject } = S.mapKit;
  // =============================================================== TC Warehouse (owner, 2026-12-07; rebuilt 2026-12-08 from HD footage)
  // After a real millwork / exhibit shop (the owner's walk-through flights; reference only, not in the repo), built to the traced plan
  // docs/warehouse-plan.json (draft 3) and docs/tc-warehouse-plan.png. x east, z south. No real company names, logos or people.
  const TC_ROOF = 8.36; // TC Warehouse's roof deck (bob, 2026-12-16: 7.6 m raised about 10 %)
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
    const H = TC_ROOF, // the hall's roof deck (7.6 m until bob, 2026-12-16: "about 10% higher")
      T = 0.3,
      OH = 2.7, // office ceilings
      SH = 3.2, // the print room and its neighbours
      PH = 5.0, // the paint room
      GY = H - 1.0, // the red girders' middle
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
        box(j, v3((XW + x1) / 2, H - 0.48, z), v3((x1 - XW) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
      }
      for (let z = ZS + 1; z <= ZB - 0.4; z += 1.75)
        box(j, v3((XW + XK) / 2, H - 0.48, z), v3((XK - XW) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
      for (const z of [8.1, 9.5]) {
        const x1 = DX + ((10 + T / 2 - z) * (XT + T / 2 - DX)) / (10 - ZS) - 0.1; // up to the slant
        const x0 = XS; // from the dip's west wall
        box(j, v3((x0 + x1) / 2, H - 0.48, z), v3((x1 - x0) / 2, 0.28, 0.04), 'tcJoist', 0, 0, 0, trim);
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
        for (const z of [-35, -25, -15, -5, 3]) if (z < ZL || x < XT) neon(lt, v3(x, H - 1.35, z), v3(0.1, 0.03, 1.2), 'tcLight');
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
        O('Shop Light', 'deco', { light: v3(x, H - 1.6, z), lightColor: 0xfff4e2, lightPower: 55, lightRange: 28, float: true });
      const sp = O('Sprinkler Main', 'deco', { float: true });
      for (const z of [-38, -29, -20, -11, -2])
        pipe(sp, v3(XW + 0.4, H - 0.75, z), v3(XE - 0.4, H - 0.75, z), 0.045, 'tcSprink', { noCollide: true });
      pipe(sp, v3(XW + 0.4, H - 0.75, 4), v3(XT - 0.4, H - 0.75, 4), 0.045, 'tcSprink', { noCollide: true });
      pipe(sp, v3(XW + 0.4, H - 0.75, 14), v3(XK - 0.4, H - 0.75, 14), 0.045, 'tcSprink', { noCollide: true });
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
          PX0 = 1.65, // ... to the rack's end (1.5 until bob, 2026-12-16: the Barani Door 10 % bigger)
          TOP = 2.33, // (2.12 until then)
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
        box(
          wb,
          v3(XT - 0.015, (H - 0.8) / 2, (5.55 + ZS + T) / 2),
          v3(0.005, (H - 0.8) / 2, (ZS + T - 5.55) / 2),
          'tcWhite',
          0,
          0,
          0,
          dec
        );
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
          gap: {
            c: v3((XS + 14.5) / 2, (5.2 + H - 0.96) / 2, 8.15),
            n: v3(0, 0, 1),
            hu: (14.5 - XS) / 2 - 0.12,
            hv: (H - 0.96 - 5.2) / 2,
            u: v3(1, 0, 0)
          } // over the tall rack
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
      for (const x of [RCX + 1.2, RCX + 2.8]) pipe(sb, v3(x, 5.4, RCZ), v3(x, H - 0.75, RCZ), 0.02, 'galv', trim);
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
      for (const x of [-3.2, 0]) pipe(cn, v3(x, 4.9, cz), v3(x, H - 0.75, cz), 0.012, 'tcCard', trim);
      const fz = -2.5,
        fl = bar('Flag Line', v3(-18, 5.3, fz), v3(-6, 5.3, fz), 0.012, 'tcBlack');
      fl.float = true; // hung from the joists
      for (const x of [-18, -6]) pipe(fl, v3(x, 5.3, fz), v3(x, H - 0.75, fz), 0.008, 'tcCard', trim);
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
      g = y => (y <= kn ? y : kn + ((y - kn) * (TC_REAL_ROOF - kn)) / (TC_ROOF - kn)),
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

  S.buildTCWarehouse = buildTCWarehouse;
  S.buildTCReal = buildTCReal;
})(typeof window !== 'undefined' ? window : globalThis);
