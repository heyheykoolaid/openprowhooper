// node tools/tiltbench.js [ONLY=<clip>] [TILTS=0,20,40]: the Tricktionary clips replayed at other camera tilts (bob, 2026-12-12).
// Tilted-clip bench: replay a Tricktionary clip's measured camera rotation as if flown at another camera tilt.
//  'picture': the same picture (camera-frame rotation re-expressed in the body at tilt T, path along the camera's look)
//  'body':    the same quad motion as the clip's pilot (gyro unchanged), only the camera on it tilted to T
// Loop tricks get a path (constant speed along the camera's look) fitted round the playground swing-set bar.
const GAME = process.env.GAME || require('path').join(__dirname, '..');
require(GAME + '/src/tricks.js'); require(GAME + '/src/sim.js');
const S = globalThis.Sim, fs = require('fs'), path = require('path'), D = Math.PI / 180;
const DIR = path.join(GAME, 'calibration', 'demos');
const X = S.v3(1, 0, 0);
function fill(frames) { const out = frames.slice(); for (let i = 0; i < out.length; i++) if (!out[i]) { let j = i; while (j < out.length && !out[j]) j++; const L = out[i - 1] || out[j] || [0, 0, 0], R = out[j] || L; for (let k = i; k < j; k++) { const u = (k - i + 1) / (j - i + 1); out[k] = L.map((v, m) => v + (R[m] - v) * u); } i = j; } return out; }
// build a kinematic flight: [{t, q, pos}] at dt
function build(demo, T, variant, opt) {
  const ms = demo.msPerFrame || 40, clipTilt = demo.cameraTiltDeg ?? 20, a = (variant === 'picture' ? T : clipTilt) * D, ca = Math.cos(a), sa = Math.sin(a);
  const frames = fill(demo.frames).slice(opt.from || 0, opt.to || undefined), dt = 0.002, sub = Math.round(ms / 1000 / dt), k = D / (ms / 1000);
  let q = S.qaxis(X, -a);                      // nose down by the tilt: the camera looks level
  const camF = S.v3(0, sa, -ca), spd = opt.speed || 4; let pos = S.v3(0, 0, 0); const out = [];
  const push = (w, n) => { for (let i = 0; i < n; i++) { const m = Math.hypot(w.x, w.y, w.z); if (m > 0) q = S.qnorm(S.qmul(q, S.qaxis(S.mul(w, 1 / m), m * dt))); const f = S.qrot(q, camF); pos = S.add(pos, S.mul(f, spd * dt)); out.push({ q, pos, w }); } };
  push(S.v3(), 500);
  for (const [rc, pc, yc] of frames) { const roll = rc * ca - yc * sa, yaw = rc * sa + yc * ca; push(S.v3(-pc * k, -yaw * k, -roll * k), sub); }
  push(S.v3(), 1000);
  return { out, dt };
}
function fitToBar(fl) {   // scale and move the path so its loop goes under, then over the swing-set bar (z -6, 2.32 / 2.46)
  const P = fl.out.map(s => s.pos), y0 = P[0].y; let iTop = 0; P.forEach((p, i) => { if (p.y > P[iTop].y) iTop = i; });
  const rise = P[iTop].y - y0; if (rise < 0.2) return false;
  const sc = 3.0 / rise; let zmin = 0; for (let i = 0; i < iTop; i++) zmin = Math.min(zmin, P[i].z);
  const zb = zmin / 2; // halfway out: crossed low on the way out, high on the way back
  let yU = null, yO = null; for (let i = 1; i < P.length; i++) { if (yU == null && P[i - 1].z > zb && P[i].z <= zb) yU = P[i].y; if (yU != null && i > 1 && P[i - 1].z < zb && P[i].z >= zb && yO == null) yO = P[i].y; }
  const ybar = yU != null && yO != null ? (yU + yO) / 2 : y0 + rise / 2;
  for (const s of fl.out) s.pos = S.v3(s.pos.x * sc, (s.pos.y - ybar) * sc + 2.39, (s.pos.z - zb) * sc - 6);
  return true;
}
function bodyRate(q0, q1, dt) { let { w, x, y, z } = S.qmul({ w: q0.w, x: -q0.x, y: -q0.y, z: -q0.z }, q1); if (w < 0) { w = -w; x = -x; y = -y; z = -z; } const s = Math.hypot(x, y, z); if (s < 1e-9) return S.v3(); const ang = 2 * Math.atan2(s, w) / dt; return S.v3(x / s * ang, y / s * ang, z / s * ang); }
function fly(fl, T, world) {
  const det = new S.TrickDetector(world); det.camTilt = T;
  const d = Object.create(S.Drone.prototype); Object.assign(d, { pos: fl.out[0].pos, vel: S.v3(), q: fl.out[0].q, w: S.v3(), armed: true, crashed: false, contactThisStep: false });
  for (let i = 1; i < fl.out.length; i++) { const s = fl.out[i], p = fl.out[i - 1]; d.vel = S.mul(S.sub(s.pos, p.pos), 1 / fl.dt); d.pos = s.pos; d.w = bodyRate(p.q, s.q, fl.dt); d.q = s.q; det.update(d, fl.dt); }
  for (let i = 0; i < 1500; i++) { d.w = S.v3(); d.vel = S.v3(); det.update(d, fl.dt); }
  return { ev: det.drain().filter(e => e.name !== 'near'), det };
}
const CASES = [
  // file, want, obstacle?, frame window, speed
  ['immelmann.json', 'Immelmann', true], ['power-roll.json', 'Power Roll', true], ['split-s.json', 'Split S', true], ['powerloop.json', 'Powerloop', true],
  ['juicy-flick.json', 'Juicy Flick', false], ['yaw-spin.json', 'Yaw Spin', false], ['roll.json', 'Roll', false], ['flip.json', 'Flip', false],
  ['rubiks-cube.json', "Rubik's Cube", false], ['inverted-yaw-spin.json', 'Inverted Yaw Spin', false], ['matty-flip.json', 'Matty Flip', true],
];
if (process.env.ALL) { const idx = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'), S.canonReviver), have = new Set(CASES.map(c => c[0]));
  const open = new Set(S.OPEN_TRICKS ? S.OPEN_TRICKS.map(t => t.name) : []);
  for (const d of (idx.demos || idx)) if (!have.has(d.file)) CASES.push([d.file, S.canonTrick ? S.canonTrick(d.trick) : d.trick, !open.has(d.trick) && !/open air/i.test(d.object || '')]); }
const TILTS = (process.env.TILTS || '0,10,20,30,40,50').split(',').map(Number);
const only = process.env.ONLY; let tot = {};
for (const [file, want, obj] of CASES) {
  if (only && !file.includes(only)) continue;
  const demo = JSON.parse(fs.readFileSync(path.join(DIR, file), 'utf8'), S.canonReviver);
  for (const variant of ['picture', 'body']) {
    const cells = [];
    for (const T of TILTS) {
      const fl = build(demo, T, variant, {}); let world = S.buildPlayground();
      if (obj) { if (!fitToBar(fl)) { cells.push('nofit'); continue; } } else for (const s of fl.out) s.pos = S.v3(s.pos.x, s.pos.y + 6, s.pos.z + 30);
      const { ev, det } = fly(fl, T, world), got = ev.map(e => e.name), ok = got.length === 1 && got[0] === want, has = got.includes(want);
      (tot[variant + T] = tot[variant + T] || [0, 0])[1]++; if (ok) tot[variant + T][0]++;
      cells.push(`${T}°:${ok ? '✓' : has ? '~' : '✗'}${ok ? '' : ' ' + (got.join('+') || '-')}`);
      if (process.env.DBG && file.includes(process.env.DBG) && T == +process.env.DT) { console.log('cross', det.crossLog.map(c => c.kind + '@' + c.t.toFixed(2) + ' ' + (c.obj && c.obj.name || '')).join(' ')); console.log('toks', det.toks.map(k => k.ax + (k.dir > 0 ? '+' : '-') + Math.round(k.raw) + '@' + k.t0.toFixed(2)).join(' ')); }
    }
    console.log(`${want.padEnd(18)} ${variant.padEnd(7)} (clip tilt ${demo.cameraTiltDeg ?? '?'}) ${cells.join(' | ')}`);
  }
}
console.log(Object.entries(tot).map(([k, [a, b]]) => `${k} ${a}/${b}`).join('  '));
