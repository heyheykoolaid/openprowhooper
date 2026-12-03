// ============================================================ RaceGOW 2 in the game (owner, 2026-12-03: "complete 1 through 10"; the design:
// https://claude.ai/artifact/97gNoV7SkPfd6Lnsn5CCmR). Guidance is a layer over the race: gates alone judge a lap.
//   the racing line while racing (ribbon ahead, floor shadow, approach brackets, breadcrumbs, the rim cue for an off-screen gate),
//   guidance modes and their fades, adaptive guidance per sector, missed gates = an invalid lap, gate snapshots and rewind
//   (Backspace), sector practice (P), the line drill (L), the line ghost, the lap review (lap path coloured by time against the
//   reference, delta strip, gate table, heat map, consistency), and the race editor's Line tools and Make raceable.
// The pure parts are in src/racegow.js (RaceGOW 2 block). Loaded after raceedit.js and rggrid.js: it wraps their functions.

const RG2 = {
  line: null, // the line flown (cleaned): the track's, else generated, else the logical path
  Ls: null, // its samples every 10 cm
  prog: -1, // the nearest sample to the quad (progress along the lap)
  g: new THREE.Group(), // everything drawn while racing
  ribbon: null,
  floor: null,
  brackets: null,
  crumbs: null,
  eaten: null,
  onLine: 0, // smoothed: 1 while inside the corridor
  level: 1, // the guidance level drawn now (0 off .. 1 beginner)
  snaps: [], // gate snapshots (drone + judge) for rewind
  rewound: false,
  practice: null, // sector practice { s, snap, t0 }
  drill: false, // drive the line
  lapStat: null, // this lap: per sector { bad, in, n }
  cleanLaps: 0,
  modeStep: 0, // lap fade: steps down from the chosen mode
  skill: null // adaptive record (store 'rg.skill.<hash>')
};
scene.add(RG2.g);
const RG2_MODES = ['track', 'beginner', 'normal', 'minimal', 'off'];
if (race.opts.guide === undefined) race.opts.guide = 'off';
if (race.opts.adaptive === undefined) race.opts.adaptive = true;
if (race.opts.ghostLine === undefined) race.opts.ghostLine = false;
// what is drawn over the race (owner, 2026-12-03: "controls on these overlays … it's really hard to see anything"): the on-screen
// Overlays panel (O). Calm by default: the line ahead, brackets at the next gate, the next two gates; no floor band, no breadcrumbs.
// The owner's own setup became everyone's default (2026-12-03, "make this the default settings"): guidance off, nothing drawn but the
// next gate, no ghosts, adaptive on. Every pilot is moved to it once (`store 'rg.ovDef2'`); Defaults in the panel goes back to it.
const RG2_OV_DEF = { line: false, floor: false, brackets: false, crumbs: false, gates: 'marker', glow: true, dim: 0.9 },
  RG2_OPT_DEF = { guide: 'off', adaptive: true, ghostLine: false, ghostPB: false, ghostPrev: false };
race.opts.ov = Object.assign({}, RG2_OV_DEF, race.opts.ov || {});
if (!store.get('rg.ovDef2', false)) {
  Object.assign(race.opts, RG2_OPT_DEF, { ov: Object.assign({}, RG2_OV_DEF) });
  rgSaveOpts();
  store.set('rg.ovDef2', true);
}
// 2026-12-03 (after Velocidrone): the next gate is a small marker in its opening, and the PVC glows; pilots on "Next" move to it once
if (!store.get('rg.ovMarker', false)) {
  if (race.opts.ov.gates === 'next') race.opts.ov.gates = 'marker';
  race.opts.ov.glow = true;
  rgSaveOpts();
  store.set('rg.ovMarker', true);
}
const rg2Ov = () => race.opts.ov;
const rg2Hash = s => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h.toString(36);
};
const rg2LineKey = (t, l) => RG.trackHash(t) + '.' + rg2Hash(JSON.stringify(l ? l.pts : ''));

// ------------------------------------------------------------------ the line for a track (cached when generated)
function rg2LineOf(track, B) {
  const own = RG.cleanLine(track.line);
  if (own) return own;
  const key = 'rg.gen.' + RG.trackHash(track),
    c = RG.cleanLine(store.get(key, null));
  if (c) return c;
  let g = null;
  try {
    g = RG.genLine(B, { extraPrims: track.venue.kind === 'map' ? world.prims : null });
  } catch (err) {
    g = null;
  }
  if (g) {
    delete g.relax;
    delete g.unchecked;
    // keep the last 8 generated lines
    const idx = store.get('rg.genIdx', []).filter(k => k !== key);
    idx.push(key);
    while (idx.length > 8) store.del ? store.del(idx.shift()) : store.set(idx.shift(), null);
    store.set('rg.genIdx', idx);
    store.set(key, g);
    return g;
  }
  return RG.logicalLine(B);
}

// ------------------------------------------------------------------ guidance level
function rg2ModeLevel() {
  const o = race.opts.guide,
    t = race.track && race.track.guide ? race.track.guide.strength : 'normal',
    m = o === 'track' || !o ? t : o,
    order = ['beginner', 'normal', 'minimal', 'off'],
    i = Math.min(order.length - 1, order.indexOf(m) + (race.opts.guide === 'track' ? RG2.modeStep : 0));
  return RG.MODE_LEVEL[order[Math.max(0, i)]] ?? 0.6;
}
function rg2Sector() {
  const R = race.R;
  if (!R || !R.on) return 0;
  const want = R.next === 0 ? R.n : R.next;
  const i = R.sectors.findIndex(e => e >= want);
  return i < 0 ? R.sectors.length - 1 : i;
}
function rg2Level() {
  if (RG2.drill) return 1;
  const m = rg2ModeLevel();
  if (!race.opts.adaptive || !RG2.skill || !m) return m;
  const r = RG2.skill.s && RG2.skill.s[rg2Sector()];
  return r ? Math.min(m, r.lvl) : m;
}

// ------------------------------------------------------------------ building the drawings at the start of a race
function rg2Build() {
  rgClear(RG2.g);
  const L = RG2.Ls;
  if (!L) return;
  const N = 220;
  // the ribbon: a strip rebuilt each frame for the stretch ahead (additive: colour is brightness)
  const mk = n => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 2 * 3), 3));
    const ix = [];
    for (let i = 0; i + 1 < n; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);
    g.setIndex(ix);
    g.setDrawRange(0, 0);
    return g;
  };
  const mat = () =>
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  RG2.ribbon = new THREE.Mesh(mk(N), mat());
  RG2.ribbon.frustumCulled = false;
  RG2.ribbon.renderOrder = 5;
  RG2.floor = new THREE.Mesh(mk(N), mat());
  RG2.floor.frustumCulled = false;
  RG2.floor.material.polygonOffset = true;
  RG2.floor.material.polygonOffsetFactor = -2;
  RG2.g.add(RG2.ribbon, RG2.floor);
  // the floor under each sample: a ray straight down against the track and the room
  const rc = new THREE.Raycaster(),
    down = new THREE.Vector3(0, -1, 0),
    targets = [
      ...(rgVenueOn ? [rgVenueOn] : []),
      ...[...race.meshes]
        .filter(([eid]) => {
          const e = race.track.elements.find(x => x.id === eid);
          return e && (e.layer === 'floor' || e.type === 'floor' || e.type === 'platform' || e.type === 'ramp');
        })
        .map(([, m]) => m)
    ]; // the room and floor pieces only: pipes and gate panels made the band jump up onto them
  RG2.floorY = new Float32Array(L.pos.length);
  for (let i = 0; i < L.pos.length; i += 5) {
    const p = L.pos[i];
    rc.set(new THREE.Vector3(p.x, p.y - 0.05, p.z), down);
    rc.far = 30;
    const h = rc
      .intersectObjects(targets, true)
      .find(
        x =>
          x.object.visible &&
          !x.object.isSprite &&
          !x.object.isLine &&
          !(x.object.material && x.object.material.transparent) &&
          (!x.face || Math.abs(x.face.normal.y) > 0.5)
      );
    const y = h ? h.point.y : 0;
    for (let k = i; k < Math.min(L.pos.length, i + 5); k++) RG2.floorY[k] = y + 0.008;
  }
  // approach brackets: four corner marks round the next opening
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(16 * 3), 3));
  RG2.brackets = new THREE.LineSegments(
    bg,
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false })
  );
  RG2.brackets.frustumCulled = false;
  RG2.brackets.renderOrder = 6;
  RG2.g.add(RG2.brackets);
  // breadcrumbs every metre (Beginner)
  const nC = Math.max(1, Math.floor(L.total));
  RG2.crumbs = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.016, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0x9fe8ff, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }),
    nC
  );
  RG2.crumbs.frustumCulled = false;
  RG2.crumbIdx = [];
  for (let c = 0; c < nC; c++) RG2.crumbIdx.push(Math.min(L.pos.length - 1, Math.round(c / L.step)));
  RG2.eaten = new Uint8Array(nC);
  RG2.g.add(RG2.crumbs);
}

// ------------------------------------------------------------------ each frame while racing
const _rg2v = new THREE.Vector3(),
  _rg2m = new THREE.Matrix4(),
  _rg2q = new THREE.Quaternion(),
  _rg2s = new THREE.Vector3();
function rg2Frame(dt) {
  const L = RG2.Ls,
    R = race.R;
  if (!L || !R) {
    RG2.g.visible = false;
    return;
  }
  RG2.g.visible = true;
  const near = RG.lineNearest(L, drone.pos, RG2.prog, 40);
  RG2.prog = near.i;
  const w = L.w[near.i] || 0.3,
    inside = near.d < w + 0.1;
  RG2.onLine += ((inside ? 1 : 0) - RG2.onLine) * Math.min(1, dt / 0.4);
  // per sector: time on the line, for adaptive guidance and the drill
  if (RG2.lapStat && R.on) {
    const s = rg2Sector(),
      st = RG2.lapStat[s] || (RG2.lapStat[s] = { bad: false, in: 0, n: 0 });
    st.n++;
    if (inside) st.in++;
  }
  const lvlT = rg2Level();
  RG2.level += (lvlT - RG2.level) * Math.min(1, dt * 2);
  const lvl = RG2.level,
    cam = camMode === 'fpv' ? fpvCam : chaseCam,
    speed = Math.hypot(drone.vel.x, drone.vel.y, drone.vel.z),
    spd = speed > 5 && !RG2.drill ? 0.5 : 1,
    onF = RG2.drill ? 1 : 1 - 0.5 * RG2.onLine,
    step = L.step,
    N = L.pos.length,
    at = k => (L.loop ? (((RG2.prog + k) % N) + N) % N : Math.min(N - 1, RG2.prog + k));
  // the ribbon: 1.5 to 8 m ahead, fading in over its first metre and out over its last two (Normal: only near turns)
  const rib = RG2.ribbon.geometry,
    P = rib.attributes.position,
    C = rib.attributes.color;
  let n = 0;
  const OV = rg2Ov();
  if (lvl >= 0.45 && OV.line) {
    const k0 = Math.round(1.5 / step),
      k1 = Math.round(8 / step),
      every = Math.max(1, Math.ceil((k1 - k0) / 210)),
      normal = lvl < 0.8 && !RG2.drill;
    cam.getWorldPosition(_rg2v);
    for (let k = k0; k <= k1 && n < 219; k += every) {
      const i = at(k),
        p = L.pos[i],
        tn = L.tan[i];
      let a = Math.min(1, (k - k0) / (1 / step)) * Math.min(1, (k1 - k) / (2 / step));
      if (normal) {
        // near turns only: where the line turns over 30 deg within 3 m, and 2 m either side
        let turny = 0;
        for (const dk of [-20, 0, 20]) turny = Math.max(turny, L.turn[at(k + dk)]);
        a *= turny > 30 ? 1 : 0;
      }
      const vx = _rg2v.x - p.x,
        vy = _rg2v.y - p.y,
        vz = _rg2v.z - p.z;
      let sx = tn.y * vz - tn.z * vy,
        sy = tn.z * vx - tn.x * vz,
        sz = tn.x * vy - tn.y * vx;
      const sl = Math.hypot(sx, sy, sz) || 1,
        hw = 0.015;
      sx = (sx / sl) * hw;
      sy = (sy / sl) * hw;
      sz = (sz / sl) * hw;
      P.setXYZ(2 * n, p.x - sx, p.y - sy, p.z - sz);
      P.setXYZ(2 * n + 1, p.x + sx, p.y + sy, p.z + sz);
      // white with a speed tint: blue where slow, white where fast (owner, 2026-12-03)
      const f = Math.min(1, L.v[i] / 6),
        b = 0.25 * a * lvl * onF * spd * 1.6 * OV.dim;
      C.setXYZ(2 * n, (0.55 + 0.45 * f) * b, (0.75 + 0.25 * f) * b, b);
      C.setXYZ(2 * n + 1, (0.55 + 0.45 * f) * b, (0.75 + 0.25 * f) * b, b);
      n++;
    }
  }
  rib.setDrawRange(0, Math.max(0, (n - 1) * 6));
  P.needsUpdate = true;
  C.needsUpdate = true;
  // the floor shadow: from 2 m behind to 12 m ahead (Minimal: only round the next gate), coloured by speed
  const fl = RG2.floor.geometry,
    FP = fl.attributes.position,
    FC = fl.attributes.color;
  let m = 0;
  if (lvl > 0 && OV.floor) {
    let k0 = -Math.round(2 / step),
      k1 = Math.round(12 / step);
    if (lvl < 0.45 && !RG2.drill) {
      // round the next gate's sample
      const want = R.on ? R.next : 0,
        an = RG2.line.anchors && RG2.line.anchors.find(a => a.step === want);
      const gi = an ? rg2CtrlToSample(an.at) : -1;
      if (gi < 0) k1 = k0 - 1;
      else {
        let d = gi - RG2.prog;
        if (L.loop) d = ((d % N) + N) % N;
        k0 = d - Math.round(3 / step);
        k1 = d + Math.round(1 / step);
      }
    }
    const every = Math.max(1, Math.ceil((k1 - k0) / 210));
    for (let k = k0; k <= k1 && m < 219; k += every) {
      const i = at(k),
        p = L.pos[i],
        tn = L.tan[i],
        y = RG2.floorY[i],
        h = Math.hypot(tn.x, tn.z) || 1,
        sx = (-tn.z / h) * 0.05,
        sz = (tn.x / h) * 0.05,
        a = Math.min(1, (k - k0) / (1 / step)) * Math.min(1, (k1 - k) / (1 / step)),
        f = Math.min(1, L.v[i] / 6),
        b = 0.3 * a * Math.min(1, lvl / 0.6 + 0.4) * (p.y - y < 6 ? 1 : 0) * OV.dim;
      FP.setXYZ(2 * m, p.x - sx, y, p.z - sz);
      FP.setXYZ(2 * m + 1, p.x + sx, y, p.z + sz);
      FC.setXYZ(2 * m, (0.3 + 0.7 * f) * b, (0.55 + 0.45 * f) * b, b);
      FC.setXYZ(2 * m + 1, (0.3 + 0.7 * f) * b, (0.55 + 0.45 * f) * b, b);
      m++;
    }
  }
  fl.setDrawRange(0, Math.max(0, (m - 1) * 6));
  FP.needsUpdate = true;
  FC.needsUpdate = true;
  // approach brackets round the next opening: they close in from 3 m; red when coming at it from its back
  const want = R.done ? null : race.B.seq[R.on ? R.next : 0];
  const BP = RG2.brackets.geometry.attributes.position;
  RG2.brackets.visible = false;
  if (want && lvl >= 0.45 && OV.brackets) {
    const cp = want.cps[0],
      c = RG.centreOf(cp),
      d = S.sub(drone.pos, c),
      dist = Math.hypot(d.x, d.y, d.z),
      way = (want.rev ? -1 : 1) * (cp.both ? 0 : 1),
      side = S.dot(d, cp.fwd) * way;
    if (dist < 3.2) {
      RG2.brackets.visible = true;
      const k = 1 + Math.min(1, Math.max(0, (dist - 0.3) / 2.7)) * 0.6;
      let hx = 0,
        hy = 0;
      if (cp.circle) hx = hy = cp.circle.r;
      else {
        const Q = cp.polys ? cp.polys.flat() : cp.poly,
          xs = Q.map(q => q[0]),
          ys = Q.map(q => q[1]);
        hx = (Math.max(...xs) - Math.min(...xs)) / 2;
        hy = (Math.max(...ys) - Math.min(...ys)) / 2;
      }
      hx *= cp.s * k;
      hy *= cp.s * k;
      const arm = Math.min(hx, hy) * 0.35,
        pt = (x, y) => S.add(c, S.add(S.mul(cp.right, x), S.mul(cp.up, y)));
      let j = 0;
      for (const [sx2, sy2] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ]) {
        const corner = pt(sx2 * hx, sy2 * hy),
          a1 = pt(sx2 * (hx - arm), sy2 * hy),
          a2 = pt(sx2 * hx, sy2 * (hy - arm));
        BP.setXYZ(j++, corner.x, corner.y, corner.z);
        BP.setXYZ(j++, a1.x, a1.y, a1.z);
        BP.setXYZ(j++, corner.x, corner.y, corner.z);
        BP.setXYZ(j++, a2.x, a2.y, a2.z);
      }
      BP.needsUpdate = true;
      RG2.brackets.material.color.set(way && side > 0.05 ? 0xff5a4a : 0xffffff);
      RG2.brackets.material.opacity = 0.75 * Math.min(1, lvl / 0.6);
    }
  }
  // breadcrumbs (Beginner): eaten as the quad passes within the corridor
  const showC = OV.crumbs && (lvl >= 0.9 || RG2.drill);
  RG2.crumbs.visible = showC;
  if (showC) {
    let cnt = 0;
    const iC = Math.floor(L.s[RG2.prog]);
    for (let c = 0; c < RG2.crumbIdx.length; c++) {
      const ahead = (((c - iC) % RG2.crumbIdx.length) + RG2.crumbIdx.length) % RG2.crumbIdx.length;
      if (ahead > 10) continue;
      const i = RG2.crumbIdx[c],
        p = L.pos[i];
      if (!RG2.eaten[c] && Math.hypot(p.x - drone.pos.x, p.y - drone.pos.y, p.z - drone.pos.z) < Math.max(0.2, L.w[i])) RG2.eaten[c] = 1;
      if (RG2.eaten[c]) continue;
      const sc = ahead < 1 ? 0.6 : 1;
      _rg2m.compose(_rg2s.set(p.x, p.y, p.z), _rg2q, new THREE.Vector3(sc, sc, sc));
      RG2.crumbs.setMatrixAt(cnt++, _rg2m);
    }
    RG2.crumbs.count = cnt;
    RG2.crumbs.instanceMatrix.needsUpdate = true;
  }
  // the drill's meter
  const mt = $('#rgLineMeter');
  if (mt) {
    mt.classList.toggle('hide', !RG2.drill);
    if (RG2.drill && RG2.lapStat) {
      const a = RG2.lapStat.reduce((s, x) => s + (x ? x.in : 0), 0),
        b = RG2.lapStat.reduce((s, x) => s + (x ? x.n : 0), 0);
      mt.firstElementChild.style.height = (b ? (100 * a) / b : 0) + '%';
      mt.title = 'On the line ' + (b ? Math.round((100 * a) / b) : 0) + ' %';
    }
  }
}
// a control point's index to the dense sample nearest it
function rg2CtrlToSample(at) {
  const q = RG2.line.pts[at];
  if (!q) return -1;
  return RG.lineNearest(RG2.Ls, S.v3(q[0], q[1], q[2]), -1).i;
}

// ------------------------------------------------------------------ gate snapshots and rewind
const RG2_SKIP = new Set(['p', 'tune', 'world', 'fc', 'rng', 'cmdQ', 'contacts', 'impactSurf', 'feel']);
function rg2SnapDrone() {
  const o = { fc: {} };
  for (const k of Object.keys(drone)) {
    if (RG2_SKIP.has(k) || typeof drone[k] === 'function') continue;
    try {
      o[k] = structuredClone(drone[k]);
    } catch {
      /* not copyable: left out */
    }
  }
  for (const k of Object.keys(drone.fc)) {
    if (k === 'tune' || k === 'p' || k === 'mix' || k === 'link') continue;
    try {
      o.fc[k] = structuredClone(drone.fc[k]);
    } catch {
      /* left out */
    }
  }
  return o;
}
function rg2RestoreDrone(o) {
  for (const k of Object.keys(o)) if (k !== 'fc') drone[k] = structuredClone(o[k]);
  for (const k of Object.keys(o.fc)) drone.fc[k] = structuredClone(o.fc[k]);
  drone.contacts = [];
  drone.crashed = false;
  crashLock = false;
  race.crashT = null;
}
function rg2Snap(i) {
  RG2.snaps.push({
    i,
    drone: rg2SnapDrone(),
    judge: race.R.snapshot(),
    t: race.t,
    rec: race.rec.length,
    recT0: race.recT0,
    lap: race.R.lap
  });
  if (RG2.snaps.length > 40) RG2.snaps.shift();
}
function rg2Rewind(steps = 1) {
  const R = race.R;
  if (!R || !RG2.snaps.length || race.mode === 'timeattack') {
    if (race.mode === 'timeattack') raceMsg('No rewind in time attack: R starts again', false, 1.4);
    return;
  }
  let s = null;
  for (let k = 0; k < steps && RG2.snaps.length; k++)
    s = RG2.snaps.length > 1 && k < steps - 1 ? RG2.snaps.pop() : RG2.snaps[RG2.snaps.length - 1];
  if (!s) return;
  rg2RestoreDrone(s.drone);
  R.restore(s.judge);
  // the clock goes back with it, so the next leg is timed from that gate; the lap never counts as a record
  race.t = s.t;
  race.rec.length = Math.min(race.rec.length, s.rec);
  race.recT0 = s.recT0;
  R.invalid = true;
  RG2.rewound = true;
  RG2.prog = -1;
  raceMsg(s.i === 0 ? 'Back to the start line' : `Back to gate ${s.i}`, false, 1.2);
}

// ------------------------------------------------------------------ sector practice (P)
function rg2Practice(next = true) {
  const R = race.R,
    B = race.B;
  if (!R || race.mode === 'timeattack') {
    if (race.mode === 'timeattack') raceMsg('Sector practice is for hot laps and test flying', false, 1.6);
    return;
  }
  const n = R.sectors.length;
  if (!n) return;
  const cur = RG2.practice ? RG2.practice.s : -1,
    s = next ? cur + 1 : cur;
  if (s >= n) {
    RG2.practice = null;
    raceRespawn();
    raceMsg('Sector practice off', false, 1.4);
    return;
  }
  const startStep = s ? R.sectors[s - 1] : 0,
    endStep = R.sectors[s];
  // where to start: the pilot's best lap at that gate, else the line ghost's, else the line itself
  const best = race.best,
    gt = best.lapGates && best.lapGates[startStep] != null ? best.lapGates[startStep] : null,
    frames = gt != null && race.ghosts.pb ? race.ghosts.pb : race.ghosts.line,
    gTimes = gt != null && race.ghosts.pb ? best.lapGates : race.lineGates;
  let pos = null,
    vel = null,
    q = null;
  const tAt = gTimes && gTimes[startStep] != null ? gTimes[startStep] : null;
  if (frames && tAt != null) {
    const a = RG.sampleGhost(frames, Math.max(0, tAt - 0.05)),
      b = RG.sampleGhost(frames, tAt + 0.05);
    pos = b.p;
    vel = S.mul(S.sub(b.p, a.p), 10);
    q = b.q;
  } else {
    const F = RG.stepFrames(B)[startStep];
    pos = S.sub(F.c, S.mul(F.d, 0.4));
    vel = S.mul(F.d, 2.5);
  }
  const yaw = Math.atan2(-vel.x, -vel.z);
  drone.reset({ pos: S.v3(pos.x, pos.y - 0.02, pos.z), yaw }, true);
  if (q && Math.hypot(vel.x, vel.z) < 0.3) drone.q = { w: q.w, x: q.x, y: q.y, z: q.z };
  drone.vel = S.v3(vel.x, vel.y, vel.z);
  drone.armed = true;
  crashLock = false;
  race.crashT = null;
  // the judge: racing, waiting for the gate after the sector's first
  R.reset();
  R.on = true;
  R.lap = 1;
  R.t0 = race.t;
  R.lapT0 = race.t - (tAt || 0);
  R.gateTimes = [0];
  R.next = startStep + 1 >= R.n ? 0 : startStep + 1;
  R.invalid = true; // practice laps never count
  RG2.practice = { s, startStep, endStep, t0: race.t, snap: null };
  RG2.practice.snap = { drone: rg2SnapDrone(), judge: R.snapshot(), t: race.t };
  RG2.prog = -1;
  raceMsg(
    `Sector ${s + 1} practice${race.track.sectorNames && race.track.sectorNames[s] ? ': ' + race.track.sectorNames[s] : ''} · P next · R stop`,
    true,
    2
  );
}
function rg2PracticeAgain() {
  const P = RG2.practice;
  if (!P || !P.snap) return;
  rg2RestoreDrone(P.snap.drone);
  race.R.restore(P.snap.judge);
  race.t = P.snap.t;
  P.t0 = race.t;
  RG2.prog = -1;
}

// ------------------------------------------------------------------ the line ghost: the bot along the line (physics when "Fly the line"
// held it, else the line itself at its speed)
function rg2LineGhost(track) {
  const key = rg2LineKey(track, RG2.line),
    c = store.get('rg.lineGhost', null);
  if (c && c.key === key && c.ghost) return { frames: RG.unpackGhost(c.ghost), gates: c.gates || null, physics: true };
  const k = RG.lineGhostKinematic(RG2.line, 0.6);
  if (!k) return null;
  // its gate times: the judge over its own frames
  const R = new RG.Race(race.B, { mode: 'hotlaps' });
  let gates = null,
    t0 = null;
  const fr = k.frames;
  // start a little before the line's first point so the start counts
  const pre = fr.length ? S.sub(fr[0].p, S.mul(RG2.Ls.tan[0], 0.5)) : null;
  if (pre) for (const e of R.step(pre, fr[0].p, 0)) if (e.type === 'start') t0 = 0;
  for (let i = 1; i < fr.length; i++)
    for (const e of R.step(fr[i - 1].p, fr[i].p, fr[i].t)) {
      if (e.type === 'start') t0 = fr[i].t;
      if (e.type === 'lap' || e.type === 'finish') gates = e.gateTimes || R.gateTimes;
    }
  return { frames: fr, gates, physics: false, t0 };
}

// ------------------------------------------------------------------ wrapping the race
const _rg2Start = raceStart;
raceStart = function (track, rmode, opts = {}) {
  _rg2Start(track, rmode, opts);
  if (!race.on || !race.B) return;
  RG2.line = rg2LineOf(track, race.B);
  RG2.Ls = RG.lineSamples(RG2.line, 0.1);
  RG2.prog = -1;
  RG2.snaps = [];
  RG2.practice = null;
  RG2.drill = false;
  RG2.rewound = false;
  RG2.cleanLaps = 0;
  RG2.modeStep = 0;
  RG2.lapStat = [];
  RG2.level = rg2ModeLevel();
  RG2.preview = !!opts.preview;
  RG2.skill = race.opts.adaptive ? store.get('rg.skill.' + RG.trackHash(track), null) : null;
  rg2Build();
  // the line ghost; it is the reference when the pilot has no best lap yet
  const lg = RG2.Ls ? rg2LineGhost(track) : null;
  race.ghosts.line = lg ? lg.frames : null;
  race.lineGates = lg ? lg.gates : null;
  if (!race.gm.line) race.gm.line = rgGhostMesh(0x9fd8ff);
  if (!race.best.lap && lg && lg.gates) race.R.ref = { gateTimes: lg.gates };
  // first race on a track: Beginner and a look along the line (once per track)
  const seen = store.get('rg.seen', []),
    h = RG.trackHash(track);
  if (!seen.includes(h) && rmode !== 'test') {
    seen.push(h);
    store.set('rg.seen', seen.slice(-200));
    if (race.opts.guide === 'track' && (!track.guide || track.guide.strength !== 'off')) {
      RG2.firstRun = true;
      RG2.level = 1;
    }
  } else RG2.firstRun = false;
  $('#rgHud').classList.toggle('more', !!race.more);
  rg2OvRender();
  if (RG2.preview) rg2PreviewStart();
};
const _rg2Off = raceOff;
raceOff = function () {
  _rg2Off();
  rgClear(RG2.g);
  RG2.Ls = null;
  RG2.line = null;
  RG2.practice = null;
  RG2.preview = false;
  if (race.gm.line) {
    race.gm.line.visible = false;
    race.gm.line.userData.trail.visible = false;
  }
  const mt = $('#rgLineMeter');
  if (mt) mt.classList.add('hide');
};
const _rg2Respawn = raceRespawn;
raceRespawn = function () {
  if (RG2.practice) {
    RG2.practice = null;
    raceMsg('Sector practice off', false, 1.2);
  }
  _rg2Respawn();
  RG2.snaps = [];
  RG2.prog = -1;
  RG2.rewound = false;
  RG2.lapStat = [];
  if (RG2.eaten) RG2.eaten.fill(0);
};
const _rg2Event = raceEvent;
raceEvent = function (e) {
  const R = race.R;
  if (e.type === 'start' || e.type === 'gate') {
    rg2Snap(e.type === 'start' ? 0 : e.i);
    if (e.type === 'start') {
      RG2.lapStat = [];
      if (RG2.eaten) RG2.eaten.fill(0);
      RG2.rewound = false;
    }
  }
  if (e.type === 'ahead') return;
  if (e.type === 'skip') {
    raceMsg(`Missed gate ${e.missed.map(i => i || 'start').join(', ')}: this lap won't count`, false, 2.2);
    const s = rg2Sector();
    if (RG2.lapStat) (RG2.lapStat[s] || (RG2.lapStat[s] = { bad: false, in: 0, n: 0 })).bad = true;
    return;
  }
  if (e.type === 'wrong') {
    const s = rg2Sector();
    if (RG2.lapStat) (RG2.lapStat[s] || (RG2.lapStat[s] = { bad: false, in: 0, n: 0 })).bad = true;
  }
  // sector practice: the sector's last gate ends the try and puts the quad back at its start
  const P = RG2.practice;
  if (
    P &&
    (e.type === 'gate' || e.type === 'lap') &&
    (e.type === 'lap' ? R.n : e.i) === (P.endStep === R.n ? R.n : P.endStep) &&
    (e.type === 'lap' || e.i === P.endStep)
  ) {
    const tS = race.t - P.t0,
      key = 'rg.psec.' + RG.trackHash(race.track),
      bs = store.get(key, []),
      prev = bs[P.s];
    if (prev == null || tS < prev) bs[P.s] = +tS.toFixed(3);
    store.set(key, bs);
    raceMsg(
      `Sector ${P.s + 1}: ${tS.toFixed(2)} s${prev != null ? '  (' + fmtDelta(tS - prev) + ')' : ' · first'}`,
      prev == null || tS < prev,
      1.8
    );
    rg2PracticeAgain();
    return;
  }
  if (P && e.type !== 'sector') return; // nothing else counts in practice
  if (e.type === 'sector' && e.invalid) return;
  if (e.type === 'lap') {
    rg2LapDone(e);
    if (e.invalid || RG2.rewound) {
      // timed, never a record (owner, 2026-12-03)
      const ghost = RG.packGhost(race.rec);
      race.ghosts.prev = RG.unpackGhost(ghost);
      raceMsg(`Lap ${e.lap}: ${fmtLap(e.time)} · ${RG2.rewound ? 'rewound' : 'missed a gate'}: not a record`, false, 2.6);
      race.rec = [];
      race.recT0 = race.t;
      RG2.rewound = false;
      return;
    }
  }
  if (e.type === 'finish' && (e.invalid || []).some(Boolean)) {
    raceResults(e, null);
    $('#rgResBody .big').insertAdjacentHTML('afterend', '<p class="note">A lap missed a gate: timed, but not a record.</p>');
    return;
  }
  _rg2Event(e);
};
// a lap ended: its stats, adaptive guidance, the lap kept for the review, the lap fade
function rg2LapDone(e) {
  const track = race.track,
    h = RG.trackHash(track),
    ghost = race.rec.length > 2 ? RG.packGhost(race.rec) : null,
    stats = (RG2.lapStat || []).slice();
  // keep the last 12 laps for the review (this browser only)
  const lk = 'rg.laps.' + h,
    laps = store.get(lk, []);
  laps.push({ time: e.time, inv: !!(e.invalid || RG2.rewound), sectors: e.sectors, gates: e.gateTimes, ghost, at: Date.now() });
  while (laps.length > 12) laps.shift();
  store.set(lk, laps);
  // adaptive guidance: per sector, between laps
  if (race.opts.adaptive && !RG2.drill) {
    const n = race.R.sectors.length,
      lap = {
        sectors: Array.from({ length: n }, (_, i) => ({
          bad: !!(stats[i] && stats[i].bad) || (e.invalid && (e.missed || []).some(m => rg2SectorOf(m) === i)),
          linePct: stats[i] && stats[i].n ? stats[i].in / stats[i].n : null
        }))
      };
    const ceil = rg2ModeLevel() || 0,
      r = RG.adaptStep(RG2.skill, lap, Math.min(0.25, ceil), Math.max(0.25, ceil));
    RG2.skill = r.rec;
    store.set('rg.skill.' + h, RG2.skill);
    const less = r.changed.filter(c => c.to < c.from).map(c => c.s + 1),
      more = r.changed.filter(c => c.to > c.from).map(c => c.s + 1);
    if (less.length || more.length)
      setTimeout(
        () =>
          raceMsg(
            (less.length ? `Less help in sector${less.length > 1 ? 's' : ''} ${less.join(', ')}` : '') +
              (less.length && more.length ? ' · ' : '') +
              (more.length ? `More help in sector${more.length > 1 ? 's' : ''} ${more.join(', ')}` : ''),
            true,
            2
          ),
        2600
      );
  }
  // the lap fade: after fadeAfterLaps clean laps the track's mode steps down once
  const clean = !e.invalid && !RG2.rewound && !stats.some(s => s && s.bad);
  RG2.cleanLaps = clean ? RG2.cleanLaps + 1 : 0;
  const fa = (track.guide && track.guide.fadeAfterLaps) || 3;
  if (race.opts.guide === 'track' && RG2.cleanLaps >= fa && RG2.modeStep < 2) {
    RG2.modeStep++;
    RG2.cleanLaps = 0;
    RG2.firstRun = false;
    setTimeout(
      () =>
        raceMsg(
          'Guidance: ' +
            ['Beginner', 'Normal', 'Minimal', 'Off'][
              Math.min(
                3,
                ['beginner', 'normal', 'minimal', 'off'].indexOf((track.guide && track.guide.strength) || 'normal') + RG2.modeStep
              )
            ],
          true,
          1.6
        ),
      1200
    );
  }
  if (RG2.drill) {
    const a = stats.reduce((s, x) => s + (x ? x.in : 0), 0),
      b = stats.reduce((s, x) => s + (x ? x.n : 0), 0);
    setTimeout(
      () =>
        raceMsg(
          `On the line ${b ? Math.round((100 * a) / b) : 0} % · ${fmtLap(e.time)}${race.lineGates ? ' · line ghost ' + fmtLap(race.lineGates[race.R.n]) : ''}`,
          b && a / b >= 0.9,
          2.6
        ),
      300
    );
  }
  RG2.lapStat = [];
  if (RG2.eaten) RG2.eaten.fill(0);
}
const rg2SectorOf = step => {
  const S0 = race.R.sectors,
    i = S0.findIndex(e => e >= (step === 0 ? race.R.n : step));
  return i < 0 ? S0.length - 1 : i;
};
const _rg2Step = raceStep;
raceStep = function (p0, dt) {
  if (RG2.preview) {
    rg2PreviewStep(dt);
    return;
  }
  _rg2Step(p0, dt);
};
const _rg2Vis = raceVisuals;
raceVisuals = function (dt) {
  _rg2Vis(dt);
  if (!race.R) return;
  if (RG2.firstRun) RG2.level = Math.max(RG2.level, 1);
  rg2Frame(dt);
  // the gates: all faint (as before), the next two, the next one, or none (Overlays panel)
  const R = race.R,
    nI = R.done ? -1 : R.on ? R.next : 0,
    want = nI >= 0 ? race.B.seq[nI] : null,
    n2 = nI < 0 ? null : race.B.seq[(nI + 1) % race.B.seq.length],
    gm2 = rg2Ov().gates,
    lvl = RG2.level;
  for (const [eid, m] of race.meshes)
    for (const p of m.userData.panels) {
      const isNext = race.opts.panel && want && want.eid === eid,
        isAfter = race.opts.panel && n2 && n2.eid === eid && !isNext;
      let vis = false,
        op = 0.38;
      if (gm2 === 'all') {
        vis = isNext || isAfter || !!p.userData.faint;
        op = isNext ? 0.38 : isAfter ? 0.25 : 0.1;
      } else if (gm2 === 'next2') {
        vis = isNext || (isAfter && lvl > 0.2);
        op = isNext ? 0.32 : 0.14;
      } else if (gm2 === 'marker') {
        vis = isNext && !!p.userData.faint; // an opening with no frame of its own keeps a faint outline
        op = 0.1;
      } else if (gm2 === 'next') {
        vis = isNext;
        op = 0.32;
      }
      p.visible = vis;
      if (p.userData.faint || gm2 !== 'all') p.material.opacity = op * (p.userData.faint ? 1 : 0.8);
      if (p.userData.outline) p.userData.outline.visible = vis;
    }
  // the rim cue: only when the next gate is off screen, and only with guidance on
  const ar = $('#rgArrow');
  if (lvl <= 0.01 && !RG2.drill && gm2 !== 'marker') ar.style.display = 'none';
  // the line ghost
  const lapU = R.on ? race.t - R.lapT0 : -1,
    gm = race.gm.line;
  if (gm) {
    const on =
      !RG2.preview && race.opts.ghostLine && race.ghosts.line && lapU >= 0 && (!race.best.lap || RG2.drill || race.opts.ghostLineAlways);
    const g = on ? RG.sampleGhost(race.ghosts.line, lapU) : null;
    gm.visible = !!g && !g.end;
    gm.userData.trail.visible = gm.visible;
    if (gm.visible) {
      gm.position.set(g.p.x, g.p.y, g.p.z);
      gm.quaternion.set(g.q.x, g.q.y, g.q.z, g.q.w);
      const d = Math.hypot(g.p.x - drone.pos.x, g.p.y - drone.pos.y, g.p.z - drone.pos.z);
      for (const c of gm.children) if (c.material) c.material.opacity = d < 1 ? 0.15 : 0.45;
      const a = gm.userData.trail.geometry.attributes.position;
      for (let i = 0; i < 46; i++) {
        const s = RG.sampleGhost(race.ghosts.line, Math.max(0, lapU - i * 0.044));
        a.setXYZ(i, s.p.x, s.p.y, s.p.z);
      }
      a.needsUpdate = true;
    }
  }
};
// the HUD: lap time, delta, sectors and the gate counter by default; best laps and battery on Tab
const _rg2Hud = raceHud;
raceHud = function () {
  _rg2Hud();
  $('#rgHud').classList.toggle('more', !!race.more);
  const sub = $('#rgSub');
  if (RG2.practice)
    sub.textContent = `SECTOR ${RG2.practice.s + 1} PRACTICE · ${(race.t - RG2.practice.t0).toFixed(2)} s · P next · R stop`;
  else if (RG2.drill) sub.textContent = sub.textContent + ' · LINE DRILL (L)';
};

// keys while racing: Backspace rewind (hold: gate by gate), P sector practice, L the line drill, J guidance, Tab more
addEventListener(
  'keydown',
  e => {
    if (!race.on || mode !== 'fly' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.code === 'Tab') {
      e.preventDefault();
      e.stopImmediatePropagation();
      race.more = !race.more;
      return;
    }
    if (e.code === 'Backspace') {
      e.preventDefault();
      rg2Rewind(e.repeat ? 2 : 1);
    }
    if (e.code === 'KeyP') rg2Practice(true);
    if (e.code === 'KeyL') {
      RG2.drill = !RG2.drill;
      raceMsg(RG2.drill ? 'Line drill: stay on the line (L ends it)' : 'Line drill off', true, 1.6);
      RG2.lapStat = [];
    }
    if (e.code === 'KeyJ') {
      const i = (RG2_MODES.indexOf(race.opts.guide) + 1) % RG2_MODES.length;
      race.opts.guide = RG2_MODES[i];
      RG2.modeStep = 0;
      RG2.firstRun = false;
      rgSaveOpts();
      raceMsg(
        'Guidance: ' + { track: "the track's", beginner: 'Beginner', normal: 'Normal', minimal: 'Minimal', off: 'Off' }[race.opts.guide],
        true,
        1.4
      );
    }
  },
  true
);

// ------------------------------------------------------------------ the Overlays panel, on screen while racing (O)
function rg2OvHtml() {
  const o = race.opts,
    OV = rg2Ov(),
    sw = (k, l, on, tip) => `<button class="${on ? 'on' : ''}" data-rgov="${k}" title="${tip}">${l}</button>`,
    pick = (k, v, l) => `<button class="${(k === 'guide' ? o.guide : OV[k]) === v ? 'on' : ''}" data-rgov="${k}:${v}">${l}</button>`;
  return `<button class="rgOvTab" data-rgov="open" title="What is drawn over the race (O)">👁 Overlays</button>${
    RG2.ovOpen
      ? `<div class="rgOvBox">
    <div><b>Guidance</b> ${pick('guide', 'track', 'Track')}${pick('guide', 'beginner', 'Beginner')}${pick('guide', 'normal', 'Normal')}${pick('guide', 'minimal', 'Minimal')}${pick('guide', 'off', 'Off')}</div>
    <div><b>Draw</b> ${sw('line', 'Racing line', OV.line, 'The thin line ahead of you')}${sw('floor', 'Floor band', OV.floor, 'The line on the floor')}${sw('brackets', 'Gate brackets', OV.brackets, 'Corner marks round the next gate')}${sw('crumbs', 'Breadcrumbs', OV.crumbs, 'Dots to collect along the line (Beginner)')}${sw('glow', 'Glowing PVC', OV.glow !== false, 'The pipes light up, so the structure stands out')}</div>
    <div><b>Gates</b> ${pick('gates', 'marker', 'Marker')}${pick('gates', 'next', 'Next')}${pick('gates', 'next2', 'Next two')}${pick('gates', 'all', 'All')}${pick('gates', 'none', 'None')}</div>
    <div><b>Ghosts</b> ${sw('ghostLine', 'Line ghost', o.ghostLine, 'The bot along the line, until you have a best lap')}${sw('ghostPB', 'My best', o.ghostPB, 'Your best lap')}${sw('ghostPrev', 'Last lap', o.ghostPrev, 'Your last lap')}</div>
    <div><b>Brightness</b> <input type="range" min="0.15" max="1.5" step="0.05" value="${OV.dim}" data-rgov="dim"> <button data-rgov="adaptive" class="${o.adaptive ? 'on' : ''}" title="Less help where you fly clean">Adaptive</button> <button data-rgov="reset" title="Back to the calm defaults">Defaults</button></div>
    <p class="hint">O shows / hides this. J changes the guidance, Tab shows best laps.</p></div>`
      : ''
  }`;
}
function rg2OvRender() {
  let el = $('#rgOv');
  if (!el) {
    el = document.createElement('div');
    el.id = 'rgOv';
    $('#rgHud').appendChild(el);
  }
  el.innerHTML = rg2OvHtml();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rgov]');
  if (!b || !b.closest('#rgOv')) return;
  e.preventDefault();
  b.blur();
  const [k, v] = b.dataset.rgov.split(':'),
    o = race.opts,
    OV = rg2Ov();
  if (k === 'open') RG2.ovOpen = !RG2.ovOpen;
  else if (k === 'guide') {
    o.guide = v;
    RG2.modeStep = 0;
    RG2.firstRun = false;
  } else if (k === 'gates') OV.gates = v;
  else if (k === 'reset') {
    Object.assign(o, RG2_OPT_DEF);
    o.ov = Object.assign({}, RG2_OV_DEF);
    RG2.modeStep = 0;
    RG2.firstRun = false;
  } else if (k === 'adaptive') o.adaptive = !o.adaptive;
  else if (['ghostLine', 'ghostPB', 'ghostPrev'].includes(k)) o[k] = !o[k];
  else if (k in OV && typeof OV[k] === 'boolean') {
    OV[k] = !OV[k];
    if (k === 'crumbs' && OV.crumbs) RG2.firstRun = false;
  } else if (k === 'glow') OV.glow = OV.glow === false;
  if (typeof rgrGlow === 'function' && race.on) rgrGlow(OV.glow !== false);
  rgSaveOpts();
  rg2OvRender();
});
document.addEventListener('input', e => {
  if (e.target.dataset && e.target.dataset.rgov === 'dim') {
    rg2Ov().dim = +e.target.value;
    rgSaveOpts();
  }
});
addEventListener('keydown', e => {
  if (!race.on || mode !== 'fly' || e.code !== 'KeyO' || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
  RG2.ovOpen = !RG2.ovOpen;
  rg2OvRender();
});

// ------------------------------------------------------------------ the track list: guidance options
const _rg2Menu = rgRenderMenu;
rgRenderMenu = function () {
  _rg2Menu();
  const top = document.querySelector('#rgBody .rTop');
  if (!top || top.querySelector('#rgGuide')) return;
  const o = race.opts;
  top.insertAdjacentHTML(
    'beforeend',
    `<b>Guidance</b><select id="rgGuide" title="How much the racing line shows (J while racing)">${RG2_MODES.map(m => `<option value="${m}" ${o.guide === m ? 'selected' : ''}>${{ track: "Track's choice", beginner: 'Beginner', normal: 'Normal', minimal: 'Minimal', off: 'Off' }[m]}</option>`).join('')}</select><label title="Less help where you fly clean, more where you miss"><input type="checkbox" id="rgAdapt" ${o.adaptive ? 'checked' : ''}> adaptive</label><label><input type="checkbox" id="rgGLine" ${o.ghostLine ? 'checked' : ''}> line ghost</label>`
  );
  const hint = document.querySelector('#rgBody > p.hint:last-child');
  if (hint)
    hint.insertAdjacentHTML(
      'beforeend',
      ' While racing: Backspace rewinds to the last gate, P practises a sector, L is the line drill, J changes the guidance, Tab shows more.'
    );
};
document.addEventListener('change', e => {
  if (!e.target.closest('#rgBody')) return;
  const o = race.opts;
  if (e.target.id === 'rgGuide') o.guide = e.target.value;
  if (e.target.id === 'rgAdapt') o.adaptive = e.target.checked;
  if (e.target.id === 'rgGLine') o.ghostLine = e.target.checked;
  rgSaveOpts();
});
// results: the lap review and the reasons a lap did not count
const _rg2Res = raceResults;
raceResults = function (e, prev) {
  _rg2Res(e, prev);
  const row = document.querySelector('#rgResBody .row');
  if (row && !row.querySelector('[data-rg="review"]')) row.insertAdjacentHTML('beforeend', '<button data-rg="review">Lap review</button>');
};
document.addEventListener('click', e => {
  const b = e.target.closest('[data-rg="review"], [data-act="rgReview"]');
  if (b) rg2ReviewOpen();
});
// the pause menu: Lap review while racing
{
  const pr = $('#pauseRace');
  if (pr && !pr.querySelector('[data-act="rgReview"]'))
    pr.insertAdjacentHTML('afterbegin', '<button data-act="rgReview" title="Your laps against your best and the line">Lap review</button>');
}

// ------------------------------------------------------------------ preview as pilot (the editor): fly along the line, guidance as a pilot sees it
function rg2PreviewStart() {
  RG2.pv = { t: 0, k: RG.lineGhostKinematic(RG2.line, 0.6) };
  camMode = 'chase';
  drone.armed = false;
  raceMsg('Preview: the line as a pilot sees it · J changes guidance · B back to the editor', true, 3);
}
function rg2PreviewStep(dt) {
  const P = RG2.pv;
  if (!P || !P.k) return;
  P.t += dt;
  if (P.t > P.k.time) P.t = 0;
  const g = RG.sampleGhost(P.k.frames, P.t),
    g2 = RG.sampleGhost(P.k.frames, P.t + 0.05),
    p0 = S.v3(drone.pos.x, drone.pos.y, drone.pos.z);
  if (P.t < dt * 1.5 && race.R) {
    race.R.reset(); // round again: the judge starts over with the lap
    RG2.prog = -1;
  }
  drone.pos = S.v3(g.p.x, g.p.y, g.p.z);
  drone.vel = S.mul(S.sub(g2.p, g.p), 20);
  drone.q = { w: g.q.w, x: g.q.x, y: g.q.y, z: g.q.z };
  drone.w = S.v3();
  drone.armed = false;
  drone.crashed = false;
  race.t += dt;
  if (race.R) race.R.step(p0, drone.pos, race.t); // the gate counter follows the preview
}

// ------------------------------------------------------------------ the lap review (mode 'rgreview')
const RV = {
  g: new THREE.Group(),
  lapI: -1,
  ref: 'best',
  heat: true,
  orb: { yaw: 0.6, pitch: 0.7, dist: 14, t: new THREE.Vector3() },
  prof: null,
  mark: null,
  back: null
};
scene.add(RV.g);
function rg2ReviewOpen() {
  if (!race.track || !race.B) return;
  const h = RG.trackHash(race.track),
    laps = store.get('rg.laps.' + h, []);
  RV.laps = laps;
  RV.back = mode;
  RV.lapI = laps.length - 1;
  mode = 'rgreview';
  show(null);
  $('#rgRev').classList.remove('hide');
  $('#hud').classList.add('hide');
  // the orbit's centre: the middle of the line
  const L = RG2.Ls || RG.lineSamples(rg2LineOf(race.track, race.B), 0.1);
  RV.Ls = L;
  if (L) {
    const xs = L.pos.map(p => p.x),
      ys = L.pos.map(p => p.y),
      zs = L.pos.map(p => p.z);
    RV.orb.t.set((Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2, (Math.min(...zs) + Math.max(...zs)) / 2);
    RV.orb.dist = Math.max(4, Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) * 1.1);
  }
  rg2ReviewDraw();
}
function rg2ReviewClose() {
  rgClear(RV.g);
  rgCutaway(null);
  $('#rgRev').classList.add('hide');
  $('#hud').classList.remove('hide');
  if (race.R && race.R.done) {
    mode = 'paused';
    show('#rgResults');
  } else {
    mode = 'paused';
    pause();
  }
}
function rg2RefFrames() {
  if (RV.ref === 'line') return race.ghosts.line;
  const b = race.best && race.best.lapGhost;
  return b ? RG.unpackGhost(b) : race.ghosts.line;
}
function rg2ReviewDraw() {
  rgClear(RV.g);
  const L = RV.Ls,
    laps = RV.laps || [],
    lap = laps[RV.lapI];
  if (!L) return;
  // the line: thin white
  const lp = L.pos.map(p => new THREE.Vector3(p.x, p.y, p.z));
  if (L.loop) lp.push(lp[0].clone());
  const ln = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(lp),
    new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })
  );
  ln.userData.ownMat = true;
  RV.g.add(ln);
  const refF = rg2RefFrames(),
    ref = refF ? RG.lapProfile(L, refF) : null;
  let mine = null,
    frames = null;
  if (lap && lap.ghost) {
    frames = RG.unpackGhost(lap.ghost);
    mine = RG.lapProfile(L, frames);
  }
  RV.prof = mine;
  RV.delta = RG.lapDelta(mine, ref);
  // the reference's path, grey
  if (refF) {
    const g = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(refF.map(f => new THREE.Vector3(f.p.x, f.p.y, f.p.z))),
      new THREE.LineBasicMaterial({ color: 0x999999, transparent: true, opacity: 0.6 })
    );
    g.userData.ownMat = true;
    RV.g.add(g);
  }
  // your lap, coloured by time against the reference: green where you gained, red where you lost (per metre, the change in delta)
  if (frames && RV.delta) {
    const pts = [],
      cols = [];
    let hint = -1;
    for (const f of frames) {
      const nr = RG.lineNearest(L, f.p, hint, 60);
      hint = nr.i;
      const m = Math.min(RV.delta.length - 2, Math.floor(L.s[nr.i])),
        d0 = RV.delta[m],
        d1 = RV.delta[m + 1],
        dd = d0 != null && d1 != null ? d1 - d0 : 0,
        k = Math.max(-1, Math.min(1, dd / 0.05));
      pts.push(f.p.x, f.p.y, f.p.z);
      const c = new THREE.Color(k > 0 ? 0xff4a3a : 0x3aff6a).lerp(new THREE.Color(0xffffff), 1 - Math.abs(k));
      cols.push(c.r, c.g, c.b);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    const l2 = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true, linewidth: 2 }));
    l2.userData.ownMat = true;
    RV.g.add(l2);
  }
  // the heat map: the last laps' paths, a point per 10 cm cell, brighter where flown more
  if (RV.heat && laps.length > 1) {
    const H = RG.heat(laps.filter(l => l.ghost).map(l => RG.unpackGhost(l.ghost))),
      mx = Math.max(...H.map(c => c.n)),
      pos = [],
      col = [];
    for (const c of H) {
      pos.push(c.x, c.y, c.z);
      const k = c.n / mx;
      col.push(0.2 + 0.8 * k, 0.4 + 0.4 * k, 1 - 0.6 * k);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const pts = new THREE.Points(
      g,
      new THREE.PointsMaterial({ size: 0.05, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false })
    );
    pts.userData.ownMat = true;
    RV.g.add(pts);
  }
  RV.mark = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffd34d }));
  RV.mark.visible = false;
  RV.g.add(RV.mark);
  rg2ReviewPanel();
}
function rg2ReviewPanel() {
  const laps = RV.laps || [],
    lap = laps[RV.lapI],
    R = race.R,
    best = race.best || {};
  const gateRows =
    lap && lap.gates
      ? lap.gates
          .map((t, i) => (t == null ? null : { i, t, ref: best.lapGates ? best.lapGates[i] : race.lineGates ? race.lineGates[i] : null }))
          .filter(Boolean)
      : [];
  const cons = RG.consistency(
    laps
      .filter(l => !l.inv && l.sectors)
      .slice(-10)
      .map(l => ({ sectors: l.sectors, prof: l.ghost && RV.Ls ? RG.lapProfile(RV.Ls, RG.unpackGhost(l.ghost)) : null }))
  );
  const theo =
    R && R.bestSectors && R.bestSectors.length && R.bestSectors.every(x => x != null) ? R.bestSectors.reduce((a, b) => a + b, 0) : null;
  $('#rgRev').innerHTML = `<div class="rvTop"><b>Lap review</b> · ${esc(race.track.name)}
      <select id="rvLap">${laps.map((l, i) => `<option value="${i}" ${i === RV.lapI ? 'selected' : ''}>Lap ${i + 1}: ${fmtLap(l.time)}${l.inv ? ' (not counted)' : ''}</option>`).join('') || '<option>No laps yet</option>'}</select>
      against <select id="rvRef"><option value="best" ${RV.ref === 'best' ? 'selected' : ''}>my best lap</option><option value="line" ${RV.ref === 'line' ? 'selected' : ''}>the line ghost</option></select>
      <label><input type="checkbox" id="rvHeat" ${RV.heat ? 'checked' : ''}> heat map</label><span class="sp"></span><button id="rvClose">Close (Esc)</button></div>
    <canvas id="rvStrip" width="900" height="90" title="Time against the reference along the lap: above the line you are behind. Click to find the place."></canvas>
    <div class="rvCols"><div><h4>Gates</h4><table><tr><th>Gate</th><th>Time</th><th>±</th></tr>${gateRows.map(r => `<tr><td>${r.i === R.n ? 'Finish' : r.i}</td><td>${r.t.toFixed(2)}</td><td class="${r.ref == null ? '' : r.t - r.ref <= 0 ? 'good' : 'bad'}">${r.ref == null ? '—' : fmtDelta(r.t - r.ref)}</td></tr>`).join('') || '<tr><td colspan="3">Fly a lap first.</td></tr>'}</table></div>
    <div><h4>Consistency</h4>${cons ? `<p>Over your last ${cons.laps} counted laps:</p><table><tr><th>Sector</th><th>Spread</th></tr>${cons.sectors.map((s, i) => `<tr><td>${esc((race.track.sectorNames && race.track.sectorNames[i]) || 'S' + (i + 1))}</td><td>±${s.toFixed(2)} s</td></tr>`).join('')}</table>${cons.path != null ? `<p>Off the line by ${Math.round(cons.path * 100)} cm on average.</p>` : ''}` : '<p class="hint">Fly two counted laps to see it.</p>'}
    ${theo ? `<p>Theoretical best (your best sectors): <b>${fmtLap(theo)}</b></p>` : ''}<p class="hint">Drag to turn, wheel to zoom. Green: where you gained on the reference; red: where you lost.</p></div></div>`;
  rg2ReviewStrip();
}
function rg2ReviewStrip() {
  const c = $('#rvStrip');
  if (!c) return;
  const x = c.getContext('2d'),
    D = RV.delta || [],
    W = c.width,
    H = c.height;
  x.clearRect(0, 0, W, H);
  x.fillStyle = '#0008';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = '#fff4';
  x.beginPath();
  x.moveTo(0, H / 2);
  x.lineTo(W, H / 2);
  x.stroke();
  const vals = D.filter(v => v != null),
    mx = Math.max(0.2, ...vals.map(Math.abs));
  x.lineWidth = 2;
  x.beginPath();
  let first = true;
  D.forEach((v, i) => {
    if (v == null) return;
    const px = (i / Math.max(1, D.length - 1)) * W,
      py = H / 2 - (v / mx) * (H / 2 - 6);
    if (first) x.moveTo(px, py);
    else x.lineTo(px, py);
    first = false;
  });
  x.strokeStyle = '#ffd34d';
  x.stroke();
  x.fillStyle = '#fff';
  x.font = '12px monospace';
  x.fillText(
    vals.length ? `${vals[vals.length - 1] >= 0 ? '+' : ''}${vals[vals.length - 1].toFixed(2)} s at the end` : 'No lap to compare',
    8,
    14
  );
}
function rg2ReviewFrame(dt) {
  const o = RV.orb,
    p = new THREE.Vector3(
      o.t.x + Math.sin(o.yaw) * Math.cos(o.pitch) * o.dist,
      o.t.y + Math.sin(o.pitch) * o.dist,
      o.t.z + Math.cos(o.yaw) * Math.cos(o.pitch) * o.dist
    );
  chaseCam.position.lerp(p, Math.min(1, dt * 8));
  chaseCam.lookAt(o.t);
  rgCutaway(chaseCam); // indoors: the walls and ceiling between the camera and the track step aside, as in the editor
  droneMesh.visible = false;
  RG2.g.visible = false;
  renderer.render(scene, chaseCam);
  droneMesh.visible = true;
}
{
  let drag = null;
  addEventListener('pointerdown', e => {
    if (mode !== 'rgreview' || e.target !== canvas) return;
    drag = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointermove', e => {
    if (mode !== 'rgreview' || !drag) return;
    RV.orb.yaw -= (e.clientX - drag.x) * 0.008;
    RV.orb.pitch = Math.max(0.05, Math.min(1.5, RV.orb.pitch + (e.clientY - drag.y) * 0.006));
    drag = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointerup', () => (drag = null));
  addEventListener(
    'wheel',
    e => {
      if (mode !== 'rgreview' || e.target !== canvas) return;
      RV.orb.dist = Math.max(1.5, Math.min(120, RV.orb.dist * (e.deltaY > 0 ? 1.12 : 0.89)));
    },
    { passive: true }
  );
  addEventListener(
    'keydown',
    e => {
      if (mode === 'rgreview' && e.code === 'Escape') {
        e.stopImmediatePropagation();
        rg2ReviewClose();
      }
    },
    true
  );
}
document.addEventListener('change', e => {
  if (!e.target.closest('#rgRev')) return;
  if (e.target.id === 'rvLap') RV.lapI = +e.target.value;
  if (e.target.id === 'rvRef') RV.ref = e.target.value;
  if (e.target.id === 'rvHeat') RV.heat = e.target.checked;
  rg2ReviewDraw();
});
document.addEventListener('click', e => {
  if (e.target.id === 'rvClose') rg2ReviewClose();
  if (e.target.id === 'rvStrip' && RV.Ls && RV.prof) {
    // the place on the lap: the metre clicked, its point on the line
    const r = e.target.getBoundingClientRect(),
      m = Math.round(((e.clientX - r.left) / r.width) * ((RV.delta || []).length - 1)),
      i = Math.min(RV.Ls.pos.length - 1, Math.round(m / RV.Ls.step)),
      p = RV.Ls.pos[i];
    RV.mark.position.set(p.x, p.y, p.z);
    RV.mark.visible = true;
    RV.orb.t.set(p.x, p.y, p.z);
    RV.orb.dist = Math.min(RV.orb.dist, 5);
  }
});

// ------------------------------------------------------------------ the editor: the Line tools
const LT = { on: false, tool: 'edit', g: new THREE.Group(), sel: -1, drag: null, stroke: null, fly: null, show: true };
scene.add(LT.g);
function lineBar() {
  const t = (k, l, tip) => `<button class="${LT.on && LT.tool === k ? 'on' : ''}" data-ea="line:${k}" title="${tip}">${l}</button>`,
    T = ed.track || {},
    g = (T.guide && T.guide.strength) || 'normal';
  return `<span class="edGroup">Line <button data-ea="line:gen" title="Work out a racing line from the gates (replaces a generated one)">✨ Generate</button>${t('edit', '✎ Points', "Drag the line's points (Alt: up and down); Shift-click adds one, Del removes; wheel over a point: speed, Ctrl+wheel: width")}${t('paint', '🖌 Paint', 'Draw over the line to pull it there (a soft brush)')}<button data-ea="line:fit" title="Pull the line through gates that moved">Fit to gates</button><button data-ea="line:fly" title="The bot flies the line with the real physics: where it cannot hold it, and the line ghost">👻 Fly the line</button><button data-ea="line:preview" title="Fly along the line as a pilot sees it, with the guidance">👁 Preview</button><select id="edGuide" title="Guidance pilots get by default on this track">${['beginner', 'normal', 'minimal', 'off'].map(m => `<option value="${m}" ${g === m ? 'selected' : ''}>${m[0].toUpperCase() + m.slice(1)}</option>`).join('')}</select><button class="${LT.show ? 'on' : ''}" data-ea="line:show" title="Show the line">Show</button></span>`;
}
function ltLine() {
  return RG.cleanLine(ed.track && ed.track.line);
}
function ltDraw() {
  rgClear(LT.g);
  if (mode !== 'editor' || !ed.track || !LT.show) return;
  const B = ed.B;
  if (!B) return;
  // the logical path (grey) under the line (white, speed-tinted)
  try {
    const lg = RG.logicalLine(B);
    if (lg) {
      const L0 = RG.lineSamples(lg, 0.2),
        pts = L0.pos.map(p => new THREE.Vector3(p.x, p.y, p.z));
      const l0 = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineDashedMaterial({ color: 0x888888, dashSize: 0.1, gapSize: 0.08, transparent: true, opacity: 0.6 })
      );
      l0.computeLineDistances();
      l0.userData.ownMat = true;
      LT.g.add(l0);
    }
  } catch {
    /* no route yet */
  }
  const l = ltLine();
  if (!l) return;
  const L = RG.lineSamples(l, 0.05),
    pos = [],
    col = [];
  for (let i = 0; i < L.pos.length; i++) {
    const p = L.pos[i],
      f = Math.min(1, L.v[i] / 6);
    pos.push(p.x, p.y, p.z);
    col.push(0.55 + 0.45 * f, 0.75 + 0.25 * f, 1);
  }
  if (L.loop) {
    pos.push(L.pos[0].x, L.pos[0].y, L.pos[0].z);
    col.push(col[0], col[1], col[2]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const ln = new THREE.Line(g, new THREE.LineBasicMaterial({ vertexColors: true }));
  ln.userData.ownMat = true;
  LT.g.add(ln);
  // its control points while editing
  if (LT.on && LT.tool === 'edit') {
    const geo = new THREE.SphereGeometry(0.03, 8, 6);
    l.pts.forEach((q, i) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: i === LT.sel ? 0xffd34d : 0x9fd8ff, depthTest: false }));
      m.position.set(q[0], q[1], q[2]);
      m.renderOrder = 9;
      m.userData.ltPt = i;
      m.userData.ownMat = true;
      LT.g.add(m);
    });
  }
  // where the bot could not hold the line
  if (LT.fly && LT.fly.key === rg2LineKey(ed.track, l))
    for (const f of LT.fly.fails) {
      const p = L.pos[Math.min(L.pos.length - 1, Math.round(f.s / L.step))];
      const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 10, 8),
        new THREE.MeshBasicMaterial({ color: 0xff4a3a, transparent: true, opacity: 0.7 })
      );
      m.position.set(p.x, p.y, p.z);
      m.userData.ownMat = true;
      LT.g.add(m);
    }
}
function ltSet(line, label) {
  edPush();
  ed.track.line = line;
  edRebuild();
  edPanels();
  if (label) edHint(label);
}
function ltAct(v) {
  const T = ed.track;
  if (v === 'gen') {
    const cur = ltLine();
    if (cur && cur.source === 'painted' && !confirm('Replace your painted line with a generated one?')) return;
    edHint('Working out the racing line…');
    setTimeout(() => {
      const g = RG.genLine(ed.B, { extraPrims: T.venue.kind === 'map' ? world.prims : null });
      if (!g) return edHint('No line: the route needs at least two gates');
      const ok = !g.unchecked;
      delete g.relax;
      delete g.unchecked;
      ltSet(
        g,
        ok
          ? 'Generated: it flies every gate in order and clear of things'
          : 'Generated, but it does not fly every gate cleanly: see Make raceable'
      );
    }, 30);
    return;
  }
  if (v === 'fit') {
    const cur = ltLine();
    if (!cur) return ltAct('gen');
    const f = RG.fitToGates(ed.B, cur);
    delete f.moved;
    ltSet(f, 'Line pulled through the gates');
    return;
  }
  if (v === 'show') {
    LT.show = !LT.show;
    edPanels();
    ltDraw();
    return;
  }
  if (v === 'fly') {
    const cur = ltLine() || RG.logicalLine(ed.B);
    if (!cur) return edHint('No line yet');
    edHint('The bot is flying the line…');
    setTimeout(() => {
      const f = RG.flyLine(ed.B, cur, { params, tune: { ...tune }, mapWorld: T.venue.kind === 'map' ? world : null }),
        key = rg2LineKey(T, cur);
      LT.fly = { key, fails: f ? f.fails : [], ok: f && f.ok };
      if (f && f.ok) store.set('rg.lineGhost', { key, ghost: RG.packGhost(f.frames), gates: f.gateTimes, time: f.time });
      ed.v2fly = f;
      edHint(
        f && f.ok
          ? `The bot held the line: ${fmtLap(f.time)} a lap. It is the line ghost now.`
          : `The bot could not hold the line at ${f ? f.fails.length : '?'} place${f && f.fails.length === 1 ? '' : 's'} (red): too tight at that speed for it. Slow it there (wheel over a point) or widen the way.`
      );
      ltDraw();
    }, 30);
    return;
  }
  if (v === 'preview') {
    edSaveNow();
    $('#rgEd').classList.add('hide');
    document.body.classList.remove('editing');
    rgClear(ed.extras);
    rgClear(LT.g);
    EH.grp.visible = false;
    raceStart(T, 'test', { fromEditor: true, preview: true });
    return;
  }
  if (LT.on && LT.tool === v) LT.on = false;
  else {
    LT.on = true;
    LT.tool = v;
    if (typeof GRID !== 'undefined') GRID.on = false;
    ed.place = null;
    if (!ltLine() && ed.B) ltAct('gen');
  }
  LT.sel = -1;
  edPanels();
  ltDraw();
  edHint(
    !LT.on
      ? ''
      : v === 'edit'
        ? 'Points: drag a point (Alt: up and down). Shift-click the line to add one, Del removes. Wheel over a point: its speed; Ctrl+wheel: its width.'
        : 'Paint: drag over the line to pull it where you draw.'
  );
}
const _rg2Act = edAct;
edAct = function (a) {
  const [k, v] = a.split(/:(.*)/s);
  if (k === 'line') return ltAct(v);
  if (k === 'fix') return rg2Fix(v);
  if (k === 'fixall') return rg2FixAll();
  if (k === 'raceable') {
    _rg2Act(a);
    rg2Validate(true);
    edPanels();
    return;
  }
  return _rg2Act(a);
};
const _rg2Panels = edPanels;
edPanels = function () {
  _rg2Panels();
  const bar = $('#edTopBar');
  if (bar && ed.track && !bar.querySelector('#edGuide')) {
    const sp = bar.querySelector('.sp');
    sp.insertAdjacentHTML('beforebegin', lineBar());
  }
};
const _rg2Rebuild = edRebuild;
edRebuild = function () {
  _rg2Rebuild();
  rg2Validate(false);
  ltDraw();
};
// Make raceable with the three tiers, each finding with its fix
function rg2Validate(full) {
  if (!ed.B) return;
  const T = ed.track,
    extra = T.venue.kind === 'map' ? world.prims : null;
  try {
    ed.v2 = RG.validate(ed.B, { quick: !full, extraPrims: extra, line: full ? ltLine() : null, fly: full ? ed.v2fly : null });
  } catch (err) {
    ed.v2 = null;
  }
}
const _rg2Right = edRight;
edRight = function () {
  _rg2Right();
  const V = ed.v2,
    T = ed.track;
  if (!V) return;
  const box = document.querySelector('#edRightP .edChk');
  if (!box) return;
  const ic = { error: '✗', warning: '⚠', note: 'ℹ' },
    cls = { error: 'fail', warning: 'warn', note: 'note' },
    fixL = {
      dropDeadRoute: 'Drop them',
      faceGates: 'Flip those steps',
      oneStart: 'Keep one',
      addStart: 'Place one',
      genLine: 'Generate',
      fitLine: 'Fit to gates',
      appendUnlisted: 'Add to the route',
      nameSectors: 'Name them',
      slowLine: 'Slow it there'
    };
  box.innerHTML =
    `<div class="${V.raceable ? 'pass' : 'fail'}"><b>${V.raceable ? (V.publishable ? '✓ Raceable and ready to share' : '✓ Raceable · warnings block sharing') : '✗ Not raceable yet'}</b> ${V.errors} error${V.errors === 1 ? '' : 's'}, ${V.warnings} warning${V.warnings === 1 ? '' : 's'}, ${V.notes} note${V.notes === 1 ? '' : 's'}</div>` +
    V.findings
      .map(
        f =>
          `<div class="${cls[f.tier]}" ${f.ids.length ? `data-ea="sel:${f.ids.join(',')}"` : ''}>${ic[f.tier]} ${esc(f.text)}${f.fix ? ` <button data-ea="fix:${f.fix}">${fixL[f.fix] || 'Fix'}</button>` : ''}</div>`
      )
      .join('') +
    `<div class="pass"><button data-ea="fixall" title="Fixes that move nothing more than 30 cm: mend the route, face gates, generate the line, name sectors">Fix all safe</button> ${V.estimate && V.estimate.lap ? `About ${V.estimate.lap} s a lap, difficulty ${V.estimate.difficulty} / 5` : ''}</div>`;
  // sector names
  const n = RG.sectorPlan(ed.B).length;
  if (n)
    box.insertAdjacentHTML(
      'afterend',
      `<h4>Sectors</h4><div class="edSecN">${Array.from({ length: n }, (_, i) => `<label>S${i + 1} <input data-secn="${i}" maxlength="24" value="${esc((T.sectorNames && T.sectorNames[i]) || '')}" placeholder="Sector ${i + 1}"></label>`).join('')}</div><p class="hint">A gate's "A sector ends at this gate" box sets where they end.</p>`
    );
};
function rg2Fix(fix) {
  edPush();
  const T = RG.applyFix(ed.track, fix, {
    mapWorld: ed.track.venue.kind === 'map' ? world : null,
    extraPrims: ed.track.venue.kind === 'map' ? world.prims : null,
    fails: LT.fly ? LT.fly.fails : null
  });
  ed.track = T;
  edRebuild();
  rg2Validate(true);
  edPanels();
  edHint('Fixed: ' + fix);
}
function rg2FixAll() {
  edPush();
  const r = RG.fixAllSafe(ed.track, ed.B, {
    mapWorld: ed.track.venue.kind === 'map' ? world : null,
    extraPrims: ed.track.venue.kind === 'map' ? world.prims : null
  });
  ed.track = r.track;
  edRebuild();
  rg2Validate(true);
  edPanels();
  edHint(r.done.length ? 'Fixed: ' + r.done.join(', ') : 'Nothing to fix safely');
}
document.addEventListener('change', e => {
  if (!e.target.closest('#rgEd')) return;
  if (e.target.id === 'edGuide') {
    edPush();
    ed.track.guide = {
      ...(ed.track.guide || {}),
      strength: e.target.value,
      fadeAfterLaps: (ed.track.guide && ed.track.guide.fadeAfterLaps) || 3
    };
    edSaveSoon();
    edHint('Pilots start with ' + e.target.value + ' guidance on this track');
  }
  if (e.target.dataset.secn != null) {
    const i = +e.target.dataset.secn,
      n = RG.sectorPlan(ed.B).length,
      names = Array.from({ length: n }, (_, k) => (ed.track.sectorNames && ed.track.sectorNames[k]) || '');
    names[i] = e.target.value.replace(/[^\w .,'!&()+\-]/g, '').slice(0, 24);
    ed.track.sectorNames = names;
    edSaveSoon();
  }
});
// sharing needs no errors and no warnings ("publishing needs it")
const _rg2Share = rgShare;
rgShare = async function (t) {
  const B = RG.buildTrack(t, t.venue.kind === 'map' && rgMapOk(t) ? world : null),
    V = RG.validate(B, { quick: true, line: RG.cleanLine(t.line) });
  if (!V.publishable) {
    rgFlash(
      `Not ready to share: ${V.errors} error${V.errors === 1 ? '' : 's'}, ${V.warnings} warning${V.warnings === 1 ? '' : 's'}. Open it in the editor: Make raceable shows them, with fixes.`
    );
    return;
  }
  return _rg2Share(t);
};

// ---- the line's points: pick, drag, add, remove, wheel; paint strokes
function ltScreenPick(e) {
  const l = ltLine();
  if (!l) return -1;
  const r = edRay(e),
    cam = r.cam,
    rc = canvas.getBoundingClientRect(),
    vr = edViewRects().find(q => q.cam === cam) || { x: 0, w: rc.width },
    v = new THREE.Vector3();
  let best = -1,
    bd = 14;
  l.pts.forEach((q, i) => {
    v.set(q[0], q[1], q[2]).project(cam);
    if (v.z > 1) return;
    const sx = vr.x + ((v.x + 1) / 2) * vr.w,
      sy = ((1 - v.y) / 2) * rc.height,
      d = Math.hypot(sx - (e.clientX - rc.left), sy - (e.clientY - rc.top));
    if (d < bd) {
      bd = d;
      best = i;
    }
  });
  return best;
}
// a point on the plane facing the camera through p
function ltOnPlane(e, p, vertical) {
  const r = edRay(e),
    n = new THREE.Vector3();
  r.cam.getWorldDirection(n);
  if (vertical) n.y = 0;
  else if (Math.abs(n.y) < 0.95) n.set(0, 1, 0); // move over the floor plane, Alt moves up and down
  n.normalize();
  const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(p.x, p.y, p.z)),
    hit = new THREE.Vector3();
  return r.ray.intersectPlane(pl, hit) ? hit : null;
}
canvas.addEventListener(
  'pointerdown',
  e => {
    if (mode !== 'editor' || !LT.on || e.button !== 0) return;
    const l = ltLine();
    if (!l) return;
    if (LT.tool === 'edit') {
      const i = ltScreenPick(e);
      if (e.shiftKey) {
        // add a point where the line is nearest the click (on the floor plane through it)
        const L = RG.lineSamples(l, 0.05),
          r = edRay(e).ray;
        let bi = -1,
          bd = 1e9;
        L.pos.forEach((p, k) => {
          const d = r.distanceSqToPoint(new THREE.Vector3(p.x, p.y, p.z));
          if (d < bd) {
            bd = d;
            bi = k;
          }
        });
        if (bi < 0 || bd > 0.25) return;
        e.stopImmediatePropagation();
        const seg = L.seg[bi],
          p = L.pos[bi],
          nl = JSON.parse(JSON.stringify(l));
        nl.pts.splice(seg + 1, 0, [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3), L.v[bi], L.w[bi]]);
        for (const a of nl.anchors) if (a.at > seg) a.at++;
        nl.source = 'painted';
        LT.sel = seg + 1;
        ltSet(nl, 'Point added');
        return;
      }
      if (i < 0) return;
      e.stopImmediatePropagation();
      LT.sel = i;
      edPush();
      LT.drag = { i, alt: e.altKey };
      ltDraw();
      return;
    }
    if (LT.tool === 'paint') {
      e.stopImmediatePropagation();
      const L = RG.lineSamples(l, 0.2),
        r = edRay(e).ray;
      let bi = 0,
        bd = 1e9;
      L.pos.forEach((p, k) => {
        const d = r.distanceSqToPoint(new THREE.Vector3(p.x, p.y, p.z));
        if (d < bd) {
          bd = d;
          bi = k;
        }
      });
      LT.stroke = { base: L.pos[bi], pts: [] };
      const h = ltOnPlane(e, LT.stroke.base, false);
      if (h) LT.stroke.pts.push(S.v3(h.x, LT.stroke.base.y, h.z));
    }
  },
  true
);
addEventListener('pointermove', e => {
  if (mode !== 'editor' || !LT.on) return;
  if (LT.drag) {
    const l = ed.track.line,
      q = l.pts[LT.drag.i],
      h = ltOnPlane(e, S.v3(q[0], q[1], q[2]), LT.drag.alt || e.altKey);
    if (!h) return;
    if (LT.drag.alt || e.altKey) q[1] = +Math.max(0.05, h.y).toFixed(3);
    else {
      q[0] = +h.x.toFixed(3);
      q[2] = +h.z.toFixed(3);
    }
    l.source = 'painted';
    ltDraw();
  } else if (LT.stroke) {
    const h = ltOnPlane(e, LT.stroke.base, false);
    if (h) LT.stroke.pts.push(S.v3(h.x, LT.stroke.base.y, h.z));
    // the stroke so far
    rgClear(LT.sg || (LT.sg = (() => (LT.g.add((LT.sg = new THREE.Group())), LT.sg))()));
    if (LT.stroke.pts.length > 1) {
      const sl = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(LT.stroke.pts.map(p => new THREE.Vector3(p.x, p.y, p.z))),
        new THREE.LineBasicMaterial({ color: 0xffd34d })
      );
      sl.userData.ownMat = true;
      LT.sg.add(sl);
    }
  }
});
addEventListener('pointerup', () => {
  if (mode !== 'editor') return;
  if (LT.drag) {
    LT.drag = null;
    edRebuild();
    edPanels();
  }
  if (LT.stroke) {
    const st = LT.stroke;
    LT.stroke = null;
    LT.sg = null;
    if (st.pts.length > 2) ltSet(RG.paintLine(ed.track.line, st.pts, 1), 'Painted');
    else ltDraw();
  }
});
canvas.addEventListener(
  'wheel',
  e => {
    if (mode !== 'editor' || !LT.on || LT.tool !== 'edit') return;
    const i = ltScreenPick(e);
    if (i < 0) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const q = ed.track.line.pts[i],
      up = e.deltaY < 0;
    if (e.ctrlKey) q[4] = +Math.max(0.05, Math.min(3, q[4] * (up ? 1.1 : 0.9))).toFixed(2);
    else q[3] = +Math.max(0.3, Math.min(30, q[3] * (up ? 1.08 : 0.92))).toFixed(2);
    ed.track.line.source = 'painted';
    LT.sel = i;
    edSaveSoon();
    edHint(`Point ${i + 1}: ${q[3].toFixed(1)} m/s, ${Math.round(q[4] * 100)} cm either side`);
    ltDraw();
  },
  { capture: true, passive: false }
);
addEventListener(
  'keydown',
  e => {
    if (mode !== 'editor' || !LT.on || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if ((e.code === 'Delete' || e.code === 'Backspace') && LT.tool === 'edit' && LT.sel >= 0) {
      e.stopImmediatePropagation();
      e.preventDefault();
      const l = JSON.parse(JSON.stringify(ed.track.line));
      if (l.pts.length <= 4) return edHint('A line needs at least four points');
      l.pts.splice(LT.sel, 1);
      l.anchors = l.anchors.map(a => ({ ...a, at: a.at > LT.sel ? a.at - 1 : Math.min(a.at, l.pts.length - 1) }));
      l.source = 'painted';
      LT.sel = -1;
      ltSet(l, 'Point removed');
    }
    if (e.code === 'Escape') {
      e.stopImmediatePropagation();
      e.preventDefault();
      if (LT.sel >= 0) LT.sel = -1;
      else LT.on = false;
      edPanels();
      ltDraw();
    }
  },
  true
);
// leaving the editor hides the line tools' drawings
const _rg2EdClose = edClose;
edClose = function (...a) {
  LT.on = false;
  rgClear(LT.g);
  return _rg2EdClose(...a);
};

// the sample tracks already given to pilots get their racing lines once (a copy that was changed keeps none unless the line still
// flies every gate on it); done a few seconds after start-up, out of the way
setTimeout(() => {
  if (store.get('rg.lines', false)) return;
  try {
    const all = rgTracks();
    for (const t of Object.values(all)) {
      if (!t || t.line) continue;
      const l = RG.cleanLine(RG.SAMPLE_LINES[RG.sampleKey(t)]);
      if (!l) continue;
      try {
        if (RG.lineCheck(RG.buildTrack(RG.cleanTrack(t)), l).ok) t.line = l;
      } catch {
        /* a track that does not build: left alone */
      }
    }
    store.set('rg.tracks', all);
  } catch {
    /* nothing stored */
  }
  store.set('rg.lines', true);
}, 4000);
window.__pw.rg2 = {
  RG2,
  RV,
  LT,
  rewind: rg2Rewind,
  practice: rg2Practice,
  review: rg2ReviewOpen,
  lineAct: ltAct,
  frame: rg2Frame,
  track: () => race.track,
  race: () => race,
  mode: () => mode,
  ed: () => ed
};
