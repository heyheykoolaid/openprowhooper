// Trick badges in 3D (bob, 2026-12-25: "jazz up the trick badges"). One more kind of trophy (trophies.js): an enamel pin in the shape of the
// trick's family, the trick's own flight path standing up out of it with the whoop on it, and its name on a ribbon. The higher the tier the
// more there is of it: Bronze, Silver with stars, Gold with laurels, Hall of Fame in blue steel with wings and gems, Legend in rainbow metal
// with a crown and rays. `small` is the one for lists: the trick's letters instead of the picture. What earns a tier is in sim.js.
const TB_SHAPES = [
  '50,6 62,26 96,16 84,54 50,91 16,54 4,16 38,26',
  '50,5 77,13 92,35 92,62 73,85 50,94 27,85 8,62 8,35 23,13',
  '5,19 36,28 50,6 64,28 95,19 82,71 50,93 18,71',
  '50,5 94,48 70,72 50,94 6,48',
  '12,11 88,11 77,33 93,44 50,94 7,44 23,33',
  '50,4 67,20 88,20 88,68 50,94 12,68 12,20 33,20',
  '5,27 26,9 50,21 74,9 95,27 80,78 50,92 20,78',
  '4,50 34,11 91,9 78,50 91,91 34,89',
  '12,10 88,10 88,73 50,93 12,73',
  '28,9 72,9 94,50 72,91 28,91 6,50',
  '50,5 65,23 90,18 84,44 96,62 70,73 50,94 30,73 4,62 16,44 10,18 35,23'
].map(s =>
  s
    .split(' ')
    .map(p => p.split(','))
    .map(([x, y]) => [(x - 50) / 42, (50 - y) / 42])
);
// the outline `d` further in, every side by the same amount (the shapes run clockwise as seen)
function tbInset(L, d) {
  const n = L.length,
    side = i => {
      const [a, b] = [L[(i + n) % n], L[(i + 1) % n]],
        k = Math.hypot(b[0] - a[0], b[1] - a[1]);
      return { a, u: [(b[0] - a[0]) / k, (b[1] - a[1]) / k] };
    };
  const turn = Math.sign(L.reduce((t, p, i) => t + p[0] * L[(i + 1) % n][1] - L[(i + 1) % n][0] * p[1], 0));
  return L.map((p, i) => {
    const A = side(i - 1).u,
      B = side(i).u,
      m = [-(A[1] + B[1]) * turn, (A[0] + B[0]) * turn],
      k = d / (1 + A[0] * B[0] + A[1] * B[1]);
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
}
// the field's enamel, and the colour the flight path glows in
const TB_HUE = [0x0a8fc0, 0xc8142c, 0x6a24d8, 0xd9760c, 0x0c9c62, 0x1f55d8, 0xd01c86, 0xd93a14, 0xc79a08, 0x0a9c94, 0x9a22c8];
const TB_WAY = [0xfff2a0, 0xffe07a, 0x7dffe4, 0xfff6c8, 0xf4ff8a, 0x8ff6ff, 0xfff0a0, 0xffee9a, 0xffffff, 0xf8ff9c, 0x9dffef];
const TB_METAL = ['bronze', 'bronze', 'silver', 'gold', 'steel', 'steel'];
const tbTurn = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
// The flight paths, seen from the side in a field about 1.1 wide: `p` points [x, y, z], `at` where on it the whoop is (0..1) and `r` how it
// is turned, `prop` what it is flown round. The first line whose words are in the trick's name wins; the last of a family is for the rest.
const TB_LOOP = tbTurn(26, u => {
  const a = -Math.PI / 2 + u * Math.PI * 2;
  return [Math.cos(a) * 0.36, 0.02 + Math.sin(a) * 0.36, u * 0.16];
});
const tbFlipX = L => L.map(([x, y, z]) => [-x, y, z]);
const TB_ART = {
  loop: { p: [[-0.62, -0.34, 0], ...TB_LOOP, [0.6, -0.36, 0.16]], at: 0.5, r: [0.5, 0.5, 2.9], prop: 'bar' },
  maverick: { p: tbFlipX([[-0.62, -0.34, 0], ...TB_LOOP, [0.6, -0.36, 0.16]]), at: 0.5, r: [0.5, -0.5, 0.1], prop: 'bar' },
  matty: {
    p: [
      [-0.62, 0.3, 0],
      [-0.3, 0.4, 0],
      [0.1, 0.4, 0],
      [0.4, 0.2, 0.04],
      [0.42, -0.1, 0.08],
      [0.2, -0.34, 0.1],
      [-0.2, -0.36, 0.1],
      [-0.6, -0.26, 0.1]
    ],
    at: 0.52,
    r: [0.5, 0.4, -1.5],
    prop: 'bar'
  },
  split: {
    p: [
      [-0.6, 0.36, 0],
      [-0.2, 0.4, 0],
      [0.2, 0.36, 0.02],
      [0.44, 0.12, 0.05],
      [0.36, -0.18, 0.08],
      [0.05, -0.34, 0.1],
      [-0.58, -0.34, 0.1]
    ],
    at: 0.3,
    r: [0.7, 0.5, 2.6],
    twist: 0.12
  },
  immel: {
    p: [
      [-0.6, -0.34, 0],
      [-0.1, -0.34, 0],
      [0.3, -0.2, 0.03],
      [0.44, 0.08, 0.06],
      [0.26, 0.34, 0.08],
      [-0.1, 0.4, 0.1],
      [-0.6, 0.38, 0.1]
    ],
    at: 0.72,
    r: [0.7, -0.4, 0.5],
    prop: 'bar',
    twist: 0.86
  },
  flip: {
    p: [[-0.62, -0.2, 0], ...tbTurn(20, u => [Math.sin(u * 6.283) * 0.3, 0.08 - Math.cos(u * 6.283) * 0.3, u * 0.14]), [0.62, -0.2, 0.14]],
    at: 0.5,
    r: [0.6, 0.4, 2.9]
  },
  roll: {
    p: tbTurn(40, u => [-0.6 + u * 1.2, 0.04 + Math.sin(u * 15.7) * 0.24, 0.12 + Math.cos(u * 15.7) * 0.16]),
    at: 0.5,
    r: [1.05, 0.45, -0.25],
    big: 1.1
  },
  spin: {
    p: tbTurn(40, u => [Math.cos(0.9 + u * 5.6) * 0.52, 0.02 + Math.sin(0.9 + u * 5.6) * 0.2, 0.14 + Math.sin(0.9 + u * 5.6) * -0.12]),
    mid: [0, 0.04, 0.2],
    r: [0.55, 0.6, 0],
    big: 1.15
  },
  pole: {
    p: tbTurn(70, u => [Math.cos(2.4 + u * 15.7) * 0.4, -0.38 + u * 0.8, Math.sin(2.4 + u * 15.7) * 0.17 + 0.16]),
    at: 0.68,
    r: [1.3, 0.2, 0.9],
    prop: 'pole'
  },
  rope: {
    p: tbTurn(40, u => [Math.cos(-2.2 + u * 5.5) * 0.46, 0.02 + Math.sin(-2.2 + u * 5.5) * 0.38, 0.12 + Math.sin(u * 5) * 0.05]),
    at: 0.5,
    r: [0.5, 1.1, 0.5],
    prop: 'beam'
  },
  rewind: {
    p: [
      [-0.6, -0.24, 0],
      [-0.1, -0.2, 0],
      [0.28, 0, 0.03],
      [0.42, 0.24, 0.06],
      [0.24, 0.4, 0.08],
      [0.04, 0.26, 0.1],
      [-0.16, 0.08, 0.1],
      [-0.6, 0.06, 0.1]
    ],
    at: 0.5,
    r: [0.6, 0.4, -0.8]
  },
  wall: {
    p: [
      [-0.62, -0.3, 0.05],
      [-0.2, -0.14, 0.05],
      [0.16, 0.02, 0.05],
      [0.02, 0.2, 0.08],
      [-0.24, 0.32, 0.1],
      [-0.6, 0.4, 0.1]
    ],
    mid: [0.17, 0.03, 0.18],
    r: [0.5, 0.3, -1.2],
    prop: 'wall'
  },
  dive: {
    p: [
      [-0.6, 0.42, 0],
      [-0.22, 0.44, 0.02],
      [0.02, 0.3, 0.05],
      [0.06, 0, 0.07],
      [0.02, -0.22, 0.08],
      [-0.16, -0.36, 0.1],
      [-0.6, -0.38, 0.1]
    ],
    at: 0.5,
    r: [0.4, 0.4, -1.4],
    prop: 'wall'
  },
  gap: {
    p: [
      [-0.64, -0.2, -0.02],
      [-0.3, -0.04, 0.1],
      [0, 0.04, 0.2],
      [0.3, 0.1, 0.22],
      [0.64, 0.24, 0.2]
    ],
    at: 0.5,
    r: [0.9, 0.3, 1.25],
    prop: 'gate'
  },
  climb: {
    p: [
      [-0.5, -0.38, 0],
      [-0.1, -0.34, 0],
      [0.12, -0.1, 0.04],
      [0.16, 0.2, 0.08],
      [0.16, 0.46, 0.1]
    ],
    at: 0.62,
    r: [0.9, 0.3, 0.7],
    twist: 0.86
  },
  land: {
    p: [
      [-0.6, 0.36, 0],
      [-0.3, 0.26, 0.04],
      [-0.06, 0.02, 0.08],
      [0.1, -0.16, 0.1]
    ],
    mid: [0.1, -0.12, 0.2],
    r: [0.35, 0.5, 0],
    prop: 'ground'
  }
};
const TB_FAM = [
  [
    [/roll|juicy|rubik|cubik/i, 'roll'],
    [/yaw/i, 'spin'],
    [/rewind|snap/i, 'rewind'],
    [/./, 'flip']
  ],
  [
    [/immel/i, 'immel'],
    [/split/i, 'split'],
    [/./, 'loop']
  ],
  [[/./, 'maverick']],
  [[/./, 'matty']],
  [[/./, 'split']],
  [
    [/cradle|rewind|whip/i, 'rewind'],
    [/./, 'pole']
  ],
  [[/./, 'rope']],
  [[/./, 'rewind']],
  [
    [/dive/i, 'dive'],
    [/./, 'wall']
  ],
  [[/./, 'gap']],
  [
    [/eject/i, 'climb'],
    [/disarm|perch|punch/i, 'land'],
    [/./, 'loop']
  ]
];
const tbArt = (fam, name) => TB_FAM[fam].find(([q]) => q.test(name))[1];

function tbField(o, M) {
  const hue = new THREE.Color(TB_HUE[o.fam]),
    css = k => '#' + hue.clone().multiplyScalar(k).getHexString();
  return trCanvas(512, 512, (x, W) => {
    const g = x.createRadialGradient(W / 2, W * 0.42, 10, W / 2, W * 0.45, W * 0.62);
    g.addColorStop(0, css(1.25));
    g.addColorStop(0.55, css(0.62));
    g.addColorStop(1, css(0.14));
    x.fillStyle = g;
    x.fillRect(0, 0, W, W);
    // engine-turned rays under the enamel
    x.globalAlpha = 0.13;
    x.fillStyle = '#fff';
    for (let i = 0; i < 36; i++) {
      const a = (i / 36) * Math.PI * 2;
      x.beginPath();
      x.moveTo(W / 2, W * 0.45);
      x.arc(W / 2, W * 0.45, W, a, a + Math.PI / 36);
      x.fill();
    }
    x.globalAlpha = 1;
    if (!o.small) return;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    trFit(x, o.code, W * 0.66, 210, 'bold $px Bungee, Impact, sans-serif');
    x.lineWidth = 34;
    x.lineJoin = 'round';
    x.strokeStyle = '#10121c';
    x.strokeText(o.code, W / 2, W * 0.5);
    const t = x.createLinearGradient(0, W * 0.36, 0, W * 0.64);
    M.m.plate.forEach((c, i) => t.addColorStop(i / 2, i === 1 && o.tier < 4 ? c : i ? '#fff' : c));
    x.fillStyle = t;
    x.fillText(o.code, W / 2, W * 0.5);
  });
}
// the ribbon with the name: bent a little round the pin, its tails folded behind
function tbRibbon(g, M, o, y) {
  const tex = trCanvas(1024, 200, (x, W, H) => {
    x.fillStyle = '#10121c';
    x.fillRect(0, 0, W, H);
    const t = x.createLinearGradient(0, 0, W, 0);
    (o.tier === 5 ? ['#ff8ac4', '#ffe27a', '#7dffc0', '#7fd8ff', '#c9a2ff'] : [M.m.plate[1], M.m.plate[0], M.m.plate[1]]).forEach(
      (c, i, L) => t.addColorStop(i / (L.length - 1), c)
    );
    x.fillStyle = t;
    x.fillRect(0, 12, W, 9);
    x.fillRect(0, H - 21, W, 9);
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    trFit(x, String(o.head), W - 90, 104, 'bold $px Bungee, Impact, sans-serif');
    x.fillText(String(o.head), W / 2, H / 2 + 6);
  });
  const w = 1.96,
    h = 0.37,
    geo = new THREE.PlaneGeometry(w, h, 40, 1),
    p = geo.attributes.position,
    bend = (x, z) => z - x * x * 0.2;
  for (let i = 0; i < p.count; i++) p.setZ(i, bend(p.getX(i), 0));
  geo.computeVertexNormals();
  const back = geo.clone();
  back.translate(0, 0, -0.03);
  g.add(
    trMesh(
      geo,
      new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: 0.3,
        roughness: 0.4,
        metalness: 0.2
      }),
      0,
      y,
      0.42
    )
  );
  g.add(trMesh(back, M.lo, 0, y, 0.42));
  for (const s of [-1, 1]) {
    const tail = trPlate(
      [
        [0, 0.17],
        [s * 0.42, 0.17],
        [s * 0.3, 0],
        [s * 0.42, -0.17],
        [0, -0.17]
      ],
      0.02,
      M.dark,
      0.008
    );
    tail.position.set(s * 0.8, y - 0.1, 0.12);
    tail.rotation.y = s * 0.25;
    g.add(tail);
  }
}
function tbProp(g, M, kind) {
  const c = new THREE.Group(),
    pipe = (r, L, x, y, z, rx, ry, rz) => c.add(trMesh(new THREE.CylinderGeometry(r, r, L, 20), M.hi, x, y, z, rx, ry, rz));
  if (kind === 'bar') {
    // the end of a bar, coming at you
    pipe(0.085, 0.34, 0, 0.02, 0.12, Math.PI / 2, 0, 0);
    c.add(trMesh(new THREE.CylinderGeometry(0.06, 0.06, 0.02, 20), M.dark, 0, 0.02, 0.29, Math.PI / 2, 0, 0));
  }
  if (kind === 'beam') {
    pipe(0.055, 1.1, 0, 0, 0.08, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) pipe(0.045, 0.42, s * 0.48, -0.2, 0.06, 0, 0, 0);
  }
  if (kind === 'pole') pipe(0.065, 1.2, 0, 0.02, 0.14, 0, 0, 0);
  if (kind === 'wall')
    for (let r = 0; r < 6; r++)
      for (let k = 0; k < 2; k++)
        c.add(trMesh(new THREE.BoxGeometry(0.2, 0.125, 0.12), k ? M.lo : M.hi, 0.42 + k * 0.215 - (r % 2) * 0.05, -0.37 + r * 0.142, 0.07));
  if (kind === 'gate') {
    for (const s of [-1, 1]) pipe(0.045, 0.94, s * 0.25, 0.04, 0.12, 0, 0, 0);
    for (const s of [-1, 1]) pipe(0.045, 0.58, 0, 0.04 + s * 0.47, 0.12, 0, 0, Math.PI / 2);
  }
  if (kind === 'ground') c.add(trMesh(new THREE.BoxGeometry(0.8, 0.07, 0.26), M.hi, 0.12, -0.33, 0.12));
  g.add(c);
}
function tbPicture(g, M, o) {
  const A = TB_ART[tbArt(o.fam, o.head)],
    way = new THREE.CatmullRomCurve3(A.p.map(q => new THREE.Vector3(q[0], q[1], q[2] + 0.1))),
    c = new THREE.Group(),
    lit = M.glow(TB_WAY[o.fam], 1.05);
  c.position.set(0, 0.17, 0.05);
  if (A.prop) tbProp(c, M, A.prop);
  c.add(trMesh(new THREE.TubeGeometry(way, 160, 0.036, 10), lit));
  // the arrow at its end
  const tip = way.getPointAt(1),
    head = trMesh(new THREE.ConeGeometry(0.105, 0.2, 20), lit);
  head.position.copy(tip);
  head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.getTangentAt(1));
  c.add(head);
  // a half roll on the way: a little coil round the path
  if (A.twist) {
    const m = way.getPointAt(A.twist),
      coil = new THREE.CatmullRomCurve3(
        tbTurn(24, u => new THREE.Vector3(m.x - 0.13 + u * 0.26, m.y + Math.sin(u * 12.6) * 0.1, m.z + Math.cos(u * 12.6) * 0.1))
      );
    c.add(trMesh(new THREE.TubeGeometry(coil, 60, 0.018, 8), M.hi));
  }
  const w = trWhoop(o.tier === 5 ? trMats('silver') : M, M.enamel(0xffffff)),
    at = A.mid ? new THREE.Vector3(...A.mid) : way.getPointAt(A.at);
  w.scale.setScalar(0.62 * (A.big || 1));
  w.rotation.set(...A.r);
  trCentre(w, at.x, at.y, at.z);
  trClear(w, 0.09);
  c.add(w);
  g.add(c);
}
// rainbow metal: the colour goes round the pin
function tbRainbow(pin, M) {
  for (const m of [M.hi, M.lo]) {
    m.vertexColors = true;
    m.color.set(m === M.hi ? 0xffffff : 0xa79ad0);
  }
  pin.updateMatrixWorld(true);
  const v = new THREE.Vector3(),
    c = new THREE.Color();
  pin.traverse(o => {
    if (o.material !== M.hi && o.material !== M.lo) return;
    const p = o.geometry.attributes.position,
      a = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      pin.worldToLocal(o.localToWorld(v.fromBufferAttribute(p, i)));
      c.setHSL((Math.atan2(v.y, v.x) / 6.2832 + 1.12 + v.length() * 0.12) % 1, 1, 0.62).toArray(a, i * 3);
    }
    o.geometry.setAttribute('color', new THREE.BufferAttribute(a, 3));
  });
}
TR_KIND.badge = (g, o) => {
  const M = trMats(TB_METAL[o.tier] || 'bronze'),
    sh = TB_SHAPES[o.fam],
    legend = o.tier === 5,
    big = d => tbInset(sh, d);
  const pin = new THREE.Group();
  // the plate, a raised lip round its edge and another round the enamel, the enamel between them
  const lip = (d, w, t, z) => {
    const o = trPlate(big(d), t, M.hi, 0.022, [big(d + w)]);
    o.position.z = z;
    pin.add(o);
  };
  pin.add(trPlate(big(0.03), 0.12, M.lo, 0.045));
  lip(0.03, 0.03, 0.12, 0.09);
  lip(0.15, 0.025, 0.1, 0.09);
  const f = new THREE.ShapeGeometry(new THREE.Shape(big(0.16).map(p => new THREE.Vector2(...p)))),
    uv = f.attributes.uv,
    tex = tbField(o, M);
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2.1 + 0.5, uv.getY(i) / 2.1 + 0.5);
  pin.add(
    trMesh(
      f,
      new THREE.MeshPhysicalMaterial({
        map: tex,
        emissive: 0xffffff,
        emissiveMap: tex,
        emissiveIntensity: o.small ? 0.5 : 0.25,
        roughness: 0.25,
        clearcoat: 0.6,
        clearcoatRoughness: 0.06,
        envMapIntensity: 0.5
      }),
      0,
      0,
      0.112
    )
  );
  // rivets on the corners, gems from the Hall of Fame up
  for (const [i, [x, y]] of sh.entries())
    if (o.tier < 4) pin.add(trMesh(new THREE.SphereGeometry(0.05, 16, 12), M.hi, x * 0.9, y * 0.9, 0.12));
    else {
      const gem = trMesh(
        new THREE.OctahedronGeometry(0.085),
        M.gem(legend ? [0xff4f9a, 0xffb13d, 0x4fe08a, 0x3fbcff, 0x9a6bff][i % 5] : 0x4fd8ff),
        x * 0.9,
        y * 0.9,
        0.15
      );
      gem.scale.z = 0.7;
      pin.add(gem);
    }
  if (o.tier === 2 || o.tier === 3)
    for (const s of o.tier === 2 ? [0] : [-1, 0, 1]) {
      const star = trPlate(trStar(s ? 0.13 : 0.18), 0.05, M.hi, 0.015);
      star.position.set(s * 0.34, 1.2 - Math.abs(s) * 0.06, 0.08);
      star.rotation.z = -s * 0.25;
      pin.add(star);
    }
  if (o.tier === 3)
    for (const s of [-1, 1]) {
      const l = trLaurel(M, s, 1.22, 12);
      l.position.set(0, -1.2, -0.1);
      pin.add(l);
    }
  // wings: three feathers a side
  if (o.tier >= 4)
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const L = 0.92 - i * 0.15,
          q = trPlate(
            [
              [0, -0.07],
              [s * L * 0.7, -0.09],
              [s * L, 0.05],
              [s * L * 0.6, 0.09],
              [0, 0.08]
            ],
            0.035,
            i % 2 ? M.lo : M.hi,
            0.015
          );
        q.position.set(s * 0.72, 0.3 - i * 0.17, -0.1 - i * 0.02);
        q.rotation.z = s * (0.62 - i * 0.2);
        pin.add(q);
      }
  if (legend) {
    for (let i = 0; i < 24; i++) {
      const L = i % 2 ? 1.3 : 1.46,
        ray = trPlate(
          [
            [0.6, -0.07],
            [L, 0],
            [0.6, 0.07]
          ],
          0.02,
          i % 2 ? M.lo : M.hi,
          0.01
        );
      ray.position.z = -0.2;
      ray.rotation.z = (i / 24) * Math.PI * 2;
      pin.add(ray);
    }
    const crown = trPlate(
      [
        [-0.36, 0],
        [0.36, 0],
        [0.46, 0.4],
        [0.2, 0.2],
        [0, 0.5],
        [-0.2, 0.2],
        [-0.46, 0.4]
      ],
      0.1,
      M.hi,
      0.025
    );
    crown.position.set(0, 1.06, 0.16);
    pin.add(crown);
    for (const [x, y, c] of [
      [-0.46, 0.42, 0x3fbcff],
      [0, 0.53, 0xff4f9a],
      [0.46, 0.42, 0x4fe08a]
    ])
      pin.add(trMesh(new THREE.SphereGeometry(0.065, 18, 14), M.gem(c), x, 1.06 + y, 0.16));
  }
  if (!o.small) {
    tbPicture(pin, M, o);
    tbRibbon(pin, M, o, -0.62);
  }
  if (o.lvl > 1 && !o.small) {
    const t = trCanvas(128, 128, (x, W) => {
      x.fillStyle = '#10121c';
      x.fillRect(0, 0, W, W);
      x.textAlign = 'center';
      x.textBaseline = 'middle';
      x.fillStyle = '#fff';
      trFit(x, '×' + o.lvl, W * 0.76, 74, 'bold $px Bungee, Impact, sans-serif');
      x.fillText('×' + o.lvl, W / 2, W / 2 + 4);
    });
    pin.add(trMesh(new THREE.CylinderGeometry(0.27, 0.27, 0.08, 40), M.hi, 0, -1.08, 0.3, Math.PI / 2, 0, 0));
    pin.add(
      trMesh(
        new THREE.CircleGeometry(0.22, 40),
        new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.5 }),
        0,
        -1.08,
        0.345
      )
    );
  }
  pin.position.y = 1.2;
  g.add(pin);
  if (legend) tbRainbow(pin, M);
  return M;
};
// A badge to draw: the trick, its tier (1-5) and Legend level. Null for a name the catalogue does not have.
// the tricks of our own, which the drawn enamel set has no entry for: [family, letters]
const TB_OURS = {
  'Half Matty Pendulum': [3, 'HMP'],
  'Juicy Tornado': [0, 'JT'],
  Rollback: [7, 'RB'],
  'Juicy Rollback': [7, 'JR'],
  'Cube Eject': [9, 'CE'],
  'Loop to Matty': [3, 'LM'],
  'Inverted Uh-uh': [0, 'IU'],
  INVERTED: [0, 'IN'],
  Gaps: [9, 'G'],
  'Corner Climb': [5, 'CC'],
  'Wall Stick': [8, 'WS'],
  'Disarm Flip': [10, 'DF'],
  'Disarm Roll': [10, 'DR'],
  'Disarm Spin': [10, 'DS'],
  'Dead Pirate Spin': [10, 'DP'],
  'Disarm Loop': [10, 'DL']
};
function trBadge(name, tier, lvl = 1, small = false) {
  const c = opwEnamel.of(name) || (Object.hasOwn(TB_OURS, name) && TB_OURS[name]);
  if (!c || !(tier >= 1 && tier <= 5)) return null;
  return {
    kind: 'badge',
    head: String(name).trim(),
    tier,
    lvl: tier === 5 ? Math.max(1, +lvl || 1) : 1,
    fam: c[0],
    code: c[1],
    small: small ? 1 : 0
  };
}
// One of this pilot's own badges as an award, for the close-up and the unveiling. `loose`: the cabinet takes badges from the pinned ones only.
function trBadgeAward(name, t) {
  const tro = trBadge(name, t.i, t.lvl);
  return (
    tro && {
      id: `b/${name}/${t.i}/${t.lvl}`,
      label: name,
      detail: S.badgeLabel(t.i, t.lvl),
      how: `${t.n} clean landings. Next: ${t.nextName} at ${t.next}.`,
      own: true,
      loose: true,
      tro
    }
  );
}
// the badges a few landings away (`SOON_AT`), so the call-out in the air has its picture; at most `SOON_N`
const SOON_AT = 4,
  SOON_N = 8;
function trBadgesSoon() {
  const near = Object.keys(MT.st.c)
    .map(n => ({ n, t: mtTier(n) }))
    .filter(({ t }) => t.next - t.n <= SOON_AT)
    .sort((a, b) => a.t.next - a.t.n - (b.t.next - b.t.n))
    .slice(0, SOON_N);
  for (const { n, t } of near) {
    const up = S.badgeTier(t.next);
    trSoon(trBadge(n, up.i, up.lvl));
  }
}
