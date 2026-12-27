# Renders a thumbnail of every map for the desk and pause menu in assets/maps/<id>.webp.
# Needs a built dist/standalone.html, Playwright and Chrome:  python3 build.py && python3 tools/map_thumbs.py && python3 build.py
# Each map's view (camera position and look-at point) is set below; add one when a map is added.
# Pass --extra to also save the check shots listed in EXTRA (full size, into /tmp/map_shots/).
import asyncio, io, pathlib, sys
from playwright.async_api import async_playwright
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
# The main menu draws the loaded map from the same angles: keep DESK_VIEWS in src/menuhome.js the same. Its side panel covers the
# left 30 % of the picture and the title the lower half, so what matters belongs in the upper right.
VIEWS = {
    'frequency': ([-29, 17, 29], [-1, 8.5, -10]),
    'school':     ([22, 16, 40], [-4, 2, 2]),
    'clappy': ([-9, 8, 13], [2.2, 3.2, -6]),
    'warehouse':  ([-27, 9, 17], [6, 3, -6]),
    'tcwarehouse': ([-3, 3.4, -15.5], [5, 1.8, -32]),
    'tcreal': ([6.6, 3.2, -1.3], [-9.9, 1.4, -18.5]),
    'playground': ([14, 9, 16], [-6, 1.5, -2]),
    'moose': ([-41, 3.6, 8.8], [-34.6, 0.2, -4]),
    'haunt': ([38, 13, 46], [42, 4, 12]),
    'house': ([34, 9, 8.5], [7, 3.6, 27]),
    'ship':       ([-52, 17, -34], [4, 9, 2]),
    'murderdome': ([6, 4.2, 42], [-4, 3.6, 6]),
    'mainframe':  ([30, 30, 64], [0, 22, -10]),   # the core and the packet spiral from over the plaza (cyberspace layout, 2026-12-13)
    'slackvegan': ([-34, 9, 15], [20, 9, 8]),
    'edge': ([46, 30, 58], [-1, 5, -14]),   # The Edge from over the sea, the tower and the coaster's helix in front (2026-12-15)
    'impossible': ([7, 8.6, 11], [-2, 13, -12]),   # the Grand Atrium from the floor's south side, the Gyre and the north portal (2026-12-14)   # down the avenue beside the El, the Spine Tower at the end (2026-11-28)
}
EXTRA = {
    'sv-start':  ('slackvegan', [-42.5, 1.6, 6], [-20, 3, 7]),
    'sv-shops':  ('slackvegan', [2, 1.7, 10.5], [12, 1.4, 16]),
    'sv-cat':    ('slackvegan', [16.7, 0.6, 14.4], [16.7, 0.4, 16.2]),
    'sv-fire':   ('slackvegan', [18, 6, 22], [26, 10, 29]),
    'sv-tower':  ('slackvegan', [24, 20, 4], [35, 24, 29]),
    'sv-lobbyA': ('slackvegan', [28, 21.5, 23], [38, 21, 32]),
    'sv-spine':  ('slackvegan', [35, 46, 29.1], [35, 10, 29]),
    'sv-el':     ('slackvegan', [30, 3, 6], [-10, 5, 6]),
    'sv-roof':   ('slackvegan', [-6, 21, -1], [-20, 17, -12]),
    'sv-finish': ('slackvegan', [-30, 4, 8], [-40, 4.5, 5]),
    'sv-spine2':  ('slackvegan', [33, 30, 27], [37, 20, 31]),
    'sv-high':   ('slackvegan', [10, 70, 80], [5, 0, 5]),
    'md-high':     ('murderdome', [0, 40, 60], [0, 0, 0]),
    'md-lights':   ('murderdome', [-14, 3, -20], [8, 9, 30]),
    'md-lights2':  ('murderdome', [0, 2, 30], [10, 12, 42]),
    'md-start':    ('murderdome', [-9, 1.6, 33], [6, 1.2, 33]),
    'md-canyon':   ('murderdome', [24, 1.5, 27], [24, 1.2, 10]),
    'md-rig':      ('murderdome', [26, 3, -21], [8, 1.5, -24]),
    'md-lounge':   ('murderdome', [2, 2.5, -24], [-12, 0.8, -32]),
    'md-bowl':     ('murderdome', [12, 4, 16], [0, 2.5, 0]),
    'md-maze':     ('murderdome', [-25, 6, -16], [-33, 0.5, 2]),
    'md-pit':      ('murderdome', [-21, 1.4, 22], [-29, 1.2, 21]),
    'md-finish':   ('murderdome', [-28, 1.4, 33], [-8, 2, 33]),
    'ship-side':    ('ship', [0, 8, 70], [0, 5, 0]),
    'ship-bow':     ('ship', [70, 10, 30], [42, 4, 0]),
    'ship-casino':  ('ship', [-4, 8.5, 6], [3, 6, 0]),
    'ship-atrium':  ('ship', [9, 11.2, 7], [-3, 12, -2]),
    'ship-grid':    ('ship', [2, 8, 3], [2, 15, 0]),
    'ship-rail':    ('ship', [36, 9.5, 4], [47, 6.5, 0]),
    'ship-roof':    ('ship', [-34, 21, 12], [-10, 17.5, -2]),
    'clappy-underpass': ('clappy', [18.5, 1.6, 6], [18, 2.6, -6]),
    'haunt-a':      ('haunt', [21.5, 1.6, 9], [21, 1.6, -1]),        # the owner's screenshot: the primary structure from the south
    'haunt-ase':    ('haunt', [28.5, 1.7, 5], [21.5, 1.5, -2]),
    'haunt-an':     ('haunt', [20.5, 1.8, -8.8], [20.5, 1.5, -2]),
    'haunt-ane':    ('haunt', [28, 1.8, -8.2], [21.5, 1.6, -3]),
    'haunt-anw':    ('haunt', [11.6, 1.6, -8.4], [17, 1.3, -2]),
    'haunt-aw':     ('haunt', [7.5, 1.7, 8], [15, 1.5, -1]),
    'haunt-sw':     ('haunt', [11, 1.7, 10], [-2, 1.5, 3.6]),
    'haunt-b':      ('haunt', [-10.5, 1.7, 2.5], [-20.8, 1.3, 6]),
    'haunt-bs':     ('haunt', [-18.5, 1.7, 11.8], [-20.5, 1.2, 5]),
    'haunt-bn':     ('haunt', [-17.5, 1.6, -0.6], [-20.5, 1.2, 6]),
    'haunt-bw':     ('haunt', [-24.6, 1.7, 11.5], [-16, 1.2, 7]),
    'haunt-ring':   ('haunt', [20.5, 7.5, -12.5], [24.0, 1.4, -4.6]),        # the Pink Ring and the bar fence's east leg, from above the forest side
    'haunt-mural':  ('haunt', [13, 1.9, 9.5], [14.4, 1.6, 18.4]),          # the school's back wall: the pieces, the neon
    'haunt-portable': ('haunt', [38, 1.8, 9.5], [38.8, 1.8, 4.6]),         # the portable's south face: HeyHey and toasty.fpv
    'haunt-lights':  ('haunt', [-17.5, 2.6, 9.5], [-20.6, 2.6, 4.2]),         # the teal tower and its string lights
    'haunt-photo':  ('haunt', [-33, 2.2, 20], [-2, 1.5, 3]),            # about where the Street View photo was taken (the school's car park)
    'haunt-top':    ('haunt', [17, 19, -1.6], [17.6, 0, -1.5]),      # down on the ring and the pink bar wall, east up (the owner's FPV frame)
    'haunt-plan':   ('haunt', [2, 60, 1.6], [2, 0, 1.5]),             # straight down, the forest side up: beside the satellite view
    'clappy-plaque': ('clappy', [15.6, 5.75, -2.6], [13.95, 5.6, -4.12]),    # RodFPV's plaque on the footbridge (2026-12-01)
    'haunt-park':   ('haunt', [40, 9, 30], [70, 8, 18]),                # Hauntland from the gate side: the coaster, the wheel, the drop tower
    'haunt-coaster': ('haunt', [96, 26, 60], [66, 8, 18]),              # the Splinter from the south-east, high
    'haunt-lift':   ('haunt', [57, 2, 44], [54, 14, 8]),                # up the lift hill from the station
    'haunt-wheel':  ('haunt', [62, 3, 12], [71.5, 9, 8]),               # the Ferris wheel and the carousel's side of the park
    'haunt-carousel': ('haunt', [36, 3, 52], [43, 2, 45]),
    'haunt-skate':  ('haunt', [-8, 14, 38], [-8, 0, 66]),               # the skate park from above the school yard
    'haunt-bowl':   ('haunt', [-18, 4, 58], [-27, 0.5, 63]),
    'haunt-street': ('haunt', [0, 2.2, 64], [14, 1.2, 68]),
    'haunt-shade':  ('haunt', [-4, 3.5, 60], [11, 6, 68]),              # the two-storey shade frame and the stacked full pipes
    'haunt-pipes':  ('haunt', [-27, 3, 66], [-27, 5, 79]),
    'haunt-sky':    ('haunt', [0, 4, 20], [-60, 40, 70]),               # the cloud deck, the moon and Mt Begbie in a window
    'haunt-lamps':  ('haunt', [-30, 3, 14], [10, 2, 18]),
    'haunt-high':   ('haunt', [7, 30, 30], [7, 0, -2]),
    'haunt-wide':   ('haunt', [24, 26, 42], [-14, 0, -4]),          # the whole bed from over the school (the 1.5x scale-up, 2026-12-16)
    'haunt-eye':    ('haunt', [22, 1.7, 15.5], [17, 2.2, -2]),        # the primary structure from the yard at eye height
    'tc-hall': ('tcwarehouse', [10, 4.5, -2], [-15, 2, -28]),
    'tc-doorway': ('tcwarehouse', [-25.8, 1.6, 9.3], [-21, 1.4, 10.7]),
    'tc-doorway2': ('tcwarehouse', [-26.5, 2.0, 4.5], [-22, 1.4, 12]),
    'tc-aisle': ('tcwarehouse', [-21.8, 1.5, 1.8], [-21.9, 1.2, 11]),
    'tc-rackcorner': ('tcwarehouse', [-27.5, 5.2, 5.0], [-22, 1.0, 9]),
    'tc-desk': ('tcwarehouse', [23.5, 2.2, 7.5], [28.5, 0.6, 3.5]),
    'tc-beams': ('tcwarehouse', [0, 2.5, 3], [-6, 6.4, -20]),
    'tc-forklift': ('tcwarehouse', [-13, 1.6, -28], [-17.2, 1, -34.2]),
    'tc-wooden': ('tcwarehouse', [3, 1.4, -16.4], [3, 1.8, -11.5]),
    'tc-saw': ('tcwarehouse', [17, 1.8, -8], [25, 1.2, -30]),
    'tc-rink': ('tcwarehouse', [-2, 3, -15], [6, 0.5, -30]),
    'tc-lobby': ('tcwarehouse', [24, 1.6, 9], [29, 1.0, 1.5]),
    'tc-office': ('tcwarehouse', [-18, 1.6, 15], [10, 1.2, 15]),
    'tc-cubes': ('tcwarehouse', [24, 1.5, 1], [27, 1.5, 6]),
    'tc-penalty': ('tcwarehouse', [-12, 1.8, 15.2], [-12, 0.7, 22]),
    'tc-cabin': ('tcwarehouse', [-6, 1.8, 15.2], [-6, 0.8, 22]),
    'tc-sugar': ('tcwarehouse', [0, 1.8, 15.2], [0, 0.8, 22]),
    'tc-curl': ('tcwarehouse', [6, 1.9, 15.2], [6, 0.6, 22]),
    'tc-transom': ('tcwarehouse', [-17, 2.0, 15], [5, 2.4, 16.5]),
    'tc-paint': ('tcwarehouse', [17, 1.6, -7], [30, 1.2, -7]),
    'tc-snow': ('tcwarehouse', [-19, 2, -48], [-19, 1, -40]),
    'tc-booth': ('tcwarehouse', [-20, 1.6, -13.5], [-28, 1.2, -13.5]),
    'tc-bay': ('tcwarehouse', [-24, 2.6, 6.5], [-27, 0.6, 19]),
    'tc-showroom': ('tcwarehouse', [23, 1.6, 13], [31, 1.2, 17]),
    'tc-print': ('tcwarehouse', [16, 1.6, 1], [21, 1, 6]),
    'tc-top': ('tcwarehouse', [-8, 7.2, -16.4], [-8, 0, -16.5]),
    # TC Warehouse (real size): the same views at 0.66 of the plan, eye height kept
    'tcr-hall': ('tcreal', [6.6, 3.2, -1.3], [-9.9, 1.4, -18.5]),
    'tcr-rink': ('tcreal', [-1.3, 2.4, -9.9], [4, 0.5, -19.8]),
    'tcr-saw': ('tcreal', [11.2, 1.8, -5.3], [16.5, 1.2, -19.8]),
    'tcr-doorway2': ('tcreal', [-17.5, 2.0, 3.0], [-14.5, 1.4, 7.9]),
    'tcr-office': ('tcreal', [-11.9, 1.6, 9.9], [6.6, 1.2, 9.9]),
    'tcr-dip': ('tcreal', [3, 2.2, -2], [7.5, 2.5, 6.3]),
    'tcr-booth': ('tcreal', [-13.2, 1.6, -8.9], [-18.5, 1.2, -8.9]),
    'tcr-top': ('tcreal', [-5.3, 5.0, -10.8], [-5.3, 0, -10.9]),
    'moose-c1':     ('moose', [45, 1.6, -21], [-20, 4, -21]),     # the owner's corner photos (2026-11-19): NE, along Arrow Dr
    'moose-c2':     ('moose', [43, 1.3, 23], [32, 1.5, 12]),    # SE, over the tires
    'moose-c3':     ('moose', [-45.5, 1.6, -23.5], [-34, 1.6, -10]),  # NW, the sign and the double birch
    'moose-c4':     ('moose', [-45, 1.6, 22.5], [-30, 2, 0]),      # SW, toward the playground
    'moose-house':  ('moose', [2, 5, -30], [2, 3, -42]),
    'moose-signc':  ('moose', [-41, 1.8, -18.5], [-41, 1.8, -21.5]),
    'moose-mtn':    ('moose', [-40, 4, 20], [-140, 60, 160]),
    'moose-play':   ('moose', [-27, 2.2, 7], [-33, 1.2, 2]),
    #'clappy-stairs': ('clappy', [3, 4, 3.5], [11, 3, -3.5]),
    #'clappy-beams':  ('clappy', [3, 2.2, 13], [0, 0.8, 9.5]),
    #'clappy-tower':  ('clappy', [-1, 4, -1], [-6, 2.5, -5]),
    #'clappy-shops':  ('clappy', [-6, 9, 13], [-4, 5, 34]),
    'clappy-plaza':  ('clappy', [-14, 3, 14], [4, 2, -4]),
    'clappy-street': ('clappy', [-22, 2, -16], [10, 3, -18]),
    'clappy-shops':  ('clappy', [0, 1.8, -20], [0, 5, -34]),
    'clappy-high':   ('clappy', [20, 16, 20], [-4, 0, -4]),
    'clappy-fountain': ('clappy', [5, 2.6, 7], [0, 1.2, 0]),
    'clappy-busstop':  ('clappy', [6, 1.6, -18], [11.5, 1.4, -22.9]),
    'clappy-bridge':   ('clappy', [6, 3.5, 4.5], [19, 7.5, -3]),
    'clappy-bridge-deck': ('clappy', [11.2, 6.6, -2.6], [24, 7, -3.2]),
    'clappy-skywalk':  ('clappy', [25, 6.6, -3], [52, 6.4, -3]),
    'clappy-skywalk-under': ('clappy', [25, 2.5, -3], [40, 5.2, -3]),
    'clappy-lane':     ('clappy', [46, 2.2, 22], [46, 6, -6]),
    'clappy-quad':     ('clappy', [92, 4, 16], [60, 6, -4]),
    'clappy-spiral':   ('clappy', [78, 3, -18], [87, 9, -28]),
    'clappy-towers':   ('clappy', [64, 13, 46], [88, 7, -6]),
    'clappy-flag':     ('clappy', [80.5, 9.6, 8], [85, 10, 3]),
    'clappy-pagoda':   ('clappy', [86, 17, -8], [63, 15, -31]),
    'clappy-crane':    ('clappy', [-34, 16, 6], [8, 24, -40]),
    'clappy-crane-site': ('clappy', [30, 9, -40], [2, 6, -55]),
    'clappy-crane-top': ('clappy', [22, 44, -70], [8, 36, -40]),
    'clappy-crane-load': ('clappy', [4, 5, -8], [13, 14, -22]),
    'clappy-crane-up': ('clappy', [9, 1.5, -49], [6.5, 30, -52]),
    'clappy-pagoda-in': ('clappy', [56.5, 11, -31], [70, 15, -31]),
    'clappy-twister':  ('clappy', [-18, 3, -4], [-6, 2.5, -6]),
    'clappy-truss':    ('clappy', [94, 1.8, -24], [94, 2.2, 10]),
    'clappy-truss-side': ('clappy', [80, 6, 2], [94, 3, -4]),
    'clappy-campus-high': ('clappy', [100, 30, 45], [55, 0, -5]),
    'clappy-sky':      ('clappy', [0, 30, 30], [-30, 60, -120]),
    'clappy-cornerNE': ('clappy', [4, 2.2, -4], [12, 2.5, -12]),
    'clappy-cornerSW': ('clappy', [-17, 2.5, 17], [-10, 2.2, 10]),
    'clappy-far':      ('clappy', [-60, 14, 50], [0, 2, 0]),
    'clappy-corner-roofs': ('clappy', [-12, 14, -12], [-32, 6, -32]),
    'clappy-awnings':  ('clappy', [-14, 2.2, -19], [-4, 2.6, -24]),
    'wh-in':     ('warehouse', [-25, 5, 14], [10, 3, -8]),
    'wh-belt':   ('warehouse', [3, 3.2, 17.5], [16, 1, 10]),
    'wh-mezz':   ('warehouse', [8, 7.5, -8], [18, 4, -19]),
    'wh-under':  ('warehouse', [2.5, 1.8, -13], [16, 1.2, -19.5]),
    'wh-east':   ('warehouse', [10, 5, 3], [27, 2, 9]),
    'wh-racks':  ('warehouse', [-3, 4, -11.5], [-25, 3, -9]),
    'wh-yard':   ('warehouse', [-4, 7, 44], [8, 1.5, 24]),
    'wh-top':    ('warehouse', [0, 11, 19], [0, 5, -10]),
    'mf-hero':   ('mainframe', [30, 30, 64], [0, 22, -10]),
    'mf-spawn':  ('mainframe', [0, 14.6, 46], [0, 18, 0]),
    'mf-city':   ('mainframe', [30, 16, -10], [76, 14, -2]),
    'mf-fire':   ('mainframe', [10, 14, -40], [-10, 14, -72]),
    'mf-fractal':('mainframe', [-30, 26, 14], [-66, 20, -10]),
    'mf-under':  ('mainframe', [0, 5, 34], [-10, 4, 70]),
    'mf-high':   ('mainframe', [70, 90, 110], [0, 10, -5]),
    'mf-ram':    ('mainframe', [-8, 14, -30], [-31, 8, -51]),
    'mf-gpu':    ('mainframe', [50, 8, 30], [72, 14, 62]),
    'mf-psu':    ('mainframe', [46, 6, 96], [75, 6, 77]),
    'mf-caps':   ('mainframe', [-40, 20, 100], [-76, 12, 72]),
    'mf-cmos':   ('mainframe', [6, 30, -24], [22, 24, -52]),
    'mf-holo':   ('mainframe', [0, 22, 30], [0, 30, 58]),
    'mf-stream': ('mainframe', [2, 17, 40], [-50, 17, 34]),   # the Data Stream from the plaza: relay gates and the trail (2026-12-13)
    'mf-stream2':('mainframe', [-66, 33, 26], [-66, 31, -32]),
    'mf-stream3':('mainframe', [34, 15, -50], [30, 10, 30]),
    'edge-wide':    ('edge', [46, 30, 58], [5, 6, -14]),
    'edge-sea':     ('edge', [-30, 14, 60], [0, 9, 0]),
    'edge-top':     ('edge', [0, 150, 8], [0, 0, 0]),
    'edge-yard':    ('edge', [-14, 10.5, -1], [0, 13, -24]),
    'edge-plant':   ('edge', [-2.2, 13.2, -26], [-2.2, 30, -27.5]),
    'edge-lanes':   ('edge', [-50, 9.2, 8.5], [-50, 9.4, -12]),
    'edge-lobby':   ('edge', [-25, 9.5, 9], [-36, 14, -2]),
    'edge-ravine':  ('edge', [24, 3.2, 20], [24, 5, -20]),
    'edge-drop':    ('edge', [57, 25, -14], [32, 8, -6]),
    'edge-helix':   ('edge', [30, 6, 48], [46, 8, 38]),
    'edge-tower':   ('edge', [-8, 13, 40], [10, 22, 24]),
    'edge-gallery': ('edge', [12, 13.5, -20.5], [12, 19, 10]),
    'edge-park':    ('edge', [30, 9, -36], [50, 8, 10]),
    'ip-atrium': ('impossible', [0, 5.6, 11.5], [0, 14, -6]),
    'ip-gyre':   ('impossible', [0, 13.6, 6.5], [0, 18.3, 0]),
    'ip-portal': ('impossible', [0, 6, 6], [0, 7, -30]),
    'ip-foundry':('impossible', [-2, 10, -18], [6, 6, -42]),
    'ip-crucible':('impossible', [-3, 8, -27], [-11, 8, -36]),
    'ip-conveyor':('impossible', [8, 8, -24], [17, 5, -33]),
    'ip-machine':('impossible', [18, 8, 2], [36, 7, -3]),
    'ip-over':   ('impossible', [-18, 8, 4], [-34, 8, 0]),
    'ip-house':  ('impossible', [-8, 10, 18], [-24, 7, 37]),
    'ip-toys':   ('impossible', [8, 8, 18], [26, 5, 35]),
    'ip-under':  ('impossible', [0, 1.6, -14], [0, 1.6, -35]),
    'ip-pump':   ('impossible', [-18.5, 1.8, -34], [-25, 1.6, -42]),
    'ip-high':   ('impossible', [70, 70, 70], [0, 5, 0]),
}

async def shot(b, mid, view, size):
    pg = await b.new_page(viewport={'width': 1280, 'height': 720})
    async def route(r):
        u = r.request.url
        await (r.continue_() if u.startswith(('file:', 'data:', 'blob:')) else r.abort())
    await pg.route('**/*', route)
    await pg.add_init_script(f"localStorage.setItem('pw.map', JSON.stringify({mid!r})); localStorage.setItem('pw.pilotName', '\"thumbs\"'); localStorage.setItem('pw.screenFx', 'false'); localStorage.setItem('pw.mapLights', '\"full\"'); window.__pwView = {{ p: {view[0]}, l: {view[1]} }};")
    await pg.goto((ROOT / 'dist' / 'standalone.html').as_uri())
    await pg.wait_for_timeout(9000)
    await pg.evaluate('window.PW_MAPTHUMBS = {}')   # Infinite Frequency's menu shows its saved picture: draw the map instead
    await pg.add_style_tag(content='body > :not(#view) { display: none !important; }')
    await pg.wait_for_timeout(800)
    png = await pg.screenshot()
    await pg.close()
    im = Image.open(io.BytesIO(png)).convert('RGB')
    return im.resize(size, Image.LANCZOS) if size else im

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        if '--extra' in sys.argv:
            out = pathlib.Path('/tmp/map_shots'); out.mkdir(exist_ok=True)
            only = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--only=')), '')
            for name, (mid, *view) in EXTRA.items():
                if only and not any(name.startswith(o) for o in only.split(',')): continue
                (await shot(b, mid, view, None)).save(out / (name + '.png')); print('shot', name)
        if '--no-thumbs' not in sys.argv:
            d = ROOT / 'assets' / 'maps'; d.mkdir(parents=True, exist_ok=True)
            one = next((a.split('=', 1)[1] for a in sys.argv if a.startswith('--map=')), '')   # --map=<id>: only that map's thumbnail
            for mid, view in VIEWS.items():
                if one and mid != one: continue
                public = mid in {'moose', 'clappy', 'tcwarehouse', 'house', 'haunt', 'murderdome', 'edge', 'frequency'}
                size = (1152, 648) if public else (480, 270)
                (await shot(b, mid, view, size)).save(d / (mid + '.webp'), quality=81 if public else 78)
                print('thumb', mid)
        await b.close()

asyncio.run(main())
