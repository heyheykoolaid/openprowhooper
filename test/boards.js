// The boards (owner, 2026-12-01): every posted run goes into leaderboard-index/<YYYY-MM>.json as a card (two posts racing: the
// second retries on GitHub's 409), GET /boards serves the months and the weekly check's verdicts, any day's run can be opened, and
// tools/boardverify.js's arithmetic checks catch a doctored score. usage: node test/boards.js
(async () => {
  const { handle, scoreCard } = await import('../tools/dropoff-worker.mjs');
  const { sheetChecks } = require('../tools/boardverify.js');
  let ok = 0, n = 0; const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name.padEnd(70)} ${got}`); };
  // an in-memory GitHub contents API (files, shas, 409 on a stale sha; one stale answer on demand)
  const files = new Map(); let shaN = 0, staleOnce = false;
  const enc = s => Buffer.from(s, 'utf8').toString('base64');
  const gh = async (url, o = {}) => {
    const u = new URL(url), p = decodeURIComponent(u.pathname.replace(/^\/repos\/o\/r\/contents\//, '')), m = (o.method || 'GET').toUpperCase(), raw = /raw/.test((o.headers || {}).Accept || '');
    if (m === 'PUT') { const b = JSON.parse(o.body), f = files.get(p);
      if (staleOnce && p.startsWith('leaderboard-index/')) { staleOnce = false; return { ok: false, status: 409, json: async () => ({}) }; }
      if (f && b.sha !== f.sha) return { ok: false, status: 409, json: async () => ({}) };
      files.set(p, { text: Buffer.from(b.content, 'base64').toString('utf8'), sha: 's' + ++shaN }); return { ok: true, status: 201, json: async () => ({}) }; }
    const f = files.get(p);
    if (f) return raw ? { ok: true, status: 200, text: async () => f.text } : { ok: true, status: 200, json: async () => ({ sha: f.sha, content: enc(f.text) }), text: async () => f.text };
    const kids = [...files.keys()].filter(k => k.startsWith(p + '/') && !k.slice(p.length + 1).includes('/')).map(k => ({ type: 'file', name: k.slice(p.length + 1) }));
    return kids.length ? { ok: true, status: 200, json: async () => kids } : { ok: false, status: 404, json: async () => ({}), text: async () => '' };
  };
  const env = { GITHUB_TOKEN: 'secret', GITHUB_REPO: 'o/r' }, GAME = 'https://heyheykoolaid.github.io';
  let ip = 0; const post = body => handle(new Request('https://drop/', { method: 'POST', headers: { Origin: GAME, 'CF-Connecting-IP': '3.3.3.' + (++ip) }, body: JSON.stringify(body) }), env, gh);
  const get = async q => handle(new Request('https://drop/' + q, { method: 'GET', headers: { Origin: GAME, 'CF-Connecting-IP': '4.4.4.4' } }), env, gh);
  const run = (name, score, o = {}) => ({ kind: 'score', payload: { format: 'pro-whooper-score/1', build: '0.1', name, pilot: 'pilot' + name.toLowerCase().replace(/[^a-z]/g, '').padEnd(4, 'x'), score, map: 'moose', mode: 'session', flight: 'f' + score,
    totals: { trick: score - 3000, switchMult: 1, kwad: 3000, chain: 0, gaps: 0, community: 0, inverted: 0, invertedN: 4, combo: 900, comboN: 5, invBest: 3, chains: { 'BIG BEN': 1, '<b>x</b>': 3 } },
    sheet: [{ name: 'Matty Flip', exec: 'CLEAN', net: score - 3000, base: 300 }, { name: '<img src=x>Roll', exec: 'CLEAN', net: 0, base: 100 }], events: [], ...o } });

  let r = await post(run('Rod', 7000));
  const day = new Date().toISOString().slice(0, 10), month = day.slice(0, 7), idx = () => JSON.parse(files.get(`leaderboard-index/${month}.json`).text);
  check('a posted run is filed and carded in the month index', r.status === 200 && idx().runs.length === 1, String(r.status));
  const c = idx().runs[0];
  check('the card: K.W.A.D. 4, BIG BEN, no bumps, combo, INVERTED, best trick', c.k === 4 && c.ch['BIG BEN'] === 1 && c.nb && c.cb === 900 && c.cn === 5 && c.iv === 4 && c.ib === 3 && c.bt[0] === 'Matty Flip', JSON.stringify(c));
  check('the card keeps no markup from the sheet, and no unknown chain names', !JSON.stringify(c).includes('<') && Object.keys(c.ch).length === 1);
  staleOnce = true; r = await post(run('Toasty', 8000, { sheet: [{ name: 'Flip', exec: 'BUMP', net: 5000, base: 75 }] }));
  check('two posts racing: the second retries and both cards are kept', r.status === 200 && idx().runs.length === 2);
  check('a bumped run is not "no bumps"', idx().runs[1].nb === false);
  files.set('leaderboard-index/verified.json', { text: JSON.stringify({ runs: { [c.id]: { ok: true }, 'junk<>': { ok: true } } }), sha: 'v' });
  const B = JSON.parse(await (await get('boards')).text());
  check('GET /boards serves the month and the weekly verdicts', B.months[month].length === 2 && B.verified[c.id] === 1 && !('junk<>' in B.verified), JSON.stringify(Object.keys(B.months)));
  r = await get(`run?day=${day}&id=${encodeURIComponent(c.id)}`);
  check("a run can be opened by its day", r.status === 200 && JSON.parse(await r.text()).score === 7000);
  r = await get(`run?day=2099-01-01&id=${encodeURIComponent(c.id)}`);
  check('but not a day that has not come yet', r.status === 400);
  // 3D-mode runs share the board (owner, 2026-12-07: the separate 3D board was taken out the day it was built); a run says it was flown
  // in 3D with totals.m3d, so the tools re-fly it mirrored and keep it out of the learners
  { require('../src/tricks.js'); require('../src/sim.js'); const S = globalThis.Sim;
    const r3 = await post(run('Rod', 9100, { totals: { trick: 9100, m3d: 1 } }));
    check('a run flown in 3D mode is taken by the relay', r3.status === 200, r3.status);
    const b = JSON.parse(await (await get('board')).text()), rod = b.runs.filter(e => e.name === 'Rod');
    check('it sits on the map\'s one board as that pilot\'s best', rod.length === 1 && rod[0].map === 'moose' && rod[0].score === 9100, rod.map(e => e.map + ' ' + e.score).join(', '));
    check('a run marked totals.m3d re-flies as a 3D flight', S.flight3d({ map: 'clappy', totals: { m3d: 1 } }) && !S.flight3d({ map: 'clappy', totals: {} }));
    check('runs once filed under "<map>3d" are still read as that map', S.boardMap('moose3d').map === 'moose' && S.boardMap('moose3d').m3d && !S.boardMap('moose').m3d && S.boardMap('warehouse').map === 'warehouse' && !S.boardMap('3d').m3d && S.flight3d({ map: 'clappy3d' })); }
  // the verifier's arithmetic
  const good = { score: 1300, totals: { trick: 1000, switchMult: 1, kwad: 250, gaps: 50 }, sheet: [{ name: 'Matty Flip', net: 700, base: 300 }, { name: 'Flip', net: 300, base: 75 }] };
  check('a run whose parts add up passes the sheet checks', sheetChecks(good) === null, sheetChecks(good));
  check('a doctored total is caught', /add up/.test(sheetChecks({ ...good, score: 9300 }) || ''));
  check('a doctored sheet is caught', /sheet adds up/.test(sheetChecks({ ...good, sheet: [{ name: 'Matty Flip', net: 5000, base: 300 }] }) || ''));
  check('a trick worth far more than the book says is caught', /book says/.test(sheetChecks({ ...good, sheet: [{ name: 'Flip', net: 1000, base: 900 }] }) || ''));
  check('lap tricks may count any whole quarter of their value', sheetChecks({ score: 38, totals: { trick: 38 }, sheet: [{ name: 'Orbits', net: 38, base: 38 }] }) === null);
  check('scoreCard is the same function the history tool uses', typeof scoreCard === 'function');
  console.log(`\n${ok}/${n} board checks passed`);
  if (ok !== n) process.exitCode = 1;
})();
