'use strict';
const fs = require('node:fs');
const { format } = require('./audit');

function compare(a, b) {
  if (a.format !== format || b.format !== format || !a.fingerprint || a.fingerprint !== b.fingerprint)
    throw Error('The evidence or audit policy differs. Replay both detectors on identical inputs.');
  const changes = [];
  const byName = new Map();
  const totals = { gained: 0, lost: 0, fixed: 0, introduced: 0, weightedChange: 0 };
  function row(name) {
    if (!byName.has(name)) byName.set(name, { name, gained: 0, lost: 0, fixed: 0, introduced: 0, repeatDelta: 0 });
    return byName.get(name);
  }
  if (a.runs.length !== b.runs.length) throw Error('Episode counts differ');
  a.runs.forEach((run, i) => {
    const next = b.runs[i];
    if (next.key !== run.key || next.results.length !== run.results.length) throw Error('Episode mismatch');
    run.results.forEach((r, j) => {
      const n = next.results[j];
      if (n.status === r.status) return;
      const type = { hit: 'gained', miss: 'lost', avoided: 'fixed', rejected: 'introduced' }[n.status];
      totals[type]++;
      row(r.name)[type]++;
      totals.weightedChange += (type === 'gained' || type === 'fixed' ? 1 : -1) * r.w;
      changes.push({ episode: run.key, source: run.source, group: run.group, trick: r.name,
        a: r.a, b: r.b, type, weight: r.w, files: run.sources });
    });
    for (const [r, sign] of [[run, -1], [next, 1]]) for (const e of r.events)
      if (e.review === 'possible repeat') row(e.name).repeatDelta += sign;
  });
  return { fingerprint: a.fingerprint, totals, perTrick: [...byName.values()], changes };
}
if (require.main === module) {
  try {
    if (process.argv.length !== 4) throw Error('Usage: npm run recognition:compare -- BEFORE/audit.json AFTER/audit.json');
    const [a,b] = process.argv.slice(2).map(f => JSON.parse(fs.readFileSync(f)));
    console.log(JSON.stringify(compare(a,b), null, 2));
  } catch (e) { console.error(e.message); process.exitCode = 1; }
}
module.exports = compare;
