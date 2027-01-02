// Shared by the local hub, recorder and offline comparison. Round identity is the
// UTC start, never the playlist index (sets repeat, contributions do not).
var labRotations = (() => {
  const span=48*3600000, anchor=Date.UTC(2027,0,1), goal=5;
  const tasks = [
    {key:'whip', line:'Sweep', name:'Whiplash', site:'Footbridge', id:5601, start:[16,3], cue:'Sweep past the near post. Turn to keep it in view as you fly backwards.', path:'M10 88 Q88 73 61 35 Q47 16 15 20'},
    {key:'dance', line:'Link', name:'Pole Dance', site:'Park lamp', id:3100, start:[18,-9], cue:'Link two Whiplashes around the same lamp. Swing back in for the second pass.', path:'M10 84 Q90 71 61 35 Q45 14 15 20 Q75 10 77 41 Q82 77 17 78'},
    {key:'switch', line:'Reverse', name:'Trippy Switch', site:'Park lamp', id:3100, image:'dance', start:[18,-9], cue:'Aim halfway up the lamp. Fly an inverted lap, then reverse direction with the pole still in view.', path:'M17 49 A34 31 0 1 0 85 49 A34 31 0 1 0 17 49 A34 31 0 1 1 85 49 A34 31 0 1 1 17 49'},
    {key:'cradle', line:'Swing back', name:'Cradle', site:'Footbridge', id:5601, image:'whip', start:[16,3], cue:'Fly past the post. Pitch back to keep it in sight, then swing backwards past it and clear the bridge.', path:'M34 91 Q18 8 41 12 Q74 15 68 88'},
    {key:'orbit', line:'Circle', name:'Orbits', site:'Park lamp', id:3100, image:'dance', start:[18,-9], cue:'Pass the lamp and yaw to face it. Hold it in view for a full upright lap.', path:'M10 88 Q52 78 72 69 A31 31 0 1 0 30 25 A31 31 0 1 0 72 69'},
    {key:'spin', line:'Inverted lap', name:'Trippy Spin', site:'Clappy Spinner', id:1000, image:'switch', start:[5,-11,0.63], cue:'Pitch back into a Cradle. Keep the centre pole at the top of your view for a full inverted lap.', path:'M17 49 A34 31 0 1 0 85 49 A34 31 0 1 0 17 49'}
  ];
  const sets=[['whip','dance','switch'],['cradle','orbit','spin']];
  function at(time){
    const i=Math.floor((time-anchor)/span),start=anchor+i*span;
    return {start,end:start+span,keys:sets[(i%sets.length+sets.length)%sets.length]};
  }
  function valid(m,keys){
    const r=m.rotation;
    if(!r||!Number.isSafeInteger(r.start)||typeof r.practice!=='boolean')return false;
    const set=at(r.start);
    return set.start===r.start && (keys||set.keys).includes(m.task) && typeof m.runId==='string' && m.runId.length>0 &&
      Number.isSafeInteger(m.segment) && m.segment>=0 && Number.isFinite(m.at);
  }
  // Repeated taps stay individually reviewable. Group only rapid repeats from
  // one flight segment. No award, grade or pilot review is required.
  const gapMs=1500;
  function distinct(entries){
    const runs=new Map();
    for(const m of entries){
      if(!m.rotation || m.rotation.practice || !m.final || !m.run)continue;
      const key=m.run+'/'+m.segment+'/'+m.task;
      if(!runs.has(key))runs.set(key,[]);
      runs.get(key).push(m);
    }
    const accepted=[];
    for(const group of runs.values()){
      let last=-Infinity;
      for(const m of group.sort((a,b)=>a.at-b.at)){
        const ms=Math.round(m.at*1000);
        if(ms-last>=gapMs){accepted.push(m);last=ms}
      }
    }
    return accepted;
  }
  // Lab credit reflects effort. Review changes, including discard, never
  // revoke it. Only the crew's usable clip pool follows discard/restore.
  function credit(entries){return distinct(entries).length}
  function tally(entries,start,keys=at(start).keys){
    const counts=Object.fromEntries(keys.map(k=>[k,0]));
    const pool=Array.from(entries).filter(m=>m.rotation?.start===start&&!m.discarded&&Object.hasOwn(counts,m.task));
    for(const m of distinct(pool))counts[m.task]++;
    const total=Object.values(counts).reduce((s,n)=>s+Math.min(n,goal),0);
    return {counts,total,target:goal*Object.keys(counts).length};
  }
  return {tasks,goal,span,at,valid,tally,credit,distinct,gapMs};
})();
if(typeof module!=='undefined' && module.exports)module.exports=labRotations;
