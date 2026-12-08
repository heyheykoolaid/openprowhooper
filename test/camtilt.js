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
ok('a yaw bigger than the tilt explains: kept apart', norm(47, [tok('R', -1, 300, 0.6, 1.55), tok('Y', 1, 280, 0.75, 1.5)]).length === 2);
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
