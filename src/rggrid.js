// ============================================================ RaceGOW: building on the grid (owner, 2026-12-03)
// "what if like, the world worked on a grid space, and you could place the pipes, then the pipes create an invisible 'face' which can
// be created as a gate, or even open space/squares can be gates, too, which could be 'painted'. you could then choose that gate at that
// part of the sequence, and modify it's side to pass through". Then: 24 in, painted gates show faintly while racing, flat faces for dives.
// Three tools in the race editor's Grid group: ▦ Pipe (click a lattice point, then another on the same line: a pipe; it carries on
// from there; Esc or a right-click lets go), ▧ Paint (click a square of the grid next to the structure: a gate; squares that touch on
// one plane join one gate; click a painted square to wipe it), ⟳ Lap (click gates in the order they are flown; each step goes the
// way the camera looks through it; Shift-click flips the last step, Ctrl-click takes it off; New lap starts over). The pure part (the
// lattice, faces, painting, pipes) is in racegow.js (`gridOf`, `gridSegs`, `faceClosed`, `gridPaint`, `gridPipe`); test/racegow.js.
const GRID = { on: false, tool: 'paint', A: null, hover: null, g: new THREE.Group(), key: '' };
scene.add(GRID.g);
const gridG = () => RG.gridOf(ed.track);
// the lattice the tools work in: round the structure (or the middle of the room), 2 sections out, up to 7 sections high
function gridBox(G) {
  const segs = RG.gridSegs(ed.track, G),
    pts = segs.flatMap(s => [s.a, s.b]);
  for (const e of ed.track.elements)
    if (e.gsq)
      for (const [a, b] of e.gsq.sq) pts.push(e.gsq.ax === 'x' ? [e.gsq.c, b, a] : e.gsq.ax === 'z' ? [a, b, e.gsq.c] : [a, e.gsq.c, b]);
  if (!pts.length) pts.push([-3, 0, -3], [3, 0, 3]);
  const lo = [0, 1, 2].map(q => Math.min(...pts.map(p => p[q])) - (q === 1 ? 0 : 2)),
    hi = [0, 1, 2].map(q => Math.max(...pts.map(p => p[q])) + (q === 1 ? 2 : 2));
  lo[1] = 0;
  hi[1] = Math.max(hi[1], 4);
  return { lo, hi: hi.map((v, q) => Math.min(v, lo[q] + 30)), segs };
}
// the layouts' own openings become painted gates the first time the grid is used on a track (their geometry is unchanged)
function gridAdopt(G) {
  for (const e of ed.track.elements) {
    if (e.type !== 'checkpoint' || e.gsq) continue;
    const P = RG.poseOf(e),
      cells = e.cells && e.cells.length ? e.cells : null;
    const p = RG.paramsOf(e),
      rects = cells || [[-p.w / 2, p.w / 2, p.lift, p.lift + p.h]];
    let ax = null,
      c = null,
      sq = [],
      ok = true;
    for (const [x0, x1, y0, y1] of rects) {
      const cs = [P.W(S.v3(x0, y0, 0)), P.W(S.v3(x1, y1, 0))].map(w => [(w.x - G.ox) / G.U, w.y / G.U, (w.z - G.oz) / G.U]);
      if (cs.flat().some(v => Math.abs(v - Math.round(v)) > 0.03)) {
        ok = false;
        break;
      }
      const [A, B] = cs.map(q => q.map(Math.round)),
        flat = [0, 1, 2].find(q => A[q] === B[q]),
        a2 = flat === 0 ? 'x' : flat === 1 ? 'y' : 'z';
      if (flat === undefined || (ax && ax !== a2) || (c !== null && c !== A[flat])) {
        ok = false;
        break;
      }
      ax = a2;
      c = A[flat];
      const [ia, ib] = flat === 0 ? [2, 1] : flat === 1 ? [0, 2] : [0, 1];
      for (let a = Math.min(A[ia], B[ia]); a < Math.max(A[ia], B[ia]); a++)
        for (let b = Math.min(A[ib], B[ib]); b < Math.max(A[ib], B[ib]); b++) sq.push([a, b]);
    }
    if (ok && sq.length && sq.length <= 16) e.gsq = { ax, c, o: [G.ox, G.oz], sq };
  }
}
function gridBar() {
  const t = (k, l, tip) => `<button class="${GRID.on && GRID.tool === k ? 'on' : ''}" data-ea="grid:${k}" title="${tip}">${l}</button>`;
  return `<span class="edGroup">Grid ${t('pipe', '▦ Pipe', 'Draw PVC on the grid: click a point, then another on the same line')}${t('paint', '▧ Paint', 'Paint squares into gates: next to the structure, open space too')}${t('lap', '⟳ Lap', 'Click gates in the order they are flown; Shift flips the last, Ctrl takes it off')}${GRID.on && GRID.tool === 'lap' ? '<button data-ea="grid:newlap" title="Clear the lap and click it again">New lap</button>' : ''}</span>`;
}
function gridAct(v) {
  if (v === 'newlap') {
    edPush();
    ed.track.route = [];
    edRebuild();
    edPanels();
    edHint('Lap cleared: click the gates in order');
    return;
  }
  if (GRID.on && GRID.tool === v) GRID.on = false;
  else {
    GRID.on = true;
    GRID.tool = v;
    ed.place = null;
    ed.path = null;
    gridAdopt(gridG());
  }
  GRID.A = null;
  GRID.hover = null;
  gridDraw();
  edPanels();
  edHint(
    !GRID.on
      ? ''
      : v === 'pipe'
        ? 'Pipe: click a point, then another on the same line (it carries on from there). Esc lets go. Drag with right / Alt to orbit.'
        : v === 'paint'
          ? 'Paint: click a square to make it a gate; touching squares join one gate; click a painted square to wipe it.'
          : 'Lap: click the gates in the order they are flown (the way you look through it). Shift: flip the last. Ctrl: take it off.'
  );
}
// ---- picking
function gridNodePick(e) {
  const G = gridG(),
    bx = gridBox(G),
    r = edRay(e),
    cam = r.cam,
    rc = canvas.getBoundingClientRect(),
    vr = edViewRects().find(q => q.cam === cam) || { x: 0, w: rc.width },
    v = new THREE.Vector3();
  let best = null;
  const A = GRID.A;
  for (let i = bx.lo[0]; i <= bx.hi[0]; i++)
    for (let j = bx.lo[1]; j <= bx.hi[1]; j++)
      for (let k = bx.lo[2]; k <= bx.hi[2]; k++) {
        if (A && [i !== A[0], j !== A[1], k !== A[2]].filter(Boolean).length > 1) continue;
        const p = S.v3(G.ox + i * G.U, j * G.U, G.oz + k * G.U);
        v.set(p.x, p.y, p.z).project(cam);
        if (v.z > 1) continue;
        const sx = vr.x + ((v.x + 1) / 2) * vr.w,
          sy = ((1 - v.y) / 2) * rc.height,
          d = Math.hypot(sx - (e.clientX - rc.left), sy - (e.clientY - rc.top));
        if (d < 16 && (!best || d < best.d - 2 || (Math.abs(d - best.d) <= 2 && v.z < best.z))) best = { n: [i, j, k], d, z: v.z };
      }
  return best && best.n;
}
function gridFacePick(e) {
  const G = gridG(),
    bx = gridBox(G),
    E = RG.gridEdges(bx.segs),
    r = edRay(e).ray,
    painted = new Set();
  for (const el of ed.track.elements) if (el.gsq) for (const [a, b] of el.gsq.sq) painted.add([el.gsq.ax, el.gsq.c, a, b].join(','));
  const score = f => {
    if (painted.has([f.ax, f.c, f.a, f.b].join(','))) return 9;
    const n = RG.faceEdges(f).filter(([i, j, k, d]) => E.has([i, j, k, d].join(',')) || (d !== 1 && j === 0 && f.ax !== 'y')).length;
    if (n >= 2) return n;
    for (const [da, db] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1]
    ])
      if (painted.has([f.ax, f.c, f.a + da, f.b + db].join(','))) return 2;
    return 0;
  };
  let best = null;
  const o = r.origin,
    d = r.direction;
  const planes = [
    ['x', 0, bx.lo[0], bx.hi[0], q => G.ox + q * G.U],
    ['y', 1, 0, bx.hi[1], q => q * G.U],
    ['z', 2, bx.lo[2], bx.hi[2], q => G.oz + q * G.U]
  ];
  for (const [ax, q, c0, c1, at] of planes)
    for (let c = c0; c <= c1; c++) {
      const dc = q === 0 ? d.x : q === 1 ? d.y : d.z,
        oc = q === 0 ? o.x : q === 1 ? o.y : o.z;
      if (Math.abs(dc) < 1e-6) continue;
      const t = (at(c) - oc) / dc;
      if (t <= 0 || (best && t >= best.t)) continue;
      const p = { x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t },
        X = (p.x - G.ox) / G.U,
        Y = p.y / G.U,
        Z = (p.z - G.oz) / G.U;
      const f =
        ax === 'x'
          ? { ax, c, a: Math.floor(Z), b: Math.floor(Y) }
          : ax === 'z'
            ? { ax, c, a: Math.floor(X), b: Math.floor(Y) }
            : { ax, c, a: Math.floor(X), b: Math.floor(Z) };
      if (ax !== 'y' && (f.b < 0 || f.b >= bx.hi[1])) continue;
      if (score(f) < 2) continue;
      best = { f, t };
    }
  return best && best.f;
}
function gridGatePick(e) {
  const r = edRay(e);
  let best = null;
  for (const [id, m] of ed.meshes)
    for (const p of m.userData.panels || []) {
      const h = r.intersectObject(p, false)[0];
      if (h && (!best || h.distance < best.d)) {
        const fwd = new THREE.Vector3().setFromMatrixColumn(p.matrix, 2).negate();
        best = { id, d: h.distance, rev: fwd.dot(r.ray.direction) < 0 };
      }
    }
  return best;
}
// ---- drawing what the tool shows
function gridDraw() {
  rgClear(GRID.g);
  if (!GRID.on || mode !== 'editor' || !ed.track) return;
  const G = gridG(),
    bx = gridBox(G),
    mat = (c, op = 1) =>
      new THREE.MeshBasicMaterial({ color: c, transparent: op < 1, opacity: op, depthWrite: op >= 1, side: THREE.DoubleSide }),
    dot = (p, c, r = 0.035) => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), mat(c));
      m.position.set(p.x, p.y, p.z);
      GRID.g.add(m);
    },
    P = n => S.v3(G.ox + n[0] * G.U, n[1] * G.U, G.oz + n[2] * G.U);
  if (GRID.tool === 'pipe') {
    const near = GRID.A || GRID.hover;
    for (let i = bx.lo[0]; i <= bx.hi[0]; i++)
      for (let j = bx.lo[1]; j <= Math.min(bx.hi[1], 7); j++)
        for (let k = bx.lo[2]; k <= bx.hi[2]; k++) {
          if (near && Math.abs(i - near[0]) + Math.abs(j - near[1]) + Math.abs(k - near[2]) > 4) {
            if (j > 0) continue;
          }
          dot(P([i, j, k]), 0xe6ebf0, 0.026);
        }
    if (GRID.A) dot(P(GRID.A), 0x39ff6a, 0.06);
    if (GRID.hover) {
      dot(P(GRID.hover), 0xffd34d, 0.055);
      if (GRID.A) {
        const ok = [0, 1, 2].filter(q => GRID.A[q] !== GRID.hover[q]).length === 1;
        const ln = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints([P(GRID.A), P(GRID.hover)].map(p => new THREE.Vector3(p.x, p.y, p.z))),
          new THREE.LineBasicMaterial({ color: ok ? 0xffffff : 0xff5544 })
        );
        GRID.g.add(ln);
      }
    }
  }
  if (GRID.tool === 'paint') {
    // the openings the pipes close, faintly
    const E = RG.gridEdges(bx.segs),
      pts = [];
    for (const ax of ['x', 'y', 'z']) {
      const [c0, c1] = ax === 'x' ? [bx.lo[0], bx.hi[0]] : ax === 'z' ? [bx.lo[2], bx.hi[2]] : [1, bx.hi[1]];
      const [a0, a1] = ax === 'x' ? [bx.lo[2], bx.hi[2]] : [bx.lo[0], bx.hi[0]],
        [b0, b1] = ax === 'y' ? [bx.lo[2], bx.hi[2]] : [0, bx.hi[1]];
      for (let c = c0; c <= c1; c++)
        for (let a = a0; a < a1; a++)
          for (let b = b0; b < b1; b++) {
            const f = { ax, c, a, b };
            if (!RG.faceClosed(f, E)) continue;
            const q = RG.faceCorners(G, f);
            for (let i = 0; i < 4; i++) pts.push(q[i], q[(i + 1) % 4]);
          }
    }
    if (pts.length)
      GRID.g.add(
        new THREE.LineSegments(
          new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(p.x, p.y, p.z))),
          new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 })
        )
      );
  }
  if ((GRID.tool === 'paint' || GRID.tool === 'lap') && GRID.hover && GRID.hover.f) {
    const q = RG.faceCorners(G, GRID.hover.f),
      geo = new THREE.BufferGeometry().setFromPoints([q[0], q[1], q[2], q[0], q[2], q[3]].map(p => new THREE.Vector3(p.x, p.y, p.z)));
    geo.computeVertexNormals();
    GRID.g.add(new THREE.Mesh(geo, mat(GRID.hover.wipe ? 0xff5544 : 0x59d3e8, 0.4)));
  }
  if (GRID.tool === 'lap' && GRID.hover && GRID.hover.gate) {
    const m = ed.meshes.get(GRID.hover.gate.id),
      p = m && m.userData.panels[0];
    if (p) {
      const b = new THREE.Box3().setFromObject(p),
        c = b.getCenter(new THREE.Vector3()),
        fwd = new THREE.Vector3().setFromMatrixColumn(p.matrix, 2).negate();
      if (GRID.hover.gate.rev) fwd.negate();
      const ar = new THREE.ArrowHelper(fwd, c.clone().addScaledVector(fwd, -0.45), 0.9, 0xffd34d, 0.22, 0.14);
      GRID.g.add(ar);
      GRID.g.add(new THREE.Box3Helper(b, 0xffd34d));
    }
  }
}
// ---- the mouse (ahead of the editor's own handlers, only for a plain left click while a grid tool is on)
addEventListener(
  'pointerdown',
  e => {
    if (mode !== 'editor' || !GRID.on || e.target !== canvas || e.button !== 0 || e.altKey) return;
    const G = gridG();
    if (GRID.tool === 'pipe') {
      const n = gridNodePick(e);
      e.stopImmediatePropagation();
      if (!n) {
        GRID.A = null;
        gridDraw();
        return;
      }
      if (!GRID.A) GRID.A = n;
      else if (n.join() === GRID.A.join()) GRID.A = null;
      else if ([0, 1, 2].filter(q => GRID.A[q] !== n[q]).length === 1) {
        edPush();
        RG.gridPipe(ed.track, G, GRID.A, n);
        GRID.A = n;
        edRebuild();
        edPanels();
      } else edHint('A pipe runs along one line: pick a point straight along x, z or up from the green one');
      gridDraw();
      return;
    }
    if (GRID.tool === 'paint') {
      const f = gridFacePick(e);
      if (!f) return; // nothing there: let the editor orbit
      e.stopImmediatePropagation();
      edPush();
      const id = RG.gridPaint(ed.track, G, f);
      edRebuild();
      edPanels();
      edHint(id ? 'Painted. Touching squares join this gate; the Lap tool puts it in the lap.' : 'Wiped.');
      gridDraw();
      return;
    }
    if (GRID.tool === 'lap') {
      const g = gridGatePick(e);
      if (!g && !e.shiftKey && !e.ctrlKey) return;
      e.stopImmediatePropagation();
      edPush();
      const R = (ed.track.route = (ed.track.route || []).slice());
      const el = g && ed.track.elements.find(x => x.id === g.id);
      if (e.ctrlKey || e.metaKey) R.pop();
      else if (e.shiftKey) {
        if (R.length) R[R.length - 1] = /!$/.test(R[R.length - 1]) ? R[R.length - 1].slice(0, -1) : R[R.length - 1] + '!';
      } else if (el && !RG.CATALOG[el.type].start && !RG.CATALOG[el.type].finish) R.push(g.id + (g.rev ? '!' : ''));
      else if (el) edHint('The start / finish begins and ends every lap: it is not a step');
      const listed = new Set(R.map(st => RG.stepId(st))),
        rest = ed.track.elements.filter(
          x =>
            RG.CATALOG[x.type] &&
            RG.CATALOG[x.type].gate &&
            !RG.CATALOG[x.type].start &&
            !RG.CATALOG[x.type].finish &&
            !x.hidden &&
            !listed.has(x.id)
        ).length;
      if (!e.shiftKey && !e.ctrlKey && el && !RG.CATALOG[el.type].start)
        edHint(
          `Step ${R.length}: ${g.rev ? 'the other way' : 'the way it faces'}.${rest ? ` ${rest} gate${rest > 1 ? 's' : ''} not clicked yet still come at the end of the lap.` : ''}`
        );
      edRebuild();
      edPanels();
      gridDraw();
    }
  },
  true
);
let gridMoveT = 0;
addEventListener('pointermove', e => {
  if (mode !== 'editor' || !GRID.on || e.target !== canvas || ed.drag) return;
  const now = performance.now();
  if (now - gridMoveT < 33) return;
  gridMoveT = now;
  let h = null;
  if (GRID.tool === 'pipe') h = gridNodePick(e);
  else if (GRID.tool === 'paint') {
    const f = gridFacePick(e);
    if (f) {
      const key = [f.ax, f.c, f.a, f.b].join(',');
      const wipe = ed.track.elements.some(
        el => el.gsq && el.gsq.ax === f.ax && el.gsq.c === f.c && el.gsq.sq.some(([a, b]) => a === f.a && b === f.b)
      );
      h = { f, key, wipe };
    }
  } else if (GRID.tool === 'lap') {
    const g = gridGatePick(e);
    if (g) h = { gate: g };
  }
  const k = JSON.stringify(h);
  if (k === GRID.key) return;
  GRID.key = k;
  GRID.hover = h;
  gridDraw();
});
addEventListener(
  'keydown',
  e => {
    if (mode !== 'editor' || !GRID.on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (GRID.A) GRID.A = null;
      else gridAct(GRID.tool);
      gridDraw();
    }
  },
  true
);
addEventListener('contextmenu', () => {
  if (mode === 'editor' && GRID.on && GRID.A) {
    GRID.A = null;
    gridDraw();
  }
});
window.__pw.grid = {
  state: GRID,
  act: v => gridAct(v),
  draw: () => gridDraw(),
  G: () => gridG(),
  // for tests: where a world point is on the screen (the 3D view)
  px: (x, y, z) => {
    edCams();
    const v = new THREE.Vector3(x, y, z).project(edCamP),
      rc = canvas.getBoundingClientRect();
    return [rc.left + ((v.x + 1) / 2) * rc.width, rc.top + ((1 - v.y) / 2) * rc.height];
  },
  cam: (t, dist, yaw, pitch) => {
    ed.cam.t.set(t[0], t[1], t[2]);
    ed.cam.dist = dist;
    ed.cam.yaw = yaw;
    ed.cam.pitch = pitch;
  },
  track: () => ed.track
};
