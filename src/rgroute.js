// Course viewer. Sample the same anchored flight line used in race mode, without running physics.
function rgRouteData(B,line) {
  if (!B || !line || B.seq.length<2) return null;
  const L=RG.lineSamples(line,0.06);
  if (!L || !(L.total>0)) return null;
  const anchors=B.seq.map((_,i)=>line.anchors?.find(a=>a.step===i)?.at);
  const first=new Map();
  L.seg.forEach((x,i)=>{if(!first.has(x))first.set(x,i)});
  const stops=anchors.map(x=>L.s[first.get(x)]);
  if(stops.some((x,i)=>!Number.isFinite(x)||(i && x<=stops[i-1])))return null;
  if(B.loop)stops.push(L.total);
  const pipes=B.objs.flatMap(o=>o.vis||[]).filter(p=>p.shape==='pipe' && p.a && p.b);
  function point(d){
    d=Math.max(0,Math.min(d,L.total));
    let lo=0, hi=L.s.length;
    while(hi-lo>1){const k=(lo+hi)>>1;if(L.s[k]<=d)lo=k;else hi=k}
    const a=L.pos[lo],b=L.pos[hi]|| (B.loop?L.pos[0]:a);
    const t=(d-L.s[lo])/Math.max(.000001,(L.s[hi]??L.total)-L.s[lo]);
    return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:a.z+(b.z-a.z)*t};
  }
  return {L,stops,pipes,point};
}
function rgRouteMount(root,data) {
  const {L,stops,pipes,point}=data, find=q=>root.querySelector(q);
  const cv=find('canvas'),ctx=cv.getContext('2d'),slider=find('input'),play=find('[data-route="play"]');
  let u=0, angle=-.54, tilt=.46, speed=1, moving=false, last=0, frame=0, drag=null, solo=false;
  const count=stops.length-1;
  // One unit per crossing so a short stacked gate gets as much screen time as a long straight.
  const dist=x=>{const i=Math.max(0,Math.min(count-1,Math.floor(x)));return stops[i]+(stops[i+1]-stops[i])*(x-i)};
  const pts=L.pos, extent=axis=>pts.reduce((a,p)=>[Math.min(a[0],p[axis]),Math.max(a[1],p[axis])],[Infinity,-Infinity]);
  const mid=k=>{const [a,b]=extent(k);return (a+b)/2};
  const cx=mid('x'),cy=mid('y'),cz=mid('z');
  const radius=pts.reduce((r,p)=>Math.max(r,Math.hypot(p.x-cx,p.z-cz)),.4)+.35;
  const height=(extent('y')[1]-extent('y')[0])/2+.5;
  function draw(){
    const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
    const dpr=Math.min(2,window.devicePixelRatio||1);
    if(cv.width!==Math.round(w*dpr)||cv.height!==Math.round(h*dpr)){cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr)}
    ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,w,h);
    const co=Math.cos(angle),si=Math.sin(angle),ct=Math.cos(tilt),st=Math.sin(tilt);
    const scale=.44*Math.min(w/radius,h/(radius*st+height*ct));
    function project(p){
      const x=p.x-cx,z=p.z-cz;
      return [w/2+scale*(x*co-z*si),h/2+scale*((x*si+z*co)*st-(p.y-cy)*ct)];
    }
    function stroke(arr,col,size){
      ctx.strokeStyle=col;ctx.lineWidth=size;ctx.beginPath();
      arr.forEach((p,i)=>i?ctx.lineTo(...project(p)):ctx.moveTo(...project(p)));ctx.stroke();
    }
    ctx.lineCap='round';ctx.lineJoin='round';
    ctx.beginPath();
    for(const p of pipes){ctx.moveTo(...project(p.a));ctx.lineTo(...project(p.b))}
    ctx.strokeStyle='#9ebaca80';ctx.lineWidth=Math.min(5,Math.max(1.3,scale*.021));ctx.stroke();
    const i=Math.min(count-1,Math.floor(u)),d=dist(u);
    if(!solo)stroke(L.loop?[...pts,pts[0]]:pts,'#90a8c05c',1.6);
    function segment(a,b,col,size){
      const path=[point(a)];
      for(let k=0;k<pts.length;k++)if(L.s[k]>a&&L.s[k]<b)path.push(pts[k]);
      path.push(point(b));stroke(path,'#0a101b',size+3);stroke(path,col,size);
    }
    const exit=i+2<=count?i+2:L.loop?1:null;
    if(exit!==null)segment(stops[exit-1],stops[exit],'#52dce7',2.6);
    segment(stops[i],stops[i+1],'#daff3c',3.5);
    const p=point(d),[x,y]=project(p),[xx,yy]=project(point(Math.min(L.total,d+.04)));
    const [gx,gy]=project(point(stops[i+1]));
    ctx.strokeStyle='#dbff3c';ctx.lineWidth=2;ctx.beginPath();ctx.arc(gx,gy,10,0,7);ctx.stroke();
    ctx.save();ctx.translate(x,y);ctx.rotate(Math.atan2(yy-y,xx-x));ctx.fillStyle='#fff';ctx.strokeStyle='#10131b';ctx.beginPath();
    ctx.moveTo(11,0);ctx.lineTo(-7,7);ctx.lineTo(-4,0);ctx.lineTo(-7,-7);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore();
    const label=k=>k===0?'Start':k===count?'Finish':'Gate '+k;
    find('output').textContent=label(i)+' → '+label(i+1);
    find('.rrAlt').textContent=point(stops[i+1]).y.toFixed(2)+' m high';
    slider.value=Math.round(u*100);
  }
  function tick(t){
    frame=0;
    if(!root.isConnected||!cv.clientWidth){moving=false;return}
    if(last)u+=Math.min(80,t-last)*speed/1550;
    last=t;if(u>=count)u=0;draw();if(moving)frame=requestAnimationFrame(tick);
  }
  function setPlay(on){
    moving=on;last=0;cancelAnimationFrame(frame);play.textContent=on?'Pause':'▶ Play';
    if(on)frame=requestAnimationFrame(tick);
  }
  slider.max=100*count;
  slider.oninput=()=>{setPlay(false);u=+slider.value/100;draw()};
  root.onclick=e=>{
    const b=e.target.closest('[data-route]');if(!b)return;
    const k=b.dataset.route;
    if(k==='play')return setPlay(!moving);
    if(k==='prev'||k==='next'){setPlay(false);u=k==='next'?(Math.floor(u)+1)%count:(Math.floor(u)+count-1)%count}
    if(k==='speed'){speed=speed===1?.5:1;b.textContent=speed+'×'}
    if(k==='view'){angle=0;tilt=tilt>1.5?.46:Math.PI/2;b.textContent=tilt>1.5?'Angle':'Top'}
    if(k==='solo'){solo=!solo;b.setAttribute('aria-pressed',String(solo))}
    draw();
  };
  cv.onpointerdown=e=>{cv.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,angle,tilt]};
  cv.onpointermove=e=>{if(!drag)return;angle=drag[2]+(e.clientX-drag[0])*.012;tilt=Math.max(.03,Math.min(Math.PI/2,drag[3]+(e.clientY-drag[1])*.01));draw()};
  cv.onlostpointercapture=()=>drag=null;
  const ob=new ResizeObserver(draw);ob.observe(cv);draw();
  setPlay(!window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  return ()=>{setPlay(false);ob.disconnect()};
}
function rgRouteHtml(){
  return `<section class="rrView"><div class="rrHead"><output></output><span class="rrAlt"></span></div>
  <canvas aria-label="Track layout. Drag to rotate and tilt."></canvas>
  <div class="rrKey"><b>● Approach</b><b>● Exit</b><span>Drag to rotate</span></div>
  <input type="range" min="0" value="0" aria-label="Scrub lap">
  <div class="rrKeys"><button data-route="prev" aria-label="Previous gate">◀</button><button data-route="play">▶ Play</button><button data-route="next" aria-label="Next gate">▶</button><button data-route="speed">1×</button><button data-route="view">Top</button><button data-route="solo" aria-pressed="false">Isolate</button></div></section>`;
}
function rgRoutePrepare(B,line){
  const d=rgRouteData(B,line);
  if(d && line.source!=='logical')return d;
  const fallback=d||rgRouteData(B,RG.logicalLine(B));
  if(fallback)fallback.schematic=true;
  return fallback;
}
