// The review queue's "needs a second pilot" rows (owner, 2026-11-29): Sim.secondPilotSpans. node test/secondpilot.js
require('../src/tricks.js'); require('../src/sim.js');
const S = globalThis.Sim; let ok = 0, n = 0; const check = (name, pass) => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}`); };
const near = (t, T) => t >= T[0] - 1.5 && t <= T[1] + 2.5;
const P = (...names) => new Set(names.map(x => x.toLowerCase()));
const rod = (t, trick) => [t - 1, t, 0, trick, 'RodFPV'];
let r = S.secondPilotSpans([rod(10, 'Corner Climb')], { 'Corner Climb': P('RodFPV') }, 'heyheykoolaid', near);
check('a trick only Rod has labelled is asked of another pilot', r.length === 1 && r[0][3] === 'Corner Climb');
r = S.secondPilotSpans([rod(10, 'Corner Climb')], { 'Corner Climb': P('RodFPV') }, 'RodFPV', near);
check('never of the pilot who labelled it', r.length === 0);
r = S.secondPilotSpans([rod(10, 'Powerloop')], { Powerloop: P('RodFPV', 'MoPenguinz') }, 'heyheykoolaid', near);
check('not once two pilots have labelled that trick somewhere', r.length === 0);
r = S.secondPilotSpans([rod(10, 'Corner Climb'), [9, 10, 0, 'Trippy Spin', 'heyheykoolaid']], { 'Corner Climb': P('RodFPV') }, 'Autismo', near);
check('not where somebody else already said something at that moment', r.length === 0);
r = S.secondPilotSpans([rod(10, 'not a trick')], {}, 'heyheykoolaid', near);
check('not for "not a trick"', r.length === 0);
r = S.secondPilotSpans([rod(10, 'Split Yaw'), rod(10.2, 'Split Yaw'), rod(30, 'Split Yaw')], { 'Split Yaw': P('RodFPV') }, 'x', near);
check('one row per trick and moment (a label sent twice is one)', r.length === 2);
r = S.secondPilotSpans([rod(10, 'Invert Rewind')], { 'Inverted Rewind': P('RodFPV', 'MoPenguinz') }, 'x', near);
check('an old name counts as the same trick', r.length === 0);
check('the threshold is two pilots', S.SECOND_PILOTS === 2);
{ // pilots disagreeing, and two agreeing (owner, 2026-11-29: "1, 2 and 3"): Sim.queueMoments
  const L = (t, trick, by) => [t - 1, t, 0, trick, by];
  let m = S.queueMoments([L(10, 'Mavvy Roll', 'RodFPV'), L(10.3, 'not a trick', 'MoPenguinz')], 'heyheykoolaid', near);
  check('two pilots saying different things is a disagreement', m.disagree.length === 1 && m.short.length === 0 && m.disagree[0].answers.length === 2);
  m = S.queueMoments([L(10, 'Matty Flip', 'RodFPV'), L(10.2, 'Matty Flip', 'MoPenguinz')], 'heyheykoolaid', near);
  check('two pilots agreeing is one short of full weight', m.short.length === 1 && m.disagree.length === 0 && m.short[0].answers[0] === 'Matty Flip');
  m = S.queueMoments([L(10, 'Matty Flip', 'RodFPV'), L(10.2, 'Matty Flip', 'MoPenguinz'), L(10.1, 'Matty Flip', 'Autismo')], 'x', near);
  check('three agreeing is settled: nothing to ask', m.short.length === 0 && m.disagree.length === 0);
  m = S.queueMoments([L(10, 'Matty Flip', 'RodFPV'), L(10.2, 'Matty Flip', 'heyheykoolaid')], 'heyheykoolaid', near);
  check('never asked of someone who already answered there', m.short.length === 0);
  m = S.queueMoments([L(10, 'Invert Rewind', 'RodFPV'), L(10.2, 'Inverted Rewind', 'MoPenguinz')], 'x', near);
  check('an old name and the new one are the same answer', m.short.length === 1 && m.disagree.length === 0);
  m = S.queueMoments([L(10, 'Flip', 'RodFPV'), L(30, 'Roll', 'MoPenguinz')], 'x', near);
  check('labels at different moments are not compared', m.short.length === 0 && m.disagree.length === 0);
  check('draft tricks are known to the page', S.DRAFT instanceof Set && S.DRAFT.has('Corner Climb')); }
// promoted tricks stay detectable (2026-11-29: promoting them once dropped Trippy Spin and Ceiling Tap from DETECTABLE)
{ const D = new Set(S.DETECTABLE); check('promoted tricks are still detectable', ['Trippy Spin', 'Ceiling Tap', 'Double Rolling Trippy Spin'].every(n => D.has(n) && !S.DRAFT.has(n))); }
// a pilot's own spelling names the same trick (2026-11-30: "Rubiks Cube" labels read as missed Rubik's Cubes)
check('"Rubiks Cube" is Rubik\'s Cube', S.canonTrick('Rubiks Cube') === "Rubik's Cube" && JSON.parse('{"actual":"Rubiks Cube"}', S.canonReviver).actual === "Rubik's Cube");
console.log(`\n${ok}/${n} second-pilot checks`);
