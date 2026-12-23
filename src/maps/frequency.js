// 8BiT's orbital freestyle map. Visuals and music live in src/frequency/.
(function(root){
 const S=root.Sim,{v3,makeBox,makeCapsule,makeSphere}=S,{kit}=S.mapKit;
function buildMothership(){
 const {O,box,ball,done}=kit(), V=v3, {sin,cos,PI}=Math, tau=2*PI;
 const shell=O('Chitin','building'),paths=[],planets=[],hulls=[];
 const polar=(a,r,y)=>V(sin(a)*r,y,cos(a)*r);
 function line(o,pts,r,mat,solid=true,drive=0){
   paths.push({pts,r,mat,drive});
   if(solid) for(let i=1;i<pts.length;i++)o.prims.push(makeCapsule(pts[i-1],pts[i],r));
 }
 const seq=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n));
 const arc=(a,b,r,y,n=32)=>seq(n,t=>polar(a+(b-a)*t,r,y));
 function terrace(name,y,inner,outer,start,end,hue){
   const n=Math.ceil((end-start)*7),d=(end-start)/n;
   for(let i=0;i<n;i++){
     const a=start+(i+.5)*d,r=(outer+inner)/2;
     const o=O(name,'platform');
     box(o,polar(a,r,y-.095),V(outer*Math.tan(d/2),.095,(outer-inner)/2),i%2?'deck':'slate',a);
     o.vis[0].wedge={inner,outer,d};
     if(inner>1)o.obstacle={a:polar(a-d/2,r,y),b:polar(a+d/2,r,y),over:y,under:y-.19};
   }
   for(const r of [inner,outer]) if(r>0){
     line(shell,arc(start,end,r,y-.075,n),.082,'silver',false);
     line(shell,arc(start,end,r,y+.008,n),.028,hue,false);
   }
   for(let j=0;j<3;j++) line(shell,arc(start,end,inner+.26+j*.085,y+.008,n),.018,(hue+j)%8,false);
 }
 // Horseshoe balconies open toward the negative Z hangar.
 terrace('Belly',2,0,9,-PI,PI,6);
 for(let j=0;j<3;j++)terrace('Orbit deck '+(j+1),4.5+j*2.7,6.55,9.65,-2.32,2.32,[6,3,0][j]);
 terrace('Crown',12.5,1.65,8.95,-PI,PI,1);
 // Forked tendons sweep between gallery lips. The spokes leave a wide central carousel.
 for(const side of [-1,1]){
   for(let j=0;j<4;j++){
     const a=side*(.61+j*.52);
     for(let i=0;i<4;i++){
       const y=[2,4.5,7.2,9.9][i],h=[2.5,2.7,2.7,2.6][i],color=[6,4,2,0][i];
       for(const fork of [-1,1]){
         const curve=t=>polar(a+fork*.245*t**2.2,6.5-.56*sin(PI*t),y+h*t-.12*t*t);
         line(shell,seq(10,curve),.14,'silver');
         line(shell,seq(10,t=>{const c=curve(t);return V(.978*c.x,c.y,.978*c.z)}),.023,color+(j%2),false);
       }
     }
     for(const dir of [-1,1]){
       const crown=t=>polar(a+side*.23*sin(PI*t),1.3+5.24*t,dir===1?12.24-.64*sin(PI*t):2.2+.25*sin(PI*t));
       line(shell,seq(12,crown),.167,'prism');
       line(shell,seq(12,t=>{const p=crown(t);return V(p.x,p.y-dir*.167,p.z)}),.028,(j+(dir<0?4:0)),false);
     }
   }
 }
 for(let i=-8;i<=8;i++){
   const a=i*.285;
   line(shell,seq(12,t=>polar(a,8.55+1.23*sin(PI*t),1.92+t*10.6)),.23,'silver');
   for(let j=0;j<4;j++){
     if(i===8)continue;
     const y=[2,4.5,7.2,9.9][j],h=[2.5,2.7,2.7,2.6][j],c=[6,4,2,0][j];
     const arch=t=>polar(a+.1425*(1-cos(PI*t)),9.29,y+(h-.1)*sin(PI*t));
     const o=O('Gills','gap',{gap:{c:polar(a+.1425,9.29,y+1),n:polar(a+.1425,1,0),u:polar(a+.1425+PI/2,1,0),hu:.97,hv:.92}});
     line(o,seq(14,arch),.128,'alloy');
     line(o,seq(16,t=>{const p=arch(t);return V(p.x*.986,p.y,p.z*.986)}),.025,(c+(i%2===0?1:0))%8,false);
   }
 }
 // Heart, spiral conductors and outer carapace.
 const heart=O('Signal heart','core',{round:{c:V(0,0,0),r:1.4,under:6.64,over:9.36}});
 ball(heart,V(0,8,0),1.36,'heart');
 for(const [h,r] of [[2.32,1.4],[2.69,1.08],[11.98,1.4],[11.65,1.08]]){
   line(heart,arc(0,tau,r,h,32),.132,'silver');
   line(heart,arc(0,tau,r+.13,h,32),.029,h<5?6:4,false);
 }
 for(const side of [-1,1])for(const face of [-1,1]){
   const lobe=t=>V(side*(.22+.98*sin(t*PI)**.86),9.73-1.47*t+.42*sin(t*PI),face*(.21+.59*t));
   line(heart,seq(18,lobe),.152,'prism');
   line(heart,seq(18,t=>{const p=lobe(t);return V(p.x,p.y+.085,p.z+.12*face)}),.027,side===1?4:7,false);
 }
 for(let i=0;i<8;i++){
   const a=i*tau/8;
   for(const dir of [-1,1]){
     const f=t=>polar(a+1.25*t,.84-.53*sin(t*PI)+.25*t,8+dir*(1+t*(dir===1?3.6:5)));
     line(heart,seq(14,f),.081,i);
   }
 }
 for(const d of [-1,1]){
   const petal=t=>V(d*(1.74*sin(PI*t)**.82+.24*t),5.95+3.66*t-.79*t**8,.24+.51*sin(PI*t));
   line(heart,seq(24,petal),.19,'silver');
   line(heart,seq(24,t=>{const p=petal(t);return V(p.x,p.y,p.z+.185)}),.035,d===1?7:4,false);
   for(let j=0;j<3;j++){
     const rib=t=>V(d*(6.84-2.5*sin(t*PI)),2+10.4*t,-4-j*1.25);
     line(shell,seq(16,rib),.2,'silver');
     line(shell,seq(16,t=>{const p=rib(t);return V(p.x-d*.2,p.y,p.z)}),.03,2*j+1,false);
   }
 }
 // Loft the hull along Z. Each section specifies z, x, y, half beam and half height.
 function armor(name,side,rows,mat,accent){
   const o=O(name,'hull');
   if(name==='Swept foil'){
     o.name=side<0?'Port wing':'Starboard wing';
     o.obstacle={a:V(side*20,8,8),b:V(side*27,8.8,12),under:7.02,over:9.62};
   }
   // Rounded silhouette. The tapered skin and collision slices use the same spline.
   const stations=[];
   for(let i=0;i<rows.length-1;i++){
     const a=rows[Math.max(0,i-1)],b=rows[i],c=rows[i+1],e=rows[Math.min(rows.length-1,i+2)];
     for(let j=0;j<6;j++){
       const t=j/6;
       const q=b.map((v,k)=>k===0?v+(c[k]-v)*t:.5*(2*v+(c[k]-a[k])*t+(2*a[k]-5*v+4*c[k]-e[k])*t*t+(3*v-a[k]-3*c[k]+e[k])*t*t*t));
       q[1]*=side;stations.push(q);
     }
   }
   const last=rows.at(-1).slice();last[1]*=side;stations.push(last);
   hulls.push({stations,mat,name});
   for(let k=1;k<stations.length;k++){
     const a=stations[k-1],b=stations[k],n=Math.ceil(Math.max(b[0]-a[0],Math.abs(b[1]-a[1])*2,Math.abs(b[3]-a[3]))/.55);
     for(let i=0;i<n;i++){
       const [z,x,y,w,h]=a.map((v,j)=>v+(b[j]-v)*(i+.5)/n);
       const dz=(b[0]-a[0])/(2*n);
       for(const [width,height] of [[.94,.49],[.68,.88]]){
         const p=makeBox(V(x,y,z),V(w*width,h*height,dz+.002));p.leaf=true;o.prims.push(p);
       }
     }
   }
   if(accent!=null)for(const d of [-1,1]){
     const edge=stations.map(([z,x,y,w,h])=>V(x+d*w,y,z));
     line(o,edge,.053,accent,false);
     if(['Bridge','Mandible','Swept foil','Dorsal vane'].includes(name)){
       for(const q of [.32,.58,.76]){
         const veins=stations.map(([z,x,y,w,h],i)=>{
           const u=q-.13*sin(i*PI/(stations.length-1));
           return V(x+d*w*u,y+h*Math.sqrt(1-u*u),z);
         });
         line(o,veins,.076,'silver',false);
         line(o,veins.map(p=>V(p.x,p.y+.069,p.z)),.017,(accent+Math.round(q*7))%8,false);
       }
       for(let j=4;j<stations.length-2;j+=4){
         const [z,x,y,w,h]=stations[j];
         line(o,seq(14,t=>V(x+d*w*sin(t*1.51),y+h*cos(t*1.51),z)),.085,'prism',false);
       }
     }
   }
 }
 // Arrowhead bridge with a glazed dorsal canopy, armored keel and flared outriggers.
 armor('Bridge',1,[[-16,0,11.7,.12,.08],[-10,0,12.4,4.7,.48],[-5,0,13,8.6,.68],[0,0,13.3,10,.84],[6,0,13,8,.72],[12,0,12,3.7,.52],[14,0,11.8,.3,.12]],'pearl',4);
 armor('Flight glass',1,[[-12,0,12.4,.28,.1],[-6,0,13.9,3.7,.8],[0,0,14.15,4.7,1.8],[5,0,13.75,3.6,.85],[8,0,13.1,.3,.15]],'glass',5);
 armor('Keel',1,[[-14,0,2.7,.2,.1],[-7,0,1.8,6,.55],[0,0,1.33,9.9,.66],[6,0,1.65,8,.55],[12,0,2.1,2,.32]],'alloy',7);
 for(const d of [-1,1]){
   armor('Mandible',d,[[-19,6.4,6.25,.1,.08],[-13,6.6,6.7,1.25,.85],[-7,8.5,7,2.25,2.9],[0,10.1,7.25,1.55,4.8],[6,8.8,7.1,1.7,3.85],[12,6.2,7.4,1.7,1.58],[16,5.4,8,.1,.1]],'pearl',d===1?4:7);
   armor('Swept foil',d,[[-7,9,6.5,.22,.18],[-2,12,6.95,3.5,.82],[4,16.3,7.45,7.15,.92],[8,19.7,7.7,7.5,.54],[13,24,8.5,5.2,.35],[18,29.5,10,.1,.09]],'alloy',4);
   armor('Wing blade',d,[[-3,12,7.6,.1,.05],[3,17,8.1,2.1,.48],[8,22,8.2,2.45,.42],[16,28,9.54,.12,.07]],'pearl',6);
   armor('Dorsal vane',d,[[.5,7.6,12,.18,.14],[6,7,13,.55,2.15],[11,6.5,15,.44,3.1],[15,6.2,19,.08,.09]],'alloy',7);
   // Hollow engines, both ends accessible. The luminous rims mark the clear bore.
   const x=d*14,y=10.95;
   armor('Engine pylon',d,[[2,11,7.3,.68,.52],[6,12.6,7.54,1.54,1.05],[9,14,7.7,1.52,1.24],[13,14,8.12,1.15,.88],[16,14,8.35,.45,.36]],'alloy',5);
   for(const sign of [-1,1]){
     const spar=[V(d*9,8+sign*1.2,3),V(d*10.3,9.75+sign*1.4,7),V(d*11.65,10.95+sign*1.12,12)];
     line(shell,spar,.49,'alloy');
     line(shell,spar.map(p=>V(p.x,p.y+sign*.48,p.z)),.066,sign===1?7:4,false);
   }
   for(let j=0;j<4;j++){
     const strip=[V(d*(9.9+j*.32),7.72,-1),V(d*(15.8+j*.32),8.6,3),V(d*(21.2+j*.32),8.64,8),V(d*(27+j*.18),9.67,15)];
     line(shell,strip,.069,j+(d===1?0:4),false);
   }
   const engine=O('Ion drive','gap',{gap:{c:V(x,y,13),u:V(1,0,0),n:V(0,0,1),hu:1.35,hv:1.35}});
   for(const [z,r] of [[8,2.2],[9.6,2.4],[11.2,2.6],[12.8,2.57],[14.4,2.37],[16,2.26]]){
     const hoop=(rad,Z)=>seq(24,t=>V(x+rad*cos(t*tau),y+rad*sin(t*tau),Z));
     line(engine,hoop(r,z),.53,'pearl');
     line(engine,hoop(r,z+.51),.085,z===16?4:5,false,z);
     line(engine,hoop(r-.51,z),.07,4,false,z);
   }
   for(let j=0;j<8;j++){
     const a=j*PI/4;
     line(engine,[8,11.2,12.8,16].map((z,k)=>V(x+[2.6,3,3,2.66][k]*cos(a),y+[2.6,3,3,2.66][k]*sin(a),z)),.135,'alloy');
   }
 }
 // The launch ledge extends past the inside deck rim.
 box(O('Launch','platform'),V(2,7.1,6.65),V(1.05,.1,1.35),'deck');
 for(const d of [-1,1])line(shell,[V(2+d*.98,7.21,5.3),V(2+d*.98,7.21,8)],.023,d>0?7:4,false);
 const shipPaths=paths.length;
 function planet(name,x,y,z,r,colors){
   const c=V(x,y,z),o=O(name,'planet',{round:{c:V(x,0,z),r,under:y-r,over:y+r}});
   o.prims.push(makeSphere(c,r));planets.push({name,c,r,colors});
 }
 // Scatter the solar system across the full compass, with independent approach heights.
 planet('Saturn',12,16,-35,4.45,['#af6445','#fadc93','#ffbf77','#fff2c6']);
 planet('Earth',-12,9,-24,2.55,['#083477','#187ba9','#71ad68','#dae5ef']);
 planet('Moon',-18,11,-21,.87,['#666779','#bebed3']);
 planet('Mars',-35,8,-12,2.8,['#932f21','#e76a39','#ffa362']);
 planet('Sun',-22,23,34,6.3,['#ff7321','#ffaf20','#fff5a9']);
 planet('Jupiter',36,19,24,5.9,['#91442d','#ffa875','#ffe3bb','#af7950']);
 planet('Neptune',-41,18,12,3.3,['#203bcd','#4782ff','#8ef8ff']);
 planet('Uranus',40,12,-11,3.35,['#38c5c7','#aaeefa']);
 planet('Mercury',-5,10,30,1.58,['#746454','#b69777']);
 planet('Venus',12,15,38,2.85,['#ec8335','#ffe396']);
 // Discrete over/under spans let the detector see individual sections instead of a solid disc.
 for(const [name,r,tilt,n] of [['Saturn',8.4,-.32,20],['Saturn',12.9,-.32,32],['Uranus',7,1.05,16]]){
   const {x,y,z}=planets.find(p=>p.name===name).c;
   const ring=(R,a)=>V(x+R*cos(a)*cos(tilt),y+R*cos(a)*sin(tilt),z+R*sin(a));
   for(let i=0;i<n;i++){
     const a=ring(r,i*tau/n),b=ring(r,(i+1)*tau/n);
     const o=O(name+' ring '+r+' / '+i,'bar',{obstacle:{a,b,under:Math.min(a.y,b.y)-.23,over:Math.max(a.y,b.y)+.23}});
     const p=makeCapsule(a,b,.23);p.leaf=true;o.prims.push(p);
   }
   line(shell,seq(n*4,t=>ring(r,t*tau)),.225,'gold',false);
   for(const d of [-1,1])line(shell,seq(n*4,t=>ring(r+d*.21,t*tau)),.045,d===1?1:2,false);
 }
 for(let j=0;j<3;j++){
   const y=5.7+j*.63,z=-7.5-j*2,r=1.18-.16*j,x=2.4;
   const o=O('Resonator '+(j+1),'gap',{gap:{c:V(x,y,z),n:V(0,0,1),hu:r-.1,hv:r-.1,u:V(1,0,0)}});
   const hoop=(R,t)=>V(x+R*cos(t*tau),y+R*sin(t*tau),z);
   line(o,seq(28,t=>hoop(r,t)),.102,'silver');
   line(o,seq(32,t=>hoop(r-.101,t)),.029,j*3,false);
 }
 // Seeded rubble: the same lines are available on every restart.
 let state=8743;
 const roll=()=>((state=Math.imul(state,1664525)+1013904223>>>0)/4294967296);
 const vary=()=>roll()*2-1, lanes=[],stones=[];
 function asteroid(o,c,r,span=0,angle=0){
   const a=V(c.x-span*cos(angle),c.y,c.z+span*sin(angle)),b=V(2*c.x-a.x,c.y,2*c.z-a.z);
   const p=span?makeCapsule(a,b,r):makeSphere(c,r);
   p.leaf=true;o.prims.push(p);
   o.vis.push({shape:'asteroid',c,r,span,angle,seed:roll()*100,mat:['basalt','shale','nickel','frost','shale','basalt'][Math.floor(roll()*6)]});
   stones.push({c,r:r+span});
   return {a,b,under:c.y-r,over:c.y+r};
 }
 for(let i=0;i<28;i++){
   const a=tau*(i+.23*vary())/28,angle=a+.45*vary();
   const c=polar(a,60+3*vary(),15+5*sin(3*a)+3*vary());
   const o=O('Kuiper ridge '+i,'bar');
   o.obstacle=asteroid(o,c,.82+.83*roll(),.55+roll()*1.18,angle);
   lanes.push({c,angle});
 }
 // Vary local density and protect the loop plane plus radial approach on both sides.
 for(let i=0;i<114;i++){
   const center=roll()*tau, count=3+Math.floor(roll()**2*24);
   const height=15+5*sin(3*center)+5*vary(),radius=61+5*vary();
   for(let j=0;j<count;j++){
     const a=center+.13*vary(),c=polar(a,radius+4*vary(),height+3.4*vary());
     const r=.07+roll()**3.7*1.08;
     if(Math.hypot(c.x-12,c.z+35)<17+r || Math.hypot(c.x-40,c.z+11)<10+r)continue;
     if(lanes.some(({c:q,angle:t})=>{
       const dx=c.x-q.x,dz=c.z-q.z;
       return Math.abs(dx*cos(t)-dz*sin(t))<1.7+r && Math.abs(dx*sin(t)+dz*cos(t))<6+r && Math.abs(c.y-q.y)<4+r;
     }))continue;
     if(stones.some(s=>Math.hypot(c.x-s.c.x,c.y-s.c.y,c.z-s.c.z)<s.r+r+.14))continue;
     asteroid(O('Kuiper fragment','rock'),c,r);
   }
 }
 const portals=[{x:-46,y:20,z:0,r:4.6},{x:46,y:20,z:0,r:4.6}];
 const towers=[];
 function beam(name,a,b,r,mat){
   const o=O(name,'bar',{obstacle:{a,b,under:Math.min(a.y,b.y)-r,over:Math.max(a.y,b.y)+r}});
   line(o,[a,b],r,mat);return o;
 }
 for(const {x,y,z} of portals){
   const rim=O('Fold aperture','frame');
   const hoop=(r,h,a=0,b=tau)=>seq(48,t=>V(x+h,y+r*cos(a+t*(b-a)),z+r*sin(a+t*(b-a))));
   line(rim,hoop(5,0),.31,'silver');
   for(const d of [-1,1])line(rim,hoop(5,d*.31),.06,x<0?4:7,false);
   for(let i=0;i<6;i++){
     const a=i*tau/6;
     line(rim,hoop(5.6,0,a,a+.78),.26,'alloy');
     line(rim,hoop(5.87,0,a,a+.78),.065,x<0?4:7,false);
   }
 }
 // Derelict station. The clear central shaft runs through all three decks.
 for(let level=0;level<3;level++){
   const y=9+level*5.6;
   const point=(a,r,h=0)=>V(-73+r*cos(a),y+h,-41+r*sin(a));
   const deck=O('Relay dock '+level,'platform');
   for(let j=0;j<24;j++){
     if((j+level*7)%24<4)continue;
     const a=j*tau/24;
     box(deck,point(a,6),V(1.13,.27,2.82),j%3?'deck':'alloy',PI/2-a);
     deck.vis.at(-1).wedge={inner:3.18,outer:8.82,d:tau/24};
     if(j%3===0){
       box(deck,point(a,6,.5),V(.36,.24,1.65),'pearl',PI/2-a);
       line(deck,[point(a,5,.75),point(a,7.3,.75)],.065,1,false);
     }
     line(deck,[point(a-.13,8.82,-.18),point(a+.13,8.82,-.18)],.115,'silver',false);
     line(deck,[point(a-.123,3.2,.28),point(a+.123,3.2,.28)],.064,1,false);
     line(deck,[point(a-.123,8.81,0),point(a+.123,8.81,0)],.065,level===1?0:2,false);
   }
   for(let j=0;j<4;j++){
     const a=j*PI/2+.45;
     if(level<2){
       line(deck,[point(a,6),point(a+.34,6,5.6)],.43,'alloy');
       line(deck,[point(a,6.42),point(a+.34,6.42,5.6)],.055,1,false);
       line(deck,[point(a+.34,6),point(a,6,5.6)],.14,'silver');
     }
     if((level+j)%3===1){
       const end=point(a,14,1.4);
       beam('Severed dock arm',point(a,7),end,.49,'silver');
       line(deck,[end,point(a+.09,15,2.5)],.17,1);
       line(deck,[end,point(a-.07,15,.4)],.14,'alloy');
     }
   }
 }
 // Ship graveyard. Gaps in the hull lead out between broken ribs.
 for(const [x,y,z,angle,r,count] of [[73,14,36,.45,4.6,6],[59,22,58,-.8,3.2,4],[83,8,57,1.9,2.5,4]]){
   const wreck=O('Drifter wreck','building');
   const local=(u,h,v)=>V(x+u*cos(angle)+v*sin(angle),y+h,z-u*sin(angle)+v*cos(angle));
   const len=count*1.8;
   box(wreck,local(0,-r,0),V(r*.53,.32,len),'rust',angle);
   for(let i=0;i<count;i++){
     const s=(i-(count-1)/2)*3.6;
     const rib=t=>local(r*sin(t),-r*cos(t),s);
     for(const d of [-1,1]){
       const end=d*(1.4+roll()*1.94);
       line(wreck,seq(11,t=>rib(t*end)),.28,i%2?'rust':'alloy');
       line(wreck,[rib(end),rib(end-.17*d)],.3,0,false);
       if((i+d)%3===0)box(wreck,local(d*r,0,s),V(.19,r*.5,1.25),'rust',angle);
     }
     if(i%3===1)beam('Fractured spar',local(-r,0,s),local(r,0,s),.19,'silver');
   }
   for(const d of [-1,1])beam('Keel rail',local(d*r*.69,-r*.72,-len),local(d*r*.69,-r*.72,len),.23,'alloy');
 }
 // Resonant aerials, tall enough to orbit or dive between staggered arms.
 for(const [x,z,h,k] of [[-24,78,29,6],[-6,86,39,4],[12,79,23,7]]){
   towers.push({x,z,h,k});
   const mast=O('Signal spire','pole');
   line(mast,[V(x,3,z),V(x,h,z)],.52,'silver');
   for(let j=0;j<3;j++){
     const a=j*tau/3,pt=(r,y)=>V(x+r*cos(a),y,z+r*sin(a));
     line(mast,[pt(0,2),pt(4,6),pt(.6,14)],.34,'alloy');
     line(mast,[pt(.8,h-6),pt(3,h-2),pt(1,h+2)],.21,k);
     const y=h*.45+j*3.2;
     beam('Aerial crossbar',pt(0,y),pt(6,y),.26,'pearl');
     line(mast,[pt(1,y+.26),pt(6,y+.26)],.05,k,false);
   }
   for(const r of [2,3.6])line(mast,seq(32,t=>V(x+r*cos(t*tau),h-5-r,z+r*sin(t*tau))),.16,k);
   ball(mast,V(x,h+.4,z),.88,k);
 }
 // The four aerial loops of each satellite double as fly-through ducts.
 const relays=[V(-34,24,-31),V(10,16,-81)];
 relays.forEach(({x,y,z},index)=>{
   const hub=O('Byte relay '+(index+1),'core');
   box(hub,V(x,y,z),V(1.18,1.18,.52),'heart',0,0,PI/4);
   for(const dx of [-1,1])for(const dy of [-1,1]){
     const c=V(x+dx*3.85,y+dy*3.85,z),k=(index*2+(dx>0?3:0)+(dy>0?4:0))%8;
     const o=O('Relay duct '+index+' '+dx+' '+dy,'gap',{gap:{c,n:V(0,0,1),u:V(1,0,0),hu:2.85,hv:2.85}});
     const rim=(r,h)=>seq(32,t=>V(c.x+r*cos(t*tau),c.y+r*sin(t*tau),z+h));
     line(o,rim(3.45,0),.32,'prism');
     for(const side of [-1,1])line(o,rim(3.45,side*.31),.055,k,false);
     line(hub,[V(x+dx*.63,y+dy*.63,z),V(x+dx*1.5,y+dy*1.5,z)],.28,'silver');
     for(const axis of [0,1]){
       const p=axis?V(x+dx*3.85,y,z):V(x,y+dy*3.85,z);
       if((axis?dy:dx)>0)ball(hub,p,.52,'prism');
     }
   }
 });
 // Aft studio behind the green gallery. Leave both sides of the console open.
 const studio=O('Last transmission','building');
 for(const y of [4.42,7.28])box(studio,V(0,y,11.85),V(3,.08,2.26),'deck');
 box(studio,V(0,5.85,14.05),V(3,1.43,.1),'slate');
 for(const side of [-1,1]){
   box(studio,V(side*2.94,5.85,12.86),V(.08,1.38,1.17),'alloy');
   for(let i=0;i<5;i++){
     const z=10+i*.92;
     const rib=seq(14,t=>V(side*(2.87-.74*t**4),4.52+2.61*t,z-.32*sin(PI*t)));
     line(studio,rib,.087,'silver');
     line(studio,rib.map(p=>V(p.x-side*.085,p.y,p.z)),.018,(i+3)%8,false);
   }
   box(studio,V(side*1.95,5.27,13.43),V(.46,.77,.4),'deck');
   for(const y of [5.06,5.68])line(studio,seq(18,t=>V(side*1.95+.26*cos(t*tau),y+.26*sin(t*tau),13.01)),.036,side===1?4:7,false);
 }
 box(studio,V(0,4.96,12.2),V(1.27,.46,.33),'alloy');
 box(studio,V(0,5.45,12.2),V(1.39,.056,.49),'heart');
 const djStart=studio.vis.length,djPaths=paths.length;

 ball(studio,V(0,5.97,12.89),.35,'prism');
 ball(studio,V(0,5.49,12.94),.27,'silver');
 for(const d of [-1,1]){
   ball(studio,V(.34*d,5.99,12.89),.105,7);
   line(studio,[V(d*.17,5.61,12.87),V(d*.4,5.59,12.54),V(d*.64,5.54,12.2)],.059,'silver');
 }
 // Retain the booth collision shapes beneath the procedural model.
 studio.vis.splice(djStart);
 paths.splice(djPaths);
 // Segmented iris on each drive, keeping the centre completely open.
 for(const d of [-1,1])for(let i=0;i<12;i++){
   const a=tau*i/12;
   const blade=seq(10,t=>V(d*14+(1.76+.83*t)*cos(a+.38*t),10.95+(1.76+.83*t)*sin(a+.38*t),16.1+.29*t));
   line(shell,blade,.112,'prism');
   line(shell,blade.map(p=>V(p.x,p.y,p.z+.11)),.024,(i+2)%8,false,16);
 }
 // A basalt arch with a straight bore, beyond the belt near the second relay.
 const tunnel=O('Blue fault','gap',{gap:{c:V(-22,14,-80),n:V(0,0,1),u:V(1,0,0),hu:2.45,hv:2.45}});
 for(let i=0;i<18;i++){
   const a=i*tau/18;
   for(let j=-2;j<=2;j++){
     const r=1.62+roll()*.89;
     const p=V(-22+(3.15+r)*cos(a),14+(3.15+r)*sin(a),-80+j*1.83+vary()*.35);
     asteroid(tunnel,p,r);
     if(Math.abs(j)===2&&i%3===0)ball(tunnel,V(-22+3.2*cos(a),14+3.2*sin(a),p.z+j*.32),.135,4);
   }
 }
 // Silent lifeboat caught in the debris above the rock arch.
 const pod=O('Lifeboat 08','pod');
 box(pod,V(-22,21.8,-79),V(1.65,.14,1.42),'silver');
 box(pod,V(-22,22.63,-80.29),V(1.5,.76,.15),'rust');
 for(const d of [-1,1])line(pod,seq(20,t=>V(-22+1.48*cos(t*PI),21.9+1.69*sin(t*PI),-79+d*1.2)),.15,'alloy');
 box(pod,V(-22,22.32,-79.4),V(.63,.38,.32),'deck');
 line(pod,[V(-22.46,22.62,-79.4),V(-22.92,23.33,-79.4)],.021,'silver');
 const w=done({id:'frequency',title:'8BiT • Infinite Frequency',theme:'orbital',zones:[],paths,shipPaths,planets,hulls,portals,towers,relays,
   spawn:{pos:V(1.6,7.234,5.47),yaw:0},bounds:{x:[-96,96],z:[-96,96]}});
 // Recesses behind armor are structural arches, not fly-through gaps.
 for(const o of w.objs)if(o.name==='Gills'){
   const {c,n}=o.gap;
   if([-1,-.5,0,.5,1].some(t=>w.prims.some(p=>S.sphereVs(p,V(c.x+t*n.x,c.y,c.z+t*n.z),.22)))){
     delete o.gap;o.kind='arch';
   }
 }
 return w;
}

// Both mouths are parallel. Translate only, keeping the unspent part of this physics step.
function crossMouth(d,prev){
  const pair=d.world?.portals;
  if(!pair)return;
  const p=d.pos,dx=p.x-prev.x;
  if(!dx)return;
  for(let i=0;i<2;i++){
    const a=pair[i],b=pair[1-i];
    if(dx>0 ? prev.x>=a.x||p.x<a.x : prev.x<=a.x||p.x>a.x)continue;
    const t=(a.x-prev.x)/dx;
    const y=prev.y+(p.y-prev.y)*t-a.y,z=prev.z+(p.z-prev.z)*t-a.z;
    if(y*y+z*z>a.r*a.r)continue;
    p.x+=b.x-a.x;p.y+=b.y-a.y;p.z+=b.z-a.z;
    d.transits=(d.transits||0)+1;
    return;
  }
}


 S.buildFrequency=buildMothership;

// Attach after closeIn so the remote room never extends the flight boundary.
const aqua=0x57fced,pink=0xff488f,night=0x161633,steel=0x373860,ice=0xa6c6ee;
function bedroom(w){
 const PI=Math.PI;
 const {O}=S.mapKit.kit(w),a=[],v=(x,y,z)=>S.v3(x+200,y,z);
 const add=(o,p)=>{p.owner=o.id;o.prims.push(p);w.prims.push(p)};
 function box(name,x,y,z,b,h,d,c){
 a.push(['b',x,y,z,b,h,d,c]);if(!name)return;
 const o=O(name,'platform');
 if(y-h/2>1&&b>1)o.obstacle={a:v(x-b/2,y,z),b:v(x+b/2,y,z),over:y+h/2,under:y-h/2};
 add(o,S.makeBox(v(x,y,z),S.v3(b/2,h/2,d/2)));
 }
 const trim=(...args)=>box('',...args);
 box('Carpet',0,-.25,0,38,.5,38,0x252144);
 box('Ceiling',0,23,0,38,2,38,night);
 for(const i of [-1,1]){
 box('Wall',i*19,11,0,2,22,38,0x28264a);box('Wall',0,11,i*19,38,22,2,0x161738);
 for(const y of [1,20]){
 trim(17.94*i,y,0,.14,.1,36,i>0?pink:aqua);trim(0,y,17.94*i,36,.1,.14,i>0?pink:aqua);
 }
 for(let j=-16;j<=16;j+=4)trim(j,21.96,0,.12,.1,36,steel);
 }
 for(let j=-17;j<=17;j+=2){trim(j,.004,0,.02,.01,36,steel);trim(0,.004,j,36,.01,.02,steel)}
 box('Studio desk',0,6,-11,23,.65,11,steel);trim(0,6,-5.48,22.8,.09,.05,aqua);
 for(const i of [-1,1]){
 box('Trestle',i*10,3,-11,1,6,9,night);
 box('Nearfield',i*9,9.33,-14,3.2,6,3.3,night);
 for(const [y,r] of [[8.3,1.24],[11,.65]]){
 a.push(['r',i*9,y,-12.3,r,r,r,i<0?aqua:pink],['s',i*9,y,-12.35,r*.8,r*.8,.23,steel]);
 }
 }
 box('Monitor',0,12.5,-15,14,7.5,.72,night);box('Stand',0,7.5,-15,1,3,1,ice);
 box('Mechanical keys',-2,6.54,-7,11,.43,2.5,night);
 for(let i=0;i<16;i++)for(let j=0;j<4;j++)trim(-7+i*.66,6.81,-7.9+j*.58,.56,.17,.5,j===3&&i>4&&i<11?ice:[aqua,0x8a68ff,pink,0xffbb74][(i>>2)]);
 box('Mouse',5.3,6.66,-7,1.4,.7,2.3,ice);trim(5.3,7.02,-7,.16,.08,.6,pink);
 for(const [i,p] of w.planets.entries()){
 const x=p.c.x*.156,y=7.4+p.c.y*.097,z=-10.15+p.c.z*.046,r=p.r*.145;
 a.push(['s',x,y,z,r,r,r,p.colors[1]],['b',x,(y+6.3)/2,z,.026,y-6.3,.026,steel]);
 if(p.name==='Saturn')a.push(['r',x,y,z,1.23,1.23,1.23,0xffc567,1.21,0,-.33]);
 add(O('Model '+p.name,'rock'),S.makeSphere(v(x,y,z),r));
 }
 a.push(['s',0,8,-10,1,.4,1.2,ice],['s',0,8.25,-10,.73,.43,.7,night]);
 for(let i=0;i<6;i++)a.push(['r',0,7.98+i*.09,-10,1-i*.07,1-i*.07,1,[0xff365c,0xffd642,0x68ff76,0x54fff2,0x826cff,0xff62ca][i],PI/2]);
 add(O('Mini mothership','rock'),S.makeSphere(v(0,8,-10),.9));
 box('Bunk',-13,4,6,9,1,18,steel);box('Duvet',-13,5.05,6,9,1.15,17.8,0x664bc7);
 for(const x of [-16,-10])for(const z of [-2,14])box('Leg',x,2,z,.65,4,.65,ice);
 box('Pillow',-13,6.2,12,7,1.25,3.5,ice);
 for(let i=-2;i<10;i+=2)trim(-13,5.64,i,9,.04,.14,i%4?pink:aqua);
 for(let j=0;j<4;j++){
 box('Sample rack '+j,14,3+j*4,4,7.8,.45,8,steel);
 trim(14,3+j*4,8.02,7.8,.1,.05,j%2?pink:aqua);
 for(let i=0;i<3;i++)box('Cartridge',16.6-i*.69,4.5+j*4,5,.57,2.6-i*.35,4,[pink,ice,aqua][i]);
 }
 for(const x of [5,-4]){
 const y=x>0?7:14,z=x>0?3:-1,r=3.15,c=v(x,y,z);
 const o=O('Headset '+x,'gap',{gap:{c,n:S.v3(0,0,1),u:S.v3(1,0,0),hu:2.9,hv:2.9}});
 const point=i=>v(x+r*Math.cos(i*PI/16),y+r*Math.sin(i*PI/16),z);
 for(let i=0;i<32;i++)add(o,S.makeCapsule(point(i),point(i+1),.175));
 a.push(['r',x,y,z,r,r,r,x>0?pink:aqua]);
 for(const d of [-1,1])box('Ear cup',x+d*r,y,z,1,2.8,2,night);
 }
 return a;
}

 S.attachFrequencyRoom=w=>{w.furniture=bedroom(w);return w;};
function crossFrequency(d,q){
 const p=d.pos;
 if(p.x<150)crossMouth(d,q);
 const inside=p.x>150;
 if(!inside&&!d.world.sideBOpen)return;
 const z=inside?8:20;
 if((q.z<z)===(p.z<z))return;
 const f=(z-q.z)/(p.z-q.z),x=q.x+(p.x-q.x)*f-(inside?200:0),y=q.y+(p.y-q.y)*f-(inside?10:22);
 if(x*x+y*y>10.24)return;
 const k=inside?-1:1;p.x+=200*k;p.y-=12*k;p.z-=12*k;d.transits=(d.transits||0)+1;

}
 S.MAPS.frequency.afterStep=crossFrequency;
})(typeof window !== 'undefined' ? window : globalThis);
