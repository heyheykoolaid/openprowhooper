// The RaceGOW screen, laid out again (owner, 2026-12-03: "how can we overhaul the whole racegow submenu to something that makes
// sense?", after his Velocidrone run; the mockup in the chat). Replaces rgRenderMenu (raceedit.js) and rgguide.js's additions to it.
//   Tabs: Events (the RaceGOW event layouts and the samples, grouped by event), Your tracks, Community, Favourites; a search box.
//   Left: the tracks as a list, a row each (favourite star, name and designer, gates, estimate, your best lap, your best race of
//   3 laps, the rating), with Build a track and Import under it. Right: the picked track (a picture of it, where and how long,
//   the track record and your place, the board's top laps with their ghosts), the format (Practice / 3-lap race / Time attack of
//   1, 2, 5 or 10 laps), one Race button, and Share / Delete on your own tracks or Save a copy on others'.
// Quick guidance selection here, detailed overlays in flight (O).
// Actions reuse raceedit.js's data-rgt handlers (race, share, del, keep, get, ghost, new, paste, import); this screen's own are data-rgm.

const RGMU = { tab: store.get('rg.tab', 'events'), q: '', sel: store.get('rg.sel', null), open: null, est: new Map(), boards: new Map() };
const RG_EVENT_RE = /^RaceGOW (\d+) - Track (\d+)$/;
let rgmNames;
const rgmSampleNames = () => rgmNames ??= new Set(RG.SAMPLES.map(f => (typeof f === 'function' ? f() : f).name));
function rgmIsEvent(t) {
  return /^rgl-/.test(t.id) || rgmSampleNames().has(t.name);
}
function rgmGroupOf(t) {
  const m = RG_EVENT_RE.exec(t.name);
  return m ? { g: 'RaceGOW ' + m[1], k: +m[1], n: +m[2] } : { g: t.by && t.by !== 'sample' ? t.by : 'Open Pro Whooper', k: 0, n: 0 };
}
// gates and the estimate, worked out once per track geometry
function rgmEst(t) {
  const h = RG.trackHash(t);
  if (RGMU.est.has(h)) return RGMU.est.get(h);
  let v = { gates: 0, lap: null, B: null };
  try {
    const B = RG.buildTrack(t, t.venue.kind === 'map' && rgMapOk(t) ? world : null),
      e = RG.estimate(B);
    v = { gates: Math.max(0, B.seq.length - 1), lap: e.lap, diff: e.difficulty, B };
  } catch {
    /* a broken track still lists */
  }
  RGMU.est.set(h, v);
  return v;
}
const rgmFavs = () => store.get('rg.fav', []);
function rgmFormat() {
  const o = race.opts;
  return o.fmt || (o.mode === 'hotlaps' ? 'practice' : o.laps === 3 ? 'race' : 'ta');
}
function rgmTracks() {
  const all = rgList(),
    q = RGMU.q.trim().toLowerCase(),
    fav = new Set(rgmFavs()),
    hit = t => !q || (t.name + ' ' + (t.by || '')).toLowerCase().includes(q);
  if (RGMU.tab === 'events') return all.filter(t => rgmIsEvent(t) && hit(t));
  if (RGMU.tab === 'mine') return all.filter(t => !rgmIsEvent(t) && hit(t));
  if (RGMU.tab === 'fav') return all.filter(t => fav.has(t.id) && hit(t));
  return [];
}
function rgmBestCells(t) {
  const B = rgBest(t),
    rt = B.rt && B.rt['3'],
    ta = B.ta && B.ta['3'];
  return [B.lap != null ? fmtLap(B.lap) : '—', rt ? fmtLap(rt.total) : ta ? fmtLap(ta.total) : '—'];
}
function rgmRow(t) {
  const e = rgmEst(t),
    [l1, l3] = rgmBestCells(t),
    r = rgrRatingOf(t),
    fav = rgmFavs().includes(t.id),
    G = rgmGroupOf(t),
    name = G.k > 0 && RGMU.tab === 'events' ? 'Track ' + G.n : t.name,
    by = t.by && t.by !== 'sample' && t.by !== 'RaceGOW' ? `<small>by ${esc(t.by)}</small>` : '';
  return `<tr class="${RGMU.sel === t.id ? 'sel' : ''}" data-rgm="pick:${esc(t.id)}"><td><button class="rgFav ${fav ? 'on' : ''}" data-rgm="fav:${esc(t.id)}" title="Favourite">★</button></td><td>${esc(name)} ${by}</td><td>${e.gates || '—'}</td><td>${e.lap ? e.lap.toFixed(1) : '—'}</td><td>${l1}</td><td>${l3}</td><td>${r ? `${r.avg.toFixed(1)} <small>(${r.n})</small>` : '—'}</td></tr>`;
}
function rgmList() {
  if (RGMU.tab === 'comm') {
    if (!rgUI.comm) return `<p class="hint">${esc(rgUI.commMsg || 'Loading…')}</p>`;
    const q = RGMU.q.trim().toLowerCase(),
      L = rgUI.comm.filter(it => !q || (it.name + ' ' + it.by).toLowerCase().includes(q));
    if (!L.length) return '<p class="hint">Nobody has shared a track yet. Build one and press Share.</p>';
    return `<table class="rgList"><tr><th>Track</th><th>By</th><th>Shared</th><th></th></tr>${L.map(it => `<tr><td>${esc(it.name)}</td><td>${esc(it.by)}</td><td>${new Date(it.at).toLocaleDateString()}</td><td><button data-rgt="get:${esc(it.id)}" title="Download it into Your tracks">Get it</button></td></tr>`).join('')}</table>`;
  }
  const T = rgmTracks();
  if (!T.length)
    return `<p class="hint">${RGMU.q ? 'No track matches that.' : RGMU.tab === 'mine' ? 'No tracks of your own yet: build one, or import a track code.' : RGMU.tab === 'fav' ? 'Press ★ on a track to keep it here.' : 'No event tracks yet.'}</p>`;
  const head = '<tr><th></th><th>Track</th><th>Gates</th><th>Est. s</th><th>Your lap</th><th>Your 3 laps</th><th>Rating</th></tr>';
  if (RGMU.tab !== 'events') return `<table class="rgList">${head}${T.map(rgmRow).join('')}</table>`;
  const groups = new Map();
  for (const t of T) {
    const G = rgmGroupOf(t);
    if (!groups.has(G.g)) groups.set(G.g, { k: G.k, L: [] });
    groups.get(G.g).L.push(t);
  }
  return `<table class="rgList">${head}${[...groups.entries()]
    .sort((a, b) => b[1].k - a[1].k || a[0].localeCompare(b[0]))
    .map(
      ([g, G]) =>
        `<tr class="grp"><td></td><td colspan="6">${esc(g)}</td></tr>${G.L.sort(
          (a, b) => rgmGroupOf(a).n - rgmGroupOf(b).n || a.name.localeCompare(b.name)
        )
          .map(rgmRow)
          .join('')}`
    )
    .join('')}</table>`;
}
// a picture of the track (owner, same day: "can we just kinda do a screenshot of the track? lol"): its venue and pieces drawn for a
// moment with the race's own look (glowing PVC), from above and to one side, read off the canvas, then everything put back.
// One per track geometry, kept in memory and in `store 'rg.shots'` (the last 40).
const RG_SHOTS = new Map(Object.entries(store.get('rg.shots', {})));
function rgmShotHtml(t) {
  const h = RG.trackHash(t),
    u = RG_SHOTS.get(h);
  if (!u) {
    if (!RGMU.shotQ) {
      RGMU.shotQ = true;
      requestAnimationFrame(() => {
        RGMU.shotQ = false;
        if (RGMU.route || race.on || $('#rgScreen').classList.contains('hide')) return;
        if (rgmShoot(t)) rgRenderMenu();
      });
    }
    return '<div class="rgShot wait">Taking a picture…</div>';
  }
  return `<img class="rgShot" src="${u}" alt="${esc(t.name)}">`;
}
function rgmShoot(t) {
  const e = rgmEst(t),
    B = e.B;
  if (!B || race.on) return false;
  let ok = false;
  const fog = scene.fog,
    bg = scene.background,
    dm = typeof droneMesh !== 'undefined' && droneMesh ? droneMesh.visible : null;
  try {
    // the track's extent: its own pieces (not the venue), and the gates
    let x0 = Infinity,
      x1 = -Infinity,
      y0 = Infinity,
      y1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity;
    const add = (x, y, z) => {
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
      z0 = Math.min(z0, z);
      z1 = Math.max(z1, z);
    };
    for (const p of B.prims) {
      if (String(p.owner || '').startsWith('v')) continue;
      if (p.aabb) {
        add(p.aabb.min.x, p.aabb.min.y, p.aabb.min.z);
        add(p.aabb.max.x, p.aabb.max.y, p.aabb.max.z);
      } else if (p.a && p.b) {
        add(p.a.x, p.a.y, p.a.z);
        add(p.b.x, p.b.y, p.b.z);
      }
    }
    for (const s of B.seq) {
      const c = RG.stepCentre(s);
      add(c.x, c.y, c.z);
    }
    if (!isFinite(x0)) return false;
    rgVenue(t);
    const meshes = rgDraw(B);
    const keep = race.meshes;
    race.meshes = meshes;
    rgrGlow(true);
    const cx = (x0 + x1) / 2,
      cy = (y0 + y1) / 2,
      cz = (z0 + z1) / 2,
      size = Math.max(2, x1 - x0, z1 - z0, (y1 - y0) * 1.5),
      cam = new THREE.PerspectiveCamera(48, 16 / 9, 0.05, 400),
      roomH = rgVenueOn && rgVenueOn.userData.size ? rgVenueOn.userData.size.h : 60;
    let px = cx + size * 0.55,
      pz = cz + size * 0.8;
    // keep the camera inside the room's open floor (a mall's atrium), not inside a wall or a shop
    const E = rgVenueOn && rgVenueOn.userData.E,
      A = E && (E.trackArea || E.size);
    if (A) {
      px = Math.max(-A.x / 2 + 0.6, Math.min(A.x / 2 - 0.6, px));
      pz = Math.max(-A.z / 2 + 0.6, Math.min(A.z / 2 - 0.6, pz));
    }
    cam.position.set(px, Math.min(cy + size * 0.6, roomH - 0.6), pz);
    cam.lookAt(cx, cy * 0.7, cz);
    rgCutaway(cam);
    if (dm != null) droneMesh.visible = false;
    renderer.render(scene, cam);
    const W = 360,
      H = 202,
      cv = Object.assign(document.createElement('canvas'), { width: W, height: H }),
      src = renderer.domElement,
      sc = Math.max(W / src.width, H / src.height);
    cv.getContext('2d').drawImage(src, (W - src.width * sc) / 2, (H - src.height * sc) / 2, src.width * sc, src.height * sc);
    let u = cv.toDataURL('image/webp', 0.75);
    if (!/^data:image\/webp/.test(u)) u = cv.toDataURL('image/jpeg', 0.75);
    RG_SHOTS.set(RG.trackHash(t), u);
    while (RG_SHOTS.size > 40) RG_SHOTS.delete(RG_SHOTS.keys().next().value);
    try {
      store.set('rg.shots', Object.fromEntries(RG_SHOTS));
    } catch {
      /* full: kept for this visit only */
    }
    rgrGlow(false);
    race.meshes = keep;
    ok = true;
  } catch {
    ok = false;
  }
  // put everything back as the menu had it
  try {
    rgCutaway(null);
    rgClear(rgRoot);
    rgVenue(null);
  } catch {
    /* nothing to put back */
  }
  scene.fog = fog;
  scene.background = bg;
  if (dm != null) droneMesh.visible = dm;
  return ok;
}
async function rgmBoardLoad(t) {
  const h = RG.trackHash(t);
  if (!lbBase() || RGMU.boards.has(h)) return;
  RGMU.boards.set(h, { loading: true });
  try {
    const r = await fetch(`${lbBase()}/raceboard?track=${h}`);
    if (!r.ok) throw 0;
    const j = await r.json();
    RGMU.boards.set(h, {
      at: Date.now(),
      L: (Array.isArray(j.times) ? j.times : []).filter(x => x && Number.isFinite(x.lap)).sort((a, b) => a.lap - b.lap)
    });
  } catch {
    RGMU.boards.set(h, { err: true });
  }
  if (!RGMU.route && !$('#rgScreen').classList.contains('hide') && RGMU.sel === t.id) rgRenderMenu();
}
function rgmBoardHtml(t) {
  if (!lbBase()) return '<p class="hint">The track board needs the online version.</p>';
  const h = RG.trackHash(t),
    b = RGMU.boards.get(h);
  if (!b || b.loading) return '<p class="hint">Loading the board…</p>';
  if (b.err) return '<p class="hint">Could not reach the board just now.</p>';
  if (!b.L.length) return '<p class="hint">No laps posted yet: finish a lap, then "Post my best lap".</p>';
  const me = b.L.findIndex(x => x.pilot === telPilot());
  return `<p class="rgRec">Track record <b>${fmtLap(b.L[0].lap / 1000)}</b> by ${esc(b.L[0].name)}${me >= 0 ? ` · you are ${rgrOrd(me + 1)} of ${b.L.length}` : ` · ${b.L.length} on the board`}</p>
    <table class="rgTop">${b.L.slice(0, 8)
      .map(
        (x, i) =>
          `<tr class="${i === me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.name)}</td><td>${fmtLap(x.lap / 1000)}</td><td><button data-rgt="ghost:${esc(h + '|' + x.id + '|' + t.id)}" title="Practice against this lap">▶ ghost</button></td></tr>`
      )
      .join('')}</table>`;
}
function rgmSide() {
  if (RGMU.tab === 'comm') return '<p class="hint">Get a track to add it to Your tracks, then race it from there.</p>';
  const T = rgmTracks();
  let t = T.find(x => x.id === RGMU.sel) || T[0];
  if (!t) return '<p class="hint">Pick a track.</p>';
  RGMU.sel = t.id;
  rgmBoardLoad(t);
  const e = rgmEst(t),
    own = !rgmIsEvent(t),
    venue = t.venue.kind === 'map' ? `on ${esc((S.MAPS[t.venue.map] || {}).title || t.venue.map)}` : esc(RG.ROOMS[t.venue.room].label),
    f = rgmFormat(),
    L = race.opts.taLaps || (race.opts.laps !== 3 ? race.opts.laps : 5) || 5,
    pick = (v, l) => `<button class="${f === v ? 'on' : ''}" data-rgm="fmt:${v}">${l}</button>`,
    r = rgrRatingOf(t);
  return `${rgmShotHtml(t)}<h3>${esc(t.name)}</h3>
    <p class="sub">${venue} · ${e.gates} gates${e.lap ? ` · about ${e.lap.toFixed(1)} s a lap` : ''}${t.by && t.by !== 'sample' ? ' · by ' + esc(t.by) : ''}${r ? ` · ★ ${r.avg.toFixed(1)} (${r.n})` : ''}</p>
    <div class="rgBoardBox">${rgmBoardHtml(t)}</div>
    <p class="lbl">Format</p>
    <div class="rgFmt">${pick('practice', 'Practice')}${pick('race', '3-lap race')}${pick('ta', 'Time attack')}${f === 'ta' ? `<select data-rgm-laps>${[1, 2, 5, 10].map(n => `<option ${n === L ? 'selected' : ''}>${n}</option>`).join('')}</select> laps` : ''}</div>
    <p class="hint fmtHint">${f === 'practice' ? 'Laps forever, no countdown: the clock starts at the start line. R puts you back at the start.' : f === 'race' ? 'On the pad, 3-2-1, three laps, fastest time. The holeshot counts.' : 'On the pad, 3-2-1, as many laps as you pick, fastest time.'}</p>
    <button class="primary rgGo" data-rgm="race:${esc(t.id)}">Race</button>
    <div class="row">${own ? `<button data-rgt="share:${esc(t.id)}">Share</button><button data-rgt="del:${esc(t.id)}">Delete</button>` : `<button data-rgt="keep:${esc(t.id)}" title="A copy in Your tracks, to change">Save a copy</button>`}</div>`;
}
rgRenderMenu = function () {
  rgRouteDispose?.();rgRouteDispose=null;
  if(RGMU.route && rgRouteEntry())return;
  const venues =
      Object.entries(RG.ROOMS)
        .map(([k, R]) => `<option value="room:${k}">${esc(R.label)}</option>`)
        .join('') + `<option value="map:${MAP_ID}">This map: ${esc(S.MAPS[MAP_ID].title)}</option>`,
    tab = (k, l) => `<button class="${RGMU.tab === k ? 'on' : ''}" data-rgm="tab:${k}">${l}</button>`;
  // keep the search box's focus and caret through a redraw
  const qa = document.activeElement && document.activeElement.id === 'rgmQ' ? document.activeElement.selectionStart : null;
  $('#rgBody').innerHTML =
    `<button class="rrReturn" data-rgm="route">◂ Course preview</button><div class="rgmTop">${tab('events', 'Events')}${tab('mine', 'Your tracks')}${tab('comm', 'Community')}${tab('fav', 'Favourites')}<span class="sp"></span><input id="rgmQ" type="search" placeholder="Search tracks or designers" value="${esc(RGMU.q)}"></div>
    ${rgUI.msg ? `<p class="hint" style="color:#ffd34d">${esc(rgUI.msg)}</p>` : ''}
    <div class="rgmGrid"><div class="rgmLeft"><div class="rgmScroll">${rgmList()}</div>
      <div class="rgmTools"><button data-rgm="open:build" class="${RGMU.open === 'build' ? 'on' : ''}">＋ Build a track</button><button data-rgm="open:imp" class="${RGMU.open === 'imp' ? 'on' : ''}">⤓ Import code or file</button></div>
      ${RGMU.open === 'build' ? `<div class="rgmPop"><select id="rgNewVenue">${venues}</select><span id="rgNewSize" class="hide">size <input id="rgSx" type="number" value="10" min="3" max="60" style="width:52px"> × <input id="rgSz" type="number" value="8" min="3" max="60" style="width:52px"> m, ceiling <input id="rgSh" type="number" value="3" min="2" max="20" style="width:44px"> m</span><button class="primary" data-rgt="new">Build it</button><p class="hint">Opens the track editor. Mix whoop gates, furniture, walls and white RaceGOW PVC.</p></div>` : ''}
      ${RGMU.open === 'imp' ? `<div class="rgmPop"><input id="rgCodeIn" placeholder="Paste a track code" style="width:220px"><button data-rgt="paste">Open code</button><label class="ghost">or a file <input type="file" id="rgImport" accept=".json,application/json" hidden></label><button data-rgt="import">Choose file…</button></div>` : ''}
    </div><div class="rgmSide">${rgmSide()}</div></div>`;
  if (qa != null) {
    const q = $('#rgmQ');
    q.focus();
    q.setSelectionRange(qa, qa);
  }
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rgm]');
  if (!b || !b.closest('#rgBody')) return;
  const [a, id] = b.dataset.rgm.split(/:(.*)/s);
  if(a==='route'){RGMU.route=true;rgRenderMenu();return;}
  if (a === 'fav') {
    e.stopPropagation();
    const F = rgmFavs(),
      i = F.indexOf(id);
    if (i >= 0) F.splice(i, 1);
    else F.push(id);
    store.set('rg.fav', F);
  } else if (a === 'tab') {
    RGMU.tab = id;
    rgUI.tab = id === 'comm' ? 'comm' : 'mine';
    store.set('rg.tab', id);
    if (id === 'comm' && !rgUI.comm) rgCommLoad();
  } else if (a === 'pick') {
    RGMU.sel = id;
    store.set('rg.sel', id);
  } else if (a === 'open') RGMU.open = RGMU.open === id ? null : id;
  else if (a === 'fmt') {
    const o = race.opts;
    o.fmt = id;
    if (id === 'practice') o.mode = 'hotlaps';
    else {
      o.mode = 'timeattack';
      o.laps = id === 'race' ? 3 : o.taLaps || 5;
    }
    rgSaveOpts();
  } else if (a === 'race') {
    const t = rgFind(id);
    if (!t) return;
    const f = rgmFormat();
    raceStart(t, f === 'practice' ? 'hotlaps' : 'timeattack', {
      laps: f === 'race' ? 3 : f === 'ta' ? race.opts.taLaps || 5 : race.opts.laps || 3
    });
    return;
  }
  rgRenderMenu();
});
// a double click on a row races it in the chosen format
document.addEventListener('dblclick', e => {
  const r = e.target.closest('#rgBody tr[data-rgm^="pick:"]');
  if (!r || e.target.closest('button')) return;
  const go = $('#rgBody .rgGo');
  if (go) go.click();
});
document.addEventListener('change', e => {
  if (!e.target.matches || !e.target.matches('[data-rgm-laps]')) return;
  race.opts.taLaps = +e.target.value;
  race.opts.laps = race.opts.taLaps;
  rgSaveOpts();
});
document.addEventListener('input', e => {
  if (e.target.id !== 'rgmQ') return;
  RGMU.q = e.target.value;
  rgRenderMenu();
});
// the ratings arrive once a while; the list redraws when they do
{
  const _open = openRaceMenu;
  openRaceMenu = function () {
    RGMU.route=true;
    _open();
    rgrRatingsLoad().then(() => {
      if (!RGMU.route && !$('#rgScreen').classList.contains('hide')) rgRenderMenu();
    });
  };
}
window.__pw.rgm = { RGMU, render: () => rgRenderMenu(), shoot: t => rgmShoot(t), shots: RG_SHOTS };

let rgRouteDispose=null;
function rgRouteEntry(){
  const tracks=rgList().sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true}));
  const source=tracks.find(x=>x.id===RGMU.sel)||tracks.find(x=>x.id==='rgl-rg6-5')||tracks[0];
  if(!source)return false;
  const choice=rgStock(source)&&RG_EVENT_RE.test(source.name);
  const gym=choice&&store.get('rg.gym',true);
  const t=gym?{...source,venue:{kind:'room',room:'gym'}}:source;
  RGMU.sel=t.id;
  const b=rgmEst(t).B,best=rgBest(t),index=tracks.indexOf(source);
  let data=null;
  try{if(b)data=rgRoutePrepare(b,rg2LineOf(t,b))}catch{/* Some venues require a map reload. */}
  const root=$('#rgBody');
  root.innerHTML=`<div class="rrShell"><div class="rrBar">
    <button data-rr="prev" aria-label="Previous track">◀</button>
    <select aria-label="Selected track">${tracks.map((x,i)=>`<option value="${i}" ${i===index?'selected':''}>${esc(x.name)}</option>`).join('')}</select>
    <button data-rr="next" aria-label="Next track">▶</button>
    <button data-rr="library">Track library & editor ↗</button></div>
    <div class="rrGrid">${data?rgRouteHtml():'<p>Route unavailable here. Open the track library for venue details.</p>'}
    <aside><div class="rrTag">${data?.schematic?'Gate order · schematic':'Course preview'}</div>
    <h3>${esc(t.name)}</h3><p>${b?Math.max(0,b.seq.length-1)+' gates · ':''}${esc(t.venue.kind==='room'?RG.ROOMS[t.venue.room].label:lbMapTitle(t.venue.map))}</p>
    ${choice?'<button data-rr="venue">Switch to '+(gym?'Mall':'Clappy Gym')+'</button>':''}
    <small>PERSONAL BEST</small><strong class="rrTime">${best.lap!=null?fmtLap(best.lap):'—'}</strong>
    ${rgMedalInfo(t)}
    <div class="rrLaunch"><button class="rrRace" data-rr="race">Race · 3 laps</button>
    <button data-rr="practice">Practice · Hot laps</button>
    <button data-rr="ta">Time attack · 1 lap</button>
    ${best.lapGhost?'<button data-rr="ghost" aria-pressed="'+!!race.opts.ghostPB+'">My ghost · '+(race.opts.ghostPB?'On':'Off')+'</button>':''}</div>
    <button data-rr="flow">Guidance · ${RG_FLOW[rg2Ov().flow]}</button>
    <p>R to restart · J for guidance · O for overlays</p></aside></div></div>`;
  function select(i){
    RGMU.sel=tracks[(i+tracks.length)%tracks.length].id;
    store.set('rg.sel',RGMU.sel);rgRenderMenu();
  }
  root.querySelector('select').onchange=e=>select(+e.target.value);
  root.querySelector('.rrShell').onclick=e=>{
    const btn=e.target.closest('[data-rr]');if(!btn)return;
    const k=btn.dataset.rr;
    if(k==='prev'||k==='next')return select(index+(k==='prev'?-1:1));
    if(k==='venue'){store.set('rg.gym',!gym);rgRenderMenu();return;}
    if(k==='library'){
      RGMU.route=false;RGMU.tab=rgmIsEvent(t)?'events':'mine';RGMU.q='';rgUI.tab='mine';rgRenderMenu();return;
    }
    if(k==='flow'){btn.textContent='Guidance · '+rgCycleFlow();return;}
    if(k==='ghost'){
      race.opts.ghostPB=!race.opts.ghostPB;rgSaveOpts();
      btn.setAttribute('aria-pressed',String(race.opts.ghostPB));btn.textContent='My ghost · '+(race.opts.ghostPB?'On':'Off');return;
    }
    store.set('rg.sel',t.id);
    if(rgMapOk(t)){rgRouteDispose?.();rgRouteDispose=null;}
    raceStart(t,k==='practice'?'hotlaps':'timeattack',{laps:k==='ta'?1:3});
  };
  if(data)rgRouteDispose=rgRouteMount(root.querySelector('.rrView'),data);
  return true;
}
