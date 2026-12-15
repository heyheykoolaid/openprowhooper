// One map of the game (see src/maps.js for the shared kit, the edit layer and the S.MAPS registry; docs/CODEMAP.md).
// Pure JS: runs in Node for tests and in the browser after maps.js (build.py inlines src/maps/*.js after it).
(function (root) {
  const S = root.Sim,
    { v3 } = S,
    { kit } = S.mapKit;
  // =============================================================== The Empty Lot (bob, 2026-12-13: "yes" to a blank base for the Map Editor)
  // A flat, open asphalt lot with nothing on it: a base to build a whole map on in the editor. A painted 10 m grid (scale while
  // building), a low curb round it, a spawn mark in the middle. Hidden from the rotation and the boards (`blank`): it is offered only
  // as a base in the editor's picker.
  function buildEmptyLot() {
    const K = kit(),
      { O, box } = K,
      zones = [],
      R = 60;
    for (let u = -R; u <= R; u += 10) {
      const w = u % 50 === 0 ? 0.09 : 0.05; // every 50 m a little wider
      zones.push({ shape: 'zone', mat: 'labMark', c: v3(u, 0.006, 0), h: v3(w, 0, R) });
      zones.push({ shape: 'zone', mat: 'labMark', c: v3(0, 0.006, u), h: v3(R, 0, w) });
    }
    const curb = O('Lot Curb', 'deco');
    for (const [c, h] of [
      [v3(0, 0.075, -R - 0.15), v3(R + 0.3, 0.075, 0.15)],
      [v3(0, 0.075, R + 0.15), v3(R + 0.3, 0.075, 0.15)],
      [v3(-R - 0.15, 0.075, 0), v3(0.15, 0.075, R)],
      [v3(R + 0.15, 0.075, 0), v3(0.15, 0.075, R)]
    ])
      box(curb, c, h, 'concrete', 0, 0, 0, { noSurvey: true });
    {
      const o = O('Start Mark', 'deco');
      box(o, v3(0, 0.008, 6), v3(0.9, 0.004, 0.9), 'labMark', 0, 0, 0, { noCollide: true });
    }
    return K.done({
      id: 'emptylot',
      title: 'Empty Lot',
      theme: 'lot',
      zones,
      spawn: { pos: v3(0, 0.03, 6), yaw: 0 },
      bounds: { x: [-R, R], z: [-R, R] }
    });
  }

  S.buildEmptyLot = buildEmptyLot;
})(typeof window !== 'undefined' ? window : globalThis);
