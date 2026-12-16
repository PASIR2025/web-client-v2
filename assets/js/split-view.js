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
  body.append(bar);
  const selects=[...bar.querySelectorAll('select')], play=$('splitPlay');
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
    body.style.setProperty('--fbd-x',pair[0]==='fbd'?'0px':'calc(50% + 2px)');
    activate(k);
    requestAnimationFrame(()=>{
      if(bar.hidden)return;
      if(pair.includes('fbd'))centerFbd((hosts.fbd.clientWidth-innerWidth)/2);
      body.style.setProperty('--split-top',(46+$('topbar').offsetHeight)+'px');
      window.dispatchEvent(new Event('resize'));
    });
  }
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
    doc.head.append(css);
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
  new MutationObserver(()=>control().documentElement.classList.toggle('split',!bar.hidden)).observe(bar,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(()=>{if(!bar.hidden)body.style.setProperty('--split-top',(46+$('topbar').offsetHeight)+'px')}).observe($('topbar'));
})();
