// Run the same physics step used for live flight and input replays.
const assert = require('node:assert/strict');
require('../src/sim.js');
require('../src/maps.js');
const S = globalThis.Sim;
const entry = S.MAPS.frequency;
assert(!entry.hidden && !entry.owner && !entry.privatePreview);
const world = entry.build();
assert.equal(world.id, entry.id);
assert.equal(world.portals.length, 2);
for (const {x} of world.portals) for (const direction of [-1, 1]) {
  const drone = new S.Drone(S.buildDrone(S.PRESETS['Air65 Racing']), S.defaultTune(), world);
  const detector = new S.TrickDetector(world);
  drone.pos = S.v3(x - .15 * direction, 19, .3);
  drone.vel = S.v3(30 * direction, .5, .1);
  drone.armed = true;
  const rc = {thr: .38, pitch: 0, roll: .1, yaw: 0};
  for (let i = 0; i < 120; i++) {
    const before = drone.vel.x;
    const crossings = drone.transits || 0;
    drone.step(rc, .001);
    if ((drone.transits || 0) > crossings) assert(Math.abs(drone.vel.x - before) < .1);
    detector.update(drone, .001, rc);
    detector.postStep(drone);
  }
  assert.equal(drone.transits, 1);
  assert(Math.abs(drone.pos.x + x) < 6 && !drone.crashed);
  assert.equal(detector.drain().length, 0);
}
// The bonus portal should only fire when open and preserve the remaining
// fraction of a physics step, including when entering backwards.
for (const direction of [-1, 1]) {
  const drone = new S.Drone(S.buildDrone(S.PRESETS['Air65 Racing']), S.defaultTune(), world);
  const rc = {thr:.38, pitch:0, roll:0, yaw:0};
  function cross(x, y, z) {
    drone.pos = S.v3(x, y, z - direction * .07);
    drone.vel = S.v3(.55, .5, 18 * direction);
    drone.armed = true;
    for (let i = 0; i < 6; i++) drone.step(rc, .001);
    assert(Math.abs(drone.vel.z - 18 * direction) < .4);
    assert(!drone.crashed);
  }
  world.sideBOpen = false;
  cross(0, 22, 20);
  assert(drone.pos.x < 1);
  world.sideBOpen = true;
  cross(4, 22, 20);
  assert(drone.pos.x < 5);
  cross(0, 22, 20);
  assert(Math.abs(drone.pos.x - 200) < .01 && Math.abs(drone.pos.y - 10) < .01);
  assert((drone.pos.z - 8) * direction > .03);
  cross(200, 10, 8);
  assert(Math.abs(drone.pos.x) < .01 && Math.abs(drone.pos.y - 22) < .01);
  assert.equal(drone.transits, 2);
}
console.log('Infinite Frequency passed');
