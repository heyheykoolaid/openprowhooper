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
console.log('Infinite Frequency passed');
