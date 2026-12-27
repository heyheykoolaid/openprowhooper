// Split-S by attitude (2026-11-21): the pull-through of a real Split-S often reads 55-140 deg. When no table pattern fits, one half roll,
// over then under one object, upside-down on the way, upright under it and flying back the other way is a Split-S. Synthetic: the
// measurements are given to matchObstacle directly (the private flights are the evidence: 20 -> 22 of 34 confirmed labels found).
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
function det(opts) { const d = new S.TrickDetector(S.buildPlayground()); d.watcher = null; d.fb = [];
  for (let i = 0; i <= 200; i++) { const t = i * 0.01, k = t / 2, upY = opts.upright ? 0.9 : Math.cos(Math.min(1, k * 2.2) * Math.PI) * (k < 0.45 ? 1 : -1) * (k < 0.45 ? 1 : -1), a = (opts.noTurn ? 0 : Math.PI) * Math.min(1, Math.max(0, (k - 0.3) / 0.5));
    const uy = opts.upright ? 0.9 : (k < 0.2 ? 1 - k * 9 : k < 0.55 ? -0.8 : Math.min(1, -0.8 + (k - 0.55) * 5)); d.fb.push({ t, up: S.v3(0, uy, 0), f: S.v3(Math.sin(a), 0, -Math.cos(a)), p: S.v3(0, 2, 0), v: S.v3(0, 0, 0) }); }
  return d; }
const tok = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, deg: Math.round(raw / 90) * 90, t0, t1, inv: false, n: 100 });
const cr = (kind, t, dir, upY, fwdDot) => ({ kind, obj: 4, name: 'Swing Set', t, dir, upY, fwdDot, latDot: 0.3 });
const OU = [cr('O', 0.56, -1, -0.45, 0.95), cr('U', 1.9, 1, 0.95, 0.86)];
let r = det({}).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('P', 1, 70, 0.6, 1.4)], OU); ok('pull read as 70: Split-S', r && r.name === 'Split S');
r = det({}).matchObstacle([tok('R', 1, 104, 0, 0.4), tok('P', 1, 136, 0.3, 1.5), tok('R', -1, 56, 1.2, 1.5)], OU); ok('short roll, small correction: Split-S', r && r.name === 'Split S');
r = det({}).matchObstacle([tok('R', 1, 170, 0, 0.5)], OU); ok('no pitch token at all: Split-S', r && r.name === 'Split S');
r = det({}).matchObstacle([tok('R', 1, 180, 0, 0.5), tok('P', 1, 180, 0.6, 1.4)], OU); ok('a clean one is still the table\'s', r && r.name === 'Split S' && !r.splitWitness);
r = det({ upright: true }).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('P', 1, 70, 0.6, 1.4)], OU); ok('never upside-down: nothing', !r);
r = det({ noTurn: true }).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('P', 1, 70, 0.6, 1.4)], OU); ok('did not turn back: nothing', !r);
r = det({}).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('P', -1, 120, 0.6, 1.4)], OU); ok('nose pushed down: not a Split-S', !r || r.name !== 'Split S');
r = det({}).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('Y', 1, 150, 0.6, 1.4)], OU); ok('a big yaw in it: not a Split-S', !r || r.name !== 'Split S');
r = det({}).matchObstacle([tok('R', 1, 160, 0, 0.5), tok('P', 1, 70, 0.6, 1.4)], [OU[0], { ...OU[1], fwdDot: -0.8 }]); ok('ends flying backward: not a Split-S', !r || r.name !== 'Split S');
// open-air Split-S (owner, 2026-11-21: it counts): the bot's Split-S lifted 12 m clear of its object is called in open air; on the object it keeps the object
require('../src/maneuvers.js'); { const MV = globalThis.Maneuvers, W = S.buildPlayground(); let open = 0, onObj = 0, N = 8;
  for (let k = 1; k <= N; k++) { const m = MV.make('Split S', W, k * 31 + 5, {}), at = m.at;
    const up = MV.detect({ ...m, at: t => { const x = at(t); return { ...x, pos: S.v3(x.pos.x, x.pos.y + 12, x.pos.z) }; } }, W, 25); if (up.some(e => e.name === 'Split S' && e.obstacle === 'open air')) open++;
    const g = MV.detect(m, W, 25); if (g.some(e => e.name === 'Split S' && e.obstacle && e.obstacle !== 'open air')) onObj++; }
  ok(`open-air Split-S called (${open}/${N})`, open >= N - 1); ok(`on its object it is the object's (${onObj}/${N})`, onObj >= N - 1); }
// high over an object the turn first reads as open air (more than 2.5 m over it); back under it the waiting call takes the object's name (bob, 2026-12-27)
{ const MV = globalThis.Maneuvers, W = S.buildPlayground(); let named = 0, one = 0, N = 8;
  for (let k = 1; k <= N; k++) { const m = MV.make('Split S', W, k * 31 + 5, {}), at = m.at;
    const g = MV.detect({ ...m, at: t => { const x = at(t), y = x.pos.y; return { ...x, pos: S.v3(x.pos.x, y > 2 ? 2 + (y - 2) * 1.5 : y, x.pos.z) }; } }, W, 25), ss = g.filter(e => e.name === 'Split S');
    if (ss.length === 1) one++; if (ss.length && ss.every(e => e.obstacle && e.obstacle !== 'open air')) named++; }
  ok(`a Split S begun high over its object keeps the object's name (${named}/${N})`, named === N); ok(`and is called once (${one}/${N})`, one === N); }
console.log(`splits: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
