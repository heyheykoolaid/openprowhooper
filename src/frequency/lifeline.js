function livingConsole(T,root,basic,decks){
 const V=(...a)=>new T.Vector3(...a),pi=Math.PI;
 const metal=(color,roughness,metalness,emissive=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive});
 const shell=metal(0x96bfc7,.34,.59,0x061523),under=metal(0x11162a,.39,.67,0x040511);
 const lip=metal(0x527994,.24,.72);
 const display=document.createElement('canvas');
 display.width=768;display.height=320;
 const ctx=display.getContext('2d'),map=new T.CanvasTexture(display);
 map.colorSpace=T.SRGBColorSpace;map.generateMipmaps=false;map.minFilter=T.LinearFilter;
 const glass=new T.MeshBasicMaterial({map,toneMapped:false});
 let frame=-1;
 function telemetry(t,energy,phase,cheer=0){
   if(Math.floor(t*12)===frame)return;
   frame=Math.floor(t*12);
   ctx.fillStyle='#030c20';ctx.fillRect(0,0,768,320);
   for(let x=0;x<768;x+=16){
     ctx.fillStyle='#0a2943';ctx.fillRect(x,0,1,320);
   }
   for(let y=0;y<320;y+=16)ctx.fillRect(0,y,768,1);
   for(const i of [0,1]){
     ctx.save();ctx.translate(192+384*i,160);
     const c=i?'#69dcff':'#5affc8';
     ctx.fillStyle=c;ctx.font='bold 19px monospace';
     ctx.fillText(cheer?(i?'COMBO!':cheer+' LINK'):(i?'TX / 08':'RX / 08'),-43,-36);
     ctx.font='bold 12px monospace';
     for(let j=-3;j<=3;j++){
       const n=(Math.floor(t*5)+j+4)*71;
       ctx.fillStyle='#37a7b7';
       ctx.fillText((n%256).toString(16).padStart(2,'0').toUpperCase(),-104,j*16);
       ctx.fillText((n%32).toString(2).padStart(5,'0'),72,j*16);
     }
     ctx.fillStyle=c;ctx.shadowBlur=7;ctx.shadowColor=c;
     if(i){
       for(let b=0;b<15;b++){
         const h=7+Math.floor((.5+.5*Math.sin(b*.86+phase*3))*(18+energy*33));
         ctx.fillRect(-58+b*8,21-h,5,h);
       }
     }else{
       ctx.strokeStyle=c;ctx.lineWidth=3;ctx.beginPath();
       for(let x=-64;x<65;x++){
         const k=x-27*Math.sin(phase*1.7);
         ctx.lineTo(x,5+Math.sin(x*.22+t*5)*3-(24+energy*16)*Math.exp(-k*k/28)+16*Math.exp(-((k-9)**2)/24));
       }
       ctx.stroke();
     }
     ctx.fillStyle='#cefff7';ctx.font='bold 14px monospace';
     ctx.fillText(i?'LINK '+Math.round(energy*99).toString().padStart(2,'0'):'SYNC '+(Math.floor(phase)%100).toString().padStart(2,'0'),-30,44);
     ctx.restore();
   }
   ctx.fillStyle='rgba(0,0,18,.17)';for(let y=0;y<320;y+=4)ctx.fillRect(0,y,768,1);
   if(egg.busy>0)deskEyes(ctx);
   map.needsUpdate=true;
 }
 telemetry(0,.25,0);
 const seam=basic(0x258e9e),ice=basic(0xb9fffa),blood=basic(0x53ffe0);
 const pulse={value:new T.Vector3()};
 const fiber=basic(0xffffff);
 fiber.onBeforeCompile=s=>{
   s.uniforms.life=pulse;
   s.vertexShader='varying float along;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n along=uv.x;');
   s.fragmentShader='varying float along;uniform vec3 life;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     float crest=pow(max(0.,cos(6.283185*(along-life.x))),6.);
     vec3 dye=.51+.49*cos(vec3(3.3,1.3,.35)+along*2.2+life.z);
     outgoingLight=mix(vec3(.018,.26,.32),dye,life.y*.8)+life.y*crest*vec3(.6,1.,.92);
     #include <opaque_fragment>`);
 };
 // Keep one draw per finish, with shared joints for the moving parts.
 const bones=[],arms=[];
 function joint(p,name){
   const b=new T.Bone();b.name=name;b.position.copy(p);root.add(b);bones.push(b);
   return bones.length-1;
 }
 const fixed=joint(V(0,0,0),'console'),head=joint(V(0,5.946,12.91),'head');
 let rig=head;
 const groups=new Map();
 function part(g,m,p,rot,scale){
   if(scale)g.scale(...scale);
   if(rot)g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
   if(p)g.translate(p.x,p.y,p.z);
   g.userData.rig=rig;
   if(!groups.has(m))groups.set(m,[]);
   groups.get(m).push(g);
 }
 const oval=(p,s,m,r)=>part(new T.SphereGeometry(1,32,20),m,p,r,s);
 const ring=(p,r,w,m,rot,scale)=>part(new T.TorusGeometry(r,w,8,40),m,p,rot,scale);
 const line=(pts,r,m,n=24)=>part(new T.TubeGeometry(new T.CatmullRomCurve3(pts),n,r,8,false),m);
 const center=V(0,6,12.91);
 const face=(a,b,h=0)=>V((.34+h)*Math.sin(a)*Math.cos(b)*(1+.33*Math.sin(b)),(.369+h)*Math.sin(b),-(.337+h)*Math.cos(b)*Math.cos(a)*(1+.13*Math.sin(b))+.065*Math.sin(b)).add(center);
 // Cut curved ceramic plates over a continuous recessed shell.
 function panel(side,lo,hi,left,right,h,mat){
   const g=new T.PlaneGeometry(1,1,28,24),p=g.attributes.position;
   for(let i=0;i<p.count;i++){
     const t=p.getY(i)+.5,u=p.getX(i)+.5,b=lo+t*(hi-lo);
     const a=left(t)+(right(t)-left(t))*(side>0?u:1-u);
     const q=face(side*a,b,h+.006*Math.sin(pi*t)*Math.sin(pi*u));
     p.setXYZ(i,q.x,q.y,q.z);
   }
   const idx=g.index.array;
   for(let i=0;i<idx.length;i+=3)[idx[i],idx[i+1]]=[idx[i+1],idx[i]];
   g.computeVertexNormals();part(g,mat);
 }
 panel(1,-pi/2,pi/2,()=>-pi,()=>pi,0,under);
 rig=fixed;
 const chest=V(0,5.65,12.47);
 oval(V(0,5.498,12.825),[.242,.242,.246],under);
 oval(V(0,5.735,12.85),[.113,.18,.11],lip);
 for(let i=0;i<4;i++)ring(V(0,5.66+i*.036,12.85),.117,.012,under,[pi/2,0,0]);
 oval(chest,[.115,.122,.056],under);
 ring(V(0,5.65,12.418),.086,.013,lip);
 ring(V(0,5.65,12.404),.064,.005,seam);
 part(new T.OctahedronGeometry(.044),blood,V(0,5.65,12.392),null,[.76,1.24,.6]);
 rig=head;
 const brow=face(0,.48,.003);
 oval(brow,[.035,.073,.018],under,[-.32,0,0]);
 part(new T.OctahedronGeometry(.023),blood,brow.clone().add(V(0,.003,-.018)),[-.32,0,0],[.68,1.83,.52]);
 // A recessed LED strip follows the jaw. Stagger the peak toward the corners.
 const smile=basic(0xffffff),smileBeat={value:new T.Vector2()};
 smile.onBeforeCompile=s=>{
   s.uniforms.smileBeat=smileBeat;
   s.vertexShader='varying float pixel;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n pixel=uv.x;');
   s.fragmentShader='varying float pixel;uniform vec2 smileBeat;\n'+s.fragmentShader.replace('#include <opaque_fragment>',`
     float beat=.5+.5*cos(6.28318*(smileBeat.x-.31*abs(2.*pixel-1.)));
     vec3 rainbow=.5+.5*cos(6.28318*(pixel*.86+vec3(0.,.667,.333)));
     outgoingLight=(.008+rainbow*rainbow)*(.38+smileBeat.y*beat*beat);
     #include <opaque_fragment>`);
 };
 const grin=x=>face(-.4*x,-.59+.117*x*x,.022);
 const jaw=under.clone(),expression={value:0};
 function widen(s){
   s.uniforms.expression=expression;
   s.vertexShader='uniform float expression;\n'+s.vertexShader.replace('#include <begin_vertex>',`
     #include <begin_vertex>
     float edge=clamp(abs(position.x)*10.,0.,1.);
     transformed.x*=1.+.36*expression;
     transformed.y+=expression*(.029*edge*edge-.006);
     transformed.z+=expression*.012*edge*edge;
   `);
 }
 jaw.onBeforeCompile=widen;
 const ledShader=smile.onBeforeCompile;
 smile.onBeforeCompile=s=>{ledShader(s);widen(s)};
 line(Array.from({length:21},(_,i)=>grin(i/10-1)),.019,jaw);
 for(let i=0;i<15;i++){
   const x=(i-7)/7,g=new T.BoxGeometry(.0108,.018-.006*x*x,.006);
   const uv=g.attributes.uv;
   for(let j=0;j<uv.count;j++)uv.setX(j,i/14);
   part(g,smile,grin(x).add(V(0,0,-.019)),[0,.4*x,-.48*x,'YXZ']);
 }
 for(const d of [-1,1]){
   rig=head;
   const P=(x,y,z)=>V(d*x,y,z);
   panel(d,-1.4,.28,t=>.012,t=>.51+.83*t,.011,shell);
   panel(d,.307,1.49,t=>.026+.101*Math.exp(-10*t),t=>.38+.73*(1-t)**2,.014,shell);
   panel(d,.32,1.46,t=>.43+.73*(1-t)**2,t=>1.52+.24*t,.009,lip);
   panel(d,-1.25,.22,t=>.66+.79*t,t=>1.95,.008,lip);
   panel(d,-1.45,1.49,t=>2.04,t=>3.1,.009,shell);
   line([face(d*.13,.32,.018),face(d*.08,.62,.018),face(d*.055,1.03,.018),face(d*.07,1.41,.018)],.004,seam);
   line(Array.from({length:24},(_,k)=>face(d*(.21+1.13*k/23),.291,.021)),.004,blood);
   const rot=[0,-d*.41,d*.51,'YXZ'];
   oval(P(.15,5.992,12.603),[.157,.104,.064],under,rot);
   const screen=new T.SphereGeometry(1,48,32);
   screen.scale(.147,.093,.069);
   screen.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
   const {position,uv}=screen.attributes;
   for(let i=0;i<position.count;i++)uv.setXY(i,(d>0?.25:.75)-position.getX(i)*1.63,.5+position.getY(i)*3.93);
   part(screen,glass,P(.15,5.992,12.598));
   for(let k=0;k<3;k++){
     line([face(d*(.55+.16*k),-.347+.056*k,.016),face(d*(.58+.16*k),-.41+.056*k,.016),face(d*(.62+.16*k),-.45+.056*k,.016)],.005,k===0?seam:under);
   }
   // Recess the headset into the temples, with a signal port in each cup.
   const axis=[0,pi/2,0];
   oval(P(.36,6,12.92),[.089,.151,.158],under);
   ring(P(.397,6,12.92),.131,.014,lip,axis);
   ring(P(.423,6,12.92),.095,.007,blood,axis);
   ring(P(.442,6,12.92),.065,.009,shell,axis);
   // The speaker feeds the neural port. A second return line closes the circuit.
   rig='cable';
   const feed=[P(1.88,6.023,13.35),P(1.62,6.198,13.29),P(1.23,6.15,13.25),P(.85,5.975,13.16),P(.62,5.947,12.99),P(.42,6,12.92)];
   line(feed,.047,under,48);
   line(feed.map(q=>q.clone().add(V(0,.014,-.049))),.011,fiber,48);
   line(feed.map(q=>q.clone().add(V(0,-.03,-.034))),.005,lip,48);
   const path=new T.CatmullRomCurve3(feed);
   for(const t of [.06,.09,.34,.62,.8,.91,.945,.98]){
     const g=new T.TorusGeometry(.05,.009,7,20);
     g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),path.getTangentAt(t)));
     part(g,lip,path.getPointAt(t));
   }
   const crown=[P(.19,6.27,12.87),P(.34,6.382,12.99),P(.53,6.358,13.15),P(.84,6.123,13.24),P(1.3,6.02,13.35),P(1.73,6.02,13.35)];
   line(crown,.023,under);
   line(crown.map(q=>q.clone().add(V(0,0,-.025))),.007,fiber);
   rig=fixed;
   oval(P(.201,5.684,12.89),[.066,.089,.086],under);
   ring(P(.213,5.692,12.824),.046,.009,lip);
   for(let i=0;i<3;i++){
     const rib=[P(.07,5.677-.041*i,12.466),P(.15+.025*i,5.688-.034*i,12.535),P(.226+.018*i,5.73-.042*i,12.71),P(.214,5.692-.048*i,12.9)];
     line(rib,.018,i===1?lip:shell);
   }
   const arm=[P(.207,5.653,12.822),P(.36,5.637,12.613),P(.465,5.603,12.483),P(.613,5.557,12.256)];
   const upper=joint(arm[0],'shoulder'+d),lower=joint(arm[2],'elbow'+d),hand=joint(arm[3],'wrist'+d);
   const side={d,arm,upper,lower,hand,deck:decks[arms.length],spin:0};
   arms.push(side);
   rig=upper;
   line(arm.slice(0,3),.056,lip);
   rig=lower;
   oval(arm[2],[.066,.061,.069],under);
   line(arm.slice(2).concat([P(.63,5.562,12.235)]),.046,shell);
   const nerve=[P(.63,5.559,12.215),P(.514,5.623,12.36),P(.396,5.67,12.535),P(.274,5.69,12.618),P(.18,5.688,12.518),P(.08,5.666,12.424)];
   rig=side;
   line(nerve,.016,under);line(nerve.map(q=>q.clone().add(V(0,.006,-.014))),.007,fiber);
   rig=hand;
   for(let j=0;j<3;j++){
     const x=.594+j*.036;
     line([arm[3],P(x,5.58,12.194),P(x+.025,5.557,12.119+j*.023)],.013,lip);
   }
 }
 root.updateMatrixWorld(true);
 const project=makeProjection(T,root,groups,head,[shell,lip,glass,smile,jaw,blood,seam,ice]);
 const skeleton=new T.Skeleton(bones);
 const smooth=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 for(const [material,list] of groups){
   const g=new T.BufferGeometry(),idx=[];
   let offset=0;
   for(const a of list){
     const count=a.attributes.position.count;
     if(a.index){for(const i of a.index.array)idx.push(i+offset);}
     else for(let i=0;i<count;i++)idx.push(offset+i);
     offset+=count;
   }
   g.setIndex(idx);
   const ids=new Uint16Array(offset*4),weights=new Float32Array(offset*4);
   let j=0;
   for(const a of list){
     const binding=a.userData.rig,p=a.attributes.position;
     for(let i=0;i<p.count;i++,j+=4){
       let primary=binding,secondary=fixed,mix=0;
       if(binding==='cable'){
         primary=head;mix=smooth((Math.abs(p.getX(i))-.5)/.86);
       }else if(typeof binding==='object'){
         // The wrist line follows the hand, flexes at the elbow and ends at the static chest.
         const v=a.attributes.uv.getX(i);
         if(v<.32){primary=binding.hand;secondary=binding.lower;mix=smooth(v/.32);}
         else {primary=binding.lower;mix=smooth((v-.32)/.48);}
       }
       ids[j]=primary;ids[j+1]=secondary;weights[j]=1-mix;weights[j+1]=mix;
     }
   }
   g.setAttribute('skinIndex',new T.Uint16BufferAttribute(ids,4));
   g.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
   for(const attr of ['position','normal','uv']){
     const size=list[0].attributes[attr].itemSize,buf=new Float32Array(offset*size);
     let i=0;
     for(const a of list){buf.set(a.attributes[attr].array,i);i+=a.attributes[attr].array.length;}
     g.setAttribute(attr,new T.BufferAttribute(buf,size));
   }
   const piece=new T.SkinnedMesh(g,material);
   piece.bind(skeleton,new T.Matrix4());
   piece.boundingSphere=new T.Sphere(V(0,6,12.9),2.3);
   root.add(piece);
 }
 let last=0,energy=0,flow=0,vitality=0;
 const animate=consoleMotion(T,bones,head,arms);
 return (t,gain,bands,p,reaction={})=>{
   const dt=Math.max(0,Math.min(.1,t-last));last=t;
   const phase=window.shipBeat?.(t)??t*.45;
   const live=!!window.shipAudioState?.().playing;
   const drive=live?(bands?.[0]??(.45+.25*Math.cos(phase*pi))):.12;
   vitality+=((live?1:0)-vitality)*(1-Math.exp(-dt/.65));
   energy+=(drive-energy)*(1-Math.exp(-dt/.21));
   const joy=reaction.joy||0;
   expression.value=joy;
   smileBeat.value.set(phase%1,gain*(vitality*(.38+.64*energy)+joy*.45));
   if(egg.busy>0)bones[head].rotation.set(-.58,0,0);else animate(t,dt,p,phase,live,vitality,energy,joy);
   project(egg.fail>0?{count:-1,age:4.25-egg.fail}:reaction,p,gain,phase,dt);
   telemetry(t,energy,phase,joy>.7?reaction.count:0);
   flow+=dt*(.16+vitality*(.36+.5*energy));
   pulse.value.set(flow%1,gain*(.22+.29*vitality+.62*energy),.35*Math.sin(t*.31));
   const heartbeat=.5+.5*Math.cos(phase*pi);
   blood.color.setRGB(.055,.86,.79).multiplyScalar(.73+gain*(.14*heartbeat+.44*energy+.21*vitality));
 };
}

function consoleMotion(T,bones,head,arms){
 const V=(...args)=>new T.Vector3(...args),pi=Math.PI,neck=bones[head];
 const ease=x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x)};
 const limit=(a,b)=>Math.max(-b,Math.min(b,a));
 const yAxis=V(0,1,0),axis=V(),pole=V(),delta=V(),rest=V();
 const stand=neck.position.clone(),gaze=V();
 let lastLook=-10,near=false,yaw=0,pitch=0,phrase=0,previous=null;
 for(const a of arms){
   a.l1=a.arm[0].distanceTo(a.arm[2]);a.l2=a.arm[2].distanceTo(a.arm[3]);
   a.offset=V(-.124*a.d,0,.092);
 }
 return (t,dt,p,phase,live,mix,energy,joy=0)=>{
   const advance=previous===null?0:phase-previous;
   previous=phase;
   if(live)phrase+=advance>=0&&advance<.6?advance:0;
   const beat=phrase*2*pi,cycle=phrase%8;
   const nod=Math.cos(beat-.35),sway=Math.sin(beat*.25);
   const distance=stand.distanceTo(p),front=p.z<stand.z-.4;
   if(!near&&front&&distance<5.8&&Math.abs(p.y-6)<3.4){
     near=true;
     if(t-lastLook>7){lastLook=t;gaze.copy(p);}
   }
   if(distance>7||!front)near=false;
   const age=t-lastLook;
   if(joy>.025||age<.82&&front&&distance<7)gaze.lerp(p,1-Math.exp(-dt*11));
   const watch=Math.max(joy,ease(age/.23)*(1-ease((age-.78)/.64)));
   const dx=gaze.x-stand.x,dz=stand.z-gaze.z;
   const aim=Math.max(.24*joy-.35*(1-joy),limit(Math.atan2(gaze.y-stand.y,Math.hypot(dx,dz)),.47));
   const groove=-.085+mix*(-.105-(.085+.064*energy)*nod);
   const follow=1-Math.exp(-dt*19);
   yaw+=((1-watch)*mix*.21*Math.sin(beat*.125)-watch*limit(Math.atan2(dx,Math.max(.65,dz)),.75)-yaw)*follow;
   pitch+=((1-watch)*groove+watch*(aim-.024*nod*mix)-pitch)*follow;
   neck.rotation.set(pitch,yaw,mix*.075*sway*(1-watch),'YXZ');
   neck.position.copy(stand);neck.position.x+=.019*sway*mix;
   neck.position.y+=.012*mix*(1-nod);
   for(const a of arms){
     const {d,arm,upper,lower,hand,deck,l1,l2}=a;
     const local=(cycle+(d>0?4:0))%8;
     const grip=ease(local/.42)*(1-ease((local-3.2)/.55));
     const scratch=d*grip*(.46*Math.sin(beat)+.13*Math.sin(beat*2));
     const angle=mix*(scratch+(1-grip)*.11*Math.sin(beat*.5));
     // The cue stripe follows the hand during scratches, then resumes free rotation.
     a.spin+=dt*mix*(1-grip)*3.49;
     deck.rotation.y=a.spin+mix*scratch;
     const wrist=bones[hand],elbow=bones[lower];
     wrist.rotation.y=angle;
     wrist.position.copy(a.offset).applyAxisAngle(yAxis,angle).add(deck.position);
     wrist.position.y=5.557+mix*(1-grip)*(.047+.016*sway*d);
     // Two-link reach. Keep the elbow outside the chest and the fingers on the vinyl.
     axis.subVectors(wrist.position,arm[0]);
     const reach=Math.min(l1+l2-.0001,axis.length());
     axis.normalize();
     wrist.position.copy(arm[0]).addScaledVector(axis,reach);
     const along=(reach*reach+l1*l1-l2*l2)/(2*reach);
     pole.set(d,.55,0);pole.addScaledVector(axis,-pole.dot(axis)).normalize();
     elbow.position.copy(arm[0]).addScaledVector(axis,along).addScaledVector(pole,Math.sqrt(Math.max(0,l1*l1-along*along)));
     bones[upper].quaternion.setFromUnitVectors(rest.subVectors(arm[2],arm[0]).normalize(),delta.subVectors(elbow.position,arm[0]).normalize());
     elbow.quaternion.setFromUnitVectors(rest.subVectors(arm[3],arm[2]).normalize(),delta.subVectors(wrist.position,elbow.position).normalize());
   }
 };
}
