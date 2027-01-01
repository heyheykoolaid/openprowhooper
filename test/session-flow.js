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
  deferScoreExit: () => false,
  finishImmelExit() {},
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
  ART: {}, // the wall art may have failed to load: the card must still draw
  TRACE_HZ: 100,
  recap: { id: 1, events: [], trace: { length: 1000 } },
  recapSpan: () => [0, 10],
  fmtT: String,
  esc: x => x.replaceAll('<', '&lt;')
};
vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/session.js'), 'utf8') + '\nthis.finishCalls = finishCalls;', env);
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
  let settled = false;
  env.finishImmelExit = () => { settled = true; };
  env.telCapture = (why, packed) => {
    assert(settled, 'settle pending awards before packing the previous run');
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
  const r = { total: 2000, _mtLogged: true, maxStreak: 1, kwad: { K: true }, comboBest: { pts: 100, names: ['A', 'B'] }, log: [] };
  assert.match(env.sessionCard(r, null), /First map score/);
  assert.match(env.sessionCard(r, { s: 1900 }), /New map best/);
  assert.match(env.sessionCard(r, { s: 2000 }), /Matched your best/);
  assert.match(env.sessionCard(r, { s: 2010 }), /11 more points/);
  // The open combo beats the banked one, and its scored tricks are the highlights.
  env.combo = { active: true, pts: 150, names: ['C', '<D>'] };
  for (const [i, name] of env.combo.names.entries()) {
    const event = { t0: i + 1, t: i + 2 },
      row = { name, net: 75 };
    env.recap.events.push(event);
    r.log.push(row);
    env.finishCalls.set(row, { event, group: env.combo.names });
  }
  const card = env.sessionCard(r, { s: 1900 });
  assert.match(card, /Best combo<b>150/);
  assert.match(card, /Combo highlights/);
  assert.match(card, / C <b>\+75/);
  assert.match(card, / &lt;D> <b>\+75/);
  assert(!card.includes('<D>'));
  assert(!card.includes('srClappy'));
  assert(!card.includes('<test>'));
  env.ART.clappy = { src: 'clappy.webp' };
  assert.match(env.sessionCard(r, null), /class="srClappy" src="clappy.webp"/);
  assert.equal(r.total, 2000);
  console.log('Session flow passed');
}
run().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
