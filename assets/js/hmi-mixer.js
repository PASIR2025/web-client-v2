// A mixer is a motor. Only the mechanical attachment is specific to a tank.
window.HmiMixer=(()=>{
  let serial=0;
  const mixer=m=>m.mechanical==='mixer'&&['motor','analog-motor'].includes(m.type);
  const tankFor=(m,items)=>items.find(t=>t.id===m.mixerTank&&HmiProcesses.vertical(t));
  function choices(m,items){
    const menu=document.getElementById('mixerTank');
    menu.parentElement.hidden=!mixer(m);
    if(!mixer(m))return;
    menu.replaceChildren(new Option('Sin acoplar',''));
    items.filter(HmiProcesses.vertical).forEach((t,i)=>{
      const o=new Option((i+1)+' · '+t.label,t.id);
      o.disabled=items.some(x=>x!==m&&mixer(x)&&x.mixerTank===t.id);
      menu.add(o);
    });
    menu.value=tankFor(m,items)?.id||'';
  }
  function place(m,t){
    const scale=Math.min(t.w/240,.89*t.h/330);
    const offset=(.89*t.h-330*scale)/2;
    m.w=100*scale;m.h=98*scale;
    m.x=t.x+(t.w-m.w)/2;m.y=t.y+offset-70*scale;
    m.rotation=0;
  }
  function align(items,canvas){
    for(const m of items){
      if(!mixer(m)||!m.mixerTank)continue;
      const t=tankFor(m,items);
      if(!t){m.mixerTank='';continue;}
      place(m,t);
      const n=canvas?.querySelector('[data-id="'+CSS.escape(m.id)+'"]');
      if(n)Object.assign(n.style,{left:m.x+'px',top:m.y+'px',width:m.w+'px',height:m.h+'px'});
    }
  }
  function markup(){
    const id='mix'+(++serial);
    return `<svg class="motor-section mixer-head" viewBox="0 0 100 98">
      <defs><linearGradient id="${id}"><stop stop-color="#142d3c"/><stop offset=".32" stop-color="#94bdcc"/><stop offset=".58" stop-color="#39657c"/><stop offset="1" stop-color="#102c40"/></linearGradient></defs>
      <g stroke="#0a2433" stroke-width="1.4" fill="url(#${id})">
        <rect x="24" y="3" width="52" height="65" rx="10"/>
        <rect x="21" y="9" width="58" height="7" rx="3"/>
        ${Array.from({length:10},(_,i)=>`<rect x="${25+5*i}" y="19" width="4" height="39" rx="2"/>`).join('')}
        <rect x="70" y="26" width="14" height="23" rx="3"/>
        <rect x="19" y="60" width="62" height="7" rx="2"/>
        <rect x="37" y="67" width="26" height="25"/>
        <rect x="18" y="89" width="64" height="8" rx="3"/>
      </g>
      <rect x="17" y="32" width="66" height="16" rx="4" fill="#0d2330"/>
      <circle data-motor-light cx="24" cy="40" r="3"/>
      <text data-drive-display x="54" y="44" fill="#c5f7ff" font-size="10" text-anchor="middle"/>
      <g transform="translate(50 78)"><circle r="10" fill="#132531"/><g data-shaft><path d="M-2 0V-9H2V0" fill="#ffcf36"/></g></g>
    </svg><span class="hmi-motor-state" hidden></span>`;
  }
  function internals(steel){
    return `<rect x="116" y="57" width="8" height="164" fill="${steel}"/>
      <g transform="translate(120 219) scale(1 .29)">
        <g data-blades fill="${steel}" stroke="#243d4c" stroke-width="2">
          ${[0,120,240].map(a=>`<path transform="rotate(${a})" d="M0 0Q22 -25 56 -12L51 9Q27 0 0 8Z"/>`).join('')}
        </g>
      </g><ellipse cx="120" cy="219" rx="9" ry="6" fill="${steel}"/>`;
  }
  function paint(m,tank,rate){
    if(!mixer(m)||!tank)return;
    const blades=tank.querySelector('[data-blades]'),swirl=tank.querySelector('[data-swirl]');
    if(!blades||!swirl)return;
    const wet=Number(swirl.closest('[data-water]').dataset.level)>16;
    for(const part of [blades,swirl]){
      const speed=part===blades?rate:wet?rate*.38:0;
      if(part===swirl)part.style.opacity=speed?'.65':'0';
      if(speed&&!part.spin)part.spin=part.animate([{transform:'rotate(0deg)'},{transform:'rotate(360deg)'}],{duration:730,iterations:Infinity});
      if(!part.spin||part.speed===speed)continue;
      part.speed=speed;
      part.spin.effect.updateTiming({direction:speed<0?'reverse':'normal'});
      part.spin.playbackRate=Math.abs(speed);
    }
  }
  return {choices,align,markup,internals,paint,mixer,tankFor};
})();
