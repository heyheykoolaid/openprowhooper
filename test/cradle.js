'use strict';
// Use real generated movements and the game detector. Never rely on a named
// map object or a saved pilot recording to decide whether a swing counts.
const assert = require('node:assert/strict');
const { S, world } = require('./lib');
require('../src/maneuvers');
const M = globalThis.Maneuvers;

function swings(seed, tilt, gap, count, exit) {
  const m = M.make('Cradle', world, seed, { tilt, wobble: 0 });
  // The generator flies in for 1.4 s and continues backward for 1.6 s.
  const enter = 1.4, back = m.T - 1.6, cycle = gap + back - enter;
  const last = back + (count - 1) * cycle, end = last + 1.6;
  const center = m.at(enter).pos, start = m.at(0);
  const forward = S.mul(S.sub(center, start.pos), 1 / enter);
  const speed = v => Math.hypot(v.x, v.z);
  const incoming = speed(forward), outgoing = speed(S.sub(m.at(m.T).pos, center)) / 1.6;
  function path(t) {
    if (t <= back) return m.at(t);
    if (t >= last) return m.at(back + t - last);
    const s = (t - back) % cycle;
    if (s >= gap) return m.at(enter + s - gap);
    // Match both velocities as we brake, turn around and fly forward again.
    const h = s / gap, distance = -gap * h * (1 - h) * (outgoing * (1 - h) + incoming * h);
    return { pos: S.add(center, S.mul(forward, distance / incoming)), q: start.q };
  }
  return {
    // Leave time for the obstacle hold even when the last Roll is clean.
    T: end + (exit === 'roll' ? 2 : 0),
    at(t) {
      const state = path(t);
      if (exit === 'flat' && t >= back + gap) return { ...state, q: start.q };
      if (exit !== 'roll') return state;
      const h = Math.max(0, Math.min(1, (t - end + 0.42) / 0.61));
      const angle = 2 * Math.PI * h * h * (3 - 2 * h);
      return { ...state, q: S.qmul(state.q, S.qaxis(S.v3(0, 0, -1), angle)) };
    }
  };
}

for (const tilt of [10, 30, 45]) {
  for (const seed of [11, 12, 13, 14, 15, 16]) {
    const pair = swings(seed, tilt, 1.85, 2, 'roll');
    const calls = M.detect(pair, world, tilt, { rows: true });
    const { rows } = calls;
    const replay = S.replayTrace(rows, { world, from: rows[0][0], to: rows.at(-1)[0], tail: 0, camTilt: tilt });
    for (const events of [calls, replay.events]) {
      assert.deepEqual(events.map(e => e.name), ['Cradle', 'Cradle', 'Roll'], 'two complete swings and an independent exit');
      assert.equal(events[2].exec, 'CLEAN');
      assert.ok(events[1].watch.t0 > events[0].t, 'a later swing must not inherit an earlier start at the buzzer');
    }
  }
  for (const gap of [1.25, 2.05]) {
    const triple = M.detect(swings(12, tilt, gap, 3), world, tilt);
    assert.deepEqual(triple.map(x => x.name), ['Cradle', 'Cradle', 'Cradle']);
    const flat = M.detect(swings(12, tilt, gap, 2, 'flat'), world, tilt);
    assert.deepEqual(flat.map(x => x.name), ['Cradle'], 'flat retrace must not borrow pitch from a previous swing');
    assert.equal(flat[0].t, triple[0].t);
  }
  const whip = M.detect(M.make('Whiplash', world, 1, { tilt, wobble: 0 }), world, tilt);
  assert.deepEqual(whip.map(x => x.name), ['Whiplash']);
}
console.log('Cradle checks passed');
