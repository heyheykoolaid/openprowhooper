// The map fingerprint each flight carries (FlightLog.mapPrint / mapMatch, 2026-12-26): it changes with what can be hit and what the
// detector reads, never with what is only drawn, and says "unknown" for flights from before it.
const path = require('path'), R = path.join(__dirname, '..');
require(path.join(R, 'src/sim.js')); require(path.join(R, 'src/maps.js'));
const FL = require(path.join(R, 'src/flightlog.js')), S = globalThis.Sim;
let ok = 0, n = 0; const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name.padEnd(74)} ${got}`); };
const build = (id, E, off) => { const was = S.officialEdits(id); S.setMapEdits(id, E || null); if (off !== undefined) S.setOfficialEdits(id, off); try { return S.MAPS[id].build(); } finally { S.setMapEdits(id, null); S.setOfficialEdits(id, was); } };
const w0 = build('moose'), p0 = FL.mapPrint(w0), flight = { summary: { world: p0 } }, M = f => { const w = build('moose'); f(w); return FL.mapMatch(flight, w); };
check('the same map built twice has the same fingerprints', M(() => {}) === 'same', p0.solid + ' ' + p0.tags);
check('fingerprints survive JSON', FL.mapMatch(JSON.parse(JSON.stringify(flight)), build('moose')) === 'same');
const all = ['clappy', 'house', 'haunt', 'murderdome', 'tcwarehouse', 'slackvegan'].map(id => FL.mapPrint(build(id)));
check('every map has its own', new Set(all.concat(p0).flatMap(p => [p.solid, p.tags])).size === 2 * (all.length + 1));
const solid = w => w.objs.find(o => o.prims.length && o.kind !== 'edge' && o.prims[0].type === 'capsule');
check('a post moved 1 cm: something to hit has changed', M(w => { solid(w).prims[0].a.x += 0.01; }) === 'solid');
check('a post 1 mm thicker: changed', M(w => { solid(w).prims[0].r += 0.001; }) === 'solid');
check('a bouncy surface: changed', M(w => { solid(w).prims[0].surf = { e: 0.9 }; }) === 'solid');
check('a hole in the ground: changed', M(w => { w.groundHoles = [{ x0: 0, x1: 1, z0: 0, z1: 1 }]; }) === 'solid');
check('rounding noise (a billionth of a metre): the same', M(w => { for (const p of w.prims) for (const k of ['a', 'b', 'c']) if (p[k]) p[k].x += 1e-13; }) === 'same');
check('two objects swapping ids: same shapes, renumbered', M(w => { const [a, b] = w.objs; [a.id, b.id] = [b.id, a.id]; }) === 'tags');
check('objects in another order: renumbered', M(w => { w.objs.reverse(); w.prims.reverse(); }) === 'tags');
check('an object renamed: re-tagged', M(w => { w.objs[3].name += ' 2'; }) === 'tags');
check('an over/under line raised 5 cm: re-tagged', M(w => { w.objs.find(o => o.obstacle).obstacle.over += 0.05; }) === 'tags');
check('a shape belonging to another object: re-tagged', M(w => { const q = w.objs.filter(o => o.prims.length); q[1].prims.push(q[0].prims.pop()); }) === 'tags');
check('looks, lights and decorations do not count', M(w => { for (const o of w.objs) { o.vis = []; o.light = 1; o.float = true; } w.look = 'x'; w.zones = []; w.title = 'x'; }) === 'same');
{ // the detector must not write on the world: its fingerprint is the same after a flight on it
  require(path.join(R, 'src/maneuvers.js')); const MV = globalThis.Maneuvers, w = build('playground'), was = { summary: { world: FL.mapPrint(w) } }, ev = MV.detect(MV.make('Powerloop', w, 3), w, 25);
  check('flying and judging on a map leaves its fingerprint alone', ev.length > 0 && FL.mapMatch(was, w) === 'same', ev.map(e => e.name).join());
}
const pc = S.mapPieces(w0).find(p => p.key), E = { moved: { [pc.key]: { dx: 1, dy: 0, dz: 0, ry: 0, s: 1 } }, removed: [], added: [] };
check("a pilot's own layout: another map, the same again when rebuilt from its layer", FL.mapMatch(flight, build('moose', E)) === 'solid' && FL.mapMatch({ summary: { world: FL.mapPrint(build('moose', E)) } }, build('moose', E)) === 'same', pc.key);
check('older, broken or differently made fingerprints are unknown, never a match', [{}, { summary: {} }, null, { summary: { world: { v: 1 } } }, { summary: { world: { ...p0, v: 99 } } }].every(f => FL.mapMatch(f, w0) === 'unknown'));
check('a posted run is read the same way', FL.mapMatch({ totals: { world: p0 } }, build('moose')) === 'same');
const big = build('frequency'), t0 = performance.now(); FL.mapPrint(big); const ms = performance.now() - t0;
check('the biggest map takes well under a second', ms < 700, ms.toFixed(0) + ' ms');
(async () => {
  // through the relay's own cleaning
  const src = require('fs').readFileSync(path.join(R, 'tools/dropoff-worker.mjs'), 'utf8'), at = src.indexOf('\nfunction clean('), d = src.lastIndexOf('export', at);
  void d; const mod = await import('data:text/javascript;base64,' + Buffer.from(src + '\nexport { clean as __clean };').toString('base64'));
  const trace = await FL.pack([[0, 1], [0.01, 2]], ['t', 'x'], 100), world = { ...p0, build: '0123456789ab', map: 'abcabcabcabc', layer: { by: 'own', hash: p0.solid } };
  const c = mod.__clean('flight', { format: 'pro-whooper-flight/1', build: '0.1', id: 'x', started: '2026-12-26', map: 'moose', events: [], summary: { world }, trace });
  check('the relay keeps it as sent', !!c && JSON.stringify(c.summary.world) === JSON.stringify(world));
  console.log(`\n${ok}/${n} map fingerprint checks`);
})();
