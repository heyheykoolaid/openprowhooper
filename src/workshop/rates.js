const axisColors = ['#ff713f', '#52dada', '#ffcf56'];
let activeAxis = 0,
  linked = false,
  showSaved = true,
  stickTrial = null,
  dragRate = null,
  rateMax = 0,
  rateLayout = null,
  rateTime = 0;
const rateFields = () =>
  tune.ratesType === 'ACTUAL'
    ? [
        ['center', 'Centre', 0, 1998, 1],
        ['max', 'Max', 0, 1998, 1],
        ['expo', 'Expo', 0, 1, 0.01]
      ]
    : [
        ['rcRate', 'RC rate', 0.01, 2.55, 0.01],
        ['superRate', tune.ratesType === 'KISS' ? 'Rate' : 'Super', 0, 0.99, 0.01],
        ['rcExpo', tune.ratesType === 'KISS' ? 'Curve' : 'Expo', 0, 1, 0.01]
      ];
function mountRates() {
  rateTime = 0;
  stickTrial = dragRate = null;
  holder.innerHTML = `<div class=titleLine><h2>Stick response</h2><button id=savedLine>Saved curve</button></div>
 <div class=labPlot><canvas id=curve aria-label="Stick deflection and angular speed"></canvas></div>
 <div class=plotFoot><span>Stick travel · %</span><span>Drag a point to edit</span></div>
 <div id=liveAxes></div><div class=simNote id=rateInput></div>`;
  pane.innerHTML = `<div class=titleLine><h2>Rates</h2><button id=resetRate>Revert</button></div>
 <div class=segment id=methods>${['ACTUAL', 'BETAFLIGHT', 'KISS'].map(k => '<button data-method="' + k + '">' + k + '</button>').join('')}</div>
 <div id=rateGrid></div><label class=check><input id=linkAxes type=checkbox> Link all axes</label>
 <div class=capLine>Presets <small>Actual rates</small></div><div class=presets>${Object.entries(RATE_PRESETS)
   .map(([k, v]) => '<button data-rpreset="' + k + '"><b>' + v[0] + '</b><span>' + v.slice(1, 4).join(' / ') + '</span></button>')
   .join('')}</div>
 <p class=labNote>Drag across the graph to try a stick position, or use a radio. The dashed line shows the saved axis in degrees per second.</p>
 <div id=keyMode><label class=check><input type=checkbox id=acroKeys> Acro on keyboard</label><p class=labNote>Off uses self-level and altitude assist. On uses your rates and manual throttle.</p></div>`;
  $('keyMode').hidden = labBridge.device !== 'keyboard';
  $('acroKeys').checked = !kbAssistOn();
  $('acroKeys').onchange = e => store.set('kbAssist', !e.target.checked);
  $('linkAxes').checked = linked;
  $('linkAxes').onchange = e => (linked = e.target.checked);
  $('resetRate').onclick = () => {
    tune.rates = clone(base().tune.rates);
    tune.ratesType = base().tune.ratesType;
    ratesChanged(true);
  };
  $('savedLine').onclick = () => {
    showSaved = !showSaved;
    refreshRates();
  };
  $('methods').onclick = e => {
    const m = e.target.dataset.method;
    if (m) {
      tune.ratesType = m;
      ratesChanged(true);
    }
  };
  find('.presets').onclick = e => {
    const k = e.target.closest('button')?.dataset.rpreset;
    if (!k) return;
    const [, center, max, expo] = RATE_PRESETS[k];
    for (const a of AX3) Object.assign(tune.rates[a], { center, max, expo });
    tune.ratesType = 'ACTUAL';
    ratesChanged(true);
  };
  $('rateGrid').oninput = e => {
    const t = e.target;
    if (!t.dataset.rk || !t.value || !t.validity.valid) return;
    activeAxis = +t.dataset.axis;
    putRate(t.dataset.rk, +t.value);
    ratesChanged(false);
  };
  $('rateGrid').onchange = e => {
    const t = e.target;
    if (!t.dataset.rk) return;
    activeAxis = +t.dataset.axis;
    if (t.value !== '') putRate(t.dataset.rk, +t.value);
    ratesChanged(false, true);
  };
  $('rateGrid').onfocusin = e => {
    if (e.target.dataset.axis != null) {
      activeAxis = +e.target.dataset.axis;
      refreshRates();
    }
  };
  for (const box of [$('rateGrid'), $('liveAxes')])
    box.onclick = e => {
      const b = e.target.closest('button');
      if (b) {
        activeAxis = +b.dataset.axis;
        refreshRates();
      }
    };
  const cv = $('curve');
  function pos(e) {
    const b = cv.getBoundingClientRect();
    return [e.clientX - b.left, e.clientY - b.top];
  }
  cv.onpointerdown = e => {
    if (!rateLayout) return;
    const [x, y] = pos(e);
    const r = rateLayout;
    dragRate = r.nodes.find(n => Math.hypot(n.x - x, n.y - y) < (e.pointerType === 'touch' ? 19 : 12)) || null;
    cv.setPointerCapture(e.pointerId);
    cv.onpointermove(e);
  };
  cv.onpointermove = e => {
    if (!rateLayout || !cv.hasPointerCapture(e.pointerId)) return;
    const r = rateLayout,
      [x, y] = pos(e);
    if (!dragRate) {
      stickTrial = Math.min(1, Math.max(0, (x - r.x) / r.w));
      return;
    }
    const axis = AX3[activeAxis],
      a = tune.rates[axis],
      { key, at } = dragRate;
    const target = ((r.y + r.h - y) / r.h) * rateMax;
    let [, , lo, hi, step] = rateFields().find(f => f[0] === key);
    if (key === 'center') hi = a.max;
    if (key === 'max') lo = a.center;
    const val = v => S.applyRate(at, { ...a, [key]: v }, tune.ratesType);
    const up = val(hi) > val(lo);
    for (let i = 0; i < 20; i++) {
      const mid = (lo + hi) / 2;
      if (val(mid) < target === up) lo = mid;
      else hi = mid;
    }
    putRate(key, Math.round(lo / step) * step);
    ratesChanged(false, true);
  };
  cv.onlostpointercapture = () => {
    stickTrial = dragRate = null;
    refreshRates();
  };
  ratesChanged(true);
  onTick = rateTick;
}
function putRate(k, value) {
  const [, , min, max, step] = rateFields().find(f => f[0] === k);
  const v = +Math.max(min, Math.min(max, Math.round(value / step) * step)).toFixed(2);
  for (const ax of linked ? AX3 : [AX3[activeAxis]]) tune.rates[ax][k] = v;
}
function ratesChanged(rebuild, force) {
  if (rebuild) {
    const f = rateFields();
    $('rateGrid').innerHTML =
      '<div></div>' +
      f.map(a => '<small>' + a[1] + '</small>').join('') +
      AX3.map(
        (ax, i) =>
          '<button style="--axis:' +
          axisColors[i] +
          '" data-axis="' +
          i +
          '">' +
          ax +
          '</button>' +
          f
            .map(
              ([key, label, min, max, step]) =>
                `<input aria-label="${ax} ${label}" type=number data-rk=${key} data-axis=${i} min=${min} max=${max} step=${step}>`
            )
            .join('')
      ).join('');
    $('liveAxes').innerHTML = AX3.map(
      (ax, i) =>
        `<button data-axis="${i}" style="--axis:${axisColors[i]}"><span>${ax}</span><b id="speed${i}">0°/s</b><small id="stick${i}"></small></button>`
    ).join('');
  }
  for (const t of findAll('[data-rk]'))
    if (force || t !== root.activeElement) t.value = tune.rates[AX3[+t.dataset.axis]][t.dataset.rk];
  refreshRates();
  storeDraft();
}
function refreshRates() {
  for (const b of findAll('button[data-axis]')) b.setAttribute('aria-pressed', +b.dataset.axis === activeAxis);
  for (const b of findAll('[data-method]')) b.setAttribute('aria-pressed', b.dataset.method === tune.ratesType);
  $('savedLine').setAttribute('aria-pressed', showSaved);
  const max = t => Math.max(...AX3.map(k => S.applyRate(1, t.rates[k], t.ratesType)));
  if (!dragRate) rateMax = Math.ceil(Math.max(200, max(tune), showSaved ? max(base().tune) : 0) / 200) * 200;
  rateLayout = null;
}
function plotCtx(el) {
  const w = el.clientWidth,
    h = el.clientHeight,
    d = Math.min(2, devicePixelRatio);
  if (!w || !h) return null;
  if (el.width !== Math.round(w * d) || el.height !== Math.round(h * d)) {
    el.width = Math.round(w * d);
    el.height = Math.round(h * d);
  }
  const g = el.getContext('2d');
  g.setTransform(d, 0, 0, d, 0, 0);
  g.clearRect(0, 0, w, h);
  g.font = '13px "Share Tech Mono",monospace';
  return { g, w, h };
}
function rateTick(now) {
  if (now - rateTime < 25) return;
  const dt = rateTime ? Math.min(0.06, (now - rateTime) / 1000) : 0;
  rateTime = now;
  const real = labBridge.radio(),
    sticks = real || { roll: 0, pitch: 0, yaw: 0 };
  if (stickTrial !== null) sticks[AX3[activeAxis]] = stickTrial;
  const rates = AX3.map(a => S.applyRate(sticks[a], tune.rates[a], tune.ratesType));
  const spin = new THREE.Vector3(-rates[1], -rates[2], -rates[0]);
  if (spin.length() > 0.1) {
    const angle = ((spin.length() * Math.PI) / 180) * dt;
    rateOrientation.multiply(new THREE.Quaternion().setFromAxisAngle(spin.normalize(), angle)).normalize();
    draw();
  } else if (Math.abs(rateOrientation.w) < 0.999999) {
    rateOrientation.slerp(new THREE.Quaternion(), 0.18);
    draw();
  }
  const cv = $('curve'),
    w = cv.clientWidth,
    h = cv.clientHeight;
  const sig = [w, h, ...rates, !!real].join('/');
  if (rateLayout?.sig === sig) return;
  const info = plotCtx(cv);
  if (!info) return;
  const { g } = info;
  const r = (rateLayout = { sig, x: 48, y: 22, w: w - 65, h: h - 48, nodes: [] });
  const X = x => r.x + r.w * x,
    Y = y => r.y + r.h * (1 - y / rateMax);
  g.fillStyle = '#96999f';
  g.textAlign = 'right';
  g.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = Y((i * rateMax) / 4);
    g.strokeStyle = '#393c41';
    g.beginPath();
    g.moveTo(X(0), y);
    g.lineTo(X(1), y);
    g.stroke();
    g.fillText((i * rateMax) / 4, 39, y + 4);
  }
  g.textAlign = 'center';
  for (let i = 0; i <= 4; i++) {
    const x = X(i / 4);
    g.beginPath();
    g.moveTo(x, Y(0));
    g.lineTo(x, Y(rateMax));
    g.stroke();
    g.fillText(i * 25, x, h - 6);
  }
  const curve = (t, i, col, width, dash = []) => {
    g.strokeStyle = col;
    g.lineWidth = width;
    g.setLineDash(dash);
    g.beginPath();
    for (let j = 0; j <= 160; j++) g.lineTo(X(j / 160), Y(S.applyRate(j / 160, t.rates[AX3[i]], t.ratesType)));
    g.stroke();
    g.setLineDash([]);
  };
  for (let i = 0; i < 3; i++) if (i !== activeAxis) curve(tune, i, axisColors[i] + '99', 1.8);
  curve(tune, activeAxis, axisColors[activeAxis], 3);
  if (showSaved) curve(base().tune, activeAxis, '#fcf5e5cf', 1.4, [6, 5]);
  function dot(x, y, rad, fill, line) {
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.strokeStyle = line;
    g.lineWidth = 2;
    g.stroke();
  }
  for (const [at, key] of garHandles(AX3[activeAxis])) {
    const x = X(at),
      y = Y(garRate(at, AX3[activeAxis]));
    r.nodes.push({ x, y, at, key });
    dot(x, y, 6, '#141517', axisColors[activeAxis]);
  }
  rates.forEach((v, i) => {
    const u = sticks[AX3[i]];
    if (Math.abs(u) > 0.002) dot(X(Math.abs(u)), Y(Math.abs(v)), 6, axisColors[i], 'white');
    $('speed' + i).textContent = Math.round(v) + '°/s';
    $('stick' + i).textContent = Math.round(u * 100) + '% stick';
  });
  $('rateInput').textContent = real
    ? 'Live · ' + labBridge.device
    : stickTrial !== null
      ? 'Preview · drag to change stick position'
      : 'Stick preview · ' + (labBridge.device === 'keyboard' ? 'drag across the graph' : 'waiting for ' + labBridge.device);
}
