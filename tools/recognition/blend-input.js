'use strict';
const fs=require('node:fs'),{analyse}=require('./segments');
const [input,root,out]=process.argv.slice(2);
if(!out)throw Error('Expected AUDIT ROOT NEW_PRIVATE_CACHE');
const windows=[];
analyse(JSON.parse(fs.readFileSync(input)),root,(w,rows,cross)=>{
  const {a,b,pilot,trace,group,name,expected,observed,episode}=w;
  const samples=rows.filter(x=>x[0]>=a&&x[0]<=b).map(x=>[x[0],...x.slice(8,11),x[12]]);
  windows.push({a,b,pilot,trace,group,name,expected,observed,episode,samples,cross});
}).then(({fingerprint,combos,controls})=>{
  fs.writeFileSync(out,JSON.stringify({format:'opw-blend-input/1',fingerprint,windows}),{flag:'wx',mode:0o600});
  console.log({combos,controls,windows:windows.length});
}).catch(e=>{console.error(e);process.exitCode=1});