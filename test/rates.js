// Rates types: ACTUAL, BETAFLIGHT and KISS (bob, 2026-12-13). node test/rates.js
//  - KISS follows Betaflight's applyKissRates (src/main/fc/rc.c) number for number
//  - ACTUAL and BETAFLIGHT give exactly what they gave before KISS was added
//  - a diff with rates_type = KISS and a Blackbox header with rates_type 2 are read as KISS
require('../src/tricks.js'); require('../src/sim.js'); require('../src/bbl.js'); const S = globalThis.Sim;
let ok = 0, n = 0; const check = (name, pass, extra = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${extra ? '  ' + extra : ''}`); };
// Betaflight's C, written out: rcRates / 1000 x 2000, rates / 100, rcExpo / 100, the setpoint limit 1998
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const kissC = (cmd, rcRates, rates, rcExpo) => { const c = rcExpo / 100, use = 1 / clamp(1 - Math.abs(cmd) * (rates / 100), 0.01, 1), k = (cmd ** 3 * c + cmd * (1 - c)) * (rcRates / 1000); return clamp(2000 * use * k, -1998, 1998); };
let worst = 0;
for (const [rc, r, e] of [[100, 70, 0], [100, 70, 40], [120, 75, 20], [80, 0, 100], [255, 90, 50], [150, 99, 30]])
  for (let i = -20; i <= 20; i++) { const x = i / 20, g = S.applyRate(x, { rcRate: rc / 100, superRate: r / 100, rcExpo: e / 100 }, 'KISS'); worst = Math.max(worst, Math.abs(g - kissC(x, rc, r, e))); }
check('KISS matches Betaflight\'s applyKissRates on every stick position', worst < 1e-6, `worst ${worst.toExponential(2)} deg/s`);
check('KISS 1.00 / 0.70 / 0: 154 deg/s at half stick, 667 at full', Math.abs(S.applyRate(0.5, { rcRate: 1, superRate: 0.7, rcExpo: 0 }, 'KISS') - 100 / 0.65) < 1e-9 && Math.abs(S.applyRate(1, { rcRate: 1, superRate: 0.7, rcExpo: 0 }, 'KISS') - 200 / 0.3) < 1e-9);
check('KISS is odd (left stick = minus right stick)', S.applyRate(-0.6, { rcRate: 1.2, superRate: 0.7, rcExpo: 0.3 }, 'KISS') === -S.applyRate(0.6, { rcRate: 1.2, superRate: 0.7, rcExpo: 0.3 }, 'KISS'));
// the other types are unchanged: these numbers were taken from the code before KISS was added
const BEFORE = [17.650265,85.44964,197.76384,418.907122,680,8.131017,40.212016,130.129152,524.703557,1200,21.505376,92.715232,206.896552,419.753086,666.666667,69.390304,323.204182,935.961534,1998,1998];
{ const D = S.defaultTune().rates, got = []; for (const type of ['ACTUAL', 'BETAFLIGHT']) for (const r of [D.roll, { center: 70, max: 1200, expo: 0.9, rcRate: 2.4, superRate: 0.95, rcExpo: 0.6 }]) for (const x of [0.1, 0.35, 0.6, 0.85, 1]) got.push(+S.applyRate(x, r, type).toFixed(6));
  check('ACTUAL and BETAFLIGHT rates are exactly as before', JSON.stringify(got) === JSON.stringify(BEFORE), JSON.stringify(got)); }
check('the default tune is still ACTUAL', S.defaultTune().ratesType === 'ACTUAL');
const t = S.importDiff('set rates_type = KISS\nset roll_rc_rate = 110\nset roll_srate = 72\nset roll_expo = 35\nset yaw_rc_rate = 90', S.defaultTune()).tune;
check('a diff with rates_type = KISS is read as KISS', t.ratesType === 'KISS' && t.rates.roll.rcRate === 1.1 && t.rates.roll.superRate === 0.72 && t.rates.roll.rcExpo === 0.35 && t.rates.yaw.rcRate === 0.9, JSON.stringify(t.rates.roll));
const t2 = S.importDiff('set rates_type = QUICK', S.defaultTune()).tune;
check('a rates type the game does not have keeps the tune\'s own', t2.ratesType === 'ACTUAL');
const R = globalThis.BBL.ratesFromHeaders({ rates_type: '2', rc_rates: '100,100,90', rates: '70,70,60', rc_expo: '20,20,0' });
check('a Blackbox log with rates_type 2 is read as KISS', R.type === 'KISS' && R.rates.roll.rcRate === 1 && R.rates.yaw.superRate === 0.6, JSON.stringify(R));
const R0 = globalThis.BBL.ratesFromHeaders({ rates_type: '0', rc_rates: '100,100,90', rates: '70,70,60', rc_expo: '20,20,0' });
check('rates_type 0 is still BETAFLIGHT', R0.type === 'BETAFLIGHT');
console.log(`${ok}/${n} rates checks`);
