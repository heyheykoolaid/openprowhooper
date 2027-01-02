// Local Flight Lab. A tap records the pilot's interpretation independently of any awards.
var flightLab = (() => {
  const publicLab=false/*PUBLIC_FLIGHT_LAB*/;
  const alpha=!publicLab&&location.hostname==='127.0.0.1' && ['8958','8959'].includes(location.port);
  const beta=publicLab||(location.host==='127.0.0.1:8963'&&typeof betaClip==='function');
  const labPath=url=>publicLab?url.replace('/lab/','/lab/api/'):url;
  const labFetch=(url,options)=>fetch(labPath(url),{...options,cache:'no-store',redirect:'error',credentials:'same-origin',referrerPolicy:'no-referrer'});
  let updateSharing=()=>{};
  let grant=null,grantEnds=0,sharingPending=false;
  const canShare=()=>!anonOn()&&(beta?!!grant&&(!publicLab||Date.now()<grantEnds):alpha&&tel.on);
  const {tasks,goal}=labRotations;
  const previewPilot=beta||location.host==='127.0.0.1:8962';
  const practiceOnly=previewPilot&&new URLSearchParams(location.search).get('practice')==='1';
  let offline=practiceOnly;
  let closet=null,requestNumber=0;
  // Only to the local Garage. Do not create a telemetry ID to check a cosmetic.
  function pilotHeaders(){
    if(beta)return {'X-OPW-Build':buildKey(spec)};
    return {'X-OPW-Pilot':tel.pilot||'','X-OPW-Name':encodeURIComponent(pilotName()),'X-OPW-Build':buildKey(spec)};
  }
  async function wardrobe(selection){
    if(publicLab)return publicWardrobe(selection);
    const version=++requestNumber;
    const res=await labFetch(selection?'/lab/equip':'/lab/pilot',selection?
      {method:'POST',headers:{...pilotHeaders(),'Content-Type':'application/json'},body:JSON.stringify(selection)}:{headers:pilotHeaders()});
    if(!res.ok)throw Error('Pilot unavailable');
    const data=await res.json();
    if(version===requestNumber)rememberGear(data);
    return data;
  }
  // Match tools/weekly-crown.cjs. Use archived runs only, never the live daily supplement.
  const weekMs=604800000;
  function completedEvent(board,now){
    const ev=S.weeklyEvent(now-weekMs,bdEventMaps());
    if(!ev)throw Error('No completed event');
    const seen=new Set(),cards=[];
    for(const month of new Set([ev.week.slice(0,7),ev.end.slice(0,7)])){
      const rows=board?.months?.[month];
      if(!Array.isArray(rows))throw Error('Incomplete board');
      for(const c of rows){
        if(typeof c?.d!=='string'||c.d.slice(0,7)!==month)throw Error('Bad board date');
        if(c.d<ev.week||c.d>ev.end||seen.has(c.id))continue;
        if(typeof c.id!=='string'||!c.id||typeof c.n!=='string'||!c.n||!Number.isSafeInteger(c.s)||
          !Number.isFinite(c.at)||typeof c.m!=='string')throw Error('Incomplete card');
        seen.add(c.id);
        cards.push({...c,m:S.boardMap(c.m).map});
      }
    }
    const ranked=S.eventStandings(ev,cards),[top,second]=ranked,winner=top?.c;
    const tied=second&&top.v===second.v&&winner.s===second.c.s&&winner.at===second.c.at;
    const status=!winner?'empty':tied?'tie':winner.n.trim()&&winner.s>0?'ranked':'unlinked';
    const until=Date.parse(ev.week+'T00:00:00Z')+2*weekMs;
    const podium=ranked.slice(0,3).map(({v,c})=>({name:c.n,value:v,score:c.s}));
    return {pilot:status==='ranked'?winner.p:null,summary:{week:ev.week,end:ev.end,until,event:ev.name,
      unit:ev.unit,map:ev.map?S.MAPS[ev.map]?.title:null,count:ranked.length,podium,status}};
  }
  let result=null,checked=0,crownPending,crownTimer,crownVersion=0;
  function currentEvent(){
    const now=Date.now(),until=result?.summary.until;
    return result&&!BD.msg&&now>=checked&&now-checked<600000&&now>=until-weekMs&&now<until?result:null;
  }
  function crownChanged(){
    crownVersion++;
    dirty=true;
    if(mode==='menu'&&$('#mainMenu')&&!$('#mainMenu').classList.contains('hide'))flightDeck?.home();
  }
  async function readEvent(force){
    let timeout;
    const previous=result;
    try{
      const start=Date.now();
      // bdLoad retains its last successful response on error. Never award from that fallback.
      const monday=Date.parse(bdWeekStart(new Date(start).toISOString().slice(0,10))+'T00:00:00Z');
      const board=await Promise.race([bdLoad(force||!!BD.msg||BD.at<monday||BD.at>start),
        new Promise((_,reject)=>{timeout=setTimeout(reject,15000)})]);
      const now=Date.now(),win=completedEvent(board,now);
      if(BD.msg||!(BD.at>=win.summary.until-weekMs&&BD.at<=now&&now-BD.at<600000)||
          start<win.summary.until-weekMs)throw Error('Stale board');
      checked=BD.at;
      result=win;
    }catch{result=null}
    finally{clearTimeout(timeout)}
    clearTimeout(crownTimer);
    const delay=result?Math.min(300000,result.summary.until-Date.now()):60000;
    crownTimer=setTimeout(()=>refreshCrown(),Math.max(1000,delay));
    if(previous||result)crownChanged();
  }
  function refreshCrown(force=false){
    if(!crownPending)crownPending=readEvent(force).finally(()=>{crownPending=null});
    return crownPending;
  }
  // Only remember the preference. Eligibility always comes from a fresh public board.
  function crownOwner(){
    const win=currentEvent();
    if(win?.summary.status!=='ranked')return null;
    const id=store.get('telemetry',tel)?.pilot||'',name=pilotName().trim().toLowerCase();
    if(!(id&&id===win.pilot)&&name!==win.summary.podium[0].name.trim().toLowerCase())return null;
    return id?'id:'+id:'name:'+name;
  }
  const crownKey=(owner,key)=>'opw.local.weeklyCrown.'+JSON.stringify([owner,key]);
  function crownGear(key){
    const owner=crownOwner();
    let selected=false;
    if(owner)try{selected=localStorage.getItem(crownKey(owner,key))==='1'}catch{}
    return {hat:selected?'crown':'none',crownUntil:owner?result.summary.until:0};
  }
  // Profiles follow the public callsign, including archived wins before the
  // wearable launched. Reuse the crown verdict and never count the open week.
  let pastWins;
  function crownCount(name){
    const board=BD.data,now=Date.now();
    if(!name||!board)return 0;
    const current=S.weeklyEvent(now,bdEventMaps());
    if(!current)return 0;
    if(pastWins?.board!==board||pastWins.week!==current.week){
      const totals=new Map();
      for(let i=0;i<current.k;i++){
        let week;
        try{week=completedEvent(board,now-i*weekMs).summary}
        catch{continue} // Missing or incomplete archive. Never infer a winner.
        if(week.status!=='ranked')continue;
        const key=week.podium[0].name.trim().toLowerCase();
        totals.set(key,(totals.get(key)||0)+1);
      }
      pastWins={board,week:current.week,totals};
    }
    return pastWins.totals.get(name.trim().toLowerCase())||0;
  }
  const champion={
    count:crownCount,
    refresh:refreshCrown,
    get version(){return crownVersion},
    get weekly(){return currentEvent()?.summary},
    gear:sp=>crownGear(buildKey(sp))
  };
  function publicGear(data,key){
    return {hasProfile:data?.hasProfile,credit:data?.credit||0,finish:'stock',charm:'none',...data?.builds?.[key],...crownGear(key)};
  }
  async function publicWardrobe(selection){
    const key=buildKey(spec),owner=crownOwner(),before=publicGear(closet,key);
    const changeHat=selection?.hat!=null&&selection.hat!==before.hat;
    if(selection?.hat==='crown'&&!owner)throw Error('Crown locked');
    const finish=selection?.finish??before.finish,charm=selection?.charm??before.charm;
    const write=finish!==before.finish||charm!==before.charm;
    // No cookie, grant or even a working Lab is needed for a hat-only change.
    if(!selection||write){
      const version=++requestNumber;
      let data;
      try{
        const res=await labFetch(write?'/lab/equip':'/lab/pilot',write?{
          method:'POST',headers:{'X-OPW-Build':key,'Content-Type':'application/json'},
          body:JSON.stringify({finish,charm})
        }:{signal:globalThis.AbortSignal?.timeout?.(10000)});
        if(!res.ok)throw Error('Pilot unavailable');
        data=await res.json();
        if(!data?.builds)throw Error('Missing wardrobe');
      }catch(error){
        if(write)throw error;
        data=closet;
      }
      if(version===requestNumber)rememberGear(data);
    }
    if(changeHat){
      if(!owner||owner!==crownOwner()||key!==buildKey(spec))throw Error('Crown changed');
      if(selection.hat==='crown')localStorage.setItem(crownKey(owner,key),'1');
      else localStorage.removeItem(crownKey(owner,key));
      crownChanged();
    }
    return publicGear(closet,key);
  }
  let liveRound=labRotations.at(Date.now()), preview=false, shared=null, syncId=0, timeOffset=0;
  const selectedRound=()=>preview?(liveRound.next||labRotations.at(liveRound.end)):liveRound;
  let active = null;
  const spawn = () => {
    const [x,z,y=0.03]=active.start, p=active.target;
    return {pos:{x,y,z},yaw:Math.atan2(x-p.x,z-p.z)};
  };
  function fly(key) {
    const task=tasks.find(t=>t.key===key), pole=detector.poles.find(p=>p.id===task.id);
    if(!pole || MAP_ID!=='clappy') throw Error('Missing target');
    const {id,objId,name,x,z,y0,y1}=pole;
    const finish=fitted();
    active={...task,offline,finish:finish.id,paint:finish.paint,rotation:{start:selectedRound().start,practice:preview||offline},target:{id,objId,name,x,z,y0,y1}};
    if(active.paint)buildDroneMesh();
    startFly(false);
  }
  let markDetect = null, markReady = false, markLast = -Infinity, markCount = 0, markFloor = -Infinity;
  const markQueue = [];
  function markConflict(P,b) {
    const same = s => s && b.type===s.type && b.i===s.i;
    return same(P.arm) || (P.reset?.enabled && same(P.reset)) ||
      (b.type==='axis' && AX4.some(k=>P.axes[k].i===b.i));
  }
  function markBinding(P,pad) {
    const b=P.bookmark;
    if (!b) return 'Unassigned';
    if (markConflict(P,b)) return 'Conflict · disabled';
    if (pad && b.device!==pad.id) return 'Different device';
    return b.type==='button'?'Button '+b.i:'CH'+(b.i+1)+(b.inv?' ↓':' ↑');
  }
  function markSetup(clear) {
    const P=prof(),pad=readPad();
    markReady=false;
    markDetect=null;
    if (!P) {$('#markTip').textContent='Choose Radio or Gamepad in Controls first.';return;}
    if (clear) {
      delete P.bookmark;saveInput();
      $("#markTip").textContent=store.get('input',null)?.[inputCfg.mode]?.bookmark?
        'Switch cleared for this visit only. Check browser storage.':'Switch cleared. F8 still works.';
      return;
    }
    if (!pad) {$('#markTip').textContent='Choose your radio in Controls first, then move a stick.';return;}
    markDetect={pad:pad.id,el:$('#markTip'),start:performance.now(),axes:Array.from(pad.axes),buttons:pad.buttons.map(b=>b.pressed)};
    markDetect.el.textContent='Press and release your spare button now. Keep the sticks still.';
  }
  function markControls(P,pad) {
    const tip=$('#markTip'),b=P?.bookmark;
    if (!tip || !P) return;
    $('#markBinding').textContent=markBinding(P,pad);

    const d=markDetect;
    if (!d) return;
    if (!pad||tip!==d.el||d.pad!==pad.id||performance.now()-d.start>12000) {
      markDetect=null;
      tip.textContent='No switch detected. Check the USB channel monitor, then try again.';
      return;
    }
    const changes=[];
    pad.buttons.forEach((x,i)=>{if(x.pressed&&!d.buttons[i]) changes.push({type:'button',i})});
    pad.axes.forEach((v,i)=>{
      if(Math.abs(v-d.axes[i])>.55)changes.push({type:'axis',i,inv:v<d.axes[i],th:(v+d.axes[i])/2});
    });
    if (!d.candidate && !changes.length) return;
    if (changes.length>1 || changes.some(x=>markConflict(P,x))) {
      markDetect=null;
      tip.textContent='Use a single spare control. Sticks, arm and active reset are protected.';
      return;
    }
    if (!d.candidate) {
      d.candidate=changes[0];
      tip.textContent='Release it to finish binding.';
      return;
    }
    if (switchOn(pad,d.candidate)||changes.length) return;
    P.bookmark={...d.candidate,device:pad.id};
    markDetect=null;
    saveInput();
    const saved=store.get('input',null)?.[inputCfg.mode]?.bookmark;
    tip.textContent=JSON.stringify(saved)===JSON.stringify(P.bookmark)?
      'Bound. Tap once in Flight Lab to mark a moment. Keep flying.':'Bound for this visit only. Check browser storage.';
    $('#markBinding').textContent=markBinding(P,pad);
  }
  function markInput(P,pad) {
    const b=P?.bookmark;
    if(!b||!pad||pad.id!==b.device||markConflict(P,b)) {markReady=false;return}
    if(!switchOn(pad,b)){markReady=true;return}
    if(!markReady)return;
    markReady=false;
    markMoment('radio');
  }
  const marks = new Map(), point = new THREE.Vector3();
  let segment=0,serial=0;
  const scoredRows=[];
  // Simulation advances before queued detector steps. Their time belongs to the wait, not the move.
  function clockOffset(){
    const waiting=detQ.reduce((n,s)=>n+(s.arm===undefined?1:0),0);
    return drone.time-detector.time-(DW.on?dwLag():0)-waiting*DT;
  }
  function scored(ev,row){
    const offset=clockOffset(), at=drone.time;
    const called=Number.isFinite(ev.t) ? Math.min(at,ev.t+offset) : at;
    const end=Number.isFinite(ev.watch?.t1) ? ev.watch.t1+offset :
      Number.isFinite(ev.latency) ? called-ev.latency : called;
    const from=Number.isFinite(ev.watch?.t0)?ev.watch.t0+offset:null;
    // Keep the actual score row until writing so a late impact can revise its points.
    scoredRows.push({row,seq:++serial,at,from,end:Math.min(at,end),
      measured:Number.isFinite(ev.watch?.t1)||Number.isFinite(ev.latency)});
    while(scoredRows.length && scoredRows[0].at<at-26)scoredRows.shift();
  }
  let noticeUntil=0, runId, backToLab=false, controlsPending=false;
  function markNotice(msg,bad=false){
    const line=$('#flNotice');
    line.textContent=msg;
    line.style.color=bad?'#ff9875':'#deff32';
    noticeUntil=performance.now()+(bad?5000:1700);
    if(!active && bad)$('#flStatus').textContent=msg;
  }
  function markMoment(source='key'){
    if(!active || mode!=='fly'||session||race.on||coach.on||train.on)return;
    if(active.offline){markNotice('Practice · no recording');return}
    const t=recap.trace.at(-1)?.[0];
    if(t==null || t<=markFloor || !recap.trace.slice(-500).some(r=>r[0]>markFloor && r[13] && !r[14] && r[11]>.02)){
      markNotice('Take off before marking',true);return;
    }
    if(performance.now()-markLast<550)return;
    markLast=performance.now();
    // A session can span the UTC boundary. Keep the old line flyable as
    // practice without attributing later taps to yesterday's assignment.
    const markedAt=Date.now()+(previewPilot?timeOffset:0);
    const practice=active.rotation.practice||(previewPilot&&markedAt>=active.rotation.start+labRotations.span);
    if(beta&&(practice||!canShare())){
      markNotice(practice?'Practice · no recording':'Sharing off · no recording');
      return;
    }
    const m={t,floor:markFloor,grant,meta:{
      format:'opw-bookmark-1',shareLab:canShare()&&!practice,id:crypto.randomUUID(),runId,n:++markCount,at:t,created:new Date(markedAt).toISOString(),
      source,task:active.key,finish:active.finish,rotation:{...active.rotation,practice},intended:active.name,target:active.target,spawn:spawn(),segment,scoringVersion:1,
      map:MAP_ID,world:recap.world0,layout:MAP_EDITS||null,official:S.officialEdits(MAP_ID)||null,
      camTilt:tune.camTilt,camFov:tune.camFov,flightMode:tune.flightMode||'acro',mode3d:tune.flightMode==='3d',
      setup:structuredClone({craft:spec,feel:feelSnap(),rates:tune.rates}),
      hz:TRACE_HZ,cols:TRACE_COLS,worker:DW.on,clockOffset:clockOffset()
    }};
    markQueue.push(m);
    markNotice(beta?'Marked · capturing exit…':'Saving mark…');
    save(m,false);
  }
  function save(m,final){
    if(beta&&(!final||!canShare()||grant!==m.grant))return;
    const trace=recap.trace.slice(-2600).filter(row=>row[0]>m.floor && row[0]>=m.t-20.0001 && row[0]<=m.t+5.001);
    if(!trace.length)return;
    const a=trace[0][0],b=trace.at(-1)[0],offset=clockOffset();
    const events=recap.events.filter(e=>e.t>=a && e.t<=b+.001)
      .map(({t,t0,name,exec,clean,obstacle,conf,maybe,fails})=>({t,t0,name,exec,clean,obstacle,conf,maybe,fails}));
    const passes=(detector.crossLog||[]).filter(x=>x.t+offset>=a && x.t+offset<=b+.001)
      .map(({t,kind,obj,name,dir,upY,fwdDot})=>({t:t+offset,kind,obj,name,dir,upY,fwdDot}));
    const scoring=scoredRows.filter(r=>r.at>=a && r.at<=b+.011)
      .map(({row, ...info})=>({...info,name:row.name,exec:row.exec,net:row.net,obstacle:row.obstacle||null,late:!!row.late}));
    const clipBody={...m.meta,final,trace,events,passes,scoring};
    const body=JSON.stringify(beta?betaClip(clipBody):clipBody);
    // Snapshot immediately. Serialize only this mark's writes so a slow initial save cannot overwrite its exit.
    m.write=(m.write||Promise.resolve()).then(async()=>{
      const headers={'Content-Type':'application/json',...(previewPilot&&!publicLab?pilotHeaders():{})};
      if(beta)headers['X-Lab-Grant']=m.grant;
      let response;
      for(let attempt=0;;attempt++){
        if(beta&&(!canShare()||grant!==m.grant))return;
        try{
          response=await labFetch('/lab/marks',{method:'POST',headers,body,signal:beta?AbortSignal.timeout(10000):undefined});
          if(!beta||response.status<500||attempt===2)break;
        }catch(error){if(!beta||attempt===2)throw error}
        await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
      }
      if(!response.ok)throw Error('write failed');
      const result=await response.json(),fresh=!marks.has(result.id);
      marks.set(result.id,result);
      progress();
      if(result.final && panel.open)syncRound();
      if(active && fresh && runId===m.meta.runId)markNotice(m.meta.rotation.practice?'✓ Practice saved':'✓ Attempt saved');
    }).catch(async()=>{
      if(!publicLab)return markNotice(marks.has(m.meta.id)?'Saved up to tap only':'Mark not saved · check server',true);
      if(!canShare()||grant!==m.grant)return;
      // A failed response can still mean a committed mark. Look up the same ID once.
      try{
        const res=await labFetch('/lab/marks',{signal:AbortSignal.timeout(6000)});
        if(!res.ok)throw Error();
        const found=(await res.json()).find(row=>row.id===m.meta.id);
        if(!canShare()||grant!==m.grant)return;
        if(found){
          marks.set(found.id,found);
          progress();
          if(panel.open)syncRound();
          if(active&&runId===m.meta.runId)markNotice('✓ Attempt saved');
          return;
        }
      }catch{}
      if(canShare()&&grant===m.grant)markNotice('Save unconfirmed · check My contributions',true);
    });
  }
  function flush(t){
    while(markQueue.length && t-markQueue[0].t>=5)save(markQueue.shift(),true);
  }
  function boundary(fresh=false){
    if(!active)return;
    markReady=false;
    flush(Infinity);
    scoredRows.length=0;
    segment++;
    markFloor=fresh ? -Infinity : (recap.trace.at(-1)?.[0]??-Infinity);
    markLast=-Infinity;
  }
  function tick(cam){
    const P=prof();
    if(P?.bookmark)markInput(P,readPad());
    else markReady=false;
    flush(recap.trace.at(-1)?.[0]??0);
    const msg=$('#flNotice');
    if(msg.textContent && performance.now()>noticeUntil)msg.textContent='';
    const p=active.target, guide=$('#flPin'), distance=Math.hypot(drone.pos.x-p.x,drone.pos.z-p.z);
    guide.hidden=distance<3.4;
    if(guide.hidden)return;
    point.set(p.x,(p.y0+p.y1)/2,p.z).applyMatrix4(cam.matrixWorldInverse);
    const behind=point.z>=0;
    if(!behind)point.applyMatrix4(cam.projectionMatrix);
    const edge=behind || Math.abs(point.x)>.9 || Math.abs(point.y)>.77;
    const x=behind?(point.x<0?-.9:.9):Math.max(-.9,Math.min(.9,point.x));
    const y=behind?0:Math.max(-.77,Math.min(.77,point.y));
    guide.style.left=(50+50*x)+'%';
    guide.style.top=(50-50*y)+'%';
    guide.style.opacity=Math.min(.94,(distance-3.4)/1.8);
    const label=(edge?(behind || Math.abs(point.x)>.9?(x<0?'◀ ':'▶ '):(y>0?'▲ ':'▼ ')):'◇ ')+Math.round(distance)+' m';
    if(guide.textContent!==label)guide.textContent=label;
  }
  const panel=document.createElement('dialog');
  panel.id='flHub';
  const art=(window.PW_ART||[]).find(a=>a.name==='clappy')?.src;
  function card(t,i){
    return `<article class="flCard fl${i}">
      <div class="flShot"><img src="/lab/${t.image||t.key}.jpg" alt="View toward the ${t.site}">
      <span class="flTag">0${i+1} &nbsp; / &nbsp; ${t.site}</span><i></i>
      <button class="flLine" data-line="${t.key}" aria-pressed="false">↝ &nbsp;Flight line</button>
      <div class="flDiagram" hidden><svg viewBox="0 0 104 100" aria-hidden="true">
        <circle cx="51" cy="49" r="4" fill="#fff"/><path d="${t.path}" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="3 2"/>
        <circle r="4" fill="currentColor"><animateMotion dur="3.5s" repeatCount="indefinite" path="${t.path}"/></circle>
      </svg><b>Top view · ${t.line}</b></div></div>
      <section><h2>${t.name}</h2><p>${t.cue}</p>
      <div class="flProgress" data-count="${t.key}"></div>
      <button class="flFly" data-fly="${t.key}" aria-label="${preview?'Practice':'Fly'} ${t.name}">${preview?'Practice':'Fly'} <span>➜</span></button></section></article>`;
  }
  panel.innerHTML=`<div class="flWrap">
    <div class="flNav"><button data-lab="back">← &nbsp; Back</button><span>OPW &nbsp; / &nbsp; CLAPPY PARK</span>
    <button data-lab="rewards" aria-haspopup="dialog"><b>Rewards</b><span id="frLabel" aria-live="polite">Preview</span><progress id="frMini" aria-label="Contribution progress"></progress></button>
    <button data-lab="log">My contributions &nbsp; <b id="flTotal">0</b></button></div>
    <dialog id="flRewards" aria-labelledby="frTitle"></dialog>
    <header>${art?'<img alt="" src="'+art+'">':''}<div>
      <div class="flKicker">Clappy’s &nbsp; / &nbsp; Pole dancing series</div>
      <h1>Flight <em>Lab</em></h1>
    </div><p>Pick a trick. Fly it your way. Tap your switch or <kbd>F8</kbd> after the move, even if the game misses it.</p></header>
    <section id="flRound" aria-label="Flight Lab rotation" title="Each trick needs five saved clips. Rapid repeat taps count once. Discarded clips stay in your log and leave the crew total.">
      <div class="flRoundInfo"><strong id="flGoal"></strong><small id="flRules"></small></div>
      <div id="flMeter"><progress id="flBar" aria-label="Community goal"></progress><b id="flScore"></b></div>
      <span id="flClock"></span><button data-lab="next" aria-controls="flGrid"></button>
    </section>
    <div id="flGrid"></div>
    <div id="flLog" hidden></div>
    <div id="flBind">
      <div><b id="markBinding"></b><span id="markTip">Select Radio in Controls to bind a switch, or use F8.</span></div>
      <button data-lab="controls">Controls</button><button data-lab="bind">Bind switch</button><button data-lab="clear">Clear</button>
    </div>
    <footer><strong id="flStatus">Local only</strong> <span>Each tap saves up to 20s before and 5s after on this PC. Nothing is uploaded.</span></footer>
  </div>`;
  document.body.append(panel);
  const intro=panel.querySelector('header p'),markIntro=intro.innerHTML;
  let imported=0,setting=0;
  function renderSync(sync){
    if(!alpha)return;
    const box=$('#flShare');
    box.checked=canShare();
    const pending=sync?.queued?' · '+sync.queued+' pending':'';
    $('#flStatus').textContent=!sync?'Sync unavailable':
      sync.conflicts?'Check sync · '+sync.conflicts+' conflicts':
      !sync.enabled?'Local only'+pending:
      sync.phase==='offline'?'Offline · retrying'+pending:
      sync.phase==='connecting'?'Syncing…'+pending:
      sync.queued?sync.queued+' pending':sync.synced?sync.synced+' synced':'Connected';
    $('#flScope').textContent=sync?.enabled?
      'Private sync · New marks (20s before, 5s after), setup, calls and reviews. Practice stays here. Discard hides a clip, it doesn’t erase it.':
      'Private alpha · Sync new marks (20s before, 5s after), setup, calls and reviews. Practice stays here. Re-enable to resume queued edits.';
  }
  async function setSharing(){
    const version=++setting;
    const box=$('#flShare');
    box.disabled=true;
    try{
      const r=await labFetch('/lab/sharing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(canShare())});
      if(!r.ok)throw Error();
      if(version===setting)renderSync(await r.json());
    }catch{
      $('#flStatus').textContent='Check sync · reconnect';
    }finally{
      if(version===setting){box.disabled=false;if(panel.open)syncRound()}
    }
  }
  if(alpha){
    panel.querySelector('footer').innerHTML='<label><input type="checkbox" id="flShare"> Share flight telemetry</label><strong id="flStatus" role="status"></strong><span id="flScope"></span>';
    $('#flShare').onchange=e=>telSet(e.target.checked);
    window.addEventListener('opw-telemetry',setSharing);
    window.addEventListener('storage',()=>{
      const on=store.get('telemetry',{}).on===true;
      if(on!==tel.on){tel.on=on;setSharing()}
    });
  }
  $('#hud').insertAdjacentHTML('beforeend',`<div id="flPin" hidden></div><aside id="flQuest">
    <small>Flight Lab</small><strong></strong><div id="flSite"></div>
    <div class="flProgress"></div><button id="flTap" type="button">Mark &nbsp; F8</button><div id="flNotice" role="status"></div></aside>`);
  $('#pdRespawn').insertAdjacentHTML('afterend','<button id="flReturn">Flight Lab</button>');
  // Review reads saved poses. No physics, detector or score updates run during playback.
  const labels={same:'Same name',different:'Other award',quiet:'No nearby award',ambiguous:'Overlapping calls',
    short:'Short ending',zero:'No points',partial:'Tap only',legacy:'Calls only'};
  // Local-only finishes. Never write to the Garage, profile, scoring or review.
  const finishes=[
    {id:'stock',name:'Garage colours',cost:0,tone:'#fff6e5',desc:'Fly your current build as fitted.'},
    {id:'spark',name:'Static',cost:1,tone:'#65f0ff',paint:{props:'#19e4ff',canopy:'#4072ff'},desc:'Ice blue props with a cobalt canopy.'},
    {id:'flare',name:'Afterburn',cost:5,tone:'#ff7752',paint:{frame:'#521344',props:'#ff521e',canopy:'#ff2695'},desc:'Plum frame, flame orange props and a hot pink canopy.'},
    {id:'gold',name:'Goose Gold',cost:15,tone:'#ffcf57',paint:{frame:'#25212b',props:'#ffb515',canopy:'#ffcf45'},desc:'Charcoal frame with golden props and canopy.'}
  ];
  let credits=null,choice=1,newFinish=null;
  const finishKey='opw.local.flightLab.finish.v1';
  function fitted(){
    try{
      const key=previewPilot?forBuild(spec)?.finish:localStorage.getItem(finishKey);
      return finishes.find(f=>f.id===key && f.cost<=credits)||finishes[0];
    }catch{return finishes[0]}
  }
  const rewards=$('#flRewards');
  rewards.innerHTML=`<div class="frTop"><div><div class="flKicker">Clappy’s &nbsp; / &nbsp; Flight Lab</div>
    <h2 id="frTitle">Lab rewards</h2></div><button data-close-rewards>Close ×</button></div>
    <div class="frTrack"><b id="frEarned"></b><span id="frNext"></span></div>
    <progress id="frProgress" aria-label="Progress to next finish"></progress>
    <div class="frContent"><div id="frChoices" aria-label="Quad finishes"></div>
      <div id="frShow"><strong id="frName"></strong><span id="frBadge"></span>
        <img id="frQuad" alt=""><div id="frDesc"></div>
        <button id="frEquip"></button>
      </div>
    </div>
    <p>Each distinct attempt saved in a current assignment earns one credit, even on a miss. Rapid repeats count once. Practice saves clips only.</p>
    <p>Reviews are optional. Credits stay through edits, discards and new rounds. Finishes apply to Lab flights only. Your Garage stays yours.</p>
    <div id="frFeedback" role="status"></div>`;
  finishes.forEach((f,i)=>{
    const b=document.createElement('button');
    b.style.setProperty('--tone',f.tone);
    b.innerHTML='<i>'+(!i?'◆':String(f.cost).padStart(2,'0'))+'</i><div><b>'+f.name+'</b><small></small></div>';
    b.onclick=()=>{choice=i;$('#frFeedback').textContent='';renderFinishes()};
    $('#frChoices').append(b);
  });
  function renderFinishes(){
    const selected=finishes[choice], equipped=fitted();
    for(const [i,b] of Array.from($('#frChoices').children).entries()){
      const f=finishes[i];
      b.setAttribute('aria-pressed',String(i===choice));
      b.querySelector('small').textContent=f===equipped?'✓ Equipped':!f.cost?'Original':credits==null?'Preview':f.cost<=credits?'Unlocked':f.cost+' credits';
    }
    const lock=selected.cost>credits;
    $('#frShow').style.setProperty('--tone',selected.tone);
    $('#frName').textContent=selected.name;
    $('#frDesc').textContent=selected.desc;
    $('#frBadge').textContent=selected===equipped?'Equipped':lock?'Preview':'Available';
    const btn=$('#frEquip');
    btn.disabled=lock||selected===equipped||credits==null;
    const left=selected.cost-credits;
    btn.textContent=credits==null?'Checking credits…':lock?left+' more '+(left===1?'credit':'credits'):selected===equipped?'✓ Equipped':choice?'Equip for Lab':'Use Garage colours';
    const sp=selected.paint?{...spec,look:{...spec.look,...selected.paint}}:spec;
    const picture=pilotRoom.buildPicture(sp);
    $('#frQuad').alt=selected.name+' on your current quad';
    if(picture)$('#frQuad').src=picture;
    else $('#frQuad').removeAttribute('src');
  }
  function rewardProgress(value){
    const changed=credits!==value;
    if(credits!=null && value>credits && !rewards.open){
      const reached=finishes.filter(f=>f.cost>credits && f.cost<=value).at(-1);
      if(reached)newFinish=reached;
    }
    credits=value;
    const next=finishes.find(f=>f.cost>credits);
    const target=(next||finishes.at(-1)).cost;
    for(const bar of [$('#frProgress'),$('#frMini')]){
      bar.max=target;
      if(credits==null)bar.removeAttribute('value');else bar.value=Math.min(target,credits);
    }
    $('#frLabel').textContent=newFinish?newFinish.name+' unlocked!':credits==null?'Rewards':next?next.name+' · '+credits+' / '+target:'All unlocked · '+credits;
    $('#frEarned').textContent=credits==null?'Loading…':credits+(credits===1?' credit':' credits');
    $('#frNext').textContent=credits==null?'':next?'Next · '+next.name+' at '+target:'All finishes unlocked';
    if(changed && rewards.open)renderFinishes();
  }
  function openRewards(){
    if(clip?.play)playing(false);
    newFinish=null;
    rewardProgress(credits);
    syncRound();
    const next=finishes.findIndex(f=>f.cost>credits);
    choice=credits?next<0?finishes.length-1:Math.max(1,next-1):1;
    $('#frFeedback').textContent='';
    rewards.showModal();
    renderFinishes();
  }
  rewards.querySelector('[data-close-rewards]').onclick=()=>rewards.close();
  function visitGarage(){
    if(rewards.open)rewards.close();
    close();
    openGarage('accessories');
  }
  if(previewPilot){
    const note=rewards.querySelector('p:last-of-type');
    note.textContent='Finishes follow this build into flight. Choose a hat and antenna charm in the Garage.';
    const toGarage=document.createElement('button');
    toGarage.textContent='Garage accessories →';
    toGarage.onclick=visitGarage;
    note.after(toGarage);
    const footer=panel.querySelector('footer');
    footer.querySelector('span').textContent='Only crew totals are shared on this PC. Clips and credits stay in your browser profile.';
    const manage=document.createElement('button');
    manage.textContent='Pilot data';
    footer.append(manage);
    const privacy=document.createElement('dialog');
    privacy.id='flPrivacy';
    privacy.innerHTML='<h2>Private pilot</h2><p>Your marks, reviews and rewards stay on this PC. This browser profile holds the key. Anyone using this profile can see your clips.</p><p>Clearing cookies or changing devices loses access. This preview has no recovery or account transfer. Download any clips you want to keep from My contributions.</p><p>Reset permanently removes this pilot’s preview clips, reviews, credits and equipment choices. Your Garage setups stay intact.</p><button data-clear-pilot>Reset pilot…</button> <button data-keep-pilot>Close</button><p role="status"></p>';
    panel.append(privacy);
    let resetConsent=()=>{};
    const ordered=fn=>publicLab&&navigator.locks?navigator.locks.request('opw-lab-consent',fn):fn();
    privacy.querySelector('p').textContent='Your clips, reviews and credits stay private to this browser profile on this PC. The Lab combines progress across profiles to set the crew goal and choose future tricks. Discarding a clip removes it from the pool. You keep the credit.';
    manage.onclick=()=>privacy.showModal();
    if(beta){
      rewards.querySelector('p').textContent='Each distinct shared attempt earns a credit, even on a miss. Rapid repeat taps count once. Practice is never recorded.';
      footer.querySelector('span').textContent='Only marked attempts · 20s before, 5s after · No practice uploads';
      privacy.querySelector('p').textContent='Sharing sends marked clips, stick inputs, camera, parts, rates, awards and reviews to the private Lab. Other pilots see crew progress only. Discarding excludes a clip from research but keeps it in your log. Reset deletes this pilot and uses up the invite.';
      const notice='Share new marks in this tab for up to 12 hours? OPW researchers can replay up to 20s before and 5s after each mark to improve trick detection. Includes your path, sticks, camera, parts, rates, game calls and optional reviews. No practice uploads.\n\nClips expire after 30 days. Stop sharing blocks future uploads. Delete past clips in My contributions. Recovery copies may remain up to 30 more days.';
      if(publicLab){
        privacy.querySelector('h2').textContent='Flight Lab data';
        const ps=privacy.querySelectorAll('p');
        ps[0].textContent='Sharing is optional. OPW researchers can replay shared clips and see review choices. Written notes are stored with the clip but excluded from the research view. Other pilots see crew totals. Stop sharing prevents future uploads.';
        ps[1].textContent='In My contributions, save a copy, discard to exclude a clip from research and assignments, or delete the recording and review. Credit and a duplicate check remain. Clips and duplicate checks expire after 30 days. Recovery copies may remain for up to 30 more days.';
        ps[2].textContent='Anyone using this browser profile can access your Lab. Clearing cookies loses access. Your Lab identity, credits and equipment choices expire one year after you last enable sharing. Reset deletes them and all your Lab clips and reviews. Garage setups stay intact.';
      }
      const toggle=document.createElement('button');
      footer.prepend(toggle);
      let revision=0;
      const label=()=>toggle.textContent=grant?'Stop sharing':'Share marked attempts';
      // Keep consent writes in order across tabs. A stop also invalidates work
      // in memory immediately, including an enable whose reply is still in flight.
      function cancelPending(){
        grant=null;grantEnds=0;
        sharingPending=false;
        ++revision;
        updateSharing();updateCards();
      }
      function signalChange(){
        try{localStorage.setItem('lab.sharingChanged',crypto.randomUUID())}catch{}
      }
      updateSharing=info=>{
        if(!publicLab)return;
        if(info?.enabled===false||info?.authorized===false||!canShare())grant=null;
        label();
        toggle.disabled=sharingPending||(!grant&&info?.enabled===false);
        $('#flStatus').textContent=sharingPending?'Updating sharing…':info?.enabled===false?'Sharing paused':canShare()?'Sharing marks':'Sharing off';
      };
      label();
      async function sharing(enable){
        // Enabling must be ordered against a stop from any other tab. Browsers
        // without Web Locks can still fly, review, delete and revoke consent.
        if(enable&&publicLab&&!navigator.locks?.request)
          return alert('This browser can’t coordinate sharing across tabs. You can still fly without recording.');
        if(enable&&anonOn())return alert('Leave anonymous mode before sharing.');
        if(enable&&!confirm(publicLab?notice:'Share new marked clips with the private Lab for this visit? Includes stick inputs, camera, parts, rates, awards and reviews. Practice is excluded. Records expire after 30 days or you can delete them in Pilot data.'))return;
        const ticket=++revision;
        grant=null;sharingPending=true;toggle.disabled=true;
        if(publicLab){
          ++syncId;
          if(!enable)signalChange();
          updateSharing();updateCards();
        }
        try{
          const r=await ordered(()=>{
            if(enable&&ticket!==revision)return null;
            return labFetch('/lab/sharing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(enable),signal:AbortSignal.timeout(10000)});
          });
          if(ticket!==revision)return;
          if(!r.ok)throw Error();
          const nextGrant=(await r.json()).grant;
          if(ticket!==revision)return;
          if(publicLab){
            if(enable)signalChange();
            if(enable){
              const state=await labFetch('/lab/round',{signal:AbortSignal.timeout(6000)}).then(r=>r.json());
              if(ticket!==revision)return;
              if(!nextGrant||!state?.authorized||!state.enabled||anonOn())throw Error();
              grantEnds=Date.now()+12*3600000;
              ++syncId;
              nextSync=0;
            }
            privacy.querySelector('[role=status]').textContent=enable?'Sharing enabled':'Sharing stopped across this browser.';
          }
          grant=nextGrant;
          $('#flStatus').textContent=grant?'Sharing marks':'Sharing off';
        }catch{
          if(ticket!==revision)return;
          grant=null;
          const error=enable?'Sharing unavailable · check cookies':'Sharing off here · could not confirm other tabs';
          $('#flStatus').textContent=error;
          privacy.querySelector('[role=status]').textContent=error;
        }
        finally{if(ticket===revision){sharingPending=false;label();toggle.disabled=false;if(publicLab)updateCards()}}
      }
      toggle.onclick=()=>sharing(!grant);
      if(publicLab){
        const stop=document.createElement('button');
        stop.textContent='Stop sharing in all tabs';
        stop.onclick=()=>sharing(false);
        privacy.querySelector('[data-clear-pilot]').before(stop);
        window.addEventListener('storage',e=>{if(e.key==='lab.sharingChanged')cancelPending()});
        window.addEventListener('opw-telemetry',()=>{if((grant||sharingPending)&&anonOn())void sharing(false)});
        resetConsent=()=>{cancelPending();signalChange()};
      }
    }
    privacy.querySelector('[data-keep-pilot]').onclick=()=>privacy.close();
    privacy.querySelector('[data-clear-pilot]').onclick=async e=>{
      if(!confirm(publicLab?'Delete your Flight Lab identity, clips, reviews, reward credits and equipped accessories? This cannot be undone.':'Permanently delete your private preview clips, reviews, credits and equipped rewards on this PC?'))return;
      const btn=e.currentTarget;btn.disabled=true;
      resetConsent();
      try{
        const r=await ordered(()=>labFetch('/lab/pilot/reset',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',signal:AbortSignal.timeout(10000)}));
        if(!r.ok)throw Error();
        try{localStorage.setItem('lab.pilotReset',Date.now())}catch{}
        location.replace('/?lab=1');
      }catch{
        btn.disabled=false;
        privacy.querySelector('[role=status]').textContent='Reset could not be confirmed. Reload before trying again.';
      }
    };
    window.addEventListener('storage',event=>{if(event.key==='lab.pilotReset')location.replace('/?lab=1')});
  }
  $('#frEquip').onclick=async()=>{
    const finish=finishes[choice];
    if(credits==null || finish.cost>credits)return;
    try{
      if(previewPilot){
        $('#frEquip').disabled=true;
        await wardrobe({finish:finish.id,charm:forBuild(spec)?.charm||'none'});
      }else localStorage.setItem(finishKey,finish.id);
      renderFinishes();
      $('#frFeedback').textContent=finish.name+(previewPilot?' equipped on this build.':' equipped for your next Lab flight.');
    }catch{renderFinishes();$('#frFeedback').textContent='Could not save this finish. Check browser storage.'}
  };
  const review=$('#flLog');
  review.innerHTML=`<div class="lrHead"><h2>My contributions</h2><span id="lrTotal"></span>
    <select aria-label="Filter marks" id="lrFilter"><option value="all">All marks</option><option value="current">This round</option><option value="practice">Practice</option><option value="reviewed">Reviewed</option><option value="disputed">Disputed</option>
    <option value="discarded">Discarded</option><option value="check">Revealed · Worth a look</option><option value="same">Revealed · Same name</option>${tasks.map(t=>'<option value="'+t.key+'">'+t.name+'</option>').join('')}</select></div>
    <div id="lrEmpty"></div><div id="lrGrid"><div id="flList"></div><section id="lrDetail">
    <div id="lrTitle"><b></b><span></span><a>Save JSON ↓</a></div>
    <div id="lrStage"><canvas id="lrView"></canvas><span id="lrTime"></span></div>
    <div id="lrTrack"><div></div><input id="lrSeek" aria-label="Scrub flight" type="range" step=".001"></div>
    <div id="lrControls"><button data-lab="play">Play</button><button data-lab="speed">1×</button>
    <button data-lab="tap">To tap</button><button data-lab="full">From start</button><small>◆ Tap &nbsp; <b>● Score</b></small></div>
    <div id="lrVerdict">
      <div class="lrRow"><b>Your call</b><span id="lrSave" role="status">Optional</span>
        ${publicLab?'<button data-review="erase">Delete clip…</button>':''}
        <button data-review="clear" hidden>Clear</button>
        <button data-review="next">Skip →</button></div>
      <div id="lrChoices" role="group" aria-label="How did the requested trick go?">
        <button data-verdict="good">Good example</button>
        <button data-verdict="sloppy">Sloppy but valid</button>
        <button data-verdict="failed">Failed attempt</button>
        <button data-review="discard" title="Exclude this clip from analysis. You can restore it.">Discard</button>
      </div>
      <div id="lrRemoved" hidden>Excluded from analysis. Your mark is saved. <button data-review="restore">Restore clip</button></div>
    </div>
    <div id="lrReveal" class="lrRow">
      <button data-review="reveal">Reveal game call</button><span>Review first or go straight to the call.</span>
    </div>
    <div id="lrOutcome" hidden>
      <div class="lrRow"><div id="lrResult"></div><button data-review="dispute">Dispute call</button></div>
      <div id="lrCalls"></div>
      <div id="lrEditor" hidden>
        <div class="lrRow"><b>Dispute call</b><span>Scores stay unchanged.</span></div>
        <div class="lrFields">
          <label>Reason<select id="lrWhy">
            <option value="">Optional</option><option value="missed">Missed my trick</option>
            <option value="wrong">Wrong trick</option><option value="extra">Extra trick</option>
            <option value="grade">Incorrect grade</option></select></label>
          <label>Which call?<select id="lrWhich"></select></label>
        </div>
        <textarea id="lrNote" rows="2" aria-label="Optional dispute comment" placeholder="What did you see? Optional. Leave out personal details." maxlength="400"></textarea>
        <div class="lrRow"><button data-review="save">Save dispute</button><button data-review="cancel">Cancel</button>
          <button data-review="withdraw" hidden>Withdraw dispute</button></div>
      </div>
      <p id="lrInfo">Nearby means a move ended from 3s before to 1s after your tap. Where the end is unknown we use call time. A name match doesn’t verify the move or the obstacle. Points exclude separate bonuses.</p>
    </div>
    </section></div>`;
  const seek=$('#lrSeek'),screen=$('#lrView'),ctx=screen.getContext('2d');
  let data=[],clip=null,request=0,selection=0,selected=null;
  function node(parent,tag,txt,cls){
    const el=document.createElement(tag);
    if(cls)el.className=cls;
    el.textContent=txt;parent.append(el);return el;
  }
  function relative(t){
    return (t>0?'+':'')+t.toFixed(2)+'s';
  }
  function hideReview(){
    clip=null;request++;selection++;selected=null;data=[];
    $('#lrFilter').value='all';
  }
  async function refresh(keep=false){
    const ticket=++request;
    try{
      const response=await labFetch('/lab/comparison');
      if(!response.ok)throw Error();
      const report=await response.json();
      if(ticket!==request||review.hidden)return;
      data=report.rows;
      $('#lrTotal').textContent=data.length+' marks · '+report.runs+' flights';
      renderList(keep);
      if(keep&&current())showReview(current());
    }catch{
      if(ticket!==request)return;
      clip=null;selection++;
      $('#lrEmpty').textContent='Unable to load comparisons. Check the connection.';
      $('#lrGrid').hidden=true;
    }
  }
  const verdictNames={good:'Good example',sloppy:'Sloppy but valid',failed:'Failed attempt'};
  const control=action=>review.querySelector('[data-review="'+action+'"]');
  const current=()=>data.find(m=>m.id===selected);
  const busy=new Set(),drafts=new Map();
  let legacyEvents=[];
  function summaryLabel(m){
    const r=m.review;
    if(r.discarded)return 'Discarded';
    if(r.dispute)return 'Disputed';
    return verdictNames[r.verdict] || (r.revealed?labels[m.status]:'Marked');
  }
  function visibleRows(){
    const f=$('#lrFilter').value;
    return data.filter(m=>{
      if(f==='all')return true;
      if(f==='discarded')return m.review.discarded;
      if(m.review.discarded)return false;
      if(f==='disputed')return !!m.review.dispute;
      if(f==='reviewed')return !!m.review.verdict;
      if(f==='check'||f==='same')return m.review.revealed && (f==='same'?m.status==='same':m.status!=='same');
      if(f==='practice')return !!m.rotation?.practice;
      if(f==='current')return m.rotation?.start===liveRound.start&&!m.rotation.practice;
      return f===m.task;
    });
  }
  function renderList(keep=false){
    const rows=visibleRows(),list=$('#flList'),scroll=list.scrollTop;
    list.replaceChildren();
    $('#lrGrid').hidden=!rows.length;
    $('#lrEmpty').textContent=rows.length?'':data.length?'No marks match this filter.':'Choose a trick and tap your switch or F8 after the move. Your saved flights will appear here.';
    rows.forEach(m=>{
      const button=node(list,'button','');
      button.dataset.clip=m.id;
      button.setAttribute('aria-pressed',String(m.id===selected));
      node(button,'strong',m.expected);
      node(button,'span',summaryLabel(m),m.review.discarded?'discarded':m.review.dispute?'disputed':m.review.verdict?'same':'neutral');
      node(button,'small',new Date(m.created).toLocaleString());
    });
    list.scrollTop=scroll;
    if(keep&&rows.some(m=>m.id===selected))return;
    if(rows.length)choose(rows.find(m=>m.id===selected)||rows[0]);
    else {clip=null;selection++;selected=null}
  }
  function showReview(m,message=''){
    const r=m.review,show=r.revealed&&!r.discarded;
    $('#lrEditor').hidden=true;
    $('#lrChoices').hidden=r.discarded;
    $('#lrRemoved').hidden=!r.discarded;
    $('#lrReveal').hidden=r.revealed||r.discarded;
    $('#lrOutcome').hidden=!show;
    $('#lrControls b').hidden=!show;
    $('#lrSave').textContent=message||(r.discarded?'Discarded':r.verdict?'Saved':'Optional');
    control('clear').hidden=r.discarded||!r.verdict;
    control('next').textContent=visibleRows().at(-1)?.id===m.id?'Done ✓':r.verdict||r.discarded?'Next →':'Skip →';
    for(const b of review.querySelectorAll('[data-verdict]'))b.setAttribute('aria-pressed',String(r.verdict===b.dataset.verdict));
    for(const b of review.querySelectorAll('[data-review],[data-verdict]'))b.disabled=busy.has(m.id);
    control('dispute').textContent=r.dispute?'Edit dispute':'Dispute call';
    control('withdraw').hidden=!r.dispute;
    $('#lrTrack div').replaceChildren();
    $('#lrCalls').replaceChildren();
    $('#lrResult').textContent='';
    pin(m,m.at,'tap');
    if(show)showCalls(m);
  }
  function editDispute(m){
    playing(false);
    const d=drafts.get(m.id)||m.review.dispute||{};
    $('#lrWhy').value=d.reason||'';
    $('#lrNote').value=d.note||'';
    const which=$('#lrWhich');
    which.replaceChildren(new Option('Whole attempt',''));
    for(const a of m.awards)which.add(new Option(a.name+' · '+relative(a.at-m.at),a.seq));
    which.value=d.seq??'';
    which.disabled=!m.awards.length;
    $('#lrEditor').hidden=false;
    $('#lrEditor').scrollIntoView({block:'nearest'});
    $('#lrWhy').focus({preventScroll:true});
  }
  function draft(){
    return {reason:$('#lrWhy').value||null,note:$('#lrNote').value,seq:$('#lrWhich').value?Number($('#lrWhich').value):null};
  }
  $('#lrEditor').oninput=()=>drafts.set(selected,draft());
  async function change(m,edit){
    if(busy.has(m.id))return;
    busy.add(m.id);
    $('#lrSave').textContent='Saving…';
    for(const b of review.querySelectorAll('[data-review],[data-verdict]'))b.disabled=true;
    let message='';
    try{
      if(publicLab&&edit.action==='erase'){
        const deleted=await labFetch('/lab/erase/'+encodeURIComponent(m.id),{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'});
        if(!deleted.ok&&deleted.status!==404)throw Error();
        marks.delete(m.id);drafts.delete(m.id);
        if(shared)shared.markCount=marks.size;
        if(selected===m.id){clip=null;selection++}
        progress();
        return;
      }
      const res=await labFetch('/lab/review/'+encodeURIComponent(m.id),{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...edit,revision:m.review.revision})
      });
      if(!res.ok&&res.status!==409)throw Error();
      const result=await res.json();
      const mark=data.find(x=>x.id===m.id);
      if(!mark)return;
      if(result.revision>=mark.review.revision)mark.review=result;
      if(res.status===409){
        message='Changed in another tab. Check and retry.';
      }else{
        if(['dispute','withdraw'].includes(edit.action))drafts.delete(m.id);
        message=({verdict:edit.value?'Saved':'Cleared',discard:'Discarded',restore:'Restored',
          dispute:'Dispute saved',withdraw:'Dispute withdrawn',reveal:'Game call shown'})[edit.action];
      }
      if(selected===m.id&&!visibleRows().includes(mark))$('#lrFilter').value='all';
      renderList(true);
      if(selected===m.id){
        showReview(mark,message);
        if(edit.action==='reveal'&&res.ok)$('#lrOutcome').scrollIntoView({block:'nearest'});
      }
      if(['discard','restore'].includes(edit.action))await refresh(true);
    }catch{
      if(selected===m.id)$('#lrSave').textContent='Couldn’t save. Try again.';
    }finally{
      busy.delete(m.id);
      if(selected===m.id)for(const b of review.querySelectorAll('[data-review],[data-verdict]'))b.disabled=false;
    }
  }
  function reviewAction(m,b){
    const action=b.dataset.review;
    if(!m)return;
    if(publicLab&&action==='erase'){
      if(confirm(publicLab?'Delete this recording and review from Flight Lab? You keep earned credit. Recovery copies may remain for up to 30 days.':'Permanently delete this recording and review? You keep earned credit.'))return change(m,{action});
      return;
    }
    if(b.dataset.verdict)return change(m,{action:'verdict',value:b.dataset.verdict});
    if(action==='clear')return change(m,{action:'verdict',value:null});
    if(action==='next'){
      const rows=visibleRows(),next=rows[rows.indexOf(m)+1];
      if(!next)return back();
      choose(next);
      $('#flList [aria-pressed=true]')?.scrollIntoView({block:'nearest',inline:'nearest'});
      return;
    }
    if(action==='dispute')return editDispute(m);
    if(action==='cancel'){drafts.delete(m.id);$('#lrEditor').hidden=true;return}
    if(action==='save')return change(m,{action:'dispute',...draft()});
    if(['discard','restore','reveal','withdraw'].includes(action))return change(m,{action});
  }
  function pin(m,t,kind){
    const p=node($('#lrTrack div'),'i','',kind);
    p.style.left=Math.max(0,Math.min(100,100*(t-m.start)/(m.seconds||1)))+'%';
  }
  function showCalls(m){
    $('#lrResult').textContent={
      same:'The game awarded '+m.expected+' near this tap.',
      different:'Other tricks scored nearby. No '+m.expected+' award in this window.',
      quiet:'No trick scored near the tap. The movement may still be valid.',
      ambiguous:'Several taps or awards could fit. This stays unassigned.',
      short:'The clip ended early. A delayed call may be missing.',
      zero:'A nearby call earned zero points.',
      partial:'Only the tap was saved. The exit may still be recording.',
      legacy:'Older clip. Calls were saved without verified points.'
    }[m.status];
    const lines=$('#lrCalls');
    const items=m.verified?[...m.awards,...m.guesses.map(x=>({...x,guess:true}))]:[];
    for(const a of items.sort((a,b)=>a.at-b.at)){
      const line=node(lines,'button','',a.near?'near':'');
      line.dataset.seek=a.end??a.at;
      if(a.net>0)pin(m,a.at,'award');
      node(line,'b',a.name+(a.shared?' · shared':''));
      node(line,'span',a.guess?'Suggestion only':a.exec+' · '+a.net+' pts'+(a.obstacle?' · '+a.obstacle:''));
      node(line,'small',(a.measured?'End '+relative(a.end-m.at)+' · ':'')+(a.net>0?'Score ':'Call ')+relative(a.at-m.at));
    }
    if(!m.verified)for(const a of legacyEvents){
      const line=node(lines,'button',a.name+' · '+(a.maybe?'suggestion':'call')+' '+relative(a.t-m.at));
      line.dataset.seek=a.t;
    }
    if(!lines.children.length)node(lines,'small','No calls in this recording.');
  }
  function playing(on){
    if(!clip)return;
    clip.play=on;clip.last=performance.now();
    $('[data-lab=play]').textContent=on?'Pause':'Play';
  }
  function moveTo(t,play=false){
    if(!clip)return;
    seek.value=t;clip.t=+seek.value;clip.dirty=true;playing(play);
  }
  async function choose(m){
    if(!m)return;
    selected=m.id;
    for(const b of $('#flList').children)b.setAttribute('aria-pressed',String(b.dataset.clip===m.id));
    const ticket=++selection;
    clip=null;
    $('#lrStage').scrollIntoView({block:'nearest'});
    $('#lrTitle b').textContent=m.expected;
    $('#lrTitle span').textContent=(m.rotation?.practice?'Practice · ':'')+tasks.find(t=>t.key===m.task).site+' · '+m.seconds.toFixed(1)+'s';
    $('#lrTitle a').href=labPath('/lab/export/'+encodeURIComponent(m.id));
    $('#lrTime').textContent='Loading…';
    ctx.clearRect(0,0,screen.width,screen.height);
    legacyEvents=[];
    showReview(m);
    try{
      const res=await fetch($('#lrTitle a').href,{cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
      if(!res.ok)throw Error();
      const record=await res.json();
      if(ticket!==selection)return;
      legacyEvents=record.events;
      if(!m.verified&&current()?.review.revealed&&!current().review.discarded){
        $('#lrCalls').replaceChildren();
        $('#lrTrack div').replaceChildren();
        pin(m,m.at,'tap');
        showCalls(m);
      }
      if(FlightLog.mapMatch({summary:{world:record.world}},world)!=='same'){
        $('#lrTime').textContent='Map has changed · playback unavailable';return;
      }
      const trace=record.trace;
      seek.min=trace[0][0];seek.max=trace.at(-1)[0];
      clip={trace,at:m.at,speed:1,cam:new THREE.PerspectiveCamera(70,1,0.01,fpvCam.far),
        tilt:new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),THREE.MathUtils.degToRad(record.camTilt??20)),
        hfov:THREE.MathUtils.degToRad(record.camFov??118)};
      $('[data-lab=speed]').textContent='1×';
      moveTo(m.at-4);
    }catch{
      if(ticket===selection)$('#lrTime').textContent='Could not open clip';
    }
  }
  function draw(now){
    const c=clip;
    if(!c||(!c.play&&!c.dirty&&screen.width===canvas.width&&screen.height===canvas.height))return;
    c.dirty=false;
    if(c.play){
      c.t=Math.min(+seek.max,c.t+Math.max(0,now-c.last)*.001*c.speed);
      c.last=now;
      if(c.t>=+seek.max)playing(false);
    }
    seek.value=c.t;
    $('#lrTime').textContent=relative(c.t-c.at)+'  /  TAP';
    let lo=0,hi=c.trace.length-1;
    while(hi-lo>1){const k=(lo+hi)>>1;if(c.trace[k][0]<=c.t)lo=k;else hi=k}
    const a=c.trace[lo],b=c.trace[hi],f=(c.t-a[0])/(b[0]-a[0]||1),cam=c.cam;
    cam.position.set(a[1],a[2],a[3]).lerp(new THREE.Vector3(b[1],b[2],b[3]),f);
    cam.quaternion.set(a[5],a[6],a[7],a[4]).normalize()
      .slerp(new THREE.Quaternion(b[5],b[6],b[7],b[4]).normalize(),f).multiply(c.tilt);
    cam.aspect=canvas.width/canvas.height;
    cam.fov=Math.min(125,360/Math.PI*Math.atan(Math.tan(c.hfov/2)/cam.aspect));
    cam.updateProjectionMatrix();
    const visible=droneMesh.visible;
    droneMesh.visible=false;
    try{
      renderer.render(scene,cam);
      if(screen.width!==canvas.width||screen.height!==canvas.height){screen.width=canvas.width;screen.height=canvas.height}
      ctx.drawImage(canvas,0,0);
    }finally{droneMesh.visible=visible}
  }
  $('#lrFilter').onchange=()=>renderList();
  seek.oninput=()=>moveTo(+seek.value);
  review.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    if(b.dataset.review||b.dataset.verdict)return reviewAction(current(),b);
    if(b.dataset.clip)return choose(data.find(m=>m.id===b.dataset.clip));
    if(!clip)return;
    if(b.dataset.seek)return moveTo(+b.dataset.seek-1.5,true);
    switch(b.dataset.lab){
      case 'play':if(clip.t>=+seek.max)moveTo(+seek.min,true);else playing(!clip.play);break;
      case 'speed':clip.speed=clip.speed===1 ? .5 : clip.speed===.5 ? .25 : 1;b.textContent=clip.speed+'×';break;
      case 'tap':moveTo(clip.at);break;
      case 'full':moveTo(+seek.min,true);break;
    }
  });
  function updateCards(){
    const round=selectedRound(),grid=$('#flGrid');
    const stamp=round.start+'/'+preview+'/'+round.keys.join(',');
    if(grid.dataset.round!==stamp){
      grid.dataset.round=stamp;
      grid.innerHTML=round.keys.map((key,i)=>card(tasks.find(t=>t.key===key),i)).join('');
    }
    const done=shared && shared.total===shared.target;
    if(offline||publicLab&&preview)intro.textContent='Pick a trick and follow the marker to the obstacle. Use Flight line to see the approach.';
    else if(publicLab&&!canShare())intro.textContent='Fly freely without recording. To contribute, choose Share marked attempts below before takeoff.';
    else if(intro.innerHTML!==markIntro)intro.innerHTML=markIntro;
    $('#flGoal').textContent=preview?'Up next · Practice':done?'Community goal complete':'Community goal';
    $('#flRules').textContent=preview?(beta?'Practice · no recording':'Picks may change. Practice saves clips only.'):
      (beta?'Pilot beta':alpha?'Private alpha':previewPilot?'Local crew':'This PC only')+' · '+(done?'Extra clips still save. Thank you!':goal+' clips per trick · Misses count too');
    $('#flMeter').hidden=preview;
    $('[data-lab=next]').textContent=preview?'← Current round':'Up next →';
    for(const b of grid.querySelectorAll('[data-fly]')){
      b.disabled=sharingPending||(!shared&&!offline);
      b.firstChild.textContent=offline||preview?'Practice ':'Fly ';
      b.setAttribute('aria-label',b.firstChild.textContent+tasks.find(t=>t.key===b.dataset.fly).name);
    }
    if(offline){
      $('#flGoal').textContent=preview?'Up next · Practice':'Practice';
      $('#flRules').textContent='Fly freely · No marks, uploads or credits';
      $('#flMeter').hidden=true;
    }
    updateClock();
  }
  function updateClock(){
    const ms=liveRound.end-(Date.now()+timeOffset);
    const minutes=Math.max(1,Math.ceil(ms/60000));
    const label=(preview?'Starts in ':'New tricks in ')+(minutes>=60?Math.floor(minutes/60)+'h ':'')+(minutes%60)+'m';
    if($('#flClock').textContent!==label)$('#flClock').textContent=label;
  }
  async function syncRound(){
    const ticket=++syncId;
    nextSync=performance.now()+15000;
    if(practiceOnly){
      liveRound=labRotations.at(Date.now());
      updateCards();progress();return;
    }
    try{
      const r=await labFetch('/lab/round',{signal:AbortSignal.timeout(6000)});
      if(!r.ok)throw Error();
      const info=await r.json();
      if(!info||!Number.isFinite(info.now)||!info.counts||!Number.isFinite(info.total))throw Error('Missing round');
      if(ticket!==syncId||!panel.open)return;
      offline=false;
      if(alpha){
        renderSync(info.sync);
        if(info.sync?.imported && imported!==info.sync.imported){
          const r=await labFetch('/lab/marks');
          if(!r.ok)throw Error();
          for(const m of await r.json())marks.set(m.id,m);
          imported=info.sync.imported;
        }
        if(ticket!==syncId||!panel.open)return;
      }
      rewardProgress(info.credit??0);
      if(!review.hidden)return;
      timeOffset=info.now-Date.now();
      nextSync=performance.now()+Math.max(250,Math.min(15000,labRotations.at(info.now).end-info.now));
      if(alpha&&info.sync?.enabled)nextSync=Math.min(nextSync,performance.now()+(info.sync.queued?1200:5000));
      if(info.start!==liveRound.start)preview=false;
      liveRound=info.keys?{start:info.start,end:info.end,keys:info.keys,next:info.next}:labRotations.at(info.now);
      shared=info;
      if(previewPilot)$('#flStatus').textContent=beta?(canShare()?'Sharing marks':'Sharing off'):'Private Lab';
      if(publicLab)updateSharing(info);
      if($('#flStatus').textContent==='Goal unavailable')$('#flStatus').textContent='Local only';
    }catch{
      if(ticket!==syncId||!panel.open)return;
      if(credits==null)$('#frEarned').textContent='Recorder offline';
      if(!review.hidden)return;
      shared=null;
      if(previewPilot){
        offline=true;
        liveRound=labRotations.at(Date.now()+timeOffset);
      }
      $('#flStatus').textContent='Goal unavailable';
    }
    updateCards();
    progress();
  }
  function count(key,round){
    let n=0;
    for(const m of marks.values())if(m.task===key&&m.rotation?.start===round.start&&m.rotation.practice===round.practice)n++;
    return n;
  }
  function progress(){
    // A second tab can finish a mark while this hub is open. Review loads
    // the full private list on demand. The shared meter only needs counts.
    $('#flTotal').textContent=Math.max(marks.size,shared?.markCount||0);
    if(shared){
      $('#flBar').max=shared.target;
      $('#flBar').value=shared.total;
      $('#flScore').textContent=(shared.total===shared.target?'✓ ':'')+shared.total+' / '+shared.target;
    }else{
      $('#flBar').removeAttribute('value');
      $('#flScore').textContent='—';
    }
    for(const el of document.querySelectorAll('.flProgress')){
      const hub=!!el.dataset.count,key=el.dataset.count||active?.key;
      if(!key)continue;
      const noRecording=active?.offline||(publicLab&&(!canShare()||active?.rotation.practice));
      if(hub?offline:noRecording){el.textContent=hub?'Practice only':'No recording';continue}
      const round=hub?{start:selectedRound().start,practice:preview}:active.rotation;
      const crew=hub&&!round.practice;
      const n=crew&&shared?.personal?shared.personal[key]:count(key,round);
      const filled=crew?(shared?.counts[key]||0):n;
      const pips=Array.from({length:goal},(_,i)=>'<i class="'+(i<filled?'lit':'')+'"></i>').join('');
      el.innerHTML=crew?'<span>You · '+n+'</span>'+pips+'<span>Crew '+(shared?Math.min(goal,filled):'–')+' / '+goal+'</span>':
        (round.practice?'':pips)+'<span>'+n+(round.practice?' practice':'')+' marked</span>';
    }
    if(!review.hidden)refresh();
  }
  function log(on){
    panel.classList.toggle('isReview',on);
    if(!on){hideReview();updateCards()}
    $('#flLog').hidden=!on;
    $('#flGrid').hidden=on;
    $('#flRound').hidden=on;
    if(!on)syncRound();
    $('[data-lab=log]').hidden=on;
    progress();
  }
  let nextSync=0;
  function watch(){
    if(!panel.open)return;
    if(review.hidden && performance.now()>=nextSync)syncRound();
    const P=prof(),pad=readPad();
    if(P && markDetect)markControls(P,pad);
    if(P && $('#markTip').textContent.startsWith('Select Radio'))$('#markTip').textContent=pad?'Bind a spare momentary switch or use F8.':'Connect your controller or use F8.';
    const binding=P?inputCfg.mode+' · '+(pad?markBinding(P,pad):'Disconnected')+' / F8':'Keyboard · F8';
    if($('#markBinding').textContent!==binding)$('#markBinding').textContent=binding;
    $('[data-lab=bind]').disabled=!pad;
    $('[data-lab=clear]').disabled=!P?.bookmark;
    requestAnimationFrame(watch);
  }
  function close(){
    markDetect=null;
    panel.close();
  }
  function back(){
    if(!$('#flLog').hidden)log(false);
    else close();
  }
  async function open(){
    if(panel.open||mode!=='menu')return;
    if(MAP_ID!=='clappy'||MAP_EDITS){
      location.assign(practiceOnly?'/?lab=1&practice=1':'/?lab=1');return;
    }
    $('#markTip').textContent='Select Radio in Controls to bind a switch, or use F8.';
    if(publicLab)updateSharing();
    else $('#flStatus').textContent='Local only';
    preview=false;
    panel.showModal();
    if(alpha)setSharing();
    log(false);
    panel.setAttribute('aria-label','Clappy’s Flight Lab');
    panel.querySelector('h1').tabIndex=-1;
    panel.querySelector('h1').focus({preventScroll:true});
    panel.scrollTop=0;
    watch();
    if(practiceOnly){
      for(const selector of ['[data-lab=log]','[data-lab=rewards]','#flBind','footer'])panel.querySelector(selector).hidden=true;
      return;
    }
    try{
      if(previewPilot)await wardrobe();
      const r=await labFetch('/lab/marks');
      if(!r.ok)throw Error();
      const list=await r.json();
      if(publicLab)marks.clear();
      for(const m of list)if(!marks.get(m.id)?.final)marks.set(m.id,m);
      progress();
    }catch{$('#flStatus').textContent=publicLab?'Lab unavailable':'Local recorder unavailable'}
  }
  function stop(){
    if(!active)return;
    boundary();
    const restorePaint=!!active.paint;
    active=null;
    if(restorePaint)buildDroneMesh();
    document.body.classList.remove('flActive');
    if(backToLab)setTimeout(open,0);
    backToLab=false;
  }
  function launch(key){
    if(sharingPending)return;
    const task=tasks.find(t=>t.key===key);
    if(!task||!detector.poles.some(p=>p.id===task.id)){
      $('#flStatus').textContent='Target unavailable · choose another line';
      return;
    }
    if(Date.now()+timeOffset>=liveRound.end || !selectedRound().keys.includes(key)){
      syncRound();
      return;
    }
    close();
    runId=crypto.randomUUID();
    segment=serial=0;
    markCount=0;
    markFloor=-Infinity;
    markReady=false;
    document.body.classList.add('flActive');
    fly(key);
    $('#flTap').hidden=active.offline;
    $('#flQuest small').textContent=active.rotation.practice?'Flight Lab · Practice':'Flight Lab';
    $('#flQuest strong').textContent=active.name;
    $('#flSite').textContent=active.site;
    $('#flNotice').textContent='';
    progress();
  }
  $('#flTap').onclick=e=>{e.currentTarget.blur();markMoment('click')};
  $('#flEnter').onclick=open;
  $('#flReturn').onclick=()=>{backToLab=true;exitToMenu()};
  panel.addEventListener('cancel',e=>{e.preventDefault();back()});
  panel.onclick=e=>{
    const btn=e.target.closest('button');
    if(!btn)return;
    const {fly,line,lab}=btn.dataset;
    if(fly)launch(fly);
    if(line){
      const d=btn.nextElementSibling;
      d.hidden=!d.hidden;
      btn.setAttribute('aria-pressed',String(!d.hidden));
      btn.textContent=d.hidden?'↝  Flight line':'×  Close';
    }
    if(lab==='next'){preview=!preview;updateCards();progress()}
    if(lab==='back')back();
    if(lab==='log')log(true);
    if(lab==='rewards')openRewards();
    if(lab==='bind'||lab==='clear')markSetup(lab==='clear');
    if(lab==='controls'){close();controlsPending=true;openControls(false)}
  };
  new MutationObserver(()=>{
    if(controlsPending && !$('#mainMenu').classList.contains('hide')){
      controlsPending=false;open();
    }
  }).observe($('#mainMenu'),{attributes:true,attributeFilter:['class']});
  addEventListener('keydown',e=>{
    if(panel.open){
      if(e.key==='Escape'){
        e.preventDefault();
        if($('#flPrivacy')?.open)$('#flPrivacy').close();
        else if(rewards.open)rewards.close();
        else if(!review.hidden&&!$('#lrEditor').hidden)$('#lrEditor').hidden=true;
        else back();
      }
      e.stopImmediatePropagation();return;
    }
    if(active && mode==='fly' && e.code==='F8' && !e.repeat && !e.ctrlKey && !e.altKey && !e.metaKey){
      e.preventDefault();markMoment();
    }
  },true);
  const buildKey=sp=>'b-'+encodeURIComponent(JSON.stringify([...GAR_PARTK.map(k=>sp[k]),fittedCamera(sp),fittedCanopy(sp)]));
  const image=previewPilot?new Image():null;
  if(image&&art)image.src=art;
  // A small display-only vocabulary. A shared card can never grant an item.
  function cleanWear(item){
    if(!item)return null;
    const out={};
    if(finishes.some(f=>f.cost>0&&f.id===item.finish))out.finish=item.finish;
    if(item.charm==='clappy')out.charm='clappy';
    if(item.hat==='crown'&&Number.isSafeInteger(item.crownUntil)&&item.crownUntil>Date.now()&&item.crownUntil<=Date.now()+604800000){
      out.hat='crown';out.crownUntil=item.crownUntil;
    }
    return Object.keys(out).length?out:null;
  }
  function forBuild(sp){
    if(publicLab)return cleanWear(publicGear(closet,buildKey(sp)));
    const gear=closet?.builds?.[buildKey(sp)];
    return gear?cleanWear({...gear,crownUntil:closet.crownUntil}):null;
  }
  function paintSpec(sp,wear){
    const paint=finishes.find(f=>f.id===wear?.finish)?.paint;
    return paint?{...sp,look:{...sp.look,...paint}}:sp;
  }
  function snapshotRig(){
    if(pilotTrial)return null;
    return {build:structuredClone(spec),wear:forBuild(spec)};
  }
  let lastReplay,expires=0,dirty=false;
  function replayRig(){
    if(mode==='viewer')return FV.of?.rig||null;
    if(mode==='recap')return (recap.guest?recap.guestOf?.rig:recap.rig)||null;
    return undefined;
  }
  function visual(){
    const replay=lastReplay=replayRig();
    dirty=false;
    const build=replay&&garSetupClean({spec:replay.build,tune:{}})?.spec;
    const wear=replay===undefined?(pilotTrial?null:forBuild(spec)):build?cleanWear(replay.wear):null;
    expires=wear?.crownUntil||0;
    return {appearance:paintSpec(build||spec,wear),wear};
  }
  function syncRig(){
    if(dirty||lastReplay!==replayRig()||(expires&&Date.now()>=expires))buildDroneMesh();
  }
  function rememberGear(data){
    closet=data;dirty=true;
    if(mode==='menu'&&$('#mainMenu')&&!$('#mainMenu').classList.contains('hide'))flightDeck?.home();
  }
  let lastName;
  function identityChanged(event){
    if(publicLab){
      if(event?.key&&event.key!=='pw.pilotName'&&event.key!=='pw.telemetry'&&!event.key.startsWith('opw.local.weeklyCrown.'))return;
      if(result)crownChanged();
      return;
    }
    if(beta||lastName===pilotName())return;
    lastName=pilotName();
    if(!closet)return;
    closet.crownUntil=0;dirty=true;
    wardrobe().catch(()=>rememberGear(null));
  }
  if(previewPilot&&!practiceOnly){
    const refresh=()=>{
      if(publicLab)void refreshCrown();
      if(publicLab&&anonOn())return rememberGear(null);
      lastName=pilotName();wardrobe().catch(()=>rememberGear(null));
    };
    addEventListener('storage',identityChanged);
    addEventListener('load',refresh);
    addEventListener('focus',refresh);
  }
  const direct = new URLSearchParams(location.search).has('lab');
  if(direct)addEventListener('load',()=>setTimeout(previewPilot&&new URLSearchParams(location.search).has('accessories')?visitGarage:open,150));
  return {get active(){return active},get reviewing(){return !!clip && panel.open},draw,scored,spawn,boundary,tick,stop,
    pilot:previewPilot&&!practiceOnly?{publicLab,champion:publicLab?champion:null,wardrobe,finishes,art,open,pilotHeaders,image,cleanWear,forBuild,paintSpec,snapshotRig,visual,syncRig,rememberGear,identityChanged}:null};
})();
