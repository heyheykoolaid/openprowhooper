// Local-only challenge state. No simulation mutations or score writes.
function makeHatChallenges(storage, notify) {
 const names={snap:'Clappy’s Snapback',safety:'Safety Third',prop:'Propeller Beanie',dirt:'The Dirtbag',heart:'The Romantic',goose:'Golden Goose'};
 const spots={
   moose:[-6,1.4,-20,'A split trunk'],
   frequency:[-14,10.95,13,'The port ion drive'],
   clappy:[18,3.75,-3,'Under the footbridge'],
   tcwarehouse:[-17.2,1.6,-34.15,'The forklift cab'],
   house:[13,2.2,14,'Through the coffee table'],
   murderdome:[8,5.2,0,'The second chain gate'],
   haunt:[17.8625,.9,-7.55,'Beneath the pink bridge'],
   edge:[-5,2.5,31.5,'Under the rock arch']
 };
 const maps=Object.keys(spots),goal={snap:10,safety:100,prop:100,dirt:10,heart:3,goose:maps.length};
 const key='opw.hatStudio.v1';
 let db={},saved=true,pendingChoice=false;
 try{db=JSON.parse(storage.getItem(key))||{}}catch{saved=false}
 if(typeof db!=='object'||Array.isArray(db))db={};
 for(const k of Object.keys(goal))db[k]=Number.isSafeInteger(db[k])?Math.max(0,Math.min(goal[k],db[k])):0;
 db.found=maps.filter(k=>Array.isArray(db.found)&&db.found.includes(k));
 db.goose=db.found.length;
 const unlocked=k=>Object.hasOwn(goal,k)&&db[k]>=goal[k];
 if(!unlocked(db.worn))db.worn=null;
 const flipable=k=>['snap','dirt','prop'].includes(k);
 db.reverse=flipable(db.worn)&&!!db.reverse;
 let notices=[],changed=false;
 // Preserve newer unlocks and equipment when another tab last wrote this save.
 function sync(selection=false){
   try{
     const other=JSON.parse(storage.getItem(key));
     if(!other||typeof other!=='object')return;
     for(const k of Object.keys(goal)){
       if(Number.isSafeInteger(other[k]))db[k]=Math.max(db[k],Math.min(goal[k],other[k]));
     }
     if(Array.isArray(other.found))db.found=maps.filter(k=>db.found.includes(k)||other.found.includes(k));
     db.goose=db.found.length;
     if(!selection&&!pendingChoice){
       db.worn=typeof other.worn==='string'&&unlocked(other.worn)?other.worn:null;
       db.reverse=flipable(db.worn)&&other.reverse===true;
     }
   }catch{saved=false}
 }
 function save(selection=false){
   if(!changed)return;
   changed=false;
   pendingChoice ||= selection;
   sync(selection);
   try{storage.setItem(key,JSON.stringify(db));pendingChoice=false;saved=true}catch{saved=false}
   if(notices.length)notify('Hat unlocked',notices.join(' + '));
   notices=[];
 }
 function set(k,n){
   if(n<=db[k]||unlocked(k))return;
   db[k]=Math.min(goal[k],n);
   changed=true;
   if(unlocked(k))notices.push(names[k]);
 }
 function equip(k,reverse=false){
   if(k!==null&&!unlocked(k))return false;
   db.worn=k;db.reverse=flipable(k)&&reverse;changed=true;save(true);return true;
 }
 const seen=new WeakSet();
 function chain(map,length){
   if(map==='murderdome'&&Number.isSafeInteger(length))set('dirt',length);
   save();
 }
 function award(r,map,comboLength){
   if(!r||!spots[map]||seen.has(r)||!['CLEAN','SLOPPY','BUMP'].includes(r.exec))return;
   seen.add(r);
   if(r.exec!=='BUMP'){
     set('prop',db.prop+1);
     if(r.name==='Snapback')set('snap',db.snap+1);
     if(map==='murderdome')set('dirt',comboLength);
   }
   save();
 }
 let previous=null,angle=null,turn=0,peak=0,idle=0,crashLatch=false;
 function breakOrbit(){angle=null;turn=peak=idle=0}
 function reset(){previous=null;breakOrbit();crashLatch=false}
 function orbit(p,tree,dt){
   const x=p.x-tree.x,z=p.z-tree.z,r=x*x+z*z;
   if(r<.56**2||r>5.5**2||p.y<.16||p.y>10){breakOrbit();return}
   const a=Math.atan2(z,x);
   if(angle!==null){
     let d=a-angle;
     if(d>Math.PI)d-=2*Math.PI;
     if(d< -Math.PI)d+=2*Math.PI;
     if(Math.abs(d)>Math.PI*.6){breakOrbit();angle=a;return}
     // Integrate signed travel. Corrective movements undo progress, and a
     // sustained reversal starts a fresh sequence at the actual turning point.
     turn+=d;
     if(Math.abs(turn)>Math.abs(peak)&&peak*turn>=0){peak=turn;idle=0}
     else if(Math.abs(peak-turn)>Math.PI/4){turn-=peak;peak=turn;idle=0}
     else if((idle+=dt)>2){breakOrbit();angle=a;return}
     const laps=Math.floor((Math.abs(turn)+1e-7)/(2*Math.PI));
     if(laps>db.heart)set('heart',laps);
     if(laps>0&&laps<3&&Math.abs(turn-d)<laps*2*Math.PI-1e-7)notify('The Romantic',laps+' / 3 laps');
   }
   angle=a;
 }
 function sample(map,p,armed,crashed,dt,tree,canFind=true){
   const spot=spots[map];
   if(!spot){reset();return}
   if(crashed){
     if(!crashLatch){set('safety',db.safety+1);save()}
     crashLatch=true;previous=null;breakOrbit();return
   }
   if(!armed){previous=null;breakOrbit();return}
   crashLatch=false;
   if(previous&&(p.x-previous.x)**2+(p.y-previous.y)**2+(p.z-previous.z)**2>25){previous=null;breakOrbit()}
   const a=previous||p;
   if(canFind&&!db.found.includes(map)){
     // Swept pickup, including between display frames.
     const dx=p.x-a.x,dy=p.y-a.y,dz=p.z-a.z,x=spot[0]-a.x,y=spot[1]-a.y,z=spot[2]-a.z;
     const u=Math.max(0,Math.min(1,(dx*x+dy*y+dz*z)/(dx*dx+dy*dy+dz*dz||1)));
     if((x-u*dx)**2+(y-u*dy)**2+(z-u*dz)**2<=.62**2){
       db.found.push(map);set('goose',db.found.length);
       if(!unlocked('goose'))notify('Golden Goose',db.goose+' / '+goal.goose+' found');
     }
   }
   if(map==='moose'&&tree&&!unlocked('heart'))orbit(p,tree,dt);
   if(!previous)previous={};
   previous.x=p.x;previous.y=p.y;previous.z=p.z;
   save();
 }
 return {sync,chain,db,spots,names,goal,maps,unlocked,award,sample,reset,equip,get saved(){return saved}};
}
