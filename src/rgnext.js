// RaceGOW: a cyan rim on the judged opening. The course ribbon lives in rgguide.js.
const NX = { g: new THREE.Group(), cur: -2, tick: 0, phase: 0 };
scene.add(NX.g);

const nxV = p => new THREE.Vector3(p.x, p.y, p.z);
// the outline of an opening: the outer edges of its cells (shared edges cancel), or a ring
function nxEdges(cp) {
  const P = (x, y) => S.add(cp.o, S.add(S.mul(cp.right, x * cp.s), S.mul(cp.up, y * cp.s))),
    out = [];
  if (cp.circle) {
    const { cx, cy, r } = cp.circle,
      n = 28;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2,
        b = ((i + 1) / n) * Math.PI * 2;
      out.push([P(cx + Math.cos(a) * r, cy + Math.sin(a) * r), P(cx + Math.cos(b) * r, cy + Math.sin(b) * r)]);
    }
    return out;
  }
  const k = q => Math.round(q[0] * 1000) + ',' + Math.round(q[1] * 1000),
    E = new Map();
  for (const poly of cp.polys || [cp.poly])
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i],
        b = poly[(i + 1) % poly.length],
        ka = k(a),
        kb = k(b);
      if (E.has(kb + '|' + ka)) E.delete(kb + '|' + ka);
      else if (E.has(ka + '|' + kb)) E.delete(ka + '|' + kb);
      else E.set(ka + '|' + kb, [a, b]);
    }
  for (const [a, b] of E.values()) out.push([P(a[0], a[1]), P(b[0], b[1])]);
  return out;
}
// a step's outline as tubes round its centre (so it can be scaled and slid along the way through)
function nxGate(st, mat, r) {
  const c = RG.stepCentre(st),
    g = new THREE.Group(),
    up = new THREE.Vector3(0, 1, 0);
  for (const cp of st.cps)
    for (const [a, b] of nxEdges(cp)) {
      const A = nxV(a),
        B = nxV(b),
        L = A.distanceTo(B);
      if (L < 1e-4) continue;
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, L + r * 1.4, 8, 1), mat);
      m.position.copy(A).add(B).multiplyScalar(0.5).sub(nxV(c));
      m.quaternion.setFromUnitVectors(up, B.clone().sub(A).normalize());
      g.add(m);
    }
  if (g.children[0]) g.children[0].userData.ownMat = true; // one material for the whole outline
  g.position.set(c.x, c.y, c.z);
  return g;
}
// which way a step is flown (null: either way)
function nxDir(st) {
  const cp = st.cps[0];
  if (cp.both) return null;
  return S.mul(cp.fwd, st.rev ? -1 : 1);
}
function nxTick(dt) {
  const R = race.R, ov = rg2Ov();
  const on = race.on && R && !R.done && mode !== 'rgreview' &&
    race.opts.panel !== false && ov.flow !== 'off';
  NX.g.visible = !!on;
  const ar = $('#rgArrow');
  if (ar && (!on || ov.flow !== 'full')) ar.style.display = 'none';
  if (on) {
    const i = R.on ? R.next : 0;
    const st = race.B.seq[i];
    if (i !== NX.cur || NX.track !== race.B) {
      rgClear(NX.g);
      NX.track = race.B;
      NX.cur = i;
      NX.mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false });
      NX.g.add(nxGate(st, NX.mat, 0.024));
      NX.c = RG.stepCentre(st);
      NX.d = nxDir(st);
    }
    const rel = S.sub(drone.pos, NX.c), dist = Math.hypot(rel.x, rel.y, rel.z);
    const wrong = NX.d && S.dot(rel, NX.d) > 0.12 && dist < 2;
    NX.mat.color.setHex(wrong ? 0xff9860 : 0x00deff);
    NX.phase = (NX.phase + dt * 2 * Math.PI / 1.6) % (2 * Math.PI);
    const pulse = wrong ? 1 : 0.95 + 0.05 * Math.cos(NX.phase);
    NX.mat.opacity = Math.min(1, ov.dim) * pulse * Math.min(1, dist / 0.55);
  }
  if (NX.tick > 0) {
    NX.tick -= dt;
    const el = $('#rgGatePop');
    if (el) {
      el.style.opacity = Math.max(0, Math.min(1, NX.tick / 0.35));
      if (NX.tick <= 0) el.style.display = 'none';
    }
  }
}

function nxBlip(f, d, vol) {
  if (typeof actx === 'undefined' || !actx) return;
  const out = window._master || actx.destination;
  try {
    const o = actx.createOscillator(),
      g = actx.createGain(),
      t = actx.currentTime;
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(f * 1.5, t + d);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime((window._master ? 0.5 : 0.08) * (vol || 1), t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + d + 0.02);
  } catch {
    /* no sound */
  }
}
function nxGateFx(e) {
  const R = race.R;
  if (!R || !['start', 'gate', 'lap'].includes(e.type)) return;
  const n = R.n,
    i = e.type === 'gate' ? e.i : 0;
  if (e.type === 'lap') {
    nxBlip(880, 0.09);
    setTimeout(() => nxBlip(1320, 0.16), 90);
  } else nxBlip(440 * Math.pow(2, i / Math.max(1, n)), 0.07, e.invalid ? 0.5 : 1);
  if (e.type === 'gate') {
    let el = $('#rgGatePop');
    if (!el) {
      el = document.createElement('div');
      el.id = 'rgGatePop';
      $('#rgHud').appendChild(el);
    }
    el.textContent = `✓ ${i} / ${n - (race.B.loop ? 0 : 1)}`;
    el.style.display = 'block';
    NX.tick = 0.7;
  }
}

// ------------------------------------------------------------------ wrapping the race
const _nxOff = raceOff;
raceOff = function () {
  _nxOff();
  rgClear(NX.g);
  NX.cur = -2;
  NX.track = NX.mat = null;
  const pop = $('#rgGatePop');
  if (pop) pop.style.display = 'none';
};
const _nxEvent = raceEvent;
raceEvent = function (e) {
  _nxEvent(e);
  nxGateFx(e);
};
const _nxVis = raceVisuals;
raceVisuals = function (dt) {
  _nxVis(dt);
  nxTick(dt || 0.016);
};
window.__pw.nx = { NX, edges: nxEdges, dir: nxDir };
