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
  const V = MAP_ID,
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
    : `<div class="hbNum none">No session yet</div>`;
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
  const V = MAP_ID,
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
  if (ev) {
    let place = '';
    if (BD.data && me.name) {
      const L = S.eventStandings(ev, bdCards()),
        i = L.findIndex(x => homeIsMe(x.c, me));
      place = i >= 0 ? ` · you're <b>#${i + 1}</b>` : L.length ? ` · ${esc(L[0].c.n)} leads` : ' · nobody yet';
    }
    evLine = `<div class="ev">🏁 <b>${esc(ev.name)}</b>${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''}${place} · ${bdEventLeft(ev)}</div>`;
  } else evLine = '<div class="ev" style="visibility:hidden"></div>';
  return `${head}${rows}<div class="hbdF">${evLine}<button data-act="board">All leaderboards ▸</button></div>`;
}
function homeRender() {
  try {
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
  if (!lbBase() || HOME.busy || (!force && Date.now() - HOME.at < 30000)) return;
  HOME.busy = true;
  HOME.at = Date.now();
  try {
    await Promise.all([lbLoad(lbToday()), bdLoad()]);
  } catch {}
  HOME.busy = false;
  if (!$('#mainMenu').classList.contains('hide')) homeRender();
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
