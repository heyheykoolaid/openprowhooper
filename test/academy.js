// Run with node test/academy.js. Use the same 1 ms simulation and course evaluator as the lessons.
const assert = require('node:assert/strict');
const fs = require('node:fs');
require('../src/sim.js');
const src = fs.readFileSync(__dirname + '/../src/academy.js', 'utf8');
const { syllabus, makeStudent, lessonStep, fsDemoPilot } = new Function(
  'S',
  src.slice(src.indexOf('const firstSteps ='), src.indexOf('function fsGym()')) +
    'return { syllabus, makeStudent, lessonStep, fsDemoPilot };'
)(globalThis.Sim);
assert.equal(new Set(syllabus).size, 22);
const neutral = { thr: 0.5, yaw: 0, pitch: 0, roll: 0 };
for (let i = 1; i <= 12; i++) {
  const g = makeStudent(i);
  for (let n = 0; n < 35000 && !g.done; n++) lessonStep(g, fsDemoPilot(g), true);
  assert.ok(g.ok, syllabus[i] + ' — ' + (g.reason || 'demo timed out'));
  const idle = makeStudent(i);
  for (let n = 0; n < 6000 && !idle.done; n++) lessonStep(idle, neutral, true);
  assert.ok(!idle.ok, syllabus[i] + ' should require input');
}
const miss = makeStudent(8);
miss.d.pos.x = 3.5;
miss.d.pos.z = 1.001;
miss.d.vel.z = -2;
lessonStep(miss, neutral, true);
assert.ok(miss.done && !miss.ok);
const hard = makeStudent(6);
hard.d.pos.y = .066;
hard.d.vel.y = -4;
hard.t = 1;
lessonStep(hard, neutral, true);
assert.ok(hard.done && !hard.ok);
const low = makeStudent(11);
low.d.pos.z = .001;
low.d.vel.z = -2;
low.stage = 1;
lessonStep(low, neutral, true);
assert.ok(low.done && !low.ok);
console.log('Flight School — 12 demos, 12 idle controls, missed gate, hard landing and high approach passed');
