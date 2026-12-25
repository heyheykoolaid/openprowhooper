// RaceGOW race day (owner, 2026-12-03: "1, 2, 3, 4", after his Velocidrone run of RaceGOW 6 Track 5; docs/DESIGN-LOG.md).
// Loaded after rgguide.js; wraps its functions the same way. What it adds while racing:
//   1. glowing PVC, with next-gate guidance handled by rgnext.js;
//   2. race timing: the holeshot (from GO to the start line), and after every lap a short flash with the lap, your place on the
//      track's board and the gap to first (offline: against your own best);
//   3. a start pad and a 3-2-1 for races and time attacks (practice has none), a results sheet with the holeshot and every lap,
//      Race again straight back onto the pad, and Rate this track.
// Practice is the old hot laps (laps forever, no clock until the start line); a race is a time attack of 3 laps.

const RGR = { flash: null, board: null, boardH: null, ratings: null, ratingsAt: 0 };
const RGR_NEON = 0xa6ff3a;

// ------------------------------------------------------------------ 1. glowing PVC
function rgrGlow(on) {
  const mats = new Set();
  for (const [k, m] of Object.entries(RGM)) {
    if (!k.startsWith('rgPvc') || !m.color) continue;
    if (m.userData.c0 == null) m.userData.c0 = m.color.getHex();
    const col = k === 'rgPvcJoint' || k === 'rgPvc_white' ? RGR_NEON : m.userData.c0;
    if (on) {
      m.color.setHex(col);
      if (m.emissive) m.emissive.setHex(col);
      m.emissiveIntensity = 0.24;
    } else {
      m.color.setHex(m.userData.c0);
      if (m.emissive) m.emissive.setHex(0);
      m.emissiveIntensity = 1;
    }
    mats.add(m);
  }
  if (race.meshes)
    for (const [, g] of race.meshes)
      g.traverse(o => {
        if (o.isMesh && mats.has(o.material)) {
          if (on) o.layers.enable(1);
          else o.layers.disable(1);
        }
      });
  RGR.glowOn = !!on;
}

// ------------------------------------------------------------------ 2. the track's board, for the after-lap flash
const rgrOrd = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
async function rgrBoardLoad(track) {
  const h = RG.trackHash(track);
  RGR.boardH = h;
  RGR.board = null;
  if (!lbBase()) return;
  try {
    const r = await fetch(`${lbBase()}/raceboard?track=${h}`);
    if (!r.ok) return;
    const j = await r.json();
    if (RGR.boardH !== h) return;
    RGR.board = (Array.isArray(j.times) ? j.times : [])
      .filter(x => x && Number.isFinite(x.lap))
      .map(x => ({ lap: x.lap / 1000, name: String(x.name || ''), pilot: x.pilot }))
      .sort((a, b) => a.lap - b.lap);
  } catch {
    /* offline: the flash compares with the pilot's own best */
  }
}
// where a lap would sit on the board (the pilot's own posted lap is left out, so a faster lap moves them up)
function rgrRank(lap) {
  const L = (RGR.board || []).filter(x => x.pilot !== telPilot());
  if (!L.length) return null;
  return { rank: 1 + L.filter(x => x.lap < lap).length, of: L.length + 1, first: L[0].lap };
}
function rgrFlash(big, small, good) {
  let el = $('#rgLapFlash');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rgLapFlash';
    $('#rgHud').appendChild(el);
  }
  el.innerHTML = `<b>${big}</b>${small ? `<small>${small}</small>` : ''}`;
  el.className = good ? 'good' : '';
  el.style.display = 'block';
  RGR.flash = 2.6;
}

// ------------------------------------------------------------------ 3. the start pad and the 3-2-1
const rgrPadMode = () => race.mode === 'timeattack';
function rgrPadSet() {
  race.pad = rgrPadMode() ? { phase: 'pad', t: 0 } : null;
  race.goT = null;
  race.holeshot = null;
}
// play.js: no physics while the quad waits on the pad or the lights count down
function rgHeld() {
  return !!(race.on && race.pad && mode === 'fly');
}
function rgrGo() {
  if (!race.pad || race.pad.phase !== 'pad') return;
  race.pad = { phase: 'count', t: 3 };
  rgrBeep(660, 0.12);
}
function rgrBeep(f, d) {
  if (!actx) return;
  const out = window._master || actx.destination;
  try {
    const o = actx.createOscillator(),
      g = actx.createGain(),
      t = actx.currentTime;
    o.type = 'square';
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(window._master ? 0.3 : 0.05, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch {
    /* no sound */
  }
}
function rgrCountTick(dt) {
  let el = $('#rgCount');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rgCount';
    $('#rgHud').appendChild(el);
  }
  const P = race.pad;
  if (!race.on || !P) {
    if (RGR.goShow > 0 && race.on) {
      RGR.goShow -= dt;
      el.innerHTML = '<b class="go">GO</b>';
      el.style.display = 'block';
    } else el.style.display = 'none';
    return;
  }
  el.style.display = 'block';
  if (P.phase === 'pad') {
    if (drone.armed && mode === 'fly') rgrGo();
    el.innerHTML = `<small>${esc(race.laps + '-lap ' + (race.laps === 3 ? 'race' : 'time attack'))}</small><b class="pad">ARM TO START</b><small>Enter to start · R to reset</small>`;
    return;
  }
  if (mode !== 'fly') {
    P.last = null;
    return;
  }
  const now = performance.now(),
    step = P.last == null ? 0 : Math.min(0.25, (now - P.last) / 1000);
  P.last = now;
  const before = Math.ceil(P.t);
  P.t -= step;
  const n = Math.ceil(P.t);
  if (n !== before && n > 0) rgrBeep(660, 0.12);
  if (P.t <= 0) {
    race.pad = null;
    race.goT = race.t;
    RGR.goShow = 0.7;
    rgrBeep(990, 0.35);
    el.innerHTML = '<b class="go">GO</b>';
    return;
  }
  el.innerHTML = `<small>${esc(race.laps === 3 ? '3-lap race · fastest time' : race.laps + '-lap time attack')}</small><b class="n">${n}</b>`;
}
addEventListener('keydown', e => {
  if (!race.on || mode !== 'fly' || e.code !== 'Enter' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  if (race.pad && race.pad.phase === 'pad') {
    e.preventDefault();
    rgrGo();
  }
});

// ------------------------------------------------------------------ ratings (the relay keeps one vote per pilot per track)
async function rgrRatingsLoad(force) {
  if (!lbBase()) return null;
  if (!force && RGR.ratings && Date.now() - RGR.ratingsAt < 120000) return RGR.ratings;
  try {
    const r = await fetch(`${lbBase()}/ratings`, { cache: 'no-store' });
    if (!r.ok) throw 0;
    const j = await r.json();
    RGR.ratings = j && typeof j.ratings === 'object' && j.ratings ? j.ratings : {};
    RGR.ratingsAt = Date.now();
  } catch {
    RGR.ratings = RGR.ratings || {};
  }
  return RGR.ratings;
}
function rgrRatingOf(track) {
  const r = RGR.ratings && RGR.ratings[RG.trackHash(track)];
  return Array.isArray(r) && r[1] > 0 ? { avg: r[0] / r[1], n: r[1] } : null;
}
async function rgrRate(track, stars) {
  const h = RG.trackHash(track),
    mine = store.get('rg.myRate', {});
  mine[h] = stars;
  store.set('rg.myRate', mine);
  const el = $('#rgRateMsg');
  if (!lbBase()) {
    if (el) el.textContent = 'Saved here. Ratings are shared from the online version.';
    return;
  }
  if (anonOn()) {
    if (el) el.textContent = 'Pick a pilot name in Options to rate tracks.';
    return;
  }
  try {
    const r = await fetch(`${lbBase()}/rate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ track: h, stars, pilot: telPilot() })
    });
    if (el)
      el.textContent = r.ok
        ? `Thanks: ${stars} ${stars === 1 ? 'star' : 'stars'} sent.`
        : r.status === 405 || r.status === 400 || r.status === 404
          ? 'Saved here. Shared ratings open once the relay is updated.'
          : 'Could not send it: ' + r.status;
    if (r.ok) rgrRatingsLoad(true);
  } catch {
    if (el) el.textContent = 'Saved here; could not reach the relay.';
  }
}
const rgrStars = (track, cls = '') => {
  const mine = store.get('rg.myRate', {})[RG.trackHash(track)] || 0;
  return `<span class="rgStars ${cls}">${[1, 2, 3, 4, 5].map(n => `<button data-rgrate="${n}" class="${n <= mine ? 'on' : ''}" title="${n} of 5">★</button>`).join('')}</span>`;
};

// ------------------------------------------------------------------ wrapping the race
const _rgrStart = raceStart;
raceStart = function (track, rmode, opts = {}) {
  race.newCups = [];
  _rgrStart(track, rmode, opts);
  if (!race.on) return;
  rgrPadSet();
  RGR.goShow = 0;
  rgrGlow(rg2Ov().glow !== false);
  rgrBoardLoad(track);
  if (race.pad) race.msgT = 0;
};
const _rgrOff = raceOff;
raceOff = function () {
  rgrGlow(false);
  _rgrOff();
  race.pad = null;
  for (const id of ['#rgCount', '#rgLapFlash']) {
    const el = $(id);
    if (el) el.style.display = 'none';
  }
};
const _rgrRespawn = raceRespawn;
raceRespawn = function () {
  _rgrRespawn();
  if (rgrPadMode()) {
    rgrPadSet();
    race.msgT = 0;
    if (drone.armed) rgrGo();
  }
};
const _rgrEvent = raceEvent;
raceEvent = function (e) {
  const clean = e.type === 'lap' && !e.invalid && !RG2.rewound && !RG2.practice;
  const oldLap = race.best?.lap;
  const sector = RG2.practice;
  _rgrEvent(e);
  if (sector) return;
  if (e.type === 'start' && race.goT != null && race.holeshot == null) {
    race.holeshot = Math.max(0, race.t - race.goT);
    rgrFlash(`HOLESHOT ${race.holeshot.toFixed(2)}`, '', true);
    race.msgT = 0;
  }
  if (e.type === 'lap' && race.mode !== 'test') {
    const cupStart = race.newCups?.length || 0;
    const B = race.best,
      medal = clean ? rgEarn(race.track,e.time) : '',
      pb = clean && B.lap === e.time && (oldLap == null || e.time < oldLap),
      rk = rgrRank(e.time);
    let small = '';
    if (rk)
      small = `${rgrOrd(rk.rank)} of ${rk.of} on this track · ${rk.rank === 1 ? 'fastest on the board' : fmtDelta(e.time - rk.first) + ' to first'}`;
    else if (B.lap != null && !pb) small = `${fmtDelta(e.time - B.lap)} to your best`;
    if (pb) small = 'PERSONAL BEST' + (small ? ' · ' + small : '');
    if (medal) small = [medal + ' medal', race.newCups?.length > cupStart ? '🏆 ' + race.newCups.slice(cupStart).join(' · ') : '', small].filter(Boolean).join(' · ');
    if (!clean) small = e.invalid ? 'Missed gate · invalid lap' : 'Rewound · practice only';
    rgrFlash(`LAP ${e.lap} · ${fmtLap(e.time)}`, small, pb && !e.invalid);
    race.msgT = 0;
  }
};
const _rgrVis = raceVisuals;
raceVisuals = function (dt) {
  _rgrVis(dt);
  if (!race.R) return;
  if (race.R.done && !$('#rgResults').classList.contains('hide')) rgRetryTick(dt);
  else rgRetryHold = 0;
  rgrCountTick(dt || 0.016);
  if (RGR.flash > 0) {
    RGR.flash -= dt || 0.016;
    if (RGR.flash <= 0) {
      const el = $('#rgLapFlash');
      if (el) el.style.display = 'none';
    }
  }
};
const _rgrHud = raceHud;
raceHud = function () {
  _rgrHud();
  if (race.R?.on && !race.R.done && race.R.next === 0)
    $('#rgSub').textContent = $('#rgSub').textContent.replace(/GATE [0-9]+[/][0-9]+/, 'CROSS START / FINISH');
  if (race.pad) $('#rgSub').textContent = race.pad.phase === 'pad' ? 'ON THE PAD' : 'GET READY';
  else if (race.mode === 'timeattack' && race.R && !race.R.on && !race.R.done)
    $('#rgSub').textContent = (race.laps === 3 ? '3-LAP RACE' : race.laps + '-LAP TIME ATTACK') + ' · fly through the start';
};

// the results sheet: the holeshot, every lap, the race time, rate the track
raceResults = function (e, prev) {
  drone.armed = false;
  const B = race.best,
    rel = lbBase() && lbNameOk(pilotName()) && B.lapGhost,
    hs = race.holeshot || 0,
    total = hs + e.laps.reduce((a, b) => a + b, 0),
    k = String(race.laps),
    rt = (B.rt = B.rt || {}),
    before = rt[k],
    valid = !(e.invalid || []).some(Boolean),
    record = valid && race.mode === 'timeattack' && (!before || total < before.total);
  if (record) {
    rt[k] = { total, holeshot: hs, laps: e.laps, at: new Date().toISOString() };
    store.set(rgBestKey(race.track), B);
  }
  const best = Math.min(...e.laps.filter((_, i) => !e.invalid?.[i]));
  const comparable = valid && Number.isFinite(before?.total);
  const delta = (time, ref) => {
    if (!comparable || !Number.isFinite(ref)) return '—';
    const diff = time - ref;
    if (Math.abs(diff) < 0.005) return '0.00';
    return `<span class="${diff < 0 ? 'rgGain' : 'rgLoss'}">${fmtDelta(diff)}</span>`;
  };
  const status = !valid ? 'Invalid finish' : !before ? 'First finish' : record ? 'New personal best' : 'Race complete';
  const title = race.mode === 'timeattack' ? (race.laps === 3 ? '3-lap race' : race.laps + '-lap time attack') : 'Finished';
  let cum = 0;
  const row = (label, time, ref, fastest = false) => {
    cum += time;
    return `<tr class="${fastest ? 'best' : ''}"><td>${label}${fastest ? ' ★' : ''}</td><td>${fmtLap(time)}</td><td>${delta(time, ref)}</td><td>${fmtLap(cum)}</td></tr>`;
  };
  const rows = row('Holeshot', hs, before?.holeshot) + e.laps.map((time, i) =>
    row('Lap ' + (i + 1) + (e.invalid?.[i] ? ' · invalid' : ''), time, before?.laps?.[i], !e.invalid?.[i] && time === best)
  ).join('');
  const ghost = B.lapGhost ? '<button data-rg="raceGhost">Race best lap ghost</button>' : '';
  $('#rgResBody').innerHTML = `<header class="rgFinish">
    <div>${esc(title)} · ${esc(race.track.name)}</div>
    <strong class="${valid ? '' : 'rgLoss'}">${status}</strong>
    <div class="rgClock">${fmtLap(total)} <small>${comparable ? delta(total, before.total) : ''}</small></div>
    <div>${!valid ? 'Personal best unchanged' : comparable ? 'Previous race PB ' + fmtLap(before.total) : 'Your first benchmark'} · Best lap ever ${fmtLap(B.lap)}</div>
    </header>
    <div class="row rgActions"><button class="primary" data-rg="again">Race again</button>${ghost}<button data-rg="review">Lap review</button></div>
    <small id="rgRetryHint">Enter to retry</small>
    <table class="rgSheet"><thead><tr><th>Section</th><th>Time</th><th>vs PB</th><th>Elapsed</th></tr></thead><tbody>${rows}</tbody></table>
    <small>★ Fastest valid lap${comparable ? ' · Splits compare each section to your previous race PB' : ''}</small>
    ${race.newCups?.length ? '<p class="rgGain">🏆 ' + race.newCups.join(' · ') + ' · Unlocked in Pilot Pass</p>' : ''}
    ${rgMedalInfo(race.track)}
    <p class="rgRate">Rate this track ${rgrStars(race.track)} <span class="note" id="rgRateMsg"></span></p>
    <div class="row">${race.fromEditor ? '<button data-rg="toEditor">Back to editor</button>' : ''}${rel ? '<button data-rg="postLap">Post my best lap</button>' : ''}<button data-rg="practice">Practice this track</button><button data-rg="tracks">Tracks</button></div><p class="note" id="rgPostMsg"></p>`;
  mode = 'paused';
  rgRetryHold = 0;
  show('#rgResults');
  if (race.newCups?.length) trCheck(true);
};
document.addEventListener('click', e => {
  const s = e.target.closest('[data-rgrate]');
  if (s && race.track) {
    const n = +s.dataset.rgrate;
    s.parentElement.querySelectorAll('button').forEach((b, i) => b.classList.toggle('on', i < n));
    rgrRate(race.track, n);
    return;
  }
  if (e.target.closest('[data-rg="raceGhost"]') && race.best?.lapGhost) {
    $('#rgResBody [data-rg="again"]').click();
    if (race.ghosts) race.ghosts.forcePB = true;
    return;
  }
  const b = e.target.closest('[data-rg="practice"]');
  if (b && race.track) {
    const t = race.track;
    raceOff();
    raceStart(t, 'hotlaps', { laps: race.laps });
  }
});
addEventListener('keydown', e => {
  if (e.code !== 'Enter' || e.target.closest?.('button') || $('#rgResults').classList.contains('hide') || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  const b = $('#rgResBody [data-rg="again"]');
  if (b) {
    e.preventDefault();
    b.click();
  }
});
window.__pw.rgr = {
  RGR,
  glow: rgrGlow,
  go: rgrGo,
  rank: rgrRank,
  ratings: rgrRatingsLoad,
  rate: rgrRate,
  held: rgHeld,
  event: e => raceEvent(e),
  race: () => race
};

// Medals are local per pilot. Only explicitly selected award IDs travel with a posted session.
function rgMedals() {
  return 'rg.medals.' + (pilotName() || '').toLowerCase();
}
// Clean Air65 controller laps from test/raceflight.js, rounded up to tenths.
const rgGold = {
  "name:RaceGOW 5 - Track 8": 28,
  "rgl-rg6-1": 18.8,
  "rgl-rg6-2": 30.9,
  "rgl-rg6-3": 21.5,
  "rgl-rg6-4": 29.5,
  "rgl-rg6-5": 45,
  "rgl-rg1-1": 21.1,
  "rgl-rg1-2": 14.3,
  "rgl-rg1-3": 16.5,
  "rgl-rg1-4": 25.2,
  "rgl-rg1-5": 21.3,
  "rgl-rg1-6": 22.9,
  "rgl-rg1-7": 22.7,
  "rgl-rg1-8": 14.9,
  "rgl-rg1-9": 21.3,
  "rgl-rg1-10": 39.1,
  "rgl-rg2-1": 21.2,
  "rgl-rg2-2": 23.6,
  "rgl-rg2-3": 27.9,
  "rgl-rg2-4": 20.1,
  "rgl-rg2-6": 16,
  "rgl-rg3-2": 21,
  "rgl-rg3-3": 29.7,
  "rgl-rg3-4": 29.8,
  "rgl-rg3-5": 17.2,
  "rgl-atrium": 109.4,
  "rgl-rg3-1": 85
};
// Count only target layouts. One highest medal per layout, scoped to the current pilot.
function rgCollection(medals) {
  const keys = Object.keys(rgGold);
  const counts = [0, 0, 0, 0];
  for (const key of keys) {
    const tier = medals[key];
    if ([1, 2, 3].includes(tier)) counts[tier]++;
  }
  const total = keys.length, earned = counts[1] + counts[2] + counts[3];
  const cups = [
    ['race/five', 'Touring Pilot', earned, 5, 'Earn a medal on five different tracks.'],
    ['race/gold5', 'Golden Five', counts[3], 5, 'Earn gold on five different tracks.'],
    ['race/tour', 'Full Circuit', earned, total, 'Earn a medal on every target track.']
  ].map(([id, label, value, goal, how]) => ({id, label, value: Math.min(value, goal), goal, how, won: value >= goal}));
  return {counts, earned, total, cups};
}
function rgGateIcon(tier) {
  return '<span style="display:inline-block;width:30px;height:30px;vertical-align:middle">'+trArt({kind:'medal',place:4-tier},opwEnamel(tier,null,true))+'</span>';
}
function rgTrophyShelf() {
  if (!raceOk()) return '';
  const {counts, earned, total, cups} = rgCollection(store.get(rgMedals(), {}));
  return `<section class="mtBox"><div class="heading"><h2>RaceGOW</h2>${mtLink('showcase','SHOWCASE')}</div>
    <div class="eyebrow">${earned} / ${total} TRACKS</div>
    <p>${rgGateIcon(3)} ${counts[3]} Gold · ${rgGateIcon(2)} ${counts[2]} Silver · ${rgGateIcon(1)} ${counts[1]} Bronze</p>
    ${cups.map(c => `<div class="mtCup ${c.won ? '' : 'locked'}">${trTile({id:c.id,tro:trCup(c.id,c.label,c.won ? pilotName() : 'COULD BE YOU'),label:c.label,detail:'RaceGOW',how:c.how,own:c.won,prize:!c.won,old:psCup(c.id)},'',false)}<div><b>${c.label}</b> · ${c.value}/${c.goal}
      <div class="mtProgress"><i style="width:${100*c.value/c.goal}%"></i></div>
      <small class="muted">${c.won ? 'Unlocked · Pin in Showcase' : c.how}</small></div></div>`).join('')}
  </section>`;
}
function rgTargets(t) {
  const stock = rgStock(t);
  if (!stock?.line) return null;
  const key = RG.sampleKey(stock), gold = rgGold[key];
  return gold ? {key, gold, silver: Math.ceil(gold * 13) / 10} : null;
}
function rgEarn(t, time) {
  const goal = rgTargets(t);
  if (!goal || !(time > 0 && Number.isFinite(time))) return '';
  const tier = time <= goal.gold ? 3 : time <= goal.silver ? 2 : 1;
  const medals = store.get(rgMedals(), {});
  if ((medals[goal.key] || 0) >= tier) return '';
  const prior = rgCollection(medals).cups;
  medals[goal.key] = tier;
  store.set(rgMedals(), medals);
  const unlocked = rgCollection(medals).cups.filter((c,i) => c.won && !prior[i].won);
  if (unlocked.length) race.newCups = [...(race.newCups || []), ...unlocked.map(c => c.label)];
  return ['','Bronze','Silver','Gold'][tier];
}
function rgMedalInfo(t) {
  const goal = rgTargets(t);
  if (!goal) return '';
  const tier = store.get(rgMedals(), {})[goal.key] || 0;
  return '<div class="rgTarget">' + (tier ? rgGateIcon(tier) + ['',' Bronze',' Silver',' Gold'][tier] : 'Clean lap for bronze') +
    (tier < 2 ? ' · Silver ' + fmtLap(goal.silver) : '') +
    (tier < 3 ? ' · Gold ' + fmtLap(goal.gold) : ' · Pilot Pass') + '</div>';
}
let rgRetryHold = 0;
function rgRetryTick(dt) {
  const rc = !document.hidden && fsDevice().m !== 'keyboard' && fsSticks();
  if (!rc || rc.thr > .15) { rgRetryHold = 0; return; }
  const m = STICK_MODES[stickMode()], left = rc[m[0]], right = rc[m[2]];
  if (rgRetryHold >= .6) {
    if (Math.abs(left) < .25 && Math.abs(right) < .25) {
      rgRetryHold = 0;
      $('#rgResBody [data-rg="again"]')?.click();
    }
  } else rgRetryHold = left < -.68 && right > .68 ? rgRetryHold + Math.min(.05,dt) : 0;
  const hint = $('#rgRetryHint');
  if (hint) hint.textContent = rgRetryHold >= .6 ? 'Center sticks to retry' : 'Low throttle · Hold sticks out to retry';
}
