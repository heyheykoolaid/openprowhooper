// ============================================================ The main menu's home panel (bob, 2026-12-12: "the main screen is becoming
// cluttered … a lot of open space next to the logo … make leaderboards better on the main screen … people seeing their high score on
// the main screen would be a good thing to keep people coming back"). Beside the logo: your best 2:00 Session on the map you are on
// (from this browser's run log and your posted board cards), your place today / this week / all time, your best anywhere, the pilot
// to pass next, your pinned badges and a line of your last ten sessions. Under it: the map's board (Today / Week / Event / All time,
// the top five and your own row), this week's event in one line, and the news folded to one line. Board text is other people's:
// always escaped. Nothing here is sent anywhere; it reads what boards.js and mytricks.js already keep.
// This week's event board is shown first every time the game loads (bob, 2026-12-13); a tab picked later holds for that visit.
const HOME = { tab: 'event', at: 0, busy: false };
const HOME_TABS = [
  ['event', 'Event'],
  ['today', 'Today'],
  ['week', 'Week'],
  ['all', 'All time']
];
const homeMe = () => ({ id: telPilot(), name: pilotName() });
const homeIsMe = (c, me) => !!c && ((me.id && c.p === me.id) || (me.name && String(c.n).toLowerCase() === me.name.toLowerCase()));
const homeN = v => Number(v || 0).toLocaleString();
function homeAgo(t) {
  if (!t) return '';
  const d = new Date(t),
    now = new Date();
  if (d.toDateString() === now.toDateString()) return 'set today';
  if (new Date(now - 864e5).toDateString() === d.toDateString()) return 'set yesterday';
  if (now - d < 6 * 864e5) return 'set ' + d.toLocaleDateString([], { weekday: 'long' });
  return 'set ' + d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}
// your best 2:00 Session on map V: this browser's runs and your posted board runs, whichever is higher
function homeBestOn(V) {
  const me = homeMe();
  let b = null;
  for (const r of mtRuns()) if (r.k === 'session' && r.map === V && (!b || r.s > b.s)) b = { s: r.s, at: r.at };
  for (const c of bdCards())
    if (c.m === V && homeIsMe(c, me) && (!b || c.s > b.s)) b = { s: c.s, at: Date.parse(c.d + 'T12:00:00Z'), card: c };
  return b;
}
function homeBestAny() {
  const me = homeMe();
  let s = +store.get('best', 0) || 0;
  for (const r of mtRuns()) if (r.k === 'session') s = Math.max(s, r.s);
  for (const c of bdCards()) if (homeIsMe(c, me)) s = Math.max(s, c.s);
  return s;
}
// the last ten sessions as a small line, with how the last five did against the five before
function homeSpark() {
  const pts = mtRuns()
    .filter(r => r.k === 'session')
    .slice(-10)
    .map(r => r.s);
  if (pts.length < 2) return '';
  const W = 150,
    H = 36,
    top = Math.max(...pts, 1),
    x = i => 2 + (i * (W - 6)) / (pts.length - 1),
    y = v => H - 3 - (v / top) * (H - 8);
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  let trend = '';
  if (pts.length >= 6) {
    const a = mtAvg(pts.slice(-5)),
      p = mtAvg(pts.slice(-10, -5));
    if (p > 0) {
      const d = Math.round((100 * (a - p)) / p);
      trend = ` ${d >= 0 ? '↑' : '↓'} ${Math.abs(d)}%`;
    }
  }
  const L = pts.length - 1;
  return `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><polyline fill="none" stroke="#46d4f0" stroke-width="2" points="${line}"/><circle cx="${x(L).toFixed(1)}" cy="${y(pts[L]).toFixed(1)}" r="3" fill="#ffd34d"/></svg><div>last ${pts.length} sessions${trend}</div>`;
}
function homeHeroHtml() {
  const V = deskPreview ?? MAP_ID,
    me = homeMe(),
    title = lbMapTitle(V),
    b = homeBestOn(V),
    any = homeBestAny(),
    pins = typeof mtPinsPosted === 'function' ? mtPinsPosted() : [],
    side = `<div class="hbSide">${pins.length ? `<div class="hbPins" title="Your pinned badges (My profile)">${mtPinsHtml(pins, 's')}</div>` : ''}${homeSpark()}</div>`;
  const online = !!lbBase(),
    have = online && (BD.data || LB.runs);
  let ranks = '';
  if (have && me.name) {
    const chip = (k, label) => {
      const L = bdBest(V, bdPeriod(k)),
        i = L.findIndex(c => homeIsMe(c, me));
      if (k === 'all' && !BD.data) return '';
      return `<span>${label} ${i >= 0 ? `<b>#${i + 1}</b>${k === 'today' ? ` of ${L.length}` : ''}` : '<b>–</b>'}</span>`;
    };
    ranks = chip('today', 'today') + (BD.data ? chip('week', 'this week') + chip('all', 'all time') : '');
  }
  if (any > 0) ranks += `<span>best ever <b>${homeN(any)}</b></span>`;
  // the pilot to pass next on today's board
  let rival = '';
  if (have && me.name) {
    const L = bdBest(V, bdPeriod('today')),
      i = L.findIndex(c => homeIsMe(c, me)),
      mine = i >= 0 ? L[i].s : 0,
      beat = '<button data-act="session" title="Fly a 2:00 Session on this map">Beat it ▸</button>';
    if (i > 0) {
      const up = L[i - 1],
        pct = Math.max(4, Math.min(100, Math.round((100 * mine) / Math.max(1, up.s))));
      rival = `<div class="hbRival"><span>Next up today: <b>${bdName(up.n)}</b>, ${homeN(up.s - mine + 1)} more to pass</span><div class="bar"><i style="width:${pct}%"></i></div>${beat}</div>`;
    } else if (i === 0)
      rival = `<div class="hbRival"><span>You're on top of today's board${L.length > 1 ? `, ${homeN(L[0].s - L[1].s)} ahead of <b>${esc(L[1].n)}</b>` : ''}.</span>${beat.replace('Beat it', 'Go again')}</div>`;
    else if (L.length) {
      const last = L[Math.min(L.length, 5) - 1];
      rival = `<div class="hbRival"><span>Not on today's board yet: <b>${homeN(last.s)}</b> gets you into the top ${Math.min(L.length, 5)}. Post a session from its results.</span>${beat.replace('Beat it', 'Fly')}</div>`;
    } else
      rival = `<div class="hbRival"><span>Nobody has posted on ${esc(title)} today. Yours could be first.</span>${beat.replace('Beat it', 'Fly')}</div>`;
  } else if (!me.name) rival = `<div class="hbRival"><span>Pick a pilot name (Settings → Options) to get on the boards.</span></div>`;
  const num = b
    ? `<div class="hbNum">${homeN(b.s)}<small>${esc(homeAgo(b.at))}</small></div>`
    : `<div class="hbNum none">No runs here yet</div>`;
  return `${side}<div class="hbK">YOUR BEST · ${esc(title.toUpperCase())}</div>${num}${ranks ? `<div class="hbRank">${ranks}</div>` : ''}${rival}`;
}
function homeLeft(t) {
  const left = Math.max(0, t - Date.now()),
    d = Math.floor(left / 864e5),
    h = Math.floor((left % 864e5) / 36e5),
    m = Math.floor((left % 36e5) / 6e4);
  return d ? `${d}d ${h}h` : `${h}h ${m}m`;
}
function homeBoardHtml() {
  const V = deskPreview ?? MAP_ID,
    me = homeMe(),
    title = lbMapTitle(V),
    tab = HOME.tab,
    ev = bdEventNow();
  const tabs = `<div class="hbdTabs">${HOME_TABS.map(([k, t]) => `<button data-hometab="${k}" class="${tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const midnight = Date.parse(lbToday() + 'T00:00:00Z') + 864e5;
  const sub = {
    today: `${esc(title)} · resets in ${homeLeft(midnight)}`,
    week: `${esc(title)} · since Monday`,
    event: ev ? `${esc(ev.name)}${ev.map ? ' · ' + esc(lbMapTitle(ev.map)) : ''} · ${bdEventLeft(ev)}` : 'no event this week',
    all: esc(title)
  }[tab];
  const head = `<div class="hbdH"><h3>${{ today: "Today's board", week: "This week's board", event: "This week's event", all: 'All-time board' }[tab]}</h3><small>${sub}</small>${tabs}</div>`;
  let rows = '';
  const row = (c, i, val, sub2) =>
    `<div class="hbdRow g${i + 1}${homeIsMe(c, me) ? ' me' : ''}" data-hometo="${tab}" title="Open the leaderboards"><span class="p">${i + 1}</span><span class="n">${badgeHtml(c.n)}${bdName(c.n)}${homeIsMe(c, me) ? ' <small>· you</small>' : ''}${c.bg && c.bg.length ? `<span class="mtPinRow">${mtPinsHtml(c.bg, 's')}</span>` : ''}</span><span class="c">${bdChips(c)}</span><span class="s">${val}${sub2 ? `<small>${sub2}</small>` : ''}</span><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></div>`;
  const list = (L, val, sub2) => {
    const i = L.findIndex(c => homeIsMe(c, me));
    let out = L.slice(0, 5)
      .map((c, k) => row(c, k, val(L[k]), sub2 && sub2(L[k])))
      .join('');
    if (i >= 5) out += (i > 5 ? '<div class="hbdGap">⋮</div>' : '') + row(L[i], i, val(L[i]), sub2 && sub2(L[i]));
    return out;
  };
  if (!lbBase()) rows = `<p class="hbdEmpty">The boards need the online version of the game.</p>`;
  else if (tab === 'event') {
    if (!ev) rows = `<p class="hbdEmpty">No event this week.</p>`;
    else if (!BD.data) rows = `<p class="hbdEmpty">${esc(BD.msg || 'Loading…')}</p>`;
    else {
      const L = S.eventStandings(ev, bdCards()).map(x => Object.assign({}, x.c, { _v: x.v }));
      rows = L.length
        ? list(
            L,
            c => bdEventVal(ev, c._v),
            c => (ev.id !== 'map' && ev.id !== 'clean' ? homeN(c.s) + ' pts' : lbMapTitle(c.m) !== title ? lbMapTitle(c.m) : '')
          )
        : `<p class="hbdEmpty">Nobody has entered yet. Fly a 2:00 Session${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''} and post it from the results screen.</p>`;
    }
  } else if (tab !== 'today' && !BD.data) rows = `<p class="hbdEmpty">${esc(BD.msg || 'Loading…')}</p>`;
  else if (tab === 'today' && !LB.runs && !BD.data) rows = `<p class="hbdEmpty">${esc(LB.msg || 'Loading…')}</p>`;
  else {
    const L = bdBest(V, bdPeriod(tab));
    rows = L.length
      ? list(
          L,
          c => homeN(c.s),
          c => (tab === 'today' ? '' : c.d.slice(5))
        )
      : `<p class="hbdEmpty">No runs posted on ${esc(title)} ${tab === 'today' ? 'today' : tab === 'week' ? 'this week' : 'yet'}. Fly a 2:00 Session and post it from the results screen.</p>`;
  }
  // this week's event, one line, with your place in it
  let evLine = '';
  if (ev && tab !== 'event') {
    let place = '';
    if (BD.data && me.name) {
      const L = S.eventStandings(ev, bdCards()),
        i = L.findIndex(x => homeIsMe(x.c, me));
      place = i >= 0 ? ` · you're <b>#${i + 1}</b>` : L.length ? ` · ${esc(L[0].c.n)} leads` : ' · nobody yet';
    }
    evLine = `<div class="ev">🏁 <b>${esc(ev.name)}</b>${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''}${place} · ${bdEventLeft(ev)}</div>`;
  } else evLine = '<div class="ev" style="visibility:hidden"></div>';
  return `${head}${tab === 'event' && ev && BD.data ? bdSpotlight(ev) : ''}${rows}<div class="hbdF">${evLine}<button data-hometo="${tab}">All leaderboards</button></div>`;
}
function homeRender() {
  try {
    pilotDeskRender();
    const h = $('#homeBest');
    if (h) h.innerHTML = homeHeroHtml();
    const b = $('#homeBoard');
    if (b) b.innerHTML = homeBoardHtml();
    const t = $('#homeTotw');
    if (t) t.textContent = 'Tricks of the Week: ' + totwNow().tricks.join(' · ');
  } catch (e) {
    console.warn('home', e);
  }
}
// read the boards again when the menu shows (at most every 30 s), then draw
async function homeRefresh(force) {
  homeRender();
  trCheck();
  if (!lbBase() || HOME.busy || (!force && Date.now() - HOME.at < 30000)) return;
  HOME.busy = true;
  HOME.at = Date.now();
  try {
    await Promise.all([lbLoad(lbToday()), bdLoad()]);
  } catch {}
  HOME.busy = false;
  if (!$('#mainMenu').classList.contains('hide')) {
    homeRender();
    trCheck();
  }
}
setTimeout(() => homeRefresh(true), 1500);
setInterval(() => {
  if (!document.hidden && !$('#mainMenu').classList.contains('hide')) homeRefresh();
}, 60000);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-hometab]');
  if (t) {
    HOME.tab = t.dataset.hometab;
    store.set('homeTab', HOME.tab);
    homeRender();
    return;
  }
  const n = e.target.closest('[data-homenews]');
  if (n) {
    const el = $('#menuNews');
    el.classList.toggle('open');
    n.textContent = el.classList.contains('open') ? 'less ▴' : 'more ▾';
    return;
  }
  const r = e.target.closest('[data-hometo]');
  if (r && !e.target.closest('[data-lbplay]')) {
    BD.tab = r.dataset.hometo;
    store.set('lbTab', BD.tab);
    lbOpen('menu');
  }
});

// Opening angles from tools/map_thumbs.py, with the Clappy construction site in view.
const DESK_VIEWS = {
  'school': { 'p': [22, 16, 40], 'l': [-4, 2, 2] },
  'clappy': { 'p': [-9, 8, 13], 'l': [2.2, 3.2, -6] },
  'warehouse': { 'p': [-27, 9, 17], 'l': [6, 3, -6] },
  'tcwarehouse': { 'p': [-3, 3.4, -15.5], 'l': [5, 1.8, -32] },
  'tcreal': { 'p': [6.6, 3.2, -1.3], 'l': [-9.9, 1.4, -18.5] },
  'playground': { 'p': [14, 9, 16], 'l': [-6, 1.5, -2] },
  'moose': { 'p': [-41, 3.6, 8.8], 'l': [-34.6, 0.2, -4] },
  'haunt': { 'p': [38, 13, 46], 'l': [42, 4, 12] },
  'house': { 'p': [34, 9, 8.5], 'l': [7, 3.6, 27] },
  'ship': { 'p': [-52, 17, -34], 'l': [4, 9, 2] },
  'murderdome': { 'p': [6, 4.2, 42], 'l': [-4, 3.6, 6] },
  'mainframe': { 'p': [30, 30, 64], 'l': [0, 22, -10] },
  'slackvegan': { 'p': [-34, 9, 15], 'l': [20, 9, 8] },
  'edge': { 'p': [46, 30, 58], 'l': [-1, 5, -14] },
  'impossible': { 'p': [7, 8.6, 11], 'l': [-2, 13, -12] }
};
// null means the actual loaded world (including a local or community edit).
// Browsing never persists a map, builds geometry, or touches the current flight.
let deskPreview = null;
function deskMaps() {
  const maps = menuMaps();
  if (MY_MAP || COMM_MAP) maps.unshift({ id: null, title: world.title });
  return maps;
}
function deskStep(step) {
  const maps = deskMaps(),
    here = deskPreview ?? (MY_MAP || COMM_MAP ? null : MAP_ID);
  const next = maps[(maps.findIndex(m => m.id === here) + step + maps.length) % maps.length].id;
  deskPreview = next === MAP_ID && !MY_MAP && !COMM_MAP ? null : next;
  pilotDeskRender();
}
function deskLaunch(map, action) {
  if (!menuMaps().some(m => m.id === map)) return;
  if (map === MAP_ID && !MY_MAP && !COMM_MAP) {
    deskPreview = null;
    startFly(action === 'session');
    return;
  }
  // Reuse the normal map reload. Only this tab can consume this one-shot request.
  try {
    sessionStorage.setItem('pw.deskLaunch', JSON.stringify({ map, action, time: Date.now() }));
  } catch {
    /* storage blocked: the ordinary map loader still works */
  }
  loadOfficialMap(map);
}
function resumeDeskLaunch() {
  let request;
  try {
    const raw = sessionStorage.getItem('pw.deskLaunch');
    sessionStorage.removeItem('pw.deskLaunch');
    request = JSON.parse(raw);
  } catch {
    return;
  }
  if (
    !request ||
    request.map !== MAP_ID ||
    MY_MAP ||
    COMM_MAP ||
    !['session', 'free'].includes(request.action) ||
    !(Date.now() - request.time < 60000) ||
    performance.getEntriesByType('navigation')[0]?.type !== 'reload'
  )
    return;
  if (
    mode !== 'menu' ||
    $('#mainMenu').classList.contains('hide') ||
    !$('#pilotModal').classList.contains('hide') ||
    (!pilotName() && !anonOn())
  )
    return;
  $('#desk [data-act="' + request.action + '"]').click();
  // A reload can suspend Web Audio until the next real gesture.
  if (actx?.state === 'suspended') {
    const unlock = () => {
      actx.resume().catch(() => {});
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }
}

function pilotDeskRender() {
  const maps = deskMaps();
  if (deskPreview !== null && !maps.some(m => m.id === deskPreview)) deskPreview = null;
  const V = deskPreview ?? MAP_ID,
    custom = deskPreview === null && (MY_MAP || COMM_MAP),
    title = deskPreview === null ? world.title : lbMapTitle(V),
    i = maps.findIndex(m => m.id === (custom ? null : V));
  const scene = $('#scene'),
    pic = window.PW_MAPTHUMBS?.[V];
  const still = deskPreview !== null || !!((S.MAPS[V]?.stillPreview || S.MAPS[V]?.privatePreview) && pic && !custom);
  scene.style.backgroundImage = still && pic ? 'url("' + pic + '")' : '';
  scene.classList.toggle('preview', still);
  $('#desk .fly small').textContent = deskPreview === null ? 'Chase a new best' : 'Load & fly';
  const name = pilotName(),
    best = homeBestOn(V),
    ev = bdEventNow(),
    me = homeMe();
  const pad = n => String(n).padStart(2, '0');
  $('#serial').textContent = pad(i + 1) + ' / ' + pad(maps.length);
  $('#type').textContent = custom ? (MY_MAP ? 'My map' : 'Community map') : V === 'clappy' ? 'City playground' : 'Official map';
  $('#menuMap').textContent = title;
  $('#name').classList.toggle('long', title.length > 11);
  $('#name').classList.toggle('extra', title.length > 22);
  $('#tagline').textContent = best ? (custom ? 'Base map best ' : 'Map best ') + homeN(best.s) + ' pts' : 'Set your first score';
  $('#mtBtn .id b').textContent = name || 'Guest pilot';
  $('#build').textContent = (S.PARTS.frames[spec.frame]?.name || spec.frame).replace(/ frame$/i, '') + ' · ' + tune.camTilt + '°';
  for (const [id, key] of [
    ['mascot', !custom && V === 'clappy' ? 'clappy' : ''],
    ['deskArt', name.toLowerCase() === 'heyheykoolaid' ? 'heyhey' : 'clappy']
  ]) {
    const img = $('#' + id);
    img.hidden = !ART[key];
    if (ART[key] && img.src !== ART[key].src) img.src = ART[key].src;
  }
  const poster = $('#desk .poster');
  poster.hidden = !ev;
  if (ev) {
    $('#deskLeft').textContent = bdEventLeft(ev);
    const title = ev.map ? lbMapTitle(ev.map) : ev.name;
    $('#desk .art span').textContent = title;
    $('#desk .art i').textContent = ev.map ? 'Map of the week' : 'All maps';
    poster.classList.toggle('long', title.length > 11);
    const pic = window.PW_MAPTHUMBS?.[ev.map || V];
    if (pic) poster.style.setProperty('--poster', 'url("' + pic + '")');
  }
  const ranks = $('#deskRanks');
  const entries = ev && BD.data ? S.eventStandings(ev, bdCards()) : [];
  const mine = entries.findIndex(x => homeIsMe(x.c, me));
  ranks.innerHTML =
    entries
      .slice(0, 3)
      .map((entry, k) => {
        const n = k === 2 && mine > 2 ? mine : k,
          { c, v } = entries[n];
        return (
          '<div class="rank' +
          (mine === n ? ' you' : '') +
          '"><span>' +
          pad(n + 1) +
          '</span><span>' +
          esc(c.n) +
          '</span><span>' +
          esc(String(bdEventVal(ev, v))) +
          '</span></div>'
        );
      })
      .join('') ||
    (!lbBase() ? 'Online standings unavailable' : !ev ? 'No event scheduled' : !BD.data ? esc(BD.msg || 'Loading…') : 'No entries yet');
  deskInputRender();
  $('#deskWarning').classList.toggle('hide', !GPU_SOFT);
  flightDeck?.home();
}
$('#desk').addEventListener('click', e => {
  const step = e.target.closest('[data-step]');
  if (e.target.closest('button')) pilotDeskCue(step ? 215 : 315);
  if (e.target.closest('#deskWarning')) $('#deskInfo').open = true;
  if (step) {
    deskStep(Number(step.dataset.step));
  }
});
document.addEventListener('keydown', e => {
  if (
    mode !== 'menu' ||
    e.defaultPrevented ||
    e.repeat ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    $('#mainMenu').classList.contains('hide') ||
    document.querySelector('#music.open, #pilotModal:not(.hide), #fbModal:not(.hide), #procModal:not(.hide), dialog[open]')
  )
    return;
  if (e.target !== document.body && !e.target.closest('#mainMenu')) return;
  if (e.target.closest('input,textarea,select,[contenteditable]')) return;
  if ($('#desk').classList.contains('hide')) {
    if (e.key === 'Escape') $('#mainMenu .menuSub:not(.hide) [data-act="settingsBack"]')?.click();
    return;
  }
  if (e.key === 'Escape' && deskPreview !== null) {
    deskPreview = null;
    pilotDeskRender();
    return;
  }
  const selector =
    e.key === 'ArrowLeft'
      ? '[data-step="-1"]'
      : e.key === 'ArrowRight'
        ? '[data-step="1"]'
        : e.code === 'KeyF'
          ? '[data-act="free"]'
          : e.key === 'Enter' && (e.target === document.body || e.target.closest('[data-step]'))
            ? '[data-act="session"]'
            : null;
  if (selector) {
    e.preventDefault();
    $('#desk ' + selector).click();
  }
});

// Short menu cue through the existing effects bus. Respect the pilot's reward volume.
function pilotDeskCue(hz) {
  if (!rewardLevel) return;
  initAudio();
  if (!actx || !SND.rewards) return;
  const t = actx.currentTime;
  for (const [freq, level, type] of [
    [hz, 0.22, 'triangle'],
    [hz * 1.49, 0.06, 'sawtooth'],
    [110, 0.3, 'sine']
  ]) {
    const voice = actx.createOscillator(),
      gain = actx.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(freq, t);
    voice.frequency.exponentialRampToValueAtTime(freq * 0.56, t + 0.075);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    voice.connect(gain).connect(SND.rewards);
    voice.start(t);
    voice.stop(t + 0.075);
  }
}

// A swipe browses the same maps as the arrows. Leave scrolling and taps to the browser.
{
  const zone = $('#location');
  let start;
  zone.addEventListener(
    'touchstart',
    e => {
      start = e.touches.length === 1 && !e.target.closest('button') ? e.touches[0] : null;
    },
    { passive: true }
  );
  zone.addEventListener(
    'touchend',
    e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) deskStep(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );
}
