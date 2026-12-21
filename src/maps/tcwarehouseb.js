// TC Warehouse B. New geometry in metres. x east, z south.
// Survey anchors from docs/warehouse-plan.json at ~0.66; route widths are estimates.
// The slow tour supplies fixtures and finishes. Storage stops short of the dip.
(function(root){
 const S=root.Sim,V=S.v3;
 S.buildTCWarehouseB=function(){
  const K=S.mapKit.kit(), {O,box,pipe}=K,{slabOU}=S.mapKit.parts(K);
  const shell=O('Millwork shop','building'),trim=O('Surface details','decor');
  const B=(o,x,y,z,w,h,d,m)=>box(o,V(x,y,z),V(w/2,h/2,d/2),m,0,0,0,o===trim?{noCollide:true}:{});
  const D=(...a)=>B(trim,...a);
  const zones=[];
  function floor(x,z,w,d,mat,y=.005){zones.push({shape:'zone',mat,c:V(x,y,z),h:V(w/2,0,d/2)});}
  floor(.25,-5.5,41.5,41,'tcFloor');
  floor(3.5,10.8,34.8,8.3,'tcCarpet',.009);
  floor(17.8,3.3,6.2,6.6,'tcCarpet',.009);
  // Panel runs split around openings, including real header collision.
  function wall(name,axis,p,a,b,h,doors=[],mat='tcWall'){
   const o=O(name,'wall',{wallNormal:axis==='x'?V(0,0,1):V(1,0,0)});
   function panel(l,r,y=0){
    if(r-l<.001||h<=y)return;
    const c=(l+r)/2;
    if(axis==='x') B(o,c,(h+y)/2,p,r-l,h-y,.12,mat);
    else B(o,p,(h+y)/2,c,.12,h-y,r-l,mat);
   }
   let start=a;
   for(const [c,w,H=2.03] of doors){
    panel(start,c-w/2);panel(c-w/2,c+w/2,H);
    start=c+w/2;
    const X=axis==='x';
    O(name+' passage','gap',{gap:{c:X?V(c,H/2,p):V(p,H/2,c),n:X?V(0,0,1):V(1,0,0),u:X?V(1,0,0):V(0,0,1),hu:w/2,hv:H/2}});
    for(const s of [-1,1]){
     const k=c+s*(w/2+.03);
     D(X?k:p,H/2,X?p:k,X?.06:.15,H,X?.15:.06,'tcSteel');
    }
   }
   panel(start,b);
  }
  wall('West','z',-20.5,-26,15,5.1);
  wall('East','z',21,-26,15,5.1);
  wall('North','x',-26,-20.5,21,5.1);
  wall('South','x',15,-20.5,21,5.1);
  B(shell,.25,5.16,-5.5,41.5,.12,41,'tcBlack');
  for(const x of [-15,-7,.7,8.5,14,18]){
   const z=x<10?4:-.2;
   slabOU('Roof girder',V(x,4.54,(z-26)/2),V(.055,.105,(z+26)/2),'tcJoist');
  }
  for(let z=-25;z<4;z+=2){
   B(shell,.25,4.94,z,41.4,.1,.055,'tcDeck');
   for(const x of [-17,-11,-3,5,12,18])if(z<0||x<10){
    B(shell,x,4.76,z,.32,.075,1.48,'tcSteel');
    D(x,4.718,z,.28,.012,1.43,'tcLight');
   }
  }
  for(const [x,z] of [[-7,-10.55],[-7,-1.55],[.7,-10.55],[.7,-2.65],[8.5,-18.5]]){
   const post=O('Cream column','pole');
   pipe(post,V(x,0,z),V(x,4.45,z),.112,'tcColumn');
   D(x,.18,z,.24,.36,.24,'tcBlack');
  }
  for(const [y,m] of [[1.35,'tcRed'],[1.86,'tcGreen']]){
   D(-20.432,y,-8,.012,.23,35,m);
   D(-3,y,-25.935,34,.23,.012,m);
  }
  for(const x of [-13,-9]){
   B(shell,x,1.72,-25.86,3.55,3.44,.1,'tcSteel');
   for(let j=1;j<8;j++)D(x,j*.43,-25.803,3.55,.024,.014,'tcDeck');
  }
  // The red rail, teal uprights and treads are shared by the storage bays.
  function rack(name,x,z,count,w,levels,stock=true){
   const o=O(name,'building'),left=x-count*w/2;
   for(let j=0;j<=count;j++)for(const s of [-1,1])
    B(o,left+j*w,levels.at(-1)/2,z+s*.45,.074,levels.at(-1)+.06,.078,'tcTeal');
   for(const y of levels){
    B(o,x,y,z,w*count,.108,.96,'tcRackRed');
    D(x,y+.056,z,w*count,.012,.86,'tcPallet');
    if(stock&&y<levels.at(-1))for(let j=0;j<count;j++){
     const cx=left+(j+.5)*w,h=.45+.11*((j+Math.round(y*4))%4);
     B(o,cx,y+.06+h/2,z,w*.79,h,.74,j%2?'tcCard':'tcCrate');
     for(const s of [-1,1])D(cx+s*w*.24,y+.06+h/2,z,.034,h+.009,.75,'tcWhite');
     D(cx,y+.1+h/2,z+.374,.22,.115,.012,'tcWhite');
    }
   }
  }
  // Recess and full-width shelf. Dive south over the crown and pull north
  // through the lower bays. No box stock, decorative mesh or invisible plugs.
  wall('Hall office wall','x',4.6,-14,4,5.1,[[-10,1.05],[-4,1.15],[2,1.12]]);
  wall('Dip west','z',4,4.6,6.6,5.1);
  wall('Dip back','x',6.6,4,8.4,5.1);
  wall('Dip return','z',8.4,4.6,6.6,5.1);
  wall('Print office','x',4.6,8.4,14.6,5.1,[[12,1.1]]);
  rack('Dip shelf',6.2,4.1,2,2.2,[1.55,2.57,3.43],false);
  O('Dip Gap','gap',{gap:{c:V(6.2,4.04,4.1),n:V(0,0,1),u:V(1,0,0),hu:2.1,hv:.53}});
  // Doorway under the end of the rack, open from both sides.
  slabOU('Barani Door',V(-13.95,1.53,4.02),V(.48,.055,.64),'tcSteel');
  const arch=O('Rack corner','building');
  for(const z of [3.44,4.6])for(const x of [-14.39,-13.51])B(arch,x,1.61,z,.08,3.22,.08,'tcTeal');
  for(const x of [-14.395,-13.505])D(x,1.53,4.02,.09,.11,1.19,'tcRackRed');
  for(const z of [3.75,4.29])pipe(arch,V(-14.39,1.87,z),V(-13.51,1.87,z),.27,'tcCard');
  B(arch,-13.95,2.49,4.02,.82,.62,1.16,'tcCrate2');
  B(arch,-13.95,3.19,4.02,.96,.1,1.21,'tcRackRed');
  O('Barani Door Opening','gap',{gap:{c:V(-13.95,.735,4.02),n:V(-1,0,0),u:V(0,0,1),hu:.54,hv:.735}});
  for(const z of [-.8,1.32,3.44]){
   if(z<3.44)for(const x of [-14.39,-13.51])B(arch,x,1.61,z,.08,3.22,.08,'tcTeal');
   if(z<3.44)for(const y of [.14,1.53,2.54,3.19]){
    B(arch,-13.95,y,z+1.06,.96,.105,2.12,'tcRackRed');
    if(y<3)B(arch,-13.95,y+.33,z+1.06,.84,.55,1.82,'tcCard');
   }
  }
  rack('Tool stock',-2.15,0,2,2.12,[.17,1.53,2.61,3.61]);
  rack('Warehouse stock',-7,4,2,2,[.15,1.26,2.4,3.57]);
  rack('North stock',1,-25,6,2.55,[.14,1.32,2.54,3.77]);
  rack('Dock stock',-17.4,-24.7,2,2.2,[.12,1.36,2.6,3.86]);
  rack('Sheet storage',5,-14.3,3,2.3,[.18,1.4,2.6,3.85]);
  rack('Stock room',16.6,-24.7,3,2.3,[.2,1.52,2.75,3.99]);
  // Crate aisles and a stacked bridge.
  function crate(x,z,w,d,h){
   const o=O('Shipping crate','building');
   B(o,x,h/2,z,w,h,d,'tcCrate');
   for(const s of [-1,1]){
    D(x,h/2+s*(h/2-.09),z,w+.028,.12,d+.028,'tcCrate2');
    D(x+s*(w/2-.09),h/2,z,.11,h,d+.03,'tcPallet');
    D(x+.15,h*.68,z+s*(d/2+.008),.3,.18,.012,'tcWhite');
   }
  }
  for(const x of [-18.7,-11.9,-9.2,-5.2])for(let j=0;j<4;j++)crate(x,-20.3+j*2.62,1.65,2.17,1.61+.45*(j%3));
  slabOU('Crate tunnel',V(-10.55,2.28,-17.68),V(2.08,.2,1.06),'tcPallet');
  wall('Exhibit booth','z',-15.2,-17.1,-3.1,2.85,[[-9,1.37]],'tcBlack');
  for(const z of [-16,-13,-6,-4])D(-15.125,.12,z,.04,.07,1.92,'tcForkRed');
  function table(x,z,w=2.6,d=1.28,y=.94){
   slabOU('Worktable',V(x,y,z),V(w/2,.05,d/2),'tcPallet');
   const o=O('Table legs','building');
   for(const s of [-1,1])for(const t of [-1,1])B(o,x+(w/2-.1)*s,y/2,z+(d/2-.1)*t,.075,y,.075,'tcSteel');
   D(x,y+.062,z,w-.02,.024,d-.02,'tcWhite');
  }
  for(const [x,z] of [[-4,-9],[-4,-5],[3.5,-9],[6.5,-6],[14,-20],[18,-15],[14,-13],[12.5,2]])table(x,z);
  for(let i=0;i<3;i++){
   const x=-12.9+i*3.5;
   B(shell,x,.76,-3,2.4,1.52,1.88,'tcPallet');
   for(let j=0;j<8;j++)D(x,.15+j*.18,-3,2.43,.027,1.91,'tcWalnut');
  }
  wall('Mill partition','z',10,-26,4.6,5.1,[[-19,3.1,3.32],[-8,2.6,3.16],[2,1.36]]);
  for(let z=-25;z<0;z+=1.25)D(9.934,4.12,z,.01,1.93,.047,'tcWhite');
  wall('Paint shop','x',-9,10,21,4,[[14,2.6,2.85]]);
  wall('Print shop','x',0,10,21,5.1,[[12,1.18],[18,1.25]]);
  const ducts=O('Dust extraction','building');
  pipe(ducts,V(16,4,-25),V(16,4,-10),.19,'tcDuct');
  for(const z of [-20,-13]){
   pipe(ducts,V(16,4,z),V(14,3.58,z),.135,'tcDuct');
   pipe(ducts,V(14,3.58,z),V(14,1.32,z),.105,'tcHose');
   B(ducts,14,1.19,z,1.19,.39,.76,'tcTeal');
  }
  for(const x of [12,18.6]){
   B(shell,x,1.44,-7,2.6,2.88,.3,'tcDoorWhite');
   table(x,-5.72,2.55);
  }
  // Receiving bay, office loop and lobby.
  wall('Receiving','x',4.6,-20.5,-14,5.1,[[-17,3.5,3.4]]);
  wall('Bay office','z',-14,4.6,15,5.1,[[11.8,1.12]]);
  rack('Receiving shelves',-17.1,14.2,3,2,[.2,1.42,2.8]);
  crate(-19,8,1.45,2,1.9);
  wall('Office north','x',9,-14,14.6,2.62,[[-10,1.1],[-4,1.12],[2,1.12],[12,1.08]],'tcOffice');
  wall('Office south','x',11,-14,14.6,2.62,[[-8,1.1],[0,1.1],[8,1.1]],'tcOffice');
  wall('Reception','z',14.6,0,15,2.62,[[2.4,1.2],[10,1.56]],'tcOffice');
  for(const x of [-6,0,10])wall('Dividers','z',x,4.6,9,2.6,[],'tcOffice');
  for(const x of [-6,4])wall('Meeting room','z',x,11,15,2.6,[],'tcOffice');
  for(const [x,z,w,d] of [[.3,10.8,28.6,8.4],[-5,5.6,18,2],[11.5,5.6,6.2,2],[17.8,7.5,6.4,15]]){
   B(shell,x,2.67,z,w,.12,d,'tcCeil');
   const count=Math.floor(w/2);
   for(let i=0;i<count;i++)D(x+(i-(count-1)/2)*2,2.604,z,.62,.012,1.2,'tcLight');
  }
  for(const x of [-12,-7,-1.3,5,8.8,13.55]){
   B(shell,x,.59,8.39,1.64,1.18,.72,'tcWalnut');
   D(x,1.19,8.39,1.69,.035,.76,'tcWhite');
  }
  for(const x of [-12.5,-7,2,11])table(x,13,1.68,.85,.76);
  for(const x of [-11,5,9.5])B(shell,x,.63,10.64,1.42,1.26,.56,'tcSteel');
  B(shell,18,.57,5.8,3.25,1.14,.83,'tcWalnut');
  D(18,1.15,5.8,3.29,.04,.89,'tcBlack');
  table(18,11.6,3,1.32,.77);
  for(let i=0;i<7;i++)for(let j=0;j<3;j++)
   D(20.928,1.12+j*.46,8+i*.95,.024,.39,.84,['tcWalnut','tcBlue','tcCard','tcWhite','tcRed'][(i*3+j)%5]);
  S.mapKit.addPilot(K,-2,2);
  return K.done({id:'tcwarehouseb',title:'TC Warehouse B',theme:'industrial',zones,
   spawn:{pos:V(5.1,.03,.25),yaw:Math.PI},bounds:{x:[-20.5,21],z:[-26,15]}});
 };
})(typeof window!=='undefined'?window:globalThis);
