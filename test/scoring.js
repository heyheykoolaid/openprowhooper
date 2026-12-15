// The official Pro Whooper scoring rules (owner, 2026-11-25): streak by base value capped at x2, bumps / fails / crashes end it,
// a 0 % repeat builds nothing, Trick of the Week 200 / 200 / 150 / 100 / 0 %.
require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim, window = { TPW_TRICKS: globalThis.TPW_TRICKS || S.TRICKS };
let ok = 0, n = 0; const check = (name, c, info) => { n++; if (c) ok++; else console.log('FAIL', name, info ?? ''); };
const near = (a, b) => Math.abs(a - b) < 1e-9, pts = nm => window.TPW_TRICKS.find(t => t.name.trim() === nm).pts;
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); const b = pts('Barani');
  check('a clean trick adds its base / 10000 to the streak', near(k.streak, 1 + b / 10000), k.streak);
  const r = k.add({ name: 'Juicy Flick', exec: 'SLOPPY' }); check('the next trick is paid at that streak', r.net === Math.round(pts('Juicy Flick') * 0.65 * (1 + b / 10000)), r.net);
  check('a sloppy trick adds its BASE value, not the reduced one', near(k.streak, 1 + (b + pts('Juicy Flick')) / 10000), k.streak); }
{ const k = new S.ScoreKeeper(); const names = window.TPW_TRICKS.filter(t => t.pts >= 250).map(t => t.name.trim()); for (const nm of names) k.add({ name: nm, exec: 'CLEAN' });
  check('the streak tops out at x2', k.streak === 2 && S.STREAK_MAX === 2, `${k.streak} after ${names.length} tricks`); }
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); const r = k.add({ name: 'Flip', exec: 'BUMP' });
  check('a bumped trick pays half (at the streak it had) and ends the streak', r.net === Math.round(pts('Flip') * 0.5 * (1 + pts('Barani') / 10000)) && k.streak === 1, `${r.net} ${k.streak}`); }
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); const t = k.total; k.add({ name: 'Flip', exec: 'MISSED' });
  check('a failed trick scores nothing, breaks the streak and is no repeat', k.total === t && k.streak === 1 && !k.counts.Flip, `${k.total} ${k.streak}`); }
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); const t = k.total;
  check('a bump between tricks ends the streak and takes no points', k.bumpBetween() === true && k.streak === 1 && k.total === t && k.bumpBetween() === false); }
{ const k = new S.ScoreKeeper(); const got = []; for (let i = 0; i < 5; i++) { got.push(k.add({ name: 'Flip', exec: 'CLEAN' }).repeatM); k.add({ name: i % 2 ? 'Roll' : 'Yaw Spin', exec: 'MISSED' }); }
  check('repeats pay 100 / 75 / 50 / 0 / 0 %', got.join() === '1,0.75,0.5,0,0', got.join()); }
{ const k = new S.ScoreKeeper(); for (let i = 0; i < 3; i++) { k.add({ name: 'Flip', exec: 'CLEAN' }); k.add({ name: 'Roll', exec: 'CLEAN' }); } k.bumpBetween();
  k.add({ name: 'Flip', exec: 'CLEAN' }); check('a repeat that pays 0 % does not build the streak', k.streak === 1, k.streak); }
{ const k = new S.ScoreKeeper(); const got = []; for (let i = 0; i < 5; i++) { got.push(k.add({ name: 'Powerloop', exec: 'CLEAN' }).totwM); k.add({ name: 'Flip', exec: 'MISSED' }); }
  check('Trick of the Week pays 200 / 200 / 150 / 100 / 0 %', got.join() === '2,2,1.5,1,0', got.join()); }
{ const k = new S.ScoreKeeper(); const a = k.add({ name: 'Roll', exec: 'CLEAN' }), b = k.add({ name: 'Roll', exec: 'CLEAN' }), c = k.add({ name: 'Roll', exec: 'CLEAN' });
  check('back to back halves, then quarters', a.b2bM === 1 && b.b2bM === 0.5 && c.b2bM === 0.25); }
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); k.add({ name: 'Flip', exec: 'CLEAN' }); k.lateBump();
  check('a late bump ends the streak too', k.streak === 1, k.streak); }
// the repeat and back-to-back rules against spamming (owner, 2026-12-02): long lap tricks, INVERTED, back to back ends the streak
{ const k = new S.ScoreKeeper(), tp = pts('Trippy Spin');
  const a = k.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 2, basePts: tp });
  check('a two-lap trippy pays its book value', a.base === tp, a.base); }
{ const k = new S.ScoreKeeper(), tp = pts('Trippy Spin');
  const a = k.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 29.5, basePts: tp * 29.5 / 2 });
  check('a 29.5-lap trippy pays laps 1-2 100 %, 3-4 75 %, 5-6 50 %, then nothing', a.base === Math.round(tp * 2.25), a.base);
  k.add({ name: 'Flip', exec: 'CLEAN' });
  const b = k.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 2, basePts: tp });
  check('...and uses up the trick\'s repeats: the next trippy pays nothing', b.net === 0, b.net); }
{ const k = new S.ScoreKeeper(), tp = pts('Trippy Spin');
  const a = k.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 3, basePts: tp * 1.5 });
  check('three laps: two at 100 %, the third at half of 75 %', a.base === Math.round(tp * (1 + 0.375)), a.base); }
{ const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); k.add({ name: 'Roll', exec: 'CLEAN' }); const s0 = k.streak;
  const r = k.add({ name: 'Roll', exec: 'CLEAN' });
  check('a back-to-back repeat is paid at the streak it had, then ends it', r.streakM === s0 && s0 > 1 && k.streak === 1, `${r.streakM} ${k.streak}`); }
{ const k = new S.ScoreKeeper(); let p = 0; for (let i = 1; i <= 100; i++) p += k.inverted(i);
  let cap = 0; for (let i = 1; i <= S.INV_CAP; i++) cap += S.invPts(i);
  check('a 100 s INVERTED stretch pays only its first ' + S.INV_CAP + ' s', p === cap, `${p} vs ${cap}`);
  k.add({ name: 'Flip', exec: 'CLEAN' }); const q = k.inverted(1);
  check('the next stretch, after a trick, pays 75 %', q === Math.round(S.invPts(1) * 0.75), q);
  k.add({ name: 'Barani', exec: 'CLEAN' }); const st = k.streak; const r = k.inverted(1);
  check('the third pays 50 %', r === Math.round(S.invPts(1) * 0.5) && st > 1, r);
  const s = k.inverted(1);
  check('a stretch straight after another is back to back: the 4th pays 0 anyway, and the streak ends', s === 0 && k.streak === 1, `${s} ${k.streak}`); }
{ const k = new S.ScoreKeeper(); k.inverted(1); k.inverted(2); k.add({ name: 'Barani', exec: 'CLEAN' }); const st = k.streak;
  k.add({ name: 'Flip', exec: 'CLEAN' }); const a = k.inverted(1); k.inverted(2); const b = k.inverted(1);
  check('back-to-back stretches: -50 % on top of the repeat, and the streak ends', a === Math.round(S.invPts(1) * 0.75) && b === Math.round(S.invPts(1) * 0.5 * 0.5) && st > 1 && k.streak === 1, `${a} ${b} ${k.streak}`); }
// lap tricks bank lap by lap (bob, 2026-12-15: "a lap should count"): the points are in the score as each lap ends, the call settles them
{ const tp = pts('Trippy Spin'), mk = () => { const k = new S.ScoreKeeper(); k.add({ name: 'Barani', exec: 'CLEAN' }); return k; };
  const plain = mk(); plain.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 3.5, basePts: Math.round(tp * 3.5 / 2) });
  const k = mk(), t0 = k.total; const a = k.lapBank('Trippy Spin', 1.2), a2 = k.lapBank('Trippy Spin', 1.7);
  check('the first whole lap banks at once (half the book value at the streak)', a && a.add === Math.round(tp / 2 * k.streak) && k.total === t0 + a.add, a && a.add);
  check('nothing more until the next whole lap', a2 === null);
  const b = k.lapBank('Trippy Spin', 2.1), c = k.lapBank('Trippy Spin', 3.4);
  check('laps 2 and 3 bank their share', b && c && b.add > 0 && c.add > 0 && k.total === t0 + a.add + b.add + c.add, `${b && b.add} ${c && c.add}`);
  check('banking changes no count, streak or log', !k.counts['Trippy Spin'] && k.log.length === 1, JSON.stringify(k.counts));
  const r = k.add({ name: 'Trippy Spin', exec: 'CLEAN', laps: 3.5, basePts: Math.round(tp * 3.5 / 2) });
  check('the call settles the banked laps: the same total as scoring it at the end', k.total === plain.total && r.held === a.add + b.add + c.add && !k.lapHeld, `${k.total} vs ${plain.total}`);
  const k2 = mk(); k2.lapBank('Orbits', 1); k2.lapBank('Orbits', 2); const t2 = k2.total; k2.add({ name: 'Flip', exec: 'CLEAN' });
  check('another trick leaves the banked laps alone', k2.lapHeld && k2.total > t2);
  const t3 = k2.total; const back = k2.lapDrop();
  check('lapDrop takes them back', back > 0 && k2.total === t3 - Math.round(back) && !k2.lapHeld, `${k2.total} ${t3} ${back}`); }
console.log(`\n${ok}/${n} scoring rule checks`); if (ok !== n) process.exit(1);
