// The Review queue on one screen (owner, 2026-12-07; src/hubq.js): the parts that need no page: which question a row asks, the
// reviewer labels each answer becomes (the same shapes the full player sends), the stretch of the flight that is played, and the
// list's order (moments on one map together). node test/hubq.js
const fs = require('fs'), path = require('path'), vm = require('vm');
require('../src/tricks.js'); require('../src/sim.js');
const S = globalThis.Sim; let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
const src = fs.readFileSync(path.join(__dirname, '..', 'src', 'hubq.js'), 'utf8');
const noop = () => {}, T3 = function () {}, book = ['Roll', 'Flip', 'Matty Flip', 'Wall Stick', 'True Barani', 'Trippy Spin'];
const kv = {};
const ctx = { S, console, setTimeout, performance: { now: () => 0 }, innerWidth: 1400, devicePixelRatio: 1, requestAnimationFrame: noop,
  THREE: { Quaternion: T3, Vector3: T3 }, document: { addEventListener: noop, querySelector: () => null }, addEventListener: noop,
  store: { get: (k, d) => (k in kv ? kv[k] : d), set: (k, v) => { kv[k] = v; } },
  recapCleanTrick: v => String(v || '').replace(/[\u0000-\u001f<>"&]/g, '').replace(/\s+/g, ' ').trim().slice(0, 40),
  recapNames: () => book.concat(['Trippy Spin x1']), recapCustom: () => [], RECAP_VARIANTS: ['Trippy Spin x1', 'Matty Flip (open air)'],
  recapVariant: nm => (nm === 'Trippy Spin x1' ? { actual: 'Trippy Spin', variant: nm, laps: 1 } : nm === 'Matty Flip (open air)' ? { actual: 'Matty Flip', variant: nm, openAir: true } : { actual: nm || null }),
  ALL_TRICKS: () => book.map(name => ({ name })), nameOf: t => t.name, abcSort: a => a.slice().sort(),
  pilotName: () => 'Tester', telPilot: () => 'pid123', deskQKey: (f, t) => `${f}@${(+t).toFixed(1)}`,
  desk: { list: [{ day: '2026-12-06', file: 'f1.json' }], info: { 'f1.json': { p: { id: 'flightA', name: 'Rod<b>', started: '2026-12-06T00:00:00Z', map: 'clappy' } } } },
  HUB: { sec: 'queue', pending: [], done: {} } };
ctx.window = ctx; vm.createContext(ctx);
vm.runInContext(src + '\n;globalThis.__t = { HQ, hqOn, hqSort, hqAsk, hqTag, hqLabels, hqPkg, hqWindow, hqRowAt, hqSaidTxt, hqUndone };', ctx, { filename: 'hubq.js' });
const Q = ctx.__t, item = q => ({ key: 'queue:' + q.file + '@' + q.t, map: 'clappy', q });
check('the preview queue is the default, the old one a stored switch', Q.hqOn() === true && ((kv.hubQOld = true), Q.hqOn() === false)); kv.hubQOld = false;

// ---- a game call
const e = { t: 20, t0: 18.6, name: 'Matty Flip', exec: 'CLEAN', clean: 88, conf: 0.42 };
const qc = { file: 'f1.json', kind: 'call', e, t: 20, name: 'Matty Flip', why: 'unsure', said: ['Rod labelled it Matty Twister'] };
let A = Q.hqAsk(qc);
check('a game call asks about that call, and offers what a pilot labelled it', A.kind === 'call' && A.call === 'Matty Flip' && A.names.join() === 'Matty Twister');
let L = Q.hqLabels(item(qc), { pick: 'Matty Flip', exec: 'SLOPPY' });
check('yes on a call: one review label, the call confirmed over the game\'s span, with the grade', L.length === 1 && L[0].verdict === 'yes' && L[0].target === 'Matty Flip' && L[0].actual === 'Matty Flip' && L[0].repStart === 18.6 && L[0].t === 20 && L[0].gameSpan.join() === '18.6,20' && L[0].detected.join() === 'Matty Flip' && L[0].execActual === 'SLOPPY' && L[0].via === 'review' && L[0].timed === false && L[0].conf === 0.42);
L = Q.hqLabels(item(qc), { pick: 'not a trick' });
check('not a trick: a no on the call', L[0].verdict === 'no' && L[0].actual === 'not a trick' && L[0].target === 'Matty Flip' && L[0].execActual === null);
L = Q.hqLabels(item(qc), { pick: 'Matty Twister' });
check('agreeing with a name only pilots use: a correction marked custom', L[0].verdict === 'no' && L[0].actual === 'Matty Twister' && L[0].custom === true);
L = Q.hqLabels(item(qc), { pick: 'Trippy Spin x1' });
check('a review variant keeps the book name and its mark', L[0].verdict === 'no' && L[0].actual === 'Trippy Spin' && L[0].laps === 1);
check('no answer: no label', Q.hqLabels(item(qc), {}).length === 0);
check('an old trick name in the flight is read as today\'s', Q.hqAsk({ kind: 'call', e: { t: 5, name: 'Split-S' }, t: 5 }).call === S.canonTrick('Split-S'));
check('a call with no start is taken as 1.2 s long', Q.hqLabels(item({ file: 'f1.json', kind: 'call', e: { t: 9, name: 'Roll' }, t: 9 }), { pick: 'Roll' })[0].repStart === 9 - 1.2);
check('a library maybe is not listed as detected', (() => { const l = Q.hqLabels(item({ file: 'f1.json', kind: 'call', e: { t: 9, name: 'Roll', maybe: true }, t: 9 }), { pick: 'Roll' })[0]; return l.maybe === true && l.detected.length === 0; })());

// ---- what pilots said where the game called nothing
const qs = { file: 'f1.json', kind: 'missed', t: 31, a: 29.5, b: 31, says: ['True Barani', 'Roll'], many: true, note: ['PILOTS DISAGREE', 'x'] };
A = Q.hqAsk(qs);
check('pilots\' answers with no game call: each is offered', A.kind === 'said' && A.call === null && A.names.join() === 'True Barani,Roll' && Q.hqTag(qs) === 'pilots disagree');
L = Q.hqLabels(item(qs), { pick: 'Roll', exec: 'CLEAN' });
check('agreeing with one of them: a yes on that name over the pilots\' span (as the player\'s PILOTS SAY maybes)', L.length === 1 && L[0].verdict === 'yes' && L[0].target === 'Roll' && L[0].repStart === 29.5 && L[0].t === 31 && L[0].maybe === true && L[0].detected.length === 0 && L[0].exec === 'PILOTS SAY' && L[0].execActual === 'CLEAN');
L = Q.hqLabels(item(qs), { pick: 'Flip' });
check('something else: a correction of the first name', L[0].verdict === 'no' && L[0].target === 'True Barani' && L[0].actual === 'Flip');
L = Q.hqLabels(item(qs), { pick: 'not a trick' });
check('not a trick there: a no', L[0].verdict === 'no' && L[0].actual === 'not a trick' && L[0].target === 'True Barani');

// ---- a Q press
const qq = { file: 'f1.json', kind: 'missed', t: 50, name: '(a trick the game missed)' };
A = Q.hqAsk(qq);
check('a Q press asks what the trick was', A.kind === 'missed' && A.names.length === 0 && Q.hqTag(qq) === 'the game missed it?');
L = Q.hqLabels(item(qq), { pick: 'Flip' });
check('naming it: an added trick over the 5 s before the press', L.length === 1 && L[0].via === 'review-added' && L[0].verdict === 'yes' && L[0].target === 'Flip' && L[0].repStart === 45 && L[0].t === 50.5);
check('"nothing there" on a Q press sends nothing (silence is never a no)', Q.hqLabels(item(qq), { pick: 'not a trick' }).length === 0);

// ---- the package that is sent
const pk = Q.hqPkg(item(qc), { pick: 'Matty Flip' });
check('the labels go out as reviewer labels for THAT flight', pk && pk.of.flight === 'flightA' && pk.of.source === 'desk' && pk.of.ref === '2026-12-06/f1.json' && pk.of.map === 'clappy' && pk.labels[0].reviewer === true && pk.labels[0].by === 'Tester' && pk.labels[0].byId === 'pid123' && pk.labels[0].src === 'desk' && pk.labels[0].runOf === 'Rod<b>' && /^flightA-by-pid123-/.test(pk.stamp));
check('never a board vote', !('judge' in pk.labels[0]));
check('no answer, or a flight that is not loaded: nothing to send', Q.hqPkg(item(qc), {}) === null && Q.hqPkg(item({ ...qc, file: 'nope.json' }), { pick: 'Roll' }) === null);
check('what you said, in words', Q.hqSaidTxt(Q.hqAsk(qc), { pick: 'Matty Flip', exec: 'BUMP' }) === '✓ yes, Matty Flip · bump' && Q.hqSaidTxt(Q.hqAsk(qc), { pick: 'Roll' }) === '✗ it was Roll' && Q.hqSaidTxt(Q.hqAsk(qc), { pick: 'not a trick' }) === '✗ not a trick' && Q.hqSaidTxt(Q.hqAsk(qs), { pick: 'Roll' }) === '✓ Roll');

// ---- undo clears the held answer, so moving on cannot send it again unasked
Q.HQ.said['queue:k'] = { pick: 'Roll', exec: 'CLEAN', sent: 'Roll|CLEAN' }; Q.hqUndone('queue:k', 'x');
check('Undo clears the answer in hand', !Q.HQ.said['queue:k'].pick && Q.HQ.said['queue:k'].sent === false && Q.HQ.key === 'queue:k');

// ---- the clip
const rows = []; for (let i = 0; i <= 6000; i++) { const r = new Array(27).fill(0); r[0] = 100 + i / 100; r[1] = i / 100; r[4] = 1; rows.push(r); }   // 100 s .. 160 s
let W = Q.hqWindow({ kind: 'call', e: { t: 120, t0: 118.5 }, t: 120 }, rows);
check('a call plays from a lead-in before it to a moment after', Math.abs(W.a - (118.5 - 1.6)) < 1e-6 && Math.abs(W.b - (120 + 1.3)) < 1e-6 && W.e0 === 118.5 && W.e1 === 120);
W = Q.hqWindow({ kind: 'missed', t: 131, a: 128, b: 131 }, rows);
check('pilots\' span plays whole', W.e0 === 128 && W.e1 === 131 && W.a < 128 && W.b > 131);
W = Q.hqWindow({ kind: 'missed', t: 140 }, rows);
check('a Q press plays the 4 s before it', W.e0 === 136 && W.e1 === 140);
W = Q.hqWindow({ kind: 'call', e: { t: 100.5, t0: 99 }, t: 100.5 }, rows);
check('the clip stays inside the flight', W.a === 100 && W.b > W.a && W.e0 >= W.a);
W = Q.hqWindow({ kind: 'call', e: { t: 150, t0: 100 }, t: 150 }, rows);
check('a very long call is cut to its last 12 s', W.e0 === 138);
const r = Q.hqRowAt(rows, 110.005);
check('the trace is read between samples', Math.abs(r[1] - 10.005) < 1e-6 && Math.abs(Math.hypot(r[4], r[5], r[6], r[7]) - 1) < 1e-9 && Q.hqRowAt(rows, 0) === rows[0] && Q.hqRowAt(rows, 999) === rows[6000]);

// ---- the list
const order = Q.hqSort([{ key: 1, map: 'haunt' }, { key: 2, map: 'clappy' }, { key: 3, map: 'haunt' }, { key: 4, map: 'moose' }, { key: 5, map: 'clappy' }]).map(x => x.key).join('');
check('moments on one map come together, most pressing map first, order kept inside', order === '13254');
console.log(`\n${ok}/${n} review queue screen checks`); process.exit(ok === n ? 0 : 1);
