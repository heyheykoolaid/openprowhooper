'use strict';
// Exercise build.py with synthetic assets in a temporary tree. No server or real dist writes.
const assert = require('node:assert/strict');
const {execFileSync} = require('node:child_process');
const vm = require('node:vm');
const path = require('node:path');
const build = String.raw`
import contextlib, io, json, os, pathlib, subprocess, sys, tempfile
read = lambda name: open(name, encoding='utf-8-sig').read()
code = compile(read('build.py'), 'build.py', 'exec')
deck = read('src/flightdeck.js')
files = {
    'index.template.html': '<title>Open Pro Whooper Project</title><main>/*GAME*/</main><script>/*ART*/</script><script>/*MAPTHUMBS*/</script>',
    'game.js': 'const atStartup = LAB_ENABLED; /*FLIGHT_RIG*/ /*WORKSHOP_UI*/ /*MOOSE_WINTER*/',
    'wearables.js': 'const crownModel=null/*CROWN_MESH*/;',
    'accessories.js': 'const thumbnail="CROWN_THUMB_URL";',
    'crown-mesh.json': '{"mesh":1}',
    'scene.json': '{"textures":["0.png"]}',
    'moose-winter.js': 'const snow=/*WINTER_BYTES*/ null;',
    'flightdeck.js': deck[deck.index('const labEnabled='):deck.index('raceButton.hidden=true;')],
    'updates.json': '[]', 'layouts.json': '{"layouts":[]}',
    'flight-lab.css': '#flEnter{}',
    'flight-lab.js': read('src/flight-lab.js'),
    'flight-lab-rotations.js': read('src/flight-lab-rotations.js'),
    'flight-lab-beta.js': read('src/flight-lab-beta.js'),
}
read_text = pathlib.Path.read_text
pathlib.Path.read_text = lambda self, **kw: files.get(self.name, '')
subprocess.run = lambda *args, **kw: None
results = {}
with tempfile.TemporaryDirectory(dir='.') as tmp, contextlib.redirect_stdout(io.StringIO()):
    root = pathlib.Path(tmp)
    for name in ('src/maps/tcwarehouse.js', 'assets/opw-share.png', 'vendor/three-r160.min.js',
                 'assets/moose-winter/geometry.gz', 'assets/moose-winter/0.png', 'src/workshop/crown-thumb.png',
                 'assets/music/ghostrider.mp3', 'assets/music/ghostrider.jpg', 'assets/music/private.json',
                 'src/lab/whip.jpg', 'src/lab/dance.jpg', 'src/lab/switch.jpg', 'src/lab/private.jpg'):
        f = root / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(b'test')
    for name in ['flags/dirtbag.webp','graffiti/clappy.webp']:
        f = root / 'assets' / name
        f.parent.mkdir(parents=True, exist_ok=True)
        f.write_bytes(b'test')
    shelf = root / 'src/workshop/millinery'
    shelf.mkdir()
    for name in ('snap','safety','prop','dirt','heart','goose','goosefar'):
        for ext in ('.png','.json'):
            (shelf / (name + ext)).write_bytes(b'test')
    (shelf / 'private.json').write_bytes(b'private')
    def build(*args):
        sys.argv = ['build.py', *args]
        exec(code, {'__file__':str(root / 'build.py')})
    for name, args, directory in [
        ('default', [], 'dist'),
        ('local', ['--dropoff='], 'dist'),
        ('pilot', ['--pilot-preview', '--dropoff='], 'dist-pilot'),
        ('public', ['--dropoff=', '--public-lab'], 'dist-lab-beta'),
        ('hosted', ['--dropoff=https://example.invalid'], 'dist'),
        ('pages', [], 'dist'),
    ]:
        os.environ['CF_PAGES'] = '1' if name == 'pages' else '0'
        out = root / directory
        if name == 'pages': assert (out / 'standalone.html').exists()
        build(*args)
        assert sorted(p.name for p in (out / 'lab').glob('*')) == ([] if name == 'local' else ['dance.jpg','switch.jpg','whip.jpg'])
        assert sorted(p.name for p in (out / 'music').iterdir()) == ['ghostrider.jpg','ghostrider.mp3']
        assert len(list((out / 'data').glob('hat-*'))) == 15
        assert not list((out / 'data').glob('hat-private*'))
        winter, = (out / 'data').glob('moose.*.bin')
        assert winter.read_bytes() == b'testtest'
        pages = results[name] = {}
        for page in ('index.html', 'standalone.html'):
            if page == 'standalone.html' and name == 'pages':
                assert not (out / page).exists()
                continue
            html = read_text(out / page)
            if page == 'index.html':
                assert 'rel="canonical"' in html and './data/' + winter.name in html
            else:
                assert 'noindex' in html and 'data:application/octet-stream;base64,' in html
            pages[page] = html.split('<main>')[1].split('</main>')[0]
    for name in ('lab/api/marks.json', 'lab/private.jpg', 'FlightLab-private/marks.json', '_worker.js'):
        stale = out / name
        stale.parent.mkdir(exist_ok=True)
        stale.touch()
        try: build()
        except SystemExit as error: assert 'Unexpected build output' in str(error)
        else: raise AssertionError('Unexpected file accepted in reused output')
        stale.unlink()
        if stale.parent.name in ('api', 'FlightLab-private'): stale.parent.rmdir()
print(json.dumps(results))
`;
const pages = JSON.parse(execFileSync(process.platform === 'win32' ? 'python' : 'python3',
  ['-B', '-X', 'utf8', '-c', build], {cwd:path.join(__dirname, '..'), encoding:'utf8', maxBuffer:2*1024*1024}));

function check(source, url, enabled, mode) {
  const buttons = [], styles = [];
  const context = {
    location:new URL(url), matrixStudy:{}, OPW_SLRRRP:{},
    launch:{insertAdjacentHTML:(_, html)=>buttons.push(html)},
    document:{createElement:()=>({}), head:{append:el=>styles.push(el.textContent)}}
  };
  // Stop at client initialization, before creating any UI or registering listeners.
  const code = source.replace(/(const labPath=[^;]+;)/,
    "$1 return {publicLab, path:labPath('/lab/round'), beta:typeof betaClip==='function', tasks:labRotations.tasks.length};");
  const result = vm.runInNewContext('"use strict";\n'+code+'\n({atStartup, flightLab})', context);
  assert.equal(result.atStartup, enabled, url);
  assert.equal(buttons.length, enabled ? 1 : 0);
  assert.deepEqual(styles, enabled ? ['#flEnter{}'] : []);
  if (enabled) {
    assert.match(buttons[0], /id="flEnter"/);
    const publicLab = mode!=='local' && mode!=='pilot';
    assert.equal(result.flightLab.publicLab, publicLab);
    assert.equal(result.flightLab.path, publicLab ? '/lab/api/round' : '/lab/round');
    assert.equal(result.flightLab.beta, mode!=='local');
    assert.ok(result.flightLab.tasks > 0);
  } else {
    assert.equal(result.flightLab.pilot, null);
    result.flightLab.stop();
    result.flightLab.boundary(true);
  }
}
const local = port => 'http://127.0.0.1:'+port+'/?lab=1';
const home = 'https://openprowhooper.com/';
for (const [mode, outputs] of Object.entries(pages)) {
  const index = outputs['index.html'], standalone = outputs['standalone.html'];
  if (mode!=='pages') {
    assert.doesNotMatch(standalone, /labRotations|betaClip|flHub|data:image\/png|{"mesh":1}/);
    for (const url of [local(8956),local(8962),home+'standalone.html?lab=1','file:///standalone.html?lab=1'])
      check(standalone, url, false);
  }
  if(mode!=='local') {
    assert.match(index, /const crownModel={"mesh":1}/);
    assert.match(index, /data:image\/png;base64,dGVzdA==/);
  }
  for (const url of [home, home+'?lab=1', home+'index.html?accessories=1'])
    check(index, url, mode!=='local' && mode!=='pilot', mode);
  for (const origin of ['https://example.invalid','http://openprowhooper.com','https://www.openprowhooper.com',
    'https://openprowhooper.com:8443','https://openprowhooper.com.example.invalid','https://preview.pages.dev',
    'http://example.invalid:8956','http://example.invalid:8962','https://127.0.0.1:8956','http://localhost:8962'])
    check(index, origin+'/?lab=1&accessories=1', mode==='public', mode);
  check(index, 'file:///index.html?lab=1', false);
  for (const port of [8956,8957,8958,8959,8960,8962,8963,8966,8967]) {
    check(index, local(port), mode==='public' || (mode==='local' && port<=8959) ||
      (mode==='pilot' && [8962,8963].includes(port)), mode);
  }
}
console.log('Flight Lab build gates passed');
