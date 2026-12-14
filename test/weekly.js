// Rotating Trick of the Week and weekly events (bob, 2026-12-10): three tricks a week from Monday 00:00 UTC, one per pool, never the
// same trick two weeks running, confirmed tricks only; weeks set by hand in totw.txt win; the event of the week and its standings
// from board cards. usage: node test/weekly.js
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim, fs = require('fs'), path = require('path');
let ok = 0, n = 0; const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name.padEnd(72)} ${got}`); };
const book = new Set(globalThis.TPW_TRICKS.map(t => t.name.trim())), diff = Object.fromEntries(globalThis.TPW_TRICKS.map(t => [t.name.trim(), t.diff.trim()]));
// pools: book names, detectable, not drafts, the right difficulty
const bad = S.TOTW_POOLS.flat().filter(x => !book.has(x) || !S.DETECTABLE.includes(x) || S.DRAFT.has(x));
check('every pool trick is a confirmed book trick the game reads', !bad.length, bad.join(', '));
check('pool 1 Beginner, pool 2 Novice, pool 3 harder', S.TOTW_POOLS[0].every(x => diff[x] === 'Beginner') && S.TOTW_POOLS[1].every(x => diff[x] === 'Novice') && S.TOTW_POOLS[2].every(x => !/Beginner|Novice/.test(diff[x])));
// weeks
check('weekOf: a Wednesday and a Sunday belong to their Monday', S.weekOf('2026-12-09') === '2026-12-07' && S.weekOf('2026-12-13') === '2026-12-07' && S.weekOf(Date.UTC(2026, 11, 14, 0, 0, 1)) === '2026-12-14');
S.setTotwWeeks('');
let rep = 0, seen = [new Set(), new Set(), new Set()], prev = null;
for (let k = 0; k < 60; k++) {
  const w = S.weeklyTotw(Date.UTC(2026, 11, 7 + 7 * k, 12));
  if (prev && w.tricks.some(t => prev.includes(t))) rep++;
  w.tricks.forEach((t, i) => seen[i].add(t)); prev = w.tricks;
}
check('no trick two weeks running over 60 weeks', rep === 0, rep);
check('every trick in each pool comes round within its pool length', S.TOTW_POOLS.every((P, i) => { const s = new Set(); for (let k = 0; k < P.length; k++) s.add(S.weeklyTotw(Date.UTC(2026, 11, 7 + 7 * k, 12)).tricks[i]); return s.size === P.length; }));
check('the same for everyone: same week, same three', JSON.stringify(S.weeklyTotw('2027-01-06').tricks) === JSON.stringify(S.weeklyTotw(Date.UTC(2027, 0, 10, 23, 59)).tricks));
check('before the rotation: the old fixed three', JSON.stringify(S.weeklyTotw('2026-11-30').tricks) === JSON.stringify(['Split S', 'Powerloop', 'Matty Flip']));
// hand-set weeks
const W = S.setTotwWeeks('# note\n2027-01-04: Split-S, Barani # old name ok\n2027-01-05: Flip\n2027-01-11: Nope, Flip, Roll, Yaw Spin, Powerloop');
check('a hand-set week wins, old names canonical', JSON.stringify(S.weeklyTotw('2027-01-07')) === JSON.stringify({ week: '2027-01-04', tricks: ['Split S', 'Barani'], by: 'hand' }));
check('not a Monday, or unknown names, are dropped; at most three', !W['2027-01-05'] && JSON.stringify(W['2027-01-11']) === JSON.stringify(['Flip', 'Roll', 'Yaw Spin']));
const txt = fs.readFileSync(path.join(__dirname, '..', 'totw.txt'), 'utf8'), lines = txt.split(/\r?\n/).filter(l => l.replace(/#.*/, '').trim());
check('totw.txt: every line is a valid week', Object.keys(S.setTotwWeeks(txt)).length === lines.length, `${lines.length} lines`);
S.setTotwWeeks('');
// the scoring uses the set it is given
const k = new S.ScoreKeeper(['Flip', 'Roll', 'Yaw Spin']);
const r = k.add({ name: 'Flip', exec: 'CLEAN', t: 1 });
check('a ScoreKeeper made with the week pays it ×2', r.totwM === 2);
check('the Node default is unchanged', JSON.stringify(new S.ScoreKeeper().totw) === JSON.stringify(['Split S', 'Powerloop', 'Matty Flip']));
// events
const maps = ['moose', 'clappy', 'haunt'];
const evs = [...Array(10)].map((_, i) => S.weeklyEvent(Date.UTC(2026, 11, 8 + 7 * i), maps));
check('events take turns through the five formats', evs.slice(0, 5).map(e => e.id).join() === S.EVENT_FORMATS.map(f => f.id).join() && evs[5].id === evs[0].id);
check('a map event walks the maps', evs[0].map === 'moose' && evs[5].map === 'clappy' && evs[1].map === null);
check('an event runs Monday to Sunday', evs[0].week === '2026-12-07' && evs[0].end === '2026-12-13');
S.setEventWeeks('# note\n2026-12-14: map clappy\n2026-12-21: combo\n2026-12-28: map nowhere\n2027-01-04: bogus');
const hs = [14, 21, 28].map(d => S.weeklyEvent(Date.UTC(2026, 11, d + 1), maps)), h4 = S.weeklyEvent(Date.UTC(2027, 0, 5), maps);
check('a hand-set week wins: map, format, an unknown map falls back, a bad format is ignored', hs[0].id === 'map' && hs[0].map === 'clappy' && hs[1].id === 'combo' && hs[1].map === null && hs[2].id === 'map' && maps.includes(hs[2].map) && h4.id === evs[4].id, JSON.stringify([hs, h4]));
check('weeks not set keep their turn', S.weeklyEvent(Date.UTC(2027, 0, 12), maps).id === evs[5].id);
S.setEventWeeks('');
const card = (n, d, o) => ({ d, id: n + d + JSON.stringify(o), n, p: n.toLowerCase() + 'pid', m: 'moose', s: 1000, at: 1, k: 0, cb: 0, nb: false, tr: ['Flip'], ...o });
const mapEv = evs[0], cards = [card('A', '2026-12-08', { s: 5000 }), card('A', '2026-12-09', { s: 7000 }), card('B', '2026-12-10', { s: 6000 }), card('C', '2026-12-10', { s: 9000, m: 'clappy' }), card('D', '2026-12-06', { s: 9999 }), card('E', '2026-12-14', { s: 9999 })];
const st = S.eventStandings(mapEv, cards);
check('map event: best per pilot, only that map and that week', st.map(x => x.c.n + x.v).join() === 'A7000,B6000', st.map(x => x.c.n + x.v).join());
const tEv = { ...evs[1] }, [t1, t2, t3] = tEv.totw;
const st2 = S.eventStandings(tEv, [card('A', '2026-12-15', { tr: [t1, t2] }), card('B', '2026-12-16', { tr: [t1, t2], s: 3000 }), card('C', '2026-12-16', { tr: [t3] }), card('D', '2026-12-16', { tr: ['Nothing'] })]);
check('TotW hunt: tricks counted, ties to the higher score', st2.map(x => x.c.n + x.v).join() === 'B2,A2,C1', st2.map(x => x.c.n + x.v).join());
const st3 = S.eventStandings(evs[2], [card('A', '2026-12-22', { nb: true, s: 4000 }), card('B', '2026-12-22', { nb: false, s: 8000 }), card('C', '2026-12-22', { nb: true, tr: [], s: 9000 })]);
check('clean sweep: only runs with no bumps and a trick', st3.map(x => x.c.n).join() === 'A', st3.map(x => x.c.n).join());
const st4 = S.eventStandings(evs[3], [card('A', '2026-12-29', { cb: 1200 }), card('B', '2026-12-29', { cb: 3400 })]);
check('combo king ranks by the biggest combo', st4.map(x => x.c.n).join() === 'B,A');
const st5 = S.eventStandings(evs[4], [card('A', '2027-01-05', { k: 2 }), card('B', '2027-01-05', { k: 4 }), card('C', '2027-01-05', { k: 0 })]);
check('K.W.A.D. hunt ranks by letters, none = not entered', st5.map(x => x.c.n).join() === 'B,A');
console.log(`${ok}/${n} weekly checks`);
process.exitCode = ok === n ? 0 : 1;
