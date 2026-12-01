// The Map Editor's trick helpers in a layout (owner, 2026-12-01): maps.js cleanHelpers and the relay's copy agree; a layout's helpers.set
// replaces a piece's tags in the map's own coordinates (so they move with the piece), helpers.add makes helpers of their own, autoOff
// turns off the Surveyor's, and helpers set on an added asset sit on it. node test/helpers.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js');
const S = globalThis.Sim;
let pass = 0, total = 0;
const check = (name, ok, extra = '') => { total++; if (ok) pass++; console.log(`${ok ? '✓' : '✗'} ${name}${extra ? ' — ' + extra : ''}`); };
const near = (a, b, e = 1e-3) => Math.abs(a - b) < e;
(async () => {
  const { cleanHelpers } = await import('../tools/dropoff-worker.mjs');
  const samples = [
    null, 'x', {}, { set: { 'A@1,2#0': { ob: { a: [0, 0, 0], b: [1, 0, 0], under: 1, over: 2, floor: 0.5 } } } },
    { set: { 'k#1': { off: 1, gp: { c: [1, 1, 1], n: [0, 0, 2], u: [3, 0, 0], hu: 0.5, hv: 0.4, round: true } } }, autoOff: ['O:Bench@1.0,2.0', 5] },
    { add: [{ k: 'ou', name: '<b>bad</b>', a: [0, 0, 0], b: [2, 0, 0], under: 2, over: 1 }, { k: 'gap', name: 'G', c: [0, 1, 0], n: [1, 0, 0], u: [0, 0, 1], hu: 99, hv: 0.001 }, { k: 'zz' }] },
    { set: { ['x'.repeat(120)]: { off: 1 } }, add: [{ k: 'ou', a: [NaN, 0, 0], b: [1, 0, 0], under: 1, over: 2 }] }
  ];
  check('the relay cleans helpers exactly as the game does', samples.every(h => JSON.stringify(cleanHelpers(h)) === JSON.stringify(S.cleanHelpers(h))));
  const c = S.cleanHelpers(samples[5]);
  check('an over/under with over below under is dropped; a gap is clamped; names lose < >', c.add.length === 1 && c.add[0].hu === 60 && c.add[0].hv === 0.03);
  check('nothing worth keeping is null', S.cleanHelpers(samples[6]) === null && S.cleanHelpers({}) === null);

  const w0 = S.MAPS.moose.build(), ps = S.mapPieces(w0), sw = ps.find(p => p.name === 'Swing Set'), ou0 = w0.objs[sw.ids[0]].obstacle;
  const auto = w0.objs.find(o => o.auto && o.obstacle), autoKey = S.autoHelperKey(auto);
  S.setMapEdits('moose', { moved: { [sw.key]: { dx: 2, dy: 0, dz: 0, ry: 90, s: 1 } }, removed: [], added: [{ asset: 'Over/Under Bar', x: 5, y: 0, z: 5, ry: 0, s: 1 }],
    helpers: { set: { [sw.key + '#0']: { ob: { a: [ou0.a.x, 0, ou0.a.z], b: [ou0.b.x, 0, ou0.b.z], under: 2, over: 2.6 } }, [sw.key + '#1']: { off: 1 }, 'add:0#0': { ob: { a: [-1, 0, 0], b: [1, 0, 0], under: 1.2, over: 1.4 } } },
      add: [{ k: 'gap', name: 'My Gap', c: [0, 1, 0], n: [1, 0, 0], u: [0, 0, 1], hu: 0.5, hv: 0.5 }, { k: 'ou', name: 'My Line', a: [0, 0, 3], b: [2, 0, 3], under: 1, over: 1.3 }], autoOff: [autoKey] } });
  const w = S.MAPS.moose.build();
  const o = w.objs.find(x => x.editKey === sw.key && x.obstacle), mid = { x: (o.obstacle.a.x + o.obstacle.b.x) / 2, z: (o.obstacle.a.z + o.obstacle.b.z) / 2 };
  check('a piece\'s changed over/under keeps its new heights after the piece is moved', o.obstacle.under === 2 && o.obstacle.over === 2.6);
  check('… and turns with it (90 deg: the line now runs along z)', near(o.obstacle.a.x, o.obstacle.b.x) && Math.abs(o.obstacle.a.z - o.obstacle.b.z) > 4, JSON.stringify(mid));
  check('a turned-off gap is gone', !w.objs.some(x => x.editKey === sw.key && x.gap));
  const bar = w.objs.find(x => x.added && x.obstacle);
  check('a helper set on an added asset sits where the asset was put', bar && near(bar.obstacle.a.x, 4) && near(bar.obstacle.b.x, 6) && near(bar.obstacle.a.z, 5) && bar.obstacle.under === 1.2);
  const mine = w.objs.filter(x => x.helperAdd);
  check('added helpers are objects of their own, never pieces', mine.length === 2 && !S.mapPieces(w).some(p => p.ids.some(id => w.objs[id].helperAdd)));
  check('the Surveyor\'s helper is turned off', !w.objs.some(x => x.auto && x.obstacle && S.autoHelperKey(x) === autoKey));
  check('the layer counts what it applied', w.edits.helpers === 3 && w.edits.lost === 0, JSON.stringify(w.edits));
  // the detector reads an added gap: fly straight through it
  const g = w.objs.find(x => x.name === 'My Gap'), det = new S.TrickDetector(w), d = Object.create(S.Drone.prototype), v3 = S.v3, dt = 0.002;
  Object.assign(d, { armed: true, crashed: false, contactThisStep: false, w: v3() });
  const face = S.qaxis(v3(0, 1, 0), Math.atan2(1, 0));
  for (let t = 0; t < 2; t += dt) { d.pos = S.add(g.gap.c, v3(-2 + t * 2, 0, 0)); d.vel = v3(2, 0, 0); d.q = face; det.update(d, dt); det.drain(); }
  const logged = det.crossLog.some(c => c.kind === 'G' && c.obj === g.id);
  check('the detector logs a pass through a gap the pilot added', logged === true, String(logged));
  S.setMapEdits('moose', null);

  // imported models (owner, 2026-12-01): cleaned the same in the game and the relay, placed as "model:<id>", solid where their boxes are
  const { cleanModels, mapHidden } = await import('../tools/dropoff-worker.mjs');
  const b64 = a => Buffer.from(a.buffer).toString('base64');
  const V = new Int16Array([-100, 0, -100, 100, 0, -100, 100, 200, 100, -100, 200, 100]), I = new Uint16Array([0, 1, 2, 0, 2, 3]);
  const models = { mtest1234: { name: 'Ramp <x>', v: b64(V), i: b64(I), col: '#AABBCC', b: [[0, 100, 0, 100, 100, 100], [1, 2, 3], [0, 0, 0, -1, 2, 2]] }, bad: { v: 'x', i: 'y' }, mzz99: { name: 'n', v: '!!', i: 'AA' } };
  check('the relay cleans imported models exactly as the game does', JSON.stringify(cleanModels(models)) === JSON.stringify(S.cleanModels(models)) && JSON.stringify(cleanModels(null)) === JSON.stringify(S.cleanModels(null)));
  const cm = S.cleanModels(models);
  check('a model keeps its geometry and good boxes; bad ids, bad data and bad boxes go; names lose < >', Object.keys(cm).join() === 'mtest1234' && cm.mtest1234.b.length === 1 && cm.mtest1234.name === 'Ramp x' && cm.mtest1234.col === '#aabbcc');
  S.setMapEdits('moose', { moved: {}, removed: [], added: [{ asset: 'model:mtest1234', x: 3, y: 0, z: 4, ry: 90, s: 2 }, { asset: 'model:nothere', x: 0, y: 0, z: 0, ry: 0, s: 1 }], models: cm });
  const wm = S.MAPS.moose.build(), mo = wm.objs.find(x => x.added && x.name === 'Ramp x');
  check('a placed model is an object with its collision boxes, moved, turned and scaled', !!mo && mo.prims.length === 1 && (() => { const q = mo.prims[0]; const c = q.c || q.center || q.pos; return c && near(c.x, 3, 0.05) && near(c.y, 2, 0.05) && near(c.z, 4, 0.05); })(), mo && JSON.stringify(mo.prims[0]).slice(0, 160));
  check('… drawn from the layer\'s model, and a model asset with no model is skipped', !!(wm.models && wm.models.mtest1234) && !wm.objs.some(x => x.added && /nothere/.test(x.name || '')) && mo.vis.some(v => v.shape === 'model' && v.mid === 'mtest1234' && v.s === 2));
  S.setMapEdits('moose', null);
  const id = '1764000000000.abcdef12.TXk.QmVu';
  check('the newest hide / show of a shared map wins', mapHidden([id + '~hide~1764000000100.json', id + '~show~1764000000200.json']).size === 0 && mapHidden([id + '~show~1764000000100.json', id + '~hide~1764000000200.json']).has(id));
  console.log(`\n${pass}/${total} helper checks`);
  process.exitCode = pass === total ? 0 : 1;
})();
