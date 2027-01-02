// The parts on top of a whoop's frame, drawn after the real ones: flight controller boards, cameras, video transmitters and canopies.
// One builder for the Garage and for flight, so the two can never look different. Everything is in millimetres; each part is merged into a
// few meshes with vertex colours. Sources and sizes: docs/garage-parts.md.
const KIT_POST = 18.38; // centre to a board hole: a 26 mm square mounted corner forward

// The cameras. `mass` is the camera alone, or with its video transmitter where it needs one (`vtx`); `fov` is what the maker publishes.
const KIT_BOX = {
  c03: { w: 11, h: 15 },
  c02: { w: 13, h: 11 },
  air: { w: 11, h: 13 },
  ant: { w: 14, h: 14 },
  hdzero: { w: 14, h: 14 },
  walksnail: { w: 14, h: 14 },
  o4: { w: 13.4, h: 12.4 }
};
const fittedCamera = sp => (S.PARTS.cameras[sp.camera] ? sp.camera : 'c03');
// a digital camera's transmitter is a second board on the stack: the canopy and camera stand this much higher (mm)
const kitLift = sp => (S.PARTS.cameras[fittedCamera(sp)].vtx ? 3.6 : 0);

function kitBuilder() {
  const T = THREE,
    B = {},
    c = new T.Color();
  const put = (bucket, geo, color, x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) => {
    const b = (B[bucket] ??= { pos: [], nor: [], col: [] });
    if (rz) geo.rotateZ(rz);
    if (rx) geo.rotateX(rx);
    if (ry) geo.rotateY(ry);
    geo.translate(x, y, z);
    const g = geo.index ? geo.toNonIndexed() : geo;
    c.setHex(color);
    for (const v of g.attributes.position.array) b.pos.push(v);
    for (const v of g.attributes.normal.array) b.nor.push(v);
    for (let i = 0; i < g.attributes.position.count; i++) b.col.push(c.r, c.g, c.b);
    geo.dispose();
  };
  const MAT = {
    plastic: { roughness: 0.52, metalness: 0.05 },
    metal: { roughness: 0.32, metalness: 0.65 },
    glass: { roughness: 0.06, metalness: 0.55 }
  };
  return {
    put,
    box: (color, x, y, z, w, h, d, ry = 0, bucket = 'plastic') => put(bucket, new T.BoxGeometry(w, h, d), color, x, y, z, ry),
    // an upright cylinder
    disc: (color, x, y, z, r, h, n = 14, bucket = 'plastic', r2 = r) => put(bucket, new T.CylinderGeometry(r, r2, h, n), color, x, y, z),
    // a cylinder along the camera's view (-z), from z0 forward to z1
    barrel: (color, z0, z1, r0, r1 = r0, bucket = 'plastic', n = 28, open = false) =>
      put(bucket, new T.CylinderGeometry(r1, r0, z0 - z1, n, 1, open), color, 0, 0, (z0 + z1) / 2, 0, -Math.PI / 2),
    done(group = new T.Group()) {
      for (const [k, b] of Object.entries(B)) {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
        g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
        // boards and chips are matt ('mask'): a shine on a flat black board took the colour of the Garage's side light
        group.add(
          new T.Mesh(
            g,
            k === 'mask' ? new T.MeshLambertMaterial({ vertexColors: true }) : new T.MeshStandardMaterial({ vertexColors: true, ...MAT[k] })
          )
        );
      }
      return group;
    }
  };
}

const KC = {
  black: 0x17191e,
  chip: 0x0b0c0f,
  gold: 0xd9ab45,
  tin: 0xb9bdc4,
  tan: 0xa8845a,
  cream: 0xcfc4a4,
  white: 0xd2d0c8,
  rubber: 0x0e0f12
};
// Parts soldered on one face of a board. `up` = 1 for the top face, -1 for the underside.
function kitFace(K, up, half) {
  const y = h => up * (half + h);
  return {
    chip(x, z, w, d, pins = 0, h = 0.8, ry = 0) {
      K.box(KC.chip, x, y(h / 2), z, w, h, d, ry, 'mask');
      const co = Math.cos(ry),
        si = Math.sin(ry);
      for (let i = 0; i < pins; i++)
        for (const s of [-1, 1]) {
          const t = (i + 0.5) / pins - 0.5;
          for (const [u, v, a, b] of [
            [t * w * 0.9, (s * d) / 2, 0.2, 0.46],
            [(s * w) / 2, t * d * 0.9, 0.46, 0.2]
          ])
            K.box(KC.tin, x + u * co + v * si, y(0.09), z - u * si + v * co, a, 0.18, b, ry, 'metal');
        }
    },
    // small capacitors and resistors in a row
    row(x, z, dx, dz, n, w = 1, d = 0.55, ry = 0) {
      for (let i = 0; i < n; i++) {
        K.box(KC.tin, x + dx * i, y(0.18), z + dz * i, w, 0.36, d, ry, 'metal');
        K.box(i % 3 === 1 ? 0x1c1d21 : KC.tan, x + dx * i, y(0.21), z + dz * i, w * 0.56, 0.42, d * 1.03, ry);
      }
    },
    pad: (x, z, r = 0.7) => K.disc(KC.gold, x, y(0.05), z, r, 0.12, 12, 'metal'),
    tab: (x, z, w, d, ry = 0) => K.box(KC.gold, x, y(0.05), z, w, 0.12, d, ry, 'metal'),
    // a plug housing whose opening looks along +z before it is turned
    plug(x, z, w, d, h, ry = 0, color = KC.cream, n = 3) {
      const at = (u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)];
      K.box(color, x, y(h / 2), z, w, h, d, ry);
      const [mx, mz] = at(0, d / 2);
      K.box(0x2a2720, mx, y(h * 0.55), mz, w * 0.78, h * 0.56, 0.08, ry);
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * w * 0.74,
          [a, b] = at(u, d / 2 + 0.02),
          [e, f] = at(u, -d / 2 - 0.35);
        K.box(KC.gold, a, y(h * 0.55), b, 0.26, 0.26, 0.12, ry, 'metal');
        K.box(KC.tin, e, y(0.1), f, 0.34, 0.2, 0.8, ry, 'metal');
      }
    },
    // an upright socket: four walls round an open well that looks straight away from the board, the pins standing in it in n x rows
    socket(x, z, w, d, h, ry = 0, color = KC.cream, n = 3, rows = 1) {
      const wall = 0.55,
        at = (u, v) => [x + u * Math.cos(ry) + v * Math.sin(ry), z - u * Math.sin(ry) + v * Math.cos(ry)],
        part = (c, u, v, h0, h1, a, b, m) => {
          const [px, pz] = at(u, v);
          K.box(c, px, y((h0 + h1) / 2), pz, a, h1 - h0, b, ry, m);
        };
      for (const f of [-1, 1]) {
        part(color, 0, (f * (d - wall)) / 2, 0, h, w, wall);
        part(color, (f * (w - wall)) / 2, 0, 0, h, wall, d - wall * 2);
      }
      part(0x6f684f, 0, 0, 0, h * 0.3, w - wall * 2, d - wall * 2); // the well's floor, in its own shade
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * (w - wall * 2);
        for (let r = 0; r < rows; r++) part(KC.gold, u, (r - (rows - 1) / 2) * 1.1, h * 0.3, h * 0.85, 0.36, 0.36, 'metal');
        part(KC.tin, u, -d / 2 - 0.3, 0, 0.2, 0.34, 0.7, 'metal');
      }
    }
  };
}
// The outline of a board as THREE.Shape points in (x, -z), with its holes; extruded and laid flat.
function kitPlate(K, pts, holes, half, color = KC.black, bucket = 'mask') {
  const s = new THREE.Shape();
  pts(s);
  for (const [x, z] of holes) {
    const h = new THREE.Path();
    h.absarc(x, -z, 1.6, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  const g = new THREE.ExtrudeGeometry(s, { depth: half * 2, bevelEnabled: false, curveSegments: 9 });
  g.translate(0, 0, -half);
  K.put(bucket, g, color, 0, 0, 0, 0, -Math.PI / 2);
  for (const [x, z] of holes) {
    K.put('plastic', new THREE.TorusGeometry(1.4, 0.55, 6, 16), KC.rubber, x, half * 0.6, z, 0, Math.PI / 2); // the rubber grommet
    K.put('plastic', new THREE.TorusGeometry(1.4, 0.55, 6, 16), KC.rubber, x, -half * 0.6, z, 0, Math.PI / 2);
  }
}

// Where each board's antenna socket is (x, z, how far below the usual height) and where its motor wires leave
// (x, front z, rear z, and how high over the frame's plate: 0.7 = the mouth of an upright socket), mm.
const KIT_SPOTS = {
  air: { ufl: [-13.3, 1.1], wire: [11.2, -1.5, 5] },
  std: { ufl: [-4, 8.6, 0.4], wire: [8.5, -8.5, 5] },
  matrix2: { ufl: [4.6, -7.4], wire: [12.6, -3.4, 3.4, 0.7] },
  matrixhd: { ufl: [-2.7, -14.2], wire: [12.8, -3.5, 3.5, 0.7] },
  hummingbird: { ufl: [-1.4, -7.5], wire: [12.6, -3, 3, 0.7] },
  x12: { ufl: [5.1, 11.5], wire: [13.6, -4, 4, 0.7] },
  gokuhd: { ufl: [3.2, -14.5], wire: [15, -4, 4] }
};
const kitSpots = id => KIT_SPOTS[id] || KIT_SPOTS.std;

// The popular boards (bob, 2026-12-25), after the makers' photos: { white, plate(shape), holes, parts({ top, low, box, at, a, ufl, usb }), labels }.
// at(u, v) = along the right-rear and the left-rear edge of a square standing on its corner; `a` turns a part square to those edges.
const kitEars = P => [
  [-P, 0],
  [P, 0],
  [0, P],
  [0, -P]
];
// four arms round the posts (r = the ring round a hole): each widens to half width w at `from` mm short of the post, runs straight in to
// `to` mm from the middle, and the board's sides between the arms are drawn in toward (c, c)
const kitArms = (P, r, w, from, to, c) => s => {
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2,
      q = (x, y) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];
    if (!i) s.moveTo(...q(P - from, -w));
    s.quadraticCurveTo(...q(P - from * 0.35, -w), ...q(P + r * 0.7, -r * 0.7));
    s.absarc(...q(P, 0), r, t - Math.PI / 4, t + Math.PI / 4, false);
    s.quadraticCurveTo(...q(P - from * 0.35, w), ...q(P - from, w));
    s.lineTo(...q(to, w));
    s.quadraticCurveTo(...q(c, c), ...q(w, to));
    s.lineTo(...q(w, P - from));
  }
};
// a square of half side h standing on its corner, its corners rounded
const kitDiamond = (h, r) => s => {
  const c = (h - r) * Math.SQRT2;
  for (let i = 0; i < 4; i++) {
    const t = (i * Math.PI) / 2;
    s.absarc(c * Math.cos(t), c * Math.sin(t), r, t - Math.PI / 4, t + Math.PI / 4, false);
  }
};
const KIT_BOARDS = {
  // BETAFPV Matrix 1S 5IN1 II: a square on its corner with the front corner cut flat, three posts, motor plugs in pairs under the side ears
  matrix2: {
    holes: P => kitEars(P).slice(0, 3),
    plate: P => s => {
      s.moveTo(-5.6, 13);
      s.lineTo(5.6, 13);
      s.lineTo(P - 1.6, 2.9);
      s.absarc(P, 0, 2.75, Math.PI / 2, -Math.PI / 2, true);
      s.lineTo(P - 1.6, -2.9);
      s.lineTo(2.9, -P + 1.6);
      s.absarc(0, -P, 2.75, 0, -Math.PI, true);
      s.lineTo(-2.9, -P + 1.6);
      s.lineTo(-P + 1.6, -2.9);
      s.absarc(-P, 0, 2.75, -Math.PI / 2, -Math.PI * 1.5, true);
      s.lineTo(-P + 1.6, 2.9);
    },
    parts({ top, low, box, at, a, ufl, usb }) {
      top.chip(-4.4, -5, 7, 7, 12, 0.9, a);
      top.chip(-8.7, 2.2, 3.2, 4, 4, 0.8, a);
      top.chip(4.6, 6.6, 4.8, 4.8, 8, 0.8, a);
      top.chip(-1.4, 10.4, 3.6, 3.6, 5, 0.8, a);
      top.chip(9.6, -2.4, 3, 3, 4, 0.8, a);
      top.chip(1.2, -10.9, 2.6, 2.6, 4);
      ufl(4.6, -7.4);
      top.plug(3.4, -0.6, 5, 2.6, 1.8, a, KC.white, 4);
      for (const s of [-1, 1])
        for (let i = 0; i < 3; i++) {
          top.pad(s * (13.4 - i * 1.35), -3.4 - i * 1.35, 0.6);
          top.pad(s * (13.4 - i * 1.35), 3.4 + i * 1.35, 0.6);
        }
      top.pad(-6.6, 10.5, 1);
      top.pad(-4.6, 12.5, 1);
      top.row(-3.6, 3, 0.85, 0.85, 4, 1, 0.55, a);
      top.row(8.6, 1.4, -0.85, 0.85, 4, 0.6, 1, a);
      top.row(-10.4, -2.8, 0.85, -0.85, 4, 0.6, 1, a);
      top.row(1.4, 12.6, 0.85, -0.85, 3, 0.6, 0.9, a);
      for (const s of [-1, 1]) {
        for (const f of [-1, 1]) {
          low.socket(s * 12.6, f * 3.4, 5, 3.4, 3.6, f > 0 ? s * a : Math.PI - s * a);
          for (let i = 0; i < 2; i++) low.chip(s * (7.6 - i * 3), f * (3.6 + i * 3), 2.8, 2.8, 3, 0.7, a);
        }
        low.chip(s * 12.2, 0, 2.4, 2.4, 3, 0.7, a);
      }
      low.chip(-1.4, -9.8, 3.8, 3.8, 6, 0.8, a);
      low.chip(0, 0, 5, 5, 8, 0.8, a);
      box(0xd6b02a, 4.2, -1.25, -9.4, 2.2, 1.4, 1.6);
      box(0x9a9da3, -1.8, -1.45, 10, 2.8, 1.9, 2.8, a);
      low.socket(0, 13.6, 6.2, 3.5, 3.4, 0, KC.white, 4, 2);
    },
    labels: a => [
      { t: 'STM32G473', x: -4.4, z: -5, w: 5.6, h: 1.4, up: 1.4, c: '#17191d', f: '#9a9fa3', ry: a },
      { t: 'Matrix 5IN1', x: 0, z: 15, w: 4, h: 0.9, up: 0.5 }
    ]
  },
  // BETAFPV Matrix 1S 3IN1 HD: four broad arms with pointed ends, the transmitter's big white plug on the rear one, two upright motor sockets under each side one
  matrixhd: {
    holes: kitEars,
    plate: P => kitArms(P, 2.3, 5.3, 5, 8.3, 5.3),
    parts({ top, low, box, ufl }) {
      top.chip(-2.4, -10.3, 4.7, 4.7, 7);
      top.chip(2.6, -7.4, 3.2, 3.2, 5);
      top.chip(-1.4, -4.2, 2.6, 2.6, 3);
      top.chip(0, 2.9, 6, 5, 0);
      ufl(-2.7, -14.2);
      top.plug(1, 10.4, 8.5, 4.2, 3, Math.PI / 2, KC.white, 6);
      for (let i = 0; i < 4; i++) top.tab(4.4, 7.4 + i * 1.7, 0.9, 1.1);
      for (const i of [0, 1]) {
        top.pad(-4.2, 8.4 + i * 2.4, 0.75);
        top.tab(-4.2, 13.4 + i * 1.6, 1.2, 0.9);
      }
      for (const s of [-1, 1]) {
        top.chip(s * 13.9, -1.75, 3.2, 3.2);
        top.chip(s * 13.9, 1.75, 3.2, 3.2);
        top.chip(s * 10.3, 0, 3.4, 3.4);
        for (const f of [-1, 1]) {
          top.chip(s * 6, f * 2.65, 3.3, 3.3, 5);
          top.row(s * 11.1, f * 4.2, s * 1.05, 0, 3, 0.6, 1);
          low.socket(s * 12.8, f * 3.5, 5.4, 3.4, 3.6, f > 0 ? 0 : Math.PI);
          low.chip(s * 7.9, f * 3.6, 3.3, 3.3, 4);
        }
        low.chip(s * 12.7, 0, 3.4, 3.2, 4);
        low.row(s * 9.2, -0.7, 0, 1.4, 2, 1.8, 1);
      }
      low.chip(0, -2, 7.6, 7.6, 12);
      low.chip(-1.6, -11.6, 5.5, 5.5, 8);
      box(0xd6b02a, 4.2, -1, -11.5, 2, 1, 3.2);
      low.chip(3.2, 6, 2.6, 2.6, 3);
      low.chip(-0.5, 8.2, 2.8, 2.8, 4);
      low.chip(3.7, 10, 2.8, 3.6);
      low.row(-1.6, 5, -1.1, 0, 3, 0.7, 1.1);
      for (const i of [0, 1]) low.pad(-4.2, 8.4 + i * 2.4, 0.75);
      low.socket(0, 13.9, 6.6, 3.9, 3.4, 0, KC.white, 4, 2);
    },
    labels: () => [{ t: 'HD 1S BL', x: 0, z: 2.9, w: 4.6, h: 1.1, up: 1.3, c: '#0b0c0f', f: '#9a9fa3' }]
  },
  // NewBeeDrone HummingBird V4: four arms with broad drawn-in sides, gold pads along every edge, two upright motor sockets under each side arm, in line with it, an upright USB-C under the rear one
  hummingbird: {
    holes: kitEars,
    plate: P => kitArms(P, 2.6, 4.6, 2.5, P - 2.5, 6.45),
    parts({ top, low, box, at, a, ufl, usb }) {
      top.chip(...at(-0.8, -1.9), 7, 7, 12);
      top.plug(...at(-8.6, -9), 4.6, 3.2, 2, Math.PI, KC.white, 3);
      ufl(...at(-6.3, -4.3));
      for (const [u, v, w] of [
        [5.2, -7.9, 3.4],
        [7.9, -4, 3],
        [-5.9, 3.8, 3.8],
        [-1.9, 7.1, 3.8],
        [5.2, 0.4, 3]
      ])
        top.chip(...at(u, v), w, w, 5);
      box(KC.tin, ...[at(1, 3.6)].flatMap(([x, z]) => [x, 0.8, z]), 1.6, 0.7, 2.8, 0, 'metal');
      box(KC.tin, ...[at(10.6, 8)].flatMap(([x, z]) => [x, 0.8, z]), 2.2, 0.7, 2.2, 0, 'metal');
      for (let i = 0; i < 4; i++) {
        const u = 15.4 - i * 1.5,
          v = 3.7 + i * i * 0.13;
        for (const s of [-1, 1]) {
          top.tab(s * v, -u, 1, 1, a);
          for (const f of [-1, 1]) top.tab(s * u, f * v, 1.1, 1.3, s * f * 0.3);
        }
      }
      top.row(...at(3, 5.6), 1.1, 0, 5, 0.7, 1.1);
      top.row(...at(7.6, 3.4), -0.5, 1.1, 4, 1);
      top.row(...at(-4, -7.4), 1.15, 0, 5, 0.6, 1);
      for (const s of [-1, 1]) {
        for (const f of [-1, 1]) low.socket(s * 12.6, f * 3, 5, 3.6, 3.6, f > 0 ? Math.PI : 0, KC.white);
      }
      low.chip(...at(-5.4, -5.6), 5.4, 5.4, 9);
      low.chip(...at(1.8, -2.8), 4.6, 4.6, 7);
      low.chip(...at(-4.8, 2), 3.6, 3.6, 5);
      box(0x55585e, ...[at(5.1, 3.8)].flatMap(([x, z]) => [x, -1.45, z]), 3.6, 2, 3.6);
      box(0xd6b02a, ...[at(-10, -10)].flatMap(([x, z]) => [x, -1, z]), 1.8, 1, 1.8);
      usb(0, 13.4, 4.6, KC.gold);
    },
    labels: a => [
      { t: 'STM32F411', x: at45(-0.8, -1.9)[0], z: at45(-0.8, -1.9)[1], w: 5.6, h: 1.4, up: 1.3, c: '#17191d', f: '#9a9fa3' },
      { t: 'HMB V4', x: 0, z: 15, w: 4.2, h: 1.1, up: 0.5 }
    ]
  },
  // Happymodel X12: a square with rounded corners, the long OSD chip on its left front edge, four standing motor plugs and an upright USB-C under it
  x12: {
    holes: kitEars,
    plate: () => kitDiamond(14.9, 2),
    parts({ top, low, box, at, a, ufl, usb }) {
      top.chip(...at(0, 0.5), 7, 7, 12, 0.9, a);
      top.chip(...at(-8.6, 1.4), 8.4, 4.6, 10, 1, a);
      top.chip(...at(7, 9), 6, 6, 10, 0.8, a);
      top.chip(...at(-7, -6.8), 4, 4, 6);
      top.chip(...at(6.4, 3.4), 3, 3, 4, 0.8, a);
      top.chip(...at(6.4, -3.6), 2.6, 2.6, 4, 0.8, a);
      box(0x9a9da3, ...[at(11.2, -3.4)].flatMap(([x, z]) => [x, 1.35, z]), 3.8, 1.9, 3.8, a);
      ufl(...at(11.8, 4.5));
      box(0x1d1f24, ...[at(-1.2, 13.2)].flatMap(([x, z]) => [x, 1.5, z]), 3.6, 2.2, 2.4, a);
      box(KC.tin, ...[at(-10.6, 8.4)].flatMap(([x, z]) => [x, 0.8, z]), 2.2, 0.7, 1.8, a, 'metal');
      box(KC.tin, ...[at(4.8, 0.4)].flatMap(([x, z]) => [x, 0.8, z]), 1.4, 0.7, 2.6, a, 'metal');
      for (let i = 0; i < 4; i++) {
        top.pad(...at(-13.2, -0.6 - i * 1.9), 0.65);
        top.pad(...at(-3.6 + i * 2, -13.2), 0.65);
        top.pad(...at(12.9, -5 - i * 1.5), 0.5);
      }
      top.row(...at(-1.4, -6.6), 0.8, 0.8, 5, 1, 0.55, a);
      top.row(...at(-5, -11), 0.85, 0.85, 4, 1.4, 0.8, a);
      top.row(...at(3, 6), 0.8, 0.8, 4, 1, 0.55, a);
      top.row(...at(-4.6, 7.8), 0.8, 0.8, 5, 1, 0.55, a);
      for (const s of [-1, 1]) {
        low.socket(...at(s * 12.4, s * -6.8), 4.8, 3.2, 4, a + (s > 0 ? Math.PI / 2 : -Math.PI / 2));
        low.socket(...at(s * 6.8, s * -12.4), 4.8, 3.2, 4, a + (s > 0 ? Math.PI : 0));
        for (let r = 0; r < 2; r++)
          for (let i = 0; i < 3; i++) low.chip(...at(s * (3.4 + r * 3.4), (i - 1) * 3.4 - s), 2.8, 2.8, 0, 0.7, a);
      }
      low.plug(...at(-10.6, -9.6), 4.6, 2.8, 2.4, 0, KC.white, 4);
      usb(...at(9, 9), 5.4);
    },
    labels: a => [
      { t: 'STM32F411', x: at45(0, 0.5)[0], z: at45(0, 0.5)[1], w: 5.6, h: 1.4, up: 1.4, c: '#17191d', f: '#9a9fa3', ry: a },
      { t: 'X12', x: 0, z: -14.8, w: 3, h: 1.2, up: 0.5 }
    ]
  },
  // Flywoo GOKU F405 HD: a white square, orange-topped plug for the digital transmitter, solder pads for the motors, an upright USB-C under it
  gokuhd: {
    white: true,
    holes: kitEars,
    plate: () => kitDiamond(15, 2.2),
    parts({ top, low, box, at, a, ufl, usb }) {
      top.chip(0, 0, 5.6, 5.6, 9);
      top.chip(...at(-8.7, -7.8), 5, 5, 8);
      top.chip(...at(-3, -4.7), 4, 4, 6);
      top.chip(...at(-3.4, 9), 4.8, 4.8, 7);
      top.chip(...at(6.2, 3.2), 3.4, 3.4, 5);
      top.chip(...at(7.4, -5), 2.8, 2.8, 5, 0.8, a);
      ufl(...at(-8, -12.5));
      box(0x6c7076, ...[at(4, 6.5)].flatMap(([x, z]) => [x, 1.45, z]), 4, 2, 4);
      box(0x6c7076, ...[at(7.4, -8.9)].flatMap(([x, z]) => [x, 1.45, z]), 4, 2, 4, a);
      box(KC.white, ...[at(12.7, 0.5)].flatMap(([x, z]) => [x, 1.65, z]), 8, 2.4, 3.8, a);
      box(0xe07b26, ...[at(12.7, 0.5)].flatMap(([x, z]) => [x, 2.9, z]), 7.8, 0.14, 3.6, a);
      box(KC.tin, ...[at(-1, -8.6)].flatMap(([x, z]) => [x, 0.8, z]), 2.2, 0.7, 1.6, a, 'metal');
      box(KC.tin, ...[at(-5.6, 5.4)].flatMap(([x, z]) => [x, 0.8, z]), 2.2, 0.7, 1.6, a, 'metal');
      for (let i = 0; i < 3; i++)
        for (const s of [-1, 1])
          for (const f of [top, low]) {
            f.tab(...at(s * -13.7, s * (5.8 + i * 1.75)), 1.1, 2, a);
            f.tab(...at(s * -(5.9 + i * 1.75), s * 13.7), 2, 1.1, a);
          }
      for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) top.tab(...at(-11.8 - j * 1.8, -1.5 + i * 2), 1.2, 1.4, a);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) top.tab(...at(3.4 - i * 2, -11.8 - j * 1.8), 1.4, 1.2, a);
      top.pad(...at(0.8, 13.1), 1);
      top.pad(...at(4.3, 13.1), 1);
      top.row(...at(1, -4), 0.9, 0.9, 3, 1.1, 0.8, a);
      top.row(...at(8.2, 7), 0.9, 0.9, 3, 1.1, 0.8, a);
      top.row(...at(-1, 4.6), 1.1, 0, 4, 0.6, 1);
      for (const s of [-1, 1])
        for (const [u, v] of [
          [11.2, -7],
          [8, -7],
          [8, -10.4],
          [4.8, -10.4],
          [11.2, -3.6],
          [1.6, -11.4]
        ])
          low.chip(...at(s * u, s * v), 2.9, 2.9, 0, 0.7, a);
      low.chip(...at(-9.4, -8), 5, 5, 8, 0.8, a);
      low.chip(...at(-3, -2.6), 3.2, 3.2, 5, 0.8, a);
      low.chip(...at(3, 2.6), 3.2, 3.2, 5, 0.8, a);
      low.chip(...at(-3, 3.4), 3.2, 3.2, 5, 0.8, a);
      low.chip(...at(3, -3.4), 3.2, 3.2, 5, 0.8, a);
      usb(...at(9.2, 9.2), 6);
    },
    labels: a => [
      {
        t: 'F405 HD',
        x: at45(12.7, 0.5)[0],
        z: at45(12.7, 0.5)[1],
        w: 6.6,
        h: 2,
        up: 3.05,
        c: '#e07b26',
        f: '#ffffff',
        ry: a
      },
      { t: 'FLYWOO', x: at45(-8.6, 0.6)[0], z: at45(-8.6, 0.6)[1], w: 5.4, h: 1.3, up: 0.5, c: '#dfe1e4', f: '#1c1e22', ry: -a }
    ]
  }
};
const at45 = (u, v) => [(u - v) * Math.SQRT1_2, (u + v) * Math.SQRT1_2];

// A flight controller, corner forward; y = 0 is the middle of the board, -z the front. `labels` are printed on by the Garage only.
function kitBoard(id) {
  const K = kitBuilder(),
    P = KIT_POST,
    half = 0.45,
    top = kitFace(K, 1, half),
    low = kitFace(K, -1, half),
    labels = [];
  if (KIT_BOARDS[id]) {
    const b = KIT_BOARDS[id],
      a = Math.PI / 4;
    kitPlate(K, b.plate(P), b.holes(P), half, b.white ? 0xdfe1e4 : KC.black);
    b.parts({
      top,
      low,
      box: K.box,
      at: at45,
      a,
      ufl(x, z) {
        K.box(KC.cream, x, half + 0.25, z, 2.6, 0.5, 2.6);
        K.put('metal', new THREE.TorusGeometry(0.95, 0.22, 6, 16), KC.gold, x, half + 0.8, z, 0, Math.PI / 2);
        K.disc(KC.gold, x, half + 0.55, z, 0.3, 0.9, 8, 'metal');
      },
      // an upright USB-C socket under the board, h tall and opening downward: a thin shell with round ends, the tongue inside,
      // solder pins on its front side and a mounting tab at each corner
      usb(x, z, h, color = KC.tin) {
        const oval = (w, d, S = THREE.Shape) => {
            const o = new S(),
              r = d / 2,
              c = w / 2 - r;
            o.absarc(c, 0, r, -Math.PI / 2, Math.PI / 2, false);
            o.absarc(-c, 0, r, Math.PI / 2, Math.PI * 1.5, false);
            return o;
          },
          put = (shape, bucket, c, from, to) => {
            const g = new THREE.ExtrudeGeometry(shape, { depth: to - from, bevelEnabled: false, curveSegments: 8 });
            K.put(bucket, g, c, x, -half - to, z, 0, -Math.PI / 2);
          },
          shell = oval(8.9, 3.3);
        shell.holes.push(oval(8.3, 2.7, THREE.Path));
        put(shell, 'metal', color, 0, h);
        put(oval(8.3, 2.7), 'mask', KC.rubber, 0, h * 0.4);
        K.box(0x33353b, x, -half - h * 0.65, z, 6.4, h * 0.5, 0.7);
        for (let i = 0; i < 8; i++) K.box(KC.tin, x - 2.8 + i * 0.8, -half - 0.1, z - 2, 0.3, 0.2, 0.9, 0, 'metal');
        for (const s of [-1, 1]) for (const f of [-1, 1]) K.box(color, x + s * 3.1, -half - 0.15, z + f * 2, 1.1, 0.3, 1, 0, 'metal');
      }
    });
    labels.push(...b.labels(a));
  } else if (id === 'air') {
    // BETAFPV Air: a triangle on three posts (left, right, rear), its long straight edge to the front, the sides drawn in
    kitPlate(
      K,
      s => {
        s.moveTo(-P, 2.75);
        s.lineTo(P, 2.75);
        s.absarc(P, 0, 2.75, Math.PI / 2, -Math.PI * 0.62, true);
        s.quadraticCurveTo(8.4, -8.4, 2.6, -P + 0.9);
        s.absarc(0, -P, 2.75, Math.PI * 0.12, -Math.PI * 1.12, true);
        s.quadraticCurveTo(-8.4, -8.4, -P + 0.9, -2.6);
        s.absarc(-P, 0, 2.75, -Math.PI * 0.38, -Math.PI * 1.5, true);
      },
      [
        [-P, 0],
        [P, 0],
        [0, P]
      ],
      half
    );
    top.chip(0, 4.2, 7, 7, 12);
    top.chip(-6.9, 2.6, 4, 4, 7);
    top.chip(6.9, 2.4, 4, 4, 7);
    top.chip(0.6, 10.6, 3.2, 3.2, 5);
    top.chip(-3.4, 10.2, 2.2, 2.6, 3);
    top.plug(0, -1.35, 5.4, 2.5, 1.7, Math.PI, KC.white, 4);
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        top.tab(s * (9.6 + i * 1.9), -1.75, 1.3, 1.7);
        top.tab(s * (9.3 + i * 1.75), 6.1 - i * 1.5, 1.25, 1.9, s * -0.7);
        top.tab(s * (4 + i * 1.5), -2.1, 0.9, 1);
      }
      top.row(s * 9.9, 0.4, s * 1.05, 0, 3, 0.6, 1);
      top.row(s * 4.6, 7.4, 0, 1.05, 3);
      top.row(s * 3, 12.8, 0, 1.1, 2);
      top.pad(s * 2.9, 15.4, 0.6);
    }
    top.row(-1.8, 0.05, 1.2, 0, 4, 0.6, 1);
    top.row(-1.6, 8.35, 1.1, 0, 4, 0.6, 0.9);
    // the antenna's gold socket
    K.box(KC.cream, -13.3, half + 0.25, 1.1, 2.6, 0.5, 2.6);
    K.put('metal', new THREE.TorusGeometry(0.95, 0.22, 6, 16), KC.gold, -13.3, half + 0.8, 1.1, 0, Math.PI / 2);
    K.disc(KC.gold, -13.3, half + 0.55, 1.1, 0.3, 0.9, 8, 'metal');
    low.chip(0, 5, 7, 7, 12);
    low.chip(0.2, -0.4, 5.4, 3, 6);
    for (const s of [-1, 1]) {
      low.chip(s * 7.6, 3.1, 3.2, 3.2, 4);
      low.chip(s * 11.6, 0.2, 2.8, 2.8, 4);
      low.row(s * 5.3, 6.9, 0, 1.1, 3);
    }
    low.plug(0, 13, 5, 3.4, 2, 0, KC.white, 4);
    for (let i = -2; i <= 2; i++) low.tab(i * 1.9, 9.9, 1.2, 1.1);
    labels.push(
      { t: 'STM32G473', x: 0, z: 4.2, w: 5.6, h: 1.4, up: 1.3, c: '#17191d', f: '#9a9fa3' },
      { t: 'BETAFPV', x: 11.4, z: 0.5, w: 4.2, h: 0.95, up: 0.5, ry: 0 },
      { t: 'Air G4 5IN1', x: 0, z: 13.1, w: 4.6, h: 0.95, up: 0.5 }
    );
  } else if (id === 'std') {
    // BETAFPV F4 1S 5A: a plus, one round-ended arm to each post, two motor plugs on each side arm, USB on the rear arm
    kitPlate(
      K,
      s => {
        const e = 3.4;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2,
            co = Math.cos(a),
            si = Math.sin(a),
            q = (x, y) => [x * co - y * si, x * si + y * co];
          if (!i) s.moveTo(...q(P, -e));
          else s.lineTo(...q(P, -e));
          s.absarc(...q(P, 0), e, a - Math.PI / 2, a + Math.PI / 2, false);
          s.lineTo(...q(12.6, 5));
          s.quadraticCurveTo(...q(8.6, 5.2), ...q(6.9, 6.9));
          s.quadraticCurveTo(...q(5.2, 8.6), ...q(5, 12.6));
        }
      },
      [
        [-P, 0],
        [P, 0],
        [0, P],
        [0, -P]
      ],
      half
    );
    top.chip(0, 0, 7, 7, 12);
    top.chip(0, -8.7, 4.6, 4.6, 7);
    top.chip(-4.6, 5.4, 2.4, 2.4, 3);
    top.chip(4.6, 5.4, 2.4, 2.4, 3);
    top.plug(0, 11.7, 6, 4.2, 1.9, 0, 0xc6cad0, 5);
    for (const s of [-1, 1]) {
      for (const f of [-1, 1]) {
        top.plug(s * 11, f * 3, 4.6, 2.8, 2.2, f > 0 ? 0 : Math.PI, KC.cream, 3);
        low.chip(s * 9, f * 2.4, 3, 3, 4);
        low.chip(s * 13, f * 2.4, 2.6, 2.6, 3);
      }
      top.row(s * 5.1, -3.2, 0, 1.15, 4);
      top.row(s * 3.5, -11.6, 0, 1.2, 3, 0.8);
      top.pad(s * 2.4, -13.7, 0.6);
      low.pad(s * 2, 13.4, 1.15);
      low.pad(s * 3.2, 9.6, 0.7);
    }
    top.row(-2.4, -5.2, 1.2, 0, 5, 0.6, 0.9);
    top.row(-2.4, 5.3, 1.2, 0, 5, 0.6, 0.9);
    low.chip(0, 0, 6, 4.4, 9);
    low.chip(0, -8, 3.4, 3.4, 5);
    labels.push(
      { t: 'STM32F411', x: 0, z: 0, w: 5.6, h: 1.4, up: 1.3, c: '#17191d', f: '#9a9fa3' },
      { t: 'BETAFPV', x: 0, z: 7.6, w: 5, h: 1.2, up: 0.5 },
      { t: 'F4 1S ELRS', x: 0, z: -12.4, w: 5, h: 1, up: 0.5 }
    );
  } else {
    // BETAFPV F4 1-2S 12A: a whole square standing on its corner, a round ear at each post, everything on it square to its edges
    const a = Math.PI / 4,
      at = (u, v) => [(u - v) * Math.SQRT1_2, (u + v) * Math.SQRT1_2]; // along the front-right and back-right edges
    kitPlate(
      K,
      s => {
        const e = 3,
          k = 1.1;
        for (let i = 0; i < 4; i++) {
          const r = (i * Math.PI) / 2,
            co = Math.cos(r),
            si = Math.sin(r),
            q = (x, y) => [x * co - y * si, x * si + y * co];
          if (!i) s.moveTo(...q(P - k, -e));
          else s.lineTo(...q(P - k, -e));
          s.absarc(...q(P, 0), e, r - 1.95, r + 1.95, false);
          s.lineTo(...q(P - k, e));
          s.lineTo(...q(e + 0.6, P - k - 0.6));
        }
      },
      [
        [-P, 0],
        [P, 0],
        [0, P],
        [0, -P]
      ],
      half
    );
    top.chip(0, 0, 9, 9, 14, 0.9, a);
    top.chip(0, -10, 4.4, 4.4, 7, 0.8, a);
    top.chip(...at(8.8, 2.6), 3, 3, 4, 0.8, a);
    top.chip(...at(-8.8, -2.4), 3.4, 2.6, 4, 0.8, a);
    top.plug(...at(1.5, 9.6), 7, 3.6, 2.2, a, KC.white, 5);
    top.plug(...at(-9.2, 5), 4.4, 2.6, 1.8, a - Math.PI / 2, KC.cream, 4);
    for (const s of [-1, 1])
      for (let i = -1; i <= 1; i++) {
        top.tab(...at(s * 11.7, i * 2 - 5.6), 1.7, 1.3, a);
        low.tab(...at(s * 11.7, i * 2 + 5.6), 1.7, 1.3, a);
      }
    top.row(...at(-5.6, -4), 0, 1.1, 5, 0.9, 0.55, a);
    top.row(...at(5.7, -4.4), 0.8, 0.8, 5, 0.6, 0.95, a);
    top.row(...at(-4, -6), 0.85, -0.85, 5, 0.6, 0.95, a);
    top.row(...at(6.2, 6.4), 0.9, 0.9, 3, 1.1, 0.7, a);
    for (const s of [-1, 1])
      for (let r = 0; r < 2; r++) for (let i = 0; i < 3; i++) low.chip(...at(s * (5 + r * 3.4), (i - 1) * 3.4), 2.9, 2.9, 0, 0.7, a);
    low.pad(-1.7, 14.2, 1.3);
    low.pad(1.7, 14.2, 1.3);
    labels.push(
      { t: 'STM32F405', x: 0, z: 0, w: 7, h: 1.7, up: 1.4, c: '#17191d', f: '#9a9fa3', ry: a },
      { t: '1-2S F4 12A', x: -4.7, z: -7.9, w: 5.6, h: 1.1, up: 0.5, ry: a },
      { t: 'BETAFPV', x: 0, z: 12.9, w: 4.4, h: 1.05, up: 0.5 }
    );
  }
  const g = K.done();
  g.userData.labels = labels;
  return g;
}

// A digital camera's transmitter: a bare board stacked on the flight controller
function kitVtx(id, gap = 4) {
  const K = kitBuilder(),
    P = KIT_POST,
    half = 0.45,
    top = kitFace(K, 1, half),
    e = P + (id === 'hdzero' ? 3.4 : 2.6),
    r = 2.4;
  kitPlate(
    K,
    s => {
      s.moveTo(e - r, -r);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2,
          q = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
        s.lineTo(...q(e - r, -r));
        s.quadraticCurveTo(...q(e, 0), ...q(e - r, r));
      }
    },
    [
      [-P, 0],
      [P, 0],
      [0, P],
      [0, -P]
    ],
    half,
    id === 'o4' ? 0x14171c : KC.black
  );
  const a = Math.PI / 4;
  if (id === 'hdzero') {
    top.chip(-3.2, 2.6, 8, 8, 12, 0.9, a);
    top.chip(7, 0.6, 5, 5, 7, 0.8, a);
    top.chip(0, 11.4, 3.4, 3.4, 5, 0.8, a);
    top.plug(-9.4, -4.6, 6, 2.6, 1.2, a + Math.PI, KC.white, 6);
    top.row(3, 8, 1.1, -1.1, 4, 0.7, 0.9, a);
  } else {
    // a metal shield over the radio
    K.box(id === 'o4' ? 0xc3c7cc : 0xaeb3ba, 0, half + 0.9, 3.4, 15.5, 1.8, 15.5, a, 'metal');
    K.box(id === 'o4' ? 0x9ea3aa : 0x8c929a, 0, half + 1.83, 3.4, 11.5, 0.1, 11.5, a, 'metal');
    top.plug(-8.6, -7.6, 5.4, 2.4, 1.2, a + Math.PI, KC.white, 6);
    top.row(6, -8.6, 1.1, 1.1, 4, 0.7, 0.9, a);
  }
  // antenna sockets
  for (const x of id === 'o4' ? [13.4] : [13.4, -13.4]) {
    K.put('metal', new THREE.TorusGeometry(0.95, 0.24, 6, 16), KC.gold, x, half + 0.4, 1.2, 0, Math.PI / 2);
    K.disc(KC.gold, x, half + 0.2, 1.2, 0.35, 0.5, 8, 'metal');
  }
  // the spacers it stands on
  for (const [x, z] of [
    [-P, 0],
    [P, 0],
    [0, P],
    [0, -P]
  ])
    K.disc(0x24262c, x, -gap / 2 - 0.1, z, 1.7, gap - 1, 12);
  return K.done();
}

// A camera about its tilt pivot, looking along -z. `bare`: the lens and its mount only (a printed hood holds it, or hides the rest).
function kitCamera(id, bare = false) {
  const K = kitBuilder(),
    { w, h } = KIT_BOX[id];
  // rounded plate facing forward, from z0 forward to z1
  const slab = (color, W, H, r, z0, z1, y = 0, bucket = 'plastic') => {
    const s = new THREE.Shape();
    s.moveTo(-W / 2 + r, -H / 2);
    s.lineTo(W / 2 - r, -H / 2);
    s.quadraticCurveTo(W / 2, -H / 2, W / 2, -H / 2 + r);
    s.lineTo(W / 2, H / 2 - r);
    s.quadraticCurveTo(W / 2, H / 2, W / 2 - r, H / 2);
    s.lineTo(-W / 2 + r, H / 2);
    s.quadraticCurveTo(-W / 2, H / 2, -W / 2, H / 2 - r);
    s.lineTo(-W / 2, -H / 2 + r);
    s.quadraticCurveTo(-W / 2, -H / 2, -W / 2 + r, -H / 2);
    const g = new THREE.ExtrudeGeometry(s, { depth: z0 - z1, bevelEnabled: false, curveSegments: 4 });
    K.put(bucket, g, color, 0, y, z1);
  };
  const front = (color, x, y, z, a, b, bucket = 'plastic') => K.put(bucket, new THREE.BoxGeometry(a, b, 0.4), color, x, y, z - 0.2);
  const glass = (z, r, color, glint = 0x9ddcee) => {
    const g = new THREE.SphereGeometry(r, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2);
    g.scale(1, 0.34, 1);
    K.put('glass', g, color, 0, 0, z, 0, -Math.PI / 2);
    const s = new THREE.SphereGeometry(r * 0.16, 10, 6);
    s.scale(1, 0.18, 0.62);
    K.put('glass', s, glint, r * 0.4, r * 0.32, z - r * 0.3, 0, -Math.PI / 2);
  };
  const ringAt = (color, z, r, t, bucket = 'plastic') => K.put(bucket, new THREE.TorusGeometry(r, t, 7, 28), color, 0, 0, z);
  const screw = (x, y, z, r = 0.75) => {
    K.put('metal', new THREE.CylinderGeometry(r, r, 0.4, 12), 0xb4b8be, x, y, z, 0, Math.PI / 2);
    K.put('plastic', new THREE.BoxGeometry(r * 1.2, 0.26, 0.1), 0x1a1b1f, x, y, z - 0.2);
  };
  const back = !bare;
  if (id === 'c03') {
    if (back) {
      slab(KC.gold, w + 0.2, h + 0.2, 0.8, 4.2, 3.75, -0.7, 'metal');
      slab(KC.black, w, h, 0.8, 4.4, 3.4, -0.7);
      for (const s of [-1, 1]) {
        front(KC.tan, s * 4.1, 5.9, 3.4, 1.3, 0.8);
        front(KC.tin, s * 2.4, 6, 3.4, 0.9, 0.6, 'metal');
        front(KC.chip, s * 4.7, 4.2, 3.4, 0.9, 1.4);
      }
      for (const x of [-3.1, 0, 3.1])
        K.put('metal', new THREE.CylinderGeometry(1.05, 1.05, 0.3, 14), KC.gold, x, -6.8, 3.3, 0, Math.PI / 2);
      K.box(KC.white, 0, -2.4, 5.4, 5.2, 2.6, 2);
    }
    slab(0x121317, 9.4, 9.4, 0.7, 3.4, 0.4);
    K.barrel(0x0d0e11, 0.4, -1.8, 4.1);
    K.barrel(0x15161a, -1.8, -5.1, 4.5, 5.35);
    ringAt(0x1d1e23, -5.1, 4.85, 0.5);
    glass(-4.9, 4.35, 0x1b3b40, 0xb9a3ff);
  } else if (id === 'c02') {
    if (back) {
      slab(0x1c5a45, w - 0.4, h - 0.4, 0.6, 4.4, 3.6);
      slab(0x121317, w, h, 0.9, 3.6, 1.2);
      for (const y of [-2.7, 0, 2.7]) K.put('metal', new THREE.CylinderGeometry(0.85, 0.85, 0.9, 12), KC.gold, w / 2, y, 4, 0, Math.PI / 2);
      K.box(KC.white, 0, -2, 5.4, 5.2, 2.6, 2);
      for (const s of [-1, 1]) screw(s * 5.3, s * 4.3, 1.1, 0.65);
    }
    K.barrel(0x101115, bare ? 3.4 : 1.2, -1.4, 4.4);
    K.barrel(0x17181d, -1.4, -5, 5.1, 5.1);
    ringAt(0x26272d, -5, 4.7, 0.42);
    glass(-4.9, 4.3, 0x101f52);
  } else if (id === 'air') {
    if (back) {
      slab(KC.black, w, h, 0.7, 4.4, 3.5);
      for (const s of [-1, 1]) {
        front(KC.tan, s * 4.4, -5.4, 3.5, 1.2, 0.7);
        front(KC.tin, s * 4.6, 3.6, 3.5, 0.7, 1.1, 'metal');
        K.put('metal', new THREE.CylinderGeometry(0.75, 0.75, 0.3, 12), KC.gold, s * 1.9, -5.7, 3.4, 0, Math.PI / 2);
      }
      K.box(KC.white, 0, -1.6, 5.3, 5, 2.4, 1.8);
    }
    slab(0x141519, 8.6, 8.6, 1.8, 3.5, 1.2);
    K.barrel(0x101115, 1.2, -2.6, 3.7);
    for (let i = 0; i < 4; i++) ringAt(0x24252b, 0.6 - i * 0.75, 3.72, 0.16);
    K.barrel(0x17181d, -2.6, -4.9, 4.7, 4.9);
    ringAt(0x2c2d34, -4.9, 4.45, 0.45);
    glass(-4.8, 4.05, 0x3a1c55, 0xf2b8d8);
  } else if (id === 'ant') {
    if (back) {
      slab(0xd8c9a2, w + 0.1, h + 0.1, 0.7, 4.1, 3.8);
      slab(KC.black, w, h, 0.7, 4.4, 3.5);
      for (let i = 0; i < 6; i++) front(i % 3 ? KC.white : KC.tan, -5.2 + i * 2.05, 6.1, 3.5, 0.9, 0.6);
      for (let i = 0; i < 4; i++) front(i % 2 ? KC.white : KC.tan, 6.1, 3.4 - i * 2.1, 3.5, 0.6, 0.9);
      K.box(0x15161a, 0, 4.6, 5.4, 6, 2.6, 2);
    }
    slab(0x101115, 10.2, 10.2, 0.5, 3.5, 0.5);
    for (const s of [-1, 1]) screw(s * 4.1, -s * 4.1, 0.4, 0.6);
    K.barrel(0x0d0e11, 0.5, -3, 3.9);
    for (let i = 0; i < 5; i++) ringAt(0x202127, -0.2 - i * 0.62, 3.95, 0.24);
    K.barrel(0x15161a, -3, -5.2, 4.5);
    ringAt(0x2a2b31, -5.2, 4.1, 0.42);
    glass(-5.1, 3.7, 0x13235c);
  } else if (id === 'hdzero') {
    if (back) {
      slab(0x101114, w, h, 1.1, 5.4, 0.2);
      slab(0x1b1c21, w - 1.2, h - 1.2, 0.8, 0.2, -0.3);
      for (const x of [-1, 1]) {
        for (const y of [-1, 1]) screw(x * 5.4, y * 5.4, -0.4, 0.7);
        K.put('metal', new THREE.CylinderGeometry(1.1, 1.1, 0.3, 14), 0xc99a3c, (x * w) / 2, 0, 2.8, 0, 0, Math.PI / 2);
      }
      K.box(KC.white, 0, -3, 5.8, 6, 1.4, 0.9);
    }
    K.barrel(0x0d0e11, bare ? 3.4 : -0.3, -2, 4.6);
    for (let i = 0; i < 24; i++) {
      const t = (i / 24) * Math.PI * 2;
      K.put('plastic', new THREE.BoxGeometry(0.45, 0.5, 1.9), 0x24252b, Math.cos(t) * 5, Math.sin(t) * 5, -3.1, 0, 0, t);
    }
    K.barrel(0x131418, -2, -5.2, 5);
    ringAt(0x2a2b31, -5.2, 4.6, 0.42);
    glass(-5.1, 4.2, 0x0f2a5e);
  } else if (id === 'walksnail') {
    if (back) {
      slab(0x17181c, w - 1.4, h - 1.4, 1, 5.6, 2.2);
      slab(0x0f1013, w, h, 2, 2.2, 0.6);
      for (const x of [-1, 1]) for (const y of [-1, 1]) screw(x * 5.2, y * 5.2, 0.5, 0.75);
      K.box(KC.white, 0, -3, 6, 6, 1.4, 0.8);
    }
    K.barrel(0x0d0e11, bare ? 3.4 : 0.6, -3.4, 4.1);
    ringAt(0x24252b, -0.4, 4.15, 0.3);
    ringAt(0x24252b, -2, 4.15, 0.3);
    K.barrel(0x15161a, -3.4, -6.2, 4.5);
    ringAt(0x2a2b31, -6.2, 4.1, 0.42);
    glass(-6.1, 3.7, 0x15306b);
  } else {
    // DJI O4: a square block with an amber board edge behind it
    if (back) {
      slab(0xc77a24, w - 0.2, h - 0.2, 0.8, 5.2, 4.5);
      slab(0x1a1b1f, w, h, 1.7, 4.5, -0.6);
      slab(0x26272c, w - 2.4, h - 2.4, 1.4, -0.6, -1.1);
      for (const x of [-1, 1])
        K.put('metal', new THREE.CylinderGeometry(0.9, 0.9, 0.3, 12), 0x6b6f76, (x * w) / 2, 0, 2.2, 0, 0, Math.PI / 2);
    }
    K.barrel(0x0d0e11, bare ? 3.4 : -1.1, -3.4, 4.7);
    K.barrel(0x17181c, -3.4, -5.6, 4.9, 4.5);
    ringAt(0x33343b, -5.6, 4.05, 0.45);
    glass(-5.5, 3.65, 0x1b3f63, 0xc7f0ff);
  }
  const g = K.done();
  g.traverse(o => (o.castShadow = true));
  return g;
}

// ---------------------------------------------------------------- canopies (geometry only; the caller picks the material)
// `clear`: moulded see-through plastic. Default colours are the makers'.
const KIT_CANOPY = {
  cheeky: { c: 0xbaff32, four: true },
  basher1: { c: 0xd2d9e4, four: true },
  basher2: { c: 0xbaff32, four: true },
  bridge: { c: 0xf4f6ff, clear: 0.86 },
  air2: { c: 0x1b1d22, clear: 0 },
  micro: { c: 0xf1f3f5, clear: 0 },
  lite: { c: 0x1f6fd6, clear: 0 },
  meteor: { c: 0xf1f3f5, clear: 0 }
};
const kitGeo = (pos, idx) => {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  if (idx) g.setIndex(idx);
  g.computeVertexNormals();
  return g;
};
const kitBytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer;
// The Air canopy, from its own mould: vertices in micrometres, then triangles
const KIT_AIR = [
  '1ADFFqmxgf67FsaxDwB/F4KxOf6ZF7yx7QGoF8exIv+TGKmxowCdGKuxywGVGN+xw/8sFvOx3P08Fkey8AE4FjiyIgK3FgGy6fyzFnWyovw9F3myT/1LGCKy/QKKGF6yCv4GGR+yMwAsGfOxGQIcGUeyYP7kFZCyswDQFYOyUwO/FpqygAN3F5WycfyrGMCyiv6DGZWy9QB1GW+yXfw8FiGzuvzjFWOzJAMSFvuygfscGFCzowQ/GHWzqPwnGfeycwMdGQmz6QJ1GS6zqQGkGTWzYP6yFViz4wGsFZSzMfvmFq6zJwWlFg60RgWwGCG07fyCGWuzYv6mGVmzSAS/Fbu0eQWhFya0RP6uFTS02fy3FRK02AQWFku0Xvq2GKy05PodGWy0LwUgGWu0hft5GXK0ewSAGXq0TP6qGTK0tfyuGYi0WwCcGQq0vAKjGW61HfvlFeS0sv/RFXS0wwHGFey0uvo/Fqy0RPqkF5a0B/ysFSi1iP2vFRG11gDoFdi0IfrHFgG10QVgFkG1If9zGdC0EwBXGdS0uwF4GUK1yQSoGd61ov71FSm13wOpFUO2WAA0Fha1AAYsFw+1MwYiGHu1zfnQF2611gX0GD61a/pJGWu1agV+GcW1dPuqGbm1q/2gGS21tQAzGR+1Gfu0FRa2oQEVFri1eAXfFf61QfolFp+1of9zFlG1mv5RFry1WQC1FnC1Rf/7GF+1HwCvGFa1Df5wGaC1kgEhGcu1pvqLGTO2wvyyFTS2xvmcFjq27f64Fsu1EAHaFti1e/8dF5S1TAb6FkK2VADpF5S1n/8WGJK1xPm3GDe2BgFdGNi1gf7/GPS10fyfGYS2gPrdFYS2sALWFZO29gS4FaG25gUoFnK2nPk6F6K26f7yFwC2LAbHGH+2Fvo1GXS25wUuGXS2S/3nFdm2EvomFqe2GP6JFqq2vwHtFqu2LwaUFsa2ofk6GKq2XQZ5F8e2vAF2GJy2Fv51GPW2UgZLGNu2/QJ7GUW3HQStGdK4fAI7Fmm3H/4uF/+2r/01Gdm2dQIoGUK38fupFTC54fzSFRS4jQO1FRS5GwPbFTS4cf0tFtG34f3gFqW3OgLRFvW3DALrF5u3QgKrGMu3i/0LGbm32Px/GTG43/0eGOq36PuuGcC43f3YFle4HgJbGGu4jP0KGWe4eAIjGc+4gwILFhe5nv0KFjW5//0aGMC4zgJyGQy5/vy8Fae5KQSoFX+64gHoFiG5G/4oF+u4zwFjGDm5Ev6fGDi5AQOkGTm6L/5QFp+5/wE/Fpa5VwY5GJG+IAbqGC6+E/o2GQq++P0XGY65gP19Gce5MQHZFv25vP7jFue5nP5fGLy5kPqGGRm+WwWMGSy+AgGsFwO6nwHxGM25wwF1GZS61f2sGZK7zP7eFRK7TgHoFeK6QwKxFQO7C/8sFqK6BAE7FoO6Sf80Fzu6cP9YGFq68ACKGC+6r/mcGC6/sP5KGYm6xgVOGRa+5AUmFjTAEPooFi/AtP/PFnO6UADvFmW6UgCDGHG6u/8AGbW61QAqGbG6+Pq7FU7AWgXQFSTAYPruFTLAGAAEFgm7DgB7GWa7Z/+nGRS8/QGuGaW7Mf+qFTO8/fqgGVi9+QCxFd27m/kqGBG/aASzGRy+mPl5F7HAgPuqFaS/u/mwFkrAXgZ2F6nAk/u0GSC+BAGnFUu9OQatFmHANf62GXm+C/+qGQO+SQGvGdS9+v+vFbW9Bv6tFay+bgSrFS3A4P/iFZu+EgHQFd++OAbxGLm/zfkPGcS/LwB0GZi+NAF0GT+//AHAGQS/Af93Gfq+e/7kFWq/jQK3FRvABf9dFqu/JQA7FiS/Tf/tGIq/8P/mGE6/7gAVGX+/0v3MGbW/FgFkFtu/6P/lFoS/ZADmFqG/GABaGIe/FvqDGRbA4AWFGS3AzfroGSDAGAXtGR3Aw/z7GRbAGwP+GU7A4fy3FYzA2QEVForAQv9jF+W/6wByFxzArAB1GLm/XAaEGPrCUf6CGRPAxf7lGDPASgFlF7DAVQGOGInA5gGRGYnAP/5dFt/ApP5SF87AqQH3GCvBQf5MGd/APgTxFTzClgG+FhHBY/6aGFnBIQZPGZnC6fsZGtbBPv3wGdzBWALJGQnCkv0uFuvBkAUsFh7CsQErF+bBl/myGGvFx/lCGYLC8wFcGfvBJvq2GTfCswXGGVzCrPr6GQnCPwMNGvXBMfv2FRnCxfz4FQ3C3wIGFhHCGQJtFhDC2PndFlfDGP66FgHCR/5tFyzCqAH+FzjCOf7hGEzCB/5dGTrCwP2xGQ7C3QQQGlnCJgbzFhLEvQHgGGTCHfqOFrPDsfmOF+jFTP4dGLjC0vomFobD2gWKFgbE5AE4F4bFXAYSGGLGMAanGYrFavwXFo7DPf06FoTDMwQVFsLD0gItFnbDTwU3FtLDA/4EF7fETwZ4F4HEsft0GpfEp/x4GvzEgwODGjLFwwSGGlfFo/3LFg/GNwKZFg/EtAEgGJDGwgFvGSjGtgJaGg7FpQVEGmzFQ/47GWLGxfm1GdDF4gHCGcnFIvohGn/Fe/0+GubEOAIkGoTFlPplGn7Fr/xzFuTFnPqbFgfGrAEXGbbHDv7WGeDFyQKUFh7GTwWsFoTGIP6GF3fGXQYwGcvGZft9Fi/GHfoGF5nGn/lEGO7GSP67GGDHPgR5FjzGPAIKF7TG2AX2FmjGKvvFGgnGIwaYFy3HGwYzGrDGof2DGi/G4QK3GgTG+fz4GpPGmPmtGbnHwwRDGxnHqvrlFg7H1PzAFvPG4gEPGNfHm/kCGQvIWAavGNTHqwXxGiTHcvvZFkLHXf0VF0/HtwLjFgLHhQPbFknHRv79Gf3HPgZBGnrHJ/pbGxHIPQJbGxHIpPpnG5PH9/uxG8PHugLPG0vIjwOAG3jH6gT9FpDHw/2kF+vH0QWhFyPI0vk/GE3IGf41GAjIz/kaG33I5QEaG33Iwf2qG5jIbwXYG3HIsvxuGH3KMANIGDDKTwVsGEjKsAFeGq3IDv6GGxbJL/0oHLHI2QRjHNrIiPp0GC/KngJ0GC/KJgZ+GO3IXAa3GZ3JXgbcGqnJn/nPGijJQf7QGijJ0QUOHBTJoPo4HNHIqftZHLnIVgNmHNTIMwYqG8XIewQ2GB/KHvrgGHXKNALhGHbKzv3sGHTKD/5BGU3KJfp0HHjJOQJSHFTJifzeHFTJN/s7GCHKQf2qGKrK0gWUGPnJo/nNGRfKPv62GfLJ4wGCGZXKtgEDGjHKrAH9GhrKxAGZG6TJr/nMG9jJOf7cGyjK3PlmGZTKJgZQGV/KLwYbHdTK0fn0HYXL3wHvHY7LwfpDHsvKWP1DHu3KtwI9HtbKUwVWHu/K9ftiHsPK1vx2HubKgwMnHpLKl/n1G0nLSf7gGsTKXAZQHAbLvv0WHhLLPAJFHjXLVwYGGz3LrwF7HDzLovnBHDrLgwSQHunKpPoaGSvLXPvlGB/LuQIZGSnLbgPlGB/LmwTxGDLL0gXSGZbLMAatGsPLp/lCG7jLtwF/G73LIP67HXnLI/pYHkbLywVtHk/LSAVJGWfLSf69HJXLsfp8H7nLs/xDGYHLNP43G9PLKAbXHijMjwOUH5/Luf0AHKzN1fmOHKjNo/nrHSjMIvqRIMLMyQK4IHjMOPxOIBHMzAROIB3MKPpNHPbNMwIBHKLNVAY/HH/MQP5+HK7MYwZ7HZPMRP5cHqDMsgFJHpHMJP4kICLNyP3DIOLMOQKjIMXM0wWrIM7MFv2vIGTMdQXzILDMtAM3IZDMb/jvLN3LifhqLBTMb/fzLDjMgfurLPnLvQTvLN3L1AQoLEnMvgP0LDfMLwhlLCDMmAfrLNjL1QgPLSHM8/pDLdPL4PtXLf/LPPi5LfDLfffXLULMowSGLeTLtQOtLUjMuAeeLeLLkwjRLR7MQfokLg7MufsYLizM/QQiLhLM1Qd+LkXMZ/u7G/nNtfzgGxPOGAPcGwbORATGGwjOVgXYGvHMQf1kG3PND/5dHG7N3wFeHFTNofnJHPzMtQE2HUDNVgZ3H1rNnPnKHuvMpPqbIePM3ARtIa7MePt8IarMXvj5K4nMhfc7LJ7MRvsQLG7MMfxqLH7M9wf1K4/M1ANNLI3MMwm3LLHMhfxpLX/MTPw/LpfM9wg6LpfMIgSTLn3MivhHL7/MoPoWHBvOnQIMHADOLwZwHGvN1flwIBPN5gH2IFvNJAbjIFTNufxjIgLN+vkfK6jNQARoK2rN3QjlKyvN+faRLCbNQwM1LdXMv/wfLf/M+vbaLfDMVwndLfTMUvdrL03NrAMrLxjN7vedMKDNOvu4MJPN1QefMIXNQf7PHZ3NswHIH5XNDv7IIa3NV/1SI3PNKPvsI27NWgIvI5HNSwP0I33NVwXrI5zNjQTtI3jNSvncKhnOq/ssK6fN1wUtK5XNWvxyK8rNz/wcLNzNKgMJLOzNRAPyLnPNw/zgLoHNTwnYL/7N/gRfMfDN2wXfHFLOXQYIHqXNovk5Hg7OR/4zH1bOqwEyIDXOQv7HIALOmPnoH9DNzPnYIbfNSfq0I6rNuv2JI7bNyQWuI8/NpvyIJIfN3PfxKl7OWPeDK/fNegjqKnPOpQNRK9bNWQnIK23OiQlTLaXNyPZfLaDNAANJLg/O9PaFL+fNr/yGMCfOFQmfMA3OrfhiMoPOXAV5HGDOLQaZHUPOFwakIybO3vnBIx/O1AGWI07OBgJaJAXOtgJoJcfN1f0GJuvNzwFVJRnOSgSAJuPNrfrTJgjOkfvqJubNBAINJvfNiwWKJh/Oef38JvHNrvp2KhjOQwSnKgfOJwVcKijOEQevKmPOIgOFKxnO/gKULFrO/fw7LhPOvQJjL7fOfAOZMPrNTPcdMTbOJ/xcMTDOHgSnMTzOfQhzMR/OlP1OHcHOEP7OHhrPLALkHpLP2AGVHtTOVgabH9POWQZJIpDOlvl5IY7OKf6mI0fOJPpdJkLOYv60JSjO6gCWJjnOUP8GJyDOnQENJwHOGAAgJyDOuQQSKBHOo/pJKVvOHABIKBXOQgWNKVnOVPuQKUHOpgNDKTfOi/0oKmHOBAO8Kj7OPPwWKj3OxwZtKpTO0vwVKzPOGv2rK3bOTP36LNDQyvadL3nOkAnlLrfOkwnHL7/OWv2EL/fOO/20MBDP7wJTMInO7/aXMGDODgkOMr3O0vmWHvzOn/kvIAbPuQF7IDjPp/kDJMPOYQH5JM/OZ/5LJMfOGQYnJpvO0PmaJrvOEP8FJo7OvwDiJcnOIwBpJo7OG/owKaDO0gVCKZnOHwJBKl3OcvlEKqXOOgbCKcnOtQHmKovODf7kKprOLQJnK7LOpwKSK4fO/QhwKuPPCv2pLLLOzwJVLfjPpAmUMNjOJANEMkfPwvvxM4jPbAcrNIjPovsRHprPPQMzHqfPzQSYHuXPOv6NIFXPYAa0IlbPS/56IjrPqQEOIz3PfwFEJEHPVAZbJ2zPwP4DJSfPO/+sJSjP+/8NJg/PKAaaKPTOvfnfKAzPoPmBKQDPCPeJKmrQbv3QK+nOev54KwrPlAGNKwjPqgJCLCLP2fbdKtjQUP1iLIDPt/bhLkbPj/YVMBnPQPZhMVnPG/0qMqDPCQpSMVbPXvy0M7jPzwNINO7P5/oaNH7PywQwNI7PWghHNLHPnvq6HtLPJv2iHtHPmwLJHszPHfolH7XPNgY4IKvPmPlMJ7XPoP/EJcDPcwbzKI/P7AbLKX/PNPl+KavPrvhHKajQhQiGKenQWfcwKkXQ/v3QK2bPRAIZLL7PiP3wLvHPbAIjLwTQrwkuL8PPiQLUMRXQFgqUMJLPIvawMH/PLfZHMq3PaPdMNOnPAAn3M8bP/fcONI3PqAUgH9zPw/1+H9/Pz/lzINjP5wF7ITXQoPm5IuvPSv5iIx/QoAGdI+rPuP7JJGrQ9AA+JVPQWADGJdXPgvmHKOPPA//IK77Psf0hLCLQjQHRK8TPqQKGLHjQZPaeL+TPZgJzMBDQ+QnBLwvQv/VMMCrQXAoFMrTPvPxVH0HQY/tvH1DQFP5wIm7QVwYlJEvQRP+FJbnQyQYKKVrQTAcsKdrQwvd3KQPRcQmzKsbQy/YKKgnTYP7XK2HQkAmCKyHUnv2oMCjQgAoeMHzQK/UoMQDQCgu1MF3Qk/3JMXfQJQu4Mf7PHfW5MfDPJQtKMg3QavX5MjnQ0woXM1DQOvZ1Mz/QevxcNGfQGAqYM1bQZwNcNJLQsfi3NPnPhvvENBLQuQTpNDLQ0gfwNDzQVwP7H4rQnPpGIIHQZwJ9IG3Q4wQGIIXQLvqfIbbQVf0XIb/QuQXWIITQwP1KIYrQ2fluIofQKAaII83QwvktJMbQ0wGFI8rQUv4sJNvQfgGAJNXQkQC4JSHR/P/NJZPQWQYmJ5rQaQboJ9PQcPlmKJ3QRQHSK0LQiwlVKi/Tdf1YLM/Rgv04LVPSSAy8MX/QbPMtMnvQJvSFMkHQpvN0M57QR/ZoNPbQ5AldNMrQ7wjANG7Q1ff8NIHQW/khNYPQUvtWIQLRz/yoIRDRrPlvJxHRKfmoKCHRnQGwKzLRuvYmLInTJPb3Ln7Rh/XSLwXRx/2PMHnRxf05MUzROwL/MDbR9/LXMfHQXQLaMULR2A0TM+jQyfFLMxXR9PI1M6XQufwCNMTQRQM3NHzR3w0DNArRM/zZNNrQ4wPsNN/QP/s2NfzQyQQzNdzQJQguNdfQKANZIk3RXwTIInnRVAXAIlHRaQLjIjfRifq1I2/Rwf3WI0nR1QUAJFLRAv+dJUrROAFaJU/R+//+JUfRcvkvKLLRxwZ8KIvRIQlsKeLRzv6DK5vRTQLFKw7SlwKxLC7ScvbILcHSJArXLv3RuwkMLv3RzPOxMIXRmf3ZMXrRUQ2/MVTREw6XMkbRYPEONEbR7fGzNFrRkfWHND7R6ApeNCHRiw3ONGLRlfbQNJnRvAnYNHTRIPgwNSzRGfuIJL/RufymJM3RpP3fJLnRIvruJGrRJgKPJJnRA/rLJpjR8QXbJpzRVwb3J63RYwl4Kd3SGP6MK+bRsf2/KyTSjQI1LB7S7wwMMd/RJv26MtHRufCiM7jR1gLDMt3RvPz+M73Rrw9cNMPRhfDNNK7R3PJ2NcnRZPx/NNrRnwOdNKbRDvXlNJfR9PvaNMLRJATlNNDRaArUNJLR7gQQNcPRVAgNNbrRkAngNCTS5wIMJeLRXgTmJOXRTAX9JMbR9f5IJtLRZQH8JcvRFwCJJsrRBPppJ9jREvlVKGrSPQeGKCrSbgh8KOHSive8KJzSMAFlK8rRagIPLafT+fHAMULSJ/G0MgnSkw9tMzDSlg8+NdHRofC7NfzRUvvzNO3RffgCNdnRrwy7NQPSCQJAJgHSPAXYJgbS/PqwJhXSNv61JhDSkwTZJiHSi/xfJ03ScQA1JxvSZwNkJ0/S4vptJ1jS7QW1JxzSCPrqJ3/SjQYzKMLSIvf5KCXTwP4YKzHSoQEfKzTS2vXsLdjTfQoHLg7UcQ4OMmzSn+9UNGnSjO/tNDfS/fXoNGHSbve3NG3SxxBINWLSuO+NNR7SSvUgNRTSewokNbnSJAtONRDSB/MyNl3Sxg/LNorSz/0GKFrSMQWMJ2jS9wFRKF7S2QX1J5zS8/7BKY7SGP7HKa3SRAG/KYbSOQGJKnfSW/6WKobSm/1OK6HSa/0fLCPTKQy6LuXUXgJDMCvUwhCoNKPSpANTM/3T1Pr6M6vTUAhrNPPSJgmJNPbSyQvZNZPSoO5nNrnSjPM5NqLSOxGENq7SCe/YNq7SQvFfN+nSBw2DNqbSBBFLN9/S8g6AN/rSgfvsJ+LStfwyKMHSCgT0J9HSCQX8J/zSLQN4KN3S1wItKfXSJP1PKQzTNgLkKbrSBgnLKHTTsf01KtXSQgKsKrfSmQJeK/bSUP1WK1XT+Ql+LezTOALgLt7UkP1QLyHWJP09MDjWQQPpMsXTxO+cM/3StfzRMvLTKvapNC3TBPd1NPzSDwXBMwvU7QmHNILTSO7uNQfTHfVSNQHTvfNDNvnSuBFYNvLSsu+ON/fS9fknKEXT8PdwKJnTs/yZKB7T8QPMKBrUUf2eKizTyQJcKkjTqgK/K47TpwlYLIjUo/CFMenUqA8hMmfUyBAJNGTTi+7ANLLT5fsnM8PUzBG0NUbTygvyNVjT6QzTNk/T9u1gNyzT1fGSN0PTLw6uN1vTfRJ2N3DTMu5iOILTOxJpOJbTlxCLOSfUvPujKBTURghyKLXTVAl4KazT/vaCKcfTB/2IKtrT/wKpKkPUu/bgK67Uwf3PLsrVBAQDM/fU8fQVNfvT+RFMNQXUju1jNrrTuPNYNoDTiQrJNMbTzBL6NuDTVO1SN57TsPEKONXTRO0AOK3TQe2ZONDTk/C0ONfTAe9NOfrTqA/1OPXTUvpaKNPT0ASlKDzUgQePKBvUZPcaKSXUQfxOKVvUUgPyKWTUrfzrKVHU1PbeKhbUxPXvLLrV2PJNLbHYOg09L2/V0wLZL9jWVPwOM3PUDgzINXjUnQ2GNwXUjPJfNxHUExP5N+7Tww6KOBLUJhO+OAzUaPjPKFzU8fq5KFDUzggVKUDUVAkVK9TUOv0rK6jUj/1QKxDXhAJuKwfWb/ZrLFDVoe/NMWfWvgT/MmPVh/b5MZXXhO2vNbHUMw3vNrXUneyMN4TUWOxqOHzUO/G6OKvUSewZOXjU/ezjOVvUR/C7Ob/ULhP3OXLUbe8/OqzU6Qf3KH3UyAP7KQXVDfdAKyTVlQ54LtTY6fcBM2nVPfu6MtfVQQj9MnTVofXhMZrYrezFNk/VXvMsNuDUJxOlNgjVwxO6NyjV+PHHNyDV2BOwOKfU2A7eONjU/Q/2ObzUC+wFOsfUTxQtOhTV/ROhOvrUwBLuO3jVMfvIKSHVtATLKSPVAPhGKkPVKfkCKjvV4gcjKkHVD/waKmLVVvftKlTVqvxjKjXVNgN+KiXV/Qi1KhzV/fywKpnVzglWLKPVxf3ZLMHXXQquLEDWSAMdMQDXPQu2M63W2us2OK7VluvJOS/VUOzuOgHVmu0XPJTVx+6GO3jVWhE2OzDVFgjKKs/V5ALBKvDVaAmxK2/VUAJZLXfYbvzVMWjWZPfKMYzXnvK6NTrXHw62N4jVpusTOV7VjhRkOZfVwQ8WOmjV1hR2OrLVWeu/OnbVdhAcO87V0RA7O3vVUOspPNTVXxL2PCTWSvo0KpzVcwNbKgbWmwQyKv7VvAUxKpPV+ffYKs3VyggoK9bVeAKALnHXQu7IMsvXuPMMMl7bBxI7M7nXfQ+tOefV/vDuONjV4O+0OhXWau9PO9/V6BSnO8zVG+yBPM/VBRSRPNzVKfs+KhfWfvxDKijWVgQlKmzWzPi8KivWXv1ZKgLYHfeFKzLWKQmcK4nWZfQpLK7YrQNRMX7XPRFhMLraF+uHOZPWw+p8OpPWpepfO2zWy+rlOyrWve5oPEbWKhE3PCvW++1cPYnW5xH9PE/WvhTmPC3WEfweKnjWbgfUKrzWEQgJK3jWaAJEK0zXkva9K/rW/fCELoHZq/wBMSrX7Pq8MY7X0PuLMZnXAAW5MZLX6geJMerXwfSPMW/azA4uN07YrhSJODHXfBX3OgzXLvD4OcDWgRBiO+rWXRWWO17WdBXMPJTWger1PKjWC/pcKsfWKgZvKsXWDP0TKmvXGAPqKZHXogJiKsPXxvcfK+7WJgSHMaDXvvHPNS/Zfw/+OFTXOxCqOiHXIO8oPADXee5RPf/WNxHJPN7WBOtCPu/WzxHmPTbXdBX6Pf7WFuxVP3rXZfywKY/XbQmXKzfXCg0LLf7YGP1GL3TXqu+SLyfaNgmRMSLY5vD1No7Zm+/qOmvX7BXzPFXX7Ok+PbXXUepjPlfXZxIJP6PXAu0WP2vX9RLBP9LX7xTIP8PXbPulKeDXMASpKZTXswYeKhnYWPkXKibYb/zrMMDXQAqTMfrYIgzRMXvbEuoRPOPXYxFqPa3XZ+72PcjX8el8PsLX+RWiPrbXkO2kPxDYHvftKjHYYgkLK3XYYAsgLHbYRgKTLNbYPAMpLw3YkwOUMPfX3w8HLzjaFu1RMsvboBWnOLfbExaePA3Y8O6BPAjY/hEhPzjY5u1TPzXY2xXDPxLY5uqWQDjY7RMcQhHZCRVrQjzZfgOjKUTYqwSbKUnYyPy1KTzYBQPsKYbYsP0CLN7YXgKjK7HYuf32LMXYkfxILyHYGP1XLmLYI/y0MCbYSgS+MF/YSfsvMSzYrwQjMTPYpO6+MF3aT/crMXfY+fgrMUXYURErPWXYRxZJPi3Y/um9PzDYHep3QfDYKe2kQQLZmOwnQiDZgfucKWfYpAKBKofYbfhWKrjYEwNRLprYXPyTLrfY9PtcL3vYbvuTMHTYIARXL4TYFAfFMJLYXgikMOnYkPbKMF/ZS+6TPonYcRY5PtDYoOk5P4LYuRHZPhTZZhb1P87YbhIBQf3Y1RVGQczYFPvbKe7YVfzUKenYIQTGKevY3QYvKuDY5PxQKhnZZf1IKzzZYwn8Kv7YsvVkKwPZ9gsyLETZa/0WLY3ZxAJCLaLZ8gOQLt7Y2AWiL9XYUvqiL87YIPlvMLfY3vdoMA7ZbwngMD3ZgulIPhDZ3+2MQBbZkumlQCLZXhZMQTDZ8xIqQl3ZvAMdKjfZCPijKkvZHgNzKjbZNAd6KkzZWfYmK1jZrQLjK8LZj/IVLcDZKAYEL1DZFfomLx/ZyAq0MCTbAQ13MgzcuhNdM5DcPOsfNZLdOxC9Nvfdo+r5Nird5RDjOabbZu4APmLZZBHWPLPZMu44P3XZaOn6P4rZthaRQKfZLhJUQeHZqel5QrjZje1+Qr/ZvuoGQ5fZ1RXUQqHZo/jWKrHZ9PtkKnvZUASaKqXZmAa2KqXZrwlLK7rZHvQlLK7ZaQvpK7rZb/1GLL7ZjwJ2LMDZ0vxvLdfZiQNWLSDazw4QLibaKPkfL5LZgvoMLiDaBQjHL5LZ3BJNMqHb2w1EM43ct++8Ni3e++mKOvja4hH/P/XZT+lOQdbZXhOeRIvaFPfFK1TaA/zhK1rafgMGLFPapfWjK/rZ6fyQK+3Zgg0eLQ7aWAXZLUnaLO8JOIHeWumWPSrbfxY7PZHaFhbHOhrbEO4jQRbauRZQQj/aZhI0QvXZ4O0nQ5LaYxbCQvnZawS+K07a0wnsK2LajAtHLF7aiPOZLFLa2vxuLELaTAOWLFXakgynLFTaXfwpLTzax/BXLpja0viGLoraLgedLnDaFPdAL//a5Ah1L8HaJPYBMPzaUenGPuHa3RZbQJraJO7oP6zaAen5QCfbR+lWQknakBKNQ1PakeogRFLakOwKRcPa/xUkRJ3ajuusRRXbXxXDRUjbZvk4LJXaeQl0LLzaVvSLLJ/a6PnSLLzaiPvnLIPa7wVcLbTap/G9LcjayvmjLbDaDg6QLcTa8wYHLsTalu2DMdTb/fGXM13cgO67OeffHBJdQRrbNBKSQozaYRZARCnbmukcRBvb9+k6RV/bEe0pRe/aiu2fROvajxI2RRnbWPXlLPjaMwj3LPbaAvjtLPHaPAdZLfLa+Az9LZrbDQ1aLQ/bjPJ6LQ7byvd9LhLbkg+gLizblwjXLhfbkBB+LzrbD+/dL0vbvPTmMHvbEuygM+DcqPBINTbdXhZtO6bbF+48Q3LbEReqQC3b8OjZQX/b5+2nRFTbBhKxRHDbjuqvRUTbPxSERfvagPL9LYvbUfbdLXbbBviqLSDbDgs+Lrvb5g5TLnLbNvFMLnXb/vZmLmjbLQmjLnDbO/DeLnHbSwrAL5nbVOYWNSfbY+UAMmnbhuXPNB3bmQ4rNOvcohrbMkzb/RlbNCTbrRrhNCvbIhkLNy/bxhkBNwPbj+RXNX3bh+VXNyTbXOboNgfb7+b/NyjbcBp/NyTbU+YeORnbnBlfOSHbHhlTOjfbsxhOO13bJucvPF3btRnIO3HbdekRPKPbrBYmPWrbEBdUQq/b5hEkQ73b2BXGRZbbivSCLuXb3/KMLvHb+QlwLqzbh/VjL9fbCBH+L/Hbe+5uMPzbtfQsMAvc/RH1MO/bBRu/MK/bURp5MY3bahsJMpnbmOSxMaTbpRk9M3vb9eUKMozbyeY2NKLbdxsiNYTbEhmDNLfbghjeNsjbUOeSN3rbjA93NZfdturmNZ7eZBvKN6zb7eRTObnbfBVONyjdrRqmOrjbZRiAOobbAOY5O3jbruemO4nb7OnAOUvc4eaIPY7b0RfkPNPb4RjFPZbbjOjLPevb/ugpPrzb8RetPs7bbBm5PurbP+7WOlbg8hYOPeLbWhf/P6rbqugKQMLbJu4tQxzcue0kRyTcIO44RgXcEe1YSKzcwxLtR3PcVxI1RyjcZBQRSJPcVfXkLubbDA9NL0/cVfB9L1LcHRCCLy/cxO+DLxfcUQvVLyLcCBuBLjLcReXDLircleSWLjvcAOZqMAjc2gvUMCfc9/MYMSrcMRqxLxzcmhk9MRjc4uOWMQjc4eOqNO/bFxxtMQXcGxwaNe/bmud0NhbcRuSIOB3cF+gvOgzczRfGOhLcAhYfObzc2+XUPQbcgegVPBHcrBZCO1Xc9+hXPBjcSemvOyjch+Y5Ps7bShqvPl3cFeh3P+fbXBfePeXbsudNQA7c1Rf2P+fb5RHeO2jhfegcQerbdhctQi7cyOhxQh3cXOk/RW7cuBE0RT/cNO7GRADcyhYGRZvcqRF9RmLc3xERR1PckepNR3DcUQ2SL33cKvEKMMjcgPOKL2jcPwzJL27cAfTuL2fcqRrMLX3c3RtMLnTchuM7L5vcNhFjMITcHO4IMdDczOYsMknc2hL5Md7cG/LhMgPdPuOqMYvcvhxOMoncbOPlNHrc0xiNMrnckxwXNYDcnxT8NCjd5xuWOGDccxcmOePcBhshPYvcVxbPOdTcxOkWOTTdCOWRPZbcAxd8O2DcWxfgOy/cvRGfOq3gyOZlQF7c7BdBQS3cEhJgQA/ef+7URa3cIRYnRyHdRu51R4rc1+s5SUXdZxtCK1vdxhstLA/dO+XnLNHcbuQtLATd6uXYLeXc3eMqLencBBoILuDc1BxjL9rcnvHYMDbdr+7ZMAjdF/P9MNvcjQ3vMBrdxgwsMbzcRe3YMbzc2fK6MeLclQ0+Mgnd9+IvMgDdQuQUOqnckujwOPjc+O4kOGTf8+ihORfdUOlGOtzcJe77O9PgouXNP9bcFRI7P0LeBBntQdXcH+hARCrd7OhbRQzdRe4fRL3cshESRELd0OnuR8jd1+63Rxvd1BQwSYHd4BFNSULd4honK4rd3+I2LZDd6RzCLIPdVOYrLkndhRkyLnvdXu//MFHdxPKFMObcGA94MZjd5RDTMCXd2eJDMBvdQ+ctMYDd2BFVMUHdMR0LMDXdHw76MX7dLB1kMUrdc+ggNp/dLOMrNBTdsBwXNTHdzuPCNxHdYhc1Nt/dixvjOybdIRGOOEzfqBauOSXdARdxOS3d3OQiPhTdFxuHPindOhrjQC/djuYpQ5XddhcjRUPd6xbNRSzdru7CRYPdYBGORXPdChFCR2zdI+9zR7vdGhHbRzTdbxFfSALdx+6NSDDdye68SZbdAe37SZrd5RKrSWjdueR4KsTdReTbKQLeS+WJKgXekRwAK9bdleIOL6XdfB1bLfbdr+9JMiDe/PGBMWDdzOybMo7dpPGZMqTd3xJlMrndihMMM7Td6+vGM6rdoA6cM43dOBQHNNzdAfEUNM7dR+OaNITdUxXoNcvefxDxNq/eFxwXOGjdTum2OJ/dZ+RwO43dfxGNOSHgweQzPpTdiOVFQbbdpRi2RLvd2OhtRqzdOhaVSEbe3RDKSHndQetzSajd3u4ESzjevhAdSuPd9BMOSsndLBwLKXLepOPXKS7eG+NuKkLeQxqSKn7eqho2Kj3e2OYDLkHeweIsMePd0BiVLqLeLxgUM8vdkhFkMi3eA/FNMu/dUO1aMtPdeR1UL0PeyA7/MvLdyufnMtXd2RQrNSjeX/AYNTje++OqN8zdbepXNqbeLemhNnzelxVcNqje6BULN2Te9RbENj7ePxZkN1PeohbwN/7dqekwOODdbRupPKbd9xq1P8/dJuVQQAzeZhoWQh3eshmBQ+/d5hDWRjbed+/SSNfdSerZSdbeee/ISejdgBCTSeHdnhKFS4feW+IwK6be5uX1KoDeXRmlK1Hfhh1jK37eWuIhLUvebuKoLkLetR1tLY/elO3/MnjeaQ+8MjPe1hISM2ne5hxtMivecuyGM2recPCmM3jeO+PZMk/ey+s0NG/ejA/FNEPebuicNFXeyhvRNzzeDOrVNpveu+TxO1HeNxsXPGreFht4Pk3eCeVLP2ne1xpSQGPeoeVwQnTeV+YoREPes+dCR8befhiYRpHeOxB0SJfeNxBFSTLemxX2Sc3e8xAxS1LezuwZTBTf1eT7J0rfZRvLKKPejh27KQXfkOIaL7beLucZLvreeBiBMJ3edue9L+zeyOczMpfeGRjRMpjeqRCiM9Pe1+8pM4neow/xM4je3RMRNLvelRdRNIzeN/BZNKbefeSvN8jetO82NsnenRb1NRHfremONuDeNO7FP27jlBnkRJreMe/TRqneounqSJTeLfBbSdzeBPDOSV/ezg9lSoHe7e/gSmbeDBAkS3rehRP1SyPf/O0tTNveReTDJr7fN+MZJ4/fHuIxLA/fOeLwLETfVR2xLjnfRxw6MwzfXhh0MfbeI+iYM7Texe7PNHnf/+umNDLfKRAaNNjeE+mlNQPfzO9dNf/eIxB2NePeshQkNQrfEBdBNQffg+UVQF7fjuX6QQTfZBpkQune7hloRBjfI+Z7RPDe2uZkRiffvu8ESCjfYw/lSVLfhPBYSt7eeQ8zSu3ei/D3SsjeZxTZS5bfh/DdS+TeOQ+7S/fevuOjJqzfHhyaJrjffhwvJ27fGx3CJtXfnOW5KLLf0xoJJ3zgteKSJ6ffFOJIKZLfLx5zKenfCh4FK4rf7eGEKpTfguZKKgjgv+L0LkjfcOfVL3LfjueJMT/fNOQHNIfftOfTMkHf7ReoMxDfMegJNGjfJBLhNJvfd++zNDLf0egDNUDffxAwNUjfFet/NT3fbOocNkrfphBNNm/f8RUPNpzfShYANnbf/Rm1N2fhhRpUQEnftxELQCTkF+ZdRJLf7hj8Rk3f0xcRSZjfGBfBSYDfvOjBSajf0A5US0zfoOsOTM3fqvDkTFTfQQ97TCnfdxIBTZPfPRBTTYTflBtDJjXgNB79J0bg7R2xK9Pf6hiwLObfwRgsLvrfahwTMDPgnRivMozfsBhzMaPf1Bt5Mv3fUxibM7DfSOzPNR/g2u3uNSjgPBEONZXfUxRSNmbgixS2Nd7fJBcNNa7fM+9KNp/fHxXoNbXfuendNdnfC+obNp/fmBUXNoLfHBHQN9Xf2uVENzPhFxLDPSjiBBqzQ5zfe+4gQfDjiubYRbTfp+dZSKbfivBNSeffhvF1S6HfxBXlS1bg5PGkTKnfRw4yTJnfew7UTIXfQhH2TQfgee4bTjjgdfBIT73gk/GLTkPgyx09Jx7gShlmKAXi3+GnKg3g8ua/KzzgH+cKLQrgIuI3K4PgzBxALLbhwhhPL/TfJueJMOjfWeNnLyLgIudeMrzfVeSgMh3gXudzM9HfRBh0NDzgShsxNfTfnRf7NFDgAelJNe7fcesTNjTgwe5BNvzfQhEbNvjfxxZ9NUjg8er7NfHfPhE7Nyngw+56NyvgLudLPIfiI+66PiPjSOa2Q1HgNhmFRhTghOdvSCrgoxgDSALgyA9DSJjgBA7CSxvgxA0XTePfCvI0Tcjf6w3oTf7fyOKiJMHgPeOwJLbgkRyJJNfgbh3iJLPg9uHBJnTga+GWJ9zg5uSJJoPgkOHEKJngZB5fKaTgLBmNKsDguB14K7PgHhl6K+fg7eKCK8fhJ+daLifgSBmbL3rg5OPEL7/gj+bqMSjguBkaMkrgnOZMMy3giRkqMz/gt+QvNCDgSBunMzLgjedgNEbgZ+geNYDgWBPrNsbgu+ovNmngGBU6NmLgYRU7Nsbgd+4SOYXgHxL8PI/iexmQO33hoRmDQ3jgUBlLRZngjxcHSkfgzuh5Snfgg/G0SmfgHerBS2jgpg6PSjPgRvKyS6Hg2vLpTGTgbewoTlThBA1iTVXgsRNpTpbhmPJ9TlLgCPMpTlLgxgxVTm7gEA+MT+Lg7w27T/Dg0OP9JLvgXR4TKXXh5OZ0LMzgMRlrLdTgveYKLsTgZRwhLi7hDht+MnbgkxsFMAnhpuWKMnzgJuWuM3Dg7uSSMn3gZRqIMoHgExrdM4vg/OXKM4XguRoINIfgUuVtNabgbRogNdrgLOmLNbfgThpaNhXhLhLlNqLgaOwTN+vgFu57N8vg6BHFN+LgphG+ONrgQxFvQXPlWecTRyPhU+fTR5fgRhjISKTgog2CSyvhMOsnTf7gsQwaTcLg7vNBTrvgaxGfTrPgLB2/IzPhDeIGJEDhdR6mJGDhtx7tJUXhhObqJv/iph5+J/7gzuakKP/hhuGXKKrh7eb+Ka/h7eVyLwjh6Rv0Lj/hf+SmLzLhCeUxL2rh/hn5Lhjhthq1MPLgReadNNLg7uUvNQHhS+c4NR3hQxlKNTfh6RmnNUfhPRg8Nf/gbxeZNXfhx+m+NZzhJxbRNWfh1epiNvjgkOvvNhLhXO3uN0bhJBQRNwjhS+6uOOrgH+54OlvhQBgrO6jjghhzRz7h2ufRSAjhsOhZShLhThd1SiThIxYeTCPhbOqjTCnhdPPYTDTh/xQaTQfhBgx2Tr/gNfQbT9jgKQx8T+HgDPNDUDfhqA6fUKDhKONXI4/h3B27IsDh4eOLIwLiReGFJKDhEuGcJZXh0x6VJ8HhOuG1J4rhzOb7Ko3hVhn4K1HhYeYFLJrh7OMdLoDhRxssLr/huOiXNVzhA+YrNmbhLxVpNjfhiBQhN3LhrRKfOKLh7+17OZPhBRJrOX7h2hFlOkzhLxgJQ/3inxCwQwPl6hfnSHrhz/EhSfDj2OkJTIfh+gtFTYPhj/QNTlPhMAuJTjvhAfW0TkTh2wpITzHhqfXzT1nh5/CWULHhqg9sUNPhbvWHUHThUQoYUGHhROJ9IuHhPB18Iv3hbh7SIufhYuHfIv7hrRzCIifi5huvIzjiv+D2JSfiEB9hJrvhcRg5J5nk9hhGKVfiFR7fKFriHxk4KkXibxkVK/vh9BlNLMnhjuN+LALigOUcLd7hxhqFLd7hNOeeNZPhpRjNNdHhqOb8NcXh7haiNTziUhk1Nu7he+r7NcXhuhmxNszhleYkN1Div+umN8ThTuwpOLrh2hMROL3hY+3yOMbhuuebOrXjD+5FPGXi8RFaPnfjEOjhQKbjcOgnSebhKw+tRSLn++hsSsfh4xVxTLDhCRRzTg/iMOx9TurhOgp3Tizifu13TyTigAk/TwXia/Z5T8bha/eQUN/hHQkBUMjh+wnuULDhpfN7UQPiPQnMUL3hSwwTUbXhjB9TJHLifh+iIqHimuCtJEDizxy/KuLifubjKlfiyxtoLGniiOQzLR3i7efUNSHikOmbNTDiwhWcNUXi/BR3Nujhb+stN/vh1+oMNjLiERkhN9riQRTfN1ji4hjMN0bj0xIWOqLiDhLSOhTid+25OsDi5+0kO0Xiwu6QQUPlEeiXRCLjTvAlRU3mjRbfSlPipBWQTFLiH+uVTRvisRTWTTnisfRcTWziqfUvTnfikgtQTRziOBLUT2fiP/DMUEbiqQfRUCHiOfdZUfjhbPa/Uq3iz+H/IL3i4OIMInjijx50IXriRh80IdficuGBIXjinOCiIcfiph/RJLXivBkSJnXjmx9CJQHjuuAcJoviPx+pJbTj5eE9KADjMucZKdDi+ObfKdDiKuVoLFXi0xkNK5binhqWK8TihONCK+Di9RpZLGniVRx6K8LiMOQiLJ/iABjrNZDiJedhNpfiEhWhNb/iaevlNmbishhnNuDiwRPFOGHilexEOYDiRRKDPC3jYO+aQyflBxdMRhjkcQ7xRgfnU+o0TJniyexBT6riUfdMT6LiDvghUFDi2QcbUGTibvkjUWPiXw11UTHiCPPDUXHijfnCUVzijwd3USriMgZmUWjiF/ixUp3i+QZ/UorigwjkUr3iIwtMUnziF/pbUoriPx71IMDiAeCKIhHjF+PQIQTjqRwBIizjXiARInXjEODcI/7iwuD5JULjnOUmKwjjjupeNcPisBZCNTrjxeiZNQzjHOjlNeTieBSLNtzie+sFNhTjvOejN2Xk/OtTONDijxI4OynjvunWRZ/ly+kkRyLloxZpR1/k3wz4SXTll+vzTcXiuQgYT+filRLbT+HiCu5EUMviCBERUTvjyO75UCjjQgawULvis/mpULviFA9NUfHigvBTUQ3jW/FXUcTiSPs/UeDiafvDUaji6Q2LUb/iUww/Us7iCPWoUsbiaATmUaji1QU5Un/ijeB2ICjj/R4/ICDj+uGcIB7jMx42IFzja+X0JEPjLCCsI2bj3d/zI7DjdxivKMXjwxhfKXnjyBwoKHXlguZeKinjKuRGK2Dj2+RMK1rjcRuWKxzjEeoCNUbjaBXENHnjQusJNYHjr+c7Nlvj0BOvOCbjsuzYOSrjTBPeOSLjBu4EPvTjiw3fR6rnLRbZSFnkCPM4SFDozhQRTVHjPfSOS9PkZRPlTqPjvOw0TzTjlBLrT4rjyvjBT0fj+QbWT1vjqQQTUQXjRfKkUQvj5QKPURLjegEMUvviKfSXUhvjA/2DUsji9/0KUvDiNwCQUuHiMQOGUsTiDAvMUvnim/xBU/viqwE6UwDjQAljUynjSeBlH6zjqR+SH5DjgyBeH/XjFeIoIK/jwB1EIMzjd98PINXjU+PSIbXjeBuhI3Xj4eckJ0XlqefjJ0bkfOftKMLjJRnUKezj1OPzKaHkAhpyKuXj3xrHKhLkvhv8Kr/j8eo1NAPkDBZhNBfkhRTyNL3jBhjsNavjfufQNsvj5OsGN0/jauwbOXzjXu2eOwnkAOsYS5bkbuxrTtLjg+0JUJjjOu7EUIbjMft3UL/jywU+UIzjUhErUcjj7PwoUXPjYu+QUcPjdxCZUefjDvFtUZzj1f6JUVbjhw23UZPjNQ51UbXj4QCrUULjcwvZUlfjR/Z/U3Xjj/j1U37jo/tKVJPjEga9Uz7jGeE8H+PjbODYHvzjhh+XHjPkEyHWHzfkOB3YIBbkFt8pIQPkRRx/ItfjVd9XItbjsOThI9zjtiCMIgjkMeaXJSXkUhoEJePjPxgIKF7kF+efKf3j6eVmKjnkHxW7M0Xk9+mDNOrjyugaNSTkGei8NUfkIxTiNCzkmRcwNafkGBgXN9rkAhPaOXDkLRMqOsnj2ewuOtrjSepnQV/nG/CMRKvmfeoISRrlAgvIS6nl6gOXUPnjPQLqUAPkjP73UBXktQAYUfDjXfKEUfPjzQ5gUQ/kqvTxUt7jEwsWU8/jnPbBU93jHAnXU9jj8wZiVODjEwPRVOnjVCArHmLkOd9ZHmTkDB+lHnzkDd4aH/Hk8+GiH03kkeN/Ij7kUhsDJEDkOSCRI5LkchriJFDkFeAoJGnkzeAsJW3kluRzKqvkwhspKtfk4xZdNMDkT+weNCLlJe00NsLlJxhDNnHkC+0AOojkvRJnOyfkre3CPKLkBBYKQsvmefGdRm/ntuxXSyvnNAo6SoPpbu4HUVPkjv1aUOrkHe+QUXrk3++tUWjkr/E2UXbk7A+eUUHkSPR4Up7kzQt+Un7kGfmeVFfkofsAVTTkrP41VTXkct95HdfkOCH0HbDkU+DqHcXkLh5pH7PkhuJ1INPkiSHxIK7k694SIpjkkd7lIIrk9RyaIajkMBxTI4bkESEpIufkJ+TZI5zkzOUuJX3kQh/jJJbkXhnMJd/kAR6BJu7kZeILJx/lO+i3KBLl8he7KNLktOceKYHkShhpKenk0xt1KbflJeezKcXkZBn9KePkiuVdKuXkRBtoKs3kmuoiM6/kWhQpM9DknOnwM6zke+s/M7rkzeuGM9PkuBOwM0fl8edUNtDkphJ0O53kn+3xOx7lABIjPinlGRa8O0TnEu5zPh3l4g+gRIvmIgkHS37pFPjFTQfmru3AT6PkmPpWThLnhhHoUIPk+gSxTrTm3xB5UYzkPvEgUeLkUQ1PUb3k7/ViU8rkUQpAU8bkwAgNVHnkLvcBVIrk7wXjVIfkmQFnVX7kqANDVY7kud6LHd7kzt2RHUjllOH+Hhblmx1SIPXkbyI7H1vl1eJuIeLkgSFTIeDkIuO0ItfkEx1NIvjkOd+JIhrl1htHJOXkAuXEJN/k5hr3JBPlKxpEJevkk+HAJe/kVBiLJqDlchpVKgzlzxouKqPlGuudMtbkBRWdMszkwBXpMt3kCekDNCTlm+ijNC3lrxLQN5HlHBbLOZHn0BHIPjfmNRKQTfTmPhHQUDnlEQ7nUBrlog7iUFHl7O+CUSHlBxB7URnl1/tHVejk7f14Vb/k0SALHSnl7h9YHVjlXSENHSPloeDMHWzlWCLJHVXl3yI4Hqvlyx6GHm/lvN20H0Xl/t2TIE7lMN4HIZrlfh3YIk3l9hyzIxflvN/TIo/l++CdJBvlQuO3JF/lr+LeI0XlxB57JFXl2B93I0/lDeQtJX/lp+VYJUTlTR55JSnllubBJXnlaudEJqvlWuPtJ93l4+gxKBjmMRfyJxjmNuirKZflq+YMKkfl/RlHKtLl5OneMg/lhhYeMzvlbhdhNITlEhMzNCjmVOgbNZflqBceNbTl1ukBOz3nV+6GP/rlLhQkSZTnlxOPS5nmnvacTHTmrgfkS4TpG/lATd/nTfzMTifnqe5yULvlGO8aUXnljhA2UXHlFwgNVF/lrPhqVDzlJAbAVG3le/rsVGrlMgRCVRXl8/6XVTvlqQGMVTjlVCK4HJPlESIJHOblqt6dHHjlzd3AHITlxN/2HKjlP+GkHsTlUB5oH5nlA+IvIJPlIx46IL3lpSKzH9Tl9iHQIJnlQSGlId3l4iC7IT/mG+L/IoPlXeBnI4zlbx2TJGflOh6NI4/lgOFIJHTlHeIQJGzlTh+MI5flSBz2JGbl6B3sJG7lyuKAJZ7lXOIXJnXl9+TXJQDmbhqbJb7llhmsJZLlVB1DJqHl/RjpJanlJBfBKMvlDuVMKYfnNxuGKMfnhef8KZzl4Be9KZLlyRgGKozlHOU2Krrl8OVNKvLlCesrL+Xla+obMIXl8xUDMKrlYhXVL5bltRT5L7LlNhQKMBvmCOnNMqjlKBdQM77lmeiPMwbmkhdzNS/mfujZNUjm0umOOLbnYRYQOIvnB+5LPevlBBK+PAnmZP/XTx/mD/KQTtPpffIRUQ3lzvw/VdTlzAJTVcTlRN3xGw7m+d30GwLm5SBaHBHmzh9BHf7lSCMdHCzm39zmHg/mDB+mH3zmv+GsIOXlYB4OIuLlst5vIR3m8h+aIgXmFOHEIvTlT+AhIk3mEx/6IuXlFBzAJdrl3hwOJs/lDua/JfjlGOfUJaHmrRwZJxnmO+kqKS7m6eiIKd7lPBd/KcHl2eTEKXDmBBv7KS/my+ZWKgfmZ+vmLjrm4+sEMDrmcxZ7LYnmK+mzMPzl5xY6MCXmeujoM6zmOxITOv7l/O4qQkLmlxA2Q03mJusIRTPoxO+9UG7mc/CmUIfmXvPaTyToww/AUFjmnQxwT97ozvWFUlHm4grZUcbmIgn0Upvmmfc+U8rmDgBrVQHmhd7XG23mvCKaGz/mn9wRHD7mb9+DHEvmVdyHHUHmAuAWHXzmLiRYHKLmVR/3HUnmYCObHjPmnOAVHoDm+B7jHkrmn+A0H73mAN1hH03miN0VIIXmTSJSIE3me+DKIK7mRN+CIYDmSx+fIWnm6hnfJYDmheOPJjDmLOROJlHmNBnKJYHmlRtSJm3mYBjvJcfmzONXJ5LmURbNKXvmyhZoKjTmjOU7KnTmauh0Kh3mLemdKj/mluleKlrmuxdpKhPmAhnFKpfmaBVELWnmzep8LL3mMepdLWDmT+ntLY7mgReoMKPmiuh4MJ/meheBM0fmpBLpNWrmEhffNHfn0+3uOVrmZe2wNZPmHur/PWHnqRH/P6HmvgO8TLfqwf0nTXvqXRBNT+/nO/XfUebmuwamUyPnv/nwU/nmdgTJVELmwdwXG6/mvd1SG6rmvyGWG6vmuCIVG77moSMjG7PmatukG/jmaCCnHK/mSCQ1HbPmLCNMH9LmtyOhHrTmsR8KIN/mHSC9IYjmyuX6JZPmvOfjJfPm7BpGJrPmpeStJvnm2hv8JsPmyRuwJxXnEhYiKR/neOReKFHn1ulMKdzmzhqHKYbnPxpgKunmXOauKsrmJufYKpbmBBYaK43mpRm7Kuzm9+h7K33mohdLK47mZhbhK4PmCer4K4jmBxXeKxnn5BXgLHrmchdTLgDnjRNWMPTm4ezRMIHncei6MqTmphdgMdnmbRenMynnaxI4N8DmIBJ5Oq/mI+50PrTmgO7jQLrm6hCrQujmYeuTRhjoCAwRSaXoYA3WT2jnQdvdGj7n4STPGlDnzt7oGzfnvtooHGDn7h/AHQjnbyTdHRPnbtuPHR/n8ttYHhHn5N+tHSzngNz5HhjntSKTH0znzCE4IDDn193+Hy3nMiDVIPHmECGqIBLn7N7pH3nnhebQJRzn6hn+JVrnX+jiJabnwBf6JXTnRRdnJpznHBpqKpDnYuoHK87mgxWdK8Dm4+fgKw3nP+mVLKvmNRcmLMjmhxcRLR7na+ijLTXnXuzqLornSOiqMBnn7hJWMbnnkxJaNTnncRZTNV7ojO0jN9jmDhLYPQPneRF9QRPn9u5vQv7mABUWRfjn5fTSSeXoPwY1TC3qwe4wTi3o9QEWTanq8g31Tv7oWA/TT9Xnoe8dT2roA/CAT0boJRDeT3rnI/Z3Uk3nlQrBUaDnFvw7VIjn6QMWVLrnpv6HVIvnJQF0VLDn7ttUGmPnF92HGpHn8SQJGsTnx938GoDnnyLJGlbnciGrG0/n4CX2GtHnX9/SHGHnxiCVHGXnVSXcHIfnNNp6HNfn09wzH3HnZN4OIGHnoRiIJYrnNBmAJQHoARupJl3npeT5JlznueSnJ/rngOoEKAvpvuVGKnnn8er6KnfnUebaKljn/+Z+K2bn/xiHK2XnUhg9LGDnmueRLKznOBRaLPTn+efRLcLnWOibMXPnuhcEMafnMO1FMpznthKlMujn1uhmM+TngOl8NJrohRJCNzHne+2bNy7nB+7sPzPnBhLfP1LnVxXzQeHndu+WQ2vnaPD1RMXn/g9QRETnoPLXTlvprvCyTyTofQmRUmLnngciU6jn4PiMU2jn0iMbGsrnYNoXGurnICHPHOjnYSVXHeznIdvGHcjn2yAaHsrn3STWHdznBySKHrfnB98VH7jn4iCdH4rnFyJRH+jnZOdEJRPokOaRJRvonRm5JQHoyuUqJvHnLBtvJzHoBBgvLZHn9RfrLrnnBuggLwDodehJMRXoQe0wMi7oSO0iNALosxKDN5DnxhJxOaLnh+2+PqXnSe1wOITnbRKKPojnoxVzO+jnzO0UQbjnGhKGQcLnwO66QoDn5hA1Q3vnEBTWRuToIe1DStXoCgBVTr/oqQunUALoK/WQUcfnsfdFU8vnwvrvU9Tn7tqlGSLoCNzRGT3o8SJGGrTofiKzGoDoOdl+Gmbo6iFNGwDooCEFHDTo/CZRG4XoSN7FGy/oCt59HJXouNmtHHPoCdx8Hg7oTt0uH+7njyF/HiPoXSPBHibo1t3fHjfo6+cVJWToORj/JHfomhqDJmjoEeX9JmzoDxUxKLnp6Oa5K0PoDxnMKxboTRhCLRDofRNkLbXoxhJ7M0bo3RJSNuHnMe1nNfXnK+pDODTokurVOibotOx+Of3nmOoEP+rn6hKjPuvnTRWwPgXoI+6/QvXniRFDQwDoB++8QwjoWRChRG/oBfCiRBjo7w+oRBbozA4JRnnodg50Rh3ovfGnRk/ofex/SBXpxPRHScbpcPhyS3TqIBBCTXLqifTNUCfoLQsAUXfoNgnAUj/oePbkUv/nYf9MVEHoGCWBGWboWyYVGkDoVCasGWfoqCPTGcTooN3dGqzog9g9G9voICKLG7votiZrHKvoPiKTHNnoPNpJHarowd1pHbnoZt0nHrTomCQGHn3o5NyeHnLolyI7HqHoMyN4HpDoARnUJOzoOOmhJFjqbuVrJrXoN+UMKPjo9+UkKmrofxnXKq/oruddLWzoROwzLAPpExhZLlno++ypL5XoSRcrMbPoJhOdNU3ooewdNl7oshP7N0/o9RWKNoLoBuxeN4ToohXVN27o3BM0Ok/oRRWxOkbou+xCPh7o6Ov7OWLoPetkPlrozBS4PljoYxOIPzvoResNQnTos+xLQWDoQhPFQqLoxBTFQ2/ocO+MRH3oghNISEHpBxPjSR7p5ARlTMDqhfNHT3np/fRjUV7obwobUmboVvUXUmjoHQciU2XofvdzU2/oCvr1U7jo3QSbU3/oj/sIVFbo1QEPVKzoDtlPGdLosdorGd3oCSUMGXHpJSZFGaPoHtx9GYXpeyIBGzDpMye4G8DoNSYFHdfocCKVHdLoUtvgHdjo3tsHHuzoteYJJfLorxeGJFPpPBfyI3TqfRZ/Jezp2Br0JgDpyRqUJ0vpbhjmLAXpIxOBLjPp8BcgLiXp6RLmMPro5Ow3M9joIe0EMr3oGBPXMvDoPOrtNePoCxQyNsDoTxTNOXLojRSQN63oNusJOY3oHRXdN6zowhRbOnjotOqnN6XoNOvgOnHo8utbPmToExTnPmnovusDQp7oSuwhQqHoZRRRQ67o+xN/QrTonevNRL7oXe0wRMvoghJURM/o5xD/ROToWPB0RdfoOA/ARdDoUexiRzLpM/EbRsroXvpLTHbq8A7lTlLpjA/qTh3pQPQ5UC/pC/VyUuroGPYnU7PoB/83VM7okdnrGBDp7SXjGDDpYCexGGXp+9eVGTrpvtzXGQHq5ygBGq/pdd1pG3Pp2tedG3/p29yFHU/pryS+HVXpZCWAHVHpW9zuHSzpwyP7HSLpL+cfJJzpZejHIyvqLxgTJInp2+VvJajpJhpiJabprBpfJpfpRuUTJ53pTOvrKMrpW+cFLFnpEujhLVLpGOmfMKvp2eyLLlTp5+y4L2fpkxOoMm/pmuuKNRfpbBUuNvvoNusTN9XotBRZNUDpP+w0RPPoeRMaRSjpUe4GRfnoTu0/RS7pR+wvRjrpnw/9RVHptxM5RjvpFw7ZRiPpR/I5R27pTPMqSDHprgwkSIDpVhHxS+7p4PuRTNnqEPBUTcLqYfNXTvPq3wvtT3Pplgt3UGHpr/QvUQTpBQujUeToFgtKUjvpVgrhUjnpqwZSUxzpeQk0U3Hp8gSbUxvpfftCVB/pL9h9GL7pS9q4GNXpcigaGZDpiNb1GQrqPd27GvzpMShpG2/pnyLXG5bpVt1SHGzpeSdTHKzpWdnNHFTpCiP6HI/pANoqHaPpciNzHZPp+Np9HdrpTiSDHQrqz+fBI9HpbuUkJtLpo+WJJ2HqWhqAJ4DqVxS7KfHpdRn8KajpnxMQLLXpThP0LdDpueyzMJjpdxaHMdrp3unYMrLpTewTMqfpYBRDMgjq6uooNVnpAe0gRnjpyhIaRofp4e84RpPp3vCwRsLpW/GiRnzppA6uRo3pVBOfR5bpZ/ZoSgvqte4ETA3qzQDnTDLrG/FjTkDq+QwnTunq8fNYT2TqKfQ9UATqtAvVUNXpkwtnUZPphPSLUV7pEwIlVHXp8f5gVGjpqNhRGATqGdeJGALq1NbzGPbp4Ch6GAjq+dwXGqXq5iJMGjfqFta3GnjqwiIVGynq1tcIHAbqYCjAG+zps9y7HBbqHtxPHS/qBhnVI9npqeZAJMrp9OuZKgjqduyBLNrpVBM/L97pnROoLyHqyxVpMhnqQxVMMkDqXeogMj7qU+50Rr7pA+2UR9HpOw8uRyPq5BJGR9rp7A1LR93pRe0USdHpU/MvSBLqRAs8SfXpSxLxSRLq1g3NTR7rAwz7UifqJvRQUyLqh/PoUl7qYAavU7LpifTxU67qT/d+VE/qH/omVZTq+f6ZVMTpCCcpGIfq1icwGBjqXSOHGUHrrinpGmPqFd1XG43qddhpHF/qfSdiHMDqd9s7HdHqw+Y+I0Hq6eWLJEzqVBrEJGPqpRqLJa7qoxo0JsbqMhVJJ7DqQhcULm3qXxgkKl/rWuzTLFnqduy4Lizq3OhiLf7qSutTMLLq5O1cRyHqBxGER1fq9hGjR0TqOvKkRyzqC+5SSGvqqgxqSHLqXxLTSEPqtQv0SG7qK//xTCLrag+8Tb7qq/CETRvrBPHOTf3qHwwxT5/q4fOkUHjq8/JfUuDqxAxiUpTqIAyHU6fqnwJ+VBnq0PyqVQXrANfxF5DqiSn3F6Pqg9j5Fw/rsCoLGb7qo9ZfG3jqJyP/G7zqiCl/GwvrzyP2HMfqbdl+HAXsTyUvHdfqTueCIo/qbRngIm/qqxiZIoPqEBiPIu3qyOVII8TqSRqkI77qVOjGIjHrZOVHJb/qG+v5J5jqAei6KoPrLRQ7Kprq2uuQKrTqwBPPLIXq2+t8LrvqSOmsLtLq2+nCMH3qghReL8zqjOr5L/TqHRXQL/HqmvJwSMzqmw0OSH/qxQ2cSPDqlREASa/qI+4qSYTqVvT9SJTqWu5dSoTqm/W9SZzq9AkCStHqeRErSrLqhQjJSvTqbgdtS63qh/K9TULrwQ7VTfrq/QvgT47qAw3BUf3qLg3mUg/rVQsMVAvrhQawVN3qxv/XVTLrOdepFzLr3dXcF+vqqiofGO7qFiWWGLHraiMFGfzsgtOwGeHrFSy2GabrUyoFGxXrsNcTHBbrJubgIdzqehmZIefqYuU7JPTqmBaHJPLqYOXlJWTreel0JE3rzeUmJjvsnhkfJzzsOOfSKOvr1heZKs3r0OslLPrqgBRnLDrrxRYeLgbrHRalL+vqxBXOLkbrOO/XSOXqrfCVSPHq2Q7GSZjrRRD6SA3rNfebSkDr+A+wTAnrce/bS/LqHfQITyrrNQxBTp3rOQySULPqGfPzU57rCgOZVVPr+dWIF0nrsSl6F1nrwCpzF3XrbtTAF43r+NOdGInr0tqVGKXrHt3lGQjs8CL+GZnrIN2dGvDrYitVGmfr6CK9GnTrr9SVGn7r8tVSG0frTCmlG6rra9xjHHHr49vGHNHriyQMHZPrquY2ISLrKhkqIT/rHxujIKLrGxoEITHrgOeLIXbr1hovJDTrIeXvJH7rYup8JofrdxrgJRnsHOs9KDfrLRV7J0brsRQxKTnr2BTZKYnrz+lLLlXr4fDPSZPrMfRLSSzr7QtTSTnr+u8nSnLro/XpSUnr7AqrST/r2u8mS2briPmXS1TrkA9ETH3rHw1MTfLrCvS9TzbrDQy7TzHrgfKdU8PrKfMQVX/tc/rhVczrIyl3F9/r6StlF+LrUCw6GL3r6Sz7GATs/9xnGa3sydwKGUzt8dxHG//rOSPFG+HrL9Z8G+Pr6COqHBTsHNufHLDtJhpHII3rhuUsIJnr4+SiIJ/raRu5IazrPhiUIerrzuSlI5DrpxYrJKXr3hoaJYXr7epuKJvrn+qOLLfrGel5LK7rOBVbLKvryBWVLNLreBZLLZjr4gzlSbzr1A9dSojrCwmiSrTr5wcCS3XrmPB/TIrrhQXTS7XrDvw1TOfr1AJ+TKnrPP6kTKPrEA8FTXTrjPI1TdrrVvS9TqjrvgsNT5vrTfNYUOTrqvIaUdrruQxYULzre/HoUf/sw/F9U3XsCQ6eU0rsOA2PVL3stwdyVUjs3NNPFwvsqtZqFwjsVtUoFxbsddJ5F3fsuyIfGl/s0SvIGmHsRixgGiXs3NOrGnjsaCcXHEvsb9xKHDfse9vcHGXsfOVCHyPsgeYwIO7rNhtfHwns0xnqH/XrLhlGID3saOiFIvrryeNTIUbswxtdIv3rUek+JAHsTxv3I/Hr+xXGJcbrqxUHJ+jrbuofKRDsUeqaJwnsLxdSKwLszOlzLOjrcfMoS3PsrPRJSu7rJAqNSgDsXfbbSjLsX/fnSvrrWw6uSgTsNPltS93rhQ7DSxHs9gCLTEHsRvKGTC/s5g3vTOLrdAu0TgjspfRqT8XrrAuWT//r/PP2T9jrKQzmTwjsEg5QUaTsJA6GUjHsuQ0AVFzsKfgbVhjtbwM0VlXskf1kVkTsidPuFoPsg9gSGEzsNScgGE/szCiqF37smC1oF4jsEdp1GGDscyWHGGjs/tvZGCLteNNYGkfsySLfGkjswNQDG67scuREHyDsxhoPHzTs+Bu0HnHsA+doIFrskBz4H4rs8ONaIlfsVuRdI0zs++S1JDrsOhdEI0/soRbCJFHsWhsNJGzsdekrJVPsEBZUJ03sChYGKVLshBhbKIrsCehuKVTsNhaHKkfsGuk7KyTsvukGKlfsqhYTKzzsdAw7S3/shvKMS27s9Qc9S0HsAw5jS0LsRAaqS0rsvQM8TFXsxP6ITFbsuvNtTWzse/VrTyfsgAoKT3/sYfT8TzHskfXgT0LsLvLTVKHtMguvVc3tgQFtVlTsE9X5FsPsrNZ6F4TscivlFpfsMi3yFrLsLSTSGBrtFtG6GAHtpyKSGezswS2pGaXsft3DGQPtFSsFG+zsa9eVG6LsBil3G6Lsl9klHBHtPyTCHGLt1CSqHKTtreNLHrHs6+OhHfXsWRtBHp7sP+PrHsLsq+W8HtXsuhxcHtXsrhjIIK3shucUIa/sU+ihIqnsVxwOIqns6xqOJPvs8hZSJb3sC+ltJbrsGebdJezsFBf1KKzswRfnKKfs3+jgKLDsY+glKZ7sb/f1S/Ds+QiSS7XsXfnMS6XsSfOFTKjs3ftBTKDsqgyFTLHsoguBTdPsPvXqTRjtZPaQT3nsnAq+T4jsXAvfT4LsavNHULnsSPVaUKjsa/ZpUJPs2AxCUArtI/LrUOnsKPGfUk7tOvFDUyft8Q4/U2LtYtOsFgntGy6YFmbt1tHxFgXtziu/FtPtitBZF13tXNcPGN/sW9aFFw3tHShIGNvsfTBzF9nt0NiXGNjsjdq6GOLsXtvrGJLt6STMGBPtgyaqGNnsWzAuGLztWDGjGEjudjAyGfft8NEmGkztUdGYGSPtud0/GhXtCy4EGiDtQyLAGiztiN3xGgbt39TiGmvtN9YuG+vs2dwYHAbtFSMRHBLt6ynvGkTtESfbG/Ls7CU/HErtNtypHD/tqiOdHEzt3dvCHKjtGxzJHd/ss+S3HTTtuBpVHu7smeatHzjtC+OeIOTsfOJRHzztKB1mIArtNeN7IQntNRjPIQXtMeQ5I/PsgBdsI9fsYhxCIgjtO+gdI//s1OS+I4PtnxkmJgbta+htJg3tnhfIJhHtc+d5J+7stAUlTNnsFQwLTNTsIPRHTOnsnwGfTNjsrv/ETAntHAoNTl/tiAmCT87s/wgTUPXs5/dxULvsvPfmT97sPAl8UCLtowtBUBjthPKNUETt+A5xUpjtd/FzVLDt39CRFrftPy/4Fm7tVNS/FpHt3SmGF1btRCkuGGTtlNhnGTftKdd/GDztKtoYGUTtGdzlGB7u6yUjGUXtkCcrGSTtaigpGUvt4yFHGnbtQdJmGuDtZS14GrntLNbkGlHtp9cEGyztkigMGyTtECvSGoztEdlyG13tZCdjGzPtytouHEzumeJ4HVrt0+PxHJXt2htzHS/tEx0bHVztjBoxHo3t1hkbH2jt2R2wHYftUR5WHs7tbuUwHo7tTRkDIIjtM+fYIF7tLBgnI1rt3hv+IlDtlefRInjtbec5JJHtmhhTJJbtO+fUJWjtT+aNJVDthxgJJxzt6BddJw7tigpmTCDt9fUZTWXtGvf0THbt+funTCzt/QWQTD3tIQkxTY3tx/WuTWXtywLhTFTt5woiTTrt0wfqT0jtXAd+UEftp/OMUIvtofnZUAftRfqIUFvtzQ2gUMbtjveFUaXtqPhvUT3tWfj8UOrsbPEwUfTtBPucUU3ty/teUVDtcQ5aUUzt7Q5UVAvulAktViruTdJvFsTtriyNFpLtRC80FmvuRtVyFwDuSinjGJDtaiPbGFfuAyU4Gb7tP8/4GCfustcXGljtCNfVGXzt/iFgGRvuFSahGXztySmVGdHtuNkCGo7tfyG3GR/uAChqGljthM+kGV/uHClZGm7tBdm7GnTt9Sa2GnPtpC4kGsHtm9OrGq/tldZRGo3tMt69GoftHyuKGvntUd0ZHI/tqCIXHJHt5tnBG63tJiatG6vt/tyiHP/tv+KHHLft1hvsHPjtXeEHHgPuvh0dILDtfOJ6IJntGBnZIL/tNuOtIbjtr+boIP3tNBt/I8LtT+UiJKTt8RkDJYTtN+Y+JObtnRiwJXHtSRlQJZHtafoFTYftBwZ4TcztT/9LTaTteveoTrbtFfloT+PtagisTsbttQWIUJTtygnJUInt1PHgUNTtKf0EUaXtVgf3UHDt/wQjUZPtnA4fUTfuxPwBUozt4PD1UxHukw8PVOTu2A71VNHudfpgV/bu9fxmV3Tu2ANxV73uaQKBV6nudtJlFmDu+s4iF0bu5C9yFhzuBtTGFkHuQCtVF1DukSvzFhzuvyrHFzvuL883GBDuHtR6F+nuxdVNGRnuOiQAGSvu9dqyGS3uTyXhGQLuqzC4GY/uR9rHGg/uvd4CGhHuACFHGhDu/CXXGuLtuioYGijuJN+VGgnuHNWEGvPt/iDjGvXtut5cG+3tD978G+ntriEWHBDufyUvG13uWSKQHCTuUCPIHArugySfHGXu7hxfHOvt2x3hGyjuEB53HN3tleFZHP/tbOQPHTTuYhp2HhDuwuF2HwHuduU+HhruK+Z2HwjupR7VHi3utR1nICvu+xxFIUzu0BlhIVbuTuNnIXzuOeVZIyPukOaGI/7tjxpzIyPupBk0JObttvfuTd3ttPryTRHuHwU1TjTuWgj+Tdvt5gZUT/PtVfvaTzrum/LEUFLuNQP5UL/tDwBAUbjt5QJSUantwgV0UbjtqQdjUeXtPQGzUaTtBwSwUcDtCftYUhHuzwEJUsvt/AMaUiPuIw/EUXnujP5oUuntUvePVobuBtE8Flfu/S4kFvjuvTG9FrbuGs1oFwLv4dMYGDTv9iwzGK/vg9s1GV7uytzNGMruwt5/GczuaiIDGZDubiRMGaDuCtUCGk7ufdApGrvuL9NvGmzu9i8aGjLvIy1kGoPuKuDOGzrucuA+G0buf9pqG1nu7OGvGz7urR9bGzzuHiA7HE/uCyUfHJ/unN6fHF/uhuKiG4XumuNYHGvuvR6wGzbu29uoHCXvCuEjHSTuPB/+HEDu5dz9HLLuLhuEHZXuTB/9HXnuNhoQH1Pu0R4IH4zuQxqUH4vuQ+JgIGXul+WMILHu0xteIk/uAeQGInjuqhndIiruRRrBImPucvnpTizuavq2Tk7u1wawTiLuGwWzTlfu6ARlT1zuOAMJUF/uEP5ZUE3uowAqUH/uog3+UCzv4vHwULzui/DbUU7vcgCaUkLufv7KUnXu/+9EU9XvIPD/U5Tv/w1nVQnvHc6rFtvu9M43FhfvDi2YFs3uWdPtFgzvZ82CGN3ue9uCGSLvhN/+GazuzyQQGvzu8jF5GfzuD8/RGf/utB+FGpLuqTDvGSTvvtP8Gd/u6tpIGyrvruDOGofuSC0hGhrv/x0+G7PuEx23G9juA+BEHZDueNtNHILvPxxkHALvKiAGHYXudyEuHdbu/90QHbTuoyISHdfurCPhHNXuQeT7HPDul+BSHrvuD+UIHrLuFuWUHunuDB7ZH07vXuVEIpjuqRqjIbvuuuMQIRXvTRvhIcnu8RuZIdfuef24TnLuSgEXT5TurfxXT4nuIwJ0T5ruU/65T5juWw4OUUPvNwhbUpjvH/B0UtvvdPiaUmDvZA/xVJvvBfKFVWXvQfliV5vvq9AeFh7vQ9J3FiPvyy4/FpHvkzFPFhLvDy3gFkPv18wWGVDvHdzbGFfv0yPXGFPvbCyZGTXvXjMVGXDv1sx7GZPvJNLgGBnwbtJdGdPvtR8aGhvvKNtWGmfvEtEmGnbvvdIvGgXvuuHgGg/vHC8fGozvHCVJGx7v+OKqGxzv39wCHcXvLN51HXjvY9+1HRDv/x/lHe7uZxsIHj3v7OADHzHvn+GoHxHv/x4RH3jvthsMH4LvPuIWIDjvRh2GIA/vchu9ICrvhOTpH0vvU+S4IDbvHPFHUXzvygrtUb3vqfJnUdrv0A9MUr7v/fulU3rwcPCxVJLvsPBLVTbw1wpvVlvvoAY4V1nvlP29V2rvSjEPFqDvzcw+FqLvdzMTFu3vKsy9FpnvaS0+F8LvnTO2FobvbyNjGPLwRODAGUjw6t2aGBXxICCLGTvweyRKGeXvKDLFGYLv4s8LGqjvAR7hGn3vNNvsG73vAiWAG7rvcCQ/HH/wRyP5HLPvBRwVHYLv5CC8HW/vBuQSHXHvFOBUHnjvvR9vHmTv9eNMHrrvFxyrIFLv/hxKIHjvCA9WUcbvjA+0UfnvDhCeU/nv5w+cVCfwkgO3V5LvxczwFRLwn84KFsrvH88RFjzwL9A3Fi3w0DARFj3wNTPKFXDwL9GEFhTwI9JoFwrwq8lUGLHwUzbXF7PwXTbbGNHwwtxLGDvxdSKFGP/wats6GW/wBdHIGSTw4i2nGdfvwuGyGrvvR+IRG//vgh1MGwLwBttdG/3vtOKZGxvwqxxpHO7vVeMqHRvwW+EdHwPwShyOH7zvjOK5H9jv1RzRH8jvjfFUUTTwaPCwUYHwnwVLU3zwvPlxU6zwAgOmU2jwbf/BUzrwRfXSVtzwh/qYV+Dvsy92Fo3wuTQ5Fl/whdDAFrnwNzbUFsHwjNEtGHHw0Nu3GILwLSS3GIDwLC/WGMLwvDR+GWXwwcvNGZbwxc3yGRnwziSIGY3wyi+XGaXwhTDlGXHwWDL3GUfw3B45Gm7wPB29Gyfwu+IVHGfw1yN1HGnxuSDiHUDwCOBLHi3wFR+rHlfw/OIqHxbwIB3mHjzwHx4SH0fw/g14UZbw4Q4gVunxq/yyVwDwLQdYVzbwXAOnVzLwjco9FrXwO83AFeXwpMnTFs3wnS9IFwTxJCRkGDLxzslPGfDwVNB5Gbvw7zTeGR3x7839GYPwsc/TGZLwAtvzGdvwFCUyG5LwwSTyGwHxGR4YHBfxUB2SHY/wMuInHrXwiOBpHojwoOGhHprw6h16Hqbw2/CMUenwZ/EyUuLy+O8sUlHxKBCXUu/wPvdDU6vx6e8UVWvxagvoVk7xIPuRV2vw9fhrV4zwbgB8V13wbwZnV6Tw7cvBFf3wGTO6FR3xjDLQFWnxqsnwFYTxVs99F7Dx5ts4GIbxtTP7GZLxhODwGTHxvdrIGljxfh6vGt7wSh5DGxDxRdvnG0LxduF8HF7xsiC7HfvwRd25HPbxVOD7HRzxNR8nHvrwIQ+rUW3xoA/QUVDxp+/MUu7xpPTxUpTynAqXUmjxKQhLU5XxchDZU8bxje/tU7/x+PwpVPDwtgEWVMLwC/ckV+/wdvxdV6jwnP78VsjwogExV6/wbQg7V/rwhgoaV6zxqgVQV+HwODbOFcvxwM4vFjTxWjE4Fl3xSDGfFrvxqDYxFlTxdc/1GIHxes9EGJ/xGN8OGbvxpTZ6GU3xdMnHGaXxB8v1GZLxP832GTDxk83PGaPxAOGpGnXx0NpkG6LxMSVgG2nxf9sGHEXymOAQG+zxpx4ZHV/xyd5zHVfxRx+kHWXxR+HcHSTxBRA2Upbxivn2U4HxmQbLU4XxsQUgVIHxg++3VFjyGf6jVCrxQAGgVCLxPBBSVTrygg/gVe7xzfAfVkDy+/LiVqTy+QHWVTrxrAO5Vh3xEQBFVhDxsvoAVyTxQv2IVhLxG/g1VyXxyPgQV1zxxgb3VmHxkcu5FfXxC8htFqjxCM69FjTyLTjXFpXxrMdWF4nx3zdaGFvxrMeZGJbxBtzvF2HyPTFqFwDyMjGcGPDxO9uBGJPxEyXMGKrx6MdSGcHxh9pmGeHxkCG+GNLx+zj3GAHyyCApGePxiDFZGdXxGCCvGdnxcSWSGdLx3zPUGVTybB9CGqbxrCVrGhLyqeDpHMDxVeCLHY7xSyB9HZrxgPp8VJHxKQSkVHPxcxC5VD/yhPv2VIPx0v11VUzxlgBTVTzxFQRuVYLxL/uUVYvxvvkiVrDx6fUHV4HxxwgJV6bxNsnMFRHyrMq4FfzxyczdFfTxOM0sFkPyNDk6FmrywTlUFzvyNSTDFwXzTM19GUHyiTh5GRzy/DbJGdnxMMv6GRbyK99TGVzyLCCPGm/yNyWnG3fyIyDMHB/yeyETHe/xNN88HezxARBeUunykgrpUiDyFAaZVNHxWQZJVePxEfDTVZnyTQdmVtjxsPd/VgbyNvbwVvfxvTXaFULzQTe2FR/zx8Y1FnHyJjMTFl3yozjhFaXyIzqcFpbyn8XYF4TyesXTFrHyY9p5GF3yDiXhF6LyoiVtGGzyQt0/GOzy5cXmGITyhsfLGX/y/jN/GeryFdphGlzyFt+hGbzyzyUPG5LyxtqZG2fyIt65GpLzmSBkG7ryECETHNTyC98BHNPyhiNYHJHyBN63HHHyd9/SHEHyTCG9HG7yKfAxUq7ybhD8UpDy0fbnU4fy3AdOVDzy9/jAVAvyAvRBV0zzBQrvVkXy4PQYV3Hy5ws9VzzzOMm0FfTyv8rkFQ7zZcfgFaPyGTRkFiPzrNrSF8jyKdzUFzHzHt6uGLDywNlLGZ7yQCZQGaLyjcV8GQPzdMv6GH/zBiGTGczyDiLdGD/zxMrPGQrzXDnFGebyIMkBGs3yazf9GTrz9zf5Ge7yydnMGuryItpWGzHz4CSxG83zr9vwG0PzY953HMTylyJ0HMTyew5WUk7zbO+XU2XzrPWMU+zy7gmRU7bykRD5U0Lz2wi6VKHyle9PVTPz+faIVZjyBve4VKryAAmXVZjy4Q9cVl30hPYTVqbyawlzVnby8/WtVpzypce3FTrz7spXFpPzcztXF/HyKNucFy3zWNkfGBbzMyMaGEXzbCbEFzjzqjbXF7z0vjuoGCXzUjQVGVrz8jsjGWTziDp6Gf/y5tjmGULzuyYGGv3ywSaoGkrzrdwdHEnzqQ9/UgH0IQt0U6DzpAloVALzPPX4VjbzJwqCVv3y9QoUV1/zWQs7V0Xzg8XoFXLzJDq3FeHzdsQ/FnHzVDsbFnLzkTYTF6D0Ssl9F7v06cItF7bzo8OIGGnzlsMcGZzzsddNGeLzJ8qAGc/zmcXRGXrzdMb6Gbbz1926GcHzxjbYGcbzLSYuG2fzYSI/G8PzxSVqG8bza93oG33zaiIuHC/zmu8PU/Xz3fMmU+jz8wsrU8/zSxDvUtDzZe/RVFD04/U/VETzNQqmVJrz/vVeVUbz3QmiVR7zrO/wVbn0uPV9ViHzxfQ/V6fzE8exFQb0BcKgFkP0ND3PFtvzZNh5F93z89g6F/rzGdpaF6bzDSZSF73zBj3tF63z9siBGOH0yCf0F7jzMTffGOj0eNxHGDn0WyMzGNvziygGGQD0yNzyGFz0QjyEGdTzYzZ8GR30XTvXGeLzuMf8Gd/zgCLSGf7zw9dHGjz0Pij3GQL01djbGg30WdkcGyf0Ud1cG97z/iKkG9bzLiSaGyb0MPE9U+32A/XqU2z0SfX0U97zjQroU6TzihA5VQT1VQo4Vfnz8u+RVrj1ZQr8VQX0zPDzVkT1oArTVrLzcPWBVgT0eQ0bVxj0RsW2FTf0gMjXFSH0UTjFFVb0ODj2Fdv0iDZeFlX0mD03Fl/08tpwF1L0AyghF1H0qdvQF3f0CCVxFz/0AMHpGMf0X8ODGQf0PSP1GF70rcjPGRz07zsFGiD1MiiKGoj0HdpYGzX0IduOGyT0y9tWG3H08u/fUsz0dPSKU4X0hPWiVBH0nvXPVfbzURDwVdD0HMPlFYH0oD3dFej0icE0Frz0rMg7Fpz0mci5Fvn0rdkbF1j0BCfwFpz0Btd1F230ytXzF/v0TD+PGMf0XsAbGM70UST6F6b0HCkjGFf0nMPaGYv0rMYDGrD0aDjHGfb0ECUdGoP11ifIGsz0JCQpG6D05Cb8GiT1TvAlU1T2rfBKUxj3Lw9JU+z2gRAMVKr1sgpdVKj0RvX+Vu70IA85VxT2tQoIV+r0WcfQFdv0jjqnFdf1ADhcFkT1ZjfNFg31KNfzFrr0WtjaFqz0O8AeF+L0OSleF5309j8sF/r0EUDfF/70S8hYGf30BT8NGe30HMJ2Gcb0rD5kGSv1yNWbGTj1JjhkGU31nTzeGcv0W8QCGuT0ZMfMGRn1otlnGWP2Yjn1GU/1LzsDGiH3Iyn+Gan0xduvGt/0/dkjG/H0tCUOGyD1Pw5aU672j/PMUyP3de9oVFL2XvXIVGD1e/VuVYD1LfDnVkn2eAoHVnn28vR0V0H1CfQlWEr3aAsBWOX2pMK9FTT1p8WoFVn1Pca2Fbj1UD2rFb71asc3Frj1FUBTFlP1SdePFmr1lyihFjz149jVFkP1YCYXF2T1QSrxFmX1viqGF1n1MysxGIT1StX8GE31JdstGEb1FiUwGHj1pyv+GNn1Lj6cGWz10sUKGqL1N9ZAGqD1VtjaGgf1DSW5GkL1iNreGkr1SwyYU7/1lgsVVNn2CwtLVBX2oArtVCr2AgvbVyH3rcDsFYD1kDnZFYz2pL5tFsP119WUFrj1ICiRFiH28imdFqb1dEO9Fnj2Kci/F4X129QnF6H169gMFyn2rjdCGGb1DL65GOn1+MfbGJv1YUHrGMn1yMBoGW31t9mvGF3248LWGYb1SCr6GYv1ctpeGq719iVvGSL2AhB6U672VxCtUwz2cu93VVf2jwqoVeD4fgraVkT3bvUQV2j3kPGLV7P2cQ6EV3z2fvQ5WOT3asGuFRz2scbjFSH2cEC9FYj2vDg9Fg72t8fTFu71mbw8F1z2ATg9F7P1Pdi3Fi72uNl+F/D1ICdpF5721yYbFwf2IrxCGJf2H0WZGCL3SCcnGPf2Ir4hGSL2ODi6GOn1J8d6GSv2MsGgGfT1KSxwGVj2HdTJGXz27ilNGvv16NeyGs71A9mkGv31dSeqGvn1ou+nUxH29fSFVGH3hBBjVYL2WxAkVm/2ngz7V9L24QsVWPX2/b7mFTr2yUHlFZL2l0IzFnT2o9ZiFpD2IipWFmL2wNOLFoL2/StzFoT2aCz4FlX2uDjYFqX2GtNpF2n2tNIuGJL2D9ncF6n2yNLyGKn2s75xGVX2X9NrGZb2wkCCGUL2dyvjGVD2tjneGZz2uD28GYD23NVMGj/2HSdSGlz2bSlsGk/2dPQrVHT3yO97Vub2gfWAVg/4BxC1Vpj2lg8kV/b2EfPyVwD3+LwuFqr24rueFtn2PtVHFmb2WClqFtP2Rys1Frz2UcfYF9X2UsfZGJf2GTlmGdT2q0IwGYX2ysGzGZv2dsbMGbr2HD+xGeb2NsXiGe35G9kDGn32ldZeGrL289d8Gm72cykyGkf3SRAiVEX3Q/X9VK/35vBuV0L3xr61Ffz2Ub6mFRP4EMfUFkL3ftHCFnn3zyi/Fjj3tC1zFkv3ytcjFzL35DhgGDv3GbsAGU73qy6VGFH3Er6hGTn3xiecGRT3ZizjGRb3v9fvGST3KPDSUwv4gQ++U1v4/e9FVHr4f7zlFUv3HcbpFSn4BUSoFaz4j8Y0Ftj3s9I/Fm/30tQWFlD3wiolFkv3ljkWFuT3etZ+Fm33iy5aFzz309BtF6z3nkUTGZz3YrxnGUD3TC5IGWH3g0NpGSz3VEKjGWz3wdQqGjX3XNPeGUT3hTrqGVX53dYyGiv3uSsLGun3RhB4VRj4RPWfV+P38fQHWBL4bjq5FQz4b0enFaL6MbpjFqT30ETZFdn3vEVoFor3/Cj4FpP3eLgZFxH4areGF2f4FDnTFrb3pNA+GMT378baGKb3idDxGPP3yCn8GFb4gMZ6Gfv3Wr2xGXP4OMTCGQb6F8bAGUP4MNHEGVb46tVuGVn42DnBGfD3msXqGX34wSnOGen38g3/Uxr66w++Vhz567rgFfX3wry0Fej3stMMFub3mSwUFpj4Ey0RFuP3qNA1Fj34iypPFur3wdWIFh74CC+YFsT39il9F3b4RkwWF+r59cbZF1P4C9YyF2r47Ck+GH34lzBfGGL4ibigGCH4YzlaGVH4lrpyGQ/4B9B4GYj4p0VqGQn4Wy3cGaz3gC/HGaj4fy90GTL4b9P7Gdv3+dQSGuP369XdGQP4My35GUL4DwvtVFv6ePBUVwn5twr0V+b6mQ79V0L6YMWsFQ/5grhAFmz4V9HfFYz4V9L2FUv4XdQ9FoL4HS/xFYH43UczFpD45sbTFkf4VSrFFmf4VDA8FrX4n0iaFpn4ojARF3f4GznbFl34CDlfGEH4XtX8F+3438bZGFv4ZkyTGAr64dXzGI34k0npGA/5HbgeGZT4pzBJGbn4uSpkGar4oLulGWL4kcWyGWf/akWaGX/4V9PyGZL4wSvEGa/4oguOVHH6rw/2VIv6FPC9VRD6CfBkVn75dLq8FZT4ibjtFdH4INMGFpn4AixPFtf4gi7KFfL4v7a4Fsn4xUzSFxP68UcwGaH4atTOGZr4FdL2GaD4qC3uGS35+fECVG76zQ7fU4j5xAo8VQj6Z/W9VdH6ag9wV2P5rA04WAb6h/N7WBj6fAuHWBb7fUfMFRL5pMYxFvn428/kFRb5C8fcFgL5Cc6cFkT5IiyhFlX5yzGbFjT5Qjk7FiT5DNSUFjz55TjaFh353ThcGPn4trVBGBn5P8dLGD/5w7W8GDj567dtGQ/5qMaFGSn5Bc4VGUX5PrmkGU75kr6yGfX+xNN5GWD5gDm+GbH5R0evGQn6RNDuGV753fD5U9P52PNRVFP6HQ04VN36eA9nVDj6zPTQVPv6jgqNVz37fPEOWHP6CgySWOr6fLi3FYD5r8bxFdf5SNHAFWz5/NIbFlH5njC/Fdz5RzHuFZz5Ejq0FRD6aDnoFcP53zqnFZH6srVCFnn5vs09Fqj5Ni7gFcn54izdFv753cvcFjv60MtVGCj6GTRZFyP6oSvhGFn5EjTcGDn6Qcf8GIP5zTjuGFj5yNPbGL35US11Gfb58jhpGbH5U0lsGYT5dc7GGbn51EihGfz5MtH3GYb5BTLyGZn6WvD5VNr6evAzV+X6FgtaWDD7IbbtFbf5X8++FeH5OMdiFq/5Wc3tFUf6ry06Fg36yErqFRr6GkxuFhL6P7O2FjP6GDQ1Fp36rsdWF7z589IpFzb6OjhAF9H5lbMkGV/6UraEGcz5gjJ6GdL5VsbkGRn6utHIGQP6djLEGTP68zuzGYX7uTnpGWn6jA9zVrr7dQ9HV736d8a3FaD6/s+6FUf6YdHpFTb6cjG7FRb77Um3FWn6XDhhFg76S9JnFkP6I7PWFxr6Wi1oF2n60iw6GCT6FMjuGB/63DdUGAX6Rzj7GOr5Y0wbGVn6JsehGQX60st8GaH6o7uwGWH7Yi69GSX6x83uGZn66s/6GTX6KzL3GXf7xA4uVDr7OPUCWFL7YLW+FYr6FbepFbb6LsimFWn9+y/nFfv6DUKmFbX897PfFa/6crM6Fmz62sczFmL6fzPXFeH6SMjQFjb6qTSeFpL6HMlYF2r6IdKBGK/6u7KTGHj6uC3oGIH6TcsUGZL6VbR4GYn6ytFxGXT6NkxmGab6DbevGcX6V8zOGdT6PTqyGTH/aDDLGTX7L/U+VVD74vRcWHz76LuoFUb7W82+Fen6dM63Fez6us/kFR/7bjjhFbT6JcjSFSX7fMszFsH6cjcpFrr67EwRFs36JslRFsH6yzbWFob6nU3lFrv6DzVaF3f6RrLsFsv6JspZF43658pYGHf6oMrUFp76uzb+F2/60DVZGI36xE1IGNf6K8ncGIb6VjXeGJ76qzbcGIv6YE36GNX6UNBSGW77njdLGXL6lch8GbX6ejR/GcH6KbWhGdH6GsjdGRj7mdDJGbH6rzfKGQj74kWsGTn7PEyZGTn7dM77Gez6xfB5VFj7OfE4VIn7afWKV5T77g7NV2H7aPSLWJP7EMitFQL8FzSzFRT8JjmvFSn790y/FbD7nLIpFgv7OzBeFrX7N8pLFu36wTVKFu36nzXbFqP6etDcFpX7+y8RF9j72rHfF0L75bGgGHH7V8rXGKP6hbIEGfD6NcpoGe366y8YGaf7ejB2Gbn7NjZtGfT61kCyGYb9Vjn5GWz7iDm9GbP+JfHEV7v8A/I/WNn7VA1iWIH7ArixFaL7Y76pFWn+4MrrFVL7qzbsFUn7s7LSFb37psnlFWD70M86FpD7BTXWFW77mk0AFqH7Ik6zFpr7Sk52F5/7etBXGK37LE6OGJb7/C9WGOr7tbJ0GYL7RU1zGYX7nbOtGcb75LenGar7csnJGVT7GMveGWn7oDTiGWf7/TXPGWX7kkioGd/7i8z7Gen7xs7OGZr71TcCGs37W/IoVDf8+vNyVJD7aw+1VXL8g7OrFf77nrrVFSv85bu9FU38Ocu9Fc37/cy4Fdv75s3nFRn8vzeuFdr70ke9FdX7GUW1FbH760m9FcH9m0yoFaX857EwFiz8iLHXFiz817EbGTb8HU4aGS38GLqXGb/7XkeGGRT8m0ywGaX8/cf8GQr+KckMGq78Hg4vVOT87g53VG78f/U8VgAAhArZVZr+eQq4Vqf/0w4zVw//dfULV5f/lPN/WKD9CjP1FbL8Qs5mFoH8SU5HFqr8is4RF5z8F85PGZb8dESNGWv87kKkGQD9BkZ5GSD8P0uvGXT+eU2bGf38TM3XGV38rDLAGXj8QQxgVK79hgueVKr9wQpAVSn+6Q79VFr+PraxFf/8f7feFb/857jxFT78q8uzFYz8UkO3Fb38vUTjFX380Eb2FTv8ZkjjFbL88UqrFar+wTJbFgb9UbHcF7H8jc5VGKn8q05FGNz8YrGjGPD8HjKSGPj8azJNGdz8PbKAGdj8FE5sGXH92bKkGaz8BbalGXn9WbeMGaT8O7lCGW/8Ybt0GZL80kiDGer8BDUEGoz85fE/VFb+yvDZVoz9mQp6V37/JQ4UWDH+Gbz6FTv93MvlFUD9XDW+FWH94rHnFcv9ELlaFq78Grs0Fub87UZEFpj8eEUyFrT85E67Fgv+KTJUFwj9BU91Fx3+2E68GBP+0LccGRH9EbsWGez8bkUmGbb85kb+GK78EkglGQj9G0KmGfP+dsv4Gdr8zzcCGsX9G/RWVKv+1vTBVAH+IfH2VJ3+pQ6qV2P+/AoNWIP/+vQKWJL/h7KwFZX+ZbWvFYL+N8q2FWP9ujinFe/927eLFl/9B8w2Fp/9jERgFkX9b0g2Fk/9g04WFlD+m7jWFg39Wbq8Fvf8LUXfFi39aEbOFt/8j0fHFhj9nLlzF/r8qMxgF8P9WkblF/r827qOGCv9jbmLGN/8ZUWgGAH9U0fyFyT9mkepGBH9pbhkGBX9PkQeGU79r7FtGan+p0N5GS79ZbWpGYL+qL2jGSz+dsa6GeD+ScvGGZf9jTXIGQj+QzfxGV/+bPGIVJj+dg0rVG3+IfHOVZv/SvWnVzz/6vENWHz+awtSWB3/Ggx1WIb+LL3RFVj+o8KmFS4ADsi1FXz+WkPoFb/9Hk7LFV3/O7dKFtH9SLE3Fu7+fbvaFpX9EMyfFt798bd5F4r96bqnF1P9BkUhGE/9OUhYGKz95bd+GHr9ccziGMT9ajTeGDr+8ctzGbD92UhBGav9kbxlGb39qMn2GdD9wvIrVPn9gw6AVM/+CQvSVML+QfUyVdT+g/E/VrEBkPRKWFz/0bHSFZv/r7OmFSgBZbbnFUv+cjbtFXj+Oji6FcD+P0KyFZ7+fEnsFSf+LLxlFgD+5UNpFv/9Z0jUFs39YDS2Fif+TURlF+j9AbHDFtn+47DzF8X+HzSLFyz+ybtYGOj9EE9DGLT+JESbGNf9KLz0GPn9kLZPGYP+uTR4GQf+RLOyGTMBbvWwVf7+afE6V/7/ycnlFUj+RTU3Fkn+Q7cXF1P+Jbz1Fmb+QrdjGFb+s0jmF2P+O7ElGZn/XUNJGUj+pk4uGcz+70luGSH/k0qgGTT/EQ44VLr+x/IuWLD/XQ0rWH//GPReWGL/gLY2Fiv/qLw7Fgf/KckzFgv/YUMtFuX+c0k6Fvr+J0m6Fvv+esnaFkT/60NNF4j+LrxOF7j+QbyAGMH+0kOCGIX+z8iyGKP/Tkn+GOv+pLwgGeH+Cr1pGR7/YMjGGff+4ch4GTH/10KAGUH/mQ7WVSkBxfG3V8z/C7bsFef/ysW0FcP/Y8fpFaX//EGoFf0C1kLTFSb/izdeFpP/47bvFlT/xkPYFiH/z0MlGAn/bjc9GNP//bC4GMX/4bZ0GD//7McZGev/HDeCGSf/7LGNGY8AEcGwGYcB3vL1U6r/w/RzVKj/mwtGVJj//jjwFeX//Dq3FTwAHUrcFZn/N0umFX4DFU2qFdgBYzc0F8v/FknqF1P/OcncF4H/v0ObGIn/YUMlGUv/BDj2GPL/Ik6IGSsABDmZGYb/IU2uGZMBYgz8UxMA9/EWVJwAnw7EVo0AFgxNWNP/Z7W0FbQAw7zmFXAAqk4wFpYAALGzFjkANrzUFpf/uUNiFvf/DE/QFv7/2rDnFywAK7xdGIv/GE8EGJwAy04EGZkAZ7YrGQ8Aw7abGAQA57WBGXwAnUkfGQcAa7WoGUIBEsd8GdT/9w0PVLoAXQ7gVPYBqgqdVLQBdgqDVVkDOL2uFUQBOEPaFVoAxUkBFmwAO0nYFicAIkQUF1cAKEQcGF4AMUllGCEA6rZpFwAA+saQGKkASbwCGSAAs7xsGVoAETloGfv/NL2hGdsA9z6sGd4BDw2tU0sBovHoVBoC+w2XV+YAFUO0FWQBjbEYFjwBsrZtFl0AGrw0FsUAK8dhFlwA2jk/FscAvLuyFtMAKscXF6MAScfdF50AkjnbFxEBtbvsF4wAxEM4GbAAG0qUGRABxcOgGdcACzyJGTABXEObGW8BgPKqU7cBHPScU+4BjQ2uU+cBUvW6VEUBSfX+VjYCsgoFVyICcLLKFUECrrOpFREDl8O6FfoA0sTpFfgAGEq2Fc4B603bFcoBXjnhFuIAUkk1FvAAAUnSFr0AJbdwFjQBHrdLF7YA8kjZF6sAIbeAGOUAjzmbGO0ANET2GPoAJE5sGWYBEL2xGUACQMRtGUQBmkqwGVMCiwuNU3AC+/QHVAwCLA5MVPoBhgrKVLkCags/V4gDvba1FXoCZLbiFTMBKcG0FRMCyjzuFdUBP8U+FjYBXkRkFhwB5MS/FrEB1k7mFowBILs8F1EBx0iDGAsBabt+GB0By7Y7GScBxbsiGTMB0sQfGWYBvDoiGTIBDUkiGUgB6LuNGQkCPUSvGSsEj/S0UyACy/FNVN0B/QrLU8UCBA7MVsEC3z2+Fc0BtkSnFR4EREnfFb4BgET5FfABdzucFtMBf0j3FjkBrrf3Fl8BNEUTF6UBYbEVF08CWbHgF1UC8EQZGGEBU7GgGMwB+0SoGJ8Bpk6iGPEB2bEdGZACJ7OtGasCZEl6GaABb/N0UwcC/PHtVooCofIxVzgDU/NFV7EDEfRfV3wD/wxMV0YDm7vMFUwCY8LtFTgCZbfuFRcC6bpXFtwBOMM5FjUCLz03FmoCBkVmFscBr7FcFmICDkhdFtABq0cbF7EBiLx8F/8F1kcBGJcBGLiDGKYBfrgbF78BlbpCGLwB8brwGMoB0UeiGLsBjLdJGekB18K9GKYC0kQeGdAByDwkGTUCYgwvU/ECjvQoV9oD9wtTV6EDW72rFYMDzk07FmEDYLgyFh4CLbnvFugBN07MFjYDNbr2Ft4BqT0bFxMDTUa9FgYCekalF+IBxLgWGMkBmEUgGMUBlk7fF4ECpbmHGP4B/MBBGLoDU0aIGP4B3TyXGJcCyEckGQ8CdbJqGQQDjbp5GboCCEWIGbYCvbetGYEDP8GVGUkC1UiRGVcCWvVQVO0CgfV9VM4Fc/X4Va0DOA7iVSoDnw0mV9kCc0XEFSYD8EfkFXICHEmuFdsC/rkcFmoC8UUUFnAC9EY4FkECy8GdFi0DBrkeGUECObohGUIC/UUVGUsC/E0dGe4C9sByGeECLMIiGbcCgD94GRADHkeMGdoCF018GZ8DQvKTU1EDsw2HU3IDiAr0Ve0DCAsWV1YDdLiuFVQDTrnnFbkCp766FWsD+kC+FVwDhz6bFloD8bGrGFgDP7iOGcACPj8kGXADa76mGWEDmkWtGQIE7/LmUggE+wzaUiYEF/LrUxIEFvIFVkoE7/TmVu4DWLuqFWoDNMDeFS4DTUDsFZMDlsA3FoQD0E2kGNwDWLuuGWoD2UGYGdIDoEqwGYoEQEyiGdAD6rPQFbMEIEy7FRoEt0zlFTMEx7IhFhYE5j82FsUDSrLwFicExU2xFy0E7T+7GA4Evr8kGewD9fTJUiUF4g3hVYIEzL3pFXwELUS/FfcEj7J0GIgEQU0bGTEE0b1wGXUEA7SFGc8EpvM3UoUFTPVQUwkFpwo9Uz8FtQpCVoEEEk21FtoE+r69GJUEErMlGZUEDkIkGdgEg7yfGXsEa/RnUj0FZgy1UZ8GmA1KU6EFePWSU88FmPJ3VssETfUOVsgEYg10VscEILimFcEFV7u2FQYF/kPsFWkFJr45Fr0EZ0I0FgMFELOgFvYESL6dFu4EsUGbFu8EC0TBFi0GG0NxGewEILiyGcEF1bqjGUwF3w1vVAsF3kmuFXYFsUvmFTcFvbM8FkwF7ks3FpAFR7zBFgEGG7PVF0AFTrw8GBMGp0M/GBAG30xDGC4FSL0lGScFAEwnGXsFvkeuGR4GU0uHGVUFkAstUqwFRA2zUlsFeQrtU4wFYfJaVIAGcgqCVIAGmvKeVGkHCwsXVtMFewzCVS4Hzra5FTIGo7POFp0FEkyoF/8Fz0MBGd0F/UusGOEFzrafGTMGn0WIGQMG5AqDUtEF8vJmUs8FjfLuUgYGgw2kVdkF9vSTVQoHS/PQVeoGC/QwVmgG9gvZVSAHT7beFXsGzbrhFQAG3LsyFuEF8UR3F8AG7LPiGKkF1Lv2GBEG47psGQ8G00mfGc8FS/WtUvsFYPU0VY0GsgpIVdgGp/K/VSMGZgtkVfwH6ri9FZEGkke2FYAGTUnXFaAGpLUxFpQG20U0FsIGkkvbFjcGhrQbGFYGh7ZmGcUGlLieGZgGD/X6UXsG2wz8UYYGNQ1ZUq0Gl/ICUxsHfA3HU0YHCQ20VbQGOEr/GNAGbkmAGZEGvQrQUdAGWgocU2QGo7URFwoH10YtGLMH1EbBGIQHOEYkGfIGfbb8GDwHUvN1UaIHmvRwURAHNQttURYHlwvMUC4IFgwPUdcHrvV6UrEGVQoyUskGofXeU5kGOg1HVDQIrPRVVRAIE7jlFScHn0fvFSsHy7kzFhIH90g9FlgHfbavFmUHcLrYFh0Hg0m1FmIH47UhGDYHZrpgGDAHm0n5F38HzbkYGRwHn0dxGRwHgrhqGTIHVfVtUUEHA/O/USsI/AnNUggH+vXsUgIHkvWxVFUHAPPmVBIIUbdMFoEH1kbRFqIH80ggGVAH+vP3UAIIhPbaUWgHTPY1UjgH4QmAU2oH8PU0VJkHTgqYVIkH/gzmVBEILfQpVZ0IjLhGFpIHnkddFqAHKLn+FsUHo0jeFsYHPrdDF88HT7cuGNEHD7mDGMAHp0iUGLoHRrgUGZcHsEcDGZ8H4PZYUc4HGgnWUZYHwgkqUc0HrQwrUXEI5giDUrQH2/YZU8EH9gygUegI9ApOVcEHUrgHF+4HgUc1F+YH2UccGO0HALiMGN0HmParUHoIfPf1UEQIEfioUQoIhwdxUTIIc/iDUkUIy/L7UrwIaAj+Uh8IMQq2VBMIbvUAVRII0fQRUFYJfwmZUJIIoPk0UZAIw/o0Uu8ITgb5UY0IsPedU4oIzQgGVKEIafZeVGoIeAlqVJoIgwrRVEAJYwukVLoJ+vM2UHYJtAbgUKwIBAdZUCgJ+gscUKEJPvuEUeEI7gWfUu4I6Qy9UTIK2gzFUoQK0PXOVNAI9Am3VNwIy/NUVOcJcwxoVIUJfPOsUFgJvvmjUOsICgQgUQkJVAPQUTgJJvNCUc8JJPpWU20JNPdaVBUJS/XTVFIJaAoIT+4Kf/o2UGgJuvzNUDUJ2wKfUF8JAAMVUMEJfQAbUWMJhP5RUVcJff3MUVQJ2/voUpwJLQONUp0JhwVQU40JG/NwU/AJIvq4U9sJrQf/U0IJ2Ah2VHkJ0Ay/U88JnPdlVN0JDfViVEQKngtbT7UKbf9zUI8Jcww7UGUKPQDXUYgJVv6zUuoJxQCbUu0Jvgb/U9YJpPOeU8EKKPkNVOUJAgzTU9IKwvQlT+AKQwtUTjUM/f6pT0QK7vkFUKIJA/RjTxwLT/NtUYUL/QNlUx4KcAc5VEEKDwljVEgKpvZvVDMKyvYWTk0MMwjdTkwLlwMWTwYL8ws7T1wLtf1mU4cKRgEgU1cK5PrZU38KoQTGU4cKewwdUzAL0PSBU6sLFPrZUz8LtPN/T9MLNQwkT2YMgvMlUBkMCwFkU7sKkfrkUwELNQYDVLUKE/xNTigMZAEjTnMMhPOHUYwMp/NcUkIMov2gUxcL5QCSUz4LfQO5UxQL2fijU7ELbAXdUzALagfFU4ILRAtdU98LeAxRUJ4MU/TUUnEMlv6TU40LkPQOTsoM4wTLTeYMBAxqUrIM/gOTU9wLLPU6TawNZApgTVsNfv0CTqoMcAxyUcYMVQlpUoMNcvhCUr0NHP0iU6QMEQBgUyIMfwMLU8cMLvQPTmoNIfjRTBUOkvqOTTMNlQu9TYgNEAx1Tk4ONfSmUdgNAALRTVENkwVYTZoNYwinTEkO7woHTQYO/v7gTVIN1vP6TjUOxPO2UPcNHQwqUd8NGwSzUZ8OdfaiS6YPggmRS7oPtPSoTO8OavyVTbUNv/pQTb0NFwynT+gOF/yuUaUOmP7uTdYNzARdTe8NLwECTgIOiAvjTPcOMfRfTXAPoQsZUbkOmvVLUQQPtfV2S+0P9fipTJsORPtaTTcOSgU2TZcOfAOuTTcOcfTGTFoPYP0ETm8Opf9MTlMOrvQhUesOpgoJUVkPCgYtUVgPkAbATN4O3gdVTPEOFAv0S7wPTft4Tb8OwwIYTpUO1gGwTuUOWPR/UFIPXvr7UIoP9fcYTFQPOfdzSwcQKQogS0kQwfnqTBcP7QS0TUAPswviTBYQx/8VT/sO9/y1TjwPLfRrT/UPWwAwURsPsPhoTHAPZQdaTHoP+wfxS8EPwAbsTNcPbPp3TXAPLPQfTn4Q7QOvTpgP5v11T3YPTwJwT34P5//HT1oPzgt3TwUQNv3XUH0P5gPKUKYPNvX/Ss0QuwhaSycQwgreSvMQxvibTBoQcAsZTEwQ4fvQTrwPBv0iUMcPHAIhUJ0PNv99UHIPmAGlUHUPSAsXUDEQ1fUNTwASZwjZT/gQq/pyUBoQ4veNS2wQZvgtTJQQlQc1TFQQj/mlTVUQGwbzTUoQugulTeYQoQQpTycQlPt4TycQBwTDTxEQigRKUBAQGPVET20RZ/sVUCsQGwZnUDwQEvWFSrERNwhBS6UQ1weSS+kQkvS3Sx8RNQcJTbkQFvq6TpsQZgW6T34QifQ1TsoRN/j2T9AQ2QnfTkAS3AhRSWMSfQeiTDURsPhjTTIRBfn9TRcR/QUYT8QQ7flsT8YQNAswT0ERcwt8TpQR4/SJTgsSq/iZTxAR/AatT/IQmwpmTpYSmfYnSZAS7vUJSeESmPeESUQSUwrKSQwSKwvqSpwRHfgzS1wRcAuoSyASZvTUTMcRGwdTTk4R2vjgTlcRcAf3TnoR6vcMSvoRKggbStoRQAi7SSAS3wdwSuQRnwcUTL8Rd/gSTakRQwj7TtkREPV6SYgTqAfnSv0RWvjqS78RjPTXSxYSqweHTRcSWgt6TAwTPPhkTvAR9wdBTjsSrveLTj8SPPcPT/ERHQkSThwTagkHSbgSRQqzSGgTtvhlSogSZvj6ShwShQewS2sSSvhCTUoSBgtWTUMTXfcBSbsSxQfKSAITivX3SEkTCfmnScQSBAftSbUSxQr/SMkTRQcsS8gSa/hZTPAStvT/TAoTBPhRTf4ScPkbSQwTjAYhSQoT4/QhSjQUvPiASw8TlQdmTEgT0wcITSQTePV8TZgT8fauTZUTXAiQTV8T6vi+SB4TvQV5SU8TtfkWSi4TnwaVSjwTFQvWSSIUYvkwS68TtgZcS8cTivdZTbcT1gmDTPgU5PZORn8VcfrtR94Tlvp8SIYTDvsCSYkTJAVcSKETjPuHSdgT5gSjSbUTMwsnS0QU0/TsSyYUuQeeTO0TYfZeRpYVYfiRQigZtPtlR1wUUwXBRwQUJwlIRoYVQf1+SBEUT/wmSPMTQQODSPUTKwMCSQ4UdPt/SpAULwV+SjMU5vj7SxEUFQf0SwsUSPiSTCkUW/VYTLIUCgi6TF4UigqVTJAU2v3MR0EUNv9XSD4UfAKoR0gUFQInSCsUpAGySEMUe/VkR34VZf36SDMU3QKUSYIUAAvzS4IU1veUTL8UuPahTOsU2/WGTN8Uqwh+TAgVyv77RswUnwCnR1oUtgMXR6cU6PXDRocVKwoKR0cVEP8HSYEUQwFkSbcUBP3WSasUr/o7S/QUYfnLS5gU6QTgSscUgQa9S7YUCgJBRnoVkgPRQukYyAohSF0VRvXgR/sVI//ASSAV9AJAShoVJPWjSpsV3wohStEVL/nmSxgVSQfwS2oViAbGSyoVmgp6S3YVfgksRdAWcwr+RvIVGPUwSeAV4AoJSQQWdgA5SsEV8vycSo8V6gPWSn8VIPsuS2wV5Pi7S7YViwDvQ8wXkv5WSswV9QFwSswVAQU3S9IV7Pl+S8UVQArDSmwWrgiWSwMWkQduQkkZpwqdR5sWuAPjShsWmPXjSf8Wn/zLSiAWtAU9SygWIPfGS9MV6QnORJ4X4P52SoIWcwF7SoMWAPzQSoQWZfb0SYIXXwXsSpoWY/bERF4XfvV+RvAW9vUJRaoXX/WkSDUXkwprSHMXVwoQSaMXpAlxSfMXqvslSnYXffuZSvAW+AifSOwYTQpdRdcXigp5RtsX7vWfSYcXl/8rSk8XegJWSiQXBwpMSdUXu/VRRSUYcfUrRwsYPPdzQl8ZGwq/RDUYeQr0RpwYLgKPSQwYFfyOQiwZ2PXfR+wYnAclRXUcu/9HQ5AYuAhTQnwZdPa6QpkZ2fUbRFgZqvUaRgQZKgoRR3UZXgliRwAayPahR9IZLPhoRTMc+Px6Ql4ZTAlHQtwZmAliQiEaQgpbRcwZ3fXBRqEZA//5QhMZCwHkQkYZ2QJqQpkZGArFQ7MZTPZZR8gZK/vVQckZIATyQc4ZTgWIQQUaZf/jQpsZKfboQgcayPXERFAa3gnnRgIa8PvEQQga6vweQhAaL/6kQu4ZqAGwQuYZoQD8QhMa3wnCQpUalvdKQBUbLfkRQCwb0fYWQcYaZvpgQAAbQgP9QToaav7XQl0a+/8lQ0gaA/ZOQ/0a9vVxReMaIAesP2YbfQgjQCobPvvkQMUagvzKQX8a7wgVQGob+ANHQeUaUfa4QeUaBQK7QqMa9AIjQr4a9Ql4Q4obAQoKRTIbzQR5QCEbMfxuQRYbewmpQH8bKf1lQj8bHvbPQd4buwFyQ2Ub+P6qQzkbTgDLQykbc/ZVRbobOvcIRW8csggORW4chv0nRnIbGwFXRj8bAQaHPlocHfvgP7AblPt8QK8bUQSQQKUbGwM6QlgbyAknQQ4cIf1TQ0ccK/bCQzschwk1RdgbpgeoPkAcsvZ6P5Ic7wNPQQAcVfzvQQocpf4eRMcbngEvROsb+v+HRLYbrQm6Q48cF/7XRbAbEAGHRc8bD/iKPl4cLvp+PmIcMgWePnMcgwjLPlMcdve7PmEcd/YJQLwc9vsZQSwcAgMNQzgc0wkCQvoc2f0fRDIcl/8qRdwb0ADiROQbk/44RfsbggIURUAcWAQFRYocIPuKPrEcHQkGP50c9fZbPgcdmAQOP5EcjPvbPggdggmuPxcdz/txQK8cQPZ5Qigddv29RGQcmAJ1RHIcx/uyRM4cWwS0Pj0dIASAQAwdAAR+QdccF/w9QvkctwOgQuEcaQNiQ88cuPzdQ9ccj/ZsQzgdVAnlQ/Ic4QNYROscAwj8OyweLAfOOyoeaPe7POwd3gRJPYgdYfYHQbYd0/tBQYMdH/wGQzIdCwSWQ0Ad0/sYRCkd9QiQQjoex/gnRFYdPvo4REkdRfgRPAseGPu6POcdIfqeO0seGAbsOxYezwj2POQdtvYgPq4dcQkfPiYeJQQrPV4fkwl+QN8dOQR3QQQeEARCQmAdTQTTQqAdbAlpQukdq/sFQ5kdPAiiQnMeHfeBQlAeLwWRO3seevfGO4cehfaVPgQevfv3O4Qf0ft4PSkfo/uhQSkezATqQvgdOvuEQigenQV1Q84dwfrnQiceAvd6PKsekvs4O3EfaATnO/4eJARVPKAgZAkLQZAeqvZ9QXMe8/dEQXwfrARDOwAffAhqO78eAwlXPNgeNwT3O4kffvb0PukecQkGP2gfp/gzOcMfmgU4NpIhx/p0OcAfQPuJOmcfxPbwPD4fNQnWPH0fm/auP2UfzfvpO0MhovtkPmYgUARLP7ofpQR6QIEfMfspQN4fGAXhQI0fzvdhOjofrge8OB0gUPeKOn4f/wjpP+cfIvdPQMwfmAgbQBIgh/jqQMQfUPrqQLUfugX4QLEfnwfgQMgf1wRcOfsfPAhEOQQgpwgoOrofBQmQOhogMAlxPWAgNATdPOkgJAkgPycg3ffnODcgMvpkNm8h+va+Ov0fTwQGOlMgzPbhPTcgqgRzPuIgKggiP9YgzPaKO8UgD/d1PqEgIgjVN+UgaARzOBAhoQiWOA8hTvcLOdYgkvvIN34hJgk8O2YhPQW7Pbwhi/dePiohxPqBPd8h2gbENcghtgT6NoEhsPdoN0ohI/s8N0Mh0wgKOW4hGveVOY0h1/tnOJciIwRWOFgi7/b7O7IhZATDOzIi7AiKPSMhPfu5PBAiXfgsPTYilQgfPjYhAvpqPRQiofitNeghEvg1NskhdAedMyMjCQU6NrMhyfvwNxQi3QiBOXEiRfdjPCIiHgZpPRgidwcMPUwi3gfJNKQiVgiTNtwhpfujNgwiTPf/NjEiVgQJN+0hIwRDOHEjIPcaOlEi+QjHOwIikfvAOzQiJPuQNQMievrmND0iDgQINmAiBgRHN9oiTgRdOXMjyvd/PG8itgQzO/ciFQUbPKsimQjoO4IiHgh8PH8itPuzNG8i6fujNVQicgQiNUAivvdONcQiPwj2NOsilQgLNroizgjkNvAi+vvSNqsiVPdPOv0irAOsNJciHQTPM9giZvkEM0sjlfhXMz8jhAY/NJMiFPj6My8jffyUNKcijPc+NVoj4wOYNtEiKPeHN3YjpggBOikjG/tyOowjs/leOYYkgPrHN2MlhwUXODYltgZcOYkkcvx+MwgjiP0CNAYjpQKmMxEjTgJVNBEjrvxYNdoiLQMzNeEi8vu5N6sjrftgOWcjsveMOl0jQwhOOogj6ACbM1UjhADMMoAjhQKNMpAjiAaAMpcj6v3sMmIjRP9jM2EjtP4CNFUj7QBFNIkjw/eJM9sjj/5pNH8jNQhVM/wjK/2ANWsjKQIWNZ0jNgPmNV0jPPwTN80jb/euNQ8kgggANXEkwQhVNxQkQfcSOPQjxAeTOT4kpvhROYIk6AfJMuQj6//9M38jQv7uNMMjbwh2NAEkyfxmNiQklAPbNiUk8QN7Nw0kD/jOOJ4kpfloMKokg/gLMZEk+feVMa0kzQcdMa4koPdOMuIkjgDGNC4kNv/rNE8k1AJCNqgklPtdOE4kVwQiOHcklwiQN4wklfdkOHwkzASQOKck1wVlMKokAAe1MJMkNAAJNakk6v2kNZYkrAFuNaokiPetNRYls/cTNnQlfwPjNuYk+ftwN7UkHAR7N/IkJfslOO8kTQiQMTAlgPeKMq8lifcHM2cm5PyINhsldQi5NSslRAjMN+Qk5Pi7LtAlYwadLrclLQcIL7EloP9LNUslK/7FNYol/AB5NaUlCALgNZwlBPjDNpAl0PsvN20lmwSIN08l2weuNrolkvhPN5Ulifn+NuYlngbANY0mVQcHNksm2PmdLrUllgcfL+ol3weoL+8lbAi9McQlUAjOM5UmQwOTNnIlNQjqNa8lF/8bLvslaPj0Lv0lDvh7Ly8m3vdAMGsmdAhZMn0m+f52Nf0lRABdNQUmGv0VNgQmxQOENvMlQwWkNhgmFwLMLSAmHAivL8Qmt/dXM+8m8gGjNSwm8AepNKgmhfyiNZUm2vhfLAwnp/l8LNImjvxJLOsmPQElLZgmygKcLMImNwBILZsmvf4dLaQmKAZ1LNImEgeeLOUm0vfAMCsnJQg/MIwnAPjDMyUnZ/hxM5onxv1kNZgmC/89NX4m2wA2NYYmBAOnNYMm3AIcNeEmYPhdLGAnvAc7LQkn8v+7NAcncPn2NPomIP5wLCMnLAJFLCon/QPwKrsnRv/PLFInTAD0LDUn/ve0LMYnGgjcMNonAPhlMfknNwiDMmInyAcbM7MnJQchM/QnbvmRKvknpvvFKs8nofwCK8knHAMdK8gn5AW6KtQnvwZHKi4oJv4nLJcnYQfUKico3wfYKxYorgDGLL8n/AELLJgn9v/rLOAnDAjYK5soCfjqL7Mo7Pg/M+cn1PlIM/YnEQDNM6onQAYvMwQov/gsKo4oNv36KhMolwLiKl4oBv+wLOQnbwFYLAEo1/fNLOQo1gcOMVsodPqeKOgoRPyXKPQoPwMFKmIoc/h7KsAo3/13K5woHgJyK6UoU/4pLK8o9Pd+LdgpZvjkMLIoAgSSKPIoJgZEKCMp/fxiKckoZP1MKsgoov2jKjspR/iLKiwpQwGvLLEo9P7iLNIopP+JLUspWABlLQgpHwhHLHgpDgi7LAoq4QdQLr4p5/i6MBcp+gbIMBspkAefMNko2vmiME8pXfl4KBwppALtJ28psAIEKQ0pDwfeKBwpbQLeKS4pjAeZKUMpWQKTKkYpLfi9Ksgp1wWjME8phP2YJ50pq/2wKVIp+v1jKI8paPgsKCEqvQdeKRUqPAFFLZwpTvhMLhkqwvh9Lk8qYABKMH4p5fgfJyYq2fmMJcAqH/3WJvkpbAKhJhoqm/6mJ+cpswExKLsp/AFtKdIpiAcXJ74qGf4gKdEp1gdGKisqwf3jKkEqz/2UK9ApNwLeKmgqNwKOKz4q+AE/LOIpMf6jLN0pwv6SLegpWQAGLr4plAcVLkcqCv9wL+0pDwF6L+gp8f7iJhUqvgAbJxoqzgWVJbgqvAYFJqMqNAdZJyQqrP6cKDQqngEoKUoqJv6yKYQqL/gkK3IqeQGBLQwqJ/+SLhUqu/9bLugpxwBwLggqOgAKL/kpffm9LmQqHgPrLk0qNgcFLo8qhQazLmgqe/3MLlwqQgATJnIqlf+uJzkqjQClJygqCQGEKG4quAfRJocr7P12KiYr4wEvKl8r1AelKr0qV/jFKwYrsf3tK5Aqtv2vLKsqCQIeLXcqR/7mLV0qtAENLlgq4wG8LkgqbPheJi8rHABkKNQqOfirJU8sF//sKBsrcwJMLOUqmQdTLA0rnQciK20rZv1yLc4qoAKELcwqfQM+LRwrkQVLJG8rNgdBJV4rufiKJTorCgEZKUArUQGUKd0rxQdKJ4Qsq/3dKnsrZ/3yKyErWwIBK18rmwJzK3Qr5fy5LDorvvgfLFsrdvmZLHUr+fvSLGArRASRLIQrNganLHgrlvnEI9Yr1vggJPErh/raI7ArqwbHI98rsv8ZKRIsUwACKdgrhv6yKeorQfi5KDAscvj4KKMsPf1GK9Ar9gL2K30rDgfUK7ArJf/hI68rUQUyIx8sYPiJJGQsgwdLJFIsxQBCKUcstgeRKEMsgQfvKKwsmPwaKz4seQOXK/or9v4OI08sXQAdI00sHALlIlgspQenIxst9v5iKVksEgIoKkssy/07KlMsmgJoKncswvhuKdAsXPnnKmIsLAePKcMsKgYFK2YsvPoQK2ssy/yrKR8tdQT9KnMsQfvfIKktLgb6IRYtRQf5IugswwcDJJstMvhWJZMtCAOfKSUtSPn9IPIt9vnkIL0tyv05IugsHwJbItwsUwOJIV0tIvlsIhQtaf+0Iu0sVwC7IvEsvAbZIWktvfjRIlEtPv54KfUsff8LKQwtkgAPKQMtwgGCKe8sO/kEKVQtuAZKKS0tOfxtIBYuXP4dImEthwFNIkEtlvjtItEt0QU5KWEtLfopKWstJARTIDAubP00Idgt0gJBIcEtw/++IrAtrACcIrEth/gcI0kuXPhTJg0uiQe2JvEtGAddJyAu+/6QKLItgwCgKJgtpwFuKNgt8AVYIDguyfgvIW0uPAKBIfwthgEkIgsu7P6CIkAuagcBIqgurwebJNEuqfgxJqIu3P0nKAYu2fxLIGcusAZJIJMuggKaIN4uKgfeIL0uJP6+IVQun//zIk8upgA9I/4uivh3I/kuPfraJtAubAZIJhovgvo0HtUvk/l8HsgvZP1OIPkuHgPeH9Quq/3qIAIv0wHmIc4uIwHZIvAu+f95IwQvbwcsImIvqvifJFIvQQc8JVIvPvkPJh8vkAW/JuAucvyKHpQvLP1zH0gv4AUaHv8vIfkfH5Mvvvg0HxUwRwL1IIovA/7AITgvLf5VIosvI/9vI0YvwfiSI/wv1wb7JMcviP8PJkYvEwI1JjsvTAPuHSQwnQLDH1gvywLjHpwv4AZ1HjYwRAerHrUwFwKsIZQveP4NI64vZgevIu8vPAfyImQwoPkeJHYwJf0FJekvOP0wHgUwegb4HVUwtf0vIMgvVAINIL0vyf2GITswFQJ5IkcwfAFqI+AvsviKIokw8v9cJKsvQv8mJLEvsAAqJLYvNAfIIxQwHvlNJAkwSQApJakv7gEoJd0vOPpjIxQxJQWVHXEwDP6RHkww2f0uHkMwGgItHxYwlfh5HnYxxv3+IIwwOQKWIVswf/75IwIwugEEJCcwTP8BJbQv4P2OJBUwlQGpJP8ve/7YHEExUQJBHicwMPlDHDAyjQGAHpwwh/4BH84w//3KH2kw8QEqINkwLQLpIK8wvv13Io0wzv0lI38w2QL0I58wXgY1Iw8xMvsoI0Ux+QP6ImExgwUuIz4xeP5tHdgwQP8NHvswdQFgHekw4QDzHe4wcAEHH+EwRAdXIEQyegLyIsww3waEIjkxNfncIhkx2vynI88wr/lPGt0zVf/SGzUyFgGmHG4xwP94HRkx//2iIHoxlf2ZIS8xgQLuIUYxSv2lIhgxDwPTIkExwPivGoA0OQAkHioxSf8HH44x+P8mH+UxsADTHmkxdAHRH5oxkP7gH7sxoPjjH1YyxPiaIDMyRAIcIdoxVf2vIcExwvw8IrsxL/z+IR4y5forGtsz3gZdGkY0rACXH0QyF/kwIUwyHAOiIToyQf/cH7AyhgEwICwyfv45IFky1f3YIEMyswIGIa0y8Pl6IFYzYwaAIDQzyfqCIGUzjAWOIFczbwVEGsczXgYtGhQ0Lge0Gnk0GQKlIMAyT/3YIOYy7QYxIA4zNfkwIEIzgQOdIEkzNgCMGn0zXgfkGhA1ifgAGsE2RwDDH/8yaQEyIPQyPf5NICgzEvnlGc80tv+8H7IzqAEFIKkzKf0mILgzE/7GGVQ0bQe6GZE3Qgd+HCA2+Pk9GQs1BAD4GVY0JgKqGZE0aQe+Ggs3k/jhGwI2xvhAHIo2ePl/HR02jP5fH4E0BQFOH5A0ZwZsHUI2CPv9GEs1wQUkGUY1FvmLHMs25AboHGc2XP02GRU1d/nNGPQ16/6vGdo0OgDZGQc19QCyGUI1NvpSHZE2egWFHWI2H/5GGXM1jv/eGVk1ywL0GL01uPyPGBc2WAQDGAg3c/3WGPs17QFJGSE2fwZPGOk25wYKGTc2qP6OGZk1zfgnGYA2fwAmGs01RgcdGQ83QwKKHV020wUhGOQ2E/l7GAk3gQLYGFU2nv9rGhI24v7oGRk22v1SHZE2DfrIF5A3zv31GHU2X/6pGaE2rvjRGMk3ZQHyGWw2GAA8G5k2WfvBF4w37QGIGf82cwGxGhY3E/8BG8M2uACXG/M2k/hQGko4svl8HHo3OP/oHME2ogENHdA2Q/xxF3U43wJEGGI3hgOfFyc48PzUFzE4iP2mGFU3TAL8GJA3Dv7HGWk3ggFtG203Tf/9GwE3OQBIHOY2zPqgHHE3kgFmHEE3lfmzFys4BQaEF0k43wbNF4U4JAI0Ghs4i/7RG2M3ZALdGwk49PyBHJI3nP3ZG/k3HANqHMs3UgX3G4s4UAbTG4k4HwVkF3c4lAJCGDs4LQc3GIA4rP0AGR84HwL6GiI4C/4yG+Y3OwfvGpY46QYiGxU57PwHHCs43gKxF644fgaBF8I4Yf0bGGc41P0/Gko4aQJaG2Y4i/kKG7g5DwPHFp46KvnLFzM5XQc2GD06UAKTGL04iP0EG744EvpLG5851vukGx85EAPBG5w44Pr0FsY5w/29GOM46fhQGBI6NgK/Gek4t/00GgI5gQLTGkE59PgOGhw6IflbGkg65PxjGyU5QQSZGzo5efnzFlo7Qf0rF6w5xf12F7g5IwKiF705ageqGF475PgYGXI6MQNAG5g5+vmtFlo7PAJGF/85H/74F8g58gExGKQ5BAKKGZ858v2KGaA5of2EGtQ5SwJwGt45TQeCGcA7YwYDG0461f17FoM7YgLqFng6Kgd6Fy87hv4xGD46BgdZGgs7c/msGno66fzsGpg66/slG1w68APuGgw7jAX4GuE6AQaXFpg7WAGEGF06s/49Ga06tAEBGpc6uf2QGq86HQPrGsg6Af95FuE7n/4VF706IgV9Frc7cwbAFpc7HvliF2A7K//6F786zABxF+A65gYVF2c7ZP4DGss6FQKDGtY6fQK1Gjs7DAHhFiY7qwA3GNY61gBaGQs7pPqFGqY80fp2FtU7mv/yFkI75P+PF/s6+/+JGAo7SP+TGTA7/P+hGWY7I/nAGXg8+f4tGpk78wAMGnA78/leGrw8WwY9Gv08Qf2LGpY8PwCYFr47zAFvFgE8C/khF9099vhJGW08efkdGrY8Vf6FGgs8SgFzGhc86wYvF089QQArGu07CAKAGtE8AABlGpA8dAV5Gv487vpFFkQ9HwZNFl8+Fgf+F4U9CQcpGXk90AbDGUk98Pk4Fpk+2/9iGgg+5fh+F0dBWAUPFqM+7PoQFqA+ZfmKFok+DweTGNM+kgaHFqc+GPlAGfA/bvmyGeM/1QZOGdQ/ovpSGpc+XQVJGto+6Pg4GKNCZwbEGSZA5vnuGR5AhPr1FWBAlvk+FlRA3QbKFrxAEQd6F/RBowUFGkVA3voUGkBArQQWGjNAUwX1FYBAWgY8FqRACPmrFihCYv+4FR1Ce/qzFSZCyvneFVVCC/n4GJtCYvmHGTRClwaHGWFCDPrmGTJCdvsGGiNC+QXhGZNC2ASsFXZCuwW8FZFCKgbdFahCV/kuFlVCmwYpFppC6wYBGZhCBgUCGnVC7wasFr1C4QGtFa9CEQL5GchCCgc8GFxEL/3oGTpDdgDmGfNCF/2pFWhDz/2zFW5D1P/VFSFDn/lrGUhEWwZpGahEBAO6FaBEYgHhFa5DYvqnGWVEK/yxGcJE5f3GGaxDD/upFQZIFP8IFs1DbABZFvBDIPnoGGRE0gbsGJ9E8/6KGdRDhQCDGbFDuAWfGbdE6wKwGWNE+ASzGbVEm/3YFYdEggEzFmhE2//VFilEDwDdGCpEAAHVGGtE4v1wGYtEOgJpGbtEWvywFShF/wSqFe9G/v04FuhENv/fFlpERwHpFrtEpABnF2xEyv/gF0pEN//YGFNE6/yjGcdETPq5FchLZf7RFvNErf5VGMpEXgEmGOBEEwL2GD9F6f0SGRJFwQLpFVhF+AO1FexGmAW2FXZLZfkiFntLbgI+FpNF4wG9FkdFGf6ZGEVF6vx3GdZFhgOSGTpG5vziFeRF9QHsF5tF5v1PF8tFXP1ZFkVGfgLMFmxGvQILGV1GdP3RGFhGq/uvGZlIXAPrFQBHYgL8F2pGn/1gF5BGh/zSFStH2PuvFZlH7QI0FgJHjvyFGXFHL/0/FoBHEvmdFmdL6vgwFydL5wakFpZLDQc0F4RLl/3GF11HeALqF11HWfkpGZNLFPnGGLlKI/0lGXxHz/ndFYdLjQYgFsxLiP3FFqdHigLOFkVH7fg3GO5KCAc5GIFLfv2QGFNHkwKhGFRH5Aa9GJdLzwIfGadHYQOBGYZH6gOtGZJI3/zXFTJILAbeFUBLXgLYFuBHmQYvGdRLfwOyFe5IwwLqFbFIcgI8FnNI4/2HGGNIMgKcGEpIL/7VFspILv6vF6FI8wFmF2hIvgJwGaxIDwaHGe1LMP48Fk1JAP4gGRdJwQEbGVFJev2DGVFJfv3ZFUxJgAG2Fi1JNgFiF0FJIQF5GG9Jpv50GEFJ6/mJGa1LGgExFupJE/8qF4JJsAFsGeJJ4fqvGcxLlgHlFQlKsgKnFSBLswSrFXxMMP+rFrZJqQDUFq9JTf+FGK5J9v5CGQtKtAD4GOJJhQKsGXBKBQWwGfRL9AGzFbJK5/7gFWpKo/80FjBK8//gFstJEQAoGMFJ/f8LGRFKK/unFZBLvv6pFXBLIgByGahKH/+rGWpLLQGuGUZLPwC+FQVLB/loFxJMK/mrGAhMAvpjGX1M5fu3FXpNrwKoFZdNmwXcFbdM3Ab/F49MQfrwFbhM0f6pFWlOpPlXFqZMoAbRFrhMXPkrGLpMbQb/GM5MfASkGRNN6AVkFlZNm/k7FxpN9fnqGCdNlAV1Gf9MpfvsFQ5OJfqwFolNSAZEF2RNNwaKGG5NHvofGK5N4Pt/GR1OYwO8FRBO1wPhFV1OPvs3FjFOkwUgGZdNNfsYGThOPQR0GRVOUv6uGWlOUQQ9Fo9ONfvVFphOswUnGPlNb/t3GM5OnAKlGVZOcATyFuVOXQSMGOZO3QMrGc5Ogv3XFf5OhQC3FQ9P6wIkFkVPlPuJF/tObP18GQJPxQJ6GehONf06Fm1PmPyrGGpP8fwZGU5PjQCHGYNPBP/nFYtP9wDjFYhP6PzMFptPdwLDFt1PIAPLF7FPtv2zFxBQOAKbGO9PsQEZGdNPjf4xGctPcP86FgdQ1gA+FgRQCf7NFgpQH/6aGApQ9/8nGQ5Qcv/WFltQTwDOFmFQEgGrF15Qnv9lGG5QiACEGFxQ',
  'AAABAAIAAgABAAMABAAAAAIAAgADAAUAAgAFAAYABAACAAcABwACAAYACAAJAAEAAAAIAAEAAAAKAAgACwAKAAAADAANAAEAAQANAAMABAALAAAAAwANAA4AAwAOAAUABwAPAAQABQAOABAABQAQABEABQARAAYABwAGABIAEgAGABEAEwAJAAgAFAATAAgACgAUAAgACQAMAAEAFQAKAAsABAAWAAsAFgAVAAsABAAPABYADgAXABAAEgAPAAcAEAAYABEAGAAZABEAGQASABEAGgAJABsAGwAJABMAFAAKABwACQAaAAwAFQAcAAoADQAdAA4AHgAWAA8ADgAdABcAFwAfABAAEgAgAA8AEAAfABgAGQAhABIAIAASACEAGQAYACIAIQAZACIAGwATACMAFAAjABMAFAAkACMAHAAkABQADAAaACUAHAAVACYADAAlAA0AHgAPACcAJwAPACAAKAAYAB8AGAAoACkAGAApACIAHAAqACQAKwAmABUAFgArABUAHQANACUAHgArABYAIwAsABsAGwAsAC0AIwAkACwAHAAuACoAHAAmAC4AHQAvABcAFwAvADAAFwAwAB8AJwAgADEAHwAwADIAHwAyACgAMwAgACEAMQAgADMAKQAoADQAKAA1ADQAIgApADYAKQA0ADYAIgA2ADcAOAAbAC0AJAA5ACwAJAA6ADkAOwAaABsAGgA7ACUAHQAlADwALwAdADwAHgAnACsAKAAyADUAIQAiADMALQA9ADgALQA+AD0ALQAsAD4AOgA/ADkAOAA7ABsAJQA7AEAALgAmAEEAQAA8ACUANgA0AEIANgBCAEMANgBDAEQANgBEADcAMwAiAEUALABGAD4AOQBGACwAJABHADoASABGADkAPwBIADkAQQAmAEkAJgArAEkASgBJACsASwAvADwAJwBKACsATABKACcAJwAxAEwAMgAwAE0AMwBOADEANQAyAE8ANAA1AFAANABQAEIAUQBEAEMAIgA3AEUAOAA9AFIAUwA/ADoAJAAqAEcALgBUACoAOABVADsAVgBXAEYAVgBGAEgALgBBAFQAOwBVAEAAWABWAEgAQABLADwATQAwAC8AWQBaAEMAWgBRAEMAWwBZAEIAQwBCAFkARABRAFwATgBMADEAMgBNAF0AMgBdAE8AWwBCAFAATgAzAEUAOABSAFUAPgBeAD0ASAA/AFMAQABVAF8AVgBgAFcAWABIAGEAYQBIAFMAYgBgAFYAWABiAFYAYwBBAEkASwBAAF8AWABkAGIAZABlAGIASgBjAEkAZgAvAEsAZABaAGUAWgBZAGUAZwBaAGQATQAvAGYAUQBaAGcAXABRAGcAWQBbAGgANQBpAFAAagBVAFIAOgBrAFMAOgBHAGsAKgBsAEcAKgBUAGwAVABBAG0ASwBfAG4AbwBgAGIAWABhAGQAZQBvAGIAYQBnAGQAbwBZAGgAbwBlAFkATABwAEoAZgBxAE0AcABMAHIAXQBNAHEAcgBMAE4APgBzAF4ARgBzAD4ARgBXAHMAXwBVAHQAVwBgAHUAUwB2AGEAdwBtAEEAdwBBAGMAbwB1AGAAbgB4AEsAZwBhAHYAYwBKAHkAegBnAHYASwB4AGYAbwBoAHsASgBwAHwAZwB6AFwARABcAH0AUABpAFsARAB9ADcARQA3AH4AdABVAGoAVwB1AHMAfwBTAGsAfwB2AFMAdQBvAIAAgABvAHsAeQBKAHwAaACBAHsAegCCAFwAgQBoAFsAXACCAH0AgQBbAGkAXgCDAD0AXgCEAIMAXgBzAIQARwCFAGsAawCFAIYAdQCHAHMAfwBrAIYAhwB1AIgAdgB/AIkAgACIAHUAdgCJAIoAgAB7AIgAegB2AIoAigCLAHoAgQCMAHsAggB6AIsAgQCNAIwAjQCBAGkANwB9AH4AcwCHAIQAiAB7AI4AewCMAI4ANQBPAI8AaQA1AI0ANQCPAI0APQCDAFIAiACQAIcAiACOAJAAiQCRAIoAkQCLAIoAkgCOAIwAiwCTAIIAkwB9AIIAlAB/AIYAkACVAIcAiQB/AJQAkACOAJYAjgCSAJYAkQCTAIsAjACNAJIAlwB9AJMAhACYAIMAlQCYAIQARwCZAIUARwBsAJkAhwCVAIQAiQCUAJoAkACWAJsAiQCaAJEAmgCcAJEAlgCSAJ0AfQCXAJ4AfQCeAH4AlQCQAJ8AlACgAJoAkACbAJ8AeQB8AKEAfABwAKIAowBxAGYAkgCkAJ0AkwCRAJwAjQClAJIApACSAKUAlACGAIUAmgCgAKYApwCfAJsApwCbAKgAmwCWAKgAqACWAJ0AqQBdAHEATgCqAHIAjQCPAKUAqwCaAKYAnACaAKsArACcAKsAkwCcAKwAkwCsAJcAlwCsAK0AjwCuAKUAlQCvAJgAlACFALAAsACFALEAsACgAJQAnwCnALIAoACzAKYAtACoALUApwCoALQAtgCsAKsAtwCjAGYAnQCkALgAqACdALgAuACkAKUAcgCqALkAlwCtAJ4AhQCZALEAlQCfAK8AnwCyAK8AswCgALAAbQC6AFQAuwBfAHQAvACyAKcAvQCmALMAbQB3ALoAtAC8AKcApgC9AKsAvAC0ALUAvQC8ALUAvQC1AL4AqwC+ALYAvQC+AKsAvgC1AL8AtQCoALgAvwC1ALgAwAC2AL4AtgDAAKwArADAAK0AUgDBAGoAVADCAGwAwwB0AGoAxACzALAAvADEALIAvQDEALwAswDEAL0AvgC/AMAAvwC4AMUAuAClAMYAfgCeAMcAmADIAIMArwDIAJgAsACxAMQAuwB0AMMAxACvALIAvwDFAMAAxQCtAMAAXQCpAMkATwBdAMkATwDJAI8ApQCuAMYAngCtAMcARQCqAE4AxADKAK8AxACxAMoAVAC6AMIAbgDLAHgAeAC3AGYAcgCiAHAAowCpAHEAogByALkAuADGAMUArQDFAMcARQB+AMwARQDMAKoArwDKAMgAsQCZAMoAbgDNAMsAfACiAKEAxQDGAMcAUgDOAMEAXwDPAG4AYwB5ANAAeQChANAAeADLALcAjwDJANEAgwDOAFIAygDSAMgAmQDSAMoAfgDHAMwAzwBfALsAdwBjANMAzwDNAG4AjwDRANQArgCPANQArgDUANUAxgCuANUAxwDGANUAxwDWAMwAgwDIAM4A0gDXAMgAdwDTALoAxwDVANYAagDBAMMAyADXANgAmQDZANIAbADZAJkAbADCANkAYwDQANMAyADYAM4AyQCpANEA1wDaANgA0gDbANcAoQCiANwA3QCjALcA1gDVAN4A1gDeAN8A1gDgAMwA1wDbANoA1QDUAOEA4QDeANUA1gDfAOAA2gDiANgA0gDjANsA2QDjANIA5ADiANoA2gDlAOQA2wDlANoA4QDmAN4A5gDnAN4A3gDnAOgA3gDoAN8A1ADpAOEA6gDlANsA5ADlAOsA7ADrAOUA6gDsAOUA6ADnAO0A3QDuAKMAogC5ANwA3AC5AO8AowDuAKkAqQDwANEAqgDMAPEA0QDwAPIA1ADRAPIA1ADyAOkAzADgAPMAzADzAPEA2AD0AM4A4wD1ANsA9QDqANsA5ADrAPYA9wDsAOoA6wDtAPYA7ADtAOsA7AD4AO0A0AChAPkA7QDnAPYA5wDmAPYA6ADtAPgA4QD6APsA+wDmAOEAqQDuAPAA4QDpAPoAuQCqAO8AqgDxAO8A2ADiAPQA6gD8APcA7AD3APgA+wD2AOYA+AD3AP0A/QDoAPgA6AD+AN8A3wD+AOAAzgD0AMEA/wDiAOQA5AD2AAAB+wAAAfYA9wD8AP0A/QABAegAAgH7APoA/gDoAAEB2QADAeMA9QAEAeoA5AAAAf8A6gAEAfwA+wAFAQABAgEFAfsA3ADvAAYB8gDwAAcB6QDyAAgB4AD+AAkB4AAJAfMA9ADiAAoB/wAKAeIAwgC6AAsB/AAMAf0AywANAbcADgHuAN0ADwH+AAEBEAHwAO4A+gDpAAIB8QARAe8A8AAQARIB8AASAQcB8gAHAQgB8wAJARMB9AAUAcEA9AAVARQB9AAKARUBFgHjAAMBwgADAdkAwQAUAcMA4wAWAfUA9QAWARcBwgALAQMBuwDDAM8AwwAYAc8A/wAZAQoBBAH1ABcBugDTAAsB/wAAARkBFwEMAQQBGgEZAQABBAEMAfwADAEbAf0ABQEaAQAB/QAbAQEBoQDcAPkAtwAOAd0AAgEcAQUB3AAGAfkAAgEdARwB7gAOARABHQECAR4BHgECAekA/gAPAQkBEQEGAe8AHgHpAAgB8wATAR8B8QDzAB8B8QAfAREB0wDQACABAQEhAQ8BwwAiARgBzwAjAc0AzQANAcsAGgEFASQBJAEFARwBGwEhAQEBwwAUASUBJQEiAcMAJgELAdMADAEnARsBzQAjAQ0B0AD5ACgB+QAGASkBFAEqASUBFQEqARQBFQErASoBFQEKASsBAwEsARYBFgEsAS0BCwEuAQMBAwEuASwBDAEXAScB0wAgASYBzwAYASMBGQEaAS8BIAHQADAB0AAoATABBwESATEBBwExATIBCAEHATIBEwEzATQBEwE0AR8BFwEWAS0BCgE1ASsBNQEKARkBNgEXAS0BCwEmAS4BGQEvATUBJwEXATYBJwE3ARsBDwEhATgBOQETAQkBEwE5ATMBHwE6AREBHAEdATsBPAEQAQ4BPQEJAQ8BEAE8AT4BPgESARABCAE/AR4BCQE9AUABQAE5AQkBEgE+AUEBCAEyAT8BKgFCASUBJQFDASIBGwFEASEBtwANAQ4BIQFEATgBDgENATwBHQEeAUUBRQE7AR0BOAE9AQ8BEQEpAQYBOgEpAREBEgFBATEBHwE0AToBRgE2AS0BLgEmAUcBSAEvARoBKAH5AEkB+QApAUkBRQEeAT8BJQFKAUMBKgErAUIBLQEsAUYBGAEiAUsBIwFMAQ0BGgEkAUgBSAEkAU0BJAEcAU0BGwE3AUQBHAE7AU0BJQFCAUoBKwE1AUIBLAFOAUYBLgFHASwBLAFHAU4BSwEiAUMBNgFPAScBTwE2AUYBUAEmASABIwEYAUsBUQExAUEBMQFRATIBJgFQAUcBIAFSAVABUgEgATABKQE6AVMBVAFFAT8BVQE5AUABMgFRAVYBPwEyAVYBVAE/AVYBOQFVATMBSAE1AS8BMAEoAVIBDQFXATwBVQFYATMBMwFYATQBSgFZAUMBQgFaAUoBQgE1AVoBNwEnAVsBTAFcAQ0BKAFJAV0BOgFeAVMBXgE6ATQBSwFDAVkBSgFfAVkBWgFfAUoBNQFgAVoBTwFGAWEBRgFiAWEBTgFiAUYBOwFFAWMBSQEpAWQBKQFTAWQBQQE+AWUBVQFAAWYBUQFBAWcBaAFWAVEBVQFpAWoBWAFVAWoBXgE0AVgBTgFrAWIBRwFrAU4BNQFsAWABbAE1AUgBUAFtAUcBbQFQAVIBIwFLAW4BbwFsAUgBJwFPAVsBbgFMASMBXAFXAQ0BcAE+ATwBPQE4AXEBcQFAAT0BZQE+AXABZgFAAXEBQQFlAWcBVQFmAWkBSAFNAW8BKAFdAVIBRQFUAXIBcgFUAVYBUQFnAWgBXgFYAXMBWgF0AV8BYQFiAXUBRwF2AWsBdgFHAW0BOwFjAU0BRAF3ATgBcgF4AUUBeAFjAUUBUwFeAWQBeQFWAWgBcwFYAXoBewFLAVkBfAFPAWEBdQF8AWEBfQFSAV0BTAFuAVwBXQFJAX4BSQFkAX8BPAFXAXABVwGAAXABOAF3AXEBYwF4AYEBZAFeAYIBggFeAXMBZwFlAYMBgwFoAWcBhAF5AWgBeQFyAVYBaQGFAWoBhQF6AWoBagF6AVgBUgF9AW0BNwFbAUQBSQF/AX4BfwFkAYYBZAGCAYYBYgGHAXUBawGHAWIBewGIAUsBfAGJAU8BSwGIAW4BigFsAW8BTwGJAVsBbwGLAYoBfQFdAX4BjAFlAXABjQFmAXEBgwFlAYwBeQGEAY4BaQFmAY0BhAFoAYMBXwGPAVkBdAGPAV8BWgGQAXQBYAGQAVoBawF2AYcBbAGKAWABbQGRAXYBkQFtAX0BbgGSAVwBiwFvAZMBkwFvAU0BWwGUAUQBlAGVAUQBXAGSAVcBTQFjAZMBRAGVAXcBlgGXAXcBcAGAAZgBeAGZAYEBcQF3AZcBWQGPAXsBigGQAWABbgGaAZIBmgFuAYgBlAFbAYkBmwF9AX4BVwGSAYABYwGBAZMBdwGVAZYBhgGcAX8BmAGdAXABnQGMAXABlwGeAXEBngGNAXEBgwGMAZ8BeQGgAXIBaQGNAaEBoQGFAWkBegGiAXMBcwGiAYIBnwGEAYMBowGEAZ8BjgGEAaMBpAF5AY4BoAF5AaQBegGFAaUBmwGRAX0BkgGmAYABkwGBAacBfwGcAagBhgGCAZwBcgGgAakBcgGpAXgBqgGNAZ4BfgF/AasBgAGmAZgBgQGZAacBlgGsAZcBnQGYAa0BngGXAawBjQGqAaEBpAGOAaMBpQGFAaEBegGlAa4BogF6Aa4BrwF7AY8BjwGwAa8BdAGwAY8BsQF8AXUBdQGyAbEBswGyAXUBhwGzAXUBhwF2AbMBkQG0AXYBtAGRAZsBtQGbAX4BkgG2AaYBlQG3AZYBmAGmAa0BmQF4AbgBuQGMAZ0BjAG5AZ8BggGiAboBggG6AZwBiAF7Aa8BiQF8AbEBuwGzAXYBuwF2AbQBmgG2AZIBkwGnAYsBfgGrAbUBpwGZAbwBmQG4AbwBeAGpAbgBnwG5Ab0BsAF0Ab4BkAG+AXQBtQG0AZsBiwGnAb8BlQGUAbcBpwG8Ab8BlgG3AawBfwGoAasBnAG6AcABpQGhAcEBpQHBAa4BigHCAZABmgHDAbYBiwG/AYoBxAGdAa0BxQG5AZ0BuQHFAb0BqgHGAaEBowGfAccBxwGfAb0BpAGjAccBxgHBAaEBrgHBAcgByAGiAa4BiAHJAZoBrwHJAYgBiQHKAZQBsQHKAYkBtQGrAcsBvwG8AcwBqwGoAcsBywGoAc0BpgHEAa0BqAGcAc0BvAG4Ac4BrAHPAZ4BnAHAAc0BuAGpAdABqQGgAdEBqQHRAdAB0gGqAZ4BugGiAdMBugHTAcABpAHUAaABoAHUAdEBxgGqAdIBogHVAdMBxwHUAaQByAHVAaIB1gHBAcYByAHBAdYB1wHYAdkB2gHYAdcB2wHcAd0B3gHcAdsB3wHeAdsB3wHgAd4B2gHXAeEB4gHaAeEB1wHZAeMB4wHZAeQB4QHXAeMB2wHdAeUB5QHdAeYB3wHbAecB5wHbAeUB4AHfAegB6AHfAecB4QHjAekB6gHhAekB4gHhAeoB5wHlAesB5wHrAewBrwGwAe0BsAG+Ae0B7QG+Ae4BsQGyAe8B7wGyAfABsgGzAfABswG7AfEB8gG+AZABwgHyAZABtAHxAbsBmgHJAcMBvwHzAYoB8wHCAYoB9AGUAcoBlAH0AbcBtgH1AaYBtwH2AawBvAHOAcwBrAH2Ac8BzQHAAfcBxAH4AZ0BuAHQAc4BxQH5Ab0B+gHVAcgB+wG9AfkBxwG9AfsB1AHHAfsB+gHIAdYB/AH9AdgB/gH8AdgB2gH+AdgB/gHaAf8BAALcAd4B2AH9AdkB3AEBAt0BAgLeAeAB4gEDAtoBAwL/AdoB4gEEAgMC6AEFAuAB6gEEAuIB5gEGAuUBBgLrAeUB5wHsAegBBwLpAeMB7gG+AfIBrwEIAskB7QEIAq8BsQEJAsoB7wEJArEBCgK0AbUB8wG/AcwBCgK1AcsBtgHDAfUB9AH2AbcBpgH1AcQB9QH4AcQBCwKdAfgBnQELAsUBDAKeAc8BngEMAtIBwAHTAQ0C1AH7AQ4C/gEPAvwBAQLcARACEQIAAt4B3gECAhEC2QH9ARIC3QEBAhMCFAL/AQMC2QEVAuQBEgIVAtkB3QETAuYBAgLgARYC4AEFAhYCFwLkARUC5gEYAgYC5AEZAuMBBwLjARkC6gHpARoCGwLoAewB8AGzAfEBywHNAQoCzAHOARwCzwEdAgwCwAENAvcB0AHRAR4CDgIfAtQBHwLRAdQBIAIOAvsBIQLGAdIBIgLGASEC+wH5ASAC1gHGASICIwLVAfoB+gHWASQCJALWASICIwL6ASQC/AEPAiUCDwL+ASYCEALcAScC3AEAAicCJgL+Af8B/wEoAiYCKAL/ASkCKQL/ARQCEwIBAioCEwIrAuYBAwIEAiwC5gErAhgCBQItAhYCFwIZAuQB6QEHAhoCBgIuAusB7AHrAS4CGwLsAS4CtAEvAvEBLwK0AQoCzAEcAvMBCgLNATAC9QExAvgBHALOATICzwH2AR0C9gEzAh0CzQH3ATACzgHQATICMgLQATQC+AE1AgsCNgILAjUCNgLFAQsCNwLFATYCxQE3AvkBOAIeAtEBIQLSAQwC0wHVATkCOQINAtMB0QEfAjgCIwI5AtUBIAL5ATcCHwIOAjoCDgIgAjoC/QE7AjwC/QH8ATsCAAIRAj0C/QE8AhICAQI+AioCEAI+AgECPwICAkACEgJBAhUCAgIWAkACEwJCAisCAwIsAhQCFQJDAhcCBAJEAiwC6AFFAgUCGgIHAkYC8AHxAUcC8QEvAkcCCgJIAi8C9QHDATECCgIwAkgCMQI1AvgB0AEeAjQCDQI5AkkCSgI3AjYCSwIhAgwCIQJMAk0CIQJNAiICHwI6Ak4COAIfAk4CTQJMAk8CJAIiAlACIAI3AlECOgIgAlICTQJPAlMCIwIkAlACIwJQAlQCIAJRAlICVQI6AlICTgI6AlUCIgJNAlACDwImAlYCVwInAlgC/AElAjsCVwI+AhACJwJXAhACAAJZAicCAAI9AlkCWgIqAj4CEQICAj8CKgJbAhMCWwJCAhMCFAIsAlwCQgJdAisCQwIVAkECFgItAkACKwJeAhgCBQJFAi0CXwIXAkMCFwJfAhkCGgJgAuoB6gFgAgQCYAJEAgQCBgJeAmECBgIYAl4CGwJiAugBYgJFAugBBwIZAkYCLgIGAmEC8gFjAu4B8gHCAWMCZALCAfMB9AFlAmYC9AHKAWUCZALzARwC9AFmAvYBZAIcAjICSAIwAmcC9gFmAjMCMAL3AWcCZwL3AWgCNQJpAjYCHQIzAgwC9wENAmgCNAIeAmoCSwIMAjMCSQJoAg0CHgI4AmoCIQJLAkwCawI3AkoCagJOAmwCOAJOAmoCIwJUAjkCVAJJAjkCNwJrAlECbQJTAk8CbAJOAm4CUwJtAm8CTQJTAlACUAJTAm8CbgJOAlUCbwJtAnACVAJQAnECcgJRAmsCUgJRAnICcwJVAlICcwJuAlUCcAJuAnMCbwJwAnMCUAJvAnMCcQJQAnMCVAJxAnQCcwJSAnUCcQJzAnYCcgJ1AlICdAJxAnYCdwJzAnUCWAJ2AngCeQJ1AlYCWAJ4AlcCKAJ5AlYCegJYAlkCVgIlAg8CKAJWAiYCewJ5AigCVwJ4Aj4CWQJYAicCKQJ7AigCPgJ4AloCewIpAnwCKQIUAn0CfQIUAlwCQQJ+AkMCQAItAn8CfwItAoACgQIsAoICLAJEAoICKwKDAl4ChAJDAn4CQwKEAl8CYgKFAkUCYwLCAWQCCQJlAsoBwwHJAYYCwwGGAjECMQKHAjUCZgKIAjMChwJpAjUCaQKJAjYCNgKJAkoCSwKKAkwCiwJqAmwCTwJMAooCjAJoAkkCjQJKAokCSgKNAmsCiwJsAo4CTwKKAo8CjwJtAk8CSQJUAowCbgKOAmwCjwKQAm0CkQJrAo0CbgJwAo4CcAKQAo4CbQKQAnACkgKMAlQCawKRAnICVAJ0ApICeQJ3AnUCcwKTAnYClAJWApECcgKRAlYCdQJyAlYCkwJzAncCdgJYAnQCdAKVApICeAJ2ApMCWAJ6AnQClQJ0AnoCOwIlApQCVgKUAiUCewJ3AnkClgJ3ApcCkwJ3ApYCeAKTApYClwJ3AnsCeAKWApgCWQI9AnoClwJ7AnwCmAKZAngCWgJ4ApkCPQIRApoCPwKaAhECKgJaApkCfAIpApsCmwIpAn0CWwKcAkICXAIsAoECgwIrAl0CgAItAp0CRQKdAi0CngJeAoMCYAIaAp8CGwIuAqAC7gGhAu0B8AGiAu8B8AFHAqMCMQKGAocCZAIyAqQCZwJoAqUCMgI0AqYCNAJqAqYCMwKnAksCpgJqAosCpwKoAksCigJLAqgCaAKMAqkCqgKLAo4CjgKrAqoCqwKOAqwCjgKQAqwCrAKQAo8CrQKpAowCjQKuApECjAKSAq0CrQKSApUCrgKvApECrwKUApECEgI8ArAClwJ8ArECsQKyApcClgKXArMCswKXArIClgKzApgCmQKYArQCtAIqApkCEgK1AkECfAKbArECsQKbArYCKgK0AlsCQQK3An4CtwK4An4CuAKEAn4ChAK5Al8CggJEAroCnQJFArsCRQKFArsCYAK8AkQCvQJeAp4CXgK9AmECvgIaAkYCvgKfAhoCvwIuAmECoALAAhsCYgIbAsACCALtAaECoQLBAggCoQLuAcIC7gFjAsICCQLvAaIC8AGjAqICyQEIAsECZQIJAsMCogLDAgkCyQHEAoYCwQLEAskBxQIvAkgCxQJIAmcCMgKmAqQCMwKIAqcCaQLGAokCaAKpAqUCqwKsAscCiQLGAo0CxgKuAo0CqQKtAsgCrQKVAsgCyAKVAskCrwLKApQCygLLApQClQJ6AskCegI9AswCPALNArACzQI8AjsCEgKwArUCsQLOArICsQK2As4CzwKYArMCtAKYAs8CfQJcAtACnALRAkIC0AJcAoECXQJCAtEC0gJ/AoACXQLTAoMCgAKdAtQCuALVAoQCuQKEAtUC1AKdArsCngKDAtMC1gJfArkCRAK8AroC1wJfAtYCXwLXAhkChQJiAtgCGQLXAtkCYAKfArwCYgLAAtgCGQLZAkYCvQK/AmECLgK/AqACowJHAtoCRwIvAtoCwgJjAtsCYwJkAtsC2gIvAsUC3AKGAsQC3QJmAmUChgLcAocCZgLdAogC3ALeAocCZwKlAsUChwLeAmkCpgKLAt8CaQLeAsYCqAKnAuAC3wKLAuECiwKqAuEC4gKKAqgCigLiAo8C4wKPAuICrALjAscC4wKsAo8CxgLkAq4CrgLkAq8CrwLkAsoCOwKUAssCPQKaAswCzgLlArIC5QKzArICtgLmAs4C5wKzAuUCswLnAs8CtgKbAn0CtALoAlsCWwLoApwCtwLpArgC0QLqAl0C0gKAAusCuALpAuwCXQLqAtMC6wKAAtQC1QK4AuwChQLtArsCvgJGAtkC7gKhAsICoQLvAsEC8ALbAmQCZAKkAvAC8AKkAt8C3QLgAogCpAKmAt8CxQKlAvECiALgAqcC8gLhAqsC4QKqAqsCqwLHAvICpQKpAvECyQLzAsgC9ALzAskCyQJ6AvQCOwL1As0CywL1AjsC9gKaAj8CPwJAAvYCtQL3AkEC+ALOAuYCzgL4AuUCtALPAugCQAJ/AvkC0AKBAvoC6wLUAvsC7AL8AtUCgQKCAvoC/QLUArsC/AK5AtUC+gKCAv4C/wL9ArsCuQL8AgADggK6Av4CuwLtAv8CuQIAA9YCAQP/Au0C1gIAAwIDAQPtAgMDAgMEA9YCugK8AgUDBgMDA+0C1gIEA9cCBwOeAtMCngIHA70ChQIGA+0C2AIGA4UC1wIIA9kC2QIIA74CCAMJA74CvgIJA58CvAKfAgkDvwK9AgoDoAK/AgoDCwOgAgoDwAKgAgsD7wKhAu4CDAOiAqMC7wINA8ECwwKiAgwDZQLDAg4DDgPDAgwDDwOjAtoCxAIQA9wCDQMQA8ECEAPEAsECwgIRA+4CEQPCAtsC2gISAw8DEwMRA9sC2gLFAhIDEwPbAvACZQIOA90C3AIQAxQD3AIUA94CFQMSA8UCFQPFAvECFAMWA94C3QIXA+ACGAPfAuEC4AIXAxkD4AIZA6gCGQPiAqgC4wIaAxsDGgPjAuIC4wIbA8cC8QKpAhwD3gLkAsYCqQLIAhwDHAPIAh0DygLkAh4DHQPIAvMC5wLlAh8D5QL4Ah8DQAIgA/YCtgIhA+YC9wK3AkECtgJ9AiEDIgN9AtACfwLSAvkC+wLUAv0CIwP9Av8CAAP8AiQDAAMkAyUDAAMlAwIDugIFA/4CAgMlAyYD1wIEAycD2AIoAwYDvAIJAwUDwAIpA9gCKAPYAikDKgMIA9cCwAILAykDKwMIAyoDCQMIAysDDAOjAg8D7wIsAw0D7gIsA+8CLAPuAi0DLQPuAhED8ALfAhgD8gLHAhsDFgMuA94C3gIuA+QCLgMeA+QCywLKAi8DLwPKAh4D9AJ6AswC5wIfAzAD5wIwA88C9wIxA7cC7AIyAzMDMgPsAukC0AL6AjQDNAP6AjUD0QI2A+oC7AI3A/wCNQP6Av4C6gI2A9MCNgM4A9MCNwMkA/wCOQMjA/8CJAM6AzsDJAM7AyUD/gIFAzwDOAM9A9MCJQM7AyYDOQP/AgEDPQMHA9MCPgMBAwMDPgM5AwED1wInAyoDBQMJAz8DvQIHA0ADvQJAAwoDCQMrA0EDPwMJA0EDCgNAA0IDCwMKA0MDCgNCA0MDKQMLA0MDDgMMA0QDDwNFAwwDDwMSA0YDRANHAw4DRQNEAwwDEAMNA0gDSAMNAywDDgNHA90CEQMTA0kDSgNGAxIDEgMVA0oDSQMTA/AC3QJHAxcDFAMQAxYDGANJA/ACSwMYA+EC4gIZA0wD8gJLA+ECTAMaA+ICGwNNA/ICGgNNAxsD8QIcAxUDFQMcAx0DHgMuA04DHgNOAy8DHQPzAk8DTwPzAvQCzAKaAlAD+AJRAx8DUQMwAx8DzwIwA1IDzwJSA+gC6AJTA5wCMgPpAlQDVQNWA+sCVgPSAusCVQPrAvsCMwNXA+wC7AJXAzcD/gJYAzUD/QIjA1kDIwNaA1kDWAP+AjwDIwM5A1oDOgMkAzcDOwM6A1sDXAM7A1sDXAMmAzsDAgMmA10DAgMnAwQDXQMnAwIDBgNeAwMDXwMDA14DPgMDA18DBQM/AzwDKANeAwYDYAMqAycDKAMpA2EDKgNgA2IDKwMqA2IDYgNBAysDYQMpA0MDRQMPA0YDLANjA0gDZANjAywDLQNkAywDLQMRA2UDSQNlAxEDEANmAxYDZgMQA0gDFwNHA2cDFwNnAxkDGANLA0kDZwNMAxkDaAMWA2YDaQNKAxUDFgNoAy4D8gJNA0sDFQMdA2kDaQMdA2oDHQNPA2oD9gJQA5oCawNQA/YC+AJsA1ED+ALmAmwD5gJtA2wD5gIhA20DUgNuA+gCIANAAvkCbgNTA+gCnAJTA9ECtwJUA+kC/QJvA/sCWQNvA/0CWAM8A3ADcQM6AzcDOANyAz0DcAM8A3MDdAM5Az4DdQNcA1sDdgNdAyYDPAN3A3MDPwN3AzwDeAMHAz0DdgMmA1wDeQNdA3YDYAMnA10DPwN6A3cDQAMHA3gDewNAA3gDKANhA3wDXgMoA3wDPwNBA3oDQgNAA3sDQgN7A30DQgN+A0MDfQN+A0IDQwN+A38DQwN/A2EDRQOAA0QDLQNlA2QDRwNEA4ADRQOBA4ADRgOCA0UDggOBA0UDgANnA0cDRgNKA4IDSQNLA2UDaANmA0gDSwODA2UDTANnA4QDaQOCA0oDGgNMA4QDhQODA0sDSwNNA4UDhQNNAxoDhAOFAxoDLgNoA4YDhgNOAy4DLwNOA4cDhwPLAi8DTwP0AogDiAP0AokDigP1AssC9ALMAokDzQKKA7ACigPNAvUCMANRA4sDVgP5AtIC0QJTA4wDjQM3A1cDjQOOAzcDjgNxAzcDWgM5A48DjwM5A3QDOgNxA1sDdQNbA3EDXQN5A2ADdAM+A5ADXAN1A5EDQQNiA5IDYgOTA5IDkgN6A0EDfAOUA14DXwNeA5QDkAM+A18DhANnA5UDgAOVA2cDggNpA5YDSAOXA2gDYwOXA0gDZAOXA2MDZQOYA2QDgwOYA2UDgQOZA4ADlgOZA4EDggOWA4EDZAOYA5cDhQOEA5UDmQOVA4ADmgOXA5gDlQObA4UDnAObA5UDaAOXA4YDhgOXA50DmwOYA4MDhQObA4MDlgNpA54DaQNqA54DnwNOA4YDagOgA54DagNPA6ADigPLAocDzAJQA4kDsAKKA6EDsAKhA7UCawP2AiADUQOiA4sDogOjA4sDUQNsA6IDiwOjAzADMAOjA1IDtwIxA1QDMwOkA1cD+wKlA1UDpgNvA1kDWgOmA1kDjwOmA1oDcQOOA6cDpwOoA3EDcQOoA3UDeQOpA2ADqQOqA2ADkAOrA3QDrAN1A6gDqQN5A60DqgNiA2ADqgOTA2IDYQN/A64DfANhA64DfAOuA68DfAOvA5QDdQOsA5EDdgOwA3kDeQOwA60DsQNfA5QDkANfA7EDlQOZA5wDmgOdA5cDsgOaA5gDmwOyA5gDswOcA5kDlgOzA5kDlgOeA7MDnQOfA4YDtAOyA5sDnAO0A5sDngO1A7MDTgOfA4cDngOgA7UDtAO2A7IDTwOIA6ADtgO3A7IDuAO2A7QDtQKhA/cCuQOiA7oDowOiA7kDbQO6A2wDogNsA7oDbQMhA7sDIQN9ArwDfQIiA7wDpAMzAzIDvQOlA/sCbwO9A/sCNgO+AzgDdAO/A48DeAM9A8ADeAPAA3sDqgPBA5MDkwPBA5IDfQPCA34DfgPDA38DdAOrA78DrwOuA8QDxQOsA6gDrQOwA8YDlAOvA8QDqwOQA8cDrAPFA8gDkQOsA8gDyQN2A1wDygOUA8QDywOQA7EDxwOQA8sDXAORA8kDsAN2A8kDsQOUA8wDnwOdA80DnQOaA80DzQOaA84DzwOcA9ADnAOzA9AD0AOzA7UDzgOaA7IDtAOcA9ED0QOcA88D0QPSA7QDiAOJA6ADsgO3A84DtwPTA84DuAO0A9QD1AO0A9IDiQNQA9UD1QNQA2sD1gPTA7cD1APXA7gDtgO6A7cDuAO5A7YDuQO6A7YD1wO5A7gDtwO6A9YDugO7A9YD1wOjA7kDuwO6A20DowPXA1ID1wPYA1IDUgPYA24DuwMhA9kD2QMhA7wDbgPYA1MDIgPQAjQDMgNUA6QDVgNVA9oD2wO+AzYDNQNYA9wD3QNYA3ADcgPeAz0D3wOnA44D4ANzA3cDqQPhA+IDqgOpA+IDwgN9A+MDfgPCA8MDfwPDA+QDpwPlA6gDqQPmA+EDqQOtA+YDrQPnA+YDqAPlA8UD5wOtA8YD6AOrA8cDkQPIA+kD6QPJA5EDzAOUA8oD6gOHA58DnwPNA+oDhwPrA4oDhwPqA+sDzgPsA80D0QPPA+0D6wOhA4oDzgPTA+wD0wPWA+4D0gPvA9QD1APvA9cD1gO7A+4D7wPYA9cD2QPuA7sD2APwA1MD8QP5AlYD8QNWA9oDjAM2A9ECvgNyAzgD8gOOA40DjgPyA98DjwPzA6YD8wOPA/QDjwO/A/QDpwPfA/UD9gN6A5ID5AOuA38DpwP1A+UDqwP3A78DxAOuA/gD6AP3A6sDxAP4A/kDygPEA/kD+gPFA+UD5wPGA7ADyAPFA/oDyQP7A7AD5wOwA/sDygP5A/wDygP8A8wD/QPoA8cD+gP+A8gD6QPIA/4D/wPHA8sD/QPHA/8DAASxA8wD7AMBBM0DoAPQA7UDoAMCBNADiQMCBKADiQPVAwIE1QNrAwME9wKhAwQEawMgAwME0wPuAwUE7wMGBNgD2QMFBO4DBgTwA9gDMQMHBFQD2gNVA6UDjAPbAzYDNAM1AwgECAQ1A9wD3gPAAz0D9gN3A3oDwAMJBHsD4wN9A3sDCgThA+YD9AO/AwsECwS/A/cDDATlA/UD5gMNBAoEDgT4A64D5gPnAw0E9wPoAw8EDAQQBOUD5QMQBPoD/QMPBOgD5wP7AxEE5wMRBA0E+gMQBBIEEgQTBPoD/gP6AxMEyQMUBPsDFQTJA+kDFATJAxUEFgTMA/wDFgQABMwDywOxAwAE6gMXBOsDzQMXBOoDzQMBBBcEGATtA88D0AMYBM8D0AMZBBgE0AMCBBkEGgShA+sD7AMbBAEEoQMaBAQE0QMcBNID0QPtAxwEHQTsA9MDBAQeBPcCBQQdBNMD7wPSAxwEAwQgA/kC9wIeBDED8AOMA1MDVwOkAx8EIASNA1cDpgMhBG8D3ANYA90DIgTeA3IDIwR3A/YD4AN3AyMEwQP2A5IDrgPkAw4EDgQkBPgD9wMPBAsEJQT5A/gDEQQmBA0E/AP5AyUEDwT9AycE/AMlBCgE+wMUBBEEKAQWBPwDJwT9AykEKQT9A/8D/gMVBOkD6wMXBCoEKgQXBCsEFwQBBCsE6wMqBBoELAQZBAIEAgTVAywEHQQbBOwDAwQsBNUDLQQsBAMELQQDBPkC7wMcBAYEBQTZAy4E2QO8Ay4EHgQHBDEDLwS8AyIDMASMA/ADBwQxBFQDVAMxBKQDbwMhBL0DvgMiBHIDcANzA+AD3wMyBPUDCQQzBHsDewMzBOMD4QM0BOID9QM1BAwEDQQmBAoEJAQlBPgDNgQlBCQEEAQMBDcEOAQQBDcEEAQ4BBIEEQQ5BCYEEwQSBDgEOgQTBDgEEwQ7BP4DEQQUBDwEKQT/Az0E/gM7BBUEPgQUBBUEGAQZBD8ELAQ/BBkE7QNABBwEBAQaBEEEBARBBB4EpgPzA0IEMgTfA/IDqgPiA0ME9gPBA0QEwgPjA0UEwgNFBMMDRgThAwoEDAQ1BEcESAQKBCYEDwRJBAsEDARHBDcESQQPBEoEJgRLBEgEJgQ5BEsESgQnBEwESgQPBCcETQQoBCUEOQQRBDwEKARNBE4EKQRMBCcEEwQ6BDsEOgRPBDsEFgQoBE4EUARMBCkEPgQ8BBQEAAQWBE4EKQQ9BFEEUQRQBCkEUgTLAwAE/wPLA1IEPQT/A1IEKgQrBFMEVAQYBD8EGgQqBFUEVgRVBCoEUwRWBCoEKwQBBFMEAQQbBFMEQATtA1QEVATtAxgEVwRUBD8EPwQsBFcEWAQbBB0EGgRZBEEEWQQaBFUEHQRaBFgEQARbBBwELAQtBFwEHQQFBFoEWgQFBF0EHARbBAYEXQQFBC4EQQQHBB4ELQT5AvEDLwQuBLwD8QPaA14EHwSkAzEE2gOlA14EXwQiAzQDvQNgBKUDNAMIBF8EYQTAA94DwQOqA0MERQTjAzMEJAQOBGIENwRHBGMENgRNBCUEZAQ6BDgETwQ6BGQEOwRPBGUEFQQ7BGYEPgQVBGYEZwQ+BGYEaAQABE4EUgQABGgEGwRYBFMELARpBFcELARcBGkEBgRbBGoEBgRqBPADLQTxA2sEXgRrBPEDpQNgBF4EbAS+A9sDcAPgA90DIgRhBN4D4AMjBG0ENARuBOID4gNuBEMESARLBG8EcARNBDYENwRjBHEENwRxBDgESgRMBHIEcQRkBDgETgRNBHMEdARyBEwEUAR0BEwEdQRPBGQETgRzBHYETgR2BHcEdwRoBE4EeARlBE8EZQRmBDsEeQRSBGgEVQRWBHoEegRWBFMEWAR6BFMEWwRABHsEQAR8BHsEVAR8BEAEfQR8BFQEVwR9BFQEVQR+BFkEegR+BFUEVwRpBH0EXAR/BGkEMATwA2oEfwRcBC0EQQQxBAcELQRrBH8EvgOABCIEwQNDBEQE9QOBBDUEggQKBEgECwRJBIMETQRwBIQESwQ5BIUETQSEBHMEPASGBDkEhgSFBDkEPAQ+BIcEPASHBIYETwR1BHgEZwSHBD4EiAR0BFAEUARRBIgEZQR4BIkEiQRmBGUEUQQ9BIoEigQ9BFIEWASLBHoEWASMBIsEfASNBHsEfgR6BI4EiwSOBHoEWgSMBFgEWgRdBIwEWwR7BGoEfQRpBHwEXQQuBI8EQQRZBJAEfgSQBFkELwSPBC4EMQRBBJAEawSRBH8EawReBJEEMQSQBB8ELwQiA18EkgRXAx8EkwTAA2EE8wP0A5QEMgSBBPUD9AMLBIMEcQRjBJUEcQSVBJYEcQSWBGQEdQRkBJYElgSXBHUEcwSEBHYEmAR1BJcEdQSYBHgEZwSZBIcEdwR2BJoEaAR3BJoEZgSbBGcEeQSaBJwEeQRoBJoEUQSKBIgEigSdBIgEjASeBIsEaQSfBHwEaQSgBJ8EfwSgBGkEjgSQBH4EfwSRBKAEMAShBIwDkQReBGAEogQfBJAEjAOhBNsDIARXA5IEbASABL4DowTyA40D3QPgA6QEbQSkBOADbQQjBPYDwAOTBAkERARDBKUEpQSmBEQE9gNEBKYEMwSnBKgERQQzBKgERQSoBMMDlAT0A4MERgQKBKkEqQQKBIIEqgSEBHAESgRyBKsEdASsBHIEhQSGBK0EhASuBHYErAR0BK8ErwR0BIgEiASwBK8EmASxBHgEmwSZBGcEnQSwBIgEiwSeBLIEfASzBI0EiwSyBI4EXQS0BIwEjwS0BF0EagS1BLYEtQRqBHsEnwSzBHwEjgSyBLcEMARqBLYEjgS3BJAEtwSiBJAEIQSmA0IECQS4BDMEMwS4BKcEuQRvBEsErASrBHIEugS7BIQEhAS7BK4EhgSHBLwErgSaBHYElwSxBJgEmQS9BIcEhwS9BLwEvgSaBK4EnASaBL4EeASxBL8EnAS+BMAEnQTBBLAEiQR4BL8EvwTCBIkEwgRmBIkEngSMBMMEjAS0BMMEMAS2BKEEoATEBJ8EkQTEBKAEkQRgBMQEvQMhBMUE3APdA8YE3QOkBMYExwQyBPIDpgRtBPYDkwS4BAkEQwRuBKUEwwOoBMgEyQRLBIUEhASqBLoErQSGBMoEhgS8BMoErASvBMsElwTMBLEEsATLBK8EmQSbBL0EvwSxBM0EnATABM4EeQScBM4EzwSbBGYE0ARSBHkEigRSBNEE0QRSBNAEnQSKBNEEsgSeBNIE0gSeBMMEtQR7BNMEjQTTBHsEjQSzBNMEswTUBNMEsgTVBLcE8gOjBMcEpgTWBG0E1gSkBG0E5APDA8gEYgQOBNcEJARiBNgESwTJBLkE2QSXBJYElwTZBMwErgTaBL4EvQTbBLwEzQSxBNwE3ASxBMwEwAS+BNoEsATBBMsEwQTdBMsEzwTeBJsEnQTRBMEEZgTCBM8E0AR5BM4E1QSyBNIEtwTVBN8EnwTUBLME1ASfBOAE3wSiBLcEnwTEBOAE3wSSBKIEkgQfBKIEYAThBMQEvQPhBGAE4gRsBNsDvQPFBOEE4wQiBIAE5AQiBOMEQgTzA+UEpATWBMYEIgTkBGEE5ASTBGEERgQ0BOEDyATXBOQDDgTkA9cE5gQ1BIEEyQSFBK0EqwSsBOcErATLBOgE6QTKBLwEvATbBOkEvQSbBNsEwATaBOoEmwTeBOsEmwTrBNsE7ATdBMEEzQTtBL8E0QTsBMEE0ATuBNEE7wTRBO4E8ATTBPEE0gTDBPIEtATyBMME8wS1BPAE0wTwBLUE1ATxBNMEtASPBPIEtQTzBLYEjwQvBPQEtgT1BKEE4ATEBOEEXwT0BC8EoQT1BNsD9QTiBNsDXwQIBPYECATcA/YE9gTcA8YEQgTFBCEEjQMgBKMExgT3BPgE9wTGBNYE+QT3BNYE+gSTBOQE+QSmBPsE1gSmBPkEuASTBPoE/AS4BPoEgQQyBP0EbgT+BP8EpQRuBP8E/wT7BKUEpgSlBPsE/ASnBLgEqASnBPwENQTmBEcE2gSuBAAF6ATLBAEFywTdBAEFwATqBM4E3AQCBc0EAgUDBc0EzQQDBe0EzwQEBd4EvwTtBMIEwgQFBc8EBQUEBc8E0gTyBAYF0gQGBdUE8wQHBbYE1QQIBd8EtgQHBfUEgAQJBeME+AT3BAoFCgX3BAsF9wT5BAsFDAULBfkEDQX6BOME+gTkBOME+QT7BAwFMgTHBP0EqAT8BA4FDgUPBagEDwXIBKgE/gRuBBAFEAVuBDQENgQkBNgEEQXpBNsE6AQBBRIFzAQTBdwE2gQABRQFFAXqBNoE2wTrBBEF3AQTBQIFAQXdBBUF3QTsBBUFFgXOBOoEzgQWBdAE0QQXBewE1QQGBQgFBgUYBQgFBgUZBRgF8gQZBQYF8AQaBfME8QQaBfAE8QQbBRoF8gQcBRkFHAXyBI8E1AQbBfEEHQUcBY8E4AQeBdQE1AQeBRsFHwXfBAgFHQWPBPQEHwWSBN8E4QQgBeAEXwT2BPQE4QTFBCAFxgQhBfYExgT4BCEFgAQiBQkF4wQJBSMFDQXjBCMFIwUkBQ0FCwUlBQoFCwUMBSUFJAX6BA0FDAUmBSUFDgX6BCQFJwUmBf4E/wT+BCYF+wT/BCYFDAX7BCYFDgX8BPoEyAQPBSgFEAU0BEYEyAQoBdcE5wSsBOgE2QQpBcwEzAQpBRMFEQXrBCoFAQUVBRIFKwUCBRMF6wTeBCoF7AQsBRUFAwUCBSsFFwUsBewE0AQWBS0FLQXuBNAEBQXCBO0E8wQaBS4FCAUYBS8FLgUwBfMEGwUxBRoF8wQwBQcFMgUfBQgFLwUyBQgFBwUwBTMFBwUzBfUE4AQgBR4FNAUgBJIEbAQiBYAEIwU1BSQFCgUlBTYFJwU2BSYFJQUmBTYFNQUOBSQFDwUOBTUFJwX+BBAFNwViBNcE2AQ4BTYESgQ5BUkElQRjBDoFOwW7BLoEPAWWBJUEPQWuBLsEPQUABa4E6QQRBT4FPwUUBQAFPgURBUAFKQVBBRMFEQUqBUAFEgUVBUIFKwUTBUEFQwXqBBQFAwUrBUQFBAVFBd4EKgXeBEUF7QQDBUYF0QTvBBcF7wRHBRcFSAUYBUkFGAUZBUkFSQUZBRwFLgUaBUoFSgUaBUsFGgUxBUsFGAVIBS8FHgVMBRsFGwVMBTEFHwUyBU0FHgVOBUwFIAVOBR4FHwVNBZIEHQX0BE8FMwVQBfUEkgRNBTQF9QRQBeIE9AT2BE8FTwX2BCEF4gRQBWwEUAUiBWwENAWjBCAECgVRBfgEIQX4BFEFIgVSBQkFQgRTBcUECQVSBSMFQgTlBFMFVAVVBTYFCgU2BVUFNgUnBVQFNQVWBQ8FVAUnBRAF8wOUBOUEDwVWBSgFVwWDBEkEWAU2BDgFWAVwBDYEPAWVBDoFWQWtBMoEWgWWBDwFlgRaBdkE2QRaBSkFFAVbBUMFQwUWBeoEFQUsBUIFRAUrBVwFRwUsBRcFRgUFBe0ELQVdBe4ESQVeBUgFSQUcBV8FMAUuBWAFYAUuBUoFSwUxBUwFLwVIBTIFMgVIBWEFYgVfBRwFHAUdBWIFTQUyBWEFYAUzBTAFTwViBR0FIAVjBU4FYwUgBcUExQRTBWMFUQUKBVUFUgVkBSMFZAU1BSMF2ARiBDcFSARvBIIEOQVKBKsEZQVZBekE6QRZBcoEZgUpBVoF6ARnBWgF6AQSBWcFEgVCBWcFQQVcBSsFQAUqBWkFQgUsBWoFawUWBUMFFgVrBS0FRQVsBSoFLAVtBWoFRwVtBSwFAwVEBUYFSQVfBV4FYAVKBW4FbwVKBUsFSwVMBW8FSAVeBWEFbwVMBXAFcQVNBWEFYgVyBV8FYgVPBXIFTAVOBXAFMwVzBVAFcwUzBWAFTgV0BXAFTQVxBTQFTwUhBXIFYwV0BU4FcgVRBXUFcgUhBVEFUAVzBSIFUgUiBXMFVQV1BVEFdgWjBDQFdwVVBVQFeAU1BWQFVAV5BXcFeAVWBTUFVgV4BXoFeQVUBRAFVgV6BSgFEAVGBHsFKAV6BdcEAAU9BT8FZgV8BSkFZwVCBX0FKQV8BUEFQAVpBX4FXAVBBX8FXAWABUQFbAVpBSoFLQVrBYEFRAWCBUYFBQWDBQQFbQVHBYQFhQVGBYIFBQVGBYMFgwVGBYUFhgXvBO4ERwXvBIYFhwVeBV8FSgVvBW4FiAVuBW8FYQWJBXEFXgWJBWEFXwWKBYcFigVfBYsFcgWLBV8FcgV1BYsFjAVSBXMFNAVxBY0FdQWOBYsFjAVkBVIFYwWPBXQFjQV2BTQFdQVVBY4FZAWMBZAFjwVjBVMFdwWOBVUFkAV4BWQFowR2BccEewV5BRAFRgSpBHsFegU3BdcEkQWBBP0EVwWUBIME5gSBBJEFkgVvBLkE6ARoBecEkwXpBD4FQQV8BX8FQwVbBZQFlAWVBUMFQwWVBWsFgQVrBZUFbQWWBWoFRAWABZcFbQWEBZYFmAVEBZcFRAWYBYIFgwWZBQQFBAWZBZoFBAWaBUUFmwVdBYEFgQVdBS0FiQVeBZwFnAVeBYcFYAVuBZ0FbgWIBZ0FnAWHBZ4FigWeBYcFcwVgBZ8FnQWfBWAFcAWgBW8FcAWhBaAFiQWiBXEFjAVzBZ8FdAWhBXAFogWNBXEFiwWOBYoFdAWPBaEFjgV3BaMFUwWkBY8FkAWlBXgFeQWjBXcF5QSkBVMFpgWkBeUExwR2BacFpQV6BXgFqAWpBIIEVwVJBDkFRwTmBKkFyQStBKoFOwU9BbsEZwWrBWgFfgVpBawFfQVCBa0FXAV/BYAFfwWuBYAFQgVqBa0FaQVsBawFRQWaBa8FRQWvBWwFsAWBBZUFmwWBBbAFggWYBbEFRwWGBYQFhQWCBbEFXQWyBe4E7gSyBYYFswWJBZwFiQWzBaIFngW0BZwFtQW0BZ4FigW1BZ4FigWOBbUFtgWdBYgFbwW2BYgFjAWfBZAFtwWhBY8FogW4BY0FowW5BbUFjgWjBbUFugWQBZ8FpAW3BY8FjQW4BXYFdgW4BbsFugWlBZAFdgW7BacFpQW8BXoFegW8BTcFpgXlBJQE/QSnBZEFpwX9BMcEewWpBKgFkgWCBG8EvQW+Bb8FYwRHBKkFWAXABXAEwQXCBcMFwAWqBHAEwgXEBcUFwwXCBcUFxgXHBb8FvQW/BcgFyAXJBb0FwAW6BKoEwwXFBcoFyAW/BccFyAXHBcsFyQXIBcsFxQXEBcwFygXFBcwFzAXEBc0FzgXNBcQFyQXLBc8F0AXMBc0FWgXRBWYFqwVnBdIFZwV9BdIF0gV9Ba0FfAVmBX8FrQVqBdMF1AWVBZQFagWWBdMFbAWvBawFsAWVBdQFhgXVBYQFnAXWBbMF1gXXBbMFtAXWBZwFnwWdBdgFtgXYBZ0FoAW2BW8FogWzBbgFtQW5BbQF2AW6BZ8FtwWgBaEFeQXZBbkFowV5BbkFvAWlBboF2gWkBaYFpwW7BdsF2QV5BdwFeQV7BdwF3AV7BagF3QWmBZQE3QWUBFcF3gXfBcEF4AXeBcEFvgXhBb8FvwXhBcYF3wXiBcIFwQXfBcIFvQXjBb4F5AXjBb0F4AXBBcMFwgXiBcQF4AXDBeUF4gXmBcQFyQSSBbkE5wXEBeYF5QXDBcoFvQXJBeQFyQXoBeQF6QW6BMAF6gU8BToF5QXKBesF7AXHBcYF7QWrBOcE6wXKBe4F7wXEBecF8AXHBewFxwXwBcsFxAXvBc4F6AXJBfEFygXMBdAF0AXuBcoF8QXJBc8F8gXRBVoFywXwBfMFzwXLBfMF9AXOBe8FzQXOBfUF0AXNBfUF9gXxBc8F9wVmBdEF9QXOBfgF9QX5BdAFQAX6BT4F0gWtBfsFrQX8BfsF/QV/BfcF9wV/BWYFrgV/Bf0F/AWtBdMFfgWsBf4FrgWXBYAFhAXVBZYFmQX/BZoFmgX/BQAGmgUABq8FgwWFBQEGAgabBQMGAgZdBZsFBAaGBbIFBQbWBbQFtAW5BQUGtwUGBqAFuAUHBrsFswUHBrgFtwUIBgYGBwYJBrsFBQa5BdkFCga6BdgFpAUIBrcFpAXaBQgG2wW7BQkGCga8BboFCwbfBd4FDAYNBr4FvgUOBgwGvAUKBg8G2gWmBd0FvgUNBuEFDga+BeMF3AWoBRAGvAUPBjcFkQWnBdsFNwUPBtgEEQYSBt8FqAWCBBAG3wUSBuIF4wXkBQ4G4QUTBsYFxgUTBhQG4gUSBuYFFQbgBeUFFQblBRYGqgWSBckE6AUXBuQFGAbGBRQG6wUWBuUFxgUYBuwFGQYXBugF7wXnBRoGGwbnBGgFGwZoBasF6AXxBRkGGgb0Be8F8AXsBRwG8QUdBhkGHgarBdIFHgbSBfsFHwbRBSAG8AUcBiEG8AUhBvMFHQbxBfYF9wUfBvYF9wXRBR8GzgX0BfgFIgbQBfkF7gXQBSIG8wUjBs8F9gXPBSMG9AUkBvgF/AUkBvsF+AUkBvwFIwbzBSUGJQbzBSEG9gUjBv0F9wX2Bf0F+AX8BSYG9QX4BSYGJgb5BfUFJwaUBVsFIwYoBv0F/QUoBq4F/AXTBSkGKQYmBvwFKAYqBq4FKgaXBa4FKwaXBSoG1AUsBrAF/gWsBS0GrAWvBS0G0wWWBS4GrwUABi0GLwawBSwGMAawBS8GmwUwBgMGsAUwBpsFMQaxBZgFAgayBV0FtgWgBTIGswUzBgcGMwazBdcF1gU0BtcFBQY0BtYFtgU1BtgFNQYKBtgFMgY1BrYFBgYyBqAFBQY2BjQG2QU2BgUGNwYRBt8FCwY3Bt8FOAYLBt4FDQY5BuEF4QU5BhMG2QXcBTYG2gU6BggG4AU4Bt4FFQY4BuAFCQY7BtsFDgbkBTwG2AQPBjgFPQbdBVcFggQ+BhAGPQZXBTkFFAYTBj8GkgU+BoIEFgZABhUGQQYUBj8GQgbmBRIGQwZABhYGRAY5BasEqQU6BWMEPAbkBRcG5gVCBucFQwYWBkUGGAYUBkEGFgbrBUUGWgU8BfIFRgYaBucF6wVHBkUGSAYbBqsF0QVJBiAG0QXyBUkGSAarBR4G7gVHBusFGAZKBuwF7AVKBhwG+wVLBh4G9AUaBkwGTAZLBvsFHwYdBvYFJAZMBvsFTAYkBvQFIgZHBu4F+gVABX4FFAVNBlsFIQYcBk4G+QUmBk8GJQYhBk4GIwYlBigGJgYpBk8GlAVQBtQF0wUuBikGlwUrBpgFAAZRBi0GlgVSBi4GlgXVBVIGAAb/BVMGsQVUBoUFmQWDBQEG/wWZBQEGNwYLBlUGVQYLBlYGVwZYBg0GVgYLBjgGVwYNBgwGWQZXBgwGDQZaBjkGWwYRBjcGDAYOBlkGFQZcBjgGEQZbBhIGDgY8BlkGXQYzBtcFNAZdBtcFXgY7BgkGBwZeBgkGEwY5Bj8G3AVfBjYGNQZgBgoGYAYPBgoG3AUQBl8GYQYPBmAGOgbaBd0FkQXbBWIGYgbbBTsGEAZjBl8G3QU9BjoGDwZhBmQGXAYVBkAGDwZkBjgFkQViBuYEEAY+BmMGZAZYBTgF5gRiBqkFQQY/BmUG6QU7BboEZgYYBkEG7QXnBBsGZwYXBhkGaAZlBekEGQYdBmcGaQZnBh0GSQZqBiAGZgZKBhgGaQYdBh8GagZpBiAGIAZpBh8GRgZLBkwGRgZMBhoGkwU+BfoF+gV+BWsGTQYnBlsFSgZsBhwGJwZtBpQFHAZsBk4GbgYiBvkFTwZuBvkFJQZOBigGbgZPBikGKgYoBm8GKgZwBisGcQb+BS0GLAbUBXIGLQZRBnEGmAUrBnAGcwaYBXAGmAVzBjEGdAYABlMGsQUxBlQGdQaGBQQGAQaFBVQGAwYwBnYGdgYCBgMGBAayBQIGDQZYBloGdwZbBjcGeAY5BloGXAZ5BjgGegZZBjwGEgZbBnsGMwZ8BgcGNAZ9Bl0GNAY2Bn0GNQYyBmAGfgZgBjIGBgZ+BjIGfwYGBggGOQaABj8GegY8BoEGfAZeBgcGNgZfBn0GOgZ/BggGggZ/BjoGOgY9BoIGewZCBhIGXAZABoMGZAZhBoQGgwZABoUGgAZlBj8GgQY8BoYGQAZDBoUGZQaHBkEGhQZDBogGPAYXBoYGhwaJBkEGRAarBO0FhgYXBmcGrQRZBaoFRgbnBYoGQQaJBmYGQwZFBogGiAZFBosGPAVJBvIFPQWMBj8FSAYeBo0GjgaNBksGSwaNBh4GRgaOBksGjwZmBokGZgaPBkoGRQZHBosGRwaQBosGSgaPBmwGRwYiBpAGkQaQBiIGlAVtBlAGbgaRBiIGTgZsBpIGKAZOBm8GKgZvBnAGkwZuBikGLgaTBikGlAaTBi4GcQZRBpUGcgaWBiwGlgaXBiwGLgZSBpQGAAaYBlEGLAaXBi8GdAaYBgAGmQYvBpcGLwaZBjAGmQaaBjAG1QWGBXUGdAZTBpsGMAaaBnYGAQacBv8FUwb/BZwGnAabBlMGVAadBgEGngYCBnYGngYEBgIGnwagBlgGVwafBlgGVQZ3BjcGoQZXBlkGOAaiBlYGeQaiBjgGgAZ4BqMGeAaABjkGgwakBlwGMwalBnwGXQalBjMGfQamBl0GfQZfBqYGXwZjBqYGYQZgBoQGOwanBmIGpgZjBqgGPQapBoIGYwY+BqgGqQY9BqoGYganBqsGqQViBqsGZAasBlgFrQaqBj0GrQY9BjkFPgaSBa4GWAWsBsAFrQY5BUQGqQWrBjoFqgWuBpIFrwaJBocGQgaKBucFRAbtBbAGsQY9BTsFiAaLBrIGswZpBmoGSQazBmoGiQa0Bo8G6QSTBWgGtQY/BYwGtAa2Bo8GtwZsBo8GTgaSBm8GuAZuBpMGuQZwBm8GUQaYBpUGdQa6BtUFUgbVBboGmgaZBrsGVAYxBrwGnQa9BgEGnAYBBr0GvgaaBrsGdgaaBr4Gnga/BgQGvwZ1BgQGwAZVBlYGogbABlYGoQafBlcGwQbCBloGwQZaBlgGwwZ3BsQGWgbCBngGewZbBsMGwwZbBncGeQZcBqQGxQZ6BoEGowbGBoAGxwbIBnsGgAbGBmUGQgZ7BsgGfgYGBskGBgZ/BskGygalBl0GpgbKBl0GZQbGBocGOwbLBqcGOwZeBssGhAZgBn4GqAbKBqYGzAaFBogGZAaEBs0GgQaGBs4GZAbNBqwGxgavBocGPgauBqgGrQZEBs8GrAbpBcAFQgbIBooGqgXQBq4GqgVZBdAGRAawBs8GrwbRBokGPAXqBdIGZwbTBoYGaQbTBmcGPAXSBkkG1AbtBdUG1QbtBRsGRgaKBtYG1QYbBtcGiQbRBrQG1wYbBkgG1gbYBo4G1gaOBkYGSQbZBrMGsQaMBj0FSAaNBtcGjQbYBtcGjgbYBo0GPwW1BhQFiwbaBrIGiwaQBtoG2wbaBpAG3AaPBrYGjwbcBrcGkAaRBtsG2waRBt0GbAa3BpIG3gbdBpEGuAaRBm4Gkga5Bm8GlgbfBpcGcwZwBrkGugaUBlIGmAZ0BuAG4QYxBnMGMQbhBrwG4AZ0BpsGmQaXBrsG4AabBuIG4gabBpwGvga7BuMGvwaeBuQGoAbBBlgGeAbCBuUGoQZZBuYGWQZ6BuYG5wZ7BsMG6AZ5BqQG5gZ6BsUGowZ4BukG6QbqBqMGpAaDBusG6waDBswGgwaFBswG6gbGBqMG7AZeBnwGfgbtBoQGfwaCBskGywZeBuwGpQbsBnwGhAbtBs0GqQbuBskGqQbJBoIGiAbvBswGywbwBqcGqAbxBsoGxgbyBq8GpwbwBvMGpwbzBqsGrgbxBqgGzQb0BqwGrAb0BukFiAayBu8GzgaGBvUG9gbvBrIGrwbyBtEGsAbtBdQGaQazBtMGSQbSBvcG9wbZBkkG0Qb4BrQG2gb2BrIG+Qb2BtoG+QbaBvoGtAb4BrYG+wa2BvgG2gbbBvoG+gbbBvwG/Qa3BtwG/gaSBrcGuAbeBpEG/waSBv4Gkgb/BrkGkwYAB7gGlAa6BpMGugYAB5MGuwaXBgEHuwYBBwIH4wa7BgIHdQYDB7oGBAeeBnYGBQdUBrwGBQedBlQGvgYEB3YGBgegBp8GwAYHB1UGnwahBgYHBwfEBncGVQYHB3cG6AYIB6IGeQboBqIGeAblBukGCQfGBuoGxQaBBgoHCwfIBscGCgeBBgwHDAeBBs4GDAfOBg0HCwcOB8gGCQfyBsYGfgbJBg8HpQbKBhAHDwftBn4GywbsBvAGDQfOBvUGEAfKBvEG7QYRB80GqQYSB+4GqQaqBhIHyAYOBxMHFAfxBq4G9AbNBhEHrQYSB6oG0AYUB64GqwbqBToFigbIBhMHhgbTBvUG9AaxBukFigYTB9YG8gYVB9EG0AZZBRYHsQY7BekF2AbWBhcHGAfTBtkG2QbTBrMG9wYYB9kG0QYVB/gG+wbcBrYG2wbdBvwGGQf+BXEG/Qb+BrcGGgfdBt4GuAYaB94GAAcaB7gGlQaYBhsHlwbfBgEHuQYcB3MGmAbgBh0HcwYcB+EGHQfgBh4H4AbiBh4H4wYCBx8H4wYfB74GHgfiBiAHvgYfByEHIgd1Br8G4gacBiAHIAecBr0GBAe+BiEHBAfkBp4GvQadBiMHBgckB6AGwgbBBiUH5QYmB+kGJwfpBiYH6QYnB+oG5wbHBnsGJwcJB+oGzAbvBigHKQcoB+8GCwcqBw4HDQf1BisHEAcsB6UG8AbsBi0H7QYuBxEHLgftBg8H8QYUBxAHLwcrB/UG0AYwBxQHEQcxB/QGrQYyBxIH8wbqBasGrQbPBjIHMgfPBrAG9QbTBi8HFgcwB9AG7wb2BikH9AYxB7EG1gYTBzMHFwfWBjMHFwfXBtgGFgdZBWUFFAW1Bk0G+AY0B/sG+wY1B9wGNQf9BtwGNgf8Bt0G3QY3BzYHOAf+Bv0G3QYaBzcHOQf+BjgH/gY5B/8GGweYBjoHuQb/BhwHmAYdBzoHOwcCBwEHHQceBzwHAgc7Bx8HHwc7Bz0HPAcgBz4HHgcgBzwHIgc/B3UGAwd1Bj8HvQZAByAHPgcgB0AHIQcfB0EHBQcjB50GQgclB8EGoAZCB8EGJAdCB6AGQwcHB8AGRAdDB8AGogZFB8AGBgehBkYHoQbmBkYHxAZHB8MG5QZIB0kHSAflBsIG6AZKBwgHSgfoBksHTAcmB+UG6AakBksH5gbFBk0HpAbrBksHxQYKB00HCQdOB/IGTwcMB1AHTgdRB/IGDAcNB1AHUAcNB1IHDQcrB1IHKgdTBw4HUgcrB1QHpQYsB+wGVQcPB8kGyQbuBlUHDgdTBxMHEAdWBywHEAcUB1YHVAcrB1cH8AYtB/MGUwczBxMHLwdXBysHVgcUBzAHLgdYBxEHWAcxBxEH8gZRBxUH6gXzBlkHWQfzBi0H0gbqBVkHLwfTBhgH0gZZB1oHsQYxB1sHWgf3BtIG1AbVBlwH1QbXBl0HXAfVBl0HFwddB9cGaAYWB2UF9gb5Bl4H+Qb6Bl8H+gb8Bl8HNAc1B/sGNgdfB/wG1AVgB3IGNQdhB/0G/QZhBzgHNwcaB2IHGgcAB2IHYwdiBwAHAAe6BmQHAAdkB2MHHAf/BmUHugYDB2QHPQdmBx8HvAbhBmcHZwcFB7wGZgdBBx8HvQZoB0AHQQdpByEHaQcEByEH5AZqB78GagciB78GaAe9BiMHBAdpB2sH5AYEB2sHQwdsBwcHRQdEB8AGRwcHB2wHJQdIB8IGBwdHB8QGogYIB0UHRgfmBk0HbQcIB0oH5QZJB0wHSwfrBm4HKAduB+sG5wZvB8cG6wbMBigHJwdOBwkHxwZvBwsHbwdwBwsHCwdwByoHKAcpB3EHcgcqB3MHcQcpB3QHKgdyB1MHUwdyB3UHLQfsBnYHdwd2B+wGLAd3B+wGLgcPB3gHVQd4Bw8H7gZ5B1UHeAdYBy4H7gYSB3oHewczB1MHMgd6BxIHfAdWBzAHMgd9B3oHMwd7BxcHWAdbBzEHMgewBn0HLwcYB34HfgcYB38HsAaAB30H1AaAB7AG1AZcB4AHfwcYB/cGWgd/B/cGFgd8BzAHaAZ8BxYHWweBB7EGsQaBB4wGFQeCB/gGbQaDB1AGXwc2B4QHNweEBzYHcQaVBoUHOAdhB4YHOAeGBzkHhwf/BjkHZQf/BocHOgcdB4gHHAdlB+EGPAeJBx0H4QZlB2cHAwc/B4oHZAcDB4oHZgc9BzsHPAc+B4kHiQc+B4sHiwc+B0AHQQdmB4wHQQeMB2kHaQeMB40HaweOB+QGjgdqB+QGjwcjBwUHjweQByMHkQcjB5AHaAcjB5EHiwdAB2gHCAeSB0UHkgcIB20HkwfDBkcHkwfnBsMGlAcmB0wHlAcnByYHTQcKB5UHlQcKB5YHlwdOBycHDAeWBwoHlgcMB08HKAdxB5gHcAeZByoHmQdzByoHUAeaB08HmwdRB04HmgdQB5wHmwedB1EHUAdSB5wHUgeeB5wHUgdUB54HdQefB1MHoAd0BykHUwefB6EHVweiB1QHUwehB3sH7gZ6B3kHogdXBy8HLQejB1kHdgejBy0HVgd8BywHLAd8B6QHeAelB1gHFwd7B6YHLwd+B6IHWgdZB6cHowenB1kHWAelB1sHXQcXB6YHWgenB38H9gagBykHpQeoB1sHfAdoBqkHWweoB4EH+AaqBzQHfgX+BasHNAesBzUHNQesB2EHNwetB4QHYgetBzcHOQeGB64HYgevB60HrgeHBzkHYgdjB68HOwcBB7AHHQeJB4gHZgc7B7EHjAdmB7EHjAeyB40HaAezB4sHtAeNB7IHaQeNB7QHaQe0B2sHtQclB7YHtwdDB0QHuAe3B0UHRQe3B0QHQge2ByUHSAe5B0kHSQe5B7oHuwcGB0YHvAdJB7oHvAdMB0kHvQdLB24HlAeXBycH5wa+B28HKAe/B24HwAdwB28HwQebB04HlgdPB8IHwgdPB5oHcweZB8MHmwfEB50HmgecB8UHxgdzB8MHxQecB8cHcwfIB3IHxgfIB3MHnAeeB8cHUQedB8kHcgfIB3UHoAfKB3QHngdUB8sHzAfLB1QHogfMB1QHpgd7B6EHyQeCB1EHLAekB3cHVQelB3gHzQdVB3kHXQemB1wHfwfOB34HpwfOB38Hzwd6B30HgAfQB30HfQfQB88HgAdcB9AHUQeCBxUHqQekB3wHoAf2Bl4HqQdoBtEHaAaTBdEHgQe1BowGJwbSB20G+QZfB9MHUAaDB9QFXweEB9QHhAfVB9QHhAetB9UHrwdjB9YHrgdlB4cHZQeuB9cH2AeIB4kHYwdkB9YHZQfXB9kHsQc7B9oH1gdkB4oHZQfZB2cH2wfYB4kH3AfbB4kHiQeLB9wHZwfdBwUHsQfeB4wHjAfeB7IHagffByIHPwciB98HaAfgB7MH4QezB+AH4ge0B7IH4AdoB5EHjgdrB+MHawe0B+QHuQdIB7UH5Qe2B0IHtwdsB0MHtQdIByUH5QdCByQHJAe7B+UHkge4B0UHJAcGB7sHvAeUB0wHSgdLB70Hbge/B+YHbgfmB70HlwfBB04HlgfCB+cHwAfoB3AH5wfCB+kH6AfDB5kH6AeZB3AH6geYB3EH6QfCB5oHxQfpB5oH6wfsB3QHxQfHB+0HdAfKB+sH7QfuB+8H8AfxB8YH8QfIB8YHnQfvB8kH7gfJB+8H8gfuB+0HxwfyB+0H8AfzB/EH6wfzB/AHyAefB3UH8QefB8gHygfzB+sH8gfHB8sHngfLB8cH7gf0B8kHygegB/UH8wfKB/UHogf2B8wH9QegB/cHyQf0B4IHogd+B/YHzgenB6MHpQdVB/gH+AdVB80HeQd6B88H+QejB3YHdwf5B3YHdwekB/oH+Af7B6UH+weoB6UH+gekB6kH/AeBB6gHtQaBB/wH/gUZB6sHlgb9B98GrAf+B2EH/gf/B4YH/geGB2EH/weuB4YHrQevBwAIrwfWBwAIOwewB9oHsQfaBwEI2QcCCGcHZwcCCN0HsQcDCN4H3AeLB7MHjwcFB90H3AezBwQIBAizB+EHsgfeB+IHjgcFCGoHawfkB+MHBgi3B7gHBwi5B7UHkgcICLgHkgcJCAgIbQcJCJIHuwdGBwoIbQdKBwsIRgdNBwwIvAcNCJQHlweUBw0IDAiVBw4IDAhNB5UHvgfAB28HlQeWB+cHvwcoB5gH6QfFBw8IcQcQCOoHEAh0B+wHEAhxB3QHnQfEBxEIDwjtBxIIxQftBw8IwwcTCMYHEgjvBxEIEgjtB+8HFAjwB8YHnQcRCO8HFAjrB/AH8gcVCO4HFQgWCO4H8gfLBxUI8wf1B/EH7gcWCPQHFQjLBxcIywfMBxcInwfxBxgIGQgYCPEHGQjxB/UHGgihB58HGAgaCJ8HoQcbCKYHHAj2B34HXAemBx0IfgceCBwIzgceCH4HXAcdCNAHHwgeCKMHowceCM4H0Ad5B88H+QcfCKMHIAj5B3cHIQjNB3kHXgf3B6AHIAh3B/oH+gepByIIIgipB9EH+wf8B6gH/AdNBrUG0QeTBSMI+gUjCJMFbQbSB4MHXwckCNMHcgb9B5YGJQjVB60HrQcACCUI/wcmCK4HJggnCK4HAAjWBygIJwjXB64HKQgoCNYH2QfXByoI1geKBykI2wfcBysIigcsCCkI2QcqCAIIPwcsCIoHLAg/B98HAwgtCN4H3gctCOIH3wdqBwUILggECOEHLwi0B+IHkQcwCOAHLgjhB+AHLQgvCOIHLwjkB7QHMQiOB+MHBQiOBzEILgjgBzAI5QcyCLYHMwgGCLgH5Qe7BzQIBwg1CLkHNgi5BzUIuQc2CLoHCQhtBwsICwhKBzcICghGBwwISge9BzcIOAgNCLwHNwi9B+YH5waTB74HOQiVB+cHwAc6COgH6Qc7COcHEwjDB+gHPAjEB5sHEQjEBzwIFAjGBxMIPQjrBxQI7AfrBz0IFwgWCBUIzAc+CBcI9gc+CMwHGggbCKEHFgg/CPQH9gccCD4IGwgdCKYH9Qf3BxkI9Ac/CIIH0AcdCEAIIQh5B0EI0AdBCHkH0AdACEEI+wf4B0IIzQdCCPgHQwj6ByIIRAj8B/sHIwhDCCIIIgjRByMIRQj8B0QITQb8B0UI+QbTB14HRQgnBk0G+gVrBiMIJAhfB9QH1AfVB0YI3wZHCAEH/gcmCP8HAAhICCUIiAfYB0kIAAgoCEgISggqCNcHSgjXBycIAQgDCLEHAwgBCEsI3AdMCCsITQgDCEsI3AcECEwIAwhNCC0IBAhOCEwITQhPCC0IBAguCE4ITgguCFAILQhPCC8IjwdRCJAHUggFCDEIkAcwCJEHUwguCDAIUAguCFMILwhPCFQItQdVCAcIMghVCLYHtgdVCLUHVgi3BwYIVwgzCLgHBwhYCDUIMgjlBzQIWQhaCLcHCAhXCLgHWghsB7cHbAdaCEcHugc2CFsICQgLCFwIOAi6B1sIXAgLCDcIugc4CLwHXQiTB0cHkwdeCL4H5ge/B18IwAe+B2AIlQc5CA4IwAdhCDoI5wc7CDkIYgjoBzoIYwibB8EHYwg8CJsHOwgPCGQIOwjpBw8I6AdiCBMIDwgSCGQIZQg9CBQIFAgTCGUIFggXCGYIZggXCD4IGwgaCGcIGggYCGcIaAg/CBYIZghoCBYIHQgbCGkIaggYCBkIHghrCBwIbAhqCBkIGQj3B2wIPwhtCIIHHwhuCGsIHwhrCB4I9wdeB2wIHwhvCG4IbwgfCPkHzQchCHAIQQhwCCEIIAhvCPkHQgjNB3AIcQhvCCAIcQggCEMIIAj6B0MIRAj7B0IIggdyCPgG+AZyCKoHIwhrBnMIawZ+BasHgwd0CNQFdAhgB9QFdQisBzQHAQdHCLAH/gd2CCYIsAd3CNoHeAgnCCYIeAhKCCcIKQh5CCgILAh6CCkIAggqCHsI3QcCCHsITQhLCHwIeggsCN8HjwfdB30ITQh8CH4IfghPCE0IfwhOCFAIUAiACH8IgQhUCE8IVAiCCC8IkAdRCDAIgwgwCFEIhAiCCFQILwiCCIUI5AcvCIUI4wfkBzEIMQjkB4UIVQhYCAcIMwhWCAYIVghZCLcHhgiHCAgIhggJCFwICAgJCIYIiAhbCDYIXghgCL4HvweJCF8IYAhhCMAHOwiKCDkIOghhCGIIZQgTCGII6gcQCIsIEQg8CIwIiwjsBz0IEAjsB4sIjAgSCBEIZgiNCGgIPgiNCGYIPgiOCI0IHAiOCD4IaghnCBgIjwiQCEAIHQiPCEAIPwhoCG0IkQiSCGsIawhuCJEIQQhACJAIkwhsCF4HcAhBCJQIQQiQCJQIXgfTB5UIRAhCCJYIlwhECJYImAhDCJkImQhDCCMIRAiXCEUImQgjCHMIRQiXCCcGcwhrBqsHqgd1CDQHJAjUB0YIGweaCJUGrAebCP4HnAg6B4gHdgh4CCYISAgoCJ0I2wdJCNgHKAieCJ0IeQieCCgIKghKCJ8IKQigCHkIegigCCkIewgqCJ8ITAihCCsIogihCEwISwijCHwITAhOCKIIoghOCH8Iewh9CN0HBQikCN8HgQhPCH4IpQhRCI8HpAgFCFIIUAhTCIAIgQimCIQIVAiBCIQIgAhTCKcIqAgwCIMIUwgwCKgIqQhVCKoIqwgzCFcIrAirCFcIVQitCFgIVQgyCKoIMgg0CKoIVwiHCKwIrgg1CFgICAiHCFcINgg1CIgICgg0CLsHhghcCK8IWgiwCEcHrwhcCLEIRwewCF0IsQhcCDcIsgg4CFsIsggNCDgINwjmB7MIDQi0CJcHtAjBB5cHDgg5CLUItQg5CLYIOQiKCLYImAeJCL8HOwi3CIoIYQi4CGIIYgi4CLkIwQe6CGMIuQi7CGIItwg7CGQIYgi7CGUIvAjqB4sIvAiYB+oHPAhjCL0IjAg8CL0IPQhlCLsIiwg9CLsItwgSCIwItwhkCBIIHAhrCI4IvghpCBsIZwi+CBsIjQi/CGgIjwjACJAIagi+CGcIaAi/CG0IwQiSCJEIbAjCCGoIcAiUCMMIbwjECG4IxAhvCHEIcAiWCEIIcAjDCJYIcQiYCMQIcQhDCJgIlwjFCCcGxQjSBycGGQdxBoUHcgZgB/0HGwc6B8YIJQjHCNUH2gd3CMgIeAjJCEoInwhKCMkIeQigCJ4IewifCMoIfwjLCKIIegjfB6QIfwjMCMsIfgjNCIEIpQiPB30IfwiACMwIgQjNCKYIzgjMCIAIMQjPCFIIpQjQCFEI0AiDCFEIzgiACNEI0gimCNMIpgjSCIQIqAjUCFMIUwjUCKcI0QiACKcIhAjSCIIIggjSCNUI1gjXCIUI1wjPCIUIMQiFCM8I2AinCNQI0QinCNgI1giCCNUIhQiCCNYIVQipCK0IMwjZCFYIqwjZCDMIrQiuCFgINQiuCNoIqgg0CNsIWQjcCFoI2giICDUIhgjdCIcI3ghbCIgIsgjfCA0I3wi0CA0I5gdfCLMIDAgOCLUIuAhhCGAIigi3COAIvAiJCJgHugi9CGMItwiMCL0IjghrCOEIjwgdCOIIHQhpCOIIjQjjCOQIjgjjCI0IawiSCOEI5Ai/CI0IkAjACOUIvghqCMIIkgjBCOYIkwjCCGwIlAiQCOUIbQjnCIIHwQiRCOgIkwheB5UIkQhuCOgI6AhuCMQIlQjTByQIlgjpCJcI3wb9B0cIRgjVB8cImwjqCP4H6wj+B+oIxwglCOwI/gfrCHYIAQjaB8gIdgjJCHgIAQjtCEsI7gifCMkI7gjKCJ8Ifgh8CO8IewjKCH0IegikCPAIfQjKCPEIfgjvCM0I8QilCH0IUgjyCKQI8wilCPEI9AimCM0Izgj1CMwIzwj2CFIIpQj3CPgI9QjOCPkIpgj0CNMIpQj4CNAI+gjOCNEI+QjOCPoI+wjPCPwI9gjPCPsI0Aj9CIMI0wj+CP8I0gjTCP8I/wjVCNII1wj8CM8Igwj9CKgI2Aj6CNEIAAmtCKkIrQgACa4IqwgBCdkIrAgBCasIqQiqCNsIqQjbCAIJAwlZCFYI2QgDCVYI2gjeCIgI2wg0CAQJWgjcCLAIhggFCd0IrwgFCYYI3ggGCVsIBgmyCFsIBAk0CAoIkwcHCV4IXggICWAIXwiJCAkJiggKCbYIigjgCAoJCwm9CLoIDAm3CL0I4Ai3CAwJuwi5CA0Jiwi7CA0JjggOCeMIDgmOCOEIDwnACI8IEAnhCJIIEAmSCOYIvwjkCBEJ5gjBCOgIlAjlCBIJEgnDCJQI6AjECBMJlgjDCBQJwwgSCRQJmAgTCcQIlggUCekIlwjpCMUIcwirBxUJAQjICBYJnQgXCUgISQjbBxgJGAnbBysIAQgWCe0IGQmdCJ4IKwihCBoJngigCBsJ7ggcCcoIeggdCaAIHQkbCaAI8AgdCXoIHgnLCMwIHwnNCO8IzAj1CB4J9AjNCB8J8AikCPII9AggCdMI8ghSCPYI0Aj4CCEJIAkiCf4I0wggCf4I/ggiCSMJ0AghCSQJ/QjQCCQJ2AglCfoIJgn6CCUJJQknCSYJJgknCSMJKAkjCScJ/ggjCSgJ/ggoCf8I/AjXCCkJ2AjUCCoJJQnYCCoJJwklCSoJKwknCSoJKAknCSsJ1QgoCSsJ/wgoCdUILAnXCNYIKQnXCCwJqQgtCQAJAwnZCAEJLgkBCawIhwgvCawIAgnbCDAJMQncCFkIAwkxCVkIMgnaCK4IBAkzCdsIsAjcCDQJrwixCAUJsQg3CLMIBAkKCDUJXwgJCbMINgkMCLUICAleCAcJtQi2CDcJOAlgCAgJYAg4CbgIOQm6CMEHuAg4CToJOgk7CbgIuAg7CbkIvQgLCQwJPAmLCA0JvAiLCDwJ4Qg9CQ4JPQnhCBAJjwg+CQ8JjwjiCD4JPwnlCMAI4ghpCEAJaQi+CEAJwghACb4IvwhBCW0I5gjoCEIJQQnnCG0IQgnoCEMJ6AgTCUMJmAiZCEQJmQhzCEQJ0gfFCIMHxQh0CIMHhQeVBpoImggbB8YIJQhICOwIdghFCckIRgnuCMkInggbCRkJRgkcCe4IRwnKCBwJ8QhHCUgJ8QjKCEcJHgn1CEkJHwlKCfQISwkdCfAIIAn0CEoJ8AjyCEsJ8QhICfMISQn1CPkISQn5CEwJpQjzCE0JTQn3CKUITgnyCPYI+Aj3CE8J+AhPCSEJ+ghMCfkI+ghQCUwJ+whRCVIJ9gj7CFIJUAn6CCYJUwlQCSYJIwlTCSYJIglTCSMJ+wj8CFEJ/AhUCVEJVAn8CCkJ/QgkCVUJqAj9CFUJVQlWCagIqAhWCdQIKwnWCNUIVAkpCSwJVwnUCFYJKgnUCFcJWAkrCSoJ1ggrCVgJLAnWCFgJWQlaCS0JWwkDCQEJLglbCQEJLQkyCQAJWQktCakIAglZCakIAgkwCVkJrAgvCS4JAAkyCa4IXAkvCYcI2wgzCTAJXQncCDEJXAmHCN0I2ggyCV4JXQlfCdwIXglgCdoI2ghgCd4IMwkECWEJXwk0CdwIYAkGCd4I3QgFCWIJYwlhCQQJBgnfCLIIZAmwCDQJCggMCDYJNgm1CDcJkwdlCQcJtghmCTcJtAg5CcEHZgm2CAoJZwlmCQoJCgngCGcJuQg7CQ0JDQk7CTwJwAhoCT8JaAnACA8J4whpCWoJaQnjCA4J5AhrCREJaglrCeMIawnkCOMI5Qg/CWwJ4ghACW0JvwgRCUEJkwhuCcIIlQhuCZMIbwkSCeUIEglvCXAJQwkTCXEJEglwCRQJRAlxCRMJFAlwCekIRAkTCZgI6QhwCcUIdQhyCawHrAdyCZsIcwnGCDoHOgecCHMJdAlFCXYIGgkYCSsIowhLCO0IdQl8CKMIdgkgCUoJdwkgCXYJ8whICU0JeAlMCVAJeQkiCXcJIAl3CSIJ9whNCU8JIQlPCXoJeQlQCVMJIgl5CVMJ9ghSCXsJSwnyCE4JfAkhCXoJJAkhCXwJVAl9CVEJVQkkCXwJVQl8CX4Jfwl9CSwJfQlUCSwJgAl/CSwJVwlYCSoJWAmACSwJWAlXCYEJgAlYCYEJggkuCS8JgwkyCS0JWwmECQMJLgmCCVsJAwmECTEJXgkyCYUJMAkzCYYJMwlhCYcJiAk0CV8JYgkFCYkJiAmKCTQJNAmKCWQJBQmxCIkJBgmLCd8IiwmMCd8IiQmxCLMIjAm0CN8IYwkECTUJkwddCGUJugg5CQsJjQkMCQsJDAlnCeAIjgm8CDwJPQlpCQ4JaAkPCT4JPgniCI8JkAlCCZEJkAnmCEIJkglACcIIbgmSCcIIkwlCCUMJ5whyCIIHcAmUCcUIcwiVCUQJlAl0CMUIlQlzCBUJqwcZBxUJRgjHCJYJlwmcCIgHlwmIB0kIFwnsCEgIdgjrCHQJRQmYCckIyQiYCUYJdQmZCXwIHAlGCUcJmglICUcJSQlMCZsJTQmaCZwJTQlICZoJUAl5CXgJTwlNCZ0JeglPCZ4J9gh7CZ8JTgn2CJ8JfAl6CaAJoQlRCX0JfgmiCVUJVQmiCVYJogmjCVYJVwlWCaMJpAlXCaMJpAmBCVcJpQmDCS0JWgmlCS0JpgmCCS8JpwlaCVkJWQmGCacJWQkwCYYJMQmoCV0JhgkzCakJXAndCKoJhwmpCTMJYAleCasJqwleCawJXQmtCV8J3QhiCaoJXwmtCa4JYAmrCQYJiQmvCWIJqwmLCQYJYQmwCYcJXwmuCYgJYQmxCbAJswiyCYkJsQlhCWMJZAmKCbMJswi0CbIJswmwCGQJjAm1CbQICQm0CbMINgk3CbYJZQm3CQcJtgk3CbgJuQkICQcJuAk3CWYJCAm5CTgJugkJCYkIiQi8CLoJuwlmCWcJOAm8CToJCwk5CY0JvQkMCY0JZwkMCb0JPAk7Cb4JPQm/CWkJPwnACWwJwAk/CWgJaQnBCWoJwgk9CRAJEAnDCcIJEAnmCMMJ5giQCcMJ4ghtCY8J5QhsCcQJbQlACZIJEQlrCcUJEQnFCUEJlQgkCG4JQwlxCZMJcAlvCZQJbwnGCZQJkwlxCccJRAnHCXEJdAiUCcgJdAjICWAHRgjJCSQIGQeFB8oJsAdHCMsJzAl8CJkJywgeCc0JRwlGCc4JHglJCc8JHQnQCRsJdglKCdEJzgmaCUcJmwlMCXgJSwnQCR0JSwnSCdAJTQmcCZ0JTwmdCdMJ0wmeCU8J1AlSCVEJSwlOCdIJoAnVCXwJfQnWCaEJfQnXCdYJfgl8CdgJfAnVCdgJfwnXCX0JfgnYCaIJ2QnXCYAJfwmACdcJpAnaCYEJ2gnbCYEJgAmBCdsJ2QmACdsJpQncCYMJ3QmDCdwJpwmlCVoJLwlcCaYJgwndCTIJMgndCYUJqAkxCYQJhgmpCd4JhQmsCV4JXQmoCd8J4AlcCaoJXQnfCa0JqQmHCeEJqgliCa8J4gmqCa8J4wnhCYcJrQnkCa4JhwmwCeMJ5QmLCasJrgnmCYgJsQnnCbAJiAnoCYoJiAnmCegJ6AnpCYoJignpCbMJjAnqCbUJsAizCesJCgg2CTUJuQkHCbcJuAlmCbsJOAm5CbwJvAiOCboJZwm9CbsJ7Ak6CbwJOwk6CewJOwnsCe0JOwntCb4JPAm+CY4J7gm/CT0JwgnuCT0J7wnACWgJ8AnvCWgJaAk+CfAJvwnBCWkJagnBCfEJagnxCfIJ8glrCWoJxQnnCEEJ5QjzCW8J9AkkCMkJxwlECZUJlQkVCcoJFQkZB8oJYAf1Cf0HGgmhCKIIfAjMCe8IGQkbCfYJGwnQCfcJ1An4CVIJewlSCfkJUgn4CfkJ+gnTCZ0Jnwl7CfsJTgmfCfsJTgn7CdIJ1AlRCaEJowmiCfwJ/QmjCfwJpAmjCf0JpAn9CdoJ/gn/CVsJ/glbCYIJAAr+CaYJpgn+CYIJ/wmoCYQJWwn/CYQJpwneCQEKpwmGCd4JXAkCCqYJXAkDCgIK4AkDClwJ3wmoCQQKhQkFCqwJBgqsCQUKrAkGCqsJBgoHCqsJBwrlCasJ5AkICq4JrgkICgkKiwnlCQoKCgoLCosJCQrmCa4JiwkLCowJDAoNCrAJsgkOCg8KiQmyCQ8KsAkQCgwKsAnnCRAKjAkLCuoJsQkRCucJEgoOCrIJYwkTCrEJsgm0CRIKYwkUChMKYwk1CRQKtQkVCrQIFgo2CbYJZQkXCrcJFQo5CbQIuAkYCrYJuAm7CRgKuwm9CRkKvAkaCuwJvwkbCsEJGwrxCcEJwAnECWwJ8Ak+CRwKPgmPCRwKHQqPCW0J5QjECR4KHwprCfIJHwrFCWsJbQmSCSAKkwmRCUIJIQqqB3IIxgnICZQJyAn1CWAHygmFByIKyQlGCJYJsAfLCXcI7AgXCSMKnQgjChcJGQn2CSQKogjLCCUKywjNCSUK7wgmCh8JJwrNCR4JSQmbCSgKzgkpCpoJKQoqCpoJmgkqCpwJewn5CfsJ0gkrCvcJ9wnQCdIJnQmcCfoJ0gn7CSsK1wksCtYJ2AnVCS0KognYCS0KLArXCS4KLgrXCdkJogktCi8K/AmiCS8K2QkwCi4K/Qn8CTEK/QkxCtoJMQoyCtoJ2wnaCTIK2wkyCjAK2QnbCTAKAAozCjQKNQo2CtwJ3Ak2Ct0JpQk1CtwJNwo1CqUJpQmnCTcKAQo3CqcJAAqmCTMKAgozCqYJBAqoCf8JOAreCakJ3wkECjkKOAqpCToK3wk5CjsK4AmqCTwKPAqqCT0KOgqpCeEJOwrkCa0J3wk7Cq0JqgniCT0K4wk6CuEJ4gmvCT0KPQqvCT4Krwk/Cj4KiQkPCj8KPwqvCYkJ4wmwCUAKQAqwCQ0KCgpBCgsKCApCCgkKQgoICkMKRAoLCkEKDQoMCkUKDwoOCkYKCQpCCuYJQgpHCuYJQwpICkIKQwoOCkgKSQoLCkQK6AnmCUcKDgoSCkgKSQpKCgsKSgrqCQsKSwoQCucJEQpLCucJ6QnoCUwK6QlNCrMJTApNCukJTgpIChIKTwqzCU0KtQnqCUoKTwrrCbMJEgq0CU4KsAjrCV0IFwplCV0IUAq3CRcKFQpRCjkJuQm3CVAKuglSCgkJGQpTCrsJGAq7CVMKuQlUClUKvAm5CVUKOQlWCo0JVgpXCr0JvQlXChkKVgq9CY0JWApZCu4J7gnCCVgKWgpbCvAJWwpcCu8J8AlbCu8J7glZCr8JvwlZChsKXApdCsAJ7wlcCsAJwAldCsQJGwpeCvEJHAqPCV8KXwqPCR0K8QlgCvIJHQptCSAKIAqSCWEK8wnlCB4KkgluCWEKxQliCucI5whjCnIIbgkkCGQKZAokCPQJkQmTCccJ8wnGCW8JxwmVCWUKxglmCsgJlQnKCWUKqgdyCXUIIgqFB5oIcgnqCJsIGAmXCUkInQgZCSQK0QlKCR8Jmwl4CWcKeQlnCngJegmeCWgKegloCmkKKgr6CZwJ/AkvCmoKMAprCi4K/AlqCjEKMAoyCmsKbAo2Cm0KNQptCjYK/gkACjQKbgr/Cf4J/wluCm8KAgpwCjMK/wlvCgQKOAoBCt4JBQqFCXEKBgoFCgcKBwoFCnEKOwpyCuQJOgrjCXMK4wlACnMK5AlyCnQK5QkHCnUKdQoKCuUJ5Al0CggKdApDCggKPwoPCnYKQApFCncKRgp2Cg8KeApECkEKdwpECngKRQpECncKQAoNCkUKeQoOCkMKRgoOCnkKRApFCkkKRQoMCkkKEApJCgwK6AlHCnoKQgp7CkcKewp6CkcKSAp7CkIKEQp8CksKsQl8ChEKEwp8CrEJegpMCugJSApOCnsKEwoUCn0KfgpOCrQJfgq0CQkJNQk2CRYKfwoWCrYJgAp/CrYJUAqBCrkJGAqACrYJuQmBClQKVgo5CYIKjgmDCroJGQpXCoQKGQqEClMKvAlVChoK7AkaCu0JvgntCYMKgwqOCb4JhQpYCsIJhgqFCsIJhwpaCvAJiAobClkKwgnDCYYKwwmQCYYKGwqICl4K8AkcCokKHApfCokKYArxCV4K8gmKCh8KHwpiCsUJYgpjCucIYwohCnII8wmLCsYJiwpmCsYJmgjGCIwKRwj9B40KcgmOCuoIHgnPCScK+gkqCo8KkArTCfoJaQqRCnoJ+wmSCisKkwrUCaEJoAmUCtUJlQqhCdYJlQrWCZYKlAqXCtUJ1QmXCi0KlgrWCSwKMQpqCpgKMQqYCjIKMgqYCmsKbQo1CpkKNApuCv4JMwqaCjQKcAqaCjMKbAqbCjYKmQo1CpwKNQo3CpwK3QmbCp0KmwrdCTYKNwqeCpwKAgoDCnAKAwqfCnAKhQndCZ0KAQqeCjcKngoBCjgKBApvCqAKnQpxCoUJBAqgCjkKAwrgCaEKOAo6CqIKOQqgCqMKoQrgCTwKpAqiCjoKOQpyCjsKOQqjCnIKpQqmCnEKpgoHCnEKPAo9CqcKpAo6CnMKdQoHCqYKPQo+CqcKQAqoCnMKdQqpCgoKQAp3CqgKqQp4CgoKeQp0CqoKeQpDCnQKQQoKCngKdgpGCnkKqwpNCkwKEAqsCkkKrQqsChAKrQoQCksKEwp9CnwKTQquCk8KqwquCk0KrwpMCnoKrApKCkkKsArrCU8KrAqxCkoKTgp+CnsKSgqxCrUJtQmxChUKsgqBClAKUQqCCjkJswqBCrIKVwpWCrQKhAq1ClMKUwq1ChgKgAoYCrYKtgoYCrUKtgq3CoAKgQqzCrgKVAqBCrgKVAq4ClUKuAq5ClUKGgpVCrkKWgq6ClsKugpcClsKuwq8ClkKWAq7ClkKvAq9ClkKvQqIClkKhwrwCYkKXwq+CokKXgqICr8KXgq/CmAKvgpfCsAK8glgCooKXwodCsAKwAodCiAK8wkeCsEKwgphCm4JiwrzCcEKwwrECpEJkQnHCcMKxwllCsMKIQrFCqoHZgr1CcgJIgplCsoJmgiMCiIK9QnGCv0HjArGCHMJRwiNCssJJAojCp0ImAnOCUYJdwl2CccKxwp2CdEJmwlnCsgK+QmSCvsJ9wkrCskKegmRCsoKegnKCqAJlQqTCqEJoAnKCpQKywqWCiwKlwrMCi0KzQouCmsKbQrOCmwKzwrOCm0KbQqZCs8Kbgo0CtAK0QrQCjQKmgrRCjQKcArSCpoKmwrTCp0K1ApvCm4KAwrVCp8KbwrUCqAKogqeCjgKoQrVCgMKPArWCqEKoQrWCtcKPAqnCtYK2AqqCnIKqgp0CnIKqAp3CngK2Qp2CqoKdgp5CqoKPwp2CtkKfAraCksKfAp9CtoKFArbCn0KTwquCrAKTArcCqsK3ApMCq8Krwp6CnsK3QqsCq0Krwp7Ct4Kewp+Ct4KsQqsCt0KXQjrCRcKfgoJCd8KUAoXCuAKFQrhClEKFgp/CuIK4AqyClAKfwqACrcK4wq6CYMKggq0ClYK7QnkCoMKhApXCuUK5gqECuUKhArmCrUKswqyCucK6AoaCrkKGgroCuQK5ArtCRoKtgq1CukKuAqzCuoKuQq4CuoK6Qq1CuYKswrnCusK6gqzCusK6QrsCrYKXQpcCu0KugrtClwKugpaCu4KhwruCloKiQrvCocKiAq9Cr8K8ArECV0KhgqQCfEKxAnwCh4KYAq/CvIKwArzCr4KYAryCooKkAmRCfEK8QqRCcQKwAogCvQK9AogCmEKiwrBCvUK9Qr2CosKiwr2CmYKwwplCvcK9gr1CWYK9wplCiIKxQpyCaoH9woiCvgKjAr4CiIKxgr5Cv0H/Qf5Co0K6gj6CusIdAnrCPoK7Qj7CqMI+wp1CaMIGwn3CfYJ/Ar4CdQJ+gmPCpAKLAouCssKLQrMCi8KLwrMCmoKmgrSCtEKzgr9CpsKmwr9CtMKbArOCpsK/grSCnAKnwr+CnAKmQqcCv8K1ApuCtAKnQrTCgALnAqeCv8K1AoBC6AK1QqhCgILcQoDCwQLcQqdCgMLowqgCgELAguhCtcKBQuiCqQKcgqjCgELBgulCnEKBgtxCgQLBgumCqUKcwqoCqQKpwoHC9YKCAsHC6cKpgoJC3UKCQupCnUKCguqCtgKCAunCj4KCAs/CgsLCAs+Cj8KPwrZCgsLCwvZCgoLeAqpCgwLqgoKC9kKfQoNC9oKqwoOC64KrQpLCt0K2grdCksKFAoPC9sK6wkQCxELsAoQC+sJFAo1CQ8L3grcCq8KFwrrCREL3wreCn4K4wqDChIL4gq3ChMLfwq3CuIKVwq0CuUKFAvnCrIK5goVC+kKtwq2CuwKEwu3CuwKEwvsCrsKFgvpChUL6QoWC+wK5woUC+4K6wrnCu4K6grrChcLvArsChYLuwrsCrwK7Qq6ChQL7goUC7oKhwrrCu4KFwvrCocKvAoWC70KFwuHChgLWAqFCrsKGAuHCu8Kvwq9ChkLiQq+Cu8KGguGCvEKvwobC/IK8AocCx4KwQoeChwLigpiCh8KwQodC/UKHgvCCm4JxArDCh8LHwvDCvcK9gogC/UJ9QkgC8YKxgohC/kKIgv4CowKjApzCSILjQr5CssJxwgjC5YJ7AgjC8cIJAsYCRoJzAkmCu8IJQsfCSYKJgspCs4JeQl3CScL0wloCp4J/AooC/gJ+Qn4CSkL+AkoCykLKQoqCyoKKgorC48KKgoqCysLKQuSCvkJLAsrCpIKyQorCiwLygotC5QKlgouC5UKlwqUCi0LywouCs0KLwtqCswKawowC80KmApqCjELawqYCjIL/QrOCjMLMwvOCjQL0QrSCjULzgrPCjQLzwo2CzQL0Qo3CzgLNgvPCpkK/wo2C5kKOAvQCtEK1ArQCjgLnwo5C/4Kngo6C/8K1Ao4CzsL1Qo8C58KAAs9C50KPQsDC50KBQs6C54KngqiCgUL1Ao7CwEL1QoCCzwLBgsJC6YKBgs+CwkLqQoJCz8LqAp4CgwLDAupCj8LsAquCkALQAuuCkELDQvdCtoKqwrcCg4LQgsOC9wK3gpCC9wK3QpDC7EKsQpECxUKRQs1CRYKFQpEC+EKCQlSCt8KUQpGC4IKRgu0CoIK4goTC0cLEguDCuQKSAvlCkYL5Qq0CkYL7QqyCuAK5grlCkgLFAuyCu0K5gpIC0kLSQsVC+YK6gpKC7kK6Aq5CkoLFwtKC+oKEwu7CkcLSwtKCxcLTAsWCxULSwsXCxgLGQsWC0wLFgsZC70KuwqFCkcLXQrtCk0LhQqGCkcLvwoZC04L8ApdCk0LGwtPC/IK8wrAClALUAvACvQK8gpPC4oK8QrEClELwQocC1ILigpTC2IKUgsdC8EKVAtjCmIKHQtVC/UKHgtuCWQK9QpVC/YKHwv3ClYLVQsgC/YKVwtWC/cKIAtYC8YK+ApXC/cKIQvGClgL+AoiC1cLlgkjC1kLIgtzCVoLWwtaC3MJ+QpcC8sJcwmcCJcJywlcC3cIjgr6CuoIzwlJCSgKmwnICigKaApdC2kKXguQCo8K/ArUCZMKXwsuC5YKlgpgC18LYAuWCssKzAqXCmELywrNCjALagovCzELMgswC2sK0Qo1C2ILMwtjC/0KNwvRCmIL/go1C9IKOwtkCwELPAsCC2ULBAsDC2YLAQtkC2cLZQsCC2gLZgsGCwQL1wppCwILaQtoCwILZwtyCgEL1gppC9cK1goHC2kLpAqoCmoLZwtrC3IKawvYCnIKaguoCgwL2AprCwoLCwtsCwgLawtsCwsLawsLCwoLfQptCw0LDQttC24L2wptC30KrgpvC0ELrgoOC28LDQtwC90KQwvdCnALcQtCC94KQwtEC7EK3wpxC94KFgriCkULugnjClIK6AoSC+QKSgsSC+gKTQvtCuAKFQtJC0wLSwsYC3ILTgsZC0wLGgtHC4YK7wpyCxgLcwtyC+8KvgpzC+8KdAu/Ck4LGwu/CnQLvgrzCnMLTwsbC3QLcwvzClALTwt1C4oKigp1C1MLUQvECnYLYQrCCvQKdgvECncLxAofC3cLUwtUC2IKdwsfC1YLeAt5C1ULVQt5CyALegt7C1YLVgtXC3oLeQt8CyALlgl9C8kJIAt8C1gLfgt6C1cLfQuWCVkLIQtYC38LIgt+C1cLgAt+CyILIQuBC/kKgQshC38LWguACyIL+QqBC1wLWwtzCZcJ7AiCCyMLFgn7Cu0IgwuYCUUJJgvOCZgJeQmEC2cKeQknC4QLjworC14LXgvTCZAKKQssC5IKlQqFC5MKLguFC5UKygqGCy0LlwotC4cLlwqHC2ELYQuIC8wKzAqICy8LmAoxCzILYwszC4kLiQszC4oLigszCzQLNwuLC4wL/QqNC9MKNwuMC44LOAs3C44LAAvTCo0LOAuOC48LnwqQCzkLOws4C48LPAuQC58KOguRC/8KjwtkCzsLkguRCzoLAws9C5MLOgsFC5ILAwuTC2YLBQukCpILlAsGC2YLpApqC5ILPgsGC5QLlQs+C5QLlgtrC2cLBwuXC2kLCQs+C5ULbAtrC5YLbAuXCwcLPwsJC5ULPwuVC5gLDAs/C5gLBwsIC2wLbQvbCpkL2woPC5kLEAuwCpoLmguwCkALbgtwCw0LQgubCw4LnAtDC3ALEQudCxcKcQubC0ILnAtEC0MLFwqdC+AK3wpSCnELRgueC0gLngtJC0gLnwsSC0oLTAtJC54LSgtLC58LSwtyC6ALoAufC0sLoQvwCk0LoAtyC3MLHAvwCqELUguiCx0LogujCx0LdwtWC6QLowtVCx0LVQujC3gLVAulC2MKpAtWC3sLeQt4C6MLpgshCmMKyQl9C/QJegunC3sLIQqmC8UKqAvFCqYLeQupC3wLWQuqC30LcgnFCqgLfwt8C6kLfAt/C1gLqAuOCnIJfguAC6sLfwusC4ELgAutC6sLWgutC4ALrAuuC4ELWguvC60LrwtaC1sLgQuwC1wLrguwC4ELsQtcC7ALXAuxC3cIdwixC7ILlwmzC1sLyAh3CLILFgnICLILIwqCC+wI+gq0C3QJtAtFCXQJJAu1CxgJdQn7CpkJoggkCxoJJQrNCbYL0QkfCSUL9gn3CbcL9wnJCrcLXgtoCtMJkQq4C8oKygq4C4YLhQsuC7kLXwu6Cy4LLQuGC7sLhwstC7sLXwtgC7oLYQuHC4gLywowC2ALMQsvC7wLvQtiCzULvgu/CzUL/QpjC40LYgvACzcLNwvAC4sLNQv+Cr4L/go5C74LwQs2C/8KjQvCCwAL/wqRC8ELwgs9CwALjgvDC48LxAuQCzwLPAtlC8QLZwtkC8ULZguTC8YLlgtnC8ULkgtqC8cLagvIC8cLyQtoC2kLyAtqC5gLlwvJC2kLlAvKC5ULyguYC5ULagsMC5gLywtsC5YLbAvMC5cLQAvNC5oLQAtBC80LzgsPCzUJcAvPC5wLRAvQC+EKRQviCkcLUQrRC0YL0gvjChILRgvRC54LEgufC9IL0wtMC54LRwsaC9QL0wtOC0wLcwvVC6AL0wt0C04L1QtzC1ALdQtPC3QL8QpRC9YL1gtRC3YL9ArCCtcLHgvXC8IKowuiC9gLpAt7C9kLowvYC9oLZArbCx4L2QunC9wL2Qt7C6cL3QvbC/QJ2wtkCvQJ2gt5C6ML2gveC3kLpQumC2MKfQvfC90L3Qv0CX0L3gupC3kL4AvhC6cLpwt6C+ALqAumC+ILqgvjC98L3wt9C6oL3gvkC6kL5QuoC+ILegvmC+AL5At/C6kLWQvjC6oL5gt6C34L5wt/C+QL6AvjC1kLjgqoC+UL5gt+C6sLWQsjC+gLrwvpC60LswuXCRgJIwrqC4IL6gsjCusLtAuDC0UJJArrCyMKJAuiCCUKgwsmC5gJJAr2CesLzQknCrYLxwrRCewLKQomCyoLkQrtC7gLhgu4C+4L7wu5Cy4L7gvwC4YLugvvCy4LhgvwC7sL8Qu6C2ALhwu7C/ILhwvyC/MLiAuHC/MLMAv0C/EL8QtgCzALiAvzC/ULLwuIC/ULMAv2C/QLLwv1C7wLMgsxC7wLMgu8C/YLMAsyC/YLiQv3C2MLiQuKC/gLvQv5C2ILvwu9CzUL+gu9C78LYwv3C40LNAv7C4oL+QvAC2ILwQs0CzYLjguMC/wLjgv8C8MLkAvEC/0LZAuPC8ULxAtlC/4LlgvFC/8LaAvJC2ULyQv+C2ULlAtmCwAMZgvGCwAMlAsADAEM/wvLC5YLAQzKC5QLyAuYC8oLzAtsC8sLyQuXC8wLAgxuC20LEAsDDAQMmgsDDBALEAsEDBELbwsOC5sLzgs1CUULEQsFDJ0LBgybC3ELcQtSCgcM4QrRC1EKTQvgCp0LnwugC9IL0gugCwgMoAvVCwgMGgvxCtQL1AvxCtYLoQsJDBwL1QtQCwoMUAvXCwoMCQwLDBwLHAsLDFILUAv0CtcLogtSCwsMDAwNDHcLDQx2C3cL2QsMDKQLpAsMDHcLDgzYC6ILVAsPDKULEAzaC9gLEAwRDNoLEQwQDBIM3AvhCxMM3AunC+ELEQzeC9oLFAwVDBIMFgymC6ULEwymCxYMFAzfCxUM3QvfCxQMEgwVDBEMEwwXDKYL4QsXDBMM4QsYDBcM4QvgCxgMFQzfC+MLpgsXDOILGAziCxcMEQwZDN4LFQzjCxEM4wsZDBEM3gsZDOQLGAwaDOIL4AvmCxgMGgzlC+ILGAwbDBoM5gsbDBgM4wscDBkMHAwdDBkMGQwdDOQLHQznC+QL4wvoCxwM5gurCxsMfwvnC6wL5QseDI4KqwutCxsMrQsfDBsMIAysC+cLrQvpCx8MrgusCyEMIQysCyAMrwsiDOkLIgyvC1sLsQuwCyMMIwywC64LjgoeDCQMWwslDCIM6AsjC4ILJQxbC7MLjgokDPoKFgmxC/sKsguxCxYJzwkmDCcKaQpdC5EKKAsnDCkLKQsnDCgMKAwsCykL7gu4CykMuwvwCyoMuwsqDCsMuwsrDPILvAv1CywMvAssDPYLiQstDPcL+AstDIkLvQsuDPkLLgy9C/oLLwz6C78LMAyNC/cLMQz7CzQLMQw0C8ELMgy+CzkLMgw5C5ALMwzBC5ELwgs0DD0LMwyRC5ILPQs0DJMLxQuPC8MLxwvICzUMyQs2DDcMAQw4DMoLyAvKCzgMOQzMC8sLyQvMCzkMOQw2DMkLAgxtCzoMmQsPCzsMPAwDDJoLzgs7DA8LPQxuCwIMbws+DEELmws+DG8LcAs9DM8LPQxwC24LmwsGDD8MnAtADEQLBgxxCwcMRAtADNAL0AvRC+EK4wrSC1IKRQtHC0EMQQxHC9QLQgyeC9ELngtCDNMLQwzTC0IMCAzVCwoM0wtDDHQLQwx1C3QLQwxEDHUL1gt2C0UMRQx2C0YMdQtEDFMLRgx2Cw0MCwwODKIL2AsODEcM2QvcC0gM2wvdC0kMFgylCw8MSAzcC0oMSwwUDBIMSQwUDEsM3QsUDEkMEwwWDEoMSgzcCxMMGwxMDBoM5QsaDB4MHwxMDBsMTAweDBoMHQxNDOcL5wtNDCAMTQwdDBwMTgxPDB8MTgwfDOkLUAweDEwMrgshDFEMHAzoC1IMHgxQDCQM6AuCC1IMIwxTDLELswtUDCUMswtVDFQMGAlVDLMLVgyxC1MM+gokDLQL+wqxC1YMGAm1C1UM6wv2CVcM9gm3C1cMKApYDM8JyApnCoQLWQwqCyYLyQosCygMXQtaDJEKkQpaDO0L7QspDLgLhQu5C1sMuQtcDFsMXQzuCykMuQteDFwM7gtdDPALuQvvC14MXQwqDPALXgzvC18M7wu6C2AMXwzvC2AM8QthDLoLYgy6C2EMYAy6C2IM8Qv0C2EMYQz0C2MM8wtkDPULYwz0C/YL9QtkDCwMZQz3Cy0M+gsvDC4Migv7C/gL+Av7C2YMvwtnDC8Mvwu+C2cMvgsyDGcMwguNC2gMaQzBCzMM/QtqDJAL/AtrDMMLbAwzDJILwwtrDMUL/QvEC20M/QttDGoMkgvHC2wMkwtuDMYLxQtvDP8LxAv+C20MxgtuDHAMbAzHCzUMyQs3DP4LxgtwDAAMbwxxDP8LAAxyDAEMNQzICzgMywtxDDkMywv/C3EMOQxzDDYMdAw6DG0LmQt0DG0LmQs7DHQMmgvNCzwMQQs+DM0LPgybCz8MdQzPCz0Mzwt1DJwLdQxADJwL0At2DNEL0gt3DFIKTQudC3gMoQtNC3gM0gsIDHkMoQt4DHoMoQt6DAkM1AvWC0UMCQx7DAsMRgwNDHwMfAwNDAwMRAxUC1MLHgt9DNcLfgxUC0QMfwwMDNkLEAxHDIAM2wt9DB4LfwzZC0gMRwwQDNgLVAt+DA8MFgwPDIEMSAxKDIEMEAxLDBIMgQxKDBYMHwxPDEwMggxQDEwMTwyCDEwMIAyDDCEMTQyDDCAMHAxSDE0M6QuEDE4MIgyEDOkLhQyEDCIMhQwiDCUMIwyuC1EMhgyFDCUMhwxTDCMMUQyHDCMMJQxUDIYMiAxSDIIL6guIDIILJAslCokMgwuKDCYLiQwlCrYLJwomDLYLzwlYDCYMKArIClgMhAsnC4sMKwuMDF4LkwqNDPwKKQztC44MXQwpDI8MXAxeDJAMkAxeDJEMkgwqDF0MXwyRDF4MLAyTDPYLYwz2C5MMLAxkDJQMLAyUDJMMZQwtDJUMlQwtDGYMlgyXDPcLZQyWDPcLLQz4C2YMmAwvDGcM9wuXDDAMjQswDGgMMQzBC5kMjAuLC5oMwgtoDJsMaQyZDMELjAuaDPwLkAtqDDIMNAzCC5sMnAxrDPwLNAydDJMLagxtDJ4MkwudDG4MawxvDMULnwxsDDUMAAxwDHIMoAw4DAEMcQxzDDkMzQuhDDwMOgyiDAIMzQs+DKEMAgyiDD0MEQsEDAUMPwwGDAcMUgp3DAcMQQzUC6MMowzUC6QM1AtFDKQMCwx7DKUMCgzXC30MpgwLDKUMCwymDA4MfAwMDH8MDgymDEcMpwx9DNsLEAyADEsMqAxJDEsMpwxJDKgMfgypDA8MgQwPDKkMpwzbC0kMTgyqDE8MqgyCDE8MTgyEDKoMTQxSDIMMUAyCDKsMIQysDFEMUgytDIMMqwwkDFAMrgxTDIcMrQxSDIgMrgxWDFMMJAyvDLQLrwwkDKsMVQywDFQMtQuwDFUMsQz7ClYMsgzqC+sLsQyZCfsKtAuvDIMLiQy1CyQLgwuvDIoM7AvRCSULigxZDCYLdwnHCicLWQwrCyoLjQyzDPwK/AqzDCgLkwqFC1sMjwySDF0MXwxgDLQMKgy1DCsMKgy2DLUMtwxiDGEMKwy1DLgMuQzyC7gM8gsrDLgMYQxjDLcMYwyTDLcM8wvyC7oMkwyUDLsMuwyUDGQMLgy8DPkLvAwvDL0MvAwuDC8MmAy9DC8MiwvAC74Miwu+DJoMmgycDPwLngy/DGoMbAzADDMMbgydDMEMwAxsDJ8MbgzBDHAMwgxtDP4LNwzCDP4Lnww1DKAMcgzDDAEMwwygDAEMNQw4DKAMxAyiDDoMogzFDD0MoQw+DMYMPwzHDD4MPwwHDMgMdgzQC0AMzgtFC0EMnQvJDHgMegx7DAkMCAzKDMsMpAxFDMwMCAwKDMoMRQxGDMwMzAxGDM0MQwzODEQMCgx9DMoMfAzNDEYMzwx/DEgMqgzQDIIMhwxRDKwM0QysDCEMgwzRDCEM0gzRDIMMgwytDNIM0AyrDIIMhgzTDIUMhwysDK4MVAzTDIYM1AyrDNAMVAywDNMMrgzVDFYMiAzWDK0M1wxWDNUMiAzqC9YMsQxWDNcM1gzqC7IMVwyyDOsLhAvYDMgKhAuLDNgMyQrZDLcLWQzaDCsL2gzbDCsL2QzJCigM2wyMDCsLjAxoCl4LjwwpDI4MWwxcDNwMjwzdDJIM3gySDN0MXwzfDJEMtAzfDF8MtAxgDOAMugzyC7kMuwzhDJMMtwyTDOEM4gxkDLoMZAzzC7oMZAziDLsMlgxlDOMM4wxlDJUMvQyYDOQMlQxmDOUMlwxoDDAMZwwyDOYMagy/DDIMmwznDDQMaQwzDMAMNAznDJ0M6AxrDJwMbQzpDJ4M6AxvDGsM6AzqDG8McAzrDHIMcQxvDOoMcQzqDHMM7Aw3DDYM7QzEDDoMdAztDDoM7gzvDKEM7wzwDDwMoQzvDDwM8QzFDMQMxAzFDKIM8AwEDAMMPAzwDAMM8gzuDKEMOwzOC/MMxgzyDKEMdQw9DPQMxgw+DMcMdQz0DEAMxww/DMgMyAwHDHcM9QzOC0EMeQx3DNIL9QxBDKMM0Qv2DEIMeAz3DHoMywx5DAgM+AyjDKQM9wz5DHoM+AykDMwMegz5DHsMpgx7DPkMpQx7DKYMzQx8DPoM+wz8DEQM+gx/DM8M+gx8DH8M/QxHDKYM/Ax+DEQMRwz9DIAMqQx+DPwMzwyBDP4MSAyBDM8M/wxLDIAMqAxLDP8M/gyBDKkMhQwADYQMAA2qDIQMrgwBDdUMAg0BDa4MrAwCDa4MrQwDDdIMrQzWDAMN1AwEDasMBA2vDKsMtQsFDbAMBA0GDa8MtQsHDQUNCA2xDNcM1gyyDAkNtQuJDAcNCA2ZCbEMCg2ZCQgNrwwGDYoMCw3MCQoNCg3MCZkJCw0mCswJCw0lCyYKXQtoCgwNJwwoC7MMJwyzDA0N2QwoDA0NDQ0oDCcMWwzcDJMK3AxcDA4NXAyQDA4N3wwPDZEMkgzeDCoMtgwqDN4MEA3fDLQMYAxiDBEN4AxgDBENYgy3DBINtwzhDBINEw27DOIM4wyVDBQN4wwVDZYMFA2VDOUMFg3kDJgM+Qu8DBcNZwwWDZgM5gwWDWcMGA3AC/kLGQ2bDGgMGg0yDL8MngzpDL8MGw2/DOkMcAzBDBwNcAwcDesM7QwdDcQMHg3vDO4MxAwdDfEMOwztDHQMHw3FDPEMBAwgDQUMxQwfDfQMxQz0DD0MnQsFDCANnQsgDckM9AwhDUAM9QwiDc4LIQ12DEAMdgwjDdELyQz3DHgMdwx5DCQNJQ32DNEL9QyjDPgM9gxDDEIMygwmDcsMQwz2DM4MzAzNDCcNzQz6DCcNpgz5DCgNRAzODPsM/QymDCgNKQ19DCoNygx9DCkN/wyADP0MfQynDCoNKg2nDCsNKw2nDKgMLA3UDNAMqgwsDdAMLQ0sDaoMAA0tDaoM0wwADYUMLg0CDawM0QwuDawM0gwvDdEMsAwADdMMsAwFDQANCQ0DDdYMiQwwDQcNsgwxDQkNBg0yDYoMsgxXDDENigwyDVkMVwy3CzENXQsMDVoMMw3tC1oMkwrcDDQNNA2NDJMKjgztCzMNjgzdDI8MDg2QDDUNNQ2QDJEMtQw2DbgMEQ1iDBINNw0SDeEMuwwTDeEMNw3hDBMN4ww4DRUNOA3jDBQNvQw5DbwMOQ29DOQM5Aw6DTkNFg06DeQMFQ07DZYMlgw7DTwNZgw9DeUMlgw8DZcMZgz7Cz0N+QsXDRgNlww8DWgMwAsYDb4MGg3mDDIMMQyZDD4Nvgw/DZoMmQxpDEANGg2/DEENaQzADEANmgw/DZwMPw1CDZwMvwwbDUENmwxDDUQNmwxEDecM6AycDEIN5wxEDZ0MnQxEDRwNbQxFDekMwQydDBwNnwxGDcAMbQzCDEUNoAxHDUYNRg2fDKAMwgw3DOwMoAzDDEcNcwzqDEgNNgxzDEgNNgxIDewM7QxJDR0NHg1KDe8M7gxLDUwNTQ1JDe0MSg3wDO8M7gxMDR4N8gxLDe4M7Qw7DE0NOwzzDE0NIg3zDM4LxgxODfIMTg3GDMcMTw0hDfQMIg31DFANdwxRDcgMUA31DFINyQxTDfcMIw0lDdELUg31DPgM9wxTDVQNywwkDXkM9wxUDVUN+AzMDCcN9wxVDfkMVQ0oDfkMygwpDSYNVg38DPsMqQz8DFYNqQxWDf4MKw2oDP8MLA0tDVcN0QwvDS4NWA0ADQUNWQ3VDAIN1QwBDQINLw3SDAMNBA3UDCwNBA0sDVoN1wzVDFkNBw1bDVgNBw1YDQUNWQ1cDdcM1wxcDQgNXQ0GDQQNXQ0EDVoNBw0wDVsNtgswDYkMMg0GDV0NtgteDTANMQ1fDQkNtgsmDF4N7AslCwsNJgxYDF4NtwvZDDENDA2MDNsMjAwMDWgKjQxgDbMMMw1hDY4M3AwODWINjgxhDd0MDg01DWINNQ2RDA8NtgxjDbUMEA20DOAMNg21DGMNuQy4DGQNuQxlDboMZg28DDkNZw06DRYNZg0XDbwMFg3mDGgNaQ1oDeYMaAw8DRkNag1rDfsLMQxqDfsLag0xDD4NQw2bDBkNwAxsDUANQg1tDegMRA1uDRwNbA3ADEYNbw3qDG0NbQ3qDOgM6wxwDXIMcQ1KDUwNTA1KDR4Ncg1zDR0NSQ1yDR0Ncw3xDB0NdA1LDfIMdQ0EDPAMTg10DfIM8Qx2DR8NBAx1DSANIA11DXcNTw0fDXYNTw30DB8NTg3HDHgNIA13DckMxwzIDHgNyQx3DVMNIQ0jDXYM+Ax5DVINeQ34DCcN+gx6DScNzgx7DfsM+wx7DVYN+gzPDHoN/QwoDXwNKw18DX0NKw3/DHwN/wz9DHwNfg0qDSsNfg0pDSoNzwz+DHoNLg1/DQINVw1aDSwNfw1ZDQINLw0DDYANXA2BDQgNAw0JDYANCA2BDQoNCg2BDYINCQ1fDYANgw0yDV0NhA0LDYINgg0LDQoNhA3sCwsNXg1YDIUN7AuEDYYNWQwyDYMNyAqHDVgMJwvHCoYN7AuGDccKiA1fDTEN2gxZDIMN2AyHDcgKhg2LDCcLiA3ZDA0NMQ3ZDIgNDA2JDVoMWgyKDTMN3AyLDTQN3AxiDYsN3QyMDY0N3QxhDYwNjg1iDTUNjw3eDI0N3gzdDI0NkA22DN4MYw22DJAN4AyRDRANEQ2SDeAMkw0SDTcNEQ0SDZMNugxlDeIMlA07DTgNOA07DRUNFA2VDTgNOA2VDZYN5QyVDRQN5Qw9DZUNaA1nDRYNOw2XDTwN+wtrDT0NGg1pDeYMmQxADT4NmA1CDT8NQQ0bDZkNmg1BDZkNQw2bDUQNmQ0bDekMHA1uDesMwgycDUUNnQ1GDUcNSA3qDG8NnA3CDOwMcgxwDcMMRw3DDJ4Nnw1yDUkNnw1JDaANoQ1xDUsNSw1xDUwNoA1JDU0Nog2jDUoNcQ2iDUoNow11DfAMSg2jDfAMTQ3zDKQNdg3xDKUNTg2mDXQNpA3zDCINpA0iDacNpg1ODagNTg14DagNpw0iDVANeA3IDFENdw2pDVMNUw2pDaoNUg15DVANdwwkDVENUw2qDVQNqg1VDVQNqw2sDXkNeQ0nDasNfA0oDVUNqw0nDXoN9gx7Dc4MrQ0pDX4NrQ0mDSkNVg17Da4Neg3+DK4N/gxWDa4NVw0tDa8NsA0tDQANWA2wDQANXA1ZDbENsQ1ZDX8NLg0vDYANWw2wDVgNsg2wDVsNsw2yDVsNsQ2BDVwNtA0uDYANWw0wDbMNMA21DbMNXg21DTANgg2BDYQNXw22DYANhQ21DV4NhQ1YDIcNhw3YDLcN2AyLDLcNtw2LDIYNuA3aDIMNiQ3aDLgN2wzaDIkNDA3bDIkNYA25DbMMDQ2zDLkNiA0NDbkNjQw0DWANiw26DTQNMw2KDbsNMw27DWENvA2LDWINvQ1hDbsNYg2+DbwNjA1hDb0NYg2ODb4Njg01Db8NNQ0PDb8NDw3ADb8N3wzADQ8NEA3ADd8M4AzBDZENwQ3gDJINwg1lDbkMkw03DcMNEw3iDMQNlA04DZYNxQ2UDZYNlw07DZQNPQ3GDZUNxw0XDWYNZg3IDccNyQ1nDWgNPQ3KDcYNFw3HDcsNPQ1rDcwNGQ3NDUMNQQ2aDRoNmA3ODUINQw3NDZsNRA2bDc8Nzg1tDUIN6QxFDZkNRA3PDW4NbA1GDZ0Nng3DDHAN0A1yDZ8Ncg3QDXMN0Q2iDXENoQ3RDXEN0g2hDUsNoA1NDdMN1A1LDXQNcw2lDfEMpA3TDU0Ndg2lDdUN1Q3WDXYNdg3WDdcN1w1PDXYN2A3ZDXcNqQ13DdkNqA14DdoNTw3XDSEN2w2nDVANeA1RDdoN1w0jDSENqQ3ZDaoNrA3bDVANeQ2sDVANVQ2qDdwNVQ3cDd0NywzeDSQNywwmDd4N3w32DCUN3Q18DVUNfA3dDeAN9gzfDXsN4Q17Dd8N4A19DXwNeg2uDeIN4w19DeANrg17DeENrQ1+DeMN4w1+DX0Nfg0rDX0NLQ2wDa8NLg20DX8NtA3kDX8N5Q1aDVcN5Q1XDa8N5g2BDbENgA3nDbQN5Q1dDVoN6A2EDeYN5g2EDYENgA22DecNgw1dDeUNhA3oDekNhA3pDYYNhQ2HDeoNtw3qDYcNhg3pDbcNiA25DV8NiQ3rDVoMWgzrDYoNuw2KDewN7Q26DYsNiw28De0Nuw3uDb0N7A3uDbsN7w3uDewNZA24DPANuAw2DfANkw3xDRENuQxkDcIN4gxlDcQNEw3yDTcNww03DfIN8g0TDcQNlw2UDcUN8w2WDZUN9A3zDZUNOQ31DWYNOg31DTkNZw31DToNZw32DfUN9g1nDckNlQ3GDfQNPQ3MDcoNFw3LDfcNPA34DRkNFw33DRgNvgwYDfkN+g1pDRoN+w1qDT4N+Q0/Db4MPw35DZgNmg36DRoNmQ1FDfwNbg3PDf0NRQ3+DfwN/g1FDZwN/Q3rDG4N6wz9Df8NSA1vDQAOSA0ADgEO7AxIDQEOAQ6cDewMAg7QDQMOBA6hDdINnw0DDtANBA7RDaENAg4FDtANnw2gDQYO0w0GDqANBw7SDdQN1A3SDUsN0A0FDnMNcw0FDqUNdQ2jDQgO1A10DaYN0w2kDQkO2A11DQgOCQ6kDQoOdQ3YDXcNCg6kDacNpg2oDQsO2g0LDqgNCg6nDdsN2g1RDQwOqg3ZDQ0O2w2sDQ4ODg6sDasNqg0NDtwNIw0PDiUNDw7fDSUN4A3dDRAO3g0mDREOEg7hDRMOqw16DeINEA7jDeAN4Q3fDRMOEQ6tDeMNEQ4mDa0N4g3hDRIO4g2uDeENFA6vDbANsg0UDrANfw0VDrEN5A0VDn8Nsg2zDRYOsQ0VDuYNtA3nDeQNtQ0WDrMNgw3lDRcOhQ0YDrUNtQ0YDhYOtg0ZDucNgw0XDrgNtg1fDRkOhQ3qDRgOXw25DRkOuA3rDYkNYA0aDhkOuQ1gDRkONA3tDRoOYA00DRoOig3rDRsONA26De0Nig0bDuwNGw4cDuwN7Q28DR0OHA7vDewNvA0eDh0OHg68Db4NvQ0fDowNvQ3uDR8OIA7uDe8NIQ4gDu8NHA4hDu8Njg0iDr4NjA0jDo0Njw0kDt4M3gwlDpANJA4lDt4MwA0QDSYOEA2RDSYOEQ3xDZINlg3zDcUNxQ3zDScO9Q32DSgOxQ0pDpcN9Q0qDmYNZg0qDsgNPA2XDSsO9A0sDi0Oxg0sDvQNxw3IDS4OLw7JDWgNPA0rDvgNxg0wDiwOMA7GDcoNyg0xDjAOzA0yDsoNyg0yDjEOMw73DcsNyw00DjMOxw00DssNLg40DscNNQ5oDTYONg5oDWkNNg5pDTcONw5pDfoNOA4ZDTkOzQ0ZDTgOPg06DvsN+g2aDTsOzQ04DpsNQA06Dj4NPA7ODZgNOw6aDZkNPQ46DkANQA1sDT0OPg4/Ds8Nzw0/Dv0NbA1ADj0OQQ7ODTwO/g1CDvwNbA2dDUAOQQ5tDc4N/g2cDUMOnA1EDkMORw1FDp0NRQ5ADp0NbQ1BDkYObw1tDUYOng1wDUcOng1FDkcNSA4EDtINBw5IDtINSQ4DDp8Nnw0GDkkOBA5KDtENSg6iDdENSg6jDaINBg7TDUsOBQ5MDqUNTQ5MDgUOSw7TDQkOpg1ODtQNTw6lDUwOTg6mDQsO1Q2lDU8O2A0IDlAOTw5RDtUNUQ7WDdUNUA5SDtgNCw7aDVMO1g1RDtcN2A1SDtkN2w1UDgoODg5UDtsN2Q1SDg0OVQ7XDVEOIw3XDVUODw4jDVUOUQ1WDgwOqw1XDg4OJA1WDlENDQ5YDtwNWA7dDdwNVg4kDd4N3w0PDlkOqw0SDlcOWA4QDt0NEw7fDVkOqw3iDRIOEQ7jDRAOFA6yDRYO6A3mDVoOWg7mDRUO5A3nDVsOrw1cDuUN5w0ZDlsOFw7lDVwOWg5dDukN6A1aDukN6g1eDhgOtw1eDuoNtw1dDl4O6Q1dDrcN6w24DRcOGw7rDRcOGg7tDV8O7Q1gDl8O7Q0dDmAOHQ5hDmAOYg4hDhwOYw5iDhwOHg5kDh0OHg4iDmUOvg0iDh4OjA0fDmYOZg4jDowNvw3ADWcOYw2QDWgOYw1oDjYNNg1oDvANaQ4pDicOxQ0nDikO9g1qDigOKQ4rDpcNLQ5rDvQN9A1rDvMNbA7IDSoOyQ1qDvYNLg7IDW0OyA1sDm0ONQ4vDmgNLA5uDm8OLA4wDm4OMQ5wDjAOcA5uDjAOzA1xDjIONA5yDjMOcw5yDjQOLg5zDjQOcw4uDnQO+A05DhkN+g07DjcOdQ6YDfkNdQ48DpgNmw12Ds8NmQ38DXcOeA55Dj8Oeg5CDv4N/A1CDnsOeQ79DT8OeQ58Dv0N/g19DnoO/Q18Dv8N/g1DDn0O/w1+DusMRA6cDQEOng1HDkUObw1GDgAOAw5/DgIOSQ6ADgMOgQ5KDgQOSA6BDgQOBw6CDkgOAg5/DgUOSg6DDoQOhQ4HDoYOhg4HDtQNSw6HDgYOhA6jDUoOhg7UDU4Oow2EDggOhA6IDggOSw4JDokOiA5QDggOiQ4JDgoOCg5UDokOUA6KDlIO2g2LDlMODA6LDtoNVA4ODowOig4NDlIODg5XDo0Ojg5YDg0Ojw5ZDpAOWQ4PDpAOkQ6SDlgOVw4SDo8OkQ5WDt4NEw5ZDo8OEg4TDo8OkQ7eDZIOkg4RDlgOEQ4QDlgO3g0RDpIOFQ7kDZMOkw7kDVsOrw2UDlwOlQ6UDq8NFA6VDq8NFA4WDpYOFg4YDpYOFQ6XDloOkw6YDhUOmQ4XDlwOXg6WDhgOXg5dDpoOWg6aDl0Olw6aDloOWw6bDpMOGQ6bDlsOmQ5cDpQOGw4XDpkOGQ4aDpsOnA5gDmEOnQ6cDmEOYQ4dDmQOZA4eDmUO7g2eDh8OIA6eDu4Nnw5iDmMOoA6fDmMOjg2hDiIOog6eDiAOIA4hDqIOog4hDqMOow4hDqQOIQ5iDqQOnw6kDmIOIw6lDo0Nnw6jDqQOpg6jDp8Opw6mDp8OjQ2lDo8NqA6/DWcOJg5nDsANkQ3BDakOww2qDpMNaQ4nDqsOqw4nDmsO9Q0oDqwOrA4oDq0OKw4pDmkO8w1rDicO9Q2sDioOyQ0vDmoOLQ4sDq4OdA4uDm0OdA5tDq8OMg5wDjEOGA33DbAOcg6xDjMOsg45DvgNbw6zDrQObw5uDrMO+Q0YDbUOsQ5yDrYOdA6vDrcOcA64Dm4O+Q21DrkOcw66DnIOug62DnIOdA66DnMOOA45DrsO+Q25DnUOdA68DroOmw04DnYObg69DrMOvQ5uDrgOug6+DrYOdw47DpkNvw47DncOzw12DsAOwA4+Ds8NeQ54DsEOtA55DsEOsw55DrQOvQ55DrMOOg49DsIOvA56DroOQg56DrwOww5CDrwOeA4/Dj4OfA55Dr0Oug59Dr4Oeg59DroOQA7EDj0OxA7CDj0OPA7FDkEO/w18DsYOfQ5DDscOxw5DDkQO6wx+DnANRQ7IDkAOxA5ADsgOQQ7FDkYOAw7JDn8OgQ5IDoIOSQ4GDocOyg6DDkoOgQ7KDkoOhQ6CDgcOfw7LDgUOyw5NDgUOhg5ODswOzQ5MDk0OzQ5PDkwOiA7ODlAOTg4LDswOzQ7PDk8OUw7MDgsOTw7PDlEOjA7QDokOig5QDs4OiQ5UDowOjA4ODo0ODA7RDosOVQ7SDg8Oig6ODg0ODA7TDtEO0g6QDg8ODA5WDtMOjw6QDtQOVw6PDo0O1Q5YDo4OVg7WDtMOVg6RDtYO1g6RDtUOkQ5YDtUOFA7XDpUOFA6WDtcOFQ7YDpcOmA7YDhUO2Q7XDpYOlg5eDtkO2Q5eDpoOmw6YDpMOGg5fDpsO2g4bDpkOHA4bDtoO2g7bDhwOXw5gDtwO2w5jDhwO3A5gDpwO2w6gDmMOnA6dDt0OHw6eDmYOnQ5hDmQO3g5kDmUO3w4jDmYO4A6fDqAO3Q7hDuIOnQ7hDt0OZA7hDp0O3g7hDmQOvw3jDo4Njg3jDqEO3w6lDiMO4A6nDp8Ovw2oDuMO5A6jDqYOJQ7lDpANJg6RDeYOaA6QDeUOkQ2pDuYOwQ2SDecOqQ7BDecOqg7xDZMNZQ3CDegOxA1lDekOww3yDeoO8g3rDuoO8g3EDekOqw5rDuwO7Q4rDmkO7g4oDmoOaw4tDu8OKg7wDmwO8A4qDvEObA7wDvIOKw7tDvMOrg4sDvQObQ5sDvIOKw7zDvgN9A4sDm8O+A3zDrIOtA71Dm8OsQ72DjMOMw72DvcNsg67DjkOMg73DnAOtA7BDvUOuA5wDvcOtg74DrEONw47DvkO+g64DvcOOg77DvsNuQ78DnUO/Q74DrYOtw68DnQO/g68DrcO+Q47Dr8OOg7CDvsOwg7/DvsOtg6+Dv0O/g7DDrwOAA94Dj4OwQ54DgAPuA76Dr0O/A4BD3UOdQ4BDzwOQg7DDnsO+g58Dr0OAg//DsIOvg7HDv0Ovg59DscOxg58DvoOwg7EDgMPAg/CDgMPAQ8EDzwOPA4ED8UOBQ/9DscO/w3GDn4OxQ4EDwYPRg7FDgcPCA9EDgEOyA5FDkcOgA7JDgMOCQ/KDoEOCQ+BDoIOCg8JD4IOgg4LDwoPRg4HDwAOAQ4ADggPyQ4MD38OgA5JDg0PCw+CDoUOhg4LD4UOyw5/DgwPhw4ND0kOhA6DDg4Pyw4PD00Ohw5LDhAPEA9LDhEPiA6EDg4PzA4SD4YODw/NDk0OEQ9LDokO0A4RD4kOEw/MDlMOFA8TD4sOiw4TD1MOig7ODhUPiw7RDhQPUQ7PDhYPVQ5RDhYPFQ+ODooO1A7SDhcPGA+PDtQOGQ/TDhoP0Q7TDhkPkA7SDtQOGA+NDo8OGg/WDo4O1g7VDo4OGg/TDtYOlA6VDhsP2Q6aDtgOlw7YDpoOmQ6UDhsPHA8bD5UO1w4cD5UOmA4dD9gOHg8dD5gOmw5fDpgOXw4eD5gO2g6ZDhsPXw7cDh4P3A6cDh8PHw+cDt0OoA7bDiAPIQ9mDp4OoA4gD+AO4g4iD90OIw+nDuAOIg8kDyMP4g4kDyIP4g7hDiUPJQ/hDiYP3g4mD+EOIw+mDqcOJw+mDiMPJA8nDyMPKA8nDyQP4g4oDyQPJQ8oD+IOow4pD6IOow7kDikPJw8qD6YOKg/kDqYOKg8nDygPKw8qDygPLA+oDmcOLQ8pD+QOKg8tD+QOLg/CDWQNww3qDqoO6Q5lDegOqw4vD2kOqw7sDi8Paw7vDuwOrA4wDyoOKA7uDq0OMQ/uDmoOLQ6uDu8OLw4xD2oO8w7tDjIP9A5vDjMPbQ7yDjQPbw71DjMPNA+vDm0ONQ8yDnEOzA02D3EO9w32DrAONQ/3DjIOaw1qDTcPOA+1DhgNsQ45D/YOOg/1DsEOag37DTcP+w37DjcP+A45D7EOuw47DzgOOA47D3YOwA52DjwPwQ4ADzoP+A79DgUPvw53Dj0PPA8+DsAOAA8+DjwPew7DDvwN/A3DDj4PPg93DvwNPw//DgIPQA//Dj8P+g5BD8YOxg5BD34OQA8MD0IPQw9EDwEPBA8BD0QPxw5FDwUPAg8DD0YPPw8CD0YPyQ5CDwwPRw9CD8kORw/JDkgPSQ8KDwsPRA9DD0kPRA5FD8cOcA1+DkoPxA7IDgMPyA5GDwMPSw9ADz8PDA9AD0sPyQ6ADkgPRA9JD0wPTA9JDwsPBg8HD8UORQ9EDggPyA5HDk0PgA4ND0gPhg5MDwsPDA9LD8sOEA8ND4cOgw7KDk4PDg+DDk4PTw9MD4YOTw+GDhIPiA4OD1APEg/MDlEPiA5SD84OiA5QD1IPUQ/MDhMPUw/NDg8PFQ/ODlIPzQ5TD88OFg/PDlMP0A6MDlQPFA/RDlUPFg9WD1UOVg8XD1UOjA6NDlQPjQ4YD1QPVQ/RDhkP0g5VDhcPVw8aD44OFQ9XD44OWA8aD1cPWA8ZDxoP1w7ZDhwPHA/ZDtgOHQ8cD9gOWQ/aDhsPWg9ZDxsPHA9aDxsPWw9cDx0PHg9bDx0P3A5bDx4PWQ/bDtoOWw8fD10P3A4fD1sPWQ8gD9sOXQ/dDl4PHw/dDl0PXw/gDiAPYA9eDyIP3Q4iD14PZQ4iDmEPIg6hDmEPZg4hD98O3w4hD2IPIw/gDl8PIw9fD2APIg8jD2APZQ5hD94OYw+PDaUO4w6oDiwPKw8oDyUPJg8rDyUPLQ8qD2QPKw9kDyoPLQ9lDykPZA9lDy0PJA5mDyUOZg9nDyUOJQ5nD+UO5w6SDWgPkg3xDWgP6A7CDS4P6Q7rDvINaQ9pDmoPag9pDi8PrQ4wD6wOaQ5pD+0OKg5rD/EO7w6uDmwP8w4yD20P8w5tD7IOzA1rDTYPGA2wDjgPbg/3DjUPNw/7Dm8PcA85D/gOcQ83DvkOcg87D7sOcw/8DrkO+Q6/DnQPdg47DzwPAA88D3UPOg8AD3UP9w52D/oObw/7Dv8Obw//DncPcA/4DgUPww7+DngPdA+/Dj0Pdw//DkAP/A5zDwEPQQ/6DnYPeQ9JD3MPcw9JD0MPAQ9zD0MPQg93D0APRw93D0IPSQ95DwoPeQ96DwkPeQ8JDwoPRg97Dz8Pyg4JD3oPfg58D0oPeg99D8oOfg9ED0wPBA9/DwYPRw5wDU0PTQ+AD8gOyA6AD0YPyg59D04Pfg8ED0QPBg9/D4EPBw8GD4EPAA4HD4IPAA6CDwgPPw97D0sPgw8NDxAPTw9+D0wPhA/LDnsPew/LDksPEA+FD4MPTw8SD1EPDw/LDoQPUA8OD04PEQ+GD4UPEQ+FDxAPDw+ED1MPEQ/QDoYPhg/QDlQPFA+HDxMPVA8YD4gPiQ9YDxUPWA9XDxUPig8XD1YPig+IDxcPiw8ZD1gPVQ8ZD4wPjA8ZD4sP1A4XD4gPGA/UDogPWg8cD40PjQ8cDx0PHQ+OD40PXA+ODx0Pjw9ZD1oPjQ+PD1oPjg+PD40PXA+QD44PXQ+QD1wPWw9dD1wPIA9ZD48PkQ8gD48PYA+QD14PXQ9eD5APkQ9fDyAPYA9fD5EPoQ6SD2EPYg+lDt8OKw8mD5MPlA8kDmMPJA6PDWMPog4pD5UPqQ7nDpYPZA2XDy4P6A4uD5gPag8vD5kPmQ8vD+wOmg+ZD+wO7w6aD+wOMA9rDyoOMA+bD2sP7g4xD5wP7w5sD5oP8Q5rD50Prg70DmwP8A7xDp0PbQ+eD7IONQ9xDp8P9g6gD7AOoA/2DjkPoQ+vDjQPtw6vDqEPNw6iDzYOng+jD7IOsg6jD7sOpA/1DqUPbg81D58PcQ+iDzcOuw6jD3IPdQ+lDzoP9Q46D6UPpg+5DrUOoQ/+DrcObg+nD/cOpg9zD7kO/g6hD3gPPA87D6gPPA+oD6kPdQ88D6kP9w6nD3YPdw+qD28Pww54Dz4Pdw4+D6sPPQ93DqsPcw+mD3kPrA9wDwUPqg93D0cPRw+tD6oPdg9+DkEPRQ+sDwUPSA+tD0cPgw+tD0gPSg+uD3ANcA2uD00Pgw9IDw0PgQ+CDwcPgA9ND68PsA9GD4APsA97D0YPfg9/DwQPfw9+D7EPsA+ED3sPTw+xD34PTw9RD7EPTg+yD1APUA+yD1IPsw9TD4QPUw+zD7QPtQ9RDxMPFQ9SD7YPhw+1DxMPUw+0D7cPUw+3DxYPuA+HDxQPiQ8VD7kPFg+KD1YPVA+ID7oPiA+7D7oPiw+JD7kPFA9VD7gPVQ+MD7gPuw+ID4oPWA+JD4sPjg+RD48PkA+RD44PkA9gD5EPYg+8D6UO3g5hD70P4w6SD6EOog6+D54O3g69DyYPlQ++D6IOvQ+TDyYPLA9nDr8PKQ9lD8APwQ/lDmcP5Q7BD2gO8A1oDsIPZA3wDZcPaA/xDcMPww/xDaoOww+qDsQP6g7ED6oO6Q7oDsUP6w7pDsUPrQ7GDzAP7g7GD60OnA/GD+4Oag/HD2kPnA8xD8gPaQ/JD+0O7Q7JDzIPnQ/KD/AOMQ8vDssP8A7KD/IOyg80D/IO9Q6kDzMPnw9xDjYPsA6gD8wPaw3ND84Paw03D80Pzw+1DjgPoA85D9APzw+mD7UO0Q9xD/kOOw9yD9IPbw+qDzcP0Q/5DnQPOw/SD6gPPg94D6sPeQ+mD9MPeg95D9MPdg/UD34ORQ/VD6wP1A98D34ORQ8ID9YPgg/XDwgPfQ/YD04P2Q+BD38PgA+vD7AP2g+DD4UPsQ/ZD38Phg/aD4UPTg/YD7IPhA+wD9sPsQ/cD9kP2w+zD4QPUQ/cD7EPtQ/cD1EPhg9UD90PVA+6D90PuQ8VD7YPtw+KDxYP3g+MD7kPuA+MD98P3w+MD94PjA+LD7kPIQ+eDr4P4w7gD5IPYw+lDrwP4Q/gDywP4A/jDiwPLA+/D+EPZg8kDpQPZw4mDr8Pvw8mDuIPJg7mDuIP5g6pDuMPlg/jD6kOaA7BD8IP8A3CD5cPxQ/kD+sO6w7kD+oOxw9qD+UP5Q9qD+YPag/nD+YPmQ/nD2oPmQ/oD+cPmg/oD5kPMA/pD5sPxg/pDzAPnA/qD8YPnA/ID+oPxw/JD2kPnQ9rD5sPMQ/LD8gPmg9sD+sPbA/0DuwPbQ8yD+0P9A4zD+wPNQ7uDy8O7w/uDzUOnw82D/APNg7vDzUO8Q84D7AO8g9uD58POQ9wD9APdQ+pD/MPNw+qD80P9A94D6EPqg/1D80P0w+mD88PcA+sD9UP9Q+qD/YPqg+tD/YP9w96D9MPdg/4D9QP9w99D3oPrQ/5D/YP+Q+tD4MP+g99D/cP1g/VD0UP2g/5D4MP+g/YD30Prw9ND64PgQ/ZD9cPgg+BD9cP2w+wD68P+w+GD90P+w/aD4YPsg+2D1IPtA+zD/wPtA/8D7cP/Q+5D7YPig+3D/4P3g+5D/0P/w/fD/0P3w/eD/0Puw+KD/4PvA9iDwAQIQ++D2IPYg++DwAQARBjD7wPkw8CECsPKQ8DEJUPwA8DECkPZA8rDwQQZQ8FEMAPZA8FEGUPZA8EEAUQLg+XDwYQmA8uDwYQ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DhATEJoQnhCUEO8PFxDPD58Qzw+dEJ8QFBAPEKAQnhDvD24QLBAvEHIQnBAwEPIPzQ9LEG0QFxCfEKEQExCiEJoQFRAUEKAQoBCjEBUQLRBuEBAQcBAREG8QTRAXEKQQpBAXEKEQFRCjEEoQExAxEKIQohAxEKUQTRCkEE4QMRB1EKUQcxAZEHcQrg9KD1IQUBA1EKYQNRB7EKYQpxB7EFMQURBUEKgQVBB6EKgQfRA9EAMQWhB+EAIQqRB9EF0QgRCpEF0QghBeEKoQqhBeEH8QWxDiD6sQ4g/jD6sQgRCsEKkQrRCsEIEQrhCtEIEQghCuEIEQrxCuEIIQrxCCEKoQrBCtELAQrxCHEK4QgxCWD4QQiRCtEK4QhxCJEK4QrRCLELAQiRCLEK0QrxCIEIcQaA8/ECIQixCKELEQXxAGELIQXxCyEIwQQxBlEI4QQxCOELMQYxBDELMQtBBHELUQRBC1EEcQRBCPELUQJxC2EI8QJxBnELYQZxC3ELYQkRC3EGcQuBBqEJIQlBC5EJIQzA+6EPEPoBAPEJgQaxAsELsQbhC8EJ4QKxCbEG8QLBByELsQLRC9EG4QvBBuEL0QcRBwEL4QcRC+EHIQSxBzEL8QnBBMEDAQMxBOEMAQdRAyEMEQ1g8aEDIQSg92EFIQwhB6EHgQGhBREMMQUxB5EMQQxBCnEFMQexCnEKYQURCoEMMQABA6EDkQxRBWEHwQOhC+D1gQWRDGEFoQqhB/EMcQyBCvEKoQ4w+DEKsQwg8+EMkQsBCLELEQyhCIEK8QihCNEMsQsRCKEMsQyhCOEIgQzBCMELIQjRCMEMwQZBBjELMQRRDNEEYQ6g/OEEUQZhDOEOoPzxCQEEcQ0BBoEEYQ0RBmEGoQahC4ENEQaBDQEGkQ0hC4EJIQaRCXECkQuRDSEJIQ0xCTENQQlRCTENMQ1RCZEEkQnRDxD7oQKhDWEMwPKhDXENYQnhC5EJQQ2BDOD20QKhCaENcQlRDZEJsQmRDVEJwQbxCbENoQSxC/EG0QoxCgENsQnBDcEEwQdxDdEHMQpBDAEE4QdRDeEKUQdRDBEN4Q3xBPEHQQdhBPEN8QdxBQEOAQ4RAzEMAQeBAzEOEQeBDhEOIQMhAaEMEQ4xBQEKYQwhB4EOIQGhDDEOQQUhDlEHkQeRDlEMQQphCnEOYQpxDEEOYQehDCEKgQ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+xPRE3IUlRNWFNIT9RNXFG4UERRzFBYUVRQxFHQUMhT7E3IUFhRzFFkUMhR1FDgUGhT9E3YUMRQ2FHcUeBR5FNQTehQaFHYU1BN5FP4TXBRZFHsUXhQ4FHUUehQCFBoUXRR3FDYUGxQAFHwU/hN5FAEUPBRcFHsUfRR3FF0UXRQ+FH0UPBR7FB4UHhR7FH4UPhRCFH0UQBReFCEUIRReFGMUCBR/FB0UHhR+FAoUfhRkFAoUgBQDFGEUZBO7E4EUZBOBFEUUCBQHFH8UgBTvEwMU7xOAFEkU2xPaE2UUSBQjFGUUJBQMFEoUphMkFKcTjhMNFEsUxRNmFA0UxhMmFCUU3RPzE2cUaRThEoIUqBMiE4MUqhNRFBAU5RJQFFEULRSEFFQUhBQtFBIU+BNVFHEU0xMUFFgUUhRzFBEU/RPkE4UUhRTkE28U1BNYFHgUdhT9E4UU5hMZFDMUhhRXFC8UWRRzFIcUdxR0FDEUWxSGFC8UiBSGFFsUexRZFIcUXhR1FIkUXxSIFFsUehRhFAIUfBQAFBwU1RMBFIoUHRR/FIgUXxQdFIgUQhSLFH0U1hOMFBwU1ROKFEMURBSLFEIU1hMFFIwUixREFOoTYxSNFAsU7BMLFI4U3BOPFEwU3BNnFI8U4RLeE4IUgxQiEw4U4RM5EygUqRNPFJAUqROQFOMTEBRRFJEUkRPjE5IUkROSFGsUVxSTFG4UlBRzFFIUEhSVFIQUlRQSFDAUdBSWFFUUMhRyFJcUlRQwFFoUdRQyFJgUmBQyFJcUWhQ6FJkUmhR0FHcUiRR1FJgUhxSbFHsUexSbFJwUmhR3FJ0UYBSeFDoUnRR3FH0UexScFH4UiRSfFF4UixSdFH0UYxReFJ8UfhSgFGQUoRRkFKAUnxSNFGMUZBShFEYUohSjFEgUYhRIFKMU6hMiFKQU6hOkFIsUCxSNFI4USBRlFKIUJBRKFKcT8xPHE6UU0RJNFGoUgxSmFKgTqBOmFE8U9BOnFCwUbhSnFPQTUxOoFFMUUxNUFKgUqRRUFIQUbxQTFHAUVRNxFKoUVRSrFHEUhRRvFKwUVRSWFKsUVxStFJMUcxSUFIcUrhSWFHQUVxSGFK0UrhR0FJoUmhSdFK8UsBRhFHoUsRQBFHkUARSxFIoUiBR/FLIUnBSgFH4UnhRgFLMUYBRiFKMUYBSjFLMUtBSAFGEUBBRDFLUUBBS1FAYU+BK2FMsStBRJFIAU2hNHFKIUohRlFNoTZhQlFLcUJhS4FCUU8BO5FPET8RO5FGgUjxNOFOITyBNtFCsUbxRwFLoULhS7FHAUchTRE7wU/BPSE70UVhS+FNIThBSVFKkUlxRyFLwUlRRaFJkUdhSFFKwUvxR2FKwUdhS/FHoUiRSYFMAUhhSIFK0UOhTBFJkUrhSaFK8UrRSIFLIUOhSeFMEUwhSvFJ0UiRTAFJ8UnRSLFMIUixTDFMIUtBRhFMQUixSkFMMUBRTFFIwUBhS1FIEUuxMGFIEUShRJFLQUtBTGFEoUShTGFKcT7RPZE8cU7RPHFMUUBRTtE8UUDRRmFLcUyBTwE0wUDRTJFEsU8BPIFLkUxxM4E6UUpRQ4E8oUahSDFA4U4RPKFDgTURTLFJEU4xOQFJIULBTMFG0ULBSnFMwUVBSpFKgU0RP8E7wUbBRYFBQUbhSTFKcUzRSUFFIUuhSsFG8UMxTOFFYUzxR4FFgUlBTQFIcUrhTRFJYUMxTSFM4UGRTSFDMU0BSbFIcUeBTTFHkUGRQbFNIU0BTUFJsU0hQbFNUUmxTUFJwUvxSwFHoUGxR8FNUUsBTEFGEUfBQcFNYUfxTXFNgU2BSyFH8UnBTUFKAUjBTWFBwUfxTZFNcUjRSfFNoURRSBFNsUBxRFFNkU2RR/FAcURxTLEtwUohRHFNwUohTcFKMUpxPGFGYTjxTdFEwU3RSPFGcU3hRnFPMT3xTyE2gU3xPgFOATURRQFMsUUhThFM0UUhSsE+EU0hO+FL0UlhTiFKsU0RTiFJYUvBTjFJcUlxTjFJgU4xTkFJgU0RSuFOUUeBTPFNMUmBTkFMAUrhSvFOUU5RSvFOYU5BTnFMAUrRSyFOgU6BSyFNgU6RTBFJ4UrxTCFOYUeRTTFLEUnxTAFOcU6hSgFNQUnxTnFNoUoBTqFOsU6xShFKAUsxSjFNwUtBTEFOwURhShFO0URhTtFPgSxhS0FOwUpRNmE+4U2RPsE8cUTBTvFMgUJxRLFPAUaRS4FCYUJxTwFE0U8hPfFN8TKBTxFOETkBRPFKYUEBSRFPEU8RQoFBAUuhRwFLsUcRTyFKoUqxTiFHEUcRTiFPIU8xRYFGwU9BSnFJMUlBTNFPUUlRT2FKkU9xSsFLoU8xTPFFgUrRT0FJMU0BT1FPgU9RTQFJQUlRSZFPYUrRToFPQU9hSZFPkU1BTQFPgUwRT6FJkUsBS/FPsUwRTpFPoU/BTqFNQUfBTWFNUUwxT9FMIUtRRDFIoUpBT9FMMUjRTaFP4UjBTFFNYURRTbFNkUyxK2FP8UyxL/FNwUZhPGFAAVxhTsFAAVIhSlEwEVIhT9FKQUtxQCFQ0UDRQCFckUJRQDFbcUTBQEFe8UTBTdFAQVaRSCFAUV8xOlFN4UThQqFAYVBhXiE04UKRQPFAcVKxQIFWwUKxQJFQgVKxRtFAkVqBQKFVMUqBQLFQoVCxWoFKkULhSqFLsU/BMMFbwU/BO9FAwVVhQNFb4UrBT3FA4V5BQPFRAV5BTjFA8V9BToFBEVvxSsFA4VERXoFBIV1BT4FPwUmRT6FPkUDhX7FL8U5BQTFecUEhXoFBQV6BTYFBQVsBT7FBUVsBQVFcQU5hTCFBYVnhSzFOkUFhXCFP0UxRQXFdYUoRTrFO0U+BIYFbYUGRXcFP8UARX9FCIUjhSNFBoVjhQaFewTJRS4FAMVuRTIFBsVBRUcFbgUHRXdFGcUBRW4FGkU3hQdFWcU3xQeFd8TUBQpFB8VUBQfFcsU8xRsFAgVzBQgFW0UpxQhFcwUUxQKFSIVuhS7FCMVvBQMFeMU9BQRFacUpxQRFSEVqRQkFQsVJBWpFPYU0RQlFeIUVhTOFA0VJBX2FCYV0hQnFc4UJhX2FPkUJRXRFOUUKBX8FPgUEBUTFeQU0hTVFCcVExUpFecUKhXqFPwU1xQrFdgU2BQrFRQV6hQqFSwV6RSzFC0VLhXEFBUVLxXnFCkV5xQvFdoUKxXXFNkU6hQsFTAVMBXrFOoULRXcFBkVsxTcFC0VLhXsFMQULhUAFewULxX+FNoUpRPuFDEVjRT+FBoVuBQyFQMVSxTJFDMVNBVoFLkUSxQzFfAUBRWCFN4THhXgFN8TyhThEzUVNRXhE/EUIxW7FDYVqhQ2FbsUVROqFC4UqhTyFDcVOBXjFAwV9xS6FCMV4hQlFTkVOBUPFeMUDhX3FDoVEBUPFTsVEhU8FREVJRXlFD0VzxQ+FdMUPhU/FdMUPRXlFEAVEBU7FRMVFBU8FRIVKBUqFfwU5RTmFEAVOxUpFRMV0xQ/FUEVQBXmFEIV0xRBFbEU5hQWFUIV1hRDFdUURBWKFEEVQRWKFLEURBW1FIoUtRRFFYEU6xQwFe0U7RQYFfgSZhMAFe4ULxVGFf4UtxQDFUcVHBUyFbgUaBQ0Fd8UgxRIFaYUkBSmFEkVkBRJFUoVkBRLFZIUShVLFZAUkhRLFWsUyxRMFZEUzRThFE0VrBNTFOEUCxVOFQoVORXyFOIUIRURFU8VUBX1FE0VTRX1FM0UURVOFQsVCxUkFVEV9xQjFVIVORUlFVMVzxTzFFQV9RRQFfgUDxVVFTsVzxRUFT4VUBUoFfgUPRVTFSUVOxVVFVYV+hRXFfkUOxVWFVgVPBUUFVkVWhU8FVkVKBVbFSoVOxVYFSkVWxVcFSoVKRVYFV0VKxVeFRQVXhVZFRQVLBUqFVwV6RQtFV8VQhUWFWAVKRVdFS8VABUuFWEVFhX9FGAVYBX9FAEVtxRHFQIVGxXIFGIVNBW5FBsVphRIFUkVaxRLFWMVYxUqFGsUyxQfFWQVyxRkFUwVTBXxFJEUIRUgFcwUIRVPFSAVUxRlFeEUUxQiFWUVChVOFSIVOBVVFQ8VZhUNFc4UPBVnFREVZxU8FWgVURUkFSYVOhX3FFIVzhRpFWYVaRXOFCcVaBU8FVoVKBVQFWoVOhVrFQ4VbBVWFVUVbBU9FW0VbBVtFVYVaBVaFW4VaxX7FA4VPRVAFW8VbRU9FW8VWBVWFW0VJxXVFHAVWhVZFW4VaBVuFXEVahVoFVsVahVbFSgVVxX6FHIVbRVvFXMVcRVbFWgVchX6FOkUdBUVFfsUXRVtFXMVWBVtFV0V1RRDFXAVcRVuFVkVQBVCFW8VLhUVFXQVYRUuFXQVXRV1FS8VdhW1FEQVXBV3FSwVLBV3FTAVeBVgFQEVtRR2FUUV2RTbFHkVKxXZFHkVXhUrFXkV7RQwFRgV/xS2FHoV/xR6FRkVRhV7Ff4UxRTHFBcVyBTvFGIVfBUcFQUVfRXeE34V3hPiE34VfhXiEwYVpRTKFH8VSBWDFGoUNRXxFIAVTBWAFfEUORWBFfIUghU4FQwVDBW9FIMVZxVPFREVTRWEFVAVUxWFFTkVhhVVFYIVghVVFTgVhBVnFWgVahWEFWgVUBWEFWoVURUmFYcVUxVsFYUVhhWFFWwVVRWGFWwVUxU9FWwVWxVxFVwVbxVCFXMVXhWIFVkVcRVZFYgViRVxFYgVXBVxFYkVYBWKFUIVQhWKFXMVXRVzFXUVdRVzFYoV1hSLFUMVdxVcFYkVjBWNFRkVLRUZFY0VYRWOFQAVYBV4FYoVdRWPFXsVLxV1FXsVLxV7FUYVixXWFBcVGRV6FYwVABWOFe4U/hR7FRoV7BMaFccUkBUXFccUyRQCFZEVkhUEFd0UyRSRFTMVkhXdFB0V8BRqFE0U4BSTFeAT4BOTFQ8UfxXKFDUVKRQHFZQVKRSUFR8VTxWVFSAVlRVPFZYVIhWXFWUVqhSYFTYV8hSBFTcVDBWDFYIVlhVPFWcVZxWEFZYVghWFFYYVOhVSFZkVaxU6FZkVPxWaFUEV6RRfFXIVmhVEFUEVXxUtFY0VXhWbFYgViBWbFXcViRWIFXcVjhVhFZwVihV4FY8VdRWKFY8VFxWQFYsVXhV5FZsVthQYFZ0VthSdFXoVARWlEzEVARWeFXgVAhVHFZ8V7xSgFWIVoBXvFAQVMxWRFaEVfBUFFd4TSBVqFKIVkxUHFQ8UKhRjFaMVoxUGFSoUIBWVFW0UTRWkFYQVhBWkFZYV4RSkFU0V4RRlFaQVIhWlFZcVpRUiFU4VIxU2FaYVNhWYFaYVhRWBFTkVhRWCFYEVghWDFYEVCBVUFfMUpxVOFVEVpxVRFYcVJhX5FFcVJxVwFWkVcBVDFagVnBVhFXQVqBVDFYsV2xSBFHkVMBV3FakVGBUwFakVGBWpFZ0VehWdFYwV7hSOFaoVARUxFZ4VexWPFRoVxxQaFasVxxSrFawVpRR/Fd4UCBUJFa0VlhWkFZUVvhSuFb0UvhSvFa4VDRWvFb4UsBVUFQgVThWnFaUVUhUjFbEVsRUjFaYVDRVmFa8VVBWyFT4VaRVwFbMVqBWzFXAVnBV0FbQVjRWMFbUVdxWbFakVjxWeFRoVxxSsFZAVAhWfFZEVBBWSFaAVHBW2FTIV3hSSFR0VoRXwFDMVfxU1FbcVlRUJFW0UpRW4FZcVqhS5FZgVgRWDFTcVpxW4FaUVVBWwFbIVmRVSFbEVPhWyFT8VshW6FT8VPxW6FZoVXxWNFbUVixW7FagVvBW1FYwVuxWLFZAVdhW9FUUVeRWBFEUVqRWbFXkVvBWMFZ0VMRXuFKoVjxV4FZ4VRxW+FZ8VRxUDFb4VthUcFb8VfBW/FRwV3xTAFR4VwBXfFDQVwRUHFZMVCBWtFbAVgxW9FDcVwhVmFWkVchVfFcMVmhXEFUQVXxW1FcMVRBXEFXYVjhWcFcUVnRWpFcYVGhWeFasVMhXHFQMVxxUyFbYVYhXIFRsVyRWSFd4UfBXeE8oVyhXeE30VohXLFUgVBhWjFcwVzBV+FQYVNRXNFbcVSBXLFUkVwRWUFQcVTBXNFYAVzRU1FYAVzhUJFZUVlRWkFc4VZRXPFaQVlxW4FWUVZRW4Fc8VphWYFdAVmBW5FdAVqhQ3FbkV0RW4FacVsRWmFdIV0BXSFaYVsBXTFbIV0RWnFdQVpxWHFdQVmRWxFdUV1BWHFSYVaxWZFdYV1hWZFdUVwhVpFbMVmhW6FcQVxRWcFbQVxBW9FXYVxRXXFY4V2BV5FUUVeRXYFakVqRXZFcYVnRXGFbwV1xWqFY4V3hR/FdoVpBXPFc4VvRSuFdsVrhWvFdwVrRXdFbAV3hWvFWYVsBXdFdMV1RWxFdIVwhXeFWYV1BUmFd8V3xUmFVcVuhWyFeAVVxVyFeEV+xTiFXQVqBXjFbMVdBXiFbQVtRW8FeQV5RW7FZAVqRXYFdkVnhUxFeYVnhXmFasVrBWrFecVrBXnFZAVAxXHFb4VGxXIFegV6RWgFZIV6RWSFckVvxV8FcoVwBXqFR4V2hXJFd4UoRXrFfAUHhXqFeAU6hXsFeAU8BTrFWoU6xXtFWoU7RWiFWoUSRXLFUoVwRXuFZQV7hUfFZQVZBXvFUwVTBXvFc0VCRXwFa0VCRXOFfAVvRTbFTcVrhXcFdsVrxXeFdwV0xXxFbIV8hXCFbMV4BWyFfEV8xW0FeIV4xWoFfQVwxW1FeQVxRW0FfMV5RX0FbsV9BWoFbsVkBXnFeUVRRW9FfUVRRX1FdgVqhXXFfYVMRWqFfYVGxXoFfcVnxX4FZEVkRX4FfkVNBX3FcAV9xU0FRsVkRX5FaEVtxXaFX8VzRX6FbcV+xXMFaMVyxX8FUoVSxVKFf0VSxX9FWMVZBX+Fe8VrRXwFf8VABbPFbgVARa4FdEVARbRFdQV1hUCFmsVaxUCFvsU8hWzFeMVuhXgFQMW4RVyFQQWchXDFQQWuhUDFsQVwxXkFQQWAxa9FcQV1xXFFfMVBRbGFdkVvBXGFQUWMRX2FeYV5xWrFQYW+BWfFb4VthW/FQcWfRV+FQgWfhXMFQgW4BTsFZMV7BUJFpMVCRbBFZMVohUKFssVYxX7FaMVHxXuFQsWCxZkFR8VzxUMFs4VNxUNFrkV2xUNFjcV3BUOFtsV/xUPFq0VDxbdFa0VuBUBFgAW0hXQFRAW3RXxFdMVARbUFd8V1RXSFdYV3hXCFREW8hURFsIV+xQCFuIVAxbgFRIW9BXyFeMVvRUDFhMWBBa8FQUW5BW8FQQW8xX2FdcV2RXYFRQWqxXmFQYWxxW2FRUWoBUWFmIVYhUWFsgV6RUWFqAV6RXJFRcWoRX5FRgWBxa/FcoVGBbrFaEVGRbaFbcV7RUKFqIVChb8FcsVzRXvFRoW+hXNFRoWzxUAFgwWuRUNFtAVDhbcFd4VDxbxFd0V1hXSFRAWEhbgFfEV5RUbFvQVHBYbFucVGxblFecVvRUTFvUV2RUUFgUWHBbnFQYWBxYVFrYVHRb3FegVFxYWFukV9xUeFsAVwBXsFeoVyRXaFRkWzBX7FQgWCRbuFcEV/BX9FUoVzhUMFvAV2xUOFg0W8RUfFhIW8xXiFSAWIRbzFSAWIhbzFSEWIxYTFgMWIhb2FfMV2BX1FRQWBhbmFRwW+BW+FSQWxxUlFr4VFRYlFscVHRboFSYW6BUnFiYWyBUoFugV6BUoFicWFRYHFikW9xUdFioW9xUqFh4WKRYHFsoVKRbKFSsWyhV9FSsWHhbsFcAVfRUIFisWGRa3FSwW+hUsFrcV/RUtFmMVLRb7FWMVZBULFv4VLhb/FfAVDBYuFvAV0BUNFi8WABYwFgwWARYwFgAWLxYQFtAV3hUxFg4WDxYyFvEVMBYBFjMWARbfFTMW3hU0FjEW3hURFjQWHxbxFTIW3xVXFTMWNRYSFh8WVxU2FjMWVxXhFTYW8hX0FTcWAxYSFjUWAxY1FiMW4RUEFjYWGxY3FvQVNhYEFjgWBBYFFjgWIhY5FvYV9RUTFhQWBRYUFjoW5hX2FTkWHBbmFTkWFRY7FiUWPBb4FSQW+BU8FvkVPRYeFioWKRYrFj4WKxYIFj8WQBYKFu0VDRYOFi8W/xVBFg8WLhZBFv8VMBYuFgwWMRYvFg4WDxZBFjIW1hUQFkIWQhYCFtYVNxY0FhEWERbyFTcWOBYFFjoWORZDFhwWGxYcFkMWOhYUFhMWJBa+FUQWvhUlFkQWRRY7FhUWFRZGFkUWFRYpFkYWPhZGFikWPRZHFh4WPhYrFkgWHhZHFuwVKxY/FkgWSRbsFUcWPxYIFvsV7BVJFgkWLBb6FUoW/BUKFkAWShb6FRoW/RVLFi0WQRYuFkwWLhYwFkwWEBYvFk0WMRZNFi8WTBYwFk4WMBYzFk4WQhYQFk0WMRY0Fk8WUBYfFjIWNRYfFlAWMxY2Fk4WQhYgFgIWURY1FlAWNhZSFk4WAhYgFuIVURYjFjUWGxZTFjcWVBZSFjgWNhY4FlIWVRYiFiEWGxZDFlMWOhYTFiMWVBY6FiMWOBY6FlQWVRY5FiIWQxY5FlUWOxZFFlYWVxYdFlgWJhZYFh0WFhZZFsgVHRZXFioWFhYXFlkWPRZXFloWVxY9FioWPBYYFvkVWxZGFj4WFxbJFVwWRxY9FloWCRZdFu4VXRYLFu4V/RX8FUsWQRZMFl4WTBZOFl4WTRYxFk8WQRZQFjIWXhZQFkEWTRZfFkIWTxZfFk0WNBY3Fk8WXxYgFkIWYBYgFl8WTxZTFmAWNxZTFk8WYRYjFlEWYBZVFiAWVRYhFiAWUxZVFmAWVBYjFmEWUhZUFmEWQxZVFlMWJRY7FmIWOxZWFmMWYhY7FmMWRRZkFlYWWBZlFlcWWRYXFlwWZhZFFkYWZhZGFlsWXBbJFRkWGBZnFusVaBZHFloWPhZIFlsWSRZHFmkWahZIFj8WahY/FvsVSRZpFl0WCRZJFl0WShYaFu8VXhZRFlAWTxZgFl8WXhZhFlEWThZSFl4WUhZhFl4WRBYlFmsWbBZYFiYWKBbIFVkWbRZWFmQWbhZkFkUWVxZlFm8WbhZFFmYWVxZvFloWbxZoFloWWxZwFmYWRxZoFnEWWxZIFnIWcBZbFnIWRxZxFnMWRxZzFmkWSBZqFnIWXRZpFnQWCxZdFnQWLRZqFvsV/hULFnUW/hV1Fu8VJBZEFnYWdxZYFngWeBZYFmwWeRYnFigWbRZjFlYWWBZ3FmUWehZtFmQWbhZ6FmQWbxZ7FmgWfBYZFn0WZxbtFesVfRYZFiwWahZ+FnIWaRZzFn8WQBaAFvwV/BWAFksWLRZ+FmoWaRZ/FnQWgRZKFu8VYhZrFiUWJhYnFmwWghYkFnYWgxZiFmMWYxZtFoMWJBaCFjwWZRZ3FoQWhRZvFoQWhBZvFmUWPBaGFhgWfBZcFhkWcBaHFmYWbhZmFocWcRZoFnsWchaIFnAWiBZyFn4WLRZLFokWCxZ0FnUWihZsFicWaxZ2FkQWixZiFoMWgxaMFosWjRZ3FngWjhaNFngWeRYoFlkWbRaMFoMWjxaEFo0WdxaNFoQWehaMFm0WkBaMFnoWkBZ6FpEWjxaFFoQWhhZnFhgWkRZ6Fm4WkRZuFpIWexaFFpMWbxaFFnsWkhZuFocWlBZxFnsWZxaVFu0VhxZwFpYWlBaXFnEWQBbtFZUWlhZwFogWcRaXFpgWcxZxFpgWShaBFpkWmRYsFkoWiBZ+FpoWcxaYFn8WfxaYFnQWSxabFokWfhYtFokWbBaKFngWJxZ5FpwWnRaLFowWnRaNFo4WeRZZFp4WPBaCFoYWjxadFowWjRadFo8WnhZZFlwWjxaMFpAWkRafFpAWjxaQFp8WjxafFoUWoBaRFpIWnxaRFqAWkxafFqEWnxaTFoUWkxaUFnsWlxaUFqIWfRYsFpkWoxZAFpUWpBaWFogWoxaAFkAWlxaiFpgWfhaJFpoW7xV1FqUWpRaBFu8VdhZrFqYWJxanFooWJxacFqcWqBapFosWnRaoFosWjhaoFp0WqhaCFnYWhharFmcWoBahFp8WZxarFpUWrBaTFqEWkxasFpQWhxaWFpIWlBasFqIWpBaIFpoWmBaiFq0WmBatFq4WrxaaFokWmBauFnQWdBauFnUWaxZiFrAWeBaxFrIWqRZiFosWshaOFngWihaxFngWeRazFpwWeRaeFrMWoBa0FqEWtRahFrQWoRa1FqwWlha0FpIWoBaSFrQWtBaWFrYWtxaiFqwWpBaaFrYWlhakFrYWoha3Fq0WpRa4FoEWuBaZFoEWmxZLFrkWSxaAFrkWmxavFokWmhavFroWdhamFqoWqBaOFrIWuxaCFqoWgha7FoYWnhZcFrwWXBZ8FrwWuxa9FoYWtRa0Fr4WvhasFrUWtxasFr4WthaaFr8Wmha6Fr8WrRa3FsAWwBauFq0WaxawFqYWqRawFmIWwRapFsIWqRaoFsIWqxbDFpUWfRaZFrgWxBajFpUWtha/FsUWtBa2FsUWvha0FsUWxha+FsUWvhbGFscWtxa+FscWmxbIFq8WyBa6Fq8WtxbHFskWwBa3FskWwBbJFsoWrhbAFsoWyhbLFq4WrhbLFnUWyxalFnUWshbCFqgWnBazFqcWsxaeFrwWvBZ8FswWvRarFoYWzBZ8Fn0WoxbNFoAWgBbNFrkWxRa/Fs4WxhbFFs4WxxbGFskWyBabFrkWphbPFqoWqRbBFrAWshbQFsIWsRbQFrIWwxbEFpUWuBalFtEWzha/FroWxhbOFtIWyRbGFtIW0hbKFskWzxamFtMWsBbTFqYWihanFtQW1RbBFsIWuBbWFn0W1xbLFsoW2BbIFrkW2Ra6FsgW2ha6FtkWzha6FtoW0hbOFtoWyhbSFtsWsRaKFtQWqhbcFrsWzxbcFqoWzBZ9FtYWxBbNFqMWyxbRFqUW2hbZFtsW0hbaFtsWwRbdFrAW3hbdFsEWwRbVFt4WpxazFt8WvBbfFrMWvBbMFuAWuBbRFtYWxBbhFs0W4hbQFuMWsRbkFtAW1BanFuUW5RanFt8W5hbeFtUWwhbmFtUWwhbiFuYW4hbCFtAWuxbnFr0WvRbnFqsW5xboFqsW6BbDFqsW0RbpFtYWyhbbFuoWsBbdFusW4xbQFuQWsRbUFuwW5BaxFuwWzxbtFtwW0xbtFs8W3hbuFu8W5hbuFt4WzBbWFvAW6BbEFsMW8BbWFukWyBbYFvEW2RbIFvEW5hbyFu4W4hbzFvQW8xbiFuMW5hb0FvIW4hb0FuYW3xa8FvUW3Bb2FrsWvBbgFvUW9hbnFrsW6BbhFsQW9xbRFssW6RbRFvcW2Ba5FvgW8RbbFtkW6hbXFsoWsBb5FtMW3hb6Ft0W7xb6Ft4W+hbvFvsW7hb7Fu8W8xb8Fv0W3BbtFv4W8hb7Fu4W/xb7FvIW/Rb0FvMW3Bb+FvYW8hYAF/8W8hb0FgAX4BbMFvAW4RYBF80WARe5Fs0WAhf3FssW2xbxFuoW1xbqFgMXBBfjFgUX4xbkFgUX8xYEF/wWBBfzFuMW5RbfFvUW5Rb1FgYX+xb/FgcX9Bb9FggXCRcAF/QWCBcJF/QW4RboFgoX4RYKFwEXARf4FrkW8RbYFgsX6xbdFgwXDRfrFgwX7BbUFg4XDBfdFvoW+xYPF/oW+xYHFw8XCBf9FhAX/BYQF/0W9RbgFhEX/xYSFxMX/xYAFxIXABcJFxIXFBcKF+gW2Bb4FgsXCxcVF/EW8RYVF+oW1xYDFwIXAhfLFtcW+RawFusWDBf6FhYXFxcFFxgX+hYPFxYXFxcEFwUXGRf8FgQXBxcaFw8XGRcQF/wWExcaFwcXExcHF/8W9hYbF+cWCRcIFxwXEBccFwgXGxfoFucWExcSFx0XHhcSFwkXHxcdFxIXHhcfFxIX9xYgF+kWCxchFxUX6hYiFwMXIhfqFhUX7RbTFiMX+RYjF9MWBRfkFhgXGBfkFiQX7BYkF+QW1BblFiUXJRflFgYXDxcmFxYXBBcXFxkX9RYRFycXKBcaFxMXKBcTFx0XHhcJFxwX6BYbFxQXHxcpFx0XKhcfFx4XHxcrFykXKhcrFx8XIRcpFysXKhcsFysXIBf3Fi0XARcuF/gWFRchFysXLBcVFysXIhcVFywXLxcCFwMXLRf3FgIXIRcLFzAX1BYlFw4XMRcNFwwXDBcyFzEXFhcyFwwXJhcyFxYXMxcXFxgX9RYnFwYXGRcXFzMXDxc0FyYXDxcaFzQXGRc1FxAXKBc0FxoXEBc1FxwX4BbwFjYXNRc3FxwXHhccFzcXKBcdFzgXNxc5Fx4XHRcpFzgXORcqFx4XORc6FyoXChc7FwEXOxcuFwEXKRchFzwXIRcwFzwXIhcsFyoXOhciFyoXCxf4Fi4XPRcDFyIXIxc+F+0WGBc/F0AXPxcYFyQX7RY+F/4WGBdAFzMX/hZBF/YWQhcZFzMXERfgFjYXNBcoF0MXKBc4F0MX6RYgF/AWRBc5FzcXRRcKFxQXKRc8FzgXRBc6FzkXCxcuF0YXRhcwFwsXPRciFzoXPRcvFwMXAhcvF0cXJBfsFkgX/hY+F0EXMxdJF0IXShcmFzQXSxdKFzQXGRdCFzUXIBc2F/AWNxc1F0wXOBdNF0MXTBdEFzcXThdPFyAXRRdQFwoXChdQFzsXOBc8F00XPBdRF00XIBctF04XURcwF0YXPBcwF1EXPRc6F0QXPRdEF1IXUhcvFz0XRxdTFwIXUxctFwIX+RbrFlQXVRf5FlQXVBfrFlYXSBfsFg4XVRcjF/kWVhfrFg0XDhclF1cXJRcGF1gXJxdYFwYXMRcyF1kXQBdJFzMXJxcRF1oXQRdbF/YWMhcmF0oX9hZbFxsXNRdCF1wXQxdLFzQXXRdLF0MXTBc1F1wXXhdMF1wXQxdNF10XTBdSF0QXDRdfF1YXYBckF2EXYRckF0gXDRcxF18XXxcxF1kXPxdgF2IXJBdgFz8XQBc/F2IXWhdYFycXQBdjF0kXMhdkF1kXZBcyF0oXERc2F1oXTRdRF10XUhdMF14XZRdSF14XZRcvF1IXThctF1MXPhdmF0EXYhdnF0AXZxdjF0AXWRdkF2gXQRdpF1sXSRdqF0IXWxdFFxsXQhdqF1wXNhcgF2sXGxdFFxQXShdLF2QXZBdLF2wXahdtF1wXSxddF2wXbhdsF10XXhdcF20XbxduF1EXbhddF1EXRhcuF28XURdGF28XcBcvF2UXDhdxF0gXDhdXF3IXPhcjF1UXXxdZF3MXcxdZF3QXWRdoF3QXZxd1F2MXaBdkF3YXYxdqF0kXWhc2F2sXaxcgF08XbBd2F2QXZRdeF20XUxd3F04XdxdPF04XcBdHFy8XVhd4F1QXeRdhF0gXDhdyF3EXehc+F1UXXxd7F1YXYRd8F2AXVxclF30XfRclF1gXYBd8F2IXfhdnF2IXZhdpF0EXdRdnF34XdBdoF38XfxdoF3YXdRdqF2MXgBdFF1sXbBeBF3YXghdWF3sXgxd8F2EXeReDF2EXXxdzF3sXfBd+F2IXZheEF2kXcxd0F4UXdBd/F4UXaReAF1sXhhdqF3UXhheHF2oXgRd/F3YXbRdqF4cXTxd3F2sXUBdFF4AXgRdsF24XUBeIFzsXOxeIFy4XbhdvF4kXbReKF2UXihdwF2UXeRdIF3EXixd4F1YXgheLF1YXchdXF30XjBd8F4MXjRd7F3MXjhd8F4wXjxd9F1gXfBeOF34XWBdaF48XcxeFF5AXfheOF5EXfheGF3UXihdtF4cXUBeAF4gXbheJF5IXbxcuF4kXkxdHF3AXUxdHF5MXlBdUF3gXeBeLF5UXlReLF5YXgheWF4sXlheCF5cXeReYF4MXehdmFz4Xghd7F5cXmReXF3sXjReZF3sXmheOF4wXjRdzF5AXjxdaF5sXhBecF2kXaRecF4AXgRduF5IXhxedF4oXiRcuF4gXVRdUF54XnhdUF5QXlBd4F58Xnxd4F6AXeBeVF6AXmBd5F6EXoRd5F3EXohdxF3IXoxekF5YXoxeWF5cXjBelF6YXmBelF4wXgxeYF4wXpheaF4wXpxeZF40XjReQF6cXjheaF6gXjheoF5EXkBeFF6kXqhd+F5EXWhdrF5sXqheGF34XhRd/F6kXqRd/F6sXnReGF6oXnBesF4AXgRerF38XnReHF4YXgBesF4gXgReSF6sXihedF60XdxdTF64XpBeVF5YXrxeVF6QXrxekF7AXoRexF5gXmBexF7IXsBekF6MXpReyF7MXmBeyF6UXZhd6F7QXtRejF5cXsxemF6UXtReXF5kXtheaF6YXmhe2F6gXmxdrF7cXdxe3F2sXdxeuF7cXqxeSF7gXiReIF7kXiBe6F7kXihe7F3AXuxeTF3AXkxeuF1MXvBegF70XvRexF74XsRehF74XvhehF3EXVRe/F3oXnhe/F1UXrxegF5UXvRegF68XohdyF8AXvRevF7AXshe9F7AXsRe9F7IXwBdyF30XshewF7MXtRfBF6MXsBejF8EXsxewF8EXsxfBF8IXwhe2F7MXsxe2F6YXmRfDF7UXwRe1F8MXwxeZF6cXpxeQF8QXxBeQF8UXkRfGF8cXkReoF8YXkBepF8UXxxeqF5EXqxfFF6kXnReqF60XqhfHF60XrBe6F4gXrRe7F4oXkheJF7kXvhdxF8gXyBdxF8kXvhe8F70Xvxe0F3oXyhfAF30XtBfLF2YXZhfLF4QXfRePF8oXwxfMF8EXwhfBF8wXzRe2F8IXzReoF7YXnBeEF84XxheoF80XjxebF88XrBecF84XxRerF9AXqxe4F9AXrRfHF9EXxxfSF9EX0xe3F64X0Re7F60XuBeSF7kXoBe8F8gXyBe8F74XohfAF9QX1RfAF8oXyxfWF4QXyhePF9cX2BfCF8wX2BfNF8IXpxfZF8MXzBfDF9kXxhfNF9oX2xenF8QX2RenF9sXzxebF7cXxhfaF9IXxxfGF9IXxBfFF9sXxRfQF9sXuRfcF7gX3BfQF7gXnxegF90X3RegF8gX1xePF88X1hfOF4QX2RfeF8wX2BfMF94X3xfNF9gXzRffF9oXzxe3F9MX0hfaF+AX2xfQF+EX0hfgF9EX0BfcF+EX0xeTF+IX0xeuF5MXkxe7F+MXyRdxF+QX5BdxF6IX5RfVF8oX2hffF+YX5xesF84X2RfbF+gX4BfaF+YX5xe6F6wX2xfhF+gX6RfRF+AX3Be5F+oX6xfAF9UX1xflF8oX2RfoF+wX3hfZF+wX2BfeF+wX2BfsF+0X3xfYF+0X5hffF+0X5hfpF+AX4RfcF+4X7hfoF+EXuRe6F+8X0RfpF/AXuxfRF/AX4xe7F/AXnhfxF78X1BfAF+sX8he0F/MXtBe/F/MXyxf0F9YX5RfXF/UX9RfXF88X1hf0F84XzxfTF/YX0xfiF/YX7hfsF+gX7RfwF+YX6RfmF/AX9xfiF5MX6he5F+8X3BfqF/gX+RfcF/gX7hfcF/kXkxfjF/oX3RfIF8kX8RfzF78X+xfrF9UX+xfVF/wXtBfyF8sX1RflF/wX9BfnF84Xzxf2F/UX/Re6F+cXuhf9F+8X7BfuF/kX7Bf5F/4X7RfsF/4X7Rf+F/8X8BftF/8XABjiF/cX9xeTF/oXlBfxF54X8hfzFwEY8hcCGMsXAhj0F8sX9hfiFwAY+Bf+F/kXlBefFwMYAxjxF5QXBBjrF/sXARgCGPIX/BflFwUY5Rf1FwUYBhj/F/4X8Bf/FwYY4xfwFwYYnxfdFwcY9BcIGOcXCBj9F+cXCBjvF/0XBhj+F/gXCRjjFwYYBxjdFwoY5BeiFwsY1BcLGKIX8RcMGPMX8xcNGAEYARgOGAIYBRj1Fw8YCBj0FwIY9Rf2Fw8YEBj3F/oX6hfvFxEYEhj4F+oXBxgKGBMYChjdF8kXAxgMGPEXCxjUFxQY1BcVGBQY1BfrFxUYFRjrFwQYDRjzFwwY+xf8FxYYFhj8FwUYDhgXGAIYFxgIGAIY9hcAGA8Y+hfjFwkYGBgTGAoYChgZGBgYGRgKGMkXGhgZGMkXGxgVGAQYDRgOGAEYHBjvFwgY7xccGBEYBhj4FwkYBxgdGJ8XGhjJFx4YHhjJFx8Y5BcfGMkXGBggGBMYGBgZGCAYDBghGA0YBBj7FxsYDRgiGA4YFxgcGAgYIxgAGBAYIxgPGAAYABj3FxAYHRgHGCQYBxgTGCUYJBgHGCUYExgmGCUYIBgmGBMYGRgnGCgYJxgZGBoYGRgoGCAYKRgVGBsYGxj7FxYYFhgFGA8YKhifFysYKhgsGAMYnxcqGAMYHRgrGJ8XLRgrGB0YDBgsGCEYAxgsGAwYHhguGBoYLhgnGBoYIBgvGCYYIBgwGC8YKBgwGCAYMRgNGCEYIhgyGA4YDhgyGBcYHxjkFzMYMxjkFzQYHRgkGDUYNRgkGDYYNBjkFwsYCxg3GDQYNxgLGBQYJBglGDYYOBguGB4YLBg5GCEYJRgmGDYYJxguGDoYLhg7GDoYOhgoGCcYMRgiGA0YGxgWGDwYFhgPGD0YMhgcGBcYDxgjGD0YNRgtGB0YPhg4GB4YHxg+GB4YNRg2GD8YLhg4GDsYQBgUGBUYNhhBGD8YQBgVGCkYORhCGCEYJhgvGEEYJhhBGDYYOhhDGCgYMBhEGC8YMBhFGEQYKBhFGDAYQxhFGCgYPBgpGBsYRhgcGDIYRhgRGBwYRxjqFxEYSBgQGPoX+BcSGEkYShj4F0kYCRj4F0oYMxhLGB8YTBgtGDUYTRg1GD8YPhhOGDgYNxgUGEAYOxg4GE8YQBgpGFAYOxhPGDoYQhgxGCEYTxhDGDoYRBhRGC8YMRhSGCIYUhgyGCIYPBgWGD0YIxhTGD0YIxgQGFMYRxgRGEYYEhjqF0cYSxgzGFQYNBhUGDMYTBg1GE0YLBhVGDkYOBhWGE8YVxg/GEEYUBgpGDwYLxhRGEEYRBhYGFEYQxhZGEUYRRhaGEQYWxg8GD0YSRhcGEoYXBhdGEoYUxgQGEgYSBj6FwkYXhgqGCsYKxgtGF8YXxgtGEwYYBgfGEsYVBg0GGEYYhgsGCoYXhhiGCoYHxhgGD4YNBg3GGEYVRhjGDkYORhjGEIYPxhkGE0YVhg4GE4YZBg/GFcYTxhWGGUYUBg8GGYYTxhlGEMYWBhnGFEYWBhEGFoYWhhFGFkYWhhoGFgYWRhpGFoYWxg9GFMYaRhoGFoYXRhoGGkYaBhcGGoYXRhcGGgYXRhrGGwYbBhKGF0YCRhKGGwYXxheGCsYbRhfGEwYYRg3GG4YLBhvGFUYYhhvGCwYYBhwGD4YNxhAGG4YcRhMGE0YThg+GHAYchhAGFAYTRhkGHMYQhh0GDEYMRh0GFIYWRhDGGUYRhgyGFIYWBh1GGcYWBhoGHUYdhhpGFkYaBhqGHUYdhhrGGkYdxh1GFwYahhcGHUYXRhpGGsYbRhMGHEYbhhAGHIYcBh4GE4YThh5GFYYVhh5GHoYZBhXGHsYVhh6GHwYexhXGEEYVhh8GGUYURh7GEEYZRh8GH0YURhnGH4YZRh2GFkYZRh9GHYYUhh/GEYYfhhnGHUYSBiAGFMYUxiAGFsYgRhrGHYYbBhrGIEYXBhJGHcYghiDGFQYVBhhGIIYhBhvGGIYeBhwGIUYYBiFGHAYcRhNGHMYYxiGGEIYcxhkGIcYZBh7GIcYhhh0GEIYiBh7GFEYZhg8GFsYiBhRGH4YiRh2GH0YRxhGGH8YdRiKGH4YiRiBGHYYdRh3GIoYgBhIGIsYjBgSGEcYjRgSGIwYSRgSGI0YdxhJGI0YjhhiGF4YjxiQGF8YkRhLGFQYgxiRGFQYjxhfGG0YkhiCGGEYjxhtGHEYYRhuGJIYVRhvGJMYVRiTGGMYlBhuGHIYeBiVGE4YlRh5GE4YchhQGJYYeRiXGHoYlhhQGGYYehiYGHwYmBiZGHwYWxiaGGYYdBh/GFIYmRh9GHwYmRiJGH0YWxiAGJoYiBh+GJsYfhiKGJsYiRhsGIEYnBiLGEgYfxidGEcYCRicGEgYXxiOGF4YkRieGEsYnxiEGGIYjhifGGIYYBieGIUYSxieGGAYlBiSGG4YkxigGGMYcRhzGKEYoRhzGKIYhxh7GKMYehiXGJgYoxh7GJsYiBibGHsYmBiXGJkYiRiZGKQYgBiLGJoYmxiKGKUYCRimGJwYpxh3GI0YpRh3GKcYihh3GKUYpBhsGIkYphhsGKQYCRhsGKYYkBiOGF8YhBioGG8YqRiPGHEYhRiqGHgYbxioGJMYoBiGGGMYohhzGIcYlRirGHkYqxiXGHkYlhhmGKwYrBhmGJoYrRh/GHQYfxitGJ0YrhhHGJ0YjBhHGK4YnhivGIUYkhiwGIIYqhiFGK8YqRhxGKEYsRiSGJQYshiVGHgYlBhyGJYYoBizGIYYtBiWGKwYhhitGHQYoxibGKUYlxikGJkYjhiQGLUYthiRGIMYtxiQGI8Yjxi4GLcYhBifGKgYuBiPGKkYsBiSGLEYqBi5GJMYlBi6GLEYlBiWGLQYsxi7GIYYvBiHGL0YvRiHGKMYvhi/GJcYoxilGMAYvxikGJcYvxjBGKQYrBiaGIsYpBjBGKYYtRjCGI4YthieGJEYghjDGIMYsBjDGIIYwhjEGJ8YjhjCGJ8YqBifGMQYeBiqGLIYkxi5GKAYoBi5GLMYrRiGGLsYrBiLGMUYxhidGK0YxhiuGJ0YixicGMcYjBiuGMgYjRiMGMgYyRiNGMgYpxiNGMkYyhimGMEYyxicGMoYnBimGMoYzBivGJ4YthjMGJ4YsBjNGMMYsBjOGM0YzhiwGM8YzxiwGLEYuhiUGNAYohiHGLwYlBi0GNAY0Ri+GKsYqxi+GJcYrBjSGLQYuxjGGK0YrBjFGNIYxRiLGMcYwBinGMkYpRinGMAYtRjTGMIYkBi3GNQY0xjEGMIYqBjEGNUYshiqGNYY1hiqGK8YqBjVGLkYzxixGLoYuRjXGLMYuxizGNcYwBi9GKMY2BjBGL8Y2RicGMsYxxicGNkYzBjWGK8Y1RjaGLkY2xjGGLsYzRjcGMMYzBjdGNYYzRjOGN4Y0xjfGMQY4Bi4GKkY3hjOGM8YxBjfGNUYzxi6GOEY2hjXGLkY2xi7GNcY2Bi/GL4Y0hjFGMcY2BjiGMEYrhjGGOMYwBjJGOQYyhjBGOIYtRiQGNQYthiDGOUYzBjmGN0Y0xjnGN8Ytxi4GOgY6Bi4GOAY3BjNGN4Y4BipGKEY3hjPGOkY6hjVGN8Y6hjaGNUYoRiiGOsY6xiiGLwYshjsGJUY4Ri6GNAY2hjtGNcY7hi+GNEY0Bi0GO8Y7hjYGL4Y0hjvGLQY4xjGGNsY8BjAGOQY8Bi9GMAY8RiuGOMY8RjIGK4Y8hjHGNkY0hjHGPIY8xjJGMgY5BjJGPMY9Bj1GLUY9hjlGMMYwxjlGIMY3Bj2GMMY9RjnGNMYtRj1GNMYtxjoGNQY9xjmGMwYthj3GMwY+BjgGKEY1hjsGLIY6RjPGPkYzxjhGPkY+hjjGNsY7xjSGPIYyxjKGPsY2RjLGPwY1Bj0GLUY3Bj9GPYY/hj9GNwY/xjoGOAY/hjcGN4Y3xjnGAAZ3RjmGAEZ+BihGOsYAhmrGOwY6hgDGdoY7BirGJUYAxntGNoY4RjQGAQZ7RjbGNcY7Rj6GNsYvRgFGbwY7xgEGdAYvRjwGAUZ8xjIGPEY+xjKGOIY/BjLGPsYBhkHGegY6BgHGdQY6Bj/GAYZ5hgIGQEZARkJGd0YABnqGN8Y3RgJGdYYChnRGKsY+hgLGeMYDBnYGO4YDBkNGdgY8hgOGe8YCxnxGOMY2BgNGeIYDhnyGNkYDxnZGPwYEBkGGREZthgSGfcY9RgTGecY/xgRGQYZ9xgIGeYY9xgSGQgZ/hgUGf0Y5xgTGQAZFRn+GN4YFRneGBYZ/xjgGBcZCRnsGNYY3hjpGBYZ7RgDGRgZChnuGNEY7xgOGQQZDhnZGA8ZGRkSGRoZGxkcGfQY1BgbGfQYBxkbGdQYEBkHGQYZHRkaGbYYthgaGRIZ5RgdGbYY9hgdGeUYHBkeGfQYHxkQGREZ9RgeGRMZ9BgeGfUYEhkZGQgZExkgGQAZ/xgXGREZFRkUGf4YCBkhGQEZARkhGQkZ4Bj4GBcZABkiGeoYFhnpGPkY+RjhGCMZ4RgEGSMZ+hjtGBgZIxkEGQ4Z8BjkGCQZJRnzGPEYJhnzGCUZ5BjzGCYZJxn7GOIY/Bj7GCgZKRkbGQcZEBkpGQcZHxkpGRAZKhkpGR8ZGRkrGSwZGhkrGRkZKhkfGS0ZGRksGS4ZGRkuGQgZHxkRGS0ZERkXGS0ZFxn4GC8ZLxn4GOsYIhkDGeoY6xi8GDAZAhkKGasYMBm8GAUZ+hgYGTEZ8BgkGQUZMRkLGfoYDhkPGTIZJBnkGCYZMxkrGTQZGhk1GSsZNhk1GRoZHRk2GRoZ9hg2GR0ZNxkpGSoZOBk3GSoZORk4GSoZKxkzGSwZMxk6GSwZHhk7GRMZPBk5GSoZ/RgUGT0ZPhk8GS0ZLRk8GSoZLhksGT8ZQBkuGT8ZLhlAGQgZPhktGUEZIRkIGUAZABkgGUIZLRkXGUEZFRkWGUMZABlCGSIZQRkXGS8ZFhn5GEQZIhlFGQMZRRkYGQMZBRkkGTAZDBnuGAoZIxkOGTIZJxniGA0ZMhkPGUYZRxnxGAsZKBn7GCcZRhn8GCgZDxn8GEYZNxkbGSkZNRk0GSsZNBk3GTgZMxk0GTgZ9hj9GEgZSRk4GTkZMxk4GUkZSBn9GD0ZMxlJGToZIBkTGTsZSRk5GTwZPhlKGTwZPxksGToZFBkVGUsZSxkVGUMZPhlBGUwZIRlAGU0ZTRkJGSEZThkCGQkZAhnsGAkZ6xgwGS8ZRBn5GCMZCxkxGU8ZRxkLGU8ZHBkbGVAZNxlQGRsZNRk3GTQZURlSGRwZSBlTGfYYOxkeGVIZHBlSGR4ZOxlUGSAZPRkUGUsZPBlVGUkZSRlVGToZVBlCGSAZShlWGTwZVRk/GToZQBk/GVcZQBlXGU0ZQxkWGUQZThkJGU0ZMBlYGS8ZWRkKGQIZIxlaGUQZRRlbGRgZMhlaGSMZGBlbGTEZMBkkGVgZWxlPGTEZXBkMGQoZDBlcGQ0ZXBknGQ0ZJRnxGEcZUBlRGRwZXRlQGTcZNRldGTcZNhldGTUZNhleGV0Z9hheGTYZUxleGfYYOxlSGVQZPBlfGVUZVhlfGTwZYBlWGUoZYBlKGT4ZPhlMGWAZVxk/GWEZQhliGSIZYxlFGSIZZBlOGU0ZLxllGUEZLxlYGWUZThlmGQIZZhlZGQIZWRlcGQoZZxlYGSQZUxlIGWgZaBlIGT0ZaBk9GUsZVBlpGUIZaRlqGUIZVRlhGT8ZahliGUIZTBlrGWAZQxlEGWwZYhljGSIZbBlEGVoZTBllGWsZQRllGUwZYxlbGUUZZhlOGWQZbRkyGUYZbRlaGTIZZxkkGSYZbhlRGVAZbxldGV4ZcBlvGV4ZcBleGVMZVhlxGV8ZchlWGWAZcRlWGXIZYRlVGV8ZYRlzGXQZchlgGWsZYRl0GVcZZBlNGVcZdRlbGWMZZRl2GWsZZxl2GWUZTxlbGXUZZRlYGWcZWRlmGXcZWRl3GVwZbRlGGXgZRxlPGXkZJRlHGXkZehkmGSUZJxl7GSgZexl8GSgZRhkoGXwZUBldGW8ZfRluGVAZbxl9GVAZfhlwGVMZfhlTGX8ZfxlTGWgZaBlLGYAZgBlLGUMZQxlsGYEZXxlxGXMZYRlfGXMZVxl0GYIZghlkGVcZWhmDGWwZZBmCGXcZZBl3GWYZgxltGXgZgxlaGW0ZeRlPGXUZdhlnGSYZXBl3GScZeBlGGXwZJRl5GXoZhBl9GW8ZURmFGYYZbhmFGVEZUhlRGYYZUhmGGYcZUhmHGVQZVBmHGWkZgBlDGYgZiBlDGYEZgRlsGYMZcRlyGYkZcRmJGYoZcRmKGXMZaxmLGXIZghl0GYwZixlrGXYZghmMGXcZjBmNGXcZjRknGXcZexknGY0ZbxmOGYQZfxloGY8ZjxloGYAZYxliGZAZcxmKGZEZeBmSGYMZchmLGYkZdBlzGZEZdBmRGYwZdhmTGYsZkxkmGXoZdhkmGZMZlBluGZUZhBmWGX0ZlxmOGZgZlRluGX0ZmRmaGYQZlxmZGY4ZjhmZGYQZmxmOGW8ZcBmcGW8ZfhmcGXAZhxmdGWkZnhmAGYgZahmQGWIZkBmfGWMZgxmSGYEZYxmfGXUZoBl1GZ8ZoRmiGYkZihmJGaIZihmiGaMZkRmKGaMZoxmkGZEZkhl4GXwZeRl1GaAZkxmhGYsZiRmLGaEZkRmkGYwZehl5GaAZjRmkGaUZjRmMGaQZlhmVGX0ZhBmaGZYZmxmYGY4ZnBmbGW8ZlBmmGW4ZhhmFGaYZbhmmGYUZfhmnGZwZfhl/GacZfxmPGacZjxmAGZ4ZnRlqGWkZoRmoGaIZohmoGaMZqBmlGaMZqRl6GaAZehmpGZMZpRmkGaMZexmNGaUZqhmWGZoZqxmYGawZqxmXGZgZqhmaGa0ZmhmuGa0ZmRmuGZoZrhmXGasZrhmZGZcZhhmmGa8ZhxmGGa8ZsBmeGYgZnRmxGWoZsBmIGbIZsRmQGWoZiBmBGbIZgRmSGbMZtBmzGXwZkhl8GbMZkxmoGaEZtBl8GXsZtRmUGZUZlhm1GZUZthm1GZYZtxm2GZYZqxmsGbgZmxmsGZgZuRmsGZsZuhm5GZsZnBm6GZsZqhm3GZYZuxm3GaoZpxm8GZwZpxm9GbwZqhmtGbsZvhmuGasZvxm+GasZrhnAGa0Zrhm+GcAZpxnBGb0ZpxmPGcEZwhmxGZ0ZgRmzGbIZqRmgGcMZxBmpGcMZkxmpGcQZqBmTGcUZpRmoGcUZtBl7GcYZxhmlGcUZexmlGcYZtRnHGZQZvBm6GZwZxxmmGZQZtxm7GcgZyRm/GasZuBnJGasZrRnKGbsZyxm+Gb8ZrRnAGcoZzBmdGYcZsBmyGc0ZsxnNGbIZsRmfGZAZnxmxGaAZkxnEGcUZthnOGbUZthm3Gc8ZrBnQGbgZ0BnJGbgZxxnRGaYZphnRGa8ZuxnSGcgZ0xm/GckZ1BnSGbsZ0xnLGb8ZyhnUGbsZrxnMGYcZ1RnCGZ0Z1hmgGbEZoBnWGcMZxhnFGcQZ1xnQGawZuhnYGbkZ2RnPGbcZtxnIGdkZyBnaGdkZ2hnIGdsZ2xnIGdIZ0RncGa8ZrxncGcwZyxnTGd0ZyhneGdQZvhnLGd0ZyhnfGd4ZwBnfGcoZ4BnAGb4ZvhndGeAZ4RmPGeIZjxmeGeIZ4hmeGeMZzRnjGbAZsBnjGZ4ZwxnWGeQZ5RnmGbQZ5hmzGbQZ5hnNGbMZxBnDGecZzhnoGbUZthnPGc4Z6RnqGdAZ1xnpGdAZuRnXGawZ2BnXGbkZ6xnYGboZ6BnHGbUZ0BnqGewZ6xm6GbwZ6xm8Ge0Z0BnsGckZyRnsGe4ZvBm9Ge0Z7Rm9GcEZ7hnTGckZ3BnvGcwZwRmPGeEZwBngGd8ZzBnVGZ0ZzRnmGeMZ1hmxGcIZ5xnDGeQZ5RnGGfAZtBnGGeUZ8BnGGecZ5xnGGcQZ2RnxGc8Z8hnzGdkZxxn0GdEZ2hnyGdkZ8hnaGdsZ9RntGcEZ3RnTGfYZ3Rn2GeAZwhn3GdYZ5BnWGfgZ8BnnGfkZ+hnoGfsZzxn8Gc4Z8Rn8Gc8Z1xn9GekZ2Bn9GdcZ8xn+GfEZ9BnHGfoZ6Bn6GccZ2RnzGfEZ6hnpGf8ZABrqGf8ZARrrGe0Z8hkCGvMZ7BnqGQAa0Rn0GdwZ9RnBGQMa2xnSGQQaBBrSGQUa7hkGGtMZBhoHGtMZwRnhGQMa0xkHGggaBRrSGQkaCRrSGdQZ0xkIGvYZ3hkKGgka3hkJGtQZ3hnfGQoa3xngGQsa4Bn2GQsa1Rn3GcIZ9xn4GdYZ5hkMGuMZDBrmGeUZ+RkNGg4a6BnOGfsZzhn8GfsZ/BnxGQ8aEBrpGf0Z/RnYGREaDxrxGf4Z2BkSGhEa6RkQGv8ZEhrYGesZ6xkTGhIaFBr+GfMZExrrGQEa8xkCGhQa/xkVGgAaAhryGRYa8hnbGRYaFhrbGQQa7BkAGu4Z7xkXGswZFxrVGcwZCBoYGvYZGRoKGhoaChrfGRoaGhrfGQsaCxr2GRsaGxr2GRgaGxoaGgsaHBoZGhoaHBoaGhsaDRoZGhwaHRrkGfgZDhoNGhwaDhoeGvkZHxrlGSAaDBrlGR8a5xnkGR0aIRrnGR0aDRr5GSEa8Bn5GR4aIBrwGR4a5RnwGSAa+RnnGSEa/BkPGiIaIhoPGhAa/RkiGhAaIxoPGv4ZEBoPGiQaJBoPGiMa/hkUGiMaEBokGv8ZJBolGv8Z7RkmGgEaJhrtGfUZ/xklGhUaFBoCGhYaFhoEGicaABooGu4Z7hkoGgYaKRoDGuIZAxrhGeIZ1RkXGioaBRoJGisaKxoJGiwaCBotGhgaLhosGgkaLhoJGgoaLxoYGi0aChoZGi4aLxobGhgaLxowGhsaLhoNGiEaGRoNGi4aMBocGhsaDhocGjAaHhoOGjAaIhr7GfwZERoiGv0Z9Bn6GTEaIxoyGiQaJBoyGiUa9BkzGtwZIxoUGjQaIxo0GjIaMxrvGdwZKBoAGhUaBxo1GggaCBo1Gi0aNho3GuIZ4xk2GuIZ9xnVGSoa4xkMGjYaLho4GiwaORovGi0aLhohGjgaMBovGjkaOhoeGjkaHhowGjkaIho7GvsZERo7GiIaEhoTGjwa+hk9GjEaPBoTGgEaJRoyGj4aFho0GhQaPhoVGiUaFRo+Gj8a9RkDGkAaFRo/GigaQRonGgQaBRpCGkEaBBoFGkEaQxoHGgYaKRriGTcaBRorGkIaQxpEGgcaBxpEGjUaKxosGkIaOBpFGkIaOBpCGiwaNRo5Gi0a9xkqGkYaNhoMGh8aRhr4GfcZRxr4GUYaHRr4GUcaHRpIGiEaRxpIGh0aSRoeGjoaSRpKGiAaRRohGkgaOBohGkUaIBoeGkkaSxpMGvsZOxpNGvsZERpOGjsaEhpOGhEaTBo9GvoZ+xlMGvoZPBpOGhIaMRozGvQZMho0Gk8aPhoyGlAaNBoWGlEaJxpRGhYaUhpTGhcaKBpDGgYaFxpTGioaQRpCGlQaNRpEGlUaNRpVGjkaNhofGlYaORpVGjoaVhogGkoaHxogGlYaVxo7GlgaTRpLGvsZOxpXGk0aMRo9GlkaWho8GgEaTxpQGjIaPhpQGlsaQBoDGlwaPhpbGj8aAxopGlwaXBopGl0aNxpdGikaNxo2GlYaVBpFGl4aVBpCGkUaOhpVGl8aSRo6Gl8aRRpIGl4aYBpXGmEaYhphGlcaWBpiGlcaThpYGjsaPRpMGlkaWRozGjEaWhoBGmMaYxoBGiYaJhr1GUAa7xlSGhcaZBpPGjQaZBo0GlEaZRooGj8aJxpmGlEaQRpmGicaZRpDGigaZRpnGkMaaBoqGlMaQRpUGmYaQxpnGkQaKhpoGkYaaRpGGmgaRBpnGlUaZxpfGlUaaho3GlYaRxpGGmkaaxpWGkoabBpHGmkaSBpHGmwabRpIGmwaShpJGm4aaxpKGm4aXhpIGm0aTRpXGm8aThpwGlgaTho8GnEacRo8GloachomGkAacxpSGu8ZUBpPGlsaZhpkGlEaPxpbGmUaNxpqGl0aZhpUGl4abhpJGnQaSRpfGnQadRpLGnYaTRp2GksadxpvGlcaeBpiGnkaeRpiGlgadRp6GksaYBp3GlcadxpgGnsaYBphGnsaexphGnwaYRpiGnwafBpiGngacBpOGn0afRpOGnEaSxp6GkwaTBp+GlkaYxomGnIaMxpzGu8ZfxpPGmQafxqAGk8aTxqAGoEaWxpPGoEagRqCGlsafxpkGmYaWxqCGmUaZRqCGmcaaRpoGoMafxpmGl4aZxp0Gl8aVhprGoQaahpWGoQadhpNGm8abxp3GoUaexqGGncahxp8GngafhpMGnoaYxpxGloaWRp+GogaWRpzGjMaghp0GmcaiRqEGmsaihppGoMabBppGooaihptGmwafxpeGm0aiRpuGnQaaxpuGokaeRpYGosajBqFGncajBp3GoYahxp4Go0aeRqNGngaexqOGoYafBqOGnsafBqPGo4ajxp8GocakBpZGogakBpzGlkacxqRGlIaXRqSGlwaUhqRGlMaahqTGl0alBqVGoAagBqVGoEakxpqGoQabRqUGn8agBp/GpQaghqBGpUalhqCGpUaghqWGnQalxqLGlgacBqXGlgaehp1GpgamRqHGo0afhp6GpgamRqaGocajhqbGoYahxqaGo8anBpxGmMachpAGp0anRpAGlwaXRqTGpIanhpTGpEaUxqeGmgagxpoGp4alBqWGpUanxptGooalBptGp8aiRp0GpYahRqMGqAaoRqXGnAajRqiGpkaoRpwGn0aoRp9GqMahhqkGowaoxp9GnEaoxpxGpwapBqGGpsajhqlGpsaphqOGo8aYxpyGpwakBqnGnMapxqRGnMaXBqSGp0aqBqKGoMalhqUGp8ahBqJGqkadhpvGqoadhqrGnUaoBqMGqwarRqiGo0aeRqtGo0ajBquGqwarhqMGqQamBqIGn4arxqaGpkamhqwGo8amhqvGrAasBqmGo8ajhqxGqUaphqxGo4anBpyGrIashpyGp0asxqRGqcasxqeGpEakhqTGrQanhq1GoMaqBqDGrUaihqoGp8akxqEGqkaiRqWGrYaqRqJGrYahRqgGrcatxqgGrgaixqXGrkauBqgGqwaixqtGnkadRq6GrsadRq7Gpgaqxq6GnUamRqiGrwarhqkGr0amRq8Gq8avhq9GqQamxq+GqQapRq/GpsavxqlGrEapxrAGrMakhq0Gp0atBqTGsEawRqTGqkanxqoGsIalhqfGsIawxqWGsIathqWGsMadhqqGqsatxqqGm8ahRq3Gm8axBqtGosaxRqtGsYaxxqhGqMarRrFGqIaoxqcGsgavBrJGq8ayhq+Gpsamxq/GsoayxqyGswazBqyGp0azRqoGrUazhrCGqgarRrEGsYatxq4Gs8aoRq5Gpca0Bq5GqEaoRrHGtAarBrRGrgayBrHGqMaxRrSGqIa0RqsGq4a0hq8GqIarhq9GtMarxrJGtQasBqvGtUa1RqvGtQa1hrAGqcasBrVGqYavxqxGtcavxrXGtgasRqmGtca1xqmGtka1RrZGqYanRraGswa2hqdGrQanhrbGrUasxrbGp4azhrcGsIa3RrCGtwaqBrNGt4azhqoGt4awxrCGt0axBq5Gt8a4BrhGs8auRrEGosauBrgGs8a4Bq4GtEaxhriGsUa4hrSGsUamBq7GuMamBrjGoga0RquGuQarhrTGuQavBrlGskavxrmGsoavxrYGuYa2RrVGuca5hroGuka2BroGuYa1xroGtga6hrXGtka5xrqGtka2hq0GsEazRq1Gtsa3BroGtca6hrcGtca3RrcGuoa6BrOGuka3BrOGugatxrPGusaqhq3GusaxhrEGuwauhrtGrsaqxrtGroa7BruGsYaxhruGuIa7xrgGvAa4BrRGvAa4hrxGtIa8RryGtIa4xqQGoga0hryGrwavBryGuUavRq+GtMa0xq+GvMayRrlGtQa9BrzGr4avhrKGvQayhrmGvQawBrbGrMa9RrqGuca9RrdGuoawRqpGvYazhreGvca9RrDGt0a+BrDGvUathrDGvga+Rq2GvgaqRq2Gvka6xrPGvoa4Rr6Gs8a+xr6GuEa/Br9GuwaxBr8Guwa4Br7GuEa7Br9Gu4a/hriGu4a8RriGv4ashrLGv8a1BoAG9Ua2hoBG8waAhvbGsAaAhvNGtsa1RoAG+ca5xoAG/UawRr2GgEbwRoBG9oa9BrpGgMb9BrmGuka9xoDG84a6RrOGgMb9hqpGvkaBBurGqoaqhrrGgUb/BrEGgYbBhvEGt8aBxv6Gvsa7xr7GuAa/hruGv0a8BrRGggb0RrkGggb0xoJG+QaChvlGvIa0xrzGgkb5RoKG9QaCRvzGgsbChsAG9QaARv/Gswa/xrLGswa1hoCG8Aa9BoLG/MaDBv1GgAb9BoDGwsbBxvrGvoaBhvrGgcb/BoGGwcb/BoHG/0auxrtGg0b+xoOGwcb/RoHGw4b+xrvGg8bEBv7Gg8bDhv7GhAbERsOGxAbDhsRG/0a/RoRG/4a/hoRGxIb7xrwGhMb/hoSG/Ea8BoIGxMbCBvkGgkbpxoUG9YaFBsVG9YaFhsKG/IaCxsXGwkbFxsLGxgbDBsAGwobzRoCG94a9xoZGwMbGRsYGwMbCxsDGxgb+Br1GgwbGhuqGgUb6xoGGwUbBRsGG98aBBvtGqsa0BrHGhsbEhsRGxwbDxvvGhMbkBoUG6ca8RoSGxYbFhvyGvEaCBsJGxcbFRsdG9YaHRsCG9YaChsWGx4bChseGwwbGxvHGsgaDRvjGrsaEBsPGx8bERsQGxwbEhscGyAbExsIGyEbIBsWGxIbIhshGwgbFxsiGwgbFhsjGx4bJBveGgIbHhv4GgwbARv2GiUbJhveGiQb9xreGiYb9hr5GicbJRv2Gicb3xq5GigbKBu5Gikb0BopG7kaKhsbG8gaDxsTGx8bHxsTGyEbKxsWGyAbFhsrGyMbLBsXGxgbIhsXGywbLRsBGyUbHRsuGwIbAhsuGyQbHhsvG/ga+Rr4Gi8bGhsFGzAbBRvfGjAbMBvfGigb0BobGykbKhvIGjEbMRvIGpwa4xoyG5AaMxsQGx8bHBsQGzMbIBscGzQbHBszGzQbNBsrGyAbLhsdGxUbLBs1GyIbNRshGyIbARstG/8aJhsZG/caLBsYGxkbLxsnG/kaBBuqGhobIRs1Gx8bLxseGyMbBBs2G+0a7Ro2Gw0bHxs1GzcbMxsfGzcbMxs3GzgbNBszGzgbNBs4GysbGRsmGzkbLBsZGzkbOBsjGysbLxsjGzgbGhswGzobMRucGjsbshr/GjwbNRs5GzcbNRssGzkbPRsEGxobOhswGz4bPhswGz8bOxucGkAbMhtBG5AaQRsUG5AanBqyGkAbQBuyGjwbQhsVGxQb/xotGzwbQxskGy4bRBtFGzcbNxtFGzgbLRslG0YbRBs5GyYbNxs5G0QbLxs4G0UbPRsaG0cbRxsaGzobKBs/GzAbKRtIGygbDRsyG+MaQhtJGxUbSRsuGxUbLRtGG0obRxs6G0sbBBtMGzYbPRtMGwQbOhtNG0sbKBtIGz8bOhs+G00bPhtOG00bTxtOGz8bThs+Gz8bQhsUG0EbLRtKGzwbUBtEGyYbJRsnG1EbSxtNG1IbTRtTG1IbTxs/G1QbThtTG00bSRtDGy4bQxtQGyQbUBsmGyQbURsnGy8bRhslG1EbSxtVG0cbVhs/G0gbSxtSG1cbTxtUG1gbSBspG1kbKRtaG1kbUhtTG1sbKRsbG1obXBsNGzYbThtdG1MbTxtdG04bXhtaGyobWhsbGyobXhsqGzEbLxtFG18bURsvG18bVRtLG1cbVBs/G1YbSBtZG2AbNhthG1wbTBthGzYbYhtYG1QbYxtkG1MbUxtkG1sbXRtjG1MbXhsxGzsbRBtQG2UbRRtEG2UbXxtFG2UbTBs9G2YbRxtmGz0bZxtXG1IbWxtoG2cbWxtnG1IbDRtcG2kbZBtoG1sbTxtYG2obDRtpGzIbahtdG08baxtjG10bZhtHG2wbbBtHG1UbVhtIG2AbWBttG2obahtuG10bYxtvG2QbaxtdG3AbcBtdG24bbxtjG2sbcRtCG0EbSRtyG0MbXxtlG3MbdBtfG3MbVRt1G2wbdhtUG3cbVBtWG3cbVRtXG3gbeRtXG2cbdhtiG1QbdhtYG2IbehtYG3YbZxt7G3kbaBt7G2cbWBt6G20bbxtoG2QbcBtuG3wbbxtrG30baxt+G30bcBt+G2sbfRt+G3MbchtQG0Mbcht/G1AbdBtzG34bgBt0G34bZRtQG38bYRtMG4EbgRtMG2YbghtgG1kbXBthG2kbVxt5G3gbWRtaG4MbgxtaG14bbRuEG2obaBtvG3sbahuEG24bMhtxG0EbhRt7G28bbxt9G4UbhhtwG3wbgBt+G3AbgBtwG4YbhRuHG4gbfRtzG4UbcxuHG4UbfxuHG2UbcxtlG4cbdBuJG18biRuKG18bXxuKG1EbihuLG1EbURuLG0YbShtGG4sbYBuMG1YbYBuCG4wbeht2G40bjhuDG14beRt7G48behuEG20bhBuQG24bhRuRG3sbbhuQG3wbQBs8G5IbShuLG5MbShuTG5IbShuSGzwbiBuHG5QbiRt0G4AbVRt4G3Ubdht3G5UbghtZG5YbWRuDG5YbeBt5G5cblxt5G48baRtxGzIbjxt7G5gbkRuYG3sbfBuQG5kbkRuFG4gbhht8G5kbSRuaG3IbgBuGG4kbVhubG3cbVhuMG5sbnBthG4EbdhuVG40bYRucG2kbjhteG50bjRueG3obXhs7G50bhBt6G54bkRufG5gbnxuRG4gbmhugG3IbchugG38bhxuhG5QbohuJG4YboxtmG2wbdRujG2wbpBuXG48baRulG3EbjxuYG6QbhBueG6YbpBuYG6cbmBufG6cbphuoG5AbphuQG4QbcRupG0IbqRuqG0IbkBuoG5kbqhtJG0IbqhuaG0kbiBurG58bmRuiG4YbqxuIG5QboRt/G6Abhxt/G6EbrBuJG6IbihuJG6wbgRutG5wbdRt4G64beBuXG68bjRuVG7AbnBulG2kbrxuXG6QbnhuNG7AbOxtAG7EbshupG3EbmRuzG6IbmRuoG7MbqxuUG6EbohuzG6wbgRtmG7QbZhujG7QbeBuvG64blRu1G7AbtRuVG3cbrxukG7YbnhuwG7cbnhu3G6Ybtxu4G6YbnRs7G7EbthukG7kbshtxG6UbpBunG7kbuRunG7obuBuoG6YbuxuoG7gbQBuSG7wbpxufG7obnxurG7obvRuTG4sbdRuuG74btRt3G78bdxubG78bjhvAG4MbuRvBG7Ybwhu8G5IbkhuTG8IbqhvDG5obuhurG8QboRugG8UbqxuhG8QboRvFG8QbsxvGG6wbihusG8cbixuKG70bihvHG70bdRu+G6MbrRuBG7QbghuWG8gbtxuwG8kbnRvAG44bwRu5G8obyRu4G7cbyxu4G8kbsRtAG7wbyxu7G7gbzBu6G8QbzRvGG7MbrBvGG8cbrhvOG74bzhuuG88bjBvQG5sbghvIG4wbjBvIG9AbrhuvG88byBuWG9EblhuDG9EbnButG9Ibrxu2G88bthvTG88btRvUG7AbgxvAG9UbnBvSG6UbwRvTG7Yb1BvJG7Abyhu5G9YbuRu6G9Yb1hu6G8wbyxvXG7sbqBu7G9gbuxvXG9gbqBvYG80bsxuoG80btRvZG9QbvxvZG7Ub0RuDG9UbyRvUG9obyhvTG8Eb2xvJG9obyxvJG9sbmhvcG6AboxvdG7QbvhvdG6MbzhvPG94bvxubG9kbzxvfG94b3xvUG94b2RveG9QbzxvTG98b1BvfG9ob3xvTG+Ab2hvfG+Ab4BvTG+Eb2hvgG9sbyhvhG9Mb4BvhG+Ib2xvgG+IbyhvWG+Eb4xuqG6kb4RvWG+QbyxvbG+Ub1hvMG+Qb1xvLG+UbwxvmG5obmhvmG9wbwhuTG+cb5xuTG70boBvcG8UbxBvFG+gb6RubG+obmxvQG+obzhveG+kb3hvZG+kbmxvpG9kb0hvrG6UbwBudG7EbshvsG6kbqRvsG+Mb2xviG+UbwxuqG+0bzBvuG+Qb7xvXG+UbzBvEG+4b1xvvG9gb6BvFG9wbwBuxG/Ab4RvxG+Ib5BvxG+Eb4hvxG+Ub5hvDG+0b5RvxG+8bxBvoG+4b2BvyG80b6RvqG84b7RuqG+Mb5BvuG/Mb8RvkG/Mb8RvzG+8b2BvvG/IbxhvNG/IbxxvGG/QbvRvHG+cbvhv1G90bzhv1G74byBv2G9Ab0Rv2G8gb6xvSG60b8BvVG8Ab8BuxG/cbsRu8G/cb+Bv3G7wb+Ru8G8Ib8hvvG/MbxhvyG/Qb9BvnG8cb3Rv1G7QbtBv1G/ob6hv1G84b6hvQG/Ub+Bu8G/kbwhvnG/kb8xvuG/sb8BvRG9Ub6xv8G6UbpRv8G7Ib8xv7G/Ib9Rv9G/4b0Bv9G/Ub/xutG7QbrRv/G+sb9xv4GwAc+hv1G/4btBv6G/8b0Bv2G/0b0RsBHPYb0RvwGwEc4xvsGwIcAxzjGwIcBBz4G/kb4xsDHO0b3BvmGwUc6BvcGwUc6BsFHPsb7hvoG/sb9BvyG/sb9Bv7GwYc9BsGHOcbshsHHOwbBxwCHOwb+RsIHAQcCRztGwMcCBz5G+cb5hvtGwkc5hsJHAUc/BsHHLIb+xsFHAYc5xsGHAgc+hsKHAsc/hsKHPob/hv9GwocCxz/G/obDBzwGw0c8Bv3Gw0cBhwOHAgcCRwPHAUcBhwFHBAcBhwQHA4c/RsRHAoc9hsSHP0b9hsBHBIcExzrG/8b8BsMHAEcDRz3GwAcABz4GwQcEBwFHA8c/RsSHBEc/xsLHBMcDBwSHAEc6xsTHPwbChwUHBUcERwUHAocFRwWHAocFhwLHAocBxwXHAIcAxwCHBgcGBwJHAMcGRwEHAgcDxwJHBocDxwaHBscEBwPHBscDhwcHAgcERwdHBQcERweHB0cHhwRHB8cERwSHB8cExwLHCAcEhwMHCEcABwEHCIcBBwZHCIcGhwJHBgcCBwcHBkcEBwjHA4cIBwLHBYcEhwhHB8cJBwhHAwcFxwYHAIcEBwbHCMcDhwjHBwcFBwdHCUcDBwNHCQcIxwbHCYcDRwAHCccGxwoHCkcJhwbHCkcFBwqHBUcFBwrHCocFBwsHCscJRwsHBQcFxwtHBgcGRwuHCIcGhwYHC0cHBwuHBkcJRwvHCwcLBwvHDAcABwiHCccGhwtHDEcGxwaHDIcGhwxHDIcKBwzHCkcFRwqHDQcLBw1HCscNhw1HCwcMBw2HCwcNxwtHBccIhwuHDgcMxw5HCkcKRw5HDocHBw7HC4cGxwyHCgcPBwmHCkcIxwmHD0cHBwjHDscIxw9HDscNRw+HCscPxw2HDAcQBw1HDYcBxw3HBccORxBHDocQRxCHDocORwzHEMcPBwpHEQcKRw6HEQcJhw8HD0cKhxFHDQcKhwrHEUcJRwdHEYcNRxHHD4cNRxAHEgcNhw/HEkcShxAHDYcSBxAHEscSxxAHEocSxxBHEwcQhxLHEocQhxBHEscJxwiHDgcQxxMHDkcTBxBHDkcQhxEHDocKBwyHE0cKBxNHDMcFRxOHBYcKxw+HEUcJRxGHC8cNRxIHE8cNRxPHEccNhxJHEocUBxPHEgcSBxLHFAcURxKHEkcSxxMHFAcURxCHEocQhxRHFIcUBxMHFMcTBxDHFMcMxxNHEMcFRw0HE4cMBwvHFQcRhxVHC8cHhxWHB0cHRxWHEYcVxwgHBYcWBw/HFQcVBw/HDAcPxxZHEkcUBxTHFocUxxDHFscQhxSHEQcPBxcHD0cPhxdHEUcPhxHHF0cWBxZHD8cSRxZHF4cUBxfHE8cURxJHF4cUBxaHF8cURxeHFIcWxxDHE0cRxxgHF0cYBxHHE8cWRxYHGEcXxxgHE8cYhxSHF4cUxxjHFocRBxSHFwcMhwxHGQcTRwyHFscRBxcHDwcZRxYHFQcWRxhHF4cYRxmHF4cXxxaHGccYxxnHFocXhxmHGIcWxxjHFMcUhxiHFwcRRxoHGkcRRxdHGgcLxxVHFQcVBxVHGUcWBxlHGocYRxYHGocYBxfHGccMhxkHGscMhxrHFscXRxsHGgcbBxdHGAcbRxuHBMcbxwkHHAcExxuHPwbJBwNHHAcZxxjHHEcchxiHGYccxw3HHQcNxxzHC0cWxxrHHUcdRxjHFscFhxOHHYcRRxpHDQcIRx3HB8cYBx4HGwcahx5HGEcYBxnHHgcYRx5HGYceBxnHHEceRxyHGYc/Bt6HAccDRwnHHsccRxjHHwcYhxyHH0cJxw4HH4cYxx1HHwcfRx/HGIcfxxcHGIcgBxcHH8cXByAHIEcPRxcHIEcbByCHGgcHxx3HIMceRyEHHIchRw4HC4caByCHGkcVRyGHGUcVRxGHIYcHxyDHB4cahyHHIgchxxqHGUceRyIHIQciBx5HGoccRx8HIkcchyKHH0cfBx1HIkcfRyKHH8ceBxxHIscixxxHIwcchyEHI0ccRyJHIwcihxyHI0cgBx/HI4cLhyPHIUchxxlHIYcbByQHIIcbBx4HJAckBx4HIsciRx1HJEckhx/HIocaxyTHHUckRx1HJMcfxySHI4cgByOHIEclByCHJAcVxwTHCAcbRwTHFcciByVHIQcIRxvHHccJBxvHCEclRyNHIQcjRyVHJYc/BtuHHoclhyXHI0cDRx7HHAcjByJHJgcihyNHJccBxx6HDccehx0HDcccxyZHC0cMRwtHJkcaxxkHJMcghw0HGkcdhxXHBYcmhyIHIcciByaHJUcixyMHJscmxyMHJgcJxx+HHsckhyKHJccOByFHH4cnByOHJIcMRyZHJ0cOxw9HI8cOxyPHC4cghyUHDQchxyGHJ4chhxGHJ8cRhxWHKAcHhyDHFYcnhyaHIccixyhHJAclRyaHKIcixybHKEclRyiHJYclxyWHKIcoxybHJgciRyRHKQcmByJHKQcoxyYHKQclxylHJIcpByRHJMcjhycHKYcgRyOHKYcPRynHI8chhyoHJ4chhyfHKgclByQHKkcoRyqHJAcqhyhHKscqxyiHJocqxyhHJscqxybHKwcohyrHJccrBybHKMclxyrHKwcrByjHK0cpRysHK0clxysHKUcrRyjHKQcnBySHKUcZBwxHJ0cPRyBHKccNByuHE4clByvHDQclBypHK8cRhygHJ8ckByqHKkcmhyqHKscsBylHK0cnBylHLAckxxkHLEcpByTHLEcnByyHKYcmhyeHLMcsxyeHKgcsxypHKocmhyzHKocpBywHK0csBykHLEcnBywHLIcqRyzHK8csByxHLIcgRymHKccNByvHK4cqByfHLMcbhy0HHocehy1HHQctRxzHHQcehy0HLUcthyZHHMcZBydHLEcphyyHKccrhy3HE4csxyfHK8coBy4HJ8cgxx3HLkcgxy5HFYcbRy0HG4ccBx7HLocdhxOHLscrxy8HK4cVhy5HKAcvRxXHHYcvRx2HLscVxy9HG0cvhx3HG8cbRy9HLQcbxy6HL4cuhxvHHActBy/HLUcfhzAHLocexx+HLocfhyFHMAcsRydHKccpxzBHI8crxy4HLwcdxzCHLkcvhzCHHccvRzDHLQcwxy/HLQcvxzEHLUctRzEHHMccxzEHLYcjxzFHMAcwByFHI8cshyxHKccjxzBHMUcxhy7HE4crhy8HLccnxy4HK8cvRzHHMMcyBzCHL4cyBy+HLocyBy6HMkcvxzKHMQcyRy6HMActhzLHJkcnRyZHMscThy3HMYcoBzMHLgcoBzNHMwcuRzNHKAczhy9HLscxhzOHLscxxy9HM4cwxzKHL8cyRzAHM8cxBzQHLYc0RzPHMUcwBzFHM8cnRzLHNIcpxydHNIc0RzFHMEcuRzTHM0cwhzTHLkcwxzHHNQcyRzVHMgcxBzKHNYcthzQHMscwRynHNccwRzXHNEcwhzIHNgcwxzUHMoc2RzVHMkc0BzEHNYczxzaHNkcyRzPHNkc2hzPHNEcpxzSHNcctxzbHMYcvBzbHLccuBzcHLwcuBzMHNwczRzTHN0czhzUHMcc0xzCHNgc1BzeHMocyBzVHNgcyhzeHNYc2BzVHNkc0hzLHN8c2hzRHOAc4BzRHNccvBzcHNsczBzNHNwc4RzOHMYc2xzhHMYczhzhHNQc0BzWHOIc4hzjHNAc0BzjHMscyxzjHN8c0hzkHNcc2xzcHOUczRzmHNwczRzdHOYc1BzhHOcc3RzTHOgc0xzYHOgc3hzUHOcc2BzZHOkc0hzfHOQc5BzgHNcc3BzmHOUc5RzhHNsc2BzpHOgc5xzqHN4c6hzWHN4c6hziHNYc2RzrHOkc6xzaHOwc2RzaHOsc3xzjHO0c5BzsHOAc2hzgHOwc7RzkHN8c4RzlHO4c5hzuHOUc7xzuHOYc5hzdHO8c5xzhHPAc7hzwHOEc3RzoHO8c6hznHPAc8RziHOoc4xziHPEc7RzjHPEc5BztHPIc8hzsHOQc8BzuHPMc7xz0HO4c9BzzHO4c9BzvHOgc6hzwHPMc9Rz0HOgc6Rz1HOgc8RzqHPYc9xz1HOsc6RzrHPUc9hztHPEc8hztHPYc9xzyHPYc7BzyHPcc6xzsHPcc8xz2HOoc9Bz2HPMc9Rz2HPQc9Rz3HPYc'
];
// A curved bar of flat section (w wide, t thick) through points, with round ends left to the caller. `flat` = the direction of its thickness.
function kitBar(points, w, t, n = 18) {
  const V = THREE.Vector3,
    curve = new THREE.CatmullRomCurve3(points.map(a => new V(a[0], a[1], a[2]))),
    pos = [],
    idx = [],
    sec = 8;
  const side0 = points[0][3]; // a unit vector across the bar
  for (let i = 0; i <= n; i++) {
    const c = curve.getPoint(i / n),
      d = curve.getTangent(i / n),
      across = new V(...side0).addScaledVector(d, -new V(...side0).dot(d)).normalize(),
      up = d.clone().cross(across);
    for (let k = 0; k < sec; k++) {
      const a = ((k + 0.5) / sec) * Math.PI * 2,
        u = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.5 * (w / 2),
        v = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * (t / 2);
      pos.push(c.x + across.x * u + up.x * v, c.y + across.y * u + up.y * v, c.z + across.z * u + up.z * v);
    }
  }
  for (let i = 0; i < n; i++)
    for (let k = 0; k < sec; k++) {
      const a = i * sec + k,
        b = i * sec + ((k + 1) % sec);
      idx.push(a, b, a + sec, b, b + sec, a + sec);
    }
  for (const [s, r] of [
    [0, false],
    [n * sec, true]
  ])
    for (let k = 1; k < sec - 1; k++) idx.push(s, ...(r ? [s + k, s + k + 1] : [s + k + 1, s + k]));
  return kitGeo(pos, idx);
}
// A thin shell: `at(u, v)` gives a point (u goes round, v up), `cut(p)` is over 0 where there is a hole. The hole edges are clipped
// cleanly and closed with a wall, so a coarse grid still gives round openings. It thickens toward `z0` on the middle line; an open sheet
// (`into(p)` = which way it thickens) has no pole at the top and no rim: its cut must run all round its edges.
function kitShell(at, cut, thick, { nu = 96, nv = 40, z0 = 0, into = null } = {}) {
  const pos = [],
    skin = [],
    V = THREE.Vector3,
    pt = (u, v) => new V(...at(u, v)),
    centre = new V(0, 8, z0),
    inn = p => p.clone().addScaledVector(into ? new V(...into(p)) : p.clone().sub(centre).normalize(), into ? thick : -thick);
  const tri = (a, b, c) => pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  const poly = P => {
    const f = P.map(p => cut(p)),
      out = [],
      edge = [];
    for (let i = 0; i < P.length; i++) {
      const j = (i + 1) % P.length;
      if (f[i] <= 0) out.push(P[i]);
      if (f[i] <= 0 !== f[j] <= 0) {
        const q = P[i].clone().lerp(P[j], f[i] / (f[i] - f[j]));
        out.push(q);
        edge.push({ q, leaving: f[i] <= 0 });
      }
    }
    if (out.length < 3) return;
    const I = out.map(inn);
    for (let i = 1; i < out.length - 1; i++) {
      skin.push([out[0], out[i], out[i + 1]], [I[0], I[i + 1], I[i]]);
    }
    if (edge.length === 2) {
      const a = edge.find(e => e.leaving).q,
        b = edge.find(e => !e.leaving).q;
      tri(a, inn(a), b);
      tri(b, inn(a), inn(b));
    }
  };
  for (let i = 0; i < nu; i++)
    for (let j = 0; j < nv; j++) {
      const a = pt(i / nu, j / nv),
        b = pt((i + 1) / nu, j / nv),
        c = pt((i + 1) / nu, (j + 1) / nv),
        d = pt(i / nu, (j + 1) / nv);
      poly([a, b, c]);
      if (into || j < nv - 1) poly([a, c, d]);
      if (!j && !into && cut(a) <= 0 && cut(b) <= 0) {
        tri(b, a, inn(a));
        tri(b, inn(a), inn(b));
      } // the rim at the bottom
    }
  // the two faces are smooth: every corner takes the average of the triangles that meet there
  const flat = kitGeo(pos),
    nor = Array.from(flat.attributes.normal.array),
    sum = new Map(),
    key = (p, k) => k + Math.round(p.x * 50) + ',' + Math.round(p.y * 50) + ',' + Math.round(p.z * 50);
  const each = fn =>
    skin.forEach((t, i) => {
      const n = t[1].clone().sub(t[0]).cross(t[2].clone().sub(t[0]));
      for (const p of t) fn(p, key(p, i % 2 ? 'i' : 'o'), n);
    });
  each((p, k, n) => sum.set(k, (sum.get(k) || new V()).add(n)));
  each((p, k) => {
    const n = sum.get(k).clone().normalize();
    pos.push(p.x, p.y, p.z);
    nor.push(n.x, n.y, n.z);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  return g;
}
const kitOval = (a, b, ra, rb) => 1 - (a / ra) ** 2 - (b / rb) ** 2;
const kitSlot = (a, b, ra, rb) => 1 - (a / ra) ** 4 - (b / rb) ** 4;
const kitClamp = (x, a, b) => Math.max(a, Math.min(b, x));
const kitEase = (a, b, v) => {
  const t = kitClamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// The camera's tilt pivot under each canopy (y, z in mm). The Air canopies' strap pulls the ring back a little as it tips up.
const kitEye = (id, tilt = 30) =>
  KIT_CANOPY[id]?.four ? [22.5, -6.47] :
  id === 'micro' || id === 'lite'
    ? [18.4, -9.6]
    : id === 'meteor'
      ? [16.6, -8.85]
      : [16.4, -8.85 + (id === 'bridge' || id === 'air2' ? kitClamp((tilt - 30) * 0.09, -1, 1.8) : 0)];

// ---- The Air canopies' tail strap. The ring turns with the camera, and the strap is screwed to the rear post through one of four holes:
// the steeper the camera, the nearer the hole is to the ring. In between, the plastic bends.
const KIT_TAIL = {
  bridge: { at: [25, 33, 42, 50], holes: [28.1, 26.1, 24.3, 21.6], wire: 7.7 }, // mm along the strap, measured on the mould
  air2: { at: [15, 25, 35, 45], holes: [30.6, 28.4, 26.2, 24], wire: 11.6 }
};
const KIT_TAIL_Z = -2.5, // where the strap leaves the ring's arch
  KIT_TAIL_MID = [
    22, 22.05, 22.05, 21.75, 21.3, 20.75, 20.05, 19.2, 18.25, 17.15, 15.8, 14.3, 12.5, 10.7, 9, 7.8, 6.95, 6.4, 6.2, 6.1, 6.05
  ];
const kitTailHole = (id, tilt) => {
  const T = KIT_TAIL[id].at;
  return T.reduce((b, a, i) => (Math.abs(a - tilt) < Math.abs(T[b] - tilt) ? i : b), 0);
};
// The mould's middle line: points every 0.25 mm with the way it runs (radians, 0 = straight back)
const kitTailLine = (() => {
  let L = null;
  return () => {
    if (L) return L;
    const pts = KIT_TAIL_MID.map((y, i) => new THREE.Vector3(0, y, i ? i - 2 : KIT_TAIL_Z));
    pts.push(new THREE.Vector3(0, 6.05, 21.5));
    const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
      len = c.getLength(),
      n = Math.round(len / 0.25);
    L = [];
    for (let i = 0; i <= n; i++) {
      const q = c.getPointAt(i / n),
        d = c.getTangentAt(i / n);
      L.push({ s: (i / n) * len, y: q.y, z: q.z, a: Math.atan2(d.y, d.z) });
    }
    return L;
  };
})();
// The bent strap: at(s) = { y, z, a } for a distance along it
function kitTail(id, tilt) {
  const L = kitTailLine(),
    [ey, ez] = kitEye(id),
    ez1 = kitEye(id, tilt)[1],
    turn = ((tilt - 30) * Math.PI) / 180, // the mould stands at about 30 degrees
    full = KIT_TAIL.bridge.holes[0],
    hole = KIT_TAIL[id].holes[kitTailHole(id, tilt)],
    c = Math.cos(turn),
    k = Math.sin(turn),
    y0 = ey + (L[0].y - ey) * c - (L[0].z - ez) * k,
    z0 = ez1 + (L[0].y - ey) * k + (L[0].z - ez) * c,
    len = Math.max(hole, (1.07 + Math.max(0, 30 - tilt) * 0.005) * Math.hypot(y0 - 6.05, KIT_POST - z0)), // the plastic gives a little where a hole is short
    n = 120,
    was = q => {
      const i = kitClamp((q * full) / 0.25, 0, L.length - 1.001),
        j = Math.floor(i);
      return L[j].a + (L[Math.min(j + 1, L.length - 1)].a - L[j].a) * (i - j);
    };
  const run = (b1, b2, out) => {
    let y = y0,
      z = z0;
    for (let i = 0; i <= n; i++) {
      const q = i / n,
        a = was(q) - turn * (1 - q) ** 2 + b1 * Math.sin(Math.PI * q) + b2 * Math.sin(2 * Math.PI * q);
      if (out) out.push({ y, z, a });
      if (i < n) {
        y += (Math.sin(a) * len) / n;
        z += (Math.cos(a) * len) / n;
      }
    }
    return [y - 6.05, z - KIT_POST];
  };
  let b1 = 0,
    b2 = 0;
  for (let i = 0; i < 20; i++) {
    const [f, g] = run(b1, b2),
      h = 1e-4,
      [f1, g1] = run(b1 + h, b2),
      [f2, g2] = run(b1, b2 + h),
      a = (f1 - f) / h,
      b = (f2 - f) / h,
      d = (g1 - g) / h,
      e = (g2 - g) / h,
      D = a * e - b * d || 1e-9;
    b1 += kitClamp((-f * e + g * b) / D, -0.4, 0.4);
    b2 += kitClamp((-a * g + d * f) / D, -0.4, 0.4);
  }
  const P = [];
  run(b1, b2, P);
  return s => {
    if (s >= hole) return { y: P[n].y, z: P[n].z + s - hole, a: 0 };
    const i = (Math.max(0, s) / hole) * n,
      j = Math.min(n - 1, Math.floor(i)),
      t = i - j,
      A = P[j],
      B = P[j + 1];
    return { y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t, a: A.a + (B.a - A.a) * t };
  };
}
// The Air canopy's mould bent to a camera angle: ring and arch turn together, the legs give, the strap goes to its hole
function kitAirBend(pos, tilt) {
  const L = kitTailLine(),
    tail = kitTail('bridge', tilt),
    [ey, ez] = kitEye('bridge'),
    back = kitEye('bridge', tilt)[1] - ez,
    turn = ((tilt - 30) * Math.PI) / 180;
  for (let i = 0; i < pos.length; i += 3) {
    const x = pos[i],
      y = pos[i + 1],
      z = pos[i + 2];
    if (z > KIT_TAIL_Z && Math.abs(x) < 5) {
      let b = L[0],
        far = 1e9;
      for (const q of L) {
        const d = (q.y - y) ** 2 + (q.z - z) ** 2;
        if (d < far) {
          far = d;
          b = q;
        }
      }
      const c = Math.cos(b.a),
        k = Math.sin(b.a),
        along = (z - b.z) * c + (y - b.y) * k,
        up = (y - b.y) * c - (z - b.z) * k,
        q = tail(b.s),
        C = Math.cos(q.a),
        K = Math.sin(q.a);
      pos[i + 1] = q.y + along * K + up * C;
      pos[i + 2] = q.z + along * C - up * K;
    } else {
      const d = Math.hypot(x, y - ey, z - ez),
        w = Math.max(1 - kitEase(6.6, 12 + 6 * kitEase(3, 7, Math.abs(x)), d), kitEase(14, 18, y)),
        c = Math.cos(turn * w),
        k = Math.sin(turn * w);
      pos[i + 1] = ey + (y - ey) * c - (z - ez) * k;
      pos[i + 2] = ez + (y - ey) * k + (z - ez) * c + back * w;
    }
  }
  return pos;
}

// ---- The closed canopies: a shell round an upright axis at z0. Each row is one direction (degrees, 0 = straight back) with five points
// up the side as [distance from the axis, height], read off BETAFPV's drawings and photos.
const KIT_DOME = {
  micro: {
    z0: -4,
    top: 28.7,
    rows: [
      [0, [22.6, 6.6], [19.2, 14.8], [15.2, 20], [11, 24.4], [5.4, 27.4]],
      [9, [21.6, 6.8], [18.8, 14.4], [15.2, 19.8], [11.1, 24.2], [5.4, 27.4]],
      [26, [17.6, 7.2], [16.7, 14.6], [14.8, 20], [11.6, 23.9], [5.6, 27.5]],
      [48, [15.2, 7.2], [14.3, 14.2], [13.5, 20.6], [11.3, 24.7], [5.6, 27.8]],
      [78, [17.4, 6.2], [13.3, 12.6], [12.3, 20.8], [10.6, 25.5], [5.4, 28.3]],
      [104, [17, 5.6], [13.2, 12.8], [12.2, 21.2], [10.6, 26.2], [5.4, 28.7]],
      [130, [14.4, 4.6], [13.2, 13.2], [12.5, 21.4], [11, 26.8], [5.6, 28.9]],
      [156, [16.8, 2.6], [15.6, 13.4], [13.7, 22.4], [11.8, 27.6], [6, 29.1]],
      [180, [19, 1.6], [17.5, 13.6], [14, 23], [11.9, 27.9], [6, 29.2]]
    ]
  },
  // The first Meteor canopy: low and broad, a saddle running out to every foot. The front toe is part of the shell and has no screw.
  meteor: {
    z0: -2,
    top: 25,
    rows: [
      [0, [21, 6.2], [17.2, 9.4], [13, 14.4], [9, 20.2], [4.4, 24]],
      [14, [18.4, 6.4], [15.6, 9.6], [12.4, 14.4], [8.9, 20.2], [4.4, 24]],
      [45, [12.4, 9.4], [11.6, 12.2], [10.6, 16], [8.7, 20.7], [4.5, 24.2]],
      [70, [15.6, 6.4], [13.2, 9.4], [11.4, 14.2], [9.7, 20.8], [4.7, 24.4]],
      [84, [17.6, 5.9], [14, 9], [11.7, 14], [10, 20.9], [4.8, 24.5]],
      [100, [15.6, 6.6], [13.4, 9.6], [11.8, 14.4], [10.3, 21], [4.9, 24.6]],
      [132, [13.2, 9.2], [12.7, 12], [12, 16.2], [10.7, 21.3], [5, 24.8]],
      [164, [17.2, 6], [16, 9.6], [13.9, 14.8], [10.6, 21.6], [5.2, 24.9]],
      [180, [18.2, 5.6], [16.9, 9.4], [14.3, 14.8], [11, 21.7], [5.3, 24.9]]
    ]
  }
};
function kitDome(id) {
  const D = KIT_DOME[id],
    cub = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))),
    n = D.rows.length;
  const at = (u, v) => {
    const a = u * 360,
      m = a > 180 ? 360 - a : a;
    let i = 0;
    while (i < n - 2 && m > D.rows[i + 1][0]) i++;
    const t = (m - D.rows[i][0]) / (D.rows[i + 1][0] - D.rows[i][0]),
      near = [Math.abs(i - 1), i, i + 1, i + 2 < n ? i + 2 : n - 2].map(k => D.rows[k]);
    const col = [1, 2, 3, 4, 5].map(k => [0, 1].map(c => cub(...near.map(r => r[k][c]), t)));
    col.push([0, D.top]);
    const h = Math.min(v, 0.99999) * 5,
      j = Math.floor(h),
      g = k => (k < 0 ? col[0].map((q, c) => 2 * q - col[1][c]) : k > 5 ? [-col[4][0], col[4][1]] : col[k]),
      [r, y] = [0, 1].map(c => cub(g(j - 1)[c], g(j)[c], g(j + 1)[c], g(j + 2)[c], h - j)),
      q = (a * Math.PI) / 180;
    return [Math.sin(q) * r, y, D.z0 + Math.cos(q) * r];
  };
  return { at, z0: D.z0 };
}

// The canopy's geometries at a camera angle, standing on the board posts (y as on an Air65: the posts' tops at 6 mm). `wide` = half the
// camera's width, for the holder inside a closed canopy. The last one of each kind is kept.
const KIT_CAN = {};
function kitCanopy(id, tilt, wide = 6.8) {
  const key = tilt + '/' + wide;
  if (KIT_CAN[id]?.key === key) return KIT_CAN[id].out;
  if (KIT_CANOPY[id]?.four) {
    // STL origin at the feet. Hold the posts and antenna still as the hood tilts.
    const geo = meshGeometry(id).clone(), p = geo.attributes.position;
    const [cy, cz] = kitEye(id), rad = (tilt - 30) * Math.PI / 180;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)*1000, y = p.getY(i)*1000, z = p.getZ(i)*1000;
      const a = rad * kitEase(1, 12, y) * (1-kitEase(5, 8, z));
      const c = Math.cos(a), s = Math.sin(a);
      p.setXYZ(i, x, cy + (y+6-cy)*c - (z-cz)*s, cz + (y+6-cy)*s + (z-cz)*c);
    }
    geo.computeVertexNormals();
    const out = [geo];
    KIT_CAN[id] = { key, out };
    return out;
  }
  const P = KIT_POST,
    [ey, ez] = kitEye(id, tilt),
    a = (tilt * Math.PI) / 180,
    // a point beside the camera (z back from the pivot), turned with it
    eye = (x, y, z, t = a) => [x, ey + y * Math.cos(t) - z * Math.sin(t), ez + y * Math.sin(t) + z * Math.cos(t)],
    out = [];
  const foot = (x, z, y = 6.1, r = 2.5) => {
    const s = new THREE.Shape();
    s.absarc(0, 0, r, 0, Math.PI * 2, false);
    const h = new THREE.Path();
    h.absarc(0, 0, 1, 0, Math.PI * 2, true);
    s.holes.push(h);
    const g = new THREE.ExtrudeGeometry(s, { depth: 1.1, bevelEnabled: false, curveSegments: 10 });
    g.rotateX(-Math.PI / 2);
    g.translate(x, y - 0.75, z);
    out.push(g);
  };
  if (id === 'bridge') {
    const pos = Float32Array.from(new Int16Array(kitBytes(KIT_AIR[0])), v => v / 1000);
    out.push(kitGeo(kitAirBend(pos, tilt), Array.from(new Uint16Array(kitBytes(KIT_AIR[1])))));
  } else if (id === 'air2') {
    // Air II: slim solid legs with round feet, a deep cup round the camera, and a long strap with its four holes
    const back = p => [p.x, p.y - ey, p.z - ez], // to the camera's own frame
      cup = (u, v) => {
        const q = u * Math.PI * 2;
        return eye(Math.sin(q) * 6.4, -Math.cos(q) * 6.4, -4.4 + v * 7);
      };
    out.push(
      kitShell(
        cup,
        p => {
          const [x, y, z] = back(p),
            d = z * Math.cos(a) - y * Math.sin(a),
            h = y * Math.cos(a) + z * Math.sin(a),
            lip = -2.1 - 1.7 * kitEase(1, 6, h) + 0.9 * kitEase(3, 6, Math.abs(x)); // the front edge: a peak over the lens, low at the sides
          return Math.max(lip - d, d - 1.4);
        },
        1.1,
        {
          nu: 48,
          nv: 14,
          into: p => {
            const [x, y, z] = back(p),
              h = y * Math.cos(a) + z * Math.sin(a),
              r = Math.hypot(x, h) || 1;
            return [-x / r, (-h / r) * Math.cos(a), (-h / r) * Math.sin(a)];
          }
        }
      )
    );
    for (const s of [-1, 1]) {
      out.push(
        kitBar(
          [
            [...eye(s * 5.9, -1.6, 0), [0, 0.3, 1]],
            [s * 9.6, 12.6 + (ey - 16.4), -6],
            [s * 14.6, 8.4, -2.4],
            [s * (P - 1.4), 6, 0]
          ],
          2.7,
          1.25
        )
      );
      foot(s * P, 0);
    }
    const low = eye(0, -6, -0.4);
    out.push(
      kitBar(
        [
          [...low, [1, 0, 0]],
          [0, (low[1] + 6) / 2 - 0.6, (low[2] - P) / 2 - 0.4],
          [0, 6, -P + 1.2]
        ],
        3,
        1.25,
        10
      )
    );
    foot(0, -P);
    const tail = kitTail(id, tilt),
      H = KIT_TAIL[id].holes,
      end = H[0] + 2.2,
      s0 = -2.4,
      half = s => 3.9 - 1.5 * kitEase(0, 22, s) - Math.max(0, s - end + 2.2) ** 2 * 0.4;
    // the same sheet lying flat is what is cut; the bent one is what is drawn
    const g = kitShell(
        (u, v) => [(v - 0.5) * 8.4, 0, s0 + u * (end - s0)],
        p => {
          const s = p.z;
          let f = Math.max(Math.abs(p.x) - half(s), s0 + 0.02 - s, s - end + 0.02);
          for (const h of H) f = Math.max(f, kitOval(p.x, s - h, 0.85, 0.85) * 0.4);
          f = Math.max(
            f,
            kitSlot(p.x, s - 3.4, 2.4, 4) * 0.6,
            kitOval(p.x, s - 11.6, 2.3, 2.7) * 0.6,
            kitSlot(p.x, s - 18.2, 1.3, 2.9) * 0.4
          );
          return f;
        },
        1.15,
        { nu: 90, nv: 14, into: () => [0, 1, 0] }
      ),
      A = g.attributes.position,
      N = g.attributes.normal;
    for (let i = 0; i < A.count; i++) {
      const s = A.getZ(i),
        u = A.getY(i) - 0.55,
        q = tail(Math.max(0, s)),
        m = Math.min(0, s),
        c = Math.cos(q.a),
        k = Math.sin(q.a),
        ny = N.getY(i),
        nz = N.getZ(i);
      A.setXYZ(i, A.getX(i), q.y + m * k + u * c, q.z + m * c - u * k);
      N.setXYZ(i, N.getX(i), ny * c + nz * k, nz * c - ny * k);
    }
    out.push(g);
  } else {
    const smooth = id === 'meteor',
      micro = id === 'micro',
      dome = kitDome(smooth ? 'meteor' : 'micro');
    // how far a point is from the line the camera looks along (over 0 inside a tube of radius r round it)
    const sight = (p, r) => {
      const y = p.y - ey,
        z = p.z - ez,
        d = y * Math.sin(a) - z * Math.cos(a);
      return d < 2 ? -1 : kitOval(p.x, y * Math.cos(a) + z * Math.sin(a), r, r);
    };
    // along the side: a height for a z, from a table, with its corners rounded
    const line = (T, z) =>
      [-1, -0.5, 0, 0.5, 1].reduce((h, d) => {
        const q = z + d;
        if (q <= T[0][0]) return h + T[0][1] / 5;
        for (let i = 1; i < T.length; i++)
          if (q < T[i][0]) return h + (T[i - 1][1] + ((T[i][1] - T[i - 1][1]) * (q - T[i - 1][0])) / (T[i][0] - T[i - 1][0])) / 5;
        return h + T[T.length - 1][1] / 5;
      }, 0);
    // the lower edge from the chin to the side feet, and the arch between a side foot and the rear one (BETAFPV's side view)
    const HEM = [
        [-23, 1.4],
        [-19.6, 3],
        [-16, 5.2],
        [-12.7, 7.2],
        [-9, 8],
        [-6, 7.4],
        [-3.4, 5]
      ],
      ARCH = [
        [-4.4, 8],
        [-3.8, 11.6],
        [-2, 15.2],
        [1, 17.4],
        [4, 18.3],
        [7, 18.3],
        [10, 17.5],
        [12, 16.3],
        [14, 13.9],
        [16, 11],
        [18, 8],
        [20, 4]
      ];
    const cut = smooth
      ? p => sight(p, 5.5) // one round hole for the lens, made for the camera's angle
      : p => {
          const s = Math.abs(p.x);
          let f = -1;
          if (p.z < -3) f = Math.max(f, (line(HEM, p.z) - p.y) * 0.3);
          if (p.z > -4.4)
            f = Math.max(
              f,
              Math.min((line(ARCH, p.z) - p.y) * 0.3, (p.z + 4.4 - 0.26 * Math.max(0, 10.5 - p.y) ** 2) * 0.3, (s - 2.3) * 0.5)
            );
          if (p.z < -11) f = Math.max(f, kitOval(p.x, p.y - 17.4, 5.2 + 0.09 * (p.y - 17.4), micro ? 7 : 7.6));
          f = Math.max(f, sight(p, 5.2)); // and room for the lens at a steep angle
          if (s > 5) {
            if (micro) {
              const c = 0.8,
                k = 0.6,
                z = p.z + 10.6,
                y = p.y - 14.8;
              f = Math.max(f, kitOval(z * k - y * c, z * c + y * k, 5, 2.7)); // the leaf-shaped window
            } else {
              const y = p.y - 15.8;
              f = Math.max(f, kitSlot(p.z + 11.6 - 0.16 * y, y, 4.4, 5.9) * 0.8);
            }
            f = Math.max(f, 0.6 * (1.7 - Math.hypot(p.z + 1.6, p.y - 20.1)));
          }
          if (p.y > 22) {
            if (micro) {
              for (const z of [-11.6, 1.8]) f = Math.max(f, kitSlot(s - 7, p.z - z, 0.8, 1.9)); // four slots for the parts that clip on
            } else {
              f = Math.max(f, kitSlot(p.x, p.z + 2.8, 3, 6.5));
              f = Math.max(f, kitSlot(s - 6.6, p.z + 1.6, 1.4, 5.7));
            }
          }
          if (p.z > 5 && p.y > 12) f = Math.max(f, kitSlot(p.x, p.z - 11, 4.1 - 0.3 * (p.z - 11), 3.9));
          return f;
        };
    out.push(kitShell(dome.at, cut, 1, { nu: 112, nv: 44, z0: dome.z0 }));
    for (const [x, z] of [
      [1, 0],
      [-1, 0],
      [0, 1]
    ]) {
      const from = x ? (smooth ? 16.4 : 15) : smooth ? 18 : 16.4;
      out.push(
        kitBar(
          [
            [x * from, 6.5, z * from, x ? [0, 0, 1] : [1, 0, 0]],
            [x * (P - 1), 5.95, z * (P - 1)]
          ],
          smooth ? 7.6 : 4.4,
          1.2,
          4
        )
      );
      foot(x * P, z * P, 6.1, smooth ? 3.8 : 2.7);
    }
    // the holder the camera is screwed into: a cheek each side and a floor, turned with the camera
    if (!smooth)
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(1, 7.6, 5.4);
        g.rotateX(a);
        g.translate(...eye(s * (wide + 0.6), -0.4, 0.4));
        out.push(g);
      }
    if (micro) {
      // the visor: a curved shield down and forward over the lens, ribs from front to back between two rims. Steep cameras lift it.
      const up = Math.max(0, a - 0.5) * 0.6,
        lift = (x, y, z) => eye(x, y - ey, z - ez, up),
        front = t => lift(11.2 * Math.sin(t * 1.3), 21 + 5.4 * Math.cos(t * 1.3), -9.4 - 10.2 * Math.cos(t * 1.3)),
        rear = t => lift(10.8 * Math.sin(t * 1.3), 21.6 + 8 * Math.cos(t * 1.3), -9.4 - 2.4 * Math.cos(t * 1.3)),
        rim = f => [-1, -0.7, -0.35, 0, 0.35, 0.7, 1].map((t, i) => (i ? f(t) : [...f(t), [0, 0.45, 0.9]]));
      out.push(kitBar(rim(front), 1.9, 1.1, 24), kitBar(rim(rear), 1.7, 1.1, 24));
      for (let i = -2; i <= 2; i++) {
        const t = i / 3,
          f = front(t),
          r = rear(t);
        out.push(
          kitBar(
            [[...f, [Math.cos(t * 1.3), -0.4 * Math.sin(t * 1.3), 0]], [(f[0] + r[0]) / 2, (f[1] + r[1]) / 2 + 0.7, (f[2] + r[2]) / 2], r],
            1.3,
            1,
            6
          )
        );
      }
      // the horns: a band across the roof, and on each end of it a blunt blade leaning out and back
      out.push(
        kitBar(
          [
            [-10.4, 25.6, -2.4, [0, 0, 1]],
            [-7.4, 28.2, -2.6],
            [0, 29.5, -2.8],
            [7.4, 28.2, -2.6],
            [10.4, 25.6, -2.4]
          ],
          4,
          1.3,
          20
        )
      );
      for (const s of [-1, 1]) {
        const e = new THREE.Shape();
        e.moveTo(-2.6, 0);
        e.lineTo(-2, 3.6);
        e.lineTo(-0.9, 11.4);
        e.quadraticCurveTo(0, 12.2, 0.9, 11.4);
        e.lineTo(1.7, 3.6);
        e.lineTo(2.6, 0);
        const g = new THREE.ExtrudeGeometry(e, { depth: 1.5, bevelEnabled: false, curveSegments: 6 });
        g.translate(0, 0, -0.75);
        g.rotateY(Math.PI / 2);
        g.rotateX(0.42);
        g.rotateZ(-s * 0.38);
        g.translate(s * 9.8, 25.6, -2.4);
        out.push(g);
      }
    }
  }
  KIT_CAN[id] = { key, out };
  return out;
}
// A printed hood leaned back with its camera: the tabs stay on their posts, the hood turns about the camera (`eye` = [y, z], lengths in metres)
function kitLean(geo, eye, tilt) {
  const g = geo.clone(),
    p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) - eye[0],
      z = p.getZ(i) - eye[1],
      a = ((tilt * Math.PI) / 180) * kitEase(0.0015, 0.0095, p.getY(i));
    p.setY(i, eye[0] + y * Math.cos(a) - z * Math.sin(a));
    p.setZ(i, eye[1] + y * Math.sin(a) + z * Math.cos(a));
  }
  g.computeVertexNormals();
  return g;
}
// The antenna's way from its socket on the board (or on the transmitter) up and back: a thick sleeve, then the thin whip.
function kitAntenna(canopy, board, boardY, gap, tilt) {
  const V = (x, y, z) => new THREE.Vector3(x, y, z),
    y = boardY + gap + 1,
    lift = gap ? 3.6 : 0,
    [ux, uz, drop = 0] = gap ? [-13.4, 1.2] : kitSpots(board).ufl,
    from = [V(ux, y - drop, uz)],
    side = ux > 0 ? 1 : -1; // the wire runs back along the side its socket is on
  let pts = [...from, V(side * 4.4, y + 2.6, 9.4), V(-0.6, y + 5, 13.4), V(0, y + 9, 17.4), V(0, y + 17, 23)];
  if (KIT_TAIL[canopy]) {
    // the Air canopies: up under the arch and out through the strap's own opening
    const h = kitTail(canopy, tilt)(KIT_TAIL[canopy].wire),
      a = kitClamp(Math.PI / 2 + h.a, 0.6, 1.1),
      out = d => V(0, h.y + lift + Math.sin(a) * d, h.z + Math.cos(a) * d);
    pts = [...from, V(side * 8.6, y + 3, 1.6), V(side * 3.4, 10.4 + lift, h.z - 5.4), out(-2.4), out(8.5)];
  }
  const end = pts[pts.length - 1],
    d = end
      .clone()
      .sub(pts[pts.length - 2])
      .normalize(),
    mat = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6 }),
    g = new THREE.Group(),
    run = (p, r, n) => g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), n, r, 6), mat));
  if (KIT_CANOPY[canopy]?.four) {
    const neck = t => V(0,15.17+lift+.915*t,8.57+.404*t);
    run([...from,V(side*5,y+2,7),neck(-3),neck(0),neck(6.8)],.51,20);
    run([neck(2),neck(6.8)],.88,4);
    g.userData.antennaTip = neck(6.8);
    for (const sign of [-1,1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(11.7,2.45,.68),mat);
      arm.rotation.z = sign*.36;
      arm.position.copy(neck(6.8)).add(V(sign*5.16,2,0));
      g.add(arm);
    }
    return g;
  }
  run(pts.slice(0, -1), 0.55, 18);
  run([pts[pts.length - 2], end], 1.15, 4);
  const tip = end.clone().addScaledVector(d, 17).add(V(0, 1, 0));
  g.userData.antennaTip = tip;
  run([end, end.clone().addScaledVector(d, 9), tip], 0.36, 6);
  return g;
}
