// ============================================================ Stick check (2026-12-24, after a pilot's stream: their channels were
// mixed up, the throttle read high with the stick down, and they thought they had broken the game)
// Offer once per radio and separately on blocked arming. Collect a draft in Controls and commit it only on Apply.
const STICK_WAIT = 3, // s with the arm switch on and the throttle too high to arm
  STICK_TRIES = 2, // or this many refused presses of an arm button
  STICK_PUSH = 0.6; // of an axis's -1..1 travel away from rest
const STICK_STEPS = [
  ['thr', 'Push the throttle all the way up'],
  ['yaw', 'Push yaw all the way right'],
  ['pitch', 'Push pitch all the way forward'],
  ['roll', 'Push roll all the way right']
];
const SC = { t: 0, tries: 0, asked: false, W: null, undo: null, device: null, seen: new Set(), waitOff: false, controls: false };

// The browser exposes a model ID, not a serial number. Reconnecting in a new USB slot keeps the same ID.
function stickFirstVisit(pad) {
  if (inputCfg.mode !== 'radio' || !pad.id || SC.seen.has(pad.id)) return false;
  SC.seen.add(pad.id);
  const key = 'stickSeen.' + pad.id;
  if (store.get(key, false)) return false;
  store.set(key, true);
  return true;
}
function stickOfferTick(dt) {
  const el = $('#stickOffer');
  if (!el) return;
  const pad = mode === 'fly' && inputCfg.mode !== 'keyboard' ? readPad() : null;
  if (!pad || drone.crashed || lessonStudio.trick()) {
    el.classList.add('hide');
    return;
  }
  if (SC.device !== pad.id) {
    SC.device = pad.id;
    SC.t = SC.tries = 0;
    SC.asked = false;
    el.classList.add('hide');
  }
  if (drone.armed) {
    SC.asked = true;
    el.classList.add('hide');
    return;
  }
  const first = stickFirstVisit(pad);
  const P = prof();
  if (!P.arm.toggle && switchOn(pad, P.arm) && !thrArmOk(lastRC.thr)) SC.t += dt;
  else SC.t = 0;
  const blocked = !SC.asked && (SC.t >= STICK_WAIT || SC.tries >= STICK_TRIES);
  if (!first && !blocked) return;
  if (blocked) SC.asked = true;
  const text = blocked
    ? `<b>Throttle reads ${Math.round(lastRC.thr * 100)}%</b>, and it has to be at the bottom to arm. If your stick is already down, the channels may be mixed up.`
    : '<b>New radio</b> Check your sticks and arm switch before flying?';
  el.innerHTML =
    text +
    `<span class="row"><button data-sc="open" class="primary">Check my sticks</button><button data-sc="no" class="ghost">Skip</button></span>`;
  el.classList.remove('hide');
}

// ---- the setup: rest = every axis with the throttle down and the other sticks let go. One push per step; true when a step is done
function stickStep(W, axes) {
  let i = -1,
    d = STICK_PUSH;
  axes.forEach((v, a) => {
    const m = Math.abs(v - W.rest[a]);
    if (m > d && !W.got.some(g => g.i === a)) {
      d = m;
      i = a;
    }
  });
  if (i < 0) return false;
  W.got.push({ i, inv: axes[i] < W.rest[i] });
  return true;
}
// the found channels as a profile's axes; a channel keeps the end points it was calibrated with
function stickAxes(got, old) {
  const out = {};
  STICK_STEPS.forEach(([k], n) => {
    const was = Object.values(old).find(a => a.i === got[n].i);
    out[k] = { i: got[n].i, inv: got[n].inv, min: was ? was.min : -1, max: was ? was.max : 1 };
  });
  return out;
}

// Take a fresh baseline with the switch OFF. A stick returning to centre cannot become the arm switch.
function stickArm(W, pad) {
  const i = pad.buttons.findIndex((b, n) => b.pressed && !W.buttons[n]);
  if (i >= 0) {
    const old = prof().arm;
    const toggle = old.type === 'button' && old.i === i ? !!old.toggle : W.mode === 'gamepad';
    return { type: 'button', i, toggle };
  }
  const a = pad.axes.findIndex((v, n) => !W.got.some(g => g.i === n) && Math.abs(v - W.off[n]) > STICK_PUSH);
  if (a >= 0) return { type: 'axis', i: a, th: (pad.axes[a] + W.off[a]) / 2, inv: pad.axes[a] < W.off[a] };
  return null;
}
function stickMatches(w, pad) {
  return w && pad && w.mode === inputCfg.mode && w.id === pad.id && w.index === pad.index;
}
function stickReady(W, pad) {
  return !switchOn(pad, W.arm) && Math.abs(pad.axes[W.got[0].i] - W.rest[W.got[0].i]) < 0.15;
}
function stickCancel() {
  if (SC.W) {
    SC.W = null;
    armReady = false;
    SC.waitOff = true; // even Cancel or Escape can happen with the old switch still held
  }
}
// ---- the box in Controls
const stickCh = i => (inputCfg.mode === 'radio' ? 'CH' + (i + 1) : 'axis ' + i);
function stickBoxHtml() {
  return `<div class="stickBox"><canvas id="scCv" width="300" height="140" aria-label="Your sticks, live"></canvas><div id="scSay" aria-live="polite">${stickSayHtml()}</div></div>`;
}
function stickSayHtml() {
  const W = SC.W;
  const button = (key, text) => `<button data-sc="${key}" class="primary">${text}</button>`;
  const cancel = '<button data-sc="cancel" class="ghost">Cancel</button>';
  if (!W) {
    if (stickMatches(SC.undo, readPad()))
      return '<b>✓ Sticks and arm set</b><p>Check the picture and the arm indicator below.</p><button data-sc="undo" class="ghost">Undo</button>';
    return `<b>Does the picture follow your sticks?</b><p id="scThr"></p>${button('setup', 'Set up sticks and arm')}`;
  }
  if (!W.rest)
    return `<b>Before you start</b><p>Lower the throttle fully, centre the other sticks and turn arm off. Arming is disabled during this check.</p>${button('start', 'Ready')}${cancel}`;
  const found = W.got.map((g, n) => `${n ? STICK_STEPS[n][0] : 'throttle'} ${stickCh(g.i)}`).join(' · ');
  if (W.got.length < STICK_STEPS.length)
    return `<b>${W.got.length + 1} of 5 · ${STICK_STEPS[W.got.length][1]}</b><p>${found || 'Move only that stick.'}</p>${cancel}`;
  if (!W.off)
    return `<b>5 of 5 · Arm switch</b><p>Lower throttle and turn arm OFF, then press Ready.</p>${button('off', 'Ready')}${cancel}`;
  if (!W.arm) {
    const old = prof().arm;
    const clash = old.type === 'axis' && W.got.some(g => g.i === old.i);
    return `<b>Turn arm ON or press the arm button</b><p>Your quad will stay disarmed.</p>${clash ? '' : button('keep', 'Keep current arm mapping')}${cancel}`;
  }
  const arm = W.arm.type === 'axis' ? stickCh(W.arm.i) + (W.arm.inv ? ' (inverted)' : '') : 'button ' + W.arm.i;
  return `<b>Review your controls</b><p>${found} · arm ${arm}</p>${W.ready ? button('apply', 'Apply controls') : '<p>Turn arm off or release the button and lower the throttle.</p>'}${button('retry', 'Try arm again')}${cancel}`;
}
function stickSay() {
  const el = $('#scSay');
  if (el) el.innerHTML = stickSayHtml();
}
function stickLive(pad) {
  const W = SC.W;
  if (W && !stickMatches(W, pad)) {
    stickCancel();
    return renderControls();
  }
  const cv = $('#scCv');
  if (!cv || !pad) return;
  const rc = fsSticks();
  if (rc) drawSticks(cv, rc, null);
  const el = $('#scThr');
  if (el && rc)
    el.textContent = `Throttle reads ${Math.round(rc.thr * 100)}%. ${thrArmOk(rc.thr) ? 'Low enough to arm.' : 'Too high to arm: with the stick all the way down it should read 0%.'}`;
  if (!W || !W.rest) return;
  if (W.got.length < STICK_STEPS.length) {
    if (stickStep(W, pad.axes)) stickSay();
    return;
  }
  if (!W.off) return;
  if (!W.arm) W.arm = stickArm(W, pad);
  if (!W.arm) return;
  const ready = stickReady(W, pad);
  if (ready !== W.ready) {
    W.ready = ready;
    stickSay();
  }
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sc]');
  if (!b) return;
  const a = b.dataset.sc;
  if (a === 'open' || a === 'no') $('#stickOffer').classList.add('hide');
  if (a === 'no') return;
  if (a === 'open') {
    mode = 'paused';
    return openControls();
  }
  const pad = readPad(),
    P = prof(),
    W = SC.W;
  if (a === 'cancel' || !pad || !P || (W && !stickMatches(W, pad))) {
    stickCancel();
    return renderControls();
  }
  const device = { mode: inputCfg.mode, id: pad.id, index: pad.index };
  if (a === 'setup') {
    stickFirstVisit(pad);
    detecting = calib = null;
    SC.W = { ...device, rest: null, got: [] };
    return renderControls();
  }
  if (a === 'undo' && stickMatches(SC.undo, pad)) {
    P.axes = SC.undo.axes;
    P.arm = SC.undo.arm;
    SC.undo = null;
    SC.waitOff = true;
    saveInput();
    return renderControls();
  }
  if (!W) return;
  if (a === 'start') W.rest = [...pad.axes];
  if (a === 'off') {
    W.off = [...pad.axes];
    W.buttons = pad.buttons.map(b => b.pressed);
  }
  if (a === 'keep') {
    W.arm = P.arm;
    W.ready = stickReady(W, pad);
  }
  if (a === 'retry') W.off = W.arm = W.ready = null;
  if (a === 'apply' && W.arm && stickReady(W, pad)) {
    SC.undo = { ...device, axes: P.axes, arm: P.arm };
    P.axes = stickAxes(W.got, P.axes);
    P.arm = W.arm;
    stickCancel();
    saveInput();
    return renderControls();
  }
  stickSay();
});
