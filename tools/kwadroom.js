// Room for a loop round a K.W.A.D. object (bob, 2026-12-11: "sometimes the game picks pieces that are impossible to do the trick on, or
// give little clearance"; his screenshot: a Split S asked for on Haunt's Tower Roof, which has the tower, its rails and slides under
// it). Every K.W.A.D. obstacle trick (Powerloop, Matty Flip, Split S, Power Flip, Maverick Loop, Matty 360, Immelmann, Power Roll) is a
// loop round the object: through under it, up one side, over the top, down the other. So a spot needs, somewhere along it, a stretch
// WIN wide where all of this is open air, CLEAR from every collider (foliage too):
//   under:  at least UNDER tall below the under line (from 0.3 m or 1.2 m below it), PAD past the object both ways
//   over:   OVER above the object's top, PAD past it both ways
//   sides:  SIDE deep on both sides, from 0.6 m below the under line to the top of that
// The object itself (and its named parts: "Footbridge Rail" is the Footbridge) is held off the ground there: how deep it is across
// widens the loop, what stands on it (rails, a sign on top) is flown over, what hangs under it is flown under; its legs and posts are
// in the way like anything else. The bot's flights (tools/kwadspots.js) are kinematic and fly through things, so they never told.
// roomFor(world, name) -> { n: clear stretches (STEP apart) on the best part, part }. kwadspots.js keeps a spot when n >= MIN.
(function () {
  const S = globalThis.Sim;
  const M = { CLEAR: 0.12, STEP: 0.2, SIDE: 1.5, OVER: 1.2, PAD: 0.9, WIN: 0.8, UNDER: 0.45, OWN_UP: 2.5, OWN_WIDE: 3, MIN: 3 };
  // the ways across: a line obstacle across its line; a slab (round.box) across either side; a round crown four ways through its centre
  function setups(o) {
    const ob = o.obstacle || o.round,
      r = o.round,
      out = [];
    if (r && r.box) {
      const c = r.c;
      out.push({ a: { x: c.x - r.box.hx, z: c.z }, b: { x: c.x + r.box.hx, z: c.z }, hd: r.box.hz });
      out.push({ a: { x: c.x, z: c.z - r.box.hz }, b: { x: c.x, z: c.z + r.box.hz }, hd: r.box.hx });
    } else if (r)
      for (let k = 0; k < 4; k++) {
        const t = (k * Math.PI) / 4,
          dx = Math.cos(t) * 0.01,
          dz = Math.sin(t) * 0.01;
        out.push({ a: { x: r.c.x - dx, z: r.c.z - dz }, b: { x: r.c.x + dx, z: r.c.z + dz }, hd: r.r });
      }
    else out.push({ a: o.obstacle.a, b: o.obstacle.b, hd: 0.15 });
    return out.map(s => Object.assign(s, { under: ob.under, over: ob.over }));
  }
  // an aabb's footprint in a setup's frame (s along the line, u across it) round (cx, cz)
  function span(a, cx, cz, tx, tz, nx, nz) {
    let s0 = 1e9,
      s1 = -1e9,
      u0 = 1e9,
      u1 = -1e9;
    for (const x of [a.min.x, a.max.x])
      for (const z of [a.min.z, a.max.z]) {
        const dx = x - cx,
          dz = z - cz,
          s = dx * tx + dz * tz,
          u = dx * nx + dz * nz;
        s0 = Math.min(s0, s);
        s1 = Math.max(s1, s);
        u0 = Math.min(u0, u);
        u1 = Math.max(u1, u);
      }
    return [s0, s1, u0, u1];
  }
  function room(w, o, own) {
    const P = w.prims.filter(p => p.aabb);
    let best = 0;
    for (const s of setups(o)) {
      const L = Math.hypot(s.b.x - s.a.x, s.b.z - s.a.z) || 1e-6,
        tx = (s.b.x - s.a.x) / L,
        tz = (s.b.z - s.a.z) / L,
        nx = -tz,
        nz = tx,
        short = L < 0.6;
      let n = 0;
      for (let c = 0.3; short ? c === 0.3 : c <= L - 0.3 + 1e-9; c += M.STEP) {
        const cc = short ? L / 2 : c,
          cx = s.a.x + tx * cc,
          cz = s.a.z + tz * cc,
          hw = M.WIN / 2 + 0.1;
        let hd = s.hd,
          oTop = s.over,
          oBot = s.under;
        for (const q of own) {
          const a = q.aabb;
          if (a.min.y <= 0.3 || a.min.y > s.over + M.OWN_UP || a.max.y < s.under - 1.5) continue;
          const [s0, s1, u0, u1] = span(a, cx, cz, tx, tz, nx, nz);
          if (s1 < -hw || s0 > hw || u1 < -M.OWN_WIDE || u0 > M.OWN_WIDE) continue;
          hd = Math.max(hd, Math.min(M.OWN_WIDE, Math.max(-u0, u1)));
          oBot = Math.min(oBot, a.min.y);
          oTop = Math.max(oTop, a.max.y);
        }
        const ulo = Math.max(0.3, s.under - 1.2),
          uhi = Math.min(s.under, oBot) - 0.15,
          top = oTop + M.OVER,
          uMax = hd + M.SIDE,
          side0 = Math.max(0.3, s.under - 0.6);
        let good = uhi - ulo >= M.UNDER;
        const boxes = [
          [-(hd + M.PAD), hd + M.PAD, ulo, uhi],
          [-(hd + M.PAD), hd + M.PAD, oTop + 0.15, top],
          [hd + 0.35, uMax, side0, top],
          [-uMax, -(hd + 0.35), side0, top]
        ];
        const rr = uMax + 1,
          near = good
            ? P.filter(p => {
                const a = p.aabb;
                return !(a.max.x < cx - rr || a.min.x > cx + rr || a.max.z < cz - rr || a.min.z > cz + rr || a.min.y > top + 0.3);
              })
            : [];
        for (const [u0, u1, y0, y1] of boxes) {
          if (!good) break;
          for (let sv = -M.WIN / 2; sv <= M.WIN / 2 + 1e-9 && good; sv += M.STEP)
            for (let u = u0; u <= u1 + 1e-9 && good; u += M.STEP)
              for (let y = y0; y <= y1 + 1e-9 && good; y += M.STEP) {
                const p = S.v3(cx + tx * sv + nx * u, y, cz + tz * sv + nz * u);
                for (const q of near) {
                  const a = q.aabb,
                    e = M.CLEAR;
                  if (p.x < a.min.x - e || p.x > a.max.x + e || p.y < a.min.y - e || p.y > a.max.y + e || p.z < a.min.z - e || p.z > a.max.z + e)
                    continue;
                  if (S.primDist(q, p) < e) {
                    good = false;
                    break;
                  }
                }
              }
        }
        if (good) n++;
        if (short) break;
      }
      best = Math.max(best, n);
    }
    return best;
  }
  function roomFor(w, name) {
    const fam = w.objs.filter(o => o.name === name || o.name.startsWith(name + ' ')),
      own = new Set(fam.flatMap(o => o.prims || []).filter(p => p.aabb));
    let out = { n: 0, part: null };
    for (const o of fam) {
      if (!(o.obstacle || o.round) || o.kind === 'edge') continue;
      const n = room(w, o, own);
      if (n > out.n) out = { n, part: o.name };
    }
    return out;
  }
  const api = { roomFor, room, setups, ROOM: M };
  if (typeof module !== 'undefined') module.exports = api;
})();
