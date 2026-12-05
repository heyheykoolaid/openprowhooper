// RaceGOW: knowing which gate is next (owner, 2026-12-05: "its flow isn't very intuitive … especially when knowing what gate to go
// to next"; docs/DESIGN-LOG.md). Loaded after rgrace.js; wraps the race functions the same way. What it adds while racing:
//   1. the next opening is a faint cyan "ghost": a thin glowing outline, a see-through film with slow scan lines, and the
//      structure dims a little; the opening after it is outlined very faintly;
//   2. faint outlines drift through the next opening the way it is flown; from the wrong side a red cross says "other side";
//   3. a tick (rising through the lap) and a small "4 / 15" on every gate taken;
//   4. a faint dotted trail from the next gate to the one after (Overlays -> Trail);
//   5. help that grows when lost: no gate for NX_LOST seconds and the edge arrow grows and a thread runs from the quad to the gate.
// Owner after the first look (2026-12-05): the lit gate and trail were "way too strong and intrusive", the gate should be "a bit
// more sci-fi ghosty"; the gate numbers and Show me the lap (the camera riding the line: "way too fast") were taken out.
// All of it is drawn only: the judge and the timing are untouched.

const NX_CYAN = 0x38f0f0,
  NX_GHOST = 0x4fb4e6,
  NX_AFTER = 0xc79bff,
  NX_LOST = 5;
const NX = {
  g: new THREE.Group(), // the lit gate, the one after, the flow, the thread
  cur: -2,
  flow: [],
  d: null,
  c: null,
  both: false,
  since: 0,
  x: null,
  lostPts: null,
  tick: 0
};
scene.add(NX.g);
// defaults for the Overlays panel (its click handler toggles any boolean it finds here)
RG2_OV_DEF.focus = true;
RG2_OV_DEF.thread = true;
if (race.opts.ov.focus == null) race.opts.ov.focus = true;
if (race.opts.ov.thread == null) race.opts.ov.thread = true;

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
function nxGate(st, mat, r, glow) {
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
      if (glow) m.layers.enable(1);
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
let nxDotTex = null;
function nxDots(n, color, size) {
  if (!nxDotTex) {
    const [c, g] = cnv(32, 32),
      gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 32, 32);
    nxDotTex = tex(c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const p = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ map: nxDotTex, color, size, sizeAttenuation: true, transparent: true, opacity: 0.75, depthWrite: false })
  );
  p.userData.ownMat = true;
  p.frustumCulled = false;
  return p;
}
// a curve from a (leaving along da) to b (arriving along db), n points
function nxCurve(pts, a, da, b, db) {
  const n = pts.count,
    L = Math.max(0.3, Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) * 0.7),
    m0 = da ? S.mul(da, L) : S.sub(b, a),
    m1 = db ? S.mul(db, L) : S.sub(b, a);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1),
      u2 = u * u,
      u3 = u2 * u,
      h0 = 2 * u3 - 3 * u2 + 1,
      h1 = u3 - 2 * u2 + u,
      h2 = -2 * u3 + 3 * u2,
      h3 = u3 - u2;
    pts.setXYZ(
      i,
      h0 * a.x + h1 * m0.x + h2 * b.x + h3 * m1.x,
      h0 * a.y + h1 * m0.y + h2 * b.y + h3 * m1.y,
      h0 * a.z + h1 * m0.z + h2 * b.z + h3 * m1.z
    );
  }
  pts.needsUpdate = true;
}
function nxMat(color, opacity, solid) {
  return new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: solid ? THREE.NormalBlending : THREE.AdditiveBlending
  });
}
// the ghost film across an opening: one see-through sheet per cell (or a disc), slow scan lines drifting up it
let nxFilmMat = null;
function nxFilm(st) {
  if (!nxFilmMat) {
    const [cv, g] = cnv(8, 64);
    g.clearRect(0, 0, 8, 64);
    for (let y = 0; y < 64; y++) {
      const a = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin((y / 64) * Math.PI * 2 * 4), 3);
      g.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      g.fillRect(0, y, 8, 1);
    }
    const t = tex(cv);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    nxFilmMat = new THREE.MeshBasicMaterial({
      map: t,
      color: NX_CYAN,
      transparent: true,
      opacity: 0.07,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending
    });
  }
  const c = RG.stepCentre(st),
    pos = [],
    uv = [];
  for (const cp of st.cps) {
    const P = (x, y) => S.sub(S.add(cp.o, S.add(S.mul(cp.right, x * cp.s), S.mul(cp.up, y * cp.s))), c),
      polys = [];
    if (cp.circle) {
      const { cx, cy, r } = cp.circle,
        ring = [];
      for (let i = 0; i < 28; i++) ring.push([cx + Math.cos((i / 28) * Math.PI * 2) * r, cy + Math.sin((i / 28) * Math.PI * 2) * r]);
      polys.push(ring);
    } else for (const poly of cp.polys || [cp.poly]) polys.push(poly);
    for (const poly of polys)
      for (let i = 1; i + 1 < poly.length; i++)
        for (const q of [poly[0], poly[i], poly[i + 1]]) {
          const v = P(q[0], q[1]);
          pos.push(v.x, v.y, v.z);
          uv.push(q[0] * cp.s, q[1] * cp.s * 1.6); // ~6 scan lines a metre
        }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
  const m = new THREE.Mesh(geo, nxFilmMat);
  m.position.set(c.x, c.y, c.z);
  m.frustumCulled = false;
  return m;
}
// rebuild for step nI (the gate owed)
function nxBuild(nI) {
  rgClear(NX.g);
  NX.flow = [];
  NX.cur = nI;
  NX.lostPts = null;
  NX.thread = NX.after = NX.main = NX.halo = NX.film = null;
  if (nI < 0 || !race.B) return;
  const seq = race.B.seq,
    st = seq[nI],
    st2 = seq.length > 2 ? seq[(nI + 1) % seq.length] : null,
    c = RG.stepCentre(st),
    d = nxDir(st);
  NX.c = c;
  NX.d = d;
  // a thin shell just over the pipe, a wide and very faint halo round it, and the film: no bloom, all additive
  const main = nxGate(st, nxMat(NX_GHOST, 0.8, true), 0.017, true); // covers the pipe's own colour
  main.userData.mat = main.children[0] && main.children[0].material;
  NX.g.add(main);
  NX.main = main;
  const halo = nxGate(st, nxMat(NX_CYAN, 0.1), 0.05, false);
  halo.userData.mat = halo.children[0] && halo.children[0].material;
  NX.g.add(halo);
  NX.halo = halo;
  NX.film = nxFilm(st);
  NX.g.add(NX.film);
  // the flow: three fainter copies sliding through and shrinking
  for (let k = 0; k < 3; k++) {
    const f = nxGate(st, nxMat(NX_CYAN, 0), 0.008, false);
    f.userData.mat = f.children[0] && f.children[0].material;
    NX.g.add(f);
    NX.flow.push(f);
  }
  // the gate after, and the thread to it
  if (st2 && RG.stepCentre(st2)) {
    const c2 = RG.stepCentre(st2),
      d2 = nxDir(st2);
    if (Math.hypot(c2.x - c.x, c2.y - c.y, c2.z - c.z) > 0.05 || st2.cps[0] !== st.cps[0]) {
      const aft = nxGate(st2, nxMat(NX_AFTER, 0.16), 0.015, false);
      NX.g.add(aft);
      NX.after = aft;
    }
    const th = nxDots(14, NX_AFTER, 0.034);
    th.material.opacity = 0.38;
    th.material.blending = THREE.AdditiveBlending;
    nxCurve(th.geometry.attributes.position, c, d, c2, d2);
    NX.g.add(th);
    NX.thread = th;
  }
  // the thread from the quad when lost
  NX.lostPts = nxDots(22, NX_CYAN, 0.04);
  NX.lostPts.visible = false;
  NX.g.add(NX.lostPts);
  if (!NX.x) {
    NX.x = nxCross(); // the "other side" cross: made once
    scene.add(NX.x);
  }
}
let nxCrossTex = null;
function nxCross() {
  if (!nxCrossTex) {
    const [c, g] = cnv(128, 128);
    g.lineCap = 'round';
    for (const [w, col] of [
      [22, 'rgba(40,0,0,0.85)'],
      [12, '#ff4a4a']
    ]) {
      g.strokeStyle = col;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(30, 30);
      g.lineTo(98, 98);
      g.moveTo(98, 30);
      g.lineTo(30, 98);
      g.stroke();
    }
    nxCrossTex = tex(c);
  }
  const s = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nxCrossTex, transparent: true, depthTest: false, depthWrite: false, sizeAttenuation: false })
  );
  s.userData.ownMat = false;
  s.renderOrder = 999;
  s.scale.set(0.06, 0.06, 1);
  s.visible = false;
  return s;
}
// ------------------------------------------------------------------ every frame
function nxTick(dt) {
  const R = race.R,
    OV = rg2Ov(),
    on = race.on && R && !R.done && OV.focus !== false && race.opts.panel !== false && mode !== 'rgreview';
  NX.g.visible = !!on;
  const ar = $('#rgArrow');
  if (!on) {
    if (ar) ar.classList.remove('lost');
    if (NX.x) NX.x.visible = false;
    return;
  }
  const nI = R.on ? R.next : 0;
  if (nI !== NX.cur) nxBuild(nI);
  const c = NX.c,
    d = NX.d,
    now = performance.now() / 1000;
  // 2. the flow through the opening
  NX.flow.forEach((f, k) => {
    const u = (now * 0.45 + k / 3) % 1,
      s = d ? -0.5 + u * 0.8 : 0,
      sc = 0.94 - 0.44 * u;
    f.position.set(c.x + (d ? d.x * s : 0), c.y + (d ? d.y * s : 0), c.z + (d ? d.z * s : 0));
    f.scale.setScalar(sc);
    if (f.userData.mat) f.userData.mat.opacity = Math.sin(Math.PI * u) * 0.22;
  });
  // a slow breath with a faint flicker; the film's scan lines drift up
  const br = 0.5 + 0.5 * Math.sin(now * 1.7),
    fl = Math.sin(now * 23) * Math.sin(now * 7.3) > 0.82 ? 0.75 : 1;
  if (NX.main && NX.main.userData.mat) NX.main.userData.mat.opacity = (0.66 + 0.2 * br) * fl;
  if (NX.halo && NX.halo.userData.mat) NX.halo.userData.mat.opacity = (0.07 + 0.05 * br) * fl;
  if (nxFilmMat) {
    nxFilmMat.opacity = (0.07 + 0.04 * br) * fl;
    nxFilmMat.map.offset.y = -now * 0.12;
  }
  if (NX.thread) NX.thread.visible = OV.thread !== false;
  // the wrong side: a red cross where the marker would be
  const rel = S.sub(drone.pos, c),
    dist = Math.hypot(rel.x, rel.y, rel.z),
    wrong = !!d && S.dot(rel, d) > 0.12 && dist < 6;
  if (NX.x) {
    NX.x.visible = wrong && dist > 0.35;
    NX.x.position.set(c.x, c.y, c.z);
    if (wrong && RGR.mk) RGR.mk.visible = false;
  }
  if (NX.main && NX.main.userData.mat) NX.main.userData.mat.color.setHex(wrong ? 0xff6a5a : NX_GHOST);
  if (NX.halo && NX.halo.userData.mat) NX.halo.userData.mat.color.setHex(wrong ? 0xff6a5a : NX_CYAN);
  if (NX.film) NX.film.visible = !wrong;
  // 6. lost: no gate for a while
  const flying = drone.armed && !drone.crashed && !race.pad;
  if (flying) NX.since += dt;
  const lost = flying && NX.since > NX_LOST;
  if (ar) ar.classList.toggle('lost', lost);
  if (NX.lostPts) {
    NX.lostPts.visible = lost && dist > 1.5;
    if (NX.lostPts.visible) {
      const fw = drone.fwd ? drone.fwd() : null,
        a = S.add(drone.pos, fw ? S.mul(fw, 0.9) : S.v3()),
        b = d ? S.add(c, S.mul(d, -0.25)) : c;
      nxCurve(NX.lostPts.geometry.attributes.position, a, null, b, d);
      NX.lostPts.material.opacity = 0.55 + 0.3 * Math.sin(now * 5);
    }
  }
  if (RGR.mk) RGR.mk.scale.setScalar(lost ? 0.085 + 0.02 * Math.sin(now * 6) : 0.07);
  // the gate pop
  if (NX.tick > 0) {
    NX.tick -= dt;
    const el = $('#rgGatePop');
    if (el) {
      el.style.opacity = Math.max(0, Math.min(1, NX.tick / 0.35));
      if (NX.tick <= 0) el.style.display = 'none';
    }
  }
}

// ------------------------------------------------------------------ 3. a tick and a pop on every gate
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
  NX.since = 0;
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
const _nxGlow = rgrGlow;
rgrGlow = function (on) {
  _nxGlow(on);
  if (!on || rg2Ov().focus === false) return;
  // the structure steps back a little so the ghost gate reads against it
  for (const [k, m] of Object.entries(RGM))
    if (k.startsWith('rgPvc') && m.color) {
      m.color.multiplyScalar(0.78);
      if (m.emissive) m.emissive.multiplyScalar(0.78);
    }
};
const _nxStart = raceStart;
raceStart = function (track, rmode, opts = {}) {
  _nxStart(track, rmode, opts);
  NX.cur = -2;
  NX.since = 0;
  if (!race.on || !race.B) return;
};
const _nxOff = raceOff;
raceOff = function () {
  _nxOff();
  rgClear(NX.g);
  NX.cur = -2;
  const ar = $('#rgArrow'),
    pop = $('#rgGatePop');
  if (ar) ar.classList.remove('lost');
  if (pop) pop.style.display = 'none';
};
const _nxRespawn = raceRespawn;
raceRespawn = function () {
  _nxRespawn();
  NX.since = 0;
  NX.cur = -2;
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
// the Overlays panel: the lit gate, gate numbers, Show me the lap
const _nxOvRender = rg2OvRender;
rg2OvRender = function () {
  _nxOvRender();
  const box = document.querySelector('#rgOv .rgOvBox');
  if (!box || box.querySelector('[data-nx]')) return;
  const OV = rg2Ov(),
    hint = box.querySelector('p.hint');
  const div = document.createElement('div');
  div.innerHTML = `<b>Next gate</b> <button class="${OV.focus !== false ? 'on' : ''}" data-rgov="focus" title="The next opening glows faintly, the way through it flows, the gate after is outlined">Ghost gate</button><button class="${OV.thread !== false ? 'on' : ''}" data-rgov="thread" title="A faint dotted trail from the next gate to the one after">Trail</button>`;
  box.insertBefore(div, hint);
};

window.__pw.nx = { NX, edges: nxEdges, dir: nxDir };
