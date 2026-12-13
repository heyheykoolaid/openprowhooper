// ---- Shaping blocks by hand (bob, 2026-12-13: "a suite of primitive objects where you can drag the edges/corners to alter the
// shapes"). With one building block picked, small handles sit on its four sides, its top and its four top corners: dragging one
// moves that side (a corner moves two) while the far side stays put. The size snaps to the grid step when the grid is on (Shift:
// 0.5 m; Ctrl: free). The math is pure in maps.js (S.blockExt, S.blockHandles, S.blockResize; test/shapes.js). Tilted blocks take
// handles as if level. While dragging the block's meshes are stretched for the preview; letting go writes the size and rebuilds.
const SH = { grp: new THREE.Group(), meshes: [], drag: null, txt: '' };
SH.grp.visible = false;
SH.grp.renderOrder = 41;
scene.add(SH.grp);
const SH_GEO = new THREE.BoxGeometry(1, 1, 1),
  SH_MAT = {
    side: new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false, transparent: true, opacity: 0.95 }),
    corner: new THREE.MeshBasicMaterial({ color: 0xffd34d, depthTest: false, transparent: true, opacity: 0.95 }),
    on: new THREE.MeshBasicMaterial({ color: 0x5affc8, depthTest: false, transparent: true, opacity: 1 })
  };
// the one block picked (an added entry with asset block:…), or -1
function meShapeIdx() {
  if (mode !== 'mapedit' || ME.locked || ME.place || ME.sel.size !== 1 || (HV && HV.measure && HV.measure.on)) return -1;
  const p = mePiece([...ME.sel][0]);
  if (!p || p.addIdx == null) return -1;
  const a = ME.E.added[p.addIdx];
  return a && /^block:/.test(a.asset) ? p.addIdx : -1;
}
function meShapeTick() {
  const i = SH.drag ? SH.drag.i : meShapeIdx(),
    a = SH.drag ? SH.drag.cur : i >= 0 && ME.E.added[i];
  SH.grp.visible = !!a && !(ME.drag && ME.drag.moved);
  if (!SH.grp.visible) return;
  const hs = S.blockHandles(a);
  while (SH.meshes.length < hs.length) {
    const m = new THREE.Mesh(SH_GEO, SH_MAT.side);
    m.renderOrder = 41;
    SH.grp.add(m);
    SH.meshes.push(m);
  }
  SH.meshes.forEach((m, k) => {
    const h = hs[k];
    m.visible = !!h;
    if (!h) return;
    m.userData.h = h;
    m.position.set(h.p[0], h.p[1], h.p[2]);
    m.rotation.y = ((a.ry || 0) * Math.PI) / 180;
    const k0 = MS.ortho ? ME.cam.dist * 0.013 : meCam.position.distanceTo(m.position) * 0.013;
    m.scale.setScalar(Math.max(0.03, k0));
    m.material = SH.drag && SH.drag.h.id === h.id ? SH_MAT.on : h.corner ? SH_MAT.corner : SH_MAT.side;
  });
}
function meShapePick(e) {
  if (!SH.grp.visible) return null;
  SH.grp.updateMatrixWorld(true);
  // of the handles under the mouse, the one whose middle is nearest it on screen (a side handle and a corner can overlap)
  const hits = meCast(e).intersectObjects(
      SH.meshes.filter(m => m.visible),
      false
    ),
    r = canvas.getBoundingClientRect();
  let best = null,
    bd = Infinity;
  for (const h of hits) {
    const q = h.object.position.clone().project(meCam),
      d = Math.hypot(((q.x + 1) / 2) * r.width + r.left - e.clientX, ((1 - q.y) / 2) * r.height + r.top - e.clientY);
    if (d < bd) ((bd = d), (best = h.object.userData.h));
  }
  return best;
}
// where the mouse is on the plane the handle moves in: level for the sides and corners, upright (facing the view) for the top
function meShapePoint(e, h) {
  const ray = meCast(e).ray,
    p = new THREE.Vector3(h.p[0], h.p[1], h.p[2]),
    n = h.ax[0] === 1 ? meCam.getWorldDirection(new THREE.Vector3()).setY(0) : new THREE.Vector3(0, 1, 0);
  if (n.lengthSq() < 1e-6) n.set(0, 0, 1);
  const out = new THREE.Vector3();
  return ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n.normalize(), p), out) ? out : null;
}
function meShapeDims(a) {
  const B = S.cleanBlock(a),
    T = S.BLOCK_TYPES[a.asset.slice(6)],
    s = a.s || 1,
    f = v => (v * s).toFixed(2);
  return T.round === 3
    ? `${f(B.d[0])} m across`
    : T.round === 2
      ? `${f(B.d[0])} across × ${f(B.d[1])} m high`
      : `${f(B.d[0])} × ${f(B.d[1])} × ${f(B.d[2])} m`;
}
canvas.addEventListener(
  'mousedown',
  e => {
    if (mode !== 'mapedit' || e.button !== 0) return;
    const i = meShapeIdx();
    if (i < 0) return;
    const h = meShapePick(e);
    if (!h) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const a = ME.E.added[i],
      p = mePiece('add:' + i),
      ids = new Set(p ? p.ids : []),
      meshes = [];
    objRoot.traverse(o => {
      if ((o.isMesh || o.isLight) && ids.has(o.userData.oid)) {
        o.updateMatrix();
        o.userData.m0 = o.matrix.clone();
        meshes.push(o);
      }
    });
    SH.drag = {
      i,
      h,
      a0: JSON.parse(JSON.stringify(a)),
      cur: JSON.parse(JSON.stringify(a)),
      meshes,
      x: e.clientX,
      y: e.clientY,
      moved: false
    };
  },
  true
);
addEventListener('mousemove', e => {
  const D = SH.drag;
  if (!D || mode !== 'mapedit') return;
  if (Math.abs(e.clientX - D.x) + Math.abs(e.clientY - D.y) > 3) D.moved = true;
  if (!D.moved) return;
  const p = meShapePoint(e, D.h);
  if (!p) return;
  const st = e.ctrlKey || e.metaKey ? 0 : meSnapStep(e) || 0;
  D.cur = S.blockResize(D.a0, D.h, [p.x, p.y, p.z], st);
  // the preview: the block's meshes stretched from the old size to the new one, about its own turn
  const t0 = S.blockExt(D.a0.asset.slice(6), S.cleanBlock(D.a0).d),
    t1 = S.blockExt(D.cur.asset.slice(6), S.cleanBlock(D.cur).d),
    r = ((D.a0.ry || 0) * Math.PI) / 180,
    y0 = D.a0.y || 0,
    M = new THREE.Matrix4()
      .makeTranslation(D.cur.x, y0, D.cur.z)
      .multiply(new THREE.Matrix4().makeRotationY(r))
      .multiply(new THREE.Matrix4().makeScale(t1.x / (t0.x || 1), t1.top / (t0.top || 1), t1.z / (t0.z || 1)))
      .multiply(new THREE.Matrix4().makeRotationY(-r))
      .multiply(new THREE.Matrix4().makeTranslation(-D.a0.x, -y0, -D.a0.z));
  for (const m of D.meshes) {
    m.matrixAutoUpdate = false;
    m.matrix.multiplyMatrices(M, m.userData.m0);
    m.matrixWorldNeedsUpdate = true;
  }
  if (ME.box) ME.box.visible = false;
  SH.txt = meShapeDims(D.cur);
});
addEventListener('mouseup', () => {
  const D = SH.drag;
  if (!D) return;
  SH.drag = null;
  SH.txt = '';
  if (!D.moved || JSON.stringify(D.cur) === JSON.stringify(D.a0)) {
    for (const m of D.meshes) m.matrixAutoUpdate = true;
    return;
  }
  mePush('Reshape ' + ((S.BLOCK_TYPES[D.a0.asset.slice(6)] || {}).label || 'block').toLowerCase());
  ME.E.added[D.i] = D.cur;
  meCommit();
  ME.sel = new Set(['add:' + D.i]);
  meSelBox();
  mePanels();
});
// for tests: the handles of the picked block, and a drag of one to a world point (as a mouse drag would end)
window.__pw.me = Object.assign(window.__pw.me || {}, {
  shape: () => {
    const i = meShapeIdx();
    return i < 0 ? null : { i, a: ME.E.added[i], hs: S.blockHandles(ME.E.added[i]), shown: SH.grp.visible };
  },
  shapeDrag: (id, p, st = 0) => {
    const i = meShapeIdx();
    if (i < 0) return null;
    const a = ME.E.added[i],
      h = S.blockHandles(a).find(x => x.id === id);
    if (!h) return null;
    mePush('Reshape');
    ME.E.added[i] = S.blockResize(a, h, p, st);
    meCommit();
    ME.sel = new Set(['add:' + i]);
    meSelBox();
    return ME.E.added[i];
  },
  sh: SH
});
