'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const THREE = require('../vendor/three-r160.min.js');

function extract(file, names, scope) {
  const source = fs.readFileSync(require.resolve('../src/' + file), 'utf8');
  const functions = names.map(name => {
    const start = source.indexOf('function ' + name + '(');
    assert(start >= 0, name);
    return source.slice(start, source.indexOf('\n}', start) + 2);
  });
  return new Function(...Object.keys(scope), functions.join('\n') + '\nreturn {' + names.join(',') + '};')(...Object.values(scope));
}

// Check triangle winding and order per material against the bundled Three.js box.
const { parkTowerGroups } = extract('worldview.js', ['parkTowerGroups'], {});
const box = new THREE.BoxGeometry(16, 45, 18);
function triangles(materials) {
  const lists = [[], []];
  for (const { start, count, materialIndex } of box.groups) {
    lists[materials[materialIndex]].push(...box.index.array.slice(start, start + count));
  }
  return lists;
}
const before = triangles([0, 0, 1, 1, 0, 0]);
parkTowerGroups(box);
assert.equal(box.groups.length, 2);
assert.deepEqual(triangles([0, 1]), before);

// Opening after hidden changes must show the current log, including after reset.
let hidden = true;
const panel = { classList: { contains: () => hidden, toggle: () => (hidden = !hidden) } };
const tbody = { innerHTML: '' };
const score = { log: [] };
const ui = extract('play.js', ['toggleBreakdown', 'updateBreakdown'], {
  score,
  $: selector => selector === '#breakdown' ? panel : tbody
});
for (let i = 1; i <= 15; i++) {
  score.log.push({ name: 'Trick ' + i, exec: 'CLEAN', net: i });
  ui.updateBreakdown();
}
assert.equal(tbody.innerHTML, '');
ui.toggleBreakdown();
assert.equal(tbody.innerHTML.match(/<tr>/g).length, 14);
assert.match(tbody.innerHTML, /^<tr><td>Trick 15</);
assert.doesNotMatch(tbody.innerHTML, /Trick 1</);
score.log.push({ name: 'Roll', exec: 'CLEAN', net: 50 });
ui.updateBreakdown();
assert.match(tbody.innerHTML, /^<tr><td>Roll</);
ui.toggleBreakdown();
score.log.length = 0;
ui.updateBreakdown();
ui.toggleBreakdown();
assert.match(tbody.innerHTML, /No tricks yet/);

// Non-bump confirmations draw immediately after comboAdd. Bumps still render before the break.
let renders = 0, lines = 0;
const combo = { names: [], pts: 0 };
const { comboAdd } = extract('play.js', ['comboAdd', 'renderCombo'], {
  combo, CHAIN: new Set(),
  pauseDashboard: { line() { lines++; } },
  flightHUD: { sync: () => 'arcade', render() { renders++; return true; } }
});
comboAdd({ name: 'Roll', exec: 'CLEAN', net: 50 });
assert.equal(renders, 0);
comboAdd({ name: 'Flip', exec: 'BUMP', net: 20 });
assert.equal(renders, 1);
assert.equal(lines, 2);
assert.equal(combo.pts, 70);
console.log('Skyline and HUD checks passed');
