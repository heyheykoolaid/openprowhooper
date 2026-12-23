function makeBroadcast(T,root,world,reaction={}){
 const V=(x,y,z)=>new T.Vector3(x,y,z),tau=Math.PI*2;
 const labels=['Off','Quiet','Subtle'],strengths=[0,.37,.76];
 const btn=document.getElementById('shipSignal');
 let setting=2;
 try{const pref=localStorage.getItem('opw.mothership.signal');if(['0','1','2'].includes(pref))setting=+pref;}catch{}
 function label(){btn.textContent='Music FX · '+labels[setting];}
 label();
 btn.onclick=e=>{
   e.stopPropagation();setting=(setting+2)%3;label();
   try{localStorage.setItem('opw.mothership.signal',String(setting));}catch{}
 };
 const pos=[],info=[],add=(p,d,hue,type,seed)=>{pos.push(p.x,p.y,p.z);info.push(d,hue,type,seed)};
 // Distance in metres, including the path up to each branch. The wormhole costs zero metres.
 function route(points,hue,start=0,kind=0){
   const path=new T.CatmullRomCurve3(points.map(p=>Array.isArray(p)?V(...p):V(p.x,p.y,p.z)));
   const length=path.getLength(),count=Math.ceil(length/(kind===2?.105:.16));
   for(let i=0;i<=count;i++){
     const t=i/count,p=path.getPointAt(t);
     add(p,start+t*length,hue,kind,i%13/13);
     if(!kind&&i%2===0){
       const a=t*length*.35;
       const w=.54*Math.sin(t*Math.PI);
       add(p.clone().add(V(w*Math.cos(a),w*Math.sin(a),w*.65*Math.cos(a))),start+t*length,hue+.065,0,.93);
     }
   }
   return start+length;
 }
 const crown=[0,15.8,0],sat=[12,16,-35],relay=world.relays;
 const reach=route([crown,[2,22,-12],[10,20,-20],[12,16,-26.6]],.52);
 const satEnd=reach+8.4*Math.PI/2;
 const ringPoint=(a,r)=>V(sat[0]+r*Math.cos(a)*Math.cos(-.32),sat[1]+r*Math.cos(a)*Math.sin(-.32),sat[2]+r*Math.sin(a));
 // Link the sunward edge of the inner ring to the upper lip of the east portal.
 const jump=route([ringPoint(0,8.4),[30,18,-30],[36,23,-14],[40,24,-4],[46,23.75,0]],.87,satEnd);
 const home=route([[-46,23.75,0],[-39,24,0],[-30,21,-9],[-28,20,-18],relay[0]],.48,jump);
 route([relay[0],[-47,28,-40],[-61,25,-42],[-69,20.5,-41]],.62,home);
 route([relay[0],[-23,31,-46],[-9,22,-68],relay[1]],.75,home);
 route([relay[1],[21,21,-68],[24,16,-54],ringPoint(-Math.PI/2,12.9)],.08,home+57);
 const spine=route([[0,13,12],[-1,21,29],[1,24,51],[-6,39,86]],.44);
 route([[-6,39,86],[-17,37,80],[-24,29,78],[-29,23,57],[-22,23,34]],.77,spine);
 route([[-6,39,86],[5,32,86],[12,23,79],[25,26,59],[36,19,24]],.94,spine);
 route([[36,19,24],[52,23,24],[68,21,29],[73,14,36]],.12,spine+75);
 for(const [i,r] of [8.4,12.9].entries()){
   for(let n=0;n<440;n++){
     const a=tau*n/440;
     add(ringPoint(Math.PI/2-a,r+.22),reach+i*6+r*a,.08+i*.09,1,n/440);
   }
 }
 for(let i=-8;i<=8;i+=2){
   const a=i*.285;
   route(Array.from({length:12},(_,j)=>{
     const t=j/11,r=8.3+1.23*Math.sin(Math.PI*t);
     return [Math.sin(a)*r,12.52-t*10.6,Math.cos(a)*r];
   }),.56+i*.042,0,2);
 }
 for(const [index,p] of relay.entries()){
   // Fixed miniature alien marquees on both sides of the relay.
   for(const side of [-1,1])['0100010','0010100','0111110','1101011','1111111','0100010','1010101'].forEach((s,j)=>{
     [...s].forEach((v,i)=>{if(v==='1')add(V(p.x+(i-3)*.172,p.y+(3-j)*.172,p.z+side*.56),0,.1*j,7,0)});
   });
   for(let i=0;i<72;i++)add(V(p.x,p.y,p.z),i*2.399,.52+index*.33,3,(i*19%71)/71);
 }
 for(let j=0;j<150;j++)add(V(Math.cos(j*tau/150),.26*Math.sin(2*j*tau/150),Math.sin(j*tau/150)),0,.5,5,0);
 const geo=new T.BufferGeometry();
 const start=pos.length/3,tail=100;
 const coords=new T.Float32BufferAttribute(pos.concat(Array(tail*3).fill(0)),3);
 geo.setAttribute('position',coords);
 for(let j=0;j<tail;j++)info.push(j/tail,.83,6,0);
 geo.setAttribute('info',new T.Float32BufferAttribute(info,4));
 const uniforms={};
 for(const [key,value] of Object.entries({travel:0,level:0,boost:0,radio:0,burst:10,kick:10,matty:10,clean:10,trail:10,celebrate:10,impact:V(0,0,0),sound:new T.Vector4(),tone:0}))
   uniforms[key]={value};
 uniforms.fronts={value:new Float32Array(8).fill(-1000)};
 const mat=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,clipping:true,uniforms,
   vertexShader:`
   #include <clipping_planes_pars_vertex>
   attribute vec4 info;
   uniform float travel,level,boost,radio,burst,kick,matty,clean,trail,celebrate,tone;
   uniform vec3 impact;
   uniform vec4 sound;
   uniform float fronts[8];
   varying vec4 paint;
   void main(){
     vec3 p=position;
     float d=info.x,h=info.y,k=info.z,s=info.w;
     float alpha=0.,size=.11;
     float packet=.46*exp(-.42*pow(abs(mod(travel-d+17.,34.)-17.),2.));
     if(k<1.5)for(int i=0;i<8;i++){
       float gap=fronts[i]-d;
       packet=max(packet,1.-smoothstep(0.,3.4,abs(gap)));
     }
     float chorus=exp(-.014*pow(abs(length(p)-celebrate*42.),2.));
     if(k<.5){
       float data=step(.66,s)*(.16+.32*sound.w);
       float fast=pow(max(0.,cos((d-travel*1.75)*1.22)),8.);
       alpha=.14+data*.42+packet*(.63+.24*radio)+fast*sound.w*.33;
       size=.083+packet*.139+data*.068;h+=.035*sin(d*.22);
     }else if(k<1.5){
       float chase=exp(-.011*pow(abs(s*64.-matty*69.),2.));
       alpha=.16+.57*packet+.97*chase;size=.17+.15*chase;
       h+=tone+s*.34;
     }else if(k<2.5){
       alpha=.065+.22*exp(-.10*pow(abs(kick*20.-d),2.));size=.1;
     }else if(k<3.5){
       p+=vec3(cos(d),sin(d),sin(d*2.3))*(1.3+burst*(2.+s*3.));
       alpha=.83*(1.-smoothstep(.0,1.15,burst));size=.105;
     }else if(k<5.5){
       p=impact+p*(.65+clean*6.);
       alpha=.76*(1.-smoothstep(.05,1.35,clean));size=.125;
     }else if(k<6.5){
       alpha=.7*(1.-smoothstep(.15,2.2,trail));size=.105;h+=d*.45;
     }else {alpha=1.;size=.135;}
     if(k<1.5){alpha+=chorus*.32;h+=chorus*(.2+d*.015);}
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <clipping_planes_vertex>
     float dist=length(mvPosition.xyz);
     float aim=length(gl_Position.xy)/max(.01,gl_Position.w);
     float fade=smoothstep(3.2,12.,dist)*(.22+.78*smoothstep(.07,.55,aim));
     if(k==7.)fade=smoothstep(.6,2.,dist);
     float px=clamp(535.*size/max(1.,dist),1.2,6.);
     gl_PointSize=px;
     vec3 tint=.53+.47*cos(6.28318*(h+vec3(0.,.6667,.3333)));
     paint=vec4(tint,clamp(alpha*(1.+boost*.25)*level*fade,0.,.85));
   }`,
   fragmentShader:`
   #include <clipping_planes_pars_fragment>
   varying vec4 paint;
   void main(){
     #include <clipping_planes_fragment>
     gl_FragColor=paint;
   }`
 });
 const pixels=new T.Points(geo,mat);pixels.frustumCulled=false;root.add(pixels);
 const u=uniforms,history=[];
 let last=0,prior=[0,0,0,0],lastDrop=-30,quiet=0,sampleAt=0,slot=0,sent=-10;
 const set=(k,v)=>u[k].value=v;
 let lastCheer=-10,lastNod=-10;
 window.shipTrick=(name,obstacle,n,p)=>{
   if(!setting)return;
   const big=n>=6&&last-lastCheer>=5;
   if(big||last-lastNod>1.35&&last-lastCheer>4.25){
     lastNod=last;
     if(big)lastCheer=last;
     reaction.count=n;
     reaction.scale=big?1:n>=3?.62:.29;
     reaction.start=last;
   }
   const o=world.objs.find(o=>obstacle&&o.name===obstacle);
   const a=o?.obstacle;
   u.impact.value.copy(a?V(a.a.x,a.a.y,a.a.z).lerp(a.b,.5):o?.gap?.c||p);
   set('clean',0);
   if(/matty/i.test(name)&&(/Saturn/i.test(obstacle||'')||Math.hypot(p.x-12,p.y-16,p.z+35)<16))set('matty',0);
   if(/power\s*loop/i.test(name)&&history.length>8){
     for(let j=0;j<tail;j++){
       const q=history[Math.floor(j*(history.length-1)/(tail-1))];coords.setXYZ(start+j,q.x,q.y,q.z);
     }
     coords.needsUpdate=true;set('trail',0);
   }
   if(big)set('celebrate',0);
 };
 return (t,bands,phase,p,speed,n)=>{
   const dt=Math.max(0,Math.min(.1,t-last));last=t;
   const gain=strengths[setting];pixels.visible=!!gain;
   const age=t-(reaction.start??-20),major=reaction.scale===1;
   const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
   reaction.age=major&&gain?age:20;
   reaction.joy=gain?(reaction.scale||0)*ease(age/.22)*(1-ease((age-(major?1.65:.46))/(major?1:.5))):0;
   if(!gain){history.length=0;u.fronts.value.fill(-1000);return 0}
   if(t-sampleAt>.022){
     sampleAt=t;
     if(history.length&&history.at(-1).distanceTo(p)>8)history.length=0;
     history.push(V(p.x,p.y,p.z));if(history.length>tail)history.shift();
   }
   const data=bands||[.16,.12,.1,.12],bass=data[0],rise=bass-prior[0];
   for(const key of ['burst','kick','matty','clean','trail','celebrate'])set(key,Math.min(10,u[key].value+dt));
   if(bands&&bass>.42&&rise>.075&&u.kick.value>.29){
     set('kick',0);
     if(t-sent>1.35){u.fronts.value[slot++%8]=0;sent=t;}
     set('radio',bass);
     if(quiet>.75&&bass>.69&&t-lastDrop>9){lastDrop=t;set('celebrate',0)}
   }
   quiet=bass<.31?quiet+dt:Math.max(0,quiet-dt*6);
   if(bands&&data[1]>.32&&data[1]-prior[1]>.075&&u.burst.value>.8)set('burst',0);
   prior=prior.map((v,i)=>v+(data[i]-v)*Math.min(1,dt*10));
   u.sound.value.fromArray(prior);set('tone',(u.tone.value+dt*prior[2]*.17)%1);
   set('boost',Math.min(1,n/5));
   const step=dt*(7+prior[3]*15+bass*9+Math.min(n,6)*.48);
   for(let i=0;i<8;i++)if(u.fronts.value[i]>=0)u.fronts.value[i]+=step;
   set('travel',(u.travel.value+step)%3400);
   set('level',gain*(1-.48*Math.min(1,speed/13)));
   return gain;
 };
}
