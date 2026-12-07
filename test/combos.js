// Combos in the labels (owner, 2026-12-07): a block labelled as several tricks in order is cut between them, the game's calls are
// checked against the labelled order, and confirmed tricks that follow each other are counted. usage: node test/combos.js
const { movesOf, align, cutTile, orderCheck, chainsOf } = require('../tools/combos.js');
let ok = 0, n = 0;
const check = (name, pass, got) => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name.padEnd(70)} ${got ?? ''}`); };
const near = (x, v, e = 0.11) => Math.abs(x - v) <= e;
// a 100 Hz trace: rotation at `rate` deg/s on roll inside each [a, b], still elsewhere
const trace = (T, bursts, rate = 400) => { const rows = []; for (let t = 0; t <= T + 1e-9; t += 0.01) { const r = new Array(27).fill(0); r[0] = +t.toFixed(2); if (bursts.some(([a, b]) => t >= a && t <= b)) r[8] = rate; rows.push(r); } return rows; };

let rows = trace(6, [[1, 1.8], [2.5, 3.2], [3.3, 4]]);
let M = movesOf(rows, 0, 6, 0.35);
check('bursts apart by 0.35 s or more are separate moves', M.length === 2 && near(M[0].a, 1) && near(M[1].b, 4), M.map(m => m.a + '-' + m.b).join(' '));
M = movesOf(rows, 0, 6, 0.05);
check('a shorter pause splits further', M.length === 3, M.length);
check('slow drifting is no move', movesOf(trace(3, [[1, 2]], 40), 0, 3).length === 0);

check('align: the shared run in order', JSON.stringify(align(['A', 'B', 'C'], ['B', 'X', 'C'])) === '[[1,0],[2,2]]', JSON.stringify(align(['A', 'B', 'C'], ['B', 'X', 'C'])));

// the game called both: each slice is the call's own window
let S = cutTile(1, 4, ['Roll', 'Flip'], [{ name: 'Roll', a: 1, b: 1.8 }, { name: 'Flip', a: 2.5, b: 3.9 }], []);
check('both called: the calls\' own windows', S[0].how === 'call' && S[1].how === 'call' && S[0].b === 1.8 && S[1].a === 2.5, S.map(s => s.how).join(' '));
// the game called only the first: the second gets the rotation after it
const mv = q => movesOf(rows, 0.9, 4.1, q);
S = cutTile(1, 4, ['Roll', 'Matty Flip'], [{ name: 'Roll', a: 1, b: 1.8 }], mv);
check('one called: the other is the rotation after it', S[0].how === 'call' && S[1].how === 'moves' && near(S[1].a, 2.4) && near(S[1].b, 4), JSON.stringify(S[1]));
// nothing called, two moves: cut at the pause
S = cutTile(1, 4, ['Half Matty', '540 Half Matty'], [], mv);
check('none called: cut at the longest pause', S.every(s => s.how === 'moves') && near(S[0].b, 1.9) && near(S[1].a, 2.4), S.map(s => s.a.toFixed(1) + '-' + s.b.toFixed(1)).join(' '));
// three tricks, the third pause only shows at a shorter quiet
const rows3 = trace(6, [[1, 1.8], [2.5, 3.1], [3.26, 4]]);
S = cutTile(1, 4, ['A', 'B', 'C'], [], q => movesOf(rows3, 0.9, 4.1, q));
check('three tricks: the short pause is found too', S.every(s => s.how === 'moves') && near(S[1].b, 3.2) && near(S[2].a, 3.16), S.map(s => s.a.toFixed(1) + '-' + s.b.toFixed(1)).join(' '));
// one unbroken rotation: nothing to cut at
const flat = trace(4, [[1, 4]]);
S = cutTile(1, 4, ['A', 'B'], [], q => movesOf(flat, 0.9, 4.1, q));
check('one unbroken rotation: shared evenly, marked rough', S.every(s => s.how === 'even') && near(S[0].b, 2.5) && near(S[1].a, 2.5), S.map(s => s.how).join(' '));
// a call of another trick does not anchor anything
S = cutTile(1, 4, ['Half Matty', '540 Half Matty'], [{ name: 'Roll', a: 1, b: 1.8 }], mv);
check('a call by another name anchors nothing', S.every(s => s.how === 'moves'), S.map(s => s.how).join(' '));
// the called trick is the second: the first gets what is before it
S = cutTile(1, 4, ['Whiplash', 'Roll'], [{ name: 'Roll', a: 2.5, b: 4 }], mv);
check('the second called: the first is the rotation before it', S[0].how === 'moves' && S[0].b <= 2.5 && S[1].how === 'call', JSON.stringify(S[0]));
S = cutTile(1, 4, ['Whiplash', 'Roll'], [{ name: 'Roll', a: 1, b: 4 }], mv);
check('no room before the called one: rough, never a made-up slice', S[0].how === 'even' && S[0].b - S[0].a < 0.01, JSON.stringify(S[0]));

let C = orderCheck(['Roll', 'Flip'], ['Roll', 'Flip']);
check('the same order', C.kind === 'same' && !C.parts.length, C.kind);
C = orderCheck(['Flip', 'Matty Flip'], ['Matty Flip']);
check('a labelled trick with no call: missed', C.kind === 'differs' && C.parts.length === 1 && C.parts[0].kind === 'missed' && C.parts[0].said[0] === 'Flip', JSON.stringify(C.parts));
C = orderCheck(['Matty Twister'], ['Roll', 'Matty Flip']);
check('one trick called as two: a split', C.parts[0].kind === 'split' && C.parts[0].game.length === 2, C.parts[0].kind);
C = orderCheck(['Immelmann', 'Split S'], ['Power Roll']);
check('two tricks called as one: a merge', C.parts[0].kind === 'merge', C.parts[0].kind);
C = orderCheck(['Roll', 'Barani'], ['Roll', 'Split S']);
check('another name for one of them', C.parts.length === 1 && C.parts[0].kind === 'name' && C.parts[0].said[0] === 'Barani', JSON.stringify(C.parts));
C = orderCheck(['Roll', 'Flip'], ['Roll', 'Flip', 'Yaw Spin']);
check('a call nobody labelled: extra', C.parts[0].kind === 'extra' && C.parts[0].game[0] === 'Yaw Spin', C.parts[0].kind);
C = orderCheck(['Roll', 'Flip'], ['Flip', 'Roll']);
check('the same tricks the other way round', C.kind === 'order', C.kind);
C = orderCheck(['Roll', 'Flip'], []);
check('nothing called', C.parts.length === 1 && C.parts[0].kind === 'missed' && C.parts[0].said.length === 2, JSON.stringify(C.parts));

let H = chainsOf([{ name: 'Roll', a: 1, b: 2, author: 'rod' }, { name: 'Flip', a: 3.2, b: 4, author: 'rod' }, { name: 'Powerloop', a: 9, b: 10, author: 'rod' }]);
check('neighbours within 3 s chain, later ones do not', H.length === 1 && H[0].from === 'Roll' && H[0].to === 'Flip' && near(H[0].gap, 1.2), JSON.stringify(H));
H = chainsOf([{ name: 'Trippy Spin', a: 1, b: 3, author: 'a' }, { name: 'Orbits', a: 1.1, b: 3.2, author: 'b' }]);
check('two names for one moment are not a chain', H.length === 0, H.length);
H = chainsOf([{ name: 'Half Matty', a: 1, b: 2, author: 'rod', tile: 't1' }, { name: '540 Half Matty', a: 2, b: 3, author: 'rod', tile: 't1' }]);
check('a tile\'s tricks chain in their order', H.length === 1 && H[0].to === '540 Half Matty' && H[0].gap === 0, JSON.stringify(H));
H = chainsOf([{ name: 'A', a: 1, b: 2.5, author: 'rod', tile: 't1', rough: true }, { name: 'B', a: 2.5, b: 4, author: 'rod', tile: 't1', rough: true }]);
check('a rough cut gives the pair but no breath', H.length === 1 && H[0].gap === null, JSON.stringify(H));

// evidence.js: tiles come out of the labels, light loads need no trace
(async () => {
  const fs = require('fs'), os = require('os'), path = require('path');
  require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js');
  const { load } = require('../tools/evidence.js');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pwcombo-')), f1 = path.join(dir, 'f.json'), f2 = path.join(dir, 'l.json');
  fs.writeFileSync(f1, JSON.stringify({ format: 'pro-whooper-flight/1', id: 'fl1', name: 'Rod', pilot: 'p1', map: 'playground', trace: { x: 1 }, events: [] }));
  const L = (actual, t, extra) => ({ target: actual, actual, verdict: 'yes', repStart: t - 2, t, ...extra });
  fs.writeFileSync(f2, JSON.stringify({ format: 'pro-whooper-flight-labels/1', flight: 'fl1', name: 'Rod', pilot: 'p1', labels: [
    L('540 Half Matty', 12, { tile: 1, order: 2, of: 2, via: 'review-added' }), L('Half Matty', 12, { tile: 1, order: 1, of: 2 }), L('Roll', 30), L('Flip', 40, { tile: 2, order: 1, of: 2 }), { ...L('not a trick', 40, { tile: 2, order: 2, of: 2 }) }] }));
  const R = await load([f1, f2], { light: true, noCap: true }), r = R.runs[0];
  check('a light load reads labels without the trace', !!r && r.rows === null && r.ev.filter(e => e.kind === 'want').length === 4, r && r.ev.length);
  check('a tile: its tricks in the order given', r && r.tiles.length === 1 && r.tiles[0].names.join('>') === 'Half Matty>540 Half Matty' && r.tiles[0].a === 10 && r.tiles[0].b === 12, r && JSON.stringify(r.tiles));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`${ok}/${n} combo label checks`);
  process.exit(ok === n ? 0 : 1);
})();
