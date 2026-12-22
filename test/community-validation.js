// node test/community-validation.js — exercise the CLI and workers without touching real flights or profiles.
const fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const { spawnSync } = require('child_process');
const root = fs.mkdtempSync(path.join(require('os').tmpdir(), 'opw learner '));
const write = (p, s) => fs.writeFileSync(path.join(root, p), s);
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
try {
  for (const folder of ['tools', 'test', 'src', 'out']) fs.mkdirSync(path.join(root, folder));
  for (const file of ['community.js', 'community-cache.js', 'fleet.js', 'progress.js'])
    fs.copyFileSync(path.join(__dirname, '../tools', file), path.join(root, 'tools', file));
  write('src/tricks.js', '');
  write('src/maps.js', '');
  write('src/sim.js', `
    globalThis.Sim = {
      MAPS: {}, TrickDetector: class {},
      setCommunity(p) { return this.community = p; },
      replayTrace() {
        const floor = this.community.floor.Roll;
        if (floor && process.env.SCENARIO === 'throw') throw Error('failed replay');
        return { events: floor > 0.55 ? [] : [{ name: 'Roll', t: 2, watch: {conf: 0.55} }] };
      }
    };
  `);
  write('tools/evidence.js', `
    exports.W = {keep: 0.03, flag: 0.1, q: 0.1};
    exports.CONFIRM = 3;
    exports.capEvidence = () => {};
    exports.load = async (_, {only, replayKey}) => ({ runs: [...only].map(id => ({
      id, replayKey: replayKey && replayKey({id}), pilot: id, T0: 0, T1: 5, rows: [[0]], ev: [
        {kind: process.env.SCENARIO === 'lower' || (id === 'a' && process.env.SCENARIO === 'veto') ? 'want' : 'not', name: 'Roll', author: id, w: 1, a: 1, b: 2}
      ]
    })) });
  `);
  write('tools/combos.js', "exports.report = () => ({md:'ok'});");
  write('test/benchmark.js', `
    const fs = require('fs'), mode = process.env.SCENARIO;
    const candidate = JSON.parse(fs.readFileSync(process.env.PW_COMMUNITY)).floor.Roll;
    if (mode === 'exit' && !candidate) process.exit(1);
    if (mode === 'partial') console.log('  ! could not replay a flight');
    const score = candidate && mode === 'drop' ? 0.89 : 0.9;
    const result = {score, rows: mode === 'empty' ? [] : [{weight: 1}]};
    fs.writeFileSync(process.argv[2].slice(7), candidate && mode === 'bad' ? '{' : JSON.stringify(result));
  `);
  for (const id of ['a', 'b', 'c']) write(id + '.json', JSON.stringify({
    format: 'pro-whooper-flight/1', id, trace: {}, events: [{flagged: true}]
  }));
  function run(mode, args = ['--write']) {
    write('out/profile.json', mode === 'lower' ? '{"floor":{"Roll":0.6}}' : '{"floor":{}}');
    write('out/REPORT.md', 'previous');
    const result = spawnSync(process.execPath, ['tools/community.js', 'a.json', 'b.json',
      '--out=out', '--jobs=2', '--rounds=0', ...args], {
      cwd: root, encoding: 'utf8', timeout: 30000,
      env: {...process.env, PW_PROGRESS: '', PW_REPLAY_CACHE: mode === 'pass' ? path.join(root,'cache') : '', SCENARIO: mode}
    });
    assert.ifError(result.error);
    const fails = !['pass', 'drop', 'veto', 'lower'].includes(mode);
    assert.equal(result.status, fails ? 1 : 0, result.stderr);
    if (fails) assert.match(result.stderr, /Community validation failed/);
    if (fails || !args.includes('--write')) {
      assert.equal(read('out/profile.json'), '{"floor":{}}');
      assert.equal(read('out/REPORT.md'), 'previous');
    }
    return result.stdout;
  }
  assert.match(run('pass'), /rejected calls still made: 2.0 → 0.0/);
  assert.equal(JSON.parse(read('out/profile.json')).floor.Roll, 0.6);
  assert.match(read('out/REPORT.md'), /2.0 → 0.0/);
  assert.match(run('pass', []), /2.0 → 0.0/);
  assert.match(run('drop'), /REVERTED/);
  assert.deepEqual(JSON.parse(read('out/profile.json')).floor, {});
  assert.match(read('out/REPORT.md'), /2.0 → 2.0/);
  for (const mode of ['exit', 'bad', 'empty', 'partial', 'throw']) run(mode);
  assert.match(run('lower', ['--write','c.json']), /lowered to 50%/);
  assert.equal(JSON.parse(read('out/profile.json')).floor.Roll, 0.5);
  assert.match(run('veto', ['--write','c.json']), /REVERTED: reserved flights regressed/);
  assert.deepEqual(JSON.parse(read('out/profile.json')).floor, {});
  assert.match(run('pass', ['--write','c.json']), /1 full flight /);
  assert.match(run('pass', ['--write','c.json']), /cache hits: 4\./);
  write('src/tricks.js', '// detector input changed');
  assert.match(run('pass', ['--write','c.json']), /cache hits: 0\./);
  for (const file of fs.readdirSync(path.join(root,'cache'))) write('cache/' + file, '{');
  assert.match(run('pass', ['--write','c.json']), /cache hits: 0\./);
  fs.mkdirSync(path.join(root, 'library'));
  const library = (updated, examples) => write('library/library.json', JSON.stringify({updated, examples}));
  library('day1', []);
  assert.match(run('pass', ['--write','c.json']), /cache hits: 0\./);
  library('day2', []);
  assert.match(run('pass', ['--write','c.json']), /cache hits: 4\./);
  library('day2', [{t:'Roll'}]);
  assert.match(run('pass', ['--write','c.json']), /cache hits: 0\./);
  console.log('Community validation passed (17 scenarios)');
} finally { fs.rmSync(root, {recursive: true, force: true}); }
