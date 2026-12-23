// The scenery's shadows are drawn once and kept (bob, 2026-12-23). The scenery never moves, yet the sun's shadow map (up to
// 4096 x 4096) was drawn again from the whole map every frame: on most maps more triangles than the picture itself.
// Now the still pieces are drawn into the shadow map once. Each frame only what moves (the whoop) is drawn over them: the
// small patch of the map under it is saved first and put back the next frame. The picture is the same.
// Nothing is listed by hand: every shadow caster is compared with the frame before. One that moves is drawn every frame from
// then on; anything added, removed, hidden, reshaped or given another material draws the still pieces again.
// Maps that keep their own shadow map (Infinite Frequency: shadow.autoUpdate false) are left alone.
function shadowCache(renderer) {
  const shadows = renderer.shadowMap,
    draw = shadows.render,
    gl = renderer.getContext(),
    V = new THREE.Vector3(),
    M4 = new THREE.Matrix4(),
    moving = [],
    still = [],
    only = { visible: true, layers: { test: () => true }, children: moving },
    C = { on: true, light: null, map: null, seen: new WeakMap(), count: 0, valid: false, streak: 0, patch: null, rect: null, builds: 0 };
  const forget = () => {
    C.valid = false;
    C.rect = null;
    C.light = null;
    C.map = null;
  };
  renderer.domElement.addEventListener('webglcontextrestored', () => {
    C.patch = null;
    forget();
  });
  const same = (a, b) => {
    for (let i = 0; i < 16; i++) if (a[i] !== b[i]) return false;
    return true;
  };
  // only what a shadow depends on. Not material.version: three.js raises it on every draw of a see-through two-sided material
  const texVer = t => (t ? t.id * 5 + t.version : 0);
  const matVer = m =>
    m.id * 97 +
    (m.visible ? 1 : 0) +
    (m.wireframe ? 2 : 0) +
    m.side * 4 +
    (m.shadowSide === null ? 0 : 1 + m.shadowSide) * 16 +
    m.alphaTest * 0.5 +
    texVer(m.displacementMap) * 7 +
    (m.alphaTest > 0 || m.alphaMap ? texVer(m.map) * 11 + texVer(m.alphaMap) * 13 : 0);
  // sorts the visible casters into still and moving; true when the still ones are not what they were
  function scan(o, mask) {
    if (!o.visible) return false;
    let changed = false;
    if (o.castShadow && (o.isMesh || o.isLine || o.isPoints) && o.layers.mask & mask) {
      const g = o.geometry,
        m = o.material,
        pos = g.attributes.position;
      let mv = 0;
      if (Array.isArray(m)) for (const x of m) mv = mv * 31 + matVer(x);
      else mv = matVer(m);
      const gv = (pos ? pos.version : 0) + (g.index ? g.index.version : 0) + (o.instanceMatrix ? o.instanceMatrix.version + o.count : 0),
        dr = g.drawRange.start * 3 + g.drawRange.count;
      let r = C.seen.get(o);
      if (!r) {
        C.seen.set(o, (r = { at: o.matrixWorld.elements.slice(), g, gv, mv, dr, moves: false }));
        changed = true;
      } else {
        if (!same(r.at, o.matrixWorld.elements)) {
          if (!r.moves) changed = r.moves = true;
          for (let i = 0; i < 16; i++) r.at[i] = o.matrixWorld.elements[i];
        }
        if (r.g !== g || r.gv !== gv || r.mv !== mv || r.dr !== dr) {
          if (!r.moves) changed = true;
          r.g = g;
          r.gv = gv;
          r.mv = mv;
          r.dr = dr;
        }
      }
      (r.moves ? moving : still).push(o);
    }
    for (const c of o.children) if (scan(c, mask)) changed = true;
    return changed;
  }
  function lightMoved(l) {
    const s = l.shadow,
      now = [
        ...l.matrixWorld.elements,
        ...(l.target ? l.target.matrixWorld.elements : []),
        ...s.camera.projectionMatrix.elements,
        s.mapSize.x,
        s.mapSize.y
      ],
      was = C.lightAt;
    C.lightAt = now;
    return C.light !== l || !was || was.length !== now.length || now.some((x, i) => x !== was[i]);
  }
  // the part of the shadow map the moving pieces can touch, in its pixels (null: none of it)
  function reach(l, map) {
    const cam = l.shadow.camera,
      e = cam.projectionMatrix.elements,
      W = map.width,
      H = map.height;
    M4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    let x0 = W,
      y0 = H,
      x1 = 0,
      y1 = 0;
    for (const o of moving) {
      if (!o.frustumCulled || o.isInstancedMesh || o.isSkinnedMesh) return { x: 0, y: 0, w: W, h: H };
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const b = o.geometry.boundingSphere,
        r = b.radius * o.matrixWorld.getMaxScaleOnAxis();
      V.copy(b.center).applyMatrix4(o.matrixWorld).applyMatrix4(M4);
      const u = (V.x * 0.5 + 0.5) * W,
        v = (V.y * 0.5 + 0.5) * H,
        ru = r * e[0] * 0.5 * W + 2,
        rv = r * e[5] * 0.5 * H + 2;
      x0 = Math.min(x0, u - ru);
      x1 = Math.max(x1, u + ru);
      y0 = Math.min(y0, v - rv);
      y1 = Math.max(y1, v + rv);
    }
    x0 = Math.max(0, Math.floor(x0));
    y0 = Math.max(0, Math.floor(y0));
    x1 = Math.min(W, Math.ceil(x1));
    y1 = Math.min(H, Math.ceil(y1));
    return x1 > x0 && y1 > y0 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null;
  }
  const fbo = t => renderer.properties.get(t).__webglFramebuffer;
  // a patch between the shadow map (the target being drawn to) and the place it is kept
  function copy(map, r, back) {
    const a = [r.x, r.y, r.x + r.w, r.y + r.h],
      b = [0, 0, r.w, r.h];
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, fbo(back ? C.patch : map));
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, fbo(back ? map : C.patch));
    gl.blitFramebuffer(...(back ? b : a), ...(back ? a : b), gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo(map));
  }
  function room(map, r) {
    if (C.patch && C.patch.width >= r.w && C.patch.height >= r.h) return;
    if (C.patch) C.patch.dispose();
    const n = Math.max(64, 2 ** Math.ceil(Math.log2(Math.max(r.w, r.h))));
    C.patch = new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    renderer.setRenderTarget(C.patch); // made now, so it can be copied to
    renderer.setRenderTarget(map);
  }
  shadows.render = function (lights, root, cam) {
    if (root !== scene) return draw.call(shadows, lights, root, cam); // the screen effects and the like: not this shadow map
    const l = lights[0];
    if (!C.on || !renderer.capabilities.isWebGL2 || lights.length !== 1 || !l.isDirectionalLight || !l.shadow.autoUpdate) {
      if (shadows.enabled && shadows.autoUpdate) forget();
      return draw.call(shadows, lights, root, cam);
    }
    if (!shadows.enabled || (!shadows.autoUpdate && !shadows.needsUpdate)) return draw.call(shadows, lights, root, cam);
    moving.length = still.length = 0;
    let changed = scan(root, cam.layers.mask);
    if (still.length !== C.count) changed = true;
    C.count = still.length;
    if (lightMoved(l) || l.shadow.needsUpdate || shadows.needsUpdate) changed = true;
    C.streak = changed ? C.streak + 1 : 0;
    C.light = l;
    if (C.streak > 3) {
      // something changes every frame: draw everything, as before
      C.valid = false;
      C.rect = null;
      return draw.call(shadows, lights, root, cam);
    }
    if (changed || !C.valid || C.map !== l.shadow.map) {
      for (const o of moving) o.castShadow = false;
      try {
        draw.call(shadows, lights, root, cam);
      } finally {
        for (const o of moving) o.castShadow = true;
      }
      C.map = l.shadow.map;
      C.rect = null;
      C.valid = true;
      C.builds++;
    }
    const next = moving.length ? reach(l, C.map) : null;
    if (!next && !C.rect) return;
    if (!next) moving.length = 0;
    const clear = renderer.clear;
    renderer.clear = () => {
      if (C.rect) copy(C.map, C.rect, true);
      if (next) {
        room(C.map, next);
        copy(C.map, next, false);
      }
      C.rect = next;
    };
    try {
      draw.call(shadows, lights, only, cam);
    } finally {
      renderer.clear = clear;
    }
  };
  return C;
}
const SHADOW_CACHE = shadowCache(renderer);
SHADOW_CACHE.on = store.get('shadowCache', true);
