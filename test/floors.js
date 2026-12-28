// The community learner's confidence floors (tools/community.js judged / chooseFloors / stops): chosen afresh each run, backed by people who
// rejected the call, and kept only while they hold without any one person's flights and answers.
// usage: node test/floors.js
const { judged, chooseFloors, stops } = require('../tools/community.js');
let ok = 0, n = 0;
const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${got ? '  ' + got : ''}`); };
const call = (kind, conf, flyer, o = {}) => ({ name: o.name || 'Flip', conf, kind, w: o.w || (kind === 'plain' ? 0.03 : 1 / 3), people: kind === 'plain' ? [] : o.people || [flyer], flyer, bot: false });
const bad = (conf, flyer, o) => call('bad', conf, flyer, o), good = (conf, flyer, o) => call('good', conf, flyer, o), floorOf = calls => chooseFloors(calls).floor.Flip || 0;
const three = [bad(0.45, 'ann'), bad(0.45, 'ben'), bad(0.45, 'cat')];

check('three people reject calls at 45%: the floor goes just over them', floorOf([...three, good(0.9, 'dan')]) === 0.5, floorOf(three));
check('two people: it falls without either of them, so no floor', floorOf(three.slice(0, 2)) === 0);
check('…and the report says who it leans on', /ann/.test(chooseFloors(three.slice(0, 2)).held[0] || ''), chooseFloors(three.slice(0, 2)).held[0]);
check('one person rejecting many calls is one person', floorOf([1, 2, 3, 4, 5].map(() => bad(0.45, 'ann'))) === 0);
check('confirmed calls under it cost more than it stops: no floor', floorOf([...three, good(0.42, 'dan'), good(0.43, 'eve')]) === 0);
// one pilot's many rejections hide what the floor costs another
const lean = [...three, ...[1, 2, 3].map(() => bad(0.45, 'ann')), good(0.44, 'dan')];
check('a floor that only pays while one pilot is counted is not kept', floorOf(lean) === 0 && chooseFloors(lean).held.length === 1, chooseFloors(lean).held[0]);
check('a higher floor that leans on one pilot gives way to a lower one that does not', floorOf([...three, ...[1, 2, 3].map(() => bad(0.65, 'ann')), good(0.66, 'dan')]) === 0.5);
check('people who only judged others count as people', floorOf([bad(0.45, 'zed', { people: ['ann'] }), bad(0.45, 'zoe', { people: ['ben'] }), bad(0.45, 'zak', { people: ['cat'] })]) === 0.5);
check('three rejections on one pilot\'s flights: gone without that pilot', floorOf(['ann', 'ben', 'cat'].map(p => bad(0.45, 'zed', { people: [p] }))) === 0);
check('two people agreeing on one call are both backers', floorOf([bad(0.45, 'zed', { people: ['ann', 'ben'] }), bad(0.45, 'zoe', { people: ['ben', 'cat'] }), bad(0.45, 'zak', { people: ['ann', 'cat'] })]) === 0.5);
check('many calls nobody spoke about hold a floor back', floorOf([...three, ...Array.from({ length: 60 }, () => call('plain', 0.45, 'dan'))]) === 0);
check('tricks are judged apart', JSON.stringify(chooseFloors([...three, good(0.42, 'dan', { name: 'Roll' })]).floor) === '{"Flip":0.5}');
{ const s = stops([...three, good(0.45, 'dan'), good(0.5, 'dan'), call('plain', 0.1, 'dan'), { ...bad(0.1, 'x'), bot: true }], { Flip: 0.5 }); check('what a floor stops: under it only, bots left out', s.bad === 3 && s.good === 1 && s.plain === 1, JSON.stringify(s)); }
{ const run = { pilot: 'ann', ev: [{ kind: 'want', name: 'Trippy Spin', a: 10, b: 12, w: 1, supporters: ['ann'] }, { kind: 'not', name: 'Flip', a: 30, b: 31, w: 0.2, author: 'ben' }] };
  const J = judged([run], [{ events: [{ name: 'Trippy Spin', t: 20, dur: 9, conf: 0.8 }, { name: 'Trippy Spin', t: 20, dur: 0, conf: 0.8 }, { name: 'Flip', t: 31, conf: 0.4 }] }]);
  check('a long spin called at its end is judged by a label on its laps', J[0].kind === 'good' && J[1].kind === 'plain');
  check('a flag with one author is that person\'s rejection', J[2].kind === 'bad' && J[2].people.join() === 'ben'); }
console.log(`\n${ok}/${n} floor checks`);
