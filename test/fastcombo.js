// Fast combos the way pilots fly them (from the first shared flights, 2026-11): moves chained 0.1–0.4 s apart, rates that
// ramp up and down instead of switching on, rolls flown from a banked turn into the opposite bank (well short of 360 on
// the gyro but a full revolution to the eye), and a little yaw riding along. Each move is [axis, peak deg/s, degrees,
// start offset after the previous move ends (s, may be negative = overlapping), ramp (s)].
require('../src/tricks.js'); require('../src/sim.js');
const S = globalThis.Sim, world = S.buildPlayground();
const AX = { P: S.v3(1, 0, 0), R: S.v3(0, 0, -1), Y: S.v3(0, -1, 0) };
function fake() { const d = Object.create(S.Drone.prototype); d.pos = S.v3(0, 4, 8); d.vel = S.v3(); d.q = { w: 1, x: 0, y: 0, z: 0 }; d.w = S.v3(); d.armed = true; d.crashed = false; d.contactThisStep = false; return d; }
function plan(moves) { let t = 0.6; return moves.map(([ax, peak, deg, gap = 0.2, ramp = 0.12]) => { const dir = Math.sign(peak) * Math.sign(deg) || 1, pk = Math.abs(peak), D = Math.abs(deg), flat = Math.max(0, D / pk - ramp), t0 = t + gap, t1 = t0 + flat + 2 * ramp; t = t1; return { ax, dir, pk, ramp, flat, t0, t1 }; }); }
const rateAt = (m, t) => { const u = t - m.t0; if (u <= 0 || t >= m.t1) return 0; const up = Math.min(1, u / m.ramp), dn = Math.min(1, (m.t1 - t) / m.ramp); return m.dir * m.pk * Math.min(up, dn); };
let pass = 0, total = 0;
function run(name, moves, expect, opt = {}) {
  const P = plan(moves), T = P[P.length - 1].t1 + 3.5, det = new S.TrickDetector(world), d = fake(), dt = 0.001, got = []; if (opt.bank) d.q = S.qaxis(AX.R, opt.bank * S.D2R);
  for (let t = 0; t < T; t += dt) { let w = S.v3(); for (const m of P) { const r = rateAt(m, t); if (r) w = S.add(w, S.mul(AX[m.ax], r * S.D2R)); }
    const a = S.len(w); if (a > 1e-9) d.q = S.qnorm(S.qmul(d.q, S.qaxis(S.mul(w, 1 / a), a * dt))); d.w = w; det.update(d, dt); for (const e of det.drain()) if (e.name !== 'near') got.push({ ...e, at: t }); }
  const names = got.map(e => e.name), ok = JSON.stringify(names) === JSON.stringify(expect); total++; if (ok) pass++;
  const late = got.length ? Math.max(...got.map((e, i) => e.at - (P.find(m => m.t1 >= (e.tDone ?? 0) - 0.01) || P[P.length - 1]).t1)) : 0;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name.padEnd(44)} -> ${got.map(e => e.name + (e.exec !== 'CLEAN' ? '[' + e.exec + ']' : '')).join(' | ') || 'nothing'}${ok ? '' : '   expected: ' + expect.join(' | ')}`);
}
const roll = (pk = 420, g = 0.2, deg = 360) => ['R', pk, deg, g], flip = (pk = 450, g = 0.2, deg = 360) => ['P', pk, deg, g], yaw = (pk = 600, g = 0.2, deg = 360) => ['Y', pk, deg, g];
run('roll, flip, roll (0.15 s apart, ramped)', [roll(420, 0.2), flip(450, 0.15), roll(-420, 0.15)], ['Roll', 'Flip', 'Roll']);
run('roll, roll opposite, flip (0.1 s)', [roll(500, 0.2), roll(-500, 0.1), flip(500, 0.1)], ['Roll', 'Roll', 'Flip']);
run('four moves 0.12 s apart', [roll(520, 0.2), flip(-520, 0.12), yaw(650, 0.12), roll(-520, 0.12)], ['Roll', 'Flip', 'Yaw Spin', 'Roll']);
run('slow roll 250 deg/s', [roll(250, 0.2)], ['Roll']);
run('slow flip 230 deg/s', [flip(230, 0.2)], ['Flip']);
run('slow roll with long ramps', [['R', 300, 360, 0.2, 0.35]], ['Roll']);
run('slow roll, slow flip (0.2 s)', [['R', 280, 360, 0.2, 0.3], ['P', 260, 360, 0.2, 0.3]], ['Roll', 'Flip']);
run('roll from a 30° bank to the other bank (300°)', [roll(400, 0.2, 300)], ['Roll'], { bank: 30 });
run('roll bank to bank 280°, then flip', [roll(400, 0.2, 280), flip(450, 0.25)], ['Roll', 'Flip'], { bank: 40 });
run('roll with yaw riding along', [roll(450, 0.2), ['Y', 120, 60, -0.7]], ['Roll']);
run('flip with a roll starting before it ends', [flip(500, 0.2), roll(500, -0.08)], ['Flip', 'Roll']);
run('roll, yaw spin overlapping the roll-out', [roll(450, 0.2), yaw(650, -0.06)], ['Roll', 'Yaw Spin']);
run('flip, flip opposite (0.12 s)', [flip(500, 0.2), flip(-500, 0.12)], ['Flip', 'Flip']);
run('six-move run', [roll(480, 0.2), flip(480, 0.15), roll(-480, 0.12), yaw(-650, 0.15), flip(-480, 0.15), roll(480, 0.12)], ['Roll', 'Flip', 'Roll', 'Yaw Spin', 'Flip', 'Roll']);
// not tricks: these must stay quiet
run('half roll and back is an Invert Rewind, not a roll', [roll(400, 0.2, 170), roll(-400, 0.5, 170)], ['Inverted Rewind']);
run('banking hard into a turn (120°) is nothing', [roll(350, 0.2, 120)], []);
run('250° of roll that ends on its side is nothing', [roll(400, 0.2, 250)], []);
console.log(`\n${pass}/${total} fast-combo flights`);
if (pass !== total) process.exitCode = 1;
// C18: candidate selection kept picking an already pending Immelmann while the
// following Roll was eligible. Exercise the queue without embedding pilot data.
function afterImmelmann({ start = 2.7, dir = -1, competing = false, impact = false } = {}) {
  const detector = new S.TrickDetector(world);
  const token = (ax, dir, t0, t1, raw) => {
    const k = { ax, dir, t0, t1, raw, n: 100, inv: 0, off: 0, rateSum: 0, rateSq: 0 };
    k.spans = [{ tok: k, a: t0, b: t1 }];
    return k;
  };
  const pitch = token('P', 1, 0.8, 1.6, 170), exit = token('R', 1, 1.6, 2.3, 150);
  const roll = token('R', dir, start, start + 0.8, 380);
  const first = () => ({ name: 'Immelmann', toks: [pitch, exit], clen: 2 });
  detector.normalized = () => [];
  detector.eventCands = () => [];
  detector.candidates = () => [first()];
  detector.trigger(2.36, false);
  if (impact) detector.contacts.push({ t: start, impact: 2 });
  detector.candidates = () => [
    first(), { name: 'Roll', toks: [roll] },
    ...(competing ? [{ name: 'Power Roll', toks: [roll], clen: 1 }] : [])
  ];
  detector.trigger(3.7, false);
  detector.trigger(3.8, false);
  return detector.pend.map(p => p.name);
}
const checkQueue = require('node:assert/strict').deepEqual;
checkQueue(afterImmelmann(), ['Immelmann', 'Roll']);
for (const opt of [{ start: 2.1 }, { dir: 1 }, { competing: true }, { impact: true }])
  checkQueue(afterImmelmann(opt), ['Immelmann']);
console.log('Pending Immelmann and independent opposite Roll checks passed');

// Two pitch bursts separated by a yaw. Later triggers must not turn the
// final burst into a new revolution as the leading one leaves history.
function pitchTail({ age = 4, start = 1, axis = 'P' } = {}) {
  const d = new S.TrickDetector(world);
  const part = (ax, t0, t1, raw) => ({
    ax, t0, t1, raw, tl: [[t0, 0], [t1, raw]], dir: -1, usedUntil: -1, inv: 0, off: 0, n: 50, rateSum: 15000, rateSq: 4500000
  });
  d.toks = [part(axis, start, start + 0.65, 125), part('Y', 1.4, 2.05, 260), part('P', 1.9, 2.55, 230)];
  d.time = 1.65 + age;
  d.attLog = Array.from({length: 301}, (_, i) => {
    const t = i / 100, f = Math.min(1, Math.max(0, (t - 1) / 1.55));
    return [t, Math.cos(f * Math.PI * 2), 480 * f, 0, -360 * f, -260 * f];
  });
  return d.normalized().some(k => k.ax === 'P' && k.sweep && k.spans.some(s => s.tok === d.toks[2]));
}
checkQueue(pitchTail(), false);
checkQueue(pitchTail({age: 4.5}), false);
checkQueue(pitchTail({start: 0}), true); // old pitch outside this sweep
checkQueue(pitchTail({axis: 'Y'}), true); // unrelated yaw does not invalidate a sweep

// A pull that starts at the underpass belongs to the next loop if the
// preceding bank never took the quad upside down. A real Split S can
// still finish its pull past the opening.
function bankThenPull(inverted, partial = false) {
  const d = new S.TrickDetector(world);
  d.watcher = null;
  d.time = 3;
  d.fb = Array.from({length: 301}, (_, i) => ({
    t: i / 100, up: {y: i > 270 || (inverted && i >= 140 && i < 210) ? -1 : 0.7}, f: {x: 1, y: 0, z: 0}
  })).slice(partial ? 150 : 0);
  const toks = [
    {ax: 'R', raw: 140, dir: 1, t0: 1, t1: 1.5},
    {ax: 'P', raw: 185, dir: 1, t0: 2.45, t1: 3}
  ];
  const crosses = ['O', 'U'].map((kind, i) => ({
    kind, obj: 1, name: 'Beam', dir: i ? -1 : 1, t: i ? 2.5 : 0.9, fwdDot: 1, latDot: 0, upY: 1
  }));
  return d.matchObstacle(toks, crosses)?.name;
}
checkQueue(bankThenPull(false), undefined);
checkQueue(bankThenPull(true), 'Split S');
checkQueue(bankThenPull(false, true), 'Split S'); // missing history is inconclusive
