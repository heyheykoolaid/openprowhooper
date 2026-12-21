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
function passAwards(name, runs, pins, publicPicks = null) {
  const k = name.toLowerCase(), out = [];
  const add = (id,icon,label,detail,how) => out.push({id,icon,label,detail,how});
  for (const x of bdTrophies()[k] || [])
    add('s/'+x.mo+'/'+x.map,BD_MEDAL[x.place-1],lbMapTitle(x.map),'#'+x.place+' · '+x.mo,'Finish in the top three on this map for the month.');
  for (const x of bdEventMedals()[k] || [])
    add('e/'+x.week,BD_MEDAL[x.place-1],x.name,'#'+x.place+' · '+x.week,'Finish in the top three in this weekly event.');
  for (const [n,i,l] of S.badgeClean(pins))
    add('b/'+n,mtBadge(n,i,l,'m'),n,S.badgeLabel(i,l),([0,10,30,60,110,160][i]+Math.max(0,l-1)*50)+' clean landings on official maps in Free Fly or Sessions.');
  if (runs.some(c=>c.k>=4)) add('kw','✦','K.W.A.D.','Complete','Collect all four letters in a posted session.');
  if (runs.some(c=>bdVerified(c.id))) add('verified','✓','Verified','Session','Post a session that passes replay verification.');
  if (runs.length) add('debut','⚑','On the board','First session','Post a scored two-minute session.');
  const best = publicPicks === null && typeof rgMedals === 'function'
    ? Math.max(0,...Object.values(store.get(rgMedals(),{}))) : 0;
  for (let tier = 3; tier >= 1; --tier) {
    const id = 'race/'+tier;
    if (publicPicks ? publicPicks.includes(id) : best >= tier)
      add(id, ['','🥉','🥈','🥇'][tier], 'RaceGOW', ['', 'Bronze','Silver','Gold'][tier],
        ['','Complete a clean lap.','Beat the silver lap target.','Beat the gold lap target.'][tier]);
  }
  if (typeof rgCollection === 'function' && (publicPicks !== null || raceOk())) {
    const medals = publicPicks === null ? store.get(rgMedals(), {}) : {};
    for (const cup of rgCollection(medals).cups)
      if (publicPicks === null ? cup.won : publicPicks.includes(cup.id))
        add(cup.id, '🏆', cup.label, 'RaceGOW', cup.how);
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
