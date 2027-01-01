// Timed freestyle only. A short R is resolved on release so a long hold never respawns first.
const retry = { at: null, frame: 0, busy: false };
function canRetry() {
  return (
    !!session &&
    !session.finished &&
    !session.buzz &&
    !race.on &&
    !train.on &&
    !coach.on &&
    !warm.on &&
    !ME.testing &&
    !retry.busy &&
    !proc.on
  );
}
function cancelRetry() {
  if (retry.at === null) return;
  cancelAnimationFrame(retry.frame);
  retry.at = null;
  $('#retryMeter').hidden = true;
}
function beginRetry() {
  if (retry.at !== null) return;
  retry.at = performance.now();
  const meter = $('#retryMeter'),
    bar = meter.firstElementChild;
  function fill() {
    if (mode !== 'fly' || !canRetry() || document.hidden) return cancelRetry();
    const elapsed = performance.now() - retry.at;
    if (elapsed >= 750) return restartSession();
    meter.hidden = elapsed < 130;
    bar.style.transform = 'scaleX(' + elapsed / 750 + ')';
    retry.frame = requestAnimationFrame(fill);
  }
  fill();
}
function releaseRetry() {
  if (retry.at === null) return;
  const held = performance.now() - retry.at;
  cancelRetry();
  if (mode === 'fly' && canRetry() && !document.hidden) {
    if (held >= 750) restartSession();
    else respawn();
  }
}
addEventListener('blur', cancelRetry);
document.addEventListener('visibilitychange', cancelRetry);

async function restartSession() {
  cancelRetry();
  if (!canRetry() || !(mode === 'fly' || (mode === 'paused' && !$('#pause').classList.contains('hide')))) return;
  if (deferScoreExit(restartSession)) return;
  retry.busy = true;
  finishImmelExit();
  mode = 'paused';
  // Finish reading the old recap and packing its rows before the next takeoff. Upload can continue independently.
  try {
    let packed;
    const ready = new Promise(resolve => {
      packed = resolve;
    });
    const job = telCapture('restart', packed);
    if (job) {
      procShow('Restarting session', 'Packing the previous flight…', 0.5);
      try {
        await Promise.race([ready, job]);
      } finally {
        procHide();
      }
    }
  } finally {
    retry.busy = false;
  }
  sessionTone(270, 100, 0.18, 0.45);
  startFlyGo(true, true);
}

function sessionTone(hz, end, seconds, volume) {
  if (!actx || actx.state !== 'running' || !rewardLevel || !SND.rewards) return;
  const osc = actx.createOscillator(),
    gain = actx.createGain(),
    t = actx.currentTime;
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(hz, t);
  osc.frequency.exponentialRampToValueAtTime(end, t + seconds);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain).connect(SND.rewards);
  osc.start(t);
  osc.stop(t + seconds + 0.01);
}
function sessionTally(total) {
  const points = $('#finishTotal'),
    stamp = $('#finishStamp');
  if (!points || !stamp || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const start = performance.now();
  let next = 0.04;
  stamp.style.visibility = 'hidden';
  function tick() {
    if (!points.isConnected || $('#resultsScreen').classList.contains('hide') || mode !== 'paused') {
      points.textContent = homeN(total);
      stamp.style.visibility = '';
      return;
    }
    const u = Math.min(1, (performance.now() - start) / 740);
    points.textContent = homeN(Math.round(total * (1 - (1 - u) ** 3)));
    if (u < 1) {
      if (u >= next) {
        sessionTone(175 + u * 170, 160, 0.055, 0.14);
        next = u + 0.12;
      }
      requestAnimationFrame(tick);
    } else {
      stamp.style.visibility = '';
      stamp.classList.add('landed');
      sessionTone(140, 36, 0.24, 0.7);
      if (total > 0) for (const hz of [147, 220, 349, 440]) sessionTone(hz, hz, 0.4, 0.17);
    }
  }
  tick();
}
function sessionCard(r, previous) {
  const map = (MY_MAP || COMM_MAP || {}).name || world.title;
  const best = previous?.s,
    points = Math.round(r.total),
    canCompare = !!r._mtLogged;
  let stamp = 'Session complete',
    line = 'Run it back on the same map';
  if (!points) {
    stamp = 'Fresh start';
    line = 'Land a trick to get on the board';
  } else if (canCompare) {
    if (!best) {
      stamp = 'First map score!';
      line = 'Your first score to beat here';
    } else if (points > best) {
      stamp = 'New map best!';
      line = '+' + homeN(points - best) + ' over your previous map best';
    } else if (points === best) {
      stamp = 'Matched your best!';
      line = 'One more point for a new map best';
    } else {
      stamp = points >= best * 0.95 ? 'So close!' : 'Run complete';
      line = homeN(best - points + 1) + ' more points to beat ' + homeN(best);
    }
  }
  // Use the same open-combo rule as lbSessionOver. The image is the map card, never a frame readback.
  const cb = combo.active && (!r.comboBest || combo.pts > r.comboBest.pts) ? combo : r.comboBest;
  const names = cb?.names || [],
    isCombo = names.length > 1;
  const caption = names.length
    ? names.slice(0, 3).join(' / ') + (names.length > 3 ? ' +' + (names.length - 3) + ' more' : '')
    : r.biggest?.name || map;
  const value = cb?.pts || r.biggest?.net || 0;
  return `<div class="finishTop"><strong>Session <span>over</span></strong><span>${esc(map)} · 2:00</span></div>
 <div class="finishHero"><div><div class="finishTilt">
 <div id="finishStamp">${stamp}</div>
 <div id="finishTotal" class="${points >= 1000000 ? 'longScore' : ''}" aria-label="${homeN(points)} points">${homeN(points)}</div>
 <div class="finishGoal">${line}</div></div>
 <div class="finishStats"><div>${isCombo ? 'Best combo' : 'Best play'}<b>${homeN(value)}</b></div><div>Max streak<b>×${r.maxStreak.toFixed(2)}</b></div>
 <div>Letters<b>${[...'KWAD'].map(l => (r.kwad[l] ? l : '–')).join('')}</b></div></div></div>
 <div id="finishPic"></div>${ART.clappy ? `<img class="srClappy" src="${esc(ART.clappy.src)}" alt="">` : ''}</div>
 ${finishPrepare(r,cb)}
  <div class="finishActions"><button class="primary" data-act="session">Run it back<small>Enter · same map &amp; setup</small></button>
 <button id="finishPost" hidden></button>
 <button data-act="quick" class="hide">Quick check</button>
 ${finishRun.ready?'<button data-sr="all">▶ Replay<small>Chase cam</small></button>':''}
 <button id="finishDetails" aria-expanded="false" aria-controls="finishSheet">Run details<small>Score sheet</small></button></div>
 <div id="finishPostNote"></div>
 <div class="finishLinks"><button class="ghost" data-act="recap">SKITTLES mode · review</button><button class="ghost" data-act="menu">Menu</button></div>`;
}
// Post, beside the score (2026-12-24: it used to be under Run details, where a streaming pilot did not find it)
function finishPostRender() {
  const b = $('#finishPost'),
    note = $('#finishPostNote'),
    L = LB.last;
  if (!b || !note || !L) return;
  const { done, why, needName } = lbPostState(L),
    me = pilotName().toLowerCase(),
    runs = LB.runs ? LB.runs.filter(e => e.map === L.map) : null,
    mine = runs && runs.find(e => e.name.toLowerCase() === me),
    top = Math.max(L.total, mine ? mine.score : 0),
    ahead = runs ? runs.filter(e => e !== mine && e.score > top).sort((x, y) => x.score - y.score) : [],
    place = runs ? ` · #${ahead.length + 1} today` : '';
  b.hidden = !done && !!why && !needName;
  b.disabled = !!LB.busy;
  b.dataset.lb = done ? 'open' : needName ? 'name' : 'post';
  b.innerHTML = done
    ? `✓ Posted<small>See the board${place}</small>`
    : LB.busy
      ? 'Posting…<small>Hold on</small>'
      : `Post score<small>${needName ? 'Pick a name first' : 'as ' + esc(pilotName()) + (mine && mine.score >= L.total ? ' · your ' + homeN(mine.score) + ' stays up' : place)}</small>`;
  const typing = $('#finishName');
  if (typing && needName) return; // do not wipe a half-typed name when the board loads
  const rival = ahead[0] ? `${homeN(ahead[0].score - top + 1)} more to pass ${esc(ahead[0].name)} today. ` : '';
  note.innerHTML =
    LB.err && LB.err.id === L.id
      ? `<b role="alert">${esc(LB.err.text)}</b>`
      : done
        ? rival
        : needName || !why
          ? rival + 'Posting shares your callsign, score, scoring sheet, replay and Pilot Pass showcase publicly.'
          : L.total > 0
            ? esc(why)
            : '';
}
function finishNameAsk() {
  $('#finishPostNote').innerHTML =
    `<form id="finishNameForm"><label>Pilot name <input id="finishName" maxlength="24" autocomplete="off" value="${esc(pilotName())}"></label> <button class="primary">Post score</button><small>2 to 24 letters, numbers, spaces and _ . - · posted publicly with your score, scoring sheet, replay and Pilot Pass showcase</small></form>`;
  $('#finishName').focus();
}
document.addEventListener('submit', e => {
  if (e.target.id !== 'finishNameForm') return;
  e.preventDefault();
  const n = cleanName($('#finishName').value);
  if (!lbNameOk(n)) return $('#finishName').focus();
  store.set('pilotName', n);
  pilotShowName();
  e.target.remove();
  lbPost();
});
function setupSessionCard() {
  const shot = $('#finishPic'),
    pic = $('#menuMapPic');
  if (pic.style.backgroundImage) shot.style.backgroundImage = pic.style.backgroundImage;
  else shot.textContent = world.title;
  const btn = $('#finishDetails'),
    sheet = $('#finishSheet');
  btn.onclick = () => {
    sheet.hidden = !sheet.hidden;
    btn.setAttribute('aria-expanded', String(!sheet.hidden));
    if (sheet.hidden) $('#resultsScreen').scrollTop = 0;
    else sheet.scrollIntoView({ block: 'nearest' });
  };
  $('#resultsScreen').scrollTop = 0;
  document.activeElement?.blur();
}

// Connect local score records to the actual detector call without changing posted data.
const finishCalls = new WeakMap(), finishGroups = new WeakMap();
let finishRun = null;
function finishPrepare(r, cb) {
  const [a,b] = recapSpan();
  const group = cb === combo ? combo.names : cb && finishGroups.get(cb);
  const records = new Map();
  for (const row of r.log) {
    const call = finishCalls.get(row);
    if (call) records.set(call.event,{...call,row});
  }
  const calls = recap.events.flatMap((event,i)=>{
    const call = records.get(event);
    if (!call || event.hidden || event.t<a || event.t>b+.25) return [];
    return [{...call,i,at:Math.max(a,event.t0??event.t-1.5),end:Math.min(b,event.t)}];
  }).sort((x,y)=>x.at-y.at);
  const best = calls.filter(c=>c.group===group && c.row.net>0);
  const pin = Object.entries(r._mt?.tr||{}).map(([n,[clean]])=>{
    const count=mtRec(n).n||0, now=S.badgeTier(count), before=S.badgeTier(count-clean);
    if (!now.i || !clean || !mtOn(n) || (now.i===before.i && now.lvl===before.lvl)) return '';
    return `<div class="srPin">${mtBadge(n,now.i,now.lvl,'l')}<div><small>PIN UPGRADED · ${esc(now.name)}</small><b>${esc(n)}</b>${count} clean · ${now.next-count} to ${esc(now.nextName)}</div></div>`;
  }).join('');
  finishRun={id:recap.id,calls,best,a,b,ready:recap.trace.length>=TRACE_HZ};
  return `<div class="srGrid"><div><h3>${best.length?'Combo highlights':'Flight highlights'}</h3>
    <div class="srList">${finishRows(best.length?best:calls.slice(-4)) || 'No scored tricks to replay yet.'}</div></div>
    <div>${pin || `<small>BEST TRICK</small><h3>${esc(r.biggest?.name||'No trick yet')}</h3>${r.biggest?'+'+homeN(r.biggest.net)+' pts':''}`}
    ${best.length && finishRun.ready?'<button data-sr="best">▶ Watch highlight</button>':''}</div></div>`;
}
function finishRows(calls) {
  return calls.map(c=>`<button data-sr="${c.i}" ${finishRun.ready?'':'disabled'}><time>${fmtT(c.end-finishRun.a)}</time> ${esc(c.row.name)} <b>+${homeN(c.row.net)} ▸</b></button>`).join('');
}
function finishSheetRow(row) {
  const call = finishRun?.calls.find(c=>c.row===row);
  const text = `${esc(row.name)} <span class="${esc(row.exec)}">${esc(row.exec)}</span> +${row.net}`;
  return `<li>${call && finishRun.ready?`<button data-sr="${call.i}">▶ ${text}</button>`:text}</li>`;
}
function finishJump(key) {
  const f=finishRun;
  if (!f?.ready || recap.id!==f.id || recap.guest || recap.rec) return;
  const calls=key==='best'?f.best:f.calls.filter(c=>c.i===Number(key));
  if (key!=='all' && !calls.length) return;
  if (mode!=='recap') {
    openRecap('results');
    if(mode!=='recap') return;
    recap.cam='chase';
    recap.review=false;
    $('#recapUI').classList.add('srPlayback');
  }
  const a=calls.length?Math.max(f.a,calls[0].at-1.6):f.a;
  const b=calls.length?Math.min(f.b,Math.max(...calls.map(c=>c.end))+1):f.b;
  recap.clip=null;
  recap.play={t:a,speed:recap.play?.speed||1,playing:true,looping:!!calls.length,
    loop:calls.length?{a,b}:null,key:calls.length?'call'+calls[0].i:null};
  rcamReset();
  recapViewFollow(true);
  renderRecap();
}
function finishSide(el) {
  el.classList.remove('hide');
  el.innerHTML=`<h3>Session replay</h3><div class="srTools"><button data-sr="all">Full run</button>${finishRun.best.length?'<button data-sr="best">Best combo</button>':''}</div>
    <div class="srList">${finishRows(finishRun.calls)}</div>`;
  finishHighlight();
}
function finishHighlight() {
  const side=$('#recapSide');
  const i=finishRun.calls.findLastIndex(c=>recap.play.t>=c.at-.2);
  const row=side.querySelector('[data-sr="'+finishRun.calls[i]?.i+'"]');
  const prev=side.querySelector('.srActive');
  if (prev===row) return;
  prev?.classList.remove('srActive');
  if(row) {
    row.classList.add('srActive');
    if(row.offsetTop<side.scrollTop || row.offsetTop+row.offsetHeight>side.scrollTop+side.clientHeight)
      side.scrollTop=Math.max(0,row.offsetTop-side.clientHeight/3);
  } else side.scrollTop=0;
}
document.addEventListener('click',e=>{
  const btn=e.target.closest('[data-sr]');
  if (!btn) return;
  e.stopPropagation();
  finishJump(btn.dataset.sr);
},true);
