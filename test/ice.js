// TC Warehouse's rink is ice (world.iceZones): a disarmed slide carries much further on it than on the concrete beside it.
// usage: node test/ice.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); const S = globalThis.Sim;
const W = S.MAPS.tcwarehouse.build(), P = S.buildDrone(S.PRESETS[Object.keys(S.PRESETS)[0]]);
function slide(x, z) {
  const d = new S.Drone(P, S.defaultTune(), W); d.reset({ pos: { x, y: 0.03, z }, yaw: -Math.PI / 2 });
  d.pos.y = 0.05; d.vel = { x: 4, y: 0, z: 0 }; d.armed = false; const rc = { thr: 0, roll: 0, pitch: 0, yaw: 0 };
  const x0 = d.pos.x; for (let i = 0; i < 4000; i++) d.step(rc, 0.001); return d.pos.x - x0;
}
const R = W.iceZones[0], ice = slide(R.x0 + 2, (R.z0 + R.z1) / 2), con = slide(R.x0 + 2, R.z0 - 2.5); // on the rink, and just north of it
let ok = 0, n = 0; const chk = (c, m) => { n++; if (c) ok++; console.log((c ? '✓ ' : '✗ ') + m); };
chk(!!W.iceZones && W.goals && W.goals.length === 2, 'the rink is ice and has two nets');
chk(ice > con * 2, `a 4 m/s slide carries ${ice.toFixed(2)} m on the ice, ${con.toFixed(2)} m on concrete`);
chk(!S.buildPlayground().iceZones, 'no ice on other maps');
console.log(`\n${ok}/${n} ice checks`); process.exitCode = ok === n ? 0 : 1;
