'use strict';
// Drive the presentation layer alone. No physics or detector clock needed.
const assert = require('node:assert/strict');
const src = require('node:fs').readFileSync(require.resolve('../src/flight-hud.js'), 'utf8');
let now = 0;
const sum = { firstElementChild: { classList: { toggle() {} } }, lastElementChild: {} };
const track = { style: {} };
const el = {
  children: [],
  dataset: {},
  classList: { add() {}, remove() {}, contains: () => false },
  replaceChildren() {
    this.innerHTML = '';
  },
  querySelector(selector) {
    if (selector === '.flightTrack b') return track;
    if (selector === '.sum' && this.innerHTML.includes('class="sum"')) return sum;
    return null;
  }
};
const combo = { active: true, names: [], pts: 0 };
const OSD = { presentation: 'arcade' };
const hud = require('node:vm').runInNewContext(src + '\nflightHUD', {
  $: () => el,
  document: { body: el },
  window: { matchMedia: () => ({ matches: true }) },
  mode: 'fly',
  race: {},
  train: {},
  coach: {},
  warm: {},
  detector: { provisional: () => [], busy: () => true },
  score: {},
  lapEntry: -1,
  performance: { now: () => now },
  esc: s => s.replaceAll('<', '&lt;'),
  combo,
  OSD
});
function award(name, net, exec = 'CLEAN') {
  combo.active = exec !== 'BUMP';
  if (combo.active) {
    combo.names.push(name);
    combo.pts += net;
    hud.render(); // comboAdd runs before the final call
  }
  hud.confirm({ name, net, exec });
}
function end() {
  hud.finish(true, combo.names.length, 100);
  combo.names = [];
  combo.active = false;
}
for (const style of ['arcade', 'minimal']) {
  hud.reset();
  OSD.presentation = style;
  combo.names = [];
  combo.pts = 0;
  award('Orbits', 89);
  assert.doesNotMatch(el.innerHTML, /rapid/);
  award('Roll', 50); // same worker batch
  assert.match(el.innerHTML, /rapid.*Orbits.*\+89.*Roll.*\+50/);
  assert.equal(sum.lastElementChild.textContent, '139');
  now += 650;
  award('Flip', 40, 'SLOPPY');
  assert.match(el.innerHTML, /rapid.*Roll.*Flip.*roughGain.*\+40/);
  assert.equal(sum.lastElementChild.textContent, '179');
  assert.doesNotMatch(el.innerHTML, /Orbits|class="grade"/);
  now += 651;
  award('Powerloop', 100);
  assert.doesNotMatch(el.innerHTML, /rapid|Flip/);
  end();
  award('Roll', 50);
  assert.doesNotMatch(el.innerHTML, /rapid|Powerloop/);
  end();
  award('Flip', 20, 'BUMP');
  award('Roll', 50);
  assert.doesNotMatch(el.innerHTML, /rapid|Flip/);
  award('<test>', 50);
  assert.match(el.innerHTML, /rapid.*&lt;test/);
  now += 1801;
  hud.render();
  assert.doesNotMatch(el.innerHTML, /rapid/);
}
OSD.presentation = 'goggles';
award('Roll', 50);
assert.equal(el.innerHTML, '');
console.log('Rapid award HUD checks passed');
