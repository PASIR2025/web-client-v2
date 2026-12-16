// The project and each editor stay mounted. A view change only lays out existing surfaces.
(()=>{
  const $=id=>document.getElementById(id), body=document.body;
  const names={control:'Control',ladder:'Ladder',fbd:'FBD',hmi:'HMI'};
  const hosts={control:$('controlHost'),ladder:$('ladderHost'),fbd:$('canvas'),hmi:$('hmiHost')};
  const control=()=>$('controlFrame').contentDocument;
  const ladder=()=>$('ladderFrame').contentWindow;
  const mode=()=>Object.keys(names).find(k=>body.classList.contains('mode-'+k))||'fbd';
  const bar=document.createElement('nav');
  bar.id='splitView';bar.hidden=true;bar.ariaLabel='Pantalla dividida';
  const options=Object.entries(names).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('');
  bar.innerHTML='<select aria-label="Primer editor">'+options+'</select><button id="splitPlay">▶ Play</button><select aria-label="Segundo editor">'+options+'</select><button id="splitClose" aria-label="Volver a un editor" title="Volver al editor activo">✕</button>';
  bar.insertAdjacentHTML('beforeend',`
    <label id="splitDirection" title="Distribución"><span aria-hidden="true">↻</span>
      <select aria-label="Distribución de pantalla">
        <option value="auto">Automática</option><option value="side">Lateral</option><option value="stack">Apilada</option>
      </select>
    </label>
    <button id="splitUsb" aria-label="Conectar Arduino">🔌</button>
    <button id="splitCompact" title="Modo compacto" aria-label="Modo compacto" aria-pressed="false">▤</button>
    <button id="splitHide" title="Ocultar herramientas" aria-label="Ocultar herramientas">⌃</button>
    <button id="splitRestore" title="Mostrar herramientas" aria-label="Mostrar herramientas">⌄</button>`);
  const divider=document.createElement('div');
  divider.id='splitDivider';divider.tabIndex=0;divider.setAttribute('role','separator');
  divider.setAttribute('aria-label','Ajustar tamaño de los editores');
  divider.setAttribute('aria-valuemin','25');divider.setAttribute('aria-valuemax','75');
  body.append(bar,divider);
  const selects=[...bar.querySelectorAll(':scope > select')], play=$('splitPlay');
  let pair=[],focus,owner;
  const plc=()=>control()?.getElementById('programSourceSelect')?.value||'ladder';
  const source=()=>$('hmiProgramSource').value;
  const runControl=()=>control()?.getElementById('runBtn');
  function running(){
    if(window.SimuPLCHMI?.isRunning())return 'hmi';
    if(runControl()?.classList.contains('running'))return 'control';
    if(window.SimuPLCFBDSimulation?.isRunning())return 'fbd';
    if(ladder()?.SimuPLCHmiLadderRuntime?.getState().simulationOn)return 'ladder';
  }
  function sync(){
    $('hmiProgramSource').disabled=!!owner;
    play.textContent=owner?'■ Stop':'▶ Play';
    play.classList.toggle('on',!!owner);
    const route=owner|| (pair.includes('hmi')?'hmi':pair.includes('control')?'control':focus);
    const path=route==='hmi'?[source(),'hmi']:[route];
    if(path[0]==='control')path.unshift(plc());
    play.title=path.map(k=>names[k]).join(' → ');
    play.dataset.route=play.title;
    selects.forEach((s,i)=>{
      s.value=pair[i];s.classList.toggle('current',s.value===focus);
    });
  }
  function activate(k){
    focus=k;body.dataset.splitFocus=k;
    // FBD and Ladder share the original edit toolbar.
    const program=pair.includes('fbd')&&pair.includes('ladder')?k:
      pair.find(x=>x==='ladder'||x==='fbd')||'hmi';
    if(mode()!==program)window.setSimuPLCEditorMode(program);
    for(const [name,host] of Object.entries(hosts))host.setAttribute('aria-hidden',String(!pair.includes(name)));
    sync();
    schedule();
  }
  // Keep the same world point at the center when FBD loses half its viewport.
  let panOffset=0;
  function centerFbd(offset){
    if(offset===panOffset)return;
    panX+=offset-panOffset;
    panOffset=offset;
    updateTransform();
    updateConnections();
  }
  function layout(k){
    for(const [name,host] of Object.entries(hosts)){
      const i=pair.indexOf(name);
      host.dataset.pane=String(i);

    }
    body.dataset.split=pair.join(' ');
    setTools(tools);
    activate(k);
    resize();
    requestAnimationFrame(resize);
  }
  const direction=bar.querySelector('#splitDirection select');
  const usb=$('splitUsb'), badge=$('hmiIoBadge');
  // Both plug buttons use the same session. Opening settings never toggles the port.
  const plug=$('hmiIoConnectBtn'), menu=document.createElement('div');
  menu.id='communicationMenu';
  menu.hidden=true;
  menu.innerHTML='<button type="button" id="portAction"></button><button type="button" id="portConfig">⚙ Configurar comunicación</button>';
  body.append(menu);
  let anchor;
  function dismiss(){
    menu.hidden=true;
    anchor?.setAttribute('aria-expanded','false');
  }
  function communication(ev){
    const io=window.SimuPLCExternalIO;
    if(!io)return;
    if(!menu.hidden){dismiss();return}
    anchor=ev.currentTarget;
    const settings=io.getSettings(), active=io.isConnected();
    if(!active&&(settings.transport==='simulation'||(settings.transport==='websocket'&&!settings.wsUrl))){
      io.openDialog();return;
    }
    const action=$('portAction');
    action.textContent=active?'Desconectar':'Conectar';
    action.disabled=!active&&badge.classList.contains('connecting');
    action.onclick=()=>{
      dismiss();
      if(active!==io.isConnected())return;
      if(active)io.disconnect();
      else io.connect().catch(()=>io.openDialog());
    };
    $('portConfig').onclick=()=>{dismiss();io.openDialog()};
    menu.hidden=false;
    anchor.setAttribute('aria-expanded','true');
    const r=anchor.getBoundingClientRect();
    menu.style.left=Math.max(6,Math.min(innerWidth-menu.offsetWidth-6,r.right-menu.offsetWidth))+'px';
    menu.style.top=Math.max(6,Math.min(innerHeight-menu.offsetHeight-6,r.bottom+5))+'px';
    $('portConfig').focus({preventScroll:true});
  }
  for(const button of [usb,plug]){
    button.setAttribute('aria-expanded','false');
    button.setAttribute('aria-controls',menu.id);
    button.onclick=communication;
  }
  document.addEventListener('pointerdown',ev=>{
    if(!menu.hidden&&!menu.contains(ev.target)&&!anchor.contains(ev.target))dismiss();
  },true);
  window.addEventListener('blur',dismiss);
  window.addEventListener('resize',dismiss);
  document.addEventListener('keydown',ev=>{
    if(!menu.hidden&&ev.key==='Escape'){dismiss();anchor.focus()}
  });
  function reflectUsb(){
    const kind=['connected','connecting','error'].find(k=>badge.classList.contains(k))||'disconnected';
    if(usb.dataset.status===kind)return;
    usb.dataset.status=kind;
    for(const button of [usb,plug]){
      button.title='Comunicación · '+badge.textContent.trim();
      button.setAttribute('aria-label',button.title);
    }
  }
  new MutationObserver(reflectUsb).observe(badge,{attributes:true,attributeFilter:['class']});
  reflectUsb();
  let tools='normal',ratio=.5,stacked=false,origin=0,span=1,drag=null,tick=0;
  function setTools(next){
    tools=next;
    body.dataset.splitTools=tools;
    $('splitCompact').setAttribute('aria-pressed',String(tools==='compact'));
    $('splitCompact').title=tools==='compact'?'Mostrar herramientas':'Modo compacto';
    usb.hidden=!pair.includes('hmi');
    for(const k of ['control','ladder']){
      const root=$(k+'Frame').contentDocument?.documentElement;
      if(root)root.dataset.tools=tools;
    }
    resize();
  }
  $('splitCompact').onclick=()=>setTools(tools==='normal'?'compact':'normal');
  $('splitHide').onclick=()=>setTools('present');
  $('splitRestore').onclick=()=>setTools('normal');
  function resize(){
    if(bar.hidden)return;
    stacked=direction.value==='auto'?innerHeight>innerWidth:direction.value==='stack';
    const label=direction.selectedOptions[0].textContent;
    direction.parentNode.title=label;
    direction.previousElementSibling.textContent={auto:'↻',stack:'⬒',side:'◧'}[direction.value];
    body.dataset.axis=stacked?'stack':'side';
    const head=tools==='present'?0:bar.offsetHeight;
    const top=head;
    origin=stacked?top:0;
    span=(stacked?innerHeight-top:innerWidth)-8;
    const a=Math.round(span*ratio);
    const boxes=[[0,top,stacked?innerWidth:a,stacked?a:innerHeight-top],
      [stacked?0:a+8,stacked?top+a+8:top,stacked?innerWidth:span-a,stacked?span-a:innerHeight-top]];
    function place(el,box){
      ['left','top','width','height'].forEach((prop,i)=>el.style.setProperty('--pane-'+prop,box[i]+'px'));
    }
    pair.forEach((k,i)=>{
      // The shared PLC toolbar follows the active logic pane, including on rotation.
      if(k===mode()&&(k==='ladder'||k==='fbd')){
        const toolbar=$('topbar');
        place(toolbar,boxes[i]);
        const height=toolbar.offsetHeight;
        boxes[i][1]+=height;
        boxes[i][3]=Math.max(0,boxes[i][3]-height);
      }
      place(hosts[k],boxes[i]);
      if(k==='fbd'){
        place($('sidebar'),boxes[i]);
        centerFbd((boxes[i][2]-innerWidth)/2);
      }
    });
    place(divider,stacked?[0,top+a,innerWidth,8]:[a,top,8,innerHeight-top]);
    divider.setAttribute('aria-orientation',stacked?'horizontal':'vertical');
    divider.setAttribute('aria-valuenow',Math.round(ratio*100));
  }
  function schedule(){
    if(!tick)tick=requestAnimationFrame(()=>{tick=0;resize()});
  }
  direction.onchange=resize;
  window.addEventListener('resize',schedule);
  function adjust(value){ratio=Math.max(.25,Math.min(.75,value));schedule()}
  divider.onpointerdown=e=>{
    if(e.button!==0||drag!==null)return;
    drag=e.pointerId;divider.setPointerCapture(drag);
  };
  divider.onpointermove=e=>{
    if(drag===e.pointerId)adjust(((stacked?e.clientY:e.clientX)-origin-4)/span);
  };
  divider.onlostpointercapture=()=>{drag=null};
  divider.ondblclick=()=>adjust(.5);
  divider.onkeydown=e=>{
    const delta={ArrowUp:-1,ArrowLeft:-1,ArrowDown:1,ArrowRight:1}[e.key];
    if(delta){e.preventDefault();adjust(ratio+delta*.05)}
  };
  function open(){
    const k=mode();
    for(const key of ['inset','width','height'])hosts.control.style.removeProperty(key);
    owner=running();
    pair=[k,k==='control'?plc():k==='hmi'?source():source()===k?'hmi':'control'];
    bar.hidden=false;layout(k);
  }
  selects.forEach((s,i)=>s.onchange=()=>{
    const next=s.value;
    if(pair[1-i]===next)pair.reverse();else pair[i]=next;
    layout(next);
  });
  $('splitClose').onclick=()=>{
    centerFbd(0);
    bar.hidden=true;
    $('hmiProgramSource').disabled=false;
    if(owner)focus=owner;
    delete body.dataset.axis;delete body.dataset.splitTools;
    tools='normal';
    delete body.dataset.split;delete body.dataset.splitFocus;
    for(const host of Object.values(hosts))delete host.dataset.pane;
    window.setSimuPLCEditorMode(focus);
    window.dispatchEvent(new Event('resize'));
  };
  play.onclick=()=>{
    if(owner){
      if(owner==='hmi')$('hmiDesignModeBtn').click();
      else if(owner==='control'){if(runControl().classList.contains('running'))runControl().click();}
      else if(owner==='ladder')ladder().LadderEditor.stopSimulation();
      else window.SimuPLCFBDSimulation.stop({silent:true});
      owner=null;
    }else{
      owner=pair.includes('hmi')?'hmi':pair.includes('control')?'control':focus;
      if(owner==='hmi'){
        $('hmiOperateModeBtn').click();
        if(!window.SimuPLCHMI.isRunning())owner=null;
      }else if(owner==='control')runControl().click();
      else if(owner==='ladder')ladder().LadderEditor.startSimulation();
      else window.SimuPLCFBDSimulation.start();
    }
    sync();
  };
  $('hmiProgramSource').addEventListener('change',()=>{if(!bar.hidden)sync()});
  function bind(doc,k,selector,menuId){
    doc.addEventListener('pointerdown',ev=>{
      if(bar.hidden)return;
      const target=k||pair.find(x=>hosts[x].contains(ev.target));
      if(target&&target!==focus)activate(target);
    },true);
    doc.addEventListener('click',ev=>{
      if(!ev.target.closest('#'+selector))return;
      queueMicrotask(()=>{
        const menu=doc.getElementById(menuId);
        if(!menu||menu.querySelector('.splitEntry'))return;
        const btn=doc.createElement('button');btn.className='splitEntry';
        btn.textContent='◫  Dividir pantalla';
        btn.onclick=()=>{
          menu.classList.remove('open');doc.getElementById(selector).setAttribute('aria-expanded','false');
          open();
        };
        menu.append(btn);
      });
    },true);
  }
  bind(document,null,'editorSelectBtn','editorSelectMenu');
  bind(document,null,'hmiEditorSelectBtn','hmiEditorSelectMenu');
  function frame(k){
    const doc=$(k+'Frame').contentDocument;
    if(!doc?.head||doc.getElementById('splitRules'))return;
    const css=doc.createElement('style');css.id='splitRules';
    css.textContent='html.split body #toolbar #controlEditorSelectBtn,html.split body #toolbar #runBtn{display:none!important}';
    css.textContent+=`
      html.split[data-tools]:not([data-tools=normal]) body :is(#toolbar,#library,.ladder-library,#toggleLibraryBtn,#ladderPremiumBtn,#ladderTouchZoomUi){display:none!important}
      html.split[data-tools]:not([data-tools=normal]) body .workspace{grid-template-columns:0 minmax(0,1fr)!important;gap:0!important}
      html.split[data-tools]:not([data-tools=normal]) body .workspace>:not(.ladder-library){grid-column:2!important}
    `;
    doc.head.append(css);
    doc.documentElement.dataset.tools=tools;
    if(k==='control'){
      const select=doc.getElementById('programSourceSelect');
      select?.addEventListener('change',()=>{if(!bar.hidden)sync()});
    }
    bind(doc,k,'controlEditorSelectBtn','controlEditorMenu');
    doc.documentElement.classList.toggle('split',!bar.hidden);
  }
  for(const k of ['control','ladder']){
    $(k+'Frame').addEventListener('load',()=>frame(k));frame(k);
  }
  new MutationObserver(()=>{
    for(const k of ['control','ladder'])$(k+'Frame').contentDocument?.documentElement.classList.toggle('split',!bar.hidden);
  }).observe(bar,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(schedule).observe($('topbar'));
})();
