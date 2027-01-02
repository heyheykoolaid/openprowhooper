const rateOrientation = new THREE.Quaternion();
const directTabs = ['rates', 'camera'];
// Keep the original section keys for test flights, saved setups and reset history.
const advancedSections = { tune: 'Flight physics', feel: 'Flight feel' };
const labTabs = [...directTabs, ...Object.keys(advancedSections)];
let lastAdvanced = 'tune';
for (const k of directTabs) $(k + 'Tab').onclick = () => tab(k);
$('advancedTab').onclick = () => tab(lastAdvanced);
const toolRail = document.createElement('div');
toolRail.id = 'toolRail';
toolRail.innerHTML =
  '<button id=radio title="Input and radio calibration">' +
  sym('M6 8h12l4 10-3 2-4-4H9l-4 4-3-2zM6 12h4m-2-2v4m8-2h1M8 8 5 3m11 5 3-5') +
  '<span>Controls</span></button><select id=labMap aria-label="Test flight map"></select><button id=flyLab>' +
  sym('M4 4l17 8-17 8 3-8zM7 12h13') +
  'Test flight</button>';
foot.firstElementChild.replaceWith(toolRail);
const mapList = $('labMap');
for (const [id, map] of Object.entries(S.MAPS)) {
  if (id === MAP_ID || (!map.hidden && !map.privatePreview && id !== 'training')) mapList.add(new Option(map.title, id));
}
mapList.value = MAP_ID;
mapList.onchange = () => {
  if (mode !== 'menu' || mapList.value === MAP_ID) return;
  persist();
  try {
    sessionStorage.setItem('pw.garageReturn', JSON.stringify({ map: mapList.value, page: caseOpen?'accessories':view, settings:document.body.dataset.fd==='settings' }));
  } catch {}
  loadOfficialMap(mapList.value);
};
let labFrame = 0,
  prevView = '',
  onTick = null,
  oldPose = null;
const holder = document.createElement('section');
holder.id = 'labMain';
stageNode.after(holder);
const pane = document.createElement('section');
pane.id = 'labPanel';
shelf.after(pane);
$('flyLab').onclick = () => {
  root.activeElement?.blur();
  saveTune();
  if (mode === 'paused') {
    resume();
    return;
  }
  if (mode !== 'menu') return;
  garageStartTest(view);
};
$('radio').onclick = () => {
  garageControlsReturn = view;
  openControls();
};

function labSync(soft) {
  const special = labTabs.includes(view);
  shelf.hidden = special || view === 'build';
  holder.hidden = pane.hidden = !special;
  const advanced = Object.hasOwn(advancedSections, view);
  if (advanced) lastAdvanced = view;
  $('advancedTab').setAttribute('aria-pressed', advanced);
  for (const k of directTabs) $(k + 'Tab').setAttribute('aria-pressed', view === k);
  $('radio').querySelector('span').textContent =
    { keyboard: 'Keyboard', radio: 'Radio', gamepad: 'Gamepad' }[labBridge.device] || 'Controls';
  if (soft) return;
  if (prevView === view && special) {
    if (view === 'rates') refreshRates();
    else if (view === 'camera') updateCamera();
    else runPair();
    return;
  }
  if (!special && prevView === view) return;
  if (!labTabs.includes(prevView) && special) oldPose = { pitch, yaw, zoom, spread };
  onTick = null;
  labBridge.preview = null;
  rateOrientation.identity();
  cancelAnimationFrame(tween);
  deck.dataset.page = view;
  prevView = view;
  pane.scrollTop = 0;
  pane.innerHTML = holder.innerHTML = '';
  stageNode.classList.remove('external');
  if (special) {
    yaw = 0.43;
    pitch = 0.49;
    zoom = 1;
    separate(0);
  } else if (oldPose) {
    ({ yaw, pitch, zoom } = oldPose);
    separate(oldPose.spread);
    oldPose = null;
  }
  if (view === 'rates') mountRates();
  if (view === 'camera') {camEntry=sectionValues();mountCamera()}
  if (advanced) mountPhysics();
  if(special)mountDefaults();
  draw();
}
function tickLab(now) {
  if (screen.classList.contains('hide') || !screen.classList.contains('bench')) return;
  if (onTick && !document.hidden) onTick(now);
  if (!document.hidden) tickHat(now);
  labFrame = requestAnimationFrame(tickLab);
}
function storeDraft() {
  state.now = working();
  saveTune();
  persist();
  redraw(true);
  updateDefaults();
}
// Save a section, never the whole Garage or a named setup. Undo is only
// offered while the values still match what this reset actually applied.
const resetCache=new Map();
function sectionValues(factory=false) {
  const src=factory?garTuneDefaults():tune;
  const video=factory?{frame:true,look:'clean',breakup:true}:labBridge.video;
  const safe=garSetupClean({spec:live(),tune:src,video});
  const keys=view==='camera'?['camTilt','camFov','camBuzz']:groupKeys(view,safe,safe);
  const values={};
  for(const key of keys)if(Object.hasOwn(safe.tune,key))values[key]=safe.tune[key];
  return view==='camera'?{values,video:safe.video}:{values};
}
function sectionUndo(){
  const key='reset.'+view;
  if(!resetCache.has(key))resetCache.set(key,store.get(key,null));
  return resetCache.get(key);
}
function rememberReset(data){
  const key='reset.'+view;resetCache.set(key,data);store.set(key,data);
}
function applySection(snapshot) {
  const safe=garSetupClean({spec:live(),tune:snapshot.values,video:snapshot.video});
  if(!safe)return;
  const allowed={...sectionValues().values,...sectionValues(true).values};
  for(const k of Object.keys(allowed)){
    if(Object.hasOwn(safe.tune,k))tune[k]=clone(safe.tune[k]);
    else delete tune[k];
  }
  if(view==='camera'&&safe.video)labBridge.video=safe.video;
  if(view==='rates')tune.rateProfile='';
  stats.clear();
  storeDraft();
  if(view==='camera')mountCamera();
  else if(view==='rates')mountRates();
  else mountPhysics();
  mountDefaults();draw();
}
function mountDefaults(){
  const label=advancedSections[view] || {camera:'Camera',rates:'Rates'}[view];
  const txt=view==='camera'?'20° tilt · 118° FOV · Clean':'Only '+label.toLowerCase()+' settings change';
  const container = $('advancedFields') || pane;
  container.insertAdjacentHTML('beforeend','<div id="sectionDefaults"><div><b>'+label+' defaults</b><small>'+txt+'</small></div><button id="factoryReset">↺ Restore defaults</button><button id="resetUndo">Undo reset</button></div>');
  $('factoryReset').onclick=()=>{
    const before=sectionValues(),target=sectionValues(true);
    applySection(target);
    rememberReset({before,after:sectionValues()});updateDefaults();
    $('resetUndo').focus({preventScroll:true});
  };
  $('resetUndo').onclick=()=>{
    const undo=sectionUndo();
    if(undo?.before?.values&&JSON.stringify(undo.after)===JSON.stringify(sectionValues())){
      applySection(undo.before);rememberReset(null);updateDefaults();
      $('factoryReset').focus({preventScroll:true});
    }
  };
  updateDefaults();
}
function updateDefaults(){
  if(!$('sectionDefaults')||!labTabs.includes(view))return;
  const current=JSON.stringify(sectionValues()),undo=sectionUndo();
  $('factoryReset').disabled=current===JSON.stringify(sectionValues(true));
  $('resetUndo').hidden=!undo?.before?.values||JSON.stringify(undo.after)!==current;
  if(view==='camera')$('resetCam').disabled=JSON.stringify(camEntry)===current;
}
function makeSlider(key, name, v, min, max, step = 1, units = '', mult = 1) {
  return `<label class="adjust"><span>${name}</span><output>${+(v * mult).toFixed(2)}${units}</output><input type=range aria-label="${name}" min="${min}" max="${max}" step="${step}" data-param="${key}" data-units="${units}" data-mult="${mult}" value="${v}"></label>`;
}
function sliderValue(t) {
  const v = +t.value;
  t.parentElement.querySelector('output').textContent = +(v * t.dataset.mult).toFixed(2) + t.dataset.units;
  return v;
}
function groupKeys(g, a, b) {
  const f = [
    'wallGrip',
    'wallPull',
    'ceilPull',
    'deadSpin',
    'drain',
    'propCt',
    'propCq',
    'propFM',
    'inflow',
    ...Object.keys(S.FEEL_KEYS),
    ...ADV_SL.wobble.map(x => x[0])
  ];
  return Array.from(new Set([...Object.keys(a.tune), ...Object.keys(b.tune)])).filter(k => {
    if (['camTilt', 'camFov'].includes(k)) return false;
    if (['ratesType', 'rates'].includes(k)) return g === 'rates';
    if (k === 'camBuzz') return g === 'video';
    return (f.includes(k) ? 'feel' : 'tune') === g;
  });
}
function extraChanges(a, b) {
  const out = [];
  for (const [g, label] of [
    ['rates', 'Rates'],
    ['video', 'Camera'],
    ['tune', 'Tune'],
    ['feel', 'Feel']
  ]) {
    const list = groupKeys(g, a, b).filter(k => JSON.stringify(a.tune[k]) !== JSON.stringify(b.tune[k]));
    if (g === 'video' && JSON.stringify(a.video || defaultVideo) !== JSON.stringify(b.video || defaultVideo)) list.push('look');
    if (list.length) {
      const values = x =>
        g === 'rates'
          ? x.tune.ratesType + ' · ' + Math.round(S.applyRate(1, x.tune.rates.roll, x.tune.ratesType)) + '°/s'
          : x === a
            ? 'Saved'
            : list.length + (list.length === 1 ? ' change' : ' changes');
      const same = values(a) === values(b);
      out.push([label, same ? 'Saved' : values(a), same ? 'Edited' : values(b), 'group-' + g]);
    }
  }
  return out;
}
function revertGroup(g) {
  const saved = base();
  for (const k of groupKeys(g, saved, state.now)) {
    if (k in saved.tune) state.now.tune[k] = clone(saved.tune[k]);
    else delete state.now.tune[k];
  }
  if (g === 'video') state.now.video = clone(saved.video || defaultVideo);
}
