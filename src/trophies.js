// Trophies in 3D (bob, 2026-12-25: "I want the trophies to feel more meaningful and people to be stoked to earn one").
// Every trophy is a small three.js model built here from code, lit in a made-up studio and engraved with what it was won for. `trArt`
// gives its picture for a page (drawn once by a renderer of its own, never while flying), `trOpen` shows it full size to turn round,
// `trCheck` unveils the ones this pilot has not seen yet. Drawn only: who wins what is decided in boards.js, showcase.js and rgrace.js.
// Kinds: season (a month's top three on a map), event (a weekly event's top three), medal (RaceGOW lap medals), five / gold5 / tour
// (RaceGOW cups), kwad, verified, debut.
const TR = { art: new Map(), want: new Map(), queue: [], view: null, busy: 0 };
const TR_PLACE = ['', '1ST PLACE', '2ND PLACE', '3RD PLACE'];
const TR_METAL = {
  gold: { hi: 0xffc848, lo: 0xc98516, ink: '#3b2300', plate: ['#fff0b4', '#e6ac38', '#fbdc86'], glow: '#ffcf5a' },
  silver: { hi: 0xe6eef8, lo: 0x8d9db2, ink: '#172230', plate: ['#ffffff', '#aebccd', '#e8eff7'], glow: '#bfe0ff' },
  bronze: { hi: 0xf0955a, lo: 0xb2582c, ink: '#2e1205', plate: ['#ffd2ad', '#bd6c3a', '#f0ae80'], glow: '#ff9a5c' },
  steel: { hi: 0xcfe9ff, lo: 0x6f8ba6, ink: '#0b2030', plate: ['#f3fbff', '#9dbbd2', '#dcecf8'], glow: '#4ff3ff' }
};
// a lap medal is gold, silver or bronze, not a place
const trRank = a => (a.tro.kind === 'medal' || a.tro.kind === 'badge' ? a.detail : TR_PLACE[a.tro.place]) || '';
const trBy = a => a.tro.by || (a.own && pilotName()) || a.detail;
// how big a moment it is (1 the biggest): the place, or for a trick badge its tier
const trBig = o => (o.kind === 'badge' ? (o.tier >= 4 ? 1 : 4 - o.tier) : o.place || 1);
const trPlaceMetal = p => ['gold', 'gold', 'silver', 'bronze'][p] || 'gold';

// ---------------------------------------------------------------- the workshop: materials and shapes
function trMats(metal) {
  const m = TR_METAL[metal] || TR_METAL.gold;
  const std = o => new THREE.MeshStandardMaterial(o);
  return {
    m,
    hi: std({ color: m.hi, metalness: 1, roughness: 0.13, envMapIntensity: 1.25, side: THREE.DoubleSide }),
    lo: std({ color: m.lo, metalness: 1, roughness: 0.36, envMapIntensity: 1.1, side: THREE.DoubleSide }),
    black: new THREE.MeshPhysicalMaterial({
      color: 0x090a10,
      metalness: 0.1,
      roughness: 0.3,
      clearcoat: 0.5,
      clearcoatRoughness: 0.08,
      envMapIntensity: 0.6
    }),
    num: std({
      color: metal === 'steel' ? 0xffffff : m.plate[0],
      metalness: 0.35,
      roughness: 0.3,
      emissive: m.plate[1],
      emissiveIntensity: 0.25
    }),
    dark: std({ color: 0x15171f, metalness: 0.7, roughness: 0.35 }),
    enamel: c =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        metalness: 0,
        roughness: 0.32,
        clearcoat: 0.35,
        clearcoatRoughness: 0.08,
        envMapIntensity: 0.45
      }),
    glow: (c, k = 1.6) => std({ color: 0x111111, emissive: c, emissiveIntensity: k, roughness: 0.4 }),
    gem: c =>
      new THREE.MeshPhysicalMaterial({
        color: c,
        metalness: 0.55,
        roughness: 0.06,
        clearcoat: 0.5,
        envMapIntensity: 1.1,
        emissive: c,
        emissiveIntensity: 0.22,
        flatShading: true
      })
  };
}
function trMesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const o = new THREE.Mesh(geo, mat);
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  o.castShadow = o.receiveShadow = true;
  return o;
}
// a slab lying flat with rounded corners and a bevelled edge, its bottom at y
function trSlab(w, d, h, r, mat, y) {
  const s = new THREE.Shape(),
    a = w / 2,
    b = d / 2,
    bv = Math.min(0.035, h * 0.3);
  s.moveTo(-a + r, -b);
  s.lineTo(a - r, -b).quadraticCurveTo(a, -b, a, -b + r);
  s.lineTo(a, b - r).quadraticCurveTo(a, b, a - r, b);
  s.lineTo(-a + r, b).quadraticCurveTo(-a, b, -a, b - r);
  s.lineTo(-a, -b + r).quadraticCurveTo(-a, -b, -a + r, -b);
  const g = new THREE.ExtrudeGeometry(s, { depth: h - 2 * bv, bevelThickness: bv, bevelSize: bv, bevelSegments: 4, curveSegments: 10 });
  g.rotateX(-Math.PI / 2);
  return trMesh(g, mat, 0, y + bv, 0);
}
// a flat shape from [x, y] points, standing up and `t` thick, its middle at z 0
function trPlate(pts, t, mat, bevel = 0.02, holes = []) {
  const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1])));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(p => new THREE.Vector2(p[0], p[1]))));
  const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 12 });
  g.translate(0, 0, -t / 2);
  return trMesh(g, mat);
}
const trLathe = (pts, mat, n = 72) =>
  trMesh(
    new THREE.LatheGeometry(
      pts.map(p => new THREE.Vector2(p[0], p[1])),
      n
    ),
    mat
  );
// a flat band swept along a path: at(u) gives { p, n (out of the band's face), w (half width) }, the band's width runs along `side`
function trBand(at, side, steps, t, mat) {
  const pos = [],
    idx = [];
  for (let i = 0; i <= steps; i++) {
    const { p, n, w } = at(i / steps);
    for (const [a, b] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1]
    ])
      pos.push(p.x + side.x * a * w + n.x * b * t, p.y + side.y * a * w + n.y * b * t, p.z + side.z * a * w + n.z * b * t);
  }
  // each of the four faces has its own corners, so the edges stay crisp
  const P = [];
  for (let f = 0; f < 4; f++) {
    const base = P.length / 3;
    for (let i = 0; i <= steps; i++) for (const c of [f, (f + 1) % 4]) P.push(...pos.slice((i * 4 + c) * 3, (i * 4 + c) * 3 + 3));
    for (let i = 0; i < steps; i++) {
      const a = base + i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return trMesh(g, mat);
}
// the whoop: four ducts with their props, a canopy and a camera; about 1.1 across, nose toward +z
function trWhoop(M, accent) {
  const g = new THREE.Group(),
    ring = [
      [0.225, -0.06],
      [0.262, -0.06],
      [0.27, 0],
      [0.262, 0.065],
      [0.225, 0.075],
      [0.216, 0.03],
      [0.225, -0.06]
    ];
  for (const x of [-1, 1])
    for (const z of [-1, 1]) {
      const d = new THREE.Group();
      d.position.set(x * 0.272, 0, z * 0.272);
      d.add(trLathe(ring, M.hi, 48));
      d.add(trMesh(new THREE.CylinderGeometry(0.05, 0.058, 0.09, 20), M.dark, 0, -0.01, 0));
      d.add(trMesh(new THREE.SphereGeometry(0.036, 16, 10), M.hi, 0, 0.045, 0));
      for (let k = 0; k < 3; k++) {
        const b = trPlate(
          [
            [0.03, -0.018],
            [0.12, -0.045],
            [0.2, -0.03],
            [0.207, 0.012],
            [0.12, 0.028],
            [0.03, 0.018]
          ],
          0.004,
          accent,
          0.003
        );
        b.rotation.x = -Math.PI / 2 + 0.3;
        const h = new THREE.Group();
        h.rotation.y = (k * Math.PI * 2) / 3 + x * 0.5 + z;
        h.position.y = 0.035;
        h.add(b);
        d.add(h);
      }
      for (let k = 0; k < 3; k++) {
        const a = (k * Math.PI * 2) / 3 + Math.atan2(z, x);
        d.add(trMesh(new THREE.BoxGeometry(0.2, 0.016, 0.02), M.lo, Math.cos(a) * 0.13, -0.045, Math.sin(a) * 0.13, 0, -a, 0));
      }
      g.add(d);
    }
  g.add(trMesh(new THREE.BoxGeometry(0.24, 0.05, 0.4), M.dark, 0, -0.05, 0));
  const c = trMesh(new THREE.SphereGeometry(0.17, 32, 20), M.hi, 0, 0.05, 0.02);
  c.scale.set(0.82, 0.95, 1.22);
  g.add(c);
  g.add(trMesh(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 24), M.dark, 0, 0.09, 0.2, Math.PI / 2 - 0.35, 0, 0));
  g.add(trMesh(new THREE.SphereGeometry(0.05, 20, 14), M.lens || (M.lens = M.glow(0x39e8ff, 0.9)), 0, 0.105, 0.24));
  return g;
}
// put a model's middle (not its own origin) at a point, so that it stays there whichever way the trophy is turned
function trCentre(o, x, y, z) {
  o.position.set(0, 0, 0);
  o.updateMatrixWorld(true);
  const c = new THREE.Box3().setFromObject(o, true).getCenter(new THREE.Vector3());
  o.position.set(x - c.x, y - c.y, z - c.z);
}
// and bring it forward until nothing of it is behind z
function trClear(o, z) {
  o.updateMatrixWorld(true);
  const b = new THREE.Box3().setFromObject(o, true);
  if (b.min.z < z) o.position.z += z - b.min.z;
}
// a laurel branch curving up one side (side -1 left, 1 right), its foot at the origin
function trLaurel(M, side, R, n = 11) {
  const g = new THREE.Group(),
    leaf = new THREE.SphereGeometry(1, 14, 10);
  const at = a => new THREE.Vector3(side * Math.sin(a) * R, R - Math.cos(a) * R, 0);
  const curve = new THREE.CatmullRomCurve3(Array.from({ length: 14 }, (_, i) => at(0.12 + (i / 13) * 2.3)));
  g.add(trMesh(new THREE.TubeGeometry(curve, 48, 0.016, 8), M.lo));
  for (let i = 0; i < n; i++) {
    const a = 0.3 + (i / (n - 1)) * 2.12,
      s = 1 - 0.45 * (i / (n - 1));
    for (const o of [-1, 1]) {
      const l = trMesh(leaf, M.hi);
      l.scale.set(0.05 * s, 0.155 * s, 0.022);
      l.position.copy(at(a)).add(new THREE.Vector3(side * Math.sin(a), -Math.cos(a), 0).multiplyScalar(o * 0.075 * s));
      l.position.z = o * 0.035;
      l.rotation.set(0, o * 0.5, side * (a - Math.PI / 2 - o * 0.5));
      g.add(l);
    }
  }
  return g;
}
function trStar(r, k = 0.45, n = 5) {
  return Array.from({ length: n * 2 }, (_, i) => {
    const a = Math.PI / 2 + (i * Math.PI) / n,
      q = i % 2 ? r * k : r;
    return [Math.cos(a) * q, Math.sin(a) * q];
  });
}
const trRect = (w, h, y = 0) => [
  [-w / 2, y - h / 2],
  [w / 2, y - h / 2],
  [w / 2, y + h / 2],
  [-w / 2, y + h / 2]
];
function trCanvas(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function trFit(x, text, max, size, font) {
  do x.font = font.replace('$', size);
  while (x.measureText(text).width > max && --size > 12);
  return size;
}
// the engraved plate: what was won, where, when and by whom (plain canvas text, so a pilot's name can never be markup)
function trPlaque(M, o, w, h, y, z) {
  const tex = trCanvas(1024, Math.round((1024 * h) / w), (x, W, H) => {
    const g = x.createLinearGradient(0, 0, W, H);
    M.m.plate.forEach((c, i) => g.addColorStop(i / 2, c));
    x.fillStyle = g;
    x.fillRect(0, 0, W, H);
    x.globalAlpha = 0.06;
    for (let i = 0; i < H; i += 3) {
      x.fillStyle = i % 2 ? '#000' : '#fff';
      x.fillRect(0, i, W, 1);
    }
    x.globalAlpha = 1;
    x.strokeStyle = M.m.ink;
    x.lineWidth = 5;
    x.strokeRect(16, 16, W - 32, H - 32);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    const L = [
      [o.head, 0.36, 'bold $px Bungee, Impact, sans-serif'],
      [o.line, 0.21, '900 $px system-ui, sans-serif'],
      [o.by || o.foot, 0.17, '700 $px system-ui, sans-serif']
    ].filter(l => l[0]);
    const sum = L.reduce((a, l) => a + l[1], 0) * 1.12;
    let at = 0.5 - sum / 2;
    for (const [text, k, font] of L) {
      const t = String(text);
      trFit(x, t, W - 90, Math.round(H * k), font);
      at += k * 0.56;
      x.fillStyle = 'rgba(255,255,255,.55)';
      x.fillText(t, W / 2, H * at + 3);
      x.fillStyle = M.m.ink;
      x.fillText(t, W / 2, H * at);
      at += k * 0.56;
    }
  });
  const g = new THREE.Group();
  g.add(trMesh(new THREE.BoxGeometry(w + 0.05, h + 0.05, 0.03), M.hi, 0, y, z));
  g.add(
    trMesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.4, envMapIntensity: 0.7 }),
      0,
      y,
      z + 0.018
    )
  );
  return g;
}
// black lacquer steps with a metal line round each; returns the height of the top
function trBase(g, M, o, steps, w = 1.9) {
  let y = 0;
  g.add(trSlab(w + 0.12, w * 0.62 + 0.12, 0.09, 0.1, M.lo, y));
  y += 0.09;
  g.add(trSlab(w, w * 0.62, 0.52, 0.08, M.black, y));
  g.add(trPlaque(M, o, w * 0.82, 0.4, y + 0.26, w * 0.31 + 0.035 + 0.012));
  y += 0.52;
  for (let i = 1; i <= steps; i++) {
    const k = 1 - i * 0.17;
    g.add(trSlab(w * k + 0.06, w * 0.62 * k + 0.06, 0.05, 0.08, M.hi, y));
    y += 0.05;
    g.add(trSlab(w * k, w * 0.62 * k, 0.12, 0.07, M.black, y));
    y += 0.12;
  }
  g.add(trSlab(w * 0.42, w * 0.34, 0.05, 0.08, M.hi, y));
  return y + 0.05;
}

// ---------------------------------------------------------------- the trophies
const TR_KIND = {
  // A month's top three on a map: a powerloop frozen in metal round a medallion of the map, the whoop going over the top.
  season(g, o) {
    const M = trMats(trPlaceMetal(o.place)),
      top = trBase(g, M, o, 4 - o.place),
      cy = top + 1.22,
      N = 1.5;
    g.add(
      trLathe(
        [
          [0.3, top],
          [0.2, top + 0.05],
          [0.085, top + 0.16],
          [0.075, top + 0.26],
          [0.13, top + 0.3],
          [0.06, top + 0.36],
          [0.05, top + 0.48]
        ],
        M.hi
      )
    );
    // the loop: from the stem, one and a half times round and out at the top, widening as it goes
    const side = new THREE.Vector3(0, 0, 1);
    g.add(
      trBand(
        u => {
          const a = -Math.PI / 2 + u * N * 2 * Math.PI,
            r = 0.8 + 0.24 * u,
            n = new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
          return {
            p: n
              .clone()
              .multiplyScalar(r)
              .add(new THREE.Vector3(0, cy, -0.12 + 0.2 * u)),
            n,
            w: 0.06 + 0.17 * Math.sin(Math.min(1, u * 1.25) * Math.PI * 0.5)
          };
        },
        side,
        220,
        0.016,
        M.hi
      )
    );
    // the map's medallion
    const rim = trLathe(
      [
        [0.6, -0.05],
        [0.7, -0.05],
        [0.72, 0],
        [0.7, 0.05],
        [0.64, 0.07],
        [0.6, 0.045]
      ],
      M.hi
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = cy;
    g.add(rim);
    const back = trMesh(new THREE.CylinderGeometry(0.62, 0.62, 0.05, 64), M.lo, 0, cy, -0.01, Math.PI / 2);
    g.add(back);
    const pic = trCanvas(512, 512, (x, W) => {
      const gr = x.createRadialGradient(W / 2, W * 0.35, 10, W / 2, W / 2, W * 0.6);
      gr.addColorStop(0, '#3d6f9e');
      gr.addColorStop(1, '#0c1628');
      x.fillStyle = gr;
      x.fillRect(0, 0, W, W);
      if (o.img) {
        const k = Math.max(W / o.img.width, W / o.img.height);
        x.drawImage(o.img, (W - o.img.width * k) / 2, (W - o.img.height * k) / 2, o.img.width * k, o.img.height * k);
      }
      const sh = x.createRadialGradient(W / 2, W / 2, W * 0.3, W / 2, W / 2, W * 0.5);
      sh.addColorStop(0, 'rgba(0,0,0,0)');
      sh.addColorStop(1, 'rgba(0,0,10,.65)');
      x.fillStyle = sh;
      x.fillRect(0, 0, W, W);
    });
    const face = trMesh(
      new THREE.CircleGeometry(0.605, 64),
      new THREE.MeshPhysicalMaterial({
        map: pic,
        roughness: 0.5,
        envMapIntensity: 0.4,
        clearcoat: 0.4,
        clearcoatRoughness: 0.05,
        emissive: 0xffffff,
        emissiveMap: pic,
        emissiveIntensity: 0.35
      }),
      0,
      cy,
      0.03
    );
    g.add(face);
    const num = trNumeral(o.place, 0.34, M);
    num.position.set(0, cy - 0.62, 0.12);
    g.add(num);
    const w = trWhoop(M, M.enamel(0x1c1e28));
    w.scale.setScalar(1.3);
    w.position.set(0.02, cy + 1.24, 0.1);
    w.rotation.set(0.42, -0.5, 0.12);
    g.add(w);
    if (o.place === 1)
      for (const s of [-1, 1]) {
        const l = trLaurel(M, s, 1.22, 12);
        l.position.set(0, cy - 1.26, -0.2);
        g.add(l);
      }
    return M;
  },
  // A weekly event's top three: a lit hoop gate with the whoop bursting through it.
  event(g, o) {
    const M = trMats(trPlaceMetal(o.place)),
      top = trBase(g, M, o, 4 - o.place),
      R = 0.92,
      cy = top + R + 0.26,
      hue = [0, 0xff2d78, 0x21c8ff, 0x8dff3a][o.place];
    for (const s of [-1, 1]) {
      const leg = trPlate(
        [
          [s * 0.16, top - 0.02],
          [s * 0.36, top - 0.02],
          [s * 0.62, cy - 0.62],
          [s * 0.5, cy - 0.74]
        ],
        0.14,
        M.lo
      );
      g.add(leg);
    }
    const hoop = trLathe(
      [
        [R - 0.1, -0.08],
        [R + 0.08, -0.1],
        [R + 0.12, -0.05],
        [R + 0.12, 0.05],
        [R + 0.08, 0.1],
        [R - 0.1, 0.08],
        [R - 0.13, 0],
        [R - 0.1, -0.08]
      ],
      M.hi
    );
    hoop.rotation.x = Math.PI / 2;
    hoop.position.y = cy;
    g.add(hoop);
    // the lights in the hoop's face
    const led = M.glow(hue, 1.15);
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2;
      g.add(
        trMesh(
          new THREE.BoxGeometry(0.115, 0.05, 0.04),
          led,
          Math.cos(a) * (R - 0.01),
          cy + Math.sin(a) * (R - 0.01),
          0.088,
          0,
          0,
          a + Math.PI / 2
        )
      );
    }
    // rays off the back: more of them the higher the place
    const n = [0, 24, 16, 8][o.place];
    for (let i = 0; i < n; i++) {
      const a = Math.PI / 2 + (i / n) * Math.PI * 2;
      if (Math.sin(a) < -0.72) continue;
      const L = i % 2 ? 0.2 : 0.4;
      const ray = trPlate(
        [
          [R + 0.06, -0.055],
          [R + 0.12 + L, 0],
          [R + 0.06, 0.055]
        ],
        0.03,
        i % 2 ? M.lo : M.hi,
        0.012
      );
      ray.position.set(0, cy, -0.05);
      ray.rotation.z = a;
      g.add(ray);
    }
    // three streaks behind the whoop
    for (const [x, y, k] of [
      [-0.34, -0.16, 0.9],
      [0.3, -0.24, 0.8],
      [0, 0.2, 1]
    ]) {
      const c = trMesh(new THREE.ConeGeometry(0.05 * k, 1.1 * k, 12), M.hi, x * 0.8 - 0.06, cy + y - 0.12, -0.8, -Math.PI / 2 - 0.2, 0, 0);
      g.add(c);
    }
    const w = trWhoop(M, M.enamel(hue));
    w.scale.setScalar(1.16);
    w.rotation.set(0.72, 0.3, -0.12);
    trCentre(w, 0, cy + 0.05, 0);
    g.add(w);
    const num = trNumeral(o.place, 0.36, M);
    num.position.set(0, cy - R + 0.03, 0.2);
    g.add(num);
    return M;
  },
  // RaceGOW lap medals: a heavy coin on its ribbon, a PVC gate and a whoop struck into it.
  medal(g, o) {
    const metal = trPlaceMetal(o.place),
      M = trMats(metal),
      cols = [0, [0xd3182f, 0xffffff], [0x1656d8, 0xffffff], [0x0f8a4a, 0xffffff]][o.place];
    for (const s of [-1, 1]) {
      for (const [k, c] of [
        [0, cols[0]],
        [1, cols[1]]
      ]) {
        const q = k ? 0.09 : 0.29,
          rib = trPlate(
            [
              [-q, 0],
              [q, 0],
              [q + s * 0.72, 1.5],
              [-q + s * 0.72, 1.5]
            ],
            0.02,
            new THREE.MeshStandardMaterial({ color: c, roughness: 0.75 }),
            0.004
          );
        rib.position.set(-s * 0.06, 1.95, s * 0.03 - 0.03 + k * 0.012);
        g.add(rib);
      }
    }
    g.add(trMesh(new THREE.TorusGeometry(0.14, 0.035, 14, 36), M.hi, 0, 2.02, 0.05));
    g.add(trSlab(0.7, 0.16, 0.1, 0.05, M.hi, 1.94));
    const coin = new THREE.Group();
    coin.position.y = 1;
    const c = trLathe(
      [
        [0, -0.09],
        [0.9, -0.09],
        [0.97, -0.05],
        [0.97, 0.06],
        [0.92, 0.12],
        [0.83, 0.12],
        [0.8, 0.05],
        [0, 0.05]
      ],
      M.hi,
      96
    );
    c.rotation.x = Math.PI / 2;
    coin.add(c);
    const field = trMesh(new THREE.CircleGeometry(0.8, 72), M.lo, 0, 0, 0.056);
    coin.add(field);
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      coin.add(trMesh(new THREE.SphereGeometry(0.022, 10, 8), M.hi, Math.cos(a) * 0.74, Math.sin(a) * 0.74, 0.07));
    }
    // the gate, in pipe
    const pipe = (x0, y0, x1, y1) => {
      const L = Math.hypot(x1 - x0, y1 - y0);
      coin.add(
        trMesh(
          new THREE.CylinderGeometry(0.05, 0.05, L, 16),
          M.hi,
          (x0 + x1) / 2,
          (y0 + y1) / 2,
          0.11,
          0,
          0,
          Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2
        )
      );
      for (const [x, y] of [
        [x0, y0],
        [x1, y1]
      ])
        coin.add(trMesh(new THREE.SphereGeometry(0.068, 16, 12), M.hi, x, y, 0.11));
    };
    pipe(-0.46, -0.46, -0.46, 0.44);
    pipe(0.46, -0.46, 0.46, 0.44);
    pipe(-0.46, 0.44, 0.46, 0.44);
    pipe(-0.46, -0.46, 0.46, -0.46);
    const w = trWhoop(M, M.enamel(cols[0]));
    w.scale.setScalar(0.68);
    w.rotation.set(1.12, 0.16, -0.16);
    trCentre(w, 0.025, 0, 0);
    trClear(w, 0.075); // every duct in front of the coin
    coin.add(w);
    g.add(coin);
    return M;
  },
  // Touring Pilot, a medal on five tracks: five gates climbing round a column, the whoop leaving the last one.
  five(g, o) {
    const M = trMats('bronze'),
      top = trBase(g, M, o, 1),
      teal = M.glow(0x14e0c0, 1);
    // the way flown: up the left, over, and down the right
    const R = 1.02,
      cy = top + 0.66;
    class Way extends THREE.Curve {
      getPoint(u, v = new THREE.Vector3()) {
        const a = Math.PI * 1.12 - u * Math.PI * 1.24;
        return v.set(Math.cos(a) * R, cy + Math.sin(a) * R * 1.12, 0);
      }
    }
    g.add(trMesh(new THREE.TubeGeometry(new Way(), 120, 0.03, 10), teal));
    for (let i = 0; i < 5; i++) {
      const a = Math.PI - (i * Math.PI) / 4,
        s = 0.25,
        f = new THREE.Group();
      f.add(trPlate(trRect(s * 2 + 0.14, s * 2 + 0.14), 0.09, M.hi, 0.02, [trRect(s * 2 - 0.02, s * 2 - 0.02).reverse()]));
      f.position.set(Math.cos(a) * R, cy + Math.sin(a) * R * 1.12, 0);
      f.rotation.order = 'ZYX';
      f.rotation.set(0, 0.62, a - Math.PI / 2);
      g.add(f);
    }
    // two arms carry the outer gates
    for (const s of [-1, 1]) {
      const c = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(s * 0.12, top, 0),
        new THREE.Vector3(s * 0.75, top, 0),
        new THREE.Vector3(s * 0.98, cy - 0.3, 0)
      );
      g.add(trMesh(new THREE.TubeGeometry(c, 30, 0.055, 14), M.lo));
    }
    const w = trWhoop(M, M.enamel(0x0fae98));
    w.scale.setScalar(1.05);
    w.position.set(0, cy + 0.26, 0.2);
    w.rotation.set(0.6, 0.45, -0.2);
    g.add(w);
    g.add(trMesh(new THREE.CylinderGeometry(0.03, 0.06, 0.8, 14), M.hi, 0, top + 0.42, 0.1));
    return M;
  },
  // Golden Five, gold on five tracks: five gold gates twisting inward to a cut stone.
  gold5(g, o) {
    const M = trMats('gold'),
      top = trBase(g, M, o, 2),
      cy = top + 1.32;
    g.add(
      trLathe(
        [
          [0.3, top],
          [0.18, top + 0.06],
          [0.07, top + 0.16],
          [0.12, top + 0.22],
          [0.05, top + 0.3]
        ],
        M.hi
      )
    );
    for (let i = 0; i < 5; i++) {
      const s = (1.52 - i * 0.235) * 0.99,
        f = trPlate(trRect(s, s), 0.09, i % 2 ? M.lo : M.hi, 0.02, [trRect(s - 0.15, s - 0.15).reverse()]);
      f.position.set(0, cy, i * 0.075 - 0.1);
      f.rotation.z = Math.PI / 4 + i * 0.3;
      g.add(f);
    }
    const gem = trMesh(new THREE.OctahedronGeometry(0.2, 1), M.gem(0xff1f4f), 0, cy, 0.3);
    gem.scale.set(1, 1.25, 0.8);
    g.add(gem);
    const arc = trMesh(new THREE.TorusGeometry(1.3, 0.022, 10, 64, 2.5), M.hi, 0, cy, -0.06);
    arc.rotation.z = Math.PI / 2 - 1.25;
    g.add(arc);
    for (const q of [-1, 1])
      g.add(
        trMesh(
          new THREE.TorusGeometry(1.3, 0.022, 10, 48, 1.72),
          M.hi,
          0,
          cy,
          -0.06,
          0,
          0,
          q < 0 ? Math.PI / 2 + 1.25 : Math.PI / 2 - 1.25 - 1.72
        )
      );
    for (let i = 0; i < 5; i++) {
      const a = Math.PI / 2 + (i - 2) * 0.42,
        s = trPlate(trStar(i === 2 ? 0.24 : 0.18), 0.05, M.hi, 0.018);
      s.position.set(Math.cos(a) * 1.3, cy + Math.sin(a) * 1.3, 0);
      s.rotation.z = a - Math.PI / 2;
      g.add(s);
    }
    return M;
  },
  // Full Circuit, a medal on every track: one endless lap, lit, with the whoop flying it.
  tour(g, o) {
    const M = trMats('steel'),
      top = trBase(g, M, o, 3),
      cy = top + 1.22;
    g.add(
      trLathe(
        [
          [0.32, top],
          [0.2, top + 0.06],
          [0.07, top + 0.2],
          [0.12, top + 0.26],
          [0.05, top + 0.34]
        ],
        M.hi
      )
    );
    const at = t =>
      new THREE.Vector3(
        (Math.sin(t) + 2 * Math.sin(2 * t)) * 0.32,
        cy - (Math.cos(t) - 2 * Math.cos(2 * t)) * 0.32,
        -Math.sin(3 * t) * 0.24
      );
    class Knot extends THREE.Curve {
      getPoint(u, v = new THREE.Vector3()) {
        return v.copy(at(u * Math.PI * 2));
      }
    }
    g.add(trMesh(new THREE.TubeGeometry(new Knot(), 260, 0.115, 20, true), M.hi));
    class Line extends THREE.Curve {
      constructor(d) {
        super();
        this.d = d;
      }
      getPoint(u, v = new THREE.Vector3()) {
        return v.copy(at(u * Math.PI * 2)).add(new THREE.Vector3(0, 0, this.d));
      }
    }
    const cyan = M.glow(0x08c8f0, 1.1);
    for (const d of [0.1, -0.1]) g.add(trMesh(new THREE.TubeGeometry(new Line(d), 260, 0.04, 10, true), cyan));
    const w = trWhoop(M, M.enamel(0x0a9fd0));
    w.scale.setScalar(1.15);
    w.position.set(0, cy + 0.05, 0.42);
    w.rotation.set(0.6, -0.4, 0.2);
    g.add(w);
    for (const s of [-1, 1]) {
      const l = trLaurel(M, s, 1.2, 12);
      l.position.set(0, cy - 1.2, -0.3);
      g.add(l);
    }
    return M;
  },
  // K.W.A.D. complete: the four letters stacked two by two.
  kwad(g, o) {
    const M = trMats('gold'),
      top = trBase(g, M, o, 0),
      L = {
        K: [
          [-0.4, 0],
          [-0.16, 0],
          [-0.16, 0.3],
          [0.12, 0],
          [0.42, 0],
          [0.06, 0.42],
          [0.4, 0.8],
          [0.1, 0.8],
          [-0.16, 0.5],
          [-0.16, 0.8],
          [-0.4, 0.8]
        ],
        W: [
          [-0.3, 0],
          [-0.1, 0],
          [0, 0.32],
          [0.1, 0],
          [0.3, 0],
          [0.46, 0.8],
          [0.22, 0.8],
          [0.16, 0.36],
          [0.07, 0.66],
          [-0.07, 0.66],
          [-0.16, 0.36],
          [-0.22, 0.8],
          [-0.46, 0.8]
        ],
        A: [
          [-0.44, 0],
          [-0.2, 0],
          [-0.14, 0.17],
          [0.14, 0.17],
          [0.2, 0],
          [0.44, 0],
          [0.14, 0.8],
          [-0.14, 0.8]
        ],
        D: [
          [-0.4, 0],
          [0.08, 0],
          [0.32, 0.12],
          [0.42, 0.4],
          [0.32, 0.68],
          [0.08, 0.8],
          [-0.4, 0.8]
        ]
      },
      hole = {
        A: [
          [-0.075, 0.34],
          [0, 0.6],
          [0.075, 0.34]
        ],
        D: [
          [-0.16, 0.19],
          [-0.16, 0.61],
          [0.04, 0.61],
          [0.18, 0.4],
          [0.04, 0.19]
        ]
      };
    [
      ['K', -0.46, 0.95, 0xff2255],
      ['W', 0.46, 0.95, 0xffa21a],
      ['A', -0.46, 0, 0x25c95a],
      ['D', 0.46, 0, 0x7a35ff]
    ].forEach(([k, x, y, c]) => {
      const holes = hole[k] ? [hole[k]] : [];
      const edge = trPlate(L[k], 0.34, M.hi, 0.045, holes);
      edge.position.set(x, top + 0.06 + y, 0);
      g.add(edge);
      const f = trPlate(L[k], 0.44, M.enamel(c), 0.004, holes);
      f.position.copy(edge.position);
      g.add(f);
    });
    const w = trWhoop(M, M.enamel(0xffd23a));
    w.scale.setScalar(0.95);
    w.position.set(0, top + 2.12, 0);
    w.rotation.set(0.4, -0.5, 0.1);
    g.add(w);
    return M;
  },
  // Verified: a cut sapphire seal with a tick.
  verified(g, o) {
    const M = trMats('silver'),
      top = trBase(g, M, o, 0),
      cy = top + 1.02,
      hex = r =>
        Array.from({ length: 6 }, (_, i) => [Math.cos((i * Math.PI) / 3 + Math.PI / 6) * r, Math.sin((i * Math.PI) / 3 + Math.PI / 6) * r]);
    const rim = trPlate(hex(0.95), 0.2, M.hi, 0.05, [hex(0.78).reverse()]);
    rim.position.y = cy;
    g.add(rim);
    const st = trMesh(new THREE.CylinderGeometry(0.56, 0.8, 0.16, 6), M.gem(0x1457ff), 0, cy, 0.05, Math.PI / 2, 0, 0);
    g.add(st);
    const bk = trMesh(new THREE.CylinderGeometry(0.8, 0.56, 0.16, 6), st.material, 0, cy, -0.1, Math.PI / 2, 0, 0);
    g.add(bk);
    const tick = trPlate(
      [
        [-0.38, 0.03],
        [-0.25, 0.17],
        [-0.1, 0.02],
        [0.27, 0.4],
        [0.41, 0.26],
        [-0.1, -0.26]
      ],
      0.09,
      M.num,
      0.025
    );
    tick.position.set(-0.01, cy - 0.06, 0.2);
    g.add(tick);
    return M;
  },
  // On the board: the first posted session, a whoop on its launch pad with a flag.
  debut(g, o) {
    const M = trMats('bronze'),
      top = trBase(g, M, o, 0);
    g.add(
      trLathe(
        [
          [0, top],
          [0.72, top],
          [0.72, top + 0.06],
          [0.6, top + 0.12],
          [0, top + 0.12]
        ],
        M.lo
      )
    );
    const p = trMesh(new THREE.TorusGeometry(0.52, 0.022, 10, 64), M.glow(0xff7a2a, 2), 0, top + 0.125, 0, Math.PI / 2);
    g.add(p);
    const w = trWhoop(M, M.enamel(0xff5a1f));
    w.scale.setScalar(1.3);
    w.position.set(-0.05, top + 0.72, 0.1);
    w.rotation.set(0.5, 0.45, -0.18);
    g.add(w);
    g.add(trMesh(new THREE.CylinderGeometry(0.028, 0.028, 1.9, 14), M.hi, 0.56, top + 1, -0.3));
    g.add(trMesh(new THREE.SphereGeometry(0.06, 16, 12), M.hi, 0.56, top + 1.97, -0.3));
    const G = new THREE.PlaneGeometry(0.95, 0.55, 28, 6),
      P = G.attributes.position;
    for (let i = 0; i < P.count; i++) P.setZ(i, Math.sin((P.getX(i) + 0.475) * 7) * 0.06 * ((P.getX(i) + 0.475) / 0.95));
    G.computeVertexNormals();
    const chk = trCanvas(256, 148, (x, W, H) => {
      for (let i = 0; i < 7; i++)
        for (let j = 0; j < 4; j++) {
          x.fillStyle = (i + j) % 2 ? '#fff' : '#14151c';
          x.fillRect((i * W) / 7, (j * H) / 4, W / 7 + 1, H / 4 + 1);
        }
    });
    g.add(
      trMesh(G, new THREE.MeshStandardMaterial({ map: chk, roughness: 0.7, side: THREE.DoubleSide }), 0.07, top + 1.64, -0.3, 0, Math.PI, 0)
    );
    return M;
  }
};
// a big raised 1, 2 or 3 on a shield
function trNumeral(n, s, M) {
  const g = new THREE.Group(),
    sh = [
      [-0.8, 0.85],
      [0.8, 0.85],
      [0.8, -0.1],
      [0.5, -0.65],
      [0, -1],
      [-0.5, -0.65],
      [-0.8, -0.1]
    ].map(p => [p[0] * s, p[1] * s]);
  g.add(trPlate(sh, 0.05, M.hi, 0.03));
  const f = trPlate(
    sh.map(p => [p[0] * 0.84, p[1] * 0.84]),
    0.115,
    M.black,
    0.004
  );
  g.add(f);
  const D = {
    1: [
      [-0.16, -0.55],
      [0.18, -0.55],
      [0.18, 0.6],
      [-0.06, 0.6],
      [-0.36, 0.38],
      [-0.24, 0.2],
      [-0.16, 0.26]
    ],
    2: [
      [-0.42, -0.55],
      [0.42, -0.55],
      [0.42, -0.26],
      [0.02, -0.26],
      [0.38, 0.1],
      [0.42, 0.34],
      [0.28, 0.55],
      [0, 0.62],
      [-0.28, 0.55],
      [-0.42, 0.32],
      [-0.12, 0.22],
      [0, 0.34],
      [0.12, 0.26],
      [0.08, 0.12],
      [-0.42, -0.32]
    ],
    3: [
      [-0.4, 0.6],
      [0.38, 0.6],
      [0.38, 0.36],
      [0.14, 0.12],
      [0.36, 0.02],
      [0.42, -0.2],
      [0.3, -0.46],
      [0, -0.58],
      [-0.3, -0.48],
      [-0.42, -0.24],
      [-0.14, -0.16],
      [0, -0.3],
      [0.13, -0.2],
      [0.08, -0.08],
      [-0.14, -0.08],
      [-0.14, 0.12],
      [0.02, 0.34],
      [-0.4, 0.34]
    ]
  }[n];
  if (D) {
    const d = trPlate(
      D.map(p => [p[0] * s * 0.95, p[1] * s * 0.95]),
      0.17,
      M.num,
      0.008
    );
    g.add(d);
  }
  return g;
}

// ---------------------------------------------------------------- the studio
// what the metal reflects: a dark room with soft boxes, a warm floor and a coloured strip each side
function trRoom() {
  const s = new THREE.Scene(),
    box = (w, h, c, k, x, y, z) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })
      );
      m.position.set(x, y, z);
      m.lookAt(0, 0, 0);
      s.add(m);
    };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16), new THREE.MeshBasicMaterial({ color: 0x39435a, side: THREE.BackSide })));
  box(7, 5, 0xffffff, 9, -6, 7, 7);
  box(3, 9, 0xffffff, 7, 10, 3, 3);
  box(10, 1.4, 0xffffff, 8, 0, 9, -4);
  box(2, 8, 0x5fa8ff, 4, -10, 1, -4);
  box(2, 7, 0xff7a3a, 3.5, 9, 0, -7);
  box(1.2, 5, 0xffffff, 5, -3.4, 0.5, 10);
  box(14, 14, 0x8a6440, 1.1, 0, -9, 0);
  // the big soft one behind the camera: flat faces turned to you catch it
  box(12, 7, 0xffffff, 0.85, 2, 3, 13);
  box(5, 9, 0xffffff, 1.2, -7, 0, 11);
  return s;
}
class TrStudio {
  constructor(w, h, alpha = true) {
    const r = (this.r = new THREE.WebGLRenderer({ antialias: true, alpha, preserveDrawingBuffer: true, powerPreference: 'low-power' }));
    r.setPixelRatio(1);
    r.setSize(w, h, false);
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    const pm = new THREE.PMREMGenerator(r),
      room = trRoom();
    this.env = pm.fromScene(room, 0.02).texture;
    pm.dispose();
    trDrop(room);
    this.scene = new THREE.Scene();
    this.scene.environment = this.env;
    const key = new THREE.DirectionalLight(0xfff4e2, 2.2);
    key.position.set(-3, 6, 5);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    Object.assign(key.shadow.camera, { left: -2.5, right: 2.5, top: 3, bottom: -3, near: 1, far: 16 });
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.02;
    key.target.position.set(0, 1.5, 0);
    const rimL = new THREE.DirectionalLight(0x9fd0ff, 1.6);
    rimL.position.set(4, 3, -5);
    this.scene.add(key, key.target, rimL);
    this.cam = new THREE.PerspectiveCamera(24, w / h, 0.1, 60);
    this.turn = new THREE.Group();
    this.scene.add(this.turn);
  }
  show(o) {
    this.clear();
    const g = new THREE.Group(),
      M = (TR_KIND[o.kind] || TR_KIND.debut)(g, o);
    const b = new THREE.Box3().setFromObject(g),
      c = b.getCenter(new THREE.Vector3());
    // turned about its own upright axis; framed so that it fits whichever way it faces
    this.mid = c.y;
    this.half = (b.max.y - b.min.y) / 2;
    this.rad = Math.max(-b.min.x, b.max.x);
    this.turn.add(g);
    this.glow = M.m.glow;
    this.frame();
  }
  frame(room = 1.06, tilt = 0.12) {
    const t = Math.tan((this.cam.fov * Math.PI) / 360),
      d = (Math.max(this.half, this.rad / this.cam.aspect) * room) / t + 0.7;
    this.cam.position.set(0, this.mid + Math.sin(tilt) * d, Math.cos(tilt) * d);
    this.cam.lookAt(0, this.mid, 0);
    this.cam.updateProjectionMatrix();
  }
  draw(ry = 0, rx = 0) {
    this.turn.rotation.set(0, ry, 0);
    if (rx !== this.rx) {
      this.rx = rx;
      this.frame(1.06, 0.12 + rx);
    }
    this.r.render(this.scene, this.cam);
  }
  clear() {
    for (const c of [...this.turn.children]) {
      this.turn.remove(c);
      trDrop(c);
    }
  }
  close() {
    this.clear();
    this.env.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
function trDrop(o) {
  o.traverse(x => {
    x.geometry?.dispose();
    for (const m of [].concat(x.material || [])) {
      m.map?.dispose();
      m.dispose();
    }
  });
}

// ---------------------------------------------------------------- pictures for the pages
// A page asks for a trophy with `trArt(o, old)`. It gets the picture at once when it is drawn already, else the old drawing, swapped when
// the picture is ready. One is drawn at a time, only the ones in sight, and never while flying.
TR.keep = 260; // pictures kept
TR.items = new Map(); // award by key, for the close-up
const TR_FIELDS = ['kind', 'place', 'head', 'line', 'by', 'map', 'tier', 'lvl', 'small'];
const trKey = o => TR_FIELDS.map(k => o[k] || '').join('|');
const trImg = url => `<img class="psCup trPic" alt="" src="${url}">`;
function trArt(o, old = '') {
  const key = trKey(o),
    url = TR.art.get(key);
  if (url) return trImg(url);
  if (TR.off || typeof document === 'undefined') return old;
  TR.want.set(key, o);
  trWake(60);
  return `<span class="trWait" data-trart="${esc(key)}">${old}</span>`;
}
function trWake(ms) {
  if (TR.timer || !TR.want.size) return;
  TR.timer = setTimeout(() => {
    TR.timer = 0;
    trPump();
  }, ms);
}
const trMapImg = map =>
  new Promise(done => {
    const src = map && (window.PW_MAPTHUMBS || {})[map];
    if (!src) return done(null);
    const i = new Image();
    i.onload = () => done(i);
    i.onerror = () => done(null);
    i.src = src;
  });
// a picture that may be needed in flight, where none are drawn: made ready on the menu
function trSoon(o) {
  if (!o || TR.off || TR.art.has(trKey(o))) return;
  TR.want.set(trKey(o), { ...o, soon: true });
  trWake(60);
}
function trNewWords(L) {
  const b = L.filter(a => a.tro.kind === 'badge').length,
    what = !b ? ['trophy', 'trophies'] : b === L.length ? ['badge', 'badges'] : ['', 'trophies and badges'];
  return L.length > 1 ? `${L.length} new ${what[1]}` : `New ${what[0]}`;
}
function trWaiting() {
  const scopes = [document, document.getElementById('pilotRoom')?.shadowRoot, document.getElementById('psPublic')?.shadowRoot];
  return scopes.flatMap(scope => scope ? Array.from(scope.querySelectorAll('.trWait')) : []);
}
async function trPump() {
  if (TR.busy || !TR.want.size) return;
  if (mode === 'fly') return trWake(1500);
  // what is waited for and in sight; what no page waits for any more is forgotten
  const at = new Map();
  for (const el of trWaiting()) {
    const k = el.dataset.trart;
    at.set(k, at.get(k) || !!el.parentElement?.getClientRects().length);
  }
  for (const [k, o] of [...TR.want]) if (!at.has(k) && !o.soon) TR.want.delete(k);
  const key = [...TR.want.keys()].find(k => at.get(k)) || [...TR.want.keys()].find(k => TR.want.get(k).soon);
  if (!key) return trShop();
  TR.busy = 1;
  try {
    const o = TR.want.get(key),
      img = await trMapImg(o.map);
    await document.fonts?.load('bold 40px Bungee').catch(() => {});
    clearTimeout(TR.rest);
    TR.shop = TR.shop || new TrStudio(440, 516);
    // a badge is square, and small in a list
    const [w, h] = o.kind !== 'badge' ? [440, 516] : o.small ? [180, 180] : [440, 440];
    TR.shop.r.setSize(w, h, false);
    TR.shop.cam.aspect = w / h;
    TR.shop.show({ ...o, img });
    TR.shop.draw(-0.28);
    const blob = await new Promise(done => TR.shop.r.domElement.toBlob(done, 'image/webp', 0.92)),
      url = URL.createObjectURL(blob);
    TR.shop.clear();
    TR.want.delete(key);
    TR.art.set(key, url);
    if (TR.art.size > TR.keep) {
      const [k, u] = TR.art.entries().next().value;
      URL.revokeObjectURL(u);
      TR.art.delete(k);
    }
    for (const el of trWaiting()) if (el.dataset.trart === key) el.outerHTML = trImg(url);
  } catch (e) {
    // no WebGL here: the old drawings stay
    console.warn('trophies', e);
    TR.off = true;
    TR.want.clear();
  }
  TR.busy = 0;
  if (TR.want.size) trWake(30);
  else trShop();
}
// the picture renderer goes away when nothing has been asked of it for a while
function trShop() {
  clearTimeout(TR.rest);
  if (!TR.shop) return;
  TR.rest = setTimeout(() => {
    if (TR.busy) return;
    TR.shop.close();
    TR.shop = null;
  }, 5000);
}

// ---------------------------------------------------------------- what each trophy says
const TR_MON = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const trMonth = mo => `${TR_MON[+String(mo).slice(5, 7) - 1] || ''} ${String(mo).slice(0, 4)}`.trim();
const trWeek = d => `${TR_MON[+String(d).slice(5, 7) - 1] || ''} ${+String(d).slice(8, 10)} ${String(d).slice(0, 4)}`;
const trSign = (name, when) => [name, when].filter(Boolean).join(' · ');
const trSeason = (x, name) => ({
  kind: 'season',
  place: x.place,
  head: TR_PLACE[x.place],
  line: lbMapTitle(x.map).toUpperCase(),
  by: trSign(name, trMonth(x.mo)),
  map: x.map
});
const trEvent = (x, name) => ({
  kind: 'event',
  place: x.place,
  head: TR_PLACE[x.place],
  line: (x.name + (x.map ? ' · ' + lbMapTitle(x.map) : '')).toUpperCase(),
  by: trSign(name, trWeek(x.week))
});
const trCup = (id, label, name) => ({
  kind: { 'race/five': 'five', 'race/gold5': 'gold5', 'race/tour': 'tour' }[id] || 'five',
  head: label.toUpperCase(),
  line: 'RACEGOW',
  by: name || ''
});
const trAwardSeason = (x, name, old = '') => ({
  id: 's/' + x.mo + '/' + x.map,
  tro: trSeason(x, name),
  old,
  label: lbMapTitle(x.map),
  detail: '#' + x.place + ' · ' + x.mo,
  how: 'Finish in the top three on this map for the month.'
});
const trAwardEvent = (x, name, old = '') => ({
  id: 'e/' + x.week,
  tro: trEvent(x, name),
  old,
  label: x.name,
  detail: '#' + x.place + ' · ' + x.week,
  how: 'Finish in the top three in this weekly event.'
});
// an award as a picture you can press: `a` = { id, tro, label, detail, how, own }
function trTile(a, cls = '', words = true) {
  const key = trKey(a.tro);
  TR.items.set(key, a);
  const text = words ? `<b>${esc(a.label)}</b><small>${esc(a.detail)}</small>` : '';
  return `<button class="trTile ${cls}" data-trshow="${esc(key)}" title="${esc(a.label)}: look closer"><span>${trArt(a.tro, a.old || '')}</span>${text}</button>`;
}
const trShelf = list => `<div class="trShelf">${list.map(a => trTile(a)).join('')}</div>`;
// what is up for grabs: first in the middle, as on a podium
function trPrizes(make, title) {
  const tiles = [2, 1, 3].map(place => trTile({ ...make(place), prize: true }, 'p' + place, false));
  return `<div class="trPrizes"><small>${title}</small><div class="trShelf">${tiles.join('')}</div></div>`;
}
document.addEventListener(
  'click',
  e => {
    const b = e.target.closest('[data-trshow]');
    if (!b) {
      trWake(80); // a screen or a fold may have just opened
      return;
    }
    e.preventDefault();
    e.stopPropagation();
    const all = [...(b.closest('.psSlots,.trShelf,.mtBox') || document).querySelectorAll('[data-trshow]')],
      list = all.map(x => TR.items.get(x.dataset.trshow)).filter(Boolean);
    trOpen(list, Math.max(0, list.indexOf(TR.items.get(b.dataset.trshow))));
  },
  true
);
document.addEventListener('toggle', () => trWake(30), true);

// ---------------------------------------------------------------- up close
// A dialog with the trophy itself: drag to turn it, arrows for the next one. `unveil`: it comes out of the dark, with confetti.
const trCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
function trOpen(list, i = 0, unveil = false) {
  if (!list.length || TR.view) return;
  const box = document.createElement('dialog');
  box.className = 'trView';
  box.tabIndex = -1;
  box.innerHTML = `<div class="trStage"><canvas class="trConf"></canvas></div>
    <div class="trText" aria-live="polite"></div>
    <div class="trBtns"></div>`;
  document.body.append(box);
  const V = (TR.view = { box, list, i, ry: -0.28, vy: 0, rx: 0, t: 0, unveil, bits: [] });
  box.addEventListener('keydown', e => {
    e.stopPropagation(); // the game listens on the window
    if (e.key === 'ArrowLeft') trTurnTo(V.i - 1);
    if (e.key === 'ArrowRight') trTurnTo(V.i + 1);
  });
  box.addEventListener('keyup', e => e.stopPropagation());
  box.addEventListener('close', trShut);
  box.addEventListener('click', e => {
    const b = e.target.closest('[data-tr]')?.dataset.tr;
    if (b === 'done' || e.target === box) box.close();
    if (b === 'prev') trTurnTo(V.i - 1);
    if (b === 'next') trTurnTo(V.i + 1);
    if (b === 'pin') trPin(V.list[V.i]);
    if (b === 'save') trSave();
  });
  box.showModal();
  box.focus();
  const stage = box.querySelector('.trStage');
  try {
    V.st = new TrStudio(16, 16);
  } catch {
    V.st = null; // no WebGL: the drawing and the words
  }
  if (V.st) stage.prepend(V.st.r.domElement);
  let from = null;
  stage.addEventListener('pointerdown', e => {
    from = [e.clientX, e.clientY, V.ry, V.rx];
    V.held = true;
    stage.setPointerCapture(e.pointerId);
  });
  stage.addEventListener('pointermove', e => {
    if (!from) return;
    const ry = from[2] + (e.clientX - from[0]) * 0.009;
    V.vy = (ry - V.ry) * 40;
    V.ry = ry;
    V.rx = Math.max(-0.25, Math.min(0.7, from[3] + (e.clientY - from[1]) * 0.004));
  });
  for (const k of ['pointerup', 'pointercancel'])
    stage.addEventListener(k, () => {
      from = null;
      V.held = false;
    });
  trTurnTo(i, true);
  V.last = performance.now();
  requestAnimationFrame(trSpin);
}
async function trTurnTo(i, first) {
  const V = TR.view,
    n = V.list.length;
  if (!first && n < 2) return;
  V.i = (i + n) % n;
  const a = V.list[V.i];
  trWords();
  const img = await trMapImg(a.tro.map);
  await document.fonts?.load('bold 40px Bungee').catch(() => {});
  if (TR.view !== V || V.list[V.i] !== a) return;
  if (!V.st) {
    const old = V.box.querySelector('.trOld') || V.box.querySelector('.trStage').appendChild(document.createElement('div'));
    old.className = 'trOld';
    old.innerHTML = a.old || '';
    return;
  }
  V.st.show({ ...a.tro, img });
  V.box.style.setProperty('--glow', V.st.glow);
  V.ry = -0.28;
  V.rx = V.vy = 0;
  V.t = 0;
  V.ready = true;
  if (V.unveil && !V.shown?.has(a)) {
    (V.shown = V.shown || new Set()).add(a);
    V.show = true;
    V.fired = false;
    trFanfare(trBig(a.tro));
  } else V.show = false;
}
function trWords(msg = '') {
  const V = TR.view,
    a = V.list[V.i],
    n = V.list.length,
    who = V.unveil ? trNewWords(V.list) : a.prize ? 'Up for grabs' : a.own ? 'Yours' : 'Trophy',
    on = a.own && trPicks().includes(a.id);
  const what = [trRank(a), a.label].filter(Boolean);
  V.box.querySelector('.trText').innerHTML =
    `<small>${esc(who)}</small><h2>${what.map(esc).join('<br>')}</h2><p>${esc(trBy(a))}</p><p class="how">${esc(msg || a.how)}</p>`;
  V.box.querySelector('.trBtns').innerHTML =
    (n > 1
      ? `<button data-tr="prev" aria-label="Previous trophy">◂</button><span>${V.i + 1} / ${n}</span><button data-tr="next" aria-label="Next trophy">▸</button>`
      : '') +
    (a.own && !a.loose ? `<button data-tr="pin" ${on ? 'disabled' : ''}>${on ? 'In your cabinet' : 'Put it in my cabinet'}</button>` : '') +
    (a.own && V.st ? '<button data-tr="save">Save picture</button>' : '') +
    '<button class="primary" data-tr="done">Done</button>';
}
function trSpin(now) {
  const V = TR.view;
  if (!V) return;
  if (mode === 'fly') return V.box.close(); // a race restarted from the radio
  const dt = Math.min(0.05, (now - V.last) / 1000);
  V.last = now;
  if (V.st && V.ready) {
    const el = V.st.r.domElement,
      w = el.parentElement.clientWidth,
      h = el.parentElement.clientHeight,
      dpr = Math.min(2, devicePixelRatio || 1);
    if (V.w !== w || V.h !== h) {
      V.w = w;
      V.h = h;
      V.st.r.setPixelRatio(dpr);
      V.st.r.setSize(w, h, false);
      V.st.cam.aspect = w / Math.max(1, h);
      V.st.frame(1.06, 0.12 + V.rx);
    }
    V.t += dt;
    let ry = V.ry,
      lit = 1,
      size = 1;
    if (V.show && !trCalm()) {
      // out of the dark: it whirls in as a shape, then the lights come on
      const k = Math.min(1, V.t / TR_UNVEIL),
        ease = 1 - Math.pow(1 - k, 3);
      ry = V.ry - (1 - ease) * 9;
      size = 0.55 + 0.45 * ease;
      lit =
        V.t < TR_UNVEIL * 0.62
          ? 0.05
          : Math.min(1, (V.t - TR_UNVEIL * 0.62) / 0.25) * (1 + 0.8 * Math.max(0, 1 - (V.t - TR_UNVEIL * 0.62) / 0.9));
      if (!V.fired && V.t > TR_UNVEIL * 0.62) {
        V.fired = true;
        trBurst(V, trBig(V.list[V.i].tro));
      }
    }
    if (!V.held && (!V.show || V.t > TR_UNVEIL)) {
      V.vy += ((trCalm() ? 0 : 0.45) - V.vy) * Math.min(1, dt * 1.6);
      V.ry += V.vy * dt;
      V.rx *= Math.exp(-dt * 0.6);
    }
    V.st.turn.scale.setScalar(size);
    V.st.turn.position.y = V.st.mid * (1 - size);
    V.st.r.toneMappingExposure = 1.05 * lit;
    V.st.draw(ry, V.rx);
    trFall(V, dt, w, h);
  }
  requestAnimationFrame(trSpin);
}
const TR_UNVEIL = 1.7;
function trShut() {
  const V = TR.view;
  TR.view = null;
  V.st?.close();
  V.box.remove();
  if (V.unveil && MT.tab === 'showcase' && !$('#mtScreen').classList.contains('hide')) mtRender();
}
function trBurst(V, place = 1) {
  const cols = [TR.view.st.glow, '#ff2d78', '#21c8ff', '#dcff36', '#ffffff'];
  for (let i = 0; i < (place === 1 ? 170 : 110); i++) {
    const side = i % 2 ? 1 : -1;
    V.bits.push({
      x: 0.5 - side * 0.52,
      y: 0.72,
      vx: side * (0.25 + Math.random() * 0.75),
      vy: -(0.75 + Math.random() * 0.95),
      a: Math.random() * 6,
      w: 5 + Math.random() * 7,
      c: cols[i % cols.length]
    });
  }
}
function trFall(V, dt, w, h) {
  const c = V.box.querySelector('.trConf');
  if (!V.bits.length) {
    if (c.width) c.width = 0;
    return;
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  const x = c.getContext('2d');
  x.clearRect(0, 0, w, h);
  V.bits = V.bits.filter(b => b.y < 1.1);
  for (const b of V.bits) {
    b.vy += 1.35 * dt;
    b.vx *= Math.exp(-dt * 1.1);
    b.vy = Math.min(b.vy, 0.42);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.a += dt * 7;
    x.save();
    x.translate(b.x * w, b.y * h);
    x.rotate(b.a * 0.5);
    x.scale(1, Math.cos(b.a));
    x.fillStyle = b.c;
    x.fillRect(-b.w / 2, -b.w / 4, b.w, b.w / 2);
    x.restore();
  }
}
// a drum roll of quick notes, then the chord as the lights come on
function trFanfare(place = 1) {
  if (!actx) return;
  const out = window._master || actx.destination,
    t0 = actx.currentTime + 0.03,
    on = TR_UNVEIL * 0.62,
    base = [0, 261.6, 233.1, 207.7][place] || 261.6;
  const note = (f, at, d, v, type = 'triangle') => {
    const o = actx.createOscillator(),
      g = actx.createGain();
    o.type = type;
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t0 + at);
    g.gain.linearRampToValueAtTime(v, t0 + at + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + at + d);
    o.connect(g).connect(out);
    o.start(t0 + at);
    o.stop(t0 + at + d + 0.02);
  };
  const k = window._master ? 1 : 0.2;
  [1, 1.25, 1.5, 2, 2.5, 3].forEach((m, i) => note(base * m, 0.15 + (i * (on - 0.2)) / 6, 0.22, 0.16 * k));
  for (const m of [0.5, 1, 1.25, 1.5, 2]) note(base * 2 * m, on, 1.7, 0.17 * k);
  note(base * 8, on + 0.02, 0.9, 0.05 * k, 'sine');
}
const trPicks = () => {
  const name = pilotName();
  return name
    ? (passDraft().picks ??
        passAwards(name, passRuns(name), mtPinsPosted())
          .slice(0, 3)
          .map(a => a.id))
    : [];
};
function trPin(a) {
  const v = passDraft();
  v.picks = [a.id, ...trPicks().filter(id => id !== a.id)].slice(0, 3);
  store.set(passKey(), v);
  trWords('It is in the first spot of your cabinet. Other pilots see it after your next posted 2:00 Session.');
  if (MT.tab === 'showcase' && !$('#mtScreen').classList.contains('hide')) mtRender();
}
// a 1080 x 1350 picture to post somewhere
async function trSave() {
  const V = TR.view,
    a = V.list[V.i],
    W = 1080,
    H = 1350,
    st = V.st;
  st.r.setPixelRatio(1);
  st.r.setSize(1000, 1000, false);
  st.cam.aspect = 1;
  st.r.toneMappingExposure = 1.05;
  st.turn.scale.setScalar(1);
  st.turn.position.y = 0;
  st.rx = null;
  st.draw(-0.28, 0);
  const shot = trCanvas(1000, 1000, x => x.drawImage(st.r.domElement, 0, 0)).image;
  V.w = 0; // back to the dialog's size on the next frame
  st.rx = null;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const x = c.getContext('2d'),
    g = x.createRadialGradient(W / 2, 560, 40, W / 2, 560, 900);
  g.addColorStop(0, st.glow);
  g.addColorStop(0.03, st.glow + 'aa');
  g.addColorStop(0.5, '#232338');
  g.addColorStop(1, '#0b0c14');
  x.fillStyle = '#0b0c14';
  x.fillRect(0, 0, W, H);
  x.globalAlpha = 0.55;
  x.fillStyle = g;
  x.fillRect(0, 0, W, H);
  x.globalAlpha = 1;
  x.drawImage(shot, 40, 30);
  x.textAlign = 'center';
  x.textBaseline = 'middle';
  const row = (text, y, size, font, col) => {
    trFit(x, text, W - 120, size, font);
    x.fillStyle = col;
    x.fillText(text, W / 2, y);
  };
  row([trRank(a), a.label].filter(Boolean).join(' · ').toUpperCase(), 1110, 58, 'bold $px Bungee, Impact, sans-serif', '#ffffff');
  row(trBy(a), 1190, 40, '700 $px system-ui, sans-serif', st.glow);
  row('OPEN PRO WHOOPER · openprowhooper.com', 1280, 28, '600 $px system-ui, sans-serif', '#b9bfd0');
  const blob = await new Promise(done => c.toBlob(done, 'image/png')),
    url = URL.createObjectURL(blob),
    l = document.createElement('a');
  l.href = url;
  l.download = ('trophy ' + [trRank(a), a.label].filter(Boolean).join(' ')).toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
  l.click();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

// ---------------------------------------------------------------- a trophy you have not seen yet
// `store 'trophySeen'` { pilot name: [award ids] }, this browser only.
const TR_WEIGHT = a => {
  const p = a.tro.place || 0;
  if (a.tro.kind === 'badge') return 50 + a.tro.tier;
  return (
    { season: 100 - p, event: 90 - p, tour: 85, gold5: 80, five: 70, kwad: 60, medal: 50 - p, verified: 30, debut: 20 }[a.tro.kind] || 0
  );
};
// what to unveil: the new ones, best first; of the RaceGOW lap medals only the best. A pilot's first visit stays quiet unless there is
// something they had to beat other pilots or a whole set of tracks for. Pure, for the test.
function trNew(awards, seen) {
  const has = new Set(seen || []);
  let L = awards.filter(a => a.tro && !has.has(a.id) && (seen || a.tro.kind !== 'badge'));
  const medal = Math.min(9, ...awards.filter(a => a.tro?.kind === 'medal').map(a => a.tro.place));
  L = L.filter(a => a.tro.kind !== 'medal' || a.tro.place === medal).sort((a, b) => TR_WEIGHT(b) - TR_WEIGHT(a));
  if (!seen && !L.some(a => TR_WEIGHT(a) >= 60)) return [];
  return L;
}
function trCheck(race = false) {
  const name = pilotName();
  if (!name || TR.view || document.querySelector('dialog[open]')) return;
  if (race ? !race.on && mode !== 'paused' : mode !== 'menu' || !BD.data || $('#mainMenu').classList.contains('hide')) return;
  if (!race && ['#pilotModal', '#procModal', '#fbModal'].some(q => $(q) && !$(q).classList.contains('hide'))) return;
  const all = store.get('trophySeen', {}),
    k = name.toLowerCase();
  let awards = passAwards(name, passRuns(name), []).filter(a => a.tro);
  if (race) awards = awards.filter(a => /^race\/[a-z]/.test(a.id));
  else
    awards.push(
      ...Object.keys(MT.st.c)
        .map(n => mtTier(n).i && trBadgeAward(n, mtTier(n)))
        .filter(Boolean)
    );
  const fresh = trNew(awards, race ? all[k] || [] : all[k]);
  if (!all[k] || awards.some(a => !all[k].includes(a.id))) {
    all[k] = [...new Set([...(all[k] || []), ...awards.map(a => a.id)])];
    store.set('trophySeen', all);
  }
  if (fresh.length) trOpen(fresh, 0, true);
  if (!race) trBadgesSoon();
}
