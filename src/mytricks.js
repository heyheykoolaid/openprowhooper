// My tricks (owner, 2026-12-09; docs/DESIGN-LOG.md): a pilot's own practice list of tricks from the Tricktionary, a badge per trick
// by clean landings the game called (Bronze 10, Silver 30, Gold 60, Hall of Fame 110, Legend 160, then every 50: `S.badgeTier`),
// three badges pinned beside the pilot's name on the leaderboards and board runs, and a dashboard of their own runs. Purely cosmetic:
// nothing here touches a score, a label weight or the detector. Everything stays in this browser (`store 'myTricks'`, `'runLog'`) but
// the three pins, which go out with a posted run (`totals.badges`). Counts: calls graded CLEAN in Free Fly and 2:00 Sessions on an
// official map (not racing, Train, Flight School, the warm-up, Judge the Bot, replays, a pilot's own or a community map).
const MT = {
  st: (() => {
    const v = store.get('myTricks', null);
    const o = v && typeof v === 'object' ? v : {};
    return {
      list: Array.isArray(o.list) ? o.list.filter(x => typeof x === 'string').slice(0, 60) : [],
      pins: Array.isArray(o.pins) ? o.pins.filter(x => typeof x === 'string').slice(0, 3) : [],
      c: o.c && typeof o.c === 'object' ? o.c : {}
    };
  })(),
  pick: '',
  sort: store.get('mtSort', 'next')
};
const MT_RUNS = 300; // runs kept for the dashboard (a few hundred bytes each)
const mtSave = () => store.set('myTricks', MT.st);
const mtBook = () => (window.TPW_TRICKS || []).filter(t => t.pts > 0).map(t => t.name.trim());
const mtMeta = n => (window.TPW_TRICKS || []).find(t => t.name.trim() === n) || null;
const mtWeek = () => {
  const d = new Date(),
    w = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - ((d.getUTCDay() + 6) % 7)));
  return w.toISOString().slice(0, 10); // the Monday (UTC) of this week, as the boards' week
};
function mtRec(n) {
  const c = MT.st.c[n];
  return c && typeof c === 'object' ? c : { n: 0, t: 0 };
}
const mtOn = n => MT.st.list.includes(n);
const mtTier = n => S.badgeTier(mtRec(n).n);
// the badge itself: a hexagon coloured by tier, the trick's initials inside
const MT_TIER_CLS = ['mtB0', 'mtB1', 'mtB2', 'mtB3', 'mtB4', 'mtB5'];
function mtInitials(n) {
  const w = String(n)
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (w.length === 1) return w[0].slice(0, 2).replace(/^(.)(.)$/, (m, a, b) => a.toUpperCase() + b.toLowerCase());
  return w
    .slice(0, 3)
    .map(x => (/^\d/.test(x) ? x : x[0].toUpperCase()))
    .join('')
    .slice(0, 3);
}
function mtBadge(n, i, lvl, size) {
  const tip = i ? `${n}: ${S.badgeLabel(i, lvl)} badge` : `${n}: no badge yet`;
  const pic = i && trBadge(n, i, lvl, size !== 'l');
  const plain = `<span class="mtB ${MT_TIER_CLS[i] || 'mtB0'}${size ? ' mtB' + size : ''}" title="${esc(tip)}">${esc(mtInitials(n))}${i === 5 && lvl > 1 ? `<i>${lvl}</i>` : ''}</span>`;
  if (!pic) return plain;
  const px = { s: 36, m: 54, l: 80 }[size] || 36;
  // Legend's level: written on the big picture, a number in the corner of a small one
  const level = i === 5 && lvl > 1 && size !== 'l' ? `<b class="mtLvl">${+lvl}</b>` : '';
  return `<span class="mtPic" role="img" aria-label="${esc(tip)}" title="${esc(tip)}" style="width:${px}px;height:${px}px">${trArt(pic, opwEnamel(i, n, true) || plain)}${level}</span>`;
}
// a badge that opens up close
function mtLook(n, t) {
  const a = t.i && trBadgeAward(n, t),
    b = mtBadge(n, t.i, t.lvl, 'm');
  if (!a) return b;
  const key = trKey(a.tro);
  TR.items.set(key, a);
  return `<button class="mtLook" data-trshow="${esc(key)}" title="${esc(n)}: look closer">${b}</button>`;
}
// three pinned badges, as posted and as drawn on the boards (other people's: cleaned again on the way in)
function mtPinsPosted() {
  return MT.st.pins
    .map(n => {
      const t = mtTier(n);
      return t.i ? [n, t.i, t.lvl] : null;
    })
    .filter(Boolean);
}
const mtPinsHtml = (v, size) =>
  S.badgeClean(v)
    .map(b => mtBadge(b[0], b[1], b[2], size || 's'))
    .join('');

// ---- counting -----------------------------------------------------------------------------------------------------------------
function mtCountOk() {
  try {
    if (mode !== 'fly' || race.on || coach.on || warm.on || train.on || noKeepRun()) return false;
    if (MY_MAP || COMM_MAP) return false; // official maps only
    return !!(S.MAPS[MAP_ID] && !S.MAPS[MAP_ID].owner);
  } catch (e) {
    return false;
  }
}
// every scored call goes through here (onTrick in play.js); only the game's CLEAN grade earns toward a badge
function mtCount(r) {
  if (!r || !r.name || !mtCountOk()) return;
  const n = S.canonTrick(String(r.name));
  if (!mtMeta(n)) return; // book tricks only (community challenge tricks have their own line)
  const run = (score._mt = score._mt || { tr: {} });
  const rt = (run.tr[n] = run.tr[n] || [0, 0]);
  rt[1]++;
  if (r.exec === 'CLEAN') rt[0]++;
  if (!run.kwT && score.kwad && Object.keys(score.kwad).length === 4) run.kwT = Math.round(flightTime);
  const c = (MT.st.c[n] = { ...mtRec(n) });
  c.t = (c.t || 0) + 1;
  if (r.exec !== 'CLEAN') {
    mtSave();
    mtOsdRender();
    return;
  }
  const before = S.badgeTier(c.n || 0);
  c.n = (c.n || 0) + 1;
  const wk = mtWeek();
  if (c.wk !== wk) {
    c.wk = wk;
    c.w = 0;
  }
  c.w = (c.w || 0) + 1;
  mtSave();
  mtOsdRender();
  const after = S.badgeTier(c.n);
  if (mtOn(n) && (after.i > before.i || after.lvl > before.lvl))
    setTimeout(
      () =>
        flash(
          `${mtBadge(n, after.i, after.lvl, 'l')}<b>${esc(n.toUpperCase())} · ${esc(after.name.toUpperCase())} BADGE!</b><small>${c.n} clean · next: ${esc(after.nextName)} at ${after.next}</small>`,
          'metal chainBonus mtPop'
        ),
      500
    );
}
// one line per finished run for the dashboard: kept when a flight ends (a new flight, a session's end, the menu, closing the page)
function mtLogRun(kind) {
  try {
    if (!score || score._mtLogged) return;
    const run = score._mt;
    if (!run || !Object.keys(run.tr).length) return; // nothing scored, or not a run that counts (see mtCountOk)
    score._mtLogged = true;
    const L = store.get('runLog', []),
      log = Array.isArray(L) ? L : [];
    log.push({
      at: Date.now(),
      map: MAP_ID,
      k: kind === 'session' ? 'session' : 'free',
      s: Math.round(score.total),
      st: +score.maxStreak.toFixed(2),
      n: Object.values(run.tr).reduce((a, x) => a + x[1], 0),
      kw: Object.keys(score.kwad || {}).length,
      kwT: run.kwT || 0,
      t: Math.round(flightTime),
      tr: run.tr
    });
    store.set('runLog', log.slice(-MT_RUNS));
  } catch (e) {
    /* never in the way of a flight */
  }
}
addEventListener('pagehide', () => mtLogRun('free'));

// ---- the dashboard's numbers ----------------------------------------------------------------------------------------------------
function mtRuns() {
  const L = store.get('runLog', []);
  return Array.isArray(L) ? L.filter(r => r && typeof r === 'object' && Number.isFinite(r.s)) : [];
}
const mtAvg = a => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
function mtStats() {
  const R = mtRuns(),
    S2 = R.filter(r => r.k === 'session');
  const best = S2.reduce((b, r) => (!b || r.s > b.s ? r : b), null),
    streak = R.reduce((b, r) => (!b || r.st > b.st ? r : b), null);
  const last = k => S2.slice(-k).map(r => r.s);
  const a10 = mtAvg(last(10)),
    p10 = mtAvg(S2.slice(-20, -10).map(r => r.s));
  // most improved: clean share of a trick's calls in the last 15 runs against the 15 before (4+ calls in each)
  const share = rs => {
    const m = {};
    for (const r of rs)
      for (const [n, v] of Object.entries(r.tr || {})) {
        const x = (m[n] = m[n] || [0, 0]);
        x[0] += +v[0] || 0;
        x[1] += +v[1] || 0;
      }
    return m;
  };
  const now = share(R.slice(-15)),
    was = share(R.slice(-30, -15));
  let imp = null;
  for (const [n, v] of Object.entries(now)) {
    const w = was[n];
    if (!w || v[1] < 4 || w[1] < 4) continue;
    const d = v[0] / v[1] - w[0] / w[1];
    if (d > 0.04 && (!imp || d > imp.d)) imp = { n, d, from: w[0] / w[1], to: v[0] / v[1] };
  }
  const kw = R.filter(r => r.kw === 4),
    kwBest = kw.filter(r => r.kwT > 0).reduce((b, r) => (!b || r.kwT < b ? r.kwT : b), 0);
  return { R, S2, best, streak, a10, p10, a30: mtAvg(last(30)), n10: Math.min(10, S2.length), imp, kwN: kw.length, kwBest };
}
const mtDate = t => {
  const d = new Date(t),
    now = new Date();
  if (d.toDateString() === now.toDateString()) return 'Today ' + d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  if (new Date(now - 864e5).toDateString() === d.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
};
const mtMapName = m => (S.MAPS[m] && S.MAPS[m].title) || m;
const fmtSec = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
function mtChart(S2) {
  const pts = S2.slice(-30).map(r => r.s);
  if (pts.length < 2) return '<p class="note">Fly two or more 2:00 Sessions to see your scores here.</p>';
  const W = 460,
    H = 120,
    top = Math.max(...pts, 1),
    x = i => 6 + (i * (W - 12)) / Math.max(1, pts.length - 1),
    y = v => H - 8 - (v / top) * (H - 20);
  const line = pts.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const avg = pts
    .map((v, i) => {
      const a = pts.slice(Math.max(0, i - 9), i + 1);
      return `${x(i).toFixed(1)},${y(mtAvg(a)).toFixed(1)}`;
    })
    .join(' ');
  const bi = pts.indexOf(top);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" height="${H}" class="mtChartSvg"><line x1="0" y1="${H - 8}" x2="${W}" y2="${H - 8}" stroke="#fff3"/><polyline fill="none" stroke="#46d4f0" stroke-width="2" points="${line}"/><polyline fill="none" stroke="#d7f23a" stroke-width="2.5" opacity=".75" points="${avg}"/><circle cx="${x(bi)}" cy="${y(top)}" r="5" fill="#ff4d2e" stroke="#111" stroke-width="2"/></svg><div class="mtLegend"><span style="color:#46d4f0">— each session</span><span style="color:#d7f23a">— average of 10</span><span style="color:#ff4d2e">● best ${top.toLocaleString()}</span></div>`;
}

// ---- the pause menu (bob, 2026-12-10: "add 3 tricks selected in my tricks to the pause menu … to show the progress") ----------
// the three pinned tricks; with fewer than three pinned, the rest from the practice list, closest to their next badge first. Each
// row: its badge, the bar toward the next tier, and the clean landings this flight (`score._mt`, counted by mtCount).
function mtPauseTricks() {
  const out = MT.st.pins.slice(0, 3);
  for (const n of mtSorted()) {
    if (out.length >= 3) break;
    if (!out.includes(n)) out.push(n);
  }
  return out;
}
function mtPauseRender() {
  const p = $('#pauseMt');
  if (!p) return;
  const L = mode === 'paused' && !race.on ? mtPauseTricks() : [];
  const enabled = mode === 'paused' && !race.on;
  p.classList.toggle('hide', !enabled);
  mtPlaceShortcut();
  if (!enabled) return;
  const run = (score && score._mt && score._mt.tr) || {};
  p.innerHTML =
    `<small>MY TRICKS <button type="button" data-mtmanage>${L.length ? 'Manage ↗' : '+ Add tricks'}</button></small>` +
    L.map(n => {
      const r = mtRec(n),
        t = S.badgeTier(r.n || 0),
        got = (run[n] && run[n][0]) || 0,
        left = t.next - (r.n || 0);
      return `<div class="mtPz">${mtBadge(n, t.i, t.lvl, 's')}<div><div class="mtPzN">${esc(n)}${MT.st.pins.includes(n) ? ' <span title="pinned">📌</span>' : ''}${got ? `<b class="up">+${got} this flight</b>` : ''}</div><div class="mtBar"><i style="width:${Math.round(100 * Math.min(1, t.frac || 0))}%"></i></div><div class="mtPzM">${t.i ? esc(t.name.toUpperCase()) + ' · ' : ''}${r.n || 0} clean · ${left} to ${esc(t.nextName)}</div></div></div>`;
    }).join('');
}

// ---- on the OSD (toasty via bob, 2026-12-13: "pin up to 3 of your my tricks to the osd … right under" the K.W.A.D. list, "like a
// quest tracker", an option): Options → HUD & gameplay → "Show My tricks while flying" (`store 'mtOsd'`, off). The same three as the
// pause menu (pins first, then the list closest to its next badge), under the K.W.A.D. list in `#hudQuest`; redrawn at a flight's
// start (kwadShow) and after every counted call (mtCount). Hidden while racing, in the Training Room, Flight School and the viewer.
function mtOsdRender() {
  const p = $('#mtOsd');
  if (!p) return;
  let L = [];
  try {
    if (store.get('mtOsd', false) && mode !== 'viewer' && !race.on && world.id !== 'training' && !fsActive()) L = mtPauseTricks();
  } catch (e) {
    L = [];
  }
  p.classList.toggle('hide', !L.length);
  if (!L.length) return;
  const run = (score && score._mt && score._mt.tr) || {};
  p.innerHTML =
    `<small>MY TRICKS</small>` +
    L.map(n => {
      const r = mtRec(n),
        t = S.badgeTier(r.n || 0),
        got = (run[n] && run[n][0]) || 0;
      return `<div class="mtOq${got ? ' up' : ''}">${mtBadge(n, t.i, t.lvl, 's')}<div><div class="mtOqN">${esc(n)}${got ? `<b>+${got}</b>` : ''}</div><div class="mtBar"><i style="width:${Math.round(100 * Math.min(1, t.frac || 0))}%"></i></div><div class="mtOqM">${r.n || 0} / ${t.next} to ${esc(t.nextName)}</div></div></div>`;
    }).join('');
}

// ---- the screen ------------------------------------------------------------------------------------------------------------------
// The HUD sits behind the pause overlay. Keep its hit target on the overlay,
// below the menu panels so it can never intercept Resume or another action.
function mtPlaceShortcut() {
  const pause = $('#pause'), osd = $('#mtOsd');
  if (!pause || pause.classList.contains('hide') || !osd) return;
  let button = $('#mtHudManage');
  if (!button) {
    button = document.createElement('button');
    button.id = 'mtHudManage';
    button.type = 'button';
    button.dataset.mtmanage = '';
    button.textContent = 'Manage My tricks ↗';
    pause.prepend(button);
  }
  const r = osd.getBoundingClientRect();
  button.hidden = race.on || !r.width || !r.height;
  Object.assign(button.style, { left: r.left+'px', top: r.top+'px', width: r.width+'px', height: r.height+'px' });
}
window.addEventListener('resize', mtPlaceShortcut);
function mtBackToPause() {
  MT.fromPause = false;
  mtOsdRender();
  show('#pause');
  $('#pauseMt [data-mtmanage]')?.focus({ preventScroll: true });
}
window.addEventListener('keydown', e => {
  if (e.key !== 'Escape' || mode !== 'paused') return;
  if (MT.fromPause && !$('#mtScreen').classList.contains('hide')) {
    e.preventDefault();
    e.stopImmediatePropagation();
    mtBackToPause();
  } else if (e.repeat && !$('#pause').classList.contains('hide')) {
    e.stopImmediatePropagation();
  }
}, true);
function openMyTricks() {
  MT.fromPause = false;
  MT.tab = 'overview';
  MT.query = '';
  show('#mtScreen');
  $('#mtScreen').scrollTop = 0;
  mtRender();
}
function mtCard(n) {
  const r = mtRec(n),
    t = S.badgeTier(r.n || 0),
    m = mtMeta(n) || {},
    wk = r.wk === mtWeek() ? r.w || 0 : 0,
    pinned = MT.st.pins.includes(n),
    share = r.t ? Math.round((100 * (r.n || 0)) / r.t) : null;
  const meta = t.i
    ? `${esc(t.name.toUpperCase())} · ${r.n} clean · ${t.next - r.n} to ${esc(t.nextName)}${share !== null ? ` · ${share} % clean when called` : ''}`
    : r.t
      ? `${r.n || 0} / 10 to Bronze${r.t > (r.n || 0) ? ` · ${r.t - (r.n || 0)} more called, not clean` : ''}`
      : 'not landed yet · fly it in Free Fly or a 2:00 Session';
  return `<div class="mtCard" data-mtn="${esc(n)}">${mtLook(n, t)}<div><div class="mtNm">${esc(n)}<small>${esc(m.diff || '')}${m.pts ? ' · ' + m.pts : ''}</small>${pinned ? '<small class="mtPinTag">📌 pinned</small>' : ''}</div><div class="mtBar"><i style="width:${Math.round(100 * Math.min(1, t.frac))}%"></i></div><div class="mtMeta">${meta}</div></div><div class="mtRt"><small>this week</small><b class="${wk ? 'up' : ''}">${wk ? '+' + wk : '0'}</b><span><button class="ghost" data-mtpin="${esc(n)}" title="${pinned ? 'Unpin' : t.i ? 'Pin beside your name on the leaderboards and board runs (3 at most)' : 'Earn Bronze to pin it'}"${!t.i && !pinned ? ' disabled' : ''}>${pinned ? '📌 Unpin' : '📌 Pin'}</button><button class="ghost" data-mtdel="${esc(n)}" title="Take it off your list (its count stays)">✕</button></span></div></div>`;
}
function mtSorted() {
  const L = MT.st.list.slice();
  if (MT.sort === 'abc') return abcSort(L);
  if (MT.sort === 'tier') return L.sort((a, b) => (mtRec(b).n || 0) - (mtRec(a).n || 0));
  return L.sort((a, b) => {
    const ta = mtTier(a),
      tb = mtTier(b);
    return ta.next - ta.n - (tb.next - tb.n) || (tb.frac || 0) - (ta.frac || 0);
  }); // closest to its next badge first
}
const mtTabs = {
  overview: 'Overview',
  showcase: 'Showcase',
  tricks: 'My tricks',
  records: 'Personal records',
  flights: 'Flight history',
  school: 'Flight School'
};
const mtLink = (tab, label) => `<button data-mttab="${tab}">${label} ↗</button>`;
function mtFlights(runs) {
  if (!runs.length) return '<p class="muted">Score a trick in Free Fly or a 2:00 Session on an official map to log your first flight.</p>';
  return runs
    .slice()
    .reverse()
    .map(
      r => `<details>
    <summary class="flight"><div><b>${esc(mtMapName(r.map))}</b><div class="tag">${r.k === 'session' ? '2:00 Session' : 'Free Fly'} · ${mtDate(r.at)}</div></div>
    <strong>${r.s.toLocaleString()}</strong><span class="tag">VIEW +</span></summary>
    <p class="muted">${fmtSec(+r.t || 0)} · ${+r.n || 0} tricks · ×${(+r.st || 1).toFixed(2)} streak · ${+r.kw || 0}/4 K.W.A.D.</p>
    ${Object.entries(r.tr || {})
      .map(([n, v]) => `<div class="mtLine"><b class="grow">${esc(n)}</b>${+v[0]} / ${+v[1]} clean</div>`)
      .join('')}
    </details>`
    )
    .join('');
}
function mtSchool(short) {
  const p = fsProg(),
    next = fsUpNext(p),
    passed = FS_LESSONS.filter(l => p.passed[l.name]);
  const lessons = short ? [...passed.slice(-1), next].filter(Boolean) : FS_LESSONS;
  return `<div class="mtBox"><div class="eyebrow">FLIGHT SCHOOL / ${passed.length} OF ${FS_LESSONS.length}</div>
    <h2>${next ? 'Keep learning.' : 'All lessons passed!'}</h2>
    ${lessons
      .map(({ name }) => {
        const i = fsIndex(name),
          done = !!p.passed[name],
          open = fsOpenAt(p, i);
        return `<div class="mtLine"><span class="mtLabel ${done ? 'gold' : ''}">${done ? '✓' : String(i + 1).padStart(2, '0')}</span>
        <div class="grow"><b>${esc(name)}</b><p class="muted">${done ? 'Lesson complete' : open ? (next?.name === name ? 'Next lesson · ' : '') + fsLanded(p, name) + ' / ' + fsNeed(name) : 'Locked'}</p></div>
        ${short || !open ? '' : `<button data-fs="go" data-n="${esc(name)}">${done ? 'Revisit' : 'Train'}</button>`}</div>`;
      })
      .join('')}
    <button class="mtPrimary" data-fs="list">OPEN FLIGHT SCHOOL →</button></div>`;
}
function mtOverview(D) {
  const secs = D.R.reduce((s, r) => s + (+r.t || 0), 0),
    counts = Object.values(MT.st.c);
  const best = D.best,
    scoreText = best ? best.s.toLocaleString() : '—';
  const stat = (k, v) => `<div class="mtBox"><div class="tag">${k}</div><div class="number">${v}</div></div>`;
  const pins = MT.st.pins
    .map(n => {
      const t = mtTier(n);
      return `<div class="mtLine">${mtBadge(n, t.i, t.lvl, 'm')}<div class="grow"><b>${esc(n)}</b>
      <div class="mtProgress"><i style="width:${100 * t.frac}%"></i></div>
      <small>${t.n} / ${t.next} clean · Next up, ${esc(t.nextName)}</small></div></div>`;
    })
    .join('');
  return `<div class="mtMetrics">
    ${stat('LOGGED FLIGHT TIME', secs < 60 ? secs + 's' : Math.floor(secs / 3600) + 'h ' + Math.floor((secs % 3600) / 60) + 'm')}
    ${stat('CLEAN LANDINGS', counts.reduce((s, c) => s + (+c?.n || 0), 0).toLocaleString())}
    ${stat('TRICKS DISCOVERED', counts.filter(c => c?.t > 0).length)}
    ${stat('BEST SESSION', scoreText)}</div>
    <div class="mtGrid"><div class="stack">
    <div class="mtBox"><div class="heading"><h2>Pinned tricks</h2>${mtLink('tricks', 'MANAGE PINS')}</div>
    ${pins || '<p class="muted">Earn Bronze with 10 clean landings of one trick. Pin up to three badges to show on the boards.</p>'}</div>
    <div class="mtBox"><div class="heading"><h2>Recent flights</h2>${mtLink('flights', 'VIEW ALL')}</div>${mtFlights(D.R.slice(-3))}</div>${rgTrophyShelf()}</div>
    <div class="stack"><div class="mtBox"><div class="eyebrow">PERSONAL BEST</div><div class="number">${scoreText}</div>
    ${best ? `<h3>${esc(mtMapName(best.map))}</h3><p class="muted">2:00 Session · ${mtDate(best.at)}</p>` : '<p class="muted">Finish a scored 2:00 Session to set your first record.</p>'}
    ${mtLink('records', 'ALL RECORDS')}</div>${mtSchool(true)}</div></div>`;
}
function mtRender() {
  const box = $('#mtPanel');
  if (!box) return;
  const name = pilotName() || 'Guest pilot',
    tab = MT.tab || 'overview';
  const D = MT.fromPause ? null : mtStats();
  const pages = {
    overview: () => mtOverview(D),
    showcase: passEditor,
    tricks: mtPractice,
    records: () => mtRecords(D),
    flights: () => `<div class="mtBox"><h2>Flight history</h2>${mtFlights(D.R)}</div>`,
    school: () => mtSchool(false)
  };
  if (MT.fromPause) {
    box.innerHTML = `<header><b>PAUSED</b><button type="button" data-mtback>◂ Back to pause</button></header>
      <article>${mtPractice()}</article>`;
  } else box.innerHTML = `<header><b><span class="orange">OPEN PRO</span> WHOOPER</b><button data-act="menu">◂ MENU</button></header>
    <article><div class="eyebrow">PILOT / PERSONAL LOGBOOK</div>
    <div class="mtHero"><div class="avatar" aria-hidden="true">${esc(Array.from(name).slice(0, 2).join('').toUpperCase())}</div>
    <div><div class="eyebrow">CALLSIGN</div><h1>${esc(name)}</h1><p class="muted">Choose what other pilots see in Showcase.</p></div>
    <button class="mtPrimary" data-mtedit>EDIT PROFILE</button></div>
    <nav aria-label="Pilot logbook">${Object.entries(mtTabs)
      .map(([k, label]) => `<button data-mttab="${k}" class="${k === tab ? 'active' : ''}" aria-pressed="${k === tab}">${label}</button>`)
      .join('')}</nav>
    ${pages[tab]()}
    <footer>Saved in this browser · Time and records cover the latest ${MT_RUNS} scored flights on official maps. Trick counts carry over.</footer></article>`;
  if (tab === 'tricks') {
    const search = $('#mtSearch');
    search.value = MT.query || '';
    search.onkeydown = e => e.stopPropagation();
    search.oninput = () => {
      MT.query = search.value;
      const q = MT.query.trim().toLowerCase();
      for (const row of box.querySelectorAll('[data-mtn],[data-mtaddn]'))
        row.style.display = (row.dataset.mtn || row.dataset.mtaddn).toLowerCase().includes(q) ? '' : 'none';
      for (const opt of $('#mtAdd').options) opt.hidden = !!opt.value && !opt.value.toLowerCase().includes(q);
    };
    search.oninput();
  }
}
function mtPractice() {
  const book = mtBook(),
    wk = mtWeek(),
    ups = MT.st.list.filter(n => mtRec(n).wk === wk && (mtRec(n).w || 0) > 0).length;
  const others = abcSort(Object.keys(MT.st.c).filter(n => !mtOn(n) && mtTier(n).i > 0));
  const addable = abcSort(book.filter(n => !mtOn(n)));
  // the tiers are shown on the pilot's most landed trick
  const best = Object.keys(MT.st.c).filter(n => trBadge(n, 1, 1)).sort((x, y) => mtRec(y).n - mtRec(x).n)[0] || 'Powerloop';
  return `<div class="mtBox"><div class="heading"><h2>My tricks</h2><span class="tag">${MT.st.pins.length} / 3 PINNED</span></div>
    <p class="muted">${MT.st.list.length} on your list · ${ups} practised this week · Pin earned badges to show on the boards.</p>
    <input type="search" id="mtSearch" aria-label="Search practice list and Add a trick" placeholder="Search your list and Add a trick…">
    <div class="mtTools"><select id="mtSort" title="Order of the list"><option value="next"${MT.sort === 'next' ? ' selected' : ''}>Closest to the next badge</option><option value="tier"${MT.sort === 'tier' ? ' selected' : ''}>Most landed</option><option value="abc"${MT.sort === 'abc' ? ' selected' : ''}>A to Z</option></select>
    <select id="mtAdd"><option value="">＋ Add a trick…</option>${addable.map(n => `<option>${esc(n)}</option>`).join('')}</select></div>
    <h3>Practice list</h3>${
      MT.st.list.length
        ? mtSorted().map(mtCard).join('')
        : '<p class="note">Your list is empty. Add tricks with ＋ above or the ☆ by each trick in the Tricktionary. Every trick the game calls CLEAN in Free Fly or a 2:00 Session counts toward its badge, on your list or not.</p>'
    }${others.length ? `<h3>Badges off your list</h3><div class="mtOthers">${others.map(n => (t => `<button class="ghost" data-mtaddn="${esc(n)}" title="Add to your list">${mtBadge(n, t.i, t.lvl, 's')} ${esc(n)} <small>${mtRec(n).n}</small></button>`)(mtTier(n))).join('')}</div>` : ''}
    <div class="mtTiers"><h3>Badge tiers <small>clean landings of that trick</small></h3>${[1, 2, 3, 4, 5].map(i => `<div>${mtBadge(best, i, 1, 'l')}<b>${esc(S.BADGE_TIERS[i - 1].name)}</b><small>${S.BADGE_TIERS[i - 1].at}${i === 5 ? ', then every 50' : ''}</small></div>`).join('')}</div></div>
 `;
}
function mtRecords(D) {
  const stat = (k, v, n, cls) =>
    `<div class="mtSt"><div class="k">${k}</div><div class="v${cls ? ' ' + cls : ''}">${v}</div><div class="n">${n}</div></div>`;
  return `<div class="mtStats">${stat('BEST SESSION', D.best ? D.best.s.toLocaleString() : '—', D.best ? `${esc(mtMapName(D.best.map))} · ${mtDate(D.best.at)}` : 'fly a 2:00 Session')}${stat('BEST STREAK', D.streak ? '×' + D.streak.st.toFixed(2) : '—', D.streak ? `${esc(mtMapName(D.streak.map))} · ${mtDate(D.streak.at)}` : '')}${stat('MOST IMPROVED', D.imp ? esc(D.imp.n.toUpperCase()) : '—', D.imp ? `clean ${Math.round(100 * D.imp.from)} % → ${Math.round(100 * D.imp.to)} %` : 'needs 30 runs with the same tricks', 'mtWord')}${stat('AVG · LAST 10', D.n10 ? Math.round(D.a10).toLocaleString() : '—', D.p10 && D.S2.length >= 20 ? (d => `<span class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '▲' : '▼'} ${Math.abs(Math.round(d))} % on the 10 before</span>`)(100 * (D.a10 / D.p10 - 1)) : `${D.S2.length} session${D.S2.length === 1 ? '' : 's'}`)}${stat('AVG · LAST 30', D.S2.length ? Math.round(D.a30).toLocaleString() : '—', `${D.S2.length} sessions · ${D.R.length - D.S2.length} free flights`)}${stat('K.W.A.D. DONE', D.kwN, D.kwBest ? `fastest: all four in ${fmtSec(D.kwBest)}` : 'all four letters in one run')}</div>
    <div class="mtChart"><div class="k">SESSION SCORES · LAST 30</div>${mtChart(D.S2)}</div>
`;
}
function mtToggle(n, on) {
  const L = MT.st.list;
  if (on === undefined) on = !L.includes(n);
  if (on && !L.includes(n)) L.push(n);
  if (!on) {
    MT.st.list = L.filter(x => x !== n);
    MT.st.pins = MT.st.pins.filter(x => x !== n);
  }
  mtSave();
}
function mtPin(n) {
  const P = MT.st.pins;
  if (P.includes(n)) MT.st.pins = P.filter(x => x !== n);
  else if (P.length >= 3) {
    flash('<b>THREE PINS ALREADY</b><small>unpin one first</small>', 'near');
    return;
  } else if (mtTier(n).i) P.push(n);
  mtSave();
}
// the ☆ / ★ by each trick in the Tricktionary (menus.js openTricks)
const mtStar = n =>
  `<a href="#" class="mtStar${mtOn(n) ? ' on' : ''}" data-mtstar="${esc(n)}" title="${mtOn(n) ? 'On My tricks (click to take it off)' : 'Add to My tricks'}">${mtOn(n) ? '★' : '☆'}</a>`;
document.addEventListener('click', e => {
  if (e.target.closest('#mtPanel [data-mtback]')) return mtBackToPause();
  if (e.target.closest('#pause [data-mtmanage]') && mode === 'paused' && !race.on && !$('#pause').classList.contains('hide')) {
    MT.fromPause = true;
    MT.tab = 'tricks';
    MT.query = '';
    show('#mtScreen');
    $('#mtScreen').scrollTop = 0;
    mtRender();
    $('#mtPanel [data-mtback]').focus({ preventScroll: true });
    return;
  }
  const tab = e.target.closest('#mtPanel [data-mttab]');
  if (tab) {
    MT.tab = tab.dataset.mttab;
    if (MT.tab === 'showcase') passRefresh();
    mtRender();
    $('#mtPanel nav .active').focus({ preventScroll: true });
    $('#mtPanel nav').scrollIntoView({ block: 'nearest' });
    return;
  }
  if (e.target.closest('#mtPanel [data-mtedit]')) {
    OPT.tab = 'pilot';
    OPT.q = '';
    openOptions();
    $('#optPilotName')?.focus();
    return;
  }
  const a = e.target.closest('[data-act="mytricks"]');
  if (a) {
    openMyTricks();
    return;
  }
  const st = e.target.closest('[data-mtstar]');
  if (st) {
    e.preventDefault();
    const n = st.dataset.mtstar;
    mtToggle(n);
    st.outerHTML = mtStar(n);
    return;
  }
  const p = e.target.closest('[data-mtpin]');
  if (p) {
    mtPin(p.dataset.mtpin);
    mtRender();
    return;
  }
  const d = e.target.closest('[data-mtdel]');
  if (d) {
    mtToggle(d.dataset.mtdel, false);
    mtRender();
    return;
  }
  const o = e.target.closest('[data-mtaddn]');
  if (o) {
    mtToggle(o.dataset.mtaddn, true);
    mtRender();
  }
});
document.addEventListener('change', e => {
  if (e.target.id === 'mtAdd' && e.target.value) {
    mtToggle(e.target.value, true);
    mtRender();
  }
  if (e.target.id === 'mtSort') {
    MT.sort = e.target.value;
    store.set('mtSort', MT.sort);
    mtRender();
  }
});
window.__pw = window.__pw || {};
window.__pw.mt = { MT, mtCount, mtLogRun, mtRender, mtStats, mtPinsPosted, openMyTricks, mtPauseRender, mtPauseTricks, mtOsdRender };
