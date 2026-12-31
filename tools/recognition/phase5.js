'use strict';
// Phase 5B.2. Summarise a frozen recognition audit; do not reinterpret its matches.
const fs = require('node:fs');
const {format}=require('./audit');
const ratio=(a,b)=>b?a/b:null;
function median(values) {
  if(!values.length) return null;
  const a=values.slice().sort((x,y)=>x-y);
  return (a[Math.floor((a.length-1)/2)]+a[Math.floor(a.length/2)])/2;
}
function describe(runs,filter=()=>true) {
  let hit=0,miss=0,rejected=0,avoided=0,wantWeight=0,hitWeight=0,episodes=0;
  const pilots=new Set(), timing=[], edited=[], perPilot=new Map();
  for(const r of runs){
    const rows=r.results.filter(x=>filter(x,r));
    if(!rows.length) continue;
    episodes++;
    for(const x of rows){
      if(x.kind==='not'){
        if(x.status==='rejected') rejected++;
        if(x.status==='avoided') avoided++;
        continue;
      }
      if(x.kind!=='want') continue;
      if(r.pilot){
        pilots.add(r.pilot);
        const p=perPilot.get(r.pilot)||[0,0];
        p[0]+=Number(x.status==='hit'); p[1]++;
        perPilot.set(r.pilot,p);
      }
      wantWeight+=x.w;
      if(x.status==='miss'){miss++;continue;}
      const call=r.events[x.call];
      if(!call || call.name!==x.name || !Number.isFinite(call.t)) throw Error('Invalid positive match');
      hit++;hitWeight+=x.w;
      const distance=Math.abs(call.t-x.b);
      timing.push(distance);
      if((r.raw||[]).some(l=>l.timed && l.actual===x.name && l.a===x.a && l.b===x.b))
        edited.push(distance);
    }
  }
  const per=[...perPilot.values()];
  return {episodes,pilots:pilots.size,hit,miss,recall:ratio(hit,hit+miss),
    weightedRecall:ratio(hitWeight,wantWeight),rejected,avoided,retrigger:ratio(rejected,rejected+avoided),
    medianPilotRecall:median(per.map(([a,b])=>a/b)),topPilotShare:ratio(Math.max(0,...per.map(p=>p[1])),hit+miss),
    medianAbsEndSeconds:median(timing),timedHits:edited.length,medianTimedAbsEndSeconds:median(edited)};
}
function sections(audit){
  if(audit.format!==format || !audit.fingerprint) throw Error('Expected a frozen recognition audit');
  const human=audit.runs.filter(r=>r.source==='community');
  const groups=(runs,fn)=>{
    const buckets=new Map();
    for(const r of runs){
      const k=fn(r);
      if(!buckets.has(k)) buckets.set(k,[]);
      buckets.get(k).push(r);
    }
    return Object.fromEntries([...buckets].sort(([a],[b])=>a.localeCompare(b)).map(([k,rs])=>[k,describe(rs)]));
  };
  const names=[...new Set(human.flatMap(r=>r.results.map(x=>x.name)))].sort();
  const tricks=names.map(name=>({name,...describe(human,x=>x.name===name)}))
    .sort((a,b)=>b.miss-a.miss||b.rejected-a.rejected);
  const sequences=human.flatMap(r=>r.sequences||[]);
  const combos={tiles:sequences.length,exact:0,wrongOrder:0,different:0};
  for(const s of sequences) combos[s.kind==='same'?'exact':s.kind==='order'?'wrongOrder':'different']++;
  const warnings={};
  for(const w of human.flatMap(r=>r.warnings||[])) warnings[w.reason]=(warnings[w.reason]||0)+1;
  return {fingerprint:audit.fingerprint,coverage:audit.coverage,issues:audit.issues.length,
    bySource:groups(audit.runs,r=>r.source),community:describe(human),combos,warnings,
    byTilt:groups(human,r=>!Number.isFinite(r.tilt)?'unknown':r.tilt<20?'<20':r.tilt<30?'20-29':r.tilt<40?'30-39':'40+'),
    byMap:groups(human,r=>r.map||'unknown'),byPilotBucket:groups(human,r=>r.group||'unassigned'),
    byPilot:groups(human,r=>r.pilot||'unassigned'),
    byVoices:{single:describe(human,x=>x.people===1),multiple:describe(human,x=>x.people>1)},
    tricks};
}
if(require.main===module){
  if(!process.argv[2]) throw Error('Pass audit.json from recognition:audit');
  console.log(JSON.stringify(sections(JSON.parse(fs.readFileSync(process.argv[2],'utf8'))),null,2));
}
module.exports={describe,sections};
