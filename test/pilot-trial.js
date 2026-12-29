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
console.log('Pilot test flights respect visibility, validate parts and isolate the local tune.');
