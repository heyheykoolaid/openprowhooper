// Read-only presentation of the current score and trace. No second renderer or flight simulation.
function pdBestLine(run, current) {
  return current.active && (!run.comboBest || current.pts > run.comboBest.pts) ? current : run.comboBest;
}
function pdReplayBounds(line, trace) {
  if (!line || trace.length < 2) return null;
  const a = Math.max(trace[0][0], line.start - 1.2);
  const b = Math.min(trace[trace.length - 1][0], line.end + 0.9);
  return b - a > 0.1 ? { a, b, t: a, playing: true } : null;
}
function pdMode() {
  if (flightLab?.active) return 'Flight Lab';
  if (race.on) return 'RaceGOW';
  if (ME.testing) return 'Map test';
  if (coach.on || train.on) return 'Training';
  if (warm.on) return 'Warm-up';
  return session ? 'Timed session' : 'Free fly';
}
const pauseDashboard = (() => {
  const root = $('#pause');
  const tabs = [...root.querySelectorAll('[data-pdtab]')];
  const nav = root.querySelector('nav');
  const actions = {
    resume: 'M7 4l12 8-12 8z',
    respawn: 'M3 10a9 9 0 1 1 2 8M3 4v6h6',
    board: 'M3 21v-9h6v9M9 21V4h6v17M15 21V9h6v12',
    garage: 'M4 20l9-9a6 6 0 0 1 7-8l-4 4 2 2 4-4a6 6 0 0 1-8 7l-9 9z',
    controls: 'M8 6h8q4 0 5 5l1 6q0 5-6-1H8q-6 6-6 1l1-6q1-5 5-5M6 11h4M8 9v4m7-1h.2m2-2h.2',
    options: 'M4 6h4m5 0h7M4 12h9m5 0h2M4 18h4m5 0h7M10 4v4m6 2v4m-6 2v4',
    tricks: 'M12 6q-4-3-10-2v15q5-1 10 2 5-3 10-2V4q-6-1-10 2v15',
    map: 'M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6 3V6',
    menu: 'M10 4H4v16h6M9 12h12m-5-5 5 5-5 5'
  };
  for (const b of nav.querySelectorAll('button')) {
    const path = actions[b.dataset.act || b.dataset.pd] || actions.respawn;
    b.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>`);
  }
  const num = x => Math.round(x || 0).toLocaleString();
  const cell = (label, value, accent = '') => `<div class="${accent}"><small>${esc(label)}</small><b>${esc(value)}</b></div>`;
  const badge = text => `<strong class="pdGold">${esc(text)}</strong>`;
  let current,
    last,
    goal,
    replay,
    timer,
    previousButtons,
    active = 'pdSession',
    setups = [];
  const runLine = () => (current?.owner === score && combo.active ? current : last?.owner === score ? last : null);
  // combo.names is a fresh array for every combo, including a chain or a gap with no trick call.
  function line() {
    if (current?.names === combo.names || mode !== 'fly' || race.on) return;
    const e = recap.events.at(-1);
    current = { owner: score, names: combo.names, start: e && drone.time - e.t < 1 ? e.t0 : drone.time, calls: [] };
  }
  function bank(bailed) {
    if (goal?.last?.exec === 'BUMP') {
      goal.clean--;
      goal.last = null;
      goalLabel();
    }
    if (current?.names !== combo.names) return;
    last = { ...current, points: combo.pts, bailed, end: drone.time };
    current = null;
  }
  function goalLabel() {
    const el = $('#pdPractice');
    el.hidden = !goal || goal.owner !== score || race.on;
    if (!el.hidden) el.textContent = `${goal.name} · ${goal.clean}/3 clean${goal.clean === 3 ? ' ✓' : ''}`;
  }
  function scored(r, event) {
    if (current?.names === combo.names && event && !event.maybe) current.calls.push(r.name);
    practice(r);
  }
  function practice(r) {
    if (!goal || goal.owner !== score || goal.name !== r.name || r.exec !== 'CLEAN' || goal.clean === 3) return;
    goal.clean++;
    goal.last = r;
    goalLabel();
  }
  function stats() {
    const stats = $('#pdStats');
    let extra = '';
    if (race.on) {
      const R = race.R,
        laps = R?.lapTimes || [];
      stats.innerHTML = `<div class="pdGrid">${cell('Lap', R?.lap || 1)}${cell('Current', fmtLap(R?.on ? race.t - R.lapT0 : null))}${cell('Best lap', fmtLap(race.best?.lap), 'gold')}${cell('Split', fmtDelta(race.lastDelta) || '—')}</div>
      <h3>Lap history</h3>${
        laps.length
          ? laps
              .slice(-5)
              .map(
                (l, i) =>
                  `<div class="pdLap">Lap ${laps.length - Math.min(laps.length, 5) + i + 1} <b>${fmtLap(l)}</b>${l === R.bestLap ? badge('Fastest') : ''}</div>`
              )
              .join('')
          : '<p>Cross the timing gate to record your first lap.</p>'
      }`;
      return;
    }
    if (coach.on || train.on || warm.on) {
      const lesson = coach.on ? coach.name : train.on ? train.target && nameOf(train.target) : WARM[warm.step]?.label || 'Warm-up';
      const hint = coach.on
        ? coach.last?.s || coach.steps?.[coach.last?.done || 0]?.text || 'Follow the next cue in the Training Room.'
        : train.on
          ? train.msg || train.obstacle
          : WARM[warm.step]?.hint || 'Warm-up complete';
      extra = `<div class="pdLesson"><small>Current objective</small><h3>${esc(lesson || 'Practice')}</h3><p>${esc(hint || '')}</p></div>`;
    }
    const best = pdBestLine(score, combo);
    const pb = homeBestOn(MAP_ID)?.s || 0;
    const tricks = Object.values(score.counts).reduce((a, b) => a + b, 0);
    const leading = session && score.total > pb && pb > 0;
    stats.innerHTML =
      extra +
      `<div class="pdGrid">
      ${cell('Score', num(score.total), 'pdPoints')}
      ${cell('Best combo', num(best?.pts))}
      ${cell('Tricks', num(tricks))}
      ${cell(session ? 'Time left' : 'Flight time', fmtT(Math.max(0, session ? session.timeLeft : flightTime)))}
      </div><div class="pdRecord"><span>Best streak <b>×${score.maxStreak.toFixed(2)}</b></span>${leading ? badge('Ahead of PB') : ''}<span>Map PB · 2 min <b class="gold">${pb ? num(pb) : '—'}</b></span></div>`;
  }
  function linePanel() {
    const panel = $('#pdLine'),
      L = runLine();
    panel.hidden = race.on;
    $('#pdSession .pdReview').hidden = race.on;
    if (race.on) return;
    const kw = Object.keys(score.kwad).length;
    const next = mtPauseTricks()[0];
    let html = '';
    if (L && L.names.length) {
      const names = L.names,
        live = L === current;
      const calls = [...new Set(L.calls)].reverse();
      html = `<h3>${live ? 'Current line' : 'Last line'} <em>${L.bailed ? 'Bailed · ' : ''}+${num(live ? combo.pts : L.points)}</em></h3>
      <div class="pdChain">${names.map(esc).join(' <i>›</i> ')}</div>
      <div class="pdActions"><button data-pd="watch" ${pdReplayBounds({ ...L, end: L.end ?? drone.time }, recap.trace) ? '' : 'disabled'}>▶ Replay line</button>
      ${calls.length && !session && !coach.on && !train.on && !warm.on && !ME.testing ? `<select id="pdTrick" aria-label="Trick to practice">${calls.map(n => `<option>${esc(n)}</option>`).join('')}</select><button data-pd="practice" title="Land three clean repetitions here">Practice</button>` : ''}</div>`;
    } else {
      html = `<h3>Last line</h3><p>Land a trick to replay your line${session ? '' : ' or practice it here'}.</p>`;
    }
    if (goal?.owner === score) html += `<button data-pd="stop">${esc($('#pdPractice').textContent)} · End practice</button>`;
    panel.innerHTML = html;
    $('#pdSession [data-act="recap"]').disabled = recap.trace.length < TRACE_HZ;
    const target = ['K', 'W', 'A', 'D'].find(k => !score.kwad[k]);
    const trick = (score.kw || S.KWAD)[target];
    $('#pdGoals').innerHTML =
      `<h3>Map objectives <em>${kw}/4</em></h3><div class="pdLetters">${['K', 'W', 'A', 'D'].map(k => `<b class="${score.kwad[k] ? 'hit' : ''}">${k}</b>`).join('')}</div>`;
    $('#pdStats').insertAdjacentHTML(
      'beforeend',
      `<div class="pdShortcuts"><button data-pd="challenges"><small>K.W.A.D. · ${kw}/4</small>${trick ? esc(trick.trick || trick) : 'All four complete ✓'}</button>
    <button data-pd="progress"><small>${next ? 'My tricks' : 'Progression'}</small>${next ? esc(next) : 'Pin a trick ↗'}</button></div>`
    );
  }
  function achievements() {
    const run = score._mt?.tr || {};
    const earned = [];
    for (const [name, [clean]] of Object.entries(run)) {
      if (!clean || !mtOn(name)) continue;
      const count = mtRec(name).n || 0,
        t = S.badgeTier(count),
        old = S.badgeTier(count - clean);
      if (t.i && (t.i !== old.i || t.lvl !== old.lvl)) earned.push(badge(`${name} · ${t.name} unlocked`));
    }
    $('#pdUpgrades').innerHTML = earned.join(' ');
    const list = mtPauseTricks();
    for (const row of root.querySelectorAll('#pauseMt .mtPz')) {
      row.title = row.querySelector('.mtPzM')?.textContent || '';
    }
    const next = list
      .map(n => ({ n, t: S.badgeTier(mtRec(n).n || 0), count: mtRec(n).n || 0 }))
      .sort((a, b) => a.t.next - a.count - (b.t.next - b.count))[0];
    $('#pdNext').innerHTML = next
      ? `<small>Closest unlock</small><b>${esc(next.n)} · ${esc(next.t.nextName)}</b>${next.t.next - next.count} more clean`
      : 'Pin a trick in My tricks to track its next badge here.';
  }
  function status() {
    $('#pdStatus').textContent =
      `${(tune.flightMode || 'acro').toUpperCase()}  ·  ${tune.camTilt}°  ·  ${tune.camFov}° FOV  ·  Airmode ${tune.airmode ? 'on' : 'off'}`;
    const selected = setups.find(s => s.name === $('#pdLoad')?.value);
    const match = (selected && garSetupCur([selected])) || garSetupCur(setups);
    $('#pdSetup').textContent = match || 'Custom setup';
  }
  const airHint = () => (tune.airmode ? 'Full steering at zero throttle.' : 'Off · 5% steering at zero throttle, full again around 24%.');
  function setupOptions() {
    return '<option value="">Saved setups…</option>' + setups.map(s => `<option value="${esc(s.name)}">${esc(s.name)}</option>`).join('');
  }
  function tuning(selected = garSetupCur(setups)) {
    const actual = tune.ratesType === 'ACTUAL',
      kiss = tune.ratesType === 'KISS';
    const fields = actual
      ? [
          ['center', 'Centre', 0, 1998, 1],
          ['max', 'Max', 0, 1998, 1],
          ['expo', 'Expo', 0, 1, 0.01]
        ]
      : [
          ['rcRate', 'RC rate', 0.01, 2.55, 0.01],
          ['superRate', kiss ? 'Rate' : 'Super', 0, 0.99, 0.01],
          ['rcExpo', kiss ? 'Curve' : 'Expo', 0, 1, 0.01]
        ];
    const slider = (key, label, min, max) =>
      `<label>${label}<input aria-label="${label}" type="range" data-camera="${key}" min="${min}" max="${max}" value="${tune[key]}"><output>${tune[key]}°</output></label>`;
    $('#pdTune').innerHTML =
      `<div class="pdCamera">${slider('camTilt', 'Tilt', 0, 60)}${slider('camFov', 'FOV', 80, 160)}<button data-pd="view">Preview FPV</button></div>
    <div class="pdSetups">
      <div><select id="pdLoad" aria-label="Saved setups">${setupOptions()}</select><button data-pd="load" id="pdLoadBtn">Load</button></div>
      <form id="pdSaveForm"><input type="text" id="pdName" maxlength="30" aria-label="Setup name" placeholder="New setup name" autocomplete="off"><button type="submit">Save setup</button></form>
    </div>
    <p role="status" id="pdSaved">Setups include parts and tune. Shared with Garage on this device.</p>
    <div class="pdFields">
    <label>Mode<select id="pdFlight">${FLIGHT_MODES.map(([v, title]) => `<option value="${v}" ${tune.flightMode === v ? 'selected' : ''}>${title}</option>`).join('')}</select></label>
    <label>Airmode<button data-pd="air" aria-pressed="${!!tune.airmode}">${tune.airmode ? 'On' : 'Off'}</button></label></div>
    <p id="pdAirHint">${airHint()}</p>
    <small>${esc(tune.ratesType)} rates ${rateLinked() ? '· axes linked' : ''}</small>
    <div class="pdRates"><span></span>${fields.map(f => `<span>${f[1]}</span>`).join('')}
    ${AX3.map(a => `<b>${a}</b>` + fields.map(([k, label, min, max, step]) => `<input type="number" data-pdrate="${a}.${k}" aria-label="${a} ${label}" min="${min}" max="${max}" step="${step}" value="${tune.rates[a][k]}">`).join('')).join('')}</div>
`;
    $('#pdLoad').value = selected;
    $('#pdLoadBtn').disabled = !selected;
    status();
  }
  const playback = $('#pdPlayback'),
    scrub = playback.querySelector('input');
  function pose(dt) {
    if (!replay) return root.classList.contains('pdView') ? drone : null;
    if (replay.playing) {
      replay.t += dt;
      if (replay.t > replay.b) replay.t = replay.a;
      scrub.value = replay.t;
    }
    const r = recapRowAt(replay.t);
    return { pos: S.v3(r[1], r[2], r[3]), q: { w: r[4], x: r[5], y: r[6], z: r[7] } };
  }
  function play(on) {
    replay.playing = on;
    playback.querySelector('button').textContent = on ? 'Pause' : 'Play';
  }
  function watch() {
    const L = runLine();
    if (!L) return;
    replay = pdReplayBounds({ ...L, end: L.end ?? drone.time }, recap.trace);
    if (!replay) return;
    scrub.min = replay.a;
    scrub.max = replay.b;
    scrub.value = replay.a;
    play(true);
    playback.hidden = false;
    root.classList.add('pdReplay');
    playback.querySelector('button').focus();
  }
  function framing(on) {
    root.classList.toggle('pdView', on);
    const b = $('#pdTune [data-pd=view]');
    if (b) b.textContent = on ? 'Back to tune' : 'Preview FPV';
  }
  function dismiss() {
    if (replay) {
      replay = null;
      root.classList.remove('pdReplay');
      playback.hidden = true;
      root.querySelector('[data-pd=watch]')?.focus();
    } else if (root.classList.contains('pdView')) framing(false);
    else resume();
  }
  function tab(id, focus = false) {
    const selected = tabs.find(b => b.dataset.pdtab === id && !b.hidden) || tabs[0];
    active = selected.dataset.pdtab;
    for (const b of tabs) {
      const on = b === selected;
      b.setAttribute('aria-selected', String(on));
      b.setAttribute('aria-controls', b.dataset.pdtab);
      const page = document.getElementById(b.dataset.pdtab);
      page.setAttribute('aria-labelledby', b.id);
      page.hidden = !on;
      if (on) page.scrollTop = 0;
    }
    if (focus) selected.focus();
  }
  const deck = $('#pdDeck');
  const player = $('#music');
  const transport = [...deck.querySelectorAll('[data-pdm]')];
  const levels = [...deck.querySelectorAll('#pdMeter i')];
  const volume = $('#pdVolume');
  function musicUpdate() {
    for (const [to, from] of [
      ['pdSong', 'mTitle'],
      ['pdArtist', 'mArtist']
    ]) {
      const t = document.getElementById(to),
        text = document.getElementById(from).textContent;
      if (t.textContent !== text) t.textContent = t.title = text;
    }
    $('#pdArt').style.backgroundImage = $('#mArt').style.backgroundImage;
    for (const b of transport) {
      const src = player.querySelector(`[data-m="${b.dataset.pdm}"]`);
      if (b.innerHTML !== src.innerHTML) b.innerHTML = src.innerHTML;
      b.disabled = src.disabled;
      b.title = src.title;
      if (b.dataset.pdm === 'fav') b.setAttribute('aria-pressed', String(src.classList.contains('is')));
    }
    if (document.activeElement !== volume) volume.value = $('#mVol').value;
    const device = $('#pdDevice'),
      connected = inputCfg.mode === 'keyboard' || !!readPad();
    const label = inputCfg.mode === 'keyboard' ? 'Keyboard' : inputCfg.mode + (connected ? ' connected' : ' disconnected');
    if (device.textContent !== label) device.textContent = label;
    device.classList.toggle('pdLost', !connected);
  }
  function meter() {
    if (!root.classList.contains('pdOn')) return;
    const bands = window.shipBands?.(),
      playing = player.classList.contains('playing');
    const beat = window.shipBeat?.(performance.now() / 1000) ?? (music.el.currentTime * (music.state().cur?.bpm || 110)) / 60;
    for (let i = 0; i < 4; i++)
      levels[i].style.transform = `scaleY(${playing ? Math.max(0.12, bands?.[i] ?? 0.53 + 0.38 * Math.sin(beat * 6.28 + i * 1.4)) : 0.12})`;
  }
  function screen(id) {
    const on = id === '#pause';
    if ((on || root.classList.contains('pdOn')) && player.classList.contains('open')) music.open(false);
    document.body.classList.toggle('pdPaused', on);
    if (!on && !root.classList.contains('pdOn')) return;
    clearInterval(timer);
    root.classList.toggle('pdOn', on);
    replay = null;
    playback.hidden = true;
    root.classList.remove('pdReplay');
    framing(false);
    if (!on) {
      // The same gamepad button can mean Confirm here and Arm during flight.
      if (mode === 'fly' && inputCfg.mode === 'gamepad') {
        const pad = readPad();
        if (pad && switchOn(pad, prof().arm)) {
          if (prof().arm.toggle) armBtnPrev = true;
          else if (!drone.armed) SC.waitOff = true;
        }
      }
      return;
    }
    root.classList.toggle('pdFrequency', MAP_ID === 'frequency' && !race.on);
    const fx = $('#shipSignal');
    if (fx) $('#pdSignal').append(fx);
    $('#pdSignal').hidden = !root.classList.contains('pdFrequency');
    $('#pdMode').textContent = pdMode();
    $('#pdMap').textContent = (race.on && race.track?.name) || MY_MAP?.name || COMM_MAP?.name || S.MAPS[MAP_ID].title;
    $('#pdRespawn').hidden = race.on || !!session;
    $('#pauseRace').classList.toggle('hide', !race.on);
    $('#pauseEditorBtn').classList.toggle('hide', !race.fromEditor);
    $('#pauseMapEdit').classList.toggle('hide', !ME.testing);
    tabs[1].hidden = tabs[2].hidden = race.on;
    if (goal?.owner !== score) goal = null;
    goalLabel();
    for (const row of root.querySelectorAll('#pauseKwad [data-kwt]')) {
      row.tabIndex = 0;
      row.setAttribute('role', 'button');
    }
    stats();
    linePanel();
    if (!race.on) achievements();
    setups = garSetups();
    tuning();
    tab(active);
    root.scrollTop = 0;
    root.querySelector('[data-act=resume]').focus({ preventScroll: true });
    musicUpdate();
    previousButtons = null;
    let ticks = 0;
    const motion = !matchMedia('(prefers-reduced-motion: reduce)').matches;
    timer = setInterval(() => {
      if (++ticks % 6 === 0) musicUpdate();
      if (motion && ticks % 2 === 0) meter();
      gamepad();
    }, 50);
  }
  root.addEventListener('input', e => {
    const t = e.target;
    if (t === scrub && replay) {
      replay.t = Number(t.value);
      play(false);
    }
    if (t === volume) {
      const source = $('#mVol');
      source.value = volume.value;
      source.dispatchEvent(new Event('input'));
    }
    if (t.dataset.camera) {
      const k = t.dataset.camera;
      tune[k] = Number(t.value);
      t.nextElementSibling.textContent = t.value + '°';
      if (k === 'camFov') resize();
      status();
    }
  });
  root.addEventListener('submit', e => {
    if (e.target.id !== 'pdSaveForm') return;
    e.preventDefault();
    const field = $('#pdName');
    const result = garSaveCurrent(field.value);
    const msg = $('#pdSaved');
    msg.classList.toggle('pdError', !result.ok);
    if (!result.ok) {
      msg.textContent = result.message;
      field.select();
      return;
    }
    const name = garSetupNow(field.value).name;
    setups = garSetups();
    $('#pdLoad').innerHTML = setupOptions();
    $('#pdLoad').value = name;
    $('#pdLoadBtn').disabled = false;
    field.value = '';
    msg.textContent = `Saved “${name}” to Garage.`;
    status();
  });
  root.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.camera) saveTune();
    if (t.id === 'pdFlight') setFlightMode(t.value);
    if (t.id === 'pdLoad') {
      $('#pdLoadBtn').disabled = !t.value;
      return;
    }
    if (t.dataset.pdrate) {
      const [ax, k] = t.dataset.pdrate.split('.');
      if (!t.value || !Number.isFinite(t.valueAsNumber)) {
        t.value = tune.rates[ax][k];
        return;
      }
      tune.rates[ax][k] = Math.min(+t.max, Math.max(+t.min, t.valueAsNumber));
      if (rateLinked()) rateLinkFrom(ax);
      rateEdited();
      saveTune();
      for (const el of root.querySelectorAll('[data-pdrate]')) {
        const [a, field] = el.dataset.pdrate.split('.');
        el.value = tune.rates[a][field];
      }
    }
    status();
  });
  root.addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.dataset.pdtab) tab(b.dataset.pdtab);
    if (b.dataset.pdm) {
      player.querySelector(`[data-m="${b.dataset.pdm}"]`).click();
      musicUpdate();
    }
    switch (b.dataset.pd) {
      case 'respawn':
        respawn(true);
        break;
      case 'challenges':
        tab('pdChallenges', true);
        break;
      case 'progress':
        tab('pdProgress', true);
        break;
      case 'view':
        framing(!root.classList.contains('pdView'));
        break;
      case 'library':
      case 'lists':
        music.open(true, b.dataset.pd === 'lists' ? 'lists' : 'radio');
        player.querySelector('[data-m=close]').focus();
        break;
      case 'load': {
        const setup = setups.find(x => x.name === $('#pdLoad').value);
        if (setup && confirm(`Load “${setup.name}” and respawn? This replaces the current unsaved adjustments.`)) {
          garSetupApply(setup, '');
          resize();
          tuning(setup.name);
          $('#pdSaved').textContent = `Loaded “${setup.name}”. Flight mode unchanged.`;
          $('#pdLoadBtn').focus();
        }
        break;
      }
      case 'air':
        tune.airmode = !tune.airmode;
        saveTune();
        b.setAttribute('aria-pressed', String(tune.airmode));
        b.textContent = tune.airmode ? 'On' : 'Off';
        $('#pdAirHint').textContent = airHint();
        status();
        break;
      case 'watch':
        watch();
        break;
      case 'play':
        play(!replay.playing);
        break;
      case 'close':
        dismiss();
        break;
      case 'practice':
        goal = { owner: score, name: $('#pdTrick').value, clean: 0 };
        goalLabel();
        resume();
        break;
      case 'stop':
        goal = null;
        goalLabel();
        stats();
        linePanel();
        break;
    }
  });
  function move(step) {
    const all = [...root.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),[data-kwt]')].filter(
      el => el.getClientRects().length
    );
    if (!all.length) return;
    const i = all.indexOf(document.activeElement);
    all[(i + all.length + step) % all.length].focus();
  }
  function gamepad() {
    if (inputCfg.mode !== 'gamepad' || player.classList.contains('open') || document.hidden) return;
    if (proc.on || retry.busy || !$('#pilotModal').classList.contains('hide') || !$('#fbModal').classList.contains('hide')) return;
    const pad = readPad();
    if (!pad || pad.mapping !== 'standard') {
      previousButtons = null;
      return;
    }
    const now = pad.buttons.map(b => b.pressed);
    const prev = previousButtons;
    previousButtons = now;
    if (!prev) return;
    const hit = i => now[i] && !prev[i];
    const target = document.activeElement;
    if (hit(1) || hit(9)) return dismiss();
    if (hit(12) || hit(13)) return move(hit(12) ? -1 : 1);
    if (hit(14) || hit(15)) {
      const step = hit(14) ? -1 : 1;
      if (root.contains(target) && target.matches('input[type=number],input[type=range],select')) {
        if (target.tagName === 'SELECT')
          target.selectedIndex = Math.max(0, Math.min(target.options.length - 1, target.selectedIndex + step));
        else target.stepUp(step);
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
      } else move(step);
    }
    if (hit(0) && root.contains(target)) target.click();
  }
  window.addEventListener(
    'keydown',
    e => {
      if (!root.classList.contains('pdOn') || player.classList.contains('open') || document.querySelector('dialog[open]')) return;
      const field = e.target.matches?.('input,select,textarea');
      if (!$('#pilotModal').classList.contains('hide') || !$('#fbModal').classList.contains('hide') || proc.on || retry.busy) return;
      if (
        e.key === 'Escape' ||
        e.key === 'Tab' ||
        (!field && (e.key.startsWith('Arrow') || e.code === 'KeyR' || (e.key === 'Enter' && e.target.dataset.kwt)))
      ) {
        e.preventDefault();
        e.stopImmediatePropagation();
        if (e.key === 'Escape') {
          if (!e.repeat) {
            if (field) e.target.blur();
            dismiss();
          }
        } else if (e.key === 'Enter') e.target.click();
        else if (e.code === 'KeyR') {
          if (!e.repeat && !replay && !root.classList.contains('pdView') && !$('#pdRespawn').hidden) $('#pdRespawn').click();
        } else move(e.shiftKey || e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 1);
      }
    },
    true
  );
  return {
    screen,
    pose,
    line,
    bank,
    scored,
    tab,
    reset() {
      active = 'pdSession';
      if (goal?.owner !== score) {
        goal = null;
        goalLabel();
      }
      if (current?.owner !== score) current = null;
      if (last?.owner !== score) last = null;
    }
  };
})();
