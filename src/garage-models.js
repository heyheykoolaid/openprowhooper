// Garage only. Detailed components use millimetres inside a single scaled group.
// The game keeps the flight mesh and simulation dimensions.
function benchDetails(p,spec,tn,old,part) {
const T=THREE,tau=2*Math.PI,V=(...v)=>new T.Vector3(...v)
const groups=['frame','motors','props','board','camera','pack'],M=(col,metalness=.04,roughness=.37,extra={})=>new T.MeshStandardMaterial({color:col,metalness,roughness,...extra})
function put(g,obj,x=0,y=0,z=0){g.add(obj);obj.position.set(x,y,z);return obj}
function obj(g,geo,mat,...xyz){return put(g,new T.Mesh(geo,mat),...xyz)}
const group=(g,...xyz)=>put(g,new T.Group(),...xyz),cyl=(g,m,x,y,z,r,h,r2=r,n=r<1.25?10:r<2?16:32)=>obj(g,new T.CylinderGeometry(r,r2,h,n),m,x,y,z),box=(g,m,x,y,z,w,h,d)=>obj(g,new T.BoxGeometry(w,h,d),m,x,y,z)
function ring(g,m,x,y,z,r,t){const a=obj(g,new T.TorusGeometry(r,t,r<1.3?5:7,r<1.3?12:r<2?18:32),m,x,y,z);a.rotation.x=Math.PI/2;return a}
function tube(g,m,t,points){return obj(g,new T.TubeGeometry(new T.CatmullRomCurve3(points.map(a=>V(...a))),Math.max(6,points.length*3),t,t<.5?5:8,false),m)}
function label(g,text,x,y,z,w,h,bg,fg){
 const c=document.createElement('canvas');c.width=768;c.height=128;const ctx=c.getContext('2d')
 ctx.fillStyle=bg;ctx.fillRect(0,0,768,128);ctx.fillStyle=fg;ctx.font='italic 900 92px sans-serif';ctx.textAlign='center';ctx.fillText(text,384,99,734)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 return obj(g,new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}),x,y,z)
}
function rig(){
 const root=new T.Group(),r={root}
 for(const k of groups)r[k]=group(root)
 return r
}
const ice=M(0x6edcff,.09,.2,{transparent:true,opacity:.86,side:T.DoubleSide}),smoke=M(0xcfe8f9,.12,.17,{transparent:true,opacity:.72,side:T.DoubleSide}),blue=M(0x39aada,.48,.24),edge=M(0x97e5ff,.36,.19),steel=M(0xc2d0df,.65,.28),dark=M(0x171923,.26,.37),rubber=M(0x101019,.03,.69),gold=M(0xf3bb5f,.5,.25),wire=M(0xd1662e,.56,.29),white=M(0xe7f5ff,.06,.18,{side:T.DoubleSide,transparent:true,opacity:.83}),pcb=M(0x1b3238,.28,.5)
function turned(g,m,x,y,z,profile,count=32){
 return obj(g,new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),count),m,x,y,z)
}
function screw(g,x,y,z,r=1){
 cyl(g,steel,x,y,z,r,.53)
 for(let i=0;i<2;i++)box(g,dark,x,y+.275,z,r*1.32,.05,.23).rotation.y=.32+i*Math.PI/2
}
function stamp(t){
 const c=document.createElement('canvas');c.width=768;c.height=320
 const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,768,320)
 ctx.font='bold 50px sans-serif';ctx.fillStyle='#687580';ctx.fillText(t,64,109)
 ctx.fillStyle='#b5bdc5';ctx.fillText(t,65,111)
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 const m=white.clone();m.map=map;return m
}
const metal=M(0xd6d9e3,.32,.22)
function extrude(s,h){const geo=new T.ExtrudeGeometry(s,{depth:h,bevelEnabled:false,curveSegments:10});geo.translate(0,0,-h/2);return geo}
function hole(s,x,y,r){let path=new T.Path();path.absarc(x,y,r,0,tau,true);s.holes.push(path)}
function batch(parent){
 parent.updateWorldMatrix(true,true)
 const inv=parent.matrixWorld.clone().invert(),sets=new Map()
 parent.traverseVisible(o=>{
  if(!o.isMesh)return
  const mat=o.material,geo=o.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
  if(!sets.has(mat))sets.set(mat,{v:[],n:[],uv:[],ix:[]})
  const s=sets.get(mat),offset=s.v.length/3
  for(const [field,key] of [['position','v'],['normal','n'],['uv','uv']]){
   const att=geo.getAttribute(field);if(att)for(const val of att.array)s[key].push(val)
  }
  if(geo.index)for(const i of geo.index.array)s.ix.push(offset+i)
  else for(let i=0;i<geo.attributes.position.count;i++)s.ix.push(offset+i)
  geo.dispose()
 })
 parent.clear()
 for(const [mat,s] of sets){
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(s.v,3))
  geo.setAttribute('normal',new T.Float32BufferAttribute(s.n,3))
  if(s.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(s.uv,2))
  geo.setIndex(s.ix);obj(parent,geo,mat)
 }
}


const b=rig(), paint=spec.look||{}, airFrame=WHOOP_LOOK.frames[spec.frame].ring
b.root.scale.setScalar(.001)
const removed=new Set()
function replace(...tags){for(const k of tags)removed.add(k)}
function tint(mat){mat.color.setHex(part.frameC);if(paint.clear){mat.transparent=true;mat.opacity=.4;mat.depthWrite=false}}
if(spec.frame==='air65'){
// Reprofile the flange only, leaving the pilot's six spokes and cradle intact.
const shell=part.FM.clone().scale(1000,1000,1000).translate(0,4,0),points=shell.attributes.position
for(let i=0;i<points.count;i++){
 const x=points.getX(i),y=points.getY(i),z=points.getZ(i),dx=x-Math.sign(x)*22.981,dz=z-Math.sign(z)*22.981,r=Math.hypot(dx,dz)
 if(y<.15&&r>5&&r<17.9){
  const a=Math.atan2(-Math.sign(z)*dz,Math.sign(x)*dx)
  const candidates=[-1.58,-.58,1.19,2.94]
  const angle=candidates.reduce((u,v)=>Math.cos(a-u)>Math.cos(a-v)?u:v)
  const delta=Math.sin(a-angle)
  if(Math.abs(delta)<.22){
   const offset=.42*r*delta*Math.min(1,(r-5)/3,(17.9-r)/1.6)
   points.setXYZ(i,x+Math.sign(x)*Math.sin(angle)*offset,y,z+Math.sign(z)*Math.cos(angle)*offset)
  }
 }
 if(y<.15||r<=16.6||r>19)continue
 const k=Math.min(.84,(r-16.6)*.5)*Math.min(1,19-r)
 points.setXYZ(i,x-dx*k/r,y,z-dz*k/r)
}
shell.computeVertexNormals()
ice.opacity=.67;ice.roughness=.26;ice.color.setHex(0x83c5ec)
obj(b.frame,shell,ice)
const trim=M(0x94d3fa,.06,.22,{transparent:true,opacity:.84})
for(const {pos} of p.motors){
 const x=pos.x*1000,z=pos.z*1000
 for(const [ax,az,bx,bz] of [[3.04,-1.49,14.55,8.43],[-3.18,1.15,-12.48,11.34]]){
  const path=[[0,-9.12],[.28,-8.83],[.57,-7.61],[.8,-4.74],[.94,-1.73],[1,.58]].map(([f,y])=>V(x+Math.sign(x)*(ax+(bx-ax)*f),y,z-Math.sign(z)*(az+(bz-az)*f)))
  obj(b.frame,new T.TubeGeometry(new T.CatmullRomCurve3(path),10,.48,6,false),ice)
 }
 turned(b.frame,trim,x,0,z,[[17.05,3.74],[17.46,3.88],[17.45,3.99],[17.34,4.07],[16.64,4.07],[16.5,3.98],[16.5,3.84]],80)
 turned(b.frame,trim,x,-9.86,z,[[2.29,0],[2.25,-.14],[2.04,-.14],[2,0]],24)
}
for(let i=0;i<4;i++){
 const a=i*tau/4
 turned(b.frame,trim,17.8*Math.cos(a),4,17.8*Math.sin(a),[[1.34,-.16],[1.39,.04],[1.29,.16],[.94,.16],[.86,.07],[.86,-.19]],24)
}
batch(b.frame)

tint(ice);tint(trim);replace('frame')
}else if(['air65champ','air75'].includes(spec.frame)){
 const idx=Number(spec.frame==='air75')
const models=[['Air65 Champion',65,31,25.5,11.4,6.2,13.2,2.2],['75mm build',75,40,26,16.3,6.3,15.6,4.45]]
const [,span,prop,fc,w,h,H]=models[idx],bdy=b.frame
{
const b=bdy,sweep=new T.Group()
 const mat=M(idx?0xbfbdff:0xff89be,.07,.26,{side:T.DoubleSide,transparent:true,opacity:.79})
 const gloss=mat.clone();gloss.roughness=.16;gloss.opacity=.91
 const top=4.4,low=top-H,pad=low+.6,th=idx?1.4:.9,d=span/Math.sqrt(8),r=prop/2+(idx?.78:.72),R=idx?22.25:18.3,base=top-(idx?4.7:3.8),post=fc/Math.SQRT2
 const tube=(g,ps,rad,m=mat,n=10)=>obj(g,new T.TubeGeometry(new T.CatmullRomCurve3(ps.map(q=>V(...q))),n,rad,7,false),m)
 const lathe=(g,ps,x,z,m=mat,n=80)=>obj(g,new T.LatheGeometry(ps.map(q=>new T.Vector2(...q)),n),m,x,0,z)
 const peg=(x,z)=>lathe(b,[[.79,base],[1.83,base],[1.88,base+.22],[1.6,top-.42],[1.74,top-.28],[1.74,top-.08],[1.54,top],[.88,top],[.79,top-.12],[.79,base]],x,z,gloss,28)
 const ply=(g,s,th,y,m=mat)=>{const geo=new T.ExtrudeGeometry(s,{depth:th-.14,bevelSize:.07,bevelThickness:.07,bevelSegments:2,curveSegments:8});geo.rotateX(-Math.PI/2);obj(g,geo,m,0,y+.07,0)}
 const bore=(s,x,z,R)=>{const path=new T.Path();path.absarc(x,-z,R,0,tau,true);s.holes.push(path)}
 const path=(points)=>{const s=new T.Shape();points.forEach(([x,z],j)=>j?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s}
 const guide=M(0xcdf939,.05,.4,{transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false})
 const cable=M(0x18181d),gold=M(0xf7bb52,.4,.28),wires=new T.Group()
 for(const sx of [-1,1])for(const sz of [-1,1]){
 const x=sx*d,z=sz*d,g=group(b,x,0,z),angle=sz<0?0:Math.PI,pt=(k,r,y)=>[Math.sin(k)*r,y,Math.cos(k)*r]
 lathe(g,[[r,base+.13],[r+.12,base],[r+.49,base],[r+.61,base+.18],[r+.64,top-.69],[R-.18,top-.42],[R,top-.26],[R-.07,top-.06],[R-.18,top],[r+.19,top],[r+.05,top-.12],[r,base+.13]],0,0,mat,96)
 lathe(g,[[r+.57,base+.13],[r+.71,base+.22],[r+.68,base+.37],[r+.57,base+.42]],0,0,gloss)
 const mount=new T.Shape()
 if(idx)mount.absarc(0,0,5.36,0,tau,false)
 else{
 for(let j=0;j<3;j++){
 const k=angle+tau*j/3,center=pt(k,3.3,0)
 mount.absarc(center[0],-center[2],1.66,k-Math.PI/2-Math.PI/3,k-Math.PI/2+Math.PI/3,false)
 }
 mount.closePath()
 }
 bore(mount,0,0,idx?2.01:1.48)
 for(let j=0;j<3;j++){
 const k=angle+j*tau/3,[u,,v]=pt(k,3.3,0)
 bore(mount,u,v,.78)
 if(idx){const [aa,,bb]=pt(k+Math.PI/3,3.65,0);bore(mount,aa,bb,1.03)}
 }
 ply(g,mount,th,pad,gloss)
 const count=idx?6:3
 for(let j=0;j<count;j++){
 const k=angle+tau*j/count,stem=idx?5.1:4.55
 const q=[[stem,pad+th*.5],[stem+2.3,pad+th*.53],[r-4.7,pad+1.15],[r-1.72,base-5.05],[r-.34,base-2],[r+.26,base+.3]]
 tube(g,q.map(([l,y])=>pt(k,l,y)),idx?.61:.49)
 const collar=group(g);collar.rotation.y=k
 box(collar,mat,0,base+.22,r+.33,idx?1.88:1.5,1.06,.66)
 }
 const cy=base+(top-base)/2-.6
 const m=pad+th+1.07
 for(let j=-1;j<2;j++){
 const o=j*.69
 tube(wires,[[x-sx*3.1+o,m,z-sz*3.1-o*sx*sz],[sx*(d-5.8)+o,m-.47,sz*(d-5.2)-o*sx*sz],[sx*(d-8)+o,-3.8,sz*(d-7)-o*sx*sz],[sx*(d-r*.73)+o,-2.31,sz*(d-r*.75)-o*sx*sz],[sx*10.4+o,base-.9,sz*9.8-o*sx*sz],[sx*10.3+o,4.7,sz*9.44-o*sx*sz],[sx*8.5+o,5.37,sz*8.5-o*sx*sz]],.262,cable,30)
 cyl(wires,gold,sx*8.5+o,5.35,sz*8.5-o*sx*sz,.36,.24)
 }
 }
 for(const s of [-1,1]){
 peg(s*post,0);peg(0,s*post)
 const y=base+1.05,dist=Math.hypot(d-post,d),k=1-(r+.28)/dist
 for(const t of [-1,1]){
 const dx=post+(d-post)*k,dz=d*k
 tube(b,[[s*post,y,0],[s*(post+.65),y,t*dz*.55],[s*dx,y,t*dz]],.69)
 tube(b,[[0,y,s*post],[t*dz*.53,y,s*(post+.48)],[t*dz,y,s*dx]],.7)
 }
 const gap=d-r-.25
 tube(b,[[s*(d+5.1),y,-(gap+.95)],[s*(d+6.8),y,-gap*.55],[s*(d+7.45),y,0],[s*(d+6.8),y,gap*.55],[s*(d+5.1),y,gap+.95]],.77)
 tube(b,[[s*post,y,0],[s*(d+2),y,0],[s*(d+7.4),y,0]],.68)
 box(b,mat,0,y,s*d,2*gap+.5,1.72,1.1)
 ply(b,path([[-3,s*d],[3,s*d],[1,s*(d+3.1)],[-1,s*(d+3.1)]]),.84,y-.35)
 const rail=w/2+.49,floor=low+1,roof=floor+h,length=idx?13.2:11.1
 for(const y of [floor-.5,roof+.5])box(b,mat,s*rail,y,0,.98,1,length*2+1)
 for(const z of [-length,0,length]){
 box(b,mat,s*rail,(roof+floor)/2,z,.98,h+.4,1.13)
 tube(b,[[s*rail,roof,z],[s*rail,base-.62,z],[s*rail,base+.34,z]],.48)
 }
 tube(b,[[s*rail,base+.26,0],[s*(post-4),base+.28,0],[s*post,base+.33,0]],.72)
 for(const t of [-1,1])tube(b,[[s*rail,base+.2,t*length],[s*rail*.53,base+.4,t*(post-2.9)],[0,base+.42,t*post]],.6)
 for(const z of [length,length*.32]){
 box(b,mat,0,floor-.5,s*z,2*rail,1,1.09)
 if(z===length)box(b,mat,0,roof+.5,s*z,2*rail,1,1.07)
 }
 }
 for(const sx of [-1,1])for(const sz of [-1,1]){for(let i=0;i<3;i++){const angle=tau*i/3+(sz<0?0:Math.PI),x=sx*d+3.3*Math.sin(angle),z=sz*d+3.3*Math.cos(angle);cyl(wires,cable,x,pad-.19,z,1.03,.45);cyl(wires,gold,x,pad-.425,z,.55,.04,.55,6)}}
 batch(b);batch(wires);

tint(mat);tint(gloss);b.add(wires);part.cables=wires;replace('frame','wire')
}
}else if(spec.frame!=='killa65'){
 const idx=['fractal65','fractal75','fractal75pro','meteor65','meteor75','whoop75_2s','whoop85_2s'].indexOf(spec.frame)
 if(idx>=0){
const models=[
['Fractal 65','Fractal 65',31,0x98dfef],
['Fractal 75','Fractal 75',40,0xe2ecfc],
['Fractal 75 Pro','Fractal 75 Pro',45,0xf7cd69],
['Meteor65','Air65 Racing',35,0x289afb],
['Meteor75','75mm build',45,0xf74356],
['75 mm 2S','75mm 2S (Mobula7 style)',40,0x797d9d],
['85 mm 2S','85mm 2S (Mobula8 style)',51,0xff913a]]
const twill=()=>{
 const c=document.createElement('canvas');c.width=c.height=256
 const g=c.getContext('2d')
 for(let i=0;i<16;i++)for(let j=0;j<16;j++){
 const x=i*16,y=j*16,k=(i+j)%4<2,gr=g.createLinearGradient(x,y,x+(k?16:0),y+(k?0:16))
 gr.addColorStop(0,'#161925');gr.addColorStop(.48,k?'#555c68':'#373e4a');gr.addColorStop(1,'#242731')
 g.fillStyle=gr;g.fillRect(x,y,16,16)
 g.fillStyle='#ffffff14';for(let n=0;n<16;n+=3)g.fillRect(x+(k?n:0),y+(k?0:n),k?1:16,k?16:1)
 }
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(.092,.092);t.anisotropy=8;return t
}
const carbon=M(0xffffff,.22,.36,{map:twill()}),darkBody=M(0x1b1d28,.15,.43),steel5=M(0xd1d5da,.66,.22),ink5=M(0x10111a),copper5=M(0xeeb357,.46,.28)

 const [,,prop,shade]=models[idx],sp=spec,fr=idx<3,met=idx===3||idx===4,large=idx===6
 const bdy=b.frame
 {
 const b=bdy,sweep=new T.Group(),hardware=group(b),plate=group(b),ducts=group(b),cage=group(b),wires=group(b)
 const mat=M(shade,.02,large||idx===5?.25:.48,{side:T.DoubleSide,transparent:fr||met,opacity:fr?.75:met?.92:1}),gloss=mat.clone(),boot=M(fr?(idx===2?0xff7039:0x9557ed):shade,.02,.56)
 gloss.roughness=fr||met?.38:.17;gloss.opacity=fr?.93:1
 const rim=fr?gloss:mat,base=fr?carbon:mat
 const d=Math.abs(p.motors[0].pos.x)*1000,dz=Math.abs(p.motors[0].pos.z)*1000,py=old.pgs[0].position.y*1000
 const rad=prop/2,r=rad+(fr?1.15:met?1.08:1.41),R=r+(fr?.67:met?.77:1.74),high=py+(fr?1.24:met?1.48:2.7),low=fr?py-1.35:met?py-(idx===3?4.3:4.95):large?-2.8:-2.15
 const [length,bw,bh]=WHOOP_LOOK.batteries[sp.battery].d,hr=large?7.4:prop>35?6.25:5.36,bc=large?4.5:3.3
 const tube=(g,ps,rr,m,n=12)=>obj(g,new T.TubeGeometry(new T.CatmullRomCurve3(ps.map(q=>V(...q))),n,rr,7,false),m)
 const lathe=(g,profile,x,z,m,n=72)=>obj(g,new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),n),m,x,0,z)
 const hole=(s,x,z,r)=>{let q=new T.Path();q.absarc(x,-z,r,0,tau,true);s.holes.push(q)}
 const shape=ps=>{const s=new T.Shape();ps.forEach(([x,z],i)=>i?s.lineTo(x,-z):s.moveTo(x,-z));s.closePath();return s}
 const cut=(g,s,h,y,m)=>{const geo=new T.ExtrudeGeometry(s,{depth:h-.18,bevelSize:.09,bevelThickness:.09,bevelSegments:2,curveSegments:9});geo.rotateX(-Math.PI/2);obj(g,geo,m,0,y+.09,0)}
 const seat=(m,x,z,y,outer,inner,height)=>lathe(hardware,[[inner,y],[outer-.13,y],[outer,y+.12],[outer,y+height-.12],[outer-.13,y+height],[inner,y+height],[inner,y]],x,z,m,24)
 const fitted=(x,z,y,rr)=>{cyl(wires,steel5,x,y,z,rr,.39,rr,18);cyl(wires,ink5,x,y-.2,z,.51*rr,.032,.51*rr,6)}
 const sweepMat=M(0xd1ff39,.06,.3,{transparent:true,depthWrite:false,side:T.DoubleSide,opacity:.26})
 const pad=fr?-2.25:-1.55
 for(const sx of [-1,1])for(const sz of [-1,1]){
 const x=sx*d,z=sz*dz,g=group(ducts,x,0,z),hub=group(plate,x,0,z)
 const polar=(t,l,y)=>[Math.sin(t)*l,y,Math.cos(t)*l]
 if(fr||met){
 const lip=R-r
 lathe(g,workshopDuct(r,low,high,lip),0,0,mat,80)
 }else{
 lathe(g,[[r+.07,low],[r+.56,low],[r+.75,low+.24],[r+(fr?.53:.88),high-.78],[R-.11,high-.35],[R,high-.19],[R-.12,high],[r+.16,high],[r,high-.17],[r,low+.21],[r+.07,low]],0,0,mat,96)
 lathe(g,[[r+.53,low+.02],[r+.89,low+.08],[r+.89,low+.36],[r+.54,low+.57]],0,0,rim)
 }
 const mount=new T.Shape();mount.absarc(0,0,hr,0,tau,false)
 hole(mount,0,0,idx===0?1.42:1.8)
 const rot=Math.atan2(x,z),n=large?4:3
 for(let i=0;i<n;i++){
 const t=rot+tau*i/n,[u,,w]=polar(t,bc,0)
 hole(mount,u,w,large?.92:.81);fitted(x+u,z+w,pad-.19,1.02)
 const [v1,,v2]=polar(t+Math.PI/n,bc+.26,0)
 hole(mount,v1,v2,fr?.78:met?.91:1.04)
 if(fr){
 const [xx,,zz]=polar(t,hr-.74,0)
 seat(boot,x+xx,z+zz,-.8,.87,.39,.81)
 tube(g,[[hr-.72,-.19],[hr+1.46,.02],[r-3.55,.73],[r-.88,low-2.06],[r+.28,low+.22]].map(([l,y])=>polar(t,l,y)),.40,mat)
 }else{
 for(const side of [-1,1]){
 const dev=(met?.46:large?.31:.34)*side
 tube(g,[polar(t,hr-.62,-.76),polar(t+dev*.42,hr+2,-.96),polar(t+dev*.84,r-3.9,met?.42:low+.15),polar(t+dev,r+.22,met?low+.18:low+.86)],met?.44:.89,mat)
 }
 }
 }
 cut(hub,mount,1.5,pad,base)
 if(!fr) tube(plate,[[x,z],[x*.75,z*.75],[x*.46,z*.46],[x*.31,z*.31]].map(([a,b])=>[a,-1.22,b]),large?1.6:met?.79:1.18,mat)
 obj(sweep,new T.CircleGeometry(rad,96),sweepMat,x,py,z).rotation.x=-Math.PI/2
 ring(sweep,copper5,x,py,z,rad,.08)
 for(let j=-1;j<=1;j++){
 const dx=j*.62*sx,dy=-j*.62*sz
 tube(wires,[[x-sx*3.72+dx,.52,z-sz*3.72+dy],[x-sx*7+dx,.54,z-sz*6+dy],[sx*13.45+dx,.58,sz*12.95+dy],[sx*10.7+dx,2.2,sz*10.7+dy],[sx*8.4+dx,4.69,sz*8.4+dy]],.24,ink5)
 cyl(wires,copper5,sx*8.4+dx,4.68,sz*8.4+dy,.34,.2)
 }
 }
 const post=fr?16.3:11.8
 if(fr){
 for(const s of [-1,1]){
 const w=idx===0?1.87:idx===1?2.08:2.36
 for(const flip of [0,1]){
 const l=(flip?dz:d)-hr+.85,shift=s*(flip?d:dz)
 const rail=group(plate,flip?shift:0,0,flip?0:shift);rail.rotation.y=flip?Math.PI/2:0
 const half=w/2
 const sh=shape([[-l,-half-.94],[-l+3.7,-half],[-3.8,-half],[-2.4,-half-1.6],[2.4,-half-1.6],[3.8,-half],[l-3.7,-half],[l,-half-.94],[l,half+.94],[l-3.7,half],[3.4,half],[2.2,half+1.2],[-2.2,half+1.2],[-3.4,half],[-l+3.7,half],[-l,half+.94]])
 hole(sh,0,0,.84);cut(rail,sh,1.5,pad,carbon)
 }
 }
 const core=new T.Shape()
 const ps=[]
 for(let j=0;j<4;j++){
 const n=j%2?d:dz,k=j*Math.PI/2
 for(let [x,z] of [[-2.22,n-2.1],[-1.7,post+2.1],[-2.53,post+.92],[-2.38,post-1.76],[-1.23,post-3.2],[-1.23,4],[-4,1.23],[-post+3.2,1.23],[-post+1.76,2.38],[-post-.92,2.53],[-post-2.1,1.7],[-(j%2?dz:d)+2.1,2.22]])ps.push([x*Math.cos(k)-z*Math.sin(k),z*Math.cos(k)+x*Math.sin(k)])
 }
 const cross=shape(ps)
 for(const s of [-1,1]){hole(cross,s*post,0,1.05);hole(cross,0,s*post,1.05)}
 hole(cross,0,0,1.55);cut(plate,cross,1.5,pad+.002,carbon)
 const nose=shape([[-6,-dz+.9],[6,-dz+.9],[4.46,-dz-6.24],[2.77,-dz-7.1],[-2.77,-dz-7.1],[-4.46,-dz-6.24]])
 for(const s of [-1,1])hole(nose,2.8*s,-dz-4.78,.73)
 cut(plate,nose,1.5,pad+.012,carbon)
 const camZ=Math.max(-dz*.92,-26)
 box(cage,boot,0,-.22,camZ+.7,11.5,1.05,8.67)
 for(let s of [-1,1]){
 const m=group(cage,s*5.56,3.64,camZ+.68)
 const cheek=shape([[-4,-4.2],[4,-4.2],[4.1,.9],[2,3.88],[-2.1,3.88],[-4,1.1]])
 hole(cheek,0,.14,1.14)
 const t=group(m);t.rotation.z=Math.PI/2;t.rotation.y=Math.PI/2
 cut(t,cheek,1.28,-.64,boot)
 cyl(m,darkBody,0,0,0,1.04,1.65).rotation.z=Math.PI/2
 }
 seat(boot,0,dz-1,-.74,2.8,1.19,3.23)
 }else{
 const tray=met?shape([[-14,-13],[-13,-14],[-10,-14],[-6,-10],[0,-12],[6,-10],[10,-14],[13,-14],[14,-13],[14,-10],[10,-6],[12,0],[10,6],[14,10],[14,13],[13,14],[10,14],[6,10],[0,12],[-6,10],[-10,14],[-13,14],[-14,13],[-14,10],[-10,6],[-12,0],[-10,-6],[-14,-10]]):shape([[-14,-9],[-11,-14],[11,-14],[14,-11],[14,11],[11,14],[-11,14],[-14,11]])
 for(let sx of [-1,1])for(let sz of [-1,1]){
 hole(tray,11.8*sx,11.8*sz,.93)
 hole(tray,6.24*sx,6.24*sz,met?4.48:3.54)
 seat(gloss,11.8*sx,11.8*sz,met?-.99:-.7,1.92,.86,2.8)
 }
 hole(tray,0,0,met?3.55:3.7)
 cut(plate,tray,met?1.21:1.68,met?-2.06:-2.4,mat)
 for(const s of [-1,1]){
 const y=(high+low)/2
 for(const axis of [0,1]){
 const t=group(ducts);t.rotation.y=axis*Math.PI/2
 const dist=d-r-.28
 for(const u of [-1,1]){
 const a=met?3.2:5.2
 tube(t,[[-dist-.62,y,s*d+u*a],[-dist*.46,y,s*d+u*(a-1.38)],[dist*.46,y,s*d+u*(a-1.38)],[dist+.62,y,s*d+u*a]],met?.58:1.25,mat)
 }
 box(t,mat,0,y,s*d,1.5,met?2.3:4.4,met?4.6:8.8)
 tube(t,[[0,-1.3,(met?11:12)*s],[0,low+.7,s*(d-5)],[0,y,s*d]],met?.62:1.27,mat)
 if(!met)seat(gloss,axis?s*d:0,axis?0:s*d,y+1.3,1.85,.77,3)
 }
 }
 }
 const bottom=-3.5-bh-.2,ww=bw/2+.29,run=fr?Math.min(16,dz-4):met?11.8:idx===5?13.4:17.9
 for(const s of [-1,1]){
 const z=run*s,hh=fr?3.25:met?2.1:4.57,top=fr?-1.36:-1.96
 const shell=shape([[-ww-1.18,top],[ww+(fr||met?.86:1.18),top],[ww+(fr||met?.86:1.18),bottom+.66],[ww+.1,bottom-1.1],[-ww-.1,bottom-1.1],[-ww-1.18,bottom+.66]])
 shell.holes.push(shape([[-ww,-3.14],[-ww,bottom+1.03],[-ww+1,bottom],[ww-1,bottom],[ww,bottom+1.03],[ww,-3.14]]))
 const holder=group(cage,0,0,z);holder.rotation.x=-Math.PI/2
 cut(holder,shell,hh,-hh/2,boot)
 if(!fr){
 for(let u of [-1,1]){
 if(s===1)box(cage,mat,ww*u,bottom-.4,0,met?.82:1.27,met?.8:1.09,run*2)
 if(!met)tube(cage,[[u*(ww+.6),bottom+.3,z],[u*(ww+1.45),bottom*.56,z+2*s],[u*14,-1.22,s*14]],.85,mat)
 }
 }
 }
 part.cables=wires;for(const part of [plate,ducts,hardware,cage,sweep,wires])batch(part)

 tint(mat);tint(gloss);if(!fr)tint(boot);else if(!paint.frame)mat.color.setHex(WHOOP_LOOK.frames[spec.frame].duct)
 replace('frame');if(fr)replace('canopy')
 }
 }
}
// Shape and colours come from WHOOP_LOOK.motors, shared with the flight model. Here: printed name, KV, shaft and height.
const variants=[
 ['m0702ii_30k','0702',30000,4.2,8.55],['m0702ii_36k','0702',36000,3.4,8.55],
 ['evo_31k','EVO',31800,3.45,7.8],['evo_33k','EVO',33800,3.45,7.8],
 ['slrrrp','SLRRRP',29666,4.2,8.55],
 ['m0702se_23k','0702SE',23000,4.2,8.55],['m0702se_27k','0702SE',27000,4.2,8.55]
]
function wrap(data,base){
 const [id,name,kv]=data, evo=id.startsWith('evo'),champ=kv===36000||name==='0702SE'
 const c=document.createElement('canvas');c.width=2048;c.height=256
 const cx=c.getContext('2d');cx.fillStyle='#'+base.toString(16).padStart(6,'0');cx.fillRect(0,0,2048,256)
 function mark(t,x,y,w,size,outline=false){
 cx.save();cx.font='900 '+size+'px sans-serif';cx.translate(x,y);cx.transform(w/cx.measureText(t).width,0,-.11,1,0,0)
 cx.fillStyle=champ?'#33373c':'#fffaf1';cx.lineJoin='round'
 if(outline){cx.strokeStyle='#fff3dd';cx.lineWidth=5;cx.strokeText(t,0,0);cx.fillStyle='#242428'}
 cx.fillText(t,0,0);cx.restore()
 }
 for(let i=0;i<2;i++){
 const x=i*1024
 if(evo){
 mark('0702',x+362,145,338,113);mark(kv+' KV',x+360,202,327,52)
 mark('RCinPOWER',x+755,157,252,65);mark('E V O',x+119,151,182,57)
 }else if(!champ){
 mark('0702',x+315,125,291,99,true);mark('II',x+625,191,119,184,true)
 mark(kv+' KV',x+307,191,302,68,true);mark('BETAFPV',x+790,151,223,48)
 }else{
 mark(name,x+322,132,411,122);mark(kv+' KV',x+327,194,402,61);mark('BETAFPV',x+764,155,245,58)
 }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return M(0xffffff,.29,.29,{map})
}
// SLRRRP in hand-drawn letters, laser engraved: a burnt outline filled with fine scan lines. The purple drips run down from the rim.
function laserWrap(B,tall){
 const W=4096,H=512,mm=W/(tau*B.R),c=document.createElement('canvas');c.width=W;c.height=H
 const cx=c.getContext('2d'),ink='#d8d0e6'
 cx.fillStyle=hexOf(B.can);cx.fillRect(0,0,W,H)
 const R='M8 100V8H42Q64 8 64 31Q64 54 42 54H10M34 54L',letters=[
  ['M60 8H24Q6 8 6 27Q6 46 24 49L44 53Q62 57 62 76Q62 94 44 94H0',76],['M8 0V94H56',66],
  [R+'66 100',80],[R+'68 112',82],[R+'72 126',88],['M8 128V8H44Q68 8 68 33Q68 58 44 58H10',80]]
 const art=document.createElement('canvas');art.width=1500;art.height=400
 const a=art.getContext('2d'),all=new Path2D()
 let x=0
 for(const [d,w] of letters){all.addPath(new Path2D(d),new DOMMatrix([1,0,0,1,x,0]));x+=w}
 a.setTransform(2.55,0,-.36,2.15,75,30);a.lineJoin='miter';a.miterLimit=3
 a.strokeStyle=ink;a.lineWidth=20;a.stroke(all)
 a.globalCompositeOperation='destination-out';a.lineWidth=14.5;a.stroke(all)
 // scan lines, only inside the letters
 const fill=document.createElement('canvas');fill.width=art.width;fill.height=art.height
 const f=fill.getContext('2d');f.save();f.setTransform(a.getTransform());f.lineJoin='miter';f.miterLimit=3;f.lineWidth=14.5;f.strokeStyle='#fff';f.stroke(all);f.restore()
 f.globalCompositeOperation='source-in';f.fillStyle='#8f869f';f.fillRect(0,0,fill.width,fill.height)
 f.globalCompositeOperation='source-atop';f.fillStyle=ink;for(let y=0;y<fill.height;y+=7)f.fillRect(0,y,fill.width,4)
 a.setTransform(1,0,0,1,0,0);a.globalCompositeOperation='source-over';a.drawImage(fill,0,0)
 for(const at of [0,W/2]){
  cx.drawImage(art,at+40,140)
  cx.fillStyle=ink;cx.textAlign='left'
  cx.save();cx.transform(1,0,-.17,1,at+1535,0);cx.font='900 118px sans-serif';cx.fillText('0702',0,292,330)
  cx.font='bold 64px sans-serif';cx.fillText('29,666 KV',0,378,330);cx.fillRect(0,408,330,7);cx.restore()
  // drips: narrow necks, round heavy ends
  cx.fillStyle=hexOf(B.cut);cx.fillRect(at,0,W/2,16)
  for(const [p,w,len] of B.drips){
   const u=at+p*W/2,r=w*mm/2,b=len/tall*H,n=r*.62
   cx.beginPath();cx.moveTo(u-r*2.1,14);cx.quadraticCurveTo(u-n,18,u-n,Math.min(b*.5,60));cx.lineTo(u-r,b-r);cx.arc(u,b-r,r,Math.PI,0,true)
   cx.lineTo(u+n,Math.min(b*.5,60));cx.quadraticCurveTo(u+n,18,u+r*2.1,14);cx.fill()
   cx.fillStyle='#d9a8ff';cx.beginPath();cx.ellipse(u-r*.35,b-r*1.25,r*.17,r*.42,.2,0,tau);cx.fill();cx.fillStyle=hexOf(B.cut)
  }
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return M(0xffffff,.25,.27,{map})
}
// The straw in the drain, and three small sixes engraved round it.
function strawTop(g,B,y,H){
 const c=document.createElement('canvas');c.width=c.height=512
 const cx=c.getContext('2d');cx.fillStyle=hexOf(B.face);cx.fillRect(0,0,512,512);cx.fillStyle='#d8d0e6';cx.textAlign='center';cx.textBaseline='middle';cx.font='900 84px sans-serif'
 for(let i=0;i<3;i++){cx.save();cx.translate(256,256);cx.rotate(i*tau/3);cx.fillText('6',0,-196);cx.restore()}
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 obj(g,new T.RingGeometry(1.2,2.08,48),M(0xffffff,.4,.3,{map}),0,y-.27,0).rotation.x=-Math.PI/2
 turned(g,M(B.straw,.5,.14),0,0,0,[[1.34,y-.24],[1.22,y-.05],[1.22,H-.1],[1.12,H],[.72,H],[.62,H-.1],[.62,y-.2]],40)
}
const hexOf=v=>'#'+v.toString(16).padStart(6,'0')
// Cross sections in millimetres from the motor foot. XZ is the bell plane.
function machined(s,depth,bevel=.035){
 const geo=new T.ExtrudeGeometry(s,{depth,bevelEnabled:true,bevelSegments:1,bevelSize:bevel,bevelThickness:bevel,curveSegments:14})
 geo.rotateX(-Math.PI/2);return geo
}
// The machined top: upper faces, cut edges and flat ring each in their own finish.
function bellCrown(g,B,y,finish=.24){
 const t=bellTop(B),side={side:T.DoubleSide}
 obj(g,t.face,M(B.face,.45,finish,side),0,y,0);obj(g,t.cut,M(B.cut,.42,finish,side),0,y,0)
 if(t.ring)obj(g,t.ring,M(B.ring,.42,finish,side),0,y,0)
}
function oneMotor(index,hand=1){
 const data=variants[index],[id,,,shaft,H]=data,B={...WHOOP_LOOK.motors[id],hand},whirl=B.top==='whirl',evo=id.startsWith('evo'),{R,can:base,cut:accent,base:foot}=B
 const g=new T.Group(),red=M(accent,.31,.24),body=M(base,.33,.25),lower=M(foot,.28,.29),ink=whirl?laserWrap(B,H-1.3-3.35):wrap(data,base)
 const disk=new T.Shape()
 for(let j=0;j<3;j++){
 const a=j*tau/3
 disk.absarc(3.3*Math.cos(a),3.3*Math.sin(a),1.2,a-Math.PI/3,a+Math.PI/3,false)
 hole(disk,3.3*Math.cos(a),3.3*Math.sin(a),.69)
 }
 disk.closePath();hole(disk,0,0,1.32)
 obj(g,machined(disk,.88,.06),lower,0,.05,0).rotation.y=.45
 turned(g,steel,0,0,0,[[.66,.45],[.66,-.08],[1.21,-.08],[1.36,.08],[1.36,.63]],28)
 cyl(g,dark,0,.04,0,.66,.23);cyl(g,metal,0,-.12,0,.48,.2)
 const top=H-(evo?1.12:1.3),bottom=evo?3.44:3.35
 cyl(g,rubber,0,1.75,0,2.56,1.36,2.67)
 cyl(g,dark,0,1.45,0,3.47,.38)
 turned(g,lower,0,0,0,[[1.85,.88],[2.22,1.02],[2.33,1.78],[1.88,2.99]],28)
 cyl(g,steel,0,4,0,1.66,4.4)
 cyl(g,dark,0,top-.66,0,1.73,.32)
 ring(g,metal,0,top-.43,0,1.27,.11)
 for(let k=0;k<9;k++){
 const u=group(g);u.rotation.y=tau*k/9
 box(u,dark,2.59,4.32,0,1.98,2.61,1.12)
 box(u,dark,3.63,4.27,0,.38,2.79,1.88)
 // One continuous winding advances radially along the tooth.
 const corners=[[.493,1.225],[-.493,1.225],[-.493,-1.225],[.493,-1.225]]
 const path=[]
 for(let turn=0;turn<5;turn++){
  for(let j=0;j<4;j++)for(let l=0;l<=3;l++){
   const theta=(j+l/3)*Math.PI/2
   const [z,y]=corners[j]
   path.push(V(2.30+.201*(turn+(4*j+l)/16),4.32+y+.215*Math.sin(theta),z+.215*Math.cos(theta)))
  }
 }
 // Straight runs meet rounded corners without spline overshoot.
 const winding=new T.BufferGeometry()
 const tangents=path.map((v,i)=>path[Math.min(i+1,path.length-1)].clone().sub(path[Math.max(0,i-1)]).normalize())
 winding.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(path.length*21),3))
 winding.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(path.length*21),3))
 const ids=[]
 for(let i=0;i<path.length;i++){
  const axis=tangents[i],across=V(1,0,0).cross(axis).normalize(),along=axis.clone().cross(across)
  for(let j=0;j<=6;j++){
   const a=tau*j/6,n=across.clone().multiplyScalar(Math.cos(a)).addScaledVector(along,Math.sin(a)),v=path[i].clone().addScaledVector(n,.094),k=i*7+j
   winding.attributes.position.setXYZ(k,v.x,v.y,v.z)
   winding.attributes.normal.setXYZ(k,n.x,n.y,n.z)
   if(i&&j)ids.push(k-8,k-7,k,k-8,k,k-1)
  }
 }
 winding.setIndex(ids);obj(u,winding,wire)
 }
 const stator=new T.Group();for(const o of [...g.children])stator.add(o);batch(stator)
 for(let j=0;j<12;j++){
 const o=group(g);o.rotation.y=j*tau/12;box(o,rubber,R-.46,(top+bottom)/2,0,.33,top-bottom-.08,1.81)
 }
 const wall=obj(g,new T.CylinderGeometry(R,R,top-bottom,64,1,true),ink,0,(top+bottom)/2,0)
 wall.rotation.y=whirl?1.87:1.03
 turned(g,body,0,0,0,[[R-.26,bottom+.13],[R-.26,bottom],[R-.1,bottom-.06],[R,bottom],[R,bottom+.05]],48)
 turned(g,whirl?red:body,0,0,0,[[R-.03,top-.12],[R,top],[R-.07,top+.04],[R-.44,top+.04],[R-.44,top-.12]],64)
 bellCrown(g,B,top+.08)
 if(evo){
 const rim=new T.Shape();rim.absarc(0,0,1.62,0,tau,false);hole(rim,0,0,.56)
 for(let j=0;j<6;j++){const a=j*tau/6;const slot=new T.Path();slot.absellipse(1.16*Math.cos(a),1.16*Math.sin(a),.30,.15,0,tau,true,a);rim.holes.push(slot)}
 cyl(g,red,0,top+.742,0,1.56,.116)
 obj(g,machined(rim,.184,.021),body,0,top+.794,0)
 }
 if(whirl)strawTop(g,B,top+.08,H)
 else cyl(g,evo?body:metal,0,H-.28,0,evo?.72:.83,.54,evo?.81:1.01)
 const rod=B.shaft==null?null:M(B.shaft,.55,.3)
 cyl(g,rod||steel,0,H+shaft/2-.045,0,.5,shaft-.05,.5,32)
 cyl(g,rod||metal,0,H+shaft-.035,0,.42,.07,.5,32)
 batch(g);g.name="rotor";const unit=new T.Group();unit.add(stator,g);return unit
}

// Two shared geometries across the four motors. Preserve the spinning bell
// as a separate node for the bench and retain the lighter flight motors.
function studyMotor(){
 const unit=new T.Group()
 const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0))
 for(const [partIndex,[verts,indices]] of part.studies.slrrrp.entries()){
  const data=new DataView(bytes(verts).buffer), count=data.byteLength/12
  const geo=new T.BufferGeometry(),pos=new Float32Array(count*3),norm=new Float32Array(count*3),rgb=new Float32Array(count*3)
  for(let i=0;i<count;i++)for(let j=0;j<3;j++){
   const k=i*3+j
   pos[k]=data.getInt16(i*12+j*2,true)*.001
   norm[k]=data.getInt8(i*12+6+j)/127
   rgb[k]=(data.getUint8(i*12+9+j)/255)**2
  }
  for(const [name,values] of Object.entries({position:pos,normal:norm,color:rgb}))geo.setAttribute(name,new T.BufferAttribute(values,3))
  geo.setIndex(new T.BufferAttribute(new Uint16Array(bytes(indices).buffer),1))
  const piece=obj(unit,geo,M(0xffffff,.26,.4,{vertexColors:true,side:T.DoubleSide}))
  piece.name=partIndex?'rotor':'stator'
 }
 return unit
}
// Angles about +Y measured from +X. Keep the wire exit on the inward side
// by choosing the closest equivalent clocking of the three-lug foot.
function benchMount(x,z){
 const sx=Math.sign(x),sz=Math.sign(z)
 if(spec.frame==='air65'){
  // Centres of the three aperture loops in the imported Air65 mesh, in mm.
  // Opposite corners are half turns, not exact mirror images.
  const holes=(sx===sz ? [[-3.322,-.260],[1.487,2.847],[1.683,-2.932]]
                       : [[3.371,-.272],[-1.669,-2.885],[-1.503,2.838]])
    .map(([u,v])=>[sz*u,sz*v])
  // Fit the rigid bolt circle without moving the shaft off the prop axis.
  let cx=0,cz=0
  holes.forEach(([u,v],i)=>{
   const a=tau*i/3
   cx+=u*Math.cos(a)-v*Math.sin(a)
   cz+=u*Math.sin(a)+v*Math.cos(a)
  })
  const angle=Math.atan2(-cz,cx)
  // Split the sub-millimetre mesh discrepancy between the two clearances.
  const axes=holes.map(([u,v],i)=>{
   const a=angle+tau*i/3
   return [(u+3.3*Math.cos(a))/2,(v-3.3*Math.sin(a))/2]
  })
  return {angle,holes:axes}
 }
 if(['air65champ','air75'].includes(spec.frame))return {angle:z<0?-tau/4:tau/4}
 if(['fractal65','fractal75','fractal75pro','meteor65','meteor75','whoop75_2s'].includes(spec.frame))
  return {angle:Math.atan2(-z,x)}
 return null
}
function clockFoot(pattern,phase,preferred){
 if(!pattern)return preferred
 const base=pattern.angle-phase,step=tau/3
 return base+step*Math.round((preferred-base)/step)
}
function airBolts(g,holes){
 const hardware=group(g);hardware.name='hardware'
 for(const [x,z] of holes){
  cyl(hardware,steel,x,-.56,z,.46,1.9)
  // Heads seat underneath the 1.47 mm pad, slots facing the viewer below.
  const head=group(hardware,x,-1.735,z);head.rotation.x=Math.PI
  screw(head,0,0,0,.94)
 }
 batch(hardware)
}
const chosen=variants.findIndex(x=>x[0]===spec.motor)
if(chosen>=0&&!part.flight){
 // a whirlpool pulls inward whichever way its motor turns
 const study=spec.motor==='slrrrp' && part.studies?.slrrrp
 const template=study?studyMotor():oneMotor(chosen)
 p.motors.forEach(({pos,spin})=>{
 const x=1000*pos.x,z=1000*pos.z,g=group(b.motors,x,part.yM*1000,z)
 g.userData.focus=x>0&&z<0
 const motor=template.clone(),heading=Math.atan2(-Math.sign(x)*.46,-Math.sign(z)*.888)
 g.add(motor)
 const pattern=benchMount(x,z)
 // Blender's first bore is .27 radians from +Z, the procedural disk starts at .45 from +X.
 motor.children[0].rotation.y=clockFoot(pattern,study ? .27-tau/4 : .45,study?heading+Math.PI/4:0)
 if(study){
  motor.children[1].rotation.y=(z<0?Math.PI:0) + (spin>0?.27:-.27)
 }else{
  const boot=group(g);boot.rotation.y=heading
  box(boot,rubber,0,1.74,3.36,3.18,1.21,3.9)
 }
 if(pattern?.holes)airBolts(g,pattern.holes)
 // The procedural frames already supply their own fitted screw heads.
 if(pattern)return
 const hardware=group(g);hardware.name='hardware'
 for(let j=0;j<3;j++){
  const v=group(hardware);v.rotation.y=tau*j/3+.45
  cyl(v,steel,3.3,-.68,0,.54,1.45);screw(v,3.3,-1.51,0,.79)
 }
 batch(hardware)
 })

 replace('motor')
}
// Additional bell families. Radii and shoulders are visual estimates in mm.
// The rotor stack terminates at the fitted prop seat, even on custom builds.
const bellFamily={m0802_19k:'0802SE',m0802_27k:'M0802',m0802_16k:'0802',m1002_19k:'1002',m1102_13k:'1102',m1103_11k:'EX1103',m1003_15k:'ROBO 1003'}
const spindle=spec.motor.startsWith('m08')||!bellFamily[spec.motor] ? .5 : .75
function largeMotor(name){
 // Nine wound poles and twelve magnets (9N12P), like the real ones.
 const B=WHOOP_LOOK.motors[spec.motor],{R,can:color}=B,teeth=9,magnets=12
 const g=new T.Group(),shell=M(color,.46,.29),foot=M(B.base,.42,.29),print=new T.Color(color).getHSL({}).l>.4?'#2b2d33':'#f8fafc'
 const seat=(old.pgs[0].position.y-part.yM)*1000
 const hub=S.PARTS.props[spec.prop].d>=51?4.5:S.PARTS.props[spec.prop].d>=40?3.7:2.8
 const H=Math.min(name.includes('03')?9.2:8.2,seat-hub/2-.08),top=H-B.lift-.12,low=.4*H
 const pattern=benchMount(p.motors[0].pos.x,p.motors[0].pos.z)
 const face=new T.Shape(),bolt=(pattern||R<6)?3.3:4.25
 for(let i=0;i<3;i++){
  const a=i*tau/3,x=bolt*Math.cos(a),z=bolt*Math.sin(a)
  face.absarc(x,z,1.36,a-Math.PI/3,a+Math.PI/3,false);hole(face,x,z,.78)
  if(!pattern){cyl(g,steel,x,-.22,-z,.64,1.92);screw(g,x,-1.25,-z,.98)}
 }
 face.closePath();hole(face,0,0,1.5)
 obj(g,machined(face,.8),foot)
 turned(g,steel,0,0,0,[[.69,0],[1.36,0],[1.76,.55],[1.84,top],[.69,top]])
 cyl(g,dark,0,1,0,R*.59,.47)
 const mid=(1.36+top)/2
 for(let j=0;j<teeth;j++){
  const tooth=group(g);tooth.rotation.y=j*tau/teeth
  box(tooth,dark,R*.54,mid,0,R*.49,top-1.88,1.03)
  box(tooth,dark,R-.99,mid,0,.35,top-1.75,1.84)
  // Rounded, tightly wound loops on each laminated pole.
  for(let k=0;k<5;k++){
   const loop=ring(tooth,wire,2.24+k*(R-3.75)/4,mid,0,.71,.132)
   loop.rotation.set(0,Math.PI/2,0);loop.scale.y=(top-1.72)/1.42
  }
 }
 for(let i=0;i<magnets;i++){
  const magnet=group(g);magnet.rotation.y=tau*i/magnets
  box(magnet,rubber,R-.48,(low+top)/2,0,.35,top-low-.12,(R-.6)*.39)
 }
 const c=document.createElement('canvas');c.width=1536;c.height=128
 const ctx=c.getContext('2d')
 ctx.fillStyle='#'+color.toString(16).padStart(6,'0');ctx.fillRect(0,0,1536,128)
 for(let j=0;j<2;j++){
  let x=768*j+30
  ctx.fillStyle=print
  for(let k=0;k<3;k++)ctx.fillRect(x+16*k,23,9,82)
  ctx.font='italic 900 76px sans-serif';ctx.fillText(name,x+69,91,340)
  ctx.font='bold 51px sans-serif';ctx.fillText(S.PARTS.motors[spec.motor].kv+'KV',x+443,86,259)
 }
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4
 obj(g,new T.CylinderGeometry(R,R,top-low,48,1,true),M(0xffffff,.31,.31,{map:tex}),0,(low+top)/2,0)
 turned(g,shell,0,0,0,[[R-.33,top],[R-.33,low],[R-.17,low-.13],[R,low],[R,low+.04]],48)
 bellCrown(g,B,top)
 turned(g,B.ring?metal:M(B.face,.45,.24),0,H,0,[[spindle,-.58],[1.74,-.58],[1.52,-.28],[1.02,0],[spindle,0]])
 cyl(g,steel,0,(H+seat+hub/2+.26)/2,0,spindle,seat+hub/2+.26-H)
 batch(g)
 for(const {pos} of p.motors){
  const mount=group(b.motors,pos.x*1000,part.yM*1000,pos.z*1000)
  const fit=benchMount(mount.position.x,mount.position.z),heading=Math.atan2(-pos.x,-pos.z)
  const unit=g.clone()
  unit.rotation.y=clockFoot(fit,0,heading)
  mount.add(unit)
  if(fit?.holes)airBolts(mount,fit.holes)
  const boot=group(mount);boot.rotation.y=heading
  box(boot,rubber,0,1.46,R-.85,3.1,1.02,2.4)
 }
 replace('motor')
}
if(!part.flight&&bellFamily[spec.motor])largeMotor(bellFamily[spec.motor])
const types=[
 ['HQ Ultralight','HQ','31 mm · Broad paddle, softened shoulders and a short, rounded tip. Inspect the shallow pockets around the shaft.',[[1.87,2.85,0],[2.45,3.66,.16],[4,5.18,.49],[6.4,6.14,.67],[9,6.57,.61],[12.3,6.42,.25],[14.25,5.97,-.05],[14.95,5.3,-.18],[15.35,4.17,-.29],[15.49,2.22,-.36]],.64,.251,2.40,2.8],
 ['Gemfan 1207','1207','31 mm · Fine root, curved leading edge and low pitch. Look through the three windows in the hub.',[[1.94,2.46,0],[2.7,3.09,.32],[4.5,4.04,1.16],[6.8,4.8,1.85],[9.1,5.19,2.12],[11.3,5.04,1.81],[13.6,4.63,.99],[14.7,4.14,.29],[15.16,3.49,-.04],[15.49,2.32,-.25]],.49,.163,2.50,2.75],
 ['Gemfan 1219S','1219S','31 mm · The Racing reference. Steeper blade twist, swept tips and a recessed hub with three reinforcing ribs.',[[1.91,3.3,0],[2.6,3.94,.36],[4,5.22,.98],[6.4,6.28,1.27],[8.7,6.51,1.16],[11.5,5.92,.35],[14.7,4.83,-.74],[15.18,4.46,-.86],[15.41,3.69,-.92]],.77,.32,2.53,2.8]
]
// Generic catalog entries use family profiles, not manufacturer markings.
// Root and tip pitch (rad), peak chord and sweep (mm).
const fitted=S.PARTS.props[spec.prop]
const profile={
 p35_3b:[.56,.21,6.7,1.7],p40_2b:[.61,.21,8.4,1.2],p40_3b:[.56,.19,7.2,2.1],
 p45_2b:[.62,.22,9.1,1.65],p45_3b:[.58,.23,8.1,2.45],
 p51_3b:[.68,.28,9.7,2.6],p51_4b:[.59,.24,7.8,2.1],
 p31_3d:[.51,.22,6.4,0],p40_3d:[.55,.23,7.6,0]
}[spec.prop]
if(profile){
 const [start,end,width,sweep]=profile,r=fitted.d/2,hub=r>23?3.25:r>16?2.85:2.45
 const base=hub-.6
 const stations=[[0,.43,0],[.13,.68,.48],[.38,.94,1],[.59,1,.85],
  [.81,.93,.34],[.94,.78,-.12],[.986,.53,-.26],[1,.12,-.32]]
  .map(([t,w,s])=>[base+t*(r-base),w*width,s*sweep])
 types.push([fitted.name,String(fitted.d)+(fitted.rev?'D':'×'+fitted.blades),'',stations,start,end,hub,r>23?4.5:r>16?3.7:2.8])
}
const plastics=[]
function propShape(i,spin){
 const [title,code,note,stations,root,tip,R,H]=types[i],g=new T.Group(),h=H/2
 const resin=M(0xc3cedb,.04,.23,{side:T.DoubleSide,transparent:true,opacity:paint.props?.82:part.smoky?.64:.6}),cap=part.smoky?M(0x18181b,.05,.35):resin.clone()
 const mark=part.flight?resin:stamp(code),logo=part.flight?resin:stamp(profile?'OPW':i?'GF':'HQ')
 for(const m of [mark,logo]){m.transparent=true;m.opacity=resin.opacity;m.side=T.DoubleSide}
 plastics.push(resin,mark,logo);if(!part.smoky)plastics.push(cap)
 const open=i===1
 const rim=[[open?2.07:spindle,-h],[R-.13,-h],[R,-h+.14],[R,h-.35],[R-.13,h-.07],[R-.24,h],[R-.46,h],[R-.53,h-.13]]
 if(open)rim.push([2.07,h-.28],[2.07,-h])
 else rim.push([R-.53,h-(i?.55:.37)],[1.02,h-(i?.55:.37)],[.92,h],[spindle,h],[spindle,-h])
 turned(g,cap,0,0,0,rim,48)
 if(open)turned(g,cap,0,0,0,[[.5,-h],[.94,-h],[.94,h-.09],[.86,h],[.5,h],[.5,-h]],32)
 const curve=new T.CatmullRomCurve3(stations.map(q=>V(...q))),verts=[],idx=[],uv=[],N=part.flight?22:36,K=part.flight?12:20
 for(let j=0;j<=N;j++){
  const {x:r,y:w,z:s}=curve.getPoint(j/N),t=(r-stations[0][0])/(stations.at(-1)[0]-stations[0][0]),angle=tip+(root-tip)*Math.max(0,1-t)**1.55
  for(let k=0;k<K;k++){
   const a=tau*k/K,u=(1-Math.cos(a))/2,d=(u-.5)*w
   const arch=fitted.rev?Math.sin(a)*(.245-.145*t):Math.sin(Math.PI*u)*(.43-.235*t)*(i===1?.76:1)+Math.sin(a)*(.245-.145*t)*(1.25-.58*u)
   const z=-spin*(s+Math.cos(angle)*d-Math.sin(angle)*arch)
   const y=Math.sin(angle)*d+Math.cos(angle)*arch+(fitted.rev?0:-.14+.17*t*t)
   verts.push(Math.min(r,Math.sqrt((fitted.d/2)**2-z*z)),y,z);uv.push(t,spin>0?u:1-u)
   const n=j*K+k,m=j*K+(k+1)%K
   if(j<N)idx.push(n,m,n+K,m,m+K,n+K)
  }
 }
 for(let j=1;j<K-1;j++)idx.push(0,j+1,j,N*K,N*K+j,N*K+j+1)
 if(spin>0)idx.reverse()
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(idx);geo.computeVertexNormals()
 for(let j=0;j<fitted.blades;j++){
  const arm=group(g);arm.rotation.y=tau*j/fitted.blades
  if(open)box(arm,cap,1.49,-.02,0,1.22,H-.16,.42)
  else box(arm,cap,1.4,h-.21,0,1.05,.37,i?.34:.48)
  obj(arm,geo,[mark,logo,resin][j]||resin)
 }
 batch(g);return g
}

const propID=profile?3:['hq31ul','gf1207','gf1219s'].indexOf(spec.prop)
if(propID>=0){
 const blades=[propShape(propID,-1),propShape(propID,1)]
 for(const m of plastics)m.color.setHex(part.propC)
 p.motors.forEach(({pos,spin},i)=>{
 const g=group(b.props,pos.x*1000,old.pgs[i].position.y*1000,pos.z*1000)
 g.add(blades[spin>0?1:0].clone())
 })
 replace('prop')
}
if(!part.flight){
{
// The board and camera are the flight model's own (src/whoopkit.js); the Garage adds what only shows close up.
const air=spec.electronics==='air',boardY=part.boardY,leads=group(b.root),board=group(b.board,0,boardY,0),kit=spec.electronics==='matrix2' && part.studies?.matrix2
 ? part.studies.matrix2(THREE,document,kitBuilder,kitPlate,KIT_BOARDS.matrix2,KIT_POST)
 : kitBoard(spec.electronics)
board.add(kit)
if(part.vtxGap)put(board,kitVtx(part.camId,part.vtxGap),0,part.vtxGap,0)
if(air&&spec.frame==='air65'){
 const paths=[];for(const m of p.motors){
 const x=m.pos.x*1000,z=m.pos.z*1000,sx=Math.sign(x),sz=Math.sign(z)
 for(let i=-1;i<=1;i++){
  const u=sx*(sz<0?11.5+i*1.9:11.05+i*1.75),v=sz<0?-1.75:4.6-i*1.5
  box(board,gold,u,-.5,v,1.3,.12,1.7)
  cyl(board,steel,u,-.65,v,.5,.3)
  const cord=new T.CatmullRomCurve3([
    V(u,boardY-.6,v),V(u+.5*sx,2.61,v+.7*sz),
    ...[[13.36+i*1.55,.3,5.47-i*.78],[13.92+i*1.32,-1.72,7.62-i*.68],
    [15.72+i*1.06,-4.22,11.16-i*.54],[18.23+i*.85,-5.91,15.04-i*.44],
    [20.64+i*.73,-6.66,18.45-i*.38]].map(([a,b,c])=>V(a*sx,b,c*sz))])
  paths.push(cord)
  obj(leads,new T.TubeGeometry(cord,28,.27,7,false),rubber)
 }
}
 replace('wire');batch(leads);part.leads=leads
}
for(const q of kit.userData.labels){
 const turn=group(board,q.x,q.up,q.z);turn.rotation.y=q.ry||0
 label(turn,q.t,0,0,0,q.w,q.h,q.c||'#17191e',q.f||'#d8d9d2').rotation.x=-Math.PI/2
}
replace('board')
}
{
// screws, the camera's side screw, the antenna's bend and the camera lead
const hood=b.camera,[ex,ey,ez]=part.eye.map(v=>v*1000),eye=group(hood,ex,ey,ez),fr=!!WHOOP_LOOK.frames[spec.frame].fractal
if(!part.printed)eye.rotation.x=tn.camTilt*Math.PI/180
if(!fr&&!part.printed&&part.canKind!=='strap'){
 const front=part.canKind!=='lite'&&part.canKind!=='micro'&&part.canKind!=='meteor'
 for(let i=0;i<4;i++){
  if(i===2&&!front)continue
  const four=KIT_CANOPY[part.canKind]?.four,dist=four?part.post*1000:18.38
  const height=four?(part.canKind==='cheeky'&&i%2?7.62:6.56):6.15
  const mount=group(hood,Math.sin(i*tau/4)*dist,height+part.lift,Math.cos(i*tau/4)*dist)
  cyl(mount,steel,0,-.17,0,.56,1.66)
  turned(mount,metal,0,0,0,[[0,.51],[1.28,.51],[1.36,.61],[1.32,.81],[1.09,.99],[.73,1.08],[0,1.08]],24)
  for(let j=0;j<2;j++)box(mount,dark,0,1.08,0,1.68,.045,.34).rotation.y=.53+j*Math.PI/2
 }
 if(part.canKind==='bridge')cyl(eye,steel,0,-5.98,-.28,.5,4.56).rotation.z=Math.PI/2
}
if(hood.children.length)batch(hood)
}
if(['b260','b300','b450','b550','lava280','lava320'].includes(spec.battery)){
const sizes=[{m:280,len:54,weight:6.8,wh:'1.06'},{m:320,len:64,weight:8.2,wh:'1.22'}]
let size=0,duo=false,macro=false
function film(d,back){
 const c=document.createElement('canvas'),w=c.width=(d.len-11)*36,h=c.height=338,ctx=c.getContext('2d')
 const k='#101413',lime='#c9ea14',yellow='#ffdf13',green='#6abe22'
 function polygon(color,...a){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);ctx.closePath();ctx.fill()}
 function text(t,x,y,width,height,color,slant=0,stroke=0){
 ctx.save();ctx.font='italic 1000 150px Arial,sans-serif';let met=ctx.measureText(t)
 ctx.translate(x,y);ctx.transform(width/met.width,0,slant,height/(met.actualBoundingBoxAscent||110),0,0)
 if(stroke){ctx.lineWidth=stroke;ctx.strokeStyle=color;ctx.strokeText(t,0,0)}else{ctx.fillStyle=color;ctx.fillText(t,0,0)}
 ctx.restore()
 }
 ctx.fillStyle=k;ctx.fillRect(0,0,w,h)
 if(back){
 text('BETAFPV',46,130,438,76,lime)
 text('1S   LiHV   /   '+d.m+' mAh',46,246,580,52,'white')
 text('3.8 V',w-770,146,244,72,'white');text(d.wh+' Wh',w-770,242,254,47,lime)
 for(let j=0;j<5;j++)polygon(green,w-400+65*j,50,w-363+65*j,50,w-442+65*j,284,w-479+65*j,284)
 }else{
 const grd=ctx.createLinearGradient(0,h,w,0);grd.addColorStop(0,'#8ed223');grd.addColorStop(.45,lime);grd.addColorStop(1,yellow)
 ctx.fillStyle=grd;ctx.fillRect(0,0,w,h)
 for(let x=-200;x<w;x+=52)polygon('#69b21d',x,h,x+18,h,x+240,0,x+221,0)
 for(let i=0;i<24;i++){
 const x=i*w/22,y=91+Math.sin(i*1.9)*47
 polygon(i%3===0?'#283428':k,x-56,y,x+17,y-58,x+70,y-19,x+43,y+50,x-28,y+74)
 polygon('#17251c',x-20,y+83,x+24,y+58,x+68,y+105,x+52,y+177,x-38,y+121)
 }
 polygon(k,0,0,456,0,335,188,0,211)
 polygon(k,280,108,w-284,84,w-385,307,193,293)
 polygon(grd,w-232,0,w,0,w,h,w-435,h)
 for(let j=0;j<7;j++)polygon(k,w-25-j*46,338,w-4-j*46,338,w+49-j*46,264,w+26-j*46,264)
 text(String(d.m),30,139,257,109,'white');text('mAh',285,137,102,40,'white')
 text('95C',w-300,229,260,142,k)
 const cx=w*.49
 ctx.save();ctx.translate(cx,185);ctx.rotate(-.095)
 text('LAVA',-353,50,537,147,lime,-.12,5)
 text('II',198,48,132,145,yellow,-.12)
 text('LiHV   3.8V   '+d.wh+'Wh',-290,117,484,37,'white')
 ctx.restore()
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return M(0xffffff,.04,.31,{map})
}
function newPack(d){
 const parent=new T.Group(),g=group(parent,0,-6.3,3),L=d.len,D=L-11
 const foil=M(0xb9babc,.56,.27),cap=M(0x141618,.04,.31),plug=M(0x63c9ef,.02,.25),lip=M(0xdadfd9),filmEdge=M(0x99c123)
 function body(w,h,depth,z,r,m){
 const s=new T.Shape(),x=w/2,y=h/2
 s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y)
 obj(g,extrude(s,depth),m,0,0,z)
 }
 body(9.84,5.89,D+.02,-5.49,.74,foil)
 body(9.9,5.96,D-1.42,-5.24,.66,cap)
 for(const sign of [-1,1]){
 box(g,foil,sign*4.955,.18,-5.5,.09,.37,D-.23)
 box(g,filmEdge,sign*4.92,-1.67,-5.24,.07,.38,D-1.51)
 const face=obj(g,new T.PlaneGeometry(D-1.48,9.04),film(d,sign>0),0,sign*2.99,-5.24)
 face.rotation.order='YXZ';face.rotation.y=Math.PI/2;face.rotation.x=-sign*Math.PI/2
 }
 body(9.5,5.57,.35,-L/2+.22,.9,foil)
 body(10,6,6.1,L/2-8.01,.67,cap)
 body(9.85,5.83,.24,L/2-9.95,.64,rubber)
 for(const sign of [-1,1]){
 box(g,dark,sign*4.98,0,L/2-7.55,.04,2.4,3.95)
 for(let j=0;j<3;j++)box(g,rubber,sign*4.955,0,L/2-8.85+j*.78,.09,3.6,.22)
 }
 body(7.7,4.5,.95,L/2-4.81,.68,lip)
 const socket=new T.Shape()
 socket.moveTo(-3.5,-1.92);socket.lineTo(1.87,-1.92);socket.absarc(1.87,0,1.92,-Math.PI/2,Math.PI/2,false)
 socket.lineTo(-3.5,1.92);socket.quadraticCurveTo(-3.79,1.92,-3.79,1.6);socket.lineTo(-3.79,-1.6);socket.quadraticCurveTo(-3.79,-1.92,-3.5,-1.92)
 for(const x of [-1.87,1.87])hole(socket,x,0,1.26)
 obj(g,extrude(socket,4.45),plug,0,0,L/2-2.225)
 for(const x of [-1.87,1.87]){
 const socketGroup=group(g,x,0,L/2);socketGroup.rotation.x=Math.PI/2
 turned(socketGroup,gold,0,0,0,[[.81,-3.6],[1.24,-3.6],[1.24,-.46],[1.13,-.34],[.97,-.34],[.81,-.5],[.81,-3.6]],32)
 cyl(socketGroup,dark,0,-3.65,0,1.25,.1)
 for(const sign of [-1,1]){
 box(g,lip,x,sign*1.934,L/2-2.87,1.35,.032,.23)
 if(x>0)box(g,lip,x,sign*1.934,L/2-2.87,.23,.032,1.35)
 }
 }
 batch(parent);return parent
}
const packPart=S.PARTS.batteries[spec.battery],capText=String(packPart.cap),packV=packPart.hv?'3.8V':'3.7V',packWh=(packPart.cap*(packPart.hv?3.8:3.7)/1000).toFixed(2)
function printWrap(lava,back){
 const c=document.createElement('canvas');c.width=1500;c.height=300
 const ctx=c.getContext('2d'),ink='#15141a',white='#fafafa',blue='#28bbea',red='#ff491f'
 function poly(color,...p){ctx.fillStyle=color;ctx.beginPath();for(let i=0;i<p.length;i+=2)ctx.lineTo(p[i],p[i+1]);ctx.closePath();ctx.fill()}
 function type(str,x,y,size,w,color,outline=false){
  ctx.save();ctx.font='900 '+size+'px sans-serif';ctx.translate(x,y);ctx.scale(w/ctx.measureText(str).width,1)
  ctx.fillStyle=color;ctx.fillText(str,0,0)
  if(outline){ctx.strokeStyle=red;ctx.lineWidth=3;ctx.strokeText(str,0,0)}
  ctx.restore()
 }
 ctx.fillStyle=lava?ink:white;ctx.fillRect(0,0,1500,300)
 if(back){
  type('BETAFPV',45,102,84,420,lava?red:ink)
  type('1S   /   '+packV+'   /   '+capText+' mAh',47,208,62,695,lava?white:ink)
  type(packPart.hv?'LiHV':'LiPo',1030,165,150,412,lava?red:blue)
  type('RECHARGEABLE   •   '+packWh+' Wh',1035,239,39,412,lava?white:ink)
 }else if(!lava){
  poly(blue,850,0,1500,0,1500,300,610,300,775,132,645,166)
  poly(white,813,33,727,126,807,103,682,245,761,137,686,157)
  poly(blue,102,28,175,28,175,98,102,98)
  poly(white,142,28,121,68,140,63,129,98,161,51,139,57)
  type('BETAFPV',188,89,62,258,ink);type(capText,95,261,150,300,ink);type('mAh',404,257,66,146,ink)
  for(const [x,y,t,w] of [[860,88,capText==='300'?'30C/60C':'1S '+(packPart.hv?'LiHV':'LiPo'),215],[1195,88,packWh+' Wh',189],[860,249,packV,114]]){
   ctx.strokeStyle=white;ctx.lineWidth=6;ctx.strokeRect(x,y-43,43,43);type(t,x+61,y,51,w,white)
  }
  ctx.save();ctx.transform(1,0,-.19,1,50,0);type('BT2.0',1187,251,101,280,white)
  for(let j=0;j<3;j++)ctx.fillRect(1142+13*j,177,9,74);ctx.restore()
 }else{
  for(let x=-200;x<1500;x+=47)poly(red,x,300,x+26,300,x+226,0,x+200,0)
  poly(red,-20,53,238,0,1296,0,1500,68,1500,300,630,300)
  for(let i=0;i<21;i++){
   let x=i*77,y=83+x*.115
   poly(ink,x,y-71+i%4*8,x+57,y-55,x+85,y+8,x+56,y+58,x+4,y+47,x-12,y)
  }
  poly(ink,435,68,1020,108,961,253,400,195)
  ctx.save();ctx.transform(1,.09,-.31,1,70,-60);type('LAVA',480,218,163,520,ink,true)
  type('LiHV   80C   3.8V   '+packWh+'Wh',193,258,41,496,white);ctx.restore()
  type(capText,1100,124,125,260,white);type('mAh',1364,124,43,115,white)
 }
 const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
 return M(0xffffff,.02,.39,{map})
}
function makeCell(parent,lava){
 const g=group(parent,0,-6.07,3),[L,W,H]=WHOOP_LOOK.batteries[spec.battery].d,D=L-11.5
 const foil=M(0xbfc1c4,.32,.34),cap=M(lava?0x17171b:0x1ca6eb),plug=M(0xfffaf3)
 function body(w,h,d,z,r,m){
  const s=new T.Shape(),x=w/2,y=h/2
  s.moveTo(-x+r,-y);s.lineTo(x-r,-y);s.quadraticCurveTo(x,-y,x,-y+r);s.lineTo(x,y-r);s.quadraticCurveTo(x,y,x-r,y);s.lineTo(-x+r,y);s.quadraticCurveTo(-x,y,-x,y-r);s.lineTo(-x,-y+r);s.quadraticCurveTo(-x,-y,-x+r,-y)
  obj(g,extrude(s,d),m,0,0,z)
 }
 body(W,H,D,-5.75,1.05,foil)
 for(const sign of [-1,1]){
  box(g,foil,sign*(W/2-.08),0,-5.75,.28,.32,D-.3)
  const face=obj(g,new T.PlaneGeometry(D-.24,W-1.28),printWrap(lava,sign>0),0,sign*(H/2+.015),-5.75)
  face.rotation.order='YXZ';face.rotation.y=Math.PI/2;face.rotation.x=-sign*Math.PI/2
 }
 body(W,H,6.5,L/2-8.25,.53,cap)
 body(5.1,3.25,5,L/2-2.5,.72,plug)
 for(const x of [-1.18,1.18]){
  cyl(g,rubber,x,0,L/2,.93,.03).rotation.x=Math.PI/2
  cyl(g,gold,x,0,L/2+.02,.49,.04).rotation.x=Math.PI/2
 }
}

 if(!spec.battery.startsWith('lava')){makeCell(b.pack,spec.battery==='b260');batch(b.pack);b.pack.position.y=part.by*1000+6.07}
 else{b.pack.add(newPack(sizes[spec.battery==='lava280'?0:1]));b.pack.position.y=part.by*1000+6.3}
 replace('battery')
}
if(!removed.has('battery')){
 const BL=WHOOP_LOOK.batteries[spec.battery],cell=S.PARTS.batteries[spec.battery]
 const [L,W,H]=BL.d,bt=BL.plug==='bt2',cells=bt?1:2,len=L-(bt?5.5:0),end=len/2
 const pack=group(b.pack,0,part.by*1000,3-(bt?2.75:0))
 const wrap=M(BL.c,.17,.32),stripe=M(BL.s),cream=M(0xf7f6ed),foil=M(0x989899,.65)
 function mould(w,h,d,z,m){
  const sh=new T.Shape(),x=w/2-.18,y=h/2-.18,r=Math.min(.95,y*.65)
  sh.moveTo(x-r,y);sh.quadraticCurveTo(x,y,x,y-r);sh.lineTo(x,-y+r)
  sh.quadraticCurveTo(x,-y,x-r,-y);sh.lineTo(-x+r,-y);sh.quadraticCurveTo(-x,-y,-x,-y+r)
  sh.lineTo(-x,y-r);sh.quadraticCurveTo(-x,y,-x+r,y);sh.closePath()
  return obj(pack,new T.ExtrudeGeometry(sh,{depth:d-.36,bevelThickness:.18,bevelSize:.18,bevelSegments:2,curveSegments:4}),m,0,0,z-d/2+.18)
 }
 for(let i=0;i<cells;i++){
  const y=(i-(cells-1)/2)*H/cells
  mould(W,H/cells,len,0,wrap).position.y=y
  box(pack,foil,0,y,-end,W-1,.36,.29)
  for(const s of [-1,1])box(pack,stripe,s*W/2,y,0,.07,.52,len-2)
 }
 const ink='#'+BL.c.toString(16).padStart(6,'0')
 for(const s of [-1,1]){
  const side=group(pack,0,s*H/2,0);side.rotation.x=-s*Math.PI/2
  side.rotateZ(Math.PI/2)
  for(let j=0;j<3;j++)box(side,stripe,-end+4+j*1.65,0,.04,.98,W-2,.08).rotation.z=-.31
  label(side,cell.cap+' mAh',3,W*.13,.09,len-17,W*.39,ink,'#ffffff')
  label(side,cells+'S  '+(cell.hv?'LiHV':'LiPo')+'  '+(cells*(cell.hv?3.8:3.7)).toFixed(1)+' V',3,-W*.21,.09,len-18,W*.2,ink,'#f3f3ef')
 }
 function socket(g,x,z,r){
  const pin=group(g,x,0,z);pin.rotation.x=Math.PI/2
  cyl(pin,rubber,0,0,0,r,.08)
  ring(pin,gold,0,.06,0,r*.69,r*.15)
 }
 if(bt){
  mould(W+.15,H+.1,4,end-2,cream)
  mould(5.2,3.36,5.6,end+2.7,M(0x64c8ea))
  for(const s of [-1,1])socket(pack,s*1.2,end+5.5,.91)
 }else{
  const red=M(0xc62625),yellow=M(0xf8ae22)
  const power=group(pack,4,0,end+16),balance=group(pack,-5,0,end+10)
  box(power,yellow,0,0,0,9.7,5.2,8)
  box(power,yellow,0,0,-3,10.3,5.8,1.3)
  for(const s of [-1,1]){
   tube(pack,s>0?red:rubber,.87,[[3+2*s,0,end-.5],[3+2*s,1,end+5],[4+2.2*s,0,end+12.5]])
   socket(power,s*2.2,4,1.71)
  }
  box(balance,cream,0,0,0,6.6,3.8,5)
  box(balance,cream,0,2,0,4.8,.6,2)
  for(const s of [-1,0,1]){
   tube(pack,s===1?red:s?rubber:cream,.44,[[-4+2*s,0,end-.5],[-5+2*s,1,end+4],[-5+2*s,0,end+8]])
   box(balance,dark,2*s,0,2.5,1.25,1.55,.07)
  }
 }
 batch(b.pack);replace('battery')
}
}
for(const k of removed)for(const m of part[k]||[])m.visible=false
old.g.add(b.root)
part.rig=b
}
