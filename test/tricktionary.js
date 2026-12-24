const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const source = file => fs.readFileSync(require.resolve('../src/' + file + '.js'), 'utf8');

// A data refresh must never replace the animated header, including cached re-renders.
let mounts = 0,
  starts = 0;
const results = {},
  picker = {},
  panel = {
    set innerHTML(html) {
      assert(html.includes('id="bdResults"'));
      mounts++;
    },
    querySelector: id => (id === '#bdPicker' ? picker : mounts ? results : null),
    contains: () => false
  };
const BD = { tab: 'week' };
const board = vm.runInNewContext('(' + source('boards').match(/function bdPage\(\) \{[\s\S]*?\n\}/)[0] + ')', {
  $: () => panel,
  document: {},
  BD,
  BD_TIME: ['week', 'month', 'all'],
  LB: { view: 'desk' },
  S: { MAPS: { desk: true } },
  bdSkate: () => starts++,
  bdMapsHtml: v => v,
  bdTabsHtml: () => BD.tab,
  bdYouHtml: () => '',
  bdBoardHtml: () => '',
  bdFootHtml: () => ''
});
for (const period of ['week', 'month', 'all', 'all', 'event', 'week']) {
  BD.tab = period;
  board();
  assert.equal(results.innerHTML, period);
  assert.equal(picker.innerHTML, period === 'event' ? '' : 'desk');
}
assert.equal(mounts, 1);
assert.equal(starts, 1);

const ui = {};
const $ = id =>
  (ui[id] ||= {
    value: '',
    addEventListener(k, fn) {
      this[k] = fn;
    },
    setAttribute(k, v) {
      this[k] = v;
    },
    getAttribute(k) {
      return this[k];
    },
    querySelector: () => null,
    children: Array.from({ length: 3 }, () => ({ setAttribute() {}, scrollIntoView() {} }))
  });
const menus = source('menus');
const context = {
  $,
  show() {},
  pilotName: () => '',
  TRICK_WATCHERS: [],
  TRICK_TRAINERS: [],
  window: {
    TPW_TRICKS: ['Double Flip', 'Flip', 'Matty Flip'].map((name, i) => ({ name, cat: i === 2 ? 'Gap' : 'Air', diff: 'Beginner', pts: 50 }))
  },
  S: { DETECTABLE: ['Flip'], DRAFT: new Set(), trickSpots: () => ({ on: ['air'], demo: 'backyard' }) },
  totwNow: () => ({ tricks: ['Double Flip'] }),
  mtOn: n => n === 'Matty Flip',
  mtRec: () => ({ n: 0 }),
  esc: x => x,
  tellApart: () => ''
};
vm.runInNewContext(menus.slice(menus.indexOf('const PW_SITE ='), menus.indexOf('// the on-screen pause button')), context);
context.openTricks();
const practice = () => $('#tDetail').innerHTML.match(/<p class="tPractice">(.+?)<\/p>/)[1];
assert.match(practice(), /air.*href="https:\/\/prowhooper\.com\/double-flip\/" target="_blank" rel="noopener".*Watch demo in the Tricktionary/);
assert.doesNotMatch($('#tDetail').innerHTML, /Demo on|backyard/);
assert.equal(context.pwSiteLink('Wall Stick', 'Wall Tricks'), '');
assert.match(context.pwSiteLink('Future trick', 'Gaps'), /Browse this Tricktionary category/);
$('#tSearch').value = 'flip';
context.trickFilter();
assert.match($('#tDetail').innerHTML, /<h3>Flip<\/h3>/);
assert(practice().includes('href="https://prowhooper.com/flip/"'));
$('#tCategory').value = 'Gap';
context.trickFilter();
assert.match($('#tDetail').innerHTML, /Matty Flip/);
assert(practice().includes('href="https://prowhooper.com/matty-flip/"'));
$('#tWeek').setAttribute('aria-pressed', 'true');
context.trickFilter();
assert.equal($('#tCount').textContent, '0 / 3');
assert(!$('#tDetail').innerHTML);
context.openTricks();
assert.equal($('#tCount').textContent, '3 / 3');
$('#tMine').setAttribute('aria-pressed', 'true');
context.trickFilter();
assert.equal($('#tCount').textContent, '1 / 3');
console.log('Menu checks passed');
