// Every piece of evidence pilots have sent, as runs to re-fly: shared by tools/community.js and tools/library.js.
// load(files) reads pro-whooper-flight/1, pro-whooper-score/1 (leaderboard runs) and pro-whooper-flight-labels/1 (also
// inside telemetry bundles) and returns runs: { id, pilot, map, rows, world, camTilt, own (Warm-up pace), ev, live, T0, T1 }
// with ev = [{ kind: want | not | miss | custom, name, a, b, w, author, src }]. All of it is untrusted: parsed, never run.
const fs = require('fs');
require('../src/tricks.js'); require('../src/sim.js'); require('../src/maps.js'); const FL = require('../src/flightlog.js'), S = globalThis.Sim;
// Labels are weights, never verdicts that settle a question alone (owner, 2026-11-18: whoops make a lot of motion that looks
// like a trick and isn't, and pilots skip things): a decided label counts by who gave it; a label nobody actually decided
// (`inferred`, e.g. Judge the Bot's 'other calls in a one-trick flight') counts barely more than an unreviewed call; anything
// unreviewed is not a 'no' at all (keep: a faint reason to keep what was called).
const REVIEWER_TRUST_UNTIL = Date.parse('2026-11-20T00:00:00Z');   // reviewer labels the relay stored before signed owner reviews
// reviewer / own / judge / replica / inferred: one voice's weight inside a pooled moment (consensus below). flag / q / keep are one
// pilot's word that nobody else confirms, so they carry a lone voice's third (0.5, 0.3, 0.1 before 2026-11-20), and the cap
// is 6 lone labels' worth: every ratio between kinds of evidence stays what it was for evidence from one person.
// Pilots whose reviews of other pilots' flights count like the owner's for a stretch (owner, 2026-11-29: "for this week of testing,
// give rods labels the same weight as me"). By pilot id AND chosen name (a name alone is anyone's to type), for label files the relay
// stored in the window. Their labels on their own runs were already the owner's weight (W.own).
const TRUSTED_REVIEWERS = [{ name: 'rodfpv', id: 'p5zg3g0dbrp2', from: Date.parse('2026-11-23T00:00:00Z'), until: Date.parse('2026-12-07T00:00:00Z') }];
const trustedBy = (by, byId, at) => TRUSTED_REVIEWERS.some(r => String(by || '').trim().toLowerCase() === r.name && String(byId || '') === r.id && at != null && at >= r.from && at < r.until);
const W = { reviewer: 1.5, own: 1.0, judge: 1.0, replica: 0.5, flag: 0.5 / 3, q: 0.3 / 3, inferred: 0.15, keep: 0.1 / 3, cap: 2 };
// Consensus (owner, 2026-11-20: "a label requires 3 confirmations now … the decision is still a weight itself … everything averages
// and balances out"): every decided label on one moment of one flight (own, reviewer, board vote, bot verdict) is pooled per trick
// name: (yes weight − no weight) / the people who judged it, times a ramp that reaches full at CONFIRM different people (1 person
// 1/3, 2 people 2/3). A 2-1 split is a weak yes, never a tie; a lone label still counts, a third of what three agreeing would.
const CONFIRM = 3, MOMENT = 1.5;   // MOMENT: labels whose ends lie within 1.5 s of each other are about the same moment
const worlds = {}, worldOf = (id, layout, official) => { id = globalThis.Sim.boardMap(id).map; const k = id + (layout ? JSON.stringify(layout) : '') + (official ? '|' + JSON.stringify(official) : ''); if (worlds[k]) return worlds[k]; const m = S.MAPS[id] ? id : 'playground', was = S.officialEdits(m); S.setMapEdits(m, layout && typeof layout === 'object' ? layout : null); if (official !== undefined) S.setOfficialEdits(m, official && typeof official === 'object' ? official : null); try { return (worlds[k] = S.MAPS[m].build()); } finally { S.setMapEdits(m, null); S.setOfficialEdits(m, was); } };   // a flight flown on a pilot's own layout (Map Editor) carries it in summary.layout
const str = (v, n = 60) => typeof v === 'string' ? v.slice(0, n) : '';
// a pilot is their chosen name where they gave one (the same person flies from more than one browser, each with its own
// random id), else that id
const who = (name, id) => str(name, 30).trim().toLowerCase() || str(id) || '?';
// consensus per moment and trick (CONFIRM above): one voice per person (their latest), pooled as a weight. votes = decided labels
// on one flight: { a, b, author, actual, target, verdict, src, wYes, wNo, inferred }. Each entry keeps apart who backs it (`supporters`),
// who said otherwise (`dissenters`) and everyone who judged it (`authors`); `rivals` are the names it is a contrary answer to
function consensus(votes) {
  const out = [];
    votes.sort((x, y) => x.b - y.b); const moments = [];
    for (const v of votes) { const m = moments.find(m => Math.abs(m.b - v.b) < MOMENT); if (m) m.items.push(v); else moments.push({ b: v.b, items: [v] }); }
    moments.forEach((m, moment) => {
      const wants = [], names = new Set(); for (const v of m.items) { if (v.actual && v.actual !== 'not a trick') names.add(v.actual); if (v.verdict === 'no' && v.target && v.target !== v.actual) names.add(v.target); }
      for (const name of names) {
        const say = new Map();   // author → their latest word on this trick here
        for (const v of m.items.slice().sort((x, y) => (x.at || 0) - (y.at || 0))) { const yes = v.actual === name, no = v.verdict === 'no' && v.target === name && v.actual !== name; if (yes || no) say.set(v.author, { v, yes }); }
        const all = [...say.values()]; if (!all.length) continue;
        const pro = all.filter(x => x.yes).reduce((s, x) => s + x.v.wYes, 0), con = all.filter(x => !x.yes).reduce((s, x) => s + x.v.wNo, 0);
        const people = all.filter(x => x.yes || !x.v.inferred).length, ramp = Math.min(1, people / CONFIRM), net = ramp * (pro - con) / all.length;
        if (Math.abs(net) < 1e-6) continue;   // an even split: nothing either way until someone else judges it
        const side = all.filter(x => x.yes === net > 0), lead = side.reduce((p, x) => (x.yes ? x.v.wYes : x.v.wNo) > (p.yes ? p.v.wYes : p.v.wNo) ? x : p, side[0]).v;
        const srcs = side.map(x => x.v.src), src = srcs.includes('reviewer') ? 'reviewer' : srcs.includes('bot') ? 'bot' : srcs.includes('own') ? 'own' : 'judge';
        const common = { name, a: lead.a, b: lead.b, w: Math.abs(net), author: lead.author, authors: [...say.keys()], supporters: side.map(x => x.v.author), dissenters: all.filter(x => !side.includes(x)).map(x => x.v.author), moment, people, agree: side.length, src, consensus: +(net / ramp).toFixed(3) };
        // "crash" (owner, 2026-11-21): the right trick, flown into a crash: the name still stands (it is no 'not'), but when half or more
        // of the people who said yes graded it a crash it is `crashed`: never an example of how the trick is flown
        if (net > 0 && side.filter(x => x.v.crash).length * 2 >= side.length && side.some(x => x.v.crash)) common.crashed = true;
        if (net > 0) { const want = { kind: 'want', ...common }; out.push(want); wants.push(want); }
        else out.push({ kind: 'not', ...common, inferred: side.every(x => x.v.inferred) || undefined });
      }
      for (const x of wants) { const r = wants.filter(y => y !== x && contrary(m.items, x, y)).map(y => y.name); if (r.length) x.rivals = r; }
    });
  return out;
}
// Two names at one moment are contrary answers when somebody who backs only the one disagrees with somebody who backs only the other:
// either said no to the other's name, or they corrected the same call to different names. Names one person gave together are a sequence.
function contrary(items, x, y) {
  const p = x.supporters.filter(a => !y.supporters.includes(a)), q = y.supporters.filter(a => !x.supporters.includes(a));
  if (!p.length || !q.length) return false;
  if (p.some(a => y.dissenters.includes(a)) || q.some(a => x.dissenters.includes(a))) return true;
  const fixed = (who, name) => items.filter(v => who.includes(v.author) && v.verdict === 'no' && v.actual === name && v.target).map(v => v.target), was = fixed(q, y.name);
  return fixed(p, x.name).some(t => was.includes(t));
}
// The people behind everything one change newly finds, for the "2+ pilots" rule (tools/community.js). flights = the 'want' entries found,
// one list per flight. Only those who said yes to a name count, and of contrary answers at one moment only one side: two people who
// disagree there never add up to two supporters. That side is the one with more people, then the one with people not backing anything
// undisputed (their word is worth counting too), then one already credited, then the heavier.
function backers(flights) {
  const out = new Set(), disputed = [], rival = (x, y) => x.moment === y.moment && (x.rivals || []).includes(y.name);
  flights.forEach((wants, f) => { for (const x of wants) if (wants.some(y => rival(x, y))) disputed.push({ x, f }); else x.supporters.forEach(a => out.add(a)); });
  const sure = new Set(out), rank = ({ x }) => [x.supporters.length, x.supporters.filter(a => !sure.has(a)).length, x.supporters.filter(a => out.has(a)).length, x.w];
  while (disputed.length) {
    const best = disputed.reduce((p, q) => { const a = rank(p), b = rank(q), k = a.findIndex((v, i) => v !== b[i]); return k >= 0 && b[k] > a[k] ? q : p; });
    best.x.supporters.forEach(a => out.add(a));
    for (let i = disputed.length - 1; i >= 0; i--) if (disputed[i] === best || (disputed[i].f === best.f && rival(best.x, disputed[i].x))) disputed.splice(i, 1);
  }
  return out;
}
// a flight's camera tilt: 0 is a real answer (it used to be read as 20), only a missing one gets the default
const tiltOf = v => v == null || v === '' || !isFinite(+v) ? 20 : +v;
// opts.only: a Set of flight ids to unpack and re-fly (the rest are skipped before their traces are unpacked: tools/community.js
// splits the flights between worker threads); opts.noCap: leave the per-pilot cap to the caller (capEvidence over all runs)
async function load(files, opts = {}) {
  const grades = [];
  const flights = new Map(), labelFiles = [];
  for (const f of files) { let j; try { j = JSON.parse(fs.readFileSync(f, 'utf8'), globalThis.Sim && globalThis.Sim.canonReviver); } catch { continue; } if (!j || typeof j !== 'object') continue;
    const items = j.format === 'pro-whooper-telemetry-bundle/1' && Array.isArray(j.items) ? j.items.map(x => x && x.payload).filter(Boolean) : [j];
    for (const p of items) {
      if (p.format === 'pro-whooper-flight/1' && str(p.id) && p.trace && !flights.has(p.id) && p.map !== 'training') flights.set(p.id, { id: p.id, layout: p.summary && typeof p.summary === 'object' ? p.summary.layout || null : null, official: p.summary && typeof p.summary === 'object' && p.summary.official ? p.summary.official : undefined, replica: p.mode === 'replica' ? !!(p.summary && p.summary.replica && p.summary.replica.faithful === true) : null, botSrc: p.summary && p.summary.bot && typeof p.summary.bot.source === 'string' ? p.summary.bot.source : null, pilot: who(p.name, p.pilot), name: str(p.name, 30), map: str(p.map, 20), started: str(p.started, 30), camTilt: tiltOf(p.camTilt), mode3d: S.flight3d(p), profile: p.profile, trace: p.trace, events: Array.isArray(p.events) ? p.events : [], missed: Array.isArray(p.missed) ? p.missed : [], src: 'flight' });
      if (p.format === 'pro-whooper-score/1' && str(p.flight) && p.trace && !flights.has(p.flight)) flights.set(p.flight, { id: p.flight, pilot: who(p.name, p.pilot), name: str(p.name, 30), map: S.boardMap(str(p.map, 24)).map, mode3d: S.flight3d(p), camTilt: tiltOf(p.camTilt), profile: null, trace: p.trace, events: Array.isArray(p.events) ? p.events : [], missed: [], src: 'leaderboard' });
      if (p.format === 'pro-whooper-flight-labels/1' && str(p.flight) && Array.isArray(p.labels)) { const m = /[\\/]inbox[\\/](?:.*[\\/])?(\d{12,14})-[0-9a-f]+\.json$/.exec(f);
        labelFiles.push({ ...p, _inbox: /[\\/]inbox[\\/]/.test(f), _relayAt: m ? +m[1] : null }); }
    } }
  const runs = [];
  for (const fl of flights.values()) {
    if (opts.only && !opts.only.has(fl.id)) continue;
    if (fl.mode3d && !opts.with3d && !process.env.PW_WITH_3D) continue;   // 3D-mode flights stay out of the main data set (owner, 2026-12-07): the library, the learners and the witness never see them; PW_WITH_3D=1 to study them
    if (fl.replica === false) continue;   // a bot replica that drifted away from the pilot's flight shows nothing about that trick
    let rows = null; if (!opts.light) { try { rows = await FL.unpack(fl.trace); } catch { continue; } if (!Array.isArray(rows) || rows.length < 100) continue; }   // opts.light: labels only, no traces (tools/combos.js's chain count)
    if (rows && fl.mode3d) rows.mode3d = true;   // flown in 3D mode: replayTrace reads tricks from inverted in the mirrored frame, as the game did
    const T0 = rows ? rows[0][0] : -Infinity, T1 = rows ? rows[rows.length - 1][0] : Infinity, ev = [];
    const tileRaw = {};   // tiles: one block a person labelled as several tricks in order (`tile`, `order`, `of` on the labels)
    // the pilot's pace from their Warm-up, without what their own reviews taught their game (that is theirs, not everyone's)
    const own = fl.profile && typeof fl.profile === 'object' ? { rate: fl.profile.rate, air: fl.profile.air } : null;
    const labelled = [];   // times covered by decided labels (live flags there are superseded)
    // decided labels: own reviews, reviewer labels, judge votes (votes are paired up below)
    const votes = [];
    for (const lf of labelFiles.filter(x => x.flight === fl.id)) for (const l of lf.labels) {
      if (!l || typeof l !== 'object' || l.undone || !(l.verdict === 'yes' || l.verdict === 'no') || !Number.isFinite(+l.t)) continue;
      const author = l.reviewer ? who(l.by, l.byId) : who(lf.name, lf.pilot), bot = fl.pilot === 'bot', rev = !bot && (!!l.reviewer || (author !== fl.pilot && author !== '?'));   // a verdict on a bot flight is the judge's own call on a scripted move: weight 1, src 'bot'
      // a review of a leaderboard run (anyone can open one) is a vote: it counts once a second pilot agrees. The owner's
      // Flight desk reviews are reviewer labels.
      // reviewer labels (the owner's Flight desk and Judge the community) count at reviewer weight only when they are really
      // the owner's (2026-11-19, before sharing widely): signed with the owner key and marked ownerVerified by the drop-off,
      // or not through the public drop-off at all (the owner's GitHub token, bundles he adds by hand), or stored by the relay
      // before the key check existed. Anything else claiming to be a reviewer label is a vote: it counts once a second pilot agrees.
      const trustedRev = !!lf.ownerVerified || !lf._inbox || (lf._relayAt != null && lf._relayAt < REVIEWER_TRUST_UNTIL) || trustedBy(l.by, l.byId, lf._relayAt);
      const vote = !!l.judge || (rev && l.src === 'board') || (!!l.reviewer && !bot && !trustedRev);
      const a = Math.min(+l.repStart || +l.t, +l.t), b = Math.max(+l.repStart || +l.t, +l.t), actual = str(l.actual), target = str(l.target);
      if (a < T0 - 5 || b > T1 + 5) continue;
      // a hand-added file (outside the inbox: the owner's own) carries its own time in `at` (ms), so a correction he asks for is his latest word
      const item = { a, b, author, custom: !!l.custom, actual, target, verdict: l.verdict, src: bot ? 'bot' : vote ? 'judge' : rev ? 'reviewer' : 'own', at: lf._relayAt || (!lf._inbox && Number.isFinite(+lf.at) ? +lf.at : 0), crash: l.execActual === 'CRASH' };
      if (l.verdict === 'yes' && typeof l.execActual === 'string') grades.push({ flight: fl.id, t: +l.t, trick: actual, game: str(l.exec || '').slice(0, 12), pilot: l.execActual.slice(0, 12), author });   // how it was flown: the game's grade next to the pilot's (tools/grades.js)   // when it was sent: a person's latest word wins
      if (+l.of > 1 && Number.isFinite(+l.order) && actual && actual !== 'not a trick') { const k = labelFiles.indexOf(lf) + '|' + l.tile + '|' + a.toFixed(2) + '|' + b.toFixed(2); (tileRaw[k] = tileRaw[k] || { a, b, author, at: item.at, of: +l.of, parts: [] }).parts.push({ name: actual, order: +l.order }); }
      labelled.push([a - 1, b + 2]);
      item.wYes = vote ? W.judge : fl.replica || fl.botSrc === 'library' ? W.replica : rev ? W.reviewer : W.own;   // a yes on the knowledge bot re-flying a library example confirms that example: half weight, and it adds no new motion
      item.wNo = vote ? W.judge : l.inferred ? W.inferred : fl.replica ? W.replica : rev ? W.reviewer : W.own; item.inferred = !!l.inferred;
      if (l.custom && actual) ev.push({ kind: 'custom', name: actual.trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40), label: actual, a, b, author });
      else votes.push(item);
    }
    for (const e of consensus(votes)) ev.push(e.kind === 'want' ? { ...e, botSrc: fl.botSrc || undefined } : e);
    const covered = t => labelled.some(([a, b]) => t >= a && t <= b);
    // live evidence from the flight itself
    for (const e of fl.events) { if (!e || !Number.isFinite(+e.t) || covered(+e.t)) continue; const name = str(e.name);
      if (e.flagged) ev.push({ kind: 'not', name, a: +e.t0 || +e.t - 1.5, b: +e.t, w: W.flag, author: fl.pilot, src: 'F flag' }); }
    for (const m of fl.missed) if (m && Number.isFinite(+m.t) && !covered(+m.t)) ev.push({ kind: 'miss', t: +m.t, w: W.q, author: fl.pilot, src: 'Q flag' });
    // a person's latest tile on a stretch stands; two or more tricks, in the order they gave
    const tiles = []; for (const t of Object.values(tileRaw).sort((x, y) => (y.at || 0) - (x.at || 0))) { if (t.parts.length < 2 || tiles.some(o => o.author === t.author && Math.abs(o.a - t.a) < MOMENT && Math.abs(o.b - t.b) < MOMENT)) continue; tiles.push({ a: t.a, b: t.b, author: t.author, names: t.parts.sort((x, y) => x.order - y.order).map(x => x.name) }); }
    runs.push({ id: fl.id, pilot: fl.pilot, name: fl.name, map: fl.map, started: fl.started || null, src: fl.src, rows, world: opts.light ? null : worldOf(fl.map, fl.layout, fl.official), camTilt: fl.camTilt, own, ev, tiles, live: fl.events, T0, T1 });
  }
  if (!opts.noCap) capEvidence(runs);
  return { runs, grades, nFlights: flights.size, nLabelFiles: labelFiles.length };
}

// a pilot may not carry more than W.cap labels' worth on any one trick (over every run at once)
function capEvidence(runs) {
  const per = {}; for (const r of runs) for (const e of r.ev) if (e.kind === 'want' || e.kind === 'not') { const k = e.author + '|' + e.name; (per[k] = per[k] || []).push(e); }
  for (const list of Object.values(per)) { const tot = list.reduce((s, e) => s + e.w, 0); if (tot > W.cap) list.forEach(e => { e.w *= W.cap / tot; }); }
}

module.exports = { load, capEvidence, W, CONFIRM, consensus, backers, who, str, worldOf, trustedBy, tiltOf };
