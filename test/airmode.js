const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');

let change;
const ctx = {
  window: {},
  store: { get: (_, fallback) => fallback },
  document: { addEventListener(type, fn) { if (type === 'change') change = fn; } },
  addEventListener() {},
  optRow: (label, help, control) => label + help + control
};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/garage.js'), 'utf8'), ctx);
const off = ctx.garAirmodeRow(false);
assert.match(off, /5% steering at zero throttle.*about 24% throttle/);
assert.match(off, />Off<.*data-tb="airmode"/);
assert.doesNotMatch(off, /checked/);
assert.match(ctx.garAirmodeRow(true), />On<.*checked/);

// Both changes should update in place without a redraw or losing focus.
const status = { style: {} };
const target = { dataset: { tb: 'airmode' }, closest: () => true, previousElementSibling: status };
for (const checked of [true, false]) {
  target.checked = checked;
  change({ target });
  assert.equal(status.textContent, checked ? 'On' : 'Off');
}
console.log('Airmode passed');
