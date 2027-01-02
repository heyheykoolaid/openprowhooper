'use strict';
// Feed live counters and final events through the game's combo handlers and real score keeper.
const assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(require.resolve('../src/play.js'), 'utf8');
const { S } = require('./lib');
function handler(name) {
  const start = src.indexOf('function ' + name + '(');
  assert(start >= 0);
  return src.slice(start, src.indexOf('\n}', start) + 2);
}
const make = new Function('S', 'totw', `
  const hatLab = { award(){} };
  const noop = () => {}, trainOnEvent = noop, recapEvent = noop, coachEvent = noop,
    renderCombo = noop, updateBreakdown = noop, trickPop = noop, mtCount = noop,
    buzzOn = () => false, buzzLate = () => false, mapEffects = null, session = null,
    mode = 'fly', race = {on:false}, pauseDashboard = {scored:noop}, drone = {time:0},
    recap = {events:[]}, bumpWait = null, CHAIN = new Set(), window = {},
    reported = [], flightLab = {active:false,scored:(ev,row)=>reported.push(row)},
    score = new S.ScoreKeeper(totw, {}), combo = {names:[],pts:0,active:false},
    flashes = [], flash = html => flashes.push(html), esc = x => x;
  let lateTrick = null;
  ${src.slice(src.indexOf('const LAP_DROP ='),src.indexOf('window.__pwLap ='))}
  ${['comboAdd','lapSettle','onTrick'].map(handler).join('\n')}
  return {score,combo,flashes,flightLab,reported,entry:()=>lapEntry,
    lap(name,laps){window.__pwLapLive = [{name,laps}];lapTick()},
    call(name,laps,exec='CLEAN'){onTrick({name,laps,exec,basePts:laps?Math.round(S.trickPoints(name)*laps/2):undefined})}
  }
`);
const spin = 'Trippy Spin';
{
  const t = make(S, []);
  t.call('Roll');
  assert.equal(t.reported.length,0);
  t.flightLab.active=true;
  t.call('Flip');
  assert.equal(t.reported.length,1);
  assert.equal(t.reported[0],t.score.log.at(-1));
}
for (const weekly of [[], [spin]]) {
  const t = make(S, weekly);
  t.call('Roll');
  const start = t.combo.pts;
  t.lap(spin, 0.5);
  assert.equal(t.combo.names.length, 1);
  for (let n = 1; n <= 9; n++) {
    t.lap(spin, n);
    t.lap(spin, n + 0.5);
    assert.deepEqual(t.combo.names, ['Roll', spin + ' ×' + n]);
    assert.equal(t.combo.pts, start + t.score.lapHeld.net);
    assert.equal(t.combo.pts, t.score.trickScore);
    assert.equal(t.score.log.length, 1);
  }
  assert.deepEqual(t.flashes, []);
  const total = t.combo.pts;
  t.call(spin, 9);
  assert.equal(t.combo.pts, total);
  assert.equal(t.entry(), -1);
  assert.equal(t.score.log.length, 2);
  // The repeat ladder is exhausted. A zero-value bank still occupies one slot.
  t.lap(spin, 1);
  t.call(spin, 1);
  assert.equal(t.combo.pts, total);
  assert.equal(t.entry(), -1);
  assert.deepEqual(t.combo.names, ['Roll', spin + ' ×9', spin + ' ×1']);
}
const solo = make(S, []);
solo.lap(spin, 1);
assert.equal(solo.combo.pts, S.trickPoints(spin) / 2);
solo.lap(spin, 2);
solo.call(spin, 2, 'SLOPPY');
assert.equal(solo.combo.pts, solo.score.trickScore);
assert.deepEqual(solo.combo.names, [spin + ' ×2 (sloppy)']);
const transition = make(S, []);
transition.lap('Orbits', 1);
transition.lap(spin, 2);
assert.equal(transition.combo.pts, transition.score.trickScore);
assert.deepEqual(transition.combo.names, [spin + ' ×2']);
console.log('Live Trippy Spin combo checks passed');
