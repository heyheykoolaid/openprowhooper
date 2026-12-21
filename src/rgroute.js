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
// Isolate preview resources from the flight renderer. Keep the canvas version
// for browsers without WebGL and for the CPU-only route tests.
function rgRouteScene(canvas,data) {
  if(typeof THREE==='undefined')return null;
  const T=THREE, V=T.Vector3;
  let renderer;
  try{
    renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true});
  }catch{return null}
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(34,1,.01,100);
  const {pipes,L,seq,stops,point}=data;
  const vec=p=>new V(p.x,p.y,p.z);
  const points=[...L.pos,...pipes.flatMap(p=>[p.a,p.b])].map(vec);
  const bounds=new T.Box3().setFromPoints(points);
  const center=bounds.getCenter(new V()), span=Math.max(1,bounds.getSize(new V()).length());
  const floor=Math.min(0,bounds.min.y)-.018;
  const add=o=>{scene.add(o);return o};
  const mesh=(g,m)=>add(new T.Mesh(g,m));
  const pvc=new T.MeshPhongMaterial({color:0xededf0,shininess:35});
  const bars=add(new T.InstancedMesh(new T.CylinderGeometry(1,1,1,12),pvc,pipes.length));
  const axis=new V(0,1,0), obj=new T.Object3D(), joints=new Map();
  pipes.forEach(({a,b,r},i)=>{
    const dir=vec(b).sub(a),len=dir.length(),radius=Math.max(r||.012,span*.0036);
    obj.position.copy(a).lerp(b,.5);
    obj.quaternion.setFromUnitVectors(axis,dir.normalize());
    obj.scale.set(radius,len,radius);
    obj.updateMatrix();bars.setMatrixAt(i,obj.matrix);
    for(const p of [a,b])joints.set([p.x,p.y,p.z].join(),{p,radius});
  });
  const fittings=add(new T.InstancedMesh(new T.SphereGeometry(1,12,8),pvc,joints.size));
  let index=0;
  for(const {p,radius} of joints.values()){
    obj.position.copy(p);obj.scale.setScalar(radius*1.18);
    obj.updateMatrix();fittings.setMatrixAt(index++,obj.matrix);
  }
  add(new T.HemisphereLight(0xf0f5ff,0x968e87,1.45));
  const key=add(new T.DirectionalLight(0xfff6eb,2.2));
  key.position.copy(center).addScaledVector(new V(1,2,-1),span);
  key.target.position.copy(center);add(key.target);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
  Object.assign(key.shadow.camera,{left:-span,right:span,top:span,bottom:-span,far:5*span,near:.01});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024);
  bars.castShadow=fittings.castShadow=key.castShadow=true;
  const ground=mesh(new T.PlaneGeometry(span*5,span*5),new T.ShadowMaterial({opacity:.46}));
  ground.rotation.x=-Math.PI/2;ground.position.set(center.x,floor,center.z);ground.receiveShadow=true;

  const green=new T.MeshBasicMaterial({color:0x64ef40,transparent:true,opacity:.46,side:T.DoubleSide,depthWrite:false});
  const gates=seq.map((step,i)=>{
    const group=add(new T.Group());group.visible=false;
    for(const cp of step.cps){
      const polys=cp.polys||(cp.poly?[cp.poly]:[]);
      for(const poly of polys){
        const contour=poly.map(([x,y])=>new T.Vector2(x,y));
        const geometry=new T.BufferGeometry().setFromPoints(poly.map(([x,y])=>
          vec(cp.o).addScaledVector(cp.right,x*cp.s).addScaledVector(cp.up,y*cp.s)));
        geometry.setIndex(T.ShapeUtils.triangulateShape(contour,[]).flat());
        group.add(new T.Mesh(geometry,green));
      }
    }
    if(!group.children.length){
      const dot=new T.Mesh(new T.SphereGeometry(span*.018,16,10),green);
      dot.position.copy(point(stops[i]));group.add(dot);
    }
    return group;
  });
  const path=new T.BufferGeometry().setFromPoints(L.pos);
  const line=add(new (L.loop?T.LineLoop:T.Line)(path,new T.LineBasicMaterial({color:0xb6c6d5,transparent:true,opacity:.48,depthWrite:false})));

  // A single camera-facing strip gives a soft halo without a bloom pass.
  const steps=80, strip=new T.BufferGeometry(), indices=[];
  const pos=new T.BufferAttribute(new Float32Array((steps+1)*6),3).setUsage(T.DynamicDrawUsage);
  const uv=new T.BufferAttribute(new Float32Array((steps+1)*4),2);
  for(let j=0;j<=steps;j++){
    const k=j*2;uv.setXY(k,-1,j/steps);uv.setXY(k+1,1,j/steps);
    if(j)indices.push(k-2,k-1,k,k,k-1,k+1);
  }
  strip.setAttribute('position',pos);strip.setAttribute('uv',uv);strip.setIndex(indices);
  const trail=mesh(strip,new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`varying vec2 v;
      void main(){
        float x=abs(v.x);
        float core=1.-smoothstep(.095,.17,x);
        vec3 light=vec3(1.,.53,.45)*core+vec3(.66,.057,.022)*exp(-4.8*x);
        gl_FragColor=vec4(light,smoothstep(0.,.32,v.y)*(1.-smoothstep(.45,1.,x)));
      }`
  }));
  trail.frustumCulled=false;trail.renderOrder=2;
  const arrow=mesh(new T.ConeGeometry(span*.014,span*.038,12),new T.MeshBasicMaterial({color:0xffad98}));
  const tail=Math.min(L.total*.14,span*.68);
  const samples=Array.from({length:steps+1},()=>new V());
  const side=new V(),eye=new V(),dir=new V();
  let active,view='',size='';
  function draw(w,h,angle,tilt,d,next,full){
    const id=[w,h,angle,tilt].join();
    if(size!==w+'x'+h){
      size=w+'x'+h;
      renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
      renderer.setSize(w,h,false);
      camera.aspect=w/h;
    }
    if(view!==id){
      view=id;
      const ct=Math.cos(tilt);
      camera.position.set(Math.sin(angle)*ct,Math.sin(tilt),Math.cos(angle)*ct);
      camera.up.set(-Math.sin(angle)*Math.sin(tilt),ct,-Math.cos(angle)*Math.sin(tilt));
      camera.lookAt(0,0,0);
      const inv=camera.quaternion.clone().invert(), f=Math.tan(camera.fov*Math.PI/360);
      let distance=0;
      const q=new V();
      for(const p of points){
        q.copy(p).sub(center).applyQuaternion(inv);
        distance=Math.max(distance,q.z+1.13*Math.max(Math.abs(q.x)/camera.aspect,Math.abs(q.y))/f);
      }
      camera.position.multiplyScalar(distance+span*.09).add(center);
      camera.far=distance+span*6;camera.updateProjectionMatrix();
    }
    if(active)active.visible=false;
    active=gates[next];active.visible=true;line.visible=full;
    for(let j=0;j<=steps;j++){
      const s=d-(L.loop?tail:Math.min(d,tail))*(1-j/steps);
      samples[j].copy(point(s<0?s+L.total:s));
    }
    for(let j=0;j<=steps;j++){
      const p=samples[j];
      dir.subVectors(samples[Math.min(steps,j+1)],samples[Math.max(0,j-1)]);
      eye.subVectors(camera.position,p);
      side.crossVectors(dir,eye).normalize().multiplyScalar(span*(.008+.027*j/steps));
      pos.setXYZ(2*j,p.x-side.x,p.y-side.y,p.z-side.z);
      pos.setXYZ(2*j+1,p.x+side.x,p.y+side.y,p.z+side.z);
    }
    pos.needsUpdate=true;
    const yaw=data.heading(d);
    dir.set(Math.cos(yaw),0,Math.sin(yaw));
    arrow.position.copy(samples[steps]).addScaledVector(dir,span*.012);
    arrow.quaternion.setFromUnitVectors(axis,dir);
    renderer.render(scene,camera);
  }
  function dispose(){
    const materials=new Set();
    scene.traverse(o=>{
      o.geometry?.dispose();if(o.material)materials.add(o.material);
      if(o.isInstancedMesh)o.dispose();
    });
    materials.forEach(m=>m.dispose());key.shadow.dispose();
    renderer.dispose();renderer.forceContextLoss();
  }
  return {draw,dispose};
}
function rgRouteMount(root,data) {
  const {L,stops,pipes,point}=data, find=q=>root.querySelector(q);
  const cv=find('canvas'),scene=rgRouteScene(cv,data),ctx=scene?null:cv.getContext('2d'),slider=find('input'),play=find('[data-route="play"]');
  let u=0, angle=-.62, tilt=.68, speed=1, moving=false, last=0, frame=0, drag=null, solo=false;
  const count=stops.length-1;
  // Gate stepping uses anchor indices. Playback advances by distance.
  const dist=x=>{const i=Math.max(0,Math.min(count-1,Math.floor(x)));return stops[i]+(stops[i+1]-stops[i])*(x-i)};
  const pts=L.pos, extent=axis=>pts.reduce((a,p)=>[Math.min(a[0],p[axis]),Math.max(a[1],p[axis])],[Infinity,-Infinity]);
  const mid=k=>{const [a,b]=extent(k);return (a+b)/2};
  const cx=mid('x'),cy=mid('y'),cz=mid('z');
  const radius=pts.reduce((r,p)=>Math.max(r,Math.hypot(p.x-cx,p.z-cz)),.4)+.35;
  const height=(extent('y')[1]-extent('y')[0])/2+.5;
  function drawFlat(w,h,i,d){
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
  }
  function draw(){
    const w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;
    const i=Math.min(count-1,Math.floor(u)),d=dist(u);
    if(scene)scene.draw(w,h,angle,tilt,d,(i+1)%data.seq.length,solo);
    else drawFlat(w,h,i,d);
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
  return ()=>{setPlay(false);ob.disconnect();scene?.dispose()};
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
