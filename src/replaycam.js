// ============================================================ replay cameras (owner, 2026-12-01: "1, 3 and 6")
// The replay player (SKITTLES / Replay & review) and the Flight Viewer had two cameras, FPV and a chase. Clips are how a sim
// spreads, and the shots people share are rarely the raw goggle view. C (or 📷) now steps through six:
//   FPV     the goggle view, as flown
//   Smooth  the goggle view steadied (the rotation eased over ~0.12 s, like stabilised DVR footage)
//   Chase   the old chase camera close behind
//   Cine    a lazy follow camera behind and above the line of flight, easing in, never rolling
//   Tripod  a friend standing nearby, turning to follow and zooming to keep the quad a steady size; moves when it gets far
//   Orbit   drag to turn round the quad, wheel to zoom; it keeps following
// Only how the replay is shown; recordings use whichever camera is on, so an exported clip can be shot from any of them.
const RCAM = {
  order: ['fpv', 'smooth', 'chase', 'cine', 'tripod', 'orbit'],
  names: { fpv: 'FPV', smooth: 'SMOOTH FPV', chase: 'CHASE', cine: 'CINE', tripod: 'TRIPOD', orbit: 'ORBIT' },
  extra: new Set(['smooth', 'cine', 'tripod', 'orbit']),
  q: null, // smooth: the eased rotation
  pos: null, // cine / tripod: the camera's place
  look: null,
  dir: null, // cine: the travel direction it follows
  orb: { yaw: 0.6, pitch: 0.35, dist: 0.9 },
  fov0: null,
  last: null
};
function rcamNext(cur) {
  const i = RCAM.order.indexOf(cur);
  return RCAM.order[(i + 1) % RCAM.order.length];
}
const rcamOn = () => (mode === 'recap' || mode === 'viewer') && RCAM.extra.has(camMode);
// the chase camera's field of view is put back whenever a zooming camera is not the one in use
function rcamRestore() {
  if (RCAM.fov0 != null && !(rcamOn() && camMode === 'tripod')) {
    chaseCam.fov = RCAM.fov0;
    chaseCam.updateProjectionMatrix();
    RCAM.fov0 = null;
  }
}
function rcamApply(dt) {
  const d = drone.pos,
    P = new THREE.Vector3(d.x, d.y, d.z),
    k = tau => 1 - Math.exp(-Math.max(0.001, dt) / tau),
    jump = RCAM.last && RCAM.last.distanceTo(P) > 3; // a seek: no easing across it
  RCAM.last = P.clone();
  if (camMode === 'smooth') {
    const cp = S.add(d, S.qrot(drone.q, droneLens || params.camPos));
    fpvCam.position.set(cp.x, cp.y, cp.z);
    const tq = new THREE.Quaternion(drone.q.x, drone.q.y, drone.q.z, drone.q.w).multiply(
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (tune.camTilt * Math.PI) / 180)
    );
    if (!RCAM.q || jump) RCAM.q = tq.clone();
    else RCAM.q.slerp(tq, k(0.12));
    fpvCam.quaternion.copy(RCAM.q);
    return fpvCam;
  }
  const v = drone.vel || { x: 0, y: 0, z: 0 },
    hs = Math.hypot(v.x, v.z);
  if (camMode === 'cine') {
    if (hs > 1.2) {
      const nd = new THREE.Vector3(v.x / hs, 0, v.z / hs);
      if (!RCAM.dir) RCAM.dir = nd;
      else RCAM.dir.lerp(nd, k(0.9)).normalize();
    }
    if (!RCAM.dir) {
      const f = drone.fwd(),
        fl = Math.hypot(f.x, f.z) || 1;
      RCAM.dir = new THREE.Vector3(f.x / fl, 0, f.z / fl);
    }
    const tgt = P.clone()
      .addScaledVector(RCAM.dir, -3.2)
      .add(new THREE.Vector3(0, 1.3, 0));
    tgt.y = Math.max(0.3, tgt.y);
    if (!RCAM.pos || jump) RCAM.pos = tgt;
    else RCAM.pos.lerp(tgt, k(0.55));
    if (!RCAM.look || jump) RCAM.look = P.clone();
    else RCAM.look.lerp(P, k(0.2));
    chaseCam.position.copy(RCAM.pos);
    chaseCam.up.set(0, 1, 0);
    chaseCam.lookAt(RCAM.look);
    return chaseCam;
  }
  if (camMode === 'tripod') {
    if (!RCAM.pos || jump || RCAM.pos.distanceTo(P) > 32) {
      // stand off to the side of where it is heading, at head height
      const dir = hs > 0.5 ? new THREE.Vector3(v.x / hs, 0, v.z / hs) : new THREE.Vector3(1, 0, 0),
        side = new THREE.Vector3(-dir.z, 0, dir.x);
      RCAM.pos = P.clone().addScaledVector(dir, 10).addScaledVector(side, 7);
      RCAM.pos.y = Math.max(1.6, Math.min(d.y + 1, 6));
      RCAM.look = P.clone();
    }
    RCAM.look.lerp(P, k(0.12));
    chaseCam.position.copy(RCAM.pos);
    chaseCam.up.set(0, 1, 0);
    chaseCam.lookAt(RCAM.look);
    if (RCAM.fov0 == null) RCAM.fov0 = chaseCam.fov;
    const dist = RCAM.pos.distanceTo(P),
      want = Math.max(6, Math.min(70, (2 * Math.atan(0.7 / Math.max(0.5, dist)) * 180) / Math.PI));
    chaseCam.fov += (want - chaseCam.fov) * k(0.4);
    chaseCam.updateProjectionMatrix();
    return chaseCam;
  }
  // orbit
  const o = RCAM.orb,
    cy = Math.cos(o.pitch);
  if (!RCAM.look || jump) RCAM.look = P.clone();
  else RCAM.look.lerp(P, k(0.08));
  chaseCam.position.set(
    RCAM.look.x + Math.sin(o.yaw) * cy * o.dist,
    Math.max(0.05, RCAM.look.y + Math.sin(o.pitch) * o.dist),
    RCAM.look.z + Math.cos(o.yaw) * cy * o.dist
  );
  chaseCam.up.set(0, 1, 0);
  chaseCam.lookAt(RCAM.look);
  return chaseCam;
}
// orbit: drag on the 3D view, wheel to zoom
{
  let drag = null;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => {
    if (rcamOn() && camMode === 'orbit') drag = { x: e.clientX, y: e.clientY };
  });
  addEventListener('pointerup', () => (drag = null));
  addEventListener('pointermove', e => {
    if (!drag || !rcamOn() || camMode !== 'orbit') return;
    RCAM.orb.yaw -= (e.clientX - drag.x) * 0.008;
    RCAM.orb.pitch = Math.max(-1.2, Math.min(1.45, RCAM.orb.pitch + (e.clientY - drag.y) * 0.006));
    drag = { x: e.clientX, y: e.clientY };
  });
  cv.addEventListener(
    'wheel',
    e => {
      if (!rcamOn() || camMode !== 'orbit') return;
      e.preventDefault();
      RCAM.orb.dist = Math.max(0.35, Math.min(40, RCAM.orb.dist * Math.exp(e.deltaY * 0.0012)));
    },
    { passive: false }
  );
}
// a new camera from the start: nothing eased from the last one
function rcamReset() {
  RCAM.q = RCAM.pos = RCAM.look = RCAM.dir = RCAM.last = null;
}
