// Side Loop vs Jump Rope vs Double Dutch (owner's review, 2026-11-18: "a side loop (the whoop is inverted at the apex), a jump
// rope (the whoop stays upright)"; a Double Dutch flicks a quick 360 roll the other way at the peak). Flown sideways round
// the playground swing set's top bar (z = -6, 2.4 m up), loop in the x-y plane... no: the bar runs along x, so a sideways
// loop round it moves in the y-z plane while the quad faces along x (passes are sideways). node test/jumprope.js
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim, { v3, mul, sub, qmul, qnorm, qaxis } = S;
const norm = a => mul(a, 1 / (S.len(a) || 1)), cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
function basisQ(f, u) { f = norm(f); const r = norm(cross(f, u)); u = cross(r, f); const m = [[r.x, u.x, -f.x], [r.y, u.y, -f.y], [r.z, u.z, -f.z]], tr = m[0][0] + m[1][1] + m[2][2]; let q;
  if (tr > 0) { const s = Math.sqrt(tr + 1) * 2; q = { w: s / 4, x: (m[2][1] - m[1][2]) / s, y: (m[0][2] - m[2][0]) / s, z: (m[1][0] - m[0][1]) / s }; }
  else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) { const s = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2; q = { w: (m[2][1] - m[1][2]) / s, x: s / 4, y: (m[0][1] + m[1][0]) / s, z: (m[0][2] + m[2][0]) / s }; }
  else if (m[1][1] > m[2][2]) { const s = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2; q = { w: (m[0][2] - m[2][0]) / s, x: (m[0][1] + m[1][0]) / s, y: s / 4, z: (m[1][2] + m[2][1]) / s }; }
  else { const s = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2; q = { w: (m[1][0] - m[0][1]) / s, x: (m[0][2] + m[2][0]) / s, y: (m[1][2] + m[2][1]) / s, z: s / 4 }; } return qnorm(q); }
let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
function fly(W, gen, T) { const det = new S.TrickDetector(W), d = Object.create(S.Drone.prototype); d.armed = true; d.crashed = false; const dt = 0.001; let pq = null, pp = null; const got = [];
  for (let t = 0; t < T; t += dt) { const s = gen(t); let q = s.q; if (pq && q.w * pq.w + q.x * pq.x + q.y * pq.y + q.z * pq.z < 0) q = { w: -q.w, x: -q.x, y: -q.y, z: -q.z };
    let w = v3(); if (pq) { const dq = { w: (q.w - pq.w) / dt, x: (q.x - pq.x) / dt, y: (q.y - pq.y) / dt, z: (q.z - pq.z) / dt }, r = qmul({ w: q.w, x: -q.x, y: -q.y, z: -q.z }, dq); w = v3(2 * r.x, 2 * r.y, 2 * r.z); }
    d.vel = pp ? mul(sub(s.pos, pp), 1 / dt) : v3(); pp = s.pos; pq = q; d.pos = s.pos; d.q = q; d.w = w; d.contactThisStep = false; det.update(d, dt); for (const e of det.drain()) if (e.name !== 'near') got.push(e.name); }
  return got; }
const W = S.buildPlayground(), cz = -6, cy = 2.4, R = 1.3, X = 1.0;   // the bar runs along x at z -6; fly at x = 1 facing +x, moving sideways in z
// the path round the bar: angle a from the bottom (a = 0: under the bar), sweeping -z side → over the top → +z side → back under
const P = a => v3(X, cy - R * Math.cos(a), cz - R * Math.sin(a));
// side loop: one sideways lap round the bar with the top toward the bar all the way (upside-down over the top)
function sideLoop(T = 2.6) { return t => { const k = Math.min(1, Math.max(0, (t - 0.8) / T)), a = k * 2 * Math.PI, p = t < 0.8 ? v3(X, cy - R, cz + (0.8 - t) * 3) : t > 0.8 + T ? v3(X, cy - R, cz - (t - 0.8 - T) * 3) : P(a);
  const toC = norm(sub(v3(X, cy, cz), p)), up = t < 0.8 || t > 0.8 + T ? v3(0, 1, 0) : toC; return { pos: p, q: basisQ(v3(1, 0, 0), up) }; }; }
// jump rope: sideways up and over the bar (+z side to -z side), down the far side, then back under it to the start side,
// upright the whole way with a small lean; flick = a quick 360 roll at the peak AGAINST the way it travels (Double Dutch);
// flick 'with' = the same roll the way it travels (it goes over toward -z, so the top tips toward -z first: a side loop's way round,
// not a Double Dutch). Until 2026-12-23 the two were named the wrong way round here and in the rule.
function jumpRope(flick) { const T = 1.6, T2 = 1.4; return t => { let p, up = v3(0, Math.cos(0.25), Math.sin(0.25));
  if (t < 0.8) p = v3(X, cy - R, cz + R + (0.8 - t) * 2.5);
  else if (t < 0.8 + T) { const k = (t - 0.8) / T, a = k * Math.PI; p = v3(X, cy - R * Math.cos(a) * 0.2 + R * Math.sin(a) * 1.0 - 0.0, cz + R * Math.cos(a)); p.y = cy - 0.9 + 1.7 * Math.sin(a);
    up = v3(0, Math.cos(0.25), (k < 0.5 ? 1 : -1) * Math.sin(0.25)); if (flick && k > 0.38 && k < 0.62) { const ph = (k - 0.38) / 0.24 * 2 * Math.PI; up = v3(0, Math.cos(ph), (flick === 'with' ? -1 : 1) * Math.sin(ph)); } }
  else if (t < 0.8 + T + T2) { const k = (t - 0.8 - T) / T2; p = v3(X, cy - 0.9, cz - R + 2 * R * k); }
  else p = v3(X, cy - 0.9, cz + R + (t - 0.8 - T - T2) * 2.5);
  return { pos: p, q: basisQ(v3(1, 0, 0), norm(up)) }; }; }
// back-to-back side loops, the roll running straight on from one loop into the next (Alligator Man33 round the Clappy footbridge)
function sideLoops(N = 2, T = 2.2) { return t => { const k = Math.min(N, Math.max(0, (t - 0.8) / T)), a = k * 2 * Math.PI, inLoop = t >= 0.8 && t <= 0.8 + N * T;
  const p = t < 0.8 ? v3(X, cy - R, cz + (0.8 - t) * 3) : !inLoop ? v3(X, cy - R, cz - (t - 0.8 - N * T) * 3) : P(a); return { pos: p, q: basisQ(v3(1, 0, 0), inLoop ? norm(sub(v3(X, cy, cz), p)) : v3(0, 1, 0)) }; }; }
// the flick comes on the way down, just after the top (RodFPV's Double Dutches): the jump must not also be called
function lateFlick() { const g = jumpRope(false); return t => { const s = g(t), k = (t - 0.8) / 1.6; if (k > 0.52 && k < 0.74) { const ph = (k - 0.52) / 0.22 * 2 * Math.PI; return { pos: s.pos, q: basisQ(v3(1, 0, 0), v3(0, Math.cos(ph), Math.sin(ph))) }; } return s; }; }
const sl2 = fly(W, sideLoops(2), 8), lf = fly(W, lateFlick(), 6);
check('two side loops in a row, rolling straight on: two Side Loops, no Jump Rope or Double Dutch', sl2.filter(x => x === 'Side Loop').length === 2 && !sl2.some(x => /Jump Rope|Double Dutch/.test(x)), sl2.join(', ') || 'nothing');
check('a flick just after the top: Double Dutch, not a Jump Rope as well', lf.includes('Double Dutch') && !lf.includes('Jump Rope'), lf.join(', ') || 'nothing');
const sl = fly(W, sideLoop(), 6), jr = fly(W, jumpRope(false), 6), dd = fly(W, jumpRope(true), 6), dw = fly(W, jumpRope('with'), 6);
check('side loop (upside-down over the top) is a Side Loop, not a Jump Rope or Double Dutch', sl.includes('Side Loop') && !sl.includes('Jump Rope') && !sl.includes('Double Dutch'), sl.join(', ') || 'nothing');
check('jump rope (upright over the top) is not a Side Loop', !jr.includes('Side Loop'), jr.join(', ') || 'nothing');
check('jump rope with a quick 360 flick at the peak is a Double Dutch, not a Jump Rope too', dd.includes('Double Dutch') && !dd.includes('Jump Rope') && !dd.includes('Side Loop'), dd.join(', ') || 'nothing');
check('the same flick rolled the way it travels (not the opposite way) is not a Double Dutch', !dw.includes('Double Dutch'), dw.join(', ') || 'nothing');
// Cinnamon Roll: a jump rope with a slow 360 yaw spin over the whole jump. Owner, 2026-11-20: "a cinnamon roll is not an
// inverted trick": the same yaw with the quad flipped upside-down over the top must not be one
function cinnamon(inv) { const g = jumpRope(false); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 1.75) / 1.2)), yaw = k * 2 * Math.PI;
  let f = v3(Math.cos(yaw), 0, -Math.sin(yaw)), up = v3(0, 1, 0);
  if (inv) { const ph = Math.max(0, Math.min(1, (t - 1.2) / 0.3, (3.2 - t) / 0.3)) * Math.PI;   // pitched upside-down (a half flip, no roll) before the top and back after
    up = norm(S.add(mul(v3(0, 1, 0), Math.cos(ph)), mul(f, Math.sin(ph)))); f = norm(S.add(mul(f, Math.cos(ph)), mul(v3(0, -1, 0), Math.sin(ph)))); }
  return { pos: s.pos, q: basisQ(f, up) }; }; }
// the site's Cinnamon Roll (owner, 2026-11-23): an orbit of the object, over it for the first half and back under it for the second,
// the object in view all the way round (nose at the middle of the orbit); `look` false = the same path with the nose turning on its own
function cinOrbit(look, T = 2.6) { const Rr = 1.5, h = 0.8, C = v3(0, cy, cz); return t => { const k = Math.min(1, Math.max(0, (t - 0.8) / T)), a = -Math.PI / 2 + k * 2 * Math.PI;   // under, over at half way, back under as the turn ends
  let pos = v3(Rr * Math.sin(a), cy + h * Math.sin(a), cz + Rr * Math.cos(a)); if (t < 0.8) pos = v3(-Rr, cy - h, cz - (0.8 - t) * 2.5); else if (t > 0.8 + T) pos = v3(-Rr, cy - h, cz + (t - 0.8 - T) * 2.5);
  const f = look ? norm(v3(C.x - pos.x, 0, C.z - pos.z)) : v3(Math.sin(a + 1.2), 0, Math.cos(a + 1.2)); return { pos, q: basisQ(f, v3(0, 1, 0)) }; }; }
const cu = fly(W, cinOrbit(true), 6), ci = fly(W, cinnamon(true), 6), cn = fly(W, cinOrbit(false), 6);
check('an orbit over then under the bar, the bar in view all the way, is a Cinnamon Roll', cu.includes('Cinnamon Roll'), cu.join(', ') || 'nothing');
check('the same orbit with the object out of view most of the way is not a Cinnamon Roll', !cn.includes('Cinnamon Roll'), cn.join(', ') || 'nothing');
check('a cinnamon roll flown upside-down over the top is not a Cinnamon Roll', !ci.includes('Cinnamon Roll'), ci.join(', ') || 'nothing');
// By the site's text (owner, 2026-12-05: "the site's text is the law"). Jump Rope: approach, a 90 deg yaw, sideways up and over the
// object, down the far side; no pass back under. `yaw` false = crabbing over with no turn; `stay` = it never comes down.
function siteJump(yaw = true, stay = false) { return t => { const k = Math.min(1, Math.max(0, (t - 1.2) / 1.6)), z = cz + 3 - 6 * k, y = cy - 1.0 + (stay ? 2.2 * Math.min(1, k * 2) : 2.2 * Math.sin(Math.PI * k));
  const pos = t < 1.2 ? v3(X, cy - 1.0, cz + 3 + (1.2 - t) * 3) : t > 2.8 ? v3(X, stay ? cy + 1.2 : cy - 1.0, cz - 3 - (t - 2.8) * 3) : v3(X, y, z);
  const ya = yaw ? Math.min(1, Math.max(0, (t - 0.9) / 0.5)) * Math.PI / 2 : Math.PI / 2, f = v3(Math.sin(ya), 0, -Math.cos(ya));   // facing -z (the way it flies), then turned to +x
  return { pos, q: basisQ(f, v3(0, 1, 0)) }; }; }
const sj = fly(W, siteJump(), 6), sjn = fly(W, siteJump(false), 6), sjs = fly(W, siteJump(true, true), 6);
check('a yaw, a sideways hop over the bar and down the far side is a Jump Rope (no pass back under)', sj.includes('Jump Rope'), sj.join(', ') || 'nothing');
check('the same hop with no yaw before it is not a Jump Rope', !sjn.includes('Jump Rope'), sjn.join(', ') || 'nothing');
check('over the bar sideways but never coming down is not a Jump Rope', !sjs.includes('Jump Rope'), sjs.join(', ') || 'nothing');
// a quick, tight side loop (360 deg in 1.1 s: over 330 deg/s) is still a Side Loop: the roll runs the whole loop
const qs = fly(W, sideLoop(1.1), 5);
check('a quick tight side loop is a Side Loop, not a Double Dutch', qs.includes('Side Loop') && !qs.includes('Double Dutch'), qs.join(', ') || 'nothing');
// a 360 roll while crossing high over the bar, never under it: a Roll, not a Double Dutch
function rollOver() { return t => { const z = cz + 4 - t * 2.5, k = (t - 1.3) / 0.6, ph = k > 0 && k < 1 ? k * 2 * Math.PI : 0; return { pos: v3(X, cy + 1.2, z), q: basisQ(v3(1, 0, 0), v3(0, Math.cos(ph), Math.sin(ph))) }; }; }
const ro = fly(W, rollOver(), 6);
check('a roll while crossing over the bar, never under it, is not a Double Dutch', !ro.includes('Double Dutch'), ro.join(', ') || 'nothing');
// a slow Cinnamon Roll: 6 s round (60 deg/s of yaw, under what the gyro counts as a rotation)
const cs = fly(W, cinOrbit(true, 6), 9);
check('a slow orbit under, over and back under, looking at the bar, is a Cinnamon Roll', cs.includes('Cinnamon Roll') && !cs.includes('Jump Rope'), cs.join(', ') || 'nothing');
// under it sideways, then straight up and over with no yaw: a jump rope carried on (RodFPV round a race gate, 2026-12-23)
function underThenOver() { const T0 = 0.9, T = 1.3, y0 = cy - 0.9, z1 = cz + 1.8; return t => {
  const k = Math.min(1, Math.max(0, (t - T0) / T)), z = t < T0 ? z1 - (T0 - t) * 4.4 : t < T0 + T ? z1 - Math.max(0, k - 0.12) * 4.4 : z1 - 0.88 * 4.4 - (t - T0 - T) * 3;
  return { pos: v3(X, y0 + 1.9 * Math.sin(Math.PI * k), z), q: basisQ(v3(1, 0, 0), v3(0, 1, 0)) }; }; }
const uo = fly(W, underThenOver(), 5);
check('under the bar sideways, then up and over it with no yaw, is a Jump Rope', uo.includes('Jump Rope'), uo.join(', ') || 'nothing');
// circling: over the bar again and again with the nose turning all the time is no Jump Rope
function circling() { return t => { const a = t * 4.2 - Math.PI / 2, pos = v3(1.6 * Math.sin(a), cy + 0.9 + 0.3 * Math.sin(a + 1), cz + 1.6 * Math.cos(a)); return { pos, q: basisQ(v3(-Math.sin(a), 0, -Math.cos(a)), v3(0, 1, 0)) }; }; }
const cc = fly(W, circling(), 6);
check('circling over the bar, the nose turning all the time, is not a Jump Rope', !cc.includes('Jump Rope'), cc.join(', ') || 'nothing');
// bob's clip answers, 2026-12-23. The yaw, the climb long before, then level sideways over the bar and down: drifting over it, not jumping it
function driftOver() { return t => { const y = t < 1.2 ? cy - 1 : t < 1.6 ? cy - 1 + 1.9 * (t - 1.2) / 0.4 : t < 2.9 ? cy + 0.9 : Math.max(cy - 1, cy + 0.9 - (t - 2.9) * 2), z = cz + 2.6 - Math.max(0, t - 1.2) * 2.2;
  const ya = Math.min(1, Math.max(0, (t - 0.6) / 0.5)) * Math.PI / 2; return { pos: v3(X, y, t < 1.2 ? cz + 2.6 + (1.2 - t) * 2 : z), q: basisQ(v3(Math.sin(ya), 0, -Math.cos(ya)), v3(0, 1, 0)) }; }; }
const dov = fly(W, driftOver(), 6);
check('drifting level over the bar, the climb over well before, is not a Jump Rope', !dov.includes('Jump Rope'), dov.join(', ') || 'nothing');
// a Side Loop that starts low beside the bar, not right under it: up beside it, over upside down, back under sideways
function besideLoop(T = 2) { const a0 = 0.9; return t => { const k = Math.min(1, Math.max(0, (t - 0.8) / T)), a = a0 + k * (2 * Math.PI - a0), ph = k * 2 * Math.PI, b = P(a0);
  const pos = t < 0.8 ? v3(X, b.y - (0.8 - t) * 0.4, b.z) : t > 0.8 + T ? v3(X, cy - R, cz - (t - 0.8 - T) * 3) : P(a); return { pos, q: basisQ(v3(1, 0, 0), v3(0, Math.cos(ph), Math.sin(ph))) }; }; }
const bl = fly(W, besideLoop(), 6);
check('a side loop begun low beside the bar is a Side Loop', bl.includes('Side Loop') && !bl.includes('Double Dutch') && !bl.includes('Mavvy Roll'), bl.join(', ') || 'nothing');
// round the bar with the nose half way between sideways and forward: the way down is as much a pull-through as a roll, nose first over
// and back under. bob judged moves like it a Split S, not a Side Loop (2026-12-23)
function noseLoop(T = 2.6) { const g = sideLoop(T); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 0.8) / T)), a = k * 2 * Math.PI, c = Math.SQRT1_2;
  return { pos: s.pos, q: basisQ(v3(c, c * Math.sin(a), -c * Math.cos(a)), t < 0.8 || t > 0.8 + T ? v3(0, 1, 0) : norm(sub(v3(X, cy, cz), s.pos))) }; }; }
const nl = fly(W, noseLoop(), 6);
check('a loop round the bar that pulls the nose through is not a Side Loop', !nl.includes('Side Loop'), nl.join(', ') || 'nothing');
// bob's third round, 2026-12-23. A hop leaning 66 deg over at the top (a Matty or Power Swap going past the bar) is not a Jump Rope: the real
// ones are nearly level up there
function leanHop() { const g = siteJump(); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 1.2) / 1.6)), a = 1.15 * Math.sin(Math.PI * k); return t < 1.2 ? s : { pos: s.pos, q: basisQ(v3(1, 0, 0), v3(0, Math.cos(a), -Math.sin(a))) }; }; }
const lh = fly(W, leanHop(), 6);
check('a hop leaning well over at the top is not a Jump Rope', !lh.includes('Jump Rope'), lh.join(', ') || 'nothing');
// a 540 Immelmann: under the bar, half a loop up to its back, then a roll and a half as it crosses over sideways
function immel540(dir) { const g = underThenOver(), X1 = v3(1, 0, 0), Z1 = v3(0, 0, -1), I = basisQ(v3(1, 0, 0), v3(0, 1, 0)); return t => {
  const u = Math.min(1, Math.max(0, (t - 1.05) / 0.3)) * Math.PI, r = Math.min(1, Math.max(0, (t - 1.35) / 0.55)) * 2.8 * Math.PI * dir;
  return { pos: g(t).pos, q: qmul(qmul(I, qaxis(X1, u)), qaxis(Z1, r)) }; }; }
const im = [...fly(W, immel540(1), 6), ...fly(W, immel540(-1), 6)];
check('half a loop up, then a long roll over the bar (a 540 Immelmann), is not a Double Dutch', !im.includes('Double Dutch'), im.join(', ') || 'nothing');
// begun beside the bar and rolling on well past once round: a long roll flown past it, not a loop round it
function besideRoll(T = 2) { const g = besideLoop(T); return t => { const ph = Math.min(1, Math.max(0, (t - 0.8) / T)) * 2.4 * Math.PI; return { pos: g(t).pos, q: basisQ(v3(1, 0, 0), v3(0, Math.cos(ph), Math.sin(ph))) }; }; }
const br = fly(W, besideRoll(), 6);
check('a roll that carries on past once round, begun beside the bar, is not a Side Loop', !br.includes('Side Loop'), br.join(', ') || 'nothing');
// bob's fourth round, 2026-12-23. The yaw, then over the bar well above it, or after only half a quarter turn: ordinary flying past it, no jump
function highHop() { const g = siteJump(); return t => { const s = g(t); return { pos: v3(s.pos.x, s.pos.y + 0.8, s.pos.z), q: s.q }; }; }
function crabHop() { const g = siteJump(); return t => { const s = g(t), ya = (35 + 55 * Math.min(1, Math.max(0, (t - 0.9) / 0.5))) * Math.PI / 180; return { pos: s.pos, q: basisQ(v3(Math.sin(ya), 0, -Math.cos(ya)), v3(0, 1, 0)) }; }; }
const hh = fly(W, highHop(), 6), ch = fly(W, crabHop(), 6);
check('a yaw, then sideways over the bar well above it, is not a Jump Rope', !hh.includes('Jump Rope'), hh.join(', ') || 'nothing');
check('sideways over the bar after a 55 deg turn is not a Jump Rope', !ch.includes('Jump Rope'), ch.join(', ') || 'nothing');
// under the bar tail first (30 deg off straight back), up, and a whole roll as it goes over sideways: a Rollback's way in, not a Double Dutch's
function backFlick(back) { const g = underThenOver(), I0 = Math.PI / 180; return t => { const k = Math.min(1, Math.max(0, (t - 1.0) / 0.35)), h = (back ? -60 : 0) * (1 - k) * I0, r = Math.min(1, Math.max(0, (t - 1.35) / 0.5)) * 2 * Math.PI;
  return { pos: g(t).pos, q: qmul(basisQ(v3(Math.cos(h), 0, Math.sin(h)), v3(0, 1, 0)), qaxis(v3(0, 0, -1), r)) }; }; }
const bf = fly(W, backFlick(true), 6), ff = fly(W, backFlick(false), 6);
check('under the bar sideways and a whole roll against the travel at the top is a Double Dutch', ff.includes('Double Dutch'), ff.join(', ') || 'nothing');
check('the same begun tail first under the bar is not a Double Dutch', !bf.includes('Double Dutch'), bf.join(', ') || 'nothing');
// a slow loop round the bar, on its side as it goes under it the first time: tumbling past, not a Side Loop
function tumbleLoop(T = 2.6) { const g = sideLoop(T); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 0.4) / 0.35)) * Math.min(1, Math.max(0, (1.25 - t) / 0.35)); if (k <= 0) return s;
  const a = -1.35 * k; return { pos: s.pos, q: qmul(s.q, qaxis(v3(0, 0, -1), a)) }; }; }
const tl = fly(W, tumbleLoop(), 6);
check('a loop round the bar that starts on its side is not a Side Loop', !tl.includes('Side Loop'), tl.join(', ') || 'nothing');
// bob's fourth set, 2026-12-24. The yaw and the hop, but the nose swings on through as soon as it is over: a turn that crosses the bar, no jump
function turnOver() { const g = siteJump(); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 1.95) / 0.4)), h = Math.PI / 2 * (1 - k); return t < 1.95 ? s : { pos: s.pos, q: basisQ(v3(Math.sin(h), 0, -Math.cos(h)), v3(0, 1, 0)) }; }; }
const to = fly(W, turnOver(), 6);
check('a hop whose nose swings round to forward as it crosses is not a Jump Rope', !to.includes('Jump Rope'), to.join(', ') || 'nothing');
// the flick with no pass under it first: high over the bar, or coming back under it nose first, it is a roll that went by the bar
function highFlick(up) { const g = jumpRope(true); return t => { const s = g(t), k = Math.min(1, Math.max(0, Math.min((t - 0.8) / 0.5, (2.4 - t) / 0.5))); return { pos: v3(s.pos.x, s.pos.y + up * k, s.pos.z), q: s.q }; }; }
function noseBack() { const g = jumpRope(true); return t => { const s = g(t), k = Math.min(1, Math.max(0, (t - 2.1) / 0.4)) * Math.PI / 2; return t < 2.1 ? s : { pos: s.pos, q: basisQ(v3(Math.cos(k), 0, Math.sin(k)), v3(0, 1, 0)) }; }; }
const h0 = fly(W, highFlick(0), 6), h3 = fly(W, highFlick(3), 6), nb = fly(W, noseBack(), 6);
check('the flick low over the bar, then back under it sideways, is a Double Dutch', h0.includes('Double Dutch'), h0.join(', ') || 'nothing');
check('the same flick well above the bar is not a Double Dutch', !h3.includes('Double Dutch'), h3.join(', ') || 'nothing');
check('the same flick coming back under the bar nose first is not a Double Dutch', !nb.includes('Double Dutch'), nb.join(', ') || 'nothing');
console.log(`\n${ok}/${n} jump-rope checks`); if (ok !== n) process.exit(1);
