// A Roll is not the front of a forward flip (bob, 2026-12-24, from 40 blind clips; `WATCH.Roll`, rolledIntoFlip in
// src/sim.js). Synthetic: the attitude log of a move is given to the Watcher. node test/rollcheck.js
require('../src/tricks.js');
require('../src/sim.js');
const S = globalThis.Sim;
let pass = 0,
  fail = 0;
const ok = (n, c) => {
  if (c) pass++;
  else {
    fail++;
    console.log('FAIL', n);
  }
};
const W = S.buildPlayground();
// a one second move whose up.y goes from 1 down to `low` half way and is `out` at the end, pitching `fwd` deg forward from its start
// to 0.5 s past its end
function judge(name, low, out, log = true, fwd = 0) {
  const d = new S.TrickDetector(W);
  d.attLog = [];
  if (log)
    for (let t = 0; t <= 2; t += 0.01) {
      const up = t < 0.5 ? 1 : t < 1 ? 1 + (low - 1) * (t - 0.5) * 2 : t < 1.5 ? low + (out - low) * (t - 1) * 2 : out;
      d.attLog.push([t, up, 0, 0, -fwd * Math.min(1, Math.max(0, (t - 0.5) / 1.5)), 0, 0, 0]);
    }
  d.time = 2;
  const tok = { ax: 'R', dir: 1, raw: 350, t0: 0.5, t1: 1.5, inv: 0.5, n: 100, rateSum: 35000, rateSq: 1.3e7, maxGap: 0 };
  const rv = d.watcher.review({ name, toks: [tok], spans: [], t0: 0.5, tDone: 1.5, claims: [] });
  const f = id => (rv.checks.find(k => k.id === id) || { ok: null }).ok;
  return { veto: rv.veto, out: f('out') };
}
{
  const a = judge('Roll', -1, 0.95);
  ok('a full roll passes', a.out === true && !a.veto);
  ok('one round what a high camera sees, never on its back, still is', !judge('Roll', -0.17, 0.95).veto);
  const c = judge('Roll', -1, -0.76, true, 300);
  ok('one that runs on into a forward flip upside down is not a Roll', c.out === false && c.veto);
  ok('one that ends upside down with no flip still is', !judge('Roll', -1, -0.76, true, 60).veto);
  ok('a backward pitch after it is not that flip', !judge('Roll', -1, -0.76, true, -300).veto);
  ok('a sloppy one that only got to -0.6 and came out leaning still is', !judge('Roll', -0.6, 0.2).veto);
  const n = judge('Roll', 0, 0, false);
  ok('no attitude log: nothing to say', n.out === null);
  const f = judge('Double Roll', -0.2, -0.76, true, 300);
  ok('other tricks are not asked', f.out === null);
}
// Camera roll with a small same-direction finish. The ordinary 60 degree
// filter should continue to hide the tail from unrelated trick rules.
function finishCase({ dir = 1, turn = 346, gap = 0.11, low = -0.8, end = 0.84,
  rewind = false, impact = false, flip = false, stop = false, missing = false,
  tailDir = dir, tailAngle = 52, tilt = 30, crash = false, used = false } = {}) {
  const det = new S.TrickDetector(W);
  det.time = 2.2;
  det.camTilt = tilt;
  det.crashSeen = crash;
  det.contacts = impact ? [{ t: 1.62, impact: 1 }] : [];
  const tok = (ax, sign, raw, t0, t1) => ({
    ax, dir: sign, raw, t0, t1, n: 100, inv: 0, off: 0, rateSum: 45000, rateSq: 20250000, usedUntil: -1
  });
  const first = tok('R', dir, 242, 1, 1.55);
  const tail = tok('R', tailDir, tailAngle, 1.55 + gap, 2);
  if (used) tail.usedUntil = tail.t1;
  // Already awarded pitch from the previous move overlaps the older sweep check's look-back.
  const pitch = tok('P', -1, 180, 0.2, 0.9);
  pitch.usedUntil = pitch.t1;
  det.toks = [pitch, first, tok('Y', -dir, 122, 1, 1.53), tail];
  det.attLog = [];
  for (let k = 0; k < 20; k++) det.attLog.push([0.8 + k / 100, 0.98 - k * 0.004, 0, 0, 0, 0, 0, 0]);
  for (let k = 0; k <= 100; k++) {
    if (missing && k > 56 && k < 72) continue;
    const phase = k / 100;
    const angle = k <= 55 ? 270 * k / 55 : 270 + (turn - 270) * (k - 55) / 45;
    const view = rewind && k === 60 ? angle - 10 : stop && k > 55 && k <= 67 ? 270 : angle;
    const up = k <= 30 ? 0.9 + (low - 0.9) * k / 30 : low + (end - low) * (k - 30) / 70;
    det.attLog.push([1 + phase, up, angle + (flip ? 100 : 0) * phase, dir * angle * 0.86, 0, -dir * angle * 0.5, dir * view, angle]);
  }
  const normal = det.normalized();
  const candidate = det.candidates(normal, false).find(c => c.name === 'Roll');
  return { normal, candidate };
}
for (const dir of [-1, 1]) {
  const { normal, candidate } = finishCase({ dir });
  ok('same-direction finish counts in either direction', candidate?.toks[0].t1 === 2 && candidate.toks[0].spans.length === 3);
  ok('the unextended reading stays intact', normal.length === 1 && normal[0].raw < 310 && normal[0].t1 === 1.55);
}
for (const opts of [
  { turn: 305 }, { turn: 420 }, { gap: 0.27 }, { impact: true }, { crash: true },
  { low: 0.1 }, { end: -0.2 }, { rewind: true }, { stop: true }, { flip: true },
  { tailDir: -1 }, { used: true }, { missing: true }, { tilt: 0 }, { tailAngle: 30 }
]) ok('ignore unrelated or incomplete motion ' + JSON.stringify(opts), !finishCase(opts).candidate);
console.log(`rollcheck: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
