// Flight telemetry packing (format pro-whooper-flight/1). Pure JS: runs in the browser and in Node (tools/flights.js,
// test/flightlog.js). A run is the game's 100 Hz trace (TRACE_COLS). Raw JSON is ~3 MB for three minutes, so the trace
// is stored column by column as scaled integers, delta coded (second differences for position and attitude, which
// move smoothly), zigzag varints, then deflate and base64: roughly 60-80 KB a minute.
(function (root) {
  // integer scale per column; anything not listed is stored as a whole number
  const SCALE = {
    t: 1e3,
    x: 1e4,
    y: 1e4,
    z: 1e4,
    qw: 1e4,
    qx: 1e4,
    qy: 1e4,
    qz: 1e4,
    thr: 1e3,
    cnx: 1e3,
    cny: 1e3,
    cnz: 1e3,
    cImpact: 1e2,
    vx: 1e2,
    vy: 1e2,
    vz: 1e2,
    rollStick: 1e3,
    pitchStick: 1e3,
    yawStick: 1e3
  };
  const ORDER2 = new Set(['x', 'y', 'z', 'qw', 'qx', 'qy', 'qz']);
  const ENC = 'cols-delta-varint/1';

  function encode(rows, cols) {
    const out = [];
    const n = rows.length;
    for (let c = 0; c < cols.length; c++) {
      const s = SCALE[cols[c]] || 1,
        o2 = ORDER2.has(cols[c]);
      let p1 = 0,
        p2 = 0;
      for (let i = 0; i < n; i++) {
        const v = Math.round((rows[i][c] || 0) * s);
        let d = o2 ? v - 2 * p1 + p2 : v - p1;
        p2 = p1;
        p1 = v;
        // zigzag, then base-128 varint (values stay far inside 2^31 at these scales, but use arithmetic to be safe)
        let z = d < 0 ? -2 * d - 1 : 2 * d;
        while (z >= 128) {
          out.push(z % 128 | 128);
          z = Math.floor(z / 128);
        }
        out.push(z);
      }
    }
    return Uint8Array.from(out);
  }
  function decode(bytes, cols, n) {
    const rows = Array.from({ length: n }, () => new Array(cols.length));
    let k = 0;
    for (let c = 0; c < cols.length; c++) {
      const s = SCALE[cols[c]] || 1,
        o2 = ORDER2.has(cols[c]);
      let p1 = 0,
        p2 = 0;
      for (let i = 0; i < n; i++) {
        let z = 0,
          m = 1,
          b;
        do {
          if (k >= bytes.length) throw new Error('flight trace is cut short');
          b = bytes[k++];
          z += (b & 127) * m;
          m *= 128;
        } while (b & 128);
        const d = z % 2 ? -(z + 1) / 2 : z / 2,
          v = o2 ? d + 2 * p1 - p2 : d + p1;
        p2 = p1;
        p1 = v;
        rows[i][c] = s === 1 ? v : v / s;
      }
    }
    return rows;
  }
  const b64 = bytes => {
    if (typeof Buffer !== 'undefined') return Buffer.from(bytes).toString('base64');
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  };
  const unb64 = str => {
    if (typeof Buffer !== 'undefined') return new Uint8Array(Buffer.from(str, 'base64'));
    const bin = atob(str),
      a = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  };
  async function pipe(bytes, stream) {
    const w = stream.writable.getWriter();
    w.write(bytes);
    w.close();
    const parts = [];
    const r = stream.readable.getReader();
    let len = 0;
    for (;;) {
      const { done, value } = await r.read();
      if (done) break;
      parts.push(value);
      len += value.length;
    }
    const out = new Uint8Array(len);
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  }
  // -> { enc, hz, cols, rows, data } ; deflate when the platform has it (every current browser, Node 18+)
  async function pack(rows, cols, hz) {
    const raw = encode(rows, cols);
    let data = raw,
      enc = ENC;
    if (typeof CompressionStream !== 'undefined') {
      try {
        data = await pipe(raw, new CompressionStream('deflate-raw'));
        enc = ENC + '+deflate';
      } catch {
        data = raw;
        enc = ENC;
      }
    }
    return { enc, hz, cols, rows: rows.length, data: b64(data) };
  }
  async function unpack(tr) {
    if (!tr || typeof tr.data !== 'string' || !tr.enc || tr.enc.split('+')[0] !== ENC) throw new Error('unknown flight trace encoding');
    let bytes = unb64(tr.data);
    if (tr.enc.endsWith('+deflate')) bytes = await pipe(bytes, new DecompressionStream('deflate-raw'));
    return decode(bytes, tr.cols, tr.rows);
  }
  // small numbers about a run that are useful without unpacking the trace
  function summary(rows, cols, hz) {
    const ix = k => cols.indexOf(k),
      A = ix('armed'),
      C = ix('crashed'),
      R = [ix('rollRate'), ix('pitchRate'), ix('yawRate')],
      V = [ix('vx'), ix('vy'), ix('vz')];
    let armed = 0,
      crashes = 0,
      was = 0,
      vmax = 0;
    const peak = [0, 0, 0];
    for (const r of rows) {
      if (r[A]) armed++;
      if (r[C] && !was) crashes++;
      was = r[C];
      for (let i = 0; i < 3; i++) peak[i] = Math.max(peak[i], Math.abs(r[R[i]] || 0));
      if (V[0] >= 0) vmax = Math.max(vmax, Math.hypot(r[V[0]] || 0, r[V[1]] || 0, r[V[2]] || 0));
    }
    return {
      seconds: +(rows.length / hz).toFixed(1),
      armedSeconds: +(armed / hz).toFixed(1),
      crashes,
      peakRates: peak,
      topSpeed: +vmax.toFixed(2)
    };
  }
  // ---- The map a flight was flown on (bob's job board, 2026-12-26: rebuilt maps made old flights read differently). `mapPrint`
  // boils a built world down to two fingerprints: `solid`, everything the quad can hit or feel, whatever order or object it belongs
  // to; and `tags`, every object with its exact id, name and what the detector reads on it, tied to its own shapes. What is only drawn
  // is in neither. Numbers are rounded to 0.01 mm so a browser and Node agree; the odd offset keeps round numbers off the rounding edge.
  const PRINT_V = 1,
    PRINT_WORLD = ['groundHoles', 'groundSurf', 'fields', 'iceZones', 'portals'],
    PRINT_SKIP = new Set([
      'prims',
      'vis',
      'grp',
      'editKey',
      'added',
      'addIdx',
      'helperAdd',
      'float',
      'light',
      'lightColor',
      'lightPower',
      'lightRange',
      'strobe',
      'railGlow'
    ]);
  const num = v => (Number.isFinite(v) ? String(Math.floor(v * 1e5 + 0.637)) : 'x'),
    pt = v => num(v.x) + ',' + num(v.y) + ',' + num(v.z);
  function plain(v) {
    if (typeof v === 'number') return num(v);
    if (typeof v === 'string') return JSON.stringify(v);
    if (typeof v === 'boolean') return v ? 'T' : 'F';
    if (Array.isArray(v)) return '[' + v.map(plain).join() + ']';
    if (v && typeof v === 'object')
      return (
        '{' +
        Object.keys(v)
          .filter(k => k[0] !== '_' && v[k] != null && typeof v[k] !== 'function')
          .sort()
          .map(k => k + ':' + plain(v[k]))
          .join() +
        '}'
      );
    return '';
  }
  // 64 bits as 16 hex digits (two 32-bit lanes): to tell versions apart, not a secret
  function print64(parts) {
    let a = 0xdeadbeef,
      b = 0x41c6ce57;
    for (const s of parts) {
      for (let i = 0; i < s.length; i++) {
        const c = s.charCodeAt(i);
        a = Math.imul(a ^ c, 2654435761);
        b = Math.imul(b ^ c, 1597334677);
      }
      a = Math.imul(a ^ 10, 2654435761);
      b = Math.imul(b ^ 10, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (b >>> 0).toString(16).padStart(8, '0') + (a >>> 0).toString(16).padStart(8, '0');
  }
  const shapeOf = p =>
    (p.type === 'box'
      ? 'b' + pt(p.c) + ';' + pt(p.h) + ';' + p.m.map(num).join()
      : p.type === 'capsule'
        ? 'c' + pt(p.a) + ';' + pt(p.b) + ';' + num(p.r)
        : 's' + pt(p.c) + ';' + num(p.r)) + (p.surf ? plain(p.surf) : '');
  function mapPrint(w) {
    const shapes = new Map(w.prims.map(p => [p, shapeOf(p)])),
      feel = PRINT_WORLD.filter(k => w[k] != null).map(k => k + plain(w[k]));
    const tags = w.objs.map(o => {
      const own = {};
      for (const k of Object.keys(o)) if (!PRINT_SKIP.has(k)) own[k] = o[k];
      if (o.round && o.obstacle) own.obstacle = { ...o.obstacle, a: null, b: null, floor: null }; // the detector turns a round thing's line to face each approach (and drops its floor): not the map's
      return plain(own) + (o.prims || []).map(p => (p.leaf ? 'L' : '') + (shapes.get(p) || shapeOf(p))).join('|');
    });
    return {
      v: PRINT_V,
      solid: print64([...shapes.values()].sort().concat(feel)),
      tags: print64(tags.concat(w.goals ? plain(w.goals) : [])),
      objs: w.objs.length,
      prims: w.prims.length
    };
  }
  // what a flight (or a posted run) says about its map, and how a world built now compares with it: 'same', 'tags' (the same solid
  // things, but renumbered, renamed or read differently), 'solid' (something to hit has changed), or 'unknown' (flown before
  // flights carried this, or a fingerprint made another way)
  const flownOn = p => (p && ((p.summary && p.summary.world) || (p.totals && p.totals.world))) || null;
  function mapMatch(p, w) {
    const a = flownOn(p);
    if (!a || a.v !== PRINT_V || typeof a.solid !== 'string' || typeof a.tags !== 'string') return 'unknown';
    const b = mapPrint(w);
    return a.solid !== b.solid ? 'solid' : a.tags !== b.tags ? 'tags' : 'same';
  }
  root.FlightLog = { ENC, SCALE, encode, decode, pack, unpack, summary, PRINT_V, print64, plain, mapPrint, mapMatch, flownOn };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.FlightLog;
})(typeof window !== 'undefined' ? window : globalThis);
