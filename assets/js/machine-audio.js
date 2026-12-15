// One local audio bus for the main HMI and its same-origin Control frame.
window.MachineAudio=(()=>{
  let ctx,bus,noise,enabled=false,timer,states=new WeakMap();
  const observers=new Set(),buttons=new Set(),last=new Map(),voices=new Map();
  const presets={'Clase':[60,25,80,40,50],'Industrial':[85,55,90,75,80],'Transmisión en vivo':[42,12,58,23,32]};
  let levels=presets.Clase.slice();
  try{
    const stored=JSON.parse(localStorage.getItem('machineMix'));
    if(Array.isArray(stored)&&stored.length===5&&stored.every(x=>Number.isFinite(x)&&x>=0&&x<=100))levels=stored;
  }catch{}
  const channels=[];
  function mix(){
    if(!ctx)return;
    bus.gain.setTargetAtTime(enabled ? .23*levels[0]/60:0,ctx.currentTime,.015);
    channels.forEach((node,i)=>node.gain.setTargetAtTime(levels[i+1]/100,ctx.currentTime,.02));
  }
  function settings(b){
    const doc=b.ownerDocument;
    const panel=doc.createElement('dialog');
    panel.style.cssText='box-sizing:border-box;width:min(355px,94vw);max-height:90dvh;overflow:auto;border:1px solid #4b718a;border-radius:16px;background:#142637;color:#effaff;padding:19px;box-shadow:0 16px 50px #0008;font:15px system-ui';
    panel.innerHTML='<form method="dialog"><button style="float:right;border:none;border-radius:7px;background:#097567;color:white;padding:8px 15px">Listo</button><strong>Sonido industrial</strong></form><select aria-label="Perfil de sonido" style="width:100%;margin:18px 0 4px;padding:9px;background:#223d55;color:white;border-radius:7px"></select>';
    const toggle=doc.createElement('button');
    toggle.style.cssText='margin:15px 0 0;width:100%;background:#087e75;border:0;color:white;border-radius:8px;padding:10px;font-weight:bold';
    const update=()=>toggle.textContent=enabled?'🔊 Silenciar sonidos':'🔇 Activar sonidos';
    toggle.onclick=()=>{b.click();update();};
    panel.querySelector('form').after(toggle);update();
    const choices=doc.createElement('div');
    choices.style.cssText='display:flex;flex-wrap:wrap;gap:6px;margin-top:14px';
    panel.querySelector('select').replaceWith(choices);
    for(const name of Object.keys(presets)){
      const choice=doc.createElement('button');
      choice.type='button';choice.textContent=name;
      choice.style.cssText='flex:auto;min-height:38px;border:1px solid #5b8199;border-radius:8px;color:white;font:600 14px system-ui';
      choice.onclick=()=>{levels=presets[name].slice();refresh();};
      choices.append(choice);
    }
    const fields=['General','Motores y bombas','Dispositivos eléctricos','Neumática','Golpes mecánicos'].map((name,i)=>{
      const label=doc.createElement('label');
      label.style.cssText='display:block;margin-top:15px';
      label.innerHTML=name+'<output style="float:right;color:#75e7d6"></output><input type="range" min="0" max="100" style="display:block;width:100%;accent-color:#20ccad;margin:7px 0">';
      panel.append(label);
      const input=label.querySelector('input');
      input.oninput=()=>{levels[i]=+input.value;refresh();};
      return {input,out:label.querySelector('output')};
    });
    function refresh(){
      fields.forEach(({input,out},i)=>{input.value=levels[i];out.textContent=levels[i]+' %';});
      for(const choice of choices.children){
        const selected=presets[choice.textContent].every((v,i)=>levels[i]===v);
        choice.setAttribute('aria-pressed',String(selected));
        choice.style.background=selected?'#087769':'#233d53';
      }
      mix();try{localStorage.setItem('machineMix',JSON.stringify(levels));}catch{}
    }

    doc.body.append(panel);refresh();panel.onclose=()=>panel.remove();panel.showModal();
  }
  function unlock(){
    if(!enabled||document.hidden)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)();
        bus=ctx.createGain();bus.gain.value=.23;
        const limiter=ctx.createDynamicsCompressor();
        bus.connect(limiter).connect(ctx.destination);
        for(let i=0;i<4;i++){const g=ctx.createGain();g.connect(bus);channels.push(g);}
        mix();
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
      b.title+=' · Perfiles en Audio';
      b.setAttribute('aria-label',b.title);b.setAttribute('aria-pressed',String(enabled));
    }
  }
  function attach(b){
    if(!b||buttons.has(b))return;
    buttons.add(b);display();
    const doc=b.ownerDocument;
    const menu=doc.createElement('button');
    menu.type='button';menu.className=b.className;menu.id=b.id+'Mix';
    menu.textContent='Audio';menu.title='Perfiles y volumen';
    menu.style.cssText='font:600 13px system-ui!important;min-width:56px!important;width:auto!important;padding:0 6px!important;flex-shrink:0';
    menu.onclick=()=>settings(b);b.after(menu);
    b.onclick=()=>{
      if(enabled){
        enabled=false;clearInterval(timer);
        voices.clear();states=new WeakMap();last.clear();
        ctx?.close().catch(()=>{});ctx=bus=noise=null;channels.length=0;
      }else{
        enabled=true;unlock();
        if(enabled&&ctx){
          timer=setInterval(tick,75);
          burst(1100,.06,.32);
        }
      }
      display();
    };
  }
  function observe(fn){
    observers.add(fn);
    return ()=>observers.delete(fn);
  }
  function burst(hz,duration,level,delay=0,channel=1){
    const t=ctx.currentTime+delay,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
    src.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.6;
    gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    src.connect(filter).connect(gain).connect(channels[channel]);src.start(t);src.stop(t+duration);
  }
  function sustain(key,type,value){
    let voice=voices.get(key);
    const motor=type==='motor',speed=Math.min(1.3,Math.abs(value)),now=ctx.currentTime;
    if(!voice){
      const gain=ctx.createGain();gain.gain.value=0;gain.connect(channels[motor?0:3]);
      const src=motor?ctx.createOscillator():ctx.createBufferSource();
      if(motor){
        // Low fundamental, a little shaft ripple and fan harmonics.
        const harmonics=new Float32Array([0,1,.34,.12,0,.06,.035]);
        src.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(harmonics.length),harmonics));
        src.frequency.value=27;
        gain.gain.linearRampToValueAtTime(.39,now+.19);
        gain.gain.exponentialRampToValueAtTime(.17,now+1.5);
        burst(340,1.25,.5,0,0);
      }else{
        src.loop=true;src.buffer=noise;
        const f=ctx.createBiquadFilter();f.type='bandpass';f.frequency.value=610;f.Q.value=1.3;src.connect(f).connect(gain);
        gain.gain.setTargetAtTime(.085,now,.045);
      }
      if(motor)src.connect(gain);
      src.start();voice={src,gain,owners:new Map()};voices.set(key,voice);
    }
    if(motor&&voice.speed!==speed){
      voice.src.frequency.setTargetAtTime(31+69*speed,now,voice.speed===undefined ? .4:.13);
      if(voice.speed!==undefined&&Math.abs(speed-voice.speed)>.18)burst(370,.32,.45,0,0);
      voice.speed=speed;
    }
    return voice;
  }
  function sample(owner,e,type,value,active,vent=1){
    if(!enabled)return;
    const key=type+':'+(type==='cylinder'?e.id:e.tag||e.id),old=states.get(e);
    if(!active||!enabled||document.hidden||ctx?.state!=='running'){
      states.delete(e);voices.get(key)?.owners.delete(owner);return;
    }
    states.set(e,value);
    if(type==='motor'||type==='cylinder'){
      if(value&&!voices.has(key)&&voices.size>=8)return;
      if(value)sustain(key,type,value).owners.set(owner,performance.now());
      else voices.get(key)?.owners.delete(owner);
    }
    if(old===value||(type==='motor'&&old&&value)||old===undefined&&(!value||!['motor','cylinder','coil'].includes(type)))return;
    const now=performance.now();
    if(now-(last.get(key)??-Infinity)<45)return;
    last.set(key,now);
    if(type==='motor')return;
    if(type==='cylinder'){
      if(value&&vent)burst(2250,.31,.38*vent,0,2);
      if(old&&(old>0?e.position>=99.9:e.position<=.1))burst(395,.115,.64,0,3);
    }
    else if(type==='valve'){burst(1750,.052,.46);burst(620,.07,.32,.012);}
    else if(type==='breaker'||type==='coil'){burst(380,.14,1);burst(1900,.08,.68,.019);}
    else{burst(value?1800:1200,.075,.68);if(type==='selector')burst(640,.09,.6,.028);}
  }
  function tick(){
    if(!enabled||document.hidden)return;
    for(const fn of observers)fn();
    for(const [key,v] of voices){
      for(const [owner,t] of v.owners)if(performance.now()-t>450)v.owners.delete(owner);
      if(v.owners.size&&enabled&&!document.hidden)continue;
      const now=ctx.currentTime,coast=!!v.src.frequency&&enabled&&!document.hidden;
      if(coast)v.src.frequency.setTargetAtTime(23,now,.19);
      const g=v.gain.gain;
      if(g.cancelAndHoldAtTime)g.cancelAndHoldAtTime(now);
      else g.cancelScheduledValues(now);
      g.setTargetAtTime(0,now,coast ? .15:.025);
      v.src.stop(now+(coast ? .7:.15));voices.delete(key);
    }
  }
  document.addEventListener('visibilitychange',()=>{if(document.hidden)ctx?.suspend().catch(()=>{});else if(enabled&&ctx)unlock();});
  return {sample,attach,observe,get enabled(){return enabled;}};
})();
MachineAudio.attach(document.getElementById('hmiSound'));
