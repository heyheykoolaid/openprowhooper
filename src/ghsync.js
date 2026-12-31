// ============================================================ GitHub sync: upload calibration data to the project repo
// The token lives only in this browser (localStorage). It is never put in the game file or in exports.
// Use a fine-grained token limited to the one repo with "Contents: Read and write".
const gh = Object.assign(
  { owner: 'heyheykoolaid', repo: 'openprowhooper', branch: 'main', token: '', enabled: false, bbEnabled: false },
  store.get('ghsync', {})
);
const ghState = { queue: [], busy: false, last: '', ok: null };
const saveGh = () => store.set('ghsync', gh);
const slug = s =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
function b64(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
async function ghFetch(path, init = {}, repo) {
  /* repo: 'owner/name' to aim at one repo whatever Options says (official maps: the game repo) */
  const r = await fetch(`https://api.github.com/repos/${repo || gh.owner + '/' + gh.repo}${path}`, {
    ...init,
    headers: {
      'Accept': 'application/vnd.github+json',
      'Authorization': `Bearer ${gh.token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      ...(init.headers || {})
    }
  });
  let body = null;
  try {
    body = await r.json();
  } catch {}
  return { ok: r.ok, status: r.status, body };
}
async function ghTest() {
  if (!gh.token) return 'Add a token first.';
  try {
    const r = await ghFetch('');
    if (!r.ok)
      return r.status === 404
        ? `Can't see ${gh.owner}/${gh.repo} — check the name, or give the token access to it.`
        : r.status === 401
          ? 'Token rejected (expired or mistyped).'
          : `GitHub said ${r.status}.`;
    return r.body && r.body.permissions && r.body.permissions.push === false
      ? 'Connected, but this token can\'t write. Give it "Contents: Read and write".'
      : `Connected to ${gh.owner}/${gh.repo} ✓`;
  } catch (e) {
    return location.protocol.startsWith('http') && !location.hostname.endsWith('github.io') && !location.hostname.includes('localhost')
      ? "This page isn't allowed to reach GitHub (the Claude preview blocks it). Use the standalone game file."
      : "Couldn't reach GitHub — are you online?";
  }
}
function ghEnqueue(path, payload, message) {
  if (!gh.enabled || !gh.token) return false;
  ghState.queue.push({ path, content: JSON.stringify(payload), message, tries: 0 });
  ghPump();
  return true;
}
async function ghPump() {
  if (ghState.busy || !ghState.queue.length) return;
  ghState.busy = true;
  const job = ghState.queue[0];
  try {
    const r = await ghFetch(`/contents/${job.path.split('/').map(encodeURIComponent).join('/')}`, {
      method: 'PUT',
      body: JSON.stringify({ message: job.message, content: job.contentB64 || b64(job.content), branch: gh.branch })
    });
    if (r.ok) {
      ghState.queue.shift();
      ghState.ok = true;
      ghState.last = `↑ uploaded ${job.path.split('/').slice(-2).join('/')}`;
      if (job.path.startsWith('blackbox/') && !ghState.queue.some(j => j.path.startsWith('blackbox/'))) {
        bb.msg = 'Uploaded to GitHub ✓ — ask Claude to look at your Blackbox logs.';
        renderBB();
      }
    } else {
      job.tries++;
      ghState.ok = false;
      ghState.last = `upload failed (${r.status}${r.body && r.body.message ? ': ' + r.body.message : ''})`;
      if (job.tries >= 3 || r.status === 401 || r.status === 403 || r.status === 404) ghState.queue.shift();
    }
  } catch {
    job.tries++;
    ghState.ok = false;
    ghState.last = 'upload failed (offline or blocked here)';
    if (job.tries >= 3) ghState.queue.shift();
  }
  ghState.busy = false;
  if (train.on) renderTrain();
  renderGhStatus();
  if (ghState.queue.length) setTimeout(ghPump, ghState.ok ? 300 : 4000);
}
// one finished trick (5 reps): just those reps, with the flight around each one
function uploadTrick(name) {
  const labs = run.labels.filter(l => l.target === name && l.round === cal.round && !l.undone);
  if (!labs.length) return;
  const reps = labs.map(l => ({ ...l, trace: run.trace.filter(r => r[0] >= l.repStart - 2 && r[0] <= l.t + 1) }));
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  ghEnqueue(
    `calibration/round-${cal.round}/${slug(name)}/${stamp}-${run.id}.json`,
    {
      format: 'pro-whooper-training/3',
      build: '0.1',
      map: MAP_ID,
      camTilt: tune.camTilt,
      craft: { ...spec },
      tune,
      trick: name,
      round: cal.round,
      agreed: labs.filter(l => l.verdict === 'yes' && l.detected.includes(name)).length,
      examples: reps.map(r => ({ ...r, hz: TRACE_HZ, cols: TRACE_COLS }))
    },
    `calibration: ${name} ×${labs.filter(l => l.verdict === 'yes').length} (round ${cal.round})`
  );
}
function uploadRun(reason) {
  if (!run.id || !run.labels.length) return;
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  ghEnqueue(
    `calibration/round-${cal.round}/sessions/${stamp}-${run.id}.json`,
    {
      format: 'pro-whooper-session/2',
      build: '0.1',
      map: MAP_ID,
      camTilt: tune.camTilt,
      craft: { ...spec },
      tune,
      calib: cal,
      run: {
        id: run.id,
        started: run.started,
        round: run.round,
        hz: TRACE_HZ,
        cols: TRACE_COLS,
        trace: run.trace,
        events: run.events,
        labels: run.labels
      }
    },
    `calibration session: ${run.labels.length} labels (${reason})`
  );
}
// The GitHub settings and upload buttons are the project owner's tools: shown only to the pilot named heyheykoolaid.
// (This only tidies the menus for everyone else; it is not a lock. Nothing secret is behind it.)
// The owner's menus (owner, 2026-11-19, before sharing the game widely): the name is only a hint; they open with the owner
// key (the Cloudflare secret OWNER_KEY, saved in this browser: store 'ownerKey'), checked once by the drop-off (`ownerVerify`).
// While the drop-off has not been redeployed with /owner (it answers 404), or in a copy with no drop-off, the name still
// does, as before (store 'ownerOk' = { legacy: true }). `keyTag` only ties the check to the key it was made with.
const OWNER_NAME = 'heyheykoolaid',
  nameOwner = () => pilotName().toLowerCase() === OWNER_NAME;
const keyTag = k => {
  let h = 2166136261;
  for (let i = 0; i < k.length; i++) {
    h ^= k.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h.toString(36);
};
function ghMenus() {
  if (!nameOwner()) return false;
  const ok = store.get('ownerOk', null),
    key = store.get('ownerKey', '');
  return !!ok && (ok.legacy === true || (!!key && ok.k === keyTag(key)));
}
function renderGhStatus() {
  const el = $('#ghStatus');
  if (el)
    el.textContent = !ghMenus()
      ? ''
      : !gh.enabled
        ? 'upload off (Options)'
        : gh.token
          ? ghState.queue.length
            ? `uploading… (${ghState.queue.length} left)`
            : ghState.last || `ready → ${gh.owner}/${gh.repo}`
          : 'not set up';
}
// ---- Options (owner, 2026-12-01: "needs some serious love … hard to read … not grouped well"): tabs down the side, one plain row
// per setting (label, one line of help, the control on the right), Bungee only for headings. Every control keeps its old id, so the
// change / input / click handlers below are unchanged. `data-def` on a control is its default for "Back to defaults".
const OPT = { tab: store.get('optTab', 'pilot'), q: '' };
// Shared navigation. Keep individual section keys for defaults, undo and saved preferences.
function settingsTabs() {
  return [['controls','Controls'], ['camera','Camera'], ['sound','Audio'],
    ['graphics','Graphics'], ['hud','HUD'], ['pilot','General']];
}
function settingsGroup(key) {
  return key === 'perf' ? 'graphics' : key === 'osd' ? 'hud' : key;
}
function optRow(label, help, ctl, opts = {}) {
  const q = (label + ' ' + (help || ''))
    .toLowerCase()
    .replace(/<[^>]*>/g, '')
    .replace(/"/g, '');
  const tag = opts.chk ? 'label' : 'div';
  return `<${tag} class="oRow${opts.wide ? ' wide' : ''}" data-q="${q}"${opts.title ? ` title="${opts.title}"` : ''}><span class="oTxt"><b>${label}</b>${help ? `<small>${help}</small>` : ''}</span><span class="oCtl">${ctl}</span></${tag}>`;
}
const optChk = (id, on, def) => `<input type="checkbox" class="oSw" id="${id}" ${on ? 'checked' : ''} data-def="${def ? 1 : 0}">`;
function optSel(id, list, cur, def) {
  return `<select id="${id}" data-def="${def}">${list.map(([v, l]) => `<option value="${v}" ${String(cur) === String(v) ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
}
function openOptions() {
  show('#optionsScreen');
  if (mode === 'fly') {
    mode = 'paused';
    train.pausedForList = true;
  }
  const own = nameOwner();
  const tabs = settingsTabs();
  if (own) tabs.push(['owner', 'Owner']);
  OPT.tab = settingsGroup(OPT.tab);
  if (OPT.tab === 'controls' || !tabs.some(([k]) => k === OPT.tab)) OPT.tab = 'pilot';
  const resCur = PERF.resAuto ? 'auto' : [1, 0.85, 0.7, 0.5].find(v => Math.abs(PERF.res - v) < 0.01) || 1;
  const gpuBanner = GPU_SOFT
    ? `<div class="oBanner"><b>Your graphics card isn't being used.</b> The browser has hardware acceleration off, so the game draws slowly on the
       processor. Chrome / Edge: Settings → System → "Use graphics acceleration when available", then restart the browser. Firefox: Settings →
       General → Performance.</div>`
    : '';
  const sec = {
    pilot: `<h3>Pilot &amp; privacy</h3>
      <div class="oRow wide"><span class="oTxt"><b>Pilot name</b><small>Shown on the board and with anything you share.</small></span><span class="oCtl"><input id="optPilotName" maxlength="24" value="${esc(pilotName())}" onkeydown="event.stopPropagation()"></span></div>
      ${optRow('Share flight telemetry', 'Send your runs to the project, so the trick rules can be tuned to real flying.', `<input type="checkbox" class="oSw" id="telOn" ${tel.on ? 'checked' : ''}>`, { chk: 1 })}
      ${optRow('Let other pilots review your runs', "They see the replay, your pilot name and the game's calls, and say what each trick was.", `<input type="checkbox" class="oSw" id="reviewOkOn" ${reviewOkOn() ? 'checked' : ''}>`, { chk: 1 })}
      <details class="optExplain"><summary>What is sent, why, and what is not</summary>
        <p><b>What:</b> when a Free Fly or Session run ends: the flight path and attitude, your sticks and throttle, every trick the game called (and how sure it was), your F / Q flags, and your craft, rates and camera tilt. About 30–80 KB a minute; runs under ${TEL.minSeconds} seconds and RaceGOW laps are skipped.</p>
        <p><b>Why:</b> real flying is what the trick rules are tuned against. Tricks you confirm also become examples in the trick library everyone's game compares moves against (only how the quad turned, never your name or the flight itself).</p>
        <p><b>Not sent:</b> no e-mail or device details, never any access token. Runs carry your pilot name and a random id made in this browser (<code>${esc(tel.pilot || 'made when you turn this on')}</code>).</p>
      </details>
      <p class="oNote" id="telStatus"></p>
      <div class="row"><button id="telExport" class="ghost">Save waiting flights as a file</button><button id="telForget" class="ghost">Delete flights kept here</button><button id="telCollect" class="ghost hide">Download everything in the project database</button></div>`,
    sound: `<h3>Audio</h3>
      ${optRow('Motor sound', 'The whoop: motors, wind, hits.', `<input id="optVol" type="range" min="0" max="1" step="0.01" value="${store.get('vol', 0.25)}" data-def="0.25">`)}
      ${optRow(
        'Motor model',
        'Classic uses the original motor sound. Choppoop follows each motor and prop.',
        optSel(
          'optMotorVoice',
          [
            ['classic', 'Classic'],
            ['choppoop', 'Choppoop']
          ],
          motorVoice,
          DEFAULT_MOTOR_VOICE
        )
      )}
      ${optRow('Reward volume', 'KWAD letters and banked combos. Set to zero to mute.', `<input id="optRewards" type="range" min="0" max="1" step="0.01" value="${rewardLevel}" data-def="0.25">`)}
      ${optRow('Music', 'byTe_me Radio and the built-in track.', `<input id="optMusic" type="range" min="0" max="1" step="0.01" value="${music.el.volume}" data-def="0.25">`)}`,
    graphics: `<h3>Graphics</h3>${gpuBanner}
      <div class="oPresets"><button data-gfx="low" title="Shadows, glow and screen effects off, 4 map lights, resolution 70%">Low<small>slower computers</small></button><button data-gfx="normal" title="Shadows, glow and screen effects on, map lights Auto, resolution Auto">Normal<small>the full look</small></button></div>
      ${optRow('Shadows', 'Turning them off is much lighter on slower computers.', optChk('optShadows', PERF.shadows, true), { chk: 1 })}
      ${optRow('Neon glow', 'The glow round neon and lit signs.', optChk('optBloom', BLOOM.on, true), { chk: 1 })}
      ${optRow('Screen effects', 'Vignette and scanlines.', optChk('optFx', PERF.fx, true), { chk: 1 })}
      ${optRow(
        'Map lights',
        'Lamps that really light the map. Each one costs frame rate; Auto drops to a few if flying runs under 50 fps.',
        optSel(
          'optLights',
          [
            ['auto', 'Auto'],
            ['full', 'Full'],
            ['few', 'Few (4)'],
            ['off', 'Off']
          ],
          PERF.lights,
          'auto'
        )
      )}
      ${optRow(
        'Render resolution',
        'Lower is faster and softer. Auto drops it when the frame rate does.',
        optSel(
          'optRes',
          [
            ['auto', 'Auto'],
            [1, '100%'],
            [0.85, '85%'],
            [0.7, '70%'],
            [0.5, '50%']
          ],
          resCur,
          'auto'
        )
      )}
      <p class="oNote">Graphics card: ${esc(GPU || 'unknown')}</p>`,
    camera: `<h3>Camera</h3>
      ${optRow(
        'Camera look',
        'How the FPV picture looks. Only the picture changes, never the flight.',
        optSel(
          'optLook',
          [
            ['clean', 'Clean'],
            ['analog', 'Analog'],
            ['hd', 'HD digital']
          ],
          LOOK.mode,
          'clean'
        )
      )}
      ${optRow('Video breakup', 'With Analog or HD: the picture breaks up far away or behind buildings, like a real video link.', optChk('optBreakup', LOOK.breakup, true), { chk: 1 })}
      ${optRow('Field of view', 'How wide the camera sees, side to side.', `<input type=range data-t="camFov" data-def="118" min=60 max=170 step=1 value="${tune.camFov}" oninput="this.nextElementSibling.textContent=this.value+'°'"><b class="gVal">${tune.camFov}°</b>`)}
      ${optRow('Camera tilt', 'How far the camera points up.', `<input type=range data-t="camTilt" data-def="20" min=0 max=80 step=1 value="${tune.camTilt}" oninput="this.nextElementSibling.textContent=this.value+'°'"><b class="gVal">${tune.camTilt}°</b>`)}`,
    osd: `<h3>On-screen display (OSD)</h3>
      ${optRow(
        'Flight HUD',
        'Free Fly and Sessions. Training, races and replays keep their own layouts.',
        optSel(
          'flightStyle',
          [
            ['arcade', 'Arcade'],
            ['minimal', 'Minimal'],
            ['goggles', 'Goggles'],
            ['classic', 'Classic']
          ],
          OSD.presentation,
          'arcade'
        )
      )}
      ${optRow(
        'Arcade K.W.A.D. checklist',
        'Dynamic shows objectives before takeoff and for three seconds after a pickup. Expanded keeps them visible. Compact shows letters only. Pause to see the list.',
        optSel('flightKwadMode', [['dynamic', 'Dynamic'], ['expanded', 'Expanded'], ['compact', 'Compact']], OSD.kwadDisplay, 'dynamic')
      )}
      ${osdPrevHtml()}
      ${optRow('Crosshair', '', optChk('osdCross', OSD.cross, true), { chk: 1 })}
      ${optRow(
        'Throttle',
        '',
        optSel(
          'osdThrPos',
          [
            ['right', 'Bottom right'],
            ['mid', 'Centre'],
            ['off', 'Off']
          ],
          OSD.thr,
          'right'
        )
      )}
      ${optRow('Pitch angle', "The flight controller's pitch, nose up +.", optChk('osdPitch_', OSD.pitch, false), { chk: 1 })}
      ${optRow('Roll angle', "The flight controller's roll, right +.", optChk('osdRoll_', OSD.roll, false), { chk: 1 })}
      ${optRow('Speed', '', optChk('osdSpd_', OSD.spd, true), { chk: 1 })}
      ${optRow('Altitude', '', optChk('osdAlt_', OSD.alt, true), { chk: 1 })}
      ${optRow('Flight timer', '', optChk('osdTimer_', OSD.timer, true), { chk: 1 })}
      ${optRow('Flight mode', '', optChk('osdMode_', OSD.mode, true), { chk: 1 })}
      ${optRow('Battery', 'Only with battery life on.', optChk('osdBat_', OSD.bat, true), { chk: 1 })}
      ${optRow('Font size', '', `<input id="osdSize" type=range min=70 max=160 step=5 value="${OSD.size}" data-def="100" oninput="this.nextElementSibling.textContent=this.value+'%'"><b class="gVal">${OSD.size}%</b>`)}`,
    hud: `<h3>HUD & gameplay</h3>
      ${optRow("Highlight today's K.W.A.D. objects", "A soft green cloud and the letter over the objects for today's A and D, until you take the letter.", optChk('optKwGlow', store.get('kwadGlow', true), true), { chk: 1 })}
      ${optRow('Show My tricks while flying', 'Your three pinned tricks (or the closest to their next badge) under the K.W.A.D. list, with clean landings this flight. Pick them in My profile.', optChk('optMtOsd', store.get('mtOsd', false), false), { chk: 1 })}
      ${optRow('Show what counted while flying', 'Each over, under, gap and pole pass as the game logs it. Key: Z.', optChk('optPass', passUI.on, true), { chk: 1 })}
      ${optRow('Show "maybe" guesses while flying', "The trick library's guesses (never scored). They always wait for you in SKITTLES mode.", optChk('optMaybe', store.get('maybeFlash', false), false), { chk: 1 })}`,
    perf: `<h3>Performance</h3>
      ${optRow('Performance overlay', 'Frame rate and where the time goes. Key: F3.', optChk('optPerf', PERF.on, false), { chk: 1 })}
      ${optRow('Trick detection on its own core', 'Smoother on slower computers. Untick it if tricks stop being called, then tell us.' + `<strong id="detSwitchNote" role="status">${DW.switchAfterReset === null ? '' : ' Applies on respawn or next flight.'}</strong>`, optChk('optDetW', store.get('detWorker', true), true), { chk: 1 })}
      ${optRow("Keep the scenery's shadows", 'Draws them once instead of every frame. The same picture, less work. Untick it if a shadow looks wrong, then tell us.', optChk('optShCache', SHADOW_CACHE.on, true), { chk: 1 })}
      ${optRow('Low-latency display', 'About a frame less input lag where the browser supports it. May tear. Applies after a reload.', optChk('optLowLat', store.get('lowLatency', false), false), { chk: 1 })}
`,
    owner: own
      ? `<h3>Owner</h3><div class="row"><input id="optOwnerKey" type="password" placeholder="${store.get('ownerKey', '') ? 'owner key saved' : 'owner key'}" autocomplete="off"><button data-owner="save">Save</button>${store.get('ownerKey', '') ? '<button data-owner="forget" class="ghost">Forget</button>' : ''}</div><p class="oNote" id="ownerMsg">${ownerStatus()}</p>
      <div id="ghSection" class="${ghMenus() ? '' : 'hide'}">
    <label class="chk big"><input type="checkbox" id="ghEnabled" ${gh.enabled ? 'checked' : ''}> Upload calibration data to GitHub</label>
    <details class="optExplain"><summary>What it does, why, and what is not sent</summary>
      <p><b>What it does:</b> when you fly <i>Trick Calibration</i>, every rep you confirm is recorded — the flight path and rotations, your ✓/✗ labels, what the trick detector decided, and your craft and tune. With this on, those recordings are uploaded to the project repo <code>${gh.owner}/${gh.repo}</code> in the <code>calibration/</code> folder: one file each time a trick reaches 5 reps, and the whole session when a round is finished (or when you press ↑ Upload).</p>
      <p><b>Why:</b> so Claude can pull the data whenever you ask, replay your real flights through the detector, see where it disagrees with you, and tune the trick rules to how pilots actually fly.</p>
      <p><b>What's not sent:</b> no personal details, no radio or device info, and never your access token. Free flying is only shared if you turn on flight telemetry above. Off by default — with it off, data stays in this browser and you can still export a file by hand.</p>
    </details>
    <div id="ghFields" class="${gh.enabled ? '' : 'hide'}">
      <label>Repo owner<input id="ghOwner" value="${gh.owner}"></label>
      <label>Repo name<input id="ghRepo" value="${gh.repo}"></label>
      <label>Branch<input id="ghBranch" value="${gh.branch}"></label>
      <label>Access token<input id="ghToken" type="password" autocomplete="off" placeholder="github_pat_…" value="${gh.token ? '••••••••' : ''}"></label>
      <div class="row"><button id="ghSave">Save &amp; test</button><button id="ghForget" class="ghost">Forget token</button></div>
      <p id="ghMsg" class="note">${gh.token ? '' : 'Add a token to start uploading.'}</p>
      <details><summary>How to make the token (2 minutes)</summary><ol class="bb">
        <li>On GitHub: Settings → Developer settings → Personal access tokens → <b>Fine-grained tokens</b> → Generate new token.</li>
        <li>Repository access: <b>Only select repositories</b> → ${gh.owner}/${gh.repo}.</li>
        <li>Permissions → Repository permissions → <b>Contents: Read and write</b>. Nothing else.</li>
        <li>Set an expiry, generate, paste it here. It's kept in this browser only — never in the game file, exports or uploads.</li></ol></details>
      <p class="note">Uploading works from the standalone game file or a hosted copy. The preview inside Claude blocks connections to other sites.</p>
    </div>
    `
      : ''
  };
  const sections = ['camera','sound','graphics','perf','hud','osd','pilot'];
  if (own) sections.push('owner');
  const resetLabels = { graphics:'graphics', perf:'performance', hud:'HUD', osd:'OSD' };
  $('#optBody').innerHTML = `<div class="opt">
    <nav class="optNav"><input id="optSearch" type="search" placeholder="Search settings" value="${esc(OPT.q)}" onkeydown="event.stopPropagation()">
      ${tabs.map(([k, l]) => `<button ${k === 'controls' ? 'data-act="controls"' : `data-opttab="${k}"`} class="${OPT.tab === k ? 'on' : ''}">${l}</button>`).join('')}</nav>
    <div class="optMain">${sections.map(k => `<section data-ot="${k}" class="${OPT.tab === settingsGroup(k) ? '' : 'hide'}">${sec[k]}${['sound', 'graphics', 'camera', 'osd', 'hud', 'perf'].includes(k) ? `<div class="oFoot"><button class="ghost" data-optdef="${k}">Restore ${resetLabels[k] ? resetLabels[k] + ' ' : ''}defaults</button><button class="ghost" data-optundo="${k}" hidden>Undo reset</button></div>` : ''}</section>`).join('')}</div>
  </div>`;
  if (OPT.q) optFilter();
  for(const btn of document.querySelectorAll('#optBody [data-optundo]')) optUndoState(btn.closest('section'));
  osdPrevFit();
  telRenderStatus();
}
// Retain just the controls this section can reset. Exclude identity, sharing and bindings.
const optResets=new Map();
function optState(section) {
  const fields={};
  for(const el of section.querySelectorAll('[data-def]')){
    fields[el.id||el.dataset.t]=el.type==='checkbox'?String(+el.checked):el.value;
  }
  return {fields,pos:section.dataset.ot==='osd'?OSD.pos:undefined};
}
function optUndoState(section) {
  const btn=section?.querySelector('[data-optundo]');
  if(!btn)return;
  const saved=optResets.get(section.dataset.ot);
  btn.hidden=!saved||saved.after!==JSON.stringify(optState(section));
}
for(const evt of ['input','change'])document.addEventListener(evt,e=>{
  if(e.target.matches?.('#optBody [data-def]'))optUndoState(e.target.closest('section'));
});
function optFilter() {
  setTimeout(osdPrevFit, 0);
  const q = OPT.q.trim().toLowerCase(),
    main = $('#optionsScreen .optMain');
  if (!main) return;
  main.classList.toggle('searching', !!q);
  for (const s of main.querySelectorAll('section')) {
    if (!q) {
      s.classList.toggle('hide', settingsGroup(s.dataset.ot) !== OPT.tab);
      for (const r of s.querySelectorAll('[data-q]')) r.classList.remove('hide');
      continue;
    }
    let any = false;
    for (const r of s.querySelectorAll('[data-q]')) {
      const hit = q.split(/\s+/).every(w => r.dataset.q.includes(w));
      r.classList.toggle('hide', !hit);
      any = any || hit;
    }
    s.classList.toggle('hide', !any);
  }
}
document.addEventListener('input', e => {
  if (e.target.id !== 'optSearch') return;
  OPT.q = e.target.value;
  optFilter();
});
document.addEventListener('click', e => {
  const t = e.target.closest && e.target.closest('[data-opttab],[data-optdef],[data-optundo]');
  if (!t || !t.closest('#optionsScreen')) return;
  if (t.dataset.opttab) {
    OPT.tab = t.dataset.opttab;
    OPT.q = '';
    store.set('optTab', OPT.tab);
    const s = $('#optSearch');
    if (s) s.value = '';
    for (const b of document.querySelectorAll('#optionsScreen [data-opttab]')) b.classList.toggle('on', b === t);
    optFilter();
    $('#optionsScreen .panel').scrollTop = 0;
    $('#optionsScreen .optMain').scrollTop = 0;
    osdPrevFit();
    return;
  }
  const section=t.closest('section'),key=section.dataset.ot,before=optState(section);
  const undo=t.dataset.optundo&&optResets.get(key);
  if(t.dataset.optundo&&undo?.after!==JSON.stringify(before))return optUndoState(section);
  if(key==='osd')osdSet('pos',undo?.before.pos||{});
  for(const el of section.querySelectorAll('[data-def]')){
    const d=undo?.before.fields[el.id||el.dataset.t]??el.dataset.def;
    if (el.type === 'checkbox') {
      if (el.checked === (d === '1')) continue;
      el.checked = d === '1';
    } else {
      if (String(el.value) === d) continue;
      el.value = d;
    }
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }
  const after=JSON.stringify(optState(section));
  if(undo)optResets.delete(key);
  else if(after!==JSON.stringify(before))optResets.set(key,{before,after});
  optUndoState(section);
  flash(undo?'<b>RESET UNDONE</b>':'<b>DEFAULTS RESTORED</b>', 'near');
});
document.addEventListener('change', e => {
  if (e.target.id === 'flightStyle') osdSet('presentation', e.target.value);
  if (e.target.id === 'flightKwadMode') osdSet('kwadDisplay', e.target.value);
  if (e.target.id === 'optMotorVoice') {
    store.set('motorVoice', e.target.value);
    setMotorVoice(e.target.value);
  }
  if (e.target.id === 'telOn') telSet(e.target.checked);
  if (e.target.id === 'optKwGlow') store.set('kwadGlow', e.target.checked);
  if (e.target.id === 'optMtOsd') {
    store.set('mtOsd', e.target.checked);
    mtOsdRender();
  }
  if (e.target.id === 'optPass') {
    passUI.on = e.target.checked;
    store.set('passFeed', passUI.on);
  }
  if (e.target.id === 'optBloom') {
    BLOOM.on = e.target.checked;
    store.set('bloom', BLOOM.on);
  }
  if (e.target.id === 'optShadows') {
    PERF.shadows = e.target.checked;
    store.set('shadows', PERF.shadows);
    perfApply();
  }
  if (e.target.id === 'optLights') {
    PERF.lights = e.target.value;
    store.set('mapLights', PERF.lights);
    PERF.lightsAuto = null;
    LA.t = 0;
    LA.t0 = 0;
    LA.n = 0;
    mapLightsBuild();
  }
  if (e.target.id === 'optRes') {
    PERF.resAuto = e.target.value === 'auto';
    PERF.res = PERF.resAuto ? 1 : +e.target.value || 1;
    store.set('renderScale', PERF.resAuto ? 'auto' : PERF.res);
    perfApply();
  }
  if (e.target.id === 'optShCache') {
    SHADOW_CACHE.on = e.target.checked;
    store.set('shadowCache', SHADOW_CACHE.on);
  }
  if (e.target.id === 'optPerf') perfToggle(e.target.checked);
  if (e.target.id === 'optFx') {
    PERF.fx = e.target.checked;
    store.set('screenFx', PERF.fx);
  }
  if (e.target.id === 'optLook') lookSet(e.target.value);
  {
    const k = {
      osdCross: 'cross',
      osdPitch_: 'pitch',
      osdRoll_: 'roll',
      osdSpd_: 'spd',
      osdAlt_: 'alt',
      osdTimer_: 'timer',
      osdMode_: 'mode',
      osdBat_: 'bat'
    }[e.target.id];
    if (k) osdSet(k, e.target.checked);
    if (e.target.id === 'osdThrPos') {
      delete OSD.pos.osdThr;
      osdSet('thr', e.target.value);
    }
  }
  if (e.target.id === 'optBreakup') lookSet(null, e.target.checked);
  if (e.target.id === 'optDetW') {
    store.set('detWorker', e.target.checked);
    const applied = dwSelect(e.target.checked);
    $('#detSwitchNote').textContent = applied ? '' : ' Applies on respawn or next flight.';
    if (!applied) return;
    flash(`<b>TRICK DETECTION ${DW.on ? 'ON ITS OWN CORE' : 'IN THE PAGE'}</b>`, 'near');
  }
  if (e.target.id === 'optLowLat') {
    store.set('lowLatency', e.target.checked);
    flash(`<b>LOW-LATENCY DISPLAY ${e.target.checked ? 'ON' : 'OFF'}</b><small>reload the page to apply it</small>`, 'near');
  }
  if (e.target.id === 'optMaybe') store.set('maybeFlash', e.target.checked);
  if (e.target.id === 'ghEnabled') {
    gh.enabled = e.target.checked;
    saveGh();
    $('#ghFields').classList.toggle('hide', !gh.enabled);
    renderGhStatus();
  }
  if (e.target.id === 'optVol') {
    store.set('vol', +e.target.value);
    if (window._master) window._master.gain.value = +e.target.value;
    const v = $('#vol');
    if (v) v.value = e.target.value;
  }
});
document.addEventListener('input', e => {
  if (e.target.id === 'osdSize') osdSet('size', +e.target.value);
  if (e.target.id === 'optRewards') {
    rewardLevel = +e.target.value;
    store.set('rewardVol', rewardLevel);
    if (SND.rewards) SND.rewards.gain.value = rewardLevel;
  }
  if (e.target.id === 'optMusic') {
    music.el.volume = +e.target.value;
    store.set('musicVol', music.el.volume);
    const m = $('#mVol');
    if (m) m.value = e.target.value;
  }
});
document.addEventListener('click', async e => {
  if (e.target.id === 'ghSave') {
    gh.owner = $('#ghOwner').value.trim();
    gh.repo = $('#ghRepo').value.trim();
    gh.branch = $('#ghBranch').value.trim() || 'main';
    const tk = $('#ghToken').value.trim();
    if (tk && !/^•+$/.test(tk)) gh.token = tk;
    saveGh();
    $('#ghMsg').textContent = 'Testing…';
    $('#ghMsg').textContent = await ghTest();
    renderGhStatus();
  }
  if (e.target.id === 'ghForget') {
    gh.token = '';
    saveGh();
    $('#ghToken').value = '';
    $('#ghMsg').textContent = 'Token removed from this browser.';
    renderGhStatus();
  }
  if (e.target.closest('[data-act="sync"]') || e.target.closest('[data-act="options"]')) openOptions();
  if (e.target.closest('[data-act="optclose"]')) {
    if (train.pausedForList) closeChecklist();
    else show(mode === 'menu' ? '#mainMenu' : '#pause');
  }
  const b = e.target.closest('[data-tr="upload"]');
  if (b) {
    if (!gh.enabled || !gh.token) openOptions();
    else {
      uploadRun('manual');
      train.msg = 'Uploading this session…';
      renderTrain();
    }
  }
});
