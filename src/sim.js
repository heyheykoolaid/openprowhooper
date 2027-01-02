// Pro Whooper — simulation core (no rendering). Units: SI (m, kg, s, rad) unless noted.
// World: +Y up. Drone body frame: +X right, +Y up (thrust), -Z forward (camera).
(function (root) {
  'use strict';

  const RHO = 1.225,
    G = 9.81,
    D2R = Math.PI / 180,
    R2D = 180 / Math.PI;
  let SHAKE_A = 30; // rad/s² per unit of tune.shake: shake 1 = the owner's whoop (tools/feelfit.js --fit on blackbox/2026-11-17-bum-darts, with loopDelayMs 3)
  const setShakeA = a => {
    SHAKE_A = +a || SHAKE_A;
  };

  // ---------------------------------------------------------------- vector / quat helpers
  const v3 = (x = 0, y = 0, z = 0) => ({ x, y, z });
  const add = (a, b) => v3(a.x + b.x, a.y + b.y, a.z + b.z);
  const sub = (a, b) => v3(a.x - b.x, a.y - b.y, a.z - b.z);
  const mul = (a, s) => v3(a.x * s, a.y * s, a.z * s);
  const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
  const cross = (a, b) => v3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
  const len = a => Math.sqrt(dot(a, a));
  const norm = a => {
    const l = len(a) || 1;
    return mul(a, 1 / l);
  };
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  // quaternion {w,x,y,z}
  function qmul(a, b) {
    return {
      w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
      x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
      y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w
    };
  }
  function qnorm(q) {
    const l = Math.hypot(q.w, q.x, q.y, q.z) || 1;
    q.w /= l;
    q.x /= l;
    q.y /= l;
    q.z /= l;
    return q;
  }
  function qrot(q, v) {
    // rotate body vector v into world
    const ix = q.w * v.x + q.y * v.z - q.z * v.y,
      iy = q.w * v.y + q.z * v.x - q.x * v.z,
      iz = q.w * v.z + q.x * v.y - q.y * v.x,
      iw = -q.x * v.x - q.y * v.y - q.z * v.z;
    return v3(
      ix * q.w + iw * -q.x + iy * -q.z - iz * -q.y,
      iy * q.w + iw * -q.y + iz * -q.x - ix * -q.z,
      iz * q.w + iw * -q.z + ix * -q.y - iy * -q.x
    );
  }
  const qconj = q => ({ w: q.w, x: -q.x, y: -q.y, z: -q.z });
  const qinv = (q, v) => qrot(qconj(q), v); // world -> body
  function qaxis(axis, ang) {
    const s = Math.sin(ang / 2);
    return { w: Math.cos(ang / 2), x: axis.x * s, y: axis.y * s, z: axis.z * s };
  }

  // deterministic noise
  function makeRng(seed) {
    let s = seed >>> 0 || 1;
    return () => {
      s ^= s << 13;
      s ^= s >>> 17;
      s ^= s << 5;
      return ((s >>> 0) / 4294967296) * 2 - 1;
    };
  }

  // ================================================================= PARTS CATALOG
  // All numbers are first-pass estimates from spec sheets + typical bench data.
  // They are meant to be replaced by values fitted from real Blackbox logs.
  const PARTS = {
    frames: {
      air65: {
        name: 'Air65 frame',
        size: 65,
        cells: 1,
        cap: [250, 380],
        mass: 2.67,
        propMax: 31,
        ductDrag: 1.0,
        ductThrust: 1.06,
        restitution: 0.38
      },
      air65champ: {
        name: 'Air65 Champion frame (light)',
        size: 65,
        cells: 1,
        cap: [250, 380],
        mass: 2.2,
        propMax: 31,
        ductDrag: 0.97,
        ductThrust: 1.06,
        restitution: 0.42
      },
      // BirdyFPV's Killa 65 (owner, 2026-12-07: his model file and his figure of about 3.7 g): tall rings (5.7 mm) over a low X
      // base, the motors on hoops 15 mm under the ring tops, a cradle for the pack on the X. Duct numbers as the Air65's until a log.
      killa65: {
        name: 'Killa 65 frame (BirdyFPV)',
        size: 65,
        cells: 1,
        cap: [250, 380],
        mass: 3.7,
        propMax: 31,
        ductDrag: 1.0,
        ductThrust: 1.06,
        restitution: 0.36
      },
      meteor65: {
        name: 'Meteor65 Pro frame',
        size: 66, // motor to motor, BETAFPV; sold for 35 mm props, takes the 31s
        cells: 1,
        cap: [250, 380],
        mass: 3.2,
        propMax: 35,
        ductDrag: 1.08,
        ductThrust: 1.08,
        restitution: 0.32
      },
      air75: {
        name: 'Air75 frame',
        size: 75,
        cells: 1,
        cap: [300, 550],
        mass: 4.45,
        propMax: 40,
        ductDrag: 1.0,
        ductThrust: 1.06,
        restitution: 0.36
      },
      meteor75: {
        name: 'Meteor75 Pro frame',
        size: 80.8, // motor to motor, BETAFPV; for 45 mm props
        cells: 1,
        cap: [300, 550],
        mass: 7.73,
        propMax: 45,
        ductDrag: 1.08,
        ductThrust: 1.08,
        restitution: 0.3
      },
      // 2S whoops (estimates from typical builds: Mobula7-style 75 mm and Mobula8 / Beta85X-style 85 mm; tune from a Blackbox log when one arrives)
      whoop75_2s: {
        name: '75mm 2S frame (Mobula7 style)',
        size: 75,
        cells: 2,
        cap: [300, 450],
        mass: 5.4,
        propMax: 40,
        ductDrag: 1.08,
        ductThrust: 1.08,
        restitution: 0.3
      },
      // Fractal Engineering (owner, 2026-11-20): a 1.5 mm carbon base plate with four separate nylon ducts cut from a stock whoop
      // frame, "squished X" (the motors closer front to back than side to side: `squish` = front-back / side spacing, an estimate
      // until the pilot's photos and logs), a low board and camera. Weights from the maker: the 65 under 19.5 g and the 75 about
      // 21 g built with a HappyModel DiamondF4; the 75 Pro is 84 mm motor to motor for 45 mm props. Fit from Blackbox logs.
      fractal65: {
        name: 'Fractal 65 (carbon + ducts)',
        size: 65,
        squish: 0.85,
        cells: 1,
        cap: [250, 380],
        mass: 4.6,
        propMax: 31,
        ductDrag: 0.98,
        ductThrust: 1.06,
        restitution: 0.34
      },
      fractal75: {
        name: 'Fractal 75 (carbon + ducts)',
        size: 75,
        squish: 0.85,
        cells: 1,
        cap: [300, 550],
        mass: 4.6,
        propMax: 40,
        ductDrag: 0.98,
        ductThrust: 1.06,
        restitution: 0.32
      },
      fractal75pro: {
        name: 'Fractal 75 Pro (84 mm, 45 mm props)',
        size: 84,
        squish: 0.85,
        cells: 1,
        cap: [300, 550],
        mass: 5.4,
        propMax: 45,
        ductDrag: 1.0,
        ductThrust: 1.06,
        restitution: 0.3
      },
      whoop85_2s: {
        name: '85mm 2S frame (Mobula8 style)',
        size: 85,
        cells: 2,
        cap: [450, 650],
        mass: 11.5,
        propMax: 51,
        ductDrag: 1.1,
        ductThrust: 1.08,
        restitution: 0.28
      },
      // Open-prop designs by 8BiT. One representative voltage per frame.
      // Estimated drag, spacing and mounts, 8Bytes and Foo Fighter masses and Foo plate thickness.
      eight65: {
        name: '8BiT 8Bytes 65', size: 65, squish: 0.998261, cells: 1, cap: [250, 380],
        mass: 2.8, propMax: 31, openProp: true, plate: 0, thickness: 1.5, stockProp: 'gf1219s',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      },
      eight75: {
        name: '8BiT 8Bytes 75', size: 75, squish: 0.905036, cells: 1, cap: [280, 550],
        mass: 3.4, propMax: 40, openProp: true, plate: 1, thickness: 1.5, stockProp: 'p40_2b',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      },
      skrch: {
        name: '8BiT SKRCH Light', size: 81, squish: 0.690691, cells: 1, cap: [280, 550],
        mass: 3.5, propMax: 45, propSizes: [40, 45], openProp: true, plate: 2, thickness: 1.5, stockProp: 'p40_2b',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      },
      fooFighter: {
        name: '8BiT Foo Fighter', size: 74, squish: 0.72, cells: 1, cap: [250, 450],
        mass: 3.6, propMax: 35, openProp: true, plate: 3, thickness: 1.5, stockProp: 'p35_3b',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      },
      slippyToad: {
        name: '8BiT Slippy Toad', size: 83, squish: 1.0, cells: 2, cap: [300, 550],
        mass: 5.2, propMax: 51, openProp: true, plate: 4, thickness: 2, stockProp: 'p51_3b',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      },
      byteMe: {
        name: '8BiT ByteMe', size: 79, squish: 0.866667, cells: 1, cap: [280, 550],
        mass: 4, propMax: 40, openProp: true, plate: 5, thickness: 1.5, stockProp: 'p40_2b',
        ductDrag: 0.85, ductThrust: 1, restitution: 0.34
      }
    },
    // Weights are the makers' published ones since 2026-12-07 (owner: "adjust part weights to real life counterparts"): frames, motors
    // (with plug and lead), props and packs from their product pages; the electronics entry carries everything else on the quad
    // (board, camera, canopy, antenna, battery lead, screws) and is set so the whole Air65 builds weigh what BETAFPV publishes.
    motors: {
      // Rm: phase resistance (ohm), I0: no-load current (A), bearing: friction scale
      m0702se_23k: { name: '0702SE 23000KV', kv: 23000, mass: 1.42, rm: 0.236, i0: 0.12, bellJ: 2.6e-9, bearing: 1.15 },
      m0702se_27k: { name: '0702SE 27000KV', kv: 27000, mass: 1.42, rm: 0.318, i0: 0.15, bellJ: 2.6e-9, bearing: 1.15 },
      m0702ii_30k: { name: '0702 II 30000KV', kv: 30000, mass: 1.55, rm: 0.265, i0: 0.16, bellJ: 2.6e-9, bearing: 1.0 },
      m0702ii_36k: { name: '0702 Champion 36000KV', kv: 36000, mass: 1.59, rm: 0.24, i0: 0.19, bellJ: 2.6e-9, bearing: 1.0 },
      // bob's own motor (2026-12-25), not a product: no bench data, so it is the 0702 II 30000KV wound for 29,666 KV (resistance by KV squared)
      slrrrp: { name: 'SLRRRP 0702 29666KV', kv: 29666, mass: 1.55, rm: 0.271, i0: 0.16, bellJ: 2.6e-9, bearing: 1.0 },
      // RCinPower EVO 0702 (pilot's build): 1.15 g without wires, dual NMB ball bearings, 9N12P 0.1 mm laminations; published
      // 41 g (31800KV) / 43 g (33800KV) at 4.2 V on HQ 1.2x1x3 at ~5.3-5.6 A, 135 mΩ (rotorama.com). Scaled like the other
      // motors here (the sim reads ~0.8× published static thrust), so it's spicier than the stock Air65 motors
      evo_31k: { name: 'RCinPower EVO 0702 31800KV', kv: 31800, mass: 1.25, rm: 0.28, i0: 0.17, bellJ: 2.4e-9, bearing: 0.9 },
      evo_33k: { name: 'RCinPower EVO 0702 33800KV', kv: 33800, mass: 1.25, rm: 0.27, i0: 0.18, bellJ: 2.4e-9, bearing: 0.9 },
      m0802_19k: { name: '0802SE 19500KV', kv: 19500, mass: 1.83, rm: 0.52, i0: 0.12, bellJ: 3.6e-9, bearing: 1.15 },
      // T-Motor (T-Hobby) M0802 KV27000: 1.78 g with its lead, 9N12P. The maker's bench table (ligpower.com) reads
      // 30.7 g and 5.1 A at 3.6 V on a 1219-size 3-blade; the winding is fitted to 92 % of that on the game's 1219S, like the 0702s.
      m0802_27k: { name: 'T-Motor M0802 27000KV', kv: 27000, mass: 1.78, rm: 0.204, i0: 0.16, bellJ: 3.6e-9, bearing: 1.0 },
      m1002_19k: { name: '1002 19000KV', kv: 19000, mass: 2.5, rm: 0.4, i0: 0.15, bellJ: 5.0e-9, bearing: 1.0 },
      // 2S motors: about half the KV of their 1S cousins, more copper
      m0802_16k: { name: '0802 16000KV (2S)', kv: 16000, mass: 2.4, rm: 1.05, i0: 0.11, bellJ: 3.6e-9, bearing: 1.1 },
      m1102_13k: { name: '1102 13500KV (2S)', kv: 13500, mass: 3.0, rm: 0.85, i0: 0.13, bellJ: 6.0e-9, bearing: 1.0 },
      m1103_11k: { name: '1103 11000KV (2S)', kv: 11000, mass: 3.8, rm: 0.66, i0: 0.14, bellJ: 8.5e-9, bearing: 1.0 },
      // Flywoo ROBO 1003 14800KV (Metal Craft Fpv's toothpick, 2026-11-19): 1-2S, 10 x 3 mm stator, 9N12P, 13.5 mm bell, dual
      // bearings, 3.3 g with 4 cm of wire (flywoo.net). No published resistance or thrust: winding and idle current estimated
      // from the 1102 13500KV (copper scaled by KV² and stator volume); fit them from his Blackbox log when it arrives
      m1003_15k: { name: 'Flywoo ROBO 1003 14800KV (1-2S)', kv: 14800, mass: 3.3, rm: 0.65, i0: 0.14, bellJ: 6.5e-9, bearing: 0.9 }
    },
    props: {
      // Ct/Cq: static coefficients, jmax: advance ratio where thrust ~0, mass per prop (g)
      gf1219s: { name: 'Gemfan 1219S 3-blade 31mm', d: 31, blades: 3, ct: 0.12, cq: 0.0125, jmax: 0.95, mass: 0.185 },
      hq31ul: { name: 'HQ 31mm Ultralight 3-blade', d: 31, blades: 3, ct: 0.108, cq: 0.0108, jmax: 0.9, mass: 0.18 },
      gf1207: { name: 'Gemfan 1207 3-blade 31mm', d: 31, blades: 3, ct: 0.097, cq: 0.009, jmax: 0.75, mass: 0.15 },
      p40_2b: { name: '40mm 2-blade', d: 40, blades: 2, ct: 0.095, cq: 0.0085, jmax: 0.85, mass: 0.27 },
      p40_3b: { name: '40mm 3-blade', d: 40, blades: 3, ct: 0.112, cq: 0.011, jmax: 0.85, mass: 0.45 },
      // 45 mm (1.8 inch): toothpick / 85 mm-class props (estimates between the 40 and 51 mm ones)
      p45_2b: { name: '45mm (1.8 inch) 2-blade', d: 45, blades: 2, ct: 0.098, cq: 0.0088, jmax: 0.87, mass: 0.33 },
      p45_3b: { name: '45mm (1.8 inch) 3-blade', d: 45, blades: 3, ct: 0.11, cq: 0.0106, jmax: 0.87, mass: 0.42 },
      p51_3b: { name: '2 inch (51mm) 3-blade', d: 51, blades: 3, ct: 0.105, cq: 0.01, jmax: 0.9, mass: 0.88 },
      p51_4b: { name: '2 inch (51mm) 4-blade', d: 51, blades: 4, ct: 0.118, cq: 0.0122, jmax: 0.88, mass: 0.75 },
      // 3D props: symmetrical blades push the same both ways (rev = share of normal thrust when spun backward; ordinary props ~0.55)
      p31_3d: { name: '31mm 3D (symmetrical) 3-blade', d: 31, blades: 3, ct: 0.092, cq: 0.0118, jmax: 0.8, mass: 0.22, rev: 0.95 },
      p40_3d: { name: '40mm 3D (symmetrical) 3-blade', d: 40, blades: 3, ct: 0.094, cq: 0.0112, jmax: 0.8, mass: 0.4, rev: 0.95 },
      // Interpolated between the 31 and 40 mm three-blades.
      p35_3b: { name: '35mm 3-blade', d: 35, blades: 3, ct: 0.109, cq: 0.0109, jmax: 0.88, mass: 0.29 }
    },
    batteries: {
      // r: internal resistance incl. connector (ohm) when fresh
      b260: { name: '1S 260mAh LiHV', cap: 260, mass: 6.3, r: 0.075, hv: true },
      b300: { name: '1S 300mAh LiHV', cap: 300, mass: 8.28, r: 0.065, hv: true },
      b380: { name: '1S 380mAh LiHV', cap: 380, mass: 10.0, r: 0.058, hv: true },
      // BETAFPV LAVA II (95C): published weights; resistance from the owner's Blackbox log (2026-11-19: 0.074-0.089 ohm at the FC on a
      // cold day, connector and leads included), taken back to a mild day (cold raises a LiPo's resistance by about a third)
      lava280: { name: 'LAVA II 1S 280mAh LiHV', cap: 280, mass: 6.8, r: 0.062, hv: true },
      lava320: { name: 'LAVA II 1S 320mAh LiHV', cap: 320, mass: 8.2, r: 0.057, hv: true },
      b450: { name: '1S 450mAh LiPo', cap: 450, mass: 12.7, r: 0.05, hv: false },
      b550: { name: '1S 550mAh LiHV', cap: 550, mass: 13.99, r: 0.045, hv: true },
      b2s300: { name: '2S 300mAh LiHV', cap: 300, mass: 18.4, r: 0.135, hv: true, cells: 2 },
      b2s450: { name: '2S 450mAh LiHV', cap: 450, mass: 26.1, r: 0.105, hv: true, cells: 2 },
      b2s550: { name: '2S 550mAh LiHV', cap: 550, mass: 29.5, r: 0.09, hv: true, cells: 2 }
    },
    electronics: {
      // everything on the quad but frame, motors, props and pack: AIO, VTX, RX, wires, screws, the stock C03 camera and an Air canopy
      air: { name: 'Air AIO 5-in-1', mass: 7.8, cells: 1 },
      std: { name: 'F4 1S 5A AIO', mass: 8.8, cells: 1 },
      aio2s: { name: '2S 12A AIO', mass: 8.6, cells: 2 },
      // bob, 2026-12-25: the popular boards. Weight = the Air's fittings with this board in its place (7.8 g + the published board weight
      // over the Air's 3.6 g; the HummingBird's published figure already has its antennas and battery plug in). `minCells`: also flies on less
      matrix2: { name: 'Matrix 2', mass: 8.3, cells: 1, note: 'BETAFPV 5IN1 II' },
      matrixhd: { name: 'Matrix HD', mass: 8, cells: 1, note: 'BETAFPV 3IN1, digital video' },
      hummingbird: { name: 'HummingBird V4', mass: 7.8, cells: 1, note: 'NewBeeDrone' },
      x12: { name: 'X12', mass: 9.3, cells: 2, minCells: 1, note: 'Happymodel' },
      gokuhd: { name: 'GOKU F405 HD', mass: 9.1, cells: 2, minCells: 1, note: 'Flywoo, digital video' }
    },
    // cameras (spec.camera; none = the C03 every build came with). `mass` (g) as published, digital ones (`vtx`) with their transmitter.
    // Only the weight and the look follow the camera; `fov` (published, degrees) is a fact on the card, the game's picture is the pilot's own setting.
    cameras: {
      c03: { name: 'BETAFPV C03', mass: 1.45, fov: 160, type: 'Analog' },
      c02: { name: 'BETAFPV C02', mass: 1.4, fov: 160, type: 'Analog' },
      air: { name: 'BETAFPV Air Camera', mass: 1.48, fov: 173, type: 'Analog' },
      ant: { name: 'Caddx Ant Lite', mass: 1.7, type: 'Analog' },
      hdzero: { name: 'HDZero Nano V3', mass: 6.7, fov: 155, type: 'HD', vtx: true },
      walksnail: { name: 'Walksnail 1S Lite', mass: 8.7, fov: 170, type: 'HD', vtx: true },
      o4: { name: 'DJI O4 Lite', mass: 9.9, fov: 118, type: 'HD', vtx: true }
    },
    // canopies (spec.canopy; none = the frame's own). Clappy and Basher masses are 95A TPU slicer estimates.
    canopies: {
      bridge: { name: 'Air canopy', mass: 0.74 },
      air2: { name: 'Air II canopy', mass: 0.5 },
      micro: { name: 'Micro Canopy 2022', mass: 1.93 },
      lite: { name: 'Micro Canopy Lite', mass: 1.12 },
      meteor: { name: 'Meteor canopy', mass: 1.31 },
      cheeky: { name: 'Clappy 30 V2', mass: 1.46 },
      basher1: { name: 'Basher B1', mass: 1.40 },
      basher2: { name: 'Basher B2', mass: 1.35 },
      beastbrain: { name: 'Beast Brain', mass: 0.74 },
      strap: { name: '8BiT TPU strap', mass: 0.74 }
    }
  };

  const PRESETS = {
    'Air65 Racing': { frame: 'air65', motor: 'm0702se_27k', prop: 'gf1219s', battery: 'b300', electronics: 'air' },
    'Air65 Freestyle': { frame: 'air65', motor: 'm0702se_23k', prop: 'hq31ul', battery: 'b300', electronics: 'air' },
    'Air65 Champion': { frame: 'air65champ', motor: 'm0702ii_30k', prop: 'gf1219s', battery: 'b260', electronics: 'air' },
    'Air65 II Champion': { frame: 'air65champ', motor: 'm0702ii_36k', prop: 'gf1207', battery: 'b260', electronics: 'air' },
    'Killa 65 (BirdyFPV)': { frame: 'killa65', motor: 'm0702ii_30k', prop: 'gf1219s', battery: 'b300', electronics: 'air' },
    'Air65 + RCinPower EVO': { frame: 'air65', motor: 'evo_31k', prop: 'gf1219s', battery: 'b300', electronics: 'air' },
    '75mm build': { frame: 'air75', motor: 'm1002_19k', prop: 'p40_2b', battery: 'b450', electronics: 'air' },
    '75mm 2S (Mobula7 style)': { frame: 'whoop75_2s', motor: 'm1102_13k', prop: 'p40_3b', battery: 'b2s300', electronics: 'aio2s' },
    '75mm 2S light (0802)': { frame: 'whoop75_2s', motor: 'm0802_16k', prop: 'p40_2b', battery: 'b2s300', electronics: 'aio2s' },
    'Fractal 65': { frame: 'fractal65', motor: 'm0702ii_30k', prop: 'gf1219s', battery: 'b300', electronics: 'air' },
    'Fractal 75': { frame: 'fractal75', motor: 'm0802_19k', prop: 'p40_3b', battery: 'b300', electronics: 'air' },
    'Fractal 75 Pro': { frame: 'fractal75pro', motor: 'm1002_19k', prop: 'p45_3b', battery: 'b380', electronics: 'air' },
    '85mm 2S (Mobula8 style)': { frame: 'whoop85_2s', motor: 'm1103_11k', prop: 'p51_4b', battery: 'b2s450', electronics: 'aio2s' },
    'Air65 3D': { frame: 'air65', motor: 'm0702ii_30k', prop: 'p31_3d', battery: 'b300', electronics: 'air' },
    '75mm 2S 3D': { frame: 'whoop75_2s', motor: 'm1102_13k', prop: 'p40_3d', battery: 'b2s300', electronics: 'aio2s' },
    '8BiT 8Bytes 65': { frame: 'eight65', motor: 'm0702ii_30k', prop: 'gf1219s', battery: 'b300', electronics: 'air' },
    '8BiT 8Bytes 75': { frame: 'eight75', motor: 'm0802_19k', prop: 'p40_2b', battery: 'b450', electronics: 'air' },
    '8BiT SKRCH Light': { frame: 'skrch', motor: 'm0802_19k', prop: 'p40_2b', battery: 'b450', electronics: 'air' },
    '8BiT Foo Fighter': { frame: 'fooFighter', motor: 'm0702ii_30k', prop: 'p35_3b', battery: 'b300', electronics: 'air' },
    '8BiT Slippy Toad': { frame: 'slippyToad', motor: 'm1102_13k', prop: 'p51_3b', battery: 'b2s450', electronics: 'aio2s' },
    '8BiT ByteMe': { frame: 'byteMe', motor: 'm0802_19k', prop: 'p40_2b', battery: 'b450', electronics: 'air' }
  };

  // Betaflight-like default tune (whoop-ish). User can paste their own `diff`.
  function defaultTune() {
    return {
      ratesType: 'ACTUAL',
      rates: {
        // ACTUAL: center (deg/s), max (deg/s), expo (0-1). BETAFLIGHT: rcRate, superRate, expo. KISS: RC Rate, Rate, RC Curve in the same three
        // pilot's request: 150 centre, 680 max, 0.5 expo on all three
        roll: { center: 150, max: 680, expo: 0.5, rcRate: 1.0, superRate: 0.7, rcExpo: 0.0 },
        pitch: { center: 150, max: 680, expo: 0.5, rcRate: 1.0, superRate: 0.7, rcExpo: 0.0 },
        yaw: { center: 150, max: 680, expo: 0.5, rcRate: 1.0, superRate: 0.65, rcExpo: 0.0 }
      },
      pid: {
        roll: { p: 60, i: 80, d: 42, f: 120 },
        pitch: { p: 64, i: 84, d: 46, f: 125 },
        yaw: { p: 60, i: 80, d: 0, f: 120 }
      },
      idle: 0.055,
      airmode: true,
      thrMid: 0.5,
      thrExpo: 0.0,
      itermRelax: true,
      camTilt: 20,
      camFov: 118
    };
  }

  // ================================================================= BUILD → physical params
  // what the chosen camera and canopy add to the electronics' weight (grams): 0 for the C03 and the Air canopy
  function topMass(spec) {
    const c = PARTS.cameras[spec.camera] || PARTS.cameras.c03,
      k = /^fractal/.test(spec.frame) ? null : PARTS.canopies[spec.canopy];
    return c.mass - PARTS.cameras.c03.mass + (k ? k.mass - PARTS.canopies.bridge.mass : 0);
  }
  function buildDrone(spec) {
    const fr = PARTS.frames[spec.frame],
      mo = PARTS.motors[spec.motor],
      pr = PARTS.props[spec.prop],
      ba = PARTS.batteries[spec.battery],
      el = PARTS.electronics[spec.electronics];
    const warnings = [];
    if (spec.frame && spec.battery && !batteryFits(spec.frame, spec.battery))
      warnings.push(
        `${(PARTS.batteries[spec.battery] || {}).name || 'This battery'} does not fit the ${(PARTS.frames[spec.frame] || {}).name || 'frame'}`
      );
    if (pr.d > fr.propMax) warnings.push(`${pr.name} is too big for ${fr.name} (max ${fr.propMax}mm)`);
    const sq = fr.squish || 1,
      hd = fr.size / 1000 / 2,
      arm = sq === 1 ? hd / Math.SQRT2 : hd / Math.hypot(1, sq),
      armZ = arm * sq; // motor offset on x (and z: squished X frames sit closer front to back)
    const mMotor = (mo.mass + pr.mass) / 1000,
      mFrame = fr.mass / 1000,
      mEl = (el.mass + topMass(spec)) / 1000,
      mBat = ba.mass / 1000;
    const mass = 4 * mMotor + mFrame + mEl + mBat;
    const rDuct = pr.d / 2000 + (fr.openProp ? 0 : 0.0025);
    // inertia (diagonal) from point / simple shapes
    let Ixx = 0,
      Iyy = 0,
      Izz = 0;
    const pts = [
      [arm, 0, armZ],
      [-arm, 0, armZ],
      [arm, 0, -armZ],
      [-arm, 0, -armZ]
    ];
    for (const [x, y, z] of pts) {
      Ixx += mMotor * (y * y + z * z);
      Iyy += mMotor * (x * x + z * z);
      Izz += mMotor * (x * x + y * y);
      const mr = mFrame / 4; // duct ring at motor
      Ixx += mr * ((rDuct * rDuct) / 2 + z * z);
      Iyy += mr * (rDuct * rDuct + x * x + z * z);
      Izz += mr * ((rDuct * rDuct) / 2 + x * x);
    }
    const s = 0.026;
    Ixx += mEl * ((s * s) / 6 + 0.008 * 0.008);
    Iyy += (mEl * s * s) / 6;
    Izz += mEl * ((s * s) / 6 + 0.008 * 0.008);
    const bl = 0.045,
      bh = 0.012; // battery along z
    Ixx += mBat * ((bl * bl + bh * bh) / 12 + 0.01 * 0.01);
    Iyy += (mBat * (bl * bl + bh * bh)) / 12;
    Izz += mBat * ((bh * bh * 2) / 12 + 0.01 * 0.01);
    const D = pr.d / 1000,
      A = (Math.PI * D * D) / 4;
    const kvRad = (mo.kv * 2 * Math.PI) / 60;
    // a whoop prop's mass sits mostly in its hub and the thick roots of the blades (the chord and thickness taper to the tip):
    // about m r² / 6, not the uniform rod's / 3 (2026-11-18: with / 3.2 a throttle step took 40-110 ms, real whoop motors 10-30)
    const propJ = ((pr.mass / 1000) * (D / 2) * (D / 2)) / 6;
    const motors = pts.map(([x, y, z], i) => ({
      pos: v3(x, 0.004, z),
      // props-in quad X: front-right & rear-left spin CCW from above (+Y), others CW
      spin: x > 0 === z < 0 ? 1 : -1
    }));
    const p = {
      spec: { ...spec },
      names: { frame: fr.name, motor: mo.name, prop: pr.name, battery: ba.name, electronics: el.name },
      warnings,
      mass,
      I: v3(Ixx, Iyy, Izz),
      arm,
      D,
      A,
      rDuct,
      motors,
      ct: pr.ct * fr.ductThrust,
      cq: pr.cq,
      jmax: pr.jmax,
      kvRad,
      kt: 1 / kvRad,
      rm: mo.rm,
      i0: mo.i0 * mo.bearing,
      rotorJ: mo.bellJ + propJ,
      bat: { cap: ba.cap, r: ba.r, hv: ba.hv, cells: ba.cells || 1 },
      revEff: pr.rev ?? 0.55,
      restitution: fr.restitution,
      friction: 0.45,
      // body drag areas (Cd*A, m^2) — ducted whoops are draggy edge-on and very draggy flat
      cdA: v3(
        0.0022 * fr.ductDrag * (fr.size / 65),
        0.0058 * fr.ductDrag * Math.pow(fr.size / 65, 2),
        0.0022 * fr.ductDrag * (fr.size / 65)
      ),
      rotorDrag: 0.85e-6 * (pr.d / 31) * fr.ductDrag, // in-plane H-force per (rad/s * m/s)
      angDrag: 0.8e-8 * Math.pow(fr.size / 65, 4),
      colliders: [
        ...motors.map(m => ({ c: v3(m.pos.x, 0.002, m.pos.z), r: rDuct + 0.0012 })),
        { c: v3(0, 0.011, -0.002), r: 0.012 },
        { c: v3(0, -0.009, 0.002), r: 0.009 }
      ],
      camPos: v3(0, 0.017, -0.017)
    };
    p.stats = staticStats(p);
    return p;
  }

  // What fits a frame (pilot, 2026-11-17: "restrict battery sizes to the appropriate whoop"): its cell count and a pack size
  // range (65 mm whoops 1S 250-380 mAh, 75 mm 1S 300-550, 75 mm 2S 300-450, 85 mm 2S 450-650), and electronics made
  // for that cell count. fitParts swaps anything that does not fit for the nearest that does (the Garage calls it on every change).
  function batteryFits(frameKey, batKey) {
    const f = PARTS.frames[frameKey],
      b = PARTS.batteries[batKey];
    if (!f || !b) return false;
    return (b.cells || 1) === (f.cells || 1) && (!f.cap || (b.cap >= f.cap[0] && b.cap <= f.cap[1]));
  }
  function electronicsFit(frameKey, eKey) {
    const f = PARTS.frames[frameKey],
      e = PARTS.electronics[eKey],
      n = (f && f.cells) || 1;
    return !!f && !!e && n <= (e.cells || 1) && n >= (e.minCells || e.cells || 1);
  }
  function fitParts(spec) {
    const out = { ...spec },
      f = PARTS.frames[out.frame];
    if (!f) return out;
    if (!batteryFits(out.frame, out.battery)) {
      const want = (PARTS.batteries[out.battery] || { cap: 300 }).cap;
      let best = null;
      for (const k of Object.keys(PARTS.batteries))
        if (batteryFits(out.frame, k) && (!best || Math.abs(PARTS.batteries[k].cap - want) < Math.abs(PARTS.batteries[best].cap - want)))
          best = k;
      if (best) out.battery = best;
    }
    if (!electronicsFit(out.frame, out.electronics)) {
      const k = Object.keys(PARTS.electronics).find(x => electronicsFit(out.frame, x));
      if (k) out.electronics = k;
    }
    return out;
  }
  function ocv(soc, hv, cells = 1) {
    return cells === 1 ? ocv1(soc, hv) : ocv1(soc, hv) * cells;
  }
  // world.iceZones [{ x0, x1, z0, z1, f }]: ground that is ice (TC Warehouse's rink): ground contacts there use friction f. Absent on every
  // other map, so the physics is unchanged
  function iceSurf(Z, x, z, e) {
    for (const h of Z) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) return h._s || (h._s = { e, f: h.f });
    return null;
  }
  // world.groundHoles [{ x0, x1, z0, z1 }]: places with no ground plane (an underground station's footprint; its floors are boxes)
  function inGroundHole(H, x, z) {
    for (const h of H) if (x > h.x0 && x < h.x1 && z > h.z0 && z < h.z1) return true;
    return false;
  }
  // which way up, in four bands every trick rule shares (owner, 2026-12-02: seven different cut-offs had grown across the rules); up.y is
  // the quad's up axis against the sky: 1 upright, 0 on its side, -1 flat on its back. The orbit / trippy pose and the physics keep their own
  const UP_UPRIGHT = 0.5, // upright: within ~60 deg of level (passes under at a loop's end, levelling out, a Maverick's top)
    UP_NEVER = -0.15, // never inverted: Cradle, Whiplash, Cinnamon Roll, a Jump Rope's top stay above this
    UP_INV = -0.3, // upside down: went past ~107 deg (a flip or roll's middle, a Side Loop's top, a token flown inverted)
    UP_BACK = -0.7; // on its back: within ~45 deg of flat upside-down (INVERTED points, Inverted Yaw Tracking, Uh-uh)
  // 3D mode's mirrored frame (StreamDetector.mirror3d): held calm (under M3_RATE deg/s) on its back / upright this long switches it
  const M3_HOLD = 1.0,
    M3_RATE = 60,
    M3_Q = qaxis(v3(0, 0, 1), Math.PI);
  const BROWNOUT = 2.9; // V a cell, under load (see Drone.step)
  function ocv1(soc, hv) {
    const tbl = [3.3, 3.5, 3.62, 3.68, 3.72, 3.76, 3.8, 3.85, 3.92, 4.02, 4.2];
    const x = clamp(soc, 0, 1) * 10,
      i = Math.min(9, Math.floor(x)),
      f = x - i;
    let v = tbl[i] + (tbl[i + 1] - tbl[i]) * f;
    if (hv) v += 0.15 * Math.pow(clamp(soc, 0, 1), 1.5);
    return v;
  }

  // steady-state motor solve at voltage V (full duty) → rpm, thrust, current
  function motorSteady(p, V) {
    let w = p.kvRad * V * 0.7;
    for (let k = 0; k < 60; k++) {
      const I = (V - w / p.kvRad) / p.rm;
      const Q = p.cq * RHO * Math.pow(w / (2 * Math.PI), 2) * Math.pow(p.D, 5);
      const tau = p.kt * (I - p.i0);
      w += (tau - Q) * 4e5 * (w > 1 ? 1 : 1);
      w = Math.max(0, w);
    }
    const n = w / (2 * Math.PI);
    const T = p.ct * RHO * n * n * Math.pow(p.D, 4);
    const I = (V - w / p.kvRad) / p.rm;
    return { rpm: (w * 60) / (2 * Math.PI), thrust: T, current: I };
  }
  function staticStats(p) {
    const V = ocv(1, p.bat.hv, p.bat.cells) - 0.4 * p.bat.cells; // rough loaded voltage at full throttle
    const s = motorSteady(p, V);
    const thrustG = ((4 * s.thrust) / G) * 1000,
      auwG = p.mass * 1000;
    // hover duty: bisection on duty
    let lo = 0,
      hi = 1;
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      const t = motorSteady(p, (ocv(0.8, p.bat.hv, p.bat.cells) - 0.15 * p.bat.cells) * mid).thrust * 4;
      if (t > p.mass * G) hi = mid;
      else lo = mid;
    }
    return {
      auw: auwG,
      thrust: thrustG,
      twr: thrustG / auwG,
      rpmMax: s.rpm,
      ampsMax: s.current * 4,
      hoverThrottle: hi,
      I: p.I,
      staticPerMotorG: (s.thrust / G) * 1000
    };
  }

  // ================================================================= RATES (Betaflight math)
  function applyRate(stick, r, type) {
    const a = Math.abs(stick),
      sgn = Math.sign(stick);
    if (type === 'BETAFLIGHT') {
      let rc = r.rcRate;
      if (rc > 2) rc += (rc - 2) * 14.54;
      let x = a;
      if (r.rcExpo) x = x * x * x * r.rcExpo + x * (1 - r.rcExpo);
      let rate = 200 * rc * x;
      if (r.superRate) rate *= 1 / clamp(1 - x * r.superRate, 0.01, 1);
      return sgn * Math.min(rate, 1998);
    }
    if (type === 'KISS') {
      // Betaflight's applyKissRates: RC Rate (rcRate), Rate (superRate), RC Curve (rcExpo); the same three numbers Betaflight keeps
      // for its own rates, read another way: the curve is a cube on the stick, the Rate factor uses the raw stick, no boost over 2
      const c = r.rcExpo || 0,
        x = a * a * a * c + a * (1 - c),
        use = 1 / clamp(1 - a * (r.superRate || 0), 0.01, 1);
      return sgn * Math.min(200 * r.rcRate * x * use, 1998);
    }
    // ACTUAL
    const expof = a * (Math.pow(a, 5) * r.expo + a * (1 - r.expo));
    const rate = a * r.center + Math.max(0, r.max - r.center) * expof;
    return sgn * Math.min(rate, 1998);
  }
  function throttleCurve(t, mid, expo) {
    const tmp = t - mid,
      y = tmp > 0 ? tmp / (1 - mid) : tmp / mid;
    return clamp(mid + tmp * (1 - expo + expo * y * y), 0, 1);
  }

  // ================================================================= FLIGHT CONTROLLER
  const PTERM = 0.032029,
    ITERM = 0.244381,
    DTERM = 0.000529,
    FFS = 0.013754;
  class FlightController {
    constructor(params, tune) {
      this.setup(params, tune);
    }
    setup(params, tune) {
      this.tune = tune;
      this.p = params;
      // mixer from geometry: roll right(+), pitch back/nose-up(+), yaw right(+)
      this.mix = params.motors.map(m => ({ roll: m.pos.x < 0 ? 1 : -1, pitch: m.pos.z < 0 ? 1 : -1, yaw: m.spin }));
      this.reset();
    }
    reset() {
      this.i = [0, 0, 0];
      this.gf = [0, 0, 0];
      this.dPrev = [0, 0, 0];
      this.dF = [0, 0, 0];
      this.gS = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ];
      this.g2S = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ];
      this.dS = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ];
      this.d2S = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ]; // Betaflight-style filter stages
      this.thrLp5 = 0;
      this.thrLp15 = 0; // anti-gravity and throttle boost watch the throttle's changes
      this.spPrev = [0, 0, 0];
      this.spF = [0, 0, 0];
      this.spLp = [0, 0, 0];
      this.ffF = [0, 0, 0];
      this.out = [0, 0, 0, 0];
      this.sp = [0, 0, 0];
      this.pidSum = [0, 0, 0];
      this.link = null;
      this.sp3 = [
        [0, 0, 0],
        [0, 0, 0],
        [0, 0, 0]
      ]; // radio link model and Betaflight-style smoothing state
      this.dir3d = 1;
      this.wait3d = true; // 3D mode: no reverse until the throttle stick has been to the middle
    }
    // rc: {thr 0..1, roll,pitch,yaw -1..1}; gyro: pilot-axis rates deg/s
    // Flight modes (tune.flightMode): 'acro' (rate, the default), 'angle' (self-levelling: the sticks ask for a lean of up
    // to angleLimit degrees and letting go levels the quad; yaw stays rate) and '3d' (rate, with reversible motors: the
    // throttle stick's middle is zero thrust, above it pushes up through the props as normal and below it spins them
    // backward to push the other way, so the quad can hover and fly upside-down. Betaflight's 3D feature: a small
    // deadband round the middle keeps the motors idling in the direction last used).
    update(rc, gyro, dt, armed, att) {
      const t = this.tune,
        axes = ['roll', 'pitch', 'yaw'],
        fm = this.modeOverride || t.flightMode || 'acro'; // modeOverride: the game's keyboard assist flies in angle mode without changing the pilot's tune
      this.reversible = fm === '3d';
      // Advanced (off by default): the radio link. A real link sends the sticks in packets (rcLinkHz a second) and they
      // arrive a little late (rcDelayMs: radio + receiver + the flight controller's own delay); between packets the
      // flight controller only has the last one. With both at 0 the sticks reach the controller instantly, every step.
      const LHz = +t.rcLinkHz || 0,
        LD = (+t.rcDelayMs || 0) / 1000;
      if (LHz > 0 || LD > 0) {
        const L = this.link || (this.link = { t: 0, acc: 1e9, q: [], out: [rc.thr, rc.roll, rc.pitch, rc.yaw] });
        L.t += dt;
        L.acc += dt;
        if (LHz <= 0 || L.acc >= 1 / LHz) {
          L.acc = LHz > 0 ? (L.acc >= 2 / LHz ? 0 : L.acc - 1 / LHz) : 0;
          L.q.push([L.t, rc.thr, rc.roll, rc.pitch, rc.yaw]);
          if (L.q.length > 400) L.q.shift();
        } // a packet leaves the radio
        while (L.q.length && L.q[0][0] <= L.t - LD) {
          const k = L.q.shift();
          L.out = [k[1], k[2], k[3], k[4]];
        } // …and arrives
        rc = { thr: L.out[0], roll: L.out[1], pitch: L.out[2], yaw: L.out[3] };
      } else if (this.link) this.link = null;
      const stick = [rc.roll, rc.pitch, rc.yaw];
      // Stick smoothing: 'sim' (the default: one gentle 40 Hz filter), 'off' (the packets' steps go straight in), or 'auto':
      // Betaflight's own rule, a third-order filter whose cutoff follows the link rate (cutoff = rate x 1.5 / (1 + factor/10),
      // factor 30 as stock: 56 Hz on a 150 Hz link, 19 Hz on a 50 Hz one), which is what makes a real quad feel rounder.
      const smooth = t.rcSmooth || 'sim',
        autoCut = smooth === 'auto' ? Math.max(5, ((LHz > 0 ? LHz : 150) * 1.5) / (1 + (t.rcSmoothFactor ?? 30) / 10)) : 0;
      const lpa = fc => 1 - Math.exp(-2 * Math.PI * fc * dt);
      // Betaflight-style filters and PID extras (Garage → Advanced physics → Betaflight; all absent = the sim as it always was:
      // one 180 Hz PT1 on the gyro, one 90 Hz PT1 on the D-term, no TPA, anti-gravity, thrust linear, boost or output limit).
      // Filter types as Betaflight's: PT1, PT2, PT3 (cutoffs corrected so the -3 dB point stays put), BIQUAD (drawn as a PT2).
      // A cutoff of 0 is off. A dynamic lowpass (…MaxHz above …Hz) opens with the throttle like Betaflight's dyn_lpf curve.
      const lpf = (S, x, hz, type) => {
        if (!(hz > 0)) return x;
        const n = type === 'PT3' ? 3 : type === 'PT2' || type === 'BIQUAD' ? 2 : 1,
          a = lpa(hz * (n === 3 ? 1.961 : n === 2 ? 1.553 : 1));
        S[0] += (x - S[0]) * a;
        if (n > 1) S[1] += (S[0] - S[1]) * a;
        if (n > 2) S[2] += (S[1] - S[2]) * a;
        return S[n - 1];
      };
      const thrIn = clamp(rc.thr, 0, 1),
        dyn = (lo, hi, ex) => {
          if (!(hi > lo) || !(lo > 0)) return lo;
          const e = (ex ?? 5) / 10,
            c = thrIn * (1 - thrIn) * e + thrIn;
          return lo + (hi - lo) * c;
        };
      const gHz = dyn(t.gyroLpfHz ?? 180, t.gyroLpfMaxHz, t.gyroLpfExpo),
        dHz = dyn(t.dtermLpfHz ?? 90, t.dtermLpfMaxHz, t.dtermLpfExpo);
      // TPA: above the breakpoint the D (or P and D) gains fade, reaching tpaRate % less at full throttle
      const tpaR = (+t.tpaRate || 0) / 100,
        tpaB = t.tpaBreakpoint ?? 0.35,
        tpa = tpaR > 0 && thrIn > tpaB ? 1 - tpaR * Math.min(1, (thrIn - tpaB) / Math.max(0.01, 1 - tpaB)) : 1;
      // anti-gravity: quick throttle changes speed up the I-term so the nose does not dip on a punch or a chop
      this.thrLp5 += (thrIn - this.thrLp5) * lpa(5);
      const agG = +t.antiGravity || 0,
        iMul = agG > 0 ? 1 + (agG / 10) * Math.min(1, Math.abs(thrIn - this.thrLp5) * 10) : 1;
      // Betaflight's simplified tuning sliders, here on top of the PIDs in the table (1 = as typed)
      const sM = t.simMaster ?? 1,
        sP = sM * (t.simPI ?? 1),
        sD = sM * (t.simD ?? 1),
        sF = sM * (t.simFF ?? 1);
      for (let k = 0; k < 3; k++) {
        const name = axes[k];
        // pitch stick forward = nose down => setpoint pitch-back negative
        let sp = applyRate(stick[k], t.rates[name], t.ratesType);
        if (k === 1) sp = -sp;
        if (fm === 'angle' && att && k < 2) {
          const lim = t.angleLimit ?? 55,
            want = (k === 1 ? -stick[k] : stick[k]) * lim;
          sp = clamp((want - att[k]) * (t.angleStrength ?? 6), -600, 600);
        }
        if (smooth === 'auto') {
          const a = lpa(autoCut * 1.961),
            S3 = this.sp3[k];
          S3[0] += (sp - S3[0]) * a;
          S3[1] += (S3[0] - S3[1]) * a;
          S3[2] += (S3[1] - S3[2]) * a;
          this.spF[k] = S3[2];
        } // PT3
        else if (smooth === 'off') this.spF[k] = sp;
        else this.spF[k] += (sp - this.spF[k]) * lpa(40); // RC smoothing
        this.sp[k] = this.spF[k];
        this.gf[k] = lpf(this.gS[k], gyro[k], gHz, t.gyroLpfType); // gyro LPF1 (180 Hz PT1 unless set)
        if (t.gyroLpf2Hz > 0) this.gf[k] = lpf(this.g2S[k], this.gf[k], t.gyroLpf2Hz, t.gyroLpf2Type);
        const pid = t.pid[name];
        const err = this.sp[k] - this.gf[k];
        const P = pid.p * sP * PTERM * err * (t.tpaMode === 'PD' ? tpa : 1);
        // iterm relax (setpoint based)
        this.spLp[k] += (this.sp[k] - this.spLp[k]) * lpa(15);
        let iErr = err;
        if (t.itermRelax && k < 2) {
          const hp = Math.abs(this.sp[k] - this.spLp[k]);
          iErr *= Math.max(0, 1 - hp / 40);
        }
        if (armed) this.i[k] = clamp(this.i[k] + pid.i * sP * ITERM * iErr * iMul * dt, -400, 400);
        else this.i[k] = 0;
        const dg = (this.gf[k] - this.dPrev[k]) / dt;
        this.dPrev[k] = this.gf[k];
        this.dF[k] = lpf(this.dS[k], dg, dHz, t.dtermLpfType); // D-term LPF1 (90 Hz PT1 unless set)
        if (t.dtermLpf2Hz > 0) this.dF[k] = lpf(this.d2S[k], this.dF[k], t.dtermLpf2Hz, t.dtermLpf2Type);
        const D = -pid.d * sD * DTERM * this.dF[k] * tpa;
        const dsp = (this.sp[k] - this.spPrev[k]) / dt;
        this.spPrev[k] = this.sp[k];
        this.ffF[k] += (dsp - this.ffF[k]) * lpa(30);
        const F = ((pid.f * sF) / 100) * FFS * this.ffF[k];
        const lim = k === 2 ? 400 : 500;
        this.pidSum[k] = clamp(P + this.i[k] + D + F, -lim, lim);
      }
      let thr = throttleCurve(clamp(rc.thr, 0, 1), t.thrMid, t.thrExpo);
      this.thrLp15 += (thr - this.thrLp15) * lpa(15);
      if (t.throttleBoost > 0) thr = clamp(thr + (t.throttleBoost / 10) * (thr - this.thrLp15), 0, 1); // throttle boost: a kick on quick throttle moves
      const tl = (+t.thrustLinear || 0) / 100,
        tlB = tl > 0 ? (1 - tl) / (2 * tl) : 0;
      if (tl > 0) thr = thr * (thr * tl + 1 - tl); // thrust linear: Betaflight lowers the throttle to match, so hover stays where it was
      if (!armed) {
        this.out = [0, 0, 0, 0];
        this.dir3d = 1;
        this.wait3d = fm === '3d';
        return this.out;
      }
      let dir = 1;
      if (fm === '3d') {
        const x = clamp(rc.thr, 0, 1) * 2 - 1,
          db = t.deadband3d ?? 0.05;
        // switched to 3D in the air with the stick low (or just armed): nothing reverses until the stick has been to the middle once
        if (this.was3d === false) this.wait3d = true;
        if (this.wait3d && Math.abs(x) <= db * 2) this.wait3d = false;
        if (this.wait3d) {
          dir = 1;
          thr = 0;
        } else {
          if (x > db) this.dir3d = 1;
          else if (x < -db) this.dir3d = -1;
          dir = this.dir3d || 1;
          thr = clamp((Math.abs(x) - db) / (1 - db), 0, 1);
        }
      }
      this.was3d = fm === '3d';
      const u = this.pidSum.map(s => s / 1000);
      // with the props turning backward every motor's push (and its drag torque) is reversed, so the corrections swap sign too
      const raw = this.mix.map(m => (m.roll * u[0] + m.pitch * u[1] - m.yaw * u[2] * -1) * dir);
      let mn = Math.min(...raw),
        mx = Math.max(...raw),
        range = mx - mn;
      let mixS = 1;
      if (range > 1) mixS = 1 / range;
      if (t.airmode) {
        const mnS = mn * mixS,
          mxS = mx * mixS;
        thr = clamp(thr, -mnS, 1 - mxS);
      } else {
        mixS *= Math.min(1, thr * 4 + 0.05);
      }
      for (let i = 0; i < 4; i++) {
        let m = clamp(thr + raw[i] * mixS, 0, 1);
        if (tl > 0 && m > 0) m = Math.sqrt(m / tl + tlB * tlB) - tlB; // thrust linear: more authority low in the throttle
        if (t.motorOutputLimit > 0 && t.motorOutputLimit < 100) m *= t.motorOutputLimit / 100;
        this.out[i] = (t.idle + (1 - t.idle) * m) * dir;
      }
      return this.out;
    }
  }

  // ================================================================= COLLISION WORLD
  // primitives: box {c, h(half), rot(yaw rad, optional tilt rx)}, capsule {a,b,r}, ground
  function makeBox(c, h, ry = 0, rx = 0, rz = 0) {
    // rotation matrix from euler (Y * X * Z)
    const cy = Math.cos(ry),
      sy = Math.sin(ry),
      cx = Math.cos(rx),
      sx = Math.sin(rx),
      cz = Math.cos(rz),
      sz = Math.sin(rz);
    // R = Ry * Rx * Rz
    const m = [
      cy * cz + sy * sx * sz,
      -cy * sz + sy * sx * cz,
      sy * cx,
      cx * sz,
      cx * cz,
      -sx,
      -sy * cz + cy * sx * sz,
      sy * sz + cy * sx * cz,
      cy * cx
    ];
    const ext = Math.abs(m[0]) * h.x + Math.abs(m[1]) * h.y + Math.abs(m[2]) * h.z,
      eyy = Math.abs(m[3]) * h.x + Math.abs(m[4]) * h.y + Math.abs(m[5]) * h.z,
      ezz = Math.abs(m[6]) * h.x + Math.abs(m[7]) * h.y + Math.abs(m[8]) * h.z;
    return {
      type: 'box',
      c,
      h,
      m,
      euler: [rx, ry, rz],
      aabb: { min: v3(c.x - ext, c.y - eyy, c.z - ezz), max: v3(c.x + ext, c.y + eyy, c.z + ezz) }
    };
  }
  function makeCapsule(a, b, r) {
    return {
      type: 'capsule',
      a,
      b,
      r,
      aabb: {
        min: v3(Math.min(a.x, b.x) - r, Math.min(a.y, b.y) - r, Math.min(a.z, b.z) - r),
        max: v3(Math.max(a.x, b.x) + r, Math.max(a.y, b.y) + r, Math.max(a.z, b.z) + r)
      }
    };
  }
  function makeSphere(c, r) {
    return { type: 'sphere', c, r, aabb: { min: v3(c.x - r, c.y - r, c.z - r), max: v3(c.x + r, c.y + r, c.z + r) } };
  }

  function sphereVs(prim, p, r) {
    // returns {n, d, pt} or null
    if (prim.type === 'box') {
      const m = prim.m,
        d = sub(p, prim.c);
      // local = R^T d
      const lx = m[0] * d.x + m[3] * d.y + m[6] * d.z,
        ly = m[1] * d.x + m[4] * d.y + m[7] * d.z,
        lz = m[2] * d.x + m[5] * d.y + m[8] * d.z;
      const h = prim.h;
      const cx = clamp(lx, -h.x, h.x),
        cy = clamp(ly, -h.y, h.y),
        cz = clamp(lz, -h.z, h.z);
      let nx = lx - cx,
        ny = ly - cy,
        nz = lz - cz,
        dist = Math.hypot(nx, ny, nz),
        pen;
      if (dist > 1e-9) {
        if (dist >= r) return null;
        nx /= dist;
        ny /= dist;
        nz /= dist;
        pen = r - dist;
      } else {
        // center inside: push out along min axis
        const dx = h.x - Math.abs(lx),
          dy = h.y - Math.abs(ly),
          dz = h.z - Math.abs(lz);
        if (dx < dy && dx < dz) {
          nx = Math.sign(lx) || 1;
          ny = 0;
          nz = 0;
          pen = dx + r;
        } else if (dy < dz) {
          nx = 0;
          ny = Math.sign(ly) || 1;
          nz = 0;
          pen = dy + r;
        } else {
          nx = 0;
          ny = 0;
          nz = Math.sign(lz) || 1;
          pen = dz + r;
        }
      }
      const n = v3(m[0] * nx + m[1] * ny + m[2] * nz, m[3] * nx + m[4] * ny + m[5] * nz, m[6] * nx + m[7] * ny + m[8] * nz);
      return { n, d: pen, pt: sub(p, mul(n, r)) };
    }
    if (prim.type === 'capsule') {
      const ab = sub(prim.b, prim.a),
        t = clamp(dot(sub(p, prim.a), ab) / (dot(ab, ab) || 1), 0, 1);
      const q = add(prim.a, mul(ab, t)),
        dv = sub(p, q),
        dist = len(dv),
        rr = r + prim.r;
      if (dist >= rr) return null;
      const n = dist > 1e-9 ? mul(dv, 1 / dist) : v3(0, 1, 0);
      return { n, d: rr - dist, pt: add(q, mul(n, prim.r)) };
    }
    if (prim.type === 'sphere') {
      const dv = sub(p, prim.c),
        dist = len(dv),
        rr = r + prim.r;
      if (dist >= rr) return null;
      const n = dist > 1e-9 ? mul(dv, 1 / dist) : v3(0, 1, 0);
      return { n, d: rr - dist, pt: add(prim.c, mul(n, prim.r)) };
    }
    return null;
  }

  // ================================================================= MAP: the playground
  // Each object: { id, name, kind, tags, prims:[...], visual:[...], obstacle?, gap?, wallNormal? }
  // visual entries are consumed by the renderer: {shape:'box'|'cyl'|'sphere'|..., mat, ...}
  function buildPlayground() {
    const objs = [];
    let nid = 0;
    const O = (name, kind, extra = {}) => {
      const o = { id: nid++, name, kind, prims: [], vis: [], ...extra };
      objs.push(o);
      return o;
    };
    const box = (o, c, h, mat, ry = 0, rx = 0, rz = 0, opts = {}) => {
      const b = makeBox(c, h, ry, rx, rz);
      if (!opts.noCollide) o.prims.push(b);
      o.vis.push({ shape: 'box', c, h, mat, euler: [rx, ry, rz], ...opts });
      return b;
    };
    const pipe = (o, a, b, r, mat, opts = {}) => {
      o.prims.push(makeCapsule(a, b, r));
      o.vis.push({ shape: 'pipe', a, b, r, mat, ...opts });
    };
    const ball = (o, c, r, mat, opts = {}) => {
      if (!opts.noCollide) o.prims.push(makeSphere(c, r));
      o.vis.push({ shape: 'sphere', c, r, mat, ...opts });
    };

    // ---- Building (north) — 14m tall brick, flat roof with parapet (perch spot)
    const bld = O('Brick Building', 'building', { wallNormal: v3(0, 0, 1), tall: 14 });
    box(bld, v3(0, 7, -27), v3(16, 7, 5), 'brick', 0, 0, 0, { graffiti: 'south' });
    box(bld, v3(0, 14.4, -22.15), v3(16, 0.4, 0.15), 'concrete');
    box(bld, v3(0, 14.4, -31.85), v3(16, 0.4, 0.15), 'concrete');
    box(bld, v3(-15.85, 14.4, -27), v3(0.15, 0.4, 5), 'concrete');
    box(bld, v3(15.85, 14.4, -27), v3(0.15, 0.4, 5), 'concrete');
    box(bld, v3(-6, 15.2, -27), v3(1.2, 1.2, 1.2), 'metal', 0, 0, 0, { label: 'hvac' }); // rooftop unit
    pipe(bld, v3(9, 0, -21.9), v3(9, 14.2, -21.9), 0.05, 'rust'); // drain pipe
    bld.perchHeight = 14;

    // ---- Concrete graffiti wall (west) with a slot gap
    const wall = O('Graffiti Wall', 'wall', { wallNormal: v3(1, 0, 0) });
    const wx = -19,
      gz = 4,
      gw = 0.11,
      gy0 = 0.85,
      gy1 = 1.35;
    box(wall, v3(wx, 1.6, (-20 + (gz - gw)) / 2), v3(0.2, 1.6, (gz - gw + 20) / 2), 'concrete', 0, 0, 0, { graffiti: 'east' });
    box(wall, v3(wx, 1.6, (gz + gw + 20) / 2), v3(0.2, 1.6, (20 - (gz + gw)) / 2), 'concrete', 0, 0, 0, { graffiti: 'east' });
    box(wall, v3(wx, gy0 / 2, gz), v3(0.2, gy0 / 2, gw), 'concrete');
    box(wall, v3(wx, (gy1 + 3.2) / 2, gz), v3(0.2, (3.2 - gy1) / 2, gw), 'concrete');
    const slot = O('Wall Slot', 'gap', {
      gap: { c: v3(wx, (gy0 + gy1) / 2, gz), n: v3(1, 0, 0), hu: gw, hv: (gy1 - gy0) / 2, u: v3(0, 0, 1) }
    });

    // ---- Chain-link fence (east & south) — thin colliders
    const fence = O('Fence', 'fence');
    for (const [a, b] of [
      [v3(18, 0, -20), v3(18, 0, 20)],
      [v3(-19, 0, 20), v3(18, 0, 20)]
    ]) {
      const dx = b.x - a.x,
        dz = b.z - a.z,
        L = Math.hypot(dx, dz),
        ry = Math.atan2(dx, dz);
      box(fence, v3((a.x + b.x) / 2, 1.25, (a.z + b.z) / 2), v3(0.02, 1.25, L / 2), 'chainlink', ry, 0, 0, { alpha: true });
      const n = Math.round(L / 2.5);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        pipe(fence, v3(a.x + dx * t, 0, a.z + dz * t), v3(a.x + dx * t, 2.55, a.z + dz * t), 0.03, 'galv');
      }
      pipe(fence, v3(a.x, 2.5, a.z), v3(b.x, 2.5, b.z), 0.02, 'galv');
    }

    // ---- Swing set (over/under obstacle)
    const sw = O('Swing Set', 'overunder', { obstacle: { a: v3(-3, 0, -6), b: v3(3, 0, -6), under: 2.32, over: 2.46 } });
    const topY = 2.4;
    pipe(sw, v3(-3.1, topY, -6), v3(3.1, topY, -6), 0.035, 'paintRed');
    for (const x of [-3, 3]) {
      pipe(sw, v3(x, 0, -7.1), v3(x, topY, -6), 0.035, 'paintRed');
      pipe(sw, v3(x, 0, -4.9), v3(x, topY, -6), 0.035, 'paintRed');
    }
    for (const x of [-1.8, 0, 1.8]) {
      for (const dx of [-0.22, 0.22]) pipe(sw, v3(x + dx, topY, -6), v3(x + dx, 0.5, -6), 0.006, 'chain');
      box(sw, v3(x, 0.48, -6), v3(0.24, 0.02, 0.09), 'rubberBlack');
    }

    // ---- Slide tower (over/under: under deck, over roof)
    const sl = O('Slide Tower', 'overunder', { obstacle: { a: v3(-8.7, 0, 2), b: v3(-7.3, 0, 2), under: 1.42, over: 2.95 } });
    for (const [x, z] of [
      [-8.6, 1.4],
      [-7.4, 1.4],
      [-8.6, 2.6],
      [-7.4, 2.6]
    ])
      pipe(sl, v3(x, 0, z), v3(x, 2.6, z), 0.045, 'paintBlue');
    box(sl, v3(-8, 1.5, 2), v3(0.6, 0.04, 0.6), 'metalPlate');
    box(sl, v3(-8, 2.75, 2), v3(0.75, 0.15, 0.75), 'plasticYellow', 0, 0, 0, { roof: true });
    const sLen = 3.3,
      sAng = Math.atan2(1.5, 2.9);
    box(sl, v3(-7.4 + 1.45, 0.78, 2), v3(sLen / 2, 0.03, 0.27), 'metalSlide', Math.PI / 2, 0, 0, { tiltZ: -sAng });
    // override with proper tilt: slide goes down toward +x
    sl.prims.pop();
    sl.vis.pop();
    box(sl, v3(-7.4 + 1.45, 0.78, 2), v3(sLen / 2, 0.03, 0.27), 'metalSlide', 0, 0, -sAng, { graffiti: 'top' });
    box(sl, v3(-7.4 + 1.45, 0.92, 1.73), v3(sLen / 2, 0.12, 0.02), 'metalSlide', 0, 0, -sAng);
    box(sl, v3(-7.4 + 1.45, 0.92, 2.27), v3(sLen / 2, 0.12, 0.02), 'metalSlide', 0, 0, -sAng);
    for (let i = 1; i <= 5; i++) pipe(sl, v3(-8.65, i * 0.27, 1.75), v3(-8.65, i * 0.27, 2.25), 0.02, 'galv');

    // ---- Monkey bars (over/under along z)
    const mb = O('Monkey Bars', 'overunder', { obstacle: { a: v3(8, 0, 0.2), b: v3(8, 0, 3.8), under: 2.02, over: 2.18 } });
    for (const x of [7.6, 8.4]) {
      pipe(mb, v3(x, 2.1, 0), v3(x, 2.1, 4), 0.03, 'paintGreen');
      for (const z of [0, 4]) pipe(mb, v3(x, 0, z), v3(x, 2.1, z), 0.035, 'paintGreen');
    }
    for (let z = 0.35; z < 4; z += 0.38) pipe(mb, v3(7.6, 2.1, z), v3(8.4, 2.1, z), 0.016, 'galv');

    // ---- Jungle gym cube (over/under through bottom bay)
    const jg = O('Jungle Gym', 'overunder', { obstacle: { a: v3(7, 0, -8), b: v3(9.2, 0, -8), under: 1.02, over: 2.28 } });
    const J0 = v3(7, 0, -9.1),
      S = 2.2;
    const jp = (a, b) => pipe(jg, a, b, 0.025, 'paintOrange');
    for (const dx of [0, S]) for (const dz of [0, S]) jp(v3(J0.x + dx, 0, J0.z + dz), v3(J0.x + dx, S, J0.z + dz));
    for (const y of [1.1, S]) {
      jp(v3(J0.x, y, J0.z), v3(J0.x + S, y, J0.z));
      jp(v3(J0.x, y, J0.z + S), v3(J0.x + S, y, J0.z + S));
      jp(v3(J0.x, y, J0.z), v3(J0.x, y, J0.z + S));
      jp(v3(J0.x + S, y, J0.z), v3(J0.x + S, y, J0.z + S));
    }
    jp(v3(J0.x, S, J0.z + S / 2), v3(J0.x + S, S, J0.z + S / 2));

    // ---- Basketball hoop (pole + backboard + ring gap)
    // flagpole: tall, thin and in the open (7 m clear all round) for orbits, trippies and pole dancing
    const fp = O('Flagpole', 'pole');
    box(fp, v3(0, 0.12, -14.5), v3(0.35, 0.12, 0.35), 'concrete');
    pipe(fp, v3(0, 0.24, -14.5), v3(0, 9.0, -14.5), 0.055, 'galv');
    pipe(fp, v3(0, 9.0, -14.5), v3(0, 9.12, -14.5), 0.09, 'plasticYellow', { noCollide: true });
    box(fp, v3(0.62, 8.3, -14.5), v3(0.55, 0.36, 0.008), 'paintRed', 0, 0, 0, { noCollide: true, flag: true });
    const hp = O('Hoop Pole', 'pole');
    pipe(hp, v3(-11, 0, -14.2), v3(-11, 3.4, -14.2), 0.06, 'paintBlue');
    pipe(hp, v3(-11, 3.3, -14.2), v3(-11, 3.3, -13.4), 0.04, 'paintBlue');
    box(hp, v3(-11, 3.35, -13.35), v3(0.9, 0.53, 0.02), 'backboard', 0, 0, 0, {
      graffiti: 'south',
      art: [{ name: 'rwdc', x: 0.15, y: 0.8, h: 0.36, rot: -0.08 }]
    });
    const rim = O('Hoop', 'gap', { gap: { c: v3(-11, 3.05, -12.95), n: v3(0, 1, 0), hu: 0.21, hv: 0.21, u: v3(1, 0, 0), round: true } });
    for (let i = 0; i < 14; i++) {
      const a0 = (i / 14) * Math.PI * 2,
        a1 = ((i + 1) / 14) * Math.PI * 2;
      pipe(
        rim,
        v3(-11 + Math.cos(a0) * 0.23, 3.05, -12.95 + Math.sin(a0) * 0.23),
        v3(-11 + Math.cos(a1) * 0.23, 3.05, -12.95 + Math.sin(a1) * 0.23),
        0.009,
        'rimOrange'
      );
    }

    // ---- Lamp posts (poles)
    for (const [x, z] of [
      [-14, -16],
      [14, -16],
      [14, 14],
      [-14, 14]
    ]) {
      const lp = O('Lamp Post', 'pole', { light: v3(x, 5.6, z) });
      pipe(lp, v3(x, 0, z), v3(x, 5.6, z), 0.07, 'galv');
      box(lp, v3(x, 5.7, z), v3(0.25, 0.08, 0.15), 'lampHead');
    }

    // ---- Benches, picnic table, bins, dumpster, tires, cones, trees
    const bench = (x, z, ry) => {
      const b = O('Bench', 'overunder', {
        obstacle: {
          a: v3(x - Math.cos(ry) * 0.9, 0, z + Math.sin(ry) * 0.9),
          b: v3(x + Math.cos(ry) * 0.9, 0, z - Math.sin(ry) * 0.9),
          under: 0.38,
          over: 0.52
        }
      });
      box(b, v3(x, 0.45, z), v3(0.95, 0.03, 0.22), 'wood', ry);
      box(b, v3(x - Math.cos(ry) * 0.8, 0.22, z + Math.sin(ry) * 0.8), v3(0.04, 0.22, 0.2), 'concrete', ry);
      box(b, v3(x + Math.cos(ry) * 0.8, 0.22, z - Math.sin(ry) * 0.8), v3(0.04, 0.22, 0.2), 'concrete', ry);
    };
    bench(-3, 9, 0);
    bench(4, 10, 0.3);
    bench(12, -2, Math.PI / 2);
    const pt = O('Picnic Table', 'overunder', { obstacle: { a: v3(-3, 0, 14), b: v3(0, 0, 14), under: 0.66, over: 0.82 } });
    box(pt, v3(-1.5, 0.74, 14), v3(1.5, 0.04, 0.4), 'wood', 0, 0, 0, { graffiti: 'top' });
    for (const z of [13.35, 14.65]) box(pt, v3(-1.5, 0.44, z), v3(1.5, 0.03, 0.14), 'wood');
    for (const x of [-2.8, -0.2]) for (const z of [13.6, 14.4]) box(pt, v3(x, 0.37, z), v3(0.04, 0.37, 0.04), 'wood');
    for (const [x, z] of [
      [-5, -2],
      [5, 6],
      [-15, 10]
    ]) {
      const t = O('Trash Can', 'deco');
      pipe(t, v3(x, 0.3, z), v3(x, 0.62, z), 0.28, 'bin');
    }
    const dm = O('Dumpster', 'overunder', { wallNormal: v3(0, 0, 1) });
    box(dm, v3(10, 0.65, -20.6), v3(1.6, 0.65, 0.85), 'dumpster', 0, 0, 0, { graffiti: 'south' });
    for (const [x, z] of [
      [2.5, 3],
      [3.4, 3.2]
    ]) {
      const t = O('Tire', 'deco');
      pipe(t, v3(x - 0.25, 0.15, z), v3(x + 0.25, 0.15, z), 0.15, 'tire');
    }
    for (const [x, z] of [
      [-2, 0],
      [-1, 1.5],
      [0, 3],
      [1, 4.5]
    ]) {
      const c = O('Cone', 'deco');
      pipe(c, v3(x, 0.02, z), v3(x, 0.35, z), 0.08, 'cone', { cone: true });
    }
    for (const [x, z, s] of [
      [14, 8, 1],
      [-15, -6, 1.2],
      [13, -11, 0.9]
    ]) {
      const tr = O('Tree', 'pole');
      // the Tricktionary's favourite obstacle: loops, Mattys, Split-S and mavericks go under the canopy and over the top.
      // Round, so the over/under line is re-aimed across the approach direction (see trackCrossings).
      tr.round = { c: v3(x, 0, z), r: 2.0 * s, under: 2.6 * s, over: 5.8 * s };
      tr.obstacle = { a: v3(x - 2.0 * s, 0, z), b: v3(x + 2.0 * s, 0, z), under: 2.6 * s, over: 5.8 * s };
      pipe(tr, v3(x, 0, z), v3(x, 3.2 * s, z), 0.16 * s, 'bark');
      ball(tr, v3(x, 4.2 * s, z), 1.5 * s, 'leaves');
      ball(tr, v3(x + 0.9 * s, 3.7 * s, z + 0.3), 1.0 * s, 'leaves');
      ball(tr, v3(x - 0.7 * s, 3.8 * s, z - 0.6), 1.1 * s, 'leaves');
    }
    // ---- Covered walkway (pilot's photo): yellow posts on concrete footings, curved yellow beams, a corrugated roof that
    // overhangs both sides, over a concrete path. Fly down the tunnel, slalom the posts, or loop the roof edge (over/under).
    {
      const wk = O('Covered Walkway', 'overunder', { obstacle: { a: v3(-13, 0, 17.5), b: v3(-3, 0, 17.5), under: 2.45, over: 3.25 } });
      const ZC = 17.5,
        HW = 1.2,
        EAVE = 2.6,
        RISE = 0.45,
        W2 = 1.65,
        R = (W2 * W2 + RISE * RISE) / (2 * RISE),
        Y0 = EAVE + RISE - R,
        F0 = Math.asin(W2 / R);
      const arc = f => v3(0, Y0 + R * Math.cos(f), ZC + R * Math.sin(f));
      for (let i = 0; i < 5; i++) {
        const x = -13 + i * 2.5;
        for (const sg of [-1, 1]) {
          const z = ZC + sg * HW;
          box(wk, v3(x, 0.18, z), v3(0.17, 0.18, 0.17), 'concrete');
          pipe(wk, v3(x, 0.36, z), v3(x, arc(sg * Math.asin(HW / R)).y, z), 0.045, 'plasticYellow');
        }
        for (let k = 0; k < 6; k++) {
          const a = arc(-F0 + (2 * F0 * k) / 6),
            b = arc(-F0 + (2 * F0 * (k + 1)) / 6);
          pipe(wk, v3(x, a.y - 0.05, a.z), v3(x, b.y - 0.05, b.z), 0.04, 'plasticYellow');
        }
      }
      for (const f of [-F0 * 0.6, 0, F0 * 0.6]) {
        const a = arc(f);
        pipe(wk, v3(-13.3, a.y - 0.02, a.z), v3(-2.7, a.y - 0.02, a.z), 0.02, 'galv');
      }
      for (let k = 0; k < 6; k++) {
        const f = -F0 + (2 * F0 * (k + 0.5)) / 6,
          c = arc(f);
        box(wk, v3(-8, c.y + 0.02, c.z), v3(5.4, 0.012, R * Math.sin(F0 / 6) + 0.01), 'metalPlate', 0, f, 0, { roof: true });
      }
      const lf = O('Walkway Lamp', 'deco');
      ball(lf, v3(-8, EAVE + RISE - 0.3, ZC), 0.07, 'lampHead', { noCollide: true });
    }
    // ---- the pilot (you), standing by the spawn with goggles on — fly into the face for a Facepunch
    const pl = O('Pilot', 'pilot');
    const PX = 2.6,
      PZ = 14.2;
    // wide stance (as in the demos): fly between the legs (Immelmann, Power Swap demos) or over the head
    pipe(pl, v3(PX - 0.36, 0, PZ), v3(PX - 0.1, 0.88, PZ), 0.07, 'jeans');
    pipe(pl, v3(PX + 0.36, 0, PZ), v3(PX + 0.1, 0.88, PZ), 0.07, 'jeans');
    pl.obstacle = { a: v3(PX - 0.26, 0, PZ), b: v3(PX + 0.26, 0, PZ), under: 0.55, over: 1.95 };
    pipe(pl, v3(PX, 0.9, PZ), v3(PX, 1.42, PZ), 0.19, 'hoodie');
    pipe(pl, v3(PX - 0.24, 1.38, PZ), v3(PX - 0.14, 1.12, PZ - 0.28), 0.05, 'hoodie');
    pipe(pl, v3(PX + 0.24, 1.38, PZ), v3(PX + 0.14, 1.12, PZ - 0.28), 0.05, 'hoodie');
    box(pl, v3(PX, 1.13, PZ - 0.33), v3(0.13, 0.08, 0.05), 'radio');
    ball(pl, v3(PX, 1.66, PZ), 0.12, 'skin');
    box(pl, v3(PX, 1.69, PZ - 0.1), v3(0.11, 0.045, 0.05), 'goggles', 0, 0, 0, { noCollide: true });
    pipe(pl, v3(PX, 1.74, PZ + 0.02), v3(PX, 1.8, PZ + 0.02), 0.115, 'hoodie', { noCollide: true });
    // ground zones (visual only)
    const zones = [
      { shape: 'zone', mat: 'rubberMat', c: v3(0, 0.006, -1), h: v3(11, 0, 9) },
      { shape: 'zone', mat: 'sand', c: v3(8, 0.012, 2), h: v3(1.6, 0, 2.6) },
      { shape: 'zone', mat: 'court', c: v3(-11, 0.009, -11), h: v3(6, 0, 5) },
      { shape: 'zone', mat: 'concrete', c: v3(-8, 0.01, 17.5), h: v3(5.6, 0, 1.0) }
    ];
    const all = [];
    for (const o of objs)
      for (const p of o.prims) {
        p.owner = o.id;
        all.push(p);
      }
    return { objs, prims: all, zones, spawn: { pos: v3(0, 0.03, 12), yaw: 0 }, bounds: { x: [-19, 18], z: [-22, 20] } };
  }

  // ================================================================= THE SURVEYOR
  // Reads a map's collision shapes and works out for itself what can be flown over and under, so over/under tricks do not
  // depend on somebody remembering to tag every object, or on which way the pilot happens to approach it. Run once on a
  // map after it is built (maps.js does). Two jobs:
  //   1. Tagged objects that are really slabs (a platform, a table, a deck) become direction-free: the over/under line is
  //      aimed across whatever approach the pilot takes, as wide as the slab is that way. Bars and rails keep their line.
  //   2. Untagged shapes with air beneath them (a lintel, a shelf, a bench top, a raised pipe) get an over/under of their own.
  //   3. Untagged slabs too wide to loop whole but with air beneath (a roof, a big deck) get an over/under along each edge:
  //      up over the eave and back under it is a loop round that edge.
  // Not surveyed: the ground, anything sitting on something, walls and roofs too big to loop, ramps, the pilot, poles.
  function surveyObstacles(world, opts = {}) {
    if (world._surveyed) return world;
    world._surveyed = true;
    const minGap = opts.minGap ?? 0.35,
      maxThick = opts.maxThick ?? 1.6,
      maxSpan = opts.maxSpan ?? 5;
    const flatBox = p => p.type === 'box' && Math.abs(p.m[4]) > 0.94;
    // the highest surface under a point, below height y (0 = the ground)
    const supportUnder = (x, z, y, self) => {
      let top = 0;
      for (const q of world.prims) {
        if (q === self) continue;
        const a = q.aabb;
        if (x > a.min.x && x < a.max.x && z > a.min.z && z < a.max.z && a.max.y <= y + 0.02 && a.max.y > top) top = a.max.y;
      }
      return top;
    };
    let nid = world.objs.reduce((m, o) => Math.max(m, o.id + 1), 0);
    const made = [],
      report = { slabs: 0, found: 0, edges: 0 };
    for (const o of world.objs.slice()) {
      if (o.kind === 'pilot' || o.kind === 'gap' || o.kind === 'edge' || o.auto) continue;
      if (o.obstacle && !o.round) {
        // job 1
        const { under, over } = o.obstacle;
        let x0 = 1e9,
          x1 = -1e9,
          z0 = 1e9,
          z1 = -1e9,
          n = 0;
        for (const p of o.prims) {
          if (p.leaf) continue;
          const a = p.aabb;
          if (a.max.y < under - 0.3 || a.min.y > over + 0.3) continue;
          if (p.type === 'capsule' && Math.abs(p.b.y - p.a.y) > 0.8 * len(sub(p.b, p.a))) continue;
          x0 = Math.min(x0, a.min.x);
          x1 = Math.max(x1, a.max.x);
          z0 = Math.min(z0, a.min.z);
          z1 = Math.max(z1, a.max.z);
          n++;
        }
        if (n && Math.min(x1 - x0, z1 - z0) >= 0.6 && Math.max(x1 - x0, z1 - z0) <= 12) {
          o.round = {
            c: v3((x0 + x1) / 2, 0, (z0 + z1) / 2),
            r: Math.max(x1 - x0, z1 - z0) / 2,
            box: { hx: (x1 - x0) / 2, hz: (z1 - z0) / 2 },
            under,
            over
          };
          report.slabs++;
        }
        continue;
      }
      if (o.obstacle || o.round) continue;
      const autos = [],
        edges = []; // jobs 2 and 3
      for (const p of o.prims) {
        if (p.leaf) continue; // foliage (maps.js coneSolid / leafSolid) is never an over/under bar of its own
        const a = p.aabb,
          bot = a.min.y,
          top = a.max.y,
          cx = (a.min.x + a.max.x) / 2,
          cz = (a.min.z + a.max.z) / 2,
          sx = a.max.x - a.min.x,
          sz = a.max.z - a.min.z;
        if (p.type === 'box' ? !flatBox(p) : p.type === 'capsule' ? Math.abs(p.b.y - p.a.y) > 0.3 * len(sub(p.b, p.a)) : true) continue;
        if (top - bot > maxThick || Math.max(sx, sz) < 0.4) continue;
        // air beneath: at the middle or at any of four points part-way out (a pillar under the middle doesn't make it solid)
        let gap = 0;
        for (const [fx, fz] of [
          [0, 0],
          [0.3, 0.3],
          [-0.3, 0.3],
          [0.3, -0.3],
          [-0.3, -0.3]
        ])
          gap = Math.max(gap, bot - supportUnder(cx + fx * sx, cz + fz * sz, bot, p));
        if (gap < minGap) continue;
        if (Math.min(sx, sz) > maxSpan) {
          // job 3: too wide to loop whole, so its edges
          if (p.type !== 'box' || bot < 1.2) continue;
          const inx = Math.min(0.3, sx / 6),
            inz = Math.min(0.3, sz / 6);
          for (const [ax, az, bx, bz] of [
            [a.min.x, a.min.z + inz, a.max.x, a.min.z + inz],
            [a.min.x, a.max.z - inz, a.max.x, a.max.z - inz],
            [a.min.x + inx, a.min.z, a.min.x + inx, a.max.z],
            [a.max.x - inx, a.min.z, a.max.x - inx, a.max.z]
          ])
            edges.push({ name: o.name + ' edge', ob: { a: v3(ax, 0, az), b: v3(bx, 0, bz), under: bot, over: top } });
          continue;
        }
        const long = Math.max(sx, sz),
          short = Math.min(sx, sz),
          alongX = sx >= sz;
        const ob = {
          a: v3(alongX ? a.min.x : cx, 0, alongX ? cz : a.min.z),
          b: v3(alongX ? a.max.x : cx, 0, alongX ? cz : a.max.z),
          under: bot,
          over: top
        };
        autos.push({
          size: long * short,
          ob,
          round:
            short >= 0.6 && long <= 12 ? { c: v3(cx, 0, cz), r: long / 2, box: { hx: sx / 2, hz: sz / 2 }, under: bot, over: top } : null
        });
      }
      autos.sort((x, y) => y.size - x.size);
      for (const E of edges.slice(0, 16)) {
        made.push({ id: nid++, name: E.name, kind: 'overunder', prims: [], vis: [], obstacle: E.ob, auto: true, edge: true, parent: o.id });
        report.edges++;
      }
      for (const A of autos.slice(0, 6)) {
        const v = { id: nid++, name: o.name, kind: 'overunder', prims: [], vis: [], obstacle: A.ob, auto: true, parent: o.id };
        if (A.round) v.round = A.round;
        made.push(v);
        report.found++;
      }
    }
    world.objs.push(...made);
    if (opts.slopes !== false) report.slopes = surveySlopes(world, nid + made.length, supportUnder);
    if (opts.lowGaps !== false) report.lowGaps = surveyLowGaps(world, nid + made.length + (report.slopes || 0));
    report.overUnders = world.objs.filter(o => o.obstacle).length;
    report.gaps = world.objs.filter(o => o.gap).length;
    report.poles = world.objs.reduce(
      (n, o) =>
        n +
        (o.kind === 'fence' || o.kind === 'building' || o.kind === 'wall'
          ? 0
          : o.kind === 'pilot'
            ? 1
            : o.prims.filter(
                q =>
                  q.type === 'capsule' &&
                  !q.leaf &&
                  q.r <= (o.kind === 'tree' || o.kind === 'pole' ? 0.6 : 0.25) &&
                  q.r >= 0.012 &&
                  len(sub(q.b, q.a)) >= 1.2 &&
                  Math.abs(q.b.y - q.a.y) / len(sub(q.b, q.a)) >= 0.8
              ).length),
      0
    );
    report.walls = world.objs.filter(o => o.kind === 'wall' || o.kind === 'building').length;
    world.survey = report;
    return world;
  }

  // Job 5 (owner, 2026-12-02: "do 1-3"; Haunt's slides needed code of their own): sloped bars, beams, rails, planks and slides (a box
  // or capsule rising SLOPE_MIN..SLOPE_MAX along its length, at least SLOPE_LEN long, no thicker than 1.6 m, no wider than 5 m) get
  // over/unders along themselves in pieces of about SLOPE_STEP, each where its underside has SLOPE_AIR of air or more: under = the
  // piece's lowest underside, over = its highest top. Not trees (branches), foliage, trim, walls, buildings, fences or the map edge,
  // and not an object that already has an over/under of its own (hand-made helpers carry its name: Haunt's slides, coaster track)
  const SLOPE_MIN = 0.14, // sin of ~8 deg
    SLOPE_MAX = 0.77, // ~50 deg: steeper is a post or a ladder
    SLOPE_LEN = 1.5,
    SLOPE_STEP = 1.3,
    SLOPE_AIR = 0.6,
    SLOPE_MAXN = 12;
  function surveySlopes(world, nid, supportUnder) {
    const tagged = new Set(world.objs.filter(o => o.obstacle || o.round).map(o => o.name)),
      made = [];
    for (const o of world.objs.slice()) {
      if (o.auto || o.obstacle || o.round || tagged.has(o.name)) continue;
      if (/^(pilot|gap|edge|wall|building|fence|tree|overunder)$/.test(o.kind || '')) continue;
      let n = 0;
      for (const p of o.prims) {
        if (p.leaf || n >= SLOPE_MAXN) continue;
        let A, B, vh, wid; // the centre line end to end, the vertical half-thickness, the width across
        if (p.type === 'capsule') {
          A = p.a;
          B = p.b;
          vh = p.r;
          wid = 2 * p.r;
        } else if (p.type === 'box') {
          const m = p.m,
            ax = [v3(m[0], m[3], m[6]), v3(m[1], m[4], m[7]), v3(m[2], m[5], m[8])],
            h = [p.h.x, p.h.y, p.h.z];
          let k = 0;
          if (h[1] > h[k]) k = 1;
          if (h[2] > h[k]) k = 2;
          const o1 = (k + 1) % 3,
            o2 = (k + 2) % 3,
            nk = Math.abs(ax[o1].y) >= Math.abs(ax[o2].y) ? o1 : o2,
            wk = nk === o1 ? o2 : o1; // the long axis, the thickness axis (the one nearest vertical), the width
          if (Math.abs(ax[nk].y) < 0.5 || 2 * h[nk] > 1.6 || 2 * h[wk] > 5) continue;
          A = sub(p.c, mul(ax[k], h[k]));
          B = add(p.c, mul(ax[k], h[k]));
          vh = Math.abs(ax[nk].y) * h[nk] + Math.abs(ax[wk].y) * h[wk];
          wid = 2 * h[wk];
        } else continue;
        const D = sub(B, A),
          L = len(D),
          sl = L > 0 ? Math.abs(D.y) / L : 0,
          run = Math.hypot(D.x, D.z);
        if (L < SLOPE_LEN || sl < SLOPE_MIN || sl > SLOPE_MAX || run < 1) continue;
        const pts = Math.max(1, Math.round(run / SLOPE_STEP)),
          at = f => add(A, mul(D, f)),
          ux = D.x / run,
          uz = D.z / run;
        for (let i = 0; i < pts && n < SLOPE_MAXN; i++) {
          const P0 = at(i / pts),
            P1 = at((i + 1) / pts),
            M = at((i + 0.5) / pts),
            bot = Math.min(P0.y, P1.y) - vh,
            top = Math.max(P0.y, P1.y) + vh;
          // air under the piece's middle and either side of it across its width (a post under the middle doesn't fill it)
          let air = 0;
          for (const s of [0, 0.35, -0.35]) {
            const x = M.x - uz * s * wid,
              z = M.z + ux * s * wid;
            air = Math.max(air, bot - supportUnder(x, z, bot, p));
          }
          if (air < SLOPE_AIR) continue;
          made.push({
            id: nid++,
            name: o.name,
            kind: 'overunder',
            prims: [],
            vis: [],
            obstacle: { a: v3(P0.x, 0, P0.z), b: v3(P1.x, 0, P1.z), under: bot, over: top },
            auto: true,
            slope: true,
            parent: o.id
          });
          n++;
        }
      }
    }
    world.objs.push(...made);
    return made.length;
  }

  // Job 4 (owner, 2026-11-20: "under the bench / through the picnic table / under the moose don't count as gaps"): every low flat
  // slab (a box no higher than LOWGAP_MAX over what is under it) gets a gap of its own across each way it can be flown through:
  // the opening is the clear stretch under it that stays clear (5 cm, like tools/gapcheck.js) all the way through the slab's depth,
  // from the floor to its underside; at least LOWGAP_W wide and LOWGAP_H high. Not where a gap already is (same place, same way).
  const LOWGAP_MAX = 1.3,
    LOWGAP_W = 0.2,
    LOWGAP_H = 0.15,
    LOWGAP_CLEAR = 0.05;
  function primDist(P, p) {
    if (P.type === 'sphere') return len(sub(p, P.c)) - P.r;
    if (P.type === 'capsule') {
      const ab = sub(P.b, P.a),
        L = dot(ab, ab);
      let t = L ? dot(sub(p, P.a), ab) / L : 0;
      t = Math.max(0, Math.min(1, t));
      return len(sub(p, add(P.a, mul(ab, t)))) - P.r;
    }
    const m = P.m,
      d = sub(p, P.c),
      q = [
        Math.abs(m[0] * d.x + m[3] * d.y + m[6] * d.z) - P.h.x,
        Math.abs(m[1] * d.x + m[4] * d.y + m[7] * d.z) - P.h.y,
        Math.abs(m[2] * d.x + m[5] * d.y + m[8] * d.z) - P.h.z
      ];
    return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(q[0], q[1], q[2]), 0);
  }
  function surveyLowGaps(world, nid) {
    const have = world.objs.filter(o => o.gap),
      made = [];
    const supportUnder = (x, z, y, self) => {
      let top = 0;
      for (const q of world.prims) {
        if (q === self) continue;
        const a = q.aabb;
        if (x > a.min.x && x < a.max.x && z > a.min.z && z < a.max.z && a.max.y <= y + 0.02 && a.max.y > top) top = a.max.y;
      }
      return top;
    };
    for (const o of world.objs.slice()) {
      if (
        o.kind === 'pilot' ||
        o.kind === 'gap' ||
        o.kind === 'edge' ||
        o.kind === 'wall' ||
        o.kind === 'building' ||
        o.auto ||
        !o.prims ||
        !o.prims.length
      )
        continue;
      const mine = [];
      for (const p of o.prims) {
        if (p.leaf || p.type !== 'box' || Math.abs(p.m[4]) < 0.94) continue;
        const a = p.aabb,
          bot = a.min.y;
        if (a.max.y - bot > 1.6) continue;
        const ax = [v3(p.m[0], 0, p.m[6]), v3(p.m[2], 0, p.m[8])].map(norm),
          hh = [p.h.x, p.h.z];
        if (Math.min(...hh) < 0.15 || Math.max(...hh) > 3) continue;
        const floor = supportUnder(p.c.x, p.c.z, bot, p),
          H = bot - floor,
          fp =
            floor > 0 &&
            world.prims.find(
              q =>
                q !== p &&
                Math.abs(q.aabb.max.y - floor) < 1e-6 &&
                p.c.x > q.aabb.min.x &&
                p.c.x < q.aabb.max.x &&
                p.c.z > q.aabb.min.z &&
                p.c.z < q.aabb.max.z
            );
        if (fp && Math.min(fp.aabb.max.x - fp.aabb.min.x, fp.aabb.max.z - fp.aabb.min.z) < 0.4) continue;
        /* over a beam or a lamp, not a floor */ if (H < LOWGAP_H + 2 * LOWGAP_CLEAR || H > LOWGAP_MAX) continue;
        const R = Math.max(...hh) + 0.3,
          near = world.prims.filter(
            q =>
              q.aabb.max.x > p.c.x - R &&
              q.aabb.min.x < p.c.x + R &&
              q.aabb.max.z > p.c.z - R &&
              q.aabb.min.z < p.c.z + R &&
              q.aabb.min.y < bot + 0.1 &&
              q.aabb.max.y > floor - 0.1
          );
        const free = pt => {
          for (const q of near) if (primDist(q, pt) < LOWGAP_CLEAR) return false;
          return true;
        };
        for (const k of [0, 1]) {
          const n = ax[k],
            u = ax[1 - k],
            hn = hh[k],
            hu = hh[1 - k],
            ys = [],
            ns = [];
          for (let y = floor + LOWGAP_CLEAR + 0.01; y <= bot - LOWGAP_CLEAR - 0.01 + 1e-6; y += Math.max(0.04, (H - 0.12) / 6)) ys.push(y);
          for (let t = -hn; t <= hn + 1e-6; t += 0.05) ns.push(t); /* every 5 cm through its depth: a 6 cm leg is never stepped over */
          const col = w => {
            for (const y of ys) for (const t of ns) if (!free(v3(p.c.x + u.x * w + n.x * t, y, p.c.z + u.z * w + n.z * t))) return false;
            return true;
          };
          if (!col(0)) continue;
          let w0 = 0,
            w1 = 0;
          const st = 0.04;
          while (w1 + st <= hu && col(w1 + st)) w1 += st;
          while (w0 - st >= -hu && col(w0 - st)) w0 -= st;
          if (w1 - w0 < LOWGAP_W) continue;
          const wc = (w0 + w1) / 2,
            c = v3(p.c.x + u.x * wc, (floor + bot) / 2, p.c.z + u.z * wc);
          if (
            have
              .concat(
                made,
                mine.map(m => m.o)
              )
              .some(g => {
                const r = sub(g.gap.c, c);
                return (
                  Math.abs(dot(norm(g.gap.n), n)) > 0.7 &&
                  Math.abs(r.y) < 0.6 + H / 2 &&
                  Math.abs(dot(r, n)) < hn + 0.6 &&
                  Math.abs(dot(r, u)) < hu + 0.3
                );
              })
          )
            continue; // a gap already there: in or near this slab, the same way
          mine.push({
            size: (w1 - w0) * H,
            o: {
              id: 0,
              name: o.name,
              kind: 'gap',
              prims: [],
              vis: [],
              auto: true,
              low: true,
              parent: o.id,
              gap: { c, n, u, hu: (w1 - w0) / 2 - 0.02, hv: H / 2 - LOWGAP_CLEAR - 0.015 }
            }
          }); // a little inside the sampled clear air (tools/gapcheck.js tests the edges too)
        }
      }
      mine.sort((x, y) => y.size - x.size);
      const kept = []; // one gap per way through an object (a picnic table's top and its seats are one pass)
      for (const m of mine) {
        if (kept.length >= 2 || kept.some(k => Math.abs(dot(k.gap.n, m.o.gap.n)) > 0.7)) continue;
        kept.push(m.o);
        m.o.id = nid++;
        made.push(m.o);
      }
    }
    world.objs.push(...made);
    return made.length;
  }

  // ================================================================= DRONE PHYSICS
  const NEAR_M = 1.0,
    NEAR_M2 = 2 * NEAR_M; // collision broad phase: list everything within 2 m, trust the list for 1 m of travel
  // Thrust with the rotor's own inflow (tune.inflow; owner, 2026-11-27, after reading WebFPV's plant: ideas only, written from the
  // textbook). Blade element says thrust falls as the air arriving at the blade speeds up: T/T0 = 1 - (x + y - 1) / k, where x is the
  // axial speed and y the induced velocity, both over vi0 (the induced velocity at rest), and k is fixed by the prop's pitch speed
  // (thrust reaches zero at x = 1 + k: the old line's jmax). Momentum theory says what induced velocity that thrust needs:
  // T/T0 = y sqrt(xp^2 + (x + y)^2), xp the edgewise speed over vi0. Both together: climbing costs less thrust than the straight line
  // (the rotor needs less induced velocity), and edgewise flow gives translational lift. Hover (x = xp = 0) is y = 1, T = T0 exactly.
  // Edgewise speed is taken at 0.8 (the induced velocity is not even over a real disc in forward flight: the induced power factor).
  // Descending (x < 0) keeps the old line's gain (the ring state is handled after) times the edgewise gain at x = 0.
  const INFLOW_EDGE = 0.8;
  function inflowRatio(vAx, vIn, vPitch, vi0, ctFold) {
    if (!(vi0 > 0.05) || !(vPitch > 0)) return ctFold;
    const k = Math.max(0.2, vPitch / vi0 - 1),
      xp = (INFLOW_EDGE * vIn) / vi0,
      x = Math.max(0, vAx / vi0);
    // the axial root (xp = 0) in closed form, then three Newton steps down to the edgewise root (g rises and is convex in y)
    const b = x + 1 / k,
      c = (x - 1) / k - 1;
    let y = Math.max(0, (-b + Math.sqrt(Math.max(0, b * b - 4 * c))) / 2);
    if (xp > 1e-4)
      for (let it = 0; it < 3; it++) {
        const s = x + y,
          r = Math.sqrt(xp * xp + s * s),
          g = y * r - (1 - (s - 1) / k),
          dg = r + (y * s) / r + 1 / k;
        if (!(dg > 0)) break;
        y = Math.max(0, y - g / dg);
      }
    const ratio = Math.max(0, 1 - (x + y - 1) / k);
    return vAx >= 0 ? ratio : ctFold * ratio;
  }
  class Drone {
    constructor(params, tune, world) {
      this.world = world;
      this.rng = makeRng(1234);
      this.setParams(params, tune);
      this.reset(world.spawn);
    }
    setParams(params, tune) {
      // Physics feel (Garage → Advanced, FEEL_KEYS; every one 1 by default, and at 1 the physics is exactly as it was). They
      // scale what the physics sees, never the parts list or the Garage figures:
      //   weightFeel  mass and rotational inertia (lighter: quicker, floatier; heavier: more momentum, drops harder)
      //   dragFeel    air drag on the body and the props' sideways drag (more: slows down sooner, less coasting)
      //   washFeel    prop wash: the shake and thrust loss when descending into your own air (0 = none)
      //   motorFeel   how fast the motors spin up and down (more = quicker; less = laggier, like heavier props or a
      //               softer ESC)
      //   sagFeel     battery voltage sag under load (0 = a perfect battery)
      //   groundFeel  ground effect: the cushion close above the floor (0 = none)
      const f = k => (Number.isFinite(+tune[k]) ? clamp(+tune[k], FEEL_KEYS[k][0], FEEL_KEYS[k][1]) : 1),
        F = {};
      for (const k in FEEL_KEYS) F[k] = f(k);
      // tune.propCt / tune.propCq (absent = 1, the physics as it was): the props' thrust and torque coefficients. The game sets
      // them so a whoop hovers at the rpm a real one does (Blackbox, 2026-11-19: the sim's props were too efficient), keeping its
      // top-end thrust (PROP_FIT in game.js)
      const pct = Number.isFinite(+tune.propCt) ? clamp(+tune.propCt, 0.5, 3) : 1,
        pcq = Number.isFinite(+tune.propCq) ? clamp(+tune.propCq, 0.5, 4) : 1;
      // tune.inertiaFeel (absent = 1, the physics as it was): roll and pitch inertia only (sim x = pitch, z = roll), fitted from real
      // Blackbox logs (tools/inertiafit.js; owner, 2026-11-27)
      const pin = Number.isFinite(+tune.inertiaFeel) ? clamp(+tune.inertiaFeel, 0.2, 3) : 1;
      // tune.propFM (absent: cq as above): the props' torque from their thrust by a figure of merit (ideal power over shaft power at
      // rest: FM = ct^1.5 / (2 pi sqrt(pi / 2) cq) for a disc of the prop's diameter). The game's fitted whoop props sit at 0.35
      // (the 3D props 0.25-0.27); one number for every prop instead of a cq each, 3D props at 0.73 of it (owner, 2026-11-27, after reading WebFPV)
      const pfm = Number.isFinite(+tune.propFM) ? clamp(+tune.propFM, 0.15, 0.8) * (params.revEff > 0.8 ? 0.73 : 1) : 0,
        cqFM = pfm ? Math.pow(params.ct * pct, 1.5) / (2 * Math.PI * Math.sqrt(Math.PI / 2) * pfm) : 0; // 3D props lose about a quarter (symmetrical blades)
      this.feel = F;
      const all1 = Object.values(F).every(v => v === 1) && pct === 1 && pcq === 1 && pin === 1 && !pfm;
      this.p = all1
        ? params
        : {
            ...params,
            ct: params.ct * pct,
            cq: pfm ? cqFM : params.cq * pcq,
            mass: params.mass * F.weightFeel,
            I: v3(params.I.x * F.weightFeel * pin, params.I.y * F.weightFeel, params.I.z * F.weightFeel * pin),
            cdA: v3(params.cdA.x * F.dragFeel, params.cdA.y * F.dragFeel, params.cdA.z * F.dragFeel),
            rotorDrag: params.rotorDrag * F.dragFeel,
            rotorJ: params.rotorJ / F.motorFeel,
            bat: { ...params.bat, r: params.bat.r * F.sagFeel }
          };
      this.tune = tune;
      if (!this.fc) this.fc = new FlightController(params, tune);
      else this.fc.setup(params, tune);
    }
    reset(sp, keepBattery = false) {
      this.pos = v3(sp.pos.x, sp.pos.y + 0.02, sp.pos.z);
      this.vel = v3();
      this.q = qaxis(v3(0, 1, 0), sp.yaw || 0);
      this.w = v3(); // body rates rad/s
      this.motorW = [0, 0, 0, 0];
      this.motorI = [0, 0, 0, 0];
      this.thrust = [0, 0, 0, 0];
      if (!keepBattery) {
        this.soc = 1;
        this.mAh = 0;
      }
      this.vbat = ocv(this.soc, this.p.bat.hv, this.p.bat.cells);
      this.ibat = 0;
      this.armed = false;
      this.crashed = false;
      this.brownout = false;
      this.lowV = 0;
      this.contacts = [];
      this.contactThisStep = false;
      this.noise = [0, 0, 0, 0];
      this.washLevel = 0;
      this.wake = [];
      this.wakeTimer = 0;
      this.time = this.time || 0;
      this.fc.reset();
      this.restOnGround = 0;
      this.lastImpact = 0;
      this.lowSpeedContact = 0;
    }
    up() {
      return qrot(this.q, v3(0, 1, 0));
    }
    fwd() {
      return qrot(this.q, v3(0, 0, -1));
    }
    right() {
      return qrot(this.q, v3(1, 0, 0));
    }
    pilotRates() {
      return [-this.w.z * R2D, this.w.x * R2D, -this.w.y * R2D];
    } // roll right, pitch back, yaw right

    step(rc, dt) {
      const p = this.p;
      this.time += dt;
      this.contactThisStep = false;
      // ---- flight controller
      // attitude for Angle mode, in the pilot's axes: roll right +, pitch back (nose up) +
      const att =
        (this.fc.modeOverride || this.fc.tune.flightMode) === 'angle'
          ? (() => {
              const r = this.right(),
                u = this.up(),
                f = this.fwd();
              return [Math.atan2(-r.y, u.y) * R2D, Math.asin(clamp(f.y, -1, 1)) * R2D];
            })()
          : null;
      const out = this.fc.update(rc, this.pilotRates(), dt, this.armed && !this.crashed, att);
      this.duty = out; // the motor commands this step (Feel Lab compares them with the motor speed)
      // Loop delay (tune.loopDelayMs: 0 = none, the physics default): a real quad answers a little late (gyro filtering, the
      // DShot frame, the ESC), the sim's FC at once. The motors get the commands of that long ago (Feel Lab fits it).
      const LD = +this.tune.loopDelayMs || 0;
      let outD = out;
      if (LD > 0) {
        const n = Math.max(1, Math.round(LD / 1000 / dt)),
          Q = this.cmdQ || (this.cmdQ = []);
        Q.push(Array.from(out));
        while (Q.length > n + 1) Q.shift();
        outD = Q[0];
      }
      // ---- motors + battery
      const up = this.up();
      // Battery life off (the game's default; owner, 2026-11-26: "ensure battery sim is removed"): a full pack that never sags or browns
      // out. On: the pack sags under the current, smoothed over ~5 ms (the board's caps): fed back raw every 1 ms step, the sag and the
      // motors' current chased each other at full throttle and dragged the bus to its 2.5 V floor (pilots got brownouts on a full pack).
      // The sag follows the motor model's own current: `tune.drain` (x2.4 in the game) is fitted to the mAh a real pack loses, and
      // multiplying the sag by it too took 40 A off a full 1S pack at full throttle.
      const batOn = this.tune.batteryLife !== false;
      const Rint = p.bat.r * (1 + 0.9 * Math.pow(1 - this.soc, 3));
      const Vocv = ocv(batOn ? this.soc : 1, p.bat.hv, p.bat.cells);
      const Vbus = batOn ? Math.max(2.5 * p.bat.cells, Vocv - (this.ibatS ?? this.ibat) * Rint) : Vocv;
      let Itot = 0.35,
        Isag = 0.35; // electronics/VTX; Isag: the motor model's own current, what the pack sags under
      const drain = +this.tune.drain || 1;
      const Fb = v3(),
        Tb = v3();
      let rotorAccelYaw = 0;
      // air relative velocity incl. wake
      const air = this.sampleWake();
      this.washLevel += (air.turb - this.washLevel) * 0.05;
      const vRelW = sub(this.vel, air.v);
      const vRelB = qinv(this.q, vRelW);
      let sumW = 0;
      // ground effect: height under thrust axis (approx world-down to ground or top surfaces)
      const hGround = this.heightAbove();
      // Air near surfaces (owner, 2026-11-28; absent = none, the physics and its hash unchanged; the game fills both in):
      //   tune.wallPull  a ducted rotor beside a wall is drawn toward it and lifts a little more: per rotor a force of
      //                  0.21 x 0.34^(d/R) of its thrust toward the wall and thrust x (1 + 0.06 x 0.54^(d/R)), d from the rotor's centre
      //                  (the fits of Ding, Bai, Dong and Chirarattananon, npj Robotics 2023, measured on a small ducted quadrotor)
      //   tune.ceilPull  under a ceiling a rotor lifts more, thrust x (1/2 + 1/2 sqrt(1 + 1 / (8 z^2))), z = gap / R (Hsiao and
      //                  Chirarattananon's model, which Carter et al. found to hold on a micro quadrotor down to z ~ 0.5)
      // Flat faces of boxes only (walls, slabs, decks); poles and round things have none.
      const WPl = +this.tune.wallPull || 0,
        CPl = +this.tune.ceilPull || 0;
      let nearW = null,
        nearC = null,
        offW = null;
      if ((WPl || CPl) && this._hb && this._hb.list.length) {
        const P = this.pos,
          RNG = p.arm + 2.5 * p.D;
        let dW = RNG,
          dC = RNG;
        for (const pr of this._hb.list) {
          const a = pr.aabb;
          if (
            P.x + RNG < a.min.x ||
            P.x - RNG > a.max.x ||
            P.z + RNG < a.min.z ||
            P.z - RNG > a.max.z ||
            P.y + RNG < a.min.y ||
            P.y - RNG > a.max.y
          )
            continue;
          const M = pr.m,
            h = pr.h,
            dx = P.x - pr.c.x,
            dy = P.y - pr.c.y,
            dz = P.z - pr.c.z;
          const lx = M[0] * dx + M[3] * dy + M[6] * dz,
            ly = M[1] * dx + M[4] * dy + M[7] * dz,
            lz = M[2] * dx + M[5] * dy + M[8] * dz;
          const ex = lx - clamp(lx, -h.x, h.x),
            ey = ly - clamp(ly, -h.y, h.y),
            ez = lz - clamp(lz, -h.z, h.z),
            d = Math.hypot(ex, ey, ez);
          if (d < 1e-4 || d >= RNG) continue;
          const n = v3(
            -(M[0] * ex + M[1] * ey + M[2] * ez) / d,
            -(M[3] * ex + M[4] * ey + M[5] * ez) / d,
            -(M[6] * ex + M[7] * ey + M[8] * ez) / d
          ); // from the quad to the surface
          if (WPl && Math.abs(n.y) < 0.5 && d < dW) {
            dW = d;
            nearW = { n, d };
          }
          if (CPl && n.y > 0.7 && d < dC) {
            dC = d;
            nearC = { n, d };
          }
        }
        if (nearW || nearC) {
          offW = p.motors.map(m => qrot(this.q, m.pos));
          if (nearW) {
            nearW.nB = qinv(this.q, nearW.n);
            nearW.k = WPl * (1 - Math.abs(dot(up, nearW.n)));
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        const m = p.motors[i];
        const duty = outD[i] || 0; // signed in 3D mode: a negative duty drives the motor backward
        let w = this.motorW[i];
        const Vm = duty * Vbus;
        let I = (Vm - w / p.kvRad) / p.rm;
        I = clamp(I, this.fc.reversible ? -12 : -4, 12);
        const n = Math.abs(w) / (2 * Math.PI),
          sW = w < 0 ? -1 : 1; // n is the speed; sW the way it turns (−1 only in 3D mode)
        const Q = sW * p.cq * RHO * n * n * Math.pow(p.D, 5) + p.i0 * p.kt * Math.sign(w);
        const tau = p.kt * I;
        const dw = (tau - Q) / p.rotorJ;
        w = this.fc.reversible ? w + dw * dt : Math.max(0, w + dw * dt);
        this.motorW[i] = w;
        this.motorI[i] = I;
        Itot += Math.max(0, I * duty) * drain;
        Isag += Math.max(0, I * duty); // tune.drain: what the motor model leaves out (ESC, iron, the props' real torque); absent = 1
        rotorAccelYaw += -m.spin * p.rotorJ * dw; // reaction of spinning-up rotor on frame (about body Y)
        // prop velocity (body) at motor location
        const vp = add(vRelB, cross(this.w, m.pos));
        const vAx = vp.y * sW; // + means moving along thrust direction (climbing; reversed thrust points the other way)
        const nn = Math.max(n, 1);
        const J = vAx / (nn * p.D);
        let ctF = J >= 0 ? clamp(1 - J / p.jmax, 0, 1) : clamp(1 - 0.35 * J, 1, 1.25);
        // translational lift (edgewise flow) small gain
        const vIn = Math.hypot(vp.x, vp.z);
        let T;
        if (this.tune.inflow)
          T =
            p.ct *
            RHO *
            n *
            n *
            Math.pow(p.D, 4) *
            inflowRatio(vAx, vIn, nn * p.D * p.jmax, Math.sqrt((p.ct * RHO * n * n * Math.pow(p.D, 4)) / (2 * RHO * p.A)), ctF);
        // tune.inflow: momentum theory, translational lift inside it
        else {
          T = p.ct * RHO * n * n * Math.pow(p.D, 4) * ctF;
          const vi = Math.sqrt(Math.max(T, 1e-6) / (2 * RHO * p.A));
          T *= 1 + 0.08 * Math.min(1, vIn / (vi + 0.5));
        }
        const vi = Math.sqrt(Math.max(T, 1e-6) / (2 * RHO * p.A));
        // vortex ring state / propwash when descending into own wash
        const desc = -vAx;
        let vrs = 0;
        if (desc > 0.15 * vi) {
          const x = desc / (vi + 1e-3);
          vrs = Math.exp(-Math.pow((x - 0.75) / 0.45, 2)) * clamp(1 - vIn / (1.6 * vi + 0.5), 0, 1);
        }
        const turb = clamp(vrs + air.turb, 0, 1.6);
        // filtered noise per motor (~25Hz band)
        this.noise[i] += (this.rng() * 1.7 - this.noise[i]) * (1 - Math.exp(-2 * Math.PI * 25 * dt));
        {
          const wf = this.feel ? this.feel.washFeel : 1;
          T *= (1 - 0.22 * vrs * wf) * (1 + 0.38 * turb * wf * this.noise[i]);
        }
        // ground effect (Cheeseman-Bennett), only when roughly upright over a surface
        if (sW > 0 && hGround < 3 * p.D && up.y > 0.5) {
          const r = p.D / 2,
            h = Math.max(hGround, r * 0.6),
            ge = clamp(1 / (1 - Math.pow(r / (4 * h), 2)), 1, 1.25);
          T *= 1 + (ge - 1) * (this.feel ? this.feel.groundFeel : 1);
        }
        let side = 0;
        if (offW && sW > 0) {
          const R = p.D / 2;
          if (nearC && up.y > 0.5) {
            const z = Math.max(0.3, (nearC.d - dot(offW[i], nearC.n)) / R);
            if (z < 3) T *= 1 + Math.min(0.5, 0.5 * Math.sqrt(1 + 1 / (8 * z * z)) - 0.5) * CPl;
          }
          if (nearW && nearW.k > 0) {
            const db = Math.max(0, nearW.d - dot(offW[i], nearW.n)) / R;
            if (db < 5) {
              T *= 1 + 0.06 * Math.pow(0.54, db) * nearW.k;
              side = 0.21 * Math.pow(0.34, db) * nearW.k * Math.max(0, T);
            }
          }
        }
        T = Math.max(0, T);
        if (sW < 0) T *= -p.revEff; // spun backward the prop pushes the other way, and (unless it is a 3D prop) not as hard
        this.thrust[i] = T;
        sumW += Math.abs(w);
        Fb.y += T;
        const tq = cross(m.pos, v3(0, T, 0));
        Tb.x += tq.x;
        Tb.y += tq.y;
        Tb.z += tq.z;
        if (side) {
          const f = mul(nearW.nB, side),
            t2 = cross(m.pos, f);
          Fb.x += f.x;
          Fb.y += f.y;
          Fb.z += f.z;
          Tb.x += t2.x;
          Tb.y += t2.y;
          Tb.z += t2.z;
        }
        Tb.y += -m.spin * sW * (p.cq * RHO * n * n * Math.pow(p.D, 5));
      }
      Tb.y += rotorAccelYaw;
      this.ibat = Itot;
      this.vbat = Vbus;
      this.ibatS = (this.ibatS ?? Isag) + (Isag - (this.ibatS ?? Isag)) * (1 - Math.exp(-dt / 0.005));
      if (batOn) this.soc = Math.max(0, this.soc - (Itot * dt) / (p.bat.cap * 3.6)); // Garage → Battery life off: the pack never runs down
      // brownout: a whoop's AIO resets when the loaded voltage falls below ~2.9 V a cell for a moment; the quad drops
      if (batOn && this.armed && Vbus < BROWNOUT * p.bat.cells) {
        this.lowV = (this.lowV || 0) + dt;
        if (this.lowV > 0.25) {
          this.armed = false;
          this.brownout = true;
        }
      } else this.lowV = 0;
      this.mAh += (Itot * dt) / 3.6;
      // ---- aerodynamic drag (body frame, quadratic) + rotor H-force (linear)
      const vb = vRelB;
      Fb.x += -0.5 * RHO * p.cdA.x * Math.abs(vb.x) * vb.x - p.rotorDrag * sumW * vb.x;
      Fb.y += -0.5 * RHO * p.cdA.y * Math.abs(vb.y) * vb.y;
      Fb.z += -0.5 * RHO * p.cdA.z * Math.abs(vb.z) * vb.z - p.rotorDrag * sumW * vb.z;
      // tune.deadSpin (absent = 1: the physics as it was; the game fills in 0.1): how much of the rotational air drag a disarmed quad
      // in the air still feels. The drag was set with the motors running (the PID flies through it); with them off it stopped a
      // 680 deg/s flip in a quarter turn, where a real whoop tumbles on (owner, 2026-11-21: disarm tricks)
      const aD = p.angDrag * (!this.armed && !this.crashed && this.tune.deadSpin != null ? +this.tune.deadSpin : 1);
      Tb.x += -aD * this.w.x * Math.abs(this.w.x) * 1000;
      Tb.y += -aD * this.w.y * Math.abs(this.w.y) * 600;
      Tb.z += -aD * this.w.z * Math.abs(this.w.z) * 1000;
      // ---- integrate
      const Fw = qrot(this.q, Fb);
      Fw.y -= p.mass * G;
      // race fields (RaceGOW: fan drafts push, battery-saver zones add thrust); maps without fields are untouched
      const WF = this.world.fields;
      if (WF && WF.length)
        for (const f of WF) {
          const d = sub(this.pos, f.o),
            m = f.m;
          const lx = d.x * m[0] + d.y * m[3] + d.z * m[6],
            ly = d.x * m[1] + d.y * m[4] + d.z * m[7],
            lz = d.x * m[2] + d.y * m[5] + d.z * m[8];
          if (Math.abs(lx) > f.h.x || Math.abs(ly) > f.h.y || Math.abs(lz) > f.h.z) continue;
          if (f.kind === 'push') {
            const k = f.accel * p.mass;
            Fw.x += f.dir.x * k;
            Fw.y += f.dir.y * k;
            Fw.z += f.dir.z * k;
          } else if (f.kind === 'swirl') {
            const r = Math.hypot(d.x, d.z) || 1e-3,
              k = f.accel * p.mass * Math.max(0, 1 - r / f.h.x);
            Fw.x += (-d.z / r) * k;
            Fw.z += (d.x / r) * k;
            Fw.y += 0.3 * k;
          } // a dust devil (the Murderdome): it shoves you round and up
          else if (f.kind === 'boost') {
            const B = qrot(this.q, Fb),
              g = f.gain - 1;
            Fw.x += B.x * g;
            Fw.y += B.y * g;
            Fw.z += B.z * g;
          }
        }
      this.vel = add(this.vel, mul(Fw, dt / p.mass));
      const I = p.I,
        w = this.w;
      // Shake (tune.shake: 0 = none, the physics default; the game gives players 1, fitted from the owner's Blackbox logs with
      // tools/feelfit.js): air that is never still pushes a light quad about. A random angular kick per axis, smoothed over ~60
      // ms (the 2-20 Hz wobble real hover logs show), growing with thrust, with prop wash and with speed; the FC fights it like
      // a real one. Its own random stream (seeded), so turning it off leaves every other number exactly as it was.
      const SH = +this.tune.shake || 0;
      if (SH > 0 && this.armed && !this.crashed) {
        const T = this.turb || (this.turb = { a: [0, 0, 0], b: [0, 0, 0], rng: makeRng(4711) }),
          tau = Math.max(0.03, +this.tune.shakeTau || 0.06),
          k = Math.sqrt((2 * dt) / tau);
        // how much is going on: rotation and speed (owner: "a hint of wobble on movements"; a still hover stays nearly calm)
        const Tt = this.thrust.reduce((a, b) => a + Math.abs(b), 0),
          load = Math.min(2.5, Tt / (p.mass * G)),
          sp = len(this.vel),
          rot = len(this.w) * R2D;
        const busy = this.tune.shakeMove != null ? Math.min(1.5, rot / 500 + sp / 12) * this.tune.shakeMove + (1 - this.tune.shakeMove) : 1;
        const amp = SH * SHAKE_A * (0.25 + load) * (1 + 1.5 * this.washLevel) * (1 + sp / 10) * busy;
        for (let i = 0; i < 3; i++) {
          let n = 0;
          for (let j = 0; j < 3; j++) n += T.rng();
          T.a[i] += (-T.a[i] * dt) / tau + k * n * 0.577;
          T.b[i] += (T.a[i] - T.b[i]) * Math.min(1, dt / (tau * 0.5));
        } // twice smoothed: no sharp edges
        Tb.x += I.x * amp * T.b[0];
        Tb.y += I.y * amp * T.b[1] * 0.15;
        Tb.z += I.z * amp * T.b[2];
      } // little on yaw: the sim's yaw authority is weak and real yaw tracks as well as the sim's (Feel Lab)
      const Iw = v3(I.x * w.x, I.y * w.y, I.z * w.z),
        gyro = cross(w, Iw);
      this.w = v3(w.x + ((Tb.x - gyro.x) / I.x) * dt, w.y + ((Tb.y - gyro.y) / I.y) * dt, w.z + ((Tb.z - gyro.z) / I.z) * dt);
      const beforeMove = this.pos;
      this.pos = add(this.pos, mul(this.vel, dt));
      const dq = qmul(this.q, { w: 0, x: this.w.x, y: this.w.y, z: this.w.z });
      this.q = qnorm({
        w: this.q.w + 0.5 * dq.w * dt,
        x: this.q.x + 0.5 * dq.x * dt,
        y: this.q.y + 0.5 * dq.y * dt,
        z: this.q.z + 0.5 * dq.z * dt
      });
      // ---- wake shedding
      this.wakeTimer += dt;
      if (this.wakeTimer > 0.012 && this.armed) {
        this.wakeTimer = 0;
        const Tt = this.thrust.reduce((a, b) => a + b, 0);
        const vi = Math.sqrt(Math.max(Tt, 1e-6) / (2 * RHO * p.A * 4));
        const strength = clamp(Tt / (p.mass * G * 2.2), 0, 1.2);
        if (strength > 0.05) this.wake.push({ p: v3(this.pos.x, this.pos.y, this.pos.z), v: mul(up, -vi * 0.9), s: strength, age: 0 });
        if (this.wake.length > 160) this.wake.shift();
      }
      for (const k of this.wake) {
        k.age += dt;
        k.p = add(k.p, mul(k.v, dt));
        k.v = mul(k.v, 1 - 1.2 * dt);
      }
      while (this.wake.length && this.wake[0].age > 1.4) this.wake.shift();
      // ---- collisions
      this.collide(dt);
      // Apply portal crossings in the shared step so recorded flights follow the same path.
      if (this.world?.portals) root.Sim.MAPS?.[this.world.id]?.afterStep?.(this, beforeMove);
    }

    sampleWake() {
      let turb = 0,
        vx = 0,
        vy = 0,
        vz = 0,
        wsum = 0;
      const R = 0.16 + this.p.D * 2;
      for (const k of this.wake) {
        if (k.age < 0.12) continue;
        const dx = k.p.x - this.pos.x,
          dy = k.p.y - this.pos.y,
          dz = k.p.z - this.pos.z;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R * R) continue;
        const f = (1 - Math.sqrt(d2) / R) * k.s * (1 - k.age / 1.4);
        turb += f;
        vx += k.v.x * f;
        vy += k.v.y * f;
        vz += k.v.z * f;
        wsum += f;
      }
      const sc = wsum > 0 ? Math.min(1, wsum) / wsum : 0;
      return { turb: clamp(turb * 0.6, 0, 1.2), v: v3(vx * sc * 0.6, vy * sc * 0.6, vz * sc * 0.6) };
    }

    heightAbove() {
      // only boxes whose footprint is within NEAR_M2 of the quad (rebuilt after NEAR_M of travel): this runs every physics step,
      // and a map with solid foliage has thousands of shapes (Moose: 4000; the full loop tripled its physics time)
      let h = this.world.groundHoles && inGroundHole(this.world.groundHoles, this.pos.x, this.pos.z) ? 60 : this.pos.y;
      const WP = this.world.prims,
        H = this._hb;
      if (!H || H.w !== WP || H.n !== WP.length || Math.max(Math.abs(this.pos.x - H.x), Math.abs(this.pos.z - H.z)) > NEAR_M) {
        const list = [];
        for (const pr of WP) {
          if (pr.type !== 'box') continue;
          const a = pr.aabb;
          if (
            this.pos.x + NEAR_M2 < a.min.x ||
            this.pos.x - NEAR_M2 > a.max.x ||
            this.pos.z + NEAR_M2 < a.min.z ||
            this.pos.z - NEAR_M2 > a.max.z
          )
            continue;
          list.push(pr);
        }
        this._hb = { w: WP, n: WP.length, x: this.pos.x, z: this.pos.z, list };
      }
      for (const pr of this._hb.list) {
        const a = pr.aabb;
        if (this.pos.x < a.min.x || this.pos.x > a.max.x || this.pos.z < a.min.z || this.pos.z > a.max.z) continue;
        if (a.max.y <= this.pos.y + 0.01) h = Math.min(h, this.pos.y - a.max.y);
      }
      return h;
    }

    collide(dt) {
      const IZ = this.world.iceZones; // TC Warehouse's rink; absent elsewhere
      const GH = this.world.groundHoles; // Slackvegan's subway: no ground plane over these (the map has its own floors there); absent elsewhere
      const p = this.p;
      let hit = false;
      let maxImpact = 0;
      let hitOwner = -1,
        hitNormal = null,
        hitSurf = null;
      for (let iter = 0; iter < 2; iter++) {
        for (const c of p.colliders) {
          const cw = add(this.pos, qrot(this.q, c.c));
          const contacts = [];
          if (cw.y < c.r && !(GH && inGroundHole(GH, cw.x, cw.z)))
            contacts.push({
              n: v3(0, 1, 0),
              d: c.r - cw.y,
              pt: v3(cw.x, 0, cw.z),
              owner: -1,
              ground: true,
              surf: (IZ && iceSurf(IZ, cw.x, cw.z, p.restitution)) || this.world.groundSurf
            });
          // Broad phase: the world has a few hundred shapes and this runs 1000 times a second, but the quad is only ever
          // near a handful. Keep the list of shapes within NEAR_M of where it was last built (same order as the world's
          // list, so results are identical) and rebuild it once the quad has moved far enough that one could be missed.
          const NC = this._nearC,
            WP = this.world.prims;
          if (
            !NC ||
            this._nearW !== WP ||
            this._nearN !== WP.length ||
            Math.max(Math.abs(cw.x - NC.x), Math.abs(cw.y - NC.y), Math.abs(cw.z - NC.z)) + c.r > NEAR_M
          ) {
            const near = [];
            for (const pr of WP) {
              const a = pr.aabb;
              if (
                !(
                  cw.x + NEAR_M2 < a.min.x ||
                  cw.x - NEAR_M2 > a.max.x ||
                  cw.y + NEAR_M2 < a.min.y ||
                  cw.y - NEAR_M2 > a.max.y ||
                  cw.z + NEAR_M2 < a.min.z ||
                  cw.z - NEAR_M2 > a.max.z
                )
              )
                near.push(pr);
            }
            this._near = near;
            this._nearC = { x: cw.x, y: cw.y, z: cw.z };
            this._nearW = WP;
            this._nearN = WP.length;
          }
          for (const pr of this._near) {
            const a = pr.aabb;
            if (
              cw.x + c.r < a.min.x ||
              cw.x - c.r > a.max.x ||
              cw.y + c.r < a.min.y ||
              cw.y - c.r > a.max.y ||
              cw.z + c.r < a.min.z ||
              cw.z - c.r > a.max.z
            )
              continue;
            const r = sphereVs(pr, cw, c.r);
            if (r) {
              r.owner = pr.owner;
              r.surf = pr.surf;
              contacts.push(r);
            }
          }
          for (const ct of contacts) {
            hit = true;
            this.pos = add(this.pos, mul(ct.n, ct.d * 0.9));
            const r = sub(ct.pt, this.pos);
            const wW = qrot(this.q, this.w);
            // surf.belt: the surface itself moves (More Warehouse's conveyor): contact and friction are worked out against the belt,
            // so whatever rests on it is carried along. Absent everywhere else: the physics is unchanged
            const bv = ct.surf && ct.surf.belt,
              vc = bv ? sub(add(this.vel, cross(wW, r)), bv) : add(this.vel, cross(wW, r));
            const vn = dot(vc, ct.n);
            if (vn < 0) {
              if (-vn > maxImpact) {
                maxImpact = -vn;
                hitOwner = ct.owner;
                hitNormal = ct.n;
                hitSurf = ct.surf;
              } // ct.surf: RaceGOW surfaces { e, f, crash }
              // effective mass along normal
              const rB = qinv(this.q, r),
                nB = qinv(this.q, ct.n);
              const rxn = cross(rB, nB);
              const Iinv = v3(rxn.x / p.I.x, rxn.y / p.I.y, rxn.z / p.I.z);
              const k = 1 / p.mass + dot(cross(Iinv, rB), nB);
              const sf = ct.surf,
                e = -vn > 0.4 ? (sf ? sf.e : p.restitution) : 0;
              const jn = (-(1 + e) * vn) / k;
              // friction
              const vt = sub(vc, mul(ct.n, vn)),
                vtl = len(vt);
              let J = mul(ct.n, jn);
              if (vtl > 1e-5) {
                const tdir = mul(vt, 1 / vtl);
                const rxt = cross(rB, qinv(this.q, tdir));
                const It = v3(rxt.x / p.I.x, rxt.y / p.I.y, rxt.z / p.I.z);
                const kt = 1 / p.mass + dot(cross(It, rB), qinv(this.q, tdir));
                // tune.wallGrip: the friction of a duct pressed on a wall or the side of anything (a contact facing sideways, not the
                // ground or a top); absent = p.friction, the physics as it was. The game sets 0.9 (TPU ducts grip: a whoop pushed
                // into a wall sticks at moderate throttle; at 0.45 it slid down at anything under full throttle: Metal Craft Fpv)
                const WG = this.tune.wallGrip,
                  mu = sf ? sf.f : WG == null || ct.ground || Math.abs(ct.n.y) > 0.7 ? p.friction : +WG;
                const jt = Math.min(vtl / kt, mu * jn);
                J = sub(J, mul(tdir, jt));
              }
              this.vel = add(this.vel, mul(J, 1 / p.mass));
              const JB = qinv(this.q, J),
                tq = cross(rB, JB);
              this.w = v3(this.w.x + tq.x / p.I.x, this.w.y + tq.y / p.I.y, this.w.z + tq.z / p.I.z);
            }
            this.contactNormal = ct.n;
            this.contactOwner = ct.owner;
            this.contactGround = !!ct.ground;
          }
        }
      }
      this.contactThisStep = hit;
      if (hit) {
        this.lastImpact = maxImpact;
        this.impactOwner = hitOwner;
        this.impactNormal = hitNormal;
        this.impactSurf = hitSurf;
        this.w = mul(this.w, 0.995);
      }
      // crash rules (≈ "contact + disarm" in TPW terms)
      if (this.armed && !this.crashed) {
        if (maxImpact > (hitSurf && hitSurf.crash ? hitSurf.crash : this.crashImpact || 7.5)) this.crash('impact');
        const up = this.up();
        const speed = len(this.vel);
        if (hit && up.y < -0.35 && speed < 0.6 && !this.fc.reversible) {
          this.restOnGround += dt;
          if (this.restOnGround > 0.45) this.crash('turtle');
        } // in 3D mode upside-down on the ground is just a place to take off from
        // "stuck": wedged on its side with no way out. With tune.wallGrip (the game) a quad pushing into a wall at half its
        // weight or more is not stuck but wall-sticking; absent, the rule is as it always was (physics hash unchanged)
        else if (
          hit &&
          speed < 0.25 &&
          Math.abs(up.y) < 0.6 &&
          !(this.tune.wallGrip != null && this.thrust.reduce((a, b) => a + Math.abs(b), 0) > 0.5 * p.mass * G)
        ) {
          this.restOnGround += dt;
          if (this.restOnGround > 0.9) this.crash('stuck');
        } else this.restOnGround = Math.max(0, this.restOnGround - dt);
      }
      if (
        (this.pos.y < -1 && !(this.world.groundHoles && inGroundHole(this.world.groundHoles, this.pos.x, this.pos.z))) ||
        this.pos.y < -40
      ) {
        this.pos.y = 0.05;
        this.vel = v3();
      }
    }
    crash(reason) {
      this.crashed = true;
      this.crashReason = reason;
      this.armed = false;
    }
  }

  // ================================================================= TRICK RECOGNITION
  // Approach: rotation tokenizer (quarter-turn primitives per body axis, like the
  // spreadsheet's "Custom Trick Building Blocks") + obstacle crossing events + rules.
  const TRICK_DATA = root.TPW_TRICKS || [];
  // Tricks the owner named that the TPW book does not have (scored like book tricks; pts are the owner's to set, draft until then)
  const ROLLBACK_ROLL = 100; // deg of roll travel between the two passes
  const ROLLBACK_IN = 0.4; // how forward the pass under is (fwdDot, the sign turned when it is made upside-down)
  // tricks read from the site's words at the pass back under (`siteTick`; bob, 2026-12-23)
  const ATT_INTERVAL = 0.01;
  const SITE_MAX = 6, // s from the pass under to the pass back under
    SITE_AGAIN = 0.8, // s: one call for a rail, a deck and the other rail
    SITE_OUT_UP = 0.4, // how upright the passes under are
    SITE_HALF = [120, 260], // deg about the line of sight: a half roll
    SITE_ROLL_UP = 0.25, // an Immelmatt's half roll starts less upright than this
    SITE_UP = [90, 290], // deg of pitch up from the pass under to the top: half a Powerloop as pilots fly it
    SITE_DOWN = [170, 420], // deg of pitch forward after that: a Matty
    SITE_LEVEL = 90, // less than that forward: an Immelloop's drop back
    HMV_UP = 0.25, // a Half Mavvy (`halfMavvyAt`): at least this upright as its half roll starts
    HMV_V = -1, // m/s along the nose then: travelling backward
    HMV_LEAN = 70, // deg nose-up from the pass under then at most: a loop's half is 100 or more
    HMV_DOWN = [90, 300], // deg of pitch forward from there to the pass back under
    BV_TURN = [100, 270], // a Barani as the camera sees it (`baraniAt`): deg turned on its back, about the camera's or the quad's own up axis
    BV_SIDE = 0.6, // and at most this share of it about the other axis (a roll in the picture, or on the gyro)
    BV_IN = 0.6, // the nose this far up as it goes onto its back: from a loop, not over a dropped nose (a Mavani, a Juicy Flick)
    BV_OUT = 0.5, // and still up as it comes off it: down again by a Matty's forward pitch
    BV_UP = 60, // deg of nose-up pitch before that
    BV_DOWN = [30, 300], // deg of forward pitch from there to the pass back under: more is a flip as well
    SITE_HOLD = 0.12, // s the table rules get to name the same move more exactly
    SITE_YIELD = new Set([
      'Barani',
      'True Barani',
      'Half Mavvy',
      'Matty Twister',
      'Mavani',
      "Mavik's Loop",
      'Donkey Loop',
      'Loop to Matty',
      'Matty 360'
    ]),
    SITE_540 = [420, 640],
    // A Rollback's spin after the pass (bob, 2026-12-26; `rollbackSpin`): deg about the line of sight, s from the pass under to the pass
    // back under, and how tilted / how sideways it may still be on the way out (his own two on Clappy's Crane Jib: 0.32 and -0.39);
    // LATE: m/s it may already be flying back at the object as the spin begins (at most 0.8 in the ones judged right, 2 or more in the wrong)
    ROLLBACK_SPIN = [390, 640],
    ROLLBACK_SPIN_BACK = 4.5,
    ROLLBACK_SPIN_UP = 0.3,
    ROLLBACK_SPIN_V = 0.35,
    ROLLBACK_SPIN_LATE = 1.5,
    SITE_FLIP = [580, 860],
    SITE_RFLIP = [380, 620],
    SITE_WAIT = new Set(['Immelmann', 'Roll', 'Powerloop', 'Flip', 'Double Flip']);
  // Matty Flips flown lap after lap round one object without stopping (`mattyLapTick`; bob, 2026-12-24: "Every lap is its own trick")
  const ML_LAP = [0.7, 2.6], // s a lap takes, from one pass back under to the next
    ML_PITCH = [235, 460], // deg of forward pitch in a lap
    ML_ROLL = 270, // more roll than this in a lap is a Matty Twister's
    ML_VIEW = 180, // the same, about the camera's line of sight
    ML_YAW = 110, // more yaw than this is a Matty 360's
    ML_BACK = 0.4, // how backward the pass under is flown
    ML_NEXT = 1.2, // s: the first lap is said once the same forward turn has gone on over the object again (else it is one Matty Flip)
    ML_IN = 0.9, // s before the first pass over that the first lap may have begun
    ML_YIELD = new Set(['Matty Twister', 'Matty 360', 'Barani', 'True Barani', 'Loop to Matty']);
  const ROLLBACK_SEE = 0.3; // s after the turn by which a rewind is travelling back toward the object
  const ROLLBACK_BACK = 3.2,
    ROLLBACK_HOLD = new Set(['Snapback', 'Juicy Flick', 'Roll', 'Yaw Spin']); // s from the pass under to the pass back under; the calls that wait that long for it
  // jump-rope family by the site's text (owner, 2026-12-05)
  const DD_ROLL_MIN = 220, // deg: a Burrito Roll's roll (a 360; the gyro splits it with yaw on a tilted camera)
    DD_ROLL = 300, // deg: a Double Dutch's: every confirmed one is a whole turn (383-502), a half roll that goes wrong is not one
    DD_BACK = 0.7, // backward flight at the pass under before it, at most: more is a Rollback's way round
    DD_PEAK = 0.6, // s: the roll's middle this near the pass over
    DD_NEAR = 2.5, // s: the pass under that starts or completes the jump, this near the pass over
    SIDE_ATT = 280, // deg of roll at least when a Side Loop is read from the attitude alone
    SIDE_ATT_MAX = 430, // and at most: once round, not a roll that carries on
    SIDE_ATT_YAW = 200, // deg of yaw at most then: spinning past the object is no loop round it
    SIDE_ATT_T = 3.5, // s at most then, from its start to the pass back under: one move (the judged ones take 1.6-2.9)
    SIDE_PULL = 0.65, // a Side Loop comes back down on its roll: pitch pulled on the way down, at most this share of the roll there
    SIDE_NOSE = 0.6, // forward flight at both passes above this is not sideways
    SIDE_SPIN = 300, // deg of one yaw turn during it at most: more is spinning past the object
    SIDE_ROLL = 540, // deg of roll from under to under at most: a Side Loop is one way round
    DD_LEVEL = 0.4, // s after the roll by which it is upright again
    CIN_MAX = 7, // s: a Cinnamon Roll's orbit, under to under
    CIN_STEEP = 190, // deg of gyro yaw round it when it is flown nose down over the top
    CIN_STEEP_T = 3.5,
    CIN_YAW = 270, // deg of heading turned round it (a 360; "finish as you pass back under")
    JR_UP = 0.3, // upright on the way (a slight roll)
    JR_TOP = 0.6, // and at the top of a Jump Rope: the real ones are nearly level there, a Matty or Power Swap leans well over
    DD_PITCH = 100, // deg of flip between a Double Dutch's pass under and the end of its roll: more is a loop with a roll in it
    JR_OVER = 2.5, // m above the object's top at most
    JR_CLIMB = 0.8, // m/s upward at some moment of the last 1.2 s (a Double Dutch) or JR_RISE s (a Jump Rope)
    JR_RISE = 0.5,
    JR_YAW = 70, // deg of heading turned in the JR_YAW_T s before the pass ("a 90 deg yaw spin")
    JR_YAW_T = 2.5,
    JR_HOP = 1.2, // m above the object at most when only the yaw says it is one
    JR_SIDE = 0.45, // s either side of the pass that such a one travels sideways, and level at the top: JR_LEVEL
    JR_LEVEL = 0.85,
    JR_TURN = 150, // deg of heading in the last second before the top, or after it: more is flying round the object
    JR_DOWN = 0.3, // m lower than at the pass within JR_WAIT s: "descend down the other side"
    JR_WAIT = 1.5,
    JR_AGAIN = 1.5,
    JR_CIN = 3.5; // s a Jump Rope waits while the quad keeps yawing round the object (a Cinnamon Roll under way)
  const CINNAMON_VIEW = 0.35,
    UHUH_SWING = 25; /* the share of a Cinnamon Roll with its object within 40 deg of the camera line (a turn made looking anywhere reads about 0.2; a flown orbit of the object 0.4-0.6) */
  const MAV_OVER_UP = 0.15,
    MAV_OVER_BACK = 0.5,
    MAV_DOWN = 0.4,
    MAV_MIN_UP = -0.5; // Maverick Loop (loosened 2026-12-13 for happyants' steep tops: over up.y 0.2-0.5, down to -0.45 on the way round; bob: "loosen it and push"): up.y and backward travel at the pass over the top; the lowest up.y on the way round
  const TWIST_BEFORE = 0.6,
    TWIST_AFTER = 1.0,
    TWIST_FLOW = 0.5,
    TWIST_UNDER = 2.5,
    TWIST_TURN = [250, 540], // the full turn at the top: roll and yaw together (a tilted camera splits it), one turn give or take
    TWIST_FLIP = 140,
    TWIST_VIEW = 0.75, // a Twister's turn read about the camera's line of sight: at least this share of all the roll and yaw turned
    TWIST_VIEW_T = 1.8, // in at most this long
    // True Barani as pilots fly it (owner and toasty.fpv's labels, 2026-12-02, Haunt's coaster track): the juicy flick in reads as a half
    // roll with the nose going forward (TB_FLICK_P deg of forward pitch or more: a Split Yaw's half roll has none), already upside down over
    // the object; then an inverted yaw of TB_YAW deg or more (it may run on as the quad comes upright; at least half as much as the roll
    // turned then), and out under the same object the other way within TB_UNDER s. Replaces the readings it was cut into (TB_OVER).
    TB_UNDER = 3,
    MAVVY_BACK = 0.5, // how squarely backward a Mavvy Roll travels as its roll begins (1 = straight back)
    MAVVY_VIEW = [290, 430], // a Mavvy Roll's roll about the camera's line of sight, deg
    TB_FLICK_P = 20,
    TB_FLICK_R = 100, // the flick's roll, deg
    TB_FLICK_X = 1.8, // and at least this many times its pitch
    TB_YAW = 80,
    TB_YAW_MAX = 270, // the rolled version's inverted yaw at most (bob, 2026-12-10)
    TB_BOOK_FLICK = 120, // the book version: the Juicy Flick's forward pitch onto its back, deg at least
    TB_BOOK_ROLL = 90, // and roll at most (in the flick, and on the way out)
    TB_BOOK_YAW = [120, 260], // its 180 inverted yaw
    TB_BOOK_OUT = 100, // the powerloop's second half: pitch back to upright, deg at least
    TB_OVER = new Set([
      'Beginner Matty',
      'Mavvy Roll',
      'Matty Flip',
      'Inverted Yaw Spin',
      'Roll',
      'Forani',
      'Matty 360',
      'Mavani',
      'Half Matty',
      'Split S',
      'Juicy Flick'
    ]),
    TWIST_ALSO = new Set(['Matty 360', 'Inverted Yaw Spin', 'Mavani', "Mavik's Loop", 'Forani']), // a Twister's turn read as a yaw by a tilted camera: the witness may replace these too (it does not wait for them)
    TWIST_OUT_UP = 0.3, // out under the object: still a little pitched as it passes under (the owner's measured 0.41 on a Crane Jib Twister)
    FORANI_ROLL = 200, // roll inside a Forani's inverted yaw: more is a twist (a Matty Twister through a tilted camera)
    ROLL_OUT = -0.4, // a Roll that is this far onto its back as it ends, never having come upright (ROLL_BACK) in between,
    ROLL_BACK = 0.6, // and that pitches forward ROLL_FLIP deg or more from its start to ROLL_AFTER s past its end, is the front of a
    ROLL_FLIP = 200, // forward flip: a piece of a Matty Twister or a Dolphin Dive 360
    ROLL_AFTER = 0.8,
    TWIST_LEAD = 1.2, // a forward flip already going this long before the turn starts may carry on through it
    TWIST_SIDE = 0.7, // an over pass more sideways than this is a jump rope's top (Side Loop, Double Dutch), never a Twister's // the flip's forward pitch in all (it reads in pieces; a Matty's slow ends fall under the token threshold)
    TWIST_OVER = new Set(['Matty Flip', 'Matty Roll', 'Half Matty', 'Half Mavvy', 'Double Dutch', 'Roll', "Rubik's Cube"]); // Matty Twister: the roll starts this long before / after the over pass at most; the flip starts within this of the roll's end; the pass under within this
  const MAVVEL_BACK = 0.2,
    MAVVEL_EARLY = 0.5,
    MAVVEL_LATE = 1.5,
    MAVVEL_FLICK = 0.8,
    MAVVEL_PROMPT = 0.7; // Mavvelmann: the over pass flown backward (fwdDot at most this); the flick from this long before the over pass to this long after it; the flick's longest (s); the longest wait before the roll (s)
  const CORNER_SWINGS = 3,
    CORNER_MIN = 45,
    CORNER_UP = 1.0,
    CORNER_SIDE = 0.4; // Corner Climb: swings round the corner, each at least this many deg of it, climbing this far (m); how far each side of the corner's diagonal a swing must reach (m)
  const WALL_STICK_MIN = 1.0; // s held on the wall (owner, 2026-11-19: "1 second")
  const EXTRA_TRICKS = [
    {
      cat: 'Matty Flips',
      name: 'Half Matty Pendulum',
      diff: 'Advanced',
      pts: 1050,
      extra: true,
      desc: 'Three Half Mattys chained on the same object, swinging back and forth under it like a pendulum (owner, 2026-11-18). Points: three Half Mattys at full value, until the owner sets them.'
    },
    {
      cat: 'Open Air Tricks',
      name: 'Juicy Tornado',
      diff: 'Intermediate',
      pts: 350,
      extra: true,
      desc: 'A Juicy Flick followed straight away by a forward double roll: flick forward to inverted with a punch of throttle, roll back upright, and keep rolling the same way for two more full rolls while flying forward (owner, 2026-11-20). Points: a Juicy Flick plus a Double Roll, until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Rollback',
      diff: 'Intermediate',
      pts: 300,
      extra: true,
      desc: "Fly under an object and, as you come out, pitch back until you are upside-down looking back at it (a Snapback's way in), roll back upright, and rewind: back under the same object, travelling backward. Named and first labelled by RodFPV. Points are a placeholder until the owner sets them."
    },
    {
      cat: 'Other Tricks',
      name: 'Juicy Rollback',
      diff: 'Intermediate',
      pts: 350,
      extra: true,
      desc: 'The Rollback with a Juicy Flick: pitch FORWARD to upside-down as you pass under the object, roll back upright, and rewind back under it, travelling backward. Named and first labelled by RodFPV. Points are a placeholder until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Cube Eject',
      diff: 'Intermediate',
      pts: 575,
      extra: true,
      desc: "An Eject Roll out of a square gap: climb up through the open top of a cube (any square opening that lies flat), throttle blip at the peak, pitch down 180° and roll 360° as you dive back down (owner, 2026-11-23). Points: the site's Cube value for an Eject Roll."
    },
    {
      cat: 'Powerloops',
      name: 'Loop to Matty',
      diff: 'Advanced',
      pts: 550,
      extra: true,
      desc: 'Fly through a cube and do half of a Powerloop, pitching back until you can see the back gate. Then pitch forward into a Matty flip motion, going backward down through the top of the cube and out the back (prowhooper.com; a cube trick).'
    },
    {
      cat: 'Open Air Tricks',
      name: 'Inverted Uh-uh',
      diff: 'Intermediate',
      pts: 125,
      extra: true,
      desc: 'A quick throttle blip and a half flip or half roll to inverted. Upside-down, yaw 45° left, 90° right, 90° left and 45° right, back to where you were facing, like the whoop shaking its head "uh-uh". Finish with a half flip or half roll back upright. Created by Heads from Infinity Loops (prowhooper.com).'
    },
    {
      cat: 'Other Tricks',
      name: 'INVERTED',
      diff: 'Intermediate',
      pts: 200,
      extra: true,
      desc: '3D mode only. Fly upside-down: every full second spent inverted in the air scores: 200 for the first, 50 more for each one after (250, 300, …, up to 1000 a second), with no repeat penalty. Touching anything, a bump or a crash ends the count (the seconds already scored stay); turn upside-down again to start a new one.'
    },
    {
      cat: 'Gaps',
      name: 'Gaps',
      diff: 'Beginner',
      pts: 150,
      extra: true,
      desc: 'Fly through a small, enclosed gap. Scored by how tight it is on its short side: 150 through 6 inches (15 cm) or less, 125 at 12 inches, 100 at 18 inches, and 25 less for every 6 inches more, down to 25 from 3 feet up. The same gap again in one combo is worth half each time.'
    },
    {
      cat: 'Wall Tricks',
      name: 'Corner Climb',
      diff: 'Intermediate',
      pts: 300,
      extra: true,
      desc: 'A trippy on the corner of a building: looking up at the corner, roll and yaw pushed opposite ways, swing a quarter turn round it one way, sling back the other way, and again, climbing the corner with a touch of pitch (owner, 2026-11-23, from the Infinity Loops trippy masterclass). Three swings and a metre of climb. Name and points are placeholders until the owner sets them.'
    },
    {
      cat: 'Wall Tricks',
      name: 'Wall Stick',
      diff: 'Novice',
      pts: 200,
      extra: true,
      desc: 'Push the whoop into a wall (or the side of anything) and hold it there, stuck to the surface, for at least a second, then fly away cleanly (owner, 2026-11-19). Points set by the owner.'
    },
    // disarm tricks (owner, 2026-11-21): the rotation is carried by the quad's own momentum with the motors off. Points are placeholders
    {
      cat: 'Other Tricks',
      name: 'Disarm Flip',
      diff: 'Novice',
      pts: 200,
      extra: true,
      desc: 'Start a flip, disarm in the air and let the whoop carry a full flip round with the motors off, then re-arm before it touches anything and fly away. Points are a placeholder until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Disarm Roll',
      diff: 'Novice',
      pts: 200,
      extra: true,
      desc: 'Start a roll, disarm in the air and let the whoop carry a full roll round with the motors off, then re-arm before it touches anything and fly away. Points are a placeholder until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Disarm Spin',
      diff: 'Novice',
      pts: 200,
      extra: true,
      desc: 'Start a yaw spin, disarm in the air and let the whoop carry a full flat spin round, upright, with the motors off, then re-arm and fly away. Points are a placeholder until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Dead Pirate Spin',
      diff: 'Intermediate',
      pts: 350,
      extra: true,
      desc: 'The Disarm Spin upside-down: inverted, spinning flat, motors off for a full turn; then re-arm, come upright and fly away. Points are a placeholder until the owner sets them.'
    },
    {
      cat: 'Other Tricks',
      name: 'Disarm Loop',
      diff: 'Intermediate',
      pts: 400,
      extra: true,
      desc: 'A loop with a dead top: punch up and pull back, disarm as you go over, let the whoop fall round the top of the loop with the motors off, re-arm on the way down and pull out. Points are a placeholder until the owner sets them.'
    }
  ];
  const DEAD_LOOP_UP = 1.0,
    DEAD_LOOP_V = 2.0; // a loop climbs at least this (m) and is flown into at least this fast (m/s)
  const DEAD_TURN = 300,
    DEAD_LOOP_OFF = 120,
    DEAD_AWAY = 0.6; // deg of one axis with the motors off for a flip / roll / spin; of pitch for a loop's dead top; s flown clear after the re-arm
  for (const x of EXTRA_TRICKS) if (!TRICK_DATA.some(t => t.name === x.name)) TRICK_DATA.push(x);
  // The game's names follow prowhooper.com (owner, 2026-11-23). Everything stored or shared before then (labels, flights, the trick
  // library, calibration files, a pilot's browser) may carry the old names: `canonTrick` reads them as the new ones.
  const TRICK_ALIAS = {
    'Immelmann Turn': 'Immelmann',
    'Invert Rewind': 'Inverted Rewind',
    'Split-S': 'Split S',
    'Split-Back': 'Splitback',
    'Orbit x2': 'Orbits',
    'Trippy Spin x2': 'Trippy Spin',
    'Flip Stall Rewind': 'Stall Flip Rewind',
    '360 Stall Rewind': 'Stall 360 Rewind',
    'Matty Stall Rewind': 'Stall Matty Rewind',
    'Half Matty Stall Rewind': 'Stall Half Matty Rewind',
    '540 Half Matty Stall Rewind': 'Stall 540 Half Matty Rewind',
    'Dive': 'Building Dive',
    'Facepunch': 'Face Punch',
    'Blindflip': 'Blind Loop',
    // a pilot's own name for it (custom-trick labels, 2026-11-30 community run: 4 labels read as missed while the game called Rubik's Cube)
    'Rubiks Cube': "Rubik's Cube"
  };
  const ALIAS_SKIP = new Set([
    'by',
    'pilot',
    'pilotName',
    'map',
    'obstacle',
    'on',
    'text',
    'msg',
    'note',
    'notes',
    'desc',
    'title',
    'object'
  ]);
  const canonReviver = (k, v) => (typeof v === 'string' && !ALIAS_SKIP.has(k) ? canonTrick(v) : v); // for JSON.parse on anything stored before the rename: a string that IS an old trick name, under any key or in any list
  function canonTrick(n) {
    if (typeof n !== 'string') return n;
    const t = n.trim();
    return Object.prototype.hasOwnProperty.call(TRICK_ALIAS, t) ? TRICK_ALIAS[t] : n;
  }
  function trickPoints(name) {
    const t = TRICK_DATA.find(t => t.name.trim() === name);
    return t ? t.pts : 0;
  }

  // pattern tokens: Axis(R|P|Y) dir(+|-|a|b|-a|-b|*) deg  [i=inverted yaw] ; P+ = pitch back, R+ = roll right, Y+ = yaw right
  function parsePattern(s) {
    return s
      .trim()
      .split(/\s+/)
      .map(tok => {
        const m = tok.match(/^([RPY])(\+|-|-?[ab]|\*)(~?)(\d+)(i?)$/);
        if (!m) throw new Error('bad token ' + tok);
        return { ax: m[1], dir: m[2], loose: !!m[3], deg: +m[4], inv: !!m[5] };
      });
  }
  const LEARN_MAX = { tol: 30, rev: 30, crossBack: 1.2 },
    LEARN_NONE = { tol: 0, rev: 0, crossBack: 0 };
  // ---- The community profile (pro-whooper-community/1, community/profile.json, made by tools/community.js from every
  // pilot's decided labels and approved by the owner): what all pilots' flying taught the detector. Every detector starts
  // from it and the pilot's own profile sits on top (mergeProfiles: the looser of the two for each knob). It can also
  // TIGHTEN, which a pilot's own profile never does: `floor[trick]` is the Watcher confidence a call of that trick needs,
  // set only where pilots rejected low-confidence calls of it. Null (the Node tests) = no community layer.
  let COMMUNITY = null;
  const FLOOR_MAX = 0.8;
  function cleanCommunity(c) {
    if (!c || typeof c !== 'object' || c.format !== 'pro-whooper-community/1') return null;
    const n = (v, max) => (Number.isFinite(+v) ? clamp(+v, 0, max) : 0),
      L = c.learn || {},
      out = {
        format: c.format,
        updated: String(c.updated || '').slice(0, 40),
        learn: { tol: n(L.tol, LEARN_MAX.tol), rev: n(L.rev, LEARN_MAX.rev), crossBack: n(L.crossBack, LEARN_MAX.crossBack) },
        floor: {},
        stats: c.stats && typeof c.stats === 'object' ? c.stats : {}
      };
    if (c.rate && typeof c.rate === 'object') {
      out.rate = {};
      for (const ax of 'RPY') if (Number.isFinite(+c.rate[ax])) out.rate[ax] = clamp(+c.rate[ax], 150, 900);
    }
    if (Number.isFinite(+c.air) && +c.air > 0) out.air = clamp(+c.air, 0.2, 0.85);
    if (c.floor && typeof c.floor === 'object')
      for (const [k, v] of Object.entries(c.floor))
        if (typeof k === 'string' && k.length > 0 && k.length < 60 && Number.isFinite(+v) && +v > 0)
          out.floor[canonTrick(k)] = clamp(+v, 0, FLOOR_MAX);
    return out;
  }
  function setCommunity(c) {
    COMMUNITY = cleanCommunity(c);
    return COMMUNITY;
  }
  // ---- The trick library (pro-whooper-library/1, library/library.json, built by tools/library.js): real examples of each
  // trick as it was flown. The Tricktionary demo GIFs are the reference (the definition of the trick, weight 3); pilots'
  // confirmed tricks add how real pilots fly them (sloppy, big, small, slow), and calls pilots rejected are counter-examples.
  // A move is a signature: the rotation per axis, summed along the move and resampled to LIB_N points (each 25 Hz sample
  // keeps only its strongest axis, so a tilted camera in a GIF and a gyro in the sim read alike; each axis is turned so its
  // first big movement is positive, so left and right, forward and back read alike), plus how long it took. Two signatures
  // are compared by dynamic time warping, so a slow floaty version lines up with a snappy one.
  // Live it does two things: votes in the Watcher on every rule call (weight 2), and when the rules call nothing for a move
  // that closely matches examples of a trick, says "maybe <trick>?" (never scored; the pilot confirms it in review).
  const FEEL_KEYS = {
    weightFeel: [0.5, 1.5],
    dragFeel: [0.5, 2],
    washFeel: [0, 2],
    motorFeel: [0.5, 2],
    sagFeel: [0, 2],
    groundFeel: [0, 2]
  }; // see Drone.setParams
  const BUMP_LATE = 0.6; // s after a call in which a knock (BUMP_AFTER) still makes it a bump (the game applies it: ScoreKeeper.lateBump)
  const BUMP_AFTER = 1.5; // m/s: a knock this hard after a move's end, before its call, makes the call a BUMP (soft touches and landings do not)
  let LIBRARY = null;
  const MAYBE_NAMES = new Set(); // filled from OPEN_TRICKS and OBSTACLE_TRICKS below
  const LIB_N = 24,
    LIB_HZ = 25,
    LIB_ON = 90,
    LIB_QUIET = 0.35,
    LIB_WAIT = 2.5,
    LIB_THR = 0.3,
    LIB_GAP = 0.06;
  // up: the up.y of the quad at each sample (from the attitude; when missing, as in a GIF, it is integrated from the rotation
  // starting level). The signature carries it as u: [N] in hundredths: upright 100, knife-edge 0, upside-down -100.
  function libUps(seq) {
    let q = { w: 1, x: 0, y: 0, z: 0 };
    return seq.map(r => {
      const w = v3((r[1] || 0) * D2R, -(r[2] || 0) * D2R, -(r[0] || 0) * D2R),
        a = len(w);
      if (a > 1e-9) q = qnorm(qmul(q, qaxis(mul(w, 1 / a), a)));
      return qrot(q, v3(0, 1, 0)).y;
    });
  }
  function libSig(seq, hz = LIB_HZ, ups = null) {
    // seq: [[dR, dP, dY] degrees per sample] -> { d, c: [N*3], u: [N] } or null
    if (!Array.isArray(seq)) return null;
    if (!ups || ups.length !== seq.length) ups = libUps(seq);
    const dom = seq.map(r => {
      const a = r.map(v => (Number.isFinite(v) ? v : 0)),
        k = Math.abs(a[0]) >= Math.abs(a[1]) && Math.abs(a[0]) >= Math.abs(a[2]) ? 0 : Math.abs(a[1]) >= Math.abs(a[2]) ? 1 : 2,
        m = Math.hypot(a[0], a[1], a[2]),
        o = [0, 0, 0];
      o[k] = Math.sign(a[k]) * m;
      return o;
    });
    const act = dom.map(r => Math.abs(r[0] + r[1] + r[2]) * hz >= 60);
    let i0 = act.indexOf(true),
      i1 = act.lastIndexOf(true);
    if (i0 < 0) return null;
    const S = dom.slice(i0, i1 + 1),
      tot = S.reduce((a, r) => a + Math.abs(r[0]) + Math.abs(r[1]) + Math.abs(r[2]), 0);
    if (tot < 120) return null;
    const cum = [[0, 0, 0]];
    for (const r of S) {
      const l = cum[cum.length - 1];
      cum.push([l[0] + r[0], l[1] + r[1], l[2] + r[2]]);
    }
    for (let ax = 0; ax < 3; ax++) {
      const f = cum.find(c => Math.abs(c[ax]) >= 45);
      if (f && f[ax] < 0) for (const c of cum) c[ax] = -c[ax];
    }
    // U[k] = up.y after k samples of the move
    const U = [i0 > 0 ? ups[i0 - 1] : 1, ...ups.slice(i0, i1 + 1)],
      c = [],
      u = [];
    for (let i = 0; i < LIB_N; i++) {
      const x = (i / (LIB_N - 1)) * (cum.length - 1),
        j = Math.min(cum.length - 2, Math.floor(x)),
        f = x - j;
      for (let ax = 0; ax < 3; ax++) c.push(Math.round(cum[j][ax] + (cum[j + 1][ax] - cum[j][ax]) * f));
      const k = Math.min(U.length - 1, Math.round(x));
      u.push(Math.round(clamp(Number.isFinite(U[k]) ? U[k] : 1, -1, 1) * 100));
    }
    const o = { d: +(S.length / hz).toFixed(2), c, u };
    Object.defineProperty(o, 'span', { value: [i0, i1] });
    return o; // span: which samples were the move (not stored)
  }
  // Where the move went and what the hands did (2026-11-18): ps = the over / under / gap passes during the move in order
  // ('OU' a Matty, 'UOU' a powerloop, '' open air; null = not known, as for a GIF), k = the sticks: th = throttle at 8
  // points through the move (0-100), cmd = how much of the rotation had the stick on that axis pushed (0-100: a bump or a
  // tumble has the sticks centred). Both only count when both signatures have them.
  function libLev(a, b) {
    const m = a.length,
      n = b.length;
    if (!m || !n) return Math.max(m, n);
    let p = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i++) {
      const q = [i];
      for (let j = 1; j <= n; j++) q.push(Math.min(p[j] + 1, q[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)));
      p = q;
    }
    return p[n];
  }
  const ENV = typeof process !== 'undefined' && process.env ? process.env : {},
    LIB_XW = +(ENV.LIB_XW ?? 0.12),
    LIB_KW = +(ENV.LIB_KW ?? 0); // (Node tools may override; the browser has no process)   // sticks: recorded, but on the first 224 examples they told confirmed and rejected calls apart no better than chance (both ~99% commanded): weight 0 until they do
  function libExtra(a, b) {
    let e = 0;
    if (typeof a.ps === 'string' && typeof b.ps === 'string')
      e += LIB_XW * Math.min(1, libLev(a.ps, b.ps) / Math.max(1, a.ps.length, b.ps.length));
    if (a.k && b.k) {
      let th = 0;
      for (let i = 0; i < 8; i++) th += Math.abs(a.k.th[i] - b.k.th[i]);
      e += (LIB_KW * (th / 800 + Math.abs(a.k.cmd - b.k.cmd) / 100)) / 2;
    }
    return e;
  }
  function libDist(a, b) {
    const N = LIB_N,
      B = 5,
      D = [];
    for (let i = 0; i < N; i++) D.push(new Float64Array(N).fill(Infinity));
    const cost = (i, j) =>
      Math.hypot(a.c[i * 3] - b.c[j * 3], a.c[i * 3 + 1] - b.c[j * 3 + 1], a.c[i * 3 + 2] - b.c[j * 3 + 2]) / 360 +
      (a.u && b.u ? Math.abs(a.u[i] - b.u[j]) / 400 : 0); // upside-down vs upright: up to 0.5
    for (let i = 0; i < N; i++)
      for (let j = Math.max(0, i - B); j <= Math.min(N - 1, i + B); j++) {
        const k = cost(i, j);
        D[i][j] = k + (i || j ? Math.min(i ? D[i - 1][j] : Infinity, j ? D[i][j - 1] : Infinity, i && j ? D[i - 1][j - 1] : Infinity) : 0);
      }
    return D[N - 1][N - 1] / N + 0.15 * Math.min(1, Math.abs(Math.log(Math.max(0.05, a.d) / Math.max(0.05, b.d)))) + libExtra(a, b);
  }
  // ---- The learned witness (owner, 2026-11-21; tools/witness.py → community/witness.json): extra-trees trained on the library's
  // confirmed examples (with noisy copies of each), read here as plain arrays. For a move the rules called X it gives the share of
  // trees' votes for X: one more soft vote in the Watcher (`votes.learned`), only for the tricks it has shown it knows (`vote`)
  // and only when the model is marked `live` (not yet: see the Watcher), never a veto, never a namer. Absent (Node tests) = no vote. `witFeats` must match `feats` in tools/witness.py (test/witness.js).
  let WITNESS = null,
    WITNESS_SRC = null; // the model as given, so the game can hand the same one to its detector worker
  function setWitness(M) {
    WITNESS = null;
    WITNESS_SRC = null;
    if (
      !M ||
      M.format !== 'pro-whooper-witness/1' ||
      M.nf !== 116 ||
      !Array.isArray(M.classes) ||
      !Array.isArray(M.trees) ||
      M.trees.length > 400
    )
      return null;
    const K = M.classes.length,
      trees = [];
    for (const t of M.trees) {
      const n = t && Array.isArray(t.f) ? t.f.length : 0;
      if (!n || n > 20000 || !Array.isArray(t.t) || !Array.isArray(t.r) || !Array.isArray(t.v) || t.t.length !== n || t.r.length !== n)
        return null;
      for (let i = 0; i < n; i++) {
        const f = t.f[i],
          r = t.r[i];
        if (
          !Number.isInteger(f) ||
          !Number.isInteger(r) ||
          f >= M.nf ||
          (f >= 0 ? !(r > i && r < n && i + 1 < n && Number.isFinite(t.t[i])) : !(r >= 0 && r < t.v.length))
        )
          return null;
      } // children only ever lie further on: no loops
      if (
        !t.v.every(
          v =>
            Array.isArray(v) &&
            v.length % 2 === 0 &&
            v.length <= 8 &&
            v.every((x, j) => Number.isInteger(x) && x >= 0 && (j % 2 ? x <= 100 : x < K))
        )
      )
        return null;
      trees.push({ f: Int16Array.from(t.f), t: Float64Array.from(t.t), r: Int32Array.from(t.r), v: t.v });
    }
    WITNESS = {
      classes: M.classes.map(c => String(c).slice(0, 60)),
      vote: new Set((Array.isArray(M.vote) ? M.vote : []).map(String)),
      live: M.live === true,
      trees,
      stats: M.stats && typeof M.stats === 'object' ? M.stats : {},
      updated: String(M.updated || '').slice(0, 20)
    };
    WITNESS_SRC = M;
    return WITNESS;
  }
  function witFeats(sig) {
    const X = new Float64Array(116),
      c = sig.c,
      d = Math.max(+sig.d || 0.1, 0.1),
      u = sig.u && sig.u.length === LIB_N ? sig.u : null;
    let o = 0;
    for (let i = 0; i < 72; i++) X[o++] = c[i] / 360;
    let mn = 1,
      sum = 0,
      inv = 0;
    for (let i = 0; i < 24; i++) {
      const v = u ? u[i] / 100 : 1;
      X[o++] = v;
      mn = Math.min(mn, v);
      sum += v;
      if (v < -0.3) inv++;
    }
    X[o++] = Math.log(d);
    for (let a = 0; a < 3; a++) X[o++] = Math.abs(c[69 + a]) / 360;
    for (let a = 0; a < 3; a++) {
      let s = 0;
      for (let i = 1; i < 24; i++) s += Math.abs(c[i * 3 + a] - c[(i - 1) * 3 + a]);
      X[o++] = s / 360 / d;
    }
    X[o++] = mn;
    X[o++] = sum / 24;
    X[o++] = u ? u[23] / 100 : 1;
    X[o++] = inv / 24;
    if (typeof sig.ps === 'string') {
      const ps = sig.ps,
        cnt = ch => Math.min(ps.split(ch).length - 1, 3) / 3;
      X[o] = Math.min(ps.length, 6) / 6;
      X[o + 1] = cnt('U');
      X[o + 2] = cnt('O');
      X[o + 3] = cnt('G');
      const f = 'UOG'.indexOf(ps[0] || '?');
      if (f >= 0) X[o + 4 + f] = 1;
      X[o + 7] = ps.includes('OU') ? 1 : 0;
      X[o + 8] = ps.includes('UO') ? 1 : 0;
    }
    return X;
  }
  // the share of the trees' votes that go to `name` for this move (0-1), or null when the witness does not know that trick
  function witnessProb(sig, name) {
    const Wt = WITNESS;
    if (!Wt || !sig || !Array.isArray(sig.c) || sig.c.length !== 72) return null;
    const k = Wt.classes.indexOf(name);
    if (k < 0) return null;
    const X = witFeats(sig);
    let p = 0;
    for (const t of Wt.trees) {
      let i = 0;
      while (t.f[i] >= 0) i = X[t.f[i]] <= t.t[i] ? i + 1 : t.r[i];
      const v = t.v[t.r[i]];
      // a leaf keeps its four biggest classes as whole percents of the WHOLE leaf: read as they are (dividing by the kept ones' sum
      // read up to 9 % high once leaves held many small classes, 2026-12-06)
      for (let j = 0; j < v.length; j += 2) if (v[j] === k) p += v[j + 1] / 100;
    }
    return p / Wt.trees.length;
  }
  function libK(k) {
    return k && typeof k === 'object' && Array.isArray(k.th) && k.th.length === 8 && k.th.every(Number.isFinite) && Number.isFinite(+k.cmd)
      ? { th: k.th.map(v => clamp(Math.round(v), 0, 100)), cmd: clamp(Math.round(+k.cmd), 0, 100) }
      : null;
  }
  // A library example's motion (tools/library.js; the knowledge bot in maneuvers.js flies it): 25 Hz from just before the move
  // to just after, in a frame turned to the flight's own heading (forward = -z, as the body), so no map position travels:
  // f 'open' (origin = where it started) or 'obj' (origin = where it first crossed the object's over/under line; y is height
  // above the ground, un / ov the object's under / over heights then); x y z in cm, q the attitude's x y z ×1e4 (w ≥ 0), th
  // throttle 0-100. Untrusted input: every number is checked and clamped.
  function libMo(m) {
    if (!m || typeof m !== 'object' || (m.f !== 'open' && m.f !== 'obj')) return null;
    const n = Array.isArray(m.x) ? m.x.length : 0;
    if (n < 8 || n > 400) return null;
    const okA = (a, len, lim) => Array.isArray(a) && a.length === len && a.every(v => Number.isFinite(v) && Math.abs(v) <= lim);
    if (!okA(m.x, n, 1e5) || !okA(m.y, n, 1e5) || !okA(m.z, n, 1e5) || !okA(m.q, n * 3, 10001)) return null;
    const th = okA(m.th, n, 100) ? m.th.slice() : null,
      un = clamp(+m.un || 0, 0, 60),
      ov = clamp(+m.ov || 0, 0, 80);
    if (m.f === 'obj' && !(ov > un)) return null;
    const s = (v, n, re) => (typeof v === 'string' && v.length <= n && (!re || re.test(v)) ? v : null);
    const o = Array.isArray(m.o) && m.o.length === 3 && m.o.every(v => Number.isFinite(v) && Math.abs(v) <= 2000) ? m.o.slice() : null;
    return {
      f: m.f,
      n,
      x: m.x.slice(),
      y: m.y.slice(),
      z: m.z.slice(),
      q: m.q.slice(),
      th,
      un,
      ov,
      hz: 25,
      ct: clamp(m.ct == null || isNaN(+m.ct) ? 20 : +m.ct, -10, 60),
      hit: m.hit === 1,
      map: s(m.map, 24, /^[a-z0-9_-]+$/),
      o,
      yaw: o && Number.isFinite(m.yaw) ? clamp(+m.yaw, -7, 7) : null,
      on: s(m.on, 60),
      by: s(m.by, 30),
      at: s(m.at, 30, /^[0-9T:.\-Z+]+$/),
      t: Number.isFinite(m.t) ? clamp(+m.t, 0, 3600) : null
    }; // where / when / who: shown to the judge (always escaped)
  }
  function setLibrary(L) {
    if (!L || L.format !== 'pro-whooper-library/1' || !Array.isArray(L.examples)) {
      LIBRARY = null;
      return null;
    }
    const ex = [],
      by = {};
    for (const e of L.examples.slice(0, 5000)) {
      if (
        !e ||
        typeof e.t !== 'string' ||
        e.t.length > 60 ||
        !Array.isArray(e.c) ||
        e.c.length !== LIB_N * 3 ||
        !e.c.every(Number.isFinite) ||
        !(+e.d > 0)
      )
        continue;
      const x = {
        t: canonTrick(e.t),
        d: clamp(+e.d, 0.05, 12),
        c: e.c.map(v => clamp(Math.round(v), -5000, 5000)),
        u: Array.isArray(e.u) && e.u.length === LIB_N && e.u.every(Number.isFinite) ? e.u.map(v => clamp(Math.round(v), -100, 100)) : null,
        custom: !!e.x,
        w: clamp(+e.w || 1, 0.1, 5),
        s: e.s === 'demo' ? 'demo' : e.s === 'reviewer' ? 'reviewer' : 'pilot',
        neg: !!e.neg,
        p: String(e.p ?? '').slice(0, 12),
        obs: !!e.obs,
        ps: typeof e.ps === 'string' && /^[OUG]{0,8}$/.test(e.ps) ? e.ps : null,
        k: libK(e.k),
        mo: libMo(e.mo)
      };
      ex.push(x);
      const b = by[x.t] || (by[x.t] = { pos: 0, neg: 0, demo: false, pilots: new Set(), dur: [] });
      if (x.neg) b.neg++;
      else {
        b.pos++;
        if (x.s === 'demo') b.demo = true;
        else b.pilots.add(x.p);
        b.dur.push(x.d);
      }
    }
    for (const [k, b] of Object.entries(by)) {
      b.dur.sort((p, q) => p - q);
      b.trusted = b.demo || b.pilots.size >= 2;
      // only tricks the rotation itself defines are said as maybes (tap, stall, wall, pole and dive tricks need what the rules see)
      b.sayable = MAYBE_NAMES.has(k) || ex.some(x => x.t === k && x.custom);
    }
    LIBRARY = { ex, by, stats: L.stats && typeof L.stats === 'object' ? L.stats : {}, updated: String(L.updated || '').slice(0, 20) };
    return LIBRARY;
  }
  // distances from a signature to each trick: the nearest example of it (a demo counts a little closer: it is the definition)
  // and the nearest counter-example. Sorted, best first.
  function libMatch(sig, only) {
    if (!LIBRARY || !sig) return [];
    const best = {};
    for (const e of LIBRARY.ex) {
      if (only && e.t !== only) continue;
      const dd = libDist(sig, e) * (e.s === 'demo' ? 0.85 : 1),
        b = best[e.t] || (best[e.t] = { name: e.t, pos: Infinity, neg: Infinity, demo: false });
      if (e.neg) b.neg = Math.min(b.neg, dd);
      else if (dd < b.pos) {
        b.pos = dd;
        b.demo = e.s === 'demo';
      }
    }
    return Object.values(best)
      .filter(b => b.pos < Infinity)
      .sort((a, b) => a.pos - b.pos);
  }
  // ---- Names other pilots will see (owner, 2026-11-23: "we need to have a way to censor bad names"): trick challenge names and the
  // names of the pilots who post them. A word list, caught through l33t-speak (0 1 3 4 5 7 @ $ …), accents, spacing and dots between
  // letters, and stretched letters. BAD_SUB is matched anywhere in the name with every letter run squashed to one ("fuuuck"); BAD_WORD
  // only as a whole word (with runs of three or more cut to two, a plural s dropped, and spaced-out single letters joined), because
  // those letters turn up inside ordinary words (cocoon, grape, torpedo). tools/dropoff-worker.mjs keeps an identical copy (the relay
  // checks again): test/challenges.js holds the two to the same answers.
  const BAD_SUB = [
    'fuck',
    'fuk',
    'fvck',
    'pusy',
    'shit',
    'cunt',
    'niger',
    'niga',
    'fagot',
    'bitch',
    'whore',
    'slut',
    'penis',
    'vagina',
    'dick',
    'puss',
    'retard',
    'nazi',
    'hitler',
    'jiz',
    'boob',
    'wank',
    'twat',
    'bastard',
    'molest',
    'incest',
    'milf',
    'dildo',
    'hentai',
    'porn',
    'cumshot',
    'blowjob',
    'handjob',
    'motherf',
    'asshol',
    'arsehol',
    'killyourself',
    'pedophil',
    'paedophil',
    'tranie',
    'beaner',
    'wetback',
    'raghead',
    'towelhead',
    'chingchong',
    'golliwog',
    'jigaboo',
    'kike',
    'shemale',
    'skank',
    'clit',
    'scrotum',
    'testicl',
    'orgasm',
    'ejacul',
    'horny',
    'sperm',
    'faggot',
    'dyke',
    'spunk',
    'bollock',
    'tosser',
    'bellend'
  ];
  const BAD_WORD = [
    'ass',
    'arse',
    'cum',
    'cock',
    'cocks',
    'tit',
    'tits',
    'titty',
    'anal',
    'anus',
    'rape',
    'raped',
    'raping',
    'rapist',
    'sex',
    'sexy',
    'fap',
    'fag',
    'fags',
    'fck',
    'kys',
    'coon',
    'spic',
    'chink',
    'gook',
    'negro',
    'heil',
    'kkk',
    'pedo',
    'paedo',
    'prick',
    'tranny',
    'homo',
    'lesbo',
    'hoe',
    'hoes',
    'piss',
    'jerkoff',
    'wtf',
    'stfu',
    'gfy',
    'nig',
    'jap',
    'dago',
    'wop',
    'gyp',
    'isis',
    'sieg',
    'zieg',
    'lynch',
    'boner',
    'bj',
    'hj',
    'xxx',
    'tard',
    'thot',
    'incel',
    'poon',
    'muff',
    'nonce',
    'nude',
    'naked',
    'semen',
    'pubic',
    'erection'
  ];
  const L33T = {
    '0': 'o',
    '1': 'i',
    '!': 'i',
    '|': 'i',
    '3': 'e',
    '4': 'a',
    '@': 'a',
    '5': 's',
    '$': 's',
    '7': 't',
    '+': 't',
    '8': 'b',
    '9': 'g',
    '6': 'g',
    '2': 'z',
    '(': 'c',
    '¢': 'c',
    '€': 'e',
    '£': 'l'
  };
  const BAD_SUB_SQ = BAD_SUB.filter(w => !/(.)\1/.test(w)),
    BAD_WORD_SET = new Set(BAD_WORD); // a pattern with a double letter is only matched unsquashed (puss / push, boob / bob)
  // The review queue's "needs a second pilot" rows (owner, 2026-11-29: Rod's first-ever labels of new tricks never reached other
  // pilots: his own label covered the moment, so it counted as answered). Labels are the Flight desk's spans [a, b, judge, trick, by];
  // `pilotsOf` = trick -> Set of the people (lower case) who have labelled it anywhere loaded. A span is a row when it names a trick
  // (not "not a trick"), fewer than SECOND_PILOTS people have labelled that trick at all, it is somebody else's (not the viewer's),
  // and nobody else said anything at that moment. One row per trick and moment.
  const SECOND_PILOTS = 2;
  function secondPilotSpans(spans, pilotsOf, me, near) {
    const lc = x =>
        String(x == null ? '' : x)
          .trim()
          .toLowerCase(),
      seen = new Set(),
      out = [];
    for (const T of spans || []) {
      if (!Array.isArray(T) || !T[3] || T[3] === 'not a trick' || !Number.isFinite(+T[1])) continue;
      const by = lc(T[4]);
      if (!by || by === lc(me)) continue;
      const ps = pilotsOf && (pilotsOf[canonTrick(T[3])] || pilotsOf[T[3]]); // old names (Invert Rewind) are the same trick
      if (ps && ps.size >= SECOND_PILOTS) continue;
      if (spans.some(U => U !== T && Array.isArray(U) && lc(U[4]) !== by && near(+T[1], U))) continue;
      const k = canonTrick(T[3]) + '|' + Math.round(+T[1]);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(T);
    }
    return out;
  }
  // More review queue rows (owner, 2026-11-29: "1, 2 and 3"): moments where pilots' answers differ (an even split counts for nothing until
  // someone breaks it) and moments exactly two people agree on (a third makes them count in full: CONFIRM 3 in tools/evidence.js). Spans
  // as in secondPilotSpans; each person's last answer at a moment counts; a moment the viewer has answered is never asked again.
  function queueMoments(spans, me, near) {
    const lc = x =>
        String(x == null ? '' : x)
          .trim()
          .toLowerCase(),
      moments = [],
      out = { disagree: [], short: [] };
    const L = (spans || []).filter(T => Array.isArray(T) && T[3] && Number.isFinite(+T[1])).sort((x, y) => +x[1] - +y[1]);
    for (const T of L) {
      const m = moments.find(m => near(+T[1], m.first));
      if (m) m.items.push(T);
      else moments.push({ first: T, items: [T] });
    }
    for (const m of moments) {
      const say = new Map();
      for (const T of m.items)
        if (lc(T[4])) say.set(lc(T[4]), { by: String(T[4]), what: T[3] === 'not a trick' ? 'not a trick' : canonTrick(T[3]) });
      if (say.size < 2 || say.has(lc(me))) continue;
      const answers = new Set([...say.values()].map(x => x.what)),
        row = {
          t: Math.max(...m.items.map(T => +T[1])),
          a: Math.min(...m.items.map(T => +T[0])),
          b: Math.max(...m.items.map(T => +T[1])),
          answers: [...answers],
          who: [...say.values()]
        };
      if (answers.size >= 2) out.disagree.push(row);
      else if (say.size === 2) out.short.push(row);
    }
    return out;
  }
  function badName(v) {
    const low = String(v == null ? '' : v)
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[0-9!|@$+(¢€£]/g, c => L33T[c] || c);
    const raw = low.split(/[^a-z]+/).filter(Boolean),
      words = []; // spaced-out letters (f u c k, s.e.x) are joined into one word
    for (let i = 0; i < raw.length; i++) {
      if (raw[i].length === 1) {
        let j = i,
          w = '';
        while (j < raw.length && raw[j].length === 1) w += raw[j++];
        if (w.length > 1) {
          words.push(w);
          i = j - 1;
          continue;
        }
      }
      words.push(raw[i]);
    }
    for (const w0 of words) {
      const sq = w0.replace(/(.)\1+/g, '$1'),
        w = w0.replace(/(.)\1{2,}/g, '$1$1'); // inside one word only: "Push It" is not a swear
      if (BAD_SUB_SQ.some(b => sq.includes(b)) || BAD_SUB.some(b => w.includes(b))) return true;
      for (const x of [w0, w, sq, w.replace(/e?s$/, ''), w.replace(/s$/, '')]) if (x && BAD_WORD_SET.has(x)) return true;
    }
    return false;
  }
  // the pilot's own profile over the community's: each loosening knob takes the looser value; the rest is the pilot's
  function mergeProfiles(c, p) {
    if (!c) return p || null;
    const o = p ? JSON.parse(JSON.stringify(p)) : {},
      L = o.learn || {};
    o.learn = {
      ...L,
      tol: Math.max(+L.tol || 0, c.learn.tol),
      rev: Math.max(+L.rev || 0, c.learn.rev),
      crossBack: Math.max(+L.crossBack || 0, c.learn.crossBack)
    };
    if (c.rate) {
      o.rate = { ...(o.rate || {}) };
      for (const ax of 'RPY') if (c.rate[ax]) o.rate[ax] = o.rate[ax] ? Math.min(o.rate[ax], c.rate[ax]) : c.rate[ax];
    }
    if (c.air) o.air = Math.max(o.air || 0, c.air);
    return o;
  }
  const DRT_SPLIT_T = 1.0,
    DRT_SPLIT_R = 300,
    DRT_SPLIT_MIN = 540; // a trippy turning into a DRT: this much roll within this long
  const DRT_ROLL = 1.8,
    DRT_SPAN = 120,
    DRT_RATE = 150,
    DRT_HOLD = 1.5,
    DRT_STILL = 2.5,
    DRT_BACK = 150; // Double Rolling Trippy: roll per degree round the pole; how much of the trippy; rolling fast (deg/s) in the look (s) keeps the lap alive this long still / this far back
  const STICK_ON = 0.08,
    TRIPPY_FLAT = 0.8,
    LOCK_ANG = 50; // a stick counts as pushed; how upright a sticks-opposed trippy may be flown; 'locked in' = the pole within this of the camera's line, in the top half
  const SPLIT_DROP = 0.6; // m an open-air Split-S comes out below where its half roll began (was 1.0: birdy's tight ones on a 47 deg camera drop 0.7-0.9 m)
  // high camera angles (owner, 2026-12-08, birdy's 47 deg camera): such a pilot cruises with the nose 50-60 deg down, so the body reads up.y
  // ~0.5 while the picture is level, and after a Split S's pull the quad drifts on backward the old way for up to a second before the thrust
  // (mostly forward on that camera) turns it round: the open Split S waits SPLIT_WAIT for the travel to come round
  const SPLIT_WAIT = 1.8; // s after the pull ends
  const SPLIT_LEVEL = 140; // deg of nose-down pitch after an open Split S's pull that is only levelling out to fly away
  const CAM_ROLL_TILT = 25; // deg of camera tilt from which a yaw riding inside a roll is read as part of it
  const POWER_ROLL_TURN = [250, 460],
    POWER_ROLL_LOOP = [280, 480],
    POWER_ROLL_VIEW_MIN = 150;
  const POWER_ROLL_SPAN = 4.5,
    IMMEL_PITCH = [100, 260], // an Immelmann read from the attitude (bob, 2026-12-12): the half loop's pitch from the pass under to the pass over
    IMMEL_ROLL = [130, 240], // its half roll about the camera's line of sight
    IMMEL_SPAN = 2.5, // s from the pass under to the pass over
    POWER_ROLL_OVER = new Set(['Immelmann', 'Split S', "Rubik's Cube", 'Roll']); // s from the first pass under to the last; what a Power Roll replaces
  // Grading a move by its whole shape (moveRead): the turn round the line of sight and the pitch each is made of, in degrees
  const EXEC_SHAPE = {
      'Split S': { turn: 180, pitch: 180 },
      "Rubik's Cube": { turn: 360, pitch: -360, either: true }, // either: the flip may go forward or back, as long as it keeps going
      'Juicy Flick': { turn: 180, pitch: -180 },
      'Half Matty': { turn: 180, pitch: -180, either: true },
      'Matty Twister': { turn: 360, pitch: -360 },
      'Power Roll': { turn: 360, pitch: 360 },
      Immelmann: { turn: 180, pitch: 180 },
      'True Barani': { all: 540 } // flown several ways round (the book's flick, a rolled one), each with a yaw on its back: only its turning in all is told
    },
    EXEC_QUIET = 30, // deg/s: slower than this in the middle of a move is hesitating (a slow turn that keeps going is not: bob's clip of his own Split S)
    EXEC_SHORT = 0.72, // the least of the shape's whole turning that is not cut short
    EXEC_OVER = 40, // deg past the shape on either part before it is turned too far
    EXEC_BACK = 30, // deg of turning the wrong way that any hand makes
    EXEC_UNDO = 0.6; // % off for each degree past it
  const SPLIT_LOOK = 4; // s from the half roll's start to the pass under (the attitude Split-S)
  // Split S read from what the camera sees (owner, 2026-12-09: "with higher camera angle, it's less about the position of the drone, and more
  // about what's happening on the screen"): the picture rolls upside down (SV_ROLL deg about the camera's line of sight), the view swings
  // down through the ground (SV_DOWN) without looking up at the sky (SV_SKY), and the picture comes upright again looking the other way,
  // flying forward and lower. No token pattern: on a tilted camera the half roll leaks into yaw and the pull reads short (the nose was
  // already down in the cruise), so the gyro's split is what varies, while the picture does the same thing at any camera angle
  const SV_ROLL = 100,
    SV_SKY = 0.6,
    SV_NOSE = 0.35,
    SV_ON = 200,
    SV_DOWN = -0.5,
    SV_PULL = 60,
    SV_HOLD = 3.5,
    SV_LATE = 1.2,
    SV_LATE_OVER = 3,
    SV_SPIN = 150,
    SV_ROLL_MAX = 280;
  // readings of a Split S's pieces that wait while one is under way, and that it replaces
  const SV_OVER = new Set([
    'Roll',
    'Flip',
    'Yaw Spin',
    'Powerloop',
    'Whiplash',
    'Juicy Flick',
    'Inverted Yaw Spin',
    'Cube Eject',
    'Eject Roll',
    'Snapback',
    'Immelmann',
    'Orbits',
    'Stellar Eject Roll',
    'Vanny Roll'
  ]);
  // Rubik's Cube by the picture (owner, 2026-12-09: "let's use the same logic to test against rubik's cubes"): the picture goes upside down
  // by a pitch (CV_PITCH, little roll about the line of sight), rolls CV_ROLL_MIN..CV_ROLL_MAX round the line of sight while it is over,
  // and comes upright by a pitch the same way (CV_OUT); the whole move CV_MAX at most. Gyro splits vary with the camera angle, this does not
  const CV_PITCH = 80,
    CV_IN_ROLL = 70,
    CV_ROLL_MIN = 200,
    CV_ROLL_MAX = 500,
    CV_OUT = 45,
    CV_TOTAL = 250,
    CV_MAX = 3.5,
    CV_LATE = 1.2,
    CV_UP_WAIT = 0.5;
  // readings of a Rubik's Cube's pieces (and look-alikes the gyro makes of it) that wait while one may be under way, and that it replaces
  const CV_OVER = new Set([
    'Roll',
    'Flip',
    'Double Flip',
    'Double Roll',
    'Juicy Flick',
    'Snapback',
    'Inverted Rewind',
    'Eject Roll',
    'Stellar Eject Roll',
    'Cube Eject',
    'Split S',
    'Immelmann',
    'Vanny Roll'
  ]);
  // Juicy Flick by the picture (bob, 2026-12-13: "Juicy it up"): over onto its back by a forward pitch (JV_PITCH, little roll about the line
  // of sight), then a half roll about the line of sight (JV_ROLL) back to the picture upright, within JV_MAX; the roll then stops or the
  // quad flips on by pitch (a cube's roll carries on: JV_CUBE x as much roll as pitch in the JV_AFTER after). Pilots' flicks and half rolls
  // read 115-150 deg each on the gyro (the table wants 130+ for both), and at high cameras the cube's reading took the flick
  const JV_PITCH = 80,
    JV_IN_ROLL = 70,
    JV_ROLL = [90, 260],
    JV_MAX = 1.6,
    JV_AFTER = 0.5,
    JV_CUBE = 0.9,
    JV_GO = 90,
    JV_RATE = 300; // deg/s of pitch at least on the way over: a flick (a slow pitch down is no flick)
  const JV_OVER = new Set([
    'Roll',
    'Flip',
    'Split S',
    'Snapback',
    'Inverted Rewind',
    'Eject Roll',
    'Stellar Eject Roll',
    "Rubik's Cube",
    'Immelmann',
    'Vanny Roll'
  ]);
  // Half Matty by the picture (bob, 2026-12-13: his Half Mattys on House of Giants, "that kinda half matty should be called as well"): a half
  // roll about the line of sight onto its back (HM_ROLL, little pitch), then a forward pitch (HM_PITCH, little more roll) back to the
  // picture upright, within HM_MAX, coming out flying backward (HM_BACK) the other way to how it faced. Named on an object passed under
  // from the roll to HM_UNDER after, else open air (like open-air Mattys and Split S). Pilots' half rolls read as a Roll when the flip out
  // measured ~70 deg of pitch (the revolution witness joined them).
  const HM_ROLL = 90,
    HM_IN_PITCH = 70,
    HM_PITCH = 70,
    HM_OUT_ROLL = 70,
    HM_MAX = 3,
    HM_BACK = 0.3,
    HM_UNDER = 1.5,
    HM_WAIT = 0.4,
    HM_UP = 0.25,
    HM_SKIM = 1; // m over the top of an object at most, for a pass over it to be a missed pass under
  const HM_OVER = new Set([
    'Roll',
    'Flip',
    'Split S',
    'Snapback',
    'Inverted Rewind',
    'Eject Roll',
    'Stellar Eject Roll',
    'Juicy Flick',
    'Half Matty'
  ]);
  // Trippy Spin by the picture (owner, 2026-12-09: "move on to trippies"; birdy's 47 deg camera): looking up (the camera's line of sight
  // TV_UP or more above level), the picture turning round its centre one way (TV_SHARE of all the turning is about the line of sight, at
  // TV_RATE deg/s or more, gaps under TV_GAP), with roll and yaw pushed opposite ways where sticks are recorded ("wonky nips"; a yaw spin
  // with the nose up has yaw alone). A lap is TV_LAP of the picture's turning. The orbit code still judges trippies round a pole held in
  // the top of the picture; this reads the high-camera one that circles looking up past the object
  const TV_UP = 0.7,
    TV_SHARE = 0.85,
    TV_RATE = 90,
    TV_GAP = 0.6,
    TV_LAP = 320,
    TV_STICK = 0.4,
    TV_HOLD = 6,
    TV_NEAR = 2;
  // readings of a camera-view trippy's pieces that wait while one is turning, and that it replaces
  const TV_OVER = new Set(['Roll', 'Double Roll', 'Yaw Spin', 'Vanny Roll', 'Inverted Yaw Spin', 'Snapback', 'Juicy Flick', 'Flip']);
  let TOL_X = 0; // extra angle tolerance learned for this pilot (set by the detector each step; see learnFromLabels)
  function matchTokens(pat, toks) {
    if (pat.length !== toks.length) return null;
    const vars = {};
    let err = 0;
    for (let i = 0; i < pat.length; i++) {
      const p = pat[i],
        t = toks[i];
      if (p.ax !== t.ax) return null;
      if (p.inv && !t.inv) return null;
      const tol = (p.loose ? 95 : 50) + TOL_X;
      if (Math.abs(t.raw - p.deg) > tol) return null;
      err += Math.max(0, Math.abs(t.raw - p.deg) - (p.loose ? 55 : 0)) / p.deg;
      if (p.dir === '+' && t.dir !== 1) return null;
      if (p.dir === '-' && t.dir !== -1) return null;
      if (p.dir !== '*' && p.dir !== '+' && p.dir !== '-') {
        const neg = p.dir[0] === '-',
          v = neg ? p.dir[1] : p.dir;
        const want = neg ? -1 : 1;
        if (vars[v] === undefined) vars[v] = t.dir * want;
        else if (vars[v] * want !== t.dir) return null;
      }
    }
    if (vars.a !== undefined && vars.b !== undefined && vars.a === vars.b && pat.some(p => p.dir.includes('b'))) {
      // a and b must differ only when both used as separate vars
    }
    return { err: err / pat.length };
  }

  // crossing requirement strings: 'UOU' 'OU' 'UO' 'U' 'O' with alternating direction rules
  const OBSTACLE_NAMES = new Set(); // filled below from OBSTACLE_TRICKS (the library's obstacle check)
  const OBSTACLE_TRICKS = [
    { name: 'Powerloop', pats: ['P+~360'], cross: 'UOU', end: 'fwd' },
    { name: 'Power Flip', pats: ['P+~720'], cross: 'UOU', end: 'fwd' },
    { name: 'Reversed Power Flip', pats: ['P+180 P-360 P+180'], cross: 'UOU', end: 'fwd' },
    { name: 'Power Roll', pats: ['P+180 Ra360 P+180'], cross: 'UOU', end: 'fwd' },
    { name: 'Inverted 360 Powerloop', pats: ['P+180 Ya360i P+180'], cross: 'UOU', end: 'fwd' },
    { name: 'Barani', pats: ['P+~180 Ya180i P+~180', 'P+~180 Ya180i P-~180'], cross: 'UOU', end: 'back' },
    // as pilots really fly it (shared flight, 2026-11-17): half loop up IN FRONT of the object (no pass under first), half
    // yaw upside-down over it (~140°), then a sloppy Matty (~265°, often read as two pieces) out under it flying backward
    { name: 'Barani', pats: ['P+~180 Ya180i P-~180', 'P+~180 Ya180i P+~180'], cross: 'OU', end: 'back' },
    { name: 'Rollani', pats: ['P+180 Ya180i Rb360 P*180'], cross: 'UOU', end: 'back' },
    { name: 'Flipani', pats: ['P+180 Ya180i P-540', 'P+180 Ya180i P-360 P+180'], cross: 'UOU', end: 'back' },
    { name: 'Immelmann', pats: ['P+180 Ra180'], cross: 'UO' },
    { name: 'Matty Flip', pats: ['P-~360'], end: 'back', cross: 'OU' },
    { name: 'Anti Matty', pats: ['P+~360'], cross: 'OU', end: 'back' },
    { name: 'Power Matty', pats: ['P-~720'], cross: 'OU', end: 'back' },
    // demo GIF pitches down ~45–90° before the roll, leaving ~270–315° for the Matty after it
    { name: 'Matty Twister', pats: ['Ra360 P-~360', 'P-~90 Ra360 P-~270'], cross: 'OU', end: 'back' },
    { name: 'Matty Roll', pats: ['P-270 Ra360 P-90', 'P-270 Ra360'], cross: 'OU', end: 'back' },
    { name: 'Matty 360', pats: ['P-~180 Ya360 P-~180', 'P-~270 Ya360'], cross: 'OU', end: 'back' },
    { name: 'Split S', pats: ['Ra180 P+~180', 'Ra~180 P+~180'], cross: 'OU', end: 'fwd' },
    { name: '540 Split S', pats: ['Ra540 P+180'], cross: 'OU', end: 'fwd' },
    { name: 'Splitback', pats: ['Ra180 P+~540'], cross: 'OU', end: 'fwd' },
    { name: 'Split Yaw', pats: ['Ra180 P+~90 Yb180', 'Ra180 Yb180 P+~90'], cross: 'OU', end: 'back' },
    // pilot feedback: needs to be detected better. The second half of a Matty is anything from ~100 to ~250 of pitch, the end often floaty
    { name: 'Half Matty', pats: ['Ra180 P*~180'], cross: 'U', end: 'back' },
    { name: '540 Half Matty', pats: ['Ra540 P*~180'], cross: 'U', end: 'back' },
    { name: 'Forani', pats: ['P-180 Ya180i P*180'], cross: 'U', end: 'back' },
    // pilot feedback: far too many false Snapbacks. TPW: pass UNDER first, then pitch back to inverted and roll 180, tracking the object
    { name: 'Snapback', pats: ['P+180 Ra180'], cross: 'U', passFirst: true }, // the Watcher checks the rest (under first, tracking, no loop)
    { name: 'Blind Loop', pats: ['Ya180 P+360'], cross: 'OU' },
    // ---- phase 2 (rules from the TPW descriptions; marked draft until confirmed with pilot examples)
    // demo GIF: the loop comes all the way round to level on the start side, hovers ~1.3 s, then Split-S back over and under
    {
      name: 'Power Split',
      pats: ['P+~180 Ra180 P+~180', 'P+~270 Ra180 P+~180', 'P+~360 Ra180 P+~180'],
      cross: 'UOOU',
      pauseOK: 2.0,
      draft: true
    },
    { name: 'Power Swap', pats: ['P+~180 Ra180 P-180'], cross: 'UOU', end: 'back', draft: true },
    // demo GIF: loop round to level on the start side (no pass back under), hover ~0.7 s, Matty back over and under
    {
      name: 'Power Switch',
      pats: ['P+~180 P-~360', 'P+~270 P-~270', 'P+~180 P-~270', 'P+~360 P-~360', 'P+~360 P-~270'],
      cross: 'UOOU',
      end: 'back',
      pauseOK: 1.6,
      draft: true
    },
    { name: 'Immelloop', pats: ['P+~180 Ra180', 'P+~180 Ra180 P+~90'], cross: 'UOU', end: 'back', draft: true },
    { name: 'Immelmatt', pats: ['P+~180 Ra180 P-~270'], cross: 'UOU', end: 'back', draft: true },
    { name: 'Half Mavvy', pats: ['Ra180 P*~180'], cross: 'UOU', end: 'back', draft: true },
    { name: "Mavik's Loop", pats: ['P-~180 R*360 P-~180', 'P-~180 R*360 P+~180'], cross: 'UOU', draft: true },
    { name: 'Mavani', pats: ['P-~180 Ya180i P*~180'], cross: 'UOU', end: 'back', draft: true },
    { name: 'Donkey Loop', pats: ['P-~180 Ya360i P*~180'], cross: 'UOU', draft: true },
    { name: 'Mavvelmann', pats: ['P-~180 Ra180'], cross: 'UO', draft: true },
    {
      name: 'Split Stall Matty Rewind',
      pats: ['Ra180 P-~270', 'Ra180 P+~90 P-~270', 'Ra180 P-~360'],
      cross: 'OU',
      end: 'back',
      draft: true
    },
    { name: 'Maverick Tap Rewind', pats: ['P-~360', 'P-~90 P-~270'], cross: 'UOU', end: 'back', tap: { face: 'bottom' }, draft: true },
    {
      name: 'Power Switch Tap',
      pats: ['P+~180 P-~270', 'P+~270 P-~180', 'P+~180 P-~360'],
      cross: 'UOU',
      end: 'back',
      tap: { face: 'bottom' },
      draft: true
    },
    { name: 'True Barani', pats: ['P-180 Ya180i P+180'], cross: 'OU', end: 'fwd' } // demo GIF unclear (see tricktionary-reference.md)
  ];
  for (const T of OBSTACLE_TRICKS) {
    OBSTACLE_NAMES.add(T.name);
    MAYBE_NAMES.add(T.name);
  }
  const OPEN_TRICKS = [
    // prowhooper.com (text + demo GIFs) has these the other way round from the spreadsheet; the site wins. Same points.
    // pilots' corrections (2026-11-22, 3 pilots): the roll runs long (~420-440°) and the flip out comes up short (~105-140°)
    // birdy on a 47 deg camera (owner's labels, 2026-12-08): the flip out blends into the roll's end and reads 200-300
    { name: "Rubik's Cube", pats: ['Pa180 R*360 Pa180', 'Pa180 R*~360 Pa~180', 'Pa180 R*~360 Pa~270'] },
    { name: "Cubik's Rube", pats: ['Ra180 P*360 Ra180'] },
    // pilot feedback: sloppy reps (~300-330 of spin) are normal and should count; the grade reflects the error
    // (the half flip in/out is loose: with the camera tilted the nose ends up short of, or past, a clean 180)
    { name: 'Inverted Yaw Spin', pats: ['Pa~180 Y*~360i Pa~180', 'Ra180 Y*~360i Ra180', 'Pa~180 Y*~360i R*180', 'Ra180 Y*~360i P*~180'] },
    { name: 'Vanny Roll', pats: ['Ya180 R*360 Ya180'] },
    { name: 'Double Flip', pats: ['P*720'] },
    { name: 'Double Roll', pats: ['R*720'] },
    // pilot: needs better detection. The roll often blends into the end of the flick (the roll splits the pitch token)
    // owner, 2026-11-20: a Juicy Flick followed by a forward double roll: the flick's 180 roll runs on two more turns (2½ rolls in
    // all, one way), or the double roll comes after a breath; the flick may still blend into the roll
    { name: 'Juicy Tornado', pats: ['P-180 R*~900', 'P-180 Ra~180 Ra~720', 'P-~135 R*~900 P-~45'] },
    { name: 'Juicy Flick', pats: ['P-180 R*180', 'P-~135 R*180 P-~45'] },
    { name: 'Inverted Rewind', pats: ['Ra180 R-a180', 'Pa180 P-a180'] },
    { name: 'Flip', pats: ['P*360'] },
    { name: 'Roll', pats: ['R*360'] },
    { name: 'Yaw Spin', pats: ['Y*~360'] } // loose (265-455): pilots' spins run short or long (bob, 2026-12-13)
  ];
  // rotation patterns that also need a situation: a tap, a stall, a rewind, a climb, tracking an object…
  for (const T of OPEN_TRICKS) MAYBE_NAMES.add(T.name);
  const CONTEXT_TRICKS = [
    { name: 'Roll Tap', pats: ['R*~360', 'R*~270'], req: { tap: { face: 'bottom', surface: 'wall' } }, draft: true },
    {
      name: 'Loop Tap',
      pats: ['R*~90 P+~180', 'R*~90 P+~270', 'P+~90 R*~90 P+~180'],
      req: { tap: { face: 'bottom', surface: 'wall' } },
      draft: true
    },
    { name: 'Ceiling Tap', pats: ['P+~180', 'P+~270'], req: { tap: { face: 'bottom', surface: 'ceiling' } } },
    {
      name: 'Downtown Tap',
      pats: ['R*~180 P-~360', 'R*~180 P+~90 P-~360', 'R*~180 P-~270'],
      req: { tap: { face: 'any', surface: 'any' } },
      draft: true
    },
    // demo GIF: ascends in front of an indoor cube (~1 m), not a tall object
    // owner, 2026-11-23 (after the audit of prowhooper.com): an Eject Roll needs no gap (a climb in front of an object, as the site says);
    // flown up and out of a square opening that lies flat (the top of a cube) it is a Cube Eject. `flatGap`: true = any flat gap,
    // 'square' = its sides within 30 % of each other, 'down' = crossed going down
    { name: 'Cube Eject', pats: ['P-~180 R*~360'], req: { climbBefore: true, flatGap: 'square' }, draft: true },
    { name: 'Eject Roll', pats: ['P-~180 R*~360'], req: { climbBefore: true, nearTall: 0.8, notFlatGap: 'square' }, draft: true },
    {
      name: 'Loop to Matty',
      pats: ['P+~180 P-~180', 'P+~180 P-~270', 'P+~180 P-~360'],
      req: { flatGap: 'down', endBack: true, cube: true },
      draft: true
    },
    {
      name: 'Stellar Eject Roll',
      pats: ['P-~180 R*~360 P-~180', 'P-~180 R*~360 P-~270'],
      // the site: "fly away backward": 0.7 s of it after the flip out, else it is a Rubik's Cube (birdy's drift backward for a moment as
      // the flip out ends and then fly on forward; owner's labels, 2026-12-08)
      req: { climbBefore: true, endBack: true, backAway: "Rubik's Cube", backSpan: 0.7 },
      draft: true
    },
    // demos (Tricktionary): stall rewinds done next to the pilot (~1.8 m) and an indoor staircase; only plain Stall Rewind asks for 10 ft
    { name: 'Stall Flip Rewind', pats: ['P*~360'], req: { stallIn: true, nearTall: 1.5, backAway: 'Flip' }, draft: true },
    { name: 'Stall 360 Rewind', pats: ['R*~360'], req: { stallIn: true, nearTall: 1.5, backAway: 'Roll' }, draft: true },
    // TPW: a SEGMENTED front flip at the stall beside an object. A continuous Matty (pilot: Mattys were read as this) is a Matty.
    { name: 'Stall Matty Rewind', pats: ['P-~360'], req: { stallIn: true, endBack: true, segmented: true, nearTall: true }, draft: true },
    { name: 'Stall Half Matty Rewind', pats: ['Y*~180 Ra180 P*~180'], req: { rewindIn: true, endBack: true }, draft: true },
    { name: 'Stall 540 Half Matty Rewind', pats: ['Y*~180 Ra540 P*~180'], req: { rewindIn: true, endBack: true }, draft: true },
    {
      name: 'Inverted Yaw Tracking',
      pats: [
        'Ra180 Y-a~180i P-~180',
        'Ra180 Y-a~360i P-~180',
        'Ra180 Y-a~270i P-~180',
        'Ra180 Y-a~180i Ra180',
        'Ra180 Y-a~360i Ra180',
        'Ra180 Y-a~270i Ra180'
      ],
      req: { track: 0.7 },
      draft: true
    }
  ];
  for (const t of [...OBSTACLE_TRICKS, ...OPEN_TRICKS, ...CONTEXT_TRICKS]) t.parsed = t.pats.map(parsePattern);
  const TAP_TRICKS = new Set(
    [...OBSTACLE_TRICKS, ...CONTEXT_TRICKS]
      .filter(t => t.tap || (t.req && t.req.tap))
      .map(t => t.name)
      .concat(['Wall Tap', 'Face Punch'])
  );

  // Some bridges are three independent scoring lines. Identify a solid deck with
  // one full-length collision rail on each side, even on older or rotated maps.
  // Ambiguous assemblies keep their normal independent readings.
  function bridgeParts(world) {
    const spans = [];
    for (const obj of world.objs || []) {
      const tag = obj.obstacle;
      if (obj.round || obj.gap || !tag || tag.ring || !tag.a || !tag.b || !obj.prims) continue;
      const { a, b, under, over } = tag,
        dx = b.x - a.x,
        dz = b.z - a.z,
        length = Math.hypot(dx, dz);
      if (!(length > 0 && under > 0 && over > under)) continue;
      const ux = dx / length,
        uz = dz / length,
        x = (a.x + b.x) / 2,
        z = (a.z + b.z) / 2;
      spans.push({
        obj,
        ux,
        uz,
        x,
        z,
        length,
        under,
        over,
        along: p => (p.x - x) * ux + (p.z - z) * uz,
        across: p => (p.z - z) * ux - (p.x - x) * uz
      });
    }
    function isRail(r, p) {
      const end = v => Math.abs(r.across(v)) < 0.02 && Math.abs(Math.abs(r.along(v)) - r.length / 2) < 0.02;
      return (
        p.type === 'capsule' &&
        !p.noCollide &&
        Math.abs(p.a.y - p.b.y) < 0.02 &&
        Math.abs(p.a.y - p.r - r.under) < 0.02 &&
        Math.abs(p.a.y + p.r - r.over) < 0.02 &&
        end(p.a) &&
        end(p.b) &&
        r.along(p.a) * r.along(p.b) < 0
      );
    }
    const rails = spans.filter(r => r.over - r.under <= 0.25 && r.obj.prims.some(p => isRail(r, p)));
    if (rails.length < 2) return null;
    const decks = [],
      owners = new Map();
    for (const s of spans)
      for (const p of s.obj.prims) {
        if (
          p.type !== 'box' ||
          p.noCollide ||
          !p.m ||
          !p.aabb ||
          Math.abs(p.aabb.min.y - s.under) > 0.03 ||
          Math.abs(p.aabb.max.y - s.over) > 0.03
        )
          continue;
        if (Math.hypot(p.c.x - s.x, p.c.z - s.z) > 0.03 || Math.abs(p.m[4]) < 0.999) continue;
        const ax = Math.abs(s.ux * p.m[0] + s.uz * p.m[6]),
          az = Math.abs(s.ux * p.m[2] + s.uz * p.m[8]);
        if (Math.max(ax, az) < 0.9999) continue;
        const length = (ax > az ? p.h.x : p.h.z) * 2,
          half = ax > az ? p.h.z : p.h.x;
        if (Math.abs(length - s.length) > 0.05 || half <= 0.1 || s.length <= 2 * half) continue;
        const sides = [];
        for (const r of rails) {
          if (r.obj === s.obj || r.under < s.over || r.under - s.over > 1.5 || r.length < s.length * 0.9 || r.length > s.length + 0.05)
            continue;
          const dot = s.ux * r.ux + s.uz * r.uz,
            offset = s.across(r);
          if (
            Math.abs(dot) < 0.9999 ||
            Math.abs(Math.abs(offset) - half) > 0.12 ||
            Math.abs(offset) < half * 0.75 ||
            Math.abs(s.along(r)) > 0.15
          )
            continue;
          sides.push({ span: r, sign: Math.sign(dot), offset });
        }
        if (sides.length !== 2) continue;
        sides.sort((a, b) => a.offset - b.offset);
        const [left, right] = sides;
        if (
          left.offset >= 0 ||
          right.offset <= 0 ||
          Math.abs(left.offset + right.offset) > 0.06 ||
          Math.abs(left.span.under - right.span.under) > 0.05
        )
          continue;
        const members = [left, { span: s, sign: 1 }, right];
        for (const { span } of members) owners.set(span.obj.id, (owners.get(span.obj.id) || 0) + 1);
        decks.push({ members, s, half, top: Math.max(left.span.over, right.span.over) });
      }
    const parts = new Map();
    for (const deck of decks) {
      if (deck.members.some(m => owners.get(m.span.obj.id) !== 1)) continue;
      deck.members.forEach((m, index) => parts.set(m.span.obj.id, { ...m, index, deck }));
    }
    return parts.size ? parts : null;
  }

  // A passage needs the near rail, centre, then far rail, all above or
  // all below. Retain only the latest passage in each band on each deck.
  class BridgePasses {
    constructor(parts) {
      this.parts = parts;
      this.active = new Map();
      this.over = new Map();
      this.under = new Map();
    }
    clear() {
      this.active.clear();
      this.over.clear();
      this.under.clear();
      this.last = null;
    }
    inside(deck, p, kind) {
      return Math.abs(deck.s.along(p)) < deck.s.length / 2 && (kind === 'U' ? p.y > 0 && p.y < deck.s.under : p.y > deck.top);
    }
    tick(d, t, log, first) {
      if (!d.armed || d.crashed) {
        this.clear();
        return;
      }
      const p = d.pos;
      if (this.active.size)
        for (const [deck, a] of this.active) {
          const progress = a.dir * deck.s.across(p);
          if (
            d.contactThisStep ||
            !this.inside(deck, p, a.kind) ||
            progress < a.progress - 0.03 ||
            progress > deck.half + 0.18 ||
            t - a.start > 4.5
          )
            this.active.delete(deck);
          else a.progress = Math.max(a.progress, progress);
        }
      if (d.contactThisStep) return;
      for (let i = Math.max(0, first); i < log.length; i++) {
        const c = log[i],
          m = this.parts.get(c.obj);
        if (!m || (c.kind !== 'U' && c.kind !== 'O')) continue;
        const { deck, index, sign, span } = m,
          dir = sign * c.dir,
          k = dir === 1 ? index : 2 - index;
        const a = this.active.get(deck),
          band = c.kind === 'O' ? this.over : this.under;
        if (!this.inside(deck, p, c.kind) || Math.abs(span.along(p)) >= span.length / 2) {
          this.active.delete(deck);
        } else if (k === 0) {
          band.delete(deck);
          this.active.set(deck, { start: t, dir, kind: c.kind, progress: dir * deck.s.across(p) });
        } else if (a) {
          if (a.dir === dir && a.kind === c.kind && k === 1 && !a.mid) {
            a.mid = true;
            continue;
          }
          if (a.dir === dir && a.kind === c.kind && k === 2 && a.mid) band.set(deck, { start: a.start, end: t, dir });
          this.active.delete(deck);
        }
      }
    }
    claim(p) {
      if (p.name !== 'Matty Twister' || p.part?.length !== 2) return null;
      const [o, u] = p.part,
        rail = this.parts.get(o.obj);
      if (!rail || rail.index === 1 || o.obj !== u.obj || o.kind !== 'O' || u.kind !== 'U') return null;
      return { deck: rail.deck, index: rail.index, o: o.t, u: u.t, start: p.t0, end: p.tDone };
    }
    duplicate(b) {
      const a = this.last;
      if (!a || a.deck !== b.deck || a.index === b.index) return false;
      const over = this.over.get(a.deck),
        under = this.under.get(a.deck);
      if (!over || !under || over.dir !== -under.dir || over.end >= under.start) return false;
      // Exact crossing ticks, not award times. A new lap has a new overpass.
      return (
        a.index === (under.dir === 1 ? 0 : 2) &&
        a.o === over.end &&
        b.o === over.start &&
        a.u === under.start &&
        b.u === under.end &&
        Math.max(a.start, b.start) <= over.end &&
        Math.min(a.end, b.end) >= under.start
      );
    }
  }

  class TrickDetector {
    constructor(world) {
      this.world = world;
      const parts = world && bridgeParts(world);
      this.bridgePasses = parts ? new BridgePasses(parts) : null;
      this.reset();
      if (COMMUNITY && this.setPilot) this.setPilot(null);
    }
    reset() {
      this.pending = null;
      this.debug = [];
      this.active = false;
      this.samples = [];
      this.restT = 0;
      this.events = [];
      this.crossLog = [];
      this.lowPass = {}; // a pass far below a high thing, kept until a pass over it makes it one side of a loop (LOW_LOOP)
      this.prevSide = {};
      this.contacts = [];
      this.out = [];
      this.wallRide = null;
      this.diveMaxY = 0;
      this.dive = null;
      this.climb = null;
      this.slide = null;
      this.perch = null;
      this.stick = null;
      this.dead = null;
      this.deadPend = null;
      this.deadMute = null;
      this.siteHold = this.siteMute = this.siteLast = this.siteTok = this.mattyLap = this.mattyWait = null;
      this.lastMattyArc = null;
      this.bridgePasses?.clear();
      this.yHist = [];
      this.lastTap = -10;
      this.time = 0;
    }
    // call every physics step (or every few)
    update(d, dt, rc) {
      this.time += dt;
      const t = this.time,
        up = d.up(),
        rates = d.pilotRates();
      const rmag = Math.hypot(rates[0], rates[1], rates[2]);
      const firstNew = this.trackCrossings(d, t);
      this.continuousDetectors(d, dt, t, rc, firstNew);
      if (d.contactThisStep && d.armed) this.contacts.push({ t, owner: d.contactOwner, impact: d.lastImpact, n: d.contactNormal, up });
      const resting = rmag < 75 && up.y > 0.05;
      if (this.pending) {
        const lc = this.crossLog[this.crossLog.length - 1];
        if (lc && lc.t > this.pending.endT && !lc.used) {
          lc.used = true;
          this.pending.evalT = Math.min(this.pending.evalT, t + 0.25);
        }
      }
      if (this.pending && (t >= this.pending.evalT || (rmag > 150 && !this.active))) {
        const pnd = this.pending;
        this.pending = null;
        this.evaluate(pnd, t);
      }
      if (!this.active) {
        if (rmag > 150 && d.armed) {
          this.active = true;
          this.samples = [];
          this.winStart = t;
          this.restT = 0;
        } else {
          if (!this.pending) this.contacts = this.contacts.filter(c => t - c.t < 0.3);
          return;
        }
      }
      this.samples.push({
        t,
        r: rates,
        up,
        pos: v3(d.pos.x, d.pos.y, d.pos.z),
        vel: v3(d.vel.x, d.vel.y, d.vel.z),
        q: { w: d.q.w, x: d.q.x, y: d.q.y, z: d.q.z }
      });
      if (d.crashed) {
        this.close(d, t, true);
        return;
      }
      if (resting) {
        this.restT += dt;
        if (this.restT > 0.55) this.close(d, t, false);
      } else this.restT = 0;
      if (t - this.winStart > 12) this.close(d, t, false);
    }
    // Only objects near the quad can be crossed. The list of them is rebuilt every 0.1 s with a 30 m margin (a whoop covers
    // at most ~3 m in that time), so the result is the same as checking every object every step, for a fraction of the CPU
    // (performance, 2026-11-17). An object leaving the list forgets which side the quad was on, as if seen for the first time.
    nearObjs(d, t) {
      if (this.nearT != null && t >= this.nearT && t - this.nearT < 0.1 && this.nearW === this.world) return this.near;
      this.nearT = t;
      this.nearW = this.world;
      const out = [],
        keep = new Set();
      for (const o of this.world.objs) {
        if (!o.round && !o.obstacle && !o.gap) continue;
        let r = o._nearR;
        if (r == null) {
          const pts = [];
          if (o.round) pts.push([o.round.c, (o.round.box ? Math.max(o.round.box.hx, o.round.box.hz) : o.round.r) + 3]);
          if (o.obstacle) {
            pts.push([o.obstacle.a, 0], [o.obstacle.b, 0]);
          }
          if (o.gap) pts.push([o.gap.c, Math.max(o.gap.hu, o.gap.hv)]);
          let cx = 0,
            cz = 0;
          for (const [p] of pts) {
            cx += p.x;
            cz += p.z;
          }
          cx /= pts.length;
          cz /= pts.length;
          r = 0;
          for (const [p, e] of pts) r = Math.max(r, Math.hypot(p.x - cx, p.z - cz) + e);
          o._nearC = [cx, cz];
          o._nearR = r;
        }
        if (o.round) {
          if (Math.hypot(d.pos.x - o.round.c.x, d.pos.z - o.round.c.z) > o._nearR + 30) continue;
        } // a tree's line is re-aimed round its centre
        else if (Math.hypot(d.pos.x - o._nearC[0], d.pos.z - o._nearC[1]) > o._nearR + 30) continue;
        out.push(o);
        keep.add(o.id);
      }
      if (this.near)
        for (const o of this.near)
          if (!keep.has(o.id)) {
            delete this.prevSide[o.id];
            delete this.prevSide['g' + o.id];
          }
      this.near = out;
      return out;
    }
    trackCrossings(d, t) {
      // New crossings form a suffix. Adjust its start when old entries leave
      // during this tick, even if the total log length stays unchanged.
      let firstNew = this.crossLog.length;
      for (const o of this.nearObjs(d, t)) {
        if (o.round) {
          // round obstacle (tree): aim the over/under line across the approach, hold it while nearby
          const R = o.round,
            st = (this.roundSt = this.roundSt || {})[o.id] || (this.roundSt[o.id] = {});
          const dh = Math.hypot(d.pos.x - R.c.x, d.pos.z - R.c.z),
            vh = Math.hypot(d.vel.x, d.vel.z);
          const closing = vh > 1.0 && dh > 0.8 && ((R.c.x - d.pos.x) * d.vel.x + (R.c.z - d.pos.z) * d.vel.z) / (dh * vh) > 0.6;
          if (dh < (R.box ? Math.max(R.box.hx, R.box.hz) : R.r) + 3) st.tNear = t;
          // never re-aim mid-trick (big Split-Back: ~3 s over→under); the log is only scanned when a re-aim is otherwise due
          if (
            vh > 0.5 &&
            (t - (st.tNear ?? -9) > 2.5 || closing) &&
            !(this.lowPass[o.id] && t - this.lowPass[o.id].t < LOW_LOOP) &&
            !this.crossLog.some(c => c.obj === o.id && t - c.t < 5)
          ) {
            // far away, or heading in at it: aim across the approach
            const ax = d.vel.x / vh,
              az = d.vel.z / vh;
            if (!st.ax || ax * st.ax + az * st.az < 0.97) {
              st.ax = ax;
              st.az = az;
              delete this.prevSide[o.id];
              const rr = R.box ? Math.min(R.box.hx / Math.max(0.05, Math.abs(az)), R.box.hz / Math.max(0.05, Math.abs(ax))) : R.r; // a rectangle is as wide as it is across this approach
              if (o.obstacle && !AIM0.has(o)) AIM0.set(o, o.obstacle); // (a ring built without a line keeps its last one: the bot needs one)
              o.obstacle = {
                a: v3(R.c.x + az * rr, 0, R.c.z - ax * rr),
                b: v3(R.c.x - az * rr, 0, R.c.z + ax * rr),
                under: R.under,
                over: R.over,
                ...(o.obstacle && o.obstacle.floor != null ? { floor: o.obstacle.floor } : {}) // (moved along with it)
              };
            }
          }
        }
        if (o.obstacle) {
          const { a, b, under, over } = o.obstacle;
          const ab = sub(b, a);
          ab.y = 0;
          const L = len(ab);
          const u = mul(ab, 1 / L);
          const n = v3(-u.z, 0, u.x);
          const rel = sub(d.pos, a);
          const side = dot(rel, n) > 0 ? 1 : -1;
          const along = dot(rel, u);
          const key = o.id,
            prev = this.prevSide[key];
          this.prevSide[key] = side;
          if (prev !== undefined && prev !== side && along > -0.35 && along < L + 0.35) {
            let kind = null;
            let high = false,
              low = false; // far below a high thing, and no pass over it (yet)
            // a ring (House's Track Loop: bob, 2026-12-26, "it should count!"): the line is as wide as the ring, and under it = through the ring
            const ring = o.obstacle.ring,
              mid = Math.abs(along - L / 2);
            // floor: a high bar's unders only count close below it (the Murderdome's ring truss over its chain gates)
            if (d.pos.y < under && d.pos.y > (o.obstacle.floor || 0)) {
              if (!ring || Math.hypot(mid, d.pos.y - (under - L / 2)) < L / 2) kind = 'U';
            } else if (d.pos.y < under && o.round && o.obstacle.floor != null) {
              // the street far below Clappy's Crane Load is not a pass under it, but the bottom of a big loop round it is (bob, 2026-12-26)
              const last = this.crossLog.findLast(c => c.obj === o.id);
              kind = 'U';
              low = !(last && last.kind === 'O' && t - last.t <= LOW_LOOP);
            } else if (d.pos.y > over) {
              if (d.pos.y < over + Math.max(OVER_ABOVE, OVER_ABOVE_K * over)) kind = 'O';
              else if (ring && mid < L / 2 && d.up().y < UP_INV) {
                // a big arc over the ring, higher than a pass over usually counts: only on its back, and on the way back from a pass through it
                const last = this.crossLog.findLast(c => c.obj === o.id);
                high = !!last && last.kind === 'U' && last.dir === -side && last.upY > UP_UPRIGHT && t - last.t <= TB_UNDER;
                if (high) kind = 'O';
              }
            }
            if (kind) {
              const f = d.fwd(),
                fh = Math.hypot(f.x, f.z),
                vh = Math.hypot(d.vel.x, d.vel.z);
              const fwdDot = fh > 0.2 && vh > 0.8 ? (f.x * d.vel.x + f.z * d.vel.z) / (fh * vh) : 0;
              const rr = d.right(),
                rh = Math.hypot(rr.x, rr.z);
              const latDot = rh > 0.2 && vh > 0.8 ? Math.abs(rr.x * d.vel.x + rr.z * d.vel.z) / (rh * vh) : 0; // 1 = flying sideways
              const latS = Math.sign(rr.x * d.vel.x + rr.z * d.vel.z) || 0; // which way sideways: +1 = toward the quad's right
              // dithering back and forth across the line (floaty loop tops, a wobbly hover over a bar) isn't a pass: the
              // same kind of crossing straight back within 0.25 s cancels the one before
              let li = -1;
              for (let i = this.crossLog.length - 1; i >= 0; i--)
                if (this.crossLog[i].obj === o.id) {
                  li = i;
                  break;
                }
              const L = li >= 0 ? this.crossLog[li] : null;
              const c = {
                t,
                obj: o.id,
                name: o.name,
                kind,
                dir: side,
                fwdDot,
                latDot,
                latS,
                upY: d.up().y,
                upMin: this.upAround(t, d.up().y),
                spd: vh,
                hOver: d.pos.y - over,
                high: high || undefined,
                p: v3(d.pos.x, (under + over) / 2, d.pos.z)
              };
              if (low) {
                // kept aside: it goes in, at its own time, when the pass over comes
                const w = this.lowPass[o.id];
                this.lowPass[o.id] = w && t - w.t < 0.25 ? null : c;
              } else if (L && L.kind === kind && t - L.t < 0.25 && !L.used) {
                this.crossLog.splice(li, 1);
                if (li < firstNew) firstNew--;
              } else {
                const w = this.lowPass[o.id];
                if (w) {
                  this.lowPass[o.id] = null;
                  if (kind === 'O' && t - w.t <= LOW_LOOP && !(L && L.t > w.t)) {
                    const at = this.crossLog.findIndex(x => x.t > w.t),
                      i = at < 0 ? this.crossLog.length : at;
                    this.crossLog.splice(i, 0, w);
                    if (i <= firstNew) firstNew++;
                  }
                }
                this.crossLog.push(c);
              }
            }
          }
        }
        if (o.gap) {
          const g = o.gap,
            rel = sub(d.pos, g.c),
            s = dot(rel, g.n) > 0 ? 1 : -1,
            key = 'g' + o.id,
            prev = this.prevSide[key];
          this.prevSide[key] = s;
          if (prev !== undefined && prev !== s) {
            const vAx = g.round ? null : cross(g.n, g.u);
            const du = dot(rel, g.u),
              dv = g.round ? dot(rel, cross(g.n, g.u)) : dot(rel, vAx);
            const inside = g.round ? Math.hypot(du, dv) < g.hu : Math.abs(du) < g.hu + 0.02 && Math.abs(dv) < g.hv + 0.02;
            const f = d.fwd(),
              vl = len(d.vel),
              fwdDot = vl > 0.8 ? dot(f, d.vel) / vl : 0;
            // how narrow the gap is (its short side) and how well the quad's up axis lines up with that side (knife-edged through it)
            const narrow = g.round ? 2 * g.hu : 2 * Math.min(g.hu, g.hv),
              nAx = g.round ? null : g.hu <= g.hv ? g.u : vAx,
              up = d.up(),
              nAlign = nAx ? Math.abs(dot(up, nAx)) : 1;
            if (inside)
              this.crossLog.push({
                t,
                obj: o.id,
                name: o.name,
                kind: 'G',
                dir: s,
                rollAbs: Math.abs(d.right().y),
                up,
                fwdDot,
                narrow: +narrow.toFixed(3),
                nAlign: +nAlign.toFixed(2),
                spd: vl,
                vy: d.vel.y,
                flat: Math.abs(g.n.y) > 0.7 || undefined,
                sq: g.round || Math.min(g.hu, g.hv) / Math.max(g.hu, g.hv) >= 0.7 || undefined,
                low: o.low || undefined
              });
          }
        }
      }
      if (this.crossLog.length && t - this.crossLog[0].t >= 20) {
        const before = this.crossLog.length;
        this.crossLog = this.crossLog.filter(c => t - c.t < 20);
        firstNew -= before - this.crossLog.length;
      }
      if (this.bridgePasses) this.bridgePasses.tick(d, t, this.crossLog, firstNew);
      return firstNew;
    }
    // the most upside-down the quad was from UP_WIN before a pass (the attitude log) to now; the StreamDetector carries it on
    // for UP_WIN after the pass (update), so 'over the top upside-down' is not judged from one sample of a roll still turning
    upAround(t, uy) {
      const H = this.attLog;
      if (H) for (let i = H.length - 1; i >= 0 && H[i][0] >= t - UP_WIN; i--) if (H[i][1] < uy) uy = H[i][1];
      return uy;
    }
    tokenize(samples) {
      const toks = [];
      let cur = null;
      let idle = 0;
      const AX = ['R', 'P', 'Y'];
      for (let i = 1; i < samples.length; i++) {
        const s = samples[i],
          dt = s.t - samples[i - 1].t;
        const ar = s.r.map(Math.abs);
        let k = 0;
        if (ar[1] > ar[k]) k = 1;
        if (ar[2] > ar[k]) k = 2;
        if (ar[k] < 95) {
          idle += dt;
          if (cur) cur.idleAfter += dt;
          continue;
        }
        const dir = Math.sign(s.r[k]);
        if (cur && cur.k === k && cur.dir === dir && cur.idleAfter < 0.28) {
          cur.maxGap = Math.max(cur.maxGap || 0, cur.idleAfter);
          cur.raw += ar[k] * dt;
          cur.t1 = s.t;
          cur.idleAfter = 0;
          cur.n++;
          cur.inv += s.up.y < UP_INV ? 1 : 0;
          cur.off += (ar[(k + 1) % 3] + ar[(k + 2) % 3]) * dt;
        } else {
          if (cur && cur.k === k && cur.dir === dir) {
            // same axis after a pause: segmented
            cur.segments = (cur.segments || 1) + 1;
            cur.maxGap = Math.max(cur.maxGap || 0, cur.idleAfter);
            cur.raw += ar[k] * dt;
            cur.t1 = s.t;
            cur.idleAfter = 0;
            cur.n++;
            continue;
          }
          cur = { k, ax: AX[k], dir, raw: ar[k] * dt, t0: s.t, t1: s.t, idleAfter: 0, n: 1, inv: s.up.y < UP_INV ? 1 : 0, off: 0 };
          toks.push(cur);
        }
      }
      // drop tiny tokens, merge neighbours that become adjacent
      let f = toks.filter(t => t.raw > 60);
      const merged = [];
      for (const t of f) {
        const l = merged[merged.length - 1];
        if (l && l.ax === t.ax && l.dir === t.dir) {
          l.raw += t.raw;
          l.t1 = t.t1;
          l.n += t.n;
          l.inv += t.inv;
          l.off += t.off;
          l.idleAfter = t.idleAfter;
          l.maxGap = Math.max(l.maxGap || 0, l.idleAfter);
        } else merged.push({ ...t });
      }
      for (const t of merged) {
        t.deg = Math.max(90, Math.round(t.raw / 90) * 90);
        t.inv = t.inv > t.n * 0.5;
        t.offRatio = t.off / t.raw;
      }
      return merged;
    }
    close(d, t, crashed) {
      this.active = false;
      const S = this.samples;
      if (S.length < 5) return;
      const w = { S, endT: t, crashed };
      // Obstacle tricks often finish *after* the rotation stops (e.g. the pass back under the
      // object at the end of a Matty / Powerloop), so wait a moment for trailing crossings.
      const t0 = S[0].t - 2.2;
      const nearObs = this.crossLog.some(c => c.t >= t0) || this.nearObstacle(d, 3.5);
      if (crashed || !nearObs) this.evaluate(w, t);
      else {
        w.evalT = t + 1.4;
        this.pending = w;
      }
    }
    evaluate(w, now) {
      const S = w.S,
        crashed = w.crashed,
        t = now;
      const toks = this.tokenize(S);
      const t0 = S[0].t - 2.2,
        t1 = now;
      const crosses = this.crossLog.filter(c => c.t >= t0 && c.t <= t1);
      const contacts = this.contacts.filter(c => c.t >= S[0].t - 0.1 && c.t <= Math.min(t1, w.endT + 0.6));
      this.contacts = this.contacts.filter(c => c.t > t1);
      const res = [];
      const dbg = {
        t: +now.toFixed(2),
        toks: toks
          .map(
            tk =>
              tk.ax +
              (tk.dir > 0 ? '+' : '-') +
              Math.round(tk.raw) +
              (tk.inv ? 'i' : '') +
              (tk.maxGap > 0.15 ? `(stall ${tk.maxGap.toFixed(2)}s)` : '')
          )
          .join(' '),
        cross: crosses.map(c => `${c.name}:${c.kind}${c.dir > 0 ? '→' : '←'}@${(c.t - S[0].t).toFixed(1)}s`).join(' '),
        result: [],
        near: null,
        samples: S.filter((_, i) => i % 20 === 0).map(x => [
          +(x.t - S[0].t).toFixed(3),
          +x.pos.x.toFixed(3),
          +x.pos.y.toFixed(3),
          +x.pos.z.toFixed(3),
          +x.q.w.toFixed(4),
          +x.q.x.toFixed(4),
          +x.q.y.toFixed(4),
          +x.q.z.toFixed(4),
          ...x.r.map(v => Math.round(v))
        ])
      };
      (this.debug = this.debug || []).push(dbg);
      if (this.debug.length > 12) this.debug.shift();
      if (crashed) {
        dbg.result.push('Crash');
        this.emit({ name: 'Crash', exec: 'CRASH', pts: 0, toks });
        return;
      }
      if (!toks.length) return;
      // obstacle-based first (needs crossings), else open air greedy
      const ob = this.matchObstacle(toks, crosses);
      const sg =
        toks.length === 1 &&
        (toks[0].ax === 'P' || toks[0].ax === 'R') &&
        toks[0].segments >= 2 &&
        toks[0].maxGap >= 0.42 &&
        Math.abs(toks[0].raw - 360) < 60
          ? toks[0]
          : null;
      if (ob) res.push(ob);
      else if (sg) res.push({ name: 'Segmented Flips/Rolls', toks: [sg], err: 0.05, segmentedOK: true });
      else {
        let i = 0;
        while (i < toks.length) {
          let best = null;
          for (let k = Math.min(4, toks.length - i); k >= 1 && !best; k--) {
            const slice = toks.slice(i, i + k);
            for (const tr of OPEN_TRICKS) {
              for (const pp of tr.parsed) {
                const m = matchTokens(pp, slice);
                if (m) {
                  best = { name: tr.name, toks: slice, err: m.err, k };
                  break;
                }
              }
              if (best) break;
            }
          }
          if (best) {
            res.push(best);
            i += best.k;
          } else i++;
        }
      }
      if (!ob) {
        const nm = this.nearMiss(toks, crosses);
        if (nm) {
          dbg.near = nm;
          this.emit({ name: 'near', near: nm });
        }
      }
      for (const r of res) {
        dbg.result.push(r.name);
        const grade = this.grade(r, contacts, toks);
        this.emit({ name: r.name, exec: grade.exec, clean: grade.clean, obstacle: r.obstacle || null, toks: r.toks, notes: grade.notes });
      }
    }
    matchObstacle(toks, crosses) {
      // group crossings per obstacle
      const byObj = {};
      for (const c of crosses) if (c.kind !== 'G') (byObj[c.obj] = byObj[c.obj] || []).push(c);
      let best = null;
      for (const id in byObj) {
        const seq = byObj[id];
        const kinds = seq.map(c => c.kind).join('');
        for (const tr of OBSTACLE_TRICKS) {
          const need = tr.cross;
          const pos = kinds.lastIndexOf(need);
          if (pos < 0) continue;
          // direction alternation check
          const part = seq.slice(pos, pos + need.length);
          let ok = true;
          if (need === 'UOU' && !(part[0].dir !== part[1].dir && part[1].dir !== part[2].dir)) ok = false;
          if ((need === 'OU' || need === 'UO') && part[0].dir === part[1].dir) ok = false;
          if (tr.name === 'True Barani' && tbMavEntry(this.crossLog, part[0])) ok = false; // a maverick's way up: not "flying over an object"
          if (!ok) continue;
          if (!endOK(tr, part[part.length - 1])) continue;
          if (!tr.lateral && part.every(c => c.latDot > 0.7)) continue; // sideways passes = jump-rope family
          if (need === 'UOU' && this.stayedUpright && this.stayedUpright(part[0].t, part[2].t) && toks.some(x => x.ax === 'P' && x.dir > 0))
            continue; // a loop that stayed upright (body or view) is a maverick, not a powerloop
          if (
            tr.tap &&
            !(this.tapIn && this.tapIn(tr.tap, +id, toks.length ? toks[0].t0 - 0.4 : part[0].t, part[part.length - 1].t + 0.15))
          )
            continue;
          if (
            this.watcher &&
            (this.vetoedFor(tr.name, toks.length ? toks[0].t0 : part[0].t) ||
              !this.watcher.pre(tr.name, { toks, part, obj: +id, t0: toks.length ? toks[0].t0 : part[0].t }))
          )
            continue; // the Watcher's hard checks
          // match against big tokens (ignore trailing/leading 90s if needed)
          const variants = [toks, trimNinety(toks), dropSmall(toks)];
          for (const tv of variants)
            for (const pp of tr.parsed) {
              const m = matchTokens(pp, tv);
              if (!m) continue;
              // A bank followed by an upright pass can borrow the pull of the
              // next loop. Only use inversion evidence up to the underpass.
              if (
                tr.name === 'Split S' &&
                tv[1].t0 > tv[0].t1 &&
                tv[1].t1 > part[1].t &&
                this.fb?.[0]?.t <= tv[0].t0 &&
                !this.fb.some(x => x.t >= tv[0].t0 && x.t <= part[1].t && x.up.y < 0)
              )
                continue;
              if (tr.name === 'Mavvelmann' && this.mavvelOK && !this.mavvelOK(tv, part)) continue;
              if (MAV_FIRST.has(tr.name) && this.mavFirstOK && !this.mavFirstOK(tv, part)) continue;
              if (tr.name === 'Half Mavvy' && this.noseSpeed && this.noseSpeed(tv[0].t0) > 0) continue; // it rolls while flying backward
              if (tr.name === 'Matty Twister' && this.twisterOK && !this.twisterOK(tv, part, +id)) continue;
              const cand = {
                name: tr.name,
                toks: tv,
                err: m.err + (tv !== toks ? 0.15 : 0),
                obstacle: seq[0].name,
                obj: +id,
                clen: need.length,
                part,
                ct1: part[part.length - 1].t
              };
              if (m && better(cand, best)) best = cand;
            }
        }
        // maverick family: UOU, no big pitch, never inverted (except mavvy roll's roll)
        if (/UOU/.test(kinds)) {
          const bigP = toks.filter(x => x.ax === 'P' && x.raw > 200);
          const rolls = toks.filter(x => x.ax === 'R');
          const part = seq.slice(kinds.lastIndexOf('UOU'), kinds.lastIndexOf('UOU') + 3);
          const r1 = rolls.length === 1 ? rolls[0] : null; // a Mavvy Roll's roll is the one time it may go inverted
          const upright = !this.stayedUpright
            ? true
            : r1
              ? this.stayedUpright(part[0].t, r1.t0 - 0.03) && this.stayedUpright(r1.t1 + 0.03, part[2].t)
              : this.stayedUpright(part[0].t, part[2].t); // maverick: forward-looking the whole way (body or camera view)
          const sideOver = part[1].kind === 'O' && part[1].latDot > 0.85 && Math.abs(part[1].fwdDot) < 0.3 && topUp(part[1]) < -0.3; // over the top sideways and upside-down: a Side Loop, never a maverick (owner's review of RodFPV)
          // a Maverick Loop (no roll) is judged by its top (owner, 2026-11-27: his Mavericks round Clappy's wires were missed, and every Maverick
          // call pilots rejected went over forward, sideways or nearly upside-down): over the object upright and travelling backward
          // (MAV_OVER_UP, MAV_OVER_BACK), and never on its back on the way round (MAV_MIN_UP), so a steep dive down the far side (nose straight
          // down, up.y ~0) still counts; a Mavvy Roll keeps the old "upright apart from its roll"
          const mavTop =
            !rolls.length &&
            part[1].kind === 'O' &&
            (part[1].upY ?? 1) > MAV_OVER_UP &&
            (part[1].fwdDot ?? -1) < -MAV_OVER_BACK &&
            part[2].t - part[1].t >= MAV_DOWN; // the way down from the top takes time: an over and an under a moment apart are the edge of something beside the loop
          const mavOK = rolls.length
            ? upright
            : mavTop &&
              (!this.minUpBetween ||
                Math.max(this.minUpBetween(part[0].t, part[2].t), this.minCamUpBetween(part[0].t, part[2].t)) > MAV_MIN_UP);
          if (
            !bigP.length &&
            mavOK &&
            !sideOver &&
            part[0].dir !== part[1].dir &&
            !part.every(c => c.latDot > 0.7) &&
            (part[0].spd ?? 9) >= 1.5 &&
            (part[2].spd ?? 9) >= (r1 ? 0.5 : 1.5) &&
            (part[1].spd ?? 9) >= (r1 ? 0 : 0.8)
          ) {
            // a Mavvy Roll nearly stops over the top to roll (the 360 roll rules out drift)
            let nm = rolls.length === 1 && Math.abs(rolls[0].raw - 360) < 60 ? 'Mavvy Roll' : rolls.length === 0 ? 'Maverick Loop' : null;
            // a tilted camera splits the top's 360 roll between roll and yaw (RodFPV's on Clappy's footbridge: roll 248 + yaw 175-269):
            // read the turn about the camera's line of sight over that roll instead
            if (!nm && r1 && this.mavvyView && this.mavvyView(r1, part)) nm = 'Mavvy Roll';
            // a maverick goes over backward, so its roll begins travelling backward (RodFPV's: all -0.98 or lower; the Side Loops and rolled
            // Split Ss read as one: -0.15 or more; bob's clip answers, 2026-12-23)
            if (nm === 'Mavvy Roll' && this.fbIn) {
              const q = this.fbIn(r1.t0 - 0.03, r1.t0 + 0.03)[0];
              // (hanging still, it is going neither way)
              const sp = q && Math.hypot(q.v.x, q.v.z);
              if (sp > 0.3 && (q.f.x * q.v.x + q.f.z * q.v.z) / (Math.hypot(q.f.x, q.f.z) * sp || 1) > -MAVVY_BACK) nm = null;
            }
            const cand = { name: nm, toks, err: 0.1, obstacle: seq[0].name, obj: +id, clen: 3, part, ct1: part[2].t };
            if (nm && better(cand, best)) best = cand;
          }
        }
        // jump-rope family: passes made flying sideways
        // Only on things you really jump-rope: a bar with room to fly under it (pilot: they triggered on benches, the picnic
        // table and other objects that aren't over/under bars). Not trees, not the pilot, nothing lower than 0.9 m.
        const jo = this.world.objs.find(o => o.id === +id),
          jumpable =
            !jo ||
            (jo.obstacle &&
              (!jo.round || (jo.round.box && jo.kind === 'overunder')) && // a flat slab (Clappy Bars, a rack shelf) is flown over and under from any side, like a bar; a crown is not
              jo.kind !== 'pilot' &&
              jo.obstacle.under >= 0.9);
        if (jumpable) {
          const lat = seq.filter(c => c.latDot > 0.6);
          const lk = lat.map(c => c.kind).join('');
          const R = toks.filter(x => x.ax === 'R'),
            P = toks.filter(x => x.ax === 'P'),
            Y = toks.filter(x => x.ax === 'Y');
          const pick = (nm, cl, pp) => {
            const cand = {
              name: nm,
              toks,
              err: 0.12,
              obstacle: seq[0].name,
              obj: +id,
              clen: cl,
              part: pp,
              ct1: pp[pp.length - 1].t,
              draft: true
            };
            if (better(cand, best)) best = cand;
          };
          // (owner, 2026-12-05: "jump rope tricks are still a bit off … the site's text is the law") the family by prowhooper.com's
          // own pages: a Side Loop rolls all the way round the object from under it, upside-down over the top; a Double Dutch is an
          // upright jump with a 360 roll AT the peak (told from a side loop by where the roll sits in the loop, not by how fast it
          // is); a Cinnamon Roll is one flat orbit of the object, under - over at half way - back under, upright, looking at it;
          // a Jump Rope is a sideways hop over the object after a yaw, down the far side (no pass back under needed)
          const rate = x => x.raw / Math.max(0.05, x.t1 - x.t0),
            mine = this.crossLog ? this.crossLog.filter(c => c.obj === +id && c.kind !== 'G') : seq,
            lastC = seq[seq.length - 1];
          // which way the quad travels sideways over the object, from where the nose points (level right = nose x straight up), so a
          // quad on its side or its back mid-roll reads the same as an upright one: +1 = toward its right, 0 = not sideways
          const rideSide = (t0, tO) => {
            const pre = this.fbIn(t0 - 0.25, t0 + 0.02),
              at = this.fbIn(tO - 0.05, tO + 0.05);
            const q = pre[pre.length - 1],
              v = at.length ? at[0].v : q && q.v;
            if (!q || !v) return 0;
            const fh = Math.hypot(q.f.x, q.f.z),
              vh = Math.hypot(v.x, v.z);
            if (fh < 0.3 || vh < 0.8) return 0;
            const l = (q.f.x * v.z - q.f.z * v.x) / (fh * vh);
            return Math.abs(l) < 0.3 ? 0 : Math.sign(l);
          };
          // the roll of a Double Dutch: about a full turn, centred on the pass over, begun after the first part of the climb and
          // done before the last part of the descent
          const flickAt = (x, ov) => {
            if (x.raw < DD_ROLL || x.raw > 520) return null;
            // the site: "a Jump Rope with a 360 roll in the opposite direction": the roll goes AGAINST the way the quad travels over
            // the object (travelling left, it rolls right: dir is +1 for a roll to the right); a roll WITH the travel is a Side Loop's
            // way round. (From 2026-12-08 to 2026-12-23 this test had its sign the wrong way round and took only rolls with it.)
            const s = this.fbIn ? rideSide(x.t0, ov.t) : ov.latS;
            if (this.fbIn ? Math.sign(x.dir) !== -s : s && Math.sign(x.dir) === s) return null;
            if (Math.abs((x.t0 + x.t1) / 2 - ov.t) > DD_PEAK) return null;
            {
              const fr = (ov.t - x.t0) / Math.max(0.05, x.t1 - x.t0); // where in the roll the pass over falls: a roll all but done by then came before the object
              if (fr < -0.35 || fr > 0.75) return null;
            }
            const uA = mine.filter(c => c.kind === 'U' && c.t < ov.t && c.t > ov.t - DD_NEAR).pop(),
              uB = mine.find(c => c.kind === 'U' && c.t > ov.t && c.t < ov.t + DD_NEAR);
            if (uA && x.t0 < uA.t + 0.3 * (ov.t - uA.t)) return null;
            if (uA && uA.fwdDot < -DD_BACK) return null;
            // the whole turn is there on the gyro: a half roll helped over by a flip and a yaw reads as one revolution elsewhere, not here
            const g0 = this.attAt && this.attAt(x.t0),
              g1 = this.attAt && this.attAt(x.t1);
            if (g0 && g1 && g0.length > 5 && Math.abs(g1[3] - g0[3]) < DD_ROLL) return null;
            // every real one swings under the object first. One that does not has to be the hop the site describes: low over it (and back
            // under it sideways, needAfter); a roll that happens to go by high over something is not one (bob's clips, 2026-12-24)
            if (!uA && ((ov.hOver ?? 0) > JR_OVER || (uB && !(uB.latDot > 0.6)))) return null;
            if (uB && x.t1 > ov.t + 0.7 * (uB.t - ov.t)) return null;
            if (uA && uB && x.t1 - x.t0 > 0.6 * (uB.t - uA.t)) return null;
            if (this.fbIn) {
              // it comes out of the roll upright; going in it may lean well over toward the object first (pilots lean 90-140 deg)
              const w = this.fbIn(x.t1 - 0.05, x.t1 + DD_LEVEL);
              if (w.length && Math.max(...w.map(q => q.up.y)) < 0.3) return null;
              // not one of the turns of a trippy going round a pole
              const inPose = (this.circled || []).reduce((a, c) => a + Math.max(0, Math.min(c.t1, x.t1) - Math.max(c.t0, x.t0)), 0);
              if (inPose >= 0.4 * (x.t1 - x.t0)) return null;
              // nor the roll at the top of a loop (a 540 Immelmann): between the pass under and the end of the roll nothing flips
              if (uA && this.attAt) {
                const A = this.attAt(uA.t - 0.1);
                if (A && A.length > 5)
                  for (const t of [x.t0, ov.t, x.t1]) {
                    const B = this.attAt(t);
                    if (B && Math.abs(B[4] - A[4]) >= DD_PITCH) return null;
                  }
              }
            }
            return { uA, uB };
          };
          if (!P.some(x => x.raw > 200)) {
            const two = lat.length >= 2 && lat.slice(-2).every(c => (c.spd ?? 9) >= 1.5),
              pp = lat.slice(-3);
            const fast = two && pp[1] && pp[1].kind === 'O' && R.some(x => flickAt(x, pp[1]));
            // the way down of a Side Loop is the rest of its roll, flown sideways. One that pulls the nose through instead (a Split S or a
            // half loop out of the roll), or flies nose first both over and back under, is not one (bob's Side Loop clips, 2026-12-23)
            const sideDown = (o, b) => {
              if (o.fwdDot > SIDE_NOSE && b.fwdDot > SIDE_NOSE) return false;
              const A = this.attAt && this.attAt(o.t),
                B = this.attAt && this.attAt(b.t);
              if (!A || !B || A.length < 6) return true;
              const pull = B[4] - A[4];
              return !(pull > 60 && pull > SIDE_PULL * Math.abs(B[3] - A[3]));
            };
            const sideLoop =
              two &&
              /UOU$/.test(lk) &&
              sideDown(pp[1], pp[2]) &&
              (() => {
                const o = pp[1];
                if (!(pp[0].upY > JR_UP)) return false; // it starts upright under the object, not tumbling through
                if (toks.some(k => k.ax === 'Y' && k.raw >= SIDE_SPIN && k.t1 > pp[0].t && k.t0 < pp[2].t)) return false;
                const A = this.attAt && this.attAt(pp[0].t),
                  B = this.attAt && this.attAt(pp[2].t);
                if (A && B && A.length > 5 && Math.abs(B[3] - A[3]) > SIDE_ROLL) return false; // once round the object, not a double roll over it
                return o.kind === 'O' && topUp(o) < UP_INV && !fast && (!this.sweptBetween || this.sweptBetween(pp[0].t, pp[2].t) >= 240);
              })();
            // Double Dutch: judged as the roll ends
            const dd = (() => {
              for (const ov of lat
                .filter(
                  c =>
                    c.kind === 'O' &&
                    (c.spd ?? 9) >= 1.5 &&
                    Math.abs(c.fwdDot) < 0.7 && // a jump: sideways over it, having climbed into the pass
                    (!this.fbIn || this.fbIn(c.t - 1.2, c.t).some(q => q.v.y > JR_CLIMB))
                )
                .reverse())
                for (const x of R) {
                  const f = flickAt(x, ov);
                  if (f) return { ov, x, ...f };
                }
              return null;
            })();
            // Cinnamon Roll: judged at the pass back under, from the attitude and path (a slow yaw is often no token at all)
            const cin =
              this.fbIn &&
              this.yawBetween &&
              (() => {
                const p3 = mine.slice(-3);
                if (p3.length < 3 || p3.map(c => c.kind).join('') !== 'UOU' || p3[2] !== lastC) return null;
                const [a, o, b] = p3,
                  T = b.t - a.t;
                if (T < 1.2 || T > CIN_MAX || !(o.latDot > 0.6) || !(b.latDot > 0.5) || (o.spd ?? 9) < 1.2) return null;
                // never an inverted trick (owner, 2026-11-20): the picture never goes upside down. The body may lean past its side while
                // the nose looks down at the object from above it (RodFPV's, on a 35 deg camera)
                if (Math.max(this.minUpBetween(a.t - 0.3, b.t), this.minCamUpBetween(a.t - 0.3, b.t)) <= UP_NEVER + 0.15) return null;
                const y = this.yawBetween(a.t - 0.3, b.t),
                  h = this.yawBetween(a.t - 0.3, o.t);
                const flat =
                  Math.abs(y.net) >= CIN_YAW &&
                  Math.abs(y.net) <= 450 &&
                  Math.abs(y.net) >= 0.85 * y.abs &&
                  Math.sign(h.net) === Math.sign(y.net) &&
                  Math.abs(h.net) >= 100 &&
                  Math.abs(h.net) <= 260 && // half way round at the top
                  !toks.some(x => (x.ax === 'R' || x.ax === 'P') && x.raw >= 150 && x.t1 > a.t && x.t0 < b.t);
                // the same orbit flown nose down over the top: part of the turn is then on roll, so the heading says little; the yaw the
                // gyro turned does (a Side Loop, all roll, has under 180)
                const A = this.attAt(a.t),
                  B = this.attAt(b.t),
                  steep = A && B && A.length > 5 && T <= CIN_STEEP_T && Math.abs(B[5] - A[5]) >= CIN_STEEP && Math.abs(B[4] - A[4]) < 150;
                if (!flat && !steep) return null;
                if (this.trackFrac(a.t, b.t) < CINNAMON_VIEW) return null; /* the site: the camera stays on the object */
                const inPose = (this.circled || []).reduce((s, w) => s + Math.max(0, Math.min(w.t1, b.t) - Math.max(w.t0, a.t)), 0);
                if (inPose >= 0.4 * T) return null; // a trippy going round its pole
                return [a, o, b];
              })();
            // Jump Rope: judged at the pass over; the descent is checked while it waits (update)
            const jr =
              this.fbIn &&
              this.yawBetween &&
              (() => {
                const o = lastC;
                if (o.kind !== 'O' || !(o.latDot > 0.75) || Math.abs(o.fwdDot) >= 0.6 || (o.spd ?? 9) < 1.5) return null;
                if (!(topUp(o) > JR_TOP) || (o.hOver ?? 0) > JR_OVER) return null;
                if (
                  [...toks, ...(this.toks || [])].some(
                    x => ((x.ax === 'R' && x.raw > 120) || (x.ax === 'P' && x.raw > 110)) && x.t1 > o.t - 1.5
                  )
                )
                  return null;
                if (this.jrLast != null && Math.abs(o.t - this.jrLast) < JR_AGAIN) return null; // one hop over a thing made of several pieces
                if (this.cur && this.cur.some(c => c && c.ax !== 'Y' && c.raw > 90)) return null;
                // it jumped: still climbing in the last JR_RISE s before the pass. One that crosses while sinking or level is only drifting over
                // (three such calls bob judged "not a trick", 2026-12-23)
                if (!this.fbIn(o.t - JR_RISE, o.t).some(q => q.v.y > JR_CLIMB)) return null;
                if (this.fbIn(o.t - 1, o.t).some(q => q.up.y < JR_UP)) return null; // upright on the way up too, not swinging through its side
                // "initiate a 90 deg yaw spin", or already going round it sideways: a pass under it, upright, just before
                const under = mine.some(
                  c => c.kind === 'U' && c.t < o.t && c.t > o.t - DD_NEAR && c.latDot > 0.75 && topUp(c) > JR_UP && (c.spd ?? 9) >= 1.5
                );
                if (Math.abs(this.yawBetween(o.t - 1, o.t).net) > JR_TURN) return null; // still spinning as it goes over: circling it
                // from the yaw alone it is a small hop after a real quarter turn, as the site describes it: 45 deg and any height let ordinary
                // flying over cars, racks and decks through (five of five such calls bob judged were no trick, 2026-12-23)
                if (!under && ((o.hOver ?? 0) > JR_HOP || Math.abs(this.yawBetween(o.t - JR_YAW_T, o.t).net) < JR_YAW)) return null;
                // and flown sideways from before the pass until after it (checked while it waits), level at the top: all ten such calls bob
                // judged by 2026-12-24 were a turn that happened to cross something, nose first a moment before or after
                if (!under && (!(topUp(o) > JR_LEVEL) || !this.sideOn(o.t - JR_SIDE, o.t))) return null;
                return { yaw: !under, t: o.t, y: jo && jo.obstacle && o.hOver != null ? jo.obstacle.over + o.hOver : null };
              })();
            // Side Loop read from the attitude (two of bob's clip answers, 2026-12-23): the nose may dip at the top, so the pass over does not
            // read sideways, and it may start low beside the object instead of right under it. Over it upside down, one roll of
            // SIDE_ATT deg WITH the travel, hardly any pitch, and back under it sideways and upright
            const sideAtt =
              !sideLoop &&
              this.fbIn &&
              this.attAt &&
              (() => {
                const b = mine[mine.length - 1];
                if (!b || b !== lastC || b.kind !== 'U' || !(b.latDot > 0.6) || !(b.upY > JR_UP) || (b.spd ?? 9) < 1.5) return null;
                const o = mine.filter(c => c.kind === 'O' && c.t < b.t && c.t > b.t - DD_NEAR).pop();
                if (!o || !(topUp(o) < UP_INV) || mine.some(c => c.kind === 'U' && c.t > o.t && c.t < b.t - 0.4)) return null;
                const a = mine.filter(c => c.kind === 'U' && c.t < o.t && c.t > o.t - DD_NEAR).pop();
                if (a && !(a.latDot > 0.6 && a.upY > JR_UP)) return null;
                const low =
                  !a && jo && jo.obstacle && this.fbIn(o.t - 1.5, o.t).find(q => q.p && q.p.y < jo.obstacle.under && q.up.y > JR_UP);
                if (!a && !low) return null;
                const t0 = a ? a.t : low.t,
                  A = this.attAt(t0),
                  B = this.attAt(b.t);
                if (!A || !B || A.length < 6 || b.t - t0 > SIDE_ATT_T) return null;
                const roll = B[3] - A[3];
                if (Math.abs(roll) < SIDE_ATT || Math.abs(roll) > SIDE_ATT_MAX || Math.abs(B[4] - A[4]) > 0.35 * Math.abs(roll)) return null;
                if (Math.abs(B[5] - A[5]) > SIDE_ATT_YAW) return null;
                if (toks.some(k => k.ax === 'Y' && k.raw >= SIDE_SPIN && k.t1 > t0 && k.t0 < b.t)) return null;
                const x = R.filter(x => x.t0 < o.t + 0.3 && x.t1 > o.t - 0.3).sort((m, n) => n.raw - m.raw)[0];
                if (!x || rideSide(x.t0, o.t) !== Math.sign(x.dir) || flickAt(x, o)) return null;
                // nor flipped up and over the object on its pitch (a failed Loop to Matty)
                const C = this.attAt(o.t);
                if (!sideDown(o, b) || Math.abs(C[4] - A[4]) > SIDE_PULL * Math.max(60, Math.abs(C[3] - A[3]))) return null;
                return a ? [a, o, b] : [o, b];
              })();
            if (cin) pick('Cinnamon Roll', 3, cin);
            else if (sideAtt) pick('Side Loop', 3, sideAtt);
            else if (
              sideLoop ||
              (two &&
                /UOU$/.test(lk) &&
                !fast &&
                pp[0].upY > JR_UP &&
                topUp(pp[1]) < 0 &&
                sideDown(pp[1], pp[2]) &&
                R.some(x => Math.abs(x.raw - 360) < 80))
            )
              pick('Side Loop', 3, pp);
            else if (
              two &&
              /U$/.test(lk) &&
              (() => {
                // Burrito Roll, by the site's text and its clip (bob, 2026-12-23): sideways under the object, up the far side, and before it
                // crosses over, one whole roll AGAINST the way it was about to cross (so on in the way it came under), then back
                // down the same side and under the object again, travelling the other way. A Side Loop rolls the other way round and goes
                // over; a roll on the way out keeps travelling. The text asks for a Jump Rope first; the clip has none and it counts without
                // one (bob, 2026-12-23: "Count it without one").
                const [u1, u2] = lat.slice(-2);
                if (u1.kind !== 'U' || !u1.latS || u2.latS !== -u1.latS || u2.t - u1.t > BURRITO_MAX || u2.t - u1.t < BURRITO_MIN) return false;
                if (mine.some(c => c.kind === 'O' && c.t > u1.t && c.t < u2.t)) return false;
                // upright at both, and it is the roll that turns it round, not a spin beside it (the turns of a trippy, a Split S flown into
                // one: bob's clips, 2026-12-23)
                if (!(u1.upY > BURRITO_UP) || !(u2.upY > BURRITO_UP)) return false;
                if (toks.some(k => k.ax === 'Y' && k.raw >= BURRITO_YAW && k.t1 > u1.t && k.t0 < u2.t)) return false;
                const rb = R.find(
                  x => x.raw >= DD_ROLL_MIN && x.raw <= 520 && x.t0 > u1.t - 0.3 && x.t1 < u2.t + 0.3 && Math.sign(x.dir) === u1.latS
                );
                if (!rb) return false;
                // not one of the turns of a trippy going round a pole (owner, 2026-11-18)
                const inPose = (this.circled || []).reduce((a, w) => a + Math.max(0, Math.min(w.t1, rb.t1) - Math.max(w.t0, rb.t0)), 0);
                if (inPose >= 0.4 * (rb.t1 - rb.t0)) return false;
                // nor two passes under it while circling in the trippy pose most of the way between them (bob's clip, 2026-12-24)
                const circ = (this.circled || []).reduce((a, w) => a + Math.max(0, Math.min(w.t1, u2.t) - Math.max(w.t0, u1.t)), 0);
                return circ < 0.4 * (u2.t - u1.t);
              })()
            )
              pick('Burrito Roll', 2, lat.slice(-2));
            else if (dd) {
              pick('Double Dutch', dd.uA || dd.uB ? 2 : 1, dd.uA ? [dd.uA, dd.ov] : [dd.ov]); // not yet under the object: any other reading of the passes comes first
              if (best && best.name === 'Double Dutch' && !dd.uA && !dd.uB)
                best.needAfter = { obj: +id, kind: 'U', t: dd.ov.t, by: dd.ov.t + DD_NEAR, side: true }; // "fly beneath the object … complete the jump"
            } else if (jr) {
              pick('Jump Rope', 1, [lastC]);
              if (best && best.name === 'Jump Rope') best.jr = jr;
            }
          }
        }
        // beginner switch: maverick over, stall, rewind back over, back under flying backward — no big rotation
        if (/UOOU$/.test(kinds) && !toks.some(x => x.raw > 160) && seq.slice(-4).filter(c => (c.spd ?? 9) >= 1.2).length >= 3) {
          const pp = seq.slice(-4);
          if (endOK({ end: 'back' }, pp[3])) {
            const cand = {
              name: 'Beginner Switch',
              toks,
              err: 0.1,
              obstacle: seq[0].name,
              obj: +id,
              clen: 4,
              part: pp,
              ct1: pp[3].t,
              draft: true
            };
            if (better(cand, best)) best = cand;
          }
        }
        if (/OU/.test(kinds) && !best) {
          const p2 = seq.slice(kinds.lastIndexOf('OU'), kinds.lastIndexOf('OU') + 2);
          const big = toks.filter(x => x.raw > 200);
          // over flying forward, under flying backward, both at speed, no flip (the braking nod is too small to be a token)
          const brisk = p2.every(c => (c.spd ?? 9) >= 1.5) && (p2[0].fwdDot > 0.3 || toks.some(x => x.ax === 'P' && x.raw >= 60));
          // pilot: Matty flips inside combos were still called Beginner Matty. Mid-combo the flip is often slow, broken up or
          // partly claimed by the trick before, so no single big pitch token is left. Go by how far the quad actually tumbled
          // between going over and coming back under: a beginner matty only nods (well under a half turn), a Matty goes round.
          const tumble = this.sweptBetween ? this.sweptBetween(p2[0].t - 0.5, p2[1].t + 0.1) : 0; // and it must be FORWARD: the tail of a powerloop between the two passes (pilot review of RodFPV: Power Flip read as Matty + Power Flip) is the other way round
          const flipped =
            tumble >= 230 &&
            (!this.fwdSweptBetween || this.fwdSweptBetween(p2[0].t - 0.5, p2[1].t + 0.1) >= 0.6 * tumble) &&
            !(this.cur && this.cur[1] && this.cur[1].raw > 45) &&
            !toks.some(x => x.ax === 'R' && x.raw > 120) &&
            !toks.some(x => x.ax === 'P' && x.dir > 0 && x.raw > 120) &&
            !toks.some(x => x.ax === 'Y' && x.raw > 120);
          // a Beginner Matty never goes inverted and never tumbles (pilot: a powerloop round the covered walkway was called one):
          // if it tumbled but the flip can't be read yet (rotation still going), say nothing and wait
          const gentle = tumble < 200 && (!this.stayedUpright || this.stayedUpright(p2[0].t - 0.3, p2[1].t));
          // owner, 2026-12-05 (the site's text is the law): a Beginner Matty needs the climb back up and over (the OUO branch below);
          // over then under alone is only read here when it tumbled (a Matty Flip)
          void gentle;
          if (!big.length && brisk && flipped && p2[0].dir !== p2[1].dir && endOK({ end: 'back' }, p2[1])) {
            const name = this.mattyFallback(p2[0], p2[1]);
            if (name)
              best = {
                name,
                toks,
                err: 0.1,
                obstacle: seq[0].name,
                obj: +id,
                clen: 2,
                part: p2,
                ct1: p2[1].t
              };
          }
        }
        if (!best && this.crossLog && seq[seq.length - 1].kind === 'O') {
          // Beginner Matty by the site's text (owner, 2026-12-05): over the object flying forward, back under it flying BACKWARD and
          // upright, then up and over it again; upright the whole way round, no big rotation. Read from every pass of the object
          // (the three can take longer than the ordinary pass window)
          const mine = this.crossLog.filter(c => c.obj === +id && !c.used && (c.kind === 'U' || c.kind === 'O')),
            p3 = mine.slice(-3),
            big = toks.filter(x => x.raw > 200);
          if (
            p3.length === 3 &&
            p3[0].kind === 'O' &&
            p3[1].kind === 'U' &&
            p3[2].t === seq[seq.length - 1].t &&
            p3[0].fwdDot > 0.3 &&
            p3[1].fwdDot < -0.2 &&
            p3[1].upY > UP_UPRIGHT &&
            p3[2].fwdDot > 0 &&
            p3[0].dir !== p3[1].dir &&
            p3[1].dir !== p3[2].dir &&
            p3[2].t - p3[0].t < BM_MAX &&
            !big.length &&
            ![...(this.toks || []), ...(this.cur || []).filter(Boolean)].some(k => k.raw > 200 && k.t1 > p3[0].t - 0.3) &&
            p3.every(c => (c.spd ?? 9) >= 1) &&
            (!this.stayedUpright || this.stayedUpright(p3[0].t, p3[2].t)) &&
            (!this.sweptBetween || this.sweptBetween(p3[0].t, p3[2].t) < 260)
          )
            best = { name: 'Beginner Matty', toks, err: 0.1, obstacle: seq[0].name, obj: +id, clen: 3, part: p3, ct1: p3[2].t };
        }
      }
      // knife edge through a gap. Owner, 2026-11-20: a Knife Edge (and the Reverse one) only counts through a NARROW gap: its
      // short side at most KNIFE_X quad widths (the pilot's own whoop: ducts and all), with the quad rolled so its up axis lies
      // along that short side. A rolled pass through a wide gate is just a banked pass. Ninja Star keeps any gap.
      const qW = this.quadWidth(),
        knifeOK = c => c.narrow == null || (c.narrow <= KNIFE_X * qW + 0.005 && (c.nAlign ?? 1) > 0.5);
      const g = crosses.find(c => c.kind === 'G' && c.rollAbs > 0.8),
        gk = crosses.find(c => c.kind === 'G' && c.rollAbs > 0.8 && knifeOK(c));
      if (!best && g) {
        const rl = toks.filter(x => x.ax === 'R');
        if (gk && rl.length >= 1 && rl.every(x => x.raw < 160))
          best = { name: 'Knife Edge', toks, err: 0.1, obstacle: gk.name, obj: gk.obj, clen: 1, part: [gk], ct1: gk.t };
        const yw = toks.find(x => x.ax === 'Y' && Math.abs(x.raw - 360) < 70);
        if (yw && (g.narrow == null || g.narrow <= NINJA_X * qW + 0.005))
          best = { name: 'Ninja Star', toks, err: 0.1, obstacle: g.name, obj: g.obj, clen: 1, part: [g], ct1: g.t };
        if (gk && gk.fwdDot < -0.4 && toks.some(x => x.ax === 'P' && x.raw > 120))
          best = { name: 'Reverse Knife Edge', toks, err: 0.1, obstacle: gk.name, obj: gk.obj, clen: 1, part: [gk], ct1: gk.t };
      }
      // Split-S by attitude (2026-11-21: 16 of 34 confirmed Split-S labels were missed). The half roll is measured well, the pull-through
      // is not (55-140 deg read for a real half loop: slow ends under the token threshold, part of it on yaw with camera tilt). When
      // nothing in the table fits: one half roll, at most a nose-up pull, over then under ONE object, upside-down on the way and upright
      // under it, flying forward the other way from where the roll began = a Split-S.
      if (!best && this.fbIn)
        for (const id in byObj) {
          const seq = byObj[id],
            kinds = seq.map(c => c.kind).join(''),
            pos = kinds.lastIndexOf('OU');
          if (pos < 0) continue;
          const part = seq.slice(pos, pos + 2),
            big = toks.filter(x => x.raw >= 90),
            R = big.filter(x => x.ax === 'R');
          if (
            part[0].dir === part[1].dir ||
            R.length !== 1 ||
            R[0].raw < 100 ||
            R[0].raw > 250 ||
            big.some(x => x !== R[0] && (x.ax !== 'P' || x.dir < 0 || x.raw > 275 || x.t0 < R[0].t0 - 0.1))
          )
            continue;
          const r = R[0],
            u = part[1];
          if (
            !(u.upY > UP_UPRIGHT) ||
            !(u.fwdDot > 0.2) ||
            part.every(c => c.latDot > 0.7) ||
            r.t0 > u.t ||
            u.t - r.t0 > SPLIT_LOOK ||
            part[0].t < r.t0 - 1.5
          )
            continue;
          const W = this.fbIn(r.t0 - 0.1, u.t);
          if (W.length < 4 || Math.min(...W.map(x => x.up.y)) > -0.3) continue;
          const f0 = W[0].f,
            f1 = W[W.length - 1].f,
            h0 = Math.hypot(f0.x, f0.z),
            h1 = Math.hypot(f1.x, f1.z);
          if (h0 < 0.3 || h1 < 0.3 || (f0.x * f1.x + f0.z * f1.z) / (h0 * h1) > -0.4) continue;
          if (this.watcher && (this.vetoedFor('Split S', r.t0) || !this.watcher.pre('Split S', { toks, part, obj: +id, t0: r.t0 })))
            continue;
          const tv = big.filter(x => x === r || x.ax === 'P');
          best = { name: 'Split S', toks: tv, err: 0.4, obstacle: seq[0].name, obj: +id, clen: 2, part, ct1: u.t, splitWitness: true, whole: true };
          break;
        }
      const pr = this.powerRollWitness && this.powerRollWitness(byObj, toks);
      if (pr && (!best || (best.clen || 0) < 3 || POWER_ROLL_OVER.has(best.name))) best = pr;
      const tw = !pr && this.twisterWitness && this.twisterWitness(byObj, toks);
      if (tw && (!best || TWIST_OVER.has(best.name) || TWIST_ALSO.has(best.name))) best = tw;
      const tb = !pr && !tw && this.trueBaraniWitness && this.trueBaraniWitness(byObj, toks);
      if (tb && (!best || TB_OVER.has(best.name))) best = tb;
      const im = !best && this.immelWitness && this.immelWitness(byObj, toks);
      if (im) best = im;
      return best;
    }
    // Matty Twister as pilots fly it (owner's labels, 2026-12-02: six on Clappy's Crane Jib, none called). Read from what the move is,
    // not from the table's token string: over the object UPSIDE DOWN (the pass's most upside-down moment, topUp), a full turn about the
    // nose while over it, counted as roll and yaw together (a tilted camera splits a body roll between them: 265 + 239 read as one
    // ~360), starting from TWIST_BEFORE before the over pass to TWIST_AFTER after it and above the object's top; a forward flip
    // starting by TWIST_FLOW after that turn ends (its pitch reads in pieces: TWIST_FLIP in all); then under the same object,
    // upright and flying backward, by TWIST_UNDER after the turn. No loop the other way (P+) inside it.
    // the turn about the camera's line of sight (attLog cols 6-7): the window starting from a to aEnd, ending by bMax, with the largest net
    // turn in TWIST_TURN that is at least TWIST_VIEW of all the roll + yaw turned in it (a flat yaw spin is only sin(camera tilt) of it)
    viewTurn(a, aEnd, bMax) {
      const H = this.attLog;
      if (!H || !H.length || H[0].length < 8) return null;
      let best = null;
      for (let i = 0; i < H.length; i++) {
        const h = H[i];
        if (h[0] < a) continue;
        if (h[0] > aEnd) break;
        for (let j = i + 1; j < H.length; j++) {
          const g = H[j];
          if (g[0] > bMax || g[0] - h[0] > TWIST_VIEW_T) break;
          const net = Math.abs(g[6] - h[6]),
            m = g[7] - h[7];
          if (net < TWIST_TURN[0] || net > TWIST_TURN[1] || net < m * TWIST_VIEW) continue;
          if (!best || net > best.net) best = { a: h[0], b: g[0], net };
        }
      }
      return best;
    }
    // a Mavvy Roll's roll read about the camera's line of sight (attLog col 6): from the roll token's start to its end, MAVVY_VIEW deg
    // give or take, over the top (above the pass over to before the pass back under)
    mavvyView(r1, part) {
      const H = this.attLog;
      if (!H || !H.length || H[0].length < 8 || !this.attAt) return false;
      const a = this.attAt(r1.t0 - 0.05),
        b = this.attAt(r1.t1 + 0.15);
      if (!a || !b) return false;
      const net = Math.abs(b[6] - a[6]);
      return net >= MAVVY_VIEW[0] && net <= MAVVY_VIEW[1] && r1.t0 >= part[0].t && r1.t1 <= part[2].t;
    }
    trueBaraniWitness(byObj, given = []) {
      const H = this.attLog;
      if (!H || !H.length || H[0].length < 6) return null;
      const at = t => {
        let r = H[0];
        for (const h of H) {
          if (h[0] > t) break;
          r = h;
        }
        return r;
      };
      for (const id in byObj) {
        const seq = byObj[id],
          pos = seq
            .map(c => c.kind)
            .join('')
            .lastIndexOf('OU');
        if (pos < 0) continue;
        const [O, U] = seq.slice(pos, pos + 2);
        if (O.dir === U.dir || !(topUp(O) < UP_INV) || !(U.upY > TWIST_OUT_UP) || U.t - O.t > TB_UNDER || U.t - O.t < 0.3) continue;
        // the book: "flying over an object", into the flick. Under it first and then over it travelling backward is a maverick's way up
        // (a Mavvy Roll or Mavvelmann: RodFPV's corrections, 2026-12-10), never a True Barani
        if (tbMavEntry(this.crossLog, O)) continue;
        // the flick: the last time it was upright before going over upside down, to the first time it was well on its back
        let tb = null;
        for (const h of H)
          if (h[0] >= O.t - 1.5 && h[0] <= O.t + 0.4 && h[1] < -0.6) {
            tb = h;
            break;
          }
        if (!tb) continue;
        let ta = null;
        for (const h of H) {
          if (h[0] >= tb[0]) break;
          if (h[0] >= tb[0] - 1.2 && h[1] > 0.75) ta = h;
        }
        if (!ta) continue;
        tb = at(tb[0] + 0.15); // the rest of the half turn
        const fP = tb[4] - ta[4],
          fR = tb[3] - ta[3];
        // two ways in (bob, 2026-12-10: "add the book version, keep yours"): the rolled flick he and toasty.fpv labelled (a half turn
        // over, the nose going forward with it, mostly ROLL), or the book's Juicy Flick (a pitch forward onto its back, little roll)
        const rolled = !(fP > -TB_FLICK_P || Math.abs(fR) < TB_FLICK_R || Math.abs(fR) < TB_FLICK_X * Math.abs(fP));
        const book = !rolled && fP <= -TB_BOOK_FLICK && Math.abs(fR) <= TB_BOOK_ROLL;
        if (!rolled && !book) continue;
        // the inverted yaw: from the flick to upright again (by the pass under)
        let tu = null;
        for (const h of H)
          if (h[0] > tb[0] && h[0] <= U.t + 0.2 && h[1] > UP_UPRIGHT) {
            tu = h;
            break;
          }
        if (!tu) continue;
        const iY = tu[5] - tb[5],
          iR = tu[3] - tb[3],
          iP = tu[4] - tb[4];
        if (rolled && (Math.abs(iY) < TB_YAW || Math.abs(iY) > TB_YAW_MAX || Math.abs(iY) < 0.5 * Math.abs(iR) || iP > 120)) continue; // a turn about the top, not a roll or a loop back
        // the book's way out: a 180 inverted yaw, then the second half of a powerloop (a pitch BACK to upright), out under the object
        // flying forward (a Forani / Barani comes out by a Matty: pitching forward, flying backward)
        if (
          book &&
          (Math.abs(iY) < TB_BOOK_YAW[0] ||
            Math.abs(iY) > TB_BOOK_YAW[1] ||
            iP < TB_BOOK_OUT ||
            Math.abs(iR) > TB_BOOK_ROLL ||
            !((U.fwdDot ?? 0) > MAV_OVER_BACK))
        )
          continue;
        if (
          this.watcher &&
          (this.vetoedFor('True Barani', ta[0]) || !this.watcher.pre('True Barani', { toks: [], part: [O, U], obj: +id, t0: ta[0] }))
        )
          continue;
        const T = Array.isArray(this.toks) && this.toks.length ? this.toks : given;
        if (this.tbLast != null && Math.abs(this.tbLast - ta[0]) < 1.5) continue; // the same move, read again off another part of the object
        const raw = T.filter(k => k.t1 >= ta[0] && k.t0 <= tu[0] + 0.1 && k.raw >= 90 && k.t1 - k.t0 >= 0.15).map(k =>
          k.spans ? k : { ...k, spans: [{ tok: k, a: k.t0, b: k.t1 }] }
        );
        if (!raw.length) continue;
        return {
          name: 'True Barani',
          toks: raw,
          err: 0.35,
          obstacle: seq[0].name,
          obj: +id,
          clen: 2,
          part: [O, U],
          ct1: U.t,
          trueBaraniWitness: true,
          whole: true,
          notes: [book ? 'the book version: a pitch flick, a half yaw on its back, a powerloop half out' : 'the rolled flick']
        };
      }
      return null;
    }
    twisterWitness(byObj, given = []) {
      const T = Array.isArray(this.toks) && this.toks.length ? this.toks : given;
      if (!T.length) return null;
      for (const id in byObj) {
        const seq = byObj[id],
          kinds = seq.map(c => c.kind).join(''),
          pos = kinds.lastIndexOf('OU');
        if (pos < 0) continue;
        const [O, U] = seq.slice(pos, pos + 2);
        if (O.dir === U.dir || !(topUp(O) < UP_INV) || !(U.upY > TWIST_OUT_UP) || !(U.fwdDot < -0.2)) continue;
        const side = O.latDot > TWIST_SIDE; // over it sideways: a jump rope's top unless the turn is clearly about the line of sight
        const RY = T.filter(k => (k.ax === 'R' || k.ax === 'Y') && k.t0 <= O.t + TWIST_AFTER && k.t1 >= O.t - TWIST_BEFORE && k.t0 < U.t);
        const rs = RY.filter(k => k.ax === 'R').reduce((s, k) => s + k.raw, 0),
          ys = RY.filter(k => k.ax === 'Y').reduce((s, k) => s + k.raw, 0),
          turn = Math.hypot(rs, ys);
        let viewed = false,
          r0 = RY.length ? Math.min(...RY.map(k => k.t0)) : 0,
          r1 = RY.length ? Math.max(...RY.map(k => k.t1)) : 0;
        if (
          side ||
          !RY.length ||
          rs < 90 ||
          turn < TWIST_TURN[0] ||
          turn > TWIST_TURN[1] ||
          r0 < O.t - TWIST_BEFORE ||
          r0 > O.t + TWIST_AFTER
        ) {
          // the gyro's pieces did not show a roll: read the turn about the camera's line of sight instead (owner, 2026-12-02)
          const v = this.viewTurn(O.t - TWIST_BEFORE, O.t + TWIST_AFTER, U.t);
          if (!v) continue;
          r0 = v.a;
          r1 = v.b;
          viewed = true;
        }
        const o = this.world && this.world.objs.find(x => x.id === +id),
          top = o && o.obstacle ? o.obstacle.over : null,
          tAt = viewed ? (r0 + r1) / 2 : r0, // a turn read about the line of sight: above the object half way through it (the window may start on the way up)
          at = this.fbIn ? this.fbIn(tAt - 0.03, tAt + 0.03)[0] : null;
        if (top != null && at && at.p.y < top - 0.15) continue; // and above it
        const F = T.filter(
            k => k.ax === 'P' && k.dir < 0 && k.t0 <= U.t && (k.t0 >= r0 - 0.2 || (k.t0 >= r0 - TWIST_LEAD && k.t1 >= r1 - 0.1))
          ), // a flip already going as the turn starts and still going after it counts too
          // the flip may still be going at the pass under (it reads in pieces and the last may not have ended yet): count it so far
          cp =
            T === this.toks && this.cur && this.cur[1] && this.cur[1].dir < 0 && this.cur[1].t0 <= U.t && this.cur[1].t0 >= r0 - 0.2
              ? [this.cur[1]]
              : [],
          FF = [...F, ...cp],
          fSum = FF.reduce((s, k) => s + k.raw, 0);
        if (!FF.length || Math.min(...FF.map(k => k.t0)) > r1 + TWIST_FLOW) continue; // the flip follows at once
        // A Matty into a Twister can pitch onto its back before the roll, then
        // finish the flip after it. Count that entry only if it runs right
        // into the turn, with real pitch on both sides and a full flip in all.
        if (fSum < TWIST_FLIP) {
          const lead = T.find(
            k => k.ax === 'P' && k.dir < 0 && !FF.includes(k) && !(k.usedUntil > k.t0) && Math.abs(k.t1 - r0) <= 0.1
          );
          if (!lead || lead.raw < 90 || fSum < 90 || lead.raw + fSum < ML_PITCH[0] || lead.raw + fSum > ML_PITCH[1]) continue;
          // With a tilted camera a roll can look like yaw. Check the actual
          // camera rotation before accepting a yaw-heavy turn with short pitch.
          if (!viewed && rs < TWIST_TURN[0] && !this.viewTurn(O.t - TWIST_BEFORE, O.t + TWIST_AFTER, U.t)) continue;
        }
        if (U.t - r1 > TWIST_UNDER) continue; // and comes out under the object
        if (T.some(k => k.ax === 'P' && k.dir > 0 && k.raw > 120 && k.t1 > r0 && k.t0 < U.t)) continue;
        if (
          this.watcher &&
          (this.vetoedFor('Matty Twister', r0) ||
            !this.watcher.pre('Matty Twister', { toks: [...RY, ...F], part: [O, U], obj: +id, t0: r0 }))
        )
          continue;
        const own = given.filter(x => x.t0 >= r0 - 0.8 && x.t0 < U.t + 0.15), // the move's own pieces (a pitch down may lead the turn)
          raw = [...RY, ...F].sort((a, b) => a.t0 - b.t0).map(k => (k.spans ? k : { ...k, spans: [{ tok: k, a: k.t0, b: k.t1 }] })); // raw rotations: their own spans, so they are used up
        return {
          name: 'Matty Twister',
          toks: own.some(x => x.spans && x.spans.length) ? own : raw,
          err: 0.35,
          obstacle: seq[0].name,
          obj: +id,
          clen: 2,
          part: [O, U],
          ct1: U.t,
          twisterWitness: true,
          whole: true
        };
      }
      return null;
    }
    // Power Roll as pilots fly it (owner's labels, 2026-11-27: "a power roll is more of a loop motion, with a roll at the top"; the
    // difference from a Rubik's Cube is the over/under object). Read from the raw rotations: ONE continuous loop on pitch (P+ 300-460
    // deg; the table's P+180 / P+180 halves are rarely cut apart) with a 250-460 deg roll inside it, over the top, while going under,
    // over and back under one object, out upright and flying forward. The game cut these into Immelmann + Split S or a Rubik's Cube.
    powerRollWitness(byObj, given = []) {
      const T = this.toks;
      if (!Array.isArray(T) || !this.fbIn) return null;
      for (const id in byObj) {
        const seq = byObj[id],
          kinds = seq.map(c => c.kind).join(''),
          pos = kinds.lastIndexOf('UOU');
        if (pos < 0) continue;
        const [u0, o, u1] = seq.slice(pos, pos + 3);
        if (u0.dir === o.dir || o.dir === u1.dir || u1.t - u0.t > POWER_ROLL_SPAN) continue;
        if (!(u1.upY > UP_UPRIGHT) || !(u1.fwdDot > 0.2)) continue;
        const P = T.filter(k => k.ax === 'P' && k.dir > 0 && k.t1 > u0.t - 0.8 && k.t0 < u1.t + 0.3),
          pSum = P.reduce((s, k) => s + k.raw, 0);
        const byAtt = (pSum < 300 || pSum > 460) && this.prLoop(u0, u1);
        if ((pSum < 300 || pSum > 460) && !byAtt) continue;
        // read from the attitude, the loop may still be going at the pass back under (its token not closed yet): it spans the passes
        const p0 = Math.min(...P.map(k => k.t0), byAtt ? u0.t : Infinity),
          p1 = Math.max(...P.map(k => k.t1), byAtt ? u1.t : -Infinity);
        const R = T.find(
          k => k.ax === 'R' && this.prRoll(k) && (k.t0 + k.t1) / 2 > p0 && (k.t0 + k.t1) / 2 < p1 && o.t > k.t0 - 0.7 && o.t < k.t1 + 0.7
        );
        if (!R) continue;
        if (T.some(k => k.ax === 'P' && k.dir < 0 && k.raw > 120 && k.t1 > p0 && k.t0 < p1)) continue; // a flip the other way inside it: not a loop with a roll
        if (
          this.watcher &&
          (this.vetoedFor('Power Roll', p0) || !this.watcher.pre('Power Roll', { toks: [...P, R], part: [u0, o, u1], obj: +id, t0: p0 }))
        )
          continue;
        // the call takes the detector's own pieces of these rotations (so they are used up and no Rubik's Cube / Roll is read from them too)
        const own = given.filter(x => x.ax !== 'Y' && x.t1 > p0 - 0.15 && x.t0 < p1 + 0.15);
        if (
          !own.some(x => x.ax === 'R' && x.raw >= 200) ||
          own.filter(x => x.ax === 'P').reduce((s, x) => s + x.raw, 0) < (byAtt ? 120 : 250)
        )
          continue;
        return {
          name: 'Power Roll',
          toks: own,
          err: 0.3,
          obstacle: seq[0].name,
          obj: +id,
          clen: 3,
          part: [u0, o, u1],
          ct1: u1.t,
          powerRollWitness: true,
          whole: true
        };
      }
      return null;
    }
    // Immelmann read from the attitude (bob, 2026-12-12, high cameras: RodFPV's on the Swing Set and the race gates were missed). A high
    // camera reads the half loop short (pitch tokens of 109-154 deg) and splits the half roll at the top into roll and the other way's yaw,
    // so the table's P+180 Ra180 does not fit. Here: under then over one object within IMMEL_SPAN; the pitch turned from just before the
    // pass under to the pass over IMMEL_PITCH; a roll or yaw token starting after the pass under that turned the picture IMMEL_ROLL deg
    // about the line of sight (and mostly about it: a flat yaw upside down is only sin(tilt) of it); upside down before the roll ends, upright
    // within 0.6 s after it, heading the other way; no more than a half loop in all (a Power Roll's loop goes on). Only where no rule fitted.
    immelWitness(byObj, given = []) {
      const T = this.toks;
      if (!Array.isArray(T) || !this.fbIn || !this.attAt) return null;
      for (const id in byObj) {
        const seq = byObj[id];
        for (let i = seq.length - 2; i >= 0; i--) {
          const u = seq[i],
            o = seq[i + 1];
          if (o.high) continue; // that high over a ring counts only for a trick that comes back through it
          if (u.kind !== 'U' || o.kind !== 'O' || u.dir === o.dir || o.t - u.t > IMMEL_SPAN || !(u.upY > UP_UPRIGHT)) continue;
          const a = this.attAt(u.t - 0.3),
            b = this.attAt(o.t);
          if (!a || !b || a.length < 8 || a === b) continue;
          const pit = b[4] - a[4];
          if (pit < IMMEL_PITCH[0] || pit > IMMEL_PITCH[1]) continue;
          const R = T.find(k => {
            if ((k.ax !== 'R' && k.ax !== 'Y') || k.raw < 50 || k.t1 == null || k.t0 < u.t + 0.1 || k.t0 > o.t + 0.8) return false;
            const x = this.attAt(k.t0 - 0.05),
              y = this.attAt(k.t1 + 0.15);
            if (!x || !y) return false;
            const net = Math.abs(y[6] - x[6]);
            return net >= IMMEL_ROLL[0] && net <= IMMEL_ROLL[1] && net >= (y[7] - x[7]) * TWIST_VIEW;
          });
          if (!R) continue;
          if (T.some(k => k !== R && k.ax === 'Y' && k.raw >= 200 && k.t1 > u.t && k.t0 < R.t1)) continue; // a yaw spin in it: an Inverted Yaw Spin's
          const e = this.attAt(R.t1 + 0.6);
          if (!e || e[4] - a[4] > 270) continue; // the loop went on: a Power Roll's or a Powerloop's
          const W = this.fbIn(u.t - 0.3, R.t1 + 0.6);
          if (W.length < 4) continue;
          const pre = W.filter(x => x.t <= R.t1),
            post = W.filter(x => x.t >= R.t1);
          if (!pre.length || !post.length || Math.min(...pre.map(x => x.up.y)) > -0.5 || Math.max(...post.map(x => x.up.y)) < UP_UPRIGHT)
            continue;
          const f0 = W[0].f,
            f1 = post[post.length - 1].f,
            h0 = Math.hypot(f0.x, f0.z),
            h1 = Math.hypot(f1.x, f1.z);
          if (h0 < 0.3 || h1 < 0.3 || (f0.x * f1.x + f0.z * f1.z) / (h0 * h1) > -0.4) continue;
          const t0 = u.t - 0.3;
          if (
            this.watcher &&
            (this.vetoedFor('Immelmann', t0) || !this.watcher.pre('Immelmann', { toks: [R], part: [u, o], obj: +id, t0 }))
          )
            continue;
          const own = given.filter(x => x.t1 > t0 && x.t0 < R.t1 + 0.15);
          if (!own.length) continue;
          return {
            name: 'Immelmann',
            toks: own,
            err: 0.4,
            obstacle: seq[0].name,
            obj: +id,
            clen: 2,
            part: [u, o],
            ct1: o.t,
            immelWitness: true,
          whole: true
          };
        }
      }
      return null;
    }
    // a Power Roll's roll: 250-460 deg on the roll axis, or (owner, 2026-12-12, high cameras) a roll of 150+ that turned the picture
    // 250-460 deg about the camera's line of sight (attLog col 6; at 35 deg a roll flown round the lens reads as roll plus the other way's yaw)
    // a Power Roll's loop read from the attitude (owner, 2026-12-12): the pitch turned between the two passes under, POWER_ROLL_LOOP deg
    // (its tokens break up over a slow top, or run on from a loop just before; the gyro's pitch round a loop with a roll in it is over 360)
    prLoop(u0, u1) {
      if (!this.attAt) return false;
      const a = this.attAt(u0.t),
        b = this.attAt(u1.t);
      if (!a || !b || a.length < 6 || a === b) return false;
      const p = b[4] - a[4];
      return p >= POWER_ROLL_LOOP[0] && p <= POWER_ROLL_LOOP[1];
    }
    prRoll(k) {
      if (k.raw >= POWER_ROLL_TURN[0] && k.raw <= POWER_ROLL_TURN[1]) return true;
      if (k.raw < POWER_ROLL_VIEW_MIN || k.t1 == null || !this.attAt) return false;
      const a = this.attAt(k.t0 - 0.05),
        b = this.attAt(k.t1 + 0.15);
      if (!a || !b || a.length < 8) return false;
      const net = Math.abs(b[6] - a[6]);
      return net >= POWER_ROLL_TURN[0] && net <= POWER_ROLL_TURN[1];
    }
    nearMiss(toks, crosses) {
      const objs = [...new Set(crosses.filter(c => c.kind !== 'G').map(c => c.obj))];
      let best = null;
      for (const tr of OBSTACLE_TRICKS)
        for (const tv of [toks, trimNinety(toks), dropSmall(toks)])
          for (const pp of tr.parsed) {
            if (tr.tap || tr.draft) continue;
            if (!matchTokens(pp, tv)) continue;
            const cand = { name: tr.name, need: tr.cross, end: tr.end };
            if (
              !best ||
              cand.need.length > best.need.length ||
              (cand.need.length === best.need.length && trickPoints(cand.name) > trickPoints(best.name))
            )
              best = cand;
          }
      if (!best) return null;
      const words = { U: 'under', O: 'over' };
      if (!objs.length) return null;
      const id = objs[0],
        cs = crosses.filter(c => c.obj === id),
        seq = cs.map(c => c.kind).join('');
      if (seq.endsWith(best.need) || (best.need.length > 1 && seq.includes(best.need))) {
        const last = cs[cs.length - 1];
        if (last && last.upY < UP_UPRIGHT)
          return `Almost ${best.name} on ${last.name}: you weren't upright on the last pass ${words[last.kind]}`;
        if (best.end === 'back') return `Almost ${best.name} on ${last.name}: finish upright, facing the object, flying backward under it`;
        if (best.end === 'fwd') return `Almost ${best.name} on ${last.name}: finish flying forward under it`;
      }
      return `Almost ${best.name} on ${crosses.find(c => c.obj === id).name}: needs ${best.need
        .split('')
        .map(k => words[k])
        .join(' → ')}, saw ${
        seq
          ? seq
              .split('')
              .map(k => words[k])
              .join(' → ')
          : 'nothing'
      }`;
    }
    // the part of a roll's off-axis reading that is only the camera's tilt, as a share of the roll (see camOff)
    camSpare(t) {
      if (t.ax !== 'R' || !this.camTilt) return 0;
      const m = this.camOff(t.t0, t.t1);
      return m ? Math.max(0, (t.offBody != null ? t.offBody : m.body) - m.cam) / Math.max(1, t.raw) : 0;
    }
    // What turned across a roll, two ways: round the quad's own axes (`body`: the flip and the yaw), and round the camera's line of sight
    // (`cam`: the flip, and the yaw as the picture shows it). A pilot who rolls round what he sees yaws as he rolls, as his tilt asks for
    camOff(t0, t1) {
      const H = this.attLog;
      if (!H || !H.length || H[0].length < 8) return null;
      const c = Math.cos((this.camTilt || 0) * D2R),
        s = Math.sin((this.camTilt || 0) * D2R);
      let body = 0,
        cam = 0,
        l = null;
      for (const h of H) {
        if (h[0] < t0 || h[0] > t1) continue;
        if (l) {
          const R = h[3] - l[3],
            P = Math.abs(h[4] - l[4]),
            Y = h[5] - l[5];
          body += P + Math.abs(Y);
          cam += P + Math.abs(R * s + Y * c);
        }
        l = h;
      }
      return { body, cam };
    }
    // How a move was flown, read from the attitude log between two moments: for the tricks that are found by their whole shape and have
    // no clean rotations to grade. `shape` (EXEC_SHAPE) is the turn round the line of sight and the signed pitch it is made of
    moveRead(t0, t1, shape) {
      const H = (this.attLog || []).filter(h => h[0] >= t0 - 0.02 && h[0] <= t1 + 0.02 && h.length >= 8);
      if (H.length < 6) return null;
      const st = []; // steps of about 0.04 s
      for (let i = 0, j = 1; j < H.length; j++)
        if (H[j][0] - H[i][0] >= 0.04) {
          st.push(H[j].map((v, k) => v - H[i][k]));
          i = j;
        }
      const slow = x => x[2] / x[0] < EXEC_QUIET;
      while (st.length && slow(st[0])) st.shift();
      while (st.length && slow(st[st.length - 1])) st.pop();
      if (!st.length) return null;
      let pause = 0,
        run = 0,
        rest = 0;
      for (const x of st) {
        run = slow(x) ? run + x[0] : 0;
        if (run > rest) rest = run;
        if (run > 0.22) pause += Math.min(x[0], run - 0.22);
      }
      const sum = (k, f = v => v) => st.reduce((a, x) => a + f(x[k]), 0),
        V = sum(6),
        R = sum(3),
        P = sum(4),
        sv = Math.sign(V) || 1,
        sp = Math.sign(shape.either ? P : shape.pitch) || 1;
      return {
        turn: Math.max(Math.abs(V), Math.abs(R)),
        pitch: P * sp,
        pause,
        rest,
        backV: sum(6, v => Math.max(0, -v * sv)),
        backP: sum(4, v => Math.max(0, -v * sp)),
        side: Math.max(0, sum(7) - Math.max(sum(6, Math.abs), sum(3, Math.abs))),
        total: sum(2),
        dur: sum(0)
      };
    }
    // the grade of a move read that way: 100, less what was really wrong with it. Each fault is counted once, at the rates `grade` uses for
    // the same fault in a clean rotation; one bad enough fault is SLOPPY on its own. null = too little was recorded to say
    moveGrade(name, t0, t1) {
      const shape = EXEC_SHAPE[name],
        m = shape && this.moveRead(t0, t1, shape);
      if (!m) return null;
      const all = shape.all || shape.turn + Math.abs(shape.pitch),
        past = (v, want) => (shape.all ? 0 : Math.max(0, v - want - EXEC_OVER) / want),
        // a half roll and a half pitch flown into each other turn less in all than one after the other: only a move well short of that is cut
        short = Math.max(0, EXEC_SHORT - m.total / all),
        over = Math.max(0, m.total / all - 1, past(m.turn, shape.turn) + past(m.pitch, Math.abs(shape.pitch)));
      const cut = [
        ['cut short', Math.min(40, short * 120)],
        ['turned too far', Math.min(40, over * 120)],
        ['hesitated', Math.min(50, m.pause * 90)],
        ['went back on itself', shape.all ? 0 : Math.min(40, Math.max(0, m.backV + m.backP - EXEC_BACK) * EXEC_UNDO)],
        ['off-axis', shape.all ? 0 : Math.min(20, Math.max(0, m.side / Math.max(90, m.turn) - 0.2) * 60)]
      ].filter(x => x[1] >= 1);
      const clean = Math.round(
        clamp(
          cut.reduce((c, x) => c - x[1], 100),
          0,
          100
        )
      );
      return { exec: clean >= 70 ? 'CLEAN' : 'SLOPPY', clean, notes: cut.map(x => x[0]) };
    }
    grade(r, contacts, allToks) {
      let clean = 100;
      const notes = [];
      const used = r.toks;
      if (used.length && (r.whole || EXEC_SHAPE[r.name])) {
        // a trick with a known shape is graded by that shape however it was found, not by the pieces of rotation it happened to break into
        const g = this.moveGrade(r.name, used[0].t0, Math.max(r.ct1 || 0, ...used.map(k => k.t1)));
        if (g) {
          if (contacts.some(c => !c.tap)) {
            g.exec = 'BUMP';
            g.notes.push('contact');
          }
          return g;
        }
      }
      // rotation accuracy (`gradeErr`: measured, where `err` is a fixed cost that only ranks this reading against others)
      clean -= Math.min(30, (r.gradeErr ?? r.err ?? 0) * 120);
      // pauses / segmentation inside the trick
      const pauseOK = (OBSTACLE_TRICKS.find(x => x.name === r.name) || {}).pauseOK || 0; // a level-out hover that is part of the trick
      for (let i = 0; i < used.length - 1 && !r.segmentedOK; i++) {
        const gap = used[i + 1].t0 - used[i].t1;
        if (gap > 0.22 && gap > pauseOK) {
          clean -= Math.min(30, (gap - 0.22) * 90);
          notes.push('segmented');
        }
      }
      if (!r.segmentedOK)
        for (const t of used)
          if (t.maxGap > 0.1) {
            clean -= Math.min(50, (t.maxGap - 0.06) * 180);
            notes.push('stalled mid-rotation');
          }
      // off-axis wobble
      for (const t of used) {
        const off = t.offRatio - this.camSpare(t);
        if (off > 0.35) {
          clean -= Math.min(20, (off - 0.35) * 60);
          notes.push('off-axis');
        }
      }
      // leftover rotation tokens not part of the trick
      const extra = allToks.length - used.length;
      if (extra > 0 && r.obstacle) {
        clean -= 8 * extra;
        notes.push('extra rotation');
      }
      clean = Math.round(clamp(clean, 0, 100));
      let exec = clean >= 70 ? 'CLEAN' : 'SLOPPY';
      const bumps = contacts.filter(c => !c.tap);
      if (bumps.length) {
        exec = 'BUMP';
        notes.push('contact');
      }
      return { exec, clean, notes };
    }
    continuousDetectors(d, dt, t, rc, firstNew) {
      const up = d.up(),
        speed = len(d.vel);
      // Wall tap: gentle contact with a wall surface, bottom of the whoop toward the wall
      if (!this.liveTaps && d.contactThisStep && d.armed && !d.contactGround && d.contactNormal && Math.abs(d.contactNormal.y) < 0.5) {
        const o = this.world.objs[d.contactOwner];
        if (
          o &&
          (o.kind === 'wall' || o.kind === 'building' || o.wallNormal) &&
          dot(up, d.contactNormal) > 0.55 &&
          d.lastImpact < 3 &&
          t - this.lastTap > 1.2
        ) {
          this.lastTap = t;
          this.contacts.forEach(c => {
            if (t - c.t < 0.05) c.tap = true;
          });
          this.emit({ name: 'Wall Tap', exec: 'CLEAN', clean: Math.round(100 - d.lastImpact * 10), obstacle: o.name, continuous: true });
        }
      }
      // Wall ride: travel along a wall, close, rolled so that thrust axis points away from wall
      // pilot feedback (x2): with a steep camera you can't get flat against the wall, so the frame doesn't need to be close:
      // start within ~0.9 m with the belly turned toward the wall (roll ≥ ~35° even when pitched forward), then hold the ride
      // out to 1.3 m and through short wobbles (0.25 s). Must be travelling along the wall, not turning away from it.
      const w = this.nearWall(d),
        WR0 = this.wallRide;
      const along = w && speed > 0.5 && Math.abs(dot(d.vel, w.n)) / speed < 0.6,
        tiltW = w ? dot(up, w.n) : 0;
      const riding =
        w && along && speed > 1.0 && d.armed && !d.crashed && (WR0 ? w.dist < 1.3 && tiltW > 0.25 : w.dist < 0.9 && tiltW > 0.4);
      if (riding) {
        if (!this.wallRide) {
          const f0 = d.fwd();
          this.wallRide = {
            t0: t,
            p0: v3(d.pos.x, d.pos.y, d.pos.z),
            n0: w.n,
            h0: Math.atan2(f0.x, f0.z),
            name: w.name,
            contact: false,
            fd: 0,
            n: 0
          };
        }
        const WR = this.wallRide;
        WR.lastIn = t;
        // a banked turn away from the wall isn't a ride: the heading swings round and the quad drifts off the wall
        {
          const fh = d.fwd();
          let dh = Math.atan2(fh.x, fh.z) - WR.h0;
          dh = Math.atan2(Math.sin(dh), Math.cos(dh));
          WR.ok = Math.abs(dh) * R2D < 20 && dot(sub(d.pos, WR.p0), WR.n0) < 0.35;
        }
        if (d.contactThisStep) WR.contact = true;
        const f = d.fwd();
        WR.fd += speed > 0.5 ? dot(f, d.vel) / speed : 0;
        WR.n++;
        if (!WR.emitted && WR.ok && t - WR.t0 > 0.35 && len(sub(d.pos, WR.p0)) > 1.2) {
          // live: scores the moment it qualifies
          WR.emitted = true;
          WR.name2 = WR.fd / Math.max(1, WR.n) < -0.4 ? 'Reverse Wall Ride' : 'Wall Ride';
          this.emit({ name: WR.name2, exec: WR.contact ? 'BUMP' : 'CLEAN', clean: 90, obstacle: WR.name, continuous: true, live: true });
        }
      } else if (this.wallRide && !d.crashed && t - this.wallRide.lastIn < 0.25) {
        // brief wobble off the wall: still the same ride
      } else if (this.wallRide) {
        const L = len(sub(d.pos, this.wallRide.p0));
        const backward = this.wallRide.fd / Math.max(1, this.wallRide.n) < -0.4;
        if (!this.wallRide.emitted && this.wallRide.ok && this.wallRide.lastIn - this.wallRide.t0 > 0.35 && L > 1.2 && !d.crashed)
          this.emit({
            name: backward ? 'Reverse Wall Ride' : 'Wall Ride',
            exec: this.wallRide.contact ? 'BUMP' : 'CLEAN',
            clean: 90,
            obstacle: this.wallRide.name,
            continuous: true
          });
        this.wallRide = null;
      }
      // Dive (TPW, and the pilot's definition after it was called far too often: 24 calls in 35 minutes, 3 of 4 judged
      // wrong). A dive is ONE committed descent: nose down, falling fast, pulled out level near the ground. It counts
      //   - in the open only from really high up (12 m or more, dropping at least 9 m), or
      //   - beside a tall structure (a wall or building within 3 m for most of the way down), from 6 m, dropping 4.5 m:
      //     "almost a wall ride, but not quite, just a diving motion".
      // Coming down from height in a glide, a spiral or a tumble is just coming down.
      {
        const D = this.dive,
          vy = d.vel.y,
          f = d.fwd();
        if (!D) {
          if (d.armed && !d.crashed && vy < -3 && d.pos.y >= 6)
            this.dive = { t0: t, y0: d.pos.y, T: 0, nose: 0, near: 0, minVy: vy, hit: false, lvl: 0, name: null, rot: this.totRot || 0 };
        } else if (d.crashed || !d.armed) this.dive = null;
        else {
          if (vy < -1.5) {
            D.T += dt;
            D.lvl = 0;
            D.minVy = Math.min(D.minVy, vy);
            if (f.y < -0.42) D.nose += dt; // nose at least 25 degrees below level
            if (Math.round(t * 1000) % 20 === 0) {
              let best = null;
              for (const o of this.world.objs) {
                if (!(o.kind === 'wall' || o.kind === 'building')) continue;
                for (const pr of o.prims) {
                  if (pr.type !== 'box' || pr.aabb.max.y < d.pos.y - 0.5) continue;
                  const r = sphereVs(pr, d.pos, 3.0);
                  if (r && Math.abs(r.n.y) <= 0.3 && (!best || r.d > best.d)) best = { d: r.d, name: o.name };
                }
              }
              if (best) {
                D.near += 0.02;
                D.name = best.name;
              }
            }
            if (d.contactThisStep && d.lastImpact > 0.6) D.hit = true;
          } else {
            D.lvl += dt; // levelling out: judge it once the descent has clearly ended
            if (D.lvl > 0.12) {
              const drop = D.y0 - d.pos.y,
                beside = D.T > 0 && D.near / D.T >= 0.5,
                tumble = (this.totRot || 0) - D.rot > 420;
              const committed =
                D.T >= 0.5 && D.nose / D.T >= 0.4 && D.minVy <= -7 && !D.hit && !tumble && up.y > UP_UPRIGHT && d.pos.y < 3.5;
              if (committed && beside && D.y0 >= 6 && drop >= 4.5)
                this.emit({
                  name: 'Building Dive',
                  exec: 'CLEAN',
                  clean: beside ? 95 : 90,
                  obstacle: beside ? D.name : 'open air',
                  continuous: true
                }); /* owner, 2026-12-05: only at a building (the site's text); the open-air dive of 2026-11-23 is gone */
              this.dive = null;
            }
          }
          if (this.dive && t - D.t0 > 8) this.dive = null;
        }
      }
      // Stall rewind: climb (>2.5 m/s up) beside something tall, stall, come back down without rotating
      if (d.vel.y > 2.5 && d.armed && !this.climb) this.climb = { t0: t, y0: d.pos.y, p0: v3(d.pos.x, 0, d.pos.z), rot: 0, peak: d.pos.y };
      if (this.climb) {
        const rr = d.pilotRates();
        this.climb.rot += (Math.abs(rr[0]) + Math.abs(rr[1])) * dt;
        this.climb.peak = Math.max(this.climb.peak, d.pos.y);
        if (d.vel.y < -2.5 && this.climb.peak - this.climb.y0 > 2.5 && this.climb.rot < 120 && this.nearTall(d, 3)) {
          const back = Math.hypot(d.pos.x - this.climb.p0.x, d.pos.z - this.climb.p0.z);
          if (back < 2.5) this.emit({ name: 'Stall Rewind', exec: 'CLEAN', clean: 88, obstacle: this.nearTall(d, 3), continuous: true });
          this.climb = null;
        } else if (t - this.climb.t0 > 4 || this.climb.rot > 200) this.climb = null;
      }
      // Slide Disarm (TPW: disarm on the move, slide across the ground or an object's surface, re-arm before stopping, fly
      // away). The slide itself is measured here; arming events start and finish it (onArmChange), postStep confirms the
      // fly-away. Any surface counts, not just the ground (pilot: sliding over things is the fun of it).
      if (d.contactThisStep) this.lastTouch = t;
      this.stickTick(d, t);
      this.deadTick(d, t);
      this.cornerTick(d, dt, t);
      this.uhTick(d, t);
      this.splitViewTick(d, t);
      this.cubeViewTick(d, t);
      this.juicyViewTick(d, t);
      this.halfMattyViewTick(d, t);
      this.trippyViewTick(d, t);
      this.mattyLapTick(t, firstNew);
      this.siteTick(d, t, firstNew);
      this.rollbackTick(d, t, firstNew);
      const sl = this.slide;
      if (sl) {
        const hs = Math.hypot(d.vel.x, d.vel.z);
        if (d.contactThisStep && d.contactNormal && d.contactNormal.y > 0.5) {
          sl.lastC = t;
          const o = this.world.objs[d.contactOwner];
          sl.surface = d.contactGround || !o ? 'the ground' : o.name;
        }
        const on = t - sl.lastC < 0.15;
        if (on) sl.dist += hs * dt;
        if (on && hs < 0.15) {
          if (sl.stopT == null) sl.stopT = t;
        } else sl.stopT = null;
        if (d.crashed || t - sl.t > 10 || (sl.stopT != null && t - sl.stopT > 1.0)) this.slide = null; // came to rest: the moment has passed
      }
    }
    // The tumble fallback sees roll as well as pitch. A roll onto the back followed by
    // a short pitch out can look like a whole forward flip once the roll token is gone.
    mattyFallback(over, under) {
      const a = this.attAt(over.t - 0.5),
        b = this.attAt(under.t + 0.1);
      if (!a || !b || a[1] < UP_UPRIGHT || a[4] - b[4] >= ML_PITCH[0]) return 'Matty Flip';
      let entry, last;
      for (const h of this.attLog) {
        if (h[0] < a[0]) continue;
        if (h[0] > under.t) break;
        if (!entry) {
          if (Math.abs(h[4] - a[4]) > HM_IN_PITCH) break;
          if (h[1] < UP_INV && Math.abs(h[3] - a[3]) >= HM_ROLL) entry = h;
        }
        if (entry) {
          if (h[1] >= UP_INV) break;
          last = h;
        }
      }
      if (!entry) return 'Matty Flip';
      // Pilot-labelled Split Yaws: a half roll, a distinct inverted half yaw, then pitch out backward.
      const yaw = Math.abs(last[5] - entry[5]);
      return yaw >= 120 && yaw <= TB_YAW_MAX && yaw > Math.abs(last[3] - entry[3]) && entry[4] - b[4] >= 90 ? 'Split Yaw' : null;
    }
    // the attitude log's row at (or just after) time t
    attAt(t) {
      const H = this.attLog;
      if (!H || !H.length) return null;
      let lo = 0,
        hi = H.length - 1;
      while (lo < hi) {
        const m = (lo + hi) >> 1;
        if (H[m][0] < t) lo = m + 1;
        else hi = m;
      }
      return H[lo];
    }
    // the camera's own up (y) and line of sight for a fb sample: the body's, tilted up by the camera angle
    camUpY(x) {
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R);
      return x.up.y * c - x.f.y * s;
    }
    camFwd(x) {
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R);
      return v3(x.f.x * c + x.up.x * s, x.f.y * c + x.up.y * s, x.f.z * c + x.up.z * s);
    }
    // the grade of a trick read from the picture: how it was flown (moveGrade), or `bump` % after a knock on the way
    viewGrade(name, t0, t1, bump, note) {
      if (bump) return { exec: 'BUMP', clean: bump, notes: [note] };
      const g = this.moveGrade(name, t0, t1) || { exec: 'SLOPPY', clean: 69, notes: ['too little recorded to grade it'] };
      return { ...g, notes: [note, ...g.notes] };
    }
    // Split S by the picture (SV_* above): a candidate opens when the picture turns upside down having rolled there, and is judged
    // each tick until the picture is upright and the travel has come round (SPLIT_WAIT), or it runs out of time
    // looking up at the sky with the nose up too (a loop's way up): a high camera sees sky in level flight, and that is no loop
    svSky(x) {
      return this.camFwd(x).y > SV_SKY && x.f.y > SV_NOSE;
    }
    splitViewTick(d, t) {
      if (!this.fb || !this.fb.length || !this.attLog || this.attLog.length < 2 || this.attLog[0].length < 8) return;
      if (this.svT != null && t - this.svT < 0.05 && t >= this.svT) return;
      this.svT = t;
      if (!d.armed || d.crashed) {
        this.sv = null;
        return;
      }
      const F = this.fb,
        now = F[F.length - 1],
        cu = this.camUpY(now);
      let S = this.sv;
      if (S && !S.done && (t < S.a.t || t - S.a.t > SPLIT_LOOK + SPLIT_WAIT || (S.upT != null && t - S.upT > SPLIT_WAIT)))
        S = this.sv = null;
      if (S && S.done && (S.said || t < S.ready || t - S.ready > SV_LATE_OVER + 0.5)) S = this.sv = null;
      if (!S) {
        // upside down in the picture, or (a high camera, half rolled from a nose-down cruise) looking straight down at the ground
        if (cu >= UP_INV && (this.camFwd(now).y >= SV_DOWN || cu >= 0.2)) return;
        // the picture upright and the view near level within the last 2 s, before it rolled SV_ROLL round the line of sight: the latest such
        // moment, then back to where that roll began (only while it keeps growing: an earlier roll the other way is another move)
        const hn = this.attLog[this.attLog.length - 1],
          ok = x => this.camUpY(x) >= UP_UPRIGHT && this.camFwd(x).y > SV_DOWN,
          rollFrom = x => {
            const h = this.attAt(x.t);
            return h ? Math.abs(hn[6] - h[6]) : 0;
          };
        let i = F.length - 1;
        while (i >= 0 && t - F[i].t <= 2 && !(ok(F[i]) && rollFrom(F[i]) >= SV_ROLL)) i--;
        if (i < 0 || t - F[i].t > 2) return;
        while (i > 0 && t - F[i - 1].t <= 2.5 && ok(F[i - 1]) && rollFrom(F[i - 1]) > rollFrom(F[i]) + 0.5) i--;
        const a = F[i];
        // the whole roll it is part of: a 540 or a full roll passes upright on the way, and is not a Split S's half roll
        {
          let j = i;
          while (j > 0 && t - F[j - 1].t <= 4 && rollFrom(F[j - 1]) > rollFrom(F[j]) + 0.5) j--;
          if (rollFrom(F[j]) > SV_ROLL_MAX) return;
        }
        // from a cruise: not looking up at the sky in the second before or since (a loop's top, a roll at the top of a loop is an Immelmann's or a Power Roll's)
        if (this.fbIn(a.t - 1, t).some(x => this.svSky(x))) return;
        S = this.sv = { a, mT: t, mCu: cu, done: false };
        return;
      }
      if (S.done) return this.splitViewSay(t);
      {
        const hA0 = this.attAt(S.a.t),
          hN = this.attLog[this.attLog.length - 1];
        if (hA0 && Math.abs(hN[6] - hA0[6]) > 300) return (this.sv = null); // rolled on past a half roll: a roll, not a Split S
        if (hA0 && hN[7] - hA0[7] - Math.abs(hN[6] - hA0[6]) > SV_SPIN) return (this.sv = null); // spinning on its back: an Inverted Yaw Spin
      }
      if (cu < S.mCu) {
        S.mCu = cu;
        S.mT = t;
      }
      if (cu < UP_UPRIGHT) {
        S.upT = null;
        return;
      }
      if (S.upT == null) S.upT = t;
      const W = this.fbIn(S.a.t, t);
      if (W.length < 6) return;
      const fa = this.camFwd(S.a),
        fb = this.camFwd(now),
        ha = Math.hypot(fa.x, fa.z),
        hb = Math.hypot(fb.x, fb.z),
        sp = Math.hypot(now.v.x, now.v.y, now.v.z);
      if (ha >= 0.3 && hb >= 0.3 && (fa.x * fb.x + fa.z * fb.z) / (ha * hb) > 0.5) return (this.sv = null); // upright again looking the same way: a roll, let it be called
      if (ha < 0.3 || hb < 0.3 || sp < 1.2) return;
      if ((fa.x * fb.x + fa.z * fb.z) / (ha * hb) > -0.5) return; // looking the other way
      const sh = Math.hypot(now.v.x, now.v.z);
      if (dot(now.v, fb) / sp < 0.3 && !(sh >= 1.2 && (now.v.x * fb.x + now.v.z * fb.z) / (sh * hb) >= 0.3)) return; // and flying toward what the camera sees
      const after = W.filter(x => x.t >= S.mT);
      if (!after.length || Math.min(...after.map(x => this.camFwd(x).y)) > SV_DOWN) return;
      // never looking up at the sky on the way down (a half loop up, an Immelmann's way); a swoop up after the bottom is the way out
      const lowT = after.reduce((m, x) => (this.camFwd(x).y < this.camFwd(m).y ? x : m), after[0]).t;
      if (W.some(x => x.t <= lowT && this.svSky(x))) return (this.sv = null);
      if (Math.max(...W.filter(x => x.t <= S.mT).map(x => x.p.y)) - Math.min(...W.filter(x => x.t >= S.mT).map(x => x.p.y)) < SPLIT_DROP)
        return; // lower than the top of the roll
      const hA = this.attAt(S.a.t),
        hM = this.attAt(S.mT),
        hB = this.attLog[this.attLog.length - 1];
      if (!hA || !hM) return;
      if (Math.abs(hB[6] - hM[6]) > 120) return (this.sv = null); // rolled on (an Inverted Yaw Spin's half roll out, a whole roll)
      if (hB[4] - hM[4] < SV_PULL) return; // the pull through
      if (hB[4] - hM[4] > 180 + SV_ON) return (this.sv = null); // pitched on round a whole loop: a Powerloop's way
      if (this.contacts.some(c => c.t >= S.a.t && c.t <= t && (c.impact || 0) > 0.8)) return (this.sv = null);
      if (Math.abs(hB[6] - hA[6]) > SV_ROLL_MAX) return (this.sv = null); // more than a half roll in all: a roll that came round
      S.done = true;
      S.ready = t;
    }
    // Phase 4A: the two timing rules replayed together in 3C. Only shorten
    // a wait with a recent, upright, quiet exit. Missing history keeps the wait.
    stableTimingExit(t) {
      const h = this.fbIn(t - 0.16, t);
      if (h.length < 10 || h[0].t > t - 0.13 || h[h.length - 1].t < t - 0.03) return false;
      if (h.some(x => x.up.y < 0.55) || this.contacts.some(x => x.t >= t - 0.25)) return false;
      return this.sweptBetween(t - 0.16, t, h) <= 20;
    }
    // Only open-air reversals can settle early. Keep the full observation
    // window if a Roll competes or the next rotation has already started.
    splitViewDelay(state, t, over) {
      if (over || t - state.ready < 0.85 || t - state.ready >= SV_LATE) return SV_LATE;
      const overlap = (a, b) => b >= state.a.t - 0.2 && a <= state.ready;
      if (
        this.pend.some(p => p.name === 'Roll' && overlap(p.t0, p.tDone)) ||
        (this.callLog || []).some(p => p.name === 'Roll' && overlap(p.t0, p.t1)) ||
        this.cur.some(k => k && k.raw >= 45) ||
        !this.stableTimingExit(t)
      ) return SV_LATE;
      const first = this.camFwd(state.a),
        now = this.fb[this.fb.length - 1],
        f = this.camFwd(now),
        h = Math.hypot(f.x, f.z),
        a = Math.hypot(first.x, first.z),
        v = Math.hypot(now.v.x, now.v.z);
      if (h < 0.3 || a < 0.3 || v < 1.2) return SV_LATE;
      const reversal = -(first.x * f.x + first.z * f.z) / (a * h),
        forward = (now.v.x * f.x + now.v.z * f.z) / (v * h);
      if (reversal >= 0.85 && forward >= 0.75) return 0.85;
      if (reversal >= 0.65 && forward >= 0.55) return 1;
      return SV_LATE;
    }
    // Larger overlapping tricks still take priority over the camera's Split S.
    splitViewSay(t) {
      const S = this.sv;
      if (!S || !S.done || S.said) return;
      // over something on the way: a Matty or a stall rewind may still come round to the pass back under it, so wait longer for it
      const overT = this.crossLog.some(c => c.kind === 'O' && c.t >= S.a.t - 0.6 && c.t <= S.ready);
      const delay = this.splitViewDelay(S, t, overT);
      if (t - S.ready < (overT ? SV_LATE_OVER : delay)) return;
      S.said = true;
      // still pitching on the same way after it came upright: the pull ran on into a loop (a half roll into a Powerloop), not a Split S
      {
        const hR = this.attAt(S.ready),
          hL = this.attAt(S.ready + delay),
          hM = this.attAt(S.mT);
        if ((hR && hL && hL[4] - hR[4] > SV_ON) || (hM && hL && hL[4] - hM[4] > 180 + SV_ON)) return;
      }
      const a = S.a.t,
        over = (x0, x1) => x1 >= a - 0.2 && x0 <= S.ready;
      if ((this.callLog || []).some(c => c.name && !SV_OVER.has(c.name) && over(c.t0, c.t1))) return;
      if ((this.pend || []).some(p => !SV_OVER.has(p.name) && over(p.t0, p.tDone))) return;
      for (const k of this.toks) if (k.t1 > a - 0.1 && k.t0 <= S.ready) k.usedUntil = Math.max(k.usedUntil, k.t1);
      this.pend = (this.pend || []).filter(p => !(p.tDone > a + 0.2 && p.t0 < S.ready && SV_OVER.has(p.name)));
      const near = this.crossLog.filter(c => c.kind === 'U' && c.t >= S.mT - 0.3 && c.t <= S.ready).pop();
      this.emit({
        name: 'Split S',
        ...this.viewGrade(
          'Split S',
          a,
          S.ready,
          false,
          'read from the picture: rolled upside down, looked down through the ground, came out the other way'
        ),
        toks: [],
        dur: +(S.ready - a).toFixed(2),
        obstacle: near ? near.name : 'open air',
        openAir: !near
      });
    }
    // a call of one of a Split S's pieces waits while the picture is upside down after a roll (splitViewTick decides)
    splitViewComing(p) {
      const S = this.sv;
      return !!(S && !S.said && SV_OVER.has(p.name) && p.tDone >= S.a.t + 0.2);
    }
    // Rubik's Cube by the picture (CV_* above): opens when the picture turns upside down by a pitch, judged when it is upright again
    cubeViewTick(d, t) {
      if (!this.fb || !this.fb.length || !this.attLog || this.attLog.length < 2 || this.attLog[0].length < 8) return;
      if (this.cvT != null && t - this.cvT < 0.05 && t >= this.cvT) return;
      this.cvT = t;
      let C = this.cv;
      // once seen, a cube is said even if the quad hits something on the way out of it
      if (C && C.done) {
        if (C.said || t < C.ready || t - C.ready > CV_LATE + 0.5) C = this.cv = null;
        else return this.cubeViewSay(t);
      }
      if (!d.armed || d.crashed) {
        this.cv = null;
        return;
      }
      const F = this.fb,
        now = F[F.length - 1],
        cu = this.camUpY(now),
        hN = this.attLog[this.attLog.length - 1];
      if (C && (t < C.a.t || t - C.a.t > CV_MAX)) C = this.cv = null;
      if (!C) {
        if (cu >= UP_INV) return;
        // the picture upright within the last 1.2 s, then over onto its back by a pitch, not a roll about the line of sight
        let i = F.length - 1;
        while (i >= 0 && t - F[i].t <= 1.2 && this.camUpY(F[i]) < 0.6) i--;
        if (i < 0 || t - F[i].t > 1.2) return;
        const a = F[i],
          hA = this.attAt(a.t);
        if (!hA) return;
        const dP = hN[4] - hA[4];
        if (Math.abs(dP) < CV_PITCH || Math.abs(hN[6] - hA[6]) > CV_IN_ROLL) return;
        // over by flipping down past the ground, not up through the sky: that is a loop's way over (a Power Roll's, an Immelmann's)
        if (this.fbIn(a.t - 0.3, t).some(x => this.camFwd(x).y > SV_SKY)) return;
        this.cv = { a, hA, s: Math.sign(dP), i1: hN, i2: hN, done: false };
        return;
      }
      if (cu < UP_UPRIGHT) C.upT = null;
      else if (C.upT == null) C.upT = t;
      if (cu < UP_INV) {
        C.i2 = hN;
        // came to rest on its back after the roll (an Eject Roll ends upside down): not a cube
        const hS = this.attAt(t - 0.2);
        if (t - C.a.t > 0.8 && hS && hN[2] - hS[2] < 20) this.cv = null;
        return;
      }
      const roll = Math.abs(C.i2[6] - C.i1[6]),
        hP = this.attAt(t - 0.15),
        rolling = hP && Math.abs(hN[6] - hP[6]) >= 15;
      // the right way up again with no roll (a flip, an Inverted Rewind), or a roll that stopped short (a Juicy Flick's half roll): not a
      // cube. Half way round a cube's roll the picture is upright too, but still turning
      if (cu >= UP_UPRIGHT && Math.abs(hN[6] - C.i1[6]) < 60) return (this.cv = null);
      if (roll < CV_ROLL_MIN && (!rolling || (C.upT != null && t - C.upT >= CV_UP_WAIT))) return (this.cv = null);
      if (cu < UP_UPRIGHT) return;
      if (roll < CV_ROLL_MIN) return; // half way round the roll the picture passes upright: wait for the rest
      const outP = C.s * (hN[4] - C.i2[4]),
        outR = Math.abs(hN[6] - C.i2[6]),
        tot = C.s * (hN[4] - C.hA[4]);
      if (roll > CV_ROLL_MAX) return (this.cv = null);
      if (outP < CV_OUT || outR > 130 || outR > outP || tot < CV_TOTAL) return (this.cv = null);
      C.bump = this.contacts.some(c => c.t >= C.a.t && c.t <= t && (c.impact || 0) > 0.8); // hit on the way: a bumped cube, still a cube
      C.done = true;
      C.ready = t;
    }
    cubeViewSay(t, now) {
      const C = this.cv;
      if (!C || !C.done || C.said || (!now && t - C.ready < CV_LATE)) return;
      C.said = true;
      const a = C.a.t,
        over = (x0, x1) => x1 >= a - 0.2 && x0 <= C.ready;
      if ((this.callLog || []).some(c => c.name && !CV_OVER.has(c.name) && over(c.t0, c.t1))) return;
      if ((this.pend || []).some(p => !CV_OVER.has(p.name) && over(p.t0, p.tDone))) return;
      for (const k of this.toks) if (k.t1 > a - 0.1 && k.t0 <= C.ready) k.usedUntil = Math.max(k.usedUntil, k.t1);
      this.pend = (this.pend || []).filter(p => !(p.tDone > a + 0.2 && p.t0 < C.ready && CV_OVER.has(p.name)));
      this.emit({
        name: "Rubik's Cube",
        ...this.viewGrade(
          "Rubik's Cube",
          a,
          C.ready,
          C.bump && 40,
          'read from the picture: over by a pitch, a whole roll round the line of sight, back up by a pitch'
        ),
        toks: [],
        dur: +(C.ready - a).toFixed(2),
        obstacle: 'open air',
        openAir: true
      });
    }
    // Juicy Flick by the picture (JV_* above): opens when the picture turns upside down by a forward pitch, judged JV_AFTER after it is upright
    juicyViewTick(d, t) {
      if (!this.fb || !this.fb.length || !this.attLog || this.attLog.length < 2 || this.attLog[0].length < 8) return;
      if (this.jvT != null && t - this.jvT < 0.05 && t >= this.jvT) return;
      this.jvT = t;
      let J = this.jv;
      if (!d.armed || d.crashed) {
        this.jv = null;
        return;
      }
      const F = this.fb,
        now = F[F.length - 1],
        cu = this.camUpY(now),
        hN = this.attLog[this.attLog.length - 1];
      if (J && (t < J.a.t || (!J.upT && t - J.a.t > JV_MAX) || (J.upT && t - J.upT > JV_AFTER + 0.3))) J = this.jv = null;
      if (!J) {
        if (cu >= UP_INV) return;
        let i = F.length - 1;
        while (i >= 0 && t - F[i].t <= 0.8 && this.camUpY(F[i]) < 0.6) i--;
        if (i < 0 || t - F[i].t > 0.8) return;
        const a = F[i],
          hA = this.attAt(a.t);
        if (!hA) return;
        if (hN[4] - hA[4] > -JV_PITCH || Math.abs(hN[6] - hA[6]) > JV_IN_ROLL) return; // forward, by a pitch
        if ((hA[4] - hN[4]) / Math.max(t - a.t, 0.05) < JV_RATE) return; // quickly
        if (this.fbIn(a.t - 0.3, t).some(x => this.camFwd(x).y > SV_SKY)) return; // not over the top of a loop
        this.jv = { a, hA, i1: hN, upT: 0 };
        return;
      }
      if (!J.upT) {
        if (cu < UP_INV) {
          J.i1 = hN; // still going over: the roll counts from the last moment on its back
          return;
        }
        if (cu < 0.4) return;
        const roll = Math.abs(hN[6] - J.i1[6]),
          pit = Math.abs(hN[4] - J.i1[4]);
        if (roll < JV_ROLL[0]) {
          if (roll < 40 && cu >= UP_UPRIGHT) this.jv = null; // up again with no roll: a flip
          return;
        }
        if (roll > JV_ROLL[1] || pit > roll) return (this.jv = null);
        J.upT = t;
        J.hU = hN;
        J.sR = Math.sign(hN[6] - J.i1[6]);
        return;
      }
      const dR = J.sR * (hN[6] - J.hU[6]),
        dP = Math.abs(hN[4] - J.hU[4]);
      if (dR >= JV_GO && dR >= JV_CUBE * dP) return (this.jv = null); // the roll carried on: a cube's
      if (t - J.upT < JV_AFTER) return;
      this.jv = null;
      const a = J.a.t,
        e = J.upT,
        over = (x0, x1) => x1 >= a - 0.2 && x0 <= e;
      if ((this.callLog || []).some(c => c.name && !JV_OVER.has(c.name) && over(c.t0, c.t1))) return;
      if ((this.pend || []).some(p => !JV_OVER.has(p.name) && over(p.t0, p.tDone))) return;
      for (const k of this.toks) if (k.t1 > a - 0.1 && k.t0 <= e) k.usedUntil = Math.max(k.usedUntil, k.t1);
      this.pend = (this.pend || []).filter(p => !(p.tDone > a + 0.2 && p.t0 < e && JV_OVER.has(p.name)));
      if (this.cv && !this.cv.said && this.cv.a.t <= e && this.cv.a.t >= a - 0.3) this.cv = null;
      this.emit({
        name: 'Juicy Flick',
        ...this.viewGrade(
          'Juicy Flick',
          a,
          e,
          false,
          'read from the picture: over by a forward pitch, a half roll back upright'
        ),
        toks: [],
        dur: +(e - a).toFixed(2),
        obstacle: 'open air',
        openAir: true
      });
    }
    juicyViewComing(p) {
      const J = this.jv;
      return !!(J && JV_OVER.has(p.name) && p.tDone >= J.a.t + 0.2);
    }
    // Half Matty by the picture (HM_* above): opens when the picture rolls upside down, judged HM_WAIT after it is upright again by a forward pitch
    halfMattyViewTick(d, t) {
      if (!this.fb || !this.fb.length || !this.attLog || this.attLog.length < 2 || this.attLog[0].length < 8) return;
      if (this.hmT != null && t - this.hmT < 0.05 && t >= this.hmT) return;
      this.hmT = t;
      let H = this.hm;
      if (!d.armed || d.crashed) {
        this.hm = null;
        return;
      }
      const F = this.fb,
        now = F[F.length - 1],
        cu = this.camUpY(now),
        hN = this.attLog[this.attLog.length - 1];
      if (H && (t < H.a.t || (!H.upT && t - H.a.t > HM_MAX) || (H.upT && t - H.upT > HM_WAIT + 0.3))) H = this.hm = null;
      if (!H) {
        if (cu >= UP_INV) return;
        let i = F.length - 1;
        while (i >= 0 && t - F[i].t <= 0.8 && this.camUpY(F[i]) < 0.6) i--;
        if (i < 0 || t - F[i].t > 0.8) return;
        const a = F[i],
          hA = this.attAt(a.t);
        if (!hA) return;
        if (Math.abs(hN[4] - hA[4]) > HM_IN_PITCH && Math.abs(hN[4] - hA[4]) > Math.abs(hN[6] - hA[6])) return;
        if (this.fbIn(a.t - HM_UP, a.t).some(x => this.camUpY(x) < UP_UPRIGHT)) return; // from flying upright, not passing through it in a roll
        this.hm = { a, hA, i1: hN, lo: cu, upT: 0 };
        return;
      }
      if (!H.upT) {
        if (cu < UP_INV) {
          const r0 = Math.abs(hN[6] - H.hA[6]),
            p0 = Math.abs(hN[4] - H.hA[4]);
          if (cu < H.lo && p0 > HM_IN_PITCH && p0 > r0) return (this.hm = null); // went over by a pitch: a flip, a Juicy Flick, a Snapback
          if (cu < H.lo) (H.lo = cu), (H.i1 = hN); // the most upside-down moment
          return;
        }
        if (cu < UP_UPRIGHT) return;
        const pit = hN[4] - H.i1[4],
          roll = Math.abs(hN[6] - H.i1[6]);
        const inR = Math.abs(H.i1[6] - H.hA[6]),
          inP = Math.abs(H.i1[4] - H.hA[4]);
        if (inR < HM_ROLL || inP > HM_IN_PITCH) return (this.hm = null); // over by a roll
        if (pit > -HM_PITCH || roll > HM_OUT_ROLL) return (this.hm = null); // back up by a forward pitch, not by rolling on
        H.upT = t;
        return;
      }
      if (t - H.upT < HM_WAIT) return;
      this.hm = null;
      const a = H.a.t,
        e = H.upT,
        b = now,
        h0 = Math.hypot(H.a.f.x, H.a.f.z),
        h1 = Math.hypot(b.f.x, b.f.z),
        sp = Math.hypot(b.v.x, b.v.z);
      if (h0 < 0.3 || h1 < 0.3 || sp < 1) return;
      if ((H.a.f.x * b.f.x + H.a.f.z * b.f.z) / (h0 * h1) > -0.3) return; // it faces the other way
      if ((b.v.x * b.f.x + b.v.z * b.f.z) / (sp * h1) > -HM_BACK) return; // flying backward
      const bump = this.contacts.some(c => c.t >= a && c.t <= t && (c.impact || 0) > 0.8); // a knock on the way: still the trick, graded BUMP
      const over = (x0, x1) => x1 >= a - 0.2 && x0 <= e;
      if ((this.callLog || []).some(c => c.name && !HM_OVER.has(c.name) && over(c.t0, c.t1))) return;
      if ((this.callLog || []).some(c => c.name === 'Half Matty' && c.t0 >= a - 0.2 && c.t0 <= e)) return;
      if ((this.pend || []).some(p => !HM_OVER.has(p.name) && over(p.t0, p.tDone))) return;
      if (this.toks.some(k => k.ax === 'Y' && k.raw >= 135 && k.t1 >= a - 1 && k.t1 <= a + 0.3)) return; // a yaw round first: a Stall Half Matty Rewind's, the rules read it
      const u = this.crossLog.filter(c => (c.kind === 'U' || c.kind === 'G') && c.t >= a && c.t <= e + HM_UNDER).pop();
      for (const k of this.toks) if (k.t1 > a - 0.1 && k.t0 <= e) k.usedUntil = Math.max(k.usedUntil, k.t1);
      this.pend = (this.pend || []).filter(
        p => !(HM_OVER.has(p.name) && p.t0 < e && (p.tDone > a + 0.2 || (p.toks || []).some(k => k.t1 > a - 0.1)))
      );
      if (this.halfMattyMissed(a, e, H.i1[0])) return; // the pass back under never came: nothing, and nothing smaller made of the same turns
      const pd = pendulumStep(this.hmChain, {
        name: 'Half Matty',
        obstacle: u ? u.name : 'open air',
        t0: a,
        tDone: e,
        at: this.passLine(u)
      });
      this.hmChain = pd.chain;
      this.emit({
        name: pd.name,
        draft: pd.name === 'Half Matty Pendulum',
        ...this.viewGrade(
          'Half Matty',
          a,
          e,
          bump && 30,
          'read from the picture: a half roll onto its back, a forward half flip out, flying backward'
        ),
        toks: [],
        dur: +(e - a).toFixed(2),
        obstacle: u ? u.name : 'open air',
        openAir: !u
      });
    }
    // A Half Matty that did not come back under. Missed: it pulled out short, was upright again, and then flew back over the very thing with
    // nothing passed under or through since it was on its back (tb, its most upside-down moment: a pass before that is the way in); or it dived in
    // from above on its back, through an opening that lies flat, before any other (one that lies flat and was gone through upright is no way in
    // at a side), and passed under nothing after it. Going over a thing on its back is only the way in, and in empty air, or in at one side of a
    // stack and out at another, it counts (bob's 20 blind clips, 2026-12-28).
    halfMattyMissed(a, e, tb) {
      const X = this.crossLog.filter(c => c.t >= a && c.t <= e + HM_UNDER),
        first = X.find(c => c.kind === 'G' && !(c.flat && c.up.y >= 0));
      if (first && first.flat && first.vy < 0 && first.t < e && !X.some(c => c.kind === 'U' && c.t > first.t)) return true;
      if (X.some(c => (c.kind === 'U' || c.kind === 'G') && c.t >= tb)) return false;
      return X.some(c => c.kind === 'O' && c.t > e + 0.1 && (c.hOver ?? 9) < HM_SKIM);
    }
    // The table's Half Matty: the pass under comes after its roll began, and it stays on its back between the roll and the flip out
    halfMattyOK(tv, part) {
      const roll = tv[0],
        flip = tv[tv.length - 1];
      if (!roll) return true;
      if (part[0].t < roll.t0 - 0.15) return false;
      return !this.fbIn(roll.t1, flip.t0).some(x => this.camUpY(x) > UP_UPRIGHT);
    }
    // where the object of a logged pass stands: its line on the ground (a crown: its centre), for pendulumStep; null when it is not known
    passLine(c) {
      const o = c && this.world.objs.find(o => o.id === c.obj);
      if (!o) return null;
      if (o.round) return [o.round.c, o.round.c];
      if (o.obstacle) return [o.obstacle.a, o.obstacle.b];
      if (!o.gap) return null;
      const g = o.gap;
      return [add(g.c, mul(g.u, -g.hu)), add(g.c, mul(g.u, g.hu))];
    }
    halfMattyComing(p) {
      const H = this.hm;
      return !!(H && HM_OVER.has(p.name) && (p.tDone >= H.a.t + 0.2 || (p.toks || []).some(k => k.t1 > H.a.t - 0.1)));
    }
    trippyViewTick(d, t) {
      if (t - (this.tvT ?? -9) < 0.05 && t >= (this.tvT ?? -9)) return;
      this.tvT = t;
      // a spin read from the picture while the orbit code was judging the same stretch: said once that one is done, unless it was called
      if (this.tvDefer && (!this.live || t - this.tvDefer.t > 20 || t < this.tvDefer.t)) {
        const D = this.tvDefer;
        this.tvDefer = null;
        if (!this.live && t >= D.t) this.trippyViewSay(D.T);
      }
      const x = this.fb[this.fb.length - 1];
      if (!x || !this.attLog || !this.attLog.length) return;
      const h = this.attAt(t),
        P = this.tvPrev;
      this.tvPrev = { t, vr: h[6], rot: h[2] };
      if (!P || t <= P.t || t - P.t > 0.2) return;
      const dt = t - P.t,
        dvr = h[6] - P.vr,
        drot = h[2] - P.rot;
      const ok =
        d.armed &&
        !d.crashed &&
        this.camFwd(x).y >= TV_UP &&
        Math.abs(dvr) >= TV_SHARE * Math.max(drot, 1e-6) &&
        Math.abs(dvr) / dt >= TV_RATE;
      let T = this.tv;
      if (ok) {
        const s = Math.sign(dvr);
        if (T && !T.said && T.s !== s) {
          this.trippyViewEnd(t);
          T = null;
        }
        if (!T || T.said) T = this.tv = { s, t0: P.t, t1: t, last: t, vr: 0, opp: 0, same: 0, any: 0, dur: 0, vs: 0, n: 0 };
        T.vr += dvr;
        T.t1 = t;
        T.last = t;
        const rc = x.rc;
        T.dur += dt;
        if (rc && Math.max(Math.abs(rc.roll), Math.abs(rc.yaw), Math.abs(rc.pitch)) > STICK_ON) T.any += dt;
        if (rc && Math.abs(rc.roll) > STICK_ON && Math.abs(rc.yaw) > STICK_ON) {
          if (rc.roll * rc.yaw < 0) T.opp += dt;
          else T.same += dt;
        }
        T.vs += Math.hypot(x.v.x, x.v.z);
        T.n++;
      } else if (T && !T.said && (t - T.last > TV_GAP || !d.armed || d.crashed)) this.trippyViewEnd(t);
    }
    trippyViewEnd(t) {
      const T = this.tv;
      if (!T || T.said) return;
      T.said = true;
      const turned = Math.abs(T.vr);
      if (turned < TV_LAP) return;
      // sticks recorded: roll and yaw pushed opposite ways for TV_STICK of the spin (together is an orbit's, roll alone a roll looking up: a
      // Power Roll's top, yaw alone a yaw spin with the nose up). A trace with no sticks is judged by the picture alone
      if (T.any > 0.2 && T.opp < TV_STICK * T.dur) return;
      const a = T.t0,
        b = T.t1,
        over = (x0, x1) => x1 > a + 0.1 && x0 < b - 0.1,
        LAP = ['Trippy Spin', 'Double Rolling Trippy Spin', 'Orbits'];
      if ((this.callLog || []).some(c => LAP.includes(c.name) && over(c.t0, c.t1))) return;
      // the orbit code is judging this spin round a pole (live), or called one just before or over it: the same trippy, read once
      if (this.live && this.live.t1 > a - TV_NEAR) {
        this.tvDefer = { T, t };
        return;
      }
      this.trippyViewSay(T);
    }
    // how unevenly the picture turned between two moments: the spread of its speed over its mean
    viewPace(a, b) {
      const H = (this.attLog || []).filter(h => h[0] >= a && h[0] <= b),
        v = [];
      for (let i = 0, j = 1; j < H.length; j++)
        if (H[j][0] - H[i][0] >= 0.05) {
          v.push(Math.abs(H[j][6] - H[i][6]) / (H[j][0] - H[i][0]));
          i = j;
        }
      const m = v.reduce((s, x) => s + x, 0) / (v.length || 1);
      return m ? Math.sqrt(v.reduce((s, x) => s + (x - m) ** 2, 0) / v.length) / m : 0;
    }
    trippyViewSay(T) {
      const a = T.t0,
        b = T.t1,
        turned = Math.abs(T.vr);
      if ((this.lapSpans || []).some(c => c.t1 > a - TV_NEAR && c.t0 < b + TV_NEAR)) return;
      const laps = Math.floor((turned + 40) / 180) / 2;
      // graded as a trippy round a pole is (finishLive), by what the picture shows: an even pace, and the view held all the way round
      const hold = Math.min(1, T.dur / Math.max(0.05, b - a)),
        uneven = this.viewPace(a, b),
        clean = Math.round(Math.max(40, 100 - Math.max(0, uneven - 0.2) * 40 - (1 - hold) * 60));
      for (const k of this.toks) if (k.t1 > a - 0.1 && k.t0 <= b) k.usedUntil = Math.max(k.usedUntil, k.t1);
      for (const c of this.cur) if (c && c.t0 >= a - 0.1) c.usedUntil = this.time;
      this.pend = (this.pend || []).filter(p => !(p.tDone > a + 0.1 && p.t0 < b && TV_OVER.has(p.name)));
      const d = this.lastD;
      let pole = null,
        pd = 9;
      if (d)
        for (const P of this.poles || []) {
          const at = P.point(d.pos.y),
            dd = Math.hypot(d.pos.x - at.x, d.pos.z - at.z);
          if (dd < pd && d.pos.y > P.y0 - 0.3 && d.pos.y < P.y1 + 3) {
            pd = dd;
            pole = P;
          }
        }
      const L = this.tvLastTrip;
      if (L && L.s !== T.s && a - L.t < 1.6 && laps >= SWITCH_LAPS)
        this.emit({
          name: 'Trippy Switch',
          exec: 'CLEAN',
          clean: 90,
          obstacle: pole ? pole.name : 'open air',
          toks: [],
          notes: ['read from the picture']
        });
      this.emit({
        name: 'Trippy Spin',
        exec: clean < 70 ? 'SLOPPY' : 'CLEAN',
        clean,
        notes: [
          'read from the picture: looking up, the picture turning round its centre',
          ...(uneven > 0.4 ? ['uneven pace'] : []),
          ...(hold < 0.8 ? ['lost the view at times'] : [])
        ],
        obstacle: pole ? pole.name : 'open air',
        ...(pole ? {} : { openAir: true }),
        basePts: Math.round((trickPoints('Trippy Spin') * laps) / 2),
        laps,
        dur: +(b - a).toFixed(2),
        toks: [],
        live: true,
        draft: true
      });
      this.tvLastTrip = { s: T.s, t: b };
      (this.tvCalls || (this.tvCalls = [])).push({ t0: a, t1: b });
      if (this.tvCalls.length > 8) this.tvCalls.shift();
    }
    trippyViewComing(p) {
      const T = this.tv;
      return !!(T && !T.said && TV_OVER.has(p.name) && p.tDone >= T.t0 - 0.1);
    }
    cubeViewComing(p) {
      const C = this.cv;
      return !!(C && !C.said && CV_OVER.has(p.name) && p.tDone >= C.a.t + 0.2);
    }
    // Rollback and Juicy Rollback (owner, 2026-11-23: "make sure our understanding of rollback is based on these attempts": RodFPV's 9
    // labels on Clappy's footbridge, re-flown). Under an object flying on; straight after (or as) it passes, over onto its back by PITCH
    // (back, a Snapback's way = Rollback: 136-189 deg measured; forward, a Juicy Flick's = Juicy Rollback: 173-200), a roll back upright
    // (114-417 deg as the gyro split it with yaw), and back UNDER the same object the other way, upright and travelling backward,
    // 1.6-2.4 s after the first pass. Judged when the pass back under comes: nothing else is read from that stretch.
    // **Tightened 2026-12-23** (bob, after 14 blind clips; `rollbackMove`): it went in FORWARD only (`fwdDot`, turned round when the quad is
    // already on its back at the pass), and it comes upright more by roll and yaw than by pitch, either way. **Tail first counts too since
    // 2026-12-26** (bob: "Yes, either way"); a Rollback whose spin is one long roll is `rollbackSpin`'s. (A flip on
    // through, a Dolphin Dive 360 or a tap on a shelf is not one)
    rollbackTick(d, t, firstNew) {
      const L = this.crossLog;
      for (let i = firstNew; i < L.length; i++) {
        const u2 = L[i];
        if (u2.kind !== 'U' || !(u2.upY > UP_UPRIGHT) || !(u2.fwdDot < -0.4) || t - (this.rbT ?? -9) < 1.0) continue;
        if (this.siteHold && this.siteHold.u2 === u2) continue; // read as another trick at this very pass
        let u1 = null;
        for (let j = i - 1; j >= 0 && u2.t - L[j].t <= ROLLBACK_BACK; j--) {
          const c = L[j];
          if (c.obj !== u2.obj) continue;
          if (c.kind === 'O') break;
          if (c.kind === 'U' && c.dir !== u2.dir && u2.t - c.t >= 0.6) {
            u1 = c;
            break;
          }
        }
        if (!u1) continue;
        const e = this.rollbackMove(u1, u2);
        if (!e) continue;
        this.rbT = t;
        for (const q of this.toks) if (q.t1 > e.start && q.t0 <= t) q.usedUntil = Math.max(q.usedUntil, q.t1);
        for (const c of this.cur) if (c && c.t1 > e.start) c.usedUntil = t;
        this.pend = (this.pend || []).filter(q => !(q.tDone > e.start));
        this.emit({
          name: e.name,
          exec: 'CLEAN',
          clean: 88,
          obstacle: u2.name,
          toks: [],
          dur: +(u2.t - u1.t).toFixed(2),
          draft: true
        });
      }
    }
    // Matty Flips flown back to back round one object without stopping (bob, 2026-12-24; test/mattylaps.js). The forward flip never ends
    // between the laps, so the tokens hold one long rotation that fits no rule. Each lap is judged as it comes back under: over the
    // object once, onto its back, about a turn of forward pitch, under it upright and flying backward. The first lap waits until the same
    // forward turn goes over the object again: a single Matty Flip, or a trick that ends in one, is left to the table rules.
    mattyLapTick(t, firstNew) {
      const L = this.crossLog;
      for (let i = Math.max(0, firstNew); i < L.length; i++) {
        const u = L[i],
          W = this.mattyWait;
        if (W && u.kind === 'O' && u.obj === W.u.obj) {
          this.mattyWait = null;
          // over it again in the same forward turn: a chain
          if (this.cur[1] === W.tok && u.t - W.u.t <= ML_NEXT) this.mattyLapSay(W.a, W.u, t);
        }
        if (u.kind !== 'U' || !(u.upY > SITE_OUT_UP) || u.fwdDot > -ML_BACK) continue;
        const M = this.mattyLap,
          chained = !!(M && M.obj === u.obj && M.dir === u.dir && u.t - M.t <= ML_LAP[1]),
          a = this.mattyLapOf(u, i, chained);
        if (a === null) continue;
        if (chained) this.mattyLapSay(a, u, t);
        else this.mattyWait = { a, u, tok: this.cur[1] };
      }
    }
    // when the lap that ends with this pass under began, or null when it is not one
    mattyLapOf(u, i, chained) {
      const L = this.crossLog;
      let over = null,
        again = -9;
      for (let j = i - 1; j >= 0 && u.t - L[j].t <= ML_LAP[1]; j--) {
        const c = L[j];
        if (c.obj !== u.obj || c.kind === 'G') continue;
        if (c.kind === 'U') break;
        if (!over) over = c;
        else again = c.t; // over it before that too
      }
      if (!over || over.dir === u.dir) return null;
      const f = this.cur[1],
        z = this.attAt(u.t);
      if (!z) return null;
      let a = chained ? this.mattyLap.t : 0;
      if (!chained) {
        if (!f || f.dir > 0) return null;
        a = Math.max(over.t - ML_IN, f.t0);
      }
      if (again > a || u.t - a < ML_LAP[0]) return null;
      const s = this.attAt(a),
        W = this.attLog.filter(r => r[0] >= a && r[0] <= u.t);
      if (!s || !W.length || Math.min(...W.map(r => r[1])) > UP_BACK) return null;
      const pit = s[4] - z[4];
      if (pit < ML_PITCH[0] || pit > ML_PITCH[1] || Math.abs(z[3] - s[3]) > ML_ROLL) return null;
      if (Math.abs(z[6] - s[6]) > ML_VIEW || Math.abs(z[5] - s[5]) > ML_YAW) return null;
      return a;
    }
    mattyLapSay(a, u, t) {
      const made = (this.callLog || []).filter(c => c.name && c.t1 > a + 0.4);
      const exact = (this.pend || []).some(q => ML_YIELD.has(q.name) && q.t0 < u.t && q.tDone > a + 0.4);
      if (exact || made.some(c => c.name !== 'Matty Flip')) return;
      this.mattyLap = { obj: u.obj, dir: u.dir, t: u.t };
      if (made.length) return; // said already
      this.siteHold = null;
      this.pend = (this.pend || []).filter(q => !(q.tDone > a + 0.2)); // pieces of the lap
      this.siteSay({ name: 'Matty Flip', start: a }, u, u.t); // uses up what was turned by the pass under, not the next lap's
      this.siteMute.u = t + 1.5; // the long flip may end well after this lap: nothing begun in it is read again
      const c = this.callLog && this.callLog[this.callLog.length - 1];
      if (c) (c.t0 = a), (c.t1 = u.t); // the first lap is said late: its call covers that lap, not the start of the next
    }
    // Tricks read from the site's own words at the pass back under (bob, 2026-12-23, "a second look at the Tricktionary"; test/sitemoves.js).
    // The table rules want clean, separate rotations; pilots blend them, so these read the attitude log between the passes of ONE object:
    //  - Immelmatt: under, the first half of a Powerloop, a 180 roll, then a Matty's forward pitch, back under flying backward
    //  - Immelloop: the same but no forward pitch: it stays upright, cuts the throttle and drops back under flying backward
    //  - Power Switch Tap: under, half a Powerloop, the bottom taps the object, the pitch goes back the way it came, backward under
    //  - Stall 360 Rewind: under, a 360 roll at the stall with hardly any pitch, straight back under flying backward (the site's clip)
    //  - 540 Half Matty: a roll of one and a half turns about the line of sight onto its back, a Matty's second half, backward under; the
    //    same roll begun AFTER swinging back under the object is a Rollback (`rollbackSpin`)
    //  - Power Flip / Reversed Power Flip: under and over like a Powerloop with one turn more (or one turn the other way) at the top
    siteTick(d, t, firstNew) {
      const L = this.crossLog;
      for (let i = Math.max(0, firstNew); i < L.length; i++) {
        const u2 = L[i];
        if (u2.kind !== 'U' || Math.abs(u2.t - (this.siteLast ?? -9)) < SITE_AGAIN) continue;
        let e = this.rollbackSpin(u2, i);
        if (!e) {
          if (!(u2.upY > SITE_OUT_UP) || Math.abs(u2.fwdDot) < 0.4) continue;
          e = u2.fwdDot < 0 ? this.siteBack(u2, i) : this.siteOn(u2, i);
        }
        if (e && !this.siteTaken(e, u2)) this.siteHold = { e, u2 };
      }
      const H = this.siteHold;
      if (H && Math.abs(t - H.u2.t) > SITE_HOLD) {
        this.siteHold = null;
        this.siteSay(H.e, H.u2, t);
      }
      const k = this.toks[this.toks.length - 1];
      if (k && t - k.t1 >= 0.25 && this.siteTok !== k) {
        const m = this.mavvelMove(k, t);
        if (m !== null) this.siteTok = k;
        if (m && Math.abs(k.t1 - (this.siteLast ?? -9)) >= SITE_AGAIN) this.siteSay(m, { t, name: m.on }, t);
      }
    }
    // a call already made of this stretch stands, and so does a more exact one waiting to be said
    siteTaken(e, u2) {
      const replace = this.immelHold && e.name === 'Immelmatt' && this.immelReturn(e, u2) ? this.immelHold.call : null;
      return (
        // (a Rollback comes straight out of other tricks: one that was mostly over before its spin, only said late, is not this stretch)
        (this.callLog || []).some(c => c !== replace && c.t1 > e.start + 0.4 && c.name && !(e.chain && (c.t0 + c.t1) / 2 < e.start)) ||
        (this.pend || []).some(q => SITE_YIELD.has(q.name) && q.t0 < u2.t && q.tDone > e.start + 0.4)
      );
    }
    siteSay(e, u2, t) {
      if (this.siteTaken(e, u2)) return;
      const upgrade = this.immelHold && e.name === 'Immelmatt' && this.immelReturn(e, u2);
      let originalStart;
      if (upgrade) {
        const h = this.immelHold;
        originalStart = Math.min(e.start, h.ev.watch.t0, ...h.ev.toks.map(k => k.t0));
        this.callLog.splice(this.callLog.indexOf(h.call), 1);
        this.immelHold = null;
      }
      this.siteLast = u2.t;
      if (e.chain) this.rbT = t; // the next rail of the same bridge is not another one
      this.siteMute = { a: e.start, b: u2.t, u: t + 0.5 };
      for (const q of this.toks) if (q.t1 > e.start && q.t0 <= t) q.usedUntil = Math.max(q.usedUntil, q.t1);
      for (const c of this.cur) if (c && c.t1 > e.start) c.usedUntil = t;
      this.pend = (this.pend || []).filter(q => !(q.tDone > e.start));
      // what was left over from before it would otherwise be read with its last pass, as the tail of an older move
      if (e.name === 'Barani') for (const q of this.toks) if (q.t1 <= e.start) q.usedUntil = Math.max(q.usedUntil, q.t1);
      const hit = this.contacts.some(c => c.t > e.start && c.t <= t && c.impact >= BUMP_AFTER);
      this.emit({
        name: e.name,
        exec: hit ? 'BUMP' : 'CLEAN',
        clean: hit ? 55 : 86,
        ...(upgrade ? { t0: originalStart } : {}),
        obstacle: u2.name,
        toks: [],
        dur: +(u2.t - e.start).toFixed(2),
        draft: e.name !== 'Matty Flip' && e.name !== 'Barani'
      });
    }
    // the pass under the same object the move began with: { u1, O: the passes over it in between }
    siteFirst(u2, i, max) {
      const L = this.crossLog,
        O = [];
      for (let j = i - 1; j >= 0 && u2.t - L[j].t <= max; j--) {
        const c = L[j];
        if (c.obj !== u2.obj || c.kind === 'G') continue;
        if (c.kind === 'O') O.unshift(c);
        else return c.upY > SITE_OUT_UP && c.fwdDot > 0.4 ? { u1: c, O, same: c.dir === u2.dir } : null;
      }
      return null;
    }
    // the biggest turn about the camera's line of sight made mostly on roll and yaw, between a and b, that starts and stops within `max` s
    siteTurn(a, b, max) {
      let best = null;
      const T = [...this.toks, ...this.cur.filter(Boolean)].filter(k => k.ax !== 'P' && k.raw >= 60 && k.t0 >= a - 0.1 && k.t0 <= b);
      for (const k of T) {
        const near = T.filter(x => x.t0 < k.t0 + max && x.t0 >= k.t0 - 0.02),
          t1 = Math.min(b, Math.max(...near.map(x => x.t1))),
          p = this.attAt(k.t0 - 0.05),
          q = this.attAt(t1 + 0.1);
        if (!p || !q) continue;
        const net = Math.abs(q[6] - p[6]);
        if (net < (q[7] - p[7]) * TWIST_VIEW || (best && best.net >= net)) continue;
        best = { net, t0: k.t0, t1, p, q };
      }
      return best;
    }
    siteBack(u2, i) {
      const H = this.attLog || [],
        z = this.attAt(u2.t),
        F = this.siteFirst(u2, i, SITE_MAX);
      if (!z || !H.length) return null;
      if (F) {
        const { u1, O } = F,
          a = this.attAt(u1.t - 0.3),
          W = H.filter(r => r[0] >= u1.t - 0.3 && r[0] <= u2.t),
          R = this.siteTurn(u1.t, u2.t, 0.8);
        let hi = W[0];
        for (const r of W) if (r[4] > hi[4]) hi = r;
        const up = hi[4] - a[4],
          down = hi[4] - z[4],
          low = Math.min(...W.map(r => r[1]));
        const say = name => ({ name, start: a[0] });
        // the half roll starts on its back (or past its side) and brings it upright: one that starts upright and ends on its back is a
        // Half Matty's or a Half Mavvy's (GPT's lead, 2026-12-23)
        const half = R && R.net >= SITE_HALF[0] && R.net <= SITE_HALF[1] && R.p[1] < SITE_ROLL_UP;
        if (O.length && this.halfMavvyAt(R, a, z)) return say('Half Mavvy');
        const bv = this.baraniAt(u2, i, z);
        if (bv) return bv;
        if (O.length && half && low < UP_INV && up >= SITE_UP[0] && up <= SITE_UP[1]) {
          const lv = W.filter(r => r[0] >= R.t0 && r[0] <= R.t1 + 0.5);
          if (down >= SITE_DOWN[0] && down <= SITE_DOWN[1]) return say('Immelmatt');
          const after = W.filter(r => r[0] >= R.t1 + 0.15);
          if (down < SITE_LEVEL && lv.length && after.length && Math.min(...after.map(r => r[1])) > 0.2) return say('Immelloop');
        }
        if ((!R || R.net < 110) && up >= SITE_UP[0] && up <= 400 && down >= 150 && down <= 400 && low < UP_INV) {
          const tap = this.taps.find(x => x.face === 'bottom' && x.t > u1.t + 0.2 && x.t < u2.t - 0.2);
          if (tap) return say('Power Switch Tap');
        }
        if (!O.length && !F.same && R && u2.t - u1.t < 4.2 && R.net >= 250 && R.net <= 470 && low < UP_INV) {
          const pit = Math.max(...W.map(r => r[4])) - Math.min(...W.map(r => r[4]));
          if (pit < 110 && R.p[1] > UP_UPRIGHT && R.q[1] > 0.2) return say('Stall 360 Rewind');
        }
      }
      const B = F ? null : this.baraniAt(u2, i, z); // it may start in front of the object, with no pass under first
      if (B) return B;
      // 540 Half Matty: no pass is needed before the roll
      const R = this.siteTurn(u2.t - 3.6, u2.t, 0.6);
      if (
        R &&
        !this.live && // a spin round a pole is not one
        R.net >= SITE_540[0] &&
        R.net <= SITE_540[1] &&
        R.p[1] > 0.2 &&
        R.q[1] < 0.7 &&
        R.q[4] - z[4] >= 20 && // a Matty's second half pitches forward; pulled back it is not one
        u2.t - R.t1 < 2.6
      )
        return { name: '540 Half Matty', start: R.t0 - 0.05 };
      return null;
    }
    // Barani by what the camera sees (bob, 2026-12-24, "the mixed axis baranis"): with the camera tilted up, its half yaw on the
    // quad's back is flown on roll and yaw together, which the table reads as a roll and a yaw and calls something else. In the
    // picture it is one turn about the camera's up axis. Half a loop up over the object, that turn, then a Matty's forward pitch
    // back under it (siteBack: tail first). z: the attitude at the pass back under
    baraniAt(u2, i, z) {
      if (this.live) return null; // a spin round a pole
      const L = this.crossLog;
      let O = null;
      for (let j = i - 1; j >= 0 && !O && u2.t - L[j].t <= TB_UNDER; j--) {
        if (L[j].obj !== u2.obj || L[j].kind === 'G') continue;
        if (L[j].kind !== 'O') return null;
        O = L[j];
      }
      if (!O || O.dir === u2.dir || topUp(O) > UP_INV || tbMavEntry(L, O)) return null;
      // the one stretch on its back
      const W = (this.attLog || []).filter(r => r[0] >= O.t - 1.2 && r[0] <= u2.t),
        on = W.findIndex((r, k) => r[1] < 0 && W.slice(k).find(q => q[1] >= 0)?.[0] > O.t - 0.1);
      if (on < 1) return null;
      let off = on;
      while (off < W.length - 1 && W[off][1] < 0) off++;
      const a = W[on],
        b = W[off],
        p = this.attAt(a[0] - 0.9);
      if (b[1] < 0 || a[0] > O.t + 0.3 || W.slice(off).some(r => r[1] < UP_INV)) return null;
      const nose = t => this.fbIn(t - 0.03, t + 0.03)[0]?.f.y ?? -1;
      if (nose(a[0]) < BV_IN || nose(b[0]) < BV_OUT || a[4] - p[4] < BV_UP) return null;
      const down = b[4] - z[4];
      if (down < BV_DOWN[0] || down > BV_DOWN[1]) return null;
      const roll = b[3] - a[3],
        yaw = b[5] - a[5],
        seen = yaw * Math.cos(this.camTilt * D2R) + roll * Math.sin(this.camTilt * D2R),
        half = (turn, side) => Math.abs(turn) >= BV_TURN[0] && Math.abs(turn) <= BV_TURN[1] && Math.abs(side) <= BV_SIDE * Math.abs(turn);
      return half(seen, b[6] - a[6]) || half(yaw, roll) ? { name: 'Barani', start: p[0] } : null;
    }
    // Half Mavvy (bob, 2026-12-24, ten of twelve blind clips; the site: "a Maverick loop, swiftly perform a 180 roll and finish with a Half
    // Matty to go back under"): up and back over the object the right way up, however far it leaned back on the way; travelling backward a half
    // roll onto its back; a forward pitch back under. R: the half roll (siteTurn), a / z: the attitude at the pass under / back under
    halfMavvyAt(R, a, z) {
      if (!R || R.net < SITE_HALF[0] || R.net > SITE_HALF[1] || R.p[1] < HMV_UP || R.q[1] > UP_INV) return false;
      const down = R.p[4] - z[4];
      return R.p[4] - a[4] <= HMV_LEAN && down >= HMV_DOWN[0] && down <= HMV_DOWN[1] && this.noseSpeed(R.t0) < HMV_V;
    }
    // m/s along the nose, level: negative = flying backward
    noseSpeed(t) {
      const x = this.fbIn(t - 0.03, t + 0.03)[0];
      return x ? (x.v.x * x.f.x + x.v.z * x.f.z) / (Math.hypot(x.f.x, x.f.z) || 1) : 0;
    }
    siteOn(u2, i) {
      const z = this.attAt(u2.t),
        F = this.siteFirst(u2, i, SITE_MAX);
      if (!z || !F || !F.same || !F.O.length) return null;
      const a = this.attAt(F.u1.t - 0.1),
        W = (this.attLog || []).filter(r => r[0] >= a[0] && r[0] <= z[0]),
        net = z[4] - a[4],
        side = Math.abs(z[3] - a[3]) + Math.abs(z[5] - a[5]);
      if (side > 140) return null;
      if (net >= SITE_FLIP[0] && net <= SITE_FLIP[1]) return { name: 'Power Flip', start: a[0] };
      // the other way at the top: the loop's two halves and a front flip: a turn of 360 or more forward inside
      let hi = W[0],
        fall = 0;
      for (const r of W) {
        if (r[4] > hi[4]) hi = r;
        fall = Math.max(fall, hi[4] - r[4]);
      }
      if (fall >= SITE_RFLIP[0] && fall <= SITE_RFLIP[1]) return { name: 'Reversed Power Flip', start: a[0] };
      return null;
    }
    // Mavvelmann (the site's text): under an object, up and round it still upright, travelling backward; above it a quick pitch down onto its
    // back and at once a half roll to level. null = not decided yet (or not this kind of token), false = no
    mavvelMove(k, t) {
      if (k.ax === 'P' || k.raw < 60) return false;
      const R = this.siteTurn(k.t0 - 0.5, k.t1, 0.7),
        fl = this.toks.filter(x => x.ax === 'P' && x.dir < 0 && x.raw >= 100 && x.t0 < k.t0 + 0.1 && k.t0 - x.t1 < 0.5).pop();
      if (!R || !fl || fl.t1 - fl.t0 > MAVVEL_FLICK) return false;
      const U = [...this.crossLog]
        .reverse()
        .find(c => c.kind === 'U' && c.t < fl.t0 + 0.05 && fl.t0 - c.t < 3 && c.fwdDot > 0.4 && c.upY > UP_UPRIGHT);
      if (!U) return false;
      const O = this.crossLog.find(c => c.kind === 'O' && c.obj === U.obj && c.t > U.t),
        s = this.fbIn(fl.t0 - 0.05, fl.t0 + 0.05)[0],
        s0 = this.fbIn(U.t - 0.05, U.t + 0.05)[0],
        // travelling back the way it came by the time of the flick (the nose may be straight up or down then, so not read from the heading)
        back = s && s0 ? (s.v.x * s0.v.x + s.v.z * s0.v.z) / (Math.hypot(s0.v.x, s0.v.z) || 1) : null,
        up = Math.max(this.minUpBetween(U.t, fl.t0 - 0.03), this.minCamUpBetween(U.t, fl.t0 - 0.03)) > UP_INV,
        low = this.minUpBetween(fl.t0, R.t1),
        end = this.attAt(R.t1 + 0.25);
      if (R.net < 120 || R.net > 260 || fl.raw > 300 || !up || low > UP_INV || end[1] < 0.3) return false;
      if (back == null || back > -0.3) return false;
      if (!O) return t - R.t1 < 1.0 ? null : false;
      return { name: 'Mavvelmann', start: fl.t0 - 0.05, on: U.name };
    }
    // a reading of the first part waits for the pass back under
    siteWait(p, t) {
      if (!SITE_WAIT.has(p.name)) return false;
      const L = this.crossLog,
        d = this.lastD;
      if (!d) return false;
      let u = null,
        o = null;
      for (let j = L.length - 1; j >= 0 && t - L[j].t < SITE_MAX; j--) {
        const c = L[j];
        if (c.kind === 'O') o = o || c;
        if (c.kind !== 'U' || c.t > p.tDone + 0.1) continue;
        if (c.t < p.t0 - 1.6) break;
        if (c.fwdDot > 0.4) u = c;
        break;
      }
      if (!u) return false;
      if (p.name === 'Powerloop' || p.name === 'Double Flip')
        return (p.name !== 'Powerloop' || !!p.lap) && !!o && o.obj === u.obj && o.t > u.t && t - p.tDone < 2.2;
      if (p.name === 'Flip' && !this.taps.some(x => x.face === 'bottom' && x.t > u.t && x.t >= p.t0)) return false;
      if (p.name === 'Immelmann') {
        // a Matty's forward pitch started right after the roll, or the quad is dropping back toward the object, tail first
        if (t - p.tDone > 2.4) return false;
        const P = [...this.toks, this.cur[1]].some(
          k => k && k.ax === 'P' && k.dir < 0 && k.raw >= 45 && k.t0 >= p.t0 && k.t0 < p.tDone + 0.6
        );
        if (P) return true;
      }
      if (t - p.tDone > 2.6) return false;
      const at = this.fbIn(u.t - 0.03, u.t + 0.03)[0];
      if (!at) return false;
      if (t - p.tDone < 0.5) return true;
      const rx = d.pos.x - at.p.x,
        rz = d.pos.z - at.p.z,
        r = Math.hypot(rx, rz) || 1,
        f = d.fwd();
      return (d.vel.x * rx + d.vel.z * rz) / r < -0.4 && d.vel.x * f.x + d.vel.z * f.z < 0;
    }
    // the move between the pass under and the pass back under, from the attitude log: { name, start } or null
    rollbackMove(u1, u2) {
      // past it nose first (turned round when it is already on its back there), or tail first the right way up (bob, 2026-12-26)
      const tail = u1.upY > UP_UPRIGHT && u1.fwdDot < -ROLLBACK_IN;
      if (!tail && !(u1.fwdDot * Math.sign(u1.upY) > ROLLBACK_IN)) return null;
      const W = (this.attLog || []).filter(r => r[0] >= u1.t - 1.3 && r[0] <= u2.t);
      if (W.length < 2) return null;
      let from = 0;
      if (W[0][1] < 0) {
        // the window opens on its back: that turn's way in was not seen, so start from when it came upright
        from = W.findIndex(r => r[1] >= UP_UPRIGHT);
        if (from < 0 || W[from][0] > u1.t) return null;
      }
      for (let i = from + 1; i < W.length && W[i][0] <= u1.t + 1.0; i++) {
        if (W[i][1] >= 0 || W[i - 1][1] < 0) continue;
        let end = i; // upright again
        while (end + 1 < W.length && W[end][1] < UP_UPRIGHT) end++;
        if (W[end][1] < UP_UPRIGHT) continue;
        let deep = i; // most upside-down
        for (let j = i + 1; j <= end; j++) if (W[j][1] < W[deep][1]) deep = j;
        if (W[end][0] <= u1.t || W[deep][1] > UP_INV) {
          // an earlier turn, or a dip that never got onto its back
          from = end;
          i = end;
          continue;
        }
        const tI = W[i][0],
          a = W.slice(from, i + 1).find(r => r[0] >= tI - 0.7) || W[from],
          b = W.slice(i).find(r => r[0] >= tI + 0.15) || W[W.length - 1],
          dP = b[4] - a[4];
        if (Math.abs(dP) < 90 || Math.abs(b[3] - a[3]) > Math.abs(dP)) return null; // onto its back by roll is a Half Matty's way in, not this
        let roll = 0;
        for (let j = i + 1; j < W.length; j++) roll += Math.abs(W[j][3] - W[j - 1][3]);
        if (roll < ROLLBACK_ROLL) return null; // Rod's: 114-417 deg; a Matty that passes under twice comes round on pitch
        if (tail && this.siteTaken({ start: a[0], chain: true }, u2)) return null; // the same turn already counted as something else
        let turn = 0;
        for (let j = deep + 1; j <= end; j++) turn += Math.hypot(W[j][3] - W[j - 1][3], W[j][5] - W[j - 1][5]);
        if (Math.abs(W[end][4] - W[deep][4]) > turn) return null;
        return { name: dP > 0 ? 'Rollback' : 'Juicy Rollback', start: a[0] };
      }
      return null;
    }
    // The Rollback whose spin is a roll (bob, 2026-12-26: "a rollback is done flying past an object, doing the spin and then coming back … a
    // 540 half matty in initiated before"; the same day: past it nose or tail first, either way). Swinging back under an object tail first
    // and upright, then one and a half turns about the line of sight onto its back, then a forward pitch back under the same object, tail
    // first again, with no pass over it. The same roll begun before the object is a 540 Half Matty (siteBack). Only what was flown since the
    // first pass is read, so the trick it came out of (often a Half Matty, or another Rollback) cannot blur it.
    rollbackSpin(u2, i) {
      if (this.live && this.live.laps >= 1) return null; // laps round a pole (half a lap is only a bridge mast going by)
      if (!(u2.upY > ROLLBACK_SPIN_UP) || !(u2.fwdDot < -ROLLBACK_SPIN_V)) return null;
      const L = this.crossLog;
      let u1 = null;
      for (let j = i - 1; j >= 0 && !u1 && u2.t - L[j].t <= ROLLBACK_SPIN_BACK; j--) {
        const c = L[j];
        if (c.obj !== u2.obj || c.kind === 'G') continue;
        if (c.kind !== 'U' || c.dir === u2.dir) return null;
        u1 = c;
      }
      if (!u1 || !(u1.upY > ROLLBACK_SPIN_UP) || !(u1.fwdDot < -0.4)) return null;
      const R = this.siteTurn(u1.t, u2.t, 0.6),
        z = this.attAt(u2.t);
      if (!R || !z || R.t0 < u1.t || R.net < ROLLBACK_SPIN[0] || R.net > ROLLBACK_SPIN[1]) return null;
      if (!(R.p[1] > UP_UPRIGHT) || R.q[1] > UP_UPRIGHT || R.q[4] - z[4] < 20) return null;
      // a spin begun when it is already flying back at the object comes before that object: a 540 Half Matty
      const v1 = this.fbIn(u1.t - 0.03, u1.t + 0.03)[0],
        v2 = this.fbIn(R.t0 - 0.03, R.t0 + 0.03)[0];
      if (v1 && v2 && (v1.v.x * v2.v.x + v1.v.z * v2.v.z) / (Math.hypot(v1.v.x, v1.v.z) || 1) < -ROLLBACK_SPIN_LATE) return null;
      return { name: 'Rollback', start: R.t0 - 0.05, chain: true };
    }
    // a call made from the way in (Snapback, Juicy Flick, a Roll or Yaw Spin read from the same turn) waits for the pass back under
    rollbackWait(p, t) {
      if (!ROLLBACK_HOLD.has(p.name)) return false;
      const L = this.crossLog,
        d = this.lastD;
      if (!d) return false;
      for (let j = L.length - 1; j >= 0 && t - L[j].t < ROLLBACK_BACK; j--) {
        const c = L[j];
        if (c.kind !== 'U' || c.t < p.t0 - 1.3 || c.t > p.tDone + 0.3 || this.minUpBetween(c.t - 1.3, t) >= -0.3) continue;
        // only while it is coming back: Rod's rewinds are already travelling back toward the object when the turn ends (the pass back
        // under came 0.4 s or less after it); a Snapback that flies on or stops is called without more delay
        const at = this.fbIn(c.t - 0.03, c.t + 0.03)[0];
        if (at && t - p.tDone >= ROLLBACK_SEE) {
          const rx = d.pos.x - at.p.x,
            rz = d.pos.z - at.p.z,
            r = Math.hypot(rx, rz) || 1,
            away = (d.vel.x * rx + d.vel.z * rz) / r;
          if (away > -0.5) return false;
        }
        return true;
      }
      return false;
    }
    // Inverted Uh-uh as it happens: from going upside-down to coming upright again within 4 s, the head shake in between (`uhuh`).
    // The half flip / roll in and out and the little yaws are its own: nothing else is read from them
    uhTick(d, t) {
      const uy = d.up().y,
        U = this.uh || (this.uh = { inv: false, t0: 0 });
      if (!d.armed || d.crashed) {
        U.inv = false;
        return;
      }
      if (!U.inv) {
        if (uy < UP_BACK) {
          U.inv = true;
          U.t0 = t;
        }
        return;
      }
      if (uy > UP_UPRIGHT) {
        U.inv = false;
        const T = t - U.t0,
          own = () => {
            for (const k of this.toks) if (k.t1 > U.t0 - 0.7 && k.t0 <= t) k.usedUntil = Math.max(k.usedUntil, k.t1);
            for (const c of this.cur) if (c) c.usedUntil = t;
            this.pend = (this.pend || []).filter(p => !(p.tDone > U.t0 - 0.7));
          };
        if (T >= 0.5 && T <= 4 && !this.live && this.uhuh(U.t0, t)) {
          own();
          this.emit({ name: 'Inverted Uh-uh', exec: 'CLEAN', clean: 88, toks: [], dur: +T.toFixed(2), draft: true });
        } else if (T >= IYT_MIN && T <= IYT_MAX && !Object.values(this.orb).some(o => o && this.orbSpan(o) > 250)) {
          /* a pass looks like the start of an orbit to the orbit tracker: only a real lap rules it out */ const tk = this.iyTrack(U.t0, t); // Inverted Yaw Tracking: the pass, judged as it comes upright
          if (tk) {
            own();
            const cl = Math.round(clamp(100 - tk.off * 1.6 - (1 - tk.frac) * 40, 40, 98));
            this.emit({
              name: 'Inverted Yaw Tracking',
              exec: cl >= 72 ? 'CLEAN' : 'SLOPPY',
              clean: cl,
              toks: [],
              dur: +T.toFixed(2),
              obstacle: tk.name,
              draft: true,
              notes: [
                `tracked ${tk.name} through ${Math.round(Math.abs(tk.sweep))}°`,
                tk.off < 15 ? 'locked on' : 'the object drifted off centre'
              ]
            });
          }
        }
      } else if (t - U.t0 > IYT_MAX) U.inv = false;
    }
    // Inverted Yaw Tracking's witness (owner, 2026-11-27, after headmazta's tutorial: "it's focused on tracking an object as you pass by
    // it while inverted"): upside-down from a to b, the quad travels past ONE solid thing, the thing's bearing sweeps by, and the yaw
    // follows it so it stays in the middle of the picture left to right. Any amount of yaw that matches the pass (a slow track makes no
    // rotation token at all, so this reads the attitude, not tokens); the right yaw direction for the side it is on is implied (yawing
    // the other way loses it). A spin on the spot beside a pole has no sweep; an orbit is not a pass (the path must be fairly straight).
    trackTargets(pos, R) {
      if (!this.trkObjs) {
        const poleObj = new Set(this.poles.map(P => P.objId));
        this.trkObjs = [];
        for (const o of this.world.objs) {
          if (o.kind === 'edge' || o.removed || poleObj.has(o.id) || !o.prims || !o.prims.length) continue;
          let x0 = 1e9,
            x1 = -1e9,
            y0 = 1e9,
            y1 = -1e9,
            z0 = 1e9,
            z1 = -1e9;
          for (const q of o.prims) {
            if (!q.aabb) continue;
            x0 = Math.min(x0, q.aabb.min.x);
            x1 = Math.max(x1, q.aabb.max.x);
            y0 = Math.min(y0, q.aabb.min.y);
            y1 = Math.max(y1, q.aabb.max.y);
            z0 = Math.min(z0, q.aabb.min.z);
            z1 = Math.max(z1, q.aabb.max.z);
          }
          if (x1 < x0 || y1 < 0.4 || Math.max(x1 - x0, z1 - z0) > IYT_BIG) continue;
          const cx = (x0 + x1) / 2,
            cz = (z0 + z1) / 2;
          this.trkObjs.push({ name: o.name, x: cx, z: cz, point: y => v3(cx, clamp(y, y0, y1), cz) });
        }
      }
      return [...this.poles, ...this.trkObjs].filter(P => Math.hypot(P.x - pos.x, P.z - pos.z) < R);
    }
    iyTrack(a, b) {
      const A = this.fbIn(a, b),
        W = A.filter(x => x.up.y < UP_INV);
      if (W.length < 20) return null;
      if (A.filter(x => x.up.y < IYT_BACK).length < A.length * IYT_FLAT) return null; // IYT_BACK is deeper than UP_BACK on purpose: a barrel roll round a pole passes -0.7 but does not hold -0.8 // held on its back, not rolling through it (a barrel roll round a pole)
      if (this.crossLog.some(c => (c.kind === 'O' || c.kind === 'U') && c.t >= a - 0.3 && c.t <= b + 0.1)) return null; // over or under something on its back is a loop's top (a Barani yaws there too), not a pass beside a thing
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R),
        wrap = v => Math.atan2(Math.sin(v), Math.cos(v)),
        mid = W[W.length >> 1];
      let path = 0;
      for (let i = 1; i < W.length; i++) path += Math.hypot(W[i].p.x - W[i - 1].p.x, W[i].p.z - W[i - 1].p.z);
      const chord = Math.hypot(W[W.length - 1].p.x - W[0].p.x, W[W.length - 1].p.z - W[0].p.z);
      if (path < IYT_TRAVEL || chord < path * 0.7) return null;
      const cam = W.map(x => {
        const vx = x.f.x * c + x.up.x * s,
          vz = x.f.z * c + x.up.z * s;
        return Math.hypot(vx, vz) > 0.3 ? Math.atan2(vx, vz) : null;
      });
      let yaw = 0,
        prev = null;
      for (const h of cam) {
        if (h == null) continue;
        if (prev != null) yaw += wrap(h - prev);
        prev = h;
      }
      let best = null;
      for (const P of this.trackTargets(mid.p, IYT_NEAR + 4)) {
        let sweep = 0,
          pb = null,
          k = 0,
          n = 0,
          off = 0,
          dmin = 1e9;
        for (let i = 0; i < W.length; i++) {
          const x = W[i],
            dx = P.x - x.p.x,
            dz = P.z - x.p.z,
            dd = Math.hypot(dx, dz);
          dmin = Math.min(dmin, dd);
          const be = Math.atan2(dx, dz);
          if (pb != null) sweep += wrap(be - pb);
          pb = be;
          n++;
          if (cam[i] != null) {
            const e = Math.abs(wrap(cam[i] - be)) * R2D;
            if (e < IYT_VIEW) {
              k++;
              off += e;
            }
          }
        }
        if (dmin > IYT_NEAR || dmin < 0.25 || Math.abs(sweep) * R2D < IYT_SWEEP || Math.abs(sweep) * R2D > 220) continue;
        if (yaw * sweep <= 0 || Math.abs(yaw) < Math.abs(sweep) * 0.5) continue;
        const frac = k / n;
        if (frac < IYT_FRAC) continue;
        if (!best || frac > best.frac) best = { name: P.name, frac, off: off / Math.max(1, k), sweep: sweep * R2D, yaw: yaw * R2D };
      }
      return best;
    }
    // Corner Climb (owner, 2026-11-23: the masterclass's building-corner trippy "is its own trick"): in the trippy's look (the corner held
    // up in the picture; rolled over, or flown flatter with roll and yaw opposed), swinging round an upright corner of a wall or
    // building one way and back the other, never a full lap, and climbing. Each swing must reach both faces of the corner (a pass
    // back and forth in front of one face is not round the corner). Called once, at the third swing with a metre climbed.
    cornerTick(d, dt, t) {
      if (!this.corners || !this.corners.length) return;
      if (!d.armed || d.crashed) {
        this.cc = null;
        return;
      }
      if (t - this.cnT > 0.3) {
        this.cnT = t;
        this.cnNear = this.corners.filter(
          c => Math.hypot(c.x - d.pos.x, c.z - d.pos.z) < 8 && d.pos.y > c.y0 - 0.5 && d.pos.y < c.y1 + 1.5
        );
      }
      let cc = this.cc;
      if (!cc && !this.cnNear.length) return;
      let c = cc ? cc.c : null;
      if (!c) {
        let bd = 1e9;
        for (const k of this.cnNear) {
          const dd = Math.hypot(k.x - d.pos.x, k.z - d.pos.z);
          if (dd < bd) {
            bd = dd;
            c = k;
          }
        }
      }
      const rx = d.pos.x - c.x,
        rz = d.pos.z - c.z,
        dist = Math.hypot(rx, rz);
      if (dist > 7 || d.pos.y > c.y1 + 1.5) {
        this.cc = null;
        return;
      }
      const up = d.up(),
        f = d.fwd(),
        rc = this.lastRc,
        o = rc && Math.abs(rc.roll) > STICK_ON && Math.abs(rc.yaw) > STICK_ON ? (rc.roll * rc.yaw < 0 ? 1 : -1) : 0;
      this.cnSo += (o - this.cnSo) * Math.min(1, dt / 0.35);
      const ys = [1, 2, 3, 4.5].map(dy => Math.min(c.y1, d.pos.y + dy));
      ys.push(c.y1);
      const topVis =
        dist > 0.3 &&
        ys.some(y => {
          const v = this.viewOf(d.pos, up, f, v3(c.x, y, c.z));
          return v.top && v.ang < 75;
        });
      const pose = topVis && (up.y < 0.35 || (this.cnSo > 0.5 && up.y < TRIPPY_FLAT)),
        ang = Math.atan2(rz, rx),
        side = rx * c.n1.x + rz * c.n1.z - (rx * c.n2.x + rz * c.n2.z);
      if (!cc) {
        if (pose) this.cc = { c, ang, acc: 0, dir: 0, rev: 0, n: 0, y0: d.pos.y, t0: t, lastPose: t, lo: side, hi: side, done: false };
        return;
      }
      let da = ang - cc.ang;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      cc.ang = ang;
      if (pose) cc.lastPose = t;
      else {
        if (t - cc.lastPose > 0.9) this.cc = null;
        return;
      }
      const sg = Math.sign(da),
        deg = Math.abs(da) * R2D;
      if (!sg) return;
      if (!cc.dir) cc.dir = sg;
      const good = () => cc.acc >= CORNER_MIN && cc.acc < 300 && cc.lo < -CORNER_SIDE && cc.hi > CORNER_SIDE;
      if (sg === cc.dir) {
        cc.acc += deg;
        cc.rev = 0;
        cc.lo = Math.min(cc.lo, side);
        cc.hi = Math.max(cc.hi, side);
        if (cc.acc >= 300) {
          cc.n = 0;
          cc.y0 = d.pos.y;
          cc.t0 = t;
        }
      } // a whole lap is a Trippy Spin's business
      else {
        cc.rev += deg;
        if (cc.rev > 20) {
          if (good()) cc.n++;
          else {
            cc.n = 0;
            cc.y0 = d.pos.y;
            cc.t0 = t;
            cc.done = false;
          }
          cc.dir = sg;
          cc.acc = cc.rev;
          cc.rev = 0;
          cc.lo = cc.hi = side;
        }
      }
      if (!cc.done && !this.live && cc.n + (good() ? 1 : 0) >= CORNER_SWINGS && d.pos.y - cc.y0 >= CORNER_UP) {
        cc.done = true;
        for (const k of this.toks) if (k.t1 > cc.t0 && k.t0 <= t) k.usedUntil = Math.max(k.usedUntil, k.t1);
        this.emit({
          name: 'Corner Climb',
          exec: 'CLEAN',
          clean: 90,
          continuous: true,
          obstacle: c.name,
          meters: +(d.pos.y - cc.y0).toFixed(1),
          dur: +(t - cc.t0).toFixed(2),
          toks: [],
          draft: true
        });
      }
    }
    // Wall Stick (owner, 2026-11-19): held against a wall or the side of anything (a sideways contact, not the ground or a top),
    // nearly still, for WALL_STICK_MIN or more, then a clean fly-away (postStep: a second off every surface, armed, moving).
    // Needs the game's wall grip (tune.wallGrip) to be possible at ordinary throttle.
    stickTick(d, t) {
      const n = d.contactNormal,
        side = d.contactThisStep && n && Math.abs(n.y) < 0.7 && !d.contactGround,
        slow = len(d.vel) < 0.35;
      let st = this.stick;
      if (side && slow && d.armed && !d.crashed) {
        if (!st) st = this.stick = { t0: t, lastC: t, obstacle: null };
        st.lastC = t;
        const o = this.world.objs[d.contactOwner];
        if (o && o.name) st.obstacle = o.name;
      } else if (st && (t - st.lastC > 0.15 || d.crashed || !d.armed)) {
        const held = st.lastC - st.t0;
        this.stick = null;
        if (held >= WALL_STICK_MIN && !d.crashed && d.armed && !this.pendingFly)
          this.pendingFly = { name: 'Wall Stick', t, y0: d.pos.y, obstacle: st.obstacle, seconds: held };
      }
    }
    // ---- disarm tricks (owner, 2026-11-21; not in the TPW book): disarm in the air, let the quad's own momentum carry the rotation,
    // re-arm before it touches anything, fly on. Disarm Flip / Disarm Roll: DEAD_TURN of pitch / roll with the motors off. Disarm
    // Spin: the same on yaw, a flat spin, upright; Dead Pirate Spin: upside-down. Disarm Loop: a loop whose top is flown dead
    // (DEAD_LOOP_OFF of pitch with the motors off inside one continuous turn of DEAD_TURN, upside-down over the top of a climb).
    // The ordinary reading of the same rotation (Flip, Roll, Yaw Spin, Powerloop…) is not called beside it (deadMute, in commit).
    deadTick(d, t) {
      const Y = this.yHist || (this.yHist = []);
      if (!Y.length || t - Y[Y.length - 1][0] >= 0.05 || t < Y[Y.length - 1][0]) {
        if (Y.length && t < Y[Y.length - 1][0]) Y.length = 0;
        Y.push([t, d.pos.y, Math.hypot(d.vel.x, d.vel.z)]);
        if (Y.length > 120) Y.shift();
      }
      const D = this.dead;
      if (D) {
        if (d.crashed || d.contactThisStep) {
          this.dead = null;
          this.deadMute = { a: D.t - 0.05, b: t + 2.5 };
        } /* it landed or hit something with the motors off: nothing from that rotation */ else {
          const u = d.up().y;
          D.up += u;
          D.n++;
        }
      }
      const M = this.deadMute;
      if (M && t > M.b) this.deadMute = null;
      const P = this.deadPend;
      if (!P) return;
      if (d.crashed || !d.armed || d.contactThisStep) {
        this.deadPend = null;
        return;
      } // it has to be caught and flown away
      if (t - P.t < DEAD_AWAY) return;
      this.deadPend = null;
      let name = P.name,
        deg = P.deg;
      if (!name) {
        // the loop: one continuous pitch turn from before the disarm to now, upside-down on the way, after a climb, upright again
        const H = this.attLog || [],
          from = P.t0 - 2.5;
        let best = 0,
          minUp = 1,
          a0 = null;
        for (let i = H.length - 1; i >= 0 && H[i][0] >= from; i--) {
          const v = P.sgn * (this.axRot[1] - H[i][4]);
          if (v > best) {
            best = v;
            a0 = H[i][0];
          }
        }
        if (a0 != null) for (let i = H.length - 1; i >= 0 && H[i][0] >= a0; i--) minUp = Math.min(minUp, H[i][1]);
        const ys = Y.filter(y => a0 != null && y[0] >= a0 - 0.3),
          climb = ys.length ? Math.max(...ys.map(y => y[1])) - ys[0][1] : 0,
          vIn = ys.length ? Math.max(...ys.slice(0, 8).map(y => y[2])) : 0;
        if (best >= DEAD_TURN && minUp < UP_INV && climb >= DEAD_LOOP_UP && vIn >= DEAD_LOOP_V && d.up().y > UP_UPRIGHT) {
          name = 'Disarm Loop';
          deg = best;
        } // flown into, up and over: a flip on the spot is not a loop
      }
      if (!name) return;
      this.emit({
        name,
        exec: Math.abs(deg - 360) <= 40 || deg > 400 ? 'CLEAN' : 'SLOPPY',
        clean: Math.max(50, Math.round(100 - Math.abs(Math.min(deg, 360) - 360) / 2)),
        continuous: true,
        obstacle: 'open air',
        seconds: +P.secs.toFixed(2),
        deg: Math.round(deg),
        deadDeg: Math.round(P.deg),
        draft: true
      });
    }
    onArmChange(d, armed) {
      if (this.immelHold) this.immelFinish();
      const t = this.time,
        speed = len(d.vel);
      if (!armed && !d.crashed && !d.contactThisStep && t - (this.lastTouch ?? -9) > 0.2)
        this.dead = { t, A0: (this.axRot || [0, 0, 0]).slice(), up: 0, n: 0 }; // disarmed in the air
      if (armed) {
        const D = this.dead;
        this.dead = null;
        if (D && !d.crashed && !d.contactThisStep && t - D.t >= 0.12) {
          const A = this.axRot || [0, 0, 0],
            r = [0, 1, 2].map(i => Math.abs(A[i] - D.A0[i])),
            sum = r[0] + r[1] + r[2] || 1,
            k = r.indexOf(Math.max(...r)),
            upM = D.n ? D.up / D.n : 1;
          let name = null;
          if (r[k] >= DEAD_TURN && r[k] >= 0.6 * sum)
            name = k === 1 ? 'Disarm Flip' : k === 0 ? 'Disarm Roll' : upM > 0.5 ? 'Disarm Spin' : upM < -0.5 ? 'Dead Pirate Spin' : null;
          // a loop's dead top: enough pitch with the motors off, after a climb (a flip carried only part of the way round, dead, stays a Flip)
          const Y = (this.yHist || []).filter(y => y[0] >= D.t - 2.5),
            climbed = Y.length ? Math.max(...Y.map(y => y[1])) - Math.min(...Y.map(y => y[1])) : 0,
            vIn = Y.length ? Math.max(...Y.map(y => y[2])) : 0;
          const loop = !name && k === 1 && r[1] >= DEAD_LOOP_OFF && r[1] >= 0.6 * sum && climbed >= DEAD_LOOP_UP && vIn >= DEAD_LOOP_V;
          if (name || loop) {
            this.deadPend = { name, t, t0: D.t, deg: r[k], sgn: Math.sign(A[1] - D.A0[1]) || 1, secs: t - D.t };
            this.deadMute = { a: D.t - (name ? 0.7 : 2.5), b: t + DEAD_AWAY + 1.8 };
          }
        }
      }
      if (!armed && !d.crashed) {
        if (speed > 1.2)
          this.slide = { t, dist: 0, lastC: -9, stopT: null, surface: null }; // disarmed on the move: a slide may follow
        else if (d.pos.y > 4.5 && speed < 1 && d.up().y > 0.8 && (d.contactThisStep || t - (this.lastTouch ?? -9) < 0.3))
          this.perch = { t, y: d.pos.y }; // resting on something (a hover with the motors cut for a moment was called a Perch)
      } else if (armed) {
        // re-armed while still sliding (a moment's grace after it stops), having really slid (whoops stop quickly: 0.75 m)
        const sl = this.slide;
        if (sl && sl.dist >= 0.75 && (sl.stopT == null || t - sl.stopT < 0.6))
          this.pendingFly = { name: 'Slide Disarm', t, y0: d.pos.y, obstacle: sl.surface, meters: sl.dist };
        if (this.perch && d.pos.y > 4.4) this.pendingFly = { name: 'Perch', t, y0: -9 };
        this.slide = null;
        this.perch = null;
      }
    }
    postStep(d) {
      if (this.m3 && this.m3.on) d = this.m3Of(d);
      const pf = this.pendingFly;
      if (!pf) return;
      const away =
        pf.name === 'Perch'
          ? d.pos.y > 0.6
          : pf.name === 'Wall Stick'
            ? this.time - (this.lastTouch ?? -9) > 1.0 && d.armed
            : d.pos.y > pf.y0 + 0.35 || this.time - (this.lastTouch ?? -9) > 0.35; // off the surface and flying (a wall stick: a whole second clear of everything)
      if (d.crashed || this.time - pf.t > (pf.name === 'Wall Stick' ? 5 : 4)) this.pendingFly = null;
      else if (away && len(d.vel) > 1) {
        this.emit({
          name: pf.name,
          exec: 'CLEAN',
          clean: 90,
          continuous: true,
          obstacle: pf.obstacle || undefined,
          meters: pf.meters,
          seconds: pf.seconds,
          draft: pf.name === 'Wall Stick' || undefined
        });
        this.pendingFly = null;
      }
    }
    nearWall(d) {
      let best = null;
      for (const o of this.world.objs) {
        if (!(o.kind === 'wall' || o.kind === 'building' || o.kind === 'fence')) continue;
        for (const pr of o.prims) {
          if (pr.type !== 'box') continue;
          const r = sphereVs(pr, d.pos, 1.4);
          if (!r) continue;
          const dist = 1.4 - r.d;
          if (Math.abs(r.n.y) > 0.3) continue;
          if (!best || dist < best.dist) best = { dist, n: r.n, name: o.name };
        }
      }
      return best;
    }
    nearObstacle(d, r) {
      for (const o of this.world.objs) {
        if (!o.obstacle) continue;
        const { a, b } = o.obstacle;
        const ab = sub(b, a),
          t = clamp(dot(sub(d.pos, a), ab) / dot(ab, ab), 0, 1),
          q = add(a, mul(ab, t));
        if (Math.hypot(d.pos.x - q.x, d.pos.z - q.z) < r) return true;
      }
      return false;
    }
    nearTall(d, h) {
      for (const o of this.world.objs) {
        if (o.kind === 'edge') continue; // the map's invisible edge is no structure (a Stall Rewind / Eject Roll "on the Map Edge")
        for (const pr of o.prims) {
          if (pr.aabb.max.y < h) continue;
          const dx = Math.max(pr.aabb.min.x - d.pos.x, 0, d.pos.x - pr.aabb.max.x),
            dz = Math.max(pr.aabb.min.z - d.pos.z, 0, d.pos.z - pr.aabb.max.z);
          if (Math.hypot(dx, dz) < 2.5) return o.name;
        }
      }
      return null;
    }
    emit(ev) {
      if (this.pdHold && ev.name !== 'near') this.pdFinish();
      if (this.immelHold && ev.name !== 'near') this.immelFinish();
      if (this.bridgePasses && ev.name !== 'near') this.bridgePasses.last = null;
      // Continuous Stall Rewinds bypass commit. Never recover the same reversal again.
      if (ev.name === 'Stall Rewind') this.slPaid = this.time;
      ev.t = this.time;
      if (this.m3 && this.m3.on && ev.name !== 'Crash' && ev.name !== 'near') ev.inv3d = true; // read in the mirrored frame (3D mode, flown from inverted)
      this.out.push(ev);
      if (ev.name !== 'near') {
        const tk = ev.toks && ev.toks.length ? Math.min(...ev.toks.map(k => k.t0)) : this.time - 2;
        (this.callLog || (this.callLog = [])).push({ t0: Math.min(tk, this.time - 0.3), t1: this.time, name: ev.name });
        if (this.callLog.length > 40) this.callLog.shift();
      }
    }
    drainMaybes() {
      const o = this.maybes || [];
      this.maybes = [];
      return o;
    }
    // the library's ear (see LIBRARY): 25 Hz rotation samples, moves split by quiet, and "maybe" calls where the rules said nothing
    libTick(d, t, rates, dt) {
      const L = this.lib || (this.lib = { acc: [0, 0, 0], n: 0, buf: [], burst: null, bursts: [], quiet: 0, queue: [] });
      for (let k = 0; k < 3; k++) L.acc[k] += rates[k] * dt;
      L.n += dt;
      if (L.n >= 1 / LIB_HZ - 1e-9) {
        {
          const r = this.lastRc;
          L.buf.push([t, L.acc[0], L.acc[1], L.acc[2], d.up().y, r ? r.thr : null, r ? r.roll : 0, r ? r.pitch : 0, r ? r.yaw : 0]);
        }
        L.acc = [0, 0, 0];
        L.n = 0;
        if (L.buf.length > LIB_HZ * 14) L.buf.splice(0, L.buf.length - LIB_HZ * 12);
      }
      // The learned vote needs the rotation buffer even without library matching.
      if (!LIBRARY) return;
      const on = Math.hypot(rates[0], rates[1], rates[2]) >= LIB_ON && !d.crashed;
      if (on) {
        L.quiet = 0;
        if (!L.burst) L.burst = { a: t, b: t, rot: 0 };
        L.burst.b = t;
        L.burst.rot += Math.hypot(rates[0], rates[1], rates[2]) * dt;
      } else if (L.burst) {
        L.quiet += dt;
        if (L.quiet >= LIB_QUIET) {
          const B = L.burst;
          L.burst = null;
          L.bursts.push(B);
          if (L.bursts.length > 4) L.bursts.shift();
          // the move just ended: the last 1-3 bursts (joined while the air between them is under a second) are candidates
          const cands = [];
          let a = B.a,
            rot = 0;
          for (let i = L.bursts.length - 1; i >= 0; i--) {
            const x = L.bursts[i];
            if (i < L.bursts.length - 1 && L.bursts[i + 1].a - x.b > 1.0) break;
            a = x.a;
            rot += x.rot;
            if (rot >= 150 && B.b - a <= 7) cands.push({ a, b: B.b, rot });
          }
          if (cands.length) L.queue.push({ due: t + LIB_WAIT, cands });
        }
      }
      if (L.queue.length && t >= L.queue[0].due) this.libJudge(L.queue.shift(), t);
    }
    libSeq(a, b) {
      return (this.lib ? this.lib.buf : []).filter(r => r[0] >= a - 0.02 && r[0] <= b + 0.06);
    }
    libSigOf(a, b) {
      const R = this.libSeq(a, b),
        sig = libSig(
          R.map(r => [r[1], r[2], r[3]]),
          LIB_HZ,
          R.map(r => r[4])
        );
      if (!sig) return null;
      const [i0, i1] = sig.span,
        A = R[i0][0] - 1 / LIB_HZ,
        B = R[i1][0];
      Object.defineProperty(sig, 'at', { value: [A, B] }); // when the move was (the detector's clock), for tools/library.js's motion
      // the passes during the move (an over/under can come just before the rotation starts: a Matty goes over, then flips)
      sig.ps = this.crossLog
        .filter(c => c.t >= A - 0.6 && c.t <= B + 0.3 && (c.kind === 'O' || c.kind === 'U' || c.kind === 'G'))
        .map(c => c.kind)
        .join('')
        .slice(0, 8);
      // the sticks over the move, when they were recorded (not for a GIF or an old trace)
      const M = R.slice(i0, i1 + 1);
      if (
        M.length >= 3 &&
        M.every(r => r[5] != null) &&
        M.some(r => Math.abs(r[6]) > 0.05 || Math.abs(r[7]) > 0.05 || Math.abs(r[8]) > 0.05)
      ) {
        const th = [];
        for (let i = 0; i < 8; i++) th.push(Math.round(clamp(M[Math.round((i / 7) * (M.length - 1))][5], 0, 1) * 100));
        let on = 0,
          all = 0;
        for (const r of M) {
          const a3 = [Math.abs(r[1]), Math.abs(r[2]), Math.abs(r[3])],
            k = a3[0] >= a3[1] && a3[0] >= a3[2] ? 0 : a3[1] >= a3[2] ? 1 : 2;
          all += a3[k];
          if (Math.abs(r[6 + k]) > 0.15) on += a3[k];
        }
        sig.k = { th, cmd: all > 0 ? Math.round((on / all) * 100) : 0 };
      }
      return sig;
    }
    libJudge(q, t) {
      if (!LIBRARY) return;
      const covered = (a, b) =>
        (this.callLog || []).some(c => c.t1 >= a - 0.3 && c.t0 <= b + 0.3) ||
        (this.maybeLog || []).some(c => c.t1 >= a - 0.3 && c.t0 <= b + 0.3);
      let pick = null;
      for (const c of q.cands) {
        if (covered(c.a, c.b)) return; // the rules called something here (or a maybe already went out): nothing to add
        const m = libMatch(this.libSigOf(c.a, c.b)),
          top = m[0];
        if (!top) continue;
        const B = LIBRARY.by[top.name];
        if (!B || !B.trusted || !B.sayable || top.pos > LIB_THR || top.neg <= top.pos + 0.04) continue;
        if (m[1] && m[1].pos < top.pos + LIB_GAP) continue; // another trick fits nearly as well: too close to call
        if (OBSTACLE_NAMES.has(top.name) && !this.crossLog.some(x => x.t > c.a - 2.3 && x.t < c.b + 0.4)) continue; // an obstacle trick needs its object
        if (!pick || top.pos < pick.top.pos) pick = { c, top };
      }
      if (!pick) return;
      const sim = +clamp(1 - pick.top.pos / (LIB_THR * 1.6), 0, 1).toFixed(2);
      (this.maybeLog || (this.maybeLog = [])).push({ t0: pick.c.a, t1: pick.c.b });
      if (this.maybeLog.length > 20) this.maybeLog.shift();
      (this.maybes || (this.maybes = [])).push({
        name: pick.top.name,
        maybe: true,
        t0: +pick.c.a.toFixed(3),
        t1: +pick.c.b.toFixed(3),
        at: +t.toFixed(3),
        sim,
        byDemo: pick.top.demo
      });
    }
    drain() {
      const o = this.out;
      this.out = [];
      return o;
    }
  }

  // ================================================================= LIVE (STREAMING) TRICK RECOGNITION
  // Rotation is tokenised live per body axis; every completed token or obstacle pass triggers a match
  // against all trick patterns on the *tail* of recent events. A match becomes a "pending" trick shown
  // immediately; it locks in after a short hold unless a longer/better trick extends it (Flip → Rubik's,
  // Flip → Powerloop), or the closing obstacle pass is still on its way. Tricks claim *time slices* of
  // rotations, so one continuous rotation can feed several tricks (chained powerloops).
  // Tricktionary demo (Segmented Flips/Rolls GIF, real-time via OSD timer): pauses of ~0.23 s (flip) and ~0.27 s (roll)
  // between the two 180s. The written rule says 0.5 s; the demo is how it's actually flown.
  const MAV_FIRST = new Set(['Half Mavvy', "Mavik's Loop", 'Mavani', 'Donkey Loop']);
  const BM_MAX = 7; // Beginner Matty: over, under, over within this
  const CUBE_IN = 3,
    CUBE_NEAR = 1.6,
    CUBE_OUT = 2.5,
    STALL_BACK = 1.5; // Loop to Matty: the pass in through a side at most this long before the half loop; a side = a gap this many half-widths from the top; the way out within this. Stall rewinds: flying backward away within this
  const SEG_GAP = 0.5; // owner, 2026-12-05: the site's text (a stall of at least half a second), not its demo clip (~0.25 s)
  const SLOW_TH = 30,
    SLOW_MAX = 2.5; // slow-pitch continuation inside loops near an obstacle
  const KNIFE_X = 4,
    NINJA_X = 3,
    SWITCH_LAPS = 1,
    HORIZON_VIEW = 55,
    QUAD_W = 0.09; /* the site's sizes (owner, 2026-11-23): Knife Edge through a gap up to 4 whoops wide, Ninja Star up to 3; a Trippy Switch needs a whole lap the other way; a Barani's yaw starts once the horizon is in view (camera at most this far above it), else it is a Power Swap */ // Knife Edge: gaps no wider than ~2.75 quad widths (owner: "about two" — an Air65 is 0.082 m across, so the playground's 0.22 m Wall Slot is one; a 0.7 m gate is not)
  // Inverted Yaw Tracking: 0.6-6 s upside-down, 1.2 m or more travelled past a thing no further than 8 m (no wider than 12 m), its bearing
  // sweeping 45 deg or more, held within 35 deg of the picture's centre line for 60 % of it
  const IYT_MIN = 0.6,
    IYT_MAX = 6,
    IYT_TRAVEL = 1.2,
    IYT_NEAR = 8,
    IYT_BIG = 12,
    IYT_SWEEP = 45,
    IYT_VIEW = 35,
    IYT_FRAC = 0.6,
    IYT_FLAT = 0.55;
  const EXIT_ROLL = Symbol('exit roll');
  const TOK_TH = 95,
    TOK_END = 0.06,
    TOK_WINDOW = 4,
    HOLD = 0.08,
    HOLD_OBST = 1.3,
    HOLD_MAX = 1.6;
  // a Powerloop whose pass back under comes late (big loops, then flying on forward): how long a Flip reading waits for it
  const PL_WAIT = 3.2,
    PL_LOOP = 300;
  // "air" between the segments of a trick (pilot feedback): whoop tricks are built from basic segments, and real pilots
  // leave some space between them (to set up for an object, or just float). Up to AIR_OPEN s between two rotations still
  // makes one trick; a pending smaller trick waits that long (while the quad holds steady) for the next segment.
  // how upside-down a pass over the top was: the most upside-down moment from UP_WIN before it to UP_WIN after (owner, 2026-12-02:
  // one sample read a Side Loop still rolling over as sideways); passes logged before upMin existed keep their one sample
  const UP_WIN = 0.2;
  // a pass over counts up to this high above an object's over line: 7 m, or 30 % of its height on tall things (owner's Matty
  // Twisters on the 37 m Crane Jib crossed it 10 m above, 2026-12-02); passing far over something is not going over it
  const OVER_ABOVE = 7,
    OVER_ABOVE_K = 0.3;
  // farther below a high thing than its `floor`, a pass under counts only as one side of a loop round it: a pass over within this long
  const LOW_LOOP = 3;
  const IYT_BACK = -0.8; // Inverted Yaw Tracking's 'held on its back' (the shared UP_BACK let barrel rolls round poles in: test/feedback.js)
  const topUp = c => c.upMin ?? c.upY;
  // under something flying forward and then over it (or a neighbour) travelling backward: a maverick's way up (a Mavvy Roll or Mavvelmann),
  // never a True Barani's "flying over an object" (RodFPV's corrections; 2026-12-10). The pass under may be logged on a neighbour
  // (the footbridge's two rails)
  const tbMavEntry = (log, O) =>
    !!(
      O &&
      O.kind === 'O' &&
      (log || []).some(
        c =>
          c.kind === 'U' &&
          c.t < O.t &&
          O.t - c.t < TB_UNDER &&
          (c.fwdDot ?? 0) > MAV_OVER_BACK &&
          log.some(o => o.kind === 'O' && o.t > c.t && o.t <= O.t && (o.fwdDot ?? 0) < -MAV_OVER_BACK)
      )
    );
  const AIR_OPEN = 1.0;
  function rawAt(tok, tt) {
    const tl = tok.tl;
    if (!tl || !tl.length) return tt <= tok.t0 ? 0 : tok.raw;
    if (tt <= tl[0][0]) return 0;
    if (tt >= tok.t1) return tok.raw;
    let i = 0;
    while (i < tl.length - 1 && tl[i + 1][0] < tt) i++;
    const p = tl[i],
      q = tl[i + 1] || [tok.t1, tok.raw];
    return q[0] > p[0] ? p[1] + ((q[1] - p[1]) * (tt - p[0])) / (q[0] - p[0]) : p[1];
  }
  function clipSpans(spans, a, b) {
    return spans.map(s => ({ tok: s.tok, a: Math.max(s.a, a), b: Math.min(s.b, b) })).filter(s => s.b - s.a > 0.005);
  }
  function sliceTok(T, a, b) {
    // part of a normalized token between times a..b
    // a token with no base (a roll folded with its yaw on a tilted camera) is shared out by time: rawAt needs the base's timeline
    const ra = T.base ? T.raw0 + (rawAt(T.base, a) - rawAt(T.base, T.t0)) : 0,
      rb = T.base ? T.raw0 + (rawAt(T.base, b) - rawAt(T.base, T.t0)) : 0;
    const raw = Math.max(0, T.base ? rb - ra : (T.raw * (b - a)) / Math.max(1e-3, T.t1 - T.t0));
    const f = raw / Math.max(1, T.raw);
    return {
      ...T,
      t0: a,
      t1: b,
      raw,
      raw0: T.raw0 + (ra - T.raw0),
      n: Math.max(1, Math.round(T.n * f)),
      inv: Math.round(T.inv * f),
      off: T.off * f,
      rateSum: T.rateSum * f,
      rateSq: T.rateSq * f,
      spans: clipSpans(T.spans, a, b)
    };
  }
  function spansOverlap(A, B) {
    for (const x of A) for (const y of B) if (x.tok === y.tok && Math.min(x.b, y.b) - Math.max(x.a, y.a) > 0.03) return true;
    return false;
  }
  // A round obstacle's over/under line is turned toward each approach (trackCrossings), on the map's own object: how it stood when built
  const AIM0 = new WeakMap();

  class StreamDetector extends TrickDetector {
    constructor(world) {
      super(world);
      // Gameplay and offline replays must agree on which call owns the move.
      this.immelPreview = true;
    }
    // A new flight: nothing seen in the last one is left. The clock starts at 0 again, so a sample, call or due time kept from before
    // would be read as this flight's own. Kept on purpose: the pilot's profile, the camera tilt and the Watcher's learned pace.
    reset() {
      this.pdHold = null;
      this.immelHold = null;
      this.resetMotion();
      this.lib = null; // rotation samples: the library's and the witness's vote on a call reads them by time
      this.callLog = []; // what was already called, and when

      this.maybes = [];

      this.attLog = [];
      this.totRot = this.viewRot = this.ryRot = 0;
      this.axRot = [0, 0, 0];
      this.uh = null;
      this.jv = this.jvT = null;
      this.hm = this.hmT = null;
      this.jrLast = this.jrLastP = null;
      this.tbLast = null;
      this.lastRc = null;
      this.prunedAt = 0;
      this.roundSt = {};
      for (const o of this.world.objs) if (o.round && AIM0.has(o)) o.obstacle = AIM0.get(o);
    }
    // What a jump through a portal also clears, in the middle of a flight (its clock and what was called so far run on)
    resetMotion() {
      super.reset();
      this.cur = [null, null, null];
      this.toks = [];
      this.pend = [];
      this.crashSeen = false;
      this.lastD = null;
      if (this.m3) this.m3.on = false;
      if (this.m3) this.m3.tInv = this.m3.tUp = 0;
      this.hmChain = [];
      this.liveTaps = true;
      this.camTilt = this.camTilt ?? 20;
      this.live = null;
      this.sv = null;
      this.svT = null;
      this.cv = null;
      this.cvT = null;
      this.tv = null;
      this.tvT = null;
      this.tvPrev = null;
      this.tvLastTrip = null;
      this.tvCalls = [];
      this.lapSpans = [];
      this.tvDefer = null;
      this.lastTrippy = null;
      {
        const st = this.watcher && this.watcher.style;
        this.watcher = new Watcher(this);
        if (st) this.watcher.style = st;
      }
      this.vetoes = [];
      this.reviews = []; // second judge; reviews go to the game's replay card
      this.fb = [];
      this.paidCradleAt = null;
      this.cradleSince = 0;
      this.cradleWait = this.cradleReady = null;
      this.taps = [];
      this.stalls = [];
      this.rewinds = [];
      this.slWait = this.slReady = null;
      this.slPaid = -Infinity; // latest movement committed by any trick
      this.slSince = 0; // never borrow an approach from a previous armed attempt
      this.passes = [];
      this.orbSegs = [];
      this.faces = [];
      this.near = null;
      this.nearT = null;
      this.nearPT = null;
      this.nearP = null; // near-object caches (a map edited in place is a new layout)
      this.orb = {};
      this.circled = [];
      this.passTr = {};
      this.vst = {};
      this.hst = {};
      this.airPole = null;
      this.lastTapT = -9;
      this.lastFaceT = -9;
      this.newEv = [];
      this.claimUsed = new Set();
      this.lastRetrig = 0;
      // anything you can fly around: every free-standing upright post/trunk ≥1.2 m tall (lamp posts, trees, hoop,
      // swing-set legs, slide-tower posts, monkey-bar & jungle-gym uprights, the pilot). Fence posts and wall pipes are excluded.
      // the upright corners of walls and buildings 3 m or taller (Corner Climb): where, how high, and the two faces that meet there
      this.corners = [];
      this.cc = null;
      this.cnNear = [];
      this.cnT = -9;
      this.cnSo = 0;
      for (const o of this.world.objs) {
        if (o.kind !== 'building' && o.kind !== 'wall') continue;
        for (const p of o.prims || []) {
          if (p.type !== 'box' || p.leaf || Math.abs(p.m[4]) < 0.99 || p.h.y < 1.5 || Math.max(p.h.x, p.h.z) < 0.5) continue;
          for (const sx of [-1, 1])
            for (const sz of [-1, 1])
              this.corners.push({
                name: o.name,
                objId: o.id,
                x: p.c.x + p.m[0] * p.h.x * sx + p.m[2] * p.h.z * sz,
                z: p.c.z + p.m[6] * p.h.x * sx + p.m[8] * p.h.z * sz,
                y0: p.c.y - p.h.y,
                y1: p.c.y + p.h.y,
                n1: { x: p.m[0] * sx, z: p.m[6] * sx },
                n2: { x: p.m[2] * sz, z: p.m[8] * sz }
              });
        }
      }
      this.poles = [];
      this.trkObjs = null;
      for (const o of this.world.objs) {
        if (o.kind === 'fence' || o.kind === 'building' || o.kind === 'wall') continue;
        if (o.kind === 'pilot') {
          const c = o.prims.find(p => p.type === 'sphere').c;
          this.poles.push({
            id: o.id * 100,
            objId: o.id,
            name: 'the pilot',
            x: c.x,
            z: c.z,
            y0: 0,
            y1: 1.8,
            point: y => v3(c.x, clamp(y, 0, 1.8), c.z)
          });
          continue;
        }
        o.prims.forEach((p, i) => {
          if (p.type !== 'capsule' || p.leaf || p.r > (o.kind === 'tree' || o.kind === 'pole' ? 0.6 : 0.25) || p.r < 0.012) return; // not chains; a tree's trunk may be thick (pilot: no trippy round Moose's lone trees)
          const ab = sub(p.b, p.a),
            L = len(ab);
          if (L < 1.2 || Math.abs(ab.y) / L < 0.8) return;
          const lo = p.a.y < p.b.y ? p.a : p.b,
            hi = p.a.y < p.b.y ? p.b : p.a,
            y0 = lo.y,
            y1 = hi.y;
          const pt = y => {
            const f = clamp((y - y0) / (y1 - y0), 0, 1);
            return v3(lo.x + (hi.x - lo.x) * f, y0 + (y1 - y0) * f, lo.z + (hi.z - lo.z) * f);
          };
          const mid = pt((y0 + y1) / 2);
          this.poles.push({ id: o.id * 100 + i, objId: o.id, name: o.name, x: mid.x, z: mid.z, y0, y1, point: pt });
        });
      }
    }
    // ---------------------------------------------------------------- building blocks
    viewOf(p, up, f, pt) {
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R);
      const cam = norm(add(mul(f, c), mul(up, s))),
        camUp = norm(sub(mul(up, c), mul(f, s)));
      const dir = norm(sub(pt, p));
      return { ang: Math.acos(clamp(dot(cam, dir), -1, 1)) * R2D, top: dot(dir, camUp) > 0.05 };
    }
    sense(d, dt, t, rates, up) {
      let ev = false;
      const f = d.fwd(),
        vh = Math.hypot(d.vel.x, d.vel.z);
      if (!this.fb.length || t - this.fb[this.fb.length - 1].t >= 0.01) {
        this.fb.push({
          t,
          p: v3(d.pos.x, d.pos.y, d.pos.z),
          v: v3(d.vel.x, d.vel.y, d.vel.z),
          up,
          f,
          rc: this.lastRc ? { thr: this.lastRc.thr, roll: this.lastRc.roll, pitch: this.lastRc.pitch, yaw: this.lastRc.yaw } : null
        });
        if (this.fb.length > 900) this.fb.shift();
        if (this.slWait && this.sideLockExit(t)) ev = true;
      }
      // deliberate taps: soft contact with anything but the ground, remembering which side of the quad touched
      if (d.contactThisStep && d.armed && !d.crashed && !d.contactGround && d.contactNormal) {
        const o = this.world.objs[d.contactOwner];
        if (o && o.kind === 'edge') {
          /* the map's invisible edge: not a trick */
        } else if (o && o.kind === 'pilot' && t - this.lastFaceT > 1 && d.pos.y > 1.35) {
          this.lastFaceT = t;
          this.faces.push({ t, id: 'face' + t.toFixed(3), obj: o.id });
          this.newEv.push('face');
          ev = true;
        } else if (d.lastImpact < 3.2 && t - this.lastTapT > 0.25) {
          const n = d.contactNormal,
            nB = qinv(d.q, n);
          const face = nB.y > 0.55 ? 'bottom' : nB.y < -0.55 ? 'top' : 'side';
          const surface = n.y < -0.6 ? 'ceiling' : Math.abs(n.y) < 0.5 ? 'wall' : 'top';
          this.lastTapT = t;
          this.taps.push({
            t,
            obj: d.contactOwner,
            kind: o && o.kind,
            wallish: !!(o && (o.kind === 'wall' || o.kind === 'building' || o.wallNormal)),
            name: o && o.name,
            face,
            surface,
            impact: d.lastImpact,
            id: 'tap' + t.toFixed(3)
          });
          this.newEv.push('tap');
          ev = true;
        }
      }
      // vertical stall: climbing → apex → falling
      const vs = this.vst;
      if (d.vel.y > 1.5) {
        if (!vs.climb) {
          vs.climb = true;
          vs.t0 = t;
          vs.y0 = d.pos.y;
        }
        vs.apexT = null;
      } else if (vs.climb && d.vel.y < 0.3 && vs.apexT == null) {
        vs.apexT = t;
        vs.apexY = d.pos.y;
      }
      if (vs.climb && vs.apexT != null && d.vel.y < -1.0) {
        this.stalls.push({ t0: vs.t0, tApex: vs.apexT, yApex: vs.apexY, climb: vs.apexY - vs.y0, t });
        vs.climb = false;
        vs.apexT = null;
        this.newEv.push('stall');
        ev = true;
      }
      if (vs.climb && t - vs.t0 > 4) vs.climb = false;
      // horizontal rewind: moving one way → stop → moving back the way you came
      const hs = this.hst;
      if (vh > 1.5) {
        const u = v3(d.vel.x / vh, 0, d.vel.z / vh);
        if (hs.slowT != null && hs.uBefore) {
          if (dot(u, hs.uBefore) < -0.5 && t - hs.slowT < 2.5) {
            this.rewinds.push({ t0: hs.slowT, t1: t, p: v3(d.pos.x, d.pos.y, d.pos.z), id: 'rw' + t.toFixed(3) });
            this.newEv.push('rewind');
            ev = true;
          }
          hs.slowT = null;
        }
        hs.u = u;
        hs.uBefore = u;
      } else if (vh < 0.7 && hs.u && hs.slowT == null) hs.slowT = t;
      if (hs.slowT != null && t - hs.slowT > 2.5) hs.slowT = null;
      // Open-air trippies (pilot: "open air trippies aren't being counted"): the same coordinated, rolled-over orbit with
      // nothing in the middle. The game knows where every pole is, so when the quad is rolled past knife-edge and
      // circling a point that is NOT a pole, that point becomes a pole of its own for as long as the circling lasts: the
      // centre of the turn, measured from the path. Everything after that (laps, the "held at the top of the picture"
      // check, how round it is) is the ordinary orbit code. Only trippies count this way; an upright circle is just a turn.
      {
        const A = this.airPole,
          hd = Math.atan2(d.vel.z, d.vel.x);
        let dh = hs.hd == null ? 0 : hd - hs.hd;
        while (dh > Math.PI) dh -= 2 * Math.PI;
        while (dh < -Math.PI) dh += 2 * Math.PI;
        hs.hd = hd;
        const om = vh > 0.8 ? dh / dt : 0;
        hs.om = (hs.om || 0) + (om - (hs.om || 0)) * Math.min(1, dt / 0.12);
        const R = Math.abs(hs.om) > 0.35 ? vh / Math.abs(hs.om) : 99,
          turning = d.armed && up.y < 0.35 && vh > 0.8 && R >= 0.3 && R <= 4.5;
        const cx = turning ? d.pos.x - d.vel.z / hs.om : 0,
          cz = turning ? d.pos.z + d.vel.x / hs.om : 0;
        const nearReal =
          turning &&
          this.poles.some(P => {
            const o = this.orb[P.id];
            return (
              (o && o.acc > 90) || (Math.hypot(P.x - cx, P.z - cz) < Math.max(1.5, R * 0.8) && d.pos.y > P.y0 - 0.3 && d.pos.y < P.y1 + 1.5)
            );
          });
        if (!A) {
          const c = hs.airC;
          if (!turning || nearReal) hs.airC = null;
          else if (!c) hs.airC = { t0: t, x: cx, z: cz, n: 1, sx: cx, sz: cz, dir: Math.sign(hs.om) };
          else if (Math.sign(hs.om) !== c.dir || Math.hypot(cx - c.sx / c.n, cz - c.sz / c.n) > Math.max(1.2, R)) hs.airC = null;
          else {
            c.sx += cx;
            c.sz += cz;
            c.n++;
            if (t - c.t0 > 0.45) {
              const P = {
                id: 'air',
                air: true,
                objId: 'air',
                name: 'open air',
                x: c.sx / c.n,
                z: c.sz / c.n,
                y0: d.pos.y - 5,
                y1: d.pos.y + 5,
                tTurn: t,
                t0: t
              };
              P.point = y => v3(P.x, y, P.z);
              this.airPole = P;
              hs.airC = null;
            }
          }
        } else {
          if (turning) {
            A.tTurn = t;
            const k = Math.min(1, dt / 1.2);
            A.x += (cx - A.x) * k;
            A.z += (cz - A.z) * k;
            A.y0 = Math.min(A.y0, d.pos.y - 3);
            A.y1 = Math.max(A.y1, d.pos.y + 3);
          } // an open-air orbit drifts: follow it slowly
          const liveHere = this.live && this.live.key === 'air';
          if (!d.armed || (nearReal && !liveHere) || t - A.tTurn > (liveHere ? 1.0 : 0.6)) {
            const ob = this.orb.air;
            if (ob && ob.acc > 0) {
              this.endOrbit(A, ob, 'exit');
              ev = true;
            }
            delete this.orb.air;
            delete this.passTr.air;
            this.airPole = null;
          }
        }
      }
      // poles: passes (closest approach then clear) and orbits (angle swept around the pole)
      // only poles within 40 m can be passed or orbited (both need the quad within 9 m); the list is rebuilt every 0.1 s, so
      // a pole drops off it long after it has been reset as "far" (performance, 2026-11-17)
      if (this.nearPT == null || t < this.nearPT || t - this.nearPT >= 0.1 || this.nearPA !== this.poles) {
        this.nearPT = t;
        this.nearPA = this.poles;
        this.nearP = this.poles.filter(P => {
          const a = P.point(P.y0),
            b = P.point(P.y1);
          return Math.min(Math.hypot(d.pos.x - a.x, d.pos.z - a.z), Math.hypot(d.pos.x - b.x, d.pos.z - b.z)) < 40;
        });
      }
      for (const P of this.airPole ? [...this.nearP, this.airPole] : this.nearP) {
        // fast path (input lag on low-end machines, 2026-11-19): a pole well out of reach of a pass (6 m) and of an orbit (9 m)
        // with nothing tracked on it does exactly nothing below, so skip the work (the same calls, checked on every flight)
        if (!P.air) {
          if (P.sp == null) {
            const a = P.point(P.y0),
              b = P.point(P.y1);
            P.sp = Math.hypot(a.x - b.x, a.z - b.z) / 2 + 0.01;
          }
          if (Math.hypot(d.pos.x - P.x, d.pos.z - P.z) - P.sp > 9.5 && !this.orb[P.id]) {
            const q = this.passTr[P.id];
            if (!q || (q.dmin === 99 && !q.lock && !q.far)) continue;
          }
        }
        const at = P.point(d.pos.y),
          dx = d.pos.x - at.x,
          dz = d.pos.z - at.z,
          dist = Math.hypot(dx, dz);
        const inY = d.pos.y > P.y0 - 0.3 && d.pos.y < P.y1 + 1.5;
        const pt = this.passTr[P.id] || (this.passTr[P.id] = { dmin: 99, tc: 0 });
        if (P.air) {
          /* nothing is there to pass */
        } else if (dist > 6 || !inY) {
          pt.dmin = 99;
          pt.lock = false;
          pt.far = 0;
        } else if (pt.lock) {
          pt.far = Math.max(pt.far || 0, dist);
          if (dist < pt.far - 0.3) {
            pt.lock = false;
            pt.far = 0;
            pt.dmin = dist;
            pt.tc = t;
          }
        } // one pass per approach: wait until it heads back in
        else {
          if (dist < pt.dmin) {
            pt.dmin = dist;
            pt.tc = t;
          }
          if (pt.dmin < 2.5 && dist > pt.dmin + 1.1) {
            this.passes.push({ obj: P.id, name: P.name, tc: pt.tc, dmin: pt.dmin, t, id: 'pass' + P.id + '@' + pt.tc.toFixed(2) });
            pt.dmin = 99;
            pt.lock = true;
            pt.far = dist;
            this.newEv.push('pass');
            ev = true;
          }
        }
        let ob = this.orb[P.id];
        const ang = Math.atan2(dz, dx);
        const rMax = Math.max(5.5, Math.min(9, 2 + (P.y1 - P.y0) * 0.75)); // big spins: tall poles (flagpole, trees) get wider trippies
        if (dist < 0.25 || dist > rMax || !inY || !d.armed) {
          if (ob && ob.acc > 0) {
            this.endOrbit(P, ob, 'exit');
            ev = true;
          }
          this.orb[P.id] = null;
          continue;
        }
        if (!ob) {
          this.orb[P.id] = {
            acc: 0,
            dir: 0,
            t0: t,
            t1: t,
            lastAng: ang,
            n: 0,
            inv: 0,
            view: 0,
            top: 0,
            roll: 0,
            rev: 0,
            still: 0,
            flips: 0,
            st: 0,
            tAcc: 0,
            oAcc: 0,
            run: 0,
            rs: 0,
            rs2: 0,
            rn: 0,
            ws: 0,
            ws2: 0,
            as: 0,
            as2: 0,
            aw: 0,
            pl: 0,
            pt: 0
          };
          continue;
        }
        let da = ang - ob.lastAng;
        while (da > Math.PI) da -= 2 * Math.PI;
        while (da < -Math.PI) da += 2 * Math.PI;
        ob.lastAng = ang;
        // "stopped orbiting" goes by ground speed round the pole, not just angle: a wide lap of a tall pole is slow in
        // degrees (pilot: flagpole trippies weren't detected), and an uneven one may nearly stop for a moment
        // a Double Rolling Trippy rolls round the line to the pole and can all but stop going round for a moment, or swing back a
        // little (the owner's labelled run, 2026-11-25: the lap restarted every 2-3 s): while it is rolling fast in the trippy look,
        // give it longer before it counts as stopped or reversed, and keep counting its roll
        const rollingIn = ob.poseT0 != null && t - (ob.lastPose ?? -9) < DRT_HOLD && Math.abs(rates[0]) > DRT_RATE;
        if (ob.poseT0 != null) ob.pRoll = (ob.pRoll || 0) + rates[0] * dt;
        if (Math.abs(da) / dt < Math.min(25 * D2R, 0.8 / Math.max(dist, 0.5))) {
          ob.still += dt;
          if (ob.still > (rollingIn ? DRT_STILL : 1.0) && ob.acc > 0) {
            this.endOrbit(P, ob, 'exit');
            ev = true;
            this.orb[P.id] = null;
          }
          continue;
        }
        ob.still = 0;
        const sg = Math.sign(da);
        if (!ob.dir) {
          ob.dir = sg;
          ob.t0 = t;
        }
        if (sg === ob.dir) {
          // how round the path is: distance from the pole, weighted by the angle swept at that distance. A circle keeps its
          // distance; flying straight past (a Cradle, a Whiplash, any fly-by) sweeps nearly 180° while the distance goes
          // from far to close to far (pilot: cradles were being called orbits)
          {
            const w = Math.abs(da) * R2D;
            ob.as += w * dist;
            ob.as2 += w * dist * dist;
            ob.aw += w;
          }
          {
            const vr = (d.vel.x * dx + d.vel.z * dz) / Math.max(dist, 1e-3),
              vh2 = d.vel.x * d.vel.x + d.vel.z * d.vel.z;
            ob.pl += Math.sqrt(vh2) * dt;
            ob.pt += Math.sqrt(Math.max(0, vh2 - vr * vr)) * dt;
          } // how much of the way was ROUND the pole rather than toward/away from it
          // which way the quad leans: a trippy is ROLLED (its top toward the pole); a fast orbit leans just as far by pitching
          // its nose down at the pole (pilots: RodFPV's orbits round Clappy's sakura trees at 10-16 m/s ran pitch -65..-75°,
          // roll 10-40°, and were called Trippy Spin)
          const rolled = !(f.y < -0.6 && up.y > -0.15); // not 'nose well below the horizon while still right-way-up' (inverted trippies and nose-up-the-pole ones are fine)
          const back = Math.min(ob.rev || 0, Math.abs(da) * R2D);
          ob.acc += Math.abs(da) * R2D - back;
          ob.rev = Math.max(0, (ob.rev || 0) - Math.abs(da) * R2D);
          ob.n++; // ground given back while rolling is flown again before it counts ob.t1 = t; if (up.y < 0.15 && rolled) ob.inv++;   // trippies are rolled to knife-edge or past it (a banked upright lap is ~0.5)
          // in view: level with the quad, or lower down the trunk (a fast orbit looks down at the pole: pilot RodFPV)
          const vi = this.viewOf(d.pos, up, f, P.point(d.pos.y)),
            inView =
              vi.ang < 55 || [-1, -2].some(dy => d.pos.y + dy >= P.y0 - 0.2 && this.viewOf(d.pos, up, f, P.point(d.pos.y + dy)).ang < 55);
          if (inView) ob.view++;
          {
            const ys = [-3, -2, -1, 1, 2, 3].map(dy => d.pos.y + dy);
            for (let y = d.pos.y + 4.5; y < P.y1; y += 1.5) ys.push(y);
            ys.push(P.y1); // any part of it, up to the top of a tall pole
            let lockNow = false;
            const topVis = ys.some(y => {
              const vt = this.viewOf(d.pos, up, f, P.point(y));
              if (vt.top && vt.ang < LOCK_ANG) lockNow = true;
              return vt.top && vt.ang < 75;
            });
            if (topVis) ob.top++;
            if (!lockNow)
              lockNow = ys.some(y => {
                const vt = this.viewOf(d.pos, up, f, P.point(y));
                return vt.top && vt.ang < LOCK_ANG;
              }); // pole held in the top half of the screen
            // Trippy by what the pilot SEES (pilot: use visual confirmation more, forgive the way in and out): the pole held in
            // the top of the picture while rolled well over. Only that stretch is the trippy: an upright lap on the way in or
            // out, or a flip into it, isn't counted for or against. Its radius and pace are kept to judge how tidy it was.
            // the sticks (the Infinity Loops masterclass, 2026-11-23; all 25 confirmed trippies in the shared flights against the orbits):
            // in a trippy roll and yaw are pushed OPPOSITE ways ("wonky nips"), in an ordinary orbit the same way. `so` is that,
            // smoothed over ~0.35 s (-1 together .. +1 opposed; 0 with no sticks recorded, as in the Node tests' fake flights)
            {
              const rc = this.lastRc,
                o = rc && Math.abs(rc.roll) > STICK_ON && Math.abs(rc.yaw) > STICK_ON ? (rc.roll * rc.yaw < 0 ? 1 : -1) : 0;
              ob.so = (ob.so || 0) + (o - (ob.so || 0)) * Math.min(1, dt / 0.35);
              if (o > 0) ob.sOpp = (ob.sOpp || 0) + dt;
              else if (o < 0) ob.sSame = (ob.sSame || 0) + dt;
            }
            // …or held flatter than knife-edge with the sticks opposed: a high camera tilt flies the same trippy much flatter (the
            // masterclass; HemmingsonFPV's and the owner's missed trippies never went under up.y 0.35)
            const wonky = ob.so > 0.5 && up.y < TRIPPY_FLAT;
            const dA = Math.abs(da) * R2D - back,
              pose = topVis && (up.y < 0.35 || (f.y > 0.7 && Math.abs(rates[0]) > 120) || wonky) && rolled; // or nose up the pole and still rolling (pilot review of RodFPV's flagpole trippies: nose 55-75° up, rolling ~270°/s, up.y hovering at 0.25-0.55, each lap cut off from the next; a nose-up pull-out that has stopped rolling is not a lap)
            // the trippy pose while circling a pole (the pole held up in the picture, rolled over or nose up the pole): no Burrito
            // Roll then (owner: a burrito is never flown looking up at a pole); once 90° of the circle has been flown in the pose
            if (pose && ob.tAcc > 90) {
              const W = this.circled || (this.circled = []),
                last = W[W.length - 1];
              if (last && last.ob === ob && t - last.t1 < 0.25) last.t1 = t;
              else {
                W.push({ ob, t0: t, t1: t });
                if (W.length > 12) W.shift();
              }
            }
            if (pose) {
              ob.tAcc += dA;
              ob.lastPose = t;
              if (ob.poseT0 == null) {
                ob.run += dA;
                if (ob.run > 20) {
                  ob.poseT0 = t;
                  ob.accStart = ob.acc - ob.run;
                }
              }
              ob.rs += dist;
              ob.rs2 += dist * dist;
              ob.rn++;
              const wr = dA / dt;
              ob.ws += wr;
              ob.ws2 += wr * wr;
              if (lockNow) ob.lock = (ob.lock || 0) + 1;
            } else if (ob.poseT0 == null) ob.run = 0;
            if (up.y > 0.35 && inView) ob.oAcc += dA;
          }
          ob.roll += rates[0] * dt;
          const st = up.y > 0.35 ? 1 : up.y < -0.35 ? -1 : 0;
          if (st && ob.st && st !== ob.st) ob.flips++;
          if (st) ob.st = st; // upright <-> inverted changes
          if (ob.poseT0 != null && t - ob.lastPose > 0.9 && this.live && this.live.ob === ob && this.live.name === 'Trippy Spin') {
            this.endOrbit(P, ob, 'exit');
            ev = true;
            this.orb[P.id] = null;
            continue;
          }
          // a plain trippy that turns into a Double Rolling one (the owner's run: one lap of trippy, then rolling): bank the trippy's
          // laps and judge the rolling on its own (the last DRT_SPLIT_T s rolled DRT_SPLIT_R deg or more, 2.5x the orbit's sweep)
          {
            const H = ob.hist || (ob.hist = []);
            if (!H.length || t - H[H.length - 1][0] >= 0.1) {
              H.push([t, ob.acc, ob.pRoll || 0]);
              while (H.length && t - H[0][0] > 2.5) H.shift();
            }
            const h = H.find(x => t - x[0] <= DRT_SPLIT_T),
              dR = h ? Math.abs((ob.pRoll || 0) - h[2]) : 0,
              dAc = h ? ob.acc - h[1] : 0;
            if (
              h &&
              t - h[0] > DRT_SPLIT_T - 0.15 &&
              this.live &&
              this.live.ob === ob &&
              this.live.name === 'Trippy Spin' &&
              this.orbSpan(ob) >= 330 &&
              dR >= DRT_SPLIT_R &&
              dR >= 2.5 * Math.max(dAc, 30)
            ) {
              this.endOrbit(P, ob, 'split');
              ev = true;
              this.orb[P.id] = {
                acc: 0,
                dir: ob.dir,
                t0: h[0],
                t1: t,
                lastAng: ang,
                n: 1,
                inv: 0,
                view: 0,
                top: 0,
                roll: 0,
                rev: 0,
                still: 0,
                flips: 0,
                st: 0,
                tAcc: 0,
                oAcc: 0,
                run: 0,
                rs: 0,
                rs2: 0,
                rn: 0,
                ws: 0,
                ws2: 0,
                as: 0,
                as2: 0,
                aw: 0,
                pl: 0,
                pt: 0,
                poseT0: h[0],
                accStart: 0,
                lastPose: t,
                pRoll: Math.sign(ob.pRoll || 1) * dR,
                split: true
              };
              continue;
            }
          }
        } else {
          ob.rev += Math.abs(da) * R2D;
          if (ob.rev > (rollingIn ? DRT_BACK : 30)) {
            if (ob.acc > 0) {
              this.endOrbit(P, ob, 'reverse');
              ev = true;
            }
            this.orb[P.id] = {
              acc: 0,
              dir: sg,
              t0: t,
              t1: t,
              lastAng: ang,
              n: 0,
              inv: 0,
              view: 0,
              top: 0,
              roll: 0,
              rev: 0,
              still: 0,
              flips: 0,
              st: 0,
              tAcc: 0,
              oAcc: 0,
              run: 0,
              rs: 0,
              rs2: 0,
              rn: 0,
              ws: 0,
              ws2: 0,
              as: 0,
              as2: 0,
              aw: 0,
              pl: 0,
              pt: 0
            };
          }
        }
      }
      this.updateLive(t);
      if (t - (this.prunedAt || 0) >= 0.05 || t < (this.prunedAt || 0)) {
        this.prunedAt = t; // forgetting old sightings does not need doing every millisecond
        this.taps = this.taps.filter(x => t - x.t < 8);
        this.stalls = this.stalls.filter(x => t - x.t < 8);
        this.rewinds = this.rewinds.filter(x => t - x.t1 < 8);
        this.passes = this.passes.filter(x => t - x.t < 8);
        this.orbSegs = this.orbSegs.filter(x => t - x.t1 < 10);
        this.faces = this.faces.filter(x => t - x.t < 4);
      }
      return ev;
    }
    // ---- live orbit tricks (Trippy Spin, Orbit, Double Rolling Trippy): count every half lap, bank on exit, lose on crash
    orbSpan(ob) {
      return ob.poseT0 != null ? ob.acc - ob.accStart : 0;
    } // degrees swept since the trippy view was first held
    orbitKind(ob) {
      if (!ob || !ob.n) return null;
      const span = this.orbSpan(ob),
        laps = Math.max(0.25, ob.acc / 360),
        inv = ob.inv / ob.n,
        view = ob.view / ob.n;
      // a Double Rolling Trippy (the owner's video and labelled run, 2026-11-25): a trippy that keeps rolling round the line to the
      // pole, the pole still up in the picture, so the body rolls far more than the orbit alone turns it: his labelled ones 2.6-3.4 deg
      // of roll per degree round the pole, plain trippies 0.6-0.9. It never needs to come upright (his never went past knife-edge; the
      // old "through upright every lap" test called Split S, Flips and Mattys near poles instead)
      if (span >= DRT_SPAN && ob.tAcc / span >= 0.45 && Math.abs(ob.pRoll || 0) / span >= DRT_ROLL) return 'Double Rolling Trippy Spin';
      if (ob.split && Math.abs(ob.pRoll || 0) >= DRT_SPLIT_MIN && Math.abs(ob.pRoll || 0) / Math.max(span, 1) >= DRT_ROLL)
        return 'Double Rolling Trippy Spin'; // the rolling after a trippy: in the owner's run it hardly went round at all
      if (span >= 120 && ob.tAcc / span >= 0.55) return 'Trippy Spin';
      const mr = ob.aw ? ob.as / ob.aw : 0,
        round = mr > 0 ? Math.sqrt(Math.max(0, ob.as2 / ob.aw - mr * mr)) / mr : 1; // 0 = a circle; a straight fly-by is 0.5+
      const around = ob.pl > 0 ? ob.pt / ob.pl : 0;
      if (!ob.air && ob.acc >= 150 && inv < 0.35 && view >= 0.6 && ob.tAcc < 0.25 * ob.acc && round < 0.35 && around >= 0.8)
        return 'Orbits';
      return null;
    }
    // laps are laps round the pole; a Double Rolling Trippy split off a trippy can barely go round (the owner's run), so its rolling
    // counts as well, at two rolls a lap ("double"), whichever is more
    orbLapDeg(ob, kind) {
      return kind === 'Double Rolling Trippy Spin' && ob.split
        ? Math.max(this.orbSpan(ob), Math.abs(ob.pRoll || 0) / 2)
        : kind === 'Trippy Spin' || kind === 'Double Rolling Trippy Spin'
          ? this.orbSpan(ob)
          : ob.acc;
    }
    updateLive(t) {
      // the post with the most sweep owns the live trick (circling the slide tower sweeps all 4 posts at once)
      let best = null,
        bestP = null;
      for (const P of this.airPole ? [...this.poles, this.airPole] : this.poles) {
        const ob = this.orb[P.id];
        if (ob && P.air) ob.air = true;
        if (ob && ob.acc > (best ? best.acc : 0) && this.orbitKind(ob)) {
          best = ob;
          bestP = P;
        }
      }
      const L = this.live;
      if (L && this.orb[L.key] && this.orb[L.key] === L.ob) {
        const k = this.orbitKind(L.ob);
        if (k) L.name = k;
        L.laps = Math.floor((this.orbLapDeg(L.ob, L.name) + 40) / 180) / 2;
        L.t1 = t;
        if (L.name === 'Trippy Spin' || L.name === 'Double Rolling Trippy Spin') L.t0 = L.ob.poseT0;
      } else if (!L && best)
        this.live = {
          key: bestP.id,
          objId: bestP.objId,
          pole: bestP.name,
          ob: best,
          name: this.orbitKind(best),
          dir: best.dir,
          t0: ['Trippy Spin', 'Double Rolling Trippy Spin'].includes(this.orbitKind(best)) ? best.poseT0 : best.t0,
          t1: t,
          laps: Math.floor((this.orbLapDeg(best, this.orbitKind(best)) + 40) / 180) / 2
        };
      const N = this.live;
      // Timestamp only. Neither the measured sweep nor ownership of nearby poles changes.
      if (N && N.name === 'Orbits' && N.laps >= 1 && N.lastPaidLaps !== N.laps) {
        N.lastPaidLaps = N.laps;
        N.lastPaidAt = t;
      }
      if (
        N &&
        this.lastTrippy &&
        !N.switched &&
        N.name !== 'Orbits' &&
        N.objId === this.lastTrippy.objId &&
        N.dir !== this.lastTrippy.dir &&
        N.t0 - this.lastTrippy.t < 1.6 &&
        N.laps >= SWITCH_LAPS
      ) {
        N.switched = true;
        this.emit({ name: 'Trippy Switch', exec: 'CLEAN', clean: 95, obstacle: N.pole, toks: [], live: true });
        this.lastTrippy = null;
      }
    }
    // Only a closed, unused Roll after the last paid tick of an upright Orbit.
    // Keep all earlier motion, pitch, transfers and incomplete turns claimed.
    exitRollToken(L, reason, bailed) {
      if (L.name !== 'Orbits' || reason !== 'exit' || bailed || L.lastPaidAt == null) return null;
      const k = this.toks[this.toks.length - 1];
      if (!k || k.ax !== 'R' || k.raw < 312 || k.t0 < L.lastPaidAt || k.t1 > L.t1 || k.usedUntil > k.t0) return null;
      if (this.cur.some(c => c && c.raw >= 20) || this.pend.length ||
          this.contacts.some(c => c.t >= k.t0) ||
          this.crossLog.some(c => c.t >= k.t0 - 1 && c.kind !== 'G') ||
          !this.stableTimingExit(this.time)) return null;
      return k;
    }
    finishLive(reason) {
      const L = this.live;
      this.live = null;
      if (!L) return;
      // Pilot: completed laps were flown clean, so they score even if the run ends in a crash; only the lap in progress
      // is lost (the same as finished loops and tricks before a crash, which always counted).
      const d = this.lastD;
      if (!d) return;
      const bailed = d.crashed || !d.armed;
      if (bailed) L.laps = Math.floor(L.laps);
      if (L.laps < 1) return; // under one lap doesn't count
      // already called from the picture (trippyViewEnd): the same spin is not called twice
      if (
        L.name !== 'Orbits' &&
        (this.tvCalls || []).some(
          c => Math.min(c.t1, L.t1) - Math.max(c.t0, L.t0) > 0.5 * Math.min(c.t1 - c.t0, Math.max(0.1, L.t1 - L.t0))
        )
      )
        return;
      const base = (trickPoints(L.name) * L.laps) / 2; // TPW values are for two laps
      const exitRoll = this.exitRollToken(L, reason, bailed);
      for (const k of this.toks) {
        if (k === exitRoll) k[EXIT_ROLL] = true;
        else if (k.t1 > L.t0 && k.t0 < L.t1) k.usedUntil = Math.max(k.usedUntil, k.t1);
      }
      for (const sg of this.orbSegs) if (sg.t1 > L.t0 - 0.3 && sg.t0 < L.t1 + 0.3) this.claimUsed.add(sg.id);
      // how tidy: an even circle at an even pace, holding the view, is clean; egg shapes, surging and losing the view are sloppy
      let clean = 92,
        notes = [];
      const ob = L.ob;
      if ((L.name === 'Trippy Spin' || L.name === 'Double Rolling Trippy Spin') && ob && ob.rn > 20) {
        const mr = ob.rs / ob.rn,
          cvR = Math.sqrt(Math.max(0, ob.rs2 / ob.rn - mr * mr)) / mr,
          mw = ob.ws / ob.rn,
          cvW = Math.sqrt(Math.max(0, ob.ws2 / ob.rn - mw * mw)) / (mw || 1),
          hold = ob.tAcc / Math.max(1, this.orbSpan(ob));
        const lock = (ob.lock || 0) / ob.rn; // 'locked in' (the masterclass): the object never leaves the top of the screen
        clean = Math.round(
          Math.max(40, 100 - Math.max(0, cvR - 0.06) * 120 - Math.max(0, cvW - 0.2) * 40 - (1 - hold) * 60 - Math.max(0, 0.85 - lock) * 15)
        );
        if (cvR > 0.15) notes.push('uneven circle');
        if (cvW > 0.4) notes.push('uneven pace');
        if (hold < 0.8) notes.push('lost the view at times');
        else if (lock >= 0.9) notes.push('locked in');
        else if (lock < 0.6) notes.push('the object wandered off the top of the screen');
      }
      // the stick witness: a trippy's roll and yaw are opposed, an orbit's together. A soft vote (the call's confidence), never a veto
      let watch;
      if (ob && (ob.sOpp || 0) + (ob.sSame || 0) > 0.4) {
        const share = (ob.sOpp || 0) / ((ob.sOpp || 0) + (ob.sSame || 0)),
          ok = L.name === 'Orbits' ? 1 - share : share;
        watch = {
          conf: +clamp(0.35 + 0.65 * ok, 0, 1).toFixed(2),
          fails: ok < 0.5 ? ['sticks'] : [],
          votes: { sticks: { n: 1, ok: +ok.toFixed(2) } }
        };
        if (ok < 0.5)
          notes.push(L.name === 'Orbits' ? 'roll and yaw were opposed, as in a trippy' : 'roll and yaw went the same way, as in an orbit');
      }
      if (bailed) notes.push('completed laps kept');
      (this.lapSpans || (this.lapSpans = [])).push({ t0: L.t0, t1: L.t1 });
      if (this.lapSpans.length > 8) this.lapSpans.shift();
      this.emit({
        name: L.name,
        exec: clean < 70 ? 'SLOPPY' : 'CLEAN',
        clean,
        notes,
        obstacle: L.pole,
        basePts: Math.round(base),
        laps: L.laps,
        dur: +Math.max(0, L.t1 - L.t0).toFixed(2),
        toks: [],
        live: true,
        draft: true,
        ...(watch ? { watch } : {})
      });
      if (reason === 'reverse' && L.name !== 'Orbits') this.lastTrippy = { objId: L.objId, dir: L.dir, t: this.time };
    }
    liveState() {
      const out = [];
      if (this.live && this.live.laps >= 0.5)
        out.push({
          name: this.live.name,
          laps: this.live.laps,
          dir: this.live.dir, // +1 clockwise seen from above (Train's Orbits stages read it)
          obstacle: this.live.pole,
          pts: Math.round((trickPoints(this.live.name) * this.live.laps) / 2),
          counts: this.live.laps >= 1
        });
      if (this.wallRide && this.wallRide.emitted)
        out.push({ name: this.wallRide.name2 || 'Wall Ride', meters: len(sub(this.lastD.pos, this.wallRide.p0)) });
      if (this.slide && this.slide.dist > 0.3)
        out.push({ name: this.slide.dist >= 0.75 ? 'Slide Disarm · re-arm!' : 'Sliding', meters: this.slide.dist });
      if (this.dead && this.lastD && !this.lastD.armed) out.push({ name: 'Motors off · re-arm!' });
      return out;
    }
    endOrbit(P, ob, reason) {
      const c0 = ob && ob.poseT0 != null ? ob.poseT0 - 0.1 : ob ? ob.t0 - 0.3 : 0;
      if (ob && ob.acc > 270) {
        for (const k of this.toks) if (k.t0 >= c0 && k.t0 <= ob.t1) k.usedUntil = Math.max(k.usedUntil, k.t1);
        for (const c of this.cur) if (c && c.t0 >= c0 + 0.3 - 0.3) c.usedUntil = this.time;
      } // rotation during an orbit is the orbit's, not a separate roll
      if (this.live && this.live.ob === ob) this.finishLive(reason);
      if (ob.acc < 250 || !ob.n || P.air) return;
      this.orbSegs.push({
        obj: P.id,
        name: P.name,
        dir: ob.dir,
        acc: ob.acc,
        t0: ob.t0,
        t1: ob.t1,
        inv: ob.inv / ob.n,
        view: ob.view / ob.n,
        top: ob.top / ob.n,
        roll: ob.roll,
        id: 'orb' + P.id + '@' + ob.t0.toFixed(2)
      });
      this.newEv.push('orbit');
    }
    // Rates for rotation tokens. A spin around the WORLD vertical with the body held tilted (an inverted yaw spin with a
    // 30° camera: the pilot keeps the horizon in view) shows up in body rates as yaw·cos(tilt) plus a steady pitch/roll
    // component. When rotation about the vertical clearly dominates body yaw, count it as yaw (heading change) and keep
    // only the rest as pitch/roll. Plain body-yaw spins and flips are unchanged.
    tokRates(d, rates) {
      const g = qinv(d.q, v3(0, 1, 0)); // world up, in body axes (x right, y up, z back)
      if (Math.abs(g.y) < 0.5) return rates;
      const w = d.w,
        h = w.x * g.x + w.y * g.y + w.z * g.z;
      const wm = Math.hypot(w.x, w.y, w.z);
      if (!(Math.abs(h) > 0.85 * wm && Math.abs(h) > Math.abs(w.y) * 1.03 && Math.abs(h) * R2D > 60)) return rates; // only a spin about the vertical
      const px = w.x - h * g.x,
        pz = w.z - h * g.z;
      return [-pz * R2D, px * R2D, -h * Math.sign(g.y) * R2D];
    }
    // Angle swept by the direction of travel in the vertical plane of the move (degrees, + = up/over the top the way a
    // powerloop goes). A real loop's path turns ~360 with the pitch; a flip in place barely moves; a Matty's path turns
    // ~180 the other way (forward, down, then backward).
    pathSweep(a, b) {
      const W = this.fbIn(a, b).filter(x => Math.hypot(x.v.x, x.v.y, x.v.z) > 0.6);
      if (W.length < 6) return { sweep: 0, speed: 0, rise: 0 };
      const v0 = W[0].v,
        hl = Math.hypot(v0.x, v0.z) || 1,
        hx = v0.x / hl,
        hz = v0.z / hl;
      let prev = null,
        acc = 0,
        sp = 0;
      for (const x of W) {
        const g = Math.atan2(x.v.y, x.v.x * hx + x.v.z * hz);
        if (prev != null) {
          let d = g - prev;
          while (d > Math.PI) d -= 2 * Math.PI;
          while (d < -Math.PI) d += 2 * Math.PI;
          acc += d;
        }
        prev = g;
        sp += Math.hypot(x.v.x, x.v.y, x.v.z);
      }
      const ys = W.map(x => x.p.y);
      return { sweep: acc * R2D, speed: sp / W.length, rise: Math.max(...ys) - Math.min(...ys) };
    }
    // Was the loop one smooth motion? No hit, no hard change of speed or direction (more than about 12 g for a moment),
    // and the turning stayed on the pitch axis rather than wandering onto roll and yaw.
    loopSmooth(t0, t1, tok) {
      if (this.contacts.some(c => c.t > t0 - 0.05 && c.t < t1 + 0.05 && c.impact > 0.6)) return false;
      const W = this.fbIn(t0, t1);
      for (let i = 5; i < W.length; i++) {
        const a = W[i - 5].v,
          b = W[i].v;
        if (Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) > 6) return false;
      }
      if (tok && tok.raw > 0 && tok.off / tok.raw > 0.6) return false;
      return true;
    }
    // Loops and Mattys flown in open air (pilot request): the powerloop family when the path loops round with the pitch,
    // the Matty family when the path goes forward -> down -> backward and the quad ends flying backward.
    matchOpenLoop(toks) {
      if (!toks.length || !toks.some(k => k.ax === 'P' && k.raw >= 250)) return null;
      const t0 = toks[0].t0,
        t1 = toks[toks.length - 1].t1;
      // An obstacle only takes the loop away from the open-air reading when the loop really went ROUND it: under and over
      // the same thing. Passing over a roof edge or under some far-off bar while looping in clear air is still an open
      // loop (pilot, on the school map where the Surveyor finds an over/under everywhere: open powerloops weren't counted).
      {
        const near = this.crossLog.filter(
          c => (c.kind === 'U' || (c.kind === 'O' && !(c.hOver > 2.5))) && c.t > t0 - 1.2 && c.t < Math.max(t1, this.time) + 0.3
        );
        // a Matty only waits for an object's own reading when it really went over and then under one object (owner, Clappy Park:
        // sweeping open-air Mattys beside the shops brushed an awning, a window and the façade trim and were never called)
        var objMatty = near.some(o => o.kind === 'O' && near.some(u => u.kind === 'U' && u.obj === o.obj && u.t > o.t));
        var overOpen = near.some(o => o.kind === 'O' && !near.some(u => u.kind === 'U' && u.obj === o.obj && u.t > o.t));
        // round it = under, then over the same thing; an over made before the loop went in under it (over a race gate, back
        // down through it, then a loop beyond it: omnipotions, 2026-12-14) is the way in, not the loop going round
        if (near.some(c => c.kind === 'U' && near.some(o => o.kind === 'O' && o.obj === c.obj && (o.t > c.t || o.t > t0 + 0.2))))
          return null;
        if (
          near.some(
            c =>
              c.kind === 'U' &&
              c.t > t0 - 0.25 &&
              c.t < t0 + 0.6 &&
              !this.crossLog.some(o => o.kind === 'O' && o.obj === c.obj && o.t < c.t && o.t > c.t - 1.5) // came down over it and back through: the loop is beyond it
          ) &&
          this.time - t1 < 0.45
        )
          return null;
      } // went in under something: give the way back under a moment to show up
      const ps = this.pathSweep(t0 - 0.25, t1 + 0.25);
      if (ps.speed < 1.6 || ps.rise < 0.8) return null;
      let best = null;
      for (const tr of OBSTACLE_TRICKS) {
        const loopFam =
          tr.cross === 'UOU' && !tr.tap && !/Mav|Donkey|Half Mavvy|Power Swap|Power Switch|Barani|Rollani|Flipani/.test(tr.name);
        const mattyFam = tr.cross === 'OU' && tr.end === 'back';
        if (!loopFam && !mattyFam) continue;
        // The path must loop with the pitch. Shared flights (2026-11-17, pilot-labelled open powerloops read as Flip / Wall
        // Ride): the sweep's sign depends on which way the quad happened to be travelling when the window opened, and a
        // tall, slow loop turns the path less than a full 270 because it stalls over the top. So: either way round, and a
        // loop that climbs 1.5 m and takes over a second counts from half a turn of path.
        if (loopFam && !(Math.abs(ps.sweep) >= 270 || (Math.abs(ps.sweep) >= 180 && ps.rise >= 1.5 && t1 - t0 >= 1.0))) continue;
        if (mattyFam && objMatty) continue; // over then under one object: that object's own Matty reading takes it
        if (mattyFam && overOpen && this.time - t1 < 0.6) continue; // went over something: give the way back under it a moment to show up
        // a Matty's path goes forward -> down -> backward; a big sweeping one (owner, 2026-11-18: punch up ~12 m, flip forward over
        // the top, fall back flying backward, 3-4 s) turns the path the other way round, up over the top, while the nose flips
        // forward: allowed when it climbs 3 m and takes 1.5 s (a powerloop ends flying forward, so it never reads as one)
        const fwdFlip = tr.pats.every(q => /P-/.test(q)); // the nose flips forward, against the path (not an Anti Matty: a backflip turns with the path, like a loop)
        if (
          mattyFam &&
          !(
            (ps.sweep <= -120 || (fwdFlip && ps.sweep >= 180 && ps.rise >= 3 && t1 - t0 >= 1.5)) &&
            this.backFrac(this.time - 0.3, this.time) >= 0.6
          )
        )
          continue;
        for (const pp of tr.parsed) {
          const m = matchTokens(pp, toks);
          if (!m) continue;
          if (loopFam && !this.loopSmooth(t0, t1, toks.length === 1 ? toks[0] : null)) continue; // the loop monitor: a broken loop is not a loop
          const cand = { name: tr.name, toks, err: m.err + 0.05, clen: 0.5, obstacle: 'open air', openAir: true };
          if (!best || better(cand, best)) best = cand;
        }
      }
      return best;
    }
    // Open-air Split-S (owner, 2026-11-21: "yup", it counts; 5 confirmed labels had no object under them): one half roll to upside-down,
    // a nose-up pull through, out upright and flying forward the other way, at least SPLIT_DROP lower than where the roll began. No
    // other big rotation in it. An over-then-under of one object is that object's own Split-S (matchObstacle), and a pass over
    // something gets a moment for the way back under it to show up.
    matchOpenSplit(toks) {
      const big = toks.filter(x => x.raw >= 90),
        R = big.filter(x => x.ax === 'R');
      if (R.length !== 1) return null;
      const r = R[0],
        P = toks.filter(x => x.ax === 'P' && x.dir > 0 && x.raw >= 45 && x.t0 >= r.t0 - 0.1),
        pEnd = P.length ? Math.max(...P.map(x => x.t1)) : 0,
        levelOut = x => x.ax === 'P' && x.dir < 0 && x.raw <= SPLIT_LEVEL && x.t0 >= pEnd - 0.1; // nose down to fly away after the pull
      if (
        r.raw < 120 ||
        r.raw > 250 ||
        !P.length ||
        big.some(x => x !== r && !levelOut(x) && (x.ax !== 'P' || x.dir < 0 || x.raw > 275 || x.t0 < r.t0 - 0.1))
      )
        return null;
      const t1 = Math.max(r.t1, ...P.map(x => x.t1));
      if (t1 - r.t0 > SPLIT_LOOK || this.time - t1 > SPLIT_WAIT) return null;
      const near = this.crossLog.filter(c => (c.kind === 'U' || c.kind === 'O') && c.t > r.t0 - 0.6 && c.t < this.time + 0.1);
      if (near.some(o => o.kind === 'O' && near.some(u => u.kind === 'U' && u.obj === o.obj && u.t > o.t))) return null;
      if (near.some(o => o.kind === 'O' && !(o.hOver > 2.5)) && this.time - t1 < 0.6) return null;
      const W = this.fbIn(r.t0 - 0.1, this.time);
      if (W.length < 6) return null;
      const a = W[0],
        b = W[W.length - 1];
      if (
        Math.min(...W.map(x => x.up.y)) > UP_INV ||
        this.viewUp(b) < UP_UPRIGHT ||
        this.viewUp(a) < UP_UPRIGHT ||
        a.p.y - Math.min(b.p.y, ...W.filter(x => x.t >= t1 - 0.3).map(x => x.p.y)) < SPLIT_DROP
      )
        return null;
      const h0 = Math.hypot(a.f.x, a.f.z),
        h1 = Math.hypot(b.f.x, b.f.z),
        sp = Math.hypot(b.v.x, b.v.z);
      if (h0 < 0.3 || h1 < 0.3 || sp < 1.2) return null;
      if ((a.f.x * b.f.x + a.f.z * b.f.z) / (h0 * h1) > -0.5 || (b.v.x * b.f.x + b.v.z * b.f.z) / (sp * h1) < 0.3) return null;
      if (this.contacts.some(c => c.t >= r.t0 && c.t <= this.time && (c.impact || 0) > 0.8)) return null;
      return {
        name: 'Split S',
        toks: toks.filter(x => x === r || P.includes(x)),
        err: 0.3,
        whole: true,
        clen: 0.5,
        obstacle: 'open air',
        openAir: true
      };
    }
    splitWaiting(t) {
      const T = this.toks.slice(-4),
        k = T.filter(x => x.ax === 'P' && x.dir > 0 && x.raw >= 45).pop();
      if (!k || k.usedUntil >= k.t1 || t - k.t1 < 0.55 || t - k.t1 > SPLIT_WAIT) return false;
      const levelOut = x => x.ax === 'P' && x.dir < 0 && x.raw <= SPLIT_LEVEL; // the nose put down to fly away (a high camera's cruise)
      if (this.cur.some(c => c && c.raw > 45 && !levelOut(c)) || T.some(x => x.t0 > k.t1 && x.raw >= 90 && !levelOut(x))) return false;
      return T.some(x => x.ax === 'R' && x.raw >= 120 && x.raw <= 250 && x.usedUntil < x.t1 && x.t1 <= k.t1 + 0.1);
    }
    keptInView(pt, a, b, frac) {
      if (!pt) return true;
      const W = this.fbIn(a, b);
      if (!W.length) return false;
      return W.filter(x => this.viewOf(x.p, x.up, x.f, pt).ang < 75).length / W.length >= frac;
    }
    // fraction of frames with some part of the pole (from 1.5 m below you to 3 m above, within its length) near the middle of the picture
    poleView(P, a, b, ang) {
      const W = this.fbIn(a, b);
      if (!W.length || !P) return 0;
      return (
        W.filter(x =>
          [-1.5, -0.75, 0, 0.75, 1.5, 3].some(dy => {
            const y = x.p.y + dy;
            if (y < P.y0 - 0.2 || y > P.y1 + 0.2) return false;
            return this.viewOf(x.p, x.up, x.f, P.point(y)).ang < ang;
          })
        ).length / W.length
      );
    }
    headingTurn(a, b) {
      const W = this.fbIn(a, b);
      if (W.length < 2) return 0;
      const hd = x => {
        const v = Math.abs(x.up.y) > 0.3 ? x.f : x.up;
        return Math.atan2(v.x * Math.sign(x.up.y || 1), v.z * Math.sign(x.up.y || 1));
      };
      const h0 = hd(W[0]),
        h1 = hd(W[W.length - 1]);
      let d = Math.abs(h1 - h0) * R2D;
      if (d > 180) d = 360 - d;
      return d;
    }
    maxTilt(a, b) {
      const W = this.fbIn(a, b);
      return W.length ? Math.max(...W.map(x => Math.acos(clamp(x.up.y, -1, 1)) * R2D)) : 0;
    }
    maxSideTilt(a, b) {
      const W = this.fbIn(a, b);
      return W.length
        ? Math.max(
            ...W.map(x => {
              const r = cross(x.f, x.up);
              return Math.asin(clamp(Math.abs(r.y), 0, 1)) * R2D;
            })
          )
        : 0;
    }
    orbiting() {
      return Object.values(this.orb).some(o => o && o.acc > 150 && (this.orbSpan(o) > 60 || o.oAcc > 150 || (o.flips || 0) >= 2));
    }
    tapIn(spec, obj, a, b) {
      return (
        this.taps.find(
          x =>
            !this.claimUsed.has(x.id) &&
            x.t >= a &&
            x.t <= b &&
            (obj == null || x.obj === obj) &&
            (!spec.face || spec.face === 'any' || x.face === spec.face) &&
            (!spec.surface || spec.surface === 'any' || x.surface === spec.surface)
        ) || null
      );
    }
    // travelling sideways (over about 45 deg off the nose) for most of a..b
    sideOn(a, b) {
      const W = this.fbIn(a, b).filter(x => Math.hypot(x.v.x, x.v.z) > 0.8);
      if (W.length < 5) return false;
      const ok = W.filter(x => {
        const l = Math.hypot(x.f.x, x.f.z) * Math.hypot(x.v.x, x.v.z);
        return l > 0 && Math.abs(x.f.x * x.v.x + x.f.z * x.v.z) < 0.7 * l;
      });
      return ok.length >= 0.8 * W.length;
    }
    fbIn(a, b) {
      return this.fb.filter(x => x.t >= a && x.t <= b);
    }
    sweptBetween(a, b, W = this.fbIn(a, b)) {
      let s = 0;
      for (let i = 1; i < W.length; i++) s += Math.acos(Math.max(-1, Math.min(1, dot(W[i - 1].up, W[i].up))));
      return s * R2D;
    }
    // the same, only the part that turned the nose DOWN (top toward the nose: a forward flip, a Matty) minus the part that
    // turned it up (a powerloop's way round): a Matty's tumble is forward
    fwdSweptBetween(a, b) {
      const W = this.fbIn(a, b);
      let s = 0;
      for (let i = 1; i < W.length; i++) {
        const u0 = W[i - 1].up,
          u1 = W[i].up,
          g = Math.acos(Math.max(-1, Math.min(1, dot(u0, u1))));
        const dd = (u1.x - u0.x) * W[i - 1].f.x + (u1.y - u0.y) * W[i - 1].f.y + (u1.z - u0.z) * W[i - 1].f.z;
        s += dd >= 0 ? g : -g;
      }
      return s * R2D;
    }
    // heading turned between two moments, from the nose's level direction: net (signed, + = to the left seen from above) and abs
    yawBetween(a, b) {
      const W = this.fbIn(a, b);
      let net = 0,
        abs = 0,
        ph = null;
      for (const x of W) {
        if (Math.hypot(x.f.x, x.f.z) < 0.3) continue; // nose near straight up or down: no heading
        const h = Math.atan2(x.f.x, x.f.z);
        if (ph != null) {
          let d = h - ph;
          if (d > Math.PI) d -= 2 * Math.PI;
          if (d < -Math.PI) d += 2 * Math.PI;
          net += d;
          abs += Math.abs(d);
        }
        ph = h;
      }
      return { net: net * R2D, abs: abs * R2D };
    }
    minUpBetween(a, b) {
      const W = this.fbIn(a, b);
      return W.length ? Math.min(...W.map(x => x.up.y)) : 1;
    }
    // the same, judged by the camera (what the pilot sees): with a 30° camera, a maverick's nose-down descent has the body
    // ~110° nose down while the view is still forward-looking
    // upright by the body or by the picture (the camera's own up): the better of the two, for a fb sample
    viewUp(x) {
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R);
      return Math.max(x.up.y, x.up.y * c - x.f.y * s);
    }
    minCamUpBetween(a, b) {
      const W = this.fbIn(a, b);
      if (!W.length) return 1;
      const c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R);
      return Math.min(...W.map(x => x.up.y * c - x.f.y * s));
    }
    // stayed upright by the body OR by the camera view: pilots hold the quad differently for different camera angles
    // the site's Barani (owner, 2026-11-23): the half loop goes on until the horizon is in the top half of the picture before the yaw
    // starts; a yaw begun while still looking at the sky makes it a Power Swap. True once the camera's line is within HORIZON_VIEW of level
    horizonAt(t) {
      const W = this.fbIn(t - 0.03, t + 0.03);
      if (!W.length) return true;
      const x = W[0],
        c = Math.cos(this.camTilt * D2R),
        s = Math.sin(this.camTilt * D2R),
        cam = norm(add(mul(x.f, c), mul(x.up, s)));
      return Math.asin(clamp(cam.y, -1, 1)) * R2D <= HORIZON_VIEW;
    }
    // Inverted Uh-uh (the site; credited there to Heads of Infinity Loops): upside-down between the half flip / roll in and the one out,
    // the nose shakes left, right, left(, right) and ends about where it began: three swings of UHUH_SWING deg or more, no spin
    uhuh(a, b) {
      const H = (this.attLog || []).filter(r => r[0] >= a && r[0] <= b && r[1] < -0.4);
      if (H.length < 15) return false;
      let ext = H[0][5],
        dir = 0,
        n = 0,
        big = 0;
      for (const r of H) {
        const y = r[5];
        if (!dir) {
          if (Math.abs(y - ext) >= UHUH_SWING) {
            dir = Math.sign(y - ext);
            n = 1;
            big = Math.abs(y - ext);
            ext = y;
          }
        } else if ((y - ext) * dir > 0) {
          big = Math.max(big, 0);
          ext = y;
        } else if (Math.abs(y - ext) >= UHUH_SWING) {
          dir = -dir;
          n++;
          ext = y;
        }
      }
      const net = Math.abs(H[H.length - 1][5] - H[0][5]),
        span = Math.max(...H.map(r => r[5])) - Math.min(...H.map(r => r[5]));
      return n >= 3 && net <= 70 && span <= 200;
    }
    // Matty Twister by the book (owner, 2026-11-24: one was called "despite not trying and not being over an object"): fly over the
    // object; the 360 roll is made WHILE OVER it (it starts from just before the over pass to a second after, above the object's top);
    // the Matty flip follows at once, in one motion; the pass under comes out of the flip
    twisterOK(tv, part, id) {
      const R = tv.filter(k => k.ax === 'R'),
        P = tv.filter(k => k.ax === 'P'),
        ro = R.sort((a, b) => b.raw - a.raw)[0],
        fl = P[P.length - 1],
        O = part[0],
        U = part[1];
      if (!ro || !fl || !O || !U) return false;
      if (ro.t0 < O.t - TWIST_BEFORE || ro.t0 > O.t + TWIST_AFTER) return false; // rolled while over the object
      const o = this.world.objs.find(x => x.id === id),
        top = o && o.obstacle ? o.obstacle.over : null,
        at = this.fbIn(ro.t0 - 0.03, ro.t0 + 0.03)[0];
      if (top != null && at && at.p.y < top - 0.15) return false; // and above it, not beside or below
      if (fl.t1 < ro.t1 - 0.05 || fl.t0 - ro.t1 > TWIST_FLOW) return false; // the flip follows the roll at once
      if (U.t < ro.t0 || U.t - ro.t1 > TWIST_UNDER) return false; // and comes out under the object
      return true;
    }
    // Mavvelmann by the book (owner, 2026-11-23): an Immelmann with a maverick's way up. Under the object, round and above it looking
    // forward the whole way (upright from the under pass to the flick; over the top travelling backward), THEN, above it, a quick 180
    // pitch down to upside-down, and promptly a 180 roll to level out
    mavvelOK(tv, part) {
      const fl = tv.find(k => k.ax === 'P'),
        ro = tv.find(k => k.ax === 'R'),
        U = part[0],
        O = part[1];
      if (!fl || !ro || !U || !O) return false;
      if (!this.stayedUpright(U.t, Math.max(U.t, fl.t0 - 0.03))) return false; // the maverick motion: never inverted on the way up and over
      if (O.t <= fl.t0 && O.fwdDot && O.fwdDot > MAVVEL_BACK) return false; // over the top with backward motion
      if (fl.t0 < O.t - MAVVEL_EARLY || fl.t0 > O.t + MAVVEL_LATE) return false; // the flick comes when you are above the object
      if (fl.t1 - fl.t0 > MAVVEL_FLICK) return false; // a quick flick
      if (ro.t0 - fl.t1 > MAVVEL_PROMPT) return false; // the roll follows promptly
      if (this.minUpBetween(fl.t0 + (fl.t1 - fl.t0) * 0.6, ro.t0 + 0.05) > -0.3) return false; // upside-down after the flick
      const end = this.fbIn(ro.t1, ro.t1 + 0.25);
      if (end.length && Math.max(...end.map(x => x.up.y)) < 0.4) return false; // levelled out
      return true;
    }
    // Half Mavvy, Mavik's Loop, Mavani, Donkey Loop (owner, 2026-12-05, the site's text): the way up and over is a Maverick loop:
    // upright from the pass under to the first flick or roll, and when the pass over comes before it, made travelling backward
    mavFirstOK(tv, part) {
      const k0 = tv[0],
        U = part[0],
        O = part[1];
      if (!k0 || !U || !O) return false;
      if (U.upY != null && U.upY < UP_UPRIGHT) return false;
      if (!this.stayedUpright(U.t, Math.max(U.t, k0.t0 - 0.03))) return false;
      if (O.t <= k0.t0 && O.fwdDot && O.fwdDot > MAVVEL_BACK) return false;
      return true;
    }
    stayedUpright(a, b) {
      return Math.max(this.minUpBetween(a, b), this.minCamUpBetween(a, b)) > 0.1;
    }
    // Find the most recent sustained forward segment in this attempt.
    cradleEntry(W) {
      const since = Math.max(this.cradleSince, this.paidCradleAt || 0);
      let end = -1;
      for (let i = W.length - 1; i >= 0 && W[i].t > since; --i) {
        const x = W[i],
          v = Math.hypot(x.v.x, x.v.z);
        if (end >= 0 && W[i + 1].t - x.t > 0.021) break;
        if (v > 0.8 && x.v.x * x.f.x + x.v.z * x.f.z > 0.35 * v * Math.hypot(x.f.x, x.f.z)) {
          if (end < 0) end = i;
          if (W[end].t - x.t >= 0.1) return end;
        } else end = -1;
      }
      return -1;
    }
    // The forward segment must include at least 100 ms of closing on this post.
    cradleClosing(W, P) {
      const end = this.cradleEntry(W);
      if (end < 0) return false;
      let last = -1,
        since = 0;
      for (let i = end; i >= 0; --i) {
        const x = W[i],
          v = Math.hypot(x.v.x, x.v.z);
        if (
          x.t <= Math.max(this.cradleSince, this.paidCradleAt || 0) ||
          (i < end && W[i + 1].t - x.t > 0.021) ||
          x.v.x * x.f.x + x.v.z * x.f.z <= 0.35 * v * Math.hypot(x.f.x, x.f.z)
        )
          break;
        // Slow forward travel can connect two portions of one approach.
        // It cannot supply the required closing time on its own.
        if (v <= 0.8 || !this.cradleHeight(P, x.p.y)) {
          last = -1;
          continue;
        }
        const p = P.point(x.p.y),
          distance = Math.hypot(x.p.x - p.x, x.p.z - p.z);
        if (last < 0 || distance <= last) since = x.t;
        if (since - x.t >= 0.1) return true;
        last = distance;
      }
      return false;
    }
    // Require a crossing at the post's height in each direction. A descent
    // after flying above a short post cannot retroactively qualify that post.
    cradleHeight(P, y) {
      return y > P.y0 - 0.3 && y < P.y1 + 1.5;
    }
    cradleArc(W, P, ps, t) {
      const end = this.cradleEntry(W);
      if (end < 0 || !this.cradleClosing(W, P) || W[end].t < ps.tc - 1.5 || t - W[end].t > (ps.tight ? 2 : 1.5)) return null;
      const x = W[end];
      let low = x.f.y,
        from = end;
      for (let i = end - 1; i >= 0 && W[i].t >= x.t - 1.5; i--) {
        const u = W[i];
        if (u.t <= Math.max(this.cradleSince, this.paidCradleAt || 0) || W[i + 1].t - u.t > 0.021 || u.f.x * u.v.x + u.f.z * u.v.z <= 0)
          break;
        low = Math.min(low, u.f.y);
        if (Math.hypot(u.p.x - x.p.x, u.p.z - x.p.z) >= 1.1) from = i;
      }
      if (from === end) return null;
      const a = W[from],
        len = Math.hypot(x.p.x - a.p.x, x.p.z - a.p.z);
      const dx = (x.p.x - a.p.x) / len,
        dz = (x.p.z - a.p.z) / len;
      const anchor = P.point(x.p.y);
      const along = u => (u.p.x - anchor.x) * dx + (u.p.z - anchor.z) * dz;
      const tail = W.at(-1);
      if (
        along(a) >= -0.3 ||
        along(x) <= 0.3 ||
        Math.hypot(x.p.x - anchor.x, x.p.z - anchor.z) > 2.5 ||
        tail.v.x * dx + tail.v.z * dz >= -0.8 ||
        tail.f.x * tail.v.x + tail.f.z * tail.v.z >= 0
      )
        return null;
      const crossing = (lo, hi, dir) => {
        for (let j = lo + 1; j <= hi; j++) {
          const u = W[j - 1],
            v = W[j],
            du = dir * along(u),
            dv = dir * along(v);
          if (du <= 0 && dv > 0) return v.t - u.t <= 0.021 && this.cradleHeight(P, u.p.y + (v.p.y - u.p.y) * (-du / (dv - du)));
        }
        return false;
      };
      if (!crossing(from, end, 1) || (ps.tight && !crossing(end, W.length - 1, -1))) return null;
      let peak = x.f.y;
      for (let i = end; i < W.length; ++i) peak = Math.max(peak, W[i].f.y);
      if (peak - low <= 0.7) return null;
      return { ps, P, anchor, peak, dx, dz, next: t + 0.05, by: t + 0.36 };
    }
    // A close return can brake before the general fly-by tracker clears the post.
    // Inspect the last moving sample once on entering the slow band. Do not re-arm
    // the shared pass tracker or reserve a pass another trick might need.
    tightCradle(t) {
      const f = this.fb,
        prev = f[f.length - 2],
        tail = f[f.length - 1];
      if (
        !prev ||
        tail.t - prev.t > 0.021 ||
        Math.hypot(prev.v.x, prev.v.z) <= 0.8 ||
        prev.f.x * prev.v.x + prev.f.z * prev.v.z >= 0 ||
        this.cradleWait ||
        this.cradleReady ||
        this.pend.some(c => c.name === 'Cradle') ||
        this.backFrac(t - 0.35, t) <= 0.6
      )
        return false;
      const since = Math.max(this.cradleSince, this.paidCradleAt || 0, t - 3);
      const W = this.fbIn(since, prev.t),
        end = this.cradleEntry(W);
      if (
        end < 0 ||
        prev.t - W[end].t > 2 ||
        this.minUpBetween(W[end].t - 1, t) <= UP_NEVER ||
        this.maxSideTilt(W[end].t - 1, t) >= Math.asin(0.7) * R2D ||
        this.crossLog.some(c => c.kind === 'O' && c.t > t - 3.5) ||
        this.contacts.some(c => c.t > W[end].t - 1) ||
        this.toksIn(since, t).some(k => k.ax === 'R' && k.raw >= 50) ||
        this.cur.some(k => k && k.ax === 'R' && k.raw >= 50) ||
        this.headingTurn(W[end].t - 0.8, t) >= 60
      )
        return false;
      let best = null;
      for (const P of this.nearP || []) {
        const pt = this.passTr[P.id];
        if (!pt || pt.lock || pt.dmin >= 2.5 || P.air || !this.cradleHeight(P, tail.p.y)) continue;
        let tc = 0,
          dmin = 2.5;
        for (let j = end; j < W.length; j++) {
          const u = W[j],
            p = P.point(u.p.y),
            d = Math.hypot(u.p.x - p.x, u.p.z - p.z);
          if (d < dmin && this.cradleHeight(P, u.p.y)) {
            tc = u.t;
            dmin = d;
          }
        }
        if (!tc || tc >= prev.t || (best && dmin >= best.ps.dmin)) continue;
        const ps = { tc, dmin, obj: P.id, name: P.name, id: 'tightCradle@' + W[end].t, t, tight: true };
        const arc = this.cradleArc(W, P, ps, prev.t);
        if (
          !arc ||
          (tail.p.x - arc.anchor.x) * arc.dx + (tail.p.z - arc.anchor.z) * arc.dz > -0.3 ||
          this.poleView(P, tc - 0.3, t, 60) < 0.3
        )
          continue;
        best = arc;
      }
      if (!best) return false;
      // If braking precedes leveling, use the same short return window.
      if (best.peak - tail.f.y < 0.45) {
        this.cradleWait = best;
        return false;
      }
      this.cradleReady = best.ps;
      return true;
    }
    cradleReturn(t) {
      const c = this.cradleWait;
      if (!c || t < c.next) return false;
      const { ps, P, dx, dz } = c,
        x = this.fb.at(-1);
      if (
        t > c.by ||
        !x ||
        this.claimUsed.has(ps.id) ||
        !this.cradleHeight(P, x.p.y) ||
        this.minUpBetween(ps.tc - 2, t) <= UP_NEVER ||
        x.v.x * dx + x.v.z * dz > 0 ||
        this.crossLog.some(k => k.kind === 'O' && k.t > ps.tc - 3.5) ||
        this.contacts.some(k => k.t >= ps.tc - 1.2) ||
        this.toksIn(ps.tc - 3, t).some(k => k.ax === 'R' && k.raw >= 50) ||
        this.cur.some(k => k && k.ax === 'R' && k.raw >= 50)
      ) {
        this.cradleWait = null;
        return false;
      }
      c.next = t + 0.05;
      if (
        x.f.y >= c.peak - 0.45 ||
        (x.p.x - c.anchor.x) * dx + (x.p.z - c.anchor.z) * dz >= -0.3 ||
        (!ps.tight && this.backFrac(t - 0.35, t) <= 0.6) ||
        this.poleView(P, ps.tc - 0.3, t, 60) < 0.3 ||
        this.headingTurn(ps.tc - 0.8, t) >= 60 ||
        this.maxSideTilt(ps.t, t) >= Math.asin(0.7) * R2D
      )
        return false;
      this.cradleWait = null;
      this.cradleReady = ps;
      return true;
    }
    backFrac(a, b) {
      const W = this.fbIn(a, b).filter(x => Math.hypot(x.v.x, x.v.z) > 0.8);
      if (!W.length) return 0;
      return (
        W.filter(x => {
          const fh = Math.hypot(x.f.x, x.f.z) || 1,
            vh = Math.hypot(x.v.x, x.v.z);
          return (x.f.x * x.v.x + x.f.z * x.v.z) / (fh * vh) < -0.35;
        }).length / W.length
      );
    }
    trackFrac(a, b) {
      // best fraction of time any pole or obstacle stayed in the camera view
      const W = this.fbIn(a, b);
      if (!W.length) return 0;
      let best = 0;
      const pts = [
        ...this.poles.map(P => y => P.point(y)),
        ...this.world.objs
          .filter(o => o.obstacle)
          .map(o => {
            const m = mul(add(o.obstacle.a, o.obstacle.b), 0.5);
            return () => v3(m.x, o.obstacle.under, m.z);
          })
      ];
      for (const pt of pts) {
        let k = 0;
        for (const x of W) if (len(sub(pt(x.p.y), x.p)) < 8 && this.viewOf(x.p, x.up, x.f, pt(x.p.y)).ang < 40) k++;
        best = Math.max(best, k / W.length);
      }
      return best;
    }
    // a context trick's situation: null if not met, else what it claims
    reqOK(req, toks) {
      const t0 = toks[0].t0,
        t1 = toks[toks.length - 1].t1,
        now = this.time,
        out = { claims: [] };
      if (req.tap) {
        const tp = this.tapIn(req.tap, null, t0 - 0.2, t1 + 0.25);
        if (!tp) return null;
        out.claims.push(tp.id);
        out.tapRef = tp;
        out.obstacle = tp.name;
      }
      if (req.climbBefore && !this.fbIn(t0 - 1.5, t0 + 0.05).some(x => x.v.y > 1.5)) return null;
      if (req.flatGap || req.notFlatGap) {
        const want = req.flatGap || req.notFlatGap,
          g = this.crossLog.find(
            c =>
              c.kind === 'G' &&
              c.flat &&
              c.t >= t0 - 2.5 &&
              c.t <= t1 + 0.6 &&
              (want !== 'square' || c.sq) &&
              (want !== 'down' || (c.dir < 0 && c.t >= t0))
          );
        if (req.flatGap ? !g : g) return null;
        if (g && req.flatGap) out.obstacle = g.name;
        if (req.cube) {
          // Loop to Matty (owner, 2026-12-05, the site's text): fly THROUGH the cube first (a side opening beside this flat one,
          // within CUBE_IN before the half loop), and after coming down through the top leave backward through a side (waited for)
          const side = c => {
            if (c.kind !== 'G' || c.flat) return false;
            const o = this.world.objs.find(x => x.id === c.obj),
              G = this.world.objs.find(x => x.id === g.obj);
            return o && o.gap && G && G.gap && len(sub(o.gap.c, G.gap.c)) < CUBE_NEAR * Math.max(G.gap.hu, G.gap.hv || G.gap.hu) + 0.3;
          };
          if (!this.crossLog.some(c => c.t >= t0 - CUBE_IN && c.t < g.t && side(c))) return null;
          out.needAfter = { fn: c => c.t > g.t && side(c) && c.fwdDot < -0.2, t: g.t, by: g.t + CUBE_OUT };
        }
      }
      if (req.backAway) out.needBack = { t: t1, by: t1 + STALL_BACK, else: req.backAway, span: req.backSpan || 0.3 };
      if (req.nearTall) {
        const s0 = this.fbIn(t0 - 0.05, t0 + 0.05)[0];
        const nm = s0 && this.nearTall({ pos: s0.p }, req.nearTall === true ? 3 : req.nearTall);
        if (!nm) return null;
        out.obstacle = out.obstacle || nm;
        // a stall rewind rises beside the object and comes back down: it never passes over/under one (loops, jump ropes do)
        if (
          req.nearTall !== true &&
          this.crossLog.some(c => (c.kind === 'U' || c.kind === 'O') && c.t > t0 - 1.0 && c.t < Math.max(t1, now) + 0.1)
        )
          return null;
        if (req.stallIn && req.nearTall !== true) {
          // flip/roll at the stall: nearly in place, unlike a loop beside the object
          if (this.outsideStallRange(t0, t1)) return null;
        }
      }
      if (req.stallIn && !this.stalls.some(x => x.tApex >= t0 - 0.45 && x.tApex <= t1 + 0.45 && x.climb >= 1.0)) return null;
      if (req.rewindIn) {
        const rw = this.rewinds.find(x => x.t1 >= t0 - 0.3 && x.t0 <= t1 + 1.0 && !this.claimUsed.has(x.id));
        if (!rw) return null;
        out.claims.push(rw.id);
      }
      if (req.endBack && this.backFrac(now - 0.3, now) < 0.6) return null;
      if (req.track) {
        const yk = toks.find(k => k.ax === 'Y'),
          tk = this.iyTrack((yk ? yk.t0 : t0) - 0.1, (yk ? yk.t1 : t1) + 0.1);
        if (!tk) return null;
        out.obstacle = out.obstacle || tk.name;
      } // the yaw segment itself keeps it centred (not the air around it)
      if (
        req.segmented &&
        !toks.some(k => (k.segments || 1) >= 2 && (k.maxGap || 0) >= 0.2) &&
        !(toks.length >= 2 && toks[1].t0 - toks[0].t1 >= 0.2)
      )
        return null;
      return out;
    }
    // A later descent cannot undo travel already measured during the rotation.
    outsideStallRange(t0, t1) {
      const W = this.fbIn(t0, t1);
      if (W.length > 2) {
        const ext = k => Math.max(...W.map(x => x.p[k])) - Math.min(...W.map(x => x.p[k]));
        if (Math.hypot(ext('x'), ext('z')) > 1.6 || ext('y') > 1.6) return true;
      }
      return false;
    }
    reqPre(req, toks) {
      // could this situation still complete? (used to hold a simpler trick a little longer)
      const t0 = toks[0].t0,
        d = this.lastD;
      if (!d) return false;
      if (req.tap) {
        const w = this.nearWall(d);
        const ceil = this.world.prims.some(
          p =>
            p.aabb.min.y > d.pos.y &&
            p.aabb.min.y - d.pos.y < 0.7 &&
            d.pos.x > p.aabb.min.x &&
            d.pos.x < p.aabb.max.x &&
            d.pos.z > p.aabb.min.z &&
            d.pos.z < p.aabb.max.z
        );
        if (!((w && w.dist < 0.7) || ceil)) return false;
      }
      if (req.climbBefore && !this.fbIn(t0 - 1.5, t0 + 0.05).some(x => x.v.y > 1.5)) return false;
      if (req.flatGap && req.flatGap !== 'down' && !this.crossLog.some(c => c.kind === 'G' && c.flat && c.t >= t0 - 2.5)) return false;
      if (req.stallIn && !(this.vst.climb || this.stalls.some(x => x.tApex >= t0 - 0.45))) return false;
      if (req.segmented && !toks.some(k => (k.segments || 1) >= 2 && (k.maxGap || 0) >= 0.2)) return false; // a continuous flip can't become a segmented one
      if (req.rewindIn && !(this.hst.slowT != null || this.rewinds.some(x => x.t1 >= t0 - 0.3))) return false;
      if (req.endBack && Math.hypot(d.vel.x, d.vel.z) > 2.5 && this.backFrac(this.time - 0.2, this.time) < 0.2) return false;
      if (req.track && !this.trackTargets(d.pos, IYT_NEAR + 2).length) return false;
      return true;
    }
    toksIn(a, b) {
      return this.normalized().filter(x => x.t1 > a && x.t0 < b);
    }
    // A pass may stay open across several swings. Neither a paid swing
    // nor a previous arm can supply pitch or an early buzzer timestamp.
    scopeCradle(c, t) {
      const since = Math.max(this.cradleSince, this.paidCradleAt || 0);
      c.t0 = Math.max(c.t0, since);
      if (!since || since < this.fb[0]?.t) return true;
      const W = this.fbIn(since, t);
      let i = this.cradleEntry(W);
      if (i < 0) return false;
      while (i > 0) {
        const x = W[i - 1],
          v = Math.hypot(x.v.x, x.v.z);
        if (x.t <= since || W[i].t - x.t > 0.021 || x.f.x * x.v.x + x.f.z * x.v.z <= 0.35 * v * Math.hypot(x.f.x, x.f.z)) break;
        --i;
      }
      c.t0 = Math.max(c.t0, W[i].t);
      c.toks = c.toks.filter(k => k.t0 > since);
      // Only this approach can supply a rise and fall. Slow pitch is
      // observable even if no separate pitch token made it through.
      // The pilot can point down after starting forward. Measure the rise
      // from the lowest preceding pitch, never from the later recovery.
      let low = W[i].f.y, high = -Infinity;
      for (let j = i + 1; j < W.length; j++) {
        const y = W[j].f.y;
        low = Math.min(low, y);
        if (y - low > 0.7) high = Math.max(high, y);
      }
      const up = Number.isFinite(high);
      const pitch = this.toksIn(W[i].t, t).filter(k => k.ax === 'P' && k.t0 >= W[i].t);
      if (
        !(up || pitch.some(k => k.dir > 0 && k.raw >= 50)) ||
        !((up && high - W.at(-1).f.y > 0.45) || pitch.some(k => k.dir < 0 && k.raw >= 40))
      )
        return false;

      return true;
    }
    // A fast pass can leave the post far behind at the stall, and a climb before
    // the bank need not belong to the rewind. Only try this if the normal pass
    // failed. Lock one finite post from the approach and wait at most a second.
    sideLockObserve(rw) {
      if (rw.t0 - 1.1 < this.slSince || rw.t1 - rw.t0 > 0.5 || this.slPaid >= rw.t0 - 1 || !this.lastD.armed || this.lastD.crashed)
        return;
      if (this.maxSideTilt(rw.t0 - 0.85, rw.t1) < 55) return;
      const before = this.fbIn(rw.t0 - 1.1, rw.t0 - 0.1);
      if (before.length < 45) return;
      const left = Math.min(...before.map(x => x.p.x)) - 3,
        right = Math.max(...before.map(x => x.p.x)) + 3,
        near = Math.min(...before.map(x => x.p.z)) - 3,
        far = Math.max(...before.map(x => x.p.z)) + 3;
      const options = [];
      for (const P of this.poles) {
        if (P.y1 <= P.y0) continue;
        const a = P.point(P.y0),
          b = P.point(P.y1);
        if (Math.min(a.x, b.x) > right || Math.max(a.x, b.x) < left || Math.min(a.z, b.z) > far || Math.max(a.z, b.z) < near)
          continue;
        const axis = sub(b, a),
          len2 = dot(axis, axis);
        if (!len2) continue;
        let closest = 9, // squared distance to the segment, within three metres
          pass,
          approach = 0,
          farthest = 0;
        for (const x of before) {
          const v = sub(x.p, a),
            f = clamp(dot(v, axis) / len2, 0, 1),
            v2 = sub(v, mul(axis, f)),
            d = dot(v2, v2);
          if (d < closest) {
            closest = d;
            approach = farthest;
            pass = x.t;
          }
          farthest = Math.max(farthest, d);
        }
        // Starting beside a post and moving away is not a pass.
        if (pass == null || pass <= this.slPaid || Math.sqrt(approach) - Math.sqrt(closest) < 0.1) continue;
        const post = { P, a, axis, len2, pass, closest };
        let err = 0,
          seen = 0;
        for (const x of before) {
          const angle = this.slAngle(x, post);
          err += angle;
          if (angle < 60) seen++;
        }
        if (seen * 2 >= before.length) options.push({ ...post, err: err / before.length });
      }
      options.sort((a, b) => a.err - b.err);
      if (!options.length || (options[1] && options[1].err - options[0].err < 5)) return;
      this.slWait = { rw, post: options[0], rivals: options.slice(1) };
    }
    // Minimum camera angle to either end or an interior point of the post.
    // The stationary point of the cosine is the only interior candidate.
    slAngle(x, o) {
      const u = sub(o.a, x.p),
        cam = add(mul(x.f, Math.cos(this.camTilt * D2R)), mul(x.up, Math.sin(this.camTilt * D2R)));
      const d = dot(u, cam),
        k = dot(o.axis, cam),
        h = dot(u, u),
        v = dot(o.axis, u),
        f = (d * v - k * h) / (k * v - d * o.len2);
      const cos = t => (d + t * k) / Math.sqrt(Math.max(1e-10, h + 2 * t * v + t * t * o.len2));
      return Math.acos(clamp(Math.max(cos(0), cos(1), f > 0 && f < 1 ? cos(f) : -1), -1, 1)) * R2D;
    }
    sideLockExit(t) {
      const { rw, post, rivals } = this.slWait,
        a = rw.t0,
        now = this.fb[this.fb.length - 1];
      if (t - a > 1 || this.claimUsed.has(rw.id) || this.slPaid >= a - 1) {
        this.slWait = null;
        return false;
      }
      if (t - a < 0.25 || now.up.y <= 0.5 || Math.abs(cross(now.f, now.up).y) >= 0.5 || Math.hypot(now.v.x, now.v.z) < 1.5)
        return false;
      this.slWait = null;
      if (this.pend.some(p => p.tDone >= post.pass) || this.immelHold) return false;
      // Keep the original reversal time. Do not consume rotations from the exit.
      const start = a - 1,
        toks = this.toksIn(start, rw.t1).filter(k => k.t1 <= rw.t1 && k.t0 >= start);
      if (
        this.crossLog.some(c => (c.kind === 'O' || (c.kind === 'U' && c.upY < 0.3)) && c.t > start && c.t <= t) ||
        this.toksIn(start, t).some(x => x.ax === 'R' && x.raw >= 250)
      )
        return false;
      const buf = this.fbIn(a - 1.1, t);
      if (buf.some((x, i) => i && x.t - buf[i - 1].t > 0.05)) return false;
      // Require a real stall in 3D as well as a horizontal reversal.
      // A continuing dive can look stationary from above.
      const leg = (lo, hi) => {
        const w = buf.filter(x => x.t >= a + lo && x.t <= a + hi);
        if (w.length < 4) return null;
        let v = v3(),
          speed = 0;
        for (const x of w) {
          v = add(v, x.v);
          speed += len(x.v);
        }
        return { v: mul(v, 1 / w.length), speed: speed / w.length };
      };
      const entry = leg(-0.5, -0.2),
        slow = leg(-0.06, 0.06),
        exit = leg(0.15, 0.5);
      if (
        !entry ||
        !slow ||
        !exit ||
        slow.speed > 0.5 * Math.min(entry.speed, exit.speed) ||
        dot(entry.v, exit.v) >= -0.5 * len(entry.v) * len(exit.v)
      )
        return false;
      const A = entry.v,
        B = exit.v,
        horizontalIn = Math.hypot(A.x, A.z),
        horizontalOut = Math.hypot(B.x, B.z);
      // The approach can climb, but a mainly vertical stall is a different trick.
      if (
        horizontalIn < 1.5 ||
        horizontalOut < 1.2 ||
        Math.abs(A.y) >= horizontalIn ||
        Math.abs(B.y) >= horizontalOut ||
        A.x * B.x + A.z * B.z >= -0.5 * horizontalIn * horizontalOut
      )
        return false;
      // Allow a brief look away, but reject a sustained switch to another post.
      let last = post.pass,
        most = null,
        leader = null,
        leadTime = 0,
        thrMin = 1,
        thrMax = 0;
      for (const x of buf) {
        if (x.t >= a - 0.4 && x.t < a) thrMin = Math.min(thrMin, x.rc?.thr ?? 1);
        if (x.t >= a && x.t <= a + 0.4) thrMax = Math.max(thrMax, x.rc?.thr ?? 0);
        if (x.t < post.pass) continue;
        if (x.up.y < -0.15) return false;
        const angle = this.slAngle(x, post);
        if (angle < 60) last = x.t;
        if (x.t - last > 0.15) return false;
        let rival = null,
          best = Math.min(60, angle - 10);
        for (const o of rivals) {
          const b = this.slAngle(x, o);
          if (b < best) {
            best = b;
            rival = o;
          }
        }
        if (leader !== rival) {
          leader = rival;
          leadTime = x.t;
        }
        if (leader && x.t - leadTime > 0.15) return false;
        const bank = cross(x.f, x.up).y;
        if (x.t <= a + 0.06 && (!most || Math.abs(bank) > Math.abs(most.bank))) most = { x, bank };
      }
      if (!most || Math.abs(most.bank) < Math.sin(42 * D2R) || thrMax - thrMin < 0.025) return false;
      const pt = post.P.point(most.x.p.y),
        delta = sub(pt, most.x.p),
        u = most.x.up;
      if (delta.x * u.x + delta.z * u.z < 0.1 * Math.hypot(delta.x, delta.z)) return false;
      const stop = buf.find(x => x.t >= a),
        d = sub(stop.p, post.a),
        f = clamp(dot(d, post.axis) / post.len2, 0, 1);
      // Hold the same bank through the stall, then unwind on the way back.
      if (Math.sign(most.bank) * cross(stop.f, stop.up).y < 0.5) return false;
      if (len(sub(d, mul(post.axis, f))) - Math.sqrt(post.closest) < 0.1) return false;
      // Being upright again is insufficient. Integrate the incremental body
      // rotations that brought us here, with the sign of the approach bank.
      const holdFrom = Math.min(most.x.t - 0.12, a - 0.2);
      let pitchBack = 0,
        counterRoll = 0;
      for (let j = 1; j < buf.length; j++) {
        const x = buf[j - 1],
          y = buf[j];
        if (y.t < holdFrom) continue;
        const R = cross(x.f, x.up),
          T = cross(y.f, y.up);
        const dp = (dot(x.up, y.f) - dot(x.f, y.up)) * 0.5,
          dr = (dot(x.up, T) - dot(R, y.up)) * 0.5,
          dy = (dot(x.f, T) - dot(R, y.f)) * 0.5;
        const sin = Math.hypot(dp, dr, dy);
        const cos = (dot(x.f, y.f) + dot(x.up, y.up) + dot(R, T) - 1) * 0.5;
        if (cos <= 0) return false; // discontinuity or undersampled turn
        const k = sin > 1e-8 ? (R2D * Math.atan2(sin, cos)) / sin : R2D;
        if (y.t <= a) pitchBack += k * dp;
        if (y.t >= a && y.t >= most.x.t) counterRoll -= Math.sign(most.bank) * k * dr;
      }
      if (pitchBack < 5 || counterRoll < 12) return false;
      this.slReady = {
        name: 'Side-Lock Rewind',
        obstacle: post.P.name,
        toks,
        t0: start,
        tDone: rw.t1,
        slExit: t,
        claims: [rw.id],
        slRecovered: true
      };
      return true;
    }
    eventCands(t) {
      const out = [],
        fresh = this.newEv;
      this.newEv = [];
      const mk = o => {
        const c = { err: 0.1, clen: 2, draft: true, toks: [], ...o };
        c.t0 = c.t0 ?? (c.toks[0] ? c.toks[0].t0 : t);
        // A pass can remain open across several returns. Its original time
        // must not make another Cradle eligible before its own approach.
        if (c.name === 'Cradle' && !this.scopeCradle(c, t)) return;
        c.tDone = c.tDone ?? t;
        out.push(c);
      };
      // Inverted Yaw Spin as pilots really finish it (first labelled flight, 2026-11-17: called a Yaw Spin): half flip or roll
      // in, the spin upside-down, then back upright any way that works — often a quick tug and a slow pull-out that never
      // makes a clean 180 token. Entry + inverted spin + "is upright again within 2 s" is the trick; the textbook pattern
      // (with a crisp exit) still matches first when it is there.
      {
        const N = this.normalized(),
          ri = [...N].reverse().findIndex(k => k.ax === 'Y' && k.inv && k.raw >= 270 && k.raw <= 830),
          yi = ri < 0 ? -1 : N.length - 1 - ri,
          y = yi >= 0 ? N[yi] : null,
          e = y && yi > 0 ? N[yi - 1] : null;
        if (
          y &&
          e &&
          t - y.t1 < 2.0 &&
          t - y.t1 > 0.15 &&
          e.ax !== 'Y' &&
          e.raw >= 120 &&
          e.raw <= 260 &&
          y.t0 - e.t1 <= this.airAllowed(e.t1, y.t0) &&
          this.lastD &&
          this.lastD.up().y > UP_UPRIGHT &&
          !N.slice(yi + 1).some(k => k.raw >= 130) &&
          !this.claimUsed.has('iys' + y.t0.toFixed(2)) &&
          !this.orbiting()
        )
          mk({
            name: 'Inverted Yaw Spin',
            toks: N.slice(yi - 1),
            err: 0.3,
            gradeErr: (Math.abs(e.raw - 180) / 180 + Math.abs(y.raw - 360 * Math.max(1, Math.round(y.raw / 360))) / 360) / 2,
            clen: 0,
            draft: false,
            claims: ['iys' + y.t0.toFixed(2)],
            t0: e.t0,
            notes: ['loose exit']
          });
      }
      for (const tp of this.taps)
        if (!this.claimUsed.has(tp.id) && t - tp.t < 1.5 && tp.face === 'bottom' && tp.surface === 'wall' && tp.wallish)
          mk({
            name: 'Wall Tap',
            clen: 0.5,
            draft: false,
            t0: tp.t,
            tDone: tp.t,
            claims: [tp.id],
            tapRef: tp,
            obstacle: tp.name,
            holdIfSpin: true
          });
      for (const fc of this.faces)
        if (!this.claimUsed.has(fc.id))
          mk({ name: 'Face Punch', clen: 0.5, t0: fc.t, tDone: fc.t, claims: [fc.id], tapRef: fc, obstacle: 'the pilot', draft: false });
      if (this.cradleReady) {
        const ps = this.cradleReady;
        this.cradleReady = null;
        mk({ name: 'Cradle', obstacle: ps.name, toks: this.toksIn(ps.tc - 1.5, t), t0: ps.tc - 1, claims: [ps.id] });
      }
      if (fresh.includes('pass'))
        for (const ps of this.passes.filter(x => x.t === t && !this.claimUsed.has(x.id))) {
          const P = this.poles.find(p => p.id === ps.obj);
          // pilot feedback: pole tricks were hard to get. Passing close beside a pole puts the bit at your own height out at the
          // side of the picture, but you're still looking at the pole (above/below you): any part of it in view counts. And a
          // whip round the pole often reads as a heading swing (yaw) rather than roll, with a 30° camera.
          const vf = this.poleView(P, ps.tc - 0.3, t, 60);
          // heading from before the move began to now (this whip's own rotations; a slow cradle's can start up to 3 s back)
          const toks = this.toksIn(ps.tc - 1.5, t),
            turn = this.headingTurn(Math.min(ps.tc - 0.8, ...toks.map(k => k.t0 - 0.2)), t),
            tilt = this.maxTilt(ps.tc - 0.8, t);
          const turnC = this.headingTurn(Math.min(ps.tc - 0.8, ...this.toksIn(ps.tc - 3.0, t).map(k => k.t0 - 0.2)), t);
          const fbC = this.fbIn(ps.tc - 3.0, t),
            bankMax = fbC.length ? Math.max(...fbC.map(x => Math.abs(x.f.z * x.up.x - x.f.x * x.up.z))) : 0,
            nose0 = fbC.length ? fbC[0].f.y : 0,
            noseHi = fbC.length ? Math.max(...fbC.map(x => x.f.y)) - nose0 : 0,
            noseEnd = fbC.length ? fbC[fbC.length - 1].f.y - nose0 : 1; // relative to how it flew in (a tilted camera flies nose-down)
          // an upright cradle's pitch back is 60-80°, often slower than a token: the nose seen going high and coming back down counts too
          const pPlus = this.toksIn(ps.tc - 3.0, t).some(x => x.ax === 'P' && x.dir > 0 && x.raw >= 50) || noseHi > 0.7,
            pMinus = toks.some(x => x.ax === 'P' && x.dir < 0 && x.raw >= 40) || (noseHi > 0.7 && noseEnd < noseHi - 0.45); // a slow cradle's pitch back can start well before the pass back
          const rAny = toks.some(x => x.ax === 'R' && x.raw >= 60) || (turn >= 100 && tilt >= 50),
            bigR = toks.some(x => x.ax === 'R' && x.raw >= 150),
            back = this.backFrac(t - 0.35, t) > 0.6;
          // an over/under pass in the same moment belongs to an obstacle trick (Split-S, loops, Mattys), not a pole trick
          const obst = this.crossLog.some(c => c.kind === 'O' && c.t > ps.tc - 3.5 && c.t < t + 0.1); // (passing under a canopy or bar is fine)
          const bumped = this.contacts.some(c => c.t > ps.tc - 1.2 && c.t < t + 0.05); // knocked round by hitting something isn't a whip
          const pBack =
            toks.some(x => x.ax === 'P' && x.dir > 0 && x.raw >= 120) || this.cur.some(c => c && c.ax === 'P' && c.dir > 0 && c.raw >= 90); // a big pitch back (even one still going: a loop) is a snap/cradle/loop, not a whip
          // pilot: lots of ordinary movement round a pole was being called a Whiplash. It has to be the real thing: a close pass,
          // whipped right round (heading turns ~180) with the pole kept in view, coming out level and travelling backward away
          // from it — and the game now waits to see that it holds (the Watcher's check, 0.7 s later) before confirming.
          const levelOut = !!this.lastD && this.lastD.up().y > UP_UPRIGHT;
          const rewound = this.rewinds.some(r => r.t1 > ps.tc - 1.5 && r.t0 < t); // stopping and going back the way you came is a rewind, not a whip
          // owner, 2026-11-19: "Cradles and whiplashes are not inverted maneuvers": the quad never goes past upside-down-ish
          // (a whip's roll toward the pole may reach knife-edge; a cradle's pitch back keeps the nose up, the belly never skyward)
          const upright = this.minUpBetween(ps.tc - 2.0, t) > UP_NEVER;
          if (
            !obst &&
            !pBack &&
            !bumped &&
            !rewound &&
            ps.dmin < 2.0 &&
            vf >= 0.65 &&
            turn >= 135 &&
            back &&
            levelOut &&
            rAny &&
            (upright || this.pend.some(p => p.name === 'Whiplash' && p.poleObj === ps.obj && t - p.tDone < 5))
          ) {
            const prev = this.pend.find(p => p.name === 'Whiplash' && p.poleObj === ps.obj && t - p.tDone < 5);
            if (prev)
              mk({ name: 'Pole Dance', obstacle: ps.name, toks: this.toksIn(prev.t0, t), t0: prev.t0, claims: [...prev.claims, ps.id] });
            else
              mk({
                name: 'Whiplash',
                obstacle: ps.name,
                toks,
                t0: ps.tc - 1.0,
                claims: [ps.id],
                poleObj: ps.obj,
                holdNearPole: ps.obj,
                underObj: toks.some(x => x.ax === 'R' && x.raw >= 150 && (x.inv === true || x.inv > x.n * 0.5))
                  ? (
                      this.crossLog.find(
                        c =>
                          c.kind === 'U' &&
                          c.t > ps.tc - 2.6 &&
                          c.t <= t &&
                          (o => o && o.obstacle && !o.round)(this.world.objs.find(o => o.id === c.obj))
                      ) || {}
                    ).obj
                  : undefined
              }); /* rolled upside-down under a bar or frame (a whip stays the right way up; a tree's canopy over its own trunk does not count) */
          } else if (
            !obst &&
            upright &&
            bankMax < 0.7 &&
            vf >= 0.3 &&
            pPlus &&
            pMinus &&
            !bigR &&
            !this.toksIn(ps.tc - 3.0, t).some(x => x.ax === 'R' && x.raw >= 50) &&
            back &&
            turnC < 60 &&
            this.cradleClosing(fbC, P)
          ) {
            mk({ name: 'Cradle', obstacle: ps.name, toks, t0: ps.tc - 1.0, claims: [ps.id] });
            this.cradleWait = null;
          } else if ((!pPlus || !pMinus || !back) && !obst && upright && bankMax < 0.7 && vf >= 0.3 && turnC < 60 && !bigR && !bumped) {
            const arc = this.cradleArc(fbC, P, ps, t);
            if (arc && (!this.cradleWait || ps.dmin < this.cradleWait.ps.dmin)) this.cradleWait = arc;
          }
        }
      if (this.slReady) {
        if (!fresh.includes('rewind') && this.slReady.slExit === t) mk(this.slReady);
        this.slReady = null;
      }
      if (fresh.includes('rewind')) {
        this.slWait = null;
        const rw = this.rewinds[this.rewinds.length - 1];
        if (rw && !this.claimUsed.has(rw.id)) {
          const P = this.poles.find(p => Math.hypot(rw.p.x - p.x, rw.p.z - p.z) < 3);
          if (P) {
            const vf = this.poleView(P, rw.t0 - 1.2, rw.t1, 60);
            const toks = this.toksIn(rw.t0 - 1.5, rw.t1 + 0.2),
              side = this.maxSideTilt(rw.t0 - 1.2, rw.t1);
            const passed = this.crossLog.some(
              c => (c.kind === 'O' || (c.kind === 'U' && c.upY < 0.3)) && c.t > rw.t0 - 1.5 && c.t < rw.t1 + 0.1
            ); // Split-S etc. turn back too (upright under a tree canopy is fine)
            // flown flat: past it and back the way you came (a climb-and-fall-back is a stall rewind), with a quarter roll, not a full one
            const climbed = this.fbIn(rw.t0 - 2.5, rw.t1).some(x => x.v.y > 1.2),
              fullRoll = toks.some(x => x.ax === 'R' && x.raw >= 250);
            if (!passed && !climbed && !fullRoll && vf >= 0.45 && (toks.some(x => x.ax === 'R' && x.raw >= 60) || side >= 55))
              mk({ name: 'Side-Lock Rewind', obstacle: P.name, toks, t0: rw.t0 - 1.0, claims: [rw.id] });
          }
          if (!out.some(o => o.name === 'Side-Lock Rewind')) this.sideLockObserve(rw);
        }
      }
      return out;
    }
    // ---- 3D mode: tricks flown from inverted (owner, 2026-12-07: "let's try 1, but only when 3d mode is on").
    // With reversible motors a whoop can hold itself upside down, and every trick has a twin flown from there (an outside
    // loop round a bar with the belly to the middle, a roll from inverted to inverted). While 3D mode is on and the quad has
    // been HELD upside down (calm, in the air, `M3_HOLD` s), the detector is handed the quad turned half a turn about its
    // nose: up is down, pitch and yaw rates and sticks change sign, the camera's tilt too, and the throttle is the reversed
    // thrust. Every rule then reads the twin as the trick itself; the call carries `inv3d`. It goes back after `M3_HOLD` s
    // held upright. The frame only changes between moves (nothing pending, nothing turning).
    mirror3d(d, dt) {
      if (d.m3d !== undefined) this.mode3d = d.m3d; // the game's snapshots say whether 3D mode is on
      const M = this.m3 || (this.m3 = { on: false, tInv: 0, tUp: 0, rc: { thr: 0, roll: 0, pitch: 0, yaw: 0 } });
      if (!this.mode3d && !M.on) return null;
      const upY = d.up().y,
        calm = d.armed && !d.crashed && !d.contactThisStep && len(d.w) * R2D < M3_RATE;
      M.tInv = calm && upY < UP_BACK ? M.tInv + dt : 0;
      M.tUp = calm && upY > UP_UPRIGHT ? M.tUp + dt : 0;
      const want = this.mode3d && (M.on ? M.tUp < M3_HOLD : M.tInv >= M3_HOLD);
      if (want !== M.on && (!this.mode3d || !this.busy())) this.m3Switch(want);
      return M.on ? this.m3Of(d) : null;
    }
    m3Of(d) {
      const s = Object.create(d);
      s.q = qmul(d.q, M3_Q);
      s.w = v3(-d.w.x, -d.w.y, d.w.z);
      return s;
    }
    m3Switch(on) {
      const M = this.m3 || (this.m3 = { on: false, tInv: 0, tUp: 0, rc: { thr: 0, roll: 0, pitch: 0, yaw: 0 } });
      if (M.on === on) return;
      M.on = on;
      M.tInv = M.tUp = 0;
      // what is remembered is turned with it: how upright it was, the pitch and yaw turned so far, each pass's attitude
      for (const r of this.attLog || []) {
        r[1] = -r[1];
        r[4] = -r[4];
        r[5] = -r[5];
      }
      if (this.axRot) {
        this.axRot[1] = -this.axRot[1];
        this.axRot[2] = -this.axRot[2];
      }
      for (const c of this.crossLog || []) {
        if (c.upY !== undefined) c.upY = -c.upY;
        if (c.upMin !== undefined) c.upMin = -c.upMin;
        if (c.latS) c.latS = -c.latS;
      }
      this.cur = [null, null, null];
      for (const k of this.toks || []) k.usedUntil = Math.max(k.usedUntil || 0, k.t1); // rotations read in the other frame are not read again
    }
    get camTilt() {
      return this.m3 && this.m3.on ? -this._camTilt : this._camTilt;
    }
    set camTilt(v) {
      this._camTilt = v;
    }
    update(d, dt, rc) {
      {
        const m = this.mode3d || this.m3 || d.m3d !== undefined ? this.mirror3d(d, dt) : null;
        if (m) {
          d = m;
          if (rc) {
            const R = this.m3.rc;
            R.thr = Math.max(0, Math.min(1, (0.5 - (rc.thr ?? 0.5)) * 2));
            R.roll = rc.roll ?? 0;
            R.pitch = -(rc.pitch ?? 0);
            R.yaw = -(rc.yaw ?? 0);
            rc = R;
          }
        }
      }
      if (this.world.portals && this.lastD && Math.abs(d.pos.x-this.preTransitX)>50) {
        if (this.immelHold) this.immelFinish();
        if (this.pdHold) this.pdFinish();
        const elapsed = this.time, pending = this.out;
        this.resetMotion();
        this.time = elapsed;
        this.out = pending;
      }
      if (this.world.portals) this.preTransitX = d.pos.x;
      this.time += dt;
      this.lastD = d;
      if (rc) {
        const L = this.lastRc || (this.lastRc = { thr: 0, roll: 0, pitch: 0, yaw: 0 });
        L.thr = rc.thr ?? 0;
        L.roll = rc.roll ?? 0;
        L.pitch = rc.pitch ?? 0;
        L.yaw = rc.yaw ?? 0;
      } else this.lastRc = null; // one object, reused: this runs 1000 times a second
      const t = this.time,
        rates = d.pilotRates(),
        up = d.up(),
        trates = this.tokRates(d, rates);
      TOL_X = this.learned.tol;
      if (LIBRARY || WITNESS?.live) this.libTick(d, t, rates, dt);
      const firstNew = this.trackCrossings(d, t);
      const newCross = firstNew < this.crossLog.length;
      if (this.pdHold) {
        const h = this.pdHold;
        if (d.contactThisStep && d.armed && d.lastImpact >= BUMP_AFTER && t - h.ev.t <= BUMP_LATE) {
          h.ev.exec = 'BUMP';
          h.ev.clean = Math.min(h.ev.clean ?? 55, 55);
        }
        if (t >= h.until || !d.armed || d.crashed || d.contactThisStep || up.y < UP_NEVER) this.pdFinish();
      }
      if (this.immelHold) this.immelStep(d, firstNew);
      this.continuousDetectors(d, dt, t, rc, firstNew);
      if (d.contactThisStep && d.armed) this.contacts.push({ t, owner: d.contactOwner, impact: d.lastImpact, n: d.contactNormal, up });
      if (this.contacts.length && t - this.contacts[0].t >= 6) {
        let i = 0;
        while (i < this.contacts.length && t - this.contacts[i].t >= 6) i++;
        this.contacts.splice(0, i);
      }
      if (!d.armed || d.crashed) {
        this.slWait = this.slReady = null;
        this.slSince = t;
        this.paidCradleAt = this.cradleWait = this.cradleReady = null;
        this.cradleSince = t;
      }
      const ctxEv = this.sense(d, dt, t, rates, up);
      if (d.crashed && !this.crashSeen) {
        // finished tricks still count; anything mid-air is lost
        this.crashSeen = true;
        if (this.cv && this.cv.done && !this.cv.said) this.cubeViewSay(t, true); // a cube finished before the crash still counts
        for (const p of [...this.pend].sort((a, b) => a.t0 - b.t0)) if (p.tDone < t - 0.15) this.commit(p, t);
        this.pend = [];
        this.cur = [null, null, null];
        this.toks.forEach(k => (k.usedUntil = k.t1));
        this.live = null;
        this.orb = {};
        this.pushDebug({ t: +t.toFixed(2), toks: '', cross: '', result: ['Crash'], near: null });
        this.emit({ name: 'Crash', exec: 'CRASH', pts: 0, toks: [] });
        return;
      }
      if (!d.crashed) this.crashSeen = false;
      // attitude log for the revolution witness (see normalized): time, how upright, total rotation so far (any axis, degrees)
      // …and the signed rotation so far on each pilot axis (roll, pitch, yaw: the sweep witness needs which axis turned)
      {
        let H = this.attLog || (this.attLog = []),
          l = H[H.length - 1];
        if (l && t < l[0]) {
          H.length = 0;
          l = null;
        }
        this.totRot = (this.totRot || 0) + len(d.w) * R2D * dt;
        const A = this.axRot || (this.axRot = [0, 0, 0]);
        for (let i = 0; i < 3; i++) A[i] += (rates[i] || 0) * dt;
        // the turn about the camera's line of sight (owner, 2026-12-02: "where the drone is looking … vs its perceived angle"): with the
        // camera tilted up, a twist the pilot makes round what he sees reads on the gyro as roll and yaw together, and with the nose
        // pitching the split keeps moving; signed, so a net turn can be read off two samples. And how much roll + yaw turned in all.
        {
          const ct = Math.cos((this.camTilt || 0) * D2R),
            st = Math.sin((this.camTilt || 0) * D2R);
          this.viewRot = (this.viewRot || 0) + ((rates[0] || 0) * ct - (rates[2] || 0) * st) * dt;
          this.ryRot = (this.ryRot || 0) + Math.hypot(rates[0] || 0, rates[2] || 0) * dt;
        }
        if (!l || t - l[0] >= ATT_INTERVAL) {
          H.push([t, up.y, this.totRot, A[0], A[1], A[2], this.viewRot, this.ryRot]);
          if (H.length > 1100) H.splice(0, 100);
        }
        const C = this.crossLog;
        for (let i = C.length - 1; i >= 0 && t - C[i].t <= UP_WIN; i--) if (C[i].upMin != null && up.y < C[i].upMin) C[i].upMin = up.y;
      }
      let finished = false;
      const lowNear = Object.values(this.lowPass).reduce((m, c) => (c ? Math.max(m, c.t) : m), -99); // a pass set aside may still be a loop's bottom
      const loopCtx = t - lowNear < 4 || this.crossLog.some(c => t - c.t < 4);
      for (let k = 0; k < 3; k++) {
        const r = trates[k],
          ar = Math.abs(r),
          c = this.cur[k];
        if (c) {
          if (ar >= TOK_TH && Math.sign(r) === c.dir) {
            if (c.slow) {
              c.raw += c.slow;
              c.slow = 0;
              c.slowT = 0;
              c.slowCross = false;
            } // slow stretch rejoined: one rotation
            c.raw += ar * dt;
            c.t1 = t;
            c.low = 0;
            c.n++;
            if (up.y < UP_INV) c.inv++;
            c.off += (Math.abs(trates[(k + 1) % 3]) + Math.abs(trates[(k + 2) % 3])) * dt;
            c.rateSum += ar;
            c.rateSq += ar * ar;
            if (t - c.tl[c.tl.length - 1][0] >= 0.01) c.tl.push([t, c.raw]);
          } else if (ar >= TOK_TH) {
            this.finishTok(k);
            finished = true;
            this.startTok(k, r, t, up, dt);
          } else if (k === 1 && ar >= SLOW_TH && Math.sign(r) === c.dir && (c.slowT || 0) < SLOW_MAX && loopCtx) {
            // big floaty loops (demo: powerloop round a tall statue) pitch well under TOK_TH for seconds at a time:
            // keep the pitch token open while it keeps turning the same way near an obstacle
            c.slow = (c.slow || 0) + ar * dt;
            c.slowT = (c.slowT || 0) + dt;
            c.low = 0;
            if (newCross || lowNear === t) c.slowCross = true;
          } else {
            c.low += dt;
            if (c.low > TOK_END) {
              this.finishTok(k);
              finished = true;
            }
          }
        } else if (ar >= TOK_TH && d.armed) this.startTok(k, r, t, up, dt);
      }
      if (
        (this.cradleWait && this.cradleReturn(t)) ||
        (d.armed &&
          !d.crashed &&
          d.vel.x * d.vel.x + d.vel.z * d.vel.z <= 0.64 &&
          this.fb[this.fb.length - 1]?.t === t &&
          this.tightCradle(t)) ||
        finished ||
        ctxEv
      )
        this.trigger(t, false);
      if (newCross) this.trigger(t, true);
      // Loop monitor (pilot: "a system that monitors a loop"): while the pitch keeps turning, every full turn is looked at
      // as it completes. If the flight path looped round with it, smoothly, in clear air, that lap is a Powerloop there
      // and then; the rotation carries on and the next turn is judged on its own (loops flown back to back used to add up
      // to something that matched nothing). A lap broken by a hit or a hard change of motion is not counted.
      {
        const c = this.cur[1];
        if (c) {
          const total = c.raw + (c.slow || 0),
            turned = total - (c.lapBase || 0);
          if (turned >= 350) {
            c.lapBase = total;
            (c.laps = c.laps || []).push(t);
            this.trigger(t, false, c);
          }
        }
      }
      // tricks waiting on a situation (rewind, flying backward, …) get re-checked a few times a second
      if (this.pend.some(p => p.hold === HOLD_OBST) && t - this.lastRetrig > 0.1) {
        this.lastRetrig = t;
        this.trigger(t, false);
      }
      // an open Split S's pull just ended with the quad still drifting the old way: keep looking until the travel comes round
      else if (t - this.lastRetrig > 0.1 && this.splitWaiting(t)) {
        this.lastRetrig = t;
        this.trigger(t, false);
      }
      // an upside-down yaw spin just ended: keep looking for a little while to see the quad come back upright
      else if (t - this.lastRetrig > 0.1 && up.y > UP_UPRIGHT && this.toks.length) {
        const k = this.toks[this.toks.length - 1];
        if (
          k.usedUntil < k.t1 &&
          ((k.ax === 'Y' && k.raw > 250 && t - k.t1 < 2.0 && k.inv > k.n * 0.5 && up.y > UP_UPRIGHT) ||
            (k.ax !== 'Y' && k.raw >= 150 && k.raw < 312 && t - k.t1 < 0.6))
        ) {
          this.lastRetrig = t;
          this.trigger(t, false);
        }
      } // …or a roll/flip that read short finish its slow tail (revolution witness)
      if (this.pend.length)
        for (const p of [...this.pend].sort((a, b) => a.t0 - b.t0)) {
          if (t < p.deadline) continue;
          const spinning = !p.toks.length && p.part && this.cur.some(c => c && c.raw > 45);
          // a slow next segment still turning (pilot's rates, big floaty Mattys) keeps the wait open a bit longer
          const cap = this.cur.some(c => c && c.raw > 90 && c.t0 >= p.tDone - 0.1 && c.t0 - p.tDone < this.airOpen)
            ? HOLD_MAX + 1.4
            : HOLD_MAX;
          if (
            !p.lap &&
            t - p.tDone < cap &&
            (spinning || this.extendable(p) || (!p.loopEnd && p.spans.some(sp => this.cur.includes(sp.tok))))
          )
            continue;
          if (this.loopInProgress(p, t)) continue;
          if (t - p.tDone < PL_WAIT && this.loopBackComing(p)) continue; // a Powerloop's way back under comes after the loop has closed (big loops)
          if (t - p.tDone < 2.2 && this.powerRollComing(p)) continue; // the loop of a Power Roll still coming round to the pass back under
          if (t - p.tDone < TWIST_UNDER + 0.3 && this.twisterComing(p, t)) continue; // a Matty Twister's turn over the top: wait for the pass under
          if (t - p.tDone < SV_HOLD && this.splitViewComing(p)) continue; // the picture rolled upside down: a Split S may be under way
          if (t - p.tDone < HM_MAX + HM_WAIT && this.halfMattyComing(p)) continue; // the picture rolled upside down: a Half Matty may be under way
          if (t - p.tDone < JV_MAX + JV_AFTER && this.juicyViewComing(p)) continue; // the picture went over by a forward pitch: a Juicy Flick may be under way
          if (t - p.tDone < CV_MAX && this.cubeViewComing(p)) continue; // the picture went over by a pitch: a Rubik's Cube may be under way
          if (t - p.tDone < TV_HOLD && this.trippyViewComing(p)) continue; // the picture turning round its centre, looking up: a trippy may be under way
          if (
            p.name === 'Jump Rope' &&
            [...this.toks, ...this.cur.filter(Boolean)].some(k => k.ax === 'R' && k.raw >= 200 && k.t0 >= p.t0 - 0.5)
          ) {
            this.pend = this.pend.filter(x => x !== p);
            continue;
          } // a big roll came during the wait: a Double Dutch / Burrito / Side Loop, not a plain jump
          if (p.name === 'Jump Rope' && p.jr) {
            // the site: "reduce the throttle and … descend down the other side": it has to come down, upright; and while the quad
            // keeps yawing round the object a Cinnamon Roll may be under way
            const d = this.lastD,
              drop = () => (this.pend = this.pend.filter(x => x !== p));
            if (!d || d.crashed) {
              drop();
              continue;
            }
            if (p.jr.yaw) {
              if (t - p.jr.t < JR_SIDE) continue;
              if (!this.sideOn(p.jr.t, p.jr.t + JR_SIDE)) {
                drop();
                continue;
              }
            }
            const turned = Math.abs(this.yawBetween(p.jr.t, t).net);
            if (t - p.jr.t < JR_CIN && turned > 60 && this.nearObstacle(d, 4)) continue;
            if (turned > JR_TURN) {
              drop(); // it kept on round the object and no Cinnamon Roll came of it: circling, not a jump
              continue;
            }
            if (p.jr.y != null && !(d.pos.y < p.jr.y - JR_DOWN)) {
              if (t - p.jr.t >= JR_WAIT) drop();
              continue;
            }
            if (d.up().y < JR_UP || (this.jrLast != null && this.jrLastP !== p && Math.abs(p.jr.t - this.jrLast) < JR_AGAIN)) {
              drop();
              continue;
            }
            this.jrLast = p.jr.t;
            this.jrLastP = p;
          }
          if (p.needBack) {
            // Stall Flip / Stall 360 Rewind (owner, 2026-12-05, the site's text): after the flip or roll at the stall the quad flies
            // BACKWARD away. Waited for up to STALL_BACK; flying on forward, or nothing by then, makes it the plain Flip / Roll
            const nb = p.needBack,
              sp = nb.span || 0.3,
              a = Math.max(nb.t, t - Math.max(0.4, sp)),
              W = this.fbIn(a, t).filter(x => Math.hypot(x.v.x, x.v.z) > 0.8),
              bf = t - a >= sp && W.length >= 20 ? this.backFrac(a, t) : null;
            if (!(bf != null && bf >= 0.6)) {
              if (t < nb.by && !(bf != null && bf < 0.15 && W.every(x => Math.hypot(x.v.x, x.v.z) > 1.5))) continue;
              p.name = nb.else;
              p.draft = false;
              p.obstacle = undefined;
              p.claims = [];
              p.needBack = null;
            } else p.needBack = null;
          }
          if (p.needAfter) {
            // a Double Dutch that did not start from under the object must finish under it
            const na = p.needAfter;
            if (
              !this.crossLog.some(c =>
                na.fn ? na.fn(c) : c.obj === na.obj && c.kind === na.kind && c.t > na.t && (!na.side || c.latDot > 0.6)
              )
            ) {
              if (t >= na.by) this.pend = this.pend.filter(x => x !== p);
              continue;
            }
          }
          // went under something on the way in and came back under it on the way out: that is not a whip round a pole (pilot:
          // 'rollbacks' under the swing set were being called Whiplash)
          if (
            p.name === 'Whiplash' &&
            p.underObj != null &&
            this.crossLog.some(c => c.kind === 'U' && c.obj === p.underObj && c.t > p.tDone - 0.1)
          ) {
            this.pend = this.pend.filter(x => x !== p);
            continue;
          }
          if ((p.name === 'Whiplash' || p.name === 'Cradle') && this.minUpBetween(p.tDone, t) < UP_NEVER) {
            this.pend = this.pend.filter(x => x !== p);
            continue;
          } // turned upside-down before it was confirmed: not a whip / cradle (owner: never inverted)
          if (p.name === 'Whiplash' && p.underObj != null && t - p.tDone < 3.2) continue; // give the way back under a moment to happen
          if (
            p.name === 'Whiplash' &&
            t - p.tDone < 3.5 &&
            this.lastD &&
            !this.lastD.crashed &&
            (() => {
              const P = this.poles.find(q => q.id === p.poleObj);
              return P && Math.hypot(this.lastD.pos.x - P.x, this.lastD.pos.z - P.z) < 4.5;
            })()
          )
            continue; // the second whip of a Pole Dance may follow
          this.commit(p, t);
        }
      if (this.pdHold) {
        const q = this.passTr[this.pdHold.post];
        if (!this.pdApproaching(q)) this.pdFinish();
      }
      this.toks = this.toks.filter(k => t - k.t1 < 6);
    }
    startTok(k, r, t, up, dt) {
      this.cur[k] = {
        k,
        ax: 'RPY'[k],
        dir: Math.sign(r),
        raw: Math.abs(r) * dt,
        t0: t,
        t1: t,
        low: 0,
        n: 1,
        inv: up.y < UP_INV ? 1 : 0,
        off: 0,
        rateSum: Math.abs(r),
        rateSq: r * r,
        tl: [[t, 0]],
        usedUntil: -1e9
      };
    }
    finishTok(k) {
      const c = this.cur[k];
      this.cur[k] = null;
      if (!c) return;
      if (c.slow && c.slowCross) {
        c.raw += c.slow;
        c.t1 = this.time;
        c.tl.push([this.time, c.raw]);
      } // slow tail through a pass still counts
      if (c.raw < 45) return;
      this.toks.push(c);
    }
    // Only recover an uninterrupted revolution about the camera axis. A pause,
    // reversal, tumble or second bank must not complete a short Roll.
    continuedRoll(head, tail) {
      const gap = tail.t0 - head.t1;
      if (gap < 0 || gap >= 0.2 || this.crashSeen || this.contacts.some(c => c.t >= head.t0 && c.t <= tail.t1)) return 0;
      const start = this.attAt(head.t0), end = this.attAt(tail.t1);
      if (!start || !end || start[1] < UP_UPRIGHT || end[1] < UP_UPRIGHT) return 0;
      const turn = head.dir * (end[6] - start[6]);
      if (!(turn >= 330 && turn <= 390) || end[2] - start[2] > turn + 30) return 0;
      let low = 1, prev = end;
      for (let i = this.attLog.length - 1; i >= 0; i--) {
        const h = this.attLog[i];
        if (h[0] > end[0]) continue;
        if (h[0] < start[0]) break;
        if (prev[0] - h[0] > 0.05 || head.dir * (prev[6] - h[6]) < 0) return 0;
        low = Math.min(low, h[1]);
        prev = h;
      }
      return low < UP_INV && head.dir * (this.attAt(tail.t0)[6] - this.attAt(head.t1)[6]) > 0 ? turn : 0;
    }
    // unclaimed rotation as tidy tokens: trimmed to what's left, wobble removed, nested moves split out, pauses merged
    normalized(opts = {}) {
      const now = this.time;
      let L = [];
      const add = (src, t1) => {
        const t0 = Math.max(src.t0, src.usedUntil);
        if (t1 - t0 < 0.02) return;
        const raw = rawAt(src, t1) - rawAt(src, t0);
        if (raw < 45) return;
        const f = raw / Math.max(1, src.raw);
        L.push({
          ax: src.ax,
          dir: src.dir,
          k: src.k,
          t0,
          t1,
          raw,
          raw0: 0,
          base: src,
          n: Math.max(1, Math.round(src.n * f)),
          inv: Math.round(src.inv * f),
          off: src.off * f,
          rateSum: src.rateSum * f,
          rateSq: src.rateSq * f,
          spans: [{ tok: src, a: t0, b: t1 }]
        });
      };
      for (const k of this.toks) if (now - k.t1 < TOK_WINDOW && k.t1 - k.usedUntil > 0.03) add(k, k.t1);
      if (opts.partial) for (const c of this.cur) if (c && c.raw >= 45) add(c, now);
      L.sort((a, b) => a.t0 - b.t0);
      // A roll flown round the camera's line of sight (owner, 2026-12-08, birdy on a 47 deg camera): with the camera tilted up, a roll the
      // pilot makes round what he sees reads on the gyro as roll plus a yaw the other way at the same time (his labelled Rolls: R 330-405
      // with Y 125-135 riding along; a pure roll round a 47 deg camera's line is R 0.68 and Y 0.73 of it). Such a yaw, overlapping the
      // roll, centred with it and no bigger than the camera tilt can explain, is part of the roll: one roll of R cos tilt + Y sin tilt (the
      // turn round the camera's line of sight; never less than R alone),
      // over both spans (so both are used up together). Done before the nesting cut below (his blended Rubik's Cubes, same day).
      {
        const tilt = this.camTilt || 0,
          tn = Math.tan(Math.abs(tilt) * D2R),
          cap = 0.15 + 1.1 * tn * tn,
          sg = tilt < 0 ? -1 : 1;
        if (Math.abs(tilt) >= CAM_ROLL_TILT)
          for (const a of L.filter(x => x.ax === 'Y')) {
            const b = L.find(
              b =>
                b.ax === 'R' &&
                !b.camFold &&
                b.raw >= 150 &&
                a.dir === -b.dir * sg &&
                a.raw <= b.raw * cap &&
                Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0) >= 0.7 * Math.min(a.t1 - a.t0, b.t1 - b.t0) &&
                Math.abs((a.t0 + a.t1) / 2 - (b.t0 + b.t1) / 2) <= 0.35 * Math.max(a.t1 - a.t0, b.t1 - b.t0) // its middle in the roll's middle (a Vanny Roll's yaws are at its ends)
            );
            if (!b) continue;
            const m = {
              ...b,
              raw: Math.max(b.raw, b.raw * Math.cos(tilt * D2R) + a.raw * Math.sin(Math.abs(tilt) * D2R)), // the turn round the camera's line
              t0: Math.min(a.t0, b.t0),
              t1: Math.max(a.t1, b.t1),
              n: Math.max(a.n, b.n),
              inv: Math.max(a.inv, b.inv),
              off: b.off + a.off,
              offBody: b.off + a.off,
              rateSum: b.rateSum,
              rateSq: b.rateSq,
              base: null,
              camFold: true,
              spans: [...b.spans, ...a.spans]
            };
            L = L.filter(x => x !== a && x !== b).concat([m]);
          }
        L.sort((a, b) => a.t0 - b.t0);
      }
      L = L.filter(
        a => !(a.raw < 120 && L.some(b => b !== a && b.raw > 2 * a.raw && b.ax !== a.ax && a.t0 >= b.t0 - 0.03 && a.t1 <= b.t1 + 0.03))
      );
      for (let guard = 0; guard < 4; guard++) {
        // nested: e.g. the roll inside a Power Roll's loop
        const nest = (a, b) =>
          b !== a &&
          b.ax !== a.ax &&
          b.raw >= 150 &&
          b.t0 > a.t0 + 0.04 &&
          b.t1 < a.t1 - 0.04 &&
          !(a.ax === 'R' && b.ax === 'P' && a.t1 - b.t1 < 0.15 && b.t0 - a.t0 > 0.3); // a flip out blended into a roll's last moments is the next move, not inside it (birdy's Rubik's Cubes)
        const A = L.find(a => L.some(b => nest(a, b)));
        if (!A) break;
        const B = L.find(b => nest(A, b));
        const p1 = sliceTok(A, A.t0, B.t0),
          p2 = sliceTok(A, B.t1, A.t1);
        const during = A.raw - p1.raw - p2.raw;
        p1.off = Math.max(0, p1.off - (B.raw * p1.raw) / A.raw);
        p2.off = Math.max(0, p2.off - (B.raw * p2.raw) / A.raw);
        L = L.filter(x => x !== A)
          .concat([p1, p2].filter(x => x.raw >= 45))
          .sort((a, b) => a.t0 - b.t0);
        B.off += Math.max(0, during) * 0;
      }
      // A slowing camera roll can dip below the rate threshold and restart
      // with a small continuation. Check that pair before removing small inputs.
      for (let i = 1; i < L.length; i++) {
        const tail = L[i], head = L[i - 1];
        if (tail.ax !== 'R' || tail.raw >= 60 || !head.camFold || head.raw >= 310 || head.dir !== tail.dir) continue;
        const turn = this.continuedRoll(head, tail);
        if (!turn) continue;
        head.rollFinish = {
          ...head, raw: turn, deg: 360, t1: tail.t1, n: head.n + tail.n,
          inv: head.inv + tail.inv > (head.n + tail.n) * 0.5, offRatio: (head.off + tail.off) / turn,
          off: head.off + tail.off, rateSum: head.rateSum + tail.rateSum, rateSq: head.rateSq + tail.rateSq,
          spans: [...head.spans, ...tail.spans]
        };
      }
      L = L.filter(a => a.raw >= 60);
      // A half roll (or half flip) flown with some of the other axis mixed in is still one move: with a steep camera the
      // pilot rolls inverted AND tips the nose to keep the view level, which shows up as a small pitch (roll) rotation
      // inside the big one. Fold it in (pilot: inverted yaw spins weren't found at other camera angles).
      L = L.filter(
        a =>
          !(
            a.raw < 100 &&
            L.some(
              b =>
                b !== a &&
                b.ax !== 'Y' &&
                b.ax !== a.ax &&
                b.raw >= 140 &&
                Math.min(a.t1, b.t1) - Math.max(a.t0, b.t0) >= 0.7 * (a.t1 - a.t0)
            )
          )
      );
      if (opts.splitAt) {
        // cut at loop boundaries (upright pass under an obstacle mid-rotation)
        for (const tc of opts.splitAt) {
          const i = L.findIndex(a => a.ax === 'P' && tc > a.t0 + 0.15 && tc < a.t1 - 0.15);
          if (i >= 0) {
            const A = L[i];
            L.splice(i, 1, sliceTok(A, A.t0, tc), sliceTok(A, tc, A.t1));
          }
        }
      }
      const out = [];
      for (const a of L) {
        const l = out[out.length - 1],
          gap = l ? a.t0 - l.t1 : 99;
        const floatOver =
          l &&
          gap < 1.3 &&
          this.crossLog.some(c =>
            c.kind === 'O' && c.t > l.t1 - 0.25 && c.t < a.t0 + 0.25 &&
            // Only separate a full Roll (the normal 360 +/- 50 range). Keep partial
            // reversals and genuine floats intact, even when a Barani came first.
            !(a.ax === 'R' && l.t1 <= c.baraniEnd && c.baraniEnd <= a.t0 && Math.abs(a.raw - 360) <= 50)
          ) &&
          ![...this.toks, ...this.cur.filter(Boolean)].some(
            x => x.ax !== a.ax && x.raw >= 150 && x.t0 >= l.t1 - 0.05 && x.t1 <= a.t0 + 0.05
          ); // a yaw/roll at the peak (claimed or not) is its own token   // throttle-cut float over the top of a loop
        const segPause =
          !floatOver &&
          a.ax !== 'Y' &&
          gap >= SEG_GAP &&
          Math.abs(l?.raw - 180) < 55 &&
          Math.abs(a.raw - 180) < 55 &&
          this.sweptBetween(l.t1, a.t0) / gap < 55; // a real segment pause is nearly still (demo 13–35°/s); a floaty loop top keeps turning   // 180 · pause · 180 = Segmented, keep apart
        if (
          l &&
          l.ax === a.ax &&
          l.dir === a.dir &&
          !l.cut &&
          !segPause &&
          (gap < 0.2 ||
            (gap < 0.42 && l.raw + a.raw < 420) ||
            (gap < SEG_GAP && a.ax !== 'Y' && Math.abs(l.raw - 180) < 55 && Math.abs(a.raw - 180) < 55) || // two halves with a pause too short for Segmented: one sloppy flip / roll
            floatOver) &&
          !(opts.splitAt && opts.splitAt.some(tc => Math.abs(tc - a.t0) < 0.02))
        ) {
          const fl = floatOver && a.ax === 'P' ? this.sweptBetween(l.t1, a.t0) : 0; // slow float over the top: still rotation
          out[out.length - 1] = {
            ...l,
            raw: l.raw + a.raw + fl,
            t1: a.t1,
            n: l.n + a.n,
            inv: l.inv + a.inv,
            off: l.off + a.off,
            rateSum: l.rateSum + a.rateSum,
            rateSq: l.rateSq + a.rateSq,
            maxGap: fl || floatOver ? l.maxGap || 0 : Math.max(l.maxGap || 0, gap),
            segments: (l.segments || 1) + (floatOver ? 0 : 1),
            floated: floatOver || l.floated,
            spans: [...l.spans, ...a.spans],
            base: null
          };
        } else out.push({ ...a, maxGap: a.maxGap || 0, segments: 1 });
      }
      // Revolution witness (first shared flights, 2026-11: a quarter of real rolls and flips measured 200–310° and were
      // dropped). One axis of the gyro under-reads a real roll: the camera tilt moves part of it onto yaw, the stick is
      // rarely dead straight, and the slow start and finish fall under the token threshold. The attitude does not care:
      // upright → upside-down → upright again with about one turn of total rotation, most of it on this axis, IS the
      // full roll or flip. Count it as one (the off-axis part still makes it sloppy), and fold in what rode along.
      let fused = out;
      for (const t of out) {
        if (t.ax === 'Y' || t.raw < 195 - this.learned.rev || t.raw >= 312 || !this.attLog) continue;
        const H = this.attLog;
        let u0 = -1,
          uMin = 1,
          u1 = -1,
          r0 = null,
          r1 = null;
        // …but not when another axis shares or carries on the turn (half roll then pull through = a Split-S; half flip blended into a half roll = a Juicy Flick)
        if (
          [...this.toks, ...this.cur.filter(Boolean)].some(
            o => o.ax !== t.ax && o.ax !== 'Y' && o.raw >= 110 && o.t0 < t.t1 + 0.1 && o.t1 > t.t0 - 0.3
          )
        )
          continue;
        for (const h of H) {
          if (h[0] < t.t0 - 0.2) continue;
          if (h[0] > t.t1 + 0.2) break;
          if (r0 === null) r0 = h[2];
          r1 = h[2];
          if (h[0] <= t.t0 + 0.05) u0 = Math.max(u0, h[1]);
          if (h[0] >= t.t0 && h[0] <= t.t1) uMin = Math.min(uMin, h[1]);
          if (h[0] >= t.t1 - 0.05) u1 = Math.max(u1, h[1]);
        }
        const tot = (r1 ?? 0) - (r0 ?? 0);
        if (u0 >= UP_UPRIGHT && uMin <= UP_INV && u1 >= UP_UPRIGHT && tot >= 262 && tot <= 450 && t.raw >= 0.6 * tot) {
          t.rev = true;
          t.off += Math.max(0, 330 - t.raw) * 0.5;
          t.raw = Math.max(t.raw, 322);
          fused = fused.filter(
            o => o === t || o.ax === t.ax || o.raw >= 170 || Math.min(o.t1, t.t1 + 0.3) - Math.max(o.t0, t.t0 - 0.3) < 0.5 * (o.t1 - o.t0)
          );
        }
      }
      // Sweep witness (owner, 2026-11-18: big sweeping Mattys in open air, each climbing ~12 m over 3-4 s at 100-160 °/s, did
      // not count; "can the game accommodate bigger / sweeping movements like a big sweeping half matty?"). The slow parts of a
      // big sweep fall under the token threshold, so the measured flip is only 100-200° of it, and the revolution witness
      // above only looks inside the token. This one looks up to SWEEP_LOOK s either side: upright → upside-down → upright
      // again, one turn in total (from the attitude log), most of it on this token's axis, nothing else rolling or flipping
      // in between: the whole sweep is one full flip / roll (rev, sweep; sloppy for the off-axis part; same-axis pieces of
      // the same sweep fold into it).
      for (const t of fused) {
        if (t.rev || (t.ax !== 'R' && t.ax !== 'P') || t.raw < 100 || t.raw >= 312 || !this.attLog) continue;
        const H = this.attLog,
          ai = t.ax === 'R' ? 3 : 4;
        let i0 = -1,
          i1 = -1,
          uMin = 1;
        for (let i = H.length - 1; i >= 0; i--) {
          const h = H[i];
          if (h[0] > t.t0) continue;
          if (h[0] < t.t0 - SWEEP_LOOK) break;
          if (h[1] >= 0.45) {
            i0 = i;
            break;
          }
        }
        for (let i = 0; i < H.length; i++) {
          const h = H[i];
          if (h[0] < t.t1) continue;
          if (h[0] > t.t1 + SWEEP_LOOK) break;
          if (h[1] >= 0.45) {
            i1 = i;
            break;
          }
        }
        if (i0 < 0 || i1 < 0) continue;
        while (i0 > 0 && H[i0][1] < 0.97 && H[i0 - 1][1] >= H[i0][1] - 0.002 && t.t0 - H[i0 - 1][0] <= SWEEP_LOOK) i0--; // out to the most upright moment either side
        while (i1 < H.length - 1 && H[i1][1] < 0.97 && H[i1 + 1][1] >= H[i1][1] - 0.002 && H[i1 + 1][0] - t.t1 <= SWEEP_LOOK) i1++;
        if (H[i1][0] - H[i0][0] > 7) continue;
        for (let i = i0; i <= i1; i++) uMin = Math.min(uMin, H[i][1]);
        const ts = H[i0][0],
          te = H[i1][0],
          tot = H[i1][2] - H[i0][2],
          onAx = Math.abs(H[i1][ai] - H[i0][ai]);
        if (uMin > UP_INV || onAx < 262 || onAx > 450 || onAx < 0.6 * tot) continue;
        // The attitude history outlives the candidate window. Do not promote
        // a pitch tail to a new flip by borrowing a substantial earlier
        // pitch that just expired. Slow, continuous sweeps still qualify.
        if (t.ax === 'P' && this.toks.some(k =>
          k.ax === 'P' && k.dir === t.dir && k.t1 > ts && k.t1 < t.t0 &&
          now - k.t1 >= TOK_WINDOW && k.raw - rawAt(k, ts) >= 100
        )) continue;
        if (
          [...this.toks, ...this.cur.filter(Boolean)].some(
            o => o !== t && o.ax !== t.ax && o.ax !== 'Y' && o.raw >= 110 && o.t0 < te && o.t1 > ts
          )
        )
          continue; // a Split-S or a Juicy Flick shares the turn
        // a sweep keeps turning: a stop in the middle (under 40 °/s for over 0.2 s, away from the slow ends) is a Segmented Flip / Roll
        {
          let still = 0,
            worst = 0;
          const m0 = ts + 0.15 * (te - ts),
            m1 = te - 0.15 * (te - ts);
          for (let i = i0 + 1; i <= i1; i++) {
            const h = H[i],
              g = H[i - 1],
              dtt = h[0] - g[0];
            if (h[0] < m0 || h[0] > m1 || dtt <= 0) {
              still = 0;
              continue;
            }
            if (Math.abs(h[ai] - g[ai]) / dtt < 40) {
              still += dtt;
              worst = Math.max(worst, still);
            } else still = 0;
          }
          if (worst > 0.2) continue;
        }
        // …and two clear halves on this axis with a gap between them are one too (a demo's pause is short and noisy)
        if (out.some(o => o !== t && o.ax === t.ax && o.raw >= 140 && o.t0 < te && o.t1 > ts) && t.raw >= 140) continue;
        t.rev = true;
        t.sweep = true;
        t.off += Math.max(0, 330 - t.raw) * 0.5;
        t.raw = Math.max(t.raw, 322);
        t.t0 = Math.min(t.t0, ts);
        t.t1 = Math.max(t.t1, te);
        fused = fused.filter(o => o === t || o.ax !== t.ax || o.t0 < ts - 0.05 || o.t1 > te + 0.05);
      }
      // Over-read witness (owner, 2026-12-08, birdy's back-and-forth rolls on a 47 deg camera): a roll or flip that comes round past
      // level and keeps going a little (the next one starts from that bank) reads 410-480. Upright (within ~70 deg) at both ends and
      // upside-down in the middle, it is one full turn (sloppy), not nothing.
      if (this.attLog)
        for (const t of fused) {
          if ((t.ax !== 'R' && t.ax !== 'P') || t.raw <= 410 || t.raw > 480 || t.rev) continue;
          let u0 = -1,
            u1 = -1,
            uMin = 1;
          for (const h of this.attLog) {
            if (h[0] < t.t0 - 0.05) continue;
            if (h[0] > t.t1 + 0.05) break;
            if (h[0] <= t.t0 + 0.05) u0 = Math.max(u0, h[1]);
            if (h[0] >= t.t1 - 0.05) u1 = Math.max(u1, h[1]);
            uMin = Math.min(uMin, h[1]);
          }
          if (u0 < 0.3 || u1 < 0.3 || uMin > UP_INV) continue;
          t.off += t.raw - 405;
          t.raw = 405;
          t.over = true;
        }
      if (fused !== out) {
        const keep = fused.slice();
        out.length = 0;
        out.push(...keep);
      }
      for (const t of out) {
        t.deg = Math.max(90, Math.round(t.raw / 90) * 90);
        t.inv = t.inv > t.n * 0.5;
        t.offRatio = t.off / Math.max(1, t.raw);
      }
      return out;
    }
    crossWindow(t0) {
      return this.crossLog.filter(c => c.t >= t0 - 2.2 - this.learned.crossBack && !c.used);
    }
    nearAny() {
      const d = this.lastD;
      return !!d && (this.nearObstacle(d, 3) || this.crossLog.some(c => this.time - c.t < 3));
    }
    // Integrated body pitch at an exact instant. A missing or sparse approach
    // trace cannot distinguish a pull-up from a turn after levelling out.
    approachPitchAt(t) {
      const h = this.attLog;
      if (!h) return NaN;
      const i = h.findIndex(row => row[0] >= t);
      if (i < 1) return NaN;
      const a = h[i - 1], b = h[i], dt = b[0] - a[0];
      if (!(dt > 0 && dt <= 0.035)) return NaN;
      return a[4] + (b[4] - a[4]) * ((t - a[0]) / dt);
    }
    // Banking inside an inverted yaw can make the final two rotations
    // look like a Half Mavvy. Recheck the approach on the same passes.
    baraniApproach(N, half) {
      const [up, yaw, roll, out] = N.slice(-4);
      if (!out || up.ax !== 'P' || yaw.ax !== 'Y' || roll.ax !== 'R' || out.ax !== 'P') return half;
      if (half.toks[0] !== roll || half.toks[1] !== out || !yaw.inv || !roll.inv ||
          yaw.t0 > roll.t0 || yaw.t1 < roll.t1) return half;
      const [entry, over, back] = half.part;
      if (!back || entry.kind !== 'U' || over.kind !== 'O' || back.kind !== 'U' ||
          entry.obj !== over.obj || entry.obj !== back.obj || !(entry.t < yaw.t0 && yaw.t0 < over.t)) return half;
      const pitch = this.approachPitchAt(yaw.t0) - this.approachPitchAt(entry.t);
      if (!Number.isFinite(pitch) || pitch < 90) return half;
      const full = this.matchObstacle([up, yaw, out], this.crossWindow(up.t0));
      if (full?.name !== 'Barani' || full.toks.length !== 3 ||
          full.part.at(-2) !== over || full.part.at(-1) !== back) return half;
      // The full reading supplies the name and grade. Keep the original
      // movement boundaries so the bank cannot join a later Roll and the
      // detector waits the same amount of time for a longer exit sequence.
      full.consumeToks = half.toks;
      return full;
    }
    candidates(N, obstOnly) {
      const out = [];
      {
        const ob = this.matchObstacle([], this.crossWindow(this.time - 1.0));
        if (ob && this.time - ob.ct1 < 0.03) {
          ob.claims = ob.part.map(c => 'x' + c.t.toFixed(3));
          ob.t0 = ob.part[0].t;
          ob.draft = true;
          out.push(ob);
        }
      }
      for (let k = 1; k <= Math.min(4, N.length); k++) {
        const suf = N.slice(-k);
        if (!obstOnly) {
          if (
            k === 2 &&
            !this.orbiting() &&
            suf[0].ax === suf[1].ax &&
            suf[0].dir === suf[1].dir &&
            suf[0].ax !== 'Y' &&
            Math.abs(suf[0].raw - 180) < 55 &&
            Math.abs(suf[1].raw - 180) < 55
          ) {
            const gap = suf[1].t0 - suf[0].t1;
            if (gap >= SEG_GAP && gap < 1.6 && this.sweptBetween(suf[0].t1, suf[1].t0) / gap < 55)
              out.push({ name: 'Segmented Flips/Rolls', toks: suf, err: 0.05, segmentedOK: true, clen: 0 });
          }
          // open-air tricks are snappy: a slow carving turn that adds up to 360° is not a trick
          // demo yaws (Vanny) measured down to ~266°/s; at the pilot's own rates a yaw inside a sequence can be slower (a lone slow yaw is just a turn)
          const fast = suf.every(x => x.rateSum / x.n >= this.minRate(x.ax, x.ax === 'Y' ? (suf.length > 1 ? 160 : 220) : 180));
          const orbit = this.orbiting();
          const airOK = suf.every((x, i) => !i || x.t0 - suf[i - 1].t1 <= this.airAllowed(suf[i - 1].t1, x.t0));
          if (fast && !orbit && airOK)
            for (const tr of OPEN_TRICKS) {
              if (tr.name === 'Yaw Spin' && suf[0].inv) continue;
              // Offer the extended reading only to a standalone Roll. Obstacle and
              // combination rules must see the original unmodified rotations.
              const finish = k === 1 && tr.name === 'Roll' && suf[0].rollFinish;
              const reading = finish && finish.t1 > suf[0].t1 && suf[0].raw < 310 &&
                finish.rateSum / finish.n >= this.minRate('R', 180) ? [finish] : suf;
              /* a yaw spin flown upside-down is the Inverted Yaw Spin's middle, never the beginner trick */ if (
                this.vetoedFor(tr.name, suf[0].t0) ||
                !this.watcher.pre(tr.name, { toks: reading })
              )
                continue;
              for (const pp of tr.parsed) {
                const m = matchTokens(pp, reading);
                if (m) {
                  out.push({ name: tr.name, toks: reading, err: m.err, clen: 0 });
                  break;
                }
              }
            }
          if (!orbit) {
            const ol = this.matchOpenLoop(suf) || this.matchOpenSplit(suf);
            if (ol) out.push(ol);
          }
          if (!orbit)
            for (const tr of CONTEXT_TRICKS)
              for (const pp of tr.parsed) {
                const m = matchTokens(pp, suf);
                if (!m) continue;
                const ok = this.reqOK(tr.req, suf);
                if (!ok) continue;
                if (this.vetoedFor(tr.name, suf[0].t0) || !this.watcher.pre(tr.name, { toks: suf, obj: ok.obj })) continue;
                out.push({
                  name: tr.name,
                  toks: suf,
                  err: m.err,
                  clen: 1,
                  claims: ok.claims,
                  tapRef: ok.tapRef,
                  obstacle: ok.obstacle,
                  draft: tr.draft,
                  needAfter: ok.needAfter,
                  needBack: ok.needBack
                });
                break;
              }
        }
        let ob = this.matchObstacle(suf, this.crossWindow(suf[0].t0));
        if (ob?.name === 'Half Mavvy' && ob.ct1 >= suf[0].t0 - 0.15) ob = this.baraniApproach(N, ob);
        const def = ob && OBSTACLE_TRICKS.find(x => x.name === ob.name);
        if (ob && (ob.ct1 >= suf[0].t0 - 0.15 || (def && def.passFirst && ob.ct1 >= suf[0].t0 - 1.0))) {
          // passFirst: the pass, some air, then the rotation
          if (def && def.draft) ob.draft = true;
          if (ob.part) ob.claims = ob.part.map(c => 'x' + c.t.toFixed(3));
          if (def && def.tap) {
            const tp = this.tapIn(def.tap, ob.obj, suf[0].t0 - 0.4, ob.ct1 + 0.15);
            if (tp) {
              ob.claims = [tp.id];
              ob.tapRef = tp;
            }
          }
          out.push(ob);
        }
      }
      return out;
    }
    trigger(t, byCross, lapTok) {
      const variants = lapTok
        ? [{ N: this.normalized({ partial: true, splitAt: lapTok.laps.slice(0, -1) }), obstOnly: false }]
        : [{ N: this.normalized(), obstOnly: false }];
      if (byCross) variants.push({ N: this.normalized({ partial: true }), obstOnly: true });
      const ups = this.crossLog.filter(c => c.kind === 'U' && !c.used && c.upY > UP_UPRIGHT && t - c.t < 4).map(c => c.t);
      if (ups.length) variants.push({ N: this.normalized({ partial: byCross, splitAt: ups }), obstOnly: true });
      let best = null;
      const knocked = c =>
        c.toks.length &&
        !c.tapRef &&
        this.contacts.some(x => !x.tap && x.impact > 0.8 && x.t >= c.toks[0].t0 - 0.3 && x.t <= c.toks[0].t0 + 0.15);
      const pool = [];
      for (const v of variants) pool.push(...this.candidates(v.N, v.obstOnly));
      if (lapTok) {
        const keep = pool.filter(c => c.openAir && c.name === 'Powerloop' && c.toks.length === 1 && c.toks[0].ax === 'P');
        pool.length = 0;
        pool.push(...keep.map(c => ({ ...c, lap: true })));
      } // mid-rotation only a plain, clean open loop is decided early
      else pool.push(...this.eventCands(t));
      for (const c of pool) if (!c.slRecovered && !knocked(c) && better(c, best)) best = c;
      // Recovery is a fallback. A normal movement always has priority.
      if (!best) best = pool.find(c => c.slRecovered && !knocked(c));
      if (!best) return;
      // A pending Immelmann can win again at every trigger until the next Roll has
      // disappeared from the candidate list. Only reconsider a separate, opposite
      // roll after the entire move. Keep normal ranking, holds and vetoes.
      if (best.name === 'Immelmann') {
        const start = best.t0 ?? best.toks[0]?.t0;
        const prev = this.pend.find(p => p.name === best.name && Math.abs(p.t0 - start) < 0.6);
        if (prev) {
          const exit = prev.toks.filter(k => k.ax === 'R').at(-1);
          if (!exit) return;
          let next = null;
          for (const c of pool) {
            if (c.slRecovered || c.name === 'Immelmann' || knocked(c) || !c.toks.length || c.toks[0].t0 < prev.tDone) continue;
            if (better(c, next)) next = c;
          }
          if (next?.name !== 'Roll' || next.toks.length !== 1 || next.toks[0].dir !== -exit.dir) return;
          best = next;
        }
      }
      best.spans = (best.consumeToks || best.toks).flatMap(x => x.spans || []);
      best.claims = best.claims || [];
      if (best.t0 === undefined) best.t0 = best.toks.length ? best.toks[0].t0 : (best.ct0 ?? t); // a reading with no tokens of its own (bob's weekly run, 2026-12-13, crashed here)
      best.tDone = Math.max(best.tDone ?? -1e9, best.toks.length ? best.toks[best.toks.length - 1].t1 : -1e9, best.ct1 || -1e9);
      const clash = p => spansOverlap(p.spans, best.spans) || p.claims.some(k => best.claims.includes(k));
      const twin = this.pend.find(p => p.name === best.name && Math.abs(p.t0 - best.t0) < 0.6); // same trick seen around a neighbouring post
      if (twin) {
        // high over an object the loop first reads as open air, and waits; back under it the object is known: the waiting call takes its name
        // (bob, 2026-12-27) and nothing else, so its time, grade and claims stay as they were
        if (twin.openAir && twin.obstacle === 'open air' && !best.openAir && best.obstacle && best.part && best.part.length)
          twin.obstacle = best.obstacle;
        return;
      }
      const overlap = this.pend.filter(clash);
      if (best.slRecovered && overlap.length) return;
      for (const p of overlap) if (!better(best, p)) return; // an existing pending trick is at least as good
      this.pend = this.pend.filter(p => !overlap.includes(p));
      const last = best.part && best.part[best.part.length - 1];
      best.loopEnd = !!(last && last.kind === 'U' && last.upY > UP_UPRIGHT) || !!best.lap; // ends at an upright pass under (or a monitored open lap): done even if rotation carries on
      const ctxPre =
        best.toks.length &&
        CONTEXT_TRICKS.some(
          tr =>
            tr.name !== best.name &&
            better({ name: tr.name, clen: 1, toks: best.toks }, best) &&
            [best.toks, trimNinety(best.toks)].some(tv => tv.length && tr.parsed.some(pp => matchTokens(pp, tv))) &&
            this.reqPre(tr.req, best.toks) &&
            // Skip only a geometrically impossible Stall 360 Rewind.
            !(tr.name === 'Stall 360 Rewind' && best.name === 'Roll' &&
              best.spans.length === 1 && best.spans[0].tok[EXIT_ROLL] &&
              this.outsideStallRange(best.t0, best.tDone))
        );
      const spin = best.holdIfSpin && (this.cur.some(c => c && c.raw > 45) || this.toks.some(k => t - k.t1 < 0.3 && k.raw > 60));
      const pole =
        best.holdNearPole != null &&
        this.lastD &&
        (() => {
          const P = this.poles.find(p => p.id === best.holdNearPole);
          return P && Math.hypot(this.lastD.pos.x - P.x, this.lastD.pos.z - P.z) < 4.5;
        })();
      const sw =
        best.holdSwitch &&
        (() => {
          const o = this.orb[best.holdSwitch.obj];
          return o && o.acc > 20 && o.dir !== best.holdSwitch.dir;
        })();
      // right beside a pole with the pass not finished yet: a pole trick (Cradle, Whiplash) may claim these rotations
      const passing =
        !best.clen &&
        best.toks.length &&
        this.lastD &&
        this.poles.some(P => {
          const pt = this.passTr[P.id];
          return pt && !pt.lock && pt.dmin < 2.5 && Math.hypot(this.lastD.pos.x - P.x, this.lastD.pos.z - P.z) < 2.6;
        });
      best.hold = this.obstaclePrefix(best) || ctxPre || spin || pole || sw || passing ? HOLD_OBST : HOLD;
      if (best.name === 'Whiplash') best.hold = Math.max(best.hold, 0.7); // wait a hair longer before confirming
      if (best.lap) best.hold = 0; // a monitored lap is decided the moment it completes
      best.deadline = t + best.hold;
      this.pend.push(best);
      // Only a second independently selected fresh Whiplash can supersede the preview.
      const h = this.pdHold;
      if (h && best.name === 'Whiplash' && best.poleObj === h.post && best.claims.length === 1 &&
          best.claims[0] !== h.pass && best.t0 >= h.end && best.tDone < h.until && t < h.until &&
          !this.claimUsed.has(best.claims[0]) && this.pend.length === 1) {
        // As for the original pending pair, the second upright sweep completes
        // the dance. A roll after that point belongs to the next movement.
        // Keep the single pending until the combined reading passes review.
        const pair = {
          ...best, name: 'Pole Dance', pdLink: h, t0: h.start, hold: 0, deadline: t,
          toks: [...h.ev.toks.filter(k => t - k.t1 < TOK_WINDOW), ...this.toksIn(h.start, t)]
        };
        this.commit(pair, t);
        if (this.pdHold === h) this.pdFinish();
        else this.pend = this.pend.filter(p => p !== best);
      }
    }
    // a Matty Twister on its way: over an object upside down, this reading's rotation made while over it, and no pass back under that
    // object yet (the owner's Twisters on the Crane Jib were called Roll / Matty Flip / Half Matty before the under pass came)
    twisterComing(p, t) {
      if (!TWIST_OVER.has(p.name) || p.twisterWitness || (p.part && p.part.length)) return false; // a reading with its own passes was weighed against the witness already
      // the flip has to follow the turn at once: none started by TWIST_FLOW after this rotation ended, no Twister
      if (
        t > p.tDone + TWIST_FLOW + 0.25 &&
        ![...this.toks, ...this.cur.filter(Boolean)].some(k => k.ax === 'P' && k.dir < 0 && k.t0 >= p.tDone - 0.6 && k.raw >= 45)
      )
        return false;
      const C = this.crossLog;
      for (let i = C.length - 1; i >= 0; i--) {
        const O = C[i];
        if (t - O.t > TWIST_UNDER + 1) break;
        if (O.kind !== 'O' || !(topUp(O) < UP_INV) || O.latDot > TWIST_SIDE) continue; // over it upside down, not sideways (a jump rope's top)
        if (C.some(c => c.kind === 'U' && c.obj === O.obj && c.t > O.t && t - c.t > 0.8)) continue; // the pass under came and the Twister was not read: go on
        if ((p.toks || []).some(k => k.t0 <= O.t + TWIST_AFTER + 0.6 && k.t1 >= O.t - TWIST_BEFORE)) return true;
      }
      return false;
    }
    loopBackComing(p) {
      // a loop read as a Flip: under then over one object during a pitch-up loop; the pass back under (the Powerloop's end)
      // comes once the quad has flown on forward, which a big loop takes longer than the usual wait for (2026-12-13)
      if (p.name !== 'Flip' || !p.toks.length) return false;
      const k = p.toks.find(x => x.ax === 'P' && x.dir > 0 && x.raw >= PL_LOOP);
      if (!k) return false;
      const byO = {};
      for (const x of this.crossWindow(p.t0)) if (x.kind === 'U' || x.kind === 'O') (byO[x.obj] = byO[x.obj] || []).push(x);
      for (const id in byO) {
        const L = byO[id];
        if (
          !L.map(x => x.kind)
            .join('')
            .endsWith('UO')
        )
          continue;
        const u = L[L.length - 2],
          o = L[L.length - 1];
        if (u.t > k.t0 + 0.3 || u.t < k.t0 - 1.0 || o.t < k.t0 || o.t > k.t1 + 0.5) continue;
        return true;
      }
      return false;
    }
    powerRollComing(c, crosses = this.crossWindow(c.t0)) {
      // a Power Roll on its way: under then over one object, the loop's pitch still going (or just done) round a roll: wait for the pass back under
      if (!POWER_ROLL_OVER.has(c.name) || !Array.isArray(this.toks)) return false;
      {
        const byO = {};
        for (const x of crosses) if (x.kind === 'U' || x.kind === 'O') (byO[x.obj] = byO[x.obj] || []).push(x);
        for (const id in byO) {
          const L = byO[id];
          if (
            !L.map(x => x.kind)
              .join('')
              .endsWith('UO')
          )
            continue;
          const u0 = L[L.length - 2];
          if (u0.t < (c.t0 ?? this.time) - 3) continue;
          const P = [...this.toks, ...this.cur.filter(Boolean)].filter(
              k => k.ax === 'P' && k.dir > 0 && (k.t1 == null || k.t1 > u0.t - 0.8)
            ),
            pSum = P.reduce((s, k) => s + k.raw, 0);
          if (
            pSum >= 120 &&
            [...this.toks, ...this.cur.filter(Boolean)].some(
              k => k.ax === 'R' && (k.raw >= 250 || (k.t1 != null && this.prRoll(k))) && (k.t1 == null || k.t1 > u0.t)
            )
          )
            return true;
        }
      }
      return false;
    }
    obstaclePrefix(c) {
      // a bigger obstacle trick is half-done with these same rotations
      const crosses = this.crossWindow(c.t0);
      if (this.powerRollComing(c, crosses)) return 'Power Roll';
      const byObj = {};
      for (const x of crosses) if (x.kind !== 'G') (byObj[x.obj] = byObj[x.obj] || []).push(x);
      for (const tr of OBSTACLE_TRICKS) {
        if (tr.cross.length <= (c.clen || 0)) continue;
        if (tr.tap && !this.taps.some(x => x.t >= c.t0 - 0.4)) continue;
        if (!c.toks.length || ![c.toks, trimNinety(c.toks), dropSmall(c.toks)].some(tv => tr.parsed.some(pp => matchTokens(pp, tv))))
          continue;
        for (const id in byObj) {
          const L = byObj[id],
            kinds = L.map(x => x.kind).join('');
          for (let j = 1; j < tr.cross.length; j++) {
            if (!kinds.endsWith(tr.cross.slice(0, j))) continue;
            // the passes seen so far must be the *start* of this trick: the first one can't come after the rotation began
            const first = L[L.length - j];
            if (first.t > c.t0 + 0.15) continue;
            return tr.name;
          }
        }
      }
      return null;
    }
    loopInProgress(p, t) {
      // open-air rotation done at the top of a loop (under, then over the same object): wait for the way back
      if (this.rollbackWait(p, t) || this.siteWait(p, t)) return true;
      if (p.part || !p.toks.length || t - p.tDone > 3.0) return false;
      const X = this.crossLog.filter(c => c.kind === 'U' || c.kind === 'O');
      const last = X[X.length - 1];
      if (!last || last.kind !== 'O' || t - last.t > 3.6) return false;
      if (last.latDot > 0.6 && last.t > p.t0 - 0.6) return true; // jump-rope peak (sideways over): wait for the way back down (Double Dutch)
      if (p.t0 > last.t - 0.4 && t - last.t < 3.2) return true; // Matty family: rotation after going over, the pass back under follows (slow, floaty ones take ~3 s)
      return X.some(c => c.kind === 'U' && c.obj === last.obj && c.t < last.t && last.t - c.t < 4 && c.t < p.t0);
    }
    // in the air between two segments: nothing rotating yet, but the rotations so far are the start of a longer open-air
    // trick and the quad is holding steady (not tumbling) — give the next segment up to AIR_OPEN to begin
    // how much air a gap may have: hanging upside down (or on edge) mid-trick means another segment has to come, so more
    // Pilot profile (from the warm-up, see the game's Pilot Warm-up): typical rotation speed per axis (deg/s) and the pilot's
    // natural gap between segments. It only ever loosens: slower pilots' rotations still count as deliberate, and pilots who
    // leave more air get more (up to 1.8 s).
    setPilot(p) {
      this.pilotOwn = p || null;
      this.community = COMMUNITY;
      p = mergeProfiles(COMMUNITY, p || null);
      this.pilot = p || null;
      this.pilotRate = p && p.rate ? { R: p.rate.R, P: p.rate.P, Y: p.rate.Y } : null;
    }
    // what was learned from this pilot's review labels (learnFromLabels): only ever looser, and only within these bounds
    get learned() {
      if (this._learnOf !== this.pilot || !this._learned) {
        const L = this.pilot && this.pilot.learn,
          n = (v, max) => (Number.isFinite(+v) ? clamp(+v, 0, max) : 0);
        this._learnOf = this.pilot;
        this._learned = L
          ? { tol: n(L.tol, LEARN_MAX.tol), rev: n(L.rev, LEARN_MAX.rev), crossBack: n(L.crossBack, LEARN_MAX.crossBack) }
          : LEARN_NONE;
      }
      return this._learned || LEARN_NONE;
    }
    get airOpen() {
      const a = this.pilot && this.pilot.air;
      return a ? clamp(Math.max(AIR_OPEN, a * 1.8 + 0.2), AIR_OPEN, 1.8) : AIR_OPEN;
    }
    minRate(ax, base) {
      const r = this.pilot && this.pilot.rate && this.pilot.rate[ax];
      return r ? Math.min(base, Math.max(90, r * 0.5)) : base;
    }
    airAllowed(a, b) {
      const W = this.fbIn(a, b),
        A = this.airOpen;
      return W.length && W.reduce((s, x) => s + x.up.y, 0) / W.length < 0.3 ? A * 1.5 : A;
    }
    awaitingSegment(p) {
      if (!this.segmentMayFollow(p)) return false;
      // Release only the idle extension of an isolated, finished Cube.
      // Obstacle waits and live segments still go through the usual gates.
      if (p.name !== "Rubik's Cube" || this.time - p.tDone < 0.5) return true;
      if (
        this.crossLog.some(x => x.t >= p.t0 - 0.3 && x.kind !== 'G') ||
        this.pend.some(x => x !== p && x.tDone >= p.t0) ||
        this.cur.some(x => x && x.raw >= 20)
      ) return true;
      return !this.stableTimingExit(this.time);
    }
    segmentMayFollow(p) {
      const t = this.time,
        gap = t - p.tDone;
      if (!p.toks.length || p.part || (p.clen || 0) > 0 || gap > this.airAllowed(p.tDone, t)) return false; // an open-air extension never beats a context/obstacle trick
      if (gap > 0.15 && this.sweptBetween(p.tDone, t) / gap > 150) return false;
      const N0 = this.normalized();
      for (const tr of OPEN_TRICKS)
        for (const pp of tr.parsed)
          for (let j = 1; j < pp.length; j++) {
            const before = N0.slice(-j);
            if (
              before.length !== j ||
              !spansOverlap(
                before.flatMap(x => x.spans),
                p.spans
              )
            )
              continue;
            if (before[before.length - 1].t1 < p.tDone - 0.05) continue;
            if (matchTokens(pp.slice(0, j), before)) return true;
          }
      return false;
    }
    extendable(p) {
      // could rotation happening right now turn this into a bigger trick?
      if (p.toks.length && this.cur.some(c => c && c.raw >= 90 && c.t0 < p.t0 - 0.03 && !p.toks.some(tk => tk.ax === c.ax))) return true;
      const pLast = p.toks[p.toks.length - 1];
      if (!pLast) return false;
      const live = this.cur.filter(
        c =>
          c &&
          c.raw >= 20 &&
          (c.t0 >= pLast.t1 - 0.05 || (c.ax !== pLast.ax && c.raw >= 90 && c.t0 > pLast.t0 + 0.3 * (pLast.t1 - pLast.t0))) && // or already under way before it ended (a blended flip out)
          c.t0 - p.tDone < this.airOpen
      );
      if (!live.length) return this.awaitingSegment(p);
      const near = this.crossWindow(p.t0).some(c => c.kind !== 'G'); // obstacle tricks only once a pass has happened
      const N0 = this.normalized(),
        pool = near ? [...OPEN_TRICKS, ...OBSTACLE_TRICKS.filter(x => !x.tap)] : OPEN_TRICKS;
      for (const c of live) {
        const last = { ax: c.ax, dir: c.dir, raw: c.raw };
        for (const tr of pool)
          for (const pp of tr.parsed)
            for (let j = 1; j < pp.length; j++) {
              const before = N0.slice(-j);
              if (before.length !== j) continue;
              if (
                !spansOverlap(
                  before.flatMap(x => x.spans),
                  p.spans
                )
              )
                continue;
              if (!matchTokens(pp.slice(0, j), before)) continue;
              const nx = pp[j];
              if (nx.ax !== last.ax) continue;
              if ((nx.dir === '+' && last.dir !== 1) || (nx.dir === '-' && last.dir !== -1)) continue;
              if (last.raw > nx.deg + 95) continue;
              // A recovered Side-Lock has already returned to level. A rotation
              // prefix alone cannot start an under-first obstacle trick. Keep
              // waiting if any unused underpass could belong to the movement.
              if (p.slRecovered && tr.cross?.[0] === 'U' &&
                  !this.crossWindow(p.t0).some(x => x.kind === 'U')) continue;
              return true;
            }
      }
      return false;
    }
    quadWidth() {
      const p = this.lastD && this.lastD.p;
      return p && p.arm ? 2 * (p.arm + (p.rDuct || 0.018)) : QUAD_W;
    } // the whoop across, ducts and all (Air65 ≈ 0.08 m)
    vetoedFor(name, t0) {
      return (this.vetoes || []).some(v => v.name === name && Math.abs(v.t0 - t0) < 0.35);
    }
    // The open-air reader can finish a Matty while its underpass is still
    // arriving. At award time retire only the overpasses of that same descent.
    claimOpenMatty(p) {
      for (const o of this.crossLog) {
        if (o.used || o.kind !== 'O' || o.t < p.t0 || o.t > p.tDone) continue;
        const u = this.crossLog.find(c => c.obj === o.obj && c.t > o.t && (c.kind === 'O' || c.kind === 'U'));
        if (!u || u.kind !== 'U' || u.dir === o.dir || !(u.fwdDot < -ML_BACK)) continue;
        o.used = true;
        this.lastMattyArc = { start: o.t, end: u.t };
      }
    }
    commit(p, t) {
      this.pend = this.pend.filter(x => x !== p);
      // An interruption or a competing award can arrive during confirmation.
      if (p.slRecovered && (this.slPaid >= p.t0 || this.slSince > p.t0 || !this.lastD.armed || this.lastD.crashed ||
          this.claimUsed.has(p.claims[0]) || this.pend.some(o => o.tDone >= p.t0 && o.t0 < p.slExit))) return;
      // A second support can already be pending when the first is confirmed.
      if (p.name === 'Cradle' && this.paidCradleAt != null && p.tDone <= this.paidCradleAt) return;
      const rail = this.bridgePasses?.claim(p);
      if (rail && this.bridgePasses.duplicate(rail)) {
        // Only retire the old overpass. The return can start a new trick.
        p.part[0].used = true;
        return;
      }
      // One descent can cross both rails and the deck. A later rail can still have
      // an unused overpass, or be queued already. A new lap has its own overpass.
      const matty =
        (p.name === 'Matty Flip' || p.name === 'Split Yaw') && p.part && p.part.length === 2 && p.part[0].kind === 'O' && p.part[1].kind === 'U';
      const prev = this.lastMattyArc;
      if (matty && prev && p.part[0].t < prev.end && p.part[1].t > prev.start) {
        p.part[0].used = true;
        // A stale crossing can borrow the next lap's pitch. Only consume
        // segments that actually started during the credited descent.
        for (const sp of p.spans || []) if (sp.a < prev.end) sp.tok.usedUntil = Math.max(sp.tok.usedUntil, sp.b);
        return;
      }
      // a rotation carried with the motors off is a disarm trick's (deadTick), never also a Flip / Roll / Yaw Spin / Powerloop
      {
        const D = this.dead,
          M = this.deadMute;
        if ((D && p.tDone > D.t - 0.05) || (M && p.t0 < M.b && p.tDone > M.a)) {
          for (const sp of p.spans || []) sp.tok.usedUntil = Math.max(sp.tok.usedUntil, sp.b);
          return;
        }
      }
      // a chained Matty lap's own passes, read once more with the tail of the long flip (mattyLapTick): not a flip of its own
      // unless it turned about one more since
      const lap = this.mattyLap;
      if (lap && p.part && p.part.length && p.part.every(c => c.t <= lap.t) && p.part.some(c => c.obj === lap.obj && c.t === lap.t)) {
        const z0 = this.attAt(lap.t),
          z1 = this.attAt(p.tDone);
        if (!z0 || !z1 || z0[4] - z1[4] < ML_PITCH[0]) {
          for (const sp of p.spans || []) sp.tok.usedUntil = Math.max(sp.tok.usedUntil, sp.b);
          return;
        }
      }
      // read as one of the site's rare moves at the pass back under (siteTick): a more exact reading by the table takes it, any other is a piece
      {
        const H = this.siteHold,
          M = H ? { a: H.e.start, b: H.u2.t } : this.siteMute;
        if (M && !H && Math.abs(t - M.u) > 0.5) this.siteMute = null;
        else if (M && p.t0 < M.b - 0.2 && p.tDone > M.a + 0.3) {
          if (!H || !SITE_YIELD.has(p.name)) {
            for (const sp of p.spans || []) sp.tok.usedUntil = Math.max(sp.tok.usedUntil, sp.b);
            return;
          }
          this.siteHold = null;
        }
      }
      if ((p.name === 'Inverted Rewind' || p.name === 'Segmented Flips/Rolls') && this.uhuh(p.t0, p.tDone)) p.name = 'Inverted Uh-uh';
      const rv = this.watcher.review(p),
        floor = this.watcher.on && this.community && this.community.floor[p.name];
      if (!rv.veto && floor && rv.conf < floor) {
        rv.veto = true;
        rv.why = `under the community's ${Math.round(floor * 100)}% for ${p.name}`;
      }
      if (rv.veto) {
        // the Watcher says no: remember it, tell the game why, and let the detector find the next-best reading
        this.vetoes.push({ name: p.name, t0: p.t0, t });
        this.vetoes = this.vetoes.filter(v => t - v.t < 8);
        this.pushReview(rv);
        this.pushDebug({ t: +t.toFixed(2), toks: '', cross: '', result: ['watcher: not ' + p.name + ' (' + rv.why + ')'], near: null });
        if (p.pdLink) return; // The independent second sweep is already pending.
        if (!this.crashSeen) {
          this.trigger(t, false);
          if (p.part) this.trigger(t, true);
        }
        return;
      }
      for (const s of p.spans) s.tok.usedUntil = Math.max(s.tok.usedUntil, s.b);
      if (matty) this.lastMattyArc = { start: p.part[0].t, end: p.part[1].t };
      else if (p.openAir && p.name === 'Matty Flip') this.claimOpenMatty(p);
      if (p.trueBaraniWitness) this.tbLast = p.t0;
      if (p.part && p.part.length && (p.name === 'Side Loop' || p.name === 'Double Dutch' || p.name === 'Cinnamon Roll')) {
        // the roll of a Side Loop / Double Dutch and the yaw of a Cinnamon Roll are the trick's own: no Roll or Yaw Spin beside it
        const ax = p.name === 'Cinnamon Roll' ? 'Y' : 'R',
          a0 = p.part[0].t - 0.4;
        for (const k of this.toks) if (k.ax === ax && k.t1 > a0 && k.t0 <= t) k.usedUntil = Math.max(k.usedUntil, k.t1);
        for (const c of this.cur) if (c && c.ax === ax && c.t0 > a0) c.usedUntil = t;
      }
      if (p.twisterWitness) this.pend = this.pend.filter(x => !(TWIST_OVER.has(x.name) && x.t0 < p.tDone && x.tDone > p.t0 - 0.1)); // its pieces read as a Roll / Matty Flip / Half Matty
      this.slPaid = Math.max(this.slPaid, p.tDone);
      for (const k of p.claims || []) this.claimUsed.add(k);
      if ((p.claims || []).some(k => k.startsWith('orb')))
        for (const sg of this.orbSegs) if (sg.t1 > p.t0 - 0.3 && sg.t0 < p.tDone + 0.3) this.claimUsed.add(sg.id);
      if ((p.claims || []).some(k => k.startsWith('pass')))
        for (const ps of this.passes) if (Math.abs(ps.t - p.tDone) < 0.6) this.claimUsed.add(ps.id);
      if (p.tapRef)
        this.contacts.forEach(c => {
          if (Math.abs(c.t - p.tapRef.t) < 0.12) c.tap = true;
        });
      for (const k of this.toks) if (k.t1 < p.t0 - 0.05) k.usedUntil = Math.max(k.usedUntil, k.t1); // leftovers before this trick
      if (p.part) p.part.slice(0, -1).forEach(c => {
        c.used = true; // the last pass may start the next trick
        if (p.name === 'Barani' && c.kind === 'O') c.baraniEnd = p.tDone;
      });
      // …and one move is one obstacle trick: the passes of OTHER objects made during it are used up too (a Matty over a sakura
      // tree in front of a shop also went over and back under the shop's awning, window and trim, and the over-then-under
      // fallback called three Mattys for one flip: the bot's run on Clappy Park, 2026-11-18)
      if (p.part && p.part.length) {
        const a0 = Math.min(...p.part.map(c => c.t)) - 0.3,
          a1 = Math.max(...p.part.map(c => c.t)) + 0.35,
          own = p.part[0].obj;
        for (const c of this.crossLog) if (c.obj !== own && c.t >= a0 && c.t <= a1) c.used = true;
      }
      if (p.name === 'Half Matty' && p.part && p.part.length && !this.halfMattyOK(p.toks, p.part)) return; // it uses up its turns, and earns nothing
      // a hit on the way out is a bump too (owner, 2026-11-21, from pilots' grades: 11 calls the game graded clean were graded bump,
      // and in four the quad hit something between the end of the move and the call, which is made a little later): any contact
      // during the move, and a real knock (BUMP_AFTER) after it up to now
      const contacts = this.contacts.filter(
        c => c.t >= p.t0 - 0.05 && (c.t <= p.tDone + 0.05 || (c.t <= t + 1e-6 && (c.impact || 0) >= BUMP_AFTER))
      );
      const g = this.grade(p, contacts, p.toks);
      for (const k of p.whole ? [] : p.toks) {
        const m = k.rateSum / k.n,
          v = Math.sqrt(Math.max(0, k.rateSq / k.n - m * m));
        const cv = v / (m || 1);
        if (cv > 0.45) {
          g.clean = Math.max(0, g.clean - Math.round((cv - 0.45) * 40));
          g.notes.push('uneven rotation speed');
        }
      }
      if (g.exec === 'CLEAN' && g.clean < 70) g.exec = 'SLOPPY';
      const crosses = this.crossWindow(p.t0);
      const near = p.hold === HOLD_OBST && !p.clen ? this.nearMiss(p.toks, crosses) : null;
      const latency = +(t - p.tDone).toFixed(3);
      if (!p.toks.length) {
        g.clean = Math.max(g.clean, 90);
        if (g.exec === 'SLOPPY') g.exec = 'CLEAN';
      }
      this.pushDebug({
        t: +t.toFixed(2),
        toks: p.toks
          .map(
            tk =>
              tk.ax +
              (tk.dir > 0 ? '+' : '-') +
              Math.round(tk.raw) +
              (tk.inv ? 'i' : '') +
              (tk.maxGap > 0.15 ? `(stall ${tk.maxGap.toFixed(2)}s)` : '')
          )
          .join(' '),
        cross: crosses.map(c => `${c.name}:${c.kind}${c.dir > 0 ? '→' : '←'}@${(c.t - p.t0).toFixed(1)}s`).join(' '),
        result: [p.name],
        near,
        latency
      });
      if (near) this.emit({ name: 'near', near });
      this.pushReview(rv);
      this.watcher.learn(p, rv);
      // Half Matty Pendulum (owner, 2026-11-18): the third Half Matty in a row on the same object, each starting within
      // PENDULUM_GAP of the last one's end and nothing else in between, is called as one Pendulum (scored once, not as a
      // third halved Half Matty). Any other trick breaks the chain.
      const hp = p.name === 'Half Matty' && this.crossLog.filter(c => c.name === p.obstacle).pop();
      const pd = pendulumStep(this.hmChain, { name: p.name, obstacle: p.obstacle, t0: p.t0, tDone: p.tDone, at: this.passLine(hp) }),
        name = pd.name;
      this.hmChain = pd.chain;
      if (p.pdLink && this.pdHold === p.pdLink) {
        const i = this.callLog.lastIndexOf(this.pdHold.call);
        if (i >= 0) this.callLog.splice(i, 1);
        this.pdHold = null;
      }
      this.emit({
        name,
        exec: g.exec,
        clean: g.clean,
        obstacle: p.obstacle || null,
        toks: p.toks,
        notes: g.notes,
        latency,
        draft: !!p.draft || name === 'Half Matty Pendulum',
        watch: { conf: rv.conf, votes: rv.votes, fails: rv.checks.filter(k => !k.ok).map(k => k.id), t0: rv.t0, t1: rv.t1 }
      }); // t0 / t1: the window the Watcher judged (the detector's clock)
      if (name === 'Cradle' && g.exec !== 'MISSED' && g.exec !== 'CRASH' && this.lastD?.armed && !this.lastD.crashed) {
        this.paidCradleAt = t;
        this.cradleWait = this.cradleReady = null;
      }
      if (name === 'Whiplash' && this.immelPreview) this.pdBegin(p);
      if (this.immelPreview && name === 'Immelmann') this.immelBegin(p);
      if (rail && g.exec !== 'MISSED' && g.exec !== 'CRASH') this.bridgePasses.last = rail;
    }
    // The original call still owns its tokens and blocks competing
    // moves. Only the output queue is deferred. No provisional score or refund.
    pdApproaching(track) {
      // A fresh pass may still be closing at the instant the first sweep
      // settles. Only the actual Whiplash detector can qualify it (<2 m).
      return track && !track.lock && (track.dmin < 2 || (track.dmin < 4.5 && track.tc === this.time));
    }
    pdBegin(p) {
      const ev = this.out.at(-1), track = this.passTr[p.poleObj];
      if (ev?.name !== 'Whiplash' || !['CLEAN', 'SLOPPY'].includes(ev.exec) || p.claims.length !== 1 ||
          this.pend.length || !this.lastD?.armed || this.lastD.crashed || this.lastD.contactThisStep ||
          !this.pdApproaching(track) || track.tc < p.tDone + 1 || this.time >= p.tDone + 5) return;
      // Outside pass range, closing the distance while still flying backward
      // is consistent with the first exit. Don't delay its score on that alone.
      if (track.dmin >= 2 && this.backFrac(this.time - 0.35, this.time) > 0.6) return;
      this.pdHold = {
        post: p.poleObj, pass: p.claims[0], start: p.t0, end: p.tDone, until: p.tDone + 5,
        ev: this.out.pop(), call: this.callLog.at(-1)
      };
    }
    pdFinish() {
      if (!this.pdHold) return;
      this.out.push({ ...this.pdHold.ev, immelSettled: true });
      this.pdHold = null;
    }
    pendingAward() {
      return this.pdHold?.ev || this.immelHold?.ev;
    }
    immelBegin(p) {
      const ev = this.out.at(-1), w = ev?.watch;
      if (!w || !['CLEAN', 'SLOPPY'].includes(ev.exec) || this.lastD?.crashed || !this.lastD?.armed) return;
      const tops = this.crossLog.filter(c => c.kind === 'O' && c.name === ev.obstacle && Math.abs(c.t - w.t1) < .002);
      if (tops.length !== 1) return;
      const top = tops[0];
      if (p.obj != null && top.obj !== p.obj) return;
      const f = this.siteFirst(top, this.crossLog.indexOf(top), SITE_MAX);
      if (!f || f.O.length || f.same || this.contacts.some(c => c.t >= f.u1.t)) return;
      // An earlier call would still own this stretch at siteTaken. Do not hold
      // the new one when an upgrade is already impossible.
      if (this.callLog.slice(0, -1).some(c => c.name && c.t1 > f.u1.t + .1)) return;
      const r = this.siteTurn(f.u1.t, this.time, .8);
      if (!r || r.t0 >= top.t || r.t1 <= w.t0 || r.p[1] >= .25 || r.q[1] <= .25 || this.time >= r.t1 + .6) return;
      const start = this.attAt(r.t1);
      if (!start || this.time >= f.u1.t + SITE_MAX) return;
      this.immelHold = {
        ev: this.out.pop(), call: this.callLog.at(-1), entry: f.u1, top,
        until: f.u1.t + SITE_MAX + SITE_HOLD + .002, pitchBy: r.t1 + .6, pitch: start[4],
        pitched: this.attLog.some(k => k[0] >= r.t1 && start[4] - k[4] >= 45)
      };
    }
    immelFinish(atBoundary = false) {
      // An ordinary two-pass pair can be waiting for the short arbitration
      // delay when the flight ends. Never promote a pending single here.
      if (atBoundary) {
        // Overlapping readings have already competed for the same spans
        // and passes. An unrelated pending trick must not block the pair.
        for (const p of this.pend) {
          if (p.name === 'Pole Dance' && this.pend.includes(p)) this.commit(p, this.time);
        }
      }
      if (this.pdHold) this.pdFinish();
      if (!this.immelHold) return;
      this.out.push({ ...this.immelHold.ev, immelSettled: true });
      this.immelHold = null;
    }
    immelStep(d, first) {
      const h = this.immelHold;
      // The page checks for late bumps before this delayed call reaches it.
      // Keep the original impact window, even if the worker reports it later.
      if (d.contactThisStep && d.armed && d.lastImpact >= BUMP_AFTER && this.time - h.ev.t <= BUMP_LATE) {
        h.ev.exec = 'BUMP';
        h.ev.clean = Math.min(h.ev.clean ?? 55, 55);
      }
      if (d.crashed || !d.armed || d.contactThisStep || this.time > h.until) return this.immelFinish();
      if (!h.pitched) {
        const a = this.attLog.at(-1);
        if (a && a[0] <= h.pitchBy && h.pitch - a[4] >= 45) h.pitched = true;
        // Once the next sample cannot enter the pitch window, the remaining
        // fraction of the interval cannot add evidence. Keep ties eligible.
        else if (this.time >= h.pitchBy || (a && a[0] + ATT_INTERVAL > h.pitchBy + 1e-9)) return this.immelFinish();
      }
      for (let i = Math.max(0, first); i < this.crossLog.length; i++) {
        const c = this.crossLog[i];
        if (c.obj !== h.top.obj || c.t <= h.top.t || c.kind === 'G') continue;
        if (c.kind !== 'U' || c.fwdDot >= -.4 || c.dir !== h.entry.dir || c.upY <= SITE_OUT_UP) return this.immelFinish();
        h.until = Math.min(h.until, c.t + SITE_HOLD + .002);
      }
    }
    immelReturn(e, u) {
      const h = this.immelHold;
      if (!h.pitched || u.obj !== h.top.obj || u.fwdDot >= -.4 || u.dir !== h.entry.dir ||
          h.call.t1 <= e.start + .4 || !this.callLog.includes(h.call)) return false;
      const f = this.siteFirst(u, this.crossLog.indexOf(u), SITE_MAX);
      if (!f || f.u1 !== h.entry || f.O.length !== 1 || f.O[0] !== h.top) return false;
      const r = this.siteTurn(f.u1.t, u.t, .8);
      if (!r || r.t0 >= h.top.t || r.t1 <= h.ev.watch.t0 || r.p[1] >= .25 || r.q[1] <= .25) return false;
      const start = this.attAt(r.t1);
      return !!start && this.attLog.some(k => k[0] >= r.t1 && k[0] <= Math.min(u.t, r.t1 + .6) && start[4] - k[4] >= 45);
    }
    pushReview(rv) {
      this.reviews.push(rv);
      if (this.reviews.length > 20) this.reviews.shift();
    }
    drainReviews() {
      const r = this.reviews;
      this.reviews = [];
      return r;
    }
    pushDebug(x) {
      (this.debug = this.debug || []).push(x);
      if (this.debug.length > 12) this.debug.shift();
    }
    provisional() {
      const names = this.pend.map(p => p.name);
      if (this.pdHold) names.push('Whiplash');
      if (this.immelHold) names.push('Immelmann');
      return names;
    }
    busy() {
      return (
        !!this.pdHold ||
        !!this.immelHold ||
        !!this.slWait ||
        this.pend.length > 0 ||
        this.cur.some(c => c && c.raw > 45) ||
        !!this.live ||
        !!(this.wallRide && this.wallRide.emitted) ||
        !!(this.slide && this.slide.dist > 0.3) ||
        !!this.pendingFly ||
        !!this.dead ||
        !!this.deadPend ||
        !!(this.stick && this.time - this.stick.t0 > 0.5)
      );
    }
  }

  // ================================================================= THE WATCHER (second, live judge)
  // The detector proposes a trick from the rotation pattern and the obstacle passes. The Watcher cross-checks the proposal
  // against the other live sources of the same moment, each one an independent witness:
  //   path    where the quad went relative to the object (sim truth: passes, loops, rise, travel direction)
  //   view    what the FPV camera saw (object kept in view, inverted, looking at the sky / ground), camera tilt included
  //   sticks  what the pilot actually commanded (deliberate stick on the rotating axis, throttle punches and cuts)
  //   timing  how long each phase took compared with the prowhooper.com demo GIFs, scaled to this pilot's own speed
  // and against each trick's TPW library description (the hard checks: things the trick cannot do without).
  // A hard check that fails vetoes the call (the detector then takes its next-best reading). Otherwise every source that has
  // something to say votes; the votes are averaged per source (one source, one vote) into a confidence. Two candidates that
  // tie on the rotation pattern are settled by that confidence, and a call that most witnesses contradict is dropped.
  // Video Review never runs it (no world, no sticks): det.watcherOn = false.
  //
  // demo timing (seconds per phase, measured from the GIFs: docs/tricktionary-reference.md) and the demo pilot's rates
  const DEMO_TIMING = {
    'Flip': [['P', 0.4]],
    'Double Flip': [['P', 0.85]],
    'Roll': [['R', 0.36]],
    'Double Roll': [['R', 0.8]],
    'Yaw Spin': [['Y', 1.0]],
    'Inverted Rewind': [
      ['*', 0.3],
      ['*', 0.3]
    ],
    'Vanny Roll': [
      ['Y', 0.56],
      ['R', 0.5],
      ['Y', 0.64]
    ],
    "Rubik's Cube": [
      ['P', 0.3],
      ['R', 0.53],
      ['P', 0.4]
    ],
    "Cubik's Rube": [
      ['R', 0.26],
      ['P', 0.7],
      ['R', 0.42]
    ],
    'Juicy Flick': [
      ['P', 0.27],
      ['R', 0.34]
    ],
    'Snapback': [
      ['P', 0.3],
      ['R', 0.37]
    ],
    'Inverted Yaw Spin': [
      ['R', 0.26],
      ['Y', 0.56],
      ['R', 0.3]
    ],
    'Half Matty': [
      ['R', 0.25],
      ['P', 0.6]
    ],
    '540 Half Matty': [
      ['R', 0.6],
      ['P', 0.6]
    ],
    'Immelmann': [
      ['P', 0.6],
      ['R', 0.4]
    ]
  };
  const DEMO_RATE = { R: 950, P: 850, Y: 600 }; // typical demo rotation speed per axis (°/s), same source
  const WATCH_GENERIC = [
    { id: 'landed', src: 'path', label: 'landed upright', fn: W => W.endsUpright() },
    { id: 'sticks', src: 'sticks', label: 'rotation came from the sticks (not a bump)', fn: W => W.commanded() },
    { id: 'timing', src: 'timing', label: 'timed like the demo (at your speed)', fn: W => W.demoTiming() },
    { id: 'air', src: 'path', label: 'held steady in the air between segments', fn: W => W.heldBetween() }
  ];
  const WATCH = {
    // Forani (owner, 2026-12-02: a Matty Twister flown with a 30 deg camera was called one, "way off from the description"): the inverted
    // turn has to be a yaw. A twist about the camera's line of sight reads as yaw AND roll together; with 200+ deg of roll inside the
    // yaw it was a roll, not the book's 180 inverted yaw spin.
    'Forani': [
      {
        id: 'yaw',
        src: 'path',
        label: 'the inverted turn was a yaw, not a twist',
        hard: 'pre',
        fn: W => {
          const y = W.toks.find(k => k.ax === 'Y'),
            H = W.det.attLog;
          if (!y || !H || !H.length) return { ok: true };
          let a = null,
            b = null;
          for (const h of H) {
            if (a == null && h[0] >= y.t0) a = h;
            if (h[0] <= y.t1) b = h;
          }
          if (!a || !b) return { ok: true };
          const roll = Math.abs(b[3] - a[3]);
          return { ok: roll < FORANI_ROLL, val: Math.round(roll) };
        }
      }
    ],
    // Roll (bob, 2026-12-24, from 40 blind clips of new Roll calls): not the front of a forward flip. "Never got onto its back" was tried
    // and left out: a roll round what a high camera sees never does (at 40 deg of tilt the body gets to up.y -0.17).
    'Roll': [
      {
        id: 'out',
        src: 'path',
        label: 'did not run on into a forward flip upside down',
        hard: 'post',
        fn: W => {
          const f = W.rolledIntoFlip();
          return f == null ? { na: true } : { ok: !f, val: f };
        }
      }
    ],
    'Snapback': [
      {
        id: 'under',
        src: 'path',
        label: 'passed under the object first, upright and flying forward',
        hard: 'pre',
        fn: W => W.underFirst()
      },
      { id: 'orbit', src: 'path', label: 'not part of an orbit/trippy', hard: 'pre', fn: W => W.notOrbit() },
      { id: 'orbit2', src: 'path', label: 'not part of an orbit/trippy', hard: 'post', fn: W => W.notOrbit() },
      { id: 'noloop', src: 'path', label: 'snapped back right there (no half loop up and over)', hard: 'post', fn: W => W.noLoopOver(1.6) },
      { id: 'track', src: 'view', label: 'kept the object in view', hard: 'post', fn: W => W.tracked(0.35) },
      { id: 'sky', src: 'view', label: 'looked up past the object', fn: W => W.looked('up') },
      { id: 'face', src: 'view', label: 'finished looking back at it', fn: W => W.endsFacing() },
      { id: 'quick', src: 'timing', label: 'quick pitch back to inverted', fn: W => W.quick('P', 0.7) },
      { id: 'roll', src: 'sticks', label: 'clean 180 roll to finish', fn: W => W.cleanRoll() }
    ],
    'Juicy Flick': [
      { id: 'orbit', src: 'path', label: 'not part of an orbit/trippy', hard: 'pre', fn: W => W.notOrbit() },
      { id: 'down', src: 'view', label: 'flicked nose-down through the ground view', fn: W => W.looked('down') },
      { id: 'inv', src: 'view', label: 'reached inverted', fn: W => W.inverted() },
      { id: 'quick', src: 'timing', label: 'quick flick', fn: W => W.quick('P', 0.75) },
      { id: 'punch', src: 'sticks', label: 'throttle on through the flick', fn: W => W.throttle('punch', W.t0 - 0.15, W.t0 + 0.4) },
      { id: 'roll', src: 'sticks', label: 'clean 180 roll to finish', fn: W => W.cleanRoll() },
      { id: 'back', src: 'path', label: 'carried on flying backward', fn: W => W.endsBackward() }
    ],
    'Matty Flip': [
      { id: 'track', src: 'view', label: 'kept the object in view on the way down', fn: W => W.trackedBetween('O', 'U', 0.4) },
      { id: 'face', src: 'view', label: 'facing the object as it went under', fn: W => W.facingAt('U') },
      { id: 'back', src: 'path', label: 'flying backward under it', fn: W => W.endsBackward() },
      { id: 'cut', src: 'sticks', label: 'throttle cut over the top', fn: W => W.throttle('cut', W.t0 - 0.4, W.t1) }
    ],
    'Beginner Matty': [
      {
        id: 'noflip',
        src: 'path',
        label: 'no flip, just the backward swing',
        fn: W => ({ ok: !W.toks.some(k => k.ax === 'P' && k.raw > 150) })
      },
      { id: 'back', src: 'path', label: 'flying backward under it', fn: W => W.endsBackward() },
      { id: 'track', src: 'view', label: 'kept the object in view', fn: W => W.tracked(0.4) }
    ],
    'Half Matty': [
      { id: 'face', src: 'view', label: 'facing the object as it went under', fn: W => W.facingAt('U') },
      { id: 'back', src: 'path', label: 'flying backward under it', fn: W => W.endsBackward() }
    ],
    'Stall Matty Rewind': [
      {
        id: 'seg',
        src: 'path',
        label: 'segmented front flip (stall in the middle)',
        fn: W => ({ ok: W.toks.some(k => (k.maxGap || 0) >= 0.2) || (W.toks.length >= 2 && W.toks[1].t0 - W.toks[0].t1 >= 0.2) })
      },
      { id: 'back', src: 'path', label: 'rewound backward past the object', fn: W => W.endsBackward() },
      { id: 'cut', src: 'sticks', label: 'throttle cut before the stall', fn: W => W.throttle('cut', W.t0 - 0.5, W.t1) }
    ],
    'Split S': [
      { id: 'invtop', src: 'view', label: 'rolled inverted over the top', fn: W => W.invertedNear('O', -0.3, 0.8) },
      { id: 'dive', src: 'path', label: 'dove down the back', fn: W => W.dove() }
    ],
    '540 Split S': [
      { id: 'invtop', src: 'view', label: 'rolled inverted over the top', fn: W => W.invertedNear('O', -0.3, 0.8) },
      { id: 'dive', src: 'path', label: 'dove down the back', fn: W => W.dove() }
    ],
    'Powerloop': [
      { id: 'invtop', src: 'view', label: 'inverted over the top', fn: W => W.invertedAt('O') },
      { id: 'sweep', src: 'path', label: 'the path looped all the way round', fn: W => W.loopSweep(270) },
      { id: 'punch', src: 'sticks', label: 'throttle up the side', fn: W => W.throttle('punch', W.t0 - 0.5, W.t1) }
    ],
    'Immelmann': [
      { id: 'invtop', src: 'view', label: 'inverted over the top', fn: W => W.invertedAt('O') },
      { id: 'roll', src: 'sticks', label: 'clean 180 roll at the peak', fn: W => W.cleanRoll() }
    ],
    'Maverick Loop': [
      { id: 'uptop', src: 'view', label: 'upright and looking forward over the top', fn: W => W.uprightAt('O') },
      { id: 'sweep', src: 'path', label: 'the path looped all the way round', fn: W => W.loopSweep(270) }
    ],
    'Whiplash': [
      { id: 'noover', src: 'path', label: 'no over/under-the-object loop around it', hard: 'post', fn: W => W.noOverNear(0.8) },
      {
        id: 'holds',
        src: 'view',
        label: 'still level, still looking at the pole, still backing away after the whip',
        hard: 'post',
        fn: W => W.whipHolds()
      },
      { id: 'noorbit', src: 'path', label: 'not just circling the pole', hard: 'post', fn: W => W.notOrbit() },
      { id: 'track', src: 'view', label: 'kept the pole in view', fn: W => ({ ok: true }) }
    ],
    'Cradle': [{ id: 'noover', src: 'path', label: 'no over/under-the-object loop around it', hard: 'post', fn: W => W.noOverNear(0.8) }],
    'Jump Rope': [
      {
        id: 'side',
        src: 'path',
        label: 'sideways over/under the object',
        fn: W => ({
          ok: (W.part || []).every(c => c.latDot > 0.6),
          val: Math.round(Math.min(...(W.part || [{ latDot: 0 }]).map(c => c.latDot)) * 100) + '%'
        })
      }
    ],
    'Inverted Yaw Spin': [{ id: 'inv', src: 'view', label: 'stayed inverted through the spin', fn: W => W.invertedDuring('Y', 0.7) }]
  };
  class Watcher {
    constructor(det) {
      this.det = det;
      this.style = { R: null, P: null, Y: null };
    }
    get on() {
      return this.det.watcherOn !== false;
    }
    ctx(name, c) {
      const det = this.det,
        toks = c.toks || [],
        part = c.part || null;
      const t0 = c.t0 ?? (toks.length ? toks[0].t0 : part ? part[0].t : det.time);
      const t1 = c.tDone ?? Math.max(toks.length ? toks[toks.length - 1].t1 : -1e9, part ? part[part.length - 1].t : -1e9, t0);
      const objId = c.obj ?? (part && part.length ? part[0].obj : null);
      const W = new WatchCtx(det, this, name, toks, part, t0, t1, objId, c.err);
      W.poleId = c.poleObj;
      return W;
    }
    pre(name, c) {
      if (!this.on) return true;
      const L = WATCH[name];
      if (!L) return true;
      const W = this.ctx(name, c);
      for (const k of L)
        if (k.hard === 'pre') {
          const r = k.fn(W);
          if (!r.ok) return false;
        }
      return true;
    }
    judge(p, hardOnly) {
      const W = this.ctx(p.name, p),
        L = [...(WATCH[p.name] || []), ...(p.toks && p.toks.length ? WATCH_GENERIC : [])];
      const checks = [];
      for (const k of L) {
        if (hardOnly && !k.hard) continue;
        let r;
        try {
          r = k.fn(W);
        } catch (e) {
          r = null;
        }
        if (!r || r.na) continue; // this witness has nothing to say here (no sticks recorded, no object, no demo timing)
        checks.push({ id: k.id, src: k.src, label: k.label, ok: !!r.ok, val: r.val, hard: !!k.hard, w: r.w ?? 1 });
      }
      const fail = checks.find(k => k.hard && !k.ok);
      const by = {};
      for (const k of checks)
        if (!k.hard) {
          const b = by[k.src] || (by[k.src] = { n: 0, ok: 0 });
          b.n += k.w;
          b.ok += k.ok ? k.w : 0;
        }
      if (p.toks && p.toks.length && p.err != null) by.rotation = { n: 1, ok: clamp(1 - p.err * 2, 0, 1) }; // the pattern matcher is a witness too
      if (LIBRARY && LIBRARY.by[p.name] && LIBRARY.by[p.name].pos && this.det.lib) {
        // the library: how much does this move look like the examples of this trick (and not another)?
        const sig = this.det.libSigOf(W.t0 - 0.05, W.t1 + 0.05),
          m = sig ? libMatch(sig) : [],
          me = m.find(x => x.name === p.name);
        if (me) {
          let v = clamp(1 - (me.pos - 0.15) / (LIB_THR * 1.4), 0, 1);
          const other = m.find(x => x.name !== p.name);
          if (other && other.pos < me.pos - 0.08) v *= 0.6;
          if (me.neg < me.pos) v *= 0.6;
          by.library = { n: 1, ok: v };
        }
      }
      // The learned witness does NOT vote yet (2026-11-21): the library's pilot examples are measured over whole label tiles (a
      // Roll example runs 1.8-3.8 s with other motion in it), a live call over the detector's own tight window, and a clean 360
      // roll measured that way got 14 %. It votes once it is trained on call-window signatures (WITNESS.live, set by the trainer).
      if (WITNESS && WITNESS.live && WITNESS.vote.has(p.name)) {
        const sig = this.det.libSigOf(W.t0 - 0.05, W.t1 + 0.05),
          pw = sig ? witnessProb(sig, p.name) : null;
        if (pw != null) by.learned = { n: 1, ok: clamp(pw / 0.25, 0, 1) };
      }
      const votes = Object.entries(by).map(([src, b]) => [src, b.ok / b.n]),
        VW = { library: 2 }; // the library leans on the demo GIFs: it counts double
      const wsum = votes.reduce((a, v) => a + (VW[v[0]] || 1), 0),
        conf = votes.length ? votes.reduce((a, v) => a + v[1] * (VW[v[0]] || 1), 0) / wsum : 1;
      // the veto stays with the measured witnesses: the library only moves the confidence (it is still young)
      const vv = votes.filter(v => v[0] !== 'library' && v[0] !== 'learned'),
        vconf = vv.length ? vv.reduce((a, v) => a + v[1], 0) / vv.length : 1,
        out = vv.length >= 3 && vconf < 0.3;
      return {
        name: p.name,
        veto: !!fail || out,
        why: fail ? fail.label : out ? 'most witnesses disagree' : null,
        checks,
        votes: Object.fromEntries(votes.map(([k, v]) => [k, +v.toFixed(2)])),
        conf: +conf.toFixed(2),
        t0: +W.t0.toFixed(3),
        t1: +W.t1.toFixed(3)
      };
    }
    review(p) {
      if (!this.on) return { name: p.name, veto: false, checks: [], votes: {}, conf: 1 };
      return this.judge(p, false);
    }
    // this pilot's own rotation speed per axis, learned live from tricks every witness agreed on (feeds the timing witness)
    learn(p, rv) {
      if (!this.on || rv.conf < 0.6) return;
      for (const k of p.toks || []) {
        const dur = k.t1 - k.t0;
        if (dur < 0.08 || k.raw < 150) continue;
        const r = k.raw / dur,
          o = this.style[k.ax];
        this.style[k.ax] = o == null ? r : o * 0.85 + r * 0.15;
      }
    }
    speedFactor(ax) {
      const r = this.style[ax] ?? this.det.pilotRate?.[ax] ?? null;
      return r ? clamp(DEMO_RATE[ax] / r, 0.6, 3) : 1.4;
    }
  }
  class WatchCtx {
    constructor(det, wa, name, toks, part, t0, t1, objId, err) {
      Object.assign(this, { det, wa, name, toks, part, t0, t1, objId, err });
    }
    get obj() {
      if (this._o === undefined) this._o = this.objId != null ? this.det.world.objs.find(o => o.id === this.objId) || null : null;
      return this._o;
    }
    // the point of the object the pilot is looking at from position p (bar/branch line at mid height; tree canopy centre)
    objPt(p) {
      const o = this.obj;
      if (!o || !o.obstacle) return null;
      const { a, b, under, over } = o.obstacle,
        y = (under + over) / 2;
      if (o.round) return v3(o.round.c.x, y, o.round.c.z);
      const ab = v3(b.x - a.x, 0, b.z - a.z),
        L2 = ab.x * ab.x + ab.z * ab.z || 1,
        f = clamp(((p.x - a.x) * ab.x + (p.z - a.z) * ab.z) / L2, 0, 1);
      return v3(a.x + ab.x * f, y, a.z + ab.z * f);
    }
    fr(a, b) {
      return this.det.fbIn(a, b);
    }
    view(x) {
      const pt = this.objPt(x.p);
      return pt ? this.det.viewOf(x.p, x.up, x.f, pt).ang : 180;
    }
    cam(x) {
      const c = Math.cos(this.det.camTilt * D2R),
        s = Math.sin(this.det.camTilt * D2R);
      return norm(add(mul(x.f, c), mul(x.up, s)));
    }
    cross(kind) {
      return (
        (this.part || []).find(c => c.kind === kind) ||
        this.det.crossLog.find(
          c => c.kind === kind && (this.objId == null || c.obj === this.objId) && c.t >= this.t0 - 1.2 && c.t <= this.t1 + 0.6
        ) ||
        null
      );
    }
    // a roll that ends on its back without having come upright, and pitches forward all along and on past its end: the degrees of
    // forward pitch, 0 when it is not one (null: no attitude log). The order of the roll and the flip, not one reading at the end.
    rolledIntoFlip() {
      const H = this.det.attLog;
      if (!H || !H.length) return null;
      const a = this.det.attAt(this.t0),
        b = this.det.attAt(this.t1),
        c = this.det.attAt(this.t1 + ROLL_AFTER);
      if (b[1] >= ROLL_OUT) return 0;
      let over = false;
      for (const h of H) {
        if (h[0] < this.t0 || h[0] > this.t1) continue;
        if (h[1] < UP_INV) over = true;
        else if (over && h[1] > ROLL_BACK) return 0; // the whole roll was made: what follows is another move
      }
      const fwd = a[4] - c[4]; // forward pitch is negative in the log
      return a[4] - b[4] > 60 && fwd >= ROLL_FLIP ? Math.round(fwd) : 0;
    }
    // ---- checks: each returns { ok, val }
    underFirst() {
      const c = this.part && this.part[0];
      if (!c || c.kind !== 'U') return { ok: false, val: 'no pass under' };
      const okT = c.t <= this.t0 + 0.25 && c.t >= this.t0 - 1.0;
      return { ok: okT && c.upY > UP_UPRIGHT && c.fwdDot > 0.2, val: `${(c.t - this.t0).toFixed(2)} s, fwd ${c.fwdDot.toFixed(1)}` };
    }
    notOrbit() {
      const d = this.det,
        a = this.t0 - 0.4,
        b = this.t1 + 0.4;
      // flying straight past a pole sweeps < 180° round it (≈160° inside the orbit radius), so only more than that is an orbit
      const seg = d.orbSegs.some(s => s.t1 > a && s.t0 < b && s.acc > 300) || Object.values(d.orb).some(o => o && o.acc > 300 && o.t1 > a);
      return { ok: !seg };
    }
    noLoopOver(maxRise) {
      const over = this.det.crossLog.some(c => c.kind === 'O' && c.obj === this.objId && c.t > this.t0 - 0.1 && c.t < this.t1 + 0.6);
      const ys = this.fr(this.t0, this.t1).map(x => x.p.y),
        rise = ys.length ? Math.max(...ys) - ys[0] : 0;
      return { ok: !over && rise < maxRise, val: over ? 'went over it' : `rose ${rise.toFixed(1)} m` };
    }
    tracked(frac) {
      const F = this.fr(this.t0, this.t1);
      if (!F.length || this.objId == null) return { ok: this.objId == null, val: 'n/a' };
      const f = F.filter(x => this.view(x) < 70).length / F.length;
      return { ok: f >= frac, val: Math.round(f * 100) + '%' };
    }
    trackedBetween(k1, k2, frac) {
      const a = this.cross(k1),
        b = this.cross(k2);
      if (!a || !b || b.t <= a.t) return { ok: true, val: 'n/a' };
      const F = this.fr(a.t, b.t);
      if (!F.length) return { ok: true, val: 'n/a' };
      const f = F.filter(x => this.view(x) < 70).length / F.length;
      return { ok: f >= frac, val: Math.round(f * 100) + '%' };
    }
    facingAt(kind) {
      const c = this.cross(kind);
      if (!c) return { ok: true, val: 'n/a' };
      const F = this.fr(c.t - 0.35, c.t - 0.05);
      const ok = F.some(x => this.view(x) < 75);
      return { ok };
    }
    quick(ax, maxT) {
      const T = this.toks.filter(k => k.ax === ax).reduce((s, k) => s + (k.t1 - k.t0), 0);
      return { ok: T > 0 && T <= maxT, val: T.toFixed(2) + ' s' };
    }
    looked(dir) {
      const F = this.fr(this.t0, this.t1);
      const ok = F.some(x => {
        const c = this.cam(x);
        return dir === 'up' ? c.y > 0.55 : c.y < -0.55;
      });
      return { ok };
    }
    inverted() {
      return { ok: this.fr(this.t0, this.t1 + 0.1).some(x => x.up.y < UP_INV) };
    }
    invertedAt(kind) {
      const c = this.cross(kind);
      if (!c) return { ok: true, val: 'n/a' };
      return { ok: c.upY < UP_INV, val: 'up ' + c.upY.toFixed(2) };
    }
    invertedNear(kind, a, b) {
      const c = this.cross(kind);
      if (!c) return { na: true };
      return { ok: this.fr(c.t + a, c.t + b).some(x => x.up.y < UP_INV) };
    }
    uprightAt(kind) {
      const c = this.cross(kind);
      if (!c) return { ok: true, val: 'n/a' };
      return { ok: c.upY > UP_UPRIGHT, val: 'up ' + c.upY.toFixed(2) };
    }
    invertedDuring(ax, frac) {
      const k = this.toks.find(x => x.ax === ax);
      if (!k) return { ok: true, val: 'n/a' };
      const F = this.fr(k.t0, k.t1);
      if (!F.length) return { ok: true };
      const f = F.filter(x => x.up.y < UP_INV).length / F.length;
      return { ok: f >= frac, val: Math.round(f * 100) + '%' };
    }
    cleanRoll() {
      const R = this.toks.filter(k => k.ax === 'R');
      if (!R.length) return { ok: false, val: 'no roll' };
      const k = R[R.length - 1],
        rate = k.rateSum / k.n,
        off = k.off / Math.max(1, k.raw);
      return { ok: rate >= 220 && off < 0.8, val: `${Math.round(rate)}°/s` };
    }
    endsUpright() {
      return { ok: this.fr(this.t1, this.t1 + 0.6).some(x => x.up.y > UP_UPRIGHT) };
    }
    endsFacing() {
      if (this.objId == null) return { ok: true, val: 'n/a' };
      return { ok: this.fr(this.t1 - 0.05, this.t1 + 0.4).some(x => this.view(x) < 75) };
    }
    endsBackward() {
      const F = this.fr(this.t1 - 0.1, this.t1 + 0.5).filter(x => Math.hypot(x.v.x, x.v.z) > 0.7);
      if (!F.length) return { ok: true, val: 'slow' };
      const b =
        F.filter(x => (x.v.x * x.f.x + x.v.z * x.f.z) / (Math.hypot(x.v.x, x.v.z) * (Math.hypot(x.f.x, x.f.z) || 1)) < -0.2).length /
        F.length;
      return { ok: b >= 0.5, val: Math.round(b * 100) + '%' };
    }
    heldBetween() {
      // the space between two segments: the quad keeps the attitude the last segment left it in
      const G = [];
      for (let i = 1; i < this.toks.length; i++) {
        const a = this.toks[i - 1].t1,
          b = this.toks[i].t0;
        if (b - a > 0.12) G.push([a, b]);
      }
      if (!G.length) return { na: true };
      const worst = Math.max(...G.map(([a, b]) => this.det.sweptBetween(a, b) / (b - a)));
      return { ok: worst < 120, val: G.map(([a, b]) => (b - a).toFixed(2)).join('/') + ' s air' };
    }
    whipHolds() {
      const P = this.det.poles.find(p => p.id === this.poleId);
      if (!P) return { na: true };
      const F = this.fr(this.t1, this.t1 + 0.6);
      if (F.length < 10) return { na: true };
      const lvl = F.filter(x => x.up.y > UP_UPRIGHT).length / F.length,
        see = this.det.poleView(P, this.t1, this.t1 + 0.6, 65),
        bk = this.det.backFrac(this.t1, this.t1 + 0.6),
        slow = F.every(x => Math.hypot(x.v.x, x.v.z) < 0.8);
      return { ok: lvl >= 0.7 && see >= 0.6 && (bk >= 0.5 || slow), val: `level ${Math.round(lvl * 100)}% view ${Math.round(see * 100)}%` };
    }
    noOverNear(after) {
      const o = this.det.crossLog.some(c => c.kind === 'O' && c.t > this.t0 - 0.5 && c.t < this.t1 + after);
      return { ok: !o };
    }
    loopSweep(min) {
      const ps = this.det.pathSweep(this.t0 - 0.3, this.t1 + 0.3);
      return { ok: Math.abs(ps.sweep) >= min, val: Math.round(Math.abs(ps.sweep)) + '°' };
    }
    // ---- sticks witness. Frames carry the pilot's sticks; no stick movement anywhere near = nothing recorded (n/a)
    sticks(a, b) {
      const F = this.fr(a, b).filter(x => x.rc);
      if (F.length < 3) return null;
      const live =
        F.some(x => Math.abs(x.rc.roll) > 0.05 || Math.abs(x.rc.pitch) > 0.05 || Math.abs(x.rc.yaw) > 0.05) &&
        Math.max(...F.map(x => x.rc.thr)) - Math.min(...F.map(x => x.rc.thr)) > 0.005;
      return live ? F : null;
    }
    commanded() {
      if (!this.toks.length) return { na: true };
      const F = this.sticks(this.t0 - 0.1, this.t1);
      if (!F) return { na: true };
      const key = { R: 'roll', P: 'pitch', Y: 'yaw' };
      let good = 0;
      for (const k of this.toks) {
        const G = F.filter(x => x.t >= k.t0 && x.t <= k.t1);
        if (!G.length) {
          good++;
          continue;
        }
        // stick on that axis, pushed the way the quad turned (pitch stick back = nose up = P+; roll right = R+; yaw stick sign is the sim's)
        const sg = k.ax === 'P' ? -1 : 1,
          f = G.filter(x => Math.abs(x.rc[key[k.ax]]) > 0.2 && Math.sign(x.rc[key[k.ax]]) * sg === k.dir).length / G.length;
        if (f >= 0.3) good++;
      }
      return { ok: good === this.toks.length, val: `${good}/${this.toks.length} rotations` };
    }
    throttle(kind, a, b) {
      const F = this.sticks(a - 0.6, b + 0.2);
      if (!F) return { na: true };
      const base = F.filter(x => x.t < a).map(x => x.rc.thr),
        hov = base.length ? base.reduce((s, x) => s + x, 0) / base.length : 0.35,
        G = F.filter(x => x.t >= a && x.t <= b);
      if (!G.length) return { na: true };
      if (kind === 'punch') {
        const m = Math.max(...G.map(x => x.rc.thr));
        return { ok: m > hov + 0.08 || m > 0.55, val: Math.round(m * 100) + '%' };
      }
      const m = Math.min(...G.map(x => x.rc.thr));
      return { ok: m < Math.min(0.2, hov - 0.1), val: Math.round(m * 100) + '%' };
    }
    // ---- timing witness: phase lengths vs the demo GIFs, scaled to this pilot's speed on each axis (learned live)
    demoTiming() {
      const D = DEMO_TIMING[this.name];
      if (!D || !this.toks.length) return { na: true };
      const T = this.toks.filter(k => k.raw >= 100);
      if (T.length < D.length) return { na: true };
      let ok = 0;
      const vals = [];
      for (let i = 0; i < D.length; i++) {
        const [ax, sec] = D[i],
          k = T[i];
        if (ax !== '*' && k.ax !== ax) return { na: true };
        const want = sec * this.wa.speedFactor(k.ax),
          dur = k.t1 - k.t0;
        vals.push(dur.toFixed(2));
        if (dur >= want * 0.3 && dur <= want * 2.6) ok++;
      }
      return { ok: ok === D.length, val: vals.join('/') + ' s' };
    }
    dove() {
      const c = this.cross('O'),
        u = this.cross('U');
      if (!c || !u) return { ok: true, val: 'n/a' };
      return { ok: this.fr(c.t, u.t).some(x => x.v.y < -1.0) };
    }
  }

  // context tricks read only from how the quad moved around the rotation (a stall, a climb before it): no touch, no pass.
  // One of them never takes part of a longer trick's rotations (pilots, 2026-11-22: Rubik's Cubes read as 360 Stall Rewind
  // or Eject Roll: the half flip in looks like the stall or the climb)
  const SOFT_CTX = new Set(CONTEXT_TRICKS.filter(t => t.req && (t.req.stallIn || t.req.climbBefore) && !t.req.tap).map(t => t.name));
  const coversToks = (c, b) =>
    c.toks.length > b.toks.length && b.toks.every(x => c.toks.some(y => y.ax === x.ax && y.t0 < x.t1 - 0.02 && y.t1 > x.t0 + 0.02));
  function better(c, b) {
    if (!b) return true;
    if ((c.clen || 0) !== (b.clen || 0)) {
      if (b.clen && SOFT_CTX.has(b.name) && coversToks(c, b)) return true;
      if (c.clen && SOFT_CTX.has(c.name) && coversToks(b, c)) return false;
      return (c.clen || 0) > (b.clen || 0);
    }
    if (c.toks.length !== b.toks.length) return c.toks.length > b.toks.length;
    return trickPoints(c.name) > trickPoints(b.name);
  }
  // how the trick has to finish at its last obstacle pass: upright, and flying forward or backward
  function endOK(tr, c) {
    if (!tr.end || !c) return true;
    if (c.upY !== undefined && c.upY < UP_UPRIGHT) return false;
    if (!c.fwdDot) return true; // too slow to tell: don't block
    return tr.end === 'back' ? c.fwdDot < -0.2 : c.fwdDot > 0.2;
  }
  function dropSmall(toks) {
    // ignore small correction rotations (< 110°) anywhere, then re-merge
    const out = [];
    for (const t of toks) {
      if (t.raw < 110) continue;
      const l = out[out.length - 1];
      if (l && l.ax === t.ax && l.dir === t.dir) {
        out[out.length - 1] = { ...l, raw: l.raw + t.raw, t1: t.t1, maxGap: Math.max(l.maxGap || 0, t.t0 - l.t1) };
      } else out.push(t);
    }
    return out;
  }
  function trimNinety(toks) {
    let a = 0,
      b = toks.length;
    while (a < b && toks[a].deg <= 90) a++;
    while (b > a && toks[b - 1].deg <= 90) b--;
    return toks.slice(a, b);
  }

  // ================================================================= SCORING (TPW calculator rules)
  const EXEC_MULT = { CLEAN: 1, SLOPPY: 0.65, MISSED: 0, BUMP: 0.5, CRASH: 0 };
  const REPEAT_MULT = [1, 0.75, 0.5, 0]; // nth time a trick is landed in a run
  const OBST_REPEAT = [1, 1, 1, 1, 0.66, 0.33, 0]; // consecutive tricks on the same obstacle
  const SWITCH_BONUS = [
    [21, 2.0],
    [18, 1.7],
    [15, 1.5],
    [12, 1.35],
    [9, 1.2],
    [6, 1.1],
    [3, 1.05]
  ];
  const TOTW_MULT = [2, 2, 1.5, 1]; // Trick of the Week: 200 / 200 / 150 / 100 %, then 0 (the official rules, 2026-11-25)
  // Long lap tricks and INVERTED under the repeat and back-to-back rules (owner, 2026-12-02, from the rules text: "to prevent spamming
  // the same trick repeatedly"): every two laps of a lap trick after the first two are the trick again, so a long spin pays down the
  // repeat ladder (laps 1-2 100 %, 3-4 75 %, 5-6 50 %, then nothing) and uses up its repeats; an INVERTED stretch is one trick: its
  // seconds pay as before up to INV_CAP of them, the 2nd stretch of a run 75 %, the 3rd 50 %, then nothing, and a stretch straight after
  // another with no trick between is back to back (-50 % compounding, the streak ends).
  const LAP_TRICKS = new Set(['Trippy Spin', 'Orbits', 'Double Rolling Trippy Spin']);
  const INV_CAP = 10;
  const STREAK_MAX = 2; // the streak multiplier tops out at x2 (owner, 2026-11-25, from the official rules' "maxes out at 200 %")
  const KWAD = { K: 'Half Matty', W: 'Wall Tap', A: 'Trippy Switch', D: 'Barani' };
  // Daily K.W.A.D. (owner, agreed 2026-11-20): four tricks a day per map, the same for every pilot, from the date (the board's UTC
  // day) and the map. K and W are open-air tricks flown anywhere (K the simplest, W a step up); A and D are obstacle tricks on a NAMED
  // object of that map (A one of the three classics, D a harder one, on another object where the map has two). Only tricks the bot's
  // flights are called on every time (test/stress.js), and only objects where the bot's flight of every pool trick is called on that
  // object (KWAD_SPOTS, made by tools/kwadspots.js: object -> the pool tricks NOT to ask for there; test/kwad.js checks it). The bonus
  // is the calculator's: 250 a letter, 2000 more for all four. A map with no table (the hidden ones) keeps the book's fixed set.
  const KWAD_K = ['Flip', 'Roll', 'Yaw Spin', 'Inverted Rewind'],
    KWAD_W = ['Double Flip', 'Double Roll', 'Juicy Flick', 'Inverted Yaw Spin', 'Vanny Roll', "Rubik's Cube"];
  const KWAD_A = ['Powerloop', 'Matty Flip', 'Split S'],
    KWAD_D = ['Power Flip', 'Maverick Loop', 'Matty 360', 'Immelmann', 'Power Roll'],
    KWAD_OBJ_TRICKS = [...KWAD_A, ...KWAD_D];
  // a call on a part of the named object counts for it: "Footbridge Rail" / "Footbridge Stairs" are the Footbridge (owner, 2026-11-27: pilots'
  // powerloops round the bridge are mostly called on its rail, which sits over the deck, so today's Powerloop on the Footbridge never lit)
  const kwadOn = (obs, ob) => !!obs && (obs === ob || obs.startsWith(ob + ' '));
  // bob, 2026-12-11: "sometimes the game picks pieces that are impossible to do the trick on, or give little clearance" (a Split S on
  // Haunt's Tower Roof, with the tower under it). Every spot now has to leave a pilot room to loop round it: open air under it, over
  // it and both sides (tools/kwadroom.js), on top of the bot's flights being called there (tools/kwadspots.js). Out: Haunt's Tower Roof
  // and Pink Ring, the playground's Swing Set (trees round it), the ship's Lifeboats, Sawhorses and Crime Scene Tape, TC's Corner Rack
  // Shelf, Clappy's Alley Walkway (a loop in a narrow alley); in: roomy ones on each map. Earlier (2026-12-08, TC) gone: the Dust Trunk and Dust Duct, the Roof Beams, the rack's beams.
  const KWAD_SPOTS = {
    // The Edge (bob, 2026-12-16): outdoor spots only; the bowling alley's Score Monitor Truss and the machine shop's Shop Crane
    // pass the room check too but were left out by hand (indoor loops)
    'edge': {
      'Rock Arch': [],
      'Yard Gantry': [],
      'Pipe Bridge': [],
      'Footbridge': [],
      'Maintenance Bridge': []
    },
    'playground': {
      'Test Bar 1.6 m': [],
      'Test Bar 2.2 m': [],
      'Monkey Bars': [],
      'Jungle Gym': [],
      'Power Lines': [],
      'Scaffold Deck': [],
      'Covered Walkway': []
    },
    'moose': { 'Swing Set': [], 'Climbing Bars': [], 'Power Lines': [] },
    'clappy': {
      'Footbridge': [],
      'Overhead Wires': [],
      'Test Bar 2.2 m': [],
      'Race Gate': [],
      'Footbridge Tower Beam': [],
      'Campus Arch': []
    },
    'tcwarehouse': { 'Scoreboard': [], 'Flag Line': [], 'Dust Pipe Arch': [] },
    'warehouse': { 'Catwalk': ['Split S'], 'Crane Bridge': [], 'Hanging Sign': [], 'Cable Tray': [], 'Yard Gate': [] },
    'ship': { 'DJ Truss': [], 'Crane Boom': [], 'Diving Platform': [] },
    'slackvegan': { 'Water Tower': [] },
    'murderdome': { 'Chain Gate 1': [], 'Witness Me Finish': [], 'Steam Main': [], 'Rebar Gate 1': [], 'War Rig Trailer': [] },
    'haunt': {
      'Swing Set': [],
      'Pink Bridge': [],
      'Overhead Beam': [],
      'Track Beam': [],
      'Hauntland Gate': [],
      'Bowl Beam': [],
      'Shade Beam': [],
      'Coaster Tunnel Roof': []
    }
  };
  // a letter fixed on a map, every day (bob, 2026-12-09: the rack corner doorway with the tubes on top "should be known as the barani
  // door, and should be where kwad objective D is, you have to barani this 'doorway'"). Not checked by the bot (its Barani loops too
  // small there and clips the stack on the shelf); a pilot has the room: open hall east, the bay west, 2.5 m clear over the stack.
  const KWAD_FIXED = { 'tcwarehouse': { D: { trick: 'Barani', obj: 'Barani Door' } } };
  // My tricks badges (owner, 2026-12-09: "make them badges … like in 2k … purely cosmetic"): one per trick, by clean landings the game
  // called. Bronze 10, Silver 30, Gold 60, Hall of Fame 110, Legend 160, then Legend II, III … every 50. Never a score, a label weight
  // or a detector input. The relay cleans posted pins the same way (`badgeClean` in tools/dropoff-worker.mjs).
  const BADGE_TIERS = [
    { name: 'Bronze', at: 10 },
    { name: 'Silver', at: 30 },
    { name: 'Gold', at: 60 },
    { name: 'Hall of Fame', at: 110 },
    { name: 'Legend', at: 160 }
  ];
  const BADGE_STEP = 50;
  const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const badgeLabel = (i, lvl) =>
    i < 1 ? '' : i < 5 ? BADGE_TIERS[i - 1].name : 'Legend' + (lvl > 1 ? ' ' + (ROMAN[lvl] || String(lvl)) : '');
  // n clean landings -> { i: 0 none, 1 Bronze … 5 Legend; lvl: Legend's level; name; prev / next: the counts either side; nextName }
  function badgeTier(n) {
    n = Math.max(0, Math.floor(+n || 0));
    let i = 0;
    while (i < BADGE_TIERS.length && n >= BADGE_TIERS[i].at) i++;
    if (i < 5) {
      const prev = i ? BADGE_TIERS[i - 1].at : 0,
        next = BADGE_TIERS[i].at;
      return { n, i, lvl: 0, name: badgeLabel(i, 0), prev, next, nextName: BADGE_TIERS[i].name, frac: (n - prev) / (next - prev) };
    }
    const lvl = 1 + Math.floor((n - 160) / BADGE_STEP),
      prev = 160 + (lvl - 1) * BADGE_STEP,
      next = prev + BADGE_STEP;
    return { n, i: 5, lvl, name: badgeLabel(5, lvl), prev, next, nextName: badgeLabel(5, lvl + 1), frac: (n - prev) / BADGE_STEP };
  }
  // pinned badges as posted on a run: up to 3 of [trick name, tier 1-5, Legend level]; anything else is dropped
  function badgeClean(v) {
    if (!Array.isArray(v)) return [];
    const out = [];
    for (const b of v.slice(0, 3)) {
      if (!Array.isArray(b) || typeof b[0] !== 'string') continue;
      const nm = b[0]
          .replace(/[^A-Za-z0-9 '.\/-]/g, '')
          .trim()
          .slice(0, 40),
        i = Math.floor(+b[1]),
        lvl = Math.floor(+b[2]) || 0;
      if (!nm || !(i >= 1 && i <= 5)) continue;
      out.push([nm, i, i === 5 ? Math.max(1, Math.min(99, lvl || 1)) : 0]);
    }
    return out;
  }
  function dailyKwad(map, day, has) {
    const T = KWAD_SPOTS[map];
    if (!T || !/^\d{4}-\d\d-\d\d$/.test(String(day))) return null;
    const objs = Object.keys(T).filter(o => !has || has(o));
    if (!objs.length) return null;
    let h = 2166136261;
    for (const c of day + '|' + map) {
      h ^= c.charCodeAt(0);
      h = Math.imul(h, 16777619);
    }
    let z = h >>> 0;
    const r = () => {
        z = (z + 0x6d2b79f5) | 0;
        let t = Math.imul(z ^ (z >>> 15), 1 | z);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      pick = a => a[Math.floor(r() * a.length) % a.length];
    const K = pick(KWAD_K),
      Wt = pick(KWAD_W),
      oA = pick(objs),
      okA = KWAD_A.filter(t => !T[oA].includes(t)),
      A = pick(okA.length ? okA : KWAD_A);
    const rest = objs.filter(o => o !== oA),
      oD = rest.length ? pick(rest) : oA,
      okD = KWAD_D.filter(t => !T[oD].includes(t)),
      D = pick(okD.length ? okD : KWAD_D);
    const fD = (KWAD_FIXED[map] || {}).D,
      dD = fD && (!has || has(fD.obj)) ? { trick: fD.trick, obj: fD.obj } : { trick: D, obj: oD };
    return { day, map, K: { trick: K }, W: { trick: Wt }, A: { trick: A, obj: oA }, D: dD };
  }
  // Rotating Trick of the Week (bob, 2026-12-10): three tricks a week, the same for everyone, from Monday 00:00 UTC (the boards' week):
  // one from each pool (Beginner, Novice, Intermediate or harder), confirmed tricks only, that can be flown on any official map. Each
  // pool is walked in its own fixed shuffled order, one step a week, so a trick never comes back the next week and every trick in a pool
  // comes round before any comes twice. A week set by hand (totw.txt -> setTotwWeeks) wins. Week 0 = TOTW_EPOCH.
  const TOTW_POOLS = [
    ['Split S', 'Maverick Loop', 'Double Flip', 'Double Roll', 'Inverted Rewind', 'Vanny Roll', 'Beginner Matty', 'Wall Tap', 'Wall Ride'],
    ['Powerloop', 'Matty Flip', 'Juicy Flick', 'Snapback', 'Immelmann', 'Mavvy Roll', 'Anti Matty', '540 Split S', 'Slide Disarm'],
    [
      "Rubik's Cube",
      'Half Matty',
      'Power Flip',
      'Matty Twister',
      'Splitback',
      'Split Yaw',
      'Blind Loop',
      "Cubik's Rube",
      'Power Matty',
      'Trippy Spin',
      'Inverted Yaw Spin',
      'Matty 360',
      'Power Roll',
      'Barani'
    ]
  ];
  const TOTW_FIXED = ['Split S', 'Powerloop', 'Matty Flip']; // the set before the rotation, and the Node tests' default
  const TOTW_EPOCH = Date.UTC(2026, 11, 7); // Monday 2026-12-07
  let TOTW_WEEKS = {}; // { 'YYYY-MM-DD' (a Monday): [names] } set by hand
  function weekOf(t) {
    // the Monday (UTC) of the week holding time t (ms, a Date or 'YYYY-MM-DD'), as 'YYYY-MM-DD'
    const d = new Date(typeof t === 'string' ? t + (t.length === 10 ? 'T00:00:00Z' : '') : t == null ? Date.now() : t);
    if (!Number.isFinite(d.getTime())) return null;
    const day = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()),
      dow = (new Date(day).getUTCDay() + 6) % 7;
    return new Date(day - dow * 864e5).toISOString().slice(0, 10);
  }
  function totwPerm(n, seed) {
    let z = seed >>> 0;
    const r = () => {
        z = (z + 0x6d2b79f5) | 0;
        let t = Math.imul(z ^ (z >>> 15), 1 | z);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      },
      a = [...Array(n).keys()];
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1)) % (i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  const TOTW_PERMS = TOTW_POOLS.map((P, i) => totwPerm(P.length, 0x70740 + i * 7919));
  function weeklyTotw(t) {
    const week = weekOf(t);
    if (!week) return { week: null, tricks: TOTW_FIXED.slice(), by: 'fixed' };
    if (TOTW_WEEKS[week] && TOTW_WEEKS[week].length) return { week, tricks: TOTW_WEEKS[week].slice(), by: 'hand' };
    const k = Math.round((Date.parse(week + 'T00:00:00Z') - TOTW_EPOCH) / 6048e5);
    if (k < 0) return { week, tricks: TOTW_FIXED.slice(), by: 'fixed' };
    return { week, tricks: TOTW_POOLS.map((P, i) => P[TOTW_PERMS[i][k % P.length]]), by: 'auto' };
  }
  function setTotwWeeks(v) {
    // { week: [names] } or the text of totw.txt ("2026-12-14: Split S, Powerloop, Matty Flip", '#' starts a comment); names are
    // checked against the book (old names through canonTrick), at most 3 a week; anything else is dropped
    const out = {},
      known = new Set(TRICK_DATA.map(x => x.name.trim()));
    const add = (wk, names) => {
      const w = weekOf(String(wk).trim());
      if (!w || w !== String(wk).trim()) return;
      const N = [...new Set((names || []).map(n => canonTrick(String(n).trim())).filter(n => known.has(n)))].slice(0, 3);
      if (N.length) out[w] = N;
    };
    if (typeof v === 'string') {
      for (const line of v.split(/\r?\n/)) {
        const m = line.replace(/#.*/, '').match(/^\s*(\d{4}-\d\d-\d\d)\s*:\s*(.+)$/);
        if (m) add(m[1], m[2].split(','));
      }
    } else if (v && typeof v === 'object') for (const k in v) add(k, Array.isArray(v[k]) ? v[k] : []);
    TOTW_WEEKS = out;
    return out;
  }
  // Weekly events (bob, 2026-12-10): one a week, Monday 00:00 UTC to the next Monday, the same for everyone, judged from the board's
  // cards of posted 2:00 Sessions (tools/dropoff-worker.mjs `scoreCard`: s score, m map, nb no bumps, cb biggest combo, k K.W.A.D.
  // letters, tr tricks that paid). The formats take turns; a map event walks the maps in the rotation. `key` ranks a card (higher is
  // better, ties to the higher score, then the earlier run); null = the card does not count.
  const EVENT_FORMATS = [
    { id: 'map', name: 'Map of the Week', what: m => `Best 2:00 Session score on ${m}.`, unit: 'pts' },
    {
      id: 'totw',
      name: 'Trick of the Week Hunt',
      what: () => 'Land the most Tricks of the Week in one 2:00 Session, any map. Ties go to the higher score.',
      unit: 'of 3'
    },
    { id: 'clean', name: 'Clean Sweep', what: () => 'Best 2:00 Session with not one bump or crash, any map.', unit: 'pts' },
    { id: 'combo', name: 'Combo King', what: () => 'Biggest single combo in a posted 2:00 Session, any map.', unit: 'pts' },
    {
      id: 'kwad',
      name: 'K.W.A.D. Hunt',
      what: () => "Most of the day's K.W.A.D. letters in one 2:00 Session, any map. Ties go to the higher score.",
      unit: 'letters'
    }
  ];
  // A week set by hand (events.txt -> setEventWeeks, bob, 2026-12-14) wins: "2026-12-14: map house" or "2026-12-21: combo"; other weeks
  // keep their turn in the rotation.
  let EVENT_WEEKS = {};
  function setEventWeeks(v) {
    const out = {},
      ids = new Set(EVENT_FORMATS.map(f => f.id));
    const add = (wk, id, map) => {
      const w = weekOf(String(wk).trim());
      if (!w || w !== String(wk).trim() || !ids.has(id)) return;
      out[w] = { id, map: id === 'map' && map ? String(map).trim().slice(0, 40) : null };
    };
    if (typeof v === 'string') {
      for (const line of v.split(/\r?\n/)) {
        const m = line.replace(/#.*/, '').match(/^\s*(\d{4}-\d\d-\d\d)\s*:\s*([a-z]+)\s*([\w-]*)\s*$/);
        if (m) add(m[1], m[2], m[3]);
      }
    } else if (v && typeof v === 'object') for (const k in v) v[k] && add(k, v[k].id, v[k].map);
    EVENT_WEEKS = out;
    return out;
  }
  function weeklyEvent(t, maps) {
    const week = weekOf(t);
    if (!week) return null;
    const k = Math.round((Date.parse(week + 'T00:00:00Z') - TOTW_EPOCH) / 6048e5);
    if (k < 0) return null;
    const M = (maps || []).filter(Boolean),
      H = EVENT_WEEKS[week],
      F = (H && EVENT_FORMATS.find(f => f.id === H.id)) || EVENT_FORMATS[k % EVENT_FORMATS.length];
    let map = F.id === 'map' && M.length ? M[Math.floor(k / EVENT_FORMATS.length) % M.length] : null;
    if (H && H.id === 'map')
      map = H.map && M.includes(H.map) ? H.map : M.length ? M[(Math.floor(k / EVENT_FORMATS.length) + 1) % M.length] : null;
    const end = new Date(Date.parse(week + 'T00:00:00Z') + 6 * 864e5).toISOString().slice(0, 10); // the Sunday
    return { week, end, k, id: F.id, name: F.name, unit: F.unit, map, totw: weeklyTotw(week).tricks };
  }
  function eventWhat(ev, title) {
    const F = ev && EVENT_FORMATS.find(f => f.id === ev.id);
    return F ? F.what(title || ev.map || '') : '';
  }
  function eventKey(ev, c) {
    if (!ev || !c || typeof c.d !== 'string' || c.d < ev.week || c.d > ev.end) return null;
    const s = +c.s || 0;
    if (ev.id === 'map') return c.m === ev.map ? s : null;
    if (ev.id === 'clean') return c.nb && Array.isArray(c.tr) && c.tr.length ? s : null;
    if (ev.id === 'combo') return +c.cb > 0 ? +c.cb : null;
    if (ev.id === 'kwad') return +c.k > 0 ? +c.k : null;
    if (ev.id === 'totw') {
      const n = (ev.totw || []).filter(x => Array.isArray(c.tr) && c.tr.includes(x)).length;
      return n ? n : null;
    }
    return null;
  }
  // the standings: each pilot NAME's best card (as the boards do), best first
  function eventStandings(ev, cards) {
    const best = new Map();
    for (const c of cards || []) {
      const v = eventKey(ev, c);
      if (v == null) continue;
      const k = String(c.n).toLowerCase(),
        b = best.get(k);
      if (!b || v > b.v || (v === b.v && (+c.s || 0) > (+b.c.s || 0))) best.set(k, { v, c });
    }
    return [...best.values()].sort((a, b) => b.v - a.v || (+b.c.s || 0) - (+a.c.s || 0) || (a.c.at || 0) - (b.c.at || 0));
  }
  // Owner's chain bonuses (2026-11-20, not in the TPW calculator; kept apart from the trick score like K.W.A.D.): every 5th of the
  // same trick in a row in one combo is a set: INFINITY LOOPS for Powerloops, BIG BEN for Matty Flips, worth 2000 × the set's
  // number (5 → 2000, 10 → 4000 more, 15 → 6000 more…). Another trick, a crash, a miss or the combo banking starts over.
  const CHAIN_BONUS = { Powerloop: 'INFINITY LOOPS', 'Matty Flip': 'BIG BEN' },
    CHAIN_SET = 5,
    CHAIN_PTS = 2000;
  const BURRITO_MIN = 1.2,
    BURRITO_UP = 0.65,
    BURRITO_YAW = 120;
  const BURRITO_MAX = 4.5; // s between a Burrito Roll's pass under and its pass back under
  const SWEEP_LOOK = 3.0; // s either side of a slow flip / roll the sweep witness looks for upright
  const PENDULUM_GAP = 1.6; // s from one Half Matty's end to the next one's start, for the Pendulum
  // One thing is often several objects of one name (a bridge's two rails, a wire's spans), and two things can share a name (trees, race
  // gates): same name and lines on the ground at most this far apart (the Footbridge's rails: 2.3 m) is the same thing
  const PENDULUM_APART = 2.5;
  function linesApart(p, q) {
    const to = (x, a, b) => {
      const ux = b.x - a.x,
        uz = b.z - a.z,
        L2 = ux * ux + uz * uz,
        k = L2 > 1e-9 ? Math.max(0, Math.min(1, ((x.x - a.x) * ux + (x.z - a.z) * uz) / L2)) : 0;
      return Math.hypot(x.x - a.x - ux * k, x.z - a.z - uz * k);
    };
    const side = (a, b, c) => Math.sign((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
    const [a, b] = p,
      [c, d] = q;
    if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0) return 0; // they cross
    return Math.min(to(a, c, d), to(b, c, d), to(c, a, b), to(d, a, b));
  }
  function pendulumStep(chain, p) {
    if (p.name !== 'Half Matty') return { name: p.name, chain: [] };
    const ob = p.obstacle || null;
    if (!ob || ob === 'open air') return { name: p.name, chain: [] }; // it swings round one object: three in empty air are three Half Mattys
    const H = (chain || []).filter(h => h.obstacle === ob && !(h.at && p.at && linesApart(h.at, p.at) > PENDULUM_APART)),
      run = H.length && p.t0 - H[H.length - 1].t <= PENDULUM_GAP ? H : [];
    return run.length >= 2 ? { name: 'Half Matty Pendulum', chain: [] } : { name: p.name, chain: [...run, { t: p.tDone, obstacle: ob, at: p.at || null }] };
  }
  // Gap points (owner, 2026-11-20; not in the TPW calculator, kept on their own line like K.W.A.D. and the chain bonuses): every gap
  // flown through, armed, is a small trick that keeps the combo alive, worth GAP_MIN..GAP_MAX by how tight it is for the pilot's
  // whoop (its short side in quad widths: ~3 widths or less = 75, 15 or more = 25), halved each time the same gap repeats in one combo.
  const GAP_MIN = 25,
    GAP_MAX = 150,
    GAP_STEP = 0.1524,
    GAP_PER = 25; /* the site's Gaps (owner, 2026-11-23): 150 through 6 in or less on the short side, 25 less per 6 in more (125 at 12 in, 100 at 18 in), never under 25 */
  // Gap call-out names (owner, 2026-11-27: "proper gap names per map"): GAP_NAMES by the object's name (after " opening" / "mouth" are
  // dropped); a gap the Surveyor found under something (`low`) is "Under the <thing>"; otherwise the object's name with trailing numbers
  // dropped. The Trick Park keeps its sizes (its names read like a lab sheet). The call-out shows it as "<NAME> GAP" unless it already
  // reads as a place ("Under the …", "Tunnel", "Door", …).
  const GAP_NAMES = {
    'Dock Door': 'Through the Dock Door',
    'Hockey Net': 'He Shoots, He Scores',
    "bob's Standee": "Through bob's Legs",
    'Shop Doorway': 'Through the Shop Doorway',
    'Green Door': 'Through the Green Door',
    'Office Door': 'Through the Office Door',
    'Lobby': 'Into the Lobby',
    'Duct Arch': 'Under the Dust Duct',
    'Saw Room Roll-up Door': 'Through the Roll-up Door',
    'Saw Room Doorway': 'Into the Saw Room',
    'CNC Gantry': 'Under the CNC Gantry',
    'Dust Pipe Arch': 'Under the Dust Pipe Arch',
    'Rack Top Tube': 'Through the Rack Top Tube',
    'Kitchen Door': 'Through the Green Door',
    'Kitchen Back Door': "Through the Kitchen's Back Door",
    'Kitchen Doorway': 'Into the Kitchen',
    'Back Passage Door': 'Into the Back Passage',
    'First Aid Door': 'Into the First Aid Room',
    'Print Room Door': 'Into the Print Room',
    'Back Hall Door': 'Into the Back Hall',
    'Paint Room Door': 'Into the Paint Room',
    'Saw Room': 'Into the Saw Room',
    'Saw Room Roll-up': 'Through the Roll-up Door',
    'Showroom Doors': 'Into the Showroom',
    'Back Office Door': 'Into the Back Office',
    'Dark Room Door': 'Into the Dark Room',
    'Grey Hall Door': 'Into the Grey Hall',
    'Barani Door': 'Through the Barani Door',
    'Rack Corner Doorway': 'Through the Barani Door',
    'Dip Gap': 'Into the Dip',
    'Rack Corner End': 'Round the End of the Rack',
    'Lobby Cube Low': 'Through the Lobby Cube',
    'Lobby Cube High': 'Through the Upper Lobby Cube',
    'Lobby Cube Middle': 'Up Through the Lobby Cubes',
    'Doorway Tube': 'Through the Tube Over the Doorway',
    'Forklift Mast': 'Through the Forklift Mast',
    'Forklift Cab': 'Through the Forklift Cab',
    'Wooden Doorway': 'Through the Wooden Doorway',
    'Round Window': 'Through the Round Window',
    'Inukshuk': 'Under the Inukshuk',
    'Crate Tunnel': 'Crate Tunnel',
    'Step Ladder': 'Through the Step Ladder',
    'Spray Booth': 'Into the Spray Booth',
    'Split Birch': 'Split Birch',
    'Swing Set': 'Through the Swing Set',
    'Tire': 'Tire Tunnel',
    'Trunk Gap': 'Trunk Gap',
    'Race Gate': 'Race Gate',
    'Alley': 'Alley Run',
    'Cube top': 'Cube Top',
    'Cube west': 'Cube Side',
    'Cube north': 'Cube Side',
    'Cube east': 'Cube Side',
    'Cube south': 'Cube Side',
    'Trailer underside': 'Under the Trailer',
    'Box Truck underside': 'Under the Box Truck',
    'Rack Upright': 'Under the Rack',
    'Container Tunnel': 'Container Tunnel',
    'War Rig Cab window': 'War Rig Window',
    'The Pit Hole': 'The Pit',
    'Witness Me Finish': 'Witness Me',
    'Blood Oath Gantry': 'Blood Oath',
    'Labyrinth Entrance': 'Into the Labyrinth',
    'Labyrinth Exit': 'Out of the Labyrinth',
    'Spine Top': 'Down the Spine',
    'Spine Bottom': 'Out of the Spine',
    'Lobby Arch': 'Lobby Arch',
    'Circular Gap': 'Sky Lobby Round Window',
    'Spine Window': 'Spine Window',
    'Subway Car Door': 'Subway Car Door',
    'Subway Car End Door': 'Subway Car End Door',
    'Yellow Fever Gate': 'Yellow Fever Gate',
    'Bus Shelter': 'Through the Bus Shelter',
    'Footbridge Portal West': 'Through the Bridge Portal',
    'Footbridge Portal East': 'Through the Bridge Portal',
    'Footbridge Tower': 'Through the Bridge Tower',
    'Footbridge Tower Top Gap': 'Over the Tower Beam',
    'Campus Bridge Portal West': 'Through the Campus Bridge Portal',
    'Campus Bridge Portal East': 'Through the Campus Bridge Portal',
    'Campus Bridge Tower': 'Through the Campus Bridge Tower',
    'Campus Bridge Tower Top Gap': 'Over the Campus Tower Beam',
    'Campus Breezeway': 'Through the Breezeway',
    'Campus Arcade': 'Through the Arcade',
    'Campus Passage': 'Through the Campus Passage',
    'Bell Tower': 'Through the Bell Tower',
    'Truss Frame': 'Through the Truss',
    'Pagoda Window': 'Through the Pagoda',
    'Pagoda Upper Window': 'Through the Pagoda Top',
    'Pagoda Well': 'Up Through the Pagoda',
    'Campus Arch': 'Through the Campus Arch',
    'Lifeboat Squeeze': 'Lifeboat Squeeze',
    'Chandelier Hoop': 'Chandelier Hoop',
    'Slide Tube': 'Slide Tube',
    'Tunnel': 'Tunnel',
    // Koolaid School Haunt's Hauntland and skate park (2026-11-30)
    'Coaster Bay': 'Through the Coaster Supports',
    'Coaster Station': 'Through the Coaster Station',
    'Coaster Tunnel': 'Coaster Tunnel',
    'Hauntland Gate': 'Through the Hauntland Gate',
    'Ferris Wheel': 'Through the Ferris Wheel',
    'Carousel': 'Through the Carousel',
    'Shade Frame Bay': 'Through the Shade Frame',
    'Full Pipe': 'Through the Full Pipe',
    'Skate Wall Window': 'Skate Wall Window'
  };
  const GAP_PLACE =
    /^(under|through|into|out of|down)\b|\b(gap|tunnel|door|doors|doorway|window|arch|squeeze|run|hoop|tube|slot|grid|skylight|bay|alley|spine|pit|witness me|blood oath|top|side|gate|frame|ring)$/i;
  const GOAL_PTS = 500;
  function gapName(name, low) {
    let n = String(name || 'Gap')
      .replace(/\s+(opening|mouth)$/i, '')
      .trim();
    if (!GAP_NAMES[n] && !/ \d+(\.\d+)? m$/.test(n))
      n = n
        .replace(/\s+(\d+|[A-Z]\d?)$/, '')
        .replace(/\s+(\d+|[A-Z]\d?)$/, '')
        .replace(/ Car \d+ /, ' Car ')
        .replace(/\s+(North|South|East|West)$/, '')
        .trim();
    if (GAP_NAMES[n]) return GAP_NAMES[n];
    if (/ \d+(\.\d+)? m$/.test(n)) return n; // the Trick Park: "Gap Gate 0.7 m", "Knife Slot 0.2 m"
    return low ? 'Under the ' + n : n;
  }
  function gapLabel(name, low) {
    const n = gapName(name, low);
    return GAP_PLACE.test(n) || / \d+(\.\d+)? m$/.test(n) ? n : n + ' Gap';
  }
  function gapPoints(narrow) {
    const over = Math.max(0, (narrow - GAP_STEP) / GAP_STEP);
    return Math.max(GAP_MIN, Math.min(GAP_MAX, Math.round((GAP_MAX - GAP_PER * over) / 5) * 5));
  }
  // INVERTED (owner, 2026-11-25): in 3D mode, every full second upside-down (up.y under INV_UP: within ~45 deg of flat on its back) in
  // the air, armed, scores INV_PTS. Any touch, a crash or disarming ends the stretch; seconds already scored stay. step() returns how
  // many seconds this step completed (0 or 1) and keeps `run`, the seconds in the current stretch.
  const INV_PTS = 200,
    INV_UP = UP_BACK,
    INV_STEP = 50,
    INV_MAX = 1000;
  // the longer it lasts, the more each second pays (owner, 2026-11-27): second n of a stretch pays INV_PTS + INV_STEP x (n - 1), up to INV_MAX
  const invPts = n => Math.min(INV_MAX, INV_PTS + INV_STEP * Math.max(0, (n | 0) - 1));
  class InvertedTimer {
    constructor() {
      this.t = 0;
      this.run = 0;
      this.on = false;
    }
    stop() {
      const r = this.run;
      this.t = 0;
      this.run = 0;
      this.on = false;
      return r;
    }
    step(dt, s) {
      // s: { mode3d, armed, crashed, contact, upY }
      if (!s.mode3d || !s.armed || s.crashed || s.contact || !(s.upY < INV_UP)) {
        this.stop();
        return 0;
      }
      this.on = true;
      this.t += dt;
      if (this.t < 1) return 0;
      this.t -= 1;
      this.run++;
      return 1;
    }
  }
  class ScoreKeeper {
    constructor(totw, kwad) {
      this.totw = totw || TOTW_FIXED.slice();
      this.kw = kwad || null;
      this.reset();
    } // kwad: the day's set (dailyKwad); none = the book's fixed four
    reset() {
      this.total = 0;
      this.trickScore = 0;
      this.streak = 1;
      this.streakCount = 0;
      this.maxStreak = 1;
      this.counts = {};
      this.prev = null;
      this.b2b = 1;
      this.lastObstacle = null;
      this.obstRun = 0;
      this.uniqueObs = new Set();
      this.kwad = {};
      this.kwadBonus = 0;
      this.chain = null;
      this.chainBonus = 0;
      this.chains = [];
      this.gapBonus = 0;
      this.gapN = 0;
      this.gapSeen = {};


      this.invBonus = 0;
      this.invN = 0;
      this.invBest = 0;


      this.gapBest = null;
      this.log = [];
      this.totwCounts = {};
      this.biggest = null;
      this.lapHeld = null;
    }
    // A lap trick banks lap by lap (bob, 2026-12-15: "a lap should count"): as each whole lap of a live Trippy Spin / Orbits / Double
    // Rolling Trippy Spin is flown, what its call would score with those laps (graded CLEAN, every multiplier as it stands now) goes into
    // the score at once and is held. The call at the orbit's end settles it: add() takes the held points back and scores the call as
    // always, so the end result is what it was; only when it counts changes. A spin whose call never comes keeps its banked laps.
    lapPreview(ev) {
      const c = Object.assign(Object.create(Object.getPrototypeOf(this)), this, {
        counts: { ...this.counts },
        totwCounts: { ...this.totwCounts },
        kwad: { ...this.kwad },
        chains: this.chains.slice(),
        chain: this.chain ? { ...this.chain } : null,
        uniqueObs: new Set(this.uniqueObs),
        log: [],
        lapHeld: null
      });
      return c.add(ev);
    }
    lapBank(name, laps, obstacle) {
      const L = Math.floor(+laps || 0),
        h = this.lapHeld;
      if (!LAP_TRICKS.has(name) || L < 1) return null;
      if (h && h.name === name && h.laps >= L) return null;
      if (h && h.name !== name) this.lapDrop();
      const was = this.lapHeld ? this.lapHeld.net : 0,
        r = this.lapPreview({ name, exec: 'CLEAN', laps: L, basePts: Math.round((trickPoints(name) * L) / 2), obstacle, live: true }),
        net = r ? r.net : 0;
      this.lapHeld = { name, laps: L, net };
      this.trickScore += net - was;
      this.retotal();
      return { name, laps: L, net, add: net - was };
    }
    lapDrop() {
      const h = this.lapHeld;
      if (!h) return 0;
      this.lapHeld = null;
      this.trickScore -= h.net;
      this.retotal();
      return h.net;
    }
    retotal() {
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
    }
    add(ev) {
      const held = this.lapHeld && LAP_TRICKS.has(ev.name) ? this.lapDrop() : null; // laps banked live: settled by this call
      let base = ev.basePts ?? trickPoints(ev.name),
        uses = 1,
        lapLadder = false;
      if (LAP_TRICKS.has(ev.name) && Number.isFinite(ev.laps) && ev.laps > 2 && ev.exec !== 'MISSED' && ev.exec !== 'CRASH') {
        // a long spin: each further two laps is the trick again, paid down the ladder from where this run's repeats stand
        const book = trickPoints(ev.name),
          pairs = ev.laps / 2,
          isTotw = this.totw.indexOf(ev.name) >= 0,
          n0 = (isTotw ? this.totwCounts : this.counts)[ev.name] || 0,
          at = k => (isTotw ? (TOTW_MULT[k] ?? 0) : REPEAT_MULT[Math.min(k, 3)]);
        let f = 0;
        uses = Math.ceil(pairs - 1e-9);
        for (let k = 0; k < uses; k++) f += at(n0 + k) * Math.min(1, pairs - k);
        base = Math.round(book * f);
        lapLadder = true;
      }
      if (ev.exec !== 'CRASH') this.invLast = false; // a trick between two INVERTED stretches: not back to back
      if (ev.exec === 'MISSED') {
        this.streak = 1;
        this.streakCount = 0;
      } // a failed trick breaks the streak (official rules); it scores nothing below and is no repeat
      if (ev.exec === 'CRASH') {
        this.streak = 1;
        this.streakCount = 0;
        this.prev = null;
        this.chain = null;
        this.log.push({ ...ev, net: 0 });
        return { ...ev, net: 0, base: 0, streak: this.streak };
      }
      if (!base && !lapLadder) return null;
      const execM = EXEC_MULT[ev.exec] ?? 1;
      const n = this.counts[ev.name] || 0;
      const totwIdx = this.totw.indexOf(ev.name);
      let repeatM = REPEAT_MULT[Math.min(n, 3)],
        totwM = 1;
      if (totwIdx >= 0) {
        const c = this.totwCounts[ev.name] || 0;
        totwM = TOTW_MULT[c] ?? 0;
        repeatM = 1;
      }
      if (lapLadder) {
        repeatM = base > 0 ? 1 : 0; // already paid down the ladder above
        totwM = 1;
      }
      this.b2b = this.prev === ev.name ? this.b2b + 1 : 1;
      const b2bM = Math.pow(0.5, this.b2b - 1);
      let obsM = 1;
      if (ev.obstacle) {
        this.obstRun = this.lastObstacle === ev.obstacle ? this.obstRun + 1 : 0;
        obsM = OBST_REPEAT[Math.min(this.obstRun, 6)];
        this.lastObstacle = ev.obstacle;
        this.uniqueObs.add(ev.obstacle);
      }
      const streakM = this.streak;
      const net = Math.round(base * execM * repeatM * totwM * b2bM * obsM * streakM);
      // the streak, by the official rules (owner, 2026-11-25; it was the spreadsheet's): every clean or sloppy trick adds its BASE value
      // / 10000 (850 points: +8.5 %) for the tricks after it, up to STREAK_MAX; a repeat worth 0 % adds nothing (owner); a bump ends it
      if (ev.exec === 'BUMP' || this.b2b > 1) {
        // a bump ends the streak; so does a back-to-back repeat (the rules text: it "will also terminate the current combo multiplier")
        this.streak = 1;
        this.streakCount = 0;
      } else if (ev.exec === 'CLEAN' || ev.exec === 'SLOPPY') {
        if (repeatM * totwM > 0 && base > 0) {
          this.streak = Math.min(STREAK_MAX, this.streak + base / 10000);
          this.streakCount++;
        }
      }
      this.maxStreak = Math.max(this.maxStreak, this.streak);
      if (ev.exec !== 'MISSED') {
        this.counts[ev.name] = n + uses;
        if (totwIdx >= 0) this.totwCounts[ev.name] = (this.totwCounts[ev.name] || 0) + uses;
      }
      this.last = { i: this.log.length, streak0: streakM, execM }; // for lateBump
      this.prev = ev.name;
      let kwadHit = null;
      for (const L in KWAD) {
        const k = this.kw ? this.kw[L] : KWAD[L],
          nm = k && (k.trick || k),
          ob = k && k.obj; // a daily A / D letter needs its named object
        if (nm === ev.name && (!ob || kwadOn(ev.obstacle, ob)) && !this.kwad[L] && ev.exec !== 'MISSED') {
          this.kwad[L] = true;
          this.kwadBonus += 250;
          kwadHit = L;
          if (Object.keys(this.kwad).length === 4) this.kwadBonus += 2000;
        }
      }
      let chainHit = null;
      if (CHAIN_BONUS[ev.name] && ev.exec !== 'MISSED') {
        this.chain = this.chain && this.chain.name === ev.name ? { name: ev.name, n: this.chain.n + 1 } : { name: ev.name, n: 1 };
        if (this.chain.n % CHAIN_SET === 0) {
          const k = this.chain.n / CHAIN_SET,
            pts = CHAIN_PTS * k;
          this.chainBonus += pts;
          chainHit = { title: CHAIN_BONUS[ev.name], n: this.chain.n, pts };
          this.chains.push(chainHit);
        }
      } else this.chain = null;
      this.trickScore += net;
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
      const rec = { ...ev, base, net, execM, repeatM, b2bM, obsM, streakM, totwM, kwadHit, chainHit, ...(held !== null ? { held } : {}) };
      if (!this.biggest || net > this.biggest.net) this.biggest = rec;
      this.log.push(rec);
      return rec;
    }
    chainBreak() {
      this.chain = null;
      this.gapSeen = {};

    }
    gap(c, qW) {
      // a gap flown through: { label, pts, base, repeat }
      const k = c.obj,
        rep = this.gapSeen[k] || 0,
        base = gapPoints(c.narrow ?? 1, qW),
        pts = Math.round(base * Math.pow(0.5, rep));
      this.gapSeen[k] = rep + 1;
      this.gapBonus += pts;
      this.gapN++;
      const r = { label: gapLabel(c.name, c.low), pts, base, repeat: rep };
      if (!this.gapBest || base > this.gapBest.base) this.gapBest = r;
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
      return r;
    }
    // a slide disarm into a hockey net (TC Warehouse; owner, 2026-12-08: "you should get the 'he shoots, he scores' bonus from just
    // disarm sliding into the net"): GOAL_PTS on the gap line, halved each time the same net scores again in one combo
    goal(k) {
      const key = 'goal:' + k,
        rep = this.gapSeen[key] || 0,
        pts = Math.round(GOAL_PTS * Math.pow(0.5, rep));
      this.gapSeen[key] = rep + 1;
      this.gapBonus += pts;
      this.gapN++;
      this.goalN = (this.goalN || 0) + 1;
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
      return { label: 'He Shoots, He Scores', pts, base: GOAL_PTS, repeat: rep };
    }
    // The last trick scored clean or sloppy, and the quad knocked into something on the way out (owner, 2026-11-21: pilots graded
    // such calls "bump"): it is a BUMP after all. Its points drop to a bump's and the streak is what a bump leaves it at.
    // Returns the points taken back, or 0 when there was nothing to change.
    lateBump() {
      const L = this.last,
        e = L && this.log[L.i];
      if (!e || (e.exec !== 'CLEAN' && e.exec !== 'SLOPPY') || !(L.execM > 0)) return 0;
      const net = Math.round((e.net * EXEC_MULT.BUMP) / L.execM),
        back = e.net - net;
      e.exec = 'BUMP';
      e.execM = EXEC_MULT.BUMP;
      e.net = net;
      e.late = true;
      this.trickScore -= back;
      this.streak = 1;
      this.streakCount = 0;
      this.last = null;
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
      return back;
    }
    // INVERTED (owner, 2026-11-25; 3D mode only): one more full second upside-down in the air. INV_PTS each, no repeat penalty, no
    // streak, its own line like gaps. run = seconds in this stretch so far.
    inverted(run) {
      run = run || 1;
      if (run === 1) {
        // a new stretch: one more INVERTED this run (the repeat ladder), back to back if no trick came since the last one
        this.invStretch = (this.invStretch || 0) + 1;
        this.invB2b = this.invLast ? (this.invB2b || 1) + 1 : 1;
        if (this.invB2b > 1) {
          this.streak = 1;
          this.streakCount = 0;
        }
        this.invLast = true;
        this.invMult = REPEAT_MULT[Math.min(this.invStretch - 1, 3)] * Math.pow(0.5, this.invB2b - 1);
      }
      const m = this.invMult ?? 1,
        p = run > INV_CAP ? 0 : Math.round(invPts(run) * m);
      this.invBonus += p;
      this.invN++;
      this.invBest = Math.max(this.invBest, run | 0);
      this.total = Math.round(
        this.trickScore * this.switchMult() + this.kwadBonus + this.chainBonus + this.gapBonus + this.invBonus
      );
      return p;
    }
    // a bump or a ground tap BETWEEN tricks (official rules): no trick loses points, the streak ends. True when there was one to lose.
    bumpBetween() {
      const had = this.streak > 1;
      this.streak = 1;
      this.streakCount = 0;
      this.last = null;
      return had;
    }
    switchMult() {
      const u = this.uniqueObs.size;
      for (const [k, m] of SWITCH_BONUS) if (u >= k) return m;
      return 1;
    }
  }

  // ================================================================= Betaflight diff import
  // Betaflight's filters and PID extras from a diff (CLI names, text values) or a Blackbox header (numbers, "min,max" pairs)
  const BF_LPF = ['PT1', 'BIQUAD', 'PT2', 'PT3'];
  function bfFilters(set, found = []) {
    const o = {},
      has = k => set[k] !== undefined && set[k] !== '',
      num = k => +String(set[k]).split(',')[0];
    const typ = k => {
      const v = String(set[k]).toUpperCase();
      return BF_LPF.includes(v) ? v : BF_LPF[+v] || 'PT1';
    };
    const pair = (k, kmin, kmax) =>
      has(k) && String(set[k]).includes(',')
        ? String(set[k]).split(',').map(Number)
        : [has(kmin) ? +set[kmin] : undefined, has(kmax) ? +set[kmax] : undefined];
    for (const [pre, key, dflt] of [
      ['gyro', 'gyroLpf', 180],
      ['dterm', 'dtermLpf', 90]
    ]) {
      const [lo, hi] = pair(pre + '_lpf1_dyn_hz', pre + '_lpf1_dyn_min_hz', pre + '_lpf1_dyn_max_hz'),
        st = has(pre + '_lpf1_static_hz') ? num(pre + '_lpf1_static_hz') : undefined;
      if (lo > 0) {
        o[key + 'Hz'] = lo;
        o[key + 'MaxHz'] = hi > lo ? hi : 0;
        found.push(pre + '_lpf1_dyn_hz');
      } // Betaflight: a dynamic lowpass wins over the static one
      else if (st !== undefined || lo === 0) {
        o[key + 'Hz'] = st || 0;
        o[key + 'MaxHz'] = 0;
        found.push(pre + '_lpf1_static_hz');
      }
      if (has(pre + '_lpf1_dyn_expo')) o[key + 'Expo'] = num(pre + '_lpf1_dyn_expo');
      if (has(pre + '_lpf1_type')) o[key + 'Type'] = typ(pre + '_lpf1_type');
      if (has(pre + '_lpf2_static_hz')) {
        o[key + '2Hz'] = num(pre + '_lpf2_static_hz');
        found.push(pre + '_lpf2_static_hz');
      }
      if (has(pre + '_lpf2_type')) o[key + '2Type'] = typ(pre + '_lpf2_type');
      void dflt;
    }
    if (has('tpa_rate')) {
      o.tpaRate = num('tpa_rate');
      found.push('tpa_rate');
    }
    if (has('tpa_breakpoint')) o.tpaBreakpoint = Math.max(0, Math.min(1, (num('tpa_breakpoint') - 1000) / 1000));
    if (has('tpa_mode')) o.tpaMode = /^(PD|0)$/i.test(set.tpa_mode) ? 'PD' : 'D';
    for (const [k, key] of [
      ['anti_gravity_gain', 'antiGravity'],
      ['thrust_linear', 'thrustLinear'],
      ['throttle_boost', 'throttleBoost'],
      ['motor_output_limit', 'motorOutputLimit']
    ])
      if (has(k)) {
        o[key] = num(k);
        found.push(k);
      }
    return o;
  }
  // Betaflight 4.5's stock filters and extras (what a fresh flight controller flies)
  const BF_STOCK = {
    gyroLpfHz: 250,
    gyroLpfMaxHz: 500,
    gyroLpfExpo: 5,
    gyroLpfType: 'PT1',
    gyroLpf2Hz: 500,
    gyroLpf2Type: 'PT1',
    dtermLpfHz: 75,
    dtermLpfMaxHz: 150,
    dtermLpfExpo: 5,
    dtermLpfType: 'PT1',
    dtermLpf2Hz: 150,
    dtermLpf2Type: 'PT1',
    tpaRate: 65,
    tpaBreakpoint: 0.35,
    tpaMode: 'D',
    antiGravity: 80,
    thrustLinear: 0,
    throttleBoost: 5,
    motorOutputLimit: 100
  };
  // the sim's own (what an untouched tune flies: the physics as it always was)
  const BF_SIM = {
    gyroLpfHz: 180,
    gyroLpfMaxHz: 0,
    gyroLpfExpo: 5,
    gyroLpfType: 'PT1',
    gyroLpf2Hz: 0,
    gyroLpf2Type: 'PT1',
    dtermLpfHz: 90,
    dtermLpfMaxHz: 0,
    dtermLpfExpo: 5,
    dtermLpfType: 'PT1',
    dtermLpf2Hz: 0,
    dtermLpf2Type: 'PT1',
    tpaRate: 0,
    tpaBreakpoint: 0.35,
    tpaMode: 'D',
    antiGravity: 0,
    thrustLinear: 0,
    throttleBoost: 0,
    motorOutputLimit: 100,
    simMaster: 1,
    simPI: 1,
    simD: 1,
    simFF: 1
  };
  function importDiff(text, tune) {
    const t = JSON.parse(JSON.stringify(tune));
    const set = {};
    const found = [];
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*set\s+(\w+)\s*=\s*(.+?)\s*$/i) || line.match(/^\s*H\s+(\w+):(.*)$/);
      if (m) set[m[1].toLowerCase()] = m[2].trim();
    }
    // Blackbox headers carry the PIDs as "rollPID:41,70,37" and the feedforward as "ff_weight:111,110,111"
    for (const ax of ['roll', 'pitch', 'yaw']) {
      const v = set[ax.toLowerCase() + 'pid'];
      if (v) {
        const [p, i, d] = v.split(',').map(Number);
        if (isFinite(p)) set['p_' + ax] = p;
        if (isFinite(i)) set['i_' + ax] = i;
        if (isFinite(d)) set['d_' + ax] = d;
      }
    }
    if (set.ff_weight && set.ff_weight.includes(','))
      ['roll', 'pitch', 'yaw'].forEach((ax, j) => {
        const v = +set.ff_weight.split(',')[j];
        if (isFinite(v)) set['f_' + ax] = v;
      });
    const num = k => (set[k] !== undefined ? +set[k] : undefined);
    for (const ax of ['roll', 'pitch', 'yaw']) {
      for (const [k, f] of [
        ['p', 'p'],
        ['i', 'i'],
        ['d', 'd'],
        ['f', 'f']
      ]) {
        const v = num(`${k}_${ax}`);
        if (v !== undefined) {
          t.pid[ax][f] = v;
          found.push(`${k}_${ax}`);
        }
      }
      const d4 = num(`d_max_${ax}`); // BF 4.3+ d_max / d_min — use d_max if present
      if (d4 !== undefined && d4 > 0) t.pid[ax].d = Math.max(t.pid[ax].d, d4);
    }
    if (set.rates_type) {
      const rt = set.rates_type.toUpperCase();
      t.ratesType = rt === 'ACTUAL' || rt === 'BETAFLIGHT' || rt === 'KISS' ? rt : t.ratesType;
      found.push('rates_type');
    }
    for (const ax of ['roll', 'pitch', 'yaw']) {
      const rc = num(`${ax}_rc_rate`),
        sr = num(`${ax}_srate`),
        ex = num(`${ax}_expo`);
      const r = t.rates[ax];
      if (t.ratesType === 'ACTUAL') {
        if (rc !== undefined) r.center = rc * 10;
        if (sr !== undefined) r.max = sr * 10;
        if (ex !== undefined) r.expo = ex / 100;
      } else {
        if (rc !== undefined) r.rcRate = rc / 100;
        if (sr !== undefined) r.superRate = sr / 100;
        if (ex !== undefined) r.rcExpo = ex / 100;
      }
      if (rc !== undefined) found.push(`${ax}_rc_rate`);
    }
    if (num('dshot_idle_value') !== undefined) {
      t.idle = num('dshot_idle_value') / 10000;
      found.push('dshot_idle_value');
    }
    if (num('thr_mid') !== undefined) t.thrMid = num('thr_mid') / 100;
    if (num('thr_expo') !== undefined) t.thrExpo = num('thr_expo') / 100;
    if (set.iterm_relax) t.itermRelax = !/^(OFF|0)$/i.test(set.iterm_relax);
    Object.assign(t, bfFilters(set, found));
    return { tune: t, found };
  }

  // Promoted out of draft once 3+ pilots confirmed real reps and confirmations outnumber rejections (owner, 2026-11-29):
  // Trippy Spin (4 pilots), Ceiling Tap (3), Double Rolling Trippy Spin (3, 8 yes / 6 no). The count: docs/DESIGN-LOG.md 2026-11-29.
  // Promoted tricks stay in DETECTABLE by name below.
  const EVENT_TRICKS_DRAFT = [
    'Rollback',
    'Juicy Rollback',
    'Inverted Uh-uh',
    'Corner Climb',
    'Disarm Flip',
    'Disarm Roll',
    'Disarm Spin',
    'Dead Pirate Spin',
    'Disarm Loop',
    'Juicy Tornado',
    'Wall Stick',
    'Jump Rope',
    'Cinnamon Roll',
    'Double Dutch',
    'Side Loop',
    'Burrito Roll',
    'Beginner Switch',
    'Orbits',
    'Trippy Switch',
    'Cradle',
    'Whiplash',
    'Pole Dance',
    'Side-Lock Rewind',
    'Reverse Knife Edge',
    'Reverse Wall Ride'
  ];
  // Where each trick can be flown in the playground, and what the prowhooper.com demo GIF used (docs/tricktionary-reference.md).
  const OVER_UNDER = ['Tree', 'Swing Set', 'Monkey Bars', 'Jungle Gym', 'Slide Tower', 'Covered Walkway', 'the pilot'];
  const SPOT_BY_CAT = {
    'Open Air Tricks': ['open air'],
    'Powerloops': OVER_UNDER,
    'Maverick Loops': OVER_UNDER,
    'Matty Flips': [...OVER_UNDER, 'Picnic Table'],
    'SplitS': OVER_UNDER,
    'Pole Dancing': ['Flagpole', 'Tree', 'Lamp Post', 'Hoop Pole', 'the pilot'],
    'Jump Roping': ['Swing Set', 'Monkey Bars', 'Jungle Gym', 'Slide Tower'],
    'Rewinds': ['Tree', 'Lamp Post', 'Slide Tower', 'the pilot', 'Brick Building'],
    'Wall Tricks': ['Graffiti Wall', 'Brick Building', 'Fence'],
    'Gaps': ['Wall Slot', 'Hoop'],
    'Other Tricks': ['open air']
  };
  const SPOT_OVERRIDE = {
    'Stall Rewind': ['Tree', 'Lamp Post', 'Brick Building'],
    'Building Dive': ['Brick Building'],
    'Ceiling Tap': ['Slide Tower roof'],
    'Maverick Tap Rewind': ['Swing Set', 'Monkey Bars', 'Slide Tower'],
    'Power Switch Tap': ['Swing Set', 'Monkey Bars', 'Slide Tower'],
    'Face Punch': ['the pilot'],
    'Slide Disarm': ['the ground'],
    'Perch': ['Brick Building roof'],
    'Eject Roll': ['Tree', 'Lamp Post', 'Slide Tower', 'Brick Building'],
    'Stellar Eject Roll': ['Tree', 'Lamp Post', 'Brick Building'],
    'Blind Loop': OVER_UNDER,
    'Inverted Yaw Tracking': ['Tree', 'Lamp Post', 'the pilot'],
    'Juicy Flick': ['open air (best tracking an object)'],
    'Snapback': OVER_UNDER,
    'Forani': OVER_UNDER,
    'True Barani': OVER_UNDER
  };
  const DEMO_SPOT = {
    'Flip': 'garage (open air)',
    'Double Flip': 'backyard',
    'Roll': 'at the pilot',
    'Double Roll': 'backyard',
    'Segmented Flips/Rolls': 'street',
    'Yaw Spin': 'through an LED cube',
    'Inverted Rewind': 'backyard',
    'Vanny Roll': 'street',
    "Rubik's Cube": 'street',
    "Cubik's Rube": 'street',
    'Juicy Flick': 'sidewalk',
    'Snapback': 'under a tree',
    'Inverted Yaw Spin': 'street',
    'Inverted Yaw Tracking': 'tree',
    'Powerloop': 'tall statue in a fountain',
    'Immelmann': "through the pilot's legs",
    'Power Split': 'tree',
    'Power Flip': 'tree',
    'Reversed Power Flip': 'indoor cube',
    'Power Swap': "through the pilot's legs",
    'Power Switch': 'tree',
    'Power Roll': 'tree',
    'Inverted 360 Powerloop': 'tree',
    'Barani': 'tree',
    'Maverick Loop': 'tree',
    'Mavvy Roll': 'tree',
    'Half Mavvy': 'indoor gate tower',
    "Mavik's Loop": 'living room',
    'Mavani': 'tree',
    'Donkey Loop': 'tree',
    'Beginner Matty': 'chair',
    'Matty Flip': 'gap between two cars',
    'Matty Twister': 'tree branch',
    'Half Matty': "through the pilot's legs",
    '540 Half Matty': 'tree',
    'Matty 360': 'indoor gate',
    'Forani': 'the pilot (park)',
    'Split S': 'tree',
    '540 Split S': 'tree branch',
    'Splitback': 'gazebo',
    'Split Yaw': 'gazebo',
    'Split Stall Matty Rewind': 'gazebo',
    'Orbits': 'tree',
    'Cradle': 'the pilot',
    'Side-Lock Rewind': 'the pilot',
    'Whiplash': 'tree',
    'Pole Dance': 'tree',
    'Trippy Spin': 'tree',
    'Trippy Switch': 'tree trunk',
    'Double Rolling Trippy Spin': 'tree trunk',
    'Jump Rope': 'indoor striped pole',
    'Cinnamon Roll': 'indoor striped pole',
    'Burrito Roll': 'play structure slide',
    'Side Loop': 'play structure slide',
    'Double Dutch': 'indoor cube',
    'Stall Flip Rewind': 'indoor staircase',
    'Stall 360 Rewind': 'the pilot',
    'Stall Matty Rewind': 'tree',
    'Stall Half Matty Rewind': 'the pilot',
    'Building Dive': 'apartment building',
    'Wall Ride': 'garage door',
    'Wall Tap': 'garage wall',
    'Roll Tap': 'fence',
    'Loop Tap': 'fence',
    'Ceiling Tap': 'hallway ceiling',
    'Reverse Wall Ride': 'house wall',
    'Downtown Tap': 'house wall',
    'Maverick Tap Rewind': 'indoor beam',
    'Power Switch Tap': 'indoor beam',
    'Reverse Knife Edge': 'indoor gate',
    'Ninja Star': 'gap between two tree trunks',
    'Eject Roll': 'indoor cube',
    'Blind Loop': 'tree (site name: Blind Loop)',
    'True Barani': 'tree',
    'Stall Rewind': 'house wall',
    'Beginner Switch': 'gazebo'
  };
  function trickSpots(name, cat) {
    const n = name.trim();
    return { on: SPOT_OVERRIDE[n] || SPOT_BY_CAT[(cat || '').trim()] || ['open air'], demo: DEMO_SPOT[n] || null };
  }
  const DETECTABLE = [
    ...new Set([
      ...OBSTACLE_TRICKS.map(t => t.name),
      ...OPEN_TRICKS.map(t => t.name),
      ...CONTEXT_TRICKS.map(t => t.name),
      ...EVENT_TRICKS_DRAFT,
      'Trippy Spin',
      'Double Rolling Trippy Spin',
      'Maverick Loop',
      'Mavvy Roll',
      'Beginner Matty',
      'Knife Edge',
      'Ninja Star',
      'Wall Tap',
      'Wall Ride',
      'Building Dive',
      'Stall Rewind',
      'Slide Disarm',
      'Perch',
      'Segmented Flips/Rolls',
      'Face Punch',
      'INVERTED'
    ])
  ];
  const DRAFT = new Set([
    ...OBSTACLE_TRICKS.filter(t => t.draft).map(t => t.name),
    ...CONTEXT_TRICKS.filter(t => t.draft).map(t => t.name),
    ...EVENT_TRICKS_DRAFT
  ]);
  function hoverInfo(p) {
    let lo = 0,
      hi = 1;
    const V = 3.75 * (p.bat.cells || 1); // mid-pack voltage
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2;
      const t = motorSteady(p, V * mid).thrust * 4;
      if (t > p.mass * G) hi = mid;
      else lo = mid;
    }
    const s = motorSteady(p, V * hi);
    const amps = 4 * s.current * hi + 0.35;
    return { duty: hi, amps, minutes: ((p.bat.cap * 0.8) / 1000 / amps) * 60 * 0.62 };
  }
  // ---- Replay: recorded rows (TRACE_COLS) through a fresh detector at 1 kHz. Shared by the Node tools and the game.
  // Bot replica (2026-11-17, the pilot's idea): re-fly a stretch of a recorded flight with the REAL physics and the pilot's
  // own recorded sticks, from the recorded position, attitude, velocity and rates, so one checked trick becomes a small,
  // self-contained bot flight that can be flown again for training and validation. A trace has no motor speeds, PID
  // integrators or battery state, so the first `warm` seconds fly "on rails" (state pinned to the recording at every row)
  // while those settle; from `from` the quad flies free on the sticks alone. Rows come back in the trace's columns, with how
  // far the free flight drifted from the recording (metres, degrees). Sticks hold between rows (the trace is 100 Hz).
  function replicaFly(rows, opts) {
    const { params, tune, world } = opts,
      warm = opts.warm ?? 0.8,
      from = opts.from,
      to = opts.to;
    if (!rows || rows.length < 10 || !(to > from)) return null;
    let k = rows.findIndex(r => r[0] >= from - warm);
    if (k < 0) return null;
    const hasV = rows[0].length >= 24,
      hasS = rows[0].length >= 27;
    const d = new Drone(params, tune || {}, world);
    d.reset({ pos: v3(rows[k][1], rows[k][2], rows[k][3]), yaw: 0 });
    if (opts.soc != null) d.soc = opts.soc;
    const pin = (r, r1) => {
      d.pos = v3(r[1], r[2], r[3]);
      d.q = { w: r[4], x: r[5], y: r[6], z: r[7] };
      d.w = v3(r[9] * D2R, -r[10] * D2R, -r[8] * D2R);
      d.vel = hasV
        ? v3(r[21], r[22], r[23])
        : r1
          ? v3((r1[1] - r[1]) / (r1[0] - r[0]), (r1[2] - r[2]) / (r1[0] - r[0]), (r1[3] - r[3]) / (r1[0] - r[0]))
          : v3();
    };
    const qAng = (a, b) => 2 * Math.acos(Math.min(1, Math.abs(a.w * b.w + a.x * b.x + a.y * b.y + a.z * b.z))) * R2D;
    const out = [],
      drift = { pos: 0, ang: 0, at: null };
    d.time = rows[k][0];
    d.armed = true;
    d.crashed = false;
    for (let i = k; i < rows.length - 1 && rows[i][0] <= to; i++) {
      const r = rows[i],
        r1 = rows[i + 1],
        free = r[0] >= from;
      if (!free) pin(r, r1);
      d.armed = !!r[13] || r[13] == null;
      const rc = { thr: r[11], roll: hasS ? r[24] : 0, pitch: hasS ? r[25] : 0, yaw: hasS ? r[26] : 0 };
      const n = Math.max(1, Math.round((r1[0] - r[0]) * 1000));
      let hit = null;
      for (let j = 0; j < n; j++) {
        d.step(rc, 0.001);
        if (d.contactThisStep && d.contactNormal)
          hit = { n: d.contactNormal, obj: d.contactOwner ?? -1, imp: d.lastImpact || 0, g: d.contactGround ? 1 : 0 };
      }
      d.time = r1[0];
      const R = d.pilotRates(),
        f4 = x => +x.toFixed(4),
        f3 = x => +x.toFixed(3);
      out.push([
        f3(d.time),
        f4(d.pos.x),
        f4(d.pos.y),
        f4(d.pos.z),
        +d.q.w.toFixed(5),
        +d.q.x.toFixed(5),
        +d.q.y.toFixed(5),
        +d.q.z.toFixed(5),
        Math.round(R[0]),
        Math.round(R[1]),
        Math.round(R[2]),
        r1[11],
        hit ? 1 : 0,
        d.armed ? 1 : 0,
        d.crashed ? 1 : 0,
        hit ? f3(hit.n.x) : 0,
        hit ? f3(hit.n.y) : 0,
        hit ? f3(hit.n.z) : 0,
        hit ? hit.obj : -1,
        hit ? +hit.imp.toFixed(2) : 0,
        hit ? hit.g : 0,
        f3(d.vel.x),
        f3(d.vel.y),
        f3(d.vel.z),
        hasS ? r1[24] : 0,
        hasS ? r1[25] : 0,
        hasS ? r1[26] : 0
      ]);
      if (free) {
        const e = Math.hypot(d.pos.x - r1[1], d.pos.y - r1[2], d.pos.z - r1[3]),
          a = qAng(d.q, { w: r1[4], x: r1[5], y: r1[6], z: r1[7] });
        if (e > drift.pos) drift.pos = +e.toFixed(3);
        if (a > drift.ang) {
          drift.ang = +a.toFixed(1);
          drift.at = r1[0];
        }
      }
    }
    return { rows: out, drift, from, to, warm, crashed: d.crashed };
  }
  // was this shared flight flown in 3D mode? (its feel snapshot at the end or the start of the run, or its tune)
  function flight3d(p) {
    const f = p && p.summary && p.summary.feel;
    return !!(
      (f && (f.flightMode === '3d' || (f.atStart && f.atStart.flightMode === '3d'))) ||
      (p && p.tune && p.tune.flightMode === '3d') ||
      (p && p.totals && p.totals.m3d) ||
      (p && boardMap(p.map).m3d)
    );
  }
  // 3D-mode runs share the daily board (owner, 2026-12-07; a separate 3D board lasted a few hours that day). A posted run says it was
  // flown in 3D with `totals.m3d` (flight3d reads it). While the 3D board existed, such runs were posted with the map id plus BOARD_3D
  // ("moose3d"); boardMap still turns those back into the map and a 3D mark. A real map id never ends in "3d".
  const BOARD_3D = '3d';
  function boardMap(m) {
    const s = typeof m === 'string' ? m : '';
    return s.endsWith(BOARD_3D) && s.length > BOARD_3D.length && !(globalThis.Sim && globalThis.Sim.MAPS && globalThis.Sim.MAPS[s])
      ? { map: s.slice(0, -BOARD_3D.length), m3d: true }
      : { map: s, m3d: false };
  }
  function replayTrace(rows, opts = {}) {
    const det = new StreamDetector(opts.world);
    det.camTilt = opts.camTilt ?? 20;
    if (opts.pilot) det.setPilot(opts.pilot);
    if (opts.hook) opts.hook(det);
    // a flight flown in 3D mode (`opts.mode3d`, or `rows.mode3d` as tools/evidence.js marks them): tricks from inverted are read
    // in the mirrored frame, as live. A stretch that starts with the quad on its back starts mirrored (a window cut out of a flight
    // has no second of calm before it).
    const m3d = opts.mode3d ?? rows.mode3d ?? false;
    det.mode3d = !!m3d;
    const d = Object.create(Drone.prototype);
    d.armed = true;
    d.crashed = false;
    d.contactThisStep = false;
    const dt = 0.001,
      out = [],
      dbg = [],
      maybes = [],
      hasV = rows[0].length >= 24;
    let k = 0,
      prev = null,
      lastRow = -1;
    const t0 = opts.from ?? rows[0][0],
      t1 = Math.min(opts.to ?? Infinity, rows[rows.length - 1][0]);
    while (k < rows.length - 2 && rows[k + 1][0] <= t0) k++;
    if (m3d) {
      const r = rows[k];
      if (r[13] && !r[14] && qrot(qnorm({ w: r[4], x: r[5], y: r[6], z: r[7] }), v3(0, 1, 0)).y < UP_BACK) det.m3Switch(true);
    }
    for (let t = t0; t < t1 + (opts.tail ?? 1.6); t += dt) {
      while (k < rows.length - 2 && rows[k + 1][0] <= t) k++;
      const a = rows[k],
        b = rows[Math.min(k + 1, rows.length - 1)];
      const span = b[0] - a[0],
        f = span > 0 ? Math.min(1, Math.max(0, (t - a[0]) / span)) : 0;
      const jump = Math.hypot(b[1] - a[1], b[2] - a[2], b[3] - a[3]) > 1.5;
      const L = i => (jump ? (f < 0.5 ? a[i] : b[i]) : a[i] + (b[i] - a[i]) * f);
      d.pos = v3(L(1), L(2), L(3));
      d.q = qnorm({ w: L(4), x: L(5), y: L(6), z: L(7) });
      const rr = [L(8), L(9), L(10)].map(v => v * D2R);
      d.w = v3(rr[1], -rr[2], -rr[0]);
      if (jump && f >= 0.5 && !d._j) {
        det.prevSide = {};
        d._j = true;
        prev = null;
      }
      if (!jump) d._j = false;
      d.vel = hasV ? v3(L(21), L(22), L(23)) : prev ? mul(sub(d.pos, prev), 1 / dt) : v3();
      prev = d.pos;
      const src = f < 0.5 ? a : b;
      d.armed = !!src[13];
      d.crashed = !!src[14];
      const ri = f < 0.5 ? k : k + 1;
      d.contactThisStep = false; // contacts: once per recorded row that had one
      if (src[12] && ri !== lastRow) {
        lastRow = ri;
        d.contactThisStep = true;
        if (src.length >= 21) {
          d.contactNormal = v3(src[15], src[16], src[17]);
          d.contactOwner = src[18];
          d.lastImpact = src[19];
          d.contactGround = !!src[20];
        } else {
          d.contactNormal = v3(0, 1, 0);
          d.contactGround = true;
          d.lastImpact = 1;
          d.contactOwner = -1;
        }
      }
      // sticks (format v2 traces carry them; older ones don't): give the detector the pilot's inputs too
      const rc =
        src.length >= 27 ? { thr: src[11], roll: src[24], pitch: src[25], yaw: src[26] } : { thr: src[11] ?? 0, roll: 0, pitch: 0, yaw: 0 };
      if (d._wasArmed !== undefined && d._wasArmed !== d.armed) det.onArmChange(d, d.armed); // the game tells the detector about arming (Slide Disarm, Perch)
      d._wasArmed = d.armed;
      det.update(d, dt, rc);
      det.postStep(d);
      for (const e of det.drain()) out.push({ ...e, t });
      if (det.maybes && det.maybes.length) for (const m of det.drainMaybes()) maybes.push({ ...m, t });
      if (opts.debug !== false && det.debug && det.debug.length && det.debug[det.debug.length - 1] !== dbg[dbg.length - 1]?.src)
        dbg.push({ ...det.debug[det.debug.length - 1], tAbs: t, src: det.debug[det.debug.length - 1] });
    }
    // a lap trick still being flown when the stretch ends (a long trippy labelled early, re-flown in a window): what it would be
    // called so far, marked `open` (the tools count it as found; nothing is scored from it)
    {
      const L = det.live;
      if (L && L.laps >= 1 && opts.open)
        out.push({
          name: L.name,
          exec: 'OPEN',
          laps: L.laps,
          dur: +Math.max(0, L.t1 - L.t0).toFixed(2),
          obstacle: L.pole,
          toks: [],
          live: true,
          open: true,
          t: t1 + (opts.tail ?? 1.6)
        });
    }
    return { events: out, debug: dbg, det, maybes };
  }

  // ---- Learning from the pilot's own review labels.
  // A review label says "this stretch of my flight was trick X" (or "that call was not a trick"), and the flight's trace
  // carries everything that happened in it: attitude, rotation, position (so every over/under pass and gap is measured
  // again on replay) and the sticks. The learner re-flies each labelled stretch through the detector with a slightly
  // looser pilot profile and keeps a loosening only if it turns labelled misses into hits WITHOUT turning a "not a
  // trick" into a call, losing a call the pilot confirmed, or adding calls in those stretches. Knobs (never tighter than
  // the defaults, each with a hard cap): angle tolerance, how short a full roll/flip may read, how long ago an over/under
  // pass may be and still belong to the trick, how slow a rotation may be, and how much air between segments.
  const LEARN_STEPS = [
    { key: 'tol', what: 'angle tolerance', step: L => L.learn.tol < LEARN_MAX.tol && (L.learn.tol += 10) },
    { key: 'rev', what: 'short-reading rolls and flips', step: L => L.learn.rev < LEARN_MAX.rev && (L.learn.rev += 15) },
    {
      key: 'crossBack',
      what: 'time allowed between an over/under pass and the trick',
      step: L => L.learn.crossBack < LEARN_MAX.crossBack - 1e-6 && (L.learn.crossBack = +(L.learn.crossBack + 0.4).toFixed(2))
    },
    ...['R', 'P', 'Y'].map(ax => ({
      key: 'rate' + ax,
      what: { R: 'slower rolls', P: 'slower flips and loops', Y: 'slower yaw spins' }[ax],
      step: L => {
        const r = (L.rate = L.rate || {}),
          cur = r[ax] || 360;
        if (cur <= 190) return false;
        r[ax] = Math.round(cur * 0.8);
        return true;
      }
    })),
    {
      key: 'air',
      what: 'air between segments',
      step: L => {
        const a = L.air || 0.45;
        if (a >= 0.85) return false;
        L.air = +(a + 0.15).toFixed(2);
        return true;
      }
    }
  ];
  const learnClone = p => {
    const c = JSON.parse(JSON.stringify(p || {}));
    c.learn = { tol: 0, rev: 0, crossBack: 0, ...(c.learn || {}) };
    return c;
  };
  // runs: [{ rows, world, camTilt, labels: [{ actual, target, verdict, repStart, t }] }]. Returns the stretches to re-fly.
  function learnWindows(run) {
    const T0 = run.span ? run.span[0] : run.rows[0][0],
      T1 = run.span ? run.span[1] : run.rows[run.rows.length - 1][0],
      L = run.labels
        .filter(
          l =>
            l &&
            Number.isFinite(l.repStart) &&
            Number.isFinite(l.t) &&
            !l.undone &&
            (l.verdict === 'yes' || l.verdict === 'no') &&
            (l.actual || l.verdict === 'no')
        ) /* decided labels only: an undecided trick teaches nothing */
        .map(l => ({
          a: Math.max(T0, Math.min(l.repStart, l.t) - 0.4),
          b: Math.min(T1, Math.max(l.repStart, l.t) + 0.6),
          want: l.actual && l.actual !== 'not a trick' && !l.custom ? l.actual : null,
          /* a trick the pilot named themselves has no rule to loosen */ not: l.verdict === 'no' ? l.target : null,
          laps: l.laps
        }))
        .sort((x, y) => x.a - y.a);
    const W = [];
    for (const l of L) {
      const w = W[W.length - 1],
        a = Math.max(T0, l.a - 4),
        b = Math.min(T1, l.b + 1.2);
      if (w && a <= w.b) {
        w.b = Math.max(w.b, b);
        w.labels.push(l);
      } else W.push({ a, b, labels: [l] });
    }
    return W;
  }
  function learnScore(runs, profile) {
    let hits = 0,
      want = 0,
      bad = 0,
      calls = 0;
    const missed = [],
      hitNames = [];
    for (const run of runs)
      for (const w of run._win || (run._win = learnWindows(run))) {
        const ev = (
          run.detect
            ? run.detect(profile, w).filter(e => e.t >= w.a - 0.2 && e.t <= w.b + 2)
            : replayTrace(run.rows, {
                world: run.world,
                camTilt: run.camTilt,
                pilot: profile,
                from: w.a,
                to: w.b,
                tail: 1.8,
                debug: false,
                open: true
              }).events
        ).filter(e => e.name !== 'near' && e.name !== 'Crash');
        calls += ev.length;
        for (const l of w.labels) {
          const inSpan = ev.filter(e => e.t >= l.a - 0.3 && e.t - (e.dur || 0) <= l.b + 2.2);
          if (l.want) {
            want++;
            if (inSpan.some(e => e.name === l.want)) {
              hits++;
              hitNames.push(l.want);
            } else missed.push(l.want);
          }
          if (l.not && l.not !== l.want && inSpan.some(e => e.name === l.not)) bad++;
        }
      }
    return { hits, want, bad, calls, missed, hitNames, value: hits - bad * 1.5 - calls * 0.2 };
  }
  // Greedy and careful: one small step at a time, kept only when it clearly helps. `tick` lets the game breathe between replays.
  async function learnFromLabels(runs, profile, opts = {}) {
    runs = runs.filter(
      r => r && Array.isArray(r.labels) && ((typeof r.detect === 'function' && r.span) || (r.rows && r.rows.length > 50 && r.world))
    );
    let cur = learnClone(profile);
    const base = learnScore(runs, cur),
      report = {
        labels: base.want,
        before: base.hits,
        after: base.hits,
        changes: [],
        fixed: [],
        still: base.missed.slice(),
        wrongBefore: base.bad,
        wrongAfter: base.bad
      };
    if (!base.want || base.hits === base.want) return { profile: cur, report, changed: false };
    let best = base;
    for (let round = 0; round < (opts.rounds ?? 5); round++) {
      let pick = null;
      for (const st of LEARN_STEPS) {
        const cand = learnClone(cur);
        for (let k = 0; k < 3; k++) {
          // a knob may need more than one notch before anything changes: take the smallest that helps
          if (!st.step(cand)) break;
          if (opts.tick) await opts.tick();
          const sc = learnScore(runs, cand);
          // labels are weights, not vetoes (owner, 2026-11-18): a notch must find more of the pilot's tricks, and what it costs
          // (confirmed tricks no longer found, rejected calls back, 1.5 each) may be at most a quarter of what it finds
          const kept = sc.hitNames.slice();
          let lostN = 0;
          for (const nm of best.hitNames) {
            const x = kept.indexOf(nm);
            if (x < 0) lostN++;
            else kept.splice(x, 1);
          }
          const newHits = kept.length,
            cost = lostN + 1.5 * Math.max(0, sc.bad - best.bad),
            fair = newHits > 0 && cost <= 0.25 * newHits;
          if (sc.bad > best.bad && !fair) break; // brought back rejected calls it cannot pay for: further is worse
          if (sc.hits > best.hits && fair && sc.value > best.value) {
            if (!pick || sc.value > pick.sc.value) pick = { st, cand: learnClone(cand), sc };
            break;
          }
        }
      }
      if (!pick) break;
      cur = pick.cand;
      best = pick.sc;
      report.changes.push(pick.st.what);
      if (best.hits === best.want) break;
    }
    report.after = best.hits;
    report.still = best.missed.slice();
    report.wrongAfter = best.bad;
    {
      const m = base.missed.slice();
      for (const n of best.missed) {
        const i = m.indexOf(n);
        if (i >= 0) m.splice(i, 1);
      }
      report.fixed = m;
    }
    cur.learn.labels = base.want;
    return { profile: cur, report, changed: report.changes.length > 0 };
  }

  root.Sim = {
    gapName,
    GAP_NAMES,
    canonTrick,
    canonReviver,
    TRICK_ALIAS,
    badName,
    secondPilotSpans,
    queueMoments,
    SECOND_PILOTS,
    BUMP_AFTER,
    BUMP_LATE,
    INV_PTS,
    INV_UP,
    INV_STEP,
    INV_MAX,
    INV_CAP,
    LAP_TRICKS,
    invPts,
    InvertedTimer,
    STREAK_MAX,
    TOTW_MULT,
    TOTW_POOLS,
    TOTW_FIXED,
    weekOf,
    weeklyTotw,
    EVENT_FORMATS,
    weeklyEvent,
    eventWhat,
    eventKey,
    eventStandings,
    setTotwWeeks,
    setEventWeeks,
    REPEAT_MULT,
    EXEC_MULT,
    setWitness,
    witnessProb,
    witFeats,
    get WITNESS() {
      return WITNESS;
    },
    gapLabel,
    gapPoints,
    GAP_MIN,
    GAP_MAX,
    libMo,
    pendulumStep,
    PENDULUM_GAP,
    EXTRA_TRICKS,
    bfFilters,
    BF_STOCK,
    BF_SIM,
    setShakeA,
    get SHAKE_A() {
      return SHAKE_A;
    },
    batteryFits,
    electronicsFit,
    fitParts,
    BROWNOUT,
    replicaFly,
    FEEL_KEYS,
    libSig,
    libUps,
    libDist,
    libMatch,
    setLibrary,
    get library() {
      return LIBRARY;
    },
    LIB_THR,
    replayTrace,
    flight3d,
    boardMap,
    BOARD_3D,
    learnFromLabels,
    learnScore,
    learnWindows,
    LEARN_STEPS,
    LEARN_MAX,
    setCommunity,
    mergeProfiles,
    get community() {
      return COMMUNITY;
    },
    get witnessSrc() {
      return WITNESS_SRC;
    },
    surveyObstacles,
    trickSpots,
    DETECTABLE,
    DRAFT,
    CONTEXT_TRICKS,
    hoverInfo,
    staticStats,
    PARTS,
    PRESETS,
    defaultTune,
    buildDrone,
    Drone,
    FlightController,
    applyRate,
    throttleCurve,
    ocv,
    buildPlayground,
    primDist,
    inflowRatio,
    EXEC_SHAPE,
    TrickDetector: StreamDetector,
    LegacyTrickDetector: TrickDetector,
    ScoreKeeper,
    OBSTACLE_TRICKS,
    OPEN_TRICKS,
    parsePattern,
    KWAD,
    KWAD_OBJ_TRICKS,
    KWAD_SPOTS,
    KWAD_K,
    KWAD_W,
    KWAD_A,
    KWAD_D,
    KWAD_FIXED,
    dailyKwad,
    BADGE_TIERS,
    BADGE_STEP,
    badgeTier,
    badgeLabel,
    badgeClean,
    importDiff,
    trickPoints,
    v3,
    qrot,
    qinv,
    qaxis,
    qmul,
    qnorm,
    D2R,
    R2D,
    len,
    sub,
    add,
    mul,
    dot,
    makeBox,
    makeCapsule,
    makeSphere,
    sphereVs,
    cross,
    norm
  };
})(typeof window !== 'undefined' ? window : globalThis);
