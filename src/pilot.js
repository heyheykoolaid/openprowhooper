// The same pilot card can present private browser data or an explicitly supplied public view.
// A public card never asks for the viewer's profile or unposted flight history.
const pilotRoom = (() => {
  /*PILOT_ART*/
  const css = `/*PILOT_CSS*/`;
  const room = $('#pilotRoom'), root = room.attachShadow({mode:'open'});
  const palettes=['#d8fa39','#5ce5f1','#ff8154'], art=['Clappy','Goose','Whoop'];
  const btn=(go,text,cls='',more='')=>`<button type="button" data-go="${esc(go)}" class="${cls}" ${more}>${text}</button>`;
  const heading=(text,action='')=>`<div class="section"><h2>${text}</h2>${action}</div>`;
  const visible=id=>!$(id).classList.contains('hide');
  const cosmeticKey=name=>'pilotCard:'+name.toLowerCase();
  const starter={id:'local/clappy',label:'Clappy',detail:'Welcome patch',how:'Your first OPW pilot patch. Available from day one.',get icon(){return patch(0)}};
  const localDemo=['127.0.0.1','localhost'].includes(location.hostname);
  /*PILOT_GEAR*/
  const localChoices=()=>{
    const name=pilotName(), prefs=store.get(cosmeticKey(name),{})||{}, v=passDraft();
    const runs=name?passRuns(name).filter(c=>c.p&&c.p===telPilot()):[];
    const awards=[...passAwards(name,runs,mtPinsPosted()),starter];
    if(mtRuns().length)awards.push({id:'local/flight',label:'First flight',detail:'Logbook',how:'Finish a scored flight in OPW.',icon:patch(4)});
    const saved=passGear(prefs.kit);
    const kit=saved.build?saved:snapshot(garSetupNow(''));
    for(const n of new Set(mtBook())){
      const tier=mtTier(n);
      if(!tier.i||awards.some(a=>a.id==='b/'+n))continue;
      const a=trBadgeAward(n,tier);
      if(a)awards.push({...a,id:'b/'+n,icon:psMedal(tier.i,'trick',n)});
    }
    const pins=Array.isArray(prefs.pins)?prefs.pins:v.picks??awards.slice(0,3).map(a=>a.id);
    return {...v,name,runs,awards,kit,frozen:!!saved.build,art:art.includes(prefs.art)?prefs.art:art[0],frame:kit.build?.frame||'',
      favorite:prefs.custom?v.favorite:v.favorite||MT.st.pins[0]||'',pins:[0,1,2].map(i=>typeof pins[i]==='string'?pins[i]:'')};
  };
  function hero(p,preview=false){
    const wins=flightLab?.pilot?.champion?.count(p.name)||0;
    const crowns=wins?`<span class="crowns" role="img" aria-label="${wins} weekly challenge ${wins===1?'win':'wins'}" title="Weekly challenge wins">${wins}×<img alt="" src="${weeklyCrownThumb}"></span>`:'';
    const name=p.name||'Guest pilot', current=Object.hasOwn(S.PARTS.frames,p.frame)?S.PARTS.frames[p.frame].name:'';
    const fav=p.favorite&&mtMeta(p.favorite)?p.favorite:'';
    const title=FS_LESSONS.find(t=>t.name===p.title)?.name||'Freestyle pilot';
    const item=(label,value,action)=>!value?'':`<div><small>${label}</small>${action&&!preview&&!p.visitor?btn(action,esc(value)+' ↗'):esc(value)}</div>`;
    return `<div class="hero" style="--a:${palettes[p.color]}"><div class="illustration">${heroArt(p)}</div><div class="info">
      <div class="pilotTitle"><div class="ribbon">${esc(title)}</div>${crowns}</div><strong class="name" style="--length:${Math.max(7,Array.from(name).length)}">${esc(name)}</strong>
      <div class="specs">${item('Favourite trick',fav,'trick')}${item('Frame',current,'garage')}</div></div></div>`;
  }
  function awardBtn(a,go,cls='',info='',extra=''){
    return btn(go,a?(a.icon||a.old)+'<span>'+esc(a.label)+'</span><small>'+esc(info||a.detail)+'</small>':'<span class="ghostCup">'+icon('cup')+'</span>+ Display award',cls+(a?'':' empty'),extra);
  }
  function pins(p,edit=false,slot=-1){
    return '<div class="pins">'+p.pins.map((id,i)=>{
      const a=p.awards.find(x=>x.id===id);
      if(!a&&p.visitor)return '';
      return awardBtn(a,(edit?'slot:':'pin:')+i,slot===i?'chosen':'','','data-slot="'+(i===0?'01 · Lead':'0'+(i+1))+'" aria-label="'+esc('Slot '+(i+1)+' '+(a?.label||'Choose patch'))+'"');
    }).join('')+'</div>';
  }
  function targetLabel(run){
    return BD.beat?.id===run.id?'Clear target':BD.beat?'Replace target':'Set as target';
  }
  function targetControl(run,index){
    if(!run?.id||!Object.hasOwn(S.MAPS,run.m)||S.MAPS[run.m].hidden)return '';
    return '<div class="challenge">'+btn('target:'+index,targetLabel(run),'full dark')+
      '<small role="status">'+(BD.beat?.id===run.id?'Target set · Fly a 2:00 session here':'')+'</small></div>';
  }
  function feature(p){
    const best=p.runs.reduce((a,x)=>!a||x.s>a.s?x:a,null);
    const posted=p.runs.find(c=>c.id===p.run)||best;
    const local=p.visitor?null:p.stats.best||p.stats.R.at(-1);
    const r=posted||local,m=posted?.m||local?.map||MAP_ID;
    const thumb=Object.hasOwn(window.PW_MAPTHUMBS||{},m)?window.PW_MAPTHUMBS[m]:'';
    const label=posted?'Featured run':local?(local.k==='session'?'Personal best':'Latest flight'):'Personal best';
    return `<aside class="feature box"><div class="map" style="background-image:linear-gradient(0deg,#111111e8,transparent 70%),url('${thumb}')">
      <span class="stamp">${label}</span><b>${esc(lbMapTitle(m))}</b></div>
      <div class="sc">${r?`<small>${posted||local?.k==='session'?'2:00 session':'Free fly'}</small>
      <div class="num">${esc(bdNum(r.s))} <em>PTS</em></div>
      <div class="row"><span>${posted?'Posted':'Only here'}</span><b>${esc(posted?posted.d:mtDate(r.at))}</b></div>
      ${posted?btn('watch:'+p.runs.indexOf(posted),'▶ Watch run','pale full')+(p.visitor&&!p.preview?targetControl(posted,p.runs.indexOf(posted)):''):btn('flights','Flight history '+icon('go'),'pale full')}`:
      '<h2>No score yet</h2><p>Finish a 2:00 session to set your first personal best.</p>'+btn('session','▶ 2:00 session','pale full')}</div></aside>`;
  }
  function logHighlights(stats,signatures){
    const best=stats.best,streak=stats.streak?.st;
    const top=signatures.map(([name,count],i)=>btn('signature:'+i,esc(name)+' <b>'+count+'</b>','',
      'title="'+esc(name)+' in '+count+' logged flights"')).join('');
    return `<section class="banner highlights">
      <div class="myStats"><div><small>Flights</small><strong>${stats.R.length}</strong></div>
      <div><small>Best session</small><strong>${best?bdNum(best.s):'—'}</strong></div>
      <div><small>Best streak</small><strong>${Number.isFinite(streak)?'×'+streak.toFixed(2):'—'}</strong></div></div>
      <div class="signatures"><small>${top?'Signature tricks · flights':'Practice'}</small>
      <div>${top||esc(MT.st.pins[0]||'Pick a trick to practise')}</div></div>
      ${btn('practice','My tricks '+icon('go'),'dark')}</section>`;
  }
  function collection(p){
    if(p.visitor)return '';
    const items=[...p.awards,...(p.badges||[])].filter(a=>a.tro);
    const rest=items.filter(a=>!p.pins.includes(a.id));
    const rail=rest.length?'<div class="rail"><small>Also earned</small>'+rest.map(a=>btn('trophy:'+items.indexOf(a),a.icon+'<span>'+esc(a.label)+'</span>','','title="'+esc(a.detail)+'"')).join('')+'</div>':'';
    return rail;
  }
  function inspect(p,index){
    const items=[...p.awards,...(p.badges||[])].filter(a=>a.tro).map(a=>({...a,own:!p.visitor,loose:true}));
    if(items[index])trOpen(items,index);
  }
  function localVisitor(data,label){
    BD.pilot=null;BD.pilotFrom='#pilotRoom';
    $('#pilotPanel').innerHTML='<div class="pfWrap psProfile" data-local-preview><div class="pfTop"><span class="pfSub">'+esc(label)+' · Only on this device</span><span class="sp"></span><button data-bdpback class="bdBack">◂ My pilot</button></div><div id="psPublic"></div></div>';
    show('#pilotScreen');
    publicCard($('#psPublic'),data.name,data.runs,{...data,preview:false,localCard:true},data.awards);
    $('#pilotPanel').scrollTop=0;
  }
  function trySetupCode(){
    if(!localDemo)return;
    const box=dialog('Try setup code','<label class="source">Garage code<input autocomplete="off" maxlength="62000" placeholder="PWSETUP1-…"></label>'+
      '<p>Paste a code from Garage → Copy setup code. Preview the parts and rates before flying. Your camera and tune stay fitted.</p>'+
      '<p role="status" class="hint warn"></p><div class="bottom">'+btn('close','Cancel','dark')+btn('read','View setup','primary')+'</div>');
    const input=box.querySelector('input'),read=box.querySelector('[data-go=read]');
    input.focus();
    read.onclick=async()=>{
      read.disabled=true;
      let setup;
      try{setup=await garSetupRead(input.value)}catch{}
      if(!box.open||!visible('#pilotRoom'))return;
      if(!setup){
        box.querySelector('[role=status]').textContent='Could not read this code. Copy the full PWSETUP1- code from Garage.';
        read.disabled=false;input.select();return;
      }
      const kit=snapshot(setup);
      box.close();
      localVisitor({...kit,name:'Shared setup',frame:kit.build.frame,color:1,art:'Whoop',pins:[],awards:[],runs:[],fromCode:true},'Garage code');
    };
    input.onkeydown=e=>{if(e.key==='Enter')read.click()};
  }
  function publicPreview(p){
    const posted=passPost(),awards=p.pins.map(id=>p.awards.find(a=>a.id===id)).filter(Boolean);
    const data={...posted,name:p.name,visitor:true,preview:true,art:p.art,runs:p.runs,awards,
      favorite:p.favorite,pins:p.pins.slice()};
    if(localDemo){
      if(data.build)data.localHat=hatLab.equipped();
      return localVisitor(data,'Visitor preview');
    }
    const shared=passAwards(p.name,p.runs,mtPinsPosted(),posted.picks||[]);
    Object.assign(data,{art:'Clappy',awards:shared,pins:posted.picks??shared.slice(0,3).map(a=>a.id),
      favorite:p.runs.some(r=>r.tr?.includes(posted.favorite))?posted.favorite:''});
    const box=dialog('Public preview','<p class="hint">What a new session post would show. Nothing is uploaded here.</p>'+card(data));
    box.classList.add('wide');
    box.querySelectorAll('[data-go^="watch:"]').forEach(b=>b.disabled=true);
    box.querySelectorAll('[data-go="copy"]').forEach(b=>b.onclick=()=>copyRates(data.rates,b));
    box.querySelectorAll('[data-go^="pin:"],[data-go^="trophy:"]').forEach(b=>b.onclick=()=>viewAward(data,b.dataset.go));
  }
  function viewAward(p,go){
    const [key,n]=go.split(':');
    if(key==='trophy')return inspect(p,+n);
    const a=p.awards.find(x=>x.id===p.pins[n]);
    if(a?.tro)return inspect(p,p.awards.filter(x=>x.tro).indexOf(a));
    if(p.visitor){if(a)showDetail(a);return}
    cabinet(p,+n);
  }
  function rankings(p){
    if(!p.runs.length)return '';
    const source=BD.pilotFrom==='#lbScreen'&&!p.preview?LB.view:null;
    const preferred=source||p.runs.find(c=>c.id===p.run)?.m||p.runs[0].m;
    const ranks=bdPilotRanks(p.name,preferred);
    if(!ranks)return '<div class="rankings box"><small>Rankings · '+esc(BD.msg||'Loading standings…')+'</small></div>';
    if(!ranks.maps.length)return '';
    function rank(r,tab,label){
      const content='<small>'+label+'</small>';
      if(!r)return '<div class="place absent">'+content+'<span>Unranked</span></div>';
      const map=lbMapTitle(r.run.m);
      const desc=label+' · '+map+' · #'+r.place+' of '+r.total;
      const text=content+'<span><b>#'+bdNum(r.place)+'</b> / '+bdNum(r.total)+'</span>';
      if(p.preview||!p.visitor)return '<div class="place">'+text+'</div>';
      return btn('rank',text,'place','data-map="'+esc(r.run.m)+'" data-tab="'+tab+'" data-id="'+esc(r.run.id)+'" data-day="'+esc(r.run.d)+'" aria-label="Open '+esc(desc)+'" title="'+esc(desc)+'"');
    }
    function row(m){
      const thumbs=window.PW_MAPTHUMBS||{};
      const art=Object.hasOwn(thumbs,m.map)?'<img src="'+thumbs[m.map]+'" alt="">':'';
      return '<div class="rankrow"><div class="rankmap">'+art+'<div><small>Leaderboard</small><strong>'+esc(lbMapTitle(m.map))+'</strong></div></div>'+
        rank(m.week,'week','This week')+rank(m.month,'month','Season')+rank(m.all,'all','All time')+'</div>';
    }
    const [first,...others]=ranks.maps;
    const more=others.length?'<details><summary>Other maps ('+others.length+')</summary>'+others.map(row).join('')+'</details>':'';
    const event=ranks.event?'<div class="rankevent"><strong>'+esc(ranks.event.name)+'</strong>'+rank(ranks.event,'event','Weekly event · provisional')+'</div>':'';
    return '<section class="rankings box" aria-label="Leaderboard rankings">'+row(first)+more+event+'</section>';
  }
  function card(p){
    if(p.fromCode)return '<div class="profile codeView"><div class="identity">'+gear(p)+'</div><div class="loadout">'+trialControls(p)+'</div></div>';
    const has=p.pins.some(id=>p.awards.some(x=>x.id===id));
    const setup=gear(p), ranks=rankings(p);
    const lead=p.localCard&&p.awards.find(a=>a.id===p.pins[0]);
    const sample=lead?'<div class="leadSample"><small>Leaderboard preview</small><strong>'+esc(p.name||'Guest pilot')+'</strong>'+lead.icon+'</div>':'';
    const run=p.visitor&&!p.runs.length?'':feature(p);
    return `<div class="profile ${p.visitor?'guest':''}"><div class="identity"><section class="box">${hero(p)}
      <div class="case">${heading('Trophy case',p.visitor?'':btn('awards','Arrange '+icon('go'),'link'))}
      ${p.visitor&&!has?'<p>No awards on display yet.</p>':pins(p)}${collection(p)}</div></section>${sample}</div>
      <div class="loadout">${setup||run}${trialControls(p)}
      ${p.visitor&&(!p.build||!p.rates)?'<p class="hint privacy">'+(!p.build&&!p.rates?'No build or rates shared.':!p.build?'Build not shared.':'Rates not shared.')+(p.localCard?' Choose what to show in My pilot → Choose & share.':'')+'</p>':''}</div></div>
      ${ranks}${setup&&run?'<div class="reel">'+run+'</div>':''}`;
  }
  function bar(){
    return `<header><nav>${btn('menu','OP<span>W</span>','logo','aria-label="OPW main menu"')}
      <div class="navtabs">${btn('profile',icon('user')+'My pilot','tab','aria-pressed="true"')}${btn('boards',icon('cup')+'Leaderboard','tab')}${btn('garage',icon('edit')+'Garage','tab')}</div>
      ${btn('back',icon('back')+(origin==='#lbScreen'?'Board':'Menu')+' <kbd>Esc</kbd>','back')}</nav></header>`;
  }
  let origin='#mainMenu', excursion='', focus='', boardPlace=null, epoch=0;
  function render(){
    const p=localChoices(), stats=p.stats=mtStats(),log=stats.R,last=log.at(-1);
    const signatures=bdSignatures(log.map(r=>Object.keys(r.tr||{}))).filter(([name])=>mtMeta(name)).slice(0,3);
    root.innerHTML=`<style>${css}</style>${bar()}<main>
      <div class="top"><h1>Pilot profile</h1><div class="actions">${btn('preview','Public preview','dark')}${btn('log',icon('book')+'Logbook','dark')}${btn('edit',icon('edit')+'Edit profile','primary')}</div></div>
      <div class="browseBar">${btn('browse','Browse pilots '+icon('go'),'link')}${localDemo?btn('code','Try setup code '+icon('go'),'link'):''}<small>${localDemo?'Local game · Public boards read only':'Posted sessions'}</small></div>
      ${card(p)}
      ${logHighlights(stats,signatures)}
      <p class="hint" role="status">Local profile · ${last?'Last flight on '+esc(mtMapName(last.map)):'Your logbook stays in this browser'}</p>
    </main><dialog aria-labelledby="pilotDialogTitle"></dialog>`;
    root.querySelector('main').onclick=root.querySelector('nav').onclick=e=>{
      const el=e.target.closest('[data-go]');
      if(!el||el.closest('dialog'))return;
      focus=el.dataset.go;
      const [key,n]=focus.split(':');
      if(key==='browse')browsePilots();
      if(key==='code')trySetupCode();
      if(key==='edit') editor(p);
      if(key==='pin'||key==='trophy')viewAward(p,focus);
      if(key==='awards')cabinet(p,0);
      if(key==='preview')publicPreview(p);
      if(key==='gear')gearPicker(p);
      if(key==='copy')copyRates(p.kit.rates,el);
      if(key==='back') leave();
      if(key==='menu') leave(true);
      if(key==='profile')room.scrollTop=0;
      if(key==='watch')watch(p.runs[n]);
      if(key==='session'){excursion='';$('#desk [data-act="session"]').click()}
      if(key==='boards'){
        if(origin==='#lbScreen')return leave();
        lbOpen('pilot');
      }
      if(key==='garage'){excursion='#garage';openGarage()}
      if(key==='trick'||key==='signature'){
        excursion='#tricksScreen';openTricks();$('#tSearch').value=key==='trick'?p.favorite:signatures[n][0];trickFilter();
      }
      if(['log','practice','flights'].includes(key)){
        excursion='#mtScreen';openMyTricks();
        if(key!=='log'){MT.tab=key==='practice'?'tricks':'flights';mtRender()}
        $('#mtPanel [data-pilotreturn]').focus({preventScroll:true});
      }
    };
    restoreFocus();
  }
  function restoreFocus(){[...root.querySelectorAll('button')].find(x=>x.dataset.go===focus)?.focus({preventScroll:true})}
  function dialog(title,content){
    // A queued close from the previous dialog must never dismiss its successor.
    const box=document.createElement('dialog');
    box.setAttribute('aria-labelledby','pilotDialogTitle');
    root.querySelector('dialog').replaceWith(box);
    box.innerHTML=heading('<span id="pilotDialogTitle">'+esc(title)+'</span>',btn('close',icon('close'),'square','aria-label="Close"'))+content;
    box.onclick=e=>{if(e.target.closest('[data-go="close"]'))box.close()};
    box.onclose=()=>{if(visible('#pilotRoom')&&root.querySelector('dialog')===box)render()};
    box.showModal();
    return box;
  }
  // Profile storage has separate private and public records. The game's
  // general store deliberately ignores errors, so verify each write here.
  function saveProfile(box,p,privateEdits,publicEdits,name=p.name){
    const key=passKey(name), current=passKey(p.name), sharing='kit' in privateEdits;
    const undo=[];
    try{
      const read=k=>localStorage.getItem('pw.'+k);
      const write=(k,value)=>{
        const before=read(k),after=JSON.stringify(value);
        if(before===after)return;
        localStorage.setItem('pw.'+k,after);
        undo.push([k,before,after]);
        if(read(k)!==after)throw Error('Profile write failed');
      };
      if(cleanName(JSON.parse(read('pilotName')))!==p.name)throw Error('Callsign changed');
      const card=cosmeticKey(name),saved=read(key);
      if(key!==current&&(read(card)!==null||saved!==null)){
        const existing=passDraft(key,JSON.parse(saved));
        const shared=[existing.build&&'build',existing.rates&&'rates'].filter(Boolean).join(' and ');
        const warning=shared?' The next post will share this pilot’s '+shared+'.':'';
        if(!confirm('Switch to this callsign without replacing its saved profile?'+warning))return;
      }else{
        const prefs=JSON.parse(read(cosmeticKey(p.name)))||{};
        const draft=passDraft(current,JSON.parse(read(current)));
        const next=passClean({...draft,...publicEdits});
        // Release space first when hiding gear at quota. Otherwise keep the
        // public write last so a failed private save cannot enable sharing.
        const shrinking=sharing&&!next.build&&!next.rates;
        if(shrinking)write(key,next);
        write(card,{...prefs,...privateEdits});
        if(!shrinking)write(key,next);
      }
      // Never switch names until both destination records are safe.
      if(name!==p.name)write('pilotName',name);
    }catch{
      for(const [k,before,after] of undo.reverse()){
        try{
          const id='pw.'+k;
          if(localStorage.getItem(id)!==after)continue;
          if(before===null)localStorage.removeItem(id);
          else localStorage.setItem(id,before);
        }catch{} // Storage can also be blocked during recovery.
      }
      if(sharing){
        const old=passHiddenHere.get(key);
        const build=old?.build||(!publicEdits.build&&!!(p.build||p.frame));
        const rates=old?.rates||(!publicEdits.rates&&!!p.rates);
        if(build||rates)passHiddenHere.set(key,{build,rates});
      }
      box.querySelector('[role=status]').textContent='Not saved. Check browser storage and retry.'+
        (sharing&&passHiddenHere.has(key)?' Unchecked items stay hidden in this tab only. Recheck sharing after reload.':'');
      return;
    }
    if(sharing)passHiddenHere.delete(key);
    if(name!==p.name)pilotShowName();
    box.close();
  }
  function editor(p){
    const opts=(k,title,list)=>'<label>'+title+'<select name="'+k+'">'+list.map(([v,t])=>'<option value="'+esc(v)+'" '+(p[k]===v?'selected':'')+'>'+esc(t)+'</option>').join('')+'</select></label>';
    const same=a=>a.map(x=>[x,x]);
    const box=dialog('Edit profile',`<div id="live">${hero(p,true)}</div><form>
      <label>Callsign<input name="call" type="text" maxlength="24" value="${esc(p.name)}" placeholder="Guest pilot" autocomplete="off"></label>
      ${opts('art','Banner artwork',same(art))}
      ${opts('title','Pilot title',[['','Freestyle pilot'],...same(FS_LESSONS.filter(l=>fsProg().passed[l.name]).map(l=>l.name))])}
      ${opts('favorite','Favourite trick',[['','Hidden'],...same(mtBook().sort())])}
      <div><label>Banner colour</label><div class="chips">${palettes.map((c,i)=>btn('color:'+i,'<i style="background:'+c+'"></i>'+passColors[i],'','aria-pressed="'+(p.color===i)+'"')).join('')}</div></div>
      ${opts('run','Featured session',[['','Best available'],...p.runs.map(c=>[c.id,lbMapTitle(c.m)+' · '+bdNum(c.s)+' · '+c.d])])}
      </form><p class="hint">${localDemo?'Changes stay in this browser. Public preview shows your selected trophies and shared setup.':'Banner art stays on this device. Public choices update when you post a 2:00 session.'}</p>
      <div class="bottom"><span class="hint warn" role="status"></span>${btn('close','Cancel','dark')}${btn('save','Save profile','primary')}</div>`);
    const form=box.querySelector('form'),msg=box.querySelector('[role=status]');
    let color=p.color;
    function read(){
      const data=Object.fromEntries(new FormData(form));
      return {...p,...data,color,name:cleanName(data.call)};
    }
    function preview(){
      const next=read();
      box.querySelector('#live').innerHTML=hero(next,true);
      msg.textContent=next.name.toLowerCase()!==p.name.toLowerCase()?'Changing callsign keeps your flight log on this device.':'';
    }
    function save(){
      const next=read();
      if(next.name!==p.name&&!lbNameOk(next.name)){
        msg.textContent='Use 2–24 letters or numbers, spaces, dots, dashes or underscores.';
        return form.elements.call.focus();
      }
      const run=passKey(next.name)===passKey(p.name)?next.run:'';
      saveProfile(box,p,{art:next.art,custom:true},{color,title:next.title,favorite:next.favorite,run},next.name);
    }
    form.oninput=preview;
    form.onsubmit=e=>{e.preventDefault();save()};
    box.addEventListener('click',e=>{
      const act=e.target.closest('[data-go]')?.dataset.go||'';
      if(act==='save')save();
      if(act.startsWith('color:')){
        color=Number(act.slice(6));
        form.querySelectorAll('.chips button').forEach((x,i)=>x.setAttribute('aria-pressed',i===color));
        preview();
      }
    },{signal:untilClosed(box)});
  }
  function untilClosed(box){
    const ac=new AbortController();
    box.addEventListener('close',()=>ac.abort(),{once:true});return ac.signal;
  }
  function detailBox(mount,title,content){
    const box=document.createElement('dialog');
    box.setAttribute('aria-label',title);
    box.innerHTML=heading(esc(title),btn('close',icon('close'),'square','aria-label="Close"'))+content;
    box.querySelector('[data-go=close]').onclick=()=>box.close();
    box.onclose=()=>box.remove();
    box.onkeydown=e=>{if(e.key==='Escape')e.stopPropagation()};
    mount.append(box);box.showModal();
  }
  function showDetail(a){
    const mount=$('#psPublic')?.shadowRoot;
    if(mount)detailBox(mount,a.label,'<div class="medal">'+a.icon+'</div><p>'+esc(a.how||a.detail)+'</p>');
  }
  function compareRates(data,mount){
    const mine=snapshot(garSetupNow('')).rates;
    detailBox(mount,'Compare rates','<h3>'+esc(data.name||'Visitor')+'</h3>'+rateView(data.rates)+
      '<h3>My fitted setup</h3>'+rateView(mine)+(mine&&mine.type!==data.rates.type?'<p>These models use different scales.</p>':''));
  }
  let directory=null;
  function browsePilots(){
    const box=dialog('Browse pilots','<label class="source">Find a pilot<input type="search" placeholder="Callsign" maxlength="60"></label><p class="hint" role="status"></p><div class="directory"></div>');
    box.classList.add('browsing');
    const input=box.querySelector('input'),list=box.querySelector('.directory'),status=box.querySelector('[role=status]');
    const prior=directory;directory=null;
    input.value=prior?.q||'';
    function draw(){
      if(!box.open)return;
      const groups=new Map();
      for(const c of bdCards()){
        if(!c.n||typeof c.n!=='string'||!c.n.toLowerCase().includes(input.value.trim().toLowerCase()))continue;
        const key=c.n.toLowerCase(),x=groups.get(key)||{best:c,maps:new Set(),last:c};
        x.maps.add(c.m);
        if(c.s>x.best.s)x.best=c;
        if(c.d>x.last.d||(c.d===x.last.d&&c.at>x.last.at))x.last=c;
        groups.set(key,x);
      }
      const pilots=[...groups.values()].sort((a,b)=>a.last.n.localeCompare(b.last.n));
      status.textContent=BD.data?(pilots.length?pilots.length+' pilots · Best posted sessions':'No matching pilots.'):BD.msg||'Loading public sessions…';
      list.innerHTML=pilots.map(({last,best,maps},i)=>btn('visit:'+i,
        '<span><strong>'+esc(last.n)+'</strong><small>'+esc(lbMapTitle(best.m))+' · '+maps.size+' map'+(maps.size===1?'':'s')+'</small></span>'+
        '<b>'+bdNum(best.s)+' pts</b>'+icon('go'),'directoryRow')).join('');
      list.onclick=e=>{
        const row=e.target.closest('button');if(!row)return;
        const name=pilots[+row.dataset.go.split(':')[1]].last.n;
        directory={q:input.value,y:box.scrollTop};
        box.close();bdPilotOpen(name);
      };
    }
    input.oninput=draw;input.focus();draw();
    bdLoad().then(()=>{draw();if(prior)box.scrollTop=prior.y});
  }
  function backToDirectory(){
    render();if(directory)browsePilots();
  }
  function cabinet(p,slot){
    const box=dialog('Arrange trophy case','<div id="tray"></div><p class="hint warn" role="status"></p>'),tray=box.querySelector('#tray');
    const draft={...p,pins:p.pins.slice()};
    box.classList.add('arranging');
    function draw(){
      tray.innerHTML='<p class="hint">Pick a slot, then an earned award. Picking a featured award swaps the two.</p>'+pins(draft,true,slot)+
        heading('Earned awards',btn('remove','Clear slot '+(slot+1),'link'))+
        '<div class="pins gallery">'+p.awards.map((a,i)=>{
          const at=draft.pins.indexOf(a.id);
          return awardBtn(a,'pick:'+i,at===slot?'chosen':'','',at>=0?'data-slot="Slot '+(at+1)+'"':'');
        }).join('')+'</div>'+
        '<p class="hint">Your first scored flight unlocks First flight. Land 10 clean examples of a trick on official maps to earn its first badge.</p>'+
        '<div class="bottom">'+btn('close','Cancel','dark')+btn('save','Save display','primary')+'</div>';
    }
    draw();
    tray.onclick=e=>{
      const go=e.target.closest('[data-go]')?.dataset.go||'';
      if(go==='close')return;
      if(go==='save'){
        return saveProfile(box,p,{pins:draft.pins},{picks:draft.pins.filter(id=>id&&!id.startsWith('local/'))});
      }
      if(go.startsWith('slot:'))slot=Number(go.slice(5));
      else if(go==='remove')draft.pins[slot]='';
      else if(go.startsWith('pick:')){
        const a=p.awards[Number(go.slice(5))],was=draft.pins.indexOf(a.id);
        if(was!==-1)draft.pins[was]=draft.pins[slot];
        draft.pins[slot]=a.id;
      }else return;
      draw();tray.querySelector('[data-go="slot:'+slot+'"]').focus({preventScroll:true});
    };
  }
  function publicCard(box,name,runs,v,awards){
    const mount=box.shadowRoot||box.attachShadow({mode:'open'});
    const data={...v,name,runs,awards,visitor:true,art:v.localCard?v.art:'Clappy',
      favorite:v.localCard||runs.some(r=>Array.isArray(r.tr)&&r.tr.includes(v.favorite))?v.favorite:'',
      pins:v.localCard?v.pins:v.picks??awards.slice(0,3).map(a=>a.id)};
    mount.innerHTML='<style>'+css+'</style>'+card(data);
    const controls=mount.querySelectorAll('.profile,.rankings,.reel');
    for(const section of controls)section.onclick=e=>{
      const [key,n]=(e.target.closest('[data-go]')?.dataset.go||'').split(':');
      if(key==='trial')return startTrial(data,n,e.target.closest('[data-go]'));
      if(key==='target'){
        const status=mount.querySelector('.challenge [role=status]');
        const run=runs[n];
        if(!run||!bdToggleTarget(run.id)){
          status.textContent='Run unavailable. Refresh the leaderboard.';
          return;
        }
        boardPlace=null; // rebuild the board on return so its target matches
        e.target.closest('[data-go]').textContent=targetLabel(run);
        status.textContent=BD.beat?'Target set · Fly a 2:00 session on '+lbMapTitle(run.m):'Target cleared';
        return;
      }
      if(key==='rank'){
        const {map,tab,id,day}=e.target.closest('[data-go]').dataset;
        if(!Object.hasOwn(S.MAPS,map)||!['week','month','all','event'].includes(tab))return;
        boardPlace=null;
        BD.pilot=null;BD.tab=tab;BD.sheet=BD.mapOpen=BD.more=false;
        LB.view=map;LB.open=null;
        if(!LB.from)LB.from='menu';
        show('#lbScreen');lbRender();
        $('#lbPanel').scrollTop=0;
        lbPick(id,day);
        $('#lbPanel .cbR.open')?.scrollIntoView({block:'nearest'});
        return;
      }
      if(key==='watch')return watch(runs[n]);
      if(key==='pin'||key==='trophy')viewAward(data,key+':'+n);
      if(key==='copy')copyRates(data.rates,e.target.closest('[data-go]'));
      if(key==='compare')compareRates(data,mount);
    };
  }
  function open(from){
    directory=null;
    origin=from==='#lbScreen'&&LB.from!=='pilot'?'#lbScreen':'#mainMenu';
    focus='edit';excursion='';
    show('#pilotRoom');room.scrollTop=0;render();
    const id=++epoch;
    Promise.all([bdLoad(),LB.runs?null:lbLoad(lbToday())]).then(()=>{
      if(id===epoch&&visible('#pilotRoom')&&!root.querySelector('dialog[open]')){
        focus=root.activeElement?.dataset.go||focus;render();
      }
    });
  }
  function leave(home=false){
    ++epoch;excursion='';
    if(!home&&origin==='#lbScreen'){
      show('#lbScreen');restoreBoard();return;
    }
    show('#mainMenu');homeRender();$('#mtBtn').focus({preventScroll:true});
  }
  function resumeCard(){
    excursion='';show('#pilotRoom');render();
  }
  function rememberBoard(){
    if(!visible('#lbScreen'))return;
    const panel=$('#lbPanel');
    boardPlace={el:document.activeElement,y:panel.scrollTop,screenY:$('#lbScreen').scrollTop,
      scrollers:[...panel.querySelectorAll('*')].filter(x=>x.scrollTop||x.scrollLeft).map(x=>[x,x.scrollTop,x.scrollLeft])};
  }
  function restoreBoard(){
    const s=boardPlace;boardPlace=null;
    if(!s)return lbRender();
    $('#lbScreen').scrollTop=s.screenY;$('#lbPanel').scrollTop=s.y;
    for(const [x,y,left] of s.scrollers){x.scrollTop=y;x.scrollLeft=left}
    if(s.el?.isConnected)s.el.focus({preventScroll:true});
  }
  function returnFrom(button){
    if(!excursion||!button.closest(excursion))return false;
    resumeCard();return true;
  }
  function returnFromBoard(){
    LB.from='menu';resumeCard();
  }
  function openEditor(){resumeCard();editor(localChoices())}
  function replayLink(){
    const self=visible('#pilotRoom');
    if(!self&&!visible('#pilotScreen'))return null;
    return {self,name:self?'':BD.pilot,board:(self?origin:BD.pilotFrom)==='#lbScreen',
      via:LB.from==='pilot',tab:BD.tab,view:LB.view};
  }
  function afterReplay(link){
    if(!link||(!link.self&&!link.name))return false;
    LB.open=null;LB.from=link.via?'pilot':'menu';
    if(BD_TABS.some(([k])=>k===link.tab))BD.tab=link.tab;
    if(Object.hasOwn(S.MAPS,link.view))LB.view=link.view;
    if(link.board){show('#lbScreen');lbRender()}
    else show('#mainMenu');
    if(link.self)open(link.board?'#lbScreen':'#mainMenu');
    else bdPilotOpen(link.name);
    return true;
  }
  async function watch(run){
    if(!run)return;
    await lbPlay(run.id,run.m,run.d);
    if(LB.open?.id!==run.id||!LB.open.error)return;
    const status=visible('#pilotRoom')?root.querySelector('main .hint'):$('#psPublic')?.shadowRoot?.querySelector('.sc .row');
    if(status)status.textContent=LB.open.error;
  }
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-pilotreturn]'))resumeCard();
  });
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||document.querySelector('dialog[open],#music.open'))return;
    const own=visible('#pilotRoom'),log=visible('#mtScreen')&&!MT.fromPause;
    if(!own&&!log)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat)return;
    const box=root.querySelector('dialog[open]');
    if(box)box.close();
    else if(log)resumeCard();
    else leave();
  },true);
  return {open,endTrial,openEditor,returnFrom,rememberBoard,restoreBoard,returnFromBoard,publicCard,replayLink,afterReplay,backToDirectory,leave,buildPicture:portrait};
})();
