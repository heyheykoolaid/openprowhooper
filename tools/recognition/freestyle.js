'use strict';
const { execFile, execFileSync } = require('node:child_process');
const { promisify } = require('node:util');
const path = require('node:path');
const fs = require('node:fs');
const labels = require('./freestyle-cases.json');
const root = path.resolve(__dirname, '../..');
const option = key =>
  process.argv
    .find(x => x.startsWith('--' + key + '='))
    ?.split('=')
    .slice(1)
    .join('=');
const jobs = Number(option('jobs') || 3);
const { learnedFlag } = require('./worker-profile');
const learned = learnedFlag(process.argv.slice(2));
const baseLearned = learnedFlag(process.argv.slice(2), 'base-learned') ?? learned;
if (baseLearned && !learned) throw Error('--base-learned requires --learned');
async function replay(dir, data, vote) {
  const parts = await Promise.all(
    Array.from({ length: jobs }, async (_, i) => {
      const result = await promisify(execFile)(
        process.execPath,
        [path.join(__dirname, 'freestyle-replay.js'), path.resolve(dir), data, String(i), String(jobs), vote || ''],
        { maxBuffer: 32 * 1024 * 1024 }
      );
      return JSON.parse(result.stdout);
    })
  );
  if (new Set(parts.map(p => p.commit)).size !== 1) throw Error('Version changed during replay');
  if (new Set(parts.map(p => JSON.stringify(p.profile))).size !== 1) throw Error('Replay profile changed');
  return { commit: parts[0].commit, profile: parts[0].profile, output: parts.flatMap(p => p.output).sort((a, b) => a.id.localeCompare(b.id)) };
}
async function main() {
  const base = option('base');
  const data =
    option('data') ||
    process.env.OPW_FREESTYLE_DATA ||
    require('node:child_process')
      .spawnSync('git', ['config', '--get', 'opw.freestyleData'], { cwd: root, encoding: 'utf8' })
      .stdout?.trim();
  if (!base || !data || !Number.isInteger(jobs) || jobs < 1 || jobs > 8)
    throw Error('Use npm run bench:freestyle -- --base=../base-worktree --data=/private/fixtures [--jobs=3] [--json=path]');
  const versions = [base, option('candidate') || root].map(p => path.resolve(p));
  for (const dir of versions) {
    const changes = execFileSync(
      'git',
      ['-C', dir, 'status', '--porcelain', '--', 'src', 'data', 'maps', 'community', 'library/library.json', 'tools/recognition/dataset.js', 'tools/recognition/worker-profile.js'],
      { encoding: 'utf8' }
    );
    if (changes) throw Error('Commit detector and map changes before comparing ' + dir);
  }
  const [old, next] = await Promise.all(versions.map((p, i) => replay(p, path.resolve(data), i ? learned : baseLearned)));
  const { compare } = require('./freestyle-score');
  const report = compare(old, next, labels);
  if (learned) {
    report.profiles = { base: old.profile, candidate: next.profile };
    console.log(report.profiles);
  }
  for (const [i, run] of [old, next].entries()) {
    if (execFileSync('git', ['-C', versions[i], 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim() !== run.commit)
      throw Error('Checkout changed during replay');
  }
  if (option('events')) fs.writeFileSync(option('events'), JSON.stringify([old, next]) + '\n', { flag: 'wx' });
  console.log(report.base, '->', report.candidate);
  console.table({ base: report.before, candidate: report.after });
  console.log('Changed:', report.changed.join(', ') || 'none');
  console.log('Review potential losses:', report.review.join(', ') || 'none');
  console.log('Corpus:', report.corpus);
  if (option('json')) fs.writeFileSync(option('json'), JSON.stringify(report, null, 2) + '\n', { flag: 'wx' });
}
main().catch(e => {
  console.error(e.message);
  process.exitCode = 1;
});
