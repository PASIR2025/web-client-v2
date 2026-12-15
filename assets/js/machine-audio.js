// One local audio bus for the main HMI and its same-origin Control frame.
window.MachineAudio=(()=>{
  let ctx,bus,noise,enabled=true;
  try{enabled=localStorage.getItem('machineAudio')!=='off';}catch{}
  const buttons=new Set(),states=new WeakMap(),last=new Map(),voices=new Map();
  function unlock(){
    if(!enabled||document.hidden)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        bus=ctx.createGain();bus.gain.value=.23;
        const limiter=ctx.createDynamicsCompressor();
        bus.connect(limiter).connect(ctx.destination);
        noise=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate);
        const data=noise.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      }
      if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    }catch{enabled=false;display();}
  }
  function display(){
    for(const b of buttons){
      b.textContent=enabled?'🔊':'🔇';
      b.title=enabled?'Silenciar máquinas':'Activar sonidos';
      b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(enabled));
    }
  }
  function attach(b){
    if(!b||buttons.has(b))return;
    buttons.add(b);display();
    const doc=b.ownerDocument;
    for(const event of ['pointerdown','pointerup','keydown'])doc.addEventListener(event,unlock,true);
    b.onclick=()=>{
      enabled=!enabled;unlock();display();
      if(bus)bus.gain.setTargetAtTime(enabled ? .23 : 0,ctx.currentTime,.015);
      try{localStorage.setItem('machineAudio',enabled?'on':'off');}catch{}
      if(enabled&&bus)burst(1100,.06,.32);
    };
  }
  function burst(hz,duration,level,delay=0){
    const t=ctx.currentTime+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    src.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.6;
    gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    src.connect(filter).connect(gain).connect(bus);src.start(t);src.stop(t+duration);
  }
  function sustain(key,type,value){
    let voice=voices.get(key);
    if(!voice){
      const gain=ctx.createGain();gain.gain.value=0;gain.connect(bus);
      const motor=type==='motor',src=motor?ctx.createOscillator():ctx.createBufferSource();
      if(motor){src.type='triangle';src.connect(gain);}
      else{
        src.loop=true;src.buffer=noise;
        const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=1350;src.connect(f).connect(gain);
      }
      src.start();voice={src,gain,owners:new Map()};voices.set(key,voice);
    }
    if(type==='motor')voice.src.frequency.setTargetAtTime(48+65*Math.min(1,Math.abs(value)),ctx.currentTime,.13);
    voice.gain.gain.setTargetAtTime(type==='motor' ? .22 : .16,ctx.currentTime,.04);
    return voice;
  }
  function sample(owner,e,type,value,active){
    const key=type+':'+(e.tag||e.id),old=states.get(e);
    if(!active||!enabled||document.hidden||ctx?.state!=='running'){
      states.delete(e);voices.get(key)?.owners.delete(owner);return;
    }
    states.set(e,value);
    if(type==='motor'||type==='cylinder'){
      if(value)sustain(key,type,value).owners.set(owner,performance.now());
      else voices.get(key)?.owners.delete(owner);
    }
    if(old===value||(type==='motor'&&old&&value)||old===undefined&&(!value||!['motor','cylinder','coil'].includes(type)))return;
    const now=performance.now();
    if(now-(last.get(key)??-Infinity)<45)return;
    last.set(key,now);
    if(type==='motor')burst(230,.18,.45);
    else if(type==='cylinder'||type==='valve'){burst(2900,.24,.38);burst(540,.08,.55);}
    else if(type==='breaker'||type==='coil'){burst(380,.14,1);burst(1900,.08,.68,.019);}
    else{burst(value?1800:1200,.075,.68);if(type==='selector')burst(640,.09,.6,.028);}
  }
  setInterval(()=>{
    for(const [key,v] of voices){
      for(const [owner,t] of v.owners)if(performance.now()-t>450)v.owners.delete(owner);
      if(v.owners.size&&enabled&&!document.hidden)continue;
      v.gain.gain.setTargetAtTime(0,ctx.currentTime,.025);v.src.stop(ctx.currentTime+.15);voices.delete(key);
    }
  },60);
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ctx?.suspend().catch(()=>{});else if(enabled&&ctx)unlock();});
  return {sample,attach};
})();
MachineAudio.attach(document.getElementById('hmiSound'));
