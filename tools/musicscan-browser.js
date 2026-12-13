// byTe_me Radio BPM scan (bob, 2026-12-13). Paste into the browser console on any https://archive.org page (archive.org is
// not reachable from the cloud box). Measures every MP3 of the three Infinity Loops items from a ~40 s slice of its middle and
// keeps the results in localStorage 'bpmscan' (so it can be stopped and run again); when S4.fin is true, run
//   copy(localStorage.getItem('bpmscan'))
// save it as scan.json and run: node tools/musicinfo.js scan.json --write
// Two at a time, straight to each item's d1 / d2 server: the archive.org/download redirect fails CORS preflights under load. Range
// ends must be whole numbers (a half byte gets a 416 page). No timers: a hidden tab throttles them to about one a minute.
window.BPMX = {
  async slice(url, size, len) {
    const mid = Math.floor(size * 0.45), span = Math.min(Math.floor((size * 40) / Math.max(len || 240, 60)), 1200000);
    const a = Math.max(0, Math.floor(mid - span / 2)), b = Math.min(size - 1, a + span);
    return await (await fetch(url, { headers: { Range: `bytes=${a}-${b}` } })).arrayBuffer();
  },
  // start at the first of three MP3 frames in a row (a slice cut mid-frame often will not decode)
  sync(buf) {
    const b = new Uint8Array(buf), BR = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320], SR = [44100, 48000, 32000];
    const len = i => {
      if (b[i] !== 0xff || (b[i + 1] & 0xfe) !== 0xfa) return 0;
      const br = BR[b[i + 2] >> 4], sr = SR[(b[i + 2] >> 2) & 3];
      return br && sr ? Math.floor((144000 * br) / sr) + ((b[i + 2] >> 1) & 1) : 0;
    };
    for (let i = 0; i < Math.min(b.length - 4, 20000); i++) { const l = len(i); if (l && len(i + l) && len(i + l + len(i + l))) return buf.slice(i); }
    return buf;
  },
  async decode(buf) { return await new OfflineAudioContext(1, 22050 * 50, 22050).decodeAudioData(this.sync(buf)); },
  // onsets: rises in log energy below ~150 Hz and of the first difference (the highs), 100 a second; a comb over 60-200 BPM
  // (beats 1, 2 and 4 ahead and the half beat), weighted toward ~125 BPM so half / double readings lose to the likelier one
  tempo(ab) {
    const x = ab.getChannelData(0), sr = ab.sampleRate, hop = Math.round(sr / 100), n = Math.floor(x.length / hop);
    const lo = new Float32Array(n), hi = new Float32Array(n);
    let lp = 0, prev = 0; const k = Math.exp((-2 * Math.PI * 150) / sr);
    for (let i = 0; i < n; i++) {
      let el = 0, eh = 0;
      for (let j = i * hop; j < (i + 1) * hop; j++) { const v = x[j]; lp = lp * k + v * (1 - k); el += lp * lp; const h = v - prev; prev = v; eh += h * h; }
      lo[i] = Math.log(1e-6 + el); hi[i] = Math.log(1e-6 + eh);
    }
    const on = new Float32Array(n);
    for (let i = 1; i < n; i++) on[i] = Math.max(0, lo[i] - lo[i - 1]) + Math.max(0, hi[i] - hi[i - 1]);
    let m = 0; for (let i = 0; i < n; i++) m += on[i]; m /= n;
    for (let i = 0; i < n; i++) on[i] -= m;
    const at = (t) => { const i = Math.floor(t), f = t - i; return on[i] * (1 - f) + (on[i + 1] || 0) * f; };
    const fps = sr / hop, res = [];
    for (let bpm = 60; bpm <= 200; bpm += 0.5) {
      const L = (60 * fps) / bpm; let s = 0;
      for (let i = 0; i + 4 * L < n; i++) s += on[i] * (at(i + L) + 0.5 * at(i + 2 * L) + 0.25 * at(i + 4 * L) + 0.25 * at(i + L / 2));
      res.push([bpm, s * Math.exp(-0.5 * Math.pow(Math.log2(bpm / 125) / 0.9, 2))]);
    }
    res.sort((p, q) => q[1] - p[1]);
    const best = res[0], mean = res.reduce((s, p) => s + Math.max(0, p[1]), 0) / res.length, alt = res.find(p => Math.abs(p[0] - best[0]) > 6);
    return { bpm: best[0], conf: +(best[1] / (mean || 1)).toFixed(2), alt: alt ? alt[0] : null };
  }
};
window.S4 = { done: JSON.parse(localStorage.getItem('bpmscan') || '{}'), err: {}, stop: false, fin: false };
(async () => {
  const done = S4.done; let all = [];
  for (const k of [1, 2, 3]) {
    const id = 'infinityloops-free-to-use-music-' + k, j = await fetch('https://archive.org/metadata/' + id).then(r => r.json());
    all = all.concat(j.files.filter(f => /\.mp3$/i.test(f.name) && !/\//.test(f.name)).map(f => [id, f, [j.d1, j.d2], j.dir, 0]));
  }
  const q = all.filter(([id, f]) => !done[id + '/' + f.name]); let turn = 0;
  async function worker() {
    while (q.length && !S4.stop) {
      const it = q.shift(), [id, f, hosts, dir] = it, key = id + '/' + f.name;
      try {
        const buf = await BPMX.slice('https://' + hosts[turn++ % 2] + dir + '/' + encodeURIComponent(f.name), +f.size, +f.length);
        if (buf.byteLength < 30000 && +f.size > 100000) throw new Error('short ' + buf.byteLength);
        const ab = await BPMX.decode(buf);
        done[key] = { ...BPMX.tempo(ab), sec: +ab.duration.toFixed(1) }; delete S4.err[key];
      } catch (e) { S4.err[key] = String(e); if (++it[4] < 4) q.push(it); }
      if (Object.keys(done).length % 25 === 0) localStorage.setItem('bpmscan', JSON.stringify(done));
    }
  }
  await Promise.all([worker(), worker()]);
  localStorage.setItem('bpmscan', JSON.stringify(done)); S4.fin = true;
})();
