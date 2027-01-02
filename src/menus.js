// Fly and the track editor share RaceGOW eligibility.
const RACEGOW_ON = true; // RaceGOW racing (src/racegow.js + src/raceedit.js), redesigned 2026-11-18
// pilots besides the owner who see RaceGOW, by pilot name (owner, 2026-12-03: MoPenguinz), like TRICK_TRAINERS
const RACEGOW_PILOTS = ['mopenguinz'];
// an owner-only map also shows for the pilots named in its `pilots` (bob, 2026-12-14: tcmore on TC Warehouse (real size))
const mapOk = m => ghMenus() || (m.pilots || []).includes((pilotName() || '').replace(/[\s._-]/g, '').toLowerCase());
const raceOk = () => location.hostname === 'racegow-flow.openprowhoopergame.pages.dev' || ghMenus() || RACEGOW_PILOTS.includes((pilotName() || '').trim().toLowerCase());
// physics feel sliders (Garage → Advanced): [tune key, name, what it does]
const FEEL = [
  ['weightFeel', 'Weight', 'Lighter accelerates and stops quicker and floats more; heavier carries more momentum and drops harder'],
  ['dragFeel', 'Air drag', 'More slows the whoop down sooner and it coasts less; less lets it carry speed'],
  ['washFeel', 'Prop wash', 'The shake and loss of thrust when you drop into your own air (0% = none)'],
  ['motorFeel', 'Motor response', 'How quickly the motors spin up and down: lower is laggier, like heavier props or a softer ESC'],
  ['sagFeel', 'Battery sag', 'How much the pack voltage drops under load and as it empties (0% = a perfect battery)'],
  ['groundFeel', 'Ground effect', 'The air cushion just above the floor (0% = none)']
];
// ============================================================ menus
// Maps: the choice is remembered and the page reloads into it. Trick Calibration and Judge the Bot name specific
// playground objects, so they stay on the playground.
function needPlayground(what) {
  if (MAP_ID === 'playground') return false;
  flash(`<b>${what.toUpperCase()} RUNS ON THE PLAYGROUND</b><small>press Map on the main menu to switch</small>`, 'warn');
  return true;
}
// The bulletin and timed-session results share the same preview. Hosted pictures can arrive after boot.
function menuMapLabels() {
  const src = MY_MAP?.thumb || window.PW_MAPTHUMBS?.[MAP_ID];
  if (src) $('#menuMapPic').style.backgroundImage = `url('${src}')`;
  else if ((menuMapLabels.tries = (menuMapLabels.tries || 0) + 1) < 20) setTimeout(menuMapLabels, 500);
}
setTimeout(menuMapLabels, 0);
function menuMaps() {
  return Object.values(S.MAPS).filter(m => !m.hidden || m.id === MAP_ID || (m.owner && mapOk(m)));
}
function openMaps() {
  const library = mode === 'menu';
  $('#mapScreen').classList.toggle('libraryOnly', library);
  $('#mapScreen h2').textContent = library ? 'Map library' : 'Maps';
  show('#mapScreen');
  if (library) {
    $('#mapList').replaceChildren();
    if (MAPS_UI.tab === 'official') MAPS_UI.tab = 'mine';
    $('#mapsEdBtn').title = 'Edit the loaded map · ' + world.title;
    $('#mapsEdBtn').textContent = 'Edit ' + world.title;
    mapsRender();
    return;
  }
  MAPS_UI.tab = 'official';
  $('#mapsEdBtn').textContent = 'Map Editor';
  $('#mapsEdBtn').title = 'Edit the loaded map';
  if (mode === 'fly') {
    mode = 'paused';
  }
  // the official maps; each lists its community maps: the pilot's own (named copies, Map Editor) and the ones other pilots
  // shared (relay GET /maps?base=, by pilot name; other people's text: always esc)
  const thumbs = window.PW_MAPTHUMBS || {},
    maps = menuMaps(),
    onOfficial = !MY_MAP && !COMM_MAP;
  mapCar.n = maps.length;
  mapCar.i = Math.max(
    0,
    maps.findIndex(m => m.id === MAP_ID)
  );
  $('#mapList').innerHTML =
    `<div class="mapCar"><button class="mapArrow" data-mapnav="-1" aria-label="previous map">‹</button><div class="mapViewport"><div class="mapTrack">${maps
      .map((m, k) => {
        const here = m.id === MAP_ID,
          cur = here && onOfficial;
        return `<div class="mapSlide ${here ? 'cur' : ''}" data-mapk="${k}">
      <div class="mapThumb ${thumbs[m.id] ? '' : 'none'}" ${thumbs[m.id] ? `style="background-image:url('${thumbs[m.id]}')"` : ''}>${thumbs[m.id] ? '' : `<span>${esc(m.title)}</span>`}${here ? '<em>you are here</em>' : ''}</div>
      <div class="mapInfo"><b>${esc(m.title)}</b><small>${esc(m.blurb || '')}</small>${here && world.survey ? `<small class="mapStats">${world.survey.overUnders} over/unders · ${world.survey.gaps} gaps · ${world.survey.poles} poles · ${world.survey.walls} walls</small>` : ''}</div>
      <div class="mapGo">${cur ? '<span class="note">you are flying here</span>' : `<button data-mapid="${m.id}" class="primary">Fly here</button>`}</div>
</div>`;
      })
      .join('')}</div></div><button class="mapArrow" data-mapnav="1" aria-label="next map">›</button></div>
    <div class="mapDots">${maps.map((m, k) => `<button data-mapdot="${k}" title="${esc(m.title)}" aria-label="${esc(m.title)}"></button>`).join('')}</div>`;
  // community maps are no longer listed here (owner, 2026-11-19); commMapsHtml / commMapsLoad stay for later
  mapCarGo(mapCar.i);
  mapsRender();
}
// ---- community maps per official map: the pilot's own first ("by you"), then other pilots' (newest of each)
const COMM = { lists: {}, at: {} };
function commMapsHtml(base) {
  const mine = MY_MAPS.filter(m => m.base === base),
    L = COMM.lists[base],
    others = (Array.isArray(L) ? L : []).filter(x => x.pilot !== telPilot());
  const row = (title, by, btn, cur, extra = '') =>
    `<li class="${cur ? 'cur' : ''}"><b>${esc(title)}</b> <small>by ${esc(by)}</small>${cur ? '<span class="note">flying</span>' : btn}${extra}</li>`;
  const rows = [
    ...mine.map(my =>
      row(
        my.name,
        'you',
        `<button data-mymap="${esc(my.id)}">Fly</button>`,
        MY_MAP && MY_MAP.id === my.id,
        `<button data-mymapdel="${esc(my.id)}" class="ghost" title="Delete your map">✕</button>`
      )
    ),
    ...others.map(x =>
      row(x.name, x.by, `<button data-commfly="${esc(x.id)}" data-commb="${esc(base)}">Fly</button>`, COMM_MAP && COMM_MAP.id === x.id)
    )
  ];
  const state =
    L === 'loading'
      ? '<span class="note">looking for community maps…</span>'
      : L === 'off'
        ? '<span class="note">community maps need the online game</span>'
        : L === 'err'
          ? '<span class="note">could not reach the community list</span>'
          : '';
  return `<h5>Community maps</h5>${rows.length ? `<ul>${rows.join('')}</ul>` : `<span class="note">${L === 'loading' ? '' : 'None yet. Make one in the Map Editor and share it.'}</span>`}${state}`;
}
async function commMapsLoad(base) {
  const el = () => document.querySelector(`#mapList [data-commbase="${base}"]`);
  if (!lbBase()) {
    COMM.lists[base] = 'off';
    if (el()) el().innerHTML = commMapsHtml(base);
    return;
  }
  if (Array.isArray(COMM.lists[base]) && Date.now() - (COMM.at[base] || 0) < 60000) return;
  if (!Array.isArray(COMM.lists[base])) {
    COMM.lists[base] = 'loading';
    if (el()) el().innerHTML = commMapsHtml(base);
  }
  try {
    const r = await fetch(`${lbBase()}/maps?base=${encodeURIComponent(base)}`, { cache: 'no-store' }); // a minute-old browser copy hid a map just shared
    if (!r.ok) throw 0;
    const j = await r.json();
    COMM.lists[base] = (Array.isArray(j.maps) ? j.maps : [])
      .filter(
        x =>
          x && typeof x.id === 'string' && /^[A-Za-z0-9_.-]{10,200}$/.test(x.id) && typeof x.name === 'string' && typeof x.by === 'string'
      )
      .slice(0, 100)
      .map(x => ({ id: x.id, name: x.name.slice(0, 40), by: x.by.slice(0, 24), pilot: String(x.pilot || ''), at: +x.at || 0 }));
    COMM.at[base] = Date.now();
  } catch {
    if (!Array.isArray(COMM.lists[base])) COMM.lists[base] = 'err';
  }
  if (el()) el().innerHTML = commMapsHtml(base);
}
async function commFly(base, id) {
  // download another pilot's map (cleaned like a layout file), then load it
  if (!S.MAPS[base] || !lbBase()) return;
  flash('<b>LOADING THE MAP…</b>');
  try {
    const r = await fetch(`${lbBase()}/map?base=${encodeURIComponent(base)}&id=${encodeURIComponent(id)}`);
    if (!r.ok) throw 0;
    const j = await r.json();
    if (!j || j.base !== base) throw 0;
    const all = store.get('commMaps', {}) || {},
      keys = Object.keys(all);
    if (keys.length > 30) for (const k of keys.slice(0, keys.length - 30)) delete all[k];
    all[id] = {
      id,
      name: String(j.name || 'Community map').slice(0, 40),
      by: String(j.by || '?').slice(0, 24),
      base,
      E: meClean(j),
      at: j.at || null
    };
    store.set('commMaps', all);
    store.set('map', base);
    store.set('myMap', null);
    store.set('commMap', id);
    mapGoLoad(all[id].name);
  } catch {
    flash('<b>COULD NOT LOAD THAT MAP</b><small>try again in a moment</small>', 'warn');
  }
}
// the carousel: one map in the middle; arrows, dots, a click on a faded neighbour, the arrow keys, a swipe
const mapCar = { i: 0 };
function mapCarGo(k) {
  const n = mapCar.n || Object.keys(S.MAPS).length,
    tr = $('#mapList .mapTrack');
  if (!tr) return;
  mapCar.i = (k + n) % n;
  tr.style.transform = `translateX(${-mapCar.i * 100}%)`;
  for (const el of document.querySelectorAll('#mapList .mapSlide')) el.classList.toggle('on', +el.dataset.mapk === mapCar.i);
  for (const el of document.querySelectorAll('#mapList [data-mapdot]')) el.classList.toggle('on', +el.dataset.mapdot === mapCar.i);
}
document.addEventListener('click', e => {
  if (!e.target.closest('#mapList')) return;
  const a = e.target.closest('[data-mapnav]'),
    d = e.target.closest('[data-mapdot]');
  if (a) mapCarGo(mapCar.i + +a.dataset.mapnav);
  else if (d) mapCarGo(+d.dataset.mapdot);
});
document.addEventListener('keydown', e => {
  if ($('#mapScreen').classList.contains('hide') || document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape' && !e.defaultPrevented && !e.target.closest('input,textarea,select,[contenteditable]')) {
    e.preventDefault();
    $('#mapScreen [data-act=back]').click();
    return;
  }
  if ($('#mapList').classList.contains('hide') || e.target.closest('button,input,textarea,select')) return;
  if (e.key === 'ArrowLeft') {
    mapCarGo(mapCar.i - 1);
    e.preventDefault();
  }
  if (e.key === 'ArrowRight') {
    mapCarGo(mapCar.i + 1);
    e.preventDefault();
  }
  if (e.key === 'Enter') {
    const b = $('#mapList .mapSlide.on [data-mapid]');
    if (b) {
      b.click();
      e.preventDefault();
    }
  }
});
{
  let x0 = null;
  document.addEventListener('pointerdown', e => {
    x0 = e.target.closest('#mapList .mapViewport') ? e.clientX : null;
  });
  document.addEventListener('pointerup', e => {
    if (x0 === null) return;
    const dx = e.clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) mapCarGo(mapCar.i + (dx < 0 ? 1 : -1));
  });
}
// Called only after committing to a different map or leaving a test flight.
// Capture can be disabled, and a reload can happen before a pending call arrives.
function captureMapExit(reason = 'map') {
  if (detector.immelPreview && !recap.guest && !race.on && !session?.finished && (mode === 'paused' || mode === 'fly')) {
    let settled;
    const ready = new Promise(resolve => { settled = resolve; });
    if (deferScoreExit(settled)) {
      return { afterScore: done => ready.then(() => done(captureMapExit(reason))) };
    }
    finishImmelExit();
    mtLogRun('free');
  }
  return telCapture(reason);
}
function mapGoLoad(next) {
  procFlight(captureMapExit(), () => {
    $('#loading').textContent = 'Loading ' + next + '…';
    show('#loading');
    setTimeout(() => location.reload(), 350);
  });
}
document.addEventListener('click', e => {
  const y = e.target.closest('[data-mymap]'),
    dl = e.target.closest('[data-mymapdel]');
  const cf = e.target.closest('[data-commfly]');
  if (cf) {
    commFly(cf.dataset.commb, cf.dataset.commfly);
    return;
  }
  if (y) {
    const my = MY_MAPS.find(m => m.id === y.dataset.mymap);
    if (!my) return;
    store.set('map', my.base);
    store.set('myMap', my.id);
    store.set('commMap', null);
    mapGoLoad(my.name);
    return;
  }
  if (dl) {
    const i = MY_MAPS.findIndex(m => m.id === dl.dataset.mymapdel);
    if (i < 0 || !confirm(`Delete your map "${MY_MAPS[i].name}"? This can't be undone.`)) return;
    const was = MY_MAPS[i];
    MY_MAPS.splice(i, 1);
    store.set('myMaps', MY_MAPS);
    if (MY_MAP === was) {
      store.set('myMap', null);
      mapGoLoad(S.MAPS[MAP_ID].title);
    } else openMaps();
    return;
  }
});
document.addEventListener('click', e => {
  const b = e.target.closest('[data-mapid]');
  if (!b || !S.MAPS[b.dataset.mapid]) return;
  loadOfficialMap(b.dataset.mapid);
});
function loadOfficialMap(next) {
  store.set('map', next);
  store.set('myMap', null);
  store.set('commMap', null);
  mapGoLoad(S.MAPS[next].title);
}

let menuView = null;
function show(id) {
  if (id === '#mainMenu' && mode === 'menu') flightLab?.stop();
  SC.controls = id === '#controls';
  if (!SC.controls) stickCancel();
  if (id !== '#garage' && activeBench && !$('#garage').classList.contains('hide')) activeBench.release();
  menuView = id === '#mainMenu' && !MY_MAP && !COMM_MAP ? DESK_VIEWS[MAP_ID] : null;
  cancelRetry();
  if (id === '#pause') {
    $('#retrySession').classList.toggle('hide', !canRetry());
    $('#pauseBoard').classList.toggle('hide', race.on || train.on || coach.on || warm.on || ME.testing);
  }
  for (const el of document.querySelectorAll('.screen')) el.classList.add('hide');
  if (id) $(id).classList.remove('hide');
  if (id === '#mainMenu' || id === '#pause') {
    try {
      quickLabels();
    } catch {
      /* not ready at start-up */
    }
    try {
      kwadMenus();
      mtPauseRender();
    } catch {
      /* not ready at start-up */
    }
  }
  if (id === '#mainMenu')
    try {
      homeRefresh();
    } catch {
      /* not ready at start-up */
    }
  if (id === '#mainMenu') {
    try {
      hubBadge();
    } catch {
      /* not ready at start-up */
    }
  }
  if (id === '#mainMenu') ownerMenus();
  pauseDashboard.screen(id);
  flightDeck?.sync();
} // Judge the community, Tools & labs and RaceGOW: the project owner's for now
// owner-only buttons (owner, 2026-11-18): shown only when the pilot name is heyheykoolaid
function ownerMenus() {
  const own = ghMenus();
  {
    const j = $('#judgeBtn');
    if (j) j.classList.add('hide');
  }
  /* Judge the community and the Flight desk are retired from the menus (owner, 2026-11-28): the Review Hub's Community / All flights / Review queue open the same things */ {
    const b = $('#mainMenu [data-act="tools"]');
    if (b) b.classList.toggle('hide', !own);
    const r = $('#mainMenu [data-act="race"]');
    if (r) r.classList.toggle('hide', !raceOk());
    // Flight School is available to all pilots.
    document.getElementById('fsTrainBtn')?.classList.remove('hide');
  }
}
// a shared flight is packed and sent BEFORE the next one starts (no stutter in the air)
function startFly(withSession) {
  if (deferScoreExit(() => startFly(withSession))) return;
  finishImmelExit();
  const job = telCapture('restart');
  if (job) procFlight(job, () => startFlyGo(withSession));
  else startFlyGo(withSession);
}
function startFlyGo(withSession, restarting = false) {
  flightHUD.reset();
  if (!restarting) mtLogRun('free'); // the flight that ends here goes into My tricks' run log (a 2:00 Session already did at its end)
  cancelRetry();
  if (withSession) {
    invT.stop();
    armReady = false;
    combo.chain = null;
    combo.lastT = 0;
    invEntry = -1;
    lateTrick = null;
    bumpWait = null;
    crashLock = false;
    kb.thr = tune.flightMode === '3d' ? 0.5 : 0;
    detQ.length = 0;
    $('#comboBank').classList.remove('show');
    $('#combo').classList.add('hide');
  }
  combo.names = [];
  combo.pts = 0;
  combo.active = false;
  lapEntry = -1;
  lapGone = 0;
  if (!$('#judgeBox').classList.contains('hide')) stopJudge(); // however Judge the Bot was left, its panel, trail and big model go
  initAudio();
  if (actx && actx.state === 'suspended') actx.resume();
  if (race.on || activeWorld !== world) raceOff();
  score = newScore();
  pauseDashboard.reset();
  sess3d = tune.flightMode === '3d';
  kwadShow();
  resetFlightDetector();
  meFlyBegin(); // a test flight from the Map Editor, or not (mediag.js)
  drone.reset(meFlyStart());
  flightTime = 0;
  updateBreakdown();
  session = withSession ? { timeLeft: 120, started: false } : null;
  hubKeepRun();
  recapReset();
  if (warm.on) stopWarmup();
  if (coach.on) coachClock();
  mode = 'fly';
  show(null);
  $('#hud').classList.remove('hide');
  camMode = 'fpv';
  resize();
  flash(
    withSession
      ? `<b>2:00 SESSION</b><small>timer starts when you ${autoArmOn() ? 'take off' : 'arm'}</small>`
      : `<b>${flightLab?.active?.name || 'FREE FLY'}</b><small>${autoArmOn() ? 'throttle up to take off' : 'Space / arm switch to arm'}</small>`
  );
}
function exitToMenu() {
  if (deferScoreExit(exitToMenu)) return;
  finishImmelExit();
  flightLab?.stop();
  if (mode === 'fly' || mode === 'paused') mtLogRun('free');
  procFlight(telCapture('menu'), () => setTimeout(pilotWarmAsk, 0)); // once the menu is up
  if (race.on || activeWorld !== world) raceOff();
  if (mode === 'editor') editorClose();
  if (warm.on) stopWarmup();
  if (mode === 'recap') {
    recapSave();
    recap.play = null;
    $('#recapUI').classList.add('hide');
    document.body.classList.remove('bbr');
    drone.reset(world.spawn);
  }
  if (mode === 'bbreplay') {
    $('#bbrUI').classList.add('hide');
    document.body.classList.remove('bbr');
    br.playing = false;
    drone.reset(world.spawn);
  }
  if (mode === 'review') $('#rvVideo').pause();
  if (mode === 'judge') stopJudge();
  ghostOff();
  train.on = false;
  renderTrain();
  hatLab.settle();
  mode = 'menu';
  drone.armed = false;
  $('#hud').classList.add('hide');
  show('#mainMenu');
}
function pause() {
  if (garageTestPage) return garageEndTest();
  if (lessonStudio.trick()) return lessonStudio.pause();
  mode = 'paused';
  pauseDashboard.reset();
  show('#pause');
}
function resume() {
  if (scoreExit) return;
  mode = 'fly';
  show(null);
  $('#hud').classList.remove('hide');
  lastT = performance.now();
}
function endSession() {
  if (!session || session.finished) return;
  if (deferScoreExit(endSession)) return;
  finishImmelBoundary();
  hatLab.settle();
  session.finished = true;
  cancelRetry();
  const previous = homeBestOn(MAP_ID);
  mtLogRun('session');
  mode = 'paused';
  drone.armed = false;
  const r = score;
  const best = store.get('best', 0);
  if (r.total > best) store.set('best', r.total);
  $('#results').innerHTML = `${sessionCard(r, previous)}<div id="finishSheet" class="panel" hidden><h2>Run details</h2>
    <p>Trick score ${r.trickScore.toLocaleString()} × switch ${r.switchMult()} + K.W.A.D. ${r.kwadBonus}${Object.keys(r.kwad).length ? ' (' + ['K', 'W', 'A', 'D'].filter(L => r.kwad[L]).join(' ') + ')' : ''}${r.chainBonus ? ` + ${r.chains.map(c => c.title + ' ×' + c.n).join(', ')} ${r.chainBonus.toLocaleString()}` : ''}${r.gapBonus ? ` + ${r.gapN} gap${r.gapN > 1 ? 's' : ''} ${r.gapBonus.toLocaleString()}` : ''}${r.invBonus ? ` + INVERTED ${r.invN}s ${r.invBonus.toLocaleString()} (longest ${r.invBest}s)` : ''}</p>
    <p>Biggest trick: <b>${r.biggest ? r.biggest.name + ' (' + r.biggest.net + ')' : '—'}</b> · Max streak ×${r.maxStreak.toFixed(2)} · Obstacles ${r.uniqueObs.size}</p>
    <p>Overall personal best: <b>${Math.max(best, r.total).toLocaleString()}</b></p>
    <ol>${r.log
      .filter(x => x.net || x.exec === 'CRASH')
      .map(finishSheetRow)
      .join('')}</ol>
    <div id="lbBox"></div></div>`;
  $('#hud').classList.add('hide');
  show('#resultsScreen');
  setupSessionCard();
  quickLabels();
  lbSessionOver(r);
  procFlight(telCapture('session-over'), () => {
    if (score === r) sessionTally(r.total);
  });
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const a = b.dataset.act;
  if ((a === 'session' || a === 'free') && b.closest('#mainMenu') && deskPreview !== null) {
    deskLaunch(deskPreview, a);
    return;
  }
  if (a === 'free' || a === 'session') {
    train.on = false;
    renderTrain();
    if (typeof ask !== 'undefined') {
      ask.pending = [];
    }
  }
  if ((a === 'free' || a === 'session') && mode === 'judge') stopJudge();
  if ((a === 'free' || a === 'session' || a === 'menu' || a === 'train') && coach.on) coachStop();
  if ((a === 'free' || a === 'session' || a === 'menu') && world.id === 'training') {
    if (mode === 'recap') recapSave();
    coachLeave(false);
    return;
  } // the Training Room is only for Train: anything else goes home
  if (a === 'free') startFly(false);
  if (a === 'session') startFly(true);
  if (a === 'bulletin' || a === 'settings' || a === 'training' || a === 'settingsBack' || a === 'menu') {
    const sub = a === 'bulletin' ? '#menuBulletin' : a === 'settings' ? '#menuSettings' : a === 'training' ? '#menuTraining' : null;
    $('#desk').classList.toggle('hide', !!sub);
    for (const id of ['#menuSettings', '#menuTraining', '#menuBulletin']) $(id).classList.toggle('hide', id !== sub);
    if (sub === '#menuBulletin') openUpdates();
    if (sub) {
      ownerMenus();
      $(sub).scrollTop = 0;
      $(sub).querySelector('button').focus();
    }
  }
  if (a === 'garage') openGarage();
  if (a === 'controls') openControls(!!b.closest('#optionsScreen'));
  if (a === 'tricks') openTricks();
  if (a === 'rules') show('#rulesScreen');
  if (a === 'school') lessonStudio.open();
  if (a === 'retrySession') restartSession();
  if (a === 'resume') resume();
  if (a === 'menu') exitToMenu();
  if (a === 'back' && b.closest('#controls') && controlsFromSettings) {
    controlsFromSettings = false;
    clearInterval(ctlTimer);
    openOptions();
    return;
  }
  if (a === 'back' && b.closest('#controls') && garageControlsReturn) {
    const page = garageControlsReturn;
    garageControlsReturn = null;
    clearInterval(ctlTimer);
    openGarage(page);
    return;
  }
  if (a === 'back' && b.closest('#controls') && lessonStudio.controlsBack()) return;
  if (a === 'back' && pilotRoom.returnFrom(b)) return;
  if (a === 'back') {
    show(mode === 'menu' ? '#mainMenu' : '#pause');
  }
  if (a === 'blackbox') show('#bbScreen');
  if (a === 'judge') {
    if (needPlayground('Judge the Bot')) return;
    startJudge();
  }
  if (a === 'map') openMaps();
  if (a === 'tools' && ghMenus()) {
    show('#toolsScreen');
    $('#deskBtn').classList.add('hide');
  }
  if (a === 'race' && RACEGOW_ON && raceOk()) openRaceMenu();
});

// ---------------- garage
function opt(obj, sel) {
  return Object.entries(obj)
    .map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v.name}</option>`)
    .join('');
}

function applyParts() {
  Object.assign(spec, S.fitParts(spec));
  garCompare(); // the Garage's "what that changed" line (garage.js), from the stats before the rebuild
  params = S.buildDrone(spec);
  drone.setParams(params, tune);
  drone.reset(activeWorld.spawn);
  buildDroneMesh();
  store.set('spec', spec);
  renderGarage();
}
// Earlier builds and rate profiles remain loadable. New saves go to My setups.
const myBuilds = () => {
  const a = store.get('builds', []);
  return Array.isArray(a)
    ? a.filter(
        b =>
          b &&
          typeof b.name === 'string' &&
          b.spec &&
          S.PARTS.frames[b.spec.frame] &&
          S.PARTS.motors[b.spec.motor] &&
          S.PARTS.props[b.spec.prop] &&
          S.PARTS.batteries[b.spec.battery] &&
          S.PARTS.electronics[b.spec.electronics]
      )
    : [];
};
document.addEventListener('click', e => {
  // a typical ExpressLRS 250 Hz link: packets 250 times a second, about 12 ms from stick to flight controller, Betaflight's stock auto smoothing
  if (e.target.id === 'gLinkReal') {
    Object.assign(tune, { rcLinkHz: 250, rcDelayMs: 12, rcSmooth: 'auto', rcSmoothFactor: 30 });
    saveTune();
    renderGarage();
  }
  if (e.target.id === 'gLinkIdeal') {
    Object.assign(tune, { rcLinkHz: 0, rcDelayMs: 0, rcSmooth: 'sim', rcSmoothFactor: 30 });
    saveTune();
    renderGarage();
  }
  if (e.target.id === 'gLookReset') {
    delete spec.look;
    store.set('spec', spec);
    buildDroneMesh();
    renderGarage();
  }
});
// the Garage's own little view of the whoop (a second, tiny renderer): what you build is what you see
const gPrev = { r: null, scene: null, cam: null, model: null, yaw: 0.6, pitch: 0.5, drag: null, raf: 0 };
function garagePreviewRefresh() {
  const box = $('#gPreviewBox');
  if (!box || $('#garage').classList.contains('bench') || $('#garage').classList.contains('hide')) return;
  if (!gPrev.cv) {
    gPrev.cv = document.createElement('canvas');
    gPrev.cv.id = 'gPreview';
    gPrev.cv.width = 640;
    gPrev.cv.height = 440;
    gPrev.cv.title = 'Your whoop as built: drag to turn it, wheel to zoom';
  }
  const cv = gPrev.cv;
  if (cv.parentElement !== box) box.appendChild(cv); // one canvas, one WebGL context, re-homed after every Garage redraw
  try {
    if (!gPrev.scene) {
      gPrev.scene = new THREE.Scene();
      gPrev.cam = new THREE.PerspectiveCamera(32, 640 / 440, 0.005, 5);
      gPrev.scene.add(new THREE.HemisphereLight(0xffffff, 0x30343c, 1.15));
      const d = new THREE.DirectionalLight(0xffffff, 1.5);
      d.position.set(0.3, 0.6, 0.4);
      gPrev.scene.add(d);
      const d2 = new THREE.DirectionalLight(0x88aaff, 0.6);
      d2.position.set(-0.4, 0.1, -0.5);
      gPrev.scene.add(d2);
    }
    if (!gPrev.r) {
      gPrev.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
      gPrev.r.setPixelRatio(Math.min(2, devicePixelRatio || 1));
      gPrev.r.setSize(640, 440, false);
    }
    if (gPrev.model) gPrev.scene.remove(gPrev.model);
    gPrev.model = makeWhoopMesh(params, spec, tune).g;
    gPrev.scene.add(gPrev.model);
    cancelAnimationFrame(gPrev.raf);
    const tick = () => {
      if (!gPrev.r || $('#garage').classList.contains('bench') || $('#garage').classList.contains('hide') || !document.body.contains(cv)) return;
      if (!gPrev.drag) gPrev.yaw += 0.006;
      const R = (params.arm + params.rDuct) * 4.6 * (gPrev.zoom || 1),
        cp = Math.cos(gPrev.pitch);
      gPrev.cam.position.set(Math.sin(gPrev.yaw) * cp * R, Math.sin(gPrev.pitch) * R, Math.cos(gPrev.yaw) * cp * R);
      gPrev.cam.lookAt(0, 0.002, 0);
      gPrev.r.render(gPrev.scene, gPrev.cam);
      gPrev.raf = requestAnimationFrame(tick);
    };
    tick();
  } catch (err) {
    cv.style.display = 'none';
  } // no second WebGL context to spare: the Garage works without the picture
}
addEventListener('pointerdown', e => {
  if (e.target.id === 'gPreview') {
    gPrev.drag = { x: e.clientX, y: e.clientY, yaw: gPrev.yaw, pitch: gPrev.pitch };
    e.preventDefault();
  }
});
addEventListener('pointermove', e => {
  const d = gPrev.drag;
  if (!d) return;
  gPrev.yaw = d.yaw - (e.clientX - d.x) * 0.01;
  gPrev.pitch = Math.max(-1.3, Math.min(1.4, d.pitch + (e.clientY - d.y) * 0.01));
});
addEventListener('pointerup', () => {
  gPrev.drag = null;
});
addEventListener(
  'wheel',
  e => {
    if (e.target.id !== 'gPreview') return;
    gPrev.zoom = Math.max(0.45, Math.min(1.8, (gPrev.zoom || 1) * (e.deltaY > 0 ? 1.1 : 0.9)));
    e.preventDefault();
  },
  { passive: false }
);
window.__pwGarage = gPrev;
// The credits on the main menu: one line that scrolls (owner, 2026-11-18: room to grow). The text is doubled so the loop
// has no seam, and the speed stays the same however long the credits get (about 40 px a second).
function creditsTicker() {
  const tr = $('#menuThanks .tkTrack');
  if (!tr || tr.dataset.on) return;
  const it = tr.querySelector('.tkItem');
  if (!it) return;
  tr.dataset.on = '1';
  tr.appendChild(it.cloneNode(true)).setAttribute('aria-hidden', 'true');
  const set = () => {
    const w = it.getBoundingClientRect().width;
    if (w > 0) tr.style.setProperty('--tkDur', Math.max(15, w / 40).toFixed(1) + 's');
  };
  set();
  addEventListener('resize', set);
  setTimeout(set, 1500);
}
creditsTicker();
// Dated entries are bundled with the game so standalone pilots see the same history.
function updateEntries() {
  const { notice, items = [] } = window.PW_NEWS || {};
  return notice ? [{id:'notice:'+notice, type:'News', category:'Announcement', title:notice, lines:[]}, ...items] : items;
}
function hasUnreadUpdates() {
  const read = store.get('updatesRead', []);
  return updateEntries().some(item => !Array.isArray(read) || !read.includes(item.id));
}
function renderUpdates(filter) {
  const panel = $('#menuBulletin');
  for (const button of panel.querySelectorAll('[data-feed]'))
    button.setAttribute('aria-pressed', button.dataset.feed === filter);
  const entries = updateEntries().filter(item => filter === 'All' || item.type === filter);
  $('#updatesFeed').innerHTML = entries.map(item => {
    const date = item.date ? new Date(item.date+'T00:00:00Z').toLocaleDateString('en-CA',
      { timeZone:'UTC', day:'numeric', month:'short', year:'numeric' }) : 'Pinned';
    const body = item.lines.length > 1
      ? '<ul>'+item.lines.map(line => '<li>'+esc(line)+'</li>').join('')+'</ul>'
      : item.lines.length ? '<p>'+esc(item.lines[0])+'</p>' : '';
    return `<article class="${item.type === 'News' ? 'newsPost' : 'releasePost'}">
      <div class="postMeta"><b>${esc(item.type)}</b><span>${esc(date)}</span></div>
      <div><small>${esc(item.category)}</small><h3>${esc(item.title)}</h3>${body}</div></article>`;
  }).join('') || '<p>No updates yet.</p>';
  panel.scrollTop = 0;
}
function openUpdates() {
  renderUpdates('All');
  const read = store.get('updatesRead', []);
  const previous = Array.isArray(read) ? read.filter(id => typeof id === 'string' && !id.startsWith('notice:')) : [];
  store.set('updatesRead', [...new Set([...previous, ...updateEntries().map(item => item.id)])]);
  flightDeck.updateNewsBadge();
}
$('#menuBulletin').addEventListener('click', e => {
  const button = e.target.closest('[data-feed]');
  if (button) renderUpdates(button.dataset.feed);
});
// ============================================================ Advanced physics (the Garage's Tune and Feel tabs since 2026-12-07; drawn by garage.js)
// Everything that shapes how the whoop flies beyond the parts and the PIDs, in tabs, with sliders and button rows rather
// than drop-downs. The Betaflight tab uses Betaflight's own settings (src/sim.js FlightController; imported from a diff all
// or straight from a Blackbox log's header); untouched, every one of them is the sim as it always was (S.BF_SIM).
// [tune key, name, min, max, step, shown = value × this, unit, what it does, default]
const ADV_SL = {
  wobble: [
    [
      'shake',
      'Wobble',
      0,
      4,
      0.05,
      100,
      '%',
      "Air that is never still: the wobble a light whoop has in its own air. 0 = the old glassy-smooth sim; the default (70%) is the owner's own tuning; 225% matches a real 30000KV whoop's Blackbox logs",
      FEEL_DEF.shake
    ],
    [
      'shakeTau',
      'Wobble smoothness',
      0.03,
      0.4,
      0.01,
      1000,
      ' ms',
      'How slowly the wobble changes: longer is a lazy float, shorter a quick shudder',
      FEEL_DEF.shakeTau
    ],
    [
      'shakeMove',
      'Wobble on movement',
      0,
      1,
      0.1,
      100,
      '%',
      '100%: the wobble comes with turns and speed and a still hover stays calm; 0%: the same wobble all the time',
      FEEL_DEF.shakeMove
    ],
    [
      'loopDelayMs',
      'Motor / ESC delay',
      0,
      6,
      0.5,
      1,
      ' ms',
      'A real quad answers a few ms late (DShot, the ESC, the motor). More is softer but rings; the Feel Lab measured about 3 ms on a real whoop',
      FEEL_DEF.loopDelayMs
    ],
    [
      'camBuzz',
      'Camera buzz',
      0,
      2,
      0.1,
      100,
      '%',
      'A fine hum of motor vibration on the FPV picture only (it does not move the quad)',
      FEEL_DEF.camBuzz
    ]
  ],
  filters: [
    [
      'gyroLpfHz',
      'Gyro lowpass 1 (min)',
      0,
      500,
      5,
      1,
      ' Hz',
      'gyro_lpf1: lower is smoother and laggier. With a max above it, it is dynamic and opens with the throttle (0 = off)',
      180
    ],
    ['gyroLpfMaxHz', 'Gyro lowpass 1 dynamic max', 0, 1000, 10, 1, ' Hz', 'gyro_lpf1_dyn_max_hz (0 = static)', 0],
    ['gyroLpf2Hz', 'Gyro lowpass 2', 0, 1000, 10, 1, ' Hz', 'gyro_lpf2_static_hz (0 = off)', 0],
    [
      'dtermLpfHz',
      'D-term lowpass 1 (min)',
      0,
      300,
      5,
      1,
      ' Hz',
      'dterm_lpf1: the D-term amplifies every twitch, so it is filtered harder (0 = off)',
      90
    ],
    ['dtermLpfMaxHz', 'D-term lowpass 1 dynamic max', 0, 400, 5, 1, ' Hz', 'dterm_lpf1_dyn_max_hz (0 = static)', 0],
    ['dtermLpf2Hz', 'D-term lowpass 2', 0, 400, 5, 1, ' Hz', 'dterm_lpf2_static_hz (0 = off)', 0]
  ],
  extras: [
    [
      'simMaster',
      'Master multiplier',
      0.5,
      2,
      0.05,
      100,
      '%',
      'simplified_master_multiplier: all the PID gains together, on top of the table',
      1
    ],
    ['simPI', 'Tracking (P and I)', 0.5, 2, 0.05, 100, '%', 'simplified_pi_gain: how hard it holds the rate you ask for', 1],
    ['simD', 'Damping (D)', 0.3, 2, 0.05, 100, '%', 'simplified_d_gain: stops overshoot and bounce-back; too much feels dull and hot', 1],
    ['simFF', 'Stick response (FF)', 0, 2, 0.05, 100, '%', 'simplified_feedforward_gain: how sharply it reacts to stick movement', 1],
    ['tpaRate', 'TPA rate', 0, 100, 5, 1, '%', 'tpa_rate: how much the gains fade at full throttle (Betaflight 4.5: 65% on D)', 0],
    [
      'tpaBreakpoint',
      'TPA breakpoint',
      0,
      0.9,
      0.05,
      1000,
      '',
      'tpa_breakpoint: the throttle where TPA starts (shown as 1000-2000 like Betaflight; 1350 stock)',
      0.35,
      1000
    ],
    [
      'antiGravity',
      'Anti-gravity',
      0,
      250,
      5,
      1,
      '',
      'anti_gravity_gain: speeds up the I-term on quick throttle moves so the nose holds on punches and chops (80 stock)',
      0
    ],
    [
      'thrustLinear',
      'Thrust linear',
      0,
      150,
      5,
      1,
      '%',
      'thrust_linear: more authority low in the throttle, where whoop props push weakly (whoop tunes often use 20-40)',
      0
    ],
    ['throttleBoost', 'Throttle boost', 0, 100, 1, 1, '', 'throttle_boost: a short kick when the throttle moves quickly (5 stock)', 0],
    [
      'motorOutputLimit',
      'Motor output limit',
      20,
      100,
      5,
      1,
      '%',
      'motor_output_limit: caps the motors, like a smaller battery or a softer build',
      100
    ]
  ]
};
const advVal = d => {
  const v = tune[d[0]];
  return v == null || !isFinite(+v) ? d[8] : +v;
};
const advShow = d => {
  const v = advVal(d);
  if (d[0] === 'tpaBreakpoint') return Math.round(1000 + v * 1000);
  if (/Lpf.*Hz$/.test(d[0]) && !v) return 'off';
  return Math.round(v * d[5] * 10) / 10 + d[6];
};
const advSlider = d =>
  optRow(
    d[1],
    d[7],
    `<input type=range data-adv="${d[0]}" min=${d[2]} max=${d[3]} step=${d[4]} value="${advVal(d)}"><b class="gVal" id="advV-${d[0]}">${advShow(d)}</b>`
  );
const advSeg = (key, opts, cur, title = '') =>
  `<div class="advSeg" title="${title}">${opts.map(([v, l]) => `<button data-advset="${key}" data-v="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${l}</button>`).join('')}</div>`;
function advSummary() {
  const n = [];
  if (
    FEEL.some(([k]) => (tune[k] ?? 1) !== (k === 'weightFeel' ? WEIGHT_DEF : 1)) ||
    (tune.wallGrip ?? WALL_GRIP_DEF) !== WALL_GRIP_DEF ||
    (tune.wallPull ?? WALL_PULL_DEF) !== WALL_PULL_DEF ||
    (tune.ceilPull ?? CEIL_PULL_DEF) !== CEIL_PULL_DEF ||
    (tune.deadSpin ?? DEAD_SPIN_DEF) !== DEAD_SPIN_DEF ||
    (tune.drain ?? DRAIN_DEF) !== DRAIN_DEF ||
    (tune.propCt ?? PROP_FIT.ct) !== PROP_FIT.ct ||
    (tune.propCq ?? PROP_FIT.cq) !== PROP_FIT.cq ||
    tune.propFM != null ||
    !tune.inflow
  )
    n.push('feel');
  if (ADV_SL.wobble.some(d => advVal(d) !== d[8])) n.push('wobble');
  if (
    [...ADV_SL.filters, ...ADV_SL.extras].some(d => advVal(d) !== d[8]) ||
    ['gyroLpfType', 'dtermLpfType', 'gyroLpf2Type', 'dtermLpf2Type'].some(k => tune[k] && tune[k] !== 'PT1')
  )
    n.push('Betaflight');
  if (tune.rcLinkHz || tune.rcDelayMs || (tune.rcSmooth && tune.rcSmooth !== 'sim')) n.push('radio link');
  return n.length ? 'Changed: ' + n.join(', ') : 'Feel, wobble, Betaflight filters and PID extras, radio link';
}
document.addEventListener('click', e => {
  const t = e.target;
  if (!t || !t.closest) return;
  if (t.dataset.advset) {
    const k = t.dataset.advset,
      v = t.dataset.v;
    tune[k] = /^-?\d+(\.\d+)?$/.test(v) ? +v : v;
    saveTune();
    renderAdv();
  }
  if (t.dataset.advreset === 'feel') {
    for (const [k] of FEEL) tune[k] = 1;
    tune.weightFeel = WEIGHT_DEF;
    tune.wallGrip = WALL_GRIP_DEF;
    tune.deadSpin = DEAD_SPIN_DEF;
    tune.wallPull = WALL_PULL_DEF;
    tune.ceilPull = CEIL_PULL_DEF;
    tune.drain = DRAIN_DEF;
    tune.propCt = PROP_FIT.ct;
    tune.propCq = PROP_FIT.cq;
    delete tune.propFM;
    tune.inflow = 1;
    saveTune();
    renderAdv();
  }
  if (t.dataset.advfeel === 'logload') {
    Object.assign(tune, LOG_LOAD);
    saveTune();
    renderAdv();
  }
  if (t.dataset.advreset === 'wobble') {
    Object.assign(tune, FEEL_DEF);
    saveTune();
    renderAdv();
  }
  if (t.dataset.advpreset) {
    const p = t.dataset.advpreset;
    Object.assign(
      tune,
      p === 'bfstock'
        ? S.BF_STOCK
        : p === 'sim'
          ? S.BF_SIM
          : p === 'calm'
            ? FEEL3
            : p === 'fit30k'
              ? FEEL_FIT
              : { ...FEEL_FIT, loopDelayMs: 3 }
    );
    saveTune();
    renderAdv();
  }
});
document.addEventListener('input', e => {
  const t = e.target,
    k = t.dataset && t.dataset.adv;
  if (!k) return;
  const d =
    [...ADV_SL.wobble, ...ADV_SL.filters, ...ADV_SL.extras].find(x => x[0] === k) ||
    {
      gyroLpfExpo: [k, '', 0, 0, 0, 1, '', '', 5],
      dtermLpfExpo: [k, '', 0, 0, 0, 1, '', '', 5],
      rcDelayMs: [k, '', 0, 0, 0, 1, ' ms', '', 0],
      rcSmoothFactor: [k, '', 0, 0, 0, 1, '', '', 30]
    }[k];
  tune[k] = +t.value;
  if (k === 'propCq' || k === 'propCt') delete tune.propFM;
  const b = $('#advV-' + k);
  if (b && d) b.textContent = advShow(d);
});
document.addEventListener('change', e => {
  if (e.target && e.target.id === 'gShowFrame') setShowFrame(e.target.checked);
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.dataset && t.dataset.adv) saveTune();
  if (t.id === 'advBbl' && t.files && t.files[0]) {
    const msg = $('#advMsg');
    try {
      const buf = new Uint8Array(await t.files[0].arrayBuffer());
      let text;
      if (/\.txt$/i.test(t.files[0].name)) text = new TextDecoder().decode(buf);
      else {
        const logs = BBL.decode(buf);
        if (!logs.length) throw new Error('no logs in that file');
        text = Object.entries(logs[logs.length - 1].headers || {})
          .map(([k, v]) => 'H ' + k + ':' + v)
          .join('\n');
      }
      const r = S.importDiff(text, tune);
      Object.assign(tune, r.tune);
      saveTune();
      renderAdv();
      const m = $('#advMsg');
      if (m)
        m.textContent = r.found.length
          ? `Read ${r.found.length} Betaflight settings from ${t.files[0].name} (filters, extras, PIDs, idle).`
          : 'No Betaflight settings found in that file.';
    } catch (err) {
      if (msg) msg.textContent = 'Could not read that log: ' + err.message;
    }
  }
});
const rateProfiles = () => {
  const a = store.get('rateProfiles', []);
  return Array.isArray(a) ? a.filter(p => p && p.name && p.rates) : [];
};
// "Same rates on every axis" (Garage; `store 'rateLink'`): the axis just edited (roll when it is switched on) is copied to the others
const rateLinked = () => store.get('rateLink', false) === true;
function rateLinkFrom(ax) {
  for (const o of ['roll', 'pitch', 'yaw']) if (o !== ax) tune.rates[o] = JSON.parse(JSON.stringify(tune.rates[ax]));
}
function rateEdited() {
  if (tune.rateProfile) {
    const p = rateProfiles().find(x => x.name === tune.rateProfile);
    if (!p || p.ratesType !== tune.ratesType || JSON.stringify(p.rates) !== JSON.stringify(tune.rates)) {
      tune.rateProfile = '';
      const m = $('#gRPMsg');
      if (m) m.textContent = 'Rates changed. Save a setup to keep them.';
      const sel = $('#gRP');
      if (sel) sel.value = '';
    }
  }
}
function saveTune() {
  detector.camTilt = tune.camTilt;
  drone.setParams(params, tune);
  store.set('tune', tune);
  resize();
  buildDroneMesh();
}
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.feel;
  if (k) {
    const v = $('#gFeelV-' + k);
    if (v) v.textContent = e.target.value + '%';
  }
});
document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'gPreset' && t.value) {
    spec = { ...S.PRESETS[t.value], ...(spec.look ? { look: spec.look } : {}), ...(spec.canopy ? { canopy: spec.canopy } : {}), ...(spec.camera ? { camera: spec.camera } : {}) };
    applyParts();
  }
  if (t.id === 'gMyBuild' && t.value) {
    const b = myBuilds().find(x => x.name === t.value);
    if (b) {
      spec = JSON.parse(JSON.stringify(b.spec));
      applyParts();
    }
  }
  if (t.id === 'gCanopy' || t.id === 'gCamera') {
    const k = t.id === 'gCamera' ? 'camera' : 'canopy';
    if (t.value) spec[k] = t.value;
    else delete spec[k];
    applyParts();
  }
  if (t.id === 'gClear') {
    spec.look = { ...(spec.look || {}) };
    if (t.checked) spec.look.clear = true;
    else delete spec.look.clear;
    if (!Object.keys(spec.look).length) delete spec.look;
    store.set('spec', spec);
    buildDroneMesh();
    garagePreviewRefresh();
  }
  if (t.dataset.look) {
    spec.look = { ...(spec.look || {}), [t.dataset.look]: t.value };
    store.set('spec', spec);
    buildDroneMesh();
  }
  if (t.dataset.part) {
    spec[t.dataset.part] = t.value;
    Object.assign(spec, S.fitParts(spec));
    applyParts();
  }
  if (t.id === 'gRT') {
    tune.ratesType = t.value;
    rateEdited();
    saveTune();
    renderGarage();
  }
  if (t.id === 'gRateLink') {
    store.set('rateLink', t.checked);
    if (t.checked) rateLinkFrom('roll');
    rateEdited();
    saveTune();
    renderGarage();
  }
  if (t.dataset.r) {
    const [ax, k] = t.dataset.r.split('.');
    tune.rates[ax][k] = +t.value;
    if (rateLinked()) {
      // one set of rates for every axis (Metal Craft Fpv, 2026-12-07): the change goes to the other two and their boxes
      rateLinkFrom(ax);
      for (const o of ['roll', 'pitch', 'yaw']) {
        const el = document.querySelector(`[data-r="${o}.${k}"]`);
        if (el && el !== t) el.value = t.value;
      }
    }
    rateEdited();
    saveTune();
    drawRateCurve();
  }
  if (t.id === 'gRP' && t.value) {
    const d =
      t.value === '__default__'
        ? { name: '', ratesType: S.defaultTune().ratesType, rates: S.defaultTune().rates }
        : rateProfiles().find(p => p.name === t.value);
    if (d) {
      tune.ratesType = d.ratesType;
      tune.rates = JSON.parse(JSON.stringify(d.rates));
      if (rateLinked() && !['pitch', 'yaw'].every(o => JSON.stringify(tune.rates[o]) === JSON.stringify(tune.rates.roll)))
        store.set('rateLink', false); // a picked profile with different axes stays as saved
      tune.rateProfile = d.name;
      saveTune();
      renderGarage();
    }
  }
  if (t.dataset.pid) {
    const [ax, k] = t.dataset.pid.split('.');
    tune.pid[ax][k] = +t.value;
    saveTune();
  }
  if (t.dataset.t) {
    tune[t.dataset.t] = +t.value / (+t.dataset.scale || 1);
    saveTune();
  }
  if (t.id === 'gLinkHz') {
    tune.rcLinkHz = +t.value;
    saveTune();
  }
  if (t.dataset.feel) {
    tune[t.dataset.feel] = +t.value / 100;
    saveTune();
  }
  if (t.id === 'gRcSmooth') {
    tune.rcSmooth = t.value;
    saveTune();
    renderGarage();
  }
  if (t.dataset.tb) {
    tune[t.dataset.tb] = t.checked;
    saveTune();
  }
  if (t.dataset.t3d !== undefined) {
    if (t.checked) {
      if (tune.flightMode !== '3d') store.set('mode2d', tune.flightMode || 'acro');
      setFlightMode('3d');
    } else setFlightMode(store.get('mode2d', 'acro') === 'angle' ? 'angle' : 'acro');
    saveTune();
  }
  if (t.id === 'vol') {
    store.set('vol', +t.value);
    if (window._master) window._master.gain.value = +t.value;
  }
});
document.addEventListener('click', e => {
  if (e.target.id === 'gDiffBtn') {
    const r = S.importDiff($('#gDiff').value, tune);
    tune = Object.assign(tune, r.tune);
    saveTune();
    renderGarage();
    $('#gDiffMsg').textContent = r.found.length ? `Imported ${r.found.length} settings` : 'No Betaflight settings found';
  }
  if (e.target.id === 'gReset') {
    {
      const mode = tune.flightMode;
      tune = garTuneDefaults();
      if (mode) tune.flightMode = mode;
    }
    saveTune();
    renderGarage();
  } // the game's feel defaults too (the physics' own defaults have no wobble)
});

// ---------------- controls
let ctlTimer = null;
let controlsFromSettings = false;
function openControls(fromSettings = false) {
  controlsFromSettings = fromSettings === true;
  SC.W = SC.undo = null;
  show('#controls');
  renderControls();
  clearInterval(ctlTimer);
  ctlTimer = setInterval(liveControls, 50);
}
function deviceCard(d, kind) {
  if (!d)
    return `<div class="dev none"><b>No ${kind} detected</b><span>${
      kind === 'radio'
        ? 'Plug the radio in over USB and choose <i>USB Joystick (HID)</i> when it asks. In EdgeTX: SYS → Hardware / USB mode → Joystick. Then move a stick so the browser sees it.'
        : 'Connect a controller and press any button so the browser sees it.'
    }</span></div>`;
  return `<div class="dev"><b>${esc(d.name)}</b><span>${d.firmware ? esc(d.firmware) + ' · ' : ''}${d.vendor ? `USB ${esc(d.vendor)}:${esc(d.product)} · ` : ''}${d.axes} channels/axes · ${d.buttons} buttons</span></div>`;
}
function renderControls() {
  if (SC.W && !stickMatches(SC.W, readPad())) stickCancel();
  if (SC.W) {
    $('#cBody').innerHTML = stickBoxHtml();
    return;
  }
  const mode = inputCfg.mode,
    P = prof(),
    pads = allPads().map(describePad);
  const tabs = ['keyboard', 'radio', 'gamepad']
    .map(
      m =>
        `<button class="tab ${m === mode ? 'on' : ''}" data-mode="${m}">${m === 'radio' ? 'Radio' : m === 'gamepad' ? 'Gamepad' : 'Keyboard'}</button>`
    )
    .join('');
  let body = '';
  if (mode === 'keyboard') {
    body = `<p class="note">Keyboard is for a quick look around (checking a map or a track). A radio is the real thing.</p><label class="chk"><input type="checkbox" id="kbAssistOn" ${kbAssistOn() ? 'checked' : ''}> Keyboard flight assist <small>(on: self-levels and holds its height. W A S D are the left stick: W / S climb and sink, let go to hover, A / D turn. The arrows are the right stick: lean forward, back, left, right. Shift faster, Space arms and disarms. Off: raw acro, W / S move the throttle)</small></label>`;
  } else {
    const isR = mode === 'radio',
      cur = readPad(mode),
      d = describePad(cur);
    const n = Math.max(8, cur ? cur.axes.length : 8);
    const chOpt = sel =>
      Array.from(
        { length: n },
        (_, i) => `<option value="${i}" ${i === sel ? 'selected' : ''}>${isR ? 'CH' + (i + 1) : 'Axis ' + i}</option>`
      ).join('');
    const sameKind = pads.filter(p => p.kind === mode),
      other = pads.filter(p => p.kind !== mode);
    const devSel =
      pads.length > 1 || (pads.length && !sameKind.length)
        ? `<label>Device<select id="cDev">${[...sameKind, ...other].map(p => `<option value="${encodeURIComponent(p.id)}" ${cur && cur.id === p.id ? 'selected' : ''}>${esc(p.name)}${p.kind !== mode ? ' (' + p.kind + '?)' : ''}</option>`).join('')}</select></label>`
        : '';
    const swRow = (
      key,
      s
    ) => `<tr><td>${key}</td><td><select data-swt="${key}"><option value="axis" ${s.type === 'axis' ? 'selected' : ''}>${isR ? 'switch (channel)' : 'axis'}</option><option value="button" ${s.type === 'button' ? 'selected' : ''}>button</option></select>
      ${s.type === 'axis' ? `<select data-swi="${key}">${chOpt(s.i)}</select>` : `<input type=number min=0 max=31 data-swi="${key}" value="${s.i}">`}</td><td>${key === 'arm' && !isR ? `<label class="chk"><input type=checkbox data-swtog ${s.toggle ? 'checked' : ''}> toggle</label>` : ''}</td><td><div class="bar"><i id="lv_${key}"></i></div></td><td><button data-detect="${key}">Detect</button></td></tr>`;
    body = `${deviceCard(d, mode)}${devSel}${cur ? stickBoxHtml() : ''}
      ${isR ? `<p class="note">Defaults follow EdgeTX/OpenTX AETR order: CH1 roll · CH2 pitch · CH3 throttle · CH4 yaw · CH5 arm · CH6 reset. If a stick moves the wrong way, tick Invert.</p>` : `<p class="note">Mode 2 layout: left stick throttle/yaw, right stick pitch/roll. A = arm toggle, Y = respawn.</p>`}
      <table class="tt"><tr><th>Function</th><th>${isR ? 'Channel' : 'Axis'}</th><th>Invert</th><th>Live</th><th></th></tr>
      ${AX4.map(a => `<tr><td>${a}</td><td><select data-ax="${a}">${chOpt(P.axes[a].i)}</select></td><td><input type=checkbox data-inv="${a}" ${P.axes[a].inv ? 'checked' : ''}></td><td><div class="bar"><i id="lv_${a}"></i></div></td><td><button data-detect="${a}">Detect</button></td></tr>`).join('')}
      ${swRow('arm', P.arm)}${P.reset && P.reset.enabled === true ? swRow('reset', P.reset) : ''}
      <tr><td colspan="6"><label class="chk"><input type="checkbox" id="autoArmOn" ${autoArmOn() ? 'checked' : ''}> Take off without arming <small>(off by default: arm first, like a real quad. On: raising the throttle from rest arms it)</small></label></td></tr>
      <tr><td colspan="6">Stick view <select id="stickModeSel">${[1, 2, 3, 4].map(m => `<option value="${m}" ${stickMode() === m ? 'selected' : ''}>Mode ${m}${m === 2 ? ' (throttle left)' : m === 1 ? ' (throttle right)' : ''}</option>`).join('')}</select> <small>(how the on-screen sticks and Train's radio are drawn; it does not change which channel does what)</small></td></tr>
      <tr><td colspan="6"><label class="chk"><input type="checkbox" id="resetSwOn" ${P.reset && P.reset.enabled === true ? 'checked' : ''}> Use a switch to reset to the start <small>(off: only the <kbd>R</kbd> key resets, and disarming just stops the motors)</small></label></td></tr>
      </table>
      ${!isR ? `<label class="chk"><input type=checkbox id="cThrC" ${P.thrCentered ? 'checked' : ''}> Spring-centred throttle (stick up from centre = throttle)</label>` : ''}
      <div class="preflight" id="preflight"></div>
      <label>Stick deadband<input type=number step=0.005 min=0 max=0.2 id="cDb" value="${P.deadband}"></label>
      <button id="cCal">Calibrate: move all sticks to every corner, then click again</button>
      ${cur ? `<h3>${isR ? 'Channel monitor' : 'Raw axes'}</h3><div class="chmon">${cur.axes.map((_, i) => `<div><span>${isR ? 'CH' + (i + 1) : 'A' + i}</span><div class="bar"><i id="raw_${i}"></i></div></div>`).join('')}</div>` : ''}`;
  }
  const menuSticks = mode === 'radio' ? `<label class="chk fdStickOption"><input type="checkbox" id="menuSticks" ${store.get('menuSticks',false)?'checked':''}>
    <span>Radio navigation on Fly<small>Keep throttle low. Tap roll or pitch to move, then centre the sticks. Hold yaw right to select or yaw left to close Tools or All maps.</small></span></label>` : '';
  $('#cBody').innerHTML = `<div class="tabs">${tabs}</div>${menuSticks}${body}
    <div class="keys"><b>Keyboard</b> W/S throttle (assist: climb / sink, let go to hover) · A/D yaw · ↑↓ pitch · ←→ roll · Space arm / disarm · Shift faster · X cut · Space arm · T flip over · R respawn · 1 / 2 / 3 acro, angle, 3D mode · C chase cam · H show / hide the frame · V stick overlay · F flag the last call as wrong · Q flag a missed trick · Tab score breakdown · G trick debug · Esc pause</div>`;
}
let calib = null,
  detecting = null;
function liveControls() {
  if ($('#controls').classList.contains('hide')) {
    clearInterval(ctlTimer);
    return;
  }
  const P = prof();
  if (!P) return;
  const pad = readPad();
  stickLive(pad);
  if (!pad || SC.W) return;
  for (const a of AX4) {
    const el = $('#lv_' + a);
    if (el) el.style.left = ((axisVal(pad, P.axes[a]) + 1) / 2) * 100 + '%';
  }
  for (const k of ['arm', 'reset']) {
    const el = $('#lv_' + k);
    if (el) el.style.left = switchOn(pad, P[k]) ? '100%' : '0%';
  }
  const pf = $('#preflight');
  if (pf) {
    const tv = axisVal(pad, P.axes.thr),
      thr = P.thrCentered ? Math.max(0, tv) : (tv + 1) / 2,
      armOn = switchOn(pad, P.arm);
    const ok = thrArmOk(thr);
    pf.innerHTML = `<b>Pre-flight</b> Throttle <span class="${ok ? 'ok' : 'bad'}">${Math.round(thr * 100)}%</span> ${ok ? '✓ low enough to arm' : '✗ must be ≤ ' + Math.round(ARM_THR_MAX * 100) + '% to arm — lower it, or tick Invert / Calibrate if it reads high at the bottom'}
      · Arm ${P.arm.toggle ? 'button' : 'switch'} <span class="${armOn ? 'ok' : ''}">${armOn ? 'ON' : 'OFF'}</span>${!P.arm.toggle ? ' — flip it to check it moves the bar' : ''}`;
  }
  pad.axes.forEach((v, i) => {
    const el = $('#raw_' + i);
    if (el) el.style.left = ((v + 1) / 2) * 100 + '%';
  });
  if (calib)
    pad.axes.forEach((v, i) => {
      calib[i] = calib[i] || { min: v, max: v };
      calib[i].min = Math.min(calib[i].min, v);
      calib[i].max = Math.max(calib[i].max, v);
    });
  if (detecting) {
    if (!detecting.base) {
      detecting.base = [...pad.axes];
      detecting.bbase = pad.buttons.map(b => b.pressed);
      return;
    }
    let bi = -1,
      bd = 0.35;
    pad.axes.forEach((v, i) => {
      const dd = Math.abs(v - detecting.base[i]);
      if (dd > bd) {
        bd = dd;
        bi = i;
      }
    });
    const bt = pad.buttons.findIndex((b, i) => b.pressed && !detecting.bbase[i]);
    const k = detecting.key;
    if (k === 'arm' || k === 'reset') {
      if (bt >= 0) {
        P[k] = { type: 'button', i: bt, toggle: k === 'arm' && inputCfg.mode === 'gamepad' };
        detecting = null;
      } else if (bi >= 0) {
        P[k] = { type: 'axis', i: bi, th: detecting.base[bi] < pad.axes[bi] ? (detecting.base[bi] + pad.axes[bi]) / 2 : 0.5 };
        detecting = null;
      }
    } else if (bi >= 0) {
      P.axes[k].i = bi;
      detecting = null;
    }
    if (!detecting) {
      saveInput();
      renderControls();
    }
  }
}
document.addEventListener('click', e => {
  const t = e.target;
  if (t.dataset && t.dataset.mode) {
    inputCfg.mode = t.dataset.mode;
    saveInput();
    renderControls();
  }
  const d = t.dataset && t.dataset.detect;
  if (d) {
    detecting = { key: d };
    t.textContent = d === 'arm' ? 'Flip switch…' : 'Move it…';
  }
  if (t.id === 'cCal') {
    const P = prof();
    if (!calib) {
      calib = [];
      t.textContent = 'Calibrating… click when done';
    } else {
      for (const a of AX4) {
        const c = calib[P.axes[a].i];
        if (c && c.max - c.min > 0.5) {
          P.axes[a].min = c.min;
          P.axes[a].max = c.max;
        }
      }
      calib = null;
      saveInput();
      renderControls();
    }
  }
});
document.addEventListener('change', e => {
  const t = e.target,
    P = prof();
  if (!P || !$('#controls').contains(t)) return;
  if (t.id === 'cDev') {
    P.device = decodeURIComponent(t.value);
    renderControls();
  }
  if (t.dataset.ax) P.axes[t.dataset.ax].i = +t.value;
  if (t.dataset.inv) P.axes[t.dataset.inv].inv = t.checked;
  if (t.dataset.swt) {
    P[t.dataset.swt].type = t.value;
    delete P[t.dataset.swt].inv;
    delete P[t.dataset.swt].th;
    renderControls();
  }
  if (t.dataset.swi) {
    const sw = P[t.dataset.swi];
    sw.i = +t.value;
    delete sw.inv;
    delete sw.th;
  }
  if (t.dataset.swtog !== undefined && t.matches('[data-swtog]')) P.arm.toggle = t.checked;
  if (t.id === 'menuSticks') return flightDeck.setSticks(t.checked);
  if (t.id === 'autoArmOn') {
    store.set('autoArm', t.checked);
    return;
  }
  if (t.id === 'stickModeSel') {
    store.set('stickMode', +t.value);
    return;
  }
  if (t.id === 'kbAssistOn') {
    store.set('kbAssist', t.checked);
    return;
  }
  if (t.id === 'resetSwOn') {
    P.reset = P.reset || { type: 'axis', i: 5, th: 0.5 };
    P.reset.enabled = t.checked;
    saveInput();
    renderControls();
    return;
  }
  if (t.id === 'cThrC') P.thrCentered = t.checked;
  if (t.id === 'cDb') P.deadband = +t.value;
  saveInput();
});
addEventListener('gamepadconnected', e => {
  const d = describePad(e.gamepad);
  if (inputCfg.mode === 'keyboard') {
    inputCfg.mode = d.kind;
    saveInput();
  }
  if (!$('#controls').classList.contains('hide')) renderControls();
  else if (mode === 'fly')
    flash(
      `<b>${d.kind === 'radio' ? 'RADIO' : 'GAMEPAD'} CONNECTED</b><small>${esc(d.name)}${d.firmware ? ' · ' + esc(d.firmware) : ''}</small>`
    );
  else flashNote(`${d.kind === 'radio' ? 'Radio' : 'Gamepad'} connected: ${d.name}`); // flash() draws in the HUD, which the menus hide or cover
  updateMenuDevice();
});
addEventListener('gamepaddisconnected', () => {
  if (!$('#controls').classList.contains('hide')) renderControls();
  updateMenuDevice();
});
// the main menu's footer: what is really plugged in, not only the input that was chosen. A browser hides a radio that is plugged
// in until a stick moves, so until one has been seen the footer asks for that instead of saying it is not connected.
let padSeen = false;
function deskInputRender() {
  const el = $('#deskInput'),
    cur = describePad(readPad()),
    other = describePad(readPad('radio')) || describePad(readPad('gamepad')),
    word = k => k[0].toUpperCase() + k.slice(1);
  if (cur || other) padSeen = true;
  const t = cur
    ? word(inputCfg.mode) + ' connected'
    : other
      ? word(other.kind) + ' found'
      : word(inputCfg.mode) + (inputCfg.mode === 'keyboard' ? '' : padSeen ? ' not connected' : ': move a stick');
  if (el.textContent !== t + ' · Controls') el.textContent = t + ' · Controls';
  el.title = (cur || other || { name: '' }).name;
  const visible = $('#fdFoot [data-deck=controls] span');
  if (visible && visible.textContent !== t) visible.textContent = t;
}
function updateMenuDevice() {
  deskInputRender();
  const el = $('#menuDevice');
  if (!el) return;
  if (GPU_SOFT) {
    el.innerHTML = `<b style="color:#ff8b7d">Your browser is drawing the game without your graphics card</b> (hardware acceleration is off), so it will run slowly and work the CPU hard. Chrome / Edge: Settings → System → turn on "Use graphics acceleration when available", then relaunch. Firefox: Settings → General → Performance.`;
    return;
  }
  const d = describePad(readPad('radio')) || describePad(readPad('gamepad'));
  const h =
    inputCfg.mode === 'keyboard'
      ? d
        ? `${d.kind === 'radio' ? 'Radio' : 'Gamepad'} found: <b>${esc(d.name)}</b> — switch to it under Controls.`
        : 'Input: keyboard. Plug in your radio as a USB joystick for real acro.'
      : describePad(readPad())
        ? `Input: <b>${describePad(readPad()).name}</b> (${inputCfg.mode})`
        : `Input: ${inputCfg.mode} — not connected yet. Move a stick once it's plugged in.`;
  if (el.__h !== h) {
    el.__h = h;
    el.innerHTML = h;
  } // every 2 s: only when it changed, so a click on the menu is never cut in half
}

// ---------------- trick list
// "▶ watch" (the bot flies the trick for the pilot to judge) shows only for these pilots for now (owner, 2026-11-19)
const TRICK_WATCHERS = ['heyheykoolaid', 'rodfpv'];
// Train a trick is still being worked on: only these pilots see its button for now (owner, 2026-11-21)
const TRICK_TRAINERS = ['heyheykoolaid', 'rodfpv', 'autismo'];
// Links to Tyrantt's Tricktionary (owner, 2026-11-25, with Tyrantt's blessing): each trick links to its counterpart on prowhooper.com.
// PW_SITE_URL takes a trick's own page (name -> path) when we have one; otherwise the link goes to the trick's category page there.
// Tricks that are ours alone (PW_SITE_NONE) get no link.
const PW_SITE = 'https://prowhooper.com';
const PW_SITE_CAT = {
  'Open Air Tricks': '/open-air/',
  'Powerloops': '/powerloops/',
  'Maverick Loops': '/maverick-loops/',
  'Matty Flips': '/matty-flips/',
  'SplitS': '/split-s/',
  'Pole Dancing': '/pole-dancing/',
  'Jump Roping': '/jump-ropes/',
  'Rewinds': '/rewinds/',
  'Wall Tricks': '/wall-tricks/',
  'Gaps': '/gaps/',
  'Other Tricks': '/misc-tricks/'
};
const PW_SITE_URL = {
  'Flip': '/flip/',
  'Double Flip': '/double-flip/',
  'Roll': '/roll/',
  'Double Roll': '/double-roll/',
  'Segmented Flips/Rolls': '/segmented-flips-rolls/',
  'Yaw Spin': '/yaw-spin/',
  'Inverted Rewind': '/inverted-rewind/',
  'Vanny Roll': '/vanny-roll/',
  "Rubik's Cube": '/rubiks-cube/',
  "Cubik's Rube": '/cubiks-rube/',
  'Juicy Flick': '/juicy-flick/',
  'Snapback': '/snapback/',
  'Inverted Yaw Spin': '/inverted-yaw-spin/',
  'Inverted Yaw Tracking': '/inverted-yaw-tracking/',
  'Powerloop': '/powerloop/',
  'Immelmann': '/immelmann/',
  'Power Split': '/power-split/',
  'Power Flip': '/power-flip/',
  'Reversed Power Flip': '/reversed-power-flip/',
  'Power Swap': '/power-swap/',
  'Power Switch': '/power-switch/',
  'Power Roll': '/power-roll/',
  'Loop to Matty': '/loop-to-matty/',
  'Inverted 360 Powerloop': '/inverted-360-powerloop/',
  'Barani': '/barani/',
  'Maverick Loop': '/maverick-loop/',
  'Mavvy Roll': '/mavvy-roll/',
  'Half Mavvy': '/half-mavvy/',
  "Mavik's Loop": '/maviks-loop/',
  'Mavani': '/mavani/',
  'Donkey Loop': '/donkey-loop/',
  'Beginner Matty': '/beginner-matty/',
  'Matty Flip': '/matty-flip/',
  'Matty Twister': '/matty-twister/',
  'Half Matty': '/half-matty/',
  '540 Half Matty': '/540-half-matty/',
  'Matty 360': '/matty-360/',
  'Forani': '/forani/',
  'Split S': '/split-s-2/',
  '540 Split S': '/540-split-s/',
  'Splitback': '/splitback/',
  'Split Yaw': '/split-yaw/',
  'Split Stall Matty Rewind': '/split-stall-matty-rewind/',
  'Orbits': '/orbits/',
  'Cradle': '/cradle/',
  'Side-Lock Rewind': '/side-lock-rewind/',
  'Whiplash': '/whiplash/',
  'Pole Dance': '/pole-dance/',
  'Trippy Spin': '/trippy-spin/',
  'Trippy Switch': '/trippy-switch/',
  'Double Rolling Trippy Spin': '/double-rolling-trippy-spin/',
  'Jump Rope': '/jump-rope/',
  'Cinnamon Roll': '/cinnamon-roll/',
  'Burrito Roll': '/burrito-roll/',
  'Side Loop': '/side-loop/',
  'Double Dutch': '/double-dutch/',
  'Stall Flip Rewind': '/stall-flip-rewind/',
  'Stall 360 Rewind': '/stall-360-rewind/',
  'Stall Matty Rewind': '/stall-matty-rewind/',
  'Stall Half Matty Rewind': '/stall-half-matty-rewind/',
  'Stall 540 Half Matty Rewind': '/stall-540-half-matty-rewind/',
  'Building Dive': '/building-dive/',
  'Wall Ride': '/wall-ride/',
  'Wall Tap': '/wall-tap/',
  'Roll Tap': '/roll-tap/',
  'Loop Tap': '/loop-tap/',
  'Ceiling Tap': '/ceiling-tap/',
  'Reverse Wall Ride': '/reverse-wall-ride/',
  'Downtown Tap': '/downtown-tap/',
  'Maverick Tap Rewind': '/maverick-tap-rewind/',
  'Power Switch Tap': '/power-switch-tap/',
  'Knife Edge': '/knife-edge/',
  'Reverse Knife Edge': '/reverse-knife-edge/',
  'Ninja Star': '/ninja-star/',
  'Gaps': '/gaps-2/',
  'Face Punch': '/face-punch/',
  'Slide Disarm': '/slide-disarm/',
  'Perch': '/perch/',
  'Eject Roll': '/eject-roll/',
  'Stellar Eject Roll': '/stellar-eject-roll/',
  'Blind Loop': '/blind-loop/',
  'True Barani': '/true-barani/',
  'Stall Rewind': '/stall-rewind/',
  'Beginner Switch': '/beginner-switch/',
  'Mavvelmann': '/mavvelmann/',
  'Anti Matty': '/anti-matty/',
  'Power Matty': '/power-matty/',
  'Immelloop': '/immelloop/',
  'Matty Roll': '/matty-roll/',
  'Immelmatt': '/immelmatt/',
  'Rollani': '/rollani/',
  'Flipani': '/flipani/',
  'Inverted Uh-uh': '/inverted-uh-uh/'
}; // read from prowhooper.com/all-tricks/ on 2026-11-25
const PW_SITE_NONE = new Set([
  'Half Matty Pendulum',
  'Juicy Tornado',
  'Rollback',
  'Juicy Rollback',
  'Cube Eject',
  'Corner Climb',
  'Wall Stick',
  'Disarm Flip',
  'Disarm Roll',
  'Disarm Spin',
  'Dead Pirate Spin',
  'Disarm Loop',
  'INVERTED'
]);
function pwSiteUrl(name, cat) {
  if (PW_SITE_NONE.has(name)) return '';
  const own = PW_SITE_URL[name],
    c = PW_SITE_CAT[(cat || '').trim()];
  return own ? PW_SITE + own : c ? PW_SITE + c : '';
}
function pwSiteLink(name, cat) {
  const u = pwSiteUrl(name, cat);
  if (!u) return '';
  const label = PW_SITE_URL[name] ? 'Watch demo in the Tricktionary' : 'Browse this Tricktionary category';
  return `<a href="${u}" target="_blank" rel="noopener" aria-label="${label} for ${esc(name)} (opens in a new tab)">${label} ↗</a>`;
}
// Keep quick links from the K.W.A.D. HUD on the same search path as typing.
const trickBook = (() => {
  const screen = $('#tricksScreen'),
    list = $('#tList'),
    detail = $('#tDetail'),
    search = $('#tSearch'),
    category = $('#tCategory'),
    level = $('#tLevel'),
    week = $('#tWeek'),
    mine = $('#tMine');
  let all, rows, weekly, detectable, watch, train;
  const pressed = b => b.getAttribute('aria-pressed') === 'true';
  function reset() {
    search.value = category.value = level.value = '';
    week.setAttribute('aria-pressed', 'false');
    mine.setAttribute('aria-pressed', 'false');
  }
  function open() {
    const pilot = (pilotName() || '').trim().toLowerCase();
    watch = TRICK_WATCHERS.includes(pilot);
    train = TRICK_TRAINERS.includes(pilot);
    detectable = new Set(S.DETECTABLE);
    weekly = totwNow().tricks;
    all = window.TPW_TRICKS.map(t => ({ ...t, name: t.name.trim(), cat: t.cat.trim(), diff: (t.diff || '').trim() }));
    const options = key => [...new Set(all.map(t => t[key]).filter(Boolean))].map(x => `<option>${esc(x)}</option>`).join('');
    category.innerHTML = '<option value="">All categories</option>' + options('cat');
    level.innerHTML = '<option value="">All levels</option>' + options('diff');
    reset();
    show('#tricksScreen');
    filter();
  }
  function select(i, focus = false) {
    const t = rows[i];
    if (!t) return;
    const prev = list.querySelector('[aria-current=true]');
    if (prev) {
      prev.removeAttribute('aria-current');
      prev.tabIndex = -1;
    }
    const row = list.children[i];
    row.setAttribute('aria-current', 'true');
    row.tabIndex = 0;
    if (focus) row.focus({ preventScroll: true });
    row.scrollIntoView({ block: 'nearest' });
    const n = t.name,
      spot = S.trickSpots(n, t.cat),
      w = weekly.indexOf(n);
    const rule = !detectable.has(n) ? 'Not detected' : S.DRAFT.has(n) ? 'Draft rule' : 'Tested rule';
    detail.innerHTML = `<div class="tLabel">${esc(t.cat)}</div>
      <h3>${esc(n)}</h3>
      <div class="tFacts"><b>${t.pts} pts</b><span>${esc(t.diff)}</span><span>${rule}</span><span>${mtRec(n).n || 0} clean</span></div>
      <div class="tActions">
        <button id="tSave" aria-pressed="${mtOn(n)}">${mtOn(n) ? '★ In My tricks' : '☆ Add to My tricks'}</button>
        ${train && coachCan(n) ? `<a href="#" class="watch train" data-train="${encodeURIComponent(n)}">Train</a>${coachMark(n)}` : ''}
        ${watch && window.Maneuvers?.LIB[n] ? `<a href="#" class="watch" data-watch="${esc(n)}">▶ Watch</a>` : ''}
      </div>
      ${w >= 0 ? '<p class="tBonus">Trick of the Week · ×2, ×2, ×1.5, ×1 · resets Monday 00:00 UTC</p>' : ''}
      <h4>How to fly it</h4><p>${esc(t.desc || '')}</p>
      ${tellApart([n])}
      <h4>Where to practise</h4>
      <p class="tPractice"><span>${esc(spot.on.join(', '))}</span>${pwSiteLink(n, t.cat)}</p>
      ${S.DRAFT.has(n) ? '<p>Draft detection based on the TPW description. Try it in Trick Training to help confirm it.</p>' : ''}
      ${train ? coachLadderHtml() : ''}
      <footer>Tricks, points and demos from <a href="${PW_SITE}/" target="_blank" rel="noopener">Tyrantt’s Pro Whooper</a></footer>`;
    detail.scrollTop = 0;
  }
  function filter(prefer) {
    const q = search.value.trim().toLowerCase();
    const words = q.split(/\s+/);
    rows = all.filter(
      t =>
        (!category.value || category.value === t.cat) &&
        (!level.value || level.value === t.diff) &&
        (!pressed(week) || weekly.includes(t.name)) &&
        (!pressed(mine) || mtOn(t.name)) &&
        words.every(word => `${t.name} ${t.cat} ${t.diff}`.toLowerCase().includes(word))
    );
    $('#tCount').textContent = `${rows.length} / ${all.length}`;
    if (!rows.length) {
      list.innerHTML = '<div class="tEmpty">No matching tricks.<br><button id="tReset">Clear filters</button></div>';
      detail.innerHTML = pressed(mine) ? '<p>Use “Add to My tricks” on any trick to save it here.</p>' : '';
      return;
    }
    list.innerHTML = rows
      .map(
        (t, i) =>
          `<button data-trick-index="${i}" tabindex="-1"><span>${mtOn(t.name) ? '★ ' : ''}${esc(t.name)}</span><small>${esc(t.diff)}${weekly.includes(t.name) ? ' · This week' : ''}</small><b>${t.pts} pts</b></button>`
      )
      .join('');
    if (!prefer) list.scrollTop = 0;
    select(
      Math.max(
        0,
        rows.findIndex(t => (prefer ? t.name === prefer : t.name.toLowerCase() === q))
      )
    );
  }
  search.addEventListener('input', () => filter());
  for (const field of [category, level]) field.addEventListener('change', () => filter());
  screen.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b === week || b === mine) {
      b.setAttribute('aria-pressed', String(!pressed(b)));
      filter();
    } else if (b.id === 'tReset') {
      reset();
      filter();
      search.focus();
    } else if (b.id === 'tSave') {
      const i = +list.querySelector('[aria-current=true]').dataset.trickIndex;
      const n = rows[i].name;
      mtToggle(n);
      filter(pressed(mine) ? rows[i + 1]?.name || rows[i - 1]?.name : n);
      ($('#tSave') || $('#tReset')).focus({ preventScroll: true });
    } else if (b.dataset.trickIndex !== undefined) select(+b.dataset.trickIndex);
  });
  screen.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Escape') {
      e.preventDefault();
      if (search.value) {
        search.value = '';
        filter();
      } else screen.querySelector('[data-act=back]').click();
    } else if (rows.length && ['ArrowDown', 'ArrowUp'].includes(e.key) && (e.target === search || list.contains(e.target))) {
      e.preventDefault();
      const i = +list.querySelector('[aria-current=true]').dataset.trickIndex;
      select(e.target === search ? i : Math.max(0, Math.min(rows.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1))), true);
    }
  });
  return { open, filter };
})();
function openTricks() {
  trickBook.open();
}
function trickFilter() {
  trickBook.filter();
}

// the on-screen pause button (phones and tablets have no Esc key)
// fullscreen next to pause (owner, 2026-11-20); hidden where the browser has no fullscreen (iPhone Safari)
{
  const fb = $('#hudFull'),
    de = document.documentElement,
    can = !!(de.requestFullscreen || de.webkitRequestFullscreen);
  if (!can) fb.classList.add('hide');
  const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const sync = () => {
    fb.textContent = isFull() ? '🗗' : '⛶';
    fb.title = isFull() ? 'Leave fullscreen (Esc)' : 'Fullscreen';
  };
  fb.addEventListener('pointerdown', e => {
    e.preventDefault();
    e.stopPropagation();
    fb.blur();
    try {
      if (isFull()) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else {
        const p = (de.requestFullscreen || de.webkitRequestFullscreen).call(de);
        if (p && p.catch) p.catch(() => {});
      }
    } catch {
      /* refused */
    }
  });
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  sync();
}
$('#hudPause').addEventListener('pointerdown', e => {
  e.preventDefault();
  e.stopPropagation();
  if (mode === 'fly') pause();
});
