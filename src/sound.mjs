export function makeDeskAudio(){
  const Context=globalThis.AudioContext??globalThis.webkitAudioContext;
  let ctx,master,noiseBuffer,enabled=true;
  function setEnabled(next){
    enabled=next;
    if(master)master.gain.setTargetAtTime(enabled ? .42 : 0,ctx.currentTime,.014);
  }
  function activate(){
    if(!enabled||!Context)return;
    try{
      if(!ctx){
        ctx=new Context();
        master=ctx.createGain();master.gain.value=.42;master.connect(ctx.destination);
        noiseBuffer=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.28),ctx.sampleRate);
        const d=noiseBuffer.getChannelData(0);
        let seed=71;
        for(let i=0;i<d.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;d[i]=seed/2147483648-1;}
      }
      if(ctx.state==='suspended')void ctx.resume().catch(()=>{});
    }catch{}
  }
  function envelope(start,duration,level,attack=.006){
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(.0001,start);
    gain.gain.exponentialRampToValueAtTime(level,start+attack);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    gain.connect(master);
    return gain;
  }
  function tone(type,start,duration,hz,end,level){
    const src=ctx.createOscillator();
    src.type=type;
    src.frequency.setValueAtTime(hz,start);
    src.frequency.exponentialRampToValueAtTime(end,start+duration);
    const gain=envelope(start,duration,level);
    src.connect(gain);src.start(start);src.stop(start+duration+.003);
    src.onended=()=>{src.disconnect();gain.disconnect();};
  }
  function rustle(start,duration,hz,q,level,attack){
    const src=ctx.createBufferSource();src.buffer=noiseBuffer;
    const filter=ctx.createBiquadFilter();filter.type='bandpass';
    filter.frequency.value=hz;filter.Q.value=q;
    const gain=envelope(start,duration,level,attack);
    src.connect(filter);filter.connect(gain);src.start(start);src.stop(start+duration+.003);
    src.onended=()=>{src.disconnect();filter.disconnect();gain.disconnect();};
  }
  function cue(name){
    if(!enabled||!master||!ctx||ctx.state==='closed'||document.hidden)return;
    try{
      const t=ctx.currentTime+.01;
      if(name==='slide'){
        rustle(t,.105,1600,.68,.085,.025);
      }else if(name==='stamp'){
        tone('triangle',t,.091,149,76,.39);rustle(t,.065,910,.65,.24,.004);
        tone('sine',t+.041,.06,320,203,.09);
      }else if(name==='shutter'){
        rustle(t,.068,1300,1.3,.24,.004);tone('triangle',t,.12,249,103,.3);
        rustle(t+.071,.047,2100,1.3,.106,.004);
      }else if(name==='drop'){
        rustle(t,.11,1140,.8,.19,.025);tone('sine',t+.091,.14,147,71,.43);
        tone('triangle',t+.112,.095,290,176,.105);
      }else if(name==='win'){
        // A short brass desk bell: two rising strikes with a bright, fading overtone.
        tone('sine',t,.23,659,655,.23);tone('sine',t,.11,1592,1550,.067);
        tone('sine',t+.087,.36,988,983,.31);tone('sine',t+.087,.18,2384,2320,.081);
      }else if(name==='fail'){
        // The same dead-end signal regardless of why the route failed.
        tone('triangle',t,.13,332,251,.24);
        tone('triangle',t+.082,.18,208,131,.30);
        rustle(t+.086,.085,760,1.5,.14,.004);
      }else if(name==='retry'){
        // Paper pulled back into position, capped by a light mechanical click.
        rustle(t,.15,2150,.95,.19,.035);
        rustle(t+.105,.077,1150,1.1,.12,.01);
        tone('sine',t+.125,.069,480,441,.19);
      }else if(name==='return'){
        rustle(t,.07,840,.72,.1,.012);tone('sine',t,.11,195,105,.21);
      }
    }catch{}
  }
  return {supported:Boolean(Context),activate,setEnabled,cue};
}
