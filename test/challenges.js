// Community trick retirement. Keep name moderation for the rest of the game.
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { S, loadLabels, replayTrace } = require('./lib');
const { workerProfile, learnedFlag } = require('../tools/recognition/worker-profile');
const root = path.resolve(__dirname, '..');
let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
(async () => {
  // ---- names
  const { badName: relayBad, clean, handle } = await import('../tools/dropoff-worker.mjs');
  const bad = ['fuck flip', 'F.U.C.K', 'fuuuuck', 'f u c k loop', 'sh1t roll', '5h!t', 'ass flip', 'A55 roll', 'c0ck', 'n1gg3r', 's e x', 'B1tch loop', 'Fvck', 'kys', 'KKK flip', 'pussy', 'puuussy', 'b00bs', 'faggot', 'Big Dick Energy', 'a s s'];
  const good = ['Push It', 'Bob Loop', 'Sky Scraper Flip', 'Cocoon Roll', 'Grape Flip', 'Torpedo', 'Assassin Loop', 'Basement Dive', 'Manuscript', 'Therapist', 'Classic Flip', 'Hitchcock', 'Nutella', 'FC Kickflip', 'Dead Pirate', 'Bum Dart', 'Analog Spin', 'Spice Roll', 'Glass Roll', 'Bass Drop', 'Matty Twister', 'Juicy Tornado', "Rod's Rewind"];
  const missed = bad.filter(x => !S.badName(x)), wrong = good.filter(x => S.badName(x));
  check('the word list catches swears through l33t-speak, spacing, dots and stretched letters', !missed.length, missed.join(', '));
  check('ordinary trick names pass (cocoon, grape, torpedo, assassin, basement, push it…)', !wrong.length, wrong.join(', '));
  const all = [...bad, ...good, 'FUCK', 'sh!+', 'Ünïcödé Flip', '', null, 'tit', 'titanium', 'hoes', 'shoes'], diff = all.filter(x => S.badName(x) !== relayBad(x));
  check('the relay\'s copy of the word list gives the same answers as the game\'s', !diff.length, diff.join(', '));
  const env = { GITHUB_REPO: 'test/test', GITHUB_TOKEN: 'unused' };
  let writes = 0;
  const relay = (route, body) => handle(new Request('https://example.org/' + route, {
    method: body ? 'POST' : 'GET', headers: { Origin: 'https://openprowhooper.com' }, body: body && JSON.stringify(body)
  }), env, async () => { writes++; throw Error('Unexpected storage access'); });
  check('old clients clear their list', (await (await relay('challenges')).json()).challenges.length === 0);
  check('old clips unavailable', (await relay('challenge?id=old')).status === 410);
  check('moderation disabled', (await relay('chmod', {op: 'show'})).status === 410);
  for (const kind of ['challenge', 'chtry']) {
    const payload = { format: kind === 'challenge' ? 'pro-whooper-challenge/1' : 'pro-whooper-challenge-try/1' };
    check(kind + ' removed', clean(kind, payload) === null && (await relay('', {kind, payload})).status === 400);
  }
  check('no storage operations', writes === 0);
  const sk = new S.ScoreKeeper();
  check('no challenge matching or bonus', !S.setChallenges && !sk.community && !('commBonus' in sk));
  const ui = ['src/index.template.html','src/recap.js','src/play.js','src/menus.js','build.py']
    .map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n');
  check('no challenge entry points', !/chScreen|data-act="challenges"|data-rc="(challenge|newtrick)"|G_CHALLENGE|commBonus|chHit\(/.test(ui));
  const [label] = loadLabels(require('./fixtures/upload-roll-x5.json'));
  const run = learned => {
    workerProfile(S, root, learned);
    const r = replayTrace(label.rows, {camTilt: label.camTilt});
    assert(r.det.lib.buf.length);
    return r.events.find(e => e.name === 'Roll').watch.votes;
  };
  const { learned, ...votes } = run('on');
  check('vote available at startup', !!learned && !votes.library);
  assert.deepEqual(run('off'), votes);
  check('enabling again restores the same vote', run('on').learned.ok === learned.ok);
  assert.throws(() => learnedFlag(['--learned=bad']));
  assert.throws(() => learnedFlag(['--learned=on','--learned=off']));
  console.log(ok + '/' + n + ' challenge checks');
  if (ok !== n) process.exitCode = 1;
})().catch(e => { console.error(e); process.exitCode = 1; });
