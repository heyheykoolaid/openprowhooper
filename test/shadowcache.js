// Drawing less for the same picture (2026-12-23): the kept scenery shadows (src/shadowcache.js) and Infinite Frequency's blocks.
const assert = require('node:assert/strict');
const fs = require('fs');
const THREE = require('../vendor/three-r160.min.js');
const src = f => fs.readFileSync(__dirname + '/../src/' + f, 'utf8');

// ---- shadows: a stand-in renderer that notes what each shadow pass draws
const scene = new THREE.Scene(), passes = [], copies = [];
const gl = new Proxy({}, { get: (_, k) => (k === 'blitFramebuffer' ? (...a) => copies.push(a.slice(0, 8)) : typeof k === 'string' && k === k.toUpperCase() ? k : () => {}) });
const shadowMap = { enabled: true, autoUpdate: true, needsUpdate: false, render(lights, root) {
  if (!lights.length) return; const s = lights[0].shadow; if (!s.map) s.map = { width: 1024, height: 1024 };
  renderer.clear(); s.updateMatrices(lights[0]); s.needsUpdate = false;
  const names = [], walk = o => { if (o.visible === false) return; if (o.isMesh && o.castShadow) names.push(o.name); o.children.forEach(walk); };
  walk(root); passes.push(names.sort().join());
} };
const renderer = { shadowMap, getContext: () => gl, domElement: { addEventListener() {} }, capabilities: { isWebGL2: true }, properties: { get: () => ({}) }, setRenderTarget() {}, clear() {} };
const C = new Function('THREE', 'scene', 'renderer', 'store', src('shadowcache.js') + '\nreturn SHADOW_CACHE;')(THREE, scene, renderer, { get: (k, d) => d });
const sun = new THREE.DirectionalLight(); sun.position.set(0, 30, 10); sun.castShadow = true; scene.add(sun, sun.target);
Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20 }); sun.shadow.camera.updateProjectionMatrix();
const box = name => { const m = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial()); m.name = name; m.castShadow = true; scene.add(m); return m; };
const cam = new THREE.PerspectiveCamera();
const frame = () => { passes.length = copies.length = 0; scene.updateMatrixWorld(); shadowMap.render([sun], scene, cam); return passes.slice(); };
const wall = box('wall'), roof = box('roof'), whoop = box('whoop'); roof.position.x = 5; whoop.position.x = -5;
assert.deepEqual(frame(), ['roof,wall,whoop'], 'the first frame draws everything');
assert.deepEqual(frame(), [], 'nothing moved: nothing is drawn');
whoop.position.x = -4;
assert.deepEqual(frame(), ['roof,wall', 'whoop'], 'the whoop moves: the scenery without it, then the whoop');
whoop.position.x = -3;
assert.deepEqual(frame(), ['whoop'], 'from then on only the whoop');
assert.equal(copies.length, 2, 'the last patch put back, the new one kept');
assert(copies[1][2] - copies[1][0] < 64, 'a small patch');
whoop.visible = false;
assert.deepEqual(frame(), [''], 'the whoop hidden: its shadow is taken away');
assert.equal(copies.length, 1);
assert.deepEqual(frame(), []);
whoop.visible = true;
assert.deepEqual(frame(), ['whoop']);
let wall2;
const settled = () => { frame(); assert.deepEqual(frame(), ['whoop']); };
for (const [what, change, want] of [
  ['a piece is added', () => (wall2 = box('new')), 'new,roof,wall'],
  ['a piece is hidden', () => (roof.visible = false), 'new,wall'],
  ['a piece comes back', () => (roof.visible = true), 'new,roof,wall'],
  ['a piece gets another shape', () => (wall.geometry = new THREE.SphereGeometry()), 'new,roof,wall'],
  ['a material turns two-sided', () => (wall.material.side = THREE.DoubleSide), 'new,roof,wall'],
  ['the sun moves', () => (sun.position.x = 4), 'new,roof,wall'],
  ['a piece stops casting', () => (roof.castShadow = false), 'new,wall'],
  ['a piece is removed', () => scene.remove(wall), 'new']
]) { settled(); change(); assert.deepEqual(frame(), [want, 'whoop'], what); }
settled(); const fx = new THREE.Scene();
passes.length = 0; shadowMap.render([], fx, cam); assert.deepEqual(frame(), ['whoop'], 'a second scene drawn in between (the screen effects) forgets nothing');
for (let i = 0; i < 6; i++) { wall2.material.needsUpdate = true; assert.deepEqual(frame(), ['whoop'], 'a see-through two-sided material (its version goes up at every draw) forgets nothing'); }
C.on = false;
assert.deepEqual(frame(), ['new,whoop'], 'switched off: everything, every frame');
C.on = true;
assert.deepEqual(frame(), ['new', 'whoop'], 'switched on again: drawn afresh');
sun.shadow.autoUpdate = false;
assert.deepEqual(frame(), ['new,whoop'], 'a map that keeps its own shadow map is left alone');

// ---- Infinite Frequency: every triangle is in exactly one block, and inside its block's sphere
const split = new Function(src('frequency/render.js') + '\nreturn splitBatch;')();
const g = new THREE.TorusKnotGeometry(20, 3, 300, 40), blocks = split(THREE, g, 0.5, 1000), tri = (i, t) => [i[3 * t], i[3 * t + 1], i[3 * t + 2]].join();
assert(blocks.length > 10);
const got = [], p = new THREE.Vector3();
for (const b of blocks) {
  assert.equal(b.attributes.position, g.attributes.position, 'the vertices are shared');
  const { start, count } = b.drawRange;
  for (let i = start; i < start + count; i++) assert(p.fromBufferAttribute(g.attributes.position, b.index.array[i]).distanceTo(b.boundingSphere.center) <= b.boundingSphere.radius - 0.49);
  for (let t = start / 3; t < (start + count) / 3; t++) got.push(tri(b.index.array, t));
}
const all = Array.from({ length: g.index.count / 3 }, (_, t) => tri(g.index.array, t));
assert.deepEqual(got.sort(), all.sort());
console.log('shadow cache and scenery blocks passed');
