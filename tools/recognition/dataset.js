'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const E = require('../evidence');
const U = require('../unify');
const S = globalThis.Sim;
const hash = x => crypto.createHash('sha256').update(x).digest('hex');
const digest = f => hash(fs.readFileSync(f));
const root = path.resolve(__dirname, '../..');

function filesUnder(p) {
  const st = fs.lstatSync(p);
  if (st.isSymbolicLink()) return [];
  if (st.isDirectory()) return fs.readdirSync(p).sort()
    .filter(n => !n.startsWith('.') && n !== 'node_modules')
    .flatMap(n => filesUnder(path.join(p, n)));
  return st.isFile() && p.endsWith('.json') ? [p] : [];
}

function configure() {
  const model = {};
  for (const [file, apply] of [['community/profile.json', S.setCommunity],
    ['library/library.json', S.setLibrary], ['community/witness.json', x => { if (x.live) S.setWitness(x); }]]) {
    const bytes = fs.readFileSync(path.join(root, file));
    apply(JSON.parse(bytes, S.canonReviver));
    model[file] = hash(bytes);
  }
  const inputs = ['src/sim.js', 'src/tricks.js', 'src/maps.js', 'src/flightlog.js',
    'src/vision.js', 'src/maneuvers.js', ...fs.readdirSync(path.join(root, 'src/maps'))
      .filter(n => n.endsWith('.js')).sort().map(n => 'src/maps/' + n)];
  for (const f of inputs) model[f] = digest(path.join(root, f));
  const official = path.join(root, 'maps/official');
  if (fs.existsSync(official)) for (const f of filesUnder(official)) model[path.relative(root, f)] = digest(f);
  return model;
}

// Keep references to the source files. Decode just one flight at a time.
function index(roots) {
  const manifest = [], flights = new Map(), reviews = new Map(), other = [], demoDirs = new Set();
  const issues = [], seen = new Set();
  function add(map, id, ref) {
    if (!map.has(id)) map.set(id, []);
    map.get(id).push(ref);
  }
  for (const base of roots) for (const file of filesUnder(base)) {
    if (seen.has(file)) continue;
    seen.add(file);
    const bytes = fs.readFileSync(file);
    const ref = { file, index: manifest.length };
    const item = { source: roots.indexOf(base), path: path.relative(base, file).split(path.sep).join('/') || path.basename(file), sha256: hash(bytes) };
    manifest.push(item);
    let json;
    try { json = JSON.parse(bytes, S.canonReviver); }
    catch { issues.push({ file: ref.index, reason: 'invalid JSON' }); continue; }
    item.format = String(json?.format || 'other');
    if (path.basename(file) === 'cases.json' && Array.isArray(json?.cases)) {
      demoDirs.add(path.dirname(file));
      continue;
    }
    const items = item.format === 'pro-whooper-telemetry-bundle/1' && Array.isArray(json.items)
      ? json.items.map(x => x?.payload) : [json];
    for (const p of items) {
      if (!p) continue;
      if (p.format === 'pro-whooper-flight-labels/1' && Array.isArray(p.labels) && p.flight)
        add(reviews, p.flight, { ...ref, labels: p.labels });
      else if (p.format === 'pro-whooper-flight/1' && p.trace && p.id)
        add(flights, p.id, { ...ref, priority: 0, map: p.map, flagged: !!p.missed?.length || (Array.isArray(p.events) && p.events.some(x => x?.flagged)) });
      else if (p.format === 'pro-whooper-score/1' && p.trace && p.flight)
        add(flights, p.flight, { ...ref, priority: 1, map: S.boardMap(p.map).map });
      else if (/^pro-whooper-(training|session|video|labelled|judge)\//.test(p.format) && p === json) other.push(ref);
    }
  }
  for (const [id, refs] of reviews) if (!flights.has(id))
    issues.push({ files: refs.map(x => x.index), reason: 'missing flight' });
  return { manifest, flights, reviews, other, demoDirs, issues, paths: seen };
}

function identity(pilot) {
  if (!pilot || pilot === '?' || pilot === 'bot') return {};
  const key = hash('opw-audit-v1/' + pilot).slice(0, 16);
  const n = parseInt(key.slice(0, 6), 16) % 10;
  return { pilot: key, group: n < 7 ? 'development' : n < 9 ? 'validation' : 'test' };
}

// Preserve the original decisions, including separate timing edits. Keep
// consensus for weighting, but expose collisions for review before tuning.
function decisions(refs) {
  return refs.flatMap(r => r.labels.flatMap((l, i) => !l || l.undone ||
    !['yes', 'no'].includes(l.verdict) || !Number.isFinite(l.t) ? [] : [{
      file: r.index, label: i, a: l.repStart ?? l.t, b: l.t, actual: l.actual,
      target: l.target, verdict: l.verdict, timed: !!l.timed, gameSpan: l.gameSpan,
      order: l.order, of: l.of, grade: l.execActual, reviewer: !!l.reviewer
    }]));
}
function decisionWarnings(rows) {
  const warnings = [];
  for (let i = 0; i < rows.length; i++) {
    const a = rows[i];
    for (let j = i + 1; j < rows.length; j++) {
      const b = rows[j];
      if (a.file !== b.file || !a.actual || a.actual === 'not a trick' || a.actual !== b.actual || Math.abs(a.b - b.b) >= 1.5) continue;
      warnings.push({ rows: [i, j], reason: a.b <= b.a || b.b <= a.a ? 'possible collapsed repeat' : 'overlapping corrections' });
    }
  }
  return warnings;
}

function projected(e) {
  return { name: e.name, t: e.t, latency: e.latency, exec: e.exec, obstacle: e.obstacle, dur: e.dur, confidence: e.watch?.conf };
}
// Observe only the replay instance. The detector advances its clock by
// one millisecond before each update, while replay timestamps start at from.
function traceCalls(rows, opts, signals, cubeTrial = false) {
  const start = signals.length;
  const from = opts.from ?? rows[0][0];
  const { events, maybes } = S.replayTrace(rows, { ...opts, debug:false, hook(det) {
    // Observe this offline instance only. Record stage transitions, never
    // retain the flight's token graphs or change the detector's decisions.
    const seen = new WeakSet();
    let tick, names = new Set();
    function mark(kind, name, extra) {
      const t = from + det.time - 0.001;
      if (tick !== t) { names.clear(); tick = t; }
      const key = kind + '/' + name;
      if (names.has(key)) return;
      names.add(key);
      signals.push({ kind, name, t, ...extra });
    }
    // Camera recognizers can emit without entering the candidate pool.
    // Keep their transitions independent of the existing pool statistics.
    for (const [key, prefix, name] of [['sv','split','Split S'], ['cv','cube',"Rubik's Cube"]]) {
      const tick = prefix + 'ViewTick', say = prefix + 'ViewSay';
      const update = det[tick], decide = det[say];
      det[tick] = function(d,t) {
        const prev = this[key], done = prev?.done;
        const result = update.call(this,d,t);
        const next = this[key];
        if (prev && next !== prev && !prev.said) mark('viewEnded',name);
        if (next && next !== prev) mark('viewOpened',name);
        if (next?.done && (!done || next !== prev)) mark('viewReady',name);
        return result;
      };
      det[say] = function(...args) {
        const state = this[key], said = state?.said, count = this.out.length;
        const result = decide.apply(this,args);
        if (state && !said && state.said) {
          const emitted = this.out.slice(count).some(e => e.name === name);
          mark(emitted ? 'viewCall' : 'viewSuppressed',name,{ wait:this.time-state.ready });
        }
        return result;
      };
    }
    // Each positive check can run at 1 kHz. Record only transitions for
    // pending target tricks. Ignore checks made before entering the queue.
    const lastGate = new WeakMap();
    let waitingForSegment;
    const segment = det.awaitingSegment;
    det.awaitingSegment = function(p) {
      const result = segment.call(this,p);
      if (cubeTrial && p.name === "Rubik's Cube") return false;
      if (result) waitingForSegment = p;
      return result;
    };
    for (const gate of ['extendable','loopInProgress','loopBackComing','powerRollComing',
      'twisterComing','splitViewComing','halfMattyComing','juicyViewComing','cubeViewComing','trippyViewComing']) {
      const check = det[gate];
      det[gate] = function(p,...args) {
        waitingForSegment = null;
        const result = check.call(this,p,...args);
        if (result && seen.has(p) && (p.name === 'Split S' || p.name === "Rubik's Cube")) {
          const reason = waitingForSegment === p ? 'awaitingSegment' : gate;
          if (lastGate.get(p) !== reason) mark('wait',p.name,{ reason });
          lastGate.set(p,reason);
        }
        return result;
      };
    }
    const openSplit = det.matchOpenSplit;
    det.matchOpenSplit = function(toks) {
      const result = openSplit.call(this,toks);
      if (result) mark('openSplit','Split S');
      else if (toks.some(x => x.ax === 'R' && x.raw >= 120 && x.raw <= 250) &&
               toks.some(x => x.ax === 'P' && x.dir > 0 && x.raw >= 45))
        mark('splitShape','Split S');
      return result;
    };
    for (const method of ['candidates','eventCands']) {
      const generate = det[method];
      det[method] = function(...args) {
        const pool = generate.apply(this,args);
        for (const c of pool) mark('candidate',c.name);
        return pool;
      };
    }
    const trigger = det.trigger;
    det.trigger = function(...args) {
      const before = this.pend;
      const result = trigger.apply(this,args);
      for (const p of this.pend) if (!seen.has(p)) {
        seen.add(p);
        mark('pending',p.name,{ hold:p.hold });
        for (const prior of before) if (!this.pend.includes(prior))
          mark('replaced',prior.name,{ by:p.name });
      }
      return result;
    };
    const commit = det.commit;
    det.commit = function(p,t) {
      mark('commit',p.name);
      return commit.call(this,p,t);
    };
    const push = det.pushReview;
    det.pushReview = function(rv) {
      if (!rv.veto) mark("reviewed",rv.name);
      if (rv.veto) signals.push({ kind:'veto', name:rv.name, reason:rv.why,
        t:from + this.time - 0.001 });
      return push.call(this,rv);
    };
  } });
  for (const { name,t } of maybes) signals.push({ kind:'maybe', name,t });
  const views = signals.slice(start).filter(s => s.kind === 'viewCall');
  return events.map(e => {
    const view = !e.watch && views.find(s => s.name === e.name && Math.abs(s.t-e.t) < 0.0005);
    return { ...projected(e), route:e.watch ? 'pool' : view ? 'camera' : 'direct',
      cameraWait:view ? view.wait : undefined };
  });
}
// Experimental arm only. Until the first positive extension check for
// a Cube, both detectors follow the same path. Reuse unaffected windows.
function pairedWindow(rows, opts, signals) {
  const start = signals.length;
  const calls = traceCalls(rows,opts,signals);
  const changed = signals.slice(start).some(s => s.kind === 'wait' &&
    s.name === "Rubik's Cube" && s.reason === 'awaitingSegment');
  const trial = changed ? traceCalls(rows,opts,[],true) : calls;
  return { calls, trial, changed };
}
function replay(run, signals, trial) {
  if (run.rows.some((r, i) => !Number.isFinite(r[0]) || (i && r[0] < run.rows[i-1][0])) ||
    run.T1 - run.T0 > 14400) throw Error('Invalid replay time range');
  const pair = pairedWindow(run.rows, { world: run.world, camTilt: run.camTilt, pilot: run.own,
    tail: 1.8 }, signals);
  if (pair.changed) trial.cubeTrial = pair.trial;
  return pair.calls;
}

async function build(data, replayFn = replay) {
  const { flights, reviews, other, demoDirs, issues, manifest } = data;
  const runs = [];
  let processed = 0;
  for (const [id, refs] of flights) {
    const labels = reviews.get(id) || [];
    if (!labels.length && !refs.some(x => x.flagged)) continue;
    refs.sort((x, y) => x.priority - y.priority);
    const sources = [...new Set([...refs, ...labels].map(r => r.index))];
    const key = 'flight-' + hash(String(id)).slice(0, 20);
    try {
      if (!Object.hasOwn(S.MAPS, S.boardMap(refs[0].map).map)) throw Error('Unknown map');
      const loaded = await E.load(sources.map(i => [...refs, ...labels].find(x => x.index === i).file),
        { only: new Set([id]), noCap: true });
      const r = loaded.runs[0];
      if (!r) throw Error('Excluded by evidence loader or unreadable trace');
      const raw = decisions(labels);
      const warnings = decisionWarnings(raw);
      if (refs.length > 1) warnings.push({ reason: 'multiple flight sources, first eligible trace used' });
      if (require.main?.filename === path.join(__dirname, 'audit.js'))
        console.log('Replaying', ++processed, key, Math.round(r.T1 - r.T0), 's');
      const signals = [], trial = {}, calls = replayFn(r, signals, trial);
      const ev = r.ev.filter(x => (x.kind === 'want' || x.kind === 'not') && !x.inferred && x.src !== 'F flag');
      runs.push({ key, sources, ...identity(r.pilot), source: r.pilot === 'bot' ? 'bot review' : 'community',
        map: r.map, tilt: r.camTilt, seconds: r.T1 - r.T0, raw, warnings, calls, signals, ...trial, candidateAudit:replayFn === replay, ev,
        flags: r.ev.filter(x => x.kind === 'miss' || x.src === 'F flag').length,
        tiles: r.tiles.map(({ a,b,names }) => ({ a,b,names })) });
    } catch (err) { issues.push({ sources, reason: err.message }); }
  }
  E.capEvidence(runs);
  for (const r of runs) {
    r.ev = r.ev.map(({ kind, name, a, b, w, people, agree, src, crashed }) =>
      ({ kind, name, a, b, w, people, agree, src, crashed }));
  }
  function episode(ep, sources, n) {
    const key = 'episode-' + sources.join('-') + '-' + n;
    try {
      const ev = [];
      for (const l of ep.labels) {
        if (!['yes', 'no', 'fix', 'add'].includes(l.verdict)) continue;
        const base = { a: l.t0 ?? 0, b: l.t1 ?? 1e9, w: ep.trust };
        if (l.actual && l.actual !== 'not a trick') ev.push({ ...base, name: l.actual, kind: 'want' });
        if (l.detected && l.actual !== l.detected && l.verdict !== 'yes')
          ev.push({ ...base, name: l.detected, kind: 'not' });
      }
      if (!ev.length) throw Error('No decided labels');
      const signals = [], trial = {}, calls = ep.kind === 'trace' ? replayFn({ rows: ep.rows, world: S.buildPlayground(),
        camTilt: ep.camTilt, T0: ep.rows[0][0], T1: ep.rows.at(-1)[0] }, signals, trial) : U.run(ep);
      runs.push({ key, sources, source: ep.source, tilt: ep.camTilt, ev, calls, signals, ...trial, candidateAudit:ep.kind === "trace" && replayFn === replay, warnings: [] });
    } catch (err) { issues.push({ sources, key, reason: err.message }); }
  }
  for (const ref of other) {
    try {
      const json = JSON.parse(fs.readFileSync(ref.file), S.canonReviver);
      U.episodes(json).forEach((ep, i) => episode(ep, [ref.index], i));
    } catch (err) { issues.push({ file: ref.index, reason: err.message }); }
  }
  for (const dir of demoDirs) {
    const file = path.join(dir, 'cases.json');
    const cases = JSON.parse(fs.readFileSync(file)).cases;
    const paths = [...data.paths];
    try {
      if (cases.some(x => typeof x.file !== 'string' || path.basename(x.file) !== x.file ||
        !data.paths.has(path.join(dir, x.file)))) throw Error('Missing or invalid demo file');
      U.demoEpisodes(dir).forEach((ep, i) => {
        ep.labels = cases[i].want.map(actual => ({ ...ep.labels[0], actual }));
        episode(ep, [paths.indexOf(file), paths.indexOf(path.join(dir, ep.name))], i);
      });
    } catch (err) { issues.push({ file: paths.indexOf(file), reason: err.message }); }
  }
  return runs;
}
module.exports = { pairedWindow, build, index, configure, hash, digest, root, identity, decisionWarnings };
