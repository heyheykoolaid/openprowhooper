const egg={busy:0,fail:0,flat:0,spin:0,hover:0,desk:0,turn:0,relay:0,hits:0};
const screenshot=window.PW_MAPTHUMBS?.frequency;
let parent,room,gate,cow,saucer,retro,records,notice,clock=0,last=0;
function deskEyes(c){
 c.fillStyle='#130720';c.fillRect(0,0,768,320);c.fillStyle='#62ffe7';c.textAlign='center';c.textBaseline='middle';c.font='bold 104px monospace';
 c.fillText('BRO.',192,160,320);c.fillText("I’M WORKING.",576,160,325);
}
function install(base){
 parent=base;
 function prop(x,y,z,a){
 const g=new T.Group();playRoot.add(g);g.position.set(x,y,z);batch(g,a);return g;
 }
 const b=0x271735;
 const a=[['b',0,0,0,2,1,1,ice],['b',1.13,.48,0,.86,.84,.94,ice],['b',1.55,.3,0,.31,.46,1,pink],['b',-.3,.5,0,.76,.06,.9,b],['b',-1.1,-.05,0,.15,1,.1,b]];
 for(const i of [-1,1]){
 a.push(['b',1.21,.8,.47*i,.11,.16,.08,b],['b',.91,.94,i*.51,.36,.21,.4,b],['b',1.2,1,i*.33,.14,.39,.12,0xffce88],['b',.35,.12,i*.5,.57,.65,.05,b]);
 for(const j of [-1,1])a.push(['b',j*.68,-.71,i*.33,.25,.62,.25,ice],['b',j*.68,-1,i*.33,.28,.24,.28,b]);
 }
 cow=prop(-48,24,-63,a);
 const frame=[['b',0,0,0,3,1.1,4,night],['b',0,-1,0,1.7,1,5,ice],['b',0,-.65,0,1.9,1.94,.5,0xdd9053],['b',0,2,1,.12,4,.12,steel],['b',.63,4.47,1,.14,1.7,.14,steel,0,0,-.93],['s',0,.45,-1.9,1,1,1,0xce3449],['s',0,.45,-2.6,.6,.6,.6,night]];
 for(const x of [-3,3])for(const z of [-3,3]){
 frame.push(['r',x,0,z,2.85,2.85,5,ice,PI/2],['b',x/2,0,z/2,.39,.38,4.3,steel,0,Math.sign(x*z)*.785],['b',x,.72,z,4.9,.1,.5,pink,0,x*z],['s',x,0,z,.43,1,.43,0xcca975]);
 }
 retro=prop(53,19,53,frame);
 const panel=caption(playRoot,0,.57,0,1.55,.78,['OPW MOTHERSHIP SYSTEMS','PILOT   BOB     /     AUDIO   8BiT','ENGINEERING   ATLAS','LOGIC   CLAUDE','SYSTEM STATUS: SOMEHOW STILL WORKING']);panel.rotation.x=PI/2;
 egg.panel=panel;world.sideBOpen=location.hash==='#side-b';
}
function portal(){
 gate=new T.Group();parent.add(gate);
 for(let j=0;j<3;j++){
 const m=put(gate,new T.TorusGeometry(3.2+j*.17,.064,6,72,PI*1.85),ink([aqua,pink,0xffdd86][j]),0,0,0);m.rotation.z=j*2;
 }
 const disk=put(gate,new T.CircleGeometry(3.19,56),ink(0x8b51f7),0,0,0);disk.material.transparent=true;disk.material.opacity=.24;disk.material.depthWrite=false;
}
function vinyl(){
 records=new T.Group();playRoot.add(records);records.position.set(12,16,-35);records.rotation.z=-.32;
 for(const r of [8.4,12.9]){
 const disc=put(records,new T.RingGeometry(r-1.68,r+1.68,96),ink(0x140f29),0,0,0);disc.rotation.x=PI/2;
 disc.material.transparent=true;disc.material.opacity=.74;disc.material.depthWrite=false;
 for(const j of [-1.54,-1,-.7,.7,1,1.54])put(disc,new T.RingGeometry(r+j-.04,r+j+.04,96),ink(Math.abs(j)>1?[pink,aqua][+(r>10)]:steel),0,0,0);
 for(let k=0;k<3;k++)put(disc,new T.RingGeometry(r-1.5,r+1.5,8,1,k*2.094,.13),ink(steel),0,0,0);
 }}
function intercept(){
 const s=window.shipAudioState?.(),c=s?.ctx;
 if(c?.state!=='running'||!window._master||!s.volume)return;
 for(let i=0;i<3;i++)for(const bang of [false,true]){
 const t=c.currentTime+i*.78+(bang?.45:0),o=c.createOscillator(),g=c.createGain();
 o.type=bang?'triangle':'sawtooth';o.frequency.setValueAtTime(bang?210:110,t);o.frequency.exponentialRampToValueAtTime(bang?39:474,t+(bang?.13:.44));
 g.gain.setValueAtTime(.001,t);g.gain.linearRampToValueAtTime((bang?.15:.024)*s.volume,t+.021);g.gain.exponentialRampToValueAtTime(.0001,t+(bang?.17:.46));
 o.connect(g);g.connect(window._master);o.start(t);o.stop(t+.49);
 }}
function step(d,q){
 if(d.crashed&&!egg.down&&d.crashReason==='impact'&&d.impactOwner>=0){
 egg.hits=d.impactOwner===egg.owner&&clock-egg.hit<15?egg.hits+1:1;egg.owner=d.impactOwner;egg.hit=clock;
 if(egg.hits===5){egg.fail=4.25;egg.hits=0}
 }
 egg.down=d.crashed;
 const p=d.pos;if(p.x>150||Math.abs(p.z-q.z)>1)return;
 for(let i=0;i<2;i++){
 const a=world.relays[i];if((q.z<a.z)===(p.z<a.z))continue;
 const dx=p.x-a.x,dy=p.y-a.y;
 if(Math.hypot(Math.abs(dx)-3.85,Math.abs(dy)-3.85)>2.85)continue;
 const key=i*4+(dx>0?2:0)+(dy>0?1:0);
 egg.relay=key===[1,3,4][egg.relay]?egg.relay+1:key===1?1:0;
 if(egg.relay===3){egg.relay=0;intercept()}
 }}
function trick(r,n,p){
 if(p.x>150)return;
 window.shipTrick?.(r.name,r.obstacle,n,p);
 if(n>=8)world.sideBOpen=true;
 if(egg.chain!==combo.names){egg.chain=combo.names;egg.mask=0}
 if(/matty/i.test(r.name)){
 const match=/Saturn ring (8\.4|12\.9)/.exec(r.obstacle);
 if(match)egg.mask|=match[1]==='8.4'?1:2;
 if(egg.mask===3){egg.spin=7;egg.mask=0}
 }}
function events(t,dt){
 const p=drone.pos,v=drone.vel,speed=Math.hypot(v.x,v.y,v.z);
 const over=p.y>16&&p.y<42&&p.x*p.x+p.z*p.z<100&&speed<.45&&drone.armed;
 egg.hover=over?egg.hover+dt:0;
 if(egg.hover>=8&&!egg.abduct){
 egg.abduct=clock;egg.hover=0;
 if(!saucer){
 saucer=new T.Group();playRoot.add(saucer);
 batch(saucer,[['s',0,0,0,.88,.22,.88,ice],['s',0,.17,0,.45,.36,.45,steel],['r',0,-.07,0,.8,.8,.8,aqua,PI/2]]);
 const beam=put(saucer,new T.ConeGeometry(.67,2.4,24),ink(aqua),0,-1.2,0);beam.material.transparent=true;beam.material.opacity=.17;beam.material.depthWrite=false;egg.beam=beam;
 }
 egg.anchor=V(p.x,p.y,p.z);
 }
 if(egg.abduct){
 const f=clock-egg.abduct,k=Math.max(0,1-f)**2*11,h=Math.max(0,f-3.5)**2;
 saucer.visible=f<5;saucer.position.copy(egg.anchor).add(V(k-17*h,2.4+3*h+.12*Math.sin(f*8),-k-12*h));saucer.rotation.z=.11*Math.cos(f*6)+h;egg.beam.visible=f>1&&f<3.5;
 if(f>=5)egg.abduct=0;
 }
 egg.desk=Math.abs(p.x)<1.41&&Math.abs(p.z-12.2)<.52&&p.y>5.5&&p.y<5.72&&speed<.18?egg.desk+dt:0;
 if(egg.desk>.55&&egg.desk<1){egg.busy=3;egg.desk=2}
 const x=p.x+12,z=p.z+24,r=Math.hypot(x,z);
 if(r>2.65&&r<11&&Math.abs(p.y-9)<6&&!egg.flat){
 const f=drone.fwd(),angle=Math.atan2(z,x);
 if(egg.angle!=null&&v.x*f.x+v.z*f.z<-.2){
 const d=angle-egg.angle;egg.turn+=Math.atan2(Math.sin(d),Math.cos(d));
 }else if(speed>1&&v.x*f.x+v.z*f.z>.3)egg.turn=0;
 egg.angle=angle;
 if(Math.abs(egg.turn)>6*PI){egg.flat=9;egg.turn=0}
 }else{egg.turn=0;egg.angle=null}
 if(egg.flat&&!notice){
 notice=new T.Group();playRoot.add(notice);notice.position.set(-12,13,-24);
 caption(notice,0,0,0,5,1,['THEY WERE RIGHT']);batch(notice,[-1,1].map(i=>['b',i*3.4,0,0,1.7,.88,.1,0x4282f9]));
 }
 if(notice){notice.visible=!!egg.flat;if(egg.flat)notice.lookAt(p.x,p.y,p.z)}
 egg.earth.scale.y=egg.flat?.075:1;
 if(egg.spin&&!records)vinyl();
 if(records){records.visible=!!egg.spin;if(egg.spin)for(const [i,o] of records.children.entries())o.rotation.y=t*(i?-2:2)}
 if(egg.panel)egg.panel.visible=egg.panel.position.distanceToSquared(p)<100;
 cow.visible=cow.position.distanceToSquared(p)<1600;
 retro.visible=retro.position.distanceToSquared(p)<2500;
 if(cow.visible){cow.rotation.set(t*.12,t*.18,t*.22);cow.position.y=24+Math.sin(t*.27)}
 if(retro.visible){retro.rotation.set(.19*Math.sin(t*.3),.16*t,.16);retro.position.x=53+Math.sin(t*.11)*5}
}
function switchRoom(){
 const inside=drone.pos.x>150;
 if(inside&&!room)room=furnish(parent);
 playRoot.visible=!inside;if(room)room.visible=inside;
 if(world.sideBOpen&&!gate)portal();
 if(gate)gate.position.set(inside?200:0,inside?10:22,inside?8:20);
 return inside;
}
function tick(now){
 const t=now/1000,dt=Math.max(0,Math.min(.1,t-last));last=t;clock+=dt;
 for(const k of ['busy','fail','spin','flat'])if(egg[k])egg[k]=Math.max(0,egg[k]-dt);
 if(gate)gate.rotation.z=t*.76;
 if(switchRoom()){room.userData.animate(t);return}
 events(t,dt);window.shipTick?.(t);
}
function beforeRender(cam,p){if(!switchRoom())window.foldView?.(cam,p)}
