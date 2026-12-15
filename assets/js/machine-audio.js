// Shared, opt-in and event-driven. No polling, background loops or motor voices.
window.MachineAudio=(()=>{
  const controls=new Map();
  const modes={global:'Global',industrial:'Industrial',taps:'Pulsadores y tac'};
  let context,noise,bus,enabled=false,mode='global',states=new WeakMap();
  try{
    const saved=localStorage.getItem('machineMode');
    if(Object.hasOwn(modes,saved))mode=saved;
  }catch{}
  function sync(){
    for(const [input,select] of controls){
      input.checked=enabled;
      select.value=mode;
    }
    if(bus)bus.gain.setTargetAtTime(mode==='industrial' ? .34 : .21,context.currentTime,.01);
  }
  function attach(input){
    if(!input||controls.has(input))return;
    const select=input.ownerDocument.getElementById(input.id+'Mode');
    if(!select)return;
    for(const [value,label] of Object.entries(modes))select.add(new Option(label,value));
    controls.set(input,select);
    select.onchange=()=>{
      mode=select.value;
      try{localStorage.setItem('machineMode',mode);}catch{}
      sync();
      if(enabled)click();
    };
    input.onchange=()=>{
      enabled=input.checked;
      states=new WeakMap();
      if(!enabled){
        context?.close().catch(()=>{});
        context=noise=bus=null;
      }else click();
      sync();
    };
    sync();
  }
  function ensure(){
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      bus=context.createGain();
      bus.gain.value=mode==='industrial' ? .34 : .21;
      bus.connect(context.createDynamicsCompressor()).connect(context.destination);
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*.4),context.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
    if(context.state==='suspended')context.resume().catch(()=>{});
  }
  function burst(hz,duration,level,delay=0){
    if(!enabled||!level||document.hidden)return;
    try{
      ensure();
      const t=context.currentTime+delay,source=context.createBufferSource();
      const filter=context.createBiquadFilter(),gain=context.createGain();
      source.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.6;
      gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
      source.connect(filter).connect(gain).connect(bus);source.start(t);source.stop(t+duration);
    }catch{enabled=false;sync();}
  }
  function click(kind='button'){
    if(!enabled)return;
    if(kind==='button'||kind==='release'){
      burst(kind==='button'?1800:1200,.075,.68);
      return;
    }
    if(mode==='taps')return;
    if(kind==='selector'){burst(1800,.075,.68);burst(640,.09,.6,.028);}
    else if(kind==='valve'){burst(1750,.052,.46);burst(620,.07,.32,.012);}
    else{burst(380,.14,1);burst(1900,.08,.68,.019);}
  }
  function change(device,kind,on){
    if(!enabled||mode==='taps')return;
    const prev=states.get(device);
    if(prev===on)return;
    states.set(device,on);
    if(prev!==undefined||on)click(kind);
  }
  function stroke(device,from,to,vent=1){
    if(!enabled)return;
    const dir=Math.sign(to-from);
    if(mode!=='taps'&&dir&&dir!==states.get(device)){
      burst(610,.25,.15);
      burst(2250,.31,(mode==='industrial' ? .38 : .19)*vent);
    }
    if(dir&&(to===0||to===100))burst(to===100?460:395,.115,.64);
    states.set(device,dir);
  }
  return {attach,click,change,stroke,reset(){states=new WeakMap();},get enabled(){return enabled;}};
})();
MachineAudio.attach(document.getElementById('hmiSound'));
