// The same objects that move apart are the pick targets. No hit boxes tied to one model or viewpoint.
picker = (() => {
  const stage = cvEl.parentElement,
    ray = new THREE.Raycaster(),
    cursor = new THREE.Vector2();
  const entries = [
    ['camera', 'Camera', 1],
    ['prop', 'Props', 0],
    ['board', 'AIO', 1],
    ['motor', 'Motors', 0],
    ['frame', 'Frame', 1],
    ['battery', 'Battery', 0]
  ];
  const catFor = k => (['camera', 'canopy', 'board'].includes(k) ? 'electronics' : k);
  const labelFor = k => (k === 'canopy' ? 'camera' : k);
  const overlay = document.createElement('div');
  overlay.className = 'pickOverlay';
  overlay.innerHTML =
    '<svg aria-hidden=true>' +
    entries.map(([id]) => '<g data-mark="' + id + '"><path/><circle r="3.1"/></g>').join('') +
    '</svg>' +
    entries
      .map(
        ([id, label, side]) =>
          '<button class="pickTag ' +
          (side ? 'portR' : 'portL') +
          '" data-pickpart="' +
          id +
          '" aria-label="Choose ' +
          label +
          '">' +
          label +
          '</button>'
      )
      .join('');
  stage.append(overlay);
  const tags = entries.map(([id, , side]) => ({
    id,
    side,
    el: find('[data-pickpart="' + id + '"]'),
    mark: find('[data-mark="' + id + '"]')
  }));
  const help = document.createElement('span');
  help.className = 'pickHelp';
  help.textContent = 'Select a part · Drag to rotate';
  stage.append(help);
  const visible = () => view === 'build' && renderer;
  const targets = [],
    originals = new Map(),
    tones = new Map(),
    samples = new Map(),
    ids = new WeakMap();
  let focus = '',
    selected = '',
    lit = '',
    lastPose = '',
    pendingRay = 0,
    request = null,
    press = null;
  function clear() {
    for (const [obj, mat] of originals) obj.material = mat;
    for (const pair of tones.values()) for (const c of pair) if (c) c.dispose();
    tones.clear();
    originals.clear();
    targets.length = 0;
    samples.clear();
    lit = '';
    lastPose = '';
  }
  function index(parts) {
    const map = new Map();
    for (const [k, id] of Object.entries({
      frame: 'frame',
      motor: 'motor',
      prop: 'prop',
      board: 'board',
      battery: 'battery',
      canopy: 'canopy',
      lens: 'camera'
    }))
      for (const o of parts[k] || []) map.set(o, id);
    if (parts.rig)
      for (const [k, id] of Object.entries({
        frame: 'frame',
        motors: 'motor',
        props: 'prop',
        board: 'board',
        camera: 'camera',
        pack: 'battery'
      }))
        map.set(parts.rig[k], id);
    mesh.g.updateMatrixWorld(true);
    const point = new THREE.Vector3(),
      groups = new Map();
    for (const { o, dy } of layers) {
      const id = map.get(o);
      if (!id) continue;
      const shift = dy * o.parent.matrixWorld.elements[5];
      o.traverseVisible(obj => {
        if (!obj.isMesh || ids.has(obj)) return;
        ids.set(obj, id);
        targets.push(obj);
        originals.set(obj, obj.material);
        const attr = obj.geometry.attributes.position;
        if (!attr) return;
        const key = labelFor(id);
        if (!groups.has(key)) groups.set(key, []);
        const points = groups.get(key);
        for (let i = 0; i < attr.count; i += Math.ceil(attr.count / 64)) {
          point.fromBufferAttribute(attr, i).applyMatrix4(obj.matrixWorld);
          points.push([point.x, point.y, point.z, shift]);
        }
      });
    }
    for (const [k, a] of groups)
      samples.set(
        k,
        a.filter((_, i) => i % Math.ceil(a.length / 240) === 0)
      );
  }
  function shade(m, active) {
    if (!m.color) return m;
    if (!tones.has(m)) tones.set(m, []);
    const pair = tones.get(m),
      slot = active ? 1 : 0;
    if (pair[slot]) return pair[slot];
    const c = m.clone();
    if (active) {
      if (c.emissive) c.emissive.add(new THREE.Color(0xff632e).multiplyScalar(0.14));
      else c.color.lerp(new THREE.Color(0xff9d46), 0.15);
    } else c.color.multiplyScalar(0.33);
    return (pair[slot] = c);
  }
  function light() {
    const on = visible() ? focus || (spread ? selected : '') : '';
    if (on === lit) return;
    lit = on;
    for (const [obj, mat] of originals) {
      const key = ids.get(obj),
        match = labelFor(key) === labelFor(on);
      obj.material = !on ? mat : Array.isArray(mat) ? mat.map(m => shade(m, match)) : shade(mat, match);
    }
  }
  function place(w, h) {
    const enabled = !!visible();
    overlay.hidden = !enabled || !focus;
    help.hidden = true;
    for (const row of findAll('[data-object]')) row.classList.toggle('lit', !!focus && row.dataset.object === focus);
    if (overlay.hidden) return;
    const active = labelFor(focus);
    for (const { id, el, mark } of tags) {
      el.style.visibility = mark.style.visibility = id === active ? 'visible' : 'hidden';
      if (id === 'camera') el.textContent = focus === 'canopy' ? 'Canopy' : 'Camera';
      el.setAttribute('aria-pressed', String(id === active));
      mark.classList.toggle('bright', id === active);
    }
    const pose = [w, h, yaw, pitch, spread, zoom].join('/');
    if (lastPose === pose) return;
    lastPose = pose;
    const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      p = new THREE.Vector3();
    // End the pointers on real vertices, favouring the near edge facing each label.
    const rails = [[], []];
    for (const t of tags) {
      const { el, id, mark, side } = t;
      let best = -Infinity,
        sx = 0,
        sy = 0;
      for (const [x, y, z, dy] of samples.get(id) || []) {
        p.set(x, y + dy * spread, z).applyMatrix4(vp);
        const score =
          id === 'battery' ? -p.y - 0.28 * p.x - p.z * 47 : id === 'camera' ? 0.12 * p.x - p.z * 110 : (side ? p.x : -p.x) - p.z * 47;
        if (score > best) {
          best = score;
          sx = ((1 + p.x) * w) / 2;
          sy = ((1 - p.y) * h) / 2;
        }
      }
      el.hidden = best === -Infinity;
      mark.style.display = el.hidden || sx < 0 || sx > w || sy < 0 || sy > h ? 'none' : '';
      if (!el.hidden) rails[side].push({ el, mark, sx, sy });
    }
    const pad = w < 460 ? 8 : 16,
      lo = w < 460 ? 65 : 79,
      hi = h - (w < 460 ? 65 : 76);
    for (const [side, list] of rails.entries()) {
      const space = Math.min(53, (hi - lo) / 2);
      list.sort((a, b) => a.sy - b.sy);
      let prev = lo - space;
      for (const [i, { el, mark, sx, sy }] of list.entries()) {
        const y = Math.round(Math.min(hi - space * (list.length - 1 - i), Math.max(prev + space, sy)));
        prev = y;
        el.style.top = y + 'px';
        const dx = pad + el.offsetWidth,
          ax = side ? w - dx : dx,
          corner = ax + (sx - ax) * 0.35;
        mark.firstChild.setAttribute('d', 'M' + ax + ' ' + y + ' H' + corner + ' L' + sx + ' ' + sy);
        mark.lastChild.setAttribute('cx', sx);
        mark.lastChild.setAttribute('cy', sy);
      }
    }
  }

  function hit(x, y) {
    if (!visible()) return '';
    const box = cvEl.getBoundingClientRect();
    cursor.set((2 * (x - box.left)) / box.width - 1, 1 - (2 * (y - box.top)) / box.height);
    ray.setFromCamera(cursor, cam);
    for (const r of ray.intersectObjects(targets, false)) {
      let node = r.object;
      while (node && node.visible) node = node.parent;
      if (!node) return ids.get(r.object);
    }
    return '';
  }
  function pointAt(id) {
    if (focus === id) return;
    focus = id;
    cvEl.style.cursor = id ? 'pointer' : '';
    draw();
  }
  function cancelRay() {
    cancelAnimationFrame(pendingRay);
    pendingRay = 0;
    pointAt('');
  }
  function choose(id) {
    if (!visible()) return;
    cancelRay();
    selected = id;
    const btn = find('[data-cat="' + catFor(id) + '"]');
    if (!btn) return;
    btn.click();
    selected = id;
    describe();
    const block = id === 'camera' || id === 'canopy' ? find('[data-cap="' + id + '"]') : null;
    if (block) {
      const section = [...cards.querySelectorAll('.section')]
        .filter(s => s.compareDocumentPosition(block) & Node.DOCUMENT_POSITION_FOLLOWING)
        .pop();
      const rect = (section || block).getBoundingClientRect();
      cards.scrollTop += rect.top - cards.getBoundingClientRect().top - 5;
    }
    draw();
    if (matchMedia('(max-width:900px)').matches) panel.scrollIntoView({ block: 'nearest', behavior: 'instant' });
  }
  for (const { id, el } of tags) {
    el.onpointerenter = () => pointAt(id);
    el.onpointerleave = cancelRay;
    el.onclick = () => choose(id);
  }
  function describe() {
    if (category !== 'electronics' || !['canopy', 'camera'].includes(selected)) return;
    const part = extras[selected][fitted(spec, selected)];
    if (part) $('choice').textContent = part.name;
  }
  cards.addEventListener(
    'click',
    e => {
      if (category === 'electronics') {
        const card = e.target.closest('.part');
        if (card) selected = card.dataset.cap || 'board';
      }
    },
    true
  );
  $('nav').addEventListener(
    'click',
    e => {
      const b = e.target.closest('[data-cat]');
      if (!b) return;
      selected = { electronics: 'board', look: '', accessories: '' }[b.dataset.cat] ?? b.dataset.cat;
      cancelRay();
      draw();
    },
    true
  );
  const originalMove = cvEl.onpointermove;
  cvEl.onpointerdown = e => {
    if (e.button !== 0 || !e.isPrimary) return;
    cancelRay();
    press = { x: e.clientX, y: e.clientY, p: e.pointerId, rotated: false };
    cvEl.setPointerCapture(e.pointerId);
    drag = [press.x, press.y, yaw, pitch];
  };
  cvEl.onpointermove = e => {
    if (!e.isPrimary) return;
    if (press) {
      if (e.pointerId !== press.p) return;
      if (!press.rotated && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
      press.rotated = true;
      originalMove(e);
      return;
    }
    if (!visible() || e.pointerType === 'touch') return;
    request = [e.clientX, e.clientY];
    if (!pendingRay)
      pendingRay = requestAnimationFrame(() => {
        pendingRay = 0;
        pointAt(hit(...request));
      });
  };
  cvEl.onpointerleave = cancelRay;
  cvEl.onpointerup = e => {
    if (!press || press.p !== e.pointerId) return;
    const tap = !press.rotated && Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5;
    press = drag = null;
    if (!tap || !visible()) return;
    const picked = hit(e.clientX, e.clientY);
    if (picked) choose(picked);
    else {
      selected = '';
      draw();
    }
  };
  cvEl.onpointercancel = cvEl.onlostpointercapture = e => {
    if (press?.p === e.pointerId) press = drag = null;
  };
  return {
    index,
    clear,
    light,
    place,
    describe,
    choose,
    pointAt,
    reset() {
      cancelRay();
      selected = '';
      draw();
    }
  };
})();
