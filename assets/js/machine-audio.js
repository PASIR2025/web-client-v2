// Both editors use the same opt-in setting. Only manual actions create sound.
window.MachineAudio=(()=>{
  let context,enabled=false;
  const switches=new Set();
  function attach(input){
    if(!input)return;
    switches.add(input);
    input.checked=enabled;
    input.onchange=()=>{
      enabled=input.checked;
      for(const other of switches)other.checked=enabled;
      if(!enabled){
        context?.close().catch(()=>{});
        context=null;
      }else click();
    };
  }
  function click(kind='button'){
    if(!enabled||document.hidden)return;
    try{
      if(!context)context=new (window.AudioContext||window.webkitAudioContext)();
      if(context.state==='suspended')context.resume().catch(()=>{});
      const now=context.currentTime,osc=context.createOscillator(),gain=context.createGain();
      const pitch=kind==='selector'?930:kind==='switch'?630:1350;
      osc.type='triangle';
      osc.frequency.setValueAtTime(pitch,now);
      osc.frequency.exponentialRampToValueAtTime(pitch*.36,now+.026);
      gain.gain.setValueAtTime(.095,now);
      gain.gain.exponentialRampToValueAtTime(.0001,now+.052);
      osc.connect(gain).connect(context.destination);
      osc.start(now);osc.stop(now+.055);
    }catch{
      enabled=false;
      for(const input of switches)input.checked=false;
    }
  }
  return {attach,click,get enabled(){return enabled;}};
})();
MachineAudio.attach(document.getElementById('hmiSound'));
