// Editing controls share the existing form handlers and project validation.
window.createHmiEditor = ({dom,selected,project,locked,state,metadata}) => {
  const byId=id=>document.getElementById(id);
  const {host,canvas,viewport}=dom;
  const panel=byId('hmiProperties');
  const make=(parent,tag,cls,text)=>{
    const node=document.createElement(tag);
    node.className=cls;
    if(text)node.textContent=text;
    parent.append(node);
    return node;
  };
  function button(parent,label,run){
    const b=make(parent,'button','',label);
    b.type='button';
    b.onclick=e=>{e.preventDefault();e.stopPropagation();run();};
    return b;
  }
  const change=(input,type='change')=>input.dispatchEvent(new Event(type,{bubbles:true}));
  const grip=make(panel,'div','panel-grip');
  grip.title='Arrastra para ajustar el ancho';
  grip.onpointerdown=e=>{grip.setPointerCapture(e.pointerId);e.preventDefault();};
  grip.onpointermove=e=>{
    if(grip.hasPointerCapture(e.pointerId))panel.style.setProperty('--drawer-width',Math.max(300,Math.min(innerWidth*.55,innerWidth-e.clientX))+'px');
  };
  const bar=make(host,'div','edit-actions');
  bar.hidden=true;
  const pipes=byId('hmiPipes');
  pipes.addEventListener('click',close);
  const active=()=>project()?.mode==='design' && selected();
  function open(){
    if(!active())return;
    if(innerWidth<=900)dom.palette.classList.remove('open');
    host.classList.add('hmi-settings-open');
    bar.hidden=true;
    sync();
  }
  function close(){
    host.classList.remove('hmi-settings-open');
    schedule();
  }
  function tool(icon,label,run){
    const b=button(bar,icon,run);b.title=label;b.setAttribute('aria-label',label);return b;
  }
  let sizing=null,tap=null,last=null;
  tool('⚙','Editar',open);
  tool('⧉','Duplicar',()=>dom.duplicate.click());
  const rotate=tool('↻','Girar 90°',()=>byId('hmiRotateRightBtn').click());
  const pin=tool('🔓','Fijar',()=>byId('hmiPinned').click());
  const size=tool('⤢','Cambiar tamaño',()=>{sizing=sizing===active()?null:active();schedule();});
  tool('⌫','Eliminar',()=>dom.deleteSelected.click());
  canvas.addEventListener('pointerdown',ev=>{
    const node=ev.target.closest('.hmi-object');
    if(!node||ev.target.closest('button,input,[data-variable-slot],[data-resize]')||picking){tap=null;last=null;return;}
    tap={id:node.dataset.id,x:ev.clientX,y:ev.clientY,p:ev.pointerId};
  },true);
  window.addEventListener('pointerup',ev=>{
    const t=tap;tap=null;
    if(!t||!active()||active().id!==t.id||ev.pointerId!==t.p||Math.hypot(t.x-ev.clientX,t.y-ev.clientY)>6){last=null;return;}
    const now=performance.now();
    if(last?.id===t.id&&now-last.time<390&&Math.hypot(t.x-last.x,t.y-last.y)<25){
      last=null;requestAnimationFrame(open);
    }else last={...t,time:now};
  },true);
  const notice=make(host,'div','edit-notice');
  notice.hidden=true;
  let picking=null,frame=0;
  function finishPick(node){
    const field=picking;
    picking=null;
    notice.hidden=true;
    canvas.querySelectorAll('.edit-target').forEach(n=>n.classList.remove('edit-target'));
    if(!active())return;
    if(node&&field&&!locked()){
      field.value=node.dataset.id;
      if(field.value)change(field);
    }
    open();
  }
  function startPick(field){
    if(!active()||locked())return;
    const ids=new Set(Array.from(field.options,o=>o.value).filter(Boolean));
    const matches=Array.from(canvas.querySelectorAll('.hmi-object')).filter(n=>ids.has(n.dataset.id));
    if(!matches.length)return;
    picking=field;
    matches.forEach(n=>n.classList.add('edit-target'));
    notice.textContent='Elige en el lienzo · '+field.parentElement.firstChild.textContent.trim();
    button(notice,'Cancelar',()=>finishPick());
    notice.hidden=false;
    close();
  }
  host.addEventListener('pointerdown',e=>{
    if(!picking||notice.contains(e.target))return;
    if(!viewport.contains(e.target)){finishPick();return;}
    const node=e.target.closest('.hmi-object');
    if(!node)return;
    e.stopImmediatePropagation();e.preventDefault();
    if(node.matches('.edit-target'))finishPick(node);
  },true);
  function schedule(){
    if(!frame)frame=requestAnimationFrame(()=>{
      frame=0;
      const el=active();
      const node=el&&canvas.querySelector('.hmi-object.selected');
      if(!el){
        host.classList.remove('hmi-settings-open');
        if(picking)finishPick();
      }
      const opened=host.classList.contains('hmi-settings-open');
      if(opened)sync();
      bar.hidden=!node||opened||pipes.getAttribute('aria-pressed')==='true'||!!picking||host.classList.contains('hmi-kiosk');
      if(!el||el!==sizing||el.pinned||bar.hidden)sizing=null;
      canvas.classList.toggle('is-sizing',!!sizing);
      size.setAttribute('aria-pressed',String(!!sizing));
      if(bar.hidden)return;
      pin.textContent=el.pinned?'🔒':'🔓';
      pin.title=el.pinned?'Liberar':'Fijar';pin.setAttribute('aria-label',pin.title);
      rotate.disabled=size.disabled=el.pinned||locked();
      const r=node.getBoundingClientRect(),v=viewport.getBoundingClientRect();
      if(r.right<v.left||r.left>v.right||r.bottom<v.top||r.top>v.bottom){bar.hidden=true;return;}
      bar.style.left=(v.right-bar.offsetWidth-8)+'px';
      bar.style.top=(v.top+Math.max(4,(v.height-bar.offsetHeight)/2))+'px';
    });
  }
  viewport.addEventListener('scroll',schedule);
  window.addEventListener('resize',schedule);
  new ResizeObserver(schedule).observe(dom.stage);
  new MutationObserver(schedule).observe(host,{attributes:true,attributeFilter:['class']});
  new MutationObserver(schedule).observe(canvas,{childList:true});
  viewport.addEventListener('pointermove',e=>{if(e.buttons)schedule();});
  window.addEventListener('pointerup',()=>{if(host.classList.contains('hmi-has-selection'))schedule();});
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!dialog.open){
      if(picking)finishPick();
      else if(host.classList.contains('hmi-settings-open'))close();
    }
  });
  // Keep signal text fields in place for imports, validation and legacy bindings.
  const dialog=make(host,'dialog','signal-dialog');
  dialog.setAttribute('aria-label','Seleccionar señal');
  function groups(el,input){
    const t=el.type,i=Number(input.id.slice(-1))||1;
    if(input.id==='vesselTransmitter')return ['analogInputs'];
    if(input.id.startsWith('vessel-'))return ['inputs'];
    if(t==='counter-display')return ['countValues','counters'];
    if(t==='analog-tank')return [i===1?'analogInputs':'analogOutputs'];
    if(t==='analog-sensor'||t==='analog-setpoint')return ['analogInputs'];
    if(['analog-display','analog-bar','analog-gauge'].includes(t))return ['analogInputs','analogOutputs','analogRuntime'];
    if(i===1&&(t.startsWith('analog-')||el.doorMode==='analog'&&t==='vertical-door'))return ['analogOutputs'];
    if(['pushbutton','estop','selector','sensor','photo-sensor','limit-sensor','universal-sensor'].includes(t)
      ||(t==='tank'&&i<3)||(t==='conveyor'&&i>1)||(['cylinder','cylinder-v','vertical-door'].includes(t)&&i>2))return ['inputs'];
    return ['pilot','status'].includes(t)?['outputs','inputs']:['outputs'];
  }
  function choose(input){
    const el=active();
    if(!el||locked()||input.disabled)return;
    const snapshot=state()||{};
    const names={inputs:'Entradas',outputs:'Salidas y bobinas',analogInputs:'Entradas analógicas',
      analogOutputs:'Salidas analógicas',analogRuntime:'Valores analógicos',countValues:'Contadores',counters:'Contadores'};
    dialog.replaceChildren();
    const header=make(dialog,'div','signal-head',input.parentElement.firstChild.textContent.trim());
    button(header,'Cerrar',()=>dialog.close());
    function apply(value){
      dialog.close();
      if(selected()!==el||locked())return;
      input.dataset.original=input.value;
      input.value=value;
      change(input,input.id.startsWith('hmiPropTag')?'input':'change');
      sync();
    }
    const seen=new Set();
    for(const key of groups(el,input)){
      const tags=Object.keys(snapshot[key]||{}).filter(t=>!seen.has(t)&&
        (input.id!=='vesselTransmitter'||/^AI\d+(\.\d+)?$/i.test(t))).sort((a,b)=>a.localeCompare(b,'es',{numeric:true}));
      if(!tags.length)continue;
      make(dialog,'h4','',names[key]);
      for(const tag of tags){
        seen.add(tag);
        const desc=metadata(tag);
        const option=button(dialog,tag+(desc?' · '+desc:''),()=>apply(tag));
        option.classList.toggle('chosen',tag===input.value);
      }
    }
    if(!seen.size)make(dialog,'p','','No hay señales compatibles en este circuito. Puedes escribir una asignación.');
    button(dialog,'Sin asignar',()=>apply(''));
    const manual=button(dialog,'Escribir manualmente',()=>{
      manual.remove();
      const text=make(dialog,'input','');
      text.value=input.value;
      text.setAttribute('aria-label','Asignación manual');
      if(input.maxLength>0)text.maxLength=input.maxLength;
      button(dialog,'Aplicar',()=>apply(text.value.trim()));
      text.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();apply(text.value.trim());}};
      text.focus();text.select();
    });
    dialog.showModal();
    dialog.scrollTop=0;
  }
  const signals=['hmiPropTag','hmiPropTag2','hmiPropTag3','hmiPropTag4','vessel-lowInput','vessel-highInput','vesselTransmitter'].map(byId);
  for(const field of signals){
    field.readOnly=true;
    field.inputMode='none';
    field.classList.add('signal-field');
    field.setAttribute('aria-haspopup','dialog');
    field.onclick=()=>choose(field);
    field.onkeydown=e=>{if(['Enter',' '].includes(e.key)){e.preventDefault();choose(field);}};
  }
  const ranges=[];
  for(const id of ['digitalLevel','hmiPropFillSpeed','hmiPropDrainSpeed','hmiPropMotionSpeed','hmiPropLowThreshold','hmiPropHighThreshold','boxPercent','hmiPropX','hmiPropY','hmiPropW','hmiPropH','flowLpm','capacityL','gearRatio','nominalRpm']){
    const input=byId(id);
    if(!input||input.type!=='number')continue;
    const label=input.parentElement;
    const row=make(label,'span','edit-number');
    function step(up){
      if(input.disabled||locked())return;
      if(input.step==='any'){
        input.value=Math.max(Number(input.min),Number(input.value)+(up?1:-1));
      }else if(up)input.stepUp();else input.stepDown();
      change(input);sync();
    }
    button(row,'−',()=>step(false));
    row.append(input);
    button(row,'+',()=>step(true));
    if(input.max&&input.min){
      const range=make(label,'input','edit-range');
      range.type='range';range.min=input.min;range.max=input.max;range.step=input.step||1;
      range.setAttribute('aria-label',label.firstChild.textContent.trim());
      range.oninput=e=>{e.stopPropagation();input.value=range.value;};
      range.onchange=e=>{e.stopPropagation();input.value=range.value;change(input);};
      ranges.push({input,range});
    }
  }
  function sync(){
    for(const {input,range} of ranges){range.value=input.value;range.disabled=input.disabled;}
    for(const field of panel.querySelectorAll('#flowPorts select,#beltMotor,#boxBelt')){
      if(!field.parentElement.querySelector('.pick-device')){
        const b=button(field.parentElement,'Elegir en el lienzo',()=>startPick(field));
        b.className='pick-device';
      }
      field.parentElement.querySelector('.pick-device').hidden=!Array.from(field.options).some(o=>o.value&&project().elements.some(el=>el.id===o.value));
    }
  }
  panel.addEventListener('change',()=>schedule());
  function pickTag(slot){
    const field={tag:dom.propTag,tag2:dom.propTag2,tag3:dom.propTag3,tag4:dom.propTag4}[slot];
    if(field&&!field.parentElement.hidden)choose(field);
  }
  return {schedule,close,pickTag};
};
