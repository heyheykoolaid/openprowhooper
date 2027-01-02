// This layer reads score events and never writes to the detector, combo or score.
const flightHUD = (() => {
  const root = $('#hud'),
    panel = $('#flightArt'),
    card = $('#flightCall'),
    clock = $('#flightClock'),
    total = $('#flightTotal'),
    streak = $('#flightStreak'),
    pickup = $('#flightPickup'),
    tileBar = $('#flightTiles'),
    tiles = [...tileBar.children];
  const fmt = new Intl.NumberFormat();
  const num = n => fmt.format(Math.round(n));
  const text = (el, value) => {
    if (el.textContent !== value) el.textContent = value;
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  // Use the existing confirmed-call priority window, including worker batches.
  const priorityMs = 650;
  // Quote the trick through the same isolated calculator as live laps.
  // Only a final call grants bonuses, changes streaks or gets saved.
  let quote = null;
  function pendingImmel() {
    const ev = detector.immelPreview && (DW.on ? DW.immel : DW.retiringImmel || detector.pendingAward());
    if (!ev || buzzLate(ev)) return (quote = null);
    if (quote?.ev !== ev || quote.score !== score || quote.count !== score.log.length || quote.streak !== score.streak) {
      const net = score.lapPreview(ev)?.net ?? 0;
      quote = { ev, score, net, count: score.log.length, streak: score.streak };
    }
    return quote;
  }
  let style = '',
    last = null,
    previous = null,
    bank = null,
    letter = '',
    letterTime = 0,
    linkTime = 0,
    stamp = '',
    serial = 0,
    fill = null,
    sum = null,
    scoreTarget = 0,
    scoreFrom = 0,
    scoreAt = 0,
    finalPoints = 0,
    pointsFrom = 0,
    pointsAt = 0;
  const view = () =>
    mode === 'fly' &&
    !race.on &&
    !train.on &&
    !coach.on &&
    !warm.on &&
    !document.body.classList.contains('fvOn') &&
    ['arcade', 'minimal', 'goggles'].includes(OSD.presentation)
      ? OSD.presentation
      : '';
  function reset() {
    quote = null;
    last = previous = bank = fill = sum = null;
    letter = stamp = '';
    letterTime = linkTime = scoreTarget = scoreFrom = scoreAt = finalPoints = pointsFrom = pointsAt = 0;
    card.replaceChildren();
    pickup.textContent = '';
    panel.classList.remove('sticks');
    for (const tile of tiles) tile.className = '';
    root.classList.remove('flightArmed', 'flightKwad', 'flightRemaining');
    delete root.dataset.flight;
    style = '';
  }
  function sync() {
    const v = view();
    if (v !== style) {
      style = v;
      stamp = '';
      card.replaceChildren();
      fill = sum = null;
      if (v) {
        root.dataset.flight = v;
        $('#combo').classList.add('hide');
      } else delete root.dataset.flight;
    }
    return style;
  }
  function confirm(r) {
    if (!sync()) return false;
    const at = performance.now();
    // Combo names are replaced at a break. Keep only two confirmed calls,
    // never a live lap, provisional estimate or a call from another combo.
    previous = combo.active && last?.group === combo.names && at - last.at <= priorityMs ? last : null;
    last = {
      // Bumps are announced after comboEnd has already created the next group.
      group: combo.active ? combo.names : null,
      title: (r.inv3d ? '3D ' : '') + r.name,
      grade: r.exec + (Number.isFinite(r.clean) ? ' · ' + r.clean + '%' : ''),
      gain: r.net,
      detail: r.exec === 'SLOPPY' && r.notes?.includes('uneven rotation speed') ? 'Uneven rotation' : r.obstacle || '',
      at,
      id: ++serial
    };
    if (r.kwadHit) {
      letter = r.kwadHit;
      letterTime = last.at + 3000;
    }
    render();
    return true;
  }
  function finish(bailed, n, pts) {
    if (!sync()) return;
    bank = { bailed, n, pts, best: !bailed && n > 1 && pts > (score.comboBest?.pts || 0), at: performance.now(), id: ++serial };
    last = previous = null;
    linkTime = 0;
    finalPoints = 0;
  }
  function link() {
    if (style && combo.active) linkTime = performance.now() + 480;
  }
  function awardPart(call) {
    const rough = call.grade.startsWith('SLOPPY') ? ' roughGain' : '';
    return `<span class="awardPart"><span>${esc(call.title)}</span><span class="gain${rough}">+${num(call.gain)}</span></span>`;
  }
  function draw(title, gain, label, cls, active, roll, paired) {
    const length = title.length + (gain != null ? String(gain).length + 2 : 0);
    const size = length > 27 ? 'tiny' : length > 18 ? 'long' : '';
    const digits = gain == null ? '' : '<span class="gain">+' + num(gain) + '</span>';
    const heading = paired
      ? '<div class="heading rapid">' + awardPart(previous) + awardPart(last) + '</div>'
      : '<div class="heading ' + size + '">' + esc(title) + digits + '</div>';
    if (style === 'arcade') {
      const detail = cls === 'rough' || cls === 'bump' || !cls ? last?.detail : '';
      const mixed = paired && previous.grade.split(' · ')[0] !== last.grade.split(' · ')[0];
      const badge = label && !mixed ? '<span class="grade">' + esc(label) + '</span>' : '';
      const info = detail ? '<span class="where">' + esc(detail) + '</span>' : '';
      const total = active && (combo.names.length > 1 || cls === 'spin') ? '<span class="sum"><span></span><b></b></span>' : '';
      const meta = badge + info + total;
      card.innerHTML =
        '<div class="compactCall ' + cls + '">' +
        (title ? heading : '') +
        (meta ? '<div class="readout">' + meta + '</div>' : '') +
        (active ? '<div class="flightTrack"><b></b></div>' : '') + '</div>';
    } else {
      const banner = title
        ? '<div class="ink ' + cls + '">' + (label ? '<div class="mark">' + esc(label) + '</div>' : '') + heading + '</div>'
        : '';
      card.innerHTML = banner + (active ? '<div class="sum"><span></span><b></b></div><div class="flightTrack"><b></b></div>' : '');
    }
    sum = card.querySelector('.sum');
    fill = card.querySelector('.flightTrack b');
    if (roll && !reduced.matches && card.animate)
      card.querySelector('.ink, .compactCall')?.animate(
        style === 'arcade' ? [{ opacity: 0.4, transform: 'translateY(3px)' }, { opacity: 1, transform: 'none' }] :
        [
          { opacity: 0.35, scale: '.85' },
          { opacity: 1, scale: '1.05', offset: 0.65 },
          { opacity: 1, scale: '1' }
        ],
        { duration: 190 }
      );
  }
  function render() {
    if (!sync()) return false;
    if (style === 'goggles') return true;
    const now = performance.now(),
      active = combo.active,
      n = combo.names.length;
    if (active) bank = null;
    const live = detector
      .liveState?.()
      .filter(l => !(l.laps !== undefined && l.counts && lapEntry >= 0))
      .at(-1);
    const pending = detector.provisional().at(-1);
    const fresh = last && (!active || last.group === combo.names) && now - last.at < 1800;
    const prompt = live
      ? live.name.replace(' x2', '') +
        (live.laps != null ? ' ×' + live.laps : live.meters != null ? ' ' + live.meters.toFixed(1) + ' m' : '')
      : pending
        ? pending + '…'
        : '';
    let title = '',
      mark = '',
      cls = '',
      gain = null,
      id = 0;
    const estimate = pendingImmel();
    if (estimate) {
      title = estimate.ev.name+'…';
      mark = 'Pending';
      gain = estimate.net;
      cls = 'tentative';
    } else if (!active && bank && now - bank.at < 1650) {
      const b = bank;
      id = b.id;
      cls = b.bailed ? 'recovery' : 'bank';
      title = b.bailed ? num(b.pts) + ' pts kept' : '+' + num(b.pts);
      mark = b.bailed ? 'Bailed · streak lost' : b.n > 1 ? b.n + ' trick combo · banked' : 'Landed';
      if (b.bailed && fresh && last.grade.startsWith('BUMP')) mark = 'Bump · ' + last.title;
    } else if (active && lapEntry >= 0 && score.lapHeld?.name === 'Trippy Spin') {
      // One running trick. Use the banked combo total, never the live
      // detector's unadjusted estimate or a second per-lap points popup.
      cls = 'spin';
      title = style === 'arcade' ? score.lapHeld.name : combo.names[lapEntry];
      mark = 'Lap ' + score.lapHeld.laps;
    } else if (prompt && (!fresh || now - last.at > priorityMs)) {
      title = prompt;
      cls = 'tentative';
      mark = live ? 'In progress' : '';
    } else if (active && fresh) {
      title = last.title;
      mark = last.grade;
      gain = last.gain;
      id = last.id;
      if (mark.startsWith('SLOPPY')) cls = 'rough';
    } else if (active && n) {
      title = combo.names[n - 1];
      cls = 'settled';
    }
    if (style === 'arcade') {
      if (cls === 'settled') title = '';
      if (cls === 'bank' && bank.best) {
        cls = 'best';
        mark = 'Session best · ' + bank.n + ' tricks';
      } else if (cls === 'recovery' && !mark.startsWith('Bump')) {
        title = 'Combo broken';
        mark = bank.n + (bank.n === 1 ? ' trick' : ' tricks') + ' · ' + num(bank.pts) + ' pts kept';
      } else if (id && active) {
        mark = last.grade.split(' · ')[0];
        if (mark === 'CLEAN') mark = '✓ CLEAN';
        if (mark === 'BUMP') cls = 'bump';
      }
    }
    const paired = active && !!id && !!previous;
    const key = [title, mark, gain, cls, n, active, id].join('|');
    if (stamp !== key) {
      stamp = key;
      draw(title, gain, mark, cls, active, !!id, paired);
    }
    if (active && fill) {
      const linked = now < linkTime,
        seconds = Math.max(0, now / 1000 - combo.lastT);
      const factor = detector.busy() ? 1 : Math.max(0, 1 - seconds / COMBO_IDLE);
      if (sum) {
        const name = sum.firstElementChild;
        text(name, linked ? 'LINKED  /  ' : n + ' TRICK' + (n === 1 ? '' : 'S') + '  /  ');
        name.classList.toggle('link', linked);
        if (finalPoints !== combo.pts) {
          pointsFrom = finalPoints;
          finalPoints = combo.pts;
          pointsAt = now;
        }
        // A pair can arrive in one frame. Show the sum alongside both gains immediately.
        text(sum.lastElementChild, num(paired ? finalPoints : tween(finalPoints, pointsFrom, now - pointsAt)));
      }
      const width = 'scaleX(' + Number(factor.toFixed(3)) + ')';
      if (fill.style.transform !== width) fill.style.transform = width;
    }
    return true;
  }
  function tween(to, from, ms) {
    return reduced.matches || to <= from || ms >= 220 ? to : to - (to - from) * (1 - ms / 220) ** 3;
  }
  function tick() {
    if (!sync()) return;
    const now = performance.now(),
      won = now < letterTime;
    root.classList.toggle('flightArmed', drone.armed);
    const display = OSD.kwadDisplay;
    // Keep the map's existing objective rows visible, without rebuilding them per frame.
    root.classList.toggle('flightRemaining', display === 'dynamic' && drone.armed && !won);
    let collected = 0;
    panel.classList.toggle('sticks', stickUI.on);
    text(clock, flightLab?.active ? 'FLIGHT LAB' : $('#sessionT').textContent);
    const estimate = style !== 'goggles' && pendingImmel();
    let live = score.total;
    if (estimate) {
      const mult = score.switchMult();
      live += Math.round((score.trickScore + estimate.net) * mult) - Math.round(score.trickScore * mult);
    }
    text(panel.querySelector('.tagline'), estimate ? 'PENDING' : session ? 'SESSION SCORE' : 'SCORE');
    if (scoreTarget !== live) {
      scoreFrom = estimate ? live : scoreTarget;
      scoreTarget = live;
      scoreAt = now;
    }
    text(total, num(tween(scoreTarget, scoreFrom, now - scoreAt)));
    text(streak, '×' + score.streak.toFixed(2) + ' STREAK');
    for (const tile of tiles) {
      const L = tile.textContent,
        c = score.kwad[L] ? 'lit' + (won && L === letter ? ' won' : '') : '';
      if (score.kwad[L]) collected++;
      if (tile.className !== c) tile.className = c;
    }
    const showList = display === 'expanded' || (display === 'dynamic' && (!drone.armed || won || collected < 4));
    root.classList.toggle('flightKwad', showList);
    const count = display === 'compact' ? '' : collected + '/4';
    if (tileBar.dataset.count !== count) tileBar.dataset.count = count;
    text(pickup, won ? letter + ' collected!' : '');
  }
  return { render, reset, confirm, tick, link, finish, sync };
})();
