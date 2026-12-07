#!/usr/bin/env node
// Combos in the labels (owner, 2026-12-07: "1 through three"): what a block labelled as several tricks in order (a tile: the full
// player's "＋ trick in this tile…", Quick check's "＋ then…", the preview queue's "and then it was…") can teach beyond "these tricks
// are somewhere in here".
//   1. cuts: the stretch is cut between its tricks from the game's own calls there and the pauses in the rotation, so each trick
//      has its own slice (tools/library.js measures its example over the slice, not the whole stretch);
//   2. order: the game's calls in the stretch against the labelled sequence: the same, a trick missed, two tricks called as one
//      (a merge), one trick called as two (a split), another name, another order;
//   3. chains: which confirmed tricks follow which within COMBO_IDLE, and how long the breath between them is.
// Report only: nothing here changes a weight or a rule. Labels are weights, never verdicts: a tile is one person's word.
//   node tools/combos.js <data repo> [--ids] [--json] | --write [--out=community]   (--ids: name each tile's flight, terminal only)
const fs = require('fs'), path = require('path');
const CHAIN_GAP = 3, CUT_QUIET = [0.35, 0.2, 0.12], MOVE_ON = 90, SLICE_MIN = 0.2, SAME = 1.5;
// ---------- pure parts (test/combos.js)
// the bursts of rotation in rows (a 100 Hz trace: time in col 0, rates deg/s in 8-10) between a and b, apart by `quiet` s or more
function movesOf(rows, a, b, quiet = CUT_QUIET[0]) {
  const out = []; let cur = null;
  for (const r of rows) { const t = r[0]; if (t < a) continue; if (t > b) break;
    if (Math.hypot(r[8] || 0, r[9] || 0, r[10] || 0) >= MOVE_ON) { if (cur && t - cur.b < quiet) cur.b = t; else out.push(cur = { a: t, b: t }); } }
  return out.filter(m => m.b - m.a >= 0.06);
}
// the longest run of names both lists share, in order: [[i in L, j in G]…]
function align(L, G) {
  const n = L.length, m = G.length, D = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) D[i][j] = L[i] === G[j] ? D[i + 1][j + 1] + 1 : Math.max(D[i + 1][j], D[i][j + 1]);
  const out = []; let i = 0, j = 0; while (i < n && j < m) { if (L[i] === G[j]) { out.push([i, j]); i++; j++; } else if (D[i + 1][j] >= D[i][j + 1]) i++; else j++; }
  return out;
}
// A tile [a, b] of `names` in order; `calls` = the game's calls there [{ name, a, b }] in time order (the move each call was read
// from); `moves(quiet)` = the rotation bursts in the stretch. Returns a slice per name: { a, b, how }: 'call' = the game called that
// trick there and its own window is the slice; 'moves' = cut at the longest pauses in the rotation between its neighbours; 'even' =
// no pause to cut at, the room shared out evenly (rough: the library keeps the whole stretch for those, as before).
function cutTile(a, b, names, calls, moves) {
  const pairs = align(names, calls.map(c => c.name)), out = names.map(() => null);
  for (const [i, j] of pairs) out[i] = { a: calls[j].a, b: calls[j].b, how: 'call' };
  let i = 0;
  while (i < names.length) {
    if (out[i]) { i++; continue; }
    let k = i; while (k < names.length && !out[k]) k++;
    const lo = i > 0 ? Math.max(a, out[i - 1].b) : a, hi = k < names.length ? Math.min(b, out[k].a) : b, n = k - i;
    let done = false;
    if (hi - lo >= n * SLICE_MIN) for (const q of CUT_QUIET) {
      const M = (typeof moves === 'function' ? moves(q) : moves).filter(m => (Math.min(m.b, hi) - Math.max(m.a, lo)) * 2 >= m.b - m.a);
      if (M.length < n) continue;
      // n groups of neighbouring bursts: cut at the n - 1 longest pauses
      const gaps = M.slice(1).map((m, x) => ({ x, g: m.a - M[x].b })).sort((p, r) => r.g - p.g).slice(0, n - 1).map(g => g.x).sort((p, r) => p - r);
      let s = 0; gaps.concat([M.length - 1]).forEach((e, g) => { out[i + g] = { a: Math.max(lo, M[s].a - 0.1), b: Math.min(hi, M[e].b + 0.1), how: 'moves' }; s = e + 1; });
      done = true; break;
    }
    if (!done) { const lo2 = Math.min(lo, hi), w = Math.max(0, hi - lo2) / n; for (let g = 0; g < n; g++) out[i + g] = { a: lo2 + w * g, b: lo2 + w * (g + 1), how: 'even' }; }
    i = k;
  }
  return out;
}
// the game's calls against the labelled sequence: { kind: 'same' | 'order' | 'differs', parts: [{ kind, said: [...], game: [...] }] }
// parts: 'missed' (labelled, nothing called), 'extra' (called, not labelled), 'merge' (fewer calls than tricks), 'split' (more
// calls than tricks), 'name' (as many, other names)
function orderCheck(names, game) {
  const pairs = align(names, game), parts = [];
  if (pairs.length === names.length && pairs.length === game.length) return { kind: 'same', parts };
  let i = 0, j = 0;
  for (const [pi, pj] of pairs.concat([[names.length, game.length]])) {
    const said = names.slice(i, pi), got = game.slice(j, pj);
    if (said.length || got.length) parts.push({ kind: !got.length ? 'missed' : !said.length ? 'extra' : got.length < said.length ? 'merge' : got.length > said.length ? 'split' : 'name', said, game: got });
    i = pi + 1; j = pj + 1;
  }
  const same = names.length === game.length && names.slice().sort().join('|') === game.slice().sort().join('|');
  return { kind: same ? 'order' : 'differs', parts };
}
// confirmed tricks one after another: wants [{ name, a, b, author }] of one flight in time order (tile members already cut, `rough`
// where the cut is a guess) -> [{ from, to, gap, author }] for neighbours within CHAIN_GAP; two names for one moment are not a chain
function chainsOf(wants) {
  const W = wants.slice().sort((x, y) => x.a - y.a || x.b - y.b), out = [];
  for (let i = 1; i < W.length; i++) { const p = W[i - 1], q = W[i];
    if (!p.tile && !q.tile && Math.abs(p.b - q.b) < SAME) continue;   // the same moment named twice (pilots disagreeing), not one trick after another
    if (p.tile && q.tile && p.tile !== q.tile && Math.abs(p.b - q.b) < 0.05) continue;
    const gap = q.a - p.b; if (gap > CHAIN_GAP) continue;
    out.push({ from: p.name, to: q.name, gap: p.rough || q.rough ? null : Math.max(0, gap), author: q.author }); }
  return out;
}
module.exports = { movesOf, align, cutTile, orderCheck, chainsOf, cutsFor, callsOf, CHAIN_GAP };

// ---------- with the sim (tools/library.js uses cutsFor)
// the game's calls in a re-flown stretch, each with the window of the move it was read from (the Watcher's, on the detector's clock,
// which starts at `from`)
function callsOf(events, from) {
  return events.filter(e => e.name && e.name !== 'near' && e.name !== 'Crash' && e.exec !== 'OPEN').map(e => { const w = e.watch && e.watch.t0 != null && e.watch.t1 != null ? [from + e.watch.t0, from + e.watch.t1] : [e.t - (e.dur || 1.2), e.t]; return { name: e.name, a: w[0], b: w[1], t: e.t }; }).sort((x, y) => x.a - y.a);
}
// every tile of a run cut: [{ ...tile, calls, slices, check }]. One re-fly per tile.
function cutsFor(run, S) {
  const out = [];
  for (const t of run.tiles || []) {
    const from = Math.max(run.rows[0][0], t.a - 3.5), R = S.replayTrace(run.rows, { world: run.world, camTilt: run.camTilt, pilot: run.own, from, to: t.b + 0.6, tail: 1.8, debug: false });
    const calls = callsOf(R.events, from).filter(c => (Math.min(c.b, t.b + 0.3) - Math.max(c.a, t.a - 0.3)) * 2 >= c.b - c.a);   // calls whose move lies mostly inside the stretch
    out.push({ ...t, calls, slices: cutTile(t.a, t.b, t.names, calls, q => movesOf(run.rows, t.a - 0.1, t.b + 0.1, q)), check: orderCheck(t.names, calls.map(c => c.name)) });
  }
  return out;
}

// ---------- the report
// opts.ids: name the flight and pilot of each tile (for the terminal; the written report carries neither, like the other reports)
async function report(files, S, load, opts = {}) {
  // labels only first (no traces): which flights have tiles, and every confirmed trick for the chains
  const light = await load(files, { light: true, noCap: true });
  const withTiles = new Set(light.runs.filter(r => r.tiles.length).map(r => r.id));
  const full = withTiles.size ? await load(files, { only: withTiles, noCap: true }) : { runs: [] };
  const tiles = []; for (const r of full.runs) for (const c of cutsFor(r, S)) tiles.push({ flight: r.id, map: r.map, pilot: r.name || r.pilot, ...c });
  const chains = {};
  for (const r of light.runs) {
    const cut = tiles.filter(t => t.flight === r.id), W = [];
    for (const e of r.ev) { if (e.kind !== 'want' || e.crashed) continue;
      const t = cut.find(t => Math.abs(t.a - e.a) < 0.05 && Math.abs(t.b - e.b) < 0.05 && t.names.includes(e.name));
      if (t) continue; W.push({ name: e.name, a: e.a, b: e.b, author: e.author }); }
    cut.forEach((t, ti) => t.names.forEach((n, k) => W.push({ name: n, a: t.slices[k].a, b: t.slices[k].b, author: t.author, tile: r.id + '#' + ti, rough: t.slices[k].how === 'even' })));
    // tiles of flights whose trace could not be read: in order over the stretch, gaps unknown
    for (const t of r.tiles) if (!cut.some(c => Math.abs(c.a - t.a) < 0.05 && c.author === t.author)) t.names.forEach((n, k) => W.push({ name: n, a: t.a + k * 1e-3, b: t.b, author: t.author, tile: r.id + '@' + t.a, rough: true }));
    for (const c of chainsOf(W)) { const k = c.from + ' → ' + c.to, o = chains[k] || (chains[k] = { from: c.from, to: c.to, n: 0, pilots: new Set(), gaps: [] }); o.n++; o.pilots.add(c.author); if (c.gap != null) o.gaps.push(c.gap); }
  }
  const med = g => { if (!g.length) return null; const s = g.slice().sort((x, y) => x - y); return +s[s.length >> 1].toFixed(2); };
  const chainList = Object.values(chains).map(c => ({ from: c.from, to: c.to, n: c.n, pilots: c.pilots.size, gap: med(c.gaps) })).sort((x, y) => y.pilots - x.pilots || y.n - x.n);
  const parts = {}; for (const t of tiles) for (const p of t.check.parts) { const k = p.kind + ': ' + (p.said.join(' + ') || 'nothing') + ' ↔ ' + (p.game.join(' + ') || 'nothing'); (parts[k] = parts[k] || { kind: p.kind, said: p.said, game: p.game, n: 0, pilots: new Set() }).n++; parts[k].pilots.add(t.author); }
  const how = { call: 0, moves: 0, even: 0 }; for (const t of tiles) for (const s of t.slices) how[s.how]++;
  const kinds = { same: 0, order: 0, differs: 0 }; for (const t of tiles) kinds[t.check.kind]++;
  const f1 = x => (Math.abs(x) < 0.05 ? 0 : x).toFixed(1), words = { missed: 'the game called nothing for', extra: 'the game also called', merge: 'called as fewer tricks', split: 'called as more tricks', name: 'called by another name' };
  const md = [`# Combos in the labels`, ``, `Blocks labelled as several tricks in order (tiles), the game's calls there, and which confirmed tricks follow which.`,
    `A tile is one person's word; this report changes no weight and no rule.`, ``,
    `## Tiles: ${tiles.length} (${[...new Set(tiles.map(t => t.author))].length} people, ${withTiles.size} flights)`,
    `Slices: ${how.call} from the game's own call of that trick, ${how.moves} cut at pauses in the rotation, ${how.even} shared out evenly (no pause to cut at: the trick library keeps the whole stretch for those).`,
    `The game's calls against the labelled order: the same ${kinds.same}, the same tricks in another order ${kinds.order}, different ${kinds.differs}.`, ``,
    ...(Object.values(parts).length ? [`| what | labelled | the game | times | people |`, `|---|---|---|---|---|`, ...Object.values(parts).sort((x, y) => y.n - x.n).map(p => `| ${words[p.kind]} | ${p.said.join(' + ') || '—'} | ${p.game.join(' + ') || '—'} | ${p.n} | ${p.pilots.size} |`), ``] : []),
    `### Each tile`, ...(tiles.length ? tiles.map(t => `- ${t.map}${opts.ids ? ` ${t.flight} at ${f1(t.a)} s (${t.pilot}'s flight)` : ''}, ${f1(t.b - t.a)} s: ${t.names.map((n, k) => `${n} [${f1(t.slices[k].a - t.a)}-${f1(t.slices[k].b - t.a)}, ${t.slices[k].how}]`).join(' → ')}; the game: ${t.calls.map(c => c.name).join(' → ') || 'nothing'}`) : ['- none yet']), ``,
    `## Which tricks follow which (confirmed labels within ${CHAIN_GAP} s of each other)`, `Most pilots first. "breath" is the median time between the end of one and the start of the next, from the labels' own lengths (rough: most labels are drawn as a default block).`, ``,
    `| first | then | times | pilots | breath (s) |`, `|---|---|---|---|---|`, ...chainList.slice(0, 40).map(c => `| ${c.from} | ${c.to} | ${c.n} | ${c.pilots} | ${c.gap == null ? '—' : c.gap} |`), ``].join('\n');
  return { md, json: { format: 'pro-whooper-combos/1', tiles: tiles.map(t => ({ flight: opts.ids ? t.flight : undefined, map: t.map, a: t.a, b: t.b, names: t.names, slices: t.slices, game: t.calls.map(c => c.name), check: t.check })), chains: chainList } };
}
module.exports.report = report;

if (require.main === module) (async () => {
  require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); const S = globalThis.Sim;
  const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
  const files = []; const walk = p => { if (!fs.existsSync(p)) return; const st = fs.statSync(p); if (st.isDirectory()) { for (const f of fs.readdirSync(p)) if (f !== '.git') walk(path.join(p, f)); } else if (p.endsWith('.json')) files.push(p); };
  args.filter(a => !a.startsWith('--')).forEach(walk);
  if (!files.length) { console.log('usage: node tools/combos.js <data repo> [--json] [--write] [--out=community]'); process.exit(1); }
  try { S.setLibrary(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'library', 'library.json'), 'utf8'))); } catch { /* no library yet */ }
  const load = require('./evidence.js').load;
  if (args.includes('--write')) { const R = await report(files, S, load); const out = path.resolve(opt('out', path.join(__dirname, '..', 'community'))); fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, 'COMBOS.md'), R.md + '\n'); console.log('wrote ' + path.join(out, 'COMBOS.md')); return; }
  const R = await report(files, S, load, { ids: args.includes('--ids') });
  console.log(args.includes('--json') ? JSON.stringify(R.json, null, 1) : R.md);
})();
