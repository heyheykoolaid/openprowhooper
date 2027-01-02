'use strict';
// Exercise the page's contact order, real detector settlement and real score keeper.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const play = fs.readFileSync(require.resolve('../src/play.js'), 'utf8');
const recapSrc = fs.readFileSync(require.resolve('../src/recap.js'), 'utf8');
require('../src/tricks');
require('../src/sim');
const S = globalThis.Sim;
const world = S.buildPlayground();
function handler(name, source = play) {
  const start = source.indexOf('function ' + name + '(');
  assert(start >= 0, name);
  return source.slice(start, source.indexOf('\n}', start) + 2);
}
const handlers = ['lateBumpCheck', 'pendingImmel', 'betweenBumpCheck', 'betweenBumpApply', 'betweenBumpTick',
  'drainLateCalls', 'finishImmelBoundary', 'finishImmelExit', 'onTrick', 'buzzLate', 'buzzOn']
  .map(name => handler(name)).join('\n');
const trial = new Function('S', 'world', 'worker', 'preview', 'kind', `
  const hatLab = { award(){} };
  const noop = () => {}, flash = noop, trainOnEvent = noop, coachEvent = noop, comboAdd = noop,
    comboEnd = noop, renderCombo = noop, updateBreakdown = noop, trickPop = noop, esc = x => x,
    mapEffects = null, flightLab = {active:false}, pauseDashboard = { scored: noop }, combo = { pts: 0 }, session = null,
    race = { on: false }, recap = { events: [], trace: [] }, counted = [],
    mtCount = r => { if (mode === 'fly') counted.push(r.name); },
    score = new S.ScoreKeeper([], {}), drone = { time: 1, armed: true },
    detector = new S.TrickDetector(world), DW = { on: worker, late: [] },
    TOUCH_TRICKS = new Set(['Wall Tap']), BUMP_WAIT = 2;
  let lateTrick = null, bumpWait = null, mode = 'fly';
  ${handlers}
  ${handler('recapEvent', recapSrc)}
  detector.immelPreview = preview;
  detector.time = 1;
  const call = (name, t, basePts) => ({ name, t, t0: t - .5, exec: 'CLEAN', basePts, clean: 100 });
  if (kind === 'early') onTrick(call('Roll', .7, 50));
  else if (kind !== 'exit' && kind !== 'first') score.streak = 1.5;
  drone.time = 1.3;
  const ev = call('Immelmann', 1, 250);
  if (!preview) onTrick(ev);
  else if (worker) DW.immel = structuredClone(ev);
  else detector.immelHold = { ev };
  if (kind === 'exit') {
    mode = 'paused';
    finishImmelExit();
    finishImmelExit();
  } else {
    const age = kind === 'early' ? .2 : .7;
    drone.time += age;
    drone.contactThisStep = true;
    drone.lastImpact = S.BUMP_AFTER + 1;
    if (lateTrick) lateBumpCheck();
    betweenBumpCheck();
    detector.time += age;
    if (preview) {
      if (worker) detector.immelHold = { ev };
      detector.immelStep(drone, 0);
      DW.immel = null;
      for (const e of detector.drain()) onTrick(e);
    }
    if (kind === 'expire') {
      drone.time += 2.1;
      betweenBumpTick();
    }
    if (['first', 'next', 'touch'].includes(kind)) onTrick(call(kind === 'touch' ? 'Wall Tap' : 'Flip', 1.7, 50));
  }
  return { mode, counted, points: score.trickScore, streak: score.streak,
    grades: score.log.map(r => [r.name, r.exec, r.net]), replay: recap.events.map(e => [e.name, e.exec]) };
`);
for (const kind of ['early', 'late', 'next', 'expire', 'first', 'touch', 'exit']) {
  const expected = trial(S, world, false, false, kind);
  if (kind === 'early') assert.deepEqual(expected.grades, [['Roll', 'CLEAN', 50], ['Immelmann', 'BUMP', 126]]);
  if (kind === 'late') assert.equal(expected.points, 375);
  if (kind === 'next') assert.equal(expected.points, 425);
  if (kind === 'expire') assert.equal(expected.streak, 1);
  if (kind === 'exit') assert.deepEqual([expected.mode, expected.points, expected.counted], ['paused', 250, ['Immelmann']]);
  for (const worker of [false, true]) assert.deepEqual(trial(S, world, worker, true, kind), expected, kind);
}
console.log('Pending Immelmann scoring checks passed');
