'use strict';
// Golden Goose 5C. Offline only. Input is the frozen baseline plus its original data directory.
const fs = require('node:fs');
const path = require('node:path');
const D = require('./dataset');
const FL = require('../../src/flightlog');
const { evaluate, format } = require('./audit');
const { early, late } = require('./matching');
const compare = require('./compare');

function peak(rows,a,b) {
  let lo=0, hi=rows.length;
  while(lo<hi) {
    const mid=(lo+hi)>>1;
    if(rows[mid][0]<a) lo=mid+1; else hi=mid;
  }
  let j=-1, max=250;
  for(let i=lo;i<rows.length && rows[i][0]<=b;i++){
    const r=rows[i], rate=Math.hypot(r[8],r[9],r[10]);
    if(r[13] && !r[14] && rate>max){j=i;max=rate;}
  }
  return j;
}
// Two seconds around the angular-rate peak. Reflect roll/yaw together for mirrored tricks.
// Each 200 ms bin keeps both signed rotation and total rotation in degrees.
function vector(rows,i){
  if(i<100 || i+100>rows.length) return null;
  const v=new Float64Array(60);
  let roll=0,yaw=0;
  for(let k=i-100;k<i+100;k++){
    const row=rows[k];
    if(Math.abs(row[0]-rows[i][0]-(k-i)/100)>0.03) return null;
    const n=Math.floor((k-i+100)/20)*6;
    for(let d=0;d<3;d++){
      const x=row[8+d]/100;
      v[n+d]+=x; v[n+3+d]+=Math.abs(x);
    }
    if(Math.abs(row[8])>Math.abs(roll))roll=row[8];
    if(Math.abs(row[10])>Math.abs(yaw))yaw=row[10];
  }
  if((Math.abs(roll)>=Math.abs(yaw)?roll:yaw)<0)
    for(let n=0;n<60;n+=6){v[n]*=-1;v[n+2]*=-1;}
  const length=Math.hypot(...v);
  if(!Number.isFinite(length)||length<80) return null;
  return {v,length};
}
function predict(q,bank,run){
  const best=new Map();
  for(const x of bank){
    if(x.pilot===run.pilot || x.trace===run.trace || x.group!=='development') continue;
    const norm=x.length*q.length;
    let dot=0;
    for(let i=0;i<60;i++)dot+=x.v[i]*q.v[i];
    const sim=dot/norm-0.15*Math.abs(Math.log(x.length/q.length));
    if(sim>=0.85 && sim>(best.get(x.pilot)?.sim??-1))best.set(x.pilot,{name:x.name,sim});
  }
  const [first,second]=[...best.values()].sort((a,b)=>b.sim-a.sim);
  if(!second || first.name!==second.name)return null;
  return {name:first.name,similarity:second.sim};
}
function prepare(rows,r,trace) {
  const bank=[], maybes=[], motion=[];
  if(r.group==='development') for(const l of r.results){
    if(l.kind!=='want'||l.crashed||l.b<=l.a||l.b-l.a>5)continue;
    const i=peak(rows,l.a,l.b),q=vector(rows,i);
    if(!q||r.tiles.some(t=>rows[i][0]>=t.a&&rows[i][0]<=t.b))continue;
    bank.push({...q,name:l.name,pilot:r.pilot,group:r.group,trace});
  }
  const near=(a,t,pad)=>a.some(e=>Math.abs(e.t-t)<=pad);
  for(const m of r.signals.filter(s=>s.kind==='maybe')){
    if(near(r.events.filter(e=>e.name===m.name),m.t,1)||near(maybes.filter(e=>e.name===m.name),m.t,1))continue;
    maybes.push({name:m.name,t:m.t,q:vector(rows,peak(rows,m.t-1.5,m.t+0.2))});
  }
  // Overlapping, label-independent windows. Do not use the target's decisions to seed proposals.
  for(let i=100;i<rows.length-100;i+=100){
    const j=peak(rows,rows[i][0]-.5,rows[i][0]+.5);
    if(j<0)continue;
    const t=rows[j][0];
    if(near(r.events,t,1.25)||near(maybes,t,1.25)||near(motion,t,.6))continue;
    const q=vector(rows,j);
    if(q)motion.push({t,q});
  }
  return {bank,maybes,motion,trace,pilot:r.pilot};
}
function suggest(input,bank) {
  const pass=[],all=[];
  for(const {name,t,q} of input.maybes){
    all.push({name,t,route:'library'});
    const vote=q&&predict(q,bank,input);
    if(vote?.name===name)pass.push({...vote,t,route:'supported'});
  }
  const fresh=[];
  for(const {t,q} of input.motion){
    const vote=predict(q,bank,input);
    if(vote)fresh.push({...vote,t,route:'motion'});
  }
  // One optional question per recording at most. Never change the score.
  const one=pass.concat(fresh).sort((a,b)=>b.similarity-a.similarity||a.t-b.t).slice(0,1);
  return {all,pass,fresh,one};
}
function rescore(r,calls){
  const ev=r.results.map(({status,call,calls,alternatives,...l})=>l);
  return evaluate({...r,ev,calls:calls.slice().sort((a,b)=>a.t-b.t)});
}
function investigate(r,t){
  const inWindow=e=>e.t>=t.a-early&&e.t<=t.b+late;
  const available=t.observed.slice(), missing=[];
  for(const name of t.names){
    const j=available.indexOf(name);
    if(j>=0){available.splice(j,1);continue;}
    const stages=new Set(r.signals.filter(s=>s.name===name&&inWindow(s)).map(s=>s.kind));
    const nearby=r.events.some(e=>e.name===name&&!inWindow(e)&&e.t>=t.a-1&&e.t<=t.b+2);
    missing.push({name,stages:[...stages],nearby});
  }
  let pos=0;
  for(const name of t.observed)if(name===t.names[pos])pos++;
  const reason=t.kind==='same'?'exact':pos===t.names.length?'extra':!missing.length?'order':
    !t.observed.length?'silent':missing.length===t.names.length?'different names':'partial';
  return {episode:r.key,group:r.group,a:t.a,b:t.b,expected:t.names,observed:t.observed,missing,reason};
}
function readTrace(root,a,r){
  const files=r.sources.map(i=>a.manifest[i]).filter(m=>m.source===0);
  for(const f of files){
    const file=path.resolve(root,f.path);
    if(!file.startsWith(path.resolve(root)+path.sep))throw Error('Invalid trace path');
    const bytes=fs.readFileSync(file);
    if(D.hash(bytes)!==f.sha256)throw Error('Frozen evidence changed: '+r.key);
    const p=JSON.parse(bytes);
    const list=p.format==='pro-whooper-telemetry-bundle/1'?p.items.map(x=>x.payload):[p];
    for(const x of list){
      const id=x.format==='pro-whooper-flight/1'?x.id:x.flight;
      if(!x.trace || 'flight-'+D.hash(String(id)).slice(0,20)!==r.key)continue;
      if(x.trace.hz!==100||x.trace.cols.slice(8,11).join()!=='rollRate,pitchRate,yawRate')throw Error('Incompatible trace');
      return x.trace;
    }
  }
  throw Error('Missing trace '+r.key);
}
module.exports={prepare,suggest,predict,vector,peak,rescore,investigate,readTrace};
function summarize(a,b){
  const diff=compare(a,b), byGroup={}, reviews=[];
  let changed=0,exact=0,extra=0,unjudged=0;
  for(let i=0;i<b.runs.length;i++){
    const r=b.runs[i],base=a.runs[i];
    if(JSON.stringify(r.events.map(e=>[e.name,e.t]))!==JSON.stringify(base.events.map(e=>[e.name,e.t])))changed++;
    exact+=r.sequences.filter(s=>s.kind==='same').length;
    extra+=r.events.length-base.events.length;
    for(const e of r.events){
      if(!['supported','library','motion'].includes(e.route))continue;
      if(e.review==='unreviewed')unjudged++;
      reviews.push({episode:r.key,group:r.group,t:e.t,name:e.name,route:e.route,review:e.review});
    }
    const g=byGroup[r.group]??={flights:0,hits:0,misses:0,rejected:0,avoided:0,added:0};
    g.flights++;g.added+=r.events.length-base.events.length;
    for(const l of r.results)g[{hit:'hits',miss:'misses',avoided:'avoided',rejected:'rejected'}[l.status]]++;
  }
  const count=(r,name)=>r.events.filter(e=>e.name===name).length;
  const changes=diff.changes.map(c=>{
    const i=a.runs.findIndex(r=>r.key===c.episode);
    const first=a.runs[i],next=b.runs[i];
    const times=r=>r.events.filter(e=>e.name===c.trick&&e.t>=c.a-early-3&&e.t<=c.b+late+3).map(e=>e.t);
    return {...c,before:times(first),after:times(next),countDelta:count(next,c.trick)-count(first,c.trick)};
  });
  const unreviewed=runs=>runs.reduce((n,r)=>n+r.events.filter(e=>e.review==='unreviewed').length,0);
  return {changed,extra,unjudged:reviews.length?unjudged:null,unreviewedDelta:unreviewed(b.runs)-unreviewed(a.runs),
    exact,byGroup,...diff,changes,reviews};
}
async function run(a,root){
  if(a.format!==format||!a.fingerprint)throw Error('Expected a frozen OPW audit');
  const base={format,fingerprint:a.fingerprint,runs:a.runs.filter(r=>r.source==='community')};
  for(const [name,sha] of Object.entries(a.policy.files)){
    if(name.includes('..')||!name.match(/^(tools|test)\/[a-z0-9/.-]+\.js$/i)||D.digest(path.join(D.root,name))!==sha)
      throw Error('Scoring policy mismatch: '+name);
  }
  const features=[],bank=[],combos=[];
  for(const r of base.runs){
    if(!r.candidateAudit||!r.pilot||!Array.isArray(r.signals))throw Error('Missing replay signals or pilot key');
    const trace=readTrace(root,a,r);
    const f=prepare(await FL.unpack(trace),r,D.hash(trace.data));
    features.push(f);bank.push(...f.bank);
    for(const t of r.sequences)combos.push(investigate(r,t));
  }
  const proposed=features.map(f=>suggest(f,bank));
  const variants={};
  for(const arm of ['control','cube','all','pass','fresh','one']){
    const next=base.runs.map((r,i)=>{
      const calls=arm==='cube'?(r.cubeTrial||r.calls):r.calls.concat(proposed[i][arm]||[]);
      return rescore(r,calls);
    });
    variants[arm]=summarize(base,{...base,runs:next});
  }
  if(variants.control.changed||variants.control.changes.length)throw Error('Baseline did not reproduce');
  return {format:'opw-shadow/1',fingerprint:a.fingerprint,flights:base.runs.length,
    trialFlights:base.runs.filter(r=>r.cubeTrial).length,templates:bank.length,
    trainingPilots:new Set(bank.map(x=>x.pilot)).size,combos,variants};
}
module.exports.run=run;
if(require.main===module){
  const [audit,root,out]=process.argv.slice(2);
  if(!out)throw Error('Usage: node tools/recognition/shadow.js audit.json DATA NEW-REPORT.json');
  run(JSON.parse(fs.readFileSync(audit)),root).then(result=>{
    fs.writeFileSync(out,JSON.stringify(result,null,2),{flag:'wx',mode:0o600});
    console.log(result.flights,'community replays,',result.templates,'templates');
    for(const [k,v] of Object.entries(result.variants))console.log(k,v.extra,v.unjudged,v.exact,v.totals);
  }).catch(e=>{console.error(e);process.exitCode=1});
}
