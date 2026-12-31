// Retakes the part pictures on the Garage's cards (`thumbs` in src/garage-bench.js) from the detailed models.
// Needs a fresh build and Playwright:  python3 build.py && node tools/garage_thumbs.js m1002_19k p40_3b … && python3 build.py
// Boards go by their id (air), cameras and canopies as camera_<id> and canopy_<id>.
// With no ids it retakes every motor, prop and battery and the frames the Garage draws in detail. A part needs a frame it fits: FIT.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
const P = S.PARTS;

const kindOf = id =>
  id.startsWith('camera_')
    ? 'cameras'
    : id.startsWith('canopy_')
      ? 'canopies'
      : ['motors', 'props', 'batteries', 'frames', 'electronics'].find(k => P[k][id]);
const all = [
  ...Object.keys(P.motors),
  ...Object.keys(P.props),
  ...Object.keys(P.batteries),
  'meteor65',
  'meteor75',
  ...Object.keys(P.electronics),
  ...Object.keys(P.cameras).map(k => 'camera_' + k),
  ...Object.keys(P.canopies).map(k => 'canopy_' + k)
];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : all;
const FIT = { frame: 'air65', motor: 'm0702se_27k', prop: 'gf1219s', battery: 'b300', electronics: 'air' };
const specFor = id => {
  const k = kindOf(id);
  if (k === 'frames') return { ...FIT, frame: id };
  if (k === 'electronics') return { ...FIT, frame: P.electronics[id].cells === 2 ? 'whoop75_2s' : 'meteor65', electronics: id };
  if (k === 'cameras') return { ...FIT, camera: id.slice(7) };
  if (id === 'canopy_strap') return { ...FIT, frame: 'eight65' };
  if (k === 'canopies') return { ...FIT, canopy: id.slice(7) };
  if (k === 'motors') return { ...FIT, motor: id };
  if (k === 'props') return { ...FIT, frame: 'whoop85_2s', prop: id };
  return { ...FIT, frame: P.batteries[id].cells === 2 ? 'whoop85_2s' : 'air75', battery: id };
};

(async () => {
  let html = fs.readFileSync(path.join(root, 'dist/standalone.html'), 'utf8');
  const hooks = [
    ['function model(spec){', 'function model(spec){if(window.__spec)spec={...window.__spec};'],
    ['prepareSpread(part)', 'prepareSpread(part);window.__shot={T:THREE,mesh,part,kitCamera};\n']
  ];
  for (const [a, b] of hooks) {
    if (!html.includes(a)) throw new Error('the Garage changed: no "' + a.trim() + '" in dist/index.html');
    html = html.replace(a, () => b);
  }
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } });
  page.on('pageerror', e => console.log('page error:', e.message));
  await page.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.host !== 'garage.localhost') return r.abort();
    if (u.pathname === '/') return r.fulfill({ body: html, contentType: 'text/html' });
    const f = path.join(root, 'dist', path.normalize(u.pathname));
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.abort();
  });
  await page.addInitScript(() => {
    localStorage.setItem('pw.pilotName', '"thumbs"');
    localStorage.setItem('pw.anon', 'true');
    localStorage.setItem('pw.map', '"emptylot"');
  });
  await page.goto('http://garage.localhost/');
  await page.waitForTimeout(6000);
  await page.evaluate(() => document.querySelector('[data-act=garage]').click());
  await page.waitForTimeout(1500);
  const out = {};
  for (const id of ids) {
    const kind = kindOf(id);
    if (!kind) throw new Error('no part called ' + id);
    out[id] = await page.evaluate(
      async ([spec, kind]) => {
        const wait = ms => new Promise(r => setTimeout(r, ms));
        window.__spec = spec;
        const sel = document.querySelector('#benchHost').shadowRoot.getElementById('detail');
        window.__shot = null;
        sel.click();
        for (let i = 0; i < 100 && !window.__shot?.part.rig; i++) {
          if (i % 10 === 9 && window.__shot) sel.click();
          await wait(50);
        }
        const { T, mesh, part, kitCamera } = window.__shot,
          rig = part.rig;
        mesh.g.updateMatrixWorld(true);
        // a canopy is several pieces of the flight model: gathered into one group
        const canopy = () => {
          const g = new T.Group();
          for (const o of part.canopy) {
            const c = o.clone();
            o.matrixWorld.decompose(c.position, c.quaternion, c.scale);
            g.add(c);
          }
          return g;
        };
        const from =
          kind === 'cameras'
            ? kitCamera(spec.camera)
            : kind === 'canopies'
              ? canopy()
              : {
                  electronics: rig.board,
                  motors: rig.motors.children[0],
                  props: rig.props.children[0],
                  batteries: rig.pack,
                  frames: rig.frame
                }[kind];
        const scene = new T.Scene(),
          o = from.clone();
        from.updateMatrixWorld(true);
        from.matrixWorld.decompose(o.position, o.quaternion, o.scale);
        if (kind === 'motors') o.rotation.set(0, 0.5, 0);
        if (kind === 'props') o.rotation.set(0, 0.35, 0);
        if (kind === 'cameras' || kind === 'canopies') o.rotation.set(0, Math.PI - 0.5, 0); // it looks at us, a little from the side
        scene.add(o);
        // the plug on the left, the printed side up
        if (kind === 'batteries') o.rotation.set(0, -1.05, 0);
        scene.add(new T.HemisphereLight(0xffffff, 0x8a8794, 2.1));
        for (const [i, x, y, z] of [
          [2.6, 2, 5, 3],
          [1.6, -4, 2, 2],
          [0.9, 1, 2, -4]
        ]) {
          const l = new T.DirectionalLight(0xffffff, i);
          l.position.set(x, y, z);
          scene.add(l);
        }
        const [w, h] = kind === 'frames' ? [260, 164] : [240, 160],
          big = document.createElement('canvas');
        const gl = new T.WebGLRenderer({ canvas: big, antialias: true, alpha: true, preserveDrawingBuffer: true });
        gl.setSize(w * 4, h * 4, false);
        const box = new T.Box3().setFromObject(o),
          c = box.getCenter(new T.Vector3()),
          far = box.getSize(new T.Vector3()).length();
        const cam = new T.PerspectiveCamera(20, w / h, far / 50, far * 20),
          up = { motors: 0.62, props: 0.75, batteries: 0.75, frames: 0.6, electronics: 1.1, cameras: 0.2, canopies: 0.42 }[kind];
        cam.position.set(c.x, c.y + Math.sin(up) * far * 3.6, c.z + Math.cos(up) * far * 3.6);
        cam.lookAt(c);
        gl.render(scene, cam);
        // trim, then fit into the card's picture
        const flat = document.createElement('canvas');
        flat.width = big.width;
        flat.height = big.height;
        const fx = flat.getContext('2d');
        fx.drawImage(big, 0, 0);
        const px = fx.getImageData(0, 0, flat.width, flat.height).data;
        let x0 = 1e9,
          x1 = 0,
          y0 = 1e9,
          y1 = 0;
        for (let y = 0; y < flat.height; y++)
          for (let x = 0; x < flat.width; x++)
            if (px[(y * flat.width + x) * 4 + 3] > 8) {
              x0 = Math.min(x0, x);
              x1 = Math.max(x1, x);
              y0 = Math.min(y0, y);
              y1 = Math.max(y1, y);
            }
        const small = document.createElement('canvas');
        small.width = w;
        small.height = h;
        const sx = small.getContext('2d'),
          k = Math.min((w - 6) / (x1 - x0), (h - 6) / (y1 - y0));
        sx.imageSmoothingQuality = 'high';
        sx.drawImage(flat, x0, y0, x1 - x0, y1 - y0, (w - (x1 - x0) * k) / 2, (h - (y1 - y0) * k) / 2, (x1 - x0) * k, (y1 - y0) * k);
        gl.dispose();
        gl.forceContextLoss();
        return small.toDataURL('image/webp', 0.86);
      },
      [specFor(id), kind]
    );
    console.log(id, out[id].length);
  }
  await browser.close();
  const file = path.join(root, 'src/garage-bench.js'),
    src = fs.readFileSync(file, 'utf8'),
    line = src.match(/const thumbs=(\{.*?\})/s);
  fs.writeFileSync(
    file,
    src.replace(line[1], () => JSON.stringify({ ...JSON.parse(line[1]), ...out }))
  );
})();
