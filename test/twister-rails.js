'use strict';
// Supply the detector with already recognised candidates. The question here is
// whether a second commitment is justified, independent of the pilot profile.
const assert = require('node:assert/strict');
require('./lib.js');
const tw = 'Matty Twister';
function bridge(x, base) {
  return [-1, 0, 1].map((side, i) => {
    const z = side * 1.2,
      y = side ? 6 : 5,
      r = side ? 0.03 : 0.1;
    const a = { x: x - 6, y, z },
      b = { x: x + 6, y, z };
    const obstacle = { a, b, under: y - r, over: y + r };
    const solid = side
      ? { type: 'capsule', a, b, r }
      : {
          type: 'box',
          m: [1, 0, 0, 0, 1, 0, 0, 0, 1],
          c: { x, y, z },
          h: { x: 6, y: r, z: 1.2 },
          aabb: { min: { y: y - r }, max: { y: y + r } }
        };
    return { id: base + i, name: 'Same name', obstacle, prims: [solid] };
  });
}
function run({ dir = 1, reverse = false, step = 0.1, interrupt, other = false, lead = 0, first = tw, laps = 1, grade = 'CLEAN' } = {}) {
  const objs = [...bridge(0, 0), ...bridge(16, 3)];
  if (reverse) {
    const s = objs[0].obstacle;
    [s.a, s.b] = [s.b, s.a];
  }
  const d = new Sim.TrickDetector({ objs });
  assert.equal(d.bridgePasses.parts.size, 6);
  d.watcher = { review: p => ({ checks: [], t0: p.t0, t1: p.tDone, conf: 1 }), learn() {} };
  d.grade = () => ({ exec: grade, clean: 95, notes: [] });
  let t = 0;
  function cross(kind, k, next = false) {
    const sign = kind === 'O' ? dir : -dir,
      i = sign === 1 ? k : 2 - k;
    const c = { kind, obj: i + (next ? 3 : 0), dir: i === 0 && reverse ? -sign : sign, t: (t += step) };
    const dr = { armed: true, pos: { x: next ? 16 : 0, y: kind === 'O' ? 7 : 4, z: 1.2 * (i - 1) } };
    if (kind === 'U' && k === 1) {
      if (interrupt === 'hit') dr.contactThisStep = true;
      if (interrupt === 'disarm') dr.armed = false;
      if (interrupt === 'side') dr.pos.x = 8;
      if (interrupt === 'skip') return;
    }
    d.bridgePasses.tick(dr, t, [c], 0);
    return c;
  }
  function award(name, o, u, t0) {
    d.time = t;
    const p = { name, t0, tDone: u.t, part: [o, u], toks: [], spans: [], obstacle: 'Same name', whole: true };
    d.pend.push(p);
    d.commit(p, t);
    assert(!d.pend.includes(p));
    assert(!u.used);
  }
  for (let i = 0; i < laps; i++) {
    const a = cross('O', 0);
    cross('O', 1);
    const b = cross('O', 2);
    award(first, b, cross('U', 0), b.t + lead);
    cross('U', 1);
    award(tw, other ? { ...a, obj: a.obj + 3 } : a, cross('U', 2, other), a.t);
  }
  const result = d.out.map(e => e.name);
  d.reset();
  assert(!d.bridgePasses.last && !d.bridgePasses.over.size && !d.bridgePasses.under.size);
  return result;
}
for (const dir of [1, -1])
  for (const reverse of [true, false]) {
    const cfg = { dir, reverse };
    for (const step of [0.035, 0.1, 0.28, 0.7]) assert.deepEqual(run({ ...cfg, step }), [tw]);
    assert.deepEqual(run({ ...cfg, laps: 3 }), [tw, tw, tw]);
    assert.deepEqual(run({ ...cfg, grade: 'BUMP' }), [tw]);
    assert.deepEqual(run({ ...cfg, first: 'Matty Flip' }), ['Matty Flip', tw]);
    assert.deepEqual(run({ ...cfg, other: true }), [tw, tw]);
    assert.deepEqual(run({ ...cfg, lead: 0.001 }), [tw, tw]);
    for (const interrupt of ['hit', 'disarm', 'side', 'skip']) assert.deepEqual(run({ ...cfg, interrupt }), [tw, tw]);
  }
const ambiguous = bridge(0, 0);
ambiguous.push({ ...ambiguous[0], id: 3 });
assert(!new Sim.TrickDetector({ objs: ambiguous }).bridgePasses);
console.log('Bridge Twister checks passed');
