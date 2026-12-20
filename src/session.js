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
  retry.busy = true;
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
 <figure class="finishPhoto"><div id="finishPic"></div>
 <svg aria-hidden="true" viewBox="0 0 80 80"><path fill="var(--acid)" stroke="#12100f" stroke-width="4" d="M36 3L44 23 67 8 58 31 78 34 57 45 72 70 46 57 39 78 30 55 5 68 19 42 2 33 23 28 16 6 32 21Z"/><path stroke="#181614" stroke-width="5" fill="none" d="M24 32L32 44 53 25"/></svg>
 ${value ? '<b>+ ' + homeN(value) + '</b>' : ''}<figcaption>${value ? (isCombo ? 'Best combo' : 'Best play') : 'Next attempt'}<small>${esc(caption)}</small></figcaption></figure></div>
 <div class="finishActions"><button class="primary" data-act="session">Run it back<small>Enter · same map &amp; setup</small></button>
 <button data-act="quick" class="hide">Quick check</button>
 <button id="finishDetails" aria-expanded="false" aria-controls="finishSheet">Run details<small>Score &amp; leaderboard</small></button></div>
 <div class="finishLinks"><button class="ghost" data-act="recap">SKITTLES mode · review</button><button class="ghost" data-act="menu">Menu</button></div>`;
}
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
