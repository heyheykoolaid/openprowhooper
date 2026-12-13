// ---- The Map Editor, phase 4 (bob, 2026-12-13): face and edge snapping, My assets, the checks panel with fixes, the import report
// and the tour. After mediag.js; shares the game module's scope (ME, MS, HV, MD, world, store, S …).
const MB = { hl: null, tourAt: -1, rep: null, checksE: null, autoRun: false };

// ---- face and edge snapping: a dragged piece's box is pulled against the boxes of what is near it (S.snapBox in maps.js)
const meBoxOf = ids => {
  const b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const id of ids)
    for (const q of (world.objs[id] || { prims: [] }).prims)
      if (q.aabb) {
        b[0] = Math.min(b[0], q.aabb.min.x);
        b[1] = Math.min(b[1], q.aabb.min.y);
        b[2] = Math.min(b[2], q.aabb.min.z);
        b[3] = Math.max(b[3], q.aabb.max.x);
        b[4] = Math.max(b[4], q.aabb.max.y);
        b[5] = Math.max(b[5], q.aabb.max.z);
      }
  return b[0] < Infinity ? b : null;
};
function meFaceSnap(D, axes, e) {
  D.snapHit = null;
  if (!MS.snap.faces || (e && (e.ctrlKey || e.metaKey)) || !D.items || !D.items.length) return;
  if (D.fb === undefined) {
    const ids = new Set(D.items.flatMap(it => it.p.ids));
    D.fb = meBoxOf(ids);
    D.fo = [];
    if (D.fb) {
      const cx = (D.fb[0] + D.fb[3]) / 2,
        cz = (D.fb[2] + D.fb[5]) / 2;
      for (const q of world.prims) {
        if (!q.aabb || q.leaf || ids.has(q.owner)) continue;
        const o = world.objs[q.owner];
        if (!o || o.kind === 'edge' || o.kind === 'ground') continue;
        const a = q.aabb;
        if (a.max.x - a.min.x > 40 || a.max.z - a.min.z > 40 || a.max.y - a.min.y > 40) continue; // floors, halls, shells
        if (Math.abs((a.min.x + a.max.x) / 2 - cx) > 40 || Math.abs((a.min.z + a.max.z) / 2 - cz) > 40) continue;
        D.fo.push({ b: [a.min.x, a.min.y, a.min.z, a.max.x, a.max.y, a.max.z], name: o.name });
      }
    }
  }
  if (!D.fb || !D.fo.length) return;
  const box = D.fb.map((v, i) => v + D.d.getComponent(i % 3)),
    thr = Math.max(0.08, Math.min(0.4, ME.cam.dist * 0.008)),
    r = S.snapBox(box, D.fo, thr, axes),
    names = new Set();
  let snapped = null;
  for (const a of axes)
    if (r.hit[a] != null) {
      D.d.setComponent(a, +(D.d.getComponent(a) + r.d[a]).toFixed(3));
      names.add(r.hit[a]);
      snapped = r.box;
    }
  D.d.y = Math.max(-D.y0, D.d.y);
  if (snapped) {
    D.snapHit = [...names];
    D.snapBox = snapped;
  }
}
function meFaceSnapDone() {
  if (MB.hl) MB.hl.visible = false;
}
// the outline of the moved box while it is snapped, and a word in the coordinates line
function meBuildTick() {
  const D = mode === 'mapedit' && ME.drag;
  if (!MB.hl) {
    MB.hl = new THREE.Box3Helper(new THREE.Box3(), 0x5affc8);
    MB.hl.material.depthTest = false;
    MB.hl.renderOrder = 45;
    MB.hl.visible = false;
    scene.add(MB.hl);
  }
  const on = !!(D && D.snapHit && D.snapBox);
  MB.hl.visible = on;
  if (on)
    MB.hl.box.set(new THREE.Vector3(D.snapBox[0], D.snapBox[1], D.snapBox[2]), new THREE.Vector3(D.snapBox[3], D.snapBox[4], D.snapBox[5]));
  meTourTick();
}

// ---- My assets: a picked set of pieces saved once (this browser), placed again on any map; a placed one is a group
const MINE_MAX = 60;
const meMine = () => store.get('meMyAssets', []).filter(a => a && a.id && Array.isArray(a.items));
const meMineOf = asset => meMine().find(a => 'mine:' + a.id === asset);
function meMineThumb(ids) {
  try {
    const b = meBoxOf(ids);
    if (!b) return '';
    const c = new THREE.Vector3((b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2),
      R = Math.max(1, Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2])),
      cam = new THREE.PerspectiveCamera(40, 4 / 3, 0.05, 2000);
    cam.position.set(c.x + R * 0.9, c.y + R * 0.7, c.z + R * 0.9);
    cam.lookAt(c);
    const keep = new Set(ids),
      hidden = [];
    if (objRoot)
      objRoot.traverse(o => {
        if (o.isMesh && o.visible && !keep.has(o.userData.oid)) {
          o.visible = false;
          hidden.push(o);
        }
      });
    const off = [MG.grp, HV && HV.grp, HV && HV.hgrp, ME.box, MB.hl, MS.gridObj, MS.startObj, MD && MD.colObj].filter(Boolean),
      was = off.map(o => o.visible);
    off.forEach(o => (o.visible = false));
    if (droneMesh) droneMesh.visible = false;
    const asp = cam.aspect;
    renderer.render(scene, cam);
    const W = 160,
      H = 120,
      cv = Object.assign(document.createElement('canvas'), { width: W, height: H }),
      src = renderer.domElement,
      s = Math.max(W / src.width, H / src.height);
    cv.getContext('2d').drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
    hidden.forEach(o => (o.visible = true));
    off.forEach((o, i) => (o.visible = was[i]));
    if (droneMesh) droneMesh.visible = true;
    cam.aspect = asp;
    let t = cv.toDataURL('image/webp', 0.7);
    if (!/^data:image\/webp/.test(t) || t.length > 30000) t = cv.toDataURL('image/jpeg', 0.65);
    return t.length <= 30000 ? t : '';
  } catch {
    return '';
  }
}
function meMineSave() {
  const ps = [...ME.sel].map(mePiece).filter(Boolean);
  if (!ps.length) return;
  const items = [],
    models = {};
  let skipped = 0;
  for (const p of ps) {
    const asset = p.addIdx != null ? ME.E.added[p.addIdx].asset : S.ASSETS.includes(p.name) ? p.name : ME_SAME[p.name];
    if (!asset) {
      skipped++;
      continue;
    }
    const pv = mePivot(p),
      xf = meXf(p);
    items.push({ asset, x: pv.x, y: pv.y, z: pv.z, ry: xf.ry, s: xf.s, ...meBlockOf(p) });
    if (/^model:/.test(asset) && ME.E.models && ME.E.models[asset.slice(6)]) models[asset.slice(6)] = ME.E.models[asset.slice(6)];
  }
  if (!items.length)
    return flash("<b>CAN'T SAVE THAT</b><small>only blocks, models and things from the asset library can be saved</small>", 'warn');
  const L = meMine();
  if (L.length >= MINE_MAX) return flash(`<b>${MINE_MAX} ASSETS AT MOST</b><small>delete one of yours first</small>`, 'warn');
  const def = ps.length === 1 ? ps[0].name : 'My structure',
    name = prompt('Save as your own asset, named:', def);
  if (name == null) return;
  const nm =
      String(name)
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, 40) || def,
    pv = {
      x: items.reduce((a, i) => a + i.x, 0) / items.length,
      y: Math.min(...items.map(i => i.y || 0)),
      z: items.reduce((a, i) => a + i.z, 0) / items.length
    },
    // through the layer's own cleaner: only what a map can hold
    C = meClean({
      map: MAP_ID,
      moved: {},
      removed: [],
      added: S.assetPack(items, pv),
      models: Object.keys(models).length ? models : undefined
    }),
    A = {
      id: 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      name: nm,
      at: new Date().toISOString(),
      items: C.added,
      thumb: meMineThumb(ps.flatMap(p => p.ids))
    };
  if (C.models) A.models = C.models;
  const all = [A, ...L];
  try {
    store.set('meMyAssets', all);
    if (!meMine().some(a => a.id === A.id)) throw 0;
  } catch {
    return flash('<b>NO ROOM TO SAVE IT</b><small>this browser is full: delete some of your assets or maps</small>', 'warn');
  }
  MS.cat = 'My assets';
  MS.tab = 'assets';
  meLibrary();
  flash(
    `<b>SAVED TO MY ASSETS</b><small>${esc(nm)} · ${C.added.length} piece${C.added.length === 1 ? '' : 's'}${skipped ? ` · ${skipped} left out (not in the library)` : ''} · on every map</small>`
  );
  meTabs();
}
function meMinePlace(asset, f, keep) {
  const A = meMineOf(asset);
  if (!A) return false;
  const E = ME.E;
  if (A.models) {
    E.models = E.models || {};
    const need = Object.keys(A.models).filter(id => !E.models[id]);
    if (Object.keys(E.models).length + need.length > 12) {
      flash('<b>12 MODELS AT MOST ON A MAP</b><small>this asset brings models this map has no room for</small>', 'warn');
      return true;
    }
  }
  mePush('Place ' + A.name);
  if (A.models) for (const [id, m] of Object.entries(A.models)) if (!E.models[id]) E.models[id] = m;
  const ry = (Math.round((((((ME.cam.yaw * 180) / Math.PI) % 360) + 360) % 360) / 90) * 90) % 360,
    placed = S.assetPlace(A.items, f.x, Math.max(0, f.y || 0), f.z, ry),
    ids = [];
  for (const a of placed) {
    E.added.push(a);
    ids.push('add:' + (E.added.length - 1));
  }
  if (ids.length > 1) (E.groups = E.groups || []).push(ids);
  if (!keep) {
    ME.place = null;
    meLibrary();
  }
  meCommit();
  ME.sel = new Set(ids);
  meSelBox();
  mePanels();
  return true;
}
function meMineGroup() {
  const L = meMine();
  return L.length ? [['My assets', L.map(a => 'mine:' + a.id)]] : [];
}
const meMineLabel = a => (meMineOf(a) || {}).name || 'My asset';
const meMineThumbSrc = a => (meMineOf(a) || {}).thumb || '';
document.addEventListener('click', e => {
  if (mode === 'mapedit' && e.target.closest('[data-me4="mine"]') && !ME.locked) meMineSave();
});
document.addEventListener(
  'click',
  e => {
    if (mode !== 'mapedit') return;
    const d = e.target.closest('[data-memine]');
    if (!d) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const [op, id] = d.dataset.memine.split(':'),
      L = meMine(),
      A = L.find(a => a.id === id);
    if (!A) return;
    if (op === 'del') {
      if (!confirm(`Delete "${A.name}" from your assets? (Copies already on maps stay.)`)) return;
      store.set(
        'meMyAssets',
        L.filter(a => a !== A)
      );
    }
    if (op === 'ren') {
      const n = prompt('Rename it:', A.name);
      if (n == null) return;
      A.name =
        String(n)
          .replace(/[\u0000-\u001f<>]/g, '')
          .trim()
          .slice(0, 40) || A.name;
      store.set('meMyAssets', L);
    }
    meLibrary();
  },
  true
);

// ---- the checks: errors, warnings and notes over the whole map, each with where it is and, where one is safe, a fix
const CK_TIER = { error: 0, warning: 1, note: 2 };
function meChecks4() {
  meXChecks(); // the helper checks (blocked gaps, over/unders, floating, overlapping) in what was changed
  const out = (HV.checks || []).map(c => {
    const t = c.bad
      ? 'error'
      : /floats/.test(c.txt)
        ? 'warning'
        : /runs into/.test(c.txt)
          ? 'note'
          : /between under and over/.test(c.txt)
            ? 'note'
            : 'warning';
    const x = { ...c, tier: t };
    if (/floats/.test(c.txt) && c.id) x.fix = { k: 'drop', id: c.id, txt: '⤓ Drop it' };
    return x;
  });
  const E = ME.E,
    sp = world.spawn;
  // the start: inside something solid, or outside the walls
  if (sp && sp.pos) {
    const P = S.v3(sp.pos.x, sp.pos.y + 0.15, sp.pos.z),
      inside = world.prims.find(
        q => q.aabb && !q.leaf && world.objs[q.owner] && world.objs[q.owner].kind !== 'edge' && S.primDist(q, P) < 0.06
      );
    if (inside)
      out.push({
        tier: 'error',
        txt: `The quad starts inside ${world.objs[inside.owner].name}`,
        at: new THREE.Vector3(P.x, P.y, P.z),
        fix: { k: 'spawn', txt: 'Move the start to clear ground' }
      });
    const B = world.bounds;
    if (B && (P.x < B.x[0] || P.x > B.x[1] || P.z < B.z[0] || P.z > B.z[1]))
      out.push({ tier: 'warning', txt: 'The start is outside the built area', at: new THREE.Vector3(P.x, P.y, P.z) });
  }
  // the same thing twice in the same place (a paste, a duplicate or an array gone twice): fly through one, hit the other
  const seen = new Map();
  E.added.forEach((a, i) => {
    const k = JSON.stringify({ ...a, x: Math.round(a.x * 50), y: Math.round((a.y || 0) * 50), z: Math.round(a.z * 50) });
    if (seen.has(k)) {
      const p = mePiece('add:' + i);
      out.push({
        tier: 'warning',
        txt: `Two ${meAssetLabel(a.asset)} in the same place`,
        id: 'add:' + i,
        at: p ? Vp(p.pivot) : null,
        fix: { k: 'dupe', i, txt: 'Remove the copy' }
      });
    } else seen.set(k, i);
  });
  // something to trick on
  const mineItems = (HV.items || []).filter(
    it =>
      it.src === 'add' ||
      (it.pc && it.pc.p && it.pc.p.addIdx != null) ||
      (it.src === 'auto' && it.o && world.objs[it.o.parent] && world.objs[it.o.parent].added)
  );
  if (E.added.length >= 3 && !mineItems.some(it => it.t !== 'pole'))
    out.push({
      tier: 'note',
      txt: 'Nothing you added counts as an over/under or a gap yet: give a block a tag, or add one with ◈ Helpers'
    });
  // heavy models
  const tris = Object.values(E.models || {}).reduce((a, m) => a + (m.i ? (m.i.length * 3) / 4 / 6 : 0), 0);
  if (tris > 30000)
    out.push({ tier: 'note', txt: `About ${Math.round(tris / 1000)}k triangles of imported models: slow computers may stutter` });
  out.sort((a, b) => CK_TIER[a.tier] - CK_TIER[b.tier]);
  HV.checks = out;
  MB.checksE = JSON.stringify(E);
  mePanels();
}
function meCheckFix(i) {
  const c = HV.checks && HV.checks[i];
  if (!c || !c.fix || ME.locked) return;
  const f = c.fix;
  if (f.k === 'drop') {
    ME.sel = new Set([f.id]);
    meDrop();
  }
  if (f.k === 'spawn') {
    const sp = world.spawn,
      clear = p => !world.prims.some(q => q.aabb && !q.leaf && S.primDist(q, p) < 0.3);
    let got = null;
    for (let r = 0; r <= 12 && !got; r += 0.5)
      for (let k = 0; k < (r ? 16 : 1) && !got; k++) {
        const a = (k / 16) * Math.PI * 2,
          p = S.v3(sp.pos.x + Math.cos(a) * r, 0.6, sp.pos.z + Math.sin(a) * r);
        if (clear(p) && clear(S.v3(p.x, 1.4, p.z))) got = p;
      }
    if (!got) return flash('<b>NO CLEAR GROUND NEAR IT</b><small>set the start by hand in Map settings</small>', 'warn');
    mePush('Move the start clear');
    ME.E.spawn = { x: +got.x.toFixed(2), y: 0, z: +got.z.toFixed(2), yaw: +(((sp.yaw || 0) * 180) / Math.PI).toFixed(1) };
    meCommit();
  }
  if (f.k === 'dupe') {
    ME.sel = new Set(['add:' + f.i]);
    meDelete();
  }
  meChecks4();
}
function meChecks4Html() {
  const C = HV.checks,
    stale = C && MB.checksE && MB.checksE !== JSON.stringify(ME.E),
    n = t => (C || []).filter(c => c.tier === t).length,
    ic = { error: '✗', warning: '!', note: 'i' };
  return `<div class="row"><button data-mex4="run" class="primary">✓ Check the map</button>${
    C
      ? `<span class="note">${C.length ? `${n('error')} error${n('error') === 1 ? '' : 's'} · ${n('warning')} warning${n('warning') === 1 ? '' : 's'} · ${n('note')} note${n('note') === 1 ? '' : 's'}${stale ? ' · <b>out of date: run it again</b>' : ''}` : 'All good: nothing to look at.'}</span>${C.some(c => c.fix && c.tier !== 'note') && !ME.locked ? '<button data-mex4="fixall" title="Every fix that only drops pieces, moves the start or grows the map">Fix what is safe</button>' : ''}`
      : '<span class="note">Blocked gaps, over/unders with no room, floating or overlapping pieces in what you changed, the same piece twice in one place, the start.</span>'
  }</div>
    ${C && C.length ? `<div class="meList meChecks">${C.map((c, i) => `<div class="meCk ${c.tier}"><button data-mexcheck="${i}" title="Go to it">${ic[c.tier]} ${esc(c.txt)}</button>${c.fix && !ME.locked ? `<button data-mex4fix="${i}" class="ghost">${esc(c.fix.txt)}</button>` : ''}</div>`).join('')}</div>` : ''}`;
}
document.addEventListener(
  'click',
  e => {
    if (mode !== 'mapedit') return;
    const r = e.target.closest('[data-mex4]');
    if (r) {
      e.stopImmediatePropagation();
      if (r.dataset.mex4 === 'run') meChecks4();
      if (r.dataset.mex4 === 'fixall') {
        const tried = new Set();
        for (let guard = 0; guard < 30; guard++) {
          const i = (HV.checks || []).findIndex(c => c.fix && c.tier !== 'note' && !tried.has(c.txt + '|' + (c.id || '')));
          if (i < 0) break;
          const c = HV.checks[i];
          tried.add(c.txt + '|' + (c.id || ''));
          meCheckFix(i);
        }
      }
      return;
    }
    const fx = e.target.closest('[data-mex4fix]');
    if (fx) {
      e.stopImmediatePropagation();
      meCheckFix(+fx.dataset.mex4fix);
    }
  },
  true
);

// ---- the import report: after an imported model is placed the first time, what the game reads on it
function meImportReport(asset) {
  if (!MB.rep || MB.rep !== asset) return;
  MB.rep = null;
  const id = asset.slice(6),
    M = (ME.E.models || {})[id],
    p = mePiece([...ME.sel][0]);
  if (!M || !p) return;
  // its own size (the collision boxes' extent, in cm, before any turn), else what it covers on the map
  const b = meBoxOf(p.ids),
    lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity],
    sc = (ME.E.added[p.addIdx] || {}).s || 1;
  for (const q of Array.isArray(M.b) ? M.b : [])
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], q[k] - q[k + 3]);
      hi[k] = Math.max(hi[k], q[k] + q[k + 3]);
    }
  const size = lo[0] < Infinity ? hi.map((v, k) => ((v - lo[k]) / 100) * sc) : b ? [b[3] - b[0], b[4] - b[1], b[5] - b[2]] : null,
    tris = M.i ? Math.round((M.i.length * 3) / 4 / 6) : 0,
    boxes = Array.isArray(M.b) ? M.b.length : 0,
    ids = new Set(p.ids),
    objs = p.ids.map(i => world.objs[i]).filter(Boolean),
    auto = world.objs.filter(x => x && x.auto && ids.has(x.parent)),
    ou = objs.filter(o => o.obstacle).length + auto.filter(o => o.obstacle && !o.gap).length,
    gaps = objs.filter(o => o.gap).length + auto.filter(o => o.gap).length,
    warn = [];
  if (!boxes) warn.push("No collision: you'll fly straight through it. Import it again with Detailed or One box if it should be solid.");
  if (size && Math.min(...size) < 0.03) warn.push('Thinner than 3 cm somewhere along a side: the collision may miss it.');
  if (size && Math.max(...size) > 60) warn.push('Over 60 m across: check the size you typed.');
  if (!ou && !gaps)
    warn.push('The game reads no over/under or gap on it. Add one with ◈ Helpers, or check the shape is flat where you fly under it.');
  if (tris > 15000) warn.push(`${tris.toLocaleString()} triangles: heavy for slow computers.`);
  const el =
    $('#meImpRep') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'meImpRep', className: 'modal' }));
  el.classList.remove('hide');
  el.innerHTML = `<div class="panel" style="max-width:480px"><h3>Imported: ${esc(M.name || 'Model')}</h3>
    <div class="meKvs">${meKv('Size', size ? size.map(v => v.toFixed(2)).join(' × ') + ' m' : '—')}${meKv('Triangles', tris.toLocaleString())}${meKv('Collision', boxes ? boxes + ' box' + (boxes === 1 ? '' : 'es') : 'none')}${meKv('Over/unders', String(ou))}${meKv('Gaps', String(gaps))}</div>
    ${warn.length ? `<ul class="meRepWarn">${warn.map(w => `<li>${esc(w)}</li>`).join('')}</ul>` : '<p class="note">Looks good: solid, a sensible size, and something to trick on.</p>'}
    <p class="note">The same facts stay in the inspector under Trick helpers while it is picked.</p>
    <div class="row"><button data-merep="helpers">◈ Show helpers</button><button data-merep="ok" class="primary">OK</button></div></div>`;
}
function meAfterPlace(asset) {
  if (/^model:/.test(asset)) meImportReport(asset);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-merep]');
  if (!b) return;
  $('#meImpRep').classList.add('hide');
  if (b.dataset.merep === 'helpers' && HV && !HV.on) {
    HV.on = true;
    mePanels();
  }
});

// ---- the tour: seven steps the first time the editor opens (store 'meTourDone'); ? → Take the tour plays it again
const TOUR = [
  ['#meTop', 'The top bar', "Your map's name, whether it is saved, undo and redo, Save, the File menu (codes, files, sharing) and ▶ FLY."],
  ['#meRail', 'Tools', 'Move, turn and scale what you pick. Place, the measuring tape, the trick helpers and Frame are here too.'],
  ['#meBottom', 'Assets', 'Drag anything onto the map: building blocks, every piece of every map, your imported models, and My assets.'],
  ['#meSide', 'The inspector', 'Type a position, a size, a tag. Pick several and Save as my asset to reuse a structure on any map.'],
  [
    '#meSnapBar',
    'Snapping',
    'The grid, turn and scale steps, Surface (set down on what is under it) and Faces (pull up against the blocks around it).'
  ],
  ['#meVpBar', 'The view', 'Top, front and side views, frame what is picked, and Show: the grid, the trick helpers, the collision view.'],
  [
    '[data-mefly="start"]',
    'Fly it',
    'Test fly from the start, or from where the view looks (V). Press B to come back exactly where you were.'
  ]
];
function meTourStart() {
  MB.tourAt = 0;
  meTourDraw();
}
function meTourEnd() {
  MB.tourAt = -1;
  store.set('meTourDone', true);
  const el = $('#meTour');
  if (el) el.remove();
}
function meTourDraw() {
  const st = TOUR[MB.tourAt];
  if (!st) return meTourEnd();
  let el = $('#meTour');
  if (!el) {
    el = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'meTour' }));
    el.innerHTML = '<div class="meTourHole"></div><div class="meTourCard"></div>';
  }
  el.querySelector('.meTourCard').innerHTML = `<small>${MB.tourAt + 1} of ${TOUR.length}</small><h4>${st[1]}</h4><p>${st[2]}</p>
    <div class="row">${MB.tourAt ? '<button data-metour="back" class="ghost">Back</button>' : ''}<button data-metour="next" class="primary">${MB.tourAt === TOUR.length - 1 ? 'Done' : 'Next'}</button><button data-metour="skip" class="ghost">Skip the tour</button></div>`;
  MB.tourSig = null;
  meTourTick();
}
function meTourTick() {
  const el = $('#meTour');
  if (!el) return;
  if (mode !== 'mapedit') return meTourEnd();
  const t = $(TOUR[MB.tourAt][0]),
    r =
      t && t.offsetParent !== null
        ? t.getBoundingClientRect()
        : { left: innerWidth / 2 - 100, top: innerHeight / 2 - 40, width: 200, height: 80 },
    sig = [r.left, r.top, r.width, r.height, innerWidth, innerHeight].map(Math.round).join();
  if (sig === MB.tourSig) return;
  MB.tourSig = sig;
  const h = el.querySelector('.meTourHole'),
    c = el.querySelector('.meTourCard'),
    pad = 6;
  Object.assign(h.style, {
    left: r.left - pad + 'px',
    top: r.top - pad + 'px',
    width: r.width + 2 * pad + 'px',
    height: r.height + 2 * pad + 'px'
  });
  const cw = 320,
    below = r.top + r.height + 14 + 170 < innerHeight,
    x = Math.max(10, Math.min(innerWidth - cw - 10, r.left + r.width / 2 - cw / 2)),
    y = below ? r.top + r.height + 14 : Math.max(10, r.top - 14 - c.offsetHeight);
  // a tall element (the side panel): the card beside it
  if (r.height > innerHeight * 0.6) {
    const left = r.left > innerWidth / 2;
    Object.assign(c.style, { left: (left ? r.left - cw - 14 : r.left + r.width + 14) + 'px', top: Math.max(10, r.top + 40) + 'px' });
  } else Object.assign(c.style, { left: x + 'px', top: y + 'px' });
}
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest('[data-metour]');
    if (!b) return;
    e.stopImmediatePropagation();
    const k = b.dataset.metour;
    if (k === 'start') return meTourStart();
    if (k === 'skip') return meTourEnd();
    MB.tourAt += k === 'back' ? -1 : 1;
    if (MB.tourAt >= TOUR.length) return meTourEnd();
    meTourDraw();
  },
  true
);
addEventListener(
  'keydown',
  e => {
    if (MB.tourAt < 0 || !$('#meTour')) return;
    if (e.code === 'Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      meTourEnd();
    }
    if (e.code === 'Enter' || e.code === 'ArrowRight') {
      e.stopImmediatePropagation();
      e.preventDefault();
      MB.tourAt++;
      meTourDraw();
    }
    if (e.code === 'ArrowLeft' && MB.tourAt > 0) {
      e.stopImmediatePropagation();
      e.preventDefault();
      MB.tourAt--;
      meTourDraw();
    }
  },
  true
);
// the first visit: the tour once the workspace is drawn (not when coming back from a test flight)
function meTourMaybe() {
  if (store.get('meTourDone', false) || MB.tourAt >= 0) return;
  setTimeout(() => {
    if (mode === 'mapedit' && !store.get('meTourDone', false) && MB.tourAt < 0) meTourStart();
  }, 600);
}

window.__pw = window.__pw || {};
window.__pw.me = Object.assign(window.__pw.me || {}, {
  mb: MB,
  faceSnap: meFaceSnap,
  mineSave: meMineSave,
  minePlace: (asset, x, z) => meMinePlace(asset, new THREE.Vector3(x, 0, z), false),
  mine: meMine,
  checks4: meChecks4,
  checkFix: meCheckFix,
  tour: meTourStart,
  commit: () => meCommit(),
  scr: (x, y, z) => hvScreen(new THREE.Vector3(x, y, z)),
  tourEnd: meTourEnd
});
