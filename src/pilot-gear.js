  // Frozen snapshots keep a pilot's public card stable while they try other setups.
  function snapshot(s){
    return passGear({build:s.spec,rates:{...s.tune.rates,type:s.tune.ratesType}});
  }
  const pictures=new Map();
  // One still from the game's own whoop mesh. No second WebGL context or per-frame work.
  function portrait(sp,wear=null,studio=null){
    const lab=typeof flightLab!=='undefined'&&flightLab?.pilot;
    wear=lab&&lab.cleanWear(wear);
    if(wear)sp=lab.paintSpec(sp,wear);
    const key=JSON.stringify([sp,wear,studio,!!lab?.image?.naturalWidth]);
    if(pictures.has(key))return pictures.get(key);
    const T=THREE, w=480,h=280, scene=new T.Scene(), cam=new T.PerspectiveCamera(32,w/h,.002,3);
    const old=renderer.getRenderTarget(),target=new T.WebGLRenderTarget(w,h,{colorSpace:T.SRGBColorSpace});
    const col=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha(),auto=renderer.autoClear;
    let url='';
    try{
      const part=(wear||studio)?{begin(g){this.start=g.children.length},end(g,k){(this[k]??=[]).push(...g.children.slice(this.start))}}:null;
      const p=S.buildDrone(sp),src=makeWhoopMesh(p,sp,S.defaultTune(),part),mesh=src.g;
      if(wear){
        const items=flightOrnaments(src,part,wear);
        if(items)mesh.add(items);
      }
      if(studio)hatLab.mountPortrait(mesh,part,studio);
      scene.add(mesh,new T.HemisphereLight(0xffffff,0x90a0c7,1.85));
      for(const [x,y,z,c,power] of [[.6,.8,-.4,0xfff8ed,2.5],[-.6,.3,.7,0x94d9ff,2.8]]){
        const light=new T.DirectionalLight(c,power);light.position.set(x,y,z);scene.add(light);
      }
      const d=(p.arm+p.rDuct)*(wear?.charm?4.95:studio?4.25:wear?.hat?4.55:4.1);
      cam.position.set(.49*d,.52*d,-.73*d);cam.lookAt(0,studio?.009:.001,0);
      // Reserve headroom above the antenna without changing the in-flight camera.
      if(wear?.charm)cam.setViewOffset(w,h,0,-24,w,h);
      renderer.setRenderTarget(target);renderer.setClearColor(0,0);renderer.autoClear=true;
      renderer.render(scene,cam);
      const bytes=new Uint8Array(w*h*4);
      renderer.readRenderTargetPixels(target,0,0,w,h,bytes);
      const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
      const ctx=canvas.getContext('2d'),image=ctx.createImageData(w,h);
      for(let y=0;y<h;y++)image.data.set(bytes.subarray(y*w*4,(y+1)*w*4),(h-y-1)*w*4);
      ctx.putImageData(image,0,0);url=canvas.toDataURL('image/webp',.94);
    }catch(e){console.warn('Pilot build picture unavailable',e)}
    finally{
      renderer.setRenderTarget(old);renderer.setClearColor(col,alpha);renderer.autoClear=auto;
      target.dispose();
      const resources=new Set();
      scene.traverse(o=>{if(o.isMesh){resources.add(o.geometry);for(const m of [].concat(o.material)){resources.add(m);if(m.map?.userData?.topper||m.map?.userData?.hat)resources.add(m.map)}}});
      for(const resource of resources)resource.dispose();
    }
    if(pictures.size>=8)pictures.delete(pictures.keys().next().value);
    pictures.set(key,url);return url;
  }
  const rateColumns=r=>r.type==='ACTUAL'?['Centre','Max','Expo']:['RC rate',...(r.type==='KISS'?['Rate','Curve']:['Super','Expo'])];
  function rateRows(r){
    return AX3.map(axis=>[axis,...Object.values(r[axis])]);
  }
  function rateView(r){
    if(!r)return '';
    return '<table><caption>'+r.type+' rates</caption><thead><tr><th>Axis</th>'+rateColumns(r).map(x=>'<th>'+x+'</th>').join('')+
      '</tr></thead><tbody>'+rateRows(r).map(([a,...values])=>'<tr><th scope="row">'+a+'</th>'+values.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  }
  let studioPortrait=0;
  function parts(sp,shared,studio=hatLab.equipped()){
    const lab=typeof flightLab!=='undefined'&&flightLab?.pilot;
    const wear=lab&&(shared===undefined?lab.forBuild(sp):lab.cleanWear(shared));
    if(wear?.hat==='crown')studio=null;
    const frame=S.PARTS.frames[sp.frame],ticket=++studioPortrait;
    const ready=!studio||hatLab.models.has(studio.id);
    const picture=portrait(sp,wear,ready?studio:null);
    if(!ready)hatLab.load(studio.id).then(()=>{
      const selector='img[data-studio="'+ticket+'"]';
      const img=root.querySelector(selector)||document.getElementById('psPublic')?.shadowRoot?.querySelector(selector);
      if(img)img.src=portrait(sp,wear,studio);
    }).catch(()=>{});

    const list=[['Motors',S.PARTS.motors[sp.motor]],['Props',S.PARTS.props[sp.prop]],['Battery',S.PARTS.batteries[sp.battery]],
      ['AIO',S.PARTS.electronics[sp.electronics]],['Camera',S.PARTS.cameras[fittedCamera(sp)]],['Canopy',S.PARTS.canopies[fittedCanopy(sp)]]];
    if(wear?.finish)list.push(['Finish',lab.finishes.find(f=>f.id===wear.finish)]);
    if(wear?.charm)list.push(['Antenna',{name:'Mini Clappy'}]);
    if(studio)list.push(['Hat',{name:hatLab.label(studio)}]);
    else if(wear?.hat)list.push(['Hat',{name:'Weekly crown'}]);
    return '<div class="rig"><div class="portrait">'+(picture?'<img data-studio="'+ticket+'" alt="'+esc(frame.name+(studio?' · '+hatLab.label(studio):''))+'" src="'+picture+'">':'')+
      '<b>'+esc(frame.name.replace(/ frame$/i,''))+'</b><small>'+esc(frame.size)+' mm · '+esc(frame.cells||1)+'S</small></div><dl>'+
      list.filter(([,part])=>part).map(([label,part])=>'<dt>'+label+'</dt><dd>'+esc(part.name)+'</dd>').join('')+'</dl></div>';
  }
  function gear(p){
    const kit=p.visitor?p:p.kit,sp=kit?.build,r=kit?.rates;
    if(!sp&&!r)return '';
    const tag=shown=>p.visitor?'':'<small class="visibility '+(shown?'shared':'')+'">'+(shown?(localDemo?'In preview':'On next post'):'Private')+'</small>';
    const warning=!p.visitor&&passHiddenHere.has(passKey(p.name))?
      '<p class="hint warn" role="status">Sharing changes are temporary in this tab. Save again before reloading.</p>':'';
    return warning+'<div class="gear '+(sp&&r?'':'single')+'">'+
      (sp?'<section class="box hardware">'+heading('Featured build',tag(p.build)+(!p.visitor?btn('gear','Choose & share '+icon('edit'),'link'):''))+parts(sp,p.visitor?p.wear||null:undefined,p.visitor?(p.localCard?hatLab.readHat(p.localHat):null):hatLab.equipped())+'</section>':'')+
      (r?'<section class="box sticks">'+heading('Rates',tag(p.rates)+(!p.visitor?btn('gear','Sharing '+icon('go'),'link'):p.preview?'':btn('compare','Compare to mine '+icon('go'),'link')))+rateView(r)+
      '<div class="copy">'+btn('copy','Copy rates','link')+'<small role="status"></small></div></section>':'')+'</div>';
  }
  async function copyRates(r,el){
    const text=['OPW · '+r.type+' rates',['Axis',...rateColumns(r)].join('\t'),...rateRows(r).map(row=>row.join('\t'))].join('\n');
    const output=el.nextElementSibling;
    try{await navigator.clipboard.writeText(text);output.textContent='Copied'}
    catch{const field=document.createElement('textarea');field.readOnly=true;field.value=text;output.replaceChildren(field);field.select()}
  }
  function gearPicker(p){
    const saved=garSetups(),choices=[['Currently fitted',snapshot(garSetupNow(''))],...saved.map(s=>[s.name,snapshot(s)])];
    if(p.frozen)choices.unshift(['On my profile',p.kit]);
    const box=dialog('Featured build','<label class="source">Garage setup<select name="source">'+choices.map(([name],i)=>'<option value="'+i+'">'+esc(name)+'</option>').join('')+
      '</select></label><div class="sample"></div><div class="sharing">'+
      '<label><input type="checkbox" name="showBuild" '+(p.build?'checked':'')+'>Show build publicly</label>'+
      '<label><input type="checkbox" name="showRates" '+(p.rates?'checked':'')+'>Share rates publicly</label></div>'+
      (localDemo?'<p class="hint">Only checked items appear in Public preview on this device. Try the saved setup there. Your Garage name, camera settings and tune stay private. Nothing uploads.</p>':'<p class="hint">These choices apply to your next posted 2:00 session. Earlier posts stay as they were. The replay still includes the quad and camera you flew. Your setup name stays private.</p>')+
      '<p class="hint warn" role="status"></p><div class="bottom">'+btn('close','Cancel','dark')+btn('apply','Save to profile','primary')+'</div>');
    const field=name=>box.querySelector('[name="'+name+'"]'),select=field('source'),get=()=>choices[+select.value][1];
    const refresh=()=>{
      const kit=get();
      if(!kit.rates)field('showRates').checked=false;
      field('showRates').disabled=!kit.rates;
      box.querySelector('.sample').innerHTML=parts(kit.build)+(kit.rates?rateView(kit.rates):'<p>This setup has no saved rates.</p>');
    };
    select.onchange=refresh;refresh();
    box.querySelector('[data-go=apply]').onclick=()=>{
      const kit=get(),show=field('showBuild').checked;
      saveProfile(box,p,{kit},{frame:show?kit.build.frame:'',build:show?kit.build:null,rates:field('showRates').checked?kit.rates:null});
    };
  }
  function trialControls(p){
    if(!p.visitor||p.preview||(!p.build&&!p.rates))return '';
    if(mode!=='menu')return '<p class="hint">Open this profile from the main menu to test fly without interrupting your session.</p>';
    return '<section class="trial"><div><h2>Test flight</h2><p role="status">'+esc(lbMapTitle(MAP_ID))+
      ' · Your setup stays saved. Esc returns here.</p></div><div class="choices">'+
      (p.build?btn('trial:build','Build only','dark','title="Their parts with your rates"'):'')+
      (p.rates?btn('trial:rates','Rates only','dark','title="Your build with their rates"'):'')+
      (p.build&&p.rates?btn('trial:both','▶ Try both','primary'):'')+'</div></section>';
  }
  function trialSetup(p,choice){
    const kit=passGear(p);
    const hardware=choice==='build'||choice==='both',sticks=choice==='rates'||choice==='both';
    if((!hardware&&!sticks)||(hardware&&!kit.build)||(sticks&&!kit.rates))return null;
    const parts=hardware?kit.build:structuredClone(spec);
    // Never silently swap a missing battery or board on someone else's build.
    if(hardware){
      const fit=S.fitParts(parts);
      if(GAR_PARTK.some(k=>fit[k]!==parts[k]))return null;
    }
    const settings=structuredClone(tune);
    if(sticks){
      settings.ratesType=kit.rates.type;settings.rateProfile='';
      for(const a of AX3)Object.assign(settings.rates[a],kit.rates[a]);
    }
    return {parts,settings,physics:S.buildDrone(parts)};
  }
  // Snapshot the mixed setup before flight. Neither the live quad restored on
  // exit nor a later profile refresh should change what the pilot can save.
  function trialCopy(plan,name,choice){
    const setup=garSetupClean({spec:plan.parts,tune:plan.settings,video:labBridge.video});
    if(!setup)return null;
    const label=choice==='build'?'Build':choice==='rates'?'Rates':'Setup';
    const pilot=String(name).replace(/[\u0000-\u001f<>"&]/g,'').trim().slice(0,19)||'Pilot';
    const base=pilot+' - '+label, used=trialNames();
    setup.name=base;
    for(let i=2;used.has(setup.name.toLowerCase())&&i<=31;i++)setup.name=base+' '+i;
    return setup;
  }
  function trialNames(){
    const raw=store.get('setups',[]);
    return new Set((Array.isArray(raw)?raw:[]).map(x=>String(x?.name||'').trim().toLowerCase()));
  }
  function saveTrialCopy(copy,text){
    const name=text.trim();
    const setup=garSetupClean({...copy,name});
    if(!name||!setup||setup.name!==name)
      return {ok:false,message:'Use 1–30 characters without angle brackets, double quotes or &.'};
    if(trialNames().has(name.toLowerCase()))
      return {ok:false,message:'That name is taken. Choose another to keep both.'};
    // Never supply the previous setup or removal arguments. This only appends.
    return garWriteSetups(setup);
  }
  function offerTrialCopy(trial,copy,choice){
    const summary=choice==='build'?'Their build · Your rates':choice==='rates'?'Your build · Their rates':'Their build · Their rates';
    const form=document.createElement('form');
    form.className='trialCopy';
    form.innerHTML='<div class="tested"><small>'+summary+'</small><strong>'+
      esc(S.PARTS.frames[copy.spec.frame].name.replace(/ frame$/i,''))+' · '+esc(copy.tune.ratesType)+'</strong></div>'+
      '<label>New setup name<input name="setupName" maxlength="30" autocomplete="off"></label>'+
      '<div class="choices"><button type="submit" class="primary">Save to Garage</button>'+
      '<button type="button" class="dark" data-dismiss>Dismiss</button></div>'+
      '<p role="alert" hidden></p>';
    const field=form.elements.setupName,warning=form.querySelector('[role=alert]');
    field.value=copy.name;
    const dismiss=()=>{form.remove();trial.querySelector('button')?.focus({preventScroll:true})};
    form.querySelector('[data-dismiss]').onclick=dismiss;
    form.onkeydown=e=>{
      e.stopPropagation();
      if(e.key==='Escape'){e.preventDefault();dismiss()}
    };
    field.oninput=()=>{warning.hidden=true};
    form.onsubmit=e=>{
      e.preventDefault();
      if(!form.isConnected||mode!=='menu'||pilotTrial)return;
      const result=saveTrialCopy(copy,field.value);
      if(!result.ok){
        warning.textContent=result.message;warning.hidden=false;
        field.focus();field.select();return;
      }
      trial.querySelector('[role=status]').textContent='Saved “'+field.value.trim()+'” in Garage → My setups. Your fitted setup is unchanged.';
      dismiss();
    };
    trial.append(form);
    form.scrollIntoView({block:'nearest'});
  }
  function applyTrialSetup(parts,settings,physics){
    spec=parts;tune=settings;params=physics;
    drone.setParams(params,tune);drone.reset(world.spawn);
    detector.camTilt=tune.camTilt;
    buildDroneMesh();resize();
  }
  function startTrial(p,choice,trigger){
    if(pilotTrial||garageTestPage||mode!=='menu'||!visible('#pilotScreen'))return;
    const status=trigger.closest('.trial').querySelector('[role=status]');
    const exit=$('#returnGarage');
    try{
      const plan=trialSetup(p,choice);
      if(!plan){status.textContent='This setup is incompatible with this version of the game.';return}
      const copy=trialCopy(plan,p.name,choice);
      // Capture the previous Free Fly with its own camera before noKeepRun()
      // starts excluding the trial. hubKeepRun snapshots before its first await.
      hubKeepRun();
      pilotTrial={spec,tune,params,showFrame,sticks:stickUI.on,score,session,camMode,trigger,
        choice,y:$('#pilotPanel').scrollTop,screenY:$('#pilotScreen').scrollTop,exitText:exit.textContent};
      trigger.blur();
      applyTrialSetup(plan.parts,plan.settings,plan.physics);
      const label=choice==='build'?'Build only':choice==='rates'?'Rates only':'Build + rates';
      exit.textContent=label+' · Esc / Back to pilot';
      garageStartTest('pilot');
      flash('<b>TEST FLIGHT</b><small>'+esc(p.name)+' · '+label+' · No progression</small>');
      pilotTrial.copy=copy;
    }catch(err){
      console.warn('Profile trial unavailable',err);
      if(pilotTrial)endTrial();
      status.textContent='Test flight unavailable. Your setup is unchanged.';
    }
  }
  function endTrial(){
    const saved=pilotTrial;
    if(!saved)return;
    mode='menu';garageTestPage=null;
    $('#hud').classList.add('hide');
    const exit=$('#returnGarage');exit.hidden=true;exit.textContent=saved.exitText;
    drone.armed=false;armReady=false;kb.thr=0;acc=0;
    for(const k of Object.keys(keys))keys[k]=false;
    score=saved.score;session=saved.session;camMode=saved.camMode;
    stickUI.on=saved.sticks;stickUI.trail.length=0;
    try{
      setShowFrame(saved.showFrame);
      // From here the mesh and the next replay snapshot belong to the owner.
      // Clear the trial before applyTrialSetup rebuilds the drone, even when
      // both pilots use identical hardware.
      pilotTrial=null;
      applyTrialSetup(saved.spec,saved.tune,saved.params);
      detQ.length=0;lateTrick=null;bumpWait=null;crashLock=false;
      combo.names=[];combo.pts=0;combo.active=false;combo.chain=null;combo.lastT=0;
      invT.stop();invEntry=-1;
      resetFlightDetector();recapReset();
    }finally{
      pilotTrial=null;
      show('#pilotScreen');
      $('#pilotScreen').scrollTop=saved.screenY;$('#pilotPanel').scrollTop=saved.y;
      const trigger=saved.trigger.isConnected?saved.trigger:
        $('#psPublic')?.shadowRoot?.querySelector('[data-go="trial:'+saved.choice+'"]');
      if(trigger){
        trigger.focus({preventScroll:true});
        const trial=trigger.closest('.trial');
        trial.querySelector('.trialCopy')?.remove();
        trial.querySelector('[role=status]').textContent='Your setup is back · '+lbMapTitle(MAP_ID);
        if(saved.copy)offerTrialCopy(trial,saved.copy,saved.choice);
      }
      lastT=performance.now();
    }
  }
