// Run with node test/showcase.js. No network or real profile needed.
const assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const listeners={}, box={}, rows=[
  {id:'aaaaa11111',d:'2026-10-01',s:500,n:'Ace',m:'park',k:4,tr:['Roll']},
  {id:'bbbbb22222',d:'2026-10-02',s:200,n:'Ace',m:'park',tr:[]},
  {id:'ccccc33333',d:'2026-10-03',s:900,n:'Other',m:'park'}
];
const store=new Map(), BD={pilot:'Ace'}, settings={color:2,frame:'air',title:'Roll',favorite:'Roll',run:rows[1].id,picks:['kw','s/2026-10/park','debut','extra']};
const ctx={store,BD,window:{},document:{addEventListener:(k,f)=>listeners[k]=f,querySelectorAll:()=>[]},
  $:()=>box,bdCards:()=>rows,pilotName:()=>'Ace',bdTrophies:()=>({ace:[{mo:'2026-10',map:'park',place:1}]}),
  bdEventMedals:()=>({}),bdVerified:()=>false,BD_MEDAL:['Gold'],lbMapTitle:()=> 'Park',bdNum:String,
  S:{badgeClean:()=>[],PARTS:{frames:{air:{name:'Air frame'}}}},FS_LESSONS:[{name:'Roll'}],spec:{frame:'air'},
  fsProg:()=>({passed:{Roll:true}}),mtPinsPosted:()=>[],mtLink:()=>'',mtRender:()=>{},lbBase:()=>'test',
  esc:x=>String(x).replaceAll('<','&lt;'),fetch:async()=>({ok:true,json:async()=>({name:'Ace',totals:{showcase:settings}})})};
vm.runInNewContext(fs.readFileSync(__dirname+'/../src/showcase.js','utf8')+'\n;window.opwEnamel=opwEnamel;',ctx);
(async()=>{
  assert.equal(ctx.passRuns('ACE').length,2);
  // A private snapshot is never read by a session post. Only explicitly shared
  // fields can travel, even when an older card contains extra settings.
  store.set('pilotCard:ace',{kit:{build:{frame:'air'},rates:{type:'ACTUAL'}}});
  assert.equal(ctx.passPost().build,undefined);
  assert.equal(ctx.passPost().rates,undefined);
  const axis={center:120,max:800,expo:.1,rcRate:1.2,superRate:.75,rcExpo:.25,pid:11};
  for(const type of ['ACTUAL','BETAFLIGHT','KISS']){
    const rates={type,roll:axis,pitch:axis,yaw:axis,privateNote:'private'};
    store.set('showcase:ace',{rates,setupName:'private',tune:{idle:.12}});
    const post=ctx.passPost();
    assert.equal(post.rates.type,type);
    assert.equal(post.build,undefined);
    assert.equal(post.tune,undefined);
    assert.equal(post.setupName,undefined);
    assert.equal(post.rates.privateNote,undefined);
    for(const ax of ['roll','pitch','yaw'])
      assert.deepEqual(Object.keys(post.rates[ax]),type==='ACTUAL'?['center','max','expo']:['rcRate','superRate','rcExpo']);
    for(const yaw of [null,{}, {...axis,rcExpo:1.1,expo:NaN},{...axis,center:'120',rcRate:0}])
      assert.equal(ctx.passClean({rates:{...rates,yaw}}).rates,undefined);
  }
  store.delete('showcase:ace');
  assert.match(ctx.passEditor(),/Personal best/);
  store.set('showcase:ace',settings);
  assert.equal(ctx.passPost().picks.length,3);
  assert.match(ctx.passEditor(),/Air frame/);
  await ctx.passPublic('Ace');
  for(const x of ['ps2','PILOT PICK','bbbbb22222','K.W.A.D.','#1 · 2026-10','Favourite trick · Roll','Air frame']) assert.ok(box.innerHTML.includes(x),x);
  assert.ok(!box.innerHTML.includes('ccccc33333'));
  listeners.click({target:{closest:()=>({dataset:{pspick:'kw'}})}});
  assert.equal(ctx.passPost().picks.includes('kw'),false);
  ctx.rgMedals=()=>"race-test";store.set("race-test",{track:3});
  assert.match(ctx.passEditor(),/RaceGOW/);
  assert.equal(ctx.passAwards("Other",[],[],[]).length,0);
  assert.equal(ctx.passAwards("Other",[],[],["race/2"])[0].detail,"Silver");
  const html=ctx.passHero('<img>',ctx.passRuns('Ace'),ctx.passClean({run:'ccccc33333',frame:'__proto__',title:'<svg>',color:900}),[],false);
  assert.ok(!html.includes('<img>')&&!html.includes('<svg>')&&html.includes('aaaaa11111'));
  rows.length=0; assert.match(ctx.passEditor(),/Post a session/);
  // the trophies (trophies.js): what is unveiled, and that a pilot's name never becomes markup on a page
  const T={...ctx,TR_TEST:{},matchMedia:()=>({matches:true}),setTimeout:()=>0,mode:'menu'};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../src/trophies.js','utf8')+'\n;TR_TEST.trNew=trNew;TR_TEST.trKey=trKey;TR_TEST.trArt=trArt;TR_TEST.trEvent=trEvent;TR_TEST.kinds=Object.keys(TR_KIND);TR_TEST.trTile=trTile;',T);
  const {trNew,trKey,trArt,trEvent,trTile,kinds}=T.TR_TEST, a=(id,kind,place)=>({id,label:id,detail:'',how:'',tro:{kind,place}});
  const all=[a('debut','debut'),a('race/3','medal',1),a('race/2','medal',2),a('s/x','season',2),a('e/y','event',1)], ids=L=>L.map(x=>x.id).join();
  assert.equal(ids(trNew(all,[])),'s/x,e/y,race/3,debut');
  assert.equal(ids(trNew(all,['s/x','e/y','debut','race/2'])),'race/3');
  assert.equal(ids(trNew(all,all.map(x=>x.id))),'');
  assert.equal(ids(trNew(all.slice(0,3))),'');
  assert.equal(ids(trNew(all)),'s/x,e/y,race/3,debut');
  const e1=trEvent({week:'2026-12-14',name:'Clean Sweep',place:1},'<img onerror=x>'), e2=trEvent({week:'2026-12-14',name:'Clean Sweep',place:1},'Ace');
  assert.notEqual(trKey(e1),trKey(e2));
  assert.match(e2.by,/Ace · DEC 14 2026/);
  assert.ok(!trTile({id:'e',tro:e1,label:'<img>',detail:'',how:''}).includes('<img'));
  assert.ok(trArt(e2,'<svg/>').includes('<svg/>'));
  assert.equal(kinds.join(),'season,event,medal,five,gold5,tour,kwad,verified,debut');
  // the trick badges (trickbadges.js): one for every trick in the book, and none for a name that is not a trick
  require('../src/tricks.js'); require('../src/sim.js');
  const K=globalThis.Sim,B={...T,window:{},S:K,MT:{st:{c:{}}},opwEnamel:ctx.window.opwEnamel,OUT:{}};
  vm.runInNewContext(fs.readFileSync(__dirname+'/../src/trophies.js','utf8')+fs.readFileSync(__dirname+'/../src/trickbadges.js','utf8')+'\n;OUT.b=trBadge;OUT.k=trKey;OUT.a=trBadgeAward;OUT.art=TB_ART;OUT.fam=TB_FAM;',B);
  const {b:badge,k,a:award}=B.OUT, names=globalThis.TPW_TRICKS.filter(t=>t.pts>0).map(t=>t.name.trim());
  assert.ok(names.length>80);
  assert.equal(names.filter(n=>!badge(n,1,1)).join(),"");
  for(const n of ['<img src=x>','No such trick','__proto__']) assert.ok(!badge(n,1,1),n);
  assert.equal(new Set([1,2,3,4,5].map(i=>k(badge('Powerloop',i,1)))).size,5);
  assert.notEqual(k(badge('Powerloop',5,2)),k(badge('Powerloop',5,3)));
  const w=award('Powerloop',{i:3,lvl:1,n:64,next:110,nextName:'Hall of Fame'});
  assert.equal(w.detail,'Gold');
  assert.equal(ids(trNew([w])),''); // badges earned before this are not unveiled
  assert.equal(ids(trNew([w],['x'])),w.id);
  console.log('Showcase preview, public rendering, pin removal, scope and empty state passed');
})().catch(e=>{console.error(e);process.exitCode=1});
