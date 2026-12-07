// 3D mode: tricks flown from inverted (owner, 2026-12-07: "let's try 1, but only when 3d mode is on"). The bot's flights are turned
// half a turn about the nose (the same path flown belly-up, as reversible motors allow) and must be called as the same trick, marked
// inv3d, only when the flight is a 3D-mode one. usage: node test/mode3d.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers;
let ok = 0, n = 0;
const check = (name, pass, got) => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name.padEnd(72)} ${got ?? ''}`); };
const W = S.buildPlayground();
const Q = S.qaxis(S.v3(0, 0, 1), Math.PI);
// a second of calm straight flight before the first row (the same attitude and speed), so the frame has time to settle
function lead(rows, secs = 1.4) {
  const r0 = rows[0], out = [];
  for (let k = Math.round(secs * 100); k >= 1; k--) { const r = r0.slice(), dt = k / 100; r[0] = r0[0] - dt; r[1] = r0[1] - (r0[21] || 0) * dt; r[2] = r0[2] - (r0[22] || 0) * dt; r[3] = r0[3] - (r0[23] || 0) * dt; r[8] = r[9] = r[10] = 0; r[12] = 0; if (r.length >= 27) r[24] = r[25] = r[26] = 0; out.push(r); }
  return out.concat(rows);
}
// the same flight belly-up: attitude turned about the nose, pitch and yaw (rates and sticks) the other way, 3D throttle
function belly(rows) {
  return rows.map(r => { const o = r.slice(), q = S.qmul({ w: r[4], x: r[5], y: r[6], z: r[7] }, Q); o[4] = q.w; o[5] = q.x; o[6] = q.y; o[7] = q.z; o[9] = -r[9]; o[10] = -r[10]; o[11] = 0.5 - (r[11] || 0) / 2; if (o.length >= 27) { o[25] = -r[25]; o[26] = -r[26]; } return o; });
}
const calls = (rows, mode3d) => S.replayTrace(rows, { world: W, camTilt: 20, mode3d, debug: false }).events.filter(e => e.name !== 'near' && e.name !== 'Crash');
const TRICKS = ['Powerloop', 'Matty Flip', 'Split S', 'Roll', 'Flip', 'Juicy Flick', 'Inverted Yaw Spin', 'Maverick Loop'];
let done = 0;
for (const name of TRICKS) {
  let rows = null;
  for (let seed = 1; seed <= 6 && !rows; seed++) { const m = MV.make(name, W, seed); if (!m) continue; const got = MV.detect(m, W, 20, { rows: true }); if (got.some(e => e.name === name) && got.rows) rows = lead(got.rows); }
  if (!rows) { console.log(`- ${name}: the bot has no flight of it here`); continue; }
  done++;
  const up = calls(rows, false), up3 = calls(rows, true), inv = belly(rows), in3 = calls(inv, true), inN = calls(inv, false);
  check(`${name}: upright, as always`, up.some(e => e.name === name && !e.inv3d), up.map(e => e.name).join(' + '));
  check(`${name}: upright in 3D mode is the same call, not marked`, up3.some(e => e.name === name && !e.inv3d) && !up3.some(e => e.inv3d), up3.map(e => e.name + (e.inv3d ? '*' : '')).join(' + '));
  check(`${name}: from inverted in 3D mode it counts, marked 3D`, in3.some(e => e.name === name && e.inv3d), in3.map(e => e.name + (e.inv3d ? '*' : '')).join(' + ') || 'nothing');
  check(`${name}: from inverted outside 3D mode nothing is mirrored`, !inN.some(e => e.inv3d), inN.map(e => e.name).join(' + ') || 'nothing');
}
check('the bot flew most of the list', done >= 6, done + ' of ' + TRICKS.length);
// the frame: a second held on its back switches it, a second held upright switches back, a quick pass through inverted does not
{
  const det = new S.TrickDetector(W); det.mode3d = true;
  const d = Object.create(S.Drone.prototype); Object.assign(d, { pos: S.v3(0, 5, 0), vel: S.v3(0, 0, -2), w: S.v3(), armed: true, crashed: false, contactThisStep: false });
  const ID = { w: 1, x: 0, y: 0, z: 0 }, run = (q, s) => { d.q = q; for (let i = 0; i < s * 1000; i++) { det.update(d, 0.001, null); det.postStep(d); } };
  run(ID, 0.5); check('upright: not mirrored', !det.m3.on);
  run(Q, 0.6); check('0.6 s on its back: not yet', !det.m3.on);
  run(Q, 0.6); check('over a second on its back: mirrored', det.m3.on && det.lastD.up().y > 0.9, det.lastD.up().y.toFixed(2));
  det.camTilt = 30; check('the camera tilt reads the other way while mirrored', det.camTilt === -30, det.camTilt);
  run(ID, 0.5); check('half a second upright: still mirrored', det.m3.on);
  run(ID, 0.7); check('over a second upright: back', !det.m3.on && det.camTilt === 30);
  det.mode3d = false; run(Q, 1.5); check('3D mode off: never mirrored', !det.m3.on);
  det.mode3d = true; run(Q, 1.2); det.mode3d = false; run(Q, 0.01); check('3D mode switched off: the frame goes back at once', !det.m3.on);
  d.contactThisStep = true; det.mode3d = true; run(Q, 1.5); check('lying on its back on something: not mirrored', !det.m3.on);
}
check('flight3d reads a flight\'s mode', S.flight3d({ summary: { feel: { flightMode: '3d' } } }) && S.flight3d({ summary: { feel: { flightMode: 'acro', atStart: { flightMode: '3d' } } } }) && !S.flight3d({ summary: { feel: { flightMode: 'acro' } } }) && !S.flight3d({}));
console.log(`${ok}/${n} 3D mode checks`);
process.exit(ok === n ? 0 : 1);
