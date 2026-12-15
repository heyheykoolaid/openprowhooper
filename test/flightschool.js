// Flight School (src/flightschool.js; owner, 2026-12-08): nine lessons of tricks the game reads well. Each lesson must be trainable
// (coach.js has a plan for it), the bot's own flight of it must be called on Clappy Park's Trick Park where the lesson is flown
// (owner, 2026-12-08), the lesson's start must be clear of everything, and the path must open lesson by lesson. Orbits comes first,
// lessons go by the trick's own name, and a miss keeps the stars already earned. node test/flightschool.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers, fs = require('fs');
const coachSrc = fs.readFileSync(__dirname + '/../src/coach.js', 'utf8').split('const coachSpotTab')[0];
const C = new Function('S', 'window', 'esc', `const detector = {};\n${coachSrc}\nreturn { coachPlan, SCHOOL_SPOTS, SCHOOL_MAP, coachStation, drillStep, DRILL_STREAK };`)(S, { TPW_TRICKS: globalThis.TPW_TRICKS }, x => x);
const fsSrc = fs.readFileSync(__dirname + '/../src/flightschool.js', 'utf8').split('// coach.js asks')[0];
const F = new Function('store', 'DRILL_STREAK', `${fsSrc}\nreturn { FS_LESSONS, fsOpenAt, fsNextOf, fsUpNext, fsLanded, FS_SHORT: typeof FS_SHORT !== 'undefined' ? FS_SHORT : null };`)({ get: () => null }, 3);
let ok = 0, n = 0; const check = (what, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${what}${extra ? '  ' + extra : ''}`); };
const L = F.FS_LESSONS;
check('nine lessons, from Orbits to the Barani', L.length === 9 && L[0].name === 'Orbits' && L[L.length - 1].name === 'Barani');
check('lessons go by the trick name (no made-up titles)', L.every(x => !('title' in x)));
check('every lesson is a book trick', L.every(x => globalThis.TPW_TRICKS.some(t => t.name.trim() === x.name)));
check('every lesson can be trained (coach.js has a plan)', L.every(x => C.coachPlan(x.name)), L.filter(x => !C.coachPlan(x.name)).map(x => x.name).join(', '));
check('every lesson has its own words: a line, 2-4 steps and a tip', L.every(x => x.blurb && x.how.length >= 2 && x.how.length <= 4 && x.tip && x.icon));
// the bot's flight of each lesson on the object its station uses on Clappy Park is called
const W = S.MAPS[C.SCHOOL_MAP].build(), stOf = x => { const t = globalThis.TPW_TRICKS.find(k => k.name.trim() === x.name); return C.coachStation(x.name, t && t.cat, C.coachPlan(x.name)); };
const ON = {}; for (const x of L) { const st = C.SCHOOL_SPOTS[stOf(x)]; check(`${x.name}'s station (${stOf(x)}) is on Clappy Park`, !!st && (st[0] === 'Open Air Box' || W.objs.some(o => o.name === st[0]))); if (st && st[0] !== 'Open Air Box') ON[x.name] = st[0]; }
// every start is clear: nothing within 1.5 m of where the quad is put
for (const [k, sp] of Object.entries(C.SCHOOL_SPOTS)) { const p = S.v3(sp[1], 2, sp[2]); let near = Infinity; for (const o of W.objs) for (const q of o.prims || []) near = Math.min(near, S.primDist ? S.primDist(q, p) : Infinity); check(`the ${k} start on Clappy is clear`, near > 1.5, near.toFixed(2) + ' m'); }
for (const x of L) {
  let got = 0; const seen = {};
  for (let s = 1; s <= 5; s++) { let m = MV.make(x.name, W, s * 131, ON[x.name] ? { object: ON[x.name], wobble: 0 } : { wobble: 0 }); if (!ON[x.name]) { const at = m.at, sp = C.SCHOOL_SPOTS.open; m = { ...m, at: t => { const r = at(t); return { ...r, pos: S.v3(r.pos.x + sp[1], r.pos.y - 2, r.pos.z + sp[2] - 1) }; } }; } /* open air: flown where the lesson starts, over the Open Air Box (4 m up) */ const g = MV.detect(m, W, 20).map(e => e.name).join('+') || 'nothing'; seen[g] = (seen[g] || 0) + 1; if (g === x.name) got++; }
  check(`the bot's ${x.name} is called on Clappy Park`, got === 5, `${got}/5 ${JSON.stringify(seen)}`);
}
// the path: the first is open, each opens the next, "open every lesson" opens them all; the next lesson skips what is passed
const P = { passed: {}, all: false };
check('only the first lesson is open at the start', F.fsOpenAt(P, 0) && !F.fsOpenAt(P, 1) && !F.fsOpenAt(P, 8));
P.passed.Orbits = 1;
check('passing a lesson opens the next one', F.fsOpenAt(P, 1) && !F.fsOpenAt(P, 2));
check('the next lesson after a pass', F.fsNextOf(P, 'Orbits').name === 'Yaw Spin');
P.passed['Yaw Spin'] = 1; P.passed.Flip = 1;
check('the next lesson skips lessons already passed', F.fsNextOf(P, 'Orbits').name === 'Roll');
check('"open every lesson" opens them all', F.fsOpenAt({ passed: {}, all: true }, 8));
const all = { passed: Object.fromEntries(L.map(x => [x.name, 1])) };
check('nothing is next once every lesson is passed', F.fsNextOf(all, 'Barani') === null);
// a miss keeps the stars in Flight School (keep), and still resets them in Train
{ const run = (vs, keep) => vs.reduce((d, v) => C.drillStep(d, v, keep), { streak: 0, miss: 0, help: 0, rung: 0 });
  check('a miss keeps the stars in Flight School', run(['land', 'land', 'miss'], true).streak === 2);
  check('three landings with misses between pass a lesson', run(['land', 'miss', 'land', 'miss', 'miss', 'land'], true).streak === C.DRILL_STREAK);
  check('Train still wants them in a row', run(['land', 'land', 'miss'], false).streak === 0); }
// the redesign (2026-12-15): the landing screen's "up next", landings kept between visits (never 3 without a pass), a line per card
check('up next is the first lesson not passed', F.fsUpNext({ passed: { Orbits: 1, 'Yaw Spin': 1 }, all: false }).name === 'Flip');
check('landings carry over, capped below a pass', F.fsLanded({ passed: {}, land: { Flip: 5 } }, 'Flip') === 2 && F.fsLanded({ passed: { Flip: 1 }, land: {} }, 'Flip') === 3 && F.fsLanded({ passed: {}, land: {} }, 'Roll') === 0);
check('every lesson has a short line for its card', !!F.FS_SHORT && L.every(x => F.FS_SHORT[x.name]));
console.log(`\nFLIGHT SCHOOL ${ok}/${n}`);
if (ok !== n) process.exitCode = 1;
