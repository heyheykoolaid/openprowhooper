// ============================================================ importing model geometry into a map (owner, 2026-12-01:
// "some editors allow you to import map geometry, can we do that too?")
// The Map Editor's "Import model…" reads a .glb / .gltf (embedded buffers), .obj or .stl file in the browser, sets it on the ground at
// the size the pilot gives (the longest side, metres) with the right way up, and makes its collision: Detailed (the surface laid on a
// grid and merged into boxes), One box, or None (drawn only). It goes into the layout's `models` (maps.js cleanModels) and is placed
// like any asset ("model:<id>"), so it is saved, shared, published and re-flown by the tools like the rest of the layout. The Surveyor
// then finds over/unders and low gaps on its boxes like on anything else; the helper overlay can add more. Nothing leaves the browser
// until the pilot shares the map. Limits: 20,000 triangles, 12 models a map, ~700 KB of geometry.
const IMP = { MAX_TRIS: 20000, MAX_BOXES: 500 };

// ---- readers: each returns a flat Float32Array of triangle corners (x y z, 9 per triangle) in the file's own units
function impSTL(buf) {
  const dv = new DataView(buf);
  if (buf.byteLength >= 84) {
    const n = dv.getUint32(80, true);
    if (84 + n * 50 === buf.byteLength) {
      const out = new Float32Array(n * 9);
      for (let t = 0; t < n; t++) for (let k = 0; k < 9; k++) out[t * 9 + k] = dv.getFloat32(84 + t * 50 + 12 + k * 4, true);
      return out;
    }
  }
  const txt = new TextDecoder().decode(buf),
    v = [];
  for (const m of txt.matchAll(/vertex\s+([-+.\deE]+)\s+([-+.\deE]+)\s+([-+.\deE]+)/g)) v.push(+m[1], +m[2], +m[3]);
  return new Float32Array(v.slice(0, Math.floor(v.length / 9) * 9));
}
function impOBJ(txt) {
  const V = [],
    out = [];
  for (const line of txt.split(/\r?\n/)) {
    const p = line.trim().split(/\s+/);
    if (p[0] === 'v') V.push([+p[1], +p[2], +p[3]]);
    else if (p[0] === 'f') {
      const ix = p.slice(1).map(q => {
        const i = parseInt(q.split('/')[0], 10);
        return i < 0 ? V.length + i : i - 1;
      });
      for (let k = 1; k + 1 < ix.length; k++) for (const j of [ix[0], ix[k], ix[k + 1]]) out.push(...(V[j] || [0, 0, 0]));
    }
  }
  return new Float32Array(out);
}
async function impGLTF(buf, isGlb) {
  let json,
    bin = null;
  if (isGlb) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a .glb file');
    let o = 12;
    while (o < buf.byteLength) {
      const len = dv.getUint32(o, true),
        type = dv.getUint32(o + 4, true);
      if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, o + 8, len)));
      else if (type === 0x004e4942) bin = buf.slice(o + 8, o + 8 + len);
      o += 8 + len;
    }
  } else json = JSON.parse(new TextDecoder().decode(buf));
  if (!json) throw new Error('no glTF data in the file');
  if ((json.extensionsUsed || []).some(x => /draco|meshopt/i.test(x)))
    throw new Error('compressed glTF (Draco / meshopt) is not supported: export it uncompressed');
  const buffers = (json.buffers || []).map((b, i) => {
    if (b.uri && b.uri.startsWith('data:')) return b64bytes(b.uri.split(',')[1]).buffer;
    if (!b.uri && i === 0 && bin) return bin;
    throw new Error('this .gltf points to a separate file: export a .glb (one file) instead');
  });
  const acc = i => {
    const a = json.accessors[i],
      bv = json.bufferViews[a.bufferView],
      B = buffers[bv.buffer],
      off = (bv.byteOffset || 0) + (a.byteOffset || 0),
      comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type],
      T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType],
      stride = bv.byteStride || comps * T.BYTES_PER_ELEMENT,
      out = new Float64Array(a.count * comps),
      dv = new DataView(B);
    const rd = {
      5126: o => dv.getFloat32(o, true),
      5125: o => dv.getUint32(o, true),
      5123: o => dv.getUint16(o, true),
      5121: o => dv.getUint8(o)
    }[a.componentType];
    for (let k = 0; k < a.count; k++) for (let c = 0; c < comps; c++) out[k * comps + c] = rd(off + k * stride + c * T.BYTES_PER_ELEMENT);
    return out;
  };
  const tris = [],
    M4 = THREE.Matrix4;
  const node = (ni, parent) => {
    const n = json.nodes[ni],
      L = new M4();
    if (n.matrix) L.fromArray(n.matrix);
    else
      L.compose(
        new THREE.Vector3(...(n.translation || [0, 0, 0])),
        new THREE.Quaternion(...(n.rotation || [0, 0, 0, 1])),
        new THREE.Vector3(...(n.scale || [1, 1, 1]))
      );
    const W = parent.clone().multiply(L);
    if (n.mesh != null)
      for (const pr of json.meshes[n.mesh].primitives || []) {
        if (pr.mode != null && pr.mode !== 4) continue;
        if (pr.attributes.POSITION == null) continue;
        const P = acc(pr.attributes.POSITION),
          I = pr.indices != null ? acc(pr.indices) : null,
          cnt = I ? I.length : P.length / 3,
          v = new THREE.Vector3();
        for (let k = 0; k < cnt; k++) {
          const j = I ? I[k] : k;
          v.set(P[j * 3], P[j * 3 + 1], P[j * 3 + 2]).applyMatrix4(W);
          tris.push(v.x, v.y, v.z);
        }
      }
    for (const c of n.children || []) node(c, W);
  };
  const sc = json.scenes ? json.scenes[json.scene || 0] : null,
    roots = sc ? sc.nodes : (json.nodes || []).map((_, i) => i);
  for (const r of roots || []) node(r, new M4());
  return new Float32Array(tris.slice(0, Math.floor(tris.length / 9) * 9));
}

// ---- from triangles to a model: way up, size, on the ground and centred; shared corners; collision boxes
function impBuild(T, o) {
  if (!T.length) throw new Error('no triangles found in the file');
  const nT = T.length / 9;
  if (nT > IMP.MAX_TRIS)
    throw new Error(
      `${nT.toLocaleString()} triangles: the limit is ${IMP.MAX_TRIS.toLocaleString()}. Simplify it (Blender: Decimate) and try again`
    );
  const P = new Float32Array(T.length);
  for (let i = 0; i < T.length; i += 3) {
    const x = T[i],
      y = T[i + 1],
      z = T[i + 2];
    // Z up (STL, many CAD tools): z becomes up, y becomes toward the viewer
    if (o.zUp) P.set([x, z, -y], i);
    else P.set([x, y, z], i);
  }
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], P[i + k]);
      hi[k] = Math.max(hi[k], P[i + k]);
    }
  const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1,
    sc = o.size / big,
    cx = (lo[0] + hi[0]) / 2,
    cz = (lo[2] + hi[2]) / 2;
  for (let i = 0; i < P.length; i += 3) {
    P[i] = (P[i] - cx) * sc;
    P[i + 1] = (P[i + 1] - lo[1]) * sc;
    P[i + 2] = (P[i + 2] - cz) * sc;
  }
  if (o.size > 320) throw new Error('a model can be at most 320 m across');
  // shared corners at 1 cm
  const key = new Map(),
    V = [],
    I = [];
  for (let i = 0; i < P.length; i += 3) {
    const q = [Math.round(P[i] * 100), Math.round(P[i + 1] * 100), Math.round(P[i + 2] * 100)],
      k = q.join(',');
    let j = key.get(k);
    if (j == null) {
      j = V.length / 3;
      key.set(k, j);
      V.push(...q);
    }
    I.push(j);
  }
  // drop triangles that collapsed at 1 cm
  const I2 = [];
  for (let t = 0; t < I.length; t += 3)
    if (I[t] !== I[t + 1] && I[t + 1] !== I[t + 2] && I[t] !== I[t + 2]) I2.push(I[t], I[t + 1], I[t + 2]);
  if (V.length / 3 > 65535) throw new Error('too many corners: simplify the model');
  const b = o.solid === 'none' ? [] : o.solid === 'box' ? [impBox(V)] : impBoxes(P);
  const bytes = a => {
    const u = new Uint8Array(a.buffer);
    let s = '';
    for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
    return btoa(s);
  };
  return {
    name: o.name,
    v: bytes(new Int16Array(V)),
    i: bytes(new Uint16Array(I2)),
    col: o.col,
    b,
    tris: I2.length / 3,
    size: [(hi[0] - lo[0]) * sc, (hi[1] - lo[1]) * sc, (hi[2] - lo[2]) * sc]
  };
}
function impBox(V) {
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < V.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], V[i + k]);
      hi[k] = Math.max(hi[k], V[i + k]);
    }
  return [0, 1, 2].map(k => Math.round((lo[k] + hi[k]) / 2)).concat([0, 1, 2].map(k => Math.max(1, Math.round((hi[k] - lo[k]) / 2))));
}
// the surface laid on a grid (cells it passes through), then neighbouring cells merged into boxes; the grid coarsens until it fits
function impBoxes(P) {
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < P.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], P[i + k]);
      hi[k] = Math.max(hi[k], P[i + k]);
    }
  const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  for (let g = Math.max(0.05, big / 60); ; g *= 1.4) {
    const nx = Math.ceil((hi[0] - lo[0]) / g) + 1,
      ny = Math.ceil((hi[1] - lo[1]) / g) + 1,
      nz = Math.ceil((hi[2] - lo[2]) / g) + 1;
    if (nx * ny * nz > 6e6) continue;
    const cell = new Uint8Array(nx * ny * nz),
      id = (x, y, z) => (y * nz + z) * nx + x,
      mark = (x, y, z) => {
        cell[
          id(
            Math.min(nx - 1, Math.floor((x - lo[0]) / g)),
            Math.min(ny - 1, Math.floor((y - lo[1]) / g)),
            Math.min(nz - 1, Math.floor((z - lo[2]) / g))
          )
        ] = 1;
      };
    for (let t = 0; t < P.length; t += 9) {
      const A = [P[t], P[t + 1], P[t + 2]],
        B = [P[t + 3], P[t + 4], P[t + 5]],
        C = [P[t + 6], P[t + 7], P[t + 8]],
        e = Math.max(
          Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
          Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]),
          Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2])
        ),
        n = Math.min(200, Math.max(1, Math.ceil(e / (g * 0.5))));
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n - i; j++) {
          const u = i / n,
            v = j / n,
            w = 1 - u - v;
          mark(A[0] * w + B[0] * u + C[0] * v, A[1] * w + B[1] * u + C[1] * v, A[2] * w + B[2] * u + C[2] * v);
        }
    }
    // greedy merge: along x, then z, then y
    const used = new Uint8Array(cell.length),
      out = [];
    for (let y = 0; y < ny; y++)
      for (let z = 0; z < nz; z++)
        for (let x = 0; x < nx; x++) {
          if (!cell[id(x, y, z)] || used[id(x, y, z)]) continue;
          let x1 = x;
          while (x1 + 1 < nx && cell[id(x1 + 1, y, z)] && !used[id(x1 + 1, y, z)]) x1++;
          const rowOk = (zz, yy) => {
            for (let xx = x; xx <= x1; xx++) if (!cell[id(xx, yy, zz)] || used[id(xx, yy, zz)]) return false;
            return true;
          };
          let z1 = z;
          while (z1 + 1 < nz && rowOk(z1 + 1, y)) z1++;
          let y1 = y;
          const layerOk = yy => {
            for (let zz = z; zz <= z1; zz++) if (!rowOk(zz, yy)) return false;
            return true;
          };
          while (y1 + 1 < ny && layerOk(y1 + 1)) y1++;
          for (let yy = y; yy <= y1; yy++) for (let zz = z; zz <= z1; zz++) for (let xx = x; xx <= x1; xx++) used[id(xx, yy, zz)] = 1;
          const c = [lo[0] + ((x + x1 + 1) / 2) * g, lo[1] + ((y + y1 + 1) / 2) * g, lo[2] + ((z + z1 + 1) / 2) * g],
            h = [((x1 - x + 1) * g) / 2, ((y1 - y + 1) * g) / 2, ((z1 - z + 1) * g) / 2];
          out.push([...c.map(q => Math.round(q * 100)), ...h.map(q => Math.max(1, Math.round(q * 100)))]);
          if (out.length > IMP.MAX_BOXES) break;
        }
    if (out.length <= IMP.MAX_BOXES) return out;
  }
}

// ---- the dialog
async function meImportFile(file) {
  if (ME.locked) return meLockedHint();
  const ext = (file.name.split('.').pop() || '').toLowerCase();
  if (!['glb', 'gltf', 'obj', 'stl'].includes(ext)) {
    flash('<b>NOT A MODEL FILE</b><small>.glb, .gltf, .obj or .stl</small>', 'warn');
    return;
  }
  if (file.size > 40e6) {
    flash('<b>THAT FILE IS TOO BIG</b><small>40 MB at most</small>', 'warn');
    return;
  }
  let T;
  try {
    const buf = await file.arrayBuffer();
    T = ext === 'stl' ? impSTL(buf) : ext === 'obj' ? impOBJ(new TextDecoder().decode(buf)) : await impGLTF(buf, ext === 'glb');
  } catch (e) {
    flash(`<b>COULD NOT READ IT</b><small>${esc(String((e && e.message) || e).slice(0, 120))}</small>`, 'warn');
    return;
  }
  let lo = [Infinity, Infinity, Infinity],
    hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < T.length; i += 3)
    for (let k = 0; k < 3; k++) {
      lo[k] = Math.min(lo[k], T[i + k]);
      hi[k] = Math.max(hi[k], T[i + k]);
    }
  const big = Math.max(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]) || 1,
    unit = big > 2000 ? 0.001 : big > 200 ? 0.01 : 1; // a guess at the file's units: mm, cm or m
  IMP.pending = { file: file.name, T, ext, guess: +(big * unit).toFixed(2) };
  const el =
    $('#meImport') || document.body.appendChild(Object.assign(document.createElement('div'), { id: 'meImport', className: 'modal' }));
  el.classList.remove('hide');
  el.innerHTML = `<div class="panel" style="max-width:460px"><h3>Import a model</h3>
    <p class="note">${esc(file.name)} · ${(T.length / 9).toLocaleString()} triangles · ${big.toFixed(2)} file units across</p>
    <div class="meFields"><label>name<input id="impName" maxlength="40" value="${esc(file.name.replace(/\.[^.]+$/, '').slice(0, 40))}"></label>
    <label>longest side m<input id="impSize" type="number" step="0.1" min="0.05" max="320" value="${IMP.pending.guess}"></label>
    <label>up is<select id="impUp"><option value="y" ${ext !== 'stl' ? 'selected' : ''}>Y (glTF, most OBJ)</option><option value="z" ${ext === 'stl' ? 'selected' : ''}>Z (STL, CAD)</option></select></label>
    <label>collision<select id="impSolid"><option value="detail">Detailed (follows its shape)</option><option value="box">One box</option><option value="none">None (look only)</option></select></label>
    <label>colour<input id="impCol" type="color" value="#9a9a9a"></label></div>
    <p class="note">The size was guessed from the file's units; set the real size. Over/unders and gaps under flat parts are found automatically; add more with ◈ Helpers.</p>
    <div class="row"><button data-imp="ok" class="primary">Import and place</button><button data-imp="cancel" class="ghost">Cancel</button></div></div>`;
}
function meImportDo() {
  const P = IMP.pending;
  if (!P) return;
  let M;
  try {
    M = impBuild(P.T, {
      name: (($('#impName') || {}).value || 'Model').replace(/[\u0000-\u001f<>]/g, '').slice(0, 40) || 'Model',
      size: Math.max(0.05, Math.min(320, +($('#impSize') || {}).value || P.guess)),
      zUp: ($('#impUp') || {}).value === 'z',
      solid: ($('#impSolid') || {}).value || 'detail',
      col: ($('#impCol') || {}).value || '#9a9a9a'
    });
  } catch (e) {
    flash(`<b>COULD NOT IMPORT IT</b><small>${esc(String((e && e.message) || e).slice(0, 140))}</small>`, 'warn');
    return;
  }
  const E = ME.E;
  E.models = E.models || {};
  if (Object.keys(E.models).length >= 12) {
    flash('<b>12 MODELS AT MOST</b><small>remove one from this map first</small>', 'warn');
    return;
  }
  const id = 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    size = JSON.stringify(E.models).length + M.v.length + M.i.length;
  if (size > 700000) {
    flash('<b>TOO MUCH MODEL DATA FOR ONE MAP</b><small>use a simpler model, or fewer</small>', 'warn');
    return;
  }
  mePush('Import ' + M.name);
  E.models[id] = { name: M.name, v: M.v, i: M.i, col: M.col, b: M.b };
  IMP.pending = null;
  $('#meImport').classList.add('hide');
  meCommit();
  ME.place = 'model:' + id;
  MB.rep = ME.place; // the import report, once it is placed (mebuild.js)
  ME.sel.clear();
  meLibrary();
  meToolbar();
  flash(
    `<b>${esc(M.name.toUpperCase())}</b><small>${M.tris.toLocaleString()} triangles · ${M.b.length} collision boxes · click the ground to place it</small>`
  );
}
// the models of this map in the library, to place again
function meImportGroup() {
  const M = (ME.E && ME.E.models) || {};
  return Object.keys(M).length ? [['Imported', Object.keys(M).map(id => 'model:' + id)]] : [];
}
const meAssetLabel = a =>
  /^mine:/.test(a)
    ? meMineLabel(a)
    : /^model:/.test(a)
      ? ((ME.E.models || {})[a.slice(6)] || {}).name || 'Model'
      : /^block:/.test(a)
        ? (S.BLOCK_TYPES[a.slice(6)] || {}).label || 'Block'
        : a;
document.addEventListener('click', e => {
  const b = e.target.closest('[data-imp]');
  if (b) {
    if (b.dataset.imp === 'ok') meImportDo();
    else {
      IMP.pending = null;
      $('#meImport').classList.add('hide');
    }
    return;
  }
  if (mode === 'mapedit' && e.target.closest('[data-me="importmodel"]')) {
    if (ME.locked) return meLockedHint();
    let f = $('#meModelFile');
    if (!f) {
      f = Object.assign(document.createElement('input'), {
        type: 'file',
        id: 'meModelFile',
        accept: '.glb,.gltf,.obj,.stl',
        className: 'hide'
      });
      document.body.appendChild(f);
      f.addEventListener('change', () => {
        if (f.files[0]) meImportFile(f.files[0]);
        f.value = '';
      });
    }
    f.click();
  }
});
window.__pw = window.__pw || {};
window.__pw.imp = { build: impBuild, stl: impSTL, obj: impOBJ, gltf: impGLTF, file: meImportFile, ok: meImportDo };
