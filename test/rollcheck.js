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
console.log(`rollcheck: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
