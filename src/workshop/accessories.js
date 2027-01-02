// A preview layer. Never write to the pilot's actual parts, colours or tune.
const wardrobe=flightLab.pilot;
const casePanel=document.createElement('section');
casePanel.id='casePanel';
casePanel.hidden=true;
panel.append(casePanel);
const profileLink=document.createElement('button');
profileLink.id='acProfile';
profileLink.hidden=true;
profileLink.innerHTML='Pilot card '+sym('M5 12h14m-6-6 6 6-6 6',16);
profileLink.onclick=()=>{if(shelfOpen)closeShelf();else if(trying)showPilotCard()};
$('sheetHead').append(profileLink);
let issued=null,trying=null,caseOpen=false,writing=false,caseVersion=0;
const findFinish=id=>wardrobe.finishes.find(f=>f.id===id)||wardrobe.finishes[0];
function shownGear(){
  if(!wardrobe||view!=='build')return null;
  return caseOpen?trying:wardrobe.forBuild(spec);
}
function displaySpec(s){
  const gear=shownGear();
  if(!gear||(listOpen&&category==='look'))return s;
  const paint=findFinish(gear.finish).paint;
  return paint?{...s,look:{...s.look,...paint}}:s;
}
function wearCharm(){return shownGear()?.charm==='clappy'}
const reduceMotion=matchMedia('(prefers-reduced-motion: reduce)');
let hatMesh=null,lastFloat=0;
function poseHat(now){
  if(hatMesh.userData.collectible)return poseCollectible(now);
  lastFloat=now;
  const t=reduceMotion.matches?0:now*Math.PI/1800;
  hatMesh.position.y=.0008*Math.sin(t);
  hatMesh.rotation.set(.07+.03*Math.sin(t),-.23+.13*Math.cos(t),-.1+.04*Math.cos(t));
}
const reigning=()=>issued?.crownUntil>Date.now();
const gearOf=data=>({finish:data.finish,charm:data.charm,hat:data.hat||'none'});
function wearHat(){
  if(!shelfOpen&&shownGear()?.hat==='crown'&&(caseOpen||wardrobe.publicLab||reigning()))return 'crown';
  return collectible();
}
function mountCrown(group,parts){if(wearHat()==='crown')hatMesh=fitWeeklyHat(group,parts);else mountCollectible(group,parts)}
function tickHat(now){
  if(hatMesh?.userData.rotor&&!frame&&spinProp&&!reduceMotion.matches&&now-lastSpin>40){
    lastSpin=now;
    poseCollectible(now);
    renderer.render(scene,cam);
  }
  if(!wardrobe)return;
  if(wardrobe.champion){
    if(!writing&&issued&&(championVersion!==wardrobe.champion.version||crownBoard!==(wardrobe.champion.weekly||null)))syncChampion();
  }else if(issued && (caseOpen||issued.crownUntil) && now>=nextBoardCheck)void checkChampion();
  if(crownBoard && crownBoard.until<=Date.now()){
    crownBoard=null;nextBoardCheck=0;labelChampion();
  }
  if(issued?.crownUntil && !reigning()){
    issued.crownUntil=0;
    issued.hat='none';
    if(trying){
      trying.hat='none';
      renderCase('The weekly crown has expired. Your other accessories stay equipped.');
    }else draw();
    return;
  }
  if(!hatMesh || hatMesh.userData.collectible || frame || reduceMotion.matches || now-lastFloat<1000/30-.5)return;
  poseHat(now);
  // The bench preserves its drawing buffer. While the view is still, redraw
  // just the crown's swept volume, including anything in front of or behind it.
  // Align to actual pixels. Three floors the scaled viewport, which otherwise
  // shifts the patch by a fraction of a pixel on zoomed or HiDPI displays.
  const w=cvEl.width,h=cvEl.height,cw=cvEl.clientWidth,ch=cvEl.clientHeight;
  if(!w||!h||!cw||!ch)return;
  const vp=new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
    .multiply(hatMesh.parent.matrixWorld);
  const box=new THREE.Box3(new THREE.Vector3(-.014,-.005,-.014),new THREE.Vector3(.014,.017,.014)).applyMatrix4(vp);
  const x=Math.max(0,Math.floor((box.min.x+1)*w/2)-2),y=Math.max(0,Math.floor((box.min.y+1)*h/2)-2);
  const width=Math.min(w,Math.ceil((box.max.x+1)*w/2)+2)-x,height=Math.min(h,Math.ceil((box.max.y+1)*h/2)+2)-y;
  if(width<=0||height<=0)return;
  const ratio=renderer.getPixelRatio(),css=n=>(n+.001)/ratio;
  const sx=cw/w,sy=ch/h;
  cam.setViewOffset(cw,ch,x*sx,(h-y-height)*sy,width*sx,height*sy);
  renderer.setViewport(css(x),css(y),css(width),css(height));
  renderer.setScissor(css(x),css(y),css(width),css(height));
  renderer.setScissorTest(true);
  try{renderer.render(scene,cam)}
  finally{
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,cw,ch);
    cam.clearViewOffset();
  }
}
function mountCharm(group,parts){
  fitTopper(group,parts,wardrobe.image,()=>{if(mesh?.g===group)draw()});
}
let crownBoard=null,nextBoardCheck=0,checkingCrown=false,championVersion=-1;
function syncChampion(){
  const board=wardrobe.champion;
  championVersion=board.version;
  crownBoard=board.weekly||null;
  labelChampion();
  if(!issued)return;
  const gear=board.gear(spec);
  if(issued.crownUntil===gear.crownUntil&&issued.hat===gear.hat)return;
  const lost=issued.crownUntil&&!gear.crownUntil;
  if(trying&&(lost||trying.hat===issued.hat))trying.hat=gear.hat;
  Object.assign(issued,gear);
  if(trying)renderCase(lost?'Crown unavailable. Check the weekly result.':'');
  else draw();
}
function labelChampion(){
  const b=casePanel.querySelector('[data-ac="champion"]');
  if(!b)return;
  const champ=crownBoard?.status==='ranked'?crownBoard.podium[0].name:null;
  b.textContent=champ?'Champion · '+champ+'  ›':'Weekly results  ›';
}
async function checkChampion(force=false){
  if(!wardrobe||writing)return;
  if(wardrobe.champion){
    const version=caseVersion;
    await wardrobe.champion.refresh(force);
    if(version===caseVersion&&!writing)syncChampion();
    return;
  }
  if(checkingCrown)return checkingCrown;
  checkingCrown=readChampion();
  try{await checkingCrown}finally{checkingCrown=false}
}
async function readChampion(){
  const version=caseVersion;
  nextBoardCheck=performance.now()+300000;
  try{
    const res=await fetch('/lab/crown',{cache:'no-store',headers:wardrobe.pilotHeaders()});
    if(!res.ok)throw Error();
    const {weekly,gear}=await res.json();
    if(version!==caseVersion||writing){nextBoardCheck=0;return}
    wardrobe.rememberGear(gear);
    crownBoard=weekly;labelChampion();
    if(issued && issued.crownUntil!==gear.crownUntil){
      const lost=issued.crownUntil && !gear.crownUntil;
      issued=gear;
      if(trying){
        if(lost)trying.hat='none';
        renderCase(lost?'Crown unavailable. Check the weekly result.':'Champion confirmed. Choose the crown to equip it.');
      }else draw();
    }
  }catch{
    if(version!==caseVersion)return;
    crownBoard=null;labelChampion();
    if(issued?.crownUntil){
      issued.crownUntil=0;issued.hat='none';
      if(trying){trying.hat='none';renderCase('Unable to check the weekly result.')}else draw();
    }
  }
}
function showChampion(){
  const dialog=document.createElement('dialog');
  dialog.className='weeklyPanel';
  dialog.setAttribute('aria-label','Weekly championship');
  root.append(dialog);
  dialog.innerHTML='<header>Weekly challenge<button aria-label="Close">×</button></header><section>Checking the board…</section>';
  dialog.querySelector('button').onclick=()=>dialog.close();
  dialog.onclose=()=>dialog.remove();
  dialog.onkeydown=e=>e.stopPropagation();
  dialog.showModal();
  const body=dialog.querySelector('section');
  async function update(){
    await checkChampion(true);
    if(!dialog.open)return;
    const r=crownBoard;
    if(!r||r.status==='unavailable'||r.until<=Date.now()){
      body.innerHTML='<p>Last week’s results are unavailable. The crown stays locked.</p><button>Retry</button>';
      body.querySelector('button').onclick=update;
      return;
    }
    const date=t=>new Date(t).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'});
    const ranked=r.status==='ranked';
    body.innerHTML='<small></small><h2></h2><ol></ol><p></p><div class="champActions"></div>';
    body.querySelector('small').textContent=date(r.week)+' – '+date(r.end)+' UTC  /  '+r.count+' ranked '+(r.count===1?'pilot':'pilots');
    body.querySelector('h2').textContent=r.event+(r.map?' · '+r.map:'');
    for(const [i,row] of r.podium.entries()){
      const line=document.createElement('li');
      line.innerHTML='<span></span><b></b><strong></strong>';
      line.querySelector('span').textContent='0'+(i+1);
      line.querySelector('b').textContent=row.name;
      line.querySelector('strong').textContent=row.value.toLocaleString()+' '+r.unit;
      body.querySelector('ol').append(line);
    }
    const info=body.querySelector('p'),actions=body.querySelector('.champActions');
    if(!ranked){
      info.textContent=r.status==='empty'?'No qualifying runs this week.':r.status==='tie'?'Still tied after the event tiebreakers. Crown on hold.':'Winning run needs an identity check.';
      return;
    }
    const end=date(r.until)+' at 00:00 UTC';
    if(reigning()){
      info.textContent='This profile can wear the crown until '+end+'.'+(wardrobe.publicLab?' Saved on this device. No Lab sharing required.':'');
      actions.innerHTML='<button>Try on crown</button>';
      actions.firstChild.onclick=()=>{dialog.close();trying.hat='crown';renderCase()};
      return;
    }
    info.textContent='The crown follows '+r.podium[0].name+' until '+end+'. We use your leaderboard ID or pilot name. Everyone can preview it.';
  }
  update();
}
function accessoryTab(){
  $('nav').classList.add('withGear');
  $('nav').insertAdjacentHTML('beforeend','<button data-cat="accessories" title="Accessories" aria-label="Accessories">'+
    sym('M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z')+'<span>Accessories</span></button>');
}
async function refreshEquipped(){
  const id=hatLab.challenges.db.worn;
  if(id)hatLab.load(id).then(draw).catch(()=>{});
  if(!wardrobe)return;
  const version=caseVersion;
  try{
    const data=await wardrobe.wardrobe();
    if(version===caseVersion&&!caseOpen){issued=data;draw();void checkChampion()}
  }catch{if(version===caseVersion&&!caseOpen){issued=null;draw()}}
}
function showAccessories(){
  const visible=view==='build'&&listOpen&&category==='accessories';
  if(visible){
    $('rack').hidden=$('summary').hidden=true;
    $('sheetTitle').textContent='Accessories';
  }
  $('rUndo').hidden=visible;
  profileLink.hidden=!visible||!wardrobe;
  if(caseOpen===visible)return;
  casePanel.hidden=!(caseOpen=visible);
  if(visible){
    if(wardrobe)loadCase();else openShelf();
  }else {caseVersion++;trying=null;resetShelf();draw()}
}
async function loadCase(){
  const ticket=++caseVersion;
  trying=null;issued=null;
  casePanel.innerHTML='<div class="acInfo" role="status">Checking your collection…</div>';
  try{
    const data=await wardrobe.wardrobe();
    if(ticket!==caseVersion)return;
    issued=data;trying=gearOf(data);
    renderCase();void checkChampion();
  }catch{
    if(ticket===caseVersion)casePanel.innerHTML='<p>Collection unavailable.</p><button data-ac="shelf">Collectible hats</button><button data-ac="retry">Try again</button>';
  }
}
// Older preview stores can't distinguish a new visitor from a pilot with zero marks.
// Let existing pilots save even after they turn sharing off. Hats save locally.
function charmHint(){
  if(!wardrobe.publicLab || issued.hasProfile || issued.credit || trying.charm!=='clappy' || issued.charm==='clappy')return '';
  return 'Mini Clappy needs a Flight Lab profile. Your first use of “Share marked attempts” creates one. If you already have a profile, sharing can stay off.'+
    (trying.hat==='crown' && issued.hat!=='crown'?' Select None under antenna charms to equip just the crown without sharing.':'');
}
function renderCase(message=''){
  if(shelfOpen){paintRack(message);draw();return}
  const f=findFinish(trying.finish),hasPin=trying.charm==='clappy',credits=issued.credit;
  const crowned=trying.hat==='crown',winner=reigning(),previewCrown=crowned&&!winner;
  const currentHat=hatLab.equipped();
  const hint=charmHint();
  const locked=f.cost>credits||previewCrown||!!(hint&&issued.hasProfile===false);
  if(!message&&f.cost<=credits&&!previewCrown)message=hint;
  const changed=trying.finish!==issued.finish||trying.charm!==issued.charm||trying.hat!==issued.hat;
  const scroll=casePanel.querySelector('.acBody')?.scrollTop||0;
  const next=wardrobe.finishes.find(x=>x.cost>credits);
  const rows=wardrobe.finishes.map(item=>{
    const paint={frame:'#e0ded5',canopy:'#353947',props:'#71d5e5',...spec.look,...item.paint};
    const status=item.cost>credits?item.cost+' CR':item.id===issued.finish?'Fitted':'Owned';
    const swatches=['frame','canopy','props'].map(n=>'<i style="background:'+(/^#[a-f0-9]{6}$/i.test(paint[n])?paint[n]:'#ddd')+'"></i>').join('');
    return '<button data-finish="'+item.id+'" style="--tone:'+item.tone+'" aria-pressed="'+(f.id===item.id)+'"><span class="acPaint">'+swatches+'</span><b>'+item.name+'</b><small>'+status+'</small></button>';
  }).join('');
  casePanel.innerHTML=`
    <div class="acBody">
      <div class="acHead"><b>Flight Lab</b><span>${credits} ${credits===1?'credit':'credits'}</span></div>
      <progress max="${next?.cost||15}" value="${credits}" aria-label="Credits towards next finish"></progress>
      <small>${next?next.name+' unlocks at '+next.cost+(next.cost===1?' credit':' credits'):'All finishes unlocked'}</small>
      <div class="acHead"><b>Finish</b><small>01 / 03</small></div>
      <div class="acGrid">${rows}</div>
      <div class="acHead"><b>Hats</b><button data-ac="champion">Weekly results  ›</button></div>
      <button class="hatEntry" data-ac="shelf">Collectible hats · ${Object.keys(hatLab.challenges.goal).filter(hatLab.challenges.unlocked).length} / 6  ›</button>
      <div class="acGrid acPins">
        <button data-hat="none" aria-pressed="${!crowned}">${sym('M4 12h16',22)}<b>${currentHat?hatLab.label(currentHat):'None'}</b></button>
        <button data-hat="crown" aria-pressed="${crowned}"><img alt="" src="${weeklyCrownThumb}"><b>Weekly crown<small>${winner?'Champion · Until Monday UTC':'Champion only'}</small></b></button>
      </div>
      <div class="acHead"><b>Antenna charms</b><small>03 / 03</small></div>
      <div class="acGrid acPins">
        <button data-pin="none" aria-pressed="${!hasPin}">${sym('M4 12h16',22)}<b>None</b></button>
        <button data-pin="clappy" aria-pressed="${hasPin}"><img alt="" src="${wardrobe.art}"><b>Mini Clappy</b></button>
      </div>
      <div class="acInfo" role="status">${message|| (previewCrown?'Preview only. Win the weekly challenge to wear the crown for the following week.':locked?'Mark '+(f.cost-credits)+' more '+(f.cost-credits===1?'attempt':'attempts')+' in Flight Lab to unlock '+f.name+'. Misses count.':crowned?'Yours until Monday at 00:00 UTC.':hasPin?'Mini Clappy rides on your antenna and stays out of your FPV view.': f.paint?f.desc:'Your original colours. Choose a finish to try it on.')}</div>
    </div>
    <div class="acActions">
      <button data-ac="lab">Flight Lab</button>
      <button data-ac="${locked?'undo':'save'}" ${writing||!changed?'disabled':''}>${writing?'Saving…':locked?'End preview':!changed?'✓ Equipped':f.id==='stock'&&!hasPin&&!crowned?'Restore original':'Equip'}</button>
    </div>`;
  labelChampion();
  casePanel.querySelector('.acBody').scrollTop=scroll;
  $('badge').textContent=locked?'Locked preview':changed?'Preview':'Equipped';
  stageNode.classList.toggle('previewing',changed);
  draw();
}
function showPilotCard(){
  const card=document.createElement('dialog');
  card.className='acCard';
  const f=findFinish(trying.finish);
  card.innerHTML='<header><b>Pilot preview</b><button aria-label="Close">×</button></header><img alt="Your build as previewed"><div><small>Selected build</small><h2></h2><p></p><small></small></div>';
  root.append(card);
  card.querySelector('header b').textContent=(pilotName()||'Local pilot')+'  /  Profile preview';
  card.querySelector('img').src=cvEl.toDataURL('image/png');
  card.querySelector('h2').textContent=title(spec);
  const currentHat=hatLab.equipped();
  card.querySelector('p').textContent=f.name+(trying.hat==='crown'?'  +  Weekly crown':currentHat?'  +  '+hatLab.label(currentHat):'')+(trying.charm==='clappy'?'  +  Mini Clappy':'');
  card.querySelector('div small:last-child').textContent=f.cost>issued.credit||(trying.hat==='crown'&&!reigning())?'Locked preview · Private':'Private preview · Nothing published';
  card.querySelector('button').onclick=()=>card.close();
  card.onclose=()=>card.remove();
  card.onkeydown=e=>e.stopPropagation();
  card.showModal();
}
casePanel.onclick=async e=>{
  const btn=e.target.closest('button');
  if(!btn||writing)return;
  if(shelfOpen)return shelfAction(e);
  if(btn.dataset.ac==='shelf')return openShelf();
  const {finish,pin,hat,ac}=btn.dataset;
  if(ac==='retry')return loadCase();
  if(ac==='champion')return showChampion();
  if(ac==='lab'){
    if(mode!=='menu')return toast('Return to the menu to fly in the Lab');
    homeSheet();activeBench.release();show('#mainMenu');wardrobe.open();return;
  }
  if(ac==='undo')trying=gearOf(issued);
  if(finish)trying.finish=finish;
  if(pin)trying.charm=pin;
  if(hat)trying.hat=hat;
  if(ac==='save'){
    const ticket=caseVersion;
    writing=true;renderCase();
    try{
      const data=await wardrobe.wardrobe({...trying});
      if(ticket!==caseVersion)return;
      issued=data;
      trying=gearOf(data);
      writing=false;
      return renderCase('Equipped on this build. Your saved parts and tune are unchanged.');
    }catch{
      writing=false;
      if(ticket===caseVersion)renderCase('Could not equip. '+(charmHint()||'Reopen Accessories to refresh your collection.'));
      return;
    }finally{writing=false}
  }
  renderCase();
  const dest=hat?'[data-hat="'+hat+'"]':finish?'[data-finish="'+finish+'"]':pin?'[data-pin="'+pin+'"]':'[data-finish="'+trying.finish+'"]';
  casePanel.querySelector(dest)?.focus({preventScroll:true});
};
