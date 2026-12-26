// Tricks read from the site's own words at the pass back under (bob, 2026-12-23, "a second look at the Tricktionary"; `siteTick` in
// src/sim.js). Synthetic: the attitude log (attLog: t, up, all rotation, roll, pitch, yaw, about the line of sight, roll + yaw travel),
// the rotations and the passes are given to the readers. node test/sitemoves.js
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
let pass = 0,
  fail = 0;
const ok = (n, c) => {
  if (c) pass++;
  else {
    fail++;
    console.log('FAIL', n);
  }
};
const W = S.buildPlayground(),
  obj = W.objs.find(o => o.name === 'Swing Set');
const ramp = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
// segs: [axis 'P' | 'R' | 'Y', signed deg, from, to]; ups: [[t, up.y]…] joined by straight lines
function det(segs, ups, X, taps = []) {
  const d = new S.TrickDetector(W);
  d.watcher = null;
  d.attLog = [];
  const sum = (ax, t) => segs.reduce((a, s) => a + (s[0] === ax ? s[1] * ramp(t, s[2], s[3]) : 0), 0),
    trav = t => segs.reduce((a, s) => a + (s[0] !== 'P' ? Math.abs(s[1]) * ramp(t, s[2], s[3]) : 0), 0);
  const up = t => {
    let i = 0;
    while (i < ups.length - 2 && t > ups[i + 1][0]) i++;
    return ups[i][1] + (ups[i + 1][1] - ups[i][1]) * ramp(t, ups[i][0], ups[i + 1][0]);
  };
  for (let i = 0; i <= 700; i++) {
    const t = i * 0.01;
    d.attLog.push([t, up(t), 0, sum('R', t), sum('P', t), sum('Y', t), sum('R', t), trav(t)]);
  }
  d.toks = segs.map(s => ({ ax: s[0], dir: Math.sign(s[1]), raw: Math.abs(s[1]), t0: s[2], t1: s[3], inv: 0, n: 100, usedUntil: -9 }));
  d.crossLog = X.map(([kind, t, dir, fwdDot, upY]) => ({ kind, obj: obj.id, name: obj.name, t, dir, fwdDot, latDot: 0.1, upY, upMin: upY }));
  d.taps = taps;
  return d;
}
const read = (...a) => {
  const d = det(...a),
    i = d.crossLog.length - 1,
    u = d.crossLog[i],
    r = u.fwdDot < 0 ? d.siteBack(u, i) : d.siteOn(u, i);
  return r ? r.name : null;
};
// under at 1.0, half a loop up, over it upside down at 1.7
const LOOP = ['P', 190, 0.95, 1.7];
const IN = ['U', 1.0, 1, 0.95, 0.9],
  TOP = ['O', 1.7, -1, -0.9, -0.8];
const immelUp = [
  [0, 0.95],
  [1, 0.9],
  [1.7, -0.95],
  [1.85, -0.9],
  [2.3, 0.9],
  [2.5, 0.9],
  [2.9, -0.8],
  [3.4, 0.8],
  [7, 0.9]
];
const ROLL = ['R', 180, 1.85, 2.3],
  BACK = ['U', 3.5, 1, -0.9, 0.85];
ok('half a Powerloop, a half roll, a Matty, back under backward: Immelmatt', read([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]) === 'Immelmatt');
const flat = immelUp.filter(u => u[0] !== 2.9);
ok('the same with no pitch forward, upright all the way down: Immelloop', read([LOOP, ROLL, ['P', -25, 2.45, 3.4]], flat, [IN, TOP, BACK]) === 'Immelloop');
ok('no half roll at the top: neither', !/Immel/.test(read([LOOP, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK])));
ok('a whole roll at the top: neither', !/Immel/.test(read([LOOP, ['R', 360, 1.85, 2.4], ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK])));
ok('never over the object: not an Immelmatt', read([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, BACK]) !== 'Immelmatt');
ok('it went in backward: not an Immelmatt', read([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [['U', 1.0, 1, -0.95, 0.9], TOP, BACK]) !== 'Immelmatt');
// upright over the top, then the half roll ONTO its back and the forward pitch: a Half Matty or a Half Mavvy (GPT's lead, 2026-12-23)
const ontoUp = [
  [0, 0.95],
  [1, 0.9],
  [1.85, 0.8],
  [2.3, -0.95],
  [2.5, -0.9],
  [3.4, 0.8],
  [7, 0.9]
];
ok('the half roll goes onto its back instead: not an Immelmatt', !/Immel/.test(read([LOOP, ROLL, ['P', -190, 2.45, 3.4]], ontoUp, [IN, TOP, BACK])));
// Half Mavvy (bob's ten of twelve blind clips, 2026-12-24): up and back over it upright, flying backward, half a roll onto its back, half a flip forward
const mavvy = (segs, ups, X, v = -6) => {
  const d = det(segs, ups, X),
    i = X.length - 1;
  d.fb = Array.from({ length: 701 }, (_, j) => ({ t: j * 0.01, f: { x: 0, y: 0, z: -1 }, up: { x: 0, y: 1, z: 0 }, p: { x: 0, y: 2, z: 0 }, v: { x: 0, y: 0, z: -v } }));
  const r = d.siteBack(d.crossLog[i], i);
  return r ? r.name : null;
};
const MUP = ['P', 90, 0.95, 1.4],
  MLEVEL = ['P', -110, 1.4, 1.8],
  MOVER = ['O', 1.7, -1, -0.95, 0.8],
  MHALF = ['P', -180, 2.45, 3.4],
  MV = [MUP, MLEVEL, ROLL, MHALF];
ok('a Maverick up and over, half a roll, half a Matty: Half Mavvy', mavvy(MV, ontoUp, [IN, MOVER, BACK]) === 'Half Mavvy');
ok('flying forward as it rolls: not a Half Mavvy', mavvy(MV, ontoUp, [IN, MOVER, BACK], 5) !== 'Half Mavvy');
ok('a whole roll: not a Half Mavvy', mavvy([MUP, MLEVEL, ['R', 360, 1.85, 2.4], MHALF], ontoUp, [IN, MOVER, BACK]) !== 'Half Mavvy');
ok('never over the object: not a Half Mavvy', mavvy(MV, ontoUp, [IN, BACK]) !== 'Half Mavvy');
ok('half a loop first (an Immelmatt): not a Half Mavvy', mavvy([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]) === 'Immelmatt');
ok('no pitch forward after the roll: not a Half Mavvy', mavvy([MUP, MLEVEL, ROLL], ontoUp, [IN, MOVER, BACK]) !== 'Half Mavvy');
// Barani by what the camera sees (bob, 2026-12-24, "the mixed axis baranis"): half a loop up over it, half a turn about the CAMERA's up axis
// while on its back, a Matty's forward pitch back under. The higher the camera, the more of that turn is flown on roll
const bvUp = [
    [0, 0.95],
    [1, 0.9],
    [1.55, 0.1],
    [1.65, -0.5],
    [1.9, -0.95],
    [2.1, -0.4],
    [2.2, 0.3],
    [2.8, 0.9],
    [7, 0.9]
  ],
  bvX = [IN, ['O', 1.75, -1, 0.6, -0.9], ['U', 2.9, 1, -0.9, 0.9]],
  // tilt, deg in the picture, noses going onto its back and coming off it, deg of forward pitch out, the passes
  barani = ({ tilt = 25, turn = 180, side = 0, nose = [0.95, 0.75], out = 150, X = bvX, segs = null } = {}) => {
    const c = Math.cos((tilt * Math.PI) / 180),
      s = Math.sin((tilt * Math.PI) / 180);
    const d = det(
      segs || [
        ['P', 180, 1.0, 1.6],
        ['Y', turn * c - side * s, 1.6, 2.15],
        ['R', turn * s + side * c, 1.6, 2.15],
        ['P', -out, 2.2, 2.85]
      ],
      bvUp,
      X
    );
    for (const r of d.attLog) r[6] = r[3] * c - r[5] * s; // the turn about the line of sight
    d.camTilt = tilt;
    const ny = t => (t < 1.9 ? nose[0] : nose[1]);
    d.fb = d.attLog.map(r => ({
      t: r[0],
      f: { x: 0, y: ny(r[0]), z: -0.3 },
      up: { x: 0, y: r[1], z: 0 },
      p: { x: 0, y: 2, z: 0 },
      v: { x: 0, y: 0, z: 0 }
    }));
    const u = d.crossLog.length - 1,
      r = d.siteBack(d.crossLog[u], u);
    return { d, name: r ? r.name : null };
  };
for (const tilt of [0, 15, 25, 35, 50]) {
  ok(`half a turn in the picture, camera ${tilt} deg: Barani`, barani({ tilt }).name === 'Barani');
  ok(`the same the other way round, camera ${tilt} deg: Barani`, barani({ tilt, turn: -180 }).name === 'Barani');
  ok(`half a roll in the picture, camera ${tilt} deg: not a Barani`, barani({ tilt, turn: 0, side: 180 }).name !== 'Barani');
}
ok(
  'a flat yaw of the body, camera 35 deg: Barani too',
  barani({
    tilt: 35,
    segs: [
      ['P', 180, 1, 1.6],
      ['Y', 180, 1.6, 2.15],
      ['P', -150, 2.2, 2.85]
    ]
  }).name === 'Barani'
);
ok('it may start in front of the object, with no pass under first', barani({ tilt: 50, X: bvX.slice(1) }).name === 'Barani');
ok('never over the object: not a Barani', barani({ X: [bvX[0], bvX[2]] }).name !== 'Barani');
ok('out over a dropped nose (a Mavani): not a Barani', barani({ nose: [-0.8, 0.75] }).name !== 'Barani');
ok('nose down as it comes off its back: not a Barani', barani({ nose: [0.95, -0.6] }).name !== 'Barani');
ok('a whole spin on its back: not a Barani', barani({ turn: 360 }).name !== 'Barani');
ok('a front flip on the way out (a Flipani): not a Barani', barani({ out: 370 }).name !== 'Barani');
ok(
  'up like a Maverick (under forward, over backward): not a Barani',
  barani({ X: [IN, ['O', 1.75, -1, -0.8, -0.9], bvX[2]] }).name !== 'Barani'
);
ok('out flying forward: not a Barani', (d => ((d.crossLog[2].fwdDot = 0.9), d.siteOn(d.crossLog[2], 2)?.name))(barani().d) !== 'Barani');
{
  const { d } = barani({ tilt: 50 });
  d.toks.unshift({ ax: 'R', dir: -1, raw: 216, t0: 0.1, t1: 0.5, inv: 0, n: 100, usedUntil: -9 });
  d.siteTick({}, 2.92, 2);
  d.siteTick({}, 3.1, 3);
  const got = d.drain().filter(e => e.name === 'Barani');
  ok(
    'said once as a finished trick, with what was left from before it used up',
    got.length === 1 && !got[0].draft && d.toks.every(k => k.usedUntil > 0)
  );
  const h = barani({ tilt: 50 }).d;
  h.contacts = [{ t: 2.3, impact: 1.8 }];
  h.siteTick({}, 2.92, 2);
  h.siteTick({}, 3.1, 3);
  ok('a knock on the way: a bumped Barani', h.drain().find(e => e.name === 'Barani')?.exec === 'BUMP');
}
// Power Switch Tap: up the first half of the loop, the bottom taps the object, the pitch goes back
const tapUp = [
    [0, 0.95],
    [1, 0.9],
    [1.9, -0.9],
    [2.9, 0.85],
    [7, 0.9]
  ],
  tap = [{ t: 1.9, face: 'bottom' }],
  sw = [LOOP, ['P', -200, 2.0, 2.9]],
  swX = [IN, TOP, ['U', 3.0, 1, -0.9, 0.85]];
ok('half a loop, a bottom tap, the pitch back, under backward: Power Switch Tap', read(sw, tapUp, swX, tap) === 'Power Switch Tap');
ok('the same without the tap: not a Power Switch Tap', read(sw, tapUp, swX) !== 'Power Switch Tap');
// Stall 360 Rewind (the site's clip): under, up, a 360 roll at the stall, straight back
const stUp = [
    [0, 0.95],
    [1.5, 0.9],
    [1.9, -0.95],
    [2.3, 0.9],
    [7, 0.9]
  ],
  stX = [IN, ['U', 3.4, -1, -0.9, 0.9]];
ok('under, a 360 roll at the stall, back under backward: Stall 360 Rewind', read([['R', 360, 1.5, 2.3]], stUp, stX) === 'Stall 360 Rewind');
ok('with a flip beside the roll: not a Stall 360 Rewind', read([['R', 360, 1.5, 2.3], ['P', 200, 1.5, 2.3]], stUp, stX) !== 'Stall 360 Rewind');
ok('five seconds later: not a Stall 360 Rewind', read([['R', 360, 1.5, 2.3]], stUp, [IN, ['U', 5.6, -1, -0.9, 0.9]]) !== 'Stall 360 Rewind');
ok('half a roll only: not a Stall 360 Rewind', read([['R', 180, 1.5, 2.3]], stUp, stX) !== 'Stall 360 Rewind');
// 540 Half Matty: one and a half rolls onto its back, a Matty's second half
const hmUp = [
    [0, 0.95],
    [1.5, 0.9],
    [2.3, -0.9],
    [3.0, 0.8],
    [7, 0.9]
  ],
  hmX = [['U', 3.1, -1, -0.9, 0.8]];
ok('540 of roll onto its back, a forward half flip, under backward: 540 Half Matty', read([['R', 540, 1.5, 2.3], ['P', -170, 2.35, 3.0]], hmUp, hmX) === '540 Half Matty');
ok('only half a roll: not a 540 Half Matty', read([['R', 180, 1.9, 2.3], ['P', -170, 2.35, 3.0]], hmUp, hmX) !== '540 Half Matty');
ok('a 540 roll, then pitched back instead of forward: not a 540 Half Matty', read([['R', 540, 1.5, 2.3], ['P', 170, 2.35, 3.0]], hmUp, hmX) !== '540 Half Matty');
// Rollback flown as a roll, out of another trick (bob, 2026-12-26: "a rollback is done flying past an object, doing the spin and then coming
// back … a 540 half matty in initiated before"; past it nose or tail first): swinging back under it, THEN the same roll and back under
const rbRead = (segs, X, more = {}) => {
    const d = det(segs, hmUp, X);
    Object.assign(d, more);
    d.siteTick({}, 3.12, X.length - 1);
    d.siteTick({}, 3.3, X.length);
    return d.drain().map(e => e.name).join();
  },
  SPIN = [['R', 540, 1.5, 2.3], ['P', -170, 2.35, 3.0]],
  BACK1 = ['U', 1.0, 1, -0.95, 0.95],
  BACK2 = ['U', 3.1, -1, -0.9, 0.8];
ok('swung back under it, then the 540 and back under: Rollback', rbRead(SPIN, [BACK1, BACK2]) === 'Rollback');
ok('the 540 begun before the first pass, or no first pass: still a 540 Half Matty', rbRead(SPIN, [['U', 1.9, 1, -0.95, 0.95], BACK2]) === '540 Half Matty' && rbRead(SPIN, [BACK2]) === '540 Half Matty');
// bob, 2026-12-26 (a swing set clip he turned down): the spin begun once it is already flying back at the object comes before that object
const wayBack = v => ({ fbIn: a => [{ v: { x: 0, y: 0, z: a < 1.2 ? -8 : v }, p: { x: 0, y: 1, z: 0 } }] });
ok('the 540 begun on the way back to the object: a 540 Half Matty', rbRead(SPIN, [BACK1, BACK2], wayBack(3)) === '540 Half Matty');
ok('begun still flying away, or hanging at the turn: Rollback', rbRead(SPIN, [BACK1, BACK2], wayBack(-4)) === 'Rollback' && rbRead(SPIN, [BACK1, BACK2], wayBack(0.8)) === 'Rollback');
ok('over it in between: not a Rollback', rbRead(SPIN, [BACK1, ['O', 2.2, -1, -0.9, -0.8], BACK2]) !== 'Rollback');
ok('half a roll after the pass (a Half Matty), or pitched back instead of forward: not a Rollback', rbRead([['R', 180, 1.9, 2.3], SPIN[1]], [BACK1, BACK2]) !== 'Rollback' && rbRead([SPIN[0], ['P', 170, 2.35, 3.0]], [BACK1, BACK2]) !== 'Rollback');
ok('the Half Matty it came out of does not blur it', rbRead([['R', 200, 0.2, 0.6], ['P', -170, 0.6, 1.0], ...SPIN], [BACK1, BACK2]) === 'Rollback');
ok('the trick before it, said late, does not hold it back', rbRead(SPIN, [BACK1, BACK2], { callLog: [{ name: 'Half Matty', t0: 0.2, t1: 2.0 }] }) === 'Rollback');
ok('a trick already called in the spin itself keeps it', rbRead(SPIN, [BACK1, BACK2], { callLog: [{ name: 'Barani', t0: 1.4, t1: 3.0 }] }) !== 'Rollback');
ok('half a lap round a bridge mast going by is no pole trick; a whole lap is', rbRead(SPIN, [BACK1, BACK2], { live: { laps: 0.5 } }) === 'Rollback' && rbRead(SPIN, [BACK1, BACK2], { live: { laps: 1 } }) !== 'Rollback');
// Power Flip and Reversed Power Flip: round the object like a Powerloop with one turn more, or one turn the other way, at the top
const pfUp = [
    [0, 0.95],
    [1, 0.9],
    [2, -0.9],
    [3, 0.9],
    [7, 0.9]
  ],
  pfX = [IN, TOP, ['U', 3.6, 1, 0.9, 0.9]];
ok('two turns of pitch round one object: Power Flip', read([['P', 720, 0.95, 3.5]], pfUp, pfX) === 'Power Flip');
ok('one turn: a Powerloop, not a Power Flip', read([['P', 360, 0.95, 3.5]], pfUp, pfX) === null);
ok('half up, a whole turn forward, half down: Reversed Power Flip', read([['P', 180, 0.95, 1.6], ['P', -430, 1.7, 2.6], ['P', 180, 2.7, 3.5]], pfUp, pfX) === 'Reversed Power Flip');
ok('a roll beside it (a Power Roll): not a Power Flip', read([['P', 720, 0.95, 3.5], ['R', 360, 1.7, 2.4]], pfUp, pfX) === null);
// whichever way it was read, it is said once and uses its pieces up
{
  const d = det([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]);
  d.siteTick({}, 3.5, 2);
  d.siteTick({}, 3.65, 3);
  d.siteTick({}, 3.8, 3);
  const got = d.drain().filter(e => e.name === 'Immelmatt');
  ok('said once, on the object, its rotations used up', got.length === 1 && got[0].obstacle === 'Swing Set' && d.toks.every(k => k.usedUntil > 0));
  const e = det([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]);
  e.callLog = [{ name: 'Matty Flip', t0: 2.4, t1: 3.4 }];
  e.siteTick({}, 3.5, 2);
  e.siteTick({}, 3.65, 3);
  ok('a call already made of that stretch stands', !e.drain().some(x => x.name === 'Immelmatt'));
  const g = det([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]);
  g.callLog = [{ name: 'Split S', t0: 1.0, t1: 2.4 }];
  g.siteTick({}, 3.5, 2);
  ok('and then the pieces of it are not held back either', !g.siteHold && !g.siteMute);
  const h = det([LOOP, ROLL, ['P', -300, 2.45, 3.4]], immelUp, [IN, TOP, BACK]);
  h.pend = [{ name: 'Half Mavvy', t0: 1.8, tDone: 3.4, toks: [] }];
  h.siteTick({}, 3.5, 2);
  h.siteTick({}, 3.65, 3);
  ok('a more exact reading by the table (Half Mavvy) keeps the move', !h.drain().some(x => x.name === 'Immelmatt') && h.pend.length === 1);
}
console.log(`${pass}/${pass + fail} site move checks`);
process.exit(fail ? 1 : 0);
