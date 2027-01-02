const THREE = window.THREE; // three.js r160 (UMD) is loaded by a plain <script> before this module
const S = window.Sim;
const $ = s => document.querySelector(s);
const esc = x => String(x).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); // every bit of remote or typed text that goes into HTML
// Trial hardware and rates live only in memory. Even shortcuts like a mode
// switch, which normally save the whole tune, must leave the pilot's copy alone.
let pilotTrial = null;
let consumeLabLaunch;
const trialProtected = new Set(['spec','tune','setups','showFrame','ui.sticks','flown','runLog','myTricks']);
const store = {
  get(k, d) {
    try {
      const v = localStorage.getItem('pw.' + k);
      return v ? JSON.parse(v) : d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    if (pilotTrial && trialProtected.has(k)) return;
    // A map or replay can be selected before the local welcome check finishes.
    if (k === 'map' || (k === 'layoutOffOnce' && v)) consumeLabLaunch?.();
    try {
      localStorage.setItem('pw.' + k, JSON.stringify(v));
    } catch {}
  }
};

// ============================================================ state
let spec = store.get('spec', { ...S.PRESETS['Air65 Racing'] });
let tune = Object.assign(S.defaultTune(), store.get('tune', {}));
// the feel fitted from real Blackbox logs (Feel Lab, tools/feelfit.js): shake 1 and 3 ms of loop delay unless the pilot set them
// Owner, 2026-11-18, after flying it: the fitted shake (1, 60 ms) with 3 ms of delay was too jittery. The defaults are now
// close to the old sim with a hint of soft wobble on movement; pilots still on the first fitted values get the new ones.
// trick names in the labelling lists: alphabetical (owner, 2026-11-18), ignoring case, numbers in order
const abcSort = a => a.slice().sort((x, y) => String(x).localeCompare(String(y), undefined, { sensitivity: 'base', numeric: true }));
const FEEL3 = { shake: 0.35, shakeTau: 0.2, shakeMove: 1, loopDelayMs: 0, camBuzz: 0 };
if (!store.get('feel3', false)) {
  if (tune.shake == null || (tune.shake === 1 && tune.loopDelayMs === 3)) Object.assign(tune, FEEL3);
  store.set('feel3', true);
}
// Owner, 2026-11-18: "adjust to the real quad": fitted to a second pilot's 30000KV whoop (7 flights, Air65 Champion build):
// wobble 2.25 at 0.1 s on movement gives its 2-20 Hz wobble (sim 6.5 / 7.2 °/s, real 8.7 / 6.5) and tracking error; its lag
// (7.7 / 7.8 ms) needs no extra delay; it hovers like 0.9 of the build's weight. Pilots still on FEEL3 (or the first fit) get
// these once; anyone who moved a slider keeps their own.
const FEEL_FIT = { shake: 2.25, shakeTau: 0.1, shakeMove: 1, loopDelayMs: 0, camBuzz: 0 },
  WEIGHT_DEF = 0.9;
if (!store.get('feel4', false)) {
  const on3 = Object.entries(FEEL3).every(([k, v]) => tune[k] === v);
  if (on3) Object.assign(tune, FEEL_FIT);
  if (tune.weightFeel == null || tune.weightFeel === 1) tune.weightFeel = WEIGHT_DEF;
  store.set('feel4', true);
}
// Owner, 2026-11-18, after tuning it himself: wobble 70 %, 220 ms, 10 % on movement (so most of it is there all the time), no
// delay, no buzz. This is the default; pilots still on the log fit (FEEL_FIT) get it once.
const FEEL_DEF = { shake: 0.7, shakeTau: 0.22, shakeMove: 0.1, loopDelayMs: 0, camBuzz: 0 };
if (!store.get('feel5', false)) {
  if (Object.entries(FEEL_FIT).every(([k, v]) => tune[k] === v)) Object.assign(tune, FEEL_DEF);
  store.set('feel5', true);
}
for (const [k, v] of Object.entries(FEEL_DEF)) if (tune[k] == null) tune[k] = v;
// Wall grip (2026-11-19, Metal Craft Fpv: "I can't wall stick, I just slide down the wall"): ducts on a wall grip like TPU,
// 0.9, not the 0.45 of everything else; with it a whoop pushed into a wall sticks from about a third throttle. Physics
// (Node) keeps no wallGrip, so its hash is unchanged; the game fills it in for pilots who have none.
const WALL_GRIP_DEF = 0.9;
if (tune.wallGrip == null) tune.wallGrip = WALL_GRIP_DEF;
// Disarmed spin (tune.deadSpin, owner 2026-11-21: disarm tricks): the share of the rotational air drag a quad with its motors off still
// feels. At 1 (the physics as built) a cut flip stopped within a quarter turn; a real whoop tumbles on. The game fills in 0.1: a
// first guess, to be set from the owner's own disarm flips. Node keeps none, so the physics hash is unchanged.
const DEAD_SPIN_DEF = 0.1;
if (tune.deadSpin == null) tune.deadSpin = DEAD_SPIN_DEF;
// Air near surfaces (tune.wallPull, tune.ceilPull; owner, 2026-11-28, from published measurements: sim.js Drone.step): a ducted whoop
// beside a wall is drawn toward it, and right under a ceiling it lifts a little more. Node keeps neither, so the physics hash is unchanged.
const WALL_PULL_DEF = 1,
  CEIL_PULL_DEF = 1;
if (tune.wallPull == null) tune.wallPull = WALL_PULL_DEF;
if (tune.ceilPull == null) tune.ceilPull = CEIL_PULL_DEF;
// Battery drain (tune.drain): the motor model alone draws a third of what a real whoop does (Blackbox, 2026-11-19: a real Air65 hovers
// on 10-14 W, the sim on 5-6 W); fitted on three quads' logs to 3.0-3.3 (4.3 on a cold, windy day). Absent in the physics = 1.
// Props fitted to a real whoop's hover rpm (owner, 2026-11-19: "about 34,000 rpm, just to try"): thrust ×1.31, torque ×1.8
// (tune.propCt / propCq; absent in the physics = 1): an Air65 hovers at ~34k rpm (real 31k, the parts alone 38k) on 33 % throttle
// with the same top thrust; the drain was refitted with them (2.4 on the 2026-11-18 log and bum-darts; it was 3.2 without them)
const PROP_FIT = { ct: 1.31, cq: 1.8 },
  DRAIN_DEF = 2.4;
if (tune.propCt == null) {
  tune.propCt = PROP_FIT.ct;
  tune.propCq = PROP_FIT.cq;
  if (tune.drain === 3.2) tune.drain = DRAIN_DEF;
} // the 3.2 of the first fit went with the old props
if (tune.drain == null) tune.drain = DRAIN_DEF;
// tune.inflow (owner, 2026-11-27, "2 and 3" after reading WebFPV): thrust from the rotor's own inflow (momentum theory), on in the game
if (tune.inflow == null) tune.inflow = 1;
// the load the owner's Air65 logs measure (the motors' rpm at every throttle, hover rpm and current; tools/propfit.js): a preset, not the default
const LOG_LOAD = { propCt: 1.7, propFM: 0.15, drain: 1 };
// Battery life off by default (owner, 2026-11-20: "not necessary in our sim"): the pack never runs down unless the pilot ticks
// Garage → Battery life. Everyone is switched off once (`store 'batOff'`); the physics (Node) keeps it on when absent.
if (!store.get('batOff', false)) {
  tune.batteryLife = false;
  store.set('batOff', true);
  store.set('tune', tune);
} else if (tune.batteryLife == null) tune.batteryLife = false;
// rates v2 (150/680/0.5): saved tunes still on the old defaults get the new ones; rates the pilot changed are kept
(() => {
  const OLD = { roll: [200, 900, 0.4], pitch: [200, 900, 0.4], yaw: [180, 700, 0.3] },
    d = S.defaultTune().rates;
  if (tune.ratesV2) return;
  for (const ax of ['roll', 'pitch', 'yaw']) {
    const r = tune.rates && tune.rates[ax],
      o = OLD[ax];
    if (r && r.center === o[0] && r.max === o[1] && Math.abs(r.expo - o[2]) < 1e-6)
      Object.assign(r, { center: d[ax].center, max: d[ax].max, expo: d[ax].expo });
  }
  tune.ratesV2 = true;
  store.set('tune', tune);
})();
let privateRelease = null;
// Preserve the original preview bookmarks and saved map selection after launch.
{
  const url = new URL(location.href);
  const openFrequency = url.searchParams.get('map') === 'frequency' || ['1','2'].includes(url.searchParams.get('ownerpreview'));
  if (openFrequency || store.get('map', '') === 'ownerlab') {
    store.set('map', 'frequency');
    store.set('myMap', null);
    store.set('commMap', null);
    if (openFrequency) {
      url.searchParams.delete('map');
      url.searchParams.delete('ownerpreview');
      history.replaceState(history.state, '', url);
    }
  }
}
/*HOSTED_OWNER_PREVIEW*/
const LAB_LAUNCH = LAB_ENABLED && new URLSearchParams(location.search).has('lab');
// the map: chosen on the main menu, remembered, built once at start-up (changing it reloads the page)
const MAP_ID = (() => {
  let id = store.get('map', 'moose');
  if (LAB_LAUNCH) {
    // Flight Lab reads the destination on load. On loopback, dropoff.js also
    // checks the launch flag in its 1200 ms welcome callback, queued before load.
    consumeLabLaunch = () => {
      consumeLabLaunch = null;
      const url = new URL(location.href);
      if (!url.searchParams.has('lab')) return;
      for (const key of ['lab', 'accessories', 'practice']) url.searchParams.delete(key);
      history.replaceState(history.state, '', url);
    };
    addEventListener('load', () => {
      setTimeout(() => consumeLabLaunch?.(), location.hostname === '127.0.0.1' ? 1200 : 0);
    }, { once: true });
    return 'clappy';
  }
  if (id === 'training' && !store.get('coachPending', null)) {
    id = store.get('trainBack', 'moose');
    if (id === 'training') id = 'moose';
    store.set('map', id);
  } // the Training Room only opens for Train (coach.js)
  return S.MAPS[id] ? id : 'moose';
})(); // Moose Knuckle Park is the default (pilot, 2026-11-17)
const mapEffects = MAP_ID === 'frequency' ? createFrequencyEffects() : privateRelease;
function createFrequencyEffects() {
  let world, renderer, scene, playRoot, drone, combo;
  /*FREQUENCY*/
}
// nothing from the Training Room, or from a Flight School lesson flown on Clappy Park, is kept, shared or learned from (owner,
// 2026-11-21; coach.js marks a lesson's run with recap.fsRun)
let garageTestPage = null;
function noKeepRun() {
  if (garageTestPage || pilotTrial) return true;
  if (MAP_ID === 'training' || S.MAPS[MAP_ID]?.privatePreview) return true;
  try {
    return !!recap.labRun || (!!recap.fsRun && recap.fsRun === recap.id);
  } catch (e) {
    return false; // recap.js not run yet (start-up)
  }
}
function fsActive() {
  try {
    return !!(coach.on && coach.school);
  } catch (e) {
    return false;
  }
}
// The pilot's own maps (Map Editor). Players never change an official map: their map is a named copy of one, a layer over
// it (store 'myMaps': [{ id, name, base, E, at }]; the one being flown: store 'myMap', only while its base map is loaded).
// Layouts from before (store 'mapEdits', one per map, which changed the map itself) became "<map> (my layout)" once.
const layerHas = E =>
  !!E && ((E.moved && Object.keys(E.moved).length > 0) || (E.removed && E.removed.length > 0) || (E.added && E.added.length > 0));
const MY_MAPS = (() => {
  let L = store.get('myMaps', null);
  if (Array.isArray(L)) return L.filter(m => m && typeof m.id === 'string' && S.MAPS[m.base]);
  L = [];
  const old = store.get('mapEdits', {}) || {};
  for (const [id, E] of Object.entries(old))
    if (S.MAPS[id] && layerHas(E))
      L.push({
        id: 'my' + Date.now().toString(36) + L.length,
        name: S.MAPS[id].title + ' (my layout)',
        base: id,
        E,
        at: new Date().toISOString()
      });
  store.set('myMaps', L);
  return L;
})();
// A cross-map board replay can land on a saved custom layout after leaving Lab.
// Use the official layout for this load, preserving the pilot's saved selection.
const layoutOffOnce = store.get('layoutOffOnce', false);
const LAYOUT_OFF = LAB_LAUNCH || layoutOffOnce || store.get('lbPending', null)?.map === MAP_ID ||
  store.get('hubPending', null)?.sec === 'board';
if (layoutOffOnce) store.set('layoutOffOnce', false);
let MY_MAP = (() => {
  if (LAYOUT_OFF) return null;
  const m = MY_MAPS.find(x => x.id === store.get('myMap', null));
  return m && m.base === MAP_ID ? m : null;
})();
// another pilot's map from the community list (Maps screen; read-only, cleaned when it was downloaded: store 'commMaps')
let COMM_MAP = (() => {
  if (LAYOUT_OFF || MY_MAP) return null;
  const id = store.get('commMap', null),
    m = id && (store.get('commMaps', {}) || {})[id];
  return m && m.base === MAP_ID && m.E ? m : null;
})();
let MAP_EDITS = MY_MAP ? (layerHas(MY_MAP.E) ? MY_MAP.E : null) : COMM_MAP && layerHas(COMM_MAP.E) ? COMM_MAP.E : null;
{
  const loc = (store.get('officialLocal', {}) || {})[MAP_ID],
    ship = S.officialEdits(MAP_ID); // the owner's just-published layout, until the rebuilt game has it
  if (loc && (!ship || String(loc.at || '') > String(ship.at || ''))) S.setOfficialEdits(MAP_ID, loc);
}
S.setMapEdits(MAP_ID, MAP_EDITS);
const world = S.MAPS[MAP_ID].build();
if (MAP_ID === 'frequency' && location.hash === '#side-b') world.spawn = {pos:S.v3(0,21.8,30), yaw:0};
world.baseTitle = world.title;
if (MY_MAP) world.title = MY_MAP.name;
else if (COMM_MAP) world.title = `${COMM_MAP.name} by ${COMM_MAP.by}`;
let params = S.buildDrone(spec);
const drone = new S.Drone(params, tune, world);
drone.crashImpact = 9.5; // a ducted whoop bounces off more than the bare number used by the tests (pilot: crashing should be more forgiving)
const detector = new S.TrickDetector(world);
// Keep the old immediate award available only for local comparison runs.
if (['127.0.0.1', 'localhost'].includes(location.hostname) && new URLSearchParams(location.search).get('immel') === '0')
  detector.immelPreview = false;
let activeWorld = world; // the playground, or a race track's room + gates (raceedit.js useWorld)
/*COLLECTIBLE_HATS*/
let score = new S.ScoreKeeper();
// Daily K.W.A.D. (owner, 2026-11-20): the day's four tricks for a map, the same for everyone (S.dailyKwad: the board's UTC day + the
// map). On the loaded map only objects that are really there are asked for (a pilot's own layout may have removed one).
const kwadDay = () => new Date().toISOString().slice(0, 10);
function kwadFor(map, w) {
  const names = w ? new Set(w.objs.map(o => o.name)) : null;
  return S.dailyKwad(map, kwadDay(), names ? n => names.has(n) : null);
}
// Rotating Trick of the Week (bob, 2026-12-10): three tricks a week from Monday 00:00 UTC, the same for everyone (S.weeklyTotw);
// weeks set by hand in totw.txt (build.py -> PW_TOTW) win
if (S.setTotwWeeks) S.setTotwWeeks(window.PW_TOTW || '');
if (S.setEventWeeks) S.setEventWeeks(window.PW_EVENTS || '');
const totwNow = t => S.weeklyTotw(t == null ? Date.now() : t);
function newScore() {
  return new S.ScoreKeeper(totwNow().tricks, kwadFor(MAP_ID, world));
}
function totwHtml(set, small) {
  // the week's tricks as K.W.A.D.-style rows (click one for what it is); `set` from weeklyTotw
  const s = set || totwNow(),
    end = s.week ? new Date(Date.parse(s.week + 'T00:00:00Z') + 7 * 864e5) : null,
    left = end ? Math.max(0, end - Date.now()) : 0,
    d = Math.floor(left / 864e5),
    h = Math.floor((left % 864e5) / 36e5);
  return (
    `<small>TRICKS OF THE WEEK · ×2 ×2 ×1.5 ×1${!small && end ? ` · ${d ? d + 'd ' : ''}${h}h left` : ''}</small>` +
    s.tricks
      .map(
        nm =>
          `<div class="kwRow" data-kwt="${esc(nm)}" title="What is a ${esc(nm)}? Click for the trick"><b>★</b><span>${esc(nm)}</span></div>`
      )
      .join('')
  );
}
function kwadHtml(set, got, flightMap) {
  // the four as rows; `got` = the letters already taken this run (object names are the maps' own)
  return ['K', 'W', 'A', 'D']
    .map(L => {
      const k = set ? set[L] : S.KWAD[L],
        nm = k.trick || k;
      const hint = flightMap === 'clappy' && k.obj === 'Footbridge' ? 'Deck or rails'
        : flightMap === 'clappy' && k.obj === 'Campus Arch' ? 'By south spiral'
        : flightMap === 'clappy' && k.obj === 'Footbridge Tower Beam' ? 'Above the deck' : '';
      const air = set && !k.obj && (L === 'K' || L === 'W');
      const place = flightMap && (k.obj || air)
        ? ` <small class="flightPlace">${air ? 'Open air' : esc(k.obj)}${hint || air ? ` <em>· ${hint || 'Anywhere'}</em>` : ''}</small>` : '';
      return `<div class="kwRow ${got && got[L] ? 'got' : ''}" data-kwt="${esc(nm)}" title="What is a ${esc(nm)}? Click for the trick"><b>${L}</b><span>${esc(nm)}${k.obj ? ` <small>on the ${esc(k.obj)}</small>` : ''}${place}</span></div>`;
    })
    .join('');
}
// Toasty (owner, 2026-11-26): click a K.W.A.D. trick (pause menu, the daily board) for what it is: its definition, points and
// difficulty open under the row, with the Tricktionary (searched to that trick) and its prowhooper.com page one click away
function kwadDef(row) {
  const nm = row.dataset.kwt,
    next = row.nextElementSibling;
  if (next && next.classList.contains('kwDef')) {
    next.remove();
    return;
  }
  // one open at a time (owner, 2026-12-02): opening a trick closes the others in the same list
  const box = row.parentElement;
  if (box) for (const d of box.querySelectorAll('.kwDef')) d.remove();
  const t = (window.TPW_TRICKS || []).find(x => x.name.trim() === nm);
  if (!t) return;
  const url = typeof pwSiteUrl === 'function' ? pwSiteUrl(nm, t.cat) : '';
  row.insertAdjacentHTML(
    'afterend',
    `<div class="kwDef"><small>${esc(t.diff)} · ${Number(t.pts) || 0} pts</small><p>${esc(t.desc || '')}</p><div class="row">${url ? `<a class="pwHome" href="${url}" target="_blank" rel="noopener">↗ prowhooper.com</a>` : ''}<a href="#" class="pwHome" data-kwopen="${esc(nm)}">📖 in the Tricktionary</a></div></div>`
  );
}
document.addEventListener('click', e => {
  const o = e.target.closest('[data-kwopen]');
  if (o) {
    e.preventDefault();
    const nm = o.dataset.kwopen;
    openTricks();
    const box = $('#tSearch');
    if (box) {
      box.value = nm;
      trickFilter();
    }
    return;
  }
  const r = e.target.closest('.kwRow[data-kwt]');
  if (r && r.closest('#kwadList')) {
    // owner, 2026-12-02: a click on a trick in the in-flight list pauses and opens it in the pause menu's K.W.A.D. list
    if (mode !== 'fly') return;
    pause();
    pauseDashboard.tab('pdChallenges');
    const row = [...document.querySelectorAll('#pauseKwad .kwRow[data-kwt]')].find(x => x.dataset.kwt === r.dataset.kwt);
    if (row) {
      kwadDef(row);
      row.scrollIntoView({ block: 'nearest' });
    }
    return;
  }
  if (r) kwadDef(r);
});
// How to tell look-alike tricks apart (owner, 2026-11-27: "the difference between a rubiks cube and a power roll, is an over under
// object, and a power roll, is more of a loop motion, with a roll at the top. can we help our helpers better distinguish?"). Shown to
// whoever is judging a call (SKITTLES mode, Quick check, the Review Hub's player) when the call or the answer is one of a pair, and
// under each trick in the Tricktionary. Wording from the owner and the book; edit freely.
const TELL_APART = [
  [
    "Rubik's Cube",
    'Power Roll',
    "A Power Roll goes round an over/under object: under it, a loop up and over the top with a roll at the top, and back down under it. A Rubik's Cube has no object: half a flip, a roll, half a flip, more or less where you are."
  ],
  [
    'Immelmann',
    'Power Roll',
    'An Immelmann is half a loop up and over the object, then a half roll at the top to fly away upright. A Power Roll keeps looping: a full roll at the top and on down the far side, back under the object.'
  ],
  [
    'Powerloop',
    'Flip',
    'A Powerloop is a loop round an object: under it, up and over the top upside-down, and back under it flying on forward. A Flip turns over once in the air with nothing to go round.'
  ],
  [
    'Matty Flip',
    'Powerloop',
    'A Matty Flip goes OVER the object first, flips forward and comes out under it flying backward. A Powerloop goes UNDER first, loops back over the top and flies on forward.'
  ],
  [
    'Trippy Spin',
    'Orbits',
    'Trippy Spin: roll and yaw sticks pushed opposite ways ("wonky nips"), the camera looking up at the object, which stays at the top of the screen. Orbits: the sticks the same way, circling it the ordinary way.'
  ],
  ['Jump Rope', 'Side Loop', 'A Jump Rope stays upright over the top of the object. A Side Loop is upside-down at the top.']
];
function tellApart(names, short) {
  const N = (names || []).filter(Boolean).map(x => String(x).replace(/ x2$/, '')),
    hits = TELL_APART.filter(([a, b]) => N.includes(a) || N.includes(b));
  if (!hits.length) return '';
  const pick = N.length > 1 ? hits.find(([a, b]) => N.includes(a) && N.includes(b)) || hits[0] : null;
  return (pick ? [pick] : hits)
    .map(([a, b, t]) => `<div class="tellApart"><b>${esc(a)} or ${esc(b)}?</b> ${esc(t)}</div>`)
    .slice(0, short ? 1 : 3)
    .join('');
}
let kwadListT = 0;
function kwadShow(ms) {
  const el = $('#kwadList');
  if (!el) return;
  if (typeof mtOsdRender === 'function') mtOsdRender(); // My tricks under it, when on (mytricks.js)
  if (world.id === 'training' || fsActive()) {
    el.classList.add('hide');
    return;
  } // the Training Room is for one trick at a time: no K.W.A.D. list over it
  el.innerHTML = `<small>${score.kw ? "TODAY'S K.W.A.D." : 'K.W.A.D.'}</small>` + kwadHtml(score.kw, score.kwad, world.id);
  el.classList.remove('hide');
  clearTimeout(kwadListT);
  if (ms) kwadListT = setTimeout(() => el.classList.add('hide'), ms);
} /* no ms: stays up (owner, 2026-11-27) */
function kwadMenus() {
  // the pause menu's list (owner, 2026-11-21: not on the main menu)
  const p = $('#pauseKwad');
  if (p) {
    const on = mode === 'paused' && !race.on;
    p.classList.toggle('hide', !on);
    if (on) p.innerHTML = `<small>${score.kw ? "TODAY'S K.W.A.D." : 'K.W.A.D.'}</small>` + kwadHtml(score.kw, score.kwad);
  }
  const w = $('#pauseTotw');
  if (w) {
    const on = mode === 'paused' && !race.on;
    w.classList.toggle('hide', !on);
    if (on) w.innerHTML = totwHtml({ week: S.weekOf(Date.now()), tricks: score.totw || totwNow().tricks });
  }
}
let mode = 'menu'; // menu | fly | paused
let session = null; // {timeLeft} for 2-minute runs
let camMode = 'fpv';

// ============================================================ renderer / scene
const canvas = $('#view');
// Low-latency display (Options → Graphics, after a reload; off by default): asks the browser to show the canvas without
// waiting on the page compositor (`desynchronized`): about a frame less lag where the browser supports it, maybe tearing
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance',
  desynchronized: !!store.get('lowLatency', false)
});
// Performance (2026-11-17, testers reported heavy CPU): the diagnostic overlay (Options → Graphics, or F3) and two graphics
// settings: render resolution (a share of the screen's pixels) and shadows. PERF collects the timings play.js measures.
const PERF = {
  fx: store.get('screenFx', true),
  on: store.get('perfHud', false),
  res: store.get('renderScale', 1),
  shadows: store.get('shadows', true),
  lights: store.get('mapLights', 'auto'),
  acc: { phys: 0, det: 0, rend: 0, frame: 0, ui: 0, steps: 0, n: 0, worst: 0 },
  shown: 0,
  staticPieces: 0,
  staticMeshes: 0
};
PERF.resAuto = PERF.res === 'auto';
if (PERF.resAuto) PERF.res = 1; // Auto: the game lowers the resolution when the frame rate drops (resAutoTick in play.js)
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * PERF.res);
// which GPU the browser draws with. Software (SwiftShader, llvmpipe, "Basic Render") means hardware acceleration is off: a
// tester's Ryzen + GeForce PC ran at 45 fps with the CPU at 73% and the GeForce idle until they turned it on.
const GPU = (() => {
  try {
    const gl = renderer.getContext(),
      x = gl.getExtension('WEBGL_debug_renderer_info');
    return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).slice(0, 120);
  } catch {
    return '';
  }
})();
const GPU_SOFT = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(GPU);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = PERF.shadows;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const playRoot = new THREE.Group();
scene.add(playRoot); // the playground; race rooms have their own group (raceedit.js)
scene.fog = new THREE.Fog(0xc7ae8c, 28, 110);
const fpvCam = new THREE.PerspectiveCamera(90, 1, 0.004, 400);
const chaseCam = new THREE.PerspectiveCamera(70, 1, 0.01, 400);
