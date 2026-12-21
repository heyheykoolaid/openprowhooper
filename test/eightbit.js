// Run with node test/eightbit.js. No DOM or graphics context needed.
const assert = require('node:assert/strict');
require('../src/sim.js');
const S = globalThis.Sim;
const presets = Object.values(S.PRESETS).filter(s => S.PARTS.frames[s.frame].openProp);
assert.equal(new Set(presets.map(s => s.frame)).size, 6);
for (const spec of presets) {
  const frame = S.PARTS.frames[spec.frame];
  const p = S.buildDrone(spec);
  assert.deepEqual(S.fitParts(JSON.parse(JSON.stringify(spec))), spec);
  assert.deepEqual(p.warnings, []);
  assert.equal(S.PARTS.props[spec.prop].d, frame.propMax);
  assert.equal(frame.ductThrust, 1);
  for (const a of p.motors) for (const b of p.motors) {
    if (a !== b) assert.ok(Math.hypot(a.pos.x - b.pos.x, a.pos.z - b.pos.z) > p.D);
  }
  const world = { spawn: {pos: {x: 0, y: 1, z: 0}}, prims: [], objs: [] };
  const drone = new S.Drone(p, S.defaultTune(), world);
  drone.armed = true;
  for (let i = 0; i < 1000; i++) drone.step({roll: 0, pitch: 0, yaw: 0, thr: 0.65}, 0.001);
  assert.ok(Number.isFinite(drone.pos.y) && drone.pos.y > 1.02, spec.frame);
}
console.log('8BiT preset checks passed');
