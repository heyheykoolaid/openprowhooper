// Exercise the real preview samples, flight buffers and next-gate meshes without a GPU.
const fs = require('fs'), vm = require('vm'), assert = require('node:assert/strict');
require('../src/tricks');
require('../src/sim');
const RG = require('../src/racegow'), THREE = require('../vendor/three-r160.min.js');
const read = f => fs.readFileSync(__dirname + '/../src/' + f + '.js','utf8');
const guide = read('rgguide'), next = read('rgnext');
const race = { on: true, opts: { panel: true, ov: { dim: 0.9 } } };
const ctx = { RG, THREE, S: global.Sim, race, scene: new THREE.Scene(), _rg2v: new THREE.Vector3(),
  drone: {}, mode: 'fly', RG2: {}, RG2_OV_DEF: {}, rgSaveOpts() {}, $: () => null, rgClear: g => g.clear() };
vm.createContext(ctx);
vm.runInContext(read('rgroute') + '\n' +
  guide.slice(guide.indexOf('const rg2Ov ='),guide.indexOf('const rg2Hash')) +
  guide.slice(guide.indexOf('function rgFlowWindow'),guide.indexOf('function rg2Frame')) +
  next.slice(0,next.indexOf('function nxBlip')) + '\nthis.nx = NX;', ctx);
const buffer = () => new THREE.BufferAttribute(new Float32Array(440*3),3);
const P = buffer(), C = new THREE.BufferAttribute(new Float32Array(440*4),4), cam = new THREE.PerspectiveCamera();
let legs = 0, repeats = 0;
for (const make of RG.SAMPLES) {
  const t = RG.cleanTrack(make()), B = race.B = RG.buildTrack(t);
  const route = ctx.rgRoutePrepare(B, t.line);
  assert(route && !route.schematic, t.name);
  const { stops, L } = route;
  const seen = new Set();
  for (let i = 0; i < stops.length; i++) {
    const next = i % B.seq.length;
    const R = race.R = { on: i > 0, next, lap: 1, laps: 1, mode: 'timeattack' };
    const from = stops[Math.max(0,i-1)], target = stops[i];
    const pos = ctx.drone.pos = route.point((from + target)/2);
    cam.position.copy(pos);
    const range = ctx.rgFlowWindow(route,R,pos);
    assert(range.start >= from && range.start <= target);
    assert.equal(range.end, stops[i+1] ?? L.total);
    const count = ctx.rgFlowDraw(route,R,pos,cam,P,C,0.9,2);
    assert(count > 0 && count <= 220);
    for (let j = 0; j < count; j++) {
      const p = route.point(range.start+(range.end-range.start)*j/(count-1));
      const mid = new THREE.Vector3().fromBufferAttribute(P,2*j).lerp(new THREE.Vector3().fromBufferAttribute(P,2*j+1),0.5);
      assert(mid.distanceTo(p) < 0.0001, t.name);
      assert(C.getW(2*j) >= 0 && C.getW(2*j) <= 0.91);
    }
    ctx.nxTick(0.016);
    assert(ctx.nx.g.visible && ctx.nx.g.children.length === 1);
    assert.equal(ctx.nx.cur,next);
    const id = B.seq[next].eid;
    if (i < B.seq.length && seen.has(id)) repeats++;
    seen.add(id);
    legs++;
  }
  race.R.laps = 3;
  assert.equal(ctx.rgFlowWindow(route,race.R,ctx.drone.pos).end,L.total+stops[1]);
  assert.equal(ctx.rgCycleFlow(),'Minimal');
  ctx.nxTick(0.016);
  assert(ctx.nx.g.visible);
  assert.equal(ctx.rgCycleFlow(),'Off');
  ctx.nxTick(0.016);
  assert(!ctx.nx.g.visible);
  assert.equal(ctx.rgCycleFlow(),'Full Flow');
  race.R.done = true;
  assert.equal(ctx.rgFlowWindow(route,race.R,ctx.drone.pos),null);
  ctx.nxTick(0.016);
  assert(!ctx.nx.g.visible);
}
assert(repeats > 0);
console.log(RG.SAMPLES.length,'courses,',legs,'approaches,',repeats,'repeated elements, mode and finish checks passed');
