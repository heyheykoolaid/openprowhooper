'use strict';
// Exercise the actual packer, queue payloads and drop-off validator without a network request.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const FlightLog = require('../src/flightlog');
const src = fs.readFileSync(__dirname + '/../src/recap.js','utf8');
const rows = Array.from({length:300}, (_,i)=>[i/100,0,0,0,1,0,0,0]);
async function capture(options={}) {
  const queued=[];
  const ctx = {
    recap:{ id:'origin', trace:rows, guest:options.guest, events:[{name:'Roll',t0:1,t:1.8,verdict:options.unsure?null:'yes'}] },
    S:{replicaFly:()=>({rows,drift:{ang:0,pos:options.drift||0},warm:0.9}), replayTrace:()=>({events:[]})},
    tel:{on:!options.off}, noKeepRun:()=>options.private, telPilot:()=>'pilot1', pilotName:()=>'Fixture',
    FlightLog, TRACE_COLS:['t','x','y','z','qw','qx','qy','qz'], MAP_ID:'moose',
    params:{}, activeWorld:{}, spec:{}, tune:{camTilt:20}, store:{get:()=>null},
    telQueue:async(kind,key,payload)=>queued.push([kind,JSON.parse(JSON.stringify(payload))])
  };
  const pending=vm.runInNewContext(src.slice(src.indexOf('const REPLICA_OK'),src.indexOf('function quickReplicaLine'))+'\nquickReplica(0)',ctx);
  ctx.recap.id='another';
  if (options.withdraw) ctx.tel.on=false;
  await pending;
  return queued;
}
(async()=>{
  const { clean }=await import('../tools/dropoff-worker.mjs');
  const uploads=await capture();
  assert.deepEqual(uploads.map(x=>x[0]),['flight','labels']);
  const f=clean(...uploads[0]), l=clean(...uploads[1]);
  assert.ok(f && l,'Both halves must pass the receiver');
  assert.equal(clean('flight',{...f,trace:undefined}),null);
  assert.equal(f.id,l.flight);
  assert.equal(f.summary.replica.of,'origin');
  assert.deepEqual(await FlightLog.unpack(f.trace), rows);
  for (const opt of [{off:true},{withdraw:true},{guest:true},{private:true},{drift:1},{unsure:true}])
    assert.deepEqual(await capture(opt),[]);
  console.log('Replica capture checks passed');
})().catch(e=>{console.error(e);process.exitCode=1});
