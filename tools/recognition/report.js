'use strict';
const { summarize, early, late, match } = require('./matching');
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const pct = r => r == null ? '—' : Math.round(r * 100) + '%';

const sequenceLabels = {
  same: 'Exact match', order: 'Different order', extra: 'In order with extra calls',
  missed: 'Missing calls only', name: 'Different names', merge: 'Fewer calls in a replacement',
  split: 'More calls in a replacement', mixed: 'Mixed differences'
};

// One category per labelled sequence. A merge or split describes the alignment,
// without assuming which detector decision caused the difference.
function sequenceKind(seq) {
  if (seq.kind !== 'differs') return seq.kind;
  const kinds = new Set(seq.parts.map(p => p.kind));
  return kinds.size === 1 ? seq.parts[0].kind : 'mixed';
}

function sequenceCounts(runs) {
  const counts = Object.fromEntries(Object.keys(sequenceLabels).map(k => [k, 0]));
  for (const r of runs) for (const seq of r.sequences || []) counts[sequenceKind(seq)]++;
  return counts;
}

function sequenceReport(runs) {
  const counts = sequenceCounts(runs);
  const total = Object.values(counts).reduce((a,b) => a+b, 0);
  if (!total) return '';
  const labels = names => names.length ? names.map(esc).join(' → ') : 'No calls';
  const list = runs.flatMap(r => (r.sequences || []).map(seq =>
    `<article><strong>${sequenceLabels[sequenceKind(seq)]}</strong>
    <small>${esc(r.key)} · ${seq.a.toFixed(2)}–${seq.b.toFixed(2)} s</small>
    Labelled · ${labels(seq.names)}<br>Called · ${labels(seq.observed)}</article>`));
  return `<details><summary>Sequences · ${counts.same} of ${total} exact · ${counts.extra} in order with extra calls</summary>
    <p>${Object.keys(counts).filter(k => counts[k]).map(k => sequenceLabels[k] + ' (' + counts[k] + ')').join(' · ')}</p>
    <p>Calls in the timing allowance count here. Extra calls can be nearby movements. These categories describe differences, not their causes.</p>
    ${list.join('')}</details>`;
}

const missLabels = {
  shared: 'Same call assigned elsewhere', veto: 'Watcher veto', maybe: 'Tentative detection',
  early: 'Up to 1 s early beyond allowance', late: 'Up to 1 s late beyond allowance',
  other: 'Different call in window', quiet: 'No further clue'
};

// Attribute one primary observation per miss, in priority order. Sequence
// alignment gaps use the whole tile and are counted separately from labels.
function missEvidence(r, x, tile) {
  const start = x.a - early, end = x.b + late;
  const within = c => c.t >= start && c.t <= end;
  const same = c => c.name === x.name;
  const shared = !tile && r.events.find(c => same(c) && within(c) && c.review === 'matched');
  if (shared) return { kind:'shared', t:shared.t };
  for (const kind of ['veto','maybe']) {
    const signal = (r.signals || []).find(c => same(c) && within(c) && c.kind === kind);
    if (signal) return signal;
  }
  let nearest, gap = Infinity;
  for (const c of r.events) {
    if (!same(c) || within(c) || c.review === 'matched') continue;
    const d = Math.max(start - c.t, c.t - end);
    if (d <= 1 && d < gap) { nearest = c; gap = d; }
  }
  if (nearest) return { kind:nearest.t < start ? 'early' : 'late', t:nearest.t };
  // Other steps are expected in a tile and do not explain the gap.
  const other = !tile && r.events.find(c => !same(c) && within(c));
  return other ? { kind:'other', t:other.t, name:other.name } : { kind:'quiet' };
}

function missDiagnostics(runs, describe) {
  function group() {
    return { counts:Object.fromEntries(Object.keys(missLabels).map(k => [k,0])), tricks:new Map(), vetoes:new Map() };
  }
  const labels = group(), gaps = group();
  function record(g, r, x) {
    const clue = missEvidence(r, x, g === gaps);
    g.counts[clue.kind]++;
    if (!g.tricks.has(x.name)) g.tricks.set(x.name, group().counts);
    g.tricks.get(x.name)[clue.kind]++;
    if (clue.kind === 'veto') g.vetoes.set(clue.reason, (g.vetoes.get(clue.reason) || 0) + 1);
    if (describe) describe(r,x,clue,g === gaps);
  }
  for (const r of runs) {
    for (const x of r.results) if (x.status === 'miss') record(labels,r,x);
    for (const s of r.sequences || []) if (s.kind === 'differs')
      for (const p of s.parts) if (p.kind === 'missed')
        for (const name of p.said) record(gaps,r,{ name, a:s.a, b:s.b });
  }
  for (const g of [labels,gaps]) {
    g.tricks = Object.fromEntries(g.tricks);
    g.vetoes = Object.fromEntries(g.vetoes);
  }
  return { labels, gaps };
}

function missReport(runs) {
  const rows = [];
  missDiagnostics(runs, (r,x,c,tile) => {
    const info = [missLabels[c.kind], c.kind === 'other' && c.name, c.reason,
      c.t != null && c.t.toFixed(3) + ' s'].filter(Boolean).map(esc).join(' · ');
    rows.push(`<article><strong>${tile ? 'Sequence gap' : 'Miss'} · ${esc(x.name)}</strong>
      <small>${esc(r.key)} · ${x.a.toFixed(2)}–${x.b.toFixed(2)} s</small>${info}</article>`);
  });
  return rows.length ? `<details><summary>Investigate missed tricks and sequence gaps</summary>
    <p>One clue per observation, in priority order. Sequence gaps use the entire sequence window and can overlap individual misses.
    Nearby calls may belong to another movement. Other calls in the sequence are expected and ignored for gaps. These clues cannot establish causation.</p>
    ${rows.join('')}</details>` : '';
}

// One observation per missed label. Sequence gaps use the wider tile
// window and are kept separate, just as in missDiagnostics.
const stages = {
  unavailable:'No instrumentation', unseen:'No candidate observed', candidate:'Generated only',
  pending:'Reached pending', replaced:'Replaced while pending', commit:'Entered commit',
  veto:'Watcher vetoed', reviewed:'Passed review'
};
function recognitionDetails(runs, describe) {
  const rows = new Map();
  const blank = () => Object.fromEntries(Object.keys(stages).map(k => [k,0]));
  function row(name) {
    if (!rows.has(name)) rows.set(name, { name, misses:0, alternatives:new Map(), multiple:0,
      assignedOnly:0, noAlternative:0, labels:blank(), gaps:blank(),
      confirmation:[], offset:[], earlyBy:[], lateBy:[] });
    return rows.get(name);
  }
  for (const r of runs) {
    const byName = new Map();
    for (const s of r.signals || []) {
      if (!byName.has(s.name)) byName.set(s.name,[]);
      byName.get(s.name).push(s);
    }
    for (const e of r.events) if (Number.isFinite(e.latency))
      row(e.name).confirmation.push(e.latency);
    for (const x of r.results) if (x.status === 'hit' && x.b < 1e9)
      row(x.name).offset.push(r.events[x.call].t - x.b);
    missDiagnostics([r], (_,x,clue,tile) => {
      const a = x.a - early, b = x.b + late;
      const inside = e => e.t >= a && e.t <= b;
      const signals = (byName.get(x.name) || []).filter(inside);
      const stage = ['reviewed','veto','commit','replaced','pending','candidate']
        .find(k => signals.some(s => s.kind === k)) || (r.candidateAudit ? 'unseen' : 'unavailable');
      const d = row(x.name);
      (tile ? d.gaps : d.labels)[stage]++;
      const alternatives = new Set();
      if (!tile) {
        d.misses++;
        const others = r.events.filter(e => inside(e) && e.name !== x.name);
        for (const e of others) if (e.review !== 'matched') alternatives.add(e.name);
        if (!alternatives.size) d[others.length ? 'assignedOnly' : 'noAlternative']++;
        else if (alternatives.size > 1) d.multiple++;
        else {
          const [name] = alternatives;
          d.alternatives.set(name,(d.alternatives.get(name) || 0) + 1);
        }
        if (clue.kind === 'early') d.earlyBy.push(a - clue.t);
        if (clue.kind === 'late') d.lateBy.push(clue.t - b);
      }
      if (describe) describe(r,x,tile,stage,signals,alternatives);
    });
  }
  function ms(values) {
    if (!values.length) return null;
    values.sort((a,b) => a-b);
    const n = values.length;
    return { n, median:Math.round(500*(values[(n-1)>>1]+values[n>>1])),
      p90:Math.round(1000*values[Math.ceil(n*0.9)-1]) };
  }
  return [...rows.values()].map(d => ({ ...d, alternatives:Object.fromEntries(d.alternatives),
    confirmation:ms(d.confirmation), offset:ms(d.offset), earlyBy:ms(d.earlyBy), lateBy:ms(d.lateBy) }))
    .sort((a,b) => b.misses-a.misses);
}

function recognitionReport(runs) {
  const examples = [];
  const rows = recognitionDetails(runs,(r,x,tile,stage,signals,alternatives) => {
    const path = signals.slice(0,12).map(s => stages[s.kind] &&
      stages[s.kind] + (s.by ? ' by ' + s.by : '') + ' @ ' + s.t.toFixed(3)).filter(Boolean);
    examples.push(`<article><strong>${tile ? 'Sequence gap' : 'Miss'} · ${esc(x.name)}</strong>
      <small>${esc(r.key)} · ${x.a.toFixed(2)}–${x.b.toFixed(2)} s</small>
      ${stages[stage]}${alternatives.size ? ' · Other calls: ' + [...alternatives].map(esc).join(', ') : ''}
      <br>${path.map(esc).join(' → ')}${signals.length > 12 ? ' …' : ''}</article>`);
  });
  const pairs = rows.flatMap(d => Object.entries(d.alternatives).map(([name,n]) => [d.name,name,n]))
    .sort((a,b) => b[2]-a[2]);
  const time = v => v ? v.median + ' / ' + v.p90 + ' (' + v.n + ')' : '—';
  const table = (titles, data) => `<div class="scroller"><table><thead><tr>${titles.map(x=>'<th>'+x+'</th>').join('')}</tr></thead>
    <tbody>${data.map(cells=>'<tr>'+cells.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')}</tbody></table></div>`;
  const sum = key => rows.reduce((n,d) => n+d[key],0);
  return `<details><summary>Possible confusions · ${pairs.reduce((n,p)=>n+p[2],0)} misses with one alternative name</summary>
    <p>Calls assigned to another positive label are excluded. Each miss counts once. Nearby movements can be unrelated.
    Multiple names · ${sum('multiple')} · Only assigned alternatives · ${sum('assignedOnly')} · No different call · ${sum('noAlternative')}</p>
    ${table(['Expected','Other call','Misses'],pairs)}</details>
    <details><summary>Candidate stages · ${examples.length} observations</summary>
    <p>Furthest same-name stage seen in the allowed window. Different attempts can overlap. Direct calls may bypass the candidate pool.
    Gaps use the entire sequence. Times are in seconds. Up to twelve observations are shown per window.</p>
    ${examples.join('')}</details>
    <details><summary>Timing by trick · median / 90th percentile in ms (count)</summary>
    <p>Confirmation measures time from the detector’s estimated finish to its call, where available.
    Matched offset is call time minus label end. Early and late values measure the extra time beyond the scoring allowance for misses classified as early or late in 2B, up to one second.</p>
    ${table(['Trick','Confirmation','Matched offset','Early by','Late by'],rows.map(d =>
      [d.name,time(d.confirmation),time(d.offset),time(d.earlyBy),time(d.lateBy)]))}</details>`;
}

// A paired timing experiment. Re-use each matched or unmatched call exactly
// once. Only the two target names move, with the original one-to-one matcher.
function timingStudy(runs, describe) {
  const targets = ['Split S',"Rubik's Cube"];
  const direct = new Map();
  const rows = targets.map(name => ({ name, hits:0, misses:0, gained:0, lost:0,
    addedRejections:0, removedRejections:0, camera:0, pool:0, unknown:0,
    gainedCamera:0, gainedPool:0, cameraWaitMs:[], poolWaitMs:[],
    missedView:{ called:0, suppressed:0, ready:0, ended:0, opened:0, absent:0 },
    waitChecks:{}, missedLongHold:0, missedSplitShape:0, unseenWithView:0 }));
  for (const r of runs) {
    const signals = r.signals || [];
    const moved = r.events.map(e => {
      if (e.route && e.route !== 'pool') direct.set(e.name,(direct.get(e.name) || 0)+1);
      const d = rows.find(x => x.name === e.name);
      if (!d) return e;
      const wait = e.route === 'camera' ? e.cameraWait : e.latency;
      if (!Number.isFinite(wait) || wait < 0) { d.unknown++; return e; }
      const route = e.route === 'camera' ? 'camera' : 'pool';
      d[route]++;
      d[route+'WaitMs'].push(Math.round(wait*1000));
      return { ...e, t:e.t-wait, route };
    });
    const after = match(r.results,moved).results;
    r.results.forEach((x,i) => {
      const d = rows.find(v => v.name === x.name);
      if (!d) return;
      const y = after[i];
      if (x.kind !== 'want') {
        if (x.status !== y.status) d[y.status === 'rejected' ? 'addedRejections' : 'removedRejections']++;
        return;
      }
      if (x.status === 'hit') {
        d.hits++;
        if (y.status === 'miss') d.lost++;
      } else {
        d.misses++;
        const local = signals.filter(s => s.name === x.name && s.t >= x.a-early && s.t <= x.b+late);
        const has = kind => local.some(s => s.kind === kind);
        const view = has('viewCall') ? 'called' : has('viewSuppressed') ? 'suppressed' :
          has('viewReady') ? 'ready' : has('viewEnded') ? 'ended' : has('viewOpened') ? 'opened' : 'absent';
        d.missedView[view]++;
        if (view !== 'absent' && r.candidateAudit &&
            !['candidate','pending','replaced','commit','veto','reviewed'].some(has)) d.unseenWithView++;
        for (const reason of new Set(local.filter(s => s.kind === 'wait').map(s => s.reason)))
          d.waitChecks[reason] = (d.waitChecks[reason] || 0) + 1;
        if (local.some(s => s.kind === 'pending' && s.hold > late)) d.missedLongHold++;
        if (has('splitShape') && !has('openSplit')) d.missedSplitShape++;
        if (y.status === 'hit') {
          d.gained++;
          if (moved[y.call].route === 'camera') d.gainedCamera++;
          if (moved[y.call].route === 'pool') d.gainedPool++;
        }
        if (describe) describe(r,x,view,local,y.call == null ? null : moved[y.call]);
      }
    });
  }
  for (const d of rows) for (const k of ['cameraWaitMs','poolWaitMs']) {
    const a = d[k].sort((a,b) => a-b), n = a.length;
    d[k] = n ? { n, median:Math.round((a[(n-1)>>1]+a[n>>1])/2), p90:a[Math.ceil(n*0.9)-1] } : null;
  }
  return { targets:rows, directCalls:Object.fromEntries(direct) };
}

function cubeComparison(runs) {
  const totals = { flights:0, gained:0, lost:0, addedRejections:0, removedRejections:0,
    repeatsDelta:0, callsDelta:0, sequencesGained:0, sequencesLost:0 };
  const tricks = new Map();
  const count = (r,review) => r.events.filter(e => e.review === review).length;
  for (const r of runs) {
    if (!r.cubeTrial) continue;
    totals.flights++;
    const next = { ...match(r.results,r.cubeTrial.filter(c => !c.open && c.name !== 'near' && c.name !== 'Crash')) };
    totals.repeatsDelta += count(next,'possible repeat') - count(r,'possible repeat');
    totals.callsDelta += next.events.length-r.events.length;
    for (const s of r.sequences || []) {
      const names = next.events.filter(e => e.t >= s.a-early && e.t <= s.b+late).map(e => e.name);
      const exact = names.length === s.names.length && names.every((v,i) => v === s.names[i]);
      if (exact !== (s.kind === 'same')) totals[exact ? 'sequencesGained' : 'sequencesLost']++;
    }
    r.results.forEach((x,i) => {
      const y = next.results[i];
      if (x.status === y.status) return;
      const key = { hit:'gained',miss:'lost',rejected:'addedRejections',avoided:'removedRejections' }[y.status];
      totals[key]++;
      if (!tricks.has(x.name)) tricks.set(x.name,{ gained:0,lost:0,addedRejections:0,removedRejections:0 });
      tricks.get(x.name)[key]++;
    });
  }
  return { ...totals, tricks:Object.fromEntries(tricks) };
}

function timingReport(runs) {
  const trial = cubeComparison(runs);
  const notes = [];
  const study = timingStudy(runs,(r,x,view,local,e) => {
    const path = local.filter(s => s.kind.startsWith('view') || s.kind === 'pending' || s.kind === 'splitShape' || s.kind === 'wait')
      .slice(0,12).map(s => (s.kind === 'wait' ? s.reason : s.kind) + ' at ' + s.t.toFixed(3) + ' s' +
        (s.hold != null ? ' (hold ' + Math.round(1000*s.hold) + ' ms)' : ''));
    notes.push(`<article><strong>${esc(x.name)} · ${e ? 'matched at finish' : 'still missed'}</strong>
      <small>${esc(r.key)} · ${x.a.toFixed(2)}–${x.b.toFixed(2)} s</small>
      Camera · ${view}${e ? ' · ' + esc(e.route) + ' finish at ' + e.t.toFixed(3) + ' s' : ''}
      <br>${path.map(esc).join(' → ')}</article>`);
  });
  return `<details><summary>3A · Cube replay experiment · ${trial.flights} affected flights</summary>
    <p>Skip only the wait for another segment on Rubik’s Cube. All other rules stay active. Deltas cover every trick on affected flights.</p>
    <p>Gained ${trial.gained} · Lost ${trial.lost} · Added rejections ${trial.addedRejections} · Removed rejections ${trial.removedRejections}
    · Change in repeats ${trial.repeatsDelta} · Change in calls ${trial.callsDelta}
    · Exact sequences gained ${trial.sequencesGained} · Lost ${trial.sequencesLost}</p>
    ${Object.entries(trial.tricks).map(([name,x]) => `<article>${esc(name)} · ${x.gained} gained · ${x.lost} lost · ${x.addedRejections} added rejections · ${x.removedRejections} removed</article>`).join('')}</details>
    <details><summary>3A · Finish time versus call time</summary>
    <p>The experiment moves calls with known delays to the detector’s estimated finish, keeping the same scoring allowances.
    Official scores above use call time. A gain may reflect a different nearby movement. Camera observations can overlap.</p>
    ${study.targets.map(d => `<article><strong>${esc(d.name)} · ${d.hits} hits and ${d.misses} misses</strong>
      Gains ${d.gained} · Losses ${d.lost} · Added rejections ${d.addedRejections} · Removed rejections ${d.removedRejections}
      <br>Camera activity in ${d.unseenWithView} previously unseen windows · Long initial holds in ${d.missedLongHold} misses</article>`).join('')}
    ${notes.join('')}</details>`;
}

function section(runs, catalog, id) {
  const rows = summarize(runs, catalog);
  const sum = k => rows.reduce((s,r) => s + r[k], 0);
  const details = new Map();
  function note(name, msg) {
    if (!details.has(name)) details.set(name, []);
    details.get(name).push(msg);
  }
  for (const r of runs) {
    const where = [r.key, r.map, r.tilt == null ? '' : r.tilt + '°', r.group].filter(Boolean).join(' · ');
    for (const x of r.results) {
      const when = x.b >= 1e9 ? 'whole clip' : x.a.toFixed(2) + '–' + x.b.toFixed(2) + ' s';
      const obs = x.call == null ? '' : ' · call at ' + r.events[x.call].t.toFixed(3) + ' s';
      const alt = x.alternatives ? ' · nearby calls: ' + (x.alternatives.join(', ') || 'none') : '';
      note(x.name, [x.status, when + obs + alt, where]);
    }
    for (const e of r.events) if (e.review === 'possible repeat')
      note(e.name, ['check repeat', e.t.toFixed(3) + ' s · paired with ' + r.events[e.pairedWith].t.toFixed(3) + ' s', where]);
  }
  const notes = runs.flatMap(r => r.warnings.map(w => {
    const times = (w.rows || []).map(i => {
      const x = r.raw[i];
      return [x.target || 'unassigned', '→', x.actual, Number(x.a).toFixed(2) + '–' + Number(x.b).toFixed(2) + ' s'].join(' ');
    });
    return [r.key, w.reason, ...times].join(' · ');
  }));
  const cards = [[runs.length,'Episodes'], [sum('hit') + ' / ' + (sum('hit') + sum('miss')), 'Confirmed tricks found'],
    [sum('rejected') + ' / ' + (sum('rejected') + sum('avoided')), 'Rejected calls repeated'], [sum('repeats'), 'Possible extra calls']];
  return `<section id="s${id}" ${id ? 'hidden' : ''}>
  <div class="cards">${cards.map(([n,k]) => `<div><b>${n}</b>${k}</div>`).join('')}</div>
  <p>${sum('unreviewed')} calls without a matching decision. These do not count as errors.</p>
  ${sequenceReport(runs)}
  ${timingReport(runs)}
  ${recognitionReport(runs)}
  ${missReport(runs)}
  ${notes.length ? '<details><summary>Review ' + notes.length + ' source or timing warnings</summary>' +
    notes.map(n => '<article>' + esc(n) + '</article>').join('') + '</details>' : ''}
  <div class="scroller"><table><thead><tr><th>Trick / expand for evidence</th><th>Pilots</th><th>Hits</th><th>Misses</th><th>Recall</th><th>Weighted</th><th>Rejected again</th><th>Check repeats</th></tr></thead>
  <tbody>${rows.map(r => {
    const list = details.get(r.name) || [];
    const name = esc(r.name);
    const cell = list.length ? `<details><summary>${name}</summary>${list.map(([status,when,where]) =>
      `<article><strong>${esc(status)}</strong> · ${esc(when)}<small>${esc(where)}</small></article>`).join('')}</details>` : name;
    return `<tr data-name="${name}" data-issues="${r.miss+r.rejected+r.repeats}" data-reviewed="${list.length}">
    <td>${cell}</td><td>${r.pilots || '—'}</td><td>${r.hit}</td><td class="${r.miss?'warn':''}">${r.miss}</td>
    <td>${pct(r.recall)}</td><td>${pct(r.weightedRecall)}</td><td>${r.rejected + r.avoided ? r.rejected+' / '+(r.rejected+r.avoided) : '—'}</td><td>${r.repeats}</td></tr>`;
  }).join('')}</tbody></table></div></section>`;
}
module.exports = function report(a, scope = '') {
  const sources = [...new Set(a.runs.map(r => r.source))].sort((x,y) => Number(y==='community') - Number(x==='community'));
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>OPW · Recognition audit</title><style>
*{box-sizing:border-box}body{background:#0c151e;color:#edf5fc;font:15px/1.5 system-ui;margin:0 auto;padding:4vw;max-width:1360px}
header,small,p,.cards{color:#aec3d4}header{font: bold 13px monospace;letter-spacing:2px;color:#80edc8}
h1{font-size:clamp(30px,5vw,52px);margin:12px 0;letter-spacing:-1.4px}p{max-width:920px}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(175px,1fr));gap:12px;margin:24px 0 12px}
.cards div,select,input{border:1px solid #344453;background:#152431;border-radius:9px;padding:16px}
.cards b{display:block;font:600 29px system-ui;color:white}nav{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
select,input{font:inherit;color:white;padding:9px 14px;max-width:100%}.scroller{overflow:auto}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}
td,th{padding:12px 9px;border-bottom:1px solid #2b3a47;text-align:right;vertical-align:top;white-space:nowrap}
th{font-size:13px;color:#aec3d4}td:first-child,th:first-child{text-align:left;white-space:normal;min-width:245px}
summary{color:#80edc8;cursor:pointer;font-weight:600}article{margin:10px 0;padding:9px;background:#152431;font-size:13px;overflow-wrap:anywhere}
small{display:block}.warn{color:#ffc483}tr:hover{background:#111f2a}footer{margin-top:32px}
</style><body><header>OPEN PRO WHOOPER &nbsp; / &nbsp; OFFLINE EVALUATION</header>
<h1>Recognition audit</h1>
<p>${esc(scope)} ${a.manifest.length} input files · ${a.issues.length} input or replay issues · evidence ${a.fingerprint.slice(0,12)}</p>
${a.coverage?.reviewedIds ? '<p>Matched recordings for ' + a.coverage.matchedIds + ' of ' + a.coverage.reviewedIds + ' reviewed flight IDs. The input includes ' + a.coverage.flightIds + ' unique flight IDs.</p>' : ''}
<nav><select aria-label="Source" id="source">${sources.map((s,i)=>`<option value="${i}">${esc(s)}</option>`).join('')}</select>
<input type="search" aria-label="Find a trick" id="query" placeholder="Find a trick">
<select aria-label="Show rows" id="filter"><option value="reviewed">Reviewed tricks</option><option value="issues">Needs review</option><option value="all">All tricks</option></select></nav>
${sources.map((s,i) => section(a.runs.filter(r => r.source === s), a.catalog, i)).join('')}
<footer><h2>Reading the results</h2>
<p>Recall counts matches among confirmed examples. Weighted recall applies evidence weights. A dash means there is no usable denominator. A small sample can give a misleading percentage. Source totals stay fixed when filtering tricks.</p>
<p>Rejected again counts explicit negative decisions where the detector still called that name. Extra calls near a match need human review. Nearby calls may belong to other movements. These figures describe selected labels, not precision across all flying.</p>
<p>Expand a trick for episode IDs and replay times. Group names indicate proposed pilot partitions only. The current model may have seen these examples.</p>
${a.issues.length ? '<details><summary>Coverage notes</summary>' + a.issues.map(x=>'<p>'+esc(x.reason)+' · input '+esc(x.file ?? x.files ?? x.sources)+'</p>').join('')+'</details>' : ''}
</footer><script>
const get = id => document.getElementById(id);
function update(){
 const term=get('query').value.toLowerCase(), filter=get('filter').value;
 document.querySelectorAll('section').forEach(s => s.hidden = s.id !== 's'+get('source').value);
 document.querySelectorAll('tbody tr[data-name]').forEach(r => r.hidden = !r.dataset.name.toLowerCase().includes(term) ||
   (filter !== 'all' && !Number(r.dataset[filter])));
}
document.querySelectorAll('input,select').forEach(el => el.addEventListener('input',update));
update();
</script></body></html>`;
};

module.exports.sequenceCounts = sequenceCounts;
module.exports.missDiagnostics = missDiagnostics;
module.exports.recognitionDetails = recognitionDetails;
module.exports.timingStudy = timingStudy;
module.exports.cubeComparison = cubeComparison;
