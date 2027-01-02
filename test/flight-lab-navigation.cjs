'use strict';
// Run with node test/flight-lab-navigation.cjs. Synthetic state and timers only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
// Keep the switch on an open pole with room to drift while reversing.
require('../src/tricks.js');
require('../src/sim.js');
require('../src/maps.js');
{
  const task = require('../src/flight-lab-rotations.js').tasks.find(t => t.key === 'switch');
  const world = global.Sim.MAPS.clappy.build();
  const pole = new global.Sim.TrickDetector(world).poles.find(p => p.id === task.id);
  assert.ok(pole && pole.y1 - pole.y0 >= 4);
  for (const radius of [1, 2, 2.5]) for (const y of [1.25, 2.4, 3.75]) {
    for (let i = 0; i < 72; i++) {
      const angle = i * Math.PI / 36;
      const pos = {x:pole.x + radius * Math.cos(angle), y, z:pole.z + radius * Math.sin(angle)};
      assert.ok(!world.prims.some(p => global.Sim.sphereVs(p, pos, 0.15)), 'Trippy Switch clearance');
    }
  }
}
const source = file => fs.readFileSync(require.resolve('../src/' + file), 'utf8');
function section(file, from, to) {
  const s = source(file), start = s.indexOf(from), end = s.indexOf(to, start);
  assert.ok(start >= 0 && end > start, file + ' / ' + from);
  return s.slice(start, end);
}
const navigation = [
  section('game.js', 'let pilotTrial =', '// ============================================================ state'),
  section('game.js', 'const LAB_LAUNCH =', 'const mapEffects ='),
  section('game.js', 'const layerHas =', 'const loc = (store.get') + '}',
  'if (LAB_ENABLED) {', section('flight-lab.js', 'const direct = new URLSearchParams', 'return {get active()'), '}',
  section('dropoff.js', 'async function lbPlay(', 'async function lbWatch('),
  '({store, MAP_ID, MAP_EDITS, LAYOUT_OFF, lbPlay})'
].join('\n');

function boot(href, saved = new Map(), enabled = true) {
  const location = new URL(href), timers = new Map(), load = [], events = [];
  location.reload = () => events.push('reload');
  const history = {state: {keep:1}, replaceState(state, _, url) {
    assert.equal(state, history.state);
    location.href = url.href;
  }};
  const LB = {};
  const app = vm.runInNewContext(navigation, {
    URL, URLSearchParams, location, history, LAB_ENABLED:enabled, S:{MAPS:{clappy:{},moose:{}}},
    localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},
    addEventListener:(name, fn)=>{if(name==='load')load.push(fn)},
    setTimeout:(fn, ms)=>timers.set(ms, fn), previewPilot:true,
    visitGarage:()=>events.push('garage'), open:()=>events.push('lab'),
    LB, pilotRoom:{replayLink:()=>'profile'}, confirm:()=>true,
    procFlight:(_,fn)=>fn(), captureMapExit(){}, $:()=>({}), show(){}, lbOpen(){},
    lbPick:id=>{LB.open={id}}, lbWatch:back=>events.push([LB.view,LB.open.id,back])
  });
  load.forEach(fn=>fn());
  return {...app, events, location, run:ms=>timers.get(ms)?.()};
}

async function checkMaps() {
  for (const kind of ['my','comm']) {
    const saved = new Map(), initial = boot('https://example.test/', saved);
    const map = {id:'custom',base:'clappy',E:{removed:[1]}};
    initial.store.set('map','clappy');
    initial.store.set(kind+'Maps',kind==='my'?[map]:{custom:map});
    initial.store.set(kind+'Map','custom');
    const link = 'https://example.test/game?lab=1&keep=2&accessories=1&practice=1#here';
    const disabled = boot(link,saved,false);
    disabled.run(0);
    disabled.run(150);
    assert.equal(disabled.location.href,link);
    assert.equal(disabled.LAYOUT_OFF,false);
    assert.equal(disabled.MAP_EDITS.removed[0],1);
    assert.deepEqual(disabled.events,[]);
    const app = boot(link,saved);
    assert.equal(app.MAP_ID,'clappy');
    assert.equal(app.LAYOUT_OFF,true);
    assert.equal(app.MAP_EDITS,null);
    app.run(0);
    app.run(150);
    assert.deepEqual(app.events,['garage']);
    assert.equal(app.location.href,'https://example.test/game?keep=2#here');
    const next = boot(app.location.href,saved);
    assert.equal(next.MAP_EDITS.removed[0],1);
    next.run(150);
    assert.deepEqual(next.events,[]);
  }
  const local = 'http://127.0.0.1:8966/?lab=1';
  assert.equal(boot(local,new Map(),false).MAP_ID,'moose');
  const app = boot(local);
  app.run(150);
  assert.deepEqual(app.events,['lab']);
  assert.ok(app.location.searchParams.has('lab')); // welcome check
  app.run(1200);
  assert.equal(app.location.search,'');
  assert.equal(boot(app.location.href).MAP_ID,'moose');

  // Fast cross-map selection must work before the local welcome timer fires.
  const saved = new Map(), first = boot('http://127.0.0.1:8966/',saved);
  first.store.set('myMaps',[{id:'saved',base:'moose',E:{removed:[2]}}]);
  first.store.set('myMap','saved');
  const direct = boot(local,saved);
  await direct.lbPlay('sample00000001','moose','2026-12-21');
  direct.run(300);
  assert.deepEqual(direct.events,['reload']);
  const replay = boot(direct.location.href,saved);
  assert.equal(replay.MAP_EDITS,null);
  await replay.run(1500);
  assert.deepEqual(replay.events,[['moose','sample00000001','profile']]);
  assert.equal(replay.store.get('lbPending'),null);
  assert.equal(boot(replay.location.href,saved).MAP_EDITS.removed[0],2);
  replay.store.set('hubPending',{sec:'board',key:'sample00000002'});
  assert.equal(boot(replay.location.href,saved).MAP_EDITS,null);
}

async function checkCharm() {
  const node = {append(){},focus(){},classList:{toggle(){}},querySelector:()=>node};
  let profile = false, writes = 0;
  const pilot = {
    publicLab:true, finishes:[{id:'stock',cost:0}], champion:{refresh(){},gear:()=>({hat:'none',crownUntil:0})},
    async wardrobe(selection) {
      if(selection){writes++;if(!profile)throw Error('Pilot unavailable')}
      return {hasProfile:profile,credit:0,finish:'stock',charm:'none',hat:'none',crownUntil:0,...selection};
    }
  };
  const bench = vm.runInNewContext(source('workshop/accessories.js') + '\nconst hatLab={equipped:()=>null,challenges:{goal:{},unlocked:()=>false}};\n' + source('workshop/hat-shelf.js') +
    '\n({open(){caseOpen=true;return loadCase()}, click:dataset=>casePanel.onclick({target:{closest:()=>({dataset})}})})',
    {weeklyCrownThumb:'fixture.png',flightLab:{pilot},panel:node,stageNode:node,document:{createElement:()=>node},
      spec:{},sym:()=>'',matchMedia:()=>({}),$:()=>node,draw(){}});
  await bench.open();
  await bench.click({pin:'clappy'});
  assert.match(node.innerHTML,/needs a Flight Lab profile/);
  assert.doesNotMatch(node.innerHTML,/data-ac="save"/);
  assert.equal(writes,0);
  profile=true; // Existing profile, no credits, sharing off.
  await bench.open();
  await bench.click({pin:'clappy'});
  assert.match(node.innerHTML,/data-ac="save"/);
  await bench.click({ac:'save'});
  assert.match(node.innerHTML,/Equipped on this build/);
  assert.equal(writes,1);
}

checkMaps().then(checkCharm).then(()=>console.log('Lab navigation, layouts, replay return and charm guidance passed.'))
  .catch(err=>{console.error(err);process.exitCode=1});
