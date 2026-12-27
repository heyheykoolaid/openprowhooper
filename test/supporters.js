// Who counts as support when the community learner finds a trick it missed before ("2+ pilots"): only people who said yes to that name.
// Who said otherwise and whose flights they are is counted apart (tools/evidence.js consensus / backers, tools/community.js score).
// usage: node test/supporters.js
const { consensus, backers, W } = require('../tools/evidence.js'), { score, MIN_P } = require('../tools/community.js');
let ok = 0, n = 0;
const check = (name, pass, got = '') => { n++; if (pass) ok++; console.log(`${pass ? '✓' : '✗'} ${name}${got ? '  ' + got : ''}`); };
const vote = (author, target, actual, w, at = 0, b = 10) => ({ a: b - 1.5, b, author, target, actual, verdict: actual === target ? 'yes' : 'no', src: 'own', wYes: w, wNo: w, at });
const yes = (who, trick, o = {}) => vote(who, trick, trick, o.w || W.own, o.at, o.b);
const no = (who, trick, instead = 'not a trick', o = {}) => vote(who, trick, instead, o.w || W.own, o.at, o.b);
const L = set => [...set].sort().join(',');
// a change that newly finds every wanted trick on these flights (or only the names in `calls`): whom does the learner say it helps?
function gain(flights, calls) {
  const runs = flights.map(f => ({ pilot: f.flyer, ev: consensus(f.votes) })), none = runs.map(() => ({ events: [] }));
  const flown = runs.map(r => ({ events: r.ev.filter(e => e.kind === 'want' && (!calls || calls.includes(e.name))).map(e => ({ name: e.name, t: e.b })) }));
  const s = score(runs, flown, none); return { people: L(s.gainAuthors), n: s.gainAuthors.size, dissent: L(s.gainDissent), flyers: L(s.gainFlyers), w: s.gainW };
}
const one = (votes, calls) => gain([{ flyer: 'f1', votes }], calls), strong = { w: W.reviewer };

let g = one([yes('ann', 'Powerloop', strong), no('ben', 'Powerloop')]);
check('a yes that outweighs a no: only the yes is support, and it is not two pilots', g.w > 0 && g.people === 'ann' && g.n < MIN_P, g.people);
check('…and the no is kept apart as dissent', g.dissent === 'ben', g.dissent);
g = one([yes('ann', 'Flip'), yes('ben', 'Flip'), no('cat', 'Flip')]);
check('two yes, one no: two supporters, one dissenter', g.people === 'ann,ben' && g.dissent === 'cat', `${g.people} | ${g.dissent}`);
{ const e = consensus([no('ann', 'Flip', undefined, strong), yes('ben', 'Flip')]).find(x => x.kind === 'not'); check('a rejected call: the people who rejected it back the rejection', L(e.supporters) === 'ann' && L(e.dissenters) === 'ben' && e.people === 2 && L(e.authors) === 'ann,ben'); }

// repeated votes
g = one([yes('ann', 'Flip', { at: 1 }), yes('ann', 'Flip', { at: 2 }), yes('ann', 'Flip', { at: 3, b: 10.4 })]);
check('one person answering three times is one supporter', g.people === 'ann', g.people);
g = one([yes('ann', 'Flip', { at: 1 }), no('ann', 'Flip', undefined, { at: 2 })]);
check('a person who changed their mind to no supports nothing', g.people === '' && g.w === 0);
g = one([yes('ann', 'Flip', { at: 1 }), yes('ben', 'Flip', { at: 1, w: W.reviewer }), no('ann', 'Flip', 'Roll', { at: 2 })], ['Flip']);
check('a changed answer moves that person from support to dissent', g.people === 'ben' && g.dissent === 'ann', `${g.people} | ${g.dissent}`);

// contrary answers to one moment, both found by one change
const split = [yes('ann', 'Powerloop', strong), no('ben', 'Powerloop', 'Disarm Loop')];
g = one(split, ['Powerloop']); check('Powerloop or Disarm Loop, only Powerloop found: its own supporter', g.people === 'ann', g.people);
g = one(split, ['Disarm Loop']); check('Powerloop or Disarm Loop, only Disarm Loop found: its own supporter', g.people === 'ben', g.people);
g = one(split); check('both found: two people who disagree are still not two supporters', g.n === 1 && g.w > 0, g.people);
g = one([no('ann', 'Flip', 'Roll'), no('ben', 'Flip', 'Powerloop')]);
check('one call corrected to two different names: one supporter, not two', g.n === 1, g.people);
g = one([no('cat', 'Flip', 'Roll', strong), yes('ann', 'Flip'), yes('ben', 'Flip')]);
check('contrary answers: the side with more people is the one credited', g.people === 'ann,ben', g.people);
g = gain([{ flyer: 'f1', votes: split }, { flyer: 'f2', votes: [yes('ben', 'Flip')] }], ['Powerloop', 'Flip']);
check('a no at one moment does not cancel that person\'s yes at another', g.people === 'ann,ben', g.people);
g = gain([{ flyer: 'f1', votes: split }, { flyer: 'f2', votes: split }]);
check('the same two people disagreeing on two flights: still one supporter', g.n === 1, g.people);
g = gain([{ flyer: 'f1', votes: split }, { flyer: 'f2', votes: [yes('ben', 'Flip')] }]);
check('…but a person\'s undisputed yes on another flight adds up with the other side of a dispute', g.people === 'ann,ben', g.people);
g = one([...split, yes('ben', 'Disarm Loop', { b: 40 })]);
check('…nor at another moment of the same flight, whatever its name', g.people === 'ann,ben', g.people);

// genuine sequences: several tricks in one stretch
g = one([yes('ann', 'Flip'), yes('ann', 'Roll')]);
check('one person naming a sequence: both tricks count, one supporter', g.people === 'ann' && Math.abs(g.w - 2 / 3) < 1e-6, g.people);
g = one([yes('ann', 'Flip'), yes('ben', 'Roll')]);
check('two people each naming a different trick, nobody disagreeing: both count', g.people === 'ann,ben', g.people);
g = one([no('ann', 'Split S', 'Flip'), yes('ann', 'Roll'), no('ben', 'Split S', 'Flip'), yes('ben', 'Roll')]);
check('two people giving the same sequence for a wrong call: both support it', g.people === 'ann,ben' && !consensus([no('ann', 'Split S', 'Flip'), yes('ann', 'Roll'), no('ben', 'Split S', 'Flip'), yes('ben', 'Roll')]).some(e => e.rivals), g.people);
g = one([no('ann', 'Split S', 'Flip'), yes('ann', 'Roll'), no('ben', 'Split S', 'Roll')]);
check('one names the sequence, one only its second trick: both support that trick', g.people === 'ann,ben', g.people);

// flyers are not supporters
g = gain([{ flyer: 'f1', votes: [yes('ann', 'Flip')] }, { flyer: 'f2', votes: [yes('ann', 'Flip')] }]);
check('one person judging two flyers: one supporter, two flyers', g.people === 'ann' && g.flyers === 'f1,f2', `${g.people} | ${g.flyers}`);
g = one([yes('ann', 'Flip'), yes('ben', 'Flip')]);
check('two people judging one flyer: two supporters, one flyer', g.people === 'ann,ben' && g.flyers === 'f1', `${g.people} | ${g.flyers}`);
{ const run = [{ pilot: 'f1', ev: [{ kind: 'miss', t: 10, w: W.q, author: 'f1' }] }], s = score(run, [{ events: [{ name: 'Flip', t: 10 }] }], [{ events: [] }]);
  check('a "missed one here" press is its own pilot\'s support', L(s.gainAuthors) === 'f1' && L(s.gainFlyers) === 'f1'); }
check('nothing found: nobody helped', backers([]).size === 0);
console.log(`\n${ok}/${n} supporter checks`);
process.exit(ok === n ? 0 : 1);
