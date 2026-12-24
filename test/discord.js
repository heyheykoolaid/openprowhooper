// New highscores in Discord (bob, 2026-12-24): a posted score that beats its pilot's own best on a map is announced through the
// channel's webhook, a map record with its own headline; nothing else is, and trouble with Discord never touches the post itself.
// usage: node test/discord.js
(async () => {
  const { handle, highscoreOf, highscoreMessage, MAP_TITLES } = await import('../tools/dropoff-worker.mjs');
  require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); const S = globalThis.Sim;
  let ok = 0, n = 0; const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${pass ? '' : '  ' + got}`); };
  const HOOK = 'https://discord.com/api/webhooks/123456/abc_DEF-9', GAME = 'https://openprowhooper.com';
  const files = new Map(), sent = []; let shaN = 0, answers = [], breakIndex = false;
  const hdr = new Headers({ 'Retry-After': '0.01' });
  const net = async (url, o = {}) => {
    if (!url.startsWith('https://api.github.com/')) { sent.push({ url, body: JSON.parse(o.body), headers: o.headers }); const a = answers.shift() || 204; if (a === 'down') throw new Error('down'); return { ok: a < 300, status: a, headers: hdr }; }
    const p = decodeURIComponent(new URL(url).pathname.replace(/^\/repos\/o\/r\/contents\//, ''));
    if (o.method === 'PUT') { files.set(p, { text: Buffer.from(JSON.parse(o.body).content, 'base64').toString('utf8'), sha: 's' + ++shaN }); return { ok: true, status: 201, json: async () => ({}) }; }
    if (breakIndex && p === 'leaderboard-index') return { ok: false, status: 502 };
    const f = files.get(p); if (f) return { ok: true, status: 200, json: async () => ({ sha: f.sha, content: Buffer.from(f.text).toString('base64') }), text: async () => f.text };
    const kids = [...files.keys()].filter(k => k.startsWith(p + '/')).map(k => ({ type: 'file', name: k.slice(p.length + 1) }));
    return kids.length ? { ok: true, status: 200, json: async () => kids } : { ok: false, status: 404 };
  };
  let ip = 0; const base = { GITHUB_TOKEN: 'secret', GITHUB_REPO: 'o/r', DISCORD_WEBHOOK: HOOK };
  const post = async (name, score, o = {}) => { sent.length = 0; const r = await handle(new Request('https://drop/', { method: 'POST', headers: { Origin: GAME, 'CF-Connecting-IP': '5.5.5.' + ++ip }, body: JSON.stringify({ kind: 'score',
    payload: { format: 'pro-whooper-score/1', build: '0.1', name, pilot: 'pilotabc', score, map: o.map || 'clappy', mode: 'session', totals: {}, sheet: [], events: [] } }) }), { ...base, ...(o.env || {}) }, net, o.later); return r.status; };
  const said = () => (sent[0] ? sent[0].body.embeds[0] : {});
  // an earlier month: the all-time best counts, not just this month's
  files.set('leaderboard-index/2020-01.json', { sha: 'x', text: JSON.stringify({ runs: [{ d: '2020-01-02', id: 'old', n: 'tcmore', p: 'pilottc', m: 'clappy', s: 12379 }] }) });

  let st = await post('Fly_Guy', 9000);
  check('a pilot\'s first score on a map is announced, to the webhook only', st === 200 && sent.length === 1 && sent[0].url === HOOK, JSON.stringify(sent));
  check('with the pilot\'s name (escaped), the map, the score and the place', /personal best: Clappy Park/.test(said().title) && said().description.includes('**Fly\\_Guy** scored **9,000**') && said().description.includes('#2 of 2'), JSON.stringify(said()));
  const link = /openprowhooper\.com\/(#beat=[^)]+)\)/.exec(said().description), m = link && /#beat=(\d{4}-\d\d-\d\d)~([A-Za-z0-9_-]{10,140})/.exec(link[1]);
  check('its link opens that very run', !!m && files.has(`leaderboard/${m[1]}/${m[2]}.json`), link && link[1]);
  check('nobody can be pinged and no key is in it', JSON.stringify(sent[0].body.allowed_mentions) === '{"parse":[]}' && !JSON.stringify(sent[0]).includes('secret'));
  await post('Fly_Guy', 8000); check('a lower score is not announced', sent.length === 0);
  await post('fly_guy', 9000); check('nor the same score again (names whatever their capitals)', sent.length === 0);
  await post('Fly_Guy', 9500); check('a better one says what it beat', said().description.includes('up from their best of 9,000'), said().description);
  await post('Fly_Guy', 12380); check('a map record has its own headline and names who held it', /New map record: Clappy Park/.test(said().title) && said().description.includes('Took the record from tcmore (12,379)'), JSON.stringify(said()));
  await post('Fly_Guy', 13000); check('beating your own record says so', said().description.includes('Beat their own record of 12,380'), said().description);
  await post('Fly_Guy', 100, { map: 'haunt' }); check('the first score ever on a map is its record', /New map record: Koolaid School Haunt/.test(said().title) && !/undefined|null/.test(said().description), JSON.stringify(said()));
  await post('Rod', 5000, { env: { DISCORD_SCORES: 'records' } }); check('DISCORD_SCORES = records leaves personal bests out', sent.length === 0);
  await post('Rod', 14000, { env: { DISCORD_SCORES: 'records' } }); check('and still announces records', sent.length === 1);
  await post('Newbie', 100, { env: { DISCORD_WEBHOOK: '' } }); check('no webhook, no message', sent.length === 0);
  st = await post('Newbie2', 100, { env: { DISCORD_WEBHOOK: 'https://evil.example/api/webhooks/1/a' } }); check('an address that is not Discord\'s is never called', st === 200 && sent.length === 0);
  await post('Newbie3', 100, { map: 'training' }); check('a map that is not on the boards is not announced', sent.length === 0);
  await post('fuckface', 100); check('a name on the word list is not announced', sent.length === 0);
  answers = [429, 204]; await post('Busy', 100); check('Discord busy: tried again', sent.length === 2);
  answers = [404]; st = await post('Gone', 100); check('a deleted webhook: the score is still posted, no second try', st === 200 && sent.length === 1);
  answers = ['down']; st = await post('Down', 100); check('Discord unreachable: the score is still posted', st === 200);
  breakIndex = true; st = await post('Blind', 100); breakIndex = false; check('boards unreadable: posted, nothing claimed in Discord', st === 200 && sent.length === 0);
  let kept = null; st = await post('Later', 100, { later: p => { kept = p; } }); check('the pilot does not wait for Discord', st === 200 && kept instanceof Promise && (await kept) === true && sent.length === 1);
  const tie = highscoreOf({ id: 'b', n: 'B', m: 'edge', s: 50 }, [{ id: 'a', n: 'A', m: 'edge', s: 50 }]); check('a tie is not a record', !tie.record && tie.place === 2, JSON.stringify(tie));
  const off = Object.values(S.MAPS).filter(x => !x.hidden && MAP_TITLES[x.id] !== x.title).concat(Object.entries(MAP_TITLES).filter(([id, t]) => !S.MAPS[id] || S.MAPS[id].title !== t).map(([id]) => ({ id })));
  check('MAP_TITLES has every map in the rotation, with the game\'s titles', off.length === 0, off.map(x => x.id).join());
  check('and every one has a picture', Object.keys(MAP_TITLES).every(id => require('fs').existsSync(`${__dirname}/../assets/maps/${id}.webp`)) && !!highscoreMessage);
  console.log(`${ok}/${n} discord checks`); process.exit(ok === n ? 0 : 1);
})();
