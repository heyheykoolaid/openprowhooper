// The community learner: what every pilot's flying teaches the detector, as one profile all games start from.
//   node tools/community.js <data folders or files…> [--write] [--min-pilots=2] [--loosen] [--rounds=3] [--out=community] [--jobs=N] [--plain=60|all] [--plain-days=14] [--plain-per=5]
// Reads everything that comes in through the drop-offs (all of it untrusted: parsed as data, never run):
//   pro-whooper-flight/1          live flights: the trace, every call with its Watcher confidence, F flags (call wrong)
//                                 and Q flags (a trick was missed here)
//   pro-whooper-score/1           leaderboard runs (they carry a trace too)
//   pro-whooper-flight-labels/1   decided review labels: a pilot's own (1.0), a reviewer's on someone else's flight
//                                 (1.5), Judge-the-community votes (1.0, only where two voters agree)
// Evidence and weights (docs/DATA.md): decided labels as above; an F flag nobody reviewed 0.5 ("not that"); a Q flag
// nobody named 0.3 ("something here"); a call nobody flagged or reviewed 0.1 ("probably fine"); no single pilot may carry
// more than 6 labels' worth on one trick. Every flight is re-flown through the CURRENT detector with the CURRENT community
// profile, so the live evidence (what was called then) and the measured evidence (what the detector sees now) meet.
// What it learns every run is the confidence floors: a call of a trick under its floor is not made. Every floor is chosen afresh from calls
// made with NO floors (bob, 2026-12-28: they only ever went up, on rules long since changed), with the same witnesses voting as in the
// game, and kept only if at least --min-pilots people rejected calls under it, the confirmed calls it costs are worth at most a quarter of
// the rejected ones it stops (TRADE), and all of that still holds with any one person's flights and answers left out (chooseFloors).
// With --loosen (hours; five weekly runs changed nothing with it) it first tries, one notch at a time, the same knobs the in-game learner
// uses and keeps a notch only if the weighted score goes up, it costs at most TRADE of what it gains, and --min-pilots people back it.
// Last guard: the benchmark (npm run bench, with the library and the witness voting) must not drop. Writes community/profile.json and
// community/REPORT.md with --write; the report lists what each changed floor would stop and give back; the owner approves the change.
const fs = require('fs'), path = require('path'), cp = require('child_process');
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); const S = globalThis.Sim;
const ROOT = path.join(__dirname, '..'), args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const TRADE = 0.25;   // a change may cost labelled evidence worth at most a quarter of what it gains (labels are weights, not vetoes)
const WRITE = args.includes('--write'), MIN_P = +opt('min-pilots', 2), ROUNDS = +opt('rounds', 3), LOOSEN = args.includes('--loosen'), OUT = path.resolve(opt('out', path.join(ROOT, 'community')));
const { W, CONFIRM, backers } = require('./evidence.js');
const files = []; const walk = p => { if (!fs.existsSync(p)) return; const st = fs.statSync(p); if (st.isDirectory()) { for (const f of fs.readdirSync(p)) if (f !== '.git') walk(path.join(p, f)); } else if (p.endsWith('.json')) files.push(p); };
args.filter(a => !a.startsWith('--')).forEach(walk);
const profilePath = path.join(OUT, 'profile.json'), readProfile = () => { try { return JSON.parse(fs.readFileSync(profilePath, 'utf8')); } catch { return null; } };
const NEUTRAL = { format: 'pro-whooper-community/1', learn: { tol: 0, rev: 0, crossBack: 0 }, floor: {} };

const { load, capEvidence } = require('./evidence.js');
// re-fly with the trick library as the game has it: its votes are part of every call's confidence
try { S.setLibrary(JSON.parse(fs.readFileSync(path.join(ROOT, 'library', 'library.json'), 'utf8'))); } catch { /* no library yet */ }
// ...and the learned witness, which has voted in the game since 2026-12-02 (shipped only when live, as build.py does)
try { const w = JSON.parse(fs.readFileSync(path.join(ROOT, 'community', 'witness.json'), 'utf8'), S.canonReviver); if (w.live === true) S.setWitness(w); } catch { /* no witness yet */ }

// ---------- 2. re-fly and score
// Each run is re-flown in windows around its evidence and around anything a change of rules could touch (calls, big
// rotations nobody called): everything else in a flight cannot change a score.
function windowsOf(run, base) {
  const W0 = [];
  for (const e of run.ev) if (e.kind !== 'custom') W0.push(e.kind === 'miss' ? [e.t - 4, e.t + 2] : [e.a - 4, e.b + 2.5]);
  if (base) { for (const e of base.events) W0.push([e.t - 5, e.t + 1.5]); for (const k of base.loose) W0.push([k.a - 3, k.b + 2]); }
  W0.sort((x, y) => x[0] - y[0]); const out = [];
  for (const [a0, b0] of W0) { const a = Math.max(run.T0, a0), b = Math.min(run.T1, b0); const w = out[out.length - 1]; if (w && a <= w[1] + 1) w[1] = Math.max(w[1], b); else if (b > a) out.push([a, b]); }
  return out;
}
function fly(run, community, wins) {
  S.setCommunity(community); const events = [], toks = [];
  const Pr = S.TrickDetector.prototype, ft = Pr.finishTok;
  if (!wins) Pr.finishTok = function (k) { const n0 = this.toks.length; ft.call(this, k); if (this.toks.length > n0) toks.push(this.toks[n0]); };
  try {
    for (const [a, b] of wins || [[run.T0, run.T1]]) {
      const R = S.replayTrace(run.rows, { world: run.world, camTilt: run.camTilt, pilot: run.own, from: a, to: b, tail: 1.8, debug: false, open: true });
      for (const e of R.events) {
        if (e.name === 'near' || e.name === 'Crash') continue;
        const conf = e.watch ? e.watch.conf : 1, twin = events.find(x => x.name === e.name && Math.abs(x.t - e.t) < 0.3);
        if (twin) twin.low = Math.min(twin.low, conf);
        else events.push({ name: e.name, t: e.t, dur: e.dur || 0, conf, low: conf });   // dur: a lap trick is called when it ends
      }
    }
  } finally { Pr.finishTok = ft; }
  const T0 = run.rows[0][0], abs = toks.map(k => ({ ax: k.ax, raw: k.raw, a: k.t0 + T0, b: k.t1 + T0 }));
  const loose = abs.filter(k => k.raw >= 170 && !events.some(e => e.t >= k.a - 0.5 && e.t <= k.b + 3));
  return { events: events.sort((x, y) => x.t - y.t), loose };
}
function score(runs, flown, baseFlown) {
  const out = { value: 0, hit: 0, want: 0, wrong: 0, lostConfirmed: [], lostW: 0, gainW: 0, gainAuthors: new Set(), gainDissent: new Set(), gainFlyers: new Set(), per: {}, hits: [] };
  const P = n => out.per[n] || (out.per[n] = { want: 0, hit: 0, not: 0, wrong: 0, calls: 0 });
  const found = [];   // what the change newly finds, per flight
  runs.forEach((run, i) => {
    const E = flown[i].events, B = baseFlown ? baseFlown[i].events : null, inSpan = (e, x) => e.t >= x.a - 0.7 && e.t - (e.dur || 0) <= x.b + 2.4, explained = new Set(), gained = []; found.push(gained);
    for (const e of E) P(e.name).calls++;
    for (const x of run.ev) {
      if (x.kind === 'want') { out.want += x.w; P(x.name).want += x.w; const h = E.find(e => e.name === x.name && inSpan(e, x)); if (h) { explained.add(h); out.hit += x.w; out.value += x.w; P(x.name).hit += x.w; out.hits.push(x);
          if (B && !B.some(e => e.name === x.name && inSpan(e, x))) { gained.push(x); out.gainW += x.w; } }
        else if (B && B.some(e => e.name === x.name && inSpan(e, x))) { out.lostConfirmed.push(`${x.name} (${run.name || run.pilot})`); out.lostW += x.w; } }
      if (x.kind === 'not') { P(x.name).not += x.w; const h = E.find(e => e.name === x.name && inSpan(e, x)); if (h) { explained.add(h); out.wrong += x.w; out.value -= 1.5 * x.w; P(x.name).wrong += x.w; } }
      if (x.kind === 'miss') { const h = E.find(e => Math.abs(e.t - x.t) < 3 && !(B && B.some(b => b.name === e.name && Math.abs(b.t - e.t) < 0.4))); if (h) { explained.add(h); out.value += x.w; out.gainAuthors.add(x.author); out.gainFlyers.add(run.pilot); } }
    }
    // who said otherwise and whose flights they are is counted apart from who backs a change
    for (const x of gained) { x.dissenters.forEach(a => out.gainDissent.add(a)); out.gainFlyers.add(run.pilot); }
    if (B) {   // calls nobody spoke about: losing one that was called before costs a little; a brand-new one risks being wrong
      for (const b of B) if (!explained.has(b) && !E.some(e => e.name === b.name && Math.abs(e.t - b.t) < 0.4) && !run.ev.some(x => x.kind === 'not' && x.name === b.name && b.t >= x.a - 0.7 && b.t <= x.b + 2.4)) out.value -= W.keep;
      for (const e of E) if (!explained.has(e) && !B.some(b => b.name === e.name && Math.abs(b.t - e.t) < 0.4)) out.value -= 0.2;
    }
  });
  for (const a of backers(found)) out.gainAuthors.add(a);
  return out;
}

// ---------- 3. learn
const STEPS = [
  { key: 'tol', what: 'angle tolerance +10°', step: c => c.learn.tol < S.LEARN_MAX.tol && (c.learn.tol += 10) },
  { key: 'rev', what: 'short-reading rolls and flips +15°', step: c => c.learn.rev < S.LEARN_MAX.rev && (c.learn.rev += 15) },
  { key: 'crossBack', what: 'over/under pass may be 0.4 s earlier', step: c => c.learn.crossBack < S.LEARN_MAX.crossBack - 1e-6 && (c.learn.crossBack = +(c.learn.crossBack + 0.4).toFixed(2)) },
  ...['R', 'P', 'Y'].map(ax => ({ key: 'rate' + ax, what: { R: 'slower rolls count', P: 'slower flips and loops count', Y: 'slower yaw spins count' }[ax], step: c => { const r = (c.rate = c.rate || {}), cur = r[ax] || 360; if (cur <= 190) return false; r[ax] = Math.round(cur * 0.8); return true; } })),
  { key: 'air', what: 'more air allowed between segments', step: c => { const a = c.air || 0.45; if (a >= 0.85) return false; c.air = +(a + 0.15).toFixed(2); return true; } },
];
const clone = c => JSON.parse(JSON.stringify(c));
// the guard judges with the voters the game has (test/benchmark.js runs without them unless told)
const VOTERS = {};
{ const lib = path.join(ROOT, 'library', 'library.json'), wit = path.join(ROOT, 'community', 'witness.json');
  if (fs.existsSync(lib)) VOTERS.PW_LIBRARY = lib;
  try { if (JSON.parse(fs.readFileSync(wit, 'utf8')).live === true) VOTERS.PW_WITNESS = wit; } catch { /* no witness yet */ } }
function bench(profile) {
  const tmp = path.join(require('os').tmpdir(), 'pw-community-' + process.pid + '.json'); fs.writeFileSync(tmp, JSON.stringify(profile));
  try { const o = cp.execFileSync(process.execPath, [path.join(ROOT, 'test', 'benchmark.js')], { env: { ...process.env, PW_COMMUNITY: tmp, ...VOTERS }, encoding: 'utf8', maxBuffer: 1 << 26 }); const m = /weighted score ([\d.]+)%/.exec(o); return m ? +m[1] : null; }
  catch { return null; } finally { try { fs.unlinkSync(tmp); } catch { /* gone */ } }
}

// ---------- 3b. the confidence floors
const FLOORS = [0.4, 0.5, 0.6, 0.7, 0.8];
// what people said about each call the detector made: good (confirmed), bad (rejected) or plain (nobody said)
function judged(runs, flown) {
  const out = [];
  runs.forEach((run, i) => {
    for (const e of flown[i].events) {
      const at = x => x.name === e.name && e.t >= x.a - 0.7 && e.t - (e.dur || 0) <= x.b + 2.4;
      const yes = run.ev.find(x => x.kind === 'want' && at(x)), no = yes ? null : run.ev.find(x => x.kind === 'not' && at(x)), x = yes || no;
      out.push({ name: e.name, conf: e.conf, kind: yes ? 'good' : no ? 'bad' : 'plain', w: x ? x.w : W.keep, people: x ? x.supporters || [x.author] : [], flyer: run.pilot, bot: run.pilot === 'bot' });
    }
  });
  return out;
}
// the floors one trick's calls allow: { floor: gain }. Lowest first; the first that costs too many confirmed calls ends it
function allowed(calls, minP) {
  const out = {};
  for (const f of FLOORS) {
    const under = calls.filter(c => c.conf < f), sum = k => under.reduce((s, c) => s + (c.kind === k ? c.w : 0), 0), good = sum('good'), bad = sum('bad');
    if (!bad) continue;
    if (good > TRADE * bad + 1e-9) break;
    const gain = bad * 1.5 - good - sum('plain'), who = new Set(under.flatMap(c => c.kind === 'bad' ? c.people : []));
    if (gain > 0 && who.size >= minP) out[f] = gain;
  }
  return out;
}
// everything one person brought taken away: their own flights and their answers about others' (a moment other people judged too stays)
const without = (calls, p) => calls.filter(c => c.flyer !== p).map(c => c.people.includes(p) ? { ...c, people: c.people.filter(x => x !== p) } : c).filter(c => c.kind === 'plain' || c.people.length);
// per trick the best floor that is allowed on all calls and with any one person left out: { floor, held: [why a good-looking one was not kept] }
function chooseFloors(calls, minP = MIN_P) {
  const per = {}, floor = {}, held = [], best = o => Object.keys(o).sort((a, b) => o[b] - o[a] || a - b)[0];
  for (const c of calls) (per[c.name] = per[c.name] || []).push(c);
  for (const [name, list] of Object.entries(per)) {
    const all = allowed(list, minP), top = best(all); if (!top) continue;
    const people = [...new Set(list.flatMap(c => [c.flyer, ...c.people]))].filter(p => p !== 'bot'), leans = {};
    for (const p of people) { const rest = allowed(without(list, p), minP); for (const f of Object.keys(all)) if (!rest[f]) (leans[f] = leans[f] || []).push(p); }
    const sure = Object.fromEntries(Object.entries(all).filter(([f]) => !leans[f])), pick = best(sure);
    if (pick) floor[name] = +pick;
    if (pick !== top) held.push(`${name} under ${Math.round(top * 100)}%: does not hold without ${leans[top].join(' / ')}`);
  }
  return { floor, held };
}
// calls each profile's floors stop, on calls made with none
const stops = (calls, floor) => { const o = { good: 0, bad: 0, plain: 0 }; for (const c of calls) if (!c.bot && floor[c.name] && c.conf < floor[c.name]) o[c.kind]++; return o; };

// ---------- 2b. speed (owner, 2026-11-30): flights are re-flown on worker threads (--jobs, default every core), every labelled
// or flagged flight is kept, and of the unlabelled ones a sample (--plain=60, --plain=all for every one): their calls only count as
// faint keeps (W.keep), so a sample still guards against a change that quietly drops or adds unreviewed calls. The sample rolls
// (owner, same day: "a rolling sample, rather than old flights"): only flights from the last --plain-days (14) before the newest
// flight in the data, only on maps pilots can fly now (not hidden), at most --plain-per (5) per pilot so one heavy week does not
// fill it; picked in the order of a hash of the flight id, so the same data gives the same sample whatever --jobs is.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
const JOBS = Math.max(1, +opt('jobs', require('os').cpus().length) || 1), PLAIN = opt('plain', '60'), PLAIN_DAYS = +opt('plain-days', 14), PLAIN_PER = +opt('plain-per', 5);
const { prescan, choose: chooseIn, share } = require('./fleet.js'), progress = require('./progress.js');
const choose = pre => chooseIn(pre, { plain: PLAIN, days: PLAIN_DAYS, per: PLAIN_PER, maps: S.MAPS });
// the workers: each loads every file but unpacks and re-flies only its share; the main thread scores
async function startFleet(files, pick, pre, log) {
  const workers = share(pre, pick.ids, JOBS).map(s => new Worker(__filename, { workerData: { files, only: s.ids }, argv: process.argv.slice(2) }));
  let seq = 0, passes = 0; const waits = new Map(); let prog = null;
  const got = await Promise.all(workers.map(w => new Promise((res, rej) => {
    w.on('error', e => { rej(e); for (const x of waits.values()) x.rej(e); });
    w.on('message', m => { if (m.type === 'runs') res(m); else if (m.type === 'prog') { if (prog) prog(); } else if (m.type === 'done') { const x = waits.get(m.seq); x.parts.push(m.res); if (x.parts.length === workers.length) { waits.delete(m.seq); x.res(Object.assign({}, ...x.parts)); } } });
  })));
  const pos = new Map(pre.order.map((id, i) => [id, i])), runs = got.flatMap(g => g.runs).sort((a, b) => pos.get(a.id) - pos.get(b.id));
  capEvidence(runs);   // the per-pilot cap over every run at once, as load() does
  const call = (cmd, profile, what, ids) => new Promise((res, rej) => {
    const k = ++seq, t = Date.now(), total = ids ? ids.length : runs.length; let n = 0;
    if (what) passes++;
    const pn = passes;
    prog = what ? () => { n++; progress({ step: 'community', pass: `pass ${pn} · ${what}`, done: n, total }, n === total); if (n % 25 === 0 || n === total) log(`    ${what}: ${n}/${total} flights, ${((Date.now() - t) / 1000).toFixed(0)} s`); } : null;
    waits.set(k, { parts: [], res: byId => res(runs.map(r => byId[r.id])), rej });
    for (const w of workers) w.postMessage({ seq: k, cmd, profile, ids });
  });
  return { runs, nFlights: pre.order.length, call, stop: () => workers.forEach(w => w.terminate()) };
}
function workerMain() {
  (async () => {
    const { runs } = await load(workerData.files, { only: new Set(workerData.only), noCap: true });
    parentPort.postMessage({ type: 'runs', runs: runs.map(r => ({ id: r.id, pilot: r.pilot, name: r.name, map: r.map, started: r.started, src: r.src, ev: r.ev, T0: r.T0, T1: r.T1 })) });
    parentPort.on('message', m => {
      const res = {};
      for (const r of runs) {
        if (m.ids && !m.ids.includes(r.id)) continue;
        // one flight the detector throws on is left out of this pass (and said so), never the end of a two-hour run (2026-12-13)
        try {
          if (m.cmd === 'full') { const f = fly(r, m.profile, null); r.wins = windowsOf(r, f); res[r.id] = f; }
          else if (m.cmd === 'fly') res[r.id] = fly(r, m.profile, r.wins);
          else if (m.cmd === 'custom') res[r.id] = r.ev.filter(e => e.kind === 'custom').map(x => ({ name: x.name, label: x.label, author: x.author, toks: customToks(r, x) }));
        } catch (e) { console.error(`  flight ${r.id}: the detector threw (${e && e.message}); left out of this pass`); res[r.id] = m.cmd === 'custom' ? [] : { events: [], loose: [] }; }
        parentPort.postMessage({ type: 'prog' });
      }
      parentPort.postMessage({ type: 'done', seq: m.seq, res });
    });
  })().catch(e => { throw e; });
}
function customToks(run, x) {
  const Pr = S.TrickDetector.prototype, ft = Pr.finishTok, tk = []; Pr.finishTok = function (k) { const n0 = this.toks.length; ft.call(this, k); if (this.toks.length > n0) tk.push(this.toks[n0]); };
  try { S.replayTrace(run.rows, { world: run.world, camTilt: run.camTilt, pilot: run.own, from: Math.max(run.T0, x.a - 1.5), to: x.b + 0.3, tail: 0.5, debug: false }); } finally { Pr.finishTok = ft; }
  const T0 = run.rows[0][0]; return tk.filter(k => k.raw >= 60 && k.t1 + T0 > x.a - 0.3 && k.t0 + T0 < x.b + 0.3).map(k => `${k.ax}${k.dir > 0 ? '+' : '-'}${Math.round(k.raw / 45) * 45}${k.inv > k.n * 0.5 ? 'i' : ''}`).join(' ') || 'no rotation';
}
if (!isMainThread) workerMain();

module.exports = { score, MIN_P, judged, chooseFloors, stops };   // test/supporters.js, test/floors.js; requiring this file starts nothing
if (isMainThread && require.main === module) (async () => {
  const t0 = Date.now(), log = (...a) => process.stderr.write(a.join(' ') + '\n');
  progress({ step: 'community', pass: 'loading the flights', done: 0, total: 0 }, true);
  const pre = prescan(files), pick = choose(pre), { runs, nFlights, call, stop } = await startFleet(files, pick, pre, log);
  if (pick.plainAll > pick.plain.length) log(`  unlabelled flights: ${pick.plain.length} of ${pick.plainAll} (from ${pick.pilots} pilots, after ${pick.from}, maps flown now; --plain=all for every one)`);
  const before = { ...NEUTRAL, ...(readProfile() || {}) }, cur0 = S.setCommunity(before) || S.setCommunity(NEUTRAL);
  const evAll = runs.flatMap(r => r.ev), pilotsFlying = new Set(runs.map(r => r.pilot)), authors = new Set(evAll.filter(e => e.kind === 'want' || e.kind === 'not').flatMap(e => e.authors || [e.author]));
  log(`community: ${runs.length} flights (${nFlights} found), ${pilotsFlying.size} pilots flying, ${authors.size} labelling; ${evAll.length} pieces of evidence`);
  let cur = clone(cur0); const changes = [], rejected = [], backing = [];
  if (LOOSEN) {
    // full re-fly with the current profile: the baseline, and where else a rule change could matter
    await call('full', cur0, 'full re-fly');   // each worker keeps its runs' windows (windowsOf) from this pass
    const flyAll = (c, what) => call('fly', c, what), base = await flyAll(cur0, 'baseline');   // windowed like every candidate, so the comparison is fair
    const s0 = score(runs, base, base); let best = s0;
    // a change's backing in counts: supporters decide (--min-pilots); dissent and whose flights they are is only told
    const count = (k, one, many = one + 's') => `${k} ${k === 1 ? one : many}`, backed = sc => `${count(sc.gainAuthors.size, 'supporter')}, ${count(sc.gainDissent.size, 'person', 'people')} said otherwise, flights of ${count(sc.gainFlyers.size, 'pilot')}`;
    for (let round = 0; round < ROUNDS; round++) {
      let pick = null;
      for (const st of STEPS) { const cand = clone(cur); if (!st.step(cand)) continue;
        log(`  round ${round + 1}: trying ${st.what}`); const f = await flyAll(cand, `round ${round + 1}: ${st.what}`), sc = score(runs, f, base);
        const cost = sc.lostW + Math.max(0, sc.wrong - s0.wrong), ok = sc.value > best.value + 0.05 / CONFIRM && cost <= TRADE * sc.gainW + 1e-9;   // a trade, not a veto: labels are weights
        if (!ok) continue;
        if (sc.gainAuthors.size < MIN_P) { rejected.push(`${st.what}: helps ${[...sc.gainAuthors].join(', ') || 'nobody'} only (needs ${MIN_P} pilots; ${backed(sc)})`); continue; }
        if (!pick || sc.value > pick.sc.value) pick = { st, cand, sc, f }; }
      if (!pick) break; cur = pick.cand; best = pick.sc; changes.push(pick.st.what); backing.push(`${pick.st.what}: ${backed(pick.sc)}`);
    }
  }
  // every flight once with no floors, so a call an old floor hides is weighed again like any other. A profile's floors can only change a
  // flight that has a call under one of them, so only those are flown again to see what comes out instead
  const noFloor = c => ({ ...clone(c), floor: {} }), under = (f, floor) => f.events.some(e => floor[e.name] && e.low < floor[e.name]);
  const withFloors = async (c, from, what) => { const ids = runs.filter((r, i) => under(from[i], c.floor)).map(r => r.id); if (!ids.length) return from; const got = await call('full', c, what, ids); return from.map((f, i) => got[i] || f); };
  const same = !changes.length, openNow = await call('full', noFloor(cur0), 'every call, no floors'), openNew = same ? openNow : await call('full', noFloor(cur), 'every call, loosened');
  const calls = judged(runs, openNew), old = cur0.floor || {}, { floor, held } = chooseFloors(calls); cur.floor = floor;
  const plainNow = await withFloors(cur0, openNow, 'the floors as they are'), s0 = score(runs, plainNow, plainNow);
  let flown = await withFloors(cur, openNew, 'the new floors');
  const pc = f => f ? Math.round(f * 100) + '%' : 'none', trade = [];
  for (const name of [...new Set([...Object.keys(old), ...Object.keys(floor)])].sort()) {
    const a = stops(calls, { [name]: old[name] }), b = stops(calls, { [name]: floor[name] });
    trade.push(`| ${name} | ${pc(old[name])} | ${pc(floor[name])} | ${a.bad} → ${b.bad} | ${a.good} → ${b.good} | ${a.plain} → ${b.plain} |`);
    if (old[name] !== floor[name]) changes.push(`${name}: confidence floor ${pc(old[name])} → ${pc(floor[name])}`);
  }
  { const a = stops(calls, old), b = stops(calls, floor); trade.push(`| **all** | | | **${a.bad} → ${b.bad}** | **${a.good} → ${b.good}** | ${a.plain} → ${b.plain} |`); }
  // last guard: the benchmark must not drop
  let benchBefore = null, benchAfter = null;
  if (changes.length) progress({ step: 'community', pass: 'checking the synthetic benchmark', done: 0, total: 0 }, true);
  if (changes.length) { benchBefore = bench(cur0); benchAfter = bench(cur); if (benchBefore != null && benchAfter != null && benchAfter < benchBefore - 0.05) { changes.push(`REVERTED: benchmark fell ${benchBefore}% → ${benchAfter}%`); cur = clone(cur0); flown = plainNow; } }
  const after = score(runs, flown, plainNow);
  // custom tricks several pilots named: what was measured (each worker re-flies its own runs' custom labels), and a draft pattern for a rule
  const customs = {};
  { const got = await call('custom', null, null); runs.forEach((run, i) => { for (const x of got[i] || []) { const c = customs[x.name] || (customs[x.name] = { label: x.label, n: 0, authors: new Set(), toks: [] }); c.n++; c.authors.add(x.author); c.toks.push(x.toks); } }); }
  // ---------- report
  const pct = (h, w) => w ? Math.round(h / w * 100) + '%' : '—', names = [...new Set([...Object.keys(s0.per), ...Object.keys(after.per)])].filter(n => (s0.per[n] || {}).want || (s0.per[n] || {}).not).sort((a, b) => ((s0.per[b] || {}).want || 0) - ((s0.per[a] || {}).want || 0));
  const kinds = {}; for (const e of evAll) { const k = e.src || e.kind; kinds[k] = (kinds[k] || 0) + 1; }
  const L = [`# Community learning report`, ``, `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC · ${runs.length} flights${pick.plainAll > pick.plain.length ? ` (every labelled or flagged one; ${pick.plain.length} of ${pick.plainAll} unlabelled, recent, from ${pick.pilots} pilots)` : ''} from ${pilotsFlying.size} pilot${pilotsFlying.size === 1 ? "" : "s"} · ${authors.size} pilot${authors.size === 1 ? "" : "s"} labelling · evidence: ${Object.entries(kinds).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`, ``,
    `Weighted agreement: **${pct(s0.hit, s0.want)} → ${pct(after.hit, after.want)}** of labelled tricks found; rejected calls still made: ${s0.wrong.toFixed(1)} → ${after.wrong.toFixed(1)} (weighted).`, ``,
    `## Changes${changes.length ? '' : ' (none)'}`, ...changes.map(c => `- ${c}`), ...(backing.length ? [``, `Who backs them: ${backing.join('; ')}.`] : []), ...(benchBefore != null ? [``, `Benchmark: ${benchBefore}% → ${benchAfter}%`] : []), ``,
    `## Confidence floors: what each would stop`, `A call under its trick's floor is not made. Counted on calls made with no floors (bots left out); a stopped call can let the right name through instead, which the totals above include.`, ``,
    `| trick | floor now | floor new | wrong calls stopped | right calls stopped | nobody said |`, `|---|---|---|---|---|---|`, ...trade, ``,
    `## Held back (leans on too few people)`, ...(rejected.length || held.length ? [...rejected, ...held].map(x => `- ${x}`) : ['- nothing']), ``,
    `## Per trick (weighted)`, `| trick | labelled | found before | found after | rejected calls | still called |`, `|---|---|---|---|---|---|`,
    ...names.map(n => { const a = s0.per[n] || {}, b = after.per[n] || {}; return `| ${n} | ${(a.want || 0).toFixed(1)} | ${pct(a.hit || 0, a.want)} | ${pct(b.hit || 0, b.want)} | ${(a.not || 0).toFixed(1)} | ${(a.wrong || 0).toFixed(1)} → ${(b.wrong || 0).toFixed(1)} |`; }), ``,
    `## Custom tricks pilots named`, ...(Object.keys(customs).length ? Object.values(customs).sort((a, b) => b.authors.size - a.authors.size || b.n - a.n).map(c => `- **${c.label}** · ${c.n}× by ${c.authors.size} pilot${c.authors.size > 1 ? 's' : ''}${c.authors.size >= MIN_P ? ' · ready for a draft rule' : ''} · measured: ${[...new Set(c.toks)].slice(0, 6).join(' | ')}`) : ['- none yet']), ``,
    `## Still missed (the to-do list)`, ...(() => { const m = {}; runs.forEach((run, i) => { for (const x of run.ev.filter(e => e.kind === 'want')) if (!flown[i].events.some(e => e.name === x.name && e.t >= x.a - 0.7 && e.t - (e.dur || 0) <= x.b + 2.4)) { const k = `${x.name} → ${flown[i].events.filter(e => e.t >= x.a - 0.7 && e.t <= x.b + 2.4).map(e => e.name).join(' + ') || 'nothing'}`; m[k] = (m[k] || 0) + 1; } }); const e = Object.entries(m).sort((a, b) => b[1] - a[1]); return e.length ? e.map(([k, v]) => `- ${v}× ${k}`) : ['- nothing']; })(), ``,
    `Weights (one voice; a moment's labels are pooled, full at ${CONFIRM} people): reviewer ${W.reviewer}, own review ${W.own}, board vote ${W.judge}, F flag ${+W.flag.toFixed(3)}, Q flag ${+W.q.toFixed(3)}, unreviewed call ${+W.keep.toFixed(3)}; at most ${W.cap} per pilot per trick; changes need ${MIN_P} pilots. ${((Date.now() - t0) / 1000).toFixed(0)} s.`];
  const profile = { format: 'pro-whooper-community/1', updated: new Date().toISOString().slice(0, 10), learn: cur.learn, ...(cur.rate ? { rate: cur.rate } : {}), ...(cur.air ? { air: cur.air } : {}), floor: cur.floor || {},
    stats: { flights: runs.length, pilots: pilotsFlying.size, labellers: authors.size, evidence: evAll.length, found: [+(s0.hit / (s0.want || 1)).toFixed(3), +(after.hit / (after.want || 1)).toFixed(3)], changes } };
  console.log(L.join('\n'));
  stop();
  if (WRITE) { fs.mkdirSync(OUT, { recursive: true }); fs.writeFileSync(profilePath, JSON.stringify(profile, null, 1) + '\n'); fs.writeFileSync(path.join(OUT, 'REPORT.md'), L.join('\n') + '\n'); log(`wrote ${path.relative(process.cwd(), profilePath)} and REPORT.md`);
    // combos in the labels: tiles cut between their tricks, the game's calls against the labelled order, which tricks follow which (tools/combos.js)
    try { const C = await require('./combos.js').report(files, S, load); fs.writeFileSync(path.join(OUT, 'COMBOS.md'), C.md + '\n'); log('wrote COMBOS.md'); } catch (e) { log('combos report failed: ' + (e && e.message)); } }
})();
