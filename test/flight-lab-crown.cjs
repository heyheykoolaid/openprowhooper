'use strict';
// Run with node test/flight-lab-crown.cjs. Every fetch is an in-memory fixture.
const assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs');
const {completed}=require('../tools/weekly-crown.cjs');
const source=file=>fs.readFileSync(require.resolve('../src/'+file),'utf8');
const lab=source('flight-lab.js').replace('false/*PUBLIC_FLIGHT_LAB*/','true');
const boards=source('boards.js');
const plain=x=>JSON.parse(JSON.stringify(x));
const week=604800000,monday=Date.UTC(2026,11,28);
let now=monday+1000,name='Renamed',id='pilotA',offline=false,labDown=true;
const card=(n,s,extra={})=>({n,s,id:n+s,p:'pilot'+n[0],at:123,m:'clappy',d:'2026-12-22',nb:true,tr:['Roll'],...extra});
const dec=[card('Ace',120),card('ACE',90),card('Bob',120,{at:124}),card('Crash',999,{nb:false}),
  card('Next',700,{d:'2026-12-28',cb:300}),card('Duplicate',1000,{id:'Ace120'})];
let board={months:{'2026-12':dec}};
const memory=new Map(),requests=[],builds={};
const stock={finish:'stock',charm:'none'},wear={...stock,hat:'crown'};
function boot(){
  const noop=()=>{};
  const node={append:noop,after:noop,before:noop,prepend:noop,addEventListener:noop,insertAdjacentHTML:noop,
    querySelector:()=>node,querySelectorAll:()=>[node,node,node],getContext:noop,style:{setProperty:noop},
    classList:{toggle:noop},focus:noop};
  const ctx=vm.createContext({
    S:globalThis.Sim,Date:class extends Date{static now(){return now}},URLSearchParams,structuredClone,
    weeklyCrownThumb:'fixture.png',spec:{frame:'small'},GAR_PARTK:['frame'],fittedCamera:()=>1,fittedCanopy:()=>1,mode:'fly',pilotTrial:null,
    garSetupClean:s=>s,recap:{},FV:{},tel:{},store:{get:()=>({pilot:id})},pilotName:()=>name,
    localStorage:{getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v),removeItem:k=>memory.delete(k)},
    location:{search:''},labRotations:require('../src/flight-lab-rotations.js'),
    $:()=>node,window:node,document:{...node,createElement:()=>node,body:node},matchMedia:()=>node,
    panel:node,stageNode:node,sym:()=>'',draw:noop,view:'build',listOpen:true,category:'accessories',
    THREE:{Vector3:class{}},Image:class{},MutationObserver:class{observe(){}},setTimeout:noop,clearTimeout:noop,addEventListener:noop,
    lbBase:()=>'/synthetic',fetch:async(url,opts)=>{
      requests.push({url,opts});
      if(url==='/synthetic/boards'){
        if(offline)throw Error('offline');
        return {ok:true,json:()=>structuredClone(board)};
      }
      if(labDown)return {ok:false};
      if(url==='/lab/api/equip')builds[opts.headers['X-OPW-Build']]=JSON.parse(opts.body);
      return {ok:true,json:()=>({credit:5,builds:structuredClone(builds)})};
    }
  });
  vm.runInContext(boards+'\n'+lab,ctx);
  vm.runInContext('(()=>{'+source('workshop/accessories.js') + '\nconst hatLab={equipped:()=>null,challenges:{goal:{},unlocked:()=>false}};\n' + source('workshop/hat-shelf.js')+`
    globalThis.bench={open(){caseOpen=true;return loadCase()},tick:()=>tickHat(1),
      click:dataset=>casePanel.onclick({target:{closest:()=>({dataset})}}),
      get gear(){return issued},get preview(){return trying}};
  })()`,ctx);
  const pilot=ctx.flightLab.pilot;
  return {ctx,pilot,c:pilot.champion,owned:()=>pilot.forBuild(ctx.spec)};
}
async function run(){
  let {ctx,pilot,c,owned}=boot();
  const compare=async()=>{
    await c.refresh(true);
    assert.deepEqual(plain(c.weekly),completed(board,now).summary);
  };
  await Promise.all([c.refresh(),c.refresh()]);
  assert.equal(requests.length,1);
  assert.equal(c.weekly.podium[0].name,'Ace');
  assert.equal(c.count(' aCE '),1);
  assert.equal(c.count('Bob'),0); // Second place
  assert.equal(c.count('Next'),0); // Current event
  assert.equal(c.count(''),0);
  assert.equal(requests.length,1);
  assert.equal((await pilot.wardrobe()).crownUntil,monday+week);
  await pilot.wardrobe({hat:'crown'});
  assert.equal(requests.length,2); // Just the board and a failed Lab GET
  assert.equal(owned().hat,'crown');
  assert.equal(pilot.forBuild({frame:'other'}),null);
  ({ctx,pilot,c,owned}=boot());
  assert.equal(owned(),null);
  await compare();
  assert.equal(owned().hat,'crown');
  id='pilotB';pilot.identityChanged();
  assert.equal(owned(),null);
  await assert.rejects(pilot.wardrobe(wear),/locked/);
  name='  aCe ';
  assert.equal(c.gear(ctx.spec).crownUntil,monday+week);
  assert.equal(owned(),null); // Same callsign doesn't copy another pilot's preference
  id='';await pilot.wardrobe(wear);
  assert.equal(owned().hat,'crown');
  name='New';assert.equal(owned(),null);
  name='Ace';id='pilotA';
  labDown=false;
  await pilot.wardrobe({...stock,hat:'none'});
  assert.equal(owned(),null);
  const normal={finish:'spark',charm:'clappy'};
  await pilot.wardrobe({...normal,hat:'crown'});
  const post=requests.at(-1);
  assert.equal(post.url,'/lab/api/equip');
  assert.deepEqual(JSON.parse(post.opts.body),normal);
  assert.deepEqual(Object.keys(post.opts.headers).sort(),['Content-Type','X-OPW-Build']);
  assert.doesNotMatch(JSON.stringify(requests),/pilotA|Ace|Renamed|sharing|crown/);
  const rig=pilot.snapshotRig();
  assert.deepEqual(plain(rig.wear),{...normal,hat:'crown',crownUntil:monday+week});
  ctx.pilotTrial=true;
  assert.equal(pilot.visual().wear,null);
  assert.equal(pilot.snapshotRig(),null);
  ctx.pilotTrial=null;ctx.mode='viewer';
  assert.equal(pilot.visual().wear,null);
  ctx.FV.of={rig:{build:ctx.spec,wear:{charm:'clappy'}}};
  assert.deepEqual(plain(pilot.visual().wear),{charm:'clappy'});
  ctx.mode='fly';
  offline=true;await c.refresh(true);
  assert.equal(c.weekly,undefined); // bdLoad returned old data
  assert.deepEqual(plain(owned()),normal);
  offline=false;await compare();
  assert.equal(owned().hat,'crown');
  now+=600000;assert.deepEqual(plain(owned()),normal);
  now=monday+week-1;await compare();
  now++;assert.deepEqual(plain(owned()),normal);
  assert.equal(pilot.cleanWear(rig.wear).hat,undefined);
  await c.refresh();assert.equal(c.weekly,undefined); // Missing January archive
  assert.equal(c.count('Ace'),1);
  const jan=board.months['2027-01']=[card('Ace',10,{cb:500,d:'2027-01-02'})];
  await compare();assert.equal(owned().crownUntil,monday+2*week);
  assert.equal(c.count('Ace'),2);
  jan.push({...jan[0],id:'tie',n:'Equal'});
  await compare();assert.equal(c.weekly.status,'tie');
  assert.equal(c.count('Ace'),1);
  assert.equal(c.count('Equal'),0);
  assert.deepEqual(plain(owned()),normal);
  jan[1].at++;await compare();assert.equal(owned().hat,'crown');
  jan.push({d:'2027-01-03'});await c.refresh(true);
  assert.equal(c.weekly,undefined);
  assert.deepEqual(plain(owned()),normal);
  jan.pop();jan[0].n='   ';await compare();
  assert.equal(c.weekly.status,'unlinked');
  assert.deepEqual(plain(owned()),normal);
  jan[0].n='Ace';
  now=monday-week+100;
  board={months:{'2026-12':[card('Ace',30,{m:'house3d',d:'2026-12-14'}),card('Bob',100,{d:'2026-12-17'})]}};
  await compare();assert.equal(owned().hat,'crown');
  board.months['2026-12']=[];await compare();assert.equal(c.weekly.status,'empty');
  ctx.bdLoad=undefined;await c.refresh(true);assert.equal(c.weekly,undefined);
  assert.deepEqual(plain(owned()),normal);
  // Keep the case open through an identity change, a failed refresh and a repeat win.
  now=monday+500;board={months:{'2026-12':dec}};labDown=true;memory.clear();
  ({ctx,pilot,c,owned}=boot());
  const bench=ctx.bench;
  await bench.open();await c.refresh();bench.tick();
  assert.equal(bench.gear.crownUntil,monday+week);
  const before=requests.length;
  await bench.click({hat:'crown'});await bench.click({ac:'save'});
  assert.equal(requests.length,before);
  assert.equal(bench.gear.hat,'crown');
  id='other';name='Other';pilot.identityChanged();bench.tick();
  assert.equal(bench.preview.hat,'none');
  id='pilotA';pilot.identityChanged();bench.tick();
  assert.equal(bench.preview.hat,'crown');
  offline=true;await c.refresh(true);bench.tick();
  assert.equal(bench.gear.crownUntil,0);assert.equal(bench.preview.hat,'none');
  offline=false;now=monday+week;board.months['2027-01']=[jan[0]];
  await c.refresh();bench.tick();
  assert.equal(bench.gear.crownUntil,monday+2*week);assert.equal(bench.preview.hat,'crown');
  console.log('Public weekly crown passed with synthetic boards and an in-memory wardrobe.');
}
run().catch(error=>{console.error(error);process.exitCode=1});
