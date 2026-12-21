// Verified board runs (owner, 2026-12-01). Scores on the daily board are what each player's game reported. This re-flies every posted
// run's replay through the current detector and gives it a tick when the score holds together and the tricks on its sheet really
// are in the flight. A run that fails is simply left without a tick: nothing is hidden or banned.
//   node tools/boardverify.js <data repo> [--write] [--all] [--verbose]
// Checks, per run: (1) the total is the sum of its parts (trick x switch + K.W.A.D. + chains + gaps + community + INVERTED); (2) the
// sheet adds up to the trick score; (3) every trick on the sheet is worth about its book value (within x2 either way: points have changed since some runs; lap
// tricks: whole quarter values of it); (4) re-flown, the
// flight still makes at least VERIFY_FOUND of the sheet's tricks (by name, within VERIFY_T s of when they were called), lap
// tricks counted as any lap trick; (5) every K.W.A.D. letter claimed is among the re-flown calls (A / D on their object), on the
// day it was posted or the day before (a run flown before midnight UTC); a letter may be missing only where a call was not reproduced. Writes <data repo>/leaderboard-index/verified.json
// ({ format, at, runs: { id: { ok, why, found, of } } }); runs already there are kept unless --all (the detector changes over time).
const fs = require('fs'), path = require('path');
const FL = require('../src/flightlog.js');
const { replayTrace } = require('../test/lib.js');
require('../src/maps.js');
const S = globalThis.Sim;
try { S.setCommunity(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'community', 'profile.json'), 'utf8'), S.canonReviver)); } catch { /* none */ }
try { S.setLibrary(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'library', 'library.json'), 'utf8'), S.canonReviver)); } catch { /* none */ }
const VERIFY_FOUND = 0.8, VERIFY_T = 2.5;
const LAP = new Set(['Trippy Spin', 'Orbits', 'Double Rolling Trippy Spin', 'Trippy Switch']);
const worlds = {}, worldOf = id0 => { const id = S.boardMap(id0).map; return worlds[id] || (worlds[id] = S.MAPS[S.MAPS[id] ? id : 'playground'].build()); };   // a 3D-board run is filed as "<map>3d"
const prevDay = d => new Date(Date.parse(d + 'T12:00:00Z') - 86400000).toISOString().slice(0, 10);

function sheetChecks(p) {
  const T = p.totals || {}, sheet = Array.isArray(p.sheet) ? p.sheet : [];
  const tot = Math.round((+T.trick || 0) * (+T.switchMult || 1) + (+T.kwad || 0) + (+T.chain || 0) + (+T.gaps || 0) + (+T.community || 0) + (+T.inverted || 0));
  if (Math.abs(tot - p.score) > 2) return `the parts add up to ${tot}, not ${p.score}`;
  const sum = sheet.reduce((a, x) => a + (+x.net || 0), 0);
  if (Math.abs(sum - (+T.trick || 0)) > Math.max(2, 0.01 * sum)) return `the sheet adds up to ${sum}, the trick score says ${T.trick}`;
  for (const x of sheet) {
    const nm = S.canonTrick(String(x.name || '')), book = S.trickPoints(nm);
    if (!x.net) continue;
    if (LAP.has(nm) ? !(x.base > 0 && book > 0 && Math.abs(x.base / (book / 4) - Math.round(x.base / (book / 4))) < 0.1) : !(x.base >= book / 2 && x.base <= book * 2)) return `${nm} counted as ${x.base} (the book says ${book})`;
    if (x.net > x.base * 8) return `${nm} paid ${x.net} on a base of ${x.base}`;
  }
  return null;
}
async function verify(p, day) {
  const why = sheetChecks(p);
  if (why) return { ok: false, why };
  if (!p.trace) return { ok: false, why: 'no replay was posted' };
  const rows = await FL.unpack(p.trace);
  const R = replayTrace(rows, { mode3d: globalThis.Sim.flight3d(p), camTilt: p.camTilt, world: worldOf(p.map) });
  const now = R.events.filter(e => e.name !== 'near' && e.name !== 'Crash').map(e => ({ ...e, name: S.canonTrick(e.name) }));
  const then = (Array.isArray(p.events) ? p.events : []).filter(e => e && e.name && e.exec !== 'CRASH' && e.name !== 'Crash').map(e => ({ ...e, name: S.canonTrick(e.name) }));
  const used = new Set();
  let found = 0;
  for (const e of then) {
    const i = now.findIndex((x, k) => !used.has(k) && (x.name === e.name || (LAP.has(x.name) && LAP.has(e.name))) && Math.abs(x.t - e.t) < VERIFY_T);
    if (i >= 0) { used.add(i); found++; }
  }
  const of = then.length;
  if (of && found / of < VERIFY_FOUND) return { ok: false, why: `re-flown, ${found} of ${of} calls came out the same`, found, of };
  const T = p.totals || {}, kw = +T.kwad || 0, letters = kw >= 3000 ? 4 : Math.round(kw / 250);
  if (letters) {
    const got = d => { const K = S.dailyKwad(S.boardMap(p.map).map, d); if (!K) return 0; let n = 0;
      for (const L of ['K', 'W', 'A', 'D']) if (now.some(e => e.name === K[L].trick && (!K[L].obj || (e.obstacle && (e.obstacle === K[L].obj || e.obstacle.startsWith(K[L].obj + ' ')))))) n++;
      return n; };
    const best = Math.max(got(day), got(prevDay(day)));
    if (letters - best > of - found) return { ok: false, why: `${letters} K.W.A.D. letters claimed, ${best} found re-flown`, found, of };
  }
  return { ok: true, found, of };
}
if (require.main === module) (async () => {
  const args = process.argv.slice(2), repo = args.find(a => !a.startsWith('--')), write = args.includes('--write'), all = args.includes('--all'), verbose = args.includes('--verbose');
  if (!repo) { console.log('usage: node tools/boardverify.js <data repo> [--write] [--all] [--verbose]'); return; }
  const dir = path.join(repo, 'leaderboard'), out = path.join(repo, 'leaderboard-index', 'verified.json');
  let have = { format: 'pro-whooper-boardverify/1', at: null, runs: {} };
  try { const j = JSON.parse(fs.readFileSync(out, 'utf8')); if (j && j.runs) have = j; } catch { /* first run */ }
  let n = 0, ok = 0, skipped = 0;
  for (const day of fs.readdirSync(dir).filter(d => /^\d{4}-\d\d-\d\d$/.test(d)).sort())
    for (const f of fs.readdirSync(path.join(dir, day)).filter(f => f.endsWith('.json'))) {
      const id = f.slice(0, -5);
      if (!all && have.runs[id]) { skipped++; continue; }
      let p; try { p = JSON.parse(fs.readFileSync(path.join(dir, day, f), 'utf8')); } catch { continue; }
      let v; try { v = await verify(p, day); } catch (e) { v = { ok: false, why: 'the replay could not be re-flown' }; }
      have.runs[id] = v; n++; if (v.ok) ok++;
      if (verbose || !v.ok) console.log(`${day}  ${String(p.name).padEnd(20)} ${String(p.score).padStart(7)}  ${p.map.padEnd(10)} ${v.ok ? '✓' : '·'} ${v.why || ''}${v.of ? `  (${v.found}/${v.of})` : ''}`);
    }
  have.at = new Date().toISOString();
  console.log(`\n${n} runs checked (${skipped} already done): ${ok} verified, ${n - ok} not`);
  if (write) { fs.mkdirSync(path.dirname(out), { recursive: true }); fs.writeFileSync(out, JSON.stringify(have)); console.log('wrote', out); }
})();
module.exports = { verify, sheetChecks };
