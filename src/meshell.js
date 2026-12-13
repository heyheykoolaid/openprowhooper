// ============================================================ the Map Editor's workspace (bob, 2026-12-13: the editor upgrade, phase 1)
// The screen around the 3D view: a top bar (the map's name, whether it is saved, undo / redo, Save, the File menu, FLY, Exit), a tool
// rail on the left, the inspector on the right (what is picked, or the map), a bottom panel with tabs (Assets, Pieces, Checks,
// History), a view bar (perspective / orthographic, top / front / side, frame, what to show) and a snapping bar. It draws only: every
// change still goes through mapedit.js (mePush / meApply / meCommit) and the layer format is unchanged. Save keeps a saved point
// (Revert goes back to it); between saves autosave keeps every change, so a closed tab or a crash loses nothing.
// (Concatenated into the game module after meimport.js.)
const MS = {
  tab: store.get('meTab', 'assets'),
  bOff: store.get('meBOff', false),
  grp: store.get('meGrp', {}), // inspector groups the pilot closed
  cat: store.get('meCat', 'All'),
  snap: Object.assign({ grid: true, step: 0.25, ang: 0, scl: 0, faces: true }, store.get('meSnapCfg', {})),
  ortho: false,
  autoOrtho: false, // a view preset turned orthographic on: orbiting turns it off again
  grid: store.get('meGridOn', true),
  menu: null, // 'file' | 'show'
  keys: false,
  noSelBox: false,
  pq: '',
  savedS: null, // the saved point when it is too big to keep in storage twice
  gridObj: null
};
(() => {
  const g = new THREE.GridHelper(400, 400, 0x6a7590, 0x3a4252);
  g.material.transparent = true;
  g.material.opacity = 0.32;
  g.material.depthWrite = false;
  g.position.y = 0.015;
  g.renderOrder = 1;
  g.visible = false;
  MS.gridObj = g;
  scene.add(g);
  // where the quad starts: a ring on the ground and an arrow the way it faces (drawn only in the editor)
  const st = new THREE.Group(),
    m = new THREE.MeshBasicMaterial({ color: 0x4dff9a, transparent: true, opacity: 0.85, depthTest: false }),
    ring = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.52, 40), m),
    arrow = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.6, 16), m);
  ring.rotation.x = -Math.PI / 2;
  arrow.rotation.x = -Math.PI / 2;
  arrow.position.set(0, 0.05, -0.75);
  st.add(ring, arrow);
  st.renderOrder = 5;
  st.visible = false;
  MS.startObj = st;
  scene.add(st);
})();
const meMapUI = () => $('#mapEditUI');
// the free part of the screen between the panels (the CSS variables of #mapEditUI)
function meViewRect() {
  return { l: 52, t: 46, r: innerWidth <= 1150 ? 270 : 330, b: MS.bOff ? 34 : 260 };
}

// ---- saving: autosave keeps every change (mapedit.js meSave); Save marks a point to come back to
const meSavedS = () => (MY_MAP ? (MY_MAP.saved ? JSON.stringify(MY_MAP.saved) : MS.savedS) : null);
function meMarkSaved() {
  if (!MY_MAP || ME.official) return;
  const s = JSON.stringify(ME.E);
  if (s.length < 400000) {
    MY_MAP.saved = JSON.parse(s);
    MS.savedS = null;
  } else {
    delete MY_MAP.saved; // models make it big: the saved point is kept for this visit only
    MS.savedS = s;
  }
  store.set('myMaps', MY_MAPS);
}
function meShellOpen() {
  MS.menu = null;
  MB.autoRun = false;
  if (!ME.testing) HV.checks = null;
  MS.keys = false;
  MS.savedS = null;
  meMapUI().classList.toggle('bOff', MS.bOff);
  if (!$('#meFile')) {
    const d = document.createElement('div');
    d.innerHTML =
      '<input type="file" id="meFile" accept=".json,application/json" class="hide"><input type="file" id="meRefFile" accept="image/*" class="hide">';
    meMapUI().append(...d.children);
  }
  if (MY_MAP && !MY_MAP.saved)
    meMarkSaved(); // first visit: what is there counts as saved
  else if (MY_MAP && meSavedS() !== JSON.stringify(ME.E))
    flash('<b>CHANGES KEPT</b><small>what you changed since your last save is still here (autosave) · File → Revert goes back</small>');
  if (!ME.testing) meTourMaybe();
}
function meShellClose() {
  MS.gridObj.visible = false;
  MS.startObj.visible = false;
  MS.menu = null;
}
function meStateOf() {
  if (ME.official) return ['draft', 'Official draft · not published'];
  if (ME.locked) return ['locked', 'Read-only'];
  if (!MY_MAP) return ['locked', ''];
  return meSavedS() === JSON.stringify(ME.E) ? ['saved', 'Saved'] : ['dirty', 'Unsaved changes · autosaved'];
}
function meSaveNow() {
  if (ME.locked) return meSaveAs();
  meSave();
  if (ME.official) {
    flash('<b>DRAFT KEPT</b><small>File → Publish for everyone puts it live</small>');
    return meToolbar();
  }
  meMarkSaved();
  flash(`<b>SAVED</b><small>${esc(MY_MAP.name)}</small>`);
  meToolbar();
}
function meSaveAs() {
  const def = MY_MAP && !ME.official ? MY_MAP.name + ' copy' : (COMM_MAP ? COMM_MAP.name : world.baseTitle || MAP_ID) + ' remix',
    n = prompt('Save as a new map, named:', def);
  if (n == null) return;
  meNewMap(n, JSON.parse(JSON.stringify(ME.E)));
  meMarkSaved();
  meToolbar();
}
function meRevert() {
  const s = meSavedS();
  if (!MY_MAP || ME.official || !s) return;
  if (s === JSON.stringify(ME.E)) return flash('<b>NOTHING TO REVERT</b><small>no changes since your last save</small>', 'near');
  if (!confirm('Go back to your last save? (Undo brings the changes back.)')) return;
  mePush('Revert to last save');
  ME.E = meClean(JSON.parse(s));
  ME.E.map = MAP_ID;
  ME.sel.clear();
  meCommit();
}

// ---- snapping (the snapping bar): grid, angle and scale steps; Shift forces 0.5 m / 15°; Ctrl while dragging turns it off
const meSnapStep = e => (e && (e.ctrlKey || e.metaKey) ? 0 : e && e.shiftKey ? 0.5 : MS.snap.grid ? MS.snap.step : 0);
function meSnapTurn(D, a, e) {
  const A = e && (e.ctrlKey || e.metaKey) ? 0 : e && e.shiftKey ? 15 : MS.snap.ang;
  if (!A || !D.items || !D.items.length) return Math.round(a);
  const r0 = meXf(D.items[0].p).ry;
  return Math.round(Math.round((r0 + a) / A) * A - r0);
}
function meSnapScale(D, ds, e) {
  const st = e && (e.ctrlKey || e.metaKey) ? 0 : MS.snap.scl;
  if (!st || !D.items || !D.items.length) return +ds.toFixed(3);
  const s0 = meXf(D.items[0].p).s;
  return +(Math.max(st, Math.round((s0 * ds) / st) * st) / s0).toFixed(4);
}

// ---- views
function meView(k) {
  const c = ME.cam;
  if (k === 'top') c.pitch = 1.55;
  if (k === 'front') {
    c.pitch = 0.03;
    c.yaw = 0;
  }
  if (k === 'side') {
    c.pitch = 0.03;
    c.yaw = Math.PI / 2;
  }
  if (!MS.ortho) MS.autoOrtho = true;
  MS.ortho = true;
  meToolbar();
}
function meOrbitStart() {
  // orbiting out of a preset view goes back to perspective, as it was
  if (!MS.autoOrtho) return;
  MS.autoOrtho = false;
  MS.ortho = false;
  meToolbar();
}
function meFrameBox(bb) {
  if (bb.isEmpty()) return;
  const c = bb.getCenter(new THREE.Vector3()),
    r = Math.max(1.5, bb.getSize(new THREE.Vector3()).length() / 2);
  ME.cam.t.copy(c);
  ME.cam.dist = Math.max(3, Math.min(250, r * 2.4));
}
function meFrameSel() {
  const ps = [...ME.sel].map(mePiece).filter(Boolean);
  if (!ps.length) return;
  const ids = new Set(ps.flatMap(p => p.ids)),
    bb = new THREE.Box3();
  if (objRoot)
    objRoot.traverse(o => {
      if (o.isMesh && ids.has(o.userData.oid)) bb.expandByObject(o);
    });
  if (bb.isEmpty()) for (const p of ps) bb.expandByPoint(mePivot(p));
  meFrameBox(bb);
}
function meFrameMap() {
  const B = world.bounds || { x: [-40, 40], z: [-40, 40] };
  ME.cam.t.set((B.x[0] + B.x[1]) / 2, 0, (B.z[0] + B.z[1]) / 2);
  ME.cam.dist = Math.min(240, Math.max(30, Math.max(B.x[1] - B.x[0], B.z[1] - B.z[0]) * 0.75));
}

// ---- box select: drag on empty ground; pieces whose middle is inside are picked (Shift / Ctrl: added to the selection)
function meBoxDraw(D, e) {
  const b = $('#meBox'),
    r = meMapUI().getBoundingClientRect();
  if (!D.moved) return;
  b.style.display = 'block';
  b.style.left = Math.min(D.x, e.clientX) - r.left + 'px';
  b.style.top = Math.min(D.y, e.clientY) - r.top + 'px';
  b.style.width = Math.abs(e.clientX - D.x) + 'px';
  b.style.height = Math.abs(e.clientY - D.y) + 'px';
}
function meBoxEnd(D, e) {
  $('#meBox').style.display = 'none';
  if (!D.add) ME.sel.clear();
  if (D.moved) {
    const r = canvas.getBoundingClientRect(),
      x0 = Math.min(D.x, e.clientX),
      x1 = Math.max(D.x, e.clientX),
      y0 = Math.min(D.y, e.clientY),
      y1 = Math.max(D.y, e.clientY),
      v = new THREE.Vector3();
    for (const p of ME.pieces) {
      v.copy(mePivot(p)).project(meCam);
      if (v.z > 1 || v.z < -1) continue;
      const sx = ((v.x + 1) / 2) * r.width + r.left,
        sy = ((1 - v.y) / 2) * r.height + r.top;
      if (sx >= x0 && sx <= x1 && sy >= y0 && sy <= y1) for (const i of meGroupOf(meId(p))) ME.sel.add(i);
    }
  }
  meSelBox();
  mePanels();
}

// ---- the parts of the screen
function meToolbar() {
  const ui = meMapUI();
  if (!ui || !ME.E) return;
  const [st, stT] = meStateOf(),
    baseT = world.baseTitle || MAP_ID,
    name = ME.official ? baseT + ' (official)' : MY_MAP ? MY_MAP.name : COMM_MAP ? COMM_MAP.name : baseT,
    sub = ME.official
      ? 'every pilot flies this map'
      : MY_MAP
        ? 'your map · based on ' + baseT
        : COMM_MAP
          ? `${COMM_MAP.by}'s map · based on ${baseT}`
          : 'official map · make your own map to change it',
    shareL = MY_MAP && !ME.official ? (MY_MAP.shared ? 'Share the update' : 'Share with the community') : '',
    item = (k, l, dis, attr = 'data-mes') => `<button ${attr}="${k}" ${dis ? 'disabled' : ''}>${l}</button>`,
    fileM =
      MS.menu === 'file'
        ? `<div class="meMenu">${[
            item('saveas', ME.locked ? 'Make my own map…' : 'Save as a new map…'),
            item('revert', 'Revert to last save', !MY_MAP || ME.official),
            '<hr>',
            item('import', 'Import a layout file…', false, 'data-me'),
            item('export', 'Export a layout file', false, 'data-me'),
            item('copycode', 'Copy map code', false, 'data-me'),
            item('pastecode', 'Paste a map code', false, 'data-me'),
            ...(shareL ? ['<hr>', item('sharemap', shareL, false, 'data-me')] : []),
            ...(ME.official ? ['<hr>', item('publish', 'Publish for everyone', false, 'data-me')] : [])
          ].join('')}</div>`
        : '';
  $('#meTop').innerHTML = `<div class="meLogo">ME</div>
    <div class="meName"><b class="${MY_MAP && !ME.official ? 'click' : ''}" ${MY_MAP && !ME.official ? 'data-me="renamemap" title="Rename"' : ''}>${esc(name)}</b><small>${esc(sub)}</small></div>
    <span class="meState ${st}">${stT ? `<i></i>${stT}` : ''}</span>
    <div class="meMid">
      <button data-me="undo" ${ME.undo.length ? '' : 'disabled'} title="Undo (Ctrl+Z)">↶</button><button data-me="redo" ${ME.redo.length ? '' : 'disabled'} title="Redo (Ctrl+Y)">↷</button><span class="sep"></span>
      <button data-mes="save" class="${st === 'dirty' ? 'primary' : ''}" title="${ME.locked ? 'Make your own map from this one' : 'Save (Ctrl+S): a point File → Revert comes back to'}">${ME.locked ? 'Make my own map' : 'Save'}</button>
      <span class="meMenuWrap"><button data-mes="menu-file" class="${MS.menu === 'file' ? 'on' : ''}">File ▾</button>${fileM}</span>
      <button data-mes="keys" title="Keyboard shortcuts (?)">?</button>
    </div>
    <span class="meMenuWrap meFlyWrap"><button data-mefly="start" class="meFly" title="Fly this layout from its start (B or the pause menu brings you back)">▶ FLY</button><button data-mes="menu-fly" class="meFly meFlyMore ${MS.menu === 'fly' ? 'on' : ''}" title="Where to fly from">▾</button>${
      MS.menu === 'fly'
        ? `<div class="meMenu">${item('start', 'From the start', false, 'data-mefly')}${item('view', 'From where the view looks (V)', false, 'data-mefly')}</div>`
        : ''
    }</span><button data-me="done" title="Leave the editor (Esc)">Exit</button>`;
  const tool = (t, ic, l, k) =>
    `<button data-metool="${t}" class="${ME.tool === t && !ME.place && !HV.measure.on ? 'on' : ''}" title="${l} (${k})">${ic}<small>${k}</small></button>`;
  $('#meRail').innerHTML = `${tool('move', '✥', 'Move', 'G')}${tool('rotate', '⟳', 'Turn', 'R')}${tool('scale', '⤢', 'Scale', 'S')}<hr>
    <button data-mes="assets" class="${ME.place ? 'on' : ''}" title="Place an asset (the Assets tab)">＋</button>
    <button data-mex="measure" class="${HV.measure.on ? 'on' : ''}" title="Measure between two points (M)">📏<small>M</small></button>
    <button data-mex="helpers" class="${HV.on ? 'on' : ''}" title="Show the trick helpers (H)">◈<small>H</small></button><hr>
    <button data-mes="framesel" ${ME.sel.size ? '' : 'disabled'} title="Frame what is picked (F)">⌖<small>F</small></button>`;
  $('#meVpBar').innerHTML =
    `<button data-mes="ortho" class="${MS.ortho ? '' : 'on'}" title="O">Perspective</button><button data-mes="ortho" class="${MS.ortho ? 'on' : ''}" title="O">Orthographic</button><span class="sep"></span>
    <button data-mes="v-top" title="7 or T">Top</button><button data-mes="v-front" title="1">Front</button><button data-mes="v-side" title="3">Side</button><span class="sep"></span>
    <button data-mes="framesel" ${ME.sel.size ? '' : 'disabled'} title="F">Frame selection</button><button data-mes="framemap" title="Home">Frame map</button><span class="sep"></span>
    <span class="meMenuWrap" id="meShow"><button data-mes="menu-show" class="${MS.menu === 'show' ? 'on' : ''}">Show ▾</button>${
      MS.menu === 'show'
        ? `<div id="meShowMenu"><label><input type="checkbox" data-messhow="grid" ${MS.grid ? 'checked' : ''}> Grid (1 m)</label><label><input type="checkbox" data-messhow="helpers" ${HV.on ? 'checked' : ''}> Trick helpers</label><label><input type="checkbox" data-messhow="selbox" ${MS.noSelBox ? '' : 'checked'}> Box round what is picked</label><label><input type="checkbox" data-messhow="col" ${MD.col ? 'checked' : ''}> Collision (K)</label>${ME.ref ? `<label><input type="checkbox" data-messhow="ref" ${ME.ref.mesh.visible ? 'checked' : ''}> Reference image</label>` : ''}</div>`
        : ''
    }</span>`;
  const opt = (k, list, fmt) =>
    `<select data-messnap="${k}">${list.map(v => `<option value="${v}" ${+MS.snap[k] === v ? 'selected' : ''}>${fmt(v)}</option>`).join('')}</select>`;
  $('#meSnapBar').innerHTML =
    `<label title="Moving and placing land on the grid"><input type="checkbox" data-messnap="grid" ${MS.snap.grid ? 'checked' : ''}> Grid</label>${opt('step', [0.1, 0.25, 0.5, 1, 2], v => v + ' m')}
    <label>Turn ${opt('ang', [0, 5, 15, 45, 90], v => (v ? v + '°' : 'free'))}</label><label>Scale ${opt('scl', [0, 0.05, 0.1, 0.25], v => (v ? '×' + v : 'free'))}</label>
    <button data-mex="snap" class="${HV.snap ? 'on' : ''}" title="Set pieces down on what is under them">⤓ Surface</button><label title="Moving a piece pulls it up against the faces and edges of the blocks around it"><input type="checkbox" data-messnap="faces" ${MS.snap.faces ? 'checked' : ''}> Faces</label><small>Shift: 0.5 m / 15° · Ctrl while dragging: no snap</small>`;
  meHint();
}
function meHint() {
  const h = $('#meHint');
  if (!h) return;
  h.textContent = ME.place
    ? ME.place === '@spawn'
      ? 'Click where the quad starts: it faces the way the view looks · Esc stops'
      : /^@two:/.test(ME.place)
        ? `${ME.twoA ? 'Now click the other end' : 'Click one end'} of the ${ME.place.slice(5)} · Shift keeps drawing · Esc stops`
        : `Placing ${meAssetLabel(ME.place)}: click where it goes · Shift keeps placing · Esc stops`
    : HV.measure.on
      ? HV.measure.pts.length === 2
        ? hvMeasureTxt()
        : 'Measure: click two points · Esc stops'
      : ME.locked
        ? 'Read-only: look around, or make your own map (top bar) to change it'
        : '';
}
// the inspector's groups: open unless the pilot closed them (kept)
const meGrp = (k, title, body, extra = '') =>
  body
    ? `<details class="meGrp" data-mesgrp="${k}" ${MS.grp[k] === false ? '' : 'open'}><summary>${title}${extra}</summary><div class="meGb">${body}</div></details>`
    : '';
const meKv = (k, v) => `<div class="meKv"><span>${k}</span><b>${v}</b></div>`;
// what the trick detector reads on a piece: its over/unders, round crowns, gaps, poles, walls, and what the Surveyor made from it
function meFacts(p) {
  const qw = drone && drone.p && drone.p.arm ? 2 * (drone.p.arm + (drone.p.rDuct || 0.018)) : 0.09,
    ids = new Set(p.ids),
    rows = [];
  for (const id of p.ids) {
    const o = world.objs[id];
    if (!o) continue;
    if (o.obstacle) {
      const b = o.obstacle;
      rows.push(
        meKv(
          'Over/under',
          `under ${b.under.toFixed(2)} · over ${b.over.toFixed(2)} m${b.a && b.b ? ` · ${Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z).toFixed(1)} m long` : ''}`
        )
      );
    }
    if (o.round && !o.auto) rows.push(meKv('Round over/under', `${(2 * o.round.r).toFixed(1)} m across`));
    if (o.gap) {
      const g = o.gap,
        w = 2 * g.hu,
        h = g.round ? w : 2 * g.hv,
        sh = Math.min(w, h),
        n = sh / qw;
      rows.push(
        meKv(
          'Gap',
          `${w.toFixed(2)} × ${h.toFixed(2)} m · ${n.toFixed(1)} whoops${n <= 3 ? ' (Ninja Star, Knife Edge)' : n <= 4 ? ' (Knife Edge)' : ''}`
        )
      );
    }
    for (const q of o.prims)
      if (q.type === 'capsule' && !q.leaf && q.r <= (o.kind === 'tree' || o.kind === 'pole' ? 0.6 : 0.25) && q.r >= 0.012) {
        const L = Math.hypot(q.b.x - q.a.x, q.b.y - q.a.y, q.b.z - q.a.z);
        if (L >= 1.2 && Math.abs(q.b.y - q.a.y) / L >= 0.8) {
          rows.push(meKv('Pole', `${(2 * q.r).toFixed(2)} m thick · ${L.toFixed(1)} m tall`));
          break;
        }
      }
    if (o.kind === 'wall' || o.kind === 'building') rows.push(meKv(o.kind === 'wall' ? 'Wall' : 'Building', 'wall taps and wall rides'));
  }
  const auto = world.objs.filter(x => x && x.auto && ids.has(x.parent));
  if (auto.length) {
    const nOu = auto.filter(x => x.obstacle).length,
      nG = auto.filter(x => x.gap).length;
    rows.push(
      meKv(
        'Made by the Surveyor',
        [nOu ? nOu + ' over/under' + (nOu > 1 ? 's' : '') : '', nG ? nG + ' gap' + (nG > 1 ? 's' : '') : ''].filter(Boolean).join(' · ')
      )
    );
  }
  return rows.length
    ? rows.join('') + '<p class="note">◈ Helpers (H) shows them on the map; click one there to change it.</p>'
    : '<p class="note">Nothing here counts for tricks on its own (the Surveyor finds no over/under or gap on it).</p>';
}
function meInspector() {
  const E = ME.E,
    ps = [...ME.sel].map(mePiece).filter(Boolean),
    R = ME.ref,
    own = ghMenus(),
    pub = mePublished(),
    baseT = esc(world.baseTitle || MAP_ID);
  if (HV && HV.sel)
    return `<div class="meHead"><h3>Trick helper</h3><small>picked on the map</small></div><div class="meGb">${meXHelperPanel()}</div>`;
  if (ps.length === 1 && !ME.locked) {
    const p = ps[0],
      pv = mePivot(p),
      xf = meXf(p),
      ax = (k, v, c, lab) =>
        `<label><i class="${c}">${lab}</i><input type="number" step="0.1" data-mefield="${k}" value="${(+v).toFixed(2)}"></label>`,
      g = (E.groups || []).find(G => G.includes(meId(p)));
    return `<div class="meHead"><h3>${esc(p.name)}</h3><small>${p.addIdx != null ? 'added by you' : E.moved[p.key] ? 'a map piece, moved' : 'a map piece'}${g ? ` · in a group of ${g.length}` : ''}</small></div>
      ${meGrp(
        'xf',
        'Transform',
        `<div class="meXyz"><span>Position</span>${ax('x', pv.x, 'ax', 'X')}${ax('height', pv.y, 'ay', 'Y')}${ax('z', pv.z, 'az', 'Z')}</div>
        <div class="meFields"><label>Turn °<input type="number" step="1" data-mefield="turn °" value="${(+xf.ry).toFixed(0)}"></label><label>Scale<input type="number" step="0.05" data-mefield="scale" value="${(+xf.s).toFixed(2)}"></label></div>
        <p class="note">Y is the height. Pieces turn on the ground only, and scale the same every way.</p>
        <div class="row"><button data-mes="drop" title="Set it down on what is under it">⤓ Drop to ground</button>${p.addIdx == null && E.moved[p.key] ? '<button data-me="reset1">Put back</button>' : ''}</div>`
      )}
      ${meBlockHtml([p])}
      ${meGrp('facts', 'Trick helpers', meFacts(p))}
      ${meGrp('piece', 'Piece', `<div class="row"><button data-me="dup" title="D">Duplicate</button><button data-me="copy" title="Ctrl+C">Copy</button><button data-me="del" title="Delete">Remove</button>${g ? '<button data-me="ungroup">Ungroup</button>' : ''}</div><div class="row"><button data-me4="mine" title="Keep it in My assets, to place again on any of your maps">★ Save as my asset</button></div>${meXSelTools(ps)}`)}`;
  }
  if (ps.length > 1 && !ME.locked) {
    const same = f => {
        const v = ps.map(f);
        return v.every(x => Math.abs(x - v[0]) < 1e-3) ? v[0] : null;
      },
      fx = same(p => mePivot(p).x),
      fy = same(p => mePivot(p).y),
      fz = same(p => mePivot(p).z),
      fr = same(p => meXf(p).ry),
      fs = same(p => meXf(p).s),
      inp = (k, v, st, c, lab) =>
        `<label>${c ? `<i class="${c}">${lab}</i>` : ''}<input type="number" step="${st}" data-mesmulti="${k}" value="${v == null ? '' : (+v).toFixed(st < 1 ? 2 : 0)}" placeholder="–"></label>`;
    return `<div class="meHead"><h3>${ps.length} pieces</h3><small>${[...new Set(ps.map(p => p.name))].slice(0, 3).map(esc).join(', ')}${new Set(ps.map(p => p.name)).size > 3 ? '…' : ''}</small></div>
      ${meGrp(
        'xf',
        'Transform',
        `<div class="meXyz"><span>Position</span>${inp('x', fx, 0.1, 'ax', 'X')}${inp('y', fy, 0.1, 'ay', 'Y')}${inp('z', fz, 0.1, 'az', 'Z')}</div>
        <div class="meFields">${inp('ry', fr, 1, '', '').replace('<label>', '<label>Turn °')}${inp('s', fs, 0.05, '', '').replace('<label>', '<label>Scale')}</div>
        <p class="note">A number typed here goes to every picked piece. A box showing – means they differ.</p><div class="row"><button data-mes="drop">⤓ Drop to ground</button></div>`
      )}
      ${meBlockHtml(ps)}
      ${meGrp('piece', 'Pieces', `<div class="row"><button data-me="dup">Duplicate</button><button data-me="copy">Copy</button><button data-me="group" title="Ctrl+G">Group</button><button data-me="ungroup">Ungroup</button><button data-me="del">Remove all</button></div><div class="row"><button data-me4="mine" title="Keep the whole set in My assets, to place again on any of your maps (it is placed as a group)">★ Save as my asset</button></div>`)}
      ${meGrp('arr', 'Arrange', meXSelTools(ps))}`;
  }
  // nothing picked: the map
  const modeH = own
    ? `<div class="row meMode"><button data-me="mode-own" class="${ME.official ? '' : 'on'}">Your maps</button><button data-me="mode-off" class="${ME.official ? 'on' : ''}">Official map</button></div>
    ${
      ME.official
        ? `<p class="note"><b>Editing the official ${esc(world.title || MAP_ID)}</b>: what every pilot flies. Your changes are a draft until you publish.${pub && pub.at ? ` Last published ${esc(new Date(pub.at).toLocaleString())}.` : ' Not published yet.'}</p>
      ${
        lbBase() && store.get('ownerKey', '')
          ? `<p class="note">Owner key: saved in this browser ✓ (publishes through the drop-off)</p><div class="row"><input id="meOwnerKey" type="password" autocomplete="off" placeholder="new owner key (replaces it)"><button data-me="savekey">Save key</button><button data-me="forgetkey" class="ghost">Forget key</button></div>`
          : gh.token && !lbBase()
            ? `<p class="note">GitHub token: saved in this browser ✓ (publishes to ${GAME_REPO})</p>`
            : `<div class="meLocked"><p><b>Owner key needed to publish.</b> The passphrase you set as <code>OWNER_KEY</code> on the drop-off in Cloudflare. It is kept only in this browser.</p><input id="meOwnerKey" type="password" autocomplete="off" placeholder="owner key"><div class="row"><button data-me="savekey">Save key</button></div>
          ${gh.token ? '<p class="note">(A GitHub token is saved too: it is used only if there is no owner key.)</p>' : ''}</div>`
      }
      <div class="row"><button data-me="publish" class="primary">Publish for everyone</button><button data-me="discard" class="ghost">Discard draft</button></div>${ME.pubMsg ? `<p class="note">${esc(ME.pubMsg)}</p>` : ''}`
        : ''
    }`
    : '';
  const mine = MY_MAPS.filter(m => m.base === MAP_ID && m !== MY_MAP),
    mapH = ME.official
      ? ''
      : ME.locked
        ? `<div class="meLocked"><p>${COMM_MAP ? `<b>${esc(COMM_MAP.name)}</b> is ${esc(COMM_MAP.by)}'s map, built on ${baseT}. It can't be changed here, but you can make your own map from it (it starts as a copy).` : `<b>${baseT} is an official map.</b> Players can't change it. Make your own map from it: it is listed with ${baseT} in Maps, and the original stays as it is.`}</p>
      <label>Name <input id="meNewName" maxlength="40" value="${esc(COMM_MAP ? COMM_MAP.name : world.baseTitle || MAP_ID)} remix"></label><div class="row"><button data-me="newmap" class="primary">Make my own map</button><button data-me="pastecode">Paste a map code</button></div>
      ${mine.length ? `<p class="note">Your maps from ${baseT}: ${mine.map(m => `<b>${esc(m.name)}</b>`).join(', ')}. Pick one in Maps to fly or edit it.</p>` : ''}</div>`
        : `${meKv('Map', esc(MY_MAP.name))}${meKv('Based on', baseT)}${MY_MAP.shared ? meKv('Shared', esc(new Date(MY_MAP.shared).toLocaleDateString())) : ''}<div class="row"><button data-me="renamemap">Rename</button><button data-me="sharemap" title="List it with ${baseT} in Maps for every pilot, with your pilot name">${MY_MAP.shared ? 'Share the update' : 'Share with the community'}</button></div>`,
    nMoved = Object.keys(E.moved).length;
  return `<div class="meHead"><h3>${ME.locked ? 'Map' : 'Nothing picked'}</h3><small>${ME.locked ? 'read-only' : 'click a piece, or drag a box on the ground'}</small></div>
    ${meGrp('map', 'Map', modeH + mapH)}
    ${meGrp(
      'layout',
      'Layout',
      `${meKv('Moved', nMoved)}${meKv('Removed', E.removed.length)}${meKv('Added', E.added.length)}${(E.groups || []).length ? meKv('Groups', E.groups.length) : ''}${world.edits && world.edits.lost ? `<p class="note bad">${world.edits.lost} changes no longer match the map</p>` : ''}${ME.locked ? '' : '<div class="row"><button data-me="resetall" class="ghost">Reset map</button></div>'}`
    )}
    ${ME.locked ? '' : meGrp('mapset', 'Map settings', meSettingsHtml())}
    ${meGrp('helpers', 'Trick helpers', meXHelpersHtml())}
    ${meGrp(
      'ref',
      'Reference image',
      `<p class="note">Lay a photo or satellite view on the ground and place things over it. It stays on this computer and goes away when you leave.</p>
    <div class="row"><button data-me="refload">${R ? 'Change image…' : 'Load image…'}</button>${R ? `<label class="chk"><input type="checkbox" id="meRefOn" ${R.mesh.visible ? 'checked' : ''}> show</label>` : ''}</div>
    ${
      R
        ? `<div class="meFields">${[
            ['width m', R.w, 1],
            ['x', R.x, 0.5],
            ['z', R.z, 0.5],
            ['turn °', R.r, 1],
            ['opacity', R.o, 0.05]
          ]
            .map(([k, v, st]) => `<label>${k}<input type="number" step="${st}" data-meref="${k}" value="${v}"></label>`)
            .join('')}</div>`
        : ''
    }`
    )}`;
}
// ---- the map's settings (phase 2): where the quad starts, more room, the light and haze, and a description for the Community tab
function meSettingsHtml() {
  const St = S.cleanSettings(ME.E),
    sp = St.spawn || {
      x: world.spawn.pos.x,
      y: Math.max(0, world.spawn.pos.y - 0.03),
      z: world.spawn.pos.z,
      yaw: (world.spawn.yaw * 180) / Math.PI
    },
    B = world.bounds || { x: [-30, 30], z: [-30, 30] },
    ar = St.area || { x0: Math.floor(B.x[0]), x1: Math.ceil(B.x[1]), z0: Math.floor(B.z[0]), z1: Math.ceil(B.z[1]) },
    L = St.look || {},
    f = (grp, k, v, st, lab) =>
      `<label>${lab}<input type="number" step="${st}" data-meset="${grp}.${k}" value="${(+v).toFixed(st < 1 ? 2 : 0)}"></label>`;
  return `<h5>Start</h5><div class="meFields">${f('spawn', 'x', sp.x, 0.5, 'x')}${f('spawn', 'z', sp.z, 0.5, 'z')}${f('spawn', 'y', sp.y, 0.1, 'height')}${f('spawn', 'yaw', sp.yaw, 5, 'facing °')}</div>
    <div class="row"><button data-me2="spawnpick" class="${ME.place === '@spawn' ? 'on' : ''}" title="Click the ground where the quad should start: it faces the way the view looks">📍 Set the start on the map</button>${St.spawn ? '<button data-me2="spawnreset" class="ghost">Map\'s own start</button>' : ''}</div>
    <h5>Room to fly</h5><div class="meFields">${f('area', 'x0', ar.x0, 1, 'west x')}${f('area', 'x1', ar.x1, 1, 'east x')}${f('area', 'z0', ar.z0, 1, 'north z')}${f('area', 'z1', ar.z1, 1, 'south z')}</div>
    <p class="note">The invisible walls at the map's edge stand 25 m beyond this and beyond everything built.${St.area ? '' : ' (Now: what the map has.)'}</p>
    <h5>Light</h5><div class="meFields"><label>Sun %<input type="number" step="10" min="0" max="200" data-meset="look.sun" value="${Math.round((L.sun ?? 1) * 100)}"></label><label>Sky fill %<input type="number" step="10" min="0" max="200" data-meset="look.fill" value="${Math.round((L.fill ?? 1) * 100)}"></label>
    <label>Haze<select data-meset="look.fog"><option value="">as the map has it</option>${['off', 'light', 'thick'].map(k => `<option value="${k}" ${L.fog === k ? 'selected' : ''}>${{ off: 'none', light: 'light', thick: 'thick' }[k]}</option>`).join('')}</select></label></div>
    <h5>Description</h5><textarea data-meset="meta.desc" maxlength="300" rows="3" placeholder="What is this map? Shown with it in the Community tab.">${esc((St.meta || {}).desc || '')}</textarea>`;
}
document.addEventListener('change', e => {
  const t = e.target,
    k = mode === 'mapedit' && !ME.locked && t.dataset && t.dataset.meset;
  if (!k) return;
  const [g, f] = k.split('.'),
    E = ME.E;
  mePush({ spawn: 'Move the start', area: 'Room to fly', look: 'Light', meta: 'Description' }[g]);
  if (g === 'spawn') {
    const sp = world.spawn;
    E.spawn = Object.assign({ x: sp.pos.x, y: Math.max(0, sp.pos.y - 0.03), z: sp.pos.z, yaw: (sp.yaw * 180) / Math.PI }, E.spawn || {}, {
      [f]: +t.value
    });
  } else if (g === 'area') {
    const B = world.bounds || { x: [-30, 30], z: [-30, 30] };
    E.area = Object.assign({ x0: Math.floor(B.x[0]), x1: Math.ceil(B.x[1]), z0: Math.floor(B.z[0]), z1: Math.ceil(B.z[1]) }, E.area || {}, {
      [f]: +t.value
    });
  } else if (g === 'look') {
    E.look = Object.assign({}, E.look || {}, { [f]: f === 'fog' ? t.value || undefined : +t.value / 100 });
  } else if (g === 'meta') E.meta = { desc: t.value };
  Object.assign(E, { spawn: undefined, area: undefined, look: undefined, meta: undefined }, S.cleanSettings(E));
  for (const q of ['spawn', 'area', 'look', 'meta']) if (E[q] === undefined) delete E[q];
  meCommit();
});
document.addEventListener('click', e => {
  const b = mode === 'mapedit' && !ME.locked && e.target.closest('[data-me2]');
  if (!b) return;
  const k = b.dataset.me2;
  if (k === 'spawnpick') {
    ME.place = ME.place === '@spawn' ? null : '@spawn';
    if (ME.place) flash('<b>CLICK WHERE THE QUAD STARTS</b><small>it faces the way the view looks · Esc stops</small>');
    mePanels();
  }
  if (k.startsWith('two:')) {
    const t = '@' + k;
    ME.place = ME.place === t ? null : t;
    ME.twoA = null;
    if (ME.place) flash('<b>CLICK ONE END</b><small>then the other · Esc stops</small>');
    meLibList();
  }
  if (k === 'spawnreset') {
    mePush('Map’s own start');
    delete ME.E.spawn;
    meCommit();
  }
});
// ---- building blocks (phase 2): their size, tilt, material, colour, what the detector reads on them, and their name. One block shows
// everything; several blocks show what they can share (material, colour), typed into all of them at once.
const meBlockIdx = ps => ps.map(p => (p && p.addIdx != null && /^block:/.test((ME.E.added[p.addIdx] || {}).asset) ? p.addIdx : -1));
function meBlockHtml(ps) {
  const ix = meBlockIdx(ps);
  if (!ix.length || ix.some(i => i < 0)) return '';
  const Bs = ix.map(i => ({ type: ME.E.added[i].asset.slice(6), ...S.cleanBlock(ME.E.added[i]) })),
    one = Bs.length === 1 ? Bs[0] : null,
    same = k => (Bs.every(b => (b[k] || '') === (Bs[0][k] || '')) ? Bs[0][k] || '' : null),
    mat = same('mat'),
    col = same('col'),
    mats = Object.entries(S.BLOCK_MATS)
      .map(([k, l]) => `<option value="${k}" ${mat === k || (mat === '' && k === 'labBlock') ? 'selected' : ''}>${l}</option>`)
      .join(''),
    look = `<div class="meFields"><label>Material<select data-meblock="mat">${mat == null ? '<option value="" selected>–</option>' : ''}${mats}</select></label>
      <label>Colour<input type="color" data-meblock="col" value="${col || '#9c9ea0'}"></label></div>
      <div class="row">${col ? '<button data-meblk="nocol" title="Back to the material\'s own colour">No colour</button>' : ''}</div>`;
  if (!one)
    return meGrp('blk', `Blocks (${Bs.length})`, look + '<p class="note">A material or colour picked here goes to every picked block.</p>');
  const T = S.BLOCK_TYPES[one.type],
    labs = {
      box: ['Width', 'Height', 'Depth'],
      ramp: ['Width', 'Thickness', 'Length'],
      wall: ['Length', 'Height', 'Thickness'],
      deck: ['Width', 'Height', 'Depth'],
      cyl: ['Thickness', 'Height', '–'],
      bar: ['Length', 'Height', 'Thickness'],
      gate: ['Opening width', 'Opening height', 'Bar thickness'],
      ring: ['Opening across', 'Centre height', 'Tube thickness'],
      wedge: ['Width', 'Height', 'Length'],
      stairs: ['Width', 'Height', 'Length'],
      arch: ['Opening width', 'Opening height', 'Thickness'],
      tube: ['Opening width', 'Opening height', 'Length'],
      ball: ['Across', '–', '–'],
      cone: ['Across', 'Height', '–']
    }[one.type],
    num = (k, v, lab, st = 0.05) =>
      lab === '–'
        ? ''
        : `<label>${lab} m<input type="number" step="${st}" min="0.02" max="60" data-meblock="${k}" value="${(+v).toFixed(2)}"></label>`,
    tags = T.tags.map(t => `<option value="${t}" ${(one.tag || T.tag) === t ? 'selected' : ''}>${S.BLOCK_TAGS[t]}</option>`).join('');
  return meGrp(
    'blk',
    T.label,
    `<label class="meWide">Name<input data-meblock="name" maxlength="40" value="${esc(one.name || '')}" placeholder="${esc(T.label)}"></label>
    <div class="meFields">${num('d0', one.d[0], labs[0])}${num('d1', one.d[1], labs[1])}${num('d2', one.d[2], labs[2], 0.01)}</div>
    <p class="note">Or drag the handles on it in the view: white on the sides and top, yellow on the corners.</p>
    ${['cyl', 'box', 'ramp', 'wall', 'deck'].includes(one.type) ? `<div class="meFields"><label>Tilt forward °<input type="number" step="1" min="-89" max="89" data-meblock="rx" value="${one.rx || 0}"></label><label>Tilt sideways °<input type="number" step="1" min="-89" max="89" data-meblock="rz" value="${one.rz || 0}"></label></div>` : ''}
    ${look}
    <label class="meWide">For tricks<select data-meblock="tag">${tags}</select></label>
    <p class="note">${{ auto: 'The game reads it like any map piece: the Surveyor finds over/unders, gaps and slopes on it.', ou: 'An over/under along its long side, from its bottom to its top.', gap: 'Flying through the opening is a gap (and over / under its top bar counts).', pole: 'A pole for orbits and trippies (up to 1.2 m thick).', wall: 'A wall for wall taps and wall rides.', none: 'Scenery: nothing counts on it.' }[one.tag || T.tag]} The name shows in the call-outs.</p>`
  );
}
document.addEventListener('change', e => {
  const t = e.target,
    k = mode === 'mapedit' && !ME.locked && t.dataset && t.dataset.meblock;
  if (!k) return;
  const ix = meBlockIdx([...ME.sel].map(mePiece).filter(Boolean));
  if (!ix.length || ix.some(i => i < 0)) return;
  if (k === 'mat' && !t.value) return;
  mePush({ mat: 'Material', col: 'Colour', tag: 'Tag', name: 'Rename', rx: 'Tilt', rz: 'Tilt' }[k] || 'Size');
  for (const i of ix) {
    const a = ME.E.added[i],
      B = S.cleanBlock(a);
    if (/^d\d$/.test(k)) {
      const v = +t.value;
      if (!(v > 0)) continue;
      a.d = B.d.slice();
      a.d[+k[1]] = v;
    } else if (k === 'rx' || k === 'rz') a[k] = +t.value || 0;
    else a[k] = t.value;
    Object.assign(a, S.cleanBlock(a)); // what is kept is what the map builds
    if (k === 'name' && !a.name) delete a.name;
  }
  meCommit();
});
document.addEventListener('click', e => {
  const b = mode === 'mapedit' && !ME.locked && e.target.closest('[data-meblk="nocol"]');
  if (!b) return;
  const ix = meBlockIdx([...ME.sel].map(mePiece).filter(Boolean)).filter(i => i >= 0);
  if (!ix.length) return;
  mePush('Colour');
  for (const i of ix) delete ME.E.added[i].col;
  meCommit();
});
function meTab(t, show) {
  MS.tab = t;
  store.set('meTab', t);
  if (show && MS.bOff) {
    MS.bOff = false;
    store.set('meBOff', false);
    meMapUI().classList.remove('bOff');
  }
}
function meTabs() {
  const nC = HV && HV.checks ? HV.checks.length : 0,
    t = (k, l, b) => `<button data-mestab="${k}" class="${MS.tab === k ? 'on' : ''}">${l}${b ? `<b>${b}</b>` : ''}</button>`;
  $('#meTabs').innerHTML =
    `${t('assets', 'Assets')}${t('pieces', 'Pieces')}${t('checks', 'Checks', nC)}${t('history', 'History', ME.undo.length || '')}${t('diag', 'Diagnostics')}<span class="grow"></span><button class="meFold" data-mes="fold" title="${MS.bOff ? 'Open' : 'Fold'} the panel">${MS.bOff ? '▴' : '▾'}</button>`;
  const A = $('#mePaneAssets'),
    O = $('#mePaneOther');
  A.style.display = MS.tab === 'assets' ? '' : 'none';
  O.style.display = MS.tab === 'assets' ? 'none' : '';
  if (MS.tab === 'assets') {
    if (!$('#meLibList')) meLibrary();
    return;
  }
  if (MS.tab === 'pieces') {
    const keep = O.querySelector('#mePQ') === document.activeElement;
    O.innerHTML = `<div class="mePaneIn"><div class="row"><input id="mePQ" type="search" placeholder="find a piece by name…" value="${esc(MS.pq)}" autocomplete="off"></div><div id="mePList">${mePiecesHtml()}</div></div>`;
    if (keep) {
      const q = $('#mePQ');
      q.focus();
      q.setSelectionRange(q.value.length, q.value.length);
    }
  }
  if (MS.tab === 'diag') {
    const keep = O.querySelector('#meDQ') === document.activeElement,
      sc = O.firstElementChild ? O.firstElementChild.scrollTop : 0;
    O.innerHTML = `<div class="mePaneIn">${meDiagHtml()}</div>`;
    O.firstElementChild.scrollTop = sc;
    if (keep) {
      const q = $('#meDQ');
      q.focus();
      q.setSelectionRange(q.value.length, q.value.length);
    }
  }
  if (MS.tab === 'checks') {
    if (!HV.checks && !MB.autoRun) {
      MB.autoRun = true; // the first time the tab opens in a visit: run it once
      setTimeout(meChecks4, 0);
    }
    O.innerHTML = `<div class="mePaneIn">${meChecks4Html()}</div>`;
  }
  if (MS.tab === 'history')
    O.innerHTML = `<div class="mePaneIn">${meXHistHtml()}${ME.redo.length ? `<p class="note">${ME.redo.length} step${ME.redo.length > 1 ? 's' : ''} to redo (Ctrl+Y).</p>` : ''}</div>`;
}
// the Pieces tab: groups, what you changed, and any piece by name
function mePiecesHtml() {
  const E = ME.E,
    sel = ME.sel,
    row = (ids, label, small, cls = '') =>
      `<button data-mesel="${esc(ids.join('|'))}" class="${ids.every(i => sel.has(i)) ? 'sel' : ''} ${cls}">${label}<small>${small || ''}</small></button>`,
    nameOf = k => {
      const p = mePiece(k);
      return p ? esc(p.name) : esc(k.replace(/@.*/, ''));
    },
    q = MS.pq.trim().toLowerCase();
  let h = '';
  if (q) {
    const L = ME.pieces.filter(p => p.name.toLowerCase().includes(q));
    h += `<h5>${L.length} match${L.length === 1 ? '' : 'es'}</h5>${L.slice(0, 150)
      .map(p => row([meId(p)], esc(p.name), p.addIdx != null ? 'added' : E.moved[p.key] ? 'moved' : ''))
      .join('')}${L.length > 150 ? '<p class="note">…the first 150</p>' : ''}`;
    return `<div class="meList">${h}</div>`;
  }
  if ((E.folders || []).length || sel.size)
    h += `<h5>Folders</h5>${(E.folders || [])
      .map(
        (F, i) =>
          `<div class="meFolder">${row(
            F.ids.filter(id => mePiece(id)),
            `🗀 ${esc(F.name)}`,
            F.ids.length + ' pieces' + (F.h ? ' · hidden' : ''),
            F.h ? 'dim' : ''
          )}<button data-mefold="h:${i}" title="${F.h ? 'Show' : 'Hide'} it while editing (flying shows everything)">${F.h ? '◌' : '👁'}</button>${sel.size ? `<button data-mefold="add:${i}" title="Put the picked pieces in this folder">＋</button>` : ''}<button data-mefold="ren:${i}" title="Rename">✎</button><button data-mefold="del:${i}" title="Take the folder away (its pieces stay)">✕</button></div>`
      )
      .join('')}${sel.size ? `<button data-mefold="new">＋ New folder of the ${sel.size} picked</button>` : ''}`;
  if ((E.groups || []).length)
    h += `<h5>Groups</h5>${E.groups.map((G, i) => row(G, `▣ Group ${i + 1}: ${[...new Set(G.map(nameOf))].slice(0, 3).join(', ')}`, G.length + ' pieces')).join('')}`;
  if (E.added.length)
    h += `<h5>Added (${E.added.length})</h5>${E.added.map((a, i) => row(['add:' + i], '＋ ' + esc(a.name || meAssetLabel(a.asset)), `${a.x.toFixed(1)}, ${a.z.toFixed(1)}`)).join('')}`;
  const mv = Object.keys(E.moved);
  if (mv.length)
    h += `<h5>Moved (${mv.length})</h5>${mv.map(k => (mePiece(k) ? row([k], '✥ ' + nameOf(k), '') : `<button disabled class="bad">✥ ${nameOf(k)} <small>no longer on the map</small></button>`)).join('')}`;
  if (E.removed.length)
    h += `<h5>Removed (${E.removed.length})</h5>${E.removed.map(k => `<button data-mesunrm="${esc(k)}" ${ME.locked ? 'disabled' : ''} title="Put it back">✕ ${nameOf(k)}<small>put back</small></button>`).join('')}`;
  return h
    ? `<div class="meList">${h}</div><p class="note">${ME.pieces.length} pieces on the map: search above to find one.</p>`
    : `<p class="note">Nothing changed yet. ${ME.pieces.length} pieces on the map: search above to find one.</p>`;
}
// ---- folders (phase 2): named sets of pieces to find, pick and hide while editing (E.folders: [{ name, ids, h }]); a piece is in one at most
function meFoldHide() {
  if (mode !== 'mapedit' || !objRoot) return;
  const hide = new Set(
    (ME.E.folders || [])
      .filter(F => F.h)
      .flatMap(F => F.ids)
      .map(mePiece)
      .filter(Boolean)
      .flatMap(p => p.ids)
  );
  objRoot.traverse(o => {
    if (o.isMesh && o.userData.oid != null) o.visible = !hide.has(o.userData.oid);
  });
}
document.addEventListener('click', e => {
  const b = mode === 'mapedit' && !ME.locked && e.target.closest('[data-mefold]');
  if (!b) return;
  const [k, n] = b.dataset.mefold.split(':'),
    F = ME.E.folders || [],
    picked = [...ME.sel];
  const out = ids => F.forEach(G => (G.ids = G.ids.filter(i => !ids.includes(i))));
  if (k === 'new') {
    const name = (prompt('Folder name', 'Folder ' + (F.length + 1)) || '').trim();
    if (!name) return;
    mePush('New folder');
    out(picked);
    ME.E.folders = [...F, { name, ids: picked }];
  } else if (k === 'add') {
    mePush('Into folder');
    out(picked);
    F[+n].ids.push(...picked);
  } else if (k === 'h') {
    mePush(F[+n].h ? 'Show folder' : 'Hide folder');
    if (F[+n].h) delete F[+n].h;
    else F[+n].h = 1;
  } else if (k === 'ren') {
    const name = (prompt('Folder name', F[+n].name) || '').trim();
    if (!name) return;
    mePush('Rename folder');
    F[+n].name = name;
  } else if (k === 'del') {
    mePush('Take folder away');
    F.splice(+n, 1);
  }
  Object.assign(ME.E, { folders: S.cleanSettings({ folders: ME.E.folders }).folders });
  if (!ME.E.folders) delete ME.E.folders;
  meCommit();
});
function mePanels() {
  const ui = meMapUI();
  if (!ui || !ME.E) return;
  const side = $('#meSide'),
    st = side.scrollTop;
  side.innerHTML = meInspector();
  side.scrollTop = st;
  meTabs();
  meToolbar();
}
// ---- the Assets tab: categories and search on the left, tiles on the right
function meLibGroups() {
  const cat = S.assetCatalog();
  return [
    ...meImportGroup(),
    ...meMineGroup(),
    ...(typeof meXLibGroups === 'function' ? meXLibGroups() : []),
    ...Object.entries(ME_ASSETS),
    ...Object.entries(cat).map(([m, l]) => ['From ' + (S.MAPS[m] ? S.MAPS[m].title : m), l])
  ];
}
function meLibrary() {
  const el = $('#meLib');
  if (!el) return;
  const gs = meLibGroups(),
    hasCat = MS.cat === 'All' || gs.some(([g]) => g === MS.cat);
  if (!hasCat) MS.cat = 'All';
  el.innerHTML = `<div class="meCats"><input id="meQ" type="search" placeholder="search ${S.ASSETS.length} assets…" value="${esc(ME.q || '')}" autocomplete="off">
    <button data-mescat="All" class="${MS.cat === 'All' ? 'on' : ''}">All</button>${gs.map(([g, l]) => `<button data-mescat="${esc(g)}" class="${MS.cat === g ? 'on' : ''}" title="${esc(g)}">${esc(g)}<small>${l.length}</small></button>`).join('')}</div>
    <div id="meLibList"></div>`;
  meLibList();
}
function meLibList() {
  const el = $('#meLibList');
  if (!el) return;
  const q = (ME.q || '').trim().toLowerCase(),
    favs = store.get('meFav', []),
    gs = meLibGroups().filter(([g]) => q || MS.cat === 'All' || g === MS.cat);
  const html = gs
    .map(([g, list]) => {
      const L = list.filter(
        a => !q || a.toLowerCase().includes(q) || g.toLowerCase().includes(q) || meAssetLabel(a).toLowerCase().includes(q)
      );
      return L.length
        ? `<h4>${esc(g)}</h4><div class="meGrid">${L.map(a => `<button draggable="true" data-measset="${esc(a)}" class="meTile ${ME.place === a ? 'on' : ''}" title="${esc(meAssetLabel(a))}: drag it onto the view, or click it and then click where it goes">${/^mine:/.test(a) ? `<img alt="" class="meModelTile" ${meMineThumbSrc(a) ? `src="${meMineThumbSrc(a)}"` : ''}>` : /^model:/.test(a) ? '<img alt="" class="meModelTile">' : `<img data-thumb="${esc(a)}" alt="" ${THUMB.cache.has(a) ? `src="${THUMB.cache.get(a)}"` : ''}>`}<span>${esc(meAssetLabel(a))}</span>${/^mine:/.test(a) ? `<i class="meMineOp" data-memine="ren:${esc(a.slice(5))}" title="Rename">✎</i><i class="meMineOp del" data-memine="del:${esc(a.slice(5))}" title="Delete from my assets">✕</i>` : `<i class="meFav ${favs.includes(a) ? 'on' : ''}" data-mefav="${esc(a)}" title="Favourite">★</i>`}</button>`).join('')}</div>`
        : '';
    })
    .join('');
  el.innerHTML = `<div id="meLibTop"><label title="Each one placed gets a random turn and a size from 85 to 115% (trees look planted, not stamped)"><input type="checkbox" id="meVary" ${ME.vary ? 'checked' : ''}> vary turn &amp; size</label><button data-me="importmodel" title="A .glb, .gltf, .obj or .stl file: placed like any asset, solid, saved with your map">⬆ Import model…</button><span class="note">Drag a tile onto the view, or click it and then the ground. Shift keeps placing. Esc stops.</span></div>${
    !q && (MS.cat === 'All' || MS.cat === 'Blocks')
      ? `<div class="meTwo"><b>From A to B:</b>${[
          ['wall', 'Wall'],
          ['bar', 'Bar'],
          ['beam', 'Beam (2 m up)'],
          ['ramp', 'Ramp']
        ]
          .map(([k, l]) => `<button data-me2="two:${k}" class="${ME.place === '@two:' + k ? 'on' : ''}">${l}</button>`)
          .join('')}<span class="note">click one end, then the other; Shift keeps drawing from the last end</span></div>`
      : ''
  }${!q && (MS.cat === 'All' || MS.cat === 'Blocks' || MS.cat === 'Shapes') ? '<p class="note meShapeNote">Pick one block or shape and drag the white handles on its sides and top, or the yellow ones on its corners, to reshape it.</p>' : ''}${html || '<p class="note">Nothing matches.</p>'}`;
  if (THUMB.io && THUMB.io.root !== el) {
    THUMB.io.disconnect();
    THUMB.io = null;
  }
  if (!THUMB.io)
    THUMB.io = new IntersectionObserver(
      es => {
        for (const x of es)
          if (x.isIntersecting) {
            const n = x.target.dataset.thumb;
            THUMB.io.unobserve(x.target);
            if (!THUMB.cache.has(n)) THUMB.queue.push(x.target);
          }
        if (THUMB.queue.length) meThumbPump();
      },
      { root: el, rootMargin: '200px' }
    );
  for (const im of el.querySelectorAll('img[data-thumb]')) if (!im.getAttribute('src')) THUMB.io.observe(im);
}

// ---- every frame: the grid, the coordinates
function meShellTick() {
  meDiagTick();
  MS.gridObj.visible = mode === 'mapedit' && MS.grid;
  const so = MS.startObj,
    sp = world.spawn;
  so.visible = mode === 'mapedit' && !!sp;
  if (so.visible) {
    so.position.set(sp.pos.x, sp.pos.y + 0.02, sp.pos.z);
    so.rotation.y = sp.yaw || 0;
  }
  const c = $('#meCoord');
  if (!c) return;
  const f = ME.mouseFloor,
    pv = ME.sel.size ? meGizPivot() : null,
    t = `${f ? `x ${f.x.toFixed(2)}  z ${f.z.toFixed(2)}` : '—'}${pv ? `   ·   picked ${pv.x.toFixed(2)}, ${pv.y.toFixed(2)}, ${pv.z.toFixed(2)}` : ''}   ·   ${MS.ortho ? 'ortho' : 'persp'}${ME.drag && ME.drag.snapHit ? `   ·   ⇲ against ${ME.drag.snapHit.slice(0, 2).join(', ')}` : ''}${SH.txt ? `   ·   ⇔ ${SH.txt}` : ''}`;
  if (c.textContent !== t) c.textContent = t;
  meBuildTick();
  meShapeTick();
}
// set the picked pieces down on what is under them (their lowest drawn point on the surface below, or the ground)
function meDrop() {
  const ps = [...ME.sel].map(mePiece).filter(Boolean);
  if (!ps.length || !objRoot) return;
  let any = false;
  const all = [];
  for (const p of ps) {
    const ids = new Set(p.ids),
      meshes = [];
    objRoot.traverse(o => {
      if (o.isMesh && ids.has(o.userData.oid)) meshes.push(o);
    });
    all.push({ p, meshes });
  }
  const skip = new Set(all.flatMap(x => x.meshes)),
    moves = [];
  for (const { p, meshes } of all) {
    const bb = new THREE.Box3();
    for (const m of meshes) bb.expandByObject(m);
    if (bb.isEmpty()) continue;
    const c = bb.getCenter(new THREE.Vector3()),
      r = new THREE.Raycaster(new THREE.Vector3(c.x, bb.min.y + 0.01, c.z), new THREE.Vector3(0, -1, 0));
    let y = 0;
    for (const h of r.intersectObjects(objRoot.children, true))
      if (!skip.has(h.object)) {
        y = h.point.y;
        break;
      }
    const dy = Math.max(-mePivot(p).y, y - bb.min.y);
    if (Math.abs(dy) > 0.005) moves.push([p, dy]);
  }
  if (!moves.length) return flash('<b>ALREADY DOWN</b><small>sitting on what is under it</small>', 'near');
  mePush('Drop to ground');
  for (const [p, dy] of moves) {
    meApply(p, new THREE.Vector3(0, dy, 0), 0, 1);
    any = true;
  }
  if (any) meCommit();
}

// ---- clicks, changes, keys
document.addEventListener('click', e => {
  if (mode !== 'mapedit') return;
  if (MS.menu && !e.target.closest('.meMenuWrap')) {
    MS.menu = null;
    meToolbar();
  }
  const sel = e.target.closest('[data-mesel]');
  if (sel) {
    const ids = sel.dataset.mesel.split('|').filter(i => mePiece(i));
    if (!ids.length) return;
    HV.sel = null;
    ME.sel = new Set(e.shiftKey || e.ctrlKey || e.metaKey ? [...ME.sel, ...ids] : ids);
    meSelBox();
    meFrameSel();
    mePanels();
    return;
  }
  const un = e.target.closest('[data-mesunrm]');
  if (un && !ME.locked) {
    mePush('Put back ' + un.dataset.mesunrm.replace(/@.*/, ''));
    ME.E.removed = ME.E.removed.filter(k => k !== un.dataset.mesunrm);
    meCommit();
    return;
  }
  const tb = e.target.closest('[data-mestab]');
  if (tb) {
    meTab(tb.dataset.mestab, true);
    mePanels();
    return;
  }
  const ct = e.target.closest('[data-mescat]');
  if (ct) {
    MS.cat = ct.dataset.mescat;
    store.set('meCat', MS.cat);
    for (const b of document.querySelectorAll('[data-mescat]')) b.classList.toggle('on', b === ct);
    meLibList();
    return;
  }
  const b = e.target.closest('[data-mes]');
  if (!b) return;
  const k = b.dataset.mes;
  if (k === 'save') meSaveNow();
  if (k === 'saveas') {
    MS.menu = null;
    meSaveAs();
  }
  if (k === 'revert') {
    MS.menu = null;
    meToolbar();
    meRevert();
  }
  if (k === 'menu-file' || k === 'menu-show' || k === 'menu-fly') {
    const m = k.slice(5);
    MS.menu = MS.menu === m ? null : m;
    meToolbar();
  }
  if (k === 'keys') meKeys(!MS.keys);
  if (k === 'assets') {
    meTab('assets', true);
    mePanels();
  }
  if (k === 'fold') {
    MS.bOff = !MS.bOff;
    store.set('meBOff', MS.bOff);
    meMapUI().classList.toggle('bOff', MS.bOff);
    meTabs();
  }
  if (k === 'ortho') {
    MS.ortho = !MS.ortho;
    MS.autoOrtho = false;
    meToolbar();
  }
  if (k === 'v-top') meView('top');
  if (k === 'v-front') meView('front');
  if (k === 'v-side') meView('side');
  if (k === 'framesel') meFrameSel();
  if (k === 'framemap') meFrameMap();
  if (k === 'drop' && !ME.locked) meDrop();
});
// File menu entries that mapedit.js handles (data-me) close the menu too
document.addEventListener(
  'click',
  e => {
    if (mode === 'mapedit' && MS.menu === 'file' && e.target.closest('.meMenu [data-me]')) {
      MS.menu = null;
      setTimeout(meToolbar);
    }
  },
  true
);
document.addEventListener('input', e => {
  if (mode === 'mapedit' && e.target.id === 'mePQ') {
    MS.pq = e.target.value;
    const L = $('#mePList');
    if (L) L.innerHTML = mePiecesHtml();
  }
});
document.addEventListener(
  'toggle',
  e => {
    const d = e.target;
    if (mode !== 'mapedit' || !d.dataset || !d.dataset.mesgrp) return;
    MS.grp[d.dataset.mesgrp] = d.open;
    store.set('meGrp', MS.grp);
  },
  true
);
document.addEventListener('change', e => {
  if (mode !== 'mapedit') return;
  const t = e.target;
  if (t.dataset.messnap) {
    const k = t.dataset.messnap;
    MS.snap[k] = t.type === 'checkbox' ? t.checked : +t.value;
    store.set('meSnapCfg', MS.snap);
    return;
  }
  if (t.dataset.messhow) {
    const k = t.dataset.messhow;
    if (k === 'grid') {
      MS.grid = t.checked;
      store.set('meGridOn', MS.grid);
    }
    if (k === 'helpers') {
      HV.on = t.checked;
      store.set('meHelpers', HV.on);
      if (!HV.on) HV.sel = null;
      hvHandles();
      mePanels();
    }
    if (k === 'selbox') {
      MS.noSelBox = !t.checked;
      if (ME.box) ME.box.visible = t.checked;
    }
    if (k === 'ref' && ME.ref) ME.ref.mesh.visible = t.checked;
    if (k === 'col') meColSet(t.checked);
    return;
  }
  if (t.dataset.mesmulti && !ME.locked) {
    const v = +t.value,
      f = t.dataset.mesmulti;
    if (t.value === '' || !Number.isFinite(v)) return;
    const ps = [...ME.sel].map(mePiece).filter(Boolean);
    if (!ps.length) return;
    mePush('Change ' + { x: 'x', y: 'height', z: 'z', ry: 'turn', s: 'scale' }[f] + ' of ' + ps.length);
    for (const p of ps) {
      const pv = mePivot(p),
        xf = meXf(p);
      if (f === 'x') meApply(p, new THREE.Vector3(v - pv.x, 0, 0), 0, 1);
      if (f === 'y') meApply(p, new THREE.Vector3(0, Math.max(0, v) - pv.y, 0), 0, 1);
      if (f === 'z') meApply(p, new THREE.Vector3(0, 0, v - pv.z), 0, 1);
      if (f === 'ry') meApply(p, new THREE.Vector3(), v - xf.ry, 1);
      if (f === 's' && v > 0) meApply(p, new THREE.Vector3(), 0, v / xf.s);
    }
    meCommit();
  }
});
// the keyboard shortcuts sheet (?)
function meKeys(on) {
  MS.keys = on;
  let k = $('#meKeys');
  if (!on) {
    if (k) k.remove();
    return;
  }
  if (!k) {
    k = document.createElement('div');
    k.id = 'meKeys';
    meMapUI().appendChild(k);
  }
  const L = [
    ['Move / Turn / Scale tool', 'G / R / S'],
    ['Pick more, or take one out', 'Shift- or Ctrl-click'],
    ['Pick with a box', 'drag on empty ground'],
    ['One piece of a group', 'Alt-click'],
    ['Raise or lower while moving', 'Alt-drag'],
    ['Snap 0.5 m / 15°', 'hold Shift'],
    ['No snapping', 'hold Ctrl while dragging'],
    ['Turn 15°', 'Q / E'],
    ['Scale ×1.1', '[ / ]'],
    ['Duplicate', 'D or Ctrl+D'],
    ['Copy / paste at the mouse', 'Ctrl+C / Ctrl+V'],
    ['Group / ungroup', 'Ctrl+G / Ctrl+Shift+G'],
    ['Remove', 'Delete'],
    ['Undo / redo', 'Ctrl+Z / Ctrl+Y'],
    ['Save', 'Ctrl+S'],
    ['Orbit', 'right-drag'],
    ['Pan', 'middle-drag, or Shift+right-drag'],
    ['Zoom', 'wheel'],
    ['Fly the view about', 'W A S D'],
    ['Frame what is picked / the map', 'F / Home'],
    ['Top / front / side', '7 or T / 1 / 3'],
    ['Perspective ↔ orthographic', 'O'],
    ['Collision view', 'K'],
    ['Fly from where the view looks', 'V'],
    ['Back to the editor while test flying', 'B'],
    ['Trick helpers', 'H'],
    ['Measure', 'M'],
    ['Back out one step (placing, picked, editor)', 'Esc'],
    ['This sheet', '?'],
    ['Snapping off for one drag (grid and faces)', 'hold Ctrl']
  ];
  k.innerHTML = `<div><h3>Map Editor shortcuts</h3><div class="kc">${L.map(([a, b]) => `<div><span>${a}</span><kbd>${b}</kbd></div>`).join('')}</div><div class="row"><button data-metour="start" onclick="meKeys(false)">Take the tour</button><button data-mes="keys">Close</button></div></div>`;
}
addEventListener(
  'keydown',
  e => {
    if (mode !== 'mapedit') return;
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.code === 'KeyS') {
      e.preventDefault();
      e.stopImmediatePropagation();
      meSaveNow();
      return;
    }
    if (e.code === 'Escape' && (MS.keys || MS.menu)) {
      e.stopImmediatePropagation();
      meKeys(false);
      MS.menu = null;
      meToolbar();
      return;
    }
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === '?') {
      meKeys(!MS.keys);
      return;
    }
    if (ctrl || e.altKey) return;
    if (e.code === 'KeyO') {
      MS.ortho = !MS.ortho;
      MS.autoOrtho = false;
      meToolbar();
    }
    if (e.code === 'Digit7' || e.code === 'Numpad7') meView('top');
    if (e.code === 'Digit1' || e.code === 'Numpad1') meView('front');
    if (e.code === 'Digit3' || e.code === 'Numpad3') meView('side');
    if (e.code === 'Home') meFrameMap();
  },
  true
);
addEventListener('resize', () => {
  if (mode === 'mapedit') mePanels();
});
// tests (mehelpers.js made window.__pw.me)
Object.assign(window.__pw.me, {
  ms: MS,
  save: meSaveNow,
  revert: meRevert,
  view: meView,
  select: ids => ((ME.sel = new Set(ids)), meSelBox(), mePanels()),
  dup: () => meDuplicate(),
  tab: t => (meTab(t, true), mePanels())
});
