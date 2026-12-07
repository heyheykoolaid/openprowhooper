// ============================================================ The Review queue on one screen (owner, 2026-12-07)
// "one of the problems with the review queue is that it had to load each map. what if … a preview window where you could just view
// each trick on the same screen to go through them all and review them right there": the queue as flashcards. One moment at a time
// plays on a loop in a preview window (its own small renderer and a plain copy of that flight's map, built in the page: no reload),
// the question and the answer buttons sit under it, the context beside it. It stays on the moment until Next (owner); Next commits
// the answer, which is sent 10 s later (↶ Undo), exactly as the hub's player does. The old way (each row opens the full player on
// its own map) is one click away: store 'hubQOld', and "Open in the full player" on every moment.
const HQ = {
  cv: null,
  r: null,
  cam: null,
  scenes: new Map(), // map id -> { sc, at }: the last few maps' preview scenes
  traces: new Map(), // flight file -> rows: the last few flights unpacked
  list: [],
  key: null,
  cur: null, // what is playing: { key, rows, a, b, e0, e1, tilt, fov, map, sc }
  want: 0,
  t: 0,
  playing: true,
  speed: 1,
  camMode: 'fpv',
  sticks: true,
  said: {}, // key -> { pick, exec, sent }: this sitting's answers
  msg: '',
  raf: 0,
  last: 0,
  chase: null,
  whoop: null
};
const HQ_SCENES = 3,
  HQ_TRACES = 6,
  HQ_LEAD = 1.6,
  HQ_TAIL = 1.3;
const hqOn = () => !store.get('hubQOld', false);
const hqShown = () => !!HQ.cv && HQ.cv.isConnected && !$('#hubScreen').classList.contains('hide') && HUB.sec === 'queue' && hqOn();
// the list: the hub's rows, moments on one map together (a map is built once, then every moment on it plays at once); answers given
// this sitting stay in the list so Previous can go back to them
function hqSort(items) {
  const order = [];
  for (const it of items) if (!order.includes(it.map)) order.push(it.map);
  return items
    .map((it, i) => ({ it, i }))
    .sort((x, y) => order.indexOf(x.it.map) - order.indexOf(y.it.map) || x.i - y.i)
    .map(x => x.it);
}
function hqList(items) {
  const cur = items.filter(it => it.q);
  const kept = HQ.list.filter(it => HQ.said[it.key] && HQ.said[it.key].sent && !cur.some(c => c.key === it.key));
  const old = HQ.list.filter(it => cur.some(c => c.key === it.key) || kept.includes(it)).map(it => cur.find(c => c.key === it.key) || it);
  HQ.list = hqSort([...old, ...cur.filter(c => !old.some(o => o.key === c.key))]);
  if (!HQ.list.some(it => it.key === HQ.key)) HQ.key = (HQ.list.find(it => !(HQ.said[it.key] || {}).sent) || HQ.list[0] || {}).key || null;
  return HQ.list;
}
const hqIdx = () => HQ.list.findIndex(it => it.key === HQ.key);
const hqItem = () => HQ.list[hqIdx()] || null;
// what kind of question a row is, and the names pilots gave the moment (theirs to agree with: custom names included)
function hqAsk(q) {
  const clean = n => recapCleanTrick(n),
    seen = new Set(),
    call = q.kind === 'call' && q.e ? S.canonTrick(clean(q.e.name)) : null;
  const names = [
    ...(Array.isArray(q.says) ? q.says : []),
    q.second,
    q.vote,
    q.trick,
    ...(Array.isArray(q.said) ? q.said : []).map(x => (/ labelled it (.+)$/.exec(String(x)) || [])[1])
  ]
    .map(clean)
    .filter(n => n.length >= 2 && n !== 'not a trick' && n !== call && !seen.has(n.toLowerCase()) && seen.add(n.toLowerCase()))
    .slice(0, 5);
  return { call, names, kind: call ? 'call' : names.length ? 'said' : 'missed' };
}
const hqTag = q =>
  q.many
    ? q.note && /DISAGREE/.test(q.note[0])
      ? 'pilots disagree'
      : 'one more makes it count'
    : q.second
      ? 'needs a second pilot'
      : q.isVote
        ? 'a vote'
        : q.kind !== 'call'
          ? 'the game missed it?'
          : q.e && q.e.flagged
            ? 'flagged wrong'
            : q.e && q.e.maybe
              ? 'a maybe'
              : q.note
                ? 'still being tested'
                : 'the game was unsure';
function hqNames(A) {
  const base = recapNames(),
    low = new Set(base.map(x => x.toLowerCase()));
  return abcSort([...base, ...A.names.filter(n => !low.has(n.toLowerCase()))]);
}
// a picked name as a label's `actual` (a book name, a review variant, or a name only pilots use: custom)
function hqVariant(name, A) {
  if (name === 'not a trick') return { actual: name };
  const book = ALL_TRICKS().some(x => nameOf(x) === name);
  if (!book && !RECAP_VARIANTS.includes(name) && (A.names.includes(name) || recapCustom().includes(name)))
    return { actual: name, custom: true };
  return recapVariant(name);
}
// ---- the answer as reviewer labels: the same shapes the full player sends for the same clicks (recapPayload, reviewerBuild)
function hqLabels(it, ans) {
  const q = it.q,
    A = hqAsk(q),
    pick = ans.pick,
    ex = ans.exec || null;
  if (!pick) return [];
  let l;
  if (A.kind === 'call') {
    const e = q.e,
      t0 = Number.isFinite(e.t0) ? e.t0 : e.t - 1.2,
      yes = pick === A.call;
    l = {
      target: A.call,
      ...hqVariant(yes ? A.call : pick, A),
      verdict: yes ? 'yes' : 'no',
      repStart: t0,
      t: e.t,
      gameSpan: [t0, e.t],
      timed: false,
      detected: e.maybe ? [] : [A.call],
      maybe: e.maybe || undefined,
      conf: Number.isFinite(e.conf) ? e.conf : null,
      flagged: !!e.flagged,
      exec: String(e.exec || '').slice(0, 12),
      clean: Number.isFinite(e.clean) ? e.clean : null,
      execActual: ex,
      via: 'review'
    };
  } else if (A.kind === 'said') {
    const b = Number.isFinite(q.b) ? q.b : q.t,
      a = Number.isFinite(q.a) ? Math.min(q.a, b - 0.4) : b - 1.2,
      yes = A.names.includes(pick),
      tgt = yes ? pick : A.names[0];
    l = {
      target: tgt,
      ...hqVariant(yes ? tgt : pick, A),
      verdict: yes ? 'yes' : 'no',
      repStart: a,
      t: b,
      gameSpan: [a, b],
      timed: false,
      detected: [],
      maybe: true,
      conf: null,
      flagged: false,
      exec: 'PILOTS SAY',
      clean: null,
      execActual: ex,
      via: 'review'
    };
  } else {
    if (pick === 'not a trick') return []; // a Q press with nothing there: nothing to say (silence is never a "no")
    const v = hqVariant(pick, A);
    l = {
      target: v.actual,
      verdict: 'yes',
      ...v,
      repStart: +(q.t - 5).toFixed(3),
      t: +(q.t + 0.5).toFixed(3),
      timed: false,
      detected: [],
      execActual: ex,
      via: 'review-added'
    };
  }
  return [l];
}
function hqPkg(it, ans) {
  const q = it.q,
    i = desk.info[q.file] || {},
    p = i.p,
    f = (desk.list || []).find(x => x.file === q.file);
  const L = p && f ? hqLabels(it, ans) : [];
  if (!L.length || !p.id) return null;
  const me = pilotName() || null,
    of = { name: p.name || '(no name)', flight: p.id, started: p.started, source: 'desk', ref: `${f.day}/${f.file}`, map: p.map };
  return {
    of,
    me,
    labels: L.map(l => ({ ...l, reviewer: true, by: me, byId: telPilot(), runOf: of.name, src: 'desk', ref: of.ref })),
    stamp: `${String(p.id)
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 30)}-by-${telPilot()}-${Date.now().toString(36)}`
  };
}
const hqSaidTxt = (A, ans) =>
  !ans || !ans.pick
    ? ''
    : (ans.pick === 'not a trick'
        ? '✗ not a trick'
        : ans.pick === A.call
          ? `✓ yes, ${ans.pick}`
          : A.kind === 'call'
            ? `✗ it was ${ans.pick}`
            : `✓ ${ans.pick}`) + (ans.exec ? ` · ${ans.exec.toLowerCase()}` : '');
// Next: the answer in hand is committed (sent in 10 s unless taken back); no answer = skipped, nothing is sent
function hqCommit(it) {
  const ans = HQ.said[it.key];
  if (!ans || !ans.pick || ans.sent === ans.pick + '|' + (ans.exec || '')) return;
  const pkg = hqPkg(it, ans),
    A = hqAsk(it.q);
  if (!pkg) {
    if (!ans.sent) delete HQ.said[it.key];
    return;
  }
  const was = HUB.pending.find(p => p.key === it.key); // changed within the 10 s: only the new answer goes
  if (was) {
    clearTimeout(was.timer);
    HUB.pending = HUB.pending.filter(p => p !== was);
  }
  const first = !ans.sent;
  ans.sent = ans.pick + '|' + (ans.exec || '');
  hubDeferPkg(it.key, `${hqSaidTxt(A, ans)}`, pkg);
  const dq = store.get('deskQDone', {});
  dq[deskQKey(it.q.file, it.q.t)] = Date.now();
  const ks = Object.keys(dq);
  if (ks.length > 2000) for (const k of ks.sort((x, y) => dq[x] - dq[y]).slice(0, ks.length - 2000)) delete dq[k];
  store.set('deskQDone', dq);
  HUB.done[it.key] = Date.now();
  store.set('hubDone', HUB.done);
  if (first) {
    const d = hubToday();
    d.n++;
    store.set('hubDay', d);
  }
}
function hqUndone(key, title) {
  if (!HQ.said[key]) return;
  HQ.said[key] = { sent: false }; // the answer is cleared too: moving on must not send it again unasked
  HQ.key = key;
  HQ.msg = `Taken back: nothing was sent for "${title}". Answer again, or press Next to skip it.`;
}
function hqGo(d) {
  const it = hqItem();
  if (!it) return;
  if (d > 0) hqCommit(it);
  const k = hqIdx() + d;
  HQ.msg = '';
  if (k < 0) return;
  if (k >= HQ.list.length) {
    HQ.msg = 'That was the last one in the list.';
    hubRender();
    return;
  }
  HQ.key = HQ.list[k].key;
  hubRender();
}
function hqPick(pick) {
  const it = hqItem();
  if (!it) return;
  const a = HQ.said[it.key] || (HQ.said[it.key] = {});
  a.pick = pick || null;
  if (!a.pick || a.pick === 'not a trick') a.exec = null;
  HQ.msg = '';
  hubRender();
}
function hqSoftRender() {
  const f = document.activeElement;
  if (hqShown() && f && /SELECT|INPUT/.test(f.tagName) && f.closest('.hq'))
    setTimeout(hqSoftRender, 1500); // not while a list is open
  else hubRender();
}
// ---- the screen
function hqHtml(items, all) {
  const L = hqList(items),
    k = hqIdx(),
    it = L[k];
  const oldBtn =
    '<button data-hq="old" class="ghost" title="The list as it was: each moment opens in the full player on its own map">Use the old queue</button>';
  if (!it)
    return (
      (all.length ? hubFilterBar(all) : '') +
      `<p class="note">${esc(HUB.msg.queue || (HUB.busy.queue ? 'Loading…' : all.length ? 'Nothing matches the filters.' : 'All caught up: no moments waiting for a second opinion in the last few days of shared flights. Check back after more pilots have flown.'))}</p><div class="row">${oldBtn}</div>`
    );
  const q = it.q,
    A = hqAsk(q),
    i = desk.info[q.file] || {},
    p = i.p || {},
    ans = HQ.said[it.key] || {},
    names = hqNames(A),
    left = L.filter(x => !(HQ.said[x.key] || {}).sent).length;
  // the list, by map
  let rows = '',
    lastMap = null;
  L.forEach((x, n) => {
    if (x.map !== lastMap) {
      lastMap = x.map;
      rows += `<div class="hqMap">${esc(hubMapT(x.map))}</div>`;
    }
    const s = HQ.said[x.key] || {};
    rows += `<div class="hqRow ${n === k ? 'on' : ''} ${s.sent ? 'done' : ''}" data-hqgo="${n}"><b>${esc(x.title)}</b><small>${esc((desk.info[x.q.file] || {}).name || '(no name)')} · ${esc(hqTag(x.q))}</small>${s.sent ? '<i>✓</i>' : s.pick ? '<i>…</i>' : ''}</div>`;
  });
  // the question
  const who = esc(p.name || 'the pilot');
  let ask, btns;
  const sel = (label, skip) =>
    `<select data-hqfix class="${ans.pick && ans.pick !== 'not a trick' && ans.pick !== A.call && !A.names.includes(ans.pick) ? 'bad' : ''}" title="Pick what it was"><option value="">${label}</option>${names
      .filter(n => n !== skip)
      .map(n => `<option ${ans.pick === n && !A.names.includes(n) ? 'selected' : ''}>${esc(n)}</option>`)
      .join('')}</select>`;
  const b = (pick, label, cls, key) =>
    `<button data-hqpick="${esc(pick)}" class="${cls || ''} ${ans.pick === pick ? 'on' : ''}" ${key ? `title="${key}"` : ''}>${label}</button>`;
  if (A.kind === 'call') {
    ask = `The game ${q.e.maybe ? 'guessed' : 'called'} <b>${esc(A.call)}</b> here. Was it?`;
    btns =
      b(A.call, `✓ Yes, ${esc(A.call)}`, 'yes', 'Y') +
      A.names.map(n => b(n, `It was ${esc(n)}`, 'alt')).join('') +
      sel('✗ No, it was…', A.call) +
      b('not a trick', 'Not a trick', 'no', 'N');
  } else if (A.kind === 'said') {
    ask =
      A.names.length > 1
        ? `The game called nothing here. Pilots said: <b>${A.names.map(esc).join('</b> / <b>')}</b>. What do you see?`
        : `The game called nothing here. A pilot labelled it <b>${esc(A.names[0])}</b>. Do you agree?`;
    btns =
      A.names.map((n, j) => b(n, `✓ ${A.names.length > 1 ? '' : 'Agree: '}${esc(n)}`, 'yes', j ? '' : 'Y')).join('') +
      sel('It was…') +
      b('not a trick', 'Not a trick', 'no', 'N');
  } else {
    ask = `${who} pressed <kbd>Q</kbd> here: the game missed a trick just before the end of this clip. What was it?`;
    btns = sel('It was…') + '<span class="note">Nothing there? Press Next: nothing is sent.</span>';
  }
  const grade =
    ans.pick && ans.pick !== 'not a trick'
      ? `<div class="row hqGrade"><span class="note">How was it flown? (optional)</span>${[
          ['CLEAN', 'clean'],
          ['SLOPPY', 'sloppy'],
          ['BUMP', 'bump'],
          ['CRASH', 'crash']
        ]
          .map(
            ([x, l], n) =>
              `<button data-hqexec="${x}" class="${ans.exec === x ? 'on' : ''} ${x === 'CRASH' ? 'crash' : ''}" title="${n + 1}${x === 'CRASH' ? ': it was this trick, but it crashed (no points)' : ''}">${l}</button>`
          )
          .join('')}</div>`
      : '';
  const dirty = ans.pick && ans.sent !== ans.pick + '|' + (ans.exec || ''),
    pend = HUB.pending.find(x => x.key === it.key);
  const state = !ans.pick
    ? ans.sent === false
      ? ''
      : '<span class="note">No answer yet. Next skips it: nothing is sent.</span>'
    : dirty
      ? `<span class="hqSaid">Your answer: <b>${esc(hqSaidTxt(A, ans))}</b> · sent when you press Next</span>`
      : `<span class="hqSaid ok">You said: <b>${esc(hqSaidTxt(A, ans))}</b> · ${pend ? 'sending in a few seconds <button data-hub="undo" class="ghost">↶ Undo</button>' : 'sent (change it here and press Next, or later in My answers)'}</span>`;
  // the context
  const said = Array.isArray(q.said) && q.said.length ? q.said.map(x => `<li>${esc(String(x))}</li>`).join('') : '';
  const book = [A.call, ...A.names, ans.pick]
    .filter((n, j, a) => n && n !== 'not a trick' && a.indexOf(n) === j)
    .slice(0, 3)
    .map(n => {
      const t = (window.TPW_TRICKS || []).find(x => x.name.trim() === n.replace(/ \(open air\)$| x1$/g, ''));
      if (!t) return `<div class="hqBook"><b>${esc(n)}</b><p>A name pilots gave it: not in the book.</p></div>`;
      const url = typeof pwSiteUrl === 'function' ? pwSiteUrl(t.name.trim(), t.cat) : '';
      return `<div class="hqBook"><b>${esc(n)}</b> <small>${esc(t.diff || '')} · ${Number(t.pts) || 0} pts</small><p>${esc(t.desc || '')}</p>${url ? `<a class="pwHome" href="${url}" target="_blank" rel="noopener">↗ prowhooper.com</a>` : ''}</div>`;
    })
    .join('');
  const side = `<h4>Why it is here</h4><p>${esc(q.why || '')}</p><h4>Who said what</h4>${said ? `<ul>${said}</ul>` : '<p>Nobody has labelled this moment yet.</p>'}${tellApart([A.call, ...A.names, ans.pick].filter(Boolean), false)}<h4>The book</h4>${book || '<p>Pick a trick to see its description.</p>'}`;
  const sp = { 1: '1×', 0.5: '½×', 0.25: '¼×' };
  return `${all.length ? hubFilterBar(all) : ''}<div class="hq">
    <details class="hqListBox" ${innerWidth > 900 ? 'open' : ''}><summary>Queue · ${left} to go</summary><div class="hqList" id="hqList">${rows}</div></details>
    <div class="hqMid">
      <div class="hqProg"><b>${k + 1} of ${L.length}</b> · ${esc(hubMapT(p.map))} · ${badgeHtml(p.name || '')}${esc(p.name || '(no name)')} · ${esc(hqTag(q))}</div>
      <div class="hqView" id="hqView"><div class="hqLoad" id="hqLoad"></div><canvas id="hqSticks" width="220" height="100" class="${HQ.sticks ? '' : 'hide'}"></canvas></div>
      <div class="hqBar" id="hqBar" title="The clip. The bright part is where the ${A.kind === 'call' ? 'game made its call' : 'pilots put the trick'}. Click to jump."><i id="hqSpan"></i><u id="hqHead"></u></div>
      <div class="row hqCtl"><button data-hq="replay" title="R">⟲ Replay</button><button data-hq="pause" title="Space">${HQ.playing ? '⏸ Pause' : '▶ Play'}</button><button data-hq="speed" title="S">Speed ${sp[HQ.speed]}</button><button data-hq="cam" title="C">📷 ${HQ.camMode === 'fpv' ? 'FPV' : 'Chase'}</button><button data-hq="sticks" title="V">🕹 Sticks ${HQ.sticks ? 'on' : 'off'}</button><button data-hq="full" class="ghost" title="Add a trick at a time of your choosing, move or stretch a call, combos${p.map !== MAP_ID ? ': loads ' + esc(hubMapT(p.map)) : ''}">Open in the full player</button></div>
      <div class="hqQ">${ask}</div>
      <div class="row hqAns">${btns}</div>
      ${grade}
      <div class="hqState">${state}${HQ.msg ? `<span class="note">${esc(HQ.msg)}</span>` : ''}</div>
      <div class="row hqNav"><button data-hq="prev" ${k > 0 ? '' : 'disabled'} title="←">◂ Previous</button><button data-hq="next" class="primary" title="→ or Enter">${dirty ? 'Send and next ▸' : ans.pick ? 'Next ▸' : 'Skip ▸'}</button>${oldBtn}</div>
      <p class="note hqKeys"><kbd>Y</kbd> yes · <kbd>N</kbd> not a trick · <kbd>1</kbd>-<kbd>4</kbd> grade · <kbd>→</kbd> next · <kbd>←</kbd> previous · <kbd>R</kbd> replay · <kbd>S</kbd> speed · <kbd>C</kbd> camera · <kbd>Z</kbd> undo</p>
    </div>
    <div class="hqSide">${side}</div>
  </div>`;
}
// ---- the preview: its own renderer; a plain copy of the flight's map; the trace drives the camera
const HQ_LOOK = {
  // sky, ground: the preview is plain on purpose (no backdrop, weather, glow or shadows)
  pnw: [0xb9cbd6, 0x5c6a48],
  park: [0xbcd3e6, 0x6c6f72],
  industrial: [0x8d949c, 0x777a7d],
  vice: [0x2a2450, 0x10131c],
  dusk: [0xc98a6a, 0x6b5a48],
  nyc: [0xe2c7a4, 0x4a4b4f],
  vapor: [0xf2a7c8, 0x3a2c5a],
  lab: [0xdfe3e6, 0xb9bcbf]
};
function hqRenderer() {
  if (HQ.r) return true;
  try {
    HQ.cv = document.createElement('canvas');
    HQ.cv.className = 'hqCv';
    HQ.r = new THREE.WebGLRenderer({ canvas: HQ.cv, antialias: true });
    HQ.r.outputColorSpace = renderer.outputColorSpace;
    HQ.r.toneMapping = renderer.toneMapping;
    HQ.cam = new THREE.PerspectiveCamera(90, 16 / 9, 0.004, 700);
    HQ.cv.addEventListener('webglcontextlost', e => {
      e.preventDefault();
      HQ.err = 'The preview lost its picture. Use "Open in the full player" or reload the page.';
    });
  } catch {
    HQ.r = null;
    HQ.err = 'This browser could not open a second 3D view. Use the old queue instead.';
    return false;
  }
  return true;
}
function hqSceneDrop(id) {
  const s = HQ.scenes.get(id);
  if (!s) return;
  s.sc.traverse(o => {
    if (o.geometry) o.geometry.dispose();
  });
  HQ.scenes.delete(id);
}
function hqScene(id) {
  const have = HQ.scenes.get(id);
  if (have) {
    have.at = Date.now();
    return have.sc;
  }
  const w = jgWorld(id), // the map's official layout, built in the page (as Judge the community does for re-flying)
    sc = new THREE.Scene(),
    [sky, gnd] = HQ_LOOK[w.theme] || [0xbfd0dc, 0x6a6d70];
  sc.background = new THREE.Color(w.look === 'lofi' ? 0x5b6a8c : sky);
  sc.add(new THREE.HemisphereLight(0xffffff, 0x8a8478, 2.3));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.9);
  sun.position.set(40, 90, 30);
  sc.add(sun);
  const g = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ color: gnd }));
  g.rotation.x = -Math.PI / 2;
  g.position.y = -0.02;
  sc.add(g);
  // every drawn piece, merged by material and 64 m patch (the game's own batching, kept apart from its scene)
  const B = new Map();
  for (const o of w.objs)
    for (const v of o.vis || []) {
      let m;
      try {
        m = visMesh(v, false);
      } catch {
        m = null;
      }
      if (!m) continue;
      if (!m.geometry || !m.material || Array.isArray(m.material)) {
        sc.add(m);
        continue;
      }
      const mat = v.decal ? decalMat(m.material, v.decal) : v.prio ? decalMat(m.material, v.prio) : m.material,
        c = v.c || (v.a && v.b ? { x: (v.a.x + v.b.x) / 2, z: (v.a.z + v.b.z) / 2 } : { x: 0, z: 0 }),
        key = mat.uuid + '|' + Math.floor(c.x / 64) + ',' + Math.floor(c.z / 64);
      let b = B.get(key);
      if (!b) B.set(key, (b = { mat, geos: [] }));
      m.updateMatrix();
      b.geos.push((m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrix));
      m.geometry.dispose();
    }
  for (const b of B.values()) {
    let n = 0;
    for (const x of b.geos) n += x.attributes.position.count;
    const pos = new Float32Array(n * 3),
      nor = new Float32Array(n * 3),
      uv = new Float32Array(n * 2);
    let o = 0;
    for (const x of b.geos) {
      const c = x.attributes.position.count;
      pos.set(x.attributes.position.array, o * 3);
      if (x.attributes.normal) nor.set(x.attributes.normal.array, o * 3);
      if (x.attributes.uv) uv.set(x.attributes.uv.array, o * 2);
      o += c;
      x.dispose();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, b.mat);
    mesh.matrixAutoUpdate = false;
    sc.add(mesh);
  }
  HQ.scenes.set(id, { sc, at: Date.now() });
  while (HQ.scenes.size > HQ_SCENES) hqSceneDrop([...HQ.scenes.entries()].sort((x, y) => x[1].at - y[1].at)[0][0]);
  return sc;
}
// the trace at time t (position and sticks interpolated, attitude by nlerp): viewer.js's fvRow for any rows
function hqRowAt(T, t) {
  let lo = 0,
    hi = T.length - 1;
  if (t <= T[0][0]) return T[0];
  if (t >= T[hi][0]) return T[hi];
  while (hi - lo > 1) {
    const m = (lo + hi) >> 1;
    if (T[m][0] <= t) lo = m;
    else hi = m;
  }
  const a = T[lo],
    b = T[hi],
    d = b[0] - a[0];
  if (d <= 0 || d > 0.2) return a;
  const u = (t - a[0]) / d,
    r = a.slice();
  for (const i of [1, 2, 3, 11, 24, 25, 26]) r[i] = a[i] + (b[i] - a[i]) * u;
  const s = a[4] * b[4] + a[5] * b[5] + a[6] * b[6] + a[7] * b[7] < 0 ? -1 : 1;
  let n = 0;
  for (let i = 4; i < 8; i++) {
    r[i] = a[i] + (s * b[i] - a[i]) * u;
    n += r[i] * r[i];
  }
  n = Math.sqrt(n) || 1;
  for (let i = 4; i < 8; i++) r[i] /= n;
  return r;
}
// the stretch of the flight a row is about: the call (or what pilots marked) with a lead-in and a moment after
function hqWindow(q, rows) {
  const T0 = rows[0][0],
    T1 = rows[rows.length - 1][0];
  let e0, e1;
  if (q.kind === 'call' && q.e) {
    e1 = q.e.t;
    e0 = Number.isFinite(q.e.t0) ? q.e.t0 : e1 - 1.2;
    if (Number.isFinite(q.a) && Number.isFinite(q.b)) {
      e0 = Math.min(e0, q.a);
      e1 = Math.max(e1, q.b);
    }
  } else if (Number.isFinite(q.a) && Number.isFinite(q.b)) {
    e0 = q.a;
    e1 = q.b;
  } else {
    e1 = q.t;
    e0 = q.t - 4;
  }
  e0 = Math.max(e1 - 12, Math.min(e0, e1 - 0.4));
  const a = Math.max(T0, e0 - HQ_LEAD),
    b = Math.min(T1, e1 + HQ_TAIL);
  return { a, b: Math.max(b, a + 0.5), e0: Math.max(a, e0), e1: Math.min(b, e1) };
}
async function hqLoad(it) {
  const tok = ++HQ.want,
    q = it.q,
    i = desk.info[q.file] || {},
    p = i.p;
  HQ.cur = null;
  HQ.err = '';
  const say = t => {
    HQ.loading = t;
    const el = $('#hqLoad');
    if (el) el.textContent = t;
  };
  try {
    if (!p || i.bad) throw new Error('That flight could not be read.');
    if (!S.MAPS[p.map]) throw new Error('That flight is on a map this version does not have.');
    if (!hqRenderer()) throw new Error(HQ.err);
    let rows = HQ.traces.get(q.file);
    if (!rows) {
      say('Reading the flight…');
      rows = await FlightLog.unpack(p.trace);
      if (!Array.isArray(rows) || rows.length < 20 || !rows.every(r => Array.isArray(r) && r.length >= 27 && r.every(Number.isFinite)))
        throw new Error('That flight could not be read.');
      HQ.traces.set(q.file, rows);
      while (HQ.traces.size > HQ_TRACES) HQ.traces.delete(HQ.traces.keys().next().value);
    }
    if (tok !== HQ.want) return;
    if (!HQ.scenes.has(p.map)) {
      say(`Building ${hubMapT(p.map)}… (once; the next moments on it are instant)`);
      await new Promise(r => setTimeout(r, 40)); // let the note show before the build holds the page for a moment
      if (tok !== HQ.want) return;
    }
    const sc = hqScene(p.map),
      W = hqWindow(q, rows),
      fe = (p.summary && p.summary.feel) || {};
    if (tok !== HQ.want) return;
    HQ.cur = {
      key: it.key,
      rows,
      ...W,
      sc,
      map: p.map,
      tilt: Number.isFinite(+p.camTilt) ? +p.camTilt : Number.isFinite(+fe.camTilt) ? +fe.camTilt : tune.camTilt,
      fov: Number.isFinite(+fe.camFov) ? +fe.camFov : tune.camFov
    };
    HQ.t = W.a;
    HQ.playing = true;
    HQ.chase = null;
    say('');
  } catch (e) {
    if (tok !== HQ.want) return;
    HQ.err = (e && e.message) || 'That moment could not be shown.';
    say(HQ.err + ' Use "Open in the full player".');
  }
}
function hqMount() {
  if (HUB.sec !== 'queue' || !hqOn()) return;
  const box = $('#hqView'),
    it = hqItem();
  if (!box || !it) return;
  if (!hqRenderer()) {
    $('#hqLoad').textContent = HQ.err;
    return;
  }
  box.insertBefore(HQ.cv, box.firstChild);
  const ld = $('#hqLoad');
  if (ld) ld.textContent = HQ.loading || '';
  if (HQ.loadKey !== it.key) {
    HQ.loadKey = it.key;
    hqLoad(it);
  }
  const on = document.querySelector('.hqRow.on');
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest' });
  if (!HQ.raf) {
    HQ.last = performance.now();
    HQ.raf = requestAnimationFrame(hqFrame);
  }
}
const hqQ = new THREE.Quaternion(),
  hqTilt = new THREE.Quaternion(),
  hqX = new THREE.Vector3(1, 0, 0);
function hqFrame(now) {
  if (!hqShown()) {
    HQ.raf = 0;
    return;
  }
  HQ.raf = requestAnimationFrame(hqFrame);
  const dt = Math.min(0.1, (now - HQ.last) / 1000);
  HQ.last = now;
  const C = HQ.cur,
    box = HQ.cv.parentElement;
  if (!C || !box) return;
  const w = Math.max(160, box.clientWidth),
    h = Math.round((w * 9) / 16),
    pr = Math.min(1.5, devicePixelRatio || 1);
  if (HQ.w !== w || HQ.pr !== pr) {
    HQ.w = w;
    HQ.pr = pr;
    HQ.r.setPixelRatio(pr);
    HQ.r.setSize(w, h, false);
    HQ.cam.aspect = w / h;
  }
  if (HQ.playing) {
    HQ.t += dt * HQ.speed;
    if (HQ.t > C.b + 0.35) HQ.t = C.a; // a short hold on the last frame, then round again
  }
  const r = hqRowAt(C.rows, Math.min(C.b, HQ.t)),
    q = { w: r[4], x: r[5], y: r[6], z: r[7] },
    pos = { x: r[1], y: r[2], z: r[3] };
  hqQ.set(q.x, q.y, q.z, q.w);
  const cam = HQ.cam;
  if (HQ.camMode === 'fpv') {
    const cp = S.add(pos, S.qrot(q, droneLens || params.camPos));
    cam.position.set(cp.x, cp.y, cp.z);
    hqTilt.setFromAxisAngle(hqX, (C.tilt * Math.PI) / 180);
    cam.quaternion.copy(hqQ).multiply(hqTilt);
    const hf = (Math.min(170, Math.max(60, C.fov)) * Math.PI) / 180;
    cam.fov = Math.min(125, (2 * Math.atan(Math.tan(hf / 2) / cam.aspect) * 180) / Math.PI);
    if (HQ.whoop) HQ.whoop.visible = false;
  } else {
    if (!HQ.whoop) {
      try {
        HQ.whoop = makeWhoopMesh(params, spec, tune).g;
        HQ.whoop.scale.setScalar(2);
      } catch {
        HQ.whoop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.16), new THREE.MeshLambertMaterial({ color: 0xff4fa3 }));
      }
    }
    if (HQ.whoop.parent !== C.sc) C.sc.add(HQ.whoop);
    HQ.whoop.visible = true;
    HQ.whoop.position.set(pos.x, pos.y, pos.z);
    HQ.whoop.quaternion.copy(hqQ);
    const f = S.qrot(q, S.v3(0, 0, -1)),
      fl = Math.hypot(f.x, f.z) || 1,
      tgt = new THREE.Vector3(pos.x - (f.x / fl) * 1.1, pos.y + 0.4, pos.z - (f.z / fl) * 1.1);
    if (!HQ.chase || HQ.chase.distanceTo(tgt) > 6) HQ.chase = tgt.clone();
    else HQ.chase.lerp(tgt, 1 - Math.exp(-dt * 5 * (HQ.playing ? HQ.speed : 1)));
    cam.position.copy(HQ.chase);
    cam.lookAt(pos.x, pos.y + 0.03, pos.z);
    cam.fov = 70;
  }
  cam.updateProjectionMatrix();
  try {
    HQ.r.render(C.sc, cam);
  } catch {
    HQ.err = 'The preview could not draw this map. Use "Open in the full player".';
    HQ.cur = null;
    const el = $('#hqLoad');
    if (el) el.textContent = HQ.err;
    return;
  }
  if (HQ.sticks) {
    const trail = [];
    for (let k = 15; k >= 1; k--) {
      const x = hqRowAt(C.rows, Math.max(C.a, HQ.t - k * 0.03));
      trail.push({ thr: x[11], roll: x[24], pitch: x[25], yaw: x[26] });
    }
    drawSticks($('#hqSticks'), { thr: r[11], roll: r[24], pitch: r[25], yaw: r[26] }, trail);
  }
  const head = $('#hqHead'),
    span = $('#hqSpan'),
    D = C.b - C.a || 1;
  if (head) head.style.left = `${Math.max(0, Math.min(100, ((HQ.t - C.a) / D) * 100))}%`;
  if (span && span.dataset.k !== C.key) {
    span.dataset.k = C.key;
    span.style.left = `${((C.e0 - C.a) / D) * 100}%`;
    span.style.width = `${Math.max(1.5, ((C.e1 - C.e0) / D) * 100)}%`;
  }
}
// ---- clicks and keys
function hqDo(a) {
  const it = hqItem();
  if (a === 'old' || a === 'new') {
    store.set('hubQOld', a === 'old');
    hubRender();
    return;
  }
  if (!it) return;
  if (a === 'next') hqGo(1);
  else if (a === 'prev') hqGo(-1);
  else if (a === 'replay') {
    if (HQ.cur) HQ.t = HQ.cur.a;
    HQ.playing = true;
    hubRender();
  } else if (a === 'pause') {
    HQ.playing = !HQ.playing;
    hubRender();
  } else if (a === 'speed') {
    HQ.speed = HQ.speed === 1 ? 0.5 : HQ.speed === 0.5 ? 0.25 : 1;
    hubRender();
  } else if (a === 'cam') {
    HQ.camMode = HQ.camMode === 'fpv' ? 'chase' : 'fpv';
    HQ.chase = null;
    hubRender();
  } else if (a === 'sticks') {
    HQ.sticks = !HQ.sticks;
    hubRender();
  } else if (a === 'full') {
    hqCommit(it);
    hubOpenItem(HQ.list, hqIdx());
  }
}
function hqExec(x) {
  const it = hqItem(),
    a = it && HQ.said[it.key];
  if (!a || !a.pick || a.pick === 'not a trick') return;
  a.exec = a.exec === x ? null : x;
  hubRender();
}
document.addEventListener('click', e => {
  const t = e.target;
  if (!t.closest) return;
  const g = t.closest('[data-hqgo]');
  if (g) {
    const it = hqItem();
    if (it) hqCommit(it);
    HQ.key = (HQ.list[+g.dataset.hqgo] || {}).key || HQ.key;
    HQ.msg = '';
    hubRender();
    return;
  }
  const p = t.closest('[data-hqpick]');
  if (p) {
    const it = hqItem(),
      was = it && (HQ.said[it.key] || {}).pick;
    hqPick(was === p.dataset.hqpick ? null : p.dataset.hqpick);
    return;
  }
  const x = t.closest('[data-hqexec]');
  if (x) {
    hqExec(x.dataset.hqexec);
    return;
  }
  const b = t.closest('[data-hq]');
  if (b) {
    hqDo(b.dataset.hq);
    return;
  }
  const bar = t.closest('#hqBar');
  if (bar && HQ.cur) {
    const R = bar.getBoundingClientRect();
    HQ.t = HQ.cur.a + Math.max(0, Math.min(1, (e.clientX - R.left) / R.width)) * (HQ.cur.b - HQ.cur.a);
  }
});
document.addEventListener('change', e => {
  const s = e.target.closest && e.target.closest('[data-hqfix]');
  if (s && s.value) hqPick(s.value);
});
addEventListener(
  'keydown',
  e => {
    if (mode !== 'menu' || !hqShown() || e.ctrlKey || e.metaKey || e.altKey || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)))
      return;
    const it = hqItem();
    if (!it) return;
    const A = hqAsk(it.q),
      c = e.code;
    let hit = true;
    if (c === 'KeyY') {
      const y = A.kind === 'call' ? A.call : A.names[0];
      if (y) hqPick(y);
    } else if (c === 'KeyN') {
      if (A.kind !== 'missed') hqPick('not a trick');
    } else if (c === 'ArrowRight' || c === 'Enter' || c === 'KeyK') hqGo(1);
    else if (c === 'ArrowLeft') hqGo(-1);
    else if (c === 'KeyR') hqDo('replay');
    else if (c === 'Space') hqDo('pause');
    else if (c === 'KeyS') hqDo('speed');
    else if (c === 'KeyC') hqDo('cam');
    else if (c === 'KeyV') hqDo('sticks');
    else if (c === 'KeyZ') {
      if (HUB.pending.length) hubUndo();
    } else if (/^Digit[1-4]$/.test(c)) hqExec(['CLEAN', 'SLOPPY', 'BUMP', 'CRASH'][+c.slice(5) - 1]);
    else hit = false;
    if (hit) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },
  true
);
window.__pw = window.__pw || {};
window.__pw.hq = HQ;
