// ============================================================ The Garage (owner, 2026-12-07: "let's work on the garage changes … 1, 2, 3, 4, 5, 7")
// One screen in two parts: on the left the whoop itself (always in view, drag to turn, wheel to zoom), what it weighs and how it
// hovers as bars against a real whoop's range, and "My setups" (whoop + colours + rates + camera + tune + feel under one name,
// shareable as a code); on the right the tabs Whoop / Rates / Camera / Tune / Feel, every setting a row with a plain name and a
// line of help, and a search box over all of them. The old Advanced physics popup is the Tune and Feel tabs now.
// Every control keeps the id / data attribute it had (data-part is now data-partpick on a card), so menus.js's handlers still
// do the work; this file only draws, plus the new things: the rates curve, part cards, the compare line, setups and their codes.
const GAR = { tab: store.get('garTab', 'whoop'), q: '', ax: 'roll', cmp: null, last: null, drag: null, raf: 0, ymax: 0, dot: '' };
const GAR_TABS = [
  ['whoop', 'Whoop'],
  ['rates', 'Rates'],
  ['camera', 'Camera'],
  ['tune', 'Tune'],
  ['feel', 'Feel']
];
const GAR_PARTK = ['frame', 'motor', 'prop', 'battery', 'electronics'];
const GAR_GROUP = { frame: 'frames', motor: 'motors', prop: 'props', battery: 'batteries', electronics: 'electronics' };
const GAR_CAT = { frame: 'Frame', motor: 'Motors', prop: 'Props', battery: 'Battery', electronics: 'Electronics' };
const AX3 = ['roll', 'pitch', 'yaw'];
const AX_COL = { roll: '#ff5a5a', pitch: '#5ad1ff', yaw: '#ffd25a' };
// Rate presets, as ACTUAL rates on every axis: [centre deg/s, max deg/s, expo]. "Game default" is the owner's; the other three
// are first picks in the usual ranges for each style, for pilots with no rates of their own yet.
const RATE_PRESETS = {
  default: ['Game default', 150, 680, 0.5, 'the game as it comes'],
  freestyle: ['Freestyle', 200, 850, 0.55, 'quick flips and rolls, still soft round the middle'],
  race: ['Race', 130, 600, 0.3, 'lower top speed, a straighter curve: easy to hold a line'],
  cine: ['Cinematic', 70, 380, 0.25, 'slow and smooth: for cruising and filming']
};
// the game's own tune: the physics' defaults plus everything game.js fills in for a new pilot
function garTuneDefaults() {
  return Object.assign(S.defaultTune(), FEEL_DEF, {
    weightFeel: WEIGHT_DEF,
    batteryLife: false,
    wallGrip: WALL_GRIP_DEF,
    wallPull: WALL_PULL_DEF,
    ceilPull: CEIL_PULL_DEF,
    deadSpin: DEAD_SPIN_DEF,
    drain: DRAIN_DEF,
    propCt: PROP_FIT.ct,
    propCq: PROP_FIT.cq,
    inflow: 1
  });
}
// ---------------------------------------------------------------- stats, bars and the compare line
// The whoop as it flies: weight from the parts; thrust, hover and current with the pilot's Feel settings on (Weight, Prop grip
// and Prop load change them: drone.p is what the physics uses), so the bars agree with what the sticks feel.
function garStats() {
  const st = params.stats,
    p = (drone && drone.p) || params;
  let fl = st,
    hv;
  try {
    fl = S.staticStats(p);
    hv = S.hoverInfo(p);
  } catch {
    fl = st;
    hv = S.hoverInfo(params);
  }
  return { auw: st.auw, twr: fl.twr, thrust: fl.thrust, rpm: fl.rpmMax, amps: fl.ampsMax, hover: hv.duty * 100, min: hv.minutes };
}
const garSnap = garStats;
// a real whoop's all-up weight for this size of frame (with its pack), by eye from published builds: estimates
function garWeightRange() {
  const f = S.PARTS.frames[spec.frame] || {},
    two = (f.cells || 1) === 2;
  if ((f.size || 65) <= 68) return [21, 28];
  if (f.size <= 82) return two ? [38, 52] : [26, 38];
  return two ? [55, 75] : [34, 48];
}
function garBar(name, v, txt, lo, hi, min, max, help) {
  const pc = x => Math.max(0, Math.min(100, ((x - min) / (max - min)) * 100)),
    inR = v >= lo && v <= hi;
  return `<div class="gBar" title="${help}"><div class="gBarTop"><span>${name}</span><b class="${inR ? '' : 'out'}">${txt}</b></div><div class="gBarTrack"><i class="gBarBand" style="left:${pc(lo)}%;width:${pc(hi) - pc(lo)}%"></i><i class="gBarDot${inR ? '' : ' out'}" style="left:${pc(v)}%"></i></div></div>`;
}
// called by applyParts before the drone is rebuilt: what the whoop was, to say what the change did
function garCompare() {
  if (!GAR.last) return;
  let old;
  try {
    old = JSON.parse(GAR.last.spec);
  } catch {
    return;
  }
  const ch = GAR_PARTK.filter(k => old[k] !== spec[k]);
  if (!ch.length) return;
  const nm = (k, s) => (S.PARTS[GAR_GROUP[k]][s[k]] || {}).name || s[k];
  GAR.cmp = {
    label: ch.length === 1 ? `${GAR_CAT[ch[0]]}: ${nm(ch[0], old)} → ${nm(ch[0], spec)}` : `${ch.length} parts changed`,
    before: GAR.last.snap,
    spec: old
  };
}
function garCmpHtml() {
  const c = GAR.cmp;
  if (!c) return '';
  const a = c.before,
    b = garSnap(),
    dm = b.auw - a.auw,
    f1 = x => x.toFixed(1);
  const bits = [
    `${dm >= 0 ? '+' : '−'}${f1(Math.abs(dm))} g`,
    `thrust to weight ${f1(a.twr)} → ${f1(b.twr)}`,
    `hover ${Math.round(a.hover)} % → ${Math.round(b.hover)} %`,
    `hover time ${f1(a.min)} → ${f1(b.min)} min`
  ];
  return `<div class="gCmp"><b>${esc(c.label)}</b><span>${bits.join(' · ')}</span><button id="gCmpUndo" class="ghost">↶ Undo</button></div>`;
}
function garSideHtml() {
  const st = garStats(),
    [w0, w1] = garWeightRange();
  const setups = garSetups(),
    cur = garSetupCur(setups);
  return `<div class="gBars">
      ${garBar('Weight', st.auw, st.auw.toFixed(1) + ' g', w0, w1, w0 * 0.6, w1 * 1.4, `All-up weight with the pack. The band is where real whoops of this size sit (about ${w0}-${w1} g)`)}
      ${garBar('Thrust to weight', st.twr, st.twr.toFixed(1) + ' : 1', 4.5, 7, 2, 9, 'Full-throttle thrust over weight, as it flies with your Feel settings. Real whoops: about 4.5 to 7')}
      ${garBar('Hover throttle', st.hover, Math.round(st.hover) + ' %', 25, 40, 10, 60, 'Where the throttle sits in a hover. Real whoops: about 25 to 40 %')}
    </div>
    ${garCmpHtml()}
    <div class="gMini"><span><b>${Math.round(st.thrust)} g</b> max thrust</span><span><b>${(st.rpm / 1000).toFixed(0)}k</b> max rpm</span><span><b>${st.amps.toFixed(1)} A</b> max current</span><span><b>${st.min.toFixed(1)} min</b> hover time</span></div>
    ${params.warnings.map(w => `<p class="warn">⚠ ${w}</p>`).join('')}
    <div class="gSetups"><h3>My setups</h3><p class="oNote">Save parts, colours, rates, camera, tune and feel together. Flight mode stays yours.</p>
      <select id="gSetup"><option value="">${setups.length ? '— pick a saved setup —' : '— none saved yet —'}</option>${setups.map(x => `<option ${x.name === cur ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select>
      <div class="row"><input id="gSetupName" maxlength="30" placeholder="name this setup" value="${esc(cur)}" onkeydown="event.stopPropagation()"><button id="gSetupSave">Save setup</button><button id="gSetupDel" class="ghost" ${cur ? '' : 'disabled'}>Delete</button></div>
      <div class="row"><button id="gSetupCopy" class="ghost" title="This setup as one line of text to paste anywhere (Discord, a message)">Copy setup code</button><button id="gSetupPaste" class="ghost" title="Load a setup from a code another pilot sent you (PWSETUP1-…)">Paste setup code</button></div>
      <p class="oNote" id="gSetupMsg" role="status"></p></div>`;
}
// ---------------------------------------------------------------- the Whoop tab: part cards
function garIcon(cat, p) {
  const s = (b, extra = '') =>
    `<svg viewBox="0 0 64 44" width="64" height="44" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"${extra}>${b}</svg>`;
  if (cat === 'frame' && p.openProp) {
    const plate = eightBitShape(p);
    const path = [plate,...plate.holes].map(k=>'M'+k.getPoints(3).map(v=>v.x.toFixed(1)+','+v.y.toFixed(1)).join('L')+'Z').join('');
    return '<svg viewBox="-43 -40 86 80" width="90" height="66" fill="currentColor"><path fill-rule="evenodd" d="'+path+'"/></svg>';
  }
  if (cat === 'frame') {
    const k = (p.size || 65) / 65,
      r = 7.5 * Math.min(1.25, k),
      dx = 10.5 * Math.min(1.3, k),
      dy = 9.5 * Math.min(1.3, k) * (p.squish || 1);
    return s(
      [-1, 1].map(a => [-1, 1].map(b => `<circle cx="${32 + a * dx}" cy="${22 + b * dy}" r="${r}"/>`).join('')).join('') +
        '<rect x="28" y="18" width="8" height="8" transform="rotate(45 32 22)"/>'
    );
  }
  if (cat === 'motor') {
    const m = /(\d\d)(\d\d)/.exec(p.name) || [0, '07', '02'],
      w = +m[1] * 2.6,
      h = +m[2] * 4.2 + 6;
    return s(
      `<rect x="${32 - w / 2}" y="${30 - h}" width="${w}" height="${h}" rx="2"/><line x1="32" y1="${30 - h}" x2="32" y2="${22 - h}"/><line x1="${32 - w / 2 - 3}" y1="30" x2="${32 + w / 2 + 3}" y2="30"/><line x1="${32 - w / 2 + 3}" y1="${33 - h}" x2="${32 - w / 2 + 3}" y2="27"/><line x1="${32 + w / 2 - 3}" y1="${33 - h}" x2="${32 + w / 2 - 3}" y2="27"/>`
    );
  }
  if (cat === 'prop') {
    const R = Math.min(20, (p.d || 31) * 0.4),
      n = p.blades || 3;
    let b = '<circle cx="32" cy="22" r="2.4"/>';
    for (let i = 0; i < n; i++)
      b += `<ellipse cx="${32 + R / 2 + 1}" cy="22" rx="${R / 2}" ry="${p.rev ? 3 : 3.8}" transform="rotate(${(360 / n) * i - 90} 32 22)"/>`;
    return s(b);
  }
  if (cat === 'battery') {
    const w = Math.min(50, 22 + (p.cap || 300) / 14),
      two = (p.cells || 1) === 2,
      h = two ? 17 : 10;
    return s(
      `<rect x="${30 - w / 2}" y="${22 - h / 2}" width="${w}" height="${h}" rx="2.5"/>${two ? `<line x1="${30 - w / 2}" y1="22" x2="${30 + w / 2}" y2="22"/>` : ''}<rect x="${30 + w / 2}" y="19.5" width="5" height="5"/>`
    );
  }
  return s(
    '<rect x="21" y="15" width="16" height="16" transform="rotate(45 29 23)"/><circle cx="29" cy="23" r="2"/><rect x="43" y="10" width="11" height="9" rx="2"/><circle cx="48.5" cy="14.5" r="2.4"/>'
  );
}
function garFacts(cat, p) {
  const g = x => (Math.round(x * 100) / 100).toString() + ' g';
  if (cat === 'frame' && p.openProp) return (p.propSizes?.join('/') || p.propMax)+' mm props · '+p.cells+'S · '+(p.plate<2 || p.plate===3?'~':'')+g(p.mass);
  if (cat === 'frame') return `${p.size} mm · ${p.cells || 1}S · ${g(p.mass)}`;
  if (cat === 'motor') return `${p.kv.toLocaleString('en-US')} KV · ${g(p.mass)} each`;
  if (cat === 'prop') return `${p.d} mm · ${p.blades} blades · ${g(p.mass)} each`;
  if (cat === 'battery') return `${p.cap} mAh · ${g(p.mass)}`;
  return g(p.mass);
}
function garCards(cat) {
  const grp = S.PARTS[GAR_GROUP[cat]],
    cur = grp[spec[cat]] || {},
    n = cat === 'motor' || cat === 'prop' ? 4 : 1;
  const fits = k => (cat === 'battery' ? S.batteryFits(spec.frame, k) : cat === 'electronics' ? S.electronicsFit(spec.frame, k) : true);
  const cards = Object.entries(grp)
    .filter(([k]) => fits(k))
    .map(([k, p]) => {
      const name = p.name,
        on = k === spec[cat],
        dm = (p.mass - (cur.mass || 0)) * n;
      const tag = on
        ? '<em>fitted</em>'
        : `<em class="${dm > 0.005 ? 'up' : dm < -0.005 ? 'dn' : ''}">${dm >= 0 ? '+' : '−'}${Math.abs(dm).toFixed(1)} g</em>`;
      return `<button class="gCard${on ? ' on' : ''}" data-partpick="${cat}:${k}" title="${esc(name)}">${garIcon(cat, p)}<b>${esc(name)}</b><small>${garFacts(cat, p)}</small>${tag}</button>`;
    })
    .join('');
  const q = (
    GAR_CAT[cat] +
    ' parts ' +
    Object.values(grp)
      .map(p => p.name)
      .join(' ')
  )
    .toLowerCase()
    .replace(/"/g, '');
  const why =
    cat === 'battery'
      ? 'Only packs that fit this frame: its cell count and size'
      : cat === 'electronics'
        ? 'Flight controller board, for this frame’s cell count'
        : cat === 'motor'
          ? 'Higher KV spins faster and pulls more current'
          : cat === 'prop'
            ? 'Bigger and more blades grip more air and load the motors more'
            : 'The size decides which packs and props fit';
  return `<div class="gPartSec" data-q="${q}"><h3>${GAR_CAT[cat]} <small>${why}</small></h3><div class="gCards">${cards}</div></div>`;
}
function garWhoopHtml() {
  const sameParts = (a, b) => GAR_PARTK.every(k => a[k] === b[k]) && fittedCanopy(a) === fittedCanopy(b) && fittedCamera(a) === fittedCamera(b);
  const presetName = Object.keys(S.PRESETS).find(k => sameParts(S.PRESETS[k], spec)) || '';
  const builds = myBuilds(),
    look = spec.look || {},
    buildName = (builds.find(b => sameParts(b.spec, spec) && JSON.stringify(b.spec.look || {}) === JSON.stringify(look)) || {}).name || '';
  const dflt = {
      frame: (WHOOP_LOOK.frames[spec.frame] || {}).c ?? 0x18181c,
      canopy: fittedCanopy(spec)==='strap' ? WHOOP_LOOK.frames[spec.frame].strap : WHOOP_LOOK.canopies.air.c,
      props: WHOOP_LOOK.props[spec.prop] ?? 0xe0f040
    },
    hex = n => '#' + n.toString(16).padStart(6, '0');
  const canopy =
    !WHOOP_LOOK.frames[spec.frame]?.fractal
      ? optRow(
          'Canopy',
          'What covers the camera and the board',
          `<select id="gCanopy">${Object.entries(S.PARTS.canopies)
            .filter(([k]) => k !== 'strap' || S.PARTS.frames[spec.frame].openProp)
            .map(([k, p]) => `<option value="${k === 'strap' ? '' : k}" ${fittedCanopy(spec) === k ? 'selected' : ''}>${p.name}</option>`)
            .join('')}</select>`
        )
      : '';
  return `${optRow(
    'Ready-made whoops',
    'Start from a known build, then swap parts below',
    `<select id="gPreset"><option value="">Custom</option>${Object.keys(S.PRESETS)
      .map(k => `<option ${k === presetName ? 'selected' : ''}>${k}</option>`)
      .join('')}</select>`
  )}
    ${optRow(
      'My builds',
      'Load parts and colours from an older build. Save a setup to keep your rates with them.',
      `<select id="gMyBuild"><option value="">${builds.length ? '— pick a saved build —' : '— none saved yet —'}</option>${builds.map(b => `<option ${b.name === buildName ? 'selected' : ''}>${esc(b.name)}</option>`).join('')}</select>`
    )}
    ${GAR_PARTK.map(garCards).join('')}
    ${optRow(
      'Camera',
      'Looks and weight only. HD kits bring their own video transmitter.',
      `<select id="gCamera">${Object.entries(S.PARTS.cameras)
        .map(([k, p]) => `<option value="${k}" ${fittedCamera(spec) === k ? 'selected' : ''}>${p.name} · ${p.type} · ${p.mass} g</option>`)
        .join('')}</select>`
    )}
    ${canopy}
    ${optRow(
      'Colours',
      'Frame, canopy and props: your own, or the parts’ own colours',
      `<div class="row gLook">${['frame', 'canopy', 'props']
        .map(
          k =>
            `<label title="${k} colour"><input type="color" data-look="${k}" value="${/^#[0-9a-f]{6}$/i.test(look[k] || '') ? look[k] : hex(dflt[k])}">${k}</label>`
        )
        .join(
          ''
        )}<label title="The frame as clear tinted plastic"><input type="checkbox" id="gClear" ${look.clear ? 'checked' : ''}> see-through frame</label>${spec.look ? '<button id="gLookReset" class="ghost" title="Back to the parts\' own colours">reset</button>' : ''}</div>`
    )}
    <p class="oNote gLoose">Part numbers are estimates from spec sheets and a few Blackbox logs; the bands on the left are where real whoops sit.</p>`;
}
// ---------------------------------------------------------------- the Rates tab
const garRateKeys = () => (tune.ratesType === 'ACTUAL' ? ['center', 'expo', 'max'] : ['rcRate', 'rcExpo', 'superRate']);
// the three points you can drag on the picked axis's curve: [stick position, the rate setting it moves, lowest, highest, decimals]
function garHandles(ax) {
  const r = tune.rates[ax];
  return tune.ratesType === 'ACTUAL'
    ? [
        [0.3, 'center', 10, Math.max(10, r.max), 0],
        [0.7, 'expo', 0, 1, 2],
        [1, 'max', Math.max(50, r.center), 1998, 0]
      ]
    : [
        [0.3, 'rcRate', 0.1, 2.55, 2],
        [0.7, 'rcExpo', 0, 1, 2],
        [1, 'superRate', 0, 0.99, 2]
      ];
}
const garRate = (x, ax) => S.applyRate(x, tune.rates[ax], tune.ratesType);
function garRateBox(c) {
  return { l: 46, t: 22, w: c.width - 46 - 30, h: c.height - 22 - 26 };
}
function garRateMax() {
  if (GAR.drag) return GAR.ymax;
  const top = Math.max(...AX3.map(ax => garRate(1, ax)));
  return Math.max(600, Math.ceil((top * 1.12) / 200) * 200);
}
// the pilot's own sticks, straight from the radio (no dot on the keyboard: it has no stick to show)
function garSticks() {
  const P = prof(),
    pad = P ? readPad() : null;
  if (!pad || !P.axes) return null;
  const o = {};
  for (const ax of AX3) o[ax] = axisVal(pad, P.axes[ax]);
  return o;
}
function drawRateCurve() {
  const c = $('#rateCurve');
  if (!c) return;
  const g = c.getContext('2d'),
    B = garRateBox(c),
    max = garRateMax(),
    X = x => B.l + x * B.w,
    Y = r => B.t + B.h - (Math.min(r, max) / max) * B.h;
  g.clearRect(0, 0, c.width, c.height);
  g.font = '12px ui-monospace, monospace';
  g.lineWidth = 1;
  g.strokeStyle = '#2c2925';
  g.fillStyle = '#8f8778';
  g.textAlign = 'right';
  for (let r = 0; r <= max; r += max > 1200 ? 400 : 200) {
    g.beginPath();
    g.moveTo(B.l, Y(r) + 0.5);
    g.lineTo(B.l + B.w, Y(r) + 0.5);
    g.stroke();
    g.fillText(r, B.l - 6, Y(r) + 4);
  }
  g.textAlign = 'center';
  for (const x of [0, 0.25, 0.5, 0.75, 1]) {
    g.beginPath();
    g.moveTo(X(x) + 0.5, B.t);
    g.lineTo(X(x) + 0.5, B.t + B.h);
    g.stroke();
    g.fillText(Math.round(x * 100) + ' %', X(x), B.t + B.h + 17);
  }
  g.textAlign = 'left';
  g.fillText('°/s', B.l + 6, B.t - 8);
  const st = garSticks();
  for (const ax of [...AX3.filter(a => a !== GAR.ax), GAR.ax]) {
    const on = ax === GAR.ax;
    g.strokeStyle = AX_COL[ax];
    g.globalAlpha = on ? 1 : 0.45;
    g.lineWidth = on ? 3 : 1.5;
    g.beginPath();
    for (let i = 0; i <= 120; i++) {
      const x = i / 120;
      i ? g.lineTo(X(x), Y(garRate(x, ax))) : g.moveTo(X(x), Y(garRate(x, ax)));
    }
    g.stroke();
    g.globalAlpha = 1;
  }
  for (const [x, key] of garHandles(GAR.ax)) {
    const hot = GAR.drag && GAR.drag.key === key;
    g.beginPath();
    g.arc(X(x), Y(garRate(x, GAR.ax)), hot ? 9 : 7, 0, 7);
    g.fillStyle = hot ? '#fff' : '#151311';
    g.fill();
    g.lineWidth = 2.5;
    g.strokeStyle = AX_COL[GAR.ax];
    g.stroke();
  }
  if (st)
    for (const ax of AX3) {
      const x = Math.abs(st[ax]);
      if (x < 0.02) continue;
      g.beginPath();
      g.arc(X(x), Y(garRate(x, ax)), 5, 0, 7);
      g.fillStyle = AX_COL[ax];
      g.fill();
      if (ax === GAR.ax) {
        g.fillStyle = '#fff';
        g.textAlign = x > 0.8 ? 'right' : 'left';
        g.fillText(Math.round(garRate(x, ax)) + ' °/s', X(x) + (x > 0.8 ? -10 : 10), Y(garRate(x, ax)) - 8);
      }
    }
  garRateRead(!!st);
}
function garRateRead(hasStick) {
  const el = $('#gRateRead');
  if (!el) return;
  const what = { roll: 'roll', pitch: 'flip', yaw: 'spin' };
  el.innerHTML =
    AX3.map(ax => {
      const top = garRate(1, ax),
        half = garRate(0.5, ax);
      return `<div class="${ax === GAR.ax ? 'on' : ''}"><i style="background:${AX_COL[ax]}"></i><b>${ax}</b> ${Math.round(top)} °/s at full stick · a full ${what[ax]} in ${(360 / Math.max(1, top)).toFixed(2)} s · ${Math.round(half)} °/s at half stick</div>`;
    }).join('') +
    `<small>${hasStick ? 'The dots are your own sticks, live.' : 'Plug in a radio and move a stick: it shows as a dot on the curve.'} Drag the three points on the ${GAR.ax} curve, or type the numbers.</small>`;
  const cli = $('#gCli');
  if (cli) cli.textContent = garCli();
}
// the rates as Betaflight CLI lines (the reverse of what importDiff reads)
function garCli() {
  const A = tune.ratesType === 'ACTUAL',
    cl = (v, hi) => Math.max(0, Math.min(hi, Math.round(v)));
  const L = ['# rates from Open Pro Whooper', `set rates_type = ${A ? 'ACTUAL' : tune.ratesType === 'KISS' ? 'KISS' : 'BETAFLIGHT'}`];
  for (const ax of AX3) {
    const r = tune.rates[ax];
    L.push(`set ${ax}_rc_rate = ${A ? cl(r.center / 10, 255) : cl(r.rcRate * 100, 255)}`);
    L.push(`set ${ax}_srate = ${A ? cl(r.max / 10, 100) : cl(r.superRate * 100, 100)}`);
    L.push(`set ${ax}_expo = ${A ? cl(r.expo * 100, 100) : cl(r.rcExpo * 100, 100)}`);
  }
  L.push('save');
  return L.join('\n');
}
function garRateSolve(ax, key, lo, hi, x, target, dp) {
  const f = v => S.applyRate(x, { ...tune.rates[ax], [key]: v }, tune.ratesType),
    inc = f(hi) >= f(lo);
  for (let i = 0; i < 34; i++) {
    const mid = (lo + hi) / 2;
    if (f(mid) < target === inc) lo = mid;
    else hi = mid;
  }
  const k = Math.pow(10, dp);
  return Math.round(((lo + hi) / 2) * k) / k;
}
function garRateDrag(e) {
  const c = $('#rateCurve'),
    d = GAR.drag;
  if (!c || !d) return;
  const rc = c.getBoundingClientRect(),
    B = garRateBox(c),
    py = ((e.clientY - rc.top) / rc.height) * c.height,
    target = Math.max(0, Math.min(GAR.ymax, ((B.t + B.h - py) / B.h) * GAR.ymax));
  const h = garHandles(GAR.ax).find(x => x[1] === d.key);
  if (!h) return;
  tune.rates[GAR.ax][d.key] = garRateSolve(GAR.ax, d.key, h[2], h[3], h[0], target, h[4]);
  if (rateLinked()) rateLinkFrom(GAR.ax);
  for (const ax of AX3)
    for (const k of garRateKeys()) {
      const el = document.querySelector(`[data-r="${ax}.${k}"]`);
      if (el) el.value = tune.rates[ax][k];
    }
  drawRateCurve();
}
addEventListener('pointerdown', e => {
  if (e.target.id !== 'rateCurve') return;
  const c = e.target,
    rc = c.getBoundingClientRect(),
    B = garRateBox(c),
    max = garRateMax(),
    px = ((e.clientX - rc.left) / rc.width) * c.width,
    py = ((e.clientY - rc.top) / rc.height) * c.height;
  let best = null,
    bd = 26;
  for (const [x, key] of garHandles(GAR.ax)) {
    const d = Math.hypot(px - (B.l + x * B.w), py - (B.t + B.h - (Math.min(garRate(x, GAR.ax), max) / max) * B.h));
    if (d < bd) {
      bd = d;
      best = key;
    }
  }
  if (!best) return;
  GAR.ymax = max;
  GAR.drag = { key: best };
  c.setPointerCapture && c.setPointerCapture(e.pointerId);
  e.preventDefault();
  drawRateCurve();
});
addEventListener('pointermove', e => {
  if (GAR.drag) garRateDrag(e);
});
addEventListener('pointerup', () => {
  if (!GAR.drag) return;
  GAR.drag = null;
  rateEdited();
  saveTune();
  drawRateCurve();
});
// the live dot: redraw only when a stick has moved
function garTick() {
  cancelAnimationFrame(GAR.raf);
  if ($('#garage').classList.contains('bench') || $('#garage').classList.contains('hide') || !$('#rateCurve')) return;
  const st = garSticks(),
    key = st ? AX3.map(a => st[a].toFixed(2)).join() : '';
  if (key !== GAR.dot && !GAR.drag) {
    GAR.dot = key;
    drawRateCurve();
  }
  GAR.raf = requestAnimationFrame(garTick);
}
function garRatesHtml() {
  const R = tune.rates,
    isA = tune.ratesType === 'ACTUAL',
    isK = tune.ratesType === 'KISS',
    profs = rateProfiles(),
    cur = tune.rateProfile || '';
  const rateRow = ax =>
    isA
      ? `<tr><td><i class="gDot" style="background:${AX_COL[ax]}"></i>${ax}</td><td><input type=number data-r="${ax}.center" value="${R[ax].center}"></td><td><input type=number data-r="${ax}.max" value="${R[ax].max}"></td><td><input type=number step=0.01 data-r="${ax}.expo" value="${R[ax].expo}"></td></tr>`
      : `<tr><td><i class="gDot" style="background:${AX_COL[ax]}"></i>${ax}</td><td><input type=number step=0.01 data-r="${ax}.rcRate" value="${R[ax].rcRate}"></td><td><input type=number step=0.01 data-r="${ax}.superRate" value="${R[ax].superRate}"></td><td><input type=number step=0.01 data-r="${ax}.rcExpo" value="${R[ax].rcExpo}"></td></tr>`;
  return `<div class="gRatesTop" data-q="rates curve roll pitch yaw stick preset freestyle race cinematic default">
      <div class="advSeg gAxSeg">${AX3.map(ax => `<button data-rax="${ax}" class="${GAR.ax === ax ? 'on' : ''}" style="--c:${AX_COL[ax]}">${ax}</button>`).join('')}</div>
      <div class="gPresets"><span>Start from</span>${Object.entries(RATE_PRESETS)
        .map(
          ([k, p]) =>
            `<button data-ratepreset="${k}" class="ghost" title="${p[4]}: centre ${p[1]}, max ${p[2]} °/s, expo ${p[3]}">${p[0]}</button>`
        )
        .join('')}</div>
      <canvas id="rateCurve" width=760 height=340 title="How fast the quad turns for how far you push the stick. Drag the points."></canvas>
      <div id="gRateRead"></div>
    </div>
    ${optRow('Same rates on every axis', 'One set for roll, pitch and yaw: a change to any axis goes to all three', `<input type=checkbox class="oSw" id="gRateLink" ${rateLinked() ? 'checked' : ''}>`, { chk: true })}
    ${optRow(
      'The numbers',
      isA
        ? 'Centre: how fast it turns for small stick moves. Max: at full stick. Expo: how much of the stick stays soft round the middle'
        : isK
          ? 'KISS’s three: RC Rate, Rate and RC Curve (Betaflight’s rates type KISS)'
          : 'Betaflight’s own three: RC rate, Super rate and Expo',
      `<table class="tt gRateT"><tr><th></th>${isA ? '<th>Centre</th><th>Max</th><th>Expo</th>' : isK ? '<th>RC Rate</th><th>Rate</th><th>RC Curve</th>' : '<th>RC rate</th><th>Super</th><th>Expo</th>'}</tr>${AX3.map(rateRow).join('')}</table>`,
      { wide: true }
    )}
    ${optRow('Rates type', 'Which three numbers describe the curve. Use the one your real quad uses', `<select id="gRT"><option ${isA ? 'selected' : ''}>ACTUAL</option><option ${!isA && !isK ? 'selected' : ''}>BETAFLIGHT</option><option ${isK ? 'selected' : ''}>KISS</option></select>`)}
    ${optRow(
      'Saved rates',
      `<span id="gRPMsg">${cur ? `Flying "${esc(cur)}".` : 'Load earlier rates here. Save a setup to keep your current rates.'}</span>`,
      `<select id="gRP"><option value="">${cur ? '— pick —' : '— unsaved rates —'}</option>${profs.map(p => `<option value="${esc(p.name)}" ${p.name === cur ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__default__">Game default (150 / 680 / 0.5)</option></select>`
    )}
    ${optRow(
      'Take these rates to your real quad',
      'Paste these lines into the Betaflight CLI tab',
      `<div class="gStack"><pre id="gCli" class="gCli"></pre><button id="gCliCopy" class="ghost">Copy as CLI</button></div>`,
      { wide: true }
    )}
    ${optRow(
      'Bring your real quad’s settings in',
      'Paste the output of <code>diff all</code> from the Betaflight CLI: rates, PIDs, filters and idle are read from it',
      `<div class="gStack"><textarea id="gDiff" placeholder="Paste the output of 'diff all' from the Betaflight CLI" onkeydown="event.stopPropagation()"></textarea><div class="row"><button id="gDiffBtn">Apply</button><span id="gDiffMsg" class="note"></span></div></div>`,
      { wide: true }
    )}`;
}
// ---------------------------------------------------------------- Camera, Tune, Feel
const garSw = (attr, on) => `<input type=checkbox class="oSw" ${attr} ${on ? 'checked' : ''}>`;
function garCameraHtml() {
  return `${optRow('Camera tilt', 'How far the camera points up, in degrees. More tilt: you see ahead while flying fast, and the picture drops in a hover', `<input type=range data-t="camTilt" min=0 max=60 step=1 value="${tune.camTilt}" oninput="this.nextElementSibling.textContent=this.value+'°'"><b class="gVal">${tune.camTilt}°</b>`)}
    ${optRow('Field of view', 'How wide the camera sees, side to side. Wider feels slower and shows more; narrower feels faster', `<input type=range data-t="camFov" min=80 max=160 step=1 value="${tune.camFov}" oninput="this.nextElementSibling.textContent=this.value+'°'"><b class="gVal">${tune.camFov}°</b>`)}
    ${optRow('Show the frame in FPV', 'Your whoop’s own ducts and props at the edge of the picture (H while flying). Off: a clean picture', garSw('id="gShowFrame"', showFrame), { chk: true })}
    <p class="oNote gLoose">The camera’s look (clean, analog, HD) and video breakup are in Options → Graphics.</p>`;
}
const garSegRow = (name, help, key, opts, cur) => optRow(name, help, advSeg(key, opts, cur));
const LPF_TYPES = [
  ['PT1', 'PT1'],
  ['PT2', 'PT2'],
  ['PT3', 'PT3'],
  ['BIQUAD', 'BIQUAD']
];
function garAirmodeRow(on) {
  const status = `<strong aria-hidden="true" style="color:${on ? 'inherit' : 'var(--warn, #ffc66a)'}">${on ? 'On' : 'Off'}</strong>`;
  const toggle = garSw('data-tb="airmode" aria-label="Airmode"', on);
  return optRow(
    'Airmode',
    'On keeps full steering when you cut the throttle. With Airmode off, you get just 5% steering at zero throttle and full steering again at about 24% throttle.',
    status + toggle,
    { chk: true }
  );
}
function garTuneHtml() {
  const pidRow = ax =>
    `<tr><td>${ax}</td>${['p', 'i', 'd', 'f'].map(k => `<td><input type=number data-pid="${ax}.${k}" value="${tune.pid[ax][k]}"></td>`).join('')}</tr>`;
  return `<h3>Flying</h3>
    ${optRow('3D mode', 'Reversible motors: the throttle’s middle is zero thrust and below it the motors push the other way, so the whoop can fly upside down. Same as the 3 key while flying (1 acro, 2 angle)', garSw('data-t3d', tune.flightMode === '3d'), { chk: true })}
    ${optRow('Battery life', 'On: the pack runs down as you fly and sags near the end; when it browns out the quad drops (B for a fresh pack). Off: it never runs down', garSw('data-tb="batteryLife"', tune.batteryLife === true), { chk: true })}
    ${garAirmodeRow(tune.airmode)}
    <h3>Throttle</h3>
    ${optRow('Motor idle', 'How fast the props turn at zero throttle, in percent. Higher holds the quad steadier in drops; too high and it floats', `<input type=number step=0.1 data-t="idle" data-scale="100" value="${(tune.idle * 100).toFixed(1)}">`)}
    ${optRow('Throttle mid', 'Where on the stick the soft part of the throttle curve sits (0 to 1). Set it to your hover', `<input type=number step=0.01 data-t="thrMid" value="${tune.thrMid}">`)}
    ${optRow('Throttle expo', 'How soft the throttle is round that point (0 to 1): more makes holding a height easier', `<input type=number step=0.01 data-t="thrExpo" value="${tune.thrExpo}">`)}
    <h3>PIDs</h3>
    ${optRow('PID table', 'How hard the flight controller holds the rate you ask for. P: grip. I: holding against a steady push. D: damping. FF: how sharply it follows the stick', `<table class="tt gRateT"><tr><th></th><th>P</th><th>I</th><th>D</th><th>FF</th></tr>${AX3.map(pidRow).join('')}</table>`, { wide: true })}
    ${optRow('I-term relax', 'Stops the I-term winding up in fast moves, so flips and rolls end without a bounce back', garSw('data-tb="itermRelax"', tune.itermRelax), { chk: true })}
    ${ADV_SL.extras.slice(0, 4).map(advSlider).join('')}
    <h3>Throttle helpers</h3>
    ${ADV_SL.extras.slice(4).map(advSlider).join('')}
    ${garSegRow(
      'TPA mode',
      'tpa_mode: which gains fade at high throttle',
      'tpaMode',
      [
        ['D', 'D only'],
        ['PD', 'P and D']
      ],
      tune.tpaMode || 'D'
    )}
    <h3>Filters</h3>
    <p class="oNote gLoose">The flight controller’s filters, as Betaflight has them. Lower cutoffs are smoother and laggier. The sim has no motor noise to filter, so here they shape only the lag and the softness.</p>
    ${ADV_SL.filters.slice(0, 3).map(advSlider).join('')}
    ${garSegRow('Gyro lowpass 1 type', 'gyro_lpf1_type', 'gyroLpfType', LPF_TYPES, tune.gyroLpfType || 'PT1')}
    ${garSegRow('Gyro lowpass 2 type', 'gyro_lpf2_type', 'gyroLpf2Type', LPF_TYPES, tune.gyroLpf2Type || 'PT1')}
    ${advSlider(['gyroLpfExpo', 'Gyro dynamic curve', 0, 10, 1, 1, '', 'gyro_lpf1_dyn_expo: how early in the throttle the dynamic filter opens', 5])}
    ${ADV_SL.filters.slice(3).map(advSlider).join('')}
    ${garSegRow('D-term lowpass 1 type', 'dterm_lpf1_type', 'dtermLpfType', LPF_TYPES, tune.dtermLpfType || 'PT1')}
    ${garSegRow('D-term lowpass 2 type', 'dterm_lpf2_type', 'dtermLpf2Type', LPF_TYPES, tune.dtermLpf2Type || 'PT1')}
    ${advSlider(['dtermLpfExpo', 'D-term dynamic curve', 0, 10, 1, 1, '', 'dterm_lpf1_dyn_expo', 5])}
    <div class="row gLoose"><button data-advpreset="bfstock">Betaflight 4.5 stock</button><button data-advpreset="sim" class="ghost">Sim default</button><label class="advFile" title="Reads the Betaflight settings in the log's header (filters, TPA, anti-gravity, thrust linear, boost, PIDs, idle). Nothing leaves the browser.">From my Blackbox log (.bbl)<input type=file id="advBbl" accept=".bbl,.bfl,.txt"></label><button data-gartab="rates" class="ghost">From a diff all ▸</button></div><p class="note gLoose" id="advMsg"></p>
    <h3>Radio link</h3>
    <p class="oNote gLoose">By default your sticks reach the flight controller instantly, which is crisper than any real quad. Try "Real radio feel" if the sim feels harsher than your quad on the same rates.</p>
    ${garSegRow(
      'Radio link rate',
      'How many times a second the radio sends the sticks',
      'rcLinkHz',
      [
        [0, 'ideal'],
        [50, '50'],
        [150, '150'],
        [250, '250'],
        [500, '500'],
        [1000, '1000 Hz']
      ],
      +tune.rcLinkHz || 0
    )}
    ${advSlider(['rcDelayMs', 'Link delay', 0, 80, 1, 1, ' ms', 'How late the sticks arrive: radio plus receiver', 0])}
    ${garSegRow(
      'Stick smoothing',
      'Rounds off the steps between radio packets',
      'rcSmooth',
      [
        ['sim', 'sim (light)'],
        ['off', 'off'],
        ['auto', 'Betaflight auto']
      ],
      tune.rcSmooth || 'sim'
    )}
    ${tune.rcSmooth === 'auto' ? advSlider(['rcSmoothFactor', 'Auto smoothing factor', 0, 250, 5, 1, '', 'rc_smoothing_auto_factor (30 stock)', 30]) : ''}
    <div class="row gLoose"><button id="gLinkReal">Real radio feel</button><button id="gLinkIdeal" class="ghost">Back to ideal</button></div>
    <div class="row gLoose gFoot"><button id="gReset" class="ghost">Reset rates, tune and feel to the defaults</button></div>`;
}
function garFeelHtml() {
  return `<h3>In the air</h3>
    <p class="oNote gLoose">How the whoop behaves, on top of your parts. 100 % is the sim as built from the parts (Weight defaults to 90 %: real whoops hover like that in their Blackbox logs).</p>
    ${FEEL.map(([k, name, help]) => {
      const v = Math.round((+tune[k] || (tune[k] === 0 ? 0 : 1)) * 100),
        [lo, hi] = S.FEEL_KEYS[k];
      return optRow(
        name,
        help,
        `<input type=range data-feel="${k}" min=${lo * 100} max=${hi * 100} step=5 value="${v}"><b class="gVal" id="gFeelV-${k}">${v}%</b>`
      );
    }).join('')}
    <h3>Near things</h3>
    ${advSlider(['wallGrip', 'Wall grip', 0.2, 1.4, 0.05, 100, '%', 'How hard the ducts grip a wall: push into one and the whoop sticks there. The default 90 % is TPU ducts on a wall; 45 % slides down', WALL_GRIP_DEF])}
    ${advSlider(['wallPull', 'Wall pull', 0, 2, 0.1, 100, '%', 'A whoop hovering right beside a wall is drawn toward it, gone by a few centimetres. From measurements on a small ducted quad. 0 % is none', WALL_PULL_DEF])}
    ${advSlider(['ceilPull', 'Ceiling pull', 0, 2, 0.1, 100, '%', 'Right under a ceiling the props lift a little more, so the whoop is drawn up into it. 0 % is none', CEIL_PULL_DEF])}
    ${advSlider(['deadSpin', 'Disarmed spin drag', 0.02, 1, 0.02, 100, '%', 'How much the air slows a tumbling quad with its motors off. The default 10 % lets a disarmed flip or roll carry right round, for the disarm tricks', DEAD_SPIN_DEF])}
    <h3>Props and battery</h3>
    ${advSlider(['propCt', 'Prop grip', 0.8, 2, 0.01, 100, '%', 'How much thrust the props make per turn: more grip, lower rpm in a hover. The default 131 % hovers an Air65 near a real one’s rpm', PROP_FIT.ct])}
    ${advSlider(['propCq', 'Prop load', 0.8, 8, 0.05, 100, '%', 'How hard the props are to turn: more load, lower top rpm and more current', PROP_FIT.cq])}
    ${advSlider(['drain', 'Battery drain', 1, 5, 0.1, 1, '×', 'How hard the motors pull on the pack (with Battery life on). The default 2.4× is what real whoops draw: a 300 mAh pack lasts about 4 minutes', DRAIN_DEF])}
    ${garSegRow(
      'Prop thrust in moving air',
      'Momentum theory works out the air flowing through the props: a climb loses less thrust and flying forward gives a little lift. Hover is the same either way',
      'inflow',
      [
        [1, 'Momentum theory'],
        [0, 'Straight line (old)']
      ],
      tune.inflow ? 1 : 0
    )}
    <div class="row gLoose"><button data-advreset="feel" class="ghost">Feel back to the defaults</button><button data-advfeel="logload" class="ghost" title="Fitted to the owner's Air65 Blackbox logs (2026-11-27): the motors' rpm at every throttle, the hover rpm and the current drawn match the logs; the whoop punches about half as hard (thrust to weight about 3)">Logged Air65 load</button></div>
    <h3>Wobble and lag</h3>
    <p class="oNote gLoose">The life a real whoop has in the air, fitted from real Blackbox logs. The defaults are the owner’s own tuning.</p>
    ${ADV_SL.wobble.map(advSlider).join('')}
    <div class="row gLoose"><button data-advreset="wobble" class="ghost">Wobble back to the defaults</button><button data-advpreset="fit30k" class="ghost" title="Fitted to a real 30000KV whoop's Blackbox logs: wobble 225 % at 100 ms, on movement">Real 30000KV whoop</button><button data-advpreset="logfit" class="ghost" title="The same wobble with 3 ms of motor / ESC delay (the owner's Air2 build)">Laggier whoop (+3 ms)</button><button data-advpreset="calm" class="ghost" title="The old smooth sim with a hint of wobble">Calm</button></div>`;
}
const GAR_HTML = { whoop: garWhoopHtml, rates: garRatesHtml, camera: garCameraHtml, tune: garTuneHtml, feel: garFeelHtml };
// ---------------------------------------------------------------- the screen
function renderGarage() {
  const side = $('#gSide'),
    body = $('#gBody');
  if (!side || !body) return;
  if (!GAR_HTML[GAR.tab]) GAR.tab = 'whoop';
  if (!$('#gPreviewBox')) side.innerHTML = '<div id="gPreviewBox"></div><div id="gSideInfo"></div>'; // the picture's box is made once and stays
  $('#gSideInfo').innerHTML = garSideHtml();
  const q = GAR.q.trim().toLowerCase();
  $('#gTabs').innerHTML = GAR_TABS.map(
    ([k, l]) => `<button data-gartab="${k}" class="${!q && GAR.tab === k ? 'on' : ''}">${l}</button>`
  ).join('');
  body.classList.toggle('searching', !!q);
  body.innerHTML = q
    ? GAR_TABS.map(([k, l]) => `<section data-gt="${k}"><h2 class="gSecName">${l}</h2>${GAR_HTML[k]()}</section>`).join('') +
      '<p class="oNote hide" id="gNoHit">Nothing in the Garage matches that.</p>'
    : `<section data-gt="${GAR.tab}">${GAR_HTML[GAR.tab]()}</section>`;
  if (q) {
    let all = false;
    for (const s of body.querySelectorAll('section')) {
      let any = false;
      for (const r of s.querySelectorAll('[data-q]')) {
        const hit = q.split(/\s+/).every(w => r.dataset.q.includes(w));
        r.classList.toggle('hide', !hit);
        any = any || hit;
      }
      s.classList.toggle('hide', !any);
      all = all || any;
    }
    $('#gNoHit').classList.toggle('hide', all);
  }
  GAR.last = { spec: JSON.stringify(spec), snap: garSnap() };
  GAR.dot = '';
  drawRateCurve();
  garagePreviewRefresh();
  garTick();
}
function renderAdv() {
  renderGarage(); // the old popup's handlers (menus.js) redraw through here
}
document.addEventListener('input', e => {
  if (e.target.id !== 'gSearch') return;
  GAR.q = e.target.value;
  renderGarage();
});
document.addEventListener('change', e => {
  const t = e.target;
  if (!t || !t.closest || !t.closest('#garage')) return;
  if (t.dataset.tb === 'airmode') {
    const status = t.previousElementSibling;
    status.textContent = t.checked ? 'On' : 'Off';
    status.style.color = t.checked ? 'inherit' : 'var(--warn, #ffc66a)';
  }
  if (t.dataset.look || t.dataset.t === 'camTilt') garagePreviewRefresh(); // the picture follows colours and the camera's tilt
  if (t.dataset.feel || t.dataset.adv === 'propCt' || t.dataset.adv === 'propCq') $('#gSideInfo').innerHTML = garSideHtml(); // the bars follow the feel
  if (t.id === 'gSetup' && t.value) {
    const s = garSetups().find(x => x.name === t.value);
    if (s) garSetupApply(s, `Loaded "${s.name}".`);
  }
});
document.addEventListener('click', e => {
  const t = e.target && e.target.closest ? e.target.closest('button') : null;
  if (!t || !t.closest('#garage')) return;
  if (t.dataset.gartab) {
    GAR.tab = t.dataset.gartab;
    store.set('garTab', GAR.tab);
    GAR.q = '';
    const s = $('#gSearch');
    if (s) s.value = '';
    renderGarage();
    $('#garage .panel').scrollTop = 0;
  }
  if (t.dataset.partpick) {
    const [cat, k] = t.dataset.partpick.split(':');
    if (!GAR_GROUP[cat] || !S.PARTS[GAR_GROUP[cat]][k] || spec[cat] === k) return;
    spec[cat] = k;
    applyParts();
  }
  if (t.id === 'gCmpUndo' && GAR.cmp) {
    spec = { ...GAR.cmp.spec };
    GAR.cmp = null;
    GAR.last = null;
    applyParts();
  }
  if (t.dataset.rax) {
    GAR.ax = t.dataset.rax;
    for (const b of document.querySelectorAll('[data-rax]')) b.classList.toggle('on', b.dataset.rax === GAR.ax);
    drawRateCurve();
  }
  if (t.dataset.ratepreset && RATE_PRESETS[t.dataset.ratepreset]) {
    const p = RATE_PRESETS[t.dataset.ratepreset];
    tune.ratesType = 'ACTUAL';
    for (const ax of AX3) Object.assign(tune.rates[ax], { center: p[1], max: p[2], expo: p[3] });
    tune.rateProfile = '';
    saveTune();
    renderGarage();
  }
  if (t.id === 'gCliCopy') {
    const txt = garCli();
    (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(
      () => {
        t.textContent = 'Copied ✓';
        setTimeout(() => (t.textContent = 'Copy as CLI'), 1800);
      },
      () => prompt('Rates for the Betaflight CLI (copy them):', txt)
    );
  }
  if (t.id === 'gSetupSave') garSetupSave();
  if (t.id === 'gSetupDel') {
    const name = $('#gSetup').value;
    if (name && confirm(`Delete the saved setup "${name}"?`)) {
      const result = garWriteSetups(null, name);
      if (result.ok) renderGarage();
      garSetupMsg(result.message);
    }
  }
  if (t.id === 'gSetupCopy') garSetupCopy();
  if (t.id === 'gSetupPaste') garSetupPaste();
});
// ---------------------------------------------------------------- setups: whoop + colours + rates + camera + tune + feel under one name
// Kept in this browser (`store 'setups'`, 30) and shareable as a code: PWSETUP1-<deflated JSON, base64url>. A code is other
// people's text: garSetupClean keeps only known parts, known settings of the right type inside their ranges, and nothing else.
// The flight mode (acro / angle / 3D) is not part of a setup: it is how you are flying today, and it has its own keys.
const GS_CODE = /^PWSETUP1-([A-Za-z0-9_-]{8,60000})$/;
const GS_ENUM = {
  ratesType: ['ACTUAL', 'BETAFLIGHT', 'KISS'],
  gyroLpfType: ['PT1', 'PT2', 'PT3', 'BIQUAD'],
  gyroLpf2Type: ['PT1', 'PT2', 'PT3', 'BIQUAD'],
  dtermLpfType: ['PT1', 'PT2', 'PT3', 'BIQUAD'],
  dtermLpf2Type: ['PT1', 'PT2', 'PT3', 'BIQUAD'],
  tpaMode: ['D', 'PD'],
  rcSmooth: ['sim', 'off', 'auto']
};
const GS_BOOL = ['airmode', 'itermRelax', 'batteryLife'];
function garNumKeys() {
  const o = {
    idle: [0, 0.3],
    thrMid: [0, 1],
    thrExpo: [0, 1],
    camTilt: [0, 80],
    camFov: [60, 170],
    wallGrip: [0.2, 1.4],
    wallPull: [0, 2],
    ceilPull: [0, 2],
    deadSpin: [0.02, 1],
    drain: [1, 5],
    propCt: [0.8, 2],
    propCq: [0.8, 8],
    propFM: [0.05, 1],
    inflow: [0, 1],
    gyroLpfExpo: [0, 10],
    dtermLpfExpo: [0, 10],
    rcDelayMs: [0, 80],
    rcSmoothFactor: [0, 250],
    rcLinkHz: [0, 1000]
  };
  for (const d of [...ADV_SL.wobble, ...ADV_SL.filters, ...ADV_SL.extras]) o[d[0]] = [d[2], d[3]];
  for (const [k, r] of Object.entries(S.FEEL_KEYS)) o[k] = r;
  return o;
}
function garSetupClean(j) {
  if (!j || typeof j !== 'object' || !j.spec || typeof j.spec !== 'object' || !j.tune || typeof j.tune !== 'object') return null;
  const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k),
    num = (v, lo, hi) => (typeof v === 'number' && isFinite(v) ? Math.max(lo, Math.min(hi, v)) : undefined);
  const sp = {};
  for (const k of GAR_PARTK) {
    if (typeof j.spec[k] !== 'string' || !has(S.PARTS[GAR_GROUP[k]], j.spec[k])) return null;
    sp[k] = j.spec[k];
  }
  if (j.spec.canopy !== 'strap' && has(S.PARTS.canopies, j.spec.canopy)) sp.canopy = j.spec.canopy;
  if (has(S.PARTS.cameras, j.spec.camera)) sp.camera = j.spec.camera;
  if (j.spec.look && typeof j.spec.look === 'object') {
    const l = {};
    for (const k of ['frame', 'canopy', 'props'])
      if (typeof j.spec.look[k] === 'string' && /^#[0-9a-f]{6}$/i.test(j.spec.look[k])) l[k] = j.spec.look[k];
    if (j.spec.look.clear === true) l.clear = true;
    if (Object.keys(l).length) sp.look = l;
  }
  const t = j.tune,
    T = {};
  for (const [k, [lo, hi]] of Object.entries(garNumKeys())) {
    const v = num(t[k], lo, hi);
    if (v !== undefined) T[k] = v;
  }
  for (const k of GS_BOOL) if (typeof t[k] === 'boolean') T[k] = t[k];
  for (const [k, list] of Object.entries(GS_ENUM)) if (list.includes(t[k])) T[k] = t[k];
  const dr = S.defaultTune();
  if (t.rates && typeof t.rates === 'object') {
    T.rates = {};
    for (const ax of AX3) {
      const r = (t.rates[ax] && typeof t.rates[ax] === 'object' && t.rates[ax]) || {},
        d = dr.rates[ax];
      T.rates[ax] = {
        center: num(r.center, 0, 1998) ?? d.center,
        max: num(r.max, 0, 1998) ?? d.max,
        expo: num(r.expo, 0, 1) ?? d.expo,
        rcRate: num(r.rcRate, 0.01, 2.55) ?? d.rcRate,
        superRate: num(r.superRate, 0, 0.99) ?? d.superRate,
        rcExpo: num(r.rcExpo, 0, 1) ?? d.rcExpo
      };
    }
  }
  if (t.pid && typeof t.pid === 'object') {
    T.pid = {};
    for (const ax of AX3) {
      const r = (t.pid[ax] && typeof t.pid[ax] === 'object' && t.pid[ax]) || {};
      T.pid[ax] = {};
      for (const k of ['p', 'i', 'd', 'f']) T.pid[ax][k] = num(r[k], 0, 500) ?? dr.pid[ax][k];
    }
  }
  const name =
    typeof j.name === 'string'
      ? j.name
          .replace(/[\u0000-\u001f<>"&]/g, '')
          .trim()
          .slice(0, 30)
      : '';
  const result = { name, spec: sp, tune: T };
  const v = j.video;
  if (v && typeof v.frame === 'boolean' && typeof v.breakup === 'boolean' && ['clean', 'analog', 'hd'].includes(v.look))
    result.video = { frame: v.frame, look: v.look, breakup: v.breakup };
  return result;
}
function garSetups() {
  const a = store.get('setups', []);
  return Array.isArray(a)
    ? a
        .map(garSetupClean)
        .filter(x => x && x.name)
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];
}
const garSetupNow = name => garSetupClean({ name, spec, tune, video: typeof labBridge === 'undefined' ? undefined : labBridge.video });
const garSetupSig = s => JSON.stringify([s.spec, s.tune]);
function garSetupCur(list) {
  const now = garSetupNow('x');
  if (!now) return '';
  const sig = garSetupSig(now);
  return (list.find(x => garSetupSig(x) === sig) || {}).name || '';
}
function garSetupMsg(txt) {
  const m = $('#gSetupMsg');
  if (m) m.textContent = txt;
}
function garSetupSummary(s) {
  const parts = GAR_PARTK.map(k => S.PARTS[GAR_GROUP[k]][s.spec[k]].name)
    .concat(S.PARTS.cameras[fittedCamera(s.spec)].name)
    .join(' · ');
  const t = s.tune;
  const rates = AX3.map(ax => {
    const r = t.rates[ax];
    return ax + ' ' + (t.ratesType === 'ACTUAL' ? [r.center, r.max, r.expo] : [r.rcRate, r.superRate, r.rcExpo]).join('/');
  });
  return `${parts}. ${t.ratesType} rates · ${rates.join(' · ')}. Tilt ${t.camTilt}° · FOV ${t.camFov}° · Airmode ${t.airmode ? 'on' : 'off'}.`;
}
// Read the original list before writing. The picker intentionally filters entries
// this version cannot load, and saving must preserve them and any additional fields.
function garWriteSetups(setup, removeName, previous) {
  const failed = { ok: false, message: 'Could not update setups. Check browser storage and try again.' };
  try {
    const raw = localStorage.getItem('pw.setups');
    const list = raw === null ? [] : JSON.parse(raw);
    if (!Array.isArray(list)) return failed;
    if (previous) {
      // A named save updates only the record the pilot actually opened.
      const index = list.findIndex(x => garSetupClean(x)?.name === previous.name);
      const current = garSetupClean(list[index]);
      if (!current || setup.name !== previous.name || garSetupSig(current) !== garSetupSig(previous) ||
          (current.video && JSON.stringify(current.video) !== JSON.stringify(previous.video)))
        return { ok: false, message: 'This setup changed elsewhere. Reopen Garage or save a copy.' };
      list[index] = { ...list[index], ...setup };
    } else if (setup) {
      if (list.some(x => x?.name === setup.name || garSetupClean(x)?.name === setup.name))
        return { ok: false, message: 'That name is already saved. Choose a new name to keep both.' };
      if (list.length >= 30) return { ok: false, message: 'All 30 slots are full. Copy a setup code or free a slot in My setups.' };
      list.push(setup);
    } else {
      const index = list.findIndex(x => garSetupClean(x)?.name === removeName);
      if (index < 0) return failed;
      list.splice(index, 1);
    }
    localStorage.setItem('pw.setups', JSON.stringify(list));
  } catch {
    return failed;
  }
  return { ok: true, message: setup ? `Saved "${setup.name}". ${garSetupSummary(setup)}` : `Deleted "${removeName}".` };
}
function garSaveCurrent(name) {
  const setup = garSetupNow(name);
  if (!setup) return { ok: false, message: 'Check the fitted parts before saving.' };
  if (!setup.name) return { ok: false, message: 'Give the setup a name first.' };
  return garWriteSetups(setup);
}
function garSetupSave() {
  const field = $('#gSetupName');
  const result = garSaveCurrent(field.value);
  if (result.ok) renderGarage();
  else field.select();
  garSetupMsg(result.message);
}
function garSetupApply(s, msg) {
  if (s.video) labBridge.video = s.video;
  const mode = tune.flightMode;
  spec = JSON.parse(JSON.stringify(s.spec));
  tune = Object.assign(garTuneDefaults(), JSON.parse(JSON.stringify(s.tune)));
  if (mode) tune.flightMode = mode;
  tune.rateProfile = '';
  GAR.cmp = null;
  GAR.last = null;
  saveTune();
  applyParts();
  garSetupMsg(msg);
}
async function garSetupCopy() {
  const s = garSetupNow(($('#gSetupName').value || '').trim() || 'setup');
  if (!s) return;
  let code = '';
  try {
    const z = await meZip(new TextEncoder().encode(JSON.stringify({ format: 'pro-whooper-setup/1', ...s })), CompressionStream);
    let bin = '';
    for (let i = 0; i < z.length; i += 0x8000) bin += String.fromCharCode.apply(null, z.subarray(i, i + 0x8000));
    code = 'PWSETUP1-' + btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  } catch {
    garSetupMsg('This browser cannot make setup codes.');
    return;
  }
  try {
    await navigator.clipboard.writeText(code);
    garSetupMsg(`Setup code copied (${code.length} characters). Paste it anywhere; another pilot uses "Paste setup code".`);
  } catch {
    prompt('Setup code (copy it):', code);
  }
}
async function garSetupRead(str) {
  const m = GS_CODE.exec(
    String(str || '')
      .trim()
      .replace(/\s+/g, '')
  );
  if (!m) return null;
  const b = atob(m[1].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((m[1].length + 3) % 4)),
    a = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
  const j = JSON.parse(new TextDecoder().decode(await meZip(a, DecompressionStream)));
  return j && j.format === 'pro-whooper-setup/1' ? garSetupClean(j) : null;
}
async function garSetupPaste() {
  let txt = '';
  try {
    txt = await navigator.clipboard.readText();
  } catch {}
  if (!GS_CODE.test((txt || '').trim().replace(/\s+/g, ''))) txt = prompt('Paste a setup code (PWSETUP1-…):', '') || '';
  if (!txt.trim()) return;
  let s = null;
  try {
    s = await garSetupRead(txt);
  } catch {}
  if (!s) {
    garSetupMsg('That is not a setup code (it starts with PWSETUP1-).');
    return;
  }
  garSetupApply(s, `Loaded ${s.name ? '"' + s.name + '"' : 'the setup'} from its code. Save it to keep it.`);
  const n = $('#gSetupName');
  if (n && s.name) n.value = s.name;
}
window.__pw = window.__pw || {};
window.__pw.garage = { GAR, clean: garSetupClean, read: garSetupRead, cli: garCli, solve: garRateSolve };
