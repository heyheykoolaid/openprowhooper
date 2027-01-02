// Exercise the real dialog callbacks and next-post serializer offline.
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const read = name => fs.readFileSync(__dirname+'/../src/'+name+'.js','utf8');
const db = new Map();
let reject, message, closed, fields, prompt;
const localStorage = {
  getItem:key=>db.get(key)??null,
  setItem(key,value){
    if(reject?.(key,value))return; // also simulate a silent no-op
    db.set(key,value);
  },
  removeItem:key=>db.delete(key)
};
const build={frame:'air'},axis={center:120,max:800,expo:.1};
const rates={type:'ACTUAL',roll:axis,pitch:axis,yaw:axis};
const kit={build,rates}, pilot={name:'Ace',color:0,runs:[],pins:['a','',''],awards:[],...kit};
const saved={'pw.pilotName':'Ace','pw.pilotCard:ace':{art:'Goose',pins:['a'],kit},
  'pw.showcase:ace':{...kit,frame:'air',run:'session',picks:['a']}};
function reset(){
  reject=null;db.clear();
  for(const [key,value] of Object.entries(saved))db.set(key,JSON.stringify(value));
}
function dialog(title,html){
  assert.match(html,/role="status"/);
  message={};closed=false;
  fields={form:{},'[role=status]':message,'[name="source"]':{value:'0'},'.sample':{},
    '[name="showBuild"]':{checked:false},'[name="showRates"]':{checked:false},'[data-go=apply]':{},'#tray':{querySelector:()=>({focus(){}})}};
  return {classList:{add(){}},querySelector:key=>fields[key],close(){closed=true},addEventListener(){}};
}
const ctx={
  window:{addEventListener(){}},document:{addEventListener(){}},location:{hostname:'localhost'},
  $:()=>({attachShadow:()=>({})}),localStorage,AbortController,esc:String,icon:String,FS_LESSONS:[],
  hatLab:{equipped:()=>null,readHat:()=>null},
  garSetups:()=>[],garSetupNow:()=>({spec:build,tune:{rates,ratesType:'ACTUAL'}}),
  garSetupClean:s=>s,mtBook:()=>[],lbNameOk:()=>true,pilotShowName(){},
  confirm:s=>{prompt=s;return true},mockDialog:dialog,
  FormData:class {constructor(form){return Object.entries(form.values)}}
};
const game=read('game'),drop=read('dropoff');
vm.runInNewContext(game.slice(game.indexOf('let pilotTrial'),game.indexOf('let spec ='))+
  drop.slice(drop.indexOf('const cleanName'),drop.indexOf('// \'Continue without'))+
  read('showcase')+'\n'+read('pilot').replace('/*PILOT_GEAR*/',read('pilot-gear')).replace(
    'return {open,endTrial,','dialog=mockDialog;hero=parts=rateView=()=>"";return {editor,gearPicker,gear,cabinet,open,endTrial,')+
  '\nObject.assign(this,pilotRoom)',ctx);
function edit(call){
  ctx.editor(pilot);
  fields.form.values={call,art:'Whoop',title:'',favorite:'Roll',run:'session'};
  fields.form.onsubmit({preventDefault(){}});
}
function failed(){
  assert.equal(closed,false);
  assert.match(message.textContent,/not saved/i);
}
const full=()=>{throw Error('QuotaExceededError')};
for(const key of ['pw.pilotCard:new','pw.showcase:new','pw.pilotName']){
  reset();
  const before=new Map(db);
  reject=k=>k===key&&full();
  edit('New');failed();
  assert.deepEqual(db,before);
}
reset();
reject=()=>true;
edit('Ace');failed();
ctx.cabinet(pilot,0);
fields['#tray'].onclick({target:{closest:()=>({dataset:{go:'save'}})}});
failed();
reset();
edit('New');
assert(closed);
assert.equal(db.get('pw.pilotName'),'"New"');
assert.equal(ctx.passPost().run,'');
assert.equal(ctx.passPost().favorite,'Roll');
assert.equal(ctx.passPost().rates.roll.max,800);
assert.deepEqual(JSON.parse(db.get('pw.pilotCard:new')).pins,['a']);
assert.equal(db.get('pw.pilotCard:ace'),JSON.stringify(saved['pw.pilotCard:ace']));
reset();
db.set('pw.showcase:new',db.get('pw.showcase:ace'));
edit('New');
assert.match(prompt,/share.*build and rates/);
assert.equal(ctx.passPost().run,'session');

reset();
const apply=()=>fields['[data-go=apply]'].onclick();
ctx.gearPicker(pilot);
reject=full;
apply();failed();
assert.equal(db.get('pw.showcase:ace'),JSON.stringify(saved['pw.showcase:ace']));
assert.equal(ctx.passPost().build,undefined);
assert.equal(ctx.passPost().frame,'');
assert.equal(ctx.passPost().rates,undefined);
assert.match(ctx.gear({...pilot,kit}),/temporary in this tab/);
// A full store still accepts a smaller public record.
reject=(key,value)=>value.length>db.get(key).length&&full();
apply();
assert(closed);
assert.equal(JSON.parse(db.get('pw.showcase:ace')).build,undefined);
assert.equal(JSON.parse(db.get('pw.showcase:ace')).rates,undefined);
ctx.gearPicker(pilot);
fields['[name="showBuild"]'].checked=true;
apply();failed();
assert.equal(ctx.passPost().build,undefined);
reject=null;
apply();
assert(closed);
assert.equal(ctx.passPost().build.frame,'air');
assert.equal(ctx.passPost().rates,undefined);
assert.doesNotMatch(ctx.gear({...pilot,kit}),/temporary in this tab/);

// A partial opt-out preserves the other choice and cannot affect another callsign.
reset();
ctx.gearPicker(pilot);
fields['[name="showBuild"]'].checked=true;
reject=full;
apply();failed();
assert.equal(ctx.passPost().build.frame,'air');
assert.equal(ctx.passPost().rates,undefined);
db.set('pw.pilotName','"Other"');
db.set('pw.showcase:other',JSON.stringify(saved['pw.showcase:ace']));
reject=null;
apply();failed();
assert.equal(ctx.passPost().rates.roll.max,800);
assert.equal(db.get('pw.showcase:other'),JSON.stringify(saved['pw.showcase:ace']));
reset();
const original=['a','b','local/clappy'];
const earned=original.map(id=>({id,label:id,icon:'*',detail:'earned'}));
const choose=go=>fields['#tray'].onclick({target:{closest:()=>({dataset:{go}})}});
ctx.cabinet({...pilot,pins:original,awards:earned},0);
choose('pick:1');
assert.deepEqual(original,['a','b','local/clappy']);
assert.deepEqual(JSON.parse(db.get('pw.pilotCard:ace')).pins,['a']);
choose('save');
assert.deepEqual(JSON.parse(db.get('pw.pilotCard:ace')).pins,['b','a','local/clappy']);
assert.deepEqual(JSON.parse(db.get('pw.showcase:ace')).picks,['b','a']);
console.log('Pilot profile privacy, trophy swaps and storage checks passed.');
