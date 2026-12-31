const fs=require('fs'),THREE=require('../vendor/three-r160.min.js');require('../src/sim');const S=global.Sim
const read=x=>fs.readFileSync(__dirname+'/../src/'+x+'.js','utf8'),w=read('worldview')
const document={createElement(){return {getContext:()=>new Proxy({measureText:()=>({width:200}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})}}}
global.Path2D=class{addPath(){}};global.DOMMatrix=class{} // the SLRRRP lettering's canvas helpers
const build=new Function('THREE','S','document',read('slrrrp')+read('meshes')+read('whoopkit')+w.slice(w.indexOf('function pipeMesh('),w.indexOf('\n}',w.indexOf('function pipeMesh('))+2)+w.slice(w.indexOf('const WHOOP_LOOK'),w.indexOf('function buildDroneMesh('))+read('garage-models')+`
return function(sp){
const p=S.buildDrone(sp),tn={camTilt:35},part={begin(g){this.start=g.children.length},end(g,k){(this[k]??=[]).push(...g.children.slice(this.start))}}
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
