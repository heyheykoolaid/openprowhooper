const hatModels=hatLab.models;
const rackHats=[
 ['snap','Clappy’s Snapback','Land 10 Snapbacks.','#b7f739'],
 ['safety','Safety Third','Crash 100 times. You’re doing great.','#ffbf27'],
 ['prop','Propeller Beanie','Land 100 tricks.','#37d7ff'],
 ['dirt','The Dirtbag','Chain 10 tricks in Murderdome.','#efcab2'],
 ['heart','The Romantic','Some things are worth circling back to.','#ff507c','Orbit the heart tree in Moose Park three times in a row.'],
 ['goose','Golden Goose','Look for a little gold in every map.','#ffcc42','Find a hidden goose on every map.']
];
let shelfOpen=false,inspectHat=false,hatChoice=rackHats[0],hatTicket=0,spinProp=true,lastSpin=0,flipCap=false;
function collectible(){
 const key=shelfOpen?hatChoice?.[0]:hatLab.challenges.db.worn;
 return view==='build'&&hatModels.has(key)?key:'';
}
function openShelf(){
 shelfOpen=true;
 $('sheetTitle').textContent='Hats';
 profileLink.textContent='‹ Accessories';
 yaw=.57;pitch=.27;zoom=1;inspectHat=false;
 const db=hatLab.challenges.db;
 flipCap=db.reverse;
 selectHat(rackHats.find(h=>h[0]===db.worn)||hatChoice||rackHats[0]);
}
function resetShelf(){
 if(!shelfOpen)return;
 ++hatTicket;
 shelfOpen=inspectHat=false;
 delete casePanel.dataset.hat;
 delete casePanel.dataset.closeup;
 profileLink.textContent='Pilot card ↗';
 zoom=1;
}
function closeShelf(){
 resetShelf();$('sheetTitle').textContent='Accessories';
 if(trying)renderCase();else loadCase();
 casePanel.querySelector('[data-ac="shelf"]')?.focus();
}
function mountCollectible(group,parts){
 const T=THREE, key=collectible();
 const mount=new T.Group();
 mount.position.copy(hatLab.anchor(parts));
 hatMesh=hatLab.build(key,draw);
 hatMesh.userData.collectible=true;mount.add(hatMesh);group.add(mount);(parts.canopy??=[]).push(mount);
}
function poseCollectible(now){
 const key=collectible();
 const backwards=(shelfOpen?flipCap:hatLab.challenges.db.reverse)&&['snap','dirt','prop'].includes(key);
 hatMesh.rotation.set(.045,backwards?Math.PI:-.09,key==='snap'?-.065:0);
 if(hatMesh.userData.rotor&&spinProp&&!reduceMotion.matches)hatMesh.userData.rotor.rotation.y=now*.0046;
}
function paintRack(status=''){
 const id=hatChoice?.[0], cap=['snap','dirt','prop'].includes(id);
 const {db,unlocked,goal,maps,spots,saved}=hatLab.challenges;
 const earned=id&&unlocked(id),wearing=id===db.worn&&(!cap||db.reverse===flipCap);
 const focus=casePanel.querySelector(':focus')?.dataset.pick;
 const scroll=casePanel.querySelector('.hatShelf')?.scrollTop||0;
 const reveal=casePanel.querySelector('details[open]')&&casePanel.dataset.hat===id;
 casePanel.dataset.hat=id||'none';
 casePanel.dataset.closeup=inspectHat?'yes':'no';
 const count=Object.keys(goal).filter(unlocked).length;
 const detail=id==='heart'?'Best streak · ':id==='dirt'?'Best combo · ':'';
 const list=id==='goose'?'<ul class="flock">'+maps.map(m=>'<li>'+(db.found.includes(m)?'✓ ':'○ ')+esc(S.MAPS[m].title)+(db.found.includes(m)?'':' · '+spots[m][3])+'</li>').join('')+'</ul>':'';
 const action=earned?(wearing?'Unequip':'Equip'):db.worn?'Unequip':'Locked';
 casePanel.innerHTML=`<div class="hatShelf">
 <div class="hTitle"><span>${count} / 6 UNLOCKED</span>${mode==='menu'?'<button data-pick="profile">Pilot profile ↗</button>':''}<span>${saved?'ON THIS DEVICE':'STORAGE UNAVAILABLE'}</span></div>
 <div class="hatCards">${rackHats.map(([key,title,desc,color],i)=>`<button data-pick="${key}" style="--stitch:${color}" aria-pressed="${id===key}">
 <span>${db.worn===key?'WORN':unlocked(key)?'✓':db[key]+' / '+goal[key]}</span><img alt="" src="${hatLab.assets[key+'.png']}" ><b>${title}</b></button>`).join('')}</div>
 <div class="hatText" aria-live="polite"><small>${!saved?'Progress is temporary · storage unavailable':status||(id?(earned?(wearing?'Equipped':'Unlocked'):detail+db[id]+' / '+goal[id]+' · Preview'):'Preview off')}</small>
 <strong>${hatChoice?.[1]||'No hat'}</strong>
 <p>${hatChoice?.[2]||'Choose a hat to try it on.'}</p>
 ${hatChoice?.[4]?'<details '+(reveal?'open':'')+'><summary>Reveal challenge</summary>'+hatChoice[4]+list+'</details>':''}
 <div class="hatHelp">${issued?.hat==='crown'?'Weekly crown takes priority. Remove it in Accessories to wear this hat.':'Free Fly or 2:00 · Wear across builds on this device.'}</div>
 </div></div>
 <div class="hatFoot">
 ${cap?'<button data-pick="reverse" aria-pressed="'+flipCap+'">Backwards</button>':''}
 ${id==='prop'&&!reduceMotion.matches?'<button data-pick="spin">'+(spinProp?'Stop prop':'Spin prop')+'</button>':''}
 <button data-pick="inspect" ${id?'':'disabled'}>${inspectHat?'Full build':'Close-up'}</button>
 <button data-pick="equip" ${earned&&hatModels.has(id)||!id&&db.worn?'':'disabled'}>${earned||!id?action:'Locked'}</button>
 ${mode==='menu'?'<button class="hot" data-pick="fly">Free fly</button>':''}
 </div>`;
 casePanel.querySelector('.hatShelf').scrollTop=scroll;
 if(focus)casePanel.querySelector('[data-pick="'+focus+'"]')?.focus({preventScroll:true});
}
async function selectHat(hat){
 const ticket=++hatTicket;hatChoice=hat;
 if(!hat){inspectHat=false;zoom=1}
 const id=hat?.[0];
 if(id&&!hatModels.has(id)){
   paintRack('LOADING');draw();
   try{await hatLab.load(id)}
   catch{if(ticket===hatTicket)paintRack('MODEL UNAVAILABLE');return}
 }
 if(ticket!==hatTicket)return;
 paintRack();draw();
}
function shelfAction(e){
 const btn=e.target.closest('button'),k=btn?.dataset.pick;
 if(!k||btn.disabled)return;
 if(k==='inspect'){inspectHat=!inspectHat;zoom=1;pitch=inspectHat?.22:.27;yaw=.58;separate(0)}
 else if(k==='reverse')flipCap=!flipCap;
 else if(k==='spin')spinProp=!spinProp;
 else if(k==='equip'){
   const {db,equip}=hatLab.challenges;
   const id=hatChoice?.[0],flip=['snap','dirt','prop'].includes(id)&&flipCap;
   equip(!id||db.worn===id&&db.reverse===flip?null:id,flip);
 }else if(k==='profile'&&mode==='menu'){root.activeElement?.blur();pilotRoom.open();return;}else if(k==='fly'&&mode==='menu'){
   root.activeElement?.blur();saveTune();activeBench.release();screen.classList.remove('bench');
   startFly(false);return;
 }else{
   const hat=rackHats.find(h=>h[0]===k);
   if(!hat)return;
   const {db}=hatLab.challenges;
   flipCap=db.worn===k&&db.reverse;
   return selectHat(hatChoice===hat?null:hat);
 }
 paintRack();draw();
};
