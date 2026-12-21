// Flight School. Beginner exercises use an isolated Drone. Trick lessons use the normal coach and detector on Clappy Park.
const lessonStudio = (() => {
  const standalone = false;
  const plRoot = document.createElement('div');
  plRoot.id = 'pl';
  plRoot.hidden = true;
  document.body.append(plRoot);
  let launching = false,
    spawnBefore = null;
  function exitCampus() {
    if (pl.active) {
      clearTimeout(coach.retryT);
      coachGhostHide();
      coachStop(false);
      droneMesh.scale.setScalar(1);
    }
    pl.active = academy.on = false;
    drone.armed = false;
    mode = 'menu';
    plRoot.hidden = true;
    plRoot.replaceChildren();
    if (spawnBefore) {
      world.spawn = spawnBefore;
      spawnBefore = null;
    }
    document.body.classList.remove('plMode');
    $('#hud').classList.add('hide');
    show('#mainMenu');
    const back = store.get('fsBack', null);
    if (world.id === SCHOOL_MAP && back && back !== SCHOOL_MAP && back !== ROOM && S.MAPS[back]) {
      store.set('fsBack', null);
      store.set('map', back);
      mapGoLoad(S.MAPS[back].title);
    }
  }
  function startTrick(i) {
    const name = FS_LESSONS[i].name;
    if (world.id !== SCHOOL_MAP) {
      store.set('coachPending', { name, at: Date.now(), room: SCHOOL_MAP, studio: true });
      store.set('fsBack', MAP_ID);
      store.set('map', SCHOOL_MAP);
      academy.on = false;
      document.body.classList.remove('plMode');
      plRoot.hidden = true;
      mapGoLoad(S.MAPS[SCHOOL_MAP].title);
      return;
    }
    spawnBefore ??= world.spawn;
    plRoot.hidden = false;
    academy.on = false;
    plBoot(i);
  }
  const pl = { active: false };
  const course = [
    [
      'ORBITS',
      'Keep eyes on the pole.',
      [
        ['Face the pole', 'Start level with the pole centred in your goggles.'],
        ['Slide sideways', 'Roll and yaw the same way. Adjust yaw to keep the pole centred.'],
        ['Hold the radius', 'Keep the pole the same size. Ease the roll if you drift out.'],
        ['Close the circle', 'Keep looking at the pole as you come back around. Follow the stage cue for direction.'],
      ],
    ],
    [
      'YAW<span>SPIN</span>',
      'Pick a landmark.',
      [
        ['Find level', 'Pick something straight ahead. Hold a steady hover.'],
        ['Spin', 'Move yaw to one side. Keep roll and pitch quiet.'],
        ['Spot the exit', 'Look for your landmark coming back into frame.'],
        ['Stop on target', 'Centre yaw as the landmark comes around. Hold the hover.'],
      ],
    ],
    [
      'FLIP',
      'End over end.',
      [
        ['Make room', 'Start level with some height to spare.'],
        ['Pitch over', 'Ease off throttle and commit to pitch. Keep roll centred.'],
        ['Stay with it', 'Keep pitching the same way as the ground comes back into view.'],
        ['Catch it', 'Centre pitch at the horizon. Bring throttle back in.'],
      ],
    ],
    [
      'ROLL',
      'One clean rotation.',
      [
        ['Set your line', 'Pick a point straight ahead. Leave space underneath.'],
        ['Roll in', 'Ease off throttle and push roll to either side.'],
        ['Keep rolling', 'Hold the same direction through inverted. Watch for the horizon.'],
        ['Level out', 'Centre roll as the horizon levels and catch the drop with throttle.'],
      ],
    ],
    [
      'POWER<span>LOOP</span>',
      'Under. Over. Under.',
      [
        ['Line up', 'Fly straight under the red bar. Keep the opening centred.'],
        ['Pull up', 'Once you clear the bar, add throttle and pull pitch back.'],
        ['Float over', 'Ease off the throttle as you go inverted. Keep pitching back.'],
        ['Catch it', 'Bring the throttle back in. Level out and pass under the same bar.'],
      ],
    ],
    [
      'SPLIT<span> S</span>',
      'Over. Roll. Return.',
      [
        ['Clear the bar', 'Stay centred. Cross above the 2.2 m bar with room to roll.'],
        ['Half roll', 'Ease off throttle. Roll either way and centre the stick upside down.'],
        ['Pull back', 'Keep roll centred. Pull back on pitch to arc down and face the bar again.'],
        ['Fly out', 'Ease out of pitch as the horizon levels. Add throttle and fly back under the bar.'],
      ],
    ],
    [
      'MATTY<span>FLIP</span>',
      'Over and back under.',
      [
        ['Clear the bar', 'Fly over the bar with enough space to pitch forward.'],
        ['Tip forward', 'Ease off throttle and pitch forward once you clear the bar.'],
        ['Look back', 'Keep pitching forward. Look for the opening as you come around.'],
        ['Back through', 'Catch the rotation and let your momentum carry you backwards under the bar.'],
      ],
    ],
    [
      'INVERTED<span>YAW SPIN</span>',
      'Spin upside down.',
      [
        ['Make room', 'Start level and high enough to give yourself time to recover.'],
        ['Go inverted', 'Ease off throttle. Stop halfway through a flip or roll.'],
        ['Yaw around', 'Hold the inverted attitude while you yaw through one full turn.'],
        ['Recover', 'Centre yaw, rotate back upright and add throttle.'],
      ],
    ],
    [
      'BARANI',
      'Change direction.',
      [
        ['Fly under', 'Line up low and pass under the tall bar.'],
        ['Pull up', 'Add throttle and pull back into a half flip.'],
        ['Half yaw', 'Ease off throttle. Turn through half a yaw spin while inverted.'],
        ['Pull again', 'Pull pitch back again to come upright. Watch for the opening.'],
        ['Back through', 'Level the horizon and slide back under the bar.'],
      ],
    ],
  ];
  function earned(i) {
    const P = fsProg(),
      name = FS_LESSONS[i].name;
    return fsLanded(P, name);
  }
  function saveStars(i, n) {
    const P = fsProg(),
      name = FS_LESSONS[i].name;
    if (n >= fsNeed(name)) {
      P.passed[name] ||= Date.now();
      delete P.land[name];
    } else if (!P.passed[name]) P.land[name] = n;
    store.set('fsProg', P);
  }
  let plParts, lessonName, splitLesson;
  function plBoot(i = 0) {
    academy.index = syllabus.indexOf(FS_LESSONS[i].name);
    if (pl.active) {
      pl.active = false;
      droneMesh.scale.setScalar(1);
      coachGhostHide();
      clearTimeout(coach.retryT);
    }
    lessonName = FS_LESSONS[i].name;
    splitLesson = i === 5;
    plParts = course[i][2];
    Object.assign(pl, {
      i,
      state: 'watch',
      view: 'side',
      speed: 1,
      ghost: false,
      slow: false,
      t: 0,
      playing: false,
      stars: earned(i),
      goal: i ? 3 : 4,
      take: [],
      last: null,
      tries: 0,
      focus: null,
      outcome: null,
      advance: false,
      fitCanvas: null,
      lastCv: null,
    });
    launching = true;
    try {
      fsStart(lessonName, true);
    } finally {
      launching = false;
    }
    if (!coach.fly?.m || !coach.fly?.j?.out?.length || !cgh.at) {
      plRoot.hidden = true;
      document.body.classList.remove('plMode');
      renderCoach();
      return;
    }
    pl.active = true;
    document.body.classList.add('plMode');
    const f = coach.fly;
    const out = f.j.out;

    if (!i) {
      coach.d.streak = pl.stars;
      coach.orbDir = pl.stars % 4 ? store.get('orbDir', 0) : 0;
    }
    pl.end = i ? Math.min(f.m.T, out.at(-1).t + 0.65) : 6.5;
    const u = out[0].t0,
      v = out[0].t;
    pl.cuts = !i
      ? [0, 1, 2.7, 5.3]
      : i <= 3
        ? [0, u, (u + v) / 2, v]
        : i === 7
          ? [0, u, v, out[1].t]
          : i === 8
            ? [0, ...out.slice(1).map((o) => o.t0)]
            : splitLesson
              ? [0, out[1].t0, out[2].t0, out[2].t - 0.14]
              : [0, out[0].t, (out[0].t + out[2].t) * 0.5 - 0.14, out[2].t - 0.49];
    pl.example = Array.from({ length: Math.ceil(pl.end * 100) + 1 }, (_, i) => {
      const t = Math.min(pl.end, i / 100),
        x = cgh.at(t),
        r = f.got.rows[Math.min(i, f.got.rows.length - 1)];
      return { t, pos: x.pos, q: x.q, rc: { thr: r[11], yaw: r[26], pitch: r[25], roll: r[24] } };
    });
    pl.t = i ? pl.cuts[2] + 0.2 : 4.35;
    pl.cover = true;
    pl.cam = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.01, 400);
    plWatch(false, false, true);
  }
  function plSave() {
    if (pl.take.length > 0) {
      pl.focus = null;
      pl.last = pl.take;
      pl.outcome = null;
    }
    pl.take = [];
  }
  function plWatch(last = false, play = true, keep = false) {
    if (mode === 'fly') plSave();
    clearTimeout(coach.retryT);
    coachGhostHide();
    mode = 'lesson';
    pl.state = last && pl.last ? 'review' : 'watch';
    pl.track = pl.state === 'review' ? pl.last : pl.example;
    pl.duration = pl.track.at(-1).t;
    pl.playing = play;
    pl.view = 'side';
    if (!keep) pl.t = 0;
    if (last && pl.focus) {
      pl.t = pl.focus.t;
      pl.playing = false;
    }
    if (!keep) pl.cover = false;
    pl.speed = last ? 0.5 : 1;
    plUI();
  }
  function plSample(rc) {
    if (pl.state !== 'fly' || coach.hold) return;
    pl.ms++;
    if (pl.ms % 10 !== 1 || pl.take.length > 4000) return;
    pl.take.push({ t: (pl.ms - 1) * 0.001, pos: { ...drone.pos }, q: { ...drone.q }, rc: { ...rc } });
  }
  function plStart() {
    if (mode === 'fly') plSave();
    droneMesh.scale.setScalar(1);
    coach.orbNow = null;
    detQ.length = 0;
    acc = 0;
    crashAt = null;
    pl.ms = 0;
    pl.marks = [0];
    pl.focus = null;
    pl.take = [];
    pl.state = 'ready';
    pl.playing = false;
    mode = 'fly';
    camMode = 'fpv';
    coach.called = coach.other = coach.result = null;
    Object.assign(kb, { thr: coach.entry?.thr || 0.35, yaw: 0, pitch: 0, roll: 0 });
    coach.d.help = pl.ghost ? 1 : 0;
    coachRetry(true);
    coachNewTry();
    coach.scale = pl.slow ? 0.5 : 1;
    plUI();
  }
  function plPause() {
    if (mode !== 'fly') return;
    pl.prev = pl.state;
    pl.state = 'pause';
    mode = 'lesson';
    coachGhostHide();
    plUI();
  }
  function plResume() {
    pl.state = pl.prev;
    mode = 'fly';
    plUI();
  }

  function plFly() {
    if (pl.state === 'ready' && !coach.hold) {
      pl.state = 'fly';
      pl.tries++;
      plUI();
    }
    if (pl.state !== 'fly') return;
    const n = coach.last?.done || 0;
    if (pl.marks[n] == null) pl.marks[n] = pl.ms / 1000;
    const live = $('#plLive'),
      text = !pl.i
        ? coach.msg?.match(/^(You're going|That went)/)
          ? coach.msg
          : orbStage(orbK()).text + ' · ' + (coach.orbNow?.laps || 0) + ' complete'
        : pl.i <= 3
          ? n
            ? 'Hold level'
            : lessonName
          : plParts[plMap(n)]?.[0] || 'Fly clear';
    if (live && live.textContent !== text) live.textContent = text;
  }
  function plMap(n) {
    return pl.i <= 3 ? (n ? 3 : 1) : pl.i === 7 ? n + 1 : [4, 6].includes(pl.i) && n === 2 ? 3 : n;
  }
  function plResult(v, how) {
    if (pl.state !== 'fly') return;
    plSave();
    mode = 'lesson';
    pl.state = 'result';
    coachGhostHide();
    coach.result = { v, how };
    const n = coach.last?.done || 0,
      ok = v === 'land',
      k = Math.min(plMap(n), plParts.length - 1),
      step = coach.last?.out?.[n];
    pl.practice = pl.slow;
    pl.advance = ok && !pl.slow;
    if (pl.advance) {
      pl.stars = Math.min(pl.goal, pl.stars + 1);
      saveStars(pl.i, pl.stars);
      if (!pl.i) {
        coach.d.streak = pl.stars;
        if (!orbK()) coach.orbDir = 0;
      }
    }
    let cue = step?.retry && step.msg ? step.msg : plParts[k][1];
    if (!pl.i) cue = orbStage(orbK()).text + '. Centre the pole and keep your distance steady.';
    if (v === 'close') cue = 'Review your exit in FPV before changing your line.';
    if (!ok && pl.last?.length)
      pl.focus = { t: Math.max(0, Math.min(pl.last.at(-1).t - 0.16, (pl.marks[n] ?? 0) + 0.24)), label: plParts[k][0] };
    pl.outcome = ok
      ? [
          pl.slow
            ? 'Clean practice'
            : pl.stars === pl.goal
              ? 'Lesson cleared!'
              : pl.i
                ? lessonName + ' landed!'
                : 'Stage cleared!',
          pl.slow
            ? 'Try the same line at full speed for credit.'
            : pl.stars === pl.goal
              ? 'All stars earned. Fly it again or move on.'
              : pl.i
                ? pl.stars + ' of ${pl.goal} full-speed passes. Keep that rhythm.'
                : orbStage(orbK()).text,
        ]
      : [drone.crashed ? 'Shake it off' : v === 'close' ? 'Worth a look' : 'Try again', cue];
    plUI();
    pilotDeskCue(ok ? 520 : 210);
  }
  function proceed() {
    if (pl.advance && pl.stars === pl.goal)
      return syllabus.indexOf(lessonName) === 21 ? catalog() : acBegin(syllabus.indexOf(lessonName) + 1);
    if (pl.outcome && coach.result?.v === 'land' && pl.practice) pl.slow = false;
    plStart();
  }
  const firstSteps = [
    ['Getting connected', 'Move each control, then let it settle.', 'thr'],
    ['Lift off', 'Raise the throttle gently until you reach the green band.', 'thr'],
    ['Stay afloat', 'Climb into the green band. Hold your height for five seconds.', 'thr'],
    ['Look around', 'Turn right until the orange star is in front of you.', 'yaw'],
    ['Moving forward', 'Tip forward just enough to fly into the lime circle.', 'pitch'],
    ['Side to side', 'Slide right to the marker, then slide back left.', 'roll'],
    ['Touchdown', 'Ease down onto the landing pad. Keep it gentle.', 'down'],
    ['Straight and steady', 'Keep the two rows of lights on either side of you.', 'pitch'],
    ['Through the gap', 'Aim for the centre of the wide blue gate.', 'pitch'],
    ['Make a turn', 'Follow the rings around the post and come back facing home.', 'turn'],
    ['Figure eight', 'Follow the rings around both posts. Cross the middle twice.', 'turn'],
    ['Go low', 'Drop below the orange bar and fly underneath it.', 'down'],
    ['Bring it home', 'Fly through both gates, turn around the post and land on the green pad.', 'turn'],
  ];
  const syllabus = [
    ...firstSteps.map((x) => x[0]),
    'Yaw Spin',
    'Roll',
    'Flip',
    'Orbits',
    'Split S',
    'Powerloop',
    'Matty Flip',
    'Inverted Yaw Spin',
    'Barani',
  ];
  const chapters = ['First flight', 'Finding your wings', 'Freestyle foundations', 'Advanced freestyle'],
    boundsFS = [0, 7, 13, 19, 22];
  const chapterOf = (i) => boundsFS.findLastIndex((n) => n <= i);
  const clampFS = (n, a = -1, b = 1) => Math.min(b, Math.max(a, n));
  const padsFS = { 6: [0, 8], 12: [-3, 7] };
  function coursePlan(i) {
    const route = [],
      boxes = [];
    const point = (x, z, y = 1.5, r = 1.45) => route.push({ x, z, y, r });
    const gate = (x, z, h = 3.6, w = 2.35) => {
      boxes.push(
        [x - w, h / 2, z, 0.18, h, 0.3, 0x13cfee],
        [x + w, h / 2, z, 0.18, h, 0.3, 0x13cfee],
        [x, h, z, 2 * w + 0.18, 0.22, 0.32, h < 2 ? 0xff572b : 0x11cbea],
      );
    };
    const pole = (x, z) => boxes.push([x, 2, z, 0.9, 4, 0.9, 0xff612f]);
    if (i === 4) point(0, 3);
    if (i === 5) {
      point(3.6, 8);
      point(0, 8);
    }
    if (i === 7) {
      point(0, 4);
      point(0, 0);
      point(0, -5);
    }
    if (i === 8) {
      gate(0, 1);
      point(0, 1);
      point(0, -3);
    }
    if (i === 9) {
      pole(0, 0);
      point(2.8, 1);
      point(0, -3);
      point(-2.8, 0);
      point(0, 7);
    }
    if (i === 10) {
      pole(3, 0);
      pole(-3, 0);
      for (const [x, z] of [
        [0, 0],
        [3, -3],
        [6, 0],
        [3, 3],
        [0, 0],
        [-3, -3],
        [-6, 0],
        [-3, 3],
        [0, 0],
      ])
        point(x, z, 1.5, 1.65);
    }
    if (i === 11) {
      gate(0, 0, 1.55);
      point(0, 3, 0.85);
      point(0, 0, 0.85);
      point(0, -3, 0.85);
    }
    if (i === 12) {
      gate(0, 4);
      gate(0, -1);
      pole(-1.5, -5);
      point(0, 4);
      point(0, -1);
      point(1, -5);
      point(-1.5, -8);
      point(-4.3, -5);
      point(-3, 1);
      point(-3, 7, 1.2, 1.85);
    }
    return { route, boxes };
  }
  function makeStudent(i) {
    const { route, boxes } = coursePlan(i),
      p = S.buildDrone(S.PRESETS['Air65 Freestyle']);
    const room = {
      prims: [],
      objs: [],
      spawn: { pos: S.v3(0, i === 1 ? 0.025 : i === 2 ? 0.48 : i === 11 ? 2.15 : 1.55, 8) },
    };
    for (const [x, y, z, w, h, d] of [
      ...boxes,
      [0, 4, -15, 24, 8, 0.2],
      [0, 4, 15, 24, 8, 0.2],
      [-12, 4, 0, 0.2, 8, 30],
      [12, 4, 0, 0.2, 8, 30],
      [0, 8, 0, 24, 0.2, 30],
    ])
      room.prims.push(S.makeBox(S.v3(x, y, z), S.v3(w / 2, h / 2, d / 2)));
    const drone = new S.Drone(p, { ...S.defaultTune(), flightMode: 'angle', angleLimit: 32 }, room);
    drone.armed = true;
    return {
      i,
      route,
      boxes,
      d: drone,
      t: 0,
      hold: 0,
      stage: 0,
      acc: 0,
      bias: 0.43,
      peak: 0,
      low: false,
      high: false,
      flown: false,
    };
  }
  function lessonStep(g, input, help) {
    const { d, i, route } = g,
      dt = 0.001,
      f = d.fwd(),
      r = d.right(),
      vel = d.vel,
      p = d.pos;
    const forward = f.x * vel.x + f.z * vel.z,
      right = r.x * vel.x + r.z * vel.z;
    const axis = (v, speed) => clampFS((v * 3.5 - speed) * 0.48);
    const rise = clampFS((input.thr - 0.5) * 2.45) * 1.65;
    g.bias = clampFS(g.bias + (rise - vel.y) * dt * 0.13, 0.36, 0.55);
    const cmd = help
      ? {
          thr: clampFS(g.bias + (rise - vel.y) * 0.135 + (1 - d.up().y) * 0.22, 0, 0.85),
          pitch: axis(input.pitch, forward),
          roll: axis(input.roll, right),
          yaw: input.yaw * 0.37,
        }
      : input;
    if (help && i === 1 && !g.flown && input.thr <= 0.53) cmd.thr = 0;
    if (help && i === 1 && !g.flown && input.thr > 0.53) g.flown = true;
    const lastZ = p.z,
      sink = -vel.y;
    d.step(cmd, dt);
    g.t += dt;
    const { x, y, z } = d.pos,
      dist = (a, b) => Math.hypot(x - a, z - b),
      flat = Math.hypot(d.vel.x, d.vel.z);
    g.peak = Math.max(g.peak, y);
    const pass = () => {
      g.ok = true;
      g.done = true;
    };
    const miss = (reason) => {
      g.reason = reason;
      g.done = true;
    };
    if (y > 6.7) return miss('You climbed above the course. Ease off throttle as the green band approaches.');
    if (d.crashed || d.brownout || d.up().y < 0.3 || Math.abs(x) > 11.65 || Math.abs(z) > 14.65)
      return miss('Give yourself more room. Slow down before the turn and look for the next ring.');
    if (i === 1 || i === 2) {
      g.hold = y >= 1 && y <= 2.2 ? g.hold + dt : 0;
      if (g.hold >= (i === 1 ? 0.25 : 5)) pass();
    } else if (i === 3) {
      g.hold = f.x > 0.96 && y > 0.35 && y < 3.5 ? g.hold + dt : 0;
      if (g.hold >= 0.35) pass();
    } else if (route[g.stage]) {
      const q = route[g.stage],
        gate = (i === 8 && g.stage === 0) || (i === 11 && g.stage === 1) || (i === 12 && g.stage < 2);
      if (i === 7 && (Math.abs(x) > 1.9 || y > 3))
        return miss('Stay between the lights. A smaller correction will keep you on line.');
      if (gate && lastZ > q.z && z <= q.z) {
        if (Math.abs(x) > 2.17 || y < 0.15 || y > (i === 11 ? 1.36 : 3.4))
          return miss('Line up inside the two blue posts before crossing the gate.');
        g.stage++;
      } else if (!gate && dist(q.x, q.z) < q.r && Math.abs(y - q.y) < (i === 11 ? 0.57 : 1.18)) g.stage++;
      if (g.stage === route.length && i !== 12) {
        if (i === 9 && f.z < 0.5) g.stage--;
        else pass();
      }
    }
    if (y < 0.065 && g.t > 0.25 && i !== 1) {
      if ((i === 6 || i === 12) && g.stage === route.length) {
        if (dist(...padsFS[i]) > 1.95) return miss('Aim for the middle of the green pad before coming down.');
        if (sink > 1.45 || flat > 1.4) return miss('Slow your approach. Lower the throttle a little at a time.');
        if (d.contactThisStep || y < 0.038) pass();
      } else return miss('You touched down early. Add a little throttle to stay off the floor.');
    }
    if (g.t > 100) miss('Take another run. Start with a small stick movement.');
  }

  function fsDemoPilot(g) {
    const i = g.i;
    let d = g.d,
      f = d.fwd(),
      r = d.right(),
      p = d.pos,
      q = g.route[g.stage],
      dx = (q?.x ?? p.x) - p.x,
      dz = (q?.z ?? p.z) - p.z;
    if ((i === 8 && g.stage === 0) || (i === 11 && g.stage === 1) || (i === 12 && g.stage < 2)) dz -= 1.7;
    let target = i === 3 ? Math.PI / 2 : i === 9 || i === 10 || i === 12 ? Math.atan2(dx, -dz) : 0;
    if (i === 12 && !q) {
      dx = -3 - p.x;
      dz = 7 - p.z;
      target = Math.atan2(f.x, -f.z);
    }
    let delta = target - Math.atan2(f.x, -f.z);
    let y = i === 6 ? -0.1 : i === 12 && !q ? (Math.hypot(dx, dz) < 0.5 ? -0.1 : 1.3) : (q?.y ?? 1.55);
    let rc = {
      thr: clampFS(0.5 + (y - p.y) * 0.32, 0.26, 0.86),
      pitch: clampFS((dx * f.x + dz * f.z) * 0.33, -0.76, 0.76),
      roll: clampFS((dx * r.x + dz * r.z) * 0.33, -0.76, 0.76),
      yaw: clampFS(Math.atan2(Math.sin(delta), Math.cos(delta)) * 0.95),
    };
    return rc;
  }

  function fsGym(racing = false) {
    const T = THREE,
      scene = racing ? new T.Group() : new T.Scene(),
      cam = new T.PerspectiveCamera(76, 1, 0.012, 100);
    scene.background = new T.Color(0xeee4d5);
    scene.fog = new T.FogExp2(0xd8d1cb, 0.012);
    scene.add(new T.HemisphereLight(0xfff6e7, 0xbdb9bd, 1.85));
    const sun = new T.DirectionalLight(0xffecd1, 1.7);
    sun.position.set(-5, 10, 6);
    scene.add(sun);
    const cube = new T.BoxGeometry(),
      groups = new Map(),
      materials = new Map();
    function material(c) {
      if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({ color: c }));
      return materials.get(c);
    }
    function block(x, y, z, w, h, d, c, angle = 0) {
      if (!groups.has(c)) groups.set(c, []);
      groups.get(c).push(
        new T.Matrix4()
          .makeRotationZ(angle)
          .scale(new T.Vector3(w, h, d))
          .setPosition(x, y, z),
      );
    }
    function poster(w, h, paint, x, y, z, W, H, ry = 0, rx = 0) {
      const a = document.createElement('canvas');
      a.width = w;
      a.height = h;
      paint(a.getContext('2d'), w, h);
      const t = new T.CanvasTexture(a);
      t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4;
      const m = new T.Mesh(new T.PlaneGeometry(W, H), new T.MeshBasicMaterial({ map: t, transparent: true }));
      m.position.set(x, y, z);
      m.rotation.set(rx, ry, 0);
      scene.add(m);
      return m;
    }
    const teal = 0x155968,
      navy = 0x132f41,
      cream = 0xeee9d6,
      orange = 0xfa5427;
    poster(
      1536,
      1920,
      (c, w, h) => {
        let seed = 33;
        const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
        c.fillStyle = '#975e37';
        c.fillRect(0, 0, w, h);
        for (let x = 0; x < w; x += 16)
          for (let z = -rand() * 180; z < h; z += 190) {
            c.fillStyle = 'hsl(32 52% ' + (61 + rand() * 10) + '%)';
            c.fillRect(x, z, 15.5, 189.2);
            for (let j = 0; j < 14; j++) {
              c.fillStyle = '#74391b15';
              c.fillRect(x + rand() * 15, z + rand() * 140, 0.8, rand() * 46);
            }
          }
        c.lineWidth = 6;
        c.strokeStyle = '#fff2cf';
        c.strokeRect(150, 110, w - 300, h - 220);
        c.fillStyle = '#155968';
        for (const z of [110, h - 410]) c.fillRect(w / 2 - 165, z, 330, 300);
        c.beginPath();
        c.moveTo(150, h / 2);
        c.lineTo(w - 150, h / 2);
        c.stroke();
        c.beginPath();
        c.arc(w / 2, h / 2, 194, 0, 7);
        c.fill();
        c.stroke();
        c.fillStyle = '#fff1d6';
        c.font = '98px Bungee';
        c.textAlign = 'center';
        c.fillText('OPW', w / 2, h / 2 + 36);
        for (let i = 0; i < 6; i++) {
          const z = 120 + i * 315;
          c.fillStyle = '#fff4cd44';
          c.beginPath();
          c.moveTo(0, z);
          c.lineTo(1030, z + 370);
          c.lineTo(1030, z + 555);
          c.lineTo(0, z + 185);
          c.fill();
        }
      },
      0,
      0,
      0,
      24,
      30,
      0,
      -Math.PI / 2,
    );
    for (const side of [-1, 1]) {
      block(12 * side, 4, 0, 0.2, 8, 30, cream);
      block(0, 4, 15 * side, 24, 8, 0.2, teal);
      block(11.86 * side, 1.15, 0, 0.12, 2.3, 30, navy);
      block(11.86 * side, 2.4, 0, 0.12, 0.14, 30, orange);
      block(0, 1, 14.85 * side, 24, 2, 0.12, navy);
      block(0, 2.1, 14.82 * side, 24, 0.12, 0.13, orange);
      for (let z = -12; z <= 12; z += 4) {
        block(11.8 * side, 5, z, 0.14, 3.4, 3.64, 0xa6e7fb);
        for (const y of [3.3, 5, 6.7]) block(11.69 * side, y, z, 0.14, 0.09, 3.7, teal);
        block(11.68 * side, 5, z, 0.15, 3.5, 0.08, teal);
        block(11.74 * side, 4, z - 2, 0.21, 8, 0.18, teal);
        block(5 * side, 7.44, z, 5, 0.09, 0.32, 0xfff8db);
        block(11.7 * side, 1, z, 0.24, 1.96, 3.86, 0x255069);
      }
      poster(
        1536,
        460,
        (c, w, h) => {
          c.translate(160, 0);
          c.transform(1, 0, -0.14, 1, 0, 0);
          c.fillStyle = '#ff5729';
          c.fillRect(20, 208, 870, 20);
          c.font = '164px Bungee';
          c.fillStyle = '#ffefd1';
          c.fillText(racing ? 'CLAPPY' : 'FLIGHT', 15, 178);
          c.fillStyle = '#dbff35';
          c.fillText(racing ? 'GYM' : 'SCHOOL', 15, 402);
          c.setTransform(1, 0, 0, 1, 0, 0);
          if (ART.clappy.naturalWidth) c.drawImage(ART.clappy, 1010, 5, 415, 448);
        },
        0,
        4.75,
        14.72 * side,
        14.6,
        4.4,
        side === -1 ? 0 : Math.PI,
      );
      for (const x of [-10, 10])
        for (let j = 0; j < 4; j++) block(x, 3.1 + j * 0.9, side * 14.76, 1.45, 0.4, 0.1, j === 3 ? orange : cream, 0.28);
    }
    block(0, 8, 0, 24, 0.2, 30, navy);
    for (let z = -14; z <= 14; z += 4) {
      block(0, 7.34, z, 24, 0.19, 0.16, teal);
      for (let x = -11; x < 12; x += 2) block(x, 7.62, z, 2, 0.08, 0.1, cream, x % 4 === 1 ? 0.25 : -0.25);
    }
    for (const [color, mats] of groups) {
      const obj = new T.InstancedMesh(cube, material(color), mats.length);
      mats.forEach((m, i) => obj.setMatrixAt(i, m));
      scene.add(obj);
    }
    if (racing) return scene;
    const star = poster(
      256,
      256,
      (c) => {
        c.fillStyle = '#ff5126';
        c.beginPath();
        c.arc(128, 128, 126, 0, 7);
        c.fill();
        c.fillStyle = '#fff4d8';
        c.font = '190px sans-serif';
        c.textAlign = 'center';
        c.fillText('★', 128, 192);
      },
      11.42,
      1.6,
      8,
      2.4,
      2.4,
      -Math.PI / 2,
    );
    const pad = poster(
      512,
      512,
      (c) => {
        c.fillStyle = '#143e47';
        c.beginPath();
        c.arc(256, 256, 251, 0, 7);
        c.fill();
        c.strokeStyle = '#d9ff36';
        c.lineWidth = 24;
        c.stroke();
        c.fillStyle = c.strokeStyle;
        c.font = '225px Bungee';
        c.textAlign = 'center';
        c.fillText('H', 256, 340);
      },
      0,
      0.013,
      8,
      4,
      4,
      0,
      -Math.PI / 2,
    );
    const ring = new T.Mesh(new T.TorusGeometry(1, 0.043, 7, 48), new T.MeshBasicMaterial({ color: 0xdcff32 }));
    const shadow = new T.Mesh(new T.RingGeometry(0.8, 0.89, 48), new T.MeshBasicMaterial({ color: 0xdfff44 }));
    shadow.rotation.x = -Math.PI / 2;
    scene.add(ring, shadow);
    const stuff = new T.Group();
    scene.add(stuff);
    function setup(g) {
      stuff.clear();
      star.visible = g.i === 3;
      pad.visible = !!padsFS[g.i];
      if (pad.visible) pad.position.set(padsFS[g.i][0], 0.013, padsFS[g.i][1]);
      const add = (x, y, z, w, h, d, c) => {
        const m = new T.Mesh(cube, material(c));
        m.position.set(x, y, z);
        m.scale.set(w, h, d);
        stuff.add(m);
      };
      for (const a of g.boxes) {
        add(...a);
        if (a[4] === 4) for (let y = 0.4; y < 4; y += 0.85) add(a[0], y, a[2], 0.92, 0.26, 0.92, cream);
      }
      if (g.i === 7)
        for (let z = -6; z < 9; z += 1.5) for (let x of [-1.9, 1.9]) add(x, 0.02, z, 0.19, 0.035, 0.86, 0xc6ff26);
      if (g.i === 1 || g.i === 2)
        for (const x of [-2.5, 2.5]) {
          add(x, 1.6, 4, 0.14, 3.2, 0.14, navy);
          add(x, 1.6, 4, 0.18, 1.2, 0.18, 0xc1ff1d);
        }
    }
    function paint(g) {
      const pos = g.d.pos,
        q = g.d.q,
        goal = g.route[g.stage];
      cam.position.set(pos.x, pos.y + 0.032, pos.z);
      cam.quaternion.set(q.x, q.y, q.z, q.w);
      cam.aspect = innerWidth / innerHeight;
      cam.fov = Math.min(102, Math.max(70, 107 / cam.aspect));
      cam.updateProjectionMatrix();
      ring.visible = shadow.visible = !!goal;
      if (goal) {
        ring.position.set(goal.x, goal.y, goal.z);
        ring.lookAt(pos.x, goal.y, pos.z);
        ring.scale.setScalar(g.i === 11 ? 0.51 : 0.93);
        shadow.position.set(goal.x, 0.02, goal.z);
      }
      renderer.setRenderTarget(null);
      renderer.render(scene, cam);
    }
    return { paint, setup };
  }

  const academy = {
    on: false,
    state: 'list',
    index: 0,
    gym: null,
    current: null,
    help: store.get('learnAssist', true),
    held: {},
    time: 0,
    dirty: true,
  };
  const fsDone = (i) => (i < 13 ? store.get('learn.' + i, false) : earned(fsIndex(syllabus[i])) >= (i === 16 ? 4 : 3));
  const fsResume = () => {
    const j = syllabus.findIndex((n, k) => !fsDone(k));
    return j < 0 ? 0 : j;
  };
  const acButton = (key, label, cls = '') => `<button class="${cls}" data-ac="${key}">${label}</button>`;
  const acHeader = () =>
    `<header><div class="plMark">OP<span>W</span></div>${acButton('list', 'Lessons', 'sel')}<b>Flight School</b><span style="flex:1"></span>${acButton('device', inputCfg.mode + ' · Controls', 'link')}</header>`;
  const acTag = (n) => String(n + 1).padStart(2, '0');
  function acEnter() {
    if (!academy.on) {
      if (pl.active) {
        clearTimeout(coach.retryT);
        coachGhostHide();
        droneMesh.scale.setScalar(1);
        pl.active = false;
        if (coach.on) coachStop(false);
      }
      mode = 'lesson';
      drone.armed = false;
      show(null);
      plRoot.hidden = false;
      document.body.classList.add('plMode');
      academy.on = true;
      academy.gym ??= fsGym();
    }
    academy.dirty = true;
    academy.hold = 0;
    academy.lock = 0;
    academy.held = {};
  }
  function acList(ch = chapterOf(academy.index)) {
    acEnter();
    const a = academy;
    a.state = 'list';
    a.ch = ch;
    const id = fsResume(),
      done = syllabus.filter((_, i) => fsDone(i)).length,
      all = done === 22;
    plRoot.className = 'academy menu';
    plRoot.innerHTML = `<div class="acDesk">
 <div class="acTop">${standalone ? '' : acButton('exit', '‹ Home', 'link')}<div class="plMark">OP<span>W</span></div><strong>FLIGHT SCHOOL</strong><span></span>${acButton('device', inputCfg.mode + ' · Controls', 'link')}</div>
 <div class="acBanner"><div><small>${all ? 'ALL 22 LESSONS COMPLETE' : done ? 'UP NEXT   /   ' + chapters[chapterOf(id)].toUpperCase() : 'NEW PILOT   /   START HERE'}</small><h2>${all ? 'Certified pilot' : syllabus[id]}</h2>
 ${acButton('start' + id, all ? 'Fly again' : done ? 'Continue' : 'Start flying', 'go')}</div><img src="${ART.clappy.src}" alt="Clappy"><div class="acMark">${done}<span> / 22</span><small>LESSONS</small></div></div>
 <nav>${chapters.map((n, k) => acButton('tab' + k, '<small>0' + (k + 1) + '</small> ' + n, k === ch ? 'sel' : '')).join('')}</nav>
 <div class="acGrid">${syllabus.map((n, i) => (chapterOf(i) === ch ? acButton('start' + i, `<small>${acTag(i)}</small> ${n} <i>${fsDone(i) ? '✓' : i > 12 && earned(fsIndex(n)) ? earned(fsIndex(n)) + ' ★' : '›'}</i>`, i === id ? 'recommended' : '') : '')).join('')}</div>
 </div>`;
  }
  function acHint(i) {
    const axis = firstSteps[i][2],
      key = inputCfg.mode === 'keyboard';
    const stick = (k) => {
      const idx = STICK_MODES[stickMode()].indexOf(k);
      return (idx < 2 ? 'Left' : 'Right') + ' stick ' + (idx % 2 ? '↑ ↓' : '← →');
    };
    const axisName = axis === 'down' ? 'thr' : axis === 'turn' ? 'yaw' : axis;
    return key
      ? {
          thr: 'W up · S down',
          yaw: 'A left · D right',
          pitch: '↑ forward · ↓ back',
          roll: '← slide left · → slide right',
          down: 'S down · W up',
          turn: '↑ forward · A / D turn',
        }[axis]
      : stick(axisName) + (axis === 'turn' ? ' · Forward with pitch' : '');
  }
  function acBegin(i, phase = 'intro') {
    if (i >= 22) return acList(3);
    if (i >= 13) {
      academy.on = false;
      academy.index = i;
      return startTrick(fsIndex(syllabus[i]));
    }
    acEnter();
    const a = academy;
    a.index = i;
    a.state = phase;
    a.time = 0;
    a.probe = 0;
    a.neutral = false;
    a.axisSeen = false;
    a.thr = i === 1 ? 0 : 0.5;
    a.current = makeStudent(i);
    a.gym.setup(a.current);
    a.gym.paint(a.current);
    acUI();
  }
  function acUI() {
    const a = academy,
      i = a.index,
      g = a.current,
      s = a.state;
    a.hold = a.lock = 0;
    a.dirty = true;
    if (s === 'list') return acList(a.ch);
    const [name, hint] = firstSteps[i],
      intro = s === 'intro',
      result = s === 'result',
      paused = s === 'pause',
      demo = s === 'demo',
      ready = s === 'ready';
    plRoot.className = 'academy ' + s;
    if (s === 'fly' || demo) {
      plRoot.innerHTML = `<div class="acLive"><div><small>${demo ? 'DEMO' : acTag(i) + ' / ' + name}</small><strong id="acCue"></strong><div id="acMeter"></div></div>${acButton(demo ? 'try' : 'pause', demo ? 'My turn' : 'Pause', demo ? 'go' : '')}</div><div id="acAim"></div><div class="acFoot"><div><small id="acKeys"></small><span id="acHeight"></span></div><canvas id="acRadio" width="230" height="102"></canvas></div>`;
      return;
    }
    let title = intro
      ? name
      : paused
        ? 'Take five'
        : ready
          ? 'Ready?'
          : s === 'check'
            ? 'Control check'
            : g.ok
              ? i === 6
                ? 'First flight complete!'
                : i === 12
                  ? 'Wings earned!'
                  : 'Nailed it!'
              : 'Try again';
    const next = i + 1;
    let line = intro
      ? hint
      : paused
        ? 'Your flight is paused.'
        : ready
          ? inputCfg.mode === 'keyboard'
            ? 'Press Space or select Fly.'
            : i === 1
              ? 'Lower your throttle and centre the other controls.'
              : 'Set throttle halfway and centre the other controls.'
          : s === 'check'
            ? ''
            : g.ok
              ? i === 12
                ? 'Next up, Yaw Spin at Clappy Park. Freestyle uses your regular flight settings.'
                : 'Up next · ' + syllabus[next]
              : g.reason;
    let actions = intro
      ? acButton('try', i ? 'Let’s fly' : 'Check controls', 'go') + (i ? acButton('demo', 'Watch first') : '')
      : s === 'check'
        ? acButton('device', 'Set up controls')
        : paused
          ? acButton('resume', 'Resume', 'go') + acButton('try', 'Retry')
          : ready
            ? acButton('launch', 'Fly', 'go')
            : g.ok
              ? acButton('next', 'Continue', 'go') + acButton('try', 'Retry')
              : acButton('try', 'Retry', 'go') + (i ? acButton('demo', 'Watch first') : '');
    plRoot.innerHTML =
      acHeader() +
      `<section class="acCard"><img src="${ART.clappy.src}" alt=""><small>${chapters[chapterOf(i)]} &nbsp; / &nbsp; ${acTag(i)}</small><h2>${title}</h2><p id="acText">${esc(line)}</p>
 ${intro || ready || s === 'check' ? '<canvas id="acRadio" width="264" height="115"></canvas><strong id="acTip">' + (i ? acHint(i) : '') + '</strong>' : ''}
 <div class="acActions">${actions}</div>
 ${intro && i ? acButton('help', a.help ? 'Assist on · Auto brake + hover' : 'Assist off · Angle mode', 'link') : ''}
 ${result && inputCfg.mode !== 'keyboard' ? `<small id="acHold">${g.ok ? 'Sticks in to continue · Out to retry' : 'Hold sticks out to retry'}</small>` : ''}
 </section>`;
  }
  function acAction(k) {
    const a = academy;
    if (k.startsWith('start')) return acBegin(+k.slice(5));
    if (k.startsWith('tab')) return acList(+k.slice(3));
    if (k === 'exit') return exitCampus();
    if (k === 'list') return acList();
    if (k === 'next') return acBegin(a.index + 1);
    if (k === 'help') {
      a.help = !a.help;
      store.set('learnAssist', a.help);
      return acUI();
    }
    if (k === 'device') {
      a.held = {};
      plRoot.hidden = true;
      openControls();
      return;
    }
    if (k === 'demo') return acBegin(a.index, 'demo');
    if (k === 'try') return acBegin(a.index, a.index === 0 ? 'check' : inputCfg.mode === 'keyboard' ? 'fly' : 'ready');
    if (k === 'launch' && !acReady(fsSticks())) return;
    if (k === 'resume' && inputCfg.mode !== 'keyboard' && !fsSticks()) return acAction('device');
    if (k === 'launch' || k === 'resume') {
      a.state = 'fly';
      a.held = {};
      acUI();
    }
    if (k === 'pause') {
      a.state = 'pause';
      a.held = {};
      acUI();
    }
  }
  function acReady(rc) {
    return (
      !!rc &&
      (inputCfg.mode === 'keyboard' ||
        ((academy.index === 1 ? rc.thr < 0.1 : Math.abs(rc.thr - 0.5) < 0.1) &&
          Math.max(Math.abs(rc.pitch), Math.abs(rc.roll), Math.abs(rc.yaw)) < 0.16))
    );
  }
  function acFinish() {
    const a = academy;
    a.state = 'result';
    if (a.current.ok) store.set('learn.' + a.index, true);
    pilotDeskCue(a.current.ok ? 550 : 215);
    a.last = 0;
    acUI();
  }
  function acCue(g) {
    const { i, d, stage, route } = g,
      q = route[stage],
      p = d.pos;
    if (i <= 2)
      return p.y < 1
        ? 'A little more throttle'
        : p.y > 2.2
          ? 'Ease down gently'
          : i === 2
            ? 'Hold steady · ' + Math.min(5, g.hold).toFixed(1) + ' / 5 s'
            : 'Hold it there!';
    if (i === 3) return d.fwd().x > 0.96 ? 'Centre yaw' : d.fwd().z < 0 ? 'Turn right to the star' : 'Turn left to the star';
    if (i === 6 || (i === 12 && !q)) {
      const dx = padsFS[i][0] - p.x,
        dz = padsFS[i][1] - p.z;
      const fw = d.fwd(),
        rt = d.right(),
        ahead = dx * fw.x + dz * fw.z,
        across = dx * rt.x + dz * rt.z;
      if (Math.hypot(dx, dz) > 1.4)
        return Math.abs(across) > Math.abs(ahead)
          ? across > 0
            ? 'Slide right to the pad'
            : 'Slide left to the pad'
          : ahead > 0
            ? 'Move forward to the pad'
            : 'Back up to the pad';
      if (Math.hypot(d.vel.x, d.vel.z) > 1.25) return 'Slow down over the pad';
      return p.y < 0.48 ? 'Softly now · ease down' : 'Lower the throttle gently';
    }
    if (i === 5) return stage ? 'Slide left to the start' : 'Slide right';
    if (i === 11 && p.y > 1.34) return 'Descend below 1.3 m';
    if (q && Math.abs(p.y - q.y) > 1) return p.y > q.y ? 'Come down a little' : 'Add a little throttle';
    return i === 4
      ? 'Fly forward'
      : i === 7
        ? 'Stay between the lights'
        : i === 8
          ? 'Fly through the blue gate'
          : i === 11
            ? 'Stay low through the opening'
            : 'Follow the ring · ' + (stage + 1) + ' / ' + route.length;
  }
  function acTick(dt) {
    const a = academy,
      g = a.current,
      i = a.index;
    if (plRoot.hidden || document.hidden || a.state === 'list') return;
    if (a.dirty) {
      a.gym.paint(g);
      a.dirty = false;
    }
    const isKey = inputCfg.mode === 'keyboard',
      h = a.held,
      raw = isKey
        ? {
            thr: h.KeyW ? 0.95 : h.KeyS ? 0.05 : 0.5,
            yaw: +!!h.KeyD - !!h.KeyA,
            pitch: +!!h.ArrowUp - !!h.ArrowDown,
            roll: +!!h.ArrowRight - !!h.ArrowLeft,
          }
        : fsSticks();
    const radio = $('#acRadio');
    a.time += dt;
    if (a.state === 'result') {
      if (isKey || !raw) return;
      const map = STICK_MODES[stickMode()],
        left = raw[map[0]],
        right = raw[map[2]],
        side = left > 0.68 && right < -0.68 ? 1 : left < -0.68 && right > 0.68 ? -1 : 0;
      if (!a.lock) {
        if (side !== a.last) a.hold = 0;
        a.last = side;
        a.hold = side ? a.hold + dt : 0;
        if (a.hold > 0.6) {
          a.lock = side;
          $('#acHold').textContent = 'Centre sticks to confirm';
        }
      } else if (Math.max(Math.abs(raw.yaw), Math.abs(raw.roll), Math.abs(raw.pitch)) < 0.16)
        acAction(a.lock > 0 && g.ok ? 'next' : 'try');
      return;
    }
    if (a.state === 'pause') return;
    if (a.state === 'check') {
      const axes = ['thr', 'yaw', 'pitch', 'roll'],
        k = axes[a.probe];
      $('#acText').textContent = !raw
        ? 'No controller detected. Connect a radio or choose Keyboard.'
        : a.axisSeen
          ? 'Release the key or return the stick to rest.'
          : ['Raise the throttle.', 'Turn left or right.', 'Tip forward.', 'Slide to either side.'][a.probe];
      $('#acTip').textContent = raw ? acHint([1, 3, 4, 5][a.probe]) + ' · ' + (a.probe + 1) + ' / 4' : 'Open Controls below';
      if (!raw) {
        a.neutral = false;
        a.axisSeen = false;
        return;
      }
      drawSticks(radio, raw, [], {});
      const idle = k === 'thr' ? raw.thr < 0.56 : Math.abs(raw[k]) < 0.15;
      if (!a.axisSeen && idle) a.neutral = true;
      if (a.neutral && (k === 'thr' ? raw.thr > 0.66 : k === 'pitch' ? raw.pitch > 0.35 : Math.abs(raw[k]) > 0.35))
        a.axisSeen = true;
      if (a.axisSeen && idle) {
        a.probe++;
        a.axisSeen = a.neutral = false;
        if (a.probe === 4) {
          g.ok = true;
          acFinish();
        }
      }
      return;
    }
    if (a.state === 'ready') {
      const ok = acReady(raw);
      plRoot.querySelector('[data-ac=launch]').disabled = !ok;
      if (!raw) $('#acText').textContent = 'Connect your controller or choose Keyboard in Controls.';
      else {
        drawSticks(radio, raw, [], {});
        $('#acText').textContent = ok
          ? 'You’re set. Select Fly.'
          : i === 1
            ? 'Lower throttle and centre your other controls.'
            : 'Set throttle halfway and centre your other controls.';
      }
      return;
    }
    if (a.state === 'intro') {
      let v = 0.72 * Math.max(0, Math.sin(a.time * 2.6)),
        r = { thr: 0.5, pitch: 0, yaw: 0, roll: 0 };
      if (i === 1 || i === 2 || !i) r.thr = 0.22 + 0.74 * v;
      else if (i === 6 || i === 11) r.thr -= 0.52 * v;
      else if (i === 3) r.yaw = v;
      else if (i === 5) r.roll = v;
      else {
        r.pitch = v;
        if ([9, 10, 12].includes(i)) r.yaw = 0.4 * v;
      }
      drawSticks(radio, r, [], {});
      return;
    }
    const demo = a.state === 'demo';
    if (!demo && !raw) return acAction('pause');
    if (!demo && isKey) {
      if (a.help) raw.thr = h.KeyW ? 0.84 : h.KeyS ? 0.27 : 0.5;
      else {
        a.thr = clampFS(a.thr + dt * 0.4 * (+!!h.KeyW - !!h.KeyS), 0, 1);
        raw.thr = a.thr;
      }
      raw.yaw *= 0.58;
      raw.pitch *= 0.76;
      raw.roll *= 0.76;
    }
    if (!demo && !isKey && a.help) {
      for (const k of ['pitch', 'roll', 'yaw']) if (Math.abs(raw[k]) < 0.06) raw[k] = 0;
      if (Math.abs(raw.thr - 0.5) < 0.075) raw.thr = 0.5;
    }
    g.acc += Math.min(0.06, dt) * (demo ? 0.78 : 1);
    let input = demo ? fsDemoPilot(g) : raw;
    while (g.acc >= 0.001 && !g.done) {
      if (demo) input = fsDemoPilot(g);
      lessonStep(g, input, demo || a.help);
      g.acc -= 0.001;
    }
    a.gym.paint(g);
    if (g.done) {
      if (demo) return acBegin(i);
      return acFinish();
    }
    drawSticks(radio, input, [], {});
    $('#acCue').textContent = acCue(g);
    $('#acMeter').style.width =
      (i === 2 ? g.hold / 5 : g.route.length ? g.stage / g.route.length : clampFS(g.d.pos.y / 2.2, 0, 1)) * 100 + '%';
    $('#acHeight').textContent = g.d.pos.y.toFixed(1) + ' m  ·  ' + (a.help || demo ? 'Assisted' : 'Angle') + '  ·  R retry';
    $('#acKeys').textContent = demo ? 'WATCH CLAPPY' : i === 12 && g.stage === g.route.length ? acHint(6) : acHint(i);
    const aim = $('#acAim'),
      p = g.d.pos,
      q = g.route[g.stage] || (i === 3 ? { x: 12, z: 8 } : null);
    if (q) {
      const x = q.x - p.x,
        z = q.z - p.z,
        F = g.d.fwd(),
        R = g.d.right(),
        ang = Math.atan2(x * R.x + z * R.z, x * F.x + z * F.z);
      const slide = i === 5;
      aim.textContent =
        Math.hypot(x, z) < 0.85
          ? ''
          : Math.abs(ang) > 0.62
            ? ang < 0
              ? '◀  ' + (slide ? 'Slide' : 'Left')
              : (slide ? 'Slide' : 'Right') + '  ▶'
            : '';
      aim.style.left = ang < 0 ? '14%' : '86%';
    }
  }
  plRoot.addEventListener('click', (e) => {
    let k = e.target.closest('[data-ac]')?.dataset.ac;
    if (k) acAction(k);
  });
  function acKeys(e) {
    const a = academy;
    if (!a.on || plRoot.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === 'Tab' || (e.code === 'Enter' && e.target.tagName === 'BUTTON')) return;
    e.stopImmediatePropagation();
    if (e.type === 'keyup') {
      delete a.held[e.code];
      return;
    }
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    a.held[e.code] = true;
    if (e.code === 'Escape' && a.state === 'list' && !standalone) return exitCampus();
    if (e.code === 'Escape') return acAction(a.state === 'fly' ? 'pause' : a.state === 'pause' ? 'resume' : 'list');
    if (e.code === 'KeyR' && a.state !== 'list') return acAction('try');
    if (e.code === 'Space')
      acAction(
        {
          result: a.current?.ok ? 'next' : 'try',
          intro: 'try',
          demo: 'try',
          pause: 'resume',
          ready: 'launch',
          fly: 'pause',
          list: 'start' + fsResume(),
        }[a.state] || 'none',
      );
  }
  for (const type of ['keydown', 'keyup']) window.addEventListener(type, acKeys, true);
  addEventListener('blur', () => {
    academy.held = {};
    if (academy.on && academy.state === 'fly') acAction('pause');
  });
  addEventListener('resize', () => {
    academy.dirty = true;
  });

  function catalog() {
    acList(chapterOf(syllabus.indexOf(lessonName)));
  }
  const plBtn = (a, c, k = '', extra = '') => `<button data-pl="${a}" class="${k}" ${extra}>${c}</button>`;
  function plUI() {
    pl.pull = null;
    const watch = ['watch', 'review'].includes(pl.state),
      rev = pl.state === 'review',
      flying = pl.state === 'fly',
      ready = pl.state === 'ready',
      pause = pl.state === 'pause';
    plRoot.className = pl.state + ' ' + (watch ? pl.view : '');
    const star = `<div class="plStars" aria-label="${pl.stars} of ${pl.goal} full-speed passes">${Array.from(
      { length: pl.goal },
      (_, i) => i + 1,
    )
      .map((n) => `<i class="${n <= pl.stars ? 'got' : ''}"></i>`)
      .join('')}</div>`;
    const top = `<header><div class="plMark">OP<span>W</span></div><b>TRICK PARK</b>${plBtn('switch', 'Lessons ▾', 'sel')} ${star} ${plBtn('controls', inputCfg.mode + ' · Controls', 'link')}</header>`;
    const action =
      plBtn('fly', pl.tries ? 'Try again' : 'My turn', 'go') + (pl.last && !rev ? plBtn('last', 'Last run', 'link') : '');
    const help = `<div class="assists">${plBtn('ghost', 'Ghost ' + (pl.ghost ? 'on' : 'off'), pl.ghost ? 'sel' : '')}${plBtn('slow', pl.slow ? '½ speed' : 'Full speed', pl.slow ? 'sel' : '')}</div>`;
    const prompt =
      inputCfg.mode === 'keyboard'
        ? 'W / S throttle · Down arrow pulls back · A / D yaw · Left / Right roll'
        : 'Move a stick to launch · Start near hover throttle';
    if (watch) {
      plRoot.innerHTML = `${top}
 <canvas id="plLine"></canvas>
 <section class="plPaper">
 <div class="plBadge">${rev ? 'YOUR REPLAY' : 'FLIGHT SCHOOL'} &nbsp; / &nbsp; ${'0' + (pl.i + 1)}</div>
 <h1 class="l${pl.i}">${course[pl.i][0]}</h1>
 <img alt="" src="${ART.clappy.src}">
 <div class="plInk">${rev ? 'Your line' : course[pl.i][1]}</div>
 ${rev ? `<p>${esc(pl.outcome?.[1] || 'Use the slider to check your line from either view.')}</p>` : `<div class="plParts">${plParts.map(([h], i) => plBtn('part' + i, `<small>0${i + 1}</small>${h}`)).join('')}</div>`}
 <div class="plActions">${action}</div>
 </section>
 <div class="plViews">${plBtn('side', 'Side', pl.view === 'side' ? 'sel' : '')}${plBtn('fpv', 'FPV', pl.view === 'fpv' ? 'sel' : '')}</div>
 <div class="plCue"><b id="plStep"></b><span id="plTip"></span></div>
 <div class="plPlayer">
 ${plBtn('play', pl.playing ? 'Pause' : 'Play', 'play')}
 ${plBtn('speed', pl.speed === 1 ? '1×' : '0.5×', 'rate')}
 <div class="plScrub"><div><span>${rev ? 'YOUR RUN' : 'OPW DEMO'} &nbsp; / &nbsp; ${rev ? 'Recorded inputs' : 'Illustrative inputs'}</span><b id="plTime"></b></div><input id="plSeek" aria-label="Replay time" type="range" min="0" max="${pl.duration}" step=".001" value="${pl.t}"></div>
 <canvas id="plRadio" width="218" height="94"></canvas>
 ${rev ? plBtn('demo', 'Demo', 'link') : ''}
 ${plBtn('fly', 'My turn', 'go mini')}
 </div>`;
      pl.lastStage = -1;
      plPaint();
    } else if (flying) {
      plRoot.innerHTML = `<div id="plLive"></div><div class="plHint">${pl.slow ? 'HALF SPEED · ' : ''}R &nbsp; Retry &nbsp; / &nbsp; Esc &nbsp; Pause</div>`;
    } else {
      const title = ready ? 'Your line' : pause ? 'Take five' : pl.outcome[0];
      const cue = ready ? prompt : pause ? 'Resume where you left off or take another run.' : pl.outcome[1];
      plRoot.innerHTML = `${top}<section class="plStrip"><small>${pl.state === 'result' ? 'ATTEMPT ' + String(pl.tries).padStart(2, '0') : lessonName.toUpperCase()} &nbsp; / &nbsp; ${pl.slow ? 'PRACTICE · HALF SPEED' : pl.i ? '3 FULL-SPEED PASSES' : orbStage(orbK()).text}</small><h2>${title}</h2><p>${esc(cue)}</p>
 <div class="plActions">${ready ? plBtn('launch', 'Launch', 'go') : pause ? plBtn('resume', 'Resume', 'go') : pl.advance || coach.result?.v === 'land' ? plBtn('next', pl.practice ? 'Full speed' : pl.stars === pl.goal ? (pl.i === 8 ? 'Lessons' : 'Next lesson') : pl.i ? 'Next pass' : 'Next stage', 'go') + plBtn('fly', 'Retry · R') : plBtn('fly', 'Retry · R', 'go')}
 ${!ready && pl.last ? plBtn('last', 'Replay') : ''}${plBtn('demo', 'Watch demo')}${pause ? plBtn('fly', 'Reset') : ''}</div>
 ${pause ? '' : help}</section>`;
    }
  }
  function plPaint() {
    const stage = pl.cuts.reduce((n, t, i) => (pl.t >= t ? i : n), 0),
      rev = pl.state === 'review';
    if (stage !== pl.lastStage) {
      pl.lastStage = stage;
      plRoot.querySelectorAll('.plParts button').forEach((b, k) => b.classList.toggle('hot', k === stage));
      $('#plStep').textContent = rev ? pl.focus?.label || 'Your line' : plParts[stage][0];
      $('#plTip').textContent = rev
        ? pl.focus
          ? 'Review point at ' + pl.focus.t.toFixed(2) + ' s · Play or scrub to compare your inputs.'
          : 'Scrub through the turn or switch to FPV.'
        : plParts[stage][1];
    }
    $('#plSeek').value = pl.t;
    $('#plTime').textContent = pl.t.toFixed(2) + ' / ' + pl.duration.toFixed(2) + ' s';
    const sample = pl.track[Math.min(pl.track.length - 1, Math.round(pl.t * 100))];
    drawSticks($('#plRadio'), sample.rc, [], {});
  }
  function plRetryTick(dt) {
    const canRetry = pl.state === 'result' || pl.state === 'review' || (pl.state === 'watch' && pl.tries);
    const P = prof(),
      pad = canRetry && P && !plRoot.hidden && !document.hidden && readPad();
    const valid =
      pad && pad.connected !== false && ['yaw', 'pitch', 'roll'].every((k) => Number.isFinite(pad.axes[P.axes[k].i]));
    let bar = $('#plHold');
    if (!valid) {
      bar?.remove();
      pl.pull = null;
      return false;
    }
    if (!bar) {
      plRoot.insertAdjacentHTML('beforeend', '<div id="plHold"><i></i><span></span><i></i><b></b></div>');
      bar = $('#plHold');
    }
    const id = inputCfg.mode + ':' + pad.index + ':' + pad.id;
    if (pl.pull?.id !== id) pl.pull = { id, held: 0, release: 0, locked: false };
    const h = pl.pull,
      yaw = axisVal(pad, P.axes.yaw),
      roll = axisVal(pad, P.axes.roll),
      pitch = axisVal(pad, P.axes.pitch);
    const dir = yaw > 0.65 && roll < -0.65 ? 1 : yaw < -0.65 && roll > 0.65 ? -1 : 0;
    if (!h.locked) {
      if (dir !== h.dir) {
        h.held = 0;
        h.dir = dir;
      }
      h.held = dir ? Math.min(0.65, h.held + dt) : 0;
      if (h.held >= 0.65) {
        h.locked = true;
        pilotDeskCue(470);
      }
    } else {
      h.release = Math.max(Math.abs(yaw), Math.abs(roll), Math.abs(pitch)) < 0.17 ? h.release + dt : 0;
      if (h.release >= 0.1) {
        pl.pull = null;
        if (h.dir > 0) proceed();
        else plStart();
        return true;
      }
    }
    const msg = h.locked ? 'Centre sticks to confirm' : 'Hold in · Proceed / Out · Retry';
    if (bar.children[1].textContent !== msg) bar.children[1].textContent = msg;
    bar.classList.toggle('locked', h.locked);
    bar.lastElementChild.style.transform = 'scaleX(' + h.held / 0.65 + ')';
    return false;
  }
  addEventListener('blur', () => {
    pl.pull = null;
  });
  document.addEventListener('visibilitychange', () => {
    pl.pull = null;
  });

  function plFrame(dt) {
    if (plRetryTick(dt)) return fpvCam;
    if (pl.state === 'result' || pl.state === 'pause') return fpvCam;
    if (pl.playing) {
      pl.t = Math.min(pl.t + dt * pl.speed, pl.duration);
      if (pl.t >= pl.duration) {
        pl.playing = false;
        $('#pl [data-pl=play]').textContent = 'Play';
      }
    }
    plPaint();
    const x = pl.t * 100,
      i = Math.min(Math.floor(x), pl.track.length - 1),
      a = pl.track[i],
      b = pl.track[i + 1] || a;
    const v = (o) => new THREE.Vector3(o.x, o.y, o.z),
      q = (o) => new THREE.Quaternion(o.x, o.y, o.z, o.w);
    const p = v(a.pos).lerp(v(b.pos), x - i),
      rot = q(a.q).slerp(q(b.q), x - i);
    const cam = pl.cam;
    cam.aspect = innerWidth / innerHeight;
    droneMesh.position.copy(p);
    droneMesh.quaternion.copy(rot);
    droneMesh.visible = pl.view === 'side';
    droneMesh.scale.setScalar(pl.state === 'review' ? 2.4 : 3.7);
    if (pl.view === 'fpv') {
      cam.zoom = 1;
      cam.clearViewOffset();
      pl.fitCanvas = null;
      cam.fov = fpvCam.fov;
      cam.position.copy(p).add(v(droneLens || params.camPos).applyQuaternion(rot));
      cam.quaternion
        .copy(rot)
        .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (tune.camTilt * Math.PI) / 180));
      cam.updateProjectionMatrix();
      return cam;
    }
    const cv = $('#plLine'),
      ctx = cv.getContext('2d');
    const W = innerWidth,
      H = innerHeight,
      mobile = W < 760;
    if (pl.fitCanvas !== cv || W !== cv.width || H !== cv.height) {
      pl.fitCanvas = cv;
      const pts = pl.track.map((s) => v(s.pos));
      if (coach.stn === 'open')
        for (const d of [-1, 1]) pts.push(pts[0].clone().add(new THREE.Vector3(d * 0.85, d * 0.8, d * 0.4)));
      if (['bar', 'big'].includes(coach.stn))
        for (const z of [-13.3, -10.7]) pts.push(new THREE.Vector3(splitLesson ? -62 : -68, splitLesson ? 2.2 : 3, z));
      const box = new THREE.Box3().setFromPoints(pts),
        target = box.getCenter(new THREE.Vector3());
      const dist = Math.max(6, box.max.z - target.z + 4);
      cam.position.copy(target).add(new THREE.Vector3(dist * 0.32, pl.i ? 1.45 : dist * 0.95, dist));
      cam.lookAt(target);
      cam.fov = 44;
      cam.zoom = 1;
      cam.clearViewOffset();
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld();
      const bounds = new THREE.Box3().setFromPoints(pts.map((pt) => pt.project(cam)));
      const pad = Math.max(32, Math.min(52, W * 0.035));
      const left = (mobile ? 0 : document.querySelector('.plPaper').getBoundingClientRect().right) + pad;
      const right = W - pad;
      const top =
        (mobile ? Math.min(H * 0.36, pl.tries ? 220 : 156) : document.querySelector('#pl header').offsetHeight) + pad;
      const bottom = Math.max(top + 70, document.querySelector('.plCue').getBoundingClientRect().top - pad);
      const span = bounds.getSize(new THREE.Vector3()),
        mid = bounds.getCenter(new THREE.Vector3());
      cam.zoom = Math.min(((right - left) * 2) / (W * span.x), ((bottom - top) * 2) / (H * span.y));
      const dx = (W * (1 + mid.x * cam.zoom) - left - right) / 2,
        dy = (H * (1 - mid.y * cam.zoom) - top - bottom) / 2;
      cam.setViewOffset(W, H, dx, dy, W, H);
    }
    if (pl.lastCv === cv && pl.lineT === pl.t && cv.width === innerWidth && cv.height === innerHeight) return cam;
    pl.lineT = pl.t;
    pl.lastCv = cv;
    if (cv.width !== innerWidth || cv.height !== innerHeight) {
      cv.width = innerWidth;
      cv.height = innerHeight;
    }
    ctx.clearRect(0, 0, cv.width, cv.height);
    const pix = (P) => {
      const n = P.project(cam);
      return [((n.x + 1) * cv.width) / 2, ((1 - n.y) * cv.height) / 2];
    };
    ctx.lineJoin = ctx.lineCap = 'round';
    for (const [limit, col, width] of [
      [pl.track.length - 1, '#100f1588', 7],
      [pl.track.length - 1, '#fff5df', 3],
      [i, '#d9fd39', 5],
    ]) {
      ctx.beginPath();
      ctx.strokeStyle = col;
      ctx.lineWidth = width;
      ctx.setLineDash(width === 3 ? [5, 8] : []);
      for (let j = 0; j < limit; j += 2) ctx.lineTo(...pix(v(pl.track[j].pos)));
      ctx.lineTo(...(width === 5 ? pix(p.clone()) : pix(v(pl.track[limit].pos))));
      ctx.stroke();
    }
    const [px, py] = pix(p);
    ctx.beginPath();
    ctx.arc(px, py, 23, 0, Math.PI * 2);
    ctx.strokeStyle = '#d9fd39';
    ctx.lineWidth = 3;
    ctx.stroke();
    return cam;
  }
  function plDo(a) {
    if (!a) return;
    if (actx?.state === 'suspended') actx.resume();
    pilotDeskCue(310);
    if (a === 'controls') {
      if (mode === 'fly') plPause();
      pl.playing = false;
      plRoot.hidden = true;
      openControls();
      return;
    }
    if (a === 'switch') return catalog();

    if (a === 'next') return proceed();

    if (a === 'fly') return plStart();
    if (a === 'resume') return plResume();
    if (a === 'launch') {
      coach.hold = null;
      plFly();
      return;
    }
    if (a === 'demo') return plWatch();
    if (a === 'last') return plWatch(true);
    if (a === 'ghost' || a === 'slow') {
      pl[a] = !pl[a];
      if (pl.state === 'ready') return plStart();
    }
    if (a === 'side' || a === 'fpv') pl.view = a;
    if (a === 'play') {
      if (pl.cover || pl.t >= pl.duration) pl.t = 0;
      pl.playing = !pl.playing;
    }
    if (a === 'speed') pl.speed = pl.speed === 1 ? 0.5 : 1;
    if (a === 'play' || a.startsWith('part')) pl.cover = false;
    if (a.startsWith('part')) {
      pl.t = pl.cuts[+a.slice(-1)];
      pl.playing = false;
    }
    plUI();
  }
  plRoot.addEventListener('click', (e) => plDo(e.target.closest('[data-pl]')?.dataset.pl));
  plRoot.addEventListener('input', (e) => {
    if (e.target.id === 'plSeek') {
      pl.cover = false;
      pl.t = +e.target.value;
      pl.playing = false;
      $('#pl [data-pl=play]').textContent = 'Play';
      plPaint();
    }
  });
  window.addEventListener(
    'keydown',
    (e) => {
      if (!pl.active || plRoot.hidden || e.ctrlKey || e.altKey || e.metaKey) return;

      const watching = pl.state === 'watch' || pl.state === 'review';
      let a =
        e.code === 'KeyR'
          ? 'fly'
          : e.code === 'Escape'
            ? mode === 'fly'
              ? 'pause'
              : pl.state === 'pause'
                ? 'resume'
                : watching
                  ? 'fly'
                  : 'demo'
            : e.code === 'Space' && watching
              ? 'play'
              : e.code === 'KeyV' && watching
                ? pl.view === 'side'
                  ? 'fpv'
                  : 'side'
                : e.code === 'Enter' && !e.target.closest('button,input')
                  ? pl.state === 'ready'
                    ? 'launch'
                    : mode === 'fly'
                      ? null
                      : 'fly'
                  : null;
      if (a) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (!e.repeat) a === 'pause' ? plPause() : plDo(a);
      }
    },
    true,
  );

  return {
    open() {
      academy.index = fsResume();
      acList();
    },
    arrive(name) {
      startTrick(fsIndex(name));
    },
    controlsBack() {
      if (!academy.on && !pl.active) return false;
      show(null);
      plRoot.hidden = false;
      if (academy.on) acUI();
      else plUI();
      return true;
    },
    raceGym: () => fsGym(true),
    basics: () => academy.on,
    starting: () => launching,
    trick: () => pl.active,
    tick: acTick,
    sample: plSample,
    fly: plFly,
    result: plResult,
    watch: plFrame,
    retry: plStart,
    pause: plPause,
    scale: () => (pl.slow ? 0.5 : 1),
  };
})();
