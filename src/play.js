// ============================================================ audio
let actx = null,
  osc = [],
  gains = [],
  noiseG = null,
  airG = null,
  airBp = null,
  crashAt = null,
  wasArmed = false;
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
  } catch {
    return;
  }
  const master = actx.createGain();
  master.gain.value = store.get('vol', 0.25);
  master.connect(actx.destination);
  window._master = master;
  const buf = actx.createBuffer(1, actx.sampleRate, actx.sampleRate),
    d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  SND.noise = buf;
  SND.rewards = actx.createGain();
  SND.rewards.gain.value = rewardLevel;
  SND.rewards.connect(actx.destination);
  setMotorVoice(motorVoice);
  // Pay synthesis cost once at audio startup, never on the scoring frame.
  try {
    for (const key of [0, 1, 2, 3, 'bank', 'big']) skateCache.set(key, skateBuffer(key));
  } catch (err) {
    console.warn('Some skate cues unavailable', err);
  }
}
function initClassic(master) {
  const buf = SND.noise;
  // Prop sound: a soft-harmonic tone an octave-and-a-bit under the blade-pass whine, plus rushing air that follows
  // the rpm. (The first version was four raw sawtooths at the blade frequency: thin and whiny.)
  const lp = actx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1900;
  lp.Q.value = 0.4;
  lp.connect(master);
  const wave = actx.createPeriodicWave(new Float32Array([0, 0, 0, 0, 0, 0, 0]), new Float32Array([0, 1, 0.55, 0.3, 0.16, 0.08, 0.04]));
  for (let i = 0; i < 4; i++) {
    const o = actx.createOscillator();
    o.setPeriodicWave(wave);
    const g = actx.createGain();
    g.gain.value = 0;
    o.connect(g);
    g.connect(lp);
    o.start();
    osc.push(o);
    gains.push(g);
  }
  const ns = actx.createBufferSource();
  SND.classicNoise = ns;
  ns.buffer = buf;
  ns.loop = true;
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = 900;
  bp.Q.value = 0.6;
  noiseG = actx.createGain();
  noiseG.gain.value = 0;
  ns.connect(bp);
  bp.connect(noiseG);
  noiseG.connect(master);
  ns.start();
  airBp = actx.createBiquadFilter();
  airBp.type = 'bandpass';
  airBp.frequency.value = 500;
  airBp.Q.value = 0.9;
  airG = actx.createGain();
  airG.gain.value = 0;
  ns.connect(airBp);
  airBp.connect(airG);
  airG.connect(master);
  // ---- the rest of the sound (owner, 2026-12-01: "6"): the blade-pass whine each motor really makes (it hardens under load),
  // prop wash as a fluttering rumble, wind that rises in pitch with speed, and one shared noise source for hits and pass-bys

  SND.whBp = actx.createBiquadFilter();
  SND.whBp.type = 'bandpass';
  SND.whBp.frequency.value = 2400;
  SND.whBp.Q.value = 0.7;
  SND.whG = actx.createGain();
  SND.whG.gain.value = 0.55;
  SND.whBp.connect(SND.whG);
  SND.whG.connect(master);
  for (let i = 0; i < 4; i++) {
    const o = actx.createOscillator();
    o.type = 'sawtooth';
    o.frequency.value = 800;
    const g = actx.createGain();
    g.gain.value = 0;
    o.connect(g);
    g.connect(SND.whBp);
    o.start();
    SND.wh.push(o);
    SND.whGs.push(g);
  }
  // the motors' own electrical whine (owner, 2026-12-02, after Over9kfpv's whooplog: a healthy whoop is blade pass plus a whine at
  // the pole-pair count x rotation): a thin triangle tone per motor, 7 pole pairs (whoop motors are 12N14P), quieter than the blades
  SND.ew = [];
  SND.ewGs = [];
  for (let i = 0; i < 4; i++) {
    const o = actx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 2000;
    const g = actx.createGain();
    g.gain.value = 0;
    o.connect(g);
    g.connect(master);
    o.start();
    SND.ew.push(o);
    SND.ewGs.push(g);
  }
  const wlp = actx.createBiquadFilter();
  wlp.type = 'lowpass';
  wlp.frequency.value = 260;
  wlp.Q.value = 0.8;
  SND.washG = actx.createGain();
  SND.washG.gain.value = 0;
  ns.connect(wlp);
  wlp.connect(SND.washG);
  SND.washG.connect(master);
  SND.washLfo = actx.createOscillator();
  SND.washLfo.frequency.value = 11;
  SND.washLfoG = actx.createGain();
  SND.washLfoG.gain.value = 0;
  SND.washLfo.connect(SND.washLfoG);
  SND.washLfoG.connect(SND.washG.gain);
  SND.washLfo.start();
  SND.windBp = bp; // the old speed noise becomes wind: its pitch now rises with speed
}
const SND_POLE_PAIRS = 7;
const SND = { wh: [], whGs: [], noise: null, hitAt: 0, prevC: false, seen: new WeakSet(), lastRpm: 0 };
// a hit on anything: a plastic duct's knock, sharper on hard things, duller on the ground; with the props turning, a short
// buzz of blades touching too. Played from the physics loop, at most every 70 ms.
function audioHit(imp, ground) {
  if (!actx || !SND.noise) return;
  const now = actx.currentTime;
  if (now - SND.hitAt < 0.07 || imp < 0.35) return;
  SND.hitAt = now;
  const a = Math.min(1, imp / 6),
    src = actx.createBufferSource();
  src.buffer = SND.noise;
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.value = ground ? 380 + Math.random() * 120 : 900 + Math.random() * 700;
  bp.Q.value = ground ? 1.2 : 2.5;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.25 + 1.1 * a, now + 0.004);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.06 + 0.1 * a);
  src.connect(bp);
  bp.connect(g);
  g.connect(window._master);
  src.start(now, Math.random() * 0.8);
  src.stop(now + 0.2);
  const rpm = drone.armed ? (Math.max(...drone.motorW.map(Math.abs)) * 60) / (2 * Math.PI) : 0;
  if (rpm > 3000) {
    const o = actx.createOscillator(),
      og = actx.createGain(),
      f = Math.min(900, (rpm / 60) * 0.25);
    o.type = 'square';
    o.frequency.setValueAtTime(f, now);
    o.frequency.exponentialRampToValueAtTime(f * 0.6, now + 0.05);
    og.gain.setValueAtTime(0.06 + 0.12 * a, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    o.connect(og);
    og.connect(window._master);
    o.start(now);
    o.stop(now + 0.07);
  }
}
// the air going past something close: through a gap, under a bar, past a pole (from the detector's passes)
function audioWhoosh(speed) {
  if (!actx || !SND.noise || speed < 3) return;
  const now = actx.currentTime,
    a = Math.min(1, (speed - 3) / 9),
    src = actx.createBufferSource();
  src.buffer = SND.noise;
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(500, now);
  bp.frequency.exponentialRampToValueAtTime(1600 + 1400 * a, now + 0.12);
  bp.frequency.exponentialRampToValueAtTime(400, now + 0.35);
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(0.12 + 0.35 * a, now + 0.1);
  g.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
  src.connect(bp);
  bp.connect(g);
  g.connect(window._master);
  src.start(now, Math.random() * 0.5);
  src.stop(now + 0.42);
}
function audioContact() {
  if (drone.contactThisStep && (!SND.prevC || drone.lastImpact > 1.2)) audioHit(drone.lastImpact || 0, drone.contactGround);
  SND.prevC = drone.contactThisStep;
}
// Crash sounds: a dull thud for everyone... except one pilot.
let audioWasCrashed = false;
function crashThud() {
  const t = actx.currentTime,
    n = Math.floor(actx.sampleRate * 0.22),
    buf = actx.createBuffer(1, n, actx.sampleRate),
    d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
  const src = actx.createBufferSource();
  src.buffer = buf;
  const lp = actx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 420;
  const g = actx.createGain();
  g.gain.value = 1.4;
  src.connect(lp);
  lp.connect(g);
  g.connect(window._master);
  src.start(t);
  const o = actx.createOscillator(),
    og = actx.createGain();
  o.frequency.setValueAtTime(110, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.16);
  og.gain.setValueAtTime(0.7, t);
  og.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
  o.connect(og);
  og.connect(window._master);
  o.start(t);
  o.stop(t + 0.22);
}
function crashFart() {
  const t = actx.currentTime,
    dur = 0.35 + Math.random() * 0.75,
    f0 = 68 + Math.random() * 55;
  const o = actx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * (0.55 + Math.random() * 0.3), t + dur);
  if (Math.random() < 0.35) o.frequency.linearRampToValueAtTime(f0 * 1.5, t + dur + 0.08); // the occasional squeak at the end
  const wob = actx.createOscillator(),
    wobG = actx.createGain();
  wob.frequency.value = 14 + Math.random() * 16;
  wobG.gain.value = 9 + Math.random() * 10;
  wob.connect(wobG);
  wobG.connect(o.frequency);
  const flut = actx.createOscillator(),
    flutG = actx.createGain();
  flut.type = 'square';
  flut.frequency.value = 24 + Math.random() * 26;
  flutG.gain.value = 0.45;
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.55, t + 0.03);
  g.gain.setValueAtTime(0.55, t + dur * 0.7);
  g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.1);
  flut.connect(flutG);
  flutG.connect(g.gain);
  const lp = actx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 520 + Math.random() * 300;
  lp.Q.value = 3;
  const out = actx.createGain();
  out.gain.value = 1.6;
  o.connect(g);
  g.connect(lp);
  lp.connect(out);
  out.connect(window._master);
  for (const x of [o, wob, flut]) {
    x.start(t);
    x.stop(t + dur + 0.15);
  }
}
// The bodega cat (Slackvegan City): completely static, extremely judgmental. Touching it gets a meow and a little burst of
// "meow"s floating up; once a flight, a word from the cat. CAT.ids: the objects marked cat (rebuilt when the world is).
const CAT = { ids: new Set(), prims: null, last: -9, said: false, bursts: [], tex: null };
function catIdsFor() {
  if (CAT.prims !== world.prims) {
    CAT.prims = world.prims;
    CAT.ids = new Set(world.objs.filter(o => o.cat).map(o => o.id));
  }
}
function catMeow(goose) {
  if (!actx) return;
  const t = actx.currentTime,
    f0 = goose ? 250 + Math.random() * 40 : 560 + Math.random() * 140, // TC Warehouse's goose honks lower
    o = actx.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(f0, t);
  o.frequency.linearRampToValueAtTime(f0 * 1.5, t + 0.16);
  o.frequency.linearRampToValueAtTime(f0 * 0.78, t + 0.55);
  const bp = actx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 5;
  bp.frequency.setValueAtTime(900, t);
  bp.frequency.linearRampToValueAtTime(1900, t + 0.18);
  bp.frequency.linearRampToValueAtTime(750, t + 0.55);
  const g = actx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.9, t + 0.05);
  g.gain.setValueAtTime(0.9, t + 0.38);
  g.gain.linearRampToValueAtTime(0.0001, t + 0.62);
  o.connect(bp);
  bp.connect(g);
  g.connect(window._master);
  o.start(t);
  o.stop(t + 0.66);
}
function catHit() {
  const now = performance.now() / 1000;
  if (now - CAT.last < 1.2) return;
  CAT.last = now;
  const cat = world.objs.find(o => CAT.ids.has(o.id)),
    c = cat && cat.vis[0] && cat.vis[0].c,
    goose = !!(cat && cat.goose),
    word = goose ? 'HONK' : 'meow';
  try {
    catMeow(goose);
  } catch {}
  if (!c) return;
  if (CAT.word !== word) {
    CAT.word = word;
    CAT.tex = null;
  }
  if (!CAT.tex) {
    const [cv, g] = cnv(256, 96);
    g.font = "900 64px 'Comic Sans MS', 'Arial Black', sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineWidth = 8;
    g.strokeStyle = '#1a1a1a';
    g.strokeText(word, 128, 50);
    g.fillStyle = '#fff6d8';
    g.fillText(word, 128, 50);
    CAT.tex = new THREE.CanvasTexture(cv);
    CAT.tex.colorSpace = THREE.SRGBColorSpace;
  }
  for (let i = 0; i < 6; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: CAT.tex, transparent: true, depthWrite: false, toneMapped: false }));
    const s = 0.35 + Math.random() * 0.3;
    sp.scale.set(s, s * 0.375, 1);
    sp.position.set(c.x, c.y + 0.4, c.z);
    scene.add(sp);
    CAT.bursts.push({ sp, v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 1.0 + Math.random() * 1.2, -Math.random() * 1.4), age: 0 });
  }
  if (!CAT.said) {
    CAT.said = true;
    flash(
      goose
        ? '<b>THE GOOSE HAS CHOSEN VIOLENCE</b><small>sorry</small>'
        : '<b>THE BODEGA CAT JUDGES YOU</b><small>spiritually costly</small>'
    );
  }
}
// The goal horn (TC Warehouse, owner, 2026-12-07: "if you slide disarm into a net, off goes a big horn"): world.goals are the nets'
// insides; the quad sliding on the floor with the motors off (or re-armed within half a second of it) ends up in one: a long brassy
// horn and GOAL! At most one every 5 s. Scores "He Shoots, He Scores" (ScoreKeeper.goal, on the gap line; owner, 2026-12-08).
const GOAL = { slideT: -9, last: -9 };
function goalTick() {
  const G = world.goals;
  if (!G || !drone || drone.crashed || buzzOn()) return;
  const now = performance.now() / 1000,
    P = drone.pos,
    hs = Math.hypot(drone.vel.x, drone.vel.z);
  if (!drone.armed && drone.contactThisStep && P.y < 0.4 && hs > 0.6) GOAL.slideT = now;
  if (now - GOAL.slideT > 0.6 || now - GOAL.last < 5) return;
  for (const g of G)
    if (P.x > g.x0 && P.x < g.x1 && P.z > g.z0 && P.z < g.z1 && P.y < g.y1) {
      GOAL.last = now;
      try {
        goalHorn();
      } catch {}
      if (mode === 'fly' && !race.on && score) {
        const r = score.goal(G.indexOf(g));
        combo.names.push(`${r.label}${r.repeat ? ' ×' + (r.repeat + 1) : ''}`);
        combo.pts += r.pts;
        combo.lastT = now;
        combo.active = true;
        renderCombo();
        flash(`<b>GOAL!</b><small>he shoots, he scores</small><div class="pRow"><em>+${r.pts}</em></div>`, 'gapPop');
      } else flash('<b>GOAL!</b><small>he shoots, he scores</small>', 'gapPop');
      return;
    }
}
function goalHorn() {
  if (!actx) return;
  const t = actx.currentTime,
    dur = 3.2,
    out = actx.createGain(),
    lp = actx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1400;
  lp.Q.value = 0.8;
  out.gain.setValueAtTime(0.0001, t);
  out.gain.exponentialRampToValueAtTime(0.55, t + 0.12);
  out.gain.setValueAtTime(0.55, t + dur - 0.5);
  out.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  lp.connect(out);
  out.connect(window._master);
  // an arena horn: a low, slightly sour chord of reedy tones that sag a touch as the air runs out
  for (const [f, v] of [
    [116.5, 0.5],
    [146.8, 0.42],
    [174.6, 0.36],
    [233, 0.22]
  ]) {
    for (const det of [-3, 3]) {
      const o = actx.createOscillator(),
        g = actx.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(f * 0.97, t);
      o.frequency.linearRampToValueAtTime(f, t + 0.15);
      o.frequency.linearRampToValueAtTime(f * 0.985, t + dur);
      o.detune.value = det;
      g.gain.value = v / 2;
      o.connect(g);
      g.connect(lp);
      o.start(t);
      o.stop(t + dur + 0.05);
    }
  }
}
function meowTick(dt) {
  catIdsFor();
  for (let i = CAT.bursts.length - 1; i >= 0; i--) {
    const b = CAT.bursts[i];
    b.age += dt;
    b.sp.position.addScaledVector(b.v, dt);
    b.v.y -= 0.6 * dt;
    b.sp.material.opacity = Math.max(0, 1 - b.age / 1.4);
    if (b.age > 1.4) {
      scene.remove(b.sp);
      b.sp.material.dispose();
      CAT.bursts.splice(i, 1);
    }
  }
}
// Per-motor synthesis from the Choppoop listening test. The sim already integrates
// torque, motor inertia and battery sag. Use its actual shaft speeds, including 3D.
const DEFAULT_MOTOR_VOICE = 'classic';
let motorVoice = store.get('motorVoice', DEFAULT_MOTOR_VOICE),
  propAudio = null;
function setMotorVoice(value) {
  motorVoice = value;
  if (!actx) return;
  if (propAudio) {
    for (const source of propAudio.sources) source.stop();
    propAudio.bus.disconnect();
    propAudio = null;
  }
  if (value !== 'classic') {
    try {
      propAudio = makePropAudio();
    } catch (err) {
      console.warn('Using classic motor audio', err);
    }
  }
  if (propAudio && osc.length) {
    for (const source of [...osc, ...SND.wh, ...SND.ew, SND.washLfo, SND.classicNoise]) source.stop();
    osc.length = gains.length = SND.wh.length = SND.whGs.length = 0;
  } else if (!propAudio && !osc.length) initClassic(window._master);
}
function muteClassic() {
  for (const g of [...gains, ...SND.whGs, ...SND.ewGs, airG, noiseG, SND.washG, SND.washLfoG])
    g.gain.setTargetAtTime(0, actx.currentTime, 0.015);
}
// Band-limited air, generated once. Loop at independent offsets rather than generating noise in the flight loop.
function audioBand(n, lo, hi) {
  const rate = actx.sampleRate,
    data = new Float32Array(n);
  let energy = 0;
  for (let i = 0; i < n; i++) data[i] = Math.random() * 2 - 1;
  for (const cutoff of [lo, hi]) {
    const w = (2 * Math.PI * cutoff) / rate,
      cos = Math.cos(w),
      alpha = Math.sin(w) / Math.SQRT2;
    const high = cutoff === lo,
      b0 = ((1 + (high ? cos : -cos)) * 0.5) / (1 + alpha),
      b1 = high ? -2 * b0 : 2 * b0;
    const a1 = (-2 * cos) / (1 + alpha),
      a2 = (1 - alpha) / (1 + alpha);
    let x1 = 0,
      x2 = 0,
      y1 = 0,
      y2 = 0;
    for (let i = 0; i < n; i++) {
      const x = data[i],
        y = b0 * (x + x2) + b1 * x1 - a1 * y1 - a2 * y2;
      x2 = x1;
      x1 = x;
      y2 = y1;
      y1 = y;
      data[i] = y;
    }
  }
  for (const v of data) energy += v * v;
  const scale = Math.sqrt(n / Math.max(energy, 1e-9));
  for (let i = 0; i < n; i++) data[i] *= scale;
  return data;
}
function makePropAudio() {
  const sources = [],
    motors = [],
    bus = actx.createGain(),
    hp = actx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 82;
  hp.Q.value = -3;
  bus.connect(hp);
  const shape = actx.createWaveShaper();
  shape.curve = Float32Array.from({ length: 2049 }, (_, i) => 0.24 * Math.tanh(0.68 * 4 * (i / 1024 - 1)));
  bus.gain.value = 0.25;
  hp.connect(shape);
  const air = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate),
    data = air.getChannelData(0);
  for (const [lo, hi, level] of [
    [140, 580, 0.42],
    [520, 1370, 0.39],
    [1160, 2700, 0.16]
  ]) {
    const band = audioBand(data.length, lo, hi);
    for (let i = 0; i < data.length; i++) data[i] += band[i] * level;
  }
  for (let i = 0; i < data.length; i++) data[i] *= Math.min(1, i / 256, (data.length - 1 - i) / 256);
  for (let i = 0; i < 4; i++) {
    const gain = actx.createGain(),
      mod = actx.createGain(),
      tone = actx.createOscillator(),
      pulse = actx.createOscillator(),
      flow = actx.createBufferSource();
    gain.gain.value = 0;
    mod.gain.value = 0.72;
    flow.buffer = air;
    flow.loop = true;
    flow.playbackRate.value = 1 + i * 0.013;
    flow.connect(mod);
    pulse.connect(mod.gain);
    mod.connect(gain);
    tone.connect(gain);
    gain.connect(bus);
    motors.push({ gain, tone, pulse, flow, mod });
    sources.push(flow, pulse, tone);
  }
  let previous = 0;
  function tuneWave(blades) {
    // Sum coincident harmonics (e.g. shaft harmonic 2 and a bi-blade prop).
    const wave = parts => {
      const re = new Float32Array(32),
        im = new Float32Array(32);
      for (const [order, level, angle] of parts) {
        re[order] += level * Math.sin(angle);
        im[order] += level * Math.cos(angle);
      }
      return actx.createPeriodicWave(re, im, { disableNormalization: true });
    };
    const tone = wave([
      [1, 0.38, 0],
      [2, 0.185, 0.9],
      [blades, 0.59, 0],
      [2 * blades, 0.16, 0.46],
      [3 * blades, 0.046, 0],
      [SND_POLE_PAIRS, 0.054, 0]
    ]);
    const pulse = wave([
      [blades, 0.72 * 0.31, 0],
      [1, 0.72 * 0.12, Math.PI / 2]
    ]);
    for (const m of motors) {
      m.tone.setPeriodicWave(tone);
      m.pulse.setPeriodicWave(pulse);
    }
    previous = blades;
  }
  tuneWave(S.PARTS.props[spec.prop].blades);
  for (const [i, m] of motors.entries()) {
    m.flow.start(0, i * 0.447);
    m.tone.start();
    m.pulse.start();
  }
  shape.connect(window._master);
  return {
    sources,
    bus: shape,
    motors,
    update(t, blades) {
      if (previous !== blades) tuneWave(blades);
      const power = Math.min(1, Math.max(0, (drone.ibat || 0) / 12));
      for (let i = 0; i < 4; i++) {
        const m = motors[i],
          hz = Math.abs(drone.motorW[i]) / (2 * Math.PI),
          k = Math.min(1, hz / 895);
        const gain = (0.09 + 0.91 * k ** 1.18) * Math.min(1, Math.max(0, (hz - 12) / 130)) * (0.81 + 0.44 * power);
        m.tone.frequency.setTargetAtTime(hz, t, 0.006);
        m.pulse.frequency.setTargetAtTime(hz, t, 0.006);
        m.gain.gain.setTargetAtTime(drone.armed && !drone.crashed ? gain : 0, t, 0.009);
        m.mod.gain.setTargetAtTime(0.58 + 0.25 * k + 0.16 * (drone.washLevel || 0), t, 0.02);
      }
    }
  };
}
function quietMotors() {
  if (propAudio) for (const m of propAudio.motors) m.gain.gain.setTargetAtTime(0, actx.currentTime, 0.018);
  else if (osc.length) muteClassic();
}
// Skate cues are short, cached mono buffers. They stay out of the motor mix and race reverb.
let rewardLevel = store.get('rewardVol', store.get('vol', 0.25) === 0 ? 0 : 0.25);
const skateCache = new Map(),
  skateVoices = new Set();
function rewardSound(key) {
  if (!actx || actx.state !== 'running' || mode !== 'fly' || race.on || !rewardLevel) return;
  try {
    const buffer = skateCache.get(key === 'finish' ? 'big' : key);
    if (!buffer) return;
    if (skateVoices.size >= 3) {
      const first = skateVoices.values().next().value;
      first.stop();
      skateVoices.delete(first);
    }
    const source = actx.createBufferSource();
    source.buffer = buffer;
    source.connect(SND.rewards);
    source.onended = () => skateVoices.delete(source);
    source.start(actx.currentTime + (key === 'finish' ? 0.35 : 0));
    skateVoices.add(source);
  } catch (e) {
    console.warn('Reward sound unavailable', e);
  }
}
function skateBuffer(key) {
  const rate = actx.sampleRate,
    pi = Math.PI;
  const buf = actx.createBuffer(1, Math.ceil(0.64 * rate), rate),
    data = buf.getChannelData(0);
  function hit(at, d, amp, lo, hi, fn, attack = 0.002, decay = 4) {
    const n = Math.round(d * rate),
      start = Math.round(at * rate),
      grain = audioBand(n, lo, hi);
    for (let i = 0; i < n; i++) {
      const t = i / rate;
      data[start + i] += amp * fn(t, grain[i]) * Math.min(1, t / attack, (d - t) / 0.013) * Math.exp((-decay * t) / d);
    }
  }
  function deck(at, g) {
    for (const r of [1, 0.51])
      hit(
        at + (r === 1 ? 0 : 0.021),
        0.082,
        g * r,
        320,
        2500,
        (t, z) => {
          const p = 2 * pi * r * t;
          return Math.tanh(0.43 * z + 0.85 * Math.sin(341 * p) + 0.46 * Math.sin(522 * p) + 0.24 * Math.sin(963 * p));
        },
        0.0008,
        6
      );
  }
  function punch(at, f, g, d = 0.18) {
    hit(
      at,
      d,
      g,
      550,
      1900,
      (t, z) => {
        const p = 2 * pi * f * (t + 0.023 * (1 - Math.exp(-t / 0.011)));
        return Math.tanh(1.6 * Math.sin(p) + 0.42 * Math.sin(2 * p) + 0.19 * z * Math.exp(-95 * t));
      },
      0.0015
    );
  }
  function riff(at, f, g, d) {
    // Tabulate the eight harmonics once and soften the distorted chord.
    const table = skateTable;
    let lp = 0,
      lp2 = 0;
    const k = 1 - Math.exp((-2 * pi * 2240) / rate);
    hit(
      at,
      d,
      g,
      200,
      1550,
      (t, z) => {
        const p = f * (t + 0.00065 * (1 - Math.exp(-t / 0.013))) * 2048;
        const v = table[p & 2047] + table[(p * 1.498) & 2047] + table[(p * 2.007) & 2047];
        lp += k * (Math.tanh(1.55 * v + 0.18 * z * Math.exp(-65 * t)) - lp);
        lp2 += k * (lp - lp2);
        return lp2;
      },
      0.003,
      2.25
    );
  }
  function bank(at, big) {
    punch(at, 81, 2.45, 0.25);
    deck(at, 2.55);
    riff(at, 110, 1.96, 0.115);
    riff(at + 0.122, big ? 130.81 : 82.41, 1.92, big ? 0.144 : 0.235);
    if (big) riff(at + 0.238, 82.41, 2.1, 0.37);
    hit(at + (big ? 0.242 : 0.125), 0.136, 1.55, 480, 2650, (t, z) => 0.46 * z + 0.6 * Math.sin(2 * pi * 198 * t));
    punch(at + (big ? 0.24 : 0.126), big ? 96 : 122, 1.95, 0.29);
  }
  if (key === 'bank' || key === 'big') bank(0, key === 'big');
  else {
    deck(0, 2.65);
    riff(0.019, 110 * [1, 1.189, 1.335, 1.498][key], 1.52, 0.129);
  }
  let bass = 0;
  const k = 1 - Math.exp((-2 * pi * 850) / rate);
  for (let i = 0; i < data.length; i++) {
    bass += k * (data[i] - bass);
    data[i] = 0.58 * Math.tanh(0.17 * (data[i] + 0.27 * (data[i] - bass)));
  }
  return buf;
}
const skateTable = Float32Array.from({ length: 2048 }, (_, i) => {
  let v = 0;
  for (let n = 1; n <= 8; n++) v += Math.sin(n * ((2 * Math.PI * i) / 2048 + 0.17)) / n;
  return v;
});
// Quiet extraction fan and fluorescent ballast. Reuse OPW's master volume and
// leave the cue bus, prop synthesis and reward timing alone.
let tcRoom = null;
function tcRoomTone() {
  if (world.id !== 'tcwarehouse' && world.id !== 'tcreal') return;
  const on = mode === 'fly' && activeWorld === world && !race.on && !document.hidden;
  if (!on) return tcRoomFade(0);
  if (!tcRoom) {
    const mix = actx.createGain(), motor = actx.createOscillator(), hum = actx.createGain();
    const fan = actx.createBufferSource(), duct = actx.createBiquadFilter();
    mix.gain.value = 0;
    mix.connect(window._master);
    motor.frequency.value = 120;
    hum.gain.value = 0.071;
    motor.connect(hum);hum.connect(mix);
    fan.buffer = SND.noise;
    fan.loop = true;
    duct.type = 'bandpass';duct.frequency.value = 460;duct.Q.value = 0.76;
    fan.connect(duct);duct.connect(mix);
    fan.start();motor.start();
    tcRoom = {mix, level:0};
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) tcRoomFade(0);
    });
  }
  const k = world.id === 'tcreal' ? 0.66 : 1;
  const x = drone.pos.x/k, z = drone.pos.z/k;
  const level = z < -40 ? 0.011 : x > 15 && z < -14 ? 0.115 : z > 7 ? 0.032 : 0.066;
  tcRoomFade(level);
}
function tcRoomFade(level) {
  if (!tcRoom || tcRoom.level === level) return;
  tcRoom.level = level;
  tcRoom.mix.gain.setTargetAtTime(level, actx.currentTime, level ? 0.32 : 0.045);
}

function updateAudio() {
  if (!actx) return;
  if (drone.crashed && !audioWasCrashed) {
    try {
      isRidgeRipper() ? crashFart() : crashThud();
    } catch {}
  }
  audioWasCrashed = drone.crashed;
  const t = actx.currentTime;
  const blades = S.PARTS.props[spec.prop].blades;
  if (propAudio) propAudio.update(t, blades);
  else updateClassic(t, blades);
  const sp = S.len(drone.vel);
  if (mode === 'fly' && detector) {
    for (const c of detector.crossLog || [])
      if (!SND.seen.has(c)) {
        SND.seen.add(c);
        if (c.kind !== 'O') audioWhoosh(sp);
      }
    for (const ps of detector.passes || [])
      if (!SND.seen.has(ps)) {
        SND.seen.add(ps);
        audioWhoosh(sp);
      }
  }
}
function updateClassic(t, blades) {
  for (let i = 0; i < 4; i++) {
    const rpm = (Math.abs(drone.motorW[i]) * 60) / (2 * Math.PI);
    osc[i].frequency.setTargetAtTime(Math.max(24, (rpm / 60) * blades * 0.2 * (1 + (i - 1.5) * 0.012)), t, 0.015);
    gains[i].gain.setTargetAtTime(drone.armed ? 0.03 + 0.08 * Math.min(1, rpm / params.stats.rpmMax) : 0, t, 0.02);
  }
  {
    const m =
        (((Math.abs(drone.motorW[0]) + Math.abs(drone.motorW[1]) + Math.abs(drone.motorW[2]) + Math.abs(drone.motorW[3])) / 4) * 60) /
        (2 * Math.PI),
      k = Math.min(1, m / params.stats.rpmMax);
    airBp.frequency.setTargetAtTime(350 + 900 * k, t, 0.04);
    airG.gain.setTargetAtTime(drone.armed ? 0.02 + 0.2 * k * k : 0, t, 0.04);
  }
  const sp = S.len(drone.vel);
  noiseG.gain.setTargetAtTime(Math.min(0.22, sp * 0.011), t, 0.05);
  if (SND.windBp) SND.windBp.frequency.setTargetAtTime(500 + sp * 120, t, 0.08);
  if (SND.wh.length) {
    // blade pass: rpm x blades; the filter opens and the whine grows with each motor's load (its current over the average)
    let mean = 0;
    for (let i = 0; i < 4; i++) mean += Math.abs(drone.motorI ? drone.motorI[i] : 0);
    mean = mean / 4 || 1;
    let rpmMax = 0;
    for (let i = 0; i < 4; i++) {
      const rpm = (Math.abs(drone.motorW[i]) * 60) / (2 * Math.PI),
        k = Math.min(1, rpm / params.stats.rpmMax),
        ld = drone.motorI ? Math.min(2, Math.abs(drone.motorI[i]) / mean) : 1;
      rpmMax = Math.max(rpmMax, rpm);
      SND.wh[i].frequency.setTargetAtTime(Math.max(40, (rpm / 60) * blades), t, 0.012);
      SND.whGs[i].gain.setTargetAtTime(drone.armed ? (0.006 + 0.03 * k * k) * (0.7 + 0.3 * ld) : 0, t, 0.02);
      if (SND.ew) {
        SND.ew[i].frequency.setTargetAtTime(Math.max(60, (rpm / 60) * SND_POLE_PAIRS), t, 0.012);
        SND.ewGs[i].gain.setTargetAtTime(drone.armed ? 0.0015 + 0.005 * k * (0.6 + 0.4 * ld) : 0, t, 0.02);
      }
    }
    const kk = Math.min(1, rpmMax / params.stats.rpmMax);
    SND.whBp.frequency.setTargetAtTime(1400 + 3200 * kk, t, 0.04);
    // prop wash: the quad sinking into its own air, a low rumble that flutters
    const w = drone.armed ? Math.min(1, drone.washLevel || 0) : 0;
    SND.washG.gain.setTargetAtTime(w * 0.35, t, 0.05);
    SND.washLfoG.gain.setTargetAtTime(w * 0.25, t, 0.05);
    SND.washLfo.frequency.setTargetAtTime(8 + 10 * w, t, 0.1);
  }
}

// ============================================================ HUD
const popups = $('#popups');
function flash(text, cls = '') {
  const el = document.createElement('div');
  el.className = 'popup ' + cls;
  el.innerHTML = text;
  popups.prepend(el);
  setTimeout(() => el.classList.add('out'), 1900);
  setTimeout(() => el.remove(), 2600);
  while (popups.children.length > 2) popups.lastChild.remove(); /* two at a time: the column stays short */
}
// ---- combo (Tony Hawk style presentation; points follow the TPW calculator exactly)
// A combo runs while you keep doing tricks; it banks after COMBO_IDLE s with no trick or rotation; a crash bails it.
// Friendlier (owner, 2026-11-19): 3 s, not 2, and every pass over, under or through something (or past a pole) links the
// chain like a manual: the timer starts again (`comboLink`). A bar under the points shows the time left.
const COMBO_IDLE = 3.0,
  comboSeen = new WeakSet();
function comboLink(now) {
  let hit = false;
  for (const c of detector.crossLog)
    if (!comboSeen.has(c)) {
      comboSeen.add(c);
      hit = true;
      if (c.kind === 'G') gapScore(c, now);
    }
  for (const p of detector.passes || [])
    if (!comboSeen.has(p)) {
      comboSeen.add(p);
      hit = true;
    }
  if (hit && combo.active) {
    combo.lastT = now;
    flightHUD.link();
  }
}
const combo = { names: [], pts: 0, lastT: 0, active: false };
// gap points (owner, 2026-11-20): every gap flown through, armed, scores a little (Sim gapPoints: tighter = more, repeats in a combo
// halve) and keeps the combo alive like a trick; its own line on the sheet. Not while racing, in a review or on a crash.
function gapScore(c, now) {
  if (mode !== 'fly' || race.on || !score || !drone.armed || drone.crashed) return;
  if (buzzOn() && !(c.t <= session.buzz.detT + BUZZ_SLACK)) return; // after the 2:00 buzzer
  const p = drone.p || params,
    qW = p && p.arm ? 2 * (p.arm + (p.rDuct || 0.018)) : 0.09,
    r = score.gap(c, qW);
  combo.names.push(`${r.label}${r.repeat ? ' ×' + (r.repeat + 1) : ''}`);
  combo.pts += r.pts;
  combo.lastT = now;
  combo.active = true;
  hatLab.comboStep();
  renderCombo();
  flash(`<b>${esc(r.label.toUpperCase())}</b><div class="pRow"><em>+${r.pts}</em></div>`, 'gapPop');
}
// loops chain like combo trippies: the same loop on the same object again and again shows as one entry, ×N (each one still
// scores by the TPW calculator, repeats included)
const CHAIN = new Set([
  'Powerloop',
  'Maverick Loop',
  'Matty Flip',
  'Beginner Matty',
  'Split S',
  'Jump Rope',
  'Anti Matty',
  'Power Flip',
  'Immelmann'
]);
function comboAdd(r) {
  const last = combo.chain,
    now = performance.now() / 1000;
  if (CHAIN.has(r.name) && last && last.name === r.name && last.obstacle === (r.obstacle || null) && now - last.t < 3.5) {
    last.n++;
    last.t = now;
    combo.names[combo.names.length - 1] = `${r.name} ×${last.n}`;
  } else {
    combo.names.push(
      (r.laps ? `${r.name.replace(' x2', '')} ×${r.laps}` : r.name) + (r.exec !== 'CLEAN' ? ` (${r.exec.toLowerCase()})` : '')
    );
    combo.chain = CHAIN.has(r.name) ? { name: r.name, obstacle: r.obstacle || null, n: 1, t: now } : null;
  }
  combo.pts += r.net;
  combo.lastT = performance.now() / 1000;
  combo.active = true;
  // A bump ends the chain first. Other awards immediately paint the final call in trickPop.
  renderCombo(r.exec !== 'BUMP');
}
function comboEnd(bailed) {
  if (!combo.active) return;
  const el = $('#comboBank');
  const n = combo.names.length;
  pauseDashboard.bank(bailed);
  flightHUD.finish(bailed, n, combo.pts);
  if (!bailed && n >= 2) rewardSound(n >= 5 ? 'big' : 'bank');
  el.innerHTML = bailed
    ? `<b>BAILED</b><small>${n} trick${n > 1 ? 's' : ''} · ${combo.pts.toLocaleString()} pts kept · streak lost</small>`
    : `<b>+${combo.pts.toLocaleString()}</b><small>${n > 1 ? n + ' TRICK COMBO' : 'LANDED'}</small>`;
  el.className = bailed ? 'bail show' : 'show';
  void el.offsetWidth;
  if (score && (!score.comboBest || combo.pts > score.comboBest.pts)) score.comboBest = { pts: combo.pts, n, names: combo.names.slice() }; // the board's "biggest combo" record
  if (score?.comboBest && !finishGroups.has(score.comboBest)) finishGroups.set(score.comboBest,combo.names);
  combo.names = [];
  combo.pts = 0;
  combo.active = false;
  invEntry = -1;
  lapEntry = -1;
  renderCombo();
  if (score && score.chainBreak) score.chainBreak();
}
function renderCombo(confirming = false) {
  if (combo.active) pauseDashboard.line();
  // Keep the legacy combo display current. The flight HUD owns its own confirmation.
  if (confirming && flightHUD.sync()) return;
  if (flightHUD.render()) return;
  const el = $('#combo');
  const prov = mode === 'fly' ? detector.provisional() : [],
    live = mode === 'fly' && detector.liveState ? detector.liveState() : [];
  if (!combo.active && !prov.length && !live.length) {
    el.classList.add('hide');
    return;
  }
  el.classList.remove('hide');
  const liveTxt = l =>
    l.laps !== undefined
      ? `<span class="live">${l.name.replace(' x2', '')} ×${l.laps}${l.counts ? ` <b>+${l.pts}</b>` : ''}</span>`
      : l.meters === undefined
        ? `<span class="live">${l.name}</span>`
        : `<span class="live">${l.name} ${l.meters.toFixed(1)}m</span>`;
  const liveShow = live.filter(l => !(l.laps !== undefined && l.counts && lapEntry >= 0)); // whole laps are banked in the list itself
  const list = [
    ...combo.names.map(n => `<span>${n}</span>`),
    ...prov.map(n => `<span class="prov">${n}…</span>`),
    ...liveShow.map(liveTxt)
  ];
  const livePts = 0;
  el.innerHTML = `<div class="cList">${list.slice(-7).join('<i>+</i>')}</div>${combo.active || livePts ? `<div class="cPts">${(combo.pts + livePts).toLocaleString()}<small> × streak ${score.streak.toFixed(2)}</small></div>` : ''}${combo.active ? `<div class="cTimer"><i style="width:${detector.busy() ? 100 : Math.max(0, Math.round(100 - ((performance.now() / 1000 - combo.lastT) / COMBO_IDLE) * 100))}%"></i></div>` : ''}`;
}
// a knock just after a call makes it a bump (owner, 2026-11-21): the points and the streak are put right, the recorded call
// says BUMP (with `late`), and the pilot is told
let lateTrick = null;
function pendingImmel() {
  return detector.immelPreview && (DW.on ? DW.immel : DW.retiringImmel || detector.pendingAward());
}
function lateBumpCheck() {
  const L = lateTrick;
  if (!L) return;
  // The hold is already a newer call. Its detector owns the exit impact.
  if (drone.time > L.until || mode !== 'fly' || pendingImmel()) {
    lateTrick = null;
    return;
  }
  if (!(drone.contactThisStep && drone.armed && (drone.lastImpact || 0) >= S.BUMP_AFTER)) return;
  lateTrick = null;
  const back = score.lateBump();
  const e = recap.events[L.i];
  if (e && e.name === L.name) {
    e.exec = 'BUMP';
    e.late = true;
  }
  combo.pts = Math.max(0, combo.pts - back);
  renderCombo();
  flash(`<b>BUMP</b><small>${esc(L.name)}: a hit on the way out · −${back} · streak lost</small>`, 'near');
  comboEnd(true);
  updateBreakdown();
}
// A bump or a ground tap BETWEEN tricks ends the streak (the official rules; owner, 2026-11-25). A knock of BUMP_AFTER or harder,
// armed, with a streak to lose, waits BUMP_WAIT s: if a trick that IS a touch (taps, wall rides, slides, a perch, a wall stick) is
// called or is live in that time, the knock was the trick and nothing happens; a trick graded BUMP takes its own penalty.
const BUMP_WAIT = 2,
  /* owner, 2026-11-27: "2s is good" (was 1.5) */ TOUCH_TRICKS = new Set([
    ...(window.TPW_TRICKS || []).filter(t => t.cat.trim() === 'Wall Tricks').map(t => t.name.trim()),
    'Slide Disarm',
    'Perch',
    'Wall Stick',
    'Face Punch'
  ]);
let bumpWait = null;
function betweenBumpCheck() {
  if (bumpWait || lateTrick || mode !== 'fly' || race.on || !score || !drone.armed || drone.crashed) return;
  if (!((drone.lastImpact || 0) >= S.BUMP_AFTER)) return;
  const held = pendingImmel();
  // Even the first clean call will have built a streak by the time we settle it.
  if (score.streak > 1 || held) bumpWait = { until: drone.time + BUMP_WAIT, afterImmel: held?.t };
}
function betweenBumpApply() {
  bumpWait = null;
  if (score && score.bumpBetween && score.bumpBetween()) {
    flash('<b>BUMP</b><small>a hit between tricks · streak lost</small>', 'near');
    updateBreakdown();
  }
}
function betweenBumpTick() {
  if (!bumpWait) return;
  if (mode !== 'fly' || drone.crashed) {
    bumpWait = null;
    return;
  }
  const live = detector.liveState ? detector.liveState() : [];
  if (live.some(l => TOUCH_TRICKS.has(String(l.name).replace(' x2', '')))) {
    bumpWait.until = drone.time + BUMP_WAIT;
    return;
  }
  if (drone.time > bumpWait.until) betweenBumpApply();
}
// INVERTED (owner, 2026-11-25): 3D mode only, every full second upside-down in the air scores INV_PTS (Sim InvertedTimer); one entry in
// the combo that counts up, keeps the combo alive while it runs; a touch, a crash or disarming ends the stretch.
const invT = new S.InvertedTimer();
let invEntry = -1;
function invTick(dt) {
  const was = invT.on,
    up = S.qrot(drone.q, S.v3(0, 1, 0));
  const got =
    mode === 'fly' && !race.on && score && !buzzOn()
      ? invT.step(dt, {
          mode3d: tune.flightMode === '3d',
          armed: drone.armed,
          crashed: drone.crashed,
          contact: drone.contactThisStep,
          upY: up.y
        })
      : (invT.stop(), 0);
  if (was && !invT.on) invEntry = -1;
  if (!invT.on) return;
  combo.lastT = performance.now() / 1000;
  if (!got) return;
  const pts = score.inverted(invT.run),
    label = `INVERTED ${invT.run}s`;
  if (invEntry >= 0 && combo.active && invEntry < combo.names.length) combo.names[invEntry] = label;
  else {
    combo.names.push(label);
    invEntry = combo.names.length - 1;
    hatLab.comboStep();
  }
  combo.pts += pts;
  combo.active = true;
  renderCombo();
  updateBreakdown();
  if (pts > 0) flash(`<b>INVERTED ${invT.run}s</b><div class="pRow"><em>+${pts}</em></div>`, 'gapPop');
  else if (invT.run === S.INV_CAP + 1 || (invT.run === 1 && !pts))
    flash(
      `<b>INVERTED ${invT.run}s</b><small>no more points: ${invT.run > S.INV_CAP ? 'a stretch pays its first ' + S.INV_CAP + ' s' : 'repeated too often'}</small>`,
      'near'
    );
}
// Lap tricks bank lap by lap (bob, 2026-12-15: "a lap should count. currently it doesn't count until the *combo* ends"): each whole lap
// of a live Trippy Spin / Orbits / Double Rolling Trippy Spin goes into the score and the combo the moment it is flown
// (ScoreKeeper.lapBank: what the call would pay for those laps); the call at the orbit's end settles it (lapSettle), so the total is the
// same as before. Nothing banks after the 2:00 buzzer; laps held with no call coming are taken back after LAP_DROP ms.
const LAP_DROP = 2500;
let lapEntry = -1,
  lapGone = 0;
function lapLabel(name, laps, exec) {
  return `${name.replace(' x2', '')} ×${laps}` + (exec && exec !== 'CLEAN' ? ` (${exec.toLowerCase()})` : '');
}
function lapTick() {
  if (!score || !score.lapBank || mode !== 'fly' || race.on) return;
  const now = performance.now(),
    live = (window.__pwLapLive !== undefined ? window.__pwLapLive : detector.liveState ? detector.liveState() : []).find(
      l => l.laps !== undefined && S.LAP_TRICKS.has(l.name)
    ); // __pwLapLive: tests
  if (live) {
    lapGone = 0;
    if (buzzOn()) return;
    // The same combo slot can change type mid-orbit. Replace the whole
    // previous bank, including when the repeat ladder pays zero.
    const previous = lapEntry >= 0 ? score.lapHeld?.net ?? 0 : 0;
    const b = score.lapBank(live.name, live.laps, live.obstacle);
    if (!b) return;
    const label = lapLabel(b.name, b.laps);
    if (lapEntry >= 0 && combo.active && lapEntry < combo.names.length) combo.names[lapEntry] = label;
    else {
      combo.names.push(label);
      lapEntry = combo.names.length - 1;
      combo.chain = null;
    }
    combo.pts = Math.max(0, combo.pts + b.net - previous);
    combo.active = true;
    combo.lastT = now / 1000;
    renderCombo();
    if (b.name !== 'Trippy Spin' && b.add > 0)
      flash(`<b>${esc(b.name.replace(' x2', '').toUpperCase())} · LAP ${b.laps}</b><div class="pRow"><em>+${b.add}</em></div>`, 'gapPop');
    return;
  }
  if (!score.lapHeld) return;
  if (!lapGone) lapGone = now;
  else if (now - lapGone > LAP_DROP) {
    combo.pts = Math.max(0, combo.pts - score.lapDrop());
    if (lapEntry >= 0 && lapEntry < combo.names.length) combo.names.splice(lapEntry, 1);
    lapEntry = -1;
    lapGone = 0;
    renderCombo();
  }
}
window.__pwLap = {
  tick: () => lapTick(),
  call: ev => onTrick(ev),
  combo: () => ({ names: combo.names.slice(), pts: combo.pts, entry: lapEntry })
};
// the call that ends a banked spin: its points replace the banked ones in the combo, under its own grade and laps
function lapSettle(r, held) {
  lapGone = 0;
  if (!r) {
    combo.pts = Math.max(0, combo.pts - held);
    if (lapEntry >= 0 && lapEntry < combo.names.length) combo.names.splice(lapEntry, 1);
    lapEntry = -1;
    renderCombo();
    return;
  }
  const label = lapLabel(r.name, r.laps, r.exec);
  if (lapEntry >= 0 && combo.active && lapEntry < combo.names.length) combo.names[lapEntry] = label;
  else combo.names.push(label);
  lapEntry = -1;
  combo.pts = Math.max(0, combo.pts + r.net - held);
  combo.lastT = performance.now() / 1000;
  combo.active = true;
  renderCombo();
}
// mistawintaz (owner, 2026-11-26: "Yup!"): the day's K.W.A.D. objects glow until their letter is taken, so they can be found: a pulsing
// outline round each piece named for an open A / D letter (bright where it is in sight, faint through walls) and
// it and the letter floating above. Drawn only (no collider), only while flying (not racing), from the colliders' own bounds.
const KM = { grp: null, sig: '', parts: [] };
function kmBounds(o) {
  const b = new THREE.Box3(),
    V = (x, y, z) => b.expandByPoint(new THREE.Vector3(x, y, z));
  for (const p of o.prims || []) {
    if (p.type === 'box') {
      const m = p.m,
        h = p.h,
        ex = Math.abs(m[0]) * h.x + Math.abs(m[1]) * h.y + Math.abs(m[2]) * h.z,
        ey = Math.abs(m[3]) * h.x + Math.abs(m[4]) * h.y + Math.abs(m[5]) * h.z,
        ez = Math.abs(m[6]) * h.x + Math.abs(m[7]) * h.y + Math.abs(m[8]) * h.z;
      V(p.c.x - ex, p.c.y - ey, p.c.z - ez);
      V(p.c.x + ex, p.c.y + ey, p.c.z + ez);
    } else if (p.type === 'capsule')
      for (const q of [p.a, p.b]) {
        V(q.x - p.r, q.y - p.r, q.z - p.r);
        V(q.x + p.r, q.y + p.r, q.z + p.r);
      }
    else if (p.type === 'sphere') {
      V(p.c.x - p.r, p.c.y - p.r, p.c.z - p.r);
      V(p.c.x + p.r, p.c.y + p.r, p.c.z + p.r);
    }
  }
  if (b.isEmpty() && o.obstacle && o.obstacle.a) {
    const ob = o.obstacle;
    V(ob.a.x, ob.under - 0.15, ob.a.z);
    V(ob.b.x, ob.over, ob.b.z);
    b.expandByScalar(0.12);
  }
  return b;
}
// the box round a K.W.A.D. object fades out with distance (owner, 2026-11-27: "you shouldn't be able to see them on the east side"):
// full within KM_NEAR of the box's edge, gone by KM_FAR; the floating letter always shows
const KM_NEAR = 16,
  KM_FAR = 30;
function kmFade(c, r) {
  const p = drone && drone.pos;
  if (!p) return 1;
  const d = Math.max(0, Math.hypot(p.x - c.x, p.y - c.y, p.z - c.z) - r);
  return d <= KM_NEAR ? 1 : d >= KM_FAR ? 0 : 1 - (d - KM_NEAR) / (KM_FAR - KM_NEAR);
}
let kmPuff = null;
function kmPuffTex() {
  if (kmPuff) return kmPuff;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d'),
    gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.7, 'rgba(255,255,255,0.15)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  kmPuff = new THREE.CanvasTexture(cv);
  return kmPuff;
}
function kwadMarkSync(t) {
  const open =
    (mode === 'fly' || mode === 'viewer') && !race.on && store.get('kwadGlow', true) && score && score.kw
      ? ['A', 'D'].filter(L => score.kw[L] && score.kw[L].obj && !score.kwad[L])
      : [];
  const sig = MAP_ID + '|' + open.map(L => L + score.kw[L].obj).join(',');
  if (sig !== KM.sig) {
    KM.sig = sig;
    if (KM.grp) {
      scene.remove(KM.grp);
      KM.grp.traverse(m => {
        if (m.geometry) m.geometry.dispose();
        if (m.material) {
          if (m.material.map && m.material.map !== kmPuff) m.material.map.dispose();
          m.material.dispose();
        }
      });
    }
    KM.grp = null;
    KM.parts = [];
    if (open.length) {
      KM.grp = new THREE.Group();
      KM.grp.renderOrder = 900;
      scene.add(KM.grp);
      for (const L of open) {
        const objs = world.objs.filter(o => o.name === score.kw[L].obj && !o.auto && !o.edge).slice(0, 8);
        let top = null;
        for (const o of objs) {
          const b = kmBounds(o);
          if (b.isEmpty()) continue;
          // a soft glowing cloud round the object (owner, 2026-12-01: "more like a glowing transparent 'cloud' that highlighted the
          // area"; the box outlines were distracting and showed far through walls): puffs of a soft round sprite spread through the
          // object's bounds, depth-tested like the scenery (hidden behind walls), drifting and breathing slowly
          const sz = b.getSize(new THREE.Vector3()),
            c = b.getCenter(new THREE.Vector3()),
            rr = sz.length() / 2,
            pr = Math.min(4, Math.max(1.1, Math.cbrt(sz.x * sz.y * sz.z) * 0.7)),
            n = Math.max(5, Math.min(14, Math.round((sz.x * sz.z) / (pr * pr)) + 4));
          let sd = 7 + [...o.name].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) >>> 0, objs.indexOf(o) + 1);
          const rn = () => (sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296;
          for (let i = 0; i < n; i++) {
            const sp = new THREE.Sprite(
              new THREE.SpriteMaterial({
                map: kmPuffTex(),
                color: 0xc6ff3a,
                transparent: true,
                opacity: 0,
                depthWrite: false,
                blending: THREE.NormalBlending
              })
            );
            const p0 = new THREE.Vector3(c.x + (rn() - 0.5) * sz.x, c.y + (rn() - 0.4) * sz.y, c.z + (rn() - 0.5) * sz.z),
              s0 = pr * (1.6 + rn() * 1.2);
            sp.position.copy(p0);
            sp.scale.set(s0, s0, 1);
            sp.layers.enable(1);
            Object.assign(sp.userData, {
              c: c.clone(),
              r: rr,
              km: 0.32,
              puff: { p0, s0, ph: rn() * 6.28, sp: 0.25 + rn() * 0.3, d: pr * 0.35 }
            });
            KM.grp.add(sp);
            KM.parts.push(sp);
          }
          if (!top || c.y + sz.y / 2 > top.y) top = new THREE.Vector3(c.x, b.max.y, c.z);
        }
        if (!top) continue;
        /* the beam into the sky was taken out (owner, 2026-11-27) */
        const cv = document.createElement('canvas');
        cv.width = cv.height = 128;
        const g = cv.getContext('2d');
        g.font = '900 96px Bungee, Impact, sans-serif';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.lineWidth = 10;
        g.strokeStyle = '#000';
        g.strokeText(L, 64, 70);
        g.fillStyle = '#c6ff3a';
        g.fillText(L, 64, 70);
        const tex = new THREE.CanvasTexture(cv);
        tex.colorSpace = THREE.SRGBColorSpace;
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0.9, depthWrite: false }));
        sp.position.set(top.x, top.y + 1.4, top.z);
        sp.scale.set(1.3, 1.3, 1);
        sp.renderOrder = 902;
        sp.userData.letter = 1;
        KM.grp.add(sp);
        KM.parts.push(sp);
      }
    }
  }
  if (KM.grp) {
    KM.grp.visible = true;
    for (const m of KM.parts) {
      const fd = m.userData.c ? kmFade(m.userData.c, m.userData.r) : 1;
      m.visible = fd > 0.01;
      const q = m.userData.puff;
      if (q) {
        const w = Math.sin(t * q.sp + q.ph);
        m.position.set(
          q.p0.x + q.d * Math.sin(t * q.sp * 0.7 + q.ph * 2),
          q.p0.y + q.d * 0.5 * w,
          q.p0.z + q.d * Math.cos(t * q.sp * 0.6 + q.ph)
        );
        const sc = q.s0 * (1 + 0.12 * w);
        m.scale.set(sc, sc, 1);
        m.material.opacity = m.userData.km * (0.75 + 0.25 * Math.sin(t * 1.6 + q.ph)) * fd;
      } else m.material.opacity = 0.9 * (m.userData.letter ? 1 : fd);
    }
  }
}
function onTrick(ev) {
  trainOnEvent(ev);
  const callIndex = recap.events.length;
  recapEvent(ev);
  coachEvent(ev);
  if (bumpWait && ev.name !== 'near' && !buzzOn()) {
    if (TOUCH_TRICKS.has(ev.name) || ev.exec === 'BUMP' || ev.exec === 'CRASH') bumpWait = null;
    // A knock beyond the exit window happened AFTER this award. Keep the
    // normal touch grace for the next trick, including a possible wall tap.
    else if (!(ev.immelSettled && ev.t === bumpWait.afterImmel)) betweenBumpApply();
  }
  if (ev.name === 'near') {
    flash(`<b>SO CLOSE</b><small>${ev.near}</small>`, 'near');
    return;
  }
  if (buzzLate(ev)) return; // begun after the 2:00 buzzer: in the replay, not the score
  const h0 = score.lapHeld;
  const r = score.add(ev);
  if (flightLab?.active && r) flightLab.scored(ev,r);
  if (session && recap.events.length>callIndex && score.log.length) {
    const row = r || (ev.exec==='CRASH' && score.log[score.log.length-1]);
    if (row) finishCalls.set(row,{event:recap.events[callIndex],group:combo.names});
  }
  const settledLap = h0 && !score.lapHeld;
  if (settledLap) lapSettle(r, h0.net);
  if (r && ev.inv3d) r.inv3d = true;
  if (ev.exec === 'CRASH') {
    comboEnd(true);
    flash(`<b>CRASH!</b><small>streak lost</small>`, 'crash');
    updateBreakdown();
    return;
  }
  if (!r) return;
  mtCount(r); // My tricks: clean calls toward the trick's badge (mytricks.js)
  if (!settledLap) comboAdd(r);
  hatLab.award(r);
  pauseDashboard.scored(r, recap.events[callIndex]);
  if (mapEffects && world.id === mapEffects.entry.id && !race.on && r.exec === 'CLEAN')
    mapEffects.trick(r, combo.names.length, drone.pos);
  if (r.exec === 'BUMP') comboEnd(true); // a bump ends the combo and the streak (official rules)
  lateTrick =
    r.exec === 'CLEAN' || r.exec === 'SLOPPY' ? { until: drone.time + S.BUMP_LATE, name: r.name, i: recap.events.length - 1 } : null;
  if (lateTrick && ev.immelSettled) {
    lateTrick.until -= Math.max(0, detector.time - ev.t);
    if (lateTrick.until < drone.time) lateTrick = null;
  }
  if (r.kwadHit) {
    const count = Object.keys(score.kwad).length;
    rewardSound(count - 1);
    if (count === 4) rewardSound('finish');
  }
  trickPop(r);
  if (r.chainHit) {
    combo.pts += r.chainHit.pts;
    renderCombo();
  }
  updateBreakdown();
}
// a scored trick's call-out (and its K.W.A.D. / chain-bonus call-outs): live, and in the FLIGHT VIEWER (viewer.js)
function trickPop(r) {
  const mults = [];
  if (r.totwM > 1) mults.push(`TotW ×${r.totwM}`);
  if (r.repeatM < 1) mults.push(`repeat ×${r.repeatM}`);
  if (r.b2bM < 1) mults.push(`b2b ×${r.b2bM}`);
  if (r.obsM < 1) mults.push(`same obstacle ×${r.obsM}`);
  if (r.streakM > 1.0001) mults.push(`streak ×${r.streakM.toFixed(2)}`);
  if (!flightHUD.confirm(r))
    flash(
      `<b>${r.inv3d ? '3D ' : ''}${r.name.toUpperCase()}</b>${r.draft ? '<small class="draftTag">new rule</small>' : ''}<div class="pRow"><span class="ex ${r.exec}">${r.exec}${r.clean !== undefined ? ' ' + r.clean + '%' : ''}</span><em>+${r.net}</em></div>${r.obstacle ? `<small>on ${r.obstacle}</small>` : ''}${mults.length ? `<small>${mults.join(' · ')}</small>` : ''}${r.kwadHit ? `<small class="kw">K.W.A.D. letter ${r.kwadHit}!</small>` : ''}`,
      r.exec
    );
  if (r.kwadHit) {
    kwadShow();
    if (Object.keys(score.kwad).length === 4)
      setTimeout(() => flash('<b>K.W.A.D. COMPLETE!</b><small>all four letters · +2,000 bonus</small>', 'metal chainBonus'), 350);
  }
  if (r.chainHit) {
    const c = r.chainHit;
    setTimeout(
      () => flash(`<b>${c.title}!!!</b><small>${c.n} in a row · +${c.pts.toLocaleString()} bonus</small>`, 'metal chainBonus'),
      350
    );
  }
}
function toggleBreakdown() {
  if (!$('#breakdown').classList.toggle('hide')) updateBreakdown();
}
function updateBreakdown() {
  // The score log is authoritative. Build these rows on opening and while visible.
  if ($('#breakdown').classList.contains('hide')) return;
  const rows = score.log
    .slice(-14)
    .reverse()
    .map(
      r =>
        `<tr><td>${r.name}</td><td>${r.base ?? 0}</td><td class="${r.exec}">${r.exec}</td><td>${r.execM ?? 0}</td><td>${r.repeatM ?? '-'}</td><td>${r.b2bM ?? '-'}</td><td>${r.obsM ?? '-'}</td><td>${r.totwM ?? '-'}</td><td>${r.streakM ? r.streakM.toFixed(2) : '-'}</td><td><b>${r.net}</b></td></tr>`
    )
    .join('');
  $('#breakdown tbody').innerHTML = rows || '<tr><td colspan=10>No tricks yet</td></tr>';
}
// "What counted": a small live list of what the game just saw you pass — over or under an object, through a gap, past
// a pole — so a miss can be traced to the object that didn't register. Z toggles it (Options → Graphics too).
const passUI = { on: store.get('passFeed', false), seen: new WeakSet(), items: [] };
function passFeed() {
  const el = $('#passFeed');
  if (!el) return;
  if (!passUI.on || mode !== 'fly' || race.on) {
    if (el.textContent) el.textContent = '';
    return;
  }
  const now = performance.now();
  for (const c of detector.crossLog)
    if (!passUI.seen.has(c)) {
      passUI.seen.add(c);
      passUI.items.push({
        k: c.kind,
        txt: (c.kind === 'O' ? 'over ' : c.kind === 'U' ? 'under ' : 'through ') + c.name,
        until: now + 2600
      });
    }
  for (const ps of detector.passes || [])
    if (!passUI.seen.has(ps)) {
      passUI.seen.add(ps);
      passUI.items.push({ k: 'P', txt: 'past ' + ps.name, until: now + 2600 });
    }
  const live = passUI.items.filter(x => x.until > now).slice(-5);
  if (live.length !== passUI.items.length || passUI.dirty !== live.length) {
    passUI.items = live;
    passUI.dirty = live.length;
    el.innerHTML = live
      .map(
        x => `<div class="pf${x.k}">${x.k === 'O' ? '▲' : x.k === 'U' ? '▼' : x.k === 'G' ? '◆' : '●'} ${x.txt.replace(/[<&]/g, '')}</div>`
      )
      .join('');
  }
}
addEventListener('keydown', e => {
  if (e.code !== 'KeyZ' || mode !== 'fly' || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
  passUI.on = !passUI.on;
  store.set('passFeed', passUI.on);
  flash(`<b>WHAT COUNTED: ${passUI.on ? 'ON' : 'OFF'}</b><small>Z toggles the over / under / gap list</small>`, 'near');
});
// ---- OSD (bob, 2026-12-09, after RodFPV's asks): which OSD elements show, where the throttle sits, the font size, and the
// flight controller's pitch / roll angle. Options → OSD; `store 'osd'`.
const OSD_DEF = {
  presentation: 'arcade',
  kwadDisplay: 'dynamic',
  cross: true,
  thr: 'right',
  pitch: false,
  roll: false,
  spd: true,
  alt: true,
  timer: true,
  mode: true,
  bat: true,
  size: 100,
  pos: {}
};
// `pos` { element id: [x, y] }: where the pilot dragged it in the preview, its centre as a share of the screen (absent = its usual place)
const OSD = Object.assign({}, OSD_DEF, store.get('osd', {}));
// Preserve the original keep-open preference until the next OSD save.
if (OSD.keepKwad === true) OSD.kwadDisplay = 'expanded';
delete OSD.keepKwad;
if (!['expanded', 'dynamic', 'compact'].includes(OSD.kwadDisplay)) OSD.kwadDisplay = 'dynamic';
OSD.pos = Object.assign({}, OSD.pos && typeof OSD.pos === 'object' ? OSD.pos : {});
OSD.dirty = true;
// what the preview shows, in the game's own element ids; osdState and the prop wash meter come and go, so they stay where they are
const OSD_EL = [
  ['cross', '─ ┼ ─'],
  ['osdMode', 'ACRO'],
  ['osdV', '4.12V'],
  ['osdA', '3.4A'],
  ['osdMah', '96mAh 68%'],
  ['osdThr', 'THR 42'],
  ['osdPitch', 'P -12°'],
  ['osdRoll', 'R 8°'],
  ['osdSpd', '34kph'],
  ['osdAlt', '2.4m'],
  ['osdTimer', '1:23']
];
function osdSet(k, v) {
  OSD[k] = v;
  const o = {};
  for (const key of Object.keys(OSD_DEF)) o[key] = OSD[key];
  store.set('osd', o);
  OSD.dirty = true;
  osdApply();
}
function osdOn(id) {
  if (id === 'cross') return OSD.cross;
  if (id === 'osdThr') return OSD.thr !== 'off';
  if (id === 'osdPitch') return OSD.pitch;
  if (id === 'osdRoll') return OSD.roll;
  if (id === 'osdSpd') return OSD.spd;
  if (id === 'osdAlt') return OSD.alt;
  if (id === 'osdTimer') return OSD.timer;
  if (id === 'osdMode') return OSD.mode;
  return OSD.bat;
}
function osdPlace(el, id) {
  const p = OSD.pos[id];
  const st = el.style;
  if (Array.isArray(p) && p.length === 2 && isFinite(p[0]) && isFinite(p[1])) {
    st.left = (Math.max(0, Math.min(1, p[0])) * 100).toFixed(2) + '%';
    st.top = (Math.max(0, Math.min(1, p[1])) * 100).toFixed(2) + '%';
    st.right = 'auto';
    st.bottom = 'auto';
    st.transform = 'translate(-50%,-50%)';
  } else st.left = st.top = st.right = st.bottom = st.transform = '';
}
function osdApply() {
  const S = Math.max(0.5, Math.min(2, (+OSD.size || 100) / 100));
  const box = $('#osd'),
    rep = $('#osdPrev');
  if (box) OSD.dirty = false;
  for (const b of [box, rep]) if (b) b.style.setProperty('--osdS', S);
  for (const [id] of OSD_EL) {
    const els = [box && box.querySelector('#' + id), rep && rep.querySelector(`[data-o="${id}"]`)];
    for (const el of els) {
      if (!el) continue;
      el.classList.toggle('oOff', !osdOn(id));
      if (id === 'osdThr') el.classList.toggle('mid', OSD.thr === 'mid');
      osdPlace(el, id);
    }
  }
}
// ---- the OSD preview in Options → OSD: the same elements on a stand-in screen the shape of the window, drag one to move it
function osdPrevHtml() {
  return `<div class="osdPrevBar"><span>Drag to move</span><button class="ghost" id="osdReset">Reset layout</button></div>
    <div class="osdPrevWrap"><div id="osdPrev" class="osdRep">${OSD_EL.map(([id, t]) => `<span class="o" data-o="${id}">${t}</span>`).join('')}</div></div>`;
}
function osdPrevFit() {
  const rep = $('#osdPrev');
  if (!rep) return;
  const wrap = rep.parentElement,
    W = innerWidth,
    H = innerHeight,
    k = (wrap.clientWidth || 520) / W;
  rep.style.width = W + 'px';
  rep.style.height = H + 'px';
  rep.style.transform = `scale(${k})`;
  wrap.style.height = Math.round(H * k) + 'px';
  osdApply();
}
const OSD_DRAG = {};
document.addEventListener('pointerdown', e => {
  const el = e.target.closest && e.target.closest('#osdPrev [data-o]');
  if (!el) return;
  e.preventDefault();
  const r = el.getBoundingClientRect();
  Object.assign(OSD_DRAG, { el, id: el.dataset.o, dx: e.clientX - (r.left + r.width / 2), dy: e.clientY - (r.top + r.height / 2) });
  el.classList.add('drag');
  try {
    el.setPointerCapture(e.pointerId);
  } catch (_) {}
});
document.addEventListener('pointermove', e => {
  if (!OSD_DRAG.el) return;
  const rr = $('#osdPrev').getBoundingClientRect();
  const x = Math.max(0.02, Math.min(0.98, (e.clientX - OSD_DRAG.dx - rr.left) / rr.width)),
    y = Math.max(0.02, Math.min(0.98, (e.clientY - OSD_DRAG.dy - rr.top) / rr.height));
  OSD.pos[OSD_DRAG.id] = [+x.toFixed(4), +y.toFixed(4)];
  osdPlace(OSD_DRAG.el, OSD_DRAG.id);
});
document.addEventListener('pointerup', () => {
  if (!OSD_DRAG.el) return;
  OSD_DRAG.el.classList.remove('drag');
  OSD_DRAG.el = null;
  osdSet('pos', OSD.pos);
});
document.addEventListener('click', e => {
  if (e.target.id === 'osdReset') osdSet('pos', {});
});
addEventListener('resize', osdPrevFit);
// the flight controller's attitude angles, Betaflight's way: pitch nose up +, ±90; roll right wing down +, ±180
function osdAngles() {
  const f = drone.fwd(),
    u = drone.up(),
    r = drone.right();
  return {
    pitch: (Math.asin(Math.max(-1, Math.min(1, f.y))) * 180) / Math.PI,
    roll: (Math.atan2(-r.y, u.y) * 180) / Math.PI
  };
}
function hud() {
  const s = params.stats;
  $('#score').textContent = score.total.toLocaleString();
  $('#streak').textContent = `STREAK ×${score.streak.toFixed(2)}`;
  $('#streakbar').style.width = Math.min(100, ((score.streak - 1) / (S.STREAK_MAX - 1)) * 100) + '%';
  $('#switch').textContent = score.uniqueObs.size
    ? `${score.uniqueObs.size} obstacle${score.uniqueObs.size > 1 ? 's' : ''} · switch ×${score.switchMult()}`
    : '';
  for (const L of ['K', 'W', 'A', 'D']) $('#kw' + L).classList.toggle('on', !!score.kwad[L]);
  // OSD
  {
    const off = tune.batteryLife === false;
    for (const id of ['#osdV', '#osdA', '#osdMah']) $(id).classList.toggle('hide', off);
  } // battery life off: no battery on the OSD (owner, 2026-11-26)
  const v = drone.vbat;
  $('#osdV').textContent = v.toFixed(2) + 'V';
  $('#osdV').classList.toggle('blink', v / (params.bat.cells || 1) < 3.35 && drone.armed);
  $('#osdA').textContent = drone.ibat.toFixed(1) + 'A';
  $('#osdMah').textContent = Math.round(drone.mAh) + 'mAh' + (tune.batteryLife === false ? ' ∞' : ' ' + Math.round(drone.soc * 100) + '%');
  // battery life: a warning near the end of the pack, and the brown-out when the AIO gives up (sim.js Drone.step)
  if (tune.batteryLife !== false) {
    if (drone.soc < 0.15 && !batWarn.low && drone.armed) {
      batWarn.low = true;
      flash('<b>LOW BATTERY</b><small>land soon · B for a fresh pack</small>', 'warn');
    }
    if (drone.brownout && !batWarn.dead) {
      batWarn.dead = true;
      flash('<b>BATTERY DEAD</b><small>the flight controller browned out · B for a fresh pack</small>', 'warn');
      if (typeof crashThud === 'function') crashThud();
    }
  }
  if (!drone.brownout) batWarn.dead = false;
  if (drone.soc > 0.5) batWarn.low = false;
  $('#osdThr').textContent = 'THR ' + Math.round(lastRC.thr * 100);
  if (OSD.dirty) osdApply();
  if (OSD.pitch || OSD.roll) {
    const a = osdAngles();
    if (OSD.pitch) $('#osdPitch').textContent = 'P ' + Math.round(a.pitch) + '°';
    if (OSD.roll) $('#osdRoll').textContent = 'R ' + Math.round(a.roll) + '°';
  }
  $('#osdSpd').textContent = Math.round(S.len(drone.vel) * 3.6) + 'kph';
  $('#osdAlt').textContent = drone.pos.y.toFixed(1) + 'm';
  const usingSwitch = inputCfg.mode !== 'keyboard' && prof() && !prof().arm.toggle && readPad();
  const noDev = inputCfg.mode !== 'keyboard' && !readPad();
  $('#osdState').textContent = noDev
    ? `${inputCfg.mode.toUpperCase()} NOT DETECTED · MOVE A STICK`
    : drone.armed || (typeof RG2 !== 'undefined' && RG2.preview) || (race.on && race.pad)
      ? ''
      : usingSwitch
        ? armBlock || 'DISARMED'
        : drone.crashed
          ? crashLock
            ? tune.flightMode === '3d'
              ? 'CRASH · THROTTLE TO THE MIDDLE TO GO AGAIN'
              : 'CRASH · THROTTLE TO ZERO TO GO AGAIN'
            : drone.crashReason === 'turtle'
              ? 'CRASH · T OR ARM TO FLIP'
              : 'CRASH · ARM TO RESET'
          : !thrArmOk(lastRC.thr)
            ? `THROTTLE HIGH (${Math.round(lastRC.thr * 100)}%)`
            : autoArmOn()
              ? 'THROTTLE UP TO TAKE OFF'
              : inputCfg.mode === 'keyboard'
                ? 'DISARMED · SPACE TO ARM'
                : 'DISARMED · ' + (prof().arm.type === 'button' ? 'PRESS ARM' : 'ARM SWITCH');
  $('#osdTimer').textContent = fmtT(flightTime);
  {
    const m = drone.fc.modeOverride ? 'kb assist' : tune.flightMode || 'acro',
      el = $('#osdMode');
    if (el) {
      el.textContent = m === '3d' ? 'METALCRAFT' : m.toUpperCase();
      el.classList.toggle('metal', m === '3d');
      el.classList.toggle('alt', m !== 'acro');
    }
  }
  $('#sessionT').textContent = train.on
    ? 'TRAINING'
    : session
      ? fmtT(Math.max(0, session.timeLeft))
      : typeof coach !== 'undefined' && coach.on && coach.school
        ? 'FLIGHT SCHOOL'
        : 'FREE FLY';
  $('#washMeter').style.opacity = Math.min(1, drone.washLevel * 2);
}
const fmtT = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// ============================================================ loop
const FLOWN_S = 10; // s armed in one run before it counts as a first flight
let flightTime = 0,
  acc = 0,
  lastT = performance.now(),
  frames = 0,
  fpsT = 0;
const DT = 1 / 1000;
const tmpQ = new THREE.Quaternion(),
  tiltQ = new THREE.Quaternion();
const chasePos = new THREE.Vector3(0, 1, 14);
// Map lights on auto: measure 4 s of flying (after 2 s to settle); under 50 fps with more than 4 lamps → few, once, and say so
const LA = { t: 0, n: 0 };
function lightsAuto(dt) {
  if (PERF.lights !== 'auto' || PERF.lightsAuto || mode !== 'fly' || !drone.armed) return;
  if (!world.objs.filter(o => o.light).length || world.objs.filter(o => o.light).length <= 4) {
    PERF.lightsAuto = 'full';
    return;
  }
  const now = performance.now() / 1000;
  if (!LA.t0) LA.t0 = now;
  LA.t = now - LA.t0; /* real time: dt is capped at 0.1 s a frame */
  if (LA.t < 2) return;
  LA.n++;
  if (LA.t < 6) return;
  const fps = LA.n / (LA.t - 2);
  PERF.lightsAuto = fps < 50 ? 'few' : 'full';
  if (PERF.lightsAuto === 'few') {
    mapLightsBuild();
    flash(`<b>LIGHTING REDUCED</b><small>${Math.round(fps)} fps here · Options → Graphics → Map lights</small>`, 'warn');
  }
}
const buzzE = new THREE.Euler(),
  buzzQ = new THREE.Quaternion(),
  buzzS = { x: 0, y: 0 };
// Input lag on low-end machines (2026-11-19: "fps looked fine, the controls felt sluggish"): the trick detector used to run
// inside the physics loop, before the frame was drawn, so every millisecond it took (4 ms a frame on Moose on a fast PC,
// several times that on a slow one) came between reading the sticks and the picture. Now the physics runs first, the frame
// is drawn and handed to the GPU, and only then does the detector judge the same physics steps, one by one, from a
// snapshot of each (the Drone replaces pos / vel / q / w every step, so a snapshot holds them by reference). The calls are
// identical; trick pop-ups come one frame later. Arming while steps wait (`detArm`) is queued in its place too.
const detQ = [];
let sess3d = false; // was 3D mode used at any point in this flight? (set at each flight start in menus.js)
function detSnap(d, rc) {
  const s = Object.create(S.Drone.prototype);
  s.pos = d.pos;
  s.vel = d.vel;
  s.q = d.q;
  s.w = d.w;
  s.time = d.time;
  s.soc = d.soc;
  s.armed = d.armed;
  s.crashed = d.crashed;
  s.contactThisStep = d.contactThisStep;
  s.contactNormal = d.contactNormal && { x: d.contactNormal.x, y: d.contactNormal.y, z: d.contactNormal.z };
  s.contactOwner = d.contactOwner;
  s.contactGround = d.contactGround;
  s.lastImpact = d.lastImpact;
  s.rc = rc;
  s.m3d = tune.flightMode === '3d';
  if (s.m3d) sess3d = true; // any 3D flying makes it a 3D run (the 3D board)
  // 3D mode: the detector reads tricks flown from inverted in a mirrored frame
  return s;
}
function detArm(on) {
  if (detQ.length) detQ.push({ arm: on, s: detSnap(drone, lastRC) });
  else detector.onArmChange(drone, on);
}
// The trick detector on its own core (2026-11-20, owner: "where we need to go next"; `DW`): when the browser allows it, the
// detector runs in a Web Worker built from the page's own sim.js and tricks.js, on a copy of the world. The main thread only
// posts each frame's step snapshots (and arm changes, resets, the camera tilt, the pilot's profile, a rebuilt world) and
// reads back what the game shows: calls, maybes, busy, the passes and crossings for the "what counted" list and combo timer,
// pending and live tricks, the clock, and (for the Warm-up and Trick Calibration) tokens and debug rows. The local detector
// object stays the one every other file talks to: its methods are routed to the worker. The same code on the same steps
// makes the same calls; the replies arrive a frame or two later. Any failure falls back to the old in-page detector
// (`store 'detWorker'` false turns the worker off; F3 shows which is running).
const DW = {
  on: false,
  switchAfterReset: null,
  retiringImmel: null,
  dead: false,
  w: null,
  events: [],
  maybes: [],
  busy: false,
  prov: [],
  live: [],
  cross: [],
  passes: [],
  sentWorld: null,
  sentV: -1,
  pending: 0,
  wantDbg: false,
  q: [], // steps in each message the worker has not answered yet, oldest first
  gen: 0, // bumped by every reset: answers about steps from before it are dropped
  lagT: 0,
  old: null, // a worker that fell behind, left to finish the steps it was given
  late: [] // its calls and maybes, handed on by detFlush
};
// A worker that falls behind (bob, 2026-12-12: birdy's calls came 15-90 s late and the ones still queued when the 2:00
// session ended were lost) hands detection back to the page: `DW_LAG` s of steps waiting for `DW_LAG_T` ms.
const DW_LAG = 1,
  DW_LAG_T = 2000;
function dwLag() {
  let n = 0;
  for (const k of DW.q) n += k;
  return n * DT;
}
function dwStart() {
  if (DW.on || DW.dead || !store.get('detWorker', true) || typeof Worker === 'undefined') return;
  try {
    const src = k => {
      for (const sc of document.scripts) {
        const t = sc.textContent || '';
        if (t.startsWith(k)) return t;
      }
      return null;
    };
    const tr = src('// Trick values'),
      sm = src('// Pro Whooper — simulation core');
    if (!tr || !sm) return;
    const body = `;(function(){ const S = self.Sim; let det = null; const sent = new WeakSet(); const DTS = ${DT};
  const fresh = (arr, max) => { const out = []; for (const x of arr || []) if (!sent.has(x)) { sent.add(x); out.push(x); } return out.slice(-max); };
  const plain = x => { try { return structuredClone(x); } catch (e) { return JSON.parse(JSON.stringify(x, (k, v) => typeof v === 'function' ? undefined : v)); } };
  const rehydrate = s => Object.setPrototypeOf(s, S.Drone.prototype);
  self.onmessage = e => { const m = e.data;
    if (m.t === 'init') { if (m.community) S.setCommunity(m.community); if (m.library) S.setLibrary(m.library); if (m.witness) S.setWitness(m.witness); det = new S.TrickDetector(m.world); det.immelPreview = !!m.immel; det.camTilt = m.camTilt; if (m.pilot) det.setPilot(m.pilot); return; }
    if (!det) return;
    if (m.t === 'world') { det.world = m.world; det.reset(); return; }
    if (m.t === 'reset') { det.reset(); return; }
    if (m.t === 'camTilt') { det.camTilt = m.v; return; }
    if (m.t === 'pilot') { det.setPilot(m.p); return; }
    if (m.t === 'debug') { det.debug = m.v; return; }
    if (m.t === 'stall') { const end = performance.now() + m.ms; while (performance.now() < end); return; }
    if (m.t === 'steps') { if (m.want && !Array.isArray(det.debug)) det.debug = []; for (const s of m.items) { if (s.arm !== undefined) { det.onArmChange(rehydrate(s.s), s.arm); continue; } rehydrate(s); det.update(s, DTS, s.rc); det.postStep(s); }
      if (m.finishImmel) det.immelFinish(true);
      const r = { t: 'out', g: m.g, settled: m.finishImmel, events: det.drain(), maybes: det.drainMaybes ? det.drainMaybes() : [], busy: det.busy(), time: det.time, prov: det.provisional(), live: det.liveState ? det.liveState() : [],
        cross: fresh(det.crossLog, 40), passes: fresh(det.passes, 40) };
      const preview = det.pendingAward();
      if (preview && !sent.has(preview)) {
        sent.add(preview);
        r.immel = preview;
      }
      if (det.immelPreview && !preview) r.immel = null;
      if (m.want) { r.toks = (det.toks || []).slice(-40); r.cur = (det.cur || []).filter(Boolean); r.debug = (det.debug || []).slice(-8); }
      self.postMessage(plain(r)); } };
})();`;
    const url = URL.createObjectURL(new Blob([tr, '\n', sm, '\n', body], { type: 'text/javascript' }));
    const w = DW.w = new Worker(url);
    URL.revokeObjectURL(url);
    DW.w.onmessage = e => {
      const r = e.data;
      if (!r || r.t !== 'out') return;
      if (r.g !== DW.gen || DW.w !== w) return;
      DW.pending = Math.max(0, DW.pending - 1);
      DW.q.shift();
      DW.events.push(...r.events);
      if (DW.workerEv) for (const x of r.events) DW.workerEv.push(x.name + '@' + x.t.toFixed(3));
      DW.maybes.push(...r.maybes);
      DW.busy = r.busy;
      DW.prov = r.prov;
      DW.settled = !!r.settled;
      if ('immel' in r) DW.immel = r.immel;
      DW.live = r.live;
      detector.time = r.time;
      for (const c of r.cross) DW.cross.push(c);
      for (const p of r.passes) DW.passes.push(p);
      if (DW.cross.length > 80) DW.cross.splice(0, DW.cross.length - 60);
      if (DW.passes.length > 80) DW.passes.splice(0, DW.passes.length - 60);
      if (r.settled && scoreExit) return scoreExit();
      if (r.toks) {
        detector.toks = r.toks;
        detector.cur = r.cur;
        detector.debug = r.debug;
      }
    };
    DW.w.onerror = err => {
      console.warn('trick detector worker failed, back to the page:', err && err.message);
      if (DW.w !== w) return;
      if (scoreExit) return scoreExit(true);
      detector.time += dwLag();
      finishImmelExit();
      dwStop(true);
    };
    const D = detector,
      orig = { reset: D.reset.bind(D), setPilot: D.setPilot.bind(D) };
    DW.orig = orig;
    let tilt = D.camTilt,
      wld = D.world;
    DW.w.postMessage({
      t: 'init',
      immel: D.immelPreview,
      world: wld,
      camTilt: tilt,
      community: S.community || null,
      library: S.library || null,
      witness: S.witnessSrc || null,
      pilot: store.get('pilot', null)
    });
    DW.sentWorld = wld;
    DW.sentV = wld.__v || 0;
    Object.defineProperty(D, 'camTilt', {
      configurable: true,
      get: () => tilt,
      set: v => {
        tilt = v;
        if (DW.on) DW.w.postMessage({ t: 'camTilt', v });
      }
    });
    Object.defineProperty(D, 'world', {
      configurable: true,
      get: () => wld,
      set: v => {
        wld = v;
      }
    });
    D.reset = () => {
      orig.reset();
      DW.gen++;
      DW.pending = DW.q.length = 0;
      DW.lagT = 0;
      DW.settled = false;
      detQ.length = 0;
      DW.events.length = 0;
      DW.maybes.length = 0;
      DW.busy = false;
      DW.prov = [];
      DW.immel = null;
      DW.live = [];
      DW.cross.length = 0;
      DW.passes.length = 0;
      D.crossLog = DW.cross;
      D.passes = DW.passes; // reset() gives the page copy fresh arrays: point them at the worker's mirror again (the 'what counted' list and combo timer went quiet after the first reset)
      if (DW.on) {
        if (DW.sentWorld !== wld || DW.sentV !== (wld.__v || 0)) {
          DW.w.postMessage({ t: 'world', world: wld });
          DW.sentWorld = wld;
          DW.sentV = wld.__v || 0;
        } else DW.w.postMessage({ t: 'reset' });
      }
    };
    D.setPilot = p => {
      const r = orig.setPilot(p);
      if (DW.on) DW.w.postMessage({ t: 'pilot', p });
      return r;
    };
    D.onArmChange = (d, on) => {
      if (!DW.on) return;
      DW.pending++;
      DW.q.push(0);
      DW.w.postMessage({ t: 'steps', g: DW.gen, items: [{ arm: on, s: detSnap(d, lastRC) }], want: DW.wantDbg });
    };
    D.drain = () => DW.events.splice(0);
    D.drainMaybes = () => DW.maybes.splice(0);
    D.busy = () => DW.busy;
    D.provisional = () => DW.prov;
    D.liveState = () => DW.live;
    D.crossLog = DW.cross;
    D.passes = DW.passes;
    Object.defineProperty(D, 'maybes', { configurable: true, get: () => DW.maybes, set: () => {} });
    DW.on = true;
  } catch (err) {
    console.warn('trick detector worker not available:', err && err.message);
    dwStop(true);
  }
}
// tests: window.__pwDW.shadowOn() runs an in-page copy alongside to compare the calls
window.__pwDW = {
  DW,
  det: () => detector,
  feed: snaps => {
    for (const x of snaps) {
      Object.setPrototypeOf(x, S.Drone.prototype);
      detQ.push(x);
    }
    detFlush(performance.now());
  },
  shadowOn: () => {
    DW.shadow = new S.TrickDetector(world);
    DW.shadow.immelPreview = detector.immelPreview;
    DW.shadow.camTilt = detector.camTilt;
    DW.shadow.setPilot(store.get('pilot', null));
    DW.shadowEv = [];
    DW.workerEv = [];
  }
};
setTimeout(dwStart, 0);
// A detector cannot inherit the other one's open move or its obstacle history.
// Keep the return and exit on the same detector if the pilot changes this option.
function dwSelect(on, afterReset = false) {
  DW.switchAfterReset = null;
  if (on === DW.on) return true;
  if (!afterReset && detector.immelPreview && mode === 'paused' &&
      (DW.immel || detector.pendingAward() || DW.retiringImmel || DW.pending || DW.events.length || DW.late.length ||
       detector.provisional().includes('Pole Dance'))) {
    DW.switchAfterReset = on;
    return false;
  }
  if (on) {
    DW.dead = false;
    dwStart();
  } else dwStop(false);
  return true;
}
function resetFlightDetector(respawning = false) {
  if (!respawning) hatLab.settle();
  hatLab.challenges.reset();
  detector.reset();
  const on = DW.switchAfterReset;
  if (on !== null) dwSelect(on, true);
}
function dwStop(dead, keep) {
  if (DW.w && !keep)
    try {
      DW.w.terminate();
    } catch {
      /* gone already */
    }
  DW.w = null;
  DW.q.length = 0;
  DW.pending = 0;
  DW.dead = DW.dead || dead;
  if (!DW.on) return;
  DW.on = false;
  DW.immel = null;
  // back to the page's own detector: the routed methods go back to the class's own, from a clean start
  const D = detector;
  for (const k of ['reset', 'setPilot', 'onArmChange', 'drain', 'drainMaybes', 'busy', 'provisional', 'liveState'])
    delete D[k];
  for (const k of ['camTilt', 'world', 'maybes']) {
    const v = D[k];
    delete D[k];
    D[k] = k === 'maybes' ? [] : v;
  }
  D.crossLog = [];
  D.passes = [];
  D.reset();
}
// The worker fell behind: the page detects from here on (for this page load), and the worker is left to finish the
// steps it already has, so their calls still come (late) instead of being lost; a reset drops them.
function dwSlow(lag) {
  const w = DW.w,
    g = DW.gen;
  let left = DW.q.length;
  if (detector.immelPreview) {
    // An immediate respawn can beat the worker's final answer. Retain only its
    // last acknowledged hold until the matching settlement or upgrade arrives.
    DW.retiringImmel = DW.immel;
    DW.late.push(...DW.events.splice(0).map(ev => ({ ev })));
    left++;
    w.postMessage({ t: 'steps', g, items: [], finishImmel: true });
  }
  DW.old = w;
  w.onmessage = e => {
    const r = e.data;
    // Reset drops earlier generations from DW.q. Their replies cannot
    // consume the count of batches still owed by this worker.
    if (!r || r.t !== 'out' || r.g !== g || DW.old !== w) return;
    if (DW.gen === g) {
      if ('immel' in r) DW.retiringImmel = r.immel;
      DW.late.push(...r.events.map(x => ({ ev: x })), ...r.maybes.map(x => ({ m: x })));
    }
    if (--left <= 0) dwOldDone();
  };
  w.onerror = () => {
    if (DW.gen === g && DW.retiringImmel) {
      DW.late.push({ ev: { ...DW.retiringImmel, immelSettled: true } });
      DW.retiringImmel = null;
    }
    dwOldDone();
  };
  // the page's detector carries on the worker's clock from the step after the ones the worker still has: the late calls,
  // maybes and their tokens are in that clock, and recapEvent / recapMaybe place them by detector.time (a page clock restarted
  // at 0 put their review spans tens of seconds off, start after end)
  const tGo = (+detector.time || 0) + dwLag();
  dwStop(true, true);
  const D = detector;
  D.time = tGo;
  D.reset = function () {
    DW.gen++;
    DW.late.length = 0;
    DW.retiringImmel = null;
    return S.TrickDetector.prototype.reset.call(this);
  };
  if (!left) dwOldDone();
  console.warn('trick detector worker fell behind by ' + lag.toFixed(1) + ' s: detecting on the page');
  if (typeof errNote === 'function') errNote('trick detector worker fell behind ' + lag.toFixed(1) + ' s', 'play.js dwSlow');
}
function dwOldDone() {
  if (!DW.old) return;
  try {
    DW.old.terminate();
  } catch {
    /* gone already */
  }
  DW.old = null;
  if (DW.on === false && DW.exitRetiring) DW.exitRetiring();
  // dwSlow's reset stays: calls the old worker sent while the game was paused or on its results (a session that ended while it
  // caught up) wait in DW.late, and the next flight's reset must drop them, not score them in that flight
}
// The 2:00 buzzer (bob, 2026-12-12: "Tricks at the buzzer should not be lost"). A trick is called a moment after it is flown: the
// detector waits to see how it ends (up to ~1.4 s), and with the detector worker its answer comes a frame or more later still. The
// session used to end the instant the clock hit 0, so a trick landed at the buzzer, and any call still on its way, never scored.
// Now the clock stops at 0 (TIME!) and the pilot flies on for up to `BUZZ_FLY` s while the detector finishes what was started; a
// trick whose move began by the buzzer (`buzzLate`: its earliest token, judged window or lap time) scores, anything begun after it
// is only in the replay. If the detector is still busy then (a trippy still spinning), the quad is disarmed so live laps bank, and
// the session ends once the detector has judged the steps after that (at most `BUZZ_WAIT` s more). Gaps, INVERTED, goals and community
// tricks after the buzzer do not score either.
const BUZZ_FLY = 3,
  BUZZ_WAIT = 2.5,
  BUZZ_SLACK = 0.05;
function buzzStart(now) {
  detFlush(now);
  session.timeLeft = 0;
  session.buzz = { detT: (+detector.time || 0) + (DW.on ? dwLag() : 0), at: now, phase: 'fly', waitAt: 0 };
  flash('<b>TIME!</b><small>finishing your last trick…</small>', 'near');
}
// when the move behind a call began, on the detector's clock
function buzzMoveStart(ev) {
  let a = Number.isFinite(ev.t) ? ev.t : Infinity;
  if (ev.toks && ev.toks.length) for (const k of ev.toks) if (Number.isFinite(k.t0)) a = Math.min(a, k.t0);
  if (ev.watch && Number.isFinite(ev.watch.t0)) a = Math.min(a, ev.watch.t0);
  if (Number.isFinite(ev.dur) && Number.isFinite(ev.t)) a = Math.min(a, ev.t - ev.dur);
  if (Number.isFinite(ev.t0)) a = Math.min(a, ev.t0);
  return a;
}
// begun after the 2:00 buzzer: not scored
function buzzLate(ev) {
  const B = session && session.buzz;
  return !!B && buzzMoveStart(ev) > B.detT + BUZZ_SLACK;
}
function buzzOn() {
  return !!(session && session.buzz);
}
function buzzTick(now) {
  const B = session.buzz,
    upTo = T => (+detector.time || 0) >= T - 1e-6 && !DW.old; // the detector has judged every step up to T (the worker answered them)
  if (B.phase === 'fly') {
    if (upTo(B.detT) && !detector.busy()) {
      detFlush(now);
      endSession();
      return;
    }
    if (now - B.at < BUZZ_FLY * 1000) return;
    // still busy: a lap trick still going banks its whole laps on a disarm; then a few more steps and every answer
    if (drone.armed) setArmed(false);
    B.phase = 'wait';
    B.waitAt = now;
    B.armT = (+detector.time || 0) + (DW.on ? dwLag() : 0) + (detQ.length + 10) * DT;
    return;
  }
  if (!upTo(B.armT) && now - B.waitAt < BUZZ_WAIT * 1000) return;
  detFlush(now);
  endSession();
}
// tests: the session and its score, to drive the buzzer from a headless browser
window.__pwBuzz = { get: () => ({ session, score, mode, armed: drone.armed }), late: buzzLate };
function drainLateCalls() {
  if (!DW.late.length) return;
  for (const x of DW.late.splice(0)) {
    if (x.ev) onTrick(x.ev);
    else if (x.m) recapMaybe(x.m);
  }
}
// End-of-run fence. Normal pause is reversible and must not settle the preview.
// The worker replies in FIFO order. Let it consume all submitted samples before
// logging the run, or fall back once to the last confirmed preview on failure.
let scoreExit = null;
function deferScoreExit(continueExit) {
  if (scoreExit) return true;
  if (!detector.immelPreview || race.on || session?.finished || (mode !== 'paused' && mode !== 'fly')) return false;
  if (detQ.length) detFlush(performance.now());
  // A settlement reply is final for this batch, even if another reading
  // remains provisional. Never start another wait for the same samples.
  if (!DW.old && !(DW.on && (DW.pending || (!DW.settled && (DW.immel || DW.prov.includes('Pole Dance')))))) return false;
  const prior = mode;
  mode = 'paused';
  let shown = false;
  const showWait = setTimeout(() => {
    if (!proc.on) {
      shown = true;
      procShow('Finishing your run', 'Checking the last trick…', 0.9);
    }
  }, 160);
  const timeout = setTimeout(() => complete(true), BUZZ_WAIT * 1000);
  function complete(failed = false) {
    if (scoreExit !== complete) return;
    clearTimeout(timeout);
    clearTimeout(showWait);
    if (shown) procHide();
    DW.exitRetiring = null;
    if (failed) {
      // Snapshot before retiring the worker. Ignore every reply after retirement.
      // Position the fallback at its original time, even if a final batch was lost.
      if (DW.on) detector.time += dwLag();
      if (DW.w) DW.w.onmessage = DW.w.onerror = null;
      if (DW.old) {
        DW.old.onmessage = DW.old.onerror = null;
        dwOldDone();
      }
      finishImmelExit();
      if (DW.on) dwStop(true);
    }
    scoreExit = null;
    mode = prior;
    continueExit();
  }
  scoreExit = complete;
  if (DW.old) DW.exitRetiring = complete;
  if (DW.on) {
    DW.pending++;
    DW.q.push(0);
    try {
      DW.w.postMessage({ t: 'steps', g: DW.gen, items: [], finishImmel: true });
    } catch {
      complete(true);
    }
  }
  return true;
}


function finishImmelExit() {
  if (!detector.immelPreview || race.on || session?.finished || (mode !== 'fly' && mode !== 'paused')) return;
  const previous = mode;
  try {
    mode = 'fly';
    finishImmelBoundary();
  } finally {
    mode = previous;
  }
}
// Called only at a hard boundary, immediately before reset or the results sheet.
// The worker mirror is a fallback for an acknowledged but still provisional call.
function finishImmelBoundary() {
  if (!detector.immelPreview || race.on || mode !== 'fly') return;
  drainLateCalls();
  if (DW.retiringImmel) {
    const ev = DW.retiringImmel;
    DW.retiringImmel = null;
    onTrick({ ...ev, immelSettled: true });
  }
  if (!DW.on) detector.immelFinish(true);
  for (const e of detector.drain()) onTrick(e);
  if (DW.on && DW.immel) {
    const ev = DW.immel;
    DW.immel = null;
    onTrick({ ...ev, immelSettled: true });
  }
}
function detFlush(now) {
  if (detQ.length && DW.on) {
    const items = detQ.splice(0);
    for (const s of items) if (s.contactNormal === null) delete s.contactNormal;
    DW.wantDbg = !!(
      (typeof train !== 'undefined' && train.on) ||
      (typeof warm !== 'undefined' && warm.on) ||
      (typeof coach !== 'undefined' && coach.on)
    );
    DW.pending++;
    DW.q.push(items.length);
    DW.w.postMessage({ t: 'steps', g: DW.gen, items, want: DW.wantDbg });
    if (DW.shadow)
      for (const s of items) {
        if (s.arm !== undefined) DW.shadow.onArmChange(s.s, s.arm);
        else {
          DW.shadow.update(s, DT, s.rc);
          DW.shadow.postStep(s);
        }
        for (const e of DW.shadow.drain()) DW.shadowEv.push(e.name + '@' + e.t.toFixed(3));
      }
  } // test hook: the same steps in the page too
  if (DW.on) {
    const lag = dwLag();
    if (lag < DW_LAG) DW.lagT = 0;
    else if (!DW.lagT) DW.lagT = now;
    else if (!scoreExit && now - DW.lagT > DW_LAG_T) dwSlow(lag);
  }
  if (detQ.length) {
    for (const s of detQ) {
      if (s.arm !== undefined) {
        detector.onArmChange(s.s, s.arm);
        continue;
      }
      detector.update(s, DT, s.rc);
      detector.postStep(s);
    }
    detQ.length = 0;
  }
  if (mode !== 'fly' || race.on) return;
  drainLateCalls();
  for (const ev of detector.drain()) onTrick(ev);
  lapTick();
  if (detector.maybes && detector.maybes.length)
    for (const m of detector.drainMaybes()) {
      recapMaybe(m);
      if (store.get('maybeFlash', false))
        flash(
          `<b>MAYBE: ${esc(m.name)}?</b><small>the trick library's guess · not scored · say yes or no in SKITTLES mode</small>`,
          'near'
        );
    }
  comboLink(now / 1000);
  if (combo.active && now / 1000 - combo.lastT > COMBO_IDLE && !detector.busy()) comboEnd(false);
}
function frame(now) {
  const benchView=garageView();
  if(benchView==='park'){lastT=now;requestAnimationFrame(frame);return}

  // Fly is opaque. Keep input and detection ticking, but skip the hidden world.
  // Thumbnail capture and live previews still need the renderer.
  const stillMenu = mode === 'menu' && !flightLab?.reviewing && !benchView && !race.on && !window.__pwView &&
    !$('#mainMenu').classList.contains('hide') && (
      document.body.dataset.fd === 'fly' ||
      (!MY_MAP && !COMM_MAP && (mapEffects?.entry.stillPreview || mapEffects?.screenshot) &&
        window.PW_MAPTHUMBS?.[MAP_ID] && world.id === mapEffects.entry.id));
  if (!stillMenu && mapEffects && world.id === mapEffects.entry.id && !race.on) mapEffects.tick(now);
  requestAnimationFrame(frame);
  let dt = Math.min(0.1, (now - lastT) / 1000);
  lastT = now;
  if (lessonStudio.basics()) return lessonStudio.tick(dt);
  lightsAuto(dt);
  gfxOffer();
  stickOfferTick(dt);
  resAutoTick();
  const pf = PERF.on,
    fT0 = pf ? performance.now() : 0;
  let tPh = 0,
    tDe = 0,
    tR = 0;
  if (pf) ((renderer.info.autoReset = false), renderer.info.reset());
  if (mode === 'fly') {
    const rc = getRC(dt);
    lastRC = rc;
    const cts = coachTimeScale(dt);
    if (coachFrozen() || coachHeld(rc) || rgHeld()) acc = 0;
    else acc += dt * cts;
    let n = 0; // Train's pauses between steps ease in and out; stopped, nothing moves, nothing is judged or recorded
    const wasFlying = drone.armed && !drone.crashed;
    let sampledImpact = false;
    while (acc >= DT && n < 120) {
      const p0 = race.on ? { x: drone.pos.x, y: drone.pos.y, z: drone.pos.z } : drone.pos;
      if (pf) {
        const a = performance.now();
        drone.step(rc, DT);
        tPh += performance.now() - a;
      } else drone.step(rc, DT);
      // Retain the swept path up to an impact even on long display frames.
      if (wasFlying && drone.crashed && !sampledImpact) {
        sampledImpact = true;
        hatLab.beforeImpact(p0, n * DT);
      }
      if (mapEffects?.step && !race.on && drone.world === world && world.id === mapEffects.entry.id)
        mapEffects.step(drone,p0);
      if (!race.on) {
        if (lessonStudio.trick()) lessonStudio.sample(rc);
        detQ.push(detSnap(drone, rc));
        recordTrace(rc);
      } // judged after the frame is drawn (detFlush)
      if (lateTrick && drone.contactThisStep) lateBumpCheck();
      if (drone.contactThisStep) betweenBumpCheck();
      if (actx) audioContact();
      if (bumpWait) betweenBumpTick();
      invTick(DT);
      if (drone.contactThisStep && CAT.ids.has(drone.contactOwner)) catHit(); // Slackvegan's bodega cat
      if (world.goals) goalTick(); // TC Warehouse's nets
      acc -= DT;
      n++; // racing is about the track and the clock: no trick judging
      if (race.on) raceStep(p0, DT);
    }
    if (n >= 120) {
      acc = 0;
      if (pf) PERF.acc.drop = (PERF.acc.drop || 0) + 1;
    }
    if (pf) PERF.acc.steps += n;
    if(n)hatLab.sample(n*DT);
    if (coach.on) coachLive(n * DT); // Train: pause as a step's rotation comes round
    if (lessonStudio.trick()) lessonStudio.fly(dt);
    coachGhost(dt, n * DT); // Train's drill: the ghost to follow
    renderCombo();
    // Forgiving crashes: the pilot does not have to cycle the arm switch. After a crash, drop the throttle to zero and
    // the quad is righted and armed again (as long as the arm switch is still on / it was armed when it crashed).
    if (drone.crashed) {
      if (crashAt == null) {
        crashAt = now;
        crashLock = wasArmed;
      } else if (crashLock && now - crashAt > 350 && thrArmOk(lastRC.thr) && mode !== 'judge' && !race.on) {
        crashLock = false;
        setArmed(true);
      }
    } else {
      crashAt = null;
      wasArmed = drone.armed;
    }
    autoArmTick();
    if (drone.armed) {
      if (flightTime < FLOWN_S && flightTime + dt >= FLOWN_S) store.set('flown', true); // the Warm-up is offered after this (pilotWarmAsk)
      flightTime += dt;
    }
    if (session && session.started) {
      if (!session.buzz) {
        session.timeLeft -= dt;
        if (session.timeLeft <= 0) buzzStart(now);
      } else buzzTick(now);
    }
    updateAudio();
    hud();
    flightHUD.tick();
    passFeed();
    stickHud(rc);
    if (race.on) raceHud();
  } else if (actx && mode !== 'viewer') {
    quietMotors();
  }
  if (tcLife && mode === 'fly' && activeWorld === world) tcLifeTick(tcLife,dt,drone.pos,lastRC);
  if (actx && (tcRoom || mode === 'fly')) tcRoomTone();
  if (mode !== 'fly' && mode !== 'paused') flightHUD.sync();
  if (mode === 'judge') judgeStep(dt);
  if (mode !== 'fly') detFlush(now);
  if (mode === 'menu') flightDeck?.stickTick(now);
  if (stillMenu) return;
  if (mode === 'menu' && flightLab?.reviewing) return flightLab.draw(now);
  if (mode === 'editor') {
    editorFrame(dt);
    return;
  }
  if (mode === 'mapedit') {
    mapEditFrame(dt);
    return;
  }
  if (mode === 'rgreview') {
    rg2ReviewFrame(dt); // RaceGOW 2's lap review (rgguide.js)
    return;
  }
  if (mode === 'bbreplay') brStep(dt);
  if (mode === 'recap') recapStep(dt);
  if (mode === 'viewer') fvStep(dt);
  if (mode === 'fly' && warm.on) warmTick();
  if (race.on) raceVisuals(dt);
  if (mode === 'fly' || mode === 'paused') ghostStep(mode === 'fly' ? dt : 0);
  // Scrubbing a paused line moves the picture only. The live drone stays at its exact pause pose.
  const preview = benchView?.pos ? benchView : mode === 'paused' && pauseDashboard.pose(dt);
  const visual = preview || drone;
  flightLab?.pilot?.syncRig();hatLab.syncReplay();
  droneMesh.position.set(visual.pos.x, visual.pos.y, visual.pos.z);
  droneMesh.quaternion.set(visual.q.x, visual.q.y, visual.q.z, visual.q.w);
  droneMesh.scale.setScalar(mode === 'judge' && judge.cam !== 'fpv' ? 2.5 : 1);
  droneMesh.visible = showFrame || (mode === 'menu' && !preview) || (!preview && (mode === 'judge' ? judge.cam : camMode) !== 'fpv'); // H / Garage: hide the frame in the FPV view   // big only for Judge the Bot's spectator view; real size everywhere else
  for (let i = 0; i < 4; i++) {
    const w = drone.motorW[i];
    propGroups[i].rotation.y += params.motors[i].spin * Math.max(-0.9, Math.min(w * dt, 0.9));
    propDiscs[i].material.opacity = Math.min(0.35, (Math.abs(w) / params.stats.rpmMax) * 2.4);
    propGroups[i].visible = w < 2500;
    // slower than the real thing, so the eye can follow the whirlpool: about two turns a second at full speed
    if (propBells[i]) propBells[i].rotation.y += params.motors[i].spin * Math.min(0.4, (w / params.stats.rpmMax) * 9.55 * 13 * dt);
  }
  // cameras
  rcamRestore();
  let cam; if(mode==='menu' && !preview){ const t = (now / 1000) * 0.08,
      V = window.__pwView || menuView; // __pwView {p, l}: a fixed camera for tools/map_thumbs.py
    if (V) {
      chaseCam.position.set(V.p[0], V.p[1], V.p[2]);
      chaseCam.lookAt(V.l[0], V.l[1], V.l[2]);
    } else {
      chaseCam.position.set(Math.sin(t) * 16, 5 + Math.sin(t * 1.7) * 1.5, Math.cos(t) * 16);
      chaseCam.lookAt(0, 1.5, -3);
    }
    cam = chaseCam;
  } else if (mode === 'judge' && judge.cam === 'spectator' && judge.camPos) {
    // drag to orbit round the flight, wheel to zoom (double-click resets)
    const o = judge.orb || (judge.orb = { yaw: 0, pitch: 0, zoom: 1 }),
      C = judge.look,
      v = S.sub(judge.camPos, C),
      r = Math.hypot(v.x, v.y, v.z) * o.zoom;
    const yaw0 = Math.atan2(v.x, v.z) + o.yaw,
      pit = Math.max(-0.2, Math.min(1.45, Math.asin(Math.max(-1, Math.min(1, v.y / (Math.hypot(v.x, v.y, v.z) || 1)))) + o.pitch));
    cam = chaseCam;
    chaseCam.position.set(
      C.x + Math.sin(yaw0) * Math.cos(pit) * r,
      Math.max(0.15, C.y + Math.sin(pit) * r),
      C.z + Math.cos(yaw0) * Math.cos(pit) * r
    );
    const tgt = new THREE.Vector3(drone.pos.x, drone.pos.y, drone.pos.z);
    judge.lookS = judge.lookS ? judge.lookS.lerp(tgt, 1 - Math.exp(-dt * 5)) : tgt.clone();
    chaseCam.lookAt(judge.lookS);
  } else if (rcamOn()) {
    cam = rcamApply(dt); // the replay cameras (replaycam.js): smooth FPV, cine, tripod, orbit
  } else if (preview || (mode === 'judge' ? judge.cam : camMode) === 'fpv') {
    cam = fpvCam;
    const cp = S.add(visual.pos, S.qrot(visual.q, droneLens || params.camPos));
    fpvCam.position.set(cp.x, cp.y, cp.z);
    tmpQ.set(visual.q.x, visual.q.y, visual.q.z, visual.q.w);
    tiltQ.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (tune.camTilt * Math.PI) / 180);
    fpvCam.quaternion.copy(tmpQ).multiply(tiltQ);
    // the fine buzz a real FPV picture has (frame and motor vibration, 40 Hz and up in the owner's logs): seen, not flown
    if ((tune.camBuzz ?? 0) > 0 && (benchView?.pos || (drone.armed && !drone.crashed && mode === 'fly'))) {
      const load = benchView?.pos ? 1 : Math.min(2, drone.thrust.reduce((a, b) => a + Math.abs(b), 0) / (params.mass * 9.81)),
        A = tune.camBuzz * 0.0012 * (0.25 + load),
        s = 0.35; // smoothed, so it hums rather than jitters
      buzzS.x += ((Math.random() - 0.5) * A - buzzS.x) * s;
      buzzS.y += ((Math.random() - 0.5) * A - buzzS.y) * s;
      buzzE.set(buzzS.x, buzzS.y, 0);
      fpvCam.quaternion.multiply(buzzQ.setFromEuler(buzzE));
    }
  } else {
    cam = chaseCam;
    const f = drone.fwd();
    const fl = Math.hypot(f.x, f.z) || 1;
    const target = new THREE.Vector3(drone.pos.x - (f.x / fl) * 0.45, drone.pos.y + 0.16, drone.pos.z - (f.z / fl) * 0.45);
    chasePos.lerp(target, 1 - Math.exp(-dt * 6));
    chaseCam.position.copy(chasePos);
    chaseCam.lookAt(drone.pos.x, drone.pos.y + 0.02, drone.pos.z);
  }
  if (mode === 'review') {
    if (KM.grp) KM.grp.visible = false;
    reviewTick();
    return;
  }
  if (lessonStudio.trick() && mode === 'lesson') cam = lessonStudio.watch(dt);
  const rT0 = pf ? performance.now() : 0;
  if (world.theme === 'vice') viceTick(Math.min(0.1, dt || 0.016), drone.pos);
  if (world.theme === 'dusk') duskTick(Math.min(0.1, dt || 0.016));
  if (world.theme === 'nyc') nycTick(Math.min(0.1, dt || 0.016));
  if (world.theme === 'park') parkTick(Math.min(0.1, dt || 0.016));
  if (world.theme === 'machine') machineTick(Math.min(0.1, dt || 0.016));
  if (world.look === 'lofi') hauntTick(Math.min(0.1, dt || 0.016));
  if (world.theme === 'house') houseTick(Math.min(0.1, dt || 0.016));
  if (world.theme === 'facility') facilityTick(Math.min(0.1, dt || 0.016));
  if (world.belts) beltTick(Math.min(0.1, dt || 0.016));
  meowTick(Math.min(0.1, dt || 0.016));
  kwadMarkSync(performance.now() / 1000);
  if (mode === 'fly')
    meXFlyTick(Math.min(0.1, dt || 0.016)); // test-flying a layout: the helper overlay (mehelpers.js)
  else if (HV) HV.grp.visible = false;
  if (mapEffects && !race.on && world.id === mapEffects.entry.id)
    mapEffects.beforeRender(cam, cam === fpvCam ? visual.pos : null);
  workshopRig.view(cam);
  hatLab.external(cam,now);
  closeFrame.value = cam === fpvCam;
  renderer.render(scene, cam);
  if (flightLab?.active && mode === 'fly') flightLab.tick(cam);
  closeFrame.value = false;
  if (BLOOM.on && (race.on || world.theme === 'vapor' || world.theme === 'vice' || world.theme === 'dusk' || world.theme === 'nyc'))
    bloomRender(cam); // racing: the gates' LEDs glow
  if (mode === 'fly') lookSignal(Math.min(0.1, dt || 0.016));
  lookRender(cam, dt); // the FPV camera's look (fpvlook.js): lens, analog / HD character, rolling shutter, breakup
  if (PERF.fx) fxRender();if(benchView?.pos)benchView.paint(canvas,fpvCam);
  if (pf) tR = performance.now() - rT0;
  if (detQ.length) {
    const a = pf ? performance.now() : 0;
    detFlush(now);
    if (pf) tDe += performance.now() - a;
  }
  if (pf) perfFrame(now, fT0, tPh, tDe, tR);
  if (mode === 'recap' && recap.rec) recapRecFrame();
  frames++;
  fpsT += dt;
  if (fpsT > 0.5) {
    $('#fps').textContent = Math.round(frames / fpsT) + ' fps';
    frames = 0;
    fpsT = 0;
  }
}
function resize() {
  const w = innerWidth,
    h = innerHeight;
  renderer.setSize(w, h, false);
  for (const c of [fpvCam, chaseCam]) c.aspect = w / h;
  // convert horizontal FOV (camera spec) to vertical
  const hf = (tune.camFov * Math.PI) / 180;
  fpvCam.fov = (2 * Math.atan(Math.tan(hf / 2) / (w / h)) * 180) / Math.PI;
  fpvCam.fov = Math.min(fpvCam.fov, 125);
  fpvCam.updateProjectionMatrix();
  chaseCam.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---- the diagnostic overlay (PERF in game.js). Times are this tab's main-thread CPU per frame: physics (1 kHz steps),
// trick detection (detector, Watcher, library), drawing (three.js submitting the scene; the GPU's own work is not
// counted), and everything else (HUD, audio, menus). Shown 4 times a second, averaged over that window.
function perfFrame(now, fT0, tPh, tDe, tR) {
  const A = PERF.acc,
    ft = performance.now() - fT0;
  A.phys += tPh;
  A.det += tDe;
  A.rend += tR;
  A.frame += ft;
  A.n++;
  A.worst = Math.max(A.worst, ft);
  A.calls = (A.calls || 0) + renderer.info.render.calls;
  A.tris = (A.tris || 0) + renderer.info.render.triangles;
  A.gap = Math.max(A.gap || 0, now - (A.last || now));
  A.last = now;
  if (now - PERF.shown < 250) return;
  const n = Math.max(1, A.n),
    secs = (now - PERF.shown) / 1000;
  PERF.shown = now;
  if (secs > 2) {
    Object.assign(A, { phys: 0, det: 0, rend: 0, frame: 0, n: 0, worst: 0, steps: 0, calls: 0, tris: 0, gap: 0, drop: 0 });
    return;
  }
  const el = $('#perfHud');
  if (!el) return;
  const f = x => (x / n).toFixed(2),
    mem = performance.memory ? (performance.memory.usedJSHeapSize / 1048576).toFixed(0) + ' MB' : '—',
    fps = n / secs,
    busy = (A.frame / (secs * 1000)) * 100;
  const pr = renderer.getPixelRatio(),
    cv = renderer.domElement,
    info = renderer.info.memory;
  el.innerHTML = `<b>${fps.toFixed(0)} fps</b> · frame CPU ${f(A.frame)} ms (worst ${A.worst.toFixed(1)}) · main thread ${busy.toFixed(0)}% busy
    <br>physics ${f(A.phys)} ms (${(A.steps / n).toFixed(0)} steps)${A.drop ? ` · <span class="bad">${A.drop} catch-up drops</span>` : ''} · tricks ${f(A.det)} ms${DW.on ? ' (own core)' : ''} · draw ${f(A.rend)} ms · other ${f(A.frame - A.phys - A.det - A.rend)} ms
    <br>${Math.round(A.calls / n)} draw calls · ${(A.tris / n / 1000).toFixed(0)}k triangles · ${info.geometries} geometries · ${info.textures} textures · longest gap ${A.gap.toFixed(0)} ms
    <br>${cv.width}×${cv.height} px (×${pr.toFixed(2)}) · shadows ${renderer.shadowMap.enabled ? (SHADOW_CACHE.on ? 'on (scenery kept)' : 'on') : 'off'} · screen fx ${PERF.fx ? 'on' : 'off'} · ${document.fullscreenElement || (innerWidth === screen.width && innerHeight === screen.height) ? 'fullscreen' : 'windowed'} ${screen.width}×${screen.height} · neon glow ${BLOOM.on && world.theme === 'vapor' ? 'on' : 'off'} · scenery ${PERF.staticPieces} pieces in ${PERF.staticMeshes} meshes
    <br>GPU ${esc(GPU || 'unknown')}${GPU_SOFT ? ' · <span class="bad">SOFTWARE: the browser\'s hardware acceleration is off</span>' : ''} · resolution ${PERF.resAuto ? 'auto ' : ''}${Math.round(PERF.res * 100)}%
    <br>${esc(world.title || world.id || '')} · ${world.objs.length} objects · ${world.prims.length} colliders · JS heap ${mem} · mode ${esc(mode)}`;
  Object.assign(A, { phys: 0, det: 0, rend: 0, frame: 0, n: 0, worst: 0, steps: 0, calls: 0, tris: 0, gap: 0, drop: 0 });
}
// Auto resolution (Options → Graphics → Render resolution → Auto): every 2 s of flying, under 50 fps steps it down by 10 %
// (to 50 % at least), over 58 fps steps it back up by 5 % (to 100 %): sharp when the machine keeps up, smooth when not
const RA = { t0: 0, n: 0 };
function resAutoTick() {
  if (!PERF.resAuto || mode !== 'fly') {
    RA.t0 = 0;
    return;
  }
  const now = performance.now();
  if (!RA.t0) {
    RA.t0 = now;
    RA.n = 0;
    return;
  }
  RA.n++;
  if (now - RA.t0 < 2000) return;
  const fps = (RA.n * 1000) / (now - RA.t0);
  RA.t0 = now;
  RA.n = 0;
  let r = PERF.res;
  if (fps < 50 && r > 0.5) r = Math.max(0.5, r - 0.1);
  else if (fps > 58 && r < 1) r = Math.min(1, r + 0.05);
  if (r !== PERF.res) {
    PERF.res = +r.toFixed(2);
    perfApply();
  }
}
function perfToggle(on) {
  PERF.on = on;
  store.set('perfHud', on);
  renderer.info.autoReset = !on;
  $('#perfHud').classList.toggle('hide', !on);
  PERF.shown = performance.now();
}
// one-click presets (2026-11-19, before sharing widely): new players on older laptops judge the game by its frame rate.
// The first flight offers Low once if it runs under 45 fps (`gfxOffer`, store 'gfxAsked'); Options → Graphics has both.
function gfxPreset(kind) {
  const low = kind === 'low';
  clappySetLow(low);
  PERF.shadows = !low;
  store.set('shadows', PERF.shadows);
  BLOOM.on = !low;
  store.set('bloom', BLOOM.on);
  PERF.fx = !low;
  store.set('screenFx', PERF.fx);
  if (low) lookSet('clean');
  PERF.lights = low ? 'few' : 'auto';
  store.set('mapLights', PERF.lights);
  PERF.lightsAuto = null;
  LA.t = 0;
  LA.t0 = 0;
  LA.n = 0;
  mapLightsBuild();
  PERF.resAuto = !low;
  PERF.res = low ? 0.7 : 1;
  store.set('renderScale', low ? 0.7 : 'auto');
  store.set('gfxAsked', true);
  perfApply();
  flash(low ? '<b>LOW GRAPHICS</b><small>Options → Graphics to change it back</small>' : '<b>NORMAL GRAPHICS</b>', 'near');
}
const GO = { t0: 0, n: 0, last: 0, done: store.get('gfxAsked', false) };
function gfxOffer() {
  if (GO.done) return;
  const now = performance.now() / 1000,
    gap = now - GO.last;
  GO.last = now;
  if (mode !== 'fly' || !drone.armed || gap > 1) {
    // start over: time in a menu, in the Garage, disarmed or in another tab has no flying frames in it, and used to read as 0 fps
    GO.t0 = GO.n = 0;
    return;
  }
  if (!GO.t0) GO.t0 = now;
  const t = now - GO.t0;
  if (t < 3) return;
  GO.n++;
  if (t < 8) return;
  GO.done = true;
  const fps = GO.n / (t - 3);
  if (fps >= 45 || !PERF.shadows) {
    if (fps >= 45) store.set('gfxAsked', true);
    return;
  }
  store.set('gfxAsked', true);
  const el = $('#gfxOffer');
  if (!el) return;
  el.innerHTML = `<b>Running slowly?</b> ${Math.round(fps)} fps here. Low graphics turns off shadows, glow and screen effects for a smoother flight. <span class="row"><button data-gfx="low" class="primary">Use low graphics</button><button data-gfx="keep" class="ghost">Keep as is</button></span>`;
  el.classList.remove('hide');
}
document.addEventListener('click', e => {
  const b = e.target.closest('[data-gfx]');
  if (!b) return;
  const k = b.dataset.gfx;
  const el = $('#gfxOffer');
  if (el) el.classList.add('hide');
  if (k === 'low' || k === 'normal') {
    gfxPreset(k);
    if (!$('#optionsScreen').classList.contains('hide')) openOptions();
  }
});
function perfApply() {
  // render resolution and shadows, live
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * PERF.res);
  resize();
  if (renderer.shadowMap.enabled !== PERF.shadows) {
    renderer.shadowMap.enabled = PERF.shadows;
    scene.traverse(o => {
      if (o.material) for (const m of [].concat(o.material)) m.needsUpdate = true;
    });
  }
}
addEventListener('keydown', e => {
  if (e.code === 'F3') {
    e.preventDefault();
    perfToggle(!PERF.on);
  }
});
setTimeout(() => {
  $('#perfHud').classList.toggle('hide', !PERF.on);
  renderer.info.autoReset = !PERF.on;
}, 0);

// ---- screen effects: the vignette and faint scanlines, drawn by the GPU as one transparent quad over the finished frame.
// They used to be CSS layers over the canvas (plus a CSS contrast/saturation filter on it), which the browser had to
// composite at full screen resolution every frame: pilots saw it most in fullscreen, and the fps counter could not see it.
const FX = { scene: new THREE.Scene(), cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1) };
FX.mat = new THREE.ShaderMaterial({
  transparent: true,
  depthTest: false,
  depthWrite: false,
  uniforms: { res: { value: new THREE.Vector2(1, 1) }, pr: { value: 1 } },
  vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: `uniform vec2 res; uniform float pr;
    void main() { vec2 uv = gl_FragCoord.xy / res, d = (uv - 0.5) * vec2(res.x / res.y, 1.0) / vec2(res.x / res.y * 0.5, 0.5) * 0.7071;
      float vig = smoothstep(0.55, 1.0, length(d)) * 0.55, scan = mod(floor(gl_FragCoord.y / pr), 3.0) < 1.0 ? 0.045 : 0.0;
      gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0 - (1.0 - vig) * (1.0 - scan)); }`
});
FX.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), FX.mat));
function fxRender() {
  const c = renderer.domElement;
  FX.mat.uniforms.res.value.set(c.width, c.height);
  FX.mat.uniforms.pr.value = renderer.getPixelRatio();
  const ac = renderer.autoClear;
  renderer.autoClear = false;
  renderer.render(FX.scene, FX.cam);
  renderer.autoClear = ac;
}
