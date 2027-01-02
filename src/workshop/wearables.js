// Presentation only. No wardrobe data enters a setup, tune or physics state.
const crownModel=null/*CROWN_MESH*/;
const weeklyCrownThumb='CROWN_THUMB_URL';
function fitWeeklyHat(group,parts){
  if(!crownModel)return;
  // Blender export in metres, Z up. Bake the enamel and stone colours into one draw.
  const T=THREE,xyz=[],rgb=[],geometry=new T.BufferGeometry();
  const palette=[0xffb017,0xffea87,0xbc5405,0x191421,0xb5fa04,0xf0ff41,0x67ab02,0xff4907,0xffcb2b].map(c=>new T.Color(c));
  for(const [i,j,k,m] of crownModel.tri){
    const c=palette[m];
    for(const index of [i,j,k]){
      const [x,y,z]=crownModel.v[index];
      xyz.push(-x,z,y);rgb.push(c.r,c.g,c.b);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.computeVertexNormals();
  const mount=new T.Group(),bounds=new T.Box3();
  for(const piece of [...(parts.canopy||[]),...(parts.lens||[])])
    if(piece.visible&&!piece.userData.antennaTip)bounds.expandByObject(piece);
  mount.position.set(0,(bounds.isEmpty()?.021:bounds.max.y)+.0035,bounds.isEmpty()?0:(bounds.min.z+bounds.max.z)/2);
  const hatMesh=new T.Mesh(geometry,new T.MeshStandardMaterial({vertexColors:true,metalness:.36,roughness:.3,side:T.DoubleSide}));
  hatMesh.rotation.set(.07,-.23,-.1);
  mount.add(hatMesh);group.add(mount);(parts.canopy??=[]).push(mount);
  return hatMesh;
}
function fitTopper(group,parts,image,redraw){
  // The whip uses millimetres. Parenting here keeps the topper attached through Explode.
  const whip=parts.lens?.find(o=>o.userData.antennaTip);
  if(!whip)return;
  const T=THREE,pin=new T.Group();
  const disk=(geo,color,y,z=0)=>{
    const piece=new T.Mesh(geo,new T.MeshStandardMaterial({color,roughness:.45,metalness:.25}));
    piece.position.set(0,y,z);pin.add(piece);return piece;
  };
  disk(new T.CylinderGeometry(.001,.0015,.005,10),0x25232b,.0015);
  disk(new T.CylinderGeometry(.0025,.0025,.001,14),0xff9c35,.0003);
  const rim=disk(new T.CylinderGeometry(.006,.006,.0015,32),0xffb126,.008);
  rim.rotation.x=Math.PI/2;
  const mat=disk(new T.CircleGeometry(.0055,32),0x131519,.008,-.0008);
  mat.rotation.y=Math.PI;
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=192;
  const ctx=canvas.getContext('2d');
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  map.userData.topper=true;
  const face=new T.Mesh(new T.PlaneGeometry(.010,.010),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
  face.rotation.y=Math.PI;face.position.set(0,.008,-.00095);

  function paint(){
    const f=176/Math.max(image.width,image.height);
    ctx.drawImage(image,96-image.width*f/2,96-image.height*f/2,image.width*f,image.height*f);
    map.needsUpdate=true;

  };
  if(image?.naturalWidth)paint();
  else image?.addEventListener('load',()=>{paint();redraw?.()},{once:true});
  pin.add(face);
  pin.scale.setScalar(850);
  pin.position.copy(whip.userData.antennaTip);
  pin.rotation.y=-.45;pin.rotation.x=.43;
  whip.add(pin);return pin;
}

// Keep ornaments out of both the FPV geometry compiler and its depth pass.
function flightOrnaments(src,part,gear){
  if(!gear||(!gear.hat&&!gear.charm))return null;
  const group=new THREE.Group();
  if(gear.hat)fitWeeklyHat(group,{...part,canopy:[...(part.canopy||[])]});
  if(gear.charm){
    const pin=fitTopper(src.g,part,flightLab.pilot.image);
    if(pin)group.attach(pin);
  }
  return group;
}
