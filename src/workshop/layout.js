// Shell for the workshop. The parts, estimates and setup snapshots use the Garage's existing state.
const findAll = q => [...root.querySelectorAll(q)],
  stageNode = find('.stage'),
  deck = stageNode.parentElement;
let listOpen = false;
const sym = (d, n = 18) =>
  '<svg aria-hidden="true" width="' +
  n +
  '" height="' +
  n +
  '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="square" stroke-linejoin="round"><path d="' +
  d +
  '"/></svg>';
const nextIcon = sym('m9 6 6 6-6 6', 16);
find('.brand').innerHTML = '<span class=logo><i></i>OPW</span><span class=brandLine></span>Garage';

const edits = document.createElement('button');
edits.id = 'edits';
edits.append($('dirty'));
edits.onclick = () => tab('library');
const actions = find('.saving');
actions.prepend(edits);
hd.append(actions);
$('fork').innerHTML = 'Save as';
$('update').innerHTML = ico('save') + 'Save';
const hero = find('.identity');
stageNode.append(hero);
hero.insertAdjacentHTML(
  'afterbegin',
  '<div class=eyebrow><span>SETUP /</span><span id=sizeLabel></span><span id=packLabel></span></div>'
);
topBar.hidden = true;
const grid = document.createElement('div');
grid.className = 'survey';
const ticks = Array.from(
  { length: 96 },
  (_, i) => '<path transform="rotate(' + i * 3.75 + ')" d="M0 -310v' + (i % 8 === 0 ? 21 : i % 2 ? 6 : 10) + '"/>'
).join('');
grid.innerHTML =
  '<svg viewBox="-350 -350 700 700" fill="none" stroke="currentColor" stroke-width="1.4"><circle r="316"/><circle r="260" stroke-dasharray="3 8"/><circle r="215"/>' +
  ticks +
  '<path d="M-350 0H350M0 -350V350" stroke-opacity=".55"/></svg>';
stageNode.prepend(grid);
find('.corners').removeAttribute('style');
const viewTools = find('.corners .row'),
  inspector = find('.inspector');
viewTools.classList.add('viewTools');
for (const [id, label, svg] of [
  ['home', 'Reset view', 'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5M9 12h6m-3-3v6'],
  ['out', 'Zoom out', 'M5 12h14'],
  ['in', 'Zoom in', 'M5 12h14M12 5v14']
]) {
  $(id).title = label;
  $(id).setAttribute('aria-label', label);
  $(id).innerHTML = sym(svg, 17);
}
$('detail').title = 'Toggle model detail';
$('explode').insertAdjacentHTML('beforebegin', '<button id=assembled>Assembled</button>');
const animateSpread = $('explode').onclick;
$('assembled').onclick = () => {
  if (spread) animateSpread();
};
$('explode').onclick = () => {
  if (!spread) animateSpread();
  else separate(1);
};
$('assembled').innerHTML = sym('M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10', 16) + 'Solid';
const slide = $('spread');
inspector.after(slide);
const stamp = document.createElement('div');
stamp.className = 'axis';
stamp.innerHTML =
  '<svg viewBox="0 0 60 56"><path d="M28 8v27l-19 9m19-9 22 10" fill="none" stroke="currentColor" stroke-width="1.4"/><circle cx="28" cy="35" r="3" fill="#ff6937"/><text x="25" y="8">Z</text><text x="49" y="54">X</text><text x="2" y="52">Y</text></svg>';
stageNode.append(stamp);
const desk = document.createElement('div');
desk.id = 'desk';
desk.innerHTML =
  '<div id=sheetHead><button id=up title="All fitted parts">' +
  sym('M20 12H4m6-6-6 6 6 6') +
  '</button><h2 id=sheetTitle></h2><button id=rUndo>' +
  ico('back') +
  'Undo</button></div><div id=installed></div>';
panel.prepend(desk);
desk.after($('nav'));
panel.append(tools);
$('rUndo').onclick = () => $('undo').click();
$('undo').hidden = true;
$('preset').setAttribute('aria-label', 'Fit factory parts');
find('.tools label').textContent = 'Preset';
$('reset').textContent = 'Revert parts';
$('reset').title = 'Restore saved parts and colours';
$('reset').onclick = () => apply(clone(base().spec));
const rowsArea = $('installed');
find('#summary').id = 'summary';
const foot = find('footer');
find('.readings h2').textContent = 'Performance';
deck.classList.add('worktop');
function stageState() {
  const on = spread > 0;
  $('assembled').setAttribute('aria-pressed', String(!on));
  $('explode').setAttribute('aria-pressed', String(on));
  if (!$('explode').querySelector('svg')) $('explode').innerHTML = ico('layers') + 'Explode';
  $('explode').title = 'Separate components';
}
function readStats(preview) {
  $('state').textContent = preview ? 'Preview vs fitted' : 'Fitted';
  $('badge').textContent = preview ? 'Preview' : 'Fitted';
  stageNode.classList.toggle('previewing', preview);
}
function homeSheet() {
  listOpen = false;
  picker?.reset();
  $('search').value = '';
  tab('build');
}
$('buildTab').onclick = homeSheet;
$('up').onclick = homeSheet;
$('nav').addEventListener(
  'click',
  e => {
    if (!e.target.closest('[data-cat]')) return;
    listOpen = true;
    if (matchMedia('(max-width:900px)').matches)
      requestAnimationFrame(() => panel.scrollIntoView({ block: 'nearest', behavior: 'instant' }));
  },
  true
);
hd.addEventListener('click', e => {
  if (matchMedia('(max-width:900px)').matches && e.target.closest('button')) {
    requestAnimationFrame(() =>
      (['copy', 'library', 'pick'].includes(view) ? shelf : hd).scrollIntoView({ block: 'start', behavior: 'instant' })
    );
  }
});
function fittedRows(changed) {
  const items = [
    ['frame', 'Frame'],
    ['motor', 'Motors'],
    ['prop', 'Props'],
    ['battery', 'Battery'],
    ['board', 'Flight controller'],
    ['camera', 'Camera'],
    ['canopy', 'Canopy'],
    ['look', 'Colours']
  ];
  return items
    .map(([id, label]) => {
      const k = id === 'board' ? 'electronics' : id;
      const integrated = k === 'canopy' && WHOOP_LOOK.frames[spec.frame].fractal;
      const key = fitted(spec, k),
        partData = (extras[k] || catalog(k))?.[key];
      const pic = thumbs[extras[k] ? k + '_' + key : key];
      const txt =
        k === 'frame'
          ? title(spec)
          : k === 'look'
            ? Object.keys(spec.look || {}).length
              ? 'Custom'
              : 'Stock'
            : integrated
              ? 'Integrated'
              : partData?.name || 'Stock';
      const colors = ['frame', 'canopy', 'props'].map(
        n => spec.look?.[n] || { frame: '#eee', canopy: '#23252e', props: '#61cfec' }[n]
      );
      const swatch = '<div class=samplePaint>' + colors.map(c => '<i style="background:' + c + '"></i>').join('') + '</div>';
      return (
        '<button class="installedRow' +
        (changed.includes(k) ? ' mod' : '') +
        '" data-object="' +
        id +
        '" ' +
        (integrated ? 'disabled' : '') +
        '>' +
        (k === 'look' ? swatch : pic ? '<img alt="" src="' + pic + '">' : ico('layers')) +
        '<span><small>' +
        label +
        '</small><b>' +
        clean(txt) +
        '</b></span>' +
        nextIcon +
        '</button>'
      );
    })
    .join('');
}
function shopSync(rows) {
  const f = part(spec, 'frame'),
    changed = rows.map(r => r[3]);
  $('sizeLabel').textContent = f.size + ' MM';
  $('packLabel').textContent = f.cells + 'S';
  $('cfg').textContent = [title(spec), part(spec, 'battery').cap + ' mAh', tune.camTilt + '° tilt', tune.camFov + '° FOV'].join(' / ');
  $('dirty').textContent = rows.length ? rows.length + ' edit' + (rows.length === 1 ? '' : 's') : state.id < 0 ? 'Unsaved' : 'Saved';
  $('active').style.fontSize = base().name.length > 15 ? 'clamp(21px,2.4vw,38px)' : '';
  $('rUndo').disabled = $('undo').disabled;
  $('reset').disabled = !changed.some(k => !k.startsWith('camT') && k !== 'camFov');
  $('sheetTitle').textContent = listOpen ? 'Parts catalogue' : 'Fitted parts';
  $('up').hidden = !listOpen;
  rowsArea.hidden = listOpen;
  $('rack').hidden = $('summary').hidden = !listOpen;
  panel.classList.toggle('browsing', listOpen);
  showAccessories();
  if (!listOpen && view === 'build') rowsArea.innerHTML = fittedRows(changed);
  for (const btn of findAll('#nav button')) {
    btn.setAttribute('aria-pressed', String(listOpen && btn.dataset.cat === category));
  }
}
rowsArea.onpointerover = e => {
  const b = e.target.closest('[data-object]');
  if (!b || b.disabled || b.contains(e.relatedTarget) || e.pointerType === 'touch') return;
  picker?.pointAt(b.dataset.object === 'look' ? '' : b.dataset.object);
};
rowsArea.onpointerleave = () => picker?.pointAt('');
rowsArea.onclick = e => {
  const b = e.target.closest('[data-object]');
  if (!b) return;
  const id = b.dataset.object;
  picker?.pointAt('');
  if (id === 'look' || !renderer)
    find('[data-cat="' + (id === 'board' || id === 'camera' || id === 'canopy' ? 'electronics' : id) + '"]').click();
  else picker.choose(id);
};
