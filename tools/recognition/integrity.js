'use strict';
// Phase 5B.1 — inspect the same files and IDs the recognition audit consumes.
// Diagnostic only. No inferred links, corrections or new training labels.
const fs = require('node:fs');
const path = require('node:path');
const D = require('./dataset');
const FL = require('../../src/flightlog');

function payloads(file) {
  const raw = JSON.parse(fs.readFileSync(file, 'utf8'), globalThis.Sim.canonReviver);
  return raw?.format === 'pro-whooper-telemetry-bundle/1'
    ? (Array.isArray(raw.items) ? raw.items.map(x=>x?.payload).filter(Boolean) : []) : [raw];
}
const decided = l => !!l && !l.undone && ['yes','no'].includes(l.verdict) && Number.isFinite(l.t);
const bump = (counts,k) => { counts[k] = (counts[k] || 0) + 1; };

async function inspect(data) {
  const {flights,reviews,manifest} = data;
  const counts = { files:manifest.length, invalidJSON:data.issues.filter(x=>x.reason==='invalid JSON').length,
    traces:flights.size, reviewed:reviews.size, primary:0, boardOnly:0, missing:0,
    containers:0, submissions:0, decisions:0, openOrInvalid:0, backwards:0, missingDecisions:0,
    duplicateTraceIds:0, damaged:0, outside:0, outsideTolerance:0, noDecision:0,
    missingReplicas:0, missingReplicaDecisions:0, missingAllEndsBefore20:0,
    uniqueAlternateWindow:0, ambiguousWindow:0, noAlternateWindow:0, missingWithPieces:0, traceWithoutReview:0, pieceParents:0, mode3d:0, zeroTilt:0, missingTilt:0, duplicateSubmissions:0 };
  const gaps = [], pieces = new Map(), origins = {}, reasons = {};
  for (const id of flights.keys()) {
    if (!reviews.has(id)) counts.traceWithoutReview++;
    if (typeof id==='string' && /\.p\d+$/.test(id)) {
      const parent=id.replace(/\.p\d+$/,'');
      if (!pieces.has(parent)) pieces.set(parent,[]);
      pieces.get(parent).push(...flights.get(id));
    }
  }
  counts.pieceParents = pieces.size;
  for (const m of manifest) if (m.format==='pro-whooper-telemetry-bundle/1') counts.containers++;
  for (const [id, reviewsForId] of reviews) {
    counts.submissions += reviewsForId.length;
    const bodies=reviewsForId.map(x=>D.hash(JSON.stringify(x.labels)));
    counts.duplicateSubmissions+=bodies.length-new Set(bodies).size;
    const labels=reviewsForId.flatMap(x=>x.labels);
    const rows=labels.filter(decided);
    counts.decisions += rows.length;
    counts.openOrInvalid += labels.length-rows.length;
    counts.backwards += rows.filter(x=>Number.isFinite(x.repStart) && x.repStart>x.t).length;
    if (!rows.length) counts.noDecision++;
    for (const l of rows) bump(origins, l.reviewer?'reviewer':l.via==='review-added'?'added':l.via==='flag-missed'?'flagged':l.via==='review'?'review':'other');
    const refs=flights.get(id);
    function flag(reason,n) {
      bump(reasons,reason);
      gaps.push({key:'flight-'+D.hash(String(id)).slice(0,20),reason,rows:n,
        references:reviewsForId.map(x=>x.index)});
    }
    if (!refs) {
      counts.missing++;
      const replicas=rows.filter(l=>l.via==='quick-replica');
      counts.missingReplicaDecisions+=replicas.length;
      if (rows.length && replicas.length===rows.length) counts.missingReplicas++;
      counts.missingDecisions+=rows.length;
      if (pieces.has(id)) counts.missingWithPieces++;
      if (rows.length && rows.every(x=>x.t>=0 && x.t<20)) counts.missingAllEndsBefore20++;
      flag('unpaired',rows.length);
      continue;
    }
    const ref=refs.find(x=>!x.priority) || refs[0];
    if (ref.priority) counts.boardOnly++; else counts.primary++;
    if (refs.length>1) counts.duplicateTraceIds++;
    const item=payloads(ref.file).find(p=>p?.trace && (ref.priority
      ? p.format==='pro-whooper-score/1' && p.flight===id
      : p.format==='pro-whooper-flight/1' && p.id===id));
    if (globalThis.Sim.flight3d(item)) counts.mode3d++;
    if (item?.camTilt===0) counts.zeroTilt++;
    if (!Number.isFinite(item?.camTilt)) counts.missingTilt++;
    let trace;
    try {
      trace=await FL.unpack(item.trace);
      if (trace.length<100 || trace.some((r,i)=>!Number.isFinite(r[0]) || (i && r[0]<trace[i-1][0])) ||
          trace.at(-1)[0]-trace[0][0]>14400) throw Error('time');
    } catch {
      counts.damaged++;
      flag('unusable primary trace',rows.length);
      continue;
    }
    const start=trace[0][0], end=trace.at(-1)[0];
    const outside=pad=>rows.filter(l=>Math.min(l.repStart??l.t,l.t)<start-pad ||
      Math.max(l.repStart??l.t,l.t)>end+pad).length;
    counts.outside+=outside(0);
    const dropped=outside(5);
    counts.outsideTolerance+=dropped;
    if (dropped) {
      flag('outside replay by over 5s',dropped);
      // Time overlap alone never repairs a label. Flag candidates for manual verification.
      const intervals=[];
      for (const other of [...refs.filter(x=>x!==ref),...(pieces.get(id)||[])]) {
        const candidate=payloads(other.file).find(p=>p?.trace &&
          (p.flight===id || p.id===id || p.summary?.piece?.of===id));
        if (!candidate) continue;
        try {
          const a=await FL.unpack(candidate.trace);
          intervals.push([a[0][0],a.at(-1)[0]]);
        } catch { /* no usable alternate */ }
      }
      for (const l of rows) {
        const a=Math.min(l.repStart??l.t,l.t), b=Math.max(l.repStart??l.t,l.t);
        if (a>=start-5 && b<=end+5) continue;
        const n=intervals.filter(([lo,hi])=>a>=lo && b<=hi).length;
        counts[n===1?'uniqueAlternateWindow':n?'ambiguousWindow':'noAlternateWindow']++;
      }
    }
  }
  return {counts,origins,reasons,gaps};
}
if (require.main===module) {
  if (!process.argv[2]) throw Error('Pass the same input directories as recognition:audit');
  inspect(D.index(process.argv.slice(2).map(p=>path.resolve(p)))).then(r=>console.log(JSON.stringify(r,null,2)));
}
module.exports={inspect,decided};
