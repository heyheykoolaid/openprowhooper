const T=THREE,PI=Math.PI,V=(...a)=>new T.Vector3(...a);
function put(parent,g,m,x,y,z){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o;
}
const ink=c=>new T.MeshBasicMaterial({color:c,toneMapped:false,side:T.DoubleSide});
function artwork(root,x,y,z,w,h,paint){
 const a=document.createElement('canvas');a.width=768;a.height=384;paint(a.getContext('2d'));
 const m=ink(0xffffff);m.map=new T.CanvasTexture(a);m.map.colorSpace=T.SRGBColorSpace;
 return put(root,new T.PlaneGeometry(w,h),m,x,y,z);
}
function caption(root,x,y,z,w,h,lines){
 return artwork(root,x,y,z,w,h,c=>{
 c.fillStyle='#070924';c.fillRect(0,0,768,384);
 c.strokeStyle='#66ffe9';c.lineWidth=8;c.strokeRect(8,8,752,368);
 c.textAlign='center';c.textBaseline='middle';c.font='bold '+Math.round(270/lines.length)+'px monospace';
 lines.forEach((s,i)=>{c.fillStyle=i?'#8efcfc':'#ff769e';c.fillText(s,384,32+320*(i+.5)/lines.length,696)});
 });
}
// Static shapes share one instanced draw per geometry. Colliders use the same dimensions.
function batch(root,list){
 for(const [k,g] of [['b',new T.BoxGeometry()],['s',new T.SphereGeometry(1,16,10)],['r',new T.TorusGeometry(1,.055,8,56)]]){
 const a=list.filter(o=>o[0]===k);if(!a.length)continue;
 const m=new T.InstancedMesh(g,new T.MeshLambertMaterial(),a.length),obj=new T.Object3D();
 a.forEach(([,x,y,z,w,h,d,color,rx=0,ry=0,rz=0],i)=>{
 obj.position.set(x,y,z);obj.scale.set(w,h,d);obj.rotation.set(rx,ry,rz);obj.updateMatrix();
 m.setMatrixAt(i,obj.matrix);m.setColorAt(i,new T.Color(color));
 });root.add(m);
 }
}
const aqua=0x57fced,pink=0xff488f,night=0x161633,steel=0x373860,ice=0xa6c6ee;
function furnish(parent){
 const room=new T.Group();room.position.x=200;parent.add(room);batch(room,world.furniture);
 room.add(new T.HemisphereLight(0xfffaff,0x9b91ec,1.85));
 const l=new T.DirectionalLight(0xcffcff,2.12);l.position.set(-5,13,6);room.add(l);
 for(const [x,z,col] of [[-9,-9,aqua],[10,3,pink],[-10,10,0x794afa]]){
 const lamp=new T.PointLight(col,85,18);lamp.position.set(x,8,z);room.add(lamp);
 }
 const screen=artwork(room,0,12.5,-14.61,13.43,6.84,c=>{
 c.fillStyle='#050d29';c.fillRect(0,0,768,384);c.fillStyle='#65fff6';c.font='bold 41px monospace';c.fillText('OPEN PRO WHOOPER',55,85);
 for(let i=0;i<240;i++)c.fillRect(i*47%768,i*i%380,2,2);
 });
 if(screenshot){const img=new Image();img.onload=()=>{const m=screen.material.map,c=m.image.getContext('2d');c.drawImage(img,0,0,768,384);c.fillStyle='#070817cc';c.fillRect(0,0,768,45);c.fillStyle='#5cffe3';c.font='bold 25px monospace';c.fillText('OPW   /   INFINITE FREQUENCY        ● LIVE',24,31);m.needsUpdate=true};img.src=screenshot}
 const pilot=new T.Group();room.add(pilot);
 for(const x of [-.26,.26])for(const y of [-.13,.13])put(pilot,new T.TorusGeometry(.15,.036,5,12),ink(aqua),x,y,0);
 put(pilot,new T.BoxGeometry(.35,.25,.08),ink(pink),0,0,0);
 caption(room,0,14,17.95,12,6,['8BiT','AFTER HOURS','SIDE B   /   03:08']).rotation.y=PI;
 for(const i of [-1,1])caption(room,17.93*i,14,-9,9,5,['FREQUENCY  08','▁▂▅▆▇▅▂▃▆▃▂▅▇▃▁']).rotation.y=-i*PI/2;
 room.userData.animate=t=>{pilot.position.set(5.5*Math.sin(t*.83),12.5+2.3*Math.sin(t*1.66),-14.48);pilot.rotation.z=.55*Math.cos(t*1.66)};
 return room;
}
