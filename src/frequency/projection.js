// Project the actual booth head above the dorsal transmitter. No physics primitives.
function makeProjection(T,root,groups,head,finishes){
 const [shell,lip,glass,smile,jaw,blood,seam,ice]=finishes;
 const pos=[],normal=[],uv=[],kind=[],idx=[];
 for(const [m,list] of groups){
   const id=m===shell?1:m===lip?2:m===glass?3:m===smile?4:m===jaw?5:
     m===blood||m===seam||m===ice?6:0;
   for(const g of list){
     if(g.userData.rig!==head)continue;
     const base=kind.length,a=g.attributes;
     for(let j=0;j<a.position.count;j++){
       pos.push(a.position.getX(j),a.position.getY(j)-6,a.position.getZ(j)-12.91);
       normal.push(a.normal.getX(j),a.normal.getY(j),a.normal.getZ(j));
       uv.push(a.uv.getX(j),a.uv.getY(j));
       kind.push(id);
     }
     if(g.index){for(const i of g.index.array)idx.push(base+i)}
     else for(let j=0;j<a.position.count;j++)idx.push(base+j);
   }
 }
 const geo=new T.BufferGeometry();
 for(const [key,data,size] of [['position',pos,3],['normal',normal,3],['uv',uv,2],['kind',kind,1]])
   geo.setAttribute(key,new T.Float32BufferAttribute(data,size));
 geo.setIndex(idx);
 const digits=document.createElement('canvas');
 digits.width=256;digits.height=128;
 const ctx=digits.getContext('2d'),screen=new T.CanvasTexture(digits);
 const u={age:{value:0},strength:{value:0},meter:{value:0},displayMap:{value:screen}};
 const vertexShader=`
   #include <clipping_planes_pars_vertex>
   attribute float kind;
   uniform float age;
   varying vec3 viewP,N;
   varying vec2 st;
   varying float band,h;
   void main(){
     band=kind;st=uv;
     vec3 p=position;
     if(kind>3.5&&kind<5.5){
       float edge=min(1.,abs(p.x)*10.);
       float grin=smoothstep(.25,1.05,age);
       p.x*=1.+.41*grin;
       p.y+=grin*(.03*edge*edge-.006);
       p.z+=grin*.012*edge*edge;
     }
     vec4 mvPosition=modelViewMatrix*vec4(p,1.);
     #include <clipping_planes_vertex>
     h=(modelMatrix*vec4(p,1.)).y-32.;
     viewP=mvPosition.xyz;N=normalMatrix*normal;
     gl_Position=projectionMatrix*mvPosition;
   }`;
 const fragmentShader=`
   #include <clipping_planes_pars_fragment>
   uniform float age,strength,meter;
   uniform sampler2D displayMap;
   varying vec3 viewP,N;
   varying vec2 st;
   varying float band,h;
   void main(){
     #include <clipping_planes_fragment>
     float line=-11.+23.*smoothstep(.08,.86,age);
     if(h>line)discard;
     vec3 n=normalize(N);
     float rim=pow(1.-clamp(dot(n,normalize(-viewP)),0.,1.),2.);
     float scan=.5+.5*cos(17.*h-age*5.);
     float light=.52+.48*dot(n,normalize(vec3(-.5,.85,.55)));
     vec3 color=vec3(.024,.056,.18);
     float opacity=.86;
     if(band>.5&&band<2.5){
       color=mix(vec3(.29,.12,.93),vec3(.04,.94,1.),smoothstep(-7.,6.,h))*(.54+.49*light);
       if(band>1.5)color*=.54;
       opacity=.56+.18*scan;
     }else if(abs(band-3.)<.4){
       vec2 q=vec2((fract(st.x*2.)-.5)*1.68,(st.y-.5)*1.65);
       if(st.x<.5){
         float txt=texture2D(displayMap,clamp(q+vec2(.5),0.,1.)).a;
         color+=vec3(.43,1.,.93)*txt;
       }else{
         float b=floor(q.x*10.+.5);
         float height=.06+(.08+.115*meter)*(.5+.5*cos(b*1.46-age*7.));
         if(abs(b)<4.&&abs(q.y)<height&&abs(q.x*10.-b)<.37)
           color+=mix(vec3(.16,1.,.91),vec3(1.,.25,.88),.5+.14*b);
       }
       opacity=.97;
     }else if(abs(band-4.)<.4){
       color=.5+.5*cos(6.28318*(st.x*.86+vec3(0.,.667,.333)));
       color=color*color*1.35+.065;
       opacity=1.;
     }else if(band>5.5)color=vec3(.48,1.,1.);
     color+=vec3(.22,.85,1.)*(rim*.86+.42*exp(-abs(h-line)*3.));
     color*=.87+.13*scan;
     gl_FragColor=vec4(color,opacity*strength);
   }`;
 const group=new T.Group();group.name='8BiT projection';group.visible=false;root.add(group);
 const bust=new T.Group();group.add(bust);bust.scale.setScalar(24);
 // A depth pass keeps the rear plates from showing through the eyes.
 const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,clipping:true,transparent:true,toneMapped:false});
 const depth=new T.Mesh(geo,material);depth.material.colorWrite=false;depth.renderOrder=90;
 const face=new T.Mesh(geo,new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,clipping:true,transparent:true,toneMapped:false,depthWrite:false,depthFunc:T.EqualDepth}));
 face.renderOrder=91;bust.add(depth,face);
 const cone=new T.Mesh(new T.CylinderGeometry(7.1,1.2,10,64,1,true),new T.ShaderMaterial({
   uniforms:u,transparent:true,depthWrite:false,clipping:true,blending:T.AdditiveBlending,side:T.DoubleSide,
   vertexShader:`
   #include <clipping_planes_pars_vertex>
   varying vec2 st;
   void main(){
     vec4 mvPosition=modelViewMatrix*vec4(position,1.);
     #include <clipping_planes_vertex>
     st=uv;gl_Position=projectionMatrix*mvPosition;
   }`,
   fragmentShader:`
   #include <clipping_planes_pars_fragment>
   uniform float age,strength;
   varying vec2 st;
   void main(){
     #include <clipping_planes_fragment>
     float rays=pow(.5+.5*cos(st.x*113.097+age*.65),9.);
     float ripple=pow(.5+.5*cos(st.y*25.-age*8.),16.);
     gl_FragColor=vec4(mix(vec3(.44,.1,1.),vec3(.06,1.,.95),st.y),
       strength*(.055+.16*rays+.085*ripple)*(1.-smoothstep(.55,1.,st.y)));
   }`}));
 cone.position.set(0,20.6,0);cone.material.forceSinglePass=true;group.add(cone);
 const target=new T.Quaternion(),angles=new T.Euler(0,0,0,'YXZ');
 let count=0;
 const ease=x=>{x=Math.min(1,Math.max(0,x));return x*x*(3-2*x)};
 return (reaction,p,gain,phase,dt)=>{
   const age=reaction?.age??20;
   const distance=Math.hypot(p.x,p.y-32,p.z);
   const fade=ease(age/.44)*(1-ease((age-3.28)/.95))*ease((distance-13)/13)*(reaction?.count===-1?1:
     ease((Math.hypot(p.x,p.y-8,p.z)-12)/9));
   const active=group.visible;
   group.visible=gain*fade>.005;
   if(!group.visible)return;
   if(count!==reaction.count){
     count=reaction.count;
     ctx.clearRect(0,0,256,128);ctx.fillStyle='white';ctx.textAlign='center';ctx.textBaseline='middle';
     ctx.font='900 106px monospace';ctx.fillText(count===-1?'SKILL ISSUE':count+'×',128,65,232);screen.needsUpdate=true;
   }
   u.age.value=age;u.strength.value=Math.min(1,1.22*gain)*fade;
   u.meter.value=.5+.5*Math.cos(phase*Math.PI*2);
   bust.position.set(0,32+.29*Math.sin(age*3.),0);
   const nod=count===-1?0:-.21*Math.sin((age-.78)*6.)*ease((age-.78)/.22)*(1-ease((age-1.27)/.63));
   angles.set(Math.atan2(p.y-32,Math.hypot(p.x,p.z))+nod,Math.atan2(-p.x,-p.z)+(count===-1?.55*Math.sin(age*9):0),.058*Math.sin(phase*Math.PI),'YXZ');
   target.setFromEuler(angles);
   if(active)bust.quaternion.slerp(target,1-Math.exp(-dt*10));else bust.quaternion.copy(target);
 };
}
