// The "Running slowly?" offer counts only unbroken armed flying: minutes in the Garage used to read as 0 fps (Slackcito's stream, 2026-12-24).
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '../src/play.js'), 'utf8').match(/const GO = [\s\S]*?\nfunction gfxOffer\(\) \{[\s\S]*?\n\}/)[0];
let bad = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) bad++; };
function run(steps) {
  // steps: [seconds, fps, mode, armed]; fps 0 = no frames at all (another tab)
  const el = { innerHTML: '', classList: { remove() { el.shown = true; } }, shown: false }, c = { t: 100, mode: 'menu', drone: { armed: false } };
  const tick = new Function('c', 'store', '$', 'PERF', 'performance', src.replace(/\bmode !==/g, 'c.mode !==').replace(/\bdrone\.armed/g, 'c.drone.armed') + '; return gfxOffer;')(
    c, { get: (k, d) => d, set() {} }, () => el, { shadows: true }, { now: () => c.t * 1000 });
  for (const [s, fps, mode, armed] of steps) {
    c.mode = mode; c.drone.armed = armed;
    if (!fps) { c.t += s; continue; }
    for (let i = 0; i < s * fps; i++) { c.t += 1 / fps; tick(); }
  }
  return el.shown;
}
ok(!run([[4, 60, 'fly', true], [290, 60, 'pause', true], [20, 60, 'fly', true]]), 'four seconds flown, five minutes in the Garage, back at 60 fps: no offer');
ok(!run([[4, 60, 'fly', true], [60, 60, 'fly', false], [20, 60, 'fly', true]]), 'a minute disarmed: no offer');
ok(!run([[4, 60, 'fly', true], [120, 0, 'fly', true], [20, 60, 'fly', true]]), 'two minutes in another tab: no offer');
ok(run([[4, 25, 'fly', true], [60, 60, 'pause', true], [12, 25, 'fly', true]]), 'really 25 fps: the offer comes');
process.exit(bad ? 1 : 0);
