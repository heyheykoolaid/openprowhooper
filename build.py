import base64, json, pathlib, sys
from datetime import date
root = pathlib.Path(__file__).parent

def flight_lab_mode(args):
    if '--public-lab' in args:
        return 'public'
    if '--pilot-preview' in args:
        return 'pilot'
    # Local recorders use an explicit empty drop-off.
    if next((arg for arg in args if arg.startswith('--dropoff=')), None) == '--dropoff=':
        return 'local'
    return 'hosted'

def flight_lab_page(page, mode):
    # The game reads the gate before the deck is built. Garage reads .pilot
    # directly, and menu/reset paths call stop and boundary even without a Lab.
    enabled = {
        None: 'false',
        'hosted': "location.protocol==='https:' && location.host==='openprowhooper.com'",
        'local': "location.protocol==='http:' && location.hostname==='127.0.0.1' && ['8956','8957','8958','8959'].includes(location.port)",
        'pilot': "location.protocol==='http:' && location.hostname==='127.0.0.1' && ['8962','8963'].includes(location.port)",
        'public': "location.protocol==='https:' || location.protocol==='http:'",
    }[mode]
    gate = 'const LAB_ENABLED = ' + enabled + ';\nvar flightLab = {pilot:null,stop(){},boundary(){}};\n'
    assert page.count('/*LAB_GATE*/') == page.count('/*LAB_CLIENT*/') == 1
    page = page.replace('/*LAB_GATE*/', gate)
    if not mode:
        return page.replace('/*LAB_CLIENT*/', '')
    src = root / 'src'
    client = (src / 'flight-lab.js').read_text()
    if mode in ('hosted', 'public'):
        assert client.count('false/*PUBLIC_FLIGHT_LAB*/') == 1
        client = client.replace('false/*PUBLIC_FLIGHT_LAB*/', 'true')
    if mode in ('hosted', 'pilot', 'public'):
        client = (src / 'flight-lab-beta.js').read_text() + '\n' + client
        shop = src / 'workshop'
        page = page.replace('null/*CROWN_MESH*/', (shop / 'crown-mesh.json').read_text())
        page = page.replace('CROWN_THUMB_URL', 'data:image/png;base64,' + base64.b64encode((shop / 'crown-thumb.png').read_bytes()).decode())
    css = json.dumps((src / 'flight-lab.css').read_text())
    rotations = (src / 'flight-lab-rotations.js').read_text(encoding='utf-8-sig')
    block = ("if (LAB_ENABLED) {\nconst style = document.createElement('style');\n"
             "style.textContent = " + css + ";\ndocument.head.append(style);\n" + rotations + '\n' + client + '\n}\n')
    return page.replace('/*LAB_CLIENT*/', block.replace('</script', '<\\/script'))

lab_mode = flight_lab_mode(sys.argv[1:])
t = (root / 'src/index.template.html').read_text()
t = t.replace('/*GAME*/', '/*LAB_GATE*//*GAME*/', 1)
# the game module is game.js followed by the track editor / race UI (raceedit.js shares its scope)
# The game module is ONE script made of these files in this order (they share a scope): the core and its parts,
# then the track editor / race UI, Blackbox Replay, run review and the drop-offs.
t = t.replace('/*GAME*/', '/*COMMUNITY*//*GAME*//*G_MESHES*//*G_WHOOPKIT*//*G_WORLDVIEW*//*G_SHADOWCACHE*//*G_INPUT*//*G_PLAY*//*FLIGHT_HUD*//*G_MENUS*//*G_STICKS*//*G_SESSION*//*G_JUDGE*//*G_VIDEOREVIEW*//*G_SHELL*//*G_TRAINING*//*G_COACH*//*G_FSCHOOL*//*ACADEMY_JS*//*G_GHSYNC*//*G_GARAGE*//*G_SLRRRP*//*G_BENCHMODELS*//*G_BENCH*//*G_BBLAB*//*G_PAUSEASK*//*EDITOR*//*MAPEDIT*//*BBREPLAY*//*FEELLAB*//*RECAP*//*DROPOFF*//*G_BOARDS*//*G_HUB*//*G_HUBQ*//*G_MYTRICKS*//*G_HOME*//*G_VIEWER*//*G_FPVLOOK*//*G_RCAM*//*G_MEHELP*//*G_MEIMPORT*//*G_MESHELL*//*G_MEDIAG*//*G_MEBUILD*//*G_MESHAPE*//*G_MAPSUI*//*G_RGGRID*//*G_RGGUIDE*//*G_RGRACE*//*G_RGNEXT*//*G_RGMENU*/')
t = t.replace('/*PAUSE_STYLE*/', (root / 'src/pause-dashboard.css').read_text() + '\n' + (root / 'src/tricktionary.css').read_text())
t = t.replace('/*G_MENUS*/', '/*G_MENUS*/' + (root / 'src/pause-dashboard.js').read_text() + '\n', 1)
t = t.replace('/*MAPS*/', '/*MAPS*//*MAPFILES*/', 1)   # src/maps.js (the kit, edit layer, registry), then one file per map
t = t.replace('/*MAPFILES*/', '\n'.join(f.read_text().replace('</script', '<\\/script') for f in sorted((root / 'src' / 'maps').glob('*.js'))), 1)
for key, f in [('TRICKS', 'tricks.js'), ('SIM', 'sim.js'), ('MAPS', 'maps.js'), ('RACE', 'racegow.js'), ('MANEUVERS', 'maneuvers.js'), ('VISION', 'vision.js'), ('GAME', 'game.js'), ('G_MESHES', 'meshes.js'), ('G_WHOOPKIT', 'whoopkit.js'), ('G_WORLDVIEW', 'worldview.js'), ('G_SHADOWCACHE', 'shadowcache.js'), ('G_INPUT', 'input.js'), ('G_PLAY', 'play.js'), ('FLIGHT_HUD', 'flight-hud.js'), ('G_MENUS', 'menus.js'), ('G_STICKS', 'stickcheck.js'), ('G_SESSION', 'session.js'), ('G_JUDGE', 'judge.js'), ('G_VIDEOREVIEW', 'videoreview.js'), ('G_SHELL', 'shell.js'), ('G_TRAINING', 'training.js'), ('G_COACH', 'coach.js'), ('G_FSCHOOL', 'flightschool.js'), ('G_GHSYNC', 'ghsync.js'), ('G_GARAGE', 'garage.js'), ('G_BENCHMODELS', 'garage-models.js'), ('G_BENCH', 'garage-bench.js'), ('G_BBLAB', 'bblab.js'), ('G_PAUSEASK', 'pauseask.js'), ('EDITOR', 'raceedit.js'), ('MAPEDIT', 'mapedit.js'), ('BBREPLAY', 'bbreplay.js'), ('FEELLAB', 'feellab.js'), ('FEELFIT', 'feelfit.js'), ('RECAP', 'recap.js'), ('DROPOFF', 'dropoff.js'), ('G_BOARDS', 'boards.js'), ('G_HUB', 'hub.js'), ('G_HUBQ', 'hubq.js'), ('G_MYTRICKS', 'mytricks.js'), ('G_HOME', 'menuhome.js'), ('G_VIEWER', 'viewer.js'), ('G_FPVLOOK', 'fpvlook.js'), ('G_RCAM', 'replaycam.js'), ('G_MEHELP', 'mehelpers.js'), ('G_MEIMPORT', 'meimport.js'), ('G_MESHELL', 'meshell.js'), ('G_MEDIAG', 'mediag.js'), ('G_MEBUILD', 'mebuild.js'), ('G_MESHAPE', 'meshape.js'), ('G_MAPSUI', 'mapsui.js'), ('G_RGGRID', 'rggrid.js'), ('G_RGGUIDE', 'rgguide.js'), ('G_RGRACE', 'rgrace.js'), ('G_RGNEXT', 'rgnext.js'), ('G_RGMENU', 'rgmenu.js'), ('BBL', 'bbl.js'), ('FLIGHTLOG', 'flightlog.js')]:
    t = t.replace('/*%s*/' % key, (root / 'src' / f).read_text().replace('</script', '<\\/script'))
# The Workshop shares the Garage shadow root and the game's actual setup state.
shop = root / 'src' / 'workshop'
t = t.replace('/*COLLECTIBLE_HATS*/', (shop / 'hat-challenges.js').read_text() + '\n' + (shop / 'hats.js').read_text())
t = t.replace('/*FLIGHT_RIG*/', (shop / 'wearables.js').read_text() + '\n' + (shop / 'flight.js').read_text())
t = t.replace('/*WORKSHOP_UI*/', '\n'.join((shop / (name + '.js')).read_text() for name in
    ('setups', 'layout', 'picker', 'tabs', 'rates', 'camera', 'testbed', 'accessories', 'hat-shelf')))
t = t.replace('null/*WORKSHOP_STYLE*/', json.dumps((shop / 'style.css').read_text() + '\n' + (shop / 'hat-shelf.css').read_text()))
frequency = root / 'src' / 'frequency'
t = t.replace('/*FREQUENCY*/', '\n'.join((frequency / (name + '.js')).read_text().replace('</script', '<\\/script')
    for name in ['broadcast', 'finish', 'projection', 'lifeline', 'scene', 'supernova', 'render', 'room', 'secrets', 'player']))
t = t.replace('/*ACADEMY_JS*/', (root/'src/rgroute.js').read_text() + '\n/*ACADEMY_JS*/')
t = t.replace('/*ACADEMY_JS*/', (root / 'src/trophies.js').read_text() + '\n' + (root / 'src/trickbadges.js').read_text() + '\n/*ACADEMY_JS*/')
t = t.replace('/*ACADEMY_JS*/', (root / 'src/showcase.js').read_text() + '\n/*ACADEMY_JS*/')
pilot = (root / 'src/pilot.js').read_text().replace('/*PILOT_ART*/', (root / 'src/pilot-art.js').read_text())
pilot = pilot.replace('/*PILOT_CSS*/', (root / 'src/pilot.css').read_text())
pilot = pilot.replace('/*PILOT_GEAR*/', (root / 'src/pilot-gear.js').read_text())
t = t.replace('/*ACADEMY_JS*/', pilot + '\n' + (root/'src/flightdeck.js').read_text() + '\n/*ACADEMY_JS*/')
t = t.replace('</head>', '<style>' + (root/'src/flightdeck.css').read_text() + '</style></head>', 1)
t = t.replace('/*ACADEMY_JS*/', '/*LAB_CLIENT*//*ACADEMY_JS*/', 1)
t = t.replace('/*ACADEMY_JS*/', (root / 'src/academy.js').read_text().replace('</script', '<\\/script'))
t = t.replace('/*DESK_STYLE*/', '/*DESK_STYLE*//*ACADEMY_CSS*/', 1)
t = t.replace('/*ACADEMY_CSS*/', (root / 'src/academy.css').read_text())
t = t.replace('/*DESK_STYLE*/', (root / 'src/desk.css').read_text() + (root / 'src/showcase.css').read_text() + (root/'src/rgroute.css').read_text())
t = t.replace('/*SESSION_STYLE*/', (root / 'src/session.css').read_text())
t = t.replace('/*FLIGHT_STYLE*/', (root / 'src/flight-hud.css').read_text())
# the community profile (tools/community.js, approved by the owner): every detector in the game starts from it
import json as _json
_cp = root / 'community' / 'profile.json'
_lib = root / 'library' / 'library.json'   # the trick library (tools/library.js): the demo GIFs and pilots' confirmed tricks
_wit = root / 'community' / 'witness.json'   # the learned witness (tools/witness.py): a soft vote in the Watcher
_bd = root / 'community' / 'badges.json'   # review badges sent before the relay counted them (tools/badges.js)
t = t.replace('/*COMMUNITY*/', ('window.PW_BADGES=' + _json.dumps(_json.loads(_bd.read_text()), separators=(',', ':')) + ';\n' if _bd.exists() else '') + '/*COMMUNITY*/', 1)
t = t.replace('/*COMMUNITY*/', (('window.Sim.setCommunity(' + _json.dumps(_json.loads(_cp.read_text())) + ');\n') if _cp.exists() else '') + (('window.Sim.setLibrary(' + _json.dumps(_json.loads(_lib.read_text()), separators=(',', ':')) + ');\n') if _lib.exists() else '') + (('window.Sim.setWitness(' + _json.dumps({k: v for k, v in _json.loads(_wit.read_text()).items() if k != 'check'}, separators=(',', ':')) + ');\n') if _wit.exists() and _json.loads(_wit.read_text()).get('live') is True else ''))   # shipped only once it votes
out = root / {'public': 'dist-lab-beta', 'pilot': 'dist-pilot'}.get(lab_mode, 'dist')
# three.js: dist/index.html loads it from the CDN; the standalone build carries its own copy (vendor/, MIT) so it
# works offline and in sandboxed viewers that block the CDN.
# dist/index.html loads three.js from a copy next to it (same site: no CDN to be blocked, and errors are readable)
CDN = '<script src="three-r160.min.js"></script>'
# plain inline <script> (not a data:/blob: module): works offline and inside sandboxed viewers that block data: modules
EMB = '<script>' + (root / 'vendor' / 'three-r160.min.js').read_text().replace('</script', r'<\/script') + '</script>'
import shutil
# Only publish the game's named assets. Never copy a Lab directory or a recorder store.
lab_images = ('dance.jpg', 'switch.jpg', 'whip.jpg')
tracks = [{'title': 'Ghostrider', 'artist': 'awesometexture2251', 'src': 'music/ghostrider.mp3', 'art': 'music/ghostrider.jpg', 'theme': True}]
# Pages publishes the whole output tree. Refuse unexpected files on a rebuild
# without opening or deleting them. The hashed data directory is rebuilt below.
def reject_link(path):
    if path.is_symlink() or (hasattr(path, 'is_junction') and path.is_junction()):
        raise SystemExit('Refusing linked build path')

def check_output(folder, files, directories=()):
    if not folder.exists():
        return
    for entry in folder.iterdir():
        reject_link(entry)
        if entry.name in directories and entry.is_dir():
            continue
        if entry.name not in files or not entry.is_file() or entry.stat().st_nlink != 1:
            raise SystemExit('Unexpected build output. Use a clean output directory.')

reject_link(out)
check_output(out, ('index.html', 'standalone.html', 'routes.html', 'dropoff-check.html',
                   'three-r160.min.js', '_headers', 'robots.txt', 'sitemap.xml', 'opw-share.png'),
             ('lab', 'music', 'data'))
check_output(out / 'lab', lab_images)
music_files = [track[key] for track in tracks for key in ('src', 'art')]
check_output(out / 'music', {pathlib.Path(f).name for f in music_files})
out.mkdir(exist_ok=True)
if lab_mode == 'local':
    # The loopback recorder serves the photos itself. Drop any previous hosted copies.
    for name in lab_images:
        (out / 'lab' / name).unlink(missing_ok=True)
else:
    reject_link(root / 'src' / 'lab')
    (out / 'lab').mkdir(exist_ok=True)
    for name in lab_images:
        image = root / 'src' / 'lab' / name
        reject_link(image)
        shutil.copy(image, out / 'lab' / name)
shutil.copy(root / 'vendor' / 'three-r160.min.js', out / 'three-r160.min.js')
(out / 'music').mkdir(exist_ok=True)
for f in music_files:
    shutil.copy(root / 'assets' / f, out / f)
# Telemetry drop-off (tools/dropoff-worker.mjs): a public URL that accepts opt-in flight telemetry and feedback from
# players who have no GitHub token. Not a secret. Set it with --dropoff=https://... or a one-line dropoff.txt.
drop = next((x.split('=', 1)[1] for x in sys.argv[1:] if x.startswith('--dropoff=')), None)
if drop is None and (root / 'dropoff.txt').exists():
    drop = (root / 'dropoff.txt').read_text().strip()
drop = drop if drop and drop.startswith('https://') else ''
(out / 'dropoff-check.html').write_text((root / 'tools' / 'dropoff-check.html').read_text().replace('/*DROPOFF*/""', json.dumps(drop)))
t = t.replace('<script>/*DROPOFF_URL*/</script>', '<script>window.PW_DROPOFF=' + json.dumps(drop) + ';</script>')
# Add dated entries to updates.json with a fresh id. news.txt is an optional pinned notice.
news = (root / 'news.txt').read_text(encoding='utf-8').strip() if (root / 'news.txt').exists() else ''
updates = json.loads((root / 'updates.json').read_text(encoding='utf-8'))
seen = set()
for entry in updates:
    date.fromisoformat(entry['date'])
    if (entry['type'] not in ('News', 'Changelog') or entry['id'] in seen
            or not isinstance(entry['lines'], list) or not entry['lines']
            or not all(isinstance(x, str) and x.strip() for x in
                       [entry['id'], entry['title'], entry['category'], *entry['lines']])):
        raise ValueError(f"Invalid or duplicate update: {entry}")
    seen.add(entry['id'])
updates.sort(key=lambda entry: entry['date'], reverse=True)
# BPM and genre of the radio's tracks (tools/musicinfo.js; archive.org carries neither)
_mi = root / 'assets' / 'radio-tracks.json'
t = t.replace('<script>/*NEWS*/</script>', '<script>window.PW_MUSIC=' + (json.dumps(json.loads(_mi.read_text()), separators=(',', ':')) if _mi.exists() else 'null') + ';</script><script>/*NEWS*/</script>', 1)
t = t.replace('<script>/*NEWS*/</script>', '<script>window.PW_NEWS=' + json.dumps({'notice': news, 'items': updates}).replace('</', '<\\/') + ';</script>')
# totw.txt: Trick of the Week weeks set by hand (bob, 2026-12-10); weeks not listed rotate on their own
totw = (root / 'totw.txt').read_text() if (root / 'totw.txt').exists() else ''
t = t.replace('<script>/*MOVED*/</script>', '<script>window.PW_TOTW=' + json.dumps(totw).replace('</', '<\\/') + ';</script><script>/*MOVED*/</script>', 1)
# events.txt: weekly events set by hand (bob, 2026-12-14); weeks not listed rotate on their own
events = (root / 'events.txt').read_text() if (root / 'events.txt').exists() else ''
t = t.replace('<script>/*MOVED*/</script>', '<script>window.PW_EVENTS=' + json.dumps(events).replace('</', '<\\/') + ';</script><script>/*MOVED*/</script>', 1)
# which build this is, for the flights flown on it (recap.js worldSnap -> summary.world): the commit, and each map's own file
import hashlib as _hl, os as _os, subprocess as _sp
def _git(*a):
    try: return _sp.run(['git', '-C', str(root), *a], capture_output=True, text=True, timeout=20, check=True).stdout.strip()
    except Exception: return ''
_mf = {f.stem: _hl.sha256(f.read_bytes()).hexdigest()[:12] for f in sorted((root / 'src' / 'maps').glob('*.js'))}
_mf['tcreal'] = _mf['tcwarehouse']  # the same file builds both
_bld = {'commit': (_os.environ.get('CF_PAGES_COMMIT_SHA') or _git('rev-parse', 'HEAD') or _os.environ.get('GITHUB_SHA') or '')[:12] or None, 'maps': _mf}
if _git('status', '--porcelain', '--untracked-files=no', '--', 'src', 'maps', 'build.py'): _bld['dirty'] = True  # built with changes no commit has
t = t.replace('<script>/*MOVED*/</script>', '<script>window.PW_BUILD=' + json.dumps(_bld) + ';</script><script>/*MOVED*/</script>', 1)
# moved.txt: the game's new home (2026-11-20, openprowhooper.com). When set, a copy served from any OTHER address offers to
# move the pilot there with their saved data (dropoff.js `moveOffer`); empty or missing = off
moved = (root / 'moved.txt').read_text().strip() if (root / 'moved.txt').exists() else ''
t = t.replace('<script>/*MOVED*/</script>', '<script>window.PW_MOVED_TO=' + json.dumps(moved).replace('</', '<\\/') + ';</script>')
# the pilot's graffiti pieces (assets/graffiti/*.webp), embedded as data URLs in both builds
art = [{'name': f.stem, 'src': 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode()} for f in sorted((root / 'assets' / 'graffiti').glob('*.webp'))]
# thumbnails for the Maps carousel (assets/maps/<id>.webp, rendered by tools/map_thumbs.py)
thumbs = {f.stem: 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode() for f in sorted((root / 'assets' / 'maps').glob('*.webp'))}
t = t.replace('<script>/*MAPTHUMBS*/</script>', '<script>window.PW_MAPTHUMBS=' + json.dumps(thumbs) + ';</script>')
# club flags and logos for one map each (assets/flags/*.webp; the Murderdome's start flag is the Dirtbag FPV logo)
flags = {f.stem: 'data:image/webp;base64,' + base64.b64encode(f.read_bytes()).decode() for f in sorted((root / 'assets' / 'flags').glob('*.webp'))}
t = t.replace('<script>/*MAPTHUMBS*/</script>', '').replace('window.PW_MAPTHUMBS=', 'window.PW_FLAGS=' + json.dumps(flags) + ';window.PW_MAPTHUMBS=', 1)
# official map layouts (maps/official/<id>.json, published from the Map Editor): applied for everyone (maps.js)
official = {}
for f in sorted((root / 'maps' / 'official').glob('*.json')) if (root / 'maps' / 'official').exists() else []:
    try: official[f.stem] = json.loads(f.read_text())
    except Exception: pass
# the real RaceGOW layouts (tracks/racegow/layouts.json -> RG.LAYOUTS in racegow.js); the flight lines stay in the repo for now
rgl = json.loads((root / 'tracks' / 'racegow' / 'layouts.json').read_text())
for L in rgl['layouts']: L.pop('guide', None)  # the flight lines are worked into tracks/racegow/lines.json (tools/rglines.js)
t = t.replace('<script>/*OFFICIAL*/</script>', '<script>window.PW_OFFICIAL=' + json.dumps(official) + ';window.PW_RG_LAYOUTS=' + json.dumps(rgl, separators=(',', ':')) + ';window.PW_RG_LINES=' + (root / 'tracks' / 'racegow' / 'lines.json').read_text().strip() + ';</script>')
t = t.replace('<script>/*ART*/</script>', '<script>window.PW_ART=' + json.dumps(art) + ';</script>')
# dist/index.html (the hosted game: openprowhooper.com, 2026-11-20): the pictures (graffiti, club flags, map thumbnails, ~1.3 MB
# of the 3.4 MB page) change rarely, so they go in their own files named by their content (data/<name>.<hash>.js); pilots'
# browsers keep them for a year (dist/_headers, read by Cloudflare) and only fetch the page itself again after an update.
# The standalone build keeps everything inline.
import hashlib
shutil.rmtree(out / 'data', ignore_errors=True); (out / 'data').mkdir()
ti = t.replace('/*HOSTED_OWNER_PREVIEW*/', (root / 'src' / 'owner-preview.js').read_text())
# Load models on demand on the web. Offline copies carry the same assets.
hat_urls, hat_data = {}, {}
hat_names = ('snap', 'safety', 'prop', 'dirt', 'heart', 'goose')
hat_files = [shop / 'millinery' / (name + ext) for name in hat_names for ext in ('.json', '.png')]
hat_files.append(shop / 'millinery' / 'goosefar.json')
hat_files.extend(root / 'assets' / p for p in ('flags/dirtbag.webp', 'graffiti/clappy.webp'))
for asset in hat_files:
    payload = asset.read_bytes()
    kind = {'.png':'image/png', '.webp':'image/webp', '.json':'application/json'}[asset.suffix]
    filename = f'hat-{asset.stem}.{hashlib.sha256(payload).hexdigest()[:10]}{asset.suffix}'
    (out / 'data' / filename).write_bytes(payload)
    hat_urls[asset.name] = './data/' + filename
    hat_data[asset.name] = 'data:' + kind + ';base64,' + base64.b64encode(payload).decode()
ti = ti.replace('null/*HAT_ASSETS*/', json.dumps(hat_urls))
t = t.replace('null/*HAT_ASSETS*/', json.dumps(hat_data))
ti = flight_lab_page(ti, lab_mode)
t = flight_lab_page(t, None)  # The standalone copy never includes the Lab client.
# Search and link unfurlers should see the metadata without executing the game.
from tools.site_metadata import publish
head_slot = '<title>Open Pro Whooper Project</title>'
assert ti.count(head_slot) == t.count(head_slot) == 1
ti = ti.replace(head_slot, publish(root, out))
t = t.replace(head_slot, head_slot + '\n<meta name="robots" content="noindex">')
# Keep winter scenery off the critical path for every other map. Both builds
# use the same binary layout, with a self-contained copy for offline pilots.
snow = root / 'assets' / 'moose-winter'
spec = json.loads((snow / 'scene.json').read_text())
payload = bytearray()
def append_asset(name):
    if not name:
        return None
    start = len(payload)
    payload.extend((snow / name).read_bytes())
    return [start, len(payload)]
spec['geometry'] = append_asset('geometry.gz')
spec['textures'] = [append_asset(name) for name in spec['textures']]
winter_file = 'moose.' + hashlib.sha256(payload).hexdigest()[:16] + '.bin'
(out / 'data' / winter_file).write_bytes(payload)
winter_js = (root / 'src' / 'moose-winter.js').read_text().replace('/*WINTER_SPEC*/ null', json.dumps(spec, separators=(',', ':')))
winter_slot = '/*MOOSE_WINTER*/'
assert ti.count(winter_slot) == t.count(winter_slot) == 1
ti = ti.replace(winter_slot, winter_js.replace('/*WINTER_BYTES*/ null', json.dumps('./data/' + winter_file)))
t = t.replace(winter_slot, winter_js.replace('/*WINTER_BYTES*/ null', json.dumps('data:application/octet-stream;base64,' + base64.b64encode(payload).decode())))
# Web builds import each Garage study separately. Keep offline builds self-contained.
inline, urls = [], {}
for name, symbol in [('matrix2','matrixStudy'), ('slrrrp','OPW_SLRRRP')]:
    source = (root / 'src' / (name + '.js')).read_text()
    module = source + '\nexport default ' + symbol + ';\n'
    fn = f'{name}.{hashlib.sha256(module.encode()).hexdigest()[:10]}.js'
    (out / 'data' / fn).write_text(module)
    urls[name] = './data/' + fn
    inline.append(name + ': (()=>{\n' + source + '\nreturn ' + symbol + '})()')
slot = '/*G_SLRRRP*/'
assert ti.count(slot) == 1
ti = ti.replace(slot, 'const garageStudies={}, studyURLs=' + json.dumps(urls) + ';\n')
t = t.replace(slot, 'const garageStudies={' + ','.join(inline) + '}, studyURLs={};\n')
for name, js in [('art', 'window.PW_ART=' + json.dumps(art) + ';'), ('pics', 'window.PW_FLAGS=' + json.dumps(flags) + ';window.PW_MAPTHUMBS=' + json.dumps(thumbs) + ';')]:
    block = '<script>' + js + '</script>'
    assert ti.count(block) == 1, name
    fn = f'{name}.{hashlib.sha256(js.encode()).hexdigest()[:10]}.js'
    (out / 'data' / fn).write_text(js)
    ti = ti.replace(block, f'<script src="data/{fn}"></script>')
(out / '_headers').write_text('''# Cloudflare Pages response headers (build.py). Content-named files never change: keep them a year.
/data/*
  Cache-Control: public, max-age=31536000, immutable
/three-r160.min.js
  Cache-Control: public, max-age=31536000, immutable
/music/*
  Cache-Control: public, max-age=2592000
# the page itself: always ask whether there is a newer one (a quick "not modified" when there is not)
/
  Cache-Control: no-cache
/index.html
  Cache-Control: no-cache
''')
(out / 'index.html').write_text(ti.replace('<!--THREE-->', CDN).replace('<script>/*TRACKS*/</script>', '<script>window.PW_TRACKS=' + json.dumps(tracks) + ';</script>'))
# The offline copy embeds the scenery and music and exceeds Pages' 25 MiB
# per-file limit. Keep generating it locally and on GitHub Pages.
offline = out / 'standalone.html'
cloudflare = _os.environ.get('CF_PAGES') == '1'
if cloudflare:
    offline.unlink(missing_ok=True)  # also handle a reused build directory
else:
    # standalone single-file build with the music embedded
    emb = [dict(x) for x in tracks]
    for x in emb:
        x['src'] = 'data:audio/mpeg;base64,' + base64.b64encode((out / x['src']).read_bytes()).decode()
        x['art'] = 'data:image/jpeg;base64,' + base64.b64encode((out / x['art']).read_bytes()).decode()
    (out / 'standalone.html').write_text(t.replace('<!--THREE-->', EMB).replace('<script>/*TRACKS*/</script>', '<script>window.PW_TRACKS=' + json.dumps(emb) + ';</script>'))
print('built', (out / 'index.html').stat().st_size // 1024, 'KB (+ data/', sum(f.stat().st_size for f in (out / 'data').iterdir()) // 1024, 'KB)')
if not cloudflare:
    print('standalone', offline.stat().st_size // 1024, 'KB')


# Lightweight companion viewer, independent of the WebGL game and pilot storage.
route_data = 'window.PW_RG_LAYOUTS=' + json.dumps(rgl) + ';window.PW_RG_LINES=' + (root/'tracks/racegow/lines.json').read_text() + ';'
route_sources = [route_data] + [(root/'src'/f).read_text() for f in ('tricks.js','sim.js','racegow.js')]
route_page = (root/'tools/routes.html').read_text().replace('/*CSS*/',(root/'src/rgroute.css').read_text()).replace('/*ROUTE*/',(root/'src/rgroute.js').read_text())
(out/'routes.html').write_text(route_page.replace('<!--DATA-->', ''.join('<script>'+s.replace('</script','<\\/script')+'</script>' for s in route_sources)))

if cloudflare:
    oversized = [str(f.relative_to(out)) for f in out.rglob('*')
                 if f.is_file() and f.stat().st_size > 25 * 1024 * 1024]
    if oversized:
        raise SystemExit('Cloudflare Pages asset over 25 MiB: ' + ', '.join(oversized))
