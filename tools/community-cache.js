// Local, disposable replay results only. Labels are scored afresh on every run.
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const hash = x => crypto.createHash('sha256').update(JSON.stringify(x)).digest('hex');
function open(dir, root) {
  if (!dir) return null;
  try {
    fs.mkdirSync(dir, {recursive:true, mode:0o700});
    const sources = ['tools/community.js', 'tools/community-cache.js', 'tools/evidence.js',
      'src/flightlog.js', 'src/tricks.js', 'src/sim.js', 'src/maps.js', 'library/library.json'];
    for (const folder of ['src/maps', 'maps/official']) {
      const p = path.join(root, folder);
      if (fs.existsSync(p)) for (const file of fs.readdirSync(p).sort())
        if (/\.(js|json)$/.test(file)) sources.push(folder + '/' + file);
    }
    const version = hash([process.version, process.platform, process.arch, process.env.LIB_XW, process.env.LIB_KW,
      sources.map(name => {
        const file = path.join(root, name);
        if (name === 'library/library.json' && fs.existsSync(file)) {
          // The weekly rebuild stamps a new date even if all detector inputs are identical.
          const lib = JSON.parse(fs.readFileSync(file, 'utf8'));
          delete lib.updated;
          return [name, hash(lib)];
        }
        return [name, fs.existsSync(file) ? crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex') : null];
      })]);
    return {dir, version};
  } catch (e) { console.warn('Replay cache disabled:', e.message); return null; }
}
function replayKey(flight) { return hash(flight); }
function lookup(cache, run, profile, windows, compute) {
  if (!cache || !run.replayKey) return compute();
  const {learn, rate, air, floor} = profile;
  const key = hash([cache.version, run.replayKey, learn, rate, air, floor, windows]);
  const file = path.join(cache.dir, hash(run.id) + '.json');
  if (!run.memo) {
    run.memo = new Map();
    try {
      const entries = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (Array.isArray(entries)) run.memo = new Map(entries.slice(-24));
    } catch { /* missing or damaged cache: replay */ }
  }
  const entry = run.memo.get(key);
  if (entry && entry.data && Array.isArray(entry.data.events) && Array.isArray(entry.data.loose)
      && entry.check === hash([key, entry.data])) return {...entry.data, cached:true};
  const data = compute();
  run.memo.set(key, {data, check:hash([key, data])});
  if (run.memo.size > 24) run.memo.delete(run.memo.keys().next().value);
  run.memoFile = file;
  return data;
}
function flush(run) {
  if (!run.memoFile) return;
  const tmp = run.memoFile + '.' + crypto.randomUUID() + '.tmp';
  try {
    fs.writeFileSync(tmp, JSON.stringify([...run.memo]), {mode:0o600});
    fs.renameSync(tmp, run.memoFile);
  } catch (e) {
    try { fs.unlinkSync(tmp); } catch {}
    console.warn('Could not save local replay cache:', e.message);
  }
}
module.exports = {open, replayKey, lookup, flush};
