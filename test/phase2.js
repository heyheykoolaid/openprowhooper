require('../src/tricks.js'); require('../src/sim.js'); const S=globalThis.Sim; const W=S.buildPlayground();
const {v3,add,sub,mul,qmul,qaxis,qnorm,D2R}=S; const X=v3(1,0,0),Y=v3(0,1,0),FWD=v3(0,0,-1);
const norm=a=>mul(a,1/(S.len(a)||1)); const cross=(a,b)=>v3(a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x);
function basisQ(f,u){ f=norm(f); const r=norm(cross(f,u)); u=cross(r,f); const m=[[r.x,u.x,-f.x],[r.y,u.y,-f.y],[r.z,u.z,-f.z]];
  const tr=m[0][0]+m[1][1]+m[2][2]; let q; if(tr>0){const s=Math.sqrt(tr+1)*2; q={w:s/4,x:(m[2][1]-m[1][2])/s,y:(m[0][2]-m[2][0])/s,z:(m[1][0]-m[0][1])/s};}
  else if(m[0][0]>m[1][1]&&m[0][0]>m[2][2]){const s=Math.sqrt(1+m[0][0]-m[1][1]-m[2][2])*2; q={w:(m[2][1]-m[1][2])/s,x:s/4,y:(m[0][1]+m[1][0])/s,z:(m[0][2]+m[2][0])/s};}
  else if(m[1][1]>m[2][2]){const s=Math.sqrt(1+m[1][1]-m[0][0]-m[2][2])*2; q={w:(m[0][2]-m[2][0])/s,x:(m[0][1]+m[1][0])/s,y:s/4,z:(m[1][2]+m[2][1])/s};}
  else {const s=Math.sqrt(1+m[2][2]-m[0][0]-m[1][1])*2; q={w:(m[1][0]-m[0][1])/s,x:(m[0][2]+m[2][0])/s,y:(m[1][2]+m[2][1])/s,z:s/4};} return qnorm(q); }
let pass=0,total=0; const ONLY=process.argv[2];
if(process.env.DBG){ const P=S.TrickDetector.prototype; const eo=P.endOrbit; P.endOrbit=function(Pl,ob){ console.log('   orbit seg', Pl.name,'acc',Math.round(ob.acc),'inv',(ob.inv/ob.n).toFixed(2),'top',(ob.top/ob.n).toFixed(2),'view',(ob.view/ob.n).toFixed(2)); return eo.call(this,Pl,ob); };
  const tc=P.trackCrossings; P.trackCrossings=function(d,t){ const n=this.crossLog.length; tc.call(this,d,t); if(this.crossLog.length>n){const c=this.crossLog[this.crossLog.length-1]; console.log('   cross',c.name,c.kind,'lat',(c.latDot||0).toFixed(2),'t',t.toFixed(2));} }; }
function run(name, gen, T, expect){ if(ONLY && !name.includes(ONLY)) return; const det=new S.TrickDetector(W); const d=Object.create(S.Drone.prototype); d.armed=true; d.crashed=false; const dt=0.001; let pq=null,pp=null; const got=[];
  for(let t=0;t<T;t+=dt){ const s=gen(t); let q=s.q; if(pq && (q.w*pq.w+q.x*pq.x+q.y*pq.y+q.z*pq.z)<0) q={w:-q.w,x:-q.x,y:-q.y,z:-q.z};
    let w=v3(); if(pq){ const dq={w:(q.w-pq.w)/dt,x:(q.x-pq.x)/dt,y:(q.y-pq.y)/dt,z:(q.z-pq.z)/dt}; const r=qmul({w:q.w,x:-q.x,y:-q.y,z:-q.z},dq); w=v3(2*r.x,2*r.y,2*r.z); }
    d.vel=pp?mul(sub(s.pos,pp),1/dt):v3(); pp=s.pos; pq=q; d.pos=s.pos; d.q=q; d.w=w;
    d.contactThisStep=!!s.contact; if(s.contact){ d.contactNormal=s.contact.n; d.contactOwner=s.contact.owner; d.lastImpact=s.contact.impact||1; d.contactGround=false; }
    det.update(d,dt); for(const e of det.drain()) if(e.name!=='near') got.push(e); }
  const names=got.map(e=>e.name); const ok=expect.every(x=>names.includes(x)) && names.filter(n=>!expect.includes(n)).length===0; total++; if(ok) pass++;
  console.log(`${ok?'PASS':'FAIL'} ${name.padEnd(30)} -> ${got.map(e=>e.name+(e.exec!=='CLEAN'?'['+e.exec+']':'')).join(' | ')||'nothing'}${ok?'':'   expected: '+expect.join(' | ')}`); }
const id=n=>W.objs.find(o=>o.name===n).id;
const LP=v3(-14,0,-16); // lamp post
const orbit=(turns, inverted, rev)=>t=>{ const w=180*D2R, R=1.6; let a=Math.min(t,0.01+turns*2*Math.PI/w)*w; if(rev && t*w>2*Math.PI){ const a1=2*Math.PI; a=a1-(Math.min(t*w,4*Math.PI+0.01)-a1); }
  const pos=v3(LP.x+R*Math.cos(a),2.2,LP.z+R*Math.sin(a)); const toP=norm(v3(LP.x-pos.x,inverted?-0.35:0.15,LP.z-pos.z)); return {pos,q:basisQ(toP, inverted?v3(0,-1,0):Y)}; };
run('orbit x2 (upright, pole centred)', orbit(2.05,false), 5.5, ['Orbits']);
run('trippy spin x2 (inverted)', orbit(2.05,true), 5.5, ['Trippy Spin']);
run('trippy switch (1 each way)', orbit(2.1,true,true), 6, ['Trippy Spin','Trippy Switch']);
// jump rope: fly sideways (facing along the swing bar) over it and back under it
// (the site's text, 2026-12-05: a 90 deg yaw, then a sideways jump up and over; jyaw / jclimb are that lead-in)
const jyaw=t=>{ const b=Math.min(1,t/0.4)*Math.PI/2; return v3(Math.sin(b),0,-Math.cos(b)); }, jclimb=t=>t<0.6?1.6+1.3*t/0.6:t<1.2?2.9:2.9-(t-1.2)*3;
run('jump rope (sideways over + under)', t=>{ const f=jyaw(t); const z=-3.5-Math.min(t,1.2)*4; const back=t>1.6?(t-1.6)*4:0;
  const pos= t<1.6? v3(0,jclimb(t),-3.5-Math.min(t,1.2)*4) : v3(0,1.4,-8.3+back); const tilt= t<1.6?-0.3:0.3; return {pos,q:basisQ(f,norm(v3(0,1,tilt)))}; }, 3.5, ['Jump Rope']);
// burrito roll (demo: one gentle jump rope, then a big roll before crossing over, rewind down the same side, under)
run('burrito roll (jump rope, roll 340, rewind, under)', t=>{ const f=v3(1,0,0), FW=f; const lean=a=>basisQ(f,norm(v3(0,1,a)));
  if(t<1.6) return {pos:v3(0,t<1.2?2.9:2.9-(t-1.2)*3,-3.5-Math.min(t,1.2)*4), q:lean(-0.3)};          // over the bar (-z), down the far side
  if(t<2.6) return {pos:v3(0,1.4,-8.3+(t-1.6)*4), q:lean(0.3)};                                         // back under (+z) to the near side
  if(t<3.1){ const u=(t-2.6)/0.5; return {pos:v3(0,1.4+1.2*u,-4.3-0.7*u), q:qmul(lean(0.3),qaxis(v3(0,0,-1),1.9*Math.PI*u))}; }   // climb, roll against the way it was about to cross back over
  const qe=qmul(lean(0.3),qaxis(v3(0,0,-1),1.9*Math.PI)), u=Math.min(1,(t-3.1)/0.35);
  return {pos:t<3.45?v3(0,2.6-1.3*u,-5.0-0.5*u):v3(0,1.3,-5.5-(t-3.45)*4), q:qe}; }, 4.3, ['Burrito Roll']);
// double dutch: jump rope with a 360 roll at the peak, right over the bar
// (2026-12-23, from the site's clip) the same climb, roll and rewind without a jump rope first is a Burrito Roll too (the clip has none;
// from 2026-11-23 it was asked for); a roll made the way it was about to cross is not (that is a Side Loop's way round)
{ const burr=(jr,dir,over=0.3)=>t=>{ const f=v3(1,0,0); const lean=a=>basisQ(f,norm(v3(0,1,a)));
    if(t<1.6) return jr? {pos:v3(0,t<1.2?2.9:2.9-(t-1.2)*3,-3.5-Math.min(t,1.2)*4), q:lean(-0.3)} : {pos:v3(0,1.4,-14.7+t*4), q:lean(0.3)};   // the jump rope's over, or just flying in low on the far side
    if(t<2.6) return {pos:v3(0,1.4,-8.3+(t-1.6)*4), q:lean(over)};
    if(t<3.1){ const u=(t-2.6)/0.5; return {pos:v3(0,1.4+1.2*u,-4.3-0.7*u), q:qmul(lean(0.3),qaxis(v3(0,0,-1),dir*1.9*Math.PI*u))}; }
    const qe=qmul(lean(0.3),qaxis(v3(0,0,-1),dir*1.9*Math.PI)), u=Math.min(1,(t-3.1)/0.35);
    return {pos:t<3.45?v3(0,2.6-1.3*u,-5.0-0.5*u):v3(0,1.3,-5.5-(t-3.45)*4), q:qe}; };
  for(const [nm,jr,dir,over] of [['no jump rope first: under, roll, rewind, under',false,1],['jump rope, then the roll the SAME way round',true,-1],['leaning 60 deg over as it passes under: a trippy or a Split S going by (bob, 2026-12-23)',false,1,1.75]]){ if(ONLY && !nm.includes(ONLY)) continue;
    const det=new S.TrickDetector(W), d=Object.create(S.Drone.prototype); d.armed=true; d.crashed=false; const dt=0.001, gen=burr(jr,dir,over); let pq=null,pp=null; const got=[];
    for(let t=0;t<4.3;t+=dt){ const s=gen(t); let q=s.q; if(pq && (q.w*pq.w+q.x*pq.x+q.y*pq.y+q.z*pq.z)<0) q={w:-q.w,x:-q.x,y:-q.y,z:-q.z};
      let w=v3(); if(pq){ const dq={w:(q.w-pq.w)/dt,x:(q.x-pq.x)/dt,y:(q.y-pq.y)/dt,z:(q.z-pq.z)/dt}; const r=qmul({w:q.w,x:-q.x,y:-q.y,z:-q.z},dq); w=v3(2*r.x,2*r.y,2*r.z); }
      d.vel=pp?mul(sub(s.pos,pp),1/dt):v3(); pp=s.pos; pq=q; d.pos=s.pos; d.q=q; d.w=w; d.contactThisStep=false; det.update(d,dt); for(const e of det.drain()) if(e.name!=='near') got.push(e.name); }
    for(let k=0;k<2500;k++){ d.pos=add(d.pos,mul(d.vel,dt)); det.update(d,dt); for(const e of det.drain()) if(e.name!=='near') got.push(e.name); }
    const ok=got.includes('Burrito Roll')===(dir>0 && !over) && !got.includes('Double Dutch'); total++; if(ok) pass++; console.log(`${ok?'PASS':'FAIL'} ${dir>0&&!over?'':'not '}a burrito roll (${nm}) -> ${got.join(' | ')||'nothing'}`); } }
run('double dutch (360 roll over the bar)', t=>{ const f=jyaw(t); const lean=a=>basisQ(f,norm(v3(0,1,a)));
  const pos= t<1.6? v3(0,jclimb(t),-3.5-Math.min(t,1.2)*4) : v3(0,1.4,-8.3+(t-1.6)*4);
  const r = t<0.4?0: t<0.9? (t-0.4)/0.5*2*Math.PI : 2*Math.PI;
  return {pos, q:qmul(lean(t<1.6?-0.3:0.3), qaxis(v3(0,0,-1), r))}; }, 3.5, ['Double Dutch']);   // the roll AGAINST the way it travels (the sign was the wrong way round until 2026-12-23)
// 360 stall rewind beside the pilot (demo: climbs up past the pilot, stalls with a 360 roll, rewinds back down)
run('360 stall rewind (beside the pilot)', t=>{ const x=2.6, z=15.4; const f=v3(0,0,-1);
  if(t<1.0) return {pos:v3(x,0.6,z+3-3*t), q:basisQ(f,Y)};                                     // fly in toward the pilot
  if(t<1.7){ const u=(t-1.0)/0.7; return {pos:v3(x,0.6+1.6*Math.sin(u*Math.PI/2),z-0.2*u), q:basisQ(f,norm(v3(0,1,0.6)))}; }   // climb, nose up
  if(t<2.3){ const u=(t-1.7)/0.6; return {pos:v3(x,2.2,z-0.2), q:qmul(basisQ(f,norm(v3(0,1,0.6))),qaxis(v3(0,0,-1),2*Math.PI*u))}; }   // stall: 360 roll
  const u=Math.min(1,(t-2.3)/0.9); return {pos:v3(x,2.2-1.5*u,z-0.2+2.2*u), q:basisQ(f,norm(v3(0,1,0.5)))}; }, 4.2, ['Stall 360 Rewind']);   // rewind back down
// owner, 2026-12-05 (the site's text): a stall rewind flies BACKWARD away; the same roll at the stall, flying on forward, is a Roll
run('360 at a stall, flying on forward: a Roll', t=>{ const x=2.6, z=15.4; const f=v3(0,0,-1);
  if(t<1.0) return {pos:v3(x,0.6,z+3-3*t), q:basisQ(f,Y)};
  if(t<1.7){ const u=(t-1.0)/0.7; return {pos:v3(x,0.6+1.6*Math.sin(u*Math.PI/2),z-0.2*u), q:basisQ(f,norm(v3(0,1,0.6)))}; }
  if(t<2.3){ const u=(t-1.7)/0.6; return {pos:v3(x,2.2,z-0.2), q:qmul(basisQ(f,norm(v3(0,1,0.6))),qaxis(v3(0,0,-1),2*Math.PI*u))}; }
  const u=t-2.3; return {pos:v3(x+2.5*u,2.2,z-0.2-2.5*u), q:basisQ(norm(v3(1,0,-1)),Y)}; }, 5, ['Roll']);
// mavani: maverick under→over (facing forward, flying backward over the top), pitch-down 180 to invert, yaw 180 inverted, matty back under
run('mavani', t=>{ const c={y:2.2,z:-6}, R=1.1;
  if(t<0.6) return {pos:v3(0,1.1,-3-t*5),q:basisQ(FWD,Y)};                                   // under the bar at z=-6 → t=0.6
  if(t<1.4){ const f=(t-0.6)/0.8, th=f*Math.PI; return {pos:v3(0,c.y-R*Math.cos(th),c.z-R*Math.sin(th)),q:basisQ(FWD,Y)}; } // maverick up & over, still facing forward
  let q=basisQ(FWD,Y); const pos0=v3(0,c.y+R,-6+0.0);
  if(t<1.7){ const f=(t-1.4)/0.3; q=qmul(q,qaxis(X,-Math.PI*f)); return {pos:v3(0,3.3,-6+ (t-1.4)*2),q}; }   // pitch down 180 → inverted
  q=qmul(q,qaxis(X,-Math.PI));
  if(t<2.1){ const f=(t-1.7)/0.4; q=qmul(q,qaxis(Y,Math.PI*f)); return {pos:v3(0,3.3,-5.4+(t-1.7)*1),q}; }      // yaw 180 inverted
  q=qmul(q,qaxis(Y,Math.PI));
  if(t<2.6){ const f=(t-2.1)/0.5; q=qmul(q,qaxis(X,-Math.PI*f)); return {pos:v3(0,3.3-f*2.2,-5.0-f*0.4),q}; }     // matty half: pitch forward 180 → upright
  q=qmul(q,qaxis(X,-Math.PI)); return {pos:v3(0,1.1,-5.4-(t-2.6)*3),q}; }, 4, ['Mavani']);
// roll tap: roll 360 next to the graffiti wall, touching it with the bottom at 90° of roll
const wallId=id('Graffiti Wall');
run('roll tap (graffiti wall)', t=>{ const pos=v3(-18.6,1.6,0-t*3); const a=Math.max(0,Math.min(1,(t-0.6)/0.45))*2*Math.PI; const q=qmul(basisQ(FWD,Y),qaxis(v3(0,0,-1),-a));
  const contact = (Math.abs(a-3*Math.PI/2)<0.06)? {n:v3(1,0,0),owner:wallId,impact:0.8}:null; return {pos,q,contact}; }, 2.5, ['Roll Tap']);
run('wall tap (pitch back, bottom on wall)', t=>{ const pos=v3(-18.6+Math.max(0,0.5-t)*2,1.6,0); const q=qmul(basisQ(v3(-1,0,0),Y),qaxis(X, Math.min(1,t/0.4)*Math.PI/2*0.95));
  return {pos,q,contact: (t>0.5&&t<0.502)?{n:v3(1,0,0),owner:wallId,impact:0.7}:null}; }, 2, ['Wall Tap']);
// ceiling tap: under the slide tower roof (bottom at 2.6), pitch back 180 and touch it with the bottom
const roofId=id('Slide Tower');
run('ceiling tap (slide roof)', t=>{ const pos=v3(-8,2.35+Math.min(t,0.5)*0.3,2); const a=Math.max(0,Math.min(1,(t-0.3)/0.4))*Math.PI; const q=qmul(basisQ(FWD,Y),qaxis(X,a));
  return {pos,q,contact:(t>0.72&&t<0.722)?{n:v3(0,-1,0),owner:roofId,impact:0.6}:null}; }, 2, ['Ceiling Tap']);
// flip stall rewind beside the building: climb, flip at the apex, fall back the way you came
run('flip stall rewind (building)', t=>{ const y= t<1? 1+t*5 - 1.5*t*t : null; const tt=Math.max(0,t-0.5);
  const ypos = 1 + 5*t - 2.5*t*t; const pos=v3(3,Math.max(0.6,ypos),-20.5+(t>1.4?(t-1.4)*2:0)); const a=Math.max(0,Math.min(1,(t-0.75)/0.45))*2*Math.PI; return {pos,q:qmul(basisQ(FWD,Y),qaxis(X,a))}; }, 3, ['Stall Flip Rewind']);
// eject roll (owner, 2026-11-23: "has to be through a horizontal gap"): climb up through an opening that lies flat, pitch down 180 at the
// top, roll 360 on the way down. The same flight with no such gap is not one.
run('eject roll in front of the building (no gap needed)', t=>{ const ypos = 1 + 5*t - 2.5*t*t; const pos=v3(-3,Math.max(0.6,ypos),-20.8); let q=basisQ(FWD,Y);
  if(t>1.0) q=qmul(q,qaxis(X,-Math.PI*Math.min(1,(t-1.0)/0.35))); if(t>1.4) q=qmul(q,qaxis(v3(0,0,-1),2*Math.PI*Math.min(1,(t-1.4)/0.45))); return {pos,q}; }, 3, ['Eject Roll']);
W.objs.push({ id: 99901, name: 'Test Hatch', kind: 'gap', prims: [], vis: [], gap: { c: v3(-3, 2.5, -20.8), n: v3(0, 1, 0), u: v3(1, 0, 0), hu: 0.8, hv: 0.8 } });
run('cube eject: an eject roll up out of a square opening', t=>{ const ypos = 1 + 5*t - 2.5*t*t; const pos=v3(-3,Math.max(0.6,ypos),-20.8); let q=basisQ(FWD,Y);
  if(t>1.0) q=qmul(q,qaxis(X,-Math.PI*Math.min(1,(t-1.0)/0.35))); if(t>1.4) q=qmul(q,qaxis(v3(0,0,-1),2*Math.PI*Math.min(1,(t-1.4)/0.45))); return {pos,q}; }, 3, ['Cube Eject']);
// Mavvelmann (owner, 2026-11-23, the book's words): under the bar, a maverick up and over it looking forward (travelling backward
// over the top), then a quick 180 pitch down to upside-down and promptly a 180 roll to level out
{ const mav = (flick, wait, how) => t => { const c = v3(0, 2.2, -6), R = 1.1, F0 = basisQ(FWD, Y);
    if (t < 0.6) return { pos: v3(0, 1.1, -3 - t * 5), q: F0 };
    if (t < 1.4) { const th = (t - 0.6) / 0.8 * Math.PI; let q = F0; if (how === 'loop') q = qmul(q, qaxis(X, th)); return { pos: v3(0, c.y - R * Math.cos(th), c.z - R * Math.sin(th)), q }; }
    let q = how === 'loop' ? qmul(F0, qaxis(X, Math.PI)) : F0; const z = -6 + (t - 1.4) * 2.5, t1 = 1.4 + flick, t2 = t1 + wait;
    if (how === 'loop') { if (t < t1) return { pos: v3(0, 3.3, z), q }; return { pos: v3(0, 3.3, z), q: qmul(q, qaxis(v3(0, 0, -1), Math.PI * Math.min(1, (t - t2) / 0.35) * (t > t2 ? 1 : 0))) }; }
    q = qmul(q, qaxis(X, -Math.PI * Math.min(1, (t - 1.4) / flick))); if (t > t2) q = qmul(q, qaxis(v3(0, 0, -1), Math.PI * Math.min(1, (t - t2) / 0.35)));
    return { pos: v3(0, 3.3, z), q }; };
  run('mavvelmann (maverick up, flick, roll)', mav(0.3, 0.1), 4, ['Mavvelmann']);
  run('mavvelmann: a slow pitch down is no flick', mav(1.1, 0.1), 4.5, []);
  run('mavvelmann: a late roll is not prompt', mav(0.3, 1.0), 5, []); }
W.objs.push({ id: 99902, name: 'Test Cube front', kind: 'gap', prims: [], vis: [], gap: { c: v3(-3, 1.7, -20.0), n: v3(0, 0, 1), u: v3(1, 0, 0), hu: 0.8, hv: 0.8 } });
const ltm = (z0, out) => t => { const F0 = basisQ(FWD, Y), c = { y: 2.4, z: -20.8 }, R = 0.9;
  if (t < 0.5) return { pos: v3(-3, 1.5, z0 - t * 2.6), q: F0 };
  if (t < 1.1) { const th = (t - 0.5) / 0.6 * Math.PI; return { pos: v3(-3, c.y - R * Math.cos(th), c.z - R * Math.sin(th)), q: qmul(F0, qaxis(X, th)) }; }
  if (t < 1.6) { const f = (t - 1.1) / 0.5; return { pos: v3(-3, 3.3 - 1.8 * f, -20.8 + 0.1 * f), q: qmul(F0, qaxis(X, Math.PI * (1 - f))) }; }
  return { pos: v3(-3, 1.5, -20.7 + Math.min(out, (t - 1.6) * 3)), q: F0 }; };
// Loop to Matty (the site's cube trick): half a powerloop up over the opening, then a Matty motion backward down through it
run('loop to matty (down through the hatch)', t => { const F0 = basisQ(FWD, Y), c = { y: 2.4, z: -20.8 }, R = 0.9;
  if (t < 0.5) return { pos: v3(-3, 1.5, -19.5 - t * 2.6), q: F0 };
  if (t < 1.1) { const th = (t - 0.5) / 0.6 * Math.PI; return { pos: v3(-3, c.y - R * Math.cos(th), c.z - R * Math.sin(th)), q: qmul(F0, qaxis(X, th)) }; }
  if (t < 1.6) { const f = (t - 1.1) / 0.5; return { pos: v3(-3, 3.3 - 1.8 * f, -20.8 + 0.1 * f), q: qmul(F0, qaxis(X, Math.PI * (1 - f))) }; }
  return { pos: v3(-3, 1.5, -20.7 + (t - 1.6) * 3), q: F0 }; }, 4, ['Loop to Matty']);
run('loop to matty: not without flying out of the cube backward', ltm(-19.5, 0.3), 5, []);
// Inverted Uh-uh (the site): half roll to inverted, the nose shakes left, right, left, right, half roll back
{ const uh = shake => t => { let q = basisQ(FWD, Y); const pos = v3(8, 3, 10 - t * 2), seg = [[0.8, 45, 0.2], [1.0, -90, 0.3], [1.3, 90, 0.3], [1.6, -45, 0.2]];
    if (t > 0.5) q = qmul(q, qaxis(v3(0, 0, -1), Math.PI * Math.min(1, (t - 0.5) / 0.3)));
    if (shake) { let yaw = 0; for (const [t0, deg, d] of seg) yaw += deg * Math.min(1, Math.max(0, (t - t0) / d)); q = qmul(q, qaxis(Y, yaw * Math.PI / 180)); }
    if (t > 1.9) q = qmul(q, qaxis(v3(0, 0, -1), -Math.PI * Math.min(1, (t - 1.9) / 0.3))); return { pos, q }; };
  run('inverted uh-uh (roll in, head shake, roll back)', uh(true), 4, ['Inverted Uh-uh']);
  run('the same with no head shake is an Invert Rewind', uh(false), 4, ['Inverted Rewind']); }
// Rollback / Juicy Rollback (owner, 2026-11-23, from RodFPV's labels): under the swing set, over onto its back by pitch, a roll back
// upright, and back under it travelling backward. Pitch back = Rollback, pitch forward (a Juicy Flick's way) = Juicy Rollback
{ const rb = (sign, back) => t => { const F0 = basisQ(FWD, Y); let q = F0, z = t < 1.0 ? -3 - t * 5 : t < 1.6 ? -8 - 0.6 * Math.sin((t - 1.0) / 0.6 * Math.PI) : -8 + (t - 1.6) * 4.5;
    if (!back && t >= 1.6) z = -8 - (t - 1.6) * 4.5;
    if (t > 0.75) q = qmul(q, qaxis(X, sign * Math.PI * Math.min(1, (t - 0.75) / 0.35)));
    if (t > 1.15) q = qmul(q, qaxis(v3(0, 0, -1), Math.PI * Math.min(1, (t - 1.15) / 0.35)));
    if (t > 1.15) q = qmul(q, qaxis(Y, Math.PI * Math.min(1, (t - 1.15) / 0.35)));
    return { pos: v3(0.5, 1.2, z), q }; };
  run('rollback (under, pitch back over, roll, back under backward)', rb(1, true), 5, ['Rollback']);
  run('juicy rollback (the same with a pitch forward)', rb(-1, true), 5, ['Juicy Rollback']);
  // past it nose or tail first (bob, 2026-12-26: "Yes, either way"; forward only from 2026-12-23 until then). Not one: a move that
  // comes upright by a flip carried on through (a Dolphin Dive 360's way) with some roll beside it
  const path = t => v3(0.5, 1.2, t < 1.0 ? -3 - t * 5 : t < 1.6 ? -8 - 0.6 * Math.sin((t - 1.0) / 0.6 * Math.PI) : -8 + (t - 1.6) * 4.5), at = (t, t0, d) => Math.min(1, Math.max(0, (t - t0) / d));
  run('rollback: under it already backward', t => { let q = basisQ(v3(0, 0, 1), Y); q = qmul(q, qaxis(X, Math.PI * at(t, 0.75, 0.35))); q = qmul(q, qaxis(v3(0, 0, -1), Math.PI * at(t, 1.15, 0.35))); return { pos: path(t), q }; }, 5, ['Rollback']);
  run('not a rollback: a flip carried on through', t => { let q = basisQ(FWD, Y); q = qmul(q, qaxis(X, -2 * Math.PI * at(t, 0.75, 0.6))); q = qmul(q, qaxis(v3(0, 0, -1), 1.1 * (at(t, 1.35, 0.15) - at(t, 1.5, 0.15)))); return { pos: path(t), q }; }, 5, ['Flip']);
}
// reverse knife edge: backward through the wall slot, rolled 90, after a 180 pitch
run('reverse knife edge (wall slot)', t=>{ const x=-17.5-t*1.5; let q=basisQ(v3(-1,0,0),Y); q=qmul(q,qaxis(X,Math.PI*Math.min(1,t/0.4)));  q=qmul(q,qaxis(v3(0,0,-1),Math.PI/2*Math.min(1,Math.max(0,(t-0.45)/0.25))));
  return {pos:v3(x,1.1,4),q}; }, 2.2, ['Reverse Knife Edge']);
run('facepunch', t=>({pos:v3(2.6,1.66,13.4+ Math.max(0,1-t)*2),q:basisQ(v3(0,0,1),Y),contact:(t>1&&t<1.002)?{n:v3(0,0,-1),owner:id('Pilot'),impact:2}:null}), 2, ['Face Punch']);
// live counting: points grow every half lap while orbiting; a crash mid-orbit keeps the completed laps, loses the rest
if(!ONLY || 'live'.includes(ONLY)){ const det=new S.TrickDetector(W); const d=Object.create(S.Drone.prototype); d.armed=true; d.crashed=false; const g=orbit(3,true); let pq=null,pp=null; const seen=[]; const got=[];
  for(let t=0;t<4.5;t+=0.001){ const s=g(t); let q=s.q; if(pq&&(q.w*pq.w+q.x*pq.x+q.y*pq.y+q.z*pq.z)<0) q={w:-q.w,x:-q.x,y:-q.y,z:-q.z}; let w=v3(); if(pq){const dq={w:(q.w-pq.w)/0.001,x:(q.x-pq.x)/0.001,y:(q.y-pq.y)/0.001,z:(q.z-pq.z)/0.001}; const r=qmul({w:q.w,x:-q.x,y:-q.y,z:-q.z},dq); w=v3(2*r.x,2*r.y,2*r.z);}
    d.vel=pp?mul(sub(s.pos,pp),1000):v3(); pp=s.pos; pq=q; d.pos=s.pos; d.q=q; d.w=w; d.contactThisStep=false; if(t>4.2) { d.crashed=true; d.armed=false; }
    det.update(d,0.001); const ls=det.liveState()[0]; if(ls && (!seen.length || seen[seen.length-1]!==ls.laps)) seen.push(ls.laps); for(const e of det.drain()) got.push(e.name + (e.laps ? ' ×' + e.laps : '')); }
  const tr = got.find(n=>n.startsWith('Trippy Spin')), ok = seen.length>=4 && !!tr && /×[12]$/.test(tr) && got.indexOf(tr) < got.indexOf('Crash') && got.includes('Crash'); total++; if(ok) pass++;
  console.log(`${ok?'PASS':'FAIL'} live trippy counter, crash at the end   -> laps seen live ${seen.join(' → ')} · banked before the crash: ${got.filter(n=>n!=='Crash').join(', ')||'nothing'}`); }
console.log(`\n${pass}/${total} phase-2 flights correct`);
// orbit the whole slide tower (4 posts) and a single swing-set leg
const ST=v3(-8,0,2);
run('orbit x2 around the slide tower', t=>{ const w=150*D2R, R=2.2, a=Math.min(t,0.01+2.05*2*Math.PI/w)*w; const pos=v3(ST.x+R*Math.cos(a),1.9,ST.z+R*Math.sin(a)); return {pos,q:basisQ(norm(v3(ST.x-pos.x,0.1,ST.z-pos.z)),Y)}; }, 6.5, ['Orbits']);
run('trippy spin x2 around the pilot', t=>{ const C=v3(2.6,0,14.2), w=170*D2R, R=1.4, a=Math.min(t,0.01+2.05*2*Math.PI/w)*w; const pos=v3(C.x+R*Math.cos(a),1.7,C.z+R*Math.sin(a)); return {pos,q:basisQ(norm(v3(C.x-pos.x,-0.35,C.z-pos.z)),v3(0,-1,0))}; }, 6, ['Trippy Spin']);
