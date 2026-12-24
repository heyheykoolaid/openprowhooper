// Fairer grades (bob, 2026-12-24: "Yes to sloppy grades"): a trick found by its whole shape or read from the picture is graded by how it was
// flown, not by a fixed cost, and a roll round what a tilted camera sees is not marked down for the yaw that tilt asks for. The 70 % line is
// where it was, and real faults (a hover in the middle, turning back, wobbling, a knock) still cost what they did.
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim; let pass = 0, fail = 0;
const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const { v3, qaxis, qmul, qnorm, qrot } = S, D = Math.PI / 180, conj = q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z }), X = v3(1, 0, 0);
// phases: [seconds, fn(s 0..1, camera axis) -> body rotation], flown from a cruise with the camera level (as test/camview.js)
function fly(tilt, phases, speed = 5, keepVel = false) {
  const c = v3(0, Math.sin(tilt * D), -Math.cos(tilt * D)), q0 = qaxis(X, -tilt * D), rows = [];
  let T = 0; const seg = phases.map(([dur, fn]) => { const s = { a: T, b: T + dur, fn }; T += dur; return s; });
  const att = t => { let q = q0; for (const s of seg) { const k = Math.min(1, Math.max(0, (t - s.a) / (s.b - s.a))); q = qmul(q, s.fn(k, c)); if (t < s.b) break; } return qnorm(q); };
  let p = v3(0, 8, 0); const dt = 0.01;
  for (let t = 0; t <= T + 1e-9; t += dt) {
    const q = att(t), dq = qmul(conj(q), att(t + dt)), ang = 2 * Math.acos(Math.min(1, Math.abs(dq.w))), g = dq.w < 0 ? -1 : 1;
    const k = ang > 1e-9 ? g * ang / dt / Math.sin(ang / 2) : 0, w = v3(dq.x * k, dq.y * k, dq.z * k), cf = keepVel ? qrot(q0, c) : qrot(q, c), v = v3(cf.x * speed, keepVel ? 0 : cf.y * speed, cf.z * speed);
    rows.push([t, p.x, p.y, p.z, q.w, q.x, q.y, q.z, -w.z / D, w.x / D, -w.y / D, 0.5, 0, 1, 0, 0, 0, 0, -1, 0, 0, v.x, v.y, v.z, 0, 0, 0]);
    p = v3(p.x + v.x * dt, p.y + v.y * dt, p.z + v.z * dt);
  }
  const r = S.replayTrace(rows, { world: { objs: [], prims: [] }, camTilt: tilt, debug: false }), E = r.events.filter(e => e.name !== 'near');
  E.det = r.det; return E;
}
const still = s => [s, () => qaxis(X, 0)], rollCam = (deg, dur = 0.6) => [dur, (k, c) => qaxis(c, -deg * D * k)], pull = (deg, dur = 0.8) => [dur, k => qaxis(X, deg * D * k)];
const wob = (deg, dur, amp) => [dur, (k, c) => qmul(qaxis(c, -deg * D * k), qaxis(X, amp * D * Math.sin(k * 6 * Math.PI)))];
const show = E => E.map(e => `${e.name} ${e.exec} ${e.clean} [${e.notes}]`).join('; ');
const is = (n, E, name, exec, note) => { const e = E.find(e => e.name === name); ok(`${n}: ${name} ${exec} (got ${show(E)})`, e && e.exec === exec && (exec === 'BUMP' || (e.clean >= 70) === (exec === 'CLEAN')) && (!note || e.notes.includes(note))); };
for (const tilt of [20, 35, 47, 57]) {
  is(`${tilt} deg`, fly(tilt, [still(1), rollCam(180), pull(180), still(2.5)]), 'Split S', 'CLEAN');
  is(`${tilt} deg, hanging on its back`, fly(tilt, [still(1), rollCam(180), still(0.8), pull(180), still(2.5)]), 'Split S', 'SLOPPY', 'hesitated');
  is(`${tilt} deg`, fly(tilt, [still(1), pull(-180, 0.4), rollCam(360, 0.8), pull(-180, 0.4), still(2.5)]), "Rubik's Cube", 'CLEAN');
}
for (const tilt of [20, 35, 47]) {
  is(`${tilt} deg`, fly(tilt, [still(1), pull(-180, 0.3), rollCam(180, 0.5), still(2.5)]), 'Juicy Flick', 'CLEAN');
  is(`${tilt} deg`, fly(tilt, [still(1), rollCam(180, 0.5), pull(-180, 0.6), still(2.5)], 5, true), 'Half Matty', 'CLEAN');
  is(`${tilt} deg, hanging on its back`, fly(tilt, [still(1), rollCam(180, 0.5), still(0.7), pull(-180, 0.6), still(2.5)], 5, true), 'Half Matty', 'SLOPPY', 'hesitated');
}
is('47 deg, turned back twice on the way', fly(47, [still(1), rollCam(180, 0.5), pull(-90, 0.3), pull(60, 0.25), pull(-70, 0.25), pull(60, 0.25), pull(-140, 0.4), still(2.5)], 5, true), 'Half Matty', 'SLOPPY', 'went back on itself');
// bob's blind clips (2026-12-24): a slow pull that never stops turning is not hesitating; a flick whose flip is then half undone is SLOPPY; a trick the
// rotation tables find is graded by its shape like any other
is('20 deg, a slow pull that keeps turning', fly(20, [still(1), rollCam(180, 0.5), pull(45, 1), pull(135, 0.6), still(2.5)]), 'Split S', 'CLEAN');
{ const d = fly(30, [still(0.5), pull(-180, 0.3), rollCam(90, 0.3), pull(95, 0.3), rollCam(90, 0.3), still(1)]).det, g = d.moveGrade('Juicy Flick', 0.5, 1.7); ok(`a flick whose flip is half undone as it rolls out is SLOPPY (${JSON.stringify(g)})`, g && g.exec === 'SLOPPY' && g.notes.includes('went back on itself')); }
for (const way of [-1, 1]) { const g = fly(20, [still(0.5), pull(180 * way, 0.35), rollCam(360, 0.7), pull(180 * way, 0.35), still(1)]).det.moveGrade("Rubik's Cube", 0.5, 1.9); ok(`a cube flipped ${way < 0 ? 'forward' : 'backward'} is CLEAN (${JSON.stringify(g)})`, g && g.exec === 'CLEAN'); }
{ const E = fly(25, [still(1), pull(-180, 0.3), rollCam(180, 0.3), still(2.5)]), e = E.find(e => e.name === 'Juicy Flick'); ok(`a Juicy Flick from the tables is not marked off-axis for its own flip (got ${show(E)})`, e && e.exec === 'CLEAN' && !e.notes.includes('off-axis')); }
is('47 deg', fly(47, [still(1), pull(90, 0.5), rollCam(720, 2.2), pull(-90, 0.5), still(2)], 1.5), 'Trippy Spin', 'CLEAN');
is('47 deg, in fits and starts', fly(47, [still(1), pull(90, 0.5), ...[0, 1, 2, 3, 4, 5].flatMap(() => [rollCam(120, 0.15), rollCam(8, 0.35)]), pull(-90, 0.5), still(2)], 1.5), 'Trippy Spin', 'SLOPPY');
// a whole roll round the camera's line of sight is the same roll at any tilt; one that wobbles is off-axis at any tilt
{
  const flat = fly(0, [still(1), rollCam(360, 0.8), still(2.5)])[0];
  for (const tilt of [45, 57, 60]) {
    const e = fly(tilt, [still(1), rollCam(360, 0.8), still(2.5)]).find(e => e.name === 'Roll');
    ok(`${tilt} deg: a roll round the line of sight grades as a level camera's does (${e && e.clean} vs ${flat.clean})`, e && e.exec === 'CLEAN' && !e.notes.includes('off-axis') && Math.abs(e.clean - flat.clean) <= 12);
  }
}
for (const tilt of [0, 45]) { const E = fly(tilt, [still(1), wob(360, 0.8, 25), still(2.5)]), e = E.find(e => e.name === 'Roll'); ok(`${tilt} deg: a roll that wobbles in pitch is off-axis (got ${show(E)})`, e && e.notes.includes('off-axis')); }
// a True Barani is flown several ways round, with a yaw on its back: its turns are not a fault, a hang in the middle is
{
  const yawOver = (deg, dur) => [dur, k => qaxis(v3(0, 1, 0), deg * D * k)], grade = (hang) => { const E = fly(25, [still(0.5), pull(-180, 0.5), yawOver(90, 0.4), still(hang), yawOver(90, 0.4), pull(180, 0.6), still(0.5)]); return E.det.moveGrade('True Barani', 0.5, 2.4 + hang); };
  const good = grade(0), hung = grade(0.8);
  ok(`True Barani: CLEAN when it flows (${JSON.stringify(good)}), SLOPPY when it hangs on its back (${JSON.stringify(hung)})`, good && hung && good.exec === 'CLEAN' && hung.exec === 'SLOPPY' && hung.notes.includes('hesitated'));
}
// a knock on the way is a BUMP whatever the rest looked like
{ const d = new S.TrickDetector({ objs: [], prims: [] }); d.attLog = []; const g = d.viewGrade('Half Matty', 0, 1, 30, 'x'); ok('a knocked move read from the picture stays a BUMP', g.exec === 'BUMP' && g.clean === 30); ok('with nothing recorded it is not called clean', d.viewGrade('Half Matty', 0, 1, false, 'x').exec === 'SLOPPY'); }
console.log(`gradeparity: ${pass}/${pass + fail}`); process.exit(fail ? 1 : 0);
