// Exercise the session controls with a deterministic clock and no browser, network or flight data.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
let time = 0,
  frame,
  respawns = 0,
  starts = 0,
  release;
const meter = { hidden: true, firstElementChild: { style: {} } };
const world = { title: 'Park <test>' };
const env = {
  $: () => meter,
  performance: { now: () => time },
  requestAnimationFrame: fn => ((frame = fn), 1),
  cancelAnimationFrame: () => {
    frame = null;
  },
  addEventListener() {},
  document: { addEventListener() {} },
  mode: 'fly',
  actx: null,
  session: {},
  proc: {},
  race: {},
  ME: {},
  coach: {},
  warm: {},
  train: {},
  respawn: () => respawns++,
  telCapture: () => null,
  procShow() {},
  procHide() {},
  startFlyGo: (timed, restarting) => {
    assert(timed && restarting);
    starts++;
    env.mode = 'fly';
  },
  homeN: n => n.toLocaleString('en-US'),
  combo: { active: false },
  MY_MAP: null,
  COMM_MAP: null,
  world,
  esc: x => x.replaceAll('<', '&lt;')
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/session.js'), 'utf8'), env);
async function run() {
  env.beginRetry();
  time = 749;
  env.releaseRetry();
  assert.equal(respawns, 1);
  assert.equal(starts, 0);
  env.beginRetry();
  time += 750;
  frame();
  env.releaseRetry();
  assert.equal(respawns, 1);
  assert.equal(starts, 1);
  env.beginRetry();
  env.cancelRetry();
  time += 800;
  env.releaseRetry();
  assert.equal(starts, 1);
  for (const key of ['race', 'coach', 'train', 'warm']) {
    env[key].on = true;
    assert(!env.canRetry());
    env[key].on = false;
  }
  for (const session of [null, { buzz: {} }, { finished: true }]) {
    env.session = session;
    assert(!env.canRetry());
  }
  env.session = {};
  env.telCapture = (why, packed) => {
    assert.equal(why, 'restart');
    release = packed;
    return new Promise(() => {});
  };
  const restart = env.restartSession();
  assert(!env.canRetry());
  assert.equal(starts, 1);
  release();
  await restart;
  assert.equal(starts, 2);
  const r = { total: 2000, _mtLogged: true, maxStreak: 1, kwad: { K: true }, comboBest: { pts: 100, names: ['A', 'B'] } };
  assert.match(env.sessionCard(r, null), /First map score/);
  assert.match(env.sessionCard(r, { s: 1900 }), /New map best/);
  assert.match(env.sessionCard(r, { s: 2000 }), /Matched your best/);
  assert.match(env.sessionCard(r, { s: 2010 }), /11 more points/);
  env.combo = { active: true, pts: 150, names: ['C', '<D>'] };
  const card = env.sessionCard(r, { s: 1900 });
  assert.match(card, /C \/ &lt;D/);
  assert(!card.includes('<test>'));
  assert.equal(r.total, 2000);
  console.log('Session flow passed');
}
run().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
