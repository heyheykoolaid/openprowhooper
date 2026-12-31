// Fly and session results share personal bests and board refreshes.
const HOME = { at: 0, busy: false };
const homeMe = () => ({ id: telPilot(), name: pilotName() });
const homeIsMe = (c, me) => !!c && ((me.id && c.p === me.id) || (me.name && String(c.n).toLowerCase() === me.name.toLowerCase()));
const homeN = v => Number(v || 0).toLocaleString();
// your best 2:00 Session on map V: this browser's runs and your posted board runs, whichever is higher
function homeBestOn(V) {
  const me = homeMe();
  let b = null;
  for (const r of mtRuns()) if (r.k === 'session' && r.map === V && (!b || r.s > b.s)) b = { s: r.s, at: r.at };
  for (const c of bdCards())
    if (c.m === V && homeIsMe(c, me) && (!b || c.s > b.s)) b = { s: c.s, at: Date.parse(c.d + 'T12:00:00Z'), card: c };
  return b;
}
function homeRender() {
  try {
    pilotDeskRender();
  } catch (e) {
    console.warn('home', e);
  }
}
// read the boards again when the menu shows (at most every 30 s), then draw
async function homeRefresh(force) {
  homeRender();
  trCheck();
  if (!lbBase() || HOME.busy || (!force && Date.now() - HOME.at < 30000)) return;
  HOME.busy = true;
  HOME.at = Date.now();
  try {
    await Promise.all([lbLoad(lbToday()), bdLoad()]);
  } catch {}
  HOME.busy = false;
  if (!$('#mainMenu').classList.contains('hide')) {
    homeRender();
    trCheck();
  }
}
setTimeout(() => homeRefresh(true), 1500);
setInterval(() => {
  if (!document.hidden && !$('#mainMenu').classList.contains('hide')) homeRefresh();
}, 60000);
// Opening angles from tools/map_thumbs.py, with the Clappy construction site in view.
const DESK_VIEWS = {
  'school': { 'p': [22, 16, 40], 'l': [-4, 2, 2] },
  'clappy': { 'p': [-9, 8, 13], 'l': [2.2, 3.2, -6] },
  'warehouse': { 'p': [-27, 9, 17], 'l': [6, 3, -6] },
  'tcwarehouse': { 'p': [-3, 3.4, -15.5], 'l': [5, 1.8, -32] },
  'tcreal': { 'p': [6.6, 3.2, -1.3], 'l': [-9.9, 1.4, -18.5] },
  'playground': { 'p': [14, 9, 16], 'l': [-6, 1.5, -2] },
  'moose': { 'p': [-41, 3.6, 8.8], 'l': [-34.6, 0.2, -4] },
  'haunt': { 'p': [38, 13, 46], 'l': [42, 4, 12] },
  'house': { 'p': [34, 9, 8.5], 'l': [7, 3.6, 27] },
  'ship': { 'p': [-52, 17, -34], 'l': [4, 9, 2] },
  'murderdome': { 'p': [6, 4.2, 42], 'l': [-4, 3.6, 6] },
  'mainframe': { 'p': [30, 30, 64], 'l': [0, 22, -10] },
  'slackvegan': { 'p': [-34, 9, 15], 'l': [20, 9, 8] },
  'edge': { 'p': [46, 30, 58], 'l': [-1, 5, -14] },
  'impossible': { 'p': [7, 8.6, 11], 'l': [-2, 13, -12] }
};
// null means the actual loaded world (including a local or community edit).
// Browsing never persists a map, builds geometry, or touches the current flight.
let deskPreview = null;
function deskMaps() {
  const maps = menuMaps();
  if (MY_MAP || COMM_MAP) maps.unshift({ id: null, title: world.title });
  return maps;
}
function deskStep(step) {
  const maps = deskMaps(),
    here = deskPreview ?? (MY_MAP || COMM_MAP ? null : MAP_ID);
  const next = maps[(maps.findIndex(m => m.id === here) + step + maps.length) % maps.length].id;
  deskPreview = next === MAP_ID && !MY_MAP && !COMM_MAP ? null : next;
  pilotDeskRender();
}
function deskLaunch(map, action) {
  if (!menuMaps().some(m => m.id === map)) return;
  if (map === MAP_ID && !MY_MAP && !COMM_MAP) {
    deskPreview = null;
    startFly(action === 'session');
    return;
  }
  // Reuse the normal map reload. Only this tab can consume this one-shot request.
  try {
    sessionStorage.setItem('pw.deskLaunch', JSON.stringify({ map, action, time: Date.now() }));
  } catch {
    /* storage blocked: the ordinary map loader still works */
  }
  loadOfficialMap(map);
}
function resumeDeskLaunch() {
  let request;
  try {
    const raw = sessionStorage.getItem('pw.deskLaunch');
    sessionStorage.removeItem('pw.deskLaunch');
    request = JSON.parse(raw);
  } catch {
    return;
  }
  if (
    !request ||
    request.map !== MAP_ID ||
    MY_MAP ||
    COMM_MAP ||
    !['session', 'free'].includes(request.action) ||
    !(Date.now() - request.time < 60000) ||
    performance.getEntriesByType('navigation')[0]?.type !== 'reload'
  )
    return;
  if (
    mode !== 'menu' ||
    $('#mainMenu').classList.contains('hide') ||
    !$('#pilotModal').classList.contains('hide') ||
    (!pilotName() && !anonOn())
  )
    return;
  $('#desk [data-act="' + request.action + '"]').click();
  // A reload can suspend Web Audio until the next real gesture.
  if (actx?.state === 'suspended') {
    const unlock = () => {
      actx.resume().catch(() => {});
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
  }
}

function pilotDeskRender() {
  const maps = deskMaps();
  if (deskPreview !== null && !maps.some(m => m.id === deskPreview)) deskPreview = null;
  const V = deskPreview ?? MAP_ID,
    custom = deskPreview === null && (MY_MAP || COMM_MAP),
    title = deskPreview === null ? world.title : lbMapTitle(V),
    i = maps.findIndex(m => m.id === (custom ? null : V));
  // The deck owns the visible scores and podium. Keep only the shared launch metadata here.
  const name = pilotName();
  const pad = n => String(n).padStart(2, '0');
  $('#serial').textContent = pad(i + 1) + ' / ' + pad(maps.length);
  $('#menuMap').textContent = title;
  $('#mtBtn .id b').textContent = name || 'Guest pilot';
  const art = $('#deskArt');
  const image = ART[name.toLowerCase() === 'heyheykoolaid' ? 'heyhey' : 'clappy'];
  art.hidden = !image;
  if (image && art.src !== image.src) art.src = image.src;
  deskInputRender();
  $('#deskWarning').classList.toggle('hide', !GPU_SOFT);
  if (flightDeck && !$('#fdFly').hidden) flightDeck.home();
}
$('#desk').addEventListener('click', e => {
  const step = e.target.closest('[data-step]');
  if (e.target.closest('button')) pilotDeskCue(step ? 215 : 315);
  if (e.target.closest('#deskWarning')) $('#deskInfo').open = true;
  if (step) {
    deskStep(Number(step.dataset.step));
  }
});
document.addEventListener('keydown', e => {
  if (
    mode !== 'menu' ||
    e.defaultPrevented ||
    e.repeat ||
    e.altKey ||
    e.metaKey ||
    e.ctrlKey ||
    e.shiftKey ||
    $('#mainMenu').classList.contains('hide') ||
    document.querySelector('#music.open, #pilotModal:not(.hide), #fbModal:not(.hide), #procModal:not(.hide), dialog[open]')
  )
    return;
  if (e.target !== document.body && !e.target.closest('#mainMenu')) return;
  if (e.target.closest('input,textarea,select,[contenteditable]')) return;
  if ($('#desk').classList.contains('hide')) {
    if (e.key === 'Escape') $('#mainMenu .menuSub:not(.hide) [data-act="settingsBack"]')?.click();
    return;
  }
  if (e.key === 'Escape' && deskPreview !== null) {
    deskPreview = null;
    pilotDeskRender();
    return;
  }
  const selector =
    e.key === 'ArrowLeft'
      ? '[data-step="-1"]'
      : e.key === 'ArrowRight'
        ? '[data-step="1"]'
        : e.code === 'KeyF'
          ? '[data-act="free"]'
          : e.key === 'Enter' && (e.target === document.body || e.target.closest('[data-step]'))
            ? '[data-act="session"]'
            : null;
  if (selector) {
    e.preventDefault();
    $('#desk ' + selector).click();
  }
});

// Short menu cue through the existing effects bus. Respect the pilot's reward volume.
function pilotDeskCue(hz) {
  if (!rewardLevel) return;
  initAudio();
  if (!actx || !SND.rewards) return;
  const t = actx.currentTime;
  for (const [freq, level, type] of [
    [hz, 0.22, 'triangle'],
    [hz * 1.49, 0.06, 'sawtooth'],
    [110, 0.3, 'sine']
  ]) {
    const voice = actx.createOscillator(),
      gain = actx.createGain();
    voice.type = type;
    voice.frequency.setValueAtTime(freq, t);
    voice.frequency.exponentialRampToValueAtTime(freq * 0.56, t + 0.075);
    gain.gain.setValueAtTime(level, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    voice.connect(gain).connect(SND.rewards);
    voice.start(t);
    voice.stop(t + 0.075);
  }
}

// A swipe browses the same maps as the arrows. Leave scrolling and taps to the browser.
{
  const zone = $('#location');
  let start;
  zone.addEventListener(
    'touchstart',
    e => {
      start = e.touches.length === 1 && !e.target.closest('button') ? e.touches[0] : null;
    },
    { passive: true }
  );
  zone.addEventListener(
    'touchend',
    e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX,
        dy = e.changedTouches[0].clientY - start.clientY;
      start = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) deskStep(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );
}
