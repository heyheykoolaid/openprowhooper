// Tiny ducts can be closer to the lens than the map's 4 mm near plane.
// Remap only the quad's clip depth in FPV. Same xy/w, same scene depth
// buffer, no second pass. For z forward in metres, NDC depth = .6 - .0012/z.
// This puts .75 mm at -1 and infinity at .6 (20 mm of map depth).
// The monotone projection keeps the order of rim, walls and blades.
const closeFrame = { value: false };
function projectFrame(shader) {
  shader.uniforms.opwCloseFrame = closeFrame;
  const project = '#include <project_vertex>';
  shader.vertexShader =
    'uniform bool opwCloseFrame;\n' +
    shader.vertexShader.replace(project, project + '\nif (opwCloseFrame) gl_Position.z = 0.6 * gl_Position.w - 0.0012;');
}
function fitFrameDepth(group) {
  group.traverse(part => {
    if (!part.isMesh) return;
    const mats = Array.isArray(part.material) ? part.material : [part.material];
    for (const m of mats) m.onBeforeCompile = projectFrame;
  });
}

// Compile the Garage shell once, in metres. Camera and physics coordinates never change.
function workshopFlightRig(p, sp, tn, wear=null) {
  const T = THREE;
  const part = {
    flight: true,
    begin(g) {
      this.start = g.children.length;
    },
    end(g, k) {
      (this[k] ??= []).push(...g.children.slice(this.start));
    }
  };
  const src = makeWhoopMesh(p, sp, tn, part);
  part.prop = src.pgs;
  benchDetails(p, sp, tn, src, part);
  const hatAnchor=hatLab.anchor(part);
  const ornaments=wear?flightOrnaments(src,part,wear):null;
  const { lens, bells, discs } = src,
    root = new T.Group(),
    motion = new T.Group();
  const rich = part.rig.props.children.length === 4;
  const pgs = rich ? [...part.rig.props.children] : src.pgs;
  // Detach animated pieces before batching. Preserve the mm-to-m scale of the bench.
  for (const o of [...pgs, ...bells, ...discs]) motion.attach(o);
  motion.traverse(o => {
    if (o.isMesh) o.castShadow = false;
  });
  src.g.updateMatrixWorld(true);
  const solids = [];
  src.g.traverseVisible(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld);
    const mat = o.material;
    solids.push({ geo, mat });
  });
  const angle = (tn.camTilt * Math.PI) / 180,
    sin = Math.sin(angle),
    cos = Math.cos(angle);
  // Match OPW's capped vertical FOV. Leave 1.5 degrees for motor vibration.
  // Only drop triangles whose three vertices all miss the same plane.
  function cone(fov) {
    const aspect = fpvCam.aspect,
      margin = Math.PI / 120;
    const vertical = Math.min(Math.tan((fov * Math.PI) / 360) / aspect, Math.tan((125 * Math.PI) / 360));
    const sx = Math.tan(Math.atan(vertical * aspect) + margin);
    const sy = Math.tan(Math.atan(vertical) + margin);
    return function (x, y, z) {
      const dy = y - lens.y,
        dz = z - lens.z,
        d = dy * sin - dz * cos,
        v = dy * cos + dz * sin;
      const w = d * sx + 0.00015,
        h = d * sy + 0.00015;
      return (d < 0.00045 ? 1 : 0) | (x > w ? 2 : 0) | (x < -w ? 4 : 0) | (v > h ? 8 : 0) | (v < -h ? 16 : 0);
    };
  }
  function compile(kind, fov) {
    const fpv = kind === 'fpv',
      far = kind === 'far',
      cut = cone(fov),
      sets = new Map();
    // Merge vertices within a fraction of a pixel at typical chase distances.
    const grid = far ? 0.00155 : 0.00042;
    for (const { geo, mat } of solids) {
      const { position: a, normal: n, color: c, uv } = geo.attributes,
        idx = geo.index?.array;
      const clear = mat.transparent && !far;
      const key = fpv ? mat : far ? 'all' : clear ? 'clear' + mat.opacity + '-' + mat.side : mat.map ? mat : 'body';
      let s = sets.get(key);
      if (!s) {
        const paint =
          fpv || key === mat
            ? mat.clone()
            : new T.MeshStandardMaterial({
                vertexColors: true,
                side: far ? T.DoubleSide : clear ? mat.side : T.FrontSide,
                roughness: clear ? 0.32 : 0.51,
                transparent: clear,
                opacity: clear ? mat.opacity : 1,
                depthWrite: clear ? mat.depthWrite : true
              });
        s = { paint, v: [], n: [], c: [], uv: [], ix: [], cells: new Map() };
        sets.set(key, s);
      }
      const remap = new Int32Array(a.count).fill(-1);
      const codes = fpv ? new Uint8Array(a.count) : null;
      if (codes) for (let i = 0; i < a.count; i++) codes[i] = cut(a.getX(i), a.getY(i), a.getZ(i));
      function emit(i) {
        if (remap[i] >= 0) return remap[i];
        const x = a.getX(i),
          y = a.getY(i),
          z = a.getZ(i);
        const cell = !fpv && key !== mat ? Math.round(x / grid) * 1048576 + Math.round(y / grid) * 1024 + Math.round(z / grid) : null;
        if (cell !== null && s.cells.has(cell)) return (remap[i] = s.cells.get(cell));
        const j = s.v.length / 3;
        if (cell !== null) s.cells.set(cell, j);
        s.v.push(x, y, z);
        if (n) s.n.push(n.getX(i), n.getY(i), n.getZ(i));
        else s.n.push(0, 1, 0);
        if (s.paint.vertexColors) {
          const k = mat.color,
            vc = c && mat.vertexColors;
          const keepTint = key === mat;
          s.c.push(
            (vc ? c.getX(i) : 1) * (keepTint ? 1 : k.r),
            (vc ? c.getY(i) : 1) * (keepTint ? 1 : k.g),
            (vc ? c.getZ(i) : 1) * (keepTint ? 1 : k.b)
          );
        }
        if (s.paint.map) s.uv.push(uv?.getX(i) || 0, uv?.getY(i) || 0);
        return (remap[i] = j);
      }
      for (let i = 0, len = idx?.length ?? a.count; i < len; i += 3) {
        const x = idx ? idx[i] : i,
          y = idx ? idx[i + 1] : i + 1,
          z = idx ? idx[i + 2] : i + 2;
        if (codes && codes[x] & codes[y] & codes[z]) continue;
        const u = emit(x),
          v = emit(y),
          w = emit(z);
        if (u !== v && v !== w && u !== w) s.ix.push(u, v, w);
      }
    }
    const out = new T.Group();
    out.name = kind;
    for (const s of sets.values()) {
      if (s.ix.length === 0) continue;
      const g = new T.BufferGeometry();
      for (const [name, arr, size] of [
        ['position', s.v, 3],
        ['normal', s.n, 3],
        ['color', s.c, 3],
        ['uv', s.uv, 2]
      ])
        if (arr.length) g.setAttribute(name, new T.Float32BufferAttribute(arr, size));
      g.setIndex(s.ix);
      const mesh = new T.Mesh(g, s.paint);
      mesh.castShadow = !fpv && !far;
      out.add(mesh);
    }
    return out;
  }
  const moving = [...motion.children];
  // Swept bounds include all prop rotations. No per-frame scene traversal.
  const boxes = moving.map(o => {
    const b = new T.Box3().setFromObject(o),
      points = [];
    const prop = pgs.includes(o),
      rad = p.D / 2 + 0.0004;
    for (const x of prop ? [o.position.x - rad, o.position.x + rad] : [b.min.x, b.max.x])
      for (const y of [b.min.y, b.max.y])
        for (const z of prop ? [o.position.z - rad, o.position.z + rad] : [b.min.z, b.max.z]) points.push([x, y, z]);
    return points;
  });
  const small = new T.Group();
  let active = null,
    front = null,
    back = null,
    far = null,
    lastFov = 0,
    lastAspect = 0;
  function removeResources(items, keepMaps = false) {
    const seen = new Set();
    for (const g of items)
      g?.traverse(o => {
        if (o.isMesh)
          for (const x of [o.geometry, o.material, !keepMaps && o.material.map])
            if (x && !seen.has(x)) {
              seen.add(x);
              x.dispose();
            }
      });
  }
  const frontMotion = [];
  function setFov(fov) {
    if (fov === lastFov && lastAspect === fpvCam.aspect) return;
    lastAspect = fpvCam.aspect;
    lastFov = fov;
    removeResources([front], true);
    front = compile('fpv', fov);
    const cut = cone(fov);
    small.clear();
    frontMotion.length = 0;
    for (let i = 0; i < moving.length; i++) {
      if (!boxes[i].reduce((mask, q) => mask & cut(...q), 31)) frontMotion.push(moving[i]);
    }
    fitFrameDepth(front);
    active = null;
    select('fpv');
    fitFrameDepth(small);
  }
  function distant() {
    if (!far) {
      far = compile('far', lastFov);
      for (const d of discs) {
        const blur = d.clone();
        blur.material = d.material.clone();
        blur.material.opacity = 0.26;
        far.add(blur);
      }
    }
    return far;
  }
  function select(kind) {
    if (kind === active) return;
    active = kind;
    root.clear();
    if (kind === 'fpv') {
      for (const o of frontMotion) small.add(o);
      root.add(front, small);
    } else if (kind === 'near') {
      if (!back) back = compile('near', lastFov);
      for (const o of moving) motion.add(o);
      root.add(back, motion);
    } else root.add(distant());
    if(ornaments&&kind!=='fpv')root.add(ornaments);
  }
  function view(cam) {
    if (cam === fpvCam) {
      if (lastAspect !== cam.aspect) setFov(lastFov);
      select('fpv');
      return;
    }
    const dist2 = cam.position.distanceToSquared(root.position);
    const threshold = (active === 'far' ? 1.4 : 1.65) * root.scale.x;
    select(dist2 > threshold * threshold ? 'far' : 'near');
  }
  setFov(tn.camFov);
  return {
    g: root,
    hatAnchor,
    pgs,
    discs,
    bells,
    lens,
    view,
    setFov,
    distant,
    release() {
      removeResources([front, back, far, ornaments, ...moving]);
    }
  };
}
