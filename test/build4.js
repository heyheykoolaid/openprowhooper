// The Map Editor's building tools (phase 4, bob 2026-12-13): face and edge snapping (S.snapBox) and My assets (S.assetPack /
// S.assetPlace, placed through the layer as ordinary added pieces). node test/build4.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js');
const S = globalThis.Sim;
let pass = 0, total = 0;
const check = (name, ok, extra = '') => { total++; if (ok) pass++; console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const wall = { b: [2, 0, 0, 3, 2, 1], name: 'Wall' };
// side by side: a box 6 cm short of the wall's west face is pulled against it, and its north edge lines up with the wall's
let r = S.snapBox([0.94, 0, 0.05, 1.94, 1, 1.05], [wall], 0.2, [0, 2, 1]);
check('a face is pulled against the face beside it', near(r.d[0], 0.06) && r.hit[0] === 'Wall', JSON.stringify(r));
check('and its edge lines up flush with the neighbour', near(r.d[2], -0.05) && near(r.box[2], 0), JSON.stringify(r.box));
// too far: nothing
r = S.snapBox([0.5, 0, 0, 1.5, 1, 1], [wall], 0.2);
check('nothing happens past the threshold', r.d.every(v => v === 0) && r.hit.every(h => h == null));
// stacking: a box 0.1 m above the wall's top settles onto it
r = S.snapBox([2, 2.1, 0, 3, 2.6, 1], [wall], 0.2, [1]);
check('a box set down on top of another', near(r.d[1], -0.1) && near(r.box[1], 2));
// only neighbours near on the other axes count: a box far to the south is not pulled to the wall's x
r = S.snapBox([0.94, 0, 9, 1.94, 1, 10], [wall], 0.2, [0]);
check('a box well away on another axis is not pulled', r.d[0] === 0);
// the nearest of several wins
r = S.snapBox([0, 0, 0, 1, 1, 1], [{ b: [1.15, 0, 0, 2, 1, 1], name: 'A' }, { b: [1.05, 0, 0.2, 2, 1, 1.2], name: 'B' }], 0.2, [0]);
check('the nearest face wins', r.hit[0] === 'B' && near(r.d[0], 0.05));
// My assets: packed about a pivot, placed and turned elsewhere
const items = [{ asset: 'block:wall', x: 10, y: 0, z: 5, ry: 0, s: 1, d: [4, 3, 0.2] }, { asset: 'block:bar', x: 12, y: 2, z: 5, ry: 90, s: 1 }];
const pk = S.assetPack(items, { x: 11, y: 0, z: 5 });
check('packing keeps positions relative to the pivot', pk[0].x === -1 && pk[1].x === 1 && pk[1].y === 2 && pk[0].d[0] === 4);
const pl = S.assetPlace(pk, 0, 0, 0, 0);
check('placing with no turn gives the same shape back', pl[0].x === -1 && pl[0].z === 0 && pl[1].x === 1 && pl[1].ry === 90);
const t = S.assetPlace(pk, 20, 0, 20, 90);
check('a quarter turn turns the set about its pivot (the layer turns pieces the same way)', t[0].x === 20 && t[0].z === 21 && t[1].x === 20 && t[1].z === 19 && t[1].ry === 180 && t[0].ry === 90, JSON.stringify(t));
// placed through the layer, the set builds on the Empty Lot as the same blocks
S.setMapEdits('emptylot', { added: S.assetPlace(pk, 5, 0, -5, 90), groups: [['add:0', 'add:1']] });
const w = S.MAPS.emptylot.build();
check('a placed asset builds as ordinary pieces (nothing lost)', w.edits.added === 2 && w.edits.lost === 0, JSON.stringify(w.edits));
S.setMapEdits('emptylot', null);
console.log(`${pass}/${total} building checks`);
process.exit(pass === total ? 0 : 1);
