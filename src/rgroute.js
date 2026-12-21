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
  // Heading is yaw on the horizontal plane. Bridge vertical portions with the
  // incoming and outgoing yaw, independent of playback rate or scrub direction.
  const n=Math.max(16,Math.min(8192,Math.ceil(L.total/.04)));
  const at=i=>point((L.loop?(i%n+n)%n:Math.min(n,Math.max(0,i)))*L.total/n);
  const delta=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
  const yaw=[];
  let start=-1;
  for(let i=0;i<=n;i++){
    const a=at(i-2),b=at(i+2),dx=b.x-a.x,dz=b.z-a.z;
    if(Math.hypot(dx,dz)<.18*Math.abs(b.y-a.y)+1e-6)continue;
    yaw[i]=Math.atan2(dz,dx);
    if(start<0)start=i;
  }
  if(start<0)yaw[0]=start=0;
  let prev=start;
  for(let j=start+1;j<= (L.loop?start+n:n);j++){
    const i=L.loop?j%n:j;
    if(yaw[i]==null)continue;
    const a=yaw[prev%n],turn=delta(a,yaw[i]);
    for(let k=prev+1;k<j;k++)yaw[k%n]=a+turn*(k-prev)/(j-prev);
    prev=j;
  }
  if(!L.loop){
    yaw.fill(yaw[start],0,start);yaw.fill(yaw[prev],prev+1);
  }
  const sample=i=>yaw[L.loop?(i%n+n)%n:Math.max(0,Math.min(n,i))];
  const smooth=Array.from({length:n+1},(_,i)=>{
    let value=sample(i);
    for(let k=1;k<=6;k++)value+=(7-k)*(delta(sample(i+k-1),sample(i+k))-delta(sample(i-k),sample(i-k+1)))/13;
    return value;
  });
  function heading(d){
    const f=Math.min(n,Math.max(0,d*n/L.total)),i=Math.min(n-1,Math.floor(f));
    return smooth[i]+delta(smooth[i],smooth[i+1])*(f-i);
  }
  return {L,stops,pipes,point,seq:B.seq,heading};
}
function rgRouteMount(root,data) {
  const {L,stops,pipes,point}=data, find=q=>root.querySelector(q);
  const cv=find('canvas'),ctx=cv.getContext('2d'),slider=find('input'),play=find('[data-route="play"]');
  let u=0, angle=-.62, tilt=.68, speed=1, moving=false, last=0, frame=0, drag=null, solo=false;
  const count=stops.length-1;
  // Gate stepping uses anchor indices. Playback advances by distance.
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
    const width=Math.max(2,Math.min(8,scale*.03));
    ctx.strokeStyle='#7d838a';ctx.lineWidth=width+1;ctx.stroke();
    ctx.strokeStyle='#e1e4e8';ctx.lineWidth=width*.72;ctx.stroke();
    const i=Math.min(count-1,Math.floor(u)),d=dist(u);
    const target=data.seq[(i+1)%data.seq.length];
    for(const cp of target.cps){
      const polys=cp.polys || (cp.poly?[cp.poly]:[]);
      for(const poly of polys){
        ctx.beginPath();
        poly.forEach(([a,b],k)=>{
          const v={};
          for(const axis of ['x','y','z'])v[axis]=cp.o[axis]+cp.s*(cp.right[axis]*a+cp.up[axis]*b);
          if(k)ctx.lineTo(...project(v));else ctx.moveTo(...project(v));
        });
        ctx.closePath();ctx.fillStyle='#55ed5266';ctx.fill();
      }
      if(!polys.length){
        const [gx,gy]=project(point(stops[i+1]));
        ctx.fillStyle='#55ed5299';ctx.beginPath();ctx.arc(gx,gy,10,0,7);ctx.fill();
      }
    }
    if(solo)stroke(L.loop?[...pts,pts[0]]:pts,'#c2c7d15a',1.5);
    const wrap=q=>point(L.loop?(q+L.total)%L.total:q);
    const tail=Math.min(L.total*.14,Math.max(1.2,2*radius*.8));
    ctx.save();ctx.shadowColor='#ff3020';ctx.shadowBlur=9;
    let prev=wrap(d-tail);
    for(let j=1;j<=48;j++){
      const tip=wrap(d-tail*(1-j/48));
      ctx.globalAlpha=.15+.85*j/48;
      stroke([prev,tip],'#ff6557',1+j/12);
      prev=tip;
    }
    // A level marker follows the drone's altitude without pointing at the floor.
    const [x,y]=project(point(d)),yaw=data.heading(d)+angle;
    ctx.translate(x,y);
    ctx.scale(1,Math.max(.42,st));
    ctx.rotate(yaw);
    ctx.fillStyle='#fff0d7';ctx.strokeStyle='#f43e2a';ctx.lineWidth=2;
    ctx.beginPath();ctx.moveTo(14,0);ctx.lineTo(-8,9);ctx.lineTo(-4,0);ctx.lineTo(-8,-9);ctx.closePath();
    ctx.stroke();ctx.fill();ctx.restore();
    const label=k=>k===0?'Start':k===count?'Finish':'Gate '+k;
    find('output').textContent=label(i)+' → '+label(i+1);
    find('.rrAlt').textContent=point(stops[i+1]).y.toFixed(2)+' m high';
    slider.value=Math.round(u*100);
  }
  function tick(t){
    frame=0;
    if(!root.isConnected||!cv.clientWidth){moving=false;return}
    if(last){
      const d=dist(u)+Math.min(80,t-last)*speed*L.total/(Math.max(12,count*1.15)*1000);
      const j=stops.findIndex(x=>x>d);
      u=j<1?0:j-1+(d-stops[j-1])/(stops[j]-stops[j-1]);
    }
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
  <div class="rrKey"><b>● Flight path</b><b>● Next gate</b><span>Drag to rotate</span></div>
  <input type="range" min="0" value="0" aria-label="Scrub lap">
  <div class="rrKeys"><button data-route="prev" aria-label="Previous gate">◀</button><button data-route="play">▶ Play</button><button data-route="next" aria-label="Next gate">▶</button><button data-route="speed">1×</button><button data-route="view">Top</button><button data-route="solo" aria-pressed="false">Full line</button></div></section>`;
}
function rgRoutePrepare(B,line){
  const d=rgRouteData(B,line);
  if(d && line.source!=='logical')return d;
  const fallback=d||rgRouteData(B,RG.logicalLine(B));
  if(fallback)fallback.schematic=true;
  return fallback;
}
