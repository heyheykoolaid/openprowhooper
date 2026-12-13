// The Map Editor's shapes (bob, 2026-12-13: "a suite of primitive objects where you can drag the edges/corners to alter the shapes"):
// wedge, stairs, arch, tunnel, ball and cone blocks; the relay cleans them as the game does; their openings are clear; the handles and
// the resize math (the far side stays, grid steps, turned blocks, round shapes). node test/shapes.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers;
let pass = 0, total = 0;
const check = (name, ok, extra = '') => { total++; if (ok) pass++; console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); };
const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
(async () => {
  const { cleanBlock } = await import('../tools/dropoff-worker.mjs');
  const T = ['wedge', 'stairs', 'arch', 'tube', 'ball', 'cone'];
  const samples = T.flatMap(t => [{ asset: 'block:' + t }, { asset: 'block:' + t, d: [3, 2, 1], tag: 'ou', mat: 'wood', col: '#ABCDEF', rx: 10 }]);
  check('the relay cleans every shape exactly as the game does', samples.every(a => JSON.stringify(cleanBlock(a)) === JSON.stringify(S.cleanBlock(a))),
    samples.filter(a => JSON.stringify(cleanBlock(a)) !== JSON.stringify(S.cleanBlock(a))).map(a => JSON.stringify(a)).join(' '));
  const E = { added: T.map((t, i) => ({ asset: 'block:' + t, x: -20 + i * 8, z: 0, ry: 0, s: 1 })) };
  E.added.push({ asset: 'block:arch', x: 0, z: 14, ry: 30, s: 1.5, d: [4, 1.2, 0.3] }); // a low arch (an elliptical top), turned and scaled
  S.setMapEdits('emptylot', E);
  const w = S.MAPS.emptylot.build(), A = w.objs.filter(o => o.added), by = n => A.filter(o => o.name === n);
  check('every shape is built (none lost)', w.edits.added === 7 && w.edits.lost === 0, JSON.stringify(w.edits));
  check('every shape is solid and drawn', T.every(t => { const o = A.find(x => x.block === t); return o && o.prims.length && o.vis.length; }));
  check('every shape stands on the ground', A.filter(o => o.prims.length).every(o => Math.min(...o.prims.map(p => p.aabb.min.y)) > -0.1));
  const wd = A.find(o => o.block === 'wedge'), wb = wd.prims.reduce((b, p) => [Math.min(b[0], p.aabb.min.z), Math.max(b[1], p.aabb.max.z), Math.max(b[2], p.aabb.max.y)], [9, -9, 0]);
  check('a wedge is solid up its slope and no bigger than drawn', near(wb[2], 1, 1e-3) && wb[0] > -12.6 - 1.51 && wb[1] < 1.6 && wd.vis[0].shape === 'wedge', JSON.stringify(wb));
  const st = A.find(o => o.block === 'stairs');
  check('stairs climb in steps to their height', st.prims.length >= 6 && near(Math.max(...st.prims.map(p => p.aabb.max.y)), 1.2, 1e-3));
  const clear = (g, prims) => { let bad = 0, n = 0; const v = { x: g.n.y * g.u.z - g.n.z * g.u.y, y: g.n.z * g.u.x - g.n.x * g.u.z, z: g.n.x * g.u.y - g.n.y * g.u.x };
    for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { n++; const p = { x: g.c.x + g.u.x * g.hu * i / 4 + v.x * g.hv * j / 4, y: g.c.y + g.u.y * g.hu * i / 4 + v.y * g.hv * j / 4, z: g.c.z + g.u.z * g.hu * i / 4 + v.z * g.hv * j / 4 };
      if (prims.some(q => S.primDist(q, p) < 0.04)) bad++; } return bad / n; };
  const gaps = A.filter(o => o.gap), all = w.prims;
  check('arch and tunnel openings are gaps, open to fly through', gaps.length === 3 && gaps.every(o => clear(o.gap, all) === 0), gaps.map(o => o.name + ' ' + clear(o.gap, all).toFixed(2)).join(', '));
  check('arch and tunnel are over/unders across their tops', ['Arch', 'Tunnel'].every(n => by(n).every(o => o.obstacle && o.obstacle.over > o.obstacle.under)));
  check('a ball and a cone are round and stay round', (b => b.prims[0].type === 'sphere' && near(b.prims[0].r, 0.6))(A.find(o => o.block === 'ball')) && A.find(o => o.block === 'cone').prims.every(p => p.leaf));
  let got = 0; const miss = [];
  for (const [obj, trick] of [['Tunnel', 'Powerloop'], ['Arch', 'Powerloop']]) for (const seed of [11, 23]) {
    try { const calls = MV.detect(MV.make(trick, w, seed, { object: obj }), w, 30).map(e => e.name); if (calls.includes(trick)) got++; else miss.push(`${trick}@${obj}: ${calls.join(',')}`); } catch (e) { miss.push(e.message); } }
  check("the bot's Powerloops on the arch and the tunnel are called", got >= 3, `${got}/4 ${miss.join(' · ')}`);
  S.setMapEdits('emptylot', null);
  // handles and resizing
  const a = { asset: 'block:box', x: 10, y: 0, z: 5, ry: 0, s: 1, d: [2, 1, 2] }, hs = S.blockHandles(a), H = id => hs.find(h => h.id === id);
  check('a block has handles on four sides, its top and four corners', hs.length === 9 && JSON.stringify(H('x+').p) === '[11,0.5,5]' && JSON.stringify(H('y+').p) === '[10,1,5]' && JSON.stringify(H('c--').p) === '[9,1,4]');
  const r1 = S.blockResize(a, H('x+'), [12, 0.5, 5]);
  check('dragging a side grows it that way; the far side stays', JSON.stringify(r1.d) === '[3,1,2]' && near(r1.x - r1.d[0] / 2, 9) && r1.z === 5, JSON.stringify(r1));
  const r2 = S.blockResize(a, H('x-'), [8.4, 0.5, 5], 0.25);
  check('the size snaps to the grid step', JSON.stringify(r2.d) === '[2.5,1,2]' && near(r2.x + r2.d[0] / 2, 11), JSON.stringify(r2));
  const r3 = S.blockResize(a, H('y+'), [10, 3, 5]);
  check('the top handle changes only the height', JSON.stringify(r3.d) === '[2,3,2]' && r3.x === 10 && r3.z === 5);
  const r4 = S.blockResize(a, H('c++'), [12, 1, 7]);
  check('a corner changes two sizes at once', JSON.stringify(r4.d) === '[3,1,3]' && near(r4.x, 10.5) && near(r4.z, 5.5));
  const t = { ...a, ry: 90 }, ht = S.blockHandles(t).find(h => h.id === 'x+'), r5 = S.blockResize(t, ht, [10, 0.5, 2]);
  check('a turned block resizes along its own sides', JSON.stringify(ht.p) === '[10,0.5,4]' && JSON.stringify(r5.d) === '[4,1,2]' && near(r5.z, 4) && near(r5.x, 10), JSON.stringify(r5));
  const sc = { ...a, s: 2 }, r6 = S.blockResize(sc, S.blockHandles(sc).find(h => h.id === 'x+'), [14, 1, 5]);
  check('a scaled block grows by the drag in metres', JSON.stringify(r6.d) === '[3,1,2]' && near(r6.x, 11));
  const b = { asset: 'block:ball', x: 0, y: 0, z: 0, ry: 0, s: 1 }, r7 = S.blockResize(b, S.blockHandles(b)[1], [1.6, 0.6, 0]);
  check('a ball stays round and stays on the ground', JSON.stringify(r7.d) === '[2.2,2.2,2.2]' && near(r7.x, 0.5) && (r7.y || 0) === 0);
  const g = { asset: 'block:gate', x: 0, y: 0, z: 0, ry: 0, s: 1 }, hg = S.blockHandles(g).find(h => h.id === 'x+'), r8 = S.blockResize(g, hg, [hg.p[0] + 0.5, 1, 0]);
  check("a gate's handle sits on its post and widens the opening", near(hg.p[0], 0.7 + 0.18) && near(r8.d[0], 1.9), JSON.stringify(r8.d));
  const r9 = S.blockResize(a, H('x+'), [5, 0.5, 5]);
  check('a block never shrinks below 5 cm', r9.d[0] === 0.05);
  console.log(`\n${pass}/${total} shape checks`);
  process.exitCode = pass === total ? 0 : 1;
})();
