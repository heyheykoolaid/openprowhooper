// ---- Flight School (owner, 2026-12-08: "refocus training into its own mode, to teach the basic tricks … ensure it feels like a
// friendly and fun experience for beginners"). Nine lessons in a fixed order, each a trick the game already reads well. A lesson is
// Train's drill loop (coach.js: on Clappy Park's Trick Park since 2026-12-08, a rolling start, the game's own call decides, a ghost and slow motion after misses)
// with its own panel, words and path: land it 3 times to pass and open the next (a miss keeps the stars already earned). Nothing is kept but this browser's
// progress (`store 'fsProg'`); nothing is sent (the Training Room keeps no data).
const FS_LESSONS = [
  {
    name: 'Orbits',
    icon: '🎡',
    blurb:
      'Circle the thick test pole and keep it in the middle of the screen: one lap each way, then two laps each way. Your first lesson.',
    how: [
      'You start hovering beside the pole, looking at it.',
      'Push roll and yaw the SAME way, gently, and slide round it. Each lap counts the moment you finish it.',
      'Stage 1: one lap, either way round. Stage 2: one lap the other way.',
      'Stage 3: two laps the first way. Stage 4: two laps the other way.'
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
// one line per lesson for its card on the Flight School screen and the objective in the instructor panel
const FS_SHORT = {
  Orbits: 'Circle the thick pole: one lap each way, then two laps each way.',
  'Yaw Spin': 'Spin round on the spot like a top. An easy warm-up.',
  Flip: 'One full flip, front or back. Over quicker than you think.',
  Roll: 'The same idea as the flip, sideways this time.',
  Powerloop: 'Under the tall bar, up and over the top, and back under.',
  'Split S': 'Over the bar, half a roll, and swoop back under it.',
  'Matty Flip': 'Over the bar, flip forward, drift back under it backward.',
  'Inverted Yaw Spin': 'The Yaw Spin, while you are upside down.',
  Barani: 'The final exam: a loop, a half spin on top, a Matty out.'
};
const FS_CHEERS = ['NICE!', 'NAILED IT!', 'SWEET!', 'YES!', 'CLEAN!', 'LOOK AT YOU!', 'BEAUTIFUL!'],
  FS_OOPS = ['No worries. Everyone crashes.', 'That one got away from you. Shake it off!', 'Crashes are how every pilot learns.'],
  FS_NEAR = ['ALMOST!', 'SO CLOSE!', 'NOT QUITE!'];
const fsPick = a => a[Math.floor(Math.random() * a.length)];
const fsProg = () => {
  const p = store.get('fsProg', null);
  const P = p && typeof p === 'object' && p.passed ? p : { passed: {}, all: false };
  if (!P.land || typeof P.land !== 'object') P.land = {};
  return P;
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
// the lesson to start next: the first open one not passed yet (or null once every lesson is passed)
function fsUpNext(prog) {
  for (let i = 0; i < FS_LESSONS.length; i++) if (!prog.passed[FS_LESSONS[i].name] && fsOpenAt(prog, i)) return FS_LESSONS[i];
  return null;
}
// landings toward a lesson not passed yet: kept between visits (misses never take a star away: owner, 2026-12-08)
// landings to pass: 3, or Orbits' four stages (coach.js `coachNeedOf`)
const fsNeed = name => (typeof coachNeedOf === 'function' ? coachNeedOf(name) : DRILL_STREAK);
const fsLanded = (P, name) => (P.passed[name] ? fsNeed(name) : Math.max(0, Math.min(fsNeed(name) - 1, +P.land[name] || 0)));
const fsStars = (n, of = DRILL_STREAK) =>
  `<span class="fsStars" role="img" aria-label="${n} of ${of} landed">${Array.from({ length: of }, (_, k) => `<i class="${k < n ? 'ok' : ''}">${k < n ? '★' : '☆'}</i>`).join('')}</span>`;
// coach.js asks, in coachStart: is this trick being flown as a Flight School lesson?
// (the ask is used up here: a later Train of the same trick from the Tricktionary is Train again)
function fsLessonOf(name) {
  const want = store.get('fsLesson', null);
  if (want !== name) return null;
  store.set('fsLesson', null);
  return FS_LESSONS[fsIndex(name)] || null;
}
function fsStart(name, checked) {
  if (fsIndex(name) < 0) return;
  if (!checked && !store.get('fsCtlSeen', false)) {
    fsCheckOpen(name); // the first lesson ever: a short control check first (once; the screen's Control check opens it again)
    return;
  }
  store.set('fsLesson', name);
  fsCard(null);
  fsCheckClose();
  show(null);
  if (coach.on) coachStop(false);
  coachStart(name); // in another map: it loads Clappy Park and starts there
}
function fsHello() {
  const L = coach.school;
  flash(
    `<b>${L.icon} ${esc(L.name).toUpperCase()}</b><small>${L.name === 'Orbits' ? 'four stages: one lap each way, then two laps each way · every lap counts as you finish it' : `land it ${fsNeed(L.name)} times to pass · misses never take a star away`}</small>`
  );
}
// the drill's verdict, in Flight School's words (coachVerdict has already moved the streak and the help)
// returns { t: title, s: line, cls } for the verdict card (coachVerdictShow); a pass opens the lesson card instead
function fsVerdict(d, v, how) {
  const L = coach.school,
    help = {
      ghostOn: '👻 A ghost will fly it ahead of you next time: follow it.',
      slowOn: "🐢 Next time runs at half speed, with the ghost's sticks as arrows."
    }[d.note],
    N = fsNeed(L.name),
    left = N - Math.min(d.streak, N);
  if (v === 'land') {
    if (d.counted) {
      const P = fsProg();
      if (!P.passed[L.name]) {
        P.land[L.name] = Math.max(+P.land[L.name] || 0, Math.min(d.streak, N));
        store.set('fsProg', P);
      }
    }
    if (d.note === 'slow')
      return { t: 'LANDED IN SLOW-MO!', s: 'Lovely. Now try it at full speed: that is the one that counts.', cls: 'ok' };
    if (d.counted && d.streak === N) {
      fsPass(L);
      return null;
    }
    const n = Math.min(d.streak, N);
    if (L.name === 'Orbits' && d.counted && typeof orbStage === 'function')
      return {
        t: n === 1 ? 'ONE LAP! NICE.' : fsPick(FS_CHEERS),
        s: `${esc(fsWhy(how))} ${d.streak > N ? 'Keep circling for fun.' : `Stage ${(d.streak % N) + 1} of ${N}: ${esc(orbStage(d.streak % N).text)}.`}`,
        cls: 'ok'
      };
    return {
      t: n === 1 ? "NICE! THAT'S ONE." : fsPick(FS_CHEERS),
      s:
        d.streak > N
          ? `${d.streak} landed. You've got this one.`
          : left === 1
            ? 'One more landing to pass.'
            : left
              ? `${left} more landings to pass.`
              : "You've got it!",
      cls: 'ok'
    };
  }
  if (v === 'close')
    return {
      t: fsPick(FS_NEAR),
      s: `Every part was there, the game just didn't call it. Tidy it up a touch.${help ? ' ' + help : ''}`,
      cls: 'near'
    };
  const crash = /crash/i.test(how),
    other = coach.other && coach.other.name;
  if (crash) return { t: 'OOPS!', s: `${fsPick(FS_OOPS)}${help ? ' ' + help : ''}`, cls: 'near' };
  if (other)
    return {
      t: `THAT WAS A ${esc(other).toUpperCase()}!`,
      s: `Cool, but this lesson is the ${esc(coach.name)}.${help ? ' ' + help : ''}`,
      cls: 'near'
    };
  return { t: fsPick(FS_NEAR), s: `${esc(fsWhy(how))}${help ? ' ' + help : ''}`, cls: 'near' };
}
const fsWhy = how => {
  const t = String(how || '')
    .replace(/<[^>]*>/g, '')
    .replace(/^Step (\d+): /, 'Part $1: ');
  return t ? t.charAt(0).toUpperCase() + t.slice(1) + (/[.!?]$/.test(t) ? '' : '.') : '';
};
function fsPass(L) {
  const P = fsProg(),
    first = !P.passed[L.name];
  P.passed[L.name] = P.passed[L.name] || Date.now();
  delete P.land[L.name];
  store.set('fsProg', P);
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
    i = fsIndex(L.name),
    nx = fsNextOf(P, L.name),
    grad = n === FS_LESSONS.length && first;
  const conf = Array.from(
    { length: 28 },
    (_, k) =>
      `<i style="left:${(k * 37) % 100}%;animation-delay:${((k * 0.13) % 1.2).toFixed(2)}s;background:${['#d7f23a', '#46d4f0', '#ff4d2e', '#ffd34d', '#c58bff'][k % 5]}"></i>`
  ).join('');
  const path = `<div class="fcPath" aria-label="${n} of ${FS_LESSONS.length} lessons passed">${FS_LESSONS.map(x => `<i class="${x.name === L.name && first ? 'new' : P.passed[x.name] ? 'ok' : ''}" title="${esc(x.name)}"></i>`).join('')}</div><div class="fcSm">${n} of ${FS_LESSONS.length} lessons · ${Math.round((100 * n) / FS_LESSONS.length)}%</div>`;
  const next = nx
    ? `<div class="fcNext"><span class="fcI">${nx.icon}</span><div><small>UP NEXT · LESSON ${fsIndex(nx.name) + 1}</small><b>${esc(nx.name)}</b><span>${esc(FS_SHORT[nx.name] || nx.blurb)}</span></div></div>`
    : '';
  el.innerHTML = `<div class="fsConf">${conf}</div><div class="fsCardIn${grad ? ' grad' : ''}" role="dialog" aria-label="${esc(L.name)} passed">
    ${
      grad
        ? `<div class="fsBig">🎓</div><small class="fcEye">All ${FS_LESSONS.length} lessons passed</small><h2>You graduated<br>Flight School!</h2>${path}<p>Orbits to the Barani, every one of them landed. That's a real pilot right there. Now chain them together in a 2:00 Session.</p>
      <div class="fsBtns"><button class="primary" data-fs="session">Fly a 2:00 Session ▸</button><div class="fcRow"><button data-fs="stay" class="ghost">Keep practising</button><button data-fs="list" class="ghost">All lessons</button></div></div>`
        : `<div class="fsBig">${L.icon}</div><small class="fcEye">Lesson ${i + 1} ${first ? 'passed' : 'landed again'}</small><h2>${esc(L.name)}<br>${first ? 'learned!' : 'still got it!'}</h2>${fsStars(fsNeed(L.name), fsNeed(L.name))}<p>${L.name === 'Orbits' ? (first ? 'Both ways round, one lap and two. Nice flying.' : 'All four stages again.') : first ? 'Three landed. Nice flying.' : 'Three more landed.'}</p>${path}${next}
      <div class="fsBtns">${nx ? `<button class="primary" data-fs="go" data-n="${esc(nx.name)}">Next lesson: ${esc(nx.name)} ▸</button>` : ''}<div class="fcRow"><button data-fs="stay" class="${nx ? 'ghost' : ''}">Keep practising</button><button data-fs="list" class="ghost">All lessons</button></div></div>`
    }</div>`;
  el.classList.remove('hide');
  const b = el.querySelector('button.primary') || el.querySelector('button');
  if (b) setTimeout(() => b.focus({ preventScroll: true }), 50);
}
// the lesson panel (in coach.js's #coachBox, in place of the drill's own)
function fsPanel(box) {
  const L = coach.school,
    d = coach.d,
    i = fsIndex(L.name),
    P = fsProg(),
    passed = !!P.passed[L.name],
    N = fsNeed(L.name),
    n = Math.min(d.streak, N),
    nx = passed ? fsNextOf(P, L.name) : null;
  const html = coachHudHtml({
    chip: `🎓 FLIGHT SCHOOL · LESSON ${i + 1} OF ${FS_LESSONS.length}`,
    icon: L.icon,
    name: L.name,
    badge: passed ? '✓ passed' : '',
    prog: `${fsStars(n, N)}<small>${passed && !d.streak ? 'passed · fly it for fun' : d.streak > N ? d.streak + ' landed' : `${n} of ${N} ${L.name === 'Orbits' ? 'stages' : 'landed'}${passed ? '' : n < N ? ` · ${N - n} to pass` : ''}`}</small>`,
    obj: FS_SHORT[L.name] || L.blurb,
    how: L.how.map(h => esc(h)),
    tip: L.tip,
    acts: `${coach.fly ? '<button data-co="ghost" class="primary" title="Watch it flown first: the sticks, the steps, slow motion">▶ Watch it first</button>' : ''}<button data-co="restart" class="ghost" title="Back to the start (R)">⟲ Restart</button><button data-fs="list" class="ghost" title="Every lesson">☰ Lessons</button>${nx ? `<button data-fs="go" data-n="${esc(nx.name)}" class="ghost">Next: ${esc(nx.name)} ▸</button>` : ''}`
  });
  coachCaption(coachGhostCaption());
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
    pct = Math.round((100 * n) / FS_LESSONS.length),
    up = fsUpNext(P),
    here = coach.on && coach.school ? coach.school.name : null,
    allOpen = P.all || FS_LESSONS.every((_, i) => fsOpenAt(P, i));
  const cards = FS_LESSONS.map((L, i) => {
    const done = !!P.passed[L.name],
      open = fsOpenAt(P, i),
      cur = up && up.name === L.name,
      got = fsLanded(P, L.name),
      st = done ? 'Passed' : !open ? 'Locked' : got ? `${got} of ${fsNeed(L.name)} landed` : 'Not started',
      cls = `${done ? 'done' : open ? (got ? 'open prog' : 'open') : 'locked'}${cur ? ' cur' : ''}${here === L.name ? ' here' : ''}${i === FS_LESSONS.length - 1 ? ' final' : ''}`;
    return `<div class="fsC ${cls}"${open ? ` data-fs="go" data-n="${esc(L.name)}" tabindex="0" role="button" aria-label="Lesson ${i + 1}: ${esc(L.name)}, ${st}"` : ` aria-label="Lesson ${i + 1}: ${esc(L.name)}, locked"`}>
      ${cur ? '<span class="fsTag">UP NEXT</span>' : here === L.name ? '<span class="fsTag here">FLYING NOW</span>' : ''}
      <div class="fsCTop"><span class="fsNum">${done ? '✓' : i + 1}</span><span class="fsIco" aria-hidden="true">${L.icon}</span></div>
      <h3>${esc(L.name)}</h3><p>${esc(FS_SHORT[L.name] || L.blurb)}</p>
      <div class="fsCFoot">${open ? `${fsStars(got, fsNeed(L.name))}<span class="fsSt">${esc(st)}</span><span class="fsGo">${here === L.name ? 'Back to it ▸' : done ? 'Fly again' : cur ? 'Start ▸' : 'Start'}</span>` : `<span class="fsSt">🔒 ${i === FS_LESSONS.length - 1 ? 'the final exam' : `pass ${esc(FS_LESSONS[i - 1].name)} to open`}</span>`}</div></div>`;
  }).join('');
  const ring = `<svg width="84" height="84" viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="34" fill="none" stroke="#2a2621" stroke-width="10"/><circle cx="42" cy="42" r="34" fill="none" stroke="var(--acid)" stroke-width="10" stroke-linecap="round" stroke-dasharray="${((213.6 * n) / FS_LESSONS.length).toFixed(1)} 214" transform="rotate(-90 42 42)"/><text x="42" y="48" text-anchor="middle" fill="#f3ead8" font-family="Bungee" font-size="17">${pct}%</text></svg>`;
  const upHtml = up
    ? `<div class="fsUp"><small>▶ UP NEXT · LESSON ${fsIndex(up.name) + 1}</small><h3>${up.icon} ${esc(up.name)}</h3><p>${esc(up.blurb)}</p>${fsStars(fsLanded(P, up.name), fsNeed(up.name))}<span class="fsUpN">${fsLanded(P, up.name) ? `${fsLanded(P, up.name)} of ${fsNeed(up.name)} landed so far` : up.name === 'Orbits' ? 'four stages to pass' : `land it ${fsNeed(up.name)} times to pass`}</span><button class="primary" data-fs="go" data-n="${esc(up.name)}">${here === up.name ? 'Back to it ▸' : 'Start lesson ▸'}</button></div>`
    : `<div class="fsUp grad"><small>🎓 GRADUATED</small><h3>Every lesson passed</h3><p>Fly any of them again whenever you like, or take it all into a 2:00 Session.</p><button class="primary" data-fs="session">Fly a 2:00 Session ▸</button></div>`;
  box.innerHTML = `<div class="fsHub">
    <aside class="fsSide">
      <small class="fsEye">🎓 Training</small>
      <h2>Flight School</h2>
      <p class="fsIntro">${n ? (n === FS_LESSONS.length ? 'You graduated, pilot! Every lesson is still here for practice.' : 'Welcome back, pilot. Pick up where you left off.') : 'Welcome, pilot.'} Learn freestyle one trick at a time, at your own pace. Watch it, fly it, crash, try again: there are no points here and nobody is watching.</p>
      <div class="fsRing">${ring}<div><b>${n} of ${FS_LESSONS.length}</b><small>LESSONS PASSED</small><small>misses never take a star away</small></div></div>
      ${upHtml}
      <div class="fsMeta">🎮 ${fsDeviceLine()} · <a href="#" data-fs="check">Control check</a><br><kbd>Esc</kbd> back</div>
    </aside>
    <div class="fsPath">${cards}</div>
  </div>
  <div class="fsFoot"><button data-fs="back" class="ghost">◂ Back</button><span class="fsSp"></span>${allOpen ? '' : '<button data-fs="all" class="ghost" title="Every lesson open now, in any order">Already a pilot? Open every lesson</button>'}${n || Object.keys(P.land).length ? '<button data-fs="reset" class="ghost" title="Start Flight School again from lesson 1">Start over</button>' : ''}</div>
  <div id="fsCheck" class="hide" role="dialog" aria-label="Control check"></div>`;
}
// ---- the control check (before the first lesson, and from the screen's link): what the game is reading, read-only
// It never arms, resets or remaps anything: it only shows the pilot's own setup (input.js's inputCfg) and the sticks moving.
const fsc = { on: false, name: null, raf: 0 };
function fsDevice() {
  const m = inputCfg.mode,
    pad = m !== 'keyboard' ? readPad() : null,
    dp = pad ? describePad(pad) : null;
  return {
    m,
    pad,
    name: m === 'keyboard' ? 'Keyboard' : dp ? dp.name : m === 'radio' ? 'Radio (not connected yet)' : 'Gamepad (not connected yet)'
  };
}
function fsDeviceLine() {
  const D = fsDevice();
  return `Flying with: <b>${esc(D.name)}</b>${D.m === 'keyboard' ? ` (Mode 2${kbAssistOn() ? ', assisted' : ''})` : ` · Mode ${stickMode()} view`}`;
}
// the live sticks, read without touching arming: the keyboard's keys, or the pad's axes through the pilot's own mapping
function fsSticks() {
  const D = fsDevice();
  if (D.m === 'keyboard') {
    const k = c => (keys[c] ? 1 : 0);
    return {
      thr: k('KeyW') ? 0.8 : k('KeyS') ? 0.1 : 0.4,
      yaw: k('KeyD') - k('KeyA'),
      pitch: k('ArrowUp') - k('ArrowDown'),
      roll: k('ArrowRight') - k('ArrowLeft')
    };
  }
  const P = prof();
  if (!P || !D.pad) return null;
  const A = P.axes,
    t = axisVal(D.pad, A.thr);
  return {
    thr: P.thrCentered ? Math.max(0, t) : (t + 1) / 2,
    yaw: axisVal(D.pad, A.yaw),
    pitch: axisVal(D.pad, A.pitch),
    roll: axisVal(D.pad, A.roll)
  };
}
const fsSwitchName = (sw, P) =>
  !sw ? 'not set' : sw.type === 'button' ? `button ${sw.i + 1}${sw.toggle ? ' (press to toggle)' : ''}` : `switch on channel ${sw.i + 1}`;
function fsCheckHtml() {
  const D = fsDevice(),
    P = prof(),
    kb = D.m === 'keyboard',
    M = STICK_MODES[stickMode()],
    nm = { thr: 'throttle', yaw: 'yaw', pitch: 'pitch', roll: 'roll' },
    left = kb ? 'W S throttle · A D yaw' : `${nm[M[1]]} up/down · ${nm[M[0]]} left/right`,
    right = kb ? '↑ ↓ pitch · ← → roll' : `${nm[M[3]]} up/down · ${nm[M[2]]} left/right`;
  const rows = [
    ['🛫', 'Arm (motors on)', kb ? '<kbd>Space</kbd>' : P ? esc(fsSwitchName(P.arm, P)) : 'not set'],
    ['⟲', 'Back to the start', `<kbd>R</kbd>${!kb && P && P.reset && P.reset.enabled ? ' or ' + esc(fsSwitchName(P.reset, P)) : ''}`],
    ['⏸', 'Pause', '<kbd>Esc</kbd> or the ❚❚ button'],
    ['👁', 'Hide / show the instructor', '<kbd>I</kbd>']
  ];
  return `<div class="fscIn"><small class="fsEye">Before you fly</small><h3>Quick control check</h3>
    <p>${D.pad || kb ? 'Wiggle your sticks: the dots should follow.' : 'Your controller is not showing up yet: move a stick once it is plugged in.'} If something is backwards, fix it under <b>Settings ▸ Controls</b>; nothing here changes your setup.</p>
    <div class="fscDev">🎮 ${fsDeviceLine()}</div>
    <div class="fscSticks"><div><canvas id="fscCv" width="300" height="140" aria-label="your sticks, live"></canvas></div>
      <div class="fscMap"><div><b>Left stick</b><span>${esc(left)}</span></div><div><b>Right stick</b><span>${esc(right)}</span></div>${kb && kbAssistOn() ? '<div class="fscNote">Keyboard assist is on: the quad levels itself and holds height. Good for learning; a radio is better for tricks.</div>' : ''}</div></div>
    <div class="fscRows">${rows.map(r => `<div><span>${r[0]}</span><b>${r[1]}</b><em>${r[2]}</em></div>`).join('')}</div>
    <div class="fsBtns">${fsc.name ? `<button class="primary" data-fs="checkgo">Looks good, let's fly ▸</button>` : `<button class="primary" data-fs="checkok">Looks good</button>`}${fsc.name ? '<button class="ghost" data-fs="checkgo">Skip</button>' : '<button class="ghost" data-fs="checkclose">Close</button>'}</div></div>`;
}
function fsCheckOpen(name) {
  if ($('#fsScreen').classList.contains('hide')) fsOpen();
  const el = $('#fsCheck');
  if (!el) return;
  fsc.name = name || null;
  fsc.on = true;
  el.innerHTML = fsCheckHtml();
  el.classList.remove('hide');
  const b = el.querySelector('button.primary');
  if (b) b.focus({ preventScroll: true });
  cancelAnimationFrame(fsc.raf);
  const tick = () => {
    if (!fsc.on) return;
    const cv = $('#fscCv'),
      rc = fsSticks();
    if (cv && rc) drawSticks(cv, rc, null);
    fsc.raf = requestAnimationFrame(tick);
  };
  tick();
}
function fsCheckClose() {
  fsc.on = false;
  cancelAnimationFrame(fsc.raf);
  const el = $('#fsCheck');
  if (el) el.classList.add('hide');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-fs]');
  if (!b) return;
  e.stopPropagation();
  b.blur();
  const a = b.dataset.fs;
  if (a === 'go') fsStart(b.dataset.n);
  if (a === 'check') {
    e.preventDefault();
    fsCheckOpen(null);
  }
  if (a === 'checkgo' || a === 'checkok') {
    store.set('fsCtlSeen', true);
    const n = fsc.name;
    fsCheckClose();
    if (a === 'checkgo' && n) fsStart(n, true);
  }
  if (a === 'checkclose') {
    store.set('fsCtlSeen', true); // seen once: it does not ask again (the screen's link opens it any time)
    fsCheckClose();
  }
  if (a === 'session') {
    fsCard(null);
    fsCheckClose();
    if (coach.on) coachStop(false);
    startFly(true); // a 2:00 Session right here (Back on the lesson screen still takes the pilot home)
  }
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
      store.set('fsProg', { passed: {}, all: false, land: {} });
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
    if ($('#fsScreen').classList.contains('hide')) return;
    if ((e.code === 'Enter' || e.code === 'Space') && e.target && e.target.classList && e.target.classList.contains('fsC')) {
      e.preventDefault();
      e.target.click(); // a lesson card has the focus: start it
      return;
    }
    if (e.code !== 'Escape') return;
    e.stopImmediatePropagation(); // before the pause menu's own Esc
    if (fsc.on) {
      store.set('fsCtlSeen', true);
      fsCheckClose();
      return;
    }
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
  verdict: fsVerdict,
  upNext: fsUpNext,
  check: fsCheckOpen,
  card: fsCard
};
