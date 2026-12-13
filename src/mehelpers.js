// ============================================================ the Map Editor's helpers and tools (owner, 2026-12-01: "Let's party")
// Trick helpers are what the detector reads: over/under lines with their two heights, round over/unders (tree crowns), gaps,
// poles. The overlay (◈ Helpers, H) draws every one, hand-tagged solid and the Surveyor's automatic ones dashed; a click picks
// one; handles drag a line's ends, its heights, a gap's corner and facing, a crown's radius; the numbers can be typed. Edits go
// into the layout's `helpers` (maps.js cleanHelpers: set / add / autoOff), so pieces and helpers stay apart and old layouts load.
// "Fly it": the bot flies a Powerloop, Matty Flip and Split S on the picked helper and says which the game calls there. "Check the
// map" lists blocked gaps, over/unders with no room under them, floating and overlapping pieces. Also: surface snapping, a
// measure tape, line up / space evenly / array copies, recent and favourite assets, and a History list for undo.
// A `var` with guards: mapedit.js (earlier in the module) may ask for these before this file has run.
var HV = {
  on: store.get('meHelpers', false),
  show: Object.assign({ ou: true, gap: true, pole: true, auto: true }, store.get('meHelpShow', {})),
  snap: store.get('meSnap', true),
  grp: new THREE.Group(),
  items: [],
  of: null,
  sel: null, // the picked helper's id
  drag: null,
  hgrp: new THREE.Group(), // handles of the picked helper
  cullAt: 0,
  fly: null, // the last "Fly it" result { sid, res, busy }
  gapRes: null,
  checks: null,
  measure: { on: false, pts: [], line: null },
  lit: new Map() // test flight: item -> seconds left lit
};
HV.grp.renderOrder = 35;
scene.add(HV.grp);
scene.add(HV.hgrp);
const HC = { under: 0xffd34d, over: 0x4be0ff, floor: 0xff8a3d, gap: 0xc9a6ff, pole: 0x8df59a, post: 0xffffff, lit: 0xffffff };
const hMat = {},
  hLine = (color, dashed, op = 0.9) => {
    const k = color + (dashed ? 'd' : '') + op;
    return (hMat[k] =
      hMat[k] ||
      (dashed
        ? new THREE.LineDashedMaterial({ color, dashSize: 0.18, gapSize: 0.12, transparent: true, opacity: op * 0.8, depthTest: false })
        : new THREE.LineBasicMaterial({ color, transparent: true, opacity: op, depthTest: false })));
  },
  hFill = new THREE.MeshBasicMaterial({
    color: HC.over,
    transparent: true,
    opacity: 0.07,
    depthTest: false,
    depthWrite: false,
    side: THREE.DoubleSide
  });
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  Vp = p => new THREE.Vector3(p.x, p.y, p.z);

// ---- what is in the world: one item per helper
function hvItems() {
  const out = [],
    pieceOf = new Map();
  for (const p of mode === 'mapedit' ? ME.pieces : S.mapPieces(world)) p.ids.forEach((id, i) => pieceOf.set(id, { p, i }));
  for (const o of world.objs) {
    if (!o || o.removed || o.kind === 'edge') continue;
    const pc = pieceOf.get(o.id),
      src = o.auto ? 'auto' : o.helperAdd ? 'add' : 'hand',
      base = { o, src, pc, name: o.name };
    const sidOf = t =>
      src === 'auto'
        ? 'auto:' + S.autoHelperKey(o)
        : src === 'add'
          ? 'hadd:' + o.helperIdx + ':' + t
          : pc
            ? (pc.p.addIdx != null ? 'add:' + pc.p.addIdx : pc.p.key) + '#' + pc.i + ':' + t
            : 'obj:' + o.id + ':' + t;
    if (o.obstacle) {
      const b = o.obstacle;
      out.push({ ...base, t: 'ou', sid: sidOf('ou'), g: { a: Vp(b.a), b: Vp(b.b), under: b.under, over: b.over, floor: b.floor } });
    }
    if (o.round && !o.auto) {
      const r = o.round;
      out.push({ ...base, t: 'rd', sid: sidOf('rd'), g: { c: Vp(r.c), r: r.r, under: r.under, over: r.over } });
    }
    if (o.gap) {
      const g = o.gap;
      out.push({
        ...base,
        t: 'gap',
        sid: sidOf('gap'),
        g: {
          c: Vp(g.c),
          n: Vp(g.n).normalize(),
          u: Vp(g.u || S.cross(Math.abs(g.n.y) < 0.9 ? S.v3(0, 1, 0) : S.v3(1, 0, 0), g.n)).normalize(),
          hu: g.hu,
          hv: g.hv,
          round: !!g.round
        }
      });
    }
  }
  // poles, as the detector finds them (sim.js StreamDetector.reset): upright capsules, slim (trees and poles up to 0.6 m)
  for (const o of world.objs) {
    if (!o || o.removed || o.kind === 'fence' || o.kind === 'building' || o.kind === 'wall' || o.kind === 'edge') continue;
    o.prims.forEach((p, i) => {
      if (p.type !== 'capsule' || p.leaf || p.r > (o.kind === 'tree' || o.kind === 'pole' ? 0.6 : 0.25) || p.r < 0.012) return;
      const ab = S.sub(p.b, p.a),
        L = S.len(ab);
      if (L < 1.2 || Math.abs(ab.y) / L < 0.8) return;
      out.push({ o, src: 'hand', name: o.name, t: 'pole', sid: 'pole:' + o.id + ':' + i, g: { a: Vp(p.a), b: Vp(p.b), r: p.r } });
    });
  }
  return out;
}
const hvMid = it =>
  it.t === 'ou'
    ? it.g.a
        .clone()
        .add(it.g.b)
        .multiplyScalar(0.5)
        .setY((it.g.under + it.g.over) / 2)
    : it.t === 'pole'
      ? it.g.a.clone().add(it.g.b).multiplyScalar(0.5)
      : it.g.c.clone().setY(it.t === 'rd' ? (it.g.under + it.g.over) / 2 : it.g.c.y);
const gapV = g => new THREE.Vector3().crossVectors(g.n, g.u).normalize();
// the lines one helper is drawn with (and the points it can be picked by)
function hvDraw(it) {
  const G = new THREE.Group(),
    dash = it.src === 'auto',
    lit = HV.lit.has(it),
    pick = [],
    seg = (pts, color) => {
      const geo = new THREE.BufferGeometry().setFromPoints(pts),
        l = new THREE.Line(geo, hLine(lit ? HC.lit : color, dash));
      if (dash) l.computeLineDistances();
      l.renderOrder = 35;
      G.add(l);
      for (let i = 0; i + 1 < pts.length; i++) for (let k = 0; k <= 6; k++) pick.push(pts[i].clone().lerp(pts[i + 1], k / 6));
    },
    ring = (c, r, y, color, n = 32) => {
      const pts = [];
      for (let k = 0; k <= n; k++) pts.push(V(c.x + Math.cos((k / n) * 2 * Math.PI) * r, y, c.z + Math.sin((k / n) * 2 * Math.PI) * r));
      seg(pts, color);
    };
  const g = it.g;
  if (it.t === 'ou') {
    const A = g.a,
      B = g.b;
    seg([A.clone().setY(g.under), B.clone().setY(g.under)], HC.under);
    seg([A.clone().setY(g.over), B.clone().setY(g.over)], HC.over);
    seg([A.clone().setY(g.under), A.clone().setY(g.over)], HC.post);
    seg([B.clone().setY(g.under), B.clone().setY(g.over)], HC.post);
    if (g.floor != null) seg([A.clone().setY(g.floor), B.clone().setY(g.floor)], HC.floor);
    if (!dash) {
      const L = A.distanceTo(B),
        q = new THREE.Mesh(
          new THREE.PlaneGeometry(Math.max(0.01, Math.hypot(B.x - A.x, B.z - A.z)), Math.max(0.01, g.over - g.under)),
          hFill
        );
      q.position.set((A.x + B.x) / 2, (g.under + g.over) / 2, (A.z + B.z) / 2);
      q.rotation.y = -Math.atan2(B.z - A.z, B.x - A.x);
      q.renderOrder = 34;
      if (L > 0.01) G.add(q);
    }
  } else if (it.t === 'rd') {
    ring(g.c, g.r, g.under, HC.under);
    ring(g.c, g.r, g.over, HC.over);
  } else if (it.t === 'gap') {
    const v = gapV(g),
      P = (a, b) => g.c.clone().addScaledVector(g.u, a).addScaledVector(v, b);
    if (g.round) {
      const pts = [];
      for (let k = 0; k <= 32; k++) pts.push(P(Math.cos((k / 32) * 2 * Math.PI) * g.hu, Math.sin((k / 32) * 2 * Math.PI) * g.hu));
      seg(pts, HC.gap);
    } else seg([P(-g.hu, -g.hv), P(g.hu, -g.hv), P(g.hu, g.hv), P(-g.hu, g.hv), P(-g.hu, -g.hv)], HC.gap);
    const L = Math.min(0.9, Math.max(0.35, Math.max(g.hu, g.hv) * 0.6));
    seg([g.c.clone().addScaledVector(g.n, -L), g.c.clone().addScaledVector(g.n, L)], HC.gap);
    for (const s of [-1, 1]) {
      const tip = g.c.clone().addScaledVector(g.n, s * L);
      seg(
        [
          tip
            .clone()
            .addScaledVector(g.n, -s * 0.15)
            .addScaledVector(g.u, 0.1),
          tip,
          tip
            .clone()
            .addScaledVector(g.n, -s * 0.15)
            .addScaledVector(g.u, -0.1)
        ],
        HC.gap
      );
    }
  } else if (it.t === 'pole') {
    seg([g.a, g.b], HC.pole);
    ring(g.a.clone().lerp(g.b, 0.5), g.r + 0.06, (g.a.y + g.b.y) / 2, HC.pole, 16);
  }
  G.userData.pick = pick;
  return G;
}
function hvRebuild() {
  for (const c of [...HV.grp.children]) {
    HV.grp.remove(c);
    c.traverse(o => o.geometry && o.geometry.dispose());
  }
  HV.items = hvItems();
  for (const it of HV.items) {
    it.G = hvDraw(it);
    it.mid = hvMid(it);
    HV.grp.add(it.G);
  }
  HV.of = world.objs;
  HV.cullAt = 0;
  if (HV.sel && !HV.items.some(i => i.sid === HV.sel)) HV.sel = null;
  hvHandles();
}
const hvShown = it => HV.show[it.t === 'rd' ? 'ou' : it.t] && (it.src !== 'auto' || HV.show.auto);
function hvCull(center, R) {
  for (const it of HV.items) it.G.visible = hvShown(it) && (it.sid === HV.sel || it.mid.distanceTo(center) < R);
}
const hvItem = sid => HV.items.find(i => i.sid === sid);

// ---- every frame (the editor's own loop, and play.js while test-flying)
function meXTick(dt, cam) {
  if (!HV) return;
  const ed = mode === 'mapedit',
    fly = mode === 'fly' && ME.testing;
  HV.grp.visible = HV.on && (ed || fly);
  HV.hgrp.visible = HV.grp.visible && ed;
  if (HV.grp.visible) {
    if (HV.of !== world.objs) hvRebuild();
    const now = performance.now() / 1000;
    if (now - HV.cullAt > 0.25) {
      HV.cullAt = now;
      hvCull(ed ? ME.cam.t : Vp(drone.pos), ed ? Math.max(35, ME.cam.dist * 1.6) : 40);
    }
    if (ed && HV.hgrp.children.length) {
      const pv = HV.hgrp.userData.at || ME.cam.t,
        k = (cam || meCam).position.distanceTo(pv) * 0.012;
      for (const h of HV.hgrp.children) h.scale.setScalar(Math.max(0.03, k));
    }
    if (fly) hvLight(dt);
  }
  hvMeasureDraw();
}
// test flights: what was just passed lights up white for a moment (the detector's passes)
function hvLight(dt) {
  if (!HV.seen) HV.seen = new WeakSet();
  for (const c of detector.crossLog || [])
    if (!HV.seen.has(c)) {
      HV.seen.add(c);
      for (const it of HV.items) if (it.o && it.o.id === c.obj && (c.kind === 'G' ? it.t === 'gap' : it.t !== 'gap')) hvLit(it);
    }
  for (const ps of detector.passes || [])
    if (!HV.seen.has(ps)) {
      HV.seen.add(ps);
      for (const it of HV.items) if (it.t === 'pole' && it.o.name === ps.name && it.mid.distanceTo(Vp(drone.pos)) < 4) hvLit(it);
    }
  for (const [it, t] of HV.lit) {
    if (t - dt <= 0) {
      HV.lit.delete(it);
      hvRedraw(it);
    } else HV.lit.set(it, t - dt);
  }
}
function hvLit(it) {
  const was = HV.lit.has(it);
  HV.lit.set(it, 0.9);
  if (!was) hvRedraw(it);
}
function hvRedraw(it) {
  const old = it.G;
  it.G = hvDraw(it);
  it.G.visible = old.visible;
  HV.grp.remove(old);
  old.traverse(o => o.geometry && o.geometry.dispose());
  HV.grp.add(it.G);
}
function meXFlyTick(dt) {
  if (HV && ME.testing) meXTick(dt);
}

// ---- handles on the picked helper
const hvHMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 }),
  hvHGeo = new THREE.SphereGeometry(1, 12, 8),
  hvHBox = new THREE.BoxGeometry(1.6, 1.6, 1.6);
function hvHandlePts(it) {
  const g = it.g;
  if (it.t === 'ou')
    return [
      ['a', g.a.clone().setY((g.under + g.over) / 2), HC.post],
      ['b', g.b.clone().setY((g.under + g.over) / 2), HC.post],
      ['under', g.a.clone().lerp(g.b, 0.5).setY(g.under), HC.under, 1],
      ['over', g.a.clone().lerp(g.b, 0.5).setY(g.over), HC.over, 1],
      ...(g.floor != null ? [['floor', g.a.clone().lerp(g.b, 0.5).setY(g.floor), HC.floor, 1]] : [])
    ];
  if (it.t === 'rd')
    return [
      ['c', g.c.clone().setY(g.under), HC.post],
      [
        'r',
        g.c
          .clone()
          .add(V(g.r, 0, 0))
          .setY(g.under),
        HC.post
      ],
      [
        'under',
        g.c
          .clone()
          .add(V(0, 0, g.r))
          .setY(g.under),
        HC.under,
        1
      ],
      [
        'over',
        g.c
          .clone()
          .add(V(0, 0, g.r))
          .setY(g.over),
        HC.over,
        1
      ]
    ];
  if (it.t === 'gap') {
    const v = gapV(g),
      L = Math.min(0.9, Math.max(0.35, Math.max(g.hu, g.hv) * 0.6)),
      pts = [
        ['c', g.c.clone(), HC.post],
        [
          'k',
          g.c
            .clone()
            .addScaledVector(g.u, g.hu)
            .addScaledVector(v, g.round ? 0 : g.hv),
          HC.gap
        ]
      ];
    if (Math.abs(g.n.y) < 0.7) pts.push(['n', g.c.clone().addScaledVector(g.n, L), HC.gap, 1]);
    return pts;
  }
  return [];
}
function hvHandles() {
  for (const c of [...HV.hgrp.children]) HV.hgrp.remove(c);
  const it = HV.sel && hvItem(HV.sel);
  if (!it || mode !== 'mapedit' || ME.locked || it.t === 'pole') return;
  const g = HV.drag && HV.drag.it === it ? { ...it, g: HV.drag.g } : it;
  for (const [k, p, col, box] of hvHandlePts(g)) {
    const m = new THREE.Mesh(box ? hvHBox : hvHGeo, hvHMat.clone());
    m.material.color.setHex(col);
    m.position.copy(p);
    m.renderOrder = 45;
    m.userData.h = k;
    HV.hgrp.add(m);
  }
  HV.hgrp.userData.at = it.mid;
}

// ---- picking: by distance on screen to a helper's lines, or to a handle
function hvScreen(p) {
  const r = canvas.getBoundingClientRect(),
    q = p.clone().project(meCam);
  return q.z > 1 ? null : { x: ((q.x + 1) / 2) * r.width + r.left, y: ((1 - q.y) / 2) * r.height + r.top };
}
function hvPickHandle(e) {
  let best = null,
    bd = 14;
  for (const h of HV.hgrp.children) {
    const s = hvScreen(h.position);
    if (!s) continue;
    const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
    if (d < bd) {
      bd = d;
      best = h.userData.h;
    }
  }
  return best;
}
function hvPick(e) {
  let best = null,
    bd = 9;
  for (const it of HV.items) {
    if (!it.G.visible) continue;
    for (const p of it.G.userData.pick) {
      const s = hvScreen(p);
      if (!s) continue;
      const d = Math.hypot(s.x - e.clientX, s.y - e.clientY);
      if (d < bd) {
        bd = d;
        best = it;
      }
    }
  }
  return best;
}
// a ray against a plane through p: horizontal, or upright and facing the camera
function hvOnPlane(e, p, upright) {
  const ray = meCast(e).ray,
    n = upright ? meCam.getWorldDirection(new THREE.Vector3()).setY(0).normalize() : V(0, 1, 0),
    out = new THREE.Vector3();
  if (n.lengthSq() < 1e-6) return null;
  return ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, p), out) ? out : null;
}
canvas.addEventListener(
  'mousedown',
  e => {
    if (!HV || mode !== 'mapedit' || e.button !== 0) return;
    if (HV.measure.on) {
      e.stopImmediatePropagation();
      e.preventDefault();
      hvMeasureClick(e);
      return;
    }
    if (!HV.on) return;
    const sel = HV.sel && hvItem(HV.sel);
    if (sel && !ME.locked) {
      const h = hvPickHandle(e);
      if (h) {
        e.stopImmediatePropagation();
        e.preventDefault();
        const g = JSON.parse(JSON.stringify(sel.g)),
          back = o => (o && o.x != null ? Vp(o) : o);
        for (const k of ['a', 'b', 'c', 'n', 'u']) if (g[k]) g[k] = back(g[k]);
        HV.drag = { it: sel, h, g, x: e.clientY, y0: e.clientY, alt: e.altKey };
        return;
      }
    }
    const it = hvPick(e);
    if (it) {
      e.stopImmediatePropagation();
      e.preventDefault();
      HV.sel = it.sid;
      HV.fly = HV.fly && HV.fly.sid === it.sid ? HV.fly : null;
      HV.gapRes = null;
      ME.sel.clear();
      meSelBox();
      hvHandles();
      mePanels();
      return;
    }
    if (HV.sel) {
      HV.sel = null;
      hvHandles();
      mePanels();
    }
  },
  true
);
addEventListener('mousemove', e => {
  if (!HV || !HV.drag || mode !== 'mapedit') return;
  const D = HV.drag,
    g = D.g,
    it = D.it,
    snap = v => (e.shiftKey ? Math.round(v * 10) / 10 : +v.toFixed(3));
  if (it.t === 'ou') {
    if (D.h === 'a' || D.h === 'b') {
      const p = hvOnPlane(e, g[D.h].clone().setY((g.under + g.over) / 2));
      if (p) g[D.h].set(snap(p.x), g[D.h].y, snap(p.z));
    } else {
      const p = hvOnPlane(e, g.a.clone().lerp(g.b, 0.5).setY(g[D.h]), true);
      if (p) g[D.h] = Math.max(-5, snap(p.y));
      if (D.h === 'under') g.under = Math.min(g.under, g.over);
      if (D.h === 'over') g.over = Math.max(g.over, g.under);
      if (g.floor != null) g.floor = Math.min(g.floor, g.under);
    }
  } else if (it.t === 'rd') {
    const p = D.h === 'under' || D.h === 'over' ? hvOnPlane(e, g.c.clone().setY(g[D.h]), true) : hvOnPlane(e, g.c.clone().setY(g.under));
    if (p) {
      if (D.h === 'c') g.c.set(snap(p.x), g.c.y, snap(p.z));
      if (D.h === 'r') g.r = Math.max(0.1, snap(Math.hypot(p.x - g.c.x, p.z - g.c.z)));
      if (D.h === 'under') g.under = Math.min(snap(p.y), g.over);
      if (D.h === 'over') g.over = Math.max(snap(p.y), g.under);
    }
  } else if (it.t === 'gap') {
    if (D.h === 'c') {
      if (D.alt) {
        const p = hvOnPlane(e, g.c, true);
        if (p) g.c.y = snap(p.y);
      } else {
        const p = hvOnPlane(e, g.c);
        if (p) g.c.set(snap(p.x), g.c.y, snap(p.z));
      }
    } else if (D.h === 'k') {
      const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(g.n, g.c),
        p = meCast(e).ray.intersectPlane(pl, new THREE.Vector3());
      if (p) {
        const r = p.sub(g.c);
        g.hu = Math.max(0.05, snap(Math.abs(r.dot(g.u))));
        g.hv = g.round ? g.hu : Math.max(0.05, snap(Math.abs(r.dot(gapV(g)))));
      }
    } else if (D.h === 'n') {
      const p = hvOnPlane(e, g.c);
      if (p) {
        let a = Math.atan2(p.x - g.c.x, p.z - g.c.z);
        if (e.shiftKey) a = Math.round(a / (Math.PI / 12)) * (Math.PI / 12);
        const a0 = Math.atan2(g.n.x, g.n.z),
          q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), a - a0);
        g.n.applyQuaternion(q).normalize();
        g.u.applyQuaternion(q).normalize();
      }
    }
  }
  const tmp = { ...it, g };
  const old = it.G;
  it.G = hvDraw(tmp);
  HV.grp.remove(old);
  HV.grp.add(it.G);
  hvHandles();
});
addEventListener('mouseup', () => {
  if (!HV || !HV.drag) return;
  const D = HV.drag;
  HV.drag = null;
  meXSetHelper(D.it, D.g, 'Change ' + (D.it.t === 'gap' ? 'gap' : 'over/under'));
});

// ---- writing helpers into the layout
const P3 = v => [+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3)];
// a piece's transform in this layout, and its inverse (the layout keeps a piece's helpers in the map's own coordinates)
function hvXf(it) {
  const pc = it.pc;
  if (!pc) return null;
  if (pc.p.addIdx != null) {
    const a = ME.E.added[pc.p.addIdx];
    return { pv: V(0, 0, 0), d: V(a.x, a.y || 0, a.z), ry: ((a.ry || 0) * Math.PI) / 180, s: a.s || 1, key: 'add:' + pc.p.addIdx };
  }
  const m = ME.E.moved[pc.p.key] || { dx: 0, dy: 0, dz: 0, ry: 0, s: 1 },
    b = ME.base.get(pc.p.key) || pc.p.pivot;
  return { pv: V(b.x, b.y, b.z), d: V(m.dx, m.dy, m.dz), ry: (m.ry * Math.PI) / 180, s: m.s || 1, key: pc.p.key };
}
function hvLocal(X) {
  const c = Math.cos(-X.ry),
    sn = Math.sin(-X.ry),
    R = q => V(q.x * c + q.z * sn, q.y, -q.x * sn + q.z * c);
  return {
    pt: p => {
      const q = R(V(p.x - X.pv.x - X.d.x, p.y - X.pv.y - X.d.y, p.z - X.pv.z - X.d.z));
      return V(X.pv.x + q.x / X.s, X.pv.y + q.y / X.s, X.pv.z + q.z / X.s);
    },
    y: y => X.pv.y + (y - X.d.y - X.pv.y) / X.s,
    dir: v => R(v).normalize(),
    len: l => l / X.s
  };
}
function hvH() {
  const H = ME.E.helpers || (ME.E.helpers = {});
  H.set = H.set || {};
  H.add = H.add || [];
  H.autoOff = H.autoOff || [];
  return H;
}
const hvGeoOut = (t, g, Lc) =>
  t === 'ou'
    ? {
        a: P3(Lc.pt(g.a)),
        b: P3(Lc.pt(g.b)),
        under: +Lc.y(g.under).toFixed(3),
        over: +Lc.y(g.over).toFixed(3),
        ...(g.floor != null ? { floor: +Lc.y(g.floor).toFixed(3) } : {})
      }
    : t === 'rd'
      ? { c: P3(Lc.pt(g.c)), r: +Lc.len(g.r).toFixed(3), under: +Lc.y(g.under).toFixed(3), over: +Lc.y(g.over).toFixed(3) }
      : {
          c: P3(Lc.pt(g.c)),
          n: P3(Lc.dir(g.n)),
          u: P3(Lc.dir(g.u)),
          hu: +Lc.len(g.hu).toFixed(3),
          hv: +Lc.len(g.hv).toFixed(3),
          ...(g.round ? { round: 1 } : {})
        };
const ID = { pt: p => p, y: y => y, dir: v => v.clone().normalize(), len: l => l };
function meXSetHelper(it, g, label) {
  if (ME.locked || it.t === 'pole') return;
  mePush(label || 'Change helper');
  const H = hvH(),
    f = it.t === 'ou' ? 'ob' : it.t === 'rd' ? 'rd' : 'gp';
  if (it.src === 'add') {
    Object.assign(H.add[it.o.helperIdx], hvGeoOut(it.t, g, ID));
  } else if (it.src === 'auto') {
    // the Surveyor's own helper: a copy of it becomes the pilot's, the automatic one is turned off
    H.add.push({ k: it.t === 'gap' ? 'gap' : 'ou', name: it.name, ...hvGeoOut(it.t, g, ID) });
    H.autoOff.push(S.autoHelperKey(it.o));
    HV.sel = 'hadd:' + (H.add.length - 1) + ':' + it.t;
  } else {
    const X = hvXf(it);
    if (!X) return;
    const key = X.key + '#' + it.pc.i,
      e = H.set[key] || (H.set[key] = {});
    delete e.off;
    e[f] = hvGeoOut(it.t, g, hvLocal(X));
  }
  meCommit();
}
function meXHelperOff(it) {
  if (ME.locked || it.t === 'pole') return;
  mePush('Turn off ' + it.name);
  const H = hvH();
  if (it.src === 'add') H.add.splice(it.o.helperIdx, 1);
  else if (it.src === 'auto') H.autoOff.push(S.autoHelperKey(it.o));
  else {
    const X = hvXf(it);
    if (!X) return;
    H.set[X.key + '#' + it.pc.i] = { off: 1 };
  }
  HV.sel = null;
  meCommit();
}
function meXHelperReset(it) {
  const X = it.src === 'hand' && hvXf(it),
    H = hvH(),
    key = X && X.key + '#' + it.pc.i;
  if (!key || !H.set[key]) return;
  mePush('Put back ' + it.name);
  delete H.set[key];
  meCommit();
}
function meXAddHelper(k) {
  if (ME.locked) return meLockedHint();
  const c = ME.mouseFloor && ME.mouseFloor.distanceTo(ME.cam.t) < ME.cam.dist ? ME.mouseFloor.clone() : ME.cam.t.clone(),
    H = hvH();
  mePush(k === 'ou' ? 'Add over/under' : 'Add gap');
  if (k === 'ou')
    H.add.push({
      k: 'ou',
      name: 'My Over/Under',
      a: [+(c.x - 1.5).toFixed(2), 0, +c.z.toFixed(2)],
      b: [+(c.x + 1.5).toFixed(2), 0, +c.z.toFixed(2)],
      under: 1.4,
      over: 1.8
    });
  else H.add.push({ k: 'gap', name: 'My Gap', c: [+c.x.toFixed(2), 1, +c.z.toFixed(2)], n: [0, 0, 1], u: [1, 0, 0], hu: 0.6, hv: 0.5 });
  HV.on = true;
  store.set('meHelpers', true);
  HV.sel = 'hadd:' + (H.add.length - 1) + ':' + (k === 'ou' ? 'ou' : 'gap');
  meCommit();
}
// helpers set on added pieces carry the piece's number: deleting earlier added pieces shifts them (mapedit.js meDelete)
function meXRenumber(gone) {
  const H = ME.E.helpers;
  if (!H || !H.set || !gone || !gone.length) return;
  const out = {};
  for (const [k, v] of Object.entries(H.set)) {
    const m = /^add:(\d+)#(\d+)$/.exec(k);
    if (!m) {
      out[k] = v;
      continue;
    }
    const n = +m[1];
    if (gone.includes(n)) continue;
    out['add:' + (n - gone.filter(i => i < n).length) + '#' + m[2]] = v;
  }
  H.set = out;
}

// ---- "Fly it": the bot flies the classic three on this helper, with the game's own detector
async function meXFlyIt(it) {
  const MV = window.Maneuvers;
  if (!MV || !it || (it.t !== 'ou' && it.t !== 'rd') || !it.o.obstacle) {
    HV.fly = { sid: it && it.sid, res: [], note: 'The bot flies over/unders with a line (a crown alone has none).' };
    mePanels();
    return;
  }
  const o = it.o,
    name0 = o.name,
    tag = '__flyit__' + o.id,
    tricks = ['Powerloop', 'Matty Flip', 'Split S'],
    res = [];
  HV.fly = { sid: it.sid, res, busy: true };
  mePanels();
  for (const t of tricks) {
    let n = 0,
      tried = 0,
      got = '';
    for (const seed of [11, 23, 37]) {
      await new Promise(r => setTimeout(r, 20));
      o.name = tag;
      try {
        const ev = MV.detect(MV.make(t, world, seed, { object: tag }), world, tune.camTilt || 20);
        tried++;
        if (ev.some(x => x.name === t && x.obstacle === tag) && !ev.some(x => x.name === 'Crash' || x.exec === 'CRASH')) n++;
        else if (!got) got = ev.map(x => x.name + (x.obstacle && x.obstacle !== tag ? ' on ' + x.obstacle : '')).join(', ') || 'nothing';
      } catch {
        /* no room to fly it there */
      } finally {
        o.name = name0;
      }
    }
    res.push({ t, n, tried, got });
    mePanels();
  }
  HV.fly.busy = false;
  mePanels();
}
// ---- how much of a gap's opening is clear (tools/gapcheck.js: 5 cm either side of the whoop's centre)
function hvGapCheck(g, self) {
  const v = gapV(g),
    N = 7,
    R = g.hu + g.hv + 1,
    near = world.prims.filter(
      P =>
        P.aabb &&
        P.owner !== self &&
        P.aabb.max.x > g.c.x - R &&
        P.aabb.min.x < g.c.x + R &&
        P.aabb.max.y > g.c.y - R &&
        P.aabb.min.y < g.c.y + R &&
        P.aabb.max.z > g.c.z - R &&
        P.aabb.min.z < g.c.z + R
    );
  let hit = 0,
    k = 0;
  const who = {};
  for (let i = 0; i < N; i++)
    for (let j = 0; j < N; j++) {
      const a = (i / (N - 1)) * 2 - 1,
        b = (j / (N - 1)) * 2 - 1;
      if (g.round && a * a + b * b > 1) continue;
      const p = g.c
        .clone()
        .addScaledVector(g.u, a * g.hu)
        .addScaledVector(v, b * (g.round ? g.hu : g.hv));
      k++;
      for (const P of near)
        if (S.primDist(P, S.v3(p.x, p.y, p.z)) < 0.05) {
          hit++;
          const nm = world.objs[P.owner] ? world.objs[P.owner].name : '?';
          who[nm] = (who[nm] || 0) + 1;
          break;
        }
    }
  return { hit, k, who: Object.keys(who) };
}

// ---- Check the map ("Make trickable"): what a builder most often gets wrong, in what they changed
function meXChecks() {
  const out = [],
    E = ME.E,
    H = E.helpers || {},
    edited = new Set([...Object.keys(E.moved || {}), ...E.added.map((a, i) => 'add:' + i)]),
    items = HV.items.length && HV.of === world.objs ? HV.items : (HV.items = hvItems());
  const mine = it =>
    it.src === 'add' ||
    (it.src === 'hand' &&
      it.pc &&
      (edited.has(meId(it.pc.p)) ||
        (H.set && Object.keys(H.set).some(k => k.startsWith((it.pc.p.addIdx != null ? 'add:' + it.pc.p.addIdx : it.pc.p.key) + '#')))));
  for (const it of items) {
    if (it.t === 'gap' && (mine(it) || it.src === 'auto')) {
      const r = hvGapCheck(it.g, it.o.id);
      if (r.hit / r.k > 0.15 && (mine(it) || r.hit / r.k > 0.5))
        out.push({
          bad: 1,
          txt: `Gap "${it.name}" is ${Math.round((100 * r.hit) / r.k)}% blocked${r.who.length ? ' by ' + r.who.slice(0, 2).join(', ') : ''}`,
          sid: it.sid,
          at: it.mid
        });
    }
    if (it.t === 'ou' && mine(it)) {
      const g = it.g;
      if (g.under < 0.25)
        out.push({ txt: `"${it.name}": the under line is ${g.under.toFixed(2)} m up: too low to fly under`, sid: it.sid, at: it.mid });
      else {
        let blocked = 0;
        for (let k = 1; k <= 5; k++) {
          const p = g.a
            .clone()
            .lerp(g.b, k / 6)
            .setY(g.under * 0.5);
          if (
            world.prims.some(
              P =>
                P.owner !== it.o.id &&
                !P.leaf &&
                P.aabb &&
                P.aabb.min.y <= p.y &&
                P.aabb.max.y >= p.y &&
                S.primDist(P, S.v3(p.x, p.y, p.z)) < 0
            )
          )
            blocked++;
        }
        if (blocked >= 4) out.push({ txt: `"${it.name}": something solid fills the space under it`, sid: it.sid, at: it.mid });
      }
      if (g.over - g.under > 6)
        out.push({
          txt: `"${it.name}": ${(g.over - g.under).toFixed(1)} m between under and over: passes may not count`,
          sid: it.sid,
          at: it.mid
        });
    }
  }
  // pieces moved or added: floating, or run into something
  for (const p of ME.pieces) {
    if (!edited.has(meId(p))) continue;
    const prims = p.ids.flatMap(id => world.objs[id].prims).filter(q => q.aabb);
    if (!prims.length) continue;
    const ids = new Set(p.ids),
      y0 = Math.min(...prims.map(q => q.aabb.min.y));
    if (y0 > 0.06) {
      const pts = prims
        .filter(q => q.aabb.min.y < y0 + 0.05)
        .map(q => S.v3((q.aabb.min.x + q.aabb.max.x) / 2, y0 - 0.03, (q.aabb.min.z + q.aabb.max.z) / 2));
      const held = pts.some(pt =>
        world.prims.some(
          P => !ids.has(P.owner) && P.aabb && P.aabb.max.y >= pt.y - 0.1 && P.aabb.min.y <= pt.y + 0.1 && S.primDist(P, pt) < 0.08
        )
      );
      if (!held) out.push({ txt: `${p.name} floats ${y0.toFixed(2)} m up`, id: meId(p), at: Vp(p.pivot) });
    }
    let into = null;
    for (const q of prims) {
      const c = S.v3((q.aabb.min.x + q.aabb.max.x) / 2, (q.aabb.min.y + q.aabb.max.y) / 2, (q.aabb.min.z + q.aabb.max.z) / 2);
      const P = world.prims.find(
        P =>
          !ids.has(P.owner) &&
          !P.leaf &&
          P.aabb &&
          c.x > P.aabb.min.x &&
          c.x < P.aabb.max.x &&
          c.y > P.aabb.min.y &&
          c.y < P.aabb.max.y &&
          c.z > P.aabb.min.z &&
          c.z < P.aabb.max.z &&
          S.primDist(P, c) < -0.05
      );
      if (P && world.objs[P.owner] && world.objs[P.owner].kind !== 'edge') {
        into = world.objs[P.owner].name;
        break;
      }
    }
    if (into) out.push({ txt: `${p.name} runs into ${into}`, id: meId(p), at: Vp(p.pivot) });
  }
  HV.checks = out;
  mePanels();
}

// ---- the panel parts mapedit.js asks for
function meXHelperPanel() {
  if (!HV) return '';
  const it = hvItem(HV.sel);
  if (!it) return '';
  const T = { ou: 'Over/under', rd: 'Round over/under', gap: 'Gap', pole: 'Pole' }[it.t],
    X = it.src === 'hand' && hvXf(it),
    changed = X && ME.E.helpers && ME.E.helpers.set && ME.E.helpers.set[X.key + '#' + it.pc.i],
    src =
      it.src === 'auto'
        ? 'made automatically by the Surveyor (flat boxes with air under them, roof edges, low gaps)'
        : it.src === 'add'
          ? 'added by you'
          : changed
            ? 'changed by you'
            : 'tagged by hand on the map',
    g = it.g,
    f = (k, v, st) =>
      `<label>${k}<input type="number" step="${st}" data-mexf="${k}" value="${(+v).toFixed(2)}" ${ME.locked || it.t === 'pole' ? 'disabled' : ''}></label>`;
  let fields = '';
  if (it.t === 'ou')
    fields =
      f('under m', g.under, 0.05) +
      f('over m', g.over, 0.05) +
      f('length m', g.a.distanceTo(g.b), 0.1) +
      (g.floor != null ? f('floor m', g.floor, 0.1) : '');
  if (it.t === 'rd') fields = f('radius m', g.r, 0.05) + f('under m', g.under, 0.05) + f('over m', g.over, 0.05);
  if (it.t === 'gap') fields = f('width m', 2 * g.hu, 0.05) + (g.round ? '' : f('height m', 2 * g.hv, 0.05)) + f('centre m', g.c.y, 0.05);
  if (it.t === 'pole') fields = f('radius m', g.r, 0.01) + f('height m', Math.abs(g.b.y - g.a.y), 0.1);
  const F = HV.fly && HV.fly.sid === it.sid ? HV.fly : null,
    flyH = F
      ? `<div class="meFly">${F.note ? `<p class="note">${esc(F.note)}</p>` : ''}${F.res
          .map(
            r =>
              `<div class="${r.n === r.tried && r.tried ? 'ok' : r.n ? 'some' : 'bad'}">${r.n === r.tried && r.tried ? '✓' : r.n ? '◐' : '✗'} ${esc(r.t)} <small>${r.n} of ${r.tried} called here${r.n < r.tried && r.got ? ' · the game said: ' + esc(r.got.slice(0, 90)) : ''}</small></div>`
          )
          .join('')}${F.busy ? '<p class="note">the bot is flying…</p>' : ''}</div>`
      : '',
    gr = HV.gapRes && HV.gapRes.sid === it.sid ? HV.gapRes.r : null,
    gapH = gr
      ? `<p class="note ${gr.hit ? 'bad' : ''}">${gr.hit ? `${gr.hit} of ${gr.k} points of the opening touch ${esc(gr.who.join(', '))}: a whoop may not fit` : `Clear: all ${gr.k} points of the opening have 5 cm of air`}</p>`
      : '';
  return `<h4>◈ ${T}: ${esc(it.name)}</h4><p class="note">${src}.${it.t === 'pole' ? " A pole is the piece's own trunk: move or scale the piece to change it." : ME.locked ? " This map can't be changed: make your own map from it." : ' Drag the handles (Shift snaps), or type the numbers.'}</p>
    <div class="meFields">${fields}</div>
    <div class="row">${it.t === 'ou' || it.t === 'rd' ? `<button data-mex="flyit" ${F && F.busy ? 'disabled' : ''} title="The bot flies a Powerloop, a Matty Flip and a Split S here, 3 times each, and the game judges them">✈ Fly it</button>` : ''}${it.t === 'gap' ? '<button data-mex="gapcheck">Check the opening</button>' : ''}${!ME.locked && it.t !== 'pole' ? `<button data-mex="hoff" class="ghost">${it.src === 'add' ? 'Delete' : 'Turn off'}</button>` : ''}${changed ? '<button data-mex="hreset" class="ghost">Put back</button>' : ''}</div>${flyH}${gapH}`;
}
// the workspace (meshell.js) puts these in its own places: the helpers' switches in the inspector, the checks and the history
// in the bottom panel's tabs
function meXHelpersHtml() {
  if (!HV) return '';
  const n = HV.items.length && HV.of === world.objs ? HV.items : [],
    cnt = t =>
      n.filter(i => (t === 'auto' ? i.src === 'auto' : (t === 'ou' ? i.t === 'ou' || i.t === 'rd' : i.t === t) && i.src !== 'auto')).length;
  return `<div class="row"><button data-mex="helpers" class="${HV.on ? 'on' : ''}" title="H">◈ ${HV.on ? 'Hide' : 'Show'} helpers</button>${!ME.locked ? '<button data-mex="addou" title="A new over/under line where you are looking">＋ Over/under</button><button data-mex="addgap">＋ Gap</button>' : ''}</div>
    ${
      HV.on
        ? `<div class="meHelpKey">${[
            ['ou', 'over/unders', HC.over],
            ['gap', 'gaps', HC.gap],
            ['pole', 'poles', HC.pole],
            ['auto', 'automatic (dashed)', 0xbbbbbb]
          ]
            .map(
              ([k, l, c]) =>
                `<label class="chk"><input type="checkbox" data-mexshow="${k}" ${HV.show[k] ? 'checked' : ''}><i style="background:#${c.toString(16).padStart(6, '0')}"></i>${l} <small>${cnt(k)}</small></label>`
            )
            .join('')}</div><p class="note">Yellow: fly below it to go under. Blue: above it to go over. Click a helper to pick it.</p>`
        : ''
    }`;
}
function meXChecksHtml() {
  if (!HV) return '';
  const C = HV.checks;
  return `<div class="row"><button data-mex="checks" title="Blocked gaps, over/unders with no room, floating and overlapping pieces, in what you changed">✓ Check the map</button>${C ? `<span class="note">${C.length ? C.length + ' to look at · click one to go to it' : 'All good: nothing to look at in what you changed.'}</span>` : '<span class="note">Looks at what you moved or added: blocked gaps, over/unders with no room under them, floating pieces, pieces run into others.</span>'}</div>
    ${C && C.length ? `<div class="meList">${C.map((c, i) => `<button data-mexcheck="${i}" class="${c.bad ? 'bad' : 'warnRow'}">${c.bad ? '✗' : '!'} ${esc(c.txt)}</button>`).join('')}</div>` : ''}`;
}
function meXHistHtml(max = 40) {
  const hist = ME.undo.slice(-max).reverse();
  return hist.length
    ? `<div class="meList"><button class="sel" disabled>● Now</button>${hist.map((u, i) => `<button data-mexundo="${i + 1}" title="Go back to before this (it can be redone)">↶ ${esc(u.l)} <small>${new Date(u.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</small></button>`).join('')}</div>`
    : '<p class="note">Nothing changed yet in this visit. Every change gets a line here; click one to go back to before it.</p>';
}
function meXSelTools(ps) {
  if (!HV || ME.locked) return '';
  const many = ps.length > 1;
  return `<div class="row">${many ? '<button data-mex="alignx" title="Same x as the first one picked">Line up ↔</button><button data-mex="alignz" title="Same z as the first one picked">Line up ↕</button><button data-mex="aligny" title="Same height as the first one picked">Same height</button>' : ''}${ps.length > 2 ? '<button data-mex="space">Space evenly</button>' : ''}</div>
    <div class="row"><button data-mex="mirx" title="Copies on the other side of the line x = 0 (the map's middle, west to east)">Mirror copy ↔</button><button data-mex="mirz" title="Copies on the other side of the line z = 0 (the map's middle, north to south)">Mirror copy ↕</button></div>
    <details class="meArray"><summary>Array copies…</summary><div class="meFields"><label>copies<input id="meArrN" type="number" min="1" max="50" value="${HV.arrN || 4}"></label><label>step m<input id="meArrS" type="number" step="0.1" value="${HV.arrS || 2}"></label><label>along<select id="meArrD">${[
      ['facing', 'its facing'],
      ['x', 'x'],
      ['z', 'z'],
      ['ring', 'a ring (step = radius)']
    ]
      .map(([v, l]) => `<option value="${v}" ${(HV.arrD || 'facing') === v ? 'selected' : ''}>${l}</option>`)
      .join('')}</select></label></div><div class="row"><button data-mex="array">Make copies</button></div></details>`;
}
// ---- surface snapping
function hvHit(e, skip) {
  if (!objRoot) return null;
  const hits = meCast(e).intersectObjects(objRoot.children, true);
  for (const h of hits) if (!skip || !skip.has(h.object)) return h;
  return null;
}
function meXPlaceAt(e) {
  if (!HV || !HV.snap) return null;
  const h = hvHit(e);
  return h && h.face && h.face.normal.clone().transformDirection(h.object.matrixWorld).y > 0.5 ? h.point : null;
}
function meXSnapDY(D) {
  if (!HV || !HV.snap || !D.items || !D.items.length) return 0;
  const it = D.items[0],
    skip = new Set(D.items.flatMap(x => x.meshes)),
    x = it.pv.x + D.d.x,
    z = it.pv.z + D.d.z,
    r = new THREE.Raycaster(V(x, 300, z), V(0, -1, 0));
  for (const h of r.intersectObjects(objRoot ? objRoot.children : [], true))
    if (!skip.has(h.object)) return +(h.point.y - it.pv.y).toFixed(3);
  return +(-it.pv.y).toFixed(3);
}

// ---- measure tape
function hvMeasureClick(e) {
  const h = hvHit(e),
    p = h ? h.point.clone() : meFloor(e);
  if (!p) return;
  const M = HV.measure;
  if (M.pts.length >= 2) M.pts = [];
  M.pts.push(p);
  meToolbar();
}
const hvMeasureTxt = () => {
  const [a, b] = HV.measure.pts,
    d = a.distanceTo(b);
  return `${d.toFixed(2)} m · ${(d * 3.2808).toFixed(1)} ft · across ${Math.hypot(b.x - a.x, b.z - a.z).toFixed(2)} m · up ${(b.y - a.y).toFixed(2)} m`;
};
function hvMeasureDraw() {
  const M = HV.measure,
    want = mode === 'mapedit' && M.on && M.pts.length === 2;
  if (M.line && (!want || M.line.userData.k !== M.pts)) {
    scene.remove(M.line);
    M.line.geometry.dispose();
    M.line = null;
  }
  if (want && !M.line) {
    M.line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(M.pts), hLine(0xff5ad1, false, 1));
    M.line.renderOrder = 46;
    M.line.userData.k = M.pts;
    scene.add(M.line);
  }
}

// ---- recent and favourite assets (mapedit.js meLibList)
function meXLibGroups() {
  const fav = store.get('meFav', []).filter(a => S.ASSETS.includes(a)),
    rec = store.get('meRecent', []).filter(a => S.ASSETS.includes(a));
  return [...(fav.length ? [['★ Favourites', fav]] : []), ...(rec.length ? [['Recent', rec]] : [])];
}
function meXRecent(a) {
  store.set('meRecent', [a, ...store.get('meRecent', []).filter(x => x !== a)].slice(0, 8));
}

// ---- clicks and keys
document.addEventListener(
  'click',
  e => {
    if (!HV || mode !== 'mapedit') return;
    const fv = e.target.closest('[data-mefav]');
    if (fv) {
      e.stopImmediatePropagation();
      e.preventDefault();
      const a = fv.dataset.mefav,
        L = store.get('meFav', []);
      store.set('meFav', L.includes(a) ? L.filter(x => x !== a) : [a, ...L].slice(0, 30));
      meLibList();
      return;
    }
    const u = e.target.closest('[data-mexundo]');
    if (u) {
      meUndo(+u.dataset.mexundo);
      return;
    }
    const c = e.target.closest('[data-mexcheck]');
    if (c) {
      const k = HV.checks && HV.checks[+c.dataset.mexcheck];
      if (!k) return;
      if (k.at) {
        ME.cam.t.copy(k.at);
        ME.cam.dist = Math.min(ME.cam.dist, 14);
      }
      if (k.sid) {
        HV.on = true;
        HV.sel = k.sid;
        ME.sel.clear();
      } else if (k.id) {
        HV.sel = null;
        ME.sel = new Set([k.id]);
      }
      meSelBox();
      hvHandles();
      mePanels();
      return;
    }
    const b = e.target.closest('[data-mex]');
    if (!b) return;
    const k = b.dataset.mex,
      it = HV.sel && hvItem(HV.sel);
    if (k === 'helpers') {
      HV.on = !HV.on;
      store.set('meHelpers', HV.on);
      if (!HV.on) HV.sel = null;
      hvHandles();
      mePanels();
    }
    if (k === 'addou' || k === 'addgap') meXAddHelper(k === 'addou' ? 'ou' : 'gap');
    if (k === 'flyit' && it) meXFlyIt(it);
    if (k === 'gapcheck' && it) {
      HV.gapRes = { sid: it.sid, r: hvGapCheck(it.g, it.o.id) };
      mePanels();
    }
    if (k === 'hoff' && it) meXHelperOff(it);
    if (k === 'hreset' && it) meXHelperReset(it);
    if (k === 'checks') {
      meTab('checks', true);
      meXChecks();
    }
    if (k === 'measure') {
      HV.measure.on = !HV.measure.on;
      HV.measure.pts = [];
      meToolbar();
    }
    if (k === 'snap') {
      HV.snap = !HV.snap;
      store.set('meSnap', HV.snap);
      meToolbar();
    }
    if (/^align[xyz]$|^space$|^array$|^mir[xz]$/.test(k)) meXArrange(k);
  },
  true
);
addEventListener('change', e => {
  if (!HV || mode !== 'mapedit') return;
  const s = e.target.closest('[data-mexshow]');
  if (s) {
    HV.show[s.dataset.mexshow] = s.checked;
    store.set('meHelpShow', HV.show);
    HV.cullAt = 0;
    return;
  }
  const f = e.target.closest('[data-mexf]');
  if (f) {
    const it = HV.sel && hvItem(HV.sel),
      v = +f.value;
    if (!it || !Number.isFinite(v)) return;
    const g = {
        ...it.g,
        a: it.g.a && it.g.a.clone(),
        b: it.g.b && it.g.b.clone(),
        c: it.g.c && it.g.c.clone(),
        n: it.g.n && it.g.n.clone(),
        u: it.g.u && it.g.u.clone()
      },
      k = f.dataset.mexf;
    if (k === 'under m') g.under = Math.min(v, g.over);
    if (k === 'over m') g.over = Math.max(v, g.under);
    if (k === 'floor m') g.floor = Math.min(v, g.under);
    if (k === 'radius m') g.r = Math.max(0.1, v);
    if (k === 'length m' && v > 0.1) {
      const m = g.a.clone().lerp(g.b, 0.5),
        d = g.b.clone().sub(g.a).normalize();
      g.a = m.clone().addScaledVector(d, -v / 2);
      g.b = m.clone().addScaledVector(d, v / 2);
    }
    if (k === 'width m') g.hu = Math.max(0.05, v / 2);
    if (k === 'height m') g.hv = Math.max(0.05, v / 2);
    if (k === 'centre m') g.c.y = v;
    meXSetHelper(it, g, 'Change ' + k.replace(' m', ''));
    return;
  }
  if (e.target.id === 'meArrN') HV.arrN = Math.max(1, Math.min(50, Math.round(+e.target.value) || 1));
  if (e.target.id === 'meArrS') HV.arrS = +e.target.value || 2;
  if (e.target.id === 'meArrD') HV.arrD = e.target.value;
});
addEventListener(
  'keydown',
  e => {
    if (!HV || mode !== 'mapedit' || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) || e.ctrlKey || e.metaKey) return;
    if (e.code === 'KeyH') {
      HV.on = !HV.on;
      store.set('meHelpers', HV.on);
      if (!HV.on) HV.sel = null;
      hvHandles();
      mePanels();
    }
    if (e.code === 'KeyM') {
      HV.measure.on = !HV.measure.on;
      HV.measure.pts = [];
      meToolbar();
    }
    if (e.code === 'Escape' && (HV.measure.on || HV.sel)) {
      // first (a capturing listener): Esc lets go of the measure or the picked helper before mapedit.js would close the editor
      e.stopImmediatePropagation();
      HV.measure.on = false;
      HV.measure.pts = [];
      HV.sel = null;
      hvHandles();
      mePanels();
    }
    if ((e.code === 'Delete' || e.code === 'Backspace') && HV.sel && !ME.sel.size) {
      const it = hvItem(HV.sel);
      if (it) {
        e.stopImmediatePropagation();
        meXHelperOff(it);
      }
    }
  },
  true
);

// ---- line up, space evenly, array copies
function meXArrange(k) {
  if (ME.locked) return meLockedHint();
  const ps = [...ME.sel].map(mePiece).filter(Boolean);
  if (!ps.length) return;
  const pv = ps.map(mePivot);
  if (k === 'alignx' || k === 'alignz' || k === 'aligny') {
    if (ps.length < 2) return;
    mePush(k === 'aligny' ? 'Same height' : 'Line up');
    const ax = k.slice(-1);
    ps.forEach((p, i) => {
      if (i)
        meApply(p, V(ax === 'x' ? pv[0].x - pv[i].x : 0, ax === 'y' ? pv[0].y - pv[i].y : 0, ax === 'z' ? pv[0].z - pv[i].z : 0), 0, 1);
    });
    meCommit();
  }
  if (k === 'space' && ps.length > 2) {
    // along the line between the two that are furthest apart
    let A = 0,
      B = 1,
      best = -1;
    for (let i = 0; i < pv.length; i++)
      for (let j = i + 1; j < pv.length; j++) {
        const d = pv[i].distanceTo(pv[j]);
        if (d > best) {
          best = d;
          A = i;
          B = j;
        }
      }
    const dir = pv[B].clone().sub(pv[A]),
      L = dir.length();
    if (L < 0.01) return;
    dir.normalize();
    const order = pv.map((p, i) => [p.clone().sub(pv[A]).dot(dir), i]).sort((a, b) => a[0] - b[0]);
    mePush('Space evenly');
    order.forEach(([, i], n) => {
      const want = pv[A].clone().addScaledVector(dir, (L * n) / (order.length - 1));
      meApply(ps[i], V(want.x - pv[i].x, 0, want.z - pv[i].z), 0, 1);
    });
    meCommit();
  }
  if (k === 'mirx' || k === 'mirz') {
    // mirror copies across the line x = 0 or z = 0 through the map's middle (symmetric maps): the copy's place mirrored, its turn
    // mirrored, a block's tilt with it. A piece that is not the same both ways (a slide, a house) can only turn, not flip.
    const made = [];
    for (const p of ps) {
      const asset = p.addIdx != null ? ME.E.added[p.addIdx].asset : S.ASSETS.includes(p.name) ? p.name : ME_SAME[p.name];
      if (!asset) continue;
      const v0 = mePivot(p),
        xf = meXf(p),
        b = { ...meBlockOf(p) };
      if (!made.length) mePush('Mirror ' + (k === 'mirx' ? 'across x = 0' : 'across z = 0'));
      const X = k === 'mirx' ? -v0.x : v0.x,
        Z = k === 'mirz' ? -v0.z : v0.z;
      let r = k === 'mirx' ? -xf.ry : 180 - xf.ry;
      if (k === 'mirx' && b.rz) b.rz = -b.rz;
      if (k === 'mirz' && b.rx) b.rx = -b.rx;
      if (k === 'mirz' && b.rz) b.rz = -b.rz; // the half turn (180 - ry) turns the sideways tilt round too
      r = ((r % 360) + 360) % 360;
      ME.E.added.push({ asset, x: +X.toFixed(2), y: +v0.y.toFixed(2), z: +Z.toFixed(2), ry: +r.toFixed(1), s: xf.s, ...b });
      made.push('add:' + (ME.E.added.length - 1));
    }
    if (!made.length)
      return flash('<b>NOTHING TO MIRROR</b><small>only pieces that are in the asset library can be copied</small>', 'near');
    meCommit();
    ME.sel = new Set(made);
    meSelBox();
    mePanels();
    return;
  }
  if (k === 'array') {
    const N = HV.arrN || 4,
      step = HV.arrS || 2,
      D = HV.arrD || 'facing',
      made = [];
    for (const p of ps) {
      const asset = p.addIdx != null ? ME.E.added[p.addIdx].asset : S.ASSETS.includes(p.name) ? p.name : ME_SAME[p.name];
      if (!asset) continue;
      const v0 = mePivot(p),
        xf = meXf(p),
        ry = (xf.ry * Math.PI) / 180;
      if (!made.length) mePush('Array of ' + N);
      for (let i = 1; i <= N; i++) {
        let x = v0.x,
          z = v0.z,
          r = xf.ry;
        if (D === 'x') x += step * i;
        else if (D === 'z') z += step * i;
        else if (D === 'ring') {
          const a = ry + (i / (N + 1)) * 2 * Math.PI;
          x = v0.x - Math.sin(ry) * step + Math.sin(a) * step;
          z = v0.z - Math.cos(ry) * step + Math.cos(a) * step;
          r = xf.ry + (i / (N + 1)) * 360;
        } else {
          x += -Math.sin(ry) * step * i;
          z += -Math.cos(ry) * step * i;
        }
        ME.E.added.push({
          asset,
          x: +x.toFixed(2),
          y: +v0.y.toFixed(2),
          z: +z.toFixed(2),
          ry: +(r % 360).toFixed(1),
          s: xf.s,
          ...meBlockOf(p)
        });
        made.push('add:' + (ME.E.added.length - 1));
      }
    }
    if (!made.length) {
      flash("<b>CAN'T COPY THAT</b><small>only things that are in the asset library</small>", 'near');
      return;
    }
    meCommit();
    ME.sel = new Set(made);
    meSelBox();
    mePanels();
  }
}
// tests
window.__pw = window.__pw || {};
window.__pw.me = Object.assign(window.__pw.me || {}, {
  HV,
  ME: () => ME,
  items: () => (HV.of === world.objs ? HV.items : (hvRebuild(), HV.items)),
  set: meXSetHelper,
  off: meXHelperOff,
  add: meXAddHelper,
  fly: meXFlyIt,
  checks: () => (meXChecks(), HV.checks),
  open: () => openMapEditor(),
  newMap: n => meNewMap(n),
  pick: sid => ((HV.sel = sid), hvHandles(), mePanels()),
  arrange: k => meXArrange(k),
  handle: k => {
    const h = HV.hgrp.children.find(x => x.userData.h === k);
    return h ? hvScreen(h.position) : null;
  }
});
