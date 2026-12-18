// Offline tests. The synthetic review is written only under a fresh OS temp directory.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const D = require('../tools/recognition/dataset');
const { match, summarize } = require('../tools/recognition/matching');
const { baseline, evaluate } = require('../tools/recognition/audit');
const compare = require('../tools/recognition/compare');
const report = require('../tools/recognition/report');
const FL = require('../src/flightlog');
const want = (a,b,name='Roll') => ({ kind: 'want', name, a,b, w: 0.5 });
const no = { ...want(1,2,'Flip'), kind: 'not' };
const call = (t,name='Roll') => ({ t,name });

function testTimingStudy() {
  const cube = "Rubik's Cube", split = 'Split S';
  const ev = [want(1,2,cube),want(1,2,split),{ ...no,name:cube,a:1,b:2 }];
  const calls = [{ ...call(3.4,cube),latency:1.5,route:'pool' },
    { ...call(2.1,split),route:'camera',cameraWait:1.2 }];
  const signals = [{kind:'wait',name:cube,reason:'awaitingSegment',t:2},
    {kind:'viewReady',name:cube,t:2}];
  const r = evaluate({ ev,calls,signals,candidateAudit:true,
    tiles:[{a:1,b:2,names:[cube,split]}], cubeTrial:[call(1.9,cube),call(2.1,split),call(2,cube)] });
  const saved = JSON.stringify(r);
  const study = report.timingStudy([r]);
  const [s,c] = study.targets;
  assert.equal(c.gainedPool,1);
  assert.equal(c.unseenWithView,1);
  assert.equal(c.waitChecks.awaitingSegment,1);
  assert.equal(s.cameraWaitMs.median,1200);
  const trial = report.cubeComparison([r]);
  assert.equal(trial.gained,1);
  assert.equal(trial.addedRejections,1);
  assert.equal(trial.sequencesGained,0);
  assert.equal(report.cubeComparison([{ ...r,cubeTrial:[call(2,cube)] }]).lost,1);
  assert.equal(JSON.stringify(r),saved);
  assert.equal(report.cubeComparison([{ ...r,cubeTrial:undefined }]).flights,0);
  assert.equal(report.timingStudy([evaluate({ev:[want(1,2,split)],calls:[
    { ...call(1,split),route:'camera',cameraWait:1.2 }] })]).targets[0].lost,1);
}

function testCubeReplay() {
  const S = globalThis.Sim, rows = [];
  // Pitch, roll, pitch in open air, then hold still for the extension timer.
  for (let i=0;i<=400;i++) {
    const t = i/100;
    let q = {w:1,x:0,y:0,z:0}, pitch = 0, roll = 0;
    for (const [start,duration,degrees,isRoll] of [[0.5,0.3,180,false],[0.8,0.53,360,true],[1.33,0.4,180,false]]) {
      const fraction = Math.min(1,Math.max(0,(t-start)/duration));
      const axis = isRoll ? S.v3(0,0,-1) : S.v3(1,0,0);
      q = S.qmul(q,S.qaxis(axis,degrees*S.D2R*fraction));
      if (t>=start && t<start+duration) {
        if (isRoll) roll=degrees/duration;
        else pitch=degrees/duration;
      }
    }
    rows.push([t,0,4,8,q.w,q.x,q.y,q.z,roll,pitch,0,0,0,1,0]);
  }
  const signals = [], opts = { world:S.buildPlayground(),tail:0 };
  const pair = D.pairedWindow(rows,opts,signals);
  // The former experimental behavior is now native to this branch.
  assert.equal(pair.changed,false);
  const control = S.replayTrace(rows,{ ...opts, hook(det) {
    det.awaitingSegment = det.segmentMayFollow;
  } }).events;
  const names = calls => calls.map(c=>c.name);
  assert.deepEqual(names(pair.calls),["Rubik's Cube"]);
  assert.deepEqual(names(pair.calls),names(pair.trial));
  assert.deepEqual(names(control),names(pair.calls));
  assert(pair.calls[0].t < control[0].t);
  const det = new S.TrickDetector(S.buildPlayground());
  det.segmentMayFollow = () => true;
  assert.equal(det.awaitingSegment({ name:"Rubik's Cube" }),false);
  assert.equal(det.awaitingSegment({ name:'Roll' }),true);
  assert.equal(pair.calls[0].t,S.replayTrace(rows,opts).events[0].t);
}

function testRecognitionDetails() {
  const row = (calls,signals=[],ev=[want(1,2)]) => evaluate({ calls,signals,ev,candidateAudit:true });
  const signal = kind => ({ kind,t:2,name:'Roll' });
  const examples = [
    row([call(2,'Flip'),call(2.1,'Flip')],[signal('candidate')]),
    row([call(2,'Flip'),call(2,'Yaw Spin')],[signal('pending')]),
    row([call(2,'Flip')],[signal('pending'),signal('replaced')],[want(1,2),want(1,2,'Flip')]),
    row([call(3.25)],[signal('commit')]), row([],[signal('commit'),signal('veto')]),
    row([],[signal('reviewed')]), row([call(0.5)],[{ ...signal('pending'),t:3.01 }]),
    row([{...call(2.1),latency:0.2}]), row([{...call(2.3),latency:0.4}]),
    evaluate({ ev:[], calls:[], tiles:[{a:1,b:2,names:['Roll']}] })
  ];
  const d = report.recognitionDetails(examples).find(x => x.name === 'Roll');
  assert.deepEqual(d.alternatives,{ Flip:1 });
  assert.deepEqual([d.misses,d.multiple,d.assignedOnly,d.noAlternative],[7,1,1,4]);
  assert.deepEqual(d.labels,{ unavailable:0, unseen:1, candidate:1, pending:1,
    replaced:1, commit:1, veto:1, reviewed:1 });
  assert.equal(d.gaps.unavailable,1);
  assert.deepEqual(d.confirmation,{ n:2, median:300, p90:400 });
  assert.deepEqual(d.offset,{ n:2, median:200, p90:300 });
  assert.equal(d.lateBy.median,250);
  assert.equal(d.earlyBy.median,200);
}

function testMissDiagnostics() {
  const x = want(2,3);
  const row = (calls, signals=[], ev=[x]) => evaluate({ calls, signals, ev });
  const veto = { kind:'veto', t:3, name:'Roll', reason:'<unsafe>' };
  const rows = [row([call(3)],[],[x,{...x}]), row([call(3,'Flip')],[veto]),
    row([],[{ ...veto,kind:'maybe' }]), row([call(1.69)]), row([call(4.01)]),
    row([call(2,'Flip')]), row([call(5.01)],[{ ...veto,t:4.01 }])];
  const { labels } = report.missDiagnostics(rows);
  assert.deepEqual(labels.counts, { shared:1, veto:1, maybe:1, early:1, late:1, other:1, quiet:1 });
  assert.deepEqual(labels.tricks.Roll,labels.counts);
  assert.equal(labels.vetoes['<unsafe>'],1);
  assert.equal(report.missDiagnostics([row([call(4.1)],[],[x,want(4,5)])]).labels.counts.quiet,1);
  const seq = evaluate({ ev:[], calls:[call(3,'Flip')], signals:[veto],
    tiles:[{ a:2,b:3,names:['Roll','Flip'] }] });
  assert.equal(report.missDiagnostics([seq]).gaps.counts.veto,1);
  assert.equal(report.missDiagnostics([{ ...seq,signals:[] }]).gaps.counts.quiet,1);
  assert.equal(report.missDiagnostics([seq]).labels.counts.veto,0);
  const run = { key:'test',source:'community',warnings:[],ev:[x],calls:[] };
  const plain = baseline([],{},[run],[]);
  const traced = baseline([],{},[{ ...run,signals:[veto] }],[]);
  assert.equal(plain.fingerprint,traced.fingerprint);
  assert.deepEqual(plain.summary,traced.summary);
  assert(!report(traced).includes('<unsafe>'));
  assert(report(traced).includes('&lt;unsafe&gt;'));
}

function testCrossings() {
  const S = globalThis.Sim, v = S.v3;
  const bar = id => ({ id, name:'bar', obstacle:{ a:v(-1,0,0), b:v(1,0,0), under:2, over:3 } });
  const drone = { pos:v(0,1,-0.001), vel:v(0,0,-2), up:()=>v(0,1,0), fwd:()=>v(0,0,1), right:()=>v(1,0,0) };
  const under = (obj,t) => ({ obj,t,kind:'U',dir:1,upY:1,fwdDot:1 });
  const setup = (log, ids) => {
    const d = new S.TrickDetector(S.buildPlayground());
    d.nearObjs = () => ids.map(bar);
    for (const id of ids) d.prevSide[id] = 1;
    d.crossLog = log;
    return d;
  };
  for (const expired of [[], [under(8,2)], [under(7,1),under(8,2)]]) {
    const d = setup([...expired,under(1,20)], [1]);
    d.attLog = [[19.7,1,0,0,0],[20.1,-1,0,5,150],[20.3,-1,0,15,180],[21,1,0,185,180]];
    const first = d.trackCrossings(drone,22);
    assert.deepEqual(d.crossLog.map(c=>c.t), [20,22]);
    assert.equal(first,1);
    d.rollbackTick(drone,22,first);
    assert.deepEqual(d.drain().map(e=>e.name), ['Rollback']);
    assert.equal(d.trackCrossings(drone,22.001),2);
  }
  const expiry = setup([under(1,2),under(2,20)], []);
  assert.equal(expiry.trackCrossings(drone,22),expiry.crossLog.length);
  // A quick recross cancels an old entry even if another bar was just added.
  const d = setup([under(2,21.9)], [1,2,3]);
  const start = d.trackCrossings(drone,22);
  assert.deepEqual(d.crossLog.slice(start).map(c=>c.obj),[1,3]);
}

function testSequences() {
  const row = (names, observed) => evaluate({
    ev:[], tiles:[{a:1,b:2,names}], calls:observed.map((name,i)=>call(1+i*0.4,name))
  });
  const pair = ['Roll','Flip'];
  const runs = [row(pair,pair), row(pair,['Flip','Roll']), row(pair,['Roll','Flip','Yaw Spin']),
    row(pair,['Roll']), row(pair,['Roll','Yaw Spin']), row(pair,['Yaw Spin']),
    row(pair,['A','B','C']), row(pair,['A','Roll'])];
  assert.deepEqual(report.sequenceCounts(runs), {
    same:1, order:1, extra:1, missed:1, name:1, merge:1, split:1, mixed:1
  });
  const extra = evaluate({ev:[want(1,2),want(1,2,'Flip')], tiles:[{a:1,b:2,names:pair}],
    calls:[call(1.2),call(1.8,'Flip'),call(2.85,'Yaw Spin'),call(3.01)]});
  assert.equal(report.sequenceCounts([extra]).extra,1);
  assert.deepEqual(extra.results.map(x=>x.status),['hit','hit']);
  assert.equal(extra.sequences[0].kind,'differs');
}

async function test() {
  testCrossings();
  testMissDiagnostics();
  testRecognitionDetails();
  testTimingStudy();
  testCubeReplay();
  testSequences();
  const knife = match([want(1,1.3,'Knife Edge')], [call(1.282,'Knife Edge'),call(1.531,'Knife Edge')]);
  assert.deepEqual(knife.events.map(e => e.review), ['matched','possible repeat']);
  const wide = match([want(0.2,4.128)], [call(2.527),call(4.828)]);
  assert.equal(wide.results[0].call, 0);
  assert.equal(wide.events[1].review, 'unreviewed');
  const one = match([want(1,2),want(1.9,2.3)], [call(2)]);
  assert.equal(one.results.filter(x => x.status === 'hit').length, 1);
  const two = match([want(0,2),want(1.9,2.3)], [call(1),call(2)]);
  assert.equal(two.results.filter(x => x.status === 'hit').length, 2);
  assert.equal(two.results[0].call, 0);
  const r = match([no], [call(1.5),call(1.6,'Flip'),call(8,'Flip')]);
  assert.deepEqual(r.events.map(e => e.review), ['unreviewed','rejected','unreviewed']);
  assert.equal(summarize([r]).find(x=>x.name==='Flip').recall, null);
  assert.equal(match([no],[]).results[0].status, 'avoided');
  assert.equal(match([want(1,2)], [call(3.01)]).results[0].status, 'miss');
  const base = { key:'x', source:'test', ev:[want(1,2),no], warnings:[], sources:[0],
    tiles:[{a:1,b:2,names:['Roll','Flip']}] };
  const evaluated = evaluate({ ...base, calls:[call(1,'near'),call(1.1,'Flip'),call(2)] });
  assert.equal(evaluated.sequences[0].kind, 'order');
  assert.equal(evaluated.calls.length, 3);
  assert.equal(evaluated.events.length, 2);
  const before = baseline([], {}, [{ ...base, calls:[call(2,'Flip')] }], []);
  const after = baseline([], {}, [{ ...base, calls:[call(2)] }], []);
  const change = compare(before, after);
  assert.equal(change.totals.gained, 1);
  assert.equal(change.totals.fixed, 1);
  assert.equal(compare(after,before).totals.lost, 1);
  assert.equal(compare(before,before).changes.length, 0);
  assert.throws(() => compare(before, { ...after, fingerprint: 'different' }));
  const unsafe = '<img src=x onerror=alert(1)>';
  assert(!report({ ...before, catalog:[unsafe] }).includes(unsafe));
  const unsafePair = baseline([],{},[{ ...base, calls:[call(2,unsafe)] }],[]);
  assert(!report(unsafePair).includes(unsafe));
  const html = report(before);
  assert(html.includes('Missing calls only'));
  const seq = { ...before.runs[0].sequences[0], observed:[unsafe] };
  assert(!report({ ...before, runs:[{ ...before.runs[0], sequences:[seq] }] }).includes(unsafe));
  const nodes = { source: { value: '0' }, query: { value: 'roll' }, filter: { value: 'reviewed' } };
  const rows = [{ dataset: { name: 'Roll', reviewed: '1', issues: '0' } },
    { dataset: { name: 'Flip', reviewed: '2', issues: '1' } }];
  const ctx = { document: { getElementById: id => nodes[id], querySelectorAll: q => q === 'tbody tr[data-name]' ? rows : [] } };
  require('node:vm').runInNewContext(html.split('<script>')[1].split('</script>')[0], ctx);
  assert.deepEqual(rows.map(r => r.hidden), [false,true]);
  nodes.query.value = '';
  nodes.filter.value = 'issues';
  ctx.update();
  assert.deepEqual(rows.map(r => r.hidden), [true,false]);
  assert.equal(D.decisionWarnings([{file:1,a:0,b:1,actual:'Roll'}, {file:1,a:1.1,b:2,actual:'Roll'}])[0].reason,
    'possible collapsed repeat');
  assert.deepEqual(D.identity('pilot'), D.identity('pilot'));
  const dir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'opw-audit-'));
  try {
    const { run } = require('./fixtures/session-flips-rolls.json');
    const trace = await FL.pack(run.trace,run.cols,100);
    const put = (file, obj) => fs.writeFileSync(path.join(dir,file), JSON.stringify(obj));
    put('flight.json', { format:'pro-whooper-flight/1', id:'abc', pilot:'pilot', map:'playground', trace });
    put('labels.json', { format:'pro-whooper-flight-labels/1', flight:'abc', pilot:'pilot', labels:[
      { verdict:'yes', actual:'Flip', target:'Flip', repStart:0.2, t:4.29 },
      { verdict:'yes', actual:'Roll', target:'Roll', repStart:1, t:3, undone:true }
    ] });
    put('orphan.json', { format:'pro-whooper-flight-labels/1', flight:'missing', labels:[] });
    const d = D.index([dir]);
    assert.equal(d.issues[0].reason, 'missing flight');
    const rows = await D.build(d, r => { assert.equal(r.rows.length, run.trace.length); return [call(4,'Flip')]; });
    const [observed] = await D.build(d);
    const [control] = await D.build(d, r => globalThis.Sim.replayTrace(r.rows, {
      world:r.world, camTilt:r.camTilt, pilot:r.own, tail:1.8, debug:false
    }).events);
    assert(observed.calls.length > 0);
    for (const kind of ['candidate','pending','commit','reviewed'])
      assert(observed.signals.some(s => s.kind === kind),kind);
    assert(observed.calls.some(c => Number.isFinite(c.latency)));
    const times = r => r.calls.map(c => [c.name,c.t]);
    assert.deepEqual(times(observed),times(control));
    assert.equal(rows.length,1);
    assert.equal(rows[0].raw.length,1);
    assert.equal(evaluate(rows[0]).results[0].status,'hit');
    assert.deepEqual(D.index([dir]).manifest, d.manifest);
  } finally { fs.rmSync(dir, {recursive:true,force:true}); }
  console.log('Recognition audit checks passed');
}
test().catch(e => { console.error(e); process.exitCode = 1; });
