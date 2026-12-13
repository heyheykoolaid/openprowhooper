// ============================================================ The boards (owner, 2026-12-01: "jazz up the leaderboards", all but racing)
// The relay keeps a small card of every posted run (leaderboard-index/<YYYY-MM>.json; GET /boards: tools/dropoff-worker.mjs
// `scoreCard`) and the weekly run's verdicts (tools/boardverify.js). From them the board screen makes: Today (as before, from
// GET /board), Yesterday, This week (Monday 00:00 UTC on), This month (the season: its top three keep a trophy), All time,
// Records (per map) and Me (personal bests). Rows carry a podium for the top three, Skittle badges, trophies, and chips: K.W.A.D.
// complete, INFINITY LOOPS / BIG BEN, no bumps, and ✓ when the weekly re-fly got the same score out of the replay. Your own row is
// lit and the line above the table names who to beat next. A run can be shared as a "beat this" link (#beat=<day>~<id>), and the
// main menu's news box names yesterday's champion on each map. Everything here is other people's text: always escaped.
const BD = {
  data: null,
  at: 0,
  msg: '',
  busy: null,
  tab: 'event', // this week's event first on every load (bob, 2026-12-13)
  beat: null,
  info: false,
  pilot: null,
  pilotFrom: null
};
const BD_TABS = [
  ['today', 'Today'],
  ['yday', 'Yesterday'],
  ['week', 'This week'],
  ['month', 'Season'],
  ['all', 'All time'],
  ['event', 'Event'],
  ['records', 'Records'],
  ['me', 'Me']
];
const bdDay = (d, off) => new Date(Date.parse(d + 'T12:00:00Z') + off * 86400000).toISOString().slice(0, 10);
const bdWeekStart = d => bdDay(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7)); // Monday
const bdMonthEnd = () => {
  const n = new Date();
  return Math.ceil((Date.UTC(n.getUTCFullYear(), n.getUTCMonth() + 1, 1) - n.getTime()) / 86400000);
};
async function bdLoad(force) {
  if (!lbBase()) return null;
  if (BD.data && !force && Date.now() - BD.at < 60000) return BD.data;
  if (BD.busy) return BD.busy;
  BD.busy = (async () => {
    try {
      const r = await fetch(`${lbBase()}/boards`);
      if (r.status === 400 || r.status === 405) throw new Error('old');
      if (!r.ok) throw 0;
      const j = await r.json();
      BD.data = { months: j && j.months && typeof j.months === 'object' ? j.months : {}, verified: (j && j.verified) || {} };
      // runs filed under "<map>3d" (the short-lived 3D board, 2026-12-07) belong to the map they were flown on
      for (const L of Object.values(BD.data.months))
        if (Array.isArray(L))
          for (const c of L) {
            const b = c && S.boardMap(c.m);
            if (b && b.m3d) {
              c.m = b.map;
              c.x = 1;
            }
          }
      BD.at = Date.now();
      BD.msg = '';
    } catch (e) {
      BD.msg =
        e && e.message === 'old' ? 'The board history comes with the next relay update.' : 'Could not reach the board history just now.';
    }
    BD.busy = null;
    return BD.data;
  })();
  return BD.busy;
}
// every card, newest last; today's runs from GET /board are added when the history has not caught up with them yet
function bdCards() {
  const out = [],
    seen = new Set();
  if (BD.data)
    for (const m of Object.keys(BD.data.months).sort())
      for (const c of BD.data.months[m]) {
        if (!c || seen.has(c.id)) continue;
        seen.add(c.id);
        out.push(c);
      }
  for (const e of LB.runs || [])
    if (e.id && !seen.has(e.id)) {
      seen.add(e.id);
      out.push({
        d: lbToday(),
        id: e.id,
        n: e.name,
        p: (/-([a-z0-9]{6,40})-\d{10,16}$/.exec(e.id) || [])[1] || e.name,
        m: e.map,
        x: e.m3d ? 1 : 0,
        s: e.score,
        at: e.at || 0,
        tr: []
      });
    }
  return out; // 3D-mode runs share the board (owner, 2026-12-07)
}
const bdVerified = id => !!(BD.data && BD.data.verified && BD.data.verified[id]);
// each pilot's best run on map V among the cards that pass `keep`, highest first
function bdBest(V, keep) {
  const best = new Map();
  for (const c of bdCards()) {
    if (c.m !== V || !keep(c)) continue;
    const k = String(c.n).toLowerCase(), // one row per pilot NAME, as everywhere on the board (a pilot on two devices has two ids)
      b = best.get(k);
    if (!b || c.s > b.s) best.set(k, c);
  }
  return [...best.values()].sort((a, b) => b.s - a.s || a.at - b.at);
}
function bdPeriod(tab) {
  const t = lbToday();
  if (tab === 'today') return c => c.d === t;
  if (tab === 'yday') return c => c.d === bdDay(t, -1);
  if (tab === 'week') return c => c.d >= bdWeekStart(t) && c.d <= t;
  if (tab === 'month') return c => c.d.slice(0, 7) === t.slice(0, 7);
  return () => true;
}
// trophies: the top three of every finished month (season) on every map, by pilot name
function bdTrophies() {
  const T = {},
    now = lbToday().slice(0, 7),
    by = {};
  for (const c of bdCards()) {
    const mo = c.d.slice(0, 7);
    if (mo >= now) continue;
    const k = mo + '|' + c.m;
    (by[k] = by[k] || []).push(c);
  }
  for (const [k, cards] of Object.entries(by)) {
    const [mo, map] = k.split('|'),
      best = new Map();
    for (const c of cards) {
      const k = String(c.n).toLowerCase();
      if (!best.has(k) || c.s > best.get(k).s) best.set(k, c);
    }
    [...best.values()]
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .forEach((c, i) => (T[c.n.toLowerCase()] = T[c.n.toLowerCase()] || []).push({ mo, map, place: i + 1 }));
  }
  return T;
}
const BD_MEDAL = ['🥇', '🥈', '🥉'];
function bdTrophyHtml(name, T) {
  const L = (T || {})[String(name).toLowerCase()];
  if (!L || !L.length) return '';
  const tip = L.map(x => `${BD_MEDAL[x.place - 1]} ${x.mo} ${lbMapTitle(x.map)}`).join('\n');
  return `<span class="bdTrophy" title="${esc(tip)}">🏆${L.length > 1 ? '×' + L.length : ''}</span>`;
}
function bdChips(c) {
  if (!c) return '';
  const out = [];
  if (bdVerified(c.id))
    out.push('<i class="bdChip ok" title="The weekly check re-flew this run\'s replay and got the same tricks out of it">✓ verified</i>');
  if (c.k >= 4) out.push('<i class="bdChip kw" title="All four K.W.A.D. letters">K.W.A.D.</i>');
  for (const [t, n] of Object.entries(c.ch || {}))
    if (n) out.push(`<i class="bdChip ch" title="${esc(t)} ×${n}">${t === 'BIG BEN' ? 'BIG BEN' : '∞ LOOPS'}${n > 1 ? ' ×' + n : ''}</i>`);
  if (c.nb && c.tr && c.tr.length) out.push('<i class="bdChip nb" title="Not one bump or crash">no bumps</i>');
  return out.join('');
}
// records on one map: all time, plus today's "first to land"
function bdRecords(V, T) {
  const all = bdCards().filter(c => c.m === V);
  if (!all.length) return `<p class="note">No runs on ${esc(lbMapTitle(V))} yet.</p>`;
  const top = (f, ok) => all.filter(c => ok(c)).sort((a, b) => f(b) - f(a) || a.at - b.at)[0];
  const rec = (title, c, val) =>
    c
      ? `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}"><td>${title}</td><td>${badgeHtml(c.n)}${bdName(c.n)}${bdTrophyHtml(c.n, T)}</td><td>${val}</td><td><small>${esc(c.d)}</small></td></tr>`
      : '';
  const hi = top(
      c => c.s,
      () => true
    ),
    cb = top(
      c => c.cb,
      c => c.cb > 0
    ),
    iv = top(
      c => c.iv,
      c => c.iv > 0
    ),
    ib = top(
      c => c.ib,
      c => c.ib > 0
    ),
    bt = top(
      c => (c.bt ? c.bt[1] : 0),
      c => c.bt && c.bt[1] > 0
    ),
    g = top(
      c => c.g,
      c => c.g > 0
    ),
    nb = top(
      c => c.s,
      c => c.nb && c.tr && c.tr.length
    ),
    kw = all.filter(c => c.k >= 4).sort((a, b) => a.at - b.at)[0];
  const today = all.filter(c => c.d === lbToday()).sort((a, b) => a.at - b.at),
    firsts = new Map();
  for (const c of today) for (const t of c.tr || []) if (!firsts.has(S.canonTrick(t))) firsts.set(S.canonTrick(t), c);
  return `<table class="lbT bdRec"><tr><th>Record</th><th>Pilot</th><th></th><th></th></tr>
    ${rec('Highest score', hi, hi && hi.s.toLocaleString())}
    ${rec('Biggest combo', cb, cb && `${cb.cb.toLocaleString()} <small>(${cb.cn} tricks)</small>`)}
    ${rec('Best single trick', bt, bt && `${esc(bt.bt[0])} <small>+${bt.bt[1].toLocaleString()}</small>`)}
    ${rec('Most time INVERTED', iv, iv && iv.iv + ' s')}
    ${rec('Longest INVERTED', ib, ib && ib.ib + ' s')}
    ${rec('Most gaps', g, g && g.g)}
    ${rec('Best run with no bumps', nb, nb && nb.s.toLocaleString())}
    ${rec('First K.W.A.D. complete', kw, kw ? 'all four' : '')}</table>
    <p class="bdNoteSm">Biggest combo and INVERTED records count runs posted from 2026-12-02 on (older runs did not send them).</p>
    <h3>First to land today <small>${esc(lbMapTitle(V))}</small></h3>
    ${firsts.size ? `<div class="bdFirsts">${[...firsts].map(([t, c]) => `<span><b>${esc(t)}</b> ${bdName(c.n)}</span>`).join('')}</div>` : '<p class="note">Nothing landed here yet today. The first trick of each kind gets its name here.</p>'}`;
}
function bdMe(T) {
  const me = { id: telPilot(), name: pilotName() },
    mine = bdCards().filter(c => c.p === me.id || (me.name && c.n === me.name));
  if (!mine.length) return `<p class="note">You haven't posted a run yet. Fly a 2:00 Session and post it from the results screen.</p>`;
  const maps = [...new Set(mine.map(c => c.m))];
  const rows = maps
    .map(m => {
      const L = mine.filter(c => c.m === m),
        pb = L.reduce((a, c) => (c.s > a.s ? c : a)),
        rank = bdBest(m, () => true).findIndex(c => c.n.toLowerCase() === pb.n.toLowerCase()) + 1;
      return `<tr data-lbrun="${esc(pb.id)}" data-lbday="${esc(pb.d)}"><td>${esc(lbMapTitle(m))}</td><td>${pb.s.toLocaleString()} <span class="bdChips">${bdChips(pb)}</span></td><td>#${rank || '—'} all time</td><td><small>${L.length} run${L.length > 1 ? 's' : ''} · ${esc(pb.d)}</small></td></tr>`;
    })
    .join('');
  const tr = (T || {})[String(me.name).toLowerCase()] || [],
    em = bdEventMedals()[String(me.name).toLowerCase()] || [];
  return `<table class="lbT bdRec"><tr><th>Map</th><th>Personal best</th><th></th><th></th></tr>${rows}</table>
    <h3>Trophies</h3>${tr.length ? `<div class="bdFirsts">${tr.map(x => `<span>${BD_MEDAL[x.place - 1]} <b>${esc(lbMapTitle(x.map))}</b> ${esc(x.mo)}</span>`).join('')}</div>` : '<p class="note">None yet. The top three on each map when a month (a season) ends keep a trophy.</p>'}
    <h3>Event medals</h3>${em.length ? `<div class="bdFirsts">${em.map(x => `<span>${BD_MEDAL[x.place - 1]} <b>${esc(x.name)}</b>${x.map ? ' ' + esc(lbMapTitle(x.map)) : ''} ${esc(x.week)}</span>`).join('')}</div>` : '<p class="note">None yet. The top three of each weekly event keep a 🎖.</p>'}`;
}
// ============================================================ Weekly events (bob, 2026-12-10; S.weeklyEvent / eventStandings in sim.js)
// One event a week (Monday 00:00 UTC to Sunday), judged from the same cards as the boards: posted 2:00 Sessions only. The Event tab
// shows this week's standings and the last weeks' winners; the top three of each finished event keep a 🎖 by their name.
const bdEventMaps = () => Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden && !S.MAPS[k].owner);
const bdEventNow = t => (S.weeklyEvent ? S.weeklyEvent(t == null ? lbToday() : t, bdEventMaps()) : null);
function bdEventVal(ev, v) {
  if (ev.id === 'totw') return `${v} of 3`;
  if (ev.id === 'kwad') return `${v} letter${v === 1 ? '' : 's'}`;
  if (ev.id === 'combo') return `${Number(v).toLocaleString()} combo`;
  return Number(v).toLocaleString();
}
function bdEventLeft(ev) {
  const left = Math.max(0, Date.parse(ev.week + 'T00:00:00Z') + 7 * 864e5 - Date.now()),
    d = Math.floor(left / 864e5),
    h = Math.floor((left % 864e5) / 36e5);
  return `${d ? d + 'd ' : ''}${h}h left`;
}
// the finished events' top three, by pilot name: { name: [{ week, name, place }] }
function bdEventMedals() {
  const out = {},
    cards = bdCards(),
    now = bdEventNow();
  if (!now) return out;
  for (let k = now.k - 1; k >= 0 && k >= now.k - 52; k--) {
    const ev = bdEventNow(new Date(Date.parse(now.week + 'T00:00:00Z') - (now.k - k) * 6048e5));
    if (!ev) continue;
    S.eventStandings(ev, cards)
      .slice(0, 3)
      .forEach((x, i) =>
        (out[x.c.n.toLowerCase()] = out[x.c.n.toLowerCase()] || []).push({ week: ev.week, name: ev.name, map: ev.map, place: i + 1 })
      );
  }
  return out;
}
function bdEventMedalHtml(name, E) {
  const L = (E || {})[String(name).toLowerCase()];
  if (!L || !L.length) return '';
  const tip = L.map(x => `${BD_MEDAL[x.place - 1]} ${x.name}${x.map ? ' (' + lbMapTitle(x.map) + ')' : ''}, week of ${x.week}`).join('\n');
  return `<span class="bdTrophy" title="${esc(tip)}">🎖${L.length > 1 ? '×' + L.length : ''}</span>`;
}
function bdEventHead(ev) {
  return `<div class="bdEvent"><small>THIS WEEK'S EVENT · ${esc(ev.week.slice(5))} TO ${esc(ev.end.slice(5))} (UTC) · ${bdEventLeft(ev)}</small><b>🏁 ${esc(ev.name)}</b><p>${esc(S.eventWhat(ev, ev.map ? lbMapTitle(ev.map) : ''))}</p>${ev.id === 'totw' ? `<p><small>This week's tricks: ${ev.totw.map(esc).join(' · ')}</small></p>` : ''}<p><small>Only 2:00 Sessions posted from the results screen count. The top three keep a 🎖.</small></p></div>`;
}
function bdEventHtml() {
  const ev = bdEventNow();
  if (!ev) return '<p class="note">No event this week.</p>';
  const me = { id: telPilot(), name: pilotName() },
    E = bdEventMedals(),
    T = bdTrophies(),
    L = S.eventStandings(ev, bdCards());
  const rows = L.slice(0, 50)
    .map(({ v, c }, i) => {
      const podium = i < 3 ? ' pod pod' + (i + 1) : '';
      return `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}" class="${c.p === me.id || (me.name && c.n === me.name) ? 'me' : ''}${podium}" title="Click for the scoring sheet and the replay"><td>${i < 3 ? BD_MEDAL[i] : i + 1}</td><td>${badgeHtml(c.n)}${bdName(c.n)}${bdTrophyHtml(c.n, T)}${bdEventMedalHtml(c.n, E)}<small class="bdWhen">${esc(lbMapTitle(c.m))} · ${esc(c.d.slice(5))}</small></td><td>${bdEventVal(ev, v)}${ev.id !== 'map' && ev.id !== 'clean' ? `<small class="bdWhen">${Number(c.s).toLocaleString()} pts</small>` : ''}</td><td class="lbPlayC"><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></td></tr>`;
    })
    .join('');
  const past = [];
  for (let j = 1; j <= 4 && ev.k - j >= 0; j++) {
    const p = bdEventNow(new Date(Date.parse(ev.week + 'T00:00:00Z') - j * 6048e5));
    if (!p) continue;
    const top = S.eventStandings(p, bdCards()).slice(0, 3);
    past.push(
      `<p><small>${esc(p.week.slice(5))}</small> <b>${esc(p.name)}</b>${p.map ? ` on ${esc(lbMapTitle(p.map))}` : ''}: ${top.length ? top.map((x, i) => `${BD_MEDAL[i]} ${bdName(x.c.n)} ${bdEventVal(p, x.v)}`).join(' · ') : 'nobody posted'}</p>`
    );
  }
  return (
    bdEventHead(ev) +
    (L.length
      ? `<table class="lbT"><tr><th>#</th><th>Pilot</th><th>${ev.id === 'totw' ? 'Tricks' : ev.id === 'kwad' ? 'Letters' : ev.id === 'combo' ? 'Combo' : 'Score'}</th><th></th></tr>${rows}</table>`
      : `<p class="note">Nobody has entered yet. Fly a 2:00 Session${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''} and post it from the results screen.</p>`) +
    (past.length ? `<h3>Last weeks</h3><div class="bdPast">${past.join('')}</div>` : '')
  );
}
// after a session: this week's event, one line
function bdEventNote(L) {
  const ev = bdEventNow();
  if (!ev || !L) return '';
  if (ev.map && ev.map !== L.map) return `<p class="note">🏁 This week's event, ${esc(ev.name)}, is on ${esc(lbMapTitle(ev.map))}.</p>`;
  return `<p class="note">🏁 This week's event: <b>${esc(ev.name)}</b>. Post this run to enter (Leaderboards → Event).</p>`;
}
// ============================================================ The board screen, laid out again (bob, 2026-12-12: "the all leaderboards
// page needs a bit of a refresh", then "push it live … can we make it so that you can also click on another pilot and view their profile
// page?"). One strip of map pictures, your best on the map with the pilot to pass, the tabs in one row, a podium for the top three and
// rows with a bar against #1; on the right the picked run (the board's #1 until you pick one: what they landed, how far you are behind,
// watch it, a beat-this link, the scoring sheet), this week's event, today's K.W.A.D. and the Tricks of the Week. Every pilot's name
// opens their profile (bdPilotOpen), made only from their posted board cards. Board text is other people's: always escaped.
const BD_TIME = ['today', 'yday', 'week', 'month', 'all'];
const bdMeIs = (c, me) => !!c && ((me.id && c.p === me.id) || (me.name && String(c.n).toLowerCase() === String(me.name).toLowerCase()));
const bdNum = v => Number(v || 0).toLocaleString();
// a pilot's name that opens their profile
const bdName = n => `<a href="#" class="bdName" data-pfname="${esc(n)}" title="${esc(n)}'s profile">${esc(n)}</a>`;
const bdWhenWord = tab =>
  ({ today: 'today', yday: 'yesterday', week: 'this week', month: 'this season', all: 'all time' })[tab] || 'this week';
function bdLeftTxt(ms) {
  const left = Math.max(0, ms - Date.now()),
    d = Math.floor(left / 864e5),
    h = Math.floor((left % 864e5) / 36e5),
    m = Math.floor((left % 36e5) / 6e4);
  return d ? `${d}d ${h}h` : `${h}h ${m}m`;
}
function bdTabMeta() {
  const t = lbToday();
  if (BD.tab === 'today') return `resets in ${bdLeftTxt(Date.parse(t + 'T00:00:00Z') + 864e5)}`;
  if (BD.tab === 'week') return `ends in ${bdLeftTxt(Date.parse(bdWeekStart(t) + 'T00:00:00Z') + 7 * 864e5)}`;
  if (BD.tab === 'month') return `season ${t.slice(0, 7)} · ${bdMonthEnd()} day${bdMonthEnd() === 1 ? '' : 's'} left`;
  if (BD.tab === 'yday') return bdDay(t, -1);
  return '';
}
const bdTabsHtml = () =>
  `<div class="bdTabs2">${BD_TABS.map(([k, t]) => (k === 'event' ? '<span class="sep"></span>' : '') + `<button data-bdtab="${k}" class="${BD.tab === k ? 'on' : ''}">${t}</button>`).join('')}<span class="meta">${esc(bdTabMeta())}</span></div>`;
// the strip of maps, each with how many pilots are on its board for the tab's period
function bdMapsHtml(V) {
  const ids = Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden),
    T = window.PW_MAPTHUMBS || {},
    tt = BD_TIME.includes(BD.tab) ? BD.tab : 'today',
    have = !!(LB.runs || BD.data);
  return `<div class="bdMaps">${ids
    .map(id => {
      const n = have ? bdBest(id, bdPeriod(tt)).length : null;
      return `<div class="bdMap${id === V ? ' on' : ''}" data-lbmap="${id}" role="button" tabindex="0" title="${esc(lbMapTitle(id))}"${T[id] ? ` style="background-image:url('${T[id]}')"` : ''}>${id === MAP_ID ? '<span class="here">YOU ARE HERE</span>' : ''}<b>${esc(lbMapTitle(id))}</b><small>${n == null ? (LB.msg ? 'board not reachable' : 'loading…') : `${n} pilot${n === 1 ? '' : 's'} ${bdWhenWord(tt)}`}</small></div>`;
    })
    .join('')}</div>`;
}
// your best on this map for the tab's period, your places, the pilot to pass next
function bdYouHtml(V) {
  const me = { id: telPilot(), name: pilotName() },
    tt = BD_TIME.includes(BD.tab) ? BD.tab : 'week',
    when = bdWhenWord(tt);
  if (!me.name)
    return `<div class="bdYou"><div><div class="k">YOUR BEST</div><div class="num none">No name yet</div></div><div class="bdRiv"><span>Pick a pilot name (Settings → Options) to get on the boards.</span></div></div>`;
  const L = bdBest(V, bdPeriod(tt)),
    i = L.findIndex(c => bdMeIs(c, me)),
    mine = i >= 0 ? L[i] : null;
  const chip = (k, label, of) => {
    if (k !== 'today' && !BD.data) return '';
    const R = bdBest(V, bdPeriod(k)),
      j = R.findIndex(c => bdMeIs(c, me));
    return `<span>${label} <b>${j >= 0 ? '#' + (j + 1) : '–'}</b>${j >= 0 && of ? ` of ${R.length}` : ''}</span>`;
  };
  const ranks = chip('today', 'today', 1) + chip('week', 'this week', 1) + chip('month', 'season') + chip('all', 'all time');
  let riv = '';
  if (i > 0) {
    const up = L[i - 1],
      pct = Math.max(4, Math.min(100, Math.round((100 * mine.s) / Math.max(1, up.s))));
    riv = `<span>Next up: <b>${bdName(up.n)}</b>, ${bdNum(up.s - mine.s + 1)} more to pass</span><div class="bar"><i style="width:${pct}%"></i></div>`;
  } else if (i === 0)
    riv = `<span>You're on top${L.length > 1 ? `, ${bdNum(L[0].s - L[1].s)} ahead of <b>${bdName(L[1].n)}</b>` : ''}.</span>`;
  else if (L.length)
    riv = `<span>Not on this board yet: <b>${bdNum(L[L.length - 1].s)}</b> (${bdName(L[L.length - 1].n)}) gets you on it.</span>`;
  else riv = `<span>Nobody has posted on ${esc(lbMapTitle(V))} ${when}. Yours could be first.</span>`;
  const go =
    V === MAP_ID
      ? `<button class="bdGo" data-act="session" title="Fly a 2:00 Session on this map">${i > 0 ? 'Beat it ▸' : i === 0 ? 'Go again ▸' : 'Fly ▸'}</button>`
      : `<span class="bdElse">You're on ${esc(lbMapTitle(MAP_ID))}: pick this one in Maps to fly it.</span>`;
  return `<div class="bdYou"><div><div class="k">YOUR BEST · ${esc(when.toUpperCase())}</div>${mine ? `<div class="num">${bdNum(mine.s)}<small>${esc(mine.d)}</small></div>` : `<div class="num none">Not on it yet</div>`}</div><div class="mid"><div class="bdRank">${ranks}</div><div class="bdRiv">${riv}</div></div>${go}</div>`;
}
// the board screen's body for map V
function bdBoardHtml(V) {
  const T = bdTrophies(),
    E = bdEventMedals(),
    me = { id: telPilot(), name: pilotName() };
  const beat =
    BD.beat && BD.beat.map === V
      ? `<p class="bdBeat">🎯 ${esc(BD.beat.name)} challenged you: beat <b>${bdNum(BD.beat.score)}</b> on ${esc(lbMapTitle(V))}. Fly a 2:00 Session here.</p>`
      : '';
  if (BD.tab !== 'today' && !BD.data) return beat + `<p class="note">${esc(BD.msg || 'Loading…')}</p>`;
  if (BD.tab === 'today' && !LB.runs && !BD.data) return beat + `<p class="note">${esc(LB.msg || 'Loading…')}</p>`;
  if (BD.tab === 'records') return beat + bdRecords(V, T);
  if (BD.tab === 'me') return beat + bdMe(T);
  if (BD.tab === 'event') return beat + bdEventHtml();
  const L = bdBest(V, bdPeriod(BD.tab)),
    sel = LB.open ? LB.open.id : L[0] && L[0].id;
  if (!L.length)
    return (
      beat +
      `<p class="note bdEmpty">No runs posted on ${esc(lbMapTitle(V))} ${bdWhenWord(BD.tab)}.${BD.tab === 'today' ? ' Fly a 2:00 Session there and post it from the results screen.' : ''}</p>`
    );
  const extra = c =>
    `${c.bg && c.bg.length ? `<span class="mtPinRow">${mtPinsHtml(c.bg, 's')}</span>` : ''}${bdTrophyHtml(c.n, T)}${bdEventMedalHtml(c.n, E)}`;
  const pod = [1, 0, 2]
    .filter(i => L[i])
    .map(i => {
      const c = L[i];
      return `<div class="bdP g${i + 1}${c.id === sel ? ' sel' : ''}${bdMeIs(c, me) ? ' me' : ''}" data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}" title="Click for the run"><div class="m">${BD_MEDAL[i]}</div><div class="n">${badgeHtml(c.n)}${bdName(c.n)}${bdMeIs(c, me) ? ' <small>you</small>' : ''}</div><div class="x">${extra(c)}</div><div class="s">${bdNum(c.s)}</div><div class="ch">${bdChips(c)}</div><div class="bt">${c.bt && c.bt[0] ? `best trick ${esc(c.bt[0])}` : c.tr && c.tr.length ? `${c.tr.length} tricks` : ''}${BD.tab !== 'today' ? ` · ${esc(c.d.slice(5))}` : ''}</div></div>`;
    })
    .join('');
  const top = Math.max(1, L[0].s);
  const rows = L.slice(3, 100)
    .map(
      (c, k) =>
        `<div class="bdR${c.id === sel ? ' sel' : ''}${bdMeIs(c, me) ? ' me' : ''}" data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}" title="Click for the run"><span class="p">${k + 4}</span><span class="nm">${badgeHtml(c.n)}${bdName(c.n)}${bdMeIs(c, me) ? ' <small>you</small>' : ''}${extra(c)}<span class="bdChips">${bdChips(c)}</span>${BD.tab !== 'today' && BD.tab !== 'yday' ? `<small class="bdWhen">${esc(c.d.slice(5))}</small>` : ''}</span><span class="gb"><i style="width:${Math.max(2, Math.round((100 * c.s) / top))}%"></i></span><span class="s">${bdNum(c.s)}</span><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></div>`
    )
    .join('');
  return (
    beat +
    `<div class="bdPod">${pod}</div>` +
    (rows
      ? `<div class="bdRows"><div class="bdR head"><span>#</span><span>PILOT</span><span>VS #1</span><span>SCORE</span><span></span></div>${rows}</div>`
      : '')
  );
}
// the picked run (the board's #1 until one is picked): from its board card, and its scoring sheet when loaded
function bdRunCard(V) {
  const me = { id: telPilot(), name: pilotName() },
    R = LB.open,
    tt = BD_TIME.includes(BD.tab) ? BD.tab : 'today',
    L = BD.data || LB.runs ? bdBest(V, bdPeriod(tt)) : [];
  let c = R ? bdCards().find(x => x.id === R.id) : L[0];
  if (!c && R && R.run) {
    const p = R.run;
    c = { id: R.id, d: R.day || LB.day || lbToday(), n: p.name, s: p.score, m: p.map, tr: [] };
  }
  if (!c) {
    if (R && R.loading) return '<div class="bdRun"><p class="note">Loading the run…</p></div>';
    if (R && R.error) return `<div class="bdRun"><p class="note">${esc(R.error)}</p></div>`;
    return `<div class="bdRun"><div class="k">PICK A RUN</div><p class="note">Click any run on the board to see what was landed, watch it, or send a link to beat it.</p></div>`;
  }
  const mine = bdMeIs(c, me),
    head = R ? `PICKED RUN · ${c.d}` : `#1 ${bdWhenWord(tt).toUpperCase()} · ${c.d}`,
    tr = [...new Set((c.tr || []).map(t => S.canonTrick(t)))];
  const sub = [
    bdVerified(c.id) ? '✓ verified' : '',
    c.k ? `K.W.A.D. ${Math.min(4, c.k)}/4` : '',
    c.cb ? `best combo ${bdNum(c.cb)}${c.cn ? ` (${c.cn})` : ''}` : '',
    c.g ? `${c.g} gap${c.g === 1 ? '' : 's'}` : '',
    c.m !== V ? lbMapTitle(c.m) : ''
  ].filter(Boolean);
  let vs = '';
  if (mine) vs = `<div class="bdVs">This is your run.</div>`;
  else if (me.name && c.m === V) {
    const myL = bdBest(V, bdPeriod(tt)),
      my = myL.find(x => bdMeIs(x, me)) || bdBest(V, () => true).find(x => bdMeIs(x, me));
    if (my) {
      const d = c.s - my.s,
        mt = new Set((my.tr || []).map(t => S.canonTrick(t))),
        miss = tr.filter(t => !mt.has(t)).slice(0, 3);
      vs = `<div class="bdVs">${d > 0 ? `You're <b>${bdNum(d)}</b> behind` : d < 0 ? `You're <b>${bdNum(-d)}</b> ahead` : "You're level"}${my.d !== c.d ? ` (your best ${myL.includes(my) ? bdWhenWord(tt) : 'here'}: ${bdNum(my.s)})` : ''}.${miss.length ? ` They landed ${miss.map(t => `<b>${esc(t)}</b>`).join(', ')}; your run had ${miss.length > 1 ? 'none of those' : 'no ' + esc(miss[0])}.` : ''}</div>`;
    }
  }
  let sheet;
  if (R && R.id === c.id) {
    if (R.loading) sheet = '<p class="note">Loading the scoring sheet…</p>';
    else if (R.error) sheet = `<p class="note">${esc(R.error)}</p>`;
    else if (R.run) {
      const p = R.run,
        Tt = p.totals || {},
        list = Array.isArray(p.sheet) ? p.sheet.slice(0, 400) : [];
      sheet = `<p class="note">${p.m3d ? 'Flown in 3D mode · ' : ''}${Tt.trick != null ? `trick score ${bdNum(Tt.trick)} × switch ${esc(Tt.switchMult)} + K.W.A.D. ${bdNum(Tt.kwad)}` : ''}${Tt.streak != null ? ` · max streak ×${esc(Tt.streak)}` : ''}${Tt.obstacles != null ? ` · obstacles ${esc(Tt.obstacles)}` : ''}</p><ol class="lbSheet">${list.map(x => `<li>${esc(x.name)}${x.obstacle ? ' <small>' + esc(x.obstacle) + '</small>' : ''} <span class="${/^[A-Z]+$/.test(x.exec) ? x.exec : ''}">${esc(x.exec)}</span> +${bdNum(x.net)}</li>`).join('') || '<li>no scoring sheet</li>'}</ol>`;
    }
  } else sheet = `<button class="bdSheetBtn" data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}">Scoring sheet ▾</button>`;
  return `<div class="bdRun"><div class="k">${esc(head)}</div><h4><span class="who">${badgeHtml(c.n)}${bdName(c.n)}</span><span class="sc">${bdNum(c.s)}</span></h4>${sub.length ? `<div class="sub">${sub.map(esc).join(' · ')}</div>` : ''}${c.bt && c.bt[0] ? `<div class="bdBt">Best trick <b>${esc(c.bt[0])}</b>${c.bt[1] ? ` +${bdNum(c.bt[1])}` : ''}</div>` : ''}${
    tr.length
      ? `<div class="bdTr">${tr
          .slice(0, 12)
          .map(t => `<i>${esc(t)}</i>`)
          .join('')}${tr.length > 12 ? `<i class="more">+${tr.length - 12} more</i>` : ''}</div>`
      : ''
  }${vs}<div class="bdBtns"><button class="pri" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}">▶ Watch the run</button><button data-bdbeat="${esc(c.id)}" data-bdday="${esc(c.d)}" title="A link that opens this run on the board, for someone to beat">🔗 Beat this link</button></div><div class="bdSheet">${sheet}</div></div>`;
}
function bdSideHtml(V) {
  const ev = bdEventNow(),
    me = { id: telPilot(), name: pilotName() };
  let evl = '';
  if (ev) {
    let place = '';
    if (BD.data && me.name) {
      const L = S.eventStandings(ev, bdCards()),
        i = L.findIndex(x => bdMeIs(x.c, me));
      place = i >= 0 ? ` · you're <b>#${i + 1}</b>` : L.length ? ` · ${bdName(L[0].c.n)} leads` : ' · nobody yet';
    }
    evl = `<div class="bdEv" data-bdtab="event" title="Open the event">🏁 <b>${esc(ev.name)}</b>${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''}${place}<small>${bdEventLeft(ev)}</small></div>`;
  }
  const k = S.dailyKwad(V, kwadDay());
  return `${bdRunCard(V)}${evl}${k ? `<div class="kwadBox"><small>TODAY'S K.W.A.D. ON ${esc(lbMapTitle(V)).toUpperCase()} · ALL FOUR +3,000</small>${kwadHtml(k)}</div>` : ''}<div class="kwadBox">${totwHtml()}</div>`;
}
function bdPage() {
  const el = $('#lbPanel');
  if (!el) return;
  const V = S.MAPS[LB.view] ? LB.view : MAP_ID;
  el.innerHTML = `<div class="bdTop"><h2>LEADERBOARDS</h2><button class="bdInfo${BD.info ? ' on' : ''}" data-bdinfo>ⓘ how scores and ✓ verified work</button><button class="bdRef" data-lb="refresh" title="Refresh">↻</button><button class="bdBack" data-lb="close">◂ Back</button></div>
    ${BD.info ? `<p class="note bdInfoTxt">Best 2:00 Session per pilot. Days start at 00:00 UTC, weeks on Monday, seasons on the 1st. Scores are what each player's game reported; ✓ verified means the weekly check re-flew the replay and got the same tricks. Click a run to see how it was scored and watch it, and a pilot's name for their profile. ← → change the map.</p>` : ''}
    ${bdMapsHtml(V)}
    <div class="bdBody"><div class="bdMain">${bdYouHtml(V)}${bdTabsHtml()}${bdBoardHtml(V)}</div><div class="bdSide">${bdSideHtml(V)}</div></div>`;
}

// ============================================================ A pilot's profile, from their posted runs (bob, 2026-12-12)
function bdPilotOpen(name) {
  name = String(name || '').slice(0, 60);
  if (!name) return;
  const vis = [...document.querySelectorAll('.screen')].find(s => !s.classList.contains('hide'));
  if (!BD.pilot || (vis && vis.id !== 'pilotScreen')) BD.pilotFrom = vis ? '#' + vis.id : '#lbScreen';
  BD.pilot = name;
  show('#pilotScreen');
  bdPilotRender();
  const el = $('#pilotScreen .panel');
  if (el) el.scrollTop = 0;
  Promise.all([bdLoad(), LB.runs ? null : lbLoad(lbToday())]).then(bdPilotRender);
}
function bdPilotRender() {
  const el = $('#pilotPanel');
  if (el && BD.pilot) el.innerHTML = bdPilotHtml(BD.pilot);
}
function bdPilotHtml(name) {
  const key = name.toLowerCase(),
    me = { id: telPilot(), name: pilotName() },
    isMe = !!me.name && me.name.toLowerCase() === key,
    back = `<button class="bdBack" data-bdpback>◂ Back</button>`;
  const all = bdCards()
    .filter(c => String(c.n).toLowerCase() === key)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.at || 0) - (b.at || 0)));
  const head = sub =>
    `<div class="pfHead">${badgeHtml(name, true)}<div><h2>${esc(name)}</h2><div class="pfSub">${sub}</div></div>${isMe ? '<button data-bdmy title="Your practice list, badges and dashboard">My profile ▸</button>' : ''}${back}</div>`;
  if (!all.length)
    return (
      head(!BD.data && !LB.runs ? esc(BD.msg || LB.msg || 'Loading…') : 'No posted 2:00 Sessions yet.') +
      `<p class="note">${isMe ? 'Fly a 2:00 Session and post it from the results screen: it shows up here and on the boards.' : 'Only runs posted to the leaderboards show here.'}</p>`
    );
  const T = bdTrophies()[key] || [],
    E = bdEventMedals()[key] || [],
    last = all[all.length - 1],
    pins = [...all].reverse().find(c => c.bg && c.bg.length),
    maps = [...new Set(all.map(c => c.m))].filter(m => S.MAPS[m]),
    best = all.reduce((a, c) => (c.s > a.s ? c : a)),
    wk = all.filter(bdPeriod('week')).length,
    kw = all.filter(c => c.k >= 4).length,
    cb = all.reduce((a, c) => ((c.cb || 0) > ((a && a.cb) || 0) ? c : a), null),
    bt = all.reduce((a, c) => (c.bt && c.bt[1] > ((a && a.bt && a.bt[1]) || 0) ? c : a), null),
    ver = all.filter(c => bdVerified(c.id)).length;
  const stat = (k, v, n, cls) =>
    `<div class="mtSt"><div class="k">${k}</div><div class="v${cls ? ' ' + cls : ''}">${v}</div><div class="n">${n}</div></div>`;
  const sub = `${all.length} run${all.length === 1 ? '' : 's'} posted since ${esc(all[0].d)} · ${maps.length} map${maps.length === 1 ? '' : 's'} · last flew ${esc(last.d)}${pins ? ` <span class="mtPinRow" title="Pinned badges">${mtPinsHtml(pins.bg, 's')}</span>` : ''}`;
  const stats = `<div class="mtStats">${stat('BEST SESSION', bdNum(best.s), `${esc(lbMapTitle(best.m))} · ${esc(best.d)}`)}${stat('RUNS POSTED', all.length, `${wk} this week${ver ? ` · ${ver} ✓ verified` : ''}`)}${stat('K.W.A.D. COMPLETE', kw, 'all four letters in one run')}${stat('BIGGEST COMBO', cb ? bdNum(cb.cb) : '—', cb ? `${cb.cn || '?'} tricks · ${esc(lbMapTitle(cb.m))}` : 'runs from 2026-12-02 on')}${stat('BEST SINGLE TRICK', bt ? esc(bt.bt[0].toUpperCase()) : '—', bt ? `+${bdNum(bt.bt[1])} · ${esc(lbMapTitle(bt.m))}` : '', 'mtWord')}${stat('TROPHIES', T.length + E.length, `${T.length} season · ${E.length} event`)}</div>`;
  const perMap = maps
    .map(m => {
      const L = all.filter(c => c.m === m),
        pb = L.reduce((a, c) => (c.s > a.s ? c : a)),
        rA = bdBest(m, () => true).findIndex(c => String(c.n).toLowerCase() === key) + 1,
        rW = bdBest(m, bdPeriod('week')).findIndex(c => String(c.n).toLowerCase() === key) + 1;
      return `<tr data-bdgo="${esc(m)}" data-bdid="${esc(pb.id)}" data-bdday="${esc(pb.d)}" title="Open it on the board"><td>${esc(lbMapTitle(m))}</td><td>${bdNum(pb.s)} <span class="bdChips">${bdChips(pb)}</span></td><td>#${rA || '—'} all time${rW ? ` · #${rW} this week` : ''}</td><td><small>${L.length} run${L.length > 1 ? 's' : ''} · ${esc(pb.d)}</small></td></tr>`;
    })
    .join('');
  const cnt = {};
  for (const c of all) for (const t of new Set((c.tr || []).map(x => S.canonTrick(x)))) cnt[t] = (cnt[t] || 0) + 1;
  const tricks = Object.entries(cnt)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 18);
  let h2h = '';
  if (!isMe && me.name) {
    const mineAll = bdCards().filter(c => bdMeIs(c, me)),
      rows = maps
        .map(m => {
          const a = all.filter(c => c.m === m).reduce((x, c) => (c.s > x.s ? c : x), { s: 0 }),
            b = mineAll.filter(c => c.m === m).reduce((x, c) => (c.s > x.s ? c : x), { s: 0 });
          if (!b.s) return '';
          const d = b.s - a.s;
          return `<div class="pfVs"><span>${esc(lbMapTitle(m))}</span><span>${bdNum(a.s)}</span><span>${bdNum(b.s)}</span><span class="${d >= 0 ? 'up' : 'dn'}">${d >= 0 ? '+' : '−'}${bdNum(Math.abs(d))}</span></div>`;
        })
        .filter(Boolean);
    if (rows.length)
      h2h = `<div class="mtChart"><div class="k">HEAD TO HEAD · BEST ON EACH MAP</div><div class="pfVs hd"><span></span><span>${esc(name)}</span><span>you</span><span></span></div>${rows.join('')}</div>`;
  }
  const recent = all
    .slice(-12)
    .reverse()
    .map(
      c =>
        `<div class="pfRr"><span>${esc(c.d)}</span><span>${esc(lbMapTitle(c.m))}<span class="bdChips">${bdChips(c)}</span></span><span class="sc">${bdNum(c.s)}</span><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></div>`
    )
    .join('');
  const medals = [
    ...T.map(x => `<span>${BD_MEDAL[x.place - 1]} <b>${esc(lbMapTitle(x.map))}</b> season ${esc(x.mo)}</span>`),
    ...E.map(x => `<span>${BD_MEDAL[x.place - 1]} <b>${esc(x.name)}</b>${x.map ? ' ' + esc(lbMapTitle(x.map)) : ''} ${esc(x.week)}</span>`)
  ];
  return `${head(sub)}<div class="mtCols"><div>${stats}
    <div class="mtChart"><div class="k">POSTED SCORES · LAST ${Math.min(30, all.length)}</div>${all.length > 1 ? mtChart(all.map(c => ({ s: c.s }))).replace('each session', 'each posted run') : '<p class="note">One posted run so far.</p>'}</div>
    <h3>Best on each map</h3><table class="lbT bdRec pfMaps">${perMap}</table>
    ${medals.length ? `<h3>Trophies and medals</h3><div class="bdFirsts">${medals.join('')}</div>` : ''}</div>
    <div>${h2h}<div class="mtChart"><div class="k">TRICKS LANDED MOST · RUNS WITH EACH</div>${tricks.length ? `<div class="pfTricks">${tricks.map(([t, n]) => `<i data-kwt="${esc(t)}" title="What is a ${esc(t)}?">${esc(t)} <b>${n}</b></i>`).join('')}</div>` : '<p class="note">Runs posted before 2026-12-01 do not list their tricks.</p>'}</div>
    <div class="mtRecent"><div class="k">RECENT RUNS</div>${recent}</div></div></div>
    <p class="bdNoteSm">Made from ${esc(name)}'s posted 2:00 Sessions on the leaderboards (one row per pilot name). Badges, practice lists and unposted runs stay in each pilot's own game.</p>`;
}
document.addEventListener(
  'click',
  e => {
    const a = e.target.closest('[data-pfname]');
    if (!a) return;
    e.preventDefault();
    e.stopPropagation();
    bdPilotOpen(a.dataset.pfname);
  },
  true
);
document.addEventListener('click', e => {
  if (e.target.closest('[data-bdinfo]')) {
    BD.info = !BD.info;
    lbRender();
    return;
  }
  if (e.target.closest('[data-bdmy]')) {
    openMyTricks();
    return;
  }
  if (e.target.closest('[data-bdpback]')) {
    const to = BD.pilotFrom && BD.pilotFrom !== '#pilotScreen' ? BD.pilotFrom : '#lbScreen';
    BD.pilot = null;
    show(to);
    if (to === '#lbScreen') lbRender();
    if (to === '#mainMenu' && typeof homeRender === 'function') homeRender();
    return;
  }
  const g = e.target.closest('[data-bdgo]');
  if (g && !e.target.closest('[data-lbplay]') && S.MAPS[g.dataset.bdgo]) {
    BD.pilot = null;
    BD.tab = 'all';
    store.set('lbTab', BD.tab);
    if (!LB.from) LB.from = 'menu';
    LB.view = g.dataset.bdgo;
    show('#lbScreen');
    lbPick(g.dataset.bdid, g.dataset.bdday);
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && BD.pilot && !$('#pilotScreen').classList.contains('hide')) {
    const b = $('#pilotPanel [data-bdpback]');
    if (b) b.click();
  }
});

function bdCount(V) {
  return bdBest(V, bdPeriod(BD.tab === 'records' || BD.tab === 'me' || BD.tab === 'event' ? 'today' : BD.tab)).length;
}
// a "beat this" link: the game opens on the board with that run picked
function bdBeatLink(day, id) {
  return `${location.origin}${location.pathname}#beat=${day}~${id}`;
}
async function bdCopyBeat(day, id, btn) {
  const u = bdBeatLink(day, id);
  try {
    if (navigator.share && /Mobi|Android|iPhone|iPad/.test(navigator.userAgent))
      await navigator.share({ title: 'Beat my run in Open Pro Whooper', url: u });
    else await navigator.clipboard.writeText(u);
    if (btn) btn.textContent = '✓ Link copied: send it to whoever should beat it';
  } catch {
    prompt('Copy this link:', u);
  }
}
setTimeout(async () => {
  const m = /#beat=(\d{4}-\d\d-\d\d)~([A-Za-z0-9_-]{10,140})/.exec(location.hash || '');
  if (!m || !lbBase()) return;
  history.replaceState(null, '', location.pathname + location.search);
  try {
    const r = await fetch(`${lbBase()}/run?day=${m[1]}&id=${encodeURIComponent(m[2])}`);
    if (!r.ok) throw 0;
    const run = lbNorm(await r.json());
    if (!run || typeof run.name !== 'string' || !S.MAPS[run.map]) throw 0;
    BD.beat = { day: m[1], id: m[2], name: run.name, score: run.score, map: run.map };
    store.set('lbBeat', BD.beat);
    lbOpen('menu');
    LB.view = run.map;
    LB.day = m[1];
    LB.open = { id: m[2], run, day: m[1] };
    lbRender();
  } catch {
    lbOpen('menu');
    LB.open = { id: m[2], error: 'That challenge link did not work: the run may be gone.' };
    lbRender();
  }
}, 1200);
BD.beat = store.get('lbBeat', null);
// after a session: did you beat the challenge?
function bdBeatNote(L) {
  const B = BD.beat;
  if (!B || !L || B.map !== L.map) return '';
  if (L.total > B.score)
    return `<p class="bdBeat won">🎯 You beat ${esc(B.name)}'s ${Number(B.score).toLocaleString()}! Post it and send them a link back.</p>`;
  return `<p class="bdBeat">🎯 ${esc(B.name)}'s ${Number(B.score).toLocaleString()} still stands: ${(B.score - L.total + 1).toLocaleString()} more.</p>`;
}
// yesterday's champions, for the main menu's news box (this week's event has its own line under the menu's board since 2026-12-12)
async function bdChampions() {
  const d = await bdLoad();
  const y = bdDay(lbToday(), -1),
    ids = Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden);
  const L = d ? ids.map(m => [m, bdBest(m, c => c.d === y)[0]]).filter(x => x[1]) : [];
  const el = $('#menuNews'),
    box = $('#menuChamps'),
    txt = $('#menuNewsText');
  if (!el || !L.length) return;
  const html = `<b>Yesterday's champions</b> ${L.map(([m, c]) => `<span>🥇 ${esc(lbMapTitle(m))}: ${esc(c.n)} ${c.s.toLocaleString()}</span>`).join(' · ')}`;
  if (txt && !txt.textContent.trim())
    txt.innerHTML = html.replace('<b>', '<i>').replace('</b>', '</i>'); // no news: the champions are the line
  else if (box) box.innerHTML = html;
  el.classList.remove('hide');
}
setTimeout(bdChampions, 2500);
document.addEventListener('click', e => {
  const t = e.target.closest('[data-bdtab]');
  if (t) {
    BD.tab = t.dataset.bdtab;
    store.set('lbTab', BD.tab);
    LB.open = null;
    lbRender();
    if (BD.tab !== 'today') bdLoad().then(lbRender);
    return;
  }
  const b = e.target.closest('[data-bdbeat]');
  if (b) bdCopyBeat(b.dataset.bdday, b.dataset.bdbeat, b);
});
