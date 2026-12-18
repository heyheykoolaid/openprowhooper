'use strict';

// Only compare calls inside a reviewed window, with the legacy benchmark's
// allowance for timing and delayed lock-in. No suppression of rapid calls.
const early = 0.3, late = 1;
const inside = (call, label) => call.t >= label.a - early && call.t <= label.b + late;
const outside = (call, label) => Number(call.t < label.a || call.t > label.b);
const distance = (call, label) => Math.abs(call.t - label.b);
const repeatSeconds = 0.3;

function match(labels, calls) {
  const wants = labels.filter(l => l.kind === 'want');
  const edges = wants.map(l => calls.map((c, i) => i)
    .filter(i => calls[i].name === l.name && inside(calls[i], l))
    .sort((i, j) => outside(calls[i], l) - outside(calls[j], l) || distance(calls[i], l) - distance(calls[j], l) || i - j));
  // Augmenting paths allow a broad window to give up a call to a narrower
  // one. Each call and each positive label can be used at most once.
  const owners = new Map();
  function assign(k, seen) {
    for (const i of edges[k]) {
      if (seen.has(i)) continue;
      seen.add(i);
      if (!owners.has(i) || assign(owners.get(i), seen)) {
        owners.set(i, k);
        return true;
      }
    }
    return false;
  }
  wants.forEach((_, k) => assign(k, new Set()));
  const used = new Map([...owners].map(([i, k]) => [wants[k], i]));
  const rejected = new Set();
  const results = labels.map(l => {
    if (l.kind === 'want') {
      const call = used.get(l);
      return { ...l, status: call == null ? 'miss' : 'hit', call,
        alternatives: call == null ? [...new Set(calls.filter(c => inside(c, l)).map(c => c.name))] : undefined };
    }
    // A "no" rejects this name only. Never infer a quiet interval from it.
    const ids = calls.map((c, i) => i).filter(i => !owners.has(i) &&
      calls[i].name === l.name && inside(calls[i], l));
    ids.forEach(i => rejected.add(i));
    return { ...l, status: ids.length ? 'rejected' : 'avoided', calls: ids };
  });
  const events = calls.map((c, i) => {
    const k = owners.get(i);
    if (k != null) return { ...c, review: 'matched' };
    if (rejected.has(i)) return { ...c, review: 'rejected' };
    const j = wants.findIndex((l, n) => used.has(l) && edges[n].includes(i) &&
      Math.abs(c.t - calls[used.get(l)].t) < repeatSeconds);
    return j < 0 ? { ...c, review: 'unreviewed' } :
      { ...c, review: 'possible repeat', pairedWith: used.get(wants[j]) };
  });
  return { results, events };
}

function summarize(runs, names = []) {
  const rows = new Map();
  function row(name) {
    if (!rows.has(name)) rows.set(name, { name, hit: 0, miss: 0, rejected: 0, avoided: 0,
      weightedHit: 0, weightedWant: 0, weightedRejected: 0, repeats: 0, unreviewed: 0, pilots: new Set() });
    return rows.get(name);
  }
  names.forEach(row);
  for (const run of runs) {
    for (const x of run.results) {
      const r = row(x.name);
      r[x.status]++;
      if (x.kind === 'want') {
        if (run.pilot) r.pilots.add(run.pilot);
        r.weightedWant += x.w;
        if (x.status === 'hit') r.weightedHit += x.w;
      } else if (x.status === 'rejected') r.weightedRejected += x.w;
    }
    for (const e of run.events) {
      if (e.review === 'possible repeat') row(e.name).repeats++;
      if (e.review === 'unreviewed') row(e.name).unreviewed++;
    }
  }
  return [...rows.values()].map(r => ({ ...r, pilots: r.pilots.size,
    recall: r.hit + r.miss ? r.hit / (r.hit + r.miss) : null,
    weightedRecall: r.weightedWant ? r.weightedHit / r.weightedWant : null
  })).sort((a, b) => b.miss - a.miss || b.rejected - a.rejected || a.name.localeCompare(b.name, 'en'));
}

module.exports = { match, summarize, early, late };
