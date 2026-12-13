// The Map Editor's building blocks (phase 2, bob 2026-12-13): an added "block:<type>" carries its own size, tilt, material, colour,
// tag and name; maps.js cleanBlock and the relay's copy agree; each type builds what the detector should read on it; the Empty Lot
// is a blank base. node test/blocks.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers;
let pass = 0, total = 0;
const check = (name, ok, extra = '') => { total++; if (ok) pass++; console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); };
(async () => {
  const { cleanBlock, cleanLayer } = await import('../tools/dropoff-worker.mjs');
  const samples = [null, {}, { asset: 'Pole' }, { asset: 'block:nope' }, { asset: 'block:constructor' }, { asset: 'block:box' },
    { asset: 'block:box', d: [3, 1, 2], rx: 12.345, rz: -200, mat: 'brick', col: '#FFaa00', tag: 'ou', name: '  <b>Big</b> one ' },
    { asset: 'block:ramp' }, { asset: 'block:ramp', rx: 0 }, { asset: 'block:wall', tag: 'gap', mat: 'secretMat', col: 'red' },
    { asset: 'block:cyl', d: [0, 9999, 'x'] }, { asset: 'block:gate', d: [1, 2] }, { asset: 'block:ring', name: 'x'.repeat(90) },
    { asset: 'block:deck', tag: 'none' }, { asset: 'block:bar', d: [NaN, 2, 0.1] }];
  check('the relay cleans blocks exactly as the game does', samples.every(a => JSON.stringify(cleanBlock(a)) === JSON.stringify(S.cleanBlock(a))),
    samples.filter(a => JSON.stringify(cleanBlock(a)) !== JSON.stringify(S.cleanBlock(a))).map(a => JSON.stringify(a)).join(' '));
  const b = S.cleanBlock(samples[6]);
  check('a block keeps its size, tilt (clamped), material, colour, tag and a plain name', JSON.stringify(b) === JSON.stringify({ d: [3, 1, 2], rx: 12.35, rz: -89, mat: 'brick', col: '#ffaa00', tag: 'ou', name: 'bBig/b one' }), JSON.stringify(b));
  check('unknown materials, colours and tags are dropped; sizes clamped', JSON.stringify(S.cleanBlock(samples[9])) === JSON.stringify({ d: [6, 3, 0.2] }) && JSON.stringify(S.cleanBlock(samples[10]).d) === '[0.02,60,0.16]');
  check('a ramp is tilted by default, and can be laid flat', S.cleanBlock(samples[7]).rx === -20 && S.cleanBlock(samples[8]).rx === undefined);
  const L = cleanLayer({ moved: {}, removed: [], added: [{ asset: 'block:box', x: 1, y: 0, z: 2, ry: 0, s: 1, d: [3, 1, 2], tag: 'ou', mat: 'brick', col: '#112233', name: 'Hi', rx: 5, rz: 0 }, { asset: 'Pole', x: 0, y: 0, z: 0, ry: 0, s: 1 }] });
  check('the relay keeps a block in a shared layer', L && L.added.length === 2 && L.added[0].tag === 'ou' && L.added[0].d[0] === 3 && L.added[0].col === '#112233', JSON.stringify(L && L.added[0]));
  // each type on the Empty Lot
  const E = { added: [
    { asset: 'block:box', x: 0, z: -6, d: [3, 0.4, 1], tag: 'ou', y: 1.6 }, { asset: 'block:gate', x: 6, z: -6 }, { asset: 'block:cyl', x: -6, z: -6 },
    { asset: 'block:ring', x: 0, z: -14 }, { asset: 'block:deck', x: 8, z: 8 }, { asset: 'block:wall', x: -8, z: 8 }, { asset: 'block:bar', x: 0, z: 12, name: 'Lot Bar' },
    { asset: 'block:ramp', x: -14, z: 0 }, { asset: 'block:bar', x: 14, z: 0, tag: 'none' }] };
  S.setMapEdits('emptylot', E);
  const w = S.MAPS.emptylot.build(), A = w.objs.filter(o => o.added), by = n => A.filter(o => o.name === n);
  check('every block is built (none lost)', w.edits.added === 9 && w.edits.lost === 0, JSON.stringify(w.edits));
  check('a gate is an over/under with an opening to fly through', by('Gate')[0].obstacle && by('Gate opening')[0].gap && Math.abs(by('Gate opening')[0].gap.hu - 0.7) < 1e-6);
  check('a round gate has a round opening', by('Round gate opening')[0].gap.round === true);
  check('a pole is a pole, a wall a wall with its normal', by('Pole / column')[0].kind === 'pole' && by('Wall')[0].kind === 'wall' && by('Wall')[0].wallNormal);
  check('a bar tagged nothing is scenery', by('Over/under bar').every(o => !o.obstacle) && by('Over/under bar')[0].prims.every(p => p.leaf));
  check('a ramp stands on the ground and the Surveyor reads its slope', w.survey.slopes > 0 && by('Ramp')[0].prims[0].aabb.min.y > -1e-6, JSON.stringify(w.survey));
  check('a raised block tagged over/under spans its long side, from its bottom to its top', (o => o.obstacle.under > 1.59 && o.obstacle.over < 2.01 && Math.abs(o.obstacle.b.x - o.obstacle.a.x - 3) < 1e-6)(by('Block')[0]));
  let got = 0; const miss = [];
  for (const [obj, trick] of [['Lot Bar', 'Powerloop'], ['Lot Bar', 'Matty Flip'], ['Gate', 'Powerloop']]) for (const seed of [11, 23]) {
    try { const calls = MV.detect(MV.make(trick, w, seed, { object: obj }), w, 30).map(e => e.name); if (calls.includes(trick)) got++; else miss.push(`${trick}@${obj}: ${calls.join(',')}`); } catch (e) { miss.push(e.message); } }
  check("the bot's tricks on blocks are called", got >= 5, `${got}/6 ${miss.join(' · ')}`);
  // map settings
  const { cleanSettings } = await import('../tools/dropoff-worker.mjs');
  const ss = [null, {}, { spawn: { x: 3, z: 'q' } }, { spawn: { x: 3.333, z: -4, yaw: 999, y: -2 }, area: { x0: -100, x1: 200, z0: -50, z1: 50 }, look: { sun: 1.5, fill: 1, fog: 'thick' }, meta: { desc: '  <i>hi</i>\nthere ' }, folders: [{ name: 'Start', ids: ['add:0', 5, 'x'.repeat(90)], h: true }, 'bad'] },
    { area: { x0: 0, x1: 5, z0: 0, z1: 50 }, look: { sun: 1, fill: 1, fog: 'pink' }, meta: { desc: 7 }, folders: [{ ids: [] }] }];
  check('the relay cleans map settings exactly as the game does', ss.every(x => JSON.stringify(cleanSettings(x)) === JSON.stringify(S.cleanSettings(x))));
  const cs = S.cleanSettings(ss[3]);
  check('settings are clamped and cleaned', cs.spawn.yaw === 360 && cs.spawn.y === 0 && cs.spawn.x === 3.33 && cs.look.sun === 1.5 && cs.look.fill === undefined && cs.meta.desc === 'ihi/i\nthere' && cs.folders[0].ids.length === 1 && cs.folders[0].h === 1, JSON.stringify(cs));
  check('a too-small area and unknown haze are dropped', JSON.stringify(S.cleanSettings(ss[4])) === JSON.stringify({ folders: [{ name: 'Folder', ids: [] }] }), JSON.stringify(S.cleanSettings(ss[4])));
  const L2 = cleanLayer({ moved: {}, removed: [], added: [], ...ss[3] });
  check('the relay keeps them in a shared layer', L2 && L2.spawn && L2.area && L2.look && L2.meta && L2.folders);
  S.setMapEdits('emptylot', { added: [], spawn: { x: 10, z: -20, yaw: 90 }, area: { x0: -150, x1: 60, z0: -60, z1: 60 }, look: { sun: 0.5 } });
  const w2 = S.MAPS.emptylot.build();
  check('the start, the room and the light are applied', Math.abs(w2.spawn.pos.x - 10) < 1e-6 && Math.abs(w2.spawn.yaw - Math.PI / 2) < 1e-6 && w2.bounds.x[0] <= -150 && w2.mapLook.sun === 0.5 && w2.edges.x[0] <= -170, JSON.stringify(w2.bounds));
  S.setMapEdits('emptylot', null);
  const e0 = S.MAPS.emptylot.build();
  check('the Empty Lot is a hidden, blank base with nothing to trick on', S.MAPS.emptylot.hidden && S.MAPS.emptylot.blank && !e0.survey.overUnders && e0.bounds.x[1] >= 60);
  console.log(`\n${pass}/${total} block checks`);
  process.exitCode = pass === total ? 0 : 1;
})();
