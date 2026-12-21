// RaceGOW: indoor tiny-whoop racing. Pure JS (Node for tests, the browser after sim.js): the track format, the building
// blocks, the rooms, the race rules (gates in order, laps, sectors, deltas), ghosts, and the "Make raceable" checks.
// No trick scoring anywhere here. The editor and the race HUD are src/raceedit.js (the game module).
//
// Frames: x right, y up, z back. An element with yaw 0 is flown through toward -z (the way a quad with yaw 0 points).
// Angles in a track are degrees; lengths metres. One kind of track: IGOW-style gates, furniture and rooms mix with RaceGOW
// white PVC (one section size per track, 24 in minimum; the openings of a PVC structure are its gates).
(function (root) {
  const S = root.Sim;
  const { v3, add, sub, mul, dot, cross, len, norm } = S;
  const D2R = Math.PI / 180,
    U = 0.6096,
    PIPE_R = 0.0134; // one 24" PVC section; 3/4" schedule-40 pipe
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    num = (x, d = 0) => (typeof x === 'number' && isFinite(x) ? x : d);

  // ------------------------------------------------------------------ surfaces: how a whoop meets each thing
  // e restitution (the duct bounce), f friction, crash = the impact (m/s) that counts as a crash (drone default if absent)
  const SURF = {
    soft: { e: 0.4, f: 0.35 }, // soft gate: duct bounce, a little slowdown, you fly on
    hard: { e: 0.08, f: 0.9, crash: 2.6 }, // hard gate: full stop and, if you hit it properly, the quad is out
    foam: { e: 0.04, f: 0.95, crash: 99 }, // extra soft: it soaks the hit, never a crash
    drywall: { e: 0.25, f: 0.5 },
    wood: { e: 0.28, f: 0.45 },
    concrete: { e: 0.2, f: 0.55, crash: 6.5 },
    glass: { e: 0.3, f: 0.2, crash: 5.5 },
    carpet: { e: 0.05, f: 1.1 },
    hardwood: { e: 0.2, f: 0.35 },
    tile: { e: 0.25, f: 0.22 },
    mat: { e: 0.05, f: 0.9, crash: 99 }
  };
  // One kind of track (owner, 2026-11-18: "it should really combine the two"): IGOW-style gates, furniture and rooms and
  // RaceGOW PVC all mix. The two old presets stay as names only, so older tracks open; both follow the same rules.
  const RULES = { label: 'RaceGOW', desc: 'Gates, PVC, furniture and rooms all mix', gateMin: 0.25, gateMax: 4 * U, speed: 4 };
  const PRESETS = { indoor: RULES, racegow: RULES };
  const LED = ['off', 'static', 'rainbow', 'chase', 'finish'],
    COLORS = ['white', 'red', 'orange', 'yellow', 'green', 'cyan', 'blue', 'purple', 'pink'];
  const LAYERS = ['floor', 'walls', 'gates', 'flags', 'obstacles', 'lighting', 'triggers', 'guides'];

  // ------------------------------------------------------------------ maths: pose of an element
  function rotM(ry, rx, rz) {
    // R = Ry * Rx * Rz (three.js 'YXZ'), degrees
    const cy = Math.cos(ry * D2R),
      sy = Math.sin(ry * D2R),
      cx = Math.cos(rx * D2R),
      sx = Math.sin(rx * D2R),
      cz = Math.cos(rz * D2R),
      sz = Math.sin(rz * D2R);
    return [
      cy * cz + sy * sx * sz,
      -cy * sz + sy * sx * cz,
      sy * cx,
      cx * sz,
      cx * cz,
      -sx,
      -sy * cz + cy * sx * sz,
      sy * sz + cy * sx * cz,
      cy * cx
    ];
  }
  const mv = (m, p) => v3(m[0] * p.x + m[1] * p.y + m[2] * p.z, m[3] * p.x + m[4] * p.y + m[5] * p.z, m[6] * p.x + m[7] * p.y + m[8] * p.z);
  function poseOf(e) {
    const m = rotM(num(e.ry), num(e.rx), num(e.rz)),
      s = num(e.s, 1) || 1,
      o = v3(num(e.x), num(e.y), num(e.z));
    return { m, s, o, W: p => add(o, mv(m, mul(p, s))), D: p => mv(m, p), euler: [num(e.rx) * D2R, num(e.ry) * D2R, num(e.rz) * D2R] };
  }

  // ------------------------------------------------------------------ the parts an element builds (local frame)
  // A builder gets a little kit that writes world-space colliders and looks for the element:
  //   bar(a, b, r, mat) capsule; box(c, h, mat) a box turned with the element; gate(opening) a checkpoint; field(...)
  function kitFor(e, surf, out) {
    const P = poseOf(e),
      lift = v => P.W(v);
    const tag = (pr, extra) => {
      pr.surf = surf;
      pr.eid = e.id;
      Object.assign(pr, extra || {});
      return pr;
    };
    return {
      P,
      bar(a, b, r, mat, opt = {}) {
        const A = lift(a),
          B = lift(b),
          R = r * P.s;
        if (!opt.noCollide) out.prims.push(tag(S.makeCapsule(A, B, R)));
        out.vis.push({ shape: 'pipe', a: A, b: B, r: R, mat, eid: e.id, glow: !!opt.glow, layer: e.layer });
      },
      box(c, h, mat, opt = {}) {
        const C = lift(c),
          H = v3(h.x * P.s, h.y * P.s, h.z * P.s),
          eu = P.euler,
          b = S.makeBox(C, H, eu[1], eu[0], eu[2]);
        if (!opt.noCollide) out.prims.push(tag(b, opt.surf ? { surf: opt.surf } : null));
        out.vis.push({ shape: 'box', c: C, h: H, mat, euler: eu, eid: e.id, glow: !!opt.glow, alpha: !!opt.alpha, layer: e.layer });
        return b;
      },
      ball(c, r, mat, opt = {}) {
        const C = lift(c),
          R = r * P.s;
        if (!opt.noCollide) out.prims.push(tag(S.makeSphere(C, R)));
        out.vis.push({ shape: 'sphere', c: C, r: R, mat, eid: e.id, glow: !!opt.glow, layer: e.layer });
      },
      // a checkpoint: an opening on the element's z = 0 plane. poly: [[x, y]...] (convex, local metres) or circle { cx, cy, r }
      gate(op) {
        out.gates.push({ eid: e.id, o: P.o, right: P.D(v3(1, 0, 0)), up: P.D(v3(0, 1, 0)), fwd: P.D(v3(0, 0, -1)), s: P.s, ...op });
      },
      field(f) {
        out.fields.push({
          eid: e.id,
          ...f,
          o: lift(f.c || v3()),
          m: P.m,
          h: v3(f.h.x * P.s, f.h.y * P.s, f.h.z * P.s),
          dir: f.dir ? norm(P.D(f.dir)) : null
        });
      },
      light(c, color, power, range) {
        out.lights.push({ eid: e.id, at: lift(c), color, power, range });
      },
      label(c, text, color) {
        out.vis.push({ shape: 'label', at: lift(c), text: String(text).slice(0, 12), color, eid: e.id, layer: e.layer });
      }
    };
  }
  // regular polygon (n sides) of inner width w, centred at (0, cy); first vertex up for triangles/hexagons, a corner for diamonds
  const ngon = (n, w, cy, rot) => {
    const R = w / 2 / Math.cos(Math.PI / n);
    return Array.from({ length: n }, (_, i) => {
      const a = rot + (i * 2 * Math.PI) / n;
      return [Math.sin(a) * R, cy + Math.cos(a) * R];
    });
  };
  const ledMat = (p, k = 0) =>
    p.led === 'off'
      ? null
      : p.led === 'rainbow'
        ? 'rgLedRainbow'
        : p.led === 'chase'
          ? 'rgLedChase' + (k % 4)
          : p.led === 'finish'
            ? 'rgLedFinish'
            : 'rgLed_' + (p.ledColor || 'cyan');
  // a gate frame along a closed outline (local), with LED strips on its face, legs to the floor if it is lifted
  function frameAlong(k, pts, p, frameMat) {
    const t = p.thick / 2;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i],
        b = pts[(i + 1) % pts.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        L = Math.hypot(dx, dy),
        nx = -dy / L,
        ny = dx / L;
      const A = v3(a[0] - nx * t, a[1] - ny * t, 0),
        B = v3(b[0] - nx * t, b[1] - ny * t, 0); // frame bar just outside the opening
      k.bar(A, B, t, frameMat);
      const m = ledMat(p, i);
      if (m) k.bar(v3(A.x, A.y, -t - 0.002), v3(B.x, B.y, -t - 0.002), Math.min(0.008, t * 0.5), m, { noCollide: true, glow: true });
    }
    if (p.lift > 0.02) {
      const ys = pts.map(q => q[1]),
        y0 = Math.min(...ys),
        xs = pts.filter(q => q[1] < y0 + 0.05).map(q => q[0]),
        xa = Math.min(...xs),
        xb = Math.max(...xs);
      for (const x of xb - xa > 0.1 ? [xa, xb] : [xa]) {
        k.bar(v3(x, 0, 0), v3(x, y0 - t, 0), t * 0.8, frameMat);
        k.bar(v3(x, 0.01, -0.18), v3(x, 0.01, 0.18), t * 0.8, frameMat);
      }
    }
  }

  // ------------------------------------------------------------------ the building blocks
  // params: { key: [default, min, max, step, label, unit] } or { key: { v: default, opts: [...], label } }
  const sizePresets = { micro: 0.3, whoop: 0.4, large: 0.8 };
  const G = (label, desc, shape, extra = {}) => ({
    cat: 'Gates',
    layer: 'gates',
    gate: true,
    label,
    desc,
    params: {
      size: [0.4, 0.2, 2.4, 0.01, 'Opening', 'm'],
      ...(shape === 'square' ? { aspect: [1, 0.4, 3, 0.05, 'Height / width', ''] } : {}),
      lift: [0.35, 0, 2.5, 0.01, 'Off the floor', 'm'],
      thick: [0.03, 0.01, 0.12, 0.005, 'Frame', 'm'],
      collide: { v: 'soft', opts: ['soft', 'hard'], label: 'Collision' },
      led: { v: 'static', opts: LED, label: 'LEDs' },
      ledColor: { v: 'cyan', opts: COLORS, label: 'LED colour' },
      color: { v: 'black', opts: ['black', 'white', 'grey', ...COLORS], label: 'Frame colour' },
      ...extra
    },
    build(e, k, p) {
      const w = p.size,
        cy = p.lift + (shape === 'square' ? w * p.aspect : w) / 2,
        fm = 'rgFrame_' + p.color;
      if (shape === 'circle') {
        const n = 20,
          R = w / 2 + p.thick / 2,
          pts = [];
        for (let i = 0; i < n; i++) {
          const a = (i / n) * 2 * Math.PI;
          pts.push([Math.sin(a) * R, cy + Math.cos(a) * R]);
        }
        frameAlong(
          k,
          pts.map(([x, y]) => [(x * (w / 2)) / R, cy + ((y - cy) * (w / 2)) / R]),
          p,
          fm
        );
        k.gate({ circle: { cx: 0, cy, r: w / 2 } });
        return;
      }
      const pts =
        shape === 'square'
          ? [
              [-w / 2, p.lift],
              [-w / 2, p.lift + w * p.aspect],
              [w / 2, p.lift + w * p.aspect],
              [w / 2, p.lift]
            ]
          : shape === 'triangle'
            ? ngon(3, w, cy, Math.PI).reverse()
            : shape === 'diamond'
              ? ngon(4, w * Math.SQRT2, cy, 0)
              : ngon(6, w, cy, Math.PI / 6);
      frameAlong(k, pts, p, fm);
      k.gate({ poly: pts });
    }
  });
  const FURN = (label, desc, params, build) => ({ cat: 'Obstacles', layer: 'obstacles', solid: true, label, desc, params, build });
  const CATALOG = {
    // gates
    gateSquare: G('Square gate', 'The standard whoop gate (40 x 40 cm)', 'square'),
    gateCircle: G('Round gate', 'A hoop on a stand', 'circle'),
    gateTriangle: G('Triangle gate', 'Point up', 'triangle'),
    gateDiamond: G('Diamond gate', 'A square on its corner', 'diamond'),
    gateHex: G('Hex gate', 'Six sides', 'hex'),
    split: {
      cat: 'Gates',
      layer: 'gates',
      gate: true,
      label: 'Split gate',
      desc: 'Two openings side by side: choose your line, either counts',
      params: {
        size: [0.4, 0.2, 1.6, 0.01, 'Opening', 'm'],
        gap: [0.5, 0.1, 3, 0.05, 'Between them', 'm'],
        lift: [0.35, 0, 2, 0.01, 'Off the floor', 'm'],
        thick: [0.03, 0.01, 0.1, 0.005, 'Frame', 'm'],
        collide: { v: 'soft', opts: ['soft', 'hard'], label: 'Collision' },
        led: { v: 'static', opts: LED, label: 'LEDs' },
        ledColor: { v: 'yellow', opts: COLORS, label: 'LED colour' },
        color: { v: 'black', opts: ['black', 'white', 'grey', ...COLORS], label: 'Frame colour' }
      },
      build(e, k, p) {
        const w = p.size,
          d = (w + p.gap) / 2,
          polys = [];
        for (const s of [-1, 1]) {
          const pts = [
            [s * d - w / 2, p.lift],
            [s * d - w / 2, p.lift + w],
            [s * d + w / 2, p.lift + w],
            [s * d + w / 2, p.lift]
          ];
          frameAlong(k, pts, p, 'rgFrame_' + p.color);
          polys.push(pts);
        }
        k.gate({ polys });
      }
    },
    checkpoint: {
      cat: 'Gates',
      layer: 'gates',
      gate: true,
      label: 'Checkpoint',
      desc: 'An invisible rectangle to fly through (put one in any opening: a door, under a table)',
      params: {
        w: [0.8, 0.1, 8, 0.05, 'Width', 'm'],
        h: [0.8, 0.1, 8, 0.05, 'Height', 'm'],
        lift: [0, 0, 5, 0.01, 'Off the floor', 'm'],
        dir: { v: 'forward', opts: ['forward', 'both ways'], label: 'Counts flown' }
      },
      // e.cells [[x0, x1, y0, y1]...] (local metres): an opening of several rectangles (an L round a frame); through any of them counts
      build(e, k, p) {
        if (Array.isArray(e.cells) && e.cells.length) {
          k.gate({
            polys: e.cells.map(([x0, x1, y0, y1]) => [
              [x0, y0],
              [x0, y1],
              [x1, y1],
              [x1, y0]
            ]),
            invisible: true,
            both: p.dir === 'both ways'
          });
          return;
        }
        k.gate({
          poly: [
            [-p.w / 2, p.lift],
            [-p.w / 2, p.lift + p.h],
            [p.w / 2, p.lift + p.h],
            [p.w / 2, p.lift]
          ],
          invisible: true,
          both: p.dir === 'both ways'
        });
      }
    },
    start: {
      cat: 'Gates',
      layer: 'gates',
      gate: true,
      start: true,
      label: 'Start / Finish',
      desc: 'Laps start and end here: a gantry with a chequered banner and timing beams, or an invisible line (put it in an opening of a PVC structure)',
      params: {
        w: [1.2, 0.2, 4, 0.05, 'Width', 'm'],
        h: [0.9, 0.2, 3, 0.05, 'Height', 'm'],
        lift: [0, 0, 1.5, 0.01, 'Off the floor', 'm'],
        look: { v: 'gantry', opts: ['gantry', 'invisible line'], label: 'Look' }
      },
      build(e, k, p) {
        const x = p.w / 2 + 0.03,
          top = p.lift + p.h;
        if (p.look === 'invisible line') {
          k.gate({
            poly: [
              [-p.w / 2, p.lift],
              [-p.w / 2, top],
              [p.w / 2, top],
              [p.w / 2, p.lift]
            ],
            start: true,
            invisible: true
          });
          return;
        }
        for (const s of [-1, 1]) {
          k.bar(v3(s * x, 0, 0), v3(s * x, top + 0.25, 0), 0.03, 'rgFrame_grey');
          k.bar(v3(s * x, 0.01, -0.25), v3(s * x, 0.01, 0.25), 0.03, 'rgFrame_grey');
          k.bar(v3(s * (x - 0.03), p.lift + 0.05, -0.04), v3(s * (x - 0.03), top - 0.05, -0.04), 0.008, 'rgBeam', {
            noCollide: true,
            glow: true
          });
        } // timing beams
        k.box(v3(0, top + 0.13, 0), v3(x + 0.03, 0.12, 0.012), 'rgChecker');
        if (p.lift > 0.02) k.bar(v3(-x, p.lift, 0), v3(x, p.lift, 0), 0.02, 'rgFrame_grey');
        k.gate({
          poly: [
            [-p.w / 2, p.lift],
            [-p.w / 2, top],
            [p.w / 2, top],
            [p.w / 2, p.lift]
          ],
          start: true
        });
      }
    },
    finish: {
      cat: 'Gates',
      layer: 'gates',
      gate: true,
      finish: true,
      label: 'Finish (point to point)',
      desc: 'A separate finish: the track becomes point to point',
      params: {
        w: [1.2, 0.4, 4, 0.05, 'Width', 'm'],
        h: [0.9, 0.3, 3, 0.05, 'Height', 'm'],
        lift: [0, 0, 1.5, 0.01, 'Off the floor', 'm']
      },
      build(e, k, p) {
        const x = p.w / 2 + 0.03,
          top = p.lift + p.h;
        for (const s of [-1, 1]) k.bar(v3(s * x, 0, 0), v3(s * x, top + 0.25, 0), 0.03, 'rgFrame_grey');
        k.box(v3(0, top + 0.13, 0), v3(x + 0.03, 0.12, 0.012), 'rgChecker');
        k.gate({
          poly: [
            [-p.w / 2, p.lift],
            [-p.w / 2, top],
            [p.w / 2, top],
            [p.w / 2, p.lift]
          ],
          finish: true
        });
      }
    },
    // RaceGOW PVC (sizes in sections; the track's section size scales them)
    pvcGate: {
      cat: 'RaceGOW PVC',
      layer: 'gates',
      gate: true,
      pvc: true,
      label: 'PVC gate',
      desc: 'Square PVC gate on T-feet',
      params: {
        w: [1, 0.5, 4, 0.5, 'Width', 'sections'],
        h: [1, 0.5, 4, 0.5, 'Height', 'sections'],
        lift: [0.5, 0, 3, 0.25, 'Lift', 'sections'],
        color: { v: 'white', opts: ['white', 'orange', 'blue', 'yellow', 'green', 'red', 'black', 'pink'], label: 'Pipe colour' }
      },
      build(e, k, p, ctx) {
        const u = ctx.section,
          w = p.w * u,
          h = p.h * u,
          l = p.lift * u,
          x = w / 2,
          top = l + h,
          m = 'rgPvc_' + p.color,
          r = PIPE_R;
        for (const s of [-1, 1]) {
          k.bar(v3(s * x, 0, 0), v3(s * x, top, 0), r, m);
          k.bar(v3(s * x, 0, -u / 2), v3(s * x, 0, u / 2), r, m);
        }
        k.bar(v3(-x, top, 0), v3(x, top, 0), r, m);
        if (l > 0.05) k.bar(v3(-x, l, 0), v3(x, l, 0), r, m);
        for (const q of [
          [-x, top],
          [x, top],
          [-x, l],
          [x, l],
          [-x, 0],
          [x, 0]
        ])
          k.ball(v3(q[0], q[1], 0), r * 1.45, 'rgPvcJoint', { noCollide: true });
        k.gate({
          poly: [
            [-x, l],
            [-x, top],
            [x, top],
            [x, l]
          ]
        });
      }
    },
    pvcHurdle: {
      cat: 'RaceGOW PVC',
      layer: 'gates',
      gate: true,
      pvc: true,
      label: 'PVC hurdle',
      desc: 'A low bar: fly over it',
      params: {
        w: [2, 1, 4, 0.5, 'Width', 'sections'],
        h: [0.5, 0.25, 2, 0.25, 'Bar height', 'sections'],
        color: { v: 'white', opts: ['white', 'orange', 'blue', 'yellow', 'green', 'red'], label: 'Pipe colour' }
      },
      build(e, k, p, ctx) {
        const u = ctx.section,
          x = (p.w * u) / 2,
          h = p.h * u,
          m = 'rgPvc_' + p.color;
        for (const s of [-1, 1]) {
          k.bar(v3(s * x, 0, 0), v3(s * x, h, 0), PIPE_R, m);
          k.bar(v3(s * x, 0, -u / 2), v3(s * x, 0, u / 2), PIPE_R, m);
        }
        k.bar(v3(-x, h, 0), v3(x, h, 0), PIPE_R, m);
        k.gate({
          poly: [
            [-x, h + 0.02],
            [-x, h + 1.2 * u],
            [x, h + 1.2 * u],
            [x, h + 0.02]
          ],
          invisible: true
        });
      }
    },
    pvcPipe: {
      cat: 'RaceGOW PVC',
      layer: 'gates',
      pvc: true,
      solid: true,
      label: 'PVC pipe',
      desc: 'One straight piece for building the structure; turn it any way (the ends join)',
      params: {
        len: [1, 0.25, 4, 0.25, 'Length', 'sections'],
        color: { v: 'white', opts: ['white', 'orange', 'blue', 'yellow', 'green', 'red', 'black'], label: 'Pipe colour' }
      },
      build(e, k, p, ctx) {
        const L = p.len * ctx.section;
        k.bar(v3(0, 0, 0), v3(0, L, 0), PIPE_R, 'rgPvc_' + p.color);
        k.ball(v3(0, 0, 0), PIPE_R * 1.45, 'rgPvcJoint', { noCollide: true });
        k.ball(v3(0, L, 0), PIPE_R * 1.45, 'rgPvcJoint', { noCollide: true });
      }
    },
    // flags and markers (light, so a whoop can brush them)
    flag: {
      cat: 'Flags',
      layer: 'flags',
      label: 'Flag',
      desc: 'Single or double flag on a pole',
      params: {
        h: [1.6, 0.5, 3, 0.05, 'Height', 'm'],
        style: { v: 'single', opts: ['single', 'double'], label: 'Style' },
        color: { v: 'red', opts: COLORS, label: 'Colour' },
        autoFace: { v: 'yes', opts: ['yes', 'no'], label: 'Face the next gate' }
      },
      build(e, k, p) {
        k.bar(v3(0, 0, 0), v3(0, p.h, 0), 0.008, 'rgFrame_grey', {});
        for (const s of p.style === 'double' ? [-1, 1] : [1])
          k.box(v3(s * 0.2, p.h - 0.28, 0), v3(0.2, 0.25, 0.004), 'rgFlag_' + p.color, { noCollide: true });
      }
    },
    arrow: {
      cat: 'Flags',
      layer: 'flags',
      label: 'Arrow / chevron',
      desc: 'Points the way',
      params: {
        h: [1, 0.1, 3, 0.05, 'Height', 'm'],
        style: { v: 'arrow', opts: ['arrow', 'chevron'], label: 'Style' },
        color: { v: 'yellow', opts: COLORS, label: 'Colour' },
        autoFace: { v: 'yes', opts: ['yes', 'no'], label: 'Face the next gate' }
      },
      build(e, k, p) {
        k.bar(v3(0, 0, 0), v3(0, p.h - 0.15, 0), 0.008, 'rgFrame_grey');
        const m = 'rgFlag_' + p.color;
        if (p.style === 'chevron')
          for (const dx of [-0.12, 0.12]) {
            k.box(v3(dx - 0.05, p.h, 0.06), v3(0.012, 0.012, 0.09), m, { noCollide: true });
          }
        k.box(v3(0, p.h, 0.05), v3(0.025, 0.025, 0.14), m, { noCollide: true, glow: true });
        k.box(v3(0, p.h, -0.12), v3(0.07, 0.025, 0.04), m, { noCollide: true, glow: true });
      }
    },
    plaque: {
      cat: 'Flags',
      layer: 'flags',
      label: 'Number plaque',
      desc: 'A gate number on a stand',
      params: {
        n: [1, 1, 99, 1, 'Number', ''],
        h: [0.6, 0.1, 2.5, 0.05, 'Height', 'm'],
        color: { v: 'white', opts: COLORS, label: 'Colour' }
      },
      build(e, k, p) {
        k.bar(v3(0, 0, 0), v3(0, p.h, 0), 0.008, 'rgFrame_grey');
        k.box(v3(0, p.h + 0.09, 0), v3(0.1, 0.09, 0.004), 'rgFrame_black', { noCollide: true });
        k.label(v3(0, p.h + 0.09, -0.006), String(Math.round(p.n)), p.color);
      }
    },
    // furniture (parametric)
    table: FURN(
      'Table',
      'Four legs and a top: under it, over it',
      {
        w: [1.2, 0.4, 3, 0.05, 'Width', 'm'],
        d: [0.7, 0.3, 2, 0.05, 'Depth', 'm'],
        h: [0.75, 0.3, 1.2, 0.01, 'Height', 'm'],
        leg: [0.04, 0.02, 0.12, 0.005, 'Legs', 'm']
      },
      (e, k, p) => {
        k.box(v3(0, p.h - 0.02, 0), v3(p.w / 2, 0.02, p.d / 2), 'rgWood');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1])
            k.box(
              v3(sx * (p.w / 2 - p.leg), (p.h - 0.04) / 2, sz * (p.d / 2 - p.leg)),
              v3(p.leg / 2, (p.h - 0.04) / 2, p.leg / 2),
              'rgWood'
            );
      }
    ),
    chair: FURN(
      'Chair',
      'Seat, back and legs',
      {
        w: [0.45, 0.3, 0.8, 0.01, 'Width', 'm'],
        seat: [0.45, 0.3, 0.7, 0.01, 'Seat height', 'm'],
        h: [0.9, 0.6, 1.3, 0.01, 'Back height', 'm']
      },
      (e, k, p) => {
        const w = p.w / 2;
        k.box(v3(0, p.seat, 0), v3(w, 0.02, w), 'rgWood');
        k.box(v3(0, (p.seat + p.h) / 2, w - 0.02), v3(w, (p.h - p.seat) / 2, 0.02), 'rgWood');
        for (const sx of [-1, 1])
          for (const sz of [-1, 1]) k.box(v3(sx * (w - 0.02), p.seat / 2, sz * (w - 0.02)), v3(0.015, p.seat / 2, 0.015), 'rgWood');
      }
    ),
    sofa: FURN(
      'Sofa',
      'Seat, back and arms',
      { w: [2, 1, 3.5, 0.05, 'Width', 'm'], d: [0.9, 0.6, 1.4, 0.05, 'Depth', 'm'], h: [0.85, 0.6, 1.2, 0.01, 'Back height', 'm'] },
      (e, k, p) => {
        const w = p.w / 2,
          d = p.d / 2;
        k.box(v3(0, 0.22, 0), v3(w, 0.22, d), 'rgFabric');
        k.box(v3(0, p.h / 2, d - 0.1), v3(w, p.h / 2, 0.1), 'rgFabric');
        for (const s of [-1, 1]) k.box(v3(s * (w - 0.1), 0.32, 0), v3(0.1, 0.32, d), 'rgFabric');
      }
    ),
    bookshelf: FURN(
      'Bookshelf',
      'Shelves to fly past (or through, if they are open)',
      {
        w: [0.9, 0.4, 2.5, 0.05, 'Width', 'm'],
        d: [0.3, 0.2, 0.6, 0.01, 'Depth', 'm'],
        h: [1.8, 0.6, 2.6, 0.05, 'Height', 'm'],
        shelves: [5, 2, 8, 1, 'Shelves', '']
      },
      (e, k, p) => {
        const w = p.w / 2,
          d = p.d / 2;
        for (const s of [-1, 1]) k.box(v3(s * (w - 0.01), p.h / 2, 0), v3(0.01, p.h / 2, d), 'rgWood');
        k.box(v3(0, p.h / 2, d - 0.005), v3(w, p.h / 2, 0.005), 'rgWood');
        for (let i = 0; i <= p.shelves; i++) k.box(v3(0, 0.01 + (i * (p.h - 0.02)) / p.shelves, 0), v3(w, 0.01, d), 'rgWood');
      }
    ),
    lampPost: FURN(
      'Lamp post',
      'A floor lamp: a thin pole to turn round',
      { h: [1.6, 0.8, 3, 0.05, 'Height', 'm'], r: [0.02, 0.01, 0.08, 0.005, 'Pole', 'm'] },
      (e, k, p) => {
        k.box(v3(0, 0.015, 0), v3(0.16, 0.015, 0.16), 'rgFrame_black');
        k.bar(v3(0, 0, 0), v3(0, p.h, 0), p.r, 'rgFrame_grey');
        k.ball(v3(0, p.h + 0.08, 0), 0.14, 'rgLampShade', { glow: true });
        k.light(v3(0, p.h + 0.08, 0), 0xffe2b0, 6, 6);
      }
    ),
    hangingPlant: FURN(
      'Hanging plant',
      'Hangs from the ceiling (or a beam) on a cord',
      { drop: [0.8, 0.1, 2.5, 0.05, 'Cord', 'm'], size: [0.3, 0.15, 0.6, 0.01, 'Pot', 'm'] },
      (e, k, p) => {
        k.bar(v3(0, 0, 0), v3(0, -p.drop, 0), 0.004, 'rgFrame_grey', { noCollide: true });
        k.box(v3(0, -p.drop - p.size / 2, 0), v3(p.size / 2, p.size / 2, p.size / 2), 'rgPot');
        k.ball(v3(0, -p.drop + 0.05, 0), p.size * 0.7, 'rgLeaves');
      }
    ),
    ceilingBeam: FURN(
      'Ceiling beam',
      'Hangs from the ceiling: duck under it',
      { len: [3, 0.5, 12, 0.1, 'Length', 'm'], size: [0.2, 0.08, 0.5, 0.01, 'Depth', 'm'] },
      (e, k, p) => {
        k.box(v3(0, -p.size / 2, 0), v3(p.len / 2, p.size / 2, 0.1), 'rgWood');
      }
    ),
    doorFrame: FURN(
      'Door frame',
      'A doorway: turn it into a gate with a checkpoint inside',
      { w: [0.9, 0.5, 2, 0.05, 'Width', 'm'], h: [2.05, 1, 2.6, 0.05, 'Height', 'm'], t: [0.12, 0.05, 0.3, 0.01, 'Wall', 'm'] },
      (e, k, p) => {
        const x = p.w / 2 + 0.05;
        for (const s of [-1, 1]) k.box(v3(s * x, p.h / 2, 0), v3(0.05, p.h / 2, p.t / 2), 'rgWood');
        k.box(v3(0, p.h + 0.05, 0), v3(x + 0.05, 0.05, p.t / 2), 'rgWood');
      }
    ),
    windowSill: FURN(
      'Window sill',
      'A ledge on a wall',
      { w: [1.2, 0.4, 3, 0.05, 'Width', 'm'], h: [0.9, 0.3, 1.6, 0.01, 'Height', 'm'], depth: [0.25, 0.1, 0.5, 0.01, 'Depth', 'm'] },
      (e, k, p) => {
        k.box(v3(0, p.h, 0), v3(p.w / 2, 0.025, p.depth / 2), 'rgWhite');
      }
    ),
    // walls and boundaries
    wall: {
      cat: 'Walls',
      layer: 'walls',
      solid: true,
      label: 'Wall',
      desc: 'A straight wall',
      params: {
        len: [3, 0.3, 20, 0.1, 'Length', 'm'],
        h: [2.4, 0.3, 6, 0.05, 'Height', 'm'],
        t: [0.1, 0.03, 0.4, 0.01, 'Thickness', 'm'],
        mat: { v: 'drywall', opts: ['drywall', 'wood', 'glass', 'foam', 'concrete'], label: 'Material' }
      },
      surf: p => p.mat,
      build(e, k, p) {
        k.box(v3(0, p.h / 2, 0), v3(p.len / 2, p.h / 2, p.t / 2), 'rgWall_' + p.mat, { alpha: p.mat === 'glass' });
      }
    },
    halfWall: {
      cat: 'Walls',
      layer: 'walls',
      solid: true,
      label: 'Half wall',
      desc: 'Low wall: over it or round it',
      params: {
        len: [2, 0.3, 12, 0.1, 'Length', 'm'],
        h: [1, 0.2, 1.6, 0.05, 'Height', 'm'],
        t: [0.1, 0.03, 0.4, 0.01, 'Thickness', 'm'],
        mat: { v: 'wood', opts: ['drywall', 'wood', 'glass', 'foam', 'concrete'], label: 'Material' }
      },
      surf: p => p.mat,
      build(e, k, p) {
        k.box(v3(0, p.h / 2, 0), v3(p.len / 2, p.h / 2, p.t / 2), 'rgWall_' + p.mat, { alpha: p.mat === 'glass' });
      }
    },
    arch: {
      cat: 'Walls',
      layer: 'walls',
      solid: true,
      label: 'Arch',
      desc: 'A wall with an opening (counts as a gate if you want)',
      params: {
        len: [3, 1, 12, 0.1, 'Wall length', 'm'],
        h: [2.4, 1, 5, 0.05, 'Wall height', 'm'],
        ow: [1, 0.3, 4, 0.05, 'Opening width', 'm'],
        oh: [1.4, 0.3, 4, 0.05, 'Opening height', 'm'],
        t: [0.12, 0.04, 0.4, 0.01, 'Thickness', 'm'],
        mat: { v: 'drywall', opts: ['drywall', 'wood', 'foam', 'concrete'], label: 'Material' },
        asGate: { v: 'yes', opts: ['yes', 'no'], label: 'Opening is a gate' }
      },
      surf: p => p.mat,
      build(e, k, p) {
        const m = 'rgWall_' + p.mat,
          x0 = p.ow / 2,
          side = (p.len - p.ow) / 2;
        for (const s of [-1, 1]) if (side > 0.01) k.box(v3(s * (x0 + side / 2), p.h / 2, 0), v3(side / 2, p.h / 2, p.t / 2), m);
        if (p.h - p.oh > 0.01) k.box(v3(0, (p.h + p.oh) / 2, 0), v3(x0, (p.h - p.oh) / 2, p.t / 2), m);
        if (p.asGate === 'yes')
          k.gate({
            poly: [
              [-x0, 0.02],
              [-x0, p.oh],
              [x0, p.oh],
              [x0, 0.02]
            ],
            invisible: true
          });
      }
    },
    tunnel: {
      cat: 'Walls',
      layer: 'walls',
      solid: true,
      gateOpt: true,
      label: 'Tunnel',
      desc: 'A box tunnel to fly through',
      params: {
        len: [2, 0.4, 10, 0.1, 'Length', 'm'],
        w: [0.8, 0.3, 3, 0.05, 'Inside width', 'm'],
        h: [0.6, 0.3, 3, 0.05, 'Inside height', 'm'],
        mat: { v: 'wood', opts: ['drywall', 'wood', 'foam', 'concrete'], label: 'Material' },
        asGate: { v: 'yes', opts: ['yes', 'no'], label: 'Entrance is a gate' }
      },
      surf: p => p.mat,
      build(e, k, p) {
        const m = 'rgWall_' + p.mat,
          t = 0.03,
          L = p.len / 2;
        k.box(v3(0, p.h + t, 0), v3(p.w / 2 + 2 * t, t, L), m);
        for (const s of [-1, 1]) k.box(v3(s * (p.w / 2 + t), (p.h + t) / 2, 0), v3(t, (p.h + t) / 2, L), m);
        if (p.asGate === 'yes') {
          k.gate({
            poly: [
              [-p.w / 2, 0.02],
              [-p.w / 2, p.h],
              [p.w / 2, p.h],
              [p.w / 2, 0.02]
            ],
            invisible: true,
            zOff: L
          });
        }
      }
    },
    platform: {
      cat: 'Walls',
      layer: 'walls',
      solid: true,
      label: 'Platform / drop-off',
      desc: 'A raised deck: fly off its edge',
      params: {
        w: [2, 0.4, 10, 0.1, 'Width', 'm'],
        d: [1.5, 0.4, 10, 0.1, 'Depth', 'm'],
        h: [0.8, 0.1, 3, 0.05, 'Height', 'm'],
        mat: { v: 'wood', opts: ['drywall', 'wood', 'foam', 'concrete'], label: 'Material' }
      },
      surf: p => p.mat,
      build(e, k, p) {
        k.box(v3(0, p.h / 2, 0), v3(p.w / 2, p.h / 2, p.d / 2), 'rgWall_' + p.mat);
      }
    },
    // floors and elevation
    floor: {
      cat: 'Floors',
      layer: 'floor',
      solid: true,
      label: 'Floor patch',
      desc: 'Carpet (grippy), hardwood, tile (slippery) or a foam mat (soft)',
      params: {
        w: [3, 0.3, 30, 0.1, 'Width', 'm'],
        d: [3, 0.3, 30, 0.1, 'Depth', 'm'],
        type: { v: 'carpet', opts: ['carpet', 'hardwood', 'tile', 'mat'], label: 'Floor' }
      },
      surf: p => p.type,
      build(e, k, p) {
        k.box(v3(0, 0.003, 0), v3(p.w / 2, 0.003, p.d / 2), 'rgFloor_' + p.type);
      }
    },
    ramp: {
      cat: 'Floors',
      layer: 'floor',
      solid: true,
      label: 'Ramp',
      desc: 'A slope up to a height',
      params: { w: [1, 0.3, 6, 0.05, 'Width', 'm'], d: [2, 0.3, 8, 0.05, 'Length', 'm'], h: [0.5, 0.05, 2.5, 0.05, 'Rise', 'm'] },
      build(e, k, p) {
        const L = Math.hypot(p.d, p.h),
          a = Math.atan2(p.h, p.d);
        const P = k.P,
          c = P.W(v3(0, p.h / 2, 0)),
          H = v3((p.w / 2) * P.s, 0.02 * P.s, (L / 2) * P.s),
          b = S.makeBox(c, H, P.euler[1], P.euler[0] + a, P.euler[2]);
        b.eid = e.id;
        k._out.prims.push(b);
        k._out.vis.push({
          shape: 'box',
          c,
          h: H,
          mat: 'rgWood',
          euler: [P.euler[0] + a, P.euler[1], P.euler[2]],
          eid: e.id,
          layer: e.layer
        });
      }
    },
    // special elements
    fan: {
      cat: 'Special',
      layer: 'triggers',
      label: 'Fan zone',
      desc: 'A draft that pushes the whoop (a box fan, an AC vent)',
      params: {
        w: [1, 0.2, 6, 0.05, 'Width', 'm'],
        h: [1, 0.2, 4, 0.05, 'Height', 'm'],
        d: [2, 0.2, 8, 0.05, 'Reach', 'm'],
        push: [3, 0.5, 15, 0.5, 'Push', 'm/s²'],
        y0: [0.2, 0, 4, 0.05, 'Off the floor', 'm']
      },
      build(e, k, p) {
        k.field({ kind: 'push', c: v3(0, p.y0 + p.h / 2, -p.d / 2), h: v3(p.w / 2, p.h / 2, p.d / 2), dir: v3(0, 0, -1), accel: p.push });
        k.box(v3(0, p.y0 + p.h / 2, 0.05), v3(Math.min(p.w, p.h) / 2.4, Math.min(p.w, p.h) / 2.4, 0.05), 'rgFrame_grey');
      }
    },
    dark: {
      cat: 'Special',
      layer: 'triggers',
      label: 'Dark zone',
      desc: 'Lights out inside it (IR goggles optional)',
      params: {
        w: [2, 0.3, 20, 0.1, 'Width', 'm'],
        h: [2.4, 0.3, 8, 0.1, 'Height', 'm'],
        d: [2, 0.3, 20, 0.1, 'Depth', 'm'],
        ir: { v: 'no', opts: ['no', 'yes'], label: 'IR view inside' }
      },
      build(e, k, p) {
        k.field({ kind: 'dark', c: v3(0, p.h / 2, 0), h: v3(p.w / 2, p.h / 2, p.d / 2), ir: p.ir === 'yes' });
      }
    },
    boost: {
      cat: 'Special',
      layer: 'triggers',
      label: 'Battery-saver zone',
      desc: 'A little extra thrust and less sag while inside',
      params: {
        w: [1.5, 0.3, 10, 0.1, 'Width', 'm'],
        h: [1.5, 0.3, 6, 0.1, 'Height', 'm'],
        d: [1.5, 0.3, 10, 0.1, 'Depth', 'm'],
        gain: [1.15, 1.02, 1.4, 0.01, 'Thrust', 'x']
      },
      build(e, k, p) {
        k.field({ kind: 'boost', c: v3(0, p.h / 2, 0), h: v3(p.w / 2, p.h / 2, p.d / 2), gain: p.gain });
      }
    },
    // lighting
    lamp: {
      cat: 'Lighting',
      layer: 'lighting',
      label: 'Point light',
      desc: 'A light (real lights cost frame rate: a few are enough)',
      params: {
        color: { v: 'warm', opts: ['warm', 'white', 'red', 'cyan', 'purple', 'pink'], label: 'Colour' },
        power: [8, 1, 40, 1, 'Power', ''],
        range: [8, 2, 30, 1, 'Range', 'm']
      },
      build(e, k, p) {
        const C = { warm: 0xffd9a8, white: 0xffffff, red: 0xff3344, cyan: 0x33e6ff, purple: 0x9a55ff, pink: 0xff55cc }[p.color] || 0xffffff;
        k.ball(v3(0, 0, 0), 0.05, 'rgLampShade', { noCollide: true, glow: true });
        k.light(v3(0, 0, 0), C, p.power, p.range);
      }
    },
    neon: {
      cat: 'Lighting',
      layer: 'lighting',
      label: 'Neon strip',
      desc: 'A glowing strip (no collision)',
      params: { len: [1.5, 0.2, 10, 0.1, 'Length', 'm'], color: { v: 'pink', opts: COLORS, label: 'Colour' } },
      build(e, k, p) {
        k.bar(v3(-p.len / 2, 0, 0), v3(p.len / 2, 0, 0), 0.008, 'rgLed_' + p.color, { noCollide: true, glow: true });
      }
    }
  };
  for (const [k, c] of Object.entries(CATALOG)) c.type = k;
  for (const o of [SURF, PRESETS, CATALOG]) Object.setPrototypeOf(o, null); // track files are untrusted: 'constructor' is no element
  const CATS = ['Gates', 'RaceGOW PVC', 'Flags', 'Obstacles', 'Walls', 'Floors', 'Special', 'Lighting'];
  // the kit needs to reach its output for the odd hand-built piece (the ramp)
  const defaults = type => {
    const C = CATALOG[type],
      o = {};
    for (const [k, d] of Object.entries(C.params)) o[k] = Array.isArray(d) ? d[0] : d.v;
    return o;
  };
  function paramsOf(e) {
    const C = CATALOG[e.type],
      p = defaults(e.type);
    if (!C) return p;
    for (const [k, d] of Object.entries(C.params)) {
      const v = e.p && e.p[k];
      if (Array.isArray(d)) {
        if (typeof v === 'number' && isFinite(v)) p[k] = clamp(v, d[1], d[2]);
      } else if (d.opts.includes(v)) p[k] = v;
    }
    return p;
  }

  // ------------------------------------------------------------------ rooms (venues) to build in
  function room(name, X, Z, H, floorMat, wallMat, furnish) {
    const objs = [];
    let nid = 0;
    const O = (nm, kind, extra = {}) => {
      const o = { id: 'v' + nid++, name: nm, kind, prims: [], vis: [], ...extra };
      objs.push(o);
      return o;
    };
    const box = (o, c, h, mat, ry = 0, opts = {}) => {
      const b = S.makeBox(c, h, ry, 0, 0);
      if (!opts.noCollide) {
        b.surf = opts.surf || SURF[wallMat] || null;
        o.prims.push(b);
      }
      o.vis.push({ shape: 'box', c, h, mat, euler: [0, ry, 0], ...opts });
      return b;
    };
    const pipe = (o, a, b, r, mat, opts = {}) => {
      if (!opts.noCollide) o.prims.push(S.makeCapsule(a, b, r));
      o.vis.push({ shape: 'pipe', a, b, r, mat, ...opts });
    };
    const walls = O('Walls', 'wall'),
      t = 0.1;
    box(walls, v3(0, H / 2, -Z / 2 - t), v3(X / 2 + t * 2, H / 2, t), wallMat, 0, { wall: 'z-' });
    box(walls, v3(0, H / 2, Z / 2 + t), v3(X / 2 + t * 2, H / 2, t), wallMat, 0, { wall: 'z+' });
    box(walls, v3(-X / 2 - t, H / 2, 0), v3(t, H / 2, Z / 2), wallMat, 0, { wall: 'x-' });
    box(walls, v3(X / 2 + t, H / 2, 0), v3(t, H / 2, Z / 2), wallMat, 0, { wall: 'x+' });
    const ceil = O('Ceiling', 'building');
    box(ceil, v3(0, H + t, 0), v3(X / 2 + 0.2, t, Z / 2 + 0.2), 'ceiling', 0, { wall: 'ceiling' });
    if (furnish) furnish({ O, box, pipe, X, Z, H });
    const zones = [{ shape: 'zone', mat: floorMat, c: v3(0, 0.004, 0), h: v3(X / 2, 0, Z / 2) }];
    const prims = [];
    for (const o of objs)
      for (const pr of o.prims) {
        pr.owner = o.id;
        prims.push(pr);
      }
    return {
      name,
      indoor: true,
      objs,
      prims,
      zones,
      floorSurf: SURF[floorMat === 'hardwood' ? 'hardwood' : floorMat === 'rgFloor_carpet' ? 'carpet' : 'tile'] || null,
      size: { x: X, z: Z, h: H },
      ceiling: H,
      spawn: { pos: v3(0, 0.03, Z / 2 - 0.8), yaw: 0 },
      bounds: { x: [-X / 2, X / 2], z: [-Z / 2, Z / 2] },
      lights: [
        [-X / 4, H - 0.05, 0],
        [X / 4, H - 0.05, 0]
      ]
    };
  }
  // The Galleria, abandoned (owner, 2026-12-03: first "the interior of a 3 story 90's shopping mall, and racegow tracks take place in a big
  // atrium in the center", then "dial back the 90's theme … it's so hard to see the racegow gates against the signs … can we make it an
  // abandoned mall?", with a level brief: a dead mall's atrium, a dirty, partly collapsed skylight, a few working tubes and exit signs,
  // overturned planters, a dead fountain, dark open storefronts, bridges and escalator skeletons, dust in the light). x east, z south,
  // metres. Three storeys (floors at 0, 5 and 10 m, the roof at 15) round a central court open to a skylight: the atrium, x -12..12,
  // z -9..9, where tracks stand (centred on the origin like every room; its middle 9 x 9 m is kept clear). Galleries ring it on the upper
  // floors; shop rows north and south; two wings east and west to x ±48 with light wells, a crisscross of escalators at each end (1 -> 2
  // rising toward the wing's end, 2 -> 3 back toward the atrium beside it, landing on floor) and skylights. A pedestrian bridge crosses
  // the atrium on floor 3 at x 6; an old mobile hangs under the skylight; the dead fountain stands at x -8. Everything collides except
  // signs, tubes, displays, fronds, shards, banners and the dust in the light. Built once and kept (`MALL`).
  let MALL = null;
  function buildMall() {
    if (MALL) return MALL;
    const objs = [];
    let nid = 0,
      seed = 7349;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; // its own stream: the layout is the same every time
    const O = (nm, kind, extra = {}) => {
      const o = { id: 'v' + nid++, name: nm, kind, prims: [], vis: [], ...extra };
      objs.push(o);
      return o;
    };
    const box = (o, c, h, mat, opts = {}) => {
      const ry = opts.ry || 0,
        rx = opts.rx || 0,
        rz = opts.rz || 0;
      if (!opts.noCollide) {
        const b = S.makeBox(c, h, ry, rx, rz);
        b.surf = opts.surf || SURF.concrete;
        o.prims.push(b);
      }
      if (!opts.noDraw) o.vis.push({ shape: 'box', c, h, mat, euler: [rx, ry, rz], sign: !!opts.sign, glow: !!opts.glow });
    };
    const pipe = (o, a, b, r, mat, opts = {}) => {
      if (!opts.noCollide) {
        const p = S.makeCapsule(a, b, r);
        p.surf = SURF.concrete;
        o.prims.push(p);
      }
      o.vis.push({ shape: 'pipe', a, b, r, mat, glow: !!opts.glow });
    };
    // a rectangle [x0, x1, z0, z1] less axis-aligned holes: strips along x, each split along z
    const minus = (R, holes) => {
      const xs = [...new Set([R[0], R[1], ...holes.flatMap(h => [h[0], h[1]]).filter(x => x > R[0] && x < R[1])])].sort((a, b) => a - b),
        out = [];
      for (let i = 0; i + 1 < xs.length; i++) {
        const a = xs[i],
          b = xs[i + 1];
        let iv = [[R[2], R[3]]];
        for (const h of holes)
          if (h[0] <= a && h[1] >= b)
            iv = iv.flatMap(([z0, z1]) =>
              h[3] <= z0 || h[2] >= z1 ? [[z0, z1]] : [...(h[2] > z0 ? [[z0, h[2]]] : []), ...(h[3] < z1 ? [[h[3], z1]] : [])]
            );
        for (const [z0, z1] of iv) {
          const prev = out.find(r => r[1] === a && r[2] === z0 && r[3] === z1);
          if (prev) prev[1] = b;
          else out.push([a, b, z0, z1]);
        }
      }
      return out;
    };
    const FL = [0, 5, 10],
      ROOF = 15,
      SLAB = 0.35,
      CLEAR = 5 - SLAB;
    const BLOCKS = [
      [-16, 16, -22, 22],
      [16, 48, -16, 16],
      [-48, -16, -16, 16]
    ];
    const ATRIUM = [-12, 12, -9, 9],
      WELL2 = s => (s > 0 ? [20, 44, -3, 3] : [-44, -20, -3, 3]),
      WELL3 = s =>
        s > 0
          ? [
              [20, 30, -3, 3],
              [35.3, 44, -3, 3]
            ]
          : [
              [-30, -20, -3, 3],
              [-44, -35.3, -3, 3]
            ],
      BRIDGE = [4.8, 7.2]; // the atrium bridge on floor 3, along z
    const PAINT = ['mallFade0', 'mallFade1', 'mallFade2', 'mallFade3', 'mallFade4', 'mallFade5'];
    const SIGNS = 12;
    const sun = norm(v3(9, 60, 13)); // the same direction as the room's sun (E.sun): the dust in the light follows it

    // ---- the shell: outer walls (kind 'wall', so the editor can cut them away) and partition walls at x ±16
    const shell = O('Mall walls', 'wall');
    const wallZ = (z, x0, x1) => box(shell, v3((x0 + x1) / 2, ROOF / 2, z), v3((x1 - x0) / 2 + 0.15, ROOF / 2, 0.15), 'mallWall');
    const wallX = (x, z0, z1) => box(shell, v3(x, ROOF / 2, (z0 + z1) / 2), v3(0.15, ROOF / 2, (z1 - z0) / 2 + 0.15), 'mallWall');
    wallZ(-22.15, -16, 16);
    wallZ(22.15, -16, 16);
    for (const s of [-1, 1]) {
      wallZ(-16.15, s > 0 ? 16 : -48, s > 0 ? 48 : -16);
      wallZ(16.15, s > 0 ? 16 : -48, s > 0 ? 48 : -16);
      wallX(s * 48.15, -16, 16);
    }
    const inner = O('Shop walls', 'mall');
    for (const s of [-1, 1])
      for (const [z0, z1] of [
        [-22, -7],
        [7, 22]
      ])
        box(inner, v3(s * 16, ROOF / 2, (z0 + z1) / 2), v3(0.1, ROOF / 2, (z1 - z0) / 2), 'mallWall');

    // ---- floors 2 and 3, and the roof
    const floors = O('Upper floors', 'mall');
    const roof = O('Roof', 'building');
    for (const [li, Y] of [
      [1, 5],
      [2, 10]
    ]) {
      const holes = [ATRIUM, ...(li === 1 ? [WELL2(1), WELL2(-1)] : [...WELL3(1), ...WELL3(-1)])];
      for (const B of BLOCKS)
        for (const r of minus(B, holes)) {
          const c = v3((r[0] + r[1]) / 2, 0, (r[2] + r[3]) / 2),
            hx = (r[1] - r[0]) / 2,
            hz = (r[3] - r[2]) / 2;
          box(floors, v3(c.x, Y - SLAB / 2 - 0.01, c.z), v3(hx, SLAB / 2 - 0.01, hz), 'mallCeiling');
          box(floors, v3(c.x, Y - 0.01, c.z), v3(hx, 0.01, hz), 'mallTerrazzo');
        }
    }
    const skyHoles = [ATRIUM, WELL2(1), WELL2(-1)];
    for (const B of BLOCKS)
      for (const r of minus(B, skyHoles))
        box(roof, v3((r[0] + r[1]) / 2, ROOF + 0.2, (r[2] + r[3]) / 2), v3((r[1] - r[0]) / 2, 0.2, (r[3] - r[2]) / 2), 'mallCeiling');
    // skylights: grimy panes in a steel grid; over the atrium about a quarter of them have fallen in (light and dust come through), and a
    // lid you cannot see 1.5 m above stops you flying out into the sky
    const sky = O('Skylights', 'building');
    const frame = O('Skylight frames', 'mall');
    const dust = O('Light through the skylight', 'decor');
    const fallen = [];
    for (const H of skyHoles) {
      const step = 3,
        atr = H === ATRIUM;
      for (let x = H[0]; x < H[1] - 0.01; x += step)
        for (let z = H[2]; z < H[3] - 0.01; z += step) {
          const cx = x + step / 2,
            cz = z + step / 2,
            gone = atr && rnd() < 0.26 && !(Math.abs(cx) < 1.6 && Math.abs(cz) < 1.6); // not over the mobile's hook
          if (gone) {
            fallen.push([cx, cz]);
            const L = ROOF / sun.y,
              c = sub(v3(cx, ROOF, cz), mul(sun, L / 2)),
              sz = Math.sqrt(1 - sun.x * sun.x);
            box(dust, c, v3(1.25, L / 2, 1.25), 'mallShaft', {
              noCollide: true,
              sign: true,
              rz: Math.asin(-sun.x),
              rx: Math.atan2(sun.z / sz, sun.y / sz)
            });
          } else box(sky, v3(cx, ROOF + 0.05, cz), v3(step / 2, 0.05, step / 2), 'mallGlassDirty', { surf: SURF.glass });
        }
      for (let x = H[0]; x <= H[1] + 0.01; x += step)
        pipe(frame, v3(x, ROOF - 0.08, H[2]), v3(x, ROOF - 0.08, H[3]), 0.06, 'mallSteel', { noCollide: true });
      for (let z = H[2]; z <= H[3] + 0.01; z += step)
        pipe(frame, v3(H[0], ROOF - 0.08, z), v3(H[1], ROOF - 0.08, z), 0.06, 'mallSteel', { noCollide: true });
    }
    box(sky, v3(0, ROOF + 1.6, 0), v3(12, 0.1, 9), 'mallGlassDirty', { noDraw: true });

    // ---- the edges of the openings: the glass is gone; posts, a top rail and a mid rail remain (with a few gaps), a faded band under
    // the edge and the dead neon tube that ran along it
    const rails = O('Railings', 'mall');
    const edge = (Y, H, gaps = []) => {
      const [x0, x1, z0, z1] = H,
        o = 0.1,
        band = Y === 5 ? 'mallFade2' : 'mallFade0';
      const run = (axis, fixed, a, b, out) => {
        let segs = [[a, b]];
        for (const g of gaps)
          if (g.axis === axis && Math.abs(g.fixed - fixed) < 0.01)
            segs = segs.flatMap(([p, q]) =>
              g.b <= p || g.a >= q ? [[p, q]] : [...(g.a > p ? [[p, g.a]] : []), ...(g.b < q ? [[g.b, q]] : [])]
            );
        for (const [p, q] of segs) {
          if (q - p < 0.15) continue;
          const at = (u, y) => (axis === 'x' ? v3(u, y, fixed + out * o) : v3(fixed + out * o, y, u)),
            n = Math.max(1, Math.round((q - p) / 1.5));
          for (let i = 0; i <= n; i++) pipe(rails, at(p + ((q - p) * i) / n, Y), at(p + ((q - p) * i) / n, Y + 1.1), 0.03, 'mallSteel');
          if (rnd() < 0.12 && q - p > 4) {
            // a bent, broken stretch: the top rail sags to the floor half way along
            const m = p + (q - p) * (0.3 + rnd() * 0.4);
            pipe(rails, at(p, Y + 1.1), at(m, Y + 1.1), 0.035, 'mallSteel');
            pipe(rails, at(m, Y + 1.1), at(m + 1.2, Y + 0.1), 0.035, 'mallSteel');
            pipe(rails, at(m + 1.4, Y + 1.1), at(q, Y + 1.1), 0.035, 'mallSteel');
          } else pipe(rails, at(p, Y + 1.1), at(q, Y + 1.1), 0.035, 'mallSteel');
          pipe(rails, at(p, Y + 0.55), at(q, Y + 0.55), 0.02, 'mallSteel');
          for (let u = p + 0.75; u < q - 0.75; u += 1.5)
            if (rnd() < 0.15)
              box(rails, at(u, Y + 0.55), axis === 'x' ? v3(0.7, 0.5, 0.012) : v3(0.012, 0.5, 0.7), 'mallGlassOld', { surf: SURF.glass });
        }
        const m = (a + b) / 2,
          l = (b - a) / 2,
          at = (u, y, d) => (axis === 'x' ? v3(u, y, fixed - out * d) : v3(fixed - out * d, y, u));
        box(rails, at(m, Y - 0.2, 0.02), axis === 'x' ? v3(l, 0.2, 0.01) : v3(0.01, 0.2, l), band, { noCollide: true });
        pipe(rails, at(a, Y - 0.5, 0.06), at(b, Y - 0.5, 0.06), 0.025, 'mallTubeOld', { noCollide: true });
      };
      run('x', z0, x0 - o, x1 + o, -1);
      run('x', z1, x0 - o, x1 + o, 1);
      run('z', x0, z0, z1, -1);
      run('z', x1, z0, z1, 1);
    };
    const bridgeGaps = [
      { axis: 'x', fixed: -9, a: BRIDGE[0], b: BRIDGE[1] },
      { axis: 'x', fixed: 9, a: BRIDGE[0], b: BRIDGE[1] }
    ];
    edge(5, ATRIUM);
    edge(10, ATRIUM, bridgeGaps);
    for (const s of [-1, 1]) {
      const end2 = s > 0 ? 44 : -44,
        end3 = s > 0 ? 35.3 : -35.3;
      edge(5, WELL2(s), [
        { axis: 'z', fixed: end2, a: -1.9, b: -0.5 },
        { axis: 'z', fixed: end2, a: 0.5, b: 1.9 }
      ]);
      edge(10, WELL3(s)[0]);
      edge(10, WELL3(s)[1], [{ axis: 'z', fixed: end3, a: 0.5, b: 1.9 }]);
    }

    // ---- the atrium bridge (floor 3, x 4.8..7.2): a deck with rails, ends resting on the galleries
    const bridge = O('Atrium Bridge', 'mall');
    box(bridge, v3((BRIDGE[0] + BRIDGE[1]) / 2, 10 - SLAB / 2, 0), v3((BRIDGE[1] - BRIDGE[0]) / 2, SLAB / 2, 9.3), 'mallCeiling');
    box(bridge, v3((BRIDGE[0] + BRIDGE[1]) / 2, 10.01, 0), v3((BRIDGE[1] - BRIDGE[0]) / 2, 0.01, 9.3), 'mallTerrazzo', { noCollide: true });
    for (const x of [BRIDGE[0] + 0.06, BRIDGE[1] - 0.06]) {
      for (let z = -9; z <= 9.01; z += 1.5) pipe(bridge, v3(x, 10, z), v3(x, 11.1, z), 0.03, 'mallSteel');
      pipe(bridge, v3(x, 11.1, -9.2), v3(x, 11.1, 9.2), 0.035, 'mallSteel');
      pipe(bridge, v3(x, 10.55, -9.2), v3(x, 10.55, 9.2), 0.02, 'mallSteel');
    }

    // ---- columns round the atrium and the wells (stained)
    const cols = O('Columns', 'pillar');
    const colAt = (x, z) => pipe(cols, v3(x, 0, z), v3(x, ROOF, z), 0.3, 'mallColumn');
    for (const x of [-12.6, -4, 4, 12.6]) for (const z of [-9.6, 9.6]) colAt(x, z);
    for (const x of [-12.6, 12.6]) colAt(x, 0);
    for (const s of [-1, 1]) for (const x of [19.4, 44.6]) for (const z of [-3.6, 3.6]) colAt(s * x, z);

    // ---- escalators, stopped years ago: rusted, the glass sides gone, the rubber handrails still on
    const esc = O('Escalators', 'mall');
    const escalator = (xLow, xHigh, yLow, z) => {
      const dx = xHigh - xLow,
        L = Math.hypot(dx, 5),
        th = Math.atan2(5, Math.abs(dx)) * Math.sign(dx),
        n = v3(-Math.sin(th), Math.cos(th), 0),
        mid = v3((xLow + xHigh) / 2, yLow + 2.5, z);
      box(esc, add(mid, mul(n, -0.25)), v3(L / 2 + 0.3, 0.25, 0.6), 'mallEscalator', { rz: th });
      for (const sd of [-1, 1]) {
        const a = add(v3(xLow, yLow, z + sd * 0.62), mul(n, 0.95)),
          b = add(v3(xHigh, yLow + 5, z + sd * 0.62), mul(n, 0.95));
        pipe(esc, a, b, 0.035, 'mallRubber');
        for (let i = 1; i < 6; i++) {
          const t = i / 6,
            q = add(v3(xLow + dx * t, yLow + 5 * t, z + sd * 0.62), mul(n, 0.0));
          pipe(esc, q, add(q, mul(n, 0.95)), 0.025, 'mallRust');
        }
        box(esc, add(add(mid, mul(n, -0.25)), v3(0, 0, sd * 0.66)), v3(L / 2 + 0.3, 0.45, 0.04), 'mallRust', { rz: th, noCollide: true });
      }
    };
    for (const s of [-1, 1]) {
      escalator(s * 35.3, s * 44, 0, -1.2);
      escalator(s * 44, s * 35.3, 5, 1.2);
    }

    // ---- shops: open, dark fronts (the glass is gone, a mullion either side of the old door), faded fascias and signs (some fallen,
    // some hanging by one end), shutters half or all the way down on some, a display wall gone grey, counters, tipped tables, fallen
    // ceiling tiles; on floor 1's north row the walls between shops have been broken through (x ±8)
    const shops = O('Shops', 'mall');
    let shopN = 0;
    const row = (x0, x1, n, zF, zB, tag) => {
      const nz = Math.sign(zF - zB),
        w = (x1 - x0) / n;
      for (const Y of FL)
        for (let k = 0; k < n; k++) {
          const xa = x0 + k * w,
            xb = xa + w,
            mid = (xa + xb) / 2,
            paint = PAINT[shopN % PAINT.length],
            sign = 'mallSign' + ((shopN * 5 + (Y / 5) * 3) % SIGNS),
            zm = (zF + zB) / 2,
            keepOpen = tag === 'n' && Y === 0; // the Atrium Circuit runs through these
          shopN++;
          if (k > 0) {
            const hole = keepOpen && Math.abs(xa) === 8;
            if (hole) {
              // broken through: an opening 2.4 m wide and 2.6 m tall, 2.5 m in from the front
              const zh = zF - nz * 2.5,
                a0 = zh - 1.2,
                a1 = zh + 1.2,
                parts = [
                  [Math.min(zF, a0, a1), Math.min(a0, a1)],
                  [Math.max(a0, a1), Math.max(zB, zF)]
                ];
              for (const [p, q] of parts)
                if (q - p > 0.05) box(shops, v3(xa, Y + CLEAR / 2, (p + q) / 2), v3(0.08, CLEAR / 2, (q - p) / 2), 'mallWall');
              box(shops, v3(xa, Y + 2.6 + (CLEAR - 2.6) / 2, zh), v3(0.08, (CLEAR - 2.6) / 2, 1.2), 'mallWall');
              for (let i = 0; i < 4; i++)
                box(shops, v3(xa + (rnd() - 0.5) * 1.4, Y + 0.08, zh + (rnd() - 0.5) * 2), v3(0.25, 0.08, 0.18), 'mallDebris', {
                  ry: rnd() * 3
                });
            } else box(shops, v3(xa, Y + CLEAR / 2, zm), v3(0.08, CLEAR / 2, Math.abs(zF - zB) / 2), 'mallWall');
          }
          for (const x of [xa + 0.06, mid - 1.1, mid + 1.1, xb - 0.06])
            pipe(shops, v3(x, Y, zF), v3(x, Y + 3.2, zF), 0.04, 'mallMetalDull');
          box(shops, v3(mid, Y + 3.2 + (CLEAR - 3.2) / 2, zF), v3(w / 2, (CLEAR - 3.2) / 2, 0.12), paint);
          const sr = rnd();
          if (sr > 0.22)
            box(shops, v3(mid, Y + 3.92, zF + nz * 0.16), v3(Math.min(3, w / 2 - 0.7), 0.42, 0.03), sign, {
              noCollide: true,
              sign: true,
              ry: nz > 0 ? 0 : Math.PI,
              rz: sr > 0.86 ? (rnd() < 0.5 ? -1 : 1) * 0.22 : 0
            });
          else if (Y === 0)
            box(shops, v3(mid + 1, 0.05, zF + nz * 0.9), v3(1.6, 0.03, 0.4), sign, { sign: true, rx: -Math.PI / 2, ry: rnd() });
          // shutters: a few all the way down, more stopped part way (fly under them)
          const sh = keepOpen ? 1 : rnd();
          if (sh < 0.12) box(shops, v3(mid, Y + 1.6, zF - nz * 0.06), v3(w / 2 - 0.08, 1.6, 0.03), 'mallShutter');
          else if (sh < 0.3) box(shops, v3(mid, Y + 2.6, zF - nz * 0.06), v3(w / 2 - 0.08, 0.6, 0.03), 'mallShutter');
          box(shops, v3(mid, Y + 1.9, zB + nz * 0.05), v3(w / 2 - 0.4, 1.3, 0.01), 'mallDark', { noCollide: true });
          box(shops, v3(mid, Y + 0.5, zB + nz * 2.2), v3(1.3, 0.5, 0.35), paint);
          for (const sx of [-2.2, 2.2]) {
            const tip = rnd() < 0.4;
            box(shops, v3(mid + sx, Y + (tip ? 0.6 : 0.4), zm + nz * 0.6), v3(0.6, tip ? 0.6 : 0.4, tip ? 0.4 : 0.6), 'mallTable', {
              rz: tip ? 0.1 : 0,
              ry: rnd() * 0.6
            });
          }
          if (rnd() < 0.5)
            for (let i = 0; i < 3; i++)
              box(shops, v3(mid + (rnd() - 0.5) * (w - 2), Y + 0.03, zm + (rnd() - 0.5) * 4), v3(0.3, 0.012, 0.3), 'mallCeilTile', {
                noCollide: true,
                ry: rnd() * 3,
                rx: (rnd() - 0.5) * 0.3
              });
          box(shops, v3(mid, Y + CLEAR - 0.03, zm), v3(0.6, 0.02, 0.3), 'mallTubeDead', { noCollide: true });
        }
    };
    row(-16, 16, 4, -13, -22, 'n');
    row(-16, 16, 4, 13, 22, 's');
    for (const s of [-1, 1]) {
      const a = s > 0 ? 16 : -48,
        b = s > 0 ? 48 : -16;
      row(a, b, 4, -7, -16, 'w');
      row(a, b, 4, 7, 16, 'w');
    }

    // ---- ceiling tubes along the galleries and the wings: most dead, a few still on, a few flickering; exit signs and emergency lamps
    const lamps = O('Ceiling lights', 'mall');
    const tube = (x, y, z) => {
      const r = rnd();
      box(lamps, v3(x, y, z), v3(0.6, 0.02, 0.15), r < 0.1 ? 'mallTubeLit' : r < 0.16 ? 'mallTubeFlicker' : 'mallTubeDead', {
        noCollide: true,
        glow: r < 0.16
      });
    };
    for (const Y of FL) {
      const top = Y + CLEAR - 0.03;
      for (const s of [-1, 1]) {
        for (let x = 19; x <= 46; x += 5) for (const z of [-5, 5]) tube(s * x, top, z);
        if (Y < 10) for (const z of [-11, 11]) for (let x = -14; x <= 14; x += 4) tube(x, top, z);
      }
    }
    const exits = O('Exit signs', 'decor');
    for (const Y of FL)
      for (const s of [-1, 1]) {
        box(exits, v3(s * 47.9, Y + 3.6, 5.5), v3(0.02, 0.14, 0.38), 'mallExit', {
          noCollide: true,
          sign: true,
          glow: true,
          ry: (-s * Math.PI) / 2
        });
        box(exits, v3(s * 15.85, Y + 3.6, 11), v3(0.02, 0.14, 0.38), 'mallExit', {
          noCollide: true,
          sign: true,
          glow: true,
          ry: (s * Math.PI) / 2
        });
        box(exits, v3(s * 47.9, Y + 3.2, -5.5), v3(0.02, 0.08, 0.16), 'mallEmergency', { noCollide: true, glow: true });
      }

    // ---- the atrium: the elevator's steel frame (glass gone, the car stuck between floors 2 and 3), dead palms (one planter tipped),
    // rusted benches, the dead fountain, an old mobile under the skylight, faded banners, fallen glass and frame under the collapse
    const lift = O('Elevator frame', 'mall');
    const LX = -10.8,
      LZ = -7.8;
    for (const [dx, dz] of [
      [-0.8, -0.8],
      [0.8, -0.8],
      [-0.8, 0.8],
      [0.8, 0.8]
    ])
      pipe(lift, v3(LX + dx, 0, LZ + dz), v3(LX + dx, ROOF, LZ + dz), 0.05, 'mallSteel');
    box(lift, v3(LX, 7.3, LZ), v3(0.62, 1.2, 0.62), 'mallMetalDull', { rz: 0.04 });
    pipe(lift, v3(LX, 8.5, LZ), v3(LX, ROOF, LZ), 0.015, 'mallSteel', { noCollide: true });
    for (const Y of [0.05, 5, 10, ROOF - 0.05])
      for (const dz of [-0.8, 0.8]) pipe(lift, v3(LX - 0.8, Y, LZ + dz), v3(LX + 0.8, Y, LZ + dz), 0.04, 'mallSteel', { noCollide: true });
    const palm = (x, z, tipped) => {
      const o = O('Dead palm', 'tree');
      if (tipped) {
        box(o, v3(x, 0.8, z), v3(0.8, 0.35, 0.8), 'mallPlanter', { rx: Math.PI / 2 - 0.2 });
        box(o, v3(x, 0.04, z + 1.2), v3(0.9, 0.04, 0.7), 'mallSoil', { noCollide: true, ry: 0.3 });
        pipe(o, v3(x, 0.9, z + 0.5), v3(x + 0.4, 0.4, z + 4.4), 0.12, 'mallPalm');
        return;
      }
      box(o, v3(x, 0.35, z), v3(0.8, 0.35, 0.8), 'mallPlanter');
      const top = v3(x + 0.25, 5.0, z - 0.2);
      pipe(o, v3(x, 0.7, z), top, 0.12, 'mallPalm');
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + rnd();
        box(o, add(top, v3(Math.cos(a) * 0.8, -0.6, Math.sin(a) * 0.8)), v3(0.9, 0.02, 0.16), 'mallFrondDead', {
          noCollide: true,
          ry: -a,
          rz: -1.05
        });
      }
    };
    palm(10.8, 7.8);
    palm(10.8, -7.8, true);
    palm(-10.8, 7.8);
    const benches = O('Benches', 'furniture');
    for (const [x, z, t] of [
      [-5.5, -8.2, 0],
      [5.5, -8.2, 0],
      [-5.5, 8.2, 1],
      [5.5, 8.2, 0]
    ])
      box(benches, v3(x, t ? 0.32 : 0.22, z), v3(1.0, t ? 0.3 : 0.22, t ? 0.22 : 0.3), 'mallBench', { rz: t ? 0.08 : 0, ry: t ? 0.4 : 0 });
    // the dead fountain (x -8): a low wall round a dry basin, the column and its empty bowl
    const fount = O('Dead fountain', 'mall');
    const FX = -8,
      FR = 2.2;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      box(fount, v3(FX + Math.cos(a) * FR, 0.25, Math.sin(a) * FR), v3(0.18, 0.25, ((Math.PI * FR) / 16) * 1.06), 'mallFountain', {
        ry: -a
      });
    }
    box(fount, v3(FX, 0.02, 0), v3(FR * 0.92, 0.015, FR * 0.92), 'mallFountainTile', { noCollide: true, ry: Math.PI / 8 });
    pipe(fount, v3(FX, 0, 0), v3(FX, 1.2, 0), 0.3, 'mallFountain');
    for (const ry of [0, Math.PI / 4]) box(fount, v3(FX, 1.26, 0), v3(0.64, 0.06, 0.64), 'mallFountain', { ry }); // the bowl: an octagon
    for (let i = 0; i < 5; i++)
      box(fount, v3(FX + (rnd() - 0.5) * 2.4, 0.06, (rnd() - 0.5) * 2.4), v3(0.12 + rnd() * 0.1, 0.05, 0.1), 'mallDebris', {
        noCollide: true,
        ry: rnd() * 3
      });
    // the mobile: an old decorative piece hanging from the skylight's middle: a big ring and two smaller ones knocked askew
    const mob = O('Skylight mobile', 'mall');
    pipe(mob, v3(0, ROOF - 0.1, 0), v3(0, 13.9, 0), 0.02, 'mallSteel');
    const ring = (cx, cy, cz, R, tilt) => {
      const n = 14;
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2,
          a1 = ((i + 1) / n) * Math.PI * 2,
          p = a => v3(cx + Math.cos(a) * R, cy + Math.sin(a) * R * Math.sin(tilt), cz + Math.sin(a) * R * Math.cos(tilt));
        pipe(mob, p(a0), p(a1), 0.04, 'mallMetalDull');
      }
    };
    ring(0, 13.9, 0, 1.3, 0);
    pipe(mob, v3(1.3, 13.9, 0), v3(1.3, 13.0, 0), 0.012, 'mallSteel', { noCollide: true });
    ring(1.3, 12.6, 0, 0.45, 0.5);
    pipe(mob, v3(-1.3, 13.9, 0), v3(-1.3, 12.7, 0), 0.012, 'mallSteel', { noCollide: true });
    ring(-1.3, 12.2, 0, 0.55, 1.1);
    const banners = O('Banners', 'decor');
    for (const s of [-1, 1])
      box(banners, v3(s * 11.3, 12, 0), v3(0.9, 2.8, 0.02), 'mallBanner' + (s > 0 ? 0 : 1), {
        noCollide: true,
        sign: true,
        ry: s > 0 ? -Math.PI / 2 : Math.PI / 2,
        rz: s > 0 ? 0.12 : 0
      });
    // what fell with the skylight: panes and a frame member, only round the atrium's edge (the middle stays clear for tracks)
    const rubble = O('Fallen skylight', 'mall');
    for (const [cx, cz] of fallen) {
      if (Math.abs(cx) < 6 && Math.abs(cz) < 6) continue;
      for (let i = 0; i < 4; i++)
        box(
          rubble,
          v3(cx + (rnd() - 0.5) * 2.4, 0.02, cz + (rnd() - 0.5) * 2.4),
          v3(0.3 + rnd() * 0.4, 0.008, 0.2 + rnd() * 0.3),
          'mallGlassOld',
          {
            noCollide: true,
            ry: rnd() * 3
          }
        );
      if (rnd() < 0.5) box(rubble, v3(cx, 0.6, cz), v3(1.4, 0.05, 0.05), 'mallSteel', { rz: 0.45, ry: rnd() * 3 });
    }

    // ---- the wings: food court tables (some knocked over), chairs, kiosks under dust sheets, the anchor stores boarded up
    const food = O('Food court', 'furniture');
    for (const x of [-23, -27, -31])
      for (const z of [-4.5, 0, 4.5]) {
        if (rnd() < 0.3) {
          box(food, v3(x, 0.4, z), v3(0.39, 0.4, 0.02), 'mallTable', { ry: rnd() * 3, rx: 0.15 });
          continue;
        }
        pipe(food, v3(x, 0, z), v3(x, 0.73, z), 0.05, 'mallMetalDull');
        for (const ry of [0, Math.PI / 4]) box(food, v3(x, 0.75, z), v3(0.39, 0.02, 0.39), 'mallTable', { ry });
        for (let i = 0; i < 2; i++)
          box(food, v3(x + (rnd() - 0.5) * 2, 0.22, z + (rnd() < 0.5 ? -1 : 1) * 0.9), v3(0.22, 0.22, 0.22), 'mallFade' + i * 2, {
            ry: rnd() * 3,
            rz: rnd() < 0.3 ? 1.3 : 0
          });
      }
    box(food, v3(-20.05, 4.1, 0), v3(2.6, 0.4, 0.03), 'mallSignFood', { noCollide: true, sign: true, ry: -Math.PI / 2, rz: 0.06 });
    const carts = O('Kiosks', 'furniture');
    for (const x of [25, 31]) {
      box(carts, v3(x, 0.55, 0), v3(1.05, 0.55, 0.65), 'mallSheet');
      for (const dx of [-0.95, 0.95]) pipe(carts, v3(x + dx, 1.0, 0), v3(x + dx, 2.18, 0), 0.03, 'mallMetalDull');
      box(carts, v3(x, 2.2, 0), v3(1.1, 0.04, 0.7), 'mallFade3', { rz: 0.05 });
    }
    const anchors = O('Anchor stores', 'decor');
    for (const s of [-1, 1]) {
      const x = s * 47.98,
        ry = s > 0 ? -Math.PI / 2 : Math.PI / 2;
      for (let i = 0; i < 5; i++)
        box(anchors, v3(x - s * 0.02, 0.4 + i * 0.66, (rnd() - 0.5) * 0.4), v3(4.6, 0.3, 0.02), 'mallPlywood', {
          noCollide: true,
          ry,
          rz: (rnd() - 0.5) * 0.06
        });
      box(anchors, v3(x - s * 0.02, 13.2, 0), v3(5, 0.9, 0.02), s > 0 ? 'mallSignAnchorE' : 'mallSignAnchorW', {
        noCollide: true,
        sign: true,
        ry
      });
    }

    const prims = [];
    for (const o of objs)
      for (const pr of o.prims) {
        pr.owner = o.id;
        prims.push(pr);
      }
    MALL = {
      name: 'The Galleria',
      indoor: true,
      objs,
      prims,
      zones: [
        { shape: 'zone', mat: 'mallTerrazzo', c: v3(0, 0.004, 0), h: v3(48, 0, 22) },
        { shape: 'zone', mat: 'mallMedallion', c: v3(0, 0.006, 0), h: v3(8, 0, 8), once: true }
      ],
      floorSurf: SURF.tile,
      size: { x: 96, z: 44, h: ROOF },
      ceiling: ROOF,
      trackArea: { x: 24, z: 18 },
      spawn: { pos: v3(0, 0.03, 7), yaw: 0 },
      bounds: { x: [-48, 48], z: [-22, 22] },
      merge: true,
      shellShadow: true,
      sun: [9, 60, 13],
      sunPower: 2.6,
      sky: 0xb7c0c6,
      hemi: [0xb9c2cc, 1.0],
      hemiGround: 0x5b554c,
      fog: [0x5f5f5a, 25, 120],
      ambient: 'deadmall',
      lights: [
        [0, 12.5, 0, { panel: false, k: 0.6 }],
        [-32, 4.3, 0, { panel: false, k: 0.8 }],
        [32, 4.3, 0, { panel: false, k: 0.8 }],
        [0, 3.8, -11.5, { panel: false, k: 0.6 }]
      ]
    };
    return MALL;
  }
  const ROOMS = {
    __proto__: null,
    mall: {
      label: 'The Galleria (mall atrium)',
      desc: 'A three-storey 90s shopping mall: tracks stand in the atrium, 24 x 18 m and 15 m up to the skylight',
      build: buildMall
    },
    livingroom: {
      label: 'Living room',
      desc: '7.2 x 5.4 m, 2.5 m ceiling: couch, coffee table, TV, bookshelf',
      build: () =>
        room('Living room', 7.2, 5.4, 2.5, 'hardwood', 'drywall', ({ O, box, X, Z }) => {
          const couch = O('Couch', 'furniture');
          box(couch, v3(-1.2, 0.22, -Z / 2 + 0.5), v3(1.1, 0.22, 0.45), 'fabric');
          box(couch, v3(-1.2, 0.6, -Z / 2 + 0.12), v3(1.1, 0.4, 0.1), 'fabric');
          const table = O('Coffee table', 'furniture');
          box(table, v3(-1.2, 0.42, -Z / 2 + 1.55), v3(0.55, 0.03, 0.3), 'darkwood');
          for (const [dx, dz] of [
            [-0.5, -0.25],
            [0.5, -0.25],
            [-0.5, 0.25],
            [0.5, 0.25]
          ])
            box(table, v3(-1.2 + dx, 0.2, -Z / 2 + 1.55 + dz), v3(0.025, 0.2, 0.025), 'darkwood');
          const tv = O('TV stand', 'furniture');
          box(tv, v3(2.2, 0.25, -Z / 2 + 0.25), v3(0.8, 0.25, 0.22), 'darkwood');
          box(tv, v3(2.2, 0.92, -Z / 2 + 0.2), v3(0.6, 0.36, 0.03), 'tv');
          const shelf = O('Bookshelf', 'furniture');
          box(shelf, v3(X / 2 - 0.2, 0.95, 1.2), v3(0.18, 0.95, 0.45), 'darkwood');
          const rug = O('Rug', 'decor');
          box(rug, v3(-0.6, 0.008, 0.2), v3(1.6, 0.006, 1.1), 'rug', 0, { noCollide: true });
        })
    },
    garage: {
      label: 'Garage',
      desc: '9 x 7 m, 3 m ceiling: workbench, shelving, a tool chest',
      build: () =>
        room('Garage', 9, 7, 3.0, 'garageFloor', 'cinder', ({ O, box, pipe, X, Z }) => {
          const bench = O('Workbench', 'furniture');
          box(bench, v3(-1.5, 0.92, -Z / 2 + 0.38), v3(1.2, 0.04, 0.35), 'plywood');
          for (const dx of [-1.1, 1.1])
            for (const dz of [-0.3, 0.3]) box(bench, v3(-1.5 + dx, 0.45, -Z / 2 + 0.38 + dz), v3(0.04, 0.45, 0.04), 'plywood');
          const shelf = O('Shelving', 'furniture');
          for (const y of [0.35, 0.9, 1.45, 2.0]) box(shelf, v3(X / 2 - 0.3, y, -1.5), v3(0.28, 0.02, 0.9), 'metal');
          for (const dz of [-0.88, 0.88])
            for (const dx of [-0.26, 0.26])
              pipe(shelf, v3(X / 2 - 0.3 + dx, 0, -1.5 + dz), v3(X / 2 - 0.3 + dx, 2.05, -1.5 + dz), 0.018, 'metal');
          const chest = O('Tool chest', 'furniture');
          box(chest, v3(-X / 2 + 0.35, 0.5, 1.5), v3(0.3, 0.5, 0.5), 'binRed');
        })
    },
    office: {
      label: 'Office',
      desc: '12 x 8 m, 2.7 m ceiling: desks in rows, fluorescent panels',
      build: () =>
        room('Office', 12, 8, 2.7, 'garageFloor', 'drywall', ({ O, box, X, Z }) => {
          const desks = O('Desks', 'furniture');
          for (const x of [-3.5, 0, 3.5])
            for (const z of [-1.8, 1.8]) {
              box(desks, v3(x, 0.74, z), v3(0.8, 0.02, 0.4), 'plywood');
              for (const sx of [-1, 1]) box(desks, v3(x + sx * 0.75, 0.36, z), v3(0.03, 0.36, 0.38), 'metal');
            }
        })
    },
    hall: {
      label: 'Hall',
      desc: '24 x 16 m, 7 m ceiling, pillars and pallet racks',
      build: () =>
        room('Hall', 24, 16, 7, 'garageFloor', 'cinder', ({ O, box, pipe, Z }) => {
          const pil = O('Pillars', 'pillar');
          for (const x of [-6, 6]) for (const z of [-3.5, 3.5]) box(pil, v3(x, 3.5, z), v3(0.2, 3.5, 0.2), 'concrete');
          const rack = O('Pallet racks', 'furniture');
          for (let i = 0; i < 4; i++) {
            const x = -9 + i * 6;
            for (const y of [1.2, 2.6]) box(rack, v3(x, y, -Z / 2 + 0.6), v3(2.6, 0.05, 0.5), 'rackOrange');
            for (const dx of [-2.6, 2.6])
              for (const dz of [-0.5, 0.5])
                pipe(rack, v3(x + dx, 0, -Z / 2 + 0.6 + dz), v3(x + dx, 3.2, -Z / 2 + 0.6 + dz), 0.04, 'rackBlue');
          }
        })
    },
    gym: {
      label: 'Clappy Gym',
      desc: 'Hardwood race court',
      build: () => room('Clappy Gym',23.16,29.5,7.25,'hardwood','drywall',null)
    },
    empty: {
      label: 'Empty volume',
      desc: 'Bare walls, floor and ceiling: set the size',
      sized: true,
      build: (sz = {}) =>
        room(
          'Empty volume',
          clamp(num(sz.x, 10), 3, 60),
          clamp(num(sz.z, 8), 3, 60),
          clamp(num(sz.h, 3), 2, 20),
          'hardwood',
          'drywall',
          null
        )
    }
  };

  // ------------------------------------------------------------------ tracks
  const stepId = st => String(st).replace(/!$/, '');
  const uid = (p = 'e') => p + Date.now().toString(36).slice(-5) + Math.random().toString(36).slice(2, 6);
  const roomArea = R => R.trackArea || R.size; // where tracks stand: a mall's atrium, a room's whole floor
  function newTrack(opts = {}) {
    const preset = 'racegow',
      venue =
        opts.venue && opts.venue.kind === 'map'
          ? { kind: 'map', map: String(opts.venue.map || 'moose') }
          : {
              kind: 'room',
              room: ROOMS[opts.venue && opts.venue.room] ? opts.venue.room : 'mall',
              size: opts.venue && opts.venue.size
            };
    const t = {
      format: 'pro-whooper-track/2',
      id: uid('t'),
      name: String(opts.name || 'New track').slice(0, 40),
      by: String(opts.by || '').slice(0, 24),
      tags: [],
      preset,
      section: U,
      venue,
      lighting: 'default',
      laps: 3,
      route: [],
      elements: [],
      created: new Date().toISOString()
    };
    t.elements.push(
      newElement(
        'start',
        venue.kind === 'room' ? { x: 0, y: 0, z: roomArea(ROOMS[venue.room].build(venue.size)).z / 2 - 1.4 } : { x: 0, y: 0, z: 0 }
      )
    );
    return t;
  }
  function newElement(type, at = {}, p = {}) {
    const C = CATALOG[type];
    if (!C) throw new Error('no such element: ' + type);
    return {
      id: uid(),
      type,
      x: num(at.x),
      y: num(at.y),
      z: num(at.z),
      ry: num(at.ry),
      rx: num(at.rx),
      rz: num(at.rz),
      s: 1,
      p: { ...defaults(type), ...p },
      layer: C.layer
    };
  }
  // anything that looks like a track: keep known fields only, clamp numbers, drop unknown element types (untrusted input)
  function cleanTrack(t) {
    if (!t || typeof t !== 'object') throw new Error('not a track');
    if (t.format === 'pro-whooper-track/1') return convertV1(t);
    if (t.format !== 'pro-whooper-track/2' || !Array.isArray(t.elements)) throw new Error('not a track');
    const name = x =>
      String(x || '')
        .replace(/[^\w .,'!&()+\-]/g, '')
        .slice(0, 40);
    const venue =
      t.venue && t.venue.kind === 'map' && /^[a-z0-9-]{1,24}$/.test(String(t.venue.map))
        ? { kind: 'map', map: t.venue.map }
        : {
            kind: 'room',
            room: ROOMS[t.venue && t.venue.room] ? t.venue.room : 'livingroom',
            ...(t.venue && t.venue.size
              ? {
                  size: {
                    x: clamp(num(t.venue.size.x, 10), 3, 60),
                    z: clamp(num(t.venue.size.z, 8), 3, 60),
                    h: clamp(num(t.venue.size.h, 3), 2, 20)
                  }
                }
              : {})
          };
    const els = t.elements
      .filter(e => e && CATALOG[e.type])
      .slice(0, 600)
      .map(e => {
        const p = paramsOf(e),
          C = CATALOG[e.type];
        const o = {
          id:
            String(e.id || uid())
              .replace(/[^\w-]/g, '')
              .slice(0, 24) || uid(),
          type: e.type,
          x: clamp(num(e.x), -500, 500),
          y: clamp(num(e.y), -5, 100),
          z: clamp(num(e.z), -500, 500),
          ry: num(e.ry) % 360,
          rx: clamp(num(e.rx), -180, 180),
          rz: clamp(num(e.rz), -180, 180),
          s: clamp(num(e.s, 1) || 1, 0.25, 4),
          p,
          layer: C.layer
        };
        if (e.sector) o.sector = true;
        if (e.hidden) o.hidden = true;
        if (e.name) o.name = name(e.name);
        if (e.type === 'checkpoint' && Array.isArray(e.cells)) {
          const cs = e.cells
            .filter(q => Array.isArray(q) && q.length === 4 && q.every(v => typeof v === 'number' && isFinite(v)))
            .slice(0, 16)
            .map(q => q.map(v => +clamp(v, -20, 20).toFixed(4)))
            .filter(q => q[1] > q[0] && q[3] > q[2]);
          if (cs.length) o.cells = cs;
        }
        if (e.type === 'checkpoint' && e.gsq && ['x', 'y', 'z'].includes(e.gsq.ax) && Array.isArray(e.gsq.sq)) {
          const iv = v => (Number.isInteger(v) && Math.abs(v) < 400 ? v : null),
            sq = e.gsq.sq.filter(q => Array.isArray(q) && q.length === 2 && q.every(v => iv(v) !== null)).slice(0, 16);
          const o2 = Array.isArray(e.gsq.o) ? e.gsq.o.map(v => +clamp(num(v), 0, 2).toFixed(4)) : [0, 0];
          if (sq.length && iv(e.gsq.c) !== null) o.gsq = { ax: e.gsq.ax, c: e.gsq.c, o: o2, sq: sq.map(q => q.slice()) };
        }
        return o;
      });
    const ids = new Set(els.map(e => e.id));
    return {
      format: 'pro-whooper-track/2',
      id: String(t.id || uid('t'))
        .replace(/[^\w-]/g, '')
        .slice(0, 32),
      name: name(t.name) || 'Track',
      by: name(t.by).slice(0, 24),
      pilot: /^[a-z0-9]{6,40}$/.test(String(t.pilot || '')) ? t.pilot : undefined,
      tags: (Array.isArray(t.tags) ? t.tags : []).filter(x => TAGS.includes(x)).slice(0, 6),
      preset: 'racegow',
      section: clamp(num(t.section, U), U, 3),
      venue,
      lighting: LIGHTING[t.lighting] ? t.lighting : 'default',
      laps: clamp(Math.round(num(t.laps, 3)), 1, 20),
      route: (Array.isArray(t.route) ? t.route : []).filter(st => typeof st === 'string' && ids.has(stepId(st))).slice(0, 400),
      elements: els,
      created: String(t.created || '').slice(0, 30),
      updated: String(t.updated || '').slice(0, 30),
      path: Array.isArray(t.path) ? t.path.slice(0, 200).map(q => [num(q[0]), num(q[1]), num(q[2])]) : undefined
    };
  }
  const TAGS = ['technical', 'flow', 'freestyle', 'beginner', 'igow', 'racegow', 'tiny', 'big', 'dark', 'outdoor'];
  const LIGHTING = {
    __proto__: null,
    default: 'As built',
    office: 'Office fluorescent',
    livingroom: 'Living-room warm',
    neon: 'Race-night neon',
    blacklight: 'Black light'
  };
  // old RaceGOW tracks (pro-whooper-track/1: PVC gates in a room) open as /2
  function convertV1(t) {
    const roomOf = { livingroom: 'livingroom', garage: 'garage', warehouse: 'hall' },
      map1 = {
        gate: 'pvcGate',
        wide: 'pvcGate',
        tall: 'pvcGate',
        big: 'pvcGate',
        low: 'pvcGate',
        hurdle: 'pvcHurdle',
        pipe: 'pvcPipe',
        bar: 'pvcPipe',
        invisible: 'checkpoint',
        start: 'start'
      };
    const venue = t.env === 'playground' ? { kind: 'map', map: 'playground' } : { kind: 'room', room: roomOf[t.env] || 'livingroom' },
      sec = num(t.section, U) || U;
    const els = (t.gates || [])
      .filter(g => map1[g.type])
      .map(g => {
        const type = map1[g.type],
          pos = g.pos || [0, 0, 0],
          rot = g.rot || [0, 0, 0];
        const p =
          type === 'pvcGate'
            ? { w: num(g.w, 1), h: num(g.h, 1), lift: num(g.lift, 0.5), color: g.color || 'white' }
            : type === 'pvcHurdle'
              ? { w: num(g.w, 2), h: num(g.h, 0.5) }
              : type === 'pvcPipe'
                ? { len: num(g.w, 1) }
                : type === 'checkpoint'
                  ? { w: num(g.w, 1) * sec, h: num(g.h, 1) * sec, lift: num(g.lift) * sec }
                  : { w: num(g.w, 2) * sec, h: num(g.h, 1) * sec, lift: num(g.lift) * sec };
        return {
          id: String(g.id || uid()),
          type,
          x: num(pos[0]),
          y: num(pos[1]),
          z: num(pos[2]),
          ry: num(rot[0]),
          rx: num(rot[1]),
          rz: num(rot[2]),
          s: num(g.scale, 1),
          p,
          layer: CATALOG[type].layer
        };
      });
    if (!els.some(e => e.type === 'start')) {
      const L = (t.launch && t.launch.pos) || [0, 0, 2];
      els.unshift({
        id: uid(),
        type: 'start',
        x: num(L[0]),
        y: 0,
        z: num(L[2]) - 0.6,
        ry: num(t.launch && t.launch.yaw),
        rx: 0,
        rz: 0,
        s: 1,
        p: defaults('start'),
        layer: 'gates'
      });
    }
    return cleanTrack({
      format: 'pro-whooper-track/2',
      id: t.id,
      name: t.name,
      preset: 'racegow',
      section: sec,
      venue,
      laps: 3,
      route: [],
      elements: els,
      created: t.created
    });
  }
  // a short fingerprint of what the track IS (its geometry, not its name): leaderboards key on it
  function trackHash(t) {
    const g = JSON.stringify([
      t.preset,
      t.section,
      t.venue,
      t.strict ? ['strict', ...(t.route || [])] : t.route,
      t.elements.map(e => [
        e.type,
        +e.x.toFixed(2),
        +e.y.toFixed(2),
        +e.z.toFixed(2),
        Math.round(e.ry),
        Math.round(e.rx),
        Math.round(e.rz),
        +e.s.toFixed(2),
        e.p,
        !!e.sector,
        ...(e.cells ? [e.cells] : [])
      ])
    ]);
    let h1 = 0x811c9dc5,
      h2 = 0x01000193;
    for (let i = 0; i < g.length; i++) {
      const c = g.charCodeAt(i);
      h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
      h2 = Math.imul(h2 ^ c, 2246822519) >>> 0;
    }
    return (h1.toString(36).padStart(7, '0') + h2.toString(36).padStart(7, '0')).slice(0, 14);
  }

  // ------------------------------------------------------------------ building a track into colliders, looks and gates
  function elementParts(e, ctx) {
    const C = CATALOG[e.type],
      out = { prims: [], vis: [], gates: [], fields: [], lights: [] };
    if (!C || e.hidden) return out;
    const p = paramsOf(e);
    let surfKey = p.collide || (C.surf ? C.surf(p) : null);
    const surf = SURF[surfKey] || (C.pvc ? SURF.soft : C.gate ? SURF.soft : null);
    const k = kitFor(e, surf, out);
    k._out = out;
    C.build(e, k, p, ctx);
    for (const g of out.gates) {
      if (g.zOff) {
        g.o = add(g.o, mul(g.fwd, -g.zOff * g.s));
      }
      g.type = e.type;
      g.label = e.name || C.label;
      g.sector = !!e.sector;
      g.start = !!(g.start || C.start);
      g.finish = !!(g.finish || C.finish);
    }
    return out;
  }
  function venueOf(track, mapWorld) {
    if (track.venue.kind === 'room') {
      const R = ROOMS[track.venue.room] || ROOMS.livingroom;
      return R.build(track.venue.size);
    }
    if (!mapWorld)
      return {
        name: track.venue.map,
        indoor: false,
        objs: [],
        prims: [],
        zones: [],
        size: { x: 200, z: 200, h: 60 },
        ceiling: 60,
        bounds: { x: [-100, 100], z: [-100, 100] },
        lights: []
      };
    return { ...mapWorld, indoor: false, ceiling: mapWorld.ceiling || 60, size: mapWorld.size || { x: 200, z: 200, h: 60 } };
  }
  // the route: the gates in order. track.route lists element ids; gates not in it follow in the order they were placed.
  // A route is a list of STEPS (2026-11-25, from the real RaceGOW layouts: a lap goes through the same opening again and again,
  // and both ways): each step is an element's id, or the id with '!' after it = flown the other way to how the element faces.
  // An id may be listed any number of times. routeSteps: [{ e, rev, s }] in order; routeIds: the same as strings (what
  // track.route should hold); routeOf: the gates in order, each once (its first step).
  function routeSteps(track) {
    const gates = track.elements.filter(
      e => CATALOG[e.type] && CATALOG[e.type].gate && !e.hidden && !CATALOG[e.type].start && !CATALOG[e.type].finish
    );
    const by = new Map(gates.map(e => [e.id, e])),
      seen = new Set(),
      out = [];
    for (const st of track.route || []) {
      if (typeof st !== 'string') continue;
      const e = by.get(stepId(st));
      if (!e) continue;
      seen.add(e.id);
      out.push({ e, rev: st.endsWith('!'), s: e.id + (st.endsWith('!') ? '!' : '') });
    }
    if (!track.strict) for (const e of gates) if (!seen.has(e.id)) out.push({ e, rev: false, s: e.id }); // strict laps (RaceGOW 2): only the route
    return out;
  }
  const routeIds = track => routeSteps(track).map(x => x.s);
  function routeOf(track) {
    const seen = new Set();
    return routeSteps(track)
      .map(x => x.e)
      .filter(e => !seen.has(e.id) && seen.add(e.id));
  }
  function buildTrack(track, mapWorld) {
    const V = venueOf(track, mapWorld),
      ctx = { section: track.section || U, ceiling: V.ceiling };
    const objs = [],
      gatesByEl = new Map(),
      fields = [],
      lights = [];
    for (const e of track.elements) {
      const o = { id: 'rg:' + e.id, eid: e.id, name: e.name || (CATALOG[e.type] || {}).label, kind: 'race', ...elementParts(e, ctx) };
      for (const pr of o.prims) pr.owner = o.id;
      objs.push(o);
      if (o.gates.length) gatesByEl.set(e.id, o.gates);
      fields.push(...o.fields);
      lights.push(...o.lights);
    }
    const start = track.elements.find(e => e.type === 'start' && !e.hidden),
      finish = track.elements.find(e => e.type === 'finish' && !e.hidden);
    const route = routeSteps(track),
      seq = []; // one checkpoint per route step (an element may hold several openings: a split gate)
    if (start && gatesByEl.get(start.id)) seq.push({ eid: start.id, cps: gatesByEl.get(start.id), start: true });
    for (const { e, rev } of route)
      if (gatesByEl.get(e.id)) seq.push({ eid: e.id, cps: gatesByEl.get(e.id), sector: !!e.sector, ...(rev ? { rev: true } : {}) });
    if (finish && gatesByEl.get(finish.id)) seq.push({ eid: finish.id, cps: gatesByEl.get(finish.id), finish: true });
    const prims = [...(mapWorld ? [] : V.prims), ...objs.flatMap(o => o.prims)];
    let spawn = V.spawn || { pos: v3(0, 0.03, 0), yaw: 0 };
    if (start && gatesByEl.get(start.id)) {
      const g = gatesByEl.get(start.id)[0],
        back = add(g.o, mul(g.fwd, -0.9)),
        fh = Math.hypot(g.fwd.x, g.fwd.z) || 1;
      spawn = { pos: v3(back.x, 0.03 + Math.max(0, back.y), back.z), yaw: Math.atan2(-g.fwd.x / fh, -g.fwd.z / fh) };
    }
    return { track, venue: V, objs, prims, seq, fields, lights, spawn, loop: !finish, ceiling: V.ceiling, ctx };
  }

  // ------------------------------------------------------------------ gate crossing
  function localOf(cp, p) {
    const d = sub(p, cp.o);
    return { x: dot(d, cp.right) / cp.s, y: dot(d, cp.up) / cp.s, z: dot(d, cp.fwd) / cp.s };
  }
  function inPoly(poly, x, y) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const [xi, yi] = poly[i],
        [xj, yj] = poly[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  }
  function inOpening(cp, x, y) {
    if (cp.circle) return Math.hypot(x - cp.circle.cx, y - cp.circle.cy) <= cp.circle.r;
    if (cp.polys) return cp.polys.some(P => inPoly(P, x, y));
    return inPoly(cp.poly, x, y);
  }
  // the segment p0 -> p1 crosses the opening: +1 the right way (toward -z local), -1 backward, 0 not through it
  function crossing(cp, p0, p1) {
    const a = localOf(cp, p0),
      b = localOf(cp, p1);
    if (a.z > 0 === b.z > 0 || a.z === b.z) return 0;
    const f = a.z / (a.z - b.z),
      x = a.x + (b.x - a.x) * f,
      y = a.y + (b.y - a.y) * f;
    if (!inOpening(cp, x, y)) return 0;
    return b.z > a.z ? 1 : -1;
  }
  function centreOf(cp) {
    let x = 0,
      y = 0;
    if (cp.circle) {
      x = cp.circle.cx;
      y = cp.circle.cy;
    } else {
      const P = cp.polys ? cp.polys.flat() : cp.poly;
      for (const q of P) {
        x += q[0];
        y += q[1];
      }
      x /= P.length;
      y /= P.length;
    }
    return add(cp.o, add(mul(cp.right, x * cp.s), mul(cp.up, y * cp.s)));
  }
  function stepCentre(st) {
    const cs = st.cps.map(centreOf);
    return mul(
      cs.reduce((a, c) => add(a, c), v3()),
      1 / cs.length
    );
  }

  // ------------------------------------------------------------------ a race
  // modes: 'timeattack' (N laps, total time), 'hotlaps' (lap after lap, best lap and best sectors), 'test' (no records)
  // Events from step(): { type: 'start' | 'gate' | 'wrong' | 'skip' | 'sector' | 'lap' | 'finish', ... } in time order.
  class Race {
    constructor(built, opts = {}) {
      this.B = built;
      this.mode = opts.mode || 'hotlaps';
      this.laps = opts.laps || built.track.laps || 3;
      this.ref = opts.ref || null; // ref: { gateTimes: [...] } a lap to compare with (PB or ghost)
      this.n = built.seq.length;
      this.sectors = sectorPlan(built);
      this.reset();
    }
    reset() {
      this.on = false;
      this.next = 0;
      this.lap = 0;
      this.t0 = null;
      this.lapT0 = null;
      this.gateTimes = [];
      this.lapTimes = [];
      this.sectorTimes = [];
      this.curSectors = [];
      this.bestLap = null;
      this.bestSectors = [];
      this.done = false;
      this.total = null;
      this.lastGate = -1;
    }
  }
  // gates must be flown in order; the start/finish again (or the finish) closes a lap
  Race.prototype.step = function (p0, p1, t) {
    const ev = [];
    if (this.done || this.n < 2) return ev;
    const want = this.B.seq[this.next],
      cross1 = st => {
        for (const cp of st.cps) {
          const c = crossing(cp, p0, p1) * (st.rev ? -1 : 1);
          if (c) return c < 0 && cp.both ? 1 : c;
        }
        return 0;
      },
      c = cross1(want);
    const c1 = c < 0 && want.cps.some(cp => cp.both) ? 1 : c;
    if (c1 < 0) {
      ev.push({ type: 'wrong', i: this.next, t });
      return ev;
    }
    if (c1 > 0) {
      if (want.start && !this.on) {
        this.on = true;
        this.t0 = t;
        this.lapT0 = t;
        this.lap = 1;
        this.gateTimes = [0];
        this.curSectors = [];
        this.next = 1;
        ev.push({ type: 'start', t });
        return ev;
      }
      const lt = t - this.lapT0,
        endOfLap = want.start || want.finish;
      const ref = this.ref && this.ref.gateTimes ? this.ref.gateTimes[endOfLap ? this.n : this.next] : null;
      this.gateTimes[endOfLap ? this.n : this.next] = lt;
      ev.push({ type: 'gate', i: this.next, t, lt, delta: ref != null ? lt - ref : null });
      const sIdx = this.sectors.indexOf(endOfLap ? this.n : this.next);
      if (sIdx >= 0) {
        const prev = sIdx ? this.gateTimes[this.sectors[sIdx - 1]] : 0,
          st = lt - prev,
          best = this.bestSectors[sIdx],
          isBest = best == null || st < best;
        this.curSectors[sIdx] = st;
        if (isBest) this.bestSectors[sIdx] = st;
        ev.push({ type: 'sector', s: sIdx, time: st, best: isBest, t });
      }
      if (endOfLap) {
        const isBest = this.bestLap == null || lt < this.bestLap;
        this.lapTimes.push(lt);
        const lapGates = this.gateTimes.slice();
        if (isBest) {
          this.bestLap = lt;
          this.bestGates = lapGates;
        }
        ev.push({ type: 'lap', lap: this.lap, time: lt, best: isBest, sectors: this.curSectors.slice(), gateTimes: lapGates, t });
        const finished = !this.B.loop || (this.mode === 'timeattack' && this.lap >= this.laps);
        if (finished && this.mode !== 'hotlaps') {
          this.done = true;
          this.total = t - this.t0;
          ev.push({ type: 'finish', total: this.total, laps: this.lapTimes.slice(), t });
          return ev;
        }
        if (!this.B.loop) {
          this.on = false;
          this.next = 0;
          this.lap = 0;
          return ev;
        } // point to point in hot laps: fly back to the start for another go
        this.lap++;
        this.lapT0 = t;
        this.gateTimes = [0];
        this.curSectors = [];
        this.next = 1;
        return ev;
      }
      this.next = this.next + 1 >= this.n ? 0 : this.next + 1;
      return ev;
    }
    if (this.on)
      for (let j = 1; j < Math.min(4, this.n); j++) {
        const k = (this.next + j) % this.n;
        if (cross1(this.B.seq[k]) > 0) {
          ev.push({ type: 'skip', i: this.next, at: k, t });
          break;
        }
      }
    return ev;
  };
  // sectors: gates marked as sector ends, else three even sectors; the last sector always ends at the lap's end (index n)
  function sectorPlan(B) {
    const n = B.seq.length;
    if (n < 2) return [];
    const marked = B.seq.map((s, i) => (s.sector ? i : -1)).filter(i => i > 0);
    const ends = marked.length
      ? marked
      : n >= 4
        ? [Math.round(n / 3), Math.round((2 * n) / 3)].filter((x, i, a) => x > 0 && x < n && a.indexOf(x) === i)
        : [];
    return [...ends, B.loop ? n : n - 1].filter((x, i, a) => a.indexOf(x) === i);
  }

  // ------------------------------------------------------------------ ghosts: a lap, 30 times a second, small enough to share
  const GHZ = 30;
  function packGhost(samples) {
    // samples: [{ t, p: {x,y,z}, q: {w,x,y,z} }] -> { hz, n, d: [ints] } (delta-coded mm and 1e-4)
    const out = [],
      L = [0, 0, 0, 0, 0, 0, 0];
    const t0 = samples.length ? samples[0].t : 0;
    let next = t0;
    const pick = [];
    for (const s of samples)
      if (s.t >= next - 1e-6) {
        pick.push(s);
        next += 1 / GHZ;
      }
    for (const s of pick) {
      const v = [
        Math.round(s.p.x * 1000),
        Math.round(s.p.y * 1000),
        Math.round(s.p.z * 1000),
        Math.round(s.q.w * 1e4),
        Math.round(s.q.x * 1e4),
        Math.round(s.q.y * 1e4),
        Math.round(s.q.z * 1e4)
      ];
      for (let i = 0; i < 7; i++) {
        out.push(v[i] - L[i]);
        L[i] = v[i];
      }
    }
    return { hz: GHZ, n: pick.length, d: out };
  }
  function unpackGhost(g) {
    if (!g || !Array.isArray(g.d) || !(g.hz > 0)) return null;
    const n = Math.min(g.n | 0, Math.floor(g.d.length / 7)),
      L = [0, 0, 0, 0, 0, 0, 0],
      out = [];
    for (let k = 0; k < n; k++) {
      for (let i = 0; i < 7; i++) L[i] += num(g.d[k * 7 + i]);
      out.push({
        t: k / g.hz,
        p: v3(L[0] / 1000, L[1] / 1000, L[2] / 1000),
        q: { w: L[3] / 1e4, x: L[4] / 1e4, y: L[5] / 1e4, z: L[6] / 1e4 }
      });
    }
    return out;
  }
  function sampleGhost(frames, t) {
    if (!frames || !frames.length) return null;
    const hz = frames.length > 1 ? 1 / (frames[1].t - frames[0].t) : GHZ,
      f = clamp(t * hz, 0, frames.length - 1),
      i = Math.floor(f),
      j = Math.min(frames.length - 1, i + 1),
      a = f - i,
      A = frames[i],
      B = frames[j];
    let q = B.q;
    if (A.q.w * q.w + A.q.x * q.x + A.q.y * q.y + A.q.z * q.z < 0) q = { w: -q.w, x: -q.x, y: -q.y, z: -q.z };
    const Q = { w: A.q.w + (q.w - A.q.w) * a, x: A.q.x + (q.x - A.q.x) * a, y: A.q.y + (q.y - A.q.y) * a, z: A.q.z + (q.z - A.q.z) * a },
      L = Math.hypot(Q.w, Q.x, Q.y, Q.z) || 1;
    return { p: add(A.p, mul(sub(B.p, A.p), a)), q: { w: Q.w / L, x: Q.x / L, y: Q.y / L, z: Q.z / L }, end: f >= frames.length - 1 };
  }

  // ------------------------------------------------------------------ analysis: lap estimate, difficulty, the flow
  function flow(B) {
    // per leg of the route: length, the turn into the next leg, the height change, the expected speed
    const pts = B.seq.map(stepCentre);
    if (B.loop && pts.length > 1) pts.push(pts[0]);
    const legs = [];
    for (let i = 0; i + 1 < pts.length; i++) {
      const a = pts[i],
        b = pts[i + 1],
        d = sub(b, a),
        L = len(d);
      const nx = pts[i + 2] || (B.loop ? pts[1] : null),
        turn = nx ? Math.acos(clamp(dot(norm(d), norm(sub(nx, b))), -1, 1)) / D2R : 0;
      const cap = PRESETS[B.track.preset].speed * (B.venue.indoor ? 1 : 1.5),
        speed = clamp(cap * (1 - turn / 260) * Math.min(1, 0.45 + L / 5), 1.2, cap * 1.2);
      legs.push({ a, b, len: L, turn, dy: b.y - a.y, speed });
    }
    return legs;
  }
  function estimate(B) {
    const legs = flow(B);
    if (!legs.length) return { lap: null, difficulty: null, length: 0 };
    const L = legs.reduce((s, l) => s + l.len, 0),
      lap = legs.reduce((s, l) => s + l.len / l.speed + (l.turn / 180) * 0.35 + Math.abs(l.dy) * 0.15, 0);
    const sizes = B.seq.flatMap(s =>
      s.cps.map(cp =>
        cp.circle
          ? cp.circle.r * 2 * cp.s
          : (() => {
              const P = cp.polys ? cp.polys[0] : cp.poly,
                xs = P.map(q => q[0]),
                ys = P.map(q => q[1]);
              return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * cp.s;
            })()
      )
    );
    const minGate = Math.min(...sizes),
      turnRate = legs.reduce((s, l) => s + l.turn, 0) / Math.max(1, L),
      climb = legs.reduce((s, l) => s + Math.abs(l.dy), 0) / Math.max(1, L);
    const score = clamp(1 + (0.6 / Math.max(0.2, minGate) - 0.6) * 0.9 + turnRate / 30 + climb * 4 + (B.seq.length > 12 ? 0.5 : 0), 1, 5);
    return { lap: +lap.toFixed(1), difficulty: +score.toFixed(1), length: +L.toFixed(1), minGate: +minGate.toFixed(2) };
  }

  // ------------------------------------------------------------------ "Make raceable": the checklist
  function aabbOf(prims) {
    const b = { min: v3(1e9, 1e9, 1e9), max: v3(-1e9, -1e9, -1e9) };
    for (const p of prims) {
      const a = p.aabb;
      for (const k of ['x', 'y', 'z']) {
        b.min[k] = Math.min(b.min[k], a.min[k]);
        b.max[k] = Math.max(b.max[k], a.max[k]);
      }
    }
    return b;
  }
  const HANGS = new Set(['hangingPlant', 'ceilingBeam', 'lamp', 'neon', 'fan', 'dark', 'boost', 'checkpoint']);
  function checks(B) {
    const T = B.track,
      out = [],
      add1 = (level, text, ids) => out.push({ level, text, ids: ids || [] });
    const starts = T.elements.filter(e => e.type === 'start' && !e.hidden),
      finishes = T.elements.filter(e => e.type === 'finish' && !e.hidden);
    if (starts.length !== 1)
      add1(
        'fail',
        starts.length ? 'More than one start/finish: keep one' : 'No start/finish: place the Start / Finish gantry',
        starts.map(e => e.id)
      );
    else add1('pass', 'Start / finish in place');
    if (finishes.length > 1)
      add1(
        'fail',
        'More than one finish',
        finishes.map(e => e.id)
      );
    const n = B.seq.length - 1 - (finishes.length ? 1 : 0);
    if (n < 2) add1('fail', `Only ${Math.max(0, n)} gate${n === 1 ? '' : 's'} besides the start: place at least 2`);
    else add1('pass', `${n} gates in the route` + (finishes.length ? ', point to point' : ', a closed loop'));
    const P = PRESETS[T.preset],
      small = [],
      big = [];
    for (const st of B.seq)
      for (const cp of st.cps) {
        if (cp.invisible || cp.start || cp.finish) continue;
        const w = cp.circle
          ? cp.circle.r * 2 * cp.s
          : (() => {
              const Q = cp.polys ? cp.polys[0] : cp.poly,
                xs = Q.map(q => q[0]),
                ys = Q.map(q => q[1]);
              return Math.min(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) * cp.s;
            })();
        if (w < P.gateMin - 1e-3) small.push(st.eid);
        if (w > P.gateMax + 1e-3) big.push(st.eid);
      }
    if (small.length)
      add1(
        'fail',
        `${small.length} gate${small.length > 1 ? 's are' : ' is'} smaller than ${P.label} allows (${Math.round(P.gateMin * 100)} cm)`,
        small
      );
    if (big.length)
      add1('warn', `${big.length} gate${big.length > 1 ? 's are' : ' is'} bigger than ${Math.round(P.gateMax * 100)} cm`, big);
    {
      const pipes = T.elements.filter(e => !e.hidden && CATALOG[e.type].pvc).length;
      if (pipes)
        add1(
          'pass',
          `${pipes} PVC part${pipes === 1 ? '' : 's'} in ${Math.round(T.section / 0.0254)} in sections (RaceGOW: 24 in minimum, one size per track)`
        );
    }
    // floating: every element that stands must touch the floor or rest on something
    const solids = B.objs.filter(o => o.prims.length),
      boxes = new Map(solids.map(o => [o.eid, aabbOf(o.prims)])),
      floating = [];
    for (const o of solids) {
      const e = T.elements.find(x => x.id === o.eid);
      if (!e || HANGS.has(e.type)) continue;
      const b = boxes.get(o.eid);
      if (b.min.y < 0.03) continue;
      const onSomething =
        [...boxes.entries()].some(
          ([id, c]) =>
            id !== o.eid &&
            Math.abs(c.max.y - b.min.y) < 0.04 &&
            c.min.x < b.max.x &&
            c.max.x > b.min.x &&
            c.min.z < b.max.z &&
            c.max.z > b.min.z
        ) ||
        B.venue.prims.some(
          pr =>
            Math.abs(pr.aabb.max.y - b.min.y) < 0.05 &&
            pr.aabb.min.x < b.max.x &&
            pr.aabb.max.x > b.min.x &&
            pr.aabb.min.z < b.max.z &&
            pr.aabb.max.z > b.min.z
        );
      if (!onSomething) floating.push(o.eid);
    }
    if (floating.length)
      add1(
        'warn',
        `${floating.length} thing${floating.length > 1 ? 's float' : ' floats'} in the air (not on the floor or on anything)`,
        floating
      );
    else add1('pass', 'Nothing floating');
    // solid geometry passing through solid geometry (PVC joins and floors are meant to touch)
    const clash = [];
    const list = solids.filter(o => {
      const e = T.elements.find(x => x.id === o.eid);
      return e && !CATALOG[e.type].pvc && e.type !== 'floor' && !HANGS.has(e.type);
    });
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = boxes.get(list[i].eid),
          b = boxes.get(list[j].eid),
          ov = ['x', 'y', 'z'].map(k => Math.min(a.max[k], b.max[k]) - Math.max(a.min[k], b.min[k]));
        if (ov.every(v => v > 0.03) && list[i].prims.some(p => list[j].prims.some(q => boxHit(p, q)))) clash.push(list[i].eid, list[j].eid);
      }
    if (clash.length)
      add1('warn', `${clash.length / 2} pair${clash.length > 2 ? 's' : ''} of solid things pass through each other`, [...new Set(clash)]);
    else add1('pass', 'No solids passing through each other');
    // ceiling and walls
    if (B.venue.indoor) {
      const H = B.ceiling,
        low = [],
        out1 = [];
      for (const st of B.seq)
        for (const cp of st.cps) {
          const c = centreOf(cp),
            top = c.y + 0.25;
          if (top > H - 0.15) low.push(st.eid);
        }
      for (const o of B.objs) {
        if (!o.prims.length) continue;
        const b = aabbOf(o.prims);
        if (
          b.max.y > H + 0.01 ||
          b.min.x < B.venue.bounds.x[0] - 0.02 ||
          b.max.x > B.venue.bounds.x[1] + 0.02 ||
          b.min.z < B.venue.bounds.z[0] - 0.02 ||
          b.max.z > B.venue.bounds.z[1] + 0.02
        )
          out1.push(o.eid);
      }
      if (low.length)
        add1(
          'warn',
          `${low.length} gate${low.length > 1 ? 's sit' : ' sits'} close under the ceiling (less than 15 cm over the top of the opening)`,
          low
        );
      if (out1.length) add1('fail', `${out1.length} thing${out1.length > 1 ? 's go' : ' goes'} through the walls or the ceiling`, out1);
    }
    // the physics of the line: ground cushion and prop wash
    const legs = flow(B),
      lowG = B.seq
        .filter(st =>
          st.cps.some(cp => {
            const c = centreOf(cp);
            return c.y < 0.22;
          })
        )
        .map(s => s.eid);
    if (lowG.length)
      add1('note', `${lowG.length} gate${lowG.length > 1 ? 's are' : ' is'} close to the floor: the ground cushion pushes up there`, lowG);
    const wash = legs.map((l, i) => (l.dy < -1 && Math.hypot(l.b.x - l.a.x, l.b.z - l.a.z) < 2.2 ? i : -1)).filter(i => i >= 0);
    if (wash.length)
      add1(
        'note',
        `${wash.length} steep drop${wash.length > 1 ? 's' : ''} between gates: expect prop wash (descending into your own air)`,
        wash.map(i => B.seq[i + 1 < B.seq.length ? i + 1 : 0].eid)
      );
    const est = estimate(B);
    if (est.lap != null) add1('pass', `About ${est.lap} s a lap (${est.length} m), difficulty ${est.difficulty} / 5`);
    const ok = !out.some(c => c.level === 'fail');
    return { ok, checks: out, estimate: est };
  }
  // do two prims really touch (boxes as boxes, capsules as fat segments): good enough for a warning
  function boxHit(p, q) {
    const a = p.aabb,
      b = q.aabb;
    if (a.max.x < b.min.x || b.max.x < a.min.x || a.max.y < b.min.y || b.max.y < a.min.y || a.max.z < b.min.z || b.max.z < a.min.z)
      return false;
    const c = v3(
      (Math.max(a.min.x, b.min.x) + Math.min(a.max.x, b.max.x)) / 2,
      (Math.max(a.min.y, b.min.y) + Math.min(a.max.y, b.max.y)) / 2,
      (Math.max(a.min.z, b.min.z) + Math.min(a.max.z, b.max.z)) / 2
    );
    const inside = pr => (pr.type === 'box' ? !!S.sphereVs(pr, c, 0.005) : pr.type === 'capsule' ? !!S.sphereVs(pr, c, 0.005) : true);
    return inside(p) && inside(q);
  }

  // ------------------------------------------------------------------ tools: the path tool, mirror
  // a smooth line through the points (Catmull-Rom), gates set along it every `spacing` metres, each facing along the line
  function pathGates(pts, spacing, type = 'gateSquare', p = {}) {
    if (pts.length < 2) return [];
    const P = pts.map(q => v3(q[0], q[1], q[2])),
      seg = [];
    const at = (i, t) => {
      const p0 = P[Math.max(0, i - 1)],
        p1 = P[i],
        p2 = P[Math.min(P.length - 1, i + 1)],
        p3 = P[Math.min(P.length - 1, i + 2)],
        t2 = t * t,
        t3 = t2 * t;
      return v3(
        0.5 * (2 * p1.x + (-p0.x + p2.x) * t + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * t2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * t3),
        0.5 * (2 * p1.y + (-p0.y + p2.y) * t + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * t2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * t3),
        0.5 * (2 * p1.z + (-p0.z + p2.z) * t + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * t2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * t3)
      );
    };
    for (let i = 0; i + 1 < P.length; i++) for (let k = 0; k < 20; k++) seg.push(at(i, k / 20));
    seg.push(P[P.length - 1]);
    const out = [];
    let run = spacing * 0.5;
    for (let i = 1; i < seg.length; i++) {
      const d = len(sub(seg[i], seg[i - 1]));
      run += d;
      if (run >= spacing) {
        run -= spacing;
        const dir = norm(sub(seg[Math.min(seg.length - 1, i + 1)], seg[Math.max(0, i - 1)])),
          C = CATALOG[type],
          size = p.size ?? defaults(type).size ?? 0.4;
        const lift = Math.max(0, seg[i].y - size / 2);
        out.push(
          newElement(
            type,
            { x: seg[i].x, y: 0, z: seg[i].z, ry: Math.atan2(-dir.x, -dir.z) / D2R },
            { ...p, ...(C.params.lift ? { lift } : {}) }
          )
        );
      }
    }
    return out;
  }
  function mirror(track, ids, axis = 'x', about = 0) {
    const set = new Set(ids);
    for (const e of track.elements)
      if (set.has(e.id)) {
        if (axis === 'x') {
          e.x = 2 * about - e.x;
          e.ry = -e.ry;
          e.rz = -e.rz;
        } else {
          e.z = 2 * about - e.z;
          e.ry = 180 - e.ry;
          e.rz = -e.rz;
        }
        e.ry = (((e.ry % 360) + 540) % 360) - 180;
      }
    return track;
  }
  // flags and arrows set to face the next gate: point each at the gate after the one nearest to it
  function autoFace(track, built) {
    const seq = built.seq;
    if (seq.length < 2) return;
    const cs = seq.map(stepCentre);
    for (const e of track.elements) {
      const p = paramsOf(e);
      if (p.autoFace !== 'yes') continue;
      let bi = 0,
        bd = 1e9;
      cs.forEach((c, i) => {
        const d = Math.hypot(c.x - e.x, c.z - e.z);
        if (d < bd) {
          bd = d;
          bi = i;
        }
      });
      const tgt = cs[(bi + 1) % cs.length];
      e.ry = Math.atan2(-(tgt.x - e.x), -(tgt.z - e.z)) / D2R;
    }
  }

  // ------------------------------------------------------------------ sample tracks
  // RaceGOW 5 · Track 8, read from the event's track animation (owner, 2026-11-18). In 24 in sections: X runs along the
  // rails, Z toward the front, Y up. A back rail (X 0..2) and a front rail one section in front (X -1..2, a coupler at
  // X 0), cross members at X 1 and X 2, rails 1 section up; posts: back-left 1 high (an elbow into the back rail), back
  // middle 2.25 (a T, top free), back right 2 with a top bar forward to the front-right post, which stands 3.5; at the
  // front left the rail ends in a 2-section post and an arm forward to a 1-section leg. Pipes are cut at every joint.
  // The checkpoints are the openings the animation lights up, in its order; most count either way (pilots fly them both).
  function sampleTrack8() {
    const P = (X, Y, Z) => ({ x: +((X - 0.5) * U).toFixed(4), y: +(Y * U).toFixed(4), z: +((Z - 1) * U).toFixed(4) }),
      els = [],
      m = 0.03,
      W = U - 2 * m;
    const pipe = (X, Y, Z, dir, L) =>
      els.push(newElement('pvcPipe', { ...P(X, Y, Z), rz: dir === 'x' ? -90 : 0, rx: dir === 'z' ? 90 : 0 }, { len: L }));
    // rails, cross members, the arm and the top bar (1 section up, the top bar 2)
    pipe(0, 1, 0, 'x', 1);
    pipe(1, 1, 0, 'x', 1);
    pipe(-1, 1, 1, 'x', 1);
    pipe(0, 1, 1, 'x', 1);
    pipe(1, 1, 1, 'x', 1);
    pipe(1, 1, 0, 'z', 1);
    pipe(2, 1, 0, 'z', 1);
    pipe(-1, 1, 1, 'z', 1);
    pipe(2, 2, 0, 'z', 1);
    // posts, cut where something joins them
    pipe(0, 0, 0, 'y', 1);
    pipe(1, 0, 0, 'y', 1);
    pipe(1, 1, 0, 'y', 1.25);
    pipe(2, 0, 0, 'y', 1);
    pipe(2, 1, 0, 'y', 1);
    pipe(2, 0, 1, 'y', 1);
    pipe(2, 1, 1, 'y', 1);
    pipe(2, 2, 1, 'y', 1.5);
    pipe(-1, 0, 1, 'y', 1);
    pipe(-1, 1, 1, 'y', 1);
    pipe(-1, 0, 2, 'y', 1);
    const cp = (name, X, Y, Z, ry, rx, w, h, lift, both = true) => {
      const e = newElement('checkpoint', { ...P(X, Y, Z), ry, rx }, { w, h, lift, dir: both ? 'both ways' : 'forward' });
      e.name = name;
      els.push(e);
      return e;
    };
    const st = newElement('start', { ...P(-1, 0, 1.5), ry: 90 }, { w: W, h: U - 2 * m, lift: m, look: 'invisible line' });
    st.name = 'Start: under the front-left arm';
    const route = [
      cp('1 Past the tall post', 2.02, 0, 1.5, -90, 0, 0.9 * U, 3 * U, 0, false),
      cp('2 Right window', 2, 0, 0.5, 90, 0, W, U - 2 * m, U + m),
      cp('3 Over the front-left arm', -1, 0, 1.5, 90, 0, W, U - 2 * m, U + m),
      cp('4 Back window', 1.5, 0, 0, 0, 0, W, U - 2 * m, U + m),
      cp('5 Left of the middle post', 0, 0, 0, 180, 0, 2 * U - 2 * m, U - 2 * m, U + m),
      cp('6 Under the back rail', 0.5, 0, 0, 0, 0, W, U - 2 * m, m),
      cp('7 Past the tall post again', 2.02, 0, 1.5, -90, 0, 0.9 * U, 3 * U, 0),
      cp('8 Under the front rail', 1.5, 0, 1, 0, 0, W, U - 2 * m, m),
      cp('9 Dive through the top', 1.5, 1, 1, 0, -90, W, U - 2 * m, m)
    ];
    route[8].y = +(U + 0.03).toFixed(4);
    return {
      ...newTrack({ name: 'RaceGOW 5 - Track 8', by: 'sample', venue: { kind: 'room', room: 'mall' } }),
      elements: [st, ...els],
      route: route.map(e => e.id),
      tags: ['racegow', 'technical'],
      laps: 3
    };
  }
  // ------------------------------------------------------------------ real RaceGOW layouts (tracks/racegow/layouts.json)
  // fromLayout: one layout of the file -> a track. The layout is in sections: u, v across the floor, z up; the game is x, y up, z,
  // so (u, v, z) -> (u, z, -v) x the section, centred in an empty room sized round it. Every pipe is a pvcPipe (cut as the file
  // cuts it); every DIFFERENT opening of the lap is one invisible checkpoint facing the way it is first flown, and the lap is
  // the route's steps: the same opening again is the same element again, the other way round is its id with '!'. The first pass
  // is the Start / Finish (an invisible line in that opening). Ids come from the layout, so every pilot's copy has the same
  // track hash (the boards key on it). Throws on anything it cannot place (a pipe off the axes, a pass with no size).
  function fromLayout(L) {
    if (!L || !Array.isArray(L.segs) || !Array.isArray(L.cps) || L.cps.length < 3) throw new Error('not a layout');
    const r4 = v => +v.toFixed(4),
      id0 = String(L.id || 'rg')
        .replace(/[^\w-]/g, '')
        .slice(0, 12);
    const pts = L.segs.flat(),
      us = pts.map(q => q[0]),
      vs = pts.map(q => q[1]),
      top = Math.max(...pts.map(q => q[2]));
    const cu = (Math.min(...us) + Math.max(...us)) / 2,
      cv = (Math.min(...vs) + Math.max(...vs)) / 2;
    const W = (u, v, z) => ({ x: r4((u - cu) * U), y: r4(z * U), z: r4(-(v - cv) * U) });
    const els = [],
      route = [];
    L.segs.forEach(([a, b], i) => {
      const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        ax = d.findIndex(v => Math.abs(v) > 1e-9),
        len = Math.abs(d[ax]);
      if (ax < 0 || d.filter(v => Math.abs(v) > 1e-9).length !== 1 || len < 0.25 || len > 4)
        throw new Error('pipe ' + i + ' cannot be placed');
      const A = W(...a),
        B = W(...b),
        lo = ax === 0 ? (A.x < B.x ? A : B) : ax === 1 ? (A.z < B.z ? A : B) : A.y < B.y ? A : B; // a pvcPipe runs from its origin along local +y
      els.push({ ...newElement('pvcPipe', { ...lo, rz: ax === 0 ? -90 : 0, rx: ax === 1 ? 90 : 0 }, { len: r4(len) }), id: id0 + 'p' + i });
    });
    const openings = new Map();
    L.cps.forEach((c, i) => {
      const dive = c.kind === 'dive',
        sz = +c.size || 1;
      let key, mk, dir;
      if (dive) {
        if (![c.u, c.v, c.z].every(Number.isFinite)) throw new Error('pass ' + i + ' cannot be placed');
        dir = c.up ? 1 : -1;
        key = ['d', c.u, c.v, c.z, sz].join(',');
        mk = d0 => ({
          at: { ...W(c.u + sz / 2, c.v + sz / 2, c.z), rx: d0 > 0 ? 90 : -90 },
          cells: [[r4((-sz * U) / 2), r4((sz * U) / 2), r4((-sz * U) / 2), r4((sz * U) / 2)]]
        });
      } else {
        if (!['u', 'v'].includes(c.axis) || ![c.u, c.v, c.z0, c.z1].every(Number.isFinite) || !Array.isArray(c.direction) || !(c.z1 > c.z0))
          throw new Error('pass ' + i + ' cannot be placed');
        const along = c.axis === 'u' ? 'v' : 'u',
          a0 = c[along],
          rects = Array.isArray(c.parts) && c.parts.length ? c.parts : [[a0, a0 + sz, c.z0, c.z1]];
        const lo = Math.min(...rects.map(q => q[0])),
          hi = Math.max(...rects.map(q => q[1])),
          mid = (lo + hi) / 2;
        dir = c.axis === 'u' ? Math.sign(c.direction[0]) : Math.sign(c.direction[1]);
        if (!dir) throw new Error('pass ' + i + ' has no way');
        key = [c.axis, c[c.axis], JSON.stringify(rects)].join(',');
        mk = d0 => {
          const g = c.axis === 'u' ? { dx: d0, dz: 0 } : { dx: 0, dz: -d0 },
            ry = Math.round(Math.atan2(-g.dx, -g.dz) / D2R),
            rt = { x: Math.cos(ry * D2R), z: -Math.sin(ry * D2R) };
          const o = c.axis === 'u' ? W(c.u, mid, 0) : W(mid, c.v, 0),
            lx = a => {
              const q = c.axis === 'u' ? W(c.u, a, 0) : W(a, c.v, 0);
              return (q.x - o.x) * rt.x + (q.z - o.z) * rt.z;
            };
          const cells = rects.map(q => {
            const x0 = lx(q[0]),
              x1 = lx(q[1]);
            return [r4(Math.min(x0, x1)), r4(Math.max(x0, x1)), r4(q[2] * U), r4(q[3] * U)];
          });
          return {
            at: { ...o, ry },
            cells,
            w: r4((hi - lo) * U),
            h: r4((Math.max(...rects.map(q => q[3])) - Math.min(...rects.map(q => q[2]))) * U),
            lift: r4(Math.min(...rects.map(q => q[2])) * U),
            one: rects.length === 1
          };
        };
      }
      const label = String(c.label || '')
        .replace(/\\s*=\\s*/g, ' ')
        .replace(/[^\w .,'!&()+\-]/g, '')
        .slice(0, 40);
      if (i === 0) {
        const m = mk(dir);
        if (dive || !m.one) throw new Error('the start must be one upright opening');
        const st = { ...newElement('start', m.at, { w: m.w, h: m.h, lift: m.lift, look: 'invisible line' }), id: id0 + 's' };
        st.name = 'Start / finish';
        els.unshift(st);
        return;
      }
      let o = openings.get(key);
      if (!o) {
        const m = mk(dir),
          e = { ...newElement('checkpoint', m.at, m.one ? { w: m.w, h: m.h, lift: m.lift } : {}), id: id0 + 'c' + openings.size };
        if (!m.one) e.cells = m.cells;
        e.name = label || 'Pass';
        els.push(e);
        o = { e, dir };
        openings.set(key, o);
      }
      route.push(o.e.id + (dir === o.dir ? '' : '!'));
    });
    // every layout stands in the mall's atrium (owner, 2026-12-03; it had a bare room sized round it)
    const t = newTrack({ name: L.name || 'RaceGOW', by: L.designer || 'RaceGOW', venue: { kind: 'room', room: 'mall' } });
    return { ...t, id: 'rgl-' + id0, elements: els, route, tags: ['racegow', 'technical'], laps: 3, created: '' };
  }
  // ------------------------------------------------------------------ the grid (owner, 2026-12-03: "the world worked on a grid space,
  // and you could place the pipes, then the pipes create an invisible 'face' which can be created as a gate, or even open space/squares
  // can be gates, too, which could be 'painted'")
  // Lattice points (i, j, k) = (ox + i U, j U, oz + k U): x, height, z. A face is one square of the lattice: ax 'x' (upright, in the plane
  // x = ox + c U; a along z, b up), 'z' (upright, plane z = oz + c U; a along x, b up) or 'y' (flat, at height c U; a along x, b along z).
  // A painted gate is a checkpoint element carrying `gsq` { ax, c, o: [ox, oz], sq: [[a, b]…] } and the `cells` made from it.
  const gmod = (a, m) => ((a % m) + m) % m;
  function gridOf(track) {
    const Us = num(track.section, U) || U,
      cnt = new Map();
    for (const e of track.elements)
      if (e.type === 'pvcPipe') {
        const k = Math.round(gmod(num(e.x), Us) * 1000) + ',' + Math.round(gmod(num(e.z), Us) * 1000);
        cnt.set(k, (cnt.get(k) || 0) + 1);
      }
    let best = '0,0',
      n = 0;
    for (const [k, v] of cnt) if (v > n) [best, n] = [k, v];
    const [ox, oz] = best.split(',').map(v => +(v / 1000).toFixed(4));
    return { U: Us, ox: ox > Us - 0.002 ? 0 : ox, oz: oz > Us - 0.002 ? 0 : oz };
  }
  const gPt = (G, i, j, k) => v3(G.ox + i * G.U, j * G.U, G.oz + k * G.U);
  const gIdx = (G, p) => [(p.x - G.ox) / G.U, p.y / G.U, (p.z - G.oz) / G.U];
  // the PVC pipes that lie on the grid, as segments of lattice points
  function gridSegs(track, G = gridOf(track)) {
    const out = [];
    for (const e of track.elements) {
      if (e.type !== 'pvcPipe') continue;
      const P = poseOf(e),
        L = paramsOf(e).len * G.U,
        a = gIdx(G, P.W(v3(0, 0, 0))),
        b = gIdx(G, P.W(v3(0, L / (num(e.s, 1) || 1), 0)));
      if ([...a, ...b].some(v => Math.abs(v - Math.round(v)) > 0.03)) continue;
      const A = a.map(Math.round),
        B = b.map(Math.round),
        d = [0, 1, 2].filter(q => A[q] !== B[q]);
      if (d.length === 1) out.push({ id: e.id, a: A, b: B, ax: d[0] });
    }
    return out;
  }
  // unit edges covered by pipes: "i,j,k,axis" (axis 0 x, 1 height, 2 z) from the lower lattice point
  function gridEdges(segs) {
    const E = new Set();
    for (const s of segs) {
      const lo = s.a[s.ax] < s.b[s.ax] ? s.a : s.b,
        n = Math.abs(s.b[s.ax] - s.a[s.ax]);
      for (let t = 0; t < n; t++) {
        const p = lo.slice();
        p[s.ax] += t;
        E.add(p.join(',') + ',' + s.ax);
      }
    }
    return E;
  }
  // a face's four edges, and whether pipes (or the floor, for an upright face standing on it) close all four
  function faceEdges(f) {
    const { ax, c, a, b } = f;
    if (ax === 'z')
      return [
        [a, b, c, 0],
        [a, b + 1, c, 0],
        [a, b, c, 1],
        [a + 1, b, c, 1]
      ];
    if (ax === 'x')
      return [
        [c, b, a, 2],
        [c, b + 1, a, 2],
        [c, b, a, 1],
        [c, b, a + 1, 1]
      ];
    return [
      [a, c, b, 0],
      [a, c, b + 1, 0],
      [a, c, b, 2],
      [a + 1, c, b, 2]
    ];
  }
  function faceClosed(f, E) {
    return faceEdges(f).every(([i, j, k, d]) => E.has([i, j, k, d].join(',')) || (d !== 1 && j === 0 && f.ax !== 'y'));
  }
  // the square's corners in the world
  function faceCorners(G, f) {
    const { ax, c, a, b } = f;
    if (ax === 'z') return [gPt(G, a, b, c), gPt(G, a + 1, b, c), gPt(G, a + 1, b + 1, c), gPt(G, a, b + 1, c)];
    if (ax === 'x') return [gPt(G, c, b, a), gPt(G, c, b, a + 1), gPt(G, c, b + 1, a + 1), gPt(G, c, b + 1, a)];
    return [gPt(G, a, c, b), gPt(G, a + 1, c, b), gPt(G, a + 1, c, b + 1), gPt(G, a, c, b + 1)];
  }
  // the way a painted gate is flown when its step has no '!': -x for 'x', -z for 'z', up for 'y'
  const faceFwd = ax => (ax === 'x' ? v3(-1, 0, 0) : ax === 'z' ? v3(0, 0, -1) : v3(0, 1, 0));
  // a checkpoint element for squares of one plane (G: the grid they were painted on)
  function faceGate(G, ax, c, sq, keep = {}) {
    const r4 = v => +v.toFixed(4),
      U2 = G.U;
    let at, cells;
    if (ax === 'z') {
      at = { x: G.ox, y: 0, z: r4(G.oz + c * U2), ry: 0, rx: 0 };
      cells = sq.map(([a, b]) => [r4(a * U2), r4((a + 1) * U2), r4(b * U2), r4((b + 1) * U2)]);
    } else if (ax === 'x') {
      at = { x: r4(G.ox + c * U2), y: 0, z: G.oz, ry: 90, rx: 0 };
      cells = sq.map(([a, b]) => [r4(-(a + 1) * U2), r4(-a * U2), r4(b * U2), r4((b + 1) * U2)]);
    } else {
      at = { x: G.ox, y: r4(c * U2), z: G.oz, ry: 0, rx: 90 };
      cells = sq.map(([a, b]) => [r4(a * U2), r4((a + 1) * U2), r4(b * U2), r4((b + 1) * U2)]);
    }
    const e = { ...newElement('checkpoint', at, { dir: 'forward' }), ...keep, ...at, cells };
    e.gsq = { ax, c, o: [G.ox, G.oz], sq: sq.map(q => q.slice()) };
    if (!e.name) e.name = 'Painted gate';
    return e;
  }
  // paint (or wipe) one square: it joins a painted gate of the same plane it touches, or starts a new one; wiping the last square of a
  // gate removes it (and its steps). Returns the gate's id (or null when wiped). Changes the track in place.
  function gridPaint(track, G, f, wipe) {
    const same = e =>
      e.gsq && e.gsq.ax === f.ax && e.gsq.c === f.c && Math.abs(e.gsq.o[0] - G.ox) < 1e-3 && Math.abs(e.gsq.o[1] - G.oz) < 1e-3;
    const has = e => e.gsq.sq.some(([a, b]) => a === f.a && b === f.b);
    const owner = track.elements.find(e => same(e) && has(e));
    if (wipe || owner) {
      if (!owner) return null;
      const left = owner.gsq.sq.filter(([a, b]) => !(a === f.a && b === f.b));
      if (!left.length) {
        track.elements = track.elements.filter(e => e !== owner);
        track.route = (track.route || []).filter(st => stepId(st) !== owner.id);
        return null;
      }
      Object.assign(owner, faceGate(G, f.ax, f.c, left, { id: owner.id, name: owner.name }));
      return owner.id;
    }
    const near = track.elements.find(e => same(e) && e.gsq.sq.some(([a, b]) => Math.abs(a - f.a) + Math.abs(b - f.b) === 1));
    if (near) {
      if (near.gsq.sq.length >= 16) return near.id;
      Object.assign(near, faceGate(G, f.ax, f.c, [...near.gsq.sq, [f.a, f.b]], { id: near.id, name: near.name }));
      return near.id;
    }
    const e = faceGate(G, f.ax, f.c, [[f.a, f.b]]);
    e.id = uid('g');
    track.elements.push(e);
    return e.id;
  }
  // a pipe between two lattice points on one line, cut into pieces of at most 4 sections (a pvcPipe runs from its origin along +y)
  function gridPipe(track, G, A, B) {
    const d = [0, 1, 2].filter(q => A[q] !== B[q]);
    if (d.length !== 1) return [];
    const ax = d[0],
      lo = A[ax] < B[ax] ? A : B,
      n = Math.abs(B[ax] - A[ax]),
      out = [];
    for (let t = 0; t < n; t += 4) {
      const p = lo.slice();
      p[ax] += t;
      const w = gPt(G, ...p),
        e = newElement(
          'pvcPipe',
          { x: +w.x.toFixed(4), y: +w.y.toFixed(4), z: +w.z.toFixed(4), rz: ax === 0 ? -90 : 0, rx: ax === 2 ? 90 : 0 },
          {
            len: Math.min(4, n - t)
          }
        );
      e.id = uid('p');
      track.elements.push(e);
      out.push(e.id);
    }
    return out;
  }
  // The Atrium Circuit (owner, 2026-12-03, from his level brief for the dead mall): start over the dead fountain, the food court and a
  // wide gate under the first escalator, up the frozen escalator to floor 3 with gates between its handrails, the floor-3 walkway with
  // gates hanging over it, across the atrium bridge, a spiral round the old mobile under the skylight, the big drop, in and out of two
  // ground-floor shops through the wall broken between them, and back over the fountain. Fixed ids, so every pilot's copy has one board.
  function sampleAtrium() {
    const D = { west: 90, east: -90, south: 180, north: 0 },
      els = [],
      route = [];
    const gate = (id, type, x, y, z, way, size, name, extra = {}) => {
      const e = {
        ...newElement(type, { x, y, z, ry: D[way] }, { size, lift: 0, ledColor: extra.led || 'yellow', color: 'white', ...extra.p }),
        id: 'rgac' + id
      };
      e.name = name;
      els.push(e);
      route.push(e.id);
    };
    const st = {
      ...newElement('start', { x: -8, y: 0, z: 0, ry: D.south }, { w: 2.2, h: 1.8, lift: 1.6, look: 'invisible line' }),
      id: 'rgacs'
    };
    st.name = 'Fountain start / finish';
    gate('1', 'gateSquare', -18, 0.6, 4, 'west', 1.4, 'Food Court Launch');
    gate('2', 'gateCircle', -29, 0.4, 2.25, 'west', 1.0, 'Table weave');
    gate('3', 'gateSquare', -41, 0.3, -1.2, 'west', 1.2, 'Under the first escalator');
    const esc = x => 5 + ((x + 44) / 8.7) * 5 + 0.15; // the frozen escalator's steps (floor 2 -> 3, rising east at z 1.2)
    gate('4', 'gateSquare', -42, esc(-42), 1.2, 'east', 0.9, 'Escalator climb 1', { led: 'cyan' });
    gate('5', 'gateSquare', -39.2, esc(-39.2), 1.2, 'east', 0.9, 'Escalator climb 2', { led: 'cyan' });
    gate('6', 'gateSquare', -36.6, esc(-36.6), 1.2, 'east', 0.9, 'Escalator climb 3', { led: 'cyan' });
    gate('7', 'gateSquare', -27, 10.4, 5, 'east', 1.3, 'Upper walkway 1', { led: 'orange' });
    gate('8', 'gateSquare', -21, 10.4, 5, 'east', 1.3, 'Upper walkway 2', { led: 'orange' });
    gate('9', 'gateSquare', 6, 10.15, 0, 'north', 1.6, 'The bridge cross', { led: 'green' });
    gate('10', 'gateCircle', 3, 11.4, -5.5, 'west', 1.4, 'Skylight spiral 1', { led: 'white' });
    gate('11', 'gateSquare', -3.5, 12.0, -3.5, 'south', 1.4, 'Skylight spiral 2', { led: 'white' });
    gate('12', 'gateCircle', -3.5, 12.6, 3, 'east', 1.4, 'Skylight spiral 3', { led: 'white' });
    gate('13', 'gateSquare', 3, 13.0, 3, 'north', 1.4, 'Skylight spiral 4', { led: 'white' });
    gate('14', 'gateSquare', 1.5, 10.0, -3.5, 'north', 1.5, 'The big drop 1', { led: 'red' });
    gate('15', 'gateSquare', -1, 6.8, -6.5, 'north', 1.5, 'The big drop 2', { led: 'red' });
    gate('16', 'gateSquare', -2.5, 1.4, -10.5, 'north', 1.4, 'The big drop 3', { led: 'red' });
    gate('17', 'gateSquare', -4, 0.3, -12.7, 'north', 1.6, 'Storefront in', { led: 'purple' });
    gate('18', 'gateSquare', -7.6, 0.3, -15.5, 'west', 1.5, 'Through the broken wall', { led: 'purple' });
    gate('19', 'gateSquare', -12, 0.3, -12.8, 'south', 1.6, 'Storefront out', { led: 'purple' });
    return {
      ...newTrack({ name: 'The Atrium Circuit', by: 'Open Pro Whooper', venue: { kind: 'room', room: 'mall' } }),
      id: 'rgl-atrium',
      elements: [st, ...els],
      route,
      tags: ['racegow', 'flow', 'big'],
      laps: 3,
      created: ''
    };
  }
  // the layouts that ship: the build puts the file in window.PW_RG_LAYOUTS; Node reads it from the repo
  let LAYOUTS = [];
  {
    let doc = root.PW_RG_LAYOUTS || null;
    if (!doc && typeof require === 'function' && typeof __dirname === 'string') {
      try {
        doc = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'tracks', 'racegow', 'layouts.json'), 'utf8'));
      } catch {
        doc = null;
      }
    }
    if (doc && Array.isArray(doc.layouts)) LAYOUTS = doc.layouts;
  }
  const SAMPLES = [sampleTrack8, ...LAYOUTS.map(L => () => root.RG.fromLayout(L)), sampleAtrium]; // root.RG: with RaceGOW 2's flight lines
  root.RG = {
    U,
    PIPE_R,
    SURF,
    PRESETS,
    CATALOG,
    CATS,
    LAYERS,
    LED,
    COLORS,
    TAGS,
    LIGHTING,
    ROOMS,
    sizePresets,
    rotM,
    poseOf,
    paramsOf,
    defaults,
    newTrack,
    newElement,
    cleanTrack,
    convertV1,
    trackHash,
    elementParts,
    buildTrack,
    routeOf,
    routeSteps,
    routeIds,
    stepId,
    fromLayout,
    gridOf,
    gridSegs,
    gridEdges,
    faceEdges,
    faceClosed,
    faceCorners,
    faceFwd,
    faceGate,
    gridPaint,
    gridPipe,
    LAYOUTS,
    crossing,
    centreOf,
    stepCentre,
    inOpening,
    Race,
    sectorPlan,
    packGhost,
    unpackGhost,
    sampleGhost,
    GHZ,
    flow,
    estimate,
    checks,
    pathGates,
    mirror,
    autoFace,
    uid,
    SAMPLES
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.RG;
})(typeof window !== 'undefined' ? window : globalThis);

// ==================================================================== RaceGOW 2 (owner, 2026-12-03: "complete 1 through 10"; the design:
// https://claude.ai/artifact/97gNoV7SkPfd6Lnsn5CCmR). Pure, Node-tested (test/racegow2.js):
//   the gate judge (every nearby gate, arming, missed gates = an invalid lap, snapshots for rewind), validation in three tiers with
//   fixes and a reachability grid, the racing line (a logical gate-to-gate path, a generated line, an authored one; sampled as a
//   spline), the line autopilot (the bot flies the line with the real physics: the line ghost and "Fly the line"), adaptive
//   guidance, lap analysis. Guidance is a layer over the race: gates alone judge a lap.
(function (root) {
  const RG = root.RG,
    S = root.Sim;
  const { v3, add, sub, mul, dot, cross, len, norm } = S;
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)),
    fin = x => typeof x === 'number' && isFinite(x);
  const lerp3 = (a, b, f) => v3(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);

  // ------------------------------------------------------------------ 1. the gate judge
  // A crossing counts when the swept segment goes through an opening. Every opening near the quad is tested (a 2 m grid built once),
  // not only the wanted one. Arming: the same opening counts the same way again only after the quad has been JUDGE.ARM back on its
  // entry side (a quad hovering in a gate's plane counts once). A later step crossed the right way = the gates between were missed:
  // the lap goes on, marked invalid (timed, never a record; owner, 2026-12-03). Earlier steps are ignored. Repeated gates resolve by
  // order. The judge never throws: bad input makes it idle.
  const JUDGE = { CELL: 2, REACH: 2.5, ARM: 0.15, WRONG_GAP: 0.6, CHAIN: 3, CHAIN_GAP: 8 };
  function cpReach(cp) {
    let r = 0;
    if (cp.circle) r = Math.hypot(cp.circle.cx, cp.circle.cy) + cp.circle.r;
    else for (const P of cp.polys || [cp.poly]) for (const q of P) r = Math.max(r, Math.hypot(q[0], q[1]));
    return r * cp.s;
  }
  function judgeGrid(B) {
    const cells = new Map(),
      infos = [],
      byCp = new Map(),
      C = JUDGE.CELL;
    B.seq.forEach((st, si) =>
      st.cps.forEach(cp => {
        let inf = byCp.get(cp);
        if (!inf) {
          inf = { cp, steps: [], id: infos.length, lastPos: -1e9, lastNeg: -1e9, count: null };
          byCp.set(cp, inf);
          infos.push(inf);
          const r = cpReach(cp) + JUDGE.REACH;
          for (let i = Math.floor((cp.o.x - r) / C); i <= Math.floor((cp.o.x + r) / C); i++)
            for (let j = Math.floor((cp.o.y - r) / C); j <= Math.floor((cp.o.y + r) / C); j++)
              for (let k = Math.floor((cp.o.z - r) / C); k <= Math.floor((cp.o.z + r) / C); k++) {
                const key = i + ',' + j + ',' + k;
                if (!cells.has(key)) cells.set(key, []);
                cells.get(key).push(inf);
              }
        }
        inf.steps.push(si);
      })
    );
    return { cells, infos };
  }
  function judgeNear(G, p0, p1) {
    const out = new Set(),
      C = JUDGE.CELL,
      n = Math.max(1, Math.ceil(len(sub(p1, p0)) / 1));
    for (let i = 0; i <= n; i++) {
      const p = lerp3(p0, p1, i / n),
        L = G.cells.get(Math.floor(p.x / C) + ',' + Math.floor(p.y / C) + ',' + Math.floor(p.z / C));
      if (L) for (const inf of L) out.add(inf);
    }
    return out;
  }
  // which way through cp counts for step st (+1 along cp.fwd, -1 against, 0 either)
  const stepWay = st => (st.rev ? -1 : 1);
  RG.Race.prototype.step = function (p0, p1, t) {
    const ev = [];
    try {
      if (this.done || this.n < 2 || !p0 || !p1 || ![p0.x, p0.y, p0.z, p1.x, p1.y, p1.z, t].every(fin)) return ev;
      if (!this.G) this.G = judgeGrid(this.B);
      const hits = [];
      for (const inf of judgeNear(this.G, p0, p1)) {
        const cp = inf.cp,
          z0 = dot(sub(p0, cp.o), cp.fwd),
          z1 = dot(sub(p1, cp.o), cp.fwd);
        // the side before this step counts toward arming
        if (z0 <= -JUDGE.ARM) inf.lastNeg = t;
        if (z0 >= JUDGE.ARM) inf.lastPos = t;
        const c = RG.crossing(cp, p0, p1);
        if (c) {
          // the same way again needs an excursion back to the entry side since the last time it counted that way
          const prev = inf.count,
            again = prev && prev.c === c && (c > 0 ? inf.lastNeg : inf.lastPos) < prev.t;
          if (!again) hits.push({ inf, c });
        }
        if (z1 <= -JUDGE.ARM) inf.lastNeg = t;
        if (z1 >= JUDGE.ARM) inf.lastPos = t;
      }
      // one physics step: after a gate has counted, only the next wanted one may count too (two planes in one pass, a stacked dive);
      // another opening crossed in the same instant (overlapping openings of a PVC structure) is never read as a skip
      // the wanted opening first; after a wrong-way through it, nothing else in that instant counts (an opening in the same place)
      hits.sort((a, b) => (b.inf.steps.includes(this.next) ? 1 : 0) - (a.inf.steps.includes(this.next) ? 1 : 0));
      let advanced = false,
        wrong = false;
      for (const h of hits) {
        if (wrong || (advanced && !h.inf.steps.includes(this.next))) continue;
        if (this.on && h.inf.steps.includes(this.next) && !(h.inf.cp.both || h.c * stepWay(this.B.seq[this.next]) > 0)) wrong = true;
        const before = this.next + ',' + this.lap + ',' + this.on;
        this.judgeHit(h, t, ev, advanced);
        if (before !== this.next + ',' + this.lap + ',' + this.on) advanced = true;
      }
    } catch (err) {
      if (!this.err) this.err = String((err && err.message) || err);
    }
    return ev;
  };
  // the meaning of one crossing
  RG.Race.prototype.judgeHit = function (h, t, ev, quiet) {
    const { inf, c } = h,
      seq = this.B.seq,
      ok = (si, cc) => {
        const st = seq[si];
        return inf.cp.both || cc * stepWay(st) > 0;
      };
    // not racing yet: only the start counts
    if (!this.on) {
      if (inf.steps.includes(0) && ok(0, c) && seq[0].start) {
        inf.count = { c, t };
        this.advance(0, t, ev);
      }
      return;
    }
    const want = this.next;
    if (inf.steps.includes(want)) {
      if (ok(want, c)) {
        this.chain = null;
        inf.count = { c, t };
        this.advance(want, t, ev);
      } else if (!quiet && (t - (this.wrongT ?? -1e9) > JUDGE.WRONG_GAP || this.wrongI !== want)) {
        this.wrongT = t;
        this.wrongI = want;
        ev.push({ type: 'wrong', i: want, t });
      }
      return;
    }
    // a later step, the right way. Free flight (owner, 2026-12-03: "only the next gate counts"): passing through other openings, either
    // way, means nothing, and the start / finish closes a lap only when every gate was hit. A gate is missed only when that is
    // unmistakable: the pilot flies JUDGE.CHAIN steps after it in a row, in order, the right way (a chain). Then the gates before the
    // chain's first step are missed (the lap is timed but invalid), the chain's steps count, and the lap carries on.
    const nxt = p => (p + 1 >= this.n ? (this.B.loop ? 0 : -1) : p + 1),
      C = this.chain && t - this.chain.t <= JUDGE.CHAIN_GAP ? this.chain : null;
    let k = -1;
    if (C) {
      const e = nxt(C.k);
      if (e >= 0 && e !== want && inf.steps.includes(e) && ok(e, c)) k = e;
    }
    if (k >= 0) {
      C.k = k;
      C.n++;
      C.t = t;
    } else {
      // a fresh chain from any later step of this lap (or the lap's end)
      for (let s2 = nxt(want); s2 >= 0 && s2 !== want; s2 = nxt(s2)) {
        if (inf.steps.includes(s2) && ok(s2, c)) {
          k = s2;
          break;
        }
        if (this.B.loop && s2 === 0) break; // not past the lap's end
      }
      if (k < 0) return;
      if (C && C.k === k) return; // the same opening again
      this.chain = { from: k, k, n: 1, t };
    }
    const ch = this.chain;
    ev.push({ type: 'ahead', i: want, at: k, n: ch.n, t });
    if (ch.n < Math.min(JUDGE.CHAIN, this.n - 1)) return;
    const missed = [];
    for (let m = want; m !== ch.from; m = m + 1 >= this.n ? 0 : m + 1) missed.push(m);
    this.invalid = true;
    this.missed = (this.missed || []).concat(missed);
    this.chain = null;
    ev.push({ type: 'skip', i: want, at: ch.from, missed, t });
    inf.count = { c, t };
    // the chain's steps count, in order, from its first
    this.next = ch.from;
    for (let s2 = ch.from, guard = 0; guard < this.n; guard++) {
      this.advance(s2, t, ev);
      if (s2 === ch.k || this.done) break;
      s2 = nxt(s2);
      if (s2 < 0) break;
    }
  };
  // step si was flown: split times, sectors, laps (the old Race.step's bookkeeping)
  RG.Race.prototype.advance = function (si, t, ev) {
    const want = this.B.seq[si];
    if (want.start && !this.on) {
      this.on = true;
      this.t0 = t;
      this.lapT0 = t;
      this.lap = 1;
      this.gateTimes = [0];
      this.curSectors = [];
      this.invalid = false;
      this.missed = [];
      this.next = 1;
      ev.push({ type: 'start', t });
      return;
    }
    const lt = t - this.lapT0,
      endOfLap = want.start || want.finish;
    const ref = this.ref && this.ref.gateTimes ? this.ref.gateTimes[endOfLap ? this.n : si] : null;
    this.gateTimes[endOfLap ? this.n : si] = lt;
    this.lastGate = si;
    ev.push({ type: 'gate', i: si, t, lt, delta: ref != null && !this.invalid ? lt - ref : null, invalid: !!this.invalid });
    const sIdx = this.sectors.indexOf(endOfLap ? this.n : si);
    if (sIdx >= 0) {
      const prev = sIdx ? this.gateTimes[this.sectors[sIdx - 1]] : 0,
        st = prev != null ? lt - prev : null,
        best = this.bestSectors[sIdx],
        isBest = !this.invalid && st != null && (best == null || st < best);
      this.curSectors[sIdx] = this.invalid ? null : st;
      if (isBest) this.bestSectors[sIdx] = st;
      ev.push({ type: 'sector', s: sIdx, time: st, best: isBest, invalid: !!this.invalid, t });
    }
    if (endOfLap) {
      const inv = !!this.invalid,
        isBest = !inv && (this.bestLap == null || lt < this.bestLap);
      this.lapTimes.push(lt);
      (this.lapInvalid || (this.lapInvalid = [])).push(inv);
      const lapGates = this.gateTimes.slice();
      if (isBest) {
        this.bestLap = lt;
        this.bestGates = lapGates;
      }
      ev.push({
        type: 'lap',
        lap: this.lap,
        time: lt,
        best: isBest,
        invalid: inv,
        missed: (this.missed || []).slice(),
        sectors: this.curSectors.slice(),
        gateTimes: lapGates,
        t
      });
      this.invalid = false;
      this.missed = [];
      const finished = !this.B.loop || (this.mode === 'timeattack' && this.lap >= this.laps);
      if (finished && this.mode !== 'hotlaps') {
        this.done = true;
        this.total = t - this.t0;
        ev.push({ type: 'finish', total: this.total, laps: this.lapTimes.slice(), invalid: (this.lapInvalid || []).slice(), t });
        return;
      }
      if (!this.B.loop) {
        this.on = false;
        this.next = 0;
        this.lap = 0;
        return;
      }
      this.lap++;
      this.lapT0 = t;
      this.gateTimes = [0];
      this.curSectors = [];
      this.next = 1;
      return;
    }
    this.next = si + 1 >= this.n ? 0 : si + 1;
  };
  // the judge's whole state, for rewind (gate snapshots) and replays
  const JKEYS = [
    'chain',
    'on',
    'next',
    'lap',
    't0',
    'lapT0',
    'gateTimes',
    'lapTimes',
    'sectorTimes',
    'curSectors',
    'bestLap',
    'bestGates',
    'bestSectors',
    'done',
    'total',
    'lastGate',
    'invalid',
    'missed',
    'lapInvalid'
  ];
  RG.Race.prototype.snapshot = function () {
    const o = {};
    for (const k of JKEYS) o[k] = Array.isArray(this[k]) ? this[k].slice() : this[k];
    if (this.G) o.arm = this.G.infos.map(i => [i.lastPos, i.lastNeg, i.count ? i.count.c : 0, i.count ? i.count.t : 0]);
    return o;
  };
  RG.Race.prototype.restore = function (o) {
    if (!o) return;
    for (const k of JKEYS) this[k] = Array.isArray(o[k]) ? o[k].slice() : o[k];
    if (o.arm && this.G)
      o.arm.forEach((a, i) => {
        const inf = this.G.infos[i];
        if (!inf) return;
        inf.lastPos = a[0];
        inf.lastNeg = a[1];
        inf.count = a[2] ? { c: a[2], t: a[3] } : null;
      });
  };
  const _reset = RG.Race.prototype.reset;
  RG.Race.prototype.reset = function () {
    _reset.call(this);
    this.invalid = false;
    this.missed = [];
    this.lapInvalid = [];
    this.chain = null;
    if (this.G) for (const i of this.G.infos) Object.assign(i, { lastPos: -1e9, lastNeg: -1e9, count: null });
  };

  // ------------------------------------------------------------------ geometry helpers: a clearance field over the colliders
  // dist(p): metres to the nearest collider (a 1 m hash of the prims' boxes); the ground plane counts as y = 0 unless a hole
  function field(prims) {
    const C = 1,
      cells = new Map();
    for (const P of prims) {
      const a = P.aabb;
      if (!a) continue;
      const big = (a.max.x - a.min.x) * (a.max.y - a.min.y) * (a.max.z - a.min.z) > 4e4;
      if (big) continue; // a whole-map box: nothing to fly near
      for (let i = Math.floor((a.min.x - 1) / C); i <= Math.floor((a.max.x + 1) / C); i++)
        for (let j = Math.floor((a.min.y - 1) / C); j <= Math.floor((a.max.y + 1) / C); j++)
          for (let k = Math.floor((a.min.z - 1) / C); k <= Math.floor((a.max.z + 1) / C); k++) {
            const key = i + ',' + j + ',' + k;
            if (!cells.has(key)) cells.set(key, []);
            cells.get(key).push(P);
          }
    }
    const dist = p => {
      let d = 1;
      const L = cells.get(Math.floor(p.x / C) + ',' + Math.floor(p.y / C) + ',' + Math.floor(p.z / C));
      if (L) for (const P of L) d = Math.min(d, S.primDist(P, p));
      return Math.min(d, p.y);
    };
    const grad = p => {
      const e = 0.02,
        g = v3(
          dist(v3(p.x + e, p.y, p.z)) - dist(v3(p.x - e, p.y, p.z)),
          dist(v3(p.x, p.y + e, p.z)) - dist(v3(p.x, p.y - e, p.z)),
          dist(v3(p.x, p.y, p.z + e)) - dist(v3(p.x, p.y, p.z - e))
        );
      const L = len(g);
      return L > 1e-9 ? mul(g, 1 / L) : v3(0, 1, 0);
    };
    return { dist, grad };
  }

  // ------------------------------------------------------------------ 3. the logical path: gate to gate, bent through each opening
  // each step: its centre, the way it is flown (cp.fwd, the other way for '!', toward the next for both-way gates)
  // a point surely inside an opening: the middle of its biggest piece (a shaped opening's average can fall outside it)
  function openCentre(cp) {
    if (cp.circle || !cp.polys || cp.polys.length < 2) return RG.centreOf(cp);
    let best = null,
      ba = -1;
    for (const P of cp.polys) {
      const xs = P.map(q => q[0]),
        ys = P.map(q => q[1]),
        a = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
      if (a > ba) {
        ba = a;
        best = P;
      }
    }
    const x = best.reduce((t, q) => t + q[0], 0) / best.length,
      y = best.reduce((t, q) => t + q[1], 0) / best.length;
    return add(cp.o, add(mul(cp.right, x * cp.s), mul(cp.up, y * cp.s)));
  }
  function stepFrames(B) {
    const seq = B.seq,
      cs = seq.map(st => openCentre(st.cps[0]));
    return seq.map((st, i) => {
      const cp = st.cps[0],
        nx = cs[(i + 1) % cs.length],
        pv = cs[(i - 1 + cs.length) % cs.length];
      let d = mul(cp.fwd, stepWay(st));
      if (cp.both) {
        const want = sub(nx, pv);
        if (dot(want, d) < 0) d = mul(d, -1);
      }
      return { c: cs[i], d, cp, st };
    });
  }
  const herm = (p0, m0, p1, m1, u) => {
    const u2 = u * u,
      u3 = u2 * u;
    return add(add(mul(p0, 2 * u3 - 3 * u2 + 1), mul(m0, u3 - 2 * u2 + u)), add(mul(p1, -2 * u3 + 3 * u2), mul(m1, u3 - u2)));
  };
  // straight through each opening (LOGICAL_RUN either side, so the path really crosses its plane the right way), a Hermite curve
  // between one gate's exit and the next one's entry
  const LOGICAL_RUN = 0.2;
  function logicalPath(B, step = LINE.step, opts = {}) {
    const F = stepFrames(B),
      n = F.length,
      legs = B.loop ? n : n - 1,
      pts = [],
      gate = [],
      e = LOGICAL_RUN;
    if (n < 2) return { pts: F.map(f => f.c), gate: F.map((_, i) => i), loop: B.loop };
    const run = (a, b) => {
      const m = Math.max(1, Math.round(len(sub(b, a)) / step));
      for (let j = 0; j < m; j++) pts.push(lerp3(a, b, j / m));
    };
    if (!B.loop) run(add(F[0].c, mul(F[0].d, -e)), F[0].c);
    for (let i = 0; i < legs; i++) {
      const a = F[i],
        b = F[(i + 1) % n],
        A = add(a.c, mul(a.d, e)),
        Bq = add(b.c, mul(b.d, -e));
      gate[i] = pts.length;
      run(a.c, A);
      const D = len(sub(Bq, A)),
        k = clamp(D * 1.2, 0.6, 6),
        m = Math.max(2, Math.ceil((D * 1.3) / step)),
        leg = [];
      for (let j = 0; j < m; j++) leg.push(herm(A, mul(a.d, k), Bq, mul(b.d, k), j / m));
      // a curve through another opening or into something: go round it through the air grid instead
      let bad = false;
      if (opts.air !== false) {
        const fl = opts.fld || (opts.fld = field([...(opts.extraPrims || []), ...B.prims]));
        for (let j = 0; j < leg.length && !bad; j++) {
          const p = leg[j],
            q = j + 1 < leg.length ? leg[j + 1] : Bq;
          if (fl.dist(p) < 0.04) bad = true;
          for (const st of B.seq) for (const cp of st.cps) if (!bad && RG.crossing(cp, p, q)) bad = true;
        }
      }
      let way = null;
      if (bad) {
        const air = airGrid(B, opts.extraPrims, 0.06);
        way = air && airPath(air, A, Bq);
      }
      if (way) {
        for (let j = 0; j + 1 < way.length; j++) run(way[j], way[j + 1]);
      } else pts.push(...leg);
      run(Bq, b.c);
    }
    if (!B.loop) {
      gate[n - 1] = pts.length;
      pts.push(F[n - 1].c);
      pts.push(add(F[n - 1].c, mul(F[n - 1].d, e)));
    }
    return { pts, gate, loop: B.loop };
  }

  // ------------------------------------------------------------------ 4. the generated line
  const LINE = {
    step: 0.25,
    iters: 160,
    clear: 0.12,
    inset: 0.09,
    floor: 0.15,
    aLat: 25,
    vCap: 6,
    vMin: 1.2,
    aAcc: 12,
    aBrake: 15,
    wMin: 0.15,
    wMax: 1,
    every: 1,
    maxPts: 4000
  };
  // keep a gate's sample inside its opening (inset), on its plane
  function intoOpening(cp, p, inset) {
    const d = sub(p, cp.o);
    let x = dot(d, cp.right) / cp.s,
      y = dot(d, cp.up) / cp.s;
    const m = inset / cp.s,
      inside = (a, b) =>
        RG.inOpening(cp, a + m, b) && RG.inOpening(cp, a - m, b) && RG.inOpening(cp, a, b + m) && RG.inOpening(cp, a, b - m);
    const c0 = openCentre(cp),
      cl = sub(c0, cp.o),
      cx = dot(cl, cp.right) / cp.s,
      cy = dot(cl, cp.up) / cp.s;
    let f = 0;
    while (!inside(x, y) && f < 1) {
      f = Math.min(1, f + 0.1);
      x = x + (cx - x) * 0.25;
      y = y + (cy - y) * 0.25;
    }
    if (!inside(x, y)) {
      x = cx;
      y = cy;
    }
    return add(cp.o, add(mul(cp.right, x * cp.s), mul(cp.up, y * cp.s)));
  }
  // the generated line: relaxed as far as it still flies every gate in order and clear of things (checked by the judge itself),
  // less and less relaxed until it does; the logical path with a speed profile at worst
  function genLine(B, opts = {}) {
    let last = null;
    for (const iters of opts.iters != null ? [opts.iters] : [LINE.iters, 60, 20, 0]) {
      const l = genLine1(B, { ...opts, iters });
      if (!l) return null;
      last = l;
      const c = lineCheck(B, l, opts.extraPrims);
      if (c.ok) return { ...l, relax: iters };
    }
    // the logical path itself, if that flies clean
    const lg = logicalLine(B, opts.extraPrims);
    if (lg && lineCheck(B, lg, opts.extraPrims).ok) return { ...lg, source: 'generated', relax: -1 };
    return last && { ...last, relax: 0, unchecked: true };
  }
  function genLine1(B, opts = {}) {
    const ITER = opts.iters ?? LINE.iters;
    const L0 = logicalPath(B, LINE.step, { extraPrims: opts.extraPrims }),
      P = L0.pts.map(p => v3(p.x, p.y, p.z)),
      N = P.length;
    if (N < 3) return null;
    const F = stepFrames(B),
      fld = field([...(opts.extraPrims || []), ...B.prims]),
      gateAt = new Map();
    L0.gate.forEach((si, k) => gateAt.set(si, k));
    const pin = new Map(); // sample index -> step frame
    L0.gate.forEach((idx, k) => pin.set(idx, F[k]));
    const wrap = i => (L0.loop ? (i + N) % N : clamp(i, 0, N - 1));
    for (let it = 0; it < ITER; it++) {
      const Q = P.map(p => v3(p.x, p.y, p.z));
      for (let i = 0; i < N; i++) {
        if (!L0.loop && (i === 0 || i === N - 1)) continue;
        const a = P[wrap(i - 1)],
          b = P[wrap(i + 1)],
          mid = mul(add(a, b), 0.5);
        Q[i] = lerp3(P[i], mid, 0.5);
      }
      for (let i = 0; i < N; i++) {
        let q = Q[i];
        const f = pin.get(i);
        if (f) q = intoOpening(f.cp, q, LINE.inset);
        else {
          // the samples near a gate stay on its entry / exit side, further out the further they are (a pass straight through: the
          // judge's arming wants the quad 15 cm back before a repeated opening counts again)
          for (let k = 1; k <= 3; k++) {
            const want = Math.min(0.2, 0.07 * k),
              fb = pin.get(wrap(i + k)),
              fa = pin.get(wrap(i - k));
            if (fb) {
              const z = dot(sub(q, fb.c), fb.d);
              if (z > -want) q = add(q, mul(fb.d, -want - z));
            }
            if (fa) {
              const z = dot(sub(q, fa.c), fa.d);
              if (z < want) q = add(q, mul(fa.d, want - z));
            }
          }
          if (it % 4 === 3 || it === ITER - 1) {
            const d = fld.dist(q);
            if (d < LINE.clear) q = add(q, mul(fld.grad(q), LINE.clear - d));
          }
          if (q.y < LINE.floor) q = v3(q.x, LINE.floor, q.z);
        }
        P[i] = q;
      }
    }
    // speed from curvature, then acceleration and braking limits (twice round a loop)
    const v = new Array(N).fill(LINE.vCap),
      ds = i => len(sub(P[wrap(i + 1)], P[i])) || 1e-3;
    for (let i = 0; i < N; i++) {
      if (!L0.loop && (i === 0 || i === N - 1)) continue;
      const a = P[wrap(i - 2)],
        b = P[i],
        c = P[wrap(i + 2)],
        A = len(sub(b, a)),
        Bl = len(sub(c, b)),
        C = len(sub(c, a)),
        area = len(cross(sub(b, a), sub(c, a))) / 2,
        r = area > 1e-9 ? (A * Bl * C) / (4 * area) : 1e9;
      v[i] = clamp(Math.sqrt(LINE.aLat * r), LINE.vMin, LINE.vCap);
    }
    for (let pass = 0; pass < (L0.loop ? 2 : 1); pass++) {
      for (let i = 1; i < N + (L0.loop ? 1 : 0); i++) {
        const k = wrap(i),
          j = wrap(i - 1);
        v[k] = Math.min(v[k], Math.sqrt(v[j] * v[j] + 2 * LINE.aAcc * ds(j)));
      }
      for (let i = N - 2; i >= (L0.loop ? -1 : 0); i--) {
        const k = wrap(i),
          j = wrap(i + 1);
        v[k] = Math.min(v[k], Math.sqrt(v[j] * v[j] + 2 * LINE.aBrake * ds(k)));
      }
    }
    // control points: every LINE.every-th sample and every gate sample
    const keep = new Set();
    for (let i = 0; i < N; i += LINE.every) keep.add(i);
    for (const g of L0.gate) for (let k = -2; k <= 2; k++) keep.add(L0.loop ? (g + k + N) % N : clamp(g + k, 0, N - 1)); // a gate and its neighbours: the spline crosses its plane square
    if (!L0.loop) keep.add(N - 1);
    const idx = [...keep].filter(i => i >= 0 && i < N).sort((a, b) => a - b),
      r3 = x => +x.toFixed(3);
    const pts = idx.map(i => [
      r3(P[i].x),
      r3(P[i].y),
      r3(P[i].z),
      +v[i].toFixed(2),
      +clamp(fld.dist(P[i]), LINE.wMin, LINE.wMax).toFixed(2)
    ]);
    const anchors = L0.gate.map((g, si) => ({ step: si, at: idx.indexOf(g) }));
    return { v: 1, source: 'generated', pts, anchors, loop: L0.loop };
  }
  // the logical path as a line (when there is nothing better): speeds from the same curvature rule
  function logicalLine(B, extraPrims) {
    const L0 = logicalPath(B, 0.5, { extraPrims });
    if (L0.pts.length < 2) return null;
    return {
      v: 1,
      source: 'logical',
      pts: L0.pts.map(p => [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3), 3, 0.4]),
      anchors: L0.gate.map((g, si) => ({ step: si, at: g })),
      loop: L0.loop
    };
  }
  // a stored line, cleaned (untrusted)
  function cleanLine(l) {
    if (!l || typeof l !== 'object' || !Array.isArray(l.pts)) return undefined;
    const pts = l.pts
      .filter(q => Array.isArray(q) && q.length >= 3 && q.slice(0, 5).every(fin))
      .slice(0, LINE.maxPts)
      .map(q =>
        [
          clamp(q[0], -500, 500),
          clamp(q[1], -5, 100),
          clamp(q[2], -500, 500),
          clamp(fin(q[3]) ? q[3] : 3, 0.3, 30),
          clamp(fin(q[4]) ? q[4] : 0.4, 0.05, 3)
        ].map(x => +x.toFixed(3))
      );
    if (pts.length < 2) return undefined;
    const anchors = (Array.isArray(l.anchors) ? l.anchors : [])
      .filter(a => a && Number.isInteger(a.step) && Number.isInteger(a.at) && a.step >= 0 && a.step < 400 && a.at >= 0 && a.at < pts.length)
      .slice(0, 400)
      .map(a => ({ step: a.step, at: a.at }));
    const source = ['generated', 'painted', 'pilots', 'event', 'logical'].includes(l.source) ? l.source : 'painted';
    return { v: 1, source, pts, anchors, loop: l.loop !== false };
  }
  const GUIDE_STRENGTH = ['beginner', 'normal', 'minimal', 'off'];
  function cleanGuide(g) {
    if (!g || typeof g !== 'object') return undefined;
    return {
      strength: GUIDE_STRENGTH.includes(g.strength) ? g.strength : 'normal',
      fadeAfterLaps: clamp(Math.round(fin(g.fadeAfterLaps) ? g.fadeAfterLaps : 3), 1, 20)
    };
  }
  // the line as dense samples: Catmull-Rom through the control points, with speed, width, distance along and the turn ahead
  function lineSamples(line, step = 0.1) {
    if (!line || !line.pts || line.pts.length < 2) return null;
    const C = line.pts.map(q => ({ p: v3(q[0], q[1], q[2]), v: q[3], w: q[4] })),
      n = C.length,
      loop = line.loop !== false,
      at = i => C[loop ? (i + n) % n : clamp(i, 0, n - 1)];
    const pos = [],
      sp = [],
      wd = [],
      seg = [];
    const segs = loop ? n : n - 1;
    for (let i = 0; i < segs; i++) {
      const p0 = at(i - 1).p,
        p1 = at(i).p,
        p2 = at(i + 1).p,
        p3 = at(i + 2).p,
        D = len(sub(p2, p1)),
        m = Math.max(1, Math.ceil(D / step));
      for (let j = 0; j < m; j++) {
        const u = j / m,
          u2 = u * u,
          u3 = u2 * u;
        const q = mul(
          add(
            add(mul(p1, 2), mul(sub(p2, p0), u)),
            add(mul(add(sub(mul(p0, 2), mul(p1, 5)), sub(mul(p2, 4), p3)), u2), mul(add(sub(mul(p1, 3), p0), sub(p3, mul(p2, 3))), u3))
          ),
          0.5
        );
        pos.push(q);
        sp.push(at(i).v + (at(i + 1).v - at(i).v) * u);
        wd.push(at(i).w + (at(i + 1).w - at(i).w) * u);
        seg.push(i);
      }
    }
    if (!loop) {
      pos.push(C[n - 1].p);
      sp.push(C[n - 1].v);
      wd.push(C[n - 1].w);
      seg.push(n - 1);
    }
    const N = pos.length,
      s = [0];
    for (let i = 1; i < N; i++) s.push(s[i - 1] + len(sub(pos[i], pos[i - 1])));
    const total = s[N - 1] + (loop ? len(sub(pos[0], pos[N - 1])) : 0);
    const tan = pos.map((p, i) =>
      norm(sub(pos[loop ? (i + 1) % N : Math.min(N - 1, i + 1)], pos[loop ? (i - 1 + N) % N : Math.max(0, i - 1)]))
    );
    // how sharply the line turns within 3 m ahead (Normal guidance draws the ribbon only there)
    const turn = new Array(N).fill(0),
      k30 = Math.max(1, Math.round(3 / step));
    for (let i = 0; i < N; i++) {
      const j = loop ? (i + k30) % N : Math.min(N - 1, i + k30);
      turn[i] = Math.acos(clamp(dot(tan[i], tan[j]), -1, 1)) / (Math.PI / 180);
    }
    return { pos, v: sp, w: wd, s, tan, turn, seg, total, loop, step };
  }
  // the nearest sample to p, searched near a previous index (progress along the lap); a full search when lost
  function lineNearest(L, p, hint = -1, span = 40) {
    const N = L.pos.length;
    let bi = -1,
      bd = 1e9;
    const test = i => {
      const q = L.pos[i],
        d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 + (q.z - p.z) ** 2;
      if (d < bd) {
        bd = d;
        bi = i;
      }
    };
    if (hint >= 0) for (let k = -span; k <= span * 2; k++) test(L.loop ? (((hint + k) % N) + N) % N : clamp(hint + k, 0, N - 1));
    if (bi < 0 || Math.sqrt(bd) > 2) for (let i = 0; i < N; i++) test(i);
    return { i: bi, d: Math.sqrt(bd) };
  }
  // the line a track flies: its own, else the generated one (cached by the caller), else the logical path
  function lineFor(B, cache) {
    const l = cleanLine(B.track.line);
    if (l) return l;
    if (cache) return cache;
    return logicalLine(B);
  }
  // after gates moved: re-fit the stretches whose gate moved (anchors), keeping the author's line elsewhere
  function fitToGates(B, line) {
    const l = cleanLine(line);
    if (!l) return genLine(B);
    const F = stepFrames(B),
      pts = l.pts.map(q => q.slice());
    let moved = 0;
    for (const a of l.anchors) {
      const f = F[a.step];
      if (!f) continue;
      const q = pts[a.at],
        p = v3(q[0], q[1], q[2]),
        np = intoOpening(f.cp, add(p, mul(f.d, -dot(sub(p, f.c), f.d))), LINE.inset),
        d = sub(np, p);
      if (len(d) < 0.02) continue;
      moved++;
      // move the anchor and spread the move over the points up to the neighbouring anchors
      const ats = l.anchors.map(x => x.at).sort((x, y) => x - y),
        lo = ats.filter(x => x < a.at).pop() ?? 0,
        hi = ats.find(x => x > a.at) ?? pts.length - 1;
      for (let i = lo + 1; i < hi; i++) {
        const f2 = i <= a.at ? (i - lo) / Math.max(1, a.at - lo) : (hi - i) / Math.max(1, hi - a.at);
        pts[i][0] = +(pts[i][0] + d.x * f2).toFixed(3);
        pts[i][1] = +(pts[i][1] + d.y * f2).toFixed(3);
        pts[i][2] = +(pts[i][2] + d.z * f2).toFixed(3);
      }
    }
    return { ...l, pts, moved };
  }
  // paint: blend a stroke into the line (a soft brush, falloff in metres)
  function paintLine(line, stroke, falloff = 1) {
    const l = cleanLine(line);
    if (!l || !Array.isArray(stroke) || stroke.length < 2) return l;
    const pts = l.pts.map(q => q.slice());
    for (const q of pts) {
      const p = v3(q[0], q[1], q[2]);
      let bd = 1e9,
        bp = null;
      for (let i = 0; i + 1 < stroke.length; i++) {
        const a = stroke[i],
          b = stroke[i + 1],
          ab = sub(b, a),
          L2 = dot(ab, ab),
          u = L2 ? clamp(dot(sub(p, a), ab) / L2, 0, 1) : 0,
          c = add(a, mul(ab, u)),
          d = len(sub(p, c));
        if (d < bd) {
          bd = d;
          bp = c;
        }
      }
      if (bd >= falloff) continue;
      const f = 0.5 + 0.5 * Math.cos((Math.PI * bd) / falloff);
      q[0] = +(q[0] + (bp.x - q[0]) * f).toFixed(3);
      q[1] = +(q[1] + (bp.y - q[1]) * f).toFixed(3);
      q[2] = +(q[2] + (bp.z - q[2]) * f).toFixed(3);
    }
    return { ...l, pts, source: 'painted' };
  }
  // does the line go through every opening, in route order, the right way, and stay clear of geometry
  function lineCheck(B, line, extraPrims) {
    const L = lineSamples(line, 0.05),
      out = { ok: true, gates: [], clear: [] };
    if (!L) return { ok: false, gates: [], clear: [], none: true };
    const R = new RG.Race(B, { mode: 'hotlaps' }),
      ev = [],
      N = L.pos.length;
    // fly it from a little before the start (the line starts on the start's plane), round once and through the start again
    const k0 = L.loop ? N - Math.min(N - 1, 20) : 0,
      pre = L.loop ? null : sub(L.pos[0], mul(L.tan[0], 1));
    if (pre) ev.push(...R.step(pre, L.pos[0], 0));
    const n2 = L.loop ? N + 20 + (N - k0) : N;
    for (let k = k0 + 1; k < k0 + n2; k++) {
      const a = L.pos[(k - 1) % N],
        b = L.pos[k % N];
      ev.push(...R.step(a, b, k * 0.01));
      if (ev.some(e => e.type === 'lap' || e.type === 'finish')) break;
    }
    if (!L.loop) ev.push(...R.step(L.pos[N - 1], add(L.pos[N - 1], mul(L.tan[N - 1], 1)), n2 * 0.01));
    const missed = new Set(ev.filter(e => e.type === 'skip').flatMap(e => e.missed));
    const wrong = new Set(ev.filter(e => e.type === 'wrong').map(e => e.i));
    out.gates = B.seq.map((st, i) => ({ i, eid: st.eid, missed: missed.has(i), wrong: wrong.has(i) }));
    const lapped = ev.some(e => e.type === 'lap' || e.type === 'finish');
    if (!lapped || missed.size || wrong.size) out.ok = false;
    out.lapped = lapped;
    const fld = field([...(extraPrims || []), ...B.prims]);
    let run = null;
    for (let i = 0; i < N; i += 2) {
      const d = fld.dist(L.pos[i]);
      if (d < 0.03) {
        if (!run) run = { s: L.s[i], i, d };
        run.d = Math.min(run.d, d);
      } else if (run) {
        out.clear.push(run);
        run = null;
      }
    }
    if (run) out.clear.push(run);
    if (out.clear.length) out.ok = false;
    return out;
  }

  // ------------------------------------------------------------------ 2. validation: three tiers, each finding with a fix where one exists
  // tiers: 'error' (blocks racing and publishing; test fly still works), 'warning' (blocks publishing), 'note'
  const VOX = 0.1;
  // reachability: a 10 cm grid of the air round the track (gates + 3 m), flood-filled from the start's entry side
  function airGrid(B, extraPrims, margin = 0.03) {
    const ck = 'air' + margin;
    if (B[ck] !== undefined) return B[ck];
    return (B[ck] = airGrid0(B, extraPrims, margin));
  }
  function airGrid0(B, extraPrims, margin) {
    const ps = B.seq.flatMap(st => st.cps.map(cp => ({ o: RG.centreOf(cp), r: cpReach(cp) })));
    if (!ps.length) return null;
    const lo = v3(Math.min(...ps.map(p => p.o.x - p.r)) - 3, 0, Math.min(...ps.map(p => p.o.z - p.r)) - 3),
      hi = v3(
        Math.max(...ps.map(p => p.o.x + p.r)) + 3,
        Math.min(B.ceiling || 30, Math.max(...ps.map(p => p.o.y + p.r)) + 3),
        Math.max(...ps.map(p => p.o.z + p.r)) + 3
      );
    const nx = Math.ceil((hi.x - lo.x) / VOX),
      ny = Math.max(1, Math.ceil((hi.y - lo.y) / VOX)),
      nz = Math.ceil((hi.z - lo.z) / VOX);
    if (nx * ny * nz > 1.2e7) return null; // too big to grid: skip the check
    const G = new Uint8Array(nx * ny * nz),
      id = (i, j, k) => i + nx * (j + ny * k),
      cen = (i, j, k) => v3(lo.x + (i + 0.5) * VOX, lo.y + (j + 0.5) * VOX, lo.z + (k + 0.5) * VOX);
    for (const P of [...(extraPrims || []), ...B.prims]) {
      const a = P.aabb;
      if (!a) continue;
      const i0 = Math.max(0, Math.floor((a.min.x - lo.x) / VOX)),
        i1 = Math.min(nx - 1, Math.floor((a.max.x - lo.x) / VOX)),
        j0 = Math.max(0, Math.floor((a.min.y - lo.y) / VOX)),
        j1 = Math.min(ny - 1, Math.floor((a.max.y - lo.y) / VOX)),
        k0 = Math.max(0, Math.floor((a.min.z - lo.z) / VOX)),
        k1 = Math.min(nz - 1, Math.floor((a.max.z - lo.z) / VOX));
      if (i1 < i0 || j1 < j0 || k1 < k0 || (i1 - i0 + 1) * (j1 - j0 + 1) * (k1 - k0 + 1) > 3e6) continue;
      for (let k = k0; k <= k1; k++)
        for (let j = j0; j <= j1; j++)
          for (let i = i0; i <= i1; i++) {
            const q = id(i, j, k);
            if (!G[q] && S.primDist(P, cen(i, j, k)) < margin) G[q] = 1;
          }
    }
    const cellOf = p => [Math.floor((p.x - lo.x) / VOX), Math.floor((p.y - lo.y) / VOX), Math.floor((p.z - lo.z) / VOX)];
    const inside = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz;
    // the openings themselves (2): a path between gates never goes through another opening
    const op = new Uint8Array(nx * ny * nz);
    for (const st of B.seq)
      for (const cp of st.cps) {
        const r = cpReach(cp),
          o = cp.o;
        const [i0, j0, k0] = cellOf(v3(o.x - r - 0.1, o.y - r - 0.1, o.z - r - 0.1)),
          [i1, j1, k1] = cellOf(v3(o.x + r + 0.1, o.y + r + 0.1, o.z + r + 0.1));
        for (let k = Math.max(0, k0); k <= Math.min(nz - 1, k1); k++)
          for (let j = Math.max(0, j0); j <= Math.min(ny - 1, j1); j++)
            for (let i = Math.max(0, i0); i <= Math.min(nx - 1, i1); i++) {
              const c = cen(i, j, k),
                d = sub(c, cp.o);
              if (Math.abs(dot(d, cp.fwd)) > 0.06) continue;
              if (RG.inOpening(cp, dot(d, cp.right) / cp.s, dot(d, cp.up) / cp.s)) op[id(i, j, k)] = 1;
            }
      }
    return { G, op, lo, nx, ny, nz, id, cen, cellOf, inside };
  }
  // a way from a to b through free air that crosses no opening (breadth first on the grid), then pulled straight where it can be
  function airPath(A, a, b) {
    const { G, op, nx, ny, nz, id, cen, cellOf, inside } = A;
    const ca = cellOf(a),
      cb = cellOf(b);
    if (!inside(...ca) || !inside(...cb)) return null;
    const free = q => !G[q] && !op[q];
    const sA = id(...ca),
      sB = id(...cb);
    // search only a box round the two ends (2 m margin)
    const m = 20,
      bi0 = Math.max(0, Math.min(ca[0], cb[0]) - m),
      bi1 = Math.min(nx - 1, Math.max(ca[0], cb[0]) + m),
      bj0 = Math.max(0, Math.min(ca[1], cb[1]) - m),
      bj1 = Math.min(ny - 1, Math.max(ca[1], cb[1]) + m),
      bk0 = Math.max(0, Math.min(ca[2], cb[2]) - m),
      bk1 = Math.min(nz - 1, Math.max(ca[2], cb[2]) + m);
    const prev = new Map([[sA, -1]]),
      Q = [sA];
    let found = false;
    for (let h = 0; h < Q.length && !found; h++) {
      const q = Q[h],
        i = q % nx,
        j = Math.floor(q / nx) % ny,
        k = Math.floor(q / (nx * ny));
      for (const [x, y, z] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        const I = i + x,
          J = j + y,
          K = k + z;
        if (I < bi0 || I > bi1 || J < bj0 || J > bj1 || K < bk0 || K > bk1) continue;
        const r = id(I, J, K);
        if (prev.has(r)) continue;
        if (r !== sB && !free(r)) continue;
        prev.set(r, q);
        if (r === sB) {
          found = true;
          break;
        }
        Q.push(r);
      }
    }
    if (!found) return null;
    const cells = [];
    for (let q = sB; q !== -1; q = prev.get(q)) cells.push(q);
    cells.reverse();
    const pts = cells.map(q => cen(q % nx, Math.floor(q / nx) % ny, Math.floor(q / (nx * ny))));
    pts[0] = a;
    pts[pts.length - 1] = b;
    // pull it straight: from each point, the furthest point seen in a straight line through free cells
    const clear = (p, q) => {
      const n = Math.max(1, Math.ceil(len(sub(q, p)) / 0.04));
      for (let s = 1; s < n; s++) {
        const c = cellOf(lerp3(p, q, s / n));
        if (!inside(...c) || !free(id(...c))) return false;
      }
      return true;
    };
    const out = [pts[0]];
    let i = 0;
    while (i < pts.length - 1) {
      let j = pts.length - 1;
      while (j > i + 1 && !clear(pts[i], pts[j])) j--;
      out.push(pts[j]);
      i = j;
    }
    return out;
  }
  function reach(B, extraPrims) {
    const A = airGrid(B, extraPrims);
    if (!A) return null;
    const { G, lo, nx, ny, nz, id, cen, cellOf, inside } = A;
    void lo;
    void cen;
    const F = stepFrames(B);
    const seed = F.length ? add(F[0].c, mul(F[0].d, -0.6)) : B.spawn.pos;
    let [si, sj, sk] = cellOf(seed);
    si = clamp(si, 0, nx - 1);
    sj = clamp(sj, 0, ny - 1);
    sk = clamp(sk, 0, nz - 1);
    const seen = new Uint8Array(nx * ny * nz),
      Q = new Int32Array(nx * ny * nz);
    let qh = 0,
      qt = 0;
    if (!G[id(si, sj, sk)]) {
      seen[id(si, sj, sk)] = 1;
      Q[qt++] = id(si, sj, sk);
    }
    while (qh < qt) {
      const q = Q[qh++],
        i = q % nx,
        j = Math.floor(q / nx) % ny,
        k = Math.floor(q / (nx * ny));
      for (const [a, b, c] of [
        [1, 0, 0],
        [-1, 0, 0],
        [0, 1, 0],
        [0, -1, 0],
        [0, 0, 1],
        [0, 0, -1]
      ]) {
        const I = i + a,
          J = j + b,
          K = k + c;
        if (!inside(I, J, K)) continue;
        const r = id(I, J, K);
        if (seen[r] || G[r]) continue;
        seen[r] = 1;
        Q[qt++] = r;
      }
    }
    const steps = F.map(f => {
      const [i, j, k] = cellOf(f.c);
      if (!inside(i, j, k)) return { reached: true, solid: false };
      // any free cell within 6 cm of the centre (a 25 cm gate is open there even if the centre cell grazes a pipe)
      let reached = false,
        solid = true;
      for (let a = -1; a <= 1; a++)
        for (let b = -1; b <= 1; b++)
          for (let c = -1; c <= 1; c++) {
            if (!inside(i + a, j + b, k + c)) continue;
            const r = id(i + a, j + b, k + c);
            if (!G[r]) solid = false;
            if (seen[r]) reached = true;
          }
      return { reached, solid };
    });
    return { steps, cells: nx * ny * nz, seedFree: qt > 0 };
  }
  function validate(B, opts = {}) {
    const T = B.track,
      out = [],
      add1 = (tier, code, text, ids, fix) => out.push({ tier, code, text, ids: ids || [], fix: fix || null });
    // what the old checklist says, by tier
    const old = RG.checks(B);
    for (const c of old.checks) {
      if (c.level === 'pass') continue;
      const tier = c.level === 'fail' ? 'error' : c.level === 'warn' ? 'warning' : 'note';
      const code = /No start/.test(c.text)
        ? 'no-start'
        : /More than one start/.test(c.text)
          ? 'starts'
          : /Only \d+ gate/.test(c.text)
            ? 'few-gates'
            : /smaller than/.test(c.text)
              ? 'small'
              : /float/.test(c.text)
                ? 'floating'
                : /through each other/.test(c.text)
                  ? 'clash'
                  : /walls or the ceiling/.test(c.text)
                    ? 'outside'
                    : /ceiling/.test(c.text)
                      ? 'ceiling'
                      : /floor/.test(c.text)
                        ? 'cushion'
                        : /prop wash/.test(c.text)
                          ? 'wash'
                          : /bigger/.test(c.text)
                            ? 'big'
                            : 'check';
      const fix = code === 'no-start' && /No start/.test(c.text) ? 'addStart' : code === 'starts' ? 'oneStart' : null;
      add1(tier, code, c.text, c.ids, fix);
    }
    // route ids that name nothing (a raw track: cleanTrack drops them)
    const els = new Set(T.elements.map(e => e.id)),
      dead = (T.route || []).filter(s => typeof s !== 'string' || !els.has(s.replace(/!$/, '')));
    if (dead.length)
      add1(
        'error',
        'dead-route',
        `${dead.length} step${dead.length > 1 ? 's' : ''} in the route name${dead.length > 1 ? '' : 's'} nothing`,
        [],
        'dropDeadRoute'
      );
    // strict laps: every gate must be in the route
    if (T.strict) {
      const inRoute = new Set((T.route || []).map(s => String(s).replace(/!$/, '')));
      const loose = T.elements
        .filter(
          e =>
            RG.CATALOG[e.type] &&
            RG.CATALOG[e.type].gate &&
            !e.hidden &&
            !RG.CATALOG[e.type].start &&
            !RG.CATALOG[e.type].finish &&
            !inRoute.has(e.id)
        )
        .map(e => e.id);
      if (loose.length)
        add1(
          'error',
          'unlisted',
          `${loose.length} gate${loose.length > 1 ? 's are' : ' is'} not in the route (strict laps)`,
          loose,
          'appendUnlisted'
        );
    }
    // two openings in the same place facing the same way: a pass would be ambiguous
    const cps = [];
    B.seq.forEach(st => st.cps.forEach(cp => cps.push({ cp, eid: st.eid })));
    const ovl = [];
    for (let i = 0; i < cps.length; i++)
      for (let j = i + 1; j < cps.length; j++) {
        const a = cps[i],
          b = cps[j];
        if (a.eid === b.eid || a.cp === b.cp || a.cp.start || b.cp.start || a.cp.finish || b.cp.finish) continue; // a gate on the start line closes the lap
        const ca = RG.centreOf(a.cp),
          cb = RG.centreOf(b.cp);
        if (Math.abs(dot(a.cp.fwd, b.cp.fwd)) > 0.9 && Math.abs(dot(sub(cb, ca), a.cp.fwd)) < 0.3 && len(sub(cb, ca)) < 0.3)
          ovl.push(a.eid, b.eid);
      }
    if (ovl.length)
      add1(
        'warning',
        'overlap',
        `${ovl.length / 2} pair${ovl.length > 2 ? 's' : ''} of openings sit on top of each other (the route order decides which counts)`,
        [...new Set(ovl)]
      );
    // long legs and gates flown against the way they face
    const F = stepFrames(B),
      far = [],
      against = [];
    for (let i = 0; i + 1 < F.length + (B.loop ? 1 : 0); i++) {
      const a = F[i],
        b = F[(i + 1) % F.length],
        leg = sub(b.c, a.c);
      if (len(leg) > 25) far.push(b.st.eid);
      if (!b.cp.both && !b.st.start && !b.st.finish && len(leg) > 0.5 && dot(norm(leg), b.d) < Math.cos((150 * Math.PI) / 180))
        against.push(b.st.eid);
    }
    if (far.length)
      add1('warning', 'far', `${far.length} leg${far.length > 1 ? 's are' : ' is'} over 25 m between gates: add a gate between`, far);
    // a note, not a warning: a hairpin through a gate is a real layout; the fix flips the step when it was a mistake
    if (against.length)
      add1(
        'note',
        'against',
        `${against.length} gate${against.length > 1 ? 's face' : ' faces'} away from where the route arrives`,
        against,
        'faceGates'
      );
    // reachability and gates in solids (Make raceable / save; skipped while editing: opts.quick)
    if (!opts.quick) {
      const R = reach(B, opts.extraPrims);
      if (R) {
        const solid = [],
          cut = [];
        R.steps.forEach((s, i) => {
          if (s.solid) solid.push(B.seq[i].eid);
          else if (!s.reached && R.seedFree) cut.push(B.seq[i].eid);
        });
        if (!R.seedFree)
          add1('error', 'start-blocked', 'The way into the start is inside something solid', [B.seq[0] && B.seq[0].eid].filter(Boolean));
        if (solid.length)
          add1('error', 'in-solid', `${solid.length} opening${solid.length > 1 ? 's are' : ' is'} inside something solid`, [
            ...new Set(solid)
          ]);
        if (cut.length)
          add1(
            'error',
            'unreachable',
            `${new Set(cut).size} gate${cut.length > 1 ? 's' : ''} cannot be reached from the start (walled off)`,
            [...new Set(cut)]
          );
      }
    }
    // the line
    if (opts.line) {
      const lc = lineCheck(B, opts.line, opts.extraPrims);
      if (lc.none) add1('warning', 'no-line', 'No racing line yet', [], 'genLine');
      else {
        const bad = lc.gates.filter(g => g.missed || g.wrong).map(g => g.eid);
        if (!lc.lapped || bad.length)
          add1(
            'warning',
            'line-gates',
            bad.length
              ? `The racing line misses ${bad.length} gate${bad.length > 1 ? 's' : ''} or goes the wrong way`
              : 'The racing line does not make a lap',
            bad,
            'fitLine'
          );
        if (lc.clear.length)
          add1(
            'warning',
            'line-clear',
            `The racing line runs into something at ${lc.clear.length} place${lc.clear.length > 1 ? 's' : ''} (${lc.clear
              .map(c => c.s.toFixed(1) + ' m')
              .slice(0, 4)
              .join(', ')})`,
            [],
            'genLine'
          );
      }
    } else if (!T.line) add1('note', 'no-line', 'No authored racing line: pilots get a generated one', [], 'genLine');
    // the bot is a fair pilot in open rooms, not yet through tight PVC: what it could not hold is a note for the author
    if (opts.fly && !opts.fly.ok)
      add1(
        'note',
        'fly-line',
        `The bot could not hold the line at ${opts.fly.fails.length} place${opts.fly.fails.length > 1 ? 's' : ''} (${opts.fly.fails
          .map(f => f.s.toFixed(1) + ' m')
          .slice(0, 4)
          .join(', ')}): too tight at that speed`,
        [],
        'slowLine'
      );
    const errors = out.filter(f => f.tier === 'error'),
      warnings = out.filter(f => f.tier === 'warning');
    return {
      findings: out,
      errors: errors.length,
      warnings: warnings.length,
      notes: out.length - errors.length - warnings.length,
      raceable: !errors.length,
      publishable: !errors.length && !warnings.length,
      estimate: old.estimate
    };
  }
  // fixes: each takes a track (copied) and returns it changed. "Fix all safe" = the ones that move nothing more than 0.3 m.
  const SAFE_FIXES = ['dropDeadRoute', 'faceGates', 'oneStart', 'genLine', 'fitLine', 'appendUnlisted', 'nameSectors'];
  function applyFix(track, fix, ctx = {}) {
    const T = JSON.parse(JSON.stringify(track));
    const els = new Set(T.elements.map(e => e.id));
    if (fix === 'dropDeadRoute') T.route = (T.route || []).filter(s => typeof s === 'string' && els.has(s.replace(/!$/, '')));
    if (fix === 'appendUnlisted') T.route = RG.routeIds(T);
    if (fix === 'oneStart') {
      const st = T.elements.filter(e => e.type === 'start' && !e.hidden);
      st.slice(1).forEach(e => (e.hidden = true));
    }
    if (fix === 'addStart') {
      const B = RG.buildTrack(T, ctx.mapWorld),
        f = stepFrames(B)[0];
      if (f) {
        const p = add(f.c, mul(f.d, -1.5)),
          e = RG.newElement('start', { x: p.x, y: 0, z: p.z, ry: (Math.atan2(-f.d.x, -f.d.z) * 180) / Math.PI });
        T.elements.unshift(e);
      }
    }
    if (fix === 'faceGates') {
      // turn the route step round (id <-> id!) where the route arrives from the gate's back
      const B = RG.buildTrack(T, ctx.mapWorld),
        F = stepFrames(B),
        route = RG.routeIds(T);
      let k = 0;
      for (let i = 0; i < F.length; i++) {
        const st = F[i].st;
        if (st.start || st.finish) continue;
        const prev = F[(i - 1 + F.length) % F.length],
          leg = sub(F[i].c, prev.c);
        if (!F[i].cp.both && len(leg) > 0.5 && dot(norm(leg), F[i].d) < 0) {
          const r = route[k];
          if (r) route[k] = r.endsWith('!') ? r.slice(0, -1) : r + '!';
        }
        k++;
      }
      T.route = route;
    }
    if (fix === 'genLine' || fix === 'fitLine' || fix === 'slowLine') {
      const B = RG.buildTrack(T, ctx.mapWorld);
      if (fix === 'genLine' || !T.line) T.line = genLine(B, { extraPrims: ctx.extraPrims }) || undefined;
      else if (fix === 'fitLine') T.line = fitToGates(B, T.line);
      if (fix === 'slowLine' && T.line && ctx.fails)
        for (const f of ctx.fails) {
          // the control points within 2 m of the trouble: 20 % slower
          const L = lineSamples(T.line, 0.25),
            c = L.pos[clamp(Math.round(f.s / 0.25), 0, L.pos.length - 1)];
          for (const q of T.line.pts) if (Math.hypot(q[0] - c.x, q[1] - c.y, q[2] - c.z) < 2) q[3] = +Math.max(0.8, q[3] * 0.8).toFixed(2);
        }
      if (T.line) delete T.line.moved;
    }
    if (fix === 'nameSectors') {
      const B = RG.buildTrack(T, ctx.mapWorld),
        n = RG.sectorPlan(B).length;
      T.sectorNames = Array.from({ length: n }, (_, i) => (T.sectorNames && T.sectorNames[i]) || 'Sector ' + (i + 1));
    }
    return T;
  }
  function fixAllSafe(track, B, ctx = {}) {
    const v = validate(B, { quick: true });
    let T = track;
    const done = [];
    for (const f of v.findings)
      if (f.fix && SAFE_FIXES.includes(f.fix) && !done.includes(f.fix)) {
        T = applyFix(T, f.fix, ctx);
        done.push(f.fix);
      }
    if (!T.line) {
      T = applyFix(T, 'genLine', ctx);
      done.push('genLine');
    }
    if (!T.sectorNames) {
      T = applyFix(T, 'nameSectors', ctx);
      done.push('nameSectors');
    }
    return { track: T, done };
  }

  // ------------------------------------------------------------------ 6. the line autopilot: the bot flies the line with the real physics
  // Angle mode: a position and velocity loop on the line gives the thrust direction (tilt up to 65 deg), the throttle follows the thrust
  // asked for (a slow integral learns the hover), the nose follows the line. Recorded at 30 Hz like a pilot's lap, judged by the gate
  // judge; where it leaves the corridor it is put back on the line and that place is reported ("too tight at this speed").
  function physWorld(B, mapWorld) {
    const V = B.venue,
      map = B.track.venue.kind === 'map';
    return {
      ...(map && mapWorld ? mapWorld : {}),
      objs: map && mapWorld ? [...mapWorld.objs, ...B.objs] : [...(V.objs || []), ...B.objs],
      prims: map && mapWorld ? [...mapWorld.prims, ...B.prims] : B.prims,
      zones: map && mapWorld ? mapWorld.zones : V.zones || [],
      spawn: B.spawn,
      fields: B.fields,
      ceiling: B.ceiling,
      groundSurf: map ? null : V.floorSurf,
      raceTrack: true
    };
  }
  function flyLine(B, line, opts = {}) {
    const L = lineSamples(line, 0.05);
    if (!L) return null;
    const params = opts.params || S.buildDrone(S.PRESETS['Air65 Racing']),
      tune = {
        ...(opts.tune || S.defaultTune()),
        flightMode: 'angle',
        angleLimit: 65,
        angleStrength: 8,
        rcSmooth: 'off',
        batteryLife: false,
        rcLinkHz: 0,
        rcDelayMs: 0
      },
      W = opts.world || physWorld(B, opts.mapWorld),
      d = new S.Drone(params, tune, W),
      g = 9.81,
      speed = opts.speed ?? 0.5,
      dt = 0.001,
      N = L.pos.length;
    const R = new RG.Race(B, { mode: B.loop ? 'timeattack' : 'timeattack', laps: 1 });
    const start = L.pos[0],
      t0 = L.tan[0];
    const place = (i, vel) => {
      const p = L.pos[i],
        tn = L.tan[i],
        yaw = Math.atan2(-tn.x, -tn.z);
      d.reset({ pos: v3(p.x, p.y - 0.02, p.z), yaw }, true);
      d.vel = mul(tn, vel);
      d.armed = true;
    };
    // start 0.8 m back along the line, already moving
    {
      const back = sub(start, mul(t0, 0.8)),
        yaw = Math.atan2(-t0.x, -t0.z);
      d.reset({ pos: v3(back.x, back.y - 0.02, back.z), yaw }, true);
      d.vel = mul(t0, L.v[0] * speed);
      d.armed = true;
    }
    let idx = 0,
      hov = 0.35,
      t = 0,
      out = 0,
      lastRec = -1,
      yawT = Math.atan2(-t0.x, -t0.z);
    const frames = [],
      fails = [],
      ev = [],
      maxT = opts.maxT || Math.max(20, (L.total / 1.2) * 2 + 10);
    let recT0 = null,
      lapDone = false,
      prev = v3(d.pos.x, d.pos.y, d.pos.z);
    while (t < maxT && !lapDone) {
      // progress only forward along the line, a little at a time (a tight line passes close to itself)
      let nr = { i: idx, d: 1e9 };
      for (let k = -4; k <= 30; k++) {
        const i2 = L.loop ? (((idx + k) % N) + N) % N : clamp(idx + k, 0, N - 1),
          q = L.pos[i2],
          dd = Math.hypot(q.x - d.pos.x, q.y - d.pos.y, q.z - d.pos.z);
        if (dd < nr.d) nr = { i: i2, d: dd };
      }
      idx = nr.i;
      const vT = Math.max(LINE.vMin * 0.7, L.v[idx] * speed),
        look = Math.min(N - 1, Math.round((0.08 + vT * 0.06) / 0.05)),
        j = L.loop ? (idx + look) % N : Math.min(N - 1, idx + look),
        tgt = L.pos[j],
        tan = L.tan[j];
      const ep = sub(tgt, d.pos),
        vDes = mul(tan, vT),
        ev2 = sub(vDes, d.vel);
      let a = add(mul(ep, opts.kp ?? 20), mul(ev2, opts.kd ?? 7));
      const aH = Math.hypot(a.x, a.z),
        aMax = g * Math.tan((60 * Math.PI) / 180);
      if (aH > aMax) a = v3((a.x * aMax) / aH, a.y, (a.z * aMax) / aH);
      a = v3(a.x, clamp(a.y, -0.8 * g, 2.5 * g), a.z);
      let T = add(a, v3(0, g, 0));
      // never more than 50 deg of lean in all (roll and pitch together)
      {
        const h = Math.hypot(T.x, T.z),
          hMax = T.y * Math.tan((50 * Math.PI) / 180);
        if (T.y <= 0.3 * g) T = v3(T.x, 0.3 * g, T.z);
        if (h > hMax) T = v3((T.x * hMax) / h, T.y, (T.z * hMax) / h);
      }
      const Tn = len(T),
        tu = mul(T, 1 / Tn);
      // the nose: along the line (horizontal part); kept through dives
      const hh = Math.hypot(tan.x, tan.z);
      if (hh > 0.3) yawT = Math.atan2(-tan.x, -tan.z);
      const f = v3(-Math.sin(yawT), 0, -Math.cos(yawT)),
        r = v3(Math.cos(yawT), 0, -Math.sin(yawT));
      const pitchUp = -Math.atan2(dot(tu, f), tu.y) * (180 / Math.PI),
        rollR = Math.atan2(dot(tu, r), Math.hypot(tu.y, dot(tu, f))) * (180 / Math.PI);
      const fw = d.fwd(),
        yawNow = Math.atan2(-fw.x, -fw.z);
      let dy = yawT - yawNow;
      while (dy > Math.PI) dy -= 2 * Math.PI;
      while (dy < -Math.PI) dy += 2 * Math.PI;
      // throttle: the thrust asked for over the hover's, through a slowly learned hover throttle
      const vErr = vDes.y + ep.y * 3 - d.vel.y;
      hov = clamp(hov + vErr * 0.6 * dt, 0.12, 0.8);
      const thr = clamp(hov * Math.sqrt(Tn / g) + vErr * 0.04, 0.03, 1);
      const rc = { thr, roll: clamp(rollR / 65, -1, 1), pitch: clamp(-pitchUp / 65, -1, 1), yaw: clamp(-dy * 1.6, -1, 1) };
      prev = { vy: d.vel.y };
      const p0 = v3(d.pos.x, d.pos.y, d.pos.z);
      d.step(rc, dt);
      t += dt;
      for (const e of R.step(p0, d.pos, t)) {
        ev.push(e);
        if (e.type === 'start') recT0 = t;
        if (e.type === 'lap' || e.type === 'finish') lapDone = true;
      }
      if (recT0 != null && t - recT0 - lastRec >= 1 / RG.GHZ - 1e-9) {
        lastRec = t - recT0;
        frames.push({ t: lastRec, p: { x: d.pos.x, y: d.pos.y, z: d.pos.z }, q: { w: d.q.w, x: d.q.x, y: d.q.y, z: d.q.z } });
      }
      // off the line: past the corridor for 0.3 s, or crashed: report it and put the quad back on the line
      const off = nr.d > L.w[idx] + 0.25;
      out = off ? out + dt : 0;
      if (out > 0.3 || d.crashed) {
        fails.push({ s: +L.s[idx].toFixed(2), i: idx, crash: !!d.crashed });
        if (opts.debug)
          opts.debug({ idx, d: nr.d, w: L.w[idx], v: L.v[idx], vel: len(d.vel), pos: d.pos, line: L.pos[idx], up: d.up(), thr: hov });
        if (fails.length > 30) break;
        const k = L.loop ? (idx + 4) % N : Math.min(N - 1, idx + 4);
        place(k, L.v[k] * speed * 0.7);
        out = 0;
      }
    }
    const lap = ev.find(e => e.type === 'lap' || e.type === 'finish');
    return {
      ok: !!lap && !fails.length && !ev.some(e => e.type === 'skip' || e.type === 'wrong'),
      lapped: !!lap,
      time: lap ? (lap.type === 'lap' ? lap.time : lap.total) : null,
      gateTimes: lap && lap.gateTimes ? lap.gateTimes : null,
      frames,
      fails,
      events: ev,
      speed
    };
  }
  // the line ghost when the physics flight fails everywhere: the line itself at its speed, nose along it, banked for the turn
  function lineGhostKinematic(line, speed = 0.85) {
    const L = lineSamples(line, 0.05);
    if (!L) return null;
    const frames = [];
    let t = 0,
      s = 0,
      i = 0;
    const N = L.pos.length;
    while (i < N) {
      const p = L.pos[i],
        tn = L.tan[i],
        yaw = Math.atan2(-tn.x, -tn.z);
      frames.push({ t, p: { x: p.x, y: p.y, z: p.z }, q: { w: Math.cos(yaw / 2), x: 0, y: Math.sin(yaw / 2), z: 0 } });
      // advance 1/30 s at the line's speed
      let go = (Math.max(0.5, L.v[i] * speed) * 1) / RG.GHZ;
      while (go > 0 && i < N) {
        const ds = i + 1 < N ? len(sub(L.pos[i + 1], L.pos[i])) : 1e9;
        if (ds > go) break;
        go -= ds;
        i++;
        s += ds;
      }
      if (go > 0) i++;
      t += 1 / RG.GHZ;
    }
    return { frames, time: t };
  }

  // ------------------------------------------------------------------ 8. adaptive guidance: a level per sector, moved between laps
  // record per sector: { clean, n, lvl }. A sector flown clean (no miss, no crash, line % over 70) 3 times running: -0.15; a miss, a
  // wrong way or a crash there: +0.25 next lap. Held between the pilot's floor and their chosen mode's level.
  const MODE_LEVEL = { beginner: 1, normal: 0.6, minimal: 0.25, off: 0 };
  function adaptStep(rec, lap, floor = 0.25, ceil = 1) {
    const R = rec && Array.isArray(rec.s) ? rec : { s: [] },
      changed = [];
    lap.sectors.forEach((sx, i) => {
      const r = R.s[i] || (R.s[i] = { clean: 0, lvl: ceil });
      const before = r.lvl;
      if (sx.bad) {
        r.clean = 0;
        r.lvl = Math.min(ceil, r.lvl + 0.25);
      } else if (sx.linePct == null || sx.linePct >= 0.7) {
        r.clean++;
        if (r.clean >= 3) {
          r.lvl = Math.max(floor, r.lvl - 0.15);
          r.clean = 0;
        }
      } else r.clean = 0;
      r.lvl = +clamp(r.lvl, floor, ceil).toFixed(2);
      if (r.lvl !== before) changed.push({ s: i, from: before, to: r.lvl });
    });
    return { rec: R, changed };
  }

  // ------------------------------------------------------------------ 9. lap analysis: time against the reference per metre, gate table,
  // heat map, consistency
  // where along the line each frame of a lap is, and the time there; then the lap's time at every metre of line
  function lapProfile(Ls, frames) {
    if (!Ls || !frames || frames.length < 2) return null;
    const N = Ls.pos.length;
    let hint = -1,
      lastS = 0,
      wraps = 0;
    const tAt = [],
      off = [];
    for (const f of frames) {
      const nr = lineNearest(Ls, f.p, hint, 60);
      hint = nr.i;
      let s = Ls.s[nr.i];
      if (Ls.loop && s + wraps * Ls.total < lastS - Ls.total / 2) wraps++;
      s += wraps * Ls.total;
      lastS = Math.max(lastS, s);
      tAt.push([lastS, f.t]);
      off.push([lastS, nr.d]);
    }
    const M = Math.ceil(Ls.total),
      tm = new Array(M + 1).fill(null),
      dev = new Array(M + 1).fill(null);
    let k = 0;
    for (let m = 0; m <= M; m++) {
      while (k + 1 < tAt.length && tAt[k + 1][0] < m) k++;
      if (tAt[k][0] <= m && k + 1 < tAt.length) {
        const [s0, t0] = tAt[k],
          [s1, t1] = tAt[k + 1];
        tm[m] = s1 > s0 ? t0 + ((t1 - t0) * (m - s0)) / (s1 - s0) : t0;
        dev[m] = off[k][1];
      }
    }
    void N;
    return { t: tm, dev, total: Ls.total };
  }
  // delta per metre (positive = slower than the reference)
  function lapDelta(a, b) {
    if (!a || !b) return null;
    return a.t.map((x, i) => (x != null && b.t[i] != null ? +(x - b.t[i]).toFixed(3) : null));
  }
  // the spread of sector times and of the path across the line
  function consistency(laps) {
    const ok = laps.filter(l => l && l.sectors && l.sectors.every(x => x != null));
    if (ok.length < 2) return null;
    const n = ok[0].sectors.length,
      sd = a => {
        const m = a.reduce((x, y) => x + y, 0) / a.length;
        return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length);
      };
    return {
      laps: ok.length,
      sectors: Array.from({ length: n }, (_, i) => +sd(ok.map(l => l.sectors[i])).toFixed(3)),
      path: ok.every(l => l.prof)
        ? +(
            ok
              .map(l => l.prof.dev.filter(x => x != null))
              .flat()
              .reduce((x, y) => x + y, 0) /
            Math.max(
              1,
              ok.map(l => l.prof.dev.filter(x => x != null).length).reduce((x, y) => x + y, 0)
            )
          ).toFixed(3)
        : null
    };
  }
  // heat: how often the last laps passed through each 10 cm cell near the line (cells with counts, for a point cloud)
  function heat(lapsFrames, cell = 0.1) {
    const H = new Map();
    for (const fr of lapsFrames)
      for (const f of fr) {
        const k = Math.round(f.p.x / cell) + ',' + Math.round(f.p.y / cell) + ',' + Math.round(f.p.z / cell);
        H.set(k, (H.get(k) || 0) + 1);
      }
    return [...H.entries()].map(([k, n]) => {
      const [i, j, m] = k.split(',').map(Number);
      return { x: i * cell, y: j * cell, z: m * cell, n };
    });
  }

  // ------------------------------------------------------------------ 10. the events' own flight lines (tracks/racegow/layouts.json `guide`)
  // in sections (u, v, z): the same frame fromLayout places the pipes in
  function lineFromGuide(L, track) {
    if (!L || !Array.isArray(L.guide) || L.guide.length < 4 || !Array.isArray(L.segs)) return null;
    const U = RG.U,
      pts0 = L.segs.flat(),
      us = pts0.map(q => q[0]),
      vs = pts0.map(q => q[1]),
      cu = (Math.min(...us) + Math.max(...us)) / 2,
      cv = (Math.min(...vs) + Math.max(...vs)) / 2;
    const pts = L.guide
      .filter(q => Array.isArray(q) && q.length >= 3 && q.every(fin))
      .map(q => [+((q[0] - cu) * U).toFixed(3), +(q[2] * U).toFixed(3), +(-(q[1] - cv) * U).toFixed(3), 3, 0.4]);
    if (pts.length < 4) return null;
    // thin to ~0.5 m spacing, then speeds and widths like a generated line
    const thin = [pts[0]];
    for (const q of pts) {
      const p = thin[thin.length - 1];
      if (Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) >= 0.5) thin.push(q);
    }
    const line = { v: 1, source: 'event', pts: thin, anchors: [], loop: true };
    if (track) {
      const B = RG.buildTrack(track),
        Ls = lineSamples(line, 0.25),
        fld = field(B.prims);
      // anchors: the point nearest each step's centre
      const F = stepFrames(B);
      line.anchors = F.map((f, si) => {
        let bi = 0,
          bd = 1e9;
        thin.forEach((q, i) => {
          const d = Math.hypot(q[0] - f.c.x, q[1] - f.c.y, q[2] - f.c.z);
          if (d < bd) {
            bd = d;
            bi = i;
          }
        });
        return { step: si, at: bi };
      });
      // speed from curvature at each control point
      thin.forEach((q, i) => {
        const k = Math.round((i / thin.length) * Ls.pos.length) % Ls.pos.length,
          tr = Ls.turn[k];
        q[3] = +clamp(LINE.vCap * (1 - tr / 200), LINE.vMin, LINE.vCap).toFixed(2);
        q[4] = +clamp(fld.dist(v3(q[0], q[1], q[2])), LINE.wMin, LINE.wMax).toFixed(2);
      });
      // an animation's line is approximate: pulled into each opening; kept only if it then flies every pass in order
      if (lineCheck(B, line).ok) return line;
      const fit = fitToGates(B, line);
      if (!lineCheck(B, fit).ok) return null;
      delete fit.moved;
      fit.source = 'event';
      return fit;
    }
    return line;
  }

  // ------------------------------------------------------------------ the track format: the new optional fields kept by cleanTrack
  // The format string stays 'pro-whooper-track/2' so older copies of the game still open these tracks (they drop the new fields);
  // '/3' is read too. trackHash is unchanged by the line, the guide and sector names (boards never split over them); `strict` is
  // geometry of the lap, so it is in the hash only when set.
  const _clean = RG.cleanTrack;
  RG.cleanTrack = function (t) {
    const t2 = t && t.format === 'pro-whooper-track/3' ? { ...t, format: 'pro-whooper-track/2' } : t;
    const o = _clean(t2);
    if (t && typeof t === 'object') {
      const l = cleanLine(t.line);
      if (l) o.line = l;
      const g = cleanGuide(t.guide);
      if (g) o.guide = g;
      if (t.strict === true) o.strict = true;
      if (Array.isArray(t.sectorNames))
        o.sectorNames = t.sectorNames.slice(0, 64).map(x =>
          String(x || '')
            .replace(/[^\w .,'!&()+\-]/g, '')
            .slice(0, 24)
        );
    }
    return o;
  };
  // the samples' lines, worked out once by tools/rglines.js (tracks/racegow/lines.json: the event's own flight line where it flies
  // every pass clean, else the generated one) and shipped with the game (window.PW_RG_LINES)
  let SAMPLE_LINES = {};
  {
    let doc = root.PW_RG_LINES || null;
    if (!doc && typeof require === 'function' && typeof __dirname === 'string') {
      try {
        doc = JSON.parse(require('fs').readFileSync(require('path').join(__dirname, '..', 'tracks', 'racegow', 'lines.json'), 'utf8'));
      } catch {
        doc = null;
      }
    }
    if (doc && doc.lines && typeof doc.lines === 'object') SAMPLE_LINES = doc.lines;
  }
  // keyed by the track id, or by name for samples whose ids are made fresh each time (Track 8)
  const sampleKey = t => (/^rgl-/.test(t.id || '') ? t.id : 'name:' + t.name);
  const _from = RG.fromLayout;
  RG.fromLayout = function (L) {
    const t = _from(L),
      l = cleanLine(SAMPLE_LINES[sampleKey(t)]);
    if (l) t.line = l;
    return t;
  };
  RG.SAMPLES = RG.SAMPLES.map(f => () => {
    const t = f(),
      l = !t.line && cleanLine(SAMPLE_LINES[sampleKey(t)]);
    if (l) t.line = l;
    return t;
  });
  RG.SAMPLE_LINES = SAMPLE_LINES;
  RG.sampleKey = sampleKey;

  Object.assign(RG, {
    JUDGE,
    LINE,
    MODE_LEVEL,
    GUIDE_STRENGTH,
    SAFE_FIXES,
    field,
    stepFrames,
    logicalPath,
    logicalLine,
    genLine,
    cleanLine,
    cleanGuide,
    lineSamples,
    lineNearest,
    lineFor,
    fitToGates,
    paintLine,
    lineCheck,
    reach,
    validate,
    applyFix,
    fixAllSafe,
    physWorld,
    flyLine,
    lineGhostKinematic,
    adaptStep,
    lapProfile,
    lapDelta,
    consistency,
    heat,
    lineFromGuide
  });
})(typeof window !== 'undefined' ? window : globalThis);
