function draw(context){
  ({world,renderer,scene,playRoot,drone,combo}=context);
  if(!document.getElementById('shipSignal')){
    const button=document.createElement('button');
    button.id='shipSignal';button.type='button';
    document.querySelector('[data-act="resume"]').after(button);
  }
  drawMothership();
}
function audio(el,mCur,getAudio){
    // Tap a copy of local playback so a suspended analyser cannot silence the player.
    let receiver, tap, bands, stream, attempt=0;
    window.shipAudioState=()=>({ctx:getAudio(),playing:!el.paused&&!el.muted&&el.volume>0&&el.readyState>=2,volume:el.volume});
    el.addEventListener('emptied',()=>{
      tap?.disconnect();tap=receiver=stream=null;attempt=0;
    });
    function attach(){
      attempt=performance.now()+1800;
      try {
        if (!el.captureStream || !getAudio()) return;
        tap?.disconnect();
        stream??=el.captureStream();
        if(!stream.getAudioTracks().length)return;
        tap=getAudio().createMediaStreamSource(stream);
        receiver=getAudio().createAnalyser();receiver.fftSize=1024;receiver.smoothingTimeConstant=.42;
        bands=new Uint8Array(receiver.frequencyBinCount);
        tap.connect(receiver);
      }catch{receiver=null;}
    }
    window.shipBands=()=>{
      if(!window.shipAudioState().playing||getAudio()?.state!=='running')return null;
      if(!receiver&&performance.now()>attempt)attach();
      if(!receiver)return null;
      receiver.getByteFrequencyData(bands);
      if(!bands.some(Boolean))return null;
      return [35,160,1600,6100].map((low,i)=>{
        const bin=getAudio().sampleRate/receiver.fftSize;
        const lo=Math.max(1,Math.floor(low/bin)),hi=Math.min(bands.length,Math.floor([160,1600,6100,15000][i]/bin));
        let sum=0,peak=0;
        for(let j=lo;j<hi;j++){sum+=bands[j];peak=Math.max(peak,bands[j]);}
        return (.65*peak+.35*sum/Math.max(1,hi-lo))/255;
      });
    };
    window.signalTitle=()=>{const track=mCur();return track?[track.title,track.artist].filter(Boolean).join('  /  '):'';};
    window.shipBeat = t => el.paused ? t*0.45 : el.currentTime*((mCur()?.bpm || 110)/60);
}

return {
 entry:S.MAPS.frequency,draw,audio,
 tick(now){window.shipTick?.(now/1000)},
 trick(r,n,p){window.shipTrick?.(r.name,r.obstacle,n,p)},
 beforeRender(cam,p){window.foldView?.(cam,p)}
};
