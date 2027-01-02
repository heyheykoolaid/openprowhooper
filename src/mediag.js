// ============================================================ the Map Editor: fly and come back, Diagnostics, the collision view
// (bob, 2026-12-13: the editor upgrade, phase 3 of 4; plan https://claude.ai/artifact/FMWk7V8GbMGfnVuiRTda7h)
// - FLY from the start or from where the view looks; the pause menu's "Back to Map Editor" (or B while test flying) comes back to
//   the editor as it was left: the camera, what was picked, the tool, the open tab, undo / redo and the official draft.
// - The Diagnostics tab: everything the trick detector reads on the map (over/unders, round crowns, gaps, poles), with the numbers
//   it uses (heights, gap size in whoop widths, Knife Edge / Ninja Star, gap points, pole thickness), where it came from (the map,
//   the Surveyor, you), the map's size (colliders, drawn pieces, lights, draw calls), and what is drawn but not solid or solid but
//   not drawn. A row picks the helper or piece and frames it.
// - The collision view (Show ▾ → Collision, or K): every collider drawn as lines over the look, near the view: solid orange,
//   foliage green, solid with nothing drawn red; pieces drawn with nothing solid get a cyan box.
// It reads the world only: nothing here changes the layer, the physics or the detector. (Concatenated into the game module after meshell.js.)
const MD = {
  keep: null, // the editor as it was when a test flight began
  flyAt: null, // where that test flight starts, when flown from the view (a spawn: { pos, yaw })
  dk: store.get('meDiagK', 'all'),
  dmine: store.get('meDiagMine', false),
  dq: '',
  col: store.get('meColView', false),
  colG: new THREE.Group(),
  colKey: '',
  colAt: null
};
MD.colG.renderOrder = 30;
MD.colG.visible = false;
scene.add(MD.colG);

// ---- fly and come back
const meMyId = () => (MY_MAP ? MY_MAP.id : null);
// where a flight "from the view" starts: 3 m short of what the view looks at, toward the camera, 1.2 m over what is under it,
// facing the way the view looks; stepped back toward the camera (then up) until it is clear of every collider
function meViewSpawn() {
  const c = ME.cam,
    f = { x: -Math.sin(c.yaw), z: -Math.cos(c.yaw) },
    clear = p => !world.prims.some(q => q.aabb && S.primDist(q, p) < 0.25),
    under = (x, z) => {
      let top = 0;
      if (objRoot) {
        const r = new THREE.Raycaster(new THREE.Vector3(x, 200, z), new THREE.Vector3(0, -1, 0), 0, 400),
          h = r.intersectObject(objRoot, true).find(i => i.object.visible && !(i.object.userData && i.object.userData.noPick));
        if (h) top = Math.max(0, h.point.y);
      }
      return top;
    };
  let back = Math.min(3, c.dist * 0.6);
  for (let k = 0; k < 60; k++, back += 0.5) {
    const x = c.t.x - f.x * back,
      z = c.t.z - f.z * back,
      p = S.v3(x, under(x, z) + 1.2, z);
    for (let up = 0; up < 6; up++, p.y += 0.75) if (clear(p)) return { pos: p, yaw: c.yaw, from: 'view' };
  }
  return null;
}
function meFly(from) {
  MS.menu = null;
  MD.flyAt = null;
  if (from === 'view') {
    MD.flyAt = meViewSpawn();
    if (!MD.flyAt) flash('<b>NO ROOM THERE</b><small>flying from the start instead</small>', 'near');
  }
  MD.keep = {
    map: MAP_ID,
    my: meMyId(),
    official: ME.official,
    E: JSON.stringify(ME.E),
    cam: { t: ME.cam.t.clone(), dist: ME.cam.dist, yaw: ME.cam.yaw, pitch: ME.cam.pitch },
    ortho: MS.ortho,
    autoOrtho: MS.autoOrtho,
    sel: [...ME.sel],
    hsel: HV.sel,
    tool: ME.tool,
    tab: MS.tab,
    undo: ME.undo,
    redo: ME.redo,
    scroll: $('#meSide') ? $('#meSide').scrollTop : 0
  };
  ME.flyNext = true;
  closeMapEditor('fly');
}
// where a flight starts (menus.js startFlyGo, input.js respawn): the test flight's spot, else the map's start
function meFlyStart() {
  if (flightLab?.active) return flightLab.spawn();
  return (ME.testing && MD.flyAt) || world.spawn;
}
// startFlyGo calls this: a flight not started by the editor is not a test flight
function meFlyBegin() {
  if (ME.flyNext) {
    ME.flyNext = false;
    ME.testing = true;
    flash(`<b>TEST FLIGHT</b><small>${MD.flyAt ? 'from where the view looked · ' : ''}B or the pause menu goes back to the editor</small>`);
    return;
  }
  // run it back from the pause menu during a test flight stays one (the menu in between ends it: mode is 'menu' by then)
  if (ME.testing && (mode === 'fly' || mode === 'paused')) return;
  ME.testing = false;
  MD.keep = null;
  MD.flyAt = null;
}
// openMapEditor calls this after a test flight: the editor as it was left
function meFlyBack() {
  const k = MD.keep;
  MD.keep = null;
  MD.flyAt = null;
  if (!k || k.map !== MAP_ID || k.my !== meMyId()) return;
  if (k.official && ghMenus()) meMode(true);
  // the layer cannot change while flying; if it did (another tab), the history no longer fits it
  if (JSON.stringify(ME.E) === k.E) {
    ME.undo = k.undo || [];
    ME.redo = k.redo || [];
  }
  ME.cam.t.copy(k.cam.t);
  ME.cam.dist = k.cam.dist;
  ME.cam.yaw = k.cam.yaw;
  ME.cam.pitch = k.cam.pitch;
  MS.ortho = !!k.ortho;
  MS.autoOrtho = !!k.autoOrtho;
  ME.sel = new Set(k.sel.filter(id => mePiece(id)));
  ME.tool = k.tool || ME.tool;
  if (k.tab) meTab(k.tab);
  HV.sel = k.hsel || null;
  if (HV.sel) hvRebuild();
  meSelBox();
  hvHandles();
  mePanels();
  const side = $('#meSide');
  if (side) side.scrollTop = k.scroll || 0;
  flash('<b>BACK IN THE EDITOR</b><small>where you left it</small>');
}
// B while test flying: straight back (the pause menu's button does the same)
addEventListener(
  'keydown',
  e => {
    if (mode !== 'fly' || !ME.testing || e.code !== 'KeyB' || race.on) return;
    if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    const job = captureMapExit('mapedit');
    if (job) procFlight(job, openMapEditor);
    else openMapEditor();
  },
  true
);

// ---- what the detector reads, row by row
const meQW = () => (drone && drone.p && drone.p.arm ? 2 * (drone.p.arm + (drone.p.rDuct || 0.018)) : 0.09);
function meDiagRows() {
  if (HV.of !== world.objs) hvRebuild();
  const qw = meQW(),
    E = ME.E,
    out = [];
  for (const it of HV.items) {
    const o = it.o,
      p = it.pc && it.pc.p,
      mine =
        it.src === 'add' ||
        !!(p && (p.addIdx != null || (E.moved && E.moved[p.key]))) ||
        !!(E.helpers && E.helpers.set && Object.keys(E.helpers.set).some(k => k.startsWith((p ? meId(p) : '\u0000') + '#'))),
      src = it.src === 'auto' ? 'Surveyor' : it.src === 'add' ? 'your helper' : mine ? 'yours' : 'map';
    let kind = '',
      nums = '',
      tags = [];
    if (it.t === 'ou') {
      const g = it.g,
        L = Math.hypot(g.b.x - g.a.x, g.b.z - g.a.z);
      kind = 'Over/under';
      nums = `under ${g.under.toFixed(2)} · over ${g.over.toFixed(2)} m · ${L.toFixed(1)} m long`;
      if (g.floor != null) tags.push(`unders from ${g.floor.toFixed(1)} m`);
      if (g.under < 0.3) tags.push('no room under it');
    } else if (it.t === 'rd') {
      kind = 'Round over/under';
      nums = `${(2 * it.g.r).toFixed(1)} m across · under ${it.g.under.toFixed(2)} · over ${it.g.over.toFixed(2)} m`;
    } else if (it.t === 'gap') {
      const g = it.g,
        w = 2 * g.hu,
        h = g.round ? w : 2 * g.hv,
        sh = Math.min(w, h),
        n = sh / qw,
        flat = Math.abs(g.n.y) > 0.7;
      kind = flat ? 'Gap (flat)' : 'Gap';
      nums = `${w.toFixed(2)} × ${h.toFixed(2)} m · ${n.toFixed(1)} whoops wide`;
      if (n <= 3) tags.push('Ninja Star');
      if (n <= 4) tags.push('Knife Edge');
      if (S.gapPoints) tags.push(`${S.gapPoints(sh)} pts`);
      if (o.gap && o.gap.low) tags.push('low gap');
    } else if (it.t === 'pole') {
      const L = it.g.a.distanceTo(it.g.b);
      kind = 'Pole';
      nums = `${(2 * it.g.r).toFixed(2)} m thick · ${L.toFixed(1)} m tall`;
      tags.push('orbits, trippies');
    }
    out.push({ sid: it.sid, t: it.t, name: it.name || o.name || '', kind, nums, tags, src, mine, mid: it.mid });
  }
  return out;
}
// what is drawn with nothing solid, and solid with nothing drawn (the collision view shows both)
const MD_BODY = v => v && v.shape !== 'zone' && v.shape !== 'sign' && !v.decal && !v.glow;
function meMismatch() {
  const drawn = [],
    hidden = [];
  for (const o of world.objs) {
    if (!o || o.removed || o.kind === 'edge' || o.auto || o.helperAdd) continue;
    const body = o.vis.some(MD_BODY),
      solid = o.prims.length > 0;
    if (body && !solid) drawn.push(o);
    if (solid && !o.vis.length) hidden.push(o);
  }
  return { drawn, hidden };
}
function meDiagHtml() {
  const rows = meDiagRows(),
    K = MD.dk,
    q = MD.dq.trim().toLowerCase(),
    count = t => rows.filter(r => (t === 'ou' ? r.t === 'ou' || r.t === 'rd' : r.t === t)).length,
    shown = rows.filter(
      r =>
        (K === 'all' || (K === 'ou' ? r.t === 'ou' || r.t === 'rd' : r.t === K)) &&
        (!MD.dmine || r.mine || r.src === 'your helper') &&
        (!q || (r.name + ' ' + r.kind + ' ' + r.src).toLowerCase().includes(q))
    ),
    MAX = 250,
    mm = meMismatch(),
    piece = o => ME.byOid && ME.byOid.get(o.id),
    mine = o => {
      const p = piece(o);
      return p && (p.addIdx != null || (ME.E.moved && ME.E.moved[p.key]));
    },
    mmRow = (o, why) => {
      const p = piece(o);
      return p
        ? `<button data-mesel="${esc(meId(p))}" class="${mine(o) ? 'warnRow' : ''}">${esc(o.name || '?')}<small>${why}${mine(o) ? ' · yours' : ''}</small></button>`
        : '';
    },
    mmList = (L, why) =>
      L.sort((a, b) => !!mine(b) - !!mine(a))
        .slice(0, 40)
        .map(o => mmRow(o, why))
        .join(''),
    info = renderer.info.render,
    lights = world.objs.filter(o => o && o.light).length,
    drawnN = objRoot ? objRoot.children.length : 0,
    tab = (k, l, n) => `<button data-medk="${k}" class="${K === k ? 'on' : ''}">${l}${n != null ? ` <b>${n}</b>` : ''}</button>`;
  return `<div class="meDiag">
    <div class="meDiagTop">
      <div class="meDiagStats">
        ${meKv('Colliders', world.prims.length)}${meKv('Map objects', world.objs.filter(o => o && !o.auto && o.kind !== 'edge').length)}
        ${meKv('Drawn pieces', drawnN)}${meKv('Lamps (real lights)', lights)}${meKv('Draw calls / triangles', `${info.calls} / ${(info.triangles / 1000).toFixed(0)}k`)}
      </div>
      <div class="meDiagMm">
        <div class="row"><b>Collision</b><button data-medcol class="${MD.col ? 'on' : ''}" title="K">${MD.col ? 'Hide' : 'Show'} the collision view</button></div>
        <details><summary>Drawn, nothing solid: you fly through it <b>${mm.drawn.length}</b></summary><div class="meList">${mmList(mm.drawn, 'drawn only') || '<p class="note">None.</p>'}</div></details>
        <details><summary>Solid, nothing drawn: invisible walls <b>${mm.hidden.length}</b></summary><div class="meList">${mmList(mm.hidden, 'invisible') || '<p class="note">None.</p>'}</div></details>
        <p class="note">Trim, lights and decorations are often drawn only on purpose. Pieces you changed are listed first.</p>
      </div>
    </div>
    <div class="row meDiagBar">${tab('all', 'All', rows.length)}${tab('ou', 'Over/unders', count('ou'))}${tab('gap', 'Gaps', count('gap'))}${tab('pole', 'Poles', count('pole'))}
      <label><input type="checkbox" data-medmine ${MD.dmine ? 'checked' : ''}> only what you changed</label>
      <input id="meDQ" type="search" placeholder="find by name…" value="${esc(MD.dq)}" autocomplete="off"><span class="note">gaps measured against your whoop (${(meQW() * 100).toFixed(0)} cm across)</span></div>
    <div class="meDiagList">${
      shown
        .slice(0, MAX)
        .map(
          r =>
            `<button data-medrow="${esc(r.sid)}" class="${HV.sel === r.sid ? 'sel' : ''}"><span class="k k-${r.t}">${r.kind}</span><b>${esc(r.name)}</b><span class="n">${r.nums}</span><span class="tg">${r.tags.map(t => `<i>${esc(t)}</i>`).join('')}</span><small>${r.src}</small></button>`
        )
        .join('') || '<p class="note">Nothing matches.</p>'
    }${shown.length > MAX ? `<p class="note">${shown.length - MAX} more: narrow it with the search.</p>` : ''}</div>
  </div>`;
}
function meDiagGo(sid) {
  if (HV.of !== world.objs) hvRebuild();
  const it = hvItem(sid);
  if (!it) return;
  if (!HV.on) {
    HV.on = true;
    store.set('meHelpers', true);
  }
  HV.sel = sid;
  HV.fly = HV.fly && HV.fly.sid === sid ? HV.fly : null;
  HV.gapRes = null;
  ME.sel.clear();
  ME.cam.t.copy(it.mid);
  ME.cam.dist = Math.min(Math.max(ME.cam.dist, 6), 16);
  meSelBox();
  hvHandles();
  mePanels();
}

// ---- the collision view: lines for every collider near the view
const MD_MAT = {
  solid: new THREE.LineBasicMaterial({ color: 0xff9a3c, transparent: true, opacity: 0.62, depthTest: false }),
  leaf: new THREE.LineBasicMaterial({ color: 0x67d96a, transparent: true, opacity: 0.4, depthTest: false }),
  hidden: new THREE.LineBasicMaterial({ color: 0xff3b5c, transparent: true, opacity: 0.95, depthTest: false }),
  drawn: new THREE.LineBasicMaterial({ color: 0x3fe0ff, transparent: true, opacity: 0.85, depthTest: false })
};
function mdBoxLines(P, out) {
  const m = P.m,
    h = P.h,
    c = P.c,
    pt = (sx, sy, sz) => {
      const x = sx * h.x,
        y = sy * h.y,
        z = sz * h.z;
      return [c.x + m[0] * x + m[1] * y + m[2] * z, c.y + m[3] * x + m[4] * y + m[5] * z, c.z + m[6] * x + m[7] * y + m[8] * z];
    },
    k = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) k.push(pt(sx, sy, sz));
  for (const [a, b] of [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
    [0, 2],
    [1, 3],
    [4, 6],
    [5, 7],
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7]
  ])
    out.push(...k[a], ...k[b]);
}
function mdRing(c, u, v, r, out, n = 12) {
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2,
      a1 = ((i + 1) / n) * Math.PI * 2;
    for (const a of [a0, a1])
      out.push(
        c.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r,
        c.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r,
        c.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r
      );
  }
}
function mdCapLines(P, out) {
  const a = new THREE.Vector3(P.a.x, P.a.y, P.a.z),
    b = new THREE.Vector3(P.b.x, P.b.y, P.b.z),
    d = b.clone().sub(a),
    L = d.length();
  if (L < 1e-6) {
    mdRing(a, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), P.r, out);
    mdRing(a, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), P.r, out);
    return;
  }
  d.divideScalar(L);
  const u = new THREE.Vector3().crossVectors(d, Math.abs(d.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize(),
    v = new THREE.Vector3().crossVectors(d, u);
  mdRing(a, u, v, P.r, out);
  mdRing(b, u, v, P.r, out);
  for (const s of [u, v, u.clone().negate(), v.clone().negate()])
    out.push(a.x + s.x * P.r, a.y + s.y * P.r, a.z + s.z * P.r, b.x + s.x * P.r, b.y + s.y * P.r, b.z + s.z * P.r);
}
function mdColBuild() {
  for (const c of [...MD.colG.children]) {
    MD.colG.remove(c);
    c.geometry.dispose();
  }
  const T = ME.cam.t,
    R = Math.max(25, ME.cam.dist * 1.8),
    near = bb => bb.max.x >= T.x - R && bb.min.x <= T.x + R && bb.max.z >= T.z - R && bb.min.z <= T.z + R,
    L = { solid: [], leaf: [], hidden: [], drawn: [] };
  let n = 0;
  for (const o of world.objs) {
    if (!o || o.removed || o.kind === 'edge' || !o.prims.length) continue;
    const hid = !o.vis.length;
    for (const P of o.prims) {
      if (!P.aabb || !near(P.aabb) || n > 40000) continue;
      const arr = hid ? L.hidden : P.leaf ? L.leaf : L.solid;
      if (P.type === 'box') mdBoxLines(P, arr);
      else if (P.type === 'capsule') mdCapLines(P, arr);
      else if (P.type === 'sphere') {
        const c = new THREE.Vector3(P.c.x, P.c.y, P.c.z);
        mdRing(c, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1), P.r, arr, 16);
        mdRing(c, new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), P.r, arr, 16);
        mdRing(c, new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), P.r, arr, 16);
      }
      n++;
    }
  }
  // drawn with nothing solid: a box round what is drawn
  if (objRoot) {
    const want = new Set(meMismatch().drawn.map(o => o.id)),
      boxes = new Map();
    objRoot.traverse(m => {
      const id = m.userData && m.userData.oid;
      if (!m.isMesh || id == null || !want.has(id)) return;
      const bb = new THREE.Box3().setFromObject(m);
      if (bb.isEmpty()) return;
      boxes.set(id, boxes.has(id) ? boxes.get(id).union(bb) : bb);
    });
    for (const bb of boxes.values()) {
      if (!near(bb)) continue;
      const c = bb.getCenter(new THREE.Vector3()),
        h = bb.getSize(new THREE.Vector3()).multiplyScalar(0.5);
      mdBoxLines({ c, h, m: [1, 0, 0, 0, 1, 0, 0, 0, 1] }, L.drawn);
    }
  }
  for (const k of Object.keys(L)) {
    if (!L[k].length) continue;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(L[k], 3));
    const ls = new THREE.LineSegments(g, MD_MAT[k]);
    ls.renderOrder = 30;
    ls.frustumCulled = false;
    MD.colG.add(ls);
  }
  MD.colAt = T.clone();
  MD.colR = R;
}
function meColSet(on) {
  MD.col = !!on;
  store.set('meColView', MD.col);
  MD.colKey = '';
  if (mode === 'mapedit') mePanels();
}
// every editor frame (meShellTick): rebuild the lines when the world changed or the view moved far
function meDiagTick() {
  const on = mode === 'mapedit' && MD.col;
  MD.colG.visible = on;
  if (!on) return;
  const key = (world.__v || 0) + ':' + (objRoot ? objRoot.uuid : ''),
    moved =
      !MD.colAt || MD.colAt.distanceTo(ME.cam.t) > MD.colR * 0.3 || Math.abs(Math.max(25, ME.cam.dist * 1.8) - MD.colR) > MD.colR * 0.3;
  if (key !== MD.colKey || moved) {
    MD.colKey = key;
    mdColBuild();
  }
}

// ---- clicks, typing, keys
document.addEventListener('click', e => {
  if (mode !== 'mapedit') return;
  const r = e.target.closest('[data-medrow]');
  if (r) return meDiagGo(r.dataset.medrow);
  const k = e.target.closest('[data-medk]');
  if (k) {
    MD.dk = k.dataset.medk;
    store.set('meDiagK', MD.dk);
    return meTabs();
  }
  if (e.target.closest('[data-medcol]')) return meColSet(!MD.col);
  const f = e.target.closest('[data-mefly]');
  if (f) return meFly(f.dataset.mefly);
});
document.addEventListener('change', e => {
  if (mode !== 'mapedit') return;
  if (e.target.dataset && e.target.dataset.medmine != null) {
    MD.dmine = e.target.checked;
    store.set('meDiagMine', MD.dmine);
    meTabs();
  }
});
document.addEventListener('input', e => {
  if (mode === 'mapedit' && e.target.id === 'meDQ') {
    MD.dq = e.target.value;
    const pos = e.target.selectionStart;
    meTabs();
    const q = $('#meDQ');
    if (q) {
      q.focus();
      q.setSelectionRange(pos, pos);
    }
  }
});
addEventListener('keydown', e => {
  if (mode !== 'mapedit' || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (e.code === 'KeyK') meColSet(!MD.col);
  if (e.code === 'KeyV' && !e.shiftKey) meFly('view');
});
// tests (mehelpers.js made window.__pw.me)
Object.assign(window.__pw.me, {
  md: MD,
  testFly: from => meFly(from),
  diagRows: () => meDiagRows(),
  mismatch: () => meMismatch(),
  col: on => meColSet(on)
});
