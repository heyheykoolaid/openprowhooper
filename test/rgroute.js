// Run after python3 build.py. Exercise the actual built viewer without GPU or network.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(__dirname+'/../dist/routes.html','utf8');
const nodes=new Map(),ctx=new Proxy({},{get:()=> (...args)=>args.forEach(v=>{if(typeof v==='number')assert(Number.isFinite(v))})});
const element=k=>{
  if(!nodes.has(k))nodes.set(k,{querySelector:element,clientWidth:650,clientHeight:400,isConnected:true,getContext:()=>ctx,add(){},setAttribute(){},setPointerCapture(){}});
  return nodes.get(k);
};
let frame;
const scope={document:{querySelector:element},Option:class{},ResizeObserver:class{observe(){} disconnect(){}},
  matchMedia:()=>({matches:false}),requestAnimationFrame:f=>{frame=f;return 1},cancelAnimationFrame:()=>{frame=null},console};
scope.window=scope;vm.createContext(scope);
for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))vm.runInContext(m[1],scope);
const act=k=>element('#stage').onclick({target:{closest:()=>({dataset:{route:k},setAttribute(){}})}});
assert.equal(element('select').selectedIndex,0);
for(let i=0;i<scope.RG.SAMPLES.length;i++){
  scope.display(i);
  assert.match(element("#info").textContent,/Course line/);
  const slider=element('input');
  assert.equal(slider.max,100*scope.RG.buildTrack(scope.RG.SAMPLES[i]()).seq.length);
  frame(100);frame(150);
  act('next');assert.match(element('output').textContent,/^Gate 1 →/);
  act('prev');assert.match(element('output').textContent,/^Start →/);
  act('view');act('speed');act('solo');
  slider.value=slider.max;slider.oninput();assert.match(element('output').textContent,/Finish$/);
  act('play');frame(200);frame(250);
}
console.log('Passed playback, controls and finish on '+scope.RG.SAMPLES.length+' tracks');

// Run the same mounts with the shipped Three.js math and scene graph.
// Substitute just GPU submission so this also runs in CI without a display.
const THREE=require('../vendor/three-r160.min.js');
let renders=0,releases=0;
class PreviewRenderer {
  constructor(){this.shadowMap={}}
  setSize(){}
  setPixelRatio(){}
  render(scene,camera){
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    const targets=scene.children.filter(o=>o.isGroup&&o.visible);
    assert.equal(targets.length,1);
    assert(targets[0].children.length);
    const strip=scene.children.find(o=>o.material?.isShaderMaterial);
    assert(strip.geometry.attributes.position.array.every(Number.isFinite));
    const line=scene.children.find(o=>o.isLine);
    const attr=line.geometry.attributes.position;
    for(let i=0;i<attr.count;i++){
      const p=new THREE.Vector3().fromBufferAttribute(attr,i).project(camera);
      assert(Math.max(Math.abs(p.x),Math.abs(p.y),Math.abs(p.z))<=1,'route outside viewport');
    }
    renders++;
  }
  dispose(){releases++}
  forceContextLoss(){}
}
scope.THREE={...THREE,WebGLRenderer:PreviewRenderer};
for(let i=0;i<scope.RG.SAMPLES.length;i++){
  element('canvas').clientWidth=i%2?320:720;
  scope.display(i);frame(100);frame(150);
  act('next');act('view');act('solo');
  const slider=element('input');
  slider.value=slider.max;slider.oninput();
}
vm.runInContext('dispose()',scope);
assert.equal(releases,scope.RG.SAMPLES.length);
assert(renders>=releases*7);
console.log('Passed 3D course framing and cleanup on '+releases+' tracks');
