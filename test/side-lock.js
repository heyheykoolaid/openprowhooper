'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { S } = require('./lib');

const SIDE = 'Side-Lock Rewind';
const STALL = 'Stall Rewind';
const dt = 0.001;

// Fly sideways across the sightline to one post. Both climbs bypass the
// original flat-flight rule. Only the taller climb can earn Stall Rewind
// on the descent just after reversing. All times below are milliseconds.
function flight({ stall = false, bank = 60, pitch = 12, early = false, approach = true, steep } = {}) {
  const pole = S.makeCapsule(S.v3(0, 0, -1.5), S.v3(0, 7, -1.5), 0.06);
  const det = new S.TrickDetector({ objs: [{ id: 0, name: 'Post', kind: 'pole', prims: [pole] }] });
  det.camTilt = 0;
  const drone = Object.create(S.Drone.prototype);
  drone.armed = true;
  const events = [];
  let tick = 0, prevBank = 0, prevPitch = 0;
  const ramp = (a, b) => Math.max(0, Math.min(1, (tick - a) / (b - a)));

  function flyTo(ms, interruption) {
    while (tick < ms) {
      tick++;
      // Pass the post at 1500, stop at 2000, then retrace at 4 m/s.
      const travel = ramp(900, 2000) - ramp(2110, 3210);
      const x = approach ? 0.3 + 2.1 * ramp(200, 900) - 4.4 * travel : -0.1 - 2.2 * travel;
      const climb = stall ? 3 : 1.6;
      let y = 4 - climb * (1 - ramp(200, 1200)) - 0.15 * ramp(2120, 2170);
      if (steep === 'entry') y -= 1.5 * ramp(1500, 1800);
      if (steep === 'exit') y += 1.5 * ramp(2150, 2450);
      const pos = S.v3(x, y, 0);
      drone.vel = drone.pos ? S.mul(S.sub(pos, drone.pos), 1 / dt) : S.v3();
      drone.pos = pos;

      // Bank toward the post and pitch back. The early control still holds
      // 34 degrees at the stop but unwinds only 9 degrees after it.
      const recovery = early ? 26 * ramp(1850, 1990) + 9 * ramp(2150, 2350) : bank * ramp(2150, 2350);
      const b = (bank * ramp(1560, 1830) - recovery) * S.D2R;
      const p = pitch * S.D2R * ramp(1830, 1980);
      const rollRate = (b - prevBank) / dt;
      drone.q = S.qmul(S.qaxis(S.v3(0, 0, 1), -b), S.qaxis(S.v3(1, 0, 0), p));
      // Express the roll rate in the pitched body frame.
      drone.w = S.v3((p - prevPitch) / dt, -Math.sin(p) * rollRate, -Math.cos(p) * rollRate);
      prevBank = b;
      prevPitch = p;

      drone.time = tick * dt;
      drone.crashed = interruption === 'crash';
      const armed = !interruption;
      if (drone.armed !== armed) {
        drone.armed = armed;
        det.onArmChange(drone, armed);
      }
      det.update(drone, dt, { thr: tick < 2050 ? 0.3 : 0.5 });
      det.postStep(drone);
      events.push(...det.drain());
    }
  }
  return { det, events, flyTo };
}

test('the buzzer waits for the exit, then one clean Side-Lock scores', () => {
  const { det, events, flyTo } = flight();
  flyTo(2140); // Reversal observed, still banked, no active rotation.
  assert.deepEqual(events, []);
  assert.deepEqual(det.provisional(), []);
  assert.ok(det.busy(), 'play.js ends the session if the detector is idle here');
  const buzzer = det.time;

  flyTo(2290);
  assert.deepEqual(det.provisional(), [SIDE]);
  assert.deepEqual(events, []);
  flyTo(3400);
  assert.deepEqual(events.map(e => [e.name, e.exec, e.obstacle]), [[SIDE, 'CLEAN', 'Post']]);
  assert.ok(events[0].watch.t0 < buzzer && events[0].t > buzzer);
  const score = new S.ScoreKeeper();
  score.add(events[0]);
  assert.ok(score.total > 0);
  assert.equal(det.busy(), false);
});

test('a continuous Stall Rewind owns the overlapping reversal', () => {
  const { det, events, flyTo } = flight({ stall: true });
  flyTo(2119);
  assert.ok(det.slWait, 'the same reversal must already be under observation');
  flyTo(3400);
  assert.deepEqual(events.map(e => [e.name, e.exec]), [[STALL, 'CLEAN']]);
});

test('only a usable underpass keeps the recovered exit waiting for an under-first trick', () => {
  // A partial pitch into a roll matches the beginning of an Immelloop.
  // Hold the rotation fixed and vary only the available crossing history.
  const { det } = flight();
  const spans = [{ tok: {}, a: 1, b: 1.5 }];
  const pitch = { ax: 'P', dir: 1, raw: 105, t0: 1, t1: 1.5, spans };
  const candidate = { t0: 0.8, tDone: 1.6, toks: [pitch], spans, slRecovered: true };
  det.normalized = () => [pitch];
  det.cur = [{ ax: 'R', dir: 1, raw: 45, t0: 1.51 }];
  det.crossLog = [{ t: 0.7, kind: 'O' }];
  assert.equal(det.extendable(candidate), false);
  assert.equal(det.extendable({ ...candidate, slRecovered: false }), true);
  const under = { t: 0.5, kind: 'U', used: false };
  det.crossLog.unshift(under);
  assert.equal(det.extendable(candidate), true);
  under.used = true;
  assert.equal(det.extendable(candidate), false);
});

// Inject only the competing claim. The Side-Lock must reach confirmation
// through the same flight as the positive control.
test('a rewind claimed during confirmation cannot pay again', () => {
  const { det, events, flyTo } = flight();
  flyTo(2290);
  assert.deepEqual(det.provisional(), [SIDE]);
  det.claimUsed.add(det.rewinds[0].id);
  flyTo(3400);
  assert.deepEqual(events, []);
  assert.deepEqual(det.provisional(), []);
});

for (const at of [2140, 2290]) {
  test('an overlapping call pending at ' + at + ' ms keeps priority', () => {
    const { det, events, flyTo } = flight();
    flyTo(at);
    // A different claim spans the pass. Keep it pending past the Side-Lock
    // deadline to check both admission and the final ownership check.
    const other = { name: 'Roll', t0: 1.4, tDone: 1.9, deadline: 3, toks: [], spans: [], claims: [] };
    det.pend.push(other);
    flyTo(2295);
    if (at === 2140) assert.deepEqual(det.provisional(), ['Roll']);
    flyTo(2600);
    assert.deepEqual(events, []);
    assert.deepEqual(det.pend, [other]);
  });
}

for (const interruption of ['crash', 'disarm']) {
  for (const [stage, at] of [['observing', 2140], ['pending', 2290]]) {
    test(interruption + ' while ' + stage + ' cancels credit even after rearming', () => {
      const { det, events, flyTo } = flight();
      flyTo(at);
      if (stage === 'observing') assert.ok(det.slWait);
      else assert.deepEqual(det.provisional(), [SIDE]);
      flyTo(at + 20, interruption);
      flyTo(3400);
      assert.deepEqual(events.map(e => e.name), interruption === 'crash' ? ['Crash'] : []);
      assert.deepEqual(det.provisional(), []);
    });
  }
}

test('a crash after confirmation preserves exactly one award', () => {
  const { events, flyTo } = flight();
  flyTo(2500);
  assert.deepEqual(events.map(e => e.name), [SIDE]);
  flyTo(2550, 'crash');
  flyTo(3400);
  assert.deepEqual(events.map(e => e.name), [SIDE, 'Crash']);
});

for (const [reason, options] of [
  ['moving away without approaching the post', { approach: false }],
  ['mainly vertical entry', { steep: 'entry' }],
  ['mainly vertical exit', { steep: 'exit' }],
  ['bank away from the post', { bank: -60 }],
  ['pitch forward instead of back', { pitch: -12 }],
  ['too little unwind after the stop', { early: true }]
]) {
  test('no Side-Lock for ' + reason, () => {
    const { det, events, flyTo } = flight(options);
    flyTo(3400);
    assert.equal(det.rewinds.length, 1, 'the horizontal reversal still happened');
    assert.deepEqual(events.map(e => e.name), []);
    assert.equal(det.busy(), false);
  });
}
