// Public display choices travel only with a posted session. Never serialize the local logbook.
const passColors = ['Nitro', 'Lagoon', 'Sunset'];
const passCache = new Map();
const passKey = () => 'showcase:' + (pilotName() || '').toLowerCase();
function passClean(v) {
  const short = x => typeof x === 'string' && x.length <= 140 ? x : '';
  return {
    color: [0,1,2].includes(v?.color) ? v.color : 0,
    picks: Array.isArray(v?.picks) ? [...new Set(v.picks.slice(0,3).map(short).filter(Boolean))] : null,
    favorite: short(v?.favorite), run: short(v?.run), frame: short(v?.frame), title: short(v?.title)
  };
}
function passDraft() { return passClean(store.get(passKey(), {})); }
function passPost() {
  const v = passDraft();
  if (v.title && !fsProg().passed[v.title]) v.title = '';
  return v;
}
function passRuns(name) {
  return bdCards().filter(c => String(c.n).toLowerCase() === name.toLowerCase())
    .sort((a,b) => String(b.d).localeCompare(String(a.d)) || (+b.at || 0) - (+a.at || 0));
}
// Trophy shapes are fixed artwork, never supplied by a pilot.
let psCupSerial = 0;
function psCup(id) {
  const i = ['race/five','race/gold5','race/tour'].indexOf(id);
  if (i < 0) return '';
  const uid = 'opwCup' + ++psCupSerial, metal = 'url(#' + uid + ')';
  const [dark,mid,light,accent] = [
    ['#613221','#e88b51','#fff0c9','#ff9956'],
    ['#865010','#ffc32b','#ffffd5','#ffda4e'],
    ['#304765','#a9cbea','#ffffff','#43f9fc']
  ][i];
  const mirror = shape => shape + '<g transform="translate(200 0) scale(-1 1)">' + shape + '</g>';
  const wing = mirror(`<path d="M92 76L8 29 18 56 74 87 22 65 34 85 78 102 40 94 54 110 90 119Z" stroke="${light}" stroke-width="1.4"/>
    <path d="M12 34L81 73 20 53Z" fill="${light}" opacity=".52"/>`);
  const handles = mirror(`<path d="M65 47H25Q25 102 81 103" fill="none" stroke="${metal}" stroke-width="10"/>
    <path d="M60 44H22Q24 85 55 96" stroke="${light}" fill="none" stroke-width="2"/>`);
  const crown = `<path d="M54 34L67 7 84 29 100 3 116 29 133 7 146 34Z"/>`;
  const star = '<path d="M100 48L108 67 129 69 113 83 118 104 100 92 82 104 87 83 71 69 92 67Z"/>';
  const rotor = mirror(`<g fill="#101c2a" stroke="${metal}" stroke-width="5"><circle cx="81" cy="57" r="17"/><circle cx="81" cy="95" r="17"/></g>
    <path d="M72 48L90 66M72 104L90 86" stroke="${accent}" stroke-width="4"/>`);
  return `<svg class="psCup" aria-hidden="true" viewBox="0 0 200 200" width="180" height="180" xmlns="http://www.w3.org/2000/svg">
    <defs><linearGradient id="${uid}"><stop stop-color="${dark}"/><stop offset=".14" stop-color="${mid}"/><stop offset=".28" stop-color="${light}"/><stop offset=".46" stop-color="${mid}"/><stop offset=".67" stop-color="${dark}"/><stop offset=".88" stop-color="${mid}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
    <g fill="${metal}"><path d="M85 108H115Q100 145 131 151H69Q100 145 85 108Z"/><rect x="75" y="121" width="50" height="7" rx="3"/>
    ${i===0 ? wing + '<path d="M100 16L140 36V88L100 125 60 88V36Z"/><path fill="#231c22" d="M100 24L133 41V85L100 115 67 85V41Z"/><path d="M76 43H124V87H76ZM84 51V79H116V51Z" fill-rule="evenodd"/><path d="M100 55L113 74 100 69 87 74Z"/>' :
    i===1 ? handles + crown + '<path d="M49 35H151Q149 107 100 123Q51 107 49 35"/><rect x="45" y="30" width="110" height="9" rx="4"/><circle cx="100" cy="77" r="31" fill="#49260a" stroke="#ffea93" stroke-width="2"/>'+star :
    `<path d="M100 5L162 41V110L100 146 38 110V41Z" fill="#152b40" stroke="${metal}" stroke-width="9"/><circle cx="100" cy="76" r="52" stroke="${accent}" fill="none" stroke-width="3" stroke-dasharray="10 3"/>${rotor}<path d="M100 59L112 76 100 93 88 76Z" fill="${accent}"/>`}
    <rect x="59" y="147" width="82" height="7" rx="3"/><path fill="#131923" stroke="${metal}" stroke-width="3" d="M55 155H145L155 184H45Z"/>
    <rect x="38" y="183" width="124" height="6" rx="2"/><rect x="62" y="160" width="76" height="18" rx="2"/>
    <text x="100" y="173" text-anchor="middle" fill="#191321" font-family="sans-serif" font-weight="900" font-size="12" letter-spacing="2">OPW</text></g></svg>`;
}

// Profile-only collectible artwork; compact flight badges remain unchanged.
function psMedal(tier, kind='race', name='') {
  const uid='opwMedal'+ ++psCupSerial;
  const [dark,mid,light]=[['#363943','#747985','#c6cbd3'],['#613221','#c98049','#ffe2ad'],['#35465a','#a9bfd2','#ffffff'],['#765016','#eab936','#fff6bc'],['#44266b','#a17cde','#e9d8ff'],['#164e68','#59d5d9','#fff3ad']][Math.max(0,Math.min(5,tier))];
  const metal='url(#'+uid+')';
  const n=name.toLowerCase();
  const path= /powerloop|loop/.test(n) ? 'M50 99C14 74 28 30 60 38S100 83 68 94L78 79' : /roll/.test(n) ? 'M27 77C27 42 93 42 93 77S27 112 27 77L39 65' : /spin|orbit|trippy/.test(n) ? 'M28 88C6 55 95 40 98 70S42 110 31 79L48 83' : /flip|split|matty/.test(n) ? 'M32 99Q20 40 60 40T88 99L76 86' : 'M29 94V51H91V94M29 60H91M60 88V65L49 76M60 65L71 76';
  return `<svg class="psCup" viewBox="0 0 120 150" width="120" height="150" aria-hidden="true"><defs><linearGradient id="${uid}" x2="1" y2=".8"><stop stop-color="${dark}"/><stop offset=".3" stop-color="${light}"/><stop offset=".48" stop-color="${mid}"/><stop offset=".72" stop-color="${dark}"/><stop offset="1" stop-color="${light}"/></linearGradient></defs>
  ${kind==='race'?'<path d="M25 4H54L76 47 60 60Z" fill="#22506e"/><path d="M66 4H95L60 60 44 47Z" fill="#b33c38"/><path d="M40 4L65 49M80 4L55 49" stroke="#e9e4cf" stroke-width="5"/>':''}
  <g stroke="${light}" stroke-width="1.5" fill="${metal}">${kind==='race'?'<circle cx="60" cy="88" r="48"/>':'<path d="M60 17L108 43V110L60 139 12 110V43Z"/>'}<circle cx="60" cy="85" r="35" fill="#19212b" stroke="${mid}" stroke-width="3"/><path d="${path}" fill="none" stroke="${metal}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${tier>=4?'<path d="M16 58L5 42 21 46M104 58L115 42 99 46" stroke-width="4"/>':''}</g><text x="60" y="127" text-anchor="middle" font-size="9" font-weight="900" fill="#fff" font-family="sans-serif">${['','BRONZE','SILVER','GOLD','HALL OF FAME','LEGEND'][tier]||''}</text></svg>`;
}

function passAwards(name, runs, pins, publicPicks = null) {
  const k = name.toLowerCase(), out = [];
  const add = (id,icon,label,detail,how) => out.push({id,icon,label,detail,how});
  for (const x of bdTrophies()[k] || [])
    add('s/'+x.mo+'/'+x.map,psMedal(4-x.place),lbMapTitle(x.map),'#'+x.place+' · '+x.mo,'Finish in the top three on this map for the month.');
  for (const x of bdEventMedals()[k] || [])
    add('e/'+x.week,psMedal(4-x.place),x.name,'#'+x.place+' · '+x.week,'Finish in the top three in this weekly event.');
  for (const [n,i,l] of S.badgeClean(pins))
    add('b/'+n,psMedal(i,'trick',n),n,S.badgeLabel(i,l),([0,10,30,60,110,160][i]+Math.max(0,l-1)*50)+' clean landings on official maps in Free Fly or Sessions.');
  if (runs.some(c=>c.k>=4)) add('kw','✦','K.W.A.D.','Complete','Collect all four letters in a posted session.');
  if (runs.some(c=>bdVerified(c.id))) add('verified','✓','Verified','Session','Post a session that passes replay verification.');
  if (runs.length) add('debut','⚑','On the board','First session','Post a scored two-minute session.');
  const best = publicPicks === null && typeof rgMedals === 'function'
    ? Math.max(0,...Object.values(store.get(rgMedals(),{}))) : 0;
  for (let tier = 3; tier >= 1; --tier) {
    const id = 'race/'+tier;
    if (publicPicks ? publicPicks.includes(id) : best >= tier)
      add(id, psMedal(tier), 'RaceGOW', ['', 'Bronze','Silver','Gold'][tier],
        ['','Complete a clean lap.','Beat the silver lap target.','Beat the gold lap target.'][tier]);
  }
  if (typeof rgCollection === 'function' && (publicPicks !== null || raceOk())) {
    const medals = publicPicks === null ? store.get(rgMedals(), {}) : {};
    for (const cup of rgCollection(medals).cups)
      if (publicPicks === null ? cup.won : publicPicks.includes(cup.id))
        add(cup.id, psCup(cup.id), cup.label, 'RaceGOW', cup.how);
  }
  return out;
}
function passHero(name, runs, v, awards, edit) {
  const best = runs.reduce((a,b)=> !a || b.s>a.s ? b : a,null);
  const run = runs.find(c=>c.id===v.run) || best;
  const favorite = runs.flatMap(c=>Array.isArray(c.tr)?c.tr:[]).find(t=>t===v.favorite);
  const picks = v.picks ?? awards.slice(0,3).map(a=>a.id);
  const slots = picks.map(id=>awards.find(a=>a.id===id)).filter(Boolean);
  const frame = Object.hasOwn(S.PARTS.frames,v.frame) ? S.PARTS.frames[v.frame].name : '';
  const title = FS_LESSONS.find(l=>l.name===v.title)?.name;
  const thumb = run && Object.hasOwn(window.PW_MAPTHUMBS || {},run.m) && window.PW_MAPTHUMBS[run.m];
  const cabinet = slots.map(a=>'<details><summary><span>'+a.icon+'</span><b>'+esc(a.label)+'</b><small>'+esc(a.detail)+'</small></summary><p>'+esc(a.how)+'</p></details>').join('');
  return `<section class="psHero ps${v.color}">
    <div class="psBand">${thumb ? `<img alt="" src="${esc(thumb)}">` : ''}
    <div class="psIdentity"><small>OPW &nbsp; / &nbsp; ${title ? 'FLIGHT SCHOOL · '+esc(title)+' ★' : 'FREESTYLE PILOT'}</small>
    <strong>${esc(name)}</strong>${favorite?'<span>Favourite trick · '+esc(favorite)+'</span>':''}${frame ? '<span>Signature frame · '+esc(frame)+'</span>' : ''}</div>
    ${run ? `<div class="psFeature"><small>${run===best?'PERSONAL BEST':'PILOT PICK'}</small><b>${bdNum(run.s)}</b><span>${esc(lbMapTitle(run.m))}</span>
    ${edit?'':`<button data-lbplay="${esc(run.id)}" data-lbmap="${esc(run.m)}" data-lbday="${esc(run.d)}">▶ Watch run</button>`}</div>`:''}</div>
    ${cabinet ? '<div class="psLegend">Trophy cabinet <span>Open an award to see how to earn it</span></div><div class="psSlots">'+cabinet+'</div>' : edit?'<p>Choose up to three awards below.</p>':''}
    </section>`;
}
async function passPublic(name) {
  const runs = passRuns(name), last = runs[0], box = $('#psPublic');
  if (!box || !last) return;
  const render = (v,pins) => {
    if (BD.pilot!==name || $('#psPublic')!==box) return;
    box.innerHTML = passHero(name,runs,passClean(v),passAwards(name,runs,pins,passClean(v).picks||[]),false);
  };
  const cached = passCache.get(last.id);
  if (cached) return render(cached.showcase,cached.badges);
  render(null,last.bg);
  if (!lbBase() || !/^[\w-]{10,140}$/.test(last.id) || !/^\d{4}-\d\d-\d\d$/.test(last.d)) return;
  try {
    const r = await fetch(lbBase()+'/run?day='+last.d+'&id='+encodeURIComponent(last.id));
    if (!r.ok) return;
    const p = await r.json();
    if (String(p.name).toLowerCase()!==name.toLowerCase()) return;
    const data = {showcase:passClean(p.totals?.showcase),badges:S.badgeClean(p.totals?.badges ?? last.bg)};
    if (passCache.size>=32) passCache.delete(passCache.keys().next().value);
    passCache.set(last.id,data);
    render(data.showcase,data.badges);
  } catch { /* Offline: the cabinet still works from board cards. */ }
}
function passEditor() {
  const name=pilotName(), runs=name?passRuns(name):[], v=passDraft(), awards=passAwards(name,runs,mtPinsPosted());
  const picked=(v.picks ?? awards.slice(0,3).map(a=>a.id)).filter(id=>awards.some(a=>a.id===id));
  const select=(key,label,list)=>`<label>${label}<select data-ps="${key}">${list.map(([id,n])=>`<option value="${esc(String(id))}" ${v[key]===id?'selected':''}>${esc(n)}</option>`).join('')}</select></label>`;
  const titles=FS_LESSONS.filter(l=>fsProg().passed[l.name]).map(l=>[l.name,l.name+' ★']);
  const frames=[...new Set([spec.frame,v.frame])].filter(f=>Object.hasOwn(S.PARTS.frames,f)).map(f=>[f,S.PARTS.frames[f].name]);
  return `<div class="psEdit"><div class="psLegend">Live preview ${name?'<button data-pfname="'+esc(name)+'">View public profile ↗</button>':''}</div>
    ${passHero(name||'Guest pilot',runs,v,awards,true)}
    <p role="status">${name?'Saved here automatically. Post your next 2:00 Session to publish these choices.':'Set your callsign in Edit Profile before customizing your showcase.'}</p>
    ${!name?'':`<div class="psFields">
    ${select('color','Banner',passColors.map((n,i)=>[i,n]))}
    ${select('title','Title',[['','Freestyle pilot'],...titles])}
    ${select('frame','Garage frame',[['','Hidden'],...frames])}
    ${select('favorite','Favourite trick',[['','Hidden'],...[...new Set(runs.flatMap(c=>Array.isArray(c.tr)?c.tr:[]).filter(t=>typeof t==='string' && t))].sort().map(t=>[t,t])])}
    ${select('run','Featured session',[['','Personal best'],...runs.map(c=>[c.id,lbMapTitle(c.m)+' · '+bdNum(c.s)+' · '+c.d])])}</div>
    <h2>Choose three highlights</h2><p>Pick in display order. Pin earned badges in My tricks to add them here.</p>
    <div class="psChoices">${awards.map(a=>`<button data-pspick="${esc(a.id)}" aria-pressed="${picked.includes(a.id)}" class="${picked.includes(a.id)?'active':''}">${picked.includes(a.id)?(picked.indexOf(a.id)+1)+' · ':''}${esc(a.label)} · ${esc(a.detail)}</button>`).join('')}
    <button data-psauto>Auto-select</button>${mtLink('tricks','My tricks')}</div>
    ${!runs.length?'<p>Post a session to unlock your first board trophy and featured replay.</p>':''}
    ${BD.msg?'<p>'+esc(BD.msg)+'</p>':''}`}</div>`;
}
function passRefresh() {
  Promise.all([bdLoad(),LB.runs?null:lbLoad(lbToday())]).then(()=>{if(MT.tab==='showcase') mtRender();});
}
document.addEventListener('change',e=>{
  const el=e.target.closest('#mtPanel [data-ps]');
  if (!el) return;
  const v=passDraft(), k=el.dataset.ps;
  if (!['color','run','frame','title','favorite'].includes(k)) return;
  v[k]=k==='color'?Number(el.value):el.value;
  store.set(passKey(),passClean(v)); mtRender();
  $('#mtPanel [data-ps="'+k+'"]')?.focus({preventScroll:true});
});
document.addEventListener('click',e=>{
  const b=e.target.closest('#mtPanel [data-pspick],#mtPanel [data-psauto]');
  if (!b) return;
  const v=passDraft(), id=b.dataset.pspick, name=pilotName();
  const awards=passAwards(name,passRuns(name),mtPinsPosted());
  const picks=(v.picks??awards.slice(0,3).map(a=>a.id)).filter(x=>awards.some(a=>a.id===x));
  if (!id) v.picks=null;
  else if (picks.includes(id)) v.picks=picks.filter(x=>x!==id);
  else if (picks.length<3) v.picks=[...picks,id];
  else { $('.psEdit [role=status]').textContent='All three spots are full. Remove one highlight first.'; return; }
  store.set(passKey(),v); mtRender();
  [...document.querySelectorAll('#mtPanel [data-pspick],#mtPanel [data-psauto]')].find(x=>x.dataset.pspick===id)?.focus({preventScroll:true});
});
