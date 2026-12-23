function makeSupernova(T,root,world,core,aura){
 const V=(x,y,z)=>new T.Vector3(x,y,z),heart=V(0,8,0),tau=Math.PI*2;
 const pause=document.getElementById('pause');
 const u={time:{value:0},power:{value:0},front:{value:-100},beat:{value:0},
   pull:{value:0},strength:{value:0},outside:{value:0}};
 const shared=`
 #include <clipping_planes_pars_fragment>
 varying vec3 viewP;
 uniform float time,power;
 vec3 spectrum(float h){return .16+.84*pow(.5+.5*cos(6.28318*(h+vec3(0.,.667,.333))),vec3(1.55));}
 float safeView(){
   return smoothstep(3.,12.,length(viewP))*(.035+.965*smoothstep(.16,.58,length(viewP.xy)/max(.01,-viewP.z)));
 }`;
 const opts={transparent:true,depthWrite:false,blending:T.AdditiveBlending,clipping:true,toneMapped:false};
 // A single feathered wave starts beyond the cabin. Head-on and near-lens
 // fragments fade independently, including in the portal cameras.
 const ringPower={value:0};
 const wave=new T.Mesh(new T.SphereGeometry(1,80,48),new T.ShaderMaterial({
   ...opts,side:T.DoubleSide,uniforms:{...u,ringPower},
   vertexShader:`
   #include <clipping_planes_pars_vertex>
   varying vec3 viewP;
   varying vec3 radial;
   void main(){
     vec4 mvPosition=modelViewMatrix*vec4(position,1.);
     #include <clipping_planes_vertex>
     viewP=mvPosition.xyz;radial=position;
     gl_Position=projectionMatrix*mvPosition;
   }`,
   fragmentShader:shared+`
   varying vec3 radial;
   uniform float ringPower;
   void main(){
     #include <clipping_planes_fragment>
     vec3 n=normalize(radial);
     float facing=abs(dot(normalize(viewP),mat3(viewMatrix)*n));
     float rim=exp(-15.*facing*facing);
     float latitude=n.y+.066*sin(5.*n.x+time)+.042*sin(6.*n.z-time*.8);
     float band=abs(latitude);
     float arc=exp(-44.*band)+.34*exp(-36.*abs(band-.083));
     float veil=exp(-26.*abs(latitude-.28*sin(3.*(n.x+n.z)+time*.47)));
     vec3 tint=spectrum(.087*time+.56*n.x+.38*n.z+latitude*.73+facing*.44);
     float brightness=(.88*rim+.74*arc+.29*veil)*ringPower*power;
     gl_FragColor=vec4(tint+.15*rim,brightness*safeView()*(gl_FrontFacing?1.:.35));
   }`
 }));
 wave.material.forceSinglePass=true;
 wave.position.copy(heart);wave.visible=false;root.add(wave);
 // Six outward-facing antennae. Only the hull carries the signal inside.
 const emitters=[];
 for(const side of [-1,1])emitters.push(V(side*29.5,10,18),V(side*14,10.95,16.5),V(side*6.4,6.25,-19));
 const range=p=>Math.min(...emitters.map(a=>a.distanceTo(p)));
 const pos=[],meta=[];
 function point(p,h,type,size){
   pos.push(p.x,p.y,p.z);meta.push(type===0?p.distanceTo(heart):range(p),h,type,size);
 }
 for(const [pathIndex,{pts,mat,r}] of world.paths.entries()){
   if(typeof mat!=='number'||world.paths[pathIndex].drive)continue;
   for(let i=1;i<pts.length;i++){
     const a=V().copy(pts[i-1]),b=pts[i],n=Math.ceil(a.distanceTo(b)/.16);
     for(let j=0;j<n;j++)point(a.clone().lerp(b,j/n),mat/8,pathIndex<world.shipPaths?0:1,.35+r*3);
   }
 }
 for(const {name,c,r} of world.planets){
   if(name!=='Earth'&&name!=='Jupiter')continue;
   for(let i=0;i<720;i++){
     const a=tau*i/240,storm=name==='Jupiter';
     const lat=storm?.23*Math.sin(a*3)+.045*Math.sin(67*a)+.45*(Math.floor(i/240)-1):
       .82+.09*Math.sin(a*6)+.05*Math.floor(i/240);
     const d=(r+.12)*Math.cos(lat);
     point(V(c.x+d*Math.cos(a),c.y+(r+.12)*Math.sin(lat),c.z+d*Math.sin(a)),storm?.61:.39+.08*Math.sin(a),1,.32);
   }
 }
 for(const o of world.objs)for(const v of o.vis)if(v.shape==='asteroid'&&v.r>.46){
   for(let i=0;i<38;i++){
     const a=tau*i/38,y=.22*Math.sin(5*a+v.seed),x=Math.sqrt(1-y*y)*Math.cos(a);
     const p=V(v.r*x+v.span*Math.tanh(3*x),y*v.r,v.r*Math.sin(a));
     point(p.applyAxisAngle(V(1,0,0),v.seed).applyAxisAngle(V(0,1,0),v.angle).add(v.c),.47+.2*Math.sin(v.seed),1,.25);
   }
 }
 // Broken aurora crests travel away from the wings, engine rims and bow.
 emitters.forEach((a,i)=>{
   const heading=[1.58,.23,2.81][i%3]*Math.sign(a.x);
   for(let j=0;j<360;j++){
     const v=j/359,angle=heading+(v-.5)*1.22;
     pos.push(a.x,a.y,a.z);
     meta.push(angle,v,2+i,.52);
   }
 });

 const geo=new T.BufferGeometry();
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('meta',new T.Float32BufferAttribute(meta,4));
 const lights=new T.Points(geo,new T.ShaderMaterial({...opts,uniforms:u,
 vertexShader:`
 #include <clipping_planes_pars_vertex>
 attribute vec4 meta;
 uniform float front,beat,pull,time,strength,outside;
 varying vec3 viewP;
 varying vec3 spark;
 void main(){
   vec3 p=position;
   float d=meta.x;
   float glow=0.;
   float hue=meta.y+time*.038;
   if(meta.z<.5){
     float path=d*.23+position.y*.13;
     float flow=.5+.5*cos(path-time*2.3);
     float inward=.5+.5*cos(path+time*3.);
     float handoff=1.-smoothstep(4.,14.,abs((front+19.2)*1.42-d));
     glow=.035*beat*flow+.08*pull*inward+.09*strength*handoff;
     hue+=.09*flow;
   }else if(meta.z<1.5){
     float age=front-d;
     glow=strength*smoothstep(-5.,2.,age)*exp(-.045*max(0.,age));
     hue+=.14*glow;
   }else{
     float v=meta.y;
     float travel=clamp(front,0.,66.);
     float bend=sin(v*10.+meta.z+travel*.14);
     float radius=travel+1.35*bend;
     p+=vec3(sin(d)*radius,bend*(.5+travel*.047),cos(d)*radius);
     float gaps=.55+.45*sin(v*19.+meta.z+time*.65);
     glow=outside*strength*.45*smoothstep(0.,9.,travel)*(1.-smoothstep(23.,66.,travel))
       *sin(3.14159*v)*gaps;
     hue=.27*v+meta.z*.11+time*.045;
   }
   vec4 mvPosition=modelViewMatrix*vec4(p,1.);
   #include <clipping_planes_vertex>
   viewP=mvPosition.xyz;
   spark=vec3(hue,glow,meta.z);
   gl_Position=projectionMatrix*mvPosition;
   gl_PointSize=glow<.015?1.:clamp(meta.w*500./max(1.,-viewP.z),2.,18.);
 }`,fragmentShader:shared+`
 varying vec3 spark;
 void main(){
   #include <clipping_planes_fragment>
   vec2 p=gl_PointCoord-.5;
   float f=pow(max(0.,1.-4.*dot(p,p)),2.);
   gl_FragColor=vec4(spectrum(spark.x),f*spark.y*power*safeView());
 }`}));
 lights.frustumCulled=false;root.add(lights);
 let last=-1,prev=0,avg=.32,lowTime=0,lastKick=-10,lastNova=-100,lastTone=-5;
 let lastBeat=-1,playingTime=0,lastPass=-1,turn=0,breath=0,lastSend=-10,wasPlaying=false;
 const pose=new T.Quaternion();
 const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
 function tone(state,from,to,vol,duration,pan){
   const ctx=state?.ctx;
   if(!state?.playing||ctx?.state!=='running'||!window._master||!vol)return;
   const osc=ctx.createOscillator(),g=ctx.createGain(),at=ctx.currentTime;
   osc.frequency.setValueAtTime(from,at);osc.frequency.exponentialRampToValueAtTime(to,at+duration);
   g.gain.setValueAtTime(0,at);g.gain.linearRampToValueAtTime(vol*state.volume,at+.035);
   g.gain.exponentialRampToValueAtTime(.00001,at+duration);
   osc.connect(g);
   if(ctx.createStereoPanner){const s=ctx.createStereoPanner();s.pan.value=Math.tanh(pan/6);g.connect(s);s.connect(window._master)}
   else g.connect(window._master);
   osc.start(at);osc.stop(at+duration+.01);
 }
 return (t,bands,phase,gain,drone)=>{
   const state=window.shipAudioState?.(),dt=last<0?0:Math.min(.12,Math.max(0,t-last));last=t;
   const p=drone.pos,speed=dist(drone.vel,{x:0,y:0,z:0}),distance=dist(p,heart);
   if(pause&&!pause.classList.contains('hide'))return 1;
   if(drone.q){
     const angle=2*Math.acos(Math.min(1,Math.abs(pose.x*drone.q.x+pose.y*drone.q.y+pose.z*drone.q.z+pose.w*drone.q.w)));
     turn=Math.max(turn*Math.exp(-6*dt),dt?Math.min(1,angle/dt/7):0);
     pose.copy(drone.q);
   }
   const level=gain*(1-.53*Math.min(1,speed/14))*(1-.52*turn);
   u.power.value=level;u.time.value=t;lights.visible=!!gain;
   const lo=bands?.[0]||0;
   const clock=Math.floor(phase),down=clock!==lastBeat;lastBeat=clock;
   const playing=!!state?.playing;
   playingTime=playing?playingTime+dt:0;
   const onset=bands?lo>.32&&lo-prev>.06:playing&&down;
   const kick=onset&&t-lastKick>.27;
   const drop=kick&&lo>Math.max(.53,avg+.14)&&lowTime>.58;
   if(playing&&gain&&playingTime>3&&t-lastNova>90&&(drop||!bands&&playingTime>28&&down&&clock%128===0)){
     lastNova=t;playingTime=0;
   }
   lowTime=lo<Math.max(.29,avg*.69)?lowTime+dt:0;
   avg+=(lo-avg)*Math.min(1,dt*.7);prev+=(lo-prev)*Math.min(1,dt*12);
   if(kick)lastKick=t;
   const age=t-lastNova;
   // Slow two-second inhale and a sustained, eased release. No radial heart geometry.
   const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
   const pull=ease(age/2)*(1-ease((age-2)/1.65));
   const target=playing?.6*(bands?lo:.45)+.4*(.5+.5*Math.cos(phase*Math.PI)):0;
   breath+=(target-breath)*(1-Math.exp(-dt/.32));
   u.beat.value=breath;u.pull.value=pull;
   const outside=ease((Math.hypot(p.x/10,(p.y-8)/7,p.z/15)-1)/.94);
   u.outside.value=outside;
   const major=age<8;
   if(!major&&playing&&(!wasPlaying||down&&clock%8===0&&t-lastSend>2.7||t-lastSend>5.5))lastSend=t;
   wasPlaying=playing;
   const r=major?(age-2.8)*24:(t-lastSend)*19;
   u.front.value=Math.min(180,r);
   u.strength.value=major?.76:.44;
   ringPower.value=(major?.85:.58)*outside*ease(r/9)*(1-ease((r-27)/43));
   wave.visible=level>0&&ringPower.value>.005;
   if(wave.visible)wave.scale.setScalar(17+r);
   const light=gain*(breath*.6+pull*.7);
   core.intensity=17+light*5;
   core.color.setHSL(.52+.085*light,.8,.61);
   aura.material.color.copy(core.color);
   aura.material.opacity=.15+light*.048;
   const receiverDistance=range(p);
   if(level&&playing&&drone.armed){
     if(major&&outside>.5&&r>=receiverDistance&&lastPass!==lastNova&&r-receiverDistance<4){
       lastPass=lastNova;tone(state,145,58,.055*level,.84,-p.x);
     }
     if(t-lastTone>1.35){
       const tower=world.towers.find(({x,h,z})=>dist(p,{x,y:h,z})<9);
       if(tower&&kick){tone(state,660,990,.035*level,.18,tower.x-p.x);lastTone=t}
       else if(distance<12){tone(state,66,55,.052*level*(1-distance/12),1.4,-p.x);lastTone=t}
     }
   }
   return 1+gain*(.05*breath+.115*pull);
 };
}
