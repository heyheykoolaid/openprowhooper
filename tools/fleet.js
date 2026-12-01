// Which shared flights a long job re-flies, shared by tools/community.js and tools/library.js (2026-12-01).
// prescan: every flight in the data in the order load() meets them, which carry labels or flags, how big each trace is, and its
// day / map / pilot. choose: every labelled or flagged flight plus a rolling sample of unlabelled ones: --plain (60) of the
// flights from the last --plain-days (14) before the newest flight in the data, only on maps pilots can fly now (not hidden), at
// most --plain-per (5) a pilot, picked in the order of a hash of the flight id so the same data always gives the same sample
// (whatever --jobs is). --plain=all keeps every flight. share: the chosen flights split over N workers by trace size.
const fs = require('fs');
const hashId = id => {
  let h = 2166136261;
  for (const ch of String(id)) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h;
};
function prescan(files) {
  const order = [], seen = new Set(), size = new Map(), useful = new Set(), labelled = new Set(), meta = new Map();
  for (const f of files) {
    let j;
    try { j = JSON.parse(fs.readFileSync(f, 'utf8')); } catch { continue; }
    if (!j || typeof j !== 'object') continue;
    const items = j.format === 'pro-whooper-telemetry-bundle/1' && Array.isArray(j.items) ? j.items.map(x => x && x.payload).filter(Boolean) : [j];
    for (const p of items) {
      const id = p.format === 'pro-whooper-flight/1' && typeof p.id === 'string' && p.trace && p.map !== 'training' ? p.id
        : p.format === 'pro-whooper-score/1' && typeof p.flight === 'string' && p.trace ? p.flight : null;
      if (id && !seen.has(id)) {
        seen.add(id); order.push(id); size.set(id, JSON.stringify(p.trace).length);
        const day = (/(\d{4}-\d\d-\d\d)/.exec(f) || [])[1] || (typeof p.started === 'string' ? p.started.slice(0, 10) : '');
        meta.set(id, { day, map: typeof p.map === 'string' ? p.map : '', who: String(p.name || p.pilot || '?').trim().toLowerCase() });
        if ((Array.isArray(p.events) && p.events.some(e => e && e.flagged)) || (Array.isArray(p.missed) && p.missed.length)) useful.add(id);
      }
      if (p.format === 'pro-whooper-flight-labels/1' && typeof p.flight === 'string' && Array.isArray(p.labels) && p.labels.length) labelled.add(p.flight);
    }
  }
  for (const id of labelled) if (seen.has(id)) useful.add(id);
  return { order, size, useful, meta };
}
// o: { plain: '60' | 'all', days: 14, per: 5, maps: Sim.MAPS }
function choose(pre, o) {
  const plainAll = pre.order.filter(id => !pre.useful.has(id));
  if (o.plain === 'all') return { ids: new Set([...pre.useful, ...plainAll]), plain: plainAll, plainAll: plainAll.length };
  const n = Math.max(0, +o.plain || 0), days = [...pre.meta.values()].map(m => m.day).filter(Boolean).sort(), last = days[days.length - 1];
  const from = last ? new Date(Date.parse(last + 'T00:00:00Z') - o.days * 864e5).toISOString().slice(0, 10) : '';
  const open = id => {
    const m = pre.meta.get(id) || {}, M = o.maps && o.maps[m.map];
    return (!from || (m.day && m.day > from)) && (!m.map || (M && !M.hidden));
  };
  const per = new Map(), plain = [];
  for (const id of plainAll.filter(open).sort((a, b) => hashId(a) - hashId(b) || (a < b ? -1 : 1))) {
    if (plain.length >= n) break;
    const who = (pre.meta.get(id) || {}).who || '?', k = per.get(who) || 0;
    if (k >= o.per) continue;
    per.set(who, k + 1); plain.push(id);
  }
  return { ids: new Set([...pre.useful, ...plain]), plain, plainAll: plainAll.length, pilots: per.size, from };
}
// the chosen flights over J workers, biggest first onto the lightest worker
function share(pre, ids, J) {
  const list = pre.order.filter(id => ids.has(id)), n = Math.min(J, Math.max(1, list.length)), out = Array.from({ length: n }, () => ({ ids: [], load: 0 }));
  for (const id of list.slice().sort((a, b) => pre.size.get(b) - pre.size.get(a))) {
    const s = out.reduce((m, x) => (x.load < m.load ? x : m));
    s.ids.push(id); s.load += pre.size.get(id);
  }
  return out;
}
module.exports = { hashId, prescan, choose, share };
