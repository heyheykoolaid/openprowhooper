// Deterministic input sequences stepped by OPW's Drone. Poses and both time traces come from the same run.
const drills = [
  ['Punch', 'Height', 'm', '0.24 throttle, then a 0.22 s punch at full throttle.'],
  ['Free fall', 'Drop', 'm', 'Motors off. Same 6 m/s entry speed from 15 m.'],
  ['Flip', 'Pitch rate', '°/s', 'Full pitch for 0.53 s, then centre the stick.'],
  ['Wall', 'Wall distance', 'cm', 'Approach a vertical wall at 0.22 m/s. Distance from quad centre.'],
  ['Ceiling', 'Ceiling distance', 'cm', 'Start 12 cm under a ceiling and climb. Distance from quad centre.'],
  ['Disarm', 'Roll rate', '°/s', 'Cut power during a full roll and measure how fast rotation decays.'],
  ['Throttle', 'Throttle output', '%', 'Stick travel from idle to full. Before motor idle and mixing.']
];
let testId = 0,
  traces = [],
  testAt = 0,
  testStarted = 0,
  testPending = 0,
  testPlay = true;
function mountPhysics() {
  const group = view;
  testId = group === 'tune' ? 2 : 0;
  holder.innerHTML = `<div class=titleLine><h2>Flight bench</h2><button id=runTest>Replay</button></div>
 <div class=segment id=testModes>${drills.map(([name], i) => '<button data-test="' + i + '">' + name + '</button>').join('')}</div>
 <div class=axisLegend id=metricName></div><div class=labPlot><canvas id=benchPlot></canvas></div>
 <input type=range aria-label="Compare flight time" id=pairTime min=0 max=1000 value=0><div class=plotFoot><span id=pairDesc></span><span id=pairClock></span></div>
 <div id=pairKey><b>Saved<strong id=firstVal></strong></b><b>Working<strong id=secondVal></strong></b><span id=pairDelta></span></div>
 <p id=pairNote class=labNote></p>`;
  pane.innerHTML = `<div id="advancedSections" role="group" aria-label="Advanced settings">
    ${Object.entries(advancedSections).map(([key, label]) =>
      `<button id="${key}Section" aria-controls="advancedFields" aria-expanded="${key === group}">${label}</button>`
    ).join('')}
  </div>
  <section id="advancedFields" aria-labelledby="${group}Section">
    <div class="titleLine"><h2>${group === 'tune' ? 'Tune' : 'Feel'}</h2><button id="resetGroup">Revert</button></div>
    <div id="settings"></div>
  </section>`;
  for (const key of Object.keys(advancedSections)) {
    const button = $(key + 'Section');
    button.onclick = () => {
      if (key !== group) {
        tab(key);
        $(key + 'Section').focus({ preventScroll: true });
        return;
      }
      const fields = $('advancedFields');
      fields.hidden = !fields.hidden;
      button.setAttribute('aria-expanded', !fields.hidden);
    };
  }
  const opts = $('settings');
  const fields = () => {
    const expanded = Array.from(opts.querySelectorAll('details[open]'), d => d.firstChild.textContent);
    opts.innerHTML = '';
    const tmp = document.createElement('div');
    tmp.innerHTML = group === 'tune' ? garTuneHtml() : garFeelHtml();
    let fold = null;
    for (const el of [...tmp.children]) {
      if (el.tagName === 'H3') {
        fold = document.createElement('details');
        const label = el.textContent;
        fold.append(Object.assign(document.createElement('summary'), { textContent: label }));
        fold.open = expanded.length ? expanded.includes(label) : !opts.childElementCount;
        opts.append(fold);
        if (label.trim().toLowerCase() === 'throttle')
          fold.addEventListener('toggle', () => {
            if (fold.open && view === 'tune' && fold.isConnected) {
              testId = 6;
              runPair();
            }
          });
        continue;
      }
      if (!fold || !el.classList.contains('oRow') || el.querySelector('[data-t3d],[data-adv="camBuzz"]')) continue;
      for (const number of el.querySelectorAll('input[type=number]'))
        number.setAttribute('aria-label', number.dataset.pid || number.dataset.t);
      fold.appendChild(el);
    }
    for (const k of opts.querySelectorAll('input[type=range]'))
      k.setAttribute('aria-label', k.closest('.oRow').querySelector('.oTxt b').textContent);
  };
  fields();
  $('resetGroup').onclick = () => {
    revertGroup(group);
    for (const k of groupKeys(group, base(), working())) {
      if (k in base().tune) tune[k] = clone(base().tune[k]);
      else delete tune[k];
    }
    fields();
    updateTests();
  };
  function updateTests() {
    stats.clear();
    storeDraft();
    clearTimeout(testPending);
    testPending = setTimeout(() => {
      if (view === group) runPair();
    }, 130);
  }
  opts.onclick = e => {
    const b = e.target.closest('[data-advset]');
    if (!b) return;
    const k = b.dataset.advset,
      v = b.dataset.v;
    tune[k] = isNaN(+v) ? v : +v;
    fields();
    updateTests();
  };
  function change(e, force) {
    const t = e.target,
      { pid, tb, feel, adv, t: k } = t.dataset;
    if (pid || k) {
      if (k === 'thrMid' || k === 'thrExpo') testId = 6;
      if (pid && testId === 6) testId = 2;
      if (!force && (t.value === '' || !isFinite(+t.value))) return;
      const scale = +(t.dataset.scale || 1),
        [lo, hi] = pid ? [0, 500] : garNumKeys()[k];
      const [axis, key] = (pid || '').split('.');
      const value =
        t.value === ''
          ? pid
            ? tune.pid[axis][key]
            : tune[k]
          : Math.max(k === 'thrMid' ? 0.01 : lo, Math.min(k === 'thrMid' ? 0.99 : hi, +t.value / scale));
      if (pid) tune.pid[axis][key] = value;
      else tune[k] = value;
      if (force) t.value = +(value * scale).toFixed(4);
    } else if (tb) tune[tb] = t.checked;
    else if (feel || adv) {
      tune[feel || adv] = +t.value / (feel ? 100 : 1);
      const range = Object.values(ADV_SL)
        .flat()
        .find(a => a[0] === adv);
      t.nextElementSibling.textContent = feel
        ? t.value + '%'
        : range
          ? advShow(range)
          : ['wallPull', 'wallGrip', 'ceilPull', 'propCt', 'propCq', 'deadSpin'].includes(adv)
            ? Math.round(+t.value * 100) + '%'
            : t.value;
    } else return;
    updateTests();
  }
  opts.oninput = e => change(e, false);
  opts.onchange = e => change(e, true);
  $('testModes').onclick = e => {
    if (e.target.dataset.test !== undefined) {
      testId = +e.target.dataset.test;
      runPair();
    }
  };
  $('pairTime').oninput = e => {
    testPlay = false;
    testAt = e.target.value / 1000;
    drawPair();
  };
  $('runTest').onclick = () => {
    if (testPlay) {
      testPlay = false;
      drawPair();
    } else {
      testAt = 0;
      testStarted = performance.now();
      testPlay = true;
    }
  };
  onTick = now => {
    if (testPlay) {
      testAt = Math.min(1, Math.max(0, (now - testStarted) / 3000));
      if (testAt === 1) testPlay = false;
      drawPair();
    } else if ($('benchPlot')?.dataset.size !== $('benchPlot')?.clientWidth + 'x' + $('benchPlot')?.clientHeight) drawPair();
  };

  runPair();
}
function benchFlight(setup, index) {
  const vec = S.v3,
    sp = { pos: vec(0, 14.98, 0), yaw: 0 };
  const wall = index === 3,
    ceil = index === 4,
    prims = [];
  if (wall || ceil)
    prims.push(
      Object.assign(S.makeBox(wall ? vec(0.22, 15, 0) : vec(0, 15.22, 0), wall ? vec(0.1, 10, 5) : vec(5, 0.1, 5)), { owner: 0 })
    );
  const t = { ...garTuneDefaults(), ...clone(setup.tune), flightMode: 'acro' };
  if (index === 6)
    return Array.from({ length: 201 }, (_, i) => ({
      value: 100 * S.throttleCurve(i / 200, t.thrMid, t.thrExpo),
      ms: i * 5,
      q: { x: 0, y: 0, z: 0, w: 1 }
    }));
  const d = new S.Drone(S.buildDrone(setup.spec), t, { spawn: sp, prims }),
    samples = [];
  d.armed = index !== 1;
  if (index === 1) d.vel.z = -6;
  if (wall) d.vel.x = 0.22;
  if (ceil) d.vel.y = 0.25;
  const rc = { roll: 0, pitch: 0, yaw: 0, thr: 0 };
  const duration = [1200, 1450, 1300, 600, 470, 1250][index];
  for (let i = 0; i <= duration; i++) {
    if (i % 5 === 0) {
      const [roll, pitch] = d.pilotRates();
      const v = [d.pos.y - 15, 15 - d.pos.y, pitch, (0.12 - d.pos.x) * 100, (15.12 - d.pos.y) * 100, roll][index];
      samples.push({ value: v, q: { ...d.q }, ms: i });
    }
    rc.thr = index === 0 ? (i >= 170 && i < 390 ? 1 : 0.24) : index === 1 ? 0 : ceil ? 0.52 : wall ? 0.4 : 0.38;
    rc.pitch = index === 2 && i >= 190 && i < 720 ? 1 : 0;
    rc.roll = index === 5 && i >= 125 && i < 470 ? 1 : 0;
    if (index === 5 && i >= 470) d.armed = false;
    if (i < duration) d.step(rc, 0.001);
  }
  return samples;
}
function runPair() {
  if (!['tune', 'feel'].includes(view) || !$('benchPlot')) return;
  for (const b of findAll('[data-test]')) b.setAttribute('aria-pressed', +b.dataset.test === testId);
  $('metricName').textContent = drills[testId][1] + ' · ' + drills[testId][2];
  $('pairDesc').textContent = drills[testId][3];
  $('pairNote').textContent =
    testId === 6
      ? 'The flight controller’s throttle curve. Change throttle mid and expo to compare the output.'
      : 'Same scripted sticks in Acro. Compares the entire build at 1 kHz. Use Test flight for radio response and camera effects.';
  traces = [base(), working()].map(s => benchFlight(s, testId));
  testStarted = performance.now();
  testAt = 0;
  testPlay = true;
  drawPair();
}
function drawPair() {
  const c = $('benchPlot'),
    ctx = plotCtx(c);
  if (!ctx || !traces.length) return;
  const { g, w, h } = ctx;
  c.dataset.size = w + 'x' + h;
  const all = traces.flat().map(p => p.value),
    lo = Math.min(...all, 0),
    hi = Math.max(...all, 0.01);
  const l = 52,
    dx = w - l - 15,
    dy = h - 42,
    X = u => l + dx * u,
    Y = v => 18 + (dy * (hi - v)) / (hi - lo);
  g.strokeStyle = '#414347';
  g.lineWidth = 1;
  g.textAlign = 'right';
  g.fillStyle = '#b7b9c1';
  for (let i = 0; i <= 4; i++) {
    const v = lo + ((hi - lo) * i) / 4;
    g.beginPath();
    g.moveTo(l, Y(v));
    g.lineTo(w - 12, Y(v));
    g.stroke();
    g.fillText(v.toFixed(hi - lo < 10 ? 2 : 0), l - 9, Y(v) + 4);
  }
  const n = Math.round((traces[0].length - 1) * testAt),
    units = drills[testId][2],
    digits = units === '°/s' ? 0 : 2;
  g.strokeStyle = '#fcfbec70';
  g.beginPath();
  g.moveTo(X(testAt), 8);
  g.lineTo(X(testAt), h - 14);
  g.stroke();
  traces.forEach((series, i) => {
    const v = series[n],
      col = i ? '#ff723c' : '#65daff';
    g.strokeStyle = col;
    g.lineWidth = i ? 2.2 : 3.5;
    g.setLineDash(i ? [] : [5, 5]);
    g.beginPath();
    series.forEach((s, j) => g.lineTo(X(j / (series.length - 1)), Y(s.value)));
    g.stroke();
    g.setLineDash([]);
    const q = new THREE.Quaternion(v.q.x, v.q.y, v.q.z, v.q.w);
    const flip = testId === 2;
    function pt(x, y, z) {
      const a = new THREE.Vector3(x, y, z).applyQuaternion(q);
      return [X(testAt) + (flip ? a.z : a.x), Y(v.value) - a.y];
    }
    g.lineWidth = 2;
    g.beginPath();
    for (const z of testId === 6 ? [] : [-1, 1]) {
      g.moveTo(...pt(0, 0, 0));
      g.lineTo(...pt(z * 9, 0, z * 9));
      g.lineTo(...pt(z * 9, 3, z * 9));
      g.moveTo(...pt(z * 6, 3, z * 6));
      g.lineTo(...pt(z * 12, 3, z * 12));
    }
    g.stroke();
    g.beginPath();
    g.arc(X(testAt), Y(v.value), 3, 0, Math.PI * 2);
    g.fillStyle = col;
    g.fill();
    $(i ? 'secondVal' : 'firstVal').textContent = v.value.toFixed(digits) + ' ' + units;
  });
  $('pairTime').value = testAt * 1000;
  $('pairClock').textContent = testId === 6 ? Math.round(testAt * 100) + '%' : traces[0][n].ms + ' ms';
  $('runTest').textContent = testPlay ? 'Pause' : 'Replay';
  $('pairDelta').textContent = 'Δ ' + signed(traces[1][n].value - traces[0][n].value, digits) + ' ' + units;
}
