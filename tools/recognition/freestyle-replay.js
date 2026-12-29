'use strict';
// Run each engine in its own process. Its simulator and world cache are global.
const fs = require('node:fs');
const path = require('node:path');
const { gunzipSync } = require('node:zlib');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');
const [root, dir, shard, count, learned] = process.argv.slice(2);
const dataset = require(path.resolve(root, 'tools/recognition/dataset.js'));
const S = globalThis.Sim;
const profile = learned ? require('./worker-profile').workerProfile(S, root, learned) : null;
if (!profile) dataset.configure();
const labels = require('./freestyle-cases.json');
const commit = execFileSync('git', ['-C', root, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const output = [];
for (const [i, id] of Object.keys(labels).sort().entries()) {
  if (i % Number(count) !== Number(shard)) continue;
  const bytes = gunzipSync(fs.readFileSync(path.join(dir, id + '.json.gz')));
  const hash = createHash('sha256').update(bytes).digest('hex');
  const r = JSON.parse(bytes, S.canonReviver);
  const { rows, from, to, a, b, camTilt, own, mode3d } = r;
  if (r.id !== id || !S.MAPS[r.map] || !(from <= a && a < b && b <= to) || !rows.length || rows[0][0] > from || rows.at(-1)[0] < to)
    throw Error('Invalid replay ' + id);
  const map = r.map,
    was = S.officialEdits(map);
  S.setMapEdits(map, r.layout || null);
  if (r.official !== undefined) S.setOfficialEdits(map, r.official);
  const world = S.MAPS[map].build();
  S.setMapEdits(map, null);
  S.setOfficialEdits(map, was);
  const trace = S.replayTrace(rows, { world, from, to, camTilt, pilot: own, mode3d });
  const events = trace.events
    .filter(e => !['near', 'Crash'].includes(e.name))
    .map(e => ({
      name: e.name,
      grade: e.exec,
      obstacle: e.obstacle,
      announced: e.t,
      start: e.watch?.t0 == null ? e.t - (e.dur || 0) : from + e.watch.t0,
      end: e.watch?.t1 == null ? e.t : from + e.watch.t1,
      measured: e.watch?.t1 != null
    }));
  output.push({ id, hash, map, a, b, events });
}
process.stdout.write(JSON.stringify({ commit, profile, output }));
