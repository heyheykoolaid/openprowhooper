// Which named objects the daily K.W.A.D. may send pilots to (owner, 2026-11-20: "obstacle letters on objects the bot already flies
// well on that map"). For each map's candidate objects and each obstacle trick in the pool the bot flies it on 3 seeds; a pair is
// kept when every flight is called as that trick ON that object. Prints the table for KWAD_SPOTS in src/sim.js.
// The bot's flights are kinematic and pass through things, so first every object must leave a pilot room to loop round it
// (bob, 2026-12-11; tools/kwadroom.js): an object with no room is left out whatever the bot does there.
// Left out by hand: The Edge's Score Monitor Truss and Shop Crane (indoors). Clappy's Alley Walkway (room 3, the least that passes: a loop in a narrow alley).
// node tools/kwadspots.js [map…]
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); require('../src/maneuvers.js');
const S = globalThis.Sim, MV = globalThis.Maneuvers, { roomFor, ROOM } = require('./kwadroom.js');
const CAND = { edge: ['Rock Arch', 'Yard Gantry', 'Pipe Bridge', 'Water Tower Tank', 'Footbridge', 'Maintenance Bridge', 'Swing Ride Canopy', 'Pier', 'Pergola', 'Dock Canopy', 'Flume Trough', 'Scaffold Deck', 'Masking Unit', 'Score Monitor Truss', 'Shop Crane', 'Chandelier Ring', 'Corridor Pipes'], haunt: ['Swing Set', 'Pink Bridge', 'Overhead Beam', 'Track Beam', 'Pink Ring', 'Tower Roof', 'Hauntland Gate', 'Bowl Beam', 'Shade Beam', 'Coaster Tunnel Roof'], playground: ['Test Bar 1.6 m', 'Test Bar 2.2 m', 'Swing Set', 'Monkey Bars', 'Jungle Gym', 'Power Lines', 'Scaffold Deck', 'Covered Walkway'], moose: ['Swing Set', 'Climbing Bars', 'Power Lines', 'Play Unit Roof'], clappy: ['Clappy Bars', 'Footbridge', 'Overhead Wires', 'Test Bar 2.2 m', 'Race Gate', 'Footbridge Tower Beam', 'Campus Arch'],
  tcwarehouse: ['Scoreboard', 'Flag Line', 'Dust Pipe Arch', 'Corner Rack Shelf', 'Hanging Canoe', 'Dust Trunk', 'Roof Beam'],
  warehouse: ['Rack Beam', 'Catwalk', 'Crane Bridge', 'Hanging Sign', 'Cable Tray', 'Yard Gate'], ship: ['Sawhorse Barricade', 'Lifeboat', 'Crime Scene Tape', 'DJ Truss', 'Crane Boom', 'Diving Platform'], slackvegan: ['Bakery Low Gate', 'Water Tower', 'Laundry Line'], murderdome: ['Blood Oath Gantry', 'Witness Me Finish', 'Chain Gate', 'Ring Truss', 'Rebar Gate', 'War Rig Trailer'] };
const TRICKS = S.KWAD_OBJ_TRICKS, out = {};
for (const id of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(CAND)) {
  const w = S.MAPS[id].build(); out[id] = {};
  for (const obj of CAND[id]) { const names = w.objs.filter(o => o.name === obj || o.name.startsWith(obj + ' ')).map(o => o.name), one = names.includes(obj) ? obj : names[0]; if (!one) { console.error(id, 'no object', obj); continue; }
    const rm = roomFor(w, one.replace(/ \d+$/, '') === obj ? obj : one); if (rm.n < ROOM.MIN) { console.error(id, one, 'no room for a loop (' + rm.n + ')'); continue; }
    const good = [];
    for (const t of TRICKS) { let n = 0; for (const seed of [11, 23, 37]) { try { const ev = MV.detect(MV.make(t, w, seed, { object: one }), w, 20); if (ev.some(e => e.name === t && e.obstacle === one) && !ev.some(e => e.name === 'Crash')) n++; } catch { /* the bot cannot fly it there */ } } if (n === 3) good.push(t); }
    if (good.length) out[id][one] = TRICKS.filter(t => !good.includes(t)); /* the table lists the tricks NOT to ask for there */ console.error(id, one, 'room ' + rm.n, good.join(', ') || '-'); }
}
console.log(JSON.stringify(out));
