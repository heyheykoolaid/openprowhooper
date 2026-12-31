// Menu, room, rewards and result input, without a WebGL context or public posts.
const fs = require('node:fs'),
  vm = require('node:vm'),
  assert = require('node:assert/strict');
require('../src/tricks');
require('../src/sim');
const RG = require('../src/racegow'),
  THREE = require('../vendor/three-r160.min.js');
const src = f => fs.readFileSync(__dirname + '/../src/' + f + '.js', 'utf8');
const part = (f, a, b) =>
  src(f)
    .split(a)
    .slice(1)
    .map(s => a + s)[0]
    .split(b)[0];
const values = new Map(),
  store = { get: (k, d) => values.get(k) ?? d, set: (k, v) => values.set(k, v) };
const canvas = new Proxy({}, { get: () => () => {} });
const tracks = RG.SAMPLES.map(f => RG.cleanTrack(f()));
let clicks = 0,
  rc = { thr: 0, yaw: -1, roll: 1 };
const ctx = {
  race: { newCups: [] },
  RG,
  THREE,
  store,
  ART: { clappy: {} },
  pilotName: () => 'test',
  document: { createElement: () => ({ getContext: () => canvas }) },
  fsDevice: () => ({ m: 'radio' }),
  fsSticks: () => rc,
  stickMode: () => 0,
  STICK_MODES: [['yaw', '', 'roll']],
  $: () => ({ click: () => clicks++ })
};
vm.createContext(ctx);
vm.runInContext(
  part('academy', 'function fsGym(', '    const star = poster(') +
    '}\n' +
    part('raceedit', 'let rgStockTracks;', 'function rgList') +
    src('rgrace').slice(src('rgrace').indexOf('function rgMedals()')),
  ctx
);
const gym = ctx.fsGym(true);
assert(gym.isGroup && gym.children.some(x => x.isInstancedMesh) && gym.children.some(x => x.isHemisphereLight));
for (const t of tracks) {
  const g = ctx.rgTargets(t);
  assert(g.gold > 0 && g.silver > g.gold);
  assert.equal(ctx.rgEarn(t, g.silver + 1), 'Bronze');
  assert.equal(ctx.rgEarn(t, g.silver), 'Silver');
  assert.equal(ctx.rgEarn(t, g.gold), 'Gold');
  assert.equal(ctx.rgEarn(t, g.silver), '');
  t.elements[0].x += 1;
  assert.equal(ctx.rgTargets(t), null);
}
for (let i = 0; i < 20; i++) ctx.rgRetryTick(0.05);
assert.equal(clicks, 0);
rc = { thr: 0, yaw: 0, roll: 0 };
ctx.rgRetryTick(0.05);
ctx.rgRetryTick(0.05);
assert.equal(clicks, 1);
console.log('Gym scene, 27 targets, custom courses excluded, controller retry passed');
