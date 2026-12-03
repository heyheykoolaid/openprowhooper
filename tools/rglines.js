// RaceGOW 2: the sample tracks' racing lines, worked out once (owner, 2026-12-03, step 10 of the design). For each sample: the event's
// own flight line (tracks/racegow/layouts.json `guide`, pulled into the openings if needed) when it flies every pass in order and
// clear of the pipes, else the generated line. Writes tracks/racegow/lines.json (shipped as window.PW_RG_LINES).
// node tools/rglines.js [--check]
const fs = require('fs'), path = require('path');
require('../src/tricks.js'); require('../src/sim.js');
const out = path.join(__dirname, '..', 'tracks', 'racegow', 'lines.json');
if (fs.existsSync(out)) fs.renameSync(out, out + '.old'); // build from nothing (the samples would read it back)
const RG = require('../src/racegow.js');
const lines = {}, report = [];
try {
  RG.SAMPLES.forEach(f => {
    const t = RG.cleanTrack(f()), B = RG.buildTrack(t), L = RG.LAYOUTS.find(l => 'rgl-' + String(l.id).replace(/[^\w-]/g, '').slice(0, 12) === t.id);
    let line = L ? RG.lineFromGuide(L, t) : null, src = 'event';
    if (!line) { line = RG.genLine(B); src = line && line.unchecked ? 'generated (unchecked)' : 'generated'; }
    if (!line) return;
    const c = RG.lineCheck(B, line);
    delete line.relax; delete line.unchecked; delete line.moved;
    lines[RG.sampleKey(t)] = line;
    report.push(`${t.name.padEnd(26)} ${src.padEnd(22)} ${line.pts.length} points, ${c.ok ? 'flies clean' : 'NOT clean: ' + c.gates.filter(g => g.missed || g.wrong).length + ' gates, ' + c.clear.length + ' touches'}`);
  });
} finally { if (fs.existsSync(out + '.old')) fs.unlinkSync(out + '.old'); }
fs.writeFileSync(out, JSON.stringify({ format: 'pro-whooper-racegow-lines/1', note: 'derived by tools/rglines.js: each sample track\'s racing line', lines }));
console.log(report.join('\n')); console.log(`${Object.keys(lines).length} lines -> ${path.relative(process.cwd(), out)} (${(fs.statSync(out).size / 1024).toFixed(0)} KB)`);
