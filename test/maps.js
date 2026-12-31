// Every game map: it builds, the Surveyor finds things to trick on, the spawn is clear, and the bot's obstacle tricks
// are called on each map's own over/unders. node test/maps.js
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers;
let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
const OBJS = { frequency: ['Saturn ring 12.9 / 0', 'Port wing', 'Kuiper ridge 1'], edge: ['Yard Gantry', 'Footbridge', 'Masking Unit', 'Coaster Track'], school: ['Test Bar 2.2 m', 'Hall Beam'], playground: ['Test Bar 1.6 m', 'Swing Set', 'Power Lines'], clappy: ['Clappy Bars', 'Footbridge', 'Alley Walkway', 'Overhead Wires'], moose: ['Swing Set', 'Climbing Bars', 'Power Lines'], warehouse: ['Rack Beam', 'Catwalk', 'Crane Bridge'], tcwarehouse: ['Dust Trunk', 'Dust Duct', 'Rack Beam', 'Assembly Bench', 'Boardroom Table'], tcreal: ['Dust Trunk', 'Rack Beam', 'Scoreboard', 'Barani Door'], ship: ['Sawhorse Barricade', 'Lifeboat', 'Crime Scene Tape'], slackvegan: ['Bakery Low Gate', 'Water Tower', 'Laundry Line'], murderdome: ['Blood Oath Gantry', 'Witness Me Finish', 'Chain Gate 1', 'Ring Truss', 'Dome Rib'], house: ['Couch', 'Coffee Table', 'Bed', 'Desk'], impossible: ['Crane Bridge', 'Portal Beam', 'East-West Bridge', 'Lower Gallery', 'Ladle', 'Chair Leg Casting', 'The Gyre', 'Piston Crosshead', 'Old Tree Limb', 'Kitchen Table', 'Pergola Beam'], mainframe: ['Skybridge', 'Heatsink', 'Fractal Cube Beam South', 'Torus Gate', 'Packet Highway East', 'Plaza Edge North', 'RAM Stick 2', 'Graphics Card', 'Ribbon Cable', 'Data Cable City', 'Data Cable West'] };
for (const id of Object.keys(S.MAPS)) {
  const w = S.MAPS[id].build(), sv = w.survey || {};
  if (S.MAPS[id].blank) check(`${id}: a blank base (hidden, nothing to trick on yet)`, S.MAPS[id].hidden === true && w.objs.length > 0 && !sv.overUnders, JSON.stringify(sv));   /* the Empty Lot (2026-12-13) */
  else check(`${id}: builds with things to trick on`, w.objs.length > 50 && sv.overUnders > 20 && sv.poles > 5 && sv.gaps > 5, JSON.stringify(sv));
  const sp = w.spawn.pos, near = w.prims.filter(p => p.aabb && sp.x > p.aabb.min.x - 0.4 && sp.x < p.aabb.max.x + 0.4 && sp.z > p.aabb.min.z - 0.4 && sp.z < p.aabb.max.z + 0.4 && p.aabb.max.y > sp.y + 0.02 && p.aabb.min.y < sp.y + 2.5);   /* from the spawn's own height (the ship's starts on its pier) */
  check(`${id}: the spawn is clear`, near.length === 0, near.map(p => (w.objs.find(o => o.id === p.owner) || {}).name).join(', '));
  let got = 0, tot = 0; const miss = [];
  for (const obj of OBJS[id] || []) for (const name of ['Powerloop', 'Matty Flip']) for (const seed of [11, 23]) {
    let m; try { m = MV.make(name, w, seed, { object: obj }); } catch (e) { miss.push(`${name}@${obj}: ${e.message}`); tot++; continue; }
    tot++; const calls = MV.detect(m, w, 30).map(e => e.name); if (calls.includes(name)) got++; else miss.push(`${name}@${obj} -> ${calls.join(',') || 'nothing'}`); }
  check(`${id}: the bot's obstacle tricks are called on the map's own objects`, got >= tot - 1, `${got}/${tot}${miss.length ? ' · ' + miss.slice(0, 3).join(' · ') : ''}`);
}
// Mainframe: The Machine (bob, 2026-12-13): owner-only; fans and the core's rings are drawn turning, never moving colliders
{ const M = S.MAPS.mainframe, w = M.build();
  check('mainframe: hidden from every menu (bob, 2026-12-15)', M.hidden === true && !M.owner, '');
  check('mainframe: holograms are listed for the look only', w.holoCores.length >= 6 && w.holoRings.length >= 4 && w.holoChips.length >= 4 && !w.objs.some(o => /holo/i.test(o.name)), '');
  check('mainframe: the Data Stream has 15 relay gates in a lap', w.objs.filter(o => /^Through Relay Gate \d+$/.test(o.name) && o.gap).length === 15, '');
  check('mainframe: fans and core rings are drawn only (listed for the look, colliders fixed)', w.fans.length >= 8 && w.coreRings.length === 3 && w.theme === 'machine', `${w.fans.length} fans`);
  for (const [nm, label] of [['Through Packet Gate 1', 'Through Packet Gate'], ['Through the Firewall Slot', 'Through the Firewall Slot'], ['Under the Floating Block', 'Under the Floating Block'], ['Down the Via West', 'Down the Via'], ['Through the Heatsink', 'Through the Heatsink'], ['Through the Inner Cube', 'Through the Inner Cube'], ['Through the Memory Bank', 'Through the Memory Bank'], ['Through the Power Supply', 'Through the Power Supply'], ['Under the Ribbon Cable', 'Under the Ribbon Cable'], ['Through Relay Gate 1', 'Through Relay Gate'], ['Through Relay Gate 11', 'Through Relay Gate']]) { const g = w.objs.find(o => o.name === nm && o.gap); check(`mainframe: the ${nm} is a gap`, !!g && S.gapLabel(g.name, g.low).startsWith(label), g ? S.gapLabel(g.name, g.low) : 'no gap'); } }
// The Impossible Playground (bob, 2026-12-14): owner-only; compact ("way too big for any meaningful freestyle"): ~100 m, all seven parts; its secrets are real gaps
{ const M = S.MAPS.impossible, w = M.build();
  check('impossible: hidden from every menu (bob, 2026-12-15)', M.hidden === true && !M.owner && w.theme === 'facility', '');
  check('impossible: the conveyors move (belts with their surfaces)', w.belts.length === 3 && w.prims.filter(p => p.surf && p.surf.belt).length === 3, '');
  check('impossible: lamps within the budget', w.objs.filter(o => o.light).length <= 20, String(w.objs.filter(o => o.light).length));
  for (const nm of ['Through the Gyre', 'Through the Inner Gyre', 'Out the Oculus', 'Through the Crucible Tap Hole', 'Out of the Crucible', 'Down the Slag Chute', 'Down the Maintenance Shaft', 'Through the Seized Impeller', 'Through the Scaffold Hatch', 'Under the Conveyor', 'Through the Drive Gear', 'Through the Flywheel', 'Up into the Machine', 'Up through the Roots', 'Under the Root Arch', 'Toe-Kick Tunnel', 'Into the Cupboard', 'Through the Loop', 'Through the Toy Garage']) check(`impossible: ${nm} is a gap`, w.objs.some(o => o.name === nm && o.gap), '');
  { const b = w.bounds; check('impossible: compact (no more than 125 m either way with the margin)', b.x[1] - b.x[0] <= 125 && b.z[1] - b.z[0] <= 125, JSON.stringify(b)); }
  for (const nm of ['Crane Column', 'Undercroft Column', 'Hoist Rope']) check(`impossible: the ${nm} is a pole`, w.objs.some(o => o.name === nm && o.kind === 'pole'), ''); }
// one move is one obstacle trick: a Matty over the sakura tree in front of Clappy's shops also passes the shop's awning, window
// and trim, and used to be called three times (bot run, 2026-11-18)
{ const w = S.MAPS.clappy.build(); for (const [name, seed] of [['Matty Flip', 7], ['Matty 360', 7]]) { const calls = MV.detect(MV.make(name, w, seed, { object: 'Sakura Tree' }), w, 20).map(e => e.name);
  check(`clappy: one ${name} over the sakura by the shops is one call`, calls.length === 1 && calls[0] === name, calls.join(', ')); } }
// Clappy's visual pass (2026-11-27): the new things carry their helpers, flown and logged like the old ones
{ const w = S.MAPS.clappy.build();
  for (const obj of ['Fountain Bowl', 'Street Tree', 'Bus Shelter Roof', 'Parked Car', 'Footbridge Portal', 'Footbridge Tower Beam', 'Footbridge', 'Skywalk', 'Campus Bridge', 'Campus Bridge Tower Beam', 'Bell Tower Roof', 'Truss Frame', 'Campus Truss', 'Quad Tree', 'Campus Arch', 'Pagoda Eave', 'Pagoda Upper Eave', 'Pagoda Roof', 'Pagoda Rail', 'Crane Jib', 'Crane Counter-jib', 'Crane Load', 'Steel Beam', 'Site Deck']) { const calls = MV.detect(MV.make('Powerloop', w, 11, { object: obj }), w, 30).map(e => e.name); check(`clappy: a Powerloop on the ${obj}`, calls.includes('Powerloop'), calls.join(', ')); }
  for (const nm of ['Campus Hall', 'Lecture Hall', 'Library']) check(`clappy: ${nm} is a building (wall tricks, dives, perches)`, w.objs.some(o => o.name === nm && o.kind === 'building' && o.wallNormal && o.tall > 6), '');
  check('clappy: the map reaches the campus (edge past x 110)', w.edges.x[1] > 110, String(w.edges.x[1].toFixed(1)));
  for (const nm of ['Fountain Column', 'Street Tree', 'Bus Stop Sign', 'Footbridge Mast', 'Campus Bridge Mast', 'Quad Tree', 'Campus Flagpole', 'Campus Lamp', 'Pagoda Post', 'Trippy Training Tower North', 'Trippy Training Tower South']) check(`clappy: the ${nm} is a pole`, w.objs.some(o => o.name === nm && o.kind === 'pole'), '');
  const flyThrough = g => { const det = new S.TrickDetector(w), d = Object.create(S.Drone.prototype), v3 = S.v3, dt = 0.002; Object.assign(d, { armed: true, crashed: false, contactThisStep: false, w: v3() });
    const n0 = S.norm(g.gap.n), face = S.qaxis(v3(0, 1, 0), Math.atan2(n0.x, n0.z)); for (let t = 0; t < 2; t += dt) { d.pos = S.add(g.gap.c, S.mul(n0, -2 + t * 2)); d.vel = S.mul(n0, 2); d.q = face; det.update(d, dt); det.drain(); }
    return det.crossLog.some(c => c.kind === 'G' && c.obj === g.id); };
  for (const nm of ['Bus Shelter', 'Parked Car', 'Bench', 'Footbridge Portal West', 'Footbridge Tower', 'Campus Bridge Portal West', 'Campus Bridge Tower', 'Campus Breezeway', 'Campus Arcade', 'Campus Passage', 'Bell Tower', 'Truss Frame opening', 'Pagoda Window', 'Pagoda Upper Window', 'Pagoda Well', 'Campus Arch opening']) { const g = w.objs.find(o => o.name === nm && o.gap && (nm !== 'Parked Car' && nm !== 'Bench' || o.low)); check(`clappy: flown through the ${nm} gap: a gap pass`, !!g && flyThrough(g), g ? S.gapLabel(g.name, g.low) : 'no gap'); } }
// Koolaid School Haunt's Hauntland and skate park (2026-11-30): the new things carry their helpers, and their gaps have place names
{ const w = S.MAPS.haunt.build();
  for (const obj of ['Coaster Track', 'Coaster Station Roof', 'Coaster Tunnel Roof', 'Hauntland Gate', 'Carousel Canopy', 'Ferris Wheel', 'Vert Deck', 'Shade Beam', 'Upper Shade Beam', 'Bowl Beam', 'Stair Handrail', 'Plaza Rail']) { const calls = MV.detect(MV.make('Powerloop', w, 11, { object: obj }), w, 30).map(e => e.name); check(`haunt: a Powerloop on the ${obj}`, calls.includes('Powerloop'), calls.join(', ')); }
  for (const nm of ['Drop Tower', 'Carousel Pole', 'Station Post', 'Shade Post', 'Skate Light', 'Street Lamp']) check(`haunt: the ${nm} is a pole`, w.objs.some(o => o.name === nm && o.kind === 'pole'), '');
  const flyThrough = g => { const det = new S.TrickDetector(w), d = Object.create(S.Drone.prototype), v3 = S.v3, dt = 0.002; Object.assign(d, { armed: true, crashed: false, contactThisStep: false, w: v3() });
    const n0 = S.norm(g.gap.n), face = S.qaxis(v3(0, 1, 0), Math.atan2(n0.x, n0.z)); for (let t = 0; t < 2; t += dt) { d.pos = S.add(g.gap.c, S.mul(n0, -2 + t * 2)); d.vel = S.mul(n0, 2); d.q = face; det.update(d, dt); det.drain(); }
    return det.crossLog.some(c => c.kind === 'G' && c.obj === g.id); };
  const NAMES = { 'Coaster Bay': 'Through the Coaster Supports', 'Coaster Station': 'Through the Coaster Station', 'Coaster Tunnel': 'Coaster Tunnel', 'Hauntland Gate': 'Through the Hauntland Gate', 'Ferris Wheel': 'Through the Ferris Wheel', 'Under the Ferris Wheel': 'Under the Ferris Wheel', 'Carousel': 'Through the Carousel', 'Under the Vert Deck': 'Under the Vert Deck', 'Full Pipe': 'Through the Full Pipe', 'Skate Wall Window': 'Skate Wall Window' };
  for (const [nm, label] of Object.entries(NAMES)) { const g = w.objs.find(o => o.name === nm && o.gap); check(`haunt: flown through the ${nm}: a gap pass called "${label}"`, !!g && flyThrough(g) && S.gapLabel(g.name, g.low).startsWith(label), g ? S.gapLabel(g.name, g.low) : 'no gap'); }
  // the slides count (owner, 2026-12-01): the bot's Powerloop / Matty Flip / Split S called ON each slide, and a pass under each
  for (const obj of ['Red Double Slide', 'Red Slide', 'Blue Slide', 'Orange Slide', 'Orange Double Slide']) { for (const t of ['Powerloop', 'Matty Flip', 'Split S']) { const ev = MV.detect(MV.make(t, w, 11, { object: obj }), w, 30); check(`haunt: a ${t} on the ${obj}`, ev.some(e => e.name === t && e.obstacle === obj), ev.map(e => e.name + ' on ' + e.obstacle).join(', ')); }
    const g = w.objs.find(o => o.name === 'Under the ' + obj && o.gap); check(`haunt: flown under the ${obj}: a gap pass`, !!g && flyThrough(g), g ? S.gapLabel(g.name, g.low) : 'no gap'); }
  check('haunt: the map reaches Hauntland and the skate park (edges past x 110 and z 105)', w.edges.x[1] > 110 && w.edges.z[1] > 105, `${w.edges.x[1].toFixed(1)}, ${w.edges.z[1].toFixed(1)}`); }

// TC Warehouse (rebuilt 2026-12-08 from the owner's HD walk-through): its doors and ducts are gaps, the beams, forklift and the
// rack corner doorway are there, the Canadiana stayed
// TC Warehouse (real size) (bob, 2026-12-14): the same shop two thirds the size under a 5.1 m roof; people doors 0.9 m; his only for now
{ const M = S.MAPS.tcreal, w = M.build(), a = S.MAPS.tcwarehouse.build();
  const roof = Math.max(...w.objs.filter(o => o.name === 'Hall Roof').flatMap(o => o.prims.map(p => p.aabb.max.y)));
  const door = (m, nm) => { const g = m.objs.find(o => o.name === nm && o.gap); return g ? (g.gap.hu + 0.07) * 2 : 0; };
  check('tcreal: hidden from every menu beside the live TC Warehouse (bob, 2026-12-15)', M.hidden === true && !M.owner && !M.pilots && !S.MAPS.tcwarehouse.hidden, '');
  check('tcreal: the hall roof is ~5.1 m', roof > 4.9 && roof < 5.3, roof.toFixed(2));
  check('tcreal: the plan is two thirds the size', (() => { const x = m => Math.min(...m.objs.filter(o => o.name === 'West Wall').flatMap(o => o.prims.map(p => p.aabb.min.x))); return Math.abs(x(w) / x(a) - 0.66) < 0.01; })(), '');
  check('tcreal: people doors stay about 0.9 m wide', ['Kitchen Back Door', 'Office Door', 'Kitchen Door'].every(n => Math.abs(door(w, n) - 0.9) < 0.08), ['Kitchen Back Door', 'Office Door'].map(n => door(w, n).toFixed(2)).join(' '));
  check('tcreal: the same gaps and over/unders by name', ['Barani Door Opening', 'Dip Gap', 'Saw Room Opening', 'Doorway Tube'].every(n => w.objs.some(o => o.name === n && o.gap)) && ['Barani Door', 'Scoreboard', 'Flag Line'].every(n => w.objs.some(o => o.name === n && o.obstacle)), '');
  check('tcreal: the nets still sound the goal horn', (w.goals || []).length === (a.goals || []).length && w.goals.length > 0, ''); }
{ const M = S.MAPS.tcwarehouse, w = M.build();
  check('tcwarehouse: in the rotation in More Warehouse\'s place, More Warehouse hidden', !M.hidden && !M.owner && S.MAPS.warehouse.hidden === true && Object.keys(S.MAPS).indexOf('tcwarehouse') < Object.keys(S.MAPS).indexOf('warehouse'), '');
  for (const [nm, label] of [['Dock Door', 'Through the Dock Door'], ['Kitchen Door', 'Through the Green Door'], ['Kitchen Back Door', "Through the Kitchen's Back Door"], ['Office Door', 'Through the Office Door'], ['Dip Gap', 'Into the Dip'], ['Saw Room Opening', 'Into the Saw Room'], ['Saw Room Roll-up', 'Through the Roll-up Door'], ['Barani Door Opening', 'Through the Barani Door'], ['Doorway Tube', 'Through the Tube Over the Doorway'], ['Wooden Doorway', 'Through the Wooden Doorway'], ['Over the Wooden Doorway', 'Over the Wooden Doorway'], ['Forklift Mast', 'Through the Forklift Mast'], ['Duct Arch', 'Under the Dust Duct'], ['Crate Tunnel', 'Crate Tunnel'], ['CNC Gantry', 'Under the CNC Gantry'], ['Dust Pipe Arch', 'Under the Dust Pipe Arch'], ['Spray Booth', 'Into the Spray Booth'], ['Round Window', 'Through the Round Window']]) { const g = w.objs.find(o => o.name === nm && o.gap); check(`tcwarehouse: the ${nm} is a gap called "${label}"`, !!g && S.gapLabel(g.name, g.low).startsWith(label), g ? S.gapLabel(g.name, g.low) : 'no gap'); }
  check('tcwarehouse: no door at the back of the rack corner passage (bob, 2026-12-08)', !w.objs.some(o => o.name === 'Teal Door'), '');
  check('tcwarehouse: the curved desks are drawn as arcs', ['Reception Desk', 'Showroom Walls'].every(n => w.objs.some(o => o.name === n && o.vis.some(v => v.shape === 'arcwall'))), '');
  check('tcwarehouse: the roof joists are never over/unders', !w.objs.some(o => o.obstacle && /Joist/.test(o.name)), '');
  check('tcwarehouse: six roof beams are over/unders, the rack corner shelf too', w.objs.filter(o => o.name === 'Roof Beam' && o.obstacle).length === 6 && w.objs.some(o => o.name === 'Barani Door' && o.obstacle), '');
  check('tcwarehouse: a forklift, a taped saw room wall, the pilot', w.objs.some(o => o.name === 'Forklift') && w.objs.some(o => o.name === 'Saw Room Wall') && w.objs.some(o => o.kind === 'pilot'), '');
  const has = (k, nm) => w.objs.some(o => o.name === nm && (k === 'gap' ? o.gap : k === 'ou' ? o.obstacle : true));
  check('TC Warehouse: two hockey nets to score in, ice and goals', w.objs.filter(o => o.name === 'Hockey Net' && o.gap).length === 2 && S.gapLabel('Hockey Net').indexOf('Scores') > 0 && w.iceZones.length === 2 && w.goals.length === 2);
  check('TC Warehouse: canoe, flag line and scoreboard are over/unders', has('ou', 'Hanging Canoe') && has('ou', 'Flag Line') && has('ou', 'Scoreboard'));
  check('TC Warehouse: the goose reacts, the fire lookout is in place, the beaver and the inukshuk are in', w.objs.some(o => o.goose && o.cat) && has('', 'Fire Lookout') && has('', 'Shop Beaver') && has('gap', 'Inukshuk'));
  for (const id of ['tcwarehouse', 'tcreal']) {
    const shop = S.MAPS[id].build();
    check(id + ': Ontario exhibit and no holiday props',
      ['Fire Lookout', 'Trillium Plaque', 'Millwork Crates', 'Timber Carving'].every(name => shop.objs.some(o => o.name === name)) &&
      !shop.objs.some(o => /Christmas|Presents|Wreath|Snowman/.test(o.name)));
    check(id + ': keep the original pole and all six crate solids',
      shop.objs.find(o => o.name === 'Fire Lookout')?.prims[0].type === 'capsule' &&
      shop.objs.find(o => o.name === 'Millwork Crates')?.prims.length === 6);
    const scale = id === 'tcreal' ? 0.66 : 1;
    const bed = id === 'tcreal' ? 0.94 : 1.16;
    // Probe an 8 cm envelope along both lines, including the gantry exit and dock approach.
    const clear = points => points.slice(1).every((b, i) => {
      const a = points[i], steps = Math.ceil(Math.hypot(...b.map((v,j) => v-a[j])) / 0.05);
      for (let j = 0; j <= steps; j++) {
        const [x,y,z] = a.map((v,k) => v + (b[k]-v) * j / steps);
        const p = S.v3(x * scale, y, z * scale);
        if (shop.prims.some(q => S.sphereVs(q,p,0.08))) return false;
      }
      return true;
    });
    check(id + ': exhibit dive into CNC', clear([[20.5,4,-36.2],[20.5,1.35,-36.2],[20.5,bed,-26.8],[20.5,bed,-23]]));
    check(id + ': dock through gantry and panel slot', clear([[-20,1.55,-39],[-20,1.55,-47],[-12.6,1.55,-46.65],[-9,1.55,-47.1],[-5.35,1.35,-47.1],[0,1.35,-47.1]]));
    check(id + ': all three exhibit and yard gaps are registered',
      ['Exhibit Skylight','Exhibit Window','Panel Slot'].every(name => shop.objs.some(o => o.name === name && o.gap)));
    const slots = shop.objs.filter(o => o.name === 'Sheet Slot').map(o => o.gap);
    const air65 = S.buildDrone(S.PRESETS['Air65 Racing']).colliders;
    // Sweep the real duct and body spheres along the centre of the rack at zero and 90 degrees of roll.
    const fits = (g, rolled, dir) => {
      for (let i = -32; i <= 32; i++) for (const { c, r } of air65) {
        const p = S.v3(g.c.x + dir * (i * 0.05 - c.z), g.c.y + (rolled ? c.x : c.y), g.c.z + dir * (rolled ? -c.y : c.x));
        if (shop.prims.some(q => S.primDist(q, p) < r)) return false;
      }
      return true;
    };
    check(id + ': both directions through the sheet rack, third slot requires bank',
      slots.length === 3 && [-1,1].every(dir => slots.every((g,i) => fits(g, i === 2, dir)) && !fits(slots[2], false, dir)));
    check(id + ': timber gantry powerloop', [11,12,13].every(seed =>
      MV.detect(MV.make('Powerloop',shop,seed,{object:'Timber Gantry'}),shop,30)
        .some(e => e.name === 'Powerloop' && e.obstacle === 'Timber Gantry')));
  }
  for (const obj of ['Scoreboard', 'Flag Line', 'Dust Pipe Arch', 'Roof Beam', 'Barani Door']) {
    const k = [11, 12, 13].filter(sd => MV.detect(MV.make('Powerloop', w, sd, { object: obj }), w, 30).some(e => e.name === 'Powerloop' && e.obstacle === obj)).length;
    check(`TC Warehouse: bot Powerloop on the ${obj} (${k}/3)`, k >= (obj === 'Barani Door' ? 2 : 3));
  }
}
// House of Giants (bob, 2026-12-13): an 8x house, owner-only; every room has its secrets as named gaps, its furniture as over/unders
{ const M = S.MAPS.house, w = M.build();
  check('house: in the rotation in Vessel Night Cruise\'s place, the ship hidden', !M.hidden && !M.owner && S.MAPS.ship.hidden === true && Object.keys(S.MAPS).indexOf('house') < Object.keys(S.MAPS).indexOf('ship'), '');
  for (const label of ['Under the Couch', 'Through the Slot Behind the Bookshelf', 'Through the Mouse Hole', 'Toe-Kick Tunnel', 'Through the Return Vent', 'Into the Laundry Cave', 'Through the Sleeve', 'Through the Toy Garage', 'Under the Bed', 'Into the Computer Tower', 'Into the Cereal Box', 'Under the Dinosaur', 'Through the Loop', 'Castle Gate', 'Through the Middle IGOW Gate', 'Down Through the IGOW Stack', 'Through the RaceGOW Start Gate', 'Through the Top of the RaceGOW Tower', 'Through the RaceGOW Side Gate', 'Through the Middle of the RaceGOW Tower'])
    check(`house: a gap called "${label}"`, w.objs.some(o => o.gap && S.gapLabel(o.name, o.low) === label), '');
  for (const nm of ['Couch', 'Coffee Table', 'TV', 'Dining Table', 'Dining Chair', 'Bar Stool', 'Faucet', 'Desk', 'Monitor', 'Headphones', 'Bed', 'Hall Table', 'Car Wash', 'Dinosaur', 'Kids Table', 'Curtain Rod', 'RaceGOW Start Gate', 'RaceGOW Tower'])
    check(`house: the ${nm} is an over/under`, w.objs.some(o => o.name === nm && o.obstacle), '');
  for (const nm of ['Coffee Table Leg', 'Table Leg', 'Bed Leg', 'Office Chair Column', 'Coat Rack', 'Garage Post', 'Floor Lamp']) check(`house: the ${nm} is a pole`, w.objs.some(o => o.name === nm && o.kind === 'pole'), '');
  check('house: soft furnishings never crash you', w.objs.filter(o => ['Couch', 'Bed', 'Laundry Pile'].includes(o.name) && o.prims.length).every(o => o.prims.some(p => p.surf && p.surf.crash === undefined && p.surf.e > 0)), '');
  for (const obj of ['Dining Table', 'Kids Table', 'Dinosaur', 'Faucet', 'RaceGOW Tower']) {
    const k = [11, 12, 13].filter(sd => MV.detect(MV.make('Split S', w, sd, { object: obj }), w, 30).some(e => e.name === 'Split S')).length;
    check(`house: bot Split S on the ${obj} (${k}/3)`, k === 3);
  }
}
// A high thing's "only close below" limit holds however it is approached (bob, 2026-12-26): the line of Clappy's Crane Load is re-aimed
// across the approach, and used to lose its limit there, so flying the street under it counted as a pass under the load.
{
  const w = S.MAPS.clappy.build(), load = w.objs.find(o => o.name === 'Crane Load'), { under, over, floor } = load.obstacle, C = load.round.c;
  const kinds = (deg, y) => {
    const det = new S.TrickDetector(w), a = (deg * Math.PI) / 180, dir = S.v3(Math.sin(a), 0, Math.cos(a));
    det.nearObjs = () => [load];
    for (let s = -8, t = 0; s < 8; s += 0.05, t += 0.01)
      det.trackCrossings({ pos: S.v3(C.x + dir.x * s, y, C.z + dir.z * s), vel: S.v3(dir.x * 5, 0, dir.z * 5), up: () => S.v3(0, 1, 0), right: () => S.v3(-dir.z, 0, dir.x), fwd: () => dir }, t);
    return det.crossLog.map(c => c.kind).join('');
  };
  // a loop round the load, seen where it crosses the load's line: [seconds, height, which way]
  const loop = (...at) => {
    const det = new S.TrickDetector(w); det.nearObjs = () => [load];
    const step = (t, z, y, v) => det.trackCrossings({ pos: S.v3(C.x, y, C.z + z), vel: S.v3(0, 0, v), up: () => S.v3(0, 1, 0), right: () => S.v3(-1, 0, 0), fwd: () => S.v3(0, 0, 1) }, t);
    step(-1, -8 * at[0][2], at[0][1], 5 * at[0][2]);
    for (const [t, y, dir] of at) { step(t, -0.1 * dir, y, 5 * dir); step(t + 0.02, 0.1 * dir, y, 5 * dir); }
    return det.crossLog.map(c => c.kind).join('') + (det.crossLog.every((c, i, L) => !i || c.t > L[i - 1].t) ? '' : ' out of order');
  };
  const from = [10, 100, 190, 280];
  check('clappy: the street far below the Crane Load is not a pass under it', from.every(d => kinds(d, 1.5) === '' && kinds(d, floor - 0.2) === ''), from.map(d => kinds(d, 1.5) || '-').join(' '));
  check('clappy: the bottom of a big loop round the Crane Load counts', loop([1, 3, 1], [2.2, 13, -1], [3.6, 8, 1]) === 'UOU' && loop([1, 12, 1], [2.4, 1, -1]) === 'OU', loop([1, 3, 1], [2.2, 13, -1], [3.6, 8, 1]) + ' ' + loop([1, 12, 1], [2.4, 1, -1]));
  check('clappy: the street long before or after going over it does not', loop([1, 3, 1], [5, 13, -1]) === 'O' && loop([1, 12, 1], [5, 1, -1]) === 'O', loop([1, 3, 1], [5, 13, -1]) + ' ' + loop([1, 12, 1], [5, 1, -1]));
  check('clappy: close under and over the Crane Load still count', from.every(d => kinds(d, floor + 0.5) === 'U' && kinds(d, under - 0.5) === 'U' && kinds(d, over + 1) === 'O'), from.map(d => kinds(d, under - 0.5) + kinds(d, over + 1)).join(' '));
}
console.log(`\n${ok}/${n} map checks`);
