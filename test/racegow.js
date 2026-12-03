// RaceGOW (src/racegow.js): track format, building blocks, gate passing, laps/sectors/deltas, ghosts, checks, tools,
// and the physics hooks it relies on (surfaces, fields). node test/racegow.js
require('../src/tricks.js'); require('../src/sim.js'); const RG = require('../src/racegow.js');
const S = globalThis.Sim, { v3 } = S;
let pass = 0, fail = 0; const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;

// --- every element builds, with sane parts
for (const [type, C] of Object.entries(RG.CATALOG)) {
  const e = RG.newElement(type, { x: 1, z: -2, ry: 30 }), parts = RG.elementParts(e, { section: RG.U });
  ok(parts.vis.length + parts.fields.length + parts.gates.length > 0, type + ' builds something');
  if (C.gate) ok(parts.gates.length > 0, type + ' has a checkpoint');
  for (const pr of parts.prims) ok(isFinite(pr.aabb.min.x) && isFinite(pr.aabb.max.y), type + ' finite collider');
}

// --- crossing: a 40 cm square gate facing -z at the origin, lifted 0.35
const T = RG.newTrack({ venue: { kind: 'room', room: 'hall' } });
const g = RG.newElement('gateSquare', { x: 0, z: 0 }); const cp = RG.elementParts(g, {}).gates[0];
ok(RG.crossing(cp, v3(0, 0.55, 0.2), v3(0, 0.55, -0.2)) === 1, 'through the gate the right way');
ok(RG.crossing(cp, v3(0, 0.55, -0.2), v3(0, 0.55, 0.2)) === -1, 'through it backward');
ok(RG.crossing(cp, v3(0.3, 0.55, 0.2), v3(0.3, 0.55, -0.2)) === 0, 'beside it');
ok(RG.crossing(cp, v3(0, 0.9, 0.2), v3(0, 0.9, -0.2)) === 0, 'over it');
const gc = RG.elementParts(RG.newElement('gateCircle', {}), {}).gates[0];
ok(RG.crossing(gc, v3(0.17, 0.72, 0.1), v3(0.17, 0.72, -0.1)) === 0 && RG.crossing(gc, v3(0.1, 0.55, 0.1), v3(0.1, 0.55, -0.1)) === 1, 'round gate is round (corner misses)');
const gt = RG.elementParts(RG.newElement('gateTriangle', { ry: 90 }), {}).gates[0];   // turned: flown toward -x
ok(RG.crossing(gt, v3(0.1, 0.45, 0), v3(-0.1, 0.45, 0)) === 1, 'turned triangle gate');
const gs = RG.elementParts(RG.newElement('split', {}), {}).gates[0];
ok(RG.crossing(gs, v3(-0.45, 0.55, 0.1), v3(-0.45, 0.55, -0.1)) === 1 && RG.crossing(gs, v3(0.45, 0.55, 0.1), v3(0.45, 0.55, -0.1)) === 1 && RG.crossing(gs, v3(0, 0.55, 0.1), v3(0, 0.55, -0.1)) === 0, 'split gate: either opening, not between');
const big = RG.elementParts({ ...RG.newElement('gateSquare', {}), s: 2 }, {}).gates[0];
ok(RG.crossing(big, v3(0.35, 1.0, 0.1), v3(0.35, 1.0, -0.1)) === 1, 'scaled gate scales its opening');

// --- a loop: start, three gates in a line, back round to the start
function lineTrack(mode) {
  const t = RG.newTrack({ venue: { kind: 'room', room: 'hall' } }); t.elements = [];
  t.elements.push(RG.newElement('start', { x: 0, z: 4 })); for (const z of [2, 0, -2]) t.elements.push(RG.newElement('gateSquare', { x: 0, z }));
  return t; }
const t1 = lineTrack(), B = RG.buildTrack(t1);
ok(B.seq.length === 4 && B.loop, 'route: start + 3 gates, a loop');
function flyLap(race, t0, dt = 0.02, speed = 4) {   // a lap: down the line through the gates, round, back through the start
  const ev = [], pts = []; for (let z = 5; z >= -3; z -= 0.1) pts.push(v3(0, 0.5, z)); for (let a = 0; a <= Math.PI; a += 0.1) pts.push(v3(1.5 - 1.5 * Math.cos(a), 0.5, -3 - 1.5 * Math.sin(a) * 0 + 0)); for (let z = -3; z <= 5; z += 0.1) pts.push(v3(3, 0.5, z)); for (let a = 0; a <= Math.PI; a += 0.1) pts.push(v3(1.5 + 1.5 * Math.cos(a), 0.5, 5));
  let t = t0; for (let i = 1; i < pts.length; i++) { t += dt * (0.1 / (speed * dt)); ev.push(...race.step(pts[i - 1], pts[i], t)); } return { ev, t }; }
let R = new RG.Race(B, { mode: 'timeattack', laps: 2 }), r1 = flyLap(R, 0), r2 = flyLap(R, r1.t);
const all = [...r1.ev, ...r2.ev], laps = all.filter(e => e.type === 'lap');
ok(all[0].type === 'start', 'first crossing of the start starts the clock');
ok(laps.length === 1 && all.some(e => e.type === 'gate' && e.i === 3), 'gates in order, first lap closes at the start');
// second lap closes when the start is crossed after the last gate; then finish
const r3 = flyLap(R, r2.t), fin = [...r3.ev].find(e => e.type === 'finish');
ok(fin && fin.laps.length === 2 && R.done, 'time attack: finished after 2 laps');
ok(fin && near(fin.total, fin.laps[0] + fin.laps[1], 1e-6), 'total = sum of laps');
// skipping a gate: fly round it
R = new RG.Race(B, { mode: 'hotlaps' }); R.step(v3(0, 0.5, 4.2), v3(0, 0.5, 3.8), 0); const sk = R.step(v3(0, 0.5, 0.2), v3(0, 0.5, -0.2), 1);
ok(!sk.some(e => e.type === 'skip') && sk.some(e => e.type === 'ahead') && R.next === 1, 'one pass through a later gate means nothing yet (free flight)');
{ const e2 = R.step(v3(0, 0.5, -1.8), v3(0, 0.5, -2.2), 1.2); ok(!e2.some(e => e.type === 'skip') && !R.invalid, 'two later gates in a row: still free flight, nothing missed yet');
  const e3 = R.step(v3(0, 0.5, 4.2), v3(0, 0.5, 3.8), 2); ok(e3.some(e => e.type === 'skip' && e.missed.join() === '1') && e3.some(e => e.type === 'lap' && e.invalid) && R.invalid !== undefined, 'the third in a row (the start line): the gate before is missed, the lap closes timed but invalid'); }
{ const R3 = new RG.Race(B, { mode: 'hotlaps' }); R3.step(v3(0, 0.5, 4.2), v3(0, 0.5, 3.8), 0); ok(R3.step(v3(0, 0.5, 1.8), v3(0, 0.5, 2.2), 1.2).some(e => e.type === 'wrong'), 'backward through the wanted gate is "wrong way"'); }
// hot laps: best lap, sectors and deltas against a reference
R = new RG.Race(B, { mode: 'hotlaps' }); const h1 = flyLap(R, 0, 0.02, 3), h2 = flyLap(R, h1.t, 0.02, 4);
const L = [...h1.ev, ...h2.ev, ...flyLap(R, h2.t, 0.02, 4).ev].filter(e => e.type === 'lap');
ok(L.length >= 2 && R.bestLap === Math.min(...R.lapTimes), 'hot laps: best lap tracked');
ok(R.sectors.length >= 1 && L[0].sectors.length === R.sectors.length, 'sectors timed every lap');
const R2 = new RG.Race(B, { mode: 'hotlaps', ref: { gateTimes: L[0].gateTimes } }); const q1 = flyLap(R2, 0, 0.02, 4), d = [...q1.ev, ...flyLap(R2, q1.t, 0.02, 4).ev].filter(e => e.type === 'gate' && e.delta != null);
ok(d.length > 0 && d.every(e => e.delta < 0.01), 'faster lap shows a negative delta to the slower reference');
// point to point
const tp = lineTrack(); tp.elements.push(RG.newElement('finish', { x: 0, z: -4 })); const Bp = RG.buildTrack(tp);
ok(!Bp.loop, 'a finish makes it point to point'); const Rp = new RG.Race(Bp, { mode: 'timeattack' }); let tt = 0, evp = [];
for (let z = 5; z >= -5; z -= 0.1) { tt += 0.025; evp.push(...Rp.step(v3(0, 0.5, z + 0.1), v3(0, 0.5, z), tt)); }
ok(evp.some(e => e.type === 'finish'), 'point to point finishes at the finish');

// --- ghosts: pack, unpack, sample
const sm = []; for (let i = 0; i <= 300; i++) { const t = i / 100, a = t; sm.push({ t, p: v3(Math.sin(a), 0.5 + t * 0.1, Math.cos(a)), q: S.qnorm({ w: Math.cos(a / 2), x: 0, y: Math.sin(a / 2), z: 0 }) }); }
const gh = RG.packGhost(sm), un = RG.unpackGhost(JSON.parse(JSON.stringify(gh)));
ok(gh.n === 91 && un.length === 91, 'ghost resampled at 30 Hz');
const sg = RG.sampleGhost(un, 1.5); ok(sg && Math.abs(sg.p.x - Math.sin(1.5)) < 0.01 && Math.abs(sg.q.y - Math.sin(0.75)) < 0.01, 'ghost samples between frames');
ok(JSON.stringify(gh).length < 6000, 'a 3 s ghost is small (' + JSON.stringify(gh).length + ' chars)');
ok(RG.unpackGhost({ hz: 30, n: 5, d: ['x'] }) && RG.unpackGhost(null) === null, 'bad ghost data is harmless');

// --- cleanTrack: untrusted input
const dirty = { format: 'pro-whooper-track/2', name: '<script>alert(1)</script>Best', preset: 'evil', venue: { kind: 'room', room: '__proto__' }, laps: 1e9, route: ['nope'],
  elements: [{ type: 'gateSquare', id: '"><img>', x: 1e9, y: 'a', p: { size: 99, led: 'boom', collide: 'hard' } }, { type: 'constructor' }, { type: 'wall', p: { mat: 'lava' } }] };
const c = RG.cleanTrack(dirty);
ok(!/[<>]/.test(c.name) && c.preset === 'racegow' && c.venue.room === 'livingroom' && c.laps === 20 && c.route.length === 0, 'clean: name, preset, venue, laps, route');
ok(c.elements.length === 2 && c.elements[0].x === 500 && c.elements[0].p.size === 2.4 && c.elements[0].p.led === 'static' && c.elements[0].p.collide === 'hard' && !/[<>"]/.test(c.elements[0].id), 'clean: elements clamped');
ok(c.elements[1].p.mat === 'drywall', 'clean: unknown option falls back');
let threw = false; try { RG.cleanTrack({ format: 'x' }); } catch (e) { threw = true; } ok(threw, 'not a track: refused');
ok(RG.trackHash(c) === RG.trackHash(RG.cleanTrack(JSON.parse(JSON.stringify(c)))), 'hash is stable');
const c2 = JSON.parse(JSON.stringify(c)); c2.name = 'Other'; ok(RG.trackHash(c) === RG.trackHash(c2), 'hash ignores the name');
c2.elements[0].x = 3; ok(RG.trackHash(c) !== RG.trackHash(c2), 'hash follows the geometry');
// old /1 tracks
const v1 = { format: 'pro-whooper-track/1', name: 'Old', env: 'garage', launch: { pos: [0, 0.03, 2], yaw: 0 }, gates: [{ id: 'a', type: 'gate', pos: [0, 0, 0], rot: [0, 0, 0], w: 1, h: 1, lift: 0.5 }, { id: 'b', type: 'hurdle', pos: [0, 0, -2], rot: [90, 0, 0] }] };
const cv = RG.cleanTrack(v1); ok(cv.format === 'pro-whooper-track/2' && cv.preset === 'racegow' && cv.venue.room === 'garage' && cv.elements.some(e => e.type === 'start') && cv.elements.some(e => e.type === 'pvcGate'), 'old tracks convert');

// the mall (owner, 2026-12-03): the default venue; every sample stands in its atrium, clear of the mall's own things
{ const M = RG.ROOMS.mall.build(); ok(RG.newTrack({}).venue.room === 'mall' && RG.SAMPLES.every(f => f().venue.room === 'mall'), 'new tracks and every sample are in the mall');
  ok(M === RG.ROOMS.mall.build() && M.prims.length > 300 && M.trackArea.x >= 24, 'the mall is built once, big, with an atrium for tracks');
  const inAtrium = p => { const b = p.type === 'capsule' ? { x0: Math.min(p.a.x, p.b.x) - p.r, x1: Math.max(p.a.x, p.b.x) + p.r, z0: Math.min(p.a.z, p.b.z) - p.r, z1: Math.max(p.a.z, p.b.z) + p.r } : null; return b && b.x1 > -4.5 && b.x0 < 4.5 && b.z1 > -4.5 && b.z0 < 4.5; };
  ok(!M.prims.some(p => p.type === 'capsule' && inAtrium(p) && Math.min(p.a.y, p.b.y) < 6) && !M.prims.some(p => p.c && Math.abs(p.c.x) < 4.5 && Math.abs(p.c.z) < 4.5 && p.c.y < 6), 'nothing of the mall stands in the middle of the atrium');
  let worst = 0; for (const f of RG.SAMPLES) { const t0 = f(); if (!/^RaceGOW/.test(t0.name)) continue; const B = RG.buildTrack(RG.cleanTrack(t0)); for (const o of B.objs) for (const p of o.prims) { const pts = p.type === 'capsule' ? [p.a, p.b] : [p.c]; for (const q of pts) worst = Math.max(worst, Math.abs(q.x), Math.abs(q.z)); } }
  ok(worst < 6, 'every sample fits well inside the atrium (furthest part ' + worst.toFixed(1) + ' m from the centre)'); }
// the Atrium Circuit (owner, 2026-12-03): a lap round the whole dead mall, raceable, every opening clear of the mall
{ const t = RG.cleanTrack(RG.SAMPLES[RG.SAMPLES.length - 1]()), B = RG.buildTrack(t), c = RG.checks(B), M = RG.ROOMS.mall.build();
  ok(t.name === 'The Atrium Circuit' && c.ok && B.seq.length === 20, 'the Atrium Circuit is raceable (' + B.seq.length + ' steps)');
  const clear = B.seq.every(st => { const cc = RG.stepCentre(st); return M.prims.every(p => S.primDist(p, cc) > 0.45); });
  ok(clear, 'every Atrium Circuit opening is clear of the mall'); }
// the grid (owner, 2026-12-03): pipes on the lattice, faces they close, painting gates (joining, wiping), the way through
{ const t = RG.cleanTrack(RG.SAMPLES[1]()), G = RG.gridOf(t), segs = RG.gridSegs(t, G);
  ok(segs.length === t.elements.filter(e => e.type === 'pvcPipe').length && G.U > 0.6 && G.U < 0.62, 'a layout\'s pipes all lie on its grid (' + segs.length + ')');
  const E = RG.gridEdges(segs); let closed = 0; for (const ax of ['x', 'z']) for (let c = -5; c <= 5; c++) for (let a = -5; a <= 5; a++) for (let b = 0; b < 5; b++) if (RG.faceClosed({ ax, c, a, b }, E)) closed++;
  ok(closed > 0, 'the pipes close some faces (' + closed + ')');
  for (const ax of ['x', 'y', 'z']) {
    const tr = JSON.parse(JSON.stringify(t)); tr.route = [];
    const f = { ax, c: 1, a: 0, b: 1 }, id = RG.gridPaint(tr, G, f), e = tr.elements.find(x => x.id === id), cp = RG.elementParts(e, { section: G.U }).gates[0];
    const q = RG.faceCorners(G, f), m = q.reduce((s2, p) => ({ x: s2.x + p.x / 4, y: s2.y + p.y / 4, z: s2.z + p.z / 4 }), { x: 0, y: 0, z: 0 }), d = RG.faceFwd(ax);
    const p0 = { x: m.x - d.x * 0.1, y: m.y - d.y * 0.1, z: m.z - d.z * 0.1 }, p1 = { x: m.x + d.x * 0.1, y: m.y + d.y * 0.1, z: m.z + d.z * 0.1 };
    ok(RG.crossing(cp, p0, p1) === 1 && RG.crossing(cp, p1, p0) === -1, 'a painted ' + ax + ' face counts flown through its way, and the other way is the other way');
    RG.gridPaint(tr, G, { ax, c: 1, a: 1, b: 1 }); RG.gridPaint(tr, G, { ax, c: 1, a: 3, b: 1 });
    const gs = tr.elements.filter(x => x.gsq);
    ok(gs.length === 2 && gs.find(x => x.id === id).gsq.sq.length === 2 && JSON.stringify(RG.cleanTrack(tr).elements.find(x => x.id === id).gsq.sq) === '[[0,1],[1,1]]', ax + ': a touching square joins the gate, one apart starts another, the squares survive cleaning');
    tr.route = [id, id + '!']; RG.gridPaint(tr, G, { ax, c: 1, a: 0, b: 1 }); RG.gridPaint(tr, G, { ax, c: 1, a: 1, b: 1 });
    ok(!tr.elements.some(x => x.id === id) && tr.route.length === 0, ax + ': wiping the last square removes the gate and its steps');
  }
  const tp = JSON.parse(JSON.stringify(t)), n0 = tp.elements.length; RG.gridPipe(tp, G, [0, 0, 0], [0, 0, 6]); RG.gridPipe(tp, G, [0, 0, 0], [0, 3, 0]);
  const segs2 = RG.gridSegs(tp, G);
  ok(tp.elements.length === n0 + 3 && segs2.some(s2 => s2.ax === 2 && Math.abs(s2.b[2] - s2.a[2]) === 4) && segs2.some(s2 => s2.ax === 1 && Math.abs(s2.b[1] - s2.a[1]) === 3), 'a pipe drawn 6 sections along z is cut into 4 + 2, one up stands 3 high, both on the grid');
  ok(RG.gridPipe(tp, G, [0, 0, 0], [1, 1, 0]).length === 0, 'no pipe off the grid\'s lines'); }
// --- checks ("Make raceable")
const ck = RG.checks(B); ok(ck.ok && ck.estimate.lap > 0 && ck.estimate.difficulty >= 1, 'a simple loop is raceable (' + ck.estimate.lap + ' s, difficulty ' + ck.estimate.difficulty + ')');
const tn = RG.newTrack({}); tn.elements = []; ok(!RG.checks(RG.buildTrack(tn)).ok, 'no start: not raceable');
const tf = lineTrack(); tf.elements.push(RG.newElement('table', { x: 3, y: 1.5, z: 0 })); const cf = RG.checks(RG.buildTrack(tf));
ok(cf.checks.some(x => x.level === 'warn' && /float/.test(x.text) && x.ids.length === 1), 'a table in mid-air floats');
const tc = lineTrack(); tc.elements.push(RG.newElement('table', { x: 3, z: 0 }), RG.newElement('table', { x: 3.3, z: 0 })); ok(RG.checks(RG.buildTrack(tc)).checks.some(x => /pass through/.test(x.text)), 'two tables through each other');
const ts = lineTrack(); ts.elements[1].p.size = 0.2; ok(RG.checks(RG.buildTrack(ts)).checks.some(x => x.level === 'fail' && /smaller/.test(x.text)), 'gate under the preset minimum');
const tw = RG.newTrack({ venue: { kind: 'room', room: 'livingroom' } }); tw.elements.push(RG.newElement('gateSquare', { x: 4, z: 0 }), RG.newElement('gateSquare', { x: 0, z: 0 }), RG.newElement('gateSquare', { x: -1, z: 0 }));
ok(RG.checks(RG.buildTrack(tw)).checks.some(x => /through the walls/.test(x.text)), 'gate outside the room');
const tr = RG.newTrack({ preset: 'racegow', venue: { kind: 'room', room: 'garage' } }); tr.elements.push(RG.newElement('pvcGate', { x: 0, z: 0 }), RG.newElement('gateSquare', { x: 1, z: -1 }));
ok(!RG.checks(RG.buildTrack(tr)).checks.some(x => x.level === 'warn' && /PVC/.test(x.text)) && RG.checks(RG.buildTrack(tr)).checks.some(x => /PVC part/.test(x.text)), 'PVC and ordinary gates mix on one track');
// both-ways checkpoints and the invisible start line
{ const cb = RG.newElement('checkpoint', {}, { dir: 'both ways' }), cpb = RG.elementParts(cb, {}).gates[0]; ok(cpb.both && RG.crossing(cpb, v3(0, 0.4, -0.1), v3(0, 0.4, 0.1)) === -1, 'a both-ways checkpoint knows it');
  const tb = RG.newTrack({ venue: { kind: 'room', room: 'hall' } }); tb.elements = [RG.newElement('start', { z: 2 }, { look: 'invisible line' }), RG.newElement('checkpoint', { z: 0 }, { dir: 'both ways' }), RG.newElement('gateSquare', { z: -2 })];
  const Bb = RG.buildTrack(tb), Rb = new RG.Race(Bb, {}); ok(RG.elementParts(tb.elements[0], {}).vis.length === 0, 'an invisible start line draws nothing');
  Rb.step(v3(0, 0.4, 2.1), v3(0, 0.4, 1.9), 0); ok(!Rb.step(v3(0, 0.4, -0.1), v3(0, 0.4, 0.1), 1).some(e => e.type === 'wrong') && Rb.next === 2, 'flown backward, a both-ways checkpoint still counts'); }
// the sample RaceGOW track: a connected PVC structure, raceable, every gate an opening of it
{ const sm = RG.cleanTrack(RG.SAMPLES[0]()), Bs = RG.buildTrack(sm), cs = RG.checks(Bs);
  ok(cs.ok, 'the RaceGOW Track 8 sample is raceable (' + cs.checks.filter(x => x.level !== 'pass').map(x => x.text).join('; ') + ')');
  const pipes = Bs.objs.flatMap(o => o.prims).filter(p => p.type === 'capsule'), ends = pipes.flatMap(p => [p.a, p.b]), joined = p => ends.filter(q => Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z) < 0.01).length;
  ok(pipes.length >= 20 && pipes.every(p => (p.a.y < 0.02 || joined(p.a) >= 2) && (p.b.y < 0.02 || joined(p.b) >= 2 || p.b.y > 1.2)), 'every pipe end sits on the floor, meets another pipe at a joint, or is a free post top');
  ok(Bs.seq.length >= 9, 'its route has ' + (Bs.seq.length - 1) + ' gates'); }

// --- tools
const pg = RG.pathGates([[0, 0.6, 0], [0, 0.6, -4], [4, 1.2, -6]], 2);
ok(pg.length >= 3 && pg.every(e => e.type === 'gateSquare'), 'path tool places gates along the line (' + pg.length + ')');
ok(Math.abs(pg[0].ry) < 10, 'first path gate faces along the line (' + pg[0].ry.toFixed(1) + ')');
const tm = lineTrack(); const gate = tm.elements[1]; gate.x = 1; gate.ry = 30; RG.mirror(tm, [gate.id], 'x', 0); ok(gate.x === -1 && gate.ry === -30, 'mirror across x');
const ta = lineTrack(); const fl = RG.newElement('flag', { x: 2, z: 2 }); ta.elements.push(fl); RG.autoFace(ta, RG.buildTrack(ta)); ok(Math.abs(fl.ry) > 0.01, 'flags turn to face the next gate');

// --- physics hooks: surfaces and fields (absent everywhere else: default physics unchanged)
const PRE = Object.keys(S.PRESETS)[0], mkD = w => { const d = new S.Drone(S.buildDrone(S.PRESETS[PRE]), S.defaultTune(), { spawn: { pos: v3(0, 1, 0.2), yaw: 0 }, ...w }); d.reset({ pos: v3(0, 1, 0.2), yaw: 0 }); d.armed = true; return d; };
const fly = (d, T) => { for (let i = 0; i < T * 1000; i++) d.step({ thr: 0.4, roll: 0, pitch: 0, yaw: 0 }, 0.001); return d; };
function intoWall(surf, v0) { const b = S.makeBox(v3(0, 1, -0.3), v3(1, 1, 0.05)); b.owner = 0; if (surf) b.surf = surf; const d = mkD({ objs: [{ id: 0, prims: [b] }], prims: [b] }); d.vel = v3(0, 0, -v0); return fly(d, 0.3); }
const soft = intoWall(RG.SURF.soft, 4), hard = intoWall(RG.SURF.hard, 4), def = intoWall(null, 4);
ok(!soft.crashed && soft.vel.z > 0.3, 'soft gate: bounces back, flies on (vz ' + soft.vel.z.toFixed(2) + ')');
ok(hard.crashed, 'hard gate at 4 m/s: crash');
ok(!def.crashed, 'no surface: the old rules (no crash at 4 m/s)');
const fan = RG.elementParts(RG.newElement('fan', { x: 0, z: 1 }), {}).fields[0];
const df = fly(mkD({ objs: [], prims: [], fields: [fan] }), 0.5), dn = fly(mkD({ objs: [], prims: [] }), 0.5);
ok(df.pos.z < dn.pos.z - 0.05, 'fan zone pushes the quad (' + (df.pos.z - dn.pos.z).toFixed(3) + ' m)');


// --- the real RaceGOW layouts (tracks/racegow/layouts.json): every one imports, cleans, builds, and its lap can be flown
// pass by pass; the geometry is checked against the file with this test's own arithmetic (u, v, z -> x, y up, -v)
{
  ok(RG.LAYOUTS.length === 25, '25 layouts ship (' + RG.LAYOUTS.length + ')'); ok(RG.SAMPLES.length === 27, 'samples: Track 8, the 25 and the Atrium Circuit');
  let passes = 0, repeats = 0, revs = 0, shaped = 0;
  for (const L of RG.LAYOUTS) {
    let T; try { T = RG.fromLayout(L); } catch (err) { ok(false, L.id + ' imports: ' + err.message); continue; }
    const C = RG.cleanTrack(JSON.parse(JSON.stringify(T)));
    ok(JSON.stringify(C.route) === JSON.stringify(T.route) && C.elements.length === T.elements.length, L.id + ' survives cleanTrack (route steps, elements)');
    ok(JSON.stringify(C.elements.map(e => e.cells || 0)) === JSON.stringify(T.elements.map(e => e.cells || 0)), L.id + ' keeps its shaped openings');
    ok(RG.trackHash(C) === RG.trackHash(RG.cleanTrack(RG.fromLayout(L))), L.id + ' has the same hash every time it is imported');
    ok(C.name === L.name && (!L.designer || C.by === L.designer), L.id + ' keeps its name and designer (' + C.name + ', ' + C.by + ')');
    const B = RG.buildTrack(C); ok(B.seq.length === L.cps.length, L.id + ' one step per pass (' + B.seq.length + ' / ' + L.cps.length + ')');
    ok(new Set(T.route).size <= T.route.length && T.elements.filter(e => e.type === 'checkpoint').length === new Set(T.route.map(RG.stepId)).size, L.id + ' one checkpoint per different opening');
    passes += T.route.length; repeats += T.route.length - new Set(T.route.map(RG.stepId)).size; revs += T.route.filter(x => x.endsWith('!')).length; shaped += T.elements.filter(e => e.cells && e.cells.length > 1).length;
    // pipes: each one's ends where the file has them
    const pts = L.segs.flat(), us = pts.map(q => q[0]), vs = pts.map(q => q[1]), cu = (Math.min(...us) + Math.max(...us)) / 2, cv = (Math.min(...vs) + Math.max(...vs)) / 2;
    const W = (u, v, z) => v3((u - cu) * RG.U, z * RG.U, -(v - cv) * RG.U), pipes = B.objs.filter(o => C.elements.find(e => e.id === o.eid).type === 'pvcPipe');
    let off = 0; L.segs.forEach(([a, b], i) => { const A = W(...a), Bp = W(...b), bb = pipes[i].prims[0].aabb, r = RG.PIPE_R + 1e-3;
      for (const k of ['x', 'y', 'z']) if (Math.abs(bb.min[k] - (Math.min(A[k], Bp[k]) - RG.PIPE_R)) > r || Math.abs(bb.max[k] - (Math.max(A[k], Bp[k]) + RG.PIPE_R)) > r) off++; });
    ok(pipes.length === L.segs.length && !off, L.id + ' pipes stand where the file puts them (' + off + ' off)');
    // the lap: a short straight flight through each pass, the way the file says
    const flyAt = c => { let o, d;
      if (c.kind === 'dive') { o = W(c.u + c.size / 2, c.v + c.size / 2, c.z); d = v3(0, c.up ? 1 : -1, 0); }
      else { const q = c.parts ? c.parts[0] : [c.axis === 'u' ? c.v : c.u, (c.axis === 'u' ? c.v : c.u) + c.size, c.z0, c.z1], m = (q[0] + q[1]) / 2, z = (q[2] + q[3]) / 2;
        o = c.axis === 'u' ? W(c.u, m, z) : W(m, c.v, z); d = v3(c.direction[0], 0, -c.direction[1]); }
      return [S.sub(o, S.mul(d, 0.2)), S.add(o, S.mul(d, 0.2))]; };
    const R = new RG.Race(B, { mode: 'hotlaps' }), ev = []; let t = 0;
    for (const c of [...L.cps, L.cps[0]]) { if (c === L.cps[0] && ev.some(e => e.type === 'lap')) continue; const [p0, p1] = flyAt(c); ev.push(...R.step(p0, p1, t += 0.5)); } // a last pass on the start line closes the lap itself
    const kinds = ev.map(e => e.type).join(' ');
    ok(ev[0] && ev[0].type === 'start' && ev.filter(e => e.type === 'gate').length === L.cps.length && ev.some(e => e.type === 'lap') && !/wrong|skip/.test(kinds), L.id + ' its lap flies clean, pass by pass (' + kinds.replace(/gate /g, 'g').slice(0, 80) + ')');
    // the wrong way through the first pass after the start is refused
    { const R2 = new RG.Race(B, { mode: 'hotlaps' }); let [p0, p1] = flyAt(L.cps[0]); R2.step(p0, p1, 0.5); [p0, p1] = flyAt(L.cps[1]); const e2 = R2.step(p1, p0, 1); ok(e2.some(e => e.type === 'wrong') && !e2.some(e => e.type === 'gate'), L.id + ' backward through pass 1 is the wrong way'); }
    const chk = RG.checks(B); ok(chk.ok, L.id + ' is raceable (' + chk.checks.filter(c => c.level === 'fail').map(c => c.text).join('; ') + ')');
    ok(!chk.checks.some(c => /through the walls|float/.test(c.text) && c.level !== 'pass'), L.id + ' nothing floats or leaves the room (' + chk.checks.filter(c => c.level === 'warn').map(c => c.text).join('; ') + ')');
  }
  ok(passes === 502 - 25 && repeats >= 40, `the laps re-use openings (${passes} passes, ${repeats} of them a repeat, ${revs} the other way, ${shaped} shaped openings)`);
  ok(revs >= 40 && shaped >= 6, 'both-way passes and shaped openings came through (' + revs + ', ' + shaped + ')');
  // a route as steps on a hand-made track: the same gate twice, once the other way; plain ids still mean what they did
  const T = RG.newTrack({ venue: { kind: 'room', room: 'empty', size: { x: 12, z: 12, h: 3 } } }), g1 = RG.newElement('checkpoint', { x: 0, z: 0 }, { w: 1, h: 1 }), g2 = RG.newElement('checkpoint', { x: 0, z: -2 }, { w: 1, h: 1 });
  T.elements.push(g1, g2); T.route = [g1.id, g2.id, g1.id + '!', 'nope', g2.id];
  const St = RG.routeSteps(T); ok(St.length === 4 && St[2].rev && St[2].e === g1 && !St[0].rev, 'routeSteps keeps repeats and the way (' + RG.routeIds(T).length + ')');
  ok(RG.routeOf(T).length === 2, 'routeOf lists each gate once'); ok(RG.cleanTrack(T).route.length === 4, 'cleanTrack drops only the unknown step');
  const B = RG.buildTrack(RG.cleanTrack(T)); ok(B.seq.length === 5 && B.seq[3].rev && B.seq[3].eid === g1.id, 'the build has a step per pass');
  const R = new RG.Race(B), st = B.seq[0].cps[0], thru = (cp, back) => { const o = S.add(cp.o, S.mul(cp.up, 0.5)), a = S.sub(o, S.mul(cp.fwd, 0.2)), b = S.add(o, S.mul(cp.fwd, 0.2)); return back ? [b, a] : [a, b]; };
  const go = (cp, back) => R.step(...thru(cp, back), 1).map(e => e.type).filter(x => x !== 'sector').join(',');
  ok(go(st) === 'start' && go(B.seq[1].cps[0]) === 'gate' && go(B.seq[2].cps[0]) === 'gate', 'steps 1-2 forward');
  ok(go(B.seq[3].cps[0]) === 'wrong', 'step 3 forward through the reversed gate is the wrong way'); ok(go(B.seq[3].cps[0], true) === 'gate', 'step 3 backward counts');
  T.route = [g2.id]; ok(RG.routeIds(T).join() === [g2.id, g1.id].join(), 'gates not in the route follow, as before');
}
console.log(`${pass}/${pass + fail} racegow checks`); if (fail) process.exit(1);
