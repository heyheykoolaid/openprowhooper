function frequencyScene({T,root,mesh,texture,M,world,glow,neon,basic,vec}){
 const pi=Math.PI,tau=pi*2,V=(x,y,z)=>new T.Vector3(x,y,z);
 const plate=(x,y,z,w,h,d,mat)=>mesh(new T.BoxGeometry(w,h,d),mat,V(x,y,z));
 const holo=(x,y,z,w,h,map,yaw=0)=>{
   const m=mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,toneMapped:false}),V(x,y,z));
   m.rotation.y=yaw;return m;
 };
 const badge=texture(512,128,(g,w,h)=>{
   g.fillStyle='#061021';g.fillRect(0,0,w,h);
   g.fillStyle='#79fbea';g.font='bold 25px monospace';g.fillText('8BiT   /   byTe_me   FM',28,37);
   g.font='bold 42px sans-serif';g.fillStyle='#e4efff';g.fillText('INFINITE FREQUENCY',24,91,462);
   for(let j=0;j<48;j++){g.fillStyle=neon[Math.floor(j/6)];g.fillRect(24+j*9.65,103,8,5)}
 });
 const glyphs=texture(1024,100,g=>{
   // One repeated angular alphabet with an upper notch, spine and lower cuts.
   g.lineWidth=5;g.lineCap='round';g.strokeStyle='#9deaff';
   for(let i=0;i<16;i++){
     const x=i*64+10,k=(i*13+5)%16;
     g.beginPath();g.moveTo(x+22,75);g.lineTo(x+22,23);g.lineTo(x+5,40);
     if(k&1){g.moveTo(x+22,23);g.lineTo(x+40,40);}
     if(k&2){g.moveTo(x+4,52);g.lineTo(x+22,70);g.lineTo(x+40,52);}
     if(k&4){g.moveTo(x,25);g.lineTo(x+10,15);}
     if(k&8){g.moveTo(x+34,15);g.lineTo(x+44,25);}
     g.stroke();
   }
 });
 const track=texture(768,144,()=>{});
 let lastTitle='';
 function paintTitle(){
   const title=window.signalTitle?.()||'Last transmission';
   if(lastTitle===title)return;
   lastTitle=title;
   const g=track.image.getContext('2d');g.clearRect(0,0,768,144);
   g.fillStyle='#070b21';g.fillRect(0,0,768,144);g.font='bold 24px monospace';
   g.fillStyle='#4cfbe7';g.fillText('08   //   LAST TRANSMISSION    •    LIVE',25,38);
   g.font='bold 42px sans-serif';g.fillStyle='#e9eaff';g.fillText(title.slice(0,84),24,103,710);
   for(let i=0;i<8;i++){g.fillStyle=neon[i];g.fillRect(24+90*i,124,86,5);}
   track.needsUpdate=true;
 }
 paintTitle();
 holo(0,6.72,13.92,4.2,.73,track,pi);
 holo(0,4.98,11.857,2.22,.61,badge,pi);
 holo(0,6.15,13.92,4.1,.32,glyphs,pi);
 holo(0,12.06,-10.8,4,.53,badge,pi);
 holo(0,12.06,-10.81,4,.53,badge);
 holo(0,6.95,9.61,2.16,.23,glyphs,pi);
 const decks=[];
 for(const d of [-1,1]){
   holo(14*d,7.84,9,2.64,.25,glyphs,pi);
   const platter=mesh(new T.CylinderGeometry(.265,.27,.034,32),M.prism,V(.63*d,5.525,12.2));
   decks.push(platter);
   const cue=plate(0,0,0,.018,.004,.074,basic(0xbafffa));
   platter.add(cue);cue.position.set(0,.019,-.166);
   const label=mesh(new T.CylinderGeometry(.047,.047,.003,24),M.heart);
   platter.add(label);label.position.set(0,.019,0);
   mesh(new T.TorusGeometry(.22,.011,6,32),basic(d>0?0xf536ac:0x43efe8),platter.position.clone().add(V(0,.021,0))).rotation.x=pi/2;
 }
 const life=livingConsole(T,root,basic,decks);
 const eq=[];
 for(let i=0;i<16;i++){
   eq.push(plate(-1.05+i*.14,5.48,11.707,.092,.15,.018,basic(neon[i>>1])));
 }
 const label=texture(512,160,g=>{
   g.fillStyle='#201311';g.fillRect(0,0,512,160);
   g.fillStyle='#ffc79d';g.font='bold 46px monospace';g.fillText('08 / SIGNAL LOST',20,65,472);
   for(let i=0;i<54;i++)g.fillRect(19+i*8.8,95,3,i%4?16:34);
 });
 holo(-22,22.46,-79.069,1.07,.34,label);
 for(const x of [-22.42,-22.19])mesh(new T.CylinderGeometry(.081,.081,.07,16),M.silver,V(x,22.13,-79.06)).rotation.x=pi/2;
 plate(-21.75,22.14,-79.07,.46,.045,.018,basic(0xff853a));
 // Broad, low-energy haloes at the emitters, never covering a gate.
 for(const d of [-1,1]){
   glow(V(14*d,10.95,16.25),5.9,0x45cfff,.18);
   glow(V(d*4.6,8.4,-5.6),4.5,d===1?0xff44b7:0x443aff,.25);
   for(let i=0;i<5;i++)glow(V(2.74*d,6,10+i*.92),1.3,neon[(i+3)%8],.21);
 }
 for(const [x,y,z] of [[-73,20.7,-41],[-73,15.6,-41],[-73,10.6,-41]])glow(V(x,y,z),12,0xff8435,.09);
 const relic=texture(768,120,g=>{
   g.fillStyle='#1d111e';g.fillRect(0,0,768,120);
   g.fillStyle='#ffb852';g.font='bold 37px monospace';g.fillText('01  /  ORIGINAL BROADCAST ARRAY',24,53,714);
   g.font='23px monospace';g.fillText('OFFLINE   //   UPLINK TRANSFERRED TO 08',26,93);
 });
 holo(-73,19.98,-32.16,4.1,.57,relic);
 holo(-73,14.96,-32.16,4.1,.46,glyphs);
 for(let i=0;i<6;i++){
   const a=i*pi/3;
   glow(V(1.43*Math.sin(a),11.94,1.43*Math.cos(a)),1.24,neon[i],.22);
   glow(V(1.43*Math.sin(a),2.34,1.43*Math.cos(a)),1.32,neon[7-i],.22);
 }
 for(const p of world.planets){
   if(p.name==='Sun'||p.name==='Moon'||p.name==='Mercury')continue;
   const tint=new T.Color(({Mars:0xe76532,Saturn:0xffb456,Jupiter:0xff9a63,Venus:0xe49b48})[p.name]||0x57bfff);
   const mat=new T.ShaderMaterial({
     transparent:true,depthWrite:false,side:T.BackSide,blending:T.AdditiveBlending,clipping:true,
     uniforms:{tint:{value:tint}},
     vertexShader:`
       #include <clipping_planes_pars_vertex>
       varying float rim;
       void main(){
         vec4 mvPosition=modelViewMatrix*vec4(position,1.);
         gl_Position=projectionMatrix*mvPosition;
         #include <clipping_planes_vertex>
         rim=abs(dot(normalMatrix*normal,normalize(mvPosition.xyz)));
       }`,
     fragmentShader:`
       #include <clipping_planes_pars_fragment>
       varying float rim;uniform vec3 tint;
       void main(){
         #include <clipping_planes_fragment>
         gl_FragColor=vec4(tint,.49*smoothstep(.03,.35,rim));
       }`
   });
   mesh(new T.SphereGeometry(1.065*p.r,64,32),mat,vec(p.c));
 }
 // No persistent floor. A local field of dots only appears near a physical boundary.
 const points=[];
 for(let i=-14;i<=14;i++)for(let j=-14;j<=14;j++)if(i*i+j*j<201)points.push(i*.8,0,j*.8);
 const marks=new T.BufferGeometry();marks.setAttribute('position',new T.Float32BufferAttribute(points,3));
 const edges=[];
 for(const [axis,limit] of [['y',0],['y',world.ceiling],['x',world.edges.x[0]],['x',world.edges.x[1]],['z',world.edges.z[0]],['z',world.edges.z[1]]]){
   const grid=new T.Points(marks,new T.PointsMaterial({color:0x85c6ff,size:.043,transparent:true,depthWrite:false}));
   if(axis==='x')grid.rotation.z=pi/2;
   if(axis==='z')grid.rotation.x=pi/2;
   root.add(grid);edges.push({grid,axis,limit});
 }
 // The distant carrier and constellation are scenery only.
 const carrier=new T.Group();root.add(carrier);
 for(const [x,y,z,l,h,w] of [[0,0,0,39,2,4],[3,1.4,0,24,2,3],[-6,2.8,0,3,4,3],[2,-1.9,0,25,1.4,2],[0,0,6,24,.9,3],[0,0,-6,24,.9,3],[0,0,0,12,.8,16]]){
   const panel=new T.Mesh(new T.OctahedronGeometry(1),M.alloy);panel.scale.set(l,h,w);panel.position.set(x,y,z);carrier.add(panel);
 }
 for(let i=0;i<12;i++){
   const lamp=new T.Mesh(new T.BoxGeometry(1,.17,.24),basic(i%4?0x50afdb:0xffb380));lamp.position.set(i*2-12,.24,3.9-Math.abs(i-6)*.19);carrier.add(lamp);
 }
 const skyDots=[];
 for(const x of [-1,1])for(const y of [-1,1])for(let j=0;j<10;j++){
   const a=j*tau/10;
   skyDots.push(-85+9*x+7.6*Math.cos(a),87+9*y+7.6*Math.sin(a),-126);
 }
 const stars=new T.BufferGeometry();stars.setAttribute('position',new T.Float32BufferAttribute(skyDots,3));
 root.add(new T.Points(stars,new T.PointsMaterial({size:.91,color:0xb6faff})));
 return (t,p,gain,bands,reaction)=>{
   paintTitle();life(t,gain,bands,p,reaction);
   eq.forEach((b,i)=>{
     const level=bands?.[i%4]??(.34+.22*Math.sin(t*3+i*1.23));
     b.scale.y=.25+gain*level*2.2;b.position.y=5.44+.075*b.scale.y;
   });
   for(const {axis,limit,grid} of edges){
     const d=Math.abs(p[axis]-limit);
     grid.visible=d<5.5;
     if(grid.visible){grid.position.set(Math.round(p.x/.8)*.8,Math.round(p.y/.8)*.8,Math.round(p.z/.8)*.8);grid.position[axis]=limit;grid.material.opacity=.44*(1-d/5.5);}
   }
   carrier.position.set(114*Math.sin(t*.014),59+5*Math.cos(.028*t),-156);
   carrier.rotation.y=.16*Math.cos(.014*t);
 };
}
