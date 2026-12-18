'use strict';
const fs = require('node:fs');
const path = require('node:path');
const D = require('./dataset');
const { match, summarize, early, late } = require('./matching');
const report = require('./report');
const { orderCheck } = require('../combos');
const format = 'opw-recognition/1';

function evaluate(run) {
  const { calls, ev, ...context } = run;
  const scored = calls.map((c, rawIndex) => ({ ...c, rawIndex }))
    .filter(c => c.name !== 'near' && c.name !== 'Crash' && !c.open);
  const sequences = (run.tiles || []).map(tile => {
    const names = scored.filter(c => c.t >= tile.a - early && c.t <= tile.b + late).map(c => c.name);
    return { ...tile, observed: names, ...orderCheck(tile.names, names) };
  });
  return { ...context, calls, sequences, ...match(ev, scored) };
}
function baseline(manifest, model, runs, issues) {
  const catalog = [...globalThis.TPW_TRICKS, ...globalThis.Sim.EXTRA_TRICKS].map(t => t.name);
  const policy = { early, late, files: {} };
  for (const f of ['tools/combos.js', 'tools/evidence.js', 'tools/unify.js', 'test/lib.js',
    'tools/recognition/dataset.js', 'tools/recognition/matching.js', 'tools/recognition/audit.js'])
    policy.files[f] = D.digest(path.join(D.root, f));
  // Fingerprint evidence independently of candidate detector output.
  const fingerprint = D.hash(JSON.stringify({ manifest, policy, issues,
    evidence: runs.map(({ calls, signals, candidateAudit, cubeTrial, ...evidence }) => evidence) }));
  const measured = runs.map(evaluate);
  return { format, fingerprint, policy, model, manifest, issues, catalog,
    summary: summarize(measured, catalog),
    groups: Object.fromEntries(['development', 'validation', 'test'].map(group =>
      [group, summarize(measured.filter(r => r.group === group))])),
    runs: measured };
}

async function main(args) {
  const index = args.indexOf('--out');
  if (index < 0 || !args[index + 1] || args.length < 3)
    throw Error('Usage: npm run recognition:audit -- --out NEW_DIRECTORY DATA [MORE_DATA ...]');
  const out = path.resolve(args[index + 1]);
  args.splice(index, 2);
  const roots = args.map(x => path.resolve(x));
  if (roots.some(p => out === p || out.startsWith(p + path.sep))) throw Error('Output must be outside the input trees');
  if (fs.existsSync(out)) throw Error('Use a new output directory. Existing reports are never replaced.');
  if (process.env.PW_WITH_3D) throw Error('Unset PW_WITH_3D to keep the standard 2D evaluation cohort');
  const model = D.configure();
  const data = D.index(roots);
  console.log(data.manifest.length, 'input files,', data.flights.size, 'flight IDs,', data.reviews.size, 'reviewed IDs');
  const runs = await D.build(data);
  if (!runs.some(r => r.ev.length)) throw Error('No evaluable decisions. Check flight/label pairing, maps and input paths.');
  const result = baseline(data.manifest, model, runs, data.issues);
  result.coverage = { flightIds: data.flights.size, reviewedIds: data.reviews.size,
    matchedIds: [...data.reviews.keys()].filter(id => data.flights.has(id)).length };
  const html = report(result);
  fs.mkdirSync(out, { mode: 0o700 });
  const write = (file, text) => fs.writeFileSync(path.join(out, file), text, { flag: 'wx', mode: 0o600 });
  write('audit.json', JSON.stringify(result) + '\n');
  write('index.html', html);
  console.log(runs.length, 'episodes,', result.issues.length, 'input or replay issues. See', path.join(out, 'index.html'));
  if (result.issues.length) console.warn('Partial coverage. See audit.json for exclusions.');
}
if (require.main === module) main(process.argv.slice(2)).catch(e => { console.error(e.message); process.exitCode = 1; });
module.exports = { baseline, evaluate, format };
