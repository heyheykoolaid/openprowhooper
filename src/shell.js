// ============================================================ boot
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
  buildDroneMesh();
  resize();
  homeRender(); // the main menu's "your best" card (menuhome.js; it replaced the old best score line)
  $('#vol').value = store.get('vol', 0.25);
  updateMenuDevice();
  setInterval(updateMenuDevice, 2000);
  $('#loading').classList.add('hide');
  show('#mainMenu');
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
  const el = new Audio();
  el.preload = 'auto';
  const tracks = (window.PW_TRACKS || []).map(t => ({ ...t }));
  let idx = 0,
    started = false,
    wantPlay = store.get('musicOn', true);
  el.volume = store.get('musicVol', 0.25);
  const ui = $('#music');
  // the small player (owner, 2026-11-20: "a way to further collapse the music player, it gets in the way"): only play and the
  // expand button, down in the corner; remembered
  function miniSet(m) {
    ui.classList.toggle('mini', m);
    ui.classList.remove('open');
    const b = $('#mMini');
    if (b) {
      b.textContent = m ? '♪' : '–';
      b.title = m ? 'Show the music player' : 'Shrink the player to a small button';
    }
  }
  miniSet(store.get('musicMini', false));
  // byTe_me Radio, the game's default music: the Infinity Loops community's free-to-use collection, streamed straight from
  // archive.org (nothing is copied into the game). If it can't be reached the built-in track plays instead. Track names come from the file names there: Artist__id__Title.mp3. Shuffled.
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
    /* the radio is THE default: an old 'off' from before it was the default is cleared once */ loading: false,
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
    const n = $('#mRadioNote');
    if (n) n.textContent = t;
    const b = $('#mRadio');
    if (b) b.textContent = `📻 byTe_me Radio: ${RADIO.on ? 'on' : 'off'}`;
  }

  // Favorites and playlists (owner, 2026-12-09): kept in this browser only (`store 'musicFav'`, `'musicLists'`), each track as
  // { title, artist, src } so a list plays without the radio's list loaded. Tracks added from the pilot's own files are left out
  // (their address dies on reload). `store 'musicSrc'`: 'radio' (shuffle), 'fav', or 'pl:<n>' plays that list in order.
  const MQ = { src: store.get('musicSrc', 'radio'), i: 0, find: '' };
  // BPM and genre (bob, 2026-12-13): archive.org carries neither, so tools/musicinfo.js measured each track's tempo from a 40 s
  // slice and read a style from its title (window.PW_MUSIC: { g: [genre names], t: { key: [bpm, genre index] } }, key = the
  // file's long number, else its name). Tracks it does not know have no BPM and genre "Other". `store 'musicSort'` shuffle |
  // bpm | bpmd | genre | title, `'musicGenre'` (a name or ''), `'musicBpm'` (a band key or ''): the radio plays only matching
  // tracks, in that order when sorted, and the list shows them.
  const MINFO = window.PW_MUSIC && window.PW_MUSIC.t ? window.PW_MUSIC : { g: [], t: {} };
  function mInfo(name) {
    const m = /__(\d{10,})__/.exec(name),
      r = MINFO.t[m ? m[1] : name];
    return r ? { bpm: r[0] || 0, genre: MINFO.g[r[1]] || 'Other' } : { bpm: 0, genre: 'Other' };
  }
  const M_BANDS = { slow: ['Under 100', 0, 100], mid: ['100-129', 100, 130], fast: ['130-159', 130, 160], hyper: ['160 and up', 160, 999] };
  const MF = { sort: store.get('musicSort', 'shuffle'), genre: store.get('musicGenre', ''), bpm: store.get('musicBpm', '') };
  const mFiltered = () => MF.genre || MF.bpm || MF.sort !== 'shuffle';
  function mMatch(list) {
    const b = M_BANDS[MF.bpm];
    let out = list.filter(t => (!MF.genre || t.genre === MF.genre) && (!b || (t.bpm >= b[1] && t.bpm < b[2])));
    const by = {
      bpm: (a, c) => (a.bpm || 999) - (c.bpm || 999) || a.title.localeCompare(c.title),
      bpmd: (a, c) => c.bpm - a.bpm || a.title.localeCompare(c.title),
      genre: (a, c) => a.genre.localeCompare(c.genre) || (a.bpm || 999) - (c.bpm || 999),
      title: (a, c) => a.title.localeCompare(c.title)
    }[MF.sort];
    if (by) out = out.slice().sort(by);
    return out;
  }
  function mFilterOpts() {
    const all = RADIO.list || [],
      n = g => all.filter(t => t.genre === g).length;
    const names = [...new Set((MINFO.g || []).concat(['Other']))].filter(g => !all.length || n(g) || g === MF.genre);
    const o = (v, t, on) => `<option value="${hesc(v)}"${on ? ' selected' : ''}>${hesc(t)}</option>`;
    $('#mGenre').innerHTML =
      o('', 'All genres', !MF.genre) + names.map(g => o(g, all.length ? `${g} (${n(g)})` : g, g === MF.genre)).join('');
    $('#mBpm').innerHTML =
      o('', 'Any BPM', !MF.bpm) +
      Object.entries(M_BANDS)
        .map(([k, b]) => o(k, `${b[0]} BPM`, k === MF.bpm))
        .join('');
    $('#mSort').value = MF.sort;
  }
  function mFilterSet(k, v) {
    MF[k] = v;
    store.set({ sort: 'musicSort', genre: 'musicGenre', bpm: 'musicBpm' }[k], v);
    if (!RADIO.list && !RADIO.loading) radioList().then(mRender);
    mRender();
  }
  const mFavs = () => store.get('musicFav', []);
  const mLists = () => store.get('musicLists', []);
  const mKeep = t => t && t.src && !/^blob:/.test(t.src);
  const mPick = t => ({ title: String(t.title || '').slice(0, 200), artist: String(t.artist || '').slice(0, 200), src: t.src });
  const isFav = t => !!t && mFavs().some(x => x.src === t.src);
  function favToggle(t) {
    if (!mKeep(t)) return;
    const f = mFavs(),
      k = f.findIndex(x => x.src === t.src);
    if (k >= 0) f.splice(k, 1);
    else f.push(mPick(t));
    store.set('musicFav', f.slice(-500));
    if (MQ.src === 'fav' && k >= 0 && MQ.i > k) MQ.i--;
    mRender();
  }
  function mQueue(src = MQ.src) {
    if (src === 'fav') return mFavs();
    const m = /^pl:(\d+)$/.exec(src);
    return m ? (mLists()[+m[1]] || { tracks: [] }).tracks : null;
  }
  function mCur() {
    return RADIO.cur || (MQ.src !== 'radio' && (mQueue() || [])[MQ.i]) || (!RADIO.on && tracks[idx]) || null;
  }
  function qPlay(i, autoplay = true) {
    const q = mQueue();
    if (!q || !q.length) {
      mSrcSet('radio');
      return;
    }
    MQ.i = (i + q.length) % q.length;
    const t = q[MQ.i];
    RADIO.cur = null;
    el.loop = q.length === 1;
    el.src = t.src;
    $('#mTitle').textContent = t.title;
    $('#mArtist').textContent = t.artist || '';
    $('#mArt').style.backgroundImage = '';
    mRender();
    if (autoplay) play();
    nowPlaying(t);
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
      RADIO.cur = null;
      radioNote('');
      if (start !== false) {
        started = true;
        qPlay(0);
      }
    }
    mRender();
  }
  function mSrcOpts() {
    const L = mLists();
    const opt = (v, t) => `<option value="${v}"${MQ.src === v ? ' selected' : ''}>${hesc(t)}</option>`;
    return (
      opt('radio', '📻 Radio (shuffle)') +
      opt('fav', `♥ Favorites (${mFavs().length})`) +
      L.map((p, k) => opt('pl:' + k, `${p.name} (${p.tracks.length})`)).join('')
    );
  }
  function mRow(t, on, extra) {
    const tag = t.radio ? `<em class="mTag">${t.bpm ? Math.round(t.bpm) + ' · ' : ''}${hesc(t.genre || 'Other')}</em>` : '';
    return `<li class="${on ? 'on' : ''}" data-src="${hesc(t.src)}"><b class="mT">${hesc(t.title)}<span>${hesc(t.artist || '')}</span></b>${tag}${
      mKeep(t) ? `<i data-mfav class="${isFav(t) ? 'is' : ''}" title="Favorite">♥</i>` : ''
    }${extra || ''}</li>`;
  }
  // the panel: where the music comes from, the list (the queue, or search results over the radio's tracks), the playlists
  function mRender() {
    const fb = $('#mFav'),
      cur = mCur();
    if (fb) {
      fb.classList.toggle('is', isFav(cur));
      fb.disabled = !mKeep(cur);
    }
    const sel = $('#mSrc');
    if (sel) sel.innerHTML = mSrcOpts();
    const L = mLists(),
      plSel = $('#mAddTo');
    if (plSel)
      plSel.innerHTML =
        '<option value="">+ Add to playlist…</option>' +
        L.map((p, k) => `<option value="${k}">${hesc(p.name)}</option>`).join('') +
        '<option value="new">New playlist…</option>';
    if (plSel) plSel.disabled = !mKeep(cur);
    const del = $('#mPlDel');
    if (del) del.classList.toggle('hide', !/^pl:/.test(MQ.src));
    if ($('#mGenre')) mFilterOpts();
    const list = $('#mList');
    if (!list) return;
    if (MQ.find) {
      const words = MQ.find.toLowerCase().split(/\s+/).filter(Boolean),
        all = RADIO.list || [];
      const hits = all.filter(t => words.every(w => (t.title + ' ' + t.artist).toLowerCase().includes(w))).slice(0, 40);
      list.innerHTML = all.length
        ? hits.map(t => mRow(t, cur && cur.src === t.src)).join('') || '<li class="mNone">No match</li>'
        : '<li class="mNone">Loading the radio…</li>';
      return;
    }
    const q = MQ.src !== 'radio' ? mQueue() : null;
    if (!q && mFiltered()) {
      const all = RADIO.list || [],
        hits = mMatch(all),
        k = cur ? hits.findIndex(t => t.src === cur.src) : -1,
        from = Math.max(0, Math.min(k - 20, hits.length - 200));
      list.innerHTML = all.length
        ? `<li class="mNone">${hits.length} song${hits.length === 1 ? '' : 's'}${hits.length > 200 ? `, ${from + 1}-${from + 200} shown` : ''}</li>` +
          hits
            .slice(from, from + 200)
            .map(t => mRow(t, cur && cur.src === t.src))
            .join('')
        : '<li class="mNone">Loading the radio…</li>';
      const on = list.querySelector('li.on');
      if (on && MQ.scrollTo !== cur.src) {
        MQ.scrollTo = cur.src;
        on.scrollIntoView({ block: 'nearest' });
      }
      return;
    }
    if (q)
      list.innerHTML = q.map((t, k) => mRow(t, k === MQ.i && !RADIO.on, `<i data-mrm="${k}" title="Take it off this list">✕</i>`)).join('');
    else if (RADIO.cur) list.innerHTML = mRow(RADIO.cur, true);
    else
      list.innerHTML = tracks
        .map(
          (x, k) =>
            `<li class="${!RADIO.on && k === idx ? 'on' : ''}" data-track="${k}">${hesc(x.title)}<span>${hesc(x.artist || '')}</span></li>`
        )
        .join('');
  }
  function mFindSet(v) {
    MQ.find = v.trim();
    if (MQ.find && !RADIO.list && !RADIO.loading) radioList().then(mRender);
    mRender();
  }
  function plAdd(k, t) {
    if (!mKeep(t)) return;
    const L = mLists();
    if (k === 'new') {
      const name = ($('#mPlName').value || '').trim().slice(0, 40) || `Playlist ${L.length + 1}`;
      L.push({ name, tracks: [] });
      k = L.length - 1;
      $('#mPlName').value = '';
      $('#mPlNew').classList.add('hide');
    }
    const p = L[+k];
    if (!p) return;
    if (!p.tracks.some(x => x.src === t.src)) p.tracks.push(mPick(t));
    p.tracks = p.tracks.slice(-500);
    store.set('musicLists', L.slice(0, 50));
    radioNote(`Added to ${p.name}`);
    mRender();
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
    return list;
  }
  async function radioNext(back) {
    const list = await radioList();
    if (!RADIO.on) return;
    if (!list.length) {
      RADIO.on = false;
      RADIO.cur = null;
      radioNote('Could not reach archive.org from here, so this is the built-in track. The radio will try again next time.');
      load(idx, wantPlay);
      return;
    } // for this visit only: the choice stays on
    let t;
    if (back && RADIO.hist.length > 1) {
      RADIO.hist.pop();
      t = RADIO.hist[RADIO.hist.length - 1];
    } else {
      const pool = mFiltered() ? mMatch(list) : list,
        k = RADIO.cur ? pool.findIndex(x => x.src === RADIO.cur.src) : -1;
      if (!pool.length) radioNote('No song matches the genre and BPM picked; playing from every song.');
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
    const list = RADIO.list || [];
    RADIO.cur = t;
    el.loop = false;
    el.src = t.src;
    $('#mTitle').textContent = t.title;
    $('#mArtist').textContent = t.artist;
    $('#mArt').style.backgroundImage = '';
    mRender();
    radioNote(
      `${list.length} tracks, shuffled. Streamed from the Infinity Loops free-to-use collection on archive.org; rights remain with the artists.`
    );
    play();
    nowPlaying(t);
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
      load(idx, wantPlay);
    }
  }
  // until the first track is tuned in, the player says Radio, not the built-in track's name
  function radioIdle() {
    RADIO.cur = null;
    el.removeAttribute('src');
    $('#mTitle').textContent = 'byTe_me Radio';
    $('#mArtist').textContent = 'Infinity Loops · press play';
    $('#mArt').style.backgroundImage = '';
    $('#mList').innerHTML =
      '<li class="on">byTe_me Radio<span>streams when you press play</span></li>' +
      tracks.map((x, k) => `<li data-track="${k}">${hesc(x.title)}<span>${hesc(x.artist || '')}</span></li>`).join('');
  }
  el.addEventListener('error', () => {
    if (!RADIO.on) return;
    if (++RADIO.fails > 4) {
      RADIO.on = false;
      RADIO.cur = null;
      RADIO.fails = 0;
      load(idx, wantPlay);
      radioNote('The stream stopped responding; back to the built-in track for now.');
    } else radioNext();
  });
  el.addEventListener('playing', () => {
    RADIO.fails = 0;
  });
  function load(i, autoplay) {
    if (!tracks.length) return;
    idx = (i + tracks.length) % tracks.length;
    const t = tracks[idx];
    el.src = t.src;
    el.loop = tracks.length === 1;
    $('#mTitle').textContent = t.title;
    $('#mArtist').textContent = t.artist || '';
    $('#mArt').style.backgroundImage = t.art ? `url("${t.art}")` : '';
    $('#mList').innerHTML = tracks
      .map((x, k) => `<li class="${k === idx ? 'on' : ''}" data-track="${k}">${hesc(x.title)}<span>${hesc(x.artist || '')}</span></li>`)
      .join('');
    if (MQ.src !== 'radio') {
      MQ.src = 'radio';
      store.set('musicSrc', 'radio');
    }
    mRender();
    if (autoplay) play();
    nowPlaying(t);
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
    $('#mPlay').textContent = el.paused ? '▶' : '❚❚';
    ui.classList.toggle('playing', !el.paused);
    $('#mVol').value = el.volume;
  }
  function nowPlaying(t) {
    if (ui.classList.contains('mini')) return;
    const n = $('#nowPlaying');
    n.innerHTML = `<small>NOW PLAYING</small><b>${hesc(t.title)}</b><span>${hesc(t.artist || '')}</span>`;
    /* remote / file-name text: always escaped */ n.classList.remove('show');
    void n.offsetWidth;
    n.classList.add('show');
  }
  el.addEventListener('play', () => {
    ui.classList.remove('needsTap');
    render();
  });
  el.addEventListener('pause', render);
  el.addEventListener('ended', () => {
    if (RADIO.on) radioNext();
    else if (MQ.src !== 'radio') qPlay(MQ.i + 1);
    else load(idx + 1, true);
  });
  el.addEventListener('timeupdate', () => {
    if (el.duration) $('#mProg').style.width = (el.currentTime / el.duration) * 100 + '%';
  });
  // browsers block sound until the first click / key press — start then
  const kick = () => {
    if (!started) {
      started = true;
      if (MQ.src !== 'radio' && wantPlay) qPlay(MQ.i);
      else if (RADIO.on && wantPlay) radioNext();
      else if (wantPlay) play();
    }
  };
  addEventListener('pointerdown', kick, { capture: true });
  addEventListener('keydown', kick, { capture: true });
  ui.addEventListener('click', e => {
    const fv = e.target.closest('[data-mfav]'),
      rm = e.target.closest('[data-mrm]'),
      row = e.target.closest('[data-src]');
    if (fv && row) {
      e.stopPropagation();
      const t = (RADIO.list || []).concat(mQueue() || [], mFavs(), RADIO.cur ? [RADIO.cur] : []).find(x => x.src === row.dataset.src);
      favToggle(t);
      return;
    }
    if (rm) {
      e.stopPropagation();
      const k = +rm.dataset.mrm;
      if (MQ.src === 'fav') {
        const f = mFavs();
        f.splice(k, 1);
        store.set('musicFav', f);
      } else {
        const L = mLists(),
          p = L[+MQ.src.slice(3)];
        if (p) p.tracks.splice(k, 1);
        store.set('musicLists', L);
      }
      if (MQ.i > k) MQ.i--;
      mRender();
      return;
    }
    if (row && !e.target.closest('[data-m]')) {
      e.stopPropagation();
      started = true;
      const q = mQueue(),
        k = q && !MQ.find ? q.findIndex(x => x.src === row.dataset.src) : -1;
      if (k >= 0) qPlay(k);
      else {
        const t = (RADIO.list || []).find(x => x.src === row.dataset.src);
        if (t) {
          if (MQ.src !== 'radio') {
            MQ.src = 'radio';
            store.set('musicSrc', 'radio');
          }
          RADIO.on = true;
          store.set('radio', true);
          RADIO.hist.push(t);
          radioPlay(t);
        }
      }
      return;
    }
    const b = e.target.closest('[data-m]');
    const tr = e.target.closest('[data-track]');
    if (tr) {
      if (RADIO.on) radioSet(false);
      load(+tr.dataset.track, true);
      return;
    }
    if (!b) return;
    e.stopPropagation();
    const a = b.dataset.m;
    if (a === 'play') {
      started = true;
      if (el.paused && MQ.src !== 'radio' && !el.getAttribute('src')) {
        wantPlay = true;
        qPlay(MQ.i);
      } else if (el.paused && RADIO.on && !RADIO.cur) {
        wantPlay = true;
        store.set('musicOn', true);
        radioNext();
      } else el.paused ? play() : pause();
    }
    if (a === 'radio') {
      started = true;
      radioSet(!RADIO.on);
      return;
    }
    if (RADIO.on && (a === 'next' || a === 'prev')) {
      if (a === 'prev' && el.currentTime > 3) el.currentTime = 0;
      else radioNext(a === 'prev');
      return;
    }
    if (MQ.src !== 'radio' && (a === 'next' || a === 'prev')) {
      if (a === 'prev' && el.currentTime > 3) el.currentTime = 0;
      else qPlay(MQ.i + (a === 'prev' ? -1 : 1), !el.paused || wantPlay);
      return;
    }
    if (a === 'next') load(idx + 1, !el.paused || wantPlay);
    if (a === 'prev') {
      if (el.currentTime > 3) el.currentTime = 0;
      else load(idx - 1, !el.paused || wantPlay);
    }
    if (a === 'fav') favToggle(mCur());
    if (a === 'pldel') {
      const k = +MQ.src.slice(3),
        L = mLists();
      if (L[k] && performance.now() - (MQ.delAsk || -1e9) > 3000) {
        MQ.delAsk = performance.now();
        b.textContent = `Delete "${L[k].name}"? Click again`;
        setTimeout(() => (b.textContent = 'Delete this playlist'), 3000);
      } else if (L[k]) {
        MQ.delAsk = 0;
        b.textContent = 'Delete this playlist';
        L.splice(k, 1);
        store.set('musicLists', L);
        mSrcSet('radio');
      }
    }
    if (a === 'list') ui.classList.toggle('open');
    if (a === 'mini') {
      const m = !ui.classList.contains('mini');
      miniSet(m);
      store.set('musicMini', m);
    }
    if (a === 'add') $('#mFile').click();
  });
  $('#mVol').addEventListener('input', e => {
    el.volume = +e.target.value;
    store.set('musicVol', el.volume);
  });
  $('#mFile').addEventListener('change', e => {
    const files = [...e.target.files];
    if (!files.length) return;
    const first = tracks.length;
    for (const f of files)
      tracks.push({ title: f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '), artist: 'your music', src: URL.createObjectURL(f) });
    if (tracks.length > 1) el.loop = false;
    load(first, true);
    e.target.value = '';
  });
  addEventListener('keydown', e => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'KeyM') {
      if (el.paused && MQ.src !== 'radio' && !el.getAttribute('src')) qPlay(MQ.i);
      else el.paused && RADIO.on && !RADIO.cur ? ((wantPlay = true), radioNext()) : el.paused ? play() : pause();
    }
    if (e.code === 'KeyN') {
      if (MQ.src !== 'radio') qPlay(MQ.i + 1);
      else if (RADIO.on) radioNext();
      else load(idx + 1, true);
    }
  });
  // the panel's own controls
  $('#mSrc').addEventListener('change', e => mSrcSet(e.target.value));
  for (const [id, k] of [
    ['#mSort', 'sort'],
    ['#mGenre', 'genre'],
    ['#mBpm', 'bpm']
  ])
    $(id).addEventListener('change', e => mFilterSet(k, e.target.value));
  $('#mFind').addEventListener('input', e => mFindSet(e.target.value));
  $('#mFind').addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.target.value = '';
      mFindSet('');
    }
    e.stopPropagation();
  });
  $('#mPlName').addEventListener('keydown', e => {
    if (e.key === 'Enter') plAdd('new', mCur());
    e.stopPropagation();
  });
  $('#mAddTo').addEventListener('change', e => {
    const v = e.target.value;
    e.target.value = '';
    if (v === 'new') {
      $('#mPlNew').classList.remove('hide');
      $('#mPlName').focus();
    } else if (v !== '') plAdd(v, mCur());
  });
  $('#mPlMake').addEventListener('click', e => {
    e.stopPropagation();
    plAdd('new', mCur());
  });
  if (MQ.src !== 'radio' && !(mQueue() || []).length) MQ.src = 'radio';
  if (MQ.src !== 'radio') {
    RADIO.on = false;
    const t = mQueue()[0];
    $('#mTitle').textContent = t.title;
    $('#mArtist').textContent = t.artist || '';
  } else if (RADIO.on) radioIdle();
  else load(0, false);
  mRender();
  render();
  radioNote('');
  return { el, play, pause, load };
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
