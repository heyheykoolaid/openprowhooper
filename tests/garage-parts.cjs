const fs=require('fs'),THREE=require('../vendor/three-r160.min.js');require('../src/sim');const S=global.Sim
const read=x=>fs.readFileSync(__dirname+'/../src/'+x+'.js','utf8'),w=read('worldview')
const document={createElement(){return {getContext:()=>new Proxy({measureText:()=>({width:200}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})})}}}
const build=new Function('THREE','S','document',read('meshes')+w.slice(w.indexOf('function pipeMesh('),w.indexOf('\n}',w.indexOf('function pipeMesh('))+2)+w.slice(w.indexOf('const WHOOP_LOOK'),w.indexOf('function buildDroneMesh('))+read('garage-models')+`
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
 for(let k of keys){const a=Object.keys(S.PARTS[k]);spec[k==='batteries'?'battery':k==='electronics'?k:k.slice(0,-1)]=a[i%a.length]}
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
console.log('passed',combinations+presets.length)
