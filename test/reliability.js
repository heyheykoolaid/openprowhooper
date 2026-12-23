// Exercise the shipped browser functions with fake storage, network and DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function section(file, start, end) {
  const source = fs.readFileSync(path.join(__dirname, '..', file), 'utf8');
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert(a >= 0 && b > a, 'Missing section in ' + file);
  return source.slice(a, b);
}

async function uploads() {
  const db = new Map();
  let now = 100000, calls = 0, status = 429, full = false;
  const c = {
    Date: class extends Date { static now() { return now; } },
    idb: {
      put: (_, x) => full ? null : db.set(x.id, x).get(x.id).id,
      all: () => [...db.values()],
      del: (_, id) => db.delete(id)
    },
    telState: { mem: [] }, tel: { on: true }, TEL: { relay: 'fake', keep: 40 },
    anonOn: () => false, telRenderStatus() {}, telToDb: () => false,
    telToRelay: () => { calls++; return status; },
    gh: { token: 'fake', branch: 'test/branch' }, telPilot: () => 'pilot',
    b64: s => Buffer.from(s).toString('base64')
  };
  vm.runInNewContext(
    section('src/dropoff.js', 'async function telList()', '// ---- drop-off 1') +
    section('src/dropoff.js', 'async function telToGitHub(', '// ---- Options'), c
  );
  for (let i = 0; i < 41; i++) await c.telQueue('flight', String(i), { i });
  assert.equal(calls, 1);
  assert.equal(db.size, 41);
  assert.equal(db.get('flight/0').body, '{"i":0}');
  full = true;
  await c.telQueue('flight', 'extra', { i: 41 });
  assert.equal((await c.telList()).length, 42);
  assert.equal(c.telState.mem.length, 1);
  full = false;
  now += 59999;
  await c.telPump();
  assert.equal(calls, 1);
  now++;
  status = 201;
  await c.telPump();
  assert.equal(calls, 43);
  assert.equal(c.telState.mem.length, 0);
  assert.equal(db.size, 40);
  assert([...db.values()].every(x => x.sent && !x.body));

  c.TEL.relay = '';
  let remote = 'different', putStatus = 422, lookup;
  c.ghFetch = (url, init) => {
    if (init) return { ok: false, status: putStatus };
    lookup = url;
    return { ok: true, body: { encoding: 'base64', content: remote } };
  };
  await c.telQueue('flight', 'github', { note: '✓' });
  const item = db.get('flight/github');
  assert.equal(lookup, '/contents/telemetry/flight/pilot/github.json?ref=test%2Fbranch');
  assert(item.body && !item.sent);
  remote = c.b64(item.body).replace(/.{4}/g, '$&\n');
  putStatus = 500;
  await c.telPump();
  assert(!db.get(item.id).sent);
  putStatus = 422;
  await c.telPump();
  assert.equal(db.get(item.id).sent, 'GitHub');
  assert(!db.get(item.id).body);
}

function raceRecords() {
  let saves = 0;
  const el = {}, best = {};
  const c = {
    race: { best, mode: 'timeattack', track: {}, laps: 3, holeshot: 1 },
    drone: {}, lbBase: () => false, fmtLap: String, fmtDelta: String, esc: String, rgrStars: () => '', rgMedalInfo: () => '', rgRetryHold: 0.5,
    show() {}, $: () => el, store: { set() { saves++; } }, rgBestKey: () => 'test'
  };
  vm.runInNewContext(section('src/rgrace.js', 'raceResults = function', 'document.addEventListener'), c);
  c.raceResults({ laps: [4, 4, 4], invalid: [false, false, false] });
  assert.equal(best.rt[3].total, 13);
  c.raceResults({ laps: [3, 3, 3], invalid: [false, true, false] });
  assert.equal(saves, 1);
  assert.doesNotMatch(el.innerHTML, /New personal best/i);
  assert.match(el.innerHTML, /Personal best unchanged/);
  assert.match(el.innerHTML, /Lap 2 · invalid/);
  c.raceResults({ laps: [5, 5, 5], invalid: [false, false, false] });
  assert.equal(best.rt[3].total, 13);
  c.raceResults({ laps: [3, 3, 3], invalid: [false, false, false] });
  assert.equal(best.rt[3].total, 10);
  assert.equal(c.rgRetryHold, 0);
  assert.equal(saves, 2);
}

async function runner() {
  const src = section('test/all.js', 'const key =', 'const checks =') +
    section('test/all.js', 'const one =', '(async () =>') +
    "\ndry = false; this.check = async () => { await one([key('combo.js', []), ['combo.js', []]]); return run('combo.js'); };";
  const output = '15/15 combos correct';
  let err = Object.assign(new Error('failed'), { code: 1 }), text = output;
  const c = { path, __dirname, execFile: (_cmd, _args, _opts, cb) => cb(err, text, '') };
  vm.runInNewContext(src, c);
  await assert.rejects(c.check(), /combo.js failed/);
  err = null;
  assert.equal(await c.check(), output);
  text = '';
  await assert.rejects(c.check(), /no output/);
}

(async () => {
  await uploads();
  raceRecords();
  await runner();
  console.log('Reliability checks passed');
})().catch(err => { console.error(err); process.exitCode = 1; });
