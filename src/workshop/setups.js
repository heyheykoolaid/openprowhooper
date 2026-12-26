// Named setups share OPW's save format with Quick Tune. A draft never overwrites a name.
const find = s => root.querySelector(s),
  clone = structuredClone;
let state,
  view = 'build',
  pending = -1;
const defaultVideo = labBridge.video;
const base = () => state.list[state.id] || state.original;
const working = () => ({ ...garSetupNow(base().name), video: labBridge.video });
function readWork() {
  const list = garSetups(),
    now = { ...garSetupNow('Current build'), video: labBridge.video };
  const last = store.get('garageEditing', null);
  let id = last?.sig === garSetupSig(now) ? list.findIndex(s => s.name === last.name) : -1;
  if (id < 0)
    id = list.findIndex(
      s => garSetupSig(s) === garSetupSig(now) && (!s.video || JSON.stringify(s.video) === JSON.stringify(now.video))
    );
  state = { list, id, now, original: clone(now) };
  if (id >= 0 && !list[id].video) list[id].video = labBridge.video;
}
function persist() {
  store.set('garageEditing', state.id < 0 ? null : { name: base().name, sig: garSetupSig(state.now) });
}
function loadWork() {
  garSetupApply(state.now, '');
  spec = live();
  initial = clone(base().spec);
  stats.clear();
  modelKey = '';
  stack = [];
}

const icons = {
  save: 'M5 3h12l4 4v14H3V3z M8 3v7h8V3 M8 21v-7h8v7',
  copy: 'M8 8h13v13H8z M4 16H3V3h13v1',
  list: 'M3 4h7v7H3z M14 4h7v7h-7z M3 15h7v6H3z M14 15h7v6h-7z',
  back: 'M4 10h10a6 6 0 0 1 0 12H9M3 10l6-6m-6 6 6 6',
  layers: 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
  tick: 'M4 12l6 6L21 5',
  arr: 'M3 12h17m-6-6 6 6-6 6',
  tool: 'M4 6h16M4 12h16M4 18h16 M8 4v4m8 2v4m-6 2v4'
};
const ico = k =>
  '<svg aria-hidden=true viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="' +
  icons[k] +
  '"/></svg>';
const hd = find('header'),
  topBar = find('.top'),
  panel = find('.panel');
hd.innerHTML =
  '<div class="brand row"></div><div class=pages><button id=buildTab>Build</button><button id=ratesTab>Rates</button><button id=cameraTab>Camera</button><button id=tuneTab>Tune</button><button id=feelTab>Feel</button><button id=libTab>My setups <i id=count></i></button></div>';
const tools = find('.tools');
panel.prepend(tools);
topBar.firstElementChild.hidden = true;
topBar.insertAdjacentHTML(
  'beforeend',
  '<div class=identity><div><h1 id=active></h1><span role=status id=dirty></span></div><div id=cfg></div></div><div class=saving><button id=fork>' +
    ico('copy') +
    'Save as new</button><button class=hot id=update>' +
    ico('save') +
    'Save changes</button></div>'
);
panel.insertAdjacentHTML('afterend', '<div id=shelf></div>');
find('footer').innerHTML = '<span></span><button id=advanced>Advanced</button><button id=back>Back</button>';
$('explode').insertAdjacentHTML('beforebegin', '<span id=gap></span>');
const shelf = $('shelf'),
  previews = new Map();
function thumbnail(s) {
  const key = JSON.stringify(s.spec);
  if (previews.has(key)) return previews.get(key);
  if (!renderer) return thumbs[s.spec.frame] || thumbs.air65;
  const p = S.buildDrone(s.spec);
  model(s.spec);
  modelKey = '';
  renderer.setPixelRatio(1);
  renderer.setSize(288, 168, false);
  cam.aspect = 288 / 168;
  cam.updateProjectionMatrix();
  const r = (p.arm + p.rDuct) * 4.1;
  cam.position.set(r * 0.46, r * 0.49, -r * 0.75);
  cam.lookAt(0, 0, 0);
  renderer.render(scene, cam);
  const img = cvEl.toDataURL('image/webp', 0.92);
  if (previews.size >= 30) previews.delete(previews.keys().next().value);
  previews.set(key, img);
  draw();
  return img;
}
function changes(a, b) {
  const rows = [];
  for (const k of [...keys, 'camera', 'canopy']) {
    const x = fitted(a.spec, k),
      y = fitted(b.spec, k),
      cat = extras[k] || catalog(k);
    if (x !== y) rows.push([cats[k] || k, cat[x]?.name || 'Stock', cat[y]?.name || 'Stock', k]);
  }
  if (JSON.stringify(a.spec.look) !== JSON.stringify(b.spec.look)) rows.push(['Colours', 'Saved', 'Custom', 'look']);
  for (const [k, label] of [
    ['camTilt', 'Tilt'],
    ['camFov', 'FOV']
  ])
    if (a.tune[k] !== b.tune[k]) rows.push([label, a.tune[k] + '°', b.tune[k] + '°', k]);
  return rows.concat(extraChanges(a, b));
}
const delta = () => changes(base(), working());
function diffs(rows, reset) {
  return rows
    .map(
      ([label, x, y, k]) =>
        `<div class=diff><span>${label}</span><del>${clean(x)}</del>${ico('arr')}<strong>${clean(y)}</strong>${reset ? '<button title="Revert ' + label + '" aria-label="Revert ' + label + '" data-revert="' + k + '">' + ico('back') + '</button>' : ''}</div>`
    )
    .join('');
}
const thumb = s => '<img class=mini src="' + thumbnail(s) + '" alt="">';
function facts(s) {
  return (
    title(s.spec) + ' · ' + part(s.spec, 'frame').cells + 'S · ' + getStats(s.spec).w.toFixed(1) + ' g · ' + s.tune.camTilt + '° tilt'
  );
}
function library() {
  const rows = delta();
  return `<section id=change><div class=cap><h2>${rows.length ? 'Unsaved changes' : state.id < 0 ? 'Current build' : 'All changes saved'}</h2>${rows.length ? '<button class=quiet id=discard>Revert all</button>' : ico('tick')}</div>
 ${rows.length ? diffs(rows, true) : state.id < 0 ? '<p class=desc>Use Save as to keep your fitted parts and tune together.</p>' : '<p class=desc>Your fitted build matches ' + clean(base().name) + '.</p>'}</section>
 <div class=cap><h2>My setups</h2><span class=small>${state.list.length} / 30</span></div>
 <div class=slots>${state.list.map((s, i) => `<article class="slot ${state.id === i ? 'selected' : ''}">${thumb(s)}<div class=desc><b>${clean(s.name)}</b><p>${facts(s)}</p></div>${state.id === i ? '<span class=now>Editing</span>' : '<button data-pick="' + i + '">Load</button>'}</article>`).join('')}</div>`;
}
function redraw(preserveControls = false) {
  const rows = delta(),
    dirty = !!rows.length || state.id < 0;
  $('active').textContent = base().name;
  $('cfg').textContent = facts(working()) + ' · ' + tune.camFov + '° FOV';
  $('count').textContent = state.list.length;
  $('dirty').className = dirty ? 'modified' : 'ok';
  $('dirty').textContent = dirty ? '● ' + rows.length + ' unsaved change' + (rows.length > 1 ? 's' : '') : '✓ Saved';
  $('update').disabled = !dirty;
  $('update').hidden = state.id < 0;
  $('fork').disabled = state.list.length >= 30;
  for (const [k, t] of [
    ['libTab', 'library'],
    ['buildTab', 'build'],
    ['tuneTab', 'tune']
  ])
    $(k).setAttribute('aria-pressed', view === t);
  panel.hidden = view !== 'build';
  shelf.hidden = view === 'build';
  shopSync(rows);
  labSync(preserveControls);
  if (preserveControls) return;
  if (view === 'library') shelf.innerHTML = library();

  if (view === 'copy') {
    shelf.innerHTML = `<div class=cap><h2>Save as new</h2></div><form id=forkForm><label for=field>Setup name</label><input id=field required maxlength=30 autocomplete=off><p role=alert id=error></p>
 <p class=desc>${state.id < 0 ? 'Give this build a name.' : 'Keep ' + clean(base().name) + ' unchanged.'} This copy includes fitted parts, colours, camera, rates, tune and feel. Flight mode stays yours.</p>
 ${diffs(rows, false)}<div class=pair><button type=button id=cancel>Cancel</button><button class=hot>Save new setup</button></div></form>`;
    const f = $('field');
    f.value = state.id < 0 ? title(spec).slice(0, 30) : base().name.slice(0, 25) + ' copy';
    f.select();
    $('forkForm').onsubmit = e => {
      e.preventDefault();
      saveNew(f.value);
    };
  }
  if (view === 'pick') {
    const s = state.list[pending];
    shelf.innerHTML = `<div class=cap><h2>Load setup</h2></div><article class=slot>${thumb(s)}<div class=desc><b>${clean(s.name)}</b><p>${facts(s)}</p></div></article><p class=desc>You have unsaved changes to ${clean(base().name)}. What should happen to them?</p><div class=pair><button id=cancel>Cancel</button><button id=drop>Discard & load</button>${state.id < 0 ? '' : '<button class=hot id=both>Save & load</button>'}</div>`;
  }
}

const note = $('notice');
function say(message, prior) {
  clearTimeout(timer);
  note.hidden = false;
  note.textContent = message;
  if (prior) {
    const u = document.createElement('button');
    u.textContent = 'Undo';
    u.onclick = () => {
      state = prior;
      restoreState();
      note.hidden = true;
    };
    note.append(u);
  }
  timer = setTimeout(() => (note.hidden = true), 6500);
}
function sync() {
  note.hidden = true;
  state.now = working();
  persist();
  redraw();
}
function restoreState(destination = 'library') {
  view = destination;
  listOpen = false;
  loadWork();
  picker?.reset();
  render();
}
function saveNew(text) {
  const n = text.trim(),
    item = garSetupNow(n);
  if (!item || !n || item.name !== n) {
    $('error').textContent = 'Use a name without angle brackets, double quotes or &.';
    return;
  }
  if (state.list.some(s => s.name.toLowerCase() === n.toLowerCase())) {
    $('error').textContent = 'That name is taken. Try another to keep both.';
    $('field').select();
    return;
  }
  item.video = labBridge.video;
  const result = garWriteSetups(item);
  if (!result.ok) {
    $('error').textContent = result.message;
    return;
  }
  state.list.unshift(item);
  state.id = 0;
  initial = clone(item.spec);
  tab('build');
  sync();
  say('Saved ' + n);
}
function saveExisting() {
  if (state.id < 0) return false;
  const next = working(),
    result = garWriteSetups(next, null, base());
  if (!result.ok) {
    say(result.message);
    return false;
  }
  state.list[state.id] = next;
  initial = clone(next.spec);
  return true;
}
function switchTo(i, save) {
  if (save && !saveExisting()) return;
  const prior = clone(state);
  state.id = i;
  state.now = clone(base());
  if (!state.now.video) state.now.video = labBridge.video;
  restoreState('build');
  say((save ? 'Saved changes · ' : '') + 'Loaded ' + base().name, prior);
}
$('update').onclick = () => {
  if (state.id < 0) {
    tab('copy');
    return;
  }
  if (!saveExisting()) return;
  if (view === 'copy' || view === 'pick') view = 'build';
  sync();
  draw();
  say('Saved ' + base().name);
};

function tab(t) {
  note.hidden = true;
  view = t;
  hover = null;
  show();
  redraw();
}
$('buildTab').onclick = () => tab('build');
$('libTab').onclick = () => tab('library');
$('tuneTab').onclick = () => tab('tune');
$('fork').onclick = () => tab('copy');

shelf.onclick = e => {
  const b = e.target.closest('button');
  if (!b) return;
  const k = b.dataset.revert,
    i = b.dataset.pick;
  if (i !== undefined) {
    pending = Number(i);
    if (delta().length) tab('pick');
    else switchTo(pending, false);
    return;
  }
  if (b.id === 'both' || b.id === 'drop') {
    switchTo(pending, b.id === 'both');
    return;
  }
  if (['review', 'cancel'].includes(b.id)) tab('library');
  if (k || b.id === 'discard') {
    const prior = clone(state);
    if (!k) state.now = clone(base());
    else if (k.startsWith('group-')) revertGroup(k.slice(6));
    else if (k === 'camTilt' || k === 'camFov') state.now.tune[k] = base().tune[k];
    else {
      const s = state.now.spec;
      if (k in base().spec) s[k] = clone(base().spec[k]);
      else delete s[k];
      state.now.spec = S.fitParts(s);
    }
    restoreState();
    say(k ? 'Change reverted' : 'All changes reverted', prior);
  }
};
