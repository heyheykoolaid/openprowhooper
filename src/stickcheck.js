// ============================================================ Stick check (2026-12-24, after a pilot's stream: their channels were
// mixed up, the throttle read high with the stick down, and they thought they had broken the game)
// Two parts: an offer while flying when the throttle keeps a radio or gamepad from arming (`stickOfferTick`), and a box on top of
// Controls with the live sticks and a four-push setup that finds each stick's channel and direction (`stickStep`, pure).
const STICK_WAIT = 3, // s with the arm switch on and the throttle too high to arm
  STICK_TRIES = 2, // or this many refused presses of an arm button
  STICK_PUSH = 0.6; // of an axis's -1..1 travel away from rest
const STICK_STEPS = [
  ['thr', 'Push the throttle all the way up'],
  ['yaw', 'Push yaw all the way right'],
  ['pitch', 'Push pitch all the way forward'],
  ['roll', 'Push roll all the way right']
];
const SC = { t: 0, tries: 0, asked: false, W: null, undo: null };

// ---- the offer
function stickOfferTick(dt) {
  const el = $('#stickOffer');
  if (!el) return;
  const pad = mode === 'fly' && inputCfg.mode !== 'keyboard' ? readPad() : null;
  if (pad && drone.armed) SC.asked = true; // it arms: these sticks work, nothing to offer any more
  if (!pad || drone.armed || lessonStudio.trick()) {
    el.classList.add('hide');
    return;
  }
  if (SC.asked || drone.crashed) return;
  const P = prof();
  if (!P.arm.toggle && switchOn(pad, P.arm) && !thrArmOk(lastRC.thr)) SC.t += dt;
  if (SC.t < STICK_WAIT && SC.tries < STICK_TRIES) return;
  SC.asked = true;
  el.innerHTML = `<b>Throttle reads ${Math.round(lastRC.thr * 100)}%</b>, and it has to be at the bottom to arm. If your stick is already down, the channels may be mixed up.<span class="row"><button data-sc="open" class="primary">Check my sticks</button><button data-sc="no" class="ghost">Not now</button></span>`;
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

// ---- the box in Controls
const stickCh = i => (inputCfg.mode === 'radio' ? 'CH' + (i + 1) : 'axis ' + i);
function stickBoxHtml() {
  return `<div class="stickBox"><canvas id="scCv" width="300" height="140" aria-label="Your sticks, live"></canvas><div id="scSay">${stickSayHtml()}</div></div>`;
}
function stickSayHtml() {
  const W = SC.W,
    P = prof();
  if (W && !W.rest)
    return `<b>Before you start</b><p>Pull the throttle all the way down, let go of the other stick and leave the switches alone.</p><button data-sc="start" class="primary">Ready</button><button data-sc="cancel" class="ghost">Cancel</button>`;
  if (W)
    return `<b>${W.got.length + 1} of 4 · ${STICK_STEPS[W.got.length][1]}</b><p>${W.got.map((g, n) => `✓ ${STICK_STEPS[n][0] === 'thr' ? 'throttle' : STICK_STEPS[n][0]} ${stickCh(g.i)}`).join(' · ') || 'Only that one stick.'}</p><button data-sc="cancel" class="ghost">Cancel</button>`;
  if (SC.undo && SC.undo.mode === inputCfg.mode) {
    const clash = P.arm.type === 'axis' && Object.values(P.axes).some(a => a.i === P.arm.i);
    return `<b>✓ Sticks set</b><p>Move them: the picture should follow.${clash ? ` Your arm switch is still on ${stickCh(P.arm.i)}, which is a stick: press Detect beside arm and flip the switch.` : ''}</p><button data-sc="undo" class="ghost">Undo</button>`;
  }
  return `<b>Does the picture follow your sticks?</b><p id="scThr"></p><button data-sc="setup">No, set up my sticks</button>`;
}
function stickSay() {
  const el = $('#scSay');
  if (el) el.innerHTML = stickSayHtml();
}
function stickLive(pad) {
  // from liveControls, 20 times a second
  const cv = $('#scCv');
  if (!cv) return;
  if (SC.W && SC.W.mode !== inputCfg.mode) {
    SC.W = null;
    stickSay();
  }
  const rc = fsSticks();
  if (rc) drawSticks(cv, rc, null);
  const el = $('#scThr');
  if (el && rc)
    el.textContent = `Throttle reads ${Math.round(rc.thr * 100)}%. ${thrArmOk(rc.thr) ? 'Low enough to arm.' : 'Too high to arm: with the stick all the way down it should read 0%.'}`;
  const W = SC.W;
  if (!W || !W.rest || !stickStep(W, [...pad.axes])) return;
  if (W.got.length < STICK_STEPS.length) return stickSay();
  const P = prof();
  SC.undo = { mode: inputCfg.mode, axes: P.axes };
  P.axes = stickAxes(W.got, P.axes);
  SC.W = null;
  saveInput();
  renderControls();
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-sc]');
  if (!b) return;
  const a = b.dataset.sc;
  if (a === 'open' || a === 'no') $('#stickOffer').classList.add('hide');
  if (a === 'open') {
    mode = 'paused'; // Back in Controls goes to the pause menu
    openControls();
  }
  if (a === 'setup') SC.W = { mode: inputCfg.mode, rest: null, got: [] };
  if (a === 'start' && SC.W) {
    const pad = readPad();
    if (pad) SC.W.rest = [...pad.axes];
  }
  if (a === 'cancel') SC.W = null;
  if (a === 'undo' && SC.undo && prof()) {
    prof().axes = SC.undo.axes;
    SC.undo = null;
    saveInput();
    renderControls();
  }
  if (a === 'setup' || a === 'start' || a === 'cancel') stickSay();
});
