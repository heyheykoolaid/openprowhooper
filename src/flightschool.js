// ---- Flight School (owner, 2026-12-08: "refocus training into its own mode, to teach the basic tricks … ensure it feels like a
// friendly and fun experience for beginners"). Nine lessons in a fixed order, each a trick the game already reads well. A lesson is
// Train's drill loop (coach.js: on Clappy Park's Trick Park since 2026-12-08, a rolling start, the game's own call decides, a ghost and slow motion after misses)
// with its own panel, words and path: land it 3 times to pass and open the next (a miss keeps the stars already earned). Nothing is kept but this browser's
// progress (`store 'fsProg'`); nothing is sent (the Training Room keeps no data).
const FS_LESSONS = [
  {
    name: 'Orbits',
    icon: '🎡',
    blurb: 'Circle the thick test pole and keep it in the middle of the screen the whole way round. Your first lesson.',
    how: [
      'You start hovering beside the pole, looking at it.',
      'Push roll and yaw the SAME way, gently, and slide round it.',
      'Keep the pole in the middle of the screen for a lap or two.',
      'Then fly away from it to finish.'
    ],
    tip: 'Small stick movements. If the pole drifts off centre, a touch of yaw brings it back.'
  },
  {
    name: 'Yaw Spin',
    icon: '🌀',
    blurb: 'Spin round on the spot like a top. A nice easy one to warm up with.',
    start: 'hover',
    how: [
      'Hover with a little throttle.',
      'Push the yaw stick all the way to one side and hold it.',
      'Let go once you are facing forward again.'
    ],
    tip: 'Sinking while you spin? Add a touch more throttle.'
  },
  {
    name: 'Flip',
    icon: '🔄',
    blurb: 'One full flip, front or back. It is over quicker than you think.',
    how: [
      'Climb a little first: height is your friend.',
      'Push pitch all the way forward (or back) and hold it.',
      'Let go as the horizon comes back level, then catch yourself with throttle.'
    ],
    tip: 'Do not worry about the throttle while you are upside down: punch it once you are back the right way up.'
  },
  {
    name: 'Roll',
    icon: '↪️',
    blurb: 'The same idea as the flip, sideways this time.',
    how: [
      'A little height, then push roll all the way left or right.',
      'Hold it through one whole turn.',
      'Let go as the horizon comes level, and add throttle to stop the drop.'
    ],
    tip: 'Pick one side and stick with it until it feels easy.'
  },
  {
    name: 'Powerloop',
    icon: '🎢',
    blurb: 'A big loop around the tall test bar: under it, up and over the top, and back under.',
    how: [
      'Fly at the tall test bar and go under it.',
      'As you pass under, pull pitch back and add throttle: you climb the far side.',
      'Upside down over the top, ease off the throttle and keep pulling round.',
      'Swoop back down under the bar and level out.'
    ],
    tip: 'Bigger and slower is easier. Do not rush the top.'
  },
  {
    name: 'Split S',
    icon: '↩️',
    blurb: 'Over the bar, half a roll, and swoop back under it the other way.',
    how: [
      'Fly over the test bar.',
      'Just past it, roll halfway so you are upside down.',
      'Pull pitch back to dive down behind the bar, then add throttle and fly back under it.'
    ],
    tip: 'It is half a roll and then half a loop. Two easy pieces.'
  },
  {
    name: 'Matty Flip',
    icon: '🤸',
    blurb: 'Over the bar, flip forward down the other side, and drift back under it flying backward.',
    how: [
      'Fly over the test bar and cut the throttle.',
      'Push pitch forward and keep the bar in view as you drop.',
      'Add throttle as you come round and float back under it, backward.'
    ],
    tip: 'Keep your eyes on the bar the whole way: the flip follows your eyes.'
  },
  {
    name: 'Inverted Yaw Spin',
    icon: '🙃',
    start: 'hover',
    blurb: 'The Yaw Spin, while you are upside down.',
    how: [
      'Half a flip or half a roll, so you are upside down.',
      'Push yaw hard and spin all the way round.',
      'Finish the flip or roll to come back upright.'
    ],
    tip: 'Upside down, throttle pushes you toward the ground. Go easy on it.'
  },
  {
    name: 'Barani',
    icon: '👑',
    blurb: 'The final exam. Everything you have learned in one trick: a loop, a half spin at the top, and a Matty out.',
    how: [
      'Start a Powerloop under the tall test bar.',
      'At the top, upside down, spin half a turn on yaw.',
      'Then flip forward down the far side, like a Matty, and come back under it flying backward.'
    ],
    tip: 'This one is tough, and that is fine. After a couple of goes a ghost will show you the way.'
  }
];
const FS_CHEERS = ['NICE!', 'NAILED IT!', 'SWEET!', 'YES!', 'CLEAN!', 'LOOK AT YOU!'],
  FS_OOPS = ['Crashes are how everyone learns.', 'Shake it off, you are back at the start.', 'Every pilot crashes. Again!'],
  FS_NEAR = ['NOT QUITE', 'ALMOST', 'SO CLOSE'];
const fsPick = a => a[Math.floor(Math.random() * a.length)];
const fsProg = () => {
  const p = store.get('fsProg', null);
  return p && typeof p === 'object' && p.passed ? p : { passed: {}, all: false };
};
const fsIndex = name => FS_LESSONS.findIndex(L => L.name === name);
// pure: which lessons are open (the first, every one after a passed one, or all of them once unlocked)
function fsOpenAt(prog, i) {
  return i === 0 || !!prog.all || !!prog.passed[FS_LESSONS[i - 1].name] || !!prog.passed[FS_LESSONS[i].name];
}
function fsNextOf(prog, name) {
  const i = fsIndex(name);
  for (let k = i + 1; k < FS_LESSONS.length; k++) if (!prog.passed[FS_LESSONS[k].name]) return FS_LESSONS[k];
  for (let k = 0; k < FS_LESSONS.length; k++) if (!prog.passed[FS_LESSONS[k].name] && k !== i) return FS_LESSONS[k];
  return null;
}
// coach.js asks, in coachStart: is this trick being flown as a Flight School lesson?
// (the ask is used up here: a later Train of the same trick from the Tricktionary is Train again)
function fsLessonOf(name) {
  const want = store.get('fsLesson', null);
  if (want !== name) return null;
  store.set('fsLesson', null);
  return FS_LESSONS[fsIndex(name)] || null;
}
function fsStart(name) {
  if (fsIndex(name) < 0) return;
  store.set('fsLesson', name);
  fsCard(null);
  show(null);
  if (coach.on) coachStop(false);
  coachStart(name); // in another map: it loads the Training Room and starts there
}
function fsHello() {
  const L = coach.school;
  flash(`<b>${L.icon} ${esc(L.name).toUpperCase()}</b><small>land it 3 times to pass · misses keep your stars</small>`);
}
// the drill's verdict, in Flight School's words (coachVerdict has already moved the streak and the help)
function fsVerdict(d, v, how, next) {
  const L = coach.school,
    help = { ghostOn: '👻 here comes a ghost to show you the way', slowOn: '🐢 slowing things down so you can follow along' }[d.note];
  if (v === 'land') {
    if (d.note === 'slow') flash('<b>✓ LANDED!</b><small>that was in slow motion: now try it at full speed</small>');
    else if (d.counted && d.streak === DRILL_STREAK) fsPass(L);
    else
      flash(
        `<b>✓ ${fsPick(FS_CHEERS)}</b><small>${'★'.repeat(Math.min(d.streak, DRILL_STREAK))}${'☆'.repeat(Math.max(0, DRILL_STREAK - d.streak))} · ${d.streak > DRILL_STREAK ? d.streak + ' landed!' : d.streak + ' of ' + DRILL_STREAK}</small>`
      );
    return;
  }
  if (v === 'close') {
    flash(`<b>≈ ${fsPick(FS_NEAR)}!</b><small>every part was there: tidy it up a touch${help ? ' · ' + help : ''}</small>`, 'near');
    return;
  }
  const crash = /crash/i.test(how),
    other = coach.other && coach.other.name;
  flash(
    crash
      ? `<b>OOPS!</b><small>${fsPick(FS_OOPS)}${help ? ' · ' + help : ''}</small>`
      : other
        ? `<b>THAT WAS A ${esc(other).toUpperCase()}!</b><small>cool, but this lesson is the ${esc(coach.name)}${help ? ' · ' + help : ''}</small>`
        : `<b>${fsPick(FS_NEAR)}</b><small>${esc(fsWhy(how))}${help ? ' · ' + help : ''}</small>`,
    'near'
  );
}
const fsWhy = how =>
  String(how || '')
    .replace(/<[^>]*>/g, '')
    .replace(/^Step (\d+): /, 'part $1: ');
function fsPass(L) {
  const P = fsProg(),
    first = !P.passed[L.name];
  P.passed[L.name] = P.passed[L.name] || Date.now();
  store.set('fsProg', P);
  flash(`<b>🎉 ${esc(L.name).toUpperCase()} PASSED!</b><small>three landed</small>`);
  fsCard(L, first);
}
// the card over the game when a lesson is passed: what is next, or the graduation
function fsCard(L, first) {
  let el = $('#fsCard');
  if (!L) {
    if (el) el.classList.add('hide');
    return;
  }
  if (!el) {
    el = document.createElement('div');
    el.id = 'fsCard';
    document.body.appendChild(el);
  }
  const P = fsProg(),
    n = FS_LESSONS.filter(x => P.passed[x.name]).length,
    nx = fsNextOf(P, L.name),
    grad = n === FS_LESSONS.length;
  const conf = Array.from(
    { length: 28 },
    (_, k) =>
      `<i style="left:${(k * 37) % 100}%;animation-delay:${((k * 0.13) % 1.2).toFixed(2)}s;background:${['#d7f23a', '#46d4f0', '#ff4d2e', '#ffd34d', '#c58bff'][k % 5]}"></i>`
  ).join('');
  el.innerHTML = `<div class="fsConf">${conf}</div><div class="fsCardIn">
    ${
      grad && first
        ? `<div class="fsBig">🎓</div><h2>You graduated Flight School!</h2><p>Every basic trick, landed three times. That is a real pilot right there. Now go and chain them together in a 2:00 Session.</p>`
        : `<div class="fsBig">${L.icon}</div><h2>${esc(L.name)}: passed!</h2><p>${first ? 'Three landed. ' : ''}${n} of ${FS_LESSONS.length} lessons done.${nx ? ` Next up: <b>${esc(nx.name)}</b>.` : ''}</p>`
    }
    <div class="fsBtns">${nx ? `<button class="primary" data-fs="go" data-n="${esc(nx.name)}">Next lesson: ${esc(nx.name)} ▸</button>` : ''}<button data-fs="stay">Keep practising</button><button data-fs="list" class="ghost">All lessons</button></div></div>`;
  el.classList.remove('hide');
}
// the lesson panel (in coach.js's #coachBox, in place of the drill's own)
function fsPanel(box) {
  const L = coach.school,
    d = coach.d,
    V = coach.lastV,
    i = fsIndex(L.name),
    P = fsProg(),
    passed = !!P.passed[L.name],
    stars = Array.from({ length: DRILL_STREAK }, (_, k) => `<i class="${k < Math.min(d.streak, DRILL_STREAK) ? 'ok' : ''}">★</i>`).join('');
  const last = V
    ? V.v === 'land'
      ? `<div class="coRes ok">✓ Landed it!</div>`
      : V.v === 'close'
        ? `<div class="coRes">≈ So close: every part was there.</div>`
        : `<div class="coRes no">${/crash/i.test(V.how) ? 'Crashed. No worries, go again.' : esc(fsWhy(V.how))}</div>`
    : `<div class="trLast">Fly it whenever you are ready. The game tells you how it went and puts you back here.</div>`;
  const help =
    d.help >= 2
      ? `🐢 Slow motion is on${cgh.at ? ': follow the ghost, the arrows show its sticks' : ''}.`
      : d.help === 1
        ? cgh.at
          ? '👻 Follow the ghost along the yellow line.'
          : '👀 Watch Show me for how it is flown.'
        : '';
  const html = `<div class="trHead"><small>🎓 FLIGHT SCHOOL · LESSON ${i + 1} OF ${FS_LESSONS.length}</small></div>
    <div class="trTarget">${L.icon} ${esc(L.name)}${passed ? ' <small class="coRung r3">✓ passed</small>' : ''}</div>
    <div class="fsStars" title="land it ${DRILL_STREAK} times to pass: a miss keeps your stars">${stars}</div>
    <div class="fsBlurb">${esc(L.blurb)}</div>
    <ol class="fsHow">${L.how.map(h => `<li>${esc(h)}</li>`).join('')}</ol>
    <div class="fsTip">💡 ${esc(L.tip)}</div>
    ${last}${help ? `<div class="trMsg">${help}</div>` : ''}${coach.msg ? `<div class="trMsg">${esc(coach.msg)}</div>` : ''}
    <div class="trBtns">${coach.fly ? '<button data-co="ghost" title="Watch it flown first: the sticks, the steps, slow motion">👻 Show me</button>' : ''}<button data-fs="list" class="ghost">All lessons</button>${passed && fsNextOf(P, L.name) ? `<button data-fs="go" data-n="${esc(fsNextOf(P, L.name).name)}">Next ▸</button>` : ''}</div>
    <div class="trFoot"><button data-co="help" class="ghost" title="Help comes by itself after a few misses; click to change it">Help: ${['off', 'ghost', 'slow motion'][d.help]}</button><span class="fsKeys">R: back to the start</span></div>`;
  coachCaption(d.help >= 1 && cgh.at && cgh.vis && !coach.result && !coach.arrowsOn ? { k: coachGhostCue(), n: coach.steps.length } : null);
  if (html !== box.__h) {
    box.__h = html;
    box.innerHTML = html;
  }
}
// ---- the Flight School screen: the path of lessons
function fsOpen() {
  fsCard(null);
  if (mode === 'fly') pause();
  fsRender();
  show('#fsScreen');
}
function fsRender() {
  const box = $('#fsPanel');
  if (!box) return;
  const P = fsProg(),
    n = FS_LESSONS.filter(x => P.passed[x.name]).length,
    here = coach.on && coach.school ? coach.school.name : null;
  const rows = FS_LESSONS.map((L, i) => {
    const done = !!P.passed[L.name],
      open = fsOpenAt(P, i),
      cur = open && !done && FS_LESSONS.slice(0, i).every(x => P.passed[x.name]);
    return `<div class="fsRow ${done ? 'done' : open ? 'open' : 'locked'}${cur ? ' cur' : ''}${i === FS_LESSONS.length - 1 ? ' final' : ''}">
      <span class="fsNum">${done ? '✓' : i + 1}</span><span class="fsIco">${L.icon}</span>
      <span class="fsTxt"><b>${esc(L.name)}</b><small>${esc(L.blurb)}</small></span>
      ${
        open
          ? `<button data-fs="go" data-n="${esc(L.name)}" class="${cur ? 'primary' : done ? 'ghost' : ''}">${here === L.name ? 'Back to it' : done ? 'Fly again' : cur ? 'Start ▸' : 'Start'}</button>`
          : `<span class="fsLock" title="Pass ${esc(FS_LESSONS[i - 1].name)} to open it">🔒</span>`
      }</div>`;
  }).join('');
  box.innerHTML = `<h2>🎓 Flight School</h2>
    <p class="fsIntro">${n ? `${n === FS_LESSONS.length ? 'You graduated! Fly any lesson again whenever you like.' : `Nice going: ${n} of ${FS_LESSONS.length} lessons passed.`}` : 'Welcome, pilot! Nine tricks, one at a time, from an orbit to the Barani.'} Land a trick <b>3 times</b> to pass its lesson; a miss never takes a star away. There are no points and nobody is watching, so crash as much as you like: you are put straight back at the start.</p>
    <div class="fsProg"><i style="width:${Math.round((100 * n) / FS_LESSONS.length)}%"></i><span>${n} / ${FS_LESSONS.length}</span></div>
    <div class="fsPath">${rows}</div>
    <div class="fsFoot"><button data-fs="back" class="ghost">◂ Back</button>${P.all || FS_LESSONS.every((_, i) => fsOpenAt(P, i)) ? '' : '<button data-fs="all" class="ghost" title="Every lesson open now, in any order">Already a pilot? Open every lesson</button>'}${n ? '<button data-fs="reset" class="ghost" title="Start Flight School again from lesson 1">Start over</button>' : ''}</div>`;
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fs]');
  if (!b) return;
  e.stopPropagation();
  b.blur();
  const a = b.dataset.fs;
  if (a === 'go') fsStart(b.dataset.n);
  if (a === 'stay') fsCard(null);
  if (a === 'list') {
    fsCard(null);
    fsOpen();
  }
  if (a === 'all') {
    const P = fsProg();
    P.all = true;
    store.set('fsProg', P);
    fsRender();
  }
  if (a === 'reset') {
    if (b.dataset.sure) {
      store.set('fsProg', { passed: {}, all: false });
      fsRender();
    } else {
      b.dataset.sure = '1';
      b.textContent = 'Sure? Click again';
    }
  }
  if (a === 'back') {
    if (world.id === ROOM) {
      // the Training Room is only for lessons: home, to the main menu
      if (coach.on) coachStop(false);
      coachLeave(false);
    } else if (world.id === SCHOOL_MAP && store.get('fsBack', null)) {
      // lessons brought the pilot to Clappy Park: home to their own map again
      const back = store.get('fsBack', null);
      store.set('fsBack', null);
      if (coach.on) coachStop(false);
      if (back === SCHOOL_MAP || !S.MAPS[back] || back === ROOM) show('#mainMenu');
      else {
        store.set('map', back);
        mapGoLoad(S.MAPS[back].title);
      }
    } else show('#mainMenu');
  }
});
addEventListener(
  'keydown',
  e => {
    if (e.code !== 'Escape' || $('#fsScreen').classList.contains('hide')) return;
    e.stopImmediatePropagation(); // before the pause menu's own Esc
    const b = $('#fsPanel [data-fs="back"]');
    if (b) b.click();
  },
  true
);
window.__pw = window.__pw || {};
window.__pw.fs = {
  LESSONS: FS_LESSONS,
  open: fsOpen,
  start: fsStart,
  prog: fsProg,
  openAt: fsOpenAt,
  nextOf: fsNextOf,
  pass: fsPass,
  verdict: fsVerdict
};
