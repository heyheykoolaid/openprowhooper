// ============================================================ Flag keys, post-run review, pilot warm-up
// (concatenated into the game module). docs/RECOGNITION-ROADMAP.md items 1-4.
// While flying: F = "that last call was wrong", Q = "I just did a trick and got nothing". After the run, Review lists
// every call with a replay of the moment and ✓ / ✗ / "it was actually…"; flagged and low-confidence calls come first.
// Saved as pro-whooper-session/2 (via: "review"), which test/benchmark.js already reads.
const recap = { trace: [], events: [], flags: [], id: null, started: null, play: null, cam: 'fpv', back: 'pause', dirty: false };
const RECAP_MAX = 100 * 60 * 8; // 8 minutes at 100 Hz
function recapReset() {
  recap.sample = false;
  recap.guest = false;
  recap.trace = [];
  recap.events = [];
  recap.flags = [];
  recap.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  recap.started = new Date().toISOString();
  recap.dirty = false;
  recap.mode = null;
  recap.spill = null;
  recap.pieces = [];
  recap.pieceN = 0;
  recap.telUpTo = -Infinity;
  try {
    recap.feel0 = feelSnap();
  } catch {
    recap.feel0 = null;
  }
}
// the game-feel settings a run was flown with (Garage → Advanced sliders, battery, flight mode, radio link, camera): shared
// flights carry them in summary.feel so the defaults can be tuned from what pilots really choose (tools/feel.js)
function feelSnap() {
  const f = {};
  for (const k in S.FEEL_KEYS) f[k] = Number.isFinite(+tune[k]) ? +tune[k] : 1;
  for (const k of [
    'batteryLife',
    'flightMode',
    'rcLinkHz',
    'rcDelayMs',
    'rcSmooth',
    'rcSmoothFactor',
    'camTilt',
    'camFov',
    'ratesType',
    'rateProfile',
    'wallGrip',
    'wallPull',
    'ceilPull',
    'deadSpin',
    'drain',
    'propCt',
    'propCq',
    'inflow',
    'propFM',
    'inertiaFeel'
  ])
    if (tune[k] !== undefined) f[k] = tune[k];
  if (f.batteryLife === undefined) f.batteryLife = true;
  return f;
}
function recapRow(row) {
  if (mode !== 'fly' || race.on) return;
  if (!recap.id) recapReset();
  recap.trace.push(row);
  if (!recap.mode && recap.trace.length > 100) recap.mode = train.on ? 'calibration' : session ? 'session' : 'free';
  if (recap.trace.length > RECAP_MAX) telSpill(recap.trace.shift());
  if (recap.pieces && recap.pieces.length && (!row[13] || row[14] || recap.pieces.length > 1)) telPieceGo();
}
function recapEvent(ev) {
  if (mode !== 'fly' || race.on || ev.name === 'near' || ev.name === 'Crash') return;
  const toks = ev.toks || [],
    t = Number.isFinite(ev.t) && ev.t <= detector.time ? drone.time - (detector.time - ev.t) : drone.time, // the call's own moment (a worker's answer can come a little after it)
    t0 = toks.length ? t - (detector.time - Math.min(...toks.map(k => k.t0))) : t - (ev.laps ? ev.laps * 4 : 1.5);
  recap.events.push({
    t: +t.toFixed(3),
    t0: +Math.max(recap.trace.length ? recap.trace[0][0] : 0, t0).toFixed(3),
    name: ev.name,
    exec: ev.exec,
    clean: ev.clean,
    obstacle: ev.obstacle || null,
    conf: ev.watch ? ev.watch.conf : null,
    fails: ev.watch ? ev.watch.fails : [],
    inv3d: ev.inv3d || undefined,
    verdict: null,
    actual: null
  });
}
// "maybe <trick>?": the trick library's guess where the rules called nothing (never scored). It goes in the review list
// like a call, so the pilot's ✓ / ✗ teaches the library and the rules (labels carry maybe: true).
function recapMaybe(m) {
  if (mode !== 'fly' || race.on || !m || typeof m.name !== 'string') return;
  const t = +(drone.time - (detector.time - m.t1)).toFixed(3),
    t0 = +(drone.time - (detector.time - m.t0)).toFixed(3);
  recap.events.push({
    t,
    t0: Math.max(recap.trace.length ? recap.trace[0][0] : 0, t0),
    name: m.name,
    exec: 'MAYBE',
    clean: null,
    obstacle: null,
    conf: m.sim,
    fails: [],
    verdict: null,
    actual: null,
    maybe: true
  });
  recap.dirty = true;
}
function recapFlag(kind) {
  if (mode !== 'fly' || race.on) return;
  if (kind === 'wrong') {
    const e = recap.events[recap.events.length - 1];
    if (!e || drone.time - e.t > 12) {
      flash('<b>NOTHING TO FLAG</b><small>no call in the last few seconds</small>', 'near');
      return;
    }
    e.flag = true;
    e.verdict = 'no';
    recap.dirty = true;
    flash(`<b>FLAGGED</b><small>"${e.name}" marked wrong — fix it in SKITTLES mode after the run</small>`, 'near');
  } else {
    recap.flags.push({ t: +drone.time.toFixed(3), actual: null });
    recap.dirty = true;
    flash('<b>MISSED TRICK NOTED</b><small>say what it was in SKITTLES mode after the run</small>', 'near');
  }
}
addEventListener('keydown', e => {
  if (mode !== 'fly' || race.on || train.on || coach.on || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
  if (e.code === 'KeyF') recapFlag('wrong');
  if (e.code === 'KeyQ') recapFlag('missed');
});
// ---- the review screen: game view on the left replaying the moment, the list on the right
const recapItems = () =>
  [
    ...recap.events.map((e, i) => ({ kind: 'call', i, t: e.t, e })).filter(x => !x.e.hidden),
    ...recap.flags.map((f, i) => ({ kind: 'miss', i, t: f.t, f })).filter(x => !x.f.hidden)
  ].sort((a, b) => {
    const pa = a.kind === 'miss' || a.e.flag || a.e.maybe ? 0 : a.e.conf != null && a.e.conf < 0.7 ? 1 : 2,
      pb = b.kind === 'miss' || b.e.flag || b.e.maybe ? 0 : b.e.conf != null && b.e.conf < 0.7 ? 1 : 2;
    return pa - pb || a.t - b.t;
  });
function openRecap(from) {
  if (!$('#judgeBox').classList.contains('hide')) stopJudge(); /* Judge the Bot's panel never stays over a review */
  if (recap.trace.length < TRACE_HZ) {
    flash('<b>NOTHING TO REPLAY YET</b><small>fly first</small>', 'near');
    return;
  }
  recap.back = from || 'pause';
  mode = 'recap';
  drone.armed = false;
  show(null);
  $('#hud').classList.add('hide');
  $('#recapUI').classList.remove('hide');
  document.body.classList.add('bbr');
  recap.saved = { pos: drone.pos, q: drone.q, vel: drone.vel };
  recapClipsReset();
  recap.rec = null;
  recap.review = recap.sample || !recap.guest && store.get('recapReview', true);
  const first = recap.review ? skPending()[0] || recapChrono()[0] : null;
  if (first) recapPlay(first);
  else {
    const [T0] = recapSpan();
    recap.play = { t: T0, playing: true, speed: 1, looping: true, loop: null, key: null };
  }
  renderRecap();
}
function closeRecap() {
  // someone else's run: before anything is sent, the answers in words, Send or Edit (owner, 2026-12-02: a slipped yes on a queue moment).
  // A call moved, stretched, graded or grouped with no answer is sent as nothing (it used to offer "count them as right").
  if (recap.guest && recap.review && !recap.sumOk) {
    const sum = recapSummaryRows();
    if (sum.said.length || sum.open.length) {
      recapSummaryAsk(sum).then(k => {
        if (k === 'send' || k === 'leave') {
          if (k === 'leave') recap.dirty = false;
          recap.sumOk = true;
          closeRecap();
        } else if (typeof HUB !== 'undefined' && HUB.nav) HUB.nav.next = null;
      });
      return;
    }
  }
  recap.sumOk = false;
  recap.said = null;
  if ($('#rcSaid')) $('#rcSaid').classList.add('hide');
  if (!recap.sample) quickReplicasGo(); // the answers are final now: fly their bot replicas
  recap.quick = null;
  $('#recapUI').classList.remove('quick');
  recapRecStop(true);
  recapSave();
  $('#recapUI').classList.remove('srPlayback');
  recap.play = null;
  $('#recapUI').classList.add('hide');
  $('#hud').classList.remove('hide');
  document.body.classList.remove('bbr');
  drone.reset(activeWorld.spawn);
  detector.reset(); /* the HUD comes back (owner: after Quick check there was no UI) */
  if (recap.guest) {
    const src = (recap.guestOf || {}).source,
      of0 = recap.guestOf,
      ev0 = recap.events.concat(recap.flags);
    if (src === 'desk' && desk.openFile && recap.events.some(e => e.verdict)) {
      const dn = store.get('deskDone', {});
      dn[desk.openFile] = 1;
      store.set('deskDone', dn);
    }
    if (src === 'desk' && of0 && of0.clip && (ev0.some(e => e.verdict) || recap.flags.length)) {
      const dq = store.get('deskQDone', {});
      dq[of0.clip] = Date.now();
      const ks = Object.keys(dq);
      if (ks.length > 2000) for (const k of ks.sort((x, y) => dq[x] - dq[y]).slice(0, ks.length - 2000)) delete dq[k];
      store.set('deskQDone', dq);
    } // a review-queue moment you judged
    recap.guest = false;
    recap.guestOf = null;
    if (LB.keep) {
      Object.assign(recap, LB.keep);
      LB.keep = null;
    } else {
      recapReset();
      recap.telDone = recap.id;
    }
    if (src === 'judge') {
      const k = (of0 || {}).clip;
      if (k && ev0.some(e => e.verdict)) {
        JG.done[k] = 1;
        store.set('judgeDone', JG.done);
      }
    }
    if (hubBack(ev0.some(e => e.verdict || e.actual))) return; // opened from the Review Hub: back there, or on to the next item
    if (src === 'judge') {
      mode = 'menu';
      show('#judgeScreen');
      judgeRender();
      return;
    }
    if (src === 'challenge') {
      mode = 'menu';
      show('#chScreen');
      chRender();
      return;
    }
    if (src === 'desk') {
      mode = 'menu';
      show('#deskScreen');
      deskRender();
    } else {
      mode = LB.from === 'results' ? 'paused' : 'menu';
      show('#lbScreen');
      lbRender();
    }
    return;
  }
  if (recap.sample) {
    recapReset();
    mode = 'menu';
    $('#hud').classList.add('hide');
    show('#mainMenu');
    return;
  }
  if (recap.back === 'hub') {
    if (!hubBack(recap.events.some(e => e.verdict) || recap.flags.some(f => f.actual))) hubOpen();
    return;
  }
  if (recap.back === 'results') {
    mode = 'paused';
    show('#resultsScreen');
  } else if (recap.back === 'menu') {
    mode = 'menu';
    show('#mainMenu');
  } else {
    mode = 'paused';
    show('#pause');
  }
}
// The player: the whole run on a timeline. Picking a call (or a mark on the timeline) jumps to it and loops that moment;
// scrubbing or stepping leaves the loop. p = { t, playing, speed, looping, loop: {a, b} | null, key }
// Every item on the timeline is a block with a start and an end the pilot can drag and stretch. The game's own times
// (e.t0, e.t) are kept; the pilot's version is e.span / f.t0..f.t and goes into the label next to them.
// Clips: the run starts as one piece. Split cuts the piece under the red line in two; picking a piece selects it, and
// its two handles trim it. Export records the selected piece. recap.clip is always the selected piece (or null).
function recapClipsReset() {
  const [T0, T1] = recapSpan();
  recap.clips = [{ a: T0, b: T1 }];
  recap.clipSel = null;
  recap.clip = null;
}
function recapClipPick(i) {
  recap.clipSel = i == null || !recap.clips[i] ? null : i;
  recap.clip = recap.clipSel == null ? null : recap.clips[recap.clipSel];
}
const recapClipAt = t => recap.clips.findIndex(c => t >= c.a && t <= c.b);
function recapClipSplit(t) {
  const i = recapClipAt(t);
  if (i < 0) return false;
  const c = recap.clips[i];
  if (t - c.a < 0.3 || c.b - t < 0.3) return false;
  recap.clips.splice(i, 1, { a: c.a, b: +t.toFixed(3) }, { a: +t.toFixed(3), b: c.b });
  recapClipPick(i + 1);
  return true;
}
function recapClipTrim(i, a, b) {
  const C = recap.clips,
    c = C[i];
  if (!c) return;
  const [T0, T1] = recapSpan(),
    lo = i > 0 ? C[i - 1].b : T0,
    hi = i < C.length - 1 ? C[i + 1].a : T1;
  a = Math.max(lo, Math.min(a, c.b - 0.3));
  b = Math.min(hi, Math.max(b, a + 0.3));
  c.a = +a.toFixed(3);
  c.b = +b.toFixed(3);
}
function recapClipDelete(i) {
  if (!recap.clips[i]) return;
  recap.clips.splice(i, 1);
  recapClipPick(null);
  if (!recap.clips.length) recapClipsReset();
}
// What a pilot can say a trick was: every trick in the book, plus the ways the book's names fall short when labelling
// real flying: the loop family and Mattys flown in open air (no object), trippies with nothing in the middle, and
// single laps (the book's trippy and orbit are two laps). A variant is stored as the book's name plus `openAir` /
// `laps` on the label, so the benchmark still compares like with like.
const RECAP_VARIANTS = [
  'Powerloop (open air)',
  'Inverted 360 Powerloop (open air)',
  'Matty Flip (open air)',
  'Split S (open air)',
  'Immelmann (open air)',
  'Trippy Spin x1',
  'Trippy Spin x1 (open air)',
  'Trippy Spin (open air)',
  'Double Rolling Trippy Spin (open air)',
  'Orbit x1'
];
// Tricks the book does not have (a Rollback, a local move, something new): the pilot types the name once and it is
// offered from then on (kept in this browser). Labels carry `custom: true`; the detector has no rule for them yet, so
// they are the raw material for writing one (tools/signatures.js lists what was measured in each).
const recapCustom = () => (store.get('customTricks', []) || []).filter(x => typeof x === 'string').slice(0, 60);
const recapCleanTrick = v =>
  String(v || '')
    .replace(/[\u0000-\u001f<>"&]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 40);
function recapAddCustom(v) {
  const n = recapCleanTrick(v);
  if (n.length < 2) return null;
  const L = recapCustom();
  const have = [...ALL_TRICKS().map(x => nameOf(x)), ...RECAP_VARIANTS, ...L].find(x => x.toLowerCase() === n.toLowerCase());
  if (have) return have;
  L.push(n);
  if (!recap.sample) store.set('customTricks', L);
  return n;
}
// names other pilots gave the moment being reviewed (a queue row: "toasty.fpv labelled it Dolphin Dive 360"): offered in this review's
// lists so the reviewer can agree with a trick the book and their own browser do not have (owner, 2026-12-06). Other people's text:
// cleaned here, escaped where drawn.
const recapOffered = () => (recap.guest && Array.isArray(recap.offer) ? recap.offer : []);
function recapOfferSet(list) {
  const seen = new Set();
  recap.offer = (list || [])
    .map(recapCleanTrick)
    .filter(n => n.length >= 2 && n !== 'not a trick' && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
    .slice(0, 8);
}
const recapNames = () => {
  const base = ALL_TRICKS().map(x => nameOf(x)),
    low = new Set(base.map(x => x.toLowerCase()));
  return abcSort([
    ...base,
    ...RECAP_VARIANTS.filter(v => !base.includes(v)),
    ...recapCustom().filter(v => !base.includes(v)),
    ...recapOffered().filter(v => !low.has(v.toLowerCase()) && !RECAP_VARIANTS.includes(v) && !recapCustom().includes(v))
  ]);
};
// a trick the pilot named themselves, in their own run: post it to the trick board (src/challenge.js)
const recapChBtn = nm =>
  nm && !recap.sample && !recap.guest && recapCustom().includes(nm)
    ? `<button data-rc="challenge" title="Put this new trick on the trick board: other pilots watch it and try it; once 2 of them match it, it is a community trick">🏆 Post as a challenge</button>`
    : '';
// k / i: the row it belongs to (the list's rows); none: the picked trick (the bar under the view)
const recapNewHtml = (k, i) =>
  `<span class="rcNew"><input data-rcnew="1" maxlength="40" placeholder="or name a new trick…" onkeydown="event.stopPropagation(); if (event.key === 'Enter') this.nextElementSibling.click()"><button data-rc="newtrick"${k ? ` data-k="${k}" data-i="${i}"` : ''} title="Use this name for this trick (it is remembered for next time)">Use</button></span>`;
function recapVariant(name) {
  if (
    name &&
    (recapCustom().includes(name) ||
      (recapOffered().includes(name) && !RECAP_VARIANTS.includes(name) && !ALL_TRICKS().some(x => nameOf(x) === name)))
  )
    return { actual: name, custom: true };
  if (!name || !RECAP_VARIANTS.includes(name)) return { actual: name || null };
  const openAir = / \(open air\)$/.test(name),
    b = name.replace(/ \(open air\)$/, ''),
    one = / x1$/.test(b);
  return {
    actual: one ? (b === 'Orbit x1' ? 'Orbits' : b.replace(/ x1$/, '')) : b,
    variant: name,
    openAir: openAir || undefined,
    laps: one ? 1 : undefined
  };
}
// A tile can hold more than one trick: the first is what the block is called, `extra` lists the tricks that follow it
// inside the same stretch, in order (a combo the pilot does not want to cut into separate blocks).
const recapExtra = it => (it.kind === 'call' ? it.e.extra : it.f.extra) || [];
function recapTileAdd(it, name) {
  if (!it || !name) return;
  const o = it.kind === 'call' ? it.e : it.f;
  (o.extra = o.extra || []).push(name);
  if (o.extra.length > 8) o.extra.length = 8;
  recap.dirty = true;
}
function recapTileDel(it, k) {
  if (!it) return;
  const o = it.kind === 'call' ? it.e : it.f;
  if (o.extra) {
    o.extra.splice(k, 1);
    if (!o.extra.length) delete o.extra;
  }
  recap.dirty = true;
}
const recapTileHtml = (it, names) =>
  `<span class="rcTile">${recapExtra(it)
    .map(
      (n, k) =>
        `<span class="rcChip">→ ${esc(n)}<button data-rc="tiledel" data-k="${k}" title="Take this trick out of the tile">✕</button></span>`
    )
    .join(
      ''
    )}<select data-rctile="1" title="This tile was more than one trick: add the next one (a combo in one tile)"><option value="">＋ trick in this tile…</option>${names.map(n => `<option>${n}</option>`).join('')}</select></span>`;
// Combos made by hand: pick several tricks in the list (click, Ctrl-click, Shift-click) and press Combo. Each trick keeps
// its own block and label; they share a group number (`grp`), shown as a yellow frame, and go out as `group` / `groupLen`.
const recapObj = it => (it.kind === 'call' ? it.e : it.f),
  recapKey = it => it.kind + it.i;
const recapChrono = () =>
  recapItems()
    .slice()
    .sort((a, b) => recapSpanOf(a)[0] - recapSpanOf(b)[0]);
function recapPick(key, ev) {
  const M = recap.multi || (recap.multi = new Set()),
    L = recapChrono().map(recapKey);
  if (ev && ev.shiftKey && recap.lastPick && L.includes(recap.lastPick)) {
    const a = L.indexOf(recap.lastPick),
      b = L.indexOf(key);
    for (let i = Math.min(a, b); i <= Math.max(a, b); i++) M.add(L[i]);
  } else if (ev && (ev.ctrlKey || ev.metaKey)) {
    if (M.has(key)) M.delete(key);
    else M.add(key);
    recap.lastPick = key;
  } else {
    M.clear();
    M.add(key);
    recap.lastPick = key;
  }
}
function recapGroup() {
  const M = recap.multi;
  if (!M || M.size < 2) return;
  const id = (recap.grpN = (recap.grpN || 0) + 1);
  for (const it of recapItems()) if (M.has(recapKey(it))) recapObj(it).grp = id;
  recap.dirty = true;
}
function recapUngroup(it) {
  if (!it) return;
  const g = recapObj(it).grp;
  if (g == null) return;
  const mates = recapItems().filter(x => recapObj(x).grp === g);
  delete recapObj(it).grp;
  if (mates.length <= 2) for (const x of mates) delete recapObj(x).grp;
  recap.dirty = true;
}
function recapDeselect() {
  const p = recap.play;
  let had = false;
  if (p && (p.key || p.loop)) {
    p.key = null;
    p.loop = null;
    had = true;
  }
  if (recap.clipSel != null) {
    recapClipPick(null);
    had = true;
  }
  if (recap.multi && recap.multi.size) {
    recap.multi.clear();
    had = true;
  }
  return had;
}
const recapSpanOf = it => (it.kind === 'call' ? it.e.span || [it.e.t0, it.e.t] : [it.f.t0 ?? it.f.t - 2, it.f.t]);
function recapSetSpan(it, a, b) {
  const [T0, T1] = recapSpan();
  a = Math.max(T0, Math.min(T1 - 0.1, a));
  b = Math.max(a + 0.1, Math.min(T1, b));
  a = +a.toFixed(3);
  b = +b.toFixed(3);
  if (it.kind === 'call') it.e.span = [a, b];
  else {
    it.f.t0 = a;
    it.f.t = b;
  }
  recap.dirty = true;
}
// the stretch of the run the timeline shows: all of it, or a zoomed window that follows the playhead
function recapView() {
  const [T0, T1] = recapSpan(),
    z = recap.zoom;
  if (!z || z >= T1 - T0) return [T0, T1];
  let a = recap.viewA ?? T0;
  a = Math.max(T0, Math.min(T1 - z, a));
  return [a, a + z];
}
function recapViewFollow(force) {
  const z = recap.zoom,
    p = recap.play;
  if (!z || !p || recap.drag) return false;
  const [a, b] = recapView();
  if (!force && p.t >= a + z * 0.02 && p.t <= b - z * 0.06) return false;
  recap.viewA = p.t - z * (force ? 0.5 : 0.15);
  return true;
}
function recapZoom(dir) {
  const [T0, T1] = recapSpan(),
    W = T1 - T0,
    cur = recap.zoom && recap.zoom < W ? recap.zoom : W,
    steps = [5, 10, 20, 40, 80, 160].filter(x => x < W);
  let z;
  if (dir > 0)
    z =
      steps
        .slice()
        .reverse()
        .find(x => x < cur - 0.01) ??
      steps[0] ??
      0;
  else z = steps.find(x => x > cur + 0.01) ?? 0;
  recap.zoom = z || 0;
  recapViewFollow(true);
  renderRecapBar();
}
const recapSpan = () => {
  const T = recap.trace;
  return T.length ? [T[0][0], T[T.length - 1][0]] : [0, 1];
};
function recapPlay(it) {
  if (!it || !recap.trace.length) return;
  if (recap.review && !recap.quick && recap.clip) recapClipPick(null);
  const [T0, T1] = recapSpan(),
    old = recap.play || { speed: 1, looping: true };
  const sp = recapSpanOf(it),
    a = sp[0] - 1.2,
    b = sp[1] + 0.9;
  recap.play = {
    t: Math.max(T0, a),
    playing: true,
    speed: old.speed,
    looping: recap.review && !recap.quick ? true : old.looping,
    loop: { a: Math.max(T0, a), b: Math.min(T1, b) },
    key: it.kind + it.i
  };
}
// Moving the red line inside the trick being reviewed keeps the loop; moving it off the trick lets go, and playback
// carries on from there (sticky on the trick, never stuck on it).
function recapSeek(t, keepLoop) {
  const p = recap.play;
  if (!p) return;
  const [T0, T1] = recapSpan();
  p.t = Math.max(T0, Math.min(T1, t));
  if (!keepLoop && p.loop && (p.t < p.loop.a - 0.05 || p.t > p.loop.b + 0.05)) {
    p.loop = null;
    p.left = true;
  }
}
function recapRowAt(t) {
  const T = recap.trace;
  let lo = 0,
    hi = T.length - 1;
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (T[m][0] <= t) lo = m;
    else hi = m;
  }
  return T[lo];
}
function recapStep(dt) {
  const p = recap.play;
  if (!p || !recap.trace.length) return;
  const [T0, T1] = recapSpan();
  const C = recap.clip,
    R = recap.rec;
  if (p.playing) {
    p.t += dt * p.speed;
    if (R) {
      if (p.t >= R.b) {
        p.t = R.b;
        p.playing = false;
        recapRecStop();
      }
    } else if (C && p.looping) {
      if (p.t > C.b || p.t < C.a - 0.05) p.t = C.a;
    } else if (p.loop && p.looping && p.t > p.loop.b + 0.4) p.t = p.loop.a;
    else if (p.loop && !p.looping && p.t > p.loop.b + 0.4) p.loop = null;
    if (p.t>=T1 && p.looping && p.loop && !R && !C && (recap.review || $('#recapUI').classList.contains('srPlayback'))) p.t=p.loop.a;
    if (p.t >= T1) {
      p.t = T1;
      p.playing = false;
      recapBarState();
    }
  }
  const r = recapRowAt(p.t);
  drone.pos = S.v3(r[1], r[2], r[3]);
  drone.q = { w: r[4], x: r[5], y: r[6], z: r[7] };
  drone.vel = S.v3(r[21], r[22], r[23]);
  for (let i = 0; i < 4; i++) drone.motorW[i] = r[13] && p.playing ? 2600 : 0;
  camMode = recap.cam;
  const trail = [];
  for (let k = 15; k >= 1; k--) {
    const q = recapRowAt(Math.max(T0, p.t - k * 0.03));
    trail.push({ thr: q[11], roll: q[24], pitch: q[25], yaw: q[26] });
  }
  drawSticks($('#recapSticks'), { thr: r[11], roll: r[24], pitch: r[25], yaw: r[26] }, trail);
  const now = recap.events.filter(e => p.t >= e.t - 0.15 && p.t <= e.t + 0.9);
  $('#recapNow').innerHTML = now.map(e => `${esc(e.name)}<small>${esc(e.exec || '')}</small>`).join(''); // a guest run's calls came from someone else's file
  if (R) {
    const m = $('#rcRecMsg');
    if (m) m.textContent = `● recording ${(p.t - R.a).toFixed(1)} / ${(R.b - R.a).toFixed(1)} s`;
  }
  if ($('#recapUI').classList.contains('srPlayback') && !recap.review) finishHighlight();
  if (recapViewFollow()) renderRecapBar();
  const head = $('#rcHead');
  if (head) {
    const [V0, V1] = recapView();
    head.style.left = ((p.t - V0) / Math.max(0.01, V1 - V0)) * 100 + '%';
    $('#rcTime').textContent = `${fmtT(p.t - T0)} / ${fmtT(T1 - T0)}`;
  }
}
const recapSel = () => {
  const p = recap.play;
  if (!p || !p.key) return null;
  return recapItems().find(it => it.kind + it.i === p.key) || null;
};
// what the pilot says a call really was: the same trick (= correct), another trick, or not a trick at all
// after a verdict on the last trick still in sight, the list scrolls on: that row goes to the top and the next ones come
// into view (nothing moves while the next row is already fully visible)
function recapAutoScroll(key) {
  if (!document.querySelector('.skAll[open]')) return;
    box = row && row.closest('.rvSide');
  if (!row || !box) return;
  let next = row.nextElementSibling;
  while (next && !next.classList.contains('rvItem')) next = next.nextElementSibling;
  if (!next) return;
  const bb = box.getBoundingClientRect(),
    nb = next.getBoundingClientRect();
  if (nb.bottom <= bb.bottom - 4) return;
  box.scrollTop += row.getBoundingClientRect().top - bb.top - 8;
}
// the answers on someone else's run, in words: what will be sent, and what was touched but not answered (sent as nothing)
function recapSummaryRows() {
  const [T0] = recapSpan(),
    said = [],
    open = [];
  for (const e of recap.events) {
    if (e.hidden && !(e.verdict === 'no')) continue;
    const at = fmtT((e.span ? e.span[0] : e.t0 != null ? e.t0 : e.t) - T0);
    if (e.verdict === 'yes') said.push({ at, game: e.name, you: '✓ yes, ' + e.name, ok: true });
    else if (e.verdict === 'no' && e.actual)
      said.push({ at, game: e.name, you: e.actual === 'not a trick' ? '✗ not a trick' : '✗ it was ' + e.actual, ok: false });
    else if (e.span || e.execActual || e.grp != null || (e.extra && e.extra.length)) open.push({ at, game: e.name });
  }
  for (const f of recap.flags)
    if (!f.hidden && f.actual)
      said.push({ at: fmtT((f.t0 != null ? f.t0 : f.t) - T0), game: '(nothing called)', you: '＋ ' + f.actual, ok: true });
  return { said, open };
}
function recapSummaryAsk(sum) {
  const who = String((recap.guestOf || {}).name || 'this pilot');
  const rows = sum.said
    .map(r => `<tr><td>${esc(r.at)}</td><td>${esc(r.game)}</td><td class="${r.ok ? 'ok' : 'bad'}"><b>${esc(r.you)}</b></td></tr>`)
    .join('');
  const op = sum.open.length
    ? `<p class="note">Changed but not answered, so nothing is sent for ${sum.open.length === 1 ? 'it' : 'them'}: ${sum.open
        .map(r => esc(r.game) + ' @ ' + esc(r.at))
        .join(', ')}. Go back and press ✓ Yes or pick what it was if you meant to answer.</p>`
    : '';
  const body = `${rows ? `<table class="rcSum"><tr><th>at</th><th>the game said</th><th>you said</th></tr>${rows}</table>` : ''}${op}`;
  return sum.said.length
    ? procChoose(`Send your answers on ${who}'s run?`, body, [
        { k: 'send', label: 'Send', primary: true },
        { k: 'edit', label: '✎ Edit' }
      ])
    : procChoose('Nothing answered yet', body, [
        { k: 'edit', label: '✎ Back to it', primary: true },
        { k: 'leave', label: 'Leave without sending' }
      ]);
}
function recapSetCall(i, val) {
  const e = recap.events[i];
  if (!e) return;
  if (!val) {
    e.verdict = null;
    e.actual = null;
  } else if (val === e.name) {
    e.verdict = 'yes';
    e.actual = null;
  } else {
    e.verdict = 'no';
    e.actual = val;
  }
  recap.dirty = true;
  recap.said = val ? { i, at: Date.now() } : null;
  recapSaidShow();
}
// the confirmation strip (owner, 2026-12-02: a slipped yes): after every answer, what was said, in words, with Undo and Change
const RC_SAID_S = 8;
function recapSaidShow() {
  let el = $('#rcSaid');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rcSaid';
    $('#recapUI').appendChild(el);
  }
  const S0 = recap.said,
    e = S0 && recap.events[S0.i];
  clearTimeout(recapSaidShow.tm);
  if (!e || !e.verdict || mode !== 'recap' || Date.now() - S0.at > RC_SAID_S * 1000) {
    el.classList.add('hide');
    return;
  }
  const what =
    e.verdict === 'yes'
      ? `<b>✓ yes</b>, it was <b>${esc(e.name)}</b>`
      : e.actual === 'not a trick'
        ? `<b>✗ not a trick</b> <small>(the game said ${esc(e.name)})</small>`
        : `<b>✗ it was ${esc(e.actual)}</b> <small>(the game said ${esc(e.name)})</small>`;
  const when = recap.sample ? 'practice only · discarded on Done' : recap.guest
    ? typeof HUB !== 'undefined' && HUB.nav && HUB.nav.open
      ? 'sent when you leave this moment, with 10 s to undo'
      : 'sent when you press Done'
    : 'kept with your run';
  el.innerHTML = `<span>You said: ${what} · <small>${when}</small></span><button data-rc="saidundo" data-i="${S0.i}">↶ Undo</button><button data-rc="saidchange" data-i="${S0.i}">✎ Change</button>`;
  el.classList.remove('hide');
  recapSaidShow.tm = setTimeout(recapSaidShow, RC_SAID_S * 1000 + 50);
}
// A trick the pilot adds starts AT the red line and runs 1.5 s (drag its end to fit). Playback is left alone.
function recapAddAt(t, len = 1.5) {
  const [, T1] = recapSpan(),
    a = Math.min(t, T1 - 0.2),
    f = { t0: +a.toFixed(3), t: +Math.min(T1, a + len).toFixed(3), actual: null, added: true };
  recap.flags.push(f);
  recap.dirty = true;
  if (recap.play) {
    recap.multi?.clear();
    recap.play.key = 'miss' + (recap.flags.length - 1);
    recap.play.playing = false;
    recap.play.looping = true;
    if (recap.clip) recapClipPick(null);
    recap.play.loop = skLoop({ kind: 'miss', f });
  }
  return f;
}
// "…then": the next trick of the same combo, starting where the selected one ends (a call that was really two tricks)
function recapAddAfter(it) {
  if (!it) return;
  const sp = recapSpanOf(it),
    f = recapAddAt(sp[1], 1.2),
    o = recapObj(it);
  if (o.grp == null) o.grp = recap.grpN = (recap.grpN || 0) + 1;
  f.grp = o.grp;
} // "then…" makes the two a combo
// Deleting takes a trick off the timeline and the list, whoever put it there. A deleted game call is still remembered as
// "not a trick" (that is a label, and a useful one); a deleted added trick is simply gone. Nothing is lost until the
// review is closed: "Bring back deleted" restores them all.
function recapRemove(it) {
  if (!it) return;
  const o = recapObj(it);
  o.hidden = true;
  delete o.grp;
  if (it.kind === 'call') {
    o.verdict = 'no';
    o.actual = 'not a trick';
  }
  if (recap.play && recap.play.key === recapKey(it)) {
    recap.play.key = null;
    recap.play.loop = null;
  }
  if (recap.multi) recap.multi.delete(recapKey(it));
  recap.dirty = true;
}
function recapRestoreAll() {
  for (const e of recap.events)
    if (e.hidden) {
      e.hidden = false;
      e.verdict = null;
      e.actual = null;
    }
  for (const f of recap.flags) if (f.hidden) f.hidden = false;
  recap.dirty = true;
}
const recapHiddenN = () => recap.events.filter(e => e.hidden).length + recap.flags.filter(f => f.hidden).length;
function recapBarState() {
  const b = $('#rcPlay'),
    p = recap.play;
  if (b && p) b.textContent = p.playing ? '⏸' : '▶';
  const l = $('#rcLoop');
  if (l && p) l.classList.toggle('lp', !!p.looping);
}
// Skittles uses the flight clock throughout. Pending includes skipped items on a later pass.
function skPending() {
  return recapChrono().filter(it => it.e ? !(it.e.verdict === 'yes' || (it.e.verdict === 'no' && it.e.actual)) : !it.f.actual);
}
function skNext() {
  const key = recap.play.key, list = recapChrono(), at = list.findIndex(it => recapKey(it) === key);
  const pending = new Set(skPending().map(recapKey));
  return list.slice(at + 1).concat(list.slice(0, Math.max(0, at))).find(it => pending.has(recapKey(it)));
}
function skLoop(it) {
  const [lo, hi] = recapSpan(), [a,b] = recapSpanOf(it);
  return { a: Math.max(lo, a - 1.2), b: Math.min(hi, b + 0.9) };
}
// Bound SVG size by viewport resolution. Keep each bucket's signed peak so short rolls survive Fit.
function skMotion(rows, start, width) {
  const bins = 760, axes = ['#64e7ff','#ff9c61','#cd9eff'];
  const peaks = axes.map(() => new Float32Array(bins));
  const used = new Set();
  let scale = 360;
  for (const row of rows) {
    if (row[0] < start) continue;
    if (row[0] > start + width) break;
    const k = Math.min(bins - 1, Math.floor((row[0] - start) / width * bins));
    used.add(k);
    for (let j=0; j<3; j++) {
      const v = Number(row[j+8]);
      if (!Number.isFinite(v)) continue;
      if (Math.abs(v) > Math.abs(peaks[j][k])) peaks[j][k] = v;
      scale = Math.max(scale, Math.abs(v));
    }
  }
  return `<svg class="skMotion" viewBox="0 0 760 48" preserveAspectRatio="none" aria-label="Roll, pitch and yaw rates">
    <path d="M0 24H760" stroke="#424651"/>
    ${peaks.map((p,j) => `<polyline fill="none" stroke="${axes[j]}" vector-effect="non-scaling-stroke" stroke-width="1.4" points="${Array.from(used,k => k+','+(24-p[k]*22/scale).toFixed(1)).join(' ')}"/>`).join('')}</svg>`;
}
function skPanel(sel, names, T0) {
  const selBox = !sel
    ? '<span class="note">Click a trick to pick it. Drag it to move it, drag an end to stretch it, zoom in for fine work. Add a trick at the red line with ＋.</span>'
    : sel.kind === 'miss'
      ? `<b>${sel.f.added ? 'Added' : 'Missed'} @ ${fmtT(recapSpanOf(sel)[0] - T0)}</b><select data-rcmiss="${sel.i}"><option value="">what was it?</option>${names.map(n => `<option ${sel.f.actual === n ? 'selected' : ''}>${n}</option>`).join('')}</select>${recapNewHtml()}${recapChBtn(sel.f.actual)}${recapTileHtml(sel, names)}<span class="rcExec" title="How was it flown?">${[
          ['CLEAN', 'clean'],
          ['SLOPPY', 'sloppy'],
          ['BUMP', 'bump'],
          ['CRASH', 'crash']
        ]
          .map(
            ([x, l]) =>
              `<button data-rc="execm" data-i="${sel.i}" data-x="${x}" class="${x === 'CRASH' ? 'crash ' : ''}${sel.f.execActual === x ? 'on' : ''}">${l}</button>`
          )
          .join(
            ''
          )}</span><button data-rc="then" title="Add the next trick of this combo, starting where this one ends (T)">＋ then…</button><button data-rc="remove" title="Take this off the timeline (Delete key)">🗑 Delete</button>`
      : `<b>${esc(sel.e.name)} @ ${fmtT(recapSpanOf(sel)[0] - T0)}</b>${recapYesBtn(sel.i, sel.e)}${recapCallSelect(sel.i, sel.e, names)}${recapNewHtml()}${recapChBtn(sel.e.verdict === 'no' ? sel.e.actual : null)}${recapTileHtml(sel, names)}${recapExecBtns(sel.i, sel.e)}<button data-rc="then" title="It was really a combo: add the next trick, starting where this one ends (T)">＋ then…</button>${sel.e.span ? '<button data-rc="unspan" title="Put it back where the game had it">Reset timing</button>' : ''}<button data-rc="remove" title="Take this off the timeline: it was not a trick (Delete key)">🗑 Delete</button>`;
  const pending = skPending().filter(it => recapKey(it) !== recap.play.key);
  const next = skNext();
  const start = next ? pending.findIndex(it => recapKey(it) === recapKey(next)) : 0;
  const queue = pending.slice(start).concat(pending.slice(0,start));
  return `<section class="skActive">
    <strong>${sel ? sel.e ? 'Was that ' + esc(sel.e.name) + '?' : 'What did we miss?' : 'Full flight'}</strong>
    ${sel?.e ? recapSaidHtml(sel.e) : ''}
    <div class="row rcSel">${selBox}</div>
    ${sel ? tellApart(sel.e ? [sel.e.name,sel.e.actual] : [sel.f.actual], true) : ''}
    <div class="row">
      ${sel ? '<button data-rc="skReplay">↻ Replay trick</button><button data-rc="skUnsure" title="Clear the answer and leave this moment open">Not sure</button>' : ''}
      ${queue.length ? '<button class="primary" data-rc="skNext">Next clip →</button>' : '<button class="primary" data-rc="close">Done</button>'}
    </div></section>
    ${queue.length ? '<h4>Up next · '+queue.length+'</h4>' : ''}
    <div class="skQueue">${queue.map(it => `<button class="skPick" data-rc="go" data-k="${it.kind}" data-i="${it.i}"><span>▶ &nbsp; ${fmtT(recapSpanOf(it)[0]-T0)}</span> ${it.e ? esc(it.e.name) : 'Missed trick'}${it.e?.flag ? ' ⚑' : ''}</button>`).join('')}</div>`;
}

function renderRecapBar() {
  const el = $('#recapBar'),
    p = recap.play;
  if (!el || !p) return;
  const [T0, T1] = recapSpan(),
    [V0, V1] = recapView(),
    W = Math.max(0.01, V1 - V0),
    pc = t => (((t - V0) / W) * 100).toFixed(2),
    wd = (a, b) => Math.max(0.5, ((b - a) / W) * 100).toFixed(2);
  const chrono = recapItems()
      .slice()
      .sort((a, b) => a.t - b.t),
    sel = recapSel(),
    names = recapNames();
  const marks = chrono
    .map((it, k) => {
      const on = p.key === it.kind + it.i;
      const sp = recapSpanOf(it),
        H = '<i class="rcH l"></i><i class="rcH r"></i>',
        pos = `left:${pc(sp[0])}%;width:${wd(sp[0], sp[1])}%;top:${19 + (k % 3) * 18}px`;
      if (sp[1] < V0 || sp[0] > V1) return '';
      if (it.kind === 'miss')
        return `<div class="rcM add ${it.f.actual ? 'ok' : ''} ${on ? 'on' : ''}" style="${pos}" data-rcm="miss" data-i="${it.i}" title="${esc(it.f.actual || 'trick you added — say what it was')} · drag to move, drag an end to stretch">${H}<span class="rcT">${esc(it.f.actual || '＋ ?')}${recapExtra(it).length ? ' → ' + esc(recapExtra(it).join(' → ')) : ''}</span></div>`;
      const e = it.e,
        gone = e.verdict === 'no' && e.actual === 'not a trick',
        cls =
          e.verdict === 'yes'
            ? 'ok'
            : gone
              ? 'gone'
              : e.verdict === 'no'
                ? 'bad'
                : e.flag || (e.conf != null && e.conf < 0.7)
                  ? 'unsure'
                  : '';
      return `${e.span ? `<div class="rcSpan" style="left:${pc(e.t0)}%;width:${wd(e.t0, e.t)}%" title="where the game put it"></div>` : ''}<div class="rcM ${cls} ${on ? 'on' : ''}" style="${pos}" data-rcm="call" data-i="${it.i}" title="${esc(e.name)}${e.actual ? ' → ' + esc(e.actual) : ''} · drag to move, drag an end to stretch">${H}<span class="rcT">${esc(e.verdict === 'no' && e.actual && !gone ? e.actual : e.name)}${recapExtra(it).length ? ' → ' + esc(recapExtra(it).join(' → ')) : ''}</span></div>`;
    })
    .join('');

  if (!recap.clips) recapClipsReset();
  const C = recap.clip,
    clipBand =
      (C ? `<div class="rcClip" style="left:${pc(C.a)}%;width:${wd(C.a, C.b)}%"></div>` : '') +
      `<div class="rcClips">${recap.clips.map((c, i) => (c.b < V0 || c.a > V1 ? '' : `<div class="rcCl ${i === recap.clipSel ? 'on' : ''}" data-rcclip="${i}" style="left:${pc(c.a)}%;width:${wd(c.a, c.b)}%" title="Clip ${i + 1} · ${(c.b - c.a).toFixed(1)} s · click to select, then drag its ends to trim">${i === recap.clipSel ? '<i class="rcH l"></i><i class="rcH r"></i>' : ''}<span class="rcT">clip ${i + 1}</span></div>`)).join('')}</div>`;
  document.body.classList.toggle('rcWide', !recap.review);
  const stepS = [1, 2, 5, 10, 15, 30, 60, 120].find(x => W / x <= 14) || 300,
    ticks = [];
  for (let t = Math.ceil((V0 - T0) / stepS) * stepS + T0; t <= V1; t += stepS)
    ticks.push(`<i style="left:${pc(t)}%">${fmtT(t - T0 + 0.05)}</i>`);
  const loopBand =
    p.loop && p.looping
      ? `<div class="rcLoopBand" style="left:${pc(p.loop.a)}%;width:${wd(p.loop.a, p.loop.b)}%" title="Looping this trick: drag the red line off it to play on"></div>`
      : '';
  el.innerHTML = `<div class="rcTrack ${recap.review ? 'skTrack' : ''}" id="rcTrack">${recap.review ? skMotion(recap.trace, V0, W) : ''}${clipBand}${loopBand}<div class="rcRuler" title="Drag here to move through the run">${ticks.join('')}</div><div class="rcMarks">${marks}</div><div id="rcHead"><b></b></div></div>
    ${recap.review ? '<div class="rcLegend"><span style="color:#64e7ff">Roll</span><span style="color:#ff9c61">Pitch</span><span style="color:#cd9eff">Yaw</span><span><i style="background:#9aa0ad"></i>not reviewed</span><span><i style="background:#9aa0ad;box-shadow:0 0 0 2px #ffd34d"></i>not reviewed · unsure or flagged</span><span><i style="background:#35d07f"></i>approved</span><span><i style="background:#ff9a3d"></i>corrected</span><span><i style="background:#ff5a4d"></i>not a trick</span><span><i style="background:#5ab0ff"></i>added by you</span></div>' : ''}
    <div class="rcRow"><button data-rc="prev" title="Previous trick ([)">⏮</button><button data-rc="back" title="Back 1 s (←)">−1s</button><button data-rc="fb" title="Back one frame (,)">◂</button><button data-rc="toggle" id="rcPlay" class="primary" title="Play / pause (Space)">⏸</button><button data-rc="ff" title="Forward one frame (.)">▸</button><button data-rc="fwd" title="Forward 1 s (→)">+1s</button><button data-rc="next" title="Next trick (])">⏭</button>
      <select id="rcSpeed" title="Playback speed">${[0.1, 0.25, 0.5, 1, 2].map(v => `<option value="${v}" ${p.speed === v ? 'selected' : ''}>${v}×</option>`).join('')}</select>
      <button data-rc="loop" id="rcLoop" title="Repeat the selected trick instead of playing on (L)">⟲ loop</button>${recap.review ? '' : '<button data-rc="zin" title="Zoom the timeline in (+ or mouse wheel)">🔍＋</button><button data-rc="zout" title="Zoom out (−)">🔍−</button>'}<button data-rc="cam" title="Camera (C): FPV, smooth FPV, chase, cine, tripod, orbit (drag to turn, wheel to zoom)">📷 ${RCAM.names[recap.cam] || 'FPV'}</button><span id="rcTime"></span>
    </div>
    ${recap.review ? '<div class="rcRow"><button data-rc="skFull">▶ Play full flight</button><button data-rc="add" class="add" title="At the playhead (A)">＋ Add missed trick</button><button data-rc="zin" title="Zoom the timeline in (+ or mouse wheel)">🔍＋</button><button data-rc="zout" title="Zoom out (−)">🔍−</button><button data-rc="skFit">Fit flight</button><button data-rc="skLeft" title="Pan earlier">←</button><button data-rc="skRight" title="Pan later">→</button></div>' : ''}
    <div class="rcRow"><b>Clips</b><button data-rc="split" title="Cut the replay in two at the red line (S)">✂ Split here</button><button data-rc="in" title="Trim the start of the clip to the red line (I)">[ In</button><button data-rc="out" title="Trim the end of the clip to the red line (O)">Out ]</button>
      <span class="note">${C ? `clip ${recap.clipSel + 1} of ${recap.clips.length} · ${fmtT(C.a - T0)} → ${fmtT(C.b - T0)} · ${(C.b - C.a).toFixed(1)} s · drag its ends to trim` : recap.clips.length > 1 ? 'click a clip on the bottom strip to select it' : sel ? 'no clip picked: export uses the selected trick' : 'move the red line and Split, then pick a clip'}</span>
      ${C ? '<button data-rc="clipdel" title="Throw this clip away (the rest stay)">🗑 Clip</button>' : ''}${recap.clips.length > 1 || C ? '<button data-rc="clipclear" title="Back to one uncut run">Reset</button>' : ''}<select id="rcFmt" title="The video's shape: 16:9 for YouTube, 9:16 for Shorts / Reels / TikTok, 1:1 square">${[
        '16:9',
        '9:16',
        '1:1'
      ]
        .map(f => `<option ${store.get('clipFmt', '16:9') === f ? 'selected' : ''}>${f}</option>`)
        .join(
          ''
        )}</select><button data-rc="exportclip" class="primary" title="Record the clip from this camera, at this speed, as a video file">⬇ Export video</button><span id="rcRecMsg" class="note"></span>
      <label class="chk" style="margin-left:auto"><input type="checkbox" id="rcReview" ${recap.review ? 'checked' : ''}> SKITTLES mode</label><button data-rc="close">${recap.review ? 'Done' : 'Close'}</button></div>
    `;
  recapBarState();
}
// how it was flown, as the pilot saw it: the game's own grade is outlined until the pilot picks one
const recapExecBtns = (i, e) =>
  `<span class="rcExec" title="How was it flown? (the game said ${e.exec})">${[
    ['CLEAN', 'clean'],
    ['SLOPPY', 'sloppy'],
    ['BUMP', 'bump'],
    ['CRASH', 'crash']
  ]
    .map(
      ([x, l]) =>
        `<button data-rc="exec" data-i="${i}" data-x="${x}" ${x === 'CRASH' ? 'title="It was this trick, but it crashed: no points (owner, 2026-11-21)"' : ''} class="${x === 'CRASH' ? 'crash ' : ''}${e.execActual === x ? 'on' : !e.execActual && e.exec === x ? 'was' : ''}">${l}</button>`
    )
    .join('')}</span>`;
// the two answers look different (owner, 2026-12-02: a slipped yes): ✓ names the trick it confirms; the dropdown only says what else it was
const recapYesBtn = (i, e) =>
  `<button data-rc="yes" data-i="${i}" class="rcYes ${e.verdict === 'yes' ? 'on' : ''}" title="Yes: it was a ${esc(e.name)}">✓ Yes${e.verdict === 'yes' ? ', ' + esc(e.name) : ''}</button>`;
// what the pilot has said about a call, in words, next to it
const recapSaidHtml = e =>
  e.verdict === 'yes'
    ? `<small class="rcSaidTag ok">your answer: ✓ ${esc(e.name)}</small>`
    : e.verdict === 'no' && e.actual
      ? `<small class="rcSaidTag bad">your answer: ✗ ${esc(e.actual)}</small>`
      : '';
const recapCallSelect = (i, e, names) =>
  `<select data-rcfix="${i}" class="${e.verdict === 'no' ? 'bad' : ''}" title="It was something else: pick what"><option value="">✗ No, it was…</option><option ${e.verdict === 'no' && e.actual === 'not a trick' ? 'selected' : ''}>not a trick</option>${names
    .filter(n => n !== e.name)
    .map(n => `<option ${e.verdict === 'no' && e.actual === n ? 'selected' : ''}>${n}</option>`)
    .join('')}</select>`;
function renderRecap() {
  const el = $('#recapSide'),
    names = recapNames(),
    items = recapItems(),
    [T0] = recapSpan();
  $('#recapUI').classList.toggle('quick', !!recap.quick);
  if (recap.quick) {
    el.classList.remove('hide');
    renderQuick();
    return;
  }
  if (!recap.review && $('#recapUI').classList.contains('srPlayback')) {
    finishSide(el);
    renderRecapBar();
    return;
  }
  el.classList.toggle('hide', !recap.review);
  if (!recap.review) {
    renderRecapBar();
    return;
  }
  const done =
    items.length - skPending().length;
  const expanded = el.querySelector('.skAll')?.open || recap.multi?.size > 1;
  el.innerHTML = `<h3>${recap.guest ? 'REVIEWING ' + esc(String((recap.guestOf || {}).name || 'A PILOT').toUpperCase()) + "'S RUN" : 'SKITTLES MODE'}</h3>${recap.guest ? '<p class="note" style="color:#ffd34d">You are a reviewer here: your verdicts are sent as reviewer labels for this pilot\'s flight. Nothing changes in their run or in your own learning.</p>' : ''}
    ${recap.sample ? '<p style="color:#64e7ff">Practice flight · Moose Knuckle Park<br>Done clears your answers. Refresh to start over.</p>' : ''}
    ${skPanel(recapSel(), names, T0)}
    <p class="note">${recap.events.length} calls${recap.flags.length ? `, ${recap.flags.length} added / missed` : ''} · ${done} decided, ${Math.max(0, recapItems().length - done)} not yet. In the order they happened; flagged and unsure calls are marked. </p>
    ${recap.multi && recap.multi.size >= 2 ? `<div class="row rvMulti"><b>${recap.multi.size} picked</b><button data-rc="group" class="primary" title="These tricks were one combo">Combo</button><button data-rc="remove" title="Delete the picked tricks from the timeline">🗑 Delete</button><button data-rc="unpick" class="ghost">clear</button></div>` : '<p class="note">Click a trick to pick it; Ctrl-click or Shift-click to pick several, then press Combo to say they were one combo.</p>'}
    <details class="skAll" ${expanded ? 'open' : ''}><summary>All tricks · edit combos and labels</summary>
    ${items
      .slice()
      .sort((a, b) => recapSpanOf(a)[0] - recapSpanOf(b)[0])
      .map(it => {
        const on = recap.play && recap.play.key === it.kind + it.i,
          pk = recap.multi && recap.multi.has(it.kind + it.i) ? 'pick' : '',
          gid = recapObj(it).grp,
          gr = gid != null ? 'grp' : '',
          gTag =
            gid != null
              ? `<span class="grpTag" title="Part of combo ${gid}">combo ${gid} <button data-rc="ungroup" data-k="${it.kind}" data-i="${it.i}" title="Take it out of the combo">✕</button></span>`
              : '',
          thenB = `<button data-rc="thenrow" data-k="${it.kind}" data-i="${it.i}" title="Add the next trick of this combo, starting where this one ends">＋ then</button>`;
        if (it.kind === 'miss') {
          const f = it.f;
          return `<div class="rvItem pilot ${on ? 'on' : ''} ${pk} ${gr}" data-rvkey="${it.kind + it.i}"><span class="t">${fmtT(recapSpanOf(it)[0] - T0)}</span>${gTag}<b>${f.added ? 'You added a trick' : 'You flagged a missed trick'}</b><div class="row"><button data-rc="go" data-k="miss" data-i="${it.i}">▶</button><select data-rcmiss="${it.i}"><option value="">what was it?</option>${names.map(n => `<option ${f.actual === n ? 'selected' : ''}>${n}</option>`).join('')}</select><button data-rc="delmiss" data-i="${it.i}">✕</button></div>
          ${on || !f.actual || recapCustom().includes(f.actual) ? `<div class="row">${recapNewHtml('miss', it.i)}${on ? recapChBtn(f.actual) : ''}</div>` : ''}
          <div class="row">${thenB}<span class="rcExec" title="How was it flown?">${[
            ['CLEAN', 'clean'],
            ['SLOPPY', 'sloppy'],
            ['BUMP', 'bump'],
            ['CRASH', 'crash']
          ]
            .map(
              ([x, l]) =>
                `<button data-rc="execm" data-i="${it.i}" data-x="${x}" class="${x === 'CRASH' ? 'crash ' : ''}${f.execActual === x ? 'on' : ''}">${l}</button>`
            )
            .join('')}</span></div></div>`;
        }
        const e = it.e,
          cls = e.verdict === 'yes' ? 'ok' : e.verdict === 'no' ? 'bad' : '',
          unsure = e.conf != null && e.conf < 0.7;
        return `<div class="rvItem ${cls} ${on ? 'on' : ''} ${pk} ${gr}" data-rvkey="${it.kind + it.i}"><span class="t">${fmtT(recapSpanOf(it)[0] - T0)}</span>${gTag}<b>${esc(e.name)}</b> <small>${e.exec}${e.obstacle ? ' · ' + e.obstacle : ''}${e.flag ? ' · <span style="color:#ff8b7d">you flagged this</span>' : e.maybe ? ' · <span style="color:#7fd0f2">maybe: the trick library\'s guess, not scored</span>' : unsure ? ' · <span style="color:#ffd34d">the game wasn\'t sure</span>' : ''}</small>
        ${recapSaidHtml(e)}<div class="row">${recapYesBtn(it.i, e)}<button data-rc="go" data-k="call" data-i="${it.i}" title="Play it">▶</button>${recapCallSelect(it.i, e, names)}${recapExecBtns(it.i, e)}${thenB}</div>${on ? `<div class="row">${recapNewHtml('call', it.i)}${recapChBtn(e.verdict === 'no' ? e.actual : null)}</div>` : ''}</div>`;
      })
      .join('')}</details>
    <div class="row">${recap.guest ? '' : `<button data-rc="allyes" class="ghost" title="Mark every call you haven't judged as correct">✓ The rest were right</button>`}${recapHiddenN() ? `<button data-rc="restore" class="ghost" title="Put every deleted trick back on the timeline">↩ Bring back deleted (${recapHiddenN()})</button>` : ''}</div>
    <div class="row"><button data-rc="export" class="ghost">Export</button>${recap.sample ? '' : recap.guest ? '<button data-rc="upload" class="ghost" title="Send your verdicts on this run to the project">↑ Upload</button>' : ghMenus() ? '<button data-rc="upload" class="ghost">↑ Upload</button>' : ''}<button data-rc="close" class="primary">Done</button></div>
    <p class="note" id="recapMsg">${recap.sample ? 'Practice only. No labels are uploaded or used for training.' : recap.guest ? 'Your verdicts on this run go to the project when you press ↑ Upload or Done.' : ghMenus() ? (gh.enabled && gh.token ? 'Labels upload when you press Done.' : 'Uploads are off (Options) — labels are kept in this browser; Export saves a file.') : tel.on ? 'Your answers are shared with the project along with the flight when you press Done.' : 'Your answers are kept in this browser; Export saves a file. Turn on sharing in Options to send them.'}</p>
    <p class="note"><kbd>Space</kbd> play/pause · <kbd>←</kbd><kbd>→</kbd> 1 s · <kbd>,</kbd><kbd>.</kbd> frame · <kbd>[</kbd><kbd>]</kbd> trick · <kbd>A</kbd> add at the red line · <kbd>T</kbd> then… (combo) · <kbd>+</kbd><kbd>−</kbd> zoom · <kbd>Del</kbd> remove · <kbd>L</kbd> loop · <kbd>C</kbd> camera · <kbd>S</kbd> split into clips · <kbd>I</kbd><kbd>O</kbd> trim clip</p>`;
  renderRecapBar();
  {
    const on = el.querySelector('.rvItem.on'),
      k = recap.play && recap.play.key;
    if (expanded && on && recap.listKey !== k) {
      recap.listKey = k;
      on.scrollIntoView({ block: 'nearest' });
    } else if (!expanded) el.scrollTop = 0;
  } // the picked trick stays in sight
}
function recapPayload() {
  let labels = [];
  // repStart..t is where the trick really was (the pilot's block when they moved or stretched it); gameSpan is where the
  // game had it. `timed: true` marks spans a pilot set by hand: the most exact labels there are.
  // Only what the pilot has DECIDED is a label. A call they moved, graded, grouped or added to but never said yes or no
  // to goes out marked `undone` (verdict "unlabelled"): kept for the record, never learned from, never scored.
  for (const e of recap.events)
    if (e.verdict || e.span || e.execActual || e.grp != null || (e.extra && e.extra.length)) {
      const sp = e.span || [e.t0, e.t],
        decided = e.verdict === 'yes' || (e.verdict === 'no' && !!e.actual);
      const v = decided ? recapVariant(e.verdict === 'no' ? e.actual : e.name) : { actual: null };
      labels.push({
        target: e.name,
        ...v,
        verdict: !decided ? 'unlabelled' : e.verdict === 'no' && v.actual === e.name ? 'yes' : e.verdict,
        undone: decided ? undefined : true,
        repStart: sp[0],
        t: sp[1],
        gameSpan: [e.t0, e.t],
        timed: !!e.span,
        detected: e.maybe ? [] : [e.name],
        maybe: e.maybe || undefined,
        conf: e.conf,
        flagged: !!e.flag,
        exec: e.exec,
        clean: e.clean,
        execActual: e.execActual || null,
        via: 'review'
      });
    }
  for (const f of recap.flags) {
    if (f.hidden) continue;
    const timed = f.t0 != null,
      a = timed ? f.t0 : +(f.t - 5).toFixed(3);
    if (f.actual)
      labels.push({
        target: recapVariant(f.actual).actual,
        verdict: 'yes',
        ...recapVariant(f.actual),
        repStart: a,
        t: timed ? f.t : +(f.t + 0.5).toFixed(3),
        timed,
        detected: [],
        execActual: f.execActual || null,
        via: f.added ? 'review-added' : 'flag-missed'
      });
    else
      labels.push({
        target: 'unknown',
        verdict: 'unlabelled',
        actual: null,
        repStart: a,
        t: f.t,
        detected: [],
        via: f.added ? 'review-added' : 'flag-missed',
        undone: true
      });
  }
  // tiles: the tricks that follow the first one inside the same block, in order, over the same stretch
  {
    const add = (base, extra, via) =>
      extra.forEach((nm, k) => {
        const v = recapVariant(nm);
        labels.push({
          target: v.actual,
          verdict: 'yes',
          ...v,
          repStart: base.repStart,
          t: base.t,
          timed: base.timed,
          detected: [],
          via,
          tile: base.tile,
          order: k + 2,
          of: extra.length + 1
        });
      });
    let tid = 0;
    const firsts = labels.slice();
    for (const e of recap.events)
      if (e.extra && e.extra.length) {
        const sp = e.span || [e.t0, e.t],
          b = firsts.find(l => l.via === 'review' && l.repStart === sp[0] && l.t === sp[1] && l.target === e.name);
        if (b && !b.undone && b.actual !== 'not a trick') {
          b.tile = ++tid;
          b.order = 1;
          b.of = e.extra.length + 1;
          add(b, e.extra, 'review-added');
        }
      }
    for (const f of recap.flags)
      if (!f.hidden && f.actual && f.extra && f.extra.length) {
        const b = firsts.find(
          l =>
            l.via !== 'review' &&
            l.t === (f.t0 != null ? f.t : +(f.t + 0.5).toFixed(3)) &&
            l.actual === recapVariant(f.actual).actual &&
            !l.tile
        );
        if (b) {
          b.tile = ++tid;
          b.order = 1;
          b.of = f.extra.length + 1;
          add(b, f.extra, b.via);
        }
      }
  }
  // combos grouped by hand in the list
  {
    const G = {},
      gOf = new Map();
    for (const e of recap.events) if (e.grp != null) gOf.set(`r|${(e.span || [e.t0, e.t])[0]}|${e.name}`, e.grp);
    for (const f of recap.flags)
      if (!f.hidden && f.grp != null && f.actual)
        gOf.set(`a|${f.t0 != null ? f.t0 : +(f.t - 5).toFixed(3)}|${recapVariant(f.actual).actual}`, f.grp);
    for (const l of labels) {
      const g = gOf.get(`${l.via === 'review' ? 'r' : 'a'}|${l.repStart}|${l.via === 'review' ? l.target : l.actual}`);
      if (g != null && (l.order == null || l.order === 1)) {
        l.group = g;
        G[g] = (G[g] || 0) + 1;
      }
    }
    for (const l of labels) if (l.group != null) l.groupLen = G[l.group];
  }
  // combos as the pilot laid them out: real tricks that follow each other within the combo window share a combo number
  labels.sort((x, y) => x.repStart - y.repStart);
  {
    let c = 0,
      end = -1e9;
    for (const l of labels) {
      if (!l.actual || l.actual === 'not a trick') continue;
      if (l.repStart - end > COMBO_IDLE) c++;
      l.combo = c;
      end = Math.max(end, l.t);
    }
    const n = {};
    for (const l of labels) if (l.combo) n[l.combo] = (n[l.combo] || 0) + 1;
    for (const l of labels)
      if (l.combo) {
        l.comboLen = n[l.combo];
      }
  }
  return {
    format: 'pro-whooper-session/2',
    source: 'review',
    build: '0.1',
    map: MAP_ID,
    camTilt: tune.camTilt,
    craft: { ...spec },
    tune,
    pilot: store.get('pilot', null),
    run: {
      id: recap.id,
      started: recap.started,
      hz: TRACE_HZ,
      cols: TRACE_COLS,
      trace: recap.trace,
      events: recap.events.map(e => ({ t: e.t, name: e.name, exec: e.exec, clean: e.clean, obstacle: e.obstacle, conf: e.conf })),
      labels
    }
  };
}
function recapSave(force) {
  if (recap.sample) return;
  if (recap.guest) {
    if (recap.dirty || force) {
      if (typeof HUB !== 'undefined' && HUB.nav && HUB.nav.open && !force) hubDefer();
      else reviewerSave();
    }
    return;
  } // someone else's run: nothing is kept as yours; your verdicts go out as reviewer labels (from the Review Hub after a 10 s undo window)
  if (noKeepRun()) {
    recap.dirty = false;
    return;
  } // owner, 2026-11-21: nothing from the Training Room is saved, sent or learned from
  if (!recap.dirty && !force) return;
  const pl = recapPayload();
  if (!pl.run.labels.length) return;
  recap.dirty = false;
  hubKeepRun(); /* the Review Hub's My runs keeps the run with its verdicts */
  try {
    idb.put('runs', {
      id: 'review-' + recap.id,
      started: recap.started,
      review: true,
      map: MAP_ID,
      camTilt: tune.camTilt,
      labels: pl.run.labels,
      events: pl.run.events,
      hz: TRACE_HZ,
      cols: TRACE_COLS,
      trace: recap.trace,
      craft: { ...spec },
      tune
    });
  } catch {}
  const jobs = [];
  ghEnqueue(`calibration/review/${recap.started.replace(/[:.]/g, '-')}-${recap.id}.json`, pl, `run review: ${pl.run.labels.length} labels`);
  // with flight telemetry on, the labels follow the flight to the drop-off (the flight itself carries the trace)
  if (tel.on) {
    jobs.push(telCapture('review'));
    setTimeout(badgesLoad, 8000);
    jobs.push(
      telQueue('labels', telStamp(recap), {
        format: 'pro-whooper-flight-labels/1',
        build: '0.1',
        flight: recap.id,
        started: recap.started,
        pilot: telPilot(),
        name: pilotName() || null,
        labels: pl.run.labels
      })
    );
    answersLog(recap.id, recap.started, { runOf: null, own: true, map: MAP_ID }, pl.run.labels);
  }
  learnQueue({
    id: recap.id,
    started: recap.started,
    map: MAP_ID,
    camTilt: tune.camTilt,
    labels: pl.run.labels,
    trace: recap.trace,
    jobs: jobs.filter(Boolean),
    shared: tel.on
  });
}
// ---- Learning from reviews (Sim.learnFromLabels). When a review is saved, the game re-flies the labelled stretches of
// this run and of the last few reviewed runs on this map (trace = attitude, position for the over/under passes, sticks)
// with slightly looser settings, and keeps a loosening only when it finds more of the pilot's own tricks without
// bringing back a call they rejected. It only ever loosens, within hard caps, and Options can forget it. Runs in the
// background a moment after the review closes; nothing leaves the browser for it.
const learn = { busy: false, pending: null, last: store.get('learnReport', null) };
function learnQueue(run) {
  learn.pending = run;
  clearTimeout(learn.timer);
  learn.timer = setTimeout(learnRun, 120);
}
async function learnRun() {
  if (learn.busy || !learn.pending) return;
  if (mode === 'fly' || mode === 'recap') {
    learn.timer = setTimeout(learnRun, 4000);
    return;
  } // never while flying
  const cur = learn.pending;
  learn.pending = null;
  learn.busy = true;
  let said = '';
  procShow(
    cur.shared ? 'Saving your review for the project…' : 'Learning from your review…',
    cur.shared ? 'Sending your labels' : 'Re-flying the tricks you labelled',
    0.05
  );
  try {
    if (cur.jobs && cur.jobs.length) {
      procCreep(0.3, 2500);
      await procWait(Promise.all(cur.jobs), 8000);
    }
    procShow('Learning from your review…', 'Re-flying the tricks you labelled', 0.32);
    let ticks = 0;
    const stored = (await idb.all('runs'))
      .filter(
        r =>
          r &&
          r.review &&
          r.map === MAP_ID &&
          Array.isArray(r.labels) &&
          Array.isArray(r.trace) &&
          r.trace.length > 100 &&
          r.id !== 'review-' + cur.id
      )
      .sort((a, b) => String(b.started).localeCompare(String(a.started)))
      .slice(0, 5);
    const runs = [cur, ...stored].map(r => ({ rows: r.trace, world, camTilt: r.camTilt ?? tune.camTilt, labels: r.labels }));
    const res = await S.learnFromLabels(runs, store.get('pilot', null), {
      tick: () => {
        ticks++;
        const f = 0.32 + 0.63 * (1 - Math.exp(-ticks / 9));
        proc.frac = f;
        const b = document.querySelector('#procModal .procBar i');
        if (b) b.style.width = Math.round(f * 100) + '%';
        return new Promise(r => setTimeout(r, 15));
      }
    });
    const rep = { ...res.report, at: new Date().toISOString(), runs: runs.length };
    learn.last = rep;
    store.set('learnReport', rep);
    if (res.changed) {
      const old = store.get('pilot', null) || {};
      res.profile.learn.at = rep.at;
      res.profile.learn.orig = (old.learn && old.learn.orig) || { rate: old.rate || null, air: old.air ?? null }; // so Forget can put the pace back
      store.set('pilot', res.profile);
      applyPilot();
      said = `The game learned from your review: ${rep.after - rep.before} more of your tricks are now recognised (${[...new Set(rep.changes)].join(', ')}).`;
    } else if (rep.labels)
      said =
        rep.before === rep.labels
          ? 'The game already recognises every trick you labelled.'
          : `Recognised ${rep.after} of the ${rep.labels} tricks you labelled. The rest are kept for the next round of detection work.`;
  } catch (err) {
    learn.err = String((err && err.stack) || err).slice(0, 300); /* learning is a bonus: never in the way */
  }
  procShow(
    cur.shared ? procThanks() : 'Review saved',
    (said ? said + ' ' : '') +
      (cur.shared ? 'Your labels go to the Open Pro Whooper Project with the flight: they are the most valuable data there is.' : ''),
    1
  );
  await new Promise(r => setTimeout(r, said ? 2600 : 1500));
  procHide();
  learn.busy = false;
  if (learn.pending) learnQueue(learn.pending);
}
function learnHtml() {
  const p = store.get('pilot', null),
    L = p && p.learn,
    r = learn.last,
    any = L && (L.tol || L.rev || L.crossBack || L.at);
  const bits = !L
    ? []
    : [
        L.tol ? `angles ±${L.tol}° looser` : '',
        L.rev ? 'short-reading rolls and flips count sooner' : '',
        L.crossBack ? `over/under passes count up to ${L.crossBack} s longer` : ''
      ].filter(Boolean);
  return (
    `<h3>What the game learned from your reviews</h3>
    <p class="note">${any ? `Tuned to you${bits.length ? ': ' + bits.join(' · ') : ''}${p.rate ? ` · rotation pace roll ${p.rate.R || '—'}, flip ${p.rate.P || '—'}, yaw ${p.rate.Y || '—'} °/s` : ''}.` : 'Nothing yet. Review a run and correct or add tricks: the game re-flies those moments and loosens itself to match how you fly (never tighter, and never against one of your labels).'}
    ${r ? ` Last review: ${r.before} of ${r.labels} labelled tricks recognised before, ${r.after} after${r.still && r.still.length ? ` (still missing: ${esc([...new Set(r.still)].slice(0, 6).join(', '))})` : ''}.` : ''}</p>
    ${any ? '<div class="row"><button data-learn="forget" class="ghost">Forget what was learned</button></div>' : ''}` + communityHtml()
  );
}
// the community layer every game starts from (tools/community.js, from all pilots' flights and labels)
function communityHtml() {
  const c = Sim.community;
  if (!c) return '';
  const st = c.stats || {},
    L = c.learn || {},
    fl = Object.entries(c.floor || {});
  const bits = [
    L.tol ? `angles ±${L.tol}° looser` : '',
    L.rev ? 'short-reading rolls and flips count sooner' : '',
    L.crossBack ? `over/under passes count up to ${L.crossBack} s longer` : '',
    c.rate ? 'slower rotations count' : '',
    c.air ? 'more air between segments' : '',
    ...fl.map(([k, v]) => `${esc(k)} needs ${Math.round(v * 100)}% confidence`)
  ].filter(Boolean);
  const f = Array.isArray(st.found) ? st.found : null;
  return `<h3>What every pilot's flying taught the game</h3><p class="note">${bits.length ? bits.join(' · ') + '.' : 'No changes yet: rules change once several pilots agree.'}
    ${st.flights ? ` From ${st.flights} shared flights by ${st.pilots} pilot${st.pilots === 1 ? '' : 's'} (${st.labellers || 0} labelling)${f ? `; labelled tricks found ${Math.round(f[0] * 100)}% → ${Math.round(f[1] * 100)}%` : ''}${c.updated ? `, updated ${esc(c.updated)}` : ''}.` : ''}
    Your own tuning above sits on top of this. Share your flights and review them to add to it.</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-learn]');
  if (!b) return;
  const p = store.get('pilot', null);
  if (p) {
    const o = p.learn && p.learn.orig;
    if (o) {
      if (o.rate) p.rate = o.rate;
      else delete p.rate;
      if (o.air != null) p.air = o.air;
      else delete p.air;
    }
    delete p.learn;
    store.set('pilot', Object.keys(p).length ? p : null);
    applyPilot();
  }
  store.set('learnReport', null);
  learn.last = null;
  const box = $('#learnBox');
  if (box) box.innerHTML = learnHtml();
  flashNote('Forgotten: detection is back to the standard settings (your Warm-up pace is kept).');
});
window.__pw.learn = {
  get state() {
    return learn;
  },
  run: () => learnRun(),
  queue: r => learnQueue(r),
  pilot: () => store.get('pilot', null),
  html: () => learnHtml()
};

// ---- clip export: play the clip once and record what the game draws (with the trick call-outs, the sticks and a
// small credit) through the browser's own video recorder. Recorded at the chosen speed, so slow motion stays slow.
function recapRecStart() {
  const p = recap.play,
    msg = t => {
      const m = $('#rcRecMsg');
      if (m) m.textContent = t;
    };
  if (!p) return;
  const sel = recapSel(),
    c = recap.clip || (p.loop ? { a: p.loop.a, b: p.loop.b } : null);
  if (!c) {
    msg('Pick a clip on the bottom strip (Split cuts the run), or pick a trick.');
    return;
  }
  if ((c.b - c.a) / p.speed > 90) {
    msg('That would be over 90 seconds of video: shorten the clip or speed it up.');
    return;
  }
  if (typeof MediaRecorder === 'undefined' || !HTMLCanvasElement.prototype.captureStream) {
    msg('This browser cannot record video here.');
    return;
  }
  const cv = document.createElement('canvas');
  // the shape to share in: 16:9 (YouTube), 9:16 (Shorts, Reels, TikTok: the middle of the picture), 1:1
  const fmt = store.get('clipFmt', '16:9');
  [cv.width, cv.height] = fmt === '9:16' ? [1080, 1920] : fmt === '1:1' ? [1080, 1080] : [1920, 1080];
  const ctx = cv.getContext('2d');
  const mime = ['video/mp4;codecs=avc1.42E01E', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'].find(m =>
    MediaRecorder.isTypeSupported(m)
  );
  if (!mime) {
    msg('This browser cannot record video here.');
    return;
  }
  let recorder;
  try {
    recorder = new MediaRecorder(cv.captureStream(60), { mimeType: mime, videoBitsPerSecond: 14e6 });
  } catch {
    msg('This browser cannot record video here.');
    return;
  }
  const chunks = [],
    R = (recap.rec = { cv, ctx, recorder, a: c.a, b: c.b, cancelled: false, was: { looping: p.looping, loop: p.loop } });
  recorder.ondataavailable = e => {
    if (e.data && e.data.size) chunks.push(e.data);
  };
  recorder.onstop = async () => {
    recap.rec = null;
    p.looping = R.was.looping;
    p.loop = R.was.loop;
    renderRecapBar();
    if (R.cancelled) {
      msg('Recording cancelled.');
      return;
    }
    const blob = new Blob(chunks, { type: mime.split(';')[0] }),
      ext = mime.startsWith('video/mp4') ? 'mp4' : 'webm',
      name = `pro-whooper-${slug(!recap.clip && sel && sel.kind === 'call' ? sel.e.name : 'clip')}-${recap.id}.${ext}`;
    recap.lastClip = { size: blob.size, type: blob.type, name };
    let ok = false;
    if (window.claude && window.claude.use) ok = (await saveFile(name, blob)) === true;
    else {
      try {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 60000);
        ok = true;
      } catch {}
    }
    msg(ok ? `Saved ${name} (${(blob.size / 1e6).toFixed(1)} MB)` : 'Could not save the video here.');
    // on phones and some desktops the browser can hand the file straight to an app (Discord, YouTube, Messages...)
    try {
      const file = new File([blob], name, { type: blob.type });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        recap.shareFile = file;
        const m = $('#rcRecMsg');
        if (m) m.insertAdjacentHTML('beforeend', ' <button data-rc="shareclip" class="primary">↗ Share…</button>');
      }
    } catch {}
  };
  p.t = c.a;
  p.playing = true;
  recorder.start(250);
  renderRecapBar();
  recapBarState();
  const b = document.querySelector('#recapBar [data-rc="exportclip"]');
  if (b) b.textContent = '■ Stop';
}
function recapRecStop(cancel) {
  const R = recap.rec;
  if (!R) return;
  R.cancelled = !!cancel;
  try {
    if (R.recorder.state !== 'inactive')
      setTimeout(
        () => {
          try {
            R.recorder.stop();
          } catch {}
        },
        cancel ? 0 : 250
      );
  } catch {
    recap.rec = null;
  }
}
// called right after the 3D view is drawn, while its picture can still be copied
function recapRecFrame() {
  const R = recap.rec,
    p = recap.play;
  if (!R || !p) return;
  const { cv, ctx } = R,
    src = renderer.domElement,
    W = cv.width,
    H = cv.height;
  const s = Math.max(W / src.width, H / src.height),
    dw = src.width * s,
    dh = src.height * s;
  ctx.drawImage(src, (W - dw) / 2, (H - dh) / 2, dw, dh);
  const now = recap.events.filter(e => p.t >= e.t - 0.15 && p.t <= e.t + 1.4 && !(e.verdict === 'no' && e.actual === 'not a trick'));
  ctx.textBaseline = 'top';
  ctx.lineJoin = 'round';
  const u = Math.min(W, H) / 720; // overlays sized for 720p, scaled to the shape chosen
  let y = H > W ? H * 0.12 : 28 * u;
  for (const e of now) {
    const name = e.verdict === 'no' && e.actual ? e.actual : e.name;
    let fs = 44 * u;
    ctx.font = `${Math.round(fs)}px 'Bungee', Impact, sans-serif`;
    while (fs > 16 && ctx.measureText(name).width > W - 72 * u) {
      fs *= 0.9;
      ctx.font = `${Math.round(fs)}px 'Bungee', Impact, sans-serif`;
    }
    ctx.lineWidth = 8 * u;
    ctx.strokeStyle = '#111';
    ctx.strokeText(name, 36 * u, y);
    ctx.fillStyle = '#fff';
    ctx.fillText(name, 36 * u, y);
    y += 56 * u;
  }
  const st = $('#recapSticks');
  if (st && st.width) ctx.drawImage(st, 28 * u, H - (28 + 110) * u - (H > W ? H * 0.1 : 0), 238 * u, 110 * u);
  ctx.font = `600 ${Math.round(18 * u)}px system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.lineWidth = 4 * u;
  ctx.strokeStyle = '#000a';
  const tag = `Open Pro Whooper${pilotName() ? ' · ' + pilotName() : ''}${p.speed !== 1 ? ' · ' + p.speed + '×' : ''}`;
  ctx.strokeText(tag, W - 24 * u, H - 40 * u - (H > W ? H * 0.1 : 0));
  ctx.fillStyle = '#fff';
  ctx.fillText(tag, W - 24 * u, H - 40 * u - (H > W ? H * 0.1 : 0));
  ctx.textAlign = 'left';
}
function recapJump(dir) {
  const p = recap.play;
  if (!p) return;
  const L = recapItems()
    .slice()
    .sort((a, b) => a.t - b.t);
  const it =
    dir > 0
      ? L.find(x => x.t > p.t + 0.05 && x.kind + x.i !== p.key)
      : L.slice()
          .reverse()
          .find(x => x.t < p.t - 0.3 && x.kind + x.i !== p.key);
  if (it) recapPlay(it);
}
document.addEventListener('click', e => {
  const m = e.target.closest('[data-rcm]');
  if (m && mode === 'recap') {
    if (recap.dragged) {
      recap.dragged = false;
      return;
    }
    const i = +m.dataset.i;
    recapPlay(
      m.dataset.rcm === 'miss'
        ? { kind: 'miss', i, t: recap.flags[i].t, f: recap.flags[i] }
        : { kind: 'call', i, t: recap.events[i].t, e: recap.events[i] }
    );
    renderRecap();
    return;
  }
  if (
    mode === 'recap' &&
    !e.target.closest('[data-rc], [data-rcm], [data-rcclip], select, input, button, label, #rcTrack, .skActive, .skAll summary, #fbModal, #procModal, .fbTab')
  ) {
    const row = e.target.closest('.rvItem[data-rvkey]');
    if (row) {
      recapPick(row.dataset.rvkey, e);
      if (!(e.shiftKey || e.ctrlKey || e.metaKey)) {
        const it = recapItems().find(x => recapKey(x) === row.dataset.rvkey);
        if (it && recap.play && recap.play.key !== row.dataset.rvkey) recapPlay(it);
      }
      renderRecap();
      return;
    }
    if (recapDeselect()) renderRecap();
    return;
  } // empty space: let go of whatever was picked
  const b = e.target.closest('[data-rc]');
  if (b && mode === 'recap') {
    const a = b.dataset.rc,
      i = +b.dataset.i,
      p = recap.play;
    if (a === 'group') {
      recapGroup();
      recap.multi.clear();
    }
    if (a === 'unpick') recap.multi.clear();
    if (a === 'ungroup' || a === 'thenrow') {
      const it = recapItems().find(x => x.kind === b.dataset.k && x.i === i);
      if (a === 'ungroup') recapUngroup(it);
      else recapAddAfter(it);
    }
    if (a === 'go')
      recapPlay(
        b.dataset.k === 'miss'
          ? { kind: 'miss', i, t: recap.flags[i].t, f: recap.flags[i] }
          : { kind: 'call', i, t: recap.events[i].t, e: recap.events[i] }
      );
    if (a === 'saidundo') {
      recapSetCall(i, null);
      renderRecap();
      return;
    }
    if (a === 'saidchange') {
      const it = { kind: 'call', i, t: recap.events[i].t, e: recap.events[i] };
      recapPlay(it);
      renderRecap();
      const sel =
        document.querySelector(`.rvItem[data-rvkey="call${i}"] select[data-rcfix]`) || document.querySelector(`select[data-rcfix="${i}"]`);
      if (sel) {
        sel.scrollIntoView({ block: 'nearest' });
        sel.focus();
        try {
          sel.showPicker();
        } catch {}
      }
      return;
    }
    if (a === 'yes') {
      const ev = recap.events[i];
      recapSetCall(i, ev.name);
      renderRecap();
      recapAutoScroll('call' + i);
      return;
    }
    if (a === 'exec') {
      const ev = recap.events[i];
      ev.execActual = ev.execActual === b.dataset.x ? null : b.dataset.x;
      recap.dirty = true;
      // Execution quality alone does not identify the trick.
    }
    if (a === 'execm') {
      const f = recap.flags[i];
      if (f) {
        f.execActual = f.execActual === b.dataset.x ? null : b.dataset.x;
        recap.dirty = true;
      }
    }
    if (a === 'delmiss') {
      recapRemove({ kind: 'miss', i, f: recap.flags[i] });
    }
    if (a === 'allyes') {
      for (const ev of recap.events) if (!ev.verdict) ev.verdict = 'yes';
      recap.dirty = true;
    }
    if (a === 'export') saveFile(`run-review-${recap.id}.json`, JSON.stringify(recapPayload()));
    if (recap.sample && (a === 'upload' || a === 'challenge')) return;
    if (a === 'upload' && recap.guest) {
      const sum = recapSummaryRows();
      if (!sum.said.length) reviewerSave();
      else recapSummaryAsk(sum).then(k => k === 'send' && reviewerSave());
      return;
    }
    if (a === 'upload') {
      recapSave(true);
      if (!(gh.enabled && gh.token)) {
        closeRecap();
        openOptions();
        return;
      }
    }
    if (a === 'close') {
      closeRecap();
      return;
    }
    if (p) {
      if (a === 'toggle') {
        if (!p.playing && p.t >= recapSpan()[1] - 0.02) p.t = recapSpan()[0];
        p.playing = !p.playing;
        recapBarState();
        return;
      }
      if (a === 'back' || a === 'fwd') {
        recapSeek(p.t + (a === 'fwd' ? 1 : -1));
        if (p.left) {
          p.left = false;
          p.playing = true;
          recapBarState();
          renderRecapBar();
        }
        return;
      }
      if (a === 'fb' || a === 'ff') {
        p.playing = false;
        p.left = false;
        recapSeek(p.t + ((a === 'ff' ? 1 : -1) / TRACE_HZ) * 2);
        recapBarState();
        return;
      }
      if (a === 'prev' || a === 'next') recapJump(a === 'next' ? 1 : -1);
      if (a === 'loop') {
        p.looping = !p.looping;
        recapBarState();
        renderRecapBar();
        return;
      }
      if (a === 'shareclip') {
        if (recap.shareFile) navigator.share({ files: [recap.shareFile], title: 'Open Pro Whooper clip' }).catch(() => {});
        return;
      }
      if (a === 'cam') {
        recap.cam = rcamNext(recap.cam);
        rcamReset();
        e.target.closest('[data-rc]').textContent = '📷 ' + RCAM.names[recap.cam];
        return;
      }
      if (recap.rec && a !== 'exportclip') return; // hands off while a clip is recording
      if (a === 'skFull') {
        recapDeselect();
        p.t = recapSpan()[0];
        p.playing = true;
        p.looping = false;
        recap.zoom = 0;
      }
      if (a === 'skFit') recap.zoom = 0;
      if (a === 'skLeft' || a === 'skRight') {
        const [start,end] = recapView();
        p.playing = false;
        recapSeek(p.t + (end-start) * (a === 'skLeft' ? -0.5 : 0.5));
        recapViewFollow(true);
      }
      if (a === 'skNext') { recap.multi?.clear(); recapPlay(skNext()); }
      if (a === 'skReplay') recapPlay(recapSel());
      if (a === 'skUnsure') {
        const it = recapSel();
        if (it?.e) recapSetCall(it.i, null);
        if (it) {
          const obj = recapObj(it);
          obj.actual = obj.execActual = null;
          recap.dirty = true;
        }
      }
      if (a === 'split') {
        if (!recapClipSplit(p.t)) {
          renderRecap();
          const m = $('#rcRecMsg');
          if (m) m.textContent = 'Move the red line into a clip, a little away from its ends.';
          return;
        }
      }
      if (a === 'in' || a === 'out') {
        if (recap.clipSel == null) recapClipPick(recapClipAt(p.t) < 0 ? null : recapClipAt(p.t));
        const i = recap.clipSel,
          c = recap.clip;
        if (c) {
          if (a === 'in') recapClipTrim(i, p.t, c.b);
          else recapClipTrim(i, c.a, p.t);
        }
      }
      if (a === 'clipdel') recapClipDelete(recap.clipSel);
      if (a === 'clipclear') recapClipsReset();
      if (a === 'exportclip') {
        if (recap.rec) recapRecStop(true);
        else recapRecStart();
      }
      if (a === 'add') recapAddAt(p.t);
      if (a === 'then') recapAddAfter(recapSel());
      if (a === 'unspan') {
        const it = recapSel();
        if (it && it.kind === 'call') {
          delete it.e.span;
          p.loop = skLoop(it);
          recap.dirty = true;
        }
      }
      if (a === 'zin' || a === 'zout') {
        recapZoom(a === 'zin' ? 1 : -1);
        return;
      }
      if (a === 'remove') {
        const M = recap.multi;
        if (M && M.size > 1) {
          for (const it of recapItems().filter(x => M.has(recapKey(x)))) recapRemove(it);
        } else recapRemove(recapSel());
      }
      if (a === 'restore') recapRestoreAll();
      if (a === 'tiledel') recapTileDel(recapSel(), +b.dataset.k);
      if (a === 'challenge') {
        const it = recapSel();
        if (it) {
          const nm = it.kind === 'call' ? it.e.actual : it.f.actual,
            sp = recapSpanOf(it);
          chPost(nm, [sp[0], sp[1]]);
        }
      }
      if (a === 'newtrick') {
        const inp = b.parentElement.querySelector('[data-rcnew]'),
          nm = recapAddCustom(inp && inp.value),
          it = b.dataset.k ? recapItems().find(x => x.kind === b.dataset.k && x.i === +b.dataset.i) : recapSel();
        if (nm && it) {
          if (it.kind === 'call') recapSetCall(it.i, nm);
          else {
            it.f.actual = nm;
            recap.dirty = true;
          }
        }
      }
    }
    renderRecap();
    return;
  }
  const act = e.target.closest('[data-act]');
  if (act && act.dataset.act === 'recap')
    openRecap(mode === 'paused' && !$('#resultsScreen').classList.contains('hide') ? 'results' : 'pause');
  if (act && act.dataset.act === 'warmup') startWarmup();
});
// scrubbing: press or drag on the timeline (not on a trick mark)
let recapDrag = false;
const recapScrub = e => {
  const tr = $('#rcTrack');
  if (!tr) return;
  const r = tr.getBoundingClientRect(),
    [T0, T1] = recapView();
  recapSeek(T0 + Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * (T1 - T0));
};
addEventListener('pointerdown', e => {
  const m = e.target.closest('[data-rcclip]');
  if (mode !== 'recap' || !m || recap.rec) return;
  const i = +m.dataset.rcclip,
    c = recap.clips[i];
  if (!c) return;
  e.preventDefault();
  if (!e.target.classList.contains('rcH')) {
    recapClipPick(recap.clipSel === i ? null : i);
    if (recap.clip && recap.play && (recap.play.t < c.a || recap.play.t > c.b)) recapSeek(c.a);
    renderRecap();
    return;
  }
  const [V0, V1] = recapView();
  recap.drag = {
    clip: i,
    part: e.target.classList.contains('l') ? 'l' : 'r',
    x0: e.clientX,
    a: c.a,
    b: c.b,
    el: m,
    spp: (V1 - V0) / Math.max(1, $('#rcTrack').getBoundingClientRect().width),
    moved: false
  };
});
// moving and stretching a trick on the timeline: press on the block (move) or on one of its ends (stretch)
addEventListener('pointerdown', e => {
  const m = e.target.closest('[data-rcm]');
  if (mode !== 'recap' || !m || !recap.review || recap.rec) return;
  const i = +m.dataset.i,
    it = m.dataset.rcm === 'miss' ? { kind: 'miss', i, f: recap.flags[i] } : { kind: 'call', i, e: recap.events[i] };
  if (!(it.f || it.e)) return;
  const part = e.target.classList.contains('rcH') ? (e.target.classList.contains('l') ? 'l' : 'r') : 'move',
    sp = recapSpanOf(it),
    [V0, V1] = recapView();
  recap.drag = {
    it,
    part,
    x0: e.clientX,
    a: sp[0],
    b: sp[1],
    el: m,
    spp: (V1 - V0) / Math.max(1, $('#rcTrack').getBoundingClientRect().width),
    moved: false
  };
  e.preventDefault();
});
addEventListener('pointermove', e => {
  const D = recap.drag;
  if (!D) return;
  const dx = e.clientX - D.x0;
  if (!D.moved && Math.abs(dx) < 4) return;
  D.moved = true;
  const dt = dx * D.spp;
  if (D.clip != null) {
    if (D.part === 'l') recapClipTrim(D.clip, D.a + dt, D.b);
    else recapClipTrim(D.clip, D.a, D.b + dt);
    const c = recap.clips[D.clip],
      [V0, V1] = recapView(),
      W = Math.max(0.01, V1 - V0);
    D.el.style.left = ((c.a - V0) / W) * 100 + '%';
    D.el.style.width = Math.max(0.5, ((c.b - c.a) / W) * 100) + '%';
    if (recap.play) {
      recap.play.playing = false;
      recap.play.loop = null;
      recap.play.t = D.part === 'r' ? c.b : c.a;
    }
    return;
  }
  if (D.part === 'move') recapSetSpan(D.it, D.a + dt, D.a + dt + (D.b - D.a));
  else if (D.part === 'l') recapSetSpan(D.it, Math.min(D.a + dt, D.b - 0.1), D.b);
  else recapSetSpan(D.it, D.a, Math.max(D.b + dt, D.a + 0.1));
  const sp = recapSpanOf(D.it),
    [V0, V1] = recapView(),
    W = Math.max(0.01, V1 - V0);
  D.el.style.left = ((sp[0] - V0) / W) * 100 + '%';
  D.el.style.width = Math.max(0.5, ((sp[1] - sp[0]) / W) * 100) + '%';
  if (recap.play) {
    recap.play.playing = false;
    recap.play.loop = null;
    recap.play.t = D.part === 'r' ? sp[1] : sp[0];
  }
}); // the picture follows the edge being moved: line the trick up by eye
addEventListener('pointerup', () => {
  const D = recap.drag;
  if (!D) return;
  recap.drag = null;
  if (D.clip != null) {
    renderRecap();
    return;
  }
  if (D.moved) {
    recap.dragged = true;
    setTimeout(() => {
      recap.dragged = false;
    }, 50);
    if (recap.play) {
      recap.play.key = recapKey(D.it);
      recap.play.loop = skLoop(D.it);
    }
    renderRecap();
  }
});
addEventListener(
  'wheel',
  e => {
    if (mode !== 'recap' || !e.target.closest('#rcTrack')) return;
    e.preventDefault();
    recapZoom(e.deltaY < 0 ? 1 : -1);
  },
  { passive: false }
);
addEventListener('pointerdown', e => {
  if (mode !== 'recap' || !e.target.closest('#rcTrack') || e.target.closest('[data-rcm]') || e.target.closest('[data-rcclip]')) return;
  recapDrag = true;
  if (recap.play) recap.play.left = false;
  recapScrub(e);
  e.preventDefault();
});
addEventListener('pointermove', e => {
  if (recapDrag) recapScrub(e);
});
addEventListener('pointerup', () => {
  if (recapDrag && recap.play && recap.play.left) {
    recap.play.left = false;
    recap.play.playing = true;
    recapBarState();
    renderRecapBar();
  }
  recapDrag = false;
});
document.addEventListener('change', e => {
  if (mode !== 'recap') return;
  if (e.target.id === 'rcReview') {
    $('#recapUI').classList.remove('srPlayback');
    recap.review = e.target.checked;
    if (!recap.sample) store.set('recapReview', recap.review);
    renderRecap();
    return;
  }
  if (e.target.id === 'rcSpeed') {
    if (recap.play) recap.play.speed = +e.target.value;
    e.target.blur();
    return;
  }
  if (e.target.dataset.rctile !== undefined) {
    recapTileAdd(recapSel(), e.target.value);
    renderRecap();
    return;
  }
  if (e.target.dataset.rcfix !== undefined) {
    recapSetCall(+e.target.dataset.rcfix, e.target.value);
    renderRecap();
    recapAutoScroll('call' + e.target.dataset.rcfix);
  }
  if (e.target.dataset.rcmiss !== undefined) {
    recap.flags[+e.target.dataset.rcmiss].actual = e.target.value || null;
    recap.dirty = true;
    renderRecap();
  }
});
addEventListener('keydown', e => {
  if (mode !== 'recap' || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
  if (recap.quick) {
    const k = { KeyY: 'yes', KeyK: 'skip', KeyB: 'back', Enter: 'next' }[e.code];
    if (k) {
      const b = document.querySelector(`#recapSide [data-qk="${k}"]`);
      if (b) {
        e.preventDefault();
        b.click();
      }
      return;
    }
    if (e.code === 'KeyN') {
      const s = $('#recapSide [data-qkfix]');
      if (s) {
        e.preventDefault();
        s.focus();
      }
      return;
    }
    if (e.code === 'Escape') {
      closeRecap();
      return;
    }
    if (e.code !== 'Space' && e.code !== 'KeyC') return;
  }
  const p = recap.play,
    click = a => {
      const b = document.querySelector(`#recapUI [data-rc="${a}"]`);
      if (b) b.click();
    };
  const map = {
    KeyS: 'split',
    KeyT: 'then',
    Equal: 'zin',
    Minus: 'zout',
    Space: 'toggle',
    ArrowLeft: 'back',
    ArrowRight: 'fwd',
    Comma: 'fb',
    Period: 'ff',
    BracketLeft: 'prev',
    BracketRight: 'next',
    KeyL: 'loop',
    KeyC: 'cam',
    KeyA: 'add',
    Delete: 'remove',
    Backspace: 'remove',
    KeyI: 'in',
    KeyO: 'out'
  };
  if ((e.code === 'Delete' || e.code === 'Backspace') && recap.multi && recap.multi.size > 1) {
    e.preventDefault();
    for (const it of recapItems().filter(x => recap.multi.has(recapKey(x)))) recapRemove(it);
    renderRecap();
    return;
  }
  if (map[e.code] && p) {
    e.preventDefault();
    click(map[e.code]);
  }
  if (e.code === 'Escape') closeRecap();
});

// ============================================================ Pilot warm-up (per-pilot calibration)
// A few moves in open air; the game measures how fast you rotate on each axis and the gap you naturally leave between
// two moves, and loosens the detector to match (never tightens). Saved in this browser as the pilot profile.
const WARM = [
  { ax: 'P', label: 'Flip', hint: 'one full flip, forward or back', n: 2 },
  { ax: 'R', label: 'Roll', hint: 'one full roll, either way', n: 2 },
  { ax: 'Y', label: 'Yaw spin', hint: 'one full 360 yaw spin', n: 2 },
  { ax: 'PR', label: 'Flip, then roll', hint: 'a flip, then a roll, with whatever pause feels natural', n: 2 }
];
const warm = { on: false, step: 0, reps: [], seen: 0, last: null, done: null };
function applyPilot() {
  const p = store.get('pilot', null);
  detector.setPilot(p);
  return p;
}
function startWarmup() {
  train.on = false;
  renderTrain();
  if (race.on || activeWorld !== world) raceOff();
  startFly(false);
  Object.assign(warm, { on: true, step: 0, reps: WARM.map(() => []), seen: detector.time, last: null, done: null });
  $('#warmBox').classList.remove('hide');
  renderWarm();
  flash('<b>PILOT WARM-UP</b><small>climb to open air, then follow the box on the right</small>');
}
function stopWarmup() {
  warm.on = false;
  $('#warmBox').classList.add('hide');
}
function warmTick() {
  if (!warm.on || warm.done) return;
  const st = WARM[warm.step];
  if (!st) return;
  const T = detector.toks.filter(k => k.t1 > warm.seen && k.raw >= 250 && !detector.cur.includes(k));
  if (!T.length) return;
  for (const k of T.sort((a, b) => a.t0 - b.t0)) {
    warm.seen = Math.max(warm.seen, k.t1);
    const rate = k.raw / Math.max(0.05, k.t1 - k.t0);
    if (st.ax.length === 1) {
      if (k.ax === st.ax) warm.reps[warm.step].push({ rate });
    } else if (k.ax === 'P') warm.last = k;
    else if (k.ax === 'R' && warm.last && k.t0 - warm.last.t1 < 3 && k.t0 >= warm.last.t1 - 0.05) {
      warm.reps[warm.step].push({ gap: Math.max(0, k.t0 - warm.last.t1) });
      warm.last = null;
    }
  }
  if (warm.reps[warm.step].length >= st.n) {
    warm.step++;
    warm.last = null;
    if (warm.step >= WARM.length) warmFinish();
  }
  renderWarm();
}
function warmFinish() {
  const med = a => {
    const s = [...a].sort((x, y) => x - y);
    return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
  };
  const p = {
    at: new Date().toISOString(),
    rate: {
      P: Math.round(med(warm.reps[0].map(r => r.rate))),
      R: Math.round(med(warm.reps[1].map(r => r.rate))),
      Y: Math.round(med(warm.reps[2].map(r => r.rate)))
    },
    air: +med(warm.reps[3].map(r => r.gap)).toFixed(2),
    camTilt: tune.camTilt
  };
  {
    const old = store.get('pilot', null);
    if (old && old.learn) p.learn = old.learn;
  } // what the reviews taught stays
  store.set('pilot', p);
  applyPilot();
  warm.done = p;
  renderWarm();
  flash('<b>WARM-UP DONE</b><small>the game is tuned to how you fly</small>');
}
function renderWarm() {
  const el = $('#warmBox');
  if (!el) return;
  const p = warm.done;
  el.innerHTML =
    `<div class="jTop"><span>PILOT WARM-UP</span><span>${Math.min(warm.step + 1, WARM.length)} / ${WARM.length}</span></div>` +
    (p
      ? `<h3>All set</h3><p>Flips about <b>${p.rate.P}°/s</b>, rolls <b>${p.rate.R}°/s</b>, yaw spins <b>${p.rate.Y}°/s</b>; you leave about <b>${p.air} s</b> between moves.</p>
       <p>The game now allows up to <b>${detector.airOpen.toFixed(1)} s</b> of air between trick segments (${(detector.airOpen * 1.5).toFixed(1)} s inverted) and counts rotations down to <b>${Math.round(detector.minRate('P', 180))}°/s</b> (flips), <b>${Math.round(detector.minRate('R', 180))}°/s</b> (rolls) and <b>${Math.round(detector.minRate('Y', 220))}°/s</b> (yaw) as deliberate.</p>
       <div class="row"><button data-warm="close" class="primary">Keep flying</button><button data-warm="again">Redo</button><button data-warm="clear" title="Back to the standard tolerances">Forget my profile</button></div>`
      : WARM.map(
          (s, i) =>
            `<div class="wStep ${i < warm.step ? 'ok' : i === warm.step ? 'cur' : ''}"><b>${i < warm.step ? '✓' : i === warm.step ? '▶' : '·'} ${s.label}</b> <small>${warm.reps[i].length}/${s.n}</small>${i === warm.step ? `<div>${s.hint}</div>` : ''}</div>`
        ).join('') +
        `<p class="note">Fly them in open air, the way you normally would. Sloppy is fine — that's the point.</p><div class="row"><button data-warm="close" class="ghost">Cancel</button></div>`);
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-warm]');
  if (!b) return;
  const a = b.dataset.warm;
  if (a === 'close') stopWarmup();
  if (a === 'again') startWarmup();
  if (a === 'clear') {
    store.set('pilot', null);
    applyPilot();
    stopWarmup();
    flash('<b>PROFILE CLEARED</b><small>standard tolerances</small>', 'near');
  }
});
applyPilot();
window.__pw.onTrick = ev => onTrick(ev);
window.__pw.recap = {
  get state() {
    return recap;
  },
  open: f => openRecap(f),
  flag: k => recapFlag(k),
  payload: () => recapPayload(),
  close: () => closeRecap()
};
window.__pw.recapOffer = { set: l => recapOfferSet(l), names: () => recapNames(), variant: n => recapVariant(n) };
window.__pw.warm = {
  start: () => startWarmup(),
  get state() {
    return warm;
  },
  tick: () => warmTick(),
  pilot: () => store.get('pilot', null)
};

// ============================================================ Feedback button (on every screen)
// A small tab that is always there. Pick a category, write a comment; the game adds where you were and your setup (never
// the GitHub token). It uploads to feedback/ in the repo when uploads are on; otherwise save it as a file, copy it, or
// open a GitHub issue with it filled in.
const FB_CATS = [
  'Flight feel / physics',
  'Trick detection',
  'Scoring / combos',
  'Video Review',
  'Blackbox (Lab / Replay)',
  'Controls / radio',
  'Map / graphics',
  'Menus / UI',
  'Bug',
  'Idea',
  'Other'
];
const fbGuess = () =>
  mode === 'editor'
    ? 'RaceGOW track builder'
    : race.on
      ? 'Racing'
      : mode === 'review'
        ? 'Video Review'
        : mode === 'bbreplay'
          ? 'Blackbox (Lab / Replay)'
          : mode === 'recap' || mode === 'judge'
            ? 'Trick detection'
            : mode === 'fly' || mode === 'paused'
              ? 'Flight feel / physics'
              : 'Other';
function fbOpen() {
  if (mode === 'fly') pause();
  const el = $('#fbModal');
  el.classList.remove('hide');
  const g = fbGuess();
  el.innerHTML = `<div class="fbPanel"><h3>Send feedback</h3>
    <label>About <select id="fbCat">${FB_CATS.map(c => `<option ${c === g ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
    <label>What happened, or what would make it better?<textarea id="fbText" rows="6" maxlength="4000" placeholder="e.g. my trippy round the flagpole didn't count when…"></textarea></label>
    <label>Your name or handle (optional)<input id="fbName" maxlength="60" value="${esc(store.get('fb.name', '') || pilotName())}"></label>
    <label class="chk"><input type="checkbox" id="fbCtx" checked> Include what I was doing (screen, craft, rates, camera tilt, last few trick calls)</label>
    <div class="row"><button data-fb="send" class="primary">Send</button><button data-fb="file">Save as file</button><button data-fb="copy">Copy</button>${ghMenus() && gh.token ? '<button data-fb="issue" title="Opens GitHub in a new tab with your comment filled in">Open a GitHub issue</button>' : ''}<button data-fb="close" class="ghost">Cancel</button></div>
    <p class="note" id="fbMsg">${ghMenus() && gh.enabled && gh.token ? `Goes to ${esc(gh.owner)}/${esc(gh.repo)}/feedback/.` : 'Send passes it to the project when this copy can reach it; until then it is kept in this browser. Save as file or Copy also work.'}</p></div>`;
  setTimeout(() => $('#fbText') && $('#fbText').focus(), 30);
}
function fbPayload() {
  const name = $('#fbName').value.trim();
  store.set('fb.name', name);
  const p = {
    format: 'pro-whooper-feedback/1',
    at: new Date().toISOString(),
    build: '0.1',
    category: $('#fbCat').value,
    text: $('#fbText').value.trim(),
    name: name || null
  };
  if ($('#fbCtx').checked)
    p.context = {
      screen: mode,
      racing: !!race.on,
      track: race.on && race.track ? race.track.name : mode === 'editor' && ed.track ? ed.track.name : null,
      craft: { ...spec },
      camTilt: tune.camTilt,
      ratesType: tune.ratesType,
      rates: tune.rates,
      pilot: store.get('pilot', null),
      input: inputCfg.mode,
      errors: errLog.length ? errLog.map(e => ({ ...e })) : undefined,
      lastCalls: recap.events.slice(-6).map(e => ({ name: e.name, exec: e.exec, obstacle: e.obstacle, conf: e.conf, flagged: !!e.flag }))
    };
  return p;
}
const fbText = p =>
  `[${p.category}] ${p.text}\n\n— ${p.name || 'anonymous'}, ${p.at}` + (p.context ? `\n\ncontext: ${JSON.stringify(p.context)}` : '');
document.addEventListener('click', async e => {
  if (e.target.closest('#fbTab')) {
    fbOpen();
    return;
  }
  const b = e.target.closest('[data-fb]');
  if (!b) return;
  const a = b.dataset.fb,
    msg = t => {
      $('#fbMsg').textContent = t;
    };
  if (a === 'close') {
    $('#fbModal').classList.add('hide');
    return;
  }
  const p = fbPayload();
  if (!p.text) {
    msg('Write a comment first.');
    return;
  }
  const all = store.get('feedback', []);
  if (!all.some(x => x.at === p.at)) {
    all.push({ ...p, queued: true });
    store.set('feedback', all.slice(-50));
  }
  if (a === 'send') {
    const sent = ghEnqueue(`feedback/${p.at.replace(/[:.]/g, '-')}-${slug(p.category)}.json`, p, `feedback: ${p.category}`);
    if (!sent) telQueue('feedback', `${p.at.replace(/[:.]/g, '-')}-${slug(p.category)}`, p);
    $('#fbModal').classList.add('hide');
    flashNote('Thank you! Your feedback is on its way (or kept here until this copy can send it).');
  }
  if (a === 'file') {
    await saveFile(`feedback-${p.at.slice(0, 16).replace(/[:T]/g, '-')}.json`, JSON.stringify(p, null, 1));
    msg('Saved. Send that file to the project.');
  }
  if (a === 'copy') {
    try {
      await navigator.clipboard.writeText(fbText(p));
      msg('Copied — paste it anywhere.');
    } catch {
      msg('Could not copy here; use Save as file.');
    }
  }
  if (a === 'issue') {
    const ctx = p.context || {};
    window.open(
      `https://github.com/${encodeURIComponent(gh.owner)}/${encodeURIComponent(gh.repo)}/issues/new?title=${encodeURIComponent(`[${p.category}] ${p.text.slice(0, 60)}`)}&body=${encodeURIComponent(fbText({ ...p, context: p.context ? ctx : null }).slice(0, 5000))}`,
      '_blank',
      'noopener'
    );
    msg('Opened GitHub in a new tab (you need a GitHub account to post it).');
  }
});
function flashNote(t) {
  const el = $('#fbToast');
  el.textContent = t;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

// ---- Quick check (2026-11-17): after a run, the few calls the game is least sure of, one at a time. The moment loops in
// the main view; the pilot answers Yes, "No, it was…" or Skip. Answers are ordinary decided review labels, so they go
// through recapSave like SKITTLES mode (kept, shared with the flight when sharing is on, and fed to the learner). Picked:
// calls the pilot flagged with F, then the library's maybes, then the lowest Watcher confidence. A daily goal of
// QUICK_GOAL answers is shown on the main menu, the pause menu and the results screen.
const QUICK_N = 3,
  QUICK_GOAL = 3;
const quickDecided = e => e.verdict === 'yes' || (e.verdict === 'no' && !!e.actual);
const quickToday = () => {
  const d = new Date().toISOString().slice(0, 10),
    q = store.get('quickDay', null);
  return q && q.d === d ? q : { d, n: 0 };
};
function quickBump() {
  const q = quickToday();
  q.n++;
  store.set('quickDay', q);
  quickLabels();
}
function quickPick() {
  const c = recap.events.map((e, i) => ({ kind: 'call', i, t: e.t, e })).filter(x => !x.e.hidden && !quickDecided(x.e));
  const pri = x => (x.e.flag ? -2 : x.e.maybe ? -1 : x.e.conf != null ? x.e.conf : 0.75);
  // Keep explicit pilot flags first. Prefer distinct calls before repeating a name.
  c.sort((a,b)=>pri(a)-pri(b)||a.t-b.t);
  const seen=new Set(), first=[], rest=[];
  for (const x of c) {
    const name=S.canonTrick(x.e.name);
    (x.e.flag || !seen.has(name) ? first : rest).push(x);
    seen.add(name);
  }
  return first.concat(rest).slice(0,QUICK_N);
}
function quickCount() {
  return recap.guest ? 0 : Math.min(QUICK_N, recap.events.filter(e => !e.hidden && !quickDecided(e)).length);
}
function quickLabels() {
  // the buttons and the menu line say how many calls are waiting and how today's goal is going
  const q = quickToday(),
    n = quickCount(),
    goal = q.n >= QUICK_GOAL ? `today's ${QUICK_GOAL} done ✓` : `today ${q.n}/${QUICK_GOAL}`;
  for (const b of document.querySelectorAll('[data-act="quick"]')) {
    b.classList.toggle('hide', !n);
    b.innerHTML = `Quick check<small>${n} call${n === 1 ? '' : 's'} · optional · finish anytime</small>`;
  }
  const hq = $('#homeQuick'); // the main menu's Review Hub button carries today's quick checks
  if (hq) {
    hq.textContent = q.n >= QUICK_GOAL ? '✓' : `${q.n}/${QUICK_GOAL}`;
    hq.title =
      q.n >= QUICK_GOAL
        ? `Today's ${QUICK_GOAL} quick checks done: thanks`
        : `Quick checks today: ${q.n} of ${QUICK_GOAL} (after a run, press Quick check)`;
    hq.classList.toggle('ok', q.n >= QUICK_GOAL);
    hq.classList.remove('hide');
  }
  const m = $('#quickGoal');
  if (m)
    m.innerHTML =
      q.n >= QUICK_GOAL
        ? `Quick checks today: <b>${q.n}</b> ✓ thanks, that helps the trick detection<div class="qgBar"><i style="width:100%"></i></div>`
        : `Quick checks today: <b>${q.n} / ${QUICK_GOAL}</b> · after a run, press Quick check<div class="qgBar"><i style="width:${Math.round((100 * q.n) / QUICK_GOAL)}%"></i></div>`;
}
function openQuick(from) {
  if (recap.trace.length < TRACE_HZ) {
    flash('<b>NOTHING TO CHECK YET</b><small>fly first</small>', 'near');
    return;
  }
  const list = quickPick();
  if (!list.length) {
    flash('<b>NOTHING TO CHECK</b><small>no calls waiting for an answer in this run</small>', 'near');
    return;
  }
  recap.quick = { list: list.map(x => x.i), k: 0, n: 0 };
  openRecap(from);
  recapPlay(list[0]);
  renderRecap();
}
function quickGo(k) {
  const Q = recap.quick;
  if (!Q) return;
  Q.k = Math.max(0, Math.min(Q.list.length, k));
  const i = Q.list[Q.k];
  if (i != null) recapPlay({ kind: 'call', i, t: recap.events[i].t, e: recap.events[i] });
  renderRecap();
}
function quickNext() {
  const Q = recap.quick;
  if (Q) quickGo(Q.k + 1);
}
// Back (owner, 2026-11-19: "go back a step in case you mislabelled a trick, before submitting"): the answer stays changeable
// until the check is closed (Done, Esc, or on to SKITTLES mode); an answer counts once however often it is changed, and the bot
// replicas (which send the verdict with them) are flown only then, with the final answers.
function quickBack() {
  const Q = recap.quick;
  if (Q && Q.k > 0) quickGo(Q.k - 1);
}
function quickAnswer(i, val) {
  const Q = recap.quick,
    e = recap.events[i];
  if (!Q || !e || !val) return;
  recapSetCall(i, val);
  Q.done = Q.done || {};
  if (quickDecided(e) && !Q.done[i]) {
    Q.done[i] = true;
    Q.n++;
    quickBump();
  }
  renderRecap();
} // stays on this call (owner, 2026-11-19): add a combo or change the answer, then Next
function quickReplicasGo() {
  const Q = recap.quick;
  if (!Q || Q.flown) return;
  Q.flown = true;
  for (const i of Object.keys(Q.done || {})) quickReplica(+i);
}
function renderQuick() {
  const el = $('#recapSide'),
    Q = recap.quick,
    i = Q.list[Q.k],
    e = recap.events[i],
    q = quickToday(),
    names = recapNames();
  const dots = Q.list.map((idx, k) => `<i class="${k === Q.k ? 'on' : quickDecided(recap.events[idx]) ? 'done' : ''}"></i>`).join('');
  if (!e) {
    el.innerHTML = `<div class="qkHead"><b>QUICK CHECK</b><span class="qkDots">${dots}</span></div>
      <p class="qkQ">${Q.n ? `Thanks! ${Q.n} answer${Q.n === 1 ? '' : 's'}: Done saves ${Q.n === 1 ? 'it' : 'them'}, ← Back changes one.` : 'Nothing answered this time.'}</p>${quickReplicaLine()}
      <p class="note">${Q.n ? (tel.on ? 'They go to the project with this flight and teach your game your tricks.' : "They teach your game your tricks. Turn on sharing in Options to help everyone's detection too.") : ''} Today: ${q.n}${q.n >= QUICK_GOAL ? ' ✓' : ' / ' + QUICK_GOAL}.</p>
      <div class="row"><button data-qk="back" class="ghost" title="B: change the last answer">← Back</button><button data-qk="full" class="ghost">Open SKITTLES mode</button><button data-qk="done" class="primary">Done</button></div>`;
    return;
  }
  const ask = e.flag
    ? `You flagged <b>${esc(e.name)}</b>. What was it really?`
    : e.maybe
      ? `Was that a <b>${esc(e.name)}</b>? <small>(the game's guess)</small>`
      : `Was that a <b>${esc(e.name)}</b>?`;
  const picked = e.verdict === 'no' ? e.actual || 'not a trick' : ''; // the dropdown keeps showing what was picked (owner, 2026-11-23: it snapped back to "No, it was…" and looked as if the choice had not been kept)
  const was = e.verdict === 'yes' ? `✓ yes, a ${esc(e.name)}` : e.verdict === 'no' ? `✗ ${esc(e.actual || 'no')}` : '';
  el.innerHTML = `<div class="qkHead"><b>QUICK CHECK</b> <span class="note">${Q.k + 1} of ${Q.list.length}</span><span class="qkDots">${dots}</span></div>
    <p class="qkQ">${ask}</p>${was ? `<p class="note">Your answer: <b>${was}</b> · change it, add a combo with ＋ then…, or Next to move on</p>` : ''}<p class="note">${e.obstacle ? esc(e.obstacle) : 'open air'} · looping · skip if unsure</p>${tellApart([e.name, e.actual], true)}
    <div class="row">${e.flag ? '' : '<button data-qk="yes" class="primary" title="Y">✓ Yes</button>'}<button data-qk="none">Not a trick</button><select data-qkfix="${i}" title="N" class="${picked ? 'bad' : ''}"><option value="">${e.flag ? 'it was…' : '✗ No, it was…'}</option>${['not a trick', ...names.filter(n => n !== e.name), ...(picked && picked !== 'not a trick' && !names.includes(picked) ? [picked] : [])].map(n => `<option ${n === picked ? 'selected' : ''}>${esc(n)}</option>`).join('')}</select><button data-qk="skip" class="${was ? 'primary' : 'ghost'}" title="K">${was ? 'Next →' : 'Not sure · skip'}</button>${Q.k > 0 ? '<button data-qk="back" class="ghost" title="B: go back and change the last answer">← Back</button>' : ''}</div>
    <div class="row"><button data-qk="done" class="ghost">${Q.n?'Done · save '+Q.n:'Exit without answering'}</button><button data-qk="full" class="ghost">Skittles</button></div>
    <div class="row qkCombo"><span class="note">Combo?</span>${(e.extra || []).map((n, k) => `<span class="rcChip">→ ${esc(n)}<button data-qkdel="${k}" title="Take it out of the combo">✕</button></span>`).join('')}<select data-qkadd="${i}" title="It was more than one trick: add the next one (then answer what the first was)"><option value="">＋ then…</option>${names.map(n => `<option>${esc(n)}</option>`).join('')}</select></div>
    <p class="note"><kbd>Y</kbd> yes · <kbd>N</kbd> no, pick what it was · <kbd>K</kbd> skip / next · <kbd>B</kbd> back · <kbd>C</kbd> camera · <kbd>Esc</kbd> stop${(e.extra || []).length ? ' · the combo is saved with your answer' : ' · a combo: add the other tricks with ＋ then…, then answer the first'}</p>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-qk]');
  if (b && mode === 'recap' && recap.quick) {
    const a = b.dataset.qk,
      i = recap.quick.list[recap.quick.k];
    if (a === 'none') quickAnswer(i, 'not a trick');
    if (a === 'yes') quickAnswer(i, recap.events[i].name);
    if (a === 'skip') quickNext();
    if (a === 'back') quickBack();
    if (a === 'full') {
      quickReplicasGo();
      recap.quick = null;
      recap.review = true;
      store.set('recapReview', true);
      renderRecap();
    }
    if (a === 'done') closeRecap();
    return;
  }
  const o = e.target.closest('[data-act="quick"]');
  if (o) openQuick(mode === 'paused' && !$('#resultsScreen').classList.contains('hide') ? 'results' : mode === 'menu' ? 'menu' : 'pause');
});
document.addEventListener('change', e => {
  if (e.target.dataset && e.target.dataset.qkfix !== undefined && recap.quick) quickAnswer(+e.target.dataset.qkfix, e.target.value);
  if (e.target.dataset && e.target.dataset.qkadd !== undefined && recap.quick && e.target.value) {
    const i = +e.target.dataset.qkadd;
    recapTileAdd({ kind: 'call', e: recap.events[i] }, e.target.value);
    renderRecap();
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-qkdel]');
  if (b && recap.quick) {
    const i = recap.quick.list[recap.quick.k];
    recapTileDel({ kind: 'call', e: recap.events[i] }, +b.dataset.qkdel);
    renderRecap();
  }
});
setTimeout(quickLabels, 0);

// ---- Bot replicas of checked tricks (Sim.replicaFly): every answered call is re-flown with the real physics from the
// recorded state with the pilot's own recorded sticks, and the detector is run on both. A replica that stays with the
// recording (under 0.5 m and 30 degrees) is "faithful": with sharing on it goes to the project as its own mini bot
// flight (mode 'replica', pilot 'bot') carrying the pilot's verdict, so the trick can be flown again exactly for training
// and validation. tools/evidence.js skips unfaithful replicas and weighs the rest 0.5 (the pilot's own label on the real
// flight already counts 1).
const REPLICA_OK = { pos: 0.5, ang: 30 };
function quickReplica(i) {
  const e = recap.events[i],
    T = recap.trace;
  if (!e || recap.guest || T.length < 200 || e.replica) return;
  const from = Math.max(T[0][0] + 0.9, e.t0 - 1.2),
    to = Math.min(T[T.length - 1][0], e.t + 1.0);
  let rep;
  try {
    rep = S.replicaFly(T, { params, tune, world: activeWorld, from, to });
  } catch (err) {
    return;
  }
  if (!rep) return;
  const det = rows => {
    try {
      return S.replayTrace(rows, {
        world: activeWorld,
        camTilt: tune.camTilt,
        pilot: store.get('pilot', null),
        mode3d: tune.flightMode === '3d'
      })
        .events.filter(x => x.name !== 'near' && x.name !== 'Crash')
        .map(x => x.name);
    } catch {
      return [];
    }
  };
  const c0 = det(T.filter(r => r[0] >= from - rep.warm && r[0] <= to)),
    c1 = det(rep.rows);
  const faithful = rep.drift.pos < REPLICA_OK.pos && rep.drift.ang < REPLICA_OK.ang && !rep.crashed,
    same = c0.join() === c1.join();
  e.replica = { drift: rep.drift, faithful, same, calls: c1 };
  if (recap.quick && !recap.quick.list[recap.quick.k]) renderRecap(); // the thank-you screen reports the replicas
  if (!tel.on || !faithful) return; // the pilot's own flight data: shared only when they share flights
  const id = `rep${recap.id}${i}`.slice(0, 40),
    actual = e.verdict === 'yes' ? e.name : e.actual;
  (async () => {
    try {
      const trace = await FlightLog.pack(rep.rows, TRACE_COLS, 100),
        at = new Date().toISOString();
      await telQueue('flight', id, {
        format: 'pro-whooper-flight/1',
        build: '0.1',
        id,
        started: at,
        ended: 'replica',
        pilot: 'bot',
        name: 'bot',
        map: MAP_ID,
        mode: 'replica',
        camTilt: tune.camTilt,
        craft: { ...spec },
        tune,
        profile: null,
        input: null,
        score: null,
        events: c1.map(name => ({ name })),
        missed: [],
        summary: {
          replica: {
            of: recap.id,
            t0: e.t0,
            t: e.t,
            from,
            to,
            warm: rep.warm,
            drift: rep.drift,
            faithful,
            same,
            recorded: c0,
            trick: e.name
          },
          seconds: +(to - from + rep.warm).toFixed(2)
        }
      });
      await telQueue('labels', id + '-v', {
        format: 'pro-whooper-flight-labels/1',
        build: '0.1',
        flight: id,
        started: at,
        pilot: telPilot(),
        name: pilotName() || null,
        labels: [{ target: e.name, verdict: e.verdict, actual, repStart: e.t0, t: e.t, detected: c1, via: 'quick-replica', src: 'bot' }]
      });
    } catch {
      /* the label on the real flight still stands */
    }
  })();
}
function quickReplicaLine() {
  const r = recap.events.filter(e => e.replica);
  if (!r.length) return '';
  const f = r.filter(e => e.replica.faithful).length,
    s = r.filter(e => e.replica.faithful && e.replica.same).length;
  return `<p class="note">The bot re-flew ${r.length === 1 ? 'it' : `all ${r.length}`} with your own stick inputs from the same spot: ${f} stayed with your flight${f ? `, and the game called the same thing on ${s} of ${f}` : ''}.${tel.on && f ? ' Those go to the project as bot runs for training and checking.' : ''}</p>`;
}

addEventListener('change', e => {
  if (e.target.id === 'rcFmt') store.set('clipFmt', e.target.value);
});

async function skPractice() {
  // OPW-data flight f113a642, seconds 550–601.68. Only motion and calls, with the second Roll omitted for practice.
  const sample = {"trace":{"enc":"cols-delta-varint/1+deflate","hz":100,"cols":["t","x","y","z","qw","qx","qy","qz","rollRate","pitchRate","yawRate","thr","contact","armed","crashed","cnx","cny","cnz","cObj","cImpact","cGround","vx","vy","vz","rollStick","pitchStick","yawStick"],"rows":5169,"data":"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"},"events":[{"name":"Flip","t0":1.751,"t":5.536,"exec":"BUMP","clean":74,"conf":0.69},{"name":"Roll","t0":15.583,"t":17.954,"exec":"SLOPPY","clean":64,"conf":0.97},{"name":"Powerloop","t0":27.621,"t":30.366,"exec":"CLEAN","clean":100,"conf":1},{"name":"Split S","t0":41.351,"t":42.851,"exec":"SLOPPY","clean":70,"conf":null},{"name":"Inverted Yaw Spin","t0":46.921,"t":48.299,"exec":"SLOPPY","clean":58,"conf":0.85},{"name":"Half Matty","t0":47.285,"t":49.487,"exec":"BUMP","clean":30,"conf":0.87}]};
  const rows = await FlightLog.unpack(sample.trace);
  recapReset();
  recap.sample = true;
  recap.telDone = recap.id;
  recap.trace = rows;
  recap.events = sample.events;
  recap.cam = 'fpv';
  openRecap('menu');
}
