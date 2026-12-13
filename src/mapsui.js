// ============================================================ Maps: Official, My maps, Community (owner, 2026-12-01: "let er rip … plus the extras")
// The Maps screen has three tabs. Official: the carousel (menus.js openMaps). My maps: every map the pilot made in the Map Editor (kept in
// this browser: store 'myMaps'), each a card with its picture, the map it is built on and when it was edited: Fly, Edit, Rename, Share,
// Copy code, Download, Delete; "Download all my maps" / "Import maps…" keep them safe (pro-whooper-mymaps/1). Community: every map pilots
// shared (the relay's GET /maps per official map, newest of each pilot's map name), filtered by the map it is built on and by a search;
// Fly, or Make my own copy. The owner (owner key) hides or brings back a shared map (POST /mapmod). Pictures: a small view of the map
// taken when the editor closes or the map is shared (`meXSnapshot`), sent with a shared map (`thumb`). Other pilots' text: always esc.
const MAPS_UI = {
  tab: store.get('mapsTab', 'official'),
  q: '',
  base: '',
  thumbs: Object.assign({}, store.get('commThumbs', {})),
  io: null
};
const mapsBases = () => Object.values(S.MAPS).filter(m => !m.hidden);
const mapTitle = id => (S.MAPS[id] ? S.MAPS[id].title : id);
const fmtDay = t => {
  const d = new Date(t);
  return isNaN(d)
    ? ''
    : d.toLocaleDateString([], {
        month: 'short',
        day: 'numeric',
        year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined
      });
};
function mapsRender() {
  const tabs = $('#mapTabs'),
    other = $('#mapOther'),
    list = $('#mapList'),
    note = $('#mapNote');
  if (!tabs || !other) return;
  {
    const eb = $('#mapsEdBtn');
    if (eb) eb.classList.toggle('hide', !ghMenus());
  } // the Map Editor is the owner's (2026-12-02)
  const T = MAPS_UI.tab;
  tabs.innerHTML = [
    ['official', 'Official'],
    ['mine', `My maps <small>${MY_MAPS.length}</small>`],
    ['community', 'Community']
  ]
    .map(([k, l]) => `<button data-mtab="${k}" class="${T === k ? 'on' : ''}">${l}</button>`)
    .join('');
  list.classList.toggle('hide', T !== 'official');
  if (note) note.classList.toggle('hide', T !== 'official');
  other.classList.toggle('hide', T === 'official');
  if (T === 'mine') other.innerHTML = mapsMineHtml();
  if (T === 'community') {
    other.innerHTML = mapsCommHtml();
    mapsCommLoad();
    mapsThumbWatch();
  }
}
const mapsCard = (thumb, base, inner) =>
  `<div class="mapCard"><div class="mapCardPic" style="background-image:url('${thumb || (window.PW_MAPTHUMBS || {})[base] || ''}')"></div><div class="mapCardBody">${inner}</div></div>`;
function mapsMineHtml() {
  const L = MY_MAPS.slice().sort((a, b) => String(b.at || '').localeCompare(String(a.at || '')));
  const top = `<div class="row mapTools">${ghMenus() ? `<button data-mm="new" class="primary" title="Opens the Map Editor on the map you are on: press Make my own map there">＋ New map</button>` : ''}<button data-mm="backup" ${L.length ? '' : 'disabled'}>⬇ Download all my maps</button><button data-mm="restore">⬆ Import maps…</button></div>
    <p class="note">Your maps are kept in this browser. Download them now and then: clearing the browser deletes them, and another computer does not have them.</p>`;
  if (!L.length) return top + '<p class="note">No maps yet. Open the Map Editor on any official map and press <b>Make my own map</b>.</p>';
  return (
    top +
    `<div class="mapCards">${L.map(m => {
      const cur = MY_MAP && MY_MAP.id === m.id,
        nm = m.E ? Object.keys(m.E.moved || {}).length + (m.E.added || []).length + (m.E.removed || []).length : 0;
      return mapsCard(
        m.thumb,
        m.base,
        `<b>${esc(m.name)}</b><small>built on ${esc(mapTitle(m.base))} · ${nm} change${nm === 1 ? '' : 's'}${m.E && m.E.models ? ` · ${Object.keys(m.E.models).length} imported` : ''}</small>
        <small>edited ${esc(fmtDay(m.at))}${m.shared ? ` · shared ${esc(fmtDay(m.shared))}` : ''}${cur ? ' · <b>flying it now</b>' : ''}</small>
        <div class="row">${cur ? '' : `<button data-mymap="${esc(m.id)}" class="primary">Fly</button>`}${ghMenus() ? `<button data-mm="edit" data-mid="${esc(m.id)}">Edit</button>` : ''}<button data-mm="rename" data-mid="${esc(m.id)}">Rename</button><button data-mm="share" data-mid="${esc(m.id)}">${m.shared ? 'Share update' : 'Share'}</button></div>
        <div class="row"><button data-mm="code" data-mid="${esc(m.id)}" class="ghost">Copy code</button><button data-mm="file" data-mid="${esc(m.id)}" class="ghost">Download</button><button data-mymapdel="${esc(m.id)}" class="ghost">Delete</button></div>`
      );
    }).join('')}</div>`
  );
}
function mapsCommHtml() {
  const own = ghMenus(),
    all = [];
  let loading = false,
    err = 0;
  for (const b of mapsBases()) {
    const L = COMM.lists[b.id];
    if (L === 'loading' || L == null) loading = true;
    else if (L === 'err' || L === 'off') err++;
    else for (const x of L) all.push({ ...x, base: b.id });
  }
  const q = MAPS_UI.q.toLowerCase(),
    shown = all
      .filter(x => (!MAPS_UI.base || x.base === MAPS_UI.base) && (!q || (x.name + ' ' + x.by).toLowerCase().includes(q)))
      .sort((a, b) => (b.at || 0) - (a.at || 0));
  const head = `<div class="row mapTools"><select id="mapBase"><option value="">every map</option>${mapsBases()
    .map(b => `<option value="${b.id}" ${MAPS_UI.base === b.id ? 'selected' : ''}>${esc(b.title)}</option>`)
    .join(
      ''
    )}</select><input id="mapQ" type="search" placeholder="search names and pilots…" value="${esc(MAPS_UI.q)}"><button data-mm="refresh" class="ghost">↻</button></div>`;
  if (!lbBase()) return head + '<p class="note">Community maps need the online game (openprowhooper.com).</p>';
  const state = loading
    ? '<p class="note">looking for shared maps…</p>'
    : err
      ? `<p class="note">${err} list${err > 1 ? 's' : ''} could not be reached.</p>`
      : '';
  return (
    head +
    state +
    (shown.length
      ? `<div class="mapCards">${shown
          .map(x => {
            const cur = COMM_MAP && COMM_MAP.id === x.id,
              mine = x.pilot === telPilot();
            return `<div class="mapCard"><div class="mapCardPic" data-cthumb="${esc(x.id)}" data-cbase="${esc(x.base)}" style="background-image:url('${MAPS_UI.thumbs[x.id] || (window.PW_MAPTHUMBS || {})[x.base] || ''}')"></div><div class="mapCardBody">
              <b>${esc(x.name)}</b><small>by ${esc(x.by)}${mine ? ' (you)' : ''} · built on ${esc(mapTitle(x.base))} · ${esc(fmtDay(x.at))}</small>
              <div class="row">${cur ? '<span class="note">flying it now</span>' : `<button data-commfly="${esc(x.id)}" data-commb="${esc(x.base)}" class="primary">Fly</button>`}<button data-mm="copy" data-cid="${esc(x.id)}" data-cbase="${esc(x.base)}" title="A copy in My maps that you can change">Make my own copy</button>${own ? `<button data-mm="hide" data-cid="${esc(x.id)}" data-cbase="${esc(x.base)}" class="ghost" title="Owner: take it off the community list">Hide</button>` : ''}</div></div></div>`;
          })
          .join('')}</div>`
      : loading
        ? ''
        : '<p class="note">No shared maps match. Make one in the Map Editor and press Share.</p>')
  );
}
function mapsCommLoad(force) {
  for (const b of mapsBases()) {
    if (force) {
      COMM.at[b.id] = 0;
      delete COMM.lists[b.id];
    }
    commMapsLoad(b.id).then(() => {
      if (MAPS_UI.tab === 'community' && !$('#mapScreen').classList.contains('hide')) {
        const y = ($('#mapOther') || {}).scrollTop || 0;
        $('#mapOther').innerHTML = mapsCommHtml();
        $('#mapOther').scrollTop = y;
        mapsThumbWatch();
      }
    });
  }
}
// community pictures are in each map's file: fetched as their card comes into view, kept (at most 60)
function mapsThumbWatch() {
  if (!('IntersectionObserver' in window)) return;
  if (!MAPS_UI.io)
    MAPS_UI.io = new IntersectionObserver(es => {
      for (const x of es)
        if (x.isIntersecting) {
          MAPS_UI.io.unobserve(x.target);
          mapsThumbGet(x.target.dataset.cbase, x.target.dataset.cthumb);
        }
    });
  for (const el of document.querySelectorAll('#mapOther [data-cthumb]')) if (!(el.dataset.cthumb in MAPS_UI.thumbs)) MAPS_UI.io.observe(el);
}
async function mapsThumbGet(base, id) {
  if (!lbBase() || id in MAPS_UI.thumbs) return;
  MAPS_UI.thumbs[id] = '';
  try {
    const r = await fetch(`${lbBase()}/map?base=${encodeURIComponent(base)}&id=${encodeURIComponent(id)}`);
    if (!r.ok) return;
    const j = await r.json(),
      t =
        j &&
        typeof j.thumb === 'string' &&
        /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+={0,2}$/.test(j.thumb) &&
        j.thumb.length <= 60000
          ? j.thumb
          : '';
    MAPS_UI.thumbs[id] = t;
    const keep = Object.entries(MAPS_UI.thumbs)
      .filter(([, v]) => v)
      .slice(-60);
    store.set('commThumbs', Object.fromEntries(keep));
    const el = document.querySelector(`#mapOther [data-cthumb="${CSS.escape(id)}"]`);
    if (el && t) el.style.backgroundImage = `url('${t}')`;
  } catch {
    /* the base map's picture stays */
  }
}
// a pilot's own map, added from a file, a backup or a community map
function myMapAdd(name, base, E, extra = {}) {
  const m = {
    id: 'my' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    name:
      String(name || '')
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, 40) || mapTitle(base) + ' remix',
    base,
    E: meClean(E),
    at: new Date().toISOString(),
    ...extra
  };
  m.E.map = base;
  MY_MAPS.push(m);
  store.set('myMaps', MY_MAPS);
  return m;
}
async function mapsCopy(base, id) {
  if (!lbBase()) return;
  flash('<b>COPYING THE MAP…</b>');
  try {
    const r = await fetch(`${lbBase()}/map?base=${encodeURIComponent(base)}&id=${encodeURIComponent(id)}`);
    if (!r.ok) throw 0;
    const j = await r.json();
    if (!j || j.base !== base || !S.MAPS[base]) throw 0;
    const thumb = typeof j.thumb === 'string' && j.thumb.length <= 60000 && /^data:image\//.test(j.thumb) ? j.thumb : undefined;
    const m = myMapAdd(`${String(j.name || 'Map').slice(0, 32)} copy`, base, j, {
      thumb,
      from: { by: String(j.by || '').slice(0, 24), id }
    });
    flash(`<b>${esc(m.name.toUpperCase())}</b><small>in My maps: fly it or change it in the Map Editor</small>`);
    MAPS_UI.tab = 'mine';
    store.set('mapsTab', 'mine');
    mapsRender();
  } catch {
    flash('<b>COULD NOT COPY THAT MAP</b><small>try again in a moment</small>', 'warn');
  }
}
async function mapsHide(base, id) {
  const key = store.get('ownerKey', '');
  if (!key || !lbBase() || !confirm('Take this map off the community list for every pilot? (The file stays; it can be brought back.)'))
    return;
  try {
    const r = await fetch(lbBase().replace(/\/+$/, '') + '/mapmod', {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ key, base, id, op: 'hide' })
    });
    flash(
      r.ok ? '<b>HIDDEN</b><small>off the community list</small>' : `<b>NOT HIDDEN</b><small>${esc((await r.text()).slice(0, 80))}</small>`,
      r.ok ? '' : 'warn'
    );
    if (r.ok) mapsCommLoad(true);
  } catch {
    flash('<b>NOT HIDDEN</b><small>the drop-off could not be reached</small>', 'warn');
  }
}
function mapsBackup() {
  const out = {
    format: 'pro-whooper-mymaps/1',
    at: new Date().toISOString(),
    maps: MY_MAPS.map(m => ({ name: m.name, base: m.base, at: m.at, shared: m.shared, thumb: m.thumb, E: m.E }))
  };
  saveFile(`my-maps-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out));
}
async function mapsRestore(file) {
  let j;
  try {
    j = JSON.parse(await file.text());
  } catch {
    flash('<b>NOT A MAPS FILE</b>', 'warn');
    return;
  }
  const list =
    j && j.format === 'pro-whooper-mymaps/1' && Array.isArray(j.maps)
      ? j.maps
      : j && j.format === 'pro-whooper-mapedit/1'
        ? [{ name: j.name, base: j.map, E: j }]
        : [];
  let n = 0;
  for (const x of list.slice(0, 200)) {
    if (!x || !S.MAPS[x.base]) continue;
    if (MY_MAPS.some(m => m.name === x.name && m.base === x.base && m.at === x.at)) continue; // already here
    const thumb = typeof x.thumb === 'string' && x.thumb.length <= 60000 && /^data:image\//.test(x.thumb) ? x.thumb : undefined;
    myMapAdd(x.name, x.base, x.E, { thumb, ...(x.at ? { at: String(x.at).slice(0, 40) } : {}) });
    n++;
  }
  flash(n ? `<b>${n} MAP${n > 1 ? 'S' : ''} ADDED</b><small>in My maps</small>` : '<b>NOTHING NEW IN THAT FILE</b>', n ? '' : 'near');
  mapsRender();
}
// a small picture of the map as it is in the editor (the camera over the whole map, a little to the south), kept with the map
function meXSnapshot(m) {
  if (!m || mode !== 'mapedit' || !world.bounds) return;
  try {
    const B = world.bounds,
      cx = (B.x[0] + B.x[1]) / 2,
      cz = (B.z[0] + B.z[1]) / 2,
      size = Math.max(B.x[1] - B.x[0], B.z[1] - B.z[0]),
      cam = new THREE.PerspectiveCamera(40, innerWidth / innerHeight, 0.5, 2000);
    cam.position.set(cx, size * 0.62, cz + size * 0.62);
    cam.lookAt(cx, 0, cz);
    const hide = [MG.grp, HV && HV.grp, HV && HV.hgrp, ME.box].filter(Boolean),
      was = hide.map(o => o.visible);
    hide.forEach(o => (o.visible = false));
    if (droneMesh) droneMesh.visible = false;
    renderer.render(scene, cam);
    const W = 320,
      H = 180,
      cv = Object.assign(document.createElement('canvas'), { width: W, height: H }),
      src = renderer.domElement,
      s = Math.max(W / src.width, H / src.height);
    cv.getContext('2d').drawImage(src, (W - src.width * s) / 2, (H - src.height * s) / 2, src.width * s, src.height * s);
    hide.forEach((o, i) => (o.visible = was[i]));
    if (droneMesh) droneMesh.visible = true;
    let t = cv.toDataURL('image/webp', 0.72);
    if (!/^data:image\/webp/.test(t) || t.length > 60000) t = cv.toDataURL('image/jpeg', 0.7);
    if (t.length <= 60000) {
      m.thumb = t;
      store.set('myMaps', MY_MAPS);
    }
  } catch {
    /* no picture this time */
  }
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-mtab]');
  if (t) {
    MAPS_UI.tab = t.dataset.mtab;
    store.set('mapsTab', MAPS_UI.tab);
    mapsRender();
    return;
  }
  const b = e.target.closest('#mapOther [data-mm]');
  if (!b) return;
  const k = b.dataset.mm,
    m = b.dataset.mid && MY_MAPS.find(x => x.id === b.dataset.mid);
  if (k === 'new') {
    show(null);
    openMapEditor();
  }
  if (k === 'edit' && m) {
    if (MY_MAP && MY_MAP.id === m.id) {
      show(null);
      openMapEditor();
    } else {
      store.set('map', m.base);
      store.set('myMap', m.id);
      store.set('commMap', null);
      store.set('meOpenPending', true);
      mapGoLoad(m.name);
    }
  }
  if (k === 'rename' && m) {
    const n = prompt('Name of your map:', m.name);
    if (n && n.trim()) {
      m.name = n
        .replace(/[\u0000-\u001f<>]/g, '')
        .trim()
        .slice(0, 40);
      store.set('myMaps', MY_MAPS);
      mapsRender();
    }
  }
  if (k === 'share' && m) meShareMap(m);
  if (k === 'code' && m) {
    try {
      await navigator.clipboard.writeText(await meCodeOf(m.E, m.name, m.base));
      flash('<b>MAP CODE COPIED</b><small>paste it anywhere; Map Editor → Paste map code loads it</small>');
    } catch {
      flash('<b>COULD NOT COPY</b><small>use Download instead</small>', 'warn');
    }
  }
  if (k === 'file' && m)
    saveFile(
      `${(m.name || 'map').replace(/[^A-Za-z0-9_-]+/g, '-').slice(0, 40)}.json`,
      JSON.stringify({ ...m.E, format: 'pro-whooper-mapedit/1', map: m.base, name: m.name }, null, 1)
    );
  if (k === 'backup') mapsBackup();
  if (k === 'restore') {
    let f = $('#mapRestoreFile');
    if (!f) {
      f = Object.assign(document.createElement('input'), {
        type: 'file',
        id: 'mapRestoreFile',
        accept: '.json,application/json',
        className: 'hide'
      });
      document.body.appendChild(f);
      f.addEventListener('change', () => {
        if (f.files[0]) mapsRestore(f.files[0]);
        f.value = '';
      });
    }
    f.click();
  }
  if (k === 'refresh') mapsCommLoad(true);
  if (k === 'copy') mapsCopy(b.dataset.cbase, b.dataset.cid);
  if (k === 'hide') mapsHide(b.dataset.cbase, b.dataset.cid);
});
addEventListener('input', e => {
  if (e.target.id === 'mapQ') {
    MAPS_UI.q = e.target.value;
    const p = e.target.selectionStart;
    $('#mapOther').innerHTML = mapsCommHtml();
    const q = $('#mapQ');
    q.focus();
    q.setSelectionRange(p, p);
    mapsThumbWatch();
  }
});
addEventListener('change', e => {
  if (e.target.id === 'mapBase') {
    MAPS_UI.base = e.target.value;
    $('#mapOther').innerHTML = mapsCommHtml();
    mapsThumbWatch();
  }
});
// "Edit" on a map that needed a reload: open the editor once the game is up
{
  const t0 = Date.now(),
    iv = setInterval(() => {
      if (!store.get('meOpenPending', false) || Date.now() - t0 > 20000) return clearInterval(iv);
      if (mode === 'menu' && world && world.objs && $('#mainMenu') && !$('#mainMenu').classList.contains('hide')) {
        store.set('meOpenPending', false);
        clearInterval(iv);
        if (MY_MAP) openMapEditor();
      }
    }, 400);
}
window.__pw = window.__pw || {};
window.__pw.maps = {
  world: () => world,
  UI: MAPS_UI,
  render: mapsRender,
  add: myMapAdd,
  backup: mapsBackup,
  restore: mapsRestore,
  snap: meXSnapshot,
  mine: () => MY_MAPS
};
// ---- Pick a base before editing (owner, 2026-12-02: "when you choose to edit a map, you should be forced to select a base"): the Maps
// screen's ✎ Map Editor and My maps' "New map" open this picker instead of the editor on whatever map is loaded. A base starts a new map of
// the pilot's own on it (another map than the one loaded reloads into it first: store 'meNewPending' { name }); the pilot's own maps can
// be opened from here too. The pause menu's "Back to Map Editor" (after a test flight) still goes straight back.
function meBasePick() {
  const old = $('#meBaseModal');
  if (old) old.remove();
  const thumbs = window.PW_MAPTHUMBS || {},
    ids = Object.keys(S.MAPS).filter(k => S.MAPS[k].blank || !S.MAPS[k].hidden || k === MAP_ID || (S.MAPS[k].owner && ghMenus()));
  ids.sort((a, b) => !!S.MAPS[b].blank - !!S.MAPS[a].blank); // the Empty Lot first: start from nothing
  const cards = ids
    .map(
      k =>
        `<button class="mbCard" data-mbbase="${esc(k)}"><span class="mbPic${S.MAPS[k].blank ? ' mbBlank' : ''}" style="background-image:url('${thumbs[k] || ''}')"></span><b>${esc(lbMapTitle(k))}</b>${k === MAP_ID ? '<small>loaded now</small>' : '<small>reloads into it</small>'}</button>`
    )
    .join('');
  const mine = MY_MAPS.length
    ? `<h4>…or keep editing one of your maps</h4><div class="mbMine">${MY_MAPS.slice()
        .reverse()
        .map(m => `<button data-mbmine="${esc(m.id)}">${esc(m.name)} <small>on ${esc(lbMapTitle(m.base))}</small></button>`)
        .join('')}</div>`
    : '';
  document.body.insertAdjacentHTML(
    'beforeend',
    `<div id="meBaseModal"><div class="mbPanel"><div class="mbHead"><h3>NEW MAP: PICK A BASE</h3><button data-mbclose title="Close (Esc)">✕</button></div>
    <p class="note">Every map you make is built on one of the official maps, or on the Empty Lot to start from nothing. The base stays as it is; your changes go in a copy of your own.</p>
    <label class="mbName">Name <input id="mbName" maxlength="40" placeholder="(the base's name + remix)"></label>
    <div class="mbGrid">${cards}</div>${mine}</div></div>`
  );
}
function meBaseGo(base) {
  const name = (($('#mbName') || {}).value || '').trim() || lbMapTitle(base) + ' remix';
  $('#meBaseModal').remove();
  if (base === MAP_ID && !MY_MAP && !COMM_MAP) {
    show(null);
    openMapEditor();
    meNewMap(name);
    return;
  }
  store.set('map', base);
  store.set('myMap', null);
  store.set('commMap', null);
  store.set('meNewPending', { name });
  mapGoLoad(lbMapTitle(base));
}
document.addEventListener(
  'click',
  e => {
    const ed = e.target.closest('[data-act="mapedit"]');
    if (ed && !ghMenus()) {
      e.stopImmediatePropagation();
      return;
    }
    if (ed && mode !== 'mapedit' && mode !== 'paused') {
      // the Maps screen's button: pick a base first (capture phase: before mapedit.js opens the editor)
      e.stopImmediatePropagation();
      meBasePick();
      return;
    }
    const nw = e.target.closest('#mapOther [data-mm="new"]');
    if (nw && !ghMenus()) {
      e.stopImmediatePropagation();
      return;
    }
    if (nw) {
      e.stopImmediatePropagation();
      meBasePick();
      return;
    }
    if (!e.target.closest('#meBaseModal')) return;
    if (e.target.closest('[data-mbclose]') || e.target.id === 'meBaseModal') return $('#meBaseModal').remove();
    const b = e.target.closest('[data-mbbase]');
    if (b) return meBaseGo(b.dataset.mbbase);
    const m = e.target.closest('[data-mbmine]');
    if (m) {
      const my = MY_MAPS.find(x => x.id === m.dataset.mbmine);
      $('#meBaseModal').remove();
      if (!my) return;
      if (MY_MAP && MY_MAP.id === my.id) {
        show(null);
        openMapEditor();
      } else {
        store.set('map', my.base);
        store.set('myMap', my.id);
        store.set('commMap', null);
        store.set('meOpenPending', true);
        mapGoLoad(my.name);
      }
    }
  },
  true
);
addEventListener('keydown', e => {
  if (e.key === 'Escape' && $('#meBaseModal')) $('#meBaseModal').remove();
});
// a new map that needed a reload into its base: open the editor and make the map once the game is up
{
  const t0 = Date.now(),
    iv = setInterval(() => {
      const P = store.get('meNewPending', null);
      if (!P || Date.now() - t0 > 20000) return clearInterval(iv);
      if (mode === 'menu' && world && world.objs && $('#mainMenu') && !$('#mainMenu').classList.contains('hide')) {
        store.set('meNewPending', null);
        clearInterval(iv);
        show(null);
        openMapEditor();
        meNewMap(P.name);
      }
    }, 400);
}
