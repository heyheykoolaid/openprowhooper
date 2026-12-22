'use strict';
const fs=require('node:fs');
const {returns}=require('./segments');
// Four time-normalized bins. Reflect roll and yaw together when comparing.
function describe(w,a,b){
  const v=new Float64Array(24),c=new Set();
  let total=0;
  for(let i=1;i<w.samples.length;i++){
    const p=w.samples[i-1],q=w.samples[i],l=Math.max(a,p[0]),r=Math.min(b,q[0]);
    if(l>=r)continue;
    if(q[4])c.add('contact');
    const k=Math.min(3,Math.floor(4*((l+r)/2-a)/(b-a)))*6;
    for(let j=0;j<3;j++){
      const d=(q[j+1]+p[j+1])*(r-l)/360;
      v[k+j]+=d;v[k+j+3]+=Math.abs(d);total+=Math.abs(d);
    }
  }
  for(const x of w.cross){
    if(x.t<a||x.t>b)continue;
    c.add(x.kind);
    if(x.kind==='G'&&x.flat&&x.square)c.add('flat-square');
    if(x.forward<-.4)c.add('backwards');
    if(x.up<0)c.add('inverted');
  }
  if(returns(w.cross,{a,b}).some(x=>x.to<=b))c.add('return');
  return {v,c,total};
}
function distances(x,y){
  let straight=0,mirror=0,norm=0;
  for(let i=0;i<x.v.length;i++){
    const a=x.v[i],b=y.v[i],d=(a-b)**2;
    straight+=d;mirror+=i%6===0||i%6===2?(a+b)**2:d;norm+=a*a+b*b;
  }
  const motion=Math.sqrt(Math.min(straight,mirror)/(norm||1));
  let common=0;
  for(const s of x.c)if(y.c.has(s))common++;
  const union=x.c.size+y.c.size-common;
  return [motion,motion+(union ? .2*(1-common/union):0)];
}
function votes(x,bank){
  const maps=[new Map(),new Map()];
  if(x.total<.4)return [null,null];
  for(const e of bank){
    const ds=distances(x,e.desc);
    for(let k=0;k<2;k++){
      const m=maps[k],old=m.get(e.pilot),d=ds[k];
      if(d>.65)continue;
      if(!old||old.d>d)m.set(e.pilot,{name:e.name,d});
      else if(old.d===d&&old.name!==e.name)old.name=null;
    }
  }
  return maps.map(m=>{
    const a=[...m.values()].sort((x,y)=>x.d-y.d);
    if(a.length<2||!a[0].name||a.some(x=>x.d<=a[1].d&&x.name!==a[0].name))return null;
    return {name:a[0].name,d:(a[0].d+a[1].d)/2};
  });
}
function predict(w,templates){
  const bank=templates.filter(e=>e.group==='development'&&e.pilot&&e.pilot!==w.pilot&&e.trace!==w.trace);
  const result={adjacent:null,overlap:null,spatial:null};
  const len=w.b-w.a;
  for(const overlap of [0,.2]){
    for(const f of [.3,.4,.5,.6,.7]){
      const end=w.a+(f+overlap/2)*len,start=w.a+(f-overlap/2)*len;
      if(start-w.a<.12||w.b-end<.12)continue;
      const left=votes(describe(w,w.a,end),bank),right=votes(describe(w,start,w.b),bank);
      for(const k of [0,1]){
        if(!left[k]||!right[k])continue;
        const d=(left[k].d+right[k].d)/2;
        for(const key of k?['spatial']:overlap?['overlap']:['adjacent','overlap']){
          if(!result[key]||d<result[key].d)
            result[key]={names:[left[k].name,right[k].name],d,f,overlap};
        }
      }
    }
  }
  // Extra conservative comparison: abstain if a full-window single gets consensus.
  result.guarded=result.spatial&&!votes(describe(w,w.a,w.b),bank)[1]?result.spatial:null;
  return result;
}
function evaluate(input){
  if(input.format!=='opw-blend-input/1'||!input.fingerprint)throw Error('Expected private 5E input');
  const singles=input.windows.filter(w=>w.name);
  const bank=singles.filter(w=>w.group==='development'&&w.pilot).map(w=>({...w,desc:describe(w,w.a,w.b)}));
  const checks=singles.filter(w=>w.b-w.a>=.4&&w.b-w.a<=5.1);
  const combos=input.windows.filter(w=>w.expected?.length===2);
  const run=w=>({group:w.group,expected:w.expected,...predict(w,bank)});
  const tiles=combos.map(run),controls=checks.map(run);
  function stats(list){
    const out={n:list.length};
    for(const key of ['adjacent','overlap','spatial','guarded']){
      const calls=list.filter(w=>w[key]);
      out[key]={calls:calls.length,shared:calls.filter(w=>w[key].overlap).length};
      if(list.some(w=>w.expected))out[key].exact=calls.filter(w=>w.expected.every((n,i)=>n===w[key].names[i])).length;
    }
    return out;
  }
  const summary={templates:bank.length,combos:stats(tiles),controls:stats(controls)};
  for(const g of ['development','validation','test'])summary[g]={
    combos:stats(tiles.filter(w=>w.group===g)),controls:stats(controls.filter(w=>w.group===g))};
  return {fingerprint:input.fingerprint,summary,tiles};
}
module.exports={describe,distances,votes,predict,evaluate};
if(require.main===module){
  const [input,out]=process.argv.slice(2);
  if(!out)throw Error('Expected PRIVATE_CACHE NEW_OUTPUT');
  const result=evaluate(JSON.parse(fs.readFileSync(input)));
  fs.writeFileSync(out,JSON.stringify(result),{flag:'wx',mode:0o600});
  console.log(JSON.stringify(result.summary));
}