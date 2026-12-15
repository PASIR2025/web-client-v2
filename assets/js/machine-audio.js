// One event-driven mix shared by the HMI and embedded Control document.
window.MachineAudio=(()=>{
  const categories={button:'Pulsadores y emergencia',selector:'Selectores',switch:'Interruptores',coil:'Contactores',valve:'Válvulas',air:'Aire y movimiento',end:'Tac en los extremos',motor:'Motores',pump:'Bombas'};
  const presets={global:'Global',industrial:'Industrial',taps:'Pulsadores y tac'};
  const sounds={auto:'Automático · Suave',suave:'A · Suave',industrial:'B · Industrial',variador:'C · Variador',
    continuo:'D · Marcha continua',potente:'E · Industrial potente',directo:'F · Arranque directo',progresivo:'G · Arranque suave',agudo:'H · Chillido agudo'};
  const windows={continuo:[.6,3.8],potente:[2,6.8],directo:[2,5.8],progresivo:[4,7.8],agudo:[5,9.8]};
  const loop=name=>windows[name]||[2.4,3.4];
  const key='simuplc.audio.v2',controls=new Map(),buffers=new Map(),voices=new Map(),requests=new Map();
  let context,noise,bus,states=new WeakMap(),enabled=false,mode='global',volume=65,tone='auto',driveTone='agudo',flags={};
  function preset(name){
    mode=name;
    for(const k of Object.keys(categories))flags[k]=name==='industrial'||(name==='taps'?['button','end'].includes(k):k!=='air');
    tone='auto';driveTone='agudo';
  }
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'{}');
    const previous=localStorage.getItem('machineMode');
    preset(Object.hasOwn(presets,saved.mode)?saved.mode:Object.hasOwn(presets,previous)?previous:'global');
    if(saved.mode==='custom')mode='custom';
    for(const k of Object.keys(categories))if(typeof saved.flags?.[k]==='boolean')flags[k]=saved.flags[k];
    if(Object.hasOwn(sounds,saved.tone))tone=saved.tone;
    if(saved.driveTone!=='auto'&&Object.hasOwn(sounds,saved.driveTone))driveTone=saved.driveTone;
    if(Number.isFinite(saved.volume))volume=Math.min(100,Math.max(0,saved.volume));
    enabled=saved.enabled===true;
  }catch{preset('global');}
  function sync(){
    for(const [input,select] of controls){
      input.checked=enabled;select.value=mode;
      const panel=select.closest?.('details');
      if(!panel)continue;
      panel.querySelector('output').textContent=volume+' %';
      panel.querySelector('input[type=range]').value=volume;
      panel.querySelector('[data-tone]').value=tone;
      panel.querySelector('[data-drive-tone]').value=driveTone;
      for(const field of panel.querySelectorAll('[data-category]'))field.checked=flags[field.dataset.category];
    }
    if(bus)bus.gain.setTargetAtTime(enabled?volume/100:0,context.currentTime,.015);
  }
  function apply(){
    try{localStorage.setItem(key,JSON.stringify({enabled,flags,volume,mode,tone,driveTone}));}catch{}
    if(!enabled){
      clearTimeout(idleTimer);stopAll();states=new WeakMap();
      context?.close().catch(()=>{});context=noise=bus=null;
    }
    sync();reconcile();
  }
  function attach(input){
    if(!input||controls.has(input))return;
    const doc=input.ownerDocument,select=doc.getElementById(input.id+'Mode');
    controls.set(input,select);
    for(const [value,label] of Object.entries({...presets,custom:'Personalizado'}))select.add(new Option(label,value));
    if(select.lastChild)select.lastChild.disabled=true;
    if(doc.createElement){
      const panel=doc.createElement('details');
      input.parentElement.lastChild.textContent=' Activar sonido';
      panel.style.cssText='grid-column:1/-1;min-width:0;padding:10px;border:1px solid #71879880;border-radius:10px;font:14px system-ui';
      input.parentElement.before(panel);
      panel.innerHTML='<summary style="cursor:pointer;font-weight:bold;padding:5px">Sonido · Control y HMI</summary>';
      panel.append(input.parentElement,select.parentElement);
      const box=doc.createElement('div');
      box.style.cssText='display:grid;gap:10px;margin-top:10px';
      box.innerHTML='<label>Volumen general <output></output><input style="width:100%;accent-color:#0aa688" type="range" min="0" max="100"></label><label>Motor y bomba<select data-tone></select></label><button type="button">Probar motor</button><label>Con variador de frecuencia<select data-drive-tone></select></label><button type="button" data-preview-drive>Probar variador</button><small>Global incluye los mandos y los topes. Industrial añade el aire. Al cambiar un ajuste individual se crea un perfil personalizado.</small>';
      panel.append(box);
      for(const el of panel.querySelectorAll('select,button'))el.style.cssText='min-height:36px;border:1px solid #648399;border-radius:7px;background:#203a50;color:white;padding:5px;width:100%;font-size:14px';
      box.querySelector('button').style.background='#087466';
      const choice=box.querySelector('select');
      for(const [k,label] of Object.entries(sounds))choice.add(new Option(label,k));
      choice.onchange=()=>{tone=choice.value;mode='custom';apply();};
      const drive=box.querySelector('[data-drive-tone]');
      for(const [k,label] of Object.entries(sounds))if(k!=='auto')drive.add(new Option(label,k));
      drive.onchange=()=>{driveTone=drive.value;mode='custom';apply();};
      const range=box.querySelector('input');
      range.oninput=()=>{volume=+range.value;if(volume&&enabled&&!context)unlock();apply();};
      for(const preview of box.querySelectorAll('button'))preview.onclick=ev=>{
        ev.stopPropagation();
        if(!enabled){enabled=true;apply();}
        unlock();stop('preview');
        start('preview',{tone:preview.hasAttribute('data-preview-drive')?driveTone:tone==='auto'?'suave':tone,rate:1},true);
      };
      panel.ontoggle=()=>{if(!panel.open)stop('preview');};
      for(const [k,label] of Object.entries(categories)){
        const row=doc.createElement('label');
        row.style.cssText='display:flex!important;align-items:center;gap:10px;min-height:28px;cursor:pointer';
        row.innerHTML='<input type="checkbox" style="width:20px;height:20px;accent-color:#0aa688">'+label;
        const field=row.firstChild;
        field.dataset.category=k;
        field.onchange=()=>{flags[k]=field.checked;mode='custom';apply();};
        box.append(row);
      }
      // A restored preference needs a user gesture only until the browser authorizes audio.
      const firstGesture=()=>{if(!context&&enabled)unlock();};
      for(const event of ['pointerdown','keydown'])doc.addEventListener(event,firstGesture,true);
    }
    select.onchange=()=>{preset(select.value);apply();};
    input.onchange=()=>{enabled=input.checked;apply();if(enabled){unlock();click();}};
    sync();
  }
  let idleTimer;
  function rest(){
    clearTimeout(idleTimer);
    if(!context||voices.size||!context.suspend)return;
    idleTimer=setTimeout(()=>{
      if(!voices.size&&context?.state==='running')context.suspend().catch(()=>{});
    },2000);
  }
  function unlock(){
    if(!enabled||document.hidden||!volume)return;
    try{
      ensure();rest();
      if(context.state==='suspended')context.resume().then(reconcile).catch(()=>{});
      else if(!voices.size&&requests.size)reconcile();
    }catch{}
  }
  // Native gain envelopes avoid a JavaScript timer for every running motor.
  function balance(focus){
    const active=[...voices.values()].filter(v=>v.gain&&!v.preview);
    if(!active.length)return;
    const now=context.currentTime,target=.45/Math.sqrt(active.length);
    for(const v of active){
      const g=v.gain.gain;
      g.cancelAndHoldAtTime?.(now);
      if(!g.cancelAndHoldAtTime)g.cancelScheduledValues?.(now);
      if(focus&&active.length>1){
        const level=(v===focus ? .52 : target*.52)*v.level;
        g.setTargetAtTime(level,now,.055);
        g.setTargetAtTime(target*v.level,now+.88,.26);
      }else g.setTargetAtTime(target*v.level,now,.12);
    }
  }
  function stop(id,coast=false){
    const v=voices.get(id);if(!v)return;
    voices.delete(id);rest();if(!v.preview)balance();
    if(!v.src)return;
    const now=context.currentTime;
    const duration=coast&&enabled&&!document.hidden ? (v.vfd?1.05:.85) : .08;
    const gain=v.gain.gain;
    gain.cancelAndHoldAtTime?.(now);
    if(!gain.cancelAndHoldAtTime)gain.cancelScheduledValues?.(now);
    if(coast){
      const pitch=v.src.playbackRate;
      pitch.cancelAndHoldAtTime?.(now);
      if(!v.vfd)pitch.linearRampToValueAtTime?.(.12,now+duration);
      else gain.setTargetAtTime(0,now,.18);
    }
    if(!v.vfd||!coast)gain.linearRampToValueAtTime?.(0,now+duration);
    v.src.stop(now+duration);
  }
  function stopAll(){for(const id of voices.keys())stop(id);}
  // Blend the end of a steady revolution into the start, outside the run-up and coast.
  function load(name){
    if(!buffers.has(name)){
      const ctx=context;
      buffers.set(name,fetch('./docs/audio/motor-'+name+'.mp3').then(r=>{
        if(!r.ok)throw Error('Audio');return r.arrayBuffer();
      }).then(bytes=>ctx.decodeAudioData(bytes)).then(buffer=>{
        const data=buffer.getChannelData(0),hz=buffer.sampleRate,n=Math.round(.06*hz),end=Math.round(loop(name)[1]*hz),begin=Math.round(loop(name)[0]*hz);
        for(let i=0;i<n;i++)data[end-n+i]=data[end-n+i]*(1-i/n)+data[begin-n+i]*i/n;
        return buffer;
      }).catch(error=>{buffers.delete(name);throw error;}));
    }
    return buffers.get(name);
  }
  async function start(id,spec,preview=false){
    if(!context||!volume||document.hidden)return;
    if(context.state==='suspended'){
      const ctx=context;
      try{await ctx.resume();}catch{return;}
      if(ctx!==context||document.hidden||!enabled||!volume)return;
      if(!preview){reconcile();return;}
    }
    if(context.state!=='running')return;
    const v={level:1,...spec,preview};voices.set(id,v);
    try{
      const buffer=await load(v.tone);
      if(voices.get(id)!==v)return;
      const src=context.createBufferSource(),gain=context.createGain();
      v.src=src;v.gain=gain;src.buffer=buffer;src.loop=!preview;
      [src.loopStart,src.loopEnd]=loop(v.tone);src.playbackRate.value=v.rate;
      gain.gain.value=.45*v.level;src.connect(gain).connect(bus);
      src.onended=()=>{if(voices.get(id)===v){voices.delete(id);rest();}};
      src.start();if(!preview)balance(v);
    }catch{if(voices.get(id)===v)voices.delete(id);}
  }
  function reconcile(){
    if(!enabled||!volume||document.hidden){stopAll();return;}
    const next=new Map();
    for(const r of Array.from(requests.values()).reverse()){
      if(!flags[r.category]||next.has(r.key)||next.size>=3)continue;
      next.set(r.key,{tone:r.vfd?driveTone:tone==='auto'?'suave':tone,rate:r.rate,level:r.level,vfd:r.vfd});
    }
    for(const id of voices.keys())if(id!=='preview'&&!next.has(id))stop(id,!Array.from(requests.values()).some(r=>r.key===id));
    for(const [id,spec] of next){
      const v=voices.get(id);
      if(v?.tone!==spec.tone){stop(id);start(id,spec);}
      else if(v.rate!==spec.rate||v.level!==spec.level){
        v.level=spec.level;
        if(v.gain&&spec.vfd){
          const gain=v.gain.gain;
          gain.cancelAndHoldAtTime?.(context.currentTime);
          gain.setTargetAtTime(.45*v.level/Math.sqrt(next.size),context.currentTime,.095);
        }
        if(v.gain&&spec.rate-v.rate>.18)balance(v);
        v.rate=spec.rate;v.src?.playbackRate.setTargetAtTime(v.rate,context.currentTime,.12);
      }
    }
  }
  function motor(owner,e,speed,vfd=false,category='motor'){
    const id=owner+':'+e.id;
    if(!speed){if(requests.delete(id))reconcile();return;}
    const rate=Math.round(100*Math.max(.38,Math.min(1.35,Math.abs(speed))))/100;
    const level=vfd?Math.min(1,Math.round(100*Math.abs(speed)/.32)/100):1;
    const old=requests.get(id),key='drive:'+String(e.tag||id).toUpperCase();
    if(old?.rate===rate&&old.level===level&&old.vfd===vfd&&old.key===key&&old.category===category)return;
    requests.set(id,{key,rate,vfd,category,level});reconcile();
  }
  function clear(owner){
    for(const id of requests.keys())if(id.startsWith(owner+':'))requests.delete(id);
    reconcile();
  }
  if(document.addEventListener)document.addEventListener('visibilitychange',()=>{
    if(document.hidden){stopAll();context?.suspend().catch(()=>{});}
    else if(context&&enabled&&requests.size)context.resume().then(reconcile).catch(()=>{});
  });
  function ensure(){
    if(!context){
      context=new (window.AudioContext||window.webkitAudioContext)();
      bus=context.createGain();
      bus.gain.value=volume/100;
      bus.connect(context.createDynamicsCompressor()).connect(context.destination);
      noise=context.createBuffer(1,Math.ceil(context.sampleRate*.4),context.sampleRate);
      const samples=noise.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    }
  }
  function burst(hz,duration,level,delay=0){
    if(!enabled||!volume||!level||document.hidden)return;
    try{
      ensure();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const t=context.currentTime+delay,source=context.createBufferSource();
      const filter=context.createBiquadFilter(),gain=context.createGain();
      source.buffer=noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=1.6;
      gain.gain.setValueAtTime(level,t);gain.gain.exponentialRampToValueAtTime(.001,t+duration);
      rest();
      source.connect(filter).connect(gain).connect(bus);source.start(t);source.stop(t+duration);
    }catch{enabled=false;sync();}
  }
  function click(kind='button'){
    if(!enabled)return;
    if(kind==='button'||kind==='release'){
      if(!flags.button)return;
      burst(kind==='button'?1800:1200,.075,.68);
      return;
    }
    if(!flags[kind])return;
    if(kind==='selector'){burst(1800,.075,.68);burst(640,.09,.6,.028);}
    else if(kind==='valve'){burst(1750,.052,.46);burst(620,.07,.32,.012);}
    else{burst(380,.14,1);burst(1900,.08,.68,.019);}
  }
  function change(device,kind,on){
    if(!enabled||!flags[kind])return;
    const prev=states.get(device);
    if(prev===on)return;
    states.set(device,on);
    if(prev!==undefined||on)click(kind);
  }
  function stroke(device,from,to,vent=1){
    if(!enabled)return;
    const dir=Math.sign(to-from);
    if(flags.air&&dir&&dir!==states.get(device)){
      burst(610,.25,.15);
      burst(2250,.31,(mode==='industrial' ? .38 : .19)*vent);
    }
    if(flags.end&&dir&&(to===0||to===100))burst(to===100?460:395,.115,.64);
    states.set(device,dir);
  }
  return {attach,click,change,stroke,motor,clear,reset(){states=new WeakMap();},get enabled(){return enabled;}};
})();
MachineAudio.attach(document.getElementById('hmiSound'));
