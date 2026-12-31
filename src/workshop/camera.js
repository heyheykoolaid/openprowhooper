let pitchPreview = 15,
  externalView = false,
  guide = true;
let camEntry;
function mountCamera() {
  holder.innerHTML = `<div class=titleLine><h2>Camera</h2><div class=segment><button id=fpvView>FPV</button><button id=bodyView>External</button></div></div>
 <div id=monitor><canvas id=feed></canvas></div>
 <div class=plotFoot><span id=camHint></span><span id=camRead></span></div>`;
  pane.innerHTML = `<div class=titleLine><h2>Lens</h2><button id=resetCam>Revert edits</button></div>
 ${makeSlider('camTilt', 'Tilt', tune.camTilt, 0, 80, 1, '°')}
 ${makeSlider('camFov', 'Horizontal FOV', tune.camFov, 60, 170, 1, '°')}
 <div class=capLine>Video</div>
 <div class=segment id=looks><button data-lookmode=clean>Clean</button><button data-lookmode=analog>Analog</button><button data-lookmode=hd>HD</button></div>
 <details id=camExtra><summary>Advanced camera settings</summary>
 ${makeSlider('camBuzz', 'Motor vibration', tune.camBuzz ?? 0, 0, 2, 0.1, '%', 100)}
 <label class=check><input type=checkbox id=ducts> Show frame in FPV</label>
 <label class=check><input type=checkbox id=breakup> Signal breakup in flight</label>
 </details>`;
  holder.insertAdjacentHTML('beforeend',`<div class=capLine>Preview only</div>
 ${makeSlider('attitude', 'Nose down', pitchPreview, 0, 60, 1, '°')}
 <label class=check><input type=checkbox id=level> Horizon reference</label>
 <p class=labNote>Preview pitch and horizon guide only affect this view.</p>`);
  holder.oninput=e=>{if(e.target.dataset.param==='attitude'){pitchPreview=sliderValue(e.target);updateCamera()}};
  $('level').checked = guide;
  $('level').onchange = e => (guide = e.target.checked);
  $('fpvView').onclick = () => {
    externalView = false;
    updateCamera();
  };
  $('bodyView').onclick = () => {
    externalView = true;
    updateCamera();
  };
  $('resetCam').onclick = () => {
    applySection(camEntry);
  };
  $('looks').onclick = e => {
    if (!e.target.dataset.lookmode) return;
    labBridge.video = { ...labBridge.video, look: e.target.dataset.lookmode };
    storeDraft();
    updateCamera();
  };
  for (const [id, k] of [
    ['ducts', 'frame'],
    ['breakup', 'breakup']
  ])
    $(id).onchange = e => {
      labBridge.video = { ...labBridge.video, [k]: e.target.checked };
      storeDraft();
    };
  pane.oninput = e => {
    const k = e.target.dataset.param;
    if (!k) return;
    if (k === 'attitude') pitchPreview = sliderValue(e.target);
    else tune[k] = sliderValue(e.target);
    storeDraft();
    updateCamera();
  };
  const sp = labBridge.origin;
  const pose = {
    pos: { ...sp.pos, y: sp.pos.y + 1.4 },
    q: {},
    paint(source, fpv) {
      if (externalView || view !== 'camera') return;
      const cv = $('feed'),
        w = source.width,
        h = source.height;
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
      }
      const g = cv.getContext('2d');
      g.drawImage(source, 0, 0);
      if (guide) {
        const y = (h / 2) * (1 + Math.tan(((tune.camTilt - pitchPreview) * Math.PI) / 180) / Math.tan((fpv.fov * Math.PI) / 360));
        g.lineWidth = Math.max(1, w * 0.0014);
        g.strokeStyle = '#fffbea';
        g.shadowColor = '#000';
        g.shadowBlur = 3;
        g.beginPath();
        g.moveTo(0.18 * w, y);
        g.lineTo(0.44 * w, y);
        g.moveTo(0.56 * w, y);
        g.lineTo(0.82 * w, y);
        g.stroke();
        g.beginPath();
        g.arc(w / 2, h / 2, Math.max(3, w * 0.004), 0, Math.PI * 2);
        g.strokeStyle = '#ff673b';
        g.stroke();
        g.shadowBlur = 0;
      }
    }
  };
  labBridge.preview = () => {
    if (externalView || view !== 'camera') return null;
    pose.q = S.qmul(S.qaxis(S.v3(0, 1, 0), sp.yaw || 0), S.qaxis(S.v3(1, 0, 0), (-pitchPreview * Math.PI) / 180));
    return pose;
  };
  updateCamera();
}
function updateCamera() {
  labBridge.refresh();
  for (const b of findAll('[data-lookmode]')) b.setAttribute('aria-pressed', labBridge.video.look === b.dataset.lookmode);
  $('ducts').checked = labBridge.video.frame;
  $('breakup').checked = labBridge.video.breakup;
  $('fpvView').setAttribute('aria-pressed', !externalView);
  $('bodyView').setAttribute('aria-pressed', externalView);
  stageNode.classList.toggle('external', externalView);
  $('monitor').hidden = externalView;
  $('camHint').textContent = externalView ? 'Side view · drag to orbit' : S.MAPS[labBridge.location].title;
  $('camRead').textContent = tune.camTilt + '° tilt  /  ' + tune.camFov + '° FOV';
  if (externalView) {
    yaw = 1.31;
    pitch = 0.05;
    zoom = 1;
    rateOrientation.setFromAxisAngle(new THREE.Vector3(1, 0, 0), (-pitchPreview * Math.PI) / 180);
  } else rateOrientation.identity();
  if (externalView) draw();
}
