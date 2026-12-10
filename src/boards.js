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
  tab: store.get('lbTab', 'today'),
  beat: null
};
const BD_TABS = [
  ['today', 'Today'],
  ['yday', 'Yesterday'],
  ['week', 'This week'],
  ['event', 'Event'],
  ['month', 'Season'],
  ['all', 'All time'],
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
function bdRows(cards, me, T) {
  const E = bdEventMedals();
  return cards
    .slice(0, 100)
    .map((c, i) => {
      const podium = i < 3 ? ' pod pod' + (i + 1) : '';
      return `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}" class="${me && (c.p === me.id || c.n === me.name) ? 'me' : ''}${podium}" title="Click for the scoring sheet and the replay"><td>${i < 3 ? BD_MEDAL[i] : i + 1}</td><td>${badgeHtml(c.n)}${esc(c.n)}${c.bg && c.bg.length ? `<span class="mtPinRow">${mtPinsHtml(c.bg, 's')}</span>` : ''}${bdTrophyHtml(c.n, T)}${bdEventMedalHtml(c.n, E)}<span class="bdChips">${bdChips(c)}</span>${BD.tab !== 'today' && BD.tab !== 'yday' ? `<small class="bdWhen">${esc(c.d.slice(5))}</small>` : ''}</td><td>${Number(c.s).toLocaleString()}</td><td class="lbPlayC"><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></td></tr>`;
    })
    .join('');
}
// the line above the table: who to beat next
function bdRival(cards, me) {
  const i = cards.findIndex(c => c.p === me.id || c.n === me.name);
  if (!me.name) return '';
  if (i < 0)
    return cards.length
      ? `<p class="bdRival">You're not on this board yet: ${esc(cards[cards.length - 1].n)}'s ${cards[cards.length - 1].s.toLocaleString()} gets you on it.</p>`
      : '';
  if (i === 0)
    return cards.length > 1
      ? `<p class="bdRival top">You're on top, ${(cards[0].s - cards[1].s).toLocaleString()} ahead of ${esc(cards[1].n)}.</p>`
      : `<p class="bdRival top">You're on top.</p>`;
  const up = cards[i - 1];
  return `<p class="bdRival">Next up: <b>${esc(up.n)}</b>, ${(up.s - cards[i].s + 1).toLocaleString()} more to pass them (you're #${i + 1}).</p>`;
}
// records on one map: all time, plus today's "first to land"
function bdRecords(V, T) {
  const all = bdCards().filter(c => c.m === V);
  if (!all.length) return `<p class="note">No runs on ${esc(lbMapTitle(V))} yet.</p>`;
  const top = (f, ok) => all.filter(c => ok(c)).sort((a, b) => f(b) - f(a) || a.at - b.at)[0];
  const rec = (title, c, val) =>
    c
      ? `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}"><td>${title}</td><td>${badgeHtml(c.n)}${esc(c.n)}${bdTrophyHtml(c.n, T)}</td><td>${val}</td><td><small>${esc(c.d)}</small></td></tr>`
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
    ${firsts.size ? `<div class="bdFirsts">${[...firsts].map(([t, c]) => `<span><b>${esc(t)}</b> ${esc(c.n)}</span>`).join('')}</div>` : '<p class="note">Nothing landed here yet today. The first trick of each kind gets its name here.</p>'}`;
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
      return `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}" class="${c.p === me.id || (me.name && c.n === me.name) ? 'me' : ''}${podium}" title="Click for the scoring sheet and the replay"><td>${i < 3 ? BD_MEDAL[i] : i + 1}</td><td>${badgeHtml(c.n)}${esc(c.n)}${bdTrophyHtml(c.n, T)}${bdEventMedalHtml(c.n, E)}<small class="bdWhen">${esc(lbMapTitle(c.m))} · ${esc(c.d.slice(5))}</small></td><td>${bdEventVal(ev, v)}${ev.id !== 'map' && ev.id !== 'clean' ? `<small class="bdWhen">${Number(c.s).toLocaleString()} pts</small>` : ''}</td><td class="lbPlayC"><button class="lbPlay" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></td></tr>`;
    })
    .join('');
  const past = [];
  for (let j = 1; j <= 4 && ev.k - j >= 0; j++) {
    const p = bdEventNow(new Date(Date.parse(ev.week + 'T00:00:00Z') - j * 6048e5));
    if (!p) continue;
    const top = S.eventStandings(p, bdCards()).slice(0, 3);
    past.push(
      `<p><small>${esc(p.week.slice(5))}</small> <b>${esc(p.name)}</b>${p.map ? ` on ${esc(lbMapTitle(p.map))}` : ''}: ${top.length ? top.map((x, i) => `${BD_MEDAL[i]} ${esc(x.c.n)} ${bdEventVal(p, x.v)}`).join(' · ') : 'nobody posted'}</p>`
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
// the board screen's body for map V
function bdBoardHtml(V) {
  const T = bdTrophies(),
    me = { id: telPilot(), name: pilotName() };
  const beat =
    BD.beat && BD.beat.map === V
      ? `<p class="bdBeat">🎯 ${esc(BD.beat.name)} challenged you: beat <b>${Number(BD.beat.score).toLocaleString()}</b> on ${esc(lbMapTitle(V))}. Fly a 2:00 Session here.</p>`
      : '';
  if (BD.tab !== 'today' && !BD.data) return beat + `<p class="note">${esc(BD.msg || 'Loading…')}</p>`;
  if (BD.tab === 'records') return beat + bdRecords(V, T);
  if (BD.tab === 'me') return beat + bdMe(T);
  if (BD.tab === 'event') return beat + bdEventHtml();
  const cards = bdBest(V, bdPeriod(BD.tab)),
    when = { today: 'today', yday: 'yesterday', week: 'this week', month: 'this season', all: 'yet' }[BD.tab],
    head =
      BD.tab === 'month'
        ? `<p class="note">Season ${esc(lbToday().slice(0, 7))}: ends in ${bdMonthEnd()} day${bdMonthEnd() === 1 ? '' : 's'} (UTC). The top three on each map keep a 🏆.</p>`
        : BD.tab === 'week'
          ? `<p class="note">Since Monday ${esc(bdWeekStart(lbToday()))} (UTC).</p>`
          : '';
  return (
    beat +
    head +
    bdRival(cards, me) +
    (cards.length
      ? `<table class="lbT"><tr><th>#</th><th>Pilot</th><th>Score</th><th></th></tr>${bdRows(cards, me, T)}</table>`
      : `<p class="note">No runs posted on ${esc(lbMapTitle(V))} ${when}.${BD.tab === 'today' ? ' Fly a 2:00 Session there and post it from the results screen.' : ''}</p>`)
  );
}
const bdTabsHtml = () =>
  `<div class="bdTabs">${BD_TABS.map(([k, t]) => `<button data-bdtab="${k}" class="${BD.tab === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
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
// yesterday's champions, for the main menu's news box
async function bdChampions() {
  const d = await bdLoad();
  const y = bdDay(lbToday(), -1),
    ids = Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden);
  const L = d ? ids.map(m => [m, bdBest(m, c => c.d === y)[0]]).filter(x => x[1]) : [];
  const el = $('#menuNews'),
    box = $('#menuChamps'),
    ev = bdEventNow(),
    lead = ev && d ? S.eventStandings(ev, bdCards())[0] : null;
  if (!el || (!L.length && !ev)) return;
  const html =
    (ev
      ? `<span class="bdEvLine">🏁 <b>This week: ${esc(ev.name)}</b>${ev.map ? ` on ${esc(lbMapTitle(ev.map))}` : ''} · ${lead ? `${esc(lead.c.n)} leads with ${bdEventVal(ev, lead.v)}` : d ? 'nobody yet' : 'standings on the Leaderboards'} · ${bdEventLeft(ev)}</span><br>`
      : '') +
    (L.length
      ? `<b>Yesterday's champions</b> ${L.map(([m, c]) => `<span>🥇 ${esc(lbMapTitle(m))}: ${esc(c.n)} ${c.s.toLocaleString()}</span>`).join(' · ')}`
      : '');
  if (box) box.innerHTML = html;
  else el.insertAdjacentHTML('beforeend', `<p id="menuChamps">${html}</p>`);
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
