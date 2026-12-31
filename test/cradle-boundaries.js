'use strict';

// Run from OPW-Cradles with node test/cradle-boundaries.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { S, replayTrace } = require('./lib');

// Keyframes are [seconds, forward metres (-Z), nose-up degrees, altitude].
// Sample at 100 Hz on integer ticks. The replay engine derives velocity from
// position and runs the real detector at 1 kHz, including arm transitions.
function payments(keys, posts = [['main', 0.65]], interruption) {
  const world = {
    objs: posts.map(([name, x, forward = 0, height = 6], id) => ({
      id, name, kind: 'pole',
      prims: [S.makeCapsule(S.v3(x, 0, -forward), S.v3(x, height, -forward), 0.06)]
    }))
  };
  const rows = [];
  for (let i = 1; i < keys.length; i++) {
    const [a, s0, p0 = 0, y0 = 2] = keys[i - 1];
    const [b, s1, p1 = 0, y1 = 2] = keys[i];
    const rate = (p1 - p0) / (b - a);
    for (let tick = Math.round(a * 100); tick < Math.round(b * 100); tick++) {
      const t = tick / 100, f = (t - a) / (b - a);
      const half = (p0 + (p1 - p0) * f) * Math.PI / 360;
      const interrupted = tick >= 75 && tick < 100;
      const armed = !(interrupted && interruption === 'disarm');
      const crashed = interrupted && interruption === 'crash';
      rows.push([
        t, 0, y0 + (y1 - y0) * f, -(s0 + (s1 - s0) * f),
        Math.cos(half), Math.sin(half), 0, 0,
        0, rate, 0, 0.5, 0, +armed, +crashed
      ]);
    }
  }
  const { events } = replayTrace(rows, { world, camTilt: 20, tail: 0.3 });
  return events.filter(e => e.name === 'Cradle' && e.exec !== 'MISSED' && e.exec !== 'CRASH');
}

// One pitch cycle passes two supports. Braking between their confirmation
// times must not turn the second pending call into a new swing.
for (const [stop, time] of [[1.89, 2.93], [2.1, 3]]) {
  test(`one reverse sweep pays once when braking at ${time}s`, () => {
    const calls = payments([
      [0, -4], [0.7, 0], [1.4, 0.7], [1.8, 1.55, 60],
      [2.3, 0, 30], [time, -stop], [4, -stop]
    ], [['near', 0.65], ['far', 2.2, 0.7]]);
    assert.equal(calls.length, 1);
  });
}

for (const interruption of ['crash', 'disarm']) {
  test(`level retrace cannot borrow pitch from before ${interruption}`, () => {
    const calls = payments([
      [0, -4], [0.35, -4, 60], [0.7, -4], [1, -4],
      [1.7, 0], [2, 1], [2.7, -3], [3, -3]
    ], undefined, interruption);
    assert.equal(calls.length, 0);
  });
}

// Both crossings happen at 5 m. Descent into the short post's height range
// begins only after the return crossing, despite its smaller lateral offset.
const highReturn = [
  [0, -4, 0, 5], [0.7, 0, 0, 5], [1, 1, 60, 5], [1.4, -0.35, 5, 5],
  [1.8, -0.85, 0, 2.2], [2.2, -1.24], [2.5, -1.24]
];
const short = ['short', 0.4, 0, 3], tall = ['tall', -0.6, 0, 6];
test('descending past an overflown short post earns nothing', () => {
  assert.equal(payments(highReturn, [short]).length, 0);
});
test('only the tall post can own the high return', () => {
  assert.deepEqual(payments(highReturn, [tall, short]).map(e => e.obstacle), ['tall']);
});

// Move the brake point across the general pass tracker's clearance threshold.
// Both approaches have their own pitch cycle and return across the same post.
for (const stop of [1.6, 1.7]) {
  test(`two same-post sweeps both pay with a ${stop} m exit`, () => {
    const calls = payments([
      [0, -4], [0.7, 0], [1, 1, 60], [1.35, 0, 30], [1.85, -stop],
      [2, -stop], [2.5, 0], [2.8, 1, 60], [3.15, 0, 30], [3.65, -stop], [4, -stop]
    ]);
    assert.equal(calls.length, 2);
    assert.ok(calls[0].t < 2.5 && calls[1].t >= 3.15, 'one payment per return');
    assert.ok(calls[1].watch.t0 > calls[0].t, 'the second approach needs its own start');
  });
}

// Keep the pitch recovery identical. The later brake adds 30 ms at 1.8 m/s.
const returnPath = [[0, -4], [0.7, 0], [1, 1, 60], [1.35, 0, 45]];
for (const lateBrake of [false, true]) {
  test(`continuous leveling counts when braking at ${lateBrake ? 1.88 : 1.85}s`, () => {
    const stop = lateBrake ? -0.954 : -0.9;
    const keys = [...returnPath, [1.85, -0.9, 26]];
    if (lateBrake) keys.push([1.88, stop, 23]);
    keys.push([2.11, stop], [2.5, stop]);
    assert.equal(payments(keys).length, 1);
  });
}
test('braking without completing the pitch recovery earns nothing', () => {
  assert.equal(payments([...returnPath, [1.85, -0.9, 45], [2.5, -0.9, 45]]).length, 0);
});

for (const position of [1.15, 1.17]) {
  test(`brief slowdown to ${position} m beyond the post keeps the approach`, () => {
    const calls = payments([
      [0, -4], [0.7, 0], [1, 1, 45], [1.2, position, 55],
      [1.4, 1.35, 60], [1.9, 0, 15], [2.6, -3], [3.2, -3]
    ]);
    assert.equal(calls.length, 1);
  });
}

for (const interruption of ['disarm', 'crash']) {
  test(`a new approach can dip nose-down after ${interruption}`, () => {
    const calls = payments([
      [0, -4], [1, -4], [1.1, -4, 15], [1.5, -2, -20],
      [1.9, 0, -20], [2.6, 1, 60], [3.3, 0], [3.8, -2.5], [4.3, -2.5]
    ], undefined, interruption);
    assert.equal(calls.length, 1);
  });
}

test('a longer exit cannot turn the descent into a pass on the short post', () => {
  const longer = [...highReturn.slice(0, -2), [2.2, -2], [2.5, -2]];
  assert.equal(payments(longer, [short]).length, 0);
});
