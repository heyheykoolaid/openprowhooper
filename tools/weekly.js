// The weekly learning run on the owner's own computer, with a progress window (owner, 2026-12-01: "a nice little application for me
// that shows me the progress with bars and whatnot"). Double-click weekly-run.cmd in the game folder (or: node tools/weekly.js).
// It opens a page in the browser (http://127.0.0.1:47321, this computer only) with the steps and a Start button:
//   1. update both folders (git pull; the reports earlier runs wrote are put back first, they are saved in results/)
//   2. rebuild the trick library and check it (tools/library.js --write --check)
//   3. the community learner (tools/community.js --write)
//   4. copy the reports and results to <the folder above the game>/results/<date and time>/, and put the game folder back as it was
// Every step shows a bar (the tools report through tools/progress.js), time so far and, after the first run, how long it took last
// time. Threads: all but the ones left free for flying, and the tools run at below-normal priority so the game comes first.
// Nothing is sent anywhere and nothing is committed: Claude reads the results folder.
//   node tools/weekly.js [--data=<data folder>] [--port=47321] [--no-open]
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cp = require('child_process');
const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2), opt = (k, d) => { const a = args.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=').slice(1).join('=') : d; };
const DATA = path.resolve(opt('data', path.join(ROOT, '..', 'openprowhooper-data')));
const RESULTS = path.join(ROOT, '..', 'results');
const PORT = +opt('port', 47321);
const CORES = os.cpus().length;
const TIMES = path.join(RESULTS, 'last-times.json');
const PROG = path.join(os.tmpdir(), 'pw-weekly-progress-' + process.pid + '.json');

const STEPS = [
  { id: 'pull', title: 'Update the game and the data', what: 'git pull in both folders' },
  { id: 'library', title: 'Rebuild the trick library', what: 'the demos and every label become examples, then the flights are re-flown to check its maybe calls' },
  { id: 'community', title: 'The community learner', what: 'tune on reviewed flights, then check reserved pilots with fresh replays' },
  { id: 'save', title: 'Save the results', what: 'reports copied to the results folder, the game folder put back' }
];
const st = {
  state: 'ready', // ready | running | done | failed | stopped
  steps: STEPS.map(s => ({ ...s, status: 'waiting', t0: 0, t1: 0, pass: '', done: 0, total: 0, log: [] })),
  opts: { library: true, community: true, keep: Math.min(4, Math.max(0, CORES - 2)), low: true },
  cores: CORES,
  data: DATA,
  results: '',
  error: '',
  last: readJSON(TIMES) || {},
  startedAt: 0
};
let child = null;
const SAVE = { library: ['library.json', 'REPORT.md'], community: ['profile.json', 'REPORT.md', 'COMBOS.md'] };
// room for the big steps: Node's own heap stops near 4 GB, and the data keeps growing (library.js ran out on 2026-12-13);
// half of this computer's memory, never under 4 GB
const HEAP = '--max-old-space-size=' + Math.max(4096, Math.floor(os.totalmem() / 2 / 1048576));

function readJSON(f) {
  try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; }
}
const step = id => st.steps.find(s => s.id === id);
function note(s, line) {
  for (const l of String(line).split(/\r?\n/)) if (l.trim()) s.log.push(l.replace(/\s+$/, ''));
  if (s.log.length > 40) s.log.splice(0, s.log.length - 40);
}
function run(s, cmd, argv, cwd, extraEnv) {
  return new Promise((resolve, reject) => {
    try { fs.unlinkSync(PROG); } catch { /* none yet */ }
    child = cp.spawn(cmd, argv, { cwd, env: { ...process.env, ...extraEnv, PW_PROGRESS: PROG }, windowsHide: true });
    if (st.opts.low) try { os.setPriority(child.pid, os.constants.priority.PRIORITY_BELOW_NORMAL); } catch { /* not allowed here: normal priority */ }
    child.stdout.on('data', d => { if (s.id === 'pull') note(s, d); });
    child.stderr.on('data', d => note(s, d));
    const read = () => {
      const p = readJSON(PROG);
      if (p) { s.pass = p.pass || s.pass; s.done = p.done || 0; s.total = p.total || 0; }
    };
    const tick = setInterval(read, 500);
    child.on('error', e => { clearInterval(tick); child = null; reject(e); });
    child.on('close', code => {
      clearInterval(tick); read(); child = null;
      if (st.state === 'stopped') return reject(new Error('stopped'));
      code === 0 ? resolve() : reject(new Error(`${path.basename(argv[0] || cmd)} stopped with code ${code}`));
    });
  });
}
const git = (s, argv, cwd) => run(s, 'git', argv, cwd);
// the reports a run writes into the game folder (library/, community/): put back to what git has, so the next pull is never blocked
const restore = s => git(s, ['checkout', '--', 'library', 'community'], ROOT);

async function go() {
  st.state = 'running'; st.error = ''; st.startedAt = Date.now(); st.results = ''; st.kept = [];
  for (const s of st.steps) Object.assign(s, { status: 'waiting', t0: 0, t1: 0, pass: '', done: 0, total: 0, log: [] });
  if (!st.opts.library) step('library').status = 'skipped';
  if (!st.opts.community) step('community').status = 'skipped';
  const jobs = String(Math.max(1, CORES - st.opts.keep));
  const d = new Date(), two = n => String(n).padStart(2, '0');   // the folder is named in this computer's own time
  const out = path.join(RESULTS, `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}_${two(d.getHours())}${two(d.getMinutes())}`);
  // a step's reports go into the results folder the moment it finishes (2026-12-13: the learner failing after the library lost both)
  const keep = dir => {
    fs.mkdirSync(out, { recursive: true });
    for (const f of SAVE[dir]) { const src = path.join(ROOT, dir, f); if (fs.existsSync(src)) fs.copyFileSync(src, path.join(out, dir + '-' + f)); }
    st.results = out;
  };
  for (const s of st.steps) {
    if (s.status === 'skipped') continue;
    s.status = 'running'; s.t0 = Date.now();
    try {
      if (s.id === 'pull') {
        if (!fs.existsSync(path.join(DATA, '.git'))) throw new Error(`no data folder at ${DATA} (start with --data=<folder>)`);
        await restore(s);
        s.pass = 'the game'; await git(s, ['pull', '--ff-only'], ROOT);
        s.pass = 'the data'; await git(s, ['pull', '--ff-only'], DATA);
      } else if (s.id === 'library') {
        await run(s, process.execPath, [HEAP, path.join('tools', 'library.js'), DATA, '--write', '--check', '--jobs=' + jobs], ROOT);
        keep('library'); st.kept.push('the trick library');
      } else if (s.id === 'community') {
        await run(s, process.execPath, [HEAP, path.join('tools', 'community.js'), DATA, '--write', '--jobs=' + jobs], ROOT, { PW_REPLAY_CACHE: process.env.PW_REPLAY_CACHE ?? path.join(os.homedir(), '.cache', 'openprowhooper', 'replays') });
        keep('community'); st.kept.push('the community learner');
      } else if (s.id === 'save') {
        fs.mkdirSync(out, { recursive: true });
        const head = (cwd) => { try { return cp.execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd, encoding: 'utf8' }).trim(); } catch { return '?'; } };
        const sum = { format: 'pro-whooper-weekly-run/1', at: new Date().toISOString(), game: head(ROOT), data: head(DATA), cores: CORES, jobs: +jobs,
          steps: st.steps.map(x => ({ id: x.id, status: x.id === 'save' ? 'done' : x.status, seconds: x.t1 && x.t0 ? Math.round((x.t1 - x.t0) / 1000) : null })) };
        fs.writeFileSync(path.join(out, 'run.json'), JSON.stringify(sum, null, 1) + '\n');
        await restore(s);
        st.results = out;
      }
      s.status = 'done'; s.t1 = Date.now();
      if (s.id !== 'save') { st.last[s.id] = Math.round((s.t1 - s.t0) / 1000); try { fs.mkdirSync(RESULTS, { recursive: true }); fs.writeFileSync(TIMES, JSON.stringify(st.last)); } catch { /* fine */ } }
    } catch (e) {
      s.t1 = Date.now();
      if (st.state === 'stopped') { s.status = 'stopped'; try { await restore(s); } catch { /* best effort */ } return; }
      s.status = 'failed'; st.state = 'failed'; st.error = String(e && e.message || e); note(s, st.error);
      try { await restore(s); } catch { /* best effort */ }
      return;
    }
  }
  st.state = 'done';
}

const PAGE = `<!doctype html><html><head><meta charset="utf-8"><title>Weekly learning run</title><meta name="viewport" content="width=device-width,initial-scale=1">
<style>
:root{--bg:#141019;--card:#1f1927;--ink:#efe9f5;--dim:#a99db8;--acc:#ff7ad9;--ok:#5ee0a0;--bad:#ff6b6b;--bar:#2d2537}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 18px 60px}h1{font-size:22px;margin:0 0 4px}p.sub{color:var(--dim);margin:0 0 20px}
.card{background:var(--card);border-radius:14px;padding:16px 18px;margin:12px 0}
.row{display:flex;align-items:center;gap:12px}.grow{flex:1}.dim{color:var(--dim)}.sm{font-size:13px}
.ico{width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-weight:700;background:var(--bar);flex:none}
.done .ico{background:var(--ok);color:#10301f}.failed .ico{background:var(--bad);color:#300}.running .ico{background:var(--acc);color:#30102a;animation:p 1.4s infinite}
@keyframes p{50%{opacity:.55}}.skipped{opacity:.45}
.bar{height:12px;background:var(--bar);border-radius:6px;overflow:hidden;margin:10px 0 6px}.fill{height:100%;background:linear-gradient(90deg,#b46bff,var(--acc));width:0;transition:width .4s}
.bar.ind .fill{width:30%;animation:slide 1.6s infinite linear}@keyframes slide{0%{margin-left:-30%}100%{margin-left:100%}}
button{font:inherit;font-weight:600;border:0;border-radius:10px;padding:12px 22px;cursor:pointer;background:var(--acc);color:#2a0b22}
button.ghost{background:var(--bar);color:var(--ink)}button:disabled{opacity:.4;cursor:default}
label{display:flex;align-items:center;gap:8px;margin:6px 0}input[type=range]{flex:1}
pre{background:#0d0a12;border-radius:8px;padding:8px 10px;margin:8px 0 0;max-height:150px;overflow:auto;font-size:12px;color:var(--dim);white-space:pre-wrap}
.big{font-size:18px;font-weight:700}.tell{border:2px solid var(--ok)}.oops{border:2px solid var(--bad)}code{background:#0d0a12;padding:2px 6px;border-radius:5px}
</style></head><body><main>
<h1>Weekly learning run</h1><p class="sub">Rebuilds the trick library and runs the community learner on this computer. Keep this window and the black one open, and don't let the PC sleep.</p>
<div id="setup" class="card"></div><div id="steps"></div><div id="end"></div>
</main><script>
const $=s=>document.querySelector(s);let S=null;
const tm=s=>{s=Math.max(0,Math.round(s));const h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return h?h+' h '+m+' min':m?m+' min '+(m<10?x+' s':''):x+' s'};
async function post(u,b){await fetch(u,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(b||{})});poll()}
function setup(){const o=S.opts,run=S.state==='running';$('#setup').innerHTML=
'<div class="row"><div class="grow"><div class="big">'+(run?'Running… '+tm((Date.now()-S.startedAt)/1000):S.state==='done'?'Finished':'Ready')+'</div><div class="dim sm">'+S.cores+' threads on this PC · data: '+S.data.replace(/</g,'&lt;')+'</div></div>'+
(run?'<button class="ghost" id="stop">Stop</button>':'<button id="go">'+(S.state==='ready'?'Start':'Run again')+'</button>')+'</div>'+
(run?'':'<div style="margin-top:12px"><label><input type="checkbox" id="lib" '+(o.library?'checked':'')+'> Rebuild the trick library</label>'+
'<label><input type="checkbox" id="com" '+(o.community?'checked':'')+'> Run the community learner</label>'+
'<label class="sm">Leave <b id="kv">'+o.keep+'</b> thread'+(o.keep==1?'':'s')+' free for flying <input type="range" id="keep" min="0" max="'+Math.max(0,S.cores-1)+'" value="'+o.keep+'"></label>'+
'<label class="sm"><input type="checkbox" id="low" '+(o.low?'checked':'')+'> Low priority (the game always comes first)</label></div>');
if($('#go'))$('#go').onclick=()=>post('/start',{library:$('#lib').checked,community:$('#com').checked,keep:+$('#keep').value,low:$('#low').checked});
if($('#stop'))$('#stop').onclick=()=>{if(confirm('Stop the run? Nothing is lost; the game folder is put back.'))post('/stop')};
if($('#keep'))$('#keep').oninput=e=>{$('#kv').textContent=e.target.value}}
function steps(){const now=Date.now();$('#steps').innerHTML=S.steps.map((s,i)=>{const el=s.t0?((s.t1||now)-s.t0)/1000:0,pct=s.total?Math.min(100,s.done/s.total*100):0;
const rate=s.done&&el?el/s.done:0,left=s.total&&s.done&&s.status==='running'?(s.total-s.done)*rate*1:0,last=S.last[s.id];
const ic=s.status==='done'?'✓':s.status==='failed'?'!':s.status==='skipped'?'–':(i+1);
return '<div class="card '+s.status+'"><div class="row"><div class="ico">'+ic+'</div><div class="grow"><b>'+s.title+'</b><div class="dim sm">'+s.what+'</div></div><div class="sm dim" style="text-align:right">'+
(s.status==='running'||s.status==='done'||s.status==='failed'?tm(el):'')+(last&&s.status!=='done'?'<br>last time '+tm(last):'')+'</div></div>'+
(s.status==='running'?'<div class="bar'+(s.total?'':' ind')+'"><div class="fill" style="width:'+pct+'%"></div></div><div class="sm dim">'+(s.pass?s.pass.replace(/</g,'&lt;'):'')+(s.total?' · '+s.done+' / '+s.total+' flights'+(left?' · about '+tm(left)+' left in this pass':''):'')+'</div>':'')+
(s.status==='failed'||(s.status==='running'&&s.log.length)?'<pre>'+s.log.slice(-12).join('\\n').replace(/</g,'&lt;')+'</pre>':'')+'</div>'}).join('')}
function end(){$('#end').innerHTML=S.state==='done'?'<div class="card tell"><div class="big">All done! 🎉</div><p>Tell Claude <b>"the weekly run is done"</b>. The results are in<br><code>'+S.results.replace(/</g,'&lt;')+'</code></p><p class="dim sm">Total '+tm((Date.now()-S.startedAt)/1000)+'. You can close this window.</p></div>':
S.state==='failed'?'<div class="card oops"><div class="big">Something went wrong</div><p>'+S.error.replace(/</g,'&lt;')+'</p><p class="dim sm">Take a screenshot of this page and send it to Claude. The game folder was put back as it was.</p>'+(S.kept&&S.kept.length?'<p><b>Kept:</b> '+S.kept.join(' and ')+' finished and '+(S.kept.length>1?'were':'was')+' saved in<br><code>'+S.results.replace(/</g,'&lt;')+'</code><br><span class="dim sm">Untick '+(S.kept.length>1?'them':'it')+' before running again.</span></p>':'')+'</div>':
S.state==='stopped'?'<div class="card"><div class="big">Stopped</div><p class="dim">Nothing was saved. Press Run again whenever you like.</p></div>':''}
async function poll(){try{S=await (await fetch('/status')).json();setup();steps();end()}catch{ $('#end').innerHTML='<div class="card oops"><div class="big">The run window was closed</div><p class="dim">Double-click weekly-run.cmd to open it again.</p></div>' }}
poll();setInterval(()=>{if(S&&S.state==='running')poll()},1000);setInterval(()=>{if(S&&S.state==='running'){steps();const b=document.querySelector('.big');if(b)b.textContent='Running… '+tm((Date.now()-S.startedAt)/1000)}},250);
</script></body></html>`;

const server = http.createServer((req, res) => {
  if (req.headers.host && !/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host)) { res.writeHead(403); return res.end(); }   // this computer only
  if (req.method === 'GET' && req.url === '/') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' }); return res.end(PAGE); }
  if (req.method === 'GET' && req.url === '/status') { res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' }); return res.end(JSON.stringify(st)); }
  if (req.method === 'POST' && (req.url === '/start' || req.url === '/stop')) {
    let body = '';
    req.on('data', d => { body += d; if (body.length > 1e4) req.destroy(); });
    req.on('end', () => {
      if (req.url === '/start' && st.state !== 'running') {
        let b = {}; try { b = JSON.parse(body || '{}'); } catch { /* defaults */ }
        st.opts = { library: b.library !== false, community: b.community !== false, keep: Math.max(0, Math.min(CORES - 1, +b.keep || 0)), low: b.low !== false };
        go();
      } else if (req.url === '/stop' && st.state === 'running') {
        st.state = 'stopped';
        if (child) try { child.kill(); } catch { /* gone */ }
      }
      res.writeHead(204); res.end();
    });
    return;
  }
  res.writeHead(404); res.end();
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') { console.log(`The run window is already open: http://127.0.0.1:${PORT}`); openPage(); setTimeout(() => process.exit(0), 1500); }
  else throw e;
});
function openPage() {
  if (args.includes('--no-open')) return;
  const url = `http://127.0.0.1:${PORT}`;
  try {
    if (process.platform === 'win32') cp.spawn('cmd', ['/c', 'start', '', url], { detached: true, stdio: 'ignore', windowsHide: true }).unref();
    else cp.spawn(process.platform === 'darwin' ? 'open' : 'xdg-open', [url], { detached: true, stdio: 'ignore' }).unref();
  } catch { /* the address is printed */ }
}
server.listen(PORT, '127.0.0.1', () => {
  console.log(`Weekly learning run: http://127.0.0.1:${PORT}  (leave this window open while it runs; close it to quit)`);
  console.log(`Game: ${ROOT}\nData: ${DATA}\nResults go to: ${RESULTS}`);
  openPage();
});
const bye = () => { if (child) try { child.kill(); } catch { /* gone */ } process.exit(0); };
process.on('SIGINT', bye);
process.on('SIGTERM', bye);
