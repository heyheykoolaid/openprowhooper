'use strict';
// Read-only standings for the local Garage. No private identifiers leave the PC.
const fs=require('node:fs'),path=require('node:path');
require('../src/tricks.js');
require('../src/sim.js');
require('../src/maps.js');
const S=globalThis.Sim, WEEK=604800000;
const maps=Object.keys(S.MAPS).filter(k=>!S.MAPS[k].hidden&&!S.MAPS[k].owner);
const config=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8');
S.setTotwWeeks(config('totw.txt'));
S.setEventWeeks(config('events.txt'));
async function readBoard(){
  const relay=config('dropoff.txt').trim();
  if(relay!=='https://prowhooper-dropoff.prowhooper.workers.dev')throw Error('Unexpected board source');
  const response=await fetch(relay+'/boards',{redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Board unavailable');
  return response.json();
}
function completed(board,at){
  const ev=S.weeklyEvent(at-WEEK,maps);
  if(!ev)throw Error('No completed event');
  const seen=new Set(),cards=[];
  // Match bdCards: sorted archive months, unique runs, legacy 3D map aliases.
  // Never rank half of a week at a month boundary.
  for(const month of new Set([ev.week.slice(0,7),ev.end.slice(0,7)])){
    const rows=board?.months?.[month];
    if(!Array.isArray(rows))throw Error('Incomplete board');
    for(const c of rows){
      if(!c || typeof c.d!=='string' || c.d.slice(0,7)!==month)throw Error('Bad board date');
      if(c.d<ev.week||c.d>ev.end||seen.has(c.id))continue;
      if(typeof c.id!=='string'||!c.id||typeof c.n!=='string'||!c.n||!Number.isSafeInteger(c.s)||
        !Number.isFinite(c.at)||typeof c.m!=='string')throw Error('Incomplete card');
      seen.add(c.id);
      cards.push({...c,m:S.boardMap(c.m).map});
    }
  }
  const ranked=S.eventStandings(ev,cards),top=ranked[0],second=ranked[1];
  const until=Date.parse(ev.week+'T00:00:00Z')+2*WEEK;
  const podium=ranked.slice(0,3).map(({v,c})=>({name:c.n,value:v,score:c.s}));
  const tied=!!second && top.v===second.v && top.c.s===second.c.s && top.c.at===second.c.at;
  const winner=top?.c;
  // Same honour rule as bdMeIs. Only the cosmetic uses this public identity.
  const eligible=winner && !tied && winner.n.trim() && winner.s>0;
  return {pilot:eligible?winner.p:null,summary:{week:ev.week,end:ev.end,until,event:ev.name,unit:ev.unit,map:ev.map?S.MAPS[ev.map]?.title:null,
    count:ranked.length,podium,status:!winner?'empty':tied?'tie':!eligible?'unlinked':'ranked'}};
}
function weekly({source=readBoard,now=Date.now}={}){
  let result=null,pending=null,checked=-Infinity;
  function current(){
    const t=now();
    return result && checked<=t && t-checked<10*60000 && t>=result.summary.until-WEEK && t<result.summary.until?result:null;
  }
  async function refresh(){
    if(pending)return pending;
    if(now()>=checked && now()-checked<(current()?300000:15000)
      && (!result||now()<result.summary.until))return current();
    pending=(async()=>{
      try{
        const data=await source();
        checked=now();
        result=completed(data,checked);
      }catch{checked=now();result=null}
      finally{pending=null}
      return current();
    })();
    return pending;
  }
  function entitlement({pilot,name}={}){
    const win=current();
    if(win?.summary.status!=='ranked')return 0;
    const sameID=pilot && pilot===win.pilot;
    const sameName=typeof name==='string' && name.trim().toLowerCase()===win.summary.podium[0].name.trim().toLowerCase();
    return sameID||sameName?win.summary.until:0;
  }
  function summary(){
    return current()?.summary||{status:'unavailable'};
  }
  return {refresh,entitlement,summary};
}
if(require.main===module){
  const board=weekly();
  board.refresh().then(()=>{
    const s=board.summary();
    if(s.status==='unavailable')throw Error('Cannot read the completed weekly standings');
    console.log(s.week,s.event,s.status,s.podium[0]?.name,s.podium[0]?.value,s.unit,s.count+' pilots');
  }).catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={weekly,completed};
