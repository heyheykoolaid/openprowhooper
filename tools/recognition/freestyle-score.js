'use strict';
const { createHash } = require('node:crypto');
const digest = x => createHash('sha256').update(JSON.stringify(x)).digest('hex');
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const percent = (n, d) => (d ? +((100 * n) / d).toFixed(2) : null);
function percentile(values, p) {
  if (!values.length) return null;
  return [...values].sort((a, b) => a - b)[Math.ceil(values.length * p) - 1];
}

// Judge the movement, even when the detector announces it well after the highlight.
function inScope(e, a, b) {
  const midpoint = (e.start + e.end) / 2;
  return midpoint >= a && midpoint < b;
}
function score(clip, label) {
  const { want, lead = 0, tail = 0 } = label;
  const a = clip.a - lead,
    b = clip.b + tail;
  const calls = clip.events.filter(e => inScope(e, a, b));
  const boundary = clip.events.filter(e => !inScope(e, a, b) && e.end > a && e.start < b).map(e => e.name);
  const got = calls.map(e => e.name);
  const unused = [...want],
    extra = [],
    matched = [];
  for (const call of calls) {
    const i = unused.indexOf(call.name);
    if (i < 0) extra.push(call.name);
    else {
      unused.splice(i, 1);
      const delay = call.measured ? Math.max(0, Math.round((call.announced - call.end) * 1000)) : null;
      matched.push({ name: call.name, delay });
    }
  }
  return { got, missed: unused, extra, matched, exact: same(got, want), boundary };
}
function summarize(rows, side) {
  let expected = 0,
    hits = 0,
    extra = 0,
    combos = 0,
    ordered = 0,
    negative = 0,
    clean = 0;
  const delays = [];
  for (const row of rows) {
    const s = row[side];
    expected += row.want.length;
    hits += s.matched.length;
    extra += s.extra.length;
    if (row.want.length > 1) {
      combos++;
      if (s.exact) ordered++;
    }
    if (!row.want.length) {
      negative++;
      if (s.exact) clean++;
    }
    for (const m of s.matched) if (m.delay != null) delays.push(m.delay);
  }
  return {
    windows: rows.length,
    expected,
    hits,
    misses: expected - hits,
    extras: extra,
    recallPct: percent(hits, expected),
    precisionPct: percent(hits, hits + extra),
    exactCombos: ordered,
    combos,
    cleanRejects: clean,
    negative,
    timed: delays.length,
    medianMs: percentile(delays, 0.5),
    p95Ms: percentile(delays, 0.95)
  };
}
function compare(base, candidate, labels) {
  const ids = Object.keys(labels).sort();
  if (!ids.length) throw Error('Empty benchmark');
  const index = run => {
    const m = new Map(run.output.map(x => [x.id, x]));
    if (!same([...m.keys()].sort(), ids) || m.size !== run.output.length) throw Error('Missing, duplicate or unexpected clips');
    return m;
  };
  const left = index(base),
    right = index(candidate),
    changed = [],
    review = [];
  const rows = ids.map(id => {
    const a = left.get(id),
      b = right.get(id),
      label = labels[id];
    if (!a.hash || a.hash !== b.hash || a.a !== b.a || a.b !== b.b || a.map !== b.map) throw Error('Different replay inputs for ' + id);
    const before = score(a, label),
      after = score(b, label);
    if (!same(before, after)) changed.push(id);
    const risk = (prior, next) => next.some(name => next.filter(n => n === name).length > prior.filter(n => n === name).length);
    if ((before.exact && !after.exact) || risk(before.missed, after.missed) || risk(before.extra, after.extra)) review.push(id);
    return { id, want: label.want, before, after };
  });
  return {
    base: base.commit,
    candidate: candidate.commit,
    corpus: digest(ids.map(id => [id, left.get(id).hash, labels[id]])),
    before: summarize(rows, 'before'),
    after: summarize(rows, 'after'),
    changed,
    review,
    rows
  };
}
module.exports = { compare, score, inScope };
