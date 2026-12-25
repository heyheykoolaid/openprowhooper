'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const D=require('../tools/recognition/dataset');
const {inspect}=require('../tools/recognition/integrity');
const {sections}=require('../tools/recognition/phase5');
const {evaluate,format}=require('../tools/recognition/audit');
const FL=require('../src/flightlog');
async function test(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'opw-5b-'));
  try {
    const trace=await FL.pack(Array.from({length:201},(_,i)=>[i/100]),['t'],100);
    const label=(flight,labels)=>({format:'pro-whooper-flight-labels/1',flight,labels});
    const yes={verdict:'yes',actual:'Roll',repStart:0,t:1,via:'review'};
    const board={format:'pro-whooper-score/1',map:'moose',flight:'a',trace};
    const primary={format:'pro-whooper-flight/1',map:'moose',id:'b',trace};
    const items=[board,primary,{...board,flight:'b'}, label('a',[yes,{...yes,undone:true}]),
      label('b',[{...yes,t:9}]),label('c',[{...yes,via:'quick-replica'}])];
    fs.writeFileSync(path.join(dir,'test.json'),JSON.stringify({format:'pro-whooper-telemetry-bundle/1',
      items:items.map(payload=>({payload}))}));
    const {counts:c}=await inspect(D.index([dir]));
    assert.equal(c.reviewed,3);
    assert.equal(c.missingReplicas,1);
    assert.equal(c.boardOnly,1);
    assert.equal(c.duplicateTraceIds,1);
    assert.equal(c.outsideTolerance,1);
    assert.equal(c.openOrInvalid,1);
    assert.equal(c.noAlternateWindow,1);
  } finally { fs.unlinkSync(path.join(dir,'test.json')); fs.rmdirSync(dir); }
  const a={name:'Roll',a:1,b:2,kind:'want',w:1,people:1};
  const run=evaluate({source:'community',pilot:'a',map:'moose',tilt:25,
    raw:[{timed:true,actual:'Roll',a:1,b:2}],ev:[a,{...a,w:0.5,a:5,b:6},{...a,name:'Flip',kind:'not'}],
    calls:[{name:'Roll',t:2.25},{name:'Flip',t:2}],tiles:[{names:['Roll','Flip'],a:1,b:2}]});
  const s=sections({format,fingerprint:'fixture',issues:[],runs:[run,{...run,source:'bot review'}]});
  assert.equal(s.community.recall,0.5);
  assert.equal(s.community.weightedRecall,2/3);
  assert.equal(s.community.rejected,1);
  assert.equal(s.community.medianTimedAbsEndSeconds,0.25);
  assert.equal(s.combos.exact,1);
  assert.equal(s.byTilt['20-29'].miss,1);
  assert.equal(s.tricks.find(x=>x.name==='Flip').recall,null);
  console.log('Phase 5B counts, eligibility and matching passed');
}
test().catch(e=>{console.error(e);process.exitCode=1});
