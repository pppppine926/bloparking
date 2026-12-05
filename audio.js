// Music uses local loops; short game sounds are generated at the audio clock.
const gameAudio=(()=>{
  const tracks={sunny:'audio/sunny-lane.wav',garden:'audio/garden-waltz.wav',colorNight:'audio/color-your-night.mp3'};
  const player=new Audio();
  player.loop=true;
  player.preload='none';
  player.volume=.75;
  let track='colorNight',muted=false,activated=false,ctx,noiseBuffer;
  const voices=new Set();
  try{
    const saved=localStorage.nuotutuMusic;
    if(Object.hasOwn(tracks,saved)||saved==='off')track=saved;
    muted=localStorage.nuotutuMute==='1';
  }catch{}
  function syncMusic(){
    if(!activated||document.hidden||track==='off'){player.pause();return;}
    if(player.getAttribute('src')!==tracks[track])player.src=tracks[track];
    if(player.paused)player.play().catch(()=>{});
  }
  function activate(){
    activated=true;
    if(!muted){
      try{
        ctx??=new (window.AudioContext||window.webkitAudioContext)();
        if(ctx.state!=='running')ctx.resume().catch(()=>{});
      }catch{}
    }
    syncMusic();
  }
  document.addEventListener('click',activate,true);
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)stopVoices();
    syncMusic();
  });
  function setTrack(value){
    track=value;
    try{localStorage.nuotutuMusic=value}catch{}
    activate();
  }
  function setMuted(value){
    muted=value;
    try{localStorage.nuotutuMute=muted?'1':'0'}catch{}
    if(muted)stopVoices();else activate();
  }
  function stopVoices(kind,carId){
    for(const voice of voices){
      if((!kind||voice.kind===kind)&&(carId===undefined||voice.carId===carId)){
        voice.volume.gain.cancelScheduledValues(ctx.currentTime);
        voice.volume.gain.setTargetAtTime(.0001,ctx.currentTime,.006);
        voice.source.stop(ctx.currentTime+.03);
      }
    }
  }
  function playVoice(source,filter,points,kind,at,carId){
    const volume=ctx.createGain();
    volume.gain.setValueAtTime(.0001,at);
    for(const [delay,gain] of points)volume.gain.exponentialRampToValueAtTime(gain,at+delay);
    if(filter){source.connect(filter);filter.connect(volume)}else source.connect(volume);
    volume.connect(ctx.destination);
    const voice={source,volume,kind,carId};voices.add(voice);
    source.onended=()=>{voices.delete(voice);source.disconnect();filter?.disconnect();volume.disconnect()};
    source.start(at);source.stop(at+points[points.length-1][0]+.01);
  }
  function noise(cutoff){
    if(!noiseBuffer){
      noiseBuffer=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
      const samples=noiseBuffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    const source=ctx.createBufferSource();source.buffer=noiseBuffer;source.loop=true;
    const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=cutoff;
    return [source,filter];
  }
  function available(){return !!ctx&&!muted&&!document.hidden}
  function engine(duration,exits,carId){
    if(!available())return;
    stopVoices('engine',carId);
    const now=ctx.currentTime, run=duration/1000;
    const end=exits ? run+.12 : run;
    const [air,band]=noise(1550);
    band.type='bandpass';band.Q.value=.85;
    band.frequency.setValueAtTime(1550,now);
    band.frequency.exponentialRampToValueAtTime(780,now+end*.35);
    band.frequency.exponentialRampToValueAtTime(290,now+end);
    playVoice(air,band,[[.04,.18],[end*.40,.10],[end,.0001]],'engine',now,carId);

    const glide=ctx.createOscillator();glide.type='sine';
    glide.frequency.setValueAtTime(455,now);
    glide.frequency.exponentialRampToValueAtTime(685,now+.065);
    glide.frequency.exponentialRampToValueAtTime(235,now+end*.72);
    glide.frequency.exponentialRampToValueAtTime(160,now+end);
    playVoice(glide,null,[[.038,.066],[end*.45,.037],[end*.8,.012],[end,.0001]],'engine',now,carId);
  }
  function impact(carId){
    if(!available())return;
    stopVoices('engine',carId);stopVoices('impact');
    const at=ctx.currentTime,thud=ctx.createOscillator();
    thud.frequency.setValueAtTime(162,at);thud.frequency.exponentialRampToValueAtTime(45,at+.14);
    playVoice(thud,null,[[.004,.29],[.045,.17],[.19,.0001]],'impact',at);
    playVoice(...noise(3100),[[.003,.28],[.035,.09],[.12,.0001]],'impact',at);
    const metal=ctx.createOscillator();metal.type='triangle';metal.frequency.value=657;
    playVoice(metal,null,[[.003,.042],[.095,.0001]],'impact',at+.02);
  }
  function tone(kind='click'){
    if(!available())return;
    (kind==='win'?[523,659,784]:[520]).forEach((f,i)=>{
      const osc=ctx.createOscillator();osc.type='triangle';osc.frequency.value=f;
      playVoice(osc,null,[[.005,.08],[.11,.0001]],'ui',ctx.currentTime+i*.09);
    });
  }
  return {get track(){return track},get muted(){return muted},setTrack,setMuted,engine,impact,tone,
    clearTraffic(){stopVoices('engine');stopVoices('impact')}};
})();
