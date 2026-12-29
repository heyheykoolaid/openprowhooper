// Split S read from what the camera sees (owner, 2026-12-09: "with higher camera angle, it's less about the position of the drone, and more
// about what's happening on the screen"): the picture rolls upside down round the camera's line of sight, the view swings down through the
// ground, and comes upright looking the other way, lower. Synthetic flights flown the way a high-camera pilot flies them (the roll round the
// camera, the cruise with the nose down by the camera's tilt) through the whole detector; the private flights are the evidence (birdy's
// labelled Split S 1 -> 4 of 6 on his newest flight; every pilot's labels 717 -> 730 found).
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const { v3, qaxis, qmul, qnorm, qrot } = S, D = Math.PI / 180, conj = q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
// phases: [seconds, fn(s 0..1) -> body rotation applied after the cruise attitude]; keepVel: true = it goes on the way it went, or a
// function of time giving the speed's share along that way (1 .. -1), for a quad that brakes and flies back
function fly(tilt, phases, speed = 5, keepVel = false, objs = []) {
  const c = v3(0, Math.sin(tilt * D), -Math.cos(tilt * D)), q0 = qaxis(v3(1, 0, 0), -tilt * D), rows = [];
  let T = 0; const seg = phases.map(([dur, fn]) => { const s = { a: T, b: T + dur, fn }; T += dur; return s; });
  const att = t => { let q = q0; for (const s of seg) { const k = Math.min(1, Math.max(0, (t - s.a) / (s.b - s.a))); q = qmul(q, s.fn(k, c)); if (t < s.b) break; } return qnorm(q); };
  let p = v3(0, 8, 0); const dt = 0.01;
  for (let t = 0; t <= T + 1e-9; t += dt) {
    const q = att(t), q2 = att(t + dt), dq = qmul(conj(q), q2), ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w))), sgn = dq.w < 0 ? -1 : 1;
    const ax = ang > 1e-9 ? v3(sgn * dq.x / Math.sin(ang / 2), sgn * dq.y / Math.sin(ang / 2), sgn * dq.z / Math.sin(ang / 2)) : v3(0, 0, 0), w = v3(ax.x * ang / dt, ax.y * ang / dt, ax.z * ang / dt);
    const cf = keepVel ? qrot(q0, c) : qrot(q, c), m = speed * (typeof keepVel === 'function' ? keepVel(t) : 1), v = v3(cf.x * m, keepVel ? 0 : cf.y * m, cf.z * m);
    rows.push([t, p.x, p.y, p.z, q.w, q.x, q.y, q.z, -w.z / D, w.x / D, -w.y / D, 0.5, 0, 1, 0, 0, 0, 0, -1, 0, 0, v.x, v.y, v.z, 0, 0, 0]);
    p = v3(p.x + v.x * dt, p.y + v.y * dt, p.z + v.z * dt);
  }
  return S.replayTrace(rows, { world: { objs, prims: [] }, camTilt: tilt, debug: false }).events.map(e => e.name).filter(n => n !== 'near');
}
const cruise = s => [s, () => qaxis(v3(1, 0, 0), 0)];
const rollCam = (deg, dur = 0.6) => [dur, (k, c) => qaxis(c, -deg * D * k)];
const pull = (deg, dur = 0.8) => [dur, k => qaxis(v3(1, 0, 0), deg * D * k)];
const yaw = (deg, dur) => [dur, k => qaxis(v3(0, 1, 0), deg * D * k)];
for (const tilt of [47, 35, 20]) {
  const got = fly(tilt, [cruise(1), rollCam(180), pull(180), cruise(2.5)]);
  ok(`${tilt} deg camera: half roll round the camera, pull through: Split S (got ${got})`, got.includes('Split S'));
}
{ const got = fly(47, [cruise(1), rollCam(360, 0.9), cruise(2.5)]); ok(`47 deg: a whole roll round the camera is not a Split S (got ${got})`, !got.includes('Split S')); }
{ const got = fly(47, [cruise(1), pull(-180), rollCam(180), cruise(2.5)]); ok(`47 deg: half loop up then a half roll (Immelmann) is not a Split S (got ${got})`, !got.includes('Split S')); }
// a high camera from level flight sees sky before the half roll (birdy's 47 deg Split Ss on Haunt; bob, 2026-12-13): still a Split S
{ const got = fly(47, [cruise(0.5), pull(-47, 0.4), cruise(0.8), rollCam(180), pull(180), cruise(2.5)]); ok(`47 deg from level flight, sky in the picture: Split S (got ${got})`, got.includes('Split S')); }
// a half roll whose pull runs on round a whole loop: the picture's Split S does not take the loop (alligator man33's Powerloop on the Clappy Bars)
{ const got = fly(30, [cruise(1), rollCam(180), pull(540, 2.2), cruise(2.5)]); ok(`30 deg: half roll, then pitching on round a loop: the loop is a Powerloop (got ${got})`, got.includes('Powerloop')); }
{ const got = fly(30, [cruise(1), rollCam(180), yaw(360, 1.0), rollCam(180), cruise(2.5)]); ok(`30 deg: an inverted yaw spin is not a Split S (got ${got})`, !got.includes('Split S')); }
// Rubik's Cube by the picture (owner, 2026-12-09: "let's use the same logic to test against rubik's cubes"; birdy's 10 labelled cubes 6 -> 10):
// over by a forward half flip, a whole roll round the camera's line of sight while upside down, back up by a half flip the same way
for (const tilt of [47, 35, 20]) {
  const got = fly(tilt, [cruise(1), pull(-180, 0.4), rollCam(360, 0.8), pull(-180, 0.4), cruise(2.5)]);
  ok(`${tilt} deg camera: half flip, roll round the camera, half flip: Rubik's Cube (got ${got})`, got.includes("Rubik's Cube"));
}
{ const got = fly(47, [cruise(1), pull(-360, 0.8), cruise(2.5)]); ok(`47 deg: a plain flip is not a Rubik's Cube (got ${got})`, !got.includes("Rubik's Cube")); }
// Juicy Flick by the picture (bob, 2026-12-13: "Juicy it up"): over by a quick forward flick, a half roll round the camera back upright, and the
// roll stops there (a cube's carries on); pilots' flicks and half rolls read 115-150 deg on the gyro, under the table's 130
for (const tilt of [47, 35, 20]) {
  const got = fly(tilt, [cruise(1), pull(-180, 0.3), rollCam(180, 0.5), cruise(2.5)]);
  ok(`${tilt} deg camera: flick forward, half roll round the camera: Juicy Flick (got ${got})`, got.includes('Juicy Flick') && !got.includes("Rubik's Cube"));
}
{ const got = fly(47, [cruise(1), pull(-150, 0.3), rollCam(180, 0.5), cruise(2.5)]); ok(`47 deg: a flick short of upside down, then the half roll: Juicy Flick (got ${got})`, got.includes('Juicy Flick')); }
{ const got = fly(47, [cruise(1), pull(-180, 1.1), rollCam(180, 0.5), cruise(2.5)]); ok(`47 deg: a slow pitch over is no flick (got ${got})`, !got.includes('Juicy Flick')); }
// Trippy Spin by the picture (owner, 2026-12-09: "move on to trippies"; birdy's 47 deg camera): looking up, the picture turning round its
// centre two whole turns. These flights carry no sticks, so the stick check (roll and yaw opposed) is not tested here
for (const tilt of [47, 35]) {
  const got = fly(tilt, [cruise(1), pull(90, 0.5), rollCam(720, 2.2), pull(-90, 0.5), cruise(2)], 1.5);
  ok(`${tilt} deg camera: looking up, the picture turning twice round its centre: Trippy Spin (got ${got})`, got.includes('Trippy Spin'));
}
{ const got = fly(47, [cruise(1), pull(90, 0.5), rollCam(240, 1.0), pull(-90, 0.5), cruise(2)], 1.5); ok(`47 deg: under a lap of turning is not a Trippy Spin (got ${got})`, !got.includes('Trippy Spin')); }
{ const got = fly(47, [cruise(1), yaw(720, 2.2), cruise(2)], 1.5); ok(`47 deg: a level yaw spin is not a Trippy Spin (got ${got})`, !got.includes('Trippy Spin')); }
{ const got = fly(20, [cruise(1), rollCam(720, 1.6), cruise(2)]); ok(`20 deg: rolls round a level camera are not a Trippy Spin (got ${got})`, !got.includes('Trippy Spin')); }
// Half Matty by the picture (bob, 2026-12-13: his House of Giants Half Mattys, "that kinda half matty should be called as well"): a half
// roll round the camera onto its back, a forward half flip out, still travelling the way it went, so flying backward at the end
for (const tilt of [47, 30, 20]) {
  const got = fly(tilt, [cruise(1), rollCam(180, 0.5), pull(-180, 0.6), cruise(2.5)], 5, true);
  ok(`${tilt} deg camera: half roll, forward half flip, flying backward: Half Matty (got ${got})`, got.includes('Half Matty') && !got.includes('Split S'));
}
{ const got = fly(30, [cruise(1), rollCam(180, 0.5), pull(180, 0.8), cruise(2.5)], 5, true); ok(`30 deg: a half roll and a pull through is no Half Matty (got ${got})`, !got.includes('Half Matty')); }
// three of them one after another with nothing near are three Half Mattys, not a Half Matty Pendulum (that swings under one object; 2026-12-24);
// the same flight back and forth under a bar is still a Pendulum
const bar = { id: 1, name: 'Bar', kind: 'overunder', prims: [], obstacle: { a: v3(-20, 0, -9), b: v3(20, 0, -9), under: 8.4, over: 8.5 } };
// a second bar of the same name 3.5 m nearer (id 0): flying out the last one passed is the far one, flying back the near one
const near = { ...bar, id: 0, obstacle: { ...bar.obstacle, a: v3(-20, 0, -5.5), b: v3(20, 0, -5.5) } };
for (const tilt of [47, 40, 30, 20]) {
  const one = [rollCam(180, 0.5), pull(-180, 0.6), cruise(1.1)]; // 2.2 s each; it ends flying backward, brakes and flies the other way
  const way = t => { const k = Math.min(2, Math.max(0, Math.floor((t - 1) / 2.2))), u = Math.min(1, Math.max(0, (t - 1 - k * 2.2 - 1.6) / 0.4)); return (k % 2 ? -1 : 1) * (k < 2 ? 1 - 2 * u : 1); };
  const got = fly(tilt, [cruise(1), ...one, ...one, ...one, cruise(1.5)], 5, way);
  ok(`${tilt} deg camera: three Half Mattys in empty air stay three Half Mattys (got ${got})`, got.filter(n => n === 'Half Matty').length === 3 && !got.includes('Half Matty Pendulum'));
  const under = fly(tilt, [cruise(1), ...one, ...one, ...one, cruise(1.5)], 5, way, [bar]);
  ok(`${tilt} deg camera: the same three under one bar are a Half Matty Pendulum (got ${under})`, under.filter(n => n === 'Half Matty').length === 2 && under.includes('Half Matty Pendulum'));
  const two = fly(tilt, [cruise(1), ...one, ...one, ...one, cruise(1.5)], 5, way, [bar, near]);
  ok(`${tilt} deg camera: from one bar to another of the same name and back is no Pendulum (got ${two})`, two.filter(n => n === 'Half Matty').length === 3 && !two.includes('Half Matty Pendulum'));
}
// going over the thing on its back, close or well above it, is only the way in: still a Half Matty (bob's blind clips, 2026-12-28)
for (const tilt of [47, 30, 20]) for (const [over, want] of [[7.5, true], [5, true], [8.5, true]]) {
  const got = fly(tilt, [cruise(1), rollCam(180, 0.5), pull(-180, 0.6), cruise(2.5)], 5, true, [{ ...bar, obstacle: { ...bar.obstacle, under: over - 0.1, over } }]);
  ok(`${tilt} deg camera, bar's top at ${over} m, flown at 8 m: ${want ? 'Half Matty' : 'nothing'} (got ${got})`, want ? got.includes('Half Matty') : got.length === 0);
}
{ // the move runs from 1 s to 2 s. Dived in from above through an opening that lies flat, or upright again and back over the thing: nothing
  const d = new S.TrickDetector({ objs: [], prims: [] }), side = { kind: 'G', t: 1.8, dir: 1 }, hole = { kind: 'G', flat: true, vy: -2, up: { y: -0.8 }, t: 1.5 };
  const missed = (...X) => { d.crossLog = X; return d.halfMattyMissed(1, 2, 1.5); }; // on its back at 1.5 s
  ok('dived in through a flat opening, out at the side: no Half Matty', missed(hole, side));
  ok('in at one side of the stack, down inside it, out at another side: still one', !missed({ ...side, t: 1.1 }, hole, side));
  ok('up through a flat opening: still one', !missed({ ...hole, vy: 2 }, side));
  ok('through a flat opening upright, on the way in: still one', !missed({ ...hole, up: { y: 0.46 } }, side));
  ok('dived in through a flat opening, then back under a bar: still one', !missed(hole, { kind: 'U', t: 2.1 }));
  ok('out through a side opening alone: still one', !missed(side));
  ok('upright again, then back over the top of the thing: no Half Matty', missed({ kind: 'O', t: 2.4, hOver: 0.2 }));
  ok('the same, with something else passed under on the way in: still nothing', missed({ kind: 'U', t: 1.2 }, { kind: 'O', t: 2.4, hOver: 0.2 }));
  ok('the same, but it did come back under something: still one', !missed({ kind: 'U', t: 2.2 }, { kind: 'O', t: 2.4, hOver: 0.2 }));
  ok('upright through one flat opening, then dived in through another: no Half Matty', missed({ ...hole, t: 1.2, up: { y: 0.5 } }, hole));
  ok('over the thing on its back, close above it: still one', !missed({ kind: 'O', t: 1.6, hOver: 0.2 }));
  ok('upright again and well above the thing: still one', !missed({ kind: 'O', t: 2.4, hOver: 3 }));
}
{ // the table's: the pass under comes after the roll began, and it is not flown upright between the roll and the flip
  const d = new S.TrickDetector({ objs: [], prims: [] }), roll = { t0: 1, t1: 1.5 }, flip = { t0: 2, t1: 2.5 };
  const at = (u, up) => { d.fbIn = () => [{ up: v3(0, up, 0), f: v3(0, 0, -1) }]; return d.halfMattyOK([roll, flip], [{ kind: 'U', t: u }]); };
  ok('a pass under after the roll, on its back between: a Half Matty', at(2.4, -1));
  ok('a pass under only before the roll: not one', !at(0.4, -1));
  ok('upright between the roll and the flip: not one', !at(2.4, 1));
}
{ const got = fly(30, [cruise(1), pull(-180, 0.4), rollCam(180, 0.5), cruise(2.5)], 5, true); ok(`30 deg: a Juicy Flick is no Half Matty (got ${got})`, !got.includes('Half Matty')); }
{ const got = fly(30, [cruise(1), rollCam(360, 0.8), cruise(2.5)], 5, true); ok(`30 deg: a whole roll is no Half Matty (got ${got})`, !got.includes('Half Matty')); }
console.log(`camview: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
