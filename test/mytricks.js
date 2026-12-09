// My tricks badges (owner, 2026-12-09): the tier ladder, the pinned badges as posted (the game and the relay clean them the same way),
// and the board card that carries them. Older runs have no badges and their cards are unchanged.
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim;
let ok = 0, n = 0;
const check = (name, cond, info) => { n++; if (cond) ok++; console.log((cond ? '✓ ' : '✗ ') + name + (cond || info === undefined ? '' : ' :: ' + JSON.stringify(info))); };
(async () => {
  const T = c => S.badgeTier(c);
  check('no badge under 10', T(0).i === 0 && T(9).i === 0 && T(9).next === 10);
  check('Bronze 10, Silver 30, Gold 60, Hall of Fame 110, Legend 160', [10, 30, 60, 110, 160].map(c => T(c).name).join() === 'Bronze,Silver,Gold,Hall of Fame,Legend', [10, 30, 60, 110, 160].map(c => T(c).name));
  check('one short of a tier is the tier below', [29, 59, 109, 159].map(c => T(c).i).join() === '1,2,3,4');
  check('Legend levels every 50: II at 210, III at 260', T(209).name === 'Legend' && T(210).name === 'Legend II' && T(260).name === 'Legend III' && T(260).next === 310);
  check('progress to the next tier', Math.abs(T(45).frac - 0.5) < 1e-9 && T(45).nextName === 'Gold');
  const { badgeClean: relayClean, scoreCard } = await import('../tools/dropoff-worker.mjs');
  const cases = [null, 'x', [], [['Matty Flip', 2, 0]], [['Matty Flip', 2], ["Rubik's Cube", 5, 3], ['Split S', 3], ['Flip', 1]], [['<b>x</b>', 1], ['Bad', 9], ['Leg', 5, 500], ['Zero', 0]], [[5, 1], ['  ', 2], 'Roll']];
  check('the game and the relay clean pins the same way', cases.every(c => JSON.stringify(S.badgeClean(c)) === JSON.stringify(relayClean(c))), cases.map(c => [S.badgeClean(c), relayClean(c)]));
  check('three pins at most', S.badgeClean(cases[4]).length === 3);
  check('bad tiers and markup are dropped, Legend levels capped', JSON.stringify(S.badgeClean(cases[5])) === JSON.stringify([['bx/b', 1, 0], ['Leg', 5, 99]]), S.badgeClean(cases[5]));
  check('every book trick name survives cleaning', (globalThis.TPW_TRICKS || S.TRICKS).every(t => (S.badgeClean([[t.name.trim(), 1]])[0] || [])[0] === t.name.trim()));
  const run = { name: 'Pilot', pilot: 'abc123def', map: 'moose', score: 1300, totals: { trick: 1000, kwad: 250 }, sheet: [{ name: 'Flip', net: 300 }] };
  const id = '1300-moose-UGlsb3Q-abc123def-1765300000000';
  const plain = scoreCard(run, id, '2026-12-09');
  check('a run with no badges makes the same card as before (no bg)', !('bg' in plain) && plain.s === 1300 && plain.tr.join() === 'Flip');
  const withB = scoreCard({ ...run, totals: { ...run.totals, badges: [['Powerloop', 4], ['Split S', 3], ['Matty Flip', 2], ['Flip', 1]] } }, id, '2026-12-09');
  check('a run with pins carries them on its card', JSON.stringify(withB.bg) === JSON.stringify([['Powerloop', 4, 0], ['Split S', 3, 0], ['Matty Flip', 2, 0]]), withB.bg);
  console.log(`\n${ok}/${n} my tricks checks passed`);
  if (ok !== n) process.exitCode = 1;
})();
