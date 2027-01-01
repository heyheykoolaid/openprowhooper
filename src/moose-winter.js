// Seasonal art for stock Moose Park. Edited layouts keep their editable scenery.
const mooseWinter = (() => {
 const packed = /*WINTER_SPEC*/ null;
 const url = /*WINTER_BYTES*/ null;
 const T = THREE;
 let reset = null, pending = null;
 function unmount() {
  pending?.abort();
  pending = null;
  reset?.();
  reset = null;
 }
 async function mount() {
  unmount();
  if (world.id !== 'moose' || MY_MAP || COMM_MAP || MAP_EDITS || world.edits ||
      typeof DecompressionStream === 'undefined') return;
  const controller = pending = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  const root = new T.Group(), cache = new Map(), materials = new Map(), levels = [];
  root.name = 'Moose Park Winter';
  const before = scene.onBeforeRender;
  const originals = playRoot.children.filter(m => m.isMesh || m === objRoot || m.isGroup).map(m => [m, m.visible]);
  const oldFog = scene.fog;
  function dispose() {
   for (const l of levels) (l.mesh.geometry === l.far ? l.near : l.far).dispose();
   root.children.forEach(m => m.geometry.dispose());
   materials.forEach(m => m.dispose());
   cache.forEach(t => t.dispose());
  }
  try {
   const response = await fetch(url, {signal: controller.signal});
   if (!response.ok) throw Error('Moose scenery HTTP ' + response.status);
   const blob = await response.blob();
   const load = async (span, i) => {
    if (!span) return;
    const src = URL.createObjectURL(blob.slice(...span, 'image/png'));
    const img = new Image();
    try {
     img.src = src;
     await img.decode();
    } finally {
     URL.revokeObjectURL(src);
    }
    if (controller.signal.aborted) return;
    const t = new T.Texture(img);
    t.flipY = false;
    t.colorSpace = T.SRGBColorSpace;
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), i === 2 ? 8 : 4);
    t.needsUpdate = true;
    cache.set(i, t);
   };
   const stream = blob.slice(...packed.geometry).stream().pipeThrough(new DecompressionStream('gzip'));
   const [bytes] = await Promise.all([new Response(stream).arrayBuffer(), ...packed.textures.map(load)]);
   if (controller.signal.aborted) return dispose();
  for(const b of packed.sets){
   const geo=new T.BufferGeometry();
   function put(key,Type,[start,count],n,normal=false){
    const a=new T.BufferAttribute(new Type(bytes,start,count),n,normal);
    if(key)geo.setAttribute(key,a);else geo.setIndex(a)
   }
   put('position',Float32Array,b.p,3);put('normal',Int8Array,b.n,3,true);put('color',Uint8Array,b.c,3,true);
   if(b.u[1])put('uv',Float32Array,b.u,2);
   put(null,Uint16Array,b.i,1);geo.computeBoundingSphere();
   const bg=b.bg,heart=b.group==='heart',boots=b.group==='prints',sky=b.group==='rangeOvercast';
   if(!materials.has(b.group)){
    const props={vertexColors:true,side:b.group==='snow'?T.FrontSide:T.DoubleSide,fog:!bg};
    if(b.map>=0)props.map=cache.get(b.map);
    if(b.group==='joinery'){props.map=windowAtlas(T);cache.set('joinery',props.map)}
    if(heart||b.group==='rangeWinter forest margin')props.alphaTest=.35;
    if(boots||heart){props.polygonOffset=true;props.polygonOffsetFactor=-1;props.polygonOffsetUnits=-1}
    if(boots){props.transparent=true;props.depthWrite=false}
    if(sky)props.depthWrite=false;
    const mat=bg||b.group==='lamp'?new T.MeshBasicMaterial(props):new T.MeshLambertMaterial(props);
    if(boots)mat.forceSinglePass=true;mat.name='B7 '+b.group;materials.set(b.group,mat);
   }
   const mesh=new T.Mesh(geo,materials.get(b.group));mesh.name=b.key;
   if(b.lod){
    const far=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(geo.attributes))far.setAttribute(name,attr)
    const [off,len]=b.lod.i
    far.setIndex(new T.BufferAttribute(new Uint16Array(bytes,off,len),1))
    far.boundingSphere=geo.boundingSphere
    let distant=mesh.material
    if(b.lod.leaf){
     const [o,n]=b.lod.leaf
     far.setAttribute('bough',new T.BufferAttribute(new Uint8Array(bytes,o,n),1))
     if(!materials.has('distant fir')){
      const mat=mesh.material.clone()
      mat.onBeforeCompile=shader=>{
       shader.vertexShader='attribute float bough; varying float snowBough;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nsnowBough=bough;')
       shader.fragmentShader='varying float snowBough;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\nif(snowBough>0.5 && !gl_FrontFacing) diffuseColor.rgb *= vec3(.022,.069,.048);')
      }
      materials.set('distant fir',mat)
     }
     distant=materials.get('distant fir')
    }
    geo.computeBoundingBox()
    levels.push({mesh,near:geo,far,normal:mesh.material,distant,box:geo.boundingBox,limit:b.lod.leaf?34:13})
   }
   mesh.castShadow=!bg&&!heart&&!boots&&!['snow','street'].includes(b.group);
   mesh.receiveShadow=!bg;
   if(bg)mesh.renderOrder=100
   if(b.group==='street')mesh.renderOrder=50
   if(sky){mesh.renderOrder=200;mesh.frustumCulled=false}
   if(boots)mesh.renderOrder=3;
   mesh.updateMatrix();mesh.matrixAutoUpdate=false;root.add(mesh)
  }
  if(root.children.length!==packed.sets.length)throw Error('Missing scene geometry');

  } catch (err) {
   controller.abort();
   dispose();
   console.warn('Winter art unavailable. Keeping original Moose Park.', err);
   return;
  } finally {
   clearTimeout(timeout);
   if (pending === controller) pending = null;
  }
 // Scene callback runs before Three collects visible meshes. Keep the selected
 // geometry fixed through the shadow and colour passes. No buffer uploads per frame.
 const eye=new T.Vector3()
 function select(r,s,camera,...rest){
  if(before)before.call(this,r,s,camera,...rest)
  if(!root.visible||!playRoot.visible||!camera.isPerspectiveCamera)return
  eye.setFromMatrixPosition(camera.matrixWorld)
  for(const l of levels){
   const distance=l.box.distanceToPoint(eye)
   const useFar=distance>l.limit+(l.mesh.geometry===l.far?0:3)
   l.mesh.geometry=useFar?l.far:l.near
   l.mesh.material=useFar?l.distant:l.normal
  }
 }
 scene.onBeforeRender=select
 playRoot.add(root);
 const fog=new T.Fog(0xb8ccdf,36,143);
 const cams=[fpvCam,chaseCam].map(c=>[c,c.far]);

  for (const [m] of originals) m.visible = false;
  scene.fog = fog;
  for (const [cam] of cams) { cam.far = 620; cam.updateProjectionMatrix(); }
  renderer.shadowMap.needsUpdate = true;
  reset = () => {
   if (scene.onBeforeRender === select) scene.onBeforeRender = before;
   playRoot.remove(root);
   for (const [m, visible] of originals) m.visible = visible;
   scene.fog = oldFog;
   for (const [cam, far] of cams) { cam.far = far; cam.updateProjectionMatrix(); }
   renderer.shadowMap.needsUpdate = true;
   dispose();
  };
 }
// B7.1: padded window and door tiles. Mipmaps filter the fine bars and trim.
function windowAtlas(T){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;
 const ctx=canvas.getContext('2d');
 function rect(x,y,w,h,col){ctx.fillStyle=col;ctx.fillRect(x,y,w,h)}
 for(let k=0;k<4;k++){
  ctx.save();ctx.translate((k%2)*512,(k>>1)*512);
  rect(0,0,512,512,'#dfded3');rect(16,16,480,12,'#f3faff');
  rect(28,28,456,456,'#a6afb3');rect(33,34,446,443,'#faf6e8')
  if(k<2){
   rect(40,43,432,421,'#253747')
   for(const x of [48,266])for(const y of [51,266]){
    const gradient=ctx.createLinearGradient(0,y,0,y+193)
    gradient.addColorStop(0,k?'#ffda91':'#385473')
    gradient.addColorStop(1,k?'#e3ad62':'#7898aa')
    rect(x,y,197,190,gradient)
    rect(x+4,y+6,189,4,k?'#fbe7b4':'#93aabb')
    if(!k){ctx.fillStyle='#b5d3e328';ctx.beginPath();ctx.moveTo(x+18,y+190);ctx.lineTo(x+144,y);ctx.lineTo(x+179,y);ctx.lineTo(x+53,y+190);ctx.fill()}
   }
   rect(248,40,15,425,'#ece8dc');rect(40,245,432,17,'#ece8dc')
   rect(16,466,480,12,'#ebf6ff');rect(16,478,480,14,'#a6b1ba')
  }else{
   const col=k===2?'#944b36':'#224f45'
   rect(39,42,434,454,col);rect(95,72,322,158,'#efe8d6')
   rect(108,79,296,144,'#354c5b');rect(108,145,296,9,'#e4dfd1')
   for(const x of [87,270]){rect(x,280,155,173,'#583823');rect(x+8,285,139,163,'#946042')}
   rect(413,250,26,14,'#f3b84a')
  }
  ctx.restore()
 }
 const t=new T.CanvasTexture(canvas);t.flipY=false;t.colorSpace=T.SRGBColorSpace;
 t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t
}

 return { mount, unmount };
})();
