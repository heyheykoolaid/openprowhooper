const fs=require('fs'),THREE=require('../vendor/three-r160.min.js');require('../src/sim');const S=global.Sim
const read=x=>fs.readFileSync(__dirname+'/../src/'+x+'.js','utf8'),w=read('worldview')
const document={createElement(){return {getContext:()=>new Proxy({measureText:()=>({width:200}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})}}}
global.Path2D=class{addPath(){}};global.DOMMatrix=class{} // the SLRRRP lettering's canvas helpers
const build=new Function('THREE','S','document',read('slrrrp')+read('matrix2')+read('meshes')+read('whoopkit')+w.slice(w.indexOf('function pipeMesh('),w.indexOf('\n}',w.indexOf('function pipeMesh('))+2)+w.slice(w.indexOf('const WHOOP_LOOK'),w.indexOf('function buildDroneMesh('))+read('garage-models')+read('workshop/flight')+`
const fpvCam={aspect:16/9}
return function(sp,flight=false,loaded=true){
if(flight){
 const rig=workshopFlightRig(S.buildDrone(sp),sp,{camTilt:30,camFov:125})
 const counts=[]
 for(const cam of [fpvCam,{position:new THREE.Vector3(0,0,.5)},{position:new THREE.Vector3(0,0,4)}]){
  rig.view(cam)
  let calls=0,triangles=0,bytes=0
  const seen=new Set()
  rig.g.traverseVisible(o=>{
   if(!o.isMesh)return
   const g=o.geometry
   calls++
   triangles+=(g.index||g.attributes.position).count/3
   if(seen.has(g))return
   seen.add(g)
   for(const a of [...Object.values(g.attributes),g.index])if(a)bytes+=a.array.byteLength
  })
  counts.push({calls,triangles,bytes})
 }
 rig.release()
 return counts
}
const p=S.buildDrone(sp),tn={camTilt:35},part={studies:loaded?{matrix2:matrixStudy,slrrrp:OPW_SLRRRP}:{},begin(g){this.start=g.children.length},end(g,k){(this[k]??=[]).push(...g.children.slice(this.start))}}
const mesh=makeWhoopMesh(p,sp,tn,part);part.prop=mesh.pgs
benchDetails(p,sp,tn,mesh,part)
return {part,mesh}
}`)(THREE,S,document)
const presets=Object.values(S.PRESETS)
const keys=Object.keys(S.PARTS)
const combinations=Math.max(...keys.map(k=>Object.keys(S.PARTS[k]).length))
for(let i=0;i<combinations;i++){
 const spec={...presets[0]}
 for(let k of keys){const a=Object.keys(S.PARTS[k]);spec[k==='batteries'?'battery':k==='electronics'?k:k==='canopies'?'canopy':k.slice(0,-1)]=a[i%a.length]}
 const {part,mesh}=build(spec)
 verify(part,spec)
}
for(const spec of presets)verify(build(spec).part,spec)
function verify(part,spec){
 const rig=part.rig
 for(const key of ['prop','board','battery','motor'])if(part[key].some(x=>x.visible))throw Error(key+JSON.stringify(spec))
 for(const key of ['props','board','pack','motors']){
 let n=0
 rig[key].traverse(o=>{
 if(!o.isMesh)return
 n++
 for(const attr of Object.values(o.geometry.attributes))if(!attr.array.every(Number.isFinite))throw Error(key+JSON.stringify(spec))
 })
 if(!n)throw Error(key)
 }
}
// cameras and canopies: the builds everybody had weigh what they did; a choice adds its published difference, and nothing but weight moves
const auw=x=>S.buildDrone({...presets[0],...x}).stats.auw,base=auw({}),near=(a,b)=>{if(Math.abs(a-b)>1e-6)throw Error(a+' is not '+b)}
near(auw({camera:'c03',canopy:'bridge'}),base)
near(auw({camera:'nonsense',canopy:'nonsense'}),base)
near(auw({camera:'o4'})-base,9.9-1.45)
near(auw({canopy:'air2'})-base,.5-.74)
for(const camera of Object.keys(S.PARTS.cameras)){const p=S.buildDrone({...presets[0],camera}),q=S.buildDrone(presets[0]);if(JSON.stringify(p.camPos)!==JSON.stringify(q.camPos))throw Error('the view moved: '+camera)}
console.log('passed',combinations+presets.length)

const sample={...S.PRESETS['Air65 Racing'],electronics:'matrix2',motor:'slrrrp',camera:'c03',canopy:'cheeky'}
const before=build(sample,true)
const fallback=build(sample,false,false).part
verify(fallback,sample)
const boardName='Matrix II • Garage'
if(fallback.rig.board.getObjectByName(boardName))throw Error('detailed board requested before load')
const pcb=build(sample).part.rig.board.getObjectByName(boardName)
if(!pcb||pcb.children.length>4||pcb.children.filter(o=>o.material.map).length!==1)throw Error('Matrix batching')
const after=build(sample,true)
if(JSON.stringify(before)!==JSON.stringify(after))throw Error('flight changed after preview')
console.log('Flight FPV, near, far',JSON.stringify(after))
// Exercise every printed shell with the imported Garage motor on the same stack.
for(const canopy of ['cheeky','basher1','basher2']){
 const spec={...S.PRESETS['Air65 Racing'],electronics:'matrix2',motor:'slrrrp',camera:'c03',canopy}
 const {part,mesh}=build(spec)
 verify(part,spec)
 const bells=[],bases=[]
 part.rig.motors.traverse(o=>{
  if(o.name==='rotor')bells.push(o.geometry)
  if(o.name==='stator')bases.push(o.geometry)
 })
 for(const a of [bells,bases])if(a.length!==4||!a[0]||new Set(a).size!==1)throw Error('Motor sharing '+canopy)
 mesh.g.updateMatrixWorld(true)
 const box=new THREE.Box3()
 for(const o of part.canopy)box.expandByObject(o)
 if(!Number.isFinite(box.max.y)||box.max.y<.027||box.max.y>.041||box.max.x<.019)throw Error('Canopy scale '+canopy)
 console.log('Garage combo passed',canopy)
}

// Probe the actual plate triangles from below, including the mirrored Air65 corners.
function checkMounts(spec,loaded=true){
 const {part}=build(spec,false,loaded),rig=part.rig
 rig.root.updateMatrixWorld(true)
 const probe=new THREE.Raycaster(),dir=new THREE.Vector3(0,1,0)
 let checked=0
 for(const mount of rig.motors.children){
  const screws=mount.getObjectByName('hardware')
  const stator=mount.children[0]
  const {position:pos,uv}=screws.children[0].geometry.attributes,centres=[]
  // Bottom cap centres of the 0.53 mm tall heads.
  for(let i=0;i<pos.count;i++){
   if(Math.abs(pos.getY(i)+2)>.0001) continue
   const x=pos.getX(i),z=pos.getZ(i)
   if(uv.getX(i)!==.5||uv.getY(i)!==.5)continue
   if(!centres.some(([a,b])=>Math.hypot(x-a,z-b)<.1))centres.push([x,z])
  }
  if(centres.length!==3)throw Error('expected three screw heads '+JSON.stringify(centres))
  for(const [x,z] of centres){
   const hits=(target,r,a)=>{
    const origin=new THREE.Vector3(x+r*Math.cos(a),-2.2,z+r*Math.sin(a)).applyMatrix4(mount.matrixWorld)
    probe.set(origin,dir)
    return probe.intersectObject(target,true).some(h=>h.distance<.00259)
   }
   for(let j=0;j<32;j++){
    const a=j*Math.PI/16
    for(const target of [rig.frame,stator]){
     if(hits(target,.46,a))throw Error('shaft clipped '+[spec.motor,x,z,j,target.name,mount.position.toArray()])
    }
   }
   checked++
  }
 }
 if(checked!==12)throw Error('missing mounts')
 console.log('Mounts clear',spec.motor,loaded,checked)
}
checkMounts(sample)
checkMounts(sample,false)
checkMounts({...sample,motor:'m0702ii_30k'})
