// Collectible hats. Independent of the trick detector and the points ledger.
const hatLab=(()=>{
 const assets=null/*HAT_ASSETS*/;
 const hud=document.createElement('div');
 hud.id='hatReward';hud.hidden=true;hud.setAttribute('role','status');
 hud.style.cssText='pointer-events:none;position:fixed;top:14%;right:3%;background:#121217ed;border-left:3px solid #dbff3f;color:#fff4da;padding:9px 16px;font:16px var(--fat,system-ui);z-index:650;text-shadow:1px 2px #000';
 document.body.append(hud);
 let timeout=0;
 function notice(title,msg){
   hud.innerHTML='<small style="display:block;color:#dbff3f;font:12px monospace;text-transform:uppercase;letter-spacing:1px">'+esc(title)+'</small>'+esc(msg);
   hud.hidden=false;clearTimeout(timeout);timeout=setTimeout(()=>hud.hidden=true,2600);
 }
 let storage;
 try{storage=localStorage}catch{}
 const challenges=makeHatChallenges(storage,notice);
 const {db,spots}=challenges;
 addEventListener('storage',ev=>{if(ev.key==='opw.hatStudio.v1')challenges.sync()});
 const cedar=MAP_ID==='moose'?world.objs.find(o=>o.name==='Carved Heart')?.vis.find(v=>v.shape==='bark')?.c:null;
 const eligible=()=>!!spots[MAP_ID]&&mtCountOk()&&!ME.testing&&world===activeWorld&&!session?.finished;
 const models=new Map(),pending=new Map(),decals=new Map();
 function load(k){
   if(!pending.has(k))pending.set(k,fetch(assets[k+'.json']).then(r=>{
     if(!r.ok)throw Error('Model unavailable');
     return r.json()
    }).then(async data=>{
     if(k==='goose'){
       try{
         const far=await fetch(assets['goosefar.json']);
         if(far.ok)distanceMesh=(await far.json()).body;
       }catch{} // The full mesh is a safe fallback.
     }
     for(const g of Object.values(data))if(g.map&&!decals.has(g.map)){
       const img=new Image();img.src=assets[g.map.split('/').pop()];
       await img.decode();decals.set(g.map,img);
     }
     models.set(k,data);return data
   }).catch(e=>{pending.delete(k);throw e}));
   return pending.get(k);
 }
 function geometry(g,palette=new Map()){
   const T=THREE;
   const geo=new T.BufferGeometry();
   geo.setIndex(g.f);
   geo.setAttribute('position',new T.Float32BufferAttribute(g.p,3));
   geo.setAttribute('normal',new T.Float32BufferAttribute(g.n,3));
   geo.setAttribute('color',new T.Float32BufferAttribute(g.c.flatMap(hex=>{
     if(!palette.has(hex))palette.set(hex,new T.Color(parseInt(hex,16)).toArray());
     return palette.get(hex);
   }),3));
   return geo;
 }
 // A 29 mm wingspan spans about 22 pixels in low-preset chase at rest.
 // Hysteresis keeps marginal camera motion from toggling the silhouette.
 function updateGoose(cam){
   const distance2=cam.position.distanceToSquared(droneMesh.position);
   const scaled=.0145*renderer.domElement.height*cam.projectionMatrix.elements[5];
   const limit=distant?38:30;
   distant=!!distanceMesh&&scaled*scaled<limit*limit*distance2;
   if(distant&&!farGeo)farGeo=geometry(distanceMesh);
   wearable.children[0].geometry=distant?farGeo:fullGeo;
 }
 function build(k,redraw=()=>{}){
   const target=new THREE.Group(),T=THREE,key=k,model=models.get(k);
    const palette=new Map();
 for(const [name,g] of Object.entries(model)){
   const geo=geometry(g,palette);
   const options={vertexColors:true,side:T.DoubleSide,roughness:key==='heart'||key==='goose'?.28:key==='safety'?.42:.84,metalness:key==='goose'?.39:key==='heart'?.17:.02};
   if(g.map){
     geo.setAttribute('uv',new T.Float32BufferAttribute(g.uv,2));
     const tex=new T.Texture(decals.get(g.map));tex.userData.hat=true;tex.needsUpdate=true;
     tex.colorSpace=T.SRGBColorSpace;
     options.map=tex;options.alphaTest=.43;
   }
   const piece=new T.Mesh(geo,new T.MeshStandardMaterial(options));
   piece.name=name;
   piece.rotation.set(-Math.PI/2,0,Math.PI);
   piece.scale.setScalar(.001);
   if(name==='rotor'){
     const pivot=new T.Group();target.userData.rotor=pivot;pivot.add(piece);target.add(pivot);
   }else target.add(piece);
 }

   return target;
 }
 const liveHat={get id(){return db.worn},get reverse(){return db.reverse}};
 let distanceMesh=null,fullGeo=null,farGeo=null,distant=false;
 let pickup=null,wearable=null,gearKey='';
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
// Local display data. A saved look has no access to the unlock counters.
 function readHat(data){
   const id=data?.id;
   if(typeof id!=='string'||!Object.hasOwn(challenges.goal,id))return null;
   return {id,reverse:data.reverse===true&&['snap','dirt','prop'].includes(id)};
 }
 function equipped(){
   return challenges.unlocked(db.worn)?readHat({id:db.worn,reverse:db.reverse}):null;
 }
 function label(hat){return challenges.names[hat.id]+(hat.reverse?' · backwards':'')}
 function snapshot(rig){
   if(pilotTrial||garageTestPage)return null;
   const studioHat=equipped();
   if(!studioHat||rig?.wear?.hat==='crown')return rig||null;
   return {...(rig||{build:structuredClone(spec)}),studioHat};
 }
 const failed=new Set();
 function request(id){
   if(id&&!models.has(id)&&!failed.has(id)&&!pending.has(id))
     load(id).catch(()=>{failed.add(id);notice('Hats','Could not load hat. Reload to retry.')});
 }
 let previousRig,playbackHat=null,playbackSpec=null;
 function syncReplay(){
   const rig=mode==='viewer'?FV.of?.rig||null:mode==='recap'?(recap.guest?recap.guestOf?.rig:recap.rig)||null:undefined;
   if(rig===previousRig)return;
   previousRig=rig;
   const restore=!!playbackSpec;
   playbackHat=readHat(rig?.studioHat);
   playbackSpec=null;
   if(playbackHat){
     try{playbackSpec=garSetupClean({spec:rig.build,tune:{}})?.spec||null}catch{}
     if(!playbackSpec)playbackHat=null;
     request(playbackHat?.id);
   }
   if(!flightLab?.pilot&&(restore||playbackSpec))buildDroneMesh();
 }
 function modelPose(mesh,hat){
   mesh.rotation.set(.045,hat.reverse?Math.PI:-.09,hat.id==='snap'?-.065:0);
 }
 function anchor(part){
   const box=new THREE.Box3();
   for(const p of [...(part.canopy||[]),...(part.lens||[])])
     if(p.visible&&!p.userData.antennaTip)box.expandByObject(p);
   return new THREE.Vector3(0,(box.isEmpty()?.021:box.max.y)+.0025,box.isEmpty()?0:(box.min.z+box.max.z)/2-.001);
 }
 function mountPortrait(mesh,part,hat){
   const item=build(hat.id);
   item.position.copy(anchor(part));
   modelPose(item,hat);mesh.add(item);
 }

 function prepare(){
   if(!db.found.includes(MAP_ID)&&spots[MAP_ID]&&!MY_MAP&&!COMM_MAP){
     load('goose').then(()=>{
       const [x,y,z]=spots[MAP_ID];
       pickup=build('goose');
       pickup.position.set(x,y-.16,z);
       pickup.scale.setScalar(19);
       pickup.traverse(m=>{if(m.isMesh){m.material.emissive.set(0x9f5506);m.material.emissiveIntensity=.47}});
       pickup.visible=false;playRoot.add(pickup);
     }).catch(()=>notice('Golden Goose','Could not load collectible. Reload to retry.'));
   }
   if(db.worn)load(db.worn).catch(()=>notice('Hats','Could not load hat. Reload to retry.'));
 }
 // The last score log entry can still be downgraded on contact.
 let last=null;
 function settle(){
   if(!last)return;
   const {record,length}=last;last=null;
   challenges.award(record,MAP_ID,length);
 }
 addEventListener('pagehide',settle);
 function beforeImpact(position,dt){
   if(dt>0&&pickup&&!buzzOn()&&eligible())challenges.sample(MAP_ID,position,true,false,dt,null);
 }
 function sample(dt){
   if(last&&(!lateTrick||drone.time>lateTrick.until))settle();
   if(buzzOn()||!eligible()){challenges.reset();return}
   challenges.sample(MAP_ID,drone.pos,drone.armed,drone.crashed,dt,cedar,!!pickup);
 }
 // Gaps and inverted entries count on the HUD even when there is no book award.
 function comboStep(){
   if(MAP_ID!=='murderdome'||!eligible())return;
   const length=combo.names.length-(lapEntry>=0&&score.lapHeld?1:0);
   if(last)last.length=Math.max(last.length,length);
   else challenges.chain(MAP_ID,length);
 }
 function award(r){
   settle();
   if(eligible()&&mtMeta(S.canonTrick(r.name))){
     const held=lapEntry>=0&&score.lapHeld?1:0;
     last={record:r,length:Math.max(0,combo.names.length-held)};
   }
 }
 function external(cam,now){
   const ok=mode==='fly'&&eligible();
   if(pickup&&db.found.includes(MAP_ID)){
     pickup.removeFromParent();
     pickup.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}});
     pickup=null;
   }
   if(pickup){
     pickup.visible=ok;
     if(pickup.visible&&!reduce.matches)pickup.rotation.y=now*.00155;
   }
   const playing=mode==='recap'||mode==='viewer';
   const hat=playing?playbackHat:null;
   const id=hatLab.crowned||cam===fpvCam?null:playing?hat?.id:ok?db.worn:null;
   if(id&&!models.has(id))request(id);
   if(!id||!models.has(id)){
     if(wearable?.parent)wearable.removeFromParent();
     return;
   }
   if(!wearable||gearKey!==id){
     if(wearable){
       wearable.removeFromParent();
       if(fullGeo)wearable.children[0].geometry=fullGeo;
       if(farGeo)farGeo.dispose();
       fullGeo=farGeo=null;distant=false;
       wearable.traverse(p=>{if(p.isMesh){p.geometry.dispose();p.material.map?.dispose();p.material.dispose()}});
     }
     wearable=build(id);wearable.name='studio-'+id;gearKey=id;
     if(id==='goose')fullGeo=wearable.children[0].geometry;
   }
   if(id==='goose')updateGoose(cam);
   if(wearable.parent!==droneMesh)droneMesh.add(wearable);
   wearable.position.copy(workshopRig.hatAnchor);
   modelPose(wearable,hat||liveHat);
   if(wearable.userData.rotor&&!reduce.matches)wearable.userData.rotor.rotation.y=now*.0046;
 }
 addEventListener('load',prepare,{once:true});
 return {assets,anchor,crowned:false,challenges,load,models,build,beforeImpact,sample,comboStep,award,external,settle,readHat,equipped,label,mountPortrait,snapshot,syncReplay,get playbackSpec(){return playbackSpec}};
})();
