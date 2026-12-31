// One shell for menu screens. Flight, editors, replays and pause keep their own input handlers.
var flightDeck = (() => {
  const icons={fly:'M22 2 9 15M22 2l-7 20-6-7-7-6z',tool:'M14 5a5.5 5.5 0 0 0-2 6L3 19l2 2 8-8a6 6 0 0 0 8-7l-4 4-3-3 4-4q-2-1-4 2Z',school:'m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',cup:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H2q0 7 6 7M17 5h5q0 7-6 7M12 15v6m-5 0h10',user:'M5 21a7 7 0 0 1 14 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',review:'M2 5h20v14H2zM10 9l5 3-5 3z',camera:'M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',settings:'M2 6h5m4 0h11M2 12h12m4 0h4M2 18h4m4 0h12M7 4h4v4H7zM14 10h4v4h-4zM6 16h4v4H6z',back:'M20 12H4m7-7-7 7 7 7',go:'M4 12h16m-7-7 7 7-7 7',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',star:'m12 2 3 6.6 7 .8-5.1 5 1.3 7.1L12 18l-6.2 3.5 1.3-7.1-5.1-5 7-.8z',infinity:'M12 12C4 0-2 16 6 17 12 18 14 3 20 8S18 23 12 12Z',radio:'M5 6h14l3 14H2zM7 6 4 2M17 6l3-4M6 12h4m-2-2v4m6-2h4m-2-2v4',music:'M8 17V5l12-2v12M8 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',play:'M6 3v18l14-9z',x:'M5 5l14 14m0-14L5 19',undo:'M4 4v6h6M4 10a8.2 8.2 0 1 1 1 7',flag:'M4 22V3q5-3 9 0t8 0v11q-5 3-9 0t-8 0',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',check:'M3 12l6 6L21 5',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',dots:'M4 11h1v1H4zM12 11h1v1h-1zM20 11h1v1h-1z'}
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
  const button=(action,label,cl='')=>'<button type="button" class="'+cl+'" data-deck="'+esc(action)+'">'+label+'</button>';
  const el=(tag,id,parent=document.body)=>{
    const node=document.createElement(tag);node.id=id;parent.append(node);return node;
  };
  const routes=[['fly','fly','Fly'],['garage','tool','Garage'],['training','school','Training'],['board','cup','Leaderboards'],['review','review','Review hub'],['settings','settings','Settings']];
  const top=el('nav','fdNav'),foot=el('footer','fdFoot'),fly=el('div','fdFly',$('#mainMenu')),modal=el('dialog','fdDialog');
  const sections=[['camera','Camera'],['controls','Controls'],['sound','Sound'],['graphics','Graphics'],['osd','OSD'],['hud','HUD'],['perf','Performance'],['pilot','Privacy']];
  const tabs=el('nav','fdSections');
  const pilot=$('#mtBtn');
  const training=$('#menuTraining');
  training.insertAdjacentHTML('afterbegin','<h2>Flight <span>training</span></h2>');
  const practice=el('div','fdPractice',training);
  const daily=el('div','fdDaily',training);
  training.querySelector('[data-act=school]').firstChild.textContent='Flight school';
  const active=id=>!$(id).classList.contains('hide');
  let settingsMode=false;
  top.setAttribute('aria-label','Main navigation');
  top.innerHTML=button('fly','OP<span>W</span>','fdLogo')+routes.map(([k,i,t])=>button(k,icon(i)+t)).join('');
  top.append(pilot);
  tabs.setAttribute('aria-label','Settings sections');
  foot.innerHTML=button('controls',icon('radio')+'<span></span>')+button('music',icon('music')+'8BiT Radio')+
    button('tools',icon('grid')+'Tools')+button('news','News & stats')+button('event','Weekly event')+
    '<span id="fdHints"><kbd>M</kbd> Maps　<kbd>C</kbd> Camera</span>'+button('back','<kbd>Esc</kbd> Back');
  const launch=$('#desk .fly').cloneNode(true);
  fly.innerHTML='<div class="fdScene"><div class="fdHero"><small></small><h1></h1><div class="fdStats"></div></div>'+
    '<div class="fdPicker">'+button('prev',icon('left'))+button('maps',icon('grid')+'All maps')+button('next',icon('right'))+'</div></div>'+
    '<div class="fdDock"><section id="fdSetup"></section><section id="fdWeek"></section><section id="fdRanks"></section></div>';
  // Keep the original launch controls and keyboard shortcuts wired to the same flight paths.
  fly.querySelector('.fdHero').append(launch);
  for(const [k,name] of [['prev','Previous map'],['next','Next map']])fly.querySelector('[data-deck="'+k+'"]').setAttribute('aria-label',name);
  const pad=n=>String(n).padStart(2,'0');
  // Match the weekly event board. The selected map only scopes the hero's map rank.
  function weeklyBoard(ev,entries,me){
    const title=button('event',icon('cup')+'<span>Weekly leaderboard</span>'+icon('go'),'fdLink');
    const mine=entries.findIndex(x=>homeIsMe(x.c,me));
    const event=ev?'<div class="fdEvent"><strong>'+esc(ev.map?lbMapTitle(ev.map):ev.name)+'</strong>'+
      (mine>=3?'<b>You #'+(mine+1)+'</b>':'')+'<time>'+esc(bdEventLeft(ev))+'</time></div>':'';
    const rows=entries.slice(0,3).map(({c,v},i)=>
      '<button class="fdLine'+(i===mine?' fdMe':'')+'" data-pfname="'+esc(c.n)+'">'+
      '<b>'+pad(i+1)+'</b><span>'+esc(c.n)+'</span><em>'+esc(bdEventVal(ev,v))+'</em></button>').join('');
    const empty=!lbBase()?'Online standings unavailable':!ev?'No event scheduled':
      BD.msg?'Could not refresh standings':!BD.data?'Loading standings…':'Be the first to enter this week';
    return title+event+(rows||'<p role="status">'+esc(empty)+'</p>');
  }
  function home(){
    const m=deskPreview??MAP_ID,custom=deskPreview===null&&(MY_MAP||COMM_MAP);
    const name=$('#menuMap').textContent.trim(),words=name.split(/\s+/),last=words.pop();
    const scene=fly.querySelector('.fdScene');
    const thumb=custom?MY_MAP?.thumb:window.PW_MAPTHUMBS?.[m];
    scene.style.backgroundImage=thumb?'url("'+thumb+'")':'';
    const title=scene.querySelector('h1');
    title.innerHTML=(words.length?esc(words.join(' '))+'<br>':'')+'<span>'+esc(last)+'</span>';
    title.style.setProperty('--chars',Math.max(6,words.join(' ').length,last.length));
    scene.querySelector('.fdHero>small').innerHTML='<i></i> Freestyle <em>//</em> Map '+esc($('#serial').textContent);
    const best=custom?null:homeBestOn(m),ranks=custom?[]:bdBest(m,bdPeriod('week')),me=homeMe();
    const place=ranks.findIndex(c=>homeIsMe(c,me));
    const mapRank=custom?'':'<div>'+button('weekly',icon('cup')+'<span>Map rank · week<b>'+(place<0?'—':'#'+(place+1))+'</b></span>','fdMapRank')+'</div>';
    scene.querySelector('.fdStats').innerHTML='<div>'+icon('flag')+'<span>Personal best<b>'+(best?homeN(best.s):'—')+'</b></span></div>'+mapRank;
    const frame=S.PARTS.frames[spec.frame],label=frame.name.replace(/ frame$/i,'');
    const fitted=garSetupNow(''),set=fitted&&garSetups().find(s=>garSetupSig(s)===garSetupSig(fitted));
    const shot=pilotRoom.buildPicture(spec);
    $('#fdSetup').innerHTML=button('garage',(shot?'<img alt="" src="'+shot+'">':'')+
      '<span><small>Active setup</small><strong>'+esc(set?.name||label)+'</strong>'+esc(label)+' · '+esc(frame.size)+' mm · '+esc(frame.cells||1)+'S</span>'+icon('right'),'fdRig')+
      button('camera',icon('camera')+'Camera <b>'+tune.camTilt+'° / '+tune.camFov+'°</b>');
    $('#fdWeek').innerHTML=button('tricks','Tricks of the week'+icon('go'),'fdLink')+
      totwNow().tricks.map((t,i)=>button('trick:'+i,'<b>★</b><span>'+esc(t)+'</span><em>'+[2,2,1.5][i]+'×</em>','fdLine')).join('');
    const ev=bdEventNow();
    $('#fdRanks').innerHTML=weeklyBoard(ev,ev&&BD.data?S.eventStandings(ev,bdCards()):[],me);
    const art=$('#deskArt');
    if(ART.clappy){art.hidden=false;art.src=ART.clappy.src}
    $('#fdFoot [data-deck=controls] span').textContent=$('#deskInput').textContent.split(' ·')[0];
  }
  function resetHome(){
    $('#desk').classList.remove('hide');
    for(const sub of document.querySelectorAll('#mainMenu .menuSub'))sub.classList.add('hide');
  }
  function settings(tab){
    settingsMode=true;
    if(tab==='camera')openGarage('camera');
    else if(tab==='controls')openControls();
    else {OPT.tab=tab;OPT.q='';store.set('optTab',tab);openOptions()}
    sync();
  }
  function sync(){
    const shown=document.querySelector('.screen:not(.hide)')?.id;
    const key=mode!=='menu'?'':({mainMenu:active('#menuTraining')?'training':'fly',pilotRoom:'pilot',pilotScreen:'pilot',mapScreen:'fly',hubScreen:'review',lbScreen:'board',garage:'garage',controls:'settings',optionsScreen:'settings',tricksScreen:'training',rulesScreen:'training',toolsScreen:'fly'})[shown]||'';
    const isSettings=key==='settings'||(key==='garage'&&settingsMode);
    if(key!=='garage'&&key!=='settings')settingsMode=false;
    if(!key&&garageTestPage==='camera')settingsMode=document.body.dataset.fd==='settings';
    document.body.dataset.fd=isSettings?'settings':key;
    const atHome=shown==='mainMenu'&&active('#desk')&&!!key;
    fly.hidden=!atHome;
    top.hidden=!key;foot.hidden=!key||shown==='garage';tabs.hidden=!isSettings;
    document.body.classList.toggle('fdBench',key==='garage'&&$('#garage').classList.contains('bench'));
    if(!key)return;
    const current=isSettings?'settings':key;
    for(const b of top.querySelectorAll('button'))b.setAttribute('aria-current',!b.classList.contains('fdLogo')&&(b===pilot?'pilot':b.dataset.deck)===current?'page':'false');
    if(shown==='mainMenu'&&key==='training'){
      const map=deskPreview??MAP_ID;
      training.style.setProperty('--school-img','url("'+(window.PW_MAPTHUMBS?.[map]||'')+'")');
      practice.innerHTML='THIS WEEK’S TRICKS '+totwNow().tricks.map((t,i)=>button('trick:'+i,esc(t)+' ↗')).join('');
      const set=deskPreview===null?kwadFor(MAP_ID,world):kwadFor(map);
      daily.hidden=!set||(!deskPreview&&(MY_MAP||COMM_MAP));
      if(!daily.hidden)daily.innerHTML='<strong>Daily K.W.A.D. · '+esc(lbMapTitle(map))+'</strong>'+
        ['K','W','A','D'].map(letter=>{
          const item=set[letter];
          return '<span><b>'+letter+'</b> '+esc(item.trick||item)+(item.obj?'<small>'+esc(item.obj)+'</small>':'')+'</span>';
        }).join('')+button('daily','Free fly ↗');
    }
    $('#fdHints').hidden=!atHome;
    foot.querySelector('[data-deck=back]').hidden=atHome;
    if(isSettings){
      const k=shown==='garage'?'camera':shown==='controls'?'controls':OPT.tab;
      tabs.innerHTML=sections.concat(nameOwner()?[['owner','Owner']]:[]).map(([t,label])=>button('section:'+t,label,t===k?'selected':'')).join('');
      tabs.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    if(atHome)home();
  }
  function popup(title,html){
    modal.innerHTML='<div class="fdBar"><h2>'+title+'</h2>'+button('close','Close ×')+'</div>'+html;
    modal.setAttribute('aria-label',title);
    modal.showModal();
  }
  function maps(){
    const maps=deskMaps(),id=deskPreview??(MY_MAP||COMM_MAP?null:MAP_ID);
    popup('Choose a map','<div class="fdGrid">'+maps.map((m,i)=>{
      const pic=m.id?window.PW_MAPTHUMBS?.[m.id]:MY_MAP?.thumb;
      return button('pick:'+i,(pic?'<img alt="" src="'+esc(pic)+'">':'')+'<span>'+esc(m.id?lbMapTitle(m.id):m.title)+'</span>',m.id===id?'selected':'');
    }).join('')+'</div>'+button('library','My maps & community '+icon('go')));
  }
  function back(){
    const screen=document.querySelector('.screen:not(.hide)');
    if(active('#pilotRoom'))return pilotRoom.leave();
    if(garageView())return activeBench.backFromBench();
    if(active('#mainMenu')){resetHome();sync();return}
    const b=screen?.querySelector('[data-bdpback],[data-act=optclose],[data-act=back],[data-lb=close],[data-hub=close],[data-act=menu]');
    if(b)b.click();else navigate('fly');
  }
  function navigate(a){
    const [k,n]=a.split(':');
    if(modal.open)modal.close();
    if(k==='close')return;
    if(k==='daily'){resetHome();sync();$('#desk [data-act=free]').click();return}
    if(k==='back')return back();
    if(k==='prev'||k==='next')return deskStep(k==='prev'?-1:1);
    if(k==='maps')return maps();
    if(k==='pick'){const map=deskMaps()[+n];deskPreview=map.id===MAP_ID&&!MY_MAP&&!COMM_MAP?null:map.id;pilotDeskRender();return}
    if(k==='music')return music.open(true,'radio');
    if(k==='tools')return popup('Tools & events','<div class="fdTools">'+button('library','My maps & community')+button('event','Weekly event')+button('news','News & stats')+button('blackbox','Blackbox replay')+(raceOk()?button('race','RaceGOW'):'')+(ghMenus()?button('labs','Editors & labs'):'')+'</div>');
    if(active('#controls')){garageControlsReturn=null;clearInterval(ctlTimer)}
    if(!['trick','tricks'].includes(k))resetHome();
    if(k==='section'||k==='settings')return settings(n||'camera');
    settingsMode=false;
    if(k==='fly'||k==='training'||k==='news'){
      resetHome();show('#mainMenu');
      if(k!=='fly')$('#desk [data-act='+(k==='training'?'training':'bulletin')+']').click();
    }else if(k==='garage'||k==='camera')openGarage(k==='camera'?'camera':'build');
    else if(k==='board'||k==='weekly'||k==='event'){
      if(k!=='board')BD.tab=k==='weekly'?'week':'event';
      lbOpen('menu');
    }else if(k==='review')$('#hubBtn').click();
    else if(k==='controls')settings('controls');
    else if(k==='library')openMaps();
    else if(k==='blackbox')show('#bbScreen');
    else if(k==='race'||k==='labs')$('#desk [data-act='+(k==='race'?'race':'tools')+']')?.click();
    else if(k==='trick'||k==='tricks'){
      openTricks();$('#tSearch').value=k==='trick'?totwNow().tricks[+n]||'':'';trickFilter();
    }
    sync();
  }
  for(const parent of [top,foot,fly,modal,tabs,practice,daily])parent.addEventListener('click',e=>{
    const item=e.target.closest('[data-deck]');
    if(item)navigate(item.dataset.deck);
  });
  document.addEventListener('click',e=>{
    if(e.target.closest('[data-act=training],[data-act=settingsBack],[data-act=bulletin],[data-opttab]'))queueMicrotask(sync);
  });
  document.addEventListener('keydown',e=>{
    if(mode!=='menu'||e.repeat||e.ctrlKey||e.metaKey||e.altKey||e.defaultPrevented||e.target.closest('input,textarea,select,[contenteditable]')||
      document.querySelector('dialog[open],#music.open,#pilotModal:not(.hide),#procModal:not(.hide),#fbModal:not(.hide)'))return;
    if(!fly.hidden&&['KeyM','KeyC'].includes(e.code)){
      e.preventDefault();navigate(e.code==='KeyM'?'maps':'camera');
    }else if(e.key==='Escape'&&['#optionsScreen','#controls','#rulesScreen','#toolsScreen'].some(active)){e.preventDefault();back()}
  });
  queueMicrotask(sync);
  return {home,sync,settings};
})();
