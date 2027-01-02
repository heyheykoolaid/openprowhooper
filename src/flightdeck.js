// One shell for menu screens. Flight, editors, replays and pause keep their own input handlers.
var flightDeck = (() => {
  const icons={fly:'M22 2 9 15M22 2l-7 20-6-7-7-6z',tool:'M14 5a5.5 5.5 0 0 0-2 6L3 19l2 2 8-8a6 6 0 0 0 8-7l-4 4-3-3 4-4q-2-1-4 2Z',school:'m2 9 10-5 10 5-10 5zM6 12v5q6 5 12 0v-5M22 9v7',cup:'M7 3h10v7a5 5 0 0 1-10 0zM7 5H2q0 7 6 7M17 5h5q0 7-6 7M12 15v6m-5 0h10',user:'M5 21a7 7 0 0 1 14 0M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0',review:'M2 5h20v14H2zM10 9l5 3-5 3z',settings:'M2 6h5m4 0h11M2 12h12m4 0h4M2 18h4m4 0h12M7 4h4v4H7zM14 10h4v4h-4zM6 16h4v4H6z',back:'M20 12H4m7-7-7 7 7 7',go:'M4 12h16m-7-7 7 7-7 7',left:'m15 5-7 7 7 7',right:'m9 5 7 7-7 7',map:'M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2zM9 3v15m6-12v15',star:'m12 2 3 6.6 7 .8-5.1 5 1.3 7.1L12 18l-6.2 3.5 1.3-7.1-5.1-5 7-.8z',infinity:'M12 12C4 0-2 16 6 17 12 18 14 3 20 8S18 23 12 12Z',radio:'M5 6h14l3 14H2zM7 6 4 2M17 6l3-4M6 12h4m-2-2v4m6-2h4m-2-2v4',music:'M8 17V5l12-2v12M8 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M20 15a3 3 0 1 1-6 0 3 3 0 1 1 6 0',play:'M6 3v18l14-9z',x:'M5 5l14 14m0-14L5 19',undo:'M4 4v6h6M4 10a8.2 8.2 0 1 1 1 7',flag:'M4 22V3q5-3 9 0t8 0v11q-5 3-9 0t-8 0',save:'M4 3h13l4 4v14H3V3zM8 3v6h8V3M7 21v-8h10v8',check:'M3 12l6 6L21 5',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',dots:'M4 11h1v1H4zM12 11h1v1h-1zM20 11h1v1h-1z'}
  icons.news='M5 3h16v16a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8h2m0-5v16a2 2 0 0 1-2 2M9 7h8M9 11h8M9 15h5';
  icons.track='M5 21V4m0 1c5-5 9 4 15-1v10c-6 5-10-4-15 1';
  const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+icons[k]+'"/></svg>';
  const button=(action,label,cl='')=>'<button type="button" class="'+cl+'" data-deck="'+esc(action)+'">'+label+'</button>';
  const el=(tag,id,parent=document.body)=>{
    const node=document.createElement(tag);node.id=id;parent.append(node);return node;
  };
  const routes=[['fly','fly','Fly'],['garage','tool','Garage'],['training','school','Training'],['board','cup','Leaderboards'],['review','review','Review'],['tools','grid','Tools'],['settings','settings','Settings']];
  const top=el('nav','fdNav'),foot=el('footer','fdFoot'),fly=el('div','fdFly',$('#mainMenu')),modal=el('dialog','fdDialog');
  const sections=settingsTabs();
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
  foot.innerHTML=button('controls',icon('radio')+'<span></span>')+button('music',icon('music')+'<span>8BiT Radio</span>')+
    button('news',icon('news')+'<span>What’s New</span>')+
    button('back','<kbd>Esc</kbd> Back');
  foot.querySelector('[data-deck=music]').setAttribute('aria-label','8BiT Radio');
  const newsButton=foot.querySelector('[data-deck=news]');
  function updateNewsBadge(){
    const unread=hasUnreadUpdates();
    newsButton.classList.toggle('unread',unread);
    newsButton.setAttribute('aria-label',unread?'What’s New, unread updates':'What’s New');
    newsButton.title=newsButton.getAttribute('aria-label');
  }
  updateNewsBadge();
  const launch=$('#desk .fly').cloneNode(true);
  fly.innerHTML='<div class="fdScene"><div class="fdHero"><small></small><h1></h1><div class="fdStats"></div></div>'+
    '<div class="fdPicker">'+button('prev',icon('left'))+button('maps',icon('grid')+'All maps')+button('next',icon('right'))+'</div></div>'+
    '<div class="fdDock"><section id="fdSetup"></section><section id="fdWeek"></section><section id="fdRanks"></section></div>';
  // Keep the original launch controls and keyboard shortcuts wired to the same flight paths.
  const canRace=()=>RACEGOW_ON && raceOk();
  launch.insertAdjacentHTML('beforeend',button('race',icon('track')+'RaceGOW'));
  const raceButton=launch.querySelector('[data-deck=race]');
  const labEnabled=typeof LAB_ENABLED!=='undefined' && LAB_ENABLED;
  if(labEnabled)launch.insertAdjacentHTML('beforeend','<button id="flEnter" type="button">Flight Lab</button>');
  raceButton.hidden=true;
  const championSlot=labEnabled?el('div','fdChampion',fly.querySelector('.fdDock')):null;
  fly.querySelector('.fdHero').append(launch);
  for(const trigger of [top.querySelector('[data-deck=tools]'),fly.querySelector('[data-deck=maps]')]){
    trigger.setAttribute('aria-haspopup','dialog');
    trigger.setAttribute('aria-controls','fdDialog');
  }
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
  // Board refreshes should leave unchanged controls (and their focus) alone.
  const rendered=new WeakMap();
  function paint(node,html){
    if(rendered.get(node)===html)return;
    rendered.set(node,html);
    node.innerHTML=html;
  }
  // One cached illustration. The pilot's actual setup stays in its own card.
  let goldRig;
  function crownArt(){
    goldRig??=pilotRoom.buildPicture({...S.PRESETS['Air65 Racing'],
      look:{frame:'#282432',canopy:'#ffbc13',props:'#fd9c12',clear:false}});
    return '<span class="fdGoldRig" aria-hidden="true">'+
      (goldRig?'<img src="'+goldRig+'" alt="">':'')+
      '<img class="fdGoldHat" src="'+weeklyCrownThumb+'" alt=""></span>';
  }
  function championCard(details=false){
    const board=flightLab?.pilot?.champion,week=board?.weekly;
    if(week?.status!=='ranked')return '';
    const winner=week.podium[0],mine=!!board.gear(spec).crownUntil;
    const pilot=esc(winner.name);
    if(!details)return button('champion',crownArt()+
      '<span class="fdChampName"><small>Weekly champion</small><strong>'+pilot+'</strong>'+
      '<span>'+(mine?'You won the crown!':'Last week’s winner')+'</span></span>'+icon('right'),'fdGold');
    return '<div class="fdChampDetail">'+crownArt()+'<div><small>Last week · '+esc(week.event)+'</small>'+
      '<strong>'+pilot+'</strong><b>'+esc(Number(winner.value).toLocaleString())+' '+esc(week.unit)+'</b>'+
      '<p>'+(mine?'You can wear the crown until Monday at 00:00 UTC.':'Win this week’s challenge to wear the crown next week.')+'</p>'+
      button('hats',mine?'Equip in Garage':'Preview in Garage')+button('event','Weekly leaderboard')+'</div></div>';
  }
  let lastThumb;
  function home(){
    raceButton.hidden=!canRace();
    const m=deskPreview??MAP_ID,custom=deskPreview===null&&(MY_MAP||COMM_MAP);
    const name=$('#menuMap').textContent.trim(),words=name.split(/\s+/),last=words.pop();
    const scene=fly.querySelector('.fdScene');
    const thumb=custom?MY_MAP?.thumb:window.PW_MAPTHUMBS?.[m];
    if(thumb!==lastThumb){
      lastThumb=thumb;
      scene.style.backgroundImage=thumb?'url("'+thumb+'")':'';
    }
    const title=scene.querySelector('h1');
    paint(title,(words.length?esc(words.join(' '))+'<br>':'')+'<span>'+esc(last)+'</span>');
    title.style.setProperty('--chars',Math.max(6,words.join(' ').length,last.length));
    paint(scene.querySelector('.fdHero>small'),'<i></i> Freestyle <em>//</em> Map '+esc($('#serial').textContent));
    const best=custom?null:homeBestOn(m),ranks=custom?[]:bdBest(m,bdPeriod('week')),me=homeMe();
    const place=ranks.findIndex(c=>homeIsMe(c,me));
    const mapRank=custom?'':'<div>'+button('weekly',icon('cup')+'<span>Map rank · week<b>'+(place<0?'—':'#'+(place+1))+'</b></span>','fdMapRank')+'</div>';
    paint(scene.querySelector('.fdStats'),'<div>'+icon('flag')+'<span>Personal best<b>'+(best?homeN(best.s):'—')+'</b></span></div>'+mapRank);
    const frame=S.PARTS.frames[spec.frame],label=frame.name.replace(/ frame$/i,'');
    const fitted=garSetupNow(''),set=fitted&&garSetups().find(s=>garSetupSig(s)===garSetupSig(fitted));
    const shot=pilotRoom.buildPicture(spec,labEnabled?flightLab?.pilot?.forBuild(spec):undefined);
    paint($('#fdSetup'),button('garage',(shot?'<img alt="" src="'+shot+'">':'')+
      '<span><small>Active setup</small><strong>'+esc(set?.name||label)+'</strong>'+esc(label)+' · '+esc(frame.size)+' mm · '+esc(frame.cells||1)+'S</span>'+icon('right'),'fdRig'));
    paint($('#fdWeek'),button('tricks','Tricks of the week'+icon('go'),'fdLink')+
      totwNow().tricks.map((t,i)=>button('trick:'+i,'<b>★</b><span>'+esc(t)+'</span><em>'+[2,2,1.5][i]+'×</em>','fdLine')).join(''));
    const ev=bdEventNow();
    paint($('#fdRanks'),weeklyBoard(ev,ev&&BD.data?S.eventStandings(ev,bdCards()):[],me));
    if(championSlot){
      const card=championCard();
      if(modal.open&&modal.querySelector('.fdChampDetail')&&rendered.get(championSlot)!==card)modal.close();
      paint(championSlot,card);
    }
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
    resetSticks();
    const shown=document.querySelector('.screen:not(.hide)')?.id;
    const key=mode!=='menu'?'':({mainMenu:active('#menuTraining')?'training':'fly',pilotRoom:'pilot',pilotScreen:'pilot',mapScreen:'fly',hubScreen:'review',lbScreen:'board',garage:'garage',controls:'settings',optionsScreen:'settings',tricksScreen:'training',rulesScreen:'training',toolsScreen:'tools'})[shown]||'';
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
      paint(practice,'THIS WEEK’S TRICKS '+totwNow().tricks.map((t,i)=>button('trick:'+i,esc(t)+' ↗')).join(''));
      const set=deskPreview===null?kwadFor(MAP_ID,world):kwadFor(map);
      daily.hidden=!set||(!deskPreview&&(MY_MAP||COMM_MAP));
      if(!daily.hidden)paint(daily,'<strong>Daily K.W.A.D. · '+esc(lbMapTitle(map))+'</strong>'+
        ['K','W','A','D'].map(letter=>{
          const item=set[letter];
          return '<span><b>'+letter+'</b> '+esc(item.trick||item)+(item.obj?'<small>'+esc(item.obj)+'</small>':'')+'</span>';
        }).join('')+button('daily','Free fly ↗'));
    }
    foot.querySelector('[data-deck=back]').hidden=atHome;
    if(isSettings){
      const k=shown==='garage'?'camera':shown==='controls'?'controls':OPT.tab;
      paint(tabs,sections.concat(nameOwner()?[['owner','Owner']]:[]).map(([t,label])=>button('section:'+t,label,t===k?'selected':'')).join(''));
      tabs.querySelector('.selected')?.setAttribute('aria-current','page');
      tabs.querySelector('.selected')?.scrollIntoView({block:'nearest',inline:'nearest'});
    }
    if(atHome)home();
  }
  function popup(title,html){
    modal.innerHTML='<div class="fdBar"><h2>'+title+'</h2>'+button('close','Close ×')+'</div>'+html;
    modal.setAttribute('aria-label',title);
    modal.showModal();
    (modal.querySelector('.selected') || modal.querySelector('.fdTools button, .fdGrid button'))?.focus();
  }
  // Small screen-printed illustrations, rendered only while Tools is open.
  const toolArt={
    library:`<path fill="#ffca53" d="M4 12 17 7l14 5 13-5v29l-13 5-14-5-13 5Z"/>
      <path fill="#ffe5ac" d="M17 7v29l14 5V12Z"/><path d="m8 31 6-7 8 3 6-6" stroke-dasharray="3 4"/>
      <path fill="#ff673f" d="M33 26s-8-8-8-13a8 8 0 1 1 16 0c0 5-8 13-8 13Z"/><circle cx="33" cy="13" r="3" fill="#fff6d8"/>`,
    editor:`<path fill="#77dcf2" d="m4 20 16-9 17 9v15l-17 9-16-9Z"/><path fill="#3298bb" d="m20 29 17-9v15l-17 9Z"/>
      <path d="m4 20 16 9v15M12 16l16 9m-15 0 15-9"/><path fill="#ffcf50" d="m18 20 17-17 9 9-17 17-12 3Z"/>
      <path fill="#ff8051" d="m31 7 4-4 9 9-4 4Z"/><path fill="#fff3cf" d="m18 20 9 9-12 3Z"/>`,
    blackbox:`<rect x="3" y="8" width="42" height="32" rx="5" fill="#ff7349"/><rect x="7" y="12" width="34" height="19" rx="2" fill="#242532"/>
      <path stroke="#efffc1" d="M10 23h5l3-7 5 11 4-7 3 3h8"/><path d="M9 35h8"/><path fill="#fff2cc" d="M29 26v19l15-10Z"/>`,
    logs:`<path fill="#e9e5ca" d="M13 3h22v13H13Z"/><path d="M19 8v3m10-3v3"/>
      <rect x="8" y="15" width="32" height="29" rx="5" fill="#b1e874"/><path d="M24 20v13m-6-6 6 6 6-6M16 38h16"/>`,
    track:`<path fill="#ff613a" d="M4 42V18a20 15 0 0 1 40 0v24h-8V19a12 9 0 0 0-24 0v23Z"/>
      <path fill="#fff6db" d="M4 25h8v8H4zm32 0h8v8h-8zM19 4h10v7H19z"/><path fill="#efee68" d="m24 16 9 12h-6v13h-6V28h-6Z"/>`,
    labs:`<path fill="#e7eaf8" d="M16 5h16v5h-3v8l14 21-3 4H8l-3-4 14-21v-8h-3Z"/>
      <path fill="#b79aff" d="M13 27q5-6 11-1t10 0l9 13-3 4H8l-3-4Z"/><circle fill="#fff" cx="19" cy="34" r="3"/>
      <path d="M36 7v10m-5-5h10M10 13v6m-3-3h6"/>`
  };
  function toolIllustration(key){
    return '<svg class="fdIllustration" aria-hidden="true" viewBox="0 0 48 48">'+toolArt[key]+'</svg>';
  }
  function toolsMenu(){
    const entries=[
      ['library','My maps & community','Fly saved maps or browse shared builds.'],
      ['editor','Map editor','Start with a blank lot or remix a map.'],
      ['blackbox','Blackbox replay','Watch a flight from a Betaflight log.'],
      ['logs','Download logs','Copy Blackbox logs from your quad over USB.']
    ];
    if(canRace())entries.push(['track','Track editor','Choose a venue and build a RaceGOW track.']);
    if(ghMenus())entries.push(['labs','Experimental labs','Pilot warm-up, calibration and video review.']);
    popup('Tools','<div class="fdTools">'+entries.map(([key,title,detail])=>
      button(key,toolIllustration(key)+'<span>'+title+'<small>'+detail+'</small></span>'+icon('right'))
    ).join('')+'</div>');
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
    if(active('#mainMenu')){
      const wasNews=active('#menuBulletin');
      resetHome();sync();
      if(wasNews)newsButton.focus();
      return;
    }
    const b=screen?.querySelector('[data-bdpback],[data-act=optclose],[data-act=back],[data-lb=close],[data-hub=close],[data-act=menu]');
    if(b)b.click();else navigate('fly');
  }
  function navigate(a){
    const [k,n]=a.split(':');
    if(modal.open)modal.close();
    if(k==='close')return;
    if(k==='champion'){
      const details=labEnabled&&championCard(true);
      if(details)popup('Weekly champion',details);
      return;
    }
    if(k==='daily'){resetHome();sync();$('#desk [data-act=free]').click();return}
    if(k==='back')return back();
    if(k==='prev'||k==='next')return deskStep(k==='prev'?-1:1);
    if(k==='maps')return maps();
    if(k==='pick'){const map=deskMaps()[+n];deskPreview=map.id===MAP_ID&&!MY_MAP&&!COMM_MAP?null:map.id;pilotDeskRender();return}
    if(k==='music')return music.open(true,'radio');
    if(k==='tools')return toolsMenu();
    if(k==='editor')return meBasePick();
    if((k==='race'||k==='track')&&!canRace())return;
    if(k==='labs'&&!ghMenus())return;
    if(active('#controls')){garageControlsReturn=null;clearInterval(ctlTimer)}
    if(!['trick','tricks'].includes(k))resetHome();
    if(k==='section'||k==='settings'){
      settings(n||'camera');
      if(k==='section')tabs.querySelector('.selected')?.focus({preventScroll:true});
      return;
    }
    settingsMode=false;
    if(k==='fly'||k==='training'||k==='news'){
      resetHome();show('#mainMenu');
      if(k!=='fly')$('#desk [data-act='+(k==='training'?'training':'bulletin')+']').click();
    }else if(k==='hats'&&labEnabled)openGarage('accessories');
    else if(k==='garage')openGarage('build');
    else if(k==='board'||k==='weekly'||k==='event'){
      if(k!=='board')BD.tab=k==='weekly'?'week':'event';
      lbOpen('menu');
    }else if(k==='review')$('#hubBtn').click();
    else if(k==='controls')settings('controls');
    else if(k==='library')openMaps();
    else if(k==='blackbox')openBBReplay();
    else if(k==='logs'){show('#bbScreen');renderBB()}
    else if(k==='race'||k==='track'){
      RGMU.route=false;
      RGMU.open=k==='track'?'build':null;
      openRaceMenu();
      if(k==='track')$('#rgNewVenue')?.focus();
    }
    else if(k==='labs')$('#desk [data-act=tools]').click();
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
    if(e.key==='Escape'&&['#optionsScreen','#controls','#rulesScreen','#toolsScreen','#bbScreen','#menuBulletin'].some(active)){e.preventDefault();back()}
  });
  // Read calibrated axes without calling getRC or changing aircraft arming state.
  let stickEnabled=store.get('menuSticks',false), lastPoll=-Infinity, ready=false, held=null, focus=null;
  function clearHold(){
    held?.button.classList.remove('fdHolding');
    held=null;
  }
  function resetSticks(){
    clearHold();
    ready=false;
    focus?.classList.remove('fdStick');
    focus=null;
  }
  function setSticks(enabled){
    resetSticks();
    stickEnabled=enabled;
    store.set('menuSticks',enabled);
  }
  document.addEventListener('pointerdown',resetSticks,true);
  document.addEventListener('keydown',resetSticks,true);
  function stickTick(now){
    if(!stickEnabled || now-lastPoll<50)return;
    if(now-lastPoll>180)resetSticks();
    lastPoll=now;
    if(inputCfg.mode!=='radio'||document.hidden||!document.hasFocus()||(!modal.open && fly.hidden)||
      document.querySelector('dialog[open]:not(#fdDialog),#music.open,#pilotModal:not(.hide),#fbModal:not(.hide),#procModal:not(.hide),#askBox:not(.hide)'))return resetSticks();
    const rc=fsSticks();
    if(!rc || !(rc.thr<=0.08))return resetSticks();
    const {roll,pitch,yaw}=rc;
    const magnitude=Math.max(Math.abs(roll),Math.abs(pitch),Math.abs(yaw));
    if(magnitude<0.25){clearHold();ready=true;return}
    if(held){
      if(held.button!==document.activeElement || !held.button.isConnected || yaw*held.sign<0.7 ||
         Math.max(Math.abs(roll),Math.abs(pitch))>0.35)return clearHold();
      if(now-held.start>=550){
        const {button,sign}=held;
        resetSticks();
        if(sign>0)button.click();
        else if(modal.open)modal.close();
      }
      return;
    }
    if(!ready || magnitude<0.75)return;
    ready=false;
    if(Math.abs(yaw)>=0.75){
      if(Math.max(Math.abs(roll),Math.abs(pitch))>0.3 || (yaw<0&&!modal.open))return;
      const target=focus || (modal.open && document.activeElement);
      if(!target || target!==document.activeElement || !target.matches('button') ||
         (modal.open ? !modal.contains(target) : ![top,fly,foot].some(root=>root.contains(target))))return;
      held={button:target,start:now,sign:Math.sign(yaw)};
      target.classList.add('fdHolding');
      return;
    }
    if(Math.abs(yaw)>0.3)return;
    const candidates=Array.from(document.querySelectorAll(modal.open?'#fdDialog button':
      '#fdNav button:not(.fdLogo),#fdFly button,#fdFoot button')).filter(b=>!b.disabled&&b.getClientRects().length);
    const current=document.activeElement;
    let next;
    if(!candidates.includes(current))next=modal.open?candidates[0]:fly.querySelector('[data-act=session]');
    else {
      const horizontal=Math.abs(roll)>Math.abs(pitch);
      const direction=Math.sign(horizontal?roll:-pitch);
      const pos=b=>{const r=b.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2]};
      const [x,y]=pos(current);
      let best=Infinity;
      for(const b of candidates){
        const [bx,by]=pos(b);
        const ahead=direction*(horizontal?bx-x:by-y);
        const across=Math.abs(horizontal?by-y:bx-x);
        if(ahead<5 || ahead+across*2>=best)continue;
        best=ahead+across*2;
        next=b;
      }
    }
    focus?.classList.remove('fdStick');
    focus=next||current;
    focus?.focus({preventScroll:true});
    focus?.classList.add('fdStick');
    focus?.scrollIntoView({block:'nearest',inline:'nearest'});
  }
  deskInputRender();
  queueMicrotask(sync);
  return {home,sync,settings,updateNewsBadge,stickTick,setSticks};
})();
