// Educational pressure model. Sources supply constant pressure, regulators limit it.
window.HmiAir=(()=>{
  const devices={
    'air-tank':{label:'DEPÓSITO DE AIRE',w:240,h:160,bar:8,tag:''},
    'air-frl':{label:'MANTENIMIENTO',w:206,h:180,bar:6,tag:''},
    'air-muffler':{label:'SILENCIADOR',w:116,h:132,tag:''},
    'air-gauge':{label:'MANÓMETRO',w:142,h:157,tag:''}
  };
  const accessories=window.HmiHoses?.inline||{};
  for(const [type,label] of Object.entries(accessories))devices[type]={label,w:180,h:115,tag:'',opening:50};
  const cylinder=e=>e.type==='cylinder'||e.type==='cylinder-v';
  const valve=e=>e.type==='solenoid';
  const kind=e=>Object.hasOwn(devices,e.type)||valve(e)||cylinder(e);
  const three=e=>e?.ways==='32';
  const single=e=>e.single===true;
  // The direct spring drive uses the same motion and limit-switch path as a piped valve.
  const directSpring='@direct-spring';
  const memory=new WeakMap();
  const pressure=e=>Math.min(10,Math.max(0,Number(e.bar??devices[e.type]?.bar)||0));
  function accepts(e,src){
    if(!src||e===src)return false;
    if(cylinder(e))return valve(src)&&single(e)===three(src);
    if(e.type==='air-frl')return src.type==='air-tank';
    return (valve(e)||e.type==='air-gauge')&&['air-tank','air-frl'].includes(src.type);
  }
  function solve(elements,read,running){
    const map=new Map(elements.filter(kind).map(e=>[e.id,e])),result=new Map();
    function get(e){
      if(result.has(e))return result.get(e);
      const src=map.get(e.airFrom);
      const feed=accepts(e,src)?get(src):null;
      const r={bar:feed?.bar||0,extend:false,retract:false};
      if(e.type==='air-tank')r.bar=pressure(e);
      if(e.type==='air-frl')r.bar=Math.min(pressure(e),r.bar);
      if(valve(e)){
        const mono=e.spring===true;
        r.a=!!(running&&e.tag&&read(e.tag));
        r.b=!!(!mono&&running&&e.tag2&&read(e.tag2));
        r.fault=r.a&&r.b;
        if(!running)memory.delete(e);
        if(running&&!r.fault&&(mono||r.a||r.b))memory.set(e,r.a);
        const energized=memory.get(e)===true;
        r.forward=three(e)&&e.normallyOpen?!energized:energized;
        r.status=r.fault?'CONFLICTO A + B':!r.bar?'SIN AIRE':(r.forward?'P → A':three(e)?'A → R':'P → B')+' · '+r.bar+' bar';
      }
      if(cylinder(e)&&e.airFrom){
        if(single(e)&&e.airFrom===directSpring){
          r.extend=!!(running&&e.tag&&read(e.tag));
          r.retract=running&&!r.extend;
          result.set(e,r);
          return r;
        }
        r.fault=!!feed?.fault;
        r.status=!feed?(src?'TIPO INCOMPATIBLE':'SIN VÁLVULA'):r.fault?'CONFLICTO A + B':!r.bar?'SIN AIRE':'';
        r.extend=!!(running&&!r.status&&feed.forward);
        r.retract=!!(running&&feed&&!r.fault&&((r.bar&&!feed.forward)||(single(e)&&!r.bar)));
        if(single(e)&&feed&&!r.bar&&!r.fault)r.status='RETORNO POR MUELLE';
      }
      result.set(e,r);
      return r;
    }
    for(const e of map.values())get(e);
    if(projectOf&&net)HmiHoses.solve(elements,net,result,running);
    return result;
  }
  let uid=0;
  function markup(e,label,tags){
    const id='airMetal'+(++uid);
    const metal='url(#'+id+')';
    const gauge=`<circle r="43" fill="${metal}" stroke="#071622" stroke-width="3"/><circle r="36" fill="#f6fbff" stroke="#384958" stroke-width="3"/>
    <path d="M-22 19 A29 29 0 1 1 22 19" fill="none" stroke="#243e54" stroke-width="5" stroke-dasharray="2 4.5"/>
    <path d="M15 -24 A28 28 0 0 1 28 0" fill="none" stroke="#da4539" stroke-width="4"/>
    <g font-size="10" font-weight="bold" fill="#1e394c"><text x="-18" y="16">0</text><text x="11" y="16">10</text><text x="-8" y="25">bar</text></g>
    <path data-needle d="M-2 6L0 -28 2 6Z" fill="#e83826"/><circle r="4" fill="#203447"/>`;
    const shapes={
      'air-muffler':`<defs>
        <linearGradient id="${id}br"><stop stop-color="#78451f"/><stop offset=".32" stop-color="#ffdc99"/><stop offset=".64" stop-color="#cb873d"/><stop offset="1" stop-color="#714424"/></linearGradient>
        <pattern id="${id}pores" width="8" height="7" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.5" fill="#402500"/><circle cx="6" cy="5" r="1" fill="#ffe1ac"/></pattern>
      </defs><g stroke="#322518" stroke-width="2">
      <rect x="78" y="1" width="44" height="25" fill="${metal}"/>
      <path d="M78 6h44M78 12h44M78 18h44"/>
      <rect x="59" y="24" width="82" height="20" rx="4" fill="url(#${id}br)"/>
      <rect x="65" y="44" width="70" height="72" rx="13" fill="url(#${id}br)"/>
      <rect x="65" y="44" width="70" height="72" rx="13" fill="url(#${id}pores)"/></g>`,
      'air-tank':`<path d="M40 85v24h22V85M131 85v24h22V85" fill="${metal}"/>
      <rect x="8" y="22" width="177" height="74" rx="36" fill="url(#${id}blue)" stroke="#071829" stroke-width="3"/>
      <path d="M39 23Q28 61 39 95M154 23Q165 61 154 95" fill="none" stroke="#a3dfff" stroke-width="3"/>
      <path d="M42 35H150" stroke="#fff" opacity=".35" stroke-width="5"/>
      <rect x="178" y="50" width="22" height="18" fill="${metal}"/>
      <text x="54" y="67" fill="#edfaff" font-weight="900" font-size="19">AIR</text>
      <g transform="translate(124 59) scale(.45 .62)">${gauge}</g>`,
      'air-frl':`<rect y="40" width="200" height="19" fill="${metal}"/>
      ${[21,137].map(x=>`<g transform="translate(${x} 0)"><rect y="24" width="42" height="43" rx="5" fill="${metal}"/><rect x="4" y="65" width="34" height="48" rx="11" fill="#85d5ff" stroke="#425c6b" stroke-width="3"/><rect x="9" y="69" width="24" height="33" rx="6" fill="${x===21?'#38769d':'#e89b29'}"/><path d="M13 71v26" stroke="white" opacity=".6" stroke-width="5"/></g>`).join('')}
      <rect x="77" y="2" width="46" height="30" rx="6" fill="#172632" stroke="#7692aa" stroke-width="3"/><path d="M83 10H117" stroke="#1ea6f2" stroke-width="6"/><g transform="translate(100 62) scale(.84)">${gauge}</g>`,
      'air-gauge':`<rect x="90" y="94" width="20" height="26" fill="${metal}"/><g transform="translate(100 54) scale(1.46 1.22)">${gauge}</g>`,
      solenoid:`<g fill="${metal}"><rect x="38" y="21" width="124" height="72" rx="8"/>
      <path d="M57 24V0H73V24M127 24V0H143V24M90 91V120H110V91"/>
      <rect x="53" y="91" width="16" height="15"/><rect x="131" y="91" width="16" height="15"/></g>
      <rect x="47" y="33" width="106" height="47" rx="4" fill="#132638"/>
      <path d="M100 33V80" stroke="#c1d9e9"/>
      ${[0,1].map(i=>`<g data-coil="${i}" transform="translate(${i*161} 0)"><rect y="28" width="39" height="57" rx="4" fill="#243442" stroke="#617683" stroke-width="2"/>
      <rect x="9" y="35" width="21" height="6" rx="2" fill="#637582"/><text x="19" y="67" font-size="17" text-anchor="middle" fill="white">${i?(e.spring?'≋':'B'):'A'}</text></g>`).join('')}
      <g stroke="#eef9ff" fill="none" stroke-width="2.6" stroke-linejoin="round">
        <path data-route="A" d="${three(e)?'M62 73V41m-5 7 5-7 5 7M85 73V59m-6 0h12':
          e.ways==='42'?'M61 73V41m-5 7 5-7 5 7M86 41V73m-5-7 5 7 5-7':
          'M74 73L60 41m-2 9 2-9 8 5M87 41V73m-5-7 5 7 5-7M56 73V62m-5 0h10'}"/>
        <path data-route="B" d="${three(e)?'M115 41V73m-5-7 5 7 5-7M140 73V59m-6 0h12':
          e.ways==='42'?'M114 73L140 41m-9 3 9-3-1 9M114 41L140 73m-9-3 9 3-1-9':
          'M126 73L140 41m2 9-2-9-8 5M113 41V73m-5-7 5 7 5-7M144 73V62m-5 0h10'}"/>
      </g>`
    };
    if(accessories[e.type]){
      const symbol={'air-and':'AND','air-or':'OR','air-check':'▷│','air-quick':'→ R','air-flow':e.reverseFlow?'← %':'% →'}[e.type];
      const logic=HmiHoses.ports(e).includes('X');
      shapes[e.type]=`<g stroke="#06192b" stroke-width="3" fill="${metal}">
        <rect x="0" y="${logic?13:33}" width="42" height="18" rx="4"/>
        ${logic?'<rect y="54" width="42" height="18" rx="4"/>':''}
        <rect x="156" y="33" width="44" height="18" rx="4"/>
        ${e.type==='air-quick'?'<rect x="89" y="62" width="22" height="23" rx="4"/>':''}
        <rect x="27" y="5" width="146" height="72" rx="14"/>
        <rect x="40" y="15" width="120" height="51" rx="8" fill="#132c40"/>
        <text x="100" y="52" text-anchor="middle" font-size="31" font-weight="800" stroke="none" fill="#75e4ff">${symbol}</text></g>`;
    }
    if(valve(e)&&(three(e)||e.ways==='42')){
      shapes.solenoid=shapes.solenoid.replace('<rect x="131" y="91" width="16" height="15"/>','');
      if(three(e))shapes.solenoid=shapes.solenoid.replace('M127 24V0H143V24','');
      else shapes.solenoid=shapes.solenoid.replace('M90 91V120H110V91','M56 91V120H74V91').replace('x="53" y="91"','x="127" y="91"');
    }
    return `<svg class="air-shape" viewBox="0 0 200 120" preserveAspectRatio="none"><defs>
    <linearGradient id="${id}" x2="0" y2="1"><stop stop-color="#708799"/><stop offset=".24" stop-color="white"/><stop offset=".58" stop-color="#a7bdcb"/><stop offset=".86" stop-color="#415565"/><stop offset="1" stop-color="#9fb7c9"/></linearGradient>
    <linearGradient id="${id}blue" x2="0" y2="1"><stop stop-color="#134773"/><stop offset=".25" stop-color="#44b5fc"/><stop offset=".68" stop-color="#1664ab"/><stop offset="1" stop-color="#07253b"/></linearGradient></defs>${shapes[e.type]}</svg>
    <div class="air-caption"><div class="hmi-object-label">${label}</div><strong data-air-reading></strong>${tags}</div>`;
  }
  let canvas,save,editable,items,current,notice,lines=[],pins=[],pending;
  const field=id=>document.getElementById(id);
  function bind(dom,get,selected,allowed,persistChanges,project){
    projectOf=project;
    canvas=dom.canvas;items=get;current=selected;editable=allowed;save=persistChanges;
    notice=document.createElement('button');
    notice.className='air-hint';notice.hidden=true;notice.onclick=clear;
    dom.host.append(notice);
    const panel=field('airPanel');
    panel.insertAdjacentHTML('beforeend','<label>Vista neumática<select id="airView"><option value="teach">Didáctica</option><option value="clean">Limpia</option><option value="debug">Diagnóstico</option></select></label>');
    panel.insertAdjacentHTML('beforeend',`<div id="flowFields"><label>Apertura <output id="flowValue"></output><input type="range" min="0" max="100" id="flowOpening"></label><label>Regular<select id="flowDir"><option value="in">P → OUT · entrada</option><option value="out">OUT → P · retorno</option></select></label></div>
      <label id="returnField">Velocidad de retroceso (% por segundo)<input type="range" min="5" max="300" id="returnRate"><output id="returnValue"></output></label>`);
    for(const [id,out] of [['returnRate','returnValue'],['flowOpening','flowValue']])field(id).oninput=()=>field(out).value=field(id).value;
    const control=document.createElement('div');
    control.className='air-adjust';control.hidden=true;
    control.innerHTML='<label><span></span> <output></output><input type="range" min="0" max="10" step=".5"></label><button type="button">Listo</button>';
    dom.host.append(control);
    control.querySelector('button').onclick=()=>control.hidden=true;
    dom.host.addEventListener('pointerdown',ev=>{
      if(control.contains(ev.target))return;
      control.hidden=true;infoTarget=null;
      if(projectOf().mode==='design'||!net)return;
      const hose=ev.target.closest('[data-air-info]');
      const id=ev.target.closest('.hmi-object')?.dataset.id;
      const device=items().find(e=>e.id===id);
      if(hose||valve(device||{})||accessories[device?.type]){
        ev.preventDefault();ev.stopImmediatePropagation();
        const reading=hose||ev.target.closest('.hmi-object');
        control.hidden=false;
        control.querySelector('input').hidden=true;
        control.querySelector('span').textContent=hose?'Manguera':device.label;
        control.querySelector('output').textContent=reading.dataset.pressure||'0 bar';
        infoTarget=reading;infoPanel=control;
        return;
      }
      if(!device||device.type==='air-muffler'||accessories[device.type]||!Object.hasOwn(devices,device.type))return;
      ev.preventDefault();ev.stopImmediatePropagation();
      const source=device.type==='air-gauge'?HmiHoses.controller(items(),net,id):device;
      const slider=control.querySelector('input'),output=control.querySelector('output');
      control.hidden=false;
      control.querySelector('span').textContent=!source?'Conecta el manómetro a una sola fuente o regulador':source.type==='air-frl'?'Regulador FRL':'Depósito de aire';
      slider.hidden=!source;output.textContent='';
      if(!source)return;
      slider.value=pressure(source);output.textContent=slider.value+' bar';
      slider.oninput=()=>{source.bar=Number(slider.value);output.textContent=slider.value+' bar';};
    },true);
    const style=document.createElement('style');
    style.textContent=`
      #hmiHost #hmiPlanBadge::after{content:' · 4.7.12'}
      #hmiHost #hmiCanvas .air-single .retract-cmd{display:none!important}
      #hmiHost #hmiCanvas .air-single .hmi-cylinder-barrel i:before{
        content:"";position:absolute;right:0;top:20%;height:60%;
        width:calc(90% - var(--cyl-progress) * .9%);
        background:repeating-linear-gradient(62deg,transparent 0 4px,#e1edf6 4px 6px,transparent 6px 8px)}
    `;
    document.head.append(style);
    const version=field('hmiTools')?.querySelector('strong');
    if(version)version.textContent=version.textContent.replace('4.7.0','4.7.12');
    const name=dom.host.querySelector('[data-hmi-add="solenoid"] span');
    if(name)name.textContent='Electroválvula 3/2 · 5/2';
    panel.querySelector('strong').insertAdjacentHTML('afterend',`
      <label>Efecto del cilindro<select id="airEffect"><option value="double">Doble efecto · A y B</option><option value="single">Simple efecto · retorno por muelle</option></select></label>
      <label>Distribuidor<select id="airWays"><option value="52">5/2 · doble efecto</option><option value="42">4/2 · escape común</option><option value="32">3/2 · simple efecto</option></select></label>
      <label>Posición inicial<select id="airRest"><option value="nc">Normalmente cerrada</option><option value="no">Normalmente abierta</option></select></label>`);
    field('airSpring').parentElement.firstChild.nodeValue='Accionamiento ';
    panel.querySelector('.hmi-property-help').textContent='Conecta → a P. Toca cada par de pines por separado. Para derivar, toca un pin y luego la manguera. R y S son escapes.';
    panel.addEventListener('change',ev=>{
      const e=current(),f=ev.target;
      if(!e||!editable())return;
      if(f.id==='airFrom'){
        e.airFrom=f.value||(single(e)?directSpring:'');
        if(projectOf().airNet){
          const keys=(cylinder(e)?['A','B']:['P']).map(p=>HmiHoses.key(e,p));
          net.edges=net.edges.filter(l=>!keys.includes(l.a)&&!keys.includes(l.b));
          net.edges.push(...HmiHoses.initial(items()).filter(l=>keys.includes(l.b)));
        }
      }
      if(f.id==='airEffect'){
        e.single=f.value==='single';
        if(!e.airFrom||e.airFrom===directSpring)e.airFrom=e.single?directSpring:'';
      }
      if(f.id==='airWays')e.ways=f.value;
      if(f.id==='airRest')e.normallyOpen=f.value==='no';
      if(f.id==='airSpring')e.spring=f.value==='spring';
      if(f.id==='returnRate')e.returnSpeed=+f.value;
      if(f.id==='flowDir')e.reverseFlow=f.value==='out';
      if(f.id==='flowOpening')e.opening=+f.value;
      if(f.id==='airView')projectOf().airView=f.value;
      if(f.id==='airBar')e.bar=Number(f.value);
      save();
    });
    field('airBar').oninput=ev=>field('barValue').textContent=ev.target.value+' bar';
    const header=document.createElement('div');
    header.className='hose-tools';header.hidden=true;dom.host.append(header);
    tools=header;
    function action(title,run){
      const b=document.createElement('button');b.type='button';b.textContent=title;
      b.onclick=()=>{if(editable()&&chosen)run(chosen);};tools.append(b);
    }
    action('Automático',l=>{l.edge.style='auto';l.edge.via=[];commit();});
    action('Ortogonal',l=>{l.edge.style='square';l.edge.via=[];commit();});
    action('Flexible',l=>{l.edge.style='curve';l.edge.via=[];commit();});
    action('+ Codo',l=>{l.edge.via=interior(l);l.edge.via.splice(l.index,0,l.at);l.edge.style='manual';commit();});
    action('− Codo',l=>{
      const via=interior(l);
      if(!via.length)return;
      via.splice(closest(via,l.at),1);l.edge.via=via;l.edge.style='manual';commit();
    });
    action('Derivar',l=>{const id=split(l,l.at);commit();start(id);});
    for(const end of ['a','b'])action('Mover '+(end==='a'?'1':'2'),l=>{
      reroute={edge:l.edge,end};start(l.edge[end==='a'?'b':'a']);
    });
    action('Eliminar',removeSelected);
    action('Listo',clear);
    dom.host.addEventListener('pointerdown',ev=>{
      if(!editable()||header.contains(ev.target)||notice.contains(ev.target))return;
      const sensor=ev.target.closest('.magnet-grip')?.parentElement;
      if(sensor){
        const e=items().find(x=>x.id===sensor.closest('.hmi-object').dataset.id);
        const body=sensor.closest('.hmi-cylinder-assembly'),ret=sensor.classList.contains('retract');
        const rect=body.getBoundingClientRect(),vertical=rect.height>rect.width;
        const start=vertical?ev.clientY:ev.clientX,base=Number(ret?e.retractSensorPos:e.extendSensorPos);
        const angle=((Number(e.rotation)||0)+(e.type==='cylinder-v'?90:0)+360)%360;
        ev.preventDefault();ev.stopImmediatePropagation();
        drag(ev,(_,event)=>{
          const delta=((vertical?event.clientY:event.clientX)-start)/(vertical?rect.height:rect.width);
          const value=Math.round(Math.max(ret?0:55,Math.min(ret?45:100,base+delta*100/.43*(angle>=180?-1:1))));
          e[ret?'retractSensorPos':'extendSensorPos']=value;
          body.style.setProperty(ret?'--cyl-sensor-ret':'--cyl-sensor-ext',(6+value*.43)+'%');
        });
        return;
      }
      const hit=ev.target.closest('[data-air-port],[data-hose],[data-tee],[data-grip]');
      if(!hit){clear();return;}
      ev.preventDefault();ev.stopImmediatePropagation();
      const pos=local(ev);
      const pin=pins.find(p=>p.node===hit);
      if(pin){endpoint(pin.id);return;}
      if(hit.dataset.tee){
        const t=net.tees.find(t=>t.id===hit.dataset.tee);
        if(pending)endpoint(t.id);
        else drag(ev,xy=>{t.x=xy[0];t.y=xy[1];position();},()=>start(t.id));
        return;
      }
      if(hit.dataset.grip){
        const l=chosen,index=Number(hit.dataset.grip);
        if(!l)return;
        drag(ev,xy=>{l.points[index]=xy;l.edge.style='manual';l.edge.via=interior(l);position();},()=>{l.at=l.points[index];});
        return;
      }
      const l=lines[Number(hit.dataset.hose)];
      if(!l)return;
      const near=nearest(l.points,pos);
      if(pending){
        if(l.edge===reroute?.edge||[l.edge.a,l.edge.b].includes(pending))return;
        endpoint(split(l,near.at));return;
      }
      clear();chosen=l;l.at=near.at;l.index=near.index;
      tools.hidden=false;l.group.classList.add('hose-selected');handles(l);
      const pts=l.points.map(p=>p.slice()),i=l.index;
      const axis=Math.abs(pts[i][0]-pts[i+1][0])<Math.abs(pts[i][1]-pts[i+1][1])?0:1;
      const others=lines.filter(o=>o!==l&&o.points).map(o=>o.points);
      const tolerance=9*canvas.offsetWidth/canvas.getBoundingClientRect().width;
      drag(ev,xy=>{
        l.edge.via=HmiHoses.slide(pts,i,axis,xy[axis],others,tolerance);
        l.edge.style=l.edge.style?.endsWith('square')?'manual-square':'manual';
        position();
      });
    },true);
    window.addEventListener('keydown',ev=>{if(ev.key==='Escape')clear();});
  }
  let net,tools,chosen,reroute,svg,projectOf;
  const ns='http://www.w3.org/2000/svg';
  function clear(){
    chosen?.group.classList.remove('hose-selected');chosen=null;pending=null;reroute=null;
    tools.hidden=true;notice.hidden=true;
    svg?.querySelectorAll('[data-grip],.hose-number').forEach(n=>n.remove());
    for(const p of pins)p.node.classList.remove('match','first');
    canvas.classList.remove('wiring-air');
  }
  function start(id){
    pending=id;tools.hidden=true;canvas.classList.add('wiring-air');
    for(const p of pins)p.node.classList.add(p.id===id?'first':'match');
    notice.textContent='Toca otro pin o una manguera · Cancelar ×';notice.hidden=false;
  }
  function endpoint(id){
    if(!pending){clear();start(id);return;}
    if(pending===id){clear();return;}
    if(reroute)reroute.edge[reroute.end]=id;
    else HmiHoses.connect(net,pending,id);
    commit();
  }
  function removeSelected(){
    if(!chosen||!editable())return false;
    const index=net.edges.indexOf(chosen.edge);
    if(index<0)return false;
    net.edges.splice(index,1);commit();return true;
  }
  function commit(){
    for(const p of pins){
      if(cylinder(p.e)&&net.edges.some(e=>e.a===p.id||e.b===p.id))p.e.airFrom='@hoses';
    }
    projectOf().airNet=net;
    clear();save(true);
  }
  function split(l,at){
    const id='T'+Date.now().toString(36)+Math.random().toString(36).slice(2);
    net.tees.push({id,x:at[0],y:at[1]});
    const i=nearest(l.points,at).index;
    net.edges.splice(net.edges.indexOf(l.edge),1,
      {a:l.edge.a,b:id,via:l.points.slice(1,i+1),style:'manual'},
      {a:id,b:l.edge.b,via:l.points.slice(i+1,-1),style:'manual'});
    return id;
  }
  function drag(ev,move,tap){
    let moved=false;
    function update(e){
      if(e.pointerId!==ev.pointerId||!editable())return;
      if(!moved&&Math.hypot(e.clientX-ev.clientX,e.clientY-ev.clientY)<4)return;
      moved=true;move(local(e),e);
    }
    function end(e){
      if(e.pointerId!==ev.pointerId)return;
      window.removeEventListener('pointermove',update,true);
      window.removeEventListener('pointerup',end,true);
      window.removeEventListener('pointercancel',end,true);
      if(!editable())return;
      if(moved)commit();else if(e.type==='pointerup')tap?.();
    }
    window.addEventListener('pointermove',update,true);
    window.addEventListener('pointerup',end,true);
    window.addEventListener('pointercancel',end,true);
  }
  const interior=l=>l.points.slice(1,-1);
  const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
  function closest(points,xy){return points.reduce((i,p,j)=>distance(p,xy)<distance(points[i],xy)?j:i,0);}
  function nearest(points,xy){
    let best=Infinity,res;
    for(let i=0;i<points.length-1;i++){
      const [x,y]=points[i],dx=points[i+1][0]-x,dy=points[i+1][1]-y;
      const t=Math.max(0,Math.min(1,((xy[0]-x)*dx+(xy[1]-y)*dy)/(dx*dx+dy*dy||1)));
      const at=[x+dx*t,y+dy*t],d=distance(xy,at);
      if(d<best){best=d;res={index:i,at};}
    }
    return res;
  }
  function local(ev){
    const r=canvas.getBoundingClientRect(),s=r.width/canvas.offsetWidth;
    return [Math.max(0,Math.min(canvas.clientWidth,(ev.clientX-r.left)/s-canvas.clientLeft)),
      Math.max(0,Math.min(canvas.clientHeight,(ev.clientY-r.top)/s-canvas.clientTop))];
  }
  function shape(tag,owner=svg){
    const n=document.createElementNS(ns,tag);owner.append(n);return n;
  }
  function handles(l){
    svg.querySelectorAll('[data-grip],.hose-number').forEach(n=>n.remove());
    l.points.forEach(([x,y],i)=>{
      if(i===0||i===l.points.length-1){
        const n=shape('text');n.classList.add('hose-number');n.textContent=i?'2':'1';n.setAttribute('x',x+14);n.setAttribute('y',y-12);
      }else{
        const n=shape('circle');n.dataset.grip=i;n.setAttribute('cx',x);n.setAttribute('cy',y);n.setAttribute('r',8);
      }
    });
  }
  function edit(e,dom){
    field('airPanel').hidden=!kind(e);
    if(!kind(e)){field('hmiPropMotionSpeed').closest('label').firstChild.nodeValue='Velocidad del movimiento ';return;}
    for(const [id,show,value] of [
      ['airEffect',cylinder(e),single(e)?'single':'double'],
      ['airWays',valve(e),three(e)?'32':e?.ways==='42'?'42':'52'],
      ['airRest',valve(e)&&three(e),e.normallyOpen?'no':'nc']]){
      field(id).parentElement.hidden=!show;
      field(id).value=value;
    }
    field('flowFields').hidden=e.type!=='air-flow';
    field('flowDir').value=e.reverseFlow?'out':'in';
    field('flowOpening').value=field('flowValue').value=e.opening??50;
    field('returnField').hidden=!cylinder(e);
    field('returnRate').value=field('returnValue').value=e.returnSpeed??e.speed??72;
    field('hmiPropMotionSpeed').closest('label').firstChild.nodeValue=cylinder(e)?'Velocidad de avance (% por segundo) ':'Velocidad del movimiento ';
    field('airView').value=projectOf().airView||'teach';
    const hasBar=['air-tank','air-frl'].includes(e.type);
    const bar=field('airBar');
    bar.parentElement.hidden=!hasBar;
    bar.value=pressure(e);field('barValue').textContent=bar.value+' bar';
    field('airSpring').parentElement.hidden=!valve(e);
    field('airSpring').value=e.spring?'spring':'memory';
    const select=field('airFrom');
    select.parentElement.hidden=e.type==='air-muffler'||e.type==='air-tank'||!!accessories[e.type];
    select.parentElement.firstChild.nodeValue=cylinder(e)?(single(e)?'Válvula 3/2 · A ':'Válvula 5/2 · A y B '):'Alimentación · P ';
    select.replaceChildren(new Option(cylinder(e)?'Mando directo del PLC':'Sin conectar',''));
    items().forEach((src,i)=>{
      if(accepts(e,src))select.add(new Option(src.label+' · #'+(i+1),src.id));
    });
    if(projectOf().airNet&&e.type!=='air-tank'){
      const keys=(cylinder(e)?['A','B']:['P']).map(p=>HmiHoses.key(e,p));
      const linked=net.edges.some(l=>keys.includes(l.a)||keys.includes(l.b));
      if(linked||e.airFrom==='@hoses'){
        select.add(new Option(linked?'Mangueras del lienzo':'Sin aire · conectar pines','@hoses',true,true));
        select.lastElementChild.disabled=true;
      }else select.value='';
    }else select.value=e.airFrom===directSpring?'':e.airFrom||'';
    if(!projectOf().airNet&&e.airFrom&&e.airFrom!==directSpring&&!select.value)select.add(new Option(items().some(s=>s.id===e.airFrom)?'Tipo incompatible · revisa la válvula':'Equipo eliminado · sin aire',e.airFrom,true,true));
    if((!cylinder(e)&&!valve(e))||(cylinder(e)&&e.airFrom)){
      dom.propTag.parentElement.hidden=true;dom.propTag2Wrap.hidden=true;
    }
    if(cylinder(e)&&single(e)&&e.airFrom===directSpring){
      dom.propTag.parentElement.hidden=false;
      dom.propTag.parentElement.firstChild.nodeValue='Salida de avance ';
      dom.propTag2Wrap.hidden=true;
    }
    if(valve(e)&&e.spring){
      dom.propTag2Wrap.hidden=true;
      dom.propTag.parentElement.firstChild.nodeValue='Solenoide A ';
    }
  }
  function draw(){
    canvas.dataset.airView=projectOf().airView||'teach';
    canvas.closest('#hmiHost').querySelector('.air-adjust').hidden=true;
    infoTarget=null;clear();pins=[];lines=[];
    const elements=items().filter(kind);
    if(!elements.length){net=null;return;}
    svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.classList.add('air-lines');canvas.prepend(svg);
    const nodes=new Map([...canvas.querySelectorAll('.hmi-object')].map(n=>[n.dataset.id,n]));
    for(const e of elements){
      const n=nodes.get(e.id);if(!n)continue;
      function port(name,out,x,y,parent=n){
        const node=document.createElement('button');
        node.type='button';node.dataset.airPort=name;node.dataset.mark=name==='OUT'?'→':name;node.setAttribute('aria-label',name);
        node.title=({A:'2 · A',B:'4 · B',P:'1 · Alimentación',R:'3 · Escape',S:'5 · Escape'})[name]||(name==='OUT'?'Salida de aire':name==='P'?'Alimentación de aire':'Cámara '+name);
        node.style.left=x+'%';node.style.top=y+'%';
        node.disabled=!editable();
        if(cylinder(e)||valve(e)){
          const coupling=document.createElement('i');
          coupling.className='air-fitting'+(y===0?' upper':'');
          node.append(coupling);
        }
        parent.append(node);pins.push({e,name,out,node,id:HmiHoses.key(e,name)});
      }
      if(cylinder(e)){
        n.classList.toggle('air-linked',!!e.airFrom&&e.airFrom!==directSpring);
        n.classList.toggle('air-single',single(e));
        const body=n.querySelector('.hmi-cylinder-assembly');
        if(editable())for(const sensor of body.querySelectorAll('.hmi-cylinder-sensor')){
          const grip=document.createElement('i');
          grip.className='magnet-grip';grip.title='Deslizar sensor magnético';sensor.append(grip);
        }
        port('A',false,15,87,body);if(!single(e))port('B',false,46,87,body);
      }else{
        n.classList.add('air-device');
        if(valve(e)){const common=e.ways==='42';
          port('P',false,common?32.5:50,65);port('A',true,32.5,0);port('R',false,common?67.5:30,57);
          if(!three(e)){port('B',true,67.5,0);if(!common)port('S',false,70,57);}}
        if(accessories[e.type]){
          const logic=HmiHoses.ports(e).includes('X');
          port('P',false,0,logic?13:25);port('OUT',true,100,25);
          if(logic)port('X',false,0,38);
          if(e.type==='air-quick')port('R',false,50,51);
        }
        if(e.type==='air-frl')port('P',false,0,27);
        if(e.type==='air-muffler')port('P',false,50,0);
        if(e.type==='air-gauge')port('P',false,50,65);
        if(e.type==='air-frl'||e.type==='air-tank')port('OUT',true,100,e.type==='air-frl'?27:32);
      }
    }
    net=HmiHoses.network(projectOf());
    for(const edge of net.edges){
      const group=shape('g');
      const paths=[shape('path',group),shape('path',group),shape('path',group)];
      if(editable())paths[2].dataset.hose=lines.length;
      else paths[2].dataset.airInfo=lines.length;
      lines.push({edge,group,paths});
    }
    for(const t of net.tees){
      const circle=shape('g');
      circle.dataset.tee=t.id;
      circle.innerHTML='<circle r="19" fill="transparent" stroke="none"/><g class="couplers"></g><circle r="8" fill="#344959" stroke="#101e2b" stroke-width="2"/><circle r="4" fill="#adbdc6" stroke="none"/>';
      if(!editable())circle.style.pointerEvents='none';
    }
    position();
  }
  function position(moved){
    if(!lines.length||(moved&&!kind(moved)))return;
    const bounds=canvas.getBoundingClientRect(),zoom=bounds.width/canvas.offsetWidth;
    if(!zoom)return;
    const coords=new Map();
    for(const p of pins){
      const r=p.node.getBoundingClientRect();
      coords.set(p.id,[(r.x+r.width/2-bounds.left)/zoom-canvas.clientLeft,(r.y+r.height/2-bounds.top)/zoom-canvas.clientTop]);
    }
    svg.querySelectorAll('[data-tee]').forEach((n,i)=>{
      const t=net.tees[i];coords.set(t.id,[t.x,t.y]);
      n.setAttribute('transform','translate('+t.x+' '+t.y+')');
    });
    for(const l of lines){
      const {edge,paths}=l,a=coords.get(edge.a),b=coords.get(edge.b);
      if(!a||!b)continue;
      const [x,y]=a,[u,v]=b,dx=u-x,dy=v-y;
      const horizontal=edge.a.endsWith(':OUT')||Math.abs(dx)>Math.abs(dy);
      let via=horizontal?[[(x+u)/2,y],[(x+u)/2,v]]:[[x,(y+v)/2],[u,(y+v)/2]];
      if(edge.style?.startsWith('manual'))via=edge.via;
      else if(Math.min(Math.abs(dx),Math.abs(dy))<3)via=[];
      else if((!edge.style||edge.style==='auto')&&edge.a.endsWith(':OUT')&&dx<0&&dy>0){
        via=[[x+20,y],[x+20,y+dy*.48],[u-20,y+dy*.48],[u-20,v]];
      }
      if(!edge.style||edge.style==='auto'){
        const tee=net.tees.find(t=>edge.b===t.id||edge.a===t.id);
        if(tee){
          const ends=net.edges.filter(e=>e!==edge&&(e.a===tee.id||e.b===tee.id)).map(e=>{
            const from=e.a===tee.id;
            return (from?e.via?.[0]:e.via?.at(-1))||coords.get(from?e.b:e.a);
          }).filter(Boolean);
          if(ends.length===2){
            const horizontalRun=ends.every(p=>Math.abs(p[1]-tee.y)<1);
            const verticalRun=ends.every(p=>Math.abs(p[0]-tee.x)<1);
            const other=edge.a===tee.id?b:a;
            if(horizontalRun||verticalRun)via=[horizontalRun?[tee.x,other[1]]:[other[0],tee.y]];
          }
        }
      }
      l.points=[a,...via,b];
      let d=edge.style?.endsWith('square')?'M'+l.points.join(' L'):HmiHoses.rounded(l.points);
      // Blend small offsets over the long axis instead of making two tiny elbows.
      if((!edge.style||edge.style==='auto')&&via.length===2&&Math.min(Math.abs(dx),Math.abs(dy))<24&&(!horizontal||dx>=0)){
        d=horizontal?`M${a} C${x+dx*.52},${y} ${u-dx*.52},${v} ${b}`:`M${a} C${x},${y+dy*.52} ${u},${v-dy*.52} ${b}`;
      }
      if(edge.style==='curve'){
        d=horizontal?`M${a} C${x+dx*.55},${y} ${u-dx*.55},${v} ${b}`:`M${a} C${x},${y+dy*.55} ${u},${v-dy*.55} ${b}`;
        paths[0].setAttribute('d',d);
        const length=paths[0].getTotalLength();
        l.points=Array.from({length:13},(_,i)=>{const p=paths[0].getPointAtLength(i*length/12);return [p.x,p.y];});
      }
      paths.forEach(p=>p.setAttribute('d',d));
      if(chosen===l)handles(l);
    }
    for(const node of svg.querySelectorAll('[data-tee]')){
      const key=node.dataset.tee,angles=[];
      for(const {edge,points} of lines){
        if(!points||![edge.a,edge.b].includes(key))continue;
        const seq=edge.a===key?points:points.slice().reverse(),a=seq[0];
        const b=seq.find(p=>distance(p,a)>1);
        if(b)angles.push(Math.round(Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI));
      }
      const body=node.querySelector('.couplers');
      if(body.dataset.directions===angles.join())continue;
      body.dataset.directions=angles.join();
      body.innerHTML=angles.map(angle=>`<g transform="rotate(${angle})" stroke="#061928" stroke-width="1.5">
        <rect x="0" y="-6" width="16" height="12" rx="2" fill="#526879"/>
        <rect x="9" y="-9" width="9" height="18" rx="2" fill="#a1b4c0"/>
        <rect x="10" y="-6" width="7" height="4" fill="#f1fcff" stroke="none"/>
        <rect x="18" y="-8" width="5" height="16" rx="1.5" fill="#169be0"/>
      </g>`).join('');
    }
  }
  let infoTarget,infoPanel;
  function paint(result,running){
    for(const {edge,paths} of lines){
      const r=result.hoses?.get(edge);
      if(!r)continue;
      const pressure=r.fault?'Conflicto':r.pressure+' bar'+(r.vent?' · Escape':'');
      if(paths[2].dataset.pressure!==pressure)paths[2].dataset.pressure=pressure;
      paths[1].style.stroke=r.fault?'#ff5656':r.pressure?'#36d7ff':r.vent?'#df995b':'#839aac';
      paths[1].classList.toggle('pressurized',!!(running&&r.flow));
      paths[1].style.animationDirection=r.flow<0?'reverse':'normal';
    }
    const seen=new Set();
    for(const p of pins){
      const r=result.get(p.e);if(!r||seen.has(p.e))continue;
      seen.add(p.e);
      if(!cylinder(p.e)){
        const node=p.node.closest('.hmi-object');
        const pressure=r.status||r.bar+' bar';
        if(node.dataset.pressure!==pressure)node.dataset.pressure=pressure;
        const signature=[r.bar,r.status,r.connected,r.a,r.b,r.forward,r.fault,canvas.dataset.airView].join('|');
        if(p.lastPaint===signature)continue;
        p.lastPaint=signature;
        const read=node.querySelector('[data-air-reading]');
        if(read){
          const debug=canvas.dataset.airView==='debug';
          read.hidden=!debug&&!r.fault&&!['air-tank','air-gauge'].includes(p.e.type);
          read.textContent=valve(p.e)?(three(p.e)?'3/2':p.e.ways==='42'?'4/2':'5/2')+' · '+r.status:r.bar+' bar';
          if(p.e.type==='air-muffler'){
            read.textContent=r.connected?'CONECTADO':'Conectar a R / S';
            read.style.color=r.connected?'#79ffbf':'#ffca80';
            continue;
          }
          if(canvas.dataset.airView==='debug'&&valve(p.e))read.textContent+=' · A:'+Number(r.a)+' B:'+Number(r.b);
          node.classList.toggle('air-alert',!!r.fault||!r.bar);
          read.style.color=r.fault||!r.bar?'#ffae75':'#7de4ff';
          node.querySelector('[data-needle]')?.setAttribute('transform','rotate('+(r.bar*26-130)+')');
          node.querySelectorAll('[data-coil]').forEach((coil,i)=>coil.lastElementChild.previousElementSibling.setAttribute('fill',(i?r.b:r.a)?'#51ff9e':'#617683'));
          node.querySelectorAll('[data-route]').forEach(path=>path.style.stroke=r.fault?'#ff7979':r.bar&&(path.dataset.route==='A')===r.forward?'#55e6ff':'#637382');
        }
      }
    }
    if(infoTarget&&!infoPanel.hidden){
      const output=infoPanel.querySelector('output');
      if(output.textContent!==infoTarget.dataset.pressure)output.textContent=infoTarget.dataset.pressure;
    }
  }
  return {removeSelected,devices,solve,markup,bind,draw,edit,position,paint};
})();
