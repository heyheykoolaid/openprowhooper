// ============================================================ boot
/*MOOSE_WINTER*/
(async function boot() {
  try {
    await Promise.all(['80px "Sedgwick Ave Display"', '40px "Permanent Marker"', '30px "Bungee"'].map(f => document.fonts.load(f)));
  } catch {}
  await loadArt();
  detector.camTilt = tune.camTilt;
  makeTextures();
  mats();
  buildScene();
  mapLookApply();
  if (world.id === 'moose') await mooseWinter.mount();
  buildDroneMesh();
  resize();
  homeRender(); // the main menu's "your best" card (menuhome.js; it replaced the old best score line)
  $('#vol').value = store.get('vol', 0.25);
  updateMenuDevice();
  setInterval(updateMenuDevice, 2000);
  $('#loading').classList.add('hide');
  show('#mainMenu');
  if (!garageAfterMap()) resumeDeskLaunch();
  requestAnimationFrame(frame);
})();
window.__pw = {
  drone,
  detector,
  perf: PERF,
  get frameShown() {
    return { show: showFrame, visible: droneMesh.visible, cam: camMode, mode };
  },
  me: {
    get sel() {
      return [...ME.sel];
    },
    get E() {
      return ME.E;
    },
    giz: (m, ax) => {
      const c = (m === 'move' ? MG.move : m === 'rotate' ? MG.rot : MG.scl).children.find(o => !ax || o.userData.giz.axis === ax);
      if (!c || !MG.grp.visible) return null;
      MG.grp.updateMatrixWorld(true);
      const b = new THREE.Box3().setFromObject(c),
        p = ax ? b.max.clone().add(b.min).multiplyScalar(0.5) : b.getCenter(new THREE.Vector3());
      if (m === 'rotate') {
        p.copy(MG.grp.position).add(new THREE.Vector3(0.95 * MG.grp.scale.x, 0, 0));
      }
      const q = p.project(meCam),
        r = canvas.getBoundingClientRect();
      return [Math.round(((q.x + 1) / 2) * r.width + r.left), Math.round(((1 - q.y) / 2) * r.height + r.top)];
    }
  },
  mapcode: { of: E => meCodeOf(E), read: s => meCodeRead(s) },
  get score() {
    return score;
  },
  startFly,
  S,
  rec: rc => recordTrace(rc),
  ghost: (n, o) => startGhost(n, o),
  judge: t => startJudge(t),
  review: {
    payload: () => rvPayload(),
    get state() {
      return rv;
    }
  }
};
window.__pw.kwadMark = {
  get state() {
    return {
      sig: KM.sig,
      n: KM.parts.length,
      vis: !!(KM.grp && KM.grp.visible),
      shown: KM.parts.filter(m => m.visible).length,
      letters: KM.parts.filter(m => m.userData.letter && m.visible).length,
      obj: () => ['A', 'D'].map(L => score.kw[L] && score.kw[L].obj)
    };
  }
};

// ============================================================ music player (overlay on everything)
const music = (() => {
  // The music player, redesigned (bob, 2026-12-13: "make it work better / flow better / be friendlier"; the mockup he approved:
  // https://claude.ai/artifact/UbnZT7Nc6qUSkrh1qVk8Ue). Closed: a small bar (disc, song, artist · BPM · style, a thin progress
  // line, prev / play / next / heart); a click on the song opens it. Open: the song with a seekable bar, ＋ to a playlist, volume,
  // and four tabs that replace the old source dropdown and radio switch: Radio, Favorites, Playlists, My tracks. Radio and
  // Favorites share Style chips (several at once), Tempo chips (one) and the order (Shuffle / Slow → fast / Fast → slow); the
  // radio and the favorites queue play only what matches. Mini: a note and the BPM. Keys: M play / pause, N next, Shift+M heart.
  const el = new Audio();
  if (mapEffects && world.id === mapEffects.entry.id)
    mapEffects.audio(el, mCur, () => actx);
  el.preload = 'auto';
  const tracks = (window.PW_TRACKS || []).map(t => ({ ...t, builtin: true }));
  let started = false,
    wantPlay = store.get('musicOn', true);
  el.volume = store.get('musicVol', 0.25);
  const ui = $('#music');
  const SVG = d => `<svg class="mIc" viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const IC = {
    play: SVG('<path d="m7 4 12 8-12 8z"/>'),
    pause: SVG('<path d="M8 5v14M16 5v14"/>'),
    heart: SVG('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'),
    plus: SVG('<path d="M12 5v14M5 12h14"/>'),
    x: SVG('<path d="M6 6l12 12M18 6 6 18"/>'),
    note: SVG('<path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/>')
  };
  // byTe_me Radio, the game's default music: the Infinity Loops community's free-to-use collection, streamed straight from
  // archive.org (nothing is copied into the game). If it can't be reached the built-in track plays instead. Track names come
  // from the file names there: Artist__id__Title.mp3.
  const RADIO = {
    ids: ['infinityloops-free-to-use-music-1', 'infinityloops-free-to-use-music-2', 'infinityloops-free-to-use-music-3'],
    on: (() => {
      if (!store.get('radioIsDefault', false)) {
        store.set('radioIsDefault', true);
        store.set('radio', true);
      }
      return store.get('radio', true);
    })(),
    cur: null,
    list: null,
    loading: false,
    hist: [],
    fails: 0
  };
  const hesc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const tidy = x =>
    x
      .replace(/byTe_me/gi, 'byTe\u0001me')
      .replace(/_+/g, ' ')
      .replace(/\u0001/g, '_')
      .replace(/\s+/g, ' ')
      .trim();
  function radioNote(t) {
    const n = $('#mNote');
    if (n) n.textContent = t || '';
  }

  // What plays (`store 'musicSrc'`): 'radio', 'fav' (the favorites that match the chips), 'pl:<n>' (a playlist in order) or
  // 'mine' (the built-in track and the pilot's own files). Favorites and playlists are kept in this browser only (`store
  // 'musicFav'`, `'musicLists'`), each song as { title, artist, src }; songs from the pilot's own files are never kept (their
  // address dies on reload). The open tab: `store 'musicTab'`.
  const MQ = {
    src: store.get('musicSrc', 'radio'),
    i: 0,
    hist: [],
    find: '',
    tab: store.get('musicTab', 'radio'),
    pl: -1,
    add: null,
    addNew: false,
    newPl: false,
    more: false,
    delAsk: 0,
    cur: null
  };
  if (!['radio', 'fav', 'lists', 'mine'].includes(MQ.tab)) MQ.tab = 'radio';
  // BPM and style (bob, 2026-12-13): archive.org carries neither, so tools/musicinfo.js measured each track's tempo from a 40 s
  // slice and read a style from its title (window.PW_MUSIC: { g: [genre names], t: { key: [bpm, genre index] } }, key = the
  // file's long number, else its name). Tracks it does not know have no BPM and the style "Other".
  const MINFO = window.PW_MUSIC && window.PW_MUSIC.t ? window.PW_MUSIC : { g: [], t: {} };
  function mInfo(name) {
    const m = /__(\d{10,})__/.exec(name),
      r = MINFO.t[m ? m[1] : name];
    return r ? { bpm: r[0] || 0, genre: MINFO.g[r[1]] || 'Other' } : { bpm: 0, genre: 'Other' };
  }
  function fileOf(src) {
    try {
      return decodeURIComponent(String(src).split('/').pop()).replace(/\.mp3$/i, '');
    } catch (e) {
      return '';
    }
  }
  const withInfo = t => (!t || t.genre !== undefined || !/archive\.org/.test(t.src) ? t : { ...t, ...mInfo(fileOf(t.src)) });
  // tempo chips (one at a time; a second tap clears it) and the order; `store 'musicBpm'`, `'musicGenres'` (several styles),
  // `'musicSort'` shuffle | bpm | bpmd. The old single `'musicGenre'` and the title / genre orders are read once.
  const M_BANDS = {
    slow: ['Chill', 'under 100', 0, 100],
    mid: ['Cruise', '100–129', 100, 130],
    fast: ['Fast', '130–159', 130, 160],
    hyper: ['Hyper', '160+', 160, 999]
  };
  const M_ORDER = { shuffle: 'Shuffle', bpm: 'Slow → fast', bpmd: 'Fast → slow' };
  const MF = {
    sort: M_ORDER[store.get('musicSort', 'shuffle')] ? store.get('musicSort', 'shuffle') : 'shuffle',
    genres: (() => {
      const g = store.get('musicGenres', null);
      if (Array.isArray(g)) return g.filter(x => typeof x === 'string').slice(0, 30);
      const old = store.get('musicGenre', '');
      return old ? [old] : [];
    })(),
    bpm: M_BANDS[store.get('musicBpm', '')] ? store.get('musicBpm', '') : ''
  };
  const mFiltered = () => MF.genres.length || MF.bpm || MF.sort !== 'shuffle';
  const mPicked = () => MF.genres.length || MF.bpm;
  function mMatch(list) {
    const b = M_BANDS[MF.bpm];
    let out = list.filter(t => (!MF.genres.length || MF.genres.includes(t.genre)) && (!b || (t.bpm >= b[2] && t.bpm < b[3])));
    const by = {
      bpm: (a, c) => (a.bpm || 999) - (c.bpm || 999) || a.title.localeCompare(c.title),
      bpmd: (a, c) => c.bpm - a.bpm || a.title.localeCompare(c.title)
    }[MF.sort];
    if (by) out = out.slice().sort(by);
    return out;
  }
  const mSearch = list => {
    const words = MQ.find.toLowerCase().split(/\s+/).filter(Boolean);
    return words.length ? list.filter(t => words.every(w => (t.title + ' ' + (t.artist || '')).toLowerCase().includes(w))) : list;
  };
  const mFavs = () => store.get('musicFav', []);
  const mLists = () => store.get('musicLists', []);
  const mKeep = t => t && t.src && !/^blob:/.test(t.src);
  const mPick = t => ({ title: String(t.title || '').slice(0, 200), artist: String(t.artist || '').slice(0, 200), src: t.src });
  const isFav = t => !!t && mFavs().some(x => x.src === t.src);
  function mQueue(src = MQ.src) {
    if (src === 'mine') return tracks;
    if (src === 'fav') {
      const f = mFavs().map(withInfo),
        m = mMatch(f);
      return m.length ? m : f;
    }
    const m = /^pl:(\d+)$/.exec(src);
    return m ? (mLists()[+m[1]] || { tracks: [] }).tracks : null;
  }
  function mCur() {
    return RADIO.cur || (MQ.src !== 'radio' && MQ.cur) || null;
  }
  // after the favorites or the chips change, the song playing keeps its place in the queue
  function qSync(cur) {
    if (MQ.src === 'radio' || !cur) return;
    const k = (mQueue() || []).findIndex(x => x.src === cur.src);
    MQ.i = k >= 0 ? k : -1;
  }
  function favToggle(t) {
    if (!mKeep(t)) return;
    const cur = mCur(),
      f = mFavs(),
      k = f.findIndex(x => x.src === t.src);
    if (k >= 0) f.splice(k, 1);
    else f.push(mPick(t));
    store.set('musicFav', f.slice(-500));
    qSync(cur);
    mRender();
  }
  function setTrack(t) {
    $('#mTitle').textContent = t.title;
    $('#mArt').style.backgroundImage = t.art ? `url("${t.art}")` : '';
  }
  function qPlay(i, autoplay = true) {
    const q = mQueue();
    if (!q || !q.length) {
      mSrcSet('radio');
      return;
    }
    MQ.i = ((i % q.length) + q.length) % q.length;
    const t = q[MQ.i];
    MQ.cur = t;
    RADIO.cur = null;
    el.loop = q.length === 1;
    el.src = t.src;
    MQ.hist.push(t.src);
    if (MQ.hist.length > 50) MQ.hist.shift();
    setTrack(t);
    mRender();
    if (autoplay) play();
  }
  // next / previous in a queue: favorites shuffle when the order is Shuffle; back goes to what played before
  function qStep(dir, autoplay = true) {
    const q = mQueue() || [];
    if (!q.length) return mSrcSet('radio');
    if (dir < 0) {
      if (MQ.hist.length > 1) {
        MQ.hist.pop();
        const k = q.findIndex(x => x.src === MQ.hist[MQ.hist.length - 1]);
        MQ.hist.pop();
        if (k >= 0) return qPlay(k, autoplay);
      }
      return qPlay(MQ.i - 1, autoplay);
    }
    if (MQ.src === 'fav' && MF.sort === 'shuffle' && q.length > 2) {
      let k;
      do k = Math.floor(Math.random() * q.length);
      while (k === MQ.i);
      return qPlay(k, autoplay);
    }
    qPlay(MQ.i + 1, autoplay);
  }
  function mSrcSet(src, start) {
    const q = mQueue(src);
    if (src !== 'radio' && (!q || !q.length)) src = 'radio';
    MQ.src = src;
    store.set('musicSrc', src);
    if (src === 'radio') {
      if (start !== false) radioSet(true);
    } else {
      RADIO.on = false;
      store.set('radio', false);
      RADIO.cur = null;
      radioNote('');
      if (start !== false) {
        started = true;
        qPlay(0);
      }
    }
    mRender();
  }
  const fromName = () => {
    if (MQ.src === 'radio') return 'byTe_me Radio';
    if (MQ.src === 'fav') return 'Favorites';
    if (MQ.src === 'mine') return 'My tracks';
    const p = mLists()[+MQ.src.slice(3)];
    return p ? p.name : 'Playlist';
  };
  const bpmTxt = t => (t && t.bpm ? Math.round(t.bpm) : '');
  function metaHtml(t) {
    if (!t) return '';
    const i = withInfo(t),
      bits = [hesc(i.artist || '')];
    if (i.bpm) bits.push(`<b>${bpmTxt(i)} BPM</b>`);
    if (i.genre && i.genre !== 'Other') bits.push(hesc(i.genre));
    return bits.filter(Boolean).join(' · ');
  }
  const PL_COL = ['#46d4f0', '#ff4d2e', '#8f7cf0', '#d7f23a', '#ff5fae', '#ffb02e', '#5fd68a', '#f3ead8'];
  const plCol = k => PL_COL[k % PL_COL.length];
  const chip = (on, attr, html, title) =>
    `<button class="mChip${on ? ' on' : ''}" ${attr}${title ? ` title="${hesc(title)}"` : ''}>${html}</button>`;
  function mRow(t, on, n, extra) {
    const i = withInfo(t),
      sub = [hesc(i.artist || '')].concat(i.genre && i.genre !== 'Other' ? [hesc(i.genre)] : []).join(' · ');
    return `<li class="${on ? 'on' : ''}" data-src="${hesc(t.src)}"><span class="mN">${on ? '▶' : n}</span><span class="mT"><b>${hesc(
      t.title
    )}</b><small>${sub}</small></span><em class="mBpm">${bpmTxt(i)}</em>${
      mKeep(t)
        ? `<i data-mfav class="mHeart${isFav(t) ? ' is' : ''}" title="Favorite">${IC.heart}</i><i data-madd title="Add to a playlist">${IC.plus}</i>`
        : ''
    }${extra || ''}</li>`;
  }
  // a long list shows 200 rows round the song playing
  function rowsAround(list, cur, rowFn) {
    const k = cur ? list.findIndex(t => t.src === cur.src) : -1,
      from = Math.max(0, Math.min(k - 20, list.length - 200));
    return list.slice(from, from + 200).map((t, j) => rowFn(t, from + j));
  }
  // the bar and the panel's top: song, artist · BPM · style, heart, mini button
  function renderNow() {
    const cur = mCur(),
      fb = $('#mFav');
    if (!cur && MQ.src === 'radio') {
      $('#mArtist').innerHTML = RADIO.on ? 'Infinity Loops · press play' : '';
    } else $('#mArtist').innerHTML = metaHtml(cur);
    $('#mFrom').textContent = 'NOW PLAYING · ' + fromName().toUpperCase();
    fb.classList.toggle('is', isFav(cur));
    fb.disabled = !mKeep(cur);
    $('#mAdd').disabled = !mKeep(cur);
    $('#mMiniBtn').innerHTML = IC.note;
  }
  function renderTabs() {
    const n = {
      radio: RADIO.list ? RADIO.list.length.toLocaleString() : '',
      fav: mFavs().length,
      lists: mLists().length,
      mine: tracks.filter(t => !t.builtin).length
    };
    const L = { radio: 'Radio', fav: 'Favorites', lists: 'Playlists', mine: 'My tracks' };
    $('#mTabs').innerHTML = Object.keys(L)
      .map(k => `<button role="tab" data-mtab="${k}" class="${MQ.tab === k ? 'on' : ''}">${L[k]} <span>${n[k]}</span></button>`)
      .join('');
    ui.dataset.tab = MQ.tab;
  }
  // Style, Tempo and Play: one set for Radio and Favorites
  function renderChips(base) {
    const cnt = {};
    for (const t of base) cnt[t.genre] = (cnt[t.genre] || 0) + 1;
    let names = Object.keys(cnt).sort((a, b) => (a === 'Other') - (b === 'Other') || cnt[b] - cnt[a] || a.localeCompare(b));
    if (!base.length) names = [...new Set((MINFO.g || []).concat(['Other']))];
    const top = 8,
      shown = MQ.more ? names : names.slice(0, top);
    for (const g of MF.genres) if (!shown.includes(g)) shown.push(g);
    $('#mStyle').innerHTML =
      shown.map(g => chip(MF.genres.includes(g), `data-mgenre="${hesc(g)}"`, `${hesc(g)} <span>${cnt[g] || 0}</span>`)).join('') +
      (names.length > top ? chip(false, 'data-mmore', MQ.more ? 'Fewer' : 'More…') : '');
    $('#mTempo').innerHTML = Object.entries(M_BANDS)
      .map(([k, b]) => chip(MF.bpm === k, `data-mbpm="${k}"`, `<b>${b[0]}</b><small>${b[1]}</small>`, `${b[1]} BPM`))
      .join('');
    $('#mOrder').innerHTML = Object.entries(M_ORDER)
      .map(([k, l]) => `<button data-msort="${k}" class="${MF.sort === k ? 'on' : ''}">${l}</button>`)
      .join('');
  }
  function renderList() {
    const list = $('#mList'),
      cur = mCur(),
      tab = MQ.tab;
    let cnt = '';
    if (tab === 'radio') {
      const all = RADIO.list || [];
      renderChips(all);
      if (!all.length) {
        list.innerHTML = `<li class="mNone">${RADIO.loading ? 'Tuning in to the radio…' : 'Press play to tune in.'}</li>`;
      } else {
        const pool = mMatch(all),
          hits = mSearch(pool);
        cnt =
          `<b>${pool.length.toLocaleString()}</b> song${pool.length === 1 ? '' : 's'}` +
          (mPicked() ? ' · the radio plays only these' : '') +
          (MQ.find ? ` · ${hits.length} found` : '');
        list.innerHTML = hits.length
          ? rowsAround(hits, cur, (t, k) => mRow(t, RADIO.on && cur && cur.src === t.src, k + 1)).join('')
          : `<li class="mNone">${MQ.find ? 'No song matches the search.' : 'No song matches these chips.'}</li>`;
      }
    } else if (tab === 'fav') {
      const favs = mFavs().map(withInfo);
      renderChips(favs);
      const pool = mMatch(favs),
        hits = mSearch(pool);
      cnt = favs.length
        ? `<b>${pool.length}</b> of ${favs.length} favorite${favs.length === 1 ? '' : 's'}` + (MQ.find ? ` · ${hits.length} found` : '')
        : '';
      list.innerHTML = !favs.length
        ? `<li class="mNone">No favorites yet. Tap ${IC.heart} on any song, or press Shift+M while it plays.</li>`
        : hits.length
          ? hits.map((t, k) => mRow(t, MQ.src === 'fav' && cur && cur.src === t.src, k + 1)).join('')
          : '<li class="mNone">No favorite matches these chips.</li>';
    } else if (tab === 'lists') {
      const L = mLists(),
        p = L[MQ.pl];
      if (!p) {
        MQ.pl = -1;
        list.innerHTML =
          L.map(
            (q, k) =>
              `<li class="mCard" data-mopen="${k}"><span class="mSw" style="background:${plCol(k)}"></span><span class="mT"><b>${hesc(
                q.name
              )}</b><small>${q.tracks.length} song${q.tracks.length === 1 ? '' : 's'}${MQ.src === 'pl:' + k ? ' · playing' : ''}</small></span><button class="mGo" data-mplay="${k}" title="Play this playlist">${IC.play}</button></li>`
          ).join('') +
          (MQ.newPl
            ? `<li class="mNew"><input id="mPlName" maxlength="40" placeholder="Playlist name" autocomplete="off"><button data-m="plmake" class="mGo">Make it</button></li>`
            : `<li class="mNew"><button data-m="plnew" class="mDash">+ New playlist</button></li>`) +
          (L.length ? '' : '<li class="mNone">Make a playlist, then add songs to it with ＋ on any song.</li>');
      } else {
        const on = MQ.src === 'pl:' + MQ.pl;
        list.innerHTML =
          `<li class="mHead"><button data-m="plback" class="mLink">◂ All playlists</button><span class="mSw" style="background:${plCol(
            MQ.pl
          )}"></span><b>${hesc(p.name)}</b><button class="mGo" data-mplay="${MQ.pl}" title="Play this playlist">${IC.play}</button><button data-m="pldel" class="mLink mDel">${
            MQ.delAsk && performance.now() - MQ.delAsk < 3000 ? 'Sure? Click again' : 'Delete'
          }</button></li>` +
          (p.tracks.length
            ? p.tracks
                .map((t, k) =>
                  mRow(t, on && k === MQ.i && !RADIO.on, k + 1, `<i data-mrm="${k}" title="Take it off this list">${IC.x}</i>`)
                )
                .join('')
            : '<li class="mNone">Empty. Add songs with ＋ on any song in Radio or Favorites.</li>');
      }
    } else {
      list.innerHTML =
        `<li class="mDrop"><b>Drop music files here</b><span>or</span><button data-m="add" class="mGo">Choose files…</button><small>They play only on this computer and last until you reload.</small></li>` +
        tracks.map((t, k) => mRow(t, MQ.src === 'mine' && k === MQ.i && !RADIO.on, k + 1)).join('');
    }
    $('#mCount').innerHTML =
      cnt + (mFiltered() && (tab === 'radio' || tab === 'fav') ? ` <button data-m="clear" class="mLink">Clear</button>` : '');
    const onRow = list.querySelector('li.on');
    if (onRow && cur && MQ.scrollTo !== tab + cur.src) {
      MQ.scrollTo = tab + cur.src;
      onRow.scrollIntoView({ block: 'nearest' });
    }
  }
  function renderPop() {
    const box = $('#mPop'),
      t = MQ.add;
    if (!t) {
      box.classList.add('hide');
      return;
    }
    const L = mLists();
    box.classList.remove('hide');
    box.innerHTML =
      `<div class="mPopT">Add <b>${hesc(t.title)}</b> to…<button data-m="popx" class="mX" title="Close">${IC.x}</button></div>` +
      L.map((p, k) => {
        const has = p.tracks.some(x => x.src === t.src);
        return `<button class="mPopRow${has ? ' has' : ''}" data-mpl="${k}"><span class="mSw" style="background:${plCol(k)}"></span><span class="mT">${hesc(
          p.name
        )}</span><span class="mC">${has ? '✓ in it' : p.tracks.length}</span></button>`;
      }).join('') +
      (MQ.addNew
        ? `<div class="mNew"><input id="mPopName" maxlength="40" placeholder="Playlist name" autocomplete="off"><button data-m="popmake" class="mGo">Make it</button></div>`
        : `<button data-m="popnew" class="mDash">+ New playlist with this song</button>`);
  }
  function mRender() {
    renderNow();
    if (!ui.classList.contains('open')) return;
    renderTabs();
    renderList();
    renderPop();
  }
  function plMake(name, t) {
    const L = mLists();
    L.push({ name: (name || '').trim().slice(0, 40) || `Playlist ${L.length + 1}`, tracks: mKeep(t) ? [mPick(t)] : [] });
    store.set('musicLists', L.slice(0, 50));
    return L.length - 1;
  }
  function plToggle(k, t) {
    if (!mKeep(t)) return;
    const L = mLists(),
      p = L[+k];
    if (!p) return;
    const j = p.tracks.findIndex(x => x.src === t.src);
    if (j >= 0) p.tracks.splice(j, 1);
    else p.tracks.push(mPick(t));
    p.tracks = p.tracks.slice(-500);
    store.set('musicLists', L);
    radioNote(j >= 0 ? `Taken off ${p.name}` : `Added to ${p.name}`);
    mRender();
  }
  // Pause can open the library even if the pilot keeps a tiny player in flight.
  let restoreMini = false;
  function openSet(o, tab) {
    if (tab) {
      MQ.tab = tab;
      store.set('musicTab', tab);
      if (tab === 'lists') MQ.pl = -1;
      MQ.add = null;
    }
    if (o && ui.classList.contains('mini')) {
      restoreMini = true;
      ui.classList.remove('mini');
    } else if (!o && restoreMini) {
      ui.classList.add('mini');
      restoreMini = false;
    }
    ui.classList.toggle('open', o);
    if (!o) MQ.add = null;
    if (o && !RADIO.list && !RADIO.loading && (MQ.tab === 'radio' || MQ.find)) radioList().then(mRender);
    mRender();
  }
  // the small player (owner, 2026-11-20): only a note and the BPM, up in the corner; remembered (`store 'musicMini'`)
  function miniSet(m) {
    ui.classList.toggle('mini', m);
    if (m) openSet(false);
    store.set('musicMini', m);
  }
  async function radioList() {
    if (RADIO.list) return RADIO.list;
    RADIO.loading = true;
    radioNote('Tuning in…');
    const got = await Promise.allSettled(
      RADIO.ids.map(async id => {
        const r = await fetch(`https://archive.org/metadata/${id}`);
        const j = await r.json();
        return (j.files || [])
          .filter(f => /\.mp3$/i.test(f.name) && !/\//.test(f.name))
          .map(f => {
            const base = f.name.replace(/\.mp3$/i, ''),
              parts = base.split('__');
            const k = parts.findIndex(x => /^\d{10,}$/.test(x)),
              art = k > 0 ? parts.slice(0, k).join(' ') : parts.length >= 2 ? parts[0] : '',
              ttl = k >= 0 ? parts.slice(k + 1).join(' ') : parts[parts.length - 1]; // Artist__<id>__Title
            return {
              title: tidy(ttl) || tidy(base),
              artist: tidy(art).replace(/ +_/g, ' ').replace(/_ +/g, ' ') || 'Infinity Loops community',
              src: `https://archive.org/download/${id}/${encodeURIComponent(f.name)}`,
              radio: true,
              ...mInfo(f.name)
            };
          });
      })
    );
    const list = got.flatMap(g => (g.status === 'fulfilled' ? g.value : []));
    RADIO.loading = false;
    if (list.length) RADIO.list = list;
    radioNote(
      list.length
        ? 'Streamed from the Infinity Loops free-to-use collection on archive.org; rights remain with the artists.'
        : 'Could not reach archive.org from here.'
    );
    return list;
  }
  async function radioNext(back) {
    const list = await radioList();
    if (!RADIO.on) return;
    if (!list.length) {
      // for this visit only: the choice stays on
      RADIO.on = false;
      RADIO.cur = null;
      radioNote('Could not reach archive.org from here, so this is the built-in track. The radio will try again next time.');
      if (tracks.length) {
        MQ.src = 'mine';
        qPlay(0, wantPlay);
      }
      return;
    }
    let t;
    if (back && RADIO.hist.length > 1) {
      RADIO.hist.pop();
      t = RADIO.hist[RADIO.hist.length - 1];
    } else {
      const pool = mFiltered() ? mMatch(list) : list,
        k = RADIO.cur ? pool.findIndex(x => x.src === RADIO.cur.src) : -1;
      if (!pool.length) radioNote('No song matches the chips picked; playing from every song.');
      t = !pool.length
        ? list[Math.floor(Math.random() * list.length)]
        : MF.sort !== 'shuffle'
          ? pool[(k + 1) % pool.length]
          : pool[Math.floor(Math.random() * pool.length)];
      RADIO.hist.push(t);
      if (RADIO.hist.length > 50) RADIO.hist.shift();
    }
    radioPlay(t);
  }
  function radioPlay(t) {
    RADIO.cur = t;
    el.loop = false;
    el.src = t.src;
    setTrack(t);
    mRender();
    play();
  }
  function radioSet(on) {
    RADIO.on = on;
    store.set('radio', on);
    RADIO.fails = 0;
    if (on) {
      MQ.src = 'radio';
      store.set('musicSrc', 'radio');
      radioNext();
    } else {
      RADIO.cur = null;
      radioNote('');
    }
  }
  // until the first song is tuned in, the player says Radio
  function radioIdle() {
    RADIO.cur = null;
    el.removeAttribute('src');
    $('#mTitle').textContent = 'byTe_me Radio';
    $('#mArt').style.backgroundImage = '';
  }
  el.addEventListener('error', () => {
    if (!RADIO.on) return;
    if (++RADIO.fails > 4) {
      RADIO.on = false;
      RADIO.cur = null;
      RADIO.fails = 0;
      radioNote('The stream stopped responding; back to the built-in track for now.');
      if (tracks.length) {
        MQ.src = 'mine';
        qPlay(0, wantPlay);
      }
    } else radioNext();
  });
  el.addEventListener('playing', () => {
    RADIO.fails = 0;
  });
  // the pilot's own tracks and the built-in one
  function load(i, autoplay) {
    if (!tracks.length) return;
    RADIO.on = false;
    RADIO.cur = null;
    MQ.src = 'mine';
    store.set('musicSrc', 'mine');
    qPlay(i, autoplay);
  }
  function play() {
    wantPlay = true;
    store.set('musicOn', true);
    const p = el.play();
    if (p && p.catch)
      p.catch(() => {
        ui.classList.add('needsTap');
      });
    render();
  }
  function pause() {
    wantPlay = false;
    store.set('musicOn', false);
    el.pause();
    render();
  }
  function render() {
    $('#mPlay').innerHTML = el.paused ? IC.play : IC.pause;
    $('#mPlay').title = el.paused ? 'Play (M)' : 'Pause (M)';
    ui.classList.toggle('playing', !el.paused);
    $('#mVol').value = el.volume;
  }
  const mmss = s => (isFinite(s) ? `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}` : '0:00');
  function progress() {
    const f = el.duration ? el.currentTime / el.duration : 0;
    $('#mProg').style.width = f * 100 + '%';
    $('#mKnob').style.left = f * 100 + '%';
    $('#mT0').textContent = mmss(el.currentTime);
    $('#mT1').textContent = mmss(el.duration);
  }
  el.addEventListener('play', () => {
    ui.classList.remove('needsTap');
    render();
  });
  el.addEventListener('pause', render);
  el.addEventListener('ended', () => {
    if (RADIO.on) radioNext();
    else if (MQ.src !== 'radio') qStep(1);
  });
  el.addEventListener('timeupdate', progress);
  el.addEventListener('durationchange', progress);
  // seek: click or drag along the bar
  const bar = $('#mProgT');
  let seeking = false;
  const seekTo = e => {
    const r = bar.getBoundingClientRect();
    if (el.duration && r.width) el.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * el.duration;
    progress();
  };
  bar.addEventListener('pointerdown', e => {
    e.stopPropagation();
    seeking = true;
    bar.setPointerCapture(e.pointerId);
    seekTo(e);
  });
  bar.addEventListener('pointermove', e => seeking && seekTo(e));
  bar.addEventListener('pointerup', () => (seeking = false));
  // browsers block sound until the first click / key press — start then
  const kick = () => {
    if (!started) {
      started = true;
      if (MQ.src !== 'radio' && wantPlay) qPlay(Math.max(0, MQ.i));
      else if (RADIO.on && wantPlay) radioNext();
      else if (wantPlay) play();
    }
  };
  addEventListener('pointerdown', kick, { capture: true });
  addEventListener('keydown', kick, { capture: true });
  const findT = src =>
    (RADIO.list || [])
      .concat(mFavs(), tracks, mQueue() || [], RADIO.cur ? [RADIO.cur] : [], ...mLists().map(p => p.tracks))
      .find(x => x.src === src);
  function togglePlay() {
    started = true;
    if (el.paused && MQ.src !== 'radio' && !el.getAttribute('src')) {
      wantPlay = true;
      qPlay(Math.max(0, MQ.i));
    } else if (el.paused && RADIO.on && !RADIO.cur) {
      wantPlay = true;
      store.set('musicOn', true);
      radioNext();
    } else if (el.paused && !RADIO.on && MQ.src === 'radio') radioSet(true);
    else el.paused ? play() : pause();
  }
  function step(dir) {
    started = true;
    if (dir < 0 && el.currentTime > 3) {
      el.currentTime = 0;
      return;
    }
    if (RADIO.on || MQ.src === 'radio') {
      if (!RADIO.on) return radioSet(true);
      radioNext(dir < 0);
    } else qStep(dir, !el.paused || wantPlay);
  }
  ui.addEventListener('click', e => {
    const T = e.target;
    const tab = T.closest('[data-mtab]');
    if (tab) {
      e.stopPropagation();
      openSet(true, tab.dataset.mtab);
      return;
    }
    const g = T.closest('[data-mgenre]');
    if (g) {
      e.stopPropagation();
      const cur = mCur(),
        v = g.dataset.mgenre;
      MF.genres = MF.genres.includes(v) ? MF.genres.filter(x => x !== v) : MF.genres.concat(v);
      store.set('musicGenres', MF.genres);
      qSync(cur);
      mRender();
      return;
    }
    const bp = T.closest('[data-mbpm]');
    if (bp) {
      e.stopPropagation();
      const cur = mCur();
      MF.bpm = MF.bpm === bp.dataset.mbpm ? '' : bp.dataset.mbpm;
      store.set('musicBpm', MF.bpm);
      qSync(cur);
      mRender();
      return;
    }
    const so = T.closest('[data-msort]');
    if (so) {
      e.stopPropagation();
      const cur = mCur();
      MF.sort = so.dataset.msort;
      store.set('musicSort', MF.sort);
      qSync(cur);
      mRender();
      return;
    }
    if (T.closest('[data-mmore]')) {
      e.stopPropagation();
      MQ.more = !MQ.more;
      mRender();
      return;
    }
    const pp = T.closest('[data-mplay]');
    if (pp) {
      e.stopPropagation();
      MQ.hist = [];
      mSrcSet('pl:' + pp.dataset.mplay);
      if (MQ.src === 'radio') radioNote('That playlist is empty: add songs with ＋ first.');
      return;
    }
    const op = T.closest('[data-mopen]');
    if (op) {
      e.stopPropagation();
      MQ.pl = +op.dataset.mopen;
      MQ.delAsk = 0;
      mRender();
      return;
    }
    const pl = T.closest('[data-mpl]');
    if (pl) {
      e.stopPropagation();
      plToggle(pl.dataset.mpl, MQ.add);
      return;
    }
    const row = T.closest('[data-src]'),
      fv = T.closest('[data-mfav]'),
      ad = T.closest('[data-madd]'),
      rm = T.closest('[data-mrm]');
    if (fv && row) {
      e.stopPropagation();
      favToggle(findT(row.dataset.src));
      return;
    }
    if (ad && row) {
      e.stopPropagation();
      MQ.add = findT(row.dataset.src);
      MQ.addNew = false;
      mRender();
      return;
    }
    if (rm) {
      e.stopPropagation();
      const k = +rm.dataset.mrm,
        L = mLists(),
        p = L[MQ.pl];
      if (p) {
        p.tracks.splice(k, 1);
        store.set('musicLists', L);
        if (MQ.src === 'pl:' + MQ.pl && MQ.i > k) MQ.i--;
      }
      mRender();
      return;
    }
    if (row && !T.closest('[data-m]')) {
      e.stopPropagation();
      started = true;
      const src = row.dataset.src;
      if (MQ.tab === 'radio') {
        const t = (RADIO.list || []).find(x => x.src === src);
        if (!t) return;
        MQ.src = 'radio';
        store.set('musicSrc', 'radio');
        RADIO.on = true;
        store.set('radio', true);
        RADIO.hist.push(t);
        radioPlay(t);
      } else {
        const want = MQ.tab === 'fav' ? 'fav' : MQ.tab === 'mine' ? 'mine' : 'pl:' + MQ.pl;
        if (want !== MQ.src) MQ.hist = [];
        RADIO.on = false;
        store.set('radio', false);
        MQ.src = want;
        store.set('musicSrc', want);
        const k = (mQueue() || []).findIndex(x => x.src === src);
        if (k >= 0) qPlay(k);
      }
      return;
    }
    const b = T.closest('[data-m]');
    if (!b) {
      if (ui.classList.contains('mini')) e.stopPropagation();
      return;
    }
    e.stopPropagation();
    const a = b.dataset.m;
    if (a === 'play') togglePlay();
    if (a === 'next') step(1);
    if (a === 'prev') step(-1);
    if (a === 'fav') favToggle(mCur());
    if (a === 'addcur' && mKeep(mCur())) {
      MQ.add = MQ.add ? null : mCur();
      MQ.addNew = false;
      if (!ui.classList.contains('open')) openSet(true);
      else mRender();
    }
    if (a === 'popx') {
      MQ.add = null;
      mRender();
    }
    if (a === 'popnew') {
      MQ.addNew = true;
      mRender();
      $('#mPopName').focus();
    }
    if (a === 'popmake') {
      const k = plMake($('#mPopName').value, MQ.add);
      radioNote(`Made ${mLists()[k].name}`);
      MQ.add = null;
      MQ.addNew = false;
      mRender();
    }
    if (a === 'plnew') {
      MQ.newPl = true;
      mRender();
      $('#mPlName').focus();
    }
    if (a === 'plmake') {
      plMake($('#mPlName').value);
      MQ.newPl = false;
      mRender();
    }
    if (a === 'plback') {
      MQ.pl = -1;
      mRender();
    }
    if (a === 'pldel') {
      const L = mLists(),
        k = MQ.pl;
      if (L[k] && performance.now() - (MQ.delAsk || -1e9) > 3000) {
        MQ.delAsk = performance.now();
        mRender();
        setTimeout(mRender, 3100);
      } else if (L[k]) {
        MQ.delAsk = 0;
        L.splice(k, 1);
        store.set('musicLists', L);
        MQ.pl = -1;
        if (MQ.src === 'pl:' + k) mSrcSet('radio', !el.paused);
        else {
          const m = /^pl:(\d+)$/.exec(MQ.src);
          if (m && +m[1] > k) MQ.src = 'pl:' + (+m[1] - 1);
          store.set('musicSrc', MQ.src);
          mRender();
        }
      }
    }
    if (a === 'clear') {
      const cur = mCur();
      MF.genres = [];
      MF.bpm = '';
      MF.sort = 'shuffle';
      store.set('musicGenres', []);
      store.set('musicBpm', '');
      store.set('musicSort', 'shuffle');
      qSync(cur);
      mRender();
    }
    if (a === 'open') openSet(!ui.classList.contains('open'));
    if (a === 'close') openSet(false);
    if (a === 'mini') miniSet(true);
    if (a === 'unmini') miniSet(false);
    if (a === 'add') $('#mFile').click();
  });
  function addFiles(files) {
    files = [...files].filter(f => /^audio\//.test(f.type) || /\.(mp3|ogg|wav|m4a|flac|aac|opus)$/i.test(f.name));
    if (!files.length) return;
    const first = tracks.length;
    for (const f of files)
      tracks.push({ title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), artist: 'your music', src: URL.createObjectURL(f) });
    started = true;
    load(first, true);
  }
  $('#mVol').addEventListener('input', e => {
    el.volume = +e.target.value;
    store.set('musicVol', el.volume);
  });
  $('#mFile').addEventListener('change', e => {
    addFiles(e.target.files);
    e.target.value = '';
  });
  ui.addEventListener('dragover', e => {
    if (MQ.tab === 'mine' && ui.classList.contains('open')) {
      e.preventDefault();
      ui.classList.add('drag');
    }
  });
  ui.addEventListener('dragleave', () => ui.classList.remove('drag'));
  ui.addEventListener('drop', e => {
    ui.classList.remove('drag');
    if (MQ.tab !== 'mine' || !e.dataTransfer) return;
    e.preventDefault();
    addFiles(e.dataTransfer.files);
  });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'KeyM' && e.shiftKey) favToggle(mCur());
    else if (e.code === 'KeyM') togglePlay();
    if (e.code === 'KeyN' && !e.shiftKey) step(1);
  });
  // Close the library before Escape can resume the flight underneath it.
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' || !ui.classList.contains('open')) return;
    if (e.target.tagName === 'INPUT' && (e.target.id !== 'mFind' || e.target.value)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    openSet(false);
    if (document.body.classList.contains('pdPaused')) $('#pause [data-pd=library]').focus();
  }, true);
  // the panel's text boxes: typing never reaches the game
  $('#mFind').addEventListener('input', e => {
    MQ.find = e.target.value.trim();
    if (MQ.find && !RADIO.list && !RADIO.loading) radioList().then(mRender);
    mRender();
  });
  ui.addEventListener(
    'keydown',
    e => {
      if (e.target.tagName !== 'INPUT') return;
      e.stopPropagation();
      if (e.target.id === 'mFind' && e.key === 'Escape') {
        e.target.value = '';
        MQ.find = '';
        mRender();
      }
      if (e.target.id === 'mPlName' && e.key === 'Enter') ui.querySelector('[data-m=plmake]').click();
      if (e.target.id === 'mPopName' && e.key === 'Enter') ui.querySelector('[data-m=popmake]').click();
      if (e.key === 'Escape' && e.target.id !== 'mFind') {
        MQ.newPl = MQ.addNew = false;
        mRender();
      }
    },
    true
  );
  ui.classList.toggle('mini', store.get('musicMini', false));
  if (MQ.src !== 'radio' && !(mQueue() || []).length) MQ.src = 'radio';
  if (MQ.src !== 'radio') {
    RADIO.on = false;
    MQ.i = 0;
    MQ.cur = mQueue()[0];
    setTrack(MQ.cur);
  } else if (!RADIO.on) {
    RADIO.on = true;
    radioIdle();
  } else radioIdle();
  mRender();
  render();
  progress();
  return { el, play, pause, load, open: openSet, state: () => ({ MQ, MF, radio: RADIO.on, cur: mCur() }) };
})();

// ============================================================ trick debug panel (G)
function renderDebug() {
  const box = $('#trickDebug');
  if (box.classList.contains('hide')) return;
  const rows = (detector.debug || []).slice(-6).reverse();
  box.querySelector('.rows').innerHTML = rows.length
    ? rows
        .map(
          r => `<div class="dr"><b>${r.result.length ? r.result.join(', ') : r.near ? 'near miss' : 'no match'}</b>
    <div>rotations: <code>${r.toks || '—'}</code></div><div>obstacle passes: <code>${r.cross || 'none'}</code></div>${r.near ? `<div class="nm">${r.near}</div>` : ''}</div>`
        )
        .join('')
    : '<p class="note">Do a trick and its raw data shows here.</p>';
}
addEventListener('keydown', e => {
  if (e.code === 'KeyG' && mode !== 'menu' && !(e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) {
    $('#trickDebug').classList.toggle('hide');
    renderDebug();
  }
});
setInterval(renderDebug, 500);
document.addEventListener('click', async e => {
  if (e.target.id !== 'dbgCopy') return;
  const last = (detector.debug || []).slice(-1)[0];
  if (!last) return;
  const txt = JSON.stringify({ build: '0.1', craft: spec, ...last });
  const ta = $('#dbgText');
  ta.value = txt;
  ta.classList.remove('hide');
  ta.select();
  try {
    await navigator.clipboard.writeText(txt);
    e.target.textContent = 'Copied ✓';
  } catch {
    e.target.textContent = 'Select + copy the text below';
  }
  setTimeout(() => (e.target.textContent = 'Copy last trick data'), 2500);
});
