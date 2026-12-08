// High camera angles (owner, 2026-12-08, birdy on a 47 deg camera): (1) a roll flown round the camera's line of sight reads on the gyro as
// roll plus a yaw the other way at the same time: that yaw is folded into the roll from CAM_ROLL_TILT up; (2) after an open-air Split S's
// pull the quad drifts on backward the old way for up to a second, often pitching the nose down to fly away, before it travels forward:
// the open Split S waits for that. Synthetic (the private flights are the evidence: birdy's labelled Split S 3 -> 11 of 12, Rolls 0 -> 4 of 4).
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const tok = (ax, dir, raw, t0, t1) => ({ ax, dir, raw, deg: Math.round(raw / 90) * 90, t0, t1, inv: 0, n: Math.round((t1 - t0) * 1000), usedUntil: -1, off: 0, rateSum: raw * 1000, rateSq: 0, k: ax === 'R' ? 0 : ax === 'P' ? 1 : 2 });
function norm(tilt, toks) { const d = new S.TrickDetector(S.buildPlayground()); d.camTilt = tilt; d.toks = toks; d.cur = [null, null, null]; d.time = 3; d.attLog = null; return d.normalized(); }
const roll = () => [tok('R', -1, 360, 0.6, 1.55), tok('Y', 1, 133, 0.75, 1.5)];
ok('47 deg: the yaw riding along a roll is folded in', norm(47, roll()).map(x => x.ax).join('') === 'R');
ok('47 deg: a 400 deg roll with a 133 deg yaw is still one roll', norm(47, [tok('R', 1, 404, 0.6, 1.5), tok('Y', -1, 133, 0.7, 1.4)]).map(x => x.ax).join('') === 'R');
ok('20 deg camera: kept apart (as before)', norm(20, roll()).map(x => x.ax).join('') !== 'R');
ok('yaw the same way as the roll: kept apart', norm(47, [tok('R', -1, 360, 0.6, 1.55), tok('Y', -1, 133, 0.75, 1.5)]).length === 2);
ok('a yaw bigger than the tilt explains: kept apart', norm(47, [tok('R', -1, 160, 0.6, 1.55), tok('Y', 1, 300, 0.75, 1.5)]).length === 2);
// birdy's Rubik's Cubes (owner's labels, same day): the roll leaks into a yaw as big as itself, the flip out blends into the roll's end
{ const n = norm(47, [tok('R', -1, 210, 0.01, 0.69), tok('Y', 1, 271, -0.06, 1.0)]);
  ok('47 deg: a roll read mostly as yaw is one roll round the camera', n.length === 1 && n[0].ax === 'R' && n[0].raw >= 330 && n[0].raw <= 410); }
{ const n = norm(47, [tok('P', -1, 200, 0.2, 0.56), tok('R', -1, 388, 0.32, 1.69), tok('Y', 1, 149, 0.39, 1.52), tok('P', -1, 260, 0.92, 1.62)]);
  ok('blended Rubik\'s Cube: half flip, roll, flip out (not cut into the roll)', n.map(x => x.ax).join('') === 'PRP' && n[1].raw >= 380); }
// a roll that comes round past level and carries on a little (birdy's back-and-forth rolls) reads 410-480: one full roll
function over(raw, uEnd) { const d = new S.TrickDetector(S.buildPlayground()); d.camTilt = 0; d.toks = [tok('R', 1, raw, 0.5, 1.5)]; d.cur = [null, null, null]; d.time = 3;
  d.attLog = []; for (let i = 0; i <= 250; i++) { const t = i * 0.01, k = Math.min(1, Math.max(0, (t - 0.5)));
    d.attLog.push([t, k < 0.5 ? 0.95 - 3.9 * k : t > 1.5 ? uEnd : -1 + (k - 0.5) * 2 * (uEnd + 1), 0, 0, 0, 0, 0, 0]); }
  return d.normalized()[0]; }
ok('a 430 deg roll, upright at both ends: one roll', over(430, 0.5).raw === 405);
ok('a 430 deg roll that ends upside down: as measured', over(430, -0.8).raw === 430);
ok('a 500 deg roll: as measured', over(500, 0.5).raw === 500);
ok('a yaw after the roll: kept apart', norm(47, [tok('R', -1, 360, 0.2, 1.0), tok('Y', 1, 133, 1.1, 1.8)]).length === 2);
// open Split S that drifts backward after the pull, then flies forward the new way
function split(fwdAt, levelOut) {
  const d = new S.TrickDetector(S.buildPlayground()); d.camTilt = 47; d.watcher = null; d.fb = []; d.contacts = []; d.crossLog = [];
  for (let i = 0; i <= 400; i++) { const t = i * 0.01;
    // 0-0.5 half roll (up 0.95 -> -1), 0.5-1.3 pull (up -1 -> 0.9, heading turns round), then drift backward, forward from fwdAt
    const uy = t < 0.5 ? 0.95 - 3.9 * t : t < 1.3 ? -1 + (t - 0.5) * 2.4 : 0.9, a = Math.PI * Math.min(1, Math.max(0, (t - 0.5) / 0.8));
    const f = S.v3(Math.sin(a) * 0.7, -0.7, -Math.cos(a) * 0.7), vz = t < fwdAt ? -4 * Math.max(0, 1 - (t - 0.5) / (fwdAt - 0.5)) - 0.2 : 2.5 * (t - fwdAt) / 0.3;
    d.fb.push({ t, up: S.v3(0, uy, 0), f, p: S.v3(0, 5 - Math.min(1.3, t) * 2, 0), v: S.v3(0, 0, Math.min(3, vz)) }); }
  const toks = [tok('R', 1, 180, 0.02, 0.5), tok('P', 1, 175, 0.5, 1.3)]; if (levelOut) toks.push(tok('P', -1, 100, 1.5, 2.0));
  const at = t => { d.time = t; return d.matchOpenSplit(toks.filter(k => k.t1 <= t)); };
  return { at };
}
{ const s = split(2.2, false); ok('still drifting backward: not yet', !s.at(1.8)); ok('flying forward the new way 1.2 s after the pull: Split S', (s.at(2.7) || {}).name === 'Split S'); }
{ const s = split(2.2, true); ok('nose put down to fly away after it: still a Split S', (s.at(2.7) || {}).name === 'Split S'); }
{ const s = split(3.6, false); ok('never comes round within the wait: nothing', !s.at(3.4)); }
console.log(`camtilt: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
