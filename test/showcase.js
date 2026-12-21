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
vm.runInNewContext(fs.readFileSync(__dirname+'/../src/showcase.js','utf8'),ctx);
(async()=>{
  assert.equal(ctx.passRuns('ACE').length,2);
  assert.match(ctx.passEditor(),/Personal best/);
  store.set('showcase:ace',settings);
  assert.equal(ctx.passPost().picks.length,3);
  assert.match(ctx.passEditor(),/Air frame/);
  await ctx.passPublic('Ace');
  for(const x of ['ps2','PILOT PICK','bbbbb22222','K.W.A.D.','Gold','Favourite trick · Roll','Air frame']) assert.ok(box.innerHTML.includes(x),x);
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
  console.log('Showcase preview, public rendering, pin removal, scope and empty state passed');
})().catch(e=>{console.error(e);process.exitCode=1});
