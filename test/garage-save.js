const fs = require('node:fs');
const assert = require('node:assert/strict');
const vm = require('node:vm');
require('../src/sim.js');
const S = global.Sim;
const spec = { ...S.PRESETS['Air65 Racing'], look: { frame: '#ff8000', clear: true }, camera: 'o4', canopy: 'micro' };
const tune = { ...S.defaultTune(), camTilt: 47, camFov: 132, flightMode: '3d', airmode: false, wallPull: 1.2 };
tune.rates.pitch.max = 895;
const saved = new Map([
  ['pw.builds', JSON.stringify([{ name: 'Parts', spec }])],
  ['pw.rateProfiles', JSON.stringify([{ name: 'Rates', rates: tune.rates, ratesType: tune.ratesType }])]
]);
const earlier = [...saved];
let code;
const ctx = {
  S,
  spec,
  tune,
  window: {},
  document: { addEventListener() {} },
  addEventListener() {},
  ADV_SL: { wobble: [], filters: [], extras: [] },
  localStorage: { getItem: k => saved.get(k) ?? null, setItem: (k, v) => saved.set(k, v) },
  store: { get: (k, d) => JSON.parse(saved.get('pw.' + k) || 'null') ?? d },
  $: () => ({ value: 'Shared' }),
  saveTune() {},
  applyParts() {},
  TextDecoder,
  TextEncoder,
  atob,
  btoa,
  CompressionStream,
  DecompressionStream,
  navigator: {
    clipboard: {
      writeText: text => {
        code = text;
      },
      readText: () => code
    }
  }
};
const read = name => fs.readFileSync(require.resolve('../src/' + name + '.js'), 'utf8');
vm.runInNewContext(read('whoopkit'), ctx);
vm.runInNewContext(read('garage'), ctx);
vm.runInNewContext(read('mapedit').match(/async function meZip[\s\S]*?\n}/)[0], ctx);
ctx.garTuneDefaults = S.defaultTune;
const raw = () => saved.get('pw.setups');
const future = { name: 'Unknown parts', extra: 7 };
saved.set('pw.setups', JSON.stringify([future]));
const result = ctx.garSaveCurrent('My quad');
assert(result.ok);
assert.match(result.message, /Air65.*ACTUAL.*895.*Tilt 47°.*FOV 132°.*Airmode off/i);
assert.deepEqual(JSON.parse(raw())[0], future);
assert.deepEqual([...saved].slice(0, 2), earlier);
const first = raw();
// Workshop updates share the original store. Preserve unknown entries and reject stale editing sessions.
{
  const old = ctx.garSetups()[0];
  const video = { frame: false, look: 'analog', breakup: true };
  const edited = { ...old, tune: { ...old.tune, camTilt: 56 }, video };
  assert(ctx.garWriteSetups(edited, null, old).ok);
  assert.equal(ctx.garSetups()[0].tune.camTilt, 56);
  assert.deepEqual(JSON.parse(JSON.stringify(ctx.garSetups()[0].video)), video);
  assert.deepEqual(JSON.parse(raw())[0], future);
  const after = raw();
  assert(!ctx.garWriteSetups(old, null, old).ok);
  assert.equal(raw(), after);
  assert.equal(ctx.garSetupClean({ ...old, video: { ...video, look: 'invalid' } }).video, undefined);
  saved.set('pw.setups', first);
}
for (const name of ['My quad', ' My <quad> ', '', 'Unknown parts']) {
  assert(!ctx.garSaveCurrent(name).ok);
  assert.equal(raw(), first);
}
const setup = ctx.garSetups()[0];
assert.equal(setup.spec.look.frame, '#ff8000');
assert.deepEqual([setup.spec.camera, setup.spec.canopy], ['o4', 'micro']);
assert.match(result.message, /DJI O4 Lite/);
const odd = ctx.garSetupClean({ spec: { ...spec, camera: 'toString', canopy: '<b>' }, tune });
assert.deepEqual([odd.spec.camera, odd.spec.canopy], [undefined, undefined]);
assert.equal(setup.tune.wallPull, 1.2);
assert.equal(setup.tune.flightMode, undefined);
ctx.tune = { ...S.defaultTune(), flightMode: 'angle' };
ctx.garSetupApply(setup, '');
assert.equal(ctx.tune.flightMode, 'angle');
assert.equal(ctx.tune.rates.pitch.max, 895);
assert.equal(ctx.tune.airmode, false);
for (const value of [JSON.stringify(Array(30).fill(future)), '{', 'null']) {
  saved.set('pw.setups', value);
  assert(!ctx.garSaveCurrent('New').ok);
  assert.equal(raw(), value);
}
saved.set('pw.setups', first);
(async () => {
  await ctx.garSetupCopy();
  assert.match(code, /^PWSETUP1-/);
  const original = await ctx.garSetupRead(code);
  assert.equal(original.tune.camTilt, 47);
  const makeCode = async data =>
    'PWSETUP1-' +
    Buffer.from(
      await ctx.meZip(new TextEncoder().encode(JSON.stringify({ format: 'pro-whooper-setup/1', ...data })), CompressionStream)
    ).toString('base64url');
  original.tune = { ...original.tune, camTilt: 900, flightMode: '3d', junk: 1 };
  code = await makeCode(original);
  await ctx.garSetupPaste();
  assert.equal(ctx.tune.camTilt, 80);
  assert.equal(ctx.tune.flightMode, 'angle');
  assert.equal(ctx.tune.junk, undefined);
  original.spec.frame = 'constructor';
  assert.equal(await ctx.garSetupRead(await makeCode(original)), null);
  assert.equal(raw(), first);
  console.log('Garage save passed');
})();

// The bench's dialogs share its page: an id used twice let the save receipt wipe the parts panel (2026-12-24).
{
  const text = require('fs').readFileSync(require('path').join(__dirname, '../src/garage-bench.js'), 'utf8');
  const seen = {};
  for (const m of text.matchAll(/ id=\\?"?([\w-]+)/g)) seen[m[1]] = (seen[m[1]] || 0) + 1;
  require('assert').deepEqual(Object.keys(seen).filter(k => seen[k] > 1), []);
}
