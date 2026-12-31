// Offline check with a week spanning a season boundary and a separate event ladder.
const assert = require('node:assert/strict');
const source = require('node:fs').readFileSync(__dirname + '/../src/boards.js','utf8');
const cards = [
  ['Ace','park',800,'2026-12-31',2],
  ['ACE','park',400,'2027-01-02',3],
  ['Rex','park',800,'2027-01-01',1],
  ['Pilot','park',1200,'2026-11-02',4],
  ['Ace','tower',500,'2026-10-10',5]
].map(([n,m,s,d,at])=>({n,m,s,d,at}));
const ctx = {BD:{data:{}},lbToday:()=> '2027-01-02',bdCards:()=>cards,
  bdEventNow:()=>({name:'Combo King'}),
  S:{MAPS:{park:{},tower:{}},eventStandings:()=>[{c:cards[1]},{c:cards[2]}]}};
require('node:vm').runInNewContext(
  source.slice(source.indexOf('const bdDay ='),source.indexOf('const bdMonthEnd ='))+
  source.slice(source.indexOf('function bdBest('),source.indexOf('function bdTrophies(')),ctx);
const {maps,event}=ctx.bdPilotRanks('ace','tower');
assert.equal(maps[0].map,'tower');
assert.equal(maps[0].week,null);
assert.equal(maps[0].month,null);
assert.equal(maps[0].all.place,1);
assert.equal(maps[1].week.place,2);
assert.equal(maps[1].week.total,2);
assert.equal(maps[1].week.run.s,800);
assert.equal(maps[1].month.run.s,400);
assert.equal(maps[1].all.place,3);
assert.equal(event.place,1);
assert.equal(ctx.bdPilotRanks('Pilot').event,null);
ctx.BD.data=null;
assert.equal(ctx.bdPilotRanks('Ace'),null);
console.log('Profile ranks match map, calendar, tie order, event and history availability.');
ctx.S.canonTrick = n=>n==='Barrel Roll'?'Roll':n;
assert.deepEqual(Array.from(ctx.bdSignatures([['Roll','Barrel Roll','Flip'],['Roll'],[]]),x=>Array.from(x)),[['Roll',2],['Flip',1]]);
let saved;
ctx.store={set:(key,v)=>{assert.equal(key,'lbBeat');saved=v}};
cards[0].id='first';cards[1].id='second';
assert(ctx.bdToggleTarget('first'));
assert.equal(saved.score,800);
assert.equal(saved.map,'park');
assert.equal(ctx.bdToggleTarget('stale'),false);
assert.equal(saved.id,'first');
assert(ctx.bdToggleTarget('second'));
assert.equal(saved.score,400);
assert(ctx.bdToggleTarget('second'));
assert.equal(saved,null);
console.log('Signature counts, target selection, stale runs, replacement and clear passed.');
