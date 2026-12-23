// Cut a material's scenery into nearby blocks so the renderer can skip the ones off camera. The blocks share one set of
// vertices, and every triangle is still drawn by exactly one block. `pad` covers parts that move in the shader.
function splitBatch(T,g,pad,most=20000){
 const p=g.attributes.position.array,idx=g.index.array,n=idx.length/3,mid=[0,1,2].map(()=>new Float32Array(n)),blocks=[];
 for(let t=0;t<n;t++)for(let k=0;k<3;k++)mid[k][t]=(p[3*idx[3*t]+k]+p[3*idx[3*t+1]+k]+p[3*idx[3*t+2]+k])/3;
 const cut=list=>{
   if(list.length<=most)return blocks.push(list);
   let axis=0,widest=-1;
   for(let k=0;k<3;k++){
     let lo=Infinity,hi=-Infinity;
     for(const t of list){lo=Math.min(lo,mid[k][t]);hi=Math.max(hi,mid[k][t]);}
     if(hi-lo>widest){widest=hi-lo;axis=k;}
   }
   const sorted=Float32Array.from(list,t=>mid[axis][t]).sort(),at=sorted[list.length>>1];
   const a=list.filter(t=>mid[axis][t]<at),b=list.filter(t=>mid[axis][t]>=at);
   if(!a.length||!b.length)return blocks.push(list);
   cut(a);cut(b);
 };
 cut(Array.from({length:n},(_,t)=>t));
 const order=new Uint32Array(idx.length);let o=0;
 const ranges=blocks.map(list=>{
   const start=o,box=new T.Box3(),v=new T.Vector3(),s=new T.Sphere();
   for(const t of list)for(let k=0;k<3;k++){const i=order[o++]=idx[3*t+k];box.expandByPoint(v.fromArray(p,3*i));}
   box.getCenter(s.center);
   for(let i=start;i<o;i++)s.radius=Math.max(s.radius,s.center.distanceTo(v.fromArray(p,3*order[i])));
   s.radius+=pad;return {start,count:o-start,sphere:s};
 });
 const index=new T.BufferAttribute(order,1);
 return ranges.map(({start,count,sphere})=>{
   const part=new T.BufferGeometry();
   for(const [name,a] of Object.entries(g.attributes))part.setAttribute(name,a);
   part.setIndex(index);part.setDrawRange(start,count);part.boundingSphere=sphere;return part;
 });
}
function drawMothership(){
 const T=THREE,vec=p=>new T.Vector3(p.x,p.y,p.z),root=playRoot,pi=Math.PI;
 scene.fog=null;
 const neon=['#ff1749','#ff8310','#fff339','#5fff21','#00ffce','#168eff','#9345ff','#ff29c9'];
 const basic=color=>new T.MeshBasicMaterial({color,toneMapped:false});
 const metal=(color,metalness=.66,roughness=.27)=>new T.MeshStandardMaterial({color,metalness,roughness});
 const M={pearl:metal(0xd4dfed,.48,.25),glass:metal(0x124a86,.74,.13),ice:metal(0x90d8ff,.21,.5),deck:metal(0x41405a),slate:metal(0x302e4c),silver:metal(0xa9aecd,.87,.19),alloy:metal(0x676986),gold:metal(0xfebb75,.46),heart:metal(0x181132,.86,.12),rock:metal(0x786979,.18,.8)};
 const mesh=(geo,mat,p)=>{const m=new T.Mesh(geo,mat);if(p)m.position.copy(p);root.add(m);return m};
 const colors=neon.map(c=>new T.Color(c));
 M.prism=new T.MeshPhysicalMaterial({color:0x779daa,metalness:.66,roughness:.25,iridescence:1,iridescenceIOR:1.65,clearcoat:.45});
 M.pearl.color.set(0x8194b0);
 M.silver.color.set(0x7882a0);
 M.rust=metal(0x9e4d34,.42,.72);
 for(const [key,color] of Object.entries({basalt:0x544d60,shale:0x847782,nickel:0x9d8274,frost:0xa1b7cb}))
   M[key]=metal(color,.08,.96);
 colors.forEach((c,i)=>M[i]=basic(c));
 let seed=2819;
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 const texture=(w,h,paint)=>{
   const c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'),w,h);
   const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;return tex;
 };
 const sheen={value:new T.Vector2()};
 finishSurfaces(T,texture,M,sheen);
 const env=texture(1024,512,(g,w,h)=>{
   g.fillStyle='#17152f';g.fillRect(0,0,w,h);
   for(let i=0;i<18;i++){
     g.fillStyle=neon[i%8];g.fillRect(i*58,88,12,328);
     g.fillStyle='#f3f5ff';g.fillRect(i*58+22,160,6,140);
   }
   for(const y of [96,196,332,408]){g.fillStyle='#fff';g.fillRect(0,y,1024,12)}
 });
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;
 const sky=texture(4096,2048,(g,w,h)=>{
   g.fillStyle='#040418';g.fillRect(0,0,w,h);
   for(let i=0;i<300;i++){
     const x=rand()*w,y=h*(.52+.12*Math.sin(x*.003)+.18*(rand()-.5)),r=35+rand()*230;
     const b=g.createRadialGradient(x,y,0,x,y,r);
     b.addColorStop(0,i%2?'#8723be16':'#1f81fe13');b.addColorStop(1,'#00000000');g.fillStyle=b;g.fillRect(x-r,y-r,2*r,2*r);
   }
   // Layer value noise at multiple scales along an asymmetric luminous filament.
   const cloud=document.createElement('canvas');cloud.width=1024;cloud.height=512;
   const ctx=cloud.getContext('2d'),pixels=ctx.createImageData(1024,512);
   const lut=Float32Array.from({length:65536},()=>rand());
   const noise=(x,y)=>{
     const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j;
     const k=(a,b)=>lut[(a&255)+((b&255)<<8)];
     return (1-v)*((1-u)*k(i,j)+u*k(i+1,j))+v*((1-u)*k(i,j+1)+u*k(i+1,j+1));
   };
   for(let x=0;x<1024;x++)for(let y=80;y<395;y++){
     let f=0;
     for(let s=1;s<=64;s*=2)f+=(noise(x*s/58,y*s/45)-.5)/s**.62;
     const d=(y-214-61*Math.sin(x*.012)-52*f)/34;
     const strength=Math.exp(-d*d-.000023*(x-695)**2)*Math.min(1,Math.abs(f+.15)*1.7);
     const i=(y*1024+x)*4,t=.5+.5*Math.sin(.017*x+f*2);
     pixels.data.set([45+175*t,165-107*t,255,Math.floor(175*strength)],i);
   }
   ctx.putImageData(pixels,0,0);g.drawImage(cloud,0,0,w,h);
   for(let i=0;i<18000;i++){
     const x=rand()*w,y=rand()*h,s=.4+rand()**8*2.7;
     g.fillStyle=i%4?'#c5dbff':'#ffe5ca';g.fillRect(x,y,s,s);
     if(s>2.95){g.fillRect(x-4,y+1,11,1);g.fillRect(x+1,y-4,1,11)}
   }
   // Distant eclipse baked into the sky, beyond the playable system.
   g.save();g.translate(3390,805);g.scale(1.06,1);
   const corona=g.createRadialGradient(0,0,101,0,0,205);
   for(const [p,c] of [[0,'#d5ffff'],[.04,'#50dfff'],[.19,'#387bdf88'],[1,'#232eff00']])corona.addColorStop(p,c);
   g.fillStyle=corona;g.fillRect(-210,-210,420,420);
   const shadow=g.createRadialGradient(9,9,65,9,9,121);
   shadow.addColorStop(0,'#050418');shadow.addColorStop(.77,'#0e1735');shadow.addColorStop(1,'#57d7ff');
   g.fillStyle=shadow;g.beginPath();g.arc(3,3,104,0,2*pi);g.fill();
   g.globalCompositeOperation='lighter';
   const flare=g.createRadialGradient(-72,-69,1,-72,-69,44);
   flare.addColorStop(0,'#fff');flare.addColorStop(.18,'#5edaff');flare.addColorStop(1,'#0baeff00');
   g.fillStyle=flare;g.fillRect(-118,-115,92,92);g.restore();
 });
 mesh(new T.SphereGeometry(220,48,32),new T.MeshBasicMaterial({map:sky,side:T.BackSide,depthWrite:false,toneMapped:false})).renderOrder=-100;
 root.add(new T.HemisphereLight(0xc7dbff,0xa68ad9,1.03));
 const key=new T.DirectionalLight(0xffddae,3.9);key.position.copy(vec(world.planets.find(p=>p.name==='Sun').c).normalize().multiplyScalar(92));root.add(key);
 key.castShadow=true;key.shadow.mapSize.set(2048,2048);key.shadow.normalBias=.027;key.shadow.bias=-.00015;
 Object.assign(key.shadow.camera,{left:-35,right:35,top:35,bottom:-35,near:1,far:159});
 key.shadow.camera.updateProjectionMatrix();key.shadow.autoUpdate=false;key.shadow.needsUpdate=true;
 const rim=new T.DirectionalLight(0x77baff,1.25);rim.position.set(18,6,-28);root.add(rim);
 const light=(x,y,z,c,i,d)=>{const l=new T.PointLight(c,i,d);l.position.set(x,y,z);root.add(l);return l};
 const core=light(0,8,1.6,0x36edff,23,11);
 light(-5,5,1,0xa51cff,119,11);light(5,9,-3,0xff407c,105,11);
 light(0,6.5,11.4,0x5cecfc,12,5);light(0,11,-3,0xffb34a,60,9);
 // Combine opaque static surfaces by material, keeping the collision curves as the source of truth.
 const batches=new Map();
 function batch(geo,mat,drive=0,vein=false){
   if(!batches.has(mat))batches.set(mat,{p:[],n:[],idx:[],uv:[],driveZ:[],route:[]});
   const {p,n,idx,uv}=batches.get(mat),start=p.length/3;
   const a=geo.attributes.position,norm=geo.attributes.normal;
   if(typeof mat==='number'){
     const b=batches.get(mat),path=geo.parameters.path;
     // Tube U measures distance along the actual bend. Feed open tubes from
     // their heartward end, and split a pulse around both sides of a loop.
     const heart=new T.Vector3(0,8,0);
     const from=vein?path.getPointAt(0).distanceTo(heart):0;
     const to=vein?path.getPointAt(1).distanceTo(heart):0;
     const length=vein?path.getLength():0;
     for(let i=0;i<a.count;i++){
       const u=geo.attributes.uv.getX(i);
       const f=geo.parameters.closed?Math.min(u,1-u):from<=to?u:1-u;
       b.driveZ.push(drive);
       b.route.push(vein?Math.min(from,to)+length*f:drive?drive+9:-1);
     }
   }
   if(geo.type==='BoxGeometry'){
     for(let i=0;i<a.count;i++){
       const horizontal=Math.abs(norm.getY(i))>.7;
       uv.push((Math.abs(norm.getX(i))>.7?a.getZ(i):a.getX(i))/3.2,(horizontal?a.getZ(i):a.getY(i))/3.2);
     }
   }else{
     const repeats=geo.type==='TubeGeometry'?Math.max(1,Math.round(geo.parameters.path.getLength()/2.1)):1;
     for(let i=0;i<a.count;i++)uv.push(geo.attributes.uv.getX(i)*repeats,geo.attributes.uv.getY(i));
   }
   for(const x of geo.attributes.position.array)p.push(x);
   for(const x of geo.attributes.normal.array)n.push(x);
   if(geo.index)for(const i of geo.index.array)idx.push(start+i);
   else for(let i=0;i<geo.attributes.position.count;i++)idx.push(start+i);
   geo.dispose();
 }
 for(const o of world.objs)for(const v of o.vis){
   const {x,y,z}=v.c;
   if(v.shape==='asteroid'){
     const geo=new T.IcosahedronGeometry(1,v.span?4:v.r>.6?2:v.r>.22?1:0),pos=geo.attributes.position;
     for(let i=0;i<pos.count;i++){
       const a=pos.getX(i),b=pos.getY(i),d=pos.getZ(i),s=v.seed;
       const k=v.r*(.97+.095*Math.sin(4*a+2*d+s)*Math.cos(5*b-s)+.064*Math.sin(9*d+6*b-4*a+s)+.033*Math.sin(19*a+11*b+s));
       pos.setXYZ(i,k*a+v.span*Math.tanh(3*a),k*b*(.91+.09*Math.cos(s)),k*d*(.93+.07*Math.sin(s)));
     }
     geo.computeVertexNormals();batch(geo.rotateX(v.seed).rotateY(v.angle).translate(x,y,z),v.mat);
   }else if(v.shape==='box'){
     const geo=new T.BoxGeometry(2*v.h.x,2*v.h.y,2*v.h.z);
     if(v.wedge){
       const a=geo.attributes.position,{inner,outer,d}=v.wedge;
       for(let i=0;i<a.count;i++)a.setX(i,Math.sign(a.getX(i))*(a.getZ(i)>0?outer:inner)*Math.tan(d/2));
       geo.computeVertexNormals();
     }
     batch(geo.rotateY(v.euler[1]).translate(x,y,z),v.mat);
   }
   else if(v.shape==='sphere')batch((['ice','rock'].includes(v.mat)?new T.IcosahedronGeometry(v.r,0):new T.SphereGeometry(v.r,48,32)).translate(x,y,z),v.mat);
 }
 // Connect the armored cross-sections with faceted, chamfered panels.
 for(const {stations,mat} of world.hulls){
   batch(smoothCarapace(T,stations),mat);
 }
 for(const [pathIndex,p] of world.paths.entries()){
   const pts=p.pts.map(vec),closed=pts[0].distanceTo(pts.at(-1))<.001;
   if(closed)pts.pop();
   const curve=pts.length===2?new T.LineCurve3(...pts):new T.CatmullRomCurve3(pts,closed);
   batch(new T.TubeGeometry(curve,pts.length*2,p.r,p.r>.09?10:6,closed),p.mat,p.drive,pathIndex<world.shipPaths||!!p.drive);
   if(p.mat==='prism')batch(new T.TubeGeometry(curve,pts.length*2,p.r+.042,10,closed),'relayGlass');
 }
 const alien=['00100000100','00010001000','00111111100','01111111110','11101110111','11111111111','10111111101','10100000101','00011011000'];
 alien.forEach((row,j)=>[...row].forEach((v,i)=>{
   if(v==='0')return;
   const x=(i-5)*.15,y=(4-j)*.15,z=Math.sqrt(1.36**2-x*x-y*y);
   for(const d of [-1,1])batch(new T.BoxGeometry(.131,.131,.055).translate(x,y,d*(z+.048)).rotateY(.31).translate(0,8,0),Math.min(7,j));
 }));
 M.relayGlass=new T.MeshPhysicalMaterial({color:0x7cdcff,transparent:true,opacity:.22,roughness:.14,depthWrite:false,iridescence:1});
 // Only decorative light bands move. Keep the bore, iris armor and physics fixed.
 const pressure={value:new T.Vector4(10,0,0,0)};
 const hulls=[],reaction={},circulation={value:new T.Vector4(100,100,0,0)};
 for(const [mat,{p,n,idx,uv,driveZ,route}] of batches){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);
   if(driveZ.length){
     g.setAttribute('driveZ',new T.Float32BufferAttribute(driveZ,1));
     g.setAttribute('route',new T.Float32BufferAttribute(route,1));
     M[mat].onBeforeCompile=s=>{
       s.uniforms.pressure=pressure;
       s.uniforms.circulation=circulation;
       s.vertexShader='attribute float driveZ,route;uniform vec4 pressure;varying float radiance,vein;\n'+s.vertexShader.replace('#include <begin_vertex>',`
         #include <begin_vertex>
         vein=route;
         radiance=0.;
         if(driveZ>0.){
           float age=max(0.,pressure.x-(driveZ-8.)*.011);
           float excursion=sin(age*32.)*exp(-age*9.)*pressure.y;
           transformed.z+=.42*excursion;
           radiance=.21*abs(excursion)+.08*pressure.z;
         }`);
       s.fragmentShader='varying float radiance,vein;uniform vec4 pressure,circulation;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
         if(vein>=0.){
           vec2 delay=vec2(pressure.x,circulation.x)-vein/24.;
           vec2 beat=smoothstep(vec2(-.045),vec2(.025),delay)*(1.-smoothstep(vec2(.025),vec2(.245),delay));
           float flow=dot(beat,vec2(pressure.y,circulation.z));
           float age=circulation.y-vein/30.;
           float cheer=smoothstep(0.,.26,age)*(1.-smoothstep(.8,1.9,age))*circulation.w;
           outgoingLight*=1.+radiance+.83*flow+1.48*cheer;
           outgoingLight+=cheer*.052*vec3(.35,.86,1.);
         }
         #include <opaque_fragment>`);
     };
   }
   for(const part of M[mat].transparent?[g]:splitBatch(T,g,driveZ.some(z=>z>0)?.6:0)){
     const hull=mesh(part,M[mat]);hulls.push(hull);
     if(M[mat].isMeshStandardMaterial){hull.castShadow=true;hull.receiveShadow=true;}
   }
 }
 const halo=texture(128,128,g=>{
   const a=g.createRadialGradient(64,64,0,64,64,64);
   for(const [x,c] of [[0,'#ffffffff'],[.3,'#ffffff88'],[.55,'#ffffff28'],[1,'#ffffff00']])a.addColorStop(x,c);
   g.fillStyle=a;g.fillRect(0,0,128,128);
 });
 function glow(p,size,color,opacity){
   const s=new T.Sprite(new T.SpriteMaterial({map:halo,color,opacity,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
   s.position.copy(p);s.scale.setScalar(size);root.add(s);return s;
 }
 const aura=glow(new T.Vector3(0,8,1.43),3.8,0x46cfff,.21);
 const mouths=world.portals.map(({x,y,z,r},i)=>{
   const target=new T.WebGLRenderTarget(1,1,{
     type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
     minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false
   });
   const mat=new T.ShaderMaterial({
     side:T.DoubleSide,
     uniforms:{clock:{value:0},tint:{value:colors[x<0?4:7]},exitView:{value:target.texture}},
     vertexShader:`varying vec2 st;varying vec4 screen;
       void main(){
         st=uv*2.-1.;
         screen=projectionMatrix*modelViewMatrix*vec4(position,1.);
         gl_Position=screen;
       }`,
     fragmentShader:`varying vec2 st;varying vec4 screen;
     uniform float clock;uniform vec3 tint;uniform sampler2D exitView;
     void main(){
       vec2 uvExit=screen.xy/screen.w*.5+.5;
       vec3 viewColor=texture2D(exitView,uvExit).rgb;
       float r=length(st),a=atan(st.y,st.x);
       float edge=smoothstep(.79,1.,r);
       float spiral=pow(.5+.5*sin(7.*a+49.*r+clock*3.),4.);
       float rim=pow(edge,4.)+edge*(.12+spiral*.76);
       gl_FragColor=vec4(viewColor+tint*rim*1.65+vec3(.23,.3,.5)*rim,1.);
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
     }`
   });
   const disc=mesh(new T.CircleGeometry(r,96),mat,{x,y,z});
   disc.rotation.y=Math.PI/2;
   const exit=world.portals[1-i];
   return {disc,target,clock:mat.uniforms.clock,exit,shift:vec(exit).sub(disc.position),
     bounds:new T.Sphere(disc.position,r),cam:new T.PerspectiveCamera(),plane:new T.Plane()};
 });
 // Same lens and pose as the pilot, translated by the physics displacement.
 // Scissor to the projected opening. Both faces stay hidden during the exit pass.
 const crop=new T.Matrix4(),far=new T.Matrix4(),opening=new T.Frustum(),pv=new T.Matrix4(),frustum=new T.Frustum(),size=new T.Vector2(),corner=new T.Vector4();
 window.foldView=(cam,body)=>{
   if(!cam.isPerspectiveCamera||!playRoot.visible)return;
   // A real FPV lens can cross a few milliseconds before the drone's center.
   if(body)for(const {disc,shift,bounds} of mouths){
     const c=disc.position,dx=cam.position.x-c.x;
     if(Math.abs(dx)<.15 && dx*(body.x-c.x)<0 &&
        Math.hypot(cam.position.y-c.y,cam.position.z-c.z)<bounds.radius){
       cam.position.add(shift);break;
     }
   }
   cam.updateMatrixWorld();
   pv.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);
   frustum.setFromProjectionMatrix(pv);
   renderer.getDrawingBufferSize(size);
   const saved=renderer.getRenderTarget(),previous=renderer.clippingPlanes; // shared shadow pass
   for(const m of mouths)m.disc.visible=false;
   try{
     for(const m of mouths){
       if(!frustum.intersectsSphere(m.bounds))continue;
       const c=m.disc.position,r=m.bounds.radius;
       let l=1,b=1,right=-1,top=-1;
       for(const y of [-r,r])for(const z of [-r,r]){
         corner.set(c.x,c.y+y,c.z+z,1).applyMatrix4(pv);
         if(corner.w<=cam.near){l=b=-1;right=top=1;continue;}
         const u=corner.x/corner.w,v=corner.y/corner.w;
         l=Math.min(l,u);right=Math.max(right,u);b=Math.min(b,v);top=Math.max(top,v);
       }
       const scale=Math.min(1,1600/size.x,1000/size.y);
       const w=Math.max(1,Math.round(size.x*scale)),h=Math.max(1,Math.round(size.y*scale));
       const x0=Math.max(0,Math.floor((l+1)*w/2)-2),y0=Math.max(0,Math.floor((b+1)*h/2)-2);
       const x1=Math.min(w,Math.ceil((right+1)*w/2)+2),y1=Math.min(h,Math.ceil((top+1)*h/2)+2);
       if(x1<=x0||y1<=y0)continue;
       m.target.setSize(w,h);
       m.target.scissor.set(x0,y0,x1-x0,y1-y0);m.target.scissorTest=true;
       m.cam.copy(cam,false);m.cam.position.add(m.shift);m.cam.updateMatrixWorld();
       // Clip every object between the translated eye and the far aperture.
       const dir=cam.position.x<c.x?1:-1;
       m.plane.normal.set(dir,0,0);m.plane.constant=-dir*m.exit.x-.003;
       renderer.clippingPlanes=[m.plane];
       renderer.setRenderTarget(m.target);
       // Leave out scenery outside the opening or wholly behind the far aperture (not while the shadow map is being drawn).
       const hidden=key.shadow.needsUpdate?[]:hulls.filter(h=>h.visible);
       if(hidden.length){
         crop.set(w/(x1-x0),0,0,(w-x0-x1)/(x1-x0),0,h/(y1-y0),0,(h-y0-y1)/(y1-y0),0,0,1,0,0,0,0,1);
         far.multiplyMatrices(m.cam.projectionMatrix,m.cam.matrixWorldInverse).premultiply(crop);
         opening.setFromProjectionMatrix(far);
         for(const h of hidden)h.visible=opening.intersectsSphere(h.geometry.boundingSphere)&&
           m.plane.distanceToPoint(h.geometry.boundingSphere.center)>=-h.geometry.boundingSphere.radius;
       }
       try{renderer.render(scene,m.cam);}finally{for(const h of hidden)h.visible=true;}
     }
   }finally{
     renderer.clippingPlanes=previous;renderer.setRenderTarget(saved);
     for(const m of mouths)m.disc.visible=true;
   }
 };
 const aerials=world.towers.map(({x,z,h,k})=>{
   const tip=glow(new T.Vector3(x,h+.4,z),10,neon[k],.8);
   const bars=Array.from({length:12},(_,i)=>{
     const m=basic(colors[k]);const y=5+i*(h-9)/12;
     const band=mesh(new T.TorusGeometry(.63,.11,6,20),m,{x,y,z});
     band.rotation.x=Math.PI/2;return m;
   });
   return {tip,bars,k};
 });
 // Convoys cruise outside the flight boundary. No collision or scoring targets.
 const convoys=[];
 const distant=basic(0x373653),beacon=basic(0x85edff);
 for(const [x,y,z,yaw] of [[-130,48,92,-.65],[90,41,-138,2.72]]){
   const fleet=new T.Group();fleet.position.set(x,y,z);fleet.rotation.y=yaw;root.add(fleet);
   convoys.push({fleet,x,y,z,yaw});
   for(const [dx,dy,dz,k] of [[0,0,0,1.5],[-10,-3,6,.72],[-14,-2,-5,.56],[-21,-5,9,.4]]){
     const ship=new T.Group();ship.position.set(dx,dy,dz);ship.scale.setScalar(k);fleet.add(ship);
     const hull=new T.Mesh(new T.OctahedronGeometry(1),distant);hull.scale.set(6,1.1,2.4);ship.add(hull);
     for(const side of [-1,1]){
       const fin=new T.Mesh(new T.BoxGeometry(5,.28,1.3),distant);fin.position.set(-1.2,0,side*2);fin.rotation.y=side*.63;ship.add(fin);
       const light=new T.Mesh(new T.BoxGeometry(2.6,.15,.22),beacon);light.position.set(-3.4,.19,side*3.3);ship.add(light);
     }
   }
 }
 for(const {name,c,r,colors:pal} of world.planets){
   const map=texture(768,384,(g,w,h)=>{
     const earth=name==='Earth',gas=['Saturn','Neptune','Jupiter','Uranus'].includes(name);
     const img=g.createImageData(w,h),rgb=pal.map(c=>[1,3,5].map(k=>parseInt(c.slice(k,k+2),16)));
     for(let y=0;y<h;y++)for(let x=0;x<w;x++){
       const u=x/w*pi*2,v=y/h*pi,k=4*(y*w+x);
       let f=0;
       for(let j=1;j<=32;j*=2)f+=Math.sin(3*j*u+Math.sin(7*j*v))*Math.cos(5*j*v+Math.sin(5*j*u))/j**.66;
       const band=v*29+f*.55+Math.sin(u*3);
       const b=gas?Math.sin(band)*.58+Math.sin(band*3)*.31+Math.sin(band*9)*.11:f;
       const t=earth?((y<22||y>362||f>.9)?3:f>.17?2:f>-.22?1:0):Math.max(0,Math.min(rgb.length-1,(.5+b*.45)*(rgb.length-1)));
       for(let i=0;i<3;i++)img.data[k+i]=rgb[Math.floor(t)][i]*(1-t%1)+rgb[Math.ceil(t)][i]*(t%1)+rand()*10;
       img.data[k+3]=255;
     }
     g.putImageData(img,0,0);
     if(!gas&&name!=='Sun'&&!earth){
       for(let i=0;i<280;i++){
         const x=rand()*w,y=rand()*h,r=1+rand()**4*14;
         const pit=g.createRadialGradient(x,y,.1,x,y,r);
         pit.addColorStop(0,'#20172c44');pit.addColorStop(.7,'#361c3644');pit.addColorStop(.84,'#ffdeae55');pit.addColorStop(1,'#fff0');
         g.fillStyle=pit;g.fillRect(x-r,y-r,r*2,r*2);
       }
     }
     if(earth||gas)for(let j=0;j<580;j++){
       const x=rand()*w,y=rand()*h;
       g.strokeStyle=earth?'#ecfaff50':'#ffefd629';g.lineWidth=.5+rand()*2;
       g.beginPath();g.moveTo(x,y);g.bezierCurveTo(x+8,y-5,x+15,y+3,x+15+rand()*46,y-1);g.stroke();
     }
     if(name==='Jupiter'){g.fillStyle='#b24b29';g.beginPath();g.ellipse(226,232,44,14,0,0,2*pi);g.fill()}
   });
   const sun=name==='Sun',gas=['Saturn','Neptune','Jupiter','Uranus'].includes(name);
   const planet=mesh(new T.SphereGeometry(r,64,40),sun?new T.MeshBasicMaterial({map,toneMapped:false}):new T.MeshStandardMaterial({map,roughness:1,bumpMap:map,bumpScale:gas?.007:.037,envMapIntensity:.11}),c);
   planet.receiveShadow=true;if(name==='Earth')egg.earth=planet;
   if(sun)glow(c,r*6,0xff9439,1);
 }
 const extras=frequencyScene({T,root,mesh,texture,M,world,glow,neon,basic,vec});
 const broadcast=makeBroadcast(T,root,world,reaction);
 const nova=makeSupernova(T,root,world,core,aura);
 let shipClock=0,lastLight=null,lightBeat=0,lastHit=-10,peak=0,prevLow=0,prevBeat=-1,priorHit=-20,priorPeak=0;
 window.shipTick=t=>{
   for(const {fleet,x,y,z,yaw} of convoys){
     const s=18*Math.sin(t*.027);fleet.position.set(x+s*Math.cos(yaw),y+1.2*Math.sin(t*.1),z-s*Math.sin(yaw));
   }
   const phase=window.shipBeat?.(t)??t*.5,pulse=(.5+.5*Math.cos(phase*2*pi))**2;
   mouths.forEach((m,i)=>m.clock.value=i?t:-t);
   const raw=window.shipBands?.();
   // Unreadable radio audio still drives the carrier at the track tempo.
   const bands=raw||(window.shipAudioState?.().playing?
     [.19+.52*Math.exp(-9*(phase%1)),.28+.12*pulse,.13+.32*Math.exp(-8*((phase+1)%2)),.2+.35*Math.exp(-8*((phase*2)%1))]:null);
   const gain=broadcast(t,bands,phase,drone.pos,Math.hypot(drone.vel.x,drone.vel.y,drone.vel.z),combo.active?combo.names.length:0);
   aerials.forEach(({tip,bars,k},i)=>{
     const power=.38+gain*((bands?.[i]??(.43+.19*Math.sin(phase*2*pi-i*1.6)))-.38);
     tip.material.opacity=.25+.73*power;
     tip.scale.setScalar(6+8*power);
     bars.forEach((m,j)=>m.color.copy(colors[k]).multiplyScalar(j<12*power?1.4:.075));
   });
   const dt=lastLight===null?0:Math.min(.1,Math.max(0,t-lastLight));lastLight=t;
   const playing=window.shipAudioState?.().playing;
   const low=bands?.[0]??0,beatIndex=Math.floor(phase);
   const hit=raw?low>.32&&low-prevLow>.055:beatIndex!==prevBeat;
   if(playing&&t-lastHit>.26&&(hit||(beatIndex!==prevBeat&&t-lastHit>.46))){
     priorHit=lastHit;priorPeak=peak;lastHit=t;peak=.58+.62*low;
   }
   prevLow+=(low-prevLow)*(1-Math.exp(-dt*12));prevBeat=beatIndex;
   pressure.value.set(t-lastHit,gain*peak,gain*low,0);
   circulation.value.set(t-priorHit,reaction.age,gain*priorPeak,gain);
   const drive=playing?.55*(bands?.[0]??pulse)+.45*pulse:0;
   lightBeat+=(drive-lightBeat)*(1-Math.exp(-dt*(drive>lightBeat?14:5)));
   shipClock=(shipClock+dt*(playing?.028+.105*lightBeat:0))%1;
   colors.forEach((c,i)=>{
     const chase=Math.cos(phase*pi*.5-i*.8);
     const light=M[i].color.copy(c);
     if(gain)light.offsetHSL(shipClock,0,0);
     light.multiplyScalar(.57+gain*(.06*lightBeat+.045*chase));
   });
   extras(t,drone.pos,gain,bands,reaction);
   const lift=nova(t,raw,phase,gain,drone);
   const glowPulse=gain*peak*Math.exp(-7*(t-lastHit));
   core.intensity+=2*glowPulse+gain*reaction.joy*5;
   aura.material.opacity+=.018*glowPulse;
   sheen.value.set(t,gain*(.012+.035*reaction.joy)+.1*(lift-1));
 };
}
