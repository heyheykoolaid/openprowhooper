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
  tab: 'week',
  beat: null,
  info: false,
  pilot: null,
  pilotFrom: null,
  more: false,
  mapOpen: false,
  sheet: false,
  foot: null,
  pfAll: false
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
function bdBest(V, keep, cards = bdCards()) {
  const best = new Map();
  for (const c of cards) {
    if (c.m !== V || !keep(c)) continue;
    const k = String(c.n).toLowerCase(), // one row per pilot NAME, as everywhere on the board (a pilot on two devices has two ids)
      b = best.get(k);
    if (!b || c.s > b.s) best.set(k, c);
  }
  return [...best.values()].sort((a, b) => b.s - a.s || a.at - b.at);
}
// Same posted cards, callsign matching and tie order as the actual leaderboard.
function bdPilotRanks(name, preferred) {
  if (!BD.data || !name) return null;
  const key = name.toLowerCase(), cards = bdCards(), mine = c => String(c.n).toLowerCase() === key;
  const groups = new Map();
  for (const c of cards) {
    if (!Object.hasOwn(S.MAPS, c.m)) continue;
    if (!groups.has(c.m)) groups.set(c.m, []);
    groups.get(c.m).push(c);
  }
  const standing = list => {
    const i = list.findIndex(mine);
    return i < 0 ? null : {place:i+1, total:list.length, run:list[i]};
  };
  const maps = [];
  for (const [map, runs] of groups) {
    if (!runs.some(mine)) continue;
    const row = {map};
    for (const tab of ['week','month','all']) row[tab] = standing(bdBest(map, bdPeriod(tab), runs));
    maps.push(row);
  }
  maps.sort((a,b) => Number(b.map===preferred)-Number(a.map===preferred) ||
    (a.week?.place ?? Infinity)-(b.week?.place ?? Infinity) || a.all.place-b.all.place ||
    b.all.run.s-a.all.run.s);
  const ev = bdEventNow();
  const event = ev && standing(S.eventStandings(ev,cards).map(x=>x.c));
  return {maps, event:event && {...event,name:ev.name}};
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
// Count flights featuring each trick, so a single run full of Rolls can't dominate.
function bdSignatures(lists) {
  const counts = new Map();
  for (const names of lists) {
    const set = new Set();
    for (const n of names) if (typeof n === 'string' && n) set.add(S.canonTrick(n));
    for (const t of set) counts.set(t,(counts.get(t)||0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,5);
}
function bdToggleTarget(id) {
  const c = id && bdCards().find(x=>x.id===id);
  if (id && !c) return false;
  BD.beat = !id || BD.beat?.id===id ? null : {day:c.d,id:c.id,name:c.n,score:c.s,map:c.m};
  store.set('lbBeat',BD.beat);
  return true;
}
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
// A mode belongs to the displayed run, never to the pilot.
const bdKnown3D = new Set();
function bdModeChip(c) {
  return c && (c.x===1 || c.m3d || bdKnown3D.has(c.id))
    ? '<i class="bdChip bd3D" title="Flown in 3D mode">3D</i>' : '';
}
function bdChips(c) {
  if (!c) return '';
  const out = [];
  if (bdModeChip(c)) out.push(bdModeChip(c));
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
      ? `<tr data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}"><td>${title}</td><td>${badgeHtml(c.n)}${bdName(c.n)}${bdModeChip(c)}${bdTrophyHtml(c.n, T)}</td><td>${val}</td><td><small>${esc(c.d)}</small></td></tr>`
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
    ${firsts.size ? `<div class="bdFirsts">${[...firsts].map(([t, c]) => `<span><b>${esc(t)}</b> ${bdName(c.n)}${bdModeChip(c)}</span>`).join('')}</div>` : '<p class="note">Nothing landed here yet today. The first trick of each kind gets its name here.</p>'}`;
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
    <h3>Trophies</h3>${tr.length ? trShelf(tr.map(x => ({ ...trAwardSeason(x, me.name, psMedal(4 - x.place)), own: true }))) : '<p class="note">None yet. The top three on each map when a month (a season) ends keep a trophy.</p>'}
    <h3>Event trophies</h3>${em.length ? trShelf(em.map(x => ({ ...trAwardEvent(x, me.name, psCup(['', 'weekly/gold', 'weekly/silver', 'weekly/bronze'][x.place])), own: true }))) : '<p class="note">None yet. The top three of each weekly event keep a trophy.</p>'}`;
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
// Match the event's actual scoring unit. Letters and tricks use session points as a tie-break.
function bdSpotlight(ev) {
  const list = S.eventStandings(ev, bdCards()),
    me = homeMe();
  const i = list.findIndex(x => bdMeIs(x.c, me)),
    mine = list[i],
    next = list[i - 1];
  const V = ev.map || deskPreview || MAP_ID;
  const title = ev.map ? lbMapTitle(V) : ev.name;
  const thumb = window.PW_MAPTHUMBS?.[V];
  let target = list.length ? 'Post a session to join the board' : 'Set the first score';
  if (i === 0) target = 'You lead this week';
  if (next) {
    const gap = next.v - mine.v + 1;
    target = ['totw', 'kwad'].includes(ev.id)
      ? 'Next up · ' + esc(next.c.n) + ' · ' + bdEventVal(ev, next.v)
      : bdNum(gap) + ' ' + (gap === 1 ? 'point' : 'points') + ' to take #' + i;
  }
  const fly = mode === 'menu' && menuMaps().some(m => m.id === V && !m.hidden && !m.owner);
  return `<section class="bdSpot" ${thumb ? `style="--shot:url('${thumb}')"` : ''}>
    <div><small>${esc(ev.map ? ev.name : 'Weekly event')} · ${bdEventLeft(ev)}</small>
    <h3>${esc(title)}</h3><div class="bdTarget">${target}</div></div>
    <div class="bdTicket"><small>${mine ? 'Your rank' : 'Pilots'}</small>
    <strong>${mine ? '#' + (i + 1) : list.length}</strong><span>${mine ? bdEventVal(ev, mine.v) : 'This week'}</span></div>
    ${fly ? `<button data-eventfly="${esc(V)}">Fly event</button>` : ''}
  </section>`;
}
document.addEventListener('click', e => {
  const fly = e.target.closest('[data-eventfly]');
  if (fly && mode === 'menu') deskLaunch(fly.dataset.eventfly, 'session');
});
function bdEventHead(ev, list, me) {
  const V = ev.map || deskPreview || MAP_ID;
  const fly = mode === 'menu' && menuMaps().some(m => m.id === V && !m.hidden && !m.owner);
  const rank = list.findIndex(x => bdMeIs(x.c,me));
  const next = list[rank-1];
  const prompt = rank < 0 ? 'Post a qualifying session to join' : rank === 0 ? 'You lead this week' :
    `#${rank+1} · Next up: ${esc(next.c.n)} · ${bdEventVal(ev,next.v)}`;
  return `<section class="bdWeekly">
    <div><small>WEEKLY EVENT · ${esc(bdEventLeft(ev))} · ${list.length} PILOT${list.length===1?'':'S'}</small>
    <h3>${esc(ev.name)}${ev.map?' · '+esc(lbMapTitle(ev.map)):''}</h3>
    <div>${esc(S.eventWhat(ev,ev.map?lbMapTitle(ev.map):''))} ${ev.id==='totw'?ev.totw.map(esc).join(' · '):''}</div>
    <div class="bdDates">${esc(ev.week)} – ${esc(ev.end)} UTC</div></div>
    ${trPrizes(place=>trAwardEvent({week:ev.week,name:ev.name,map:ev.map,place},'COULD BE YOU',psCup(['','weekly/gold','weekly/silver','weekly/bronze'][place])),'TOP THREE TAKE THESE HOME')}
    ${fly?`<button class="bdAim" data-eventfly="${esc(V)}">Fly event ▸</button>`:''}
  </section><div class="cbYou">${prompt}${next?`<button data-lbrun="${esc(next.c.id)}" data-lbday="${esc(next.c.d)}">Compare ↗</button>`:''}</div>`;
}
function bdEventHtml() {
  const ev = bdEventNow();
  if (!ev) return '<p class="note">No event this week.</p>';
  const me = { id: telPilot(), name: pilotName() }, cards = bdCards();
  const L = S.eventStandings(ev,cards);
  let lastPodium = '';
  const past = [];
  for (let j = 1; j <= 4 && ev.k - j >= 0; j++) {
    const p = bdEventNow(new Date(Date.parse(ev.week + 'T00:00:00Z') - j * 6048e5));
    if (!p) continue;
    const top = S.eventStandings(p, cards).slice(0, 3);
    if (j===1 && top.length) lastPodium = `<div class="bdPodium"><small>LAST WEEK · ${esc(p.name)}</small><div class="trShelf">${top.map(({c,v},i)=>`<span>${trTile(trAwardEvent({week:p.week,name:p.name,map:p.map,place:i+1},c.n,psCup(['weekly/gold','weekly/silver','weekly/bronze'][i])),'',false)}<b>#${i+1} ${bdName(c.n)}${bdModeChip(c)}</b> ${bdEventVal(p,v)}</span>`).join('')}</div></div>`;
    past.push(
      `<p><small>${esc(p.week.slice(5))}</small> <b>${esc(p.name)}</b>${p.map ? ` on ${esc(lbMapTitle(p.map))}` : ''}: ${top.length ? top.map((x, i) => `${BD_MEDAL[i]} ${bdName(x.c.n)}${bdModeChip(x.c)} ${bdEventVal(p, x.v)}`).join(' · ') : 'nobody posted'}</p>`
    );
  }
  return (
    bdEventHead(ev,L,me) + '<div class="bdLive">THIS WEEK · PROVISIONAL STANDINGS</div>' +
    (L.length ? bdStandings(L.map(x=>x.c),null,me,'',ev,L,lastPodium) :
      '<p class="note">No qualifying runs yet. Fly a two-minute session and post it from Results.</p>') +
    (L.length ? '' : lastPodium) +
    (past.length ? `<details class="pastBoards"><summary>Past events</summary><div class="bdPast">${past.join('')}</div></details>` : '')
  );
}
// after a session: this week's event, one line
function bdEventNote(L) {
  const ev = bdEventNow();
  if (!ev || !L) return '';
  if (ev.map && ev.map !== L.map) return `<p class="note">🏁 This week's event, ${esc(ev.name)}, is on ${esc(lbMapTitle(ev.map))}.</p>`;
  return `<p class="note">🏁 This week's event: <b>${esc(ev.name)}</b>. Post this run to enter (Leaderboards → Event).</p>`;
}
// ============================================================ The board screen (bob, 2026-12-12, calmed 2026-12-13: see bdPage). Before 2026-12-13: (bob, 2026-12-12: "the all leaderboards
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
// ---- calmer layout (bob, 2026-12-13: "the leaderboards might be slightly overwhelming"): one ranked list, a map menu instead of the
// strip, four tabs with the rest under More, one line for you, a row opens in place, the extras as links under the list.
const BD_MAIN_TABS = ['today', 'week', 'month', 'all', 'event'];
const bdShort = d => {
  const t = Date.parse(d + 'T12:00:00Z');
  return isFinite(t) ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }) : String(d || '');
};
const bdAgo = d => {
  const n = Math.round((Date.parse(lbToday() + 'T12:00:00Z') - Date.parse(d + 'T12:00:00Z')) / 864e5);
  return n <= 0 ? 'today' : n === 1 ? 'yesterday' : n < 14 ? `${n} days ago` : bdShort(d);
};
const bdOk = c =>
  bdVerified(c.id) ? '<span class="cbOk" title="Verified: the weekly check re-flew the replay and got the same tricks">✓</span>' : '';
function bdTabsHtml() {
  const name = k => (BD_TABS.find(x => x[0] === k) || [k, k])[1];
  const vis = BD_MAIN_TABS.includes(BD.tab) ? BD_MAIN_TABS : [...BD_MAIN_TABS, BD.tab];
  const more = BD_TABS.filter(([k]) => !vis.includes(k));
  return `<div class="cbTabs">${vis.map(k => `<button data-bdtab="${k}" class="${BD.tab === k ? 'on' : ''}">${name(k)}</button>`).join('')}<span class="cbMoreW"><button class="cbMore" data-bdmore>More +</button>${BD.more ? `<span class="cbMenu">${more.map(([k, t]) => `<button data-bdtab="${k}">${t}</button>`).join('')}</span>` : ''}</span><span class="meta">${esc(bdTabMeta())}</span></div>`;
}
// the map picker: the map you are looking at, a menu of the others
function bdMapsHtml(V) {
  const ids = Object.keys(S.MAPS).filter(k => !S.MAPS[k].hidden),
    T = window.PW_MAPTHUMBS || {},
    tt = BD_TIME.includes(BD.tab) ? BD.tab : 'today',
    have = !!(LB.runs || BD.data);
  const pic = id => (T[id] ? ` style="background-image:url('${T[id]}')"` : '');
  const menu = BD.mapOpen
    ? `<div class="cbMapMenu">${ids
        .map(id => {
          const n = have ? bdBest(id, bdPeriod(tt)).length : null;
          return `<button class="${id === V ? 'on' : ''}" data-lbmap="${id}"><i${pic(id)}></i><b>${esc(lbMapTitle(id))}</b><small>${id === MAP_ID ? 'you are here · ' : ''}${n == null ? '' : `${n} pilot${n === 1 ? '' : 's'} ${bdWhenWord(tt)}`}</small></button>`;
        })
        .join('')}</div>`
    : '';
  return `<span class="cbMapW"><button class="cbMap" data-bdmaps title="Pick a map (← →)"><i${pic(V)}></i>${esc(lbMapTitle(V))}<small>▾ ${ids.length} maps</small></button>${menu}</span>`;
}
// one line: your score for the tab's period, your place, who is ahead
function bdYouHtml(V) {
  if (!BD_TIME.includes(BD.tab)) return '';
  const me = { id: telPilot(), name: pilotName() };
  if (!me.name) return `<div class="cbYou"><span class="dim">Pick a pilot name (Settings → Options) to get on the boards.</span></div>`;
  const L = bdBest(V, bdPeriod(BD.tab)),
    i = L.findIndex(c => bdMeIs(c, me)),
    mine = i >= 0 ? L[i] : null;
  let txt;
  if (i > 0) txt = `${bdNum(L[i - 1].s - mine.s + 1)} to pass ${bdName(L[i - 1].n)}`;
  else if (i === 0) txt = L.length > 1 ? `on top, ${bdNum(L[0].s - L[1].s)} ahead` : 'on top';
  else if (L.length) txt = `${bdNum(L[L.length - 1].s)} gets you on the board`;
  else txt = `nobody yet ${bdWhenWord(BD.tab)}: yours could be first`;
  const go =
    V === MAP_ID
      ? `<button class="cbGo" data-act="session" title="Fly a 2:00 Session on this map">${i > 0 ? 'Beat it ▸' : i === 0 ? 'Go again ▸' : 'Fly ▸'}</button>`
      : mode === 'menu' && menuMaps().some(m => m.id === V)
        ? `<button class="cbGo" data-eventfly="${esc(V)}">Fly here ▸</button>`
        : `<span class="dim cbElse">pick it in Maps to fly it</span>`;
  return `<div class="cbYou"><span class="dim">You</span>${mine ? `<b class="s">${bdNum(mine.s)}</b><span class="r">#${i + 1} of ${L.length}</span>` : '<span class="dim">not on it yet</span>'}<span class="dim">${txt}</span>${i>0?`<button data-lbrun="${esc(L[i-1].id)}" data-lbday="${esc(L[i-1].d)}">Compare ↗</button>`:''}${go}</div>`;
}
// what opens under a row: the run's card, how you compare, watch / profile / beat link, the scoring sheet
function bdDetail(c, V) {
  const me = { id: telPilot(), name: pilotName() },
    R = LB.open && LB.open.id === c.id ? LB.open : null,
    tr = [...new Set((c.tr || []).map(t => S.canonTrick(t)))];
  const facts = [
    c.bt && c.bt[0] ? `<span><i>Best trick</i> ${esc(c.bt[0])}${c.bt[1] ? ` +${bdNum(c.bt[1])}` : ''}</span>` : '',
    c.cb ? `<span><i>Combo</i> ${bdNum(c.cb)}${c.cn ? ` (${c.cn})` : ''}</span>` : '',
    c.k ? `<span><i>K.W.A.D.</i> ${Math.min(4, c.k)}/4</span>` : '',
    c.g ? `<span><i>Gaps</i> ${c.g}</span>` : '',
    `<span><i>Flown</i> ${esc(bdShort(c.d))}${c.m !== V ? ' · ' + esc(lbMapTitle(c.m)) : ''}</span>`
  ].join('');
  let vs = '';
  if (bdMeIs(c, me)) vs = 'This is your run.';
  else if (me.name && c.m === V) {
    const my = bdBest(V, () => true).find(x => bdMeIs(x, me));
    if (my) {
      const d = c.s - my.s,
        mt = new Set((my.tr || []).map(t => S.canonTrick(t))),
        miss = tr.filter(t => !mt.has(t)).slice(0, 3);
      vs = `${d > 0 ? `Your best here is <b>${bdNum(d)}</b> behind` : d < 0 ? `Your best here is <b>${bdNum(-d)}</b> ahead` : 'Your best here is level'}.${miss.length ? ` Unique to their run in this comparison: ${miss.map(t => esc(t)).join(', ')}.` : ''}`;
    }
  }
  let sheet = '';
  if (BD.sheet && R) {
    if (R.loading) sheet = '<p class="note">Loading the scoring sheet…</p>';
    else if (R.error) sheet = `<p class="note">${esc(R.error)}</p>`;
    else if (R.run) {
      const p = R.run,
        Tt = p.totals || {},
        list = Array.isArray(p.sheet) ? p.sheet.slice(0, 400) : [];
      sheet = `<div class="bdSheet"><p class="note">${p.m3d ? 'Flown in 3D mode · ' : ''}${Tt.trick != null ? `trick score ${bdNum(Tt.trick)} × switch ${esc(Tt.switchMult)} + K.W.A.D. ${bdNum(Tt.kwad)}` : ''}${Tt.streak != null ? ` · max streak ×${esc(Tt.streak)}` : ''}</p><ol class="lbSheet">${list.map(x => `<li>${esc(x.name)}${x.obstacle ? ' <small>' + esc(x.obstacle) + '</small>' : ''} <span class="${/^[A-Z]+$/.test(x.exec) ? x.exec : ''}">${esc(x.exec)}</span> +${bdNum(x.net)}</li>`).join('') || '<li>no scoring sheet</li>'}</ol></div>`;
    }
  }
  return `<div class="cbDet"><div class="f">${facts}</div>${vs ? `<div class="vs">${vs}</div>` : ''}<div class="w"><button class="pri" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}">▶ Watch</button><button data-pfname="${esc(c.n)}">Profile</button><button data-bdbeat="${esc(c.id)}" data-bdday="${esc(c.d)}" title="A link that opens this run on the board, for someone to beat">🔗 Beat link</button><button data-bdsheet>${BD.sheet ? 'Hide the scoring sheet' : 'Scoring sheet ▾'}</button></div>${sheet}</div>`;
}
// the board screen's body for map V
function bdBoardHtml(V) {
  const me = { id: telPilot(), name: pilotName() };
  const beat =
    BD.beat && BD.beat.map === V
      ? `<p class="bdBeat">🎯 Target · ${esc(BD.beat.name)} · beat <b>${bdNum(BD.beat.score)}</b> on ${esc(lbMapTitle(V))}. Fly a 2:00 Session here. <button data-aim="">Clear</button></p>`
      : '';
  if (BD.tab !== 'today' && !BD.data) return beat + `<p class="note">${esc(BD.msg || 'Loading…')}</p>`;
  if (BD.tab === 'today' && !LB.runs && !BD.data) return beat + `<p class="note">${esc(LB.msg || 'Loading…')}</p>`;
  const T = bdTrophies();
  if (BD.tab === 'records') return beat + bdRecords(V, T);
  if (BD.tab === 'me') return beat + bdMe(T);
  if (BD.tab === 'event') return beat + bdEventHtml();
  const L = bdBest(V, bdPeriod(BD.tab)),
    open = LB.open ? LB.open.id : null;
  let lone = '';
  if (open && !L.some(c => c.id === open)) {
    // a run picked from a link or a profile that is not on this list
    let c = bdCards().find(x => x.id === open);
    if (!c && LB.open.run) {
      const p = LB.open.run;
      c = { id: open, x: p.m3d ? 1 : 0, d: LB.open.day || lbToday(), n: p.name, s: p.score, m: p.map, tr: [] };
    }
    if (c)
      lone = `<div class="cbList cbLone"><div class="cbR open" data-bdclose title="Close"><span class="n">·</span><span class="nm">${badgeHtml(c.n)}${bdName(c.n)}${bdModeChip(c)}${bdOk(c)}</span><span class="sc">${bdNum(c.s)}</span><span></span></div>${bdDetail(c, V)}</div>`;
    else if (LB.open.loading) lone = '<p class="note">Loading the run…</p>';
  }
  if (!L.length)
    return (
      beat +
      lone +
      `<p class="note bdEmpty">No runs posted on ${esc(lbMapTitle(V))} ${bdWhenWord(BD.tab)}.${BD.tab === 'today' ? ' Fly a 2:00 Session there and post it from the results screen.' : ''}</p>`
    );
  const prizes = BD.tab === 'month'
    ? trPrizes(place => trAwardSeason({ mo: lbToday().slice(0, 7), map: V, place }, 'COULD BE YOU', psMedal(4 - place)), 'TOP THREE WHEN THE SEASON ENDS TAKE THESE HOME')
    : '';
  return beat + prizes + lone + bdStandings(L,V,me,lone);
}
function bdStandings(L,V,me,lone,ev=null,entries=null,podium='') {
  const open = LB.open?.id;
  const limit = ev ? 50 : 100;
  const selected = L.findIndex(c=>c.id===open);
  const focus = selected<0 ? 0 : selected;
  const mobile = bdNarrow.matches;
  const card = lone || (mobile && selected<0) ? '' : bdPassCard(L[focus],V || L[focus].m,focus+1,L.length,ev,entries?.[focus].v);
  const rows = L.slice(0, limit)
    .map((c, i) => {
      const o = c.id === open;
      return `<div tabindex="0" class="cbR t${i + 1}${!mobile && focus===i && !lone ? ' bdFocus':''}${o ? ' open' : ''}${bdMeIs(c, me) ? ' me' : ''}" ${o ? 'data-bdclose' : `data-lbrun="${esc(c.id)}" data-lbday="${esc(c.d)}"`} title="${o ? 'Close' : 'Open this run'}"><span class="n">${i + 1}</span><span class="nm"><span class="bdAvatar" style="--tone:${(String(c.n).charCodeAt(0)*47||0)%360}">${esc(Array.from(String(c.n)).slice(0,2).join('').toUpperCase())}</span>${badgeHtml(c.n)}${bdName(c.n)}${bdModeChip(c)}${bdOk(c)}${mtPinsHtml(S.badgeClean(c.bg).slice(0,1),'s')}${bdMeIs(c, me) ? '<small>you</small>' : ''}</span><span class="sc">${ev?bdEventVal(ev,entries[i].v):bdNum(c.s)}${ev?`<small class="bdCourse">${esc(lbMapTitle(c.m))}</small>`:''}</span><button class="cbPl" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></div>${o && mobile ? card : ''}`;
    })
    .join('');
  const list = `<div class="cbList">${rows}</div>`;
  return `<div class="bdStand${mobile || lone?' single':''}">${podium ? `<div style="min-width:0">${list}${podium}</div>` : list}${mobile?(selected>=limit?card:''):card}</div>`;
}
// the links under the list: this week's event, today's K.W.A.D., the Tricks of the Week, how scores work (each opens below)
function bdFootHtml(V) {
  const ev = bdEventNow(),
    me = { id: telPilot(), name: pilotName() };
  let evl = '';
  if (ev && BD.tab !== 'event') {
    let place = '';
    if (BD.data && me.name) {
      const L = S.eventStandings(ev, bdCards()),
        i = L.findIndex(x => bdMeIs(x.c, me));
      place = i >= 0 ? `: you're #${i + 1}` : '';
    }
    evl = `<button data-bdtab="event">🏁 ${esc(ev.name)}${place}</button>`;
  }
  const k = S.dailyKwad(V, kwadDay());
  const f = BD.foot;
  const lk = (id, t) => `<button data-bdfoot="${id}" class="${f === id ? 'on' : ''}">${t}</button>`;
  let body = '';
  if (f === 'kwad' && k)
    body = `<div class="kwadBox"><small>TODAY'S K.W.A.D. ON ${esc(lbMapTitle(V)).toUpperCase()} · ALL FOUR +3,000</small>${kwadHtml(k)}</div>`;
  if (f === 'totw') body = `<div class="kwadBox">${totwHtml()}</div>`;
  if (f === 'info')
    body = `<p class="note">Best 2:00 Session per pilot. Days start at 00:00 UTC, weeks on Monday, seasons on the 1st. Scores are what each player's game reported; ✓ means the weekly check re-flew the replay and got the same tricks. Click a run to open it, and a pilot's name for their profile. ← → change the map.</p>`;
  return `<div class="cbFoot">${evl}${k ? lk('kwad', "Today's K.W.A.D.") : ''}${lk('totw', 'Tricks of the Week')}${lk('info', 'How scores work')}</div>${body}`;
}
function bdSideHtml(V) {
  return bdFootHtml(V);
}
// Keep one skater clock across leaderboard refreshes. Stop work when off screen.
const bdNarrow = matchMedia('(max-width: 800px)');
bdNarrow.addEventListener('change',()=>{ if ($('#lbScreen') && !$('#lbScreen').classList.contains('hide')) lbRender(); });
let bdSkateObserver, bdSkateFrame;
function bdSkate(el) {
  bdSkateObserver?.disconnect();
  cancelAnimationFrame(bdSkateFrame);
  const track = el.querySelector('#bdRamp'), rider = el.querySelector('#bdRider'), body = el.querySelector('#bdPump');
  if (!track || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const limit = track.getTotalLength();
  function paint(ms) {
    const phase = ms * Math.PI / 3100, travel = .5 + .5 * Math.sin(phase), s = 56 + (limit - 80) * travel;
    const p = track.getPointAtLength(s), a = track.getPointAtLength(s-6), b = track.getPointAtLength(s+6);
    const angle = Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
    rider.setAttribute('transform', 'translate('+p.x+' '+p.y+') rotate('+angle+')');
    body.setAttribute('transform', 'translate(0 '+(3*Math.cos(phase)**2)+') rotate('+(-angle*.32)+' 0 -17)');
    bdSkateFrame = requestAnimationFrame(paint);
  }
  bdSkateObserver = new IntersectionObserver(([entry],observer)=>{
    if (observer !== bdSkateObserver) return;
    cancelAnimationFrame(bdSkateFrame);
    if (entry.isIntersecting) bdSkateFrame = requestAnimationFrame(paint);
  });
  bdSkateObserver.observe(track.ownerSVGElement);
}

function bdPassCard(c,V,rank,total,ev,value) {
  const run = LB.open?.id===c.id ? LB.open.run : null;
  const pins = S.badgeClean(run?.totals?.badges ?? c.bg);
  const picks = passClean(run?.totals?.showcase).picks;
  const awards = passAwards(c.n,passRuns(c.n),pins,picks||[]);
  const featured = (picks ? picks.map(id=>awards.find(a=>a.id===id)) :
    [...awards.filter(a=>a.id.startsWith('b/')),...awards.filter(a=>!a.id.startsWith('b/'))])
    .filter(a=>a && a.icon.startsWith('<svg')).slice(0,3);
  const target = BD.beat?.id===c.id;
  return `<aside class="bdPass"><small>PILOT PASS &nbsp; / &nbsp; #${rank} OF ${total}</small>
    <h3>${esc(c.n)} ${bdModeChip(c)}</h3>
    <b>${ev ? bdEventVal(ev,value)+' · '+esc(lbMapTitle(c.m)) : bdNum(c.s)+' pts'}</b>
    ${ev && !['map','clean'].includes(ev.id)?`<div>Session score · ${bdNum(c.s)} pts</div>`:''}
    ${featured.length ? '<div class="bdShelf">'+featured.map(a=>a.tro ? '<span>'+trTile(a)+'</span>' : `<span title="${esc(a.label+' · '+a.detail)}">${a.icon}<small>${esc(a.label)}<br>${esc(a.detail)}</small></span>`).join('')+'</div>' : ''}
    ${bdDetail(c,V)}
    <button class="bdAim" data-aim="${esc(c.id)}">${target?'Clear target':BD.beat?'Replace target':ev?'Target this session score':'Set as target'}</button>
  </aside>`;
}

function bdPage() {
  const el = $('#lbPanel');
  if (!el) return;
  const V = S.MAPS[LB.view] ? LB.view : MAP_ID;
  // Keep the ramp, rider and observer alive through tab changes and async refreshes.
  if (!el.querySelector('#bdResults')) {
    el.innerHTML = `<div class="cbWrap"><div class="cbTop"><div class="bdSkyBox"><svg class="bdSun" aria-hidden="true" viewBox="0 0 800 200" preserveAspectRatio="xMaxYMid slice"><defs><linearGradient id=bdSky x2="0" y2="1"><stop stop-color="#6732ba"/><stop offset=".55" stop-color="#ff526e"/><stop offset="1" stop-color="#ffbd58"/></linearGradient><pattern id=bdDots width="6" height="6" patternUnits="userSpaceOnUse"><circle r="1.4" fill="#250840" opacity=".35"/></pattern></defs><path fill="url(#bdSky)" d="M0 0H800V200H0Z"/><path fill="url(#bdDots)" d="M0 0H800V200H0Z"/><circle cx="610" cy="103" r="81" fill="#ffdf80"/><path fill="#a64165" transform="translate(0 21)" d="M300 200V82h42v39h62V70h32v89h49v-31h22v12h45v15h65v-40h16v-15h24v42h45V80h20v65h80v55"/><path fill="#18152d" d="M290 200V97Q375 101 394 143T530 178L657 168Q720 168 735 77H800V200"/><path id="bdRamp" d="M290 97Q375 101 394 143T530 178L657 168Q720 168 735 77" fill="none"/>
<g id="bdRider" fill="#000" transform="translate(612 171.6) rotate(-4.5)" aria-hidden="true">
<path d="M-29-10Q-25-6-18-6H19Q25-6 29-10L30-7Q26-3 19-3H-19Q-26-3-30-7Z"/>
<circle cx="-16" cy="-2.5" r="2.6"/><circle cx="16" cy="-2.5" r="2.6"/>
<path d="M-15-21L-14-13Q-18-8-17-6H-6L-7-12L-5-20ZM5-19L7-6H21Q21-10 14-11L13-22Z"/>
<g id="bdPump">
<path d="M-12-17C-29-20-26-42-9-45Q-4-52 7-51Q13-51 16-45L21-48L20-44Q26-36 19-36L12-37L19-32L21-34Q23-20 10-17Q1-14-12-17Z"/>
<rect x="-5" y="-56" width="15" height="7" rx="2" transform="rotate(-11 2 -52)"/>
<path d="M-3-53Q-10-53-12-42M15-26L28-30" stroke="#000" stroke-width="4" fill="none"/>
<path d="M24-29L25-34Q26-39 28-37L29-33Q36-34 34-31L33-27Q30-24 25-26Z"/>
</g></g>
</svg></div><div class="bdMark"><small>OPW &nbsp; / &nbsp; FREESTYLE</small><h2>LEADERBOARDS</h2></div><div id="bdPicker" style="display:contents"></div><span class="sp"></span><button class="cbRef" data-lb="refresh" aria-label="Refresh" title="Refresh"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18" aria-hidden="true"><path d="M21 4v6h-6M21 10a9 9 0 1 0 0 5"/></svg></button><button class="bdBack" data-lb="close">Back</button></div>
    <div id="bdResults"></div></div>`;
    bdSkate(el);
  }
  const tab = el.contains(document.activeElement) && document.activeElement.dataset.bdtab;
  el.querySelector('#bdPicker').innerHTML = BD_TIME.includes(BD.tab) || BD.tab === 'records' ? bdMapsHtml(V) : '';
  const results = el.querySelector('#bdResults');
  results.innerHTML = bdTabsHtml() + bdYouHtml(V) + bdBoardHtml(V) + bdFootHtml(V);
  if (tab) results.querySelector(`[data-bdtab="${tab}"]`)?.focus({ preventScroll: true });
}
document.addEventListener(
  'click',
  e => {
    if ($('#lbScreen').classList.contains('hide')) return;
    const t = e.target;
    const aim = t.closest('[data-aim]');
    if (aim) {
      bdToggleTarget(aim.dataset.aim);
      lbRender();
      e.stopPropagation();
      return;
    }
    if (t.closest('.cbYou [data-lbrun]')) BD.sheet = false;
    if (t.closest('[data-bdmaps]')) {
      BD.mapOpen = !BD.mapOpen;
      BD.more = false;
      lbRender();
      e.stopPropagation();
      return;
    }
    if (t.closest('[data-bdmore]')) {
      BD.more = !BD.more;
      BD.mapOpen = false;
      lbRender();
      e.stopPropagation();
      return;
    }
    if (t.closest('[data-bdsheet]')) {
      BD.sheet = !BD.sheet;
      lbRender();
      e.stopPropagation();
      return;
    }
    const f = t.closest('[data-bdfoot]');
    if (f) {
      BD.foot = BD.foot === f.dataset.bdfoot ? null : f.dataset.bdfoot;
      lbRender();
      e.stopPropagation();
      return;
    }
    if (t.closest('[data-bdclose]') && !t.closest('button,a')) {
      LB.open = null;
      BD.sheet = false;
      lbRender();
      e.stopPropagation();
      return;
    }
    if (t.closest('[data-lbrun]') && !t.closest('button,a')) BD.sheet = false;
    // any other click closes an open menu (the click itself still goes on)
    if ((BD.mapOpen || BD.more) && !t.closest('.cbMapMenu,.cbMenu')) {
      BD.mapOpen = BD.more = false;
      lbRender();
    } else if (t.closest('.cbMapMenu,.cbMenu')) BD.mapOpen = BD.more = false;
  },
  true
);

// ============================================================ A pilot's profile, from their posted runs (bob, 2026-12-12)
function bdPilotOpen(name) {
  pilotRoom.rememberBoard();
  name = String(name || '').slice(0, 60);
  if (!name) return;
  const vis = [...document.querySelectorAll('.screen')].find(s => !s.classList.contains('hide'));
  if (!BD.pilot || (vis && vis.id !== 'pilotScreen')) BD.pilotFrom = vis ? '#' + vis.id : '#lbScreen';
  if (BD.pilot !== name) BD.pfAll = false;
  BD.pilot = name;
  show('#pilotScreen');
  bdPilotRender();
  const el = $('#pilotScreen .panel');
  if (el) el.scrollTop = 0;
  const current=$('#psPublic');
  const history=BD.data,today=LB.runs;
  Promise.all([bdLoad(), LB.runs ? null : lbLoad(lbToday())]).then(()=>{
    if(BD.pilot===name&&current===$('#psPublic')&&(history!==BD.data||today!==LB.runs))bdPilotRender();
  });
}
function bdPilotRender() {
  const el = $('#pilotPanel');
  if (el && BD.pilot) {
    el.innerHTML = bdPilotHtml(BD.pilot);
    passPublic(BD.pilot);
  }
}
function bdPilotHtml(name) {
  const key = name.toLowerCase(),
    me = { id: telPilot(), name: pilotName() },
    back = `<button class="bdBack" data-bdpback>◂ Back</button>`;
  const all = bdCards()
    .filter(c => String(c.n).toLowerCase() === key)
    .sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : (a.at || 0) - (b.at || 0)));
  const isMe = !!me.name && me.name.toLowerCase() === key && (!all.length || all.some(c => c.p === me.id));
  const head = (sub, extra) =>
    `<div class="pfTop"><span class="pfAv">${esc((name.match(/[A-Za-z0-9]/) || [name[0] || '?'])[0].toUpperCase())}</span><div><h2>${all.length ? "" : esc(name)} ${badgeHtml(name, true)}</h2><div class="pfSub">${sub}</div>${extra || ''}</div><span class="sp"></span>${isMe && mode === 'menu' ? '<button class="pfMy" data-bdmy title="Open your Pilot Pass">My pilot ▸</button>' : ''}${back}</div>`;
  if (!all.length)
    return `<div class="pfWrap">${head(!BD.data && !LB.runs ? esc(BD.msg || LB.msg || 'Loading…') : 'No posted 2:00 Sessions yet.')}<p class="note">${isMe ? 'Fly a 2:00 Session and post it from the results screen: it shows up here and on the boards.' : 'Only runs posted to the leaderboards show here.'}</p></div>`;
  const T = bdTrophies()[key] || [],
    E = bdEventMedals()[key] || [],
    last = all[all.length - 1],
    pins = last.bg?.length ? last : null,
    maps = [...new Set(all.map(c => c.m))].filter(m => S.MAPS[m]),
    best = all.reduce((a, c) => (c.s > a.s ? c : a)),
    kw = all.filter(c => c.k >= 4).length,
    cb = all.reduce((a, c) => ((c.cb || 0) > ((a && a.cb) || 0) ? c : a), null),
    bt = all.reduce((a, c) => (c.bt && c.bt[1] > ((a && a.bt && a.bt[1]) || 0) ? c : a), null),
    ver = all.filter(c => bdVerified(c.id)).length,
    Th = window.PW_MAPTHUMBS || {};
  const sub = `${all.length} run${all.length === 1 ? '' : 's'} · ${maps.length} map${maps.length === 1 ? '' : 's'} · last flew ${esc(bdAgo(last.d))}`;
  const top = head(sub, pins ? `<div class="pfPins mtPinRow" title="Pinned badges">${mtPinsHtml(pins.bg, 's')}</div>` : '');
  const stat = (k, v, n, cls) =>
    `<div class="pfS"><div class="k">${k}</div><div class="v${cls ? ' ' + cls : ''}">${v}</div><div class="d">${n}</div></div>`;
  const stats = `<div class="pfStats">${stat('Best session', bdNum(best.s), `${esc(lbMapTitle(best.m))} · ${esc(bdShort(best.d))}`)}${stat('Biggest combo', cb ? bdNum(cb.cb) : '—', cb ? `${cb.cn || '?'} tricks in a row` : 'runs from Dec 2 on')}${stat('Best trick', bt ? `${esc(bt.bt[0])} +${bdNum(bt.bt[1])}` : '—', bt ? esc(lbMapTitle(bt.m)) : '', 't')}</div>`;
  const mineAll = !isMe && me.name ? bdCards().filter(c => bdMeIs(c, me)) : [];
  const cards = maps
    .map(m => {
      const L = all.filter(c => c.m === m),
        pb = L.reduce((a, c) => (c.s > a.s ? c : a)),
        mb = mineAll.filter(c => c.m === m).reduce((x, c) => (c.s > x.s ? c : x), { s: 0 });
      const you = mb.s
        ? `you ${bdNum(mb.s)} · ${mb.s < pb.s ? `${bdNum(pb.s - mb.s)} behind` : mb.s > pb.s ? `${bdNum(mb.s - pb.s)} ahead` : 'level'}`
        : `${L.length} run${L.length > 1 ? 's' : ''} · ${esc(bdShort(pb.d))}`;
      return `<div class="pfM" data-bdgo="${esc(m)}" data-bdid="${esc(pb.id)}" data-bdday="${esc(pb.d)}" title="Open it on the board"><i${Th[m] ? ` style="background-image:url('${Th[m]}')"` : ''}></i><div class="b"><b>${esc(lbMapTitle(m))}</b><div class="s">${bdNum(pb.s)}</div><div class="y">${you}</div></div></div>`;
    })
    .join('');
  const tricks = bdSignatures(all.map(c=>Array.isArray(c.tr)?c.tr:[]));
  const rr = all.slice().reverse(),
    shown = BD.pfAll ? rr.slice(0, 30) : rr.slice(0, 3);
  const recent = shown
    .map(
      c =>
        `<div class="pfRun"><span class="d">${esc(bdShort(c.d))}</span><span>${esc(lbMapTitle(c.m))}${bdOk(c)}</span><span class="sc">${bdNum(c.s)}</span><button class="cbPl" data-lbplay="${esc(c.id)}" data-lbmap="${esc(c.m)}" data-lbday="${esc(c.d)}" title="Watch this run">▶</button></div>`
    )
    .join('');
  const more = rr.length > 3 ? `<button class="pfAll" data-pfall>${BD.pfAll ? 'Fewer ▴' : `All ${rr.length} runs ▾`}</button>` : '';
  const trophies = [
    T.length || E.length
      ? trShelf(
          [
            ...T.map(x => trAwardSeason(x, name, psMedal(4 - x.place))),
            ...E.map(x => trAwardEvent(x, name, psCup(['', 'weekly/gold', 'weekly/silver', 'weekly/bronze'][x.place])))
          ].map(a => ({ ...a, own: isMe }))
        )
      : '',
    kw ? `<div class="dim">K.W.A.D. complete ×${kw}</div>` : '',
    ver ? `<div class="dim">${ver} verified run${ver === 1 ? '' : 's'}</div>` : ''
  ].filter(Boolean);
  return `<div class="pfWrap psProfile">${top}<div id="psPublic"></div><details class="psMore" ${BD.pfAll ? "open" : ""}><summary>Flight stats, records &amp; recent runs</summary>${stats}<div class="pfH">Best on each map</div><div class="pfMaps2">${cards}</div>
    ${tricks.length ? `<div class="pfH">Signature tricks</div><div class="pfTr">${tricks.map(([t, n], i) => `<span data-kwt="${esc(t)}" title="What is a ${esc(t)}?">${esc(t)}<em>${n}${i ? '' : ' runs'}</em></span>`).join('')}</div>` : ''}
    <div class="pfTwo"><div><div class="pfH">Recent runs</div>${recent}${more}</div>${trophies.length ? `<div class="pfTro"><div class="pfH">Trophies</div>${trophies.join('')}</div>` : '<div></div>'}</div>
    </details><p class="bdNoteSm">Made from ${esc(name)}'s posted 2:00 Sessions on the leaderboards. Practice lists and unposted runs stay in each pilot's own game.</p></div>`;
}
document.addEventListener('click', e => {
  if (e.target.closest('[data-pfall]')) {
    BD.pfAll = !BD.pfAll;
    bdPilotRender();
  }
});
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
    BD.pilot = null;
    pilotRoom.open(BD.pilotFrom);
    return;
  }
  if (e.target.closest('[data-bdpback]')) {
    const to = BD.pilotFrom && BD.pilotFrom !== '#pilotScreen' ? BD.pilotFrom : '#lbScreen';
    BD.pilot = null;
    show(to);
    if (to === '#lbScreen') pilotRoom.restoreBoard();
    if (to === '#pilotRoom') pilotRoom.backToDirectory();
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
  if (e.key === 'Escape' && (BD.pilot || $('#pilotPanel [data-local-preview]')) && !$('#pilotScreen').classList.contains('hide')) {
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


document.addEventListener('keydown',e=>{
  if (e.target?.matches?.('#lbPanel .bdStand .cbR') && (e.key==='Enter'||e.key===' ')) {
    e.preventDefault();
    e.target.click();
  }
});
