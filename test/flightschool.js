// Flight School (src/flightschool.js; owner, 2026-12-08): nine lessons of tricks the game reads well. Each lesson must be trainable
// (coach.js has a plan for it), the bot's own flight of it must be called in the Training Room where the lesson is flown, and the
// path must open lesson by lesson. node test/flightschool.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers, fs = require('fs');
const coachSrc = fs.readFileSync(__dirname + '/../src/coach.js', 'utf8').split('// ---- the session')[0];
const C = new Function('S', 'window', 'esc', `const detector = {};\n${coachSrc}\nreturn { coachPlan };`)(S, { TPW_TRICKS: globalThis.TPW_TRICKS }, x => x);
const fsSrc = fs.readFileSync(__dirname + '/../src/flightschool.js', 'utf8').split('// coach.js asks')[0];
const F = new Function('store', `${fsSrc}\nreturn { FS_LESSONS, fsOpenAt, fsNextOf };`)({ get: () => null });
let ok = 0, n = 0; const check = (what, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${what}${extra ? '  ' + extra : ''}`); };
const L = F.FS_LESSONS;
check('nine lessons, ending with the Barani', L.length === 9 && L[L.length - 1].name === 'Barani');
check('every lesson is a book trick', L.every(x => globalThis.TPW_TRICKS.some(t => t.name.trim() === x.name)));
check('every lesson can be trained (coach.js has a plan)', L.every(x => C.coachPlan(x.name)), L.filter(x => !C.coachPlan(x.name)).map(x => x.name).join(', '));
check('every lesson has its own words: a title, a line, 2-4 steps and a tip', L.every(x => x.title && x.blurb && x.how.length >= 2 && x.how.length <= 4 && x.tip && x.icon));
// the bot's flight of each lesson on the Training Room's own object is called
const W = S.MAPS.training.build(), ON = { Powerloop: 'Big Square 10 m', Barani: 'Big Square 10 m', 'Split S': 'Test Bar 2.2 m', 'Matty Flip': 'Test Bar 2.2 m', Orbits: 'Big Pole 12 m' };
for (const x of L) {
  let got = 0; const seen = {};
  for (let s = 1; s <= 5; s++) { const m = MV.make(x.name, W, s * 131, ON[x.name] ? { object: ON[x.name], wobble: 0 } : { wobble: 0 }); const g = MV.detect(m, W, 20).map(e => e.name).join('+') || 'nothing'; seen[g] = (seen[g] || 0) + 1; if (g === x.name) got++; }
  check(`the bot's ${x.name} is called in the Training Room`, got === 5, `${got}/5 ${JSON.stringify(seen)}`);
}
// the path: the first is open, each opens the next, "open every lesson" opens them all; the next lesson skips what is passed
const P = { passed: {}, all: false };
check('only the first lesson is open at the start', F.fsOpenAt(P, 0) && !F.fsOpenAt(P, 1) && !F.fsOpenAt(P, 8));
P.passed['Yaw Spin'] = 1;
check('passing a lesson opens the next one', F.fsOpenAt(P, 1) && !F.fsOpenAt(P, 2));
check('the next lesson after a pass', F.fsNextOf(P, 'Yaw Spin').name === 'Flip');
P.passed.Flip = 1; P.passed.Roll = 1;
check('the next lesson skips lessons already passed', F.fsNextOf(P, 'Yaw Spin').name === 'Powerloop');
check('"open every lesson" opens them all', F.fsOpenAt({ passed: {}, all: true }, 8));
const all = { passed: Object.fromEntries(L.map(x => [x.name, 1])) };
check('nothing is next once every lesson is passed', F.fsNextOf(all, 'Barani') === null);
console.log(`\nFLIGHT SCHOOL ${ok}/${n}`);
if (ok !== n) process.exitCode = 1;
