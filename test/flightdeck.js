const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

// Run the menu's delegated click handlers without loading a WebGL world.
const nodes = new Map();
const noop = () => {};
const lookup = key => {
  if (!nodes.has(key)) nodes.set(key, element());
  return nodes.get(key);
};
function element() {
  return {
    set id(value) { nodes.set('#' + value, this); },
    style: { setProperty: noop }, firstChild: {}, textContent: 'Test map',
    setAttribute(key, value) { this[key] = value; },
    getAttribute(key) { return this[key]; },
    classList: { contains: () => true, toggle: noop, remove: noop },
    querySelector: lookup, querySelectorAll: () => [],
    addEventListener(key, listener) { this[key] = listener; },
    append: noop, cloneNode: element, focus: noop, insertAdjacentHTML: noop,
    showModal() { this.open = true; }, close() { this.open = false; }
  };
}
const calls = [];
let race = false, owner = false;
const ctx = {
  document: { ...element(), body: { ...element(), dataset: {} }, createElement: element, querySelector: () => null },
  store: { get: (_,fallback) => fallback, set: noop },
  $: lookup, esc: String, window: {}, mode: 'menu', settingsTabs: () => [], queueMicrotask: noop,
  deskInputRender: noop, hasUnreadUpdates: () => true, RACEGOW_ON: true, raceOk: () => race || owner, ghMenus: () => owner,
  RGMU: { route: true }, garageTestPage: '', deskPreview: null, MAP_ID: 'park', MY_MAP: {},
  S: { PARTS: { frames: [{ name: 'Air frame', size: 65 }] } }, spec: { frame: 0 }, ART: {},
  homeMe: noop, garSetupNow: noop, pilotRoom: { buildPicture: noop }, totwNow: () => ({ tricks: [] }),
  bdEventNow: noop, lbBase: noop, BD: {}, deskMaps: () => [],
  openRaceMenu: () => calls.push(ctx.RGMU.open || 'race'), openMaps: () => calls.push('library'),
  show: screen => calls.push(screen), renderBB: () => calls.push('download'),
  openBBReplay: () => calls.push('replay'), meBasePick: () => calls.push('editor'),
  openGarage: page => calls.push(page), lbOpen: () => calls.push(ctx.BD.tab)
};
lookup('#desk [data-act=tools]').click = () => calls.push('labs');
vm.runInNewContext(fs.readFileSync(require.resolve('../src/flightdeck.js'), 'utf8'), ctx);
const click = (parent, deck) => lookup(parent).click({ target: { closest: () => ({ dataset: { deck } }) } });
const tools = () => {
  click('#fdNav', 'tools');
  const modal = lookup('#fdDialog');
  assert(modal.open);
  return Array.from(modal.innerHTML.matchAll(/data-deck="([^"]+)"/g), match => match[1]);
};
let setupWrites = 0, setupHtml = '';
Object.defineProperty(lookup('#fdSetup'), 'innerHTML', {
  get() { return setupHtml; },
  set(value) { setupWrites++; setupHtml = value; }
});
ctx.flightDeck.home();
ctx.flightDeck.home();
assert.equal(setupWrites, 1);
ctx.S.PARTS.frames[0].size = 75;
ctx.flightDeck.home();
assert.equal(setupWrites, 2);
assert(lookup('[data-deck=race]').hidden);
assert.match(lookup('#fdNav').innerHTML, /data-deck="review".*data-deck="tools".*data-deck="settings"/);
assert.match(lookup('#fdFoot').innerHTML, /data-deck="news"/);
assert.doesNotMatch(lookup('#fdFoot').innerHTML, /data-deck="(event|tools)"|fdHints/);
assert.doesNotMatch(lookup('#fdSetup').innerHTML, /data-deck="camera"/);
assert.deepEqual(tools(), ['close', 'library', 'editor', 'blackbox', 'logs']);
for (const key of ['track', 'race', 'labs']) click('#fdDialog', key);
assert.deepEqual(calls, []);
for (const key of ['library', 'editor', 'blackbox', 'logs']) {
  tools();
  click('#fdDialog', key);
  assert(!lookup('#fdDialog').open);
}
click('#fdFly', 'garage');
click('#fdFly', 'event');
assert.deepEqual(calls, ['library', 'editor', 'replay', '#bbScreen', 'download', 'build', 'event']);
race = true;
ctx.flightDeck.home();
assert(!lookup('[data-deck=race]').hidden);
assert.deepEqual(tools(), ['close', 'library', 'editor', 'blackbox', 'logs', 'track']);
click('#fdDialog', 'track');
assert.equal(ctx.RGMU.route, false);
assert.equal(calls.pop(), 'build');
click('#fdFly', 'race');
assert.equal(calls.pop(), 'race');
ctx.RACEGOW_ON = false;
owner = true;
ctx.flightDeck.home();
assert(lookup('[data-deck=race]').hidden);
assert.deepEqual(tools(), ['close', 'library', 'editor', 'blackbox', 'logs', 'labs']);
click('#fdDialog', 'labs');
assert.equal(calls.pop(), 'labs');
// Radio gestures are disabled by default. Keep stick state separate from arming.
const deck = ctx.flightDeck;
const fly = lookup('#fdFly'), dialog = lookup('#fdDialog');
const session = lookup('[data-act=session]'), free = element();
const neutral = { thr: 0, roll: 0, pitch: 0, yaw: 0 };
let now = 0, sticks = neutral, selected = 0;
ctx.inputCfg = { mode: 'radio' };
ctx.fsSticks = () => sticks;
ctx.document.hasFocus = () => true;
ctx.document.querySelectorAll = () => [session, free];
ctx.document.activeElement = null;
fly.hidden = false;
for (const [index, button] of [session, free].entries()) {
  button.focus = () => { ctx.document.activeElement = button; };
  button.getClientRects = () => [{}];
  button.getBoundingClientRect = () => ({ left: index * 150, top: 20, width: 140, height: 40 });
  button.matches = () => true;
  button.isConnected = true;
  button.scrollIntoView = button.classList.add = noop;
  button.click = () => { selected++; };
}
lookup('#fdNav').contains = () => false;
fly.contains = b => [session,free].includes(b);
dialog.contains = () => true;
const tick = (axes = {}, count = 1) => {
  sticks = axes && { ...neutral, ...axes };
  for (let i = 0; i < count; ++i) deck.stickTick(now += 50);
};
tick(); tick({roll:1});
assert.equal(ctx.document.activeElement,null);
deck.setSticks(true);
tick({roll:1});
assert.equal(ctx.document.activeElement,null);
tick(); tick({roll:1},5);
assert.equal(ctx.document.activeElement,session);
tick(); tick({roll:1});
assert.equal(ctx.document.activeElement,free);
tick(); tick({yaw:1},8); tick();
assert.equal(selected,0);
tick({yaw:1},20);
assert.equal(selected,1);
tick(); tick({yaw:1},5); tick({thr:0.6,yaw:1}); tick({yaw:1},20);
assert.equal(selected,1);
tick(null); tick({yaw:1},15);
assert.equal(selected,1);
tick(); tick({roll:-1}); tick(); tick({yaw:1},3);
ctx.document.hidden=true;tick({yaw:1},15);
ctx.document.hidden=false;tick({yaw:1},15);
assert.equal(selected,1);
dialog.showModal(); tick(); tick({yaw:-1},12);
assert.equal(dialog.open,false);
assert.equal(selected,1);
deck.setSticks(false);
// The completed championship and the current leaderboard have independent states.
const champion={weekly:null,gear:()=>({crownUntil:0})};
const live={...ctx,LAB_ENABLED:true,weeklyCrownThumb:'crown.png',deskPreview:null,MY_MAP:{},
  S:{...ctx.S,PRESETS:{'Air65 Racing':{}}},pilotRoom:{buildPicture:()=> 'rig.png'},
  flightLab:{pilot:{champion,forBuild:noop}},esc:v=>String(v).replaceAll('<','&lt;')};
vm.runInNewContext(fs.readFileSync(require.resolve('../src/flightdeck.js'),'utf8'),live);
const banner=lookup('#fdChampion');
for(const status of ['empty','unlinked','tie','ranked']){
  champion.weekly={status,event:'Clean Sweep',unit:'pts',podium:[{name:'<Ace>',value:850}]};
  live.flightDeck.home();
  if(status!=='ranked')assert.equal(banner.innerHTML,'');
}
assert.match(banner.innerHTML,/&lt;Ace>.*Last week’s winner/);
assert.doesNotMatch(lookup('#fdRanks').innerHTML,/Ace/);
champion.gear=()=>({crownUntil:1});
live.flightDeck.home();
assert.match(banner.innerHTML,/You won the crown/);
click('#fdFly','champion');
assert.match(lookup('#fdDialog').innerHTML,/Clean Sweep.*850 pts.*Equip in Garage/);
click('#fdDialog','hats');
assert.equal(calls.at(-1),'accessories');
champion.weekly=undefined;
live.flightDeck.home();
assert.equal(banner.innerHTML,'');
console.log('Flight deck navigation passed');
