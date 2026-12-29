// Offline checks for what another pilot may lend and which settings stay local.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
require('../src/sim.js');
const S = global.Sim;
const read = n => fs.readFileSync(require.resolve('../src/'+n+'.js'),'utf8');
const ctx = {
  S, spec:structuredClone(S.PRESETS['Air65 Racing']),
  tune:{...S.defaultTune(),camTilt:44,camFov:121,flightMode:'3d',airmode:false},
  ADV_SL:{wobble:[],filters:[],extras:[]}, structuredClone,
  window:{},document:{addEventListener(){}},addEventListener(){},mode:'menu',store:{get:(k,d)=>d},
  esc:String,lbMapTitle:String,MAP_ID:'park',btn:key=>key
};
const original = JSON.stringify([ctx.spec,ctx.tune]);
for(const part of ['whoopkit','garage','showcase'])vm.runInNewContext(read(part),ctx);
const src=read('pilot-gear');
vm.runInNewContext(src.slice(src.indexOf('  function trialControls'),src.indexOf('  function applyTrialSetup')),ctx);
const build = {...S.PRESETS['75mm build'],look:{props:'#ffffff'}};
const rates = {type:'ACTUAL',...Object.fromEntries(['roll','pitch','yaw'].map(a=>[a,{center:190,max:850,expo:.42,rcRate:2.55}]))};
const fly = ctx.trialSetup;
const offered = p=>ctx.trialControls({visitor:true,...ctx.passGear(p)});
assert.equal(offered({}),'');
assert.match(offered({build}),/trial:build/);
assert.doesNotMatch(offered({build}),/trial:(both|rates)/);
assert.match(offered({rates}),/trial:rates/);
assert.doesNotMatch(offered({rates}),/trial:(both|build)/);
assert.match(offered({build,rates}),/trial:both/);
ctx.mode='paused';
assert.doesNotMatch(offered({build,rates}),/trial:/);
for(const invalid of [{build},{rates},{build:{...build,frame:'nope'},rates},
  {build,rates:{...rates,roll:{...rates.roll,max:Infinity}}}])assert.equal(fly(invalid,'both'),null);
const hardware=fly({build},'build'), sticks=fly({rates},'rates');
assert.equal(hardware.parts.frame,build.frame);
assert.deepEqual(hardware.settings,ctx.tune);
assert.deepEqual(sticks.parts,ctx.spec);
assert.equal(sticks.settings.rates.roll.max,850);
assert.equal(sticks.settings.rates.roll.rcRate,ctx.tune.rates.roll.rcRate);
const plan=fly({build,rates,tune:{camTilt:1,flightMode:'angle'}},'both');
assert.equal(plan.settings.camTilt,44);
assert.equal(plan.settings.flightMode,'3d');
assert.equal(plan.settings.camFov,121);
assert.equal(plan.settings.airmode,false);
assert.equal(plan.settings.rates.yaw.max,850);
assert.equal(plan.physics.mass,S.buildDrone(build).mass);
// Returning to the pilot restores the original tune before a save is offered.
// The trial copy must therefore be detached from both quads and the live view.
const prior=[{name:'Ace - Setup',future:1},{name:'Future record',unknown:[1,2]}];
let slots=JSON.stringify(prior);
ctx.localStorage={
  getItem:key=>{assert.equal(key,'pw.setups');return slots},
  setItem:(key,value)=>{assert.equal(key,'pw.setups');slots=value}
};
const game=read('game');
vm.runInNewContext(game.slice(game.indexOf('const store ='),game.indexOf('let spec =')),ctx);
ctx.labBridge={video:{frame:true,look:'clean',breakup:false}};
const copy=ctx.trialCopy(plan,'Ace','both');
assert.equal(copy.name,'Ace - Setup 2');
assert.equal(slots,JSON.stringify(prior));
ctx.labBridge.video.frame=false;
plan.parts.look.props='#123456';
plan.settings.rates.yaw.max=45;
for(const name of ['  ','aCe - SEtuP','Future record','<invalid>','x'.repeat(31)]){
  assert.equal(ctx.saveTrialCopy(copy,name).ok,false);
  assert.equal(slots,JSON.stringify(prior));
}
assert.equal(ctx.saveTrialCopy(copy,copy.name).ok,true);
const added=JSON.parse(slots);
assert.deepEqual(added.slice(0,-1),prior);
assert.equal(added.at(-1).spec.look.props,'#ffffff');
assert.equal(added.at(-1).tune.rates.yaw.max,850);
assert.equal(added.at(-1).video.frame,true);
assert.equal(ctx.saveTrialCopy(copy,copy.name).ok,false);
assert.equal(JSON.parse(slots).length,3);
for(const raw of ['not JSON','{}',JSON.stringify(Array(30).fill({name:'Taken'}))]){
  slots=raw;
  assert.equal(ctx.saveTrialCopy(copy,'New slot').ok,false);
  assert.equal(slots,raw);
}
slots=JSON.stringify(prior);
ctx.localStorage.setItem=()=>{throw new Error('Storage unavailable')};
assert.equal(ctx.saveTrialCopy(copy,'New slot').ok,false);
assert.equal(slots,JSON.stringify(prior));
assert.equal(build.look.props,'#ffffff');
assert.equal(rates.yaw.max,850);
assert.equal(JSON.stringify([ctx.spec,ctx.tune]),original);
// Free Fly -> menu -> borrowed setup. Use the real keep guard and asynchronous
// hub writer, with synthetic rows and an in-memory stand-in for IndexedDB.
const hub=read('hub'), kept=[];
const flight={id:'free',trace:Array(1000).fill([1]),events:[{name:'Roll'}],flags:[]};
Object.assign(ctx,{
  S:{...S,MAPS:{park:{}}},mode:'menu',visible:()=>true,$:()=>({}),params:{},showFrame:true,stickUI:{},score:{},session:null,camMode:'fpv',
  recap:flight,TRACE_HZ:100,TRACE_COLS:[],MAP_EDITS:null,HUB_MINE:10,HUB:{},flash(){},
  FlightLog:{pack:async rows=>rows.length},
  idb:{async put(table,row){kept.push([table,row])},async all(){return []}},
  applyTrialSetup(parts,settings){ctx.tune=settings},
  garageStartTest(){
    ctx.hubKeepRun(); // normal startFlyGo guard
    ctx.recap={...flight,id:'trial',events:[]};
    ctx.hubKeepRun(); // the trial itself must also be excluded
  }
});
vm.runInNewContext(game.slice(game.indexOf('let pilotTrial'),game.indexOf('const store ='))+
  game.slice(game.indexOf('let garageTestPage'),game.indexOf('function fsActive'))+
  hub.slice(hub.indexOf('async function hubKeepRun'),hub.indexOf('async function hubLoadMine'))+
  src.slice(src.indexOf('  function startTrial')),ctx);
const trigger={blur(){},closest:()=>({querySelector:()=>({})})};
ctx.startTrial({name:'Guest'},'both',trigger);
assert.equal(ctx.noKeepRun(),false);
ctx.startTrial({name:'Guest',build,rates},'both',trigger);
assert.equal(ctx.noKeepRun(),true);
setImmediate(()=>{
  assert.equal(kept.length,1);
  assert.equal(kept[0][0],'runs');
  assert.equal(kept[0][1].run,'free');
  assert.equal(kept[0][1].packed,1000);
  assert.equal(kept[0][1].events[0].name,'Roll');
  console.log('Pilot test flights preserve Free Fly, respect visibility and isolate the local tune.');
});
