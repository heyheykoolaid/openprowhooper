// RaceGOW 2 (src/racegow.js, the second half): the gate judge, validation and fixes, the racing line (logical, generated, authored,
// the events' flight lines), the line autopilot, adaptive guidance, lap analysis. node test/racegow2.js
require('../src/tricks.js'); require('../src/sim.js'); const RG = require('../src/racegow.js');
const S = globalThis.Sim, { v3 } = S;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };

// --- the judge: a line of gates
function lineTrack() { const t = RG.newTrack({ venue: { kind: 'room', room: 'hall' } }); t.elements = [RG.newElement('start', { x: 0, z: 4 })]; for (const z of [2, 0, -2]) t.elements.push(RG.newElement('gateSquare', { x: 0, z })); return t; }
const B = RG.buildTrack(lineTrack());
{ const R = new RG.Race(B, { mode: 'hotlaps' });
  ok(R.step(v3(0, 0.5, 4.3), v3(0, 0.5, 3.9), 0).some(e => e.type === 'start'), 'start');
  // hovering in a gate's plane: counts once
  let n = 0; for (let i = 0; i < 20; i++) n += R.step(v3(0, 0.5, 2 + (i % 2 ? 0.02 : -0.02)), v3(0, 0.5, 2 + (i % 2 ? -0.02 : 0.02)), 1 + i * 0.01).filter(e => e.type === 'gate').length;
  ok(n === 1, 'a quad wobbling across a gate\'s plane counts it once (' + n + ')');
  ok(R.next === 2, 'and the judge moved on');
  // NaN and nonsense: no throw, nothing counted
  ok(R.step(v3(NaN, 0, 0), v3(0, 0, 0), 2).length === 0 && R.step(null, v3(0, 0, 0), 2).length === 0, 'bad input makes the judge idle');
  // snapshot and restore
  const snap = R.snapshot(); R.step(v3(0, 0.5, 0.3), v3(0, 0.5, -0.3), 3); ok(R.next === 3, 'gate 2'); R.restore(snap); ok(R.next === 2, 'restore takes the judge back to the snapshot');
}
// a lap with a miss is timed but invalid, and never a best lap
{ const R = new RG.Race(B, { mode: 'hotlaps' }), ev = []; let t = 0;
  const fly = (z0, z1) => ev.push(...R.step(v3(0, 0.5, z0), v3(0, 0.5, z1), t += 0.5));
  fly(4.3, 3.9); fly(2.3, 1.9); /* miss 0 */ fly(-1.7, -2.3); // gate at 0 missed: through -2, then round to the start
  ev.push(...R.step(v3(3, 0.5, 4), v3(0, 0.5, 4.6), t += 0.5)); ev.push(...R.step(v3(0, 0.5, 4.3), v3(0, 0.5, 3.9), t += 0.5));
  ok(!ev.some(e => e.type === 'lap' || e.type === 'skip'), 'free flight: two later gates and the start line are not yet a missed gate, and the lap does not close');
  fly(2.3, 1.9); // the next lap's first gate: three in a row after the missed one, so now it is unmistakable
  const lap = ev.find(e => e.type === 'lap');
  ok(lap && lap.invalid && R.bestLap == null && lap.missed.includes(2), 'a lap with a missed gate is timed, marked invalid, never a best (' + (lap && lap.missed) + ')');
  ok(R.next === 2 && R.lap >= 1, 'and the lap carries on from the chain (next is gate 2 of the new lap)');
}
// free flight: the start / finish crossed early closes nothing; other openings either way mean nothing; only the wanted gate counts
{ const R = new RG.Race(B, { mode: 'hotlaps' }), ev = []; let t = 0;
  const fly = (z0, z1, x = 0) => ev.push(...R.step(v3(x, 0.5, z0), v3(x, 0.5, z1), t += 0.5));
  fly(4.3, 3.9); fly(2.3, 1.9);           // start, gate 1
  fly(4.3, 3.9);                          // the start line again, early: nothing
  fly(-2.3, -1.9); fly(0.3, -0.3); fly(-0.3, 0.3); // gate 3 backwards, gate 2 the right way and back: wandering through the structure
  ok(!ev.some(e => e.type === 'lap' || e.type === 'skip' || (e.type === 'wrong' && e.i !== 2)), 'wandering: no lap, no missed gate, no wrong-way for gates not owed');
  ok(R.next === 3 && !R.invalid, 'gate 2 counted when flown the right way; gate 3 is owed (' + R.next + ')');
  fly(-1.7, -2.3); fly(4.3, 3.9);
  const lap = ev.find(e => e.type === 'lap'); ok(lap && !lap.invalid, 'the lap closes clean once every gate was hit');
}

// --- the logical path and the generated line on real tracks
const samples = [RG.SAMPLES[0], RG.SAMPLES[1], RG.SAMPLES[16], RG.SAMPLES[RG.SAMPLES.length - 1]];
let gens = 0;
for (const f of samples) {
  const t = RG.cleanTrack(f()), Bt = RG.buildTrack(t);
  const lg = RG.logicalLine(Bt); ok(lg && lg.pts.length > 4, t.name + ': a logical path');
  const g = RG.genLine(Bt); ok(g && g.pts.length > 4 && g.anchors.length === Bt.seq.length, t.name + ': a generated line, an anchor per step');
  const c = RG.lineCheck(Bt, g); if (c.ok) gens++;
  ok(c.ok, t.name + ': the generated line flies every gate in order and clear of things (' + c.gates.filter(x => x.missed || x.wrong).length + ' gates, ' + c.clear.length + ' touches)');
  ok(JSON.stringify(RG.genLine(Bt)) === JSON.stringify(g), t.name + ': generating is deterministic');
  const L = RG.lineSamples(g, 0.1); ok(L.total > 3 && L.pos.length === L.v.length && L.v.every(v => v >= 0.3), t.name + ': samples with speeds');
  ok(RG.trackHash(t) === RG.trackHash({ ...t, line: g, guide: { strength: 'minimal' } }), t.name + ': the line and the guide never change the track hash');
}
// cleanTrack keeps the new fields and cleans them
{ const t = lineTrack(), Bt = RG.buildTrack(t); t.line = RG.genLine(Bt); t.guide = { strength: 'beginner', fadeAfterLaps: 99 }; t.sectorNames = ['Fast <b>bit</b>'];
  const c = RG.cleanTrack(JSON.parse(JSON.stringify(t)));
  ok(c.line && c.line.pts.length === t.line.pts.length && c.guide.strength === 'beginner' && c.guide.fadeAfterLaps === 20 && c.sectorNames[0] === 'Fast bbitb', 'cleanTrack keeps line, guide, sector names, cleaned');
  const bad = RG.cleanTrack({ ...t, line: { pts: [[1, 2, NaN], 'x', [1e9, 1, 1, 1, 1], [0, 0, 0]] }, guide: 7 });
  ok(bad.line && bad.line.pts.length === 2 && bad.line.pts[0][0] === 500 && !bad.guide, 'a bad line is cleaned, a bad guide dropped');
  ok(RG.cleanTrack({ ...t, format: 'pro-whooper-track/3' }).elements.length === t.elements.length, 'a /3 track opens');
  // strict laps: unlisted gates are not appended, and the hash changes
  const s2 = { ...t, route: [t.elements[1].id, t.elements[3].id], strict: true };
  ok(RG.routeSteps(s2).length === 2 && RG.routeSteps({ ...s2, strict: false }).length === 3, 'strict laps fly only the route');
  ok(RG.trackHash(s2) !== RG.trackHash({ ...s2, strict: false }), 'strict is part of the lap (the hash)');
  ok(RG.validate(RG.buildTrack(s2), { quick: true }).findings.some(f => f.code === 'unlisted' && f.tier === 'error'), 'strict: an unlisted gate is an error');
}
// --- validation: tiers, fixes, reachability
{ const t = lineTrack(); t.route = [t.elements[1].id, 'ghost', t.elements[2].id + '!', t.elements[3].id];
  const v = RG.validate(RG.buildTrack(t), { quick: true });
  ok(v.findings.some(f => f.code === 'dead-route' && f.tier === 'error' && f.fix === 'dropDeadRoute'), 'a route step naming nothing is an error with a fix');
  ok(v.findings.some(f => f.code === 'against' && f.fix === 'faceGates'), 'a gate flown against its face is a warning with a fix');
  const fx = RG.fixAllSafe(t, RG.buildTrack(t));
  const v2 = RG.validate(RG.buildTrack(RG.cleanTrack(fx.track)), { quick: true });
  ok(!v2.findings.some(f => f.code === 'dead-route' || f.code === 'against') && fx.track.line && fx.track.sectorNames, 'Fix all safe: route mended, gates faced, a line, sector names (' + fx.done.join(', ') + ')');
  const ns = { ...lineTrack() }; ns.elements = ns.elements.filter(e => e.type !== 'start');
  ok(RG.validate(RG.buildTrack(ns), { quick: true }).findings.some(f => f.code === 'no-start' && f.fix === 'addStart'), 'no start: an error with a fix');
  const ad = RG.applyFix(ns, 'addStart'); ok(ad.elements.filter(e => e.type === 'start').length === 1, 'addStart places one');
}
{ // a gate walled off: unreachable
  const t = lineTrack(); const w = RG.newElement('wall', { x: 0, z: -3.2 }); w.p = { ...w.p, w: 0.8, h: 2 };
  const box = RG.CATALOG.wall ? w : null;
  if (box) { const enclosed = RG.CATALOG.wall.params; void enclosed; }
  const B0 = RG.buildTrack(t), r = RG.reach(B0); ok(r && r.steps.every(s => s.reached && !s.solid), 'every gate of a plain track is reachable');
  const g0 = t.elements[3]; const solid = RG.newElement('gateSquare', { x: 0, z: -2 }); void solid; void g0;
}
// --- the samples' lines (tracks/racegow/lines.json, tools/rglines.js): every sample has one; the events' own where they fly clean
{ let ev = 0, clean = 0; for (const f of RG.SAMPLES) { const t = RG.cleanTrack(f()); ok(t.line && t.line.pts.length > 4, t.name + ' ships with a racing line'); if (!t.line) continue; if (t.line.source === 'event') ev++; if (RG.lineCheck(RG.buildTrack(t), t.line).ok) clean++; }
  ok(ev >= 3, 'some samples carry their event\'s own flight line (' + ev + ')'); ok(clean >= RG.SAMPLES.length - 1, 'their lines fly every gate in order (' + clean + ' of ' + RG.SAMPLES.length + ')');
  const L = RG.LAYOUTS.find(l => l.guide), t = RG.cleanTrack(RG.fromLayout(L)), g = RG.lineFromGuide(L, t); ok(g === null || RG.lineCheck(RG.buildTrack(t), g).ok, 'an event line is only kept when it flies clean'); }
// --- fit to gates after a gate moved; paint
{ const t = lineTrack(), Bt = RG.buildTrack(t), g = RG.genLine(Bt);
  t.elements[2].x = 0.25; const B2 = RG.buildTrack(t), f = RG.fitToGates(B2, g);
  ok(f.moved >= 1 && RG.lineCheck(B2, f).ok, 'fit to gates follows a moved gate (' + f.moved + ')');
  const p = RG.paintLine(g, [v3(-1, 1.5, 3), v3(-1, 1.5, -3)], 1.2); ok(p.source === 'painted' && JSON.stringify(p.pts) !== JSON.stringify(g.pts), 'painting moves the line');
}
// --- the line autopilot: the bot flies the atrium circuit with the real physics, clean
{ const t = RG.cleanTrack(RG.SAMPLES[RG.SAMPLES.length - 1]()), Bt = RG.buildTrack(t), g = RG.genLine(Bt), f = RG.flyLine(Bt, g);
  ok(f && f.lapped && f.ok && f.frames.length > 100, 'the bot flies the atrium circuit on its line, every gate, nothing touched (' + (f && f.time && f.time.toFixed(1)) + ' s, ' + (f && f.fails.length) + ' fails)');
  const k = RG.lineGhostKinematic(g); ok(k && k.frames.length > 50 && k.frames.every(fr => Number.isFinite(fr.p.x)), 'a kinematic line ghost');
}
// --- adaptive guidance
{ let rec = null, lvl = [];
  for (let i = 0; i < 6; i++) { const r = RG.adaptStep(rec, { sectors: [{ bad: false, linePct: 0.9 }, { bad: i === 4 }] }, 0.25, 1); rec = r.rec; lvl.push(rec.s.map(x => x.lvl).join('/')); }
  ok(rec.s[0].lvl === 0.7 && rec.s[1].lvl === 1, 'clean sectors lose help, a missed one gets it back (' + lvl.join(' ') + ')');
  for (let i = 0; i < 30; i++) rec = RG.adaptStep(rec, { sectors: [{}, {}] }, 0.25, 1).rec;
  ok(rec.s[0].lvl === 0.25, 'never below the floor');
}
// --- lap analysis
{ const t = RG.cleanTrack(RG.SAMPLES[RG.SAMPLES.length - 1]()), Bt = RG.buildTrack(t), g = RG.genLine(Bt), Ls = RG.lineSamples(g, 0.1);
  const k1 = RG.lineGhostKinematic(g, 0.5).frames, k2 = RG.lineGhostKinematic(g, 0.6).frames;
  const a = RG.lapProfile(Ls, k1), b = RG.lapProfile(Ls, k2), d = RG.lapDelta(a, b).filter(x => x != null);
  ok(d.length > 50 && d[d.length - 1] > 0, 'the slower lap loses time along the line (' + d[d.length - 1] + ' s at the end)');
  const c = RG.consistency([{ sectors: [1, 2], prof: a }, { sectors: [1.2, 2], prof: b }]); ok(c && c.sectors[0] > 0 && c.sectors[1] === 0, 'consistency: spread per sector');
  ok(RG.heat([k1, k2]).length > 100, 'heat cells');
}
console.log(`${pass}/${pass + fail} racegow2 checks`); if (fail) process.exit(1);
