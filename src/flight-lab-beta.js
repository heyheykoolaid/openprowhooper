// Apply on both sides of the private beta boundary. No account, callsign,
// custom layout, setup name, free text, invite or reward entitlement in a clip.
function betaClip(m){
  function take(src,keys){
    const out={};
    for(const k of keys.split(' ')){
      const v=src?.[k];
      if(typeof v==='boolean'||Number.isFinite(v)||(typeof v==='string'&&v.length<=120))out[k]=v;
    }
    return out;
  }
  const rows=(src,keys)=>Array.isArray(src)?src.map(r=>take(r,keys)):[];
  const rates={};
  for(const axis of ['pitch','roll','yaw'])rates[axis]=take(m.setup?.rates?.[axis],'center max expo rcRate superRate rcExpo');
  return {
    ...take(m,'format shareLab id runId n at created source task intended segment scoringVersion map camTilt camFov flightMode mode3d hz worker clockOffset final'),
    rotation:take(m.rotation,'start practice'),target:take(m.target,'id objId name x z y0 y1'),
    world:take(m.world,'v solid tags'),trace:m.trace,
    setup:{craft:take(m.setup?.craft,'frame prop motor battery electronics canopy camera'),
      feel:take(m.setup?.feel,'ratesType rcLinkHz rcDelayMs rcSmooth rcSmoothFactor batteryLife'),rates},
    events:rows(m.events,'t t0 name exec clean obstacle conf maybe'),
    passes:rows(m.passes,'t kind obj name dir upY fwdDot'),
    scoring:rows(m.scoring,'seq at from end measured name exec net obstacle late')
  };
}
if(typeof module!=='undefined'&&module.exports)module.exports=betaClip;
