// A bank nested in the inverted turn can also match the Half Mavvy suffix.
'use strict';
const assert = require('node:assert/strict');
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
const world = S.buildPlayground();

function fixture(dir = 1) {
  const d = new S.TrickDetector(world);
  const turn = (ax, sign, t0, t1, inv) => {
    const tok = { ax, dir: sign, raw: 180, deg: 180, n: 100, inv, t0, t1 };
    return { ...tok, spans: [{ tok, a: t0, b: t1 }] };
  };
  const turns = [
    turn('P', 1, 0.9, 1.6, false), turn('Y', dir, 1.5, 1.95, true),
    turn('R', -dir, 1.55, 1.85, true), turn('P', -1, 1.9, 2.5, false)
  ];
  const pass = (kind, dir, t, fwdDot, upY) => ({ kind, dir, t, fwdDot, upY, latDot: 0, spd: 7, obj: 1, name: 'beam' });
  d.crossLog = [pass('U', 1, 1, 1, 1), pass('O', -1, 1.7, -1, -1), pass('U', 1, 2.5, -1, 1)];
  // Sample just either side of both boundaries. The pitch before entry
  // cancels, leaving exactly a quarter turn at the start of yaw.
  d.attLog = [[0.99, 0, 0, 0, 18], [1.01, 0, 0, 0, 22], [1.49, 0, 0, 0, 108], [1.51, 0, 0, 0, 112]];
  d.time = 2.5;
  d.stayedUpright = (a, b) => b < 1.6;
  d.noseSpeed = () => -2;
  d.watcher.pre = () => true;
  return { d, turns };
}

for (const sign of [-1, 1]) {
  const { d, turns } = fixture(sign);
  const [up, yaw, roll, out] = turns;
  assert.equal(d.matchObstacle([roll, out], d.crossLog).name, 'Half Mavvy');
  const pool = d.candidates(turns, true);
  const candidates = pool.filter(c => c.name === 'Half Mavvy' || c.name === 'Barani');
  assert.deepEqual(candidates.map(c => c.name), ['Barani']);
  assert.deepEqual(candidates[0].toks, [up, yaw, out]);
  // Exercise the real winner and overlap bookkeeping. Claim the bank
  // and exit pitch once, leaving the following Roll's timer alone.
  d.normalized = () => turns;
  d.candidates = () => pool;
  d.eventCands = () => [];
  d.trigger(d.time, false);
  assert.equal(d.pend.length, 1);
  assert.equal(d.pend[0].name, 'Barani');
  assert.deepEqual(d.pend[0].spans, [...roll.spans, ...out.spans]);
  assert.equal(d.pend[0].claims.length, 3);
}

for (const change of [
  d => { d.attLog[2][4] -= 1; },
  d => { d.attLog[3][0] += 0.1; },
  d => { d.attLog.length = 0; },
  d => { d.watcher.pre = name => name !== 'Barani'; },
  (_, turns) => { turns[2].t1 = 2; },
  (_, turns) => { turns[2].inv = false; },
  (_, turns) => { turns[1].inv = false; },
  (_, turns) => { turns[1].raw = 45; }
]) {
  const { d, turns } = fixture();
  change(d, turns);
  const pool = d.candidates(turns, true);
  assert(pool.some(c => c.name === 'Half Mavvy'));
  assert(!pool.some(c => c.name === 'Barani'));
}
console.log('Barani approach checks passed');
