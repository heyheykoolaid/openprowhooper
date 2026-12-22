'use strict';
// 5D: independent signed-axis segmentation on the flight clock. No labels or detector output.
const fs=require('node:fs'),path=require('node:path');
const D=require('./dataset'),E=require('../evidence'),FL=require('../../src/flightlog');
const {readTrace}=require('./shadow');
const S=globalThis.Sim;
const round=n=>Math.round(n*1000)/1000;
function segment(rows,options={}){
  const {start=150,stop=85,gap=0.06,min=45}=options;
  let block=0,prev,active=[null,null,null];
  const out=[];
  function finish(k){
    const x=active[k];active[k]=null;
    if(x && Math.abs(x.angle)>=min) out.push({...x,angle:round(x.angle),peak:round(x.peak)});
  }
  for(const r of rows){
    const dt=prev?r[0]-prev[0]:0;
    if(!prev||dt<=0||dt>0.035||!r[13]||r[14]||!prev[13]||prev[14]||
       Math.hypot(r[1]-prev[1],r[2]-prev[2],r[3]-prev[3])>1.5){
      for(let k=0;k<3;k++)finish(k);
      block++;prev=r;continue;
    }
    for(let k=0;k<3;k++){
      const v=(r[k+8]+prev[k+8])/2, speed=Math.abs(v),dir=Math.sign(v);
      let x=active[k];
      if(x && (prev[0]-x.b>gap+1e-6 || (dir!==x.dir && speed>=stop))){finish(k);x=null;}
      if(!x && speed>=start)x=active[k]={block,axis:'RPY'[k],dir,a:prev[0],b:r[0],angle:0,peak:0,t:r[0]};
      if(!x||dir!==x.dir||speed<stop)continue;
      x.angle+=v*dt;x.b=r[0];
      if(speed>x.peak){x.peak=speed;x.t=r[0];}
    }
    prev=r;
  }
  for(let k=0;k<3;k++)finish(k);
  return out.sort((x,y)=>x.t-y.t||x.a-y.a);
}
// Preserve overlapping axes as one movement unless their peaks are separated.
function movements(tokens){
  const groups=[];
  for(const x of tokens){
    const g=groups.at(-1);
    if(!g||g.block!==x.block||x.t-g.t>0.12||g.axes.includes(x.axis)){
      groups.push({block:x.block,t:x.t,a:x.a,b:x.b,axes:x.axis,parts:[x]});
    }else{
      g.axes+=x.axis;g.parts.push(x);g.a=Math.min(g.a,x.a);g.b=Math.max(g.b,x.b);
    }
  }
  return groups;
}
function boundaries(rows,groups){
  const cuts=[];
  for(let k=1;k<groups.length;k++){
    const l=groups[k-1],r=groups[k];
    if(l.block!==r.block||r.t-l.t<0.14)continue;
    let best=Infinity,time;
    for(const p of rows){
      if(p[0]<l.t+0.04)continue;
      if(p[0]>r.t-0.04)break;
      const speed=Math.hypot(p[8],p[9],p[10]);
      if(speed<best){best=speed;time=p[0];}
    }
    if(time==null)continue;
    const ratio=best/Math.min(...[l,r].map(g=>Math.max(...g.parts.map(x=>x.peak))));
    cuts.push({time,ratio:round(ratio),speed:round(best),k});
  }
  return cuts;
}
function geometry(rows,world,tilt,tile){
  const from=Math.max(rows[0][0],tile.a-3),to=Math.min(rows.at(-1)[0],tile.b+3);
  const crossings=[];
  const seen=new Set();
  S.replayTrace(rows,{from,to,tail:0,world,camTilt:tilt,hook(det){
    const fn=det.update;
    det.update=function(...args){
      const result=fn.apply(this,args);
      for(const c of this.crossLog){
        if(seen.has(c))continue;
        seen.add(c);crossings.push(c);
      }
      return result;
    };
  }});
  return crossings.map(c=>({t:round(from+c.t-.001),kind:c.kind,obj:c.obj,name:c.name,
    dir:c.dir,flat:!!c.flat,square:!!c.sq,up:c.upY,forward:c.fwdDot}));
}
module.exports={segment,movements,boundaries,geometry};
// A return needs two passes under the same obstacle in opposing directions.
// This is a necessary geometry check, not proof of a completed Rollback.
function returns(log,tile){
  const pairs=[];
  for(let i=0;i<log.length;i++){
    const u=log[i];
    if(u.kind!=='U'||!(u.up>.5)||!(u.forward<-.4)||u.t<tile.a||u.t>tile.b+1)continue;
    for(let j=i-1;j>=0&&u.t-log[j].t<=3.2;j--){
      const x=log[j];
      if(x.obj!==u.obj)continue;
      if(x.kind==='O')break;
      if(x.kind==='U'&&x.dir!==u.dir&&u.t-x.t>=.6){
        pairs.push({obj:u.obj,from:x.t,to:u.t});break;
      }
    }
  }
  return pairs;
}
function windowInfo(rows,tokens,label){
  const {a,b}=label;
  const inWindow=tokens.filter(x=>x.t>=a&&x.t<=b);
  const groups=movements(inWindow);
  const inside=rows.filter(r=>r[0]>=a&&r[0]<=b);
  const valid=inside.length>1&&inside[0][0]-a<.035&&b-inside.at(-1)[0]<.035&&
    inside.every((r,i)=>r[13]&&!r[14]&&(!i||r[0]-inside[i-1][0]<=.035))&&groups.every(g=>g.block===groups[0].block);
  const cuts=valid?boundaries(inside,groups):[];
  // Require a real rotation on either side, at least 160 ms of context,
  // and a trough with both an absolute and a relative speed drop.
  const strong=g=>g.some(m=>m.parts.some(x=>Math.abs(x.angle)>=100));
  const cut=cuts.filter(c=>c.time-a>=.16&&b-c.time>=.16&&c.speed<=145&&c.ratio<=.32&&
    strong(groups.slice(0,c.k))&&strong(groups.slice(c.k)))
    .sort((x,y)=>x.ratio-y.ratio||x.speed-y.speed)[0]||null;
  return {a,b,valid,groups,cut,contacts:inside.filter(r=>r[12]).length,
    clipped:inWindow.some(x=>x.a<a-.05||x.b>b+.05)};
}
// Compare ordered movements. Suppress rotation handedness for roll and yaw, retain pitch direction.
function signature(groups){
  return groups.map(g=>{
    const v=[0,0,0,0];
    for(const x of g.parts){
      const axis=x.axis==='R'?0:x.axis==='Y'?1:x.dir>0?2:3;
      v[axis]=Math.min(2,Math.abs(x.angle)/180);
    }
    return v;
  });
}
function distance(left,right){
  if(!left.length||!right.length)return Infinity;
  let prev=Array.from({length:right.length+1},(_,i)=>i);
  for(let i=0;i<left.length;i++){
    const row=[i+1];
    for(let j=0;j<right.length;j++){
      const cost=Math.hypot(...left[i].map((v,k)=>v-right[j][k]));
      row.push(Math.min(prev[j+1]+1,row[j]+1,prev[j]+cost));
    }
    prev=row;
  }
  return prev.at(-1)/Math.max(left.length,right.length);
}
function vote(groups,bank,target){
  const query=signature(groups),best=new Map();
  for(const ex of bank){
    if(ex.group!=='development'||ex.pilot===target.pilot||ex.trace===target.trace)continue;
    const d=distance(query,ex.sig);
    if(d>.38)continue;
    const old=best.get(ex.pilot);
    if(!old||d<old.d)best.set(ex.pilot,{name:ex.name,d});
    else if(d===old.d&&old.name!==ex.name)old.name=null;
  }
  const ranked=[...best.values()].sort((x,y)=>x.d-y.d);
  if(ranked.length<2||!ranked[0].name||ranked[0].name!==ranked[1].name)return null;
  if(ranked.some(x=>x.d===ranked[1].d&&x.name!==ranked[0].name))return null;
  return ranked[0].name;
}
function compose(w,bank){
  if(!w.cut)return [];
  return [w.groups.slice(0,w.cut.k),w.groups.slice(w.cut.k)].map(g=>vote(g,bank,w));
}
async function analyse(audit,root,visit){
  if(audit.format!=='opw-recognition/1'||!audit.fingerprint)throw Error('Expected recognition audit');
  const model=D.configure();
  for(const [file,digest] of Object.entries(model))if(audit.model[file]!==digest)throw Error('Model mismatch: '+file);
  const bank=[],singles=[],tiles=[];
  let flights=0,segments=0;
  for(const r of audit.runs.filter(x=>x.source==='community')){
    const packed=readTrace(root,audit,r),rows=await FL.unpack(packed),tokens=segment(rows);
    flights++;segments+=tokens.length;
    const meta={pilot:r.pilot,trace:D.hash(packed.data),group:r.group};
    const local=[];
    const positives=r.results.filter(l=>l.kind==='want');
    for(const l of positives){
      if(l.crashed||l.b-l.a>6||l.b<=l.a||r.tiles.some(t=>t.a<l.b&&t.b>l.a)||
          positives.some(t=>t!==l&&t.a<l.b&&t.b>l.a))continue;
      const w={...meta,...windowInfo(rows,tokens,l),name:l.name};
      singles.push(w);
      if(visit&&w.valid)local.push(w);
      if(w.valid&&w.groups.length&&r.pilot&&r.group==='development')
        bank.push({...meta,name:l.name,sig:signature(w.groups)});
    }
    if(!r.tiles.length&&!local.length)continue;
    const files=r.sources.map(i=>audit.manifest[i]).map(m=>{
      const p=path.resolve(root,m.path);
      if(m.source!==0||!p.startsWith(path.resolve(root)+path.sep)||D.digest(p)!==m.sha256)throw Error('Wrong evidence');
      return p;
    });
    const f=(await E.load(files,{noCap:true})).runs.find(x=>'flight-'+D.hash(String(x.id)).slice(0,20)===r.key);
    if(!f)throw Error('Cannot establish original world');
    for(const w of local)visit(w,rows,geometry(rows,f.world,r.tilt,w));
    for(const t of r.sequences){
      const cross=geometry(rows,f.world,r.tilt,t),w=windowInfo(rows,tokens,t);
      const timed=r.raw.some(x=>x.order&&x.timed&&x.a===t.a&&x.b===t.b);
      const rates=rows.filter(x=>x[0]>=t.a-.5&&x[0]<=t.b+.5).map(x=>[round(x[0]-t.a),...x.slice(8,11)]);
      tiles.push({...meta,...w,episode:r.key,map:r.map,tilt:r.tilt,timed,rates,cross,returns:returns(cross,t),
        expected:t.names,observed:t.observed,baseline:t.kind==='same'});
      if(visit&&w.valid)visit(tiles.at(-1),rows,cross);
    }
  }
  for(const w of [...singles,...tiles]) w.proposed=compose(w,bank);
  function stats(list){
    const valid=list.filter(w=>w.valid);
    return {total:list.length,valid:valid.length,cut:valid.filter(w=>w.cut).length,
      clipped:list.filter(w=>w.clipped).length,complete:valid.filter(w=>w.proposed.filter(Boolean).length===2).length};
  }
  for(const w of tiles){
    w.support=w.expected.map(name=>new Set(bank.filter(ex=>ex.pilot!==w.pilot&&ex.trace!==w.trace&&ex.name===name).map(x=>x.pilot)).size);
    w.exact=JSON.stringify(w.proposed)===JSON.stringify(w.expected);
  }
  const controls=singles.filter(s=>s.b-s.a>=.4&&s.b-s.a<=5.1);
  const groups={};
  for(const g of ['development','validation','test'])groups[g]={
    tiles:stats(tiles.filter(w=>w.group===g)),controls:stats(controls.filter(w=>w.group===g))};
  return {format:'opw-segments/1',fingerprint:audit.fingerprint,flights,segments,templates:bank.length,
    pilots:new Set(tiles.map(w=>w.pilot)).size,timed:tiles.filter(w=>w.timed).length,
    baseline:tiles.filter(w=>w.baseline).length,exact:tiles.filter(w=>w.exact).length,
    supported:tiles.filter(w=>w.support.every(n=>n>=2)).length,combos:stats(tiles),controls:stats(controls),groups,
    tiles:tiles.map(({pilot,trace,...w})=>w)};
}
Object.assign(module.exports,{returns,windowInfo,signature,distance,vote,compose,analyse});
if(require.main===module){
  const [input,root,out]=process.argv.slice(2);
  if(!out)throw Error('Usage: node tools/recognition/segments.js AUDIT DATA NEW.json');
  analyse(JSON.parse(fs.readFileSync(input)),root).then(result=>{
    fs.writeFileSync(out,JSON.stringify(result),{flag:'wx',mode:0o600});
    const {tiles,...summary}=result;console.log(JSON.stringify(summary));
  }).catch(e=>{console.error(e);process.exitCode=1});
}
