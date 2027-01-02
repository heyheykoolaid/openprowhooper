const game='../src/',fs=require('fs');for(const f of ['tricks','sim','maneuvers','vision','maps'])require(game+f+'.js');
const S=global.Sim;for(const f of fs.readdirSync(__dirname+'/'+game+'maps').filter(s=>s.endsWith('.js')))require(game+'maps/'+f);
const maps=Object.keys(S.MAPS).filter(k=>!S.MAPS[k].hidden)
const assert=require('node:assert/strict');
const make=new Function(require('fs').readFileSync(__dirname+'/../src/workshop/hat-challenges.js','utf8')+';return makeHatChallenges')();
const mem={},notes=[];
const storage={getItem:k=>mem[k],setItem:(k,v)=>mem[k]=v};
const open=()=>make(storage,(t,n)=>{if(t==='Hat unlocked')notes.push(n)});
let c=open();
assert.deepEqual(c.maps,maps);
assert.equal(c.equip('snap'),false);
const r={name:'Snapback',exec:'SLOPPY'};
for(let i=0;i<12;i++)c.award(r,'clappy',14);
assert.equal(c.db.snap,1);
for(const exec of ['BUMP','CRASH',''])c.award({...r,exec},'moose',19);
for(let i=0;i<8;i++)c.award({...r},'moose',11);
assert.equal(c.db.prop,9);assert.equal(c.db.dirt,0);
c.award({...r,exec:'CLEAN'},'murderdome',9);
assert.equal(c.equip('snap',true),true);
c=open();assert.equal(c.db.reverse,true);assert.equal(c.db.worn,'snap');
for(let i=0;i<89;i++)c.award({name:'Roll',exec:'CLEAN'},'murderdome',i%9+1);
assert.equal(c.db.prop,99);assert.equal(c.db.dirt,9);
c.award({name:'Roll',exec:'CLEAN'},'murderdome',10);
assert.equal(c.db.prop,100);assert.equal(c.db.dirt,10);
const w=S.MAPS.moose.build(),tree=w.objs.find(o=>o.name==='Carved Heart').vis.find(v=>v.shape==='bark').c;
const path=(cycles,dir=1,offset=0)=>{
 for(let i=0;i<=cycles*120;i++){
  const a=dir*i*Math.PI/60;
  c.sample('moose',{x:tree.x+offset+2*Math.cos(a),y:1.8,z:tree.z+2*Math.sin(a)},true,false,.02,tree);
 }
};
const event=(armed,crash)=>c.sample('moose',{x:0,y:2,z:0},armed,crash,.02,tree);
for(let i=0;i<99;i++){event(true,false);for(let j=0;j<15;j++)event(false,true)}
assert.equal(c.db.safety,99);
c.reset();path(4,1,12);assert.equal(c.db.heart,0);
c.reset();path(2);event(false,true);path(1);assert.equal(c.db.heart,2);assert.equal(c.db.safety,100);
event(false,false);path(2);path(2,-1);assert.equal(c.db.heart,2);
c=open();path(1);assert.equal(c.db.heart,2);
c.reset();path(3,-1);assert.equal(c.db.heart,3);
const clearance=(world,p)=>world.prims.reduce((d,P)=>Math.min(d,S.primDist(P,p)),Infinity);
let clear=Infinity;
for(let i=0;i<120;i++){
 const a=i*Math.PI/60;
 clear=Math.min(clear,clearance(w,{x:tree.x+2*Math.cos(a),y:1.8,z:tree.z+2*Math.sin(a)}));
}
console.log('Heart orbit clearance',clear);
assert.ok(clear>.8);
const axes={moose:2,frequency:2,clappy:0,tcwarehouse:0,house:2,murderdome:2,haunt:0,edge:2};
for(const [idx,k] of maps.entries()){
 const W=S.MAPS[k].build(),point=t=>{const p=c.spots[k].slice(0,3);p[axes[k]]+=t;return {x:p[0],y:p[1],z:p[2]}};
 let min=Infinity;
 for(let i=-18;i<=18;i++)min=Math.min(min,clearance(W,point(i/10)));
 console.log(k,'corridor clearance',min.toFixed(2));
 assert.ok(min>.4);
 c.reset();c.sample(k,point(0),false,false,.1,null);assert.equal(c.db.goose,idx);
 c.sample(k,point(-1),true,false,.1,null);c.sample(k,point(1),true,false,.1,null);
 c=open();c.sample(k,point(0),true,false,.1,null);assert.equal(c.db.goose,idx+1);
}
assert.deepEqual(Object.keys(c.goal).map(k=>c.unlocked(k)),Array(6).fill(true));
assert.equal(notes.length,5); // combo and trick count reach goal together
for(const title of Object.values(c.names))assert.equal(notes.filter(s=>s.includes(title)).length,1);
assert.ok(c.equip('goose'));assert.ok(!open().db.reverse);
assert.ok(c.equip(null));assert.equal(open().db.worn,null);
const temporary=make(null,()=>{});temporary.award(r,'moose',1);assert.ok(!temporary.saved);
// A stale tab cannot erase an unlock or silently remove an equipped cap.
const A={},store={getItem:k=>A[k],setItem:(k,v)=>A[k]=v};
const fresh=()=>make(store,()=>{});
const first=fresh(),second=fresh();
first.chain('clappy',10);assert.equal(first.db.dirt,0);
first.chain('murderdome',10);assert.ok(first.equip('dirt',true));
second.award({name:'Roll',exec:'CLEAN'},'moose',2);
assert.equal(fresh().db.dirt,10);
assert.equal(fresh().db.worn,'dirt');
assert.equal(fresh().db.reverse,true);
const full=make({getItem:store.getItem,setItem(){throw Error('out of space')}},()=>{});
assert.ok(full.equip(null));full.award({name:'Roll',exec:'CLEAN'},'moose',1);
assert.equal(full.saved,false);assert.equal(full.db.worn,null);
// Exercise the page bridge with real challenge counters and synthetic award objects.
const vm=require('node:vm');
const state={
  document:{createElement:()=>({style:{},setAttribute(){}}),body:{append(){}}},
  localStorage:{getItem(){return null},setItem(){}},matchMedia:()=>({matches:true}),
  addEventListener(){},setTimeout(){},clearTimeout(){},esc:String,
  S,MAP_ID:'murderdome',ME:{testing:false},activeWorld:w,world:w,session:null,
  drone:{pos:tree,time:0,armed:true,crashed:false},buzzOn:()=>false,
  mtCountOk:()=>true,mtMeta:()=>true,lapEntry:-1,score:{lapHeld:0},combo:{names:Array(9)},
  lateTrick:{until:.6},makeHatChallenges:make
};
const bridge=vm.runInNewContext(fs.readFileSync(require.resolve('../src/workshop/hats.js'),'utf8')+';hatLab',state);
const last={name:'Snapback',exec:'CLEAN'};
bridge.award(last);
bridge.challenges.reset(); // respawn before contact is settled
last.exec='BUMP';bridge.settle();
assert.equal(bridge.challenges.db.snap,0);
bridge.award({name:'Roll',exec:'CLEAN'});
state.combo.names.push('Gap');
bridge.comboStep();
assert.equal(bridge.challenges.db.dirt,0);
state.drone.time=1;bridge.sample(.02);
assert.equal(bridge.challenges.db.dirt,10);
assert.equal(bridge.challenges.db.prop,1);
state.buzzOn=()=>true;state.drone.crashed=true;bridge.sample(.02);
assert.equal(bridge.challenges.db.safety,0);
assert.equal(bridge.readHat({id:'crown'}),null);
assert.equal(bridge.readHat({id:'../oops'}),null);
console.log('All six goals, storage and geometry checks passed');
