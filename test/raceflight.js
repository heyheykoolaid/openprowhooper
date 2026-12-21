require('../src/tricks');
require('../src/sim');
const R = require('../src/racegow'),
  S = global.Sim;
for (let [i, f] of R.SAMPLES.entries()) {
  if (process.argv[2] && !process.argv.slice(2).includes('' + i)) continue;
  const t = R.cleanTrack(f());
  if (/^RaceGOW/.test(t.name) && !process.env.MALL) t.venue = { kind: 'room', room: 'gym' };
  const b = R.buildTrack(t),
    line = t.line;
  if (!R.lineCheck(b, line).ok) throw Error(t.name);
  const L = R.lineSamples(line, 0.02),
    world = R.physWorld(b),
    params = S.buildDrone(S.PRESETS['Air65 Racing']),
    a = new S.Drone(
      params,
      {
        ...S.defaultTune(),
        flightMode: 'angle',
        angleLimit: 65,
        angleStrength: 8,
        rcSmooth: 'off',
        batteryLife: false,
        rcLinkHz: 0
      },
      world
    );
  const race = new R.Race(b, { mode: 'timeattack', laps: 1 }),
    N = L.pos.length,
    sp = +(process.env.SPEED || 1.6),
    dt = 0.001;
  let start = L.s.findIndex(x => x > L.total - 0.35),
    j = start;
  function at(x) {
    while (j < N - 1 && x > L.s[j + 1]) j++;
    while (j > 0 && x < L.s[j]) j--;
    let a = L.pos[j],
      b = L.pos[(j + 1) % N],
      k = (x - L.s[j]) / ((L.s[j + 1] ?? L.total) - L.s[j] || 1);
    return S.add(a, S.mul(S.sub(b, a), k));
  }
  a.reset({ pos: L.pos[j], yaw: 0 }, true);
  a.armed = true;
  // Limit speed in tight bends according to the lateral acceleration budget.
  const speeds = L.pos.map((q, k) => {
    const x = L.s[k],
      delta = S.sub(S.add(at((x + L.total - 0.1) % L.total), at((x + 0.1) % L.total)), S.mul(q, 2));
    return Math.min(sp, Math.sqrt(0.01 / Math.max(0.00001, Math.hypot(delta.x, delta.y, delta.z))));
  });
  for (const dir of [1, -1])
    for (let i = 0; i < N * 2; i++) {
      const k = (N * 2 + dir * i) % N,
        h = (k - dir + N) % N;
      speeds[k] = Math.min(
        speeds[k],
        Math.sqrt(
          speeds[h] ** 2 +
            1.5 * Math.abs(Math.max(k, h) === N - 1 && Math.min(k, h) === 0 ? L.total - L.s[N - 1] : L.s[k] - L.s[h])
        )
      );
    }
  let flown = 0,
    speed = speeds[start],
    elapsed = 0;
  a.vel = S.mul(L.tan[start], speed);
  let hover = 0.32,
    events = [],
    maxErr = 0,
    near = 1,
    dist = R.field(b.prims).dist,
    rc;
  for (let tick = 0; flown < L.total + 1.4 && tick * dt < 4 * L.total; tick++) {
    const time = tick * dt,
      x = (L.s[start] + flown) % L.total;
    if (tick % 4 === 0) {
      elapsed = time;
      const q = at(x);
      speed = speeds[j];
      const q0 = at((x + L.total - 0.08) % L.total),
        q1 = at((x + 0.08) % L.total),
        err = S.sub(q, a.pos),
        v = S.mul(S.sub(q1, q0), speed / 0.16),
        dv = S.sub(v, a.vel),
        acc = S.mul(S.sub(S.add(q1, q0), S.mul(q, 2)), (speed * speed) / 0.0064);
      const u = S.add(S.add(S.mul(err, 42), S.mul(dv, 9)), S.mul(acc, 0.85));
      const T = 9.81 + Math.max(-5, Math.min(6, u.y)),
        pitch = Math.atan2(-u.z, T),
        roll = Math.atan2(u.x, Math.hypot(u.z, T)),
        vy = dv.y + err.y * 4;
      hover = Math.max(0.12, Math.min(0.8, hover + vy * 0.6 * 0.004));
      rc = {
        thr: Math.max(0.03, Math.min(1, hover * Math.sqrt(Math.hypot(u.x, T, u.z) / 9.81) + vy * 0.045)),
        roll: (roll * 180) / 65 / Math.PI,
        pitch: (pitch * 180) / 65 / Math.PI,
        yaw: 0
      };
      maxErr = Math.max(maxErr, Math.hypot(err.x, err.y, err.z));
      near = Math.min(near, dist(a.pos));
    }
    flown += speed * dt;
    const prev = { ...a.pos };
    a.step(rc, dt);
    events.push(...race.step(prev, a.pos, time));
    if (a.crashed || race.done || maxErr > 0.45) break;
  }
  const pass = race.done && !a.crashed && !events.some(e => ['skip', 'wrong'].includes(e.type));
  if (!pass) process.exitCode = 1;
  console.log(
    i,
    pass ? 'PASS' : 'FAIL',
    maxErr.toFixed(3),
    near.toFixed(3),
    a.crashed,
    events
      .filter(e => ['skip', 'wrong'].includes(e.type))
      .map(e => e.i)
      .join(','),
    race.next,
    elapsed.toFixed(2),
    events.find(e => e.type === 'lap')?.time
  );
}
