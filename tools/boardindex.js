// Builds the board history the relay keeps (leaderboard-index/<YYYY-MM>.json, one card per posted run: scoreCard in
// tools/dropoff-worker.mjs) from every posted run in the data repo. The relay adds each new run as it is posted; this is for the
// runs posted before it did, or to rebuild the files. Runs already in a month file are kept as they are.
//   node tools/boardindex.js <data repo> [--write]
const fs = require('fs'), path = require('path');
(async () => {
  const { scoreCard } = await import('./dropoff-worker.mjs');
  const repo = process.argv.slice(2).find(a => !a.startsWith('--')), write = process.argv.includes('--write');
  if (!repo) { console.log('usage: node tools/boardindex.js <data repo> [--write]'); return; }
  const dir = path.join(repo, 'leaderboard'), out = path.join(repo, 'leaderboard-index'), months = {};
  for (const day of fs.readdirSync(dir).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort())
    for (const f of fs.readdirSync(path.join(dir, day)).filter(f => f.endsWith('.json'))) {
      let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, day, f), 'utf8')); } catch { continue; }
      const m = day.slice(0, 7); (months[m] = months[m] || []).push(scoreCard(p, f.slice(0, -5), day));
    }
  for (const [m, cards] of Object.entries(months)) {
    const file = path.join(out, m + '.json');
    let doc = { format: 'pro-whooper-boardindex/1', month: m, runs: [] };
    try { const j = JSON.parse(fs.readFileSync(file, 'utf8')); if (j && Array.isArray(j.runs)) doc = j; } catch { /* new */ }
    const have = new Set(doc.runs.map(r => r.id)); let added = 0;
    for (const c of cards) if (!have.has(c.id)) { doc.runs.push(c); added++; }
    doc.runs.sort((a, b) => a.at - b.at);
    console.log(`${m}: ${doc.runs.length} runs (${added} added)`);
    if (write) { fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(file, JSON.stringify(doc)); }
  }
  if (write) console.log('wrote', out);
})();
